// Saves the five promo concepts as PNG: store/images/en/concepts/tile-1…5.png (440 × 280) and
// marquee-1…5.png (1400 × 560), plus overview.png with all of them side by side.
//   node store/render-promo.mjs
// Needs Google Chrome and puppeteer-core; the copy installed for Subtitle Overlay's promo video is used.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/Users/filip/subtitle-overlay/promo-video/');
const puppeteer = require('puppeteer-core');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'store', 'images', 'en', 'concepts');
mkdirSync(out, { recursive: true });
const port = 8792;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  for (let c = 1; c <= 5; c++) {
    for (const [size, w, h] of [['tile', 440, 280], ['marquee', 1400, 560]]) {
      const page = await browser.newPage();
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => console.error(c, size, e.message));
      await page.goto(`http://127.0.0.1:${port}/store/src/promo.html?c=${c}&size=${size}`);
      await page.waitForFunction('window.shotReady === true', { timeout: 60000 });
      await page.screenshot({ path: join(out, `${size}-${c}.png`) });
      await page.close();
    }
  }
  // All ten on one sheet, to compare.
  const page = await browser.newPage();
  await page.setViewport({ width: 1240, height: 1700, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/store/src/promo-overview.html`);
  await page.waitForFunction('window.shotReady === true', { timeout: 60000 });
  await page.screenshot({ path: join(out, 'overview.png'), fullPage: true });
  console.log('saved', out);
} finally {
  await browser.close();
  server.kill();
}
