# Edge Trim's 3-score.py: length after trimming, word errors (Whisper, Czech), longest pause, pitch rise at the end; plus word times.
import glob, json, os, re, subprocess
import numpy as np, librosa
from faster_whisper import WhisperModel
AF = "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.3:stop_threshold=-42dB:stop_silence=0.3,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
L = {l["id"] + l["var"]: l for l in json.load(open("lines.json"))}
def norm(s):
    s = s.lower().replace("100 %", "sto procent").replace("100%", "sto procent")
    s = re.sub(r"\b42\b", "dvaačtyřicet", s)
    s = s.replace("ai", "ej áj") if False else s
    s = re.sub(r"snap\s*,?\s*translate|snaptranslate", "snap translate", s)
    s = re.sub(r"screen\s*shot", "screenshot", s)
    s = re.sub(r"\bej\s*áj\b|\ba\.?\s?i\.?\b|\bai\b", "ai", s)
    return re.sub(r"[^\w ]", " ", s).split()
def wer(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[len(b)] / max(1, len(a))
m = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
os.makedirs("out/trim", exist_ok=True)
rows = []
for f in sorted(glob.glob("out/vc/*.wav")):
    n = os.path.basename(f)[:-4]; key = re.search(r"(v\d\d[a-z])", n).group(1); l = L[key]
    t = f"out/trim/{n}.wav"
    subprocess.run(["ffmpeg","-loglevel","error","-y","-i",f,"-af",AF,t],check=True)
    y, sr = librosa.load(t, sr=16000); d = len(y) / sr
    sil = subprocess.run(["ffmpeg","-i",t,"-af","silencedetect=n=-40dB:d=0.1","-f","null","-"],capture_output=True,text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", sil)]; ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", sil)]
    gaps = [e - s for s, e in zip(starts, ends) if s > 0.05 and e < d - 0.05]
    f0, _, _ = librosa.pyin(y, fmin=60, fmax=400, sr=sr); v = f0[~np.isnan(f0)]
    rise = float(np.median(v[-max(3, len(v)//6):]) / np.median(v)) if len(v) > 10 else 0
    segs = list(m.transcribe(t, language="cs", beam_size=5, word_timestamps=True)[0])
    heard = " ".join(s.text for s in segs).strip()
    words = [(w.word.strip(), round(w.start, 2)) for s in segs for w in s.words]
    r = dict(name=n, key=key, id=key[:3], dur=round(d,2), room=l["room"], wer=round(wer(norm(l["say"]), norm(heard)),3), gap=round(max(gaps, default=0),2), rise=round(rise,2), heard=heard, words=words)
    rows.append(r); print(f"{n:24} {d:4.2f}/{l['room']} wer {r['wer']:.2f} gap {r['gap']:.2f} rise {r['rise']:.2f}  {heard}", flush=True)
json.dump(rows, open("out/scores.json", "w"), ensure_ascii=False, indent=0)
