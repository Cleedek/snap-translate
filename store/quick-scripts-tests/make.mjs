// makes pictures and their truth (text + box of every line) into $S/pics
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { NEW, OLD, UNREAD } from './texts.mjs';
const S = new URL('..', import.meta.url).pathname;
const puppeteer = createRequire('/Users/filip/subtitle-overlay/promo-video/')('puppeteer-core');
mkdirSync(S + 'pics', { recursive: true });
const photo = Object.fromEntries([1,2,3,4,5,6,7].map((i) => [i, 'data:image/jpeg;base64,' + readFileSync(`${S}photos/p${i}.jpg`).toString('base64')]));
const FONTS = {
  ko: ['Apple SD Gothic Neo','AppleMyungjo','AppleGothic','Adobe Gothic Std','Adobe Myungjo Std'],
  th: ['Thonburi','Sathu','Ayuthaya','Silom','Krungthep'], hi: ['Kohinoor Devanagari','Devanagari MT','ITF Devanagari','Devanagari Sangam MN','Shree Devanagari 714'], mr: ['Kohinoor Devanagari','Devanagari MT','ITF Devanagari','Devanagari Sangam MN','Shree Devanagari 714'], ta: ['Tamil Sangam MN','Tamil MN','InaiMathi','Tamil Sangam MN','Tamil MN'], te: ['Kohinoor Telugu','Telugu MN','Telugu Sangam MN','Kohinoor Telugu','Telugu MN'],
  ar: ['Geeza Pro','Al Nile','Tahoma','Times New Roman','Damascus'], fa: ['Geeza Pro','Tahoma','Arial','Times New Roman','Damascus'],
  'zh-CN': ['PingFang SC','Songti SC','Hiragino Sans GB','PingFang SC','STKaiti'], 'zh-TW': ['PingFang TC','Songti TC','PingFang TC','PingFang TC','Kaiti TC'],
  ja: ['Hiragino Sans','Hiragino Mincho ProN','Hiragino Maru Gothic ProN','Hiragino Sans','Hiragino Mincho ProN'],
  '*': ['Helvetica Neue','Georgia','Verdana','Arial Black','Times New Roman'] };
