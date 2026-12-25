// Snap Translate: the fast text reader (PP-OCRv6, run by ONNX Runtime on the graphics chip, or on the
// processor without one). One model finds the lines in a picture, the other reads them. It knows about
// thirty languages, but not most Vietnamese letters with tones (see offscreen.js for those).
// Nothing here goes to the network: the models are part of the extension.
import * as ort from '../vendor/onnxruntime/ort.webgpu.bundle.min.mjs';

const file = (p) => chrome.runtime.getURL('vendor/' + p);
let models = null; // loaded once, then reused

export function warm() {
  models = models || load().catch((e) => { models = null; throw e; });
  return models;
}

async function load() {
  const gpu = await navigator.gpu?.requestAdapter().catch(() => null);
  ort.env.wasm.wasmPaths = { wasm: file('onnxruntime/ort-wasm-simd-threaded.asyncify.wasm') };
  // Several threads only where the page may share memory (the cross_origin_… keys in manifest.json).
  ort.env.wasm.numThreads = crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  ort.env.logLevel = 'error'; // its notes would put an Errors button on the extension
  const options = { executionProviders: [gpu && !gpu.info?.isFallbackAdapter ? 'webgpu' : 'wasm'], logSeverityLevel: 3 };
  const bytes = async (p) => new Uint8Array(await (await fetch(file(p))).arrayBuffer());
  const [detBytes, recBytes, dict] = await Promise.all([bytes('paddleocr/det.onnx'), bytes('paddleocr/rec.onnx'), fetch(file('paddleocr/dict.txt')).then((r) => r.text())]);
  // One after the other: the runtime can't start two models at once.
  const det = await ort.InferenceSession.create(detBytes, options);
  const rec = await ort.InferenceSession.create(recBytes, options);
  const m = { det, rec, dict: dict.split('\n') };
  // The first run prepares the graphics chip and is several times slower: done now, on an empty picture.
  await run(det, new Float32Array(3 * 320 * 320), [1, 3, 320, 320]);
  await run(rec, new Float32Array(3 * 48 * 320), [1, 3, 48, 320]);
  return m;
}

async function run(model, data, dims) {
  const out = (await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', data, dims) }))[model.outputNames[0]];
  const result = { data: await out.getData(), dims: out.dims };
  out.dispose();
  return result;
}

const sheet = (w, h) => {
  const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  return g;
};

// The lines of text in a picture: [{ text, confidence (0 to 100), px: { x0, y0, x1, y1, tilt } }], top to bottom.
// Pictures wait for one another: the runtime runs one at a time. After a failure (the graphics chip
// can be taken away, or not answer), the models load anew for the next picture.
let queue = Promise.resolve();
export function lines(bmp) {
  const job = queue.then(() => {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('The fast reader took too long.')), 15000); });
    return Promise.race([readLines(bmp), late]).finally(() => clearTimeout(timer));
  });
  queue = job.catch(() => { models = null; });
  return job;
}

// The length and height of a line, and the line drawn into a sheet of w by h, set straight if it is tilted.
export const sizeOf = (px) => px.tilt || { w: px.x1 - px.x0, h: px.y1 - px.y0 };
export function cut(g, bmp, px, w, h) {
  if (!px.tilt) return g.drawImage(bmp, px.x0, px.y0, px.x1 - px.x0, px.y1 - px.y0, 0, 0, w, h);
  const t = px.tilt;
  g.save();
  g.scale(w / t.w, h / t.h);
  g.translate(t.w / 2, t.h / 2);
  g.rotate(-t.angle);
  g.drawImage(bmp, -t.x, -t.y);
  g.restore();
}

async function readLines(bmp) {
  const m = await warm();
  const places = await find(m, bmp);
  // Lines of about one length are read together. Lengths go in steps, so few shapes are prepared.
  const groups = new Map();
  for (const px of places) {
    const { w: long, h: high } = sizeOf(px), w = Math.min(3200, Math.max(16, Math.round((48 * long) / high)));
    const room = Math.ceil(w / 160) * 160;
    groups.set(room, [...(groups.get(room) || []), { px, w }]);
  }
  const out = [];
  for (const [room, all] of groups) {
    for (let i = 0; i < all.length; i += 8) out.push(...await readGroup(m, bmp, all.slice(i, i + 8), room));
  }
  return out.filter((l) => l.text && l.confidence >= 60).sort((a, b) => a.px.y0 - b.px.y0 || a.px.x0 - b.px.x0);
}

