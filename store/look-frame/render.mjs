// Saves the new screenshots (1280 x 800): node store/look-frame/render.mjs [1 2 …] -> out/screenshot-N.png (English)
//   node store/look-frame/render.mjs cs de … | all [1 2 …] -> out/l10n/<store code>/screenshot-N.png
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('/Users/filip/subtitle-overlay/promo-video/')('puppeteer-core');
const args = process.argv.slice(2), only = args.filter((a) => /^\d$/.test(a)), named = args.filter((a) => !/^\d$/.test(a)), at = (p) => fileURLToPath(new URL(p, import.meta.url));
const langs = named[0] === 'all' ? readdirSync(at('../../_locales')).filter((d) => d[0] !== '.' && d !== 'en') : named.length ? named : ['en'];
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--allow-file-access-from-files'] });
try {
  for (const lang of langs) for (const n of ['1', '2', '3', '4', '5', ...(lang === 'en' ? ['6'] : [])].filter((n) => !only.length || only.includes(n))) { // one at a time: a tab in the background doesn't draw
    const page = await browser.newPage(); page.on('pageerror', (e) => console.error(lang, n, e.message)); page.on('requestfailed', (r) => console.error(lang, n, 'missing', r.url()));
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    await page.goto(`file://${at('src/shots.html')}?shot=${n}&lang=${lang}`);
    await page.waitForFunction('window.shotReady || window.shotError', { timeout: 20000 });
    const bad = await page.evaluate('window.shotError'); if (bad) throw new Error(lang + n + ' ' + bad);
    const dir = at(lang === 'en' ? 'out/' : `out/l10n/${lang}/`); mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}screenshot-${n}.png` }); console.log(lang, n, await page.evaluate(`[...document.querySelectorAll('h1,p')].map((e) => Math.round(e.dataset.size || 0)).join(' ') + (window.shotNote ? ' !!' + window.shotNote : '')`)); await page.close();
  }
} finally { await browser.close(); }
