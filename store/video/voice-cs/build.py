# Builds the Czech voice-over from the chosen takes: drops a lone click before the speech, trims, joins v02 from two
# takes ("Jde to rychleji." + "Teď stačí…") and writes store/video/out/vo/cs/<id>.wav. Run in the working folder (README).
import os, numpy as np, librosa, soundfile as sf
V = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "out", "vo", "cs")
SR = 24000
def load(p): return librosa.load(p, sr=SR)[0]
def declick(y):
    iv = librosa.effects.split(y, top_db=40, frame_length=512, hop_length=128)
    if len(iv) > 1 and (iv[0][1] - iv[0][0]) / SR < 0.12 and (iv[1][0] - iv[0][1]) / SR >= 0.1:
        return y[iv[1][0] - int(0.02 * SR):]
    return y
def trim(y): return librosa.effects.trim(y, top_db=40)[0]
def clean(p): return trim(declick(load(p)))
def join(a, b, gap=0.15): return np.concatenate([a, np.zeros(int(gap * SR)), b])
# Chosen 8 Dec, checked with score.py (Whisper hears the right words; "skopírovat" = "zkopírovat" by ear).
PICK = {
    # 8 Dec, Filip: the opening no longer reads the five steps; "Jde to rychleji." as the screen says it, then line 2.
    "v01": "r4/vc/zenisek-t6-v01n_s2.wav",
    "v02": ("r4/vc/zenisek-t6-v02f_s4.wav", "r4/vc/zenisek-t6-v02t_s2.wav"),
    "v03": "r2/vc/zenisek-t3-v03b_s4.wav",
    "v04": "r2/vc/zenisek-t3-v04b_s4.wav",
    "v05": "r3/vc/zenisek-t3-v05b_s4.wav",
    "v06": "out/vc/zenisek-t3-v06a_s4.wav",
    "v07": "r2/vc/zenisek-t3-v07c_s1.wav",
    "v08": "out/vc/zenisek-t3-v08a_s1.wav",
    "v09": "out/vc/zenisek-t3-v09a_s1.wav",
}
os.makedirs(V, exist_ok=True)
for id, src in PICK.items():
    y = join(clean(src[0]), clean(src[1])) if isinstance(src, tuple) else clean(src)
    sf.write(f"{V}/{id}.wav", np.concatenate([np.zeros(int(0.05 * SR)), y, np.zeros(int(0.1 * SR))]), SR)
    print(id, f"{len(y) / SR:.2f}s")
