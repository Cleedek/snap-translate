# The promo video's narrator: the same as Subtitle Overlay's (~/subtitle-overlay/promo-video/voice.py, copied from there),
# copying the voice of Kokoro's "Michael" (the same sample as the Hẻm trailer:
# ~/Documents/coding/Hem/trailer/work/voice/am_michael.wav).
# Uses Subtitle Overlay's Python setup: ~/subtitle-overlay/promo-video/.venv-voice/bin/python voice.py [line ...] [--seeds 1,2,3]
# Writes out/vo/en/<line>_s<seed>.wav (every take) and out/vo/en/<line>.wav (the chosen one: the first seed,
# unless PICK names another). audio.mjs puts each chosen line at its time (VO in timeline.js).
import json, sys
from pathlib import Path
import torch, torchaudio as ta
from chatterbox.tts import ChatterboxTTS

HERE = Path(__file__).parent
SAMPLE = Path.home() / "Documents/coding/Hem/trailer/work/voice/am_michael.wav"
OUT = HERE / "out" / "vo" / "en"
OUT.mkdir(parents=True, exist_ok=True)

# The lines and their times live in timeline.js (VO); read them from there so they never drift apart.
src = (HERE / "timeline.js").read_text()
start = src.index("const VO = ") + len("const VO = ")
VO = json.loads(src[start:src.index(";", start)])
args = sys.argv[1:]
seeds = [1]
if "--seeds" in args:
    i = args.index("--seeds"); seeds = [int(x) for x in args[i + 1].split(",")]; args = args[:i] + args[i + 2:]
want = args or [v["id"] for v in VO]
# A calm, confident read: a little feeling (exaggeration), an even pace (cfg_weight).
EMOTION, PACE = 0.6, 0.7
# line id -> seed of the take used (the first seed if not listed)
# Checked with vo-check.py on 2026-12-07: right words, fits its shot (v01 with shot 1 made 5.5 s), "Snap Translate" without a pause.
# 8 Dec: new opening (v01 "Here's how you've been doing it.", v02 starts with "There's a faster way."), seeds 1-6, checked.
PICK = {"v01": 4, "v02": 3, "v03": 1, "v04": 3, "v05": 3, "v06": 3, "v07": 1, "v08": 3, "v09": 3}

device = "mps" if torch.backends.mps.is_available() else "cpu"
model = ChatterboxTTS.from_pretrained(device=device)
for v in VO:
    if v["id"] not in want: continue
    for seed in seeds:
        torch.manual_seed(seed)
        wav = model.generate(v["say"], audio_prompt_path=str(SAMPLE), exaggeration=v.get("emotion", EMOTION), cfg_weight=v.get("pace", PACE))
        ta.save(str(OUT / f"{v['id']}_s{seed}.wav"), wav, model.sr)
        print(f"{v['id']} s{seed}: {wav.shape[-1] / model.sr:.2f} s (room {v['room']} s)  {v['say']}", flush=True)
        if seed == PICK.get(v["id"], seeds[0]):
            ta.save(str(OUT / f"{v['id']}.wav"), wav, model.sr)