// Where the lines are. The model marks the core of each line on a map of the picture; every mark
// that hangs together is one line, and grows back to the line's full size.
async function find({ det }, bmp) {
  const side = (n) => Math.max(32, Math.round(n / 32) * 32);
  const W = side(bmp.width), H = side(bmp.height), g = sheet(W, H);
  g.drawImage(bmp, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, x = new Float32Array(3 * W * H);
  const mean = [0.485, 0.456, 0.406], spread = [0.229, 0.224, 0.225]; // as the model was taught, blue first
  for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) x[c * W * H + i] = (d[i * 4 + 2 - c] / 255 - mean[c]) / spread[c];
  const { data: map } = await run(det, x, [1, 3, H, W]);
  const seen = new Uint8Array(W * H), out = [], todo = [];
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || map[start] <= 0.2) continue;
    let n = 0, sum = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    const spots = [];
    seen[start] = 1;
    todo.push(start);
    while (todo.length) {
      const i = todo.pop(), px = i % W, py = (i - px) / W;
      n++; sum += map[i];
      spots.push(px, py);
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      for (let b = Math.max(0, py - 1); b <= Math.min(H - 1, py + 1); b++) for (let a = Math.max(0, px - 1); a <= Math.min(W - 1, px + 1); a++) {
        const j = b * W + a;
        if (!seen[j] && map[j] > 0.2) { seen[j] = 1; todo.push(j); }
      }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (Math.min(w, h) < 3 || sum / n < 0.45) continue;
    const kx = bmp.width / W, ky = bmp.height / H, slope = tiltOf(spots, w > 2 * h, kx, ky);
    const tilt = slope && Math.abs(slope.angle) < 0.07 && !slants(d, W, H, slope, kx, ky) ? null : slope;
    const grow = tilt ? tilt.grow / kx : (w * h * 1.4) / (2 * (w + h));
    const line = { x0: Math.max(0, x0 - grow), y0: Math.max(0, y0 - grow), x1: Math.min(W, x1 + 1 + grow), y1: Math.min(H, y1 + 1 + grow) };
    // Words on both sides of an upright line (a table, an axis) can be marked as one.
    const cuts = tilt ? [] : bars(d, W, line);
    let from = line.x0;
    for (const to of [...cuts, line.x1]) {
      out.push({ tilt, x0: from * kx, y0: line.y0 * ky, x1: to * kx, y1: line.y1 * ky });
      from = to + 2;
    }
  }
  return out;
}

const apart = (d, i, j) => Math.abs(d[i * 4] - d[j * 4]) + Math.abs(d[i * 4 + 1] - d[j * 4 + 1]) + Math.abs(d[i * 4 + 2] - d[j * 4 + 2]);

// Upright lines running through a line of text from top to bottom, margins and all, as no letter does.
function bars(d, W, { x0, y0, x1, y1 }) {
  const out = [], high = y1 - y0, side = 4;
  for (let x = Math.ceil(x0 + high * 0.8); x < x1 - high * 0.8; x++) {
    let through = true;
    for (let y = Math.ceil(y0); through && y < Math.floor(y1); y++) through = apart(d, y * W + x, y * W + x - side) > 60 && apart(d, y * W + x, y * W + x + side) > 60;
    if (through && (!out.length || x - out.at(-1) > high * 0.8)) out.push(x);
  }
  return out;
}

// Does a line really slant? Tails at one end ("wrong.") tilt its marks too. Straightened the right way,
// the rows between the letters are at their emptiest and the rows through them at their fullest, so
// the brightness changes most from row to row: that way is compared with not turning the line at all.
function slants(d, W, H, t, kx, ky) {
  const change = (angle) => {
    const cos = Math.cos(angle), sin = Math.sin(angle), rows = [];
    for (let v = -t.h / 2; v <= t.h / 2; v += ky) {
      let sum = 0, n = 0;
      for (let u = -t.w / 2; u <= t.w / 2; u += kx) {
        const x = Math.round((t.x + u * cos - v * sin) / kx), y = Math.round((t.y + u * sin + v * cos) / ky);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = (y * W + x) * 4;
        sum += d[i] + d[i + 1] + d[i + 2]; n++;
      }
      rows.push(n ? sum / n : 0);
    }
    let out = 0;
    for (let i = 1; i < rows.length; i++) out += (rows[i] - rows[i - 1]) ** 2;
    return out;
  };
  return change(t.angle) > 1.15 * change(0);
}

