// node run.mjs <ext> <out> [regex]: every picture through the extension's own reader (background.js readText)
import { createRequire } from 'node:module'; import { writeFileSync, readFileSync } from 'node:fs';
const S = new URL('..', import.meta.url).pathname, [, , ext, out, re = '.'] = process.argv;
const puppeteer = createRequire('/Users/filip/subtitle-overlay/promo-video/')('puppeteer-core');
const truth = JSON.parse(readFileSync(S + 'pics/truth.json'));
const N = +process.env.SHARDS || 4, res = {}, info = [];
await Promise.all([...Array(N).keys()].map(async (shard) => {
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, pipe: true, enableExtensions: [S + ext], args: ['--mute-audio', '--lang=en-US', ...(process.env.CPU ? ['--disable-gpu', '--disable-webgpu'] : [])] });
const t = await b.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('background.js'), { timeout: 10000 });
const sw = await t.worker();
for (let i = 0; i < 40; i++) { if (await sw.evaluate(() => typeof readText === 'function').catch(() => false)) break; await new Promise((r) => setTimeout(r, 200)); }
const ids = Object.keys(truth).filter((id) => new RegExp(re).test(id)).filter((_, i) => i % N === shard); if (!ids.length) return b.close();
const ask = (id) => { const f = truth[id].file; return sw.evaluate(async (f, mime) => { const u = new Uint8Array(await (await fetch(chrome.runtime.getURL('pics/' + f))).arrayBuffer()); let q = ''; for (let i = 0; i < u.length; i += 30000) q += String.fromCharCode(...u.subarray(i, i + 30000)); const data = btoa(q), t0 = performance.now(); try { const r = await (typeof readPicture === 'function' ? readPicture : readText)({ data, mime, density: 1 }); return { ms: performance.now() - t0, ...(Array.isArray(r) ? { blocks: r } : r) }; } catch (e) { return { ms: performance.now() - t0, error: e.message, blocks: [] }; } }, f, f.endsWith('jpg') ? 'image/jpeg' : 'image/png'); };
const cold = (await ask(ids[0])).ms; await sw.evaluate(() => warmReader()); await new Promise((r) => setTimeout(r, 2500));
const rounds = +process.env.ROUNDS || 1; await ask(ids[0]); await ask(ids.at(-1));
for (let r = 0; r < rounds; r++) for (const id of ids) { const a = await ask(id); if (res[id]) res[id].ms = Math.min(res[id].ms, a.ms); else res[id] = a; }
await b.close(); info.push(Math.round(cold));
}));
const ids = Object.keys(res); writeFileSync(`${S}${out}.json`, JSON.stringify(res)); console.log(ids.length, 'cold', info.join(' '), 'mean ms', Math.round(ids.reduce((s, i) => s + res[i].ms, 0) / ids.length), 'errors', ids.filter((i) => res[i].error).length);
process.exit();
