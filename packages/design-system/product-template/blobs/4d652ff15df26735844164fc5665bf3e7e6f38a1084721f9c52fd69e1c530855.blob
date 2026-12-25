#!/usr/bin/env bash
# Collect everything needed to rebuild the film in a new session: the text sources, not the frames (capture is
# deterministic, so frames come back by re-running the takes against the same product commit + patch).
# usage: bundle_project.sh <workdir> <docs/film/<name> | out.zip> [repo-copy]
#   a folder: copies the sources there (the repo's home for them; commit it by PR). a .zip: packs them instead.
set -euo pipefail
WD="$(cd "$1" && pwd)"; OUT="$2"; REPO="${3:-$WD/repo-copy}"
mkdir -p "$(dirname "$OUT")"; OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"   # relative to the caller, not to <workdir>
mkdir -p "$WD/notes"
FEEDBACK="$WD/notes/owner-feedback.md"
if [ "${OUT%.zip}" = "$OUT" ] && [ -f "$OUT/owner-feedback.md" ]; then
  # the folder already holds what the owner said: never replace it with a log that lost some of it
  if [ ! -f "$FEEDBACK" ]; then
    cp "$OUT/owner-feedback.md" "$FEEDBACK"
  else
    # a table row is known by its first two cells (date, verbatim), so its fix and status may change
    node -e "const fs=require('fs'),key=l=>{const c=l.trim().split(/(?<!\\\\)\|/);return c.length>3?c.slice(1,3).map(x=>x.trim()).join(' | '):l.trim()}
      const rows=f=>fs.readFileSync(f,'utf8').split('\n').filter(l=>l.trim()).map(key)
      const now=new Set(rows(process.argv[2])),lost=[...new Set(rows(process.argv[1]))].filter(k=>!now.has(k))
      if(lost.length){console.error('bundle_project: '+process.argv[2]+' lacks what '+process.argv[1]+' already holds; merge them first:\n  '+lost.join('\n  '));process.exit(1)}" \
      "$OUT/owner-feedback.md" "$FEEDBACK"
  fi
fi
[ -f "$FEEDBACK" ] || printf '# Owner feedback log\n\n| date | verbatim | understood as | fix | status |\n|---|---|---|---|---|\n' > "$FEEDBACK"
if [ -d "$REPO/.git" ]; then
  # staged, unstaged and new files in one patch; a scratch index marks the new ones, the copy's own index stays as it is
  SCRATCH_INDEX="$REPO/.git/film-bundle-index"
  cp "$REPO/.git/index" "$SCRATCH_INDEX"
  GIT_INDEX_FILE="$SCRATCH_INDEX" git -C "$REPO" add -N -- .
  GIT_INDEX_FILE="$SCRATCH_INDEX" git -C "$REPO" diff --binary --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ HEAD > "$WD/notes/repo.patch"
  if [ ! -s "$WD/notes/repo.patch" ] && [ -s "$OUT/notes/repo.patch" ]; then
    echo "bundle_project: $REPO has no changes, but $OUT/notes/repo.patch does; apply it to the copy first (git apply), or delete it if the film no longer needs it" >&2
    exit 1
  fi
  node -e "const [c,r]=process.argv.slice(1);require('fs').writeFileSync(process.argv[3],JSON.stringify({commit:c,remote:r,made:new Date().toISOString()},null,1))" \
    "$(git -C "$REPO" rev-parse HEAD)" "$(git -C "$REPO" remote get-url origin 2>/dev/null || echo '')" "$WD/notes/source.json"
fi
cd "$WD"
want=(cap/takes cap/capture.cjs notes narration.json video/src video/package.json video/package-lock.json
      video/vite.config.mjs video/index.html out/cues.json out/film.srt approved)
have=(); for p in "${want[@]}"; do [ -e "$p" ] && have+=("$p"); done
if [ "${OUT%.zip}" != "$OUT" ]; then
  zip -qr "$OUT.tmp.zip" "${have[@]}" -x 'video/node_modules/*' '*.jpg' 'approved/*.mp4'
  mv "$OUT.tmp.zip" "$OUT"
else
  mkdir -p "$OUT"
  # the engine's lockfile already ships with the skill (assets/engine); init_project.sh restores it
  tar -cf - --exclude='video/node_modules' --exclude='video/package-lock.json' --exclude='*.jpg' --exclude='*.mp4' --exclude='*.png' "${have[@]}" | tar -C "$OUT" -xf -
  [ -f "$OUT/notes/owner-feedback.md" ] && mv "$OUT/notes/owner-feedback.md" "$OUT/owner-feedback.md"
fi
echo "sources -> $OUT ($(du -sh "$OUT" | cut -f1)); the film itself is delivered separately, never committed"
