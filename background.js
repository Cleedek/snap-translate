// Snap Translate: the background worker. It starts the picker on the page,
// takes the screenshot, crops it to the chosen area and asks the chosen model.

importScripts('lib/i18n.js', 'lib/settings.js', 'lib/whats-new.js', 'lib/goodbye.js');

// The "why did you leave?" page Chrome opens after the extension is removed (lib/goodbye.js).
// It also gets the last websites where a picture was translated and use=quick~37~1732700000: the translator,
// pictures translated and when it was installed (seconds; empty for installs from before this was added, when the
// counter didn't exist yet). All after "#", so it stays in the browser until the person presses Send.
setupGoodbye({
  ext: 'snap-translate', i18n: SnapI18n, usageKeys: ['settings', 'pictures', 'installedAt'],
  usage: async () => {
    const { settings = {}, pictures = 0, installedAt } = await chrome.storage.local.get(['settings', 'pictures', 'installedAt']);
    const provider = /^[a-z]{1,12}$/.test(settings.provider || '') ? settings.provider : 'quick';
    return `${provider}~${pictures}~${installedAt ? Math.floor(installedAt / 1000) : ''}`;
  },
});
// A new install: the welcome page (welcome.html) opens once, to choose the language and try it.
// Until a language is chosen there or in the popup, the first results ask too (overlay.js).
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install') return;
  await chrome.storage.local.set({ installedAt: Date.now(), targetAsk: SNAP_TARGET_ASKS });
  chrome.tabs.create({ url: 'welcome.html' });
});
const t = SnapI18n.t;

// ---------- ways in: right-click menu, shortcut, popup button ----------

// The menu is rebuilt in the new language when it changes in the popup.
// Rebuilds run one after another: two at once (quick language switches) would
// both add the same entries and Chrome refuses the second copy of an id.
let menusQueue = Promise.resolve();
function createMenus() {
  menusQueue = menusQueue.then(buildMenus, buildMenus);
  return menusQueue;
}
async function buildMenus() {
  await SnapI18n.load();
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({ id: 'image', title: t('Translate picture'), contexts: ['image'] });
  chrome.contextMenus.create({ id: 'area', title: t('Translate an area…'), contexts: ['page', 'selection', 'link', 'video', 'frame'] });
  chrome.contextMenus.create({ id: 'page', title: t('Translate this page'), contexts: ['page', 'selection', 'link', 'frame'] });
}
chrome.runtime.onInstalled.addListener(createMenus);
chrome.runtime.onInstalled.addListener(rememberUpdate);
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.uiLang) createMenus(); });

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!(tab?.id >= 0)) return; // Chrome leaves out the tab for some places the menu opens (not a web page)
  const msg = info.menuItemId === 'image' && info.frameId === 0 ? { type: 'image', src: info.srcUrl }
    : info.menuItemId === 'page' ? { type: 'page' } : { type: 'pick' };
  start(tab.id, msg).catch(() => {});
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'start-selection' && tab) start(tab.id, { type: 'pick' }).catch(() => {});
});

