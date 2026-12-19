#!/usr/bin/env bash
# Set up a film project folder: edit engine (video/), capture tool (cap/), output folders, with every
# __WORKDIR__ placeholder filled in and the engine's locked dependencies installed.
#
# usage: init_project.sh <workdir> [product-repo-copy]
#   product-repo-copy: when given, the engine uses the same @qijenchen/design-system version as the product,
#   so tokens and fonts match the captured UI.
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$1"
WD="$(cd "$1" && pwd)"
REPO="${2:-}"
mkdir -p "$WD"/cap/takes "$WD"/cap/out "$WD"/vo "$WD"/out "$WD"/stills "$WD"/approved

if [ -e "$WD/video/package.json" ]; then
  echo "video/ already exists: keeping it"
else
  cp -r "$SKILL/assets/engine" "$WD/video"
  # Fill the placeholder with node, byte for byte: `sed -i` without a backup suffix is GNU-only (macOS sed exits 1
  # and set -e stops the script), and a sed pattern breaks on a workdir path containing its delimiter.
  node "$SKILL/scripts/fill_workdir.cjs" "$WD/video" "$WD"
fi
# capture.cjs launches Chromium through playwright_launch.cjs (the one place that picks the Playwright whose browser is
# installed: workdir, then global folders, then the skill folder), so the copy needs it next to it
cp "$SKILL/scripts/capture.cjs" "$WD/cap/capture.cjs"
cp "$SKILL/scripts/playwright_launch.cjs" "$WD/cap/playwright_launch.cjs"

relock=0
if [ -n "$REPO" ] && [ -f "$REPO/package-lock.json" ]; then
  V=$(node -e "const l=require(process.argv[1]);const p=(l.packages||{})['node_modules/@qijenchen/design-system'];console.log(p?p.version:'')" "$(cd "$REPO" && pwd)/package-lock.json")
  CUR=$(node -p "require('$WD/video/package.json').dependencies['@qijenchen/design-system']")
  if [ -n "$V" ] && [ "$V" != "$CUR" ]; then
    (cd "$WD/video" && npm pkg set "dependencies.@qijenchen/design-system=$V")
    relock=1
    echo "engine now uses @qijenchen/design-system $V (the product's version)"
  fi
fi
cd "$WD/video"
if [ -f package-lock.json ] && [ "$relock" = 0 ]; then
  npm ci --no-audit --no-fund --loglevel=error
else
  npm install --no-audit --no-fund --loglevel=error
fi
echo "ready: $WD"
echo "  engine:  cd $WD/video && npx vite --port 5190 --strictPort   (background; restart it when stills fail)"
echo "  capture: node $WD/cap/capture.cjs <take> $WD/cap/out"
