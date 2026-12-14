#!/bin/bash
set -uo pipefail
# Stop: repository text checks → one provider-neutral governance-context message.
# @implements packages/design-system/ds-canonical/rules/self-verify.md#Mechanical enforcement 「`scripts/gates/static/audit-content-quality.mjs --check` 由 current required CI / deterministic audit chain fail closed；Stop hook 每 turn跑相關檢查僅報告時不得冒充 CI。」 sha:f20e8f8df795
#
# 2026-11-17 /knowledge-prune:原 stop_audit_content_quality.sh 與 stop_extract_canonical_rules.sh 合併
# (兩支逐行同構、同一個 Stop 群組、outputMode 同為 governance-context、fork 分類同為 DROP、共用一份
# 測試)。兩個指令照原樣各跑一次,訊息分段合成一則;CI 另外還跑 test:content-quality。
#
# 通過就靜默:綠燈沒有資訊量,印出來只會每一輪都在 user 眼前塞一行「Stop says: ✅ …」
# (2026-09-05 user 回報:「每次都在最後呈現如圖一不知道是什麼鬼的東西」)。只有真的有問題
# (P0/P1/警告/規則關鍵字缺口)或指令本身跑失敗才出聲。
#
# 讀的東西沒變就不跑(2026-12-15 BL-520):兩支各經 scripts/tools/skip-when-inputs-unchanged.mjs 跑 ——
# 它在跑的時候記下該支實際讀到的檔、資料夾、模組與環境變數(從程式本身量,不手列),下一次 Stop 先比這些的指紋,
# 全都沒變就不跑、不出聲;有一個變了(含新增 / 刪掉檔)就照原樣跑、照原樣出聲。紀錄是功能狀態
# (_log-fire.sh「兩種寫入、兩道開關」):adapter 沒給 runtime root、GOVERNANCE_READ_ONLY=1(CI replay、hooks:test)、
# 或那支工具不在 → 照舊每次直接跑。取紀錄路徑的 python3 / git 是旁路(拿不到只是照舊直接跑),標 side channel。
# 權威仍是 CI 的 test:content-quality;量測與兩面對照 → governance/planning/2026-12-15-bl520-bl521-hook-latency.md。

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
RAW_OUTPUT=$(mktemp "${TMPDIR:-/tmp}/governance-repository-text.XXXXXX") || exit 0
trap 'rm -f "$RAW_OUTPUT"' EXIT HUP INT TERM

SKIP_TOOL="$PROJECT_DIR/scripts/tools/skip-when-inputs-unchanged.mjs"
SKIP_STATE=""
if [ -f "$SKIP_TOOL" ] && source "$(dirname "$0")/_log-fire.sh" 2>/dev/null; then
  SKIP_STATE=$(
    GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL=1
    export GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL
    STATE_DIR="$(governance_prepare_enforcement_state_dir 2>/dev/null)" || exit 0
    governance_runtime_file_path stop-repository-text-checks-inputs.json "$STATE_DIR" 2>/dev/null
  ) || SKIP_STATE=""
fi
# $1 = 紀錄裡的名稱,其餘 = 原本給 node 的參數
run_check() {
  local key="$1"
  shift
  if [ -n "$SKIP_STATE" ]; then
    node "$SKIP_TOOL" --state "$SKIP_STATE" --key "$key" -- "$@"
  else
    node "$@"
  fi
}

MESSAGES=""
add_message() {
  if [ -z "$MESSAGES" ]; then MESSAGES="$1"; else MESSAGES=$(printf '%s\n\n%s' "$MESSAGES" "$1"); fi
}

# 1) content quality(原 stop_audit_content_quality.sh)
run_check audit-content-quality "$PROJECT_DIR/scripts/gates/static/audit-content-quality.mjs" --check >"$RAW_OUTPUT" 2>&1
STATUS=$?
if [ "$STATUS" -ne 0 ]; then
  add_message "$(printf 'Content-quality Stop check execution failed (exit %s):\n%s' "$STATUS" "$(head -10 "$RAW_OUTPUT")")"
else
  OUTPUT=$(grep -m 10 -E '\[P[01]\]|⚠️' "$RAW_OUTPUT" || true)
  [ -n "$OUTPUT" ] && add_message "$(printf 'Content-quality Stop check:\n%s' "$OUTPUT")"
fi

# 2) canonical-rule extraction(原 stop_extract_canonical_rules.sh)
run_check extract-canonical-rules "$PROJECT_DIR/scripts/tools/extract-canonical-rules.mjs" >"$RAW_OUTPUT" 2>&1
STATUS=$?
if [ "$STATUS" -ne 0 ]; then
  add_message "$(printf 'Canonical-rule extraction Stop check execution failed (exit %s):\n%s' "$STATUS" "$(head -8 "$RAW_OUTPUT")")"
else
  OUTPUT=$(grep -m 8 -E 'GAPS|keywords missing' "$RAW_OUTPUT" || true)
  [ -n "$OUTPUT" ] && add_message "$(printf 'Canonical-rule extraction Stop check:\n%s' "$OUTPUT")"
fi

[ -z "$MESSAGES" ] && exit 0
ENCODED=$(printf '%s' "$MESSAGES" | jq -Rs .) || exit 0
printf '{"governanceContext":{"hookEventName":"Stop","message":%s}}\n' "$ENCODED"
