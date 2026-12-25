#!/bin/bash
# Tests for stop_passive_logging.sh — Stop hook orchestrator(3 internal rules:harvest_corrections / capture_metrics / infra_best_practice_score;
#   tsc_sanity 2026-10-07 退役、governance_drift 2026-12-05 退役)
#
# 1–11:orchestrator smoke(all rules passive:silent log to Git-owned governance runtime state,no stderr / no exit non-zero)。
# 12–14(2026-11-21 WP-06):功能狀態(R2 / R5)不看遙測開關、遙測段落(R3)照舊要 opt-in、READ_ONLY 唯讀。
#   原 15–16(R4 的 spec 上限讀共用表)隨 R4 於 2026-12-05 退役移除:同一張表的同一支函式
#   governance_size_spec_overruns 仍由 test_stop_self_audit.sh 110–112 守;R4 不再寫東西由 test_stop_governance_drift_check.sh 守。
# 17–18(WP-06 審查必修 3):R5 去重 —— 同樣的低分維度連續兩回合只注入一次;回到門檻以上再掉下來會重新提醒。
# 19(BL-498):登記表裡本支是 Stop 的單獨一組,生成的 Stop 設定沒有 async(檔頭「登記成 Stop 的獨立一組」)。
#
# 2026-05-23 ship per Phase D4 sub-threshold cleanup(15+1 hook tests batch)。

set -u

# This suite explicitly exercises isolated runtime-state writes(opt-in telemetry and adapter-admitted
# enforcement state). Do not inherit the aggregate runner's read-only replay flag.
export GOVERNANCE_READ_ONLY=0

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../stop_passive_logging.sh"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

run_hook() {
  local payload="$1"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (exit=$EXIT, stdout='$STDOUT_TEXT', stderr='$STDERR_TEXT')"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_exit_0() {
  local name="$1"
  if [ "$EXIT" = "0" ]; then
    echo "  PASS  $name (exit 0)"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit 0, got $EXIT)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== stop_passive_logging tests(orchestrator smoke)==="

# 1. bash -n syntax check
bash -n "$HOOK"
if [ $? = 0 ]; then echo "  PASS  1. syntax OK"; PASS=$((PASS+1)); else echo "  FAIL  1. syntax broke"; FAIL=$((FAIL+1)); fi

# 2. empty JSON input → exit 0 silent
run_hook '{}'
expect_exit_0 "2. empty JSON input → exit 0"

# 3. session_id only → exit 0
run_hook '{"session_id":"test-session-abc"}'
expect_exit_0 "3. session_id input → exit 0"

# 4. transcript_path nonexistent → exit 0(graceful)
run_hook '{"transcript_path":"/tmp/nonexistent-test-transcript.jsonl","session_id":"test"}'
expect_exit_0 "4. nonexistent transcript → exit 0 graceful"

# 5. invalid JSON → exit 0(jq fail handled)
run_hook 'not-valid-json'
expect_exit_0 "5. malformed JSON input → exit 0"

# 6. valid empty transcript → exit 0
TMP_TRANSCRIPT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
echo '' > "$TMP_TRANSCRIPT"
run_hook "{\"transcript_path\":\"$TMP_TRANSCRIPT\",\"session_id\":\"test\"}"
rm -f "$TMP_TRANSCRIPT"
expect_exit_0 "6. empty transcript file → exit 0"

# 7. realistic Stop event payload → exit 0(R3 capture_metrics may write log file,but exit 0 invariant)
TMP_TRANSCRIPT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
cat > "$TMP_TRANSCRIPT" << 'EOF'
{"type":"user","message":{"role":"user","content":"test"}}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"reply"}]}}
EOF
run_hook "{\"transcript_path\":\"$TMP_TRANSCRIPT\",\"session_id\":\"test-smoke\"}"
rm -f "$TMP_TRANSCRIPT"
expect_exit_0 "7. realistic Stop event payload → exit 0"

