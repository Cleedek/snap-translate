// One timeline for picture and sound: the scene (store/src/video.html), the music (audio.mjs), the voice (voice.py,
// mix-vo.mjs) all read it, so every click, tick and word lands on the frame it belongs to.
// The scenario is in SCENARE.md (A with the middle of B and a bit of C): the old way in five steps, then right-click,
// the same look, drag, list, the whole page, the translators, 42 languages and the end card.
// Each shot is a whole number of beats (120 BPM), so every cut lands on the music. Moments are set from the start of
// their shot (at), so a shot can grow without moving the others' moments inside them.
(function (root) {
  const FPS = 60, BPM = 120, BEAT = 60 / BPM;

  //            1 old way, 2 right-click, 3 same look, 4 drag, 5 list, 6 page, 7 translators, 8 languages, 9 end
  const LEN = [5.5, 6, 4, 5, 4, 6, 4, 4.5, 5];
  const SHOT = LEN.slice(0, -1).reduce((s, len) => [...s, s[s.length - 1] + len], [0]);
  const DURATION = SHOT[SHOT.length - 1] + LEN[LEN.length - 1];
  const span = (n) => [SHOT[n - 1], n < SHOT.length ? SHOT[n] : DURATION];
  const at = (n, dt) => SHOT[n - 1] + dt;

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, u) => a + (b - a) * u;
  const easeOut = (u) => 1 - Math.pow(1 - u, 3);
  const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  // From 0 to 1, at rest dur seconds after a, never going past 1 (no pixel stepping back, as in Edge Trim's video).
  const arrive = (t, a, dur = 0.5) => 1 - Math.pow(1 - seg(t, a, a + dur), 4);
  // From 0 to 1 with one visible overshoot, for the moments meant to bounce.
  const bounce = (t, a, dur = 0.45, over = 1.7) => { const u = seg(t, a, a + dur) - 1; return 1 + (over + 1) * u * u * u + over * u * u; };

  // ---- the moments (s) ----
  const K = {
    // 1: five steps of the old way pop up in the pause after "Here's how you've been doing it" (8 Dec: the voice no
    // longer reads them, the screen does), struck through, then "There's a faster way" as the voice says it (v02).
    steps: [0.2, 1.24, 2.18, 3.1, 3.74].map((d) => at(1, d)), strike: at(1, 4.26), faster: at(1, 4.75),
    // 2: the pointer comes to the poster, right-click, down to Translate picture, the text is read, then rewritten.
    point: [at(2, 0.2), at(2, 0.85)], rclick: at(2, 0.95), hover: at(2, 1.3), pick: at(2, 1.7),
    scan: [at(2, 1.8), at(2, 2.45)], wipe: [at(2, 2.35), at(2, 3.0)], card: at(2, 3.1),
    // 3: closer, then a before and after divider: in from the left, to the middle, a look further, back.
    zoom: [at(3, 0), at(3, 0.7)], divider: [[at(3, 0.75), 0.5], [at(3, 1.6), 0.5], [at(3, 2.3), 0.82], [at(3, 3.0), 0.5]],
    // 4: the shortcut, the page dims, a drag over the menu, then it's rewritten in place.
    keys: [0.35, 0.5, 0.65].map((d) => at(4, d)), dim: at(4, 0.85), toStart: [at(4, 0.85), at(4, 1.35)],
    drag: [at(4, 1.45), at(4, 2.35)], release: at(4, 2.4), wipe2: [at(4, 2.5), at(4, 3.1)], card2: at(4, 3.2),
    // 5: List in the card, then one line clicked and copied.
    toList: [at(5, 0.1), at(5, 0.6)], list: at(5, 0.7), toRow: [at(5, 1.2), at(5, 1.75)], copy: at(5, 1.85),
    // 6: the toolbar icon, Translate this page, the page rewritten from the top down, the bar.
    toIcon: [at(6, 0.1), at(6, 0.45)], icon: at(6, 0.5), toPage: [at(6, 0.65), at(6, 1.2)], page: at(6, 1.3),
    sweep: [at(6, 1.6), at(6, 3.0)], bar: at(6, 3.1),
    // 7: Quick, then Gemini, Claude and Local (a model on your own computer, connected).
    providers: [[1, at(7, 0.8)], [2, at(7, 1.5)], [3, at(7, 2.2)]],
    // 8: eight posters, each in another language, one on each eighth note.
    posters: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(8, 0.3 + i * 0.25)),
    // 9: the icon, the name as the voice says it, a huge "100% free" on the impact, on the word "free" (v09, take 3).
    logo: at(9, 0.0), title: at(9, 0.1), free: at(9, 1.6), open: at(9, 1.95), button: at(9, 2.4), store: at(9, 2.6),
  };
  // Where the mouse button goes down.
  const CLICKS = [K.rclick, K.pick, K.release, K.list, K.copy, K.icon, K.page, ...K.providers.map((p) => p[1])];
  // The drag: the button is down from its start to the release.
  const DRAG = [K.drag[0], K.release];

  // The storyboard's still of each shot.
  const STILLS = [5.0, 4.5, 2.4, 4.0, 3.0, 5.0, 3.0, 4.2, 4.0].map((d, i) => at(i + 1, d));

  // ---- the voice-over (English; voice.py reads this list, mix-vo.mjs places each line at "at") ----
  // room: seconds until the next line or the shot's end, the most a take may last. Plain JSON, so voice.py can read it.
  // The name is spelled "SnapTranslate" on purpose: written as two words, Subtitle Overlay's voice paused between them.
  const VO = [{"id":"v01","at":0.2,"room":4.4,"say":"Here's how you've been doing it."},
{"id":"v02","at":4.75,"room":6.6,"say":"There's a faster way. Now just right-click, and the picture speaks your language."},
{"id":"v03","at":11.9,"room":3.5,"say":"Same look. As if it was made in English."},
{"id":"v04","at":15.65,"room":4.7,"say":"Or drag over any part of the page. Video frames too."},
{"id":"v05","at":20.65,"room":3.75,"say":"Want the text? Every line is ready to copy."},
{"id":"v06","at":24.65,"room":5.7,"say":"Translate the whole page in one click. The layout stays."},
{"id":"v07","at":30.7,"room":3.7,"say":"Free to start. Smarter with AI."},
{"id":"v08","at":34.75,"room":4.0,"say":"In forty-two languages."},
{"id":"v09","at":39.08,"room":4.4,"say":"SnapTranslate. Free, and open source."}];

  // The Czech voice-over (8 Dec): the same narrator, at the VO times unless "at" gives a Czech one. Chatterbox can't
  // speak Czech, so Pocket TTS Czech reads "speak" (English names spelled as they sound, "AI" as "ej áj"; "+" marks two
  // takes joined) and Chatterbox's voice conversion turns it into the narrator: see voice-cs/README.md (Edge Trim's recipe).
  // "say" is what is meant, for checking. v09 starts later, so "Stoprocentně" lands on the "100% zdarma" impact.
  const VO_CS = [{"id":"v01","say":"Doteď to nejspíš vypadalo takhle.","speak":"Doteď to nejspíš vypadalo takhle."},
{"id":"v02","say":"Jde to rychleji. Teď stačí kliknout pravým a obrázek mluví tvým jazykem.","speak":"Jde to rychleji. + Teď stačí kliknout pravým, a obrázek mluví tvým jazykem."},
{"id":"v03","say":"Vypadá stejně. Jako by vznikl v češtině.","speak":"Vypadá stejně. Jako by vznikl v češtině."},
{"id":"v04","say":"Nebo táhni přes libovolnou část stránky. I přes video.","speak":"Nebo táhni přes libovolnou část stránky. I přes video."},
{"id":"v05","say":"A každý řádek jde hned zkopírovat.","speak":"A každý řádek jde hned zkopírovat."},
{"id":"v06","say":"Přelož celou stránku jedním kliknutím. Rozvržení zůstane.","speak":"Přelož celou stránku jedním kliknutím. Rozvržení zůstane."},
{"id":"v07","say":"Zdarma na začátek. Lepší s AI.","speak":"Zdarma na začátek. Lepší s ej áj."},
{"id":"v08","say":"Ve dvaačtyřiceti jazycích.","speak":"Ve dvaačtyřiceti jazycích."},
{"id":"v09","at":39.32,"say":"Snap Translate. Stoprocentně zdarma a open source.","speak":"Snep Trensléjt. Stoprocentně zdarma, a oupn sórs."}];

  // ---- sound events (s), shared with audio.mjs ----
  // No whooshes between the shots: the cuts land on the music (Filip, 3 Nov, for Edge Trim).
  function events() {
    const ev = [];
    const add = (t, kind, more) => ev.push({ t, kind, ...more });
    K.steps.forEach((t, i) => add(t, 'tick', { row: i }));
    add(K.strike, 'style');
    add(K.rclick, 'mouse'); add(K.rclick + 0.02, 'pop'); add(K.hover, 'tick', { row: 0 });
    add(K.pick, 'mouse'); add(K.wipe[0], 'sparkle'); add(K.card, 'pop');
    add(K.divider[0][0], 'style'); add(K.divider[2][0], 'tick', { row: 1 });
    K.keys.forEach((t) => add(t, 'tickHi'));
    add(K.dim, 'pop'); add(K.drag[0], 'mouse'); add(K.release, 'mouse'); add(K.wipe2[0], 'sparkle'); add(K.card2, 'pop');
    add(K.list, 'mouse'); add(K.list + 0.02, 'style'); add(K.copy, 'mouse'); add(K.copy + 0.05, 'blip');
    add(K.icon, 'mouse'); add(K.icon + 0.02, 'pop'); add(K.page, 'mouse'); add(K.sweep[0], 'sparkle'); add(K.bar, 'blip');
    for (const [i, t] of K.providers) { add(t, 'mouse'); add(t + 0.02, i < 3 ? 'tick' : 'tickHi', { row: i }); }
    // A rising run, one note for each poster (A minor pentatonic, the song's key).
    K.posters.forEach((t, i) => add(t, 'tone', { note: [69, 72, 74, 76, 79, 81, 84, 86][i] }));
    add(K.free - 2.0, 'riser', { len: 2.0 });
    add(K.logo, 'pop'); add(K.free, 'impact'); add(K.button, 'pop'); add(K.button, 'bell');
    return ev.sort((a, b) => a.t - b.t);
  }

  root.Timeline = { FPS, DURATION, BPM, BEAT, LEN, SHOT, span, at, K, CLICKS, DRAG, STILLS, VO, VO_CS, events, clamp, seg, lerp, easeOut, easeInOut, arrive, bounce };
})(typeof window !== 'undefined' ? window : globalThis);
