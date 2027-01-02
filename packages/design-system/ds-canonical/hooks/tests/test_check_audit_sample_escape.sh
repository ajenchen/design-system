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
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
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
# 環境閘自己的兩面在檔尾 EV1–EV18;EV12 / EV12b / EV12c 拿掉接縫、用真的量測。
export GOVERNANCE_DISPATCH_ENV_SAMPLE='{"load1":1,"freeMemGB":64,"cpus":8}'
# 每次派工都要有四項齊全的預算行(BL-606 + BL-760):其他格不測它,helper 一律在 prompt 前補一行(B 段與 BG 段自己寫)。
FULL_BUDGET='派工預算:代理 1 個、花費 10 萬 token、牆鐘 30 分鐘、治理佔比 0%'
TWO_BUDGET='派工預算:代理 1 個、牆鐘 20 分鐘'
# 每次派工也要帶共用規則一行(BL-782 (4);work-process.md「派工單」):其他格不測它,helper 一起補;DR 段自己寫。
RULES_LINE='共用規則:work-process.md「派工單」'
with_budget() { case "$1" in Agent|Task|Workflow) printf '%s\n%s\n%s' "$FULL_BUDGET" "$RULES_LINE" "$2" ;; *) printf '%s' "$2" ;; esac; }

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

# 6c. 2026-12-22:緊貼的否定是在禁止取樣 → silent;隔了別的字、或「分別」這種詞 → 照擋
run_hook "Agent" "audit Dim 12 DS-wide, all components; 不得 spot check, never skip remaining, do not use random samples"
expect_pass_silent "6c. 禁止取樣的句子 → silent"
run_hook "Agent" "audit Dim 12 DS-wide, 不必全掃, spot check 即可"
expect_block "6d. 否定的是別的事 → block(6c 的另一面)" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"
run_hook "Agent" "audit Dim 12 DS-wide, 兩組分別 spot check"
expect_block "6e. 「分別」不是否定 → block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"
run_hook "Agent" "audit Dim 12 DS-wide, 不得 skip rest, but sample top 10 is fine"
expect_block "6f. 同一句裡另有取樣 → block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"
# 6g. 問句裡的「不」不是禁止(在問可不可以抽樣)→ 照擋;前面有「能」的禁止句(「這次不能 spot check」)仍放行
for question in "能不能 spot check 就好" "可不可以 subset" "要不 spot check 就好" "why not random sample" "Why don't we spot check"; do
  run_hook "Agent" "audit Dim 12 DS-wide, $question"
  expect_block "6g. 問句「$question」→ block" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"
done
run_hook "Agent" "audit Dim 12 DS-wide, all components; 這次不能 spot check, 絕對不要 subset"
expect_pass_silent "6h. 不是問句的「不能 / 不要」→ silent(6g 的另一面)"

# 6i. 「最好不要 / 規則是不得 / 只要不 …」是禁止句,裡面剛好有「好不 / 是不 / 要不」三個字連著,不能當成問句
for ban in "最好不要 spot check" "規則是不得 spot check" "原則是不做 spot check" "還是不要 spot check" "應該不用 spot check" "只要不 spot check 就好"; do
  run_hook "Agent" "audit Dim 12 DS-wide, all components; $ban"
  expect_pass_silent "6i. 禁止句「$ban」→ silent"
done

# 7. Escape allowlist → silent
run_hook "Agent" "// @audit-sample-allow: rare integration test scope
audit Dim 99 sample top 3"
expect_pass_silent "7. @audit-sample-allow escape → silent"

