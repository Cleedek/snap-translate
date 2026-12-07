// Puts the voice-over on the soundtrack: music and effects (from audio.mjs) + out/vo/<lang>/<id>.wav
// at the times in timeline.js (VO) -> out/audio-<lang>.wav.
// Copied from Subtitle Overlay's promo video, with the same levels. The music doesn't duck under the voice
// (Filip, 7 Dec: it pumped); it is just set quieter overall, to BED_LUFS.
//   node mix-vo.mjs [en]
import "./timeline.js";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const T = globalThis.Timeline;
const here = path.dirname(fileURLToPath(import.meta.url));
const lang = process.argv[2] || "en";
const bed = path.join(here, "out", "audio.wav");
const BED_LUFS = -21.2; // about 5 LU under the voice; -20 was 13 % too loud for Filip (7 Dec, the "drive" music)
// How loud the music is now.
const meas = spawnSync("ffmpeg", ["-i", bed, "-af", "ebur128", "-f", "null", "-"]).stderr.toString();
const bedGain = Math.pow(10, (BED_LUFS - parseFloat(/I:\s+(-?[\d.]+) LUFS\s+Threshold[\s\S]*$/.exec(meas.slice(meas.lastIndexOf("Summary")))[1])) / 20);
const lines = T.VO.filter((v) => existsSync(path.join(here, "out", "vo", lang, v.id + ".wav")));
if (!lines.length) throw new Error("no voice lines in out/vo/" + lang);
const args = ["-y", "-loglevel", "error", "-i", bed];
let f = "";
lines.forEach((v, i) => {
  args.push("-i", path.join(here, "out", "vo", lang, v.id + ".wav"));
  // A Czech line may start at its own time (VO_CS "at").
  const own = lang.startsWith("cs") && T.VO_CS ? T.VO_CS.find((c) => c.id === v.id)?.at : undefined;
  const ms = Math.round((own ?? v.at) * 1000);
  // Trim the silence at both ends of the take and cap the pauses inside it at 0.3 s, then place it; mono voice into both channels.
  f += `[${i + 1}:a]aresample=48000,silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.3:stop_threshold=-42dB:stop_silence=0.3,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,` +
    `${v.tempo ? `atempo=${v.tempo},` : ""}pan=stereo|c0=c0|c1=c0,adelay=${ms}|${ms}[v${i}];`;
});
f += lines.map((_, i) => `[v${i}]`).join("") + `amix=inputs=${lines.length}:normalize=0,apad,atrim=0:${T.DURATION},` +
  // A little warmth and presence for the voice, and a steady level.
  `highpass=f=80,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=1.6[vo];`;
f += `[0:a]volume=${bedGain.toFixed(4)}[bed];[bed][vo]amix=inputs=2:normalize=0,alimiter=limit=0.89,apad,atrim=0:${T.DURATION}[out]`;
args.push("-filter_complex", f, "-map", "[out]", "-ar", "48000", "-c:a", "pcm_s16le", path.join(here, "out", `audio-${lang}.wav`));
execFileSync("ffmpeg", args, { stdio: "inherit" });
console.log(`audio-${lang}: ${lines.length} voice lines, music x${bedGain.toFixed(2)}`);
