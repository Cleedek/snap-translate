# shots.py [--from N] <folder|GLOBAL>...: replace screenshots N to 5 (default 1 to 5) of a language with the local files,
# one Save draft each. `--from 5` changes only the last one; 1 to 4 stay as they are in the Dashboard.
# shots.py check <folder|GLOBAL|TILES>...: only compare the Dashboard's images with the files, pixel by pixel
# (the store re-saves each PNG, so the bytes always differ).
import sys,os,time,json,subprocess,hashlib,tempfile
from concurrent.futures import ThreadPoolExecutor
D='/Users/filip/snap-translate/store/dashboard'; IMG=D+'/../images'; T=os.environ['CRA_TAB']
g={'__file__':D+'/fill.py'}; exec(open(D+'/fill.py').read().split("code = sys.argv[1]")[0],g); js=g['js']
def poll(f,secs,step=.4):
    e=time.time()+secs
    while time.time()<e:
        if f(): return True
        time.sleep(step)
    return False
def die(*a): print(*a,flush=True); sys.exit(1)
PRESS="for(const t of ['mousedown','mouseup','click'])b.dispatchEvent(new MouseEvent(t,{bubbles:true,cancelable:true,view:window}));"
ITEM='pdahepnkecgdmkflhciplolgmbaaedhi'
def guard():
    # Nothing is written while a version waits for review: an edit would need that review cancelled, which is Filip's call.
    u=g['js']("location.href"); r=g['js']("String(/pending review/i.test(document.body.innerText))")
    if ITEM not in u: sys.exit('WRONG TAB '+u[:200])
    if r!='false': sys.exit('A version is pending review: not writing.')
args=sys.argv[1:]; CHECK=args[:1]==['check']; args=args[1:] if CHECK else args; FIRST=1
if args[:1]==['--from']: FIRST=int(args[1]); args=args[2:]
DLG="[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find(x=>x.innerText.includes('remove this image'))"
URL=js('location.href').split('/edit')[0]+'/edit/listing'  # same publisher and item as the tab in CRA_TAB
CRA='/Users/filip/.local/bin/cra'; used=99; mine=None
def cra(*a): return json.loads(subprocess.run([CRA,'--json',*a],capture_output=True,text=True).stdout or '{}')
def fresh():
    # Cra stages at most 16 files per tab: a new background tab every 3 languages, closing only the one opened here.
    global T,used,mine
    used+=1
    if used<=3: js("location.reload();'ok'"); time.sleep(3); return
    r=cra('tab_open','url='+URL)
    if not r.get('ok'): die('TAB',r)
    old,mine=mine,r['result']['tabId']; T=os.environ['CRA_TAB']=mine; used=1
    if old: cra('tab_close','tabId='+old)
    time.sleep(3)
SEL=lambda t,glob: f'[data-image-upload-type="{t}"]'+('[data-is-global="true"]' if glob else ':not([data-is-global])')
def sha(b):
    # The picture itself, unpacked to BMP by macOS (sips), without the PNG packing.
    with tempfile.TemporaryDirectory() as d:
        open(d+'/a.png','wb').write(b)
        subprocess.run(['sips','-s','format','bmp',d+'/a.png','--out',d+'/a.bmp'],capture_output=True)
        return hashlib.sha256(open(d+'/a.bmp','rb').read()).hexdigest()[:12]
def get(u):
    for _ in range(3):
        r=subprocess.run(['curl','-sfL','--max-time','40',u+'=s0'],capture_output=True)
        if r.returncode==0: return sha(r.stdout)
    return 'download failed'
