# Chrome's own menu words for the languages store/src/copy/chrome-menu.json lacks, read from the installed Chrome -> menu.json
import struct, zlib, gzip, glob, json, os, subprocess
base = glob.glob('/Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Versions/Current/Resources')[0]
def pak(lang):
    d = open(f'{base}/{lang}.lproj/locale.pak', 'rb').read()
    if d[:2] == b'\x1f\x8b': d = gzip.decompress(d)
    v, enc = struct.unpack('<II', d[:8]); n, al = struct.unpack('<HH', d[8:12]); out = {}; o = 12
    for i in range(n):
        a, s = struct.unpack('<HI', d[o+i*6:o+i*6+6]); e = struct.unpack('<HI', d[o+i*6+6:o+i*6+12])[1]; out[a] = d[s:e]
    for i in range(al):
        a, k = struct.unpack('<HH', d[o+(n+1)*6+i*4:o+(n+1)*6+i*4+4]); out[a] = out[struct.unpack('<H', d[o+k*6:o+k*6+2])[0]]
    return {k: x.decode('utf-8', 'replace') for k, x in out.items()}
here = os.path.dirname(os.path.abspath(__file__)); have = json.load(open(here + '/../../src/copy/chrome-menu.json'))
cl = lambda s: s.replace('&', '').strip()
en, cs = pak('en'), pak('cs'); res = {}; ids = []
for i, w in enumerate(have['en']):
    w = cl(w); c = [k for k, x in en.items() if cl(x).replace('$1', 'Google').lower() == w.lower()]
    good = [k for k in c if cl(cs.get(k, '')).replace('$1', 'Google') == cl(have['cs'][i])]
    ids.append((good or c)[:1]); print(w, c, good, en[ids[-1][0]] if ids[-1] else None)
for l in 'mr gu ta te kn ml sw am'.split():
    p = pak(l); res[l] = [cl(p[i[0]]).replace('$1', 'Google') for i in ids]; print(l, res[l])
json.dump(res, open(here + '/menu.json', 'w'), ensure_ascii=False, indent=1)
