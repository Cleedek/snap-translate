// Runs Snap Translate's "On picture" in real headless Chrome with the extension loaded (test copy in ./ext).
// node run-cases.mjs [filter]   -> results.json + shots/<id>.png
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire('/Users/filip/subtitle-overlay/promo-video/');
const puppeteer = require('puppeteer-core');
const S = '/private/tmp/claude-502/s/335010032227/scratchpad';
const L = 'http://127.0.0.1:8795/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// rect: viewport area to drag over. expect: what the result must look like.
//   live: page text (data-t) translated in the page, nothing painted on it
//   pixels: translations painted on the picture, page text untouched
const CASES = [
  { id: 'c01', name: 'Nadpis a odstavec (skutečný text)', page: 'c01-plain', rect: [20, 20, 700, 140], expect: 'live' },
  { id: 'c02', name: 'Obrázek <img> s textem', page: 'c02-img', rect: [30, 30, 620, 320], expect: 'pixels' },
  { id: 'c03', name: 'Text v pozadí přes CSS (background-image)', page: 'c03-cssbg', rect: [30, 30, 920, 240], expect: 'pixels' },
  { id: 'c04', name: 'Skutečný text přes fotku (hero)', page: 'c04-text-over-img', rect: [40, 40, 1000, 420], expect: 'live' },
  { id: 'c05', name: 'Text pod průhledným odkazem přes celou dlaždici', page: 'c05-clear-link', rect: [30, 30, 780, 160], expect: 'live' },
  { id: 'c06', name: 'Text s pointer-events: none', page: 'c06-pointer-none', rect: [30, 30, 780, 130], expect: 'live' },
  { id: 'c07', name: 'Text pod poloprůhledným přechodem (gradient)', page: 'c07-gradient-over-text', rect: [30, 30, 780, 160], expect: 'live' },
  { id: 'c08', name: 'Text, který se zrovna animuje (fade-in)', page: 'c08-fade-anim', rect: [20, 20, 800, 140], expect: 'live', early: true },
  { id: 'c09', name: 'Karusel (posun), vidět je jen 2. snímek', page: 'c09-carousel', rect: [30, 30, 720, 220], expect: 'live' },
  { id: 'c10', name: 'Karusel (prolínání), skrytý snímek navrchu', page: 'c10-fade-carousel', rect: [30, 30, 720, 200], expect: 'live' },
  { id: 'c11', name: 'Iframe s textem', page: 'c11-iframe', rect: [30, 30, 820, 280], expect: 'pixels' },
  { id: 'c12', name: 'SVG <text>', page: 'c12-svg-text', rect: [30, 30, 720, 220], expect: 'pixels' },
  { id: 'c13', name: 'Tmavý režim stránky (skutečný text)', page: 'c13-dark-page', rect: [20, 20, 760, 140], expect: 'live' },
  { id: 'c14', name: 'Tmavý obrázek se světlým textem', page: 'c14-dark-img', rect: [30, 30, 660, 320], expect: 'pixels' },
  { id: 'c15', name: 'Malá oblast: jedno tlačítko', page: 'c15-small-button', rect: [34, 34, 120, 50], expect: 'live' },
  { id: 'c16', name: 'Velká oblast: celá stránka textu', page: 'c16-big-area', rect: [10, 10, 1180, 860], expect: 'live' },
  { id: 'c17', name: 'Odstavec s odkazem a tučným slovem uvnitř', page: 'c17-inline-mixed', rect: [30, 30, 820, 110], expect: 'live' },
  { id: 'c18', name: 'Řádek jen na okraji oblasti se nemění', page: 'c18-sliver', rect: [30, 30, 700, 62], expect: 'live' },
  { id: 'c19', name: 'Dialog přes stránku (cookies), pozadí ztmavené', page: 'c19-modal', rect: [20, 20, 720, 200], expect: 'live' },
  { id: 'c20', name: 'Text ve formulářových polích (value, placeholder)', page: 'c20-form', rect: [30, 30, 460, 130], expect: 'pixels' },
  { id: 'c21', name: 'Text ve shadow DOM (web komponenta)', page: 'c21-shadow-dom', rect: [30, 30, 700, 120], expect: 'live-or-pixels' },
  { id: 'c22', name: 'Posunutá stránka (scroll)', page: 'c22-scrolled', rect: [20, 80, 700, 160], expect: 'live', scrollTo: 1360 },
  { id: 'c23', name: 'Obrázek a vedle skutečný text v jedné oblasti', page: 'c23-mixed-img-text', rect: [30, 30, 1000, 400], expect: 'mixed' },
  { id: 'c24', name: 'Pravé tlačítko na obrázek (Přeložit obrázek)', page: 'c24-poster-img-rclick', image: 'img/poster.png', expect: 'pixels' },
  { id: 'c25', name: 'Stránka sama změní text po překladu (React apod.)', page: 'c25-react-rerender', rect: [20, 20, 700, 100], expect: 'live', pageChanges: true },
  { id: 'c26', name: 'Velká písmena přes CSS (text-transform)', page: 'c26-text-transform', rect: [20, 20, 800, 100], expect: 'live' },
  { id: 'c27', name: 'Skrytá rozbalovací nabídka v oblasti', page: 'c27-hidden-dropdown', rect: [20, 20, 600, 140], expect: 'live' },
  { id: 'c28', name: 'Upravitelný text (contenteditable) se nemění', page: 'c28-contenteditable', rect: [30, 30, 660, 90], expect: 'pixels' },
  { id: 'c29', name: 'Zrušení výběru klávesou Esc', page: 'c01-plain', rect: [20, 20, 700, 140], expect: 'nothing', escape: true },
  { id: 'c30', name: 'Opakovaný překlad stejné oblasti', page: 'c01-plain', rect: [20, 20, 700, 140], expect: 'live', repeat: true },
  { id: 'c31', name: 'Přepnutí Seznam / Na obrázku a zpět', page: 'c01-plain', rect: [20, 20, 700, 140], expect: 'live', toggle: true },
  { id: 'c32', name: 'Zpravodajský web (BBC News)', url: 'https://www.bbc.com/news', rect: [0, 120, 1000, 520], expect: 'real' },
  { id: 'c33', name: 'Wikipedie (článek)', url: 'https://en.wikipedia.org/wiki/Coffee', rect: [0, 100, 1000, 560], expect: 'real' },
  { id: 'c34', name: 'E-shop (books.toscrape.com)', url: 'https://books.toscrape.com/', rect: [0, 150, 1100, 560], expect: 'real' },
  { id: 'c35', name: 'Reddit', url: 'https://www.reddit.com/r/AskReddit/', rect: [0, 100, 1100, 600], expect: 'real' },
  { id: 'c36', name: 'Reddit (old)', url: 'https://old.reddit.com/r/AskReddit/', rect: [0, 80, 1100, 600], expect: 'real' },
  { id: 'c37', name: 'Hacker News', url: 'https://news.ycombinator.com/', rect: [0, 0, 900, 500], expect: 'real' },
];

