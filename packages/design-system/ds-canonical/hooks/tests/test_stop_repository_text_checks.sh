#!/bin/bash
# Tests for stop_repository_text_checks.sh
# 三面:有問題會出聲 / 沒問題靜默 / 指令失敗看得見。2026-12-23 拿掉規則關鍵字抽取那一段(從來不出聲),對應的格一起拿掉,
# 補一格確認結束時不再叫那支程式。
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../stop_repository_text_checks.sh"
ORIGINAL_PATH="$PATH"
TMP_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "$TMP_ROOT" ] && [ -d "$TMP_ROOT" ] || { echo "FATAL: mktemp failed"; exit 1; }
trap 'rm -rf "$TMP_ROOT"' EXIT HUP INT TERM
mkdir -p "$TMP_ROOT/bin" "$TMP_ROOT/project/scripts"

# Fake node:只認內容品質檢查;被叫去跑別的腳本 → exit 31(會變成一則「執行失敗」的訊息)。
FAKE_NODE="$TMP_ROOT/bin/node"
printf '%s\n' '#!/bin/bash' \
  'case "$(basename "$1")" in' \
  '  audit-content-quality.mjs) MODE="${FAKE_CQ_MODE:-silent}"' \
  '    case "$MODE" in' \
  '      message) printf "noise\\n[P0] synthetic finding\\n✅ checked\\n" ;;' \
  '      silent) printf "ordinary output\\n" ;;' \
  '      failure) printf "synthetic command failure\\n" >&2; exit 17 ;;' \
  '      *) exit 19 ;;' \
  '    esac ;;' \
  '  *) exit 31 ;;' \
  'esac' > "$FAKE_NODE"
chmod +x "$FAKE_NODE"

PASS=0
FAIL=0
pass() { printf '  PASS  %s\n' "$1"; PASS=$((PASS+1)); }
fail() { printf '  FAIL  %s\n' "$1"; FAIL=$((FAIL+1)); }

run_hook() {
  local cq="$1"
  STDOUT_FILE=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR_FILE=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '{"hook_event_name":"Stop","last_assistant_message":"fixture"}\n' \
    | PATH="$TMP_ROOT/bin:$ORIGINAL_PATH" FAKE_CQ_MODE="$cq" \
      GOVERNANCE_PROJECT_DIR="$TMP_ROOT/project" bash "$HOOK" >"$STDOUT_FILE" 2>"$STDERR_FILE"
  EXIT_CODE=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT_FILE"); STDERR_TEXT=$(cat "$STDERR_FILE")
  rm -f "$STDOUT_FILE" "$STDERR_FILE"
}
msg_has() { printf '%s' "$STDOUT_TEXT" | jq -e --arg n "$1" '.governanceContext.message | contains($n)' >/dev/null 2>&1; }

if bash -n "$HOOK"; then pass 'syntax is valid'; else fail 'syntax is valid'; fi

run_hook silent
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; then
  pass 'check clean → silent, and no other script is launched'
else
  fail "check clean → silent (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

run_hook message
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDERR_TEXT" ] && msg_has 'Content-quality Stop check:' && msg_has '[P0] synthetic finding' && ! msg_has '✅ checked' \
  && printf '%s' "$STDOUT_TEXT" | jq -e 'keys == ["governanceContext"] and (.governanceContext | keys == ["hookEventName", "message"]) and .governanceContext.hookEventName == "Stop" and (.governanceContext.message | type == "string")' >/dev/null; then
  pass 'a finding is reported in one exact provider-neutral JSON envelope (green line filtered)'
else
  fail "finding reported (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

run_hook failure
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDERR_TEXT" ] && msg_has 'execution failed (exit 17)' && msg_has 'synthetic command failure'; then
  pass 'a command failure is visible without becoming a false blocker'
else
  fail "command failure visible (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

# 真 node + 專案內 fixture 腳本(原 test_stop_repository_command_context.sh):repository command 被 JSON 包好
REAL="$TMP_ROOT/real"
mkdir -p "$REAL/scripts/gates/static" "$REAL/scripts/tools"
printf 'console.log("[P0] fixture content drift")\n' > "$REAL/scripts/gates/static/audit-content-quality.mjs"
STDOUT_TEXT=$(printf '{"hook_event_name":"Stop","last_assistant_message":"fixture"}\n' | GOVERNANCE_PROJECT_DIR="$REAL" bash "$HOOK" 2>/dev/null)
if msg_has '[P0] fixture content drift'; then
  pass 'the real repository command is JSON-wrapped'
else
  fail "the real repository command is JSON-wrapped ($STDOUT_TEXT)"
fi

