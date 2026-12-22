// Snap Translate: the welcome page, opened once after install (background.js).

const $ = (id) => document.getElementById(id);
const t = SnapI18n.t;
let s; // settings
let steps = ['lang', 'try', 'pin', 'found']; // 'found' is the last screen, not counted in the progress
let at = 0;

init();

async function init() {
  await SnapI18n.load();
  SnapI18n.translatePage(document.body);
  document.title = t('Welcome to Snap Translate');
  $('practice').alt = t('A sushi restaurant poster with text in another language');
  s = await snapLoadSettings();

  // Already pinned (Chrome 91+ says so): that step is left out.
  const pinned = await isPinned();
  if (pinned) steps = steps.filter((x) => x !== 'pin');
  $('progress').replaceChildren(...steps.slice(0, -1).map(() => document.createElement('span')));

  await setupLanguages();
  setupTry();
  setupPin();
  setupFound({ ext: 'snap-translate', i18n: SnapI18n, close: closeTab });
  show(0);
}

function show(i) {
  // Leaving the practice step: the translation drawn over the picture goes with it (overlay.js closes on Esc).
  if (steps[at] === 'try' && i !== at) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  at = i;
  const ids = { lang: 'stepLang', try: 'stepTry', pin: 'stepPin', found: 'stepFound' };
  for (const [key, id] of Object.entries(ids)) $(id).hidden = key !== steps[i];
  [...$('progress').children].forEach((bar, n) => bar.classList.toggle('on', n <= i));
  window.scrollTo(0, 0);
  if (steps[i] === 'try') $('practice').src = practiceFor(s.target);
  if (steps[i] === 'found') {
    $('headTitle').textContent = t("You're all set");
    $('headText').textContent = t('Right-click a picture on any website and choose "Translate picture".');
  }
}

function next() {
  if (at + 1 < steps.length) show(at + 1);
}

function closeTab() {
  chrome.tabs.getCurrent((tab) => (tab ? chrome.tabs.remove(tab.id) : window.close()));
}

// ---------- 1. language ----------

const cap = (text) => text.charAt(0).toLocaleUpperCase(SnapI18n.lang) + text.slice(1);
// Lower case, without accents: "Čeština" is found by "cest".
const plain = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

async function setupLanguages() {
  const ui = SnapI18n.lang;
  // Each language by its name in the interface language, in English and in itself.
  const langs = SNAP_LANGUAGES.map(([code]) => {
    const name = cap(snapLangName(code, ui));
    const own = cap(snapLangName(code, code));
    return { code, name, own, find: [name, own, snapLangName(code, 'en')].map(plain) };
  });
  const byCode = Object.fromEntries(langs.map((l) => [l.code, l]));

  const suggested = await snapSuggestedTargets();
  // The saved choice is always among the suggestions (on a fresh install it is the browser's language anyway).
  if (!suggested.some((x) => x.code === s.target)) suggested.unshift({ code: s.target, from: '' });
  const why = { browser: t('Browser language'), chrome: t('From your Chrome settings'), '': '' };

  const tile = (l, sub) => {
    const b = document.createElement('button');
    b.className = 'w-lang';
    b.setAttribute('role', 'radio');
    b.dataset.code = l.code;
    b.innerHTML = '<span class="flag"></span><span class="names"><span class="name"></span><span class="sub"></span></span>';
    b.querySelector('.flag').textContent = snapFlag(l.code);
    b.querySelector('.name').textContent = l.name;
    b.querySelector('.sub').textContent = sub;
    b.querySelector('.sub').hidden = !sub;
    b.addEventListener('click', () => choose(l.code));
    return b;
  };
  // Under the name: why it's suggested, or else the language's own name when that's different.
  const ownName = (l) => (l.own !== l.name ? l.own : '');

  $('suggested').replaceChildren(...suggested.map((x) => tile(byCode[x.code], why[x.from] || ownName(byCode[x.code]))));
  const sorted = langs.slice().sort((a, b) => a.name.localeCompare(b.name, ui));
  $('allLangs').replaceChildren(...sorted.map((l) => tile(l, ownName(l))));

  $('showAll').addEventListener('click', () => {
    const open = $('allLangs').hidden;
    $('allLangs').hidden = !open;
    $('showAll').textContent = open ? t('Show fewer languages') : t('Show all languages');
  });

  $('search').addEventListener('input', () => {
    const q = plain($('search').value.trim());
    const searching = !!q;
    for (const id of ['suggestLabel', 'suggested', 'showAll']) $(id).hidden = searching;
    if (searching) $('allLangs').hidden = true;
    else $('showAll').textContent = t('Show all languages');
    const hits = searching
      ? sorted.filter((l) => l.find.some((n) => n.startsWith(q) || n.split(/[\s(]+/).some((w) => w.startsWith(q))))
      : [];
    $('results').replaceChildren(...hits.map((l) => tile(l, ownName(l))));
    $('results').hidden = !hits.length;
    $('noMatch').hidden = !searching || hits.length > 0;
    $('noMatch').textContent = t('No language matches "{q}".', { q: $('search').value.trim() });
    mark();
  });
  // Enter in the search takes the only match.
  $('search').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const hits = $('results').querySelectorAll('.w-lang');
    if (hits.length === 1) hits[0].click();
  });

  $('langNext').addEventListener('click', () => { choose(s.target); next(); });
  mark();
}

