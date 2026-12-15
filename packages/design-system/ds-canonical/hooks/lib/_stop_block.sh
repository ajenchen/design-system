#!/bin/bash
# shellcheck shell=bash
# 結束前檢查(Stop)唯一的擋下出口(BL-330;governance/planning/2026-12-08-goal-coverage-plan.md 2.B 做法 1)。
#
# 用法:governance_stop_block <id> <reason>
#   <id> = 字面寫死的代號(英數與 -),要登記在 packages/design-system/ds-canonical/references/failure-class-registry.json
#          的 stopChecks(judges = deliverable / reply-text;reply-text 必填 whyNotDeliverable)。
#   輸出在 reason 最前面加 `[stop:<id>] `。標籤會跟著擋下訊息進對話紀錄,讀回腳本(scripts/tools/agent-token-readback.mjs)
#   從紀錄數每個 <id> 擋幾次、擋下後有沒有改交付物 —— 不開遙測、hook 不多寫任何檔。
#   GOVERNANCE_STOP_BLOCK_TRANSPORT 決定怎麼交給轉接層(照 registrations.json 該 hook 的 outputMode):
#     decision(預設)= governance-decision:stdout 印一行 {governanceDecision:"block",reason} 並 exit 0(stop_self_audit.sh)
#     stderr          = governance-context-or-block:stderr 印 reason 並 exit 2(check_propose_discipline.sh 的各條規則)
#
# 有沒有登記不在執行時查(擋下那一刻不多讀檔,也不讓 hook 複本因為缺登記檔而失效),
# 由 hooks/tests/test_stop_self_audit.sh「stopChecks 登記」那一段靜態比對:每一支 Stop hook 呼叫本函式的 <id>
# 都要在 stopChecks、stopChecks 每一筆都要有人用、Stop hook 不得自己印擋下(繞過本出口);沒登記的合成檢查 → 紅。
# 記了 retiredIn 的(降成只提醒或移除,例 M13 從 0.1.0-beta.167 起)反過來:不得再有人用本函式擋下(retired-used → 紅)。
governance_stop_block() {
  local id="${1:-}" reason="${2:-}"
  case "$id" in
    '' | *[!A-Za-z0-9-]*)
      printf 'GOVERNANCE_INTEGRITY: stop block id is missing or malformed:%s\n' "$id" >&2
      exit 70
      ;;
  esac
  if [ -z "$reason" ]; then
    printf 'GOVERNANCE_INTEGRITY: stop block [stop:%s] carried no reason\n' "$id" >&2
    exit 70
  fi
  local tagged="[stop:${id}] ${reason}"
  case "${GOVERNANCE_STOP_BLOCK_TRANSPORT:-decision}" in
    decision)
      local decision
      decision=$(jq -nc --arg reason "$tagged" '{governanceDecision:"block",reason:$reason}') || {
        printf 'GOVERNANCE_INTEGRITY: stop block [stop:%s] decision could not be encoded\n' "$id" >&2
        exit 70
      }
      printf '%s\n' "$decision"
      exit 0
      ;;
    stderr)
      printf '%s\n' "$tagged" >&2
      exit 2
      ;;
    *)
      printf 'GOVERNANCE_INTEGRITY: unknown stop block transport:%s\n' "${GOVERNANCE_STOP_BLOCK_TRANSPORT:-}" >&2
      exit 70
      ;;
  esac
}