# ── BL-520(2026-12-15):讀的東西沒變就不跑 ─────────────────────────────────────────
# 真 node + 真的 scripts/tools/skip-when-inputs-unchanged.mjs + git fixture(功能狀態目錄要有 Git 目錄與 adapter 給的 runtime root)。
# 替身照真腳本的讀法:列 stories/ 再逐檔讀(相對 cwd),另外讀一個環境變數 GOVERNANCE_CORPUS_ROOT。
# 「讀哪些檔」不在測試裡列:由工具跑的時候量,這裡只改檔、看出不出聲。
SKIP_TOOL_SOURCE="$SCRIPT_DIR/../../../../../scripts/tools/skip-when-inputs-unchanged.mjs"
FIX="$TMP_ROOT/skip"
mkdir -p "$FIX/scripts/gates/static" "$FIX/scripts/tools" "$FIX/stories"
cp "$SKIP_TOOL_SOURCE" "$FIX/scripts/tools/skip-when-inputs-unchanged.mjs"
cat > "$FIX/scripts/gates/static/audit-content-quality.mjs" <<'JS'
import { readdirSync, readFileSync } from 'node:fs'
const corpus = process.env.GOVERNANCE_CORPUS_ROOT || 'default'
for (const name of readdirSync('stories').sort()) {
  const text = readFileSync(`stories/${name}`, 'utf8')
  if (name === 'crash') throw new Error('fixture crash')
  if (text.includes('BAD')) console.log(`[P1] fixture finding ${name}: ${text.trim()} (${corpus})`)
}
console.log('checked')
JS
printf 'BAD one\n' > "$FIX/stories/a.story"
printf 'not read by the check\n' > "$FIX/README.md"
git -C "$FIX" init -q
STATE_FILE="$FIX/.git/governance-runtime/stop-repository-text-checks-inputs.json"
BEFORE_STATUS=$(git -C "$FIX" status --porcelain --untracked-files=all)

