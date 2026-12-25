#!/usr/bin/env bash
# Set up a film project folder: edit engine (video/), capture tool (cap/), output folders, with every
# __WORKDIR__ placeholder filled in and the engine's locked dependencies installed.
#
# usage: init_project.sh <workdir> [product-repo-copy]
#   product-repo-copy: the product the film is about. The engine carries no @qijenchen/design-system version of its own
#   (a pinned one goes stale with every release): it installs the exact version locked by the product, so tokens and
#   fonts match the captured UI. Without a product repo, the repo this skill folder sits in is read instead.
#   Inside the design system's own repo that version is a workspace link and usually not published yet, so the local
#   package is packed into video/vendor/ and installed from there; nothing is asked of the registry for it.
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

# the exact @qijenchen/design-system version a repo has locked (empty when it does not use the design system);
# a second line with the package folder when it is a workspace link
ds_version() {
  node -e "
    const { dirname, join } = require('path'); const fs = require('fs')
    for (let dir = process.argv[1]; ; dir = dirname(dir)) {
      const file = join(dir, 'package-lock.json')
      if (fs.existsSync(file)) {
        const packages = JSON.parse(fs.readFileSync(file, 'utf8')).packages || {}
        let entry = packages['node_modules/@qijenchen/design-system'], local = ''
        if (entry && entry.link) { local = join(dir, entry.resolved); entry = packages[entry.resolved] }
        if (entry && entry.version) { console.log(entry.version); if (local) console.log(local); break }
      }
      if (process.argv[2] === 'here' || dir === dirname(dir)) break
    }" "$1" "$2"
}
if [ -n "$REPO" ]; then FOUND="$(ds_version "$(cd "$REPO" && pwd)" here)"; else FOUND="$(ds_version "$SKILL" up)"; fi
V="$(printf '%s\n' "$FOUND" | sed -n 1p)"
LOCAL="$(printf '%s\n' "$FOUND" | sed -n 2p)"
FROM="${REPO:-the repo this skill is in}"
cd "$WD/video"
CUR="$(node -p "require('./package.json').dependencies['@qijenchen/design-system'] || ''")"
WANT="$V"
if [ -n "$LOCAL" ]; then
  TGZ="vendor/qijenchen-design-system-$V.tgz"
  WANT="file:$TGZ"
  if [ ! -f "$TGZ" ]; then
    mkdir -p vendor
    npm pack "$LOCAL" --pack-destination "$WD/video/vendor" --loglevel=error > /dev/null
    [ -f "$TGZ" ] || { echo "init_project: npm pack $LOCAL did not write $TGZ" >&2; exit 1; }
    CUR=""
  fi
fi
if [ -n "$WANT" ] && [ "$WANT" != "$CUR" ]; then
  npm pkg set "dependencies.@qijenchen/design-system=$WANT"
  if [ -n "$LOCAL" ]; then
    echo "engine uses the local @qijenchen/design-system $V, packed from $LOCAL (a workspace package: this version may not be published)"
    [ -d "$LOCAL/dist" ] || echo "  it has no dist/ yet: tokens and fonts work; to use its components in the film, run npm run build:lib there, delete $WD/video/$TGZ and run this script again"
  else
    echo "engine uses @qijenchen/design-system $V (the version locked by $FROM)"
  fi
  # adds the design system on top of the shipped lock: every other engine package stays at its locked version
  npm install --no-audit --no-fund --loglevel=error
else
  [ -n "$WANT$CUR" ] || echo "no @qijenchen/design-system in $FROM: swap the tokens @import in video/src/styles.css for that product's own (references/edit.md)"
  if [ -f package-lock.json ]; then npm ci --no-audit --no-fund --loglevel=error; else npm install --no-audit --no-fund --loglevel=error; fi
fi
echo "ready: $WD"
echo "  engine:  cd $WD/video && npx vite --port 5190 --strictPort   (background; restart it when stills fail)"
echo "  capture: node $WD/cap/capture.cjs <take> $WD/cap/out"
