#!/bin/bash
# Guard test for the retired stop_passive_logging.sh R4(原 stop_governance_drift_check.sh)
#
# Cluster B merge(2026-05-10):stop_governance_drift_check.sh fold 進 stop_passive_logging.sh dispatcher R4。
# 2026-12-05 R4 退役(knowledge-prune 靜態判準第 2 條;理由見 stop_passive_logging.sh R4 段):
#   governance-drift.jsonl 沒有任何讀者,它量的事由 stop_self_audit.sh Mechanism 2 / check_file_size_budget.sh /
#   session_start_governance_check.sh Check 1 送到模型。
# 本檔改守「R4 不再寫東西」—— 用原本會讓 R4 寫紀錄的三種情境(開遙測):
#   1. 開場檔 > 800 而且有新 commit
#   2. 開場檔 > 600 而且有新 commit
#   3. 開場檔 > 600、還沒 commit(只有工作區改動)
# 跟原本 R4 的測試一樣先放好上一回合的 .stop-drift-last-head(R4 拿它判「這回合有沒有 commit」)。
# 每一格都要:exit 0、沒有輸出、不產生 governance-drift.jsonl,而且 .stop-drift-last-head 原封不動。
# 對照組:拿 2026-12-05 退役前的 stop_passive_logging.sh 跑本檔,三格都紅(R4 寫了 governance-drift.jsonl)。

set -u

ORIGINAL_PATH="$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../stop_passive_logging.sh"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED=""

# Each test in own temp project to avoid cross-contamination
setup_proj() {
  TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  cd "$TMP_PROJ" || exit 1
  git init --quiet
  git config user.email "test@test"
  git config user.name "Test"
  git config commit.gpgsign false
  echo "x" > a.txt
  git add a.txt
  git commit -q -m "init"
  mkdir -p .git/governance-runtime test-bin
  cat > test-bin/npx <<'EOF'
#!/bin/sh
exit 0
EOF
  chmod +x test-bin/npx
  export PATH="$TMP_PROJ/test-bin:$ORIGINAL_PATH"
  export GOVERNANCE_PROVIDER=claude
  export GOVERNANCE_TELEMETRY_OPT_IN=1
  export GOVERNANCE_READ_ONLY=0
  export GOVERNANCE_PROJECT_DIR="$TMP_PROJ"
}
teardown_proj() { cd /; export PATH="$ORIGINAL_PATH"; rm -rf "$TMP_PROJ"; }

run_hook() {
  STDOUT=$(bash "$HOOK" 2>&1)
  EXIT=$?
}

expect_no_drift_record() {
  # $1 = 名稱、$2 = 跑之前寫進 .stop-drift-last-head 的內容
  local name="$1" want_head="$2"
  local log="$TMP_PROJ/.git/governance-runtime/governance-drift.jsonl"
  local head_file="$TMP_PROJ/.git/governance-runtime/.stop-drift-last-head"
  local got_head
  got_head="$(cat "$head_file" 2>/dev/null || echo '<missing>')"
  if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ] && [ ! -e "$log" ] && [ "$got_head" = "$want_head" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (exit=$EXIT, output=${STDOUT:0:200}, drift-log=$([ -e "$log" ] && echo present || echo absent), last-head ${want_head:0:7}→${got_head:0:7})"
    FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - $name"
  fi
}

# ── Test 1: CLAUDE.md > 800 + new commit ─────────────────────────────────────
echo "Test 1: CLAUDE.md > 800 with commit → R4 retired, nothing recorded"
setup_proj
PRE_HEAD=$(git rev-parse HEAD)
echo "$PRE_HEAD" > .git/governance-runtime/.stop-drift-last-head
yes '.' | head -850 > CLAUDE.md
git add CLAUDE.md
git commit -q -m "huge"
run_hook
expect_no_drift_record "Test 1 over-800 entry + commit writes no drift record" "$PRE_HEAD"
teardown_proj

# ── Test 2: CLAUDE.md > 600 + new commit ─────────────────────────────────────
echo ""
echo "Test 2: CLAUDE.md > 600 with commit → R4 retired, nothing recorded"
setup_proj
PRE_HEAD=$(git rev-parse HEAD)
echo "$PRE_HEAD" > .git/governance-runtime/.stop-drift-last-head
yes '.' | head -650 > CLAUDE.md
git add CLAUDE.md
git commit -q -m "warn"
run_hook
expect_no_drift_record "Test 2 over-600 entry + commit writes no drift record" "$PRE_HEAD"
teardown_proj

# ── Test 3: unstaged CLAUDE.md edit > 600(no commit yet)────────────────────
echo ""
echo "Test 3: unstaged CLAUDE.md edit > 600 → R4 retired, nothing recorded"
setup_proj
echo "init" > CLAUDE.md
git add CLAUDE.md
git commit -q -m "init claude.md"
PRE_HEAD=$(git rev-parse HEAD)
echo "$PRE_HEAD" > .git/governance-runtime/.stop-drift-last-head
yes '.' | head -650 > CLAUDE.md
run_hook
expect_no_drift_record "Test 3 unstaged over-600 edit writes no drift record" "$PRE_HEAD"
teardown_proj

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════"
echo "  Results: $PASS PASS, $FAIL FAIL"
echo "════════════════════════════════════════"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED"; exit 1
fi
exit 0