run_skip() {
  STDOUT_TEXT=$(cd "$FIX" && printf '{"hook_event_name":"Stop","last_assistant_message":"fixture"}\n' \
    | PATH="$ORIGINAL_PATH" GOVERNANCE_PROJECT_DIR="$FIX" GOVERNANCE_RUNTIME_ROOT="$FIX/.git/governance-runtime" \
      GOVERNANCE_READ_ONLY="${1:-0}" GOVERNANCE_CORPUS_ROOT="${CORPUS:-one}" bash "$HOOK" 2>"$TMP_ROOT/skip-stderr")
  EXIT_CODE=$?
  STDERR_TEXT=$(cat "$TMP_ROOT/skip-stderr")
}
quiet() { [ "$EXIT_CODE" = 0 ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; }

run_skip
if [ "$EXIT_CODE" = 0 ] && msg_has '[P1] fixture finding a.story: BAD one' && [ -f "$STATE_FILE" ] \
  && jq -e 'keys == ["audit-content-quality"]' "$STATE_FILE" >/dev/null; then
  pass 'BL-520 first run: the check runs, finding reported, inputs recorded under .git/governance-runtime'
else
  fail "BL-520 first run (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi
if [ "$(git -C "$FIX" status --porcelain --untracked-files=all)" = "$BEFORE_STATUS" ]; then
  pass 'BL-520 record never lands in the work tree'
else
  fail "BL-520 record never lands in the work tree ($(git -C "$FIX" status --porcelain --untracked-files=all))"
fi

run_skip
if quiet; then pass 'BL-520 nothing the check read changed → it does not run, silent'; else fail "BL-520 unchanged → silent (stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"; fi

# 同大小改寫、再把 mtime 撥回原值(rsync -a / touch -r 那一型):大小與 mtime 都跟紀錄一樣,只剩 ctime 會變
touch -r "$FIX/stories/a.story" "$TMP_ROOT/a.story.times"
printf 'BAD two\n' > "$FIX/stories/a.story"
touch -r "$TMP_ROOT/a.story.times" "$FIX/stories/a.story"
run_skip
if msg_has '[P1] fixture finding a.story: BAD two'; then pass 'BL-520 a read file rewritten (same size, mtime restored) → runs again and speaks'; else fail "BL-520 same-size rewrite with restored mtime (stdout=$STDOUT_TEXT)"; fi
run_skip
if quiet; then pass 'BL-520 after that run, unchanged again → silent'; else fail "BL-520 unchanged again (stdout=$STDOUT_TEXT)"; fi

printf 'edited\n' >> "$FIX/README.md"
run_skip
if quiet; then pass 'BL-520 a file the check does not read changed → still silent'; else fail "BL-520 unread file (stdout=$STDOUT_TEXT)"; fi

printf '// rule changed\n' >> "$FIX/scripts/gates/static/audit-content-quality.mjs"
run_skip
if msg_has '[P1] fixture finding a.story: BAD two'; then
  pass 'BL-520 the check program itself changed → it runs again'
else
  fail "BL-520 check program changed (stdout=$STDOUT_TEXT)"
fi

printf 'fine\n' > "$FIX/stories/b.story"
run_skip
if msg_has '[P1] fixture finding a.story: BAD two'; then
  pass 'BL-520 a new file in a listed directory → content-quality runs again'
else
  fail "BL-520 new file in listed directory (stdout=$STDOUT_TEXT)"
fi

CORPUS=two run_skip
if msg_has 'BAD two (two)'; then
  pass 'BL-520 an environment variable the check read changed → runs again'
else
  fail "BL-520 env change (stdout=$STDOUT_TEXT)"
fi

run_skip 1
FIRST="$STDOUT_TEXT"
run_skip 1
if msg_has 'BAD two' && printf '%s' "$FIRST" | grep -q 'BAD two'; then
  pass 'BL-520 GOVERNANCE_READ_ONLY=1 → no record is consulted, every run speaks'
else
  fail "BL-520 read-only (first=$FIRST second=$STDOUT_TEXT)"
fi

printf 'x\n' > "$FIX/stories/crash"
run_skip
run_skip
if msg_has 'Content-quality Stop check execution failed (exit 1)' && msg_has 'fixture crash'; then
  pass 'BL-520 a crashed run is not recorded → the unchanged tree still reports the failure'
else
  fail "BL-520 crash not recorded (stdout=$STDOUT_TEXT)"
fi

# 上面都是替身。真的那支只要用了一種工具量不出來的讀法(例 globSync),就每次都整支重跑,替身看不出來:真的那支連跑兩次,要留下紀錄、第二次不跑。
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
REAL_STATE="$TMP_ROOT/real-inputs.json"
real_check() { (cd "$REPO_ROOT" && PATH="$ORIGINAL_PATH" node scripts/tools/skip-when-inputs-unchanged.mjs --state "$REAL_STATE" --key audit-content-quality -- "$REPO_ROOT/scripts/gates/static/audit-content-quality.mjs" --check 2>&1); }
if [ -f "$REPO_ROOT/scripts/gates/static/audit-content-quality.mjs" ]; then
  REAL_FIRST=$(real_check)
  if [ -f "$REAL_STATE" ] && jq -e 'has("audit-content-quality")' "$REAL_STATE" >/dev/null && [ -n "$REAL_FIRST" ] && [ -z "$(real_check)" ]; then
    pass 'the real content-quality check is measurable → the second unchanged run does not run it'
  else
    fail 'the real content-quality check reads something the skip tool cannot measure → it runs in full on every Stop'
  fi
fi

# 量不到的兩種讀法(BL-520 規格核對後補,M37「看不到就不准默默放行」):判成量不到、不留紀錄,下次照跑。
# 遞迴列目錄:資料夾指紋只看第一層,子層新增一支有問題的檔 → 必須照跑並出聲(不當成「沒變」)。
mkdir -p "$FIX/nested/deep"
printf 'fine\n' > "$FIX/nested/deep/ok.story"
cat > "$FIX/scripts/gates/static/audit-content-quality.mjs" <<'JS'
import { readdirSync, readFileSync } from 'node:fs'
for (const name of readdirSync('nested', { recursive: true }).map(String).sort()) {
  if (name.endsWith('.story') && readFileSync(`nested/${name}`, 'utf8').includes('BAD')) console.log(`[P1] fixture finding ${name}`)
}
console.log('checked')
JS
run_skip
printf 'BAD nested\n' > "$FIX/nested/deep/bad.story"
run_skip
if msg_has '[P1] fixture finding deep/bad.story'; then
  pass 'BL-520 a check that lists a directory recursively is unmeasurable → a new file in a subdirectory still runs and speaks'
else
  fail "BL-520 recursive listing (stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi
# 讀 stdin:沒有可比的指紋 → 什麼都沒改也照跑(第二次照樣出聲)。
cat > "$FIX/scripts/gates/static/audit-content-quality.mjs" <<'JS'
import { readFileSync } from 'node:fs'
const input = readFileSync(0, 'utf8')
console.log(`[P1] fixture finding stdin read (${input.length} bytes)`)
JS
run_skip
run_skip
if msg_has '[P1] fixture finding stdin read'; then
  pass 'BL-520 a check that reads stdin is unmeasurable → it runs again even when nothing changed'
else
  fail "BL-520 stdin read (stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

printf '\nResults: %s PASS, %s FAIL\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
