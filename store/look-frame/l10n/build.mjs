// node store/look-frame/l10n/build.mjs -> l10n/data.js: everything the pictures say, per store language.
// Texts: texts.txt + store/src/copy; interface: lib/ui; Chrome's menu: copy/chrome-menu.json; the newspaper: Google's answers, kept in article.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const u = (p) => new URL(p, import.meta.url), json = (p) => JSON.parse(readFileSync(u(p), 'utf8'));
const settings = readFileSync(u('../../../lib/settings.js'), 'utf8');
const { snapLangName, snapFlag } = new Function(settings + ';return { snapLangName, snapFlag }')();
const KEYS = ['a', 'b', 'free', 'drag', 'too', 'page', 'use', 'ai', 'quick', 'memes'];
const rows = readFileSync(u('texts.txt'), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|'));
const pair = Object.fromEntries(rows.filter((r) => r[0][0] === '+').map((r) => [r[0].slice(1), r.slice(1)]));
const chrome = { ...json('../../src/copy/chrome-menu.json'), ...json('menu.json') };
const src = readFileSync(u('../../video/v2/c-frame/article.js'), 'utf8').match(/const T = (\[[\s\S]*?\n  \]);/)[1];
const T = new Function(`const S='',I='';return ${src}`)(), fr = T.map((t) => t[4]), en = T.map((t) => t[5]);
const saved = existsSync(u('article.json')) ? json('article.json') : {};
const plain = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function google(q, sl, tl) {
  const body = new URLSearchParams(); for (const t of q) body.append('q', t);
  for (let i = 0; i < 4; i++) { const r = await fetch(`https://translate.googleapis.com/translate_a/t?client=gtx&sl=${sl}&format=html&tl=${tl}`, { method: 'POST', body }).catch(() => null); if (r?.ok) return (await r.json()).map((x) => plain(Array.isArray(x) ? x[0] : x)); await new Promise((w) => setTimeout(w, 2000 * (i + 1))); }
  throw new Error('Google did not answer: ' + tl);
}
const out = {};
for (const r of rows.filter((r) => r[0][0] !== '+')) {
  const code = r[0], ui = { pt_BR: 'pt', pt_PT: 'pt', fil: 'tl', zh_CN: 'zh-CN', zh_TW: 'zh-TW' }[code] || code, copy = json(`../../src/copy/${code}.json`), L = json(`../../../lib/ui/${ui}.json`);
  const d = Object.fromEntries(KEYS.map((k, i) => [k, r[i + 1]]));
  const h2 = pair[code] || copy.h2.replace(/<[^>]+>/g, '|').split('|').map((s) => s.trim()).filter(Boolean); if (h2.length !== 2) throw new Error(code + ' h2 ' + h2);
  if (!chrome[code]) throw new Error('no Chrome menu: ' + code);
  const from = ui === 'fr' ? 'en' : 'fr'; if (!saved[ui]) { saved[ui] = await google(from === 'en' ? en : fr, from, ui); writeFileSync(u('article.json'), JSON.stringify(saved, null, 1) + '\n'); }
  const need = (k) => { if (!L[k]) throw new Error(`${code}: ${k}`); return L[k]; }, up = (s) => s;
  out[code] = { ...d, click: h2[0], done: h2[1], langs: copy.promises[3][0], ui, menu: chrome[code], ours: need('Translate picture'), bar: [need('Page translated'), need('Show original')], sw: { quick: need('Quick'), local: need('Local'), other: need('Other') },
    pair: [`${snapFlag(from)} ${snapLangName(from, ui)}`, `${snapFlag(ui)} ${snapLangName(ui, ui)}`], news: saved[ui] };
}
writeFileSync(u('data.js'), 'window.L10N=' + JSON.stringify(out) + ';\n'); console.log(Object.keys(out).length, 'languages');
