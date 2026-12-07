# Checks every voice take: what a speech model hears in it, and how long it is once the pauses are capped
# (as mix-vo.mjs does). Run: .venv-voice/bin/python vo-check.py  -> prints one line per take.
import json, re, subprocess, tempfile
from pathlib import Path
from faster_whisper import WhisperModel

HERE = Path(__file__).parent
src = (HERE / "timeline.js").read_text()
start = src.index("const VO = ") + len("const VO = ")
VO = {v["id"]: v for v in json.loads(src[start:src.index(";", start)])}
AF = "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.3:stop_threshold=-42dB:stop_silence=0.3,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower().replace("-", " ")).split()
model = WhisperModel("small.en", device="cpu", compute_type="int8")
for f in sorted((HERE / "out" / "vo" / "en").glob("v*_s*.wav")):
    v = VO[f.stem.split("_")[0]]
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(f), "-af", AF, tmp.name], check=True)
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", tmp.name]))
        heard = " ".join(s.text for s in model.transcribe(tmp.name, language="en")[0]).strip()
    ok = "OK " if norm(heard) == norm(v["say"].replace("forty-two", "42")) or norm(heard) == norm(v["say"]) else "DIFF"
    fit = "fits" if dur <= v["room"] else f"LONG by {dur - v['room']:.2f}"
    print(f"{f.stem:8} {dur:4.2f}s/{v['room']}s {fit:12} {ok} {heard}")