# 8. Provider-neutral metrics must consume registry-declared instruction/skill paths only.
TMP_PROJECT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJECT:-}" ] && [ -d "$TMP_PROJECT" ] || { echo "❌ mktemp -d failed(TMP_PROJECT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJECT/.agents/skills/demo" "$TMP_PROJECT/.claude/skills"
yes 'shared governance line' | head -601 > "$TMP_PROJECT/AGENTS.md"
printf '# skill\n' > "$TMP_PROJECT/.agents/skills/demo/SKILL.md"
for i in 1 2 3 4 5; do mkdir -p "$TMP_PROJECT/.claude/skills/poison-$i"; printf '# poison\n' > "$TMP_PROJECT/.claude/skills/poison-$i/SKILL.md"; done
(cd "$TMP_PROJECT" && git init -q && git add AGENTS.md .claude/skills/poison-1/SKILL.md && GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t git commit -q -m init)
printf '# tracked poison changed\n' >> "$TMP_PROJECT/.claude/skills/poison-1/SKILL.md"
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_TELEMETRY_OPT_IN=1 \
  run_hook '{"session_id":"provider-paths"}'
METRIC="$TMP_PROJECT/.git/governance-runtime/metric-snapshots.jsonl"
if [ "$EXIT" = "0" ] && [ -f "$METRIC" ] \
  && [ "$(tail -1 "$METRIC" | jq -r '.instruction_lines')" = "601" ] \
  && [ "$(tail -1 "$METRIC" | jq -r '.skills_total')" = "1" ] \
  && [ ! -f "$TMP_PROJECT/.git/governance-runtime/governance-drift.jsonl" ]; then
  echo "  PASS  8. Codex metrics ignore poisoned .claude paths(and the retired R4 writes no drift log)"; PASS=$((PASS+1))
else
  echo "  FAIL  8. provider-neutral metric paths (exit=$EXIT metric=$(tail -1 "$METRIC" 2>/dev/null))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 8. provider-neutral metric paths"
fi
rm -rf "$TMP_PROJECT"

# 9. A new concrete provider needs registry fixture data,not a hook-code branch.
TMP_PROJECT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJECT:-}" ] && [ -d "$TMP_PROJECT" ] || { echo "❌ mktemp -d failed(TMP_PROJECT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
FIXTURE_CORPUS="$TMP_PROJECT/corpus"
mkdir -p "$FIXTURE_CORPUS" "$TMP_PROJECT/.orion/workflows/demo"
printf '# Orion\nrule\n' > "$TMP_PROJECT/ORION.md"
printf '# shared\n' > "$TMP_PROJECT/AGENTS.md"
printf '# workflow\n' > "$TMP_PROJECT/.orion/workflows/demo/WORKFLOW.md"
cat > "$FIXTURE_CORPUS/providers.json" <<'EOF'
{
  "canonical":{
    "roots":{
      "hooks":"canonical/hooks","skills":"canonical/skills","contextForkAgents":"canonical/agents",
      "commands":"canonical/commands","rules":"canonical/rules","references":"canonical/references"
    },
    "materializers":{"skillViews":{"markdown-workflows-directory-v1":{"entryFile":"WORKFLOW.md"}}}
  },
  "providers":[{
    "id":"orion","instructionEntry":"ORION.md","sharedInstructionEntry":"AGENTS.md",
    "skillDirectory":".orion/workflows",
    "adapter":{"repositoryManagedTrees":{},"skillView":{"materializerId":"markdown-workflows-directory-v1"}}
  }]
}
EOF
(cd "$TMP_PROJECT" && git init -q && git add ORION.md AGENTS.md && GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t git commit -q -m init)
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_CORPUS_ROOT="$FIXTURE_CORPUS" \
  GOVERNANCE_PROVIDER_REGISTRY=providers.json GOVERNANCE_PROVIDER=orion GOVERNANCE_TELEMETRY_OPT_IN=1 \
  run_hook '{"session_id":"future-provider-paths"}'
METRIC="$TMP_PROJECT/.git/governance-runtime/metric-snapshots.jsonl"
if [ "$EXIT" = "0" ] && [ -f "$METRIC" ] \
  && [ "$(tail -1 "$METRIC" | jq -r '.instruction_lines')" = "3" ] \
  && [ "$(tail -1 "$METRIC" | jq -r '.skills_total')" = "1" ]; then
  echo "  PASS  9. future-provider passive metrics are registry-driven"; PASS=$((PASS+1))
else
  echo "  FAIL  9. future-provider passive metrics (exit=$EXIT metric=$(tail -1 "$METRIC" 2>/dev/null))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 9. future-provider passive metrics"
fi
rm -rf "$TMP_PROJECT"

# 10. Without an adapter-provided runtime root and without telemetry opt-in, nothing is written.
TMP_PROJECT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJECT:-}" ] && [ -d "$TMP_PROJECT" ] || { echo "❌ mktemp -d failed(TMP_PROJECT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJECT/.agents/skills/demo"
printf '# shared\n' > "$TMP_PROJECT/AGENTS.md"
(cd "$TMP_PROJECT" && git init -q)
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex \
  run_hook '{"session_id":"read-only-default"}'
if [ "$EXIT" = "0" ] && [ ! -e "$TMP_PROJECT/.git/governance-runtime" ]; then
  echo "  PASS  10. no adapter + no opt-in creates no runtime bytes"; PASS=$((PASS+1))
else
  echo "  FAIL  10. default execution created runtime bytes"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 10. telemetry default"
fi
rm -rf "$TMP_PROJECT"

# 11. A nested symlink cannot redirect any passive log outside Git runtime.
TMP_PROJECT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJECT:-}" ] && [ -d "$TMP_PROJECT" ] || { echo "❌ mktemp -d failed(TMP_PROJECT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJECT/.agents/skills/demo" "$TMP_PROJECT/symlink-target"
printf '# shared\n' > "$TMP_PROJECT/AGENTS.md"
(cd "$TMP_PROJECT" && git init -q)
RUNTIME_ROOT="$TMP_PROJECT/.git/governance-runtime"
mkdir -p "$RUNTIME_ROOT"
ln -s "$TMP_PROJECT/symlink-target" "$RUNTIME_ROOT/poison-state"
printf 'sentinel\n' > "$TMP_PROJECT/symlink-target/sentinel.txt"
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_STATE_DIR="$RUNTIME_ROOT/poison-state" \
  GOVERNANCE_PROVIDER=codex GOVERNANCE_TELEMETRY_OPT_IN=1 \
  run_hook '{"session_id":"symlink-poison"}'
if [ "$EXIT" = "0" ] \
  && [ "$(find "$TMP_PROJECT/symlink-target" -type f | wc -l | tr -d ' ')" = "1" ] \
  && [ "$(cat "$TMP_PROJECT/symlink-target/sentinel.txt")" = "sentinel" ]; then
  echo "  PASS  11. nested symlink target remained untouched"; PASS=$((PASS+1))
else
  echo "  FAIL  11. nested symlink state was accepted or mutated"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 11. symlink poison"
fi
rm -rf "$TMP_PROJECT"

# 12–14:功能狀態 vs 遙測(_log-fire.sh「兩種寫入、兩道開關」)。adapter 一定設 GOVERNANCE_RUNTIME_ROOT,遙測預設關。
passive_fixture() {
  TMP_PROJECT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJECT:-}" ] && [ -d "$TMP_PROJECT" ] || { echo "❌ mktemp -d failed(TMP_PROJECT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  mkdir -p "$TMP_PROJECT/.agents/skills/demo" "$TMP_PROJECT/scripts/tools"
  printf '# shared\n' > "$TMP_PROJECT/AGENTS.md"
  (cd "$TMP_PROJECT" && git init -q && git add AGENTS.md && GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t git commit -q -m init)
  RUNTIME_ROOT="$TMP_PROJECT/.git/governance-runtime"
  # R5 的評分程式換成固定輸出(70 分、一維 60 分 → 兩個觸發條件都成立);正式的在 scripts/tools/score-infra-best-practice.mjs
  printf '%s\n' "process.stdout.write(JSON.stringify({finalScore:70,dimensions:[{dim:'D9 fixture',score:60,value:'v'}]}))" \
    > "$TMP_PROJECT/scripts/tools/score-infra-best-practice.mjs"
  TRANSCRIPT_FIXTURE="$TMP_PROJECT/transcript.jsonl"
  printf '%s\n' '{"type":"user","message":{"role":"user","content":"這樣不對,應該先跑測試"}}' > "$TRANSCRIPT_FIXTURE"
}

# 12. R2 糾正收集 + R5 評分 = 功能狀態:沒開遙測、有 adapter → 照寫;R3 是遙測 → 不寫(R4 已退役,也不會留 .stop-drift-last-head)。
passive_fixture
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
  GOVERNANCE_TELEMETRY_OPT_IN=0 \
  run_hook "{\"transcript_path\":\"$TRANSCRIPT_FIXTURE\",\"session_id\":\"wp06-r2\"}"
if [ "$EXIT" = "0" ] && [ -f "$RUNTIME_ROOT/user-corrections.jsonl" ] \
  && [ "$(jq -r '.session' "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null)" = "wp06-r2" ] \
  && [ ! -e "$RUNTIME_ROOT/metric-snapshots.jsonl" ] && [ ! -e "$RUNTIME_ROOT/.stop-drift-last-head" ]; then
  echo "  PASS  12. R2 writes corrections with OPT_IN=0 under an adapter;telemetry rules stay off"; PASS=$((PASS+1))
else
  echo "  FAIL  12. R2 enforcement write (exit=$EXIT files=$(ls -A "$RUNTIME_ROOT" 2>/dev/null | tr '\n' ' '))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 12. R2 enforcement write"
fi
# 13. 同一次執行:R5 的 score-history.jsonl(inject_pending_self_audit.sh 下一回合讀)也寫了。
if [ -f "$RUNTIME_ROOT/score-history.jsonl" ] \
  && [ "$(jq -r '.score' "$RUNTIME_ROOT/score-history.jsonl" 2>/dev/null)" = "70" ] \
  && grep -q 'D9 fixture' "$RUNTIME_ROOT/score-history.jsonl"; then
  echo "  PASS  13. R5 writes score-history with OPT_IN=0 under an adapter"; PASS=$((PASS+1))
else
  echo "  FAIL  13. R5 enforcement write (score-history=$(cat "$RUNTIME_ROOT/score-history.jsonl" 2>/dev/null))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 13. R5 enforcement write"
fi
rm -rf "$TMP_PROJECT"

# 14. READ_ONLY=1(CI replay、hooks:test)→ adapter 在、遙測開著也一個 byte 都不寫。
passive_fixture
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
  GOVERNANCE_TELEMETRY_OPT_IN=1 GOVERNANCE_READ_ONLY=1 \
  run_hook "{\"transcript_path\":\"$TRANSCRIPT_FIXTURE\",\"session_id\":\"wp06-ro\"}"
if [ "$EXIT" = "0" ] && [ ! -e "$RUNTIME_ROOT" ]; then
  echo "  PASS  14. READ_ONLY=1 creates no runtime bytes even with adapter + opt-in"; PASS=$((PASS+1))
else
  echo "  FAIL  14. READ_ONLY wrote runtime bytes ($(ls -A "$RUNTIME_ROOT" 2>/dev/null | tr '\n' ' '))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14. READ_ONLY"
fi
rm -rf "$TMP_PROJECT"

# 14b(2026-12-18):R2 只收 user 本人說的話(lib/_turn_boundary.sh governance_human_texts)。子代理交件報告、排程提示、
#     背景通知、宿主合成的提醒裡有「不對 / 應該」也不是 user 的糾正(改前 select(.type=="user") 全收 → 這格紅;
#     session 4bd070fa 真實的 user-corrections.jsonl 那筆 sample 就是子代理報告)。另一面:同一份紀錄再加一則 user 打的 → 照收、只收那一則。
passive_fixture
{
  printf '%s\n' '{"type":"user","isMeta":true,"origin":{"kind":"task-notification"},"turnOrigin":"task_notification","message":{"role":"user","content":"<task-notification>子代理報告:這樣不對,應該先跑測試</task-notification>"}}'
  printf '%s\n' '{"type":"user","isMeta":true,"promptSource":"system","turnOrigin":"scheduled","wakeupSource":"schedule_wakeup","message":{"role":"user","content":"排程巡檢:不要停工,應該先讀筆記"}}'
  printf '%s\n' '{"type":"user","promptSource":"sdk","turnOrigin":"host_synthetic","message":{"role":"user","content":"宿主提醒:不要忘了推播,應該要說明"}}'
  printf '%s\n' '{"type":"user","turnOrigin":"task_notification","promptSource":"system","message":{"role":"user","content":"背景工作做完:結果不對,應該重跑"}}'
} > "$TRANSCRIPT_FIXTURE"
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
  GOVERNANCE_TELEMETRY_OPT_IN=0 \
  run_hook "{\"transcript_path\":\"$TRANSCRIPT_FIXTURE\",\"session_id\":\"prov-r2\"}"
if [ "$EXIT" = "0" ] && [ ! -e "$RUNTIME_ROOT/user-corrections.jsonl" ]; then
  echo "  PASS  14b. R2 ignores correction words in subagent reports / scheduled prompts / notifications / host reminders"; PASS=$((PASS+1))
else
  echo "  FAIL  14b. R2 harvested non-user text ($(cat "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null | head -c 300))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14b. R2 non-user text"