const SIZES = [44,24,18,18,20,20,18,13];
const page = (lang, t, v) => {
  const f = (FONTS[lang.replace('2', '')] || FONTS['*'])[v % 5], rtl = ['ar','fa','he','he2'].includes(lang);
  const L = (i, css = '', k = 1) => `<div style="height:${SIZES[i]*k*2}px"><span class=l style="font-size:${SIZES[i]*k}px;${css}">${t[i].replace(/</g,'&lt;')}</span></div>`;
  const wrap = (css, body, h = 520) => `<body style="margin:0"><div id=p dir=${rtl?'rtl':'ltr'} lang=${lang} style="width:800px;height:${h}px;box-sizing:border-box;padding:28px 36px;font-family:'${f}',sans-serif;line-height:1.6;white-space:nowrap;overflow:hidden;${css}">${body}</div>`;
  const all = (k, btn) => [0,1,2,3,4,5].map((i) => L(i, i < 1 ? 'font-weight:700' : '', k)).join('') + L(6, btn + ';padding:6px 16px;border-radius:8px', k) + L(7, '', k);
  if (v === 0) return wrap('background:#fff;color:#1b1b22', all(1, 'background:#6b3df5;color:#fff'));
  if (v === 1) return wrap(`background:url(${photo[1]}) center/cover;color:#fff`, all(1, 'background:#0008'));
  if (v === 2) return wrap('background:#15171c;color:#e6e8ee', all(1, 'background:#ffd60a;color:#111;font-weight:700'));
  if (v === 3) return wrap(`background:url(${photo[2]}) center/cover;color:#fff;font-weight:700;-webkit-text-stroke:3px #000;paint-order:stroke fill`, `<div style="transform:rotate(-2.5deg);transform-origin:50% 50%">` + all(1, '') + '</div>');
  if (v === 4) return wrap('background:#fbf3d5;color:#4a3412', all(0.72, 'border:1px solid #4a3412'), 380);
  if (v === 5) return wrap(`background:url(${photo[7]}) center/cover;color:#fff`, all(0.85, 'background:#d33'), 440);
  if (v === 10) return wrap('background:#fff;color:#222', all(0.55, 'background:#6b3df5;color:#fff'), 300); // tiny
  if (v === 11) return wrap('background:#fff;color:#222;filter:blur(1.1px)', all(0.8, 'background:#6b3df5;color:#fff'), 420);
  if (v === 12) return wrap('background:#cfd3da;color:#a4abb8', all(0.9, 'background:#b9a8f0;color:#d9d0f7'), 470); // faint
  if (v === 13) return wrap("background:#fff;color:#222;font-family:'Snell Roundhand','Hannotate SC','Klee','Nanum Pen Script','Bradley Hand'", all(1, 'background:#6b3df5;color:#fff')); // like handwriting
  if (v === 14) return wrap("background:#fff;color:#222;font-family:Zapfino,'Impact'", all(0.8, 'background:#6b3df5;color:#fff'));
  // one word or a short line on its own
  if (v === 6) return `<body style="margin:0"><div id=p dir=${rtl?'rtl':'ltr'} lang=${lang} style="display:inline-block;background:#e5484d;color:#fff;font:600 22px '${f}',sans-serif;padding:14px 26px;white-space:nowrap"><span class=l>${t[6]}</span></div>`;
  return `<body style="margin:0"><div id=p dir=${rtl?'rtl':'ltr'} lang=${lang} style="display:inline-block;background:url(${photo[3]}) center/cover;color:#fff;font:700 40px '${f}',sans-serif;padding:40px 60px;white-space:nowrap"><span class=l>${t[0]}</span></div>`;
};
const launch = () => puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, pipe: true, args: ['--mute-audio'] });
const ONLY = process.env.ONLY && new RegExp(process.env.ONLY); // ONLY='^(el|th)-' makes just those
const truth = ONLY ? JSON.parse(readFileSync(S + 'pics/truth.json')) : {}, jobs = [];
for (const [set, texts] of Object.entries({ new: NEW, old: OLD, unread: UNREAD })) for (const [lang, t] of Object.entries(texts)) for (let v = 0; v < 8; v++) jobs.push({ set, lang, t, v });
for (const i of [1,2,3,4,5,6,7]) jobs.push({ set: 'empty', lang: 'photo', v: i, html: `<body style="margin:0"><div id=p style="width:800px;height:520px;background:url(${photo[i]}) center/cover"></div>` });
for (const [lang, t] of Object.entries({ ...OLD, ...NEW })) for (const v of [10,11,12,...(lang in NEW ? [] : [13,14])]) jobs.push({ set: lang in NEW ? 'hardnew' : 'hard', lang, t, v });
for (let i = 0; i < 36; i++) jobs.push({ set: 'empty', lang: 'nature', v: i, html: '<body style="margin:0"><img id=p src="data:image/jpeg;base64,' + readFileSync(S + 'photos/more/' + i + '.jpg').toString('base64') + '">' });
const custom = JSON.parse(readFileSync(S + 'bench/custom.json'));
for (const c of custom) jobs.push(c);
if (ONLY) jobs.splice(0, jobs.length, ...jobs.filter((j) => ONLY.test(`${j.lang}-${j.v}`)));
await Promise.all([0,1,2,3,4,5].map(async () => {
  const b = await launch();
  const p = await b.newPage(); await p.setViewport({ width: 900, height: 700 });
  for (let j; (j = jobs.shift());) {
    await p.setContent(j.html || page(j.lang, j.t, j.v)); await p.evaluate(() => document.fonts.ready);
    const el = await p.$('#p'), id = `${j.lang}-${j.v}`, jpg = j.v % 2 === 1;
    await el.screenshot({ path: `${S}pics/${id}.${jpg ? 'jpg' : 'png'}`, ...(jpg && { type: 'jpeg', quality: 80 }) });
    truth[id] = { set: j.set, lang: j.lang, v: j.v, file: `${id}.${jpg ? 'jpg' : 'png'}`, lines: await p.evaluate(() => { const o = document.querySelector('#p').getBoundingClientRect(); return [...document.querySelectorAll('.l')].map((s) => { const r = s.getBoundingClientRect(); return { text: s.textContent, box: [(r.top - o.top) / o.height * 1000, (r.left - o.left) / o.width * 1000, (r.bottom - o.top) / o.height * 1000, (r.right - o.left) / o.width * 1000] }; }); }) };
  }
  await b.close();
}));
writeFileSync(S + 'pics/truth.json', JSON.stringify(truth)); console.log(Object.keys(truth).length);
