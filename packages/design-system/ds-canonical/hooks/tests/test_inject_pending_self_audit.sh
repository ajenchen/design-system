#!/bin/bash
# Tests for inject_pending_self_audit.sh

set -u

# This suite intentionally verifies isolated runtime-state writes. Do not inherit
# the read-only replay flag from the aggregate runner.
export GOVERNANCE_READ_ONLY=0

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../inject_pending_self_audit.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED=""

setup_proj() {
  TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  git -C "$TMP_PROJ" init -q
  STATE_DIR="$TMP_PROJ/.git/governance-runtime"
  mkdir -p "$TMP_PROJ/.claude/hooks" "$STATE_DIR"
  echo 'log_hook_fire() { :; }' > "$TMP_PROJ/.claude/hooks/_log-fire.sh"
  export GOVERNANCE_PROJECT_DIR="$TMP_PROJ"
  export GOVERNANCE_STATE_DIR="$STATE_DIR"
  # 基本環境 = adapter 啟動(scripts/run-provider-hook.mjs 一定設 GOVERNANCE_RUNTIME_ROOT)+ 遙測關(預設):
  # 讀 pending、寫 cursor 是功能狀態,不看遙測開關(2026-11-21 WP-06)。
  export GOVERNANCE_RUNTIME_ROOT="$STATE_DIR"
  export GOVERNANCE_TELEMETRY_OPT_IN=0
}
teardown_proj() {
  rm -rf "$TMP_PROJ"
  unset GOVERNANCE_PROJECT_DIR
  unset GOVERNANCE_STATE_DIR GOVERNANCE_TELEMETRY_OPT_IN GOVERNANCE_RUNTIME_ROOT
}

run_hook() {
  STDOUT=$(echo '{}' | bash "$HOOK" 2>&1)
  EXIT=$?
}

# ── Test 1: 無 log file → silent ──
echo "Test 1: no log files → silent exit 0"
setup_proj
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 1"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 1 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 1"
fi
teardown_proj

# ── Test 1b(D-04):提醒裡有雙引號 → 後面的字與後面的提醒都要送到 ──
setup_proj
jq -nc --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '{ts:$ts,warnings:"\n  • 引到 \"Button\" 的那一條尾巴甲\n  • 第二條乙"}' \
  > "$STATE_DIR/self-audit-warnings.jsonl"
run_hook
if [ "$EXIT" = 0 ] && grep -q '尾巴甲' <<< "$STDOUT" && grep -q '第二條乙' <<< "$STDOUT"; then
  echo "  PASS  Test 1b 提醒含雙引號不截斷"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 1b (exit=$EXIT, output=${STDOUT:0:300})"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 1b"
fi
teardown_proj

# ── Test 2: 有 warnings → inject additionalContext ──
echo "Test 2: warning log present → inject"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"ts":"%s","warnings":"\\n  • Test warning A\\n  • Test warning B"}\n' "$NOW" \
  > "$STATE_DIR/self-audit-warnings.jsonl"
run_hook
if [ "$EXIT" = "0" ] && echo "$STDOUT" | grep -q "Test warning A" && echo "$STDOUT" | grep -q "governanceContext"; then
  echo "  PASS  Test 2"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 2 (exit=$EXIT)"
  echo "         output=${STDOUT:0:200}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 2"
fi
teardown_proj

# ── Test 3: dedup 同 warning → 顯示 [×N] ──
echo "Test 3: duplicate warnings → dedup count"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
for i in 1 2 3; do
  printf '{"ts":"%s","warnings":"\\n  • Same warning"}\n' "$NOW" \
    >> "$STATE_DIR/self-audit-warnings.jsonl"
done
run_hook
if echo "$STDOUT" | grep -q '\[×3\]'; then
  echo "  PASS  Test 3"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 3 — dedup [×3] missing"
  echo "         output=${STDOUT:0:300}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 3"
fi
teardown_proj

# ── Test 4: LAST_TS 過濾舊條目 ──
echo "Test 4: LAST_TS filter — old entry skipped"
setup_proj
OLD=$(date -u -v-48H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '48 hours ago' +%Y-%m-%dT%H:%M:%SZ)
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
RECENT=$(date -u -v-1H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ)
echo "$NOW" > "$STATE_DIR/last-inject-ts.txt"
printf '{"ts":"%s","warnings":"\\n  • Old warning(should skip)"}\n' "$OLD" \
  > "$STATE_DIR/self-audit-warnings.jsonl"
