# Czech voice-over (8 Dec 2026)

The same narrator as the English video, speaking Czech, made the way Edge Trim's was (~/edge-trim/store/video/voice-cs).
Chatterbox (the English voice) can't speak Czech, so:

1. **Takes** (`takes.py`): [Pocket TTS Czech](https://huggingface.co/vvolhejn/pocket-tts-czech) (CC-BY 4.0) reads each
   line with its Czech sample voice `voices/cs_m_zenisek.wav`, at temperature 0.3 and 0.6, seeds 1 to 4.
2. **Narrator** (`narrator.py`): Chatterbox's voice conversion turns every take into the narrator (`am_michael.wav`).
3. **Score** (`score.py`): Whisper large-v3-turbo (Czech) checks each take: length after trimming, wrong words,
   the longest pause, the pitch at the end, and when each word starts.
4. **Build** (`build.py`): the chosen takes, cleaned and trimmed, v02 joined from two takes -> `out/vo/cs/<id>.wav`.

Then `./render-all.sh cs` (it mixes the voice with `node mix-vo.mjs cs` at the VO times, or VO_CS "at" in timeline.js).

All the wordings tried are in `lines-all.json` (round 1: `var` a; round 2: b, c, t, u, r, s; round 3: v05 b, c, d;
round 4, the new opening: v01 n, v02 f, g, h, t, seeds 1 to 6).
The scripts ran in a scratch folder with two Python setups: Pocket TTS in its own venv (`uv pip install pocket-tts scipy`),
the rest in `~/subtitle-overlay/promo-video/.venv-voice`. Round 2 and 3 used the same scripts with `lines2.json`/`r2/`
and `lines3.json`/`r3/`. The takes themselves are not kept; the models download again on first run.

What didn't work, so the next video can skip it:
- Very short lines ("Chceš text?", "Pokaždé.", "A co text?") lose their first sound or come out garbled. A question
  needs a longer sentence (Edge Trim's "Moc prázdného místa kolem obrázku?" worked).
- The last words of a long list ("…Vrátit se. Pokaždé znovu.") get dropped: make the end a take of its own and join.
- "Stejný vzhled" came out as "Zděný"; "jakoukoli" and "chytřejší" were mumbled. Replaced with "Vypadá stejně",
  "libovolnou" and "Lepší s AI".

Opening (8 Dec, Filip): the voice no longer reads the five steps, the screen shows them. "Doteď to nejspíš vypadalo
takhle." then a pause while the steps pop up and are struck through, then "Jde to rychleji." as the same words appear
on screen (4.75 s), straight into "Teď stačí kliknout pravým…" (v02, two takes joined).
Timing: v09 starts at 39.32 s so "Stoprocentně" lands on the "100% zdarma" impact (40.6 s).
