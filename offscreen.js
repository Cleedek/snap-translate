// Snap Translate: reads the text in a picture on this computer, for the free Quick translator.
// Nothing here goes to the network. Two readers, each for what it reads best: the fast one
// (lib/fast-reader.js) finds the lines and reads nearly forty languages, and Tesseract.js reads the
// Vietnamese lines, whose tones the fast one has no letters for. If the fast one can't start,
// Tesseract reads the whole picture on its own (readSlowly).

const fast = import('./lib/fast-reader.js');
fast.catch(() => {}); // read falls back

let readers = null; // started once, then reused: loading the language data takes a moment

// Three readers, so the picture's three readings run at once (see read). The third costs about 90 MB
// while the reader is open and saves half a second on every picture.
function startReaders() {
  // Left to itself the reader takes the whole picture as one block of text, like a scanned
  // page. Web pages and photos have text in many separate places (titles, buttons, labels on
  // a pack): the automatic layout finds each of them, and reads more of it right.
  // Set before each picture (layout), as single lines are read with the same workers.
  const start = () => startReader(['vie', 'eng'], false);
  readers = Promise.all([start(), start(), start()]).catch((e) => { readers = null; throw e; });
  return readers;
}

async function startReader(langs, line = true) {
  const url = (p) => chrome.runtime.getURL('vendor/tesseract/' + p);
  const worker = await Tesseract.createWorker(langs, 1, {
    // Tesseract's own worker, wrapped so its setup notes don't show up as errors.
    workerPath: chrome.runtime.getURL('lib/ocr-worker.js'),
    // One build only (SIMD, which every current Chrome has) keeps the extension small.
    corePath: url('tesseract-core-simd-lstm.wasm.js'),
    langPath: url('lang'),
    workerBlobURL: false,
    cacheMethod: 'none',
  });
  if (line) await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_LINE });
  return worker;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.target !== 'offscreen') return false;
  // One after the other: started together, they slow each other down, and the fast one is needed first.
  if (msg.type === 'warm') {
    fast.then((f) => f.warm()).catch(() => {}).then(() => readers || startReaders()).catch(() => {});
    reply({ ok: true });
    return false;
  }
  if (msg.type !== 'ocr') return false;
  read(msg.img).then((r) => reply({ ok: true, ...r }), (e) => reply({ ok: false, error: String(e && e.message || e) }));
  return true;
});