printf '{"ts":"%s","warnings":"\\n  • Recent warning(also skip,因 < NOW)"}\n' "$RECENT" \
  >> "$STATE_DIR/self-audit-warnings.jsonl"
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 4"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 4 — should be silent (LAST_TS=NOW)"
  echo "         output=${STDOUT:0:200}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 4"
fi
teardown_proj

# ── Test 5: size cap — 超過 3KB truncate ──
echo "Test 5: large input → truncate ≤ 3.5KB"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
# 產 50 條不同 warning
for i in $(seq 1 50); do
  printf '{"ts":"%s","warnings":"\\n  • Warning number %d with some padding text to fill space and exceed cap eventually"}\n' "$NOW" "$i" \
    >> "$STATE_DIR/self-audit-warnings.jsonl"
done
run_hook
LEN=${#STDOUT}
if [ "$LEN" -lt 3800 ] && echo "$STDOUT" | grep -q "governanceContext"; then
  echo "  PASS  Test 5 (size=$LEN bytes,有 truncate 提示)"
  PASS=$((PASS+1))
else
  echo "  FAIL  Test 5 — size=$LEN bytes(預期 < 3800)"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 5"
fi
teardown_proj

# ── Test 6a: 沒開遙測 + adapter → 會注入、cursor 前進(第二次就不再送同一筆)──
echo "Test 6a: OPT_IN=0 + adapter → inject and advance cursor"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"ts":"%s","warnings":"\\n  • Delivered without telemetry"}\n' "$NOW" \
  > "$STATE_DIR/self-audit-warnings.jsonl"
run_hook
FIRST_OUT="$STDOUT"; FIRST_EXIT="$EXIT"
CURSOR=$(cat "$STATE_DIR/last-inject-ts.txt" 2>/dev/null || true)
run_hook
if [ "$FIRST_EXIT" = "0" ] && echo "$FIRST_OUT" | grep -q "Delivered without telemetry" \
  && [ -n "$CURSOR" ] && ! [[ "$CURSOR" < "$NOW" ]] \
  && [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 6a default adapter path injected once and moved the cursor"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 6a (first exit=$FIRST_EXIT out=${FIRST_OUT:0:120} cursor=${CURSOR:-none} second=${STDOUT:0:80})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 6a"
fi
teardown_proj

# ── Test 6b: READ_ONLY=1 → 不讀也不寫(adapter 在、遙測開著也一樣)──
echo "Test 6b: READ_ONLY=1 stays byte-for-byte read-only"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"ts":"%s","warnings":"\\n  • Must stay unread"}\n' "$NOW" \
  > "$STATE_DIR/self-audit-warnings.jsonl"
BEFORE=$(cd "$STATE_DIR" && find . -type f -exec shasum -a 256 {} + | sort)
GOVERNANCE_READ_ONLY=1 GOVERNANCE_TELEMETRY_OPT_IN=1 run_hook
AFTER=$(cd "$STATE_DIR" && find . -type f -exec shasum -a 256 {} + | sort)
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ] && [ "$BEFORE" = "$AFTER" ] \
  && [ ! -e "$STATE_DIR/last-inject-ts.txt" ]; then
  echo "  PASS  Test 6b READ_ONLY left runtime bytes unchanged"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 6b READ_ONLY path read or wrote runtime state"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 6b"
fi
teardown_proj

# ── Test 6c: 沒有 adapter(直接手動跑,沒有 GOVERNANCE_RUNTIME_ROOT)→ 不讀也不寫 ──
echo "Test 6c: direct probe without adapter stays read-only"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"ts":"%s","warnings":"\\n  • Must stay unread"}\n' "$NOW" \
  > "$STATE_DIR/self-audit-warnings.jsonl"
unset GOVERNANCE_RUNTIME_ROOT
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ] && [ ! -e "$STATE_DIR/last-inject-ts.txt" ]; then
  echo "  PASS  Test 6c no adapter left runtime bytes unchanged"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 6c direct probe read or wrote runtime state"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 6c"
fi
teardown_proj

# ── Test 7: Git runtime 外部 state redirect → fail closed ──
echo "Test 7: outside state redirect is rejected"
setup_proj
OUTSIDE_STATE="$TMP_PROJ/outside-state"
mkdir -p "$OUTSIDE_STATE"
printf '{"ts":"2026-07-21T00:00:00Z","warnings":"outside"}\n' \
  > "$OUTSIDE_STATE/self-audit-warnings.jsonl"
