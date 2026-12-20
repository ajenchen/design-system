#!/bin/bash
# Tests for check_audit_sample_escape.sh
#
# Hook(PreToolUse Agent):dispatch prompt 含 sample escape clause → BLOCK(exit 2)。
# Only enforce on prompt containing audit-related keyword(audit / Dim N / DS-wide / sub-agent / sweep)。
# Escape:prompt 含 `@audit-sample-allow:` 整 prompt 豁免。
# 違規 stderr「🚨 AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER」+ exit 2。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_audit_sample_escape.sh"

if [ ! -f "$HOOK" ]; then echo "FATAL: hook not found: $HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

run_hook() {
  local tool="$1"; local prompt="$2"
  local payload
  payload=$(jq -n --arg tn "$tool" --arg p "$(with_budget "$tool" "$prompt")" \
    '{tool_name: $tn, tool_input: {prompt: $p}}')
  STDOUT=$(mktemp); STDERR=$(mktemp)
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent, exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit=2 + needle '$needle', got exit $EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_audit_sample_escape tests ==="

# 派工前環境閘(BL-750)量的是跑測試那台機器;其他格不測它,先用測試接縫固定成寬鬆的數字(只換量到的數字,判定同一段)。
# 環境閘自己的兩面在檔尾 EV1–EV13;EV12 拿掉接縫、用真的量測。
export GOVERNANCE_DISPATCH_ENV_SAMPLE='{"load1":1,"freeMemGB":64,"cpus":8}'
# 每次派工都要有預算行(BL-606):其他格不測它,helper 一律在 prompt 前補一行四項齊全的預算(B 段與 BG 段自己寫)。
FULL_BUDGET='派工預算:代理 1 個、花費 10 萬 token、牆鐘 30 分鐘、治理佔比 0%'
TWO_BUDGET='派工預算:代理 1 個、牆鐘 20 分鐘'
with_budget() { case "$1" in Agent|Task|Workflow) printf '%s\n%s' "$FULL_BUDGET" "$2" ;; *) printf '%s' "$2" ;; esac; }

# 1. Non-Agent tool → skip
run_hook "Bash" "audit DS-wide sample top 5"
expect_pass_silent "1. non-Agent tool → skip"

# 2. Agent dispatch without audit keyword → skip
run_hook "Agent" "refactor this function please"
expect_pass_silent "2. non-audit prompt → skip"

# 3. Agent + audit keyword + NO sample keyword → silent
run_hook "Agent" "audit Dim 12 DS-wide full sweep all components"
expect_pass_silent "3. audit prompt without sample escape → silent"

# 4. Agent + audit + 'sample top 10' → BLOCK
run_hook "Agent" "audit Dim 24 DS-wide sample top 10 components"
expect_block "4. sample top N → block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"

# 5. Agent + audit + 'sampled components' → BLOCK
run_hook "Agent" "Dim 40 DS-wide sub-agent dispatch, sampled components only"
expect_block "5. sampled components → block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"

# 6. Agent + audit + 'heavy agent needed' → BLOCK
run_hook "Agent" "audit sweep all 53 dim, heavy agent needed for Dim 25"
expect_block "6. heavy agent needed → block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"

# 6b. 2026-12-07 BL-311:SKILL「禁含」清單的 subset 單字(原本只認 representative subset)→ BLOCK;第 3 題(沒有 subset)照舊 silent
run_hook "Agent" "audit Dim 12 DS-wide, scan a subset of components"
expect_block "6b. bare subset → block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"

# 7. Escape allowlist → silent
run_hook "Agent" "// @audit-sample-allow: rare integration test scope
audit Dim 99 sample top 3"
expect_pass_silent "7. @audit-sample-allow escape → silent"