fi
printf '%s\n' '{"type":"user","promptSource":"sdk","turnOrigin":"human","origin":{"kind":"human"},"message":{"role":"user","content":"這樣不對,應該先跑測試"}}' >> "$TRANSCRIPT_FIXTURE"
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
  GOVERNANCE_TELEMETRY_OPT_IN=0 \
  run_hook "{\"transcript_path\":\"$TRANSCRIPT_FIXTURE\",\"session_id\":\"prov-r2\"}"
if [ "$EXIT" = "0" ] && [ "$(jq -r '.count' "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null)" = "1" ] \
  && [ "$(jq -r '.sample' "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null)" = "這樣不對,應該先跑測試" ]; then
  echo "  PASS  14b. R2 still harvests the user's own correction (only that one)"; PASS=$((PASS+1))
else
  echo "  FAIL  14b. R2 user correction ($(cat "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null | head -c 300))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14b. R2 user correction"
fi
rm -rf "$TMP_PROJECT"

# 14c(2026-12-18,包 consentappr):AI 忙時 user 送來的糾正(queued_command 附件,沒有 role)也是 user 本人說的話 → 收。
#     lib/_turn_boundary.sh governance_human_texts 先前預篩只抓 "role":"user",這則整則看不到(改前這格紅:沒有 user-corrections.jsonl)。
#     另一面:排隊訊息 origin.kind 是 peer(別的代理轉進來)→ 不收。
passive_fixture
{
  printf '%s\n' '{"type":"user","turnOrigin":"human","origin":{"kind":"human"},"message":{"role":"user","content":"幫我修 Button 的間距"}}'
  printf '%s\n' '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"處理中"}]}}'
  printf '%s\n' '{"type":"attachment","attachment":{"type":"queued_command","commandMode":"prompt","origin":{"kind":"peer"},"prompt":"代理轉來:這樣不對,應該重跑"}}'
} > "$TRANSCRIPT_FIXTURE"
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
  GOVERNANCE_TELEMETRY_OPT_IN=0 \
  run_hook "{\"transcript_path\":\"$TRANSCRIPT_FIXTURE\",\"session_id\":\"queued-r2\"}"
