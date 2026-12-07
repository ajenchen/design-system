#!/bin/bash
# 給 user 的檢視頁發布前檢查(PreToolUse:claude-artifacts 的 publish_version / publish_files / edit_version)。
#
# 起因(2026-12-07,DS 0.1.0-beta.161;user 原話逐字):「確認有按照工作規範確保不需要我看的就不要給我看？包括肉眼看不出來的差距
# 或是說明頁上非元件也非真實範例的內容等等？不該給我看的應該工作規範都有講？」—— 協調者手寫的 161 檢視頁草稿放了 8 項,照
# propose-options SKILL「給 user 的決策頁」重篩後 0 項該放;這條規則原本只靠 AI 自律。
#
# 規則正本:packages/design-system/ds-canonical/skills/propose-options/SKILL.md「給 user 的決策頁」(本檔不重述)。
# 候選與分類:scripts/user-review-page.mjs(PR 差異 → 候選 → 帳本 reviewPage 理由驗過才不上頁 → 產生頁面骨架 + manifest)。
# 本 hook 只做寫入當下的加速(rule-placement.md T4;判的是發布動作,不是 commit 內容 → failure-class-registry.json hookActionGuards):
#   - 頁面帶機器標記 → 項目 id ⊆ manifest 的給看集合、骨架沒被改(AI 只能改 ai-note 區塊)、head 沒過期;不符 → 擋並指名
#   - 沒有機器標記卻寫著檢視頁 / 決策頁 / 審核頁 / 查證頁 / 對照頁 / 研究頁 / 要你看 / 要你決定 → 擋(手寫的檢視頁)
#   - edit_version 改到檢視頁 → 擋(局部改判不到整頁的項目集合;改完重產生、整頁發布)
#   - 工具參數形狀不認得 → 擋並指名要改 lib/review-page-guard.mjs(量不到不當成通過)
# 判定只住 lib/review-page-guard.mjs(與 scripts/user-review-page.mjs --verify-page 同一支)。
# 豁免:沒有。不是檢視頁的頁不會寫那些字;要寫就照實由產生器出頁。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat)
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null)
case "${TOOL:-}" in
  mcp__claude-artifacts__publish_version|mcp__claude-artifacts__publish_files|mcp__claude-artifacts__edit_version) ;;
  *) exit 0 ;;
esac

GUARD="$(cd "$(dirname "$0")" && pwd)/lib/review-page-guard.mjs"
if ! command -v node >/dev/null 2>&1 || [ ! -f "$GUARD" ]; then
  echo "🚨 檢視頁發布檢查量不到(node 或 $GUARD 不在)—— 量不到不當成通過,先修好再發布" >&2
  exit 2
fi

OUT=$(printf '%s' "$INPUT" | node -- "$GUARD" hook 2>&1)
RC=$?
if [ "$RC" -eq 0 ]; then exit 0; fi
if [ "$RC" -eq 2 ]; then
  printf '🚨 檢視頁發布檢查 BLOCKER\n%s\n' "$OUT" >&2
  exit 2
fi
printf '🚨 檢視頁發布檢查量具失效(rc=%s):%s\n' "$RC" "$OUT" >&2
exit 2