# ── 派工預算提醒(2026-11-27;AGENTS.md「分診與預算」「派工先寫預算(代理數/花費/牆鐘/治理佔比)」)──
# 模擬 adapter 啟動的 session:Git-owned runtime root(照 test_check_solo_workflow.sh 的做法)
# GOVERNANCE_READ_ONLY=0 要明寫(2026-11-27 CI 紅的根因):run-all.sh(hooks:test、CI hooks-linux)export
# GOVERNANCE_READ_ONLY=1,功能狀態一律唯讀 → 記號落不了地。直接跑本檔時沒有這個變數,所以本機綠、經 run-all 紅
#(與 Linux / macOS 無關,本機 `bash tests/run-all.sh test_check_audit_sample_escape.sh` 一樣紅)。
# test_check_solo_workflow.sh 開頭 export GOVERNANCE_READ_ONLY=0 是同一個理由;唯讀那一面由下面 B7 單獨鎖。
BUDGET_TMP=$(mktemp -d)
[ -n "${BUDGET_TMP:-}" ] && [ -d "$BUDGET_TMP" ] || { echo "❌ mktemp -d failed(BUDGET_TMP;TMPDIR=${TMPDIR:-unset})" >&2; exit 1; }
BUDGET_TMP="$(cd "$BUDGET_TMP" && pwd -P)"
trap 'rm -rf "$BUDGET_TMP"' EXIT
git -C "$BUDGET_TMP" init -q
BUDGET_GIT_DIR="$(cd "$(git -C "$BUDGET_TMP" rev-parse --absolute-git-dir)" && pwd -P)"
run_budget() { # run_budget <session> <prompt> [READ_ONLY 值,預設 0 = adapter 啟動的一般 session]:同時收 stdout
  local payload
  payload=$(jq -n --arg s "$1" --arg p "$2" '{hook_event_name:"PreToolUse", session_id:$s, tool_name:"Agent", tool_input:{prompt:$p}}')
  set +e
  BUDGET_OUT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY="${3:-0}" GOVERNANCE_PROJECT_DIR="$BUDGET_TMP" GOVERNANCE_RUNTIME_ROOT="$BUDGET_GIT_DIR/governance-runtime" \
    GOVERNANCE_STATE_DIR="$BUDGET_GIT_DIR/governance-runtime" GOVERNANCE_TELEMETRY_OPT_IN=0 bash "$HOOK" 2>"$BUDGET_TMP/stderr")
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$BUDGET_TMP/stderr")
}
expect_budget() { # expect_budget <name> reminder|silent
  local name="$1" want="$2" got=silent
  if [ -n "$BUDGET_OUT" ]; then
    if printf '%s' "$BUDGET_OUT" | jq -e '.governanceContext.hookEventName == "PreToolUse" and (.governanceContext.message | contains("派工先寫預算(代理數/花費/牆鐘/治理佔比)"))' >/dev/null 2>&1; then got=reminder; else got=malformed; fi
  fi
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ "$got" = "$want" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (want $want, got $got, exit=$EXIT, stdout=$BUDGET_OUT, stderr=$STDERR_TEXT)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}
run_budget "sess-A" "幫我把 Button 的 spec 讀一遍"
expect_block "B1. 派工沒寫預算行 → 擋(BL-606;改前只提醒)" "派工沒寫預算(BL-606"
run_budget "sess-A" "$TWO_BUDGET
幫我把 Button 的 spec 讀一遍"
expect_budget "B1a. 有代理數與牆鐘、四項沒寫齊、session 第一次 → 非阻擋提醒(引 AGENTS.md 原文)" reminder
# B1b(2026-11-27):提醒帶「品質前提」一句 —— 預算用滿是交棒、不是停工,規格項與驗證不得因省而略(AGENTS.md「# 自主執行 canonical」第一段)
QUALITY_CLAUSE='規格項與驗證不得因省而略'
has_quality_clause() { printf '%s' "$1" | jq -e --arg c "$QUALITY_CLAUSE" '.governanceContext.message | contains($c)' >/dev/null 2>&1; }
if has_quality_clause "$BUDGET_OUT"; then
  echo "  PASS  B1b. 提醒含品質前提一句"; PASS=$((PASS+1))
else
  echo "  FAIL  B1b. 提醒缺品質前提一句(stdout=$BUDGET_OUT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B1b"
fi
# B1c(對照組,M32):hook 副本把那一句拿掉 → 同一個判定要紅(證明 B1b 不是恆綠)
mkdir -p "$BUDGET_TMP/broken"
sed "s/^BUDGET_QUALITY_CLAUSE=.*/BUDGET_QUALITY_CLAUSE=''/" "$HOOK" >"$BUDGET_TMP/broken/check_audit_sample_escape.sh"
BROKEN_OUT=$(jq -n --arg b "$TWO_BUDGET" '{hook_event_name:"PreToolUse", session_id:"sess-broken", tool_name:"Agent", tool_input:{prompt:($b + "\n幫我把 Button 的 spec 讀一遍")}}' \
  | GOVERNANCE_READ_ONLY=1 GOVERNANCE_TELEMETRY_OPT_IN=0 bash "$BUDGET_TMP/broken/check_audit_sample_escape.sh" 2>/dev/null)
if grep -q "^BUDGET_QUALITY_CLAUSE=''" "$BUDGET_TMP/broken/check_audit_sample_escape.sh" \
  && printf '%s' "$BROKEN_OUT" | jq -e '.governanceContext.message | contains("派工先寫預算(代理數/花費/牆鐘/治理佔比)")' >/dev/null 2>&1 \
  && ! has_quality_clause "$BROKEN_OUT"; then
  echo "  PASS  B1c. 對照組:拿掉那一句 → B1b 的判定認得出缺(會紅)"; PASS=$((PASS+1))