// One block per paragraph, each line with its own place in the picture (0 to 1000,
// like the AI translators), so a translation can be painted line by line. And "unread": whether
// there is text, more than was read, in letters no reader here knows.
async function read(img) {
  // The picture's bytes, handed to the reader as they are (a data URL would be decoded again, slowly).
  const bytes = Uint8Array.from(atob(img.data), (c) => c.charCodeAt(0));
  const bmp = await createImageBitmap(new Blob([bytes], { type: img.mime }));
  let lines, unread;
  try {
    ({ lines, unread } = await (await fast).lines(bmp));
  } catch (e) { return { blocks: await readSlowly(img, bytes, bmp), unread: false }; }
  lines = await withArabic(await withTones(lines, bmp), bmp);
  // Czech and Slovak ť, ď and ľ look like a letter and an apostrophe, and are read so ("zistit' viac").
  if (/[čřšžěůňĺŕ]/i.test(lines.map((l) => l.text).join(' '))) {
    const soft = { t: 'ť', d: 'ď', l: 'ľ', L: 'Ľ' };
    lines = lines.map((l) => ({ ...l, text: l.text.replace(/([tdlL])['’]/g, (m, c) => soft[c]) }));
  }
  // Turkish capitals: "PAZARTESi" is "PAZARTESİ".
  lines = lines.map((l) => ({ ...l, text: l.text.replace(/(?<=\p{Lu}{2})i(?!\p{Ll})/gu, 'İ') }));
  const box = ({ x0, y0, x1, y1 }) => [y0 / bmp.height, x0 / bmp.width, y1 / bmp.height, x1 / bmp.width].map((n) => Math.round(n * 1e5) / 100);
  const px = await SnapPixels.open(bmp);
  // Fences, windows and patterns can look like a Chinese or Japanese sign or two. In a picture whose
  // text is in other letters such a short line isn't text.
  const signs = (t) => (t.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) || []).length;
  const all = lines.map((l) => l.text).join(''), foreign = signs(all) < 0.2 * (all.match(/\p{L}/gu) || []).length;
  // An icon can look like a letter or two (a book like "明", a radio like "Oo"). Real ones have strokes
  // about as thick as that text has in any font, and are read with hardly a doubt.
  const icon = (l) => {
    if (l.px.tilt || (l.text.match(/[\p{L}\d]/gu) || []).length > 2 || l.confidence >= 95) return false;
    const m = px.measure(box(l.px), l.text), s = m && SnapPixels.sample(l.text, 600, 'system-ui', m.y2 - m.y1, m.light);
    return !s || m.thick < 0.55 * s.thick || m.thick > 2 * s.thick || m.soft > 0.42; // or of more colours than two
  };
  const blocks = inBlocks(lines.filter((l) => !icon(l) && !(foreign && signs(l.text) && l.text.length <= 4) && /\p{L}/u.test(l.text) && (l.text.match(/[\p{L}\d]/gu) || []).length >= (/[\p{Script=Han}]/u.test(l.text) ? 1 : 2))
    // A tilted line also says how tall it really is (its box is taller) and its slope (lib/typeset.js).
    .map((l) => ({ lines: [{ text: l.text, box: box(l.px), ...(l.px.tilt && { tilt: { angle: l.px.tilt.angle, high: l.px.tilt.h / bmp.height } }) }] })), bmp.height / bmp.width, px);
  return { blocks, unread: unread > 0 && unread >= blocks.reduce((n, b) => n + b.lines.length, 0) };
}

// Paragraphs of lines, as the readers give them, into blocks to translate, top to bottom.
function inBlocks(paragraphs, ratio, px) {
  // One text is in one colour, and nothing is drawn between its lines: a blue heading and the first
  // item under it, or a name and the green "online", are two.
  const inks = new Map(), ink = (l) => { if (!inks.has(l)) inks.set(l, px.colours(l.box)); return inks.get(l); };
  const parted = (up, l) => {
    if (!px || up.tilt || l.tilt) return false;
    const a = ink(up), b = ink(l);
    return (a.busy < 10 && b.busy < 10 && Math.hypot(...a.ink.map((v, i) => v - b.ink[i])) > 70) || px.ruled(up.box, l.box);
  };
  return regroup(paragraphs, ratio)
    .flatMap((lines) => flows(lines.map(({ text, box, tilt }) => ({ text, box, ...(tilt && { tilt }) })), ratio, parted).map(blockOf))
    .sort((a, b) => a.box[0] - b.box[0] || a.box[1] - b.box[1]);
}

// ---------- Vietnamese ----------

// Letters only Vietnamese has and the fast reader knows, and those it has no letter for at all.
const VIET_KNOWN = /[ơưƠƯ]/, VIET_TONED = /[ạảẹẻẽịỉọỏụủỳỵỷỹấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]/i;
// How much of a text could be Vietnamese read without its tones. Vietnamese words are single
// syllables of a few set shapes, even with a letter missing ("mt" for "một"); "coffee" or "den" with
// Czech marks isn't one. 0 to 1.
const SYLLABLE = /^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdđghklmnpqrstvx])?[aàáâãăeèéêiìíoòóôõơuùúưyý]{0,3}(ch|ng|nh|[cmnpt])?$/i;
function vietnamese(text) {
  const words = text.match(/\p{L}+/gu) || [];
  return words.length ? words.filter((w) => SYLLABLE.test(w)).length / words.length : 0;
}

// The lines that may be Vietnamese, read once more by Tesseract, one line at a time: the fast reader
// already found them, so it needn't search the whole picture three times.
async function withTones(lines, bmp) {
  const all = lines.map((l) => l.text).join(' ');
  const likely = VIET_KNOWN.test(all) || (vietnamese(all) > 0.75 && all.split(/\s+/).length >= 4);
  const again = lines.filter((l) => !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(l.text) && /\p{L}/u.test(l.text)
    && (VIET_KNOWN.test(l.text) || vietnamese(l.text) >= (likely ? 0.3 : 0.6)));
  if (!again.length) return lines;
  const { cut, sizeOf } = await fast, workers = await (readers || startReaders());
  await Promise.all(workers.map((w) => w.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_LINE })));
  const read = new Map(), todo = [...again].sort((a, b) => (b.px.x1 - b.px.x0) - (a.px.x1 - a.px.x0)); // the longest first, so the workers finish together
  await Promise.all(workers.map(async (worker) => {
    for (let l; (l = todo.shift());) {
      const { data } = await worker.recognize(lineCopy((g, w, h) => cut(g, bmp, l.px, w, h), sizeOf(l.px)));
      read.set(l, { text: data.text.replace(/\s+/g, ' ').trim(), confidence: data.confidence });
    }
  }));
  return lines.map((l) => {
    const r = read.get(l);
    if (!r || !r.text) return l;
    // In a Vietnamese picture Tesseract's reading, unless it is unsure. Elsewhere only with letters that prove it.
    // (at least every third word of real Vietnamese has one: a single "mỉ" in a Spanish line is a speck).
    const toned = r.text.split(' ').filter((word) => VIET_TONED.test(word)).length;
    return (likely && r.confidence >= 60) || (toned * 3 >= r.text.split(' ').length && r.confidence >= 80) ? { ...l, text: l.confidence >= 90 ? together(l.text, r.text) : r.text } : l;
  });
}

