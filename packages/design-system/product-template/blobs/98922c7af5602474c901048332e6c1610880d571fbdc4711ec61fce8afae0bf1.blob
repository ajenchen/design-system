#!/usr/bin/env bash
# Render one time window of the film (full quality, no audio) to look at or to check, instead of the whole film.
# usage: clip.sh <from_seconds> <to_seconds> <out.mp4> [workers|auto]      (engine running; PORT selects it)
# Typical: after a fix, clip the changed window +-1 s, run motioncheck / filmcheck events on it and look at a 10 fps
# strip; render the whole film once, when the round of fixes is done.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
FROM="$1"; TO="$2"; OUT="$3"; W="${4:-auto}"
A=$(python3 -c "print(round(float('$FROM') * 60))"); B=$(python3 -c "print(round(float('$TO') * 60))")
TMP="$(mktemp -d "${OUT%.mp4}.parts.XXXX")"
node "$HERE/render.cjs" "$TMP" "$W" "$A" "$B"
ffmpeg -loglevel error -y -f concat -safe 0 -i "$TMP/list.txt" -c copy "$OUT"
rm -rf "$TMP"
echo "$OUT: $(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$OUT") frames"