const filter = process.argv[2];
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, pipe: true,
  enableExtensions: [S + '/ext'], args: ['--window-size=1280,900', '--lang=en-US'], defaultViewport: null,
});
const swT = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('background.js'), { timeout: 10000 });
let sw = await swT.worker();
for (let i = 0; i < 40; i++) { if (await sw.evaluate(() => typeof chrome !== 'undefined' && typeof start === 'function').catch(() => false)) break; await sleep(250); }
await sw.evaluate(async () => {
  await chrome.storage.local.set({ settings: { target: 'cs' }, view: 'picture', rateAsk: { done: true }, sisterAsk: { done: true } });
  await chrome.storage.local.remove('targetAsk');
});

// In the page (main world): every text node and its words before, the result after.
const SNAP = () => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  window.__orig = new Map();
  for (let n; (n = w.nextNode());) window.__orig.set(n, n.nodeValue);
  window.__marks = [...document.querySelectorAll('[data-t]')].map((e) => ({ e, t: e.textContent, kind: e.dataset.t || 'change' }));
  window.__inner = document.body.innerText;
};
const STATE = () => {
  const root = document.querySelector('snap-translate')?.shadowRoot;
  const q = (s) => [...(root?.querySelectorAll(s) || [])];
  const card = root?.querySelector('.card');
  const changedNodes = [...(window.__orig || [])].filter(([n, v]) => n.isConnected && n.nodeValue !== v);
  const range = document.createRange();
  const textRects = changedNodes.flatMap(([n]) => { range.selectNodeContents(n); return [...range.getClientRects()]; });
  const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const labels = q('.label').map((l) => {
    const r = l.getBoundingClientRect();
    const hit = textRects.reduce((s, t) => s + overlap(r, t), 0);
    return { text: l.textContent, onLive: hit > 0.25 * r.width * r.height };
  });
  return {
    title: card?.querySelector('.title')?.textContent || null,
    body: card?.querySelector('.body')?.innerText?.slice(0, 300) || '',
    error: card?.querySelector('.error')?.textContent || null,
    view: q('.segmented button[aria-pressed=true]').map((b) => b.dataset.view)[0] || null,
    segHidden: root?.querySelector('.segmented')?.hidden ?? null,
    note: card?.querySelector('.note')?.textContent || null,
    labels, callouts: q('.callout').map((c) => c.textContent), wiped: q('.wiped').length,
    marks: (window.__marks || []).map((m) => ({ kind: m.kind, was: m.t, now: m.e.textContent })),
    changed: changedNodes.map(([n, v]) => [v.trim(), n.nodeValue.trim()]).slice(0, 40),
    changedCount: changedNodes.length,
    pick: !!root?.querySelector('.pick'),
    sameInner: document.body.innerText === window.__inner,
  };
};