if [ "$EXIT" = "0" ] && [ ! -e "$RUNTIME_ROOT/user-corrections.jsonl" ]; then
  echo "  PASS  14c. R2 ignores a queued message relayed by another agent (origin.kind peer)"; PASS=$((PASS+1))
else
  echo "  FAIL  14c. R2 harvested a peer queued message ($(cat "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null | head -c 300))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14c. R2 peer queued"
fi
printf '%s\n' '{"type":"attachment","attachment":{"type":"queued_command","commandMode":"prompt","origin":{"kind":"human"},"prompt":"這樣不對,應該先跑測試"}}' >> "$TRANSCRIPT_FIXTURE"
GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
  GOVERNANCE_TELEMETRY_OPT_IN=0 \
  run_hook "{\"transcript_path\":\"$TRANSCRIPT_FIXTURE\",\"session_id\":\"queued-r2\"}"
if [ "$EXIT" = "0" ] && [ "$(jq -r '.count' "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null)" = "1" ] \
  && [ "$(jq -r '.sample' "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null)" = "這樣不對,應該先跑測試" ]; then
  echo "  PASS  14c. R2 harvests the correction the user sent while the AI was busy (queued_command)"; PASS=$((PASS+1))
else
  echo "  FAIL  14c. R2 queued user correction ($(cat "$RUNTIME_ROOT/user-corrections.jsonl" 2>/dev/null | head -c 300))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14c. R2 queued user correction"
