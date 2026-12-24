// The cat picture read by Claude Haiku (the model the extension picks for Claude), with the extension's own prompt -> meme.json
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const u = (p) => new URL(p, import.meta.url), bg = readFileSync(u('../../../background.js'), 'utf8'), settings = readFileSync(u('../../../lib/settings.js'), 'utf8');
const { PROMPT, ASK, snapLangName, SNAP_LANGUAGES } = new Function(settings + '\n' + bg.match(/const PROMPT = \(lang\) => \[[\s\S]*?\.join\([^)]*\);/)[0] + '\n' + bg.match(/const ASK = [\s\S]*?;\n/)[0] + ';return { PROMPT, ASK, snapLangName, SNAP_LANGUAGES }')();
const dir = process.argv[2]; mkdirSync(dir, { recursive: true }); for (const f of ['meme', 'meme-en']) copyFileSync(u(`../art/${f}.png`), `${dir}/${f}.png`);
const out = existsSync(u('meme.json')) ? JSON.parse(readFileSync(u('meme.json'))) : {}, only = process.argv.slice(3);
const todo = SNAP_LANGUAGES.map((l) => l[0]).filter((l) => l !== 'en' && (only.length ? only.includes(l) : !out[l]));
const ask = (l) => new Promise((done) => {
  const p = spawn('claude', ['-p', `Read the picture ${dir}/${l === 'de' ? 'meme-en' : 'meme'}.png. ${ASK}`, '--model', process.env.MODEL || 'claude-haiku-5-5', '--system-prompt', PROMPT(snapLangName(l)), '--setting-sources', '', '--strict-mcp-config', '--tools', 'Read', '--allowedTools', 'Read'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
  let s = '', e = ''; p.stdout.on('data', (d) => { s += d; }); p.stderr.on('data', (d) => { e += d; }); const t = setTimeout(() => p.kill(), 80000);
  p.on('close', () => { clearTimeout(t); try { const j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); out[l] = j.blocks.map((b) => [b.text, b.translation]); console.log(l, JSON.stringify(out[l])); } catch (x) { console.log(l, 'FAILED', (s || e).slice(0, 300)); } done(); });
});
await Promise.all([0, 1, 2, 3, 4].map(async () => { while (todo.length) await ask(todo.shift()); }));
writeFileSync(u('meme.json'), JSON.stringify(out, null, 1) + '\n');
