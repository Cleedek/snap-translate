// Music and sound effects, synthesised from the shared timeline -> out/audio.wav.
//   node audio.mjs
// Copied from Subtitle Overlay's promo video (~/subtitle-overlay/promo-video/audio.mjs) with only its "drive" music,
// the one Filip picked for it (7 Dec), so the two videos sound like one family.
import "./timeline.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const T = globalThis.Timeline;
const here = path.dirname(fileURLToPath(import.meta.url));
const SR = 48000, N = Math.ceil(SR * T.DURATION);
const music = [new Float32Array(N), new Float32Array(N)];
const sfx = [new Float32Array(N), new Float32Array(N)];
const TAU = Math.PI * 2;

// Deterministic noise, so every render sounds the same.
let seed = 12345;
const noise = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2147483648) - 1;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Add a voice: fn(x, i) returns one sample at x seconds after the start.
function add(bus, t0, dur, fn, gain = 1, pan = 0) {
  const a = Math.round(t0 * SR), n = Math.round(dur * SR);
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const j = a + i;
    if (j < 0 || j >= N) continue;
    const v = fn(i / SR, i);
    bus[0][j] += v * gl * Math.SQRT2;
    bus[1][j] += v * gr * Math.SQRT2;
  }
}
const lp = (fc) => { const a = 1 - Math.exp(-TAU * fc / SR); let y = 0; return (x) => (y += a * (x - y)); };
const hp = (fc) => { const f = lp(fc); return (x) => x - f(x); };

// ---------- instruments ----------
const kick = (t, g = 1, big = false) => {
  let ph = 0;
  add(music, t, big ? 1.2 : 0.45, (x) => {
    const f = 45 + 110 * Math.exp(-x * (big ? 22 : 35));
    ph += TAU * f / SR;
    return Math.sin(ph) * Math.exp(-x * (big ? 3.2 : 7.5)) * (x < 0.002 ? x / 0.002 : 1);
  }, 0.65 * g);
};
const hat = (t, g = 1, pan = 0.2) => { const h = hp(7000); add(music, t, 0.06, (x) => h(noise()) * Math.exp(-x * 70), 0.32 * g, pan); };
const clap = (t) => {
  const h = hp(1200), l = lp(5000);
  add(music, t, 0.25, (x) => l(h(noise())) * (Math.exp(-x * 22) + 0.6 * Math.exp(-Math.max(0, x - 0.012) * 40) * (x > 0.012)), 0.45, -0.1);
};
function bassNote(t, m, dur) {
  const f = midi(m), l = lp(420); let ph = 0;
  add(music, t, dur, (x) => {
    ph += f / SR; const saw = 2 * (ph % 1) - 1;
    const env = Math.min(1, x / 0.005) * Math.exp(-x * 3.5) * (x > dur - 0.02 ? (dur - x) / 0.02 : 1);
    return l(saw + 0.6 * Math.sin(TAU * ph)) * env;
  }, 0.42);
}
function pad(t, notes, dur, g = 1, fadeTail = 0.4) {
  notes.forEach((m, k) => {
    [-0.08, 0.08].forEach((det, d) => {
      const f = midi(m) * Math.pow(2, det / 12), l = lp(1400); let ph = (noise() + 1) / 2;
      add(music, t, dur, (x) => {
        ph += f / SR;
        const env = Math.min(1, x / 0.35) * Math.min(1, (dur - x) / fadeTail);
        return l(2 * (ph % 1) - 1) * env;
      }, 0.05 * g, (d ? 0.45 : -0.45) * (k % 2 ? 1 : 0.6));
    });
  });
}

// ---------- sound effects ----------
const tick = (t, f = 2300, g = 1) => {
  add(sfx, t, 0.03, (x) => (Math.sin(TAU * f * x) * Math.exp(-x * 600) + 0.6 * Math.sin(TAU * 380 * x) * Math.exp(-x * 220)), 0.28 * g);
};
const pop = (t, g = 1) => add(sfx, t, 0.12, (x) => Math.sin(TAU * (500 + 900 * Math.min(1, x / 0.05)) * x) * Math.exp(-x * 38), 0.35 * g);
const blip = (t) => { add(sfx, t, 0.1, (x) => Math.sin(TAU * 880 * x) * Math.exp(-x * 40), 0.25); add(sfx, t + 0.07, 0.12, (x) => Math.sin(TAU * 1760 * x) * Math.exp(-x * 40), 0.25); };
const mouse = (t) => { const h = hp(2000); add(sfx, t, 0.02, (x) => h(noise()) * Math.exp(-x * 500) + Math.sin(TAU * 1800 * x) * Math.exp(-x * 400) * 0.5, 0.4); };
const bell = (t) => [[1318.5, 1], [2637, 0.45], [3951, 0.2], [1975.5, 0.3]].forEach(([f, a]) => add(sfx, t, 2.2, (x) => Math.sin(TAU * f * x) * Math.exp(-x * 2.4) * Math.min(1, x / 0.002), 0.16 * a, 0.1));
const riser = (t, len) => {
  const l = lp(600); let ph = 0, fcS = 0;
  add(sfx, t, len, (x) => {
    const u = x / len, fc = 400 + 6000 * u * u;
    fcS += (1 - Math.exp(-TAU * fc / SR)) * (noise() - fcS);
    ph += (200 + 900 * u * u) / SR;
    return (fcS * 0.8 + 0.25 * Math.sin(TAU * ph)) * u * u;
  }, 0.4);
};
// The AI rewrite: a quick shimmer of high notes.
const sparkle = (t) => [88, 91, 93, 95, 98, 100].forEach((m, k) =>
  add(sfx, t + k * 0.045, 0.6, (x) => Math.sin(TAU * midi(m) * x) * Math.exp(-x * 8) * Math.min(1, x / 0.003), 0.1, k % 2 ? 0.4 : -0.4));