fi
rm -rf "$TMP_PROJECT"

# 15–16:2026-12-05 隨 R4 退役移除(見檔頭);編號保留空缺,17 起不改號。

# 17–18(WP-06 審查必修 3):R5 去重。R5 改成功能狀態後,長期低分的維度(例:D8a Hook count)每次 Stop 都寫一筆,
# 下一則訊息就被注入一次、永遠停不下來。現在只在提醒內容跟上一筆不同時才寫(回到門檻以上也記一筆空的,之後再掉下來會重新提醒)。
# 走真實的鏈:本 hook(Stop)→ inject_pending_self_audit.sh(下一則訊息)。inject 的 cursor 是秒級時間戳,
# 回合之間 sleep 1:第二回合若真的寫了,時間一定晚於上一回合的 cursor,不會因為落在同一秒被濾掉而假綠。
INJECT_HOOK="$SCRIPT_DIR/../inject_pending_self_audit.sh"
r5_score_fixture() {
  # $1 = 維度分數、$2 = 總分(都 ≥ 80 → 沒有提醒;任一 < 80 → 有提醒)
  printf '%s\n' "process.stdout.write(JSON.stringify({finalScore:$2,dimensions:[{dim:'D9 fixture',score:$1,value:'v'}]}))" \
    > "$TMP_PROJECT/scripts/tools/score-infra-best-practice.mjs"
}
r5_round() {
  # 一次 Stop,接著下一則訊息的注入;注入輸出放 INJECT_TEXT
  GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_PROVIDER=codex GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
    GOVERNANCE_TELEMETRY_OPT_IN=0 run_hook "{\"session_id\":\"$1\"}"
  INJECT_TEXT=$(printf '{}' | GOVERNANCE_PROJECT_DIR="$TMP_PROJECT" GOVERNANCE_RUNTIME_ROOT="$RUNTIME_ROOT" \
    GOVERNANCE_TELEMETRY_OPT_IN=0 GOVERNANCE_READ_ONLY=0 bash "$INJECT_HOOK" 2>&1) || true
}
passive_fixture
r5_round wp06-r5-1
ROUND1="$INJECT_TEXT"
sleep 1
r5_round wp06-r5-2
ROUND2="$INJECT_TEXT"
LINES_AFTER_2="$(wc -l < "$RUNTIME_ROOT/score-history.jsonl" 2>/dev/null | tr -d ' ')"
if printf '%s' "$ROUND1" | grep -qF 'D9 fixture: 60/100' && ! printf '%s' "$ROUND2" | grep -qF 'Infra-score audit' \
  && [ "$LINES_AFTER_2" = "1" ]; then
  echo "  PASS  17. same low-score dimension two rounds → injected once, second round silent"; PASS=$((PASS+1))
