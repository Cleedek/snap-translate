// Saves the practice pictures for the welcome page (welcome.html, step 2): the sushi poster from
// the store screenshots, in Vietnamese and in English (for people who translate into Vietnamese).
//   node store/render-practice.mjs   -> icons/practice-vi.webp, icons/practice-en.webp
// Needs Google Chrome and puppeteer-core, like render.mjs.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/Users/filip/subtitle-overlay/promo-video/');
const puppeteer = require('puppeteer-core');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = 8792;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/store/src/popup-frame.html`);
  await page.addScriptTag({ url: `http://127.0.0.1:${port}/store/src/pictures.js` });
  for (const lang of ['vi', 'en']) {
    const data = await page.evaluate(async (l) => {
      await StorePictures.load();
      const { canvas } = await StorePictures.draw('poster', l);
      return canvas.toDataURL('image/webp', 0.9);
    }, lang);
    const out = join(root, 'icons', `practice-${lang}.webp`);
    writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
    console.log('saved', out);
  }
} finally {
  await browser.close();
  server.kill();
}
