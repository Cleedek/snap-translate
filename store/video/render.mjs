// Renders the promo video's scene (store/src/video.html) frame by frame in headless Chrome, at 1920 × 1080.
//   node store/video/render.mjs --stills 1,4.5,9 [--lang cs]   PNG stills at those seconds (into store/video/stills/)
//   node store/video/render.mjs [--lang cs]                    every frame, piped into ffmpeg -> store/video/out/video-<lang>.mp4
// Copied from Edge Trim's (store/video/render.mjs there), the same as Subtitle Overlay's promo video, whose copy of puppeteer-core it borrows. The scene loads the extension's
// own files (the real popup), so it's served from the project folder rather than opened as a file.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './timeline.js';

const require = createRequire('/Users/filip/subtitle-overlay/promo-video/');
const puppeteer = require('puppeteer-core');

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
const { FPS, DURATION } = globalThis.Timeline;
const args = process.argv.slice(2);
const si = args.indexOf('--stills'), stills = si >= 0 ? args[si + 1].split(',').map(Number) : null; // in any order with --lang
const li = args.indexOf('--lang'), LANG = li >= 0 ? args[li + 1] : 'en';
const port = 8793;

const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--hide-scrollbars', '--force-color-profile=srgb'],
});
try {
  const page = await browser.newPage();
  // Laid out at 1280 × 720 like the store images, saved at 1.5×.
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1.5 });
  page.on('pageerror', (e) => console.error('scene:', e.message));
  await page.goto(`http://127.0.0.1:${port}/store/src/video.html?lang=${LANG}`);
  await page.waitForFunction('window.shotReady === true || window.shotError', { timeout: 120000 });
  const failed = await page.evaluate(() => window.shotError);
  if (failed) throw new Error(`the scene didn't load: ${failed}`);
  const draw = (t) => page.evaluate(async (t) => { await render(t); }, t);
  const shot = { type: 'png', clip: { x: 0, y: 0, width: 1280, height: 720 }, optimizeForSpeed: true };

  if (stills) {
    mkdirSync(join(here, 'stills'), { recursive: true });
    for (const t of stills) {
      await draw(t);
      await page.screenshot({ ...shot, path: join(here, 'stills', `${LANG}-t${String(t).replace('.', '_')}.png`) });
    }
  } else {
    mkdirSync(join(here, 'out'), { recursive: true });
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      join(here, 'out', `video-${LANG}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const total = Math.round(FPS * DURATION);
    for (let f = 0; f < total; f++) {
      await draw(f / FPS);
      const buf = await page.screenshot(shot);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (f % 120 === 0) console.log(`frame ${f}/${total}`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
  }
} finally {
  await browser.close();
  server.kill();
}
