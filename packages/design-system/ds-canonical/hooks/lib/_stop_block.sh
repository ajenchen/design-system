#!/bin/bash
# shellcheck shell=bash
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#一題只答一次 「被要求推播時只呼叫推播。」 sha:d30fee61d487
# @implements-reviewed 2026-12-20: 「一題只答一次」機械面那一段把 Mechanism 9 的句子改成「第 1、2 點的答覆開頭不設結束前檢查」(0.1.0-beta.168 hook3b,BL-760 退場);本檔宣告的「被要求推播時只呼叫推播。」那一句沒變,擋下出口帶的處理補充不用改
# @implements-reviewed 2026-12-16: 第 4 點補「推播一律放在回覆最後…推播之後只留一句」(BL-602,0.1.0-beta.168),由 stop_self_audit.sh Mechanism 17 量;本檔只管擋下出口帶的處理補充,宣告的那一句沒變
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
# 記了 retiredIn 的(降成只提醒或移除)反過來:不得再有人用本函式擋下(retired-used → 紅)。
#
# 每一則擋下訊息的尾端都帶同一句「處理補充」(2026-12-16,0.1.0-beta.168;規則正本 propose-options/SKILL.md「一題只答一次」第 4 點):
#   被擋下後只補改的那幾句、不重送整則;被要求推播只呼叫推播、不接重述。寫在這個唯一出口,不在各條訊息各寫一份 ——
#   0.1.0-beta.168 協調者被 M13 / r2 / M10 / M6 擋下後把整則重送,四條訊息都沒說「只補改的那一句」。重送真的發生了由
#   stop_self_audit.sh Mechanism 16 擋。
GOVERNANCE_STOP_BLOCK_RESEND_NOTE='處理補充:只補改的那幾句並開頭標明「更正」,不重送整則;要你推播就只呼叫推播,不接一段重述(propose-options 技能「一題只答一次」第 4 點)。'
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
  tagged="${tagged}
${GOVERNANCE_STOP_BLOCK_RESEND_NOTE}"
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
