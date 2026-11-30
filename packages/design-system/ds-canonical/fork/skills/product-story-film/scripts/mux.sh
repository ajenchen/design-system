#!/usr/bin/env bash
# Picture + mix (+ a switchable subtitle track) -> delivery MP4.
# usage: mux.sh <render_dir> <audio.wav> <out.mp4> [subs.srt] [language, default chi]
# The subtitle track is added in a second pass without -shortest: with -shortest, a subtitle stream that ends
# before the picture cuts the whole film short.
set -euo pipefail
R="$1"; A="$2"; O="$3"; S="${4:-}"; L="${5:-chi}"
AV="$O"; [ -n "$S" ] && AV="${O%.mp4}.av.mp4"
ffmpeg -loglevel error -y -f concat -safe 0 -i "$R/list.txt" -i "$A" \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 17 -x264-params aq-mode=3 -pix_fmt yuv420p \
  -r 60 -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest "$AV"
if [ -n "$S" ]; then
  ffmpeg -loglevel error -y -i "$AV" -i "$S" -map 0:v -map 0:a -map 1:s -c:v copy -c:a copy -c:s mov_text \
    -metadata:s:s:0 language="$L" -disposition:s:0 0 -movflags +faststart "$O"
  rm -f "$AV"
fi
ffprobe -v error -show_entries format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate -of compact "$O"
