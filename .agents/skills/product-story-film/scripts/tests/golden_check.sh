#!/usr/bin/env bash
# The engine golden as one command, for the design-system repo's CI (verify-browser-film) and for anyone with the repo
# and Chromium: the engine of a base commit (default: the last one before the engine / story split, BL-216) against
# this checkout's engine, both on the repo's own node_modules (golden_prepare.sh GOLDEN_DEPS: nothing installed, both
# sides on the same React / Vite / Tailwind, the font @imports taken out alike), compared by golden_engine.sh: the 30
# stills pixel for pixel, the cue list byte for byte, every other story at its own output size. Then its red side: the
# same comparison against a copy of this engine moved 1 px (one rule added to its styles.css) must call stills changed.
#
# 保證: 這個 checkout 的剪輯引擎畫範例故事,跟基準 commit 的引擎逐像素相同(30 張定格)、cue 清單逐位元組相同;其他故事(9:16 範例)
#       照各自的輸出尺寸畫得出來、沒有頁面錯誤
# 紅: 有定格不同、cue 不同、頁面錯誤、尺寸不對 → exit 1;對照組(引擎整個畫面移 1px)沒被判成定格不同 → exit 1(比對本身失效)
# 綠: 範例逐像素相同、對照組被抓到 → exit 0
# CI: .github/workflows/ci.yml 的 verify-browser-film(DS repo 專用,使用端沒有這個 job;本機 macOS 沙箱起不了 Chromium,真定格只在 CI)
#
# Needs: the repo's node_modules (npm ci), Playwright's Chromium, python3 with numpy and Pillow, git history with the base.
# Last, dark_scroll.sh: the same engine on a dark product.
# usage: bash scripts/tests/golden_check.sh <empty scratch dir> [base commit]
# exit: 0 identical and the control caught; 1 a difference, or the control not caught; 2 bad arguments
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ENGINE_DIR="$(cd "$HERE/../../assets/engine" && pwd -P)"
REPO="$(git -C "$HERE" rev-parse --show-toplevel)"
# 0.1.0-beta.159 (main before BL-216): the engine whose output the split had to keep (golden.json of test_story_engine
# was made from the same engine). An intended picture change: list the stills in GOLDEN_ACCEPT (golden_engine.sh).
BASE="${2:-f7f55380a20c5df2ff939c2812d7b06421bf8b93}"
[ -n "${1:-}" ] || { echo "usage: golden_check.sh <empty scratch dir> [base commit]"; exit 2; }
mkdir -p "$1"; OUT="$(cd "$1" && pwd -P)"
[ -z "$(ls -A "$OUT")" ] || { echo "golden_check: $OUT is not empty"; exit 2; }
[ -f "$REPO/node_modules/vite/bin/vite.js" ] || { echo "golden_check: $REPO/node_modules has no vite (run npm ci first)"; exit 2; }
ENGINE_REL="${ENGINE_DIR#"$(cd "$REPO" && pwd -P)/"}"

mkdir -p "$OUT/base-src" "$OUT/moved-src"
git -C "$REPO" archive "$BASE" -- "$ENGINE_REL" | tar -x -C "$OUT/base-src"
[ -f "$OUT/base-src/$ENGINE_REL/src/main.tsx" ] || { echo "golden_check: no engine at $BASE:$ENGINE_REL"; exit 1; }
echo "golden_check: base $(git -C "$REPO" rev-parse --short "$BASE") against this checkout ($(git -C "$REPO" rev-parse --short HEAD))"

export GOLDEN_DEPS="$REPO/node_modules"
bash "$HERE/golden_prepare.sh" "$OUT/base-src/$ENGINE_REL" "$ENGINE_DIR" "$OUT/golden"
bash "$HERE/golden_engine.sh" "$OUT/golden/old" "$OUT/golden/new"

echo "== control: this engine moved 1 px must be called changed"
cp -R "$ENGINE_DIR/." "$OUT/moved-src/"
printf '\n/* golden_check.sh control: the whole frame 1 px to the right */\n#root { translate: 1px 0; }\n' >> "$OUT/moved-src/src/styles.css"
bash "$HERE/golden_prepare.sh" "$OUT/base-src/$ENGINE_REL" "$OUT/moved-src" "$OUT/control" > /dev/null
set +e
bash "$HERE/golden_engine.sh" "$OUT/control/old" "$OUT/control/new" 3 9 21 > "$OUT/control.log" 2>&1
rc=$?
set -e
grep -E '^(CHANGED|GOLDEN|cues|page errors|engine did not start)' "$OUT/control.log" || true
n_changed=$(grep -c '^CHANGED: ' "$OUT/control.log" || true)
if [ "$rc" -eq 1 ] && [ "$n_changed" -ge 1 ] && grep -q '^cues: identical' "$OUT/control.log"; then
  echo "control: caught ($n_changed of 3 stills changed, cues identical: red for the 1 px move and nothing else)"
else
  echo "CONTROL NOT CAUGHT: golden_engine.sh exit $rc, $n_changed still(s) changed (the comparison cannot fail; see $OUT/control.log)"
  exit 1
fi
echo "== a dark product: no white flash in a scroll (control: the engine before the split, which filled white)"
WHITE_FILL=f7f55380a20c5df2ff939c2812d7b06421bf8b93
mkdir -p "$OUT/white-src"
git -C "$REPO" archive "$WHITE_FILL" -- "$ENGINE_REL" | tar -x -C "$OUT/white-src"
bash "$HERE/dark_scroll.sh" "$OUT/white-src/$ENGINE_REL" "$ENGINE_DIR" "$OUT/dark"
echo "GOLDEN CHECK: PASS"
