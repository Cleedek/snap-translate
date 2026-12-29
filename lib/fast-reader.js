// Snap Translate: the fast text reader (PP-OCRv6, run by ONNX Runtime on the graphics chip, or on the
// processor without one). One model finds the lines in a picture, the other reads them. It knows about
// thirty languages, but not most Vietnamese letters with tones (see offscreen.js for those). Other letters
// (SCRIPTS) each have a reading model of their own, started only when a picture needs it (others).
// Nothing here goes to the network: the models are part of the extension.
import * as ort from '../vendor/onnxruntime/ort.webgpu.bundle.min.mjs';

const file = (p) => chrome.runtime.getURL('vendor/' + p);
const bytes = async (p) => new Uint8Array(await (await fetch(file(p))).arrayBuffer());
const list = async (p) => (await (await fetch(file(p))).text()).split('\n');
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
  const [detBytes, recBytes, dict] = await Promise.all([bytes('paddleocr/det.onnx'), bytes('paddleocr/rec.onnx'), list('paddleocr/dict.txt')]);
  // One after the other: the runtime can't start two models at once.
  const det = await ort.InferenceSession.create(detBytes, options);
  const rec = await ort.InferenceSession.create(recBytes, options);
  const m = { det, rec, dict, options, more: {} };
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

// The lines of text in a picture, top to bottom: { lines: [{ text, confidence (0 to 100), px: { x0, y0, x1, y1, tilt } }],
// unread: how many more there are that look like text no model here can read }. A line with "arabic" but no
// text is Arabic too small or blurred for the model here: Tesseract may read it (offscreen.js).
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
  const all = await others(m, bmp, await readAll(m, bmp, await find(m, bmp)));
  const lines = all.filter((l) => l.arabic || (!l.unread && l.text && l.confidence >= 60));
  return { lines: lines.sort((a, b) => a.px.y0 - b.px.y0 || a.px.x0 - b.px.x0), unread: all.filter((l) => l.unread).length };
}

async function readAll(m, bmp, places) {
  // Lines of about one length are read together. Lengths go in steps, so few shapes are prepared.
  const groups = new Map();
  for (const place of places) {
    const { w: long, h: high } = sizeOf(place), w = Math.min(3200, Math.max(16, Math.round((48 * long) / high)));
    const room = Math.ceil(w / 160) * 160;
    groups.set(room, [...(groups.get(room) || []), { place, px: place, w }]);
  }
  const out = [];
  for (const [room, all] of groups) {
    for (let i = 0; i < all.length; i += 8) out.push(...await readGroup(m, bmp, all.slice(i, i + 8), room));
  }
  return out;
}

// ---------- Korean, Cyrillic, Arabic, Greek, Thai and Indian letters ----------

// The one that was in the last picture goes first: the next picture is mostly in the same letters.
const SCRIPTS = [
  { name: 'cyrillic', letters: /\p{Script=Cyrillic}/gu, tidy: oneAlphabet },
  { name: 'korean', letters: /\p{Script=Hangul}/gu },
  { name: 'arabic', letters: /\p{Script=Arabic}/gu, tidy: rightToLeft, gaps: true },
  { name: 'greek', letters: /\p{Script=Greek}/gu },
  { name: 'thai', letters: /\p{Script=Thai}/gu, sure: 90 },
  { name: 'devanagari', letters: /\p{Script=Devanagari}/gu, alike: [91, isHindi], tidy: oneKindOfDigits },
  { name: 'tamil', letters: /\p{Script=Tamil}/gu, sure: 90 },
  { name: 'telugu', letters: /\p{Script=Telugu}/gu, alike: [95, isTelugu] },
];
// Two of them read a script that looks like theirs as if it were theirs, with little doubt, and make up words.
// So unless the model is all but certain, its reading also has to look like the real language: Gujarati
// comes out with "भ" for "म" and digits inside words, Bengali with brackets that
// never close (its "ে"), and Kannada nearly without "ు" and full of "ే".
function isHindi(text) {
  return count(text, /\(/g) <= count(text, /\)/g) && count(text, /म/g) >= count(text, /भ/g) && !/\p{Script=Devanagari}[०-९s]|[०-९s](?=[\u0904-\u0963])/u.test(text);
}
function isTelugu(text) {
  return count(text, /ు/g) > count(text, /[ేె]/g);
}
const count = (text, re) => (text.match(re) || []).length;

// Letters the main model doesn't know it mostly leaves out, or guesses at with little confidence. A line
// in a language it knows has at least 1.4 signs for each piece as long as the line is high (Chinese and
// Japanese 1.1), even small, blurred or handwritten; one in other letters nearly always far fewer. A
// spaced-out heading has few as well, but is read without a doubt.
function doubtful({ text, confidence, place }) {
  return confidence < 85 || (sparse({ text, place }) && !(confidence >= 95 && count(text, /\p{L}/gu) >= 3));
}
function sparse({ text, place }) {
  const { w: long, h: high } = sizeOf(place);
  return count(text, /\S/g) / Math.max(0.5, long / high - 0.6) < (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) ? 1 : 1.3);
}