else
  echo "  FAIL  17. R5 re-injects the same reminder (lines=${LINES_AFTER_2} round1=${ROUND1:0:120} round2=${ROUND2:0:200})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 17. R5 dedup"
fi
# 18. 對照:回到門檻以上 → 再掉下來(內容跟最早那筆一樣)→ 要重新提醒;去重不能變成「同一句永遠只講一次」。
r5_score_fixture 90 90
r5_round wp06-r5-3
ROUND3="$INJECT_TEXT"
r5_score_fixture 60 70
sleep 1
r5_round wp06-r5-4
ROUND4="$INJECT_TEXT"
LINES_AFTER_4="$(wc -l < "$RUNTIME_ROOT/score-history.jsonl" 2>/dev/null | tr -d ' ')"
if ! printf '%s' "$ROUND3" | grep -qF 'Infra-score audit' && printf '%s' "$ROUND4" | grep -qF 'D9 fixture: 60/100' \
  && [ "$LINES_AFTER_4" = "3" ] && [ "$(tail -2 "$RUNTIME_ROOT/score-history.jsonl" | head -1 | jq -r '.warnings')" = "" ]; then
  echo "  PASS  18. recovered then dropped again → recorded once more and injected again"; PASS=$((PASS+1))
else
  echo "  FAIL  18. relapse after recovery not re-injected (lines=${LINES_AFTER_4} round3=${ROUND3:0:120} round4=${ROUND4:0:120})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 18. R5 relapse"
