# Pocket TTS Czech reads every line (Edge Trim's recipe): zenisek's voice, temperature 0.3 and 0.6, seeds 1-4.
import json, torch, scipy.io.wavfile
from pocket_tts import TTSModel
from huggingface_hub import hf_hub_download
REV = "7c1fbd0acba765617749dd17f3dbddc2be791cc7"
voice = hf_hub_download("vvolhejn/pocket-tts-czech", "voices/cs_m_zenisek.wav", revision=REV)
L = json.load(open("lines.json"))
for temp in (0.3, 0.6):
    m = TTSModel.load_model(config=f"hf://vvolhejn/pocket-tts-czech/czech.yaml@{REV}", temp=temp)
    st = m.get_state_for_audio_prompt(voice)
    for l in L:
        for s in (1, 2, 3, 4):
            torch.manual_seed(s); a = m.generate_audio(st, l["speak"], max_tokens=200)
            scipy.io.wavfile.write(f"out/zenisek-t{int(temp*10)}-{l['id']}{l['var']}_s{s}.wav", m.sample_rate, a.numpy())
    print("done", temp, flush=True)