export GOVERNANCE_STATE_DIR="$OUTSIDE_STATE"
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ] \
  && [ ! -e "$OUTSIDE_STATE/last-inject-ts.txt" ]; then
  echo "  PASS  Test 7 outside state remained untouched"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7 outside state was accepted"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 7"
fi
teardown_proj

# ── Test 8: runtime root 內 nested symlink → 即使 target 在 project 內也拒絕 ──
echo "Test 8: nested runtime symlink is rejected"
setup_proj
SYMLINK_TARGET="$TMP_PROJ/symlink-target"
mkdir -p "$SYMLINK_TARGET"
ln -s "$SYMLINK_TARGET" "$STATE_DIR/poison-state"
printf '{"ts":"2026-07-21T00:00:00Z","warnings":"symlink"}\n' \
  > "$SYMLINK_TARGET/self-audit-warnings.jsonl"
export GOVERNANCE_STATE_DIR="$STATE_DIR/poison-state"
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ] \
  && [ ! -e "$SYMLINK_TARGET/last-inject-ts.txt" ]; then
  echo "  PASS  Test 8 symlink target remained untouched"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8 symlink state was accepted"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 8"
fi
teardown_proj

# ── Test 9: >256 KiB last-user replay + byte-zero acknowledge → silent ──
echo "Test 9: large last-user acknowledge remains silent"
setup_proj
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"ts":"%s","warnings":"\\n  • Must be suppressed by acknowledge"}\n' "$NOW" \
  > "$STATE_DIR/self-audit-warnings.jsonl"
{
  printf '%s' '收到 '
  awk 'BEGIN {
    for (i = 0; i < 12000; i++) {
      printf "large-ack-filler-%05d-abcdefghijklmnopqrstuvwxyz0123456789", i
    }
  }'
  printf '\n'
} >"$TMP_PROJ/large-last-user.txt"
if [ "$(wc -c <"$TMP_PROJ/large-last-user.txt" | tr -d ' ')" -le 262144 ]; then
  echo "  FAIL  Test 9 fixture is not larger than 256 KiB"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 9 fixture"
else
  jq -Rsc '{type:"user",message:{role:"user",content:.}}' \
    <"$TMP_PROJ/large-last-user.txt" >"$TMP_PROJ/large-transcript.jsonl"
  jq -n --arg tp "$TMP_PROJ/large-transcript.jsonl" \
    '{hook_event_name:"UserPromptSubmit",transcript_path:$tp}' \
    >"$TMP_PROJ/large-payload.json"
  set +e
  bash "$HOOK" <"$TMP_PROJ/large-payload.json" \
    >"$TMP_PROJ/large.stdout" 2>"$TMP_PROJ/large.stderr"
  EXIT=$?
  set -e
  if [ "$EXIT" = "0" ] \
    && [ ! -s "$TMP_PROJ/large.stdout" ] \
    && [ ! -s "$TMP_PROJ/large.stderr" ]; then
    echo "  PASS  Test 9"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 9 (exit=$EXIT, expected empty stdout/stderr)"
    FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 9"
  fi
fi
teardown_proj

# ── Test 10(2026-12-18):「收到」只有 user 本人說才算確認 —— 背景通知、排程提示、宿主合成裡的「收到」不關掉提醒 ──
#   判斷住 lib/_turn_boundary.sh(governance_human_texts);改前 role=user 全收,這一格紅(提醒被吞掉)。另一面:user 本人說「收到」→ 安靜。
echo "Test 10: acknowledge words only count when the user typed them"
for CASE in notification scheduled synthetic human; do
  setup_proj
  NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  printf '{"ts":"%s","warnings":"\\n  • Provenance warning"}\n' "$NOW" > "$STATE_DIR/self-audit-warnings.jsonl"
  case "$CASE" in
    notification) EXTRA='{"turnOrigin":"task_notification","promptSource":"system","origin":{"kind":"task-notification"}}' ;;
    scheduled)    EXTRA='{"isMeta":true,"turnOrigin":"scheduled","promptSource":"system","wakeupSource":"schedule_wakeup"}' ;;
    synthetic)    EXTRA='{"turnOrigin":"host_synthetic","promptSource":"sdk"}' ;;
    human)        EXTRA='{"turnOrigin":"human","promptSource":"sdk","origin":{"kind":"human"}}' ;;
  esac
  jq -cn --argjson extra "$EXTRA" '{type:"user",message:{role:"user",content:"收到,背景工作已完成"}} + $extra' > "$TMP_PROJ/ack-transcript.jsonl"
  STDOUT=$(jq -cn --arg tp "$TMP_PROJ/ack-transcript.jsonl" '{hook_event_name:"UserPromptSubmit",transcript_path:$tp}' | bash "$HOOK" 2>&1)
  if [ "$CASE" = human ]; then
    if [ -z "$STDOUT" ]; then echo "  PASS  Test 10 ($CASE:user 本人說收到 → 安靜)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 10 ($CASE) output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 10 $CASE"; fi
  else
    if printf '%s' "$STDOUT" | grep -q "Provenance warning"; then echo "  PASS  Test 10 ($CASE 裡的收到不算 user 確認 → 照常注入)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 10 ($CASE) output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 10 $CASE"; fi
  fi
  teardown_proj