fi
# 18b(D-05):掉分提醒 —— 上次 92、這次 80(各維度都在門檻以上)→ 要提醒;改前上次的分數從一份沒有人寫的檔讀,恆不出聲。
r5_score_fixture 90 92
r5_round wp06-r5-5
r5_score_fixture 85 80
sleep 1
r5_round wp06-r5-6
DROP="$INJECT_TEXT"
sleep 1
r5_round wp06-r5-7
if printf '%s' "$DROP" | grep -qF '92 → 80(drop 12)' && ! printf '%s' "$INJECT_TEXT" | grep -qF 'SCORE REGRESSION'; then
  echo "  PASS  18b. score 92 → 80 is announced once"; PASS=$((PASS+1))
else
  echo "  FAIL  18b. regression reminder (drop=${DROP:0:200} next=${INJECT_TEXT:0:200})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 18b. R5 regression"
fi
rm -rf "$TMP_PROJECT"

# 19(BL-498):本支在 Stop 是單獨一組、同步。跟其餘 Stop hook 同一組 = 它的時間整段加在每次 Stop 上;
# 改 async = 排隊訊息在它寫完前送出時,下一回合 inject_pending_self_audit.sh 讀不到 R5 剛寫的紀錄(檔頭「登記成 Stop 的獨立一組」)。
REG_FILE="$SCRIPT_DIR/../registrations.json"
SETTINGS_FILE="$SCRIPT_DIR/../../../../../.claude/settings.json"
PASSIVE_GROUPS="$(jq -c '[.hooks.Stop[] | select(any(.hooks[]; .hook == "stop_passive_logging.sh")) | [.hooks[].hook]]' "$REG_FILE" 2>/dev/null)"
PASSIVE_ASYNC="$(jq -r '[.hooks.Stop[]?.hooks[]? | select(.async == true or .asyncRewake == true)] | length' "$SETTINGS_FILE" 2>/dev/null)"
if [ "$PASSIVE_GROUPS" = '[["stop_passive_logging.sh"]]' ] && [ "$PASSIVE_ASYNC" = "0" ]; then
  echo "  PASS  19. stop_passive_logging.sh is alone in its Stop group and the generated Stop groups stay synchronous"; PASS=$((PASS+1))
else
  echo "  FAIL  19. stop_passive_logging.sh Stop registration (groups=${PASSIVE_GROUPS:-<unreadable>} asyncStopHandlers=${PASSIVE_ASYNC:-<unreadable>})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 19. passive logging Stop group"
fi

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS+FAIL))"
if [ $FAIL -gt 0 ]; then
  echo -e "Failed:$FAILED_TESTS"
  exit 1
fi