// The page script is added only when asked for (activeTab), never to every site.
// The welcome page is the extension's own and can't take a page script: it loads one itself
// (welcome.html), so there the message alone is enough.
async function start(tabId, msg) {
  warmReader();
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['lib/i18n.js', 'lib/theme.js', 'lib/pixels.js', 'lib/typeset.js', 'overlay.js'] });
  } catch (e) {
    await chrome.tabs.sendMessage(tabId, msg).catch(() => { throw e; });
    return;
  }
  await chrome.tabs.sendMessage(tabId, msg);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.target === 'offscreen') return false;
  // The worker may have just woken up: read the interface language before answering.
  const answer = (p) => SnapI18n.load().then(() => p).then((v) => reply({ ok: true, ...v }), (e) => reply({ ok: false, error: e.message }));
  switch (msg.type) {
    case 'start':
      answer(start(msg.tabId, { type: msg.page ? 'page' : 'pick' }).catch(() => {
        throw new Error(t('This page can’t be translated. Browser pages and the Web Store are off limits to extensions.'));
      }));
      return true;
    case 'capture':
      answer(capture(sender.tab.windowId, msg.rect, msg.vw));
      return true;
    case 'ask':
      // The website, for the page after removal (lib/goodbye.js). Never from a private window.
      if (sender.tab && !sender.tab.incognito) rememberGoodbyeSite(sender.tab.url || sender.url);
      answer(ask(msg.img).then(countPicture).then(targetQuestion));
      return true;
    case 'texts': // real text on the page: in an area (overlay.js liveText) or all of it (translatePage)
      answer(translateTexts(msg.groups, msg.quick).then(async (res) => {
        // With names and flags, for the whole page's progress label (overlay.js translatePage).
        const { target } = await snapLoadSettings(), ui = SnapI18n.lang;
        const named = (code) => ({ code, name: snapLangName(code, ui), flag: snapFlag(code) });
        return { ...res, source: res.code ? named(res.code) : null, target: named(target) };
      }));
      return true;
    case 'target': // the language question on the result card (overlay.js): kept, or another one chosen
      answer((async () => {
        if (msg.code && SNAP_LANGUAGES.some((l) => l[0] === msg.code)) {
          const s = await snapLoadSettings();
          s.target = msg.code;
          await snapSaveSettings(s);
        }
        await snapTargetChosen();
        return {};
      })());
      return true;
    case 'rated': // the review card on the page (overlay.js): rated, supported or shared
      chrome.storage.local.set({ rateAsk: { done: true } });
      if (msg.open === 'store') chrome.tabs.create({ url: STORE_URL + '/reviews' });
      if (msg.open === 'support') chrome.tabs.create({ url: chrome.runtime.getURL('popup.html#support') });
      return false;
    case 'sister': // the Subtitle Overlay card on the page (overlay.js): opened or closed, it ends for good
      chrome.storage.local.set({ sisterClosed: true }); // the popup's footer card goes too
      if (msg.open) chrome.tabs.create({ url: SUBTITLE_OVERLAY_URL });
      return false;
    case 'lang': // which translator and language, for what the whole page remembers (overlay.js translatePage)
      answer(snapLoadSettings().then((x) => ({ provider: x.provider, target: x.target, draft: x.draft !== false, model: x.provider === 'quick' ? '' : (x[x.provider] || {}).model || '' })));
      return true;
    case 'dict': // for the page script, which can't read the extension's files itself
      answer(fetch(chrome.runtime.getURL(`lib/ui/${msg.lang}.json`)).then((r) => r.json()).then((dict) => ({ dict })));
      return true;
    case 'models':
      answer(models(msg.provider, msg.cfg));
      return true;
    case 'options':
      chrome.runtime.openOptionsPage();
      return false;
  }
  return false;
});

// Subtitle Overlay, the creator's other extension, asks whether Snap Translate is
// installed, so it doesn't suggest it. That is the only thing answered to other extensions.
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  if (msg && msg.type === 'hello') reply({ app: 'snap-translate' });
});

// ---------- screenshot, cropped to the area ----------

async function capture(windowId, rect, vw) {
  // JPEG at full quality: Chrome packs it five times faster than PNG, which was the longest part of
  // the whole wait, and at this quality only the colour right at the letters' edges differs a little.
  const shoot = () => chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 100 });
  // Chrome allows two a second: someone translating picture after picture waits a moment instead of getting an error.
  const shot = await shoot().catch(async (e) => {
    if (!/MAX_CAPTURE/.test(e.message)) throw e;
    await new Promise((done) => setTimeout(done, 1000));
    return shoot();
  });
  const bmp = await createImageBitmap(await (await fetch(shot)).blob());
  const k = bmp.width / vw; // screen pixels per CSS pixel (Retina, page zoom, trackpad zoom)
  const sx = Math.max(0, Math.round(rect.x * k));
  const sy = Math.max(0, Math.round(rect.y * k));
  const sw = Math.min(bmp.width - sx, Math.round(rect.w * k));
  const sh = Math.min(bmp.height - sy, Math.round(rect.h * k));
  // Long side between 768 and 1600 px: small text gets bigger, huge areas cost fewer tokens.
  const long = Math.max(sw, sh);
  const s = long > 1600 ? 1600 / long : long < 768 ? Math.min(2, 768 / long) : 1;
  const w = Math.round(sw * s), h = Math.round(sh * s);
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  // JPEG smaller for the AI models, which get the picture over the network. Quick reads it on this
  // computer, where JPEG's ripples around the letters only cost words and leave ghosts behind.
  const { provider } = await snapLoadSettings();
  const type = provider === 'quick' ? 'image/png' : 'image/jpeg';
  const blob = await canvas.convertToBlob({ type, quality: 0.9 });
  // density: picture pixels per CSS pixel, so the reader knows how big the letters are (offscreen.js).
  return { img: { mime: type, data: toBase64(await blob.arrayBuffer()), w, h, density: w / rect.w } };
}

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// ---------- asking the model ----------

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const CLAUDE = 'https://api.anthropic.com/v1';

