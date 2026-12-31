#!/usr/bin/env bash
# Golden test for engine refactors: render the same timestamps and the cue list with two engine folders that read
# the same takes, then require identical stills (pixel for pixel: any pixel that differs makes the still changed;
# filmcheck regress still writes its diff images and report for a person to look at) and identical cues.
#
# Then every other story of the new engine (src/story/*.story.ts besides example: the 9:16 example-vertical, a film's
# own story) renders stills at STORY_TIMES with no page error, each PNG exactly that story's output size.
#
# usage: golden_engine.sh <old_workdir> <new_workdir> [seconds ...]
#   each workdir has video/ (engine, deps installed) and cap/out/ (real or synthetic takes: make_synthetic_takes.py;
#   golden_prepare.sh builds both)
#   GOLDEN_ACCEPT=<file>: stills an intended picture change may alter, one per line "<still name> <why>"; every other
#   still must be identical
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TOOLS="$(cd "$HERE/.." && pwd)"
# the physical path, the one golden_prepare.sh wrote into vite.config (macOS /tmp and /var are links into /private)
OLD="$(cd "$1" && pwd -P)"; NEW="$(cd "$2" && pwd -P)"; shift 2
TIMES=("$@")
[ ${#TIMES[@]} -gt 0 ] || TIMES=(0.5 1.5 3 4.6 6.5 9 12 15 18 21 24 26 27.5 28.5 30.5 32 34 36 36.95 38 40 42 44 46 48 50 52 54 56 58 59.5)

# each engine gets its own port, so a server left over from the other run can never answer for this one
wait_up() { node -e "const t=Date.now();(async function w(){try{const r=await fetch('http://localhost:'+process.argv[1]+'/src/main.tsx');process.exit(r.ok?0:1)}catch(e){if(Date.now()-t>90000)process.exit(1);setTimeout(w,300)}})()" "$1"; }

PID=
serve() { # <workdir> <port>
  (cd "$1/video" && exec node node_modules/vite/bin/vite.js --port "$2" --strictPort >"$1/vite.log" 2>&1) &
  PID=$!
  wait_up "$2" || { echo "engine did not start:"; cat "$1/vite.log"; kill $PID 2>/dev/null; exit 1; }
  # make sure the server on this port is this engine
  node -e "fetch('http://localhost:$2/@fs$1/video/src/main.tsx').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" \
    || { echo "port $2 is not serving $1"; kill $PID; exit 1; }
}
unserve() { [ -n "$PID" ] || return 0; kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; PID=; }
# a step that fails (e.g. Chromium does not start) must not leave the engine server holding its port
trap unserve EXIT

render() { # <workdir> <label> <port>
  local wd="$1" out="$1/golden-$2" port="$3"
  mkdir -p "$out"
  serve "$wd" "$port"
  PORT=$port node "$TOOLS/stills.cjs" "$out" "${TIMES[@]}" | tee "$out/stills.log"
  PORT=$port node "$TOOLS/cues.cjs" "$out/cues.json" | tee -a "$out/stills.log"
  if [ "$2" = new ]; then PORT=$port node "$TOOLS/lint.cjs" | tee "$out/lint.txt" || true; fi
  unserve
}

render "$OLD" old 5191
render "$NEW" new 5192
python3 -I "$TOOLS/filmcheck.py" regress "$OLD/golden-old" "$NEW/golden-new" --out "$NEW/golden-diff" | tee "$NEW/golden-report.txt" || true
if cmp -s "$OLD/golden-old/cues.json" "$NEW/golden-new/cues.json"; then echo "cues: identical"; else echo "cues: DIFFERENT"; exit 1; fi
if grep -q 'ERRORS' "$NEW/golden-new/stills.log"; then echo "page errors in the new engine"; exit 1; fi
n_stills=$(grep -cE '^[[:space:]]+[^[:space:]]+\.(png|jpg): ' "$NEW/golden-report.txt" || true)
[ "$n_stills" -eq "${#TIMES[@]}" ] || { echo "GOLDEN: compared $n_stills stills, expected ${#TIMES[@]} (a still is missing)"; exit 1; }
# pixel for pixel: every still whose pixels are not all the same (regress above only flags a 60 px cell whose mean
# difference is over 2.0, so a 1 px shift of a thin line can pass it)
python3 -I - "$OLD/golden-old" "$NEW/golden-new" > "$NEW/golden-exact.txt" <<'PY'
import glob, os, sys
import numpy as np
from PIL import Image
a, b = sys.argv[1:3]
for p in sorted(glob.glob(os.path.join(a, '*.png'))):
    n = os.path.basename(p)
    q = os.path.join(b, n)
    if not os.path.exists(q):
        print(n, 'missing in the new engine'); continue
    x = np.asarray(Image.open(p).convert('RGBA'), np.int16); y = np.asarray(Image.open(q).convert('RGBA'), np.int16)
    if x.shape != y.shape:
        print(n, f'size {x.shape[1]}x{x.shape[0]} -> {y.shape[1]}x{y.shape[0]}'); continue
    d = np.abs(x - y).max(axis=2)
    if d.any():
        print(n, f'{int((d > 0).sum())} px differ, at most {int(d.max())} levels')
PY
cat "$NEW/golden-exact.txt"
changed=$( { grep -E '^[[:space:]]+[^[:space:]]+\.(png|jpg): (changed|size)' "$NEW/golden-report.txt" | sed -E 's/^[[:space:]]+([^:]+):.*/\1/'; cut -d' ' -f1 "$NEW/golden-exact.txt"; } | sort -u || true)
bad=0
for nm in $changed; do
  why=""
  if [ -n "${GOLDEN_ACCEPT:-}" ]; then why=$(awk -v n="$nm" '$1 == n { $1 = ""; sub(/^ /, ""); print; exit }' "$GOLDEN_ACCEPT"); fi
  if [ -n "$why" ]; then echo "accepted: $nm ($why)"; else echo "CHANGED: $nm"; bad=1; fi
done
[ "$bad" = 0 ] || { echo "GOLDEN: stills differ (see $NEW/golden-diff)"; exit 1; }
echo "GOLDEN: identical pixel for pixel${changed:+ apart from the accepted stills}"

# the new engine's other stories: each at its own output size, no page error
STORY_TIMES=(${STORY_TIMES:-1 3.5 5.5 9.5})
for f in "$NEW"/video/src/story/*.story.ts; do
  s="$(basename "$f" .story.ts)"
  [ "$s" != example ] || continue
  out="$NEW/golden-story-$s"
  mkdir -p "$out"
  serve "$NEW" 5193
  STORY="$s" PORT=5193 node "$TOOLS/stills.cjs" "$out" "${STORY_TIMES[@]}" | tee "$out/stills.log"
  unserve
  if grep -q 'ERRORS' "$out/stills.log"; then echo "story $s: page errors"; exit 1; fi
  size=$(sed -n 's/^output \([0-9]*x[0-9]*\)$/\1/p' "$out/stills.log")
  [ -n "$size" ] || { echo "story $s: the engine did not report its output size"; exit 1; }
  python3 -I - "$out" "$size" "${#STORY_TIMES[@]}" <<'PY'
import glob, sys
from PIL import Image
out, size, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
pngs = sorted(glob.glob(out + '/*.png'))
sizes = {p.rsplit('/', 1)[1]: '%dx%d' % Image.open(p).size for p in pngs}
bad = {k: v for k, v in sizes.items() if v != size}
print(f'story stills {out}: {len(pngs)} at {size}' + (f', WRONG SIZE {bad}' if bad else ''))
sys.exit(1 if bad or len(pngs) != n else 0)
PY
done
echo "STORIES: every story renders at its own output size"