else
  echo "  FAIL  B1c. 對照組沒有如預期(stdout=$BROKEN_OUT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B1c"
fi
run_budget "sess-A" "派工預算:代理 2 個、花費 1 包額度、牆鐘 30 分鐘、治理佔比 20%
幫我把 Button 的 spec 讀一遍"
expect_budget "B2. prompt 寫了派工預算那一行 → 落記號、silent" silent
if grep -qF '"session_id":"sess-A"' "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl" 2>/dev/null; then
  echo "  PASS  B2b. 記號落在 Git-owned runtime 的 dispatch-budget.jsonl"; PASS=$((PASS+1))
else
  echo "  FAIL  B2b. 記號沒落地"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B2b"
fi
# B2c.(2026-12-08,BL-338)AGENTS.md 那一句加了治理佔比:只寫舊三項(代理 / 花費 / 牆鐘)的那一行不算寫了預算 → 照樣提醒(對照 B2:補上治理佔比 → 靜默)
run_budget "sess-T" "派工預算:代理 2 個、花費 1 包額度、牆鐘 30 分鐘
幫我把 Button 的 spec 讀一遍"
expect_budget "B2c. 預算行少了治理佔比 → 提醒" reminder
run_budget "sess-A" "$TWO_BUDGET
再派一個:讀 Tag 的 spec"
expect_budget "B3. 同 session 已有記號 → silent" silent
run_budget "sess-A" "再派一個:讀 Tag 的 spec"
expect_block "B3b. 同 session 已有記號、這次派工沒寫預算行 → 照樣擋(每次派工都判)" "派工沒寫預算(BL-606"
run_budget "sess-B" "$TWO_BUDGET
讀 Tag 的 spec"
expect_budget "B4. 另一個 session 沒有記號 → 提醒(互不影響)" reminder
# B4b.(2026-11-27 規格核對必修 3)同 session 第二次、prompt 仍沒寫預算 → 靜默(提醒只在第一次;第一次提醒時已落 kind=reminded)
run_budget "sess-B" "$TWO_BUDGET
再讀一次 Tag 的 spec"
expect_budget "B4b. 同 session 第二次、無記號 → silent(只提醒第一次)" silent
if jq -e 'select(.session_id == "sess-B" and .kind == "reminded")' "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl" >/dev/null 2>&1; then
  echo "  PASS  B4c. 第一次提醒時落了 kind=reminded 記號"; PASS=$((PASS+1))
else
  echo "  FAIL  B4c. 提醒記號沒落地"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B4c"
fi
run_budget "sess-B" "$TWO_BUDGET
audit Dim 99 sample top 3 components"
if [ "$EXIT" = "2" ] && [ -z "$BUDGET_OUT" ] && grep -qF 'AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER' <<<"$STDERR_TEXT"; then
  echo "  PASS  B5. 抽樣條款照擋(擋下時 stdout 不帶提醒)"; PASS=$((PASS+1))
else
  echo "  FAIL  B5. block contract changed (exit=$EXIT stdout=$BUDGET_OUT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B5"
fi
# B6.(2026-11-27 再驗 nonMust)新 session 第一次派工就被抽樣條款擋下 → 提醒沒送出 → 不落「已提醒」記號;
#     第二次正常派工照樣提醒,第三次才靜默(以前算出提醒就落記號 → 第二次 0B,整個 session 再也看不到)
run_budget "sess-Q" "$TWO_BUDGET
audit Dim 3 sample top 3 components"
if [ "$EXIT" = "2" ] && [ -z "$BUDGET_OUT" ]; then
  echo "  PASS  B6a. sess-Q 第一次被抽樣條款擋下(exit 2、stdout 不送)"; PASS=$((PASS+1))
else
  echo "  FAIL  B6a. 預期被擋(exit=$EXIT stdout=$BUDGET_OUT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B6a"