// Two readings of a Vietnamese line made into one. The fast reader is right about the letters it
// knows and leaves out those it doesn't ("Ph bò tái"); Tesseract has them all but takes a round "a"
// for "o" ("Phở bò tới"). Laid side by side letter by letter: what the fast one read stays, unless
// Tesseract saw the same letter with more marks, and what it left out comes from Tesseract.
function together(known, toned) {
  const a = [...known.normalize('NFC')], b = [...toned.normalize('NFC')];
  const parts = (c) => { const d = c.toLowerCase().replace('đ', 'd\u0335').normalize('NFD'); return { letter: d[0], marks: [...d.slice(1)] }; };
  const like = (x, y) => (x === y ? 0 : parts(x).letter === parts(y).letter ? 0.1 : /\s/.test(x) || /\s/.test(y) ? 3 : 1.2);
  const left = (c) => (VIET_TONED.test(c) ? 0.4 : /\s/.test(c) ? 0.5 : 1); // left out by the fast reader
  const cost = Array.from({ length: a.length + 1 }, () => new Float32Array(b.length + 1));
  for (let i = 0; i <= a.length; i++) for (let j = 0; j <= b.length; j++) {
    if (!i && !j) continue;
    cost[i][j] = Math.min(
      i && j ? cost[i - 1][j - 1] + like(a[i - 1], b[j - 1]) : Infinity,
      i ? cost[i - 1][j] + 1 : Infinity,
      j ? cost[i][j - 1] + left(b[j - 1]) : Infinity);
  }
  let out = '';
  const same = (x, y) => Math.abs(x - y) < 1e-3;
  for (let i = a.length, j = b.length; i || j;) {
    if (i && j && same(cost[i][j], cost[i - 1][j - 1] + like(a[i - 1], b[j - 1]))) {
      const x = parts(a[--i]), y = parts(b[--j]);
      // The same letter with a tone the fast one doesn't know (it takes "ả" for "à"), or with more marks.
      out = (x.letter === y.letter && (VIET_TONED.test(b[j]) || x.marks.every((m) => y.marks.includes(m))) ? b[j] : a[i]) + out;
    } else if (j && same(cost[i][j], cost[i][j - 1] + left(b[j - 1]))) out = b[--j] + out;
    else { i--; if (/[\p{L}\d]/u.test(a[i])) out = a[i] + out; }
  }
  return out.replace(/\s+/g, ' ').trim();
}

// ---------- Arabic and Persian ----------

// The fast reader finds Arabic and reads it even on a photo, but skips commas and dots, misses letters in small
// print and writes Persian with Arabic letters. Tesseract gets those right and is lost on a photo, which it says itself:
// each line is Tesseract's when it is sure, else the fast one's. Persian has four letters Arabic hasn't; when
// none was seen (small print), the longest line is read both ways, and the surer one says which it is.
const arabic = {}; // Tesseract's readers of Arabic and Persian, each started once
async function withArabic(lines, bmp) {
  const again = lines.filter((l) => l.arabic || /\p{Script=Arabic}{2}/u.test(l.text));
  if (!again.length) return lines;
  const read = new Map();
  try {
    const { cut, sizeOf } = await fast;
    const by = async (lang, l) => (await (arabic[lang] ||= startReader(lang))).recognize(lineCopy((g, w, h) => cut(g, bmp, l.place, w, h), sizeOf(l.place))); // with its margin: on faint text the trimmed place cuts into letters
    let lang = 'fas';
    if (!again.some((l) => /[پچژگ]/.test(l.text))) {
      const longest = again.reduce((a, b) => (sizeOf(b.px).w > sizeOf(a.px).w ? b : a));
      const ara = await by('ara', longest), fas = await by('fas', longest);
      if (fas.data.confidence <= ara.data.confidence + 3) lang = 'ara';
    }
    for (const l of again) {
      const { data } = await by(lang, l);
      const text = data.text.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim(); // marks of direction, not letters
      // Tesseract takes Latin words for numbers ("iPhone" for "108026") and "50%" for "9650": with any other
      // numbers or Latin than the fast one saw, the fast one's reading stays.
      const others = (t) => (t.match(/[\p{Script=Latin}\d]+/gu) || []).join(' ');
      if (data.confidence >= 70 && /\p{Script=Arabic}/u.test(text) && (!l.text || others(l.text) === others(text))) read.set(l, text);
    }
  } catch (e) { for (const k in arabic) delete arabic[k]; } // the fast one's reading then
  return lines.map((l) => (read.has(l) ? { ...l, text: read.get(l) } : l)).filter((l) => l.text);
}

