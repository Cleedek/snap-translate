# Every out/*.wav into the narrator's voice -> out/vc/<name>.wav
import glob, os, subprocess, torch, torchaudio as ta
from pathlib import Path
from chatterbox.vc import ChatterboxVC
SAMPLE = Path.home() / "Documents/coding/Hem/trailer/work/voice/am_michael.wav"
m = ChatterboxVC.from_pretrained(device="mps" if torch.backends.mps.is_available() else "cpu")
m.set_target_voice(str(SAMPLE))
os.makedirs("out/vc", exist_ok=True)
for f in sorted(glob.glob("out/*.wav")):
    o = "out/vc/" + os.path.basename(f)
    if os.path.exists(o): continue
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",f,"-ar","24000","-ac","1","out/_src.wav"],check=True)
    ta.save(o, m.generate("out/_src.wav"), m.sr)
print("vc done", flush=True)