fi
run_budget "sess-Q" "$TWO_BUDGET
讀 Tag 的 spec"
expect_budget "B6b. 第一次被擋、提醒沒送出 → 第二次仍提醒" reminder
run_budget "sess-Q" "$TWO_BUDGET
再讀 Badge 的 spec"
expect_budget "B6c. 提醒送出之後 → 同 session 靜默" silent
# B7. READ_ONLY=1(CI replay / hooks:test 的 run-all.sh):功能狀態唯讀 → 一筆都不寫;記不住 → 同 session 每次都提醒
#     (hook 檔頭「寫不了 runtime 狀態時記不住 → 照舊每次提醒」)
BUDGET_LINES_BEFORE=$(wc -l < "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl" 2>/dev/null | tr -d ' ')
run_budget "sess-RO" "$TWO_BUDGET
讀 Tag 的 spec" 1
expect_budget "B7a. READ_ONLY=1 第一次 → 提醒" reminder
run_budget "sess-RO" "$TWO_BUDGET
再讀 Badge 的 spec" 1
expect_budget "B7b. READ_ONLY=1 記不住 → 第二次照樣提醒" reminder
BUDGET_LINES_AFTER=$(wc -l < "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl" 2>/dev/null | tr -d ' ')
if [ -n "$BUDGET_LINES_BEFORE" ] && [ "$BUDGET_LINES_BEFORE" = "$BUDGET_LINES_AFTER" ] \
  && ! grep -qF '"sess-RO"' "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl"; then
  echo "  PASS  B7c. READ_ONLY=1 一筆都沒寫(${BUDGET_LINES_BEFORE} 行 → ${BUDGET_LINES_AFTER} 行)"; PASS=$((PASS+1))
else
  echo "  FAIL  B7c. READ_ONLY=1 仍寫入(${BUDGET_LINES_BEFORE:-?} → ${BUDGET_LINES_AFTER:-?})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B7c"
fi

# ── 派工單只准引 --brief 全文(2026-12-14,BL-502;README 第 11 條)──
# 錨例原句(tbl2-f2-brief.md:14)→ 擋;同一句補「全文」→ 放行(兩面);寫在 prompt 指到的 tmp/ 交接檔裡(絕對 / 相對路徑)一樣擋
ANCHOR_LINE='2. 規格基準：在 ds163 跑 `node scripts/generators/backlog.mjs --brief BL-011`,範圍是第 20–21 列加上 evidence 最後一條。'
run_hook "Agent" "$ANCHOR_LINE"
expect_block "BR1. prompt 指定 --brief 第 20–21 列(錨例原句)→ block" "派工單只准引 --brief 全文"
run_hook "Agent" "2. 規格基準：在 ds163 跑 \`node scripts/generators/backlog.mjs --brief BL-011\` 的全文;這包負責第 20–21 列。"
expect_pass_silent "BR2. 同一行寫「全文」、另標負責第幾列 → 放行"
run_hook "Agent" "規格 = 在副本跑 \`node scripts/generators/backlog.mjs --brief BL-502\` 的全文。"
expect_pass_silent "BR3. 只寫 --brief 全文 → 放行"
run_hook "Agent" "規格 = \`node scripts/generators/backlog.mjs --brief BL-011\`。
這包負責第 20–21 列。"
expect_pass_silent "BR4. 列號寫在別一行(沒有 --brief)→ 放行(逐行判;README 第 11 條「靠人」那一段照實寫)"
mkdir -p "$BUDGET_TMP/tmp/notes"
printf '# 派工單\n\n%s\n' "$ANCHOR_LINE" >"$BUDGET_TMP/tmp/notes/x-brief.md"
run_hook "Agent" "讀 $BUDGET_TMP/tmp/notes/x-brief.md 照做,回報用中文。"
expect_block "BR5. prompt 指到的 tmp/ 交接檔(絕對路徑)裡指定第幾列 → block" "派工單只准引 --brief 全文"
BR_PAYLOAD=$(jq -n --arg cwd "$BUDGET_TMP" '{hook_event_name:"PreToolUse", cwd:$cwd, tool_name:"Agent", tool_input:{prompt:($b + "\n先讀「tmp/notes/x-brief.md」再開工")}}' --arg b "$FULL_BUDGET")
set +e
BR_STDERR=$(printf '%s' "$BR_PAYLOAD" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
EXIT=$?
set -e
STDERR_TEXT="$BR_STDERR"
expect_block "BR6. 相對路徑(照 payload 的 cwd)指到的交接檔 → block" "派工單只准引 --brief 全文"
printf '# 派工單\n\n2. 規格基準：在 ds163 跑 `node scripts/generators/backlog.mjs --brief BL-011` 的全文;這包負責第 20–21 列。\n' >"$BUDGET_TMP/tmp/notes/x-brief.md"
run_hook "Agent" "讀 $BUDGET_TMP/tmp/notes/x-brief.md 照做,回報用中文。"
expect_pass_silent "BR7. 同一份交接檔改成「全文」→ 放行(BR5 的另一面)"
BR_POST=$(jq -n --arg p "$ANCHOR_LINE" '{hook_event_name:"PostToolUse", tool_name:"Agent", tool_input:{prompt:$p}, tool_response:{content:"done"}}')
set +e
printf '%s' "$BR_POST" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" >/dev/null 2>"$BUDGET_TMP/br-post-err"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$BUDGET_TMP/br-post-err")
expect_pass_silent "BR8. PostToolUse(子代理輸出)不判派工單"