async function choose(code) {
  s.target = code;
  mark();
  // Save on top of fresh settings: an API key or translator set in the popup meanwhile must survive.
  const fresh = await snapLoadSettings();
  fresh.target = code;
  snapSaveSettings(fresh);
  snapTargetChosen(); // the result card won't ask any more (overlay.js)
}

function mark() {
  document.querySelectorAll('.w-lang').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.code === s.target)));
}

// ---------- 2. practice picture ----------

// The sushi poster from the store screenshots: in Vietnamese, or in English for anyone who
// translates into Vietnamese. Quick, the free default, reads exactly these two.
const practiceFor = (target) => (target === 'vi' ? 'icons/practice-en.webp' : 'icons/practice-vi.webp');

async function setupTry() {
  // "Or press ⌥⇧T and drag over it.", with the shortcut drawn as keys.
  const cmd = (await chrome.commands.getAll()).find((c) => c.name === 'start-selection');
  const keys = cmd && cmd.shortcut;
  if (keys) {
    const parts = keys.includes('+') ? keys.split('+') : [...keys];
    const [before, after] = t('Or press {keys} and drag over it.').split('{keys}');
    const combo = document.createElement('span');
    combo.className = 'combo';
    combo.innerHTML = parts.map((k) => `<kbd>${k}</kbd>`).join('');
    $('tryKeys').append(before, combo, after || '');
  }
  // Every picture translated with text in it is counted (background.js), this one too.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.pictures || steps[at] !== 'try') return;
    $('tryDone').hidden = false;
    $('tryNext').textContent = t('Continue');
    $('tryNext').className = 'primary';
  });
  $('tryNext').addEventListener('click', next);
}

// When Chrome refuses a screenshot of this page, overlay.js asks for the chosen area here: the part
// of the practice picture inside it, drawn from the picture's own pixels, in the shape capture() in
// background.js sends (PNG, long side 768 to 1600 px).
window.snapOwnCapture = async (rect) => {
  const img = $('practice');
  const r = img.getBoundingClientRect();
  const x = Math.max(rect.x, r.left), y = Math.max(rect.y, r.top);
  const w = Math.min(rect.x + rect.w, r.right) - x, h = Math.min(rect.y + rect.h, r.bottom) - y;
  if (w < 8 || h < 8) throw new Error(t('No text found in this area.'));
  const k = img.naturalWidth / r.width;
  const long = Math.max(rect.w, rect.h) * k;
  const s = long > 1600 ? 1600 / long : long < 768 ? Math.min(2, 768 / long) : 1;
  const cw = Math.round(rect.w * k * s), ch = Math.round(rect.h * k * s);
  const canvas = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
  const g = canvas.getContext('2d');
  g.fillStyle = getComputedStyle(document.body).backgroundColor;
  g.fillRect(0, 0, cw, ch);
  g.drawImage(img, (x - r.left) * k, (y - r.top) * k, w * k, h * k, (x - rect.x) * k * s, (y - rect.y) * k * s, w * k * s, h * k * s);
  return { ok: true, img: { mime: 'image/png', data: canvas.toDataURL('image/png').split(',')[1], w: cw, h: ch } };
};

// ---------- 3. pin the icon ----------

async function isPinned() {
  try { return !!(await chrome.action.getUserSettings()).isOnToolbar; } catch (e) { return false; }
}

function setupPin() {
  const puzzle = '<span class="tb"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2.5a1.5 1.5 0 0 1 3 0V4h3v3h-1.5a1.5 1.5 0 0 0 0 3H12v3H9v-1.5a1.5 1.5 0 0 0-3 0V13H3v-3h1.5a1.5 1.5 0 0 0 0-3H3V4h3V2.5Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></span>';
  const pin = '<span class="tb"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2 14 6.5l-1.6.4-2.6 2.6-.3 3L6.5 9.5 3 13M6.5 9.5 3.5 6.5l3-.3 2.6-2.6L9.5 2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  // The sentence is translated whole and the two icons are put in at {puzzle} and {pin}.
  const esc = (x) => x.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  $('pinHow').innerHTML = esc(t('Click {puzzle} at the top right of Chrome, then {pin} next to Snap Translate.'))
    .replace('{puzzle}', puzzle).replace('{pin}', pin);

  const done = () => { $('pinDone').hidden = false; $('pinHow').hidden = true; };
  // Chrome 130+ says when it's pinned; older ones are asked again when the page gets focus back.
  try { chrome.action.onUserSettingsChanged.addListener((u) => { if (u.isOnToolbar) done(); }); } catch (e) { /* older Chrome */ }
  window.addEventListener('focus', async () => { if (await isPinned()) done(); });
  $('pinNext').addEventListener('click', next);
}
