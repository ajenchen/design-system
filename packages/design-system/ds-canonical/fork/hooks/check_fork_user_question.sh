#!/bin/bash
# check_fork_user_question.sh — REPLACE for stop_self_audit.sh、check_user_question.sh (fork-mode;只接兩支「該不該問」在產品端用得上的部分)
#
# WHY REPLACE: 那兩支要讀 DS 自己的決策區塊、發版流程、規格樹,產品 repo 沒有,整支不出貨。結果在產品 repo 開的對話,
# 「定過的事又拿來問 user」「規則說 AI 自己比對就能換的,又拿來問」沒有任何檢查看過(2026-12-24)。
# 本 hook 只看「在問 user 的題目」。判法唯一住處 = lib/ask-route.mjs 的 questionItemProblems(這裡跑它的 --items):
# 它讀隨包的 propose-options 技能那一句,不需要 DS 的決策區塊與發版流程檔。
#
# 行為:
#   Stop(結束前看這一則回覆)有不該問的題 → exit 2,理由寫 stderr。只擋一次:stop_hook_active = true(這次是被結束前的檢查擋回來重寫的)→ 放行。
#   PreToolUse(提問工具送出前看它的題目)有不該問的題 → exit 2,user 還沒看到;改好重送就會再看一次。
#   讀不到回覆或題目、判定跑不成 → 印「這次沒有檢查」再放行(governanceContext);沒檢查不等於通過,不得安靜放行。
# 已知看不到:別支結束前檢查擋過之後重寫的那一則;提問工具的選項文字;
#   題目沒有直接寫出「你定過」或「只有說明字變」的 —— 換個說法、寫在上一段、根本沒寫都算(量到多少見 lib/ask-route.mjs 那一段的檔頭;AI 仍要先查定案)。
# 對話開在放兩個 repo 的上層資料夾:兩個 repo 的 hook 都不會載入,這支不會跑,也沒有任何提示。把對話開在產品 repo 自己的資料夾;
#   不然自己跑一行(在產品 repo 根目錄;0 = 沒有不該問的題、2 = 有、66 = 沒檢查到):
#   node node_modules/@qijenchen/design-system/ds-canonical/fork/hooks/lib/ask-route.mjs --items < 回覆.txt
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#token 只花在 user 要的任務上(原 Sub-rule 9) 「新檢查或新量到的數字跟 user 已定的事衝突 → 照定案登記成已知,不重問(檢查變紅不算新事實);有新事實才問,題目第一句寫「你之前定過…」,不擴大原定的範圍。」

set -uo pipefail
INPUT=$(cat 2>/dev/null || true)
# 事件名用字面認:jq 不在時也說得出是哪個事件(寫在回覆文字裡的同一串,引號是跳脫過的,認不到)
[[ "$INPUT" =~ \"hook_event_name\"[[:space:]]*:[[:space:]]*\"(Stop|PreToolUse)\" ]] || exit 0
EVENT=${BASH_REMATCH[1]}

# $1 = 原因(固定字串,不含引號與反斜線)
not_checked() {
  printf '{"governanceContext":{"hookEventName":"%s","message":"[提問檢查] 這次沒有檢查問 user 的題目:%s。沒檢查不等於通過 —— 有問 user 的題,自己先查定案,也對一次哪些不用給 user 看。"}}\n' "$EVENT" "$1"
  exit 0
}

command -v jq >/dev/null 2>&1 || not_checked "找不到 jq"
ITEMS=(node "$(dirname "$0")/lib/ask-route.mjs" --items)
if [ "$EVENT" = "Stop" ]; then
  UNIT="段"
  HEAD="這則回覆有不該問 user 的題目(只擋這一次)"
  TODO="把這幾題從回覆拿掉、照上面做完再回;其他題照問。"
  [ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active == true' 2>/dev/null)" = "true" ] && exit 0
  printf '%s' "$INPUT" | jq -e '.last_assistant_message | type == "string" and test("\\S")' >/dev/null 2>&1 || not_checked "沒有收到回覆的文字"
  RESULT=$(printf '%s' "$INPUT" | jq -j '.last_assistant_message' 2>/dev/null | "${ITEMS[@]}" 2>/dev/null)
else
  UNIT="題"
  HEAD="這次提問有不該問 user 的題目,沒有送出"
  TODO="把這幾題拿掉、照上面做完;其他題重新送。"
  RESULT=$(printf '%s' "$INPUT" | "${ITEMS[@]}" --questions 2>/dev/null)
fi
case $? in
  0) exit 0 ;;
  2) ;;
  *) not_checked "題目讀不到,或判定沒有跑成" ;;
esac
# 引到的題目可能剛好寫著宿主保留的失效標記,拿掉冒號才不會被當成儀器失效
REASON=$(printf '%s' "$RESULT" | jq -r --arg unit "$UNIT" '.problems[] | "- 第 \(.paragraph) \($unit)「\(.sentence | gsub("\\s+"; " ") | .[0:80])」(命中:\(.hit | gsub("\\s+"; " ") | .[0:60]))—— \(.why)" | gsub("GOVERNANCE_INTEGRITY:"; "GOVERNANCE_INTEGRITY ")' 2>/dev/null) && [ -n "$REASON" ] || not_checked "題目的判定結果讀不懂"
printf '[提問檢查] %s:\n%s\n%s\n' "$HEAD" "$REASON" "$TODO" >&2
exit 2