async function waitResult(page, ms = 45000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await page.evaluate(STATE);
    if (s.title && !/Translating/.test(s.title)) { await sleep(2500); return page.evaluate(STATE); }
    await sleep(300);
  }
  return page.evaluate(STATE);
}
const shadowClick = (page, sel) => page.evaluate((s) => document.querySelector('snap-translate').shadowRoot.querySelector(s).click(), sel);

async function drag(page, [x, y, w, h]) {
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + w, y + h, { steps: 6 }); await page.mouse.up();
}

const results = [];
for (const c of CASES) {
  if (filter && !new RegExp(filter).test(c.id)) continue;
  const page = await browser.newPage();
  const out = { ...c };
  try {
    await page.goto(c.url || L + c.page + '.html', { waitUntil: c.url ? 'networkidle2' : 'load', timeout: 45000 }).catch((e) => { if (!c.url) throw e; });
    if (c.url) await sleep(2500);
    if (c.scrollTo) { await page.evaluate((y) => scrollTo(0, y), c.scrollTo); await sleep(300); }
    if (!c.early) await sleep(400);
    await page.evaluate(SNAP);
    const tabId = await sw.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u)?.id, page.url());
    const go = async () => {
      if (c.image) await sw.evaluate((id, src) => start(id, { type: 'image', src }), tabId, L + c.image);
      else {
        await sw.evaluate((id) => start(id, { type: 'pick' }), tabId);
        await sleep(400);
        if (c.escape) { await page.keyboard.press('Escape'); await sleep(300); return; }
        await drag(page, c.rect);
      }
    };
    await go();
    if (c.escape) {
      await sleep(1500);
      out.state = await page.evaluate(STATE);
    } else {
      out.state = await waitResult(page);
      if (c.repeat) {
        out.first = out.state;
        await go();
        out.state = await waitResult(page);
      }
      if (c.toggle) {
        await shadowClick(page, '.segmented button[data-view=list]'); await sleep(500);
        out.listState = await page.evaluate(STATE);
        await shadowClick(page, '.segmented button[data-view=picture]'); await sleep(1500);
        out.state = await page.evaluate(STATE);
      }
      if (c.pageChanges) await sleep(9000);
      await page.screenshot({ path: `${S}/shots/${c.id}.png` });
      await shadowClick(page, '.card .close').catch(() => {});
      await sleep(600);
      out.closed = await page.evaluate(STATE);
    }
  } catch (e) { out.crash = String(e && e.stack || e); }
  results.push(out);
  console.log(c.id, JSON.stringify({ title: out.state?.title, err: out.state?.error, view: out.state?.view, labels: out.state?.labels?.length, onLive: out.state?.labels?.filter((l) => l.onLive).length, changed: out.state?.changedCount, restored: out.closed?.sameInner, crash: out.crash?.slice(0, 200) }));
  await page.close();
}
writeFileSync(`${S}/results${filter ? '-' + filter.replace(/\W/g, '') : ''}.json`, JSON.stringify(results, null, 1));
await browser.close();
