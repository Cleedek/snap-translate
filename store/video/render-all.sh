#!/bin/sh
# Renders the promo video and adds the soundtrack -> store/video/out/snap-translate-promo-<lang>-1080p.mp4
#   ./store/video/render-all.sh          English (with the voice-over)
#   ./store/video/render-all.sh en cs    English and Czech, each with its voice-over
# The voice (once, or after a line changes), with ~/subtitle-overlay/promo-video/.venv-voice/bin/python:
# store/video/voice.py for English, store/video/voice-cs/ (its README) for Czech. A language without one gets the music alone.
set -e
cd "$(dirname "$0")"
node audio.mjs
for L in ${*:-en}; do
  node render.mjs --lang $L
  if [ -f out/vo/$L/v01.wav ]; then node mix-vo.mjs $L; A=out/audio-$L.wav; else A=out/audio.wav; fi
  ffmpeg -y -loglevel error -i out/video-$L.mp4 -i $A -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/snap-translate-promo-$L-1080p.mp4
done
echo done