// One line on its own as Tesseract likes it: dark on light, in grey, with a margin. As grey pixels (PGM).
function lineCopy(draw, { w: long, h: high }) {
  const k = Math.min(2, Math.max(0.5, 56 / high)), edge = 10;
  const w = Math.max(1, Math.round(long * k)), h = Math.max(1, Math.round(high * k));
  const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  g.filter = 'grayscale(1)';
  g.imageSmoothingQuality = 'high';
  draw(g, w, h);
  const d = g.getImageData(0, 0, w, h).data, counts = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) counts[d[i * 4]]++;
  // The usual brightness is the background; the letters are on its further side.
  const at = (share) => { let n = share * w * h, v = 0; while (v < 255 && (n -= counts[v]) > 0) v++; return v; };
  const lo = at(0.01), hi = at(0.99), light = at(0.5) - lo < hi - at(0.5), range = Math.max(1, hi - lo);
  const W = w + 2 * edge, H = h + 2 * edge, head = new TextEncoder().encode(`P5\n${W} ${H}\n255\n`);
  const pgm = new Uint8Array(head.length + W * H).fill(255);
  pgm.set(head);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Math.min(255, Math.max(0, ((d[(y * w + x) * 4] - lo) * 255) / range));
    pgm[head.length + (y + edge) * W + x + edge] = light ? 255 - v : v;
  }
  return pgm;
}

// ---------- Tesseract alone, when the fast reader can't start ----------

async function readSlowly(img, bytes, bmp) {
  const workers = await (readers || startReaders()), [one, two, three] = workers;
  await Promise.all(workers.map((w) => w.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.AUTO })));
  const at = (k) => ({ w: Math.round(bmp.width * k), h: Math.round(bmp.height * k) });
  const pass = async (worker, pic, size) => paragraphs(await worker.recognize(pic, {}, { blocks: true }), size);
  // The copies' size. On a sharp (Retina) screen the letters are big enough as they are: twice the
  // size took twice as long and read no better, small print included. On others, half as big again.
  const k = img.density >= 1.3 ? 1 : 1.5;
  // Readings at once. The picture as it is, at its own size, reads big lettering best. The
  // other is a copy (see k) with the background taken out (see cleanCopy): it reads
  // small lettering with its accents ("THÙNG NƯỚC" where the first had "THUNG NUGC"), light text
  // on dark, and white text on a colour, which the first misses. The first starts right away,
  // while the copy is still being made.
  const first = pass(one, bytes, at(1));
  // A third reading, on its own reader: the copy with light and dark swapped.
  // Light lettering on a dark button next to a photo ("Đặt bàn ngay" on a poster) was missed by both
  // others at most sizes: the reader took the button for part of the photo. Swapped, it is dark on
  // light, and was found at every size tried (see missed for what is taken from it).
  const copy = swappedCopy(bmp, at(k));
  const swapped = pass(three, copy.pgm, at(k));
  const clean = await cleanCopy(bmp, at(k));
  const [found, small, light] = await Promise.all([first, pass(two, clean, at(k)), swapped]);
  return inBlocks(missed(merge(found, small), light, copy), bmp.height / bmp.width);
}

// The two readings cut one text into paragraphs differently, so a headline's two lines can
// arrive apart. Paragraphs that follow closely, same size and one under the other, go together
// here; flows then decides what really belongs together.
// How tall a line is, for comparing it with its neighbours. Two marks on one letter ("mỗi") make a
// line stand a quarter taller than the same size without them.
const heightOf = (l, ratio) => (l.box[2] - l.box[0]) * ratio * (/\p{L}[\u0300-\u0314]{2}/u.test(l.text.normalize('NFD').replace(/[\u031b\u0323]/g, '')) ? 0.76 : 1);

function regroup(paragraphs, ratio) {
  const high = (l) => heightOf(l, ratio);
  const groups = [];
  for (const p of [...paragraphs].sort((a, b) => a.lines[0].box[0] - b.lines[0].box[0])) {
    const follows = groups.find((g) => {
      const up = g.at(-1), l = p.lines[0], tall = Math.max(high(up), high(l));
      return Math.abs(high(up) - high(l)) < 0.35 * tall && l.box[0] >= up.box[2] - 0.45 * (up.box[2] - up.box[0])
        && (l.box[0] - up.box[2]) * ratio < 0.9 * tall && l.box[1] < up.box[3] && up.box[1] < l.box[3];
    });
    if (follows) follows.push(...p.lines);
    else groups.push([...p.lines]);
  }
  return groups;
}

