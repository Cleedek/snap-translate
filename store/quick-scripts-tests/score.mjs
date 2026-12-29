// node score.mjs <out...> [--show regex]: letters wrong (CER) per language: lines matched to the truth by place
import { readFileSync } from 'node:fs';
const S = new URL('..', import.meta.url).pathname, a = process.argv.slice(2), k = a.indexOf('--show'), show = k >= 0 && new RegExp(a.splice(k, 2)[1]);
const truth = JSON.parse(readFileSync(S + 'pics/truth.json'));
export const norm = (s) => s.normalize('NFKC').replace(/[\u200c\u200f\u200e\u064b-\u0652]/g, '').replace(/[’‘`´]/g, "'").replace(/[“”„«»]/g, '"').replace(/[‒–—]/g, '-').replace(/ي(?=\s|$)/g, 'ی').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/،/g, ',').replace(/\s+/g, '').toLowerCase();
export const dist = (a, b) => { a = [...a]; b = [...b]; let p = b.map((_, j) => j + 1); p.unshift(0); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(q[j - 1] + 1, p[j] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };
const outs = a.map((n) => [n, JSON.parse(readFileSync(`${S}${n}.json`))]), rows = {};
for (const [n, r] of outs) for (const [id, x] of Object.entries(r)) {
  const t = truth[id], rtl = /^(ar|fa|he|mix-ar)/.test(t.lang), found = x.blocks.flatMap((b) => b.lines), used = new Map(t.lines.map((l) => [l, []]));
  let extra = 0;
  for (const f of found) { const cy = (f.box[0] + f.box[2]) / 2; let best = null, bo = 0; for (const l of t.lines) { if (t.v === 3 ? false : cy < l.box[0] - 5 || cy > l.box[2] + 5) continue; const o = (Math.min(f.box[3], l.box[3]) - Math.max(f.box[1], l.box[1])) * (Math.min(f.box[2], l.box[2]) - Math.max(f.box[0], l.box[0])); if (o > bo) { bo = o; best = l; } } if (best) used.get(best).push(f); else extra += norm(f.text).length; }
  let bad = 0, all = 0, sp = 0; const lines = [];
  for (const [l, fs] of used) { const got = fs.sort((p, q) => (rtl ? q.box[1] - p.box[1] : p.box[1] - q.box[1])).map((f) => f.text).join(' '), w = norm(l.text); const d = Math.min(w.length, dist(w, norm(got))); bad += d; all += w.length; sp += dist(l.text.replace(/\s+/g,' '), got) ; lines.push([d, l.text, got]); }
  const g = (rows[t.set + ' ' + t.lang] ??= {}), c = (g[n] ??= { bad: 0, all: 0, ms: 0, n: 0, extra: 0, other: 0 });
  c.bad += bad; c.all += all; c.ms += x.ms; c.n++; c.extra += extra; c.other += (Array.isArray(x.unread) ? x.unread.length : x.unread) ? 1 : 0;
  if (show && show.test(id)) { console.log(`== ${n} ${id} ${Math.round(x.ms)}ms extra ${extra} ${x.unread ? 'UNREAD ' + x.unread : ''} ${x.error || ''}`); for (const [d, w, o] of lines) if (d || process.env.ALL) console.log('  ', d, w, '|', o); if (extra) console.log('   extra:', found.map((f) => f.text).join(' / ').slice(0, 200)); }
}
const want = process.argv.length && new Set(outs.slice(-1).flatMap(([n, r]) => Object.keys(r).map((id) => truth[id].set + " " + truth[id].lang)));
if (!process.env.QUIET) for (const [r, g] of Object.entries(rows).filter(([r]) => want.has(r)).sort()) console.log(r.padEnd(18), ...outs.map(([n]) => g[n] ? `${n}: ${(100 - 100 * g[n].bad / Math.max(1, g[n].all)).toFixed(1).padStart(5)}% ${String(Math.round(g[n].ms / g[n].n)).padStart(4)}ms x${g[n].extra}${g[n].other ? ' unread' + g[n].other : ''}  ` : ''));
