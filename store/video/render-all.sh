#!/bin/sh
# Renders the promo video and adds the soundtrack -> store/video/out/snap-translate-promo-<lang>-1080p.mp4
#   ./store/video/render-all.sh          English (with the voice-over)
#   ./store/video/render-all.sh en cs    English and Czech (Czech has no voice: Chatterbox can't speak Czech)
# The voice: ~/subtitle-overlay/promo-video/.venv-voice/bin/python store/video/voice.py (once, or after a line changes).
set -e
cd "$(dirname "$0")"
node audio.mjs
for L in ${*:-en}; do
  node render.mjs --lang $L
  if [ $L = en ]; then node mix-vo.mjs en; A=out/audio-en.wav; else A=out/audio.wav; fi
  ffmpeg -y -loglevel error -i out/video-$L.mp4 -i $A -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/snap-translate-promo-$L-1080p.mp4
done
echo done