const PROMPT = (lang) => [
  'You read the text in a picture and translate it into ' + lang + '.',
  'Answer with JSON only, in this shape:',
  '{"code": "<the original language as a Google Translate code, like vi, en, zh-CN>", "blocks": [{"text": "<original text>", "translation": "<translation>", "box": [ymin, xmin, ymax, xmax]}]}',
  'One block per separate piece of text (a sign, a speech bubble, a caption, a paragraph), in reading order. Keep the lines of one piece together.',
  '"box" is where that text sits in the picture, as numbers from 0 to 1000 (0,0 is the top left corner).',
  'Copy "text" exactly, with all accents and diacritics. Write a natural ' + lang + ' translation that keeps names and the tone (slang, jokes, formal or casual).',
  'Text already in ' + lang + ' still gets a block, with the translation the same as the text.',
  'No text in the picture: {"code": "", "blocks": []}.',
].join('\n');

const ASK = 'Translate the text in this picture.';

async function ask(img) {
  const s = await snapLoadSettings();
  if (s.provider === 'quick') return labelled(await askQuick(img, s.target), s.target, `${t('Quick')} · Google Translate`);
  const lang = snapLangName(s.target);
  const cfg = s[s.provider];
  if (s.provider !== 'local' && !cfg.key) throw new Error(t('Add your API key in the extension settings.'));
  if (!cfg.model) throw new Error(t('Choose a model in the extension settings.'));
  if (s.provider === 'local') {
    // Local vision models read and translate well but only guess where the text is. The reader
    // Quick uses (also on this computer) finds each line exactly, at the same time.
    const [text, read] = await Promise.all([askOpenAI(img, lang, 'local', cfg), readPicture(img).then((r) => r.blocks).catch(() => [])]);
    return labelled(placeAt(parse(text), read), s.target, cfg.model);
  }
  let text;
  if (s.provider === 'gemini') text = await askGemini(img, lang, cfg);
  else if (s.provider === 'claude') text = await askClaude(img, lang, cfg);
  else text = await askOpenAI(img, lang, s.provider, cfg);
  return labelled(parse(text), s.target, cfg.model);
}

// Each block the model read takes the place of the same text as the reader read it: compared by
// pairs of letters without accents, as the reader may miss a mark ("môi" for "mỗi"). The reader
// reads only some languages (SNAP_QUICK_READS): when it found none of the model's text, the
// model's guesses stay, and the picture shows the list with a word on why. A block the reader
// didn't find gets no place, so it shows in the list only, never in a wrong spot.
function placeAt(result, read) {
  const pairs = (text) => {
    const s = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const out = new Map();
    for (let i = 0; i < s.length - 1; i++) out.set(s.slice(i, i + 2), (out.get(s.slice(i, i + 2)) || 0) + 1);
    return { out, n: Math.max(1, s.length - 1) };
  };
  const alike = (a, b) => {
    let same = 0;
    for (const [k, v] of a.out) same += Math.min(v, b.out.get(k) || 0);
    return (2 * same) / (a.n + b.n);
  };
  const found = read.map((r) => ({ r, p: pairs(r.text) }));
  const matches = [];
  result.blocks.forEach((b, i) => {
    const p = pairs(b.text);
    found.forEach((f, j) => { const score = alike(p, f.p); if (score >= 0.6) matches.push({ i, j, score }); });
  });
  if (!matches.length) return result;
  const placed = new Map(), used = new Set();
  for (const m of matches.sort((a, b) => b.score - a.score)) {
    if (placed.has(m.i) || used.has(m.j)) continue;
    placed.set(m.i, found[m.j].r);
    used.add(m.j);
  }
  return {
    ...result,
    blocks: result.blocks.map((b, i) => {
      const r = placed.get(i);
      return r ? { ...b, box: r.box, lines: r.lines } : { ...b, box: null };
    }),
  };
}

// ---------- real text on the page ----------

// Text that is real text on the page, not part of a picture, is translated as text and put back
// into the page itself (overlay.js), so the page lays it out again: a longer translation wraps
// and pushes what is below it down, as with Chrome's own page translation. Each group is the text
// pieces of one paragraph, button or heading. A word in bold or a link in the middle of a
// sentence is its own piece: the sentence is sent whole, each piece marked <a i=N>, so the
// translation reads as one sentence and each piece still knows its words. Answers one list of
// pieces per group.
const TEXTS_PROMPT = (lang) => [
  'You translate short texts from a web page into ' + lang + '.',
  'You get a JSON object of numbered strings. Each string is HTML: keep entities like &amp; as they are, and keep every <a i=N>…</a> tag pair, around the words of the translation that match the words it marks.',
  'Answer with JSON only, in this shape: {"code": "<the original language as a Google Translate code, like vi, en, zh-CN>", "translations": {"<number>": "<its translation>"}}',
  'Translate every string on its own, under its own number: never join two strings into one or skip one, even a single word or a name.',
  'Keep names, numbers and the tone. A string already in ' + lang + ' comes back as it is.',
].join('\n');

