#!/usr/bin/env bash
# Two workdirs for golden_engine.sh from two engine folders (e.g. the engine of the last commit before a change, taken
# with `git archive <commit> -- <skill>/assets/engine | tar -x -C <dir>`, and the changed one), each with every
# __WORKDIR__ filled and the same synthetic takes in cap/out (make_synthetic_takes.py). The engines' dependencies are not
# installed here: run `npm ci --ignore-scripts` in <out>/old/video and <out>/new/video, then golden_engine.sh.
#
# GOLDEN_DEPS=<node_modules dir>: instead, both sides use that one folder (video/node_modules becomes a link to it), e.g.
# the design-system repo's own node_modules, so nothing is installed. It has no @fontsource, so the font @imports are
# taken out of src/styles.css on both sides alike (the text falls back to the same system font on both); the repo's
# React, Vite and Tailwind may be other versions than the engine's lock. Both sides then render with the same
# dependencies, so the comparison still says whether the engine change alters a frame; it is not the look a film gets
# with the engine's own lock (scripts/tests/golden_check.sh, the CI golden, works this way).
#
# usage: golden_prepare.sh <old engine dir> <new engine dir> <out dir>     -> <out>/old, <out>/new
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OLD_SRC="$(cd "$1" && pwd)"; NEW_SRC="$(cd "$2" && pwd)"
# the physical path: Vite serves and allows files by it (macOS /tmp and /var are links into /private)
mkdir -p "$3"; OUT="$(cd "$3" && pwd -P)"
DEPS=""
if [ -n "${GOLDEN_DEPS:-}" ]; then
  DEPS="$(cd "$GOLDEN_DEPS" && pwd -P)"
  [ -f "$DEPS/vite/bin/vite.js" ] || { echo "golden_prepare: GOLDEN_DEPS=$GOLDEN_DEPS has no vite"; exit 1; }
fi
for side in old new; do
  if [ "$side" = old ]; then src="$OLD_SRC"; else src="$NEW_SRC"; fi
  wd="$OUT/$side"
  [ ! -e "$wd" ] || { echo "golden_prepare: $wd exists; give an empty out dir"; exit 1; }
  mkdir -p "$wd/cap/out"
  cp -R "$src" "$wd/video"
  node "$HERE/../fill_workdir.cjs" "$wd/video" "$wd"
  python3 -I "$HERE/make_synthetic_takes.py" "$wd/cap/out" > /dev/null
  if [ -n "$DEPS" ]; then
    [ ! -e "$wd/video/node_modules" ] || { echo "golden_prepare: $src has its own node_modules; GOLDEN_DEPS needs an engine folder without one"; exit 1; }
    ln -s "$DEPS" "$wd/video/node_modules"
    css="$wd/video/src/styles.css"
    n_fonts=$(grep -c "^@import '@fontsource/" "$css" || true)
    grep -v "^@import '@fontsource/" "$css" > "$css.golden" && mv "$css.golden" "$css"
    echo "golden_prepare: $side uses $DEPS ($n_fonts @fontsource import(s) taken out of src/styles.css)"
  fi
  echo "golden_prepare: $wd ($src)"
done
