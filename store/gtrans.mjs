// The translations the store images show: real answers from Google Translate, asked exactly the way
// Quick asks (background.js askQuick: sl=auto, format=html, each block's lines joined with a space).
// Saved to store/src/copy/gt/<store language>.json, so the images don't depend on the network.
//   node store/gtrans.mjs            every store language
//   node store/gtrans.mjs de ja      just these
//   node store/gtrans.mjs --article  only the whole-page article (article.js), the rest kept as saved
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'src/pictures.js'), 'utf8');
const literal = src.slice(src.indexOf('const TEXT = ') + 13, src.indexOf('\n  };\n') + 4);
const TEXT = Function(`return (${literal});`)();
const { ARTICLE, articleBlocks } = createRequire(import.meta.url)('./src/article.js');

// Store language (as in _locales) -> Google's code, as the extension uses them.
const google = (store) => ({ pt_BR: 'pt', pt_PT: 'pt', fil: 'tl', zh_CN: 'zh-CN', zh_TW: 'zh-TW' }[store] || store);
// The blocks in the order pictures.js hands them over.
const blocks = {
  poster: (t) => [t.brand, t.head.join(' '), t.offer.join(' '), t.cta, t.hours],
  menu: (t) => [t.title, ...t.items.flat(), t.foot],
};

const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescapeHtml = (t) => String(t).replace(/\s*<br\s*\/?>\s*/gi, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

async function translate(texts, tl) {
  const body = new URLSearchParams();
  for (const t of texts) body.append('q', escapeHtml(t));
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`https://translate.googleapis.com/translate_a/t?client=gtx&sl=auto&format=html&tl=${encodeURIComponent(tl)}`, { method: 'POST', body });
    if (r.ok) {
      const data = await r.json();
      const pairs = data.map((d) => (Array.isArray(d) ? d : [d, '']));
      return { code: pairs.map((p) => p[1]).find(Boolean) || '', out: pairs.map((p) => unescapeHtml(p[0])) };
    }
    await new Promise((res) => setTimeout(res, 3000 * (attempt + 1)));
  }
  throw new Error(`Google Translate failed for ${tl}`);
}

// The whole page, asked the way translatePage asks it (background.js translateTexts with Quick):
// one text, each block a <p i=N>, so Google sees every block beside the rest of the page.
async function translatePage(texts, tl) {
  const body = new URLSearchParams();
  body.append('q', texts.map((t, i) => `<p i=${i}>${escapeHtml(t)}</p>`).join(''));
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`https://translate.googleapis.com/translate_a/t?client=gtx&sl=auto&format=html&tl=${encodeURIComponent(tl)}`, { method: 'POST', body });
    if (r.ok) {
      const data = await r.json();
      const pairs = data.map((d) => (Array.isArray(d) ? d : [d, '']));
      const out = texts.map(() => '');
      // For Arabic, Hebrew and Persian Google adds style=";text-align:right;direction:rtl" to each <p>.
      for (const m of pairs.map((p) => String(p[0])).join('').matchAll(/<p\s+i\s*=\s*"?(\d+)"?[^>]*>([\s\S]*?)<\/p>/gi)) {
        if (+m[1] < out.length) out[+m[1]] = unescapeHtml(m[2]).trim();
      }
      return out;
    }
    await new Promise((res) => setTimeout(res, 3000 * (attempt + 1)));
  }
  throw new Error(`Google Translate failed for ${tl}`);
}

const articleOnly = process.argv.includes('--article');
const all = readdirSync(join(here, '..', '_locales')).filter((d) => !d.startsWith('.'));
const named = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const langs = named.length ? named : all;
mkdirSync(join(here, 'src/copy/gt'), { recursive: true });
for (const store of langs) {
  // The Vietnamese page shows the English pictures; every other one the Vietnamese pictures.
  const from = store === 'vi' ? 'en' : 'vi';
  const file = join(here, `src/copy/gt/${store}.json`);
  const result = articleOnly && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { from };
  if (!articleOnly) for (const name of ['poster', 'menu']) {
    const texts = blocks[name](TEXT[name][from]);
    const { code, out } = await translate(texts, google(store));
    result[name] = out;
    result.code = code;
  }
  result.article = await translatePage(articleBlocks(ARTICLE[from]), google(store));
  writeFileSync(file, JSON.stringify(result, null, 1) + '\n');
  console.log(store, result.article[4]);
  await new Promise((res) => setTimeout(res, 800));
}