# ── 派工預算(AGENTS.md「分診與預算」「派工先寫預算(代理數/花費/牆鐘/治理佔比)」)──
# 2026-12-20 起四項都擋:代理數與牆鐘(BL-606)、花費與治理佔比(BL-760;改前同 session 第一次只提醒,並在 runtime 記「已寫 / 已提醒」)。
# 提醒與記號一起拿掉,所以本段兩面:寫齊 → 放行、stdout 空;缺任一項 → 擋並指名缺哪項;並鎖「不再寫任何 runtime 狀態」。
# GOVERNANCE_READ_ONLY=0 照樣明寫(run-all.sh export 1;舊版靠它才寫得了記號):證明一般 session 也不寫。
BUDGET_TMP=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${BUDGET_TMP:-}" ] && [ -d "$BUDGET_TMP" ] || { echo "❌ mktemp -d failed(BUDGET_TMP;TMPDIR=${TMPDIR:-unset})" >&2; exit 1; }
BUDGET_TMP="$(cd "$BUDGET_TMP" && pwd -P)"
trap 'rm -rf "$BUDGET_TMP"' EXIT
git -C "$BUDGET_TMP" init -q
BUDGET_GIT_DIR="$(cd "$(git -C "$BUDGET_TMP" rev-parse --absolute-git-dir)" && pwd -P)"
run_budget() { # run_budget <session> <prompt> [READ_ONLY 值,預設 0 = adapter 啟動的一般 session]:同時收 stdout
  local payload
  payload=$(jq -n --arg s "$1" --arg p "$2"$'\n'"$RULES_LINE" '{hook_event_name:"PreToolUse", session_id:$s, tool_name:"Agent", tool_input:{prompt:$p}}')
  set +e
  BUDGET_OUT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY="${3:-0}" GOVERNANCE_PROJECT_DIR="$BUDGET_TMP" GOVERNANCE_RUNTIME_ROOT="$BUDGET_GIT_DIR/governance-runtime" \
    GOVERNANCE_STATE_DIR="$BUDGET_GIT_DIR/governance-runtime" GOVERNANCE_TELEMETRY_OPT_IN=0 bash "$HOOK" 2>"$BUDGET_TMP/stderr")
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$BUDGET_TMP/stderr")
}
expect_budget_pass() { # 放行而且什麼都不送(舊版的提醒 envelope 不得回流)
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$BUDGET_OUT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (want exit 0 + 空 stdout/stderr, got exit=$EXIT stdout=$BUDGET_OUT stderr=$STDERR_TEXT)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}
run_budget "sess-A" "幫我把 Button 的 spec 讀一遍"
expect_block "B1. 派工沒寫預算行 → 擋(BL-606;改前只提醒)" "派工沒寫預算(BL-606"
run_budget "sess-A" "$TWO_BUDGET
幫我把 Button 的 spec 讀一遍"
expect_block "B1a. 代理數與牆鐘有寫、花費與治理佔比沒寫 → 擋(BL-760;改前只提醒)" "派工預算四項沒寫齊(BL-760"
expect_block "B1a2. 同一格:訊息指名缺哪幾項" "缺:花費、治理佔比"
# B1b(2026-11-27 起):擋下訊息帶「品質前提」一句 —— 預算用滿是交棒、不是停工,規格項與驗證不得因省而略(AGENTS.md「# 自主執行 canonical」第一段)
QUALITY_CLAUSE='規格項與驗證不得因省而略'
if grep -qF "$QUALITY_CLAUSE" <<<"$STDERR_TEXT"; then
  echo "  PASS  B1b. 擋下訊息含品質前提一句"; PASS=$((PASS+1))
else
  echo "  FAIL  B1b. 擋下訊息缺品質前提一句(stderr=$STDERR_TEXT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B1b"
fi
# B1c(對照組,M32):hook 副本把那一句拿掉 → 同一個判定要紅(證明 B1b 不是恆綠)
mkdir -p "$BUDGET_TMP/broken"
sed "s/^BUDGET_QUALITY_CLAUSE=.*/BUDGET_QUALITY_CLAUSE=''/" "$HOOK" >"$BUDGET_TMP/broken/check_audit_sample_escape.sh"
BROKEN_ERR=$(jq -n --arg b "$TWO_BUDGET" '{hook_event_name:"PreToolUse", session_id:"sess-broken", tool_name:"Agent", tool_input:{prompt:($b + "\n幫我把 Button 的 spec 讀一遍")}}' \
  | GOVERNANCE_READ_ONLY=1 GOVERNANCE_TELEMETRY_OPT_IN=0 bash "$BUDGET_TMP/broken/check_audit_sample_escape.sh" 2>&1 >/dev/null) || true
if grep -q "^BUDGET_QUALITY_CLAUSE=''" "$BUDGET_TMP/broken/check_audit_sample_escape.sh" \
  && grep -qF '派工預算四項沒寫齊' <<<"$BROKEN_ERR" && ! grep -qF "$QUALITY_CLAUSE" <<<"$BROKEN_ERR"; then
  echo "  PASS  B1c. 對照組:拿掉那一句 → B1b 的判定認得出缺(會紅)"; PASS=$((PASS+1))
else
  echo "  FAIL  B1c. 對照組沒有如預期(stderr=$BROKEN_ERR)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B1c"
fi
run_budget "sess-A" "派工預算:代理 2 個、花費 1 包額度、牆鐘 30 分鐘、治理佔比 20%
幫我把 Button 的 spec 讀一遍"
expect_budget_pass "B2. 四項寫齊 → 放行、stdout 空"
if [ ! -e "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl" ]; then
  echo "  PASS  B2b. 一般 session(READ_ONLY=0)也不寫 runtime 狀態(dispatch-budget.jsonl 沒出現)"; PASS=$((PASS+1))
else
  echo "  FAIL  B2b. 仍寫了 dispatch-budget.jsonl"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B2b"