// Leaves, stones and waves can look like a line of text too, but the model that finds lines is less sure of them.
const isText = (l) => l.place.sure >= 0.87;

// The lines in letters the main model doesn't know, read by the model that does. The longest three are
// tried first: only when a model is sure of one of them does it read the rest of the picture. Pictures
// without a doubtful line, as nearly all in the main model's languages are, cost nothing more.
async function others(m, bmp, lines) {
  // Greek the main model knows only without accents: too little to read it, enough to tell that it is Greek.
  const greek = new Set(lines.filter((l) => count(l.text, /\p{Script=Greek}/gu) >= Math.max(2, 0.2 * count(l.text, /\p{L}/gu))));
  const left = new Set(lines.filter((l) => doubtful(l) || greek.has(l)));
  for (const script of [...SCRIPTS].sort((a, b) => (b.name === 'greek') - (a.name === 'greek'))) {
    if (script.name === 'greek' && !greek.size) continue;
    const longest = [...left].filter(isText).sort((a, b) => sizeOf(b.place).w - sizeOf(a.place).w).slice(0, 3);
    if (!longest.length) break;
    const model = await (m.more[script.name] ||= start(m, script.name));
    const read = async (some) => new Map((await readAll(model, bmp, some.map((l) => l.place))).map((r) => [r.place, r]));
    const own = (r) => { const n = count(r.text, script.letters); return n >= 2 && n >= 0.15 * count(r.text, /\p{L}/gu); };
    const tried = await read(longest);
    if (script.gaps) for (const r of tried.values()) await fillGaps(m, bmp, r);
    const good = [...tried.values()].filter(own), [certain, real] = script.alike || [];
    if (!good.some((r) => r.confidence >= (script.sure || 80))) continue;
    if (real && good.reduce((sum, r) => sum + r.confidence, 0) / good.length < certain && !real(good.map((r) => r.text).join(' '))) continue;
    SCRIPTS.sort((a, b) => (b === script) - (a === script));
    const rest = await read(lines.filter((l) => !tried.has(l.place)));
    if (script.gaps) for (const r of rest.values()) await fillGaps(m, bmp, r);
    for (const l of lines) {
      const r = tried.get(l.place) || rest.get(l.place);
      if (!own(r) || r.confidence < 60) continue;
      // A line the main model is sure of stays, unless it saw only the price in it ("비빔밥 11,500원"), or a
      // word in capitals that look the same in both alphabets ("РЕСТОРАН").
      if (!left.has(l) && r.confidence <= l.confidence && /\p{L}/u.test(l.text) && !(script.name === 'cyrillic' && /^[ABCEHKMOPTXY\d\s\p{P}]+$/u.test(l.text))) continue;
      Object.assign(l, { px: r.px, confidence: r.confidence, text: script.tidy ? script.tidy(r.text) : r.text });
      left.delete(l);
    }
    if (script.name === 'arabic') for (const l of left) if (isText(l) && (sparse(l) || l.confidence < 60) && left.delete(l)) Object.assign(l, { text: '', arabic: true });
  }
  // Read by none, though it is text.
  // One line guessed at stays, as it may be right; when most are, the letters are other ones (Amharic).
  const guess = (l) => left.has(l) && isText(l) && l.confidence < 72, guesses = lines.filter(guess).length;
  const most = guesses >= 2 && guesses > lines.filter(isText).length / 2;
  for (const l of lines) l.unread = left.has(l) && (greek.has(l) || (isText(l) && (l.confidence < 60 || (l.confidence < 90 && sparse(l)) || (most && guess(l)))));
  // Where most can't be read, a doubtful line that looks readable ("Irisin 90 un") is made up as well.
  if (lines.filter((l) => l.unread).length > lines.filter(isText).length / 2) for (const l of left) l.unread = true;
  return lines;
}

