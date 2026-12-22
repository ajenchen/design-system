#!/bin/bash
# Tests for stop_repository_text_checks.sh
# 2026-11-17 /knowledge-prune:原 test_stop_audit_content_quality.sh、test_stop_extract_canonical_rules.sh、
# test_stop_repository_command_context.sh 三份合併;每條規則的「有缺口會出聲 / 沒缺口靜默 / 指令失敗可見」
# 兩面都保留,另加「兩條同時出聲」與「一條失敗不吞掉另一條」。
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../stop_repository_text_checks.sh"
ORIGINAL_PATH="$PATH"
TMP_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "$TMP_ROOT" ] && [ -d "$TMP_ROOT" ] || { echo "FATAL: mktemp failed"; exit 1; }
trap 'rm -rf "$TMP_ROOT"' EXIT HUP INT TERM
mkdir -p "$TMP_ROOT/bin" "$TMP_ROOT/project/scripts"

# Fake node:依被叫的腳本分流,兩條規則各自有模式。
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
  '  extract-canonical-rules.mjs) MODE="${FAKE_RULES_MODE:-silent}"' \
  '    case "$MODE" in' \
  '      message) printf "noise\\nGAPS: synthetic rule gap\\nkeywords missing: synthetic\\n" ;;' \
  '      silent) printf "ordinary output\\n" ;;' \
  '      failure) printf "synthetic extraction failure\\n" >&2; exit 23 ;;' \
  '      *) exit 29 ;;' \
  '    esac ;;' \
  '  *) exit 31 ;;' \
  'esac' > "$FAKE_NODE"
chmod +x "$FAKE_NODE"

PASS=0
FAIL=0
pass() { printf '  PASS  %s\n' "$1"; PASS=$((PASS+1)); }
fail() { printf '  FAIL  %s\n' "$1"; FAIL=$((FAIL+1)); }

run_hook() {
  local cq="$1" rules="$2"
  STDOUT_FILE=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR_FILE=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '{"hook_event_name":"Stop","last_assistant_message":"fixture"}\n' \
    | PATH="$TMP_ROOT/bin:$ORIGINAL_PATH" FAKE_CQ_MODE="$cq" FAKE_RULES_MODE="$rules" \
      GOVERNANCE_PROJECT_DIR="$TMP_ROOT/project" bash "$HOOK" >"$STDOUT_FILE" 2>"$STDERR_FILE"
  EXIT_CODE=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT_FILE"); STDERR_TEXT=$(cat "$STDERR_FILE")
  rm -f "$STDOUT_FILE" "$STDERR_FILE"
}
msg_has() { printf '%s' "$STDOUT_TEXT" | jq -e --arg n "$1" '.governanceContext.message | contains($n)' >/dev/null 2>&1; }

if bash -n "$HOOK"; then pass 'syntax is valid'; else fail 'syntax is valid'; fi

run_hook silent silent
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; then
  pass 'both checks clean → silent'
else
  fail "both checks clean → silent (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

run_hook message silent
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDERR_TEXT" ] && msg_has 'Content-quality Stop check:' && msg_has '[P0] synthetic finding' \
  && ! msg_has '✅ checked' && ! msg_has 'Canonical-rule extraction'; then
  pass 'content-quality finding alone is reported (green line filtered)'
else
  fail "content-quality finding alone (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

run_hook silent message
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDERR_TEXT" ] && msg_has 'Canonical-rule extraction Stop check:' && msg_has 'GAPS: synthetic rule gap' \
  && ! msg_has 'Content-quality'; then
  pass 'canonical-rule gap alone is reported'
else
  fail "canonical-rule gap alone (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

run_hook message message
if [ "$EXIT_CODE" = 0 ] && msg_has '[P0] synthetic finding' && msg_has 'GAPS: synthetic rule gap' \
  && printf '%s' "$STDOUT_TEXT" | jq -e 'keys == ["governanceContext"] and (.governanceContext | keys == ["hookEventName", "message"]) and .governanceContext.hookEventName == "Stop" and (.governanceContext.message | type == "string")' >/dev/null; then
  pass 'both findings share one exact provider-neutral JSON envelope'
else
  fail "both findings share one envelope ($STDOUT_TEXT)"
fi

run_hook failure message
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDERR_TEXT" ] && msg_has 'execution failed (exit 17)' && msg_has 'synthetic command failure' \
  && msg_has 'GAPS: synthetic rule gap'; then
  pass 'content-quality command failure is visible and does not swallow the other check'
else
  fail "content-quality failure visible (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

run_hook silent failure
if [ "$EXIT_CODE" = 0 ] && [ -z "$STDERR_TEXT" ] && msg_has 'execution failed (exit 23)' && msg_has 'synthetic extraction failure'; then
  pass 'canonical-rule command failure is visible without becoming a false blocker'
else
  fail "canonical-rule failure visible (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi

# 真 node + 專案內 fixture 腳本(原 test_stop_repository_command_context.sh):repository command 被 JSON 包好
REAL="$TMP_ROOT/real"
mkdir -p "$REAL/scripts/gates/static" "$REAL/scripts/tools"
printf 'console.log("[P0] fixture content drift")\n' > "$REAL/scripts/gates/static/audit-content-quality.mjs"
printf 'console.log("GAPS fixture canonical keyword")\n' > "$REAL/scripts/tools/extract-canonical-rules.mjs"
STDOUT_TEXT=$(printf '{"hook_event_name":"Stop","last_assistant_message":"fixture"}\n' | GOVERNANCE_PROJECT_DIR="$REAL" bash "$HOOK" 2>/dev/null)
if msg_has '[P0] fixture content drift' && msg_has 'GAPS fixture canonical keyword'; then
  pass 'real repository commands are JSON-wrapped'
else
  fail "real repository commands are JSON-wrapped ($STDOUT_TEXT)"
fi

# ── BL-520(2026-12-15):讀的東西沒變就不跑 ─────────────────────────────────────────
# 真 node + 真的 scripts/tools/skip-when-inputs-unchanged.mjs + git fixture(功能狀態目錄要有 Git 目錄與 adapter 給的 runtime root)。
# 兩支替身照真腳本的讀法:內容品質替身列 stories/ 再逐檔讀(相對 cwd),規則替身讀 rules.md 與 GOVERNANCE_CORPUS_ROOT。
# 「讀哪些檔」不在測試裡列:由工具跑的時候量,這裡只改檔、看出不出聲。
SKIP_TOOL_SOURCE="$SCRIPT_DIR/../../../../../scripts/tools/skip-when-inputs-unchanged.mjs"
FIX="$TMP_ROOT/skip"
mkdir -p "$FIX/scripts/gates/static" "$FIX/scripts/tools" "$FIX/stories"
cp "$SKIP_TOOL_SOURCE" "$FIX/scripts/tools/skip-when-inputs-unchanged.mjs"
cat > "$FIX/scripts/gates/static/audit-content-quality.mjs" <<'JS'
import { readdirSync, readFileSync } from 'node:fs'
for (const name of readdirSync('stories').sort()) {
  const text = readFileSync(`stories/${name}`, 'utf8')
  if (name === 'crash') throw new Error('fixture crash')
  if (text.includes('BAD')) console.log(`[P1] fixture finding ${name}: ${text.trim()}`)
}
console.log('checked')
JS
cat > "$FIX/scripts/tools/extract-canonical-rules.mjs" <<'JS'
import { readFileSync } from 'node:fs'
const corpus = process.env.GOVERNANCE_CORPUS_ROOT || 'default'
if (readFileSync('rules.md', 'utf8').includes('GAP')) console.log(`GAPS fixture gap (${corpus})`)
JS
printf 'BAD one\n' > "$FIX/stories/a.story"
printf 'fine\n' > "$FIX/rules.md"
printf 'not read by either check\n' > "$FIX/README.md"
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
if [ "$EXIT_CODE" = 0 ] && msg_has '[P1] fixture finding a.story: BAD one' && ! msg_has 'Canonical-rule' && [ -f "$STATE_FILE" ] \
  && jq -e 'has("audit-content-quality") and has("extract-canonical-rules")' "$STATE_FILE" >/dev/null; then
  pass 'BL-520 first run: both checks run, finding reported, inputs recorded under .git/governance-runtime'
else
  fail "BL-520 first run (exit=$EXIT_CODE stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"
fi
if [ "$(git -C "$FIX" status --porcelain --untracked-files=all)" = "$BEFORE_STATUS" ]; then
  pass 'BL-520 record never lands in the work tree'
else
  fail "BL-520 record never lands in the work tree ($(git -C "$FIX" status --porcelain --untracked-files=all))"
fi

run_skip
if quiet; then pass 'BL-520 nothing the checks read changed → neither runs, silent'; else fail "BL-520 unchanged → silent (stdout=$STDOUT_TEXT stderr=$STDERR_TEXT)"; fi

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
if quiet; then pass 'BL-520 a file neither check reads changed → still silent'; else fail "BL-520 unread file (stdout=$STDOUT_TEXT)"; fi

printf '// rule changed\n' >> "$FIX/scripts/gates/static/audit-content-quality.mjs"
run_skip
if msg_has '[P1] fixture finding a.story: BAD two' && ! msg_has 'Canonical-rule'; then
  pass 'BL-520 the check program itself changed → it runs again'
else
  fail "BL-520 check program changed (stdout=$STDOUT_TEXT)"
fi

printf 'fine\n' > "$FIX/stories/b.story"
run_skip
if msg_has '[P1] fixture finding a.story: BAD two' && ! msg_has 'Canonical-rule'; then
  pass 'BL-520 a new file in a listed directory → content-quality runs again'
else
  fail "BL-520 new file in listed directory (stdout=$STDOUT_TEXT)"
fi

printf 'GAP here\n' > "$FIX/rules.md"
run_skip
if msg_has 'GAPS fixture gap (one)' && ! msg_has 'Content-quality'; then
  pass 'BL-520 only the check whose input changed runs (rules.md → extraction only)'
else
  fail "BL-520 per-check inputs (stdout=$STDOUT_TEXT)"
fi
CORPUS=two run_skip
if msg_has 'GAPS fixture gap (two)' && ! msg_has 'Content-quality'; then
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