# 兩份交接檔路徑用「、」「,」相連(派工單常見寫法;2026-12-14 規格核對實測:「、」沒當分隔時整串被當成一條不存在的路徑 → 漏擋)
# s1.md 是無害的交接檔,r6.md 是錨例那一行;每一種相連法都要兩面:r6 有錨例 → 擋,r6 改成「全文」→ 放行
br_cwd_hook() {
  local payload
  payload=$(jq -n --arg cwd "$BUDGET_TMP" --arg p "$(with_budget Agent "$1")" '{hook_event_name:"PreToolUse", cwd:$cwd, tool_name:"Agent", tool_input:{prompt:$p}}')
  set +e
  STDERR_TEXT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
  EXIT=$?
  set -e
}
printf '# 交接\n\n回報用白話中文。\n' >"$BUDGET_TMP/tmp/notes/s1.md"
printf '# 派工單\n\n%s\n' "$ANCHOR_LINE" >"$BUDGET_TMP/tmp/notes/r6.md"
br_cwd_hook "讀 tmp/notes/s1.md、tmp/notes/r6.md 照做"
expect_block "BR9. 兩份路徑以「、」相連、第二份是錨例 → block" "派工單只准引 --brief 全文"
br_cwd_hook "讀 tmp/notes/s1.md,tmp/notes/r6.md 照做"
expect_block "BR10. 兩份路徑以「,」相連、第二份是錨例 → block" "派工單只准引 --brief 全文"
br_cwd_hook "先讀tmp/notes/r6.md再開工"
expect_block "BR11. 路徑前面緊貼別的字(「先讀tmp/…」)→ 退一步從 tmp/ 起算、讀得到 → block" "派工單只准引 --brief 全文"
printf '# 派工單\n\n2. 規格基準：在 ds163 跑 `node scripts/generators/backlog.mjs --brief BL-011` 的全文;這包負責第 20–21 列。\n' >"$BUDGET_TMP/tmp/notes/r6.md"
br_cwd_hook "讀 tmp/notes/s1.md、tmp/notes/r6.md 照做"
expect_pass_silent "BR12. 同一串「、」相連、r6 改成「全文」→ 放行(BR9 的另一面)"
br_cwd_hook "讀 tmp/notes/s1.md,tmp/notes/r6.md 照做"
expect_pass_silent "BR13. 同一串「,」相連、r6 改成「全文」→ 放行(BR10 的另一面)"
# BR14-BR16(BL-502 NR1,2026-12-14 再驗核對):兩份路徑用「和」「與」緊貼相連 —— 舊版整串當成一條路徑、兩份都讀不到
printf '# 派工單\n\n%s\n' "$ANCHOR_LINE" >"$BUDGET_TMP/tmp/notes/r6.md"
br_cwd_hook "讀 tmp/notes/s1.md和tmp/notes/r6.md 照做"
expect_block "BR14. 兩份路徑以「和」緊貼相連、第二份是錨例 → block" "派工單只准引 --brief 全文"
br_cwd_hook "讀 tmp/notes/s1.md與tmp/notes/r6.md 照做"
expect_block "BR15. 兩份路徑以「與」緊貼相連、第二份是錨例 → block" "派工單只准引 --brief 全文"
printf '# 派工單\n\n2. 規格基準：在 ds163 跑 `node scripts/generators/backlog.mjs --brief BL-011` 的全文;這包負責第 20–21 列。\n' >"$BUDGET_TMP/tmp/notes/r6.md"
br_cwd_hook "讀 tmp/notes/s1.md和tmp/notes/r6.md 照做"
expect_pass_silent "BR16. 同一串「和」相連、r6 改成「全文」→ 放行(BR14 的另一面)"
# 路徑本身含「和」:整條先試、讀得到就不切
mkdir -p "$BUDGET_TMP/tmp/notes/和解"
printf '# 派工單\n\n%s\n' "$ANCHOR_LINE" >"$BUDGET_TMP/tmp/notes/和解/r7.md"
br_cwd_hook "讀 tmp/notes/和解/r7.md 照做"
expect_block "BR16b. 路徑本身含「和」(資料夾名)→ 整條先試、讀得到 → block" "派工單只准引 --brief 全文"

