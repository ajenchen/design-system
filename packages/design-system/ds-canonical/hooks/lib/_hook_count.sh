#!/bin/bash
# _hook_count.sh —「hook 數」的唯一數法(helper,被 source;本身不是 hook)。2026-12-06 D6-B90 統一計數單位。
#
# 數什麼:canonical hook 根目錄底下(含 lib/)所有 *.sh / *.py,排除 retired/、tests/ 與 `_*` 開頭的內部 helper。
#   = 「canonical hook 檔數」。跟 scripts/tools/sync-governance-counters.mjs 的 Hooks(它拿這個數去比 hard cap)、
#   /knowledge-prune 每個 prune commit 的 `Phase0-After: <行數>/<hook 數>/<字數>` 第二格是同一種數。
# 不數什麼(2026-12-06 前同一個「hook 數」有四種數法,彼此差 0–5):
#   registrations.json 的筆數(同一支註冊在多個事件會重複算)、某個 provider 實際能跑的支數
#   (scripts/run-provider-hook.mjs 的 GOVERNANCE_REGISTERED_HOOK_COUNT,Claude 少 3 支、換 provider 就變)、只數根目錄。
#   基準與現況必須同一種數,否則增量棘輪(session_start_governance_check.sh Check 7)比的是兩種東西。
# 讀者:session_start_governance_check.sh Check 7。stop_passive_logging.sh R3(metric-snapshots 的 hooks_total)還是自己的數法
#   (provider 註冊數,或只數根目錄),跟 Check 7 不是同一種數 —— 它的數字不能拿來跟 Phase0-After 比。

# governance_hook_count <hook 根目錄> —— 印出數字。目錄不存在回 1(量不到,呼叫端不得讀成 0 支)。
governance_hook_count() {
  local dir="$1" count
  [ -n "$dir" ] && [ -d "$dir" ] || return 1
  count=$(find "$dir" \( -name '*.sh' -o -name '*.py' \) \
    -not -path '*/retired/*' -not -path '*/tests/*' -not -name '_*' 2>/dev/null | wc -l | tr -d ' ')
  case "$count" in ''|*[!0-9]*) return 1 ;; esac
  printf '%s\n' "$count"
}