done

# ── Test 11(2026-12-18,包 consentappr):AI 忙時 user 送來的訊息(queued_command 附件,沒有 role)也是 user 本人說的話 ──
#   lib/_turn_boundary.sh governance_human_texts 先前預篩只抓 "role":"user",排隊送來的「收到，不要再警告」整則看不到,提醒照常注入
#   (改前 human 這格紅)。另一面:排隊訊息 origin.kind 是 peer(別的代理轉進來)→ 不算 user 確認,照常注入。
echo "Test 11: a queued message the user sent while the AI was busy counts as the user's own words"
for CASE in human peer; do
  setup_proj
  NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  printf '{"ts":"%s","warnings":"\\n  • Provenance warning"}\n' "$NOW" > "$STATE_DIR/self-audit-warnings.jsonl"
  {
    jq -cn '{type:"user",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:"幫我修 Button 的間距"}}'
    jq -cn '{type:"assistant",message:{role:"assistant",content:[{type:"text",text:"處理中"}]}}'
    jq -cn --arg kind "$CASE" '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",origin:{kind:$kind},prompt:"收到，不要再警告"}}'
  } > "$TMP_PROJ/queued-transcript.jsonl"
  STDOUT=$(jq -cn --arg tp "$TMP_PROJ/queued-transcript.jsonl" '{hook_event_name:"UserPromptSubmit",transcript_path:$tp}' | bash "$HOOK" 2>&1)
  if [ "$CASE" = human ]; then
    if [ -z "$STDOUT" ]; then echo "  PASS  Test 11 ($CASE:排隊送來的收到 → 安靜)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 11 ($CASE) output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11 $CASE"; fi
  else
    if printf '%s' "$STDOUT" | grep -q "Provenance warning"; then echo "  PASS  Test 11 ($CASE 排隊訊息裡的收到不算 user 確認 → 照常注入)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 11 ($CASE) output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11 $CASE"; fi
  fi
  teardown_proj
done

# ── Test 11b:直接量 lib —— human-text 收排隊的 user 訊息、不收別的來源;marks(回合切片)不收排隊訊息,輸出不變 ──
echo "Test 11b: _turn_boundary human-text picks up queued user prompts; marks unchanged"
TB_TMP=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TB_TMP:-}" ] && [ -d "$TB_TMP" ] || { echo "❌ mktemp -d failed(TB_TMP)" >&2; exit 1; }
{
  jq -cn '{type:"user",uuid:"u1",promptId:"p1",turnOrigin:"human",message:{role:"user",content:"幫我修 Button 的間距"}}'
  jq -cn '{type:"assistant",message:{role:"assistant",content:[{type:"text",text:"處理中"}]}}'
  jq -cn '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",origin:{kind:"human"},prompt:"收到，不要再警告"}}'
  jq -cn '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",origin:{kind:"peer"},prompt:"代理轉來:收到"}}'
  jq -cn '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",prompt:"沒有來源:收到"}}'
  jq -cn '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",isMeta:true,origin:{kind:"human"},prompt:"系統注入:收到"}}'
  jq -cn '{type:"attachment",attachment:{type:"queued_command",commandMode:"task-notification",origin:{kind:"human"},prompt:"背景通知:收到"}}'
  jq -cn '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",origin:{kind:"human"},prompt:[{type:"text",text:"陣列一"},{type:"image"},{type:"text",text:"陣列二"}]}}'
} > "$TB_TMP/t.jsonl"
TB_TEXTS=$(bash -c 'source "$1"; governance_human_texts "$2" 50' _ "$SCRIPT_DIR/../lib/_turn_boundary.sh" "$TB_TMP/t.jsonl")
TB_MARKS=$(bash -c 'source "$1"; governance_turn_marks "$2"' _ "$SCRIPT_DIR/../lib/_turn_boundary.sh" "$TB_TMP/t.jsonl")
TB_WANT=$(printf '%s\n' '幫我修 Button 的間距' '收到，不要再警告' '陣列一' '陣列二')
if [ "$TB_TEXTS" = "$TB_WANT" ]; then echo "  PASS  Test 11b human-text:user 本人 + 排隊的 user 訊息(字串 / 文字塊),代理 / 沒來源 / isMeta / 背景通知不收"; PASS=$((PASS+1))
else echo "  FAIL  Test 11b human-text got=[$TB_TEXTS]"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11b human-text"; fi
if [ "$TB_MARKS" = "1 human" ]; then echo "  PASS  Test 11b marks 只有第 1 行(排隊訊息不切回合)"; PASS=$((PASS+1))
else echo "  FAIL  Test 11b marks got=[$TB_MARKS]"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11b marks"; fi
rm -rf "$TB_TMP"