// A paragraph as the reader sees it can be running text wrapped at the end of each line, or
// separate lines stacked up (a menu, a title with a subtitle). Running text is translated and
// set as one, so its meaning isn't cut at the old line ends and it can wrap anew in the other
// language. A line continues the one above when it is close and the same size, and its first
// word wouldn't have fitted on the line above, the way wrapping works. A short centred stack
// is a headline. "ratio" turns a height into the width units of the boxes.
function flows(lines, ratio, parted = () => false) {
  const high = (l) => heightOf(l, ratio), wide = (l) => l.box[3] - l.box[1];
  const column = Math.max(...lines.map(wide));
  const caps = (s) => s === s.toLocaleUpperCase();
  const out = [[lines[0]]];
  for (let i = 1; i < lines.length; i++) {
    const up = lines[i - 1], l = lines[i], tall = Math.max(high(up), high(l));
    const close = Math.abs(high(up) - high(l)) < 0.35 * tall && (l.box[0] - up.box[2]) * ratio < 0.9 * tall;
    // Chinese and Japanese have no spaces: a line can break after any sign.
    const signs = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(l.text);
    const firstWord = (wide(l) * (signs ? 2 : l.text.split(' ')[0].length + 1)) / Math.max(1, l.text.length);
    const fellOff = wide(up) + firstWord > column * 0.97;
    // Letters without capitals: there two lines that both end in a price ("비빔밥 11,500원") are two items.
    const priced = (x) => /[\p{Script=Hangul}\p{Script=Arabic}\p{Script=Thai}\p{Script=Devanagari}\p{Script=Tamil}\p{Script=Telugu}]/u.test(x.text) && /[\d٠-٩۰-۹०-९]\s?[\p{L}\p{M}\p{Sc}]{0,8}$/u.test(x.text);
    const finished = /[.!?:;…。！？।]$/.test(up.text) || (priced(up) && priced(l));
    // A capital usually starts a new item, but in running text it can be a name that happened to
    // wrap: "… VinFast Sơn / Đồng." is one place, and alone "Đồng." was translated as "Copper.".
    // Running text: a long line above, or three lines already joined. After those, a short line
    // closes the paragraph even when it would have fitted above (people break lines by hand).
    const long = out.at(-1).length >= 3, running = long || signs || up.text.split(' ').length >= 8;
    const startsNew = /^\p{Lu}/u.test(l.text) && !caps(l.text) && !running;
    const edge = /[\p{Script=Arabic}]/u.test(l.text) ? 3 : 1; // where lines start: on the right in Arabic
    const closes = long && i === lines.length - 1 && Math.abs(up.box[edge] - l.box[edge]) < 0.5 * tall;
    // Prices or numbers under one another are a column, each its own ("65.000đ", "55.000đ").
    const number = (x) => /^\d\S*( \p{L}{1,3}|\s?\p{Sc})?$/u.test(x.text);
    if (number(up) && number(l)) { out.push([l]); continue; }
    const centred = Math.abs(up.box[1] + up.box[3] - l.box[1] - l.box[3]) / 2 < 0.5 * tall && Math.abs(up.box[edge] - l.box[edge]) > 0.5 * tall;
    if (close && !parted(up, l) && (((fellOff || closes) && !finished && !startsNew) || (centred && lines.length <= 3 && !finished))) out.at(-1).push(l);
    else out.push([l]);
  }
  return out;
}

