#!/bin/bash
# @implements packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md#Step 7 「本機桌面 session 第一步就走 `ListAgents` → `SendMessage to <列出的名字>`」 sha:2685c3807569
# @implements-reviewed 2026-12-22: BL-522 (2) Step 7「傳輸」只加一句「工具名照登記這兩支 hook 的那個 provider 寫;別的 provider 用自己對等的工具」,先試哪條、兩條都不通才轉傳的要求一字未改;判定不變
# check_session_message_route.sh —— PreToolUse(mcp__claude-code-remote__send_message):本機桌面 session 對別的 session 傳訊,
# 寫入前改走已驗證的管道。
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
# 豁免:沒有。ListAgents → SendMessage 也不通時,照第六節把全文交給 user 轉傳並寫明兩條各自的錯誤。
# 規則正本:governance/memory/reference_auto_mode_sandbox_boundaries.md 第六節 elevated_session_untrusted_device 那一列(本檔不重述)。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat 2>/dev/null || echo '{}')
TOOL=$(jq -r '.tool_name // ""' <<<"$INPUT" 2>/dev/null)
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
