#!/bin/bash
# Tests for check_session_message_route.sh(PreToolUse:mcp__claude-code-remote__send_message,BL-718;PushNotification,2027-01-01)
#
# 兩面對照(判準量 session 本身,不看名字):
#   本機桌面(GOVERNANCE_SESSION_ENTRYPOINT=claude-desktop)呼叫 → 擋(exit 2)並指向 ListAgents → SendMessage
#   雲端(GOVERNANCE_CLOUD_SESSION=true)呼叫 → 放行(含 entrypoint 也寫 claude-desktop 的情況:雲端旗標優先)
#   兩個訊號都沒有 → 放行;桌面呼叫別的工具(SendMessage)→ 放行
#   真實入口 scripts/run-provider-hook.mjs:CLAUDE_CODE_ENTRYPOINT=claude-desktop → 擋;再加 CLAUDE_CODE_REMOTE=true → 放
#   (證明 registry 的 environmentMap 真的把兩個變數交到 hook,不是只在直跑 hook 時成立)
#   推播(Test 7–9):派出去的工作階段 / 子代理 → 擋、叫它寫信給協調者;使用者直接對話的、紀錄讀不到的 → 放行;真實入口兩面都跑
#   (使用者那一面含:開場只是提到或引用派工單那一行、紀錄從壓縮摘要開始 —— 2027-01-01 核對重現過誤擋,使用者收不到推播)

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_session_message_route.sh"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
RUNNER="$REPO_ROOT/scripts/run-provider-hook.mjs"

if [ ! -f "$HOOK" ]; then echo "FATAL: hook not found: $HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

