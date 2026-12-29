// ink.mjs: is the colour of text on photos told right? before (HEAD) and after, text drawn in known colours
import { createRequire } from 'node:module'; import { readFileSync, readdirSync } from 'node:fs'; import { execSync } from 'node:child_process';
const S = new URL('..', import.meta.url).pathname, W = '/Users/filip/snap-translate/.claude/worktrees/1-3-3-scripts-ca3e05', puppeteer = createRequire('/Users/filip/subtitle-overlay/promo-video/')('puppeteer-core');
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio'] }), p = await b.newPage();
const code = { old: execSync('git show 3991e75:lib/pixels.js', { cwd: W, encoding: 'utf8' }), new: readFileSync(W + '/lib/pixels.js', 'utf8') };
for (const k in code) await p.evaluate((c, k) => { delete globalThis.SnapPixels; (0, eval)(c); globalThis['P' + k] = globalThis.SnapPixels; }, code[k], k);
const photos = [...[1,2,3,4,5,6,7].map((i) => `photos/p${i}.jpg`), ...readdirSync(S + 'photos/more').filter((f) => f.endsWith('.jpg')).map((f) => 'photos/more/' + f)], sum = {}, bad = [];
for (const f of photos) {
  const rows = await p.evaluate(async (d) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + d)).blob()), out = [], lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const g = new OffscreenCanvas(800, 520).getContext('2d', { willReadFrequently: true });
    const COL = { white: [255, 255, 255], black: [17, 17, 17], yellow: [255, 214, 10], red: [229, 72, 77] };
    for (const [name, c] of Object.entries(COL)) for (const plain of [0, 1]) {
      if (plain) { g.fillStyle = name === 'white' ? '#234' : name === 'red' ? '#fff' : name === 'black' ? '#eee' : '#111'; g.fillRect(0, 0, 800, 520); } else g.drawImage(bmp, 0, 0, 800, 520);
      const base = g.getImageData(0, 0, 800, 520).data, boxes = [];
      g.fillStyle = `rgb(${c})`; g.textBaseline = 'alphabetic';
      for (let i = 0; i < 7; i++) { const size = [40, 28, 22, 18, 16, 24, 30][i], y = 60 + i * 70, x = [30, 200, 60, 300, 20, 120, 40][i], t = ['Welcome to our shop', 'Fresh bread every day', 'Our bakery is in the heart of the city', 'and we open at seven', 'All prices include tax, ask our staff', 'Order now, eat later', 'Grilled chicken 12.90'][i];
        g.font = `${i % 2 ? 400 : 700} ${size}px Helvetica Neue`; g.fillText(t, x, y); const w = g.measureText(t).width; const bx = [x - 4, y - size * 0.85, x + w + 4, y + size * 0.3];
        // how readable it really is: the contrast with what was behind it
        let close = 0, n = 0; for (let Y = bx[1] | 0; Y < bx[3]; Y += 2) for (let X = bx[0] | 0; X < bx[2]; X += 3) { const k = (Y * 800 + X) * 4; n++; if (Math.hypot(base[k] - c[0], base[k + 1] - c[1], base[k + 2] - c[2]) < 110) close++; }
        boxes.push({ box: [bx[1] / 0.52, bx[0] / 0.8, bx[3] / 0.52, bx[2] / 0.8], hidden: close / n }); }
      const shot = await createImageBitmap(g.canvas), a = await Pold.open(shot), z = await Pnew.open(shot);
      for (const { box, hidden } of boxes) { const r = [a, z].map((m) => m.colours(box)); out.push({ name, plain, hidden, d: r.map((q) => Math.hypot(...q.ink.map((v, i) => v - c[i]))), busy: r[0].busy, same: JSON.stringify(r[0]) === JSON.stringify(r[1]) }); }
    }
    return out;
  }, readFileSync(S + f).toString('base64'));
  for (const r of rows) { const k = r.plain ? r.name + ' plain' : `${r.name} photo ${r.hidden > 0.3 ? '(hard to read)' : ''}`, g = (sum[k] ??= { n: 0, old: 0, new: 0, worse: 0, busy: 0, same: 0 }); g.n++; g.old += r.d[0] > 90; g.new += r.d[1] > 90; g.worse += r.d[1] > 90 && r.d[0] <= 90; g.busy += r.busy > 10; g.same += r.same; }
}
console.table(sum); await b.close(); process.exit();