// Two readings of one picture, compared line by line: one paragraph's box can span lines that
// were missed in between. A line both read keeps the surer reading. The grey copy often reads
// coloured lettering better, accents and all ("THÙNG NƯỚC" where the first pass had "THUNG NUGC",
// which Google Translate can't make sense of). When both read the same letters, each word
// keeps the reading with more accents: the reader drops accents far more often than it
// makes them up, and its confidence doesn't tell ("SAN" scored higher than "SẢN").
function merge(found, again) {
  const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const marks = (s) => s.normalize('NFD').length - plain(s).length;
  const seen = found.flatMap((f) => f.lines), worse = new Set();
  const better = again.map((p) => ({ lines: p.lines.filter((l) => {
    const same = seen.filter((f) => overlap(f.box, l.box) > 0.3);
    if (same.length === 1 && plain(same[0].text) === plain(l.text) && same[0].words.length === l.words.length) {
      same[0].words = same[0].words.map((w, i) => (marks(l.words[i].text) > marks(w.text) ? l.words[i] : w));
      same[0].text = say(same[0].words);
      return false;
    }
    // The same letters with a space lost ("ISHERE" for "IS HERE"): the one with more words.
    const joined = (x) => plain(x).replace(/\s+/g, '');
    if (same.length === 1 && joined(same[0].text) === joined(l.text)) {
      if (l.words.length <= same[0].words.length) return false;
      worse.add(same[0]);
      return true;
    }
    // Otherwise the reading with more letters ("Fresh orange juice" over "orange juice"), or the surer one.
    const letters = (x) => (x.text.match(/\p{L}/gu) || []).length;
    if (same.some((f) => letters(f) > letters(l) * 1.1 || (letters(f) * 1.1 >= letters(l) && f.confidence >= l.confidence))) return false;
    same.forEach((f) => worse.add(f));
    return true;
  }) }));
  return [...found.map((p) => ({ lines: p.lines.filter((l) => !worse.has(l)) })), ...better].filter((p) => p.lines.length);
}

// From the swapped reading, only light lettering on a darker ground (what it is there for), and of that
// mostly the lines nothing else found: on dark lettering it reads worse ("moi ngay" where the others had
// "mỗi ngày"), and on writing the reader doesn't know (Japanese, Arabic) it makes up words ("go yas JS").
// It also takes the place of a line it read clearly better (see below), in that line's own place, so
// its paragraph stays whole.
function missed(paragraphs, swapped, copy) {
  const seen = paragraphs.flatMap((p) => p.lines), instead = new Map();
  const weakest = (l) => Math.min(...l.words.map((w) => w.confidence));
  const letters = (l) => (l.text.match(/\p{L}/gu) || []).length;
  const more = swapped.map((p) => ({ lines: p.lines.filter((l) => {
    if (!lightOnDark(copy, l.box)) return false;
    const same = seen.filter((f) => overlap(f.box, l.box) > 0);
    // Found by it alone: surer than the usual cut, and a word, not a couple of signs ("H8", "Co").
    if (!same.length) return l.confidence >= 80 && letters(l) >= 3;
    const [f] = same;
    if (same.length !== 1 || instead.has(f) || weakest(l) < 75) return false;
    // Surer, with as many letters ("Đặt ban ngay" for "Đặt bònn"), or as sure and reaching further with
    // clearly more ("Đặt ban ngay" for "ban ngay", the first word lost on the button's dark edge).
    const surer = weakest(f) < 75 && l.confidence > f.confidence + 5 && letters(l) >= letters(f) * 0.9;
    const longer = l.confidence >= f.confidence - 5 && letters(l) > letters(f) * 1.2 && l.box[1] <= f.box[1] + 5 && l.box[3] >= f.box[3] - 5;
    if (surer || longer) instead.set(f, l);
    return false;
  }) }));
  const kept = paragraphs.map((p) => ({ lines: p.lines.map((l) => instead.get(l) || l) }));
  return [...kept, ...more].filter((p) => p.lines.length);
}

// Whether the text in a box of the swapped copy is light on a darker ground in the picture: its usual
// brightness lies nearer the dark end than the light end (as in cleanCopy, so white on orange counts too).
function lightOnDark({ grey, W, H }, box) {
  const y0 = Math.floor(box[0] * H / 1000), x0 = Math.floor(box[1] * W / 1000);
  const y1 = Math.ceil(box[2] * H / 1000), x1 = Math.ceil(box[3] * W / 1000);
  const counts = new Uint32Array(256);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { counts[255 - grey[y * W + x]]++; n++; }
  if (!n) return false;
  let lo = 0, hi = 255, usual = 0, need = (n >> 1) + 1;
  while (!counts[lo]) lo++;
  while (!counts[hi]) hi--;
  while ((need -= counts[usual]) > 0) usual++;
  return usual - lo < hi - usual;
}

// The picture at the given size in grey, light and dark swapped, as grey pixels (PGM, as cleanCopy),
// and those pixels on their own, for lightOnDark.
function swappedCopy(bmp, { w: W, h: H }) {
  const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  g.filter = 'grayscale(1)';
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const head = new TextEncoder().encode(`P5\n${W} ${H}\n255\n`);
  const pgm = new Uint8Array(head.length + W * H);
  pgm.set(head);
  const grey = pgm.subarray(head.length);
  for (let i = 0; i < W * H; i++) grey[i] = 255 - d[i * 4];
  return { pgm, grey, W, H };
}

// The words of a line as one text, without the stray marks frames leave at its ends.
const say = (words) => words.map((w) => w.text).join(' ').replace(/^[|`~_¬«»\s]+|[|`~_¬«»\s]+$/g, '');