// quick: Google Translate whatever the chosen translator, for the whole page's quick draft.
async function translateTexts(groups, quick = false) {
  const marked = groups.map((g) => (g.length === 1 ? escapeHtml(g[0]) : g.map((x, i) => `<a i=${i}>${escapeHtml(x)}</a>`).join('')));
  const s = await snapLoadSettings();
  let code = '', out;
  if (quick || s.provider === 'quick') {
    // All of it as one text, each group a <p i=N>: on its own, a lone "Mua" on a button came back
    // as "First"; beside the rest of the page it is "Buy". Big areas go in parts of about 4000 characters.
    const docs = [''];
    marked.forEach((m, i) => {
      if (docs[docs.length - 1].length > 4000) docs.push('');
      docs[docs.length - 1] += `<p i=${i}>${m}</p>`;
    });
    const body = new URLSearchParams();
    for (const d of docs) body.append('q', d);
    const data = await askGoogle(body, s.target);
    const pairs = (Array.isArray(data) ? data : []).map((d) => (Array.isArray(d) ? d : [d, '']));
    code = (pairs.find((p) => p[1]) || [])[1] || '';
    // A group missing from the answer comes back empty, and its text stays as it was on the page.
    // Into Arabic, Hebrew or Persian, Google adds style="…direction:rtl" to each <p>.
    out = marked.map(() => '');
    for (const m of pairs.map((p) => String(p[0])).join('').matchAll(/<p\s+i\s*=\s*"?(\d+)"?[^>]*>([\s\S]*?)<\/p>/gi)) {
      if (+m[1] < out.length) out[+m[1]] = m[2];
    }
  } else {
    const lang = snapLangName(s.target);
    const cfg = s[s.provider];
    if (s.provider !== 'local' && !cfg.key) throw new Error(t('Add your API key in the extension settings.'));
    if (!cfg.model) throw new Error(t('Choose a model in the extension settings.'));
    // Numbered, not a list: a model that drops or joins one string (gemma3 does, in a long batch)
    // would otherwise shift every translation after it onto the wrong text ("Reply" became a name).
    const job = { system: TEXTS_PROMPT(lang), text: JSON.stringify(Object.fromEntries(marked.map((m, i) => [i + 1, m]))) };
    let text;
    if (s.provider === 'gemini') text = await askGemini(null, lang, cfg, job);
    else if (s.provider === 'claude') text = await askClaude(null, lang, cfg, job);
    else text = await askOpenAI(null, lang, s.provider, cfg, job);
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    let j = null;
    try { j = JSON.parse(text.slice(a, b + 1)); } catch (e) { /* below */ }
    const tr = j && j.translations;
    if (!tr || typeof tr !== 'object') throw new Error(t('The model did not send back a translation. Try again, or pick another model.'));
    code = String(j.code || '');
    // By number. A plain list is trusted only when it has exactly one per string: with one too few
    // or too many there is no telling which went missing, so the page keeps what it shows.
    // A missing one stays as it is on the page.
    const at = Array.isArray(tr) ? (i) => (tr.length === groups.length ? tr[i] : null) : (i) => tr[i + 1] ?? tr[String(i + 1)];
    out = groups.map((g, i) => (at(i) == null ? '' : String(at(i))));
  }
  return { code, translations: out.map((m, i) => pieces(m, groups[i].length)) };
}

