# Fill descriptions for the given codes; when the language switch sticks, save, wait, reload, retry.
import subprocess, sys, time, os, glob, urllib.parse
D='/Users/filip/snap-translate/store/dashboard'; SC='/private/tmp/claude-502/s/926345135884/scratchpad'
def arc(f): return subprocess.run([D+'/arc.sh', f], capture_output=True, text=True).stdout.strip()
def save_reload():
    arc(D+'/save.js'); time.sleep(55); arc(SC+'/rl.js'); time.sleep(18)
mode=sys.argv[1]; codes=sys.argv[2:]
for b in codes:
    c={'he':'iw'}.get(b,b.replace('_','-')); f=f'/Users/filip/snap-translate/store/descriptions/{b}.txt'
    for a in range(3):
        args=[sys.executable, D+'/fill.py', c] + ([f] if mode=='fill' else [])
        r=subprocess.run(args, capture_output=True, text=True).stdout
        if 'SWITCH FAILED' not in r: break
        print(b, 'stuck, save+reload', flush=True); save_reload()
    if mode=='fill': print(b, 'filled' if 'expected' in r else 'PROBLEM '+r[:100], flush=True)
    else:
        t=open(f,encoding='utf-8').read().rstrip('\n')
        open(D+'/_step.js','w').write("encodeURIComponent(document.querySelector('textarea').value)")
        got=urllib.parse.unquote(arc(D+'/_step.js').strip('"'))
        print(b, 'OK' if got==t else 'DIFF', flush=True)
if mode=='fill': save_reload(); print('SAVED', flush=True)