def check(f):
    # Reads only. Which numbers differ, e.g. "te DIFFERENT 5".
    glob=f in ('GLOBAL','TILES')
    if not g['switch']('en' if glob else {'he':'iw'}.get(f,f.replace('_','-'))): print(f,'SWITCH FAILED',flush=True); return False
    time.sleep(.8)
    keys=lambda t: json.loads(js("JSON.stringify([...(document.querySelector('%s')?.querySelectorAll('[data-image-key]')||[])].filter(x=>x.offsetParent).map(x=>x.dataset.imageKey))"%SEL(t,glob)))
    if f=='TILES': urls=keys(1)+keys(3); files=[IMG+'/promo-tile-440x280.png',IMG+'/marquee-promo-1400x560.png']
    else: urls=keys(4); files=[os.path.join(IMG,'en' if glob else f,f'screenshot-{i}.png') for i in range(1,6)]
    with ThreadPoolExecutor(5) as ex: got=list(ex.map(get,urls))
    want=[sha(open(p,'rb').read()) for p in files]
    diff=[i+1 for i in range(max(len(got),len(want))) if got[i:i+1]!=want[i:i+1]]
    print(f,'same' if not diff else 'DIFFERENT '+' '.join(map(str,diff)),f'({len(got)} in the Dashboard)',flush=True)
    return not diff
def do(f):
    t0=time.time(); glob=f=='GLOBAL'
    sel=SEL(4,glob)
    fresh()
    if not poll(lambda: js("String(document.readyState==='complete'&&!!document.querySelector('[data-image-upload-type=\"4\"]')&&!!document.querySelector('textarea'))")=='true',40): die(f,'RELOAD')
    if 'devconsole' not in js('location.href'): die('WRONG TAB')
    time.sleep(1.5); guard()
    if not g['switch']('en' if glob else {'he':'iw'}.get(f,f.replace('_','-'))): die(f,'SWITCH FAILED')
    vis=f"[...document.querySelector('{sel}').querySelectorAll('[data-image-key]')].filter(x=>x.offsetParent)"
    def count():
        try: return int(js(vis+'.length'))
        except ValueError: return -1
    time.sleep(.8); n=count(); start=n
    if n<FIRST-1: die(f,'only',n,'images there, cannot start from',FIRST)
    while n>=FIRST:
        js(f"(()=>{{const b=[...{vis}.at(-1).querySelectorAll('[role=button]')].find(x=>/Remove image/.test(x.getAttribute('aria-label')));{PRESS}return 'ok'}})()")
        if not poll(lambda: js(f"String(!!({DLG}))")=='true',8,.2): die(f,'no remove dialog')
        time.sleep(.3)
        js(f"(()=>{{const b=[...{DLG}.querySelectorAll('button,[role=button]')].find(x=>x.innerText.trim()==='Remove');{PRESS}return 'ok'}})()")
        if not poll(lambda: count()==n-1,15): die(f,'remove not seen',count())
        poll(lambda: js(f"String(!!({DLG}))")=='false',5,.2); n-=1; time.sleep(.3)
    for i in range(FIRST,6):
        p=os.path.realpath(os.path.join(IMG,'en' if glob else f,f'screenshot-{i}.png'))
        r=subprocess.run(['/Users/filip/.local/bin/cra','--json','page_upload',f'tabId={T}',f'selector={sel} input[type=file]',f'paths={json.dumps([p])}','changes=false'],capture_output=True,text=True)
        if '"ok":true' not in r.stdout: die(f,i,'UPLOAD',r.stdout[:300],r.stderr[:200])
        if not poll(lambda: count()==i,45): die(f,f'upload {i} not seen',count())
        time.sleep(.4)
    js(open(D+'/save.js').read())
    if not poll(lambda: 'Item saved' in js("[...document.querySelectorAll('[role=status],[role=alert]')].map(e=>e.innerText).join('|')"),60,.3): die(f,'SAVE NOT CONFIRMED')
    time.sleep(1); print(f,'had',start,'now',count(),f'{time.time()-t0:.0f}s',flush=True)
if CHECK: print('BAD',[f for f in args if not check(f)]); sys.exit()
guard()
bad=[]
for f in args:
    for go in range(3):
        try: do(f); break
        except SystemExit as e:
            if 'pending review' in str(e.code): raise
            used=99; time.sleep(5)
    else:
        bad.append(f)
        if len(bad)>2: break
print('BAD',bad)
print('ALL DONE, tab',mine)