// "<a i=0>Buy</a> <a i=1>iPhone 18</a> now" back into its pieces: ["Buy ", "iPhone 18 now"].
// Words the translation put outside every tag go with the piece before them. A translation can
// change the order ("Ưu đãi <b>có hạn</b>" is "<b>Limited</b> time offer"), but the pieces stay
// where they are on the page: then the words fill them in reading order, so the sentence reads
// right and only the bold or the link may sit on a neighbouring word.
function pieces(marked, n) {
  const tidy = (x) => unescapeHtml(x.replace(/<[^>]*>/g, '')).replace(/\s+([,.])(?=\s|$)/g, '$1');
  if (n === 1) return [tidy(marked)];
  const parts = []; // { id, text } in the translation's order
  for (const m of marked.matchAll(/<a\s+i\s*=\s*"?(\d+)"?[^>]*>([\s\S]*?)<\/a>|([^<]+)|<[^>]*>/gi)) {
    if (m[1] != null && +m[1] < n) parts.push({ id: +m[1], text: m[2] });
    else if (m[3]) {
      if (parts.length) parts[parts.length - 1].text += m[3];
      else parts.push({ id: 0, text: m[3], loose: true });
    }
  }
  // Words before the first tag go with the first piece.
  if (parts.length > 1 && parts[0].loose) {
    const lead = parts.shift();
    parts[0].text = lead.text + parts[0].text;
  }
  // The longest run of pieces still in page order keeps its own words. The words of a piece the
  // translation moved ("Read our <a>terms</a> before you sign up" puts "before you sign up" first
  // in Czech) join the kept piece before them, or the first kept piece. So the sentence reads in
  // the translation's order and the link or the bold stays on its own words.
  const best = parts.map(() => 1), prev = parts.map(() => -1);
  parts.forEach((p, k) => {
    for (let j = 0; j < k; j++) if (parts[j].id < p.id && best[j] + 1 > best[k]) { best[k] = best[j] + 1; prev[k] = j; }
  });
  const out = Array(n).fill('');
  // Only two pieces, swapped: no run to keep, so the words fill the pieces in reading order.
  if (parts.length > 1 && Math.max(...best) < 2) {
    parts.forEach((p, k) => { out[Math.min(k, n - 1)] += p.text; });
    return out.map(tidy);
  }
  const kept = new Set();
  for (let k = best.indexOf(Math.max(0, ...best)); k >= 0; k = prev[k]) kept.add(k);
  let owner = -1, before = '';
  parts.forEach((p, k) => {
    if (kept.has(k)) { owner = p.id; out[owner] += before + p.text; before = ''; }
    else if (owner < 0) before += p.text;
    else out[owner] += p.text;
  });
  return out.map(tidy);
}

// ---------- the review card (overlay.js) ----------

// Every translated picture with text in it is counted. The review card shows in the page's
// corner after the 10th, and once more after the 100th for anyone who didn't rate, share or
// support the first time. Never after that. It counts as shown the moment it is sent, so a
// card closed with Esc or by leaving the page isn't asked again sooner.
//
// The Subtitle Overlay card (the creator's other extension) shows in the same corner once,
// after the 30th picture: never on the same picture as the review card, not within 7 days of
// it, and not for anyone who has Subtitle Overlay already or closed its card in the popup.
const STORE_URL = 'https://chromewebstore.google.com/detail/snap-translate/pdahepnkecgdmkflhciplolgmbaaedhi';
const SUBTITLE_OVERLAY_ID = 'kfiihdconjdcclppmdhopeejkbmkkalo';
const SUBTITLE_OVERLAY_URL = 'https://chromewebstore.google.com/detail/subtitle-overlay/' + SUBTITLE_OVERLAY_ID;
const ASK_FIRST = 10, ASK_AGAIN = 100, SISTER_AT = 30, SISTER_GAP = 7 * 24 * 3600 * 1000;
let counting = Promise.resolve({});
function countPicture(res) {
  if (!res.result.blocks.length) return res;
  counting = counting.then(async () => {
    const { pictures = 0, rateAsk = {}, rateAt = 0, sisterShown, sisterClosed } = await chrome.storage.local.get(['pictures', 'rateAsk', 'rateAt', 'sisterShown', 'sisterClosed']);
    const n = pictures + 1;
    const next = rateAsk.next || ASK_FIRST;
    const rate = !rateAsk.done && n >= next;
    const save = { pictures: n };
    if (rate) Object.assign(save, { rateAsk: next >= ASK_AGAIN ? { done: true } : { next: ASK_AGAIN }, rateAt: Date.now() });
    const sister = !rate && !sisterShown && !sisterClosed && n >= SISTER_AT && Date.now() - rateAt >= SISTER_GAP
      && !(await chrome.runtime.sendMessage(SUBTITLE_OVERLAY_ID, { type: 'hello' }).then(Boolean, () => false));
    if (sister) save.sisterShown = true;
    await chrome.storage.local.set(save);
    return { rate: rate ? n : 0, sister };
  }).catch(() => ({}));
  return counting.then((cards) => ({ ...res, ...cards, storeUrl: STORE_URL }));
}

// ---------- the language question (overlay.js) ----------

