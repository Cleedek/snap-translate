# desc.py fill|check [codes...]: all descriptions through fill.py's functions; check = exact comparison.
import sys,os,time,urllib.parse,runpy,io,contextlib
D='/Users/filip/snap-translate/store/dashboard'; sys.path.insert(0,D)
mode=sys.argv[1]; codes=sys.argv[2:] or sorted(f[:-4] for f in os.listdir(D+'/../descriptions') if f.endswith('.txt'))
src=open(D+'/fill.py').read().split("code = sys.argv[1]")[0]
g={'__file__':D+'/fill.py'}; exec(src,g)
ITEM='pdahepnkecgdmkflhciplolgmbaaedhi'
def guard():
    # Nothing is written while a version waits for review: an edit would need that review cancelled, which is Filip's call.
    u=g['js']("location.href"); r=g['js']("String(/pending review/i.test(document.body.innerText))")
    if ITEM not in u: sys.exit('WRONG TAB '+u[:200])
    if r!='false': sys.exit('A version is pending review: not writing.')
if mode=='fill': guard()
dc=lambda f:{'he':'iw'}.get(f,f.replace('_','-'))
def value(): return urllib.parse.unquote(g['js']("encodeURIComponent(document.querySelector('textarea').value)"))
bad=[]
for f in codes:
    want=open(f'{D}/../descriptions/{f}.txt',encoding='utf-8').read().rstrip('\n')
    if not g['switch'](dc(f)): print(f,'SWITCH FAILED',flush=True); bad.append(f); continue
    time.sleep(.4); same=value()==want
    if mode=='fill' and not same:
        g['setdesc'](want); time.sleep(.5); same=value()==want; print(f,'set' if same else 'MISMATCH',flush=True)
    else: print(f,'same' if same else 'DIFFERENT',flush=True)
    if not same: bad.append(f)
print('BAD',bad)
