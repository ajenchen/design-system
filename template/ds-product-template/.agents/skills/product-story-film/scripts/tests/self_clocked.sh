#!/usr/bin/env bash
# Real-capture check that capture.cjs keeps everything the product animates by itself on virtual time
# (references/capture.md section 4). It serves self_clocked/index.html (caret, CSS and SMIL spinners, a rAF-driven
# marker, a smooth-scrolling list, a looping video, an iframe and a closed shadow root) and captures it twice:
#   fixed    capture.cjs as shipped            -> every one of them keeps its own clock
#   control  SELF_CLOCK_FIX=0 (the old capture) -> caret, video, rAF, iframe and smooth scroll visibly off
# plus self_clocked/limits.html (animated GIF, indeterminate <progress>) -> reported as SELF-CLOCKED, seen by
# filmcheck cadence. self_clocked/check_self_clocked.py measures all of it from the frames.
#
# Needs: node with `playwright` resolvable from scripts/ (the repo's node_modules) and its Chromium
# (`npx playwright install chromium`), python3 with numpy and Pillow, ffmpeg with libvpx for the video part.
# usage: bash scripts/tests/self_clocked.sh <out dir>        (PROBE=1: quick 1x run; the control is then only reported)
# exit: 0 all ok, 1 a check failed, 3 something could not run (printed as NOT RUN)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPTS="$(cd "$HERE/.." && pwd)"
OUT="$(mkdir -p "$1" && cd "$1" && pwd)"
PORT="${PORT:-5199}"
python3 -c 'import numpy, PIL' 2>/dev/null || { echo "needs python3 with numpy and Pillow"; exit 3; }

PAGE="$OUT/page"
mkdir -p "$PAGE"
cp "$HERE/self_clocked/index.html" "$HERE/self_clocked/frame.html" "$HERE/self_clocked/limits.html" "$PAGE/"
python3 -I "$HERE/self_clocked/make_assets.py" "$PAGE"

python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$PAGE" > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null || true' EXIT
for _ in $(seq 1 50); do
  node -e "fetch('http://127.0.0.1:$PORT/index.html').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" && break
  sleep 0.2
done
export BASE_URL="http://127.0.0.1:$PORT/"

echo "== capture: fixed"
node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_self_clocked.cjs" "$OUT/fixed" 2>&1 | tee "$OUT/fixed.log"
echo "== capture: control (SELF_CLOCK_FIX=0)"
SELF_CLOCK_FIX=0 node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_self_clocked.cjs" "$OUT/control" 2>&1 | tee "$OUT/control.log"
echo "== capture: limits"
node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_limits.cjs" "$OUT/limits" 2>&1 | tee "$OUT/limits.log"
echo "== capture: limits, control (SELF_CLOCK_FIX=0: no page scan for data: / blob: images)"
SELF_CLOCK_FIX=0 node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_limits.cjs" "$OUT/limits-control" 2>&1 | tee "$OUT/limits-control.log"

echo "== check"
python3 -I "$HERE/self_clocked/check_self_clocked.py" "$OUT"