# ── 派工 effort 要等於 user 說的算力檔(BL-571)──
# 對照表只住 packages/governance/canonical/providers.json <provider>.runtime.effortLabels;下面的複本(EF6–EF9)證明 hook 讀的是正本、不是自己帶的清單。
# 錨:2026-12-01 派工原句含「fable 5.2 超高算力」配 effort max;2026-12-04 派工「由 user 指名用 Fable 5.2、超高算力」配 xhigh。
run_effort() { # run_effort <prompt> <effort(空 = 沒寫)> [corpus root]
  local payload
  payload=$(jq -nc --arg p "$(with_budget Agent "$1")" --arg e "$2" '{hook_event_name:"PreToolUse", tool_name:"Agent", tool_input:({prompt:$p} + (if $e == "" then {} else {effort:$e} end))}')
  set +e
  if [ -n "${3:-}" ]; then
    STDERR_TEXT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY=1 GOVERNANCE_CORPUS_ROOT="$3" bash "$HOOK" 2>&1 >/dev/null)
  else
    STDERR_TEXT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
  fi
  EXIT=$?
  set -e
}
EF_ANCHOR='表格修正的部分照 user 2026-12-01 逐字指定:「表格修正的部分用 fable 5.2 超高算力去定義和框架和驗證是否合規」。'
run_effort "$EF_ANCHOR" max
expect_block "EF1. 引 user「超高算力」配 effort max(2026-12-01 錨例)→ block 並指名 xhigh" "「超高算力」 = xhigh;這次派工 effort = max"
run_effort "$EF_ANCHOR" xhigh
expect_pass_silent "EF2. 同一句配 xhigh → 放行(EF1 的另一面)"
run_effort "$EF_ANCHOR" ""
expect_block "EF3. 同一句沒寫 effort → block(會照模型預設跑)" "這次派工 effort = 沒寫"
run_effort "照 story-rules.md「範例最高準則」與「Technical probe visibility」核對,回報用中文。" max
expect_pass_silent "EF4. 沒有「<檔名>算力」(只有「範例最高準則」)→ 不管"
run_effort 'user 說「fable 5.2 超高算力」,上一輪我寫成最高算力。這次照 user 的。' max
expect_block "EF5a. 引號裡的 user 原話優先:引號內「超高算力」、引號外「最高算力」配 max → block" "「超高算力」 = xhigh"
run_effort "請用最高算力做這一輪驗證。" xhigh
expect_block "EF5b. 「最高算力」配 xhigh → block 並指名 max" "「最高算力」 = max"
run_effort "請用最高算力做這一輪驗證。" max
expect_pass_silent "EF5c. 「最高算力」配 max → 放行"
run_effort 'user 說「fable 5.2 超高算力」,協調者寫成「最高算力 / effort max」。' ""
expect_pass_silent "EF5d. 引號裡同時點到兩個不同的檔(在描述這次錯誤本身)→ 分不出要哪一個,不判"
EF_ROOT="$BUDGET_TMP/effort-root"
mkdir -p "$EF_ROOT/packages/governance/canonical"
EF_REGISTRY_SRC="$SCRIPT_DIR/../../../../governance/canonical/providers.json"
jq '(.providers[] | select(.id == "claude") | .runtime.effortLabels.labels["超高"]) = "max"' "$EF_REGISTRY_SRC" >"$EF_ROOT/packages/governance/canonical/providers.json"
run_effort "$EF_ANCHOR" max "$EF_ROOT"
expect_pass_silent "EF6. 正本複本把「超高」改成 max → 同一句配 max 放行(hook 讀正本,不帶自己的清單)"
run_effort "$EF_ANCHOR" xhigh "$EF_ROOT"
expect_block "EF7. 同一份複本配 xhigh → block(EF6 的另一面)" "「超高算力」 = max"
jq 'del(.providers[] | select(.id == "claude") | .runtime.effortLabels)' "$EF_REGISTRY_SRC" >"$EF_ROOT/packages/governance/canonical/providers.json"
run_effort "$EF_ANCHOR" max "$EF_ROOT"
expect_pass_silent "EF8. provider 沒有 effortLabels(沒有這種選單)→ 不管"
EF_EMPTY="$BUDGET_TMP/effort-empty-root"
mkdir -p "$EF_EMPTY"
run_effort "$EF_ANCHOR" max "$EF_EMPTY"
expect_block "EF9. 有「算力」卻讀不到登記表 → 量具失效擋,不當成沒事" "派工 effort 量具失效"
if jq -e '(.providers[] | select(.id == "claude") | .runtime.effortLabels.labels) as $l | $l["超高"] == "xhigh" and $l["最高"] == "max"' "$EF_REGISTRY_SRC" >/dev/null 2>&1; then
  echo "  PASS  EF10. 正本 claude.runtime.effortLabels:超高 = xhigh、最高 = max(拿掉或改錯 → 紅)"; PASS=$((PASS+1))