// The Arabic model leaves out most numbers and Latin words, or reads them in pieces ("خصم  على هواتف  الجديدة").
// The main model knows those well, so it reads every stretch between two Arabic letters that is wider than one.
async function fillGaps(m, bmp, r) {
  const { w: long, h: high } = sizeOf(r.place), signs = [...r.raw];
  const own = signs.flatMap((c, i) => (/[\p{Script=Arabic}٠-٩]/u.test(c) ? [i] : []));
  if (own.length < 2) return;
  const gaps = [-1, ...own].map((a, n) => {
    const b = own[n] ?? signs.length;
    const from = a < 0 ? 0 : r.at[a] * long + 0.2 * high, to = b === signs.length ? long : r.at[b] * long - 0.2 * high;
    return { text: signs.slice(a + 1, b).join(''), next: signs[b] || '', place: to - from > 0.45 * high && part(r.place, from, to) };
  });
  const read = new Map((await readAll(m, bmp, gaps.flatMap((g) => g.place || []))).map((x) => [x.place, x]));
  const fits = (x) => x?.confidence >= 85 && /\d|\p{Script=Latin}{2}/u.test(x.text) && /^[\p{Script=Latin}\d\s.,:/%$€£+\-_@&'()]+$/u.test(x.text);
  r.text = gaps.map((g) => { const x = read.get(g.place); return (fits(x) ? ` ${x.text} ` : g.text) + g.next; }).join('').replace(/\s+/g, ' ').trim();
}
// A stretch of a line, as a place of its own.
function part(px, from, to) {
  if (!px.tilt) return { ...px, x0: px.x0 + from, x1: px.x0 + to };
  const t = px.tilt, off = (from + to - t.w) / 2;
  return { ...px, tilt: { ...t, w: to - from, x: t.x + off * Math.cos(t.angle), y: t.y + off * Math.sin(t.angle) } };
}

async function start({ options }, name) {
  const [data, dict] = await Promise.all([bytes(`paddleocr/${name}.onnx`), list(`paddleocr/${name}.txt`)]);
  return { rec: await ort.InferenceSession.create(data, options), dict };
}

// Letters that look the same in both alphabets come out mixed within a word ("iPhone" with a Russian "о"). A
// word with a letter only one alphabet has is all in that one.
function oneAlphabet(text) {
  const latin = 'ABCEHKMOPTXYaceiopxy', cyrillic = 'АВСЕНКМОРТХУасеіорху';
  const into = (word, from, to) => [...word].map((c) => to[from.indexOf(c)] || c).join('');
  return text.replace(/\p{L}+/gu, (word) => {
    if (!/\p{Script=Latin}/u.test(word) || !/\p{Script=Cyrillic}/u.test(word)) return word;
    const a = into(word, cyrillic, latin), b = into(word, latin, cyrillic);
    return /^\p{Script=Latin}+$/u.test(a) ? a : /^\p{Script=Cyrillic}+$/u.test(b) ? b : word;
  });
}

// "120" can come out as "1२०": a number with any of our digits is all in them.
function oneKindOfDigits(text) {
  return text.replace(/[\d०-९]+/g, (n) => (/\d/.test(n) ? n.replace(/[०-९]/g, (c) => '०१२३४५६७८९'.indexOf(c)) : n));
}

// Arabic comes as it stands in the picture, from left to right. Turned round, with numbers and Latin words
// ("iPhone 15", "15/3", "20%") kept as they are, and brackets, which are drawn the other way, swapped.
function rightToLeft(text) {
  const turn = (t) => [...t].reverse().join('');
  return turn(text.normalize('NFKC'))
    .replace(/[()[\]{}<>«»]/g, (c) => ')(][}{><»«'['()[]{}<>«»'.indexOf(c)])
    .replace(/[$€£%+#@]*[\p{Script=Latin}\d٠-٩۰-۹]+(?:(?:[.,:/٫٬+\-_@&']|(?<=\p{Script=Latin}\S*) | (?=\S*\p{Script=Latin}))[\p{Script=Latin}\d٠-٩۰-۹]+)*[$€£%+]*/gu, turn);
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
    const sure = sum / n; // that it is text at all
    const line = { x0: Math.max(0, x0 - grow), y0: Math.max(0, y0 - grow), x1: Math.min(W, x1 + 1 + grow), y1: Math.min(H, y1 + 1 + grow) };
    // Words on both sides of an upright line (a table, an axis) can be marked as one.
    const cuts = tilt ? [] : bars(d, W, line);
    let from = line.x0;
    for (const to of [...cuts, line.x1]) {
      out.push({ tilt, sure, x0: from * kx, y0: line.y0 * ky, x1: to * kx, y1: line.y1 * ky });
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
  return group.map(({ px, place, w }, n) => {
    let text = '', sure = 0, count = 0, last = 0;
    const at = []; // where each sign stands: a share of the line's length
    for (let s = 0; s < steps; s++) {
      const from = (n * steps + s) * signs;
      let best = 0;
      for (let c = 1; c < signs; c++) if (data[from + c] > data[from + best]) best = c;
      if (best && best !== last) { text += dict[best - 1] ?? ' '; at.push(((s + 0.5) * room) / steps / w); sure += data[from + best]; count++; }
      last = best;
    }
    return { px, place, at, raw: text, text: text.trim(), confidence: count ? (100 * sure) / count : 0 };
  });
}