// For someone new who hasn't chosen a language (not on the welcome page, not in the popup), the
// result card asks whether the language is right, with the browser's languages to pick from. At
// most SNAP_TARGET_ASKS times, and never with the review or Subtitle Overlay card at the same time.
async function targetQuestion(res) {
  if (!res.result.blocks.length || res.rate || res.sister) return res;
  const { targetAsk } = await chrome.storage.local.get('targetAsk');
  if (!(targetAsk > 0)) return res;
  if (targetAsk > 1) await chrome.storage.local.set({ targetAsk: targetAsk - 1 });
  else await chrome.storage.local.remove('targetAsk');
  const ui = SnapI18n.lang;
  const codes = [res.target.code, ...(await snapSuggestedTargets()).map((x) => x.code)];
  const choices = [...new Set(codes)].slice(0, 4).map((code) => ({ code, name: snapLangName(code, ui), flag: snapFlag(code) }));
  return { ...res, askTarget: choices };
}

// Names in the interface language, with flags, for the card's title.
function labelled(result, target, model) {
  const ui = SnapI18n.lang;
  return {
    result,
    source: result.code ? { code: result.code, name: snapLangName(result.code, ui), flag: snapFlag(result.code) } : null,
    target: { code: target, name: snapLangName(target, ui), flag: snapFlag(target) },
    model,
  };
}

// ---------- Quick: free, no key ----------

// The picture is read on this computer (Tesseract.js, in a hidden offscreen page);
// only the text it finds goes to Google Translate's free web endpoint, the same
// one Subtitle Overlay uses.
const GOOGLE_URL = 'https://translate.googleapis.com/translate_a/t?client=gtx&sl=auto&format=html&tl=';

// Google now and then answers one request with a 502 or drops it, and the same text goes
// through a moment later: asked up to three times before the translation fails.
async function askGoogle(body, target) {
  let r;
  // An answer takes a fraction of a second. A request that hangs is asked again soon, not after half a minute.
  for (const [wait, limit] of [[1000, 8000], [3000, 12000], [0, 30000]]) {
    let err = null;
    try {
      r = await fetch(GOOGLE_URL + encodeURIComponent(target), { method: 'POST', body, signal: AbortSignal.timeout(limit) });
    } catch (e) { err = e; }
    if (wait && (err || r.status >= 500)) { await new Promise((done) => setTimeout(done, wait)); continue; }
    if (err) throw new Error(t('Can’t reach Google Translate. Check your connection.'));
    break;
  }
  if (r.status === 429) throw new Error(t('Google Translate says "too many requests". Wait a few minutes and try again.'));
  if (r.status >= 500) throw new Error(t('Google Translate has a problem right now. Try again in a moment.'));
  if (!r.ok) throw new Error(t('Google Translate answered HTTP {status}.', { status: r.status }));
  return r.json();
}

async function askQuick(img, target) {
  const { blocks, unread } = await readPicture(img);
  if (!blocks.length) return { code: '', blocks: [], unread };
  // Each block is one running text (see flows in offscreen.js): its lines joined, a word broken
  // at a line's end put back together, so Google Translate sees whole sentences.
  const body = new URLSearchParams();
  for (const b of blocks) body.append('q', escapeHtml(b.text.replace(/(\p{L})-\n(?=\p{Ll})/gu, '$1')
    .replace(/(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}、。，])\n(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu, '').replace(/\n/g, ' ')));
  const data = await askGoogle(body, target);
  // With sl=auto each result is [text, detected language]; a single one can come back bare.
  const pairs = (Array.isArray(data) ? data : []).map((d) => (Array.isArray(d) ? d : [d, '']));
  if (pairs.length !== blocks.length) throw new Error(t('Google Translate sent back something unexpected.'));
  // The language most of the text is in: a short first line (a brand name like "KUMO SUSHI") can come back as anything.
  const weight = {};
  pairs.forEach((p, i) => { if (p[1]) weight[p[1]] = (weight[p[1]] || 0) + blocks[i].text.length; });
  return {
    code: Object.keys(weight).sort((a, b) => weight[b] - weight[a])[0] || '',
    unread,
    blocks: blocks.map((b, i) => ({ text: b.text, translation: unescapeHtml(pairs[i][0]), box: b.box, lines: b.lines })),
  };
}

const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescapeHtml = (t) => String(t).replace(/\s*<br\s*\/?>\s*/gi, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// The offscreen page stays open while you translate and closes after a few
// idle minutes, so the text reader doesn't hold memory all day.
let closeTimer = null;

// One opening at a time, and everyone waits for it: the page already counts as there while its
// scripts still load, and a picture sent to it then got no answer.
let opening = null;
function openReader() {
  opening = opening || (async () => {
    if (!(await chrome.offscreen.hasDocument())) {
      await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['WORKERS'], justification: 'Reads text in pictures on this computer.' });
    }
  })().finally(() => { opening = null; });
  return opening;
}