// A line in a photo is often a little askew: cut out straight, it would take in its neighbours. The slope
// comes from the marks themselves; null for a line that is level, or too short to tell.
function tiltOf(spots, long, kx, ky) {
  const n = spots.length / 2;
  if (!long) return null;
  let mx = 0, my = 0, xx = 0, xy = 0;
  for (let i = 0; i < spots.length; i += 2) { mx += spots[i] * kx; my += spots[i + 1] * ky; }
  mx /= n; my /= n;
  for (let i = 0; i < spots.length; i += 2) { const x = spots[i] * kx - mx, y = spots[i + 1] * ky - my; xx += x * x; xy += x * y; }
  const angle = Math.atan2(xy, xx), cos = Math.cos(angle), sin = Math.sin(angle);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < spots.length; i += 2) {
    const x = (spots[i] + 0.5) * kx - mx, y = (spots[i + 1] + 0.5) * ky - my, u = x * cos + y * sin, v = y * cos - x * sin;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const w = u1 - u0 + kx, h = v1 - v0 + ky, u = (u0 + u1) / 2, v = (v0 + v1) / 2;
  // Tails and accents make a level line look slightly tilted: a small slope counts only on a long line.
  if (w < 4 * h || Math.abs(angle) < 0.012 || (Math.abs(angle) < 0.03 && Math.abs(angle) * w < 0.3 * h)) return null;
  const grow = (w * h * 1.4) / (2 * (w + h));
  return { x: mx + u * cos - v * sin, y: my + u * sin + v * cos, w: w + 2 * grow, h: h + 2 * grow, angle, grow };
}

// The place of a line has a margin, and a translation set from its edge would stand a few pixels off.
// So it is cut to the first and last column with letters, on a plain background; on a photo it stays.
function trim(px, d, w) {
  const grey = (x, y) => (d[(y * w + x) * 4] + d[(y * w + x) * 4 + 1] + d[(y * w + x) * 4 + 2]) / 3;
  const rim = [];
  for (let y = 4; y < 44; y += 2) rim.push(grey(0, y), grey(w - 1, y));
  rim.sort((a, b) => a - b);
  const ground = rim[rim.length >> 1], most = Math.min(30, w >> 2);
  const inked = (x) => { for (let y = 6; y < 42; y++) if (Math.abs(grey(x, y) - ground) > 45) return true; return false; };
  let left = 0, right = 0;
  while (left < most && !inked(left)) left++;
  while (right < most && !inked(w - 1 - right)) right++;
  const k = (px.x1 - px.x0) / w;
  return { ...px, x0: px.x0 + Math.max(0, left - 1) * k, x1: px.x1 - Math.max(0, right - 1) * k };
}

async function readGroup({ rec, dict }, bmp, group, room) {
  const x = new Float32Array(group.length * 3 * 48 * room);
  group.forEach((line, n) => {
    const { px, w } = line;
    const g = sheet(w, 48);
    cut(g, bmp, px, w, 48);
    const d = g.getImageData(0, 0, w, 48).data;
    if (!px.tilt) line.px = trim(px, d, w);
    for (let y = 0; y < 48; y++) for (let a = 0; a < w; a++) for (let c = 0; c < 3; c++) x[((n * 3 + c) * 48 + y) * room + a] = d[(y * w + a) * 4 + 2 - c] / 127.5 - 1;
  });
  const { data, dims: [, steps, signs] } = await run(rec, x, [group.length, 3, 48, room]);
  // At every step along the line, the likeliest sign. 0 is "nothing here", and a sign that goes on
  // over several steps counts once. The last one, past the list, is a space.
  return group.map(({ px }, n) => {
    let text = '', sure = 0, count = 0, last = 0;
    for (let s = 0; s < steps; s++) {
      const from = (n * steps + s) * signs;
      let best = 0;
      for (let c = 1; c < signs; c++) if (data[from + c] > data[from + best]) best = c;
      if (best && best !== last) { text += dict[best - 1] ?? ' '; sure += data[from + best]; count++; }
      last = best;
    }
    return { px, text: text.trim(), confidence: count ? (100 * sure) / count : 0 };
  });
}
