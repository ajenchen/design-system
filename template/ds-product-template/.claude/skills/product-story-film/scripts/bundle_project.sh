#!/usr/bin/env bash
# Collect everything needed to rebuild the film in a new session: the text sources, not the frames (capture is
# deterministic, so frames come back by re-running the takes against the same product commit + patch).
# usage: bundle_project.sh <workdir> <docs/film/<name> | out.zip> [repo-copy]
#   a folder: copies the sources there (the repo's home for them; commit it by PR). a .zip: packs them instead.
set -euo pipefail
WD="$(cd "$1" && pwd)"; OUT="$2"; REPO="${3:-$WD/repo-copy}"
mkdir -p "$(dirname "$OUT")"; OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"   # relative to the caller, not to <workdir>
mkdir -p "$WD/notes"
if [ -d "$REPO/.git" ]; then
  git -C "$REPO" diff > "$WD/notes/repo.patch"
  git -C "$REPO" status --porcelain --untracked-files=all | awk '$1=="??"{print $2}' > "$WD/notes/repo-untracked.txt"
  node -e "const [c,r]=process.argv.slice(1);require('fs').writeFileSync(process.argv[3],JSON.stringify({commit:c,remote:r,made:new Date().toISOString()},null,1))" \
    "$(git -C "$REPO" rev-parse HEAD)" "$(git -C "$REPO" remote get-url origin 2>/dev/null || echo '')" "$WD/notes/source.json"
fi
[ -f "$WD/notes/owner-feedback.md" ] || printf '# Owner feedback log\n\n| date | verbatim | understood as | fix | status |\n|---|---|---|---|---|\n' > "$WD/notes/owner-feedback.md"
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