# Test 9 的對話紀錄放這裡。一開始就建:沒有 node 時 Test 9 整段不跑,建暫存夾失敗也要在第一時間停下
WORK=$(mktemp -d "${TMPDIR:-/tmp}/message-route-XXXXXX")
[ -n "${WORK:-}" ] && [ -d "$WORK" ] || { echo "❌ mktemp -d failed(WORK;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$WORK"' EXIT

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

echo "Test 7: 派出去的工作階段 / 子代理推播 → 擋,改寫信給協調者"
push() { jq -nc --argjson extra "$1" '{hook_event_name:"PreToolUse",session_id:"route-test",tool_name:"PushNotification",tool_input:{message:"驗完了"}} + $extra'; }
run_hook "$(push '{"dispatched_session":"prompt"}')"
expect "dispatched push blocks" 2 "改寫信給協調者"
run_hook "$(push '{"agent_id":"a1b2c3"}')"
expect "subagent push blocks" 2 "改寫信給協調者"

echo "Test 8: 使用者直接對話的(或判不出)→ 放行"
run_hook "$(push '{}')"
expect "direct push passes" 0 ""

echo "Test 9: 真實入口從對話紀錄第一則訊息判(弄壞入口的判定或登記的 matcher,這裡會紅)"
if [ -f "$RUNNER" ] && command -v node >/dev/null 2>&1; then
  first() { jq -nc --arg t "$1" '{type:"user",message:{role:"user",content:$t}}'; }
  first '你是驗證台。共用規則:work-process.md「派工單」。' > "$WORK/dispatched.jsonl"
  first '幫我看一下表格為什麼會跳' > "$WORK/direct.jsonl"
  # 組號從產生的設定檔取「matcher 含 PushNotification」的那一組(平台就是這樣選的),不用 --hook 點名:推播沒登記到 → 取不到 → 紅
  GROUP_ARGS=$(jq -r '.hooks.PreToolUse[] | select(.matcher | split("|") | index("PushNotification")) | .hooks[0].command' "$REPO_ROOT/.claude/settings.json" \
    | grep -oE -- '--group [0-9]+ --group-id [A-Za-z0-9]+' | head -n 1)
  run_push() {
    OUT=$(cd "$REPO_ROOT" && push "$(jq -nc --arg p "$1" '{transcript_path:$p}')" \
      | env -u CLAUDE_CODE_REMOTE -u CLAUDE_CODE_ENTRYPOINT node "$RUNNER" --provider claude --event PreToolUse ${GROUP_ARGS:---group 999} --target-role ds-author 2>&1)
    RC=$?
  }
  run_push "$WORK/dispatched.jsonl"
  expect "runner dispatched push blocks" 2 "改寫信給協調者"
  run_push "$WORK/direct.jsonl"
  expect "runner direct push passes" 0 ""
  run_push "$WORK/missing.jsonl"
  expect "runner unreadable transcript passes" 0 ""

  # 開工作階段的工具開的那一台,第一則漏寫派工單那一行 → 照樣認得出、擋;使用者之後自己在那一台打字 → 照使用者直接對話,放行
  seeded() { jq -nc --arg t "$1" '{type:"user",turnOrigin:"task_notification",origin:{kind:"task-notification"},clientPlatform:"claude_code_mcp_seed",message:{role:"user",content:$t}}'; }
  seeded '你是驗證台,量完把數字寄回來。' > "$WORK/seed.jsonl"
  run_push "$WORK/seed.jsonl"
  expect "runner seeded session without the line blocks" 2 "開工作階段的工具開的"
  { seeded '你是驗證台,量完把數字寄回來。'; jq -nc '{type:"user",turnOrigin:"human",message:{role:"user",content:"直接告訴我結果"}}'; } > "$WORK/seed-human.jsonl"
  run_push "$WORK/seed-human.jsonl"
  expect "runner seeded session the user talks in passes" 0 ""
  # AI 忙時他打的字是 attachment(沒有 role);別的代理轉進來的、系統自己的同形狀不算
  queued() { jq -nc --arg k "$1" --argjson m "$2" '{type:"attachment",attachment:{type:"queued_command",commandMode:"prompt",origin:{kind:$k},isMeta:$m,prompt:"直接告訴我結果"}}'; }
  { seeded '你是驗證台,量完把數字寄回來。'; queued human false; } > "$WORK/seed-queued.jsonl"
  run_push "$WORK/seed-queued.jsonl"
  expect "runner seeded session the user queues a message in passes" 0 ""
  { seeded '你是驗證台,量完把數字寄回來。'; queued peer false; queued human true; } > "$WORK/seed-queued-peer.jsonl"
  run_push "$WORK/seed-queued-peer.jsonl"
  expect "runner seeded session with only relayed messages blocks" 2 "開工作階段的工具開的"
  # 他第一次打字在開頭 4MB 之後
  { seeded '你是驗證台,量完把數字寄回來。'; head -c 5000000 /dev/zero | tr '\0' 'x' | jq -Rc '{type:"assistant",message:{role:"assistant",content:.}}'; jq -nc '{type:"user",turnOrigin:"human",message:{role:"user",content:"直接告訴我結果"}}'; } > "$WORK/seed-late.jsonl"
  run_push "$WORK/seed-late.jsonl"
  expect "runner seeded session the user talks in late passes" 0 ""

  # 使用者自己開的那一台,開場只是提到那幾個字、或引用那一行 → 照舊要推、不擋(擋了 = 使用者收不到推播)
  first '為什麼 work-process.md「派工單」沒有寫不要推播?root cause?' > "$WORK/mention.jsonl"
  run_push "$WORK/mention.jsonl"
  expect "runner opening only mentions the section passes" 0 ""
  first '請接手下一版,先讀交接。你是協調者。派工時每張都要寫一行「共用規則:work-process.md「派工單」」。做完推播給我。' > "$WORK/quote.jsonl"
  run_push "$WORK/quote.jsonl"
  expect "runner opening quotes the line passes" 0 ""
  # 真的派工那一行:照寫 / 檔名加反引號 / 檔名後多一格 / 帶完整路徑 → 都擋
  N=0
  for LINE in '共用規則:work-process.md「派工單」' '共用規則:`work-process.md`「派工單」' '共用規則:work-process.md 「派工單」' '共用規則:/repo/packages/design-system/ds-canonical/rules/work-process.md「派工單」'; do
    N=$((N+1))
    first "你是驗證台,做完用傳訊回報。$LINE。預算 1 小時。" > "$WORK/line-$N.jsonl"
    run_push "$WORK/line-$N.jsonl"
    expect "runner dispatch line form $N blocks" 2 "改寫信給協調者"
  done
  # 紀錄從壓縮摘要開始:摘要的來源欄位沿用上一回合(可能是別的代理),真正的第一則看不到 → 判不出、放行;
  # 同樣的來源欄位、不是摘要 → 第一則真的是別的代理送的 → 擋
  jq -nc '{type:"user",isCompactSummary:true,turnOrigin:"peer",origin:{kind:"peer"},message:{role:"user",content:"前情摘要:使用者要修表格"}}' > "$WORK/summary.jsonl"
  first '繼續' >> "$WORK/summary.jsonl"
  run_push "$WORK/summary.jsonl"
  expect "runner transcript starting at a compact summary passes" 0 ""
  jq -nc '{type:"user",turnOrigin:"peer",origin:{kind:"peer"},message:{role:"user",content:"開工"}}' > "$WORK/peer.jsonl"
  run_push "$WORK/peer.jsonl"
  expect "runner first message from another agent blocks" 2 "改寫信給協調者"
else
  echo "  FAIL  runner or node missing ($RUNNER)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 9 runner"
fi

echo ""
echo "─────────────────────────────────────"
echo "  PASS: $PASS  FAIL: $FAIL"
if [ "$FAIL" -gt 0 ]; then
  printf "  Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
