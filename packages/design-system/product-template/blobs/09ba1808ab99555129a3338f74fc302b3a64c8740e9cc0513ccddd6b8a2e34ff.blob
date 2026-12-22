#!/usr/bin/env bash
# Set up a film project folder: edit engine (video/), capture tool (cap/), output folders, with every
# __WORKDIR__ placeholder filled in and the engine's locked dependencies installed.
#
# usage: init_project.sh <workdir> [product-repo-copy]
#   product-repo-copy: the product the film is about. The engine carries no @qijenchen/design-system version of its own
#   (a pinned one goes stale with every release): it installs the exact version locked by the product, so tokens and
#   fonts match the captured UI. Without a product repo, the repo this skill folder sits in is read instead.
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

# the exact @qijenchen/design-system version a repo has locked (empty when it does not use the design system)
ds_version() {
  node -e "
    const { dirname, join } = require('path'); const fs = require('fs')
    for (let dir = process.argv[1]; ; dir = dirname(dir)) {
      const file = join(dir, 'package-lock.json')
      if (fs.existsSync(file)) {
        const packages = JSON.parse(fs.readFileSync(file, 'utf8')).packages || {}
        let entry = packages['node_modules/@qijenchen/design-system']
        if (entry && entry.link) entry = packages[entry.resolved]   // the design system's own repo: a workspace link
        if (entry && entry.version) { console.log(entry.version); break }
      }
      if (process.argv[2] === 'here' || dir === dirname(dir)) break
    }" "$1" "$2"
}
if [ -n "$REPO" ]; then V="$(ds_version "$(cd "$REPO" && pwd)" here)"; else V="$(ds_version "$SKILL" up)"; fi
cd "$WD/video"
CUR="$(node -p "require('./package.json').dependencies['@qijenchen/design-system'] || ''")"
if [ -n "$V" ] && [ "$V" != "$CUR" ]; then
  npm pkg set "dependencies.@qijenchen/design-system=$V"
  echo "engine uses @qijenchen/design-system $V (the version locked by ${REPO:-the repo this skill is in})"
  # adds the design system on top of the shipped lock: every other engine package stays at its locked version
  npm install --no-audit --no-fund --loglevel=error
else
  [ -n "$V$CUR" ] || echo "no @qijenchen/design-system in ${REPO:-the repo this skill is in}: swap the tokens @import in video/src/styles.css for that product's own (references/edit.md)"
  if [ -f package-lock.json ]; then npm ci --no-audit --no-fund --loglevel=error; else npm install --no-audit --no-fund --loglevel=error; fi
fi
echo "ready: $WD"
echo "  engine:  cd $WD/video && npx vite --port 5190 --strictPort   (background; restart it when stills fail)"
echo "  capture: node $WD/cap/capture.cjs <take> $WD/cap/out"
