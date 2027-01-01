#!/bin/bash
# @implements packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md#Step 7 「本機桌面 session 第一步就走 `ListAgents` → `SendMessage to <列出的名字>`」
# @implements packages/design-system/ds-canonical/rules/work-process.md#派工單 「派出去的工作階段與子代理不推播(不呼叫 `PushNotification`)」
# check_session_message_route.sh —— PreToolUse,兩件事都是「這則訊息走錯管道」:
#   (1) mcp__claude-code-remote__send_message:本機桌面 session 對別的 session 傳訊,寫入前改走已驗證的管道(下面 BL-718 那段)。
#   (2) PushNotification:派出去的工作階段 / 子代理推播給使用者 → 擋,改寫信給協調者(檔尾那段)。
#
# 起因(BL-718;user 2026-12-19 原話逐字):「送訊息的部分你是否又在作繭自縛？root cause?你剛剛才送出而已欸」——
# 協調者(本機 Claude 桌面 app)第一步用 mcp__claude-code-remote__send_message,回 elevated_session_untrusted_device;
# 已驗證可通的是 ListAgents → SendMessage(governance/memory/reference_auto_mode_sandbox_boundaries.md 第六節那一列)。
# BL-515 的 stop_self_audit.sh 只在回合結束時抓「被拒後沒換管道就請 user 轉傳」,第一步選錯工具沒人攔。
#
# 判準量 session 本身,不看名字(M37):
#   - GOVERNANCE_CLOUD_SESSION = "true"(provider registry 對到 CLAUDE_CODE_REMOTE)→ 雲端 session,這支工具是它的正常管道 → 放行
#   - GOVERNANCE_SESSION_ENTRYPOINT = "claude-desktop"(registry 對到 CLAUDE_CODE_ENTRYPOINT)→ 本機桌面 → 擋(exit 2),指向 ListAgents → SendMessage
#   - 兩個都不是(本機 CLI、別的 provider、變數沒傳進來)→ 放行:那些 session 用這支工具會怎樣沒有實測,不指控;
#     真的被拒時由 stop_self_audit.sh BL-515 那一段接手(被拒後沒換管道就請 user 轉傳 → 擋)。
# 前提待重測:平台另有 confirm_repository_trust,要用被拒訊息裡的 content_digest 請本人放行;本 hook 在送出前就擋,拿不到那個代碼。桌面 app 沒實測過。
# 豁免:沒有。ListAgents → SendMessage 也不通時,照第六節把全文交給 user 轉傳並寫明兩條各自的錯誤。
# 規則正本:governance/memory/reference_auto_mode_sandbox_boundaries.md 第六節 elevated_session_untrusted_device 那一列(本檔不重述)。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat 2>/dev/null || echo '{}')
TOOL=$(jq -r '.tool_name // ""' <<<"$INPUT" 2>/dev/null)

# ── (2) 派出去的不推播(2027-01-01)──
# user 原話逐字:「你可以請你的子session若沒有要我決定的事情不要一直傳手機推播通知給我嗎？超煩，而且要我決定的事情難道不是應該由你統一發送通知給我嗎？為何是讓你子session 這樣亂發？root cause?」
# 判準:agent_id(平台在子代理裡觸發 hook 時帶的欄位)= 子代理;dispatched_session(入口 scripts/run-provider-hook.mjs 的
# dispatchedSessionEvidence 看對話紀錄第一則訊息判,怎麼判與會分開的情況寫在那裡)= 派出去的工作階段。
# 兩個都沒有(使用者直接對話的那一個、對話紀錄讀不到)→ 放行:寧可多推一則,不讓使用者收不到(2026-09-11 收不到推播的錨例)。
# 豁免:沒有。要使用者知道或決定的,協調者收到信之後統一通知。
if [ "${TOOL:-}" = "PushNotification" ]; then
  WHO=$(jq -r 'if (.agent_id // "") != "" then "子代理"
    elif .dispatched_session == "peer" then "別的工作階段派出去的(第一則訊息是別的代理送的)"
    elif .dispatched_session == "prompt" then "別的工作階段派出去的(第一則訊息有派工單那一行)"
    elif .dispatched_session == "seed" then "別的工作階段派出去的(開工作階段的工具開的)"
    elif .dispatched_session == "brief" then "別的工作階段派出去的(第一則訊息指到的派工檔有派工單那一行)"
    else "" end' <<<"$INPUT" 2>/dev/null)
  [ -n "$WHO" ] || exit 0
  printf '\n┄┄┄ check_session_message_route — 派出去的不推播 ┄┄┄\n\n' >&2
  printf '這裡是%s。推播會直接響使用者的手機,每一台都推就每一台各響一次。\n' "$WHO" >&2
  printf '改寫信給協調者:工作階段用傳訊工具回報給派你的那一個,子代理寫在最後的回報;結果、被擋的、要使用者決定的都寫進去,由協調者統一通知使用者。\n' >&2
  printf '規則:packages/design-system/ds-canonical/rules/work-process.md「派工單」。\n' >&2
  exit 2
fi

[ "${TOOL:-}" = "mcp__claude-code-remote__send_message" ] || exit 0

[ "${GOVERNANCE_CLOUD_SESSION:-}" = "true" ] && exit 0
[ "${GOVERNANCE_SESSION_ENTRYPOINT:-}" = "claude-desktop" ] || exit 0

cat >&2 <<'EOF'

┄┄┄ check_session_message_route — 本機桌面 session 傳訊走已驗證的管道 ┄┄┄

這個 session 是本機 Claude 桌面 app(CLAUDE_CODE_ENTRYPOINT=claude-desktop,不是雲端 session)。
從這裡用 mcp__claude-code-remote__send_message 傳給另一個 session,實測回 elevated_session_untrusted_device。
改走:先呼叫 ListAgents 列出對方,再用列出的名字呼叫 SendMessage(to 照列出的名稱寫)。
兩條都不通,才把全文交給 user 轉傳,並在回覆寫明兩條各自的錯誤(工具名 + 錯誤原文)。
實測與前提:governance/memory/reference_auto_mode_sandbox_boundaries.md 第六節 elevated_session_untrusted_device 那一列。
EOF
exit 2