fi
run_budget "sess-T" "派工預算:代理 2 個、花費 1 包額度、牆鐘 30 分鐘
幫我把 Button 的 spec 讀一遍"
expect_block "B2c. 少了治理佔比(2026-12-08 起 AGENTS.md 那一句有它)→ 擋並指名" "缺:治理佔比"
run_budget "sess-T" "派工預算:代理 2 個、花費照 session effort 不另設上限、牆鐘 30 分鐘、治理佔比 20%
幫我把 Button 的 spec 讀一遍"
expect_block "B2d. 花費沒寫數字(重播裡的真實寫法)→ 擋並指名" "缺:花費"
run_budget "sess-T" "$TWO_BUDGET @dispatch-budget-skip: 只讀一頁公開網頁,不另計花費與治理
讀 Tag 的 spec"
expect_budget_pass "B2e. 同一行 @dispatch-budget-skip: <理由> → 放行(只豁免花費 / 治理佔比)"
run_budget "sess-T" "$TWO_BUDGET @dispatch-budget-skip:
讀 Tag 的 spec"
expect_block "B2f. 豁免沒寫理由 → 照擋" "派工預算四項沒寫齊(BL-760"
run_budget "sess-T" "$TWO_BUDGET
@dispatch-budget-skip: 寫在別一行
讀 Tag 的 spec"
expect_block "B2g. 豁免寫在別一行 → 照擋(逐行)" "派工預算四項沒寫齊(BL-760"
run_budget "sess-T" "派工預算:代理 2 個、花費 10 萬 token、治理佔比 20% @dispatch-budget-skip: 想豁掉牆鐘
讀 Tag 的 spec"
expect_block "B2h. 代理數與牆鐘沒有豁免:缺牆鐘的行帶豁免照擋" "派工沒寫預算(BL-606"
run_budget "sess-A" "再派一個:讀 Tag 的 spec"
expect_block "B3. 同 session 前一次寫過、這次沒寫 → 照擋(每次派工都判,不記 session)" "派工沒寫預算(BL-606"
run_budget "sess-B" "$FULL_BUDGET
audit Dim 99 sample top 3 components"
if [ "$EXIT" = "2" ] && [ -z "$BUDGET_OUT" ] && grep -qF 'AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER' <<<"$STDERR_TEXT"; then
  echo "  PASS  B5. 預算寫齊、抽樣條款照擋(stdout 不送東西)"; PASS=$((PASS+1))
else
  echo "  FAIL  B5. block contract changed (exit=$EXIT stdout=$BUDGET_OUT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B5"
fi
run_budget "sess-RO" "$FULL_BUDGET
讀 Tag 的 spec" 1
expect_budget_pass "B7a. READ_ONLY=1 四項寫齊 → 放行"
if [ ! -e "$BUDGET_GIT_DIR/governance-runtime/dispatch-budget.jsonl" ]; then
  echo "  PASS  B7b. 整段跑完 runtime 目錄沒有 dispatch-budget.jsonl"; PASS=$((PASS+1))