else
  echo "  FAIL  EF10. 正本 claude.runtime.effortLabels 缺少或改錯(超高 / 最高)"; FAIL=$((FAIL+1)); FAILED_TESTS="$FAILED_TESTS EF10"
fi

# ── 派工前看本機環境(BL-750)──
# 錨:0.1.0-beta.168 協調者 2026-12-19 15:36Z 實測 8 核、負載 12.5、可用 0.2GB、check 鎖 4 號;門檻照交接 state/schedule.json。
EV_HAND="$BUDGET_TMP/tmp/ev"
mkdir -p "$EV_HAND/state" "$EV_HAND/sub" "$BUDGET_TMP/locks/check.q"
printf '# 派工單\n\n回報用白話中文。\n' >"$EV_HAND/brief.md"
printf '# 派工單\n\n重檢查照 check 鎖排隊:`ci-steps-for-changes.mjs --run --lock-dir=%s`。\n' "$BUDGET_TMP/locks" >"$EV_HAND/sub/lock-brief.md"
printf '# 派工單\n\n重檢查照 check 鎖排隊(`bash withlock.sh check <指令>`)。\n' >"$EV_HAND/sub/withlock-brief.md"
printf '{"dispatchOnlyIf":{"load1Below":8,"freeMemGBAtLeast":2,"checkQueueBelow":3},"dispatchOnlyIfNoLock":{"load1Below":8,"freeMemGBAtLeast":2,"maxConcurrentNew":3}}\n' >"$EV_HAND/state/schedule.json"
ev_hook() { # ev_hook <prompt> <sample JSON(空 = 真的量)> [event]
  local payload
  payload=$(jq -n --arg cwd "$BUDGET_TMP" --arg p "$(with_budget Agent "$1")" --arg ev "${3:-PreToolUse}" '{hook_event_name:$ev, cwd:$cwd, tool_name:"Agent", tool_input:{prompt:$p}, tool_response:{content:"done"}}')
  set +e
  if [ -n "$2" ]; then
    STDERR_TEXT=$(printf '%s' "$payload" | GOVERNANCE_DISPATCH_ENV_SAMPLE="$2" GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
  else
    STDERR_TEXT=$(printf '%s' "$payload" | env -u GOVERNANCE_DISPATCH_ENV_SAMPLE GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
  fi
  EXIT=$?
  set -e
}
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":12.5,"freeMemGB":16,"cpus":8}'
expect_block "EV1. 錨例負載 12.5、門檻 < 8(交接 schedule.json)→ block 並印實測" "1 分鐘負載 12.5(門檻 < 8;核心 8)"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_pass_silent "EV2. 同一份門檻、負載 2 → 放行(EV1 的另一面)"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":2,"freeMemGB":0.2,"cpus":8}'
expect_block "EV3. 錨例可用 0.2GB、門檻 ≥ 2GB → block" "可用記憶體 0.2GB(門檻 ≥ 2GB)"
mkdir -p "$BUDGET_TMP/locks/check.q/1-a" "$BUDGET_TMP/locks/check.q/2-b" "$BUDGET_TMP/locks/check.q/3-c"
ev_hook "讀 tmp/ev/sub/lock-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_block "EV4. 派工單寫了 --lock-dir=、check 鎖排 3 號、門檻 < 3 → block(從 sub/ 往上一層找到 schedule.json)" "check 鎖佇列 3 號(門檻 < 3"
rmdir "$BUDGET_TMP/locks/check.q/3-c"
ev_hook "讀 tmp/ev/sub/lock-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_pass_silent "EV5. 同一份派工、排 2 號 → 放行(EV4 的另一面)"
mkdir -p "$BUDGET_TMP/locks/check.q/3-c"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_pass_silent "EV6. 沒寫排鎖指令 → 用 dispatchOnlyIfNoLock(沒有佇列門檻),排 3 號也放行"
ev_hook "讀 tmp/ev/sub/withlock-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_block "EV7. 寫了 withlock.sh 卻沒有 --lock-dir=、門檻有 checkQueueBelow → 量具失效擋" "讀不到 check 鎖佇列"
CI_STEPS_LOCK_DIR="$BUDGET_TMP/locks" ev_hook "讀 tmp/ev/sub/withlock-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_block "EV7b. 同上、鎖目錄改由 CI_STEPS_LOCK_DIR 給 → 讀得到、排 3 號 → block" "check 鎖佇列 3 號"
ev_hook "幫我核對 BL-750 的規格,回報用白話中文。" '{"load1":17,"freeMemGB":16,"cpus":8}'
expect_block "EV8. 找不到 schedule.json → 預設核心數 × 2;負載 17、8 核 → block" "預設:核心數 8 × 2"
ev_hook "幫我核對 BL-750 的規格,回報用白話中文。" '{"load1":15,"freeMemGB":0.1,"cpus":8}'
expect_pass_silent "EV9. 找不到 schedule.json、負載 15 < 16 → 放行(預設不看記憶體;EV8 的另一面)"
ev_hook "讀 tmp/ev/brief.md 照做
@dispatch-env-allow: 只讀規格核對,不跑任何檢查" '{"load1":12.5,"freeMemGB":0.2,"cpus":8}'
expect_pass_silent "EV10. 逐次豁免 @dispatch-env-allow: <理由> → 放行"
ev_hook "讀 tmp/ev/brief.md 照做
@dispatch-env-allow:" '{"load1":12.5,"freeMemGB":16,"cpus":8}'
expect_block "EV10b. 豁免沒寫理由 → 照樣擋" "1 分鐘負載 12.5"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":"high","freeMemGB":16,"cpus":8}'
expect_block "EV11. 量到的不是數字 → 量具失效擋,不當成沒事" "量不到本機負載"
printf '{"dispatchOnlyIfNoLock":{"load1Below":0}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" ''
expect_block "EV12. 拿掉接縫、真的量(/proc 或 sysctl / uptime、vm_stat、getconf):門檻 < 0 必不合 → block 並印量到的負載" "1 分鐘負載"
printf '{"dispatchOnlyIfNoLock":{"load1Below":1e9,"freeMemGBAtLeast":0}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" ''
expect_pass_silent "EV12b. 拿掉接縫、真的量:門檻寬到必合 → 放行(EV12 的另一面:量具真的回了數字)"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":99,"freeMemGB":0,"cpus":8}' PostToolUse
expect_pass_silent "EV13. PostToolUse(子代理輸出)不判派工環境"

# ── 派工預算要寫出代理數與牆鐘(BL-606)── helper 不補預算行,直接組 payload
bg_hook() { # bg_hook <prompt>
  local payload
  payload=$(jq -n --arg cwd "$BUDGET_TMP" --arg p "$1" '{hook_event_name:"PreToolUse", cwd:$cwd, tool_name:"Agent", tool_input:{prompt:$p}}')
  set +e
  STDERR_TEXT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
  EXIT=$?
  set -e
}
mkdir -p "$BUDGET_TMP/tmp/bg"
printf '# 派工單\n\n%s\n\n回報用白話中文。\n' "$FULL_BUDGET" >"$BUDGET_TMP/tmp/bg/with-budget.md"
printf '# 派工單\n\n回報用白話中文。\n' >"$BUDGET_TMP/tmp/bg/no-budget.md"
bg_hook "讀 tmp/bg/with-budget.md 照做"
expect_pass_silent "BG1. 預算行只寫在 prompt 指到的派工單檔案裡 → 放行"
bg_hook "讀 tmp/bg/no-budget.md 照做"
expect_block "BG2. 派工單與 prompt 都沒有預算行 → 擋(BG1 的另一面)" "派工沒寫預算(BL-606"
bg_hook "派工預算:代理 2 個、花費 10 萬 token、治理佔比 10%
讀 Tag 的 spec"
expect_block "BG3. 只有代理數、沒寫牆鐘 → 擋" "沒有一行「派工預算」同時寫出代理數與牆鐘"
bg_hook "派工預算:花費 10 萬 token、牆鐘 40 分鐘、治理佔比 10%
讀 Tag 的 spec"
expect_block "BG4. 只有牆鐘、沒寫代理數 → 擋" "沒有一行「派工預算」同時寫出代理數與牆鐘"
bg_hook "派工預算:2 位代理、約 80 萬 token、牆鐘約 2 小時(等鎖不算)、治理佔比約 100%
讀 Tag 的 spec"
expect_pass_silent "BG5. 「2 位代理」「牆鐘約 2 小時」的寫法 → 放行"
bg_hook "代理 2 個、牆鐘 30 分鐘
讀 Tag 的 spec"
expect_block "BG6. 沒寫「派工預算」四個字 → 擋(只認預算行)" "派工沒寫預算(BL-606"
BG_POST=$(jq -n '{hook_event_name:"PostToolUse", tool_name:"Agent", tool_input:{prompt:"讀 Tag 的 spec"}, tool_response:{content:"done"}}')
set +e
STDERR_TEXT=$(printf '%s' "$BG_POST" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
EXIT=$?
set -e
expect_pass_silent "BG7. PostToolUse(子代理輸出)不判預算行"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:$FAILED_TESTS"
  exit 1
fi