// A block of lines, with the box around them all.
function blockOf(lines) {
  const box = [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...lines.map((l) => l.box[k])));
  return { text: lines.map((l) => l.text).join('\n'), box, lines };
}

function paragraphs({ data }, img) {
  const box = (b) => [b.y0 / img.h, b.x0 / img.w, b.y1 / img.h, b.x1 / img.w].map((n) => Math.round(n * 1000));
  const out = [];
  for (const block of data.blocks || []) {
    for (const p of block.paragraphs || []) {
      // Shadows and patterns come out as low-confidence specks with no letters in them.
      // Edges of banners and frames come out as stray marks (| ¬ ~ « or a lone digit) at
      // the ends of a line: dropped word by word, so they don't stretch the line's box
      // over its neighbours. Words in the middle stay, so "6h - 22h" keeps its dash.
      const junk = (w) => !/[\p{L}\d]/u.test(w.text) || w.confidence < 60;
      const lines = (p.lines || [])
        .flatMap((l) => {
          // Words far apart (a gap over 1.5 times their usual height) are separate pieces of
          // text, like two columns of a menu, each with its own box. The usual height, not the
          // line's: one tall speck at the end makes the line twice as tall, and captions under
          // cards side by side then came out as one line across all of them.
          const heights = (l.words || []).map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b);
          const apart = 1.5 * heights[heights.length >> 1];
          // Dot leaders on a menu ("Phở bò ........ 65.000đ") come out as words of dots or one
          // repeated letter ("eee"): they part the name from the price, like a gap, and are dropped.
          // Left in, they joined the two and pulled the line's confidence under the cut, so whole
          // rows of a menu went missing.
          const leader = (w) => /^[.·•…_\-–—:]{2,}$/u.test(w.text) || (w.confidence < 70 && /^(.)\1{2,}$/u.test(w.text))
            || (w.confidence < 60 && !/[\p{L}\d]/u.test(w.text)); // a stray frame mark between a name and its price
          const pieces = [];
          let cut = false;
          for (const w of l.words || []) {
            if (leader(w)) { cut = true; continue; }
            const last = pieces.at(-1)?.at(-1);
            if (last && !cut && w.bbox.x0 - last.bbox.x1 <= apart) pieces.at(-1).push(w);
            else pieces.push([w]);
            cut = false;
          }
          return pieces.map((words) => {
            // "( đi được hơn 100km)": a bracket that closes later in the line is no stray mark.
            // Dropped, it stayed on the picture under the translation.
            const opens = (w) => w.text === '(' && words.some((x) => x.text.includes(')'));
            while (words.length && junk(words[0]) && !opens(words[0])) words.shift();
            while (words.length && junk(words.at(-1))) words.pop();
            if (!words.length) return null;
            // Up and down, the line's height, but no further than its own words reach (and a
            // quarter more): one line of the reader can join pieces at different heights, like
            // titles on cards side by side, and would then cover the text under some of them.
            const top = Math.min(...words.map((w) => w.bbox.y0)), bottom = Math.max(...words.map((w) => w.bbox.y1)), pad = (bottom - top) / 4;
            const b = { x0: Math.min(...words.map((w) => w.bbox.x0)), y0: Math.max(l.bbox.y0, top - pad), x1: Math.max(...words.map((w) => w.bbox.x1)), y1: Math.min(l.bbox.y1, bottom + pad) };
            const confidence = words.reduce((sum, w) => sum + w.confidence, 0) / words.length;
            return { text: say(words), box: box(b), confidence, words: words.map(({ text, confidence }) => ({ text, confidence })) };
          });
        })
        // Photos and patterns read as letters ("TU", "wl", "PS?" on product packs) score well
        // under 75; real text scores around 90. A very short line has to be surer still.
        .filter((l) => {
          const signs = l ? (l.text.match(/[\p{L}\d]/gu) || []).length : 0; // letters and digits, so "90.000 đ" counts
          return signs >= 2 && /\p{L}/u.test(l.text) && l.confidence >= (signs <= 3 ? 88 : 75);
        });
      // Texts side by side, like product cards in a row, come out as one paragraph with a
      // piece of each on every line. Pieces under one another stay together, each column
      // its own block, so each is translated, painted and listed on its own.
      const columns = [];
      for (const l of lines) {
        const col = columns.find((c) => l.box[1] < c.at(-1).box[3] && c.at(-1).box[1] < l.box[3]);
        if (col) col.push(l);
        else columns.push([l]);
      }
      // The block's box from its kept lines only, for the same reason.
      out.push(...columns.map(blockOf));
    }
  }
  return out;
}

