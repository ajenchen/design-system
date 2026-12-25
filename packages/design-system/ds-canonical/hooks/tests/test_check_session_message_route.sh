#!/bin/bash
# Tests for check_session_message_route.sh(PreToolUse:mcp__claude-code-remote__send_message,BL-718)
#
# 兩面對照(判準量 session 本身,不看名字):
#   本機桌面(GOVERNANCE_SESSION_ENTRYPOINT=claude-desktop)呼叫 → 擋(exit 2)並指向 ListAgents → SendMessage
#   雲端(GOVERNANCE_CLOUD_SESSION=true)呼叫 → 放行(含 entrypoint 也寫 claude-desktop 的情況:雲端旗標優先)
#   兩個訊號都沒有 → 放行;桌面呼叫別的工具(SendMessage)→ 放行
#   真實入口 scripts/run-provider-hook.mjs:CLAUDE_CODE_ENTRYPOINT=claude-desktop → 擋;再加 CLAUDE_CODE_REMOTE=true → 放
#   (證明 registry 的 environmentMap 真的把兩個變數交到 hook,不是只在直跑 hook 時成立)

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_session_message_route.sh"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
RUNNER="$REPO_ROOT/scripts/run-provider-hook.mjs"

if [ ! -f "$HOOK" ]; then echo "FATAL: hook not found: $HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

SEND='{"hook_event_name":"PreToolUse","session_id":"route-test","tool_name":"mcp__claude-code-remote__send_message","tool_input":{"session_id":"session_x","message":"hi"}}'
OTHER='{"hook_event_name":"PreToolUse","session_id":"route-test","tool_name":"SendMessage","tool_input":{"to":"tt","message":"hi"}}'

run_hook() { # <payload> [VAR=VALUE ...]
  local payload="$1"; shift
  OUT=$(printf '%s' "$payload" | env -u GOVERNANCE_CLOUD_SESSION -u GOVERNANCE_SESSION_ENTRYPOINT "$@" bash "$HOOK" 2>&1)
  RC=$?
}

expect() { # <name> <want rc> <want substring;空 = 必須沒有輸出>
  local name="$1" want_rc="$2" want_text="$3" ok=0
  if [ "$RC" = "$want_rc" ]; then
    if [ -z "$want_text" ]; then [ -z "$OUT" ] && ok=1
    else grep -qF -- "$want_text" <<<"$OUT" && ok=1
    fi
  fi
  if [ "$ok" = 1 ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (rc=$RC out=${OUT:0:200})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "Test 1: 本機桌面呼叫 send_message → 擋,指向 ListAgents → SendMessage"
run_hook "$SEND" GOVERNANCE_SESSION_ENTRYPOINT=claude-desktop
expect "desktop blocks" 2 "ListAgents"

echo "Test 2: 雲端 session 呼叫 → 放行"
run_hook "$SEND" GOVERNANCE_CLOUD_SESSION=true GOVERNANCE_SESSION_ENTRYPOINT=remote
expect "cloud passes" 0 ""

echo "Test 3: 雲端旗標優先於 entrypoint"
run_hook "$SEND" GOVERNANCE_CLOUD_SESSION=true GOVERNANCE_SESSION_ENTRYPOINT=claude-desktop
expect "cloud flag wins" 0 ""

echo "Test 4: 兩個訊號都沒有(本機 CLI / 量不到)→ 放行,不指控"
run_hook "$SEND"
expect "unmeasured passes" 0 ""
run_hook "$SEND" GOVERNANCE_SESSION_ENTRYPOINT=cli
expect "cli passes" 0 ""

echo "Test 5: 桌面呼叫已驗證的管道 SendMessage → 放行"
run_hook "$OTHER" GOVERNANCE_SESSION_ENTRYPOINT=claude-desktop
expect "other tool passes" 0 ""

echo "Test 6: 真實入口把 CLAUDE_CODE_ENTRYPOINT / CLAUDE_CODE_REMOTE 交到 hook(兩面)"
if [ ! -f "$RUNNER" ] || ! command -v node >/dev/null 2>&1; then
  echo "  FAIL  runner or node missing ($RUNNER)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 6 runner"
else
  run_e2e() {
    OUT=$(cd "$REPO_ROOT" && printf '%s' "$SEND" \
      | env -u CLAUDE_CODE_REMOTE -u CLAUDE_CODE_ENTRYPOINT -u GOVERNANCE_CLOUD_SESSION -u GOVERNANCE_SESSION_ENTRYPOINT "$@" \
        node "$RUNNER" --provider claude --hook check_session_message_route.sh 2>&1)
    RC=$?
  }
  run_e2e CLAUDE_CODE_ENTRYPOINT=claude-desktop
  expect "runner desktop blocks" 2 "ListAgents"
  run_e2e CLAUDE_CODE_ENTRYPOINT=claude-desktop CLAUDE_CODE_REMOTE=true
  expect "runner cloud passes" 0 ""
fi

echo ""
echo "─────────────────────────────────────"
echo "  PASS: $PASS  FAIL: $FAIL"
if [ "$FAIL" -gt 0 ]; then
  printf "  Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