// For Quick and Local, the reader starts while you're still choosing the area, so it's ready when you let go.
async function warmReader() {
  try {
    if (!['quick', 'local'].includes((await snapLoadSettings()).provider)) return;
    await openReader();
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => chrome.offscreen.closeDocument().catch(() => {}), 5 * 60 * 1000);
    await chrome.runtime.sendMessage({ target: 'offscreen', type: 'warm' });
  } catch (e) { /* only a head start: reading starts it anyway */ }
}

async function readPicture(img) {
  await openReader();
  clearTimeout(closeTimer);
  const res = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'ocr', img });
  closeTimer = setTimeout(() => chrome.offscreen.closeDocument().catch(() => {}), 5 * 60 * 1000);
  if (!res || !res.ok) throw new Error(t('Couldn’t read the text in the picture.') + (res && res.error ? ' ' + res.error : ''));
  return { blocks: res.blocks, unread: res.unread };
}

// ---------- AI translators ----------

// Thinking only slows a picture translation down: ask for the least the model
// allows, and drop the setting if the model doesn't know it.
function thinkingFor(model) {
  if (/gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  if (/gemini-[3-9]/.test(model)) return { thinkingLevel: 'low' };
  return null;
}

async function askGemini(img, lang, cfg, job = { system: PROMPT(lang), text: ASK }) {
  const body = {
    systemInstruction: { parts: [{ text: job.system }] },
    contents: [{ role: 'user', parts: [...(img ? [{ inline_data: { mime_type: img.mime, data: img.data } }] : []), { text: job.text }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  };
  const thinking = thinkingFor(cfg.model);
  if (thinking) body.generationConfig.thinkingConfig = thinking;
  const url = `${GEMINI}/models/${encodeURIComponent(cfg.model)}:generateContent`;
  let data;
  try {
    data = await post('gemini', url, { 'x-goog-api-key': cfg.key }, body);
  } catch (e) {
    if (!(e.status === 400 && thinking && /think/i.test(e.message))) throw e;
    delete body.generationConfig.thinkingConfig;
    data = await post('gemini', url, { 'x-goog-api-key': cfg.key }, body);
  }
  const c = data.candidates && data.candidates[0];
  if (!c || !c.content) throw new Error(t('Gemini sent no answer.') + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
  return c.content.parts.filter((p) => !p.thought).map((p) => p.text || '').join('');
}

async function askClaude(img, lang, cfg, job = { system: PROMPT(lang), text: ASK }) {
  const data = await post('claude', CLAUDE + '/messages', claudeHeaders(cfg), {
    model: cfg.model,
    max_tokens: img ? 4096 : 8192, // a page batch in Japanese or Thai can run long
    system: job.system,
    messages: [{
      role: 'user',
      content: [
        ...(img ? [{ type: 'image', source: { type: 'base64', media_type: img.mime, data: img.data } }] : []),
        { type: 'text', text: job.text },
      ],
    }],
  });
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

function claudeHeaders(cfg) {
  return { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
}

// Ollama, LM Studio, OpenRouter and most others speak the OpenAI chat API.
async function askOpenAI(img, lang, kind, cfg, job = { system: PROMPT(lang), text: ASK }) {
  const base = openAIBase(kind, cfg);
  if (kind === 'local') await allowLocal(base);
  const data = await post(kind, base + '/chat/completions', bearer(cfg), {
    model: cfg.model,
    temperature: 0.2,
    messages: [
      { role: 'system', content: job.system },
      { role: 'user', content: [
        ...(img ? [{ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.data}` } }] : []),
        { type: 'text', text: job.text },
      ] },
    ],
  });
  const m = data.choices && data.choices[0] && data.choices[0].message;
  return String((m && m.content) || '');
}

function openAIBase(kind, cfg) {
  const url = String(cfg.url || '').trim().replace(/\/+$/, '');
  return kind === 'local' ? url.replace(/\/v1$/, '') + '/v1' : url;
}

function bearer(cfg) {
  return cfg.key ? { Authorization: 'Bearer ' + cfg.key } : {};
}

// Ollama turns away (403) every request that says it comes from an extension
// (the Origin header) unless OLLAMA_ORIGINS allows it. Our own requests to the
// local server go out without that header; requests from websites keep it.
async function allowLocal(base) {
  let origin;
  try { origin = new URL(base).origin; } catch (e) { return; }
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [1],
    addRules: [{
      id: 1,
      condition: { urlFilter: '|' + origin + '/', tabIds: [-1], resourceTypes: ['xmlhttprequest', 'other'] }, // -1: not from a tab, so from this worker
      action: { type: 'modifyHeaders', requestHeaders: [{ header: 'origin', operation: 'remove' }] },
    }],
  }).catch(() => { /* then OLLAMA_ORIGINS is the way, as the error says */ });
}

async function post(kind, url, headers, body) {
  return request(kind, url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
}

async function request(kind, url, init) {
  let r;
  try {
    // A local model may first have to load into memory.
    r = await fetch(url, { ...init, signal: AbortSignal.timeout(kind === 'local' ? 240000 : 90000) });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new Error(t('The model took too long to answer. Try again or pick a faster model.'));
    if (kind === 'local') throw new Error(t('Can’t reach the local model at {url}. Is Ollama or LM Studio running?', { url: new URL(url).origin }));
    throw new Error(t('Can’t reach {host}. Check your connection, or allow access in the settings.', { host: new URL(url).host }));
  }
  if (r.ok) return r.json();
  const said = serverSays(await r.text().catch(() => ''));
  let msg;
  if (r.status === 403 && kind === 'local') msg = t('The local model refused the extension. Allow it in Ollama (OLLAMA_ORIGINS).');
  else if (r.status === 401 || r.status === 403 || /api.?key/i.test(said)) msg = t('The API key was not accepted.');
  else if (r.status === 429) msg = kind === 'gemini' ? t('The free Gemini limit is used up for now. Try again in a minute.') : t('Too many requests for now. Try again in a minute.');
  else msg = t('The model server answered HTTP {status}.', { status: r.status });
  const e = new Error(msg + (said && !msg.includes(said) ? ' ' + said : ''));
  e.status = r.status;
  throw e;
}

// What the server said went wrong: { error: { message } }, [{ error }] or { error: "..." }.
function serverSays(detail) {
  try {
    const j = JSON.parse(detail);
    const e = (Array.isArray(j) ? j[0] : j).error;
    return String((e && e.message) || e || '').slice(0, 200);
  } catch (err) { return ''; }
}

// Models answer with JSON, sometimes wrapped in ```json fences or a sentence.
function parse(text) {
  const answer = String(text); // not "t": that name is the translation function used below
  const a = answer.indexOf('{'), b = answer.lastIndexOf('}');
  let j;
  try { j = JSON.parse(answer.slice(a, b + 1)); } catch (e) { j = null; }
  if (!j || a < 0) throw new Error(t('The model did not send back a translation. Try again, or pick another model.'));
  const blocks = (Array.isArray(j.blocks) ? j.blocks : []).map((x) => ({
    text: String(x.text || ''),
    translation: String(x.translation || ''),
    box: Array.isArray(x.box) && x.box.length === 4 && x.box.every((n) => Number.isFinite(n)) ? x.box.map((n) => Math.min(1000, Math.max(0, n))) : null,
  })).filter((x) => x.text || x.translation);
  return { code: String(j.code || ''), blocks };
}

// ---------- the popup's model list ----------

async function models(provider, cfg) {
  let ids;
  if (provider === 'gemini') {
    const data = await request('gemini', GEMINI + '/models?pageSize=1000', { headers: { 'x-goog-api-key': cfg.key } });
    ids = (data.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      // Gemini also lists image, speech and embedding models; they can't read pictures into text.
      .filter((id) => /^gemini/.test(id) && !/image|tts|audio|live|embed|robotics|computer/.test(id));
  } else if (provider === 'claude') {
    const data = await request('claude', CLAUDE + '/models?limit=100', { headers: claudeHeaders(cfg) });
    ids = (data.data || []).map((m) => m.id);
  } else {
    const base = openAIBase(provider, cfg);
    if (provider === 'local') await allowLocal(base);
    const data = await request(provider, base + '/models', { headers: bearer(cfg) });
    ids = (data.data || [])
      // OpenRouter says which models take pictures; others don't say, so all stay.
      .filter((m) => !(m.architecture && m.architecture.input_modalities) || m.architecture.input_modalities.includes('image'))
      .map((m) => String(m.id));
  }
  ids.sort((a, b) => b.localeCompare(a, undefined, { numeric: true })); // newest first
  return { models: ids, suggested: suggest(provider, ids) };
}

// A fast, cheap model that reads pictures well is the right default.
function suggest(provider, ids) {
  const stable = ids.filter((id) => !/preview|exp|latest/.test(id));
  const find = (re) => stable.find((id) => re.test(id)) || ids.find((id) => re.test(id));
  if (provider === 'gemini') return find(/flash(?!-lite)/) || ids[0] || '';
  if (provider === 'claude') return find(/haiku/) || ids[0] || '';
  if (provider === 'other') return find(/:free$/) || ids[0] || '';
  return ids[0] || '';
}
