#!/usr/bin/env bash
# Golden test for engine refactors: render the same timestamps and the cue list with two engine folders that read
# the same takes, then require identical stills and identical cues.
#
# usage: golden_engine.sh <old_workdir> <new_workdir> [seconds ...]
#   each workdir has video/ (engine, deps installed) and cap/out/ (real or synthetic takes: make_synthetic_takes.py)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TOOLS="$(cd "$HERE/.." && pwd)"
OLD="$(cd "$1" && pwd)"; NEW="$(cd "$2" && pwd)"; shift 2
TIMES=("$@")
[ ${#TIMES[@]} -gt 0 ] || TIMES=(0.5 1.5 3 4.6 6.5 9 12 15 18 21 24 26 27.5 28.5 30.5 32 34 36 38 40 42 44 46 48 50 52 54 56 58 59.5)

# each engine gets its own port, so a server left over from the other run can never answer for this one
wait_up() { node -e "const t=Date.now();(async function w(){try{const r=await fetch('http://localhost:'+process.argv[1]+'/src/main.tsx');process.exit(r.ok?0:1)}catch(e){if(Date.now()-t>90000)process.exit(1);setTimeout(w,300)}})()" "$1"; }

render() { # <workdir> <label> <port>
  local wd="$1" out="$1/golden-$2" port="$3"
  mkdir -p "$out"
  (cd "$wd/video" && exec node node_modules/vite/bin/vite.js --port "$port" --strictPort >"$wd/vite.log" 2>&1) &
  local pid=$!
  wait_up "$port" || { echo "engine did not start:"; cat "$wd/vite.log"; kill $pid 2>/dev/null; exit 1; }
  # make sure the server on this port is this engine
  node -e "fetch('http://localhost:$port/@fs$wd/video/src/main.tsx').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" \
    || { echo "port $port is not serving $wd"; kill $pid; exit 1; }
  PORT=$port node "$TOOLS/stills.cjs" "$out" "${TIMES[@]}" | tee "$out/stills.log"
  PORT=$port node "$TOOLS/cues.cjs" "$out/cues.json" | tee -a "$out/stills.log"
  if [ "$2" = new ]; then PORT=$port node "$TOOLS/lint.cjs" | tee "$out/lint.txt" || true; fi
  kill $pid 2>/dev/null || true; wait $pid 2>/dev/null || true
}

render "$OLD" old 5191
render "$NEW" new 5192
python3 -I "$TOOLS/filmcheck.py" regress "$OLD/golden-old" "$NEW/golden-new" --out "$NEW/golden-diff" | tee "$NEW/golden-report.txt"
if cmp -s "$OLD/golden-old/cues.json" "$NEW/golden-new/cues.json"; then echo "cues: identical"; else echo "cues: DIFFERENT"; exit 1; fi
if grep -q 'stills differ' "$NEW/golden-report.txt" && ! grep -q '^0 stills differ' "$NEW/golden-report.txt"; then exit 1; fi
if grep -q 'ERRORS' "$NEW/golden-new/stills.log"; then echo "page errors in the new engine"; exit 1; fi
echo "GOLDEN: identical"