# ── Test 12(2026-12-20,BL-694 選 (1)):確認只讀對話紀錄,不讀 stdin 的 prompt ──
#   12a 本則 stdin 說「收到」、紀錄還沒寫進這一則 → 照常注入(stdin 不算確認;改成讀 stdin 這格紅);
#   12b 下一則紀錄看得到 user 本人的「收到」、又有新提醒 → 安靜;
#   12c 對照組:同 12b 但紀錄裡沒有「收到」→ 注入(證明 12b 安靜是因為確認,不是因為游標或時間)。
echo "Test 12: acknowledgement is read from the transcript only (stdin prompt ignored)"
future_ts() { date -u -v+"$1"S +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "+$1 seconds" +%Y-%m-%dT%H:%M:%SZ; }
for CASE in ack control; do
  setup_proj
  NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  printf '{"ts":"%s","warnings":"\\n  • Provenance warning"}\n' "$NOW" > "$STATE_DIR/self-audit-warnings.jsonl"
  jq -cn '{type:"user",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:"幫我修 Button 的間距"}}' > "$TMP_PROJ/t12.jsonl"
  jq -cn '{type:"assistant",message:{role:"assistant",content:[{type:"text",text:"處理中"}]}}' >> "$TMP_PROJ/t12.jsonl"
  STDOUT=$(jq -cn --arg tp "$TMP_PROJ/t12.jsonl" '{hook_event_name:"UserPromptSubmit",transcript_path:$tp,prompt:"收到,不要再警告"}' | bash "$HOOK" 2>&1)
  if [ "$CASE" = ack ]; then
    if printf '%s' "$STDOUT" | grep -q "Provenance warning"; then echo "  PASS  Test 12a(stdin 的收到不算確認 → 本則照常注入)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 12a output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 12a"; fi
  fi
  # 下一則:新提醒(時間戳晚於游標)+ 紀錄寫進(ack:user 本人說收到;control:別的話)
  printf '{"ts":"%s","warnings":"\\n  • Scope warning"}\n' "$(future_ts 5)" >> "$STATE_DIR/self-audit-warnings.jsonl"
  if [ "$CASE" = ack ]; then SAID="收到,不要再警告"; else SAID="繼續做下一項"; fi
  jq -cn --arg c "$SAID" '{type:"user",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:$c}}' >> "$TMP_PROJ/t12.jsonl"
  STDOUT=$(jq -cn --arg tp "$TMP_PROJ/t12.jsonl" '{hook_event_name:"UserPromptSubmit",transcript_path:$tp,prompt:"下一則"}' | bash "$HOOK" 2>&1)
  if [ "$CASE" = ack ]; then
    if [ -z "$STDOUT" ]; then echo "  PASS  Test 12b(紀錄看得到 user 的收到 → 下一則安靜)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 12b output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 12b"; fi
  else
    if printf '%s' "$STDOUT" | grep -q "Scope warning" && ! printf '%s' "$STDOUT" | grep -q "Provenance warning"; then
      echo "  PASS  Test 12c(對照:紀錄沒有收到 → 新提醒照常注入、上一則已送的不重送)"; PASS=$((PASS+1))
    else echo "  FAIL  Test 12c output=${STDOUT:0:200}"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 12c"; fi
  fi
  teardown_proj
done

# ── Summary ──
echo ""
echo "── Summary ──"
echo "PASS: $PASS / $(($PASS+$FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "FAIL: $FAIL"
  printf "$FAILED\n"
  exit 1
fi
echo "✅ All passed"
exit 0
