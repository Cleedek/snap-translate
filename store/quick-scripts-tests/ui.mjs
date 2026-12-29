// the whole way: a page with the picture, right-click translation, the card on the page
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFileSync } from 'node:fs';
const S = new URL('..', import.meta.url).pathname, puppeteer = createRequire('/Users/filip/subtitle-overlay/promo-video/')('puppeteer-core');
const LIVE = '<div style="font:24px Thonburi;padding:30px;width:600px">ยินดีต้อนรับ<br>ร้านเบเกอรี่ของเราอยู่ใจกลางเมือง</div>';
const srv = http.createServer((q, r) => { const f = decodeURIComponent(q.url.slice(1)); if (f === 'favicon.ico') return r.end(); if (f.startsWith('p/')) { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(f === 'p/live' ? LIVE : `<body style="margin:20px"><img src="/${f.slice(2)}">`); } r.end(readFileSync(S + 'pics/' + f)); }).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r));
const L = `http://127.0.0.1:${srv.address().port}/`;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, pipe: true, enableExtensions: [S + 'after'], args: ['--mute-audio', '--window-size=1280,760', '--lang=en-US'], defaultViewport: null });
const t = await b.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('background.js')), sw = await t.worker();
for (let i = 0; i < 40; i++) { if (await sw.evaluate(() => typeof start === 'function').catch(() => false)) break; await new Promise((r) => setTimeout(r, 200)); }
for (const [file, view, ui, target] of process.env.F ? JSON.parse(process.env.F) : [['ko-0.png', 'picture', 'en', 'en'], ['ru-1.jpg', 'picture', 'cs', 'cs'], ['ar-0.png', 'picture', 'en', 'en'], ['ar-5.jpg', 'list', 'en', 'en'], ['fa-2.png', 'picture', 'en', 'en'], ['th-0.png', 'picture', 'cs', 'cs'], ['he-2.png', 'list', 'ar', 'ar'], ['photo-3.jpg', 'picture', 'cs', 'cs'], ['live', 'picture', 'en', 'en'], ['part-0.png', 'picture', 'de', 'de'], ['sr-3.jpg', 'picture', 'en', 'en']]) {
  await sw.evaluate((view, uiLang, target) => chrome.storage.local.set({ settings: { target }, uiLang, view, targetAsk: 0, rateAsk: { done: true }, sisterAsk: { done: true }, sisterClosed: true }), view, ui, target);
  const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(L + 'p/' + file); await p.bringToFront();
  const url = L + 'p/' + file;
  await sw.evaluate(async (url) => { const [tab] = await chrome.tabs.query({ url }); await start(tab.id, { type: 'pick' }); }, url);
  await p.waitForFunction(() => document.querySelector('snap-translate')?.shadowRoot.querySelector('.pick'), { timeout: 8000 });
  await p.mouse.move(12, 12); await p.mouse.down(); await p.mouse.move(400, 300); await p.mouse.move(825, file === 'live' ? 160 : 545); await p.mouse.up();
  await p.waitForFunction(() => { const c = document.querySelector('snap-translate')?.shadowRoot.querySelector('.card'); return c && !c.querySelector('.loading'); }, { timeout: 25000 }).catch(() => errs.push('timeout'));
  await new Promise((r) => setTimeout(r, 1200));
  console.log(file, ui, JSON.stringify(await p.evaluate(() => { const c = document.querySelector('snap-translate').shadowRoot.querySelector('.card'); return { title: c.querySelector('.title').textContent, text: c.querySelector('.body').textContent.slice(0, 500), note: c.querySelector('.note')?.textContent, page: document.body.innerText.slice(0, 80) }; })), errs.join());
  await p.screenshot({ path: `${S}ui-${file.split('.')[0]}.png` }); await p.close();
}
const pop = await b.newPage(); await pop.goto((t.url().replace('background.js', 'popup.html'))); await new Promise((r) => setTimeout(r, 600)); console.log('popup flags', await pop.evaluate(() => [...document.querySelectorAll('#reads [title]')].map((x) => x.title).join(', '))); await pop.screenshot({ path: S + 'ui-popup.png' });
await b.close(); process.exit();
