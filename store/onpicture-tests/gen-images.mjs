import { createRequire } from 'node:module';
const require = createRequire('/Users/filip/subtitle-overlay/promo-video/');
const puppeteer = require('puppeteer-core');
const S = '/private/tmp/claude-502/s/335010032227/scratchpad';
const imgs = {
  sign: [600, 300, 'background:#fff;color:#111', '<div style="font:800 64px Helvetica">FRESH COFFEE</div><div style="font:500 34px Helvetica;margin-top:14px">Open every day from seven</div>'],
  dark: [640, 300, 'background:#0d1b3d;color:#fff', '<div style="font:800 70px Helvetica">SUMMER SALE</div><div style="font:500 36px Helvetica;margin-top:14px">All shoes at half price</div>'],
  banner: [900, 220, 'background:#f4c542;color:#3a2600', '<div style="font:700 56px Georgia">Free delivery on all orders</div>'],
  heropic: [1000, 420, 'background:linear-gradient(135deg,#355c7d,#6c5b7b,#c06c84)', ''],
  poster: [700, 460, 'background:linear-gradient(160deg,#2b5876,#4e4376);color:#fff', '<div style="font:800 60px Helvetica">MOUNTAIN TRAIL</div><div style="font:500 32px Helvetica;margin-top:18px">Guided walks every weekend</div>'],
  menu: [520, 380, 'background:#fffaf0;color:#222', '<div style="font:700 40px Georgia">Breakfast menu</div><div style="font:400 28px Georgia;margin-top:16px;line-height:1.6">Scrambled eggs with toast<br>Pancakes with honey<br>Fresh orange juice</div>'],
};
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage();
for (const [name, [w, h, style, html]] of Object.entries(imgs)) {
  await page.setViewport({ width: w, height: h });
  await page.setContent(`<body style="margin:0"><div style="width:${w}px;height:${h}px;box-sizing:border-box;padding:40px;${style}">${html}</div>`);
  await page.screenshot({ path: `${S}/pages/img/${name}.png` });
}
await browser.close();
