#!/bin/bash
# check_ssot_header_declaration.sh — 新建 production tsx 必帶「── 消費的 SSOT ──」宣告段
# (2026-07-07 治理進化方向 3 洞 a:原 check_ssot_consultation.sh 2026-05-XX retired 後,
#  canonical `rules/self-verify.md` + `references/ssot-consultation.md` 強制的檔頭宣告段
#  **無任何機械驗證** — 內部盤點實證。本 hook = 精簡復活版,只驗「新檔有無宣告段」,
#  不驗宣告品質(品質靠 audit dim 5 + dim 54 + M18/M29)。)
#
# Scope(ratchet,對齊 Polaris stylelint-adoption 策略):
#   - 只攔 **Write 新檔**(components/ patterns/ 的 .tsx,磁碟上不存在)— 存量檔 Edit 豁免
#   - stories / test / index.ts 豁免
#   - escape:內容含 `@ssot-header-exempt: <rationale>`(audit 可追)
# P0 BLOCKER(user 2026-05-27「SSOT canonical 必 P0」doctrine)。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/references/ssot-consultation.md#強制 Checklist 「新元件 / 新 feature 的 tsx 開頭**必須**有註解段落」
# @implements AGENTS.md#SSOT 消費 canonical 「新元件 tsx 檔頭「── 消費的 SSOT ──」段」
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M1 「強制跑 `# SSOT 消費 canonical` 清單,沒列出 = 自創」

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: canonical hook integrity helper is unavailable\n' >&2
  exit 70
}

set -euo pipefail

INPUT=$(cat)
TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""')
[ "$TOOL" = "Write" ] || exit 0

FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // ""')
# 重播預篩宣告(scripts/lib/replay-path-scope.mjs;DS 端 CI 重播 scripts/gates/static/hook-ci-replay-invariant.mjs 只對宣告的副檔名啟動子行程;
# 下一行的範圍包含下面原本的判斷,不改行為)
# @replay-path-suffixes: .tsx
case "$FILE_PATH" in *.tsx) ;; *) exit 0 ;; esac
case "$FILE_PATH" in
  */packages/design-system/src/components/*.tsx|*/packages/design-system/src/patterns/*.tsx) ;;
  *) exit 0 ;;
esac
case "$FILE_PATH" in
  *.stories.tsx|*.test.tsx|*/index.ts|*/index.tsx) exit 0 ;;
esac

# Ratchet:磁碟已存在 = 存量覆寫,豁免(存量清理另走 audit)
[ -f "$FILE_PATH" ] && exit 0

CONTENT=$(governance_real_markers "$(echo "$INPUT" | jq -r '.tool_input.content // ""')")
grep -q '[^[:space:]]' <<<"$CONTENT" || exit 0

# 宣告段或 escape 任一存在 → 過
if grep -q "消費的 SSOT" <<<"$CONTENT"; then exit 0; fi
if grep -q "@ssot-header-exempt:" <<<"$CONTENT"; then exit 0; fi

cat >&2 <<'EOF'
🚨 [P0 BLOCKER] 新建 production tsx 缺「── 消費的 SSOT ──」檔頭宣告段

packages/design-system/ds-canonical/rules/self-verify.md +
packages/design-system/ds-canonical/references/ssot-consultation.md 強制:
新元件 tsx 開頭必列本檔消費的 components / patterns / tokens / spec(沒列 = 自創 = mindset #2 違規)。

修法 — 2 選 1:
  (a) 檔頭補宣告段(格式見 ssot-consultation.md;近例:pagination.tsx 檔頭):
        // ── 消費的 SSOT ──
        // - <primitive / token / spec 清單 + 消費點一句>
  (b) 真的零 SSOT 可消費(罕見,純 utility)→ 內容加 `// @ssot-header-exempt: <rationale>`

對應:mindset #2 / M23 / 治理進化 roadmap 方向 3(planning/2026-07-07-governance-evolution-roadmap.md)
EOF
exit 2