// A copy, at the given size, showing only thin strokes, as dark on white: lettering in any colour,
// light or dark, on any colour or gradient. What letters are made of is thinner than a set width,
// and backgrounds, buttons and cards are wider. So: spread the bright pixels by that width, then the
// dark ones back, and thin dark strokes are gone (the same the other way round for light ones),
// while flat areas keep their sharp edges. The difference from the original is the strokes.
async function cleanCopy(bmp, { w: W, h: H }) {
  const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  g.filter = 'grayscale(1)';
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const grey = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) grey[i] = d[i * 4];
  const R = Math.max(8, Math.round(Math.max(W, H) / 110));
  const lightGone = spread(spread(grey, W, H, R, false), W, H, R, true);
  const darkGone = spread(spread(grey, W, H, R, true), W, H, R, false);
  // Grey pixels as they are (PGM): the reader takes them without unpacking a PNG first.
  const head = new TextEncoder().encode(`P5\n${W} ${H}\n255\n`);
  const pgm = new Uint8Array(head.length + W * H), out = pgm.subarray(head.length);
  pgm.set(head);
  // Between dense letters the background looks like thin strokes of the other kind, so each small
  // spot has to say which kind its letters are: those on the side away from the usual brightness
  // around it. The spots overlap, so the choice doesn't jump at the edge of a button.
  // Counting how many pixels have each brightness gives the darkest, the usual and the brightest without sorting.
  const counts = new Uint32Array(256);
  for (let ty = 0; ty < H; ty += R) for (let tx = 0; tx < W; tx += R) {
    const top = Math.max(0, ty - R), bottom = Math.min(H, ty + 2 * R), left = Math.max(0, tx - R), right = Math.min(W, tx + 2 * R);
    counts.fill(0);
    let n = 0;
    for (let y = top; y < bottom; y += 3) for (let x = left; x < right; x += 3) { counts[grey[y * W + x]]++; n++; }
    let lo = 0, hi = 255, usual = 0, need = (n >> 1) + 1;
    while (!counts[lo]) lo++;
    while (!counts[hi]) hi--;
    while ((need -= counts[usual]) > 0) usual++;
    const lightText = usual - lo < hi - usual;
    for (let y = ty; y < Math.min(H, ty + R); y++) for (let x = tx; x < Math.min(W, tx + R); x++) {
      const i = y * W + x, stroke = lightText ? grey[i] - lightGone[i] : darkGone[i] - grey[i];
      // Stretched: white on orange is only about 60 levels apart.
      out[i] = Math.max(0, 255 - stroke * 3);
    }
  }
  return pgm;
}

// Every pixel takes the brightest (max) or darkest value within R pixels, across and then up and down.
// Running over blocks of the window's size keeps it quick, however wide the window is. Each row and
// column is copied into one reused buffer and worked on in place: no function call per pixel.
function spread(src, W, H, R, max) {
  const size = 2 * R + 1, most = Math.max(W, H);
  const head = new Uint8Array(most), tail = new Uint8Array(most), buf = new Uint8Array(most), res = new Uint8Array(most);
  const line = (n) => {
    for (let i = 0; i < n; i++) {
      const v = buf[i], p = head[i - 1];
      head[i] = i % size === 0 ? v : max ? (p > v ? p : v) : (p < v ? p : v);
    }
    for (let i = n - 1; i >= 0; i--) {
      const v = buf[i], p = tail[i + 1];
      tail[i] = i === n - 1 || (i + 1) % size === 0 ? v : max ? (p > v ? p : v) : (p < v ? p : v);
    }
    const lastBlock = Math.floor((n - 1) / size);
    for (let i = 0; i < n; i++) {
      if (i < R) { res[i] = head[Math.min(n - 1, i + R)]; continue; }
      const a = tail[i - R];
      if (i + R >= n && Math.floor((i - R) / size) === lastBlock) { res[i] = a; continue; }
      const b = i + R >= n ? head[n - 1] : head[i + R];
      res[i] = max ? (a > b ? a : b) : (a < b ? a : b);
    }
  };
  const across = new Uint8Array(W * H), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { buf.set(src.subarray(y * W, y * W + W)); line(W); across.set(res.subarray(0, W), y * W); }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) buf[y] = across[y * W + x];
    line(H);
    for (let y = 0; y < H; y++) out[y * W + x] = res[y];
  }
  return out;
}

// How much of the smaller box the two boxes share (0 to 1).
function overlap(a, b) {
  const h = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const w = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (h <= 0 || w <= 0) return 0;
  const area = (x) => (x[2] - x[0]) * (x[3] - x[1]);
  return (h * w) / Math.min(area(a), area(b));
}