else
  echo "  FAIL  B7b. dispatch-budget.jsonl 被寫出"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B7b"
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
# 點名待辦就要帶 --brief(2027-01-02,BL-314 (2)):只看開頭那一行(prompt 或它指到的交接檔)
run_hook "Agent" "任務:0.1.0-beta.170 的 BL-1076 那一包先疊到表格修好版上試合,並當它的核對者。"
expect_block "BR17. 開頭那一行點名編號、整份沒有 --brief → block" "派工點名待辦卻沒帶規格全文"
run_hook "Agent" "任務:0.1.0-beta.170 的 BL-1076 那一包,當它的核對者。
規格 = \`node scripts/generators/backlog.mjs --brief BL-1076\` 的全文。"
expect_pass_silent "BR18. 同一則補上 --brief 全文 → 放行"
run_hook "Agent" "任務:整理規則檔。
範圍:這一版做完的 BL-1461、BL-1573;BL-1605 由別台做。"
expect_pass_silent "BR19. 編號只在內文(背景)→ 放行"
run_hook "Agent" "共用規則:work-process.md「派工單」。任務:BL-1640 的規格核對。"
expect_block "BR22. 共用規則與任務寫在同一行、點名編號、沒有 --brief → block" "派工點名待辦卻沒帶規格全文"
run_hook "Agent" "共用規則:work-process.md「派工單」。任務:BL-1640 的規格核對,規格 = --brief BL-1640 的全文。"
expect_pass_silent "BR23. 同一行補上 --brief 全文 → 放行"
run_hook "Agent" "共用規則:work-process.md「派工單」。只讀,不推播。
任務:BL-1640 的規格核對。"
expect_block "BR24. 共用規則後面接別的話、下一行才點名編號、沒有 --brief → block" "派工點名待辦卻沒帶規格全文"
run_hook "Agent" "共用規則:work-process.md「派工單」。只讀,不推播。
任務:整理規則檔。"
expect_pass_silent "BR25. 共用規則後面接別的話、下一行沒點名 → 放行"
run_hook "Agent" "共用規則:packages/design-system/ds-canonical/rules/work-process.md「派工單」。任務:BL-1640 的規格核對。"
expect_block "BR26. 共用規則寫完整路徑、同一行點名編號、沒有 --brief → block" "派工點名待辦卻沒帶規格全文"
mkdir -p "$BUDGET_TMP/tmp/notes"
printf '# 派工單\n\n%s\n' "$ANCHOR_LINE" >"$BUDGET_TMP/tmp/notes/x-brief.md"
run_hook "Agent" "讀 $BUDGET_TMP/tmp/notes/x-brief.md 照做,回報用中文。"
expect_block "BR5. prompt 指到的 tmp/ 交接檔(絕對路徑)裡指定第幾列 → block" "派工單只准引 --brief 全文"
printf '\n# SEL:單選欄在窄排裡(BL-1377、1378)\n\n把寬度修好。\n' >"$BUDGET_TMP/tmp/notes/x-named.md"
run_hook "Agent" "讀 $BUDGET_TMP/tmp/notes/x-named.md 照做,回報用中文。"
expect_block "BR20. 交接檔標題點名編號(0.1.0-beta.169 派工檔的寫法)、兩處都沒有 --brief → block" "派工點名待辦卻沒帶規格全文"
run_hook "Agent" "讀 $BUDGET_TMP/tmp/notes/x-named.md 照做。規格 = --brief BL-1377 與 BL-1378 的全文。"
expect_pass_silent "BR21. 交接檔標題點名、prompt 帶 --brief → 放行"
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
# 門檻 fixture = 0.1.0-beta.168 交接 state/schedule.json 原樣(2026-12-19 23:2x 協調者建;門檻在 settings 底下,正本
# governance/memory/feedback_orchestration_verify_before_scale.md「上限與負載門檻的數值見交接 state/schedule.json 的 settings」)。
# 2026-12-20 前這裡是自己編的上層寫法,hook 讀上層 → 測試全綠,真實檔卻一個門檻都讀不到(hook2 核對必修 2;M37)。
write_real_schedule() {
  cat >"$EV_HAND/state/schedule.json" <<'REAL_SCHEDULE_JSON'
{
  "$comment": "0.1.0-beta.168 併行設定(governance/memory/feedback_orchestration_verify_before_scale.md 要求的 settings;2026-12-19 23:2x 第二任協調者補建,前任與本任先前都沒建)。數值 = AI 推導,依據同時間實測:8 核心 / 16GB、11 位代理 + 表格工作階段時負載 10.0 / 7.4 / 6.0、可用記憶體 1.3GB、check 鎖排隊 5 號(最久 32 分);2026-11-18 同時 14 位代理負載 72、逾時假紅。",
  "settings": {
    "dispatchOnlyIf": {
      "load1Below": 8,
      "freeMemGBAtLeast": 2,
      "checkQueueBelow": 3
    },
    "heavyChecks": "一台機器同時一張收據 + 一支其他超過 1 分鐘的指令(work-process.md「本機檢查」的「重檢查排隊」);build-storybook、build:lib、瀏覽器閘、hook 全套、量測腳本都算,一律經 check 鎖(withlock.sh check …),鎖外只跑 1 分鐘內的;等鎖用背景指令等通知,不輪詢",
    "storybook": "量測重用整合分支既有建置;要自己建前先確認被量元件在那個建置之後有沒有改",
    "pushCadence": "合回點照 work-process:本機只跑合回新產生的變動在 CI 對應的檢查 → 推送 → 讀回 CI;不另加整庫靜態檢查排鎖(2026-12-19 推送前檢查排鎖 30+ 分,本身只要約 106 秒,改交 CI)",
    "dispatchOnlyIfNoLock": {
      "load1Below": 8,
      "freeMemGBAtLeast": 2,
      "maxConcurrentNew": 3,
      "reason": "2026-12-20 協調者:規格核對與研究只跑 < 1 分鐘的檢查、不排 check 鎖,不受 checkQueueBelow 限;一次最多新派 3 位,派前實測寫進派工訊息"
    }
  },
  "measurements": [
    {
      "at": "2026-12-19T15:23Z",
      "load": "10.0 7.4 6.0",
      "freeGB": 1.3,
      "checkQueue": 5
    },
    {
      "at": "2026-12-19T15:36Z",
      "load": "12.5 12.9 11.1",
      "freeGB": 0.2,
      "checkQueue": 4,
      "receiptQueue": 2,
      "note": "超載:新派工暫停;改成所有超過 1 分鐘的指令都經鎖"
    }
  ]
}
REAL_SCHEDULE_JSON
}
write_real_schedule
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
expect_block "EV7. 寫了 withlock.sh(找不到那支檔、讀不出 D=)卻沒有 --lock-dir=、門檻有 checkQueueBelow → 量具失效擋" "讀不到 check 鎖佇列"
CI_STEPS_LOCK_DIR="$BUDGET_TMP/locks" ev_hook "讀 tmp/ev/sub/withlock-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_block "EV7b. 同上、鎖目錄改由 CI_STEPS_LOCK_DIR 給 → 讀得到、排 3 號 → block" "check 鎖佇列 3 號"
# EV7c / EV7d(hook2 核對必修 2 (a)):派工單照協調者現行寫法只寫 `bash <路徑>/withlock.sh check <指令>`、沒寫 --lock-dir= → 鎖目錄讀那支腳本的 D= 那一行
mkdir -p "$BUDGET_TMP/bench"
printf '#!/bin/bash\n# 用法:withlock.sh <鎖名> <命令…>\nD=%s/locks; name=$1; shift\n' "$BUDGET_TMP" >"$BUDGET_TMP/bench/withlock.sh"
printf '# 派工單\n\n超過 1 分鐘的檢查照 check 鎖:`bash %s/bench/withlock.sh check <指令>`。\n' "$BUDGET_TMP" >"$EV_HAND/sub/withlock-real-brief.md"
ev_hook "讀 tmp/ev/sub/withlock-real-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_block "EV7c. 只寫 withlock.sh(現行寫法)→ 從腳本 D= 讀到鎖目錄、排 3 號 → block(不是量具失效)" "check 鎖佇列 3 號(門檻 < 3;$BUDGET_TMP/locks/check.q)"
rmdir "$BUDGET_TMP/locks/check.q/3-c"
ev_hook "讀 tmp/ev/sub/withlock-real-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_pass_silent "EV7d. 同一份派工、排 2 號 → 放行(EV7c 的另一面;改前這裡以量具失效擋)"
mkdir -p "$BUDGET_TMP/locks/check.q/3-c"
printf '#!/bin/bash\nD=$LOCK_ROOT/locks\n' >"$BUDGET_TMP/bench/withlock.sh"
ev_hook "讀 tmp/ev/sub/withlock-real-brief.md 照做" '{"load1":2,"freeMemGB":16,"cpus":8}'
expect_block "EV7e. withlock.sh 的 D= 是變數(讀不出路徑)→ 量具失效擋,不猜" "讀不到 check 鎖佇列"
ev_hook "幫我核對 BL-750 的規格(--brief BL-750 全文),回報用白話中文。" '{"load1":17,"freeMemGB":16,"cpus":8}'
expect_block "EV8. 找不到 schedule.json → 預設核心數 × 2;負載 17、8 核 → block" "預設:核心數 8 × 2"
ev_hook "幫我核對 BL-750 的規格(--brief BL-750 全文),回報用白話中文。" '{"load1":15,"freeMemGB":0.1,"cpus":8}'
expect_pass_silent "EV9. 找不到 schedule.json、負載 15 < 16 → 放行(預設不看記憶體;EV8 的另一面)"
ev_hook "讀 tmp/ev/brief.md 照做
@dispatch-env-allow: 只讀規格核對,不跑任何檢查" '{"load1":12.5,"freeMemGB":0.2,"cpus":8}'
expect_pass_silent "EV10. 逐次豁免 @dispatch-env-allow: <理由> → 放行"
ev_hook "讀 tmp/ev/brief.md 照做
@dispatch-env-allow:" '{"load1":12.5,"freeMemGB":16,"cpus":8}'
expect_block "EV10b. 豁免沒寫理由 → 照樣擋" "1 分鐘負載 12.5"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":"high","freeMemGB":16,"cpus":8}'
expect_block "EV11. 量到的不是數字 → 量具失效擋,不當成沒事" "量不到本機負載"
printf '{"settings":{"dispatchOnlyIfNoLock":{"load1Below":0}}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" ''
expect_block "EV12. 拿掉接縫、真的量(/proc 或 sysctl / uptime、vm_stat、getconf):門檻 < 0 必不合 → block 並印量到的負載" "1 分鐘負載"
printf '{"settings":{"dispatchOnlyIfNoLock":{"load1Below":1e9,"freeMemGBAtLeast":0}}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" ''
expect_pass_silent "EV12b. 拿掉接縫、真的量:門檻寬到必合 → 放行(EV12 的另一面:量具真的回了數字)"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":99,"freeMemGB":0,"cpus":8}' PostToolUse
expect_pass_silent "EV13. PostToolUse(子代理輸出)不判派工環境"
# EV12c:真的量可用記憶體,量法要跟門檻同義(Linux MemAvailable;macOS vm_stat free + inactive + speculative,不是 os.freemem 的 free 頁)
printf '{"settings":{"dispatchOnlyIfNoLock":{"freeMemGBAtLeast":1e9}}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" ''
EV_GOT=$(sed -n 's/.*可用記憶體 \([0-9.]*\)GB.*/\1/p' <<<"$STDERR_TEXT" | head -1)
if [ -r /proc/meminfo ]; then
  EV_WANT=$(awk '/^MemAvailable:/ { printf "%.1f", $2 / 1048576; exit }' /proc/meminfo)
else
  EV_WANT=$(vm_stat | awk '/page size of/ { for (i = 1; i <= NF; i++) if ($i ~ /^[0-9]+$/) size = $i } /^Pages (free|inactive|speculative):/ { v = $NF; gsub(/\./, "", v); p += v } END { printf "%.1f", p * size / 1073741824 }')
fi
if [ "$EXIT" = "2" ] && [ -n "$EV_GOT" ] && [ -n "$EV_WANT" ] && awk -v a="$EV_GOT" -v b="$EV_WANT" 'BEGIN { d = a - b; if (d < 0) d = -d; exit !(d <= 1) }'; then
  echo "  PASS  EV12c. 真的量可用記憶體:hook 印 ${EV_GOT}GB、同一量法另算 ${EV_WANT}GB(差 ≤ 1GB)"; PASS=$((PASS+1))
else
  echo "  FAIL  EV12c. 可用記憶體量法對不上(hook=${EV_GOT:-空} 另算=${EV_WANT:-空} exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - EV12c"
fi
# EV14–EV18(hook2 核對必修 2):真實形狀 + 錨例數字兩面;門檻寫錯層 / 一個數字都沒有 → 量具失效擋
write_real_schedule
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":12.5,"freeMemGB":0.2,"cpus":8}'
expect_block "EV14. 交接 schedule.json 原樣 + 錨例負載 12.5、可用 0.2GB → block" "1 分鐘負載 12.5(門檻 < 8;核心 8)"
expect_block "EV14b. 同一格:兩項都印實測" "可用記憶體 0.2GB(門檻 ≥ 2GB)"
expect_block "EV14c. 同一格:門檻出處指到 settings" "settings.dispatchOnlyIfNoLock"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":4,"freeMemGB":6,"cpus":8}'
expect_pass_silent "EV15. 同一份原樣檔、平常值(負載 4、可用 6GB)→ 放行(EV14 的另一面)"
jq '.settings' "$EV_HAND/state/schedule.json" >"$EV_HAND/state/top.json" && mv "$EV_HAND/state/top.json" "$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":12.5,"freeMemGB":0.2,"cpus":8}'
expect_block "EV16. 門檻寫在最上層(沒有 settings;改前的 fixture 寫法)→ 量具失效擋,不當成沒超過" "一個數字門檻都沒讀到"
printf '{"settings":{"dispatchOnlyIfNoLock":{"maxConcurrentNew":3,"reason":"只寫了併行上限"}}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":1,"freeMemGB":64,"cpus":8}'
expect_block "EV17. 選到的那一組只有 maxConcurrentNew(三個門檻都不是數字)→ 量具失效擋" "一個數字門檻都沒讀到"
printf '{"settings":{"dispatchOnlyIfNoLock":{"load1Below":"8"}}}\n' >"$EV_HAND/state/schedule.json"
ev_hook "讀 tmp/ev/brief.md 照做" '{"load1":1,"freeMemGB":64,"cpus":8}'
expect_block "EV18. 門檻寫成字串 \"8\" → 不是數字 → 量具失效擋" "一個數字門檻都沒讀到"
write_real_schedule

# ── 派工預算要寫出代理數與牆鐘(BL-606;四項的另一半 BL-760 在上方 B 段)── helper 不補預算行,直接組 payload
bg_hook() { # bg_hook <prompt>
  local payload
  payload=$(jq -n --arg cwd "$BUDGET_TMP" --arg p "$1"$'\n'"$RULES_LINE" '{hook_event_name:"PreToolUse", cwd:$cwd, tool_name:"Agent", tool_input:{prompt:$p}}')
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
# BG8–BG34(hook2 核對必修 1):真實派工的預算句兩面。來源:核對者的重播量具(scan-budget2.out)判不過的 20 句原文(逐字,截到第一個「。」),
# 加核對報告必修 1 表的寫法與 hook3a 重播(本機 284 份對話紀錄、預算行去重 129 行)裡的代表句。
# 欄位:pass = 四項寫齊要放行;four = 代理數與牆鐘有寫、花費或治理佔比沒寫出數字(BL-760 擋);two = 沒寫出代理數或數字牆鐘(BL-606 擋)。
# 最後一句是中文數字(「代理兩個」「牆鐘半小時」):現行會擋 —— hook 檔頭照實列為誤擋,這一格鎖住現況;要改成放行時檔頭那一句一起改。
BG_N=7
while IFS='|' read -r BG_WANT BG_LINE; do
  [ -n "$BG_WANT" ] || continue
  BG_N=$((BG_N + 1))
  bg_hook "$BG_LINE
讀 Tag 的 spec"
  case "$BG_WANT" in
    pass) expect_pass_silent "BG$BG_N. 寫齊 → 放行:$BG_LINE" ;;
    four) expect_block "BG$BG_N. 花費或治理佔比沒寫 → 擋:$BG_LINE" "派工預算四項沒寫齊(BL-760" ;;
    two) expect_block "BG$BG_N. 沒寫出代理數或數字牆鐘 → 擋:$BG_LINE" "派工沒寫預算(BL-606" ;;
  esac
done <<'BG_REAL'
two|派工預算:150 分鐘牆鐘;用滿就照 AGENTS.md「用滿 = 交棒」交出已完成的與剩餘清單
four|派工預算:180 分鐘牆鐘、1 位代理;用滿就照 AGENTS.md「用滿 = 交棒」交出已完成的與剩餘清單
pass|派工預算:代理 1 位實作者(之後另派 1 位核對者)、花費約 4M token、牆鐘 4–5 小時、治理佔比 100%(user 12-19 原話點名的治理,G-04 分類「user 點名的治理」)
pass|派工預算:代理 1、花費約 30 萬 token、牆鐘 40 分、治理佔比 100%(本包本身是治理工作)
pass|派工預算:代理 1、花費約 50 萬 token、牆鐘 45 分、治理佔比 100%
pass|派工預算:代理 1、花費約 80 萬 token、牆鐘約 90 分(分兩段)、治理佔比約 20%
pass|派工預算:代理 1、花費約 50 萬 token、牆鐘約 60 分、治理佔比 100%
pass|派工預算:代理 1、花費約 80 萬 token、牆鐘約 90 分、治理佔比約 50%
pass|派工預算:代理 1、花費約 150 萬 token、牆鐘約 3 小時、治理佔比約 15%
pass|派工預算:代理 1、花費約 100 萬 token、牆鐘約 2 小時、治理佔比約 15%
pass|派工預算:代理 1、花費約 80 萬 token、牆鐘約 2 小時、治理佔比約 15%
pass|派工預算:代理 1、花費約 80 萬 token、牆鐘約 2 小時、治理佔比 100%
pass|派工預算:代理 1、花費約 100 萬 token、牆鐘約 2.5 小時、治理佔比約 15%
pass|派工預算:代理 1、花費約 60 萬 token、牆鐘約 90 分、治理佔比約 50%
pass|派工預算：代理 1、花費約 40 萬 token、牆鐘約 60 分鐘、治理佔比 50%
pass|派工預算：代理 1、花費約 50 萬 token、牆鐘約 75 分鐘、治理佔比 30%
two|派工預算:代理 4 個(三位實作 + 一位規格核對)、花費照 session effort 不另設上限、牆鐘今天內、治理佔比計畫 25%
two|派工預算:本線實作 120 分鐘(額度吃緊:只做任務書範圍,盤點用既有閘的全 story 掃描,不另寫新量具)
two|派工預算:本核對硬上限 30 分鐘(前一位核對者卡在長指令 3 小時被停掉;額度吃緊)
two|派工預算:實作 120 分鐘(額度吃緊:只做任務書兩題 + 開版 + 帳本)
pass|派工預算:代理數 2、花費 50 萬 token、牆鐘 60 分鐘、治理佔比 100%
pass|派工預算：代理 1 位、牆鐘 60 分、約 35 萬 token、治理佔比 100%。用滿就交已判部分與剩餘清單。
pass|派工預算:代理 13 個、花費上限週用量 90%、牆鐘到預覽約 8 小時、治理佔比計畫 30%。
pass|派工預算:代理 1 個、花費 3,000,000 token、牆鐘 40 分鐘、治理佔比 100%
pass|派工預算:代理 1 個、花費新處理 token 約 80 萬、牆鐘 90 分、治理佔比 計畫 ≤ 30%
four|派工預算:代理 1 個、花費 1.5M、牆鐘 75 分鐘。
four|派工預算:代理 1 個(你自己,不再派子代理)、花費中等(以截圖與一個小 Vite 頁為限)、牆鐘 90 分鐘。用滿就交出已完成的與剩餘清單。
two|派工預算:代理兩個、花費 10 萬 token、牆鐘半小時、治理佔比 0%
BG_REAL

# ── 派工單要帶共用規則(BL-782 (4);work-process.md「派工單」)── helper 不補共用規則行,直接組 payload(預算行照補,只測這一條)
dr_hook() { # dr_hook <tool> <prompt> [欄位:prompt | script]
  local payload
  payload=$(jq -n --arg cwd "$BUDGET_TMP" --arg tn "$1" --arg p "$FULL_BUDGET"$'\n'"$2" --arg f "${3:-prompt}" '{hook_event_name:"PreToolUse", cwd:$cwd, tool_name:$tn, tool_input:{($f):$p}}')
  set +e
  STDERR_TEXT=$(printf '%s' "$payload" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
  EXIT=$?
  set -e
}
mkdir -p "$BUDGET_TMP/tmp/dr"
printf '# 派工共用\n\n%s\n\n這一批的整合分支:pkg/b168。\n' "$RULES_LINE" >"$BUDGET_TMP/tmp/dr/common.md"
printf '# 派工共用\n\n不用 rm、寫完整路徑(舊寫法:規則抄在交接檔)。\n' >"$BUDGET_TMP/tmp/dr/old-common.md"
dr_hook Agent "讀 Tag 的 spec"
expect_block "DR1. prompt 沒有共用規則一行、也沒指到派工檔 → 擋" "派工單沒帶共用規則(BL-782 (4)"
dr_hook Agent "$RULES_LINE
讀 Tag 的 spec"
expect_pass_silent "DR2. prompt 寫了共用規則一行 → 放行(DR1 的另一面)"
dr_hook Agent "先讀 tmp/dr/common.md 再開工"
expect_pass_silent "DR3. 共用規則一行只寫在 prompt 指到的派工檔裡 → 放行"
dr_hook Agent "先讀 tmp/dr/old-common.md 再開工"
expect_block "DR4. 指到的派工檔把規則抄在交接檔、沒有共用規則一行 → 擋(DR3 的另一面)" "派工單沒帶共用規則(BL-782 (4)"
expect_block "DR4b. 同一格:訊息列出讀過的派工檔" "tmp/dr/old-common.md"
# DR10:那一行在最前面、後面還有 20 萬字。改前用 `printf | grep -q` 找,grep 找到就關管線,pipefail 把它讀成「沒有那一行」,有寫也被擋。
{ printf '%s\n' "$RULES_LINE"; awk 'BEGIN { for (i = 1; i <= 10000; i++) print "- 這一列是派工單的其他說明,第 " i " 列" }'; } >"$BUDGET_TMP/tmp/dr/long.md"
dr_hook Agent "先讀 tmp/dr/long.md 再開工"
expect_pass_silent "DR10. 共用規則一行在最前面、後面還有 20 萬字 → 放行"
dr_hook Workflow "agent('讀 Tag 的 spec')" script
expect_block "DR5. Workflow 的 script 沒有共用規則一行 → 擋(不分代理種類)" "派工單沒帶共用規則(BL-782 (4)"
dr_hook Workflow "// $RULES_LINE
agent('讀 Tag 的 spec')" script
expect_pass_silent "DR6. Workflow 的 script 寫了共用規則一行 → 放行(DR5 的另一面)"
dr_hook Agent "共用規則:work-process.md 派工單
讀 Tag 的 spec"
expect_block "DR7. 少了「」(寫法不是那一串字)→ 擋(只認一種寫法,好搜)" "派工單沒帶共用規則(BL-782 (4)"
DR_POST=$(jq -n '{hook_event_name:"PostToolUse", tool_name:"Agent", tool_input:{prompt:"讀 Tag 的 spec"}, tool_response:{content:"done"}}')
set +e
STDERR_TEXT=$(printf '%s' "$DR_POST" | GOVERNANCE_READ_ONLY=1 bash "$HOOK" 2>&1 >/dev/null)
EXIT=$?
set -e
expect_pass_silent "DR8. PostToolUse(子代理輸出)不判共用規則"
# DR9:共用規則一行指到的那一段真的在正本裡(段名改了而 hook 沒跟著改 = 指到不存在的段,一起紅)
DR_RULES="$SCRIPT_DIR/../../rules/work-process.md"
if grep -q '^## 派工單$' "$DR_RULES" && grep -qF "$RULES_LINE" "$DR_RULES"; then
  echo "  PASS  DR9. work-process.md 有「## 派工單」段、段裡寫的那一行跟 hook 認的同一串"; PASS=$((PASS+1))
else
  echo "  FAIL  DR9. work-process.md 沒有「## 派工單」段或那一行($DR_RULES)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - DR9"
fi

# CW:正式入口要把派工事件的 cwd 交給 hook(2026-12-22)。上面 br_cwd_hook 直接餵 hook 的 payload 帶 cwd,正式入口以前只替 Bash 轉交,
# 所以那些格全綠、正式環境卻讀不到子資料夾裡的交接檔。這兩格走真入口,一正一反。
# 真入口不收上面的假負載,量到的是真機器;機器忙時環境閘會先擋,所以提示帶它自己的豁免行。
CW_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
cw_runner() { # <cwd> <prompt>
  local payload
  payload=$(jq -n --arg cwd "$1" --arg p "$(with_budget Agent "$2")"$'\n''@dispatch-env-allow: 測試只驗 cwd 轉交' '{hook_event_name:"PreToolUse", session_id:"cwd-test", cwd:$cwd, tool_name:"Agent", tool_input:{prompt:$p}}')
  set +e
  STDERR_TEXT=$(cd "$CW_ROOT" && printf '%s' "$payload" | CLAUDE_PROJECT_DIR="$CW_ROOT" node scripts/run-provider-hook.mjs --provider claude --hook check_audit_sample_escape.sh 2>&1 >/dev/null)
  EXIT=$?
  set -e
}
printf '# 派工單\n\n%s\n' "$ANCHOR_LINE" >"$BUDGET_TMP/tmp/notes/r6.md"
cw_runner "$BUDGET_TMP" "先讀 tmp/notes/r6.md 再開工"
expect_block "CW1. 真入口:cwd 在別的資料夾、交接檔只在那裡 → 讀得到、擋" "派工單只准引 --brief 全文"
cw_runner "$CW_ROOT" "先讀 tmp/notes/r6.md 再開工"
expect_pass_silent "CW2. 真入口:cwd 是專案根、那裡沒有這份檔 → 放行(CW1 的另一面)"

# HB:背景代理的報告走它自己呼叫的 SubagentHandback(BL-1548)。走真入口:入口只轉交列出的欄位,少了 message 這裡就會綠不起來
hb_runner() { # <工具> <message>
  local payload
  payload=$(jq -n --arg cwd "$CW_ROOT" --arg tn "$1" --arg m "$2" '{hook_event_name:"PostToolUse", session_id:"hb-test", cwd:$cwd, tool_name:$tn, tool_input:{message:$m}, tool_response:{status:"async_launched"}}')
  set +e
  STDERR_TEXT=$(cd "$CW_ROOT" && printf '%s' "$payload" | CLAUDE_PROJECT_DIR="$CW_ROOT" node scripts/run-provider-hook.mjs --provider claude --hook check_audit_sample_escape.sh 2>&1 >/dev/null)
  EXIT=$?
  set -e
}
hb_runner SubagentHandback "audit 完成:DS-wide 範圍,sampled components only"
expect_block "HB1. 真入口:背景代理交回的報告自己說只看了抽樣 → 擋" "AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER"
hb_runner SubagentHandback "audit 完成:DS-wide 66 個元件全部看過"
expect_pass_silent "HB2. 真入口:全部看過的報告 → 放行(HB1 的另一面)"
hb_runner Agent "audit DS-wide sampled components only"
expect_pass_silent "HB3. 真入口:別的工具的 message 不轉交、不判"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:$FAILED_TESTS"
  exit 1
fi