// A rating bar landing: a low drum hit.
const thud = (t) => {
  kick(t, 1.1);
  add(sfx, t, 0.4, (x) => Math.sin(TAU * (85 + 70 * Math.exp(-x * 25)) * x) * Math.exp(-x * 8), 0.45);
};
// 8/10: a rising A minor arpeggio.
const chordUp = (t) => [69, 72, 76, 81, 84].forEach((m, k) =>
  add(sfx, t + k * 0.06, 1.1, (x) => (Math.sin(TAU * midi(m) * x) + 0.3 * Math.sin(TAU * 2 * midi(m) * x)) * Math.exp(-x * 3.2) * Math.min(1, x / 0.004), 0.11, (k - 2) * 0.2));
const impact = (t) => {
  kick(t, 1.2, true);
  const l = lp(2500);
  add(sfx, t, 1.6, (x) => l(noise()) * Math.exp(-x * 2.6), 0.32);
};

// ---------- more instruments for the other styles ----------
// Piano: a few harmonics, each fading at its own speed, a soft hammer at the start.
function piano(t, m, dur, g = 1, pan = 0) {
  const f = midi(m);
  add(music, t, dur + 0.6, (x) => {
    let v = 0;
    for (let h = 1; h <= 6; h++) v += Math.sin(TAU * f * h * x * (1 + 0.0004 * h * h)) * Math.exp(-x * (1.2 + h * 0.9)) / Math.pow(h, 1.4);
    const rel = x > dur ? Math.exp(-(x - dur) * 9) : 1;
    return v * Math.min(1, x / 0.004) * rel;
  }, 0.09 * g, pan);
}
// Electric piano: a bell-like FM tone that softens as it rings.
function epiano(t, m, dur, g = 1, pan = 0) {
  const f = midi(m);
  add(music, t, dur + 0.4, (x) => {
    const idx = 1.6 * Math.exp(-x * 5);
    const rel = x > dur ? Math.exp(-(x - dur) * 10) : 1;
    return Math.sin(TAU * f * x + idx * Math.sin(TAU * f * x)) * Math.exp(-x * 1.4) * Math.min(1, x / 0.003) * rel;
  }, 0.08 * g, pan);
}
// Marimba: a wooden hit, the fourth harmonic gone almost at once.
function marimba(t, m, g = 1, pan = 0) {
  const f = midi(m);
  add(music, t, 0.7, (x) => (Math.sin(TAU * f * x) + 0.35 * Math.sin(TAU * 4 * f * x) * Math.exp(-x * 40)) * Math.exp(-x * 7) * Math.min(1, x / 0.002), 0.16 * g, pan);
}
// A plucked string (Karplus-Strong).
function pluck(t, m, g = 1, pan = 0, damp = 0.996) {
  const p = Math.round(SR / midi(m)), buf = Float32Array.from({ length: p }, () => noise());
  let k = 0;
  add(music, t, 1.6, () => { const a = buf[k % p], b = buf[(k + 1) % p]; buf[k % p] = damp * 0.5 * (a + b); k++; return a; }, 0.12 * g, pan);
}
// A short, filtered saw note for the arpeggio.
function sawNote(t, m, dur, g = 1, pan = 0, fc = 1800) {
  const f = midi(m), l = lp(fc); let ph = 0;
  add(music, t, dur, (x) => { ph += f / SR; return l(2 * (ph % 1) - 1) * Math.exp(-x * 6) * Math.min(1, x / 0.003) * Math.min(1, (dur - x) / 0.01); }, 0.1 * g, pan);
}
const subNote = (t, m, dur, g = 1) => add(music, t, dur, (x) => Math.sin(TAU * midi(m) * x) * Math.min(1, x / 0.01) * Math.min(1, (dur - x) / 0.05), 0.32 * g);
const shaker = (t, g = 1) => { const h = hp(5000); add(music, t, 0.08, (x) => h(noise()) * Math.sin(Math.PI * Math.min(1, x / 0.08)), 0.14 * g, 0.3); };
const snare = (t, g = 1) => { const h = hp(900), l = lp(6000); add(music, t, 0.22, (x) => (l(h(noise())) * Math.exp(-x * 18) + 0.4 * Math.sin(TAU * 190 * x) * Math.exp(-x * 30)), 0.32 * g, -0.05); };

