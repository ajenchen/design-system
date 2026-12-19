#!/usr/bin/env bash
# Self-test for init_project.sh on the machine it runs on (macOS and Linux): the real script runs end to end with npm
# replaced by a stub (no network), into a workdir whose path has a space, a '#' and CJK characters. It must fill every
# __WORKDIR__ placeholder with that exact path and exit 0.
#
# 保證: init_project.sh 在跑它的這台機器(CI 的 verify-static 是 Linux;本機 macOS)把每個 __WORKDIR__ 換成工作資料夾的完整路徑並 exit 0
# 紅: 沒換乾淨、Film.tsx 的 ROOT 不是該路徑、安裝那一步沒跑到、cap/capture.cjs 或它要的 cap/playwright_launch.cjs 沒複製、或 init 非 0 結束 → 逐項印 FAIL、exit 1
# 綠: 以上全部成立 → PASS、exit 0
# usage: bash packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_init_project.sh [scratch dir]
# Control (run once by hand, 2026-12-01 on macOS): the previous line 19 (`xargs -r sed -i "s#…#…#g"`) fails this test,
# because macOS sed reads the expression as the backup suffix and exits 1.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
INIT="${INIT_SCRIPT:-$HERE/../init_project.sh}"
T="$(mktemp -d "${1:-${TMPDIR:-/tmp}}/init-test.XXXXXX")"
[ -n "$T" ] && [ -d "$T" ] || { echo "FAIL: mktemp gave no folder"; exit 1; }
mkdir -p "$T/bin"
printf '#!/bin/sh\necho "npm $*" >> "%s/npm.log"\n' "$T" > "$T/bin/npm"
chmod +x "$T/bin/npm"
WD="$T/影片 #1 work"

ok=1
if ! PATH="$T/bin:$PATH" bash "$INIT" "$WD" > "$T/out.log" 2>&1; then
  echo "FAIL: init_project.sh exited non-zero"; cat "$T/out.log"; ok=0
fi
WDABS="$(cd "$WD" 2>/dev/null && pwd || echo "$WD")"
left="$(grep -rl '__WORKDIR__' "$WD/video" 2>/dev/null || true)"
if [ -n "$left" ]; then echo "FAIL: placeholder left in:"; echo "$left"; ok=0; fi
if ! grep -qF "'/@fs$WDABS/cap/out'" "$WD/video/src/Film.tsx" 2>/dev/null; then
  echo "FAIL: Film.tsx ROOT does not carry the workdir path"; grep -n "ROOT = " "$WD/video/src/Film.tsx" 2>/dev/null || true; ok=0
fi
if ! grep -q '^npm ' "$T/npm.log" 2>/dev/null; then echo "FAIL: the install step never ran (npm stub not called)"; ok=0; fi
[ -f "$WD/cap/capture.cjs" ] || { echo "FAIL: cap/capture.cjs not copied"; ok=0; }
[ -f "$WD/cap/playwright_launch.cjs" ] || { echo "FAIL: cap/playwright_launch.cjs not copied (capture.cjs requires it)"; ok=0; }

if [ "$ok" = 1 ]; then echo "PASS: init_project.sh filled every placeholder with \"$WDABS\""; else echo "kept for inspection: $T"; exit 1; fi
