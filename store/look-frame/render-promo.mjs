// Saves the banner proposals: node store/look-frame/render-promo.mjs -> out/promo/{tile,marquee}-<version>[-inter].png and comparison.png
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('/Users/filip/subtitle-overlay/promo-video/')('puppeteer-core');
const at = (p) => fileURLToPath(new URL(p, import.meta.url)); mkdirSync(at('out/promo/'), { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--allow-file-access-from-files'] });
const open = async (url, width, height) => { const p = await browser.newPage(); p.on('requestfailed', (r) => console.error('missing', r.url())); await p.setViewport({ width, height, deviceScaleFactor: 1 }); await p.goto(url); return p; };
try {
  const jobs = [...'abcde'].flatMap((c) => [['marquee', c], ...(c < 'd' ? [['tile', c]] : [])]).concat(['', 'inter'].flatMap((f) => [['marquee', 'f', f], ['tile', 'f', f], ['tile', 'g', f], ['tile', 'h', f]]));
  for (const [size, c, font = ''] of jobs) {
    const p = await open(`file://${at('src/promo.html')}?c=${c}&size=${size}&font=${font}`, ...(size === 'tile' ? [440, 280] : [1400, 560]));
    await p.waitForFunction('window.shotReady || window.shotError', { timeout: 20000 }); const bad = await p.evaluate('window.shotError'); if (bad) throw new Error(c + size + bad);
    await p.screenshot({ path: at(`out/promo/${size}-${c}${font && '-' + font}.png`) }); await p.close();
  }
  // What is in the store now, then the new ones in both fonts. Each large one with the small ones that go with it.
  const p = await open('file://' + at('out/promo/'), 1500, 1000), old = at('../images/'), of = (n) => at(`out/promo/${n}.png`);
  await p.setContent(`<body style="margin:28px;background:#fff;color:#111;font:600 20px Arial">${[['Teď v obchodě', [old + 'marquee-promo-1400x560.png'], [old + 'promo-tile-440x280.png']], ['Nový font (jako video a screenshoty)', [of('marquee-f')], ['f', 'g', 'h'].map((c) => of('tile-' + c))], ['Původní font', [of('marquee-f-inter')], ['f', 'g', 'h'].map((c) => of(`tile-${c}-inter`))]].map(([t, [m], tiles]) => `<div style="margin:0 0 10px">${t}</div><img src="file://${m}" width="1100" style="display:block"><div style="display:flex;gap:20px;margin:16px 0 36px">${tiles.map((f, i) => `<div>${tiles.length > 1 ? `<div style="font-size:15px;margin-bottom:6px">Malý ${i + 1}</div>` : ''}<img src="file://${f}" width="353"></div>`).join('')}</div>`).join('')}`);
  await p.setViewport({ width: 1156, height: 1000, deviceScaleFactor: 1 }); await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: at('out/promo/comparison.png'), fullPage: true });
} finally { await browser.close(); }
