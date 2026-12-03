#!/usr/bin/env bash
# Two workdirs for golden_engine.sh from two engine folders (e.g. the engine of the last commit before a change, taken
# with `git archive <commit> -- <skill>/assets/engine | tar -x -C <dir>`, and the changed one), each with every
# __WORKDIR__ filled and the same synthetic takes in cap/out (make_synthetic_takes.py). The engines' dependencies are not
# installed here: run `npm ci --ignore-scripts` in <out>/old/video and <out>/new/video, then golden_engine.sh.
#
# usage: golden_prepare.sh <old engine dir> <new engine dir> <out dir>     -> <out>/old, <out>/new
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OLD_SRC="$(cd "$1" && pwd)"; NEW_SRC="$(cd "$2" && pwd)"
mkdir -p "$3"; OUT="$(cd "$3" && pwd)"
for side in old new; do
  if [ "$side" = old ]; then src="$OLD_SRC"; else src="$NEW_SRC"; fi
  wd="$OUT/$side"
  [ ! -e "$wd" ] || { echo "golden_prepare: $wd exists; give an empty out dir"; exit 1; }
  mkdir -p "$wd/cap/out"
  cp -R "$src" "$wd/video"
  node "$HERE/../fill_workdir.cjs" "$wd/video" "$wd"
  python3 -I "$HERE/make_synthetic_takes.py" "$wd/cap/out" > /dev/null
  echo "golden_prepare: $wd ($src)"
done
