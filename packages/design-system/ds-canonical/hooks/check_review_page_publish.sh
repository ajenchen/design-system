#!/bin/bash
# 給 user 的檢視頁發布前檢查(PreToolUse:claude-artifacts 的 publish_version / publish_files / edit_version;Claude Docs 的 batch / update / create;傳檔的 SendUserFile)。
#
# 起因(2026-12-07,DS 0.1.0-beta.161;user 原話逐字):「確認有按照工作規範確保不需要我看的就不要給我看？包括肉眼看不出來的差距
# 或是說明頁上非元件也非真實範例的內容等等？不該給我看的應該工作規範都有講？」—— 協調者手寫的 161 檢視頁草稿放了 8 項,
# 放什麼、不放什麼只靠 AI 照 propose-options SKILL「給 user 的決策頁」自律重篩,沒有機械面。
#
# 規則正本:packages/design-system/ds-canonical/skills/propose-options/SKILL.md「給 user 的決策頁」(本檔不重述)。
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#給 user 的決策頁 「手寫的頁發布時被 hook `check_review_page_publish.sh` 擋」 sha:be59fe444d87
# @implements-reviewed 2026-12-22: 段落第 4 點加三句 —— 傳檔工具送頁也擋、派代理做頁時派工單直接寫產生器指令、發布後在網址用手機寬度看(BL-725);本檔多接 SendUserFile 這支工具,判定在共用的 review-page-guard.mjs guardDecision
# @implements-reviewed 2026-12-19: 段落第 6 點再加「重點要一眼看得到:決策題的「要你回」放進醒目的黃底區塊。」與兩句 AI 仍要做(判定在共用的 review-page-guard.mjs decisionAskProblems,經 pageProblems,本檔照舊呼叫)
# @implements-reviewed 2026-12-19: 段落第 6 點加了「字要夠大:內文至少 16px,圖說與出處等小字至少 14px。」與圖裡字級一句(判定在共用的 review-page-guard.mjs fontSizeProblems,經 layoutProblems → pageProblems,本檔照舊呼叫;圖裡的字列 textOnlyRules)
# @implements-reviewed 2026-12-16: 段落第 1 點把決策題目標版本的來源從待辦標題的「目標 版號」改成待辦那一項排程欄的「排 版號」(判定在 scripts/gates/static/user-review-page.mjs);本檔引的「手寫的頁發布時被 hook 擋」沒變,判定不用改
# @implements-reviewed 2026-12-15: 段落第 1 點改成「每一題標目標版本」「頁上可以有別版的題目」(BL-540 依 source[2] 撤回「別版的待決題不放」;判定在 scripts/gates/static/user-review-page.mjs);同日第 1 點再加一句「DS repo 專用」與使用端替代做法(出貨檔不指使用端沒有的產生器);本檔引的句子沒變,判定不用改
# @implements-reviewed 2026-12-08: 段落加了第 6 點「頁面要有手機版面」(判定在共用的 review-page-guard.mjs layoutProblems,本檔照舊呼叫 pageProblems,配對測試加兩例)與「整頁的字」白話一句;本檔引的「手寫的頁發布時被 hook」判定不用改
# 候選與分類:scripts/gates/static/user-review-page.mjs(PR 差異 → 候選 → 帳本 reviewPage 理由驗過才不上頁 → 產生頁面骨架 + manifest)。
# 本 hook 只做寫入當下的加速(rule-placement.md T4;判的是發布動作,不是 commit 內容 → failure-class-registry.json hookActionGuards):
#   - 頁面帶機器標記 → 項目 id ⊆ manifest 的給看集合、骨架沒被改(AI 只能改 ai-note 區塊)、head 沒過期;不符 → 擋並指名
#   - ai-note 區塊裡有圖 / 連結 / 內嵌框 → 擋(圖與連結只能由產生器放進骨架)
#   - 沒有機器標記卻像檢視頁(檢視 / 確認頁 / 總覽頁 / 發版前 / 拍板 / 要你看 / 基準圖…,字表在 lib)→ 擋(手寫的檢視頁)
#   - Claude Docs 寫入像檢視頁的內容 → 擋(檢視頁只准由產生器出、以 artifact 發布)
#   - edit_version 改到檢視頁 → 擋(局部改判不到整頁的項目集合;改完重產生、整頁發布)
#   - 傳檔送像檢視頁的 .html → 擋(BL-725:手機的檔案檢視只顯示原始碼;產生器出的也擋,一律發 artifact)
#   - 檢視頁帶 slug 重發(蓋掉舊網址)→ 擋(每一份都是新網址)
#   - 工具參數形狀不認得 → 擋並指名要改 lib/review-page-guard.mjs(量不到不當成通過)
# 判定只住 lib/review-page-guard.mjs(與 scripts/gates/static/user-review-page.mjs --verify-page 同一支)。
# 豁免:沒有。字表寧寬勿窄,錯擋的代價是改由產生器出頁。
# 不受保護的路(hook 掛不上或判不到內容):聊天回覆裡的圖與連結、推播、upload_asset 上傳的素材、傳檔送的圖或文字檔(不是 .html)—— 照實列在 scripts/gates/static/user-review-page.mjs 檔頭。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat)
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null)
case "${TOOL:-}" in
  mcp__claude-artifacts__publish_version|mcp__claude-artifacts__publish_files|mcp__claude-artifacts__edit_version|SendUserFile) ;;
  # Claude Docs:connector 名每個環境不同(BL-467),認形狀 mcp__<任何 server>__batch / update / create(與 review-page-guard.mjs DOCS_TOOL_SHAPE 同義)
  mcp__?*__batch|mcp__?*__update|mcp__?*__create) ;;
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