// ---------- music: 120 BPM, one chord per bar (2 s), in the chosen style ----------
const B = T.BEAT, END = T.K.free; // the music stops on the "100% free" impact
const stopped = () => false; // no pause in this one
const BARS = Math.ceil(END / 2);
// Each style: its chords ([bass root, chord notes], one per bar), the last bar before the end, the end chord,
// and what plays in a bar (t0 = bar start, root, notes, bar number, last bar).
const MUSIC = {
  // 5. Driving synthwave: A minor, F, C, G with a sixteenth-note saw bass, four on the floor, claps, open hats.
  drive: {
    chords: [[45, [57, 60, 64, 69]], [41, [57, 60, 65, 69]], [48, [55, 60, 64, 67]], [43, [55, 59, 62, 67]]],
    end: [36, [48, 55, 60, 64, 67, 71]],
    bar(t0, root, notes, bar, last) {
      pad(t0, notes, last ? END - t0 + 0.05 : 2.05, bar < 4 ? 0.7 : 0.9);
      for (let x = 0; x < 16; x++) {
        const t = t0 + x * B / 4; if (stopped(t) || t >= END || t < 0.25) continue;
        sawNote(t, root - 12 + (x % 4 === 2 ? 12 : 0), B / 4 - 0.01, x % 4 === 0 ? 1.2 : 0.8, 0, 600 + 1400 * Math.min(1, t / 20));
        if (t >= 10.5 && x % 2 === 1) sawNote(t, notes[(x >> 1) % 4] + 12, B / 4, 0.45, x % 4 === 1 ? -0.4 : 0.4, 3000);
      }
      for (let b = 0; b < 4; b++) {
        const t = t0 + b * B; if (stopped(t) || t >= END) continue;
        if (t >= 0.25) kick(t, 1.05);
        if (t >= 6.5 && b % 2 === 1) clap(t);
        if (t >= 6.5) hat(t + B / 2, 1.1, 0.25);
        if (t >= 15) { hat(t + B / 4, 0.5, -0.25); hat(t + 3 * B / 4, 0.5, -0.25); }
      }
    },
    endBar(t) { pad(t, this.end[1], T.DURATION - t, 1.4, 3.0); bassNote(t, this.end[0], 2.5); },
  },
};
const M = MUSIC.drive;
for (let bar = 0; bar < BARS; bar++) {
  const last = bar === BARS - 1;
  // The last bar before the end is the chord that leads home, so the end chord resolves.
  const [root, notes] = last ? M.chords[3] : M.chords[bar % 4];
  M.bar(bar * 2, root, notes, bar, last);
}
M.endBar(END);

// ---------- effects from the timeline ----------
for (const ev of T.events()) {
  switch (ev.kind) {
    case "click": tick(ev.t, 1400, 1.6); break;
    case "blip": blip(ev.t); break;
    case "mouse": mouse(ev.t); break;
    case "pop": pop(ev.t); break;
    case "tick": tick(ev.t, 2100 + (ev.row % 2) * 250, 0.8); break;
    case "tickHi": tick(ev.t, 2900, 0.8); break;
    case "land": tick(ev.t, 1700, 2.2); add(sfx, ev.t, 0.2, (x) => Math.sin(TAU * 110 * x) * Math.exp(-x * 18), 0.5); break;
    case "landHi": tick(ev.t, 2400, 2.0); add(sfx, ev.t, 0.2, (x) => Math.sin(TAU * 165 * x) * Math.exp(-x * 18), 0.4); break;
    case "style": tick(ev.t, 1600, 1.1); break;
    case "riser": riser(ev.t, ev.len); break;
    case "impact": impact(ev.t); break;
    case "bell": bell(ev.t); break;
    case "sparkle": sparkle(ev.t); break;
    case "thud": thud(ev.t); break;
    case "chordUp": chordUp(ev.t); break;
    // A soft bell-like note (one per poster in shot 8), as in Edge Trim's video.
    case "tone": add(sfx, ev.t, 0.7, (x) => (Math.sin(TAU * midi(ev.note) * x) + 0.25 * Math.sin(TAU * 2 * midi(ev.note) * x)) * Math.exp(-x * 6) * Math.min(1, x / 0.003), 0.14, 0.15); break;
  }
}

// ---------- mix, soft limit, write 16-bit WAV ----------
const out = Buffer.alloc(44 + N * 4);
let peak = 0;
const mix = [new Float32Array(N), new Float32Array(N)];
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) {
  const x = i / SR, fade = Math.min(1, x / 0.02) * Math.min(1, (T.DURATION - x) / 0.35);
  mix[c][i] = Math.tanh((music[c][i] * 0.75 + sfx[c][i] * 0.9) * 1.1) * fade;
  peak = Math.max(peak, Math.abs(mix[c][i]));
}
const norm = 0.89 / peak; // about -1 dBFS
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVE", 8);
out.write("fmt ", 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write("data", 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[c][i] * norm)) * 32767), 44 + (i * 2 + c) * 2);
mkdirSync(path.join(here, "out"), { recursive: true });
const file = path.join(here, "out", "audio.wav");
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, out);
console.log(path.basename(file), "written, events:", T.events().length, "peak before normalising:", peak.toFixed(2));
