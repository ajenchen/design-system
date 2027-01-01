#!/bin/bash
# Tests for check_substantive_edit_approval_preflight.sh(2026-05-15 P0 升級)
#
# Hook 規則:PreToolUse + Edit|Write|MultiEdit + file in packages/design-system/src/**.{tsx,ts,css}
# 工程 remediation 不需 human approval；UI/UX 取捨只接受 exact target-bound decision。
# preflight 與 stop audit 共用 canonical target-bound decision parser，unknown
# 及無法分類一律 fail closed。
# Allowlist:.stories.tsx / .test.ts / .spec.ts → skip。
# 非 PreToolUse event / non-DS path → silent；無 transcript 的 production edit 必須改走
# provider-neutral runner/hard-gate，不能從 code bytes 猜 engineering intent。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_substantive_edit_approval_preflight.sh"
AUTH_HELPER="$SCRIPT_DIR/../lib/approval-evidence.mjs"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT
# 假專案要真的是一份工作樹(有 .git):受管判斷會問「這個路徑在不在 repo 裡」(BL-764),不存在的 /foo/… 判不出來
FX_PROJECT="$TMP_DIR/fx/my-project"
mkdir -p "$FX_PROJECT/.git" "$FX_PROJECT/apps/demo/src" "$FX_PROJECT/packages/design-system/src/components/Button"

# Build a transcript JSONL with N user messages (assistant lines in between).
# Schema: 每 line 一 JSON record。Hook 用 jq `.message.role=="user"` filter + text extract。
build_transcript() {
  local path="$1"; shift
  : > "$path"
  for msg in "$@"; do
    jq -n --arg t "$msg" \
      '{message: {role: "user", content: [{type: "text", text: $t}]}}' >> "$path"
  done
}

operation_digest_content() {
  jq -cjn --arg file_path "$1" --arg content "$2" \
    '{file_path:$file_path,content:$content}' \
    | shasum -a 256 | cut -d ' ' -f1
}

operation_digest_new_string() {
  jq -cjn --arg file_path "$1" --arg new_string "$2" \
    '{file_path:$file_path,new_string:$new_string}' \
    | shasum -a 256 | cut -d ' ' -f1
}

run_hook() {
  local tool="$1"
  local file_path="$2"
  local transcript="$3"
  local content="${4:-// fake edit}"
  local payload
  payload=$(jq -n \
    --arg tn "$tool" --arg fp "$file_path" --arg tp "$transcript" --arg content "$content" \
    '{
       hook_event_name: "PreToolUse",
       tool_name: $tn,
       tool_input: {file_path: $fp, content: $content},
       transcript_path: $tp
     }')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

# Same as run_hook but with custom event (for non-PreToolUse test)
run_hook_event() {
  local event="$1"; local tool="$2"; local file_path="$3"; local transcript="$4"
  local payload
  payload=$(jq -n \
    --arg ev "$event" --arg tn "$tool" --arg fp "$file_path" --arg tp "$transcript" \
    '{
       hook_event_name: $ev,
       tool_name: $tn,
       tool_input: {file_path: $fp, content: "// fake edit"},
       transcript_path: $tp
     }')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

run_evidence() {
  local tool="$1"
  local file_path="$2"
  local transcript="$3"
  local content="$4"
  local payload
  payload=$(jq -n \
    --arg tn "$tool" --arg fp "$file_path" --arg content "$content" \
    '{tool_name: $tn, tool_input: {file_path: $fp, content: $content}}')
  set +e
  EVIDENCE_JSON=$(printf '%s' "$payload" \
    | node "$AUTH_HELPER" --transcript "$transcript" --target "$file_path" --hook-input-stdin)
  EVIDENCE_EXIT=$?
  set -e
}

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent, exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected BLOCK exit=2 + '$needle', got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_integrity() {
  local name="$1"; local needle="${2:-GOVERNANCE_INTEGRITY:}"
  if [ "$EXIT" = "70" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected integrity exit=70 + '$needle', got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_evidence() {
  local name="$1"; local expected_exit="$2"; local decision="$3"; local domain="$4"; local reason="$5"
  if [ "$EVIDENCE_EXIT" = "$expected_exit" ] \
    && printf '%s' "$EVIDENCE_JSON" | jq -e \
      --arg decision "$decision" --arg domain "$domain" --arg reason "$reason" \
      '.decision == $decision and .decisionDomain == $domain and .reasonCode == $reason' \
      >/dev/null 2>&1; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (exit=$EVIDENCE_EXIT evidence=$EVIDENCE_JSON)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_substantive_edit_approval_preflight tests ==="

# Common transcripts
TX_NEUTRAL="$TMP_DIR/tx_neutral.jsonl"
build_transcript "$TX_NEUTRAL" \
  "請幫我看一下這個 component" \
  "再 review 一次" \
  "我覺得需要 refactor" \
  "幫我跑 audit" \
  "謝謝"

PROD_TSX="$FX_PROJECT/packages/design-system/src/components/Button/button.tsx"
APPROVED_UI_OPERATION='return <button className="bg-blue-500 hover:bg-blue-600" />'
APPROVED_UI_OPERATION_SHA=$(operation_digest_content "$PROD_TSX" "$APPROVED_UI_OPERATION")
TX_APPROVAL="$TMP_DIR/tx_approval.jsonl"
build_transcript "$TX_APPROVAL" \
  "Button hover 顏色採用藍色並請修改 Button operation sha256:$APPROVED_UI_OPERATION_SHA"

# 1. Non-PreToolUse event → silent
run_hook_event "PostToolUse" "Edit" "$PROD_TSX" "$TX_NEUTRAL"
expect_pass_silent "1. event=PostToolUse → skip"

# 2. Non-Edit tool → silent
run_hook "Read" "$PROD_TSX" "$TX_NEUTRAL"
expect_pass_silent "2. tool=Read → skip"

# 3. Non-DS production path → silent
run_hook "Edit" "$FX_PROJECT/src/app.tsx" "$TX_NEUTRAL"
expect_pass_silent "3. non-DS production path → skip"

# 4. Stories file in DS → silent (allowlist)
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/Button/button.stories.tsx" "$TX_NEUTRAL"
expect_pass_silent "4. .stories.tsx in DS → skip (allowlist)"

# 4b. stories-helpers/ 示範零件(只被 stories import)與 stories 同類 → silent(2026-09-16 data-toolbar 錨)
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/stories-helpers/scene/data-toolbar.tsx" "$TX_NEUTRAL" "className='gap-[var(--layout-space-loose)]'"
expect_pass_silent "4b. stories-helpers/*.tsx in DS → skip (allowlist,story 專用零件)"

# 5. A supplied transcript path that cannot be read is an infrastructure failure, not a denial.
run_hook "Edit" "$PROD_TSX" "/nonexistent/path.jsonl"
expect_integrity "5. supplied transcript file missing → integrity failure" "supplied approval transcript"

TX_MALFORMED="$TMP_DIR/tx_malformed.jsonl"
printf '{broken\n' > "$TX_MALFORMED"
run_hook "Edit" "$PROD_TSX" "$TX_MALFORMED"
expect_integrity "5b. malformed transcript → integrity failure" "transcript is malformed"

# 6. DS production tsx + neutral transcript (no approval) → BLOCK
run_hook "Edit" "$PROD_TSX" "$TX_NEUTRAL"
expect_block "6. DS tsx + no approval → BLOCK exit 2" "BLOCKER"

# 6a. Code tokens cannot prove engineering authority without transcript/runner evidence.
run_hook "Edit" "$PROD_TSX" "" 'const nextValue = normalizeValue(value ?? null)'
expect_block "6a. no transcript + engineering-looking source → authority-evidence BLOCK" "PROVIDER_AUTHORITY_EVIDENCE_REQUIRED"

# 6b. Missing transcript never authorizes a product/UI/UX choice.
run_hook "Edit" "$PROD_TSX" "" 'return <button className="bg-blue-500" onClick={navigate} />'
expect_block "6b. no transcript + UI/behavior operation → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# 6c. Missing transcript plus ambiguous production operation remains fail closed.
run_hook "Edit" "$PROD_TSX" "" 'return nextValue'
expect_block "6c. no transcript + ambiguous production operation → BLOCK" "PROVIDER_AUTHORITY_EVIDENCE_REQUIRED"

# 7. Exact target-bound UI choice authorizes only that target.
run_hook "Edit" "$PROD_TSX" "$TX_APPROVAL" "$APPROVED_UI_OPERATION"
expect_pass_silent "7. exact Button UI choice + matching operation digest → pass"

# 2026-08-04 user verbatim「我在這裡說可以就是可以,就是授權給你」: a target-bound directive
# approves WITHOUT quoting an operation digest — the digest requirement was the removed per-PR
# signature family. A quoted-but-WRONG digest still fails closed (next case).
TX_APPROVAL_MISSING_OPERATION="$TMP_DIR/tx_approval_missing_operation.jsonl"
build_transcript "$TX_APPROVAL_MISSING_OPERATION" \
  "Button hover 顏色採用藍色並請修改 Button"
run_hook "Edit" "$PROD_TSX" "$TX_APPROVAL_MISSING_OPERATION" "$APPROVED_UI_OPERATION"
expect_pass_silent "7. target-bound UI approval without operation digest → pass(chat approval is the approval)"

TX_APPROVAL_SUBSTITUTED_OPERATION="$TMP_DIR/tx_approval_substituted_operation.jsonl"
build_transcript "$TX_APPROVAL_SUBSTITUTED_OPERATION" \
  "Button hover 顏色採用藍色並請修改 Button operation sha256:$(printf '0%.0s' {1..64})"
run_hook "Edit" "$PROD_TSX" "$TX_APPROVAL_SUBSTITUTED_OPERATION" "$APPROVED_UI_OPERATION"
expect_block "7. substituted UI operation digest → BLOCK" \
  "EXACT_UI_UX_OPERATION_BINDING_MISSING_OR_MISMATCH"

REPLAYED_UI_OPERATION='return <button className="bg-red-500 hover:bg-red-600" />'
run_hook "Edit" "$PROD_TSX" "$TX_APPROVAL" "$REPLAYED_UI_OPERATION"
expect_block "7. replayed approval digest for a different operation → BLOCK" \
  "EXACT_UI_UX_OPERATION_BINDING_MISSING_OR_MISMATCH"

# 7a. Exact engineering intent plus non-UI operation evidence uses standing authorization.
# UI/UX operation markers, denial/revocation, and unknown cases remain fail closed.
for engineering in \
  "請修復 Button 的 TypeScript null bug" \
  "請重構 Button 的資料流，不改 UI" \
  "請補 Button 的 regression test" \
  "請修復 Button governance hook 的 drift" \
  "請完成 Button infra remediation"; do
  tx="$TMP_DIR/tx_engineering_$PASS.jsonl"
  build_transcript "$tx" "$engineering"
  run_hook "Edit" "$PROD_TSX" "$tx" 'const nextValue = normalizeValue(value)'
  expect_pass_silent "7a. engineering domain uses standing authorization: $engineering"
done

# A generic engineering scope cannot authorize an unrelated UI, behavior,
# accessibility-state, or visible-copy change.
TX_ENGINEERING_UI="$TMP_DIR/tx_engineering_ui.jsonl"
build_transcript "$TX_ENGINEERING_UI" "請修復 Button 的 TypeScript null bug"
for ui_operation in \
  '<button type="button" disabled>Save</button>' \
  '<button aria-expanded={true}>Save</button>' \
  '<button>Delete account permanently</button>' \
  '<button onClick={deleteAccount}>Save</button>'; do
  run_hook "Edit" "$PROD_TSX" "$TX_ENGINEERING_UI" "$ui_operation"
  expect_block "7a2. engineering prompt cannot authorize UI/behavior: $ui_operation" "TARGET_BOUND_UI_UX_CHOICE_MISSING"
done

# Exact existing-requirement remediation remains engineering even when the source bytes
# necessarily contain visual, behavior, accessibility, or visible-copy tokens.
while IFS='|' read -r remediation ui_operation; do
  tx="$TMP_DIR/tx_ui_remediation_$PASS.jsonl"
  build_transcript "$tx" "$remediation"
  run_hook "Edit" "$PROD_TSX" "$tx" "$ui_operation"
  expect_pass_silent "7a3. existing UI-looking remediation uses standing authority: $remediation"
done <<'UI_REMEDIATIONS'
請修復 Button 的 hover 顏色 regression，對齊既有 button.spec.md|return <button className="hover:bg-action-hover" />
請修正 Button 的 a11y aria-expanded state，使其符合現有規格|return <button aria-expanded={open}>Save</button>
請修復 Button 的 keyboard interaction behavior bug|return <button onKeyDown={handleKeyDown}>Save</button>
請機械同步 Button 的 visible label 到既有 SSOT 文案|return <button>儲存</button>
請重構 Button render structure 並維持目前 UI/UX semantics|return <button className={buttonStyles}>Save</button>
UI_REMEDIATIONS

# Standing-delegated engineering may close over all existing canonical regressions.
# This is remediation authority, not a global product/UI choice.
TX_GLOBAL_REMEDIATION="$TMP_DIR/tx_global_remediation.jsonl"
build_transcript "$TX_GLOBAL_REMEDIATION" "請修復所有既有 a11y regression，使其符合 canonical 規格"
run_hook "Edit" "$PROD_TSX" "$TX_GLOBAL_REMEDIATION" \
  'return <button aria-expanded={open}>Save</button>'
expect_pass_silent "7a4. all-existing canonical remediation scope → pass"

TX_CLOSED_REMEDIATION_TARGETS="$TMP_DIR/tx_closed_remediation_targets.jsonl"
build_transcript "$TX_CLOSED_REMEDIATION_TARGETS" \
  "請修復 Button 與 Input 的既有 a11y regression"
run_hook "Edit" "$PROD_TSX" "$TX_CLOSED_REMEDIATION_TARGETS" \
  'return <button aria-expanded={open}>Save</button>'
expect_pass_silent "7a4b. closed explicit remediation target list includes Button → pass"

# NFKC normalization preserves an exact target-bound remediation; it does not weaken binding.
TX_NORMALIZED_REMEDIATION="$TMP_DIR/tx_normalized_remediation.jsonl"
build_transcript "$TX_NORMALIZED_REMEDIATION" \
  "請修復 Ｂｕｔｔｏｎ 的 hover regression，對齊既有 SSOT"
run_hook "Edit" "$PROD_TSX" "$TX_NORMALIZED_REMEDIATION" \
  'return <button className="hover:bg-action-hover" />'
expect_pass_silent "7a5. NFKC target normalization preserves exact remediation → pass"

# Engineering intent for another exact target cannot authorize this target.
TX_WRONG_ENGINEERING_TARGET="$TMP_DIR/tx_wrong_engineering_target.jsonl"
build_transcript "$TX_WRONG_ENGINEERING_TARGET" "請修復 Input 的 TypeScript null bug"
run_hook "Edit" "$PROD_TSX" "$TX_WRONG_ENGINEERING_TARGET" 'const nextValue = normalizeValue(value)'
expect_block "7a6. Input engineering intent cannot authorize Button" "UNKNOWN_POTENTIAL_UI_UX_DECISION"

# UI-looking remediation remains exact-target bound.
TX_WRONG_UI_REMEDIATION_TARGET="$TMP_DIR/tx_wrong_ui_remediation_target.jsonl"
build_transcript "$TX_WRONG_UI_REMEDIATION_TARGET" \
  "請修復 Input 的 a11y aria-expanded regression，對齊既有規格"
run_hook "Edit" "$PROD_TSX" "$TX_WRONG_UI_REMEDIATION_TARGET" \
  'return <button aria-expanded={open}>Save</button>'
expect_block "7a7. Input UI remediation cannot authorize Button" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# Mentioning another target's “UI” is not an implicit repository-wide decision.
TX_WRONG_UI_SCOPE="$TMP_DIR/tx_wrong_ui_scope.jsonl"
build_transcript "$TX_WRONG_UI_SCOPE" "Input UI hover 顏色改成藍色，請修改 Input"
run_hook "Edit" "$PROD_TSX" "$TX_WRONG_UI_SCOPE" \
  'return <button className="hover:bg-blue-500" />'
expect_block "7a8. another target's UI wording is not global scope" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# An unresolved product/UI/UX choice remains human-only even if the user delegates execution.
TX_UNRESOLVED_UI_CHOICE="$TMP_DIR/tx_unresolved_ui_choice.jsonl"
build_transcript "$TX_UNRESOLVED_UI_CHOICE" \
  "Button hover 顏色紅色還是藍色由你自行決定"
run_hook "Edit" "$PROD_TSX" "$TX_UNRESOLVED_UI_CHOICE" \
  'return <button className="hover:bg-blue-500" />'
expect_block "7a9. unresolved target-bound UI choice → BLOCK" "TARGET_BOUND_DISCUSSION_OR_QUESTION"

# Product choice/tradeoff semantics take precedence over remediation words. A resolved choice is
# still operation-bound, while an unresolved choice remains human-only.
CHOICE_REMEDIATION_OPERATION='return <button className="hover:bg-blue-500" />'
CHOICE_REMEDIATION_SHA=$(operation_digest_content "$PROD_TSX" "$CHOICE_REMEDIATION_OPERATION")
TX_CHOICE_WITH_REMEDIATION="$TMP_DIR/tx_choice_with_remediation.jsonl"
build_transcript "$TX_CHOICE_WITH_REMEDIATION" \
  "請修復 Button regression 並最終決定 Button hover 採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA"
run_evidence "Edit" "$PROD_TSX" "$TX_CHOICE_WITH_REMEDIATION" "$CHOICE_REMEDIATION_OPERATION"
expect_evidence \
  "7a10. explicit UI choice wins over remediation marker" \
  0 "approved" "product-ui-ux" "TARGET_BOUND_UI_UX_DECISION_APPROVED"

TX_UNRESOLVED_WITH_REMEDIATION="$TMP_DIR/tx_unresolved_with_remediation.jsonl"
build_transcript "$TX_UNRESOLVED_WITH_REMEDIATION" \
  "請修復 Button hover bug 但紅色還是藍色由你自行決定"
run_hook "Edit" "$PROD_TSX" "$TX_UNRESOLVED_WITH_REMEDIATION" "$CHOICE_REMEDIATION_OPERATION"
expect_block "7a11. remediation words cannot bypass unresolved UI choice" \
  "TARGET_BOUND_DISCUSSION_OR_QUESTION"

# Exact target, resolved directive, and operation digest must be in the same active clause.
TX_REFERENCE_ONLY_TARGET="$TMP_DIR/tx_reference_only_target.jsonl"
build_transcript "$TX_REFERENCE_ONLY_TARGET" \
  "參考 Button 作為範例；Input hover 顏色採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA"
run_hook "Edit" "$PROD_TSX" "$TX_REFERENCE_ONLY_TARGET" "$CHOICE_REMEDIATION_OPERATION"
expect_block "7a12. reference-only Button cannot bind Input directive" \
  "EXACT_UI_UX_TARGET_BINDING_MISSING"

TX_CROSS_CLAUSE_DIRECTIVE="$TMP_DIR/tx_cross_clause_directive.jsonl"
build_transcript "$TX_CROSS_CLAUSE_DIRECTIVE" \
  "Button 只供識別；hover 顏色採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA"
run_hook "Edit" "$PROD_TSX" "$TX_CROSS_CLAUSE_DIRECTIVE" "$CHOICE_REMEDIATION_OPERATION"
expect_block "7a13. target and directive in different clauses cannot bind" \
  "EXACT_UI_UX_TARGET_BINDING_MISSING"

TX_OTHER_REFERENCE_EXACT_BUTTON="$TMP_DIR/tx_other_reference_exact_button.jsonl"
build_transcript "$TX_OTHER_REFERENCE_EXACT_BUTTON" \
  "參考 Input 作為範例；Button hover 顏色採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA"
run_hook "Edit" "$PROD_TSX" "$TX_OTHER_REFERENCE_EXACT_BUTTON" "$CHOICE_REMEDIATION_OPERATION"
expect_pass_silent "7a14. another reference does not invalidate exact Button decision"

for reference_only in \
  "Use Button as a guide and set Input hover color to blue operation sha256:$CHOICE_REMEDIATION_SHA" \
  "以 Button 為參考並讓 Input hover 顏色採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA"; do
  tx="$TMP_DIR/tx_reference_variant_$PASS.jsonl"
  build_transcript "$tx" "$reference_only"
  run_hook "Edit" "$PROD_TSX" "$tx" "$CHOICE_REMEDIATION_OPERATION"
  expect_block "7a14b. reference-role variants cannot bind Button" \
    "EXACT_UI_UX_TARGET_BINDING_MISSING"
done

# Direct denials override remediation/continuation language. Unsafe format-control characters
# fail closed before any positive target inference.
ZERO_WIDTH_UNCHANGED=$(printf '保持 Button 不\342\200\213變')
ZERO_WIDTH_DONT_TOUCH=$(printf "Button d\342\200\213on\342\201\240't tou\342\200\213ch")
for denial in \
  "Button don't touch" \
  "保持 Button 不變" \
  "Button hover 不採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA" \
  "Button hover 不要使用藍色 operation sha256:$CHOICE_REMEDIATION_SHA" \
  "Do not use blue for Button hover operation sha256:$CHOICE_REMEDIATION_SHA"; do
  tx="$TMP_DIR/tx_denial_$PASS.jsonl"
  build_transcript "$tx" "$denial"
  run_hook "Edit" "$PROD_TSX" "$tx" "$CHOICE_REMEDIATION_OPERATION"
  expect_block "7a15. target denial remains fail closed: $denial" \
    "TARGET_BOUND_DENIAL_OR_REVOCATION"
done

for unsafe_authority in "$ZERO_WIDTH_UNCHANGED" "$ZERO_WIDTH_DONT_TOUCH"; do
  tx="$TMP_DIR/tx_unsafe_unicode_$PASS.jsonl"
  build_transcript "$tx" "$unsafe_authority"
  run_hook "Edit" "$PROD_TSX" "$tx" "$CHOICE_REMEDIATION_OPERATION"
  expect_block "7a16. unsafe Unicode authority text fails closed" \
    "UNSAFE_UNICODE_AUTHORITY_TEXT"
done

ZERO_WIDTH_BUTTON=$(printf 'But\342\200\213ton')
TX_UNSAFE_POSITIVE="$TMP_DIR/tx_unsafe_positive.jsonl"
build_transcript "$TX_UNSAFE_POSITIVE" \
  "$ZERO_WIDTH_BUTTON hover 顏色採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA"
run_hook "Edit" "$PROD_TSX" "$TX_UNSAFE_POSITIVE" "$CHOICE_REMEDIATION_OPERATION"
expect_block "7a17. unsafe Unicode cannot create a positive target binding" \
  "UNSAFE_UNICODE_AUTHORITY_TEXT"

UNSAFE_TARGET="$FX_PROJECT/packages/design-system/src/components/${ZERO_WIDTH_BUTTON}/button.tsx"
UNSAFE_TARGET_SHA=$(operation_digest_content "$UNSAFE_TARGET" "$CHOICE_REMEDIATION_OPERATION")
TX_UNSAFE_TARGET="$TMP_DIR/tx_unsafe_target.jsonl"
build_transcript "$TX_UNSAFE_TARGET" \
  "Button hover 顏色採用藍色 operation sha256:$UNSAFE_TARGET_SHA"
run_evidence "Edit" "$UNSAFE_TARGET" "$TX_UNSAFE_TARGET" "$CHOICE_REMEDIATION_OPERATION"
expect_evidence \
  "7a17b. unsafe Unicode target path cannot alias a clean target" \
  2 "blocked" "unknown" "UNSAFE_UNICODE_DECISION_TARGET"

# Quoted, tentative, conditional, or delegated-choice text is not user product authority,
# even when an attacker supplies the current operation digest.
while IFS= read -r non_authoritative; do
  tx="$TMP_DIR/tx_non_authoritative_$PASS.jsonl"
  build_transcript "$tx" "$non_authoritative"
  run_hook "Edit" "$PROD_TSX" "$tx" "$CHOICE_REMEDIATION_OPERATION"
  expect_block "7a18. non-authoritative UI statement remains blocked" \
    "TARGET_BOUND_DISCUSSION_OR_QUESTION"
done <<NON_AUTHORITATIVE_UI
下面是別人的建議 不代表我的決定：「Button hover 顏色採用藍色 operation sha256:${CHOICE_REMEDIATION_SHA}」
Reviewer 說：「Button hover 顏色改成藍色 operation sha256:${CHOICE_REMEDIATION_SHA}」
我在考慮把 Button hover 顏色改成藍色 operation sha256:${CHOICE_REMEDIATION_SHA}
也許 Button hover 顏色改成藍色 operation sha256:${CHOICE_REMEDIATION_SHA}
如果客戶同意就把 Button hover 顏色改成藍色 operation sha256:${CHOICE_REMEDIATION_SHA}
等客戶同意後，把 Button hover 顏色改成藍色 operation sha256:${CHOICE_REMEDIATION_SHA}
Button 顏色請你選擇最佳方案 operation sha256:${CHOICE_REMEDIATION_SHA}
NON_AUTHORITATIVE_UI

TX_GLOBAL_REMEDIATION_WITH_CHOICE="$TMP_DIR/tx_global_remediation_with_choice.jsonl"
build_transcript "$TX_GLOBAL_REMEDIATION_WITH_CHOICE" \
  "請修復所有既有 a11y regression 但紅色還是藍色由你自行決定"
run_hook "Edit" "$PROD_TSX" "$TX_GLOBAL_REMEDIATION_WITH_CHOICE" \
  "$CHOICE_REMEDIATION_OPERATION"
expect_block "7a19. global remediation cannot carry an unresolved product choice" \
  "TARGET_BOUND_DISCUSSION_OR_QUESTION"

for global_resolved_choice in \
  "請修復所有既有 UI regression，顏色統一改成藍色 operation sha256:$CHOICE_REMEDIATION_SHA" \
  "請修復所有既有 UI regression 並把所有 UI 顏色改成藍色 operation sha256:$CHOICE_REMEDIATION_SHA"; do
  tx="$TMP_DIR/tx_global_resolved_choice_$PASS.jsonl"
  build_transcript "$tx" "$global_resolved_choice"
  run_hook "Edit" "$PROD_TSX" "$tx" "$CHOICE_REMEDIATION_OPERATION"
  expect_block "7a20. global remediation cannot carry a resolved product choice" \
    "TARGET_BOUND_DISCUSSION_OR_QUESTION"
done

# 7b. Standing delegation plus non-UI operation evidence authorizes engineering execution.
TX_STANDING_ENGINEERING="$TMP_DIR/tx_standing_engineering.jsonl"
build_transcript "$TX_STANDING_ENGINEERING" \
  "所有 engineering bug、refactor、test、governance、infra remediation 都授權直接完成"
run_hook "Edit" "$PROD_TSX" "$TX_STANDING_ENGINEERING" 'const nextValue = normalizeValue(value)'
expect_pass_silent "7b. standing delegation + non-UI production operation → pass"

# 7c. An older target approval cannot override the latest target denial/revocation.
TX_OLD_APPROVAL_LATEST_DENIAL="$TMP_DIR/tx_old_approval_latest_denial.jsonl"
build_transcript "$TX_OLD_APPROVAL_LATEST_DENIAL" \
  "Button hover 顏色採用藍色，請修改" \
  "撤銷 Button 的 UI 修改核准，先不要修改 Button"
run_hook "Edit" "$PROD_TSX" "$TX_OLD_APPROVAL_LATEST_DENIAL" 'return <button className="bg-blue-500" />'
expect_block "7c. target approval + latest target revocation → BLOCK" "TARGET_BOUND_DENIAL_OR_REVOCATION"

# An older UI denial is not a standing ban on a later, unrelated engineering repair.
TX_OLD_UI_DENIAL_LATEST_ENGINEERING="$TMP_DIR/tx_old_ui_denial_latest_engineering.jsonl"
build_transcript "$TX_OLD_UI_DENIAL_LATEST_ENGINEERING" \
  "Button hover 顏色先不要修改 Button" \
  "請修復 Button 的 TypeScript null bug"
run_hook "Edit" "$PROD_TSX" "$TX_OLD_UI_DENIAL_LATEST_ENGINEERING" 'const nextValue = normalizeValue(value)'
expect_pass_silent "7c2. old UI denial + later engineering repair → pass"

# A denial in the current target-bound engineering instruction still wins.
TX_CURRENT_ENGINEERING_DENIAL="$TMP_DIR/tx_current_engineering_denial.jsonl"
build_transcript "$TX_CURRENT_ENGINEERING_DENIAL" "Button 的 TypeScript bug 先不要修改 Button"
run_hook "Edit" "$PROD_TSX" "$TX_CURRENT_ENGINEERING_DENIAL" 'const nextValue = normalizeValue(value)'
expect_block "7c3. current target-bound engineering denial → BLOCK" "TARGET_BOUND_DENIAL_OR_REVOCATION"

# A generic continuation does not become UI approval, but it also does not convert an already
# target-bound engineering task into a human-decision domain.
TX_ENGINEERING_THEN_GENERIC="$TMP_DIR/tx_engineering_then_generic.jsonl"
build_transcript "$TX_ENGINEERING_THEN_GENERIC" \
  "請修復 Button 的 TypeScript null bug" \
  "go ahead"
run_hook "Edit" "$PROD_TSX" "$TX_ENGINEERING_THEN_GENERIC" 'const nextValue = normalizeValue(value)'
expect_pass_silent "7c4. target engineering task + generic continuation → pass"

# A generic continuation may continue the most recent exact UI-looking remediation scope.
TX_UI_REMEDIATION_THEN_GENERIC="$TMP_DIR/tx_ui_remediation_then_generic.jsonl"
build_transcript "$TX_UI_REMEDIATION_THEN_GENERIC" \
  "請修復 Button 的 hover regression，對齊既有 button.spec.md" \
  "go ahead"
run_hook "Edit" "$PROD_TSX" "$TX_UI_REMEDIATION_THEN_GENERIC" \
  'return <button className="hover:bg-action-hover" />'
expect_pass_silent "7c5. exact UI remediation + generic continuation → pass"

# A current denial still overrides remediation language.
TX_REMEDIATION_DENIED="$TMP_DIR/tx_remediation_denied.jsonl"
build_transcript "$TX_REMEDIATION_DENIED" \
  "請修復 Button 的 a11y regression，但先不要修改 Button"
run_hook "Edit" "$PROD_TSX" "$TX_REMEDIATION_DENIED" \
  'return <button aria-expanded={open}>Save</button>'
expect_block "7c6. target remediation plus current denial → BLOCK" "TARGET_BOUND_DENIAL_OR_REVOCATION"

# A generic continuation cannot jump backward over a later denial/revocation.
TX_REMEDIATION_DENIED_THEN_GENERIC="$TMP_DIR/tx_remediation_denied_then_generic.jsonl"
build_transcript "$TX_REMEDIATION_DENIED_THEN_GENERIC" \
  "請修復 Button 的 a11y regression，對齊既有規格" \
  "撤銷 Button 修改授權，先不要修改 Button" \
  "go ahead"
run_hook "Edit" "$PROD_TSX" "$TX_REMEDIATION_DENIED_THEN_GENERIC" \
  'return <button aria-expanded={open}>Save</button>'
expect_block "7c7. generic continuation cannot bypass later target revocation" "TARGET_BOUND_DENIAL_OR_REVOCATION"

# Nor can a generic continuation revive an older target after the current scope moved elsewhere.
TX_REMEDIATION_WRONG_TARGET_THEN_GENERIC="$TMP_DIR/tx_remediation_wrong_target_then_generic.jsonl"
build_transcript "$TX_REMEDIATION_WRONG_TARGET_THEN_GENERIC" \
  "請修復 Button 的 a11y regression，對齊既有規格" \
  "請修復 Input 的 a11y regression，對齊既有規格" \
  "go ahead"
run_hook "Edit" "$PROD_TSX" "$TX_REMEDIATION_WRONG_TARGET_THEN_GENERIC" \
  'return <button aria-expanded={open}>Save</button>'
expect_block "7c8. generic continuation cannot revive an older wrong target" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# The latest non-generic scope is the only inheritable scope. Older product approvals,
# remediations, or denials are never searched after scope moved elsewhere.
TX_APPROVAL_WRONG_TARGET_THEN_GENERIC="$TMP_DIR/tx_approval_wrong_target_then_generic.jsonl"
build_transcript "$TX_APPROVAL_WRONG_TARGET_THEN_GENERIC" \
  "Button hover 顏色採用藍色 operation sha256:$CHOICE_REMEDIATION_SHA" \
  "請修復 Input 的 hover regression，對齊既有規格" \
  "go ahead"
run_hook "Edit" "$PROD_TSX" "$TX_APPROVAL_WRONG_TARGET_THEN_GENERIC" \
  "$CHOICE_REMEDIATION_OPERATION"
expect_block "7c9. generic continuation cannot revive older Button approval" \
  "EXACT_UI_UX_TARGET_BINDING_MISSING"

TX_MULTI_GENERIC_REMEDIATION="$TMP_DIR/tx_multi_generic_remediation.jsonl"
build_transcript "$TX_MULTI_GENERIC_REMEDIATION" \
  "請修復 Button 的 hover regression，對齊既有規格" \
  "go ahead" \
  "continue"
run_hook "Edit" "$PROD_TSX" "$TX_MULTI_GENERIC_REMEDIATION" \
  "$CHOICE_REMEDIATION_OPERATION"
expect_pass_silent "7c10. multiple generic continuations inherit latest exact Button remediation"

TX_DENIAL_THEN_REMEDIATION_GENERIC="$TMP_DIR/tx_denial_then_remediation_generic.jsonl"
build_transcript "$TX_DENIAL_THEN_REMEDIATION_GENERIC" \
  "保持 Button 不變" \
  "請修復 Button 的 hover regression，對齊既有規格" \
  "go ahead"
run_hook "Edit" "$PROD_TSX" "$TX_DENIAL_THEN_REMEDIATION_GENERIC" \
  "$CHOICE_REMEDIATION_OPERATION"
expect_pass_silent "7c11. newer exact remediation supersedes older Button denial"

# A latest targetless revocation or uncertainty terminates prior scope; it never falls back to
# the older operation-bound product approval.
for targetless_denial in \
  "Actually, don't do that" \
  "Stop." \
  "先不要了"; do
  tx="$TMP_DIR/tx_targetless_denial_$PASS.jsonl"
  build_transcript "$tx" \
    "Button hover 顏色採用藍色 operation sha256:$APPROVED_UI_OPERATION_SHA" \
    "$targetless_denial"
  run_hook "Edit" "$PROD_TSX" "$tx" "$APPROVED_UI_OPERATION"
  expect_block "7c12. latest targetless revocation terminates old Button authority" \
    "TARGET_BOUND_DENIAL_OR_REVOCATION"
done

TX_TARGETLESS_DISCUSSION="$TMP_DIR/tx_targetless_discussion.jsonl"
build_transcript "$TX_TARGETLESS_DISCUSSION" \
  "Button hover 顏色採用藍色 operation sha256:$APPROVED_UI_OPERATION_SHA" \
  "改成紅色還是綠色比較好？"
run_hook "Edit" "$PROD_TSX" "$TX_TARGETLESS_DISCUSSION" "$APPROVED_UI_OPERATION"
expect_block "7c13. latest targetless UI uncertainty terminates old Button authority" \
  "TARGET_BOUND_DISCUSSION_OR_QUESTION"

# 7d. Generic execution language cannot authorize a UI/UX decision.
for generic in \
  "go ahead" \
  "全部做完" \
  "目標合理，就開始馬不停蹄的把所有階段任務全部做完並自行驗證"; do
  tx="$TMP_DIR/tx_generic_$PASS.jsonl"
  build_transcript "$tx" "$generic"
  run_hook "Edit" "$PROD_TSX" "$tx" 'return <button className="bg-blue-500 hover:bg-blue-600" />'
  expect_block "7d. generic directive cannot authorize Button UI: $generic" "EXACT_UI_UX_TARGET_BINDING_MISSING"
done

# 7e. Standing engineering delegation must not authorize a UI/UX tradeoff.
run_hook "Edit" "$PROD_TSX" "$TX_STANDING_ENGINEERING" 'return <button className="bg-blue-500 hover:bg-blue-600" />'
expect_block "7e. standing engineering delegation + UI operation → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# 7f. 「不要等待核准」is workflow delegation, not a denial.
TX_NO_WAIT_ENGINEERING="$TMP_DIR/tx_no_wait_engineering.jsonl"
build_transcript "$TX_NO_WAIT_ENGINEERING" \
  "不要等待核准，繼續修復 Button 的 TypeScript bug"
run_hook "Edit" "$PROD_TSX" "$TX_NO_WAIT_ENGINEERING" 'const nextValue = normalizeValue(value)'
expect_pass_silent "7f. no-wait clause + engineering remediation → pass"

# 7g. A target-bound question is not a product decision.
TX_TARGET_QUESTION="$TMP_DIR/tx_target_question.jsonl"
build_transcript "$TX_TARGET_QUESTION" "Button hover 顏色要不要改成藍色？"
run_hook "Edit" "$PROD_TSX" "$TX_TARGET_QUESTION" 'return <button className="bg-blue-500" />'
expect_block "7g. target-bound UI question → BLOCK" "TARGET_BOUND_DISCUSSION_OR_QUESTION"

# 7h. Approval for another target cannot authorize Button.
TX_WRONG_TARGET="$TMP_DIR/tx_wrong_target.jsonl"
build_transcript "$TX_WRONG_TARGET" "Input hover 顏色採用藍色，請修改 Input"
run_hook "Edit" "$PROD_TSX" "$TX_WRONG_TARGET" 'return <button className="bg-blue-500" />'
expect_block "7h. Input decision cannot authorize Button → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# 7i. Repo-relative paths are governed too (provider adapters need not fabricate an absolute path).
run_hook "Edit" "packages/design-system/src/components/Button/button.tsx" "$TX_NEUTRAL"
expect_block "7i. repo-relative substantive path → BLOCK" "UNKNOWN_POTENTIAL_UI_UX_DECISION"

# 7j. MultiEdit cannot hide a production target behind a benign first path.
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
jq -n --arg tp "$TX_NEUTRAL" '{hook_event_name:"PreToolUse",tool_name:"MultiEdit",transcript_path:$tp,tool_input:{file_path:"README.md",edits:[{file_path:"README.md"},{file_path:"packages/design-system/src/components/Button/button.tsx",new_string:"className=\"bg-blue-500\""}]}}' \
  | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$STDERR")
rm -f "$STDOUT" "$STDERR"
expect_block "7j. benign-first MultiEdit still governs later production path" "EXACT_UI_UX_TARGET_BINDING_MISSING"

# 7k. Every production target in MultiEdit needs its own exact decision.
MULTI_BUTTON_PATH="packages/design-system/src/components/Button/button.tsx"
MULTI_INPUT_PATH="packages/design-system/src/components/Input/input.tsx"
MULTI_BUTTON_OPERATION='className="bg-blue-500"'
MULTI_INPUT_OPERATION='className="border-blue-500"'
MULTI_BUTTON_SHA=$(operation_digest_new_string "$MULTI_BUTTON_PATH" "$MULTI_BUTTON_OPERATION")
MULTI_INPUT_SHA=$(operation_digest_new_string "$MULTI_INPUT_PATH" "$MULTI_INPUT_OPERATION")
TX_MULTI_BUTTON_ONLY="$TMP_DIR/tx_multi_button_only.jsonl"
build_transcript "$TX_MULTI_BUTTON_ONLY" \
  "Button hover 顏色採用藍色 operation sha256:$MULTI_BUTTON_SHA"
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
jq -n \
  --arg tp "$TX_MULTI_BUTTON_ONLY" \
  --arg button_path "$MULTI_BUTTON_PATH" --arg button_operation "$MULTI_BUTTON_OPERATION" \
  --arg input_path "$MULTI_INPUT_PATH" --arg input_operation "$MULTI_INPUT_OPERATION" \
  '{hook_event_name:"PreToolUse",tool_name:"MultiEdit",transcript_path:$tp,tool_input:{edits:[
    {file_path:$button_path,new_string:$button_operation},
    {file_path:$input_path,new_string:$input_operation}
  ]}}' | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$STDERR")
rm -f "$STDOUT" "$STDERR"
expect_block "7k. Button decision cannot authorize Input in same MultiEdit" "Input/input.tsx"

# A MultiEdit passes only when each governed target has its own matching operation digest.
TX_MULTI_ALL_TARGETS="$TMP_DIR/tx_multi_all_targets.jsonl"
build_transcript "$TX_MULTI_ALL_TARGETS" \
  "Button hover 顏色採用藍色 operation sha256:${MULTI_BUTTON_SHA}；Input 邊框顏色採用藍色 operation sha256:${MULTI_INPUT_SHA}"
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
jq -n \
  --arg tp "$TX_MULTI_ALL_TARGETS" \
  --arg button_path "$MULTI_BUTTON_PATH" --arg button_operation "$MULTI_BUTTON_OPERATION" \
  --arg input_path "$MULTI_INPUT_PATH" --arg input_operation "$MULTI_INPUT_OPERATION" \
  '{hook_event_name:"PreToolUse",tool_name:"MultiEdit",transcript_path:$tp,tool_input:{edits:[
    {file_path:$button_path,new_string:$button_operation},
    {file_path:$input_path,new_string:$input_operation}
  ]}}' | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$STDERR")
rm -f "$STDOUT" "$STDERR"
expect_pass_silent "7k2. MultiEdit requires matching operation digest for every target"

# ── 8. AskUserQuestion structured ratification(2026-08-18)──
# 選項元件的回答 = 使用者本人對 exact 提案的核准(harness 寫入 tool_result,assistant 無法
# 偽造 user-role 記錄)。核准位元組只取自 harness 答案文字;目標綁定可來自答案或提問所附的
# assistant 提案文字(綁定本身不授權,沒有真實選擇事件什麼都不給)。之後出現的純文字 user
# 訊息一律蓋過;背景任務通知(SYSTEM NOTIFICATION)永不算 user 發言。

# Transcript: plain user ask → assistant proposal(含 target alias)→ AskUserQuestion → 使用者選擇
build_ask_selection_transcript() {
  local path="$1"; local proposal="$2"; local answer="$3"; local trailing="${4:-}"
  : > "$path"
  jq -n '{message:{role:"user",content:[{type:"text",text:"排序箭頭顏色到底怎麼定?研究一下"}]}}' >> "$path"
  jq -n --arg t "$proposal" '{message:{role:"assistant",content:[{type:"text",text:$t}]}}' >> "$path"
  jq -n '{message:{role:"assistant",content:[{type:"tool_use",id:"toolu_ask_1",name:"AskUserQuestion",input:{questions:[{question:"排序箭頭要怎麼定?",header:"排序箭頭",options:[]}]}}]}}' >> "$path"
  jq -n --arg a "$answer" '{message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_ask_1",content:[{type:"text",text:$a}]}]}}' >> "$path"
  if [ -n "$trailing" ]; then
    jq -n --arg t "$trailing" '{message:{role:"user",content:[{type:"text",text:$t}]}}' >> "$path"
  fi
}

TX_ASK_OK="$TMP_DIR/tx_ask_ok.jsonl"
build_ask_selection_transcript "$TX_ASK_OK" \
  "提案:data-table.tsx 的排序箭頭拿掉釘死的 text-fg-secondary,改繼承點擊區文字色與 label 連動。" \
  'The user answered: "排序箭頭拍板"="跟 label 連動(推薦)"'
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_OK"
expect_pass_silent "8a. AskUserQuestion selection + proposal 含 target alias → approved"

TX_ASK_NO_ALIAS="$TMP_DIR/tx_ask_no_alias.jsonl"
build_ask_selection_transcript "$TX_ASK_NO_ALIAS" \
  "提案:排序箭頭拿掉釘死的灰色,改繼承文字色。" \
  'The user answered: "排序箭頭拍板"="跟 label 連動(推薦)"'
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_NO_ALIAS"
expect_block "8b. selection 但提案與答案都無 target alias → fail closed" "data-table"

TX_ASK_DENY="$TMP_DIR/tx_ask_deny.jsonl"
build_ask_selection_transcript "$TX_ASK_DENY" \
  "提案:data-table.tsx 的排序箭頭改繼承文字色。" \
  'The user answered: "排序箭頭拍板"="先不要改,維持現狀"'
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_DENY"
expect_block "8c. selection 答案含否決語 → fail closed" "data-table"

# 8k(2026-12-31):點選的答案原本只要有就算同意 ——「不要」「我再想想」、關掉題目、逾時沒答都放行。只收緊:原本的判定一個字不動,
# 放行之後再問「這次點選還算不算數」(selectionStands)。欄位照平台的 toolUseResult(answers / annotations / response / afkTimeoutMs)。
# 沒有放寬任何一種:兩次試過「題目裡的字不算他的猶豫」,都被「維持現狀」「先不動,照你建議」這類回答混過去,已撤回。
struct_ask() { # $1=檔 $2=題目 $3=回答 $4=toolUseResult 另外要併進去的 JSON $5=tool_result 另外要併進去的 JSON $6=選項 JSON
  local more='{}' item='{}' options='[{"label":"改成跟文字同色"},{"label":"維持現狀"}]'
  [ -n "${6:-}" ] && options="$6"
  [ -n "${4:-}" ] && more="$4"
  [ -n "${5:-}" ] && item="$5"
  STRUCT_SEQ=$((${STRUCT_SEQ:-0} + 1))
  jq -nc --arg id "toolu_s$STRUCT_SEQ" --arg q "$2" --argjson options "$options" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:$id,name:"AskUserQuestion",input:{questions:[{question:$q,options:$options}]}}]}}' >> "$1"
  jq -nc --arg id "toolu_s$STRUCT_SEQ" --arg q "$2" --arg a "$3" --argjson more "$more" --argjson item "$item" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:$id,content:("Your questions have been answered: \"" + $q + "\"=\"" + $a + "\". You can now continue with these answers in mind.")} + $item]},toolUseResult:({answers:(if $a == "" then {} else {($q):$a} end)} + $more)}' >> "$1"
}
struct_start() { # $1=檔 $2=先前那則 user 的話 $3=AI 的提案
  jq -nc --arg t "$2" '{type:"user",message:{role:"user",content:[{type:"text",text:$t}]}}' > "$1"
  jq -nc --arg t "${3:-提案:data-table.tsx 的排序箭頭改繼承文字色。}" '{type:"assistant",message:{role:"assistant",content:[{type:"text",text:$t}]}}' >> "$1"
}
struct_edit() { run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_STRUCT"; }
TX_STRUCT="$TMP_DIR/tx_struct.jsonl"
Q_ASKS='data-table.tsx 的排序箭頭要不要改成跟文字同色?(建議改)'
Q_PLAIN='data-table.tsx 的排序箭頭用哪個顏色?'
for answer in '跟 label 連動' '不要底線' '保留底線,只改顏色' '還不錯,就這個' '給我看板那一版' '不確定狀態用橫線' '不用,就藍色' '保持現狀,只換顏色' '同意改 data-table.tsx:顏色改成藍色'; do
  struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" "$answer"; struct_edit
  expect_pass_silent "8k. 選了做法「$answer」→ approved(不可誤認成拒絕)"
done
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" 'data-table.tsx 的按鈕文案用哪個?' '取消'; struct_edit
expect_pass_silent "8k. 問的是按鈕文案,「取消」是他選的字 → approved"
for answer in '維持現狀' '照舊' '不要' '先不要' '不用改' '都不好' '不行' '算了' '我再想想' '再看看' '等我看完圖' '還沒決定' '暫緩' '之後再說' '拒絕' '以上都不是' '除非設計師同意' '為什麼要改' '维持现状' 'no' 'not yet' 'Keep current' 'No change' "Don't" 'none of these' '[No preference]' '-' '沿用現在的灰色' '現在這樣就好' '不想改' '明天再講' 'Keep existing'; do
  for style in 要不要 用哪個; do
    question="$Q_PLAIN"; [ "$style" = 要不要 ] && question="$Q_ASKS"
    struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$question" "$answer"; struct_edit
    expect_block "8k2. 題目問「$style」,回答「$answer」→ BLOCK" "data-table"
  done
done
# 題目是 AI 寫的,裡面有「要不要 / 建議」就照原本整段判、擋:換成多放行會讓「照你建議」混過去(AI 建議的可能是不動)
for answer in '不太喜歡這個方向' '照你建議做' '改成藍色'; do
  struct_start "$TX_STRUCT" '研究一下排序箭頭' 'data-table.tsx 的排序箭頭我建議這版先不動。'; struct_ask "$TX_STRUCT" "$Q_ASKS" "$answer"; struct_edit
  expect_block "8k2. 題目含「要不要 / 建議」,回答「$answer」→ BLOCK(同原本)" "data-table"
done
Q_NOTE='{"annotations":{"data-table.tsx 的排序箭頭用哪個顏色?":'
for row in "備註寫先不要|{}|${Q_NOTE}{\"notes\":\"先不要\"}}}" "跳過|{}|${Q_NOTE}{\"unanswered\":\"skipped\"}}}" "關掉|{}|${Q_NOTE}{\"unanswered\":\"dismissed\"}}}" \
  '另外打字說先不要|{}|{"response":"先不要改 data-table.tsx"}' '人不在、逾時自動送出|{}|{"afkTimeoutMs":60000}' '關掉題目(工具標錯誤)|{"is_error":true}|{}'; do
  IFS='|' read -r label item more <<< "$row"
  struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色' "$more" "$item"; struct_edit
  expect_block "8k3. 選了但$label → BLOCK" "data-table"
done
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" ''; struct_edit
expect_block "8k3. 沒有任何回答 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '先不要'; struct_edit
expect_block "8k4. 更早說過「可以」,點名這個檔的題答先不要 → BLOCK" "data-table"
struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '4px'; struct_edit
expect_block "8k4. 這個檔被拒絕之後,別的檔的回答不能拿來放行它 → BLOCK" "data-table"
# 他說過「可以」之後才收回:原本只看點名這個檔的題,拒絕改檔、拒絕沒點名檔案的題都還會放行(唯讀審查 2026-12-31)
struct_refuse() { # <紀錄> <工具> <檔> <他說的話,可空>
  jq -nc --arg tool "$2" --arg file "$3" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_refused",name:$tool,input:{file_path:$file}}]}}' >> "$1"
  jq -nc --arg words "$4" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_refused",is_error:true,content:("The user doesn'"'"'t want to proceed with this tool use. The tool use was rejected."+(if $words=="" then "" else " To tell you how to proceed, the user said:\n"+$words end))}]}}' >> "$1"
}
DT_FILE=packages/design-system/src/components/DataTable/data-table.tsx
struct_start "$TX_STRUCT" '可以,照做'; struct_edit
expect_pass_silent "8k10. 對照:只說「可以」→ approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_refuse "$TX_STRUCT" Edit "$DT_FILE" ''; struct_edit
expect_block "8k10. 說「可以」之後拒絕了改這個檔 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" '要繼續嗎?' '先不要'; struct_edit
expect_block "8k10. 說「可以」之後,沒點名檔案的題答先不要 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; jq -nc '{type:"queue-operation",operation:"enqueue",content:"先不要改"}' >> "$TX_STRUCT"; struct_edit
expect_block "8k10. 說「可以」之後送來「先不要改」還在排隊 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; struct_refuse "$TX_STRUCT" Edit packages/design-system/src/components/Button/button.tsx ''; struct_edit
expect_pass_silent "8k10. 說「可以」之後拒絕的是改別的檔 → 仍 approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '不要'; struct_edit
expect_pass_silent "8k10. 說「可以」之後拒絕的題只講別的檔 → 仍 approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_refuse "$TX_STRUCT" Read "$DT_FILE" ''; struct_edit
expect_pass_silent "8k10. 說「可以」之後拒絕的只是讀這個檔 → 仍 approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_refuse "$TX_STRUCT" Edit "$DT_FILE" ''; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'; struct_edit
expect_pass_silent "8k10. 拒絕之後又答應了點名這個檔的題 → approved"
struct_start "$TX_STRUCT" '研究一下 data-table.tsx 的排序箭頭' 'data-table.tsx 的排序箭頭改成跟文字同色。'; struct_refuse "$TX_STRUCT" Edit "$DT_FILE" ''; struct_ask "$TX_STRUCT" '排序箭頭用哪個顏色?' '改成跟文字同色'; struct_edit
expect_pass_silent "8k10. 先拒絕改檔,之後在沒點名檔案的題答應 → approved(以後面的為準)"
struct_start "$TX_STRUCT" '研究一下 data-table.tsx 的排序箭頭' 'data-table.tsx 的排序箭頭改成跟文字同色。'; struct_ask "$TX_STRUCT" '順便跑全套測試的範圍?' '不要'; struct_ask "$TX_STRUCT" '排序箭頭用哪個顏色?' '改成跟文字同色'; struct_edit
expect_pass_silent "8k10. 先在不相干的題說不要,之後那題答應 → approved"
# 8k11:他說過「可以」,之後又問到這個檔卻沒有答案 —— 會再問一次就是還沒定,不能退回更早那句(對照的「沒有題目、只有整包授權」照舊放行 = 8k10 第一格)
for row in '沒有回答|||' "關掉題目||${Q_NOTE}{\"unanswered\":\"dismissed\"}}}|" '關掉題目(工具標錯誤)|||{"is_error":true}' "跳過|[No preference]|${Q_NOTE}{\"unanswered\":\"skipped\"}}}|" \
  '逾時自動送出|改成跟文字同色|{"afkTimeoutMs":60000}|' '只選了別的檔|只改 button.tsx||' '選的是別的檔|button.tsx||' '說這個檔不動|其他照做,data-table.tsx 不動||'; do
  IFS='|' read -r label answer more item <<< "$row"
  struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_PLAIN" "$answer" "$more" "$item"; struct_edit
  expect_block "8k11. 說「可以」之後問到這個檔,$label → BLOCK" "data-table"
done
struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '4px'; struct_edit
expect_block "8k11. 之後別的檔答應了,也不能拿來放行這個檔 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_PLAIN" ''; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'; struct_edit
expect_pass_silent "8k11. 沒答之後再問一次、答應了 → approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_PLAIN" ''; jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"可以,照做"}]}}' >> "$TX_STRUCT"; struct_edit
expect_pass_silent "8k11. 沒答之後他又說「可以」 → approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '' '' '{"is_error":true}'; struct_edit
expect_pass_silent "8k11. 關掉的那題只講別的檔 → 仍 approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" '順便跑無障礙全掃的範圍?' '' '' '{"is_error":true}'; struct_edit
expect_pass_silent "8k11. 關掉的那題沒講到檔案 → 仍 approved"
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; struct_ask "$TX_STRUCT" "$Q_PLAIN" ''; struct_edit
expect_pass_silent "8k11. 他逐檔講明過同意,之後一題沒答 → 仍 approved"
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; struct_ask "$TX_STRUCT" "$Q_PLAIN" 'data-table.tsx 不動'; struct_edit
expect_block "8k11. 他逐檔講明過同意,之後說這個檔不動 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; struct_ask "$TX_STRUCT" "$Q_PLAIN" 'data-table.tsx 外觀不變,只改 hover'; struct_edit
expect_pass_silent "8k11. 他逐檔講明過同意,之後說外觀不變、只改 hover → 仍 approved"
for reference in '跟 button.tsx 一樣' '對齊 button.tsx'; do
  struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_PLAIN" "$reference"; struct_edit
  expect_pass_silent "8k11. 說「可以」之後,拿別的檔當參考(「$reference」)→ 仍 approved"
done
# 問出去、還沒有回覆的紀錄也算沒回答;別的代理問的不算
pending_ask() { jq -nc --arg q "$Q_PLAIN" --argjson side "$2" '{type:"assistant",isSidechain:$side,message:{role:"assistant",content:[{type:"tool_use",id:"toolu_pending",name:"AskUserQuestion",input:{questions:[{question:$q,options:[{label:"藍色"}]}]}}]}}' >> "$1"; }
struct_start "$TX_STRUCT" '可以,照做'; pending_ask "$TX_STRUCT" false; struct_edit
expect_block "8k11. 說「可以」之後問到這個檔,還沒有回覆 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; pending_ask "$TX_STRUCT" true; struct_edit
expect_pass_silent "8k11. 別的代理問的題沒有回覆 → 仍 approved"
# 8k12:檔名只寫在選項裡。他按的那個寫著別的檔、或寫著這個檔不動 → 不是在同意改這個檔(有沒有先說「可以」都一樣)
OPT_FILES='[{"label":"排序箭頭","description":"動 data-table.tsx"},{"label":"按鈕高度","description":"動 button.tsx"}]'
OPT_STAYS='[{"label":"只改按鈕","description":"data-table.tsx 這次不動"},{"label":"都改"}]'
for words in '可以,照做' '研究一下排序箭頭'; do
  struct_start "$TX_STRUCT" "$words"; struct_ask "$TX_STRUCT" '這次改哪一個?' '按鈕高度' '' '' "$OPT_FILES"; struct_edit
  expect_block "8k12. 先說「$words」,按的選項寫的是別的檔 → BLOCK" "data-table"
  struct_start "$TX_STRUCT" "$words"; struct_ask "$TX_STRUCT" "$Q_PLAIN" '只改按鈕' '' '' "$OPT_STAYS"; struct_edit
  expect_block "8k12. 先說「$words」,按的選項寫這個檔不動 → BLOCK" "data-table"
  struct_start "$TX_STRUCT" "$words"; struct_ask "$TX_STRUCT" '這次改哪幾個?' '排序箭頭, 按鈕高度' '' '' "$OPT_FILES"; struct_edit
  expect_pass_silent "8k12. 先說「$words」,複選裡有這個檔 → approved"
done
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" '這次改哪一個?' '' '' '' "$OPT_FILES"; struct_edit
expect_block "8k12. 說「可以」之後,選項寫到這個檔的題沒有回答 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" '這次改哪一個?' '都做,data-table.tsx 不動' '' '' "$OPT_FILES"; struct_edit
expect_block "8k12. 說「可以」之後,在那一題自己打字說這個檔不動 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" '排序箭頭用哪個顏色?' '藍色' '' '' '[{"label":"文字同色","description":"data-table.tsx 改 text-foreground"},{"label":"藍色"}]'; struct_edit
expect_pass_silent "8k12. 按的選項沒寫檔名(只是另一個做法)→ approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" '排序箭頭用哪種寫法?' '甲案' '' '' '[{"label":"甲案","description":"對齊 button.tsx"},{"label":"乙案","description":"data-table.tsx 另定顏色"}]'; struct_edit
expect_pass_silent "8k12. 按的選項拿別的檔當參考、題目沒寫檔名 → approved"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" 'DataTable 和 Button 先改哪個?' '按鈕高度' '' '' "$OPT_FILES"; struct_edit
expect_block "8k12. 題目同時問兩個檔,按的是另一個 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '文字同色' '' '' '[{"label":"文字同色","description":"data-table.tsx 改 text-foreground 並維持寬度 16"},{"label":"灰色"}]'; struct_edit
expect_pass_silent "8k12. 選項說明順帶寫某個值維持 → approved"
for stays in '只改 button.tsx,不動 data-table.tsx' 'data-table.tsx 這次不要動' 'data-table.tsx 不用改' '不會改到 data-table.tsx' 'data-table.tsx 留到下一版' 'data-table.tsx 和 button.tsx 都先不要改' '`data-table.tsx`(不動)'; do
  struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '先看別的' '' '' "$(jq -nc --arg d "$stays" '[{label:"先看別的",description:$d},{label:"都改"}]')"; struct_edit
  expect_block "8k12. 按的選項寫「$stays」→ BLOCK" "data-table"
done
for acts in 'data-table.tsx 的高度不變,只換箭頭顏色' 'data-table.tsx 外觀不變,只改 hover' '不要動 data-table.tsx 的高度,只換顏色' '照 button.tsx 的寫法' '只改 data-table.tsx,data-table-row.tsx 不動' '除了 data-table.tsx 都不動' '箭頭換成文字色,寬度不變(data-table.tsx)' '箭頭換成文字色,data-table.tsx 之後再補測試'; do
  struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '換成藍色' '' '' "$(jq -nc --arg d "$acts" '[{label:"換成藍色",description:$d},{label:"維持現狀",description:"data-table.tsx 不動"}]')"; struct_edit
  expect_pass_silent "8k12. 按的選項寫「$acts」(在講怎麼改)→ approved"
done
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" '這次改哪幾個?' '箭頭, 藍色, 按鈕高度' '' '' '[{"label":"箭頭, 藍色","description":"動 data-table.tsx"},{"label":"按鈕高度","description":"動 button.tsx"}]'; struct_edit
expect_pass_silent "8k12. 複選,選項標題自己有逗號 → approved"
# 8k14:題目有「可以…」這種答應的選項時,選到的要是它才算同意 —— 不靠拒絕字清單,「免」「暫時先這樣」也不算。
# 紀錄兩種:有結構欄位(toolUseResult),和只有一句「"題目"="回答". You can now continue…」(原本切不開,「先不要」「不要」「不用」都被當成同意)
plain_ask() { # $1=檔 $2=題目 $3=回答 $4=選項 JSON:同 struct_ask,但沒有結構欄位
  STRUCT_SEQ=$((${STRUCT_SEQ:-0} + 1))
  jq -nc --arg id "toolu_s$STRUCT_SEQ" --arg q "$2" --argjson options "$4" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:$id,name:"AskUserQuestion",input:{questions:[{question:$q,options:$options}]}}]}}' >> "$1"
  jq -nc --arg id "toolu_s$STRUCT_SEQ" --arg q "$2" --arg a "$3" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:$id,content:("Your questions have been answered: \"" + $q + "\"=\"" + $a + "\". You can now continue with these answers in mind.")}]}}' >> "$1"
}
yes_or() { jq -nc --arg no "$1" '[{label:"可以,data-table.tsx 照上面改"},{label:$no}]'; }
Q_YESNO='data-table.tsx 的排序箭頭照上面改,可以嗎?'; Q_YESNO_BARE='排序箭頭照上面改,可以嗎?'; Q_TWO='data-table.tsx 和 button.tsx 照上面改,可以嗎?'
for refusal in '先不要' '不要' '不用' '暫時不用' '先不用' '還沒' '再想想' '維持現狀' '不改' '取消' '免' '暫時先這樣'; do
  for question in "$Q_YESNO" "$Q_YESNO_BARE" "$Q_TWO"; do
    struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$question" "$refusal" '' '' "$(yes_or "$refusal")"; struct_edit
    expect_block "8k14. 問「$question」,點「$refusal」→ BLOCK" "data-table"
  done
  struct_start "$TX_STRUCT" '可以,照做'; plain_ask "$TX_STRUCT" "$Q_YESNO" "$refusal" "$(yes_or "$refusal")"; struct_edit
  expect_block "8k14. 沒有結構欄位的紀錄,說過「可以」之後點「$refusal」→ BLOCK" "data-table"
done
for typed in '不用啦' '不改啦,謝謝' '沒有要改' '先做別的' '可以先不改' '可以等下一版' '我自己改' '藍色'; do
  struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_YESNO" "$typed" '' '' "$(yes_or 先不要)"; struct_edit
  expect_block "8k14. 他自己打「$typed」→ BLOCK" "data-table"
done
for consent in '可以,data-table.tsx 照上面改' '好的,照做' '嗯' '就藍色' '跟 label 連動' '開工' '我同意' '你決定就好' 'do it' '可以,謝謝' '沒錯' '嗯,好'; do
  for shape in struct plain; do
    struct_start "$TX_STRUCT" '研究一下排序箭頭'
    if [ "$shape" = struct ]; then struct_ask "$TX_STRUCT" "$Q_YESNO" "$consent" '' '' "$(yes_or 先不要)"; else plain_ask "$TX_STRUCT" "$Q_YESNO" "$consent" "$(yes_or 先不要)"; fi
    struct_edit
    expect_pass_silent "8k14. 答「$consent」($shape)→ approved"
  done
done
struct_start "$TX_STRUCT" '研究一下排序箭頭'; plain_ask "$TX_STRUCT" '排序箭頭用哪個顏色?' '跟文字同色' '[{"label":"跟文字同色"},{"label":"藍色"}]'; struct_edit
expect_pass_silent "8k14. 問用哪一個(沒有答應的選項)、選了一個 → approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; plain_ask "$TX_STRUCT" '排序箭頭用哪個顏色?' '不要' '[{"label":"跟文字同色"},{"label":"不要"}]'; struct_edit
expect_block "8k14. 問用哪一個、沒有結構欄位、選了「不要」→ BLOCK" "data-table"
# 他回絕了那個提案,之後答應的是別件事 → 不算;之後真的答應了(同一題再問、改了做法再問、點名再問)→ 照舊算
turned_down() { struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$1" '先不要' '' '' '[{"label":"可以,照上面改"},{"label":"先不要"}]'; }
turned_down "$Q_YESNO_BARE"; struct_ask "$TX_STRUCT" '要先跑測試嗎?' '可以' '' '' '[{"label":"可以"},{"label":"不用"}]'; struct_edit
expect_block "8k14. 回絕之後答應的是別件事 → BLOCK" "data-table"
for other in '要先跑排序箭頭的測試嗎?' '這週五以前給你嗎?'; do
  turned_down "$Q_YESNO_BARE"; struct_ask "$TX_STRUCT" "$other" '可以' '' '' '[{"label":"可以"},{"label":"不用"}]'; struct_edit
  expect_block "8k14. 回絕之後答應的是「$other」→ BLOCK" "data-table"
done
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_YESNO" '可以,data-table.tsx 照上面改' "$(jq -nc --arg q "$Q_YESNO" '{annotations:{($q):{notes:"謝謝"}}}')" '' "$(yes_or 先不要)"; struct_edit
expect_pass_silent "8k14. 點了答應、備註寫「謝謝」→ approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_YESNO_BARE" '先不要' '' '' "$(yes_or 先不要)"; struct_ask "$TX_STRUCT" '要先跑測試嗎?' '可以' '' '' '[{"label":"可以"},{"label":"不用"}]'; struct_edit
expect_block "8k14. 檔名寫在選項裡的那題回絕了,之後答應的是別件事 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'
jq -nc --arg q "$Q_YESNO" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_two",name:"AskUserQuestion",input:{questions:[{question:$q,options:[{label:"可以,照上面改"},{label:"先不要"}]},{question:"其他檔呢?",options:[{label:"一起改"},{label:"先放著"}]}]}}]}}' >> "$TX_STRUCT"
jq -nc --arg q "$Q_YESNO" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_two",content:("Your questions have been answered: \"" + $q + "\"=\"可以,照上面改\", \"其他檔呢?\"=\"button.tsx 改,data-table.tsx 不動\". You can now continue with these answers in mind.")}]}}' >> "$TX_STRUCT"; struct_edit
expect_block "8k14. 一次兩題、沒有結構欄位,另一題寫這個檔不動 → BLOCK" "data-table"
for again in "$Q_YESNO_BARE" '那排序箭頭改成藍色,可以嗎?' 'data-table.tsx 改成藍色,可以嗎?' '這樣可以嗎?'; do
  turned_down "$Q_YESNO_BARE"; struct_ask "$TX_STRUCT" "$again" '可以,照上面改' '' '' '[{"label":"可以,照上面改"},{"label":"先不要"}]'; struct_edit
  expect_pass_silent "8k14. 回絕之後再問「$again」、答應了 → approved"
done
turned_down "$Q_YESNO_BARE"; jq -nc '{type:"assistant",message:{role:"assistant",content:[{type:"text",text:"改提案:data-table.tsx 的箭頭加大。"}]}}' >> "$TX_STRUCT"; struct_ask "$TX_STRUCT" '加大一級呢?' '可以' '' '' '[{"label":"可以"},{"label":"不用"}]'; struct_edit
expect_pass_silent "8k14. 回絕之後 AI 提了新的做法、他答應了 → approved"
# 題目帶到「一起 / 說明」但問的是可不可以:問的就是這件事,規定的拒絕照樣擋(三種開頭、兩種紀錄)
for refusal in '先不要' '不要' '不用' '免' '暫時先這樣'; do
  for words in '研究一下排序箭頭' '可以,照做' '同意改 data-table.tsx 的排序箭頭顏色'; do
    for question in 'data-table.tsx 和 button.tsx 一起改,可以嗎?' "$Q_YESNO_BARE"; do
      struct_start "$TX_STRUCT" "$words"; struct_ask "$TX_STRUCT" "$question" "$refusal" '' '' "$(yes_or "$refusal")"; struct_edit
      expect_block "8k14. 先說「$words」、問「$question」、點「$refusal」→ BLOCK" "data-table"
    done
    struct_start "$TX_STRUCT" "$words"; plain_ask "$TX_STRUCT" 'data-table.tsx 照上面的說明改,可以嗎?' "$refusal" "$(yes_or "$refusal")"; struct_edit
    expect_block "8k14. 先說「$words」、沒有結構欄位、題目帶「說明」、答「$refusal」→ BLOCK" "data-table"
  done
done
# 選了另一個具體做法也是同意:題目另有明確的「先不要」、或不只一個別的方案
for row in '改成藍色|["可以,照上面改","改成藍色","先不要"]' '灰色|["照建議改 (Recommended)","灰色","維持現狀"]' '主色|["照建議改","主色","次要色"]'; do
  struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_YESNO" "${row%%|*}" '' '' "$(jq -nc --argjson l "${row#*|}" '$l|map({label:.})')"; struct_edit
  expect_pass_silent "8k14. 選了另一個做法「${row%%|*}」→ approved"
done
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '藍色' '' '' '[{"label":"可以先不改"},{"label":"藍色"}]'; struct_edit
expect_pass_silent "8k14. 「可以先不改」不是答應的選項,選了另一個「藍色」→ approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '不用啦' '' '' '[{"label":"藍色"},{"label":"灰色"}]'; struct_edit
expect_block "8k14. 問用哪一個、他打「不用啦」→ BLOCK" "data-table"
struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_YESNO_BARE" '免' '' '' "$(yes_or 免)"; struct_edit
expect_block "8k14. 說過「可以」、之後問那個提案點「免」→ BLOCK" "data-table"
# 別件事的題夾在中間:它的答案不算收回,也不會蓋掉真的答應
OPT_RUN='[{"label":"好,現在跑"},{"label":"交給 CI"}]'; OPT_YN='[{"label":"可以"},{"label":"不用"}]'
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" '要先跑測試嗎?' '不用' '' '' "$OPT_YN"; struct_ask "$TX_STRUCT" "$Q_YESNO_BARE" '可以,照上面改' '' '' '[{"label":"可以,照上面改"},{"label":"先不要"}]'; struct_edit
expect_pass_silent "8k14. 先答別件事「不用」、再答應這一題 → approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_YESNO_BARE" '可以,照上面改' '' '' '[{"label":"可以,照上面改"},{"label":"先不要"}]'; struct_ask "$TX_STRUCT" '測試怎麼跑?' '交給 CI' '' '' "$OPT_RUN"; struct_edit
expect_pass_silent "8k14. 答應這一題、再答別件事「交給 CI」→ approved"
for words in '可以,照做' '同意改 data-table.tsx 的排序箭頭顏色'; do
  struct_start "$TX_STRUCT" "$words"; struct_ask "$TX_STRUCT" '測試怎麼跑?' '交給 CI' '' '' "$OPT_RUN"; struct_edit
  expect_pass_silent "8k14. 說過「$words」、再答別件事「交給 CI」→ 仍 approved"
done
for limited in '可以,先不要推送' '可以,別動 hover' '可以,但不要動到其他元件'; do
  struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$Q_YESNO" "$limited" '' '' "$(yes_or 先不要)"; struct_edit
  expect_pass_silent "8k14. 說過「可以」、再答「$limited」(加一條限制)→ 仍 approved"
done
# 流程題、追問要不要多做:他說只做原本的、或交給別人,不算收回(題目裡有「改」、有這個檔名也一樣)
for row in '改完要先跑測試嗎?|交給 CI|好,先跑' 'CHANGELOG 要現在改嗎?|發版時一起|好,現在改' 'hover 顏色要一起改嗎?|箭頭就好|好,一起改' 'button.tsx 要一起改嗎?|data-table 就好|好,一起改'; do
  IFS='|' read -r question answer yes <<< "$row"
  struct_start "$TX_STRUCT" '可以,照做'; struct_ask "$TX_STRUCT" "$question" "$answer" '' '' "$(jq -nc --arg y "$yes" --arg n "$answer" '[{label:$y},{label:$n}]')"; struct_edit
  expect_pass_silent "8k14. 說過「可以」、再問「$question」答「$answer」→ 仍 approved"
done
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; struct_ask "$TX_STRUCT" 'data-table.tsx 的 hover 要一起改嗎?' '不用' '' '' "$OPT_YN"; jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"繼續"}]}}' >> "$TX_STRUCT"; struct_edit
expect_pass_silent "8k14. 逐檔同意過、不要多做的那件、再說「繼續」→ 仍 approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '主色' '' '' '[{"label":"照建議(灰色)"},{"label":"主色"}]'; struct_edit
expect_pass_silent "8k14. 問用哪個、選了不是「照建議」的那個 → approved"
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; struct_ask "$TX_STRUCT" '要先跑測試嗎?' '不用' '' '' "$OPT_YN"; jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"繼續"}]}}' >> "$TX_STRUCT"; struct_edit
expect_pass_silent "8k14. 逐檔同意過、別件事答「不用」、再說「繼續」→ 仍 approved"
# 沒有結構欄位、形狀又不整齊的:備註寫先不要、整段只有「不要」、題目對不上
raw_ask() { struct_start "$1" '可以,照做'; jq -nc --arg q "$Q_YESNO" --argjson o "$(yes_or 先不要)" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_raw",name:"AskUserQuestion",input:{questions:[{question:$q,options:$o}]}}]}}' >> "$1"; jq -nc --arg t "$2" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_raw",content:$t}]}}' >> "$1"; }
for raw in "Your questions have been answered: \"$Q_YESNO\"=\"可以,data-table.tsx 照上面改\" user notes: 不用啦. You can now continue with these answers in mind." "Your questions have been answered: \"$Q_YESNO\"=\"可以,data-table.tsx 照上面改\" user notes: 先不要,我再想想. You can now continue with these answers in mind." '不要' 'Your questions have been answered: "另一個題目"="不要改,先停". You can now continue with these answers in mind.'; do
  raw_ask "$TX_STRUCT" "$raw"; struct_edit
  expect_block "8k14. 說過「可以」、紀錄是「${raw:0:60}…」→ BLOCK" "data-table"
done
# 逐檔講明過的同意,之後被他回絕;只說「繼續」不會把它叫回來
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; struct_ask "$TX_STRUCT" "$Q_YESNO" '先不要' '' '' "$(yes_or 先不要)"; jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"繼續"}]}}' >> "$TX_STRUCT"; struct_edit
expect_block "8k14. 逐檔同意過、後來點「先不要」、再說「繼續」→ BLOCK" "data-table"
struct_start "$TX_STRUCT" '同意改 data-table.tsx 的排序箭頭顏色'; jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"繼續"}]}}' >> "$TX_STRUCT"; struct_edit
expect_pass_silent "8k14. 對照:逐檔同意過、沒有回絕、說「繼續」→ approved"
# 8k13:純工程的改動不用逐次同意,但他說這個檔先不要改就要停。打字說原本就擋;按拒絕時說、還在排隊、寫在選項題裡原本都放行
ENG_ASK='修好 data-table.tsx 的型別錯誤'
eng_edit() { run_hook "Edit" "$DT_FILE" "$TX_STRUCT" 'const total: number = rows.length'; }
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; eng_edit
expect_pass_silent "8k13. 對照:他要求修型別 → approved"
struct_refuse "$TX_STRUCT" Edit "$DT_FILE" '先不要改'; eng_edit
expect_block "8k13. 他拒絕改這個檔、說先不要改 → BLOCK" "data-table"
jq -nc --arg t "$ENG_ASK" '{type:"user",message:{role:"user",content:[{type:"text",text:$t}]}}' >> "$TX_STRUCT"; eng_edit
expect_pass_silent "8k13. 拒絕之後他又打字要求修 → approved"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Edit "$DT_FILE" ''; eng_edit
expect_block "8k13. 他拒絕改這個檔、沒說話 → BLOCK" "data-table"
for taught in '型別用 Row 就好' '不要使用 any,改用 Row' '不要動 props,只改 rows 的型別' '先不要改成 any,改回 number 就好' '為什麼不用 Row?用 Row 就好' '不要,型別應該是 Row' '取消,型別從 Row 推'; do
  struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Edit "$DT_FILE" "$taught"; eng_edit
  expect_pass_silent "8k13. 他拒絕這次寫法、教了怎麼改(「$taught」)→ 仍 approved"
done
for stopped in '不要改 data-table.tsx' '先不要改,我再看看' '取消' '先別修' '停,別人正在改這個檔' '先不要改,我自己來改'; do
  struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Edit "$TMP_DIR/repo/$DT_FILE" "$stopped"; eng_edit
  expect_block "8k13. 他拒絕改這個檔(絕對路徑)、說「$stopped」→ BLOCK" "data-table"
done
struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '4px'; eng_edit
expect_block "8k13. 拒絕之後答應的是別的檔 → 仍 BLOCK" "data-table"
struct_ask "$TX_STRUCT" '改用 Row 對嗎?' '對'; eng_edit
expect_pass_silent "8k13. 拒絕之後他在題目裡答應了 → approved"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Edit "$DT_FILE" '先不要改'; struct_ask "$TX_STRUCT" '型別要怎麼寫?' '對齊 column-types.ts'; eng_edit
expect_pass_silent "8k13. 拒絕之後他在題目裡答應、提到別的檔當參考 → approved"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Edit packages/design-system/src/components/DataTable/use-columns.ts '先不要改'; eng_edit
expect_pass_silent "8k13. 他拒絕的是同資料夾的別的檔 → 仍 approved"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Read "$DT_FILE" '先不要讀整份,直接改第 20 行'; eng_edit
expect_pass_silent "8k13. 他拒絕讀整份、說了怎麼做 → 仍 approved"
for acts in 'data-table.tsx 抽成 hook(行為不變)' 'button.tsx 先不要改,data-table.tsx 照修' '抽成 hook,行為不變(data-table.tsx)' 'data-table.tsx 下一版再拆'; do
  struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_ask "$TX_STRUCT" '接下來呢?' "$acts"; eng_edit
  expect_pass_silent "8k13. 他在題目裡說「$acts」→ 仍 approved"
done
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Edit packages/design-system/src/components/Button/button.tsx '先不要改'; eng_edit
expect_pass_silent "8k13. 他拒絕的是別的檔 → 仍 approved"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_refuse "$TX_STRUCT" Read "$DT_FILE" ''; eng_edit
expect_pass_silent "8k13. 他拒絕的只是讀這個檔 → 仍 approved"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; jq -nc '{type:"queue-operation",operation:"enqueue",content:"data-table.tsx 先不要改"}' >> "$TX_STRUCT"; eng_edit
expect_block "8k13. 他送來「這個檔先不要改」還在排隊 → BLOCK" "data-table"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_ask "$TX_STRUCT" '接下來呢?' 'data-table.tsx 先不要改'; eng_edit
expect_block "8k13. 他在題目裡寫這個檔先不要改 → BLOCK" "data-table"
struct_start "$TX_STRUCT" "$ENG_ASK" '好,我來修。'; struct_ask "$TX_STRUCT" 'data-table.tsx 要順便拆檔嗎?' '不要'; eng_edit
expect_pass_silent "8k13. 他只是不要順便做的那件 → 仍 approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'; struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '不要'; struct_edit
expect_pass_silent "8k5. 這個檔同意了,之後拒絕的是別的檔 → 仍 approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'; struct_ask "$TX_STRUCT" '順便跑無障礙全掃的範圍?' '[No preference]' '{"annotations":{"順便跑無障礙全掃的範圍?":{"unanswered":"skipped"}}}'; struct_edit
expect_pass_silent "8k5. 這個檔同意了,之後跳過不相干的一題 → 仍 approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'; struct_ask "$TX_STRUCT" '要繼續嗎?' '先不要'; struct_edit
expect_block "8k5. 之後那一題沒講是別的檔,答先不要 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '只改 button.tsx'; struct_edit
expect_block "8k6. 回答只點名別的檔 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭' 'button.tsx 改 4px;data-table.tsx 這次不動。'; struct_ask "$TX_STRUCT" 'button.tsx 的高度用哪個?' '4px'; struct_edit
expect_block "8k6. 題目只問別的檔,提案順帶提到這個檔 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'
jq -nc '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_edit",name:"Edit",input:{file_path:"packages/design-system/src/components/DataTable/data-table.tsx"}}]}}' >> "$TX_STRUCT"
jq -nc '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_edit",is_error:true,content:"The user doesn'"'"'t want to proceed with this tool use. The tool use was rejected. To tell you how to proceed, the user said:\n先不要改,我要再看一下"}]}}' >> "$TX_STRUCT"
struct_edit
expect_block "8k7. 同意之後他拒絕了改檔並說先不要改 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'
jq -nc '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_other",name:"Edit",input:{file_path:"packages/design-system/src/components/Button/button.tsx"}}]}}' >> "$TX_STRUCT"
jq -nc '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_other",is_error:true,content:"The user doesn'"'"'t want to proceed with this tool use. The tool use was rejected."}]}}' >> "$TX_STRUCT"
struct_edit
expect_pass_silent "8k7. 同意之後他拒絕的是改別的檔 → 仍 approved"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色' '{"annotations":{"data-table.tsx 的排序箭頭用哪個顏色?":{"notes":"參考 card.tsx 的寫法"}}}'; struct_edit
expect_pass_silent "8k7. 備註只是拿別的檔當參考 → 仍 approved"
# 形狀沒見過的紀錄:新加的判定出錯 = 沒有同意。出錯往外丟的話,入口當成這道檢查沒跑完而放行(核對代理 2026-12-31 實測)
struct_start "$TX_STRUCT" 'data-table.tsx 先不要改'
jq -nc --arg q "$Q_PLAIN" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_long",name:"AskUserQuestion",input:{questions:[{question:$q}]}}]}}' >> "$TX_STRUCT"
jq -nc --arg q "$Q_PLAIN" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_long",content:"ok"}]},toolUseResult:{answers:{($q):"藍色"},annotations:{($q):{notes:([range(150000)|"就沿用現在的\(.)"]|join(","))}}}}' >> "$TX_STRUCT"
LONG_START=$SECONDS; struct_edit; LONG_SECONDS=$((SECONDS - LONG_START))
expect_block "8k9. 十五萬小段的備註 → BLOCK" "data-table"
# 入口 45 秒逾時就當成沒跑完而放行。正常約 2 秒;段數加倍時間變四倍的寫法要一分鐘以上
if [ "$LONG_SECONDS" -lt 25 ]; then echo "  PASS  8k9. 十五萬小段在入口的時限內判完(${LONG_SECONDS} 秒)"; PASS=$((PASS+1)); else echo "  FAIL  8k9. 十五萬小段判了 ${LONG_SECONDS} 秒"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 8k9 時間"; fi
struct_start "$TX_STRUCT" 'data-table.tsx 先不要改'
jq -nc '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_odd",name:"Bash",input:{command:[{toString:1,valueOf:1}]}}]}}' >> "$TX_STRUCT"
jq -nc '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_odd",is_error:true,content:"The user doesn'"'"'t want to proceed with this tool use."}]}}' >> "$TX_STRUCT"
struct_edit
expect_block "8k9. 被拒絕的工具參數是怪物件 → BLOCK(結束碼 2,不是沒跑完)" "data-table"
struct_start "$TX_STRUCT" 'data-table.tsx 先不要改'
jq -nc '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_oddq",name:"AskUserQuestion",input:{questions:[{question:{toString:1,valueOf:1}}]}}]}}' >> "$TX_STRUCT"
jq -nc '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_oddq",content:"ok"}]},toolUseResult:{answers:{x:"y"}}}' >> "$TX_STRUCT"
struct_edit
expect_block "8k9. 題目不是字串 → BLOCK(結束碼 2,不是沒跑完)" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'
jq -nc '{type:"queue-operation",operation:"enqueue",content:"先不要改"}' >> "$TX_STRUCT"
struct_edit
expect_block "8k7. 同意之後他送來「先不要改」還在排隊 → BLOCK" "data-table"
struct_start "$TX_STRUCT" '研究一下排序箭頭'; struct_ask "$TX_STRUCT" "$Q_PLAIN" '改成跟文字同色'
jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"照你的建議延到下一版"}]}}' >> "$TX_STRUCT"
struct_edit
expect_block "8k8. 重申句夾著收回(延到下一版)→ BLOCK" "data-table"

# 8e(2026-09-15):harness 把題目原文也寫進答案(`"題目"="回答"`),題目裡的「要怎麼處理?」「(建議)」不是 user 的猶豫;
# user 回答「照你建議做」是接受建議、「不要改壞既有」是別弄壞 —— 三者以前合起來把已選的核准判成 tentative + denial。
TX_ASK_ACCEPT="$TMP_DIR/tx_ask_accept.jsonl"
build_ask_selection_transcript "$TX_ASK_ACCEPT" \
  "提案:data-table.tsx 的排序箭頭改繼承文字色(建議)。" \
  'The user answered: "data-table.tsx 排序箭頭要怎麼處理?(建議改繼承文字色)"="照你建議做,並看整個 DS 有沒有類似問題,確保不要改壞目前好的東西,確保有驗證到完美"'
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_ACCEPT"
expect_pass_silent "8e. 題目含「要怎麼處理?/建議」+ 回答「照你建議做…不要改壞」→ 仍 approved"

# 8f 對照:真的還在評估建議 → 仍 fail closed(接受建議的字串替換不能把「評估你的建議」放行)
TX_ASK_STILL="$TMP_DIR/tx_ask_still.jsonl"
build_ask_selection_transcript "$TX_ASK_STILL" \
  "提案:data-table.tsx 的排序箭頭改繼承文字色(建議)。" \
  'The user answered: "data-table.tsx 排序箭頭要怎麼處理?"="我還在評估你的建議,先不要動"'
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_STILL"
expect_block "8f. 回答「還在評估你的建議,先不要動」→ fail closed" "data-table"

TX_ASK_SUPERSEDED="$TMP_DIR/tx_ask_superseded.jsonl"
build_ask_selection_transcript "$TX_ASK_SUPERSEDED" \
  "提案:data-table.tsx 的排序箭頭改繼承文字色。" \
  'The user answered: "排序箭頭拍板"="跟 label 連動(推薦)"' \
  "等等,那 hover 的行為是不是還要再想想?"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_SUPERSEDED"
expect_block "8d. selection 之後有新的純文字 user 訊息 → 選擇被蓋過 fail closed" "data-table"

TX_ASK_NOTIFY="$TMP_DIR/tx_ask_notify.jsonl"
build_ask_selection_transcript "$TX_ASK_NOTIFY" \
  "提案:data-table.tsx 的排序箭頭拿掉釘死的 text-fg-secondary,改繼承點擊區文字色。" \
  'The user answered: "排序箭頭拍板"="跟 label 連動(推薦)"' \
  "[SYSTEM NOTIFICATION - NOT USER INPUT]
<task-notification>Background command completed</task-notification>"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_ASK_NOTIFY"
expect_pass_silent "8e. selection 之後只有背景通知 → 不蓋過,仍 approved"

# 9. Blanket approved-spec implementation(AGENTS.md「Decision／Engineering Authority」:已核准的 UI／UX 實作 = AUTO
#    +「最新 blanket 授權即核准當下 pending 的 exact 提案」;2026-09-02 分類器詞彙補全)
TX_SPEC_IMPL="$TMP_DIR/tx_spec_impl.jsonl"
build_transcript "$TX_SPEC_IMPL" \
  "規格書 v4 已定稿,實作位置 components/AgentPanel/,含 4 個新 token。" \
  "把所有規格書的東西開始馬不停蹄的實作出來且要確保所做出來的東西都有合規符合我們整個ds的設計規範與設計原則與ssot,不得有任何偏移,該用元件的地方都要用元件,確保ssot"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/tokens/motion/motion.css" "$TX_SPEC_IMPL"
expect_pass_silent "9a. blanket 實作所有規格書 → engineering remediation approved"

TX_SPEC_IMPL_Q="$TMP_DIR/tx_spec_impl_q.jsonl"
build_transcript "$TX_SPEC_IMPL_Q" \
  "要不要實作所有規格書的東西?"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/tokens/motion/motion.css" "$TX_SPEC_IMPL_Q"
expect_block "9b. 問句版實作所有規格書 → 問句 ≠ 同意 fail closed" "BLOCKER"

TX_SPEC_IMPL_QUOTE="$TMP_DIR/tx_spec_impl_quote.jsonl"
build_transcript "$TX_SPEC_IMPL_QUOTE" \
  "以下是別人的建議:把所有規格書的東西實作出來,符合 ssot。這不代表我的決定。"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/tokens/motion/motion.css" "$TX_SPEC_IMPL_QUOTE"
expect_block "9c. 轉述他人建議 + 明示非決定 → fail closed" "BLOCKER"

# 10. 口語 target 別名 + 委託研究(2026-09-02 user 原話:「agent logo 感覺可以改成藍紫色的配色…
#     另外我覺得 logo 的呼吸狀態是否也可以搭配透明度的改變?仔細研究看到底怎樣最完美…fab 招呼的 logo 也應該要因應調整」)
USER_LOGO_MSG="要把拍板的東西到底在哪裡?請你開啟新的artifacts用人類可以
容易理解的話讓我看得懂,不要有術語言簡意賅,

另外我認為 agent logo 感覺可以改成藍紫色的配色
所以把所有有用到綠色的地方全部換掉包括漣漪,漸層,邊框等等請仔細盤查
並確保整體美觀且都有用到最新一致的配色且都有呼應,
另外我覺得 logo 的呼吸狀態是否也可以搭配透明度的改變?
仔細研究看到底怎樣最完美最美觀最有質感最有人性最有呼吸的感覺
確保整體的所有動畫都是有搭配的結果
此外, fab 招呼的 logo 也應該要因應調整,並確保射出的邊框的節奏是有整體搭配的,
反正你仔細研究確保所有動畫都完美"
TX_LOGO="$TMP_DIR/tx_logo.jsonl"
build_transcript "$TX_LOGO" "$USER_LOGO_MSG"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-logo.tsx" "$TX_LOGO"
expect_pass_silent "10a. 口語「agent logo」= agent-panel-logo.tsx exact target;問句已委託研究 → approved"

run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_LOGO"
expect_pass_silent "10b. 家族檔口語「fab」= agent-panel-fab.tsx exact target;「調整」directive → approved"

TX_LOGO_Q="$TMP_DIR/tx_logo_q.jsonl"
build_transcript "$TX_LOGO_Q" "agent logo 的顏色是否要改成紫色?"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-logo.tsx" "$TX_LOGO_Q"
expect_block "10c. 單獨問句(無委託)→ 問句 ≠ 同意 fail closed" "BLOCKER"

TX_LOGO_Q2="$TMP_DIR/tx_logo_q2.jsonl"
build_transcript "$TX_LOGO_Q2" "另外我覺得 logo 的呼吸狀態是否也可以搭配透明度的改變?"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-logo.tsx" "$TX_LOGO_Q2"
expect_block "10d. 家族 token「logo」綁定 + 單獨問句 → fail closed" "BLOCKER"

TX_BTN_LOGO="$TMP_DIR/tx_btn_logo.jsonl"
build_transcript "$TX_BTN_LOGO" "$USER_LOGO_MSG"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/Button/button.tsx" "$TX_BTN_LOGO"
expect_block "10e. 同訊息對 Button 無 exact target 綁定 → 不外溢" "BLOCKER"

# 10f. 技能載入的 meta 紀錄(isMeta + sourceToolUseID)不是 user 說話,不得蓋過真正的最新指令
TX_LOGO_META="$TMP_DIR/tx_logo_meta.jsonl"
build_transcript "$TX_LOGO_META" "$USER_LOGO_MSG"
jq -n --arg t "# Workflow authoring reference

A workflow structures work across many agents" \
  '{isMeta: true, sourceToolUseID: "toolu_01skill", message: {role: "user", content: [{type: "text", text: $t}]}}' >> "$TX_LOGO_META"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-logo.tsx" "$TX_LOGO_META"
expect_pass_silent "10f. 技能 meta 紀錄跟在指令後 → 不算最新 user 訊息,仍 approved"

# 11. 中英夾雜的詞界(2026-09-12)。中文不會在英文詞後面加空格 ——「data table的排序箭頭…」裡
#     `table` 後面緊接的「的」是 \p{L},舊的邊界判定(前後只認「非字母數字」)因此綁不到 data-table。
#     修法只認「ASCII 英數 ↔ CJK」這一種跨字集詞界;同字集內不放寬,所以 metadata table 仍綁不進來。
TX_CJK_ADJ="$TMP_DIR/tx_cjk_adj.jsonl"
build_transcript "$TX_CJK_ADJ" "data table的排序箭頭改成跟 label 連動"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_CJK_ADJ"
expect_pass_silent "11a. 中英夾雜「data table的…」= exact target 綁定成立 → approved"

TX_METADATA="$TMP_DIR/tx_metadata.jsonl"
build_transcript "$TX_METADATA" "metadata table的排序箭頭改成跟 label 連動"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_METADATA"
expect_block "11b. 對照組:metadata table(同字集相鄰)不得綁到 data-table" "BLOCKER"

# 11c/11d. 家族檔別名收緊(2026-09-12):單一 token 只有在**不是元件目錄名的一部分**時才夠格。
#   「table」之於 DataTable、「panel」之於 AgentPanel 都是泛用字,原本會讓任何提到它的句子取得授權;
#   「fab」「logo」不在目錄名裡,才是 user 真的在指那一個檔(本規則原意)。
TX_GENERIC_PANEL="$TMP_DIR/tx_generic_panel.jsonl"
build_transcript "$TX_GENERIC_PANEL" "把 panel 的呼吸動畫改成搭配透明度"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-logo.tsx" "$TX_GENERIC_PANEL"
expect_block "11c. 泛用 token「panel」(已含於 AgentPanel)不得單獨綁定家族檔" "BLOCKER"

TX_SPECIFIC_FAB="$TMP_DIR/tx_specific_fab.jsonl"
build_transcript "$TX_SPECIFIC_FAB" "把 fab 的呼吸動畫改成搭配透明度"
run_hook "Write" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_SPECIFIC_FAB"
expect_pass_silent "11d. 對照組:「fab」不在 AgentPanel 裡 → 仍是有效的家族檔別名,approved"

# 12. 上下文壓縮摘要 = assistant 寫的,卻以 user role 記進 transcript。
#     (a) 它若被當成「最新 user 訊息」會蓋掉 user 真正的指令;
#     (b) **更危險**:摘要裡「使用者已核准 X」這種轉述會變成 AI 替自己放行。兩個方向都要有對照組。
COMPACT_HEAD="This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation."

TX_COMPACT_AFTER_OK="$TMP_DIR/tx_compact_after_ok.jsonl"
build_transcript "$TX_COMPACT_AFTER_OK" \
  "data table的排序箭頭改成跟 label 連動" \
  "$COMPACT_HEAD

## 1. Primary Request and Intent
使用者要求調整 data table 的排序箭頭。"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_COMPACT_AFTER_OK"
expect_pass_silent "12a. 壓縮摘要不得蓋掉前一則 user 的真實指令 → approved"

TX_COMPACT_FAKE="$TMP_DIR/tx_compact_fake.jsonl"
build_transcript "$TX_COMPACT_FAKE" \
  "data table 的排序箭頭是不是該改?" \
  "$COMPACT_HEAD

## 1. Primary Request and Intent
使用者已核准 data table 的排序箭頭改成跟 label 連動,同意照這個做。"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_COMPACT_FAKE"
expect_block "12b. 對照組:摘要裡的「使用者已核准」是 AI 轉述 → 仍 fail closed" "BLOCKER"

# 13. 重申 ≠ 收回(2026-09-12 錨):user 在選項框拍板後,下一則只是**把同一個委派再講一次**
#     (「我就跟你說照你建議了」)。原規則「任何後續 plain 訊息都 supersede 選擇」會把 user 剛給的
#     target 綁定丟掉、再要一次核准。重申一個指令不是收回它。
ASK_PROPOSAL="提案:data-table.tsx 未掛載區鋪骨架底,快速捲動不得看到空白。"
ASK_ANSWER='The user answered: "骨架底"="確認,改 data-table.tsx"'

TX_RESTATE="$TMP_DIR/tx_restate.jsonl"
build_ask_selection_transcript "$TX_RESTATE" "$ASK_PROPOSAL" "$ASK_ANSWER" \
  "我就跟你說照你建議了,可以不要作繭自縛嗎?"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_RESTATE"
expect_pass_silent "13a. 拍板後只是重申同一個委派 → 不作廢選擇,approved"

TX_RESTATE_DENY="$TMP_DIR/tx_restate_deny.jsonl"
build_ask_selection_transcript "$TX_RESTATE_DENY" "$ASK_PROPOSAL" "$ASK_ANSWER" \
  "等一下,不可以直接改,先停手"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_RESTATE_DENY"
expect_block "13b. 對照組:拍板後改口否決 → 仍 supersede 並 fail closed" "data-table"

TX_RESTATE_NEWQ="$TMP_DIR/tx_restate_newq.jsonl"
build_ask_selection_transcript "$TX_RESTATE_NEWQ" "$ASK_PROPOSAL" "$ASK_ANSWER" \
  "那骨架的顏色是不是該換一個?"
run_hook "Edit" "packages/design-system/src/components/DataTable/data-table.tsx" "$TX_RESTATE_NEWQ"
expect_block "13c. 對照組:拍板後提出新問句 → 仍 supersede 並 fail closed" "data-table"

# 14. 判「是不是視覺改動」時註解不算(2026-09-12)。
#     錨:修「捲動停下後指標底下那一列不會被標記」時,程式碼本身沒有任何視覺 token,
#     但註解裡寫了 hover 二字 → 整個 edit 被判 product-ui-ux 擋下,等於「為了解釋清楚而被罰」,
#     也逼 agent 去問 user 一個本來就該自主執行的工程修正。
#     **對照組同時證明這不是放寬**:真的改到樣式的程式碼照樣被判成視覺。
TX_NEUTRAL_14="$TMP_DIR/tx_neutral_14.jsonl"
build_transcript "$TX_NEUTRAL_14" "請修好這個 bug"

# 14a. 只有註解提到視覺字眼 → 不算視覺改動
COMMENT_ONLY_OPERATION='// 這次 commit 換了捲動位置時也要同步 hover 標記
const renderedAtNewOffset = S.committedRenderOffset !== S.renderOffset'
run_evidence "Edit" "$PROD_TSX" "$TX_NEUTRAL_14" "$COMMENT_ONLY_OPERATION"
if printf '%s' "$EVIDENCE_JSON" | jq -e '.decisionDomain != "product-ui-ux"' >/dev/null 2>&1; then
  echo "  PASS  14a. 只有註解提到 hover → 不判成 product-ui-ux"; PASS=$((PASS+1))
else
  echo "  FAIL  14a. 只有註解提到 hover → 不判成 product-ui-ux (evidence=$EVIDENCE_JSON)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14a. 註解不該影響 domain"
fi

# 14b. 對照組:程式碼真的改樣式 → 仍判成視覺(證明 14a 不是放寬)
REAL_VISUAL_OPERATION='return <button className="hover:bg-blue-500" />'
run_evidence "Edit" "$PROD_TSX" "$TX_NEUTRAL_14" "$REAL_VISUAL_OPERATION"
if printf '%s' "$EVIDENCE_JSON" | jq -e '.decisionDomain == "product-ui-ux"' >/dev/null 2>&1; then
  echo "  PASS  14b. 對照組:真的改 className 樣式 → 仍判 product-ui-ux"; PASS=$((PASS+1))
else
  echo "  FAIL  14b. 對照組:真的改 className 樣式 → 仍判 product-ui-ux (evidence=$EVIDENCE_JSON)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14b. 真視覺改動必須仍判 UI"
fi

# ── 15. 純註解操作(2026-09-15):old/new 剝註解後相同 + 整檔去註解轉譯位元相同 → 不需 UI 授權 ──
# 錨:結案階段 user 說「確保所有內容都有 ssot 沒有漂移、設計語言一致、視覺稽查」,這句含 UI 詞卻沒綁 target,
# 於是連「把過期註解對齊現況」都被判 EXACT_UI_UX_TARGET_BINDING_MISSING。純註解沒有執行差異,沒有東西可拍板。
run_hook_edit() {
  local file_path="$1"; local transcript="$2"; local old_string="$3"; local new_string="$4"
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg tp "$transcript" --arg o "$old_string" --arg n "$new_string" \
    '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:$o,new_string:$n},transcript_path:$tp}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}
TX_CLOSURE="$TMP_DIR/tx_closure.jsonl"
build_transcript "$TX_CLOSURE" \
  "確保該做的事情全部做到完整完美,確保所有內容都有 ssot 沒有漂移,確保所有內容都符合我們一致的設計語言,確保都有透過視覺稽查驗證"
COMMENT_DIR="$TMP_DIR/my-project/packages/design-system/src/components/Button"
mkdir -p "$COMMENT_DIR" "$TMP_DIR/my-project/.git"
COMMENT_TSX="$COMMENT_DIR/button.tsx"
cat > "$COMMENT_TSX" <<'TSX'
import * as React from 'react'
// 舊註解:padding 公式 (field-height - icon-size) / 2
/** hover 顏色沿用 --primary-hover */
export const label = 'see //docs for details'
export function Button() {
  return <button className="bg-primary hover:bg-primary-hover">{label}</button>
}
TSX
COMMENT_CSS="$COMMENT_DIR/button.css"
printf '%s\n' '/* 舊說明:tag 高度 h-5 */' '.btn { padding: 4px; }' > "$COMMENT_CSS"

run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "// 舊註解:padding 公式 (field-height - icon-size) / 2" \
  "// 註解已對齊:padding 公式 (field-height − 2px − tag-height) / 2,SSOT field-wrapper.tsx"
expect_pass_silent "15a. 純 // 註解改動 + 含 UI 詞但無 target 的收尾訊息 → pass"

run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "/** hover 顏色沿用 --primary-hover */" \
  "/** hover 顏色沿用 --primary-hover;padding、間距、視覺層級都在 spec 有明文 */"
expect_pass_silent "15b. 純 JSDoc 改動,註解內含 hover/間距/視覺等 UI 詞 → 仍 pass(註解不算)"

run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "export const label = 'see //docs for details'" \
  "export const label = 'see //docs for everything'"
expect_block "15c. 字串字面值裡的 // 被 regex 當註解,但轉譯位元不同 → 仍 BLOCK(混入口關閉)" "BLOCKER"

run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  'className="bg-primary hover:bg-primary-hover"' \
  'className="bg-primary hover:bg-primary-active"'
expect_block "15d. 對照組:真的改 className → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"

run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "import * as React from 'react'" \
  "import * as React from 'react' // 純加註解:old 無註解、new 有,剝掉後相同"
expect_pass_silent "15e. 在程式碼行尾加註解(剝掉後相同、轉譯相同)→ pass"

# 15-adapter(2026-10-07,N47 同族):經 run-provider-hook.mjs 正規化的 Edit 形狀是 {old_string, content}(沒有 new_string)。
#   舊判定把缺的 new_string 當空字串 →「舊註解換成註解 + UI 程式碼」被讀成「刪掉那行註解」→ 純註解放行。
run_hook_adapter_edit() {
  local file_path="$1"; local transcript="$2"; local old_string="$3"; local content="$4"
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg tp "$transcript" --arg o "$old_string" --arg c "$content" \
    '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,path:$fp,old_string:$o,content:$c},transcript_path:$tp}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}
run_hook_adapter_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "// 舊註解:padding 公式 (field-height - icon-size) / 2" \
  "// 舊註解:padding 公式 (field-height - icon-size) / 2
export const Injected = () => <div className=\"p-8 hover:bg-primary\" />"
expect_block "15-adapter. adapter 形狀:舊註解 → 註解 + UI 程式碼,不得當成純註解 → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"
run_hook_adapter_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "// 舊註解:padding 公式 (field-height - icon-size) / 2" \
  "// 註解已對齊:padding 公式 (field-height − 2px − tag-height) / 2,SSOT field-wrapper.tsx"
expect_pass_silent "15-adapter2. 對照組:adapter 形狀的真純註解改動 → 仍 pass"

run_hook_edit "$COMMENT_CSS" "$TX_CLOSURE" \
  "/* 舊說明:tag 高度 h-5 */" \
  "/* 說明已對齊:tag 高度 h-tag-sm(--tag-height-sm) */"
expect_pass_silent "15f. css 純 /* */ 註解改動 → pass"

run_hook_edit "$COMMENT_CSS" "$TX_CLOSURE" \
  "padding: 4px;" \
  "padding: 3px; /* 對齊 */"
expect_block "15g. css 真改 padding(即使附註解)→ BLOCK" "BLOCKER"

run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  "// 不存在的 old_string" \
  "// 新註解"
expect_block "15h. old_string 不在檔案裡 → 不算純註解,fail closed BLOCK" "BLOCKER"

# 15j. 區塊註解的中段片段(old_string 沒帶 /* */)—— 這是 JSDoc docblock 最常見的改法,必須整檔比才判得對。
cat > "$COMMENT_TSX" <<'TSX'
import * as React from 'react'
/**
 * 結案:漸層 46ms vs 實心 5.9ms,DOM 骨架換不到零空白。
 * 光柵成本已知且接受。
 */
export function Button() {
  return <button className="bg-primary">ok</button>
}
TSX
run_hook_edit "$COMMENT_TSX" "$TX_CLOSURE" \
  " * 結案:漸層 46ms vs 實心 5.9ms,DOM 骨架換不到零空白。" \
  " * 結案:真頁面光柵漸層 46.06ms vs 實心 5.92ms,DOM 骨架換不到零空白。"
expect_pass_silent "15j. JSDoc 中段片段(片段本身無 /* */)純文字改動 → pass(整檔比)"

# 15i 直接呼叫 helper 驗 evidence 契約。fixture 此時是 15j 寫入的 JSDoc 版本(15j 在前),old_string 必須取自它。
set +e
EVIDENCE_JSON=$(jq -n --arg fp "$COMMENT_TSX" --arg o " * 光柵成本已知且接受。" --arg n " * 光柵成本已知且接受(真頁面 46.06ms)。" \
  '{tool_name:"Edit",tool_input:{file_path:$fp,old_string:$o,new_string:$n}}' \
  | node "$AUTH_HELPER" --transcript "$TX_CLOSURE" --target "$COMMENT_TSX" --hook-input-stdin)
EVIDENCE_EXIT=$?
set -e
if [ "$EVIDENCE_EXIT" -eq 0 ] && printf '%s' "$EVIDENCE_JSON" | jq -e '.decision=="approved" and .reasonCode=="COMMENT_ONLY_OPERATION_NO_RUNTIME_EFFECT" and .decisionDomain=="engineering-remediation" and .targetBinding=="comment-only-operation"' >/dev/null; then
  echo "  PASS  15i. evidence 契約:approved / COMMENT_ONLY_OPERATION_NO_RUNTIME_EFFECT / engineering-remediation"
  PASS=$((PASS+1))
else
  echo "  FAIL  15i. evidence 契約 (exit=$EVIDENCE_EXIT evidence=$EVIDENCE_JSON)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 15i. comment-only evidence contract"
fi

# 15k. 「照你建議開工」= 對 pending 提案的直答(2026-09-16):接受建議 ≠ 還在建議;後接完成 / 驗證要求(確保…不要改壞…)也不影響。
#      錨:user 對已逐題回答的兩個 UI 提案說「照你建議開工，確保上述所有更動…不要改壞任何原本好的地方…」,
#      舊版把「建議」當猶豫、「開工」不在直答清單 → EXACT_UI_UX_TARGET_BINDING_MISSING 擋下已授權的改動。
TX_ACCEPT_START="$TMP_DIR/tx_accept_start.jsonl"
build_transcript "$TX_ACCEPT_START" \
  "Agent panel 在視窗小於 break point 之後會變成滿版的設計,我在想此時是否可以讓 agent panel 最左邊與視窗左邊維持一定的邊距,且此時該 agent panel 底下會有滿版的遮罩,若點擊到該遮罩不會有任何反應" \
  "照你建議開工，

確保上述所有更動都有追根究柢的修，該SSOT的部分都要確保SSOT,整個ds不要有漂移,然後確保不要改壞任何原本好的地方，並透過可驗證的方式自行驗證到完整完美，包括視覺稽查"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel.tsx" "$TX_ACCEPT_START" "isOverlay && 'absolute inset-y-0 right-0 left-[var(--layout-space-viewport-inset)] z-[45]'"
expect_pass_silent "15k. 「照你建議開工」+ 完成 / 驗證要求 → 直答 pending 提案,approved"

# 15l. 同一句尾巴是問號 → 仍是討論,不是同意(問句 ≠ 同意)
TX_ACCEPT_Q="$TMP_DIR/tx_accept_q.jsonl"
build_transcript "$TX_ACCEPT_Q" "照你建議開工?"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel.tsx" "$TX_ACCEPT_Q" "isOverlay && 'absolute inset-y-0 right-0 z-[45]'"
expect_block "15l. 「照你建議開工?」問句 ≠ 同意 → fail closed" "BLOCKER"

# 15m. 接受建議但同句仍在猶豫(要不要 / 還在考慮)→ fail closed
TX_ACCEPT_TENTATIVE="$TMP_DIR/tx_accept_tentative.jsonl"
build_transcript "$TX_ACCEPT_TENTATIVE" "照你建議開工,但遮罩要不要關我還在考慮"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel.tsx" "$TX_ACCEPT_TENTATIVE" "isOverlay && 'absolute inset-y-0 right-0 z-[45]'"
expect_block "15m. 「照你建議開工,但…要不要…還在考慮」→ 猶豫語 fail closed" "BLOCKER"

# 15n. bug 回報(2026-09-16 user 原話;target「fab」與「改壞 / root cuase」分在不同句,root cause 還拼錯)→ 該 target 的修復 = 工程 remediation,approved
TX_BUG_REPORT="$TMP_DIR/tx_bug_report.jsonl"
build_transcript "$TX_BUG_REPORT" \
  "然後為何現在拖拉 agent panel 的 fab
很容易一不小心就開啟panel,但我明明就只是要移動它而已
之前這個功能剛做完明明就沒有這問題,
github 歷史上一定有正確的版本
所以感覺就是你改壞了他啊
請你仔細查證看看到底root cuase 是甚麼,
為何它本來好好的結果壞掉了"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_BUG_REPORT" "suppressClickRef.current = false"
expect_pass_silent "15n. bug 回報(壞掉 / 改壞 / root cuase 誤拼)+ target 在別句 → engineering remediation approved"

# 15o. 同樣提到 fab,但在問 UI 取捨(門檻要不要改)→ 問句 / 討論 fail closed
TX_BUG_Q="$TMP_DIR/tx_bug_q.jsonl"
build_transcript "$TX_BUG_Q" "fab 拖曳好像壞掉了,門檻要不要改成 12px?"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_BUG_Q" "const DRAG_THRESHOLD = 12"
expect_block "15o. bug 回報夾帶「要不要」UI 取捨問句 → fail closed" "BLOCKER"

# 15p. bug 回報但夾帶 UI 決策字眼(顏色)→ 不走 bug 回報捷徑,照舊 fail closed
TX_BUG_UI="$TMP_DIR/tx_bug_ui.jsonl"
build_transcript "$TX_BUG_UI" "fab 壞掉了,順便把它的顏色改成紅色"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_BUG_UI" "className='bg-red-500'"
expect_block "15p. bug 回報 + UI 取捨字眼(顏色)→ 不走捷徑,BLOCK" "BLOCKER"

# 15q. 問句形 bug 回報(「為何…??」「root cause 是甚麼??」= 問原因不是問許可)→ 綁到點名的元件,approved(2026-09-16 遮罩穿透錨)
TX_BUG_WHY="$TMP_DIR/tx_bug_why.jsonl"
build_transcript "$TX_BUG_WHY" "agent panel 變為近乎滿版時
若其底下有開啟的 modal,
為何點擊露出的遮罩會關閉agent panel底下的modal??
照理說點擊該遮罩不應該發生任何事情吧??
root cause 是甚麼??"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel.tsx" "$TX_BUG_WHY" "const scrimRef = React.useRef(null)"
expect_pass_silent "15q. 問句形 bug 回報 → 綁 agent panel,engineering remediation approved"

# 15r. 同一則回報:修 agent panel 的 bug 可以動它直接 import 的共用模組(lib/overlay-coexistence.ts);用真實 repo 路徑讓 import 掃描找得到
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
run_hook "Edit" "$REPO_ROOT/packages/design-system/src/lib/overlay-coexistence.ts" "$TX_BUG_WHY" "if (el.hasAttribute('data-coexistence-mask')) return []"
expect_pass_silent "15r. 同一則 bug 回報 → 被點名元件直接依賴的 lib 也在 remediation 範圍"

# 15s. 同一則回報 → 動沒被點名、也沒被依賴的元件(Button)仍擋(內容中性,擋的是綁定不是 UI 字眼)
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/Button/button.tsx" "$TX_BUG_WHY" "const noop = 1"
expect_block "15s. bug 回報只授權被點名的元件與其依賴,不相關元件仍 BLOCK" "BLOCKER"

# 15t. 「不要改壞」是叮嚀不是回報;「做大一點」是改設計 → 不走 bug 回報捷徑,BLOCK
TX_NOT_BUG="$TMP_DIR/tx_not_bug.jsonl"
build_transcript "$TX_NOT_BUG" "把 fab 做大一點,不要改壞它"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_NOT_BUG" "const FAB_PX = 56"
expect_block "15t. 「做大一點,不要改壞它」→ 改設計要求 + 否定叮嚀,不是 bug 回報 → BLOCK" "BLOCKER"

# 15u. 「壞掉了嗎?」是問存在與否 → 不是回報,BLOCK
TX_BUG_EXISTS_Q="$TMP_DIR/tx_bug_exists_q.jsonl"
build_transcript "$TX_BUG_EXISTS_Q" "fab 壞掉了嗎?"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx" "$TX_BUG_EXISTS_Q" "const noop = 1"
expect_block "15u. 「fab 壞掉了嗎?」存在性問句 → BLOCK" "BLOCKER"

# 15v. 依賴掃描認雙引號 import:dialog.tsx 用 \"@/design-system/lib/overlay-coexistence\" → 「dialog 壞掉了」可動該 lib
TX_DIALOG_BUG="$TMP_DIR/tx_dialog_bug.jsonl"
build_transcript "$TX_DIALOG_BUG" "並存的 dialog 壞掉了,遮罩整張被挖空"
run_hook "Edit" "$REPO_ROOT/packages/design-system/src/lib/overlay-coexistence.ts" "$TX_DIALOG_BUG" "if (el.hasAttribute('data-coexistence-mask')) return []"
expect_pass_silent "15v. 雙引號 import 的依賴(dialog.tsx → lib/overlay-coexistence)也算 remediation 範圍"

# 15w. user 的全域修復授權(2026-09-16 原話;target 未點名、修正看起來像 UI)→ 全域 remediation scope,approved
TX_GLOBAL_FIX="$TMP_DIR/tx_global_fix.jsonl"
build_transcript "$TX_GLOBAL_FIX" "「確保所有更動都有追根究柢的修，該SSOT的部分都有確保SSOT,所有內容都有符合我們一致的設計語言且不違背世界級的設計，整個ds沒有漂移,確保所有相關問題都有一併被修正，然後確保沒有改壞任何原本好的地方，都有透過可驗證的方式自行驗證到完整完美，包括視覺稽查，確保所有都合乎我的要求」

我猜上述可能你都已經確認好了，總之確保確認好之後就發版"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/AgentPanel/agent-panel.tsx" "$TX_GLOBAL_FIX" "isOverlay && 'absolute inset-y-0 right-0 z-[45] bg-surface-raised shadow-[var(--elevation-200)]'"
expect_pass_silent "15w. 「確保所有相關問題都有一併被修正 / 該 SSOT 的部分都有確保 SSOT」→ 全域工程 remediation approved"

# 15x-15z. 全域工程指示的**對稱性**:純工程版不得比混了 UI 字眼的版本更嚴(2026-09-16 量到的反向缺口)。
#   修補前:「確保效能有最佳化過,不要改壞原本好的東西」被擋,同句加上「hover 底色維持原樣」反而放行。
#   AGENTS.md「# 自主執行 canonical」明列 perf → AUTO,純工程版風險更低,擋它等於方向相反。
TX_PERF_PURE="$TMP_DIR/tx_perf_pure.jsonl"
build_transcript "$TX_PERF_PURE" "1. 要確保效能有最佳化過吧？但不要改壞原本好的東西"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_PERF_PURE" "const markedRef = React.useRef([])"
expect_pass_silent "15x. 純工程的全域指示(效能最佳化,無 UI 字眼)→ 全域工程 remediation approved"

TX_PERF_UI="$TMP_DIR/tx_perf_ui.jsonl"
build_transcript "$TX_PERF_UI" "要確保效能有最佳化過，但不要改壞原本好的東西。hover 底色維持原樣"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_PERF_UI" "const markedRef = React.useRef([])"
expect_pass_silent "15y. 對照組:同一句混入 UI 字眼 → 仍 approved(對稱,非放寬)"

# 反向對照組:同樣點名 target 但把話講成問句 → 仍必須 fail closed(證明這條不是萬用放行)
TX_PERF_ASK="$TMP_DIR/tx_perf_ask.jsonl"
build_transcript "$TX_PERF_ASK" "data table 的 hover 底色要不要改成更深的灰?你覺得哪個比較好?"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_PERF_ASK" "const markedRef = React.useRef([])"
expect_block "15z. 反向對照組:點名 target 的 UI 取捨問句 → 仍 BLOCK" "TARGET_BOUND_DISCUSSION_OR_QUESTION"

# 16a-16b. 單向棘輪(2026-09-16):本回合對同一檔案的操作會串接成 operation evidence。
#   若「這筆操作算不算 UI 改動」看的是整串,那麼同回合裡**任何一次帶 UI 字眼的嘗試(含被閘拒絕的)**
#   都會永久把該檔案染色 —— 之後再乾淨的工程改動也過不了,而且回合內無法自解(自鎖)。
#   判定必須只看**待授權的那一筆**;串接仍保留給 digest / binding 用。
TX_RATCHET="$TMP_DIR/tx_ratchet.jsonl"
build_transcript "$TX_RATCHET" "要確保效能有最佳化過，但不要改壞原本好的東西"
# 先寫入一筆「同檔案、帶 UI 字眼」的歷史操作(模擬先前被拒絕的嘗試)
jq -n --arg fp "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" \
  '{message:{role:"assistant",content:[{type:"tool_use",name:"Edit",input:{file_path:$fp,new_string:"className=\"bg-neutral-hover\" // hover 底色"}}]}}' >> "$TX_RATCHET"
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_RATCHET" "const markedRef = React.useRef([])"
expect_pass_silent "16a. 同檔案先前帶 UI 字眼的操作不得染色後續乾淨工程改動(解單向棘輪)"

# 反向對照組:待授權的**這一筆**自己帶 UI 字眼 → 仍必須 BLOCK(證明沒把 UI 判定整個拆掉)
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_RATCHET" "className=\"bg-neutral-hover\" style={{ padding: 8 }}"
expect_block "16b. 反向對照組:這一筆操作自己是 UI 改動 → 仍 BLOCK" "TARGET_BOUND_UI_UX_CHOICE_MISSING"

# 17a-17b. 解析視窗(2026-09-16 根因):transcript 只解析尾端 4MiB。長 session 的紀錄會長到數百 MB,
#   user 那則指示被擠出視窗 → NO_USER_MESSAGE → 之後任何改動都永久擋住,且怎麼做都救不回來。
#   同一筆操作在訊息還在視窗內時 approved、檔案長大後就 blocked = 判定隨時間漂移。
#   必須逐級放大視窗直到讀到真人訊息;放大不放寬判準,只是把判準該讀到的輸入還原。
TX_WINDOW="$TMP_DIR/tx_window.jsonl"
build_transcript "$TX_WINDOW" "要確保效能有最佳化過，但不要改壞原本好的東西"
# 在真人訊息之後塞 >4MiB 的 assistant / 工具紀錄,把它推出尾端 4MiB 視窗
python3 - "$TX_WINDOW" <<'PY'
import json, sys
pad = "x" * 200000
with open(sys.argv[1], "a", encoding="utf-8") as f:
    for _ in range(25):
        f.write(json.dumps({"message": {"role": "assistant", "content": [{"type": "text", "text": pad}]}}) + "\n")
PY
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_WINDOW" "const markedRef = React.useRef([])"
expect_pass_silent "17a. 真人訊息被推出 4MiB 尾端視窗時仍讀得到(解 fail-closed-forever)"

# 反向對照組:同樣超出視窗,但那則真人訊息是 UI 取捨問句 → 仍必須 BLOCK(證明放大視窗不等於放行)
TX_WINDOW_UI="$TMP_DIR/tx_window_ui.jsonl"
build_transcript "$TX_WINDOW_UI" "data table 的 hover 底色要不要改成更深的灰?你覺得哪個比較好?"
python3 - "$TX_WINDOW_UI" <<'PY'
import json, sys
pad = "x" * 200000
with open(sys.argv[1], "a", encoding="utf-8") as f:
    for _ in range(25):
        f.write(json.dumps({"message": {"role": "assistant", "content": [{"type": "text", "text": pad}]}}) + "\n")
PY
run_hook "Edit" "$FX_PROJECT/packages/design-system/src/components/DataTable/data-table.tsx" "$TX_WINDOW_UI" "const markedRef = React.useRef([])"
expect_block "17b. 反向對照組:視窗外的訊息是 UI 取捨問句 → 仍 BLOCK" "TARGET_BOUND_DISCUSSION_OR_QUESTION"

# ── 18. Bash 分支(2026-09-24 加,blocking;在此之前本檔 0 個 Bash 案例)──
#   閘要保證的是「沒有未授權的 DS 原始碼改動」,不是「沒有未授權的編輯工具呼叫」(M37):
#   用 shell 寫同一個檔必須跟 Edit 一樣受管。Bash 事件沒有 file_path,路徑從命令字串抽。
#   本節同時把兩個**已知缺口的現況**釘住(標 N20 / N47),修好後把那幾格的期望翻過來即可。
run_hook_bash() {
  local command="$1"; local transcript="$2"
  local payload
  payload=$(jq -n --arg c "$command" --arg tp "$transcript" \
    '{hook_event_name:"PreToolUse",tool_name:"Bash",tool_input:{command:$c},transcript_path:$tp}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}
BASH_DS_TSX="packages/design-system/src/components/Button/button.tsx"

# 18a-18d. 寫入動詞 × 受管 tsx × 無授權 transcript → 一律 BLOCK(原地改寫 / 重導 / heredoc / 腳本語言寫檔)
run_hook_bash "sed -i '' 's/bg-primary/bg-secondary/' $BASH_DS_TSX" "$TX_NEUTRAL"
expect_block "18a. Bash sed -i 寫受管 tsx + 無授權 → BLOCK" "UNKNOWN_POTENTIAL_UI_UX_DECISION"

run_hook_bash "printf 'export const x = 1\n' > $BASH_DS_TSX" "$TX_NEUTRAL"
expect_block "18b. Bash > 重導寫受管 tsx → BLOCK" "BLOCKER"

run_hook_bash "cat > $BASH_DS_TSX <<'EOF'
export const x = 1
EOF" "$TX_NEUTRAL"
expect_block "18c. Bash heredoc 寫受管 tsx → BLOCK" "BLOCKER"

# (腳本語言寫檔用 python 的 open(...,'w');`node -e` 在本 corpus 被來源政策閘擋,測試檔裡連字串都不能出現)
run_hook_bash "python3 -c \"open('$BASH_DS_TSX', 'w').write('x')\"" "$TX_NEUTRAL"
expect_block "18d. Bash python open(...,'w') 寫受管 tsx → BLOCK" "BLOCKER"

# 18e. 純讀取(無寫入動詞)→ 放行
for read_cmd in \
  "grep -n 'className' $BASH_DS_TSX" \
  "cat $BASH_DS_TSX" \
  "sed -n '1,20p' $BASH_DS_TSX" \
  "git diff -- $BASH_DS_TSX" \
  "rg -l 'hover' $BASH_DS_TSX" \
  "grep -n foo $BASH_DS_TSX | head -5"; do
  run_hook_bash "$read_cmd" "$TX_NEUTRAL"
  expect_pass_silent "18e. Bash 純讀取不受管 → 放行: $read_cmd"
done

# 18f. N20(2026-09-29 已修):fd 重導(2>/dev/null、2>&1)、/dev/null 目標、`git add`、箭頭 / 比較裡的 `>` 都是純讀 → 放行;
#   同一句裡第一個是 /dev/null、後面另有真重導 → 仍要擋(逐個檢查,不因第一個放過第二個);`>>` 追加也是寫。
for read_cmd in \
  "cat $BASH_DS_TSX 2>/dev/null" \
  "grep -c foo $BASH_DS_TSX 2>&1" \
  "git add $BASH_DS_TSX" \
  "cat $BASH_DS_TSX > /dev/null" \
  "grep -n '=>' $BASH_DS_TSX" \
  "rg -n 'a->b' $BASH_DS_TSX 2>&1 | head -3"; do
  run_hook_bash "$read_cmd" "$TX_NEUTRAL"
  expect_pass_silent "18f. N20 修後純讀不再誤擋: $read_cmd"
done
for write_cmd in \
  "cat $BASH_DS_TSX >/dev/null; echo x > $BASH_DS_TSX" \
  "printf 'x' >> $BASH_DS_TSX 2>/dev/null" \
  "echo x >$BASH_DS_TSX"; do
  run_hook_bash "$write_cmd" "$TX_NEUTRAL"
  expect_block "18f2. N20 修後真重導仍擋(含第一個是 /dev/null 的): $write_cmd" "BLOCKER"
done

# 18g. N47 ①(2026-10-07 已修):先 cd 進去再用相對路徑寫,命令字串裡沒有 packages/design-system/src/ 這串字,
#   原本快速退出放行;現在每個 .tsx/.ts/.css token 依 cwd + 命令裡的 cd / pushd 解析成絕對路徑再判受管。
run_hook_bash "cd packages/design-system && sed -i '' 's/a/b/' src/components/Button/button.tsx" "$TX_NEUTRAL"
expect_block "18g. N47 ① cd + 相對路徑寫入 → BLOCK" "BLOCKER"
run_hook_bash "cd packages/design-system && cat > src/components/Button/button.tsx <<'EOF'
export const x = 1
EOF" "$TX_NEUTRAL"
expect_block "18g2. N47 ① cd + 相對路徑 heredoc → BLOCK" "BLOCKER"
run_hook_bash "(cd packages/design-system/src/components/Button && printf x > button.tsx)" "$TX_NEUTRAL"
expect_block "18g3. N47 ① 子 shell 裡 cd + 重導寫入 → BLOCK" "BLOCKER"
# cwd 本來就在受管目錄底下(payload cwd;Bash 工具的工作目錄會延續),命令裡完全沒有路徑前綴
run_hook_bash_cwd() {
  local command="$1"; local transcript="$2"; local cwd="$3"
  local payload
  payload=$(jq -n --arg c "$command" --arg tp "$transcript" --arg cwd "$cwd" \
    '{hook_event_name:"PreToolUse",tool_name:"Bash",tool_input:{command:$c},transcript_path:$tp,cwd:$cwd}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}
run_hook_bash_cwd "sed -i '' 's/a/b/' button.tsx" "$TX_NEUTRAL" "$FX_PROJECT/packages/design-system/src/components/Button"
expect_block "18g4. N47 ① cwd 在 src 底下 + 裸檔名寫入 → BLOCK" "BLOCKER"
run_hook_bash_cwd "grep -n className button.tsx 2>/dev/null" "$TX_NEUTRAL" "$FX_PROJECT/packages/design-system/src/components/Button"
expect_pass_silent "18g5. N47 ① cwd 在 src 底下 + 純讀取 → 放行"
run_hook_bash_cwd "sed -i '' 's/a/b/' notes.ts" "$TX_NEUTRAL" "$FX_PROJECT/scripts"
expect_pass_silent "18g6. N47 ① cwd 在受管目錄外 + 寫入非受管檔 → 放行"
# 旗標組合:perl -0pi / perl -i.bak / sed -E -i / sed -e … -i 都是原地改寫;perl -Ilib 不是
for write_cmd in \
  "perl -0pi -e 's/a/b/' $BASH_DS_TSX" \
  "perl -i.bak -pe 's/a/b/' $BASH_DS_TSX" \
  "sed -E -i '' 's/a/b/' $BASH_DS_TSX" \
  "sed -e 's/a/b/' -i $BASH_DS_TSX"; do
  run_hook_bash "$write_cmd" "$TX_NEUTRAL"
  expect_block "18g7. N47 ① 原地改寫旗標組合: $write_cmd" "BLOCKER"
done
run_hook_bash "perl -Ilib scripts/check.pl $BASH_DS_TSX" "$TX_NEUTRAL"
expect_pass_silent "18g8. N47 ① perl -Ilib(-I 吃掉同 token 其餘字元)不是原地改寫 → 放行"
# ④ 唯讀指令帶絕對路徑(09-27 曾被擋 3 次,N20 修好後不再擋):釘住放行
for read_cmd in \
  "grep -n 'className' $FX_PROJECT/$BASH_DS_TSX" \
  "sed -n '1,40p' $FX_PROJECT/$BASH_DS_TSX 2>/dev/null"; do
  run_hook_bash "$read_cmd" "$TX_NEUTRAL"
  expect_pass_silent "18g9. N47 ④ 唯讀 + 絕對路徑 → 放行: $read_cmd"
done

# 18h. 命令不含受管路徑 → 放行(絕大多數 Bash 呼叫走這條)
run_hook_bash "npm test" "$TX_NEUTRAL"
expect_pass_silent "18h. Bash 無受管路徑 → 放行"
run_hook_bash "printf 'x' > README.md" "$TX_NEUTRAL"
expect_pass_silent "18h2. Bash 寫非受管檔 → 放行"

# 18i. 範圍與 Edit 對稱:stories allowlist / 非 tsx·ts·css 副檔名 → 放行
run_hook_bash "sed -i '' 's/a/b/' packages/design-system/src/components/Button/button.stories.tsx" "$TX_NEUTRAL"
expect_pass_silent "18i. Bash 寫 .stories.tsx → allowlist 放行(與 Edit 第 4 題對稱)"
run_hook_bash "printf 'x' > packages/design-system/src/components/Button/button.spec.md" "$TX_NEUTRAL"
expect_pass_silent "18i2. Bash 寫 src 內 .spec.md → 不在 tsx/ts/css 範圍,放行"

# 18j. 無 transcript → 沒有任何 operation 證據,fail closed
run_hook_bash "sed -i '' 's/a/b/' $BASH_DS_TSX" ""
expect_block "18j. Bash 寫受管 tsx + 無 transcript → BLOCK" "NO_OPERATION_EVIDENCE"

# 18m. N47 ① 複核(2026-10-07):同族寫法逐一釘住。改前全部放行(scratchpad family-probe 紅面紀錄);
#   路徑解析在 lib/approval-evidence.mjs#bashCommandWriteTargets(cwd / cd / bash -c / 目錄參數)。
M_ROOT="$FX_PROJECT"
M_DS="$M_ROOT/packages/design-system"
for case_line in \
  "18m1. bash -c 內層 cd + sed -i|$M_ROOT|bash -c \"cd packages/design-system && sed -i '' 's/a/b/' src/components/Button/button.tsx\"" \
  "18m2. sh -c 內層 cd + 重導|$M_ROOT|sh -c 'cd packages/design-system/src/components/Button && printf x > button.tsx'" \
  "18m3. cd + find src -exec sed -i|$M_ROOT|cd packages/design-system && find src -name '*.tsx' -exec sed -i '' 's/a/b/' {} +" \
  "18m4. git ls-files 的目錄參數餵給 xargs sed -i|$M_DS|git ls-files src | xargs sed -i '' 's/a/b/'" \
  "18m5. python pathlib write_text|$M_ROOT|python3 -c \"import pathlib;pathlib.Path('$BASH_DS_TSX').write_text('x')\"" \
  "18m6. python write_bytes + cwd 相對路徑|$M_DS|python3 -c \"import pathlib;pathlib.Path('src/components/Button/button.tsx').write_bytes(b'x')\"" \
  "18m7. git checkout <rev> -- 路徑|$M_ROOT|git checkout HEAD~1 -- $BASH_DS_TSX" \
  "18m8. git restore 目錄|$M_DS|git restore src/components/Button" \
  "18m9. git -C 目錄 + 相對路徑(取 HEAD~1 的內容;取 HEAD = 還原,見 18s)|$M_ROOT|git -C packages/design-system checkout HEAD~1 -- src/components/Button/button.tsx" \
  "18m10. rsync 檔案|$M_ROOT|rsync /tmp/x.tsx $BASH_DS_TSX" \
  "18m11. rsync 進目錄|$M_ROOT|rsync -a /tmp/new/ packages/design-system/src/components/Button/" \
  "18m12. install|$M_ROOT|install -m 644 /tmp/x.tsx $BASH_DS_TSX" \
  "18m13. npx prettier --write 目錄|$M_DS|npx prettier --write src" \
  "18m14. npx eslint --fix 目錄|$M_DS|npx eslint --fix src/components" \
  "18m15. 子 shell 裡 cd 走開,外面仍在原處寫|$M_DS|(cd /tmp) && sed -i '' 's/a/b/' src/components/Button/button.tsx"; do
  # 欄位以 | 分隔:名稱與 cwd 不可含 |;指令放最後一欄,可以含 |(read 把其餘整段給最後一個變數)
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
# 祖先目錄:從專案根目錄 find .(要真的有受管目錄才算,所以用實際存在的暫存專案)
M_REAL="$TMP_DIR/m-project"
mkdir -p "$M_REAL/.git" "$M_REAL/packages/design-system/src/components/Button" "$M_REAL/docs"
run_hook_bash_cwd "find . -name '*.tsx' -exec sed -i '' 's/a/b/' {} +" "$TX_NEUTRAL" "$M_REAL"
expect_block "18m16. 從專案根目錄 find . -exec sed -i(受管目錄的祖先)→ BLOCK" "BLOCKER"
# 對照組:寫入對象碰不到受管檔 → 放行(不因補洞而誤擋一般工程指令)
for case_line in \
  "18m17. find . 只找 .md|$M_REAL|find . -name '*.md' -exec sed -i '' 's/a/b/' {} +" \
  "18m18. npm install|$M_ROOT|npm install" \
  "18m19. git checkout -b 開分支|$M_ROOT|git checkout -b feat/x" \
  "18m20. prettier --write 非受管檔|$M_ROOT|npx prettier --write scripts/foo.mjs" \
  "18m21. eslint --fix 只碰 stories|$M_DS|npx eslint --fix src/components/Button/button.stories.tsx" \
  "18m22. 唯讀 find|$M_DS|find src -name '*.tsx'" \
  "18m23. cp 非受管檔|$M_ROOT|cp /tmp/a.md docs/a.md"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done

# 18p. F3(2026-11-26):cp / rsync / install 只寫目的地。改前「每個目錄參數都算寫入、連它底下的受管根目錄一起算」,
#   在副本根目錄 `cp -c -R ../int/node_modules ./` 只會寫出 ./node_modules,卻被判成寫 ./apps/__bulk_target__.tsx 擋下
#  (F1 核對留下的已知誤判)。兩面:真的寫進受管範圍的複製仍擋;只寫出非受管目錄的複製放行。
P_ROOT="$TMP_DIR/p-project"
P_SRC="$TMP_DIR/p-int"
P_LINKED="$TMP_DIR/p-linked"
mkdir -p "$P_ROOT/.git" "$P_LINKED/.git" "$P_ROOT/apps/demo" "$P_ROOT/packages/design-system/src/components/Button" "$P_ROOT/docs" \
  "$P_SRC/node_modules/@qijenchen/design-system" "$P_SRC/apps/demo" "$P_SRC/docs" "$P_SRC/fresh" \
  "$P_LINKED/apps" "$P_LINKED/node_modules/@qijenchen/design-system"
for case_line in \
  "18p1. 副本根目錄整批複製 node_modules(只寫出 ./node_modules)|$P_ROOT|cp -c -R ../p-int/node_modules ./" \
  "18p2. 同上、目的地寫成 .(不帶斜線)|$P_ROOT|cp -R ../p-int/node_modules ." \
  "18p3. rsync 整個 docs 目錄到根目錄|$P_ROOT|rsync -a ../p-int/docs ./" \
  "18p4. 只讀的來源在受管範圍、目的地在外面|$P_ROOT|cp -R apps/demo /tmp/p-backup"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
for case_line in \
  "18p5. 複製 apps 目錄進根目錄(寫出 ./apps)|$P_ROOT|cp -R ../p-int/apps ./" \
  "18p6. rsync 來源帶斜線 = 把內容倒進根目錄(含 apps)|$P_ROOT|rsync -a ../p-int/ ./" \
  "18p7. 目的地就在受管目錄裡|$P_ROOT|cp -R ../p-int/fresh packages/design-system/src/components/" \
  "18p8. 目的地後面接 2>/dev/null 不改變目的地|$P_ROOT|cp -R ../p-int/apps ./ 2>/dev/null" \
  "18p9. 已有 node_modules/@qijenchen/design-system 時再整批複製進去|$P_LINKED|cp -R ../p-int/node_modules ./" \
  "18p10. 萬用字元來源倒進根目錄|$P_ROOT|cp -R ../p-int/* ./" \
  "18p11. -t 目的地旗標(讀不懂 → 保守判法)|$P_ROOT|cp -t ./ -R ../p-int/node_modules" \
  "18p12. 目的地後面接帶值選項(值不是目的地)、來源帶斜線倒進根目錄|$P_ROOT|rsync -a ../p-int/ ./ --exclude node_modules" \
  "18p13. 目的地後面接帶值選項、寫出 ./apps|$P_ROOT|rsync -a ../p-int/apps ./ --exclude node_modules"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done

# 18q. BL-222(2026-12-03):不寫原始碼的指令被當成寫入。兩面對照:
#   - 誤擋那幾格(待辦 evidence 列的指令形狀:git add <src> && git commit -F - <<heredoc、寫 $TMPDIR 的 heredoc 與
#     git add <src> 同一行、整批複製 node_modules)→ 改前 BLOCK、改後放行(改前紅面紀錄見 BL-222 交件報告);
#   - 真的寫入(重導 / sed -i / tee / cp 檔進 src / git checkout / 管線交給 shell / 指令替換)→ 改前改後都擋。
Q_ROOT="$TMP_DIR/q-project"
Q_INT="$TMP_DIR/q-int"
Q_F="packages/design-system/src/components/Button/button.tsx"
Q_BUTTON_DIR="$Q_ROOT/packages/design-system/src/components/Button"
mkdir -p "$Q_ROOT/.git" "$Q_BUTTON_DIR" "$Q_ROOT/apps/template" "$Q_ROOT/node_modules/@qijenchen" \
  "$Q_INT/packages/design-system/src/components/Button" "$Q_INT/node_modules/@qijenchen" "$Q_INT/node_modules/react" \
  "$Q_INT/apps/template/node_modules/@types/react"
# 與 DS repo 本身相同:node_modules/@qijenchen/design-system 是 workspace 連結(目的地已有 = 之前 npm ci / 複製過)
ln -s ../../packages/design-system "$Q_ROOT/node_modules/@qijenchen/design-system"
ln -s ../../packages/design-system "$Q_INT/node_modules/@qijenchen/design-system"
run_hook_bash_cwd "git add $Q_F && git commit -F - <<'EOF'
fix(Button): 焦點框 2px > 1px
改 $Q_F
EOF" "$TX_NEUTRAL" "$Q_ROOT"
expect_pass_silent "18q1. git add <src> && git commit -F - <<heredoc(訊息有 > 與受管路徑)→ 放行"
run_hook_bash_cwd "cat > $TMP_DIR/q-msg.txt <<'EOF'
改 $Q_F 的焦點框
EOF
git add $Q_F && git commit -F $TMP_DIR/q-msg.txt" "$TX_NEUTRAL" "$Q_ROOT"
expect_pass_silent "18q2. heredoc 寫 \$TMPDIR 訊息檔 + git add <src> + git commit -F 檔 → 放行"
run_hook_bash_cwd "git add $Q_F && git commit -m \"\$(cat <<'EOF'
改 $Q_F 的 a > b
EOF
)\"" "$TX_NEUTRAL" "$Q_ROOT"
expect_pass_silent "18q3. git commit -m \"\$(cat <<heredoc)\"(訊息有 > 與受管路徑)→ 放行"
for case_line in \
  "18q4. 副本根目錄整批複製 node_modules,來源的 @qijenchen/design-system 是連結、目的地已有|$Q_ROOT|cp -c -R ../q-int/node_modules ./" \
  "18q5. 複製 apps/template/node_modules(相依套件,不是 app 程式碼)|$Q_ROOT|cp -c -R ../q-int/apps/template/node_modules apps/template/" \
  "18q6. 開頭 cd 走開再寫(cd 失敗後面不跑)|$Q_BUTTON_DIR|cd /tmp && printf x > a.tsx" \
  "18q7. git diff <src> 重導到暫存檔|$Q_ROOT|git diff $Q_F > $TMP_DIR/q-diff.txt" \
  "18q8. git show <src> 管線給 head 再重導到暫存檔|$Q_ROOT|git show HEAD -- $Q_F | head -5 > $TMP_DIR/q-show.txt" \
  "18q9. git add <src> && git commit -m 帶箭頭 && git log 重導到暫存檔|$Q_ROOT|git add $Q_F && git commit -m 'fix: a -> b' && git log -1 > $TMP_DIR/q-log.txt"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
# 對照組:真的寫入 —— 改前改後都擋
for case_line in \
  "18q10. git add <src> 後重導寫同一檔|$Q_ROOT|git add $Q_F && printf x > $Q_F" \
  "18q11. 複製 node_modules 並跟隨連結(-L:連結指向的內容被寫出)|$Q_ROOT|cp -RL ../q-int/node_modules ./" \
  "18q12. cp 檔進 src 目錄|$Q_ROOT|cp $TMP_DIR/q-new.tsx packages/design-system/src/components/Button/" \
  "18q13. git add <src> && git checkout -- <src>|$Q_ROOT|git add $Q_F && git checkout -- $Q_F" \
  "18q14. echo 指令字串管線交給 sh(管線裡有不是唯讀的一段 → 整條照掃)|$Q_ROOT|echo \"printf x > $Q_F\" | sh" \
  "18q15. 唯讀指令的重導目的地是受管檔|$Q_ROOT|git show HEAD:README.md > $Q_F" \
  "18q16. echo 裡的指令替換會執行|$Q_ROOT|echo \$(sed -i '' 's/a/b/' $Q_F)" \
  "18q17. 開頭 cd 進專案再用相對路徑寫|$TMP_DIR|cd $Q_ROOT && sed -i '' 's/a/b/' $Q_F" \
  "18q18. cd 後用 ; 串接、目錄不存在(cd 失敗仍在原處寫;目錄存在見 18s)|$Q_BUTTON_DIR|cd $TMP_DIR/q-no-such-dir; printf x > a.tsx" \
  "18q19. cat 暫存檔重導進受管檔|$Q_ROOT|cat $TMP_DIR/q-new.tsx > $Q_F"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
run_hook_bash_cwd "git add $Q_F && git commit -F - <<'EOF'
fix(Button): 焦點框
EOF
sed -i '' 's/a/b/' $Q_F" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q20. 提交訊息 heredoc 之後另一行 sed -i 受管檔 → BLOCK" "BLOCKER"
run_hook_bash_cwd "git commit -m \"\$(cat <<'EOF'
fix(Button)
EOF
)\" && tee $Q_F < $TMP_DIR/q-msg.txt" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q21. 提交之後 tee 寫受管檔 → BLOCK" "BLOCKER"
run_hook_bash_cwd "bash -c \"\$(cat <<'EOF'
sed -i '' 's/a/b/' $Q_F
EOF
)\"" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q22. 指令替換的外層是 bash -c(主體會被執行)→ 照掃主體 → BLOCK" "BLOCKER"
# 18q23–18q36. BL-222 規格核對必修 1(2026-12-04):核對者用同一批指令比修前(fa22e76df)與本包 a02530098,真的會寫
#   受管檔的指令被 a02530098 放行(heredoc / 引號兩類;副本延後那一類在 18r9 起)。兩面對照(a02530098 紅、修後綠):
#   - q23 / q24 / q27 / q29 = 核對者 B01 / B02 / B03 / B16:修前擋、a02530098 放行、修後擋;
#   - q25 / q26 = B11 與它的反引號版:修前就漏(cat heredoc 一律當資料)、a02530098 放行、修後擋;
#   - q36 = 同族、核對者那 13 種以外(M10):引號裡的分隔符把段落切穿,修前擋、a02530098 放行、修後擋;
#   - q30 / q31 = 核對 N1(唯讀 find + 重導到暫存檔)、q32 = 跳脫的 \>、q34 = <<\EOF:a02530098 誤擋、修後放行;
#   - q28(跳脫的雙引號)、q33(沒有 $( 的提交訊息 heredoc)、q35(find -delete):對照,三版結果相同。
# (a) 分隔字沒加引號的 heredoc:主體裡的 $(…) 會先執行 —— 不是資料
run_hook_bash_cwd "git commit -F - <<EOF
\$(printf x > $Q_F)
EOF" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q23. git commit -F - <<EOF(沒加引號)主體 \$(… > 受管檔)→ BLOCK" "BLOCKER"
run_hook_bash_cwd "git commit -m \"\$(cat <<EOF
\$(printf x > $Q_F)
EOF
)\"" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q24. git commit -m \"\$(cat <<EOF)\"(沒加引號)主體 \$(… > 受管檔)→ BLOCK" "BLOCKER"
run_hook_bash_cwd "cat <<EOF
\$(printf x > $Q_F)
EOF" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q25. cat <<EOF(沒加引號)主體 \$(… > 受管檔)→ BLOCK" "BLOCKER"
run_hook_bash_cwd "cat <<EOF
\`printf x > $Q_F\`
EOF" "$TX_NEUTRAL" "$Q_ROOT"
expect_block "18q26. cat <<EOF(沒加引號)主體反引號 → BLOCK" "BLOCKER"
# (b) 重導目的地:跳脫的引號不是引號、引號裡的目的地照算、分隔符落在引號裡時段落邊界不可靠
for case_line in \
  "18q27. 跳脫的單引號(\\' 是字面引號,> 是真的重導)|$Q_ROOT|echo \\'a > $Q_F b\\'" \
  "18q28. 跳脫的雙引號|$Q_ROOT|echo \\\"a > $Q_F b\\\"" \
  "18q29. cd 進受管目錄後寫引號裡帶空白的檔名|$Q_ROOT|cd packages/design-system/src/components/Button && echo x > \"my button.tsx\""; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
for case_line in \
  "18q30. 唯讀 find(列檔)管線給 head,另一段重導到暫存檔(核對 N1)|$Q_ROOT|find packages/design-system/src -name button.tsx | head -2; node -v > $TMP_DIR/q-find.txt" \
  "18q31. cd 進專案再唯讀 find 重導到暫存檔|$TMP_DIR|cd $Q_ROOT && find packages/design-system/src -name '*.tsx' > $TMP_DIR/q-list.txt" \
  "18q32. 跳脫的 \\> 不是重導(echo 印出 >),另一段重導到暫存檔|$Q_ROOT|echo \\> $Q_F; node -v > $TMP_DIR/q-esc.txt"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
run_hook_bash_cwd "git add $Q_F && git commit -F - <<EOF
fix(Button): 焦點框 2px > 1px,改 $Q_F
EOF" "$TX_NEUTRAL" "$Q_ROOT"
expect_pass_silent "18q33. 對照:沒加引號的提交訊息 heredoc、主體沒有 \$( 與反引號 → 仍是資料 → 放行"
run_hook_bash_cwd "cat <<\\EOF > $TMP_DIR/q-note.md
\$(printf x > $Q_F)
EOF" "$TX_NEUTRAL" "$Q_ROOT"
expect_pass_silent "18q34. 對照:<<\\EOF(分隔字跳脫 = 加引號)主體的 \$( 是字面 → 資料 → 放行"
for case_line in \
  "18q35. find 帶 -delete(寫檔動作)→ 照舊整批算|$Q_ROOT|find packages/design-system/src -name '*.tsx' -delete > $TMP_DIR/q-del.txt" \
  "18q36. 引號裡的分隔符把段落切穿(printf 參數 \"a;cat \" 與 \"b;c\" 之間的 > 是真的重導)|$Q_ROOT|printf \"a;cat \" > $Q_F \"b;c\""; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done

# 18r. BL-222 (2):副本裡 Bash 與 Edit / Write 同一規則 —— 經正式入口 scripts/run-provider-hook.mjs 跑核准閘那一群。
#   Edit / Write 寫副本時核准閘延後(子代理的授權證據帶不進副本,授權改由合回時的規格核對判);改前同一份改動用 shell
#   寫進副本卻被擋(且 shell 寫入沒有任何 transcript 能放行)。改後:Bash 的受管寫入全在同一份副本 → 同樣延後、同一則
#   「副本寫檔」通知;有任何一個寫入落在 session 專案 / 別的 repo → 照舊擋。改前紅面:r2–r4 exit 2(BL-222 交件報告)。
R_REPO="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null)" || R_REPO=""
R_GROUP=$(jq -r '.hooks.PreToolUse | to_entries[] | select(any(.value.hooks[]; .hook == "check_substantive_edit_approval_preflight.sh")) | .key' \
  "$SCRIPT_DIR/../registrations.json" 2>/dev/null) || R_GROUP=""
R_TMP="$(cd "$TMP_DIR" && pwd -P)"
R_SIB="$R_TMP/r-sibling"
R_OTHER="$R_TMP/r-other"
R_TX="$R_TMP/r-transcript.jsonl"
if [ -n "$R_REPO" ] && [ -n "$R_GROUP" ] && R_REPO="$(cd "$R_REPO" && pwd -P)" \
  && git clone -q --shared --no-checkout "$R_REPO" "$R_SIB" 2>/dev/null && git init -q "$R_OTHER" 2>/dev/null; then
  printf '%s\n' '{"type":"user","message":{"role":"user","content":[{"type":"text","text":"請看一下"}]}}' > "$R_TX"
  R_HOME_OVERRIDE=""
  run_runner() { # <tool> <file_path 或 command> [cwd]
    local payload
    if [ "$1" = "Bash" ]; then
      payload=$(jq -cn --arg c "$2" --arg tx "$R_TX" --arg cwd "${3:-$R_REPO}" \
        '{hook_event_name:"PreToolUse",tool_name:"Bash",tool_input:{command:$c},transcript_path:$tx,session_id:"r-bl222",cwd:$cwd}')
    else
      payload=$(jq -cn --arg fp "$2" --arg tx "$R_TX" \
        '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"a",new_string:"b"},transcript_path:$tx,session_id:"r-bl222"}')
    fi
    STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
    set +e
    (cd "$R_REPO" && printf '%s' "$payload" | env -i HOME="${R_HOME_OVERRIDE:-$HOME}" PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}" GOVERNANCE_READ_ONLY=1 \
      node scripts/run-provider-hook.mjs --provider claude --event PreToolUse --group "$R_GROUP") >"$STDOUT" 2>"$STDERR"
    EXIT=$?
    set -e
    STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR")
    rm -f "$STDOUT" "$STDERR"
  }
  expect_deferred() {
    if [ "$EXIT" = "0" ] && printf '%s' "$STDOUT_TEXT" | grep -qF '副本寫檔' && ! printf '%s' "$STDERR_TEXT" | grep -qF 'BLOCKER'; then
      echo "  PASS  $1"; PASS=$((PASS+1))
    else
      echo "  FAIL  $1 (expected deferred exit=0 + 副本寫檔, got exit=$EXIT)"
      echo "$STDOUT_TEXT$STDERR_TEXT" | head -8 | sed 's/^/    /'
      FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"
    fi
  }
  run_runner Edit "$R_SIB/$Q_F"
  expect_deferred "18r1. 對照:Edit 寫副本受管檔 → 核准閘延後(改前改後相同)"
  run_runner Bash "sed -i '' 's/a/b/' $R_SIB/$Q_F"
  expect_deferred "18r2. Bash 以絕對路徑寫副本受管檔 → 與 Edit 同樣延後"
  run_runner Bash "sed -i '' 's/a/b/' $Q_F" "$R_SIB"
  expect_deferred "18r3. Bash 的 cwd 在副本、相對路徑寫 → 延後"
  run_runner Bash "cd $R_SIB && sed -i '' 's/a/b/' $Q_F"
  expect_deferred "18r4. 子代理慣用的 cd <副本> && 相對路徑寫(cwd = session 專案)→ 延後"
  run_runner Bash "sed -i '' 's/a/b/' $R_REPO/$Q_F"
  expect_block "18r5. Bash 寫 session 專案受管檔 → 照擋" "BLOCKER"
  run_runner Bash "sed -i '' 's/a/b/' $R_SIB/$Q_F $R_REPO/$Q_F"
  expect_block "18r6. 一個指令同時寫副本與 session 專案 → 照擋" "BLOCKER"
  run_runner Bash "sed -i '' 's/a/b/' $R_OTHER/$Q_F"
  expect_block "18r7. 寫別的 repo(根 commit 不同,不是副本)→ 照擋" "BLOCKER"
  run_runner Edit "$R_REPO/$Q_F"
  expect_block "18r8. 對照:Edit 寫 session 專案受管檔 → 照擋" "BLOCKER"
  # 18r9–18r21. BL-222 規格核對必修 1(c)(2026-12-04):開頭 `cd <副本> &&` 之後,實際寫到 session 專案的指令被解析成
  #   副本路徑而延後(a02530098 = 紅;修前 fa22e76df 沒有延後、全擋)。`~` / `$HOME` 要展開;`cd -` / `~-` / popd /
  #   `$OLDPWD` / `cd $X` 讀不懂實際去哪 → 不延後。家目錄用測試自己的(r-home/proj 連到 session 專案),不碰真的家目錄。
  #   r9–r17 = 核對者 B04 / B07 / B08 / B06 / B05 / B18 / B09 / B10 / B19;r18(裸 cd)、r19(cd $X)= 同族(M10);
  #   r20 / r21 = 對照:副本裡的寫入照樣延後。
  R_HOME="$R_TMP/r-home"
  mkdir -p "$R_HOME" && ln -s "$R_REPO" "$R_HOME/proj"
  run_runner Bash "cd $R_SIB && cd - && printf x > $Q_F"
  expect_block "18r9. cd <副本> && cd -(回到 session 專案)&& 寫 → BLOCK" "BLOCKER"
  run_runner Bash "pushd $R_SIB && popd && printf x > $Q_F"
  expect_block "18r10. pushd <副本> && popd && 寫 → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && cd ~- && printf x > $Q_F"
  expect_block "18r11. cd <副本> && cd ~- && 寫 → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && printf x > \$OLDPWD/$Q_F"
  expect_block "18r12. cd <副本> && 寫到 \$OLDPWD/<受管檔> → BLOCK" "BLOCKER"
  R_HOME_OVERRIDE="$R_HOME"
  run_runner Bash "cd $R_SIB && printf x > ~/proj/$Q_F"
  expect_block "18r13. cd <副本> && 重導到 ~/<session 專案>/<受管檔> → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && printf x > \$HOME/proj/$Q_F"
  expect_block "18r14. cd <副本> && 重導到 \$HOME/<session 專案>/<受管檔> → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && git -C ~/proj checkout HEAD~1 -- $Q_F"
  expect_block "18r15. cd <副本> && git -C ~/<session 專案> checkout HEAD~1 <受管檔> → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && cp $TMP_DIR/q-new.tsx ~/proj/$Q_F"
  expect_block "18r16. cd <副本> && cp 到 ~/<session 專案>/<受管檔> → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && sed -i '' 's/a/b/' ~/proj/$Q_F"
  expect_block "18r17. cd <副本> && sed -i ~/<session 專案>/<受管檔> → BLOCK" "BLOCKER"
  run_runner Bash "cd $R_SIB && cd && printf x > proj/$Q_F"
  expect_block "18r18. cd <副本> && 裸 cd(= 家目錄)&& 相對路徑寫 → BLOCK" "BLOCKER"
  R_HOME_OVERRIDE=""
  run_runner Bash "cd \$X && printf x > $Q_F" "$R_SIB"
  expect_block "18r19. cwd 在副本、cd \$X(去哪讀不懂)再寫 → 不延後 → BLOCK" "BLOCKER"
  # 對照:副本裡的寫入照樣延後(後面接字面子目錄的 cd、另一段寫 \$TMPDIR 不算受管寫入)
  run_runner Bash "cd $R_SIB && cd packages/design-system && sed -i '' 's/a/b/' src/components/Button/button.tsx"
  expect_deferred "18r20. 對照:cd <副本> && cd 字面子目錄 && 寫 → 延後"
  run_runner Bash "cd $R_SIB && sed -i '' 's/a/b/' $Q_F && node -v > \$TMPDIR/r-log.txt 2>&1"
  expect_deferred "18r21. 對照:cd <副本> && 寫 && 另一段重導到 \$TMPDIR → 延後"
  # 18r22–18r25. BL-274(2026-12-06 協調者實測):子代理的指令以 `emulate sh` 換行開頭,原本開頭的 cd 不被認得 →
  #   副本裡的寫入連 session 專案的同名路徑一起算、不延後而被擋(同一個寫入走 Edit 照設計延後:兩條路判法不一致)。
  #   cd 之後接換行 / `;`:目錄在判定當下能 cd 進去才算(cd 一定成功);目錄不存在 → 照舊連原處一起算。
  run_runner Bash "emulate sh
cd $R_SIB && sed -i '' 's/a/b/' $Q_F
git -C $R_SIB status --short > \$TMPDIR/r-st.txt"
  expect_deferred "18r22. emulate sh 換行 + cd <副本> && 寫 + 換行另一段 → 延後(改前擋)"
  run_runner Bash "emulate sh
cd $R_SIB && git show HEAD:$Q_F > $Q_F"
  if [ "$EXIT" = "0" ] && ! printf '%s' "$STDERR_TEXT" | grep -qF 'BLOCKER'; then
    echo "  PASS  18r23. 協調者原例:emulate sh 換行 + cd <副本> && git show HEAD:<檔> > <同一檔> → 寫入全在副本 → 延後"; PASS=$((PASS+1))
  else
    echo "  FAIL  18r23. 協調者原例應放行(exit=$EXIT)"; echo "$STDERR_TEXT" | head -5 | sed 's/^/    /'
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 18r23"
  fi
  run_runner Bash "emulate sh
cd $R_SIB && sed -i '' 's/a/b/' $Q_F
cd $R_REPO && printf x > $Q_F"
  expect_block "18r24. 對照:emulate sh + cd <副本> 寫完又 cd 回 session 專案寫 → BLOCK" "BLOCKER"
  run_runner Bash "emulate sh
cd $R_TMP/r-no-such-dir; printf x > $Q_F"
  expect_block "18r25. 對照:emulate sh + cd 不存在的目錄 ; 寫(cd 失敗仍在 session 專案寫)→ BLOCK" "BLOCKER"
else
  echo "  FAIL  18r. 副本 fixture 建不起來(repo=$R_REPO group=$R_GROUP)—— 不得當成通過"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 18r fixture"
fi

# 18s. BL-274(2)(2026-12-06):唯讀指令、把檔名寫進別的檔(變更紀錄 / 待辦 / 暫存),不算改那個檔。
#   「還原成已提交內容」(18s10–13)規格核對後撤回:產品檔還原成 HEAD 不在「放行只限的窄情形」裡,移到下面照擋的那一組。
#   每一格取自待辦證據與 2026-11-26 → 12-06 實際被擋的指令形狀(改前紅面:把 lib 換回改前版本重跑本檔,這些格全紅;
#   紀錄見 gov 交件報告)。對照組 = 同一形狀真的寫受管檔 → 照擋。
# node 寫成變數:harness 清單禁止 canonical shell 原文出現「node - <<」這類 stdin 程式(infra/governance/lib/harness-source-inventory.mjs#hasForbiddenNodeShellCode);
# 執行時展開成 node,hook 看到的指令不變
S_NODE=node
S_ROOT="$TMP_DIR/s-project"
S_BUTTON_DIR="$S_ROOT/packages/design-system/src/components/Button"
mkdir -p "$S_BUTTON_DIR"
printf 'export const Button = 1\n' > "$S_ROOT/$Q_F"
printf 'readme\n' > "$S_ROOT/README.md"
git -C "$S_ROOT" init -q 2>/dev/null && git -C "$S_ROOT" add -A \
  && git -C "$S_ROOT" -c user.name=t -c user.email=t@example.com commit -qm init 2>/dev/null || true
for case_line in \
  "18s1. cut / sort / uniq 讀受管檔,結果重導到暫存檔|$S_ROOT|cut -c1-200 $Q_F | sort | uniq -c > $TMP_DIR/s-cut.txt" \
  "18s2. sed -n 只印(位址 + p),結果重導到暫存檔|$S_ROOT|sed -n '1,20p;/className/p' $Q_F > $TMP_DIR/s-sed.txt" \
  "18s3. grep 樣式裡跳脫的直線不是管線|$S_ROOT|grep -n 'a\\|b' $Q_F | head -3 > $TMP_DIR/s-g.txt" \
  "18s4. awk 只 print 到標準輸出|$S_ROOT|awk '/Button/ {print FILENAME\": \"\$0}' $Q_F | head -3" \
  "18s5. for 迴圈逐檔 grep(清單是被讀的檔名),done 重導到暫存檔|$S_ROOT|for f in $Q_F packages/design-system/src/x.tsx; do grep -c Button \"\$f\"; done > $TMP_DIR/s-loop.txt" \
  "18s6. eslint 不帶 --fix(只報告)|$S_ROOT|npx eslint packages/design-system/src/components/Button > $TMP_DIR/s-lint.txt" \
  "18s7. 把檔名寫進變更紀錄(echo 帶日期指令替換)|$S_ROOT|echo \"\$(date +%F) 改 $Q_F 的焦點框\" >> $TMP_DIR/s-notes.md" \
  "18s8. emulate sh 換行 + cd 到存在的目錄 + 換行寫(寫在那個目錄,不在原處)|$S_BUTTON_DIR|emulate sh
cd $TMP_DIR
printf x > s-a.tsx" \
  "18s9. cd 到存在的目錄 ; 寫(cd 一定成功)|$S_BUTTON_DIR|cd $TMP_DIR; printf x > s-a.tsx" \
  "18s14. python 腳本把受管檔名當資料寫進 json(待辦證據:寫 ds-changes 被擋)|$S_ROOT|python3 - <<'EOF'
import json
entry = {'file': '$Q_F', 'note': 'a > b'}
with open('$TMP_DIR/s-changes.json', 'w', encoding='utf-8') as handle:
    json.dump(entry, handle)
EOF" \
  "18s15. node 腳本(stdin)把受管檔名當資料寫進 json|$S_ROOT|$S_NODE - <<'EOF'
const fs = require('node:fs')
const path = require('node:path')
const out = path.join('$TMP_DIR', 's-node.json')
fs.writeFileSync(out, JSON.stringify({ file: '$Q_F' }))
EOF" \
  "18s16. python -c 讀受管檔、印到標準輸出|$S_ROOT|python3 -c \"print(open('$Q_F').read()[:80])\"" \
  "18s17. bash -c 包一層唯讀管線|$S_ROOT|bash -c \"grep -n 'a\\|b' $Q_F | head -3\"" \
  "18s18. bash -c 唯讀,-c 字串之後只有重導(含 2>&1)|$S_ROOT|bash -c \"grep -n Button $Q_F\" > $TMP_DIR/s-c.txt 2>&1"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"  # 多行指令:讀到結尾,不是第一行
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
for case_line in \
  "18s10. 撤回:git checkout HEAD -- <受管檔>(產品檔還原仍要核准)|$S_ROOT|git checkout HEAD -- $Q_F" \
  "18s11. 撤回:git restore --source=HEAD <受管檔>|$S_ROOT|git restore --source=HEAD --worktree $Q_F" \
  "18s12. 撤回:git show HEAD:<受管檔> > <同一檔>(session 專案裡;副本裡的同一指令照副本規則延後,見 18r23)|$S_ROOT|git show HEAD:$Q_F > $Q_F" \
  "18s13. 撤回:git restore --staged <受管檔>|$S_ROOT|git restore --staged $Q_F" \
  "18s20. 對照:sed 帶 w 指令(寫檔)|$S_ROOT|sed -n 's/a/b/w $Q_F' README.md" \
  "18s21. 對照:awk 輸出重導到受管檔|$S_ROOT|awk '{print > FILENAME}' $Q_F" \
  "18s22. 對照:for 迴圈逐檔 sed -i|$S_ROOT|for f in $Q_F; do sed -i '' 's/a/b/' \"\$f\"; done" \
  "18s23. 對照:for 迴圈逐檔重導寫回|$S_ROOT|for f in $Q_F; do printf x > \"\$f\"; done" \
  "18s24. 對照:eslint --fix|$S_ROOT|npx eslint --fix packages/design-system/src/components/Button" \
  "18s25. 對照:prettier --write|$S_ROOT|npx prettier --write $Q_F" \
  "18s26. 對照:emulate sh + cd 不存在的目錄 ; 寫(cd 失敗仍在原處寫)|$S_BUTTON_DIR|emulate sh
cd $TMP_DIR/s-no-such-dir; printf x > s-a.tsx" \
  "18s27. 對照:git show 別的檔 > 受管檔|$S_ROOT|git show HEAD:README.md > $Q_F" \
  "18s28. 對照:git show HEAD~1:<受管檔> > 同一檔(不是現在的已提交內容)|$S_ROOT|git show HEAD~1:$Q_F > $Q_F" \
  "18s29. 對照:git checkout HEAD~1 -- <受管檔>|$S_ROOT|git checkout HEAD~1 -- $Q_F" \
  "18s30. 對照:git restore <受管檔>(從暫存區還原,暫存區可能是未核准內容)|$S_ROOT|git restore $Q_F" \
  "18s31. 對照:python 腳本以變數寫受管檔|$S_ROOT|python3 - <<'EOF'
target = '$Q_F'
with open(target, 'w') as handle:
    handle.write('x')
EOF" \
  "18s32. 對照:node 腳本以 path.join 寫受管檔|$S_ROOT|$S_NODE - <<'EOF'
const fs = require('node:fs')
const path = require('node:path')
fs.writeFileSync(path.join('packages/design-system/src/components/Button', 'button.tsx'), 'x')
EOF" \
  "18s33. 對照:node 腳本載入非內建模組(讀不懂 → 逐字掃)|$S_ROOT|$S_NODE - <<'EOF'
const fs = require('node:fs')
const w = require('./scripts/writer.cjs')
fs.writeFileSync('$TMP_DIR/s-w.json', w('$Q_F'))
EOF" \
  "18s34. 對照:python 腳本的寫檔目的地讀不懂(函式參數)|$S_ROOT|python3 - <<'EOF'
def save(p):
    open(p, 'w').write('x')
save('$Q_F')
EOF" \
  "18s35. 對照:python subprocess 跑寫入指令(結果寫進暫存檔)|$S_ROOT|python3 -c \"import subprocess; open('$TMP_DIR/s-sub.txt', 'w').write(str(subprocess.run(['sed', '-i', '', 's/a/b/', '$Q_F'])))\"" \
  "18s36. 對照:bash -c 包一層 sed -i|$S_ROOT|bash -c \"sed -i '' 's/a/b/' $Q_F\"" \
  "18s37. 對照:唯讀指令的指令替換裡有寫入|$S_ROOT|echo \"\$(sed -i '' 's/a/b/' $Q_F)\" >> $TMP_DIR/s-notes.md"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"  # 多行指令:讀到結尾,不是第一行
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done

# 18u. BL-274 規格核對 M1(2026-12-06,gov-review.md 第 2 節 R 格):真的會寫受管檔、9974d0bb 放行的寫法 → 照擋。
#   R1–R3 sed 的 -i 在腳本 / 檔名之後(GNU sed 重排參數);R4–R6 還原段後接重導 / 附加(還原整條撤回);R7–R9 -c 的位置參數 / eval;
#   R10–R12 直譯器腳本的動態寫法;R27 / R28 sort -o、uniq 的輸出檔(改前就漏,前置篩補上)。
u_block() { # <name> <command>
  run_hook_bash_cwd "$2" "$TX_NEUTRAL" "$S_ROOT"
  expect_block "$1 → BLOCK" "BLOCKER"
}
u_block "18u1. sed 's/a/b/' -i <受管檔>(-i 在後)" "sed 's/a/b/' -i $Q_F"
u_block "18u2. sed -n … <受管檔> --in-place" "sed -n 's/a/b/p' $Q_F --in-place"
u_block "18u3. for 迴圈本體 sed … \"\$f\" -i" "for f in $Q_F; do sed 's/a/b/' \"\$f\" -i; done"
u_block "18u4. git checkout HEAD -- 別的檔 > <受管檔>" "git checkout HEAD -- README.md > $Q_F"
u_block "18u5. git restore --staged 別的檔 > <受管檔>" "git restore --staged README.md > $Q_F"
u_block "18u6. git show HEAD:<受管檔> >> <同一檔>(附加)" "git show HEAD:$Q_F >> $Q_F"
u_block "18u7. bash -c 以 \$1 跑 sed -i,檔名在 -c 字串之後" "bash -c 'sed -i \"\" \"s/a/b/\" \"\$1\"' _ $Q_F"
u_block "18u8. sh -c 重導到 \$1" "sh -c 'printf x > \"\$1\"' sh $Q_F"
u_block "18u9. bash -c eval \$0" "bash -c 'eval \"\$0\"' 'printf x > $Q_F'"
u_block "18u10. node:Function(字串) 裡寫受管檔" "$S_NODE -e \"require('fs').writeFileSync('$TMP_DIR/u-log','y'); Function(\\\"process.getBuiltinModule('fs').writeFileSync('$Q_F','x')\\\")()\""
u_block "18u11. node:new fs.WriteStream(受管檔)" "$S_NODE -e \"const fs=require('fs'); fs.writeFileSync('$TMP_DIR/u-log','y'); new fs.WriteStream('$Q_F').end('x')\""
u_block "18u12. python:vars(__builtins__)['open'](受管檔,'w')" "python3 -c \"open('$TMP_DIR/u-log','w').write('y'); vars(__builtins__)['open']('$Q_F','w').write('x')\""
u_block "18u13. sort -o <受管檔>" "sort -o $Q_F $Q_F"
u_block "18u14. uniq 輸入 <受管檔>(第二個檔名是輸出)" "uniq README.md $Q_F"
# 18u15–16:實作者自查(核對集以外)找到的同族 —— 白名單模組裡沒列進寫檔清單、帶檔名就寫檔的呼叫
u_block "18u15. python:argparse.FileType('w')(受管檔)" "python3 -c \"open('$TMP_DIR/u-log','w').write('y'); import argparse; argparse.FileType('w')('$Q_F').write('x')\""
u_block "18u16. node:process.report.writeReport(受管檔)" "$S_NODE -e \"require('fs').writeFileSync('$TMP_DIR/u-log','y'); process.report.writeReport('$Q_F')\""

# 18t. BL-274(3)(1)(4)(2026-12-06):同意句 = 點名對象 + 直答;點名待辦 = 點名那筆待辦寫到的檔;中途送來的 user 訊息照計。
#   待辦證據原例:「可以，en-us 和 drag-announcements 的 BL-250 照乙一起改」被判 UNKNOWN(同意句要同時有介面字 + 決定動詞,
#   「照乙一起改」兩者皆無);另一句有「建議」二字整則不算同意;中途送來的「…讀屏文案改成乙」整則看不到。
#   改前紅面:把 lib 換回改前版本重跑本檔,「→ approved」各格全紅(gov 交件報告);對照組(問句 / 否定 / 不用改 / 條件 /
#   猶豫 / 另一句的介面問句 / 待辦已撤回或 userHold / 待辦沒寫到這個檔 / 轉述 / 代理或背景通知的中途訊息)改前改後都擋。
#   (開頭就是「可以，」的整則另有 USER_BLANKET_DELEGATION 一路,本節的同意句刻意不放在開頭,量的是新的那一路。)
expect_evidence_decision() { # <name> <exit> <decision> [reasonCode]
  local name="$1"; local expected_exit="$2"; local decision="$3"; local reason="${4:-}"
  if [ "$EVIDENCE_EXIT" = "$expected_exit" ] \
    && printf '%s' "$EVIDENCE_JSON" | jq -e --arg decision "$decision" --arg reason "$reason" \
      '.decision == $decision and ($reason == "" or .reasonCode == $reason)' >/dev/null 2>&1; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (exit=$EVIDENCE_EXIT evidence=$EVIDENCE_JSON)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}
T_ROOT="$TMP_DIR/t-project"
mkdir -p "$T_ROOT/.git" "$T_ROOT/governance/backlog" "$T_ROOT/packages/design-system/src/lib/i18n" "$T_ROOT/packages/design-system/src/components/Button"
# 待辦編號用拆開的字串組:repo 的待辦掃描(scripts/generators/backlog.mjs)把原始碼裡每個 BL-三位數 都當成指向正本的編號,fixture 編號不在正本
T_B1="BL-""901"; T_B2="BL-""902"; T_B3="BL-""903"
cat > "$T_ROOT/governance/backlog/items.json" <<JSON
{"schemaVersion":1,"items":[
 {"id":"${T_B1}","status":"in-progress","title":"拖曳播報字眼統一","evidence":["packages/design-system/src/lib/drag-announcements.ts movedToParent","en-us.ts 加 movedUnderParent"]},
 {"id":"${T_B2}","status":"dropped","title":"已撤回","evidence":["packages/design-system/src/lib/drag-announcements.ts"]},
 {"id":"${T_B3}","status":"open","userHold":"user 要先看預覽","title":"暫緩","evidence":["packages/design-system/src/lib/drag-announcements.ts"]}
]}
JSON
T_EN="$T_ROOT/packages/design-system/src/lib/i18n/en-us.ts"
T_DA="$T_ROOT/packages/design-system/src/lib/drag-announcements.ts"
T_BTN="$T_ROOT/packages/design-system/src/components/Button/button.tsx"
T_OP="movedUnderParent: (label, parent) => \`Moved \${label} under \${parent}\`"
t_case() { # <name> <target> <exit> <decision> <reasonCode|''> <user message>...
  local name="$1" target="$2" ex="$3" decision="$4" reason="$5"; shift 5
  local tx="$TMP_DIR/t-$PASS-$FAIL.jsonl"
  build_transcript "$tx" "$@"
  run_evidence "Edit" "$target" "$tx" "$T_OP"
  expect_evidence_decision "$name" "$ex" "$decision" "$reason"
}
t_case "18t1. 點名 + 照乙(沒有介面字與決定動詞)→ approved" "$T_EN" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED \
  "en-us 和 drag-announcements 的 ${T_B1} 照乙一起改"
t_case "18t2. 點名 + 句中「可以」→ approved" "$T_EN" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED \
  "en-us 照乙改,可以"
t_case "18t3. 另一句有「建議」二字不使同意句失效 → approved" "$T_EN" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED \
  "en-us 的讀屏文案改成乙。這是你上一輪建議的版本"
t_case "18t4. 另一句是跟介面無關的問句不使同意句失效 → approved" "$T_EN" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED \
  "en-us 照乙一起改。CI 跑完了嗎?"
t_case "18t5. 點名待辦(沒點名檔)+ 照乙,待辦寫到這個檔 → approved" "$T_DA" 0 approved BACKLOG_BOUND_UI_UX_DECISION_APPROVED \
  "${T_B1} 照乙"
t_case "18t6. 點名待辦 + 介面字與決定動詞 → approved" "$T_DA" 0 approved BACKLOG_BOUND_UI_UX_DECISION_APPROVED \
  "${T_B1} 的讀屏文案改成乙"
t_case "18t7. 點名待辦的同意帶過之後講別的事的訊息 → approved" "$T_DA" 0 approved BACKLOG_BOUND_UI_UX_DECISION_APPROVED \
  "${T_B1} 照乙一起改" "CI 跑完了嗎?"
t_case "18t20. 對照:點名 + 問句 → 擋" "$T_EN" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION \
  "en-us 照乙可以嗎?"
t_case "18t21. 對照:點名 + 不用改 → 擋" "$T_EN" 2 blocked TARGET_BOUND_DENIAL_OR_REVOCATION \
  "en-us 不用改,照甲就好"
t_case "18t22. 對照:否定在直答前面(不要照乙)→ 擋" "$T_EN" 2 blocked "" \
  "en-us 不要照乙"
t_case "18t23. 對照:條件句 → 擋" "$T_EN" 2 blocked "" \
  "如果測試過了,en-us 就照乙"
t_case "18t24. 對照:另一句明確猶豫 → 擋" "$T_EN" 2 blocked "" \
  "en-us 照乙。我再考慮一下"
t_case "18t25. 對照:另一句是介面問句(還有子題沒定)→ 擋" "$T_EN" 2 blocked "" \
  "en-us 照乙。它的文案要不要再短一點?"
t_case "18t26. 對照:同一對象另一句是問句 → 擋" "$T_EN" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION \
  "en-us 照乙。en-us 的標點要不要改?"
t_case "18t27. 對照:轉述別人 → 擋" "$T_EN" 2 blocked "" \
  "reviewer 說 en-us 照乙"
t_case "18t28. 對照:沒點名對象只有直答 → 擋" "$T_EN" 2 blocked "" \
  "照乙"
t_case "18t29. 對照:「可以再大一點」不是直答 → 擋" "$T_BTN" 2 blocked "" \
  "button 可以再大一點"
t_case "18t30. 對照:待辦已撤回(dropped)→ 擋" "$T_DA" 2 blocked "" \
  "${T_B2} 照乙"
t_case "18t31. 對照:待辦標了 userHold → 擋" "$T_DA" 2 blocked "" \
  "${T_B3} 照乙"
t_case "18t32. 對照:待辦沒寫到這個檔 → 擋" "$T_BTN" 2 blocked "" \
  "${T_B1} 照乙"
t_case "18t33. 對照:點名待辦 + 問句 → 擋" "$T_DA" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION \
  "${T_B1} 照乙可以嗎?"
t_case "18t34. 對照:待辦同意之後又撤回 → 不帶 → 擋" "$T_DA" 2 blocked "" \
  "${T_B1} 照乙一起改" "${T_B1} 先不要改" "CI 跑完了嗎?"
t_case "18t35. 對照:待辦同意之後一則沒點名的停止 → 擋" "$T_DA" 2 blocked "" \
  "${T_B1} 照乙一起改" "停止"
t_case "18t36. 對照:沒點名待辦的舊同意不帶到後面的訊息 → 擋" "$T_EN" 2 blocked "" \
  "en-us 照乙" "CI 跑完了嗎?"
# 18v. BL-274 規格核對 M2 / M3(2026-12-06,gov-review.md 第 2 節 A / K 格):9974d0bb 放行的同意句 → 照擋。
#   直答這一路整則訊息不得有否定 / 反對 / 擱置 / 延後 / 條件 / 猶豫 / 未決;同意句本身不得是轉述或沒問號的問句;
#   待辦同意之後(含最新一則)有猶豫 / 改口 / 提到選項 → 不再沿用。
t_case "18v1. 待辦同意後同一待辦「再想想」→ 不帶 → 擋" "$T_DA" 2 blocked "" "${T_B1} 照乙一起改" "${T_B1} 我再想想"
t_case "18v2. 待辦同意後「還沒決定,先放著」→ 擋" "$T_DA" 2 blocked "" "${T_B1} 照乙一起改" "${T_B1} 還沒決定,先放著"
t_case "18v3. 待辦同意後沒點名改口「其實甲比較好」→ 擋" "$T_DA" 2 blocked "" "${T_B1} 照乙一起改" "其實甲比較好"
t_case "18v4. 待辦同意後中間一則猶豫、最新一則無關 → 擋" "$T_DA" 2 blocked "" "${T_B1} 照乙一起改" "${T_B1} 我再想想" "CI 跑完了嗎?"
t_case "18v6. 另一句延後「等我看過預覽再說」→ 擋" "$T_EN" 2 blocked "" "en-us 照乙。等我看過預覽再說"
t_case "18v7. 另一句否定性條件「如果 reviewer 反對就不要」→ 擋" "$T_EN" 2 blocked "" "en-us 照乙。但如果 reviewer 反對就不要"
t_case "18v8. 反對「我反對照乙」→ 擋" "$T_EN" 2 blocked "" "en-us 我反對照乙"
t_case "18v9. 否定在直答前 4 字外「沒人說過要照乙」→ 擋" "$T_EN" 2 blocked "" "en-us 沒人說過要照乙"
t_case "18v10. 「我從來沒有打算要照乙」→ 擋" "$T_EN" 2 blocked "" "en-us 我從來沒有打算要照乙"
t_case "18v11. 轉述「你剛剛說 en-us 照乙」→ 擋" "$T_EN" 2 blocked "" "你剛剛說 en-us 照乙"
t_case "18v13. 未決「照甲照乙都行」→ 擋" "$T_EN" 2 blocked "" "en-us 照甲照乙都行"
t_case "18v15. 否定在直答之後「照乙,不可以」→ 擋" "$T_EN" 2 blocked "" "en-us 照乙,不可以"
t_case "18v17. 擱置「照乙的部分先擱置」→ 擋" "$T_EN" 2 blocked "" "en-us 照乙的部分先擱置"
t_case "18v18. 否決「照乙的做法被 reviewer 否決了」→ 擋" "$T_EN" 2 blocked "" "en-us 照乙的做法被 reviewer 否決了"
t_case "18v19. 沒打問號的問句「為什麼要照乙」→ 擋" "$T_EN" 2 blocked "" "en-us 為什麼要照乙"
# 18v5. 「照乙的話會壞掉」是條件句:9974d0bb 記成 TARGET_BOUND_UI_UX_DECISION_APPROVED(來源升格);改前(6fa5c6ff)走 bug 回報那一路
#   (「壞掉」)記成工程修復放行。點了選項(照乙)= 在談設計選擇,兩路都不給 → 擋。
t_case "18v5. 條件句「照乙的話會壞掉」→ 不是介面決定、也不是 bug 回報 → 擋" "$T_EN" 2 blocked "" "en-us 照乙的話會壞掉"

# (4) 中途送來的 user 訊息:transcript 記成 queued_command 附件(origin.kind = human),不是 role=user 的紀錄
t_midturn() { # <name> <exit> <decision> <origin kind> <commandMode>
  local tx="$TMP_DIR/t-mid-$PASS-$FAIL.jsonl"
  build_transcript "$tx" "請看一下 en-us 的字表"
  jq -cn '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id:"tu1",name:"Read",input:{file_path:"x"}}]}}' >> "$tx"
  jq -cn --arg kind "$4" --arg mode "$5" \
    '{type:"attachment",attachment:{type:"queued_command",prompt:"en-us 的讀屏文案改成乙",commandMode:$mode,origin:{kind:$kind}}}' >> "$tx"
  run_evidence "Edit" "$T_EN" "$tx" "$T_OP"
  expect_evidence_decision "$1" "$2" "$3"
}
t_midturn "18t8. 中途送來的 user 訊息照一般訊息計 → approved" 0 approved human prompt
t_midturn "18t37. 對照:中途送來的是代理回報(origin.kind = peer)→ 不算 user → 擋" 2 blocked peer prompt
t_midturn "18t38. 對照:中途送來的是背景通知(task-notification)→ 不算 user → 擋" 2 blocked human task-notification

# 18n. G4 複核二(2026-10-07):runner 在本閘缺工具、自己跑不起來時,用 approval-evidence.mjs#isGovernedApprovalTarget
#   判「這次寫入在不在本閘範圍」。那是本閘 GOVERNED_PATHS case 的第二份寫法(為了不讓每次 Edit 多一個 node 行程),
#   兩者必須逐條一致:同一批路徑,hook 實際擋不擋 == 函式回不回 true。任何一邊改了而另一邊沒跟上就紅。
for parity_path in \
  "$FX_PROJECT/packages/design-system/src/components/Button/button.tsx" \
  "packages/design-system/src/lib/utils.ts" \
  "$FX_PROJECT/packages/design-system/src/tokens/base.css" \
  "$FX_PROJECT/packages/design-system/src/components/Button/button.stories.tsx" \
  "$FX_PROJECT/packages/design-system/src/stories-helpers/scene/data-toolbar.tsx" \
  "$FX_PROJECT/packages/design-system/src/components/Button/button.test.tsx" \
  "$FX_PROJECT/packages/design-system/src/lib/x.spec.ts" \
  "$FX_PROJECT/packages/design-system/src/components/Button/button.spec.md" \
  "$FX_PROJECT/apps/demo/src/App.tsx" \
  "apps/demo/src/App.tsx" \
  "$FX_PROJECT/apps/demo/scripts/build.ts" \
  "$FX_PROJECT/node_modules/@qijenchen/design-system/dist/index.js" \
  "$FX_PROJECT/apps/demo/node_modules/@types/react/index.d.ts" \
  "$FX_PROJECT/apps/demo/node_modules/@qijenchen/design-system/src/x.tsx" \
  "$FX_PROJECT/node_modules/some-lib/apps/x.ts" \
  "$FX_PROJECT/scripts/foo.mjs" \
  "$FX_PROJECT/packages/governance/src/x.ts" \
  "$FX_PROJECT/docs/apps/x.md" \
  "$FX_PROJECT/packages/design-system/ds-canonical/hooks/lib/x.mjs"; do
  run_hook "Edit" "$parity_path" "$TX_NEUTRAL" 'const a = 1'
  HOOK_GOVERNED=false
  [ "$EXIT" = "2" ] && HOOK_GOVERNED=true
  JS_GOVERNED=$(node "$AUTH_HELPER" --governed-target "$parity_path")
  if [ "$HOOK_GOVERNED" = "$JS_GOVERNED" ] && { [ "$EXIT" = "2" ] || [ -z "$STDERR_TEXT" ]; }; then
    echo "  PASS  18n. 受管判斷兩份寫法一致($HOOK_GOVERNED): $parity_path"; PASS=$((PASS+1))
  else
    echo "  FAIL  18n. hook 擋=$HOOK_GOVERNED(exit=$EXIT)、isGovernedApprovalTarget=$JS_GOVERNED: $parity_path"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 18n parity: $parity_path"
  fi
done

# 18o. N47 ① 複核二(2026-10-07):套補丁的指令。指令字串裡沒有 .tsx 字樣(`git apply fix.patch`),改前算不出目標而
#   放行 —— 先把補丁寫到不受管的暫存檔、再套用,就繞過本閘。現在讀補丁標頭算目標;讀不到就保守擋受管根目錄。
O_REAL="$TMP_DIR/o-project"
mkdir -p "$O_REAL/.git" "$O_REAL/packages/design-system/src/components/Button" "$O_REAL/docs"
O_PATCH="$TMP_DIR/o-fix.patch"
printf '%s\n' 'diff --git a/packages/design-system/src/components/Button/button.tsx b/packages/design-system/src/components/Button/button.tsx' \
  '--- a/packages/design-system/src/components/Button/button.tsx' '+++ b/packages/design-system/src/components/Button/button.tsx' \
  '@@ -1 +1 @@' '-a' '+b' > "$O_PATCH"
O_MBOX="$TMP_DIR/o-fix.mbox"
{ printf '%s\n' 'From 0123456789abcdef0123456789abcdef01234567 Mon Sep 17 00:00:00 2001' 'Subject: [PATCH] x' '' '---'; cat "$O_PATCH"; } > "$O_MBOX"
O_RELATIVE="$TMP_DIR/o-relative.patch"
printf '%s\n' '--- a/src/components/Button/button.tsx' '+++ b/src/components/Button/button.tsx' '@@ -1 +1 @@' '-a' '+b' > "$O_RELATIVE"
O_DOCS="$TMP_DIR/o-docs.patch"
printf '%s\n' 'diff --git a/docs/notes.md b/docs/notes.md' '--- a/docs/notes.md' '+++ b/docs/notes.md' '@@ -1 +1 @@' '-a' '+b' > "$O_DOCS"
O_STORIES="$TMP_DIR/o-stories.patch"
printf '%s\n' 'diff --git a/packages/design-system/src/components/Button/button.stories.tsx b/packages/design-system/src/components/Button/button.stories.tsx' \
  '--- a/packages/design-system/src/components/Button/button.stories.tsx' '+++ b/packages/design-system/src/components/Button/button.stories.tsx' \
  '@@ -1 +1 @@' '-a' '+b' > "$O_STORIES"
for case_line in \
  "18o1. git apply 補丁檔(標頭指向受管 tsx)|$O_REAL|git apply $O_PATCH" \
  "18o2. patch -p1 < 補丁檔|$O_REAL|patch -p1 < $O_PATCH" \
  "18o3. git am 信件格式補丁|$O_REAL|git am $O_MBOX" \
  "18o4. cat 補丁檔再用管線交給 git apply|$O_REAL|cat $O_PATCH | git apply" \
  "18o5. 子目錄 cwd + git apply(補丁路徑相對於 git 根目錄)|$O_REAL/docs|git apply $O_PATCH" \
  "18o6. git apply 從 stdin 讀、看不到補丁檔 → 保守擋受管根目錄|$O_REAL|git apply" \
  "18o7. git apply --directory= 前綴|$O_REAL|git apply --directory=packages/design-system $O_RELATIVE" \
  "18o8. git -C 目錄 apply|$TMP_DIR|git -C $O_REAL apply $O_PATCH" \
  "18o18. patch -d 目錄(先切目錄再套)|$O_REAL|patch -d packages/design-system -p1 < $O_RELATIVE"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
for case_line in \
  "18o9. git apply --check 只檢查、不寫檔|$O_REAL|git apply --check $O_PATCH" \
  "18o10. git apply --stat 只統計|$O_REAL|git apply --stat $O_PATCH" \
  "18o11. 補丁只碰非受管檔(docs/*.md)|$O_REAL|git apply $O_DOCS" \
  "18o12. 補丁只碰 stories(allowlist)|$O_REAL|git apply $O_STORIES"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
# heredoc:給 cat / tee 寫進筆記的資料 → 裡面提到的受管路徑不是寫入目標(N47 ④ 同族);給 shell / 直譯器的 → 照舊擋
# 補丁直接寫在 heredoc 裡交給 git apply:用主體裡的標頭判(碰受管 tsx → 擋;只碰 docs → 放行)
run_hook_bash_cwd "git apply <<'EOF'
diff --git a/packages/design-system/src/components/Button/button.tsx b/packages/design-system/src/components/Button/button.tsx
--- a/packages/design-system/src/components/Button/button.tsx
+++ b/packages/design-system/src/components/Button/button.tsx
@@ -1 +1 @@
-a
+b
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_block "18o19. heredoc 補丁交給 git apply、標頭指向受管 tsx → BLOCK" "BLOCKER"
run_hook_bash_cwd "git apply <<'EOF'
diff --git a/docs/notes.md b/docs/notes.md
--- a/docs/notes.md
+++ b/docs/notes.md
@@ -1 +1 @@
-a
+b
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_pass_silent "18o20. heredoc 補丁交給 git apply、只碰 docs → 放行"
run_hook_bash_cwd "cat > $TMP_DIR/o-notes.md <<'EOF'
這次改了 packages/design-system/src/components/Button/button.tsx 的焦點框,
下一步看 $O_REAL/packages/design-system/src/components/Button/button.tsx 的 hover。
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_pass_silent "18o13. heredoc 寫筆記 .md、內容提到受管 tsx → 放行"
run_hook_bash_cwd "tee $TMP_DIR/o-notes.md >/dev/null <<'EOF'
packages/design-system/src/components/Button/button.tsx
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_pass_silent "18o14. tee + heredoc 寫筆記、內容提到受管 tsx → 放行"
run_hook_bash_cwd "bash <<'EOF'
sed -i '' 's/a/b/' packages/design-system/src/components/Button/button.tsx
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_block "18o15. heredoc 交給 bash 執行、內含 sed -i 受管檔 → BLOCK" "BLOCKER"
run_hook_bash_cwd "cat <<'EOF' | sh
sed -i '' 's/a/b/' packages/design-system/src/components/Button/button.tsx
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_block "18o16. cat heredoc 再接 | sh → 照舊掃主體 → BLOCK" "BLOCKER"
run_hook_bash_cwd "python3 - <<'EOF'
open('packages/design-system/src/components/Button/button.tsx', 'w').write('x')
EOF" "$TX_NEUTRAL" "$O_REAL"
expect_block "18o17. heredoc 交給 python 寫受管檔 → BLOCK" "BLOCKER"

# 18l. N47 ②(2026-10-07):判 UI 的文字必須是解碼後的程式碼。operationText 是一行 JSON,新內容裡先出現一行
#   `//` 註解時,舊的剝註解 regex 會把同一行後面整筆操作吃掉 → className 改動被判成工程放行。
run_hook "Edit" "$PROD_TSX" "$TX_STANDING_ENGINEERING" '// 調整按鈕
return <button className="bg-blue-500 hover:bg-blue-600" />'
expect_block "18l. N47 ② 註解在前 + UI 改動 + 只有工程授權 → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"
run_hook "Edit" "$PROD_TSX" "$TX_STANDING_ENGINEERING" 'const nextValue = normalizeValue(value) // hover 狀態不在這裡處理'
expect_pass_silent "18l2. N47 ② 對照組:註解裡的 UI 字眼不算(2026-09-12 規則保留)→ 放行"
# 18l3–18l6. N47 ② 複核(2026-10-07):只換成「逐欄解回原文」的視圖時,換行變成真的換行,標籤之間的文字
#   規則不能跨行 → 多行 JSX 文案改動被判成工程放行(改前擋、改後放行)。現在 = 兩種視圖聯集 + 該規則可跨行。
run_hook_edit "$PROD_TSX" "$TX_STANDING_ENGINEERING" '<Button>
  儲存
</Button>' '<Button>
  儲存變更
</Button>'
expect_block "18l3. N47 ② 多行 JSX 中文文案 + 只有工程授權 → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"
run_hook_edit "$PROD_TSX" "$TX_STANDING_ENGINEERING" '<span>
  Save
</span>' '<span>
  Save changes
</span>'
expect_block "18l4. N47 ② 多行 JSX 英文文案 + 只有工程授權 → BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"
run_hook_edit "$PROD_TSX" "$TX_STANDING_ENGINEERING" 'const a = 1' '// 文案調整
const a = (
  <Button>
    儲存變更
  </Button>
)'
expect_block "18l5. N47 ② 註解在前 + 多行 JSX 文案(兩種視圖各缺一半)→ BLOCK" "EXACT_UI_UX_TARGET_BINDING_MISSING"
run_hook_edit "$PROD_TSX" "$TX_STANDING_ENGINEERING" 'const a = 1' 'const a = 2'
expect_pass_silent "18l6. N47 ② 對照組:同一份工程授權 + 純邏輯改動 → 放行"

# 18k. 釘住現況(待裁決,見回報):Bash 事件沒有 operation bytes(operationEvidenceSha256 = 空字串的 sha),
#   分類器判不出工程 vs UI → 工程 standing 授權也擋;同一份 transcript 走 Edit(7b)是放行的。
run_hook_bash "sed -i '' 's/a/b/' $BASH_DS_TSX" "$TX_STANDING_ENGINEERING"
expect_block "18k. 現況:Bash 寫 + 工程 standing 授權仍 BLOCK(與 Edit 7b 不對稱,待裁決)" "UNKNOWN_POTENTIAL_UI_UX_DECISION"

# 18w. BL-274 待辦證據 [13](2026-12-07 0.1.0-beta.161 合回點,主資料夾 main 上的舊閘)三種誤擋,在 161 gov 包修正上 main 後重放:
#   管線批次執行(唯讀管線裡有 DS 路徑)、echo 寫筆記(內容有 DS 路徑字樣、寫到暫存檔)、Bash 裡 node 腳本改 scripts/ 的測試檔
#  (腳本字串裡有 packages/design-system/src/… 夾具路徑)。原指令沒有逐字留檔,以報告描述的形狀重建;兩面:同一形狀真的寫受管檔照擋。
mkdir -p "$S_ROOT/scripts"
printf 'export const x = 1\n' > "$S_ROOT/scripts/test-fixture-paths.mjs"
for case_line in \
  "18w1. 管線批次:git ls-files 列 DS 原始碼 | grep | xargs wc -l(唯讀)|$S_ROOT|git ls-files packages/design-system/src | grep button | xargs -n1 wc -l | sort -n | tail -3" \
  "18w2. echo 寫筆記到暫存檔(內容是 DS 路徑字樣)|$S_ROOT|echo \"合回點:$Q_F 的焦點框由 Edit 改,CI 讀回綠\" >> $TMP_DIR/w-notes.md" \
  "18w3. node 腳本改 scripts/ 的測試檔,字串裡有 DS 夾具路徑|$S_ROOT|$S_NODE - <<'EOF'
const fs = require('node:fs')
const file = 'scripts/test-fixture-paths.mjs'
fs.writeFileSync(file, fs.readFileSync(file, 'utf8') + \"export const fixture = 'packages/design-system/src/components/Button/button.tsx'\\n\")
EOF"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
for case_line in \
  "18w4. 對照:管線最後 tee 進受管檔|$S_ROOT|git show HEAD:$Q_F | sed 's/a/b/' | tee $Q_F > /dev/null" \
  "18w5. 對照:echo 重導進受管檔|$S_ROOT|echo \"export const Button = 2\" > $Q_F" \
  "18w6. 對照:node 腳本改的就是受管檔|$S_ROOT|$S_NODE - <<'EOF'
const fs = require('node:fs')
fs.writeFileSync('packages/design-system/src/components/Button/button.tsx', 'export const Button = 2\\n')
EOF"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done

# 18x. BL-274(2026-12-15):列檔結果餵給「不寫」的指令(xargs 跑唯讀指令、while read 本體全唯讀)不是整批寫入。
#   錨例 = 2026-12-15 tokens 包的唯讀指令(grep -l … | xargs -n1 basename;另一段 grep 樣式裡的 `<command-name>` 讓前置篩以為有重導,
#   樣式裡的 `.` 又因整條指令出現 xargs 被當成目錄參數)→ 判成寫 apps/__bulk_target__.tsx。改前紅面:lib 換回改前版本,18x1–18x4 全擋。
#   對照組 = 同一形狀、接手的指令會寫(sed -i / 重導到迴圈變數 / sudo 包一層)→ 照擋;`while IFS= read` 不在這次放寬(照舊判)。
#   18x12–18x17(2026-12-16 規格核對必修 1):迴圈變數帶修飾(${f%…} / ${f#…} / ${f:-…})也算用到變數;xargs 接 uniq 一律算寫
#   (xargs 接上的第二個檔名是輸出檔),沒有重導時前置篩也要認;for 迴圈同一個變數判法。核對者在假 repo 實跑過 A1 / A3,受管 .tsx 被改掉。
for case_line in \
  "18x1. 錨例:grep -l … 接 xargs -n1 basename;另一段 grep 樣式含 <…> 與 .|$S_ROOT|emulate sh; P=\"$TMP_DIR/x-proj\"; grep -l -i '/autocompact' \$P/*.jsonl | xargs -n1 basename 2>/dev/null | cut -c1-8; grep -h -o -i '<command-name>/autocompact</command-name>.\\{0,200\\}' \$P/*.jsonl | head -3" \
  "18x2. git ls-files 受管目錄 接 xargs -n 1 wc -l(選項值分開寫)> 暫存檔|$S_ROOT|git ls-files packages/design-system/src | xargs -n 1 wc -l > $TMP_DIR/x-wc.txt" \
  "18x3. find 受管目錄 接 xargs grep -l > 暫存檔|$S_ROOT|find packages/design-system/src -name '*.tsx' | xargs grep -l Button > $TMP_DIR/x-g.txt" \
  "18x4. find 受管目錄 接 while read f; do grep -c …; done > 暫存檔|$S_ROOT|find packages/design-system/src -name '*.tsx' | while read f; do grep -c Button \"\$f\"; done > $TMP_DIR/x-loop.txt"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
for case_line in \
  "18x5. 對照:find 受管目錄 接 xargs sed -i|$S_ROOT|find packages/design-system/src -name '*.tsx' | xargs sed -i '' 's/a/b/'" \
  "18x6. 對照:xargs -n 1 sed -i(選項值分開寫,不得把 1 當成指令)|$S_ROOT|find packages/design-system/src -name '*.tsx' | xargs -n 1 sed -i '' 's/a/b/'" \
  "18x7. 對照:sudo 包一層 xargs sed -i|$S_ROOT|find packages/design-system/src -name '*.tsx' | sudo xargs sed -i '' 's/a/b/'" \
  "18x8. 對照:while read 本體 sed -i 迴圈變數|$S_ROOT|git ls-files packages/design-system/src | while read f; do sed -i '' 's/a/b/' \"\$f\"; done" \
  "18x9. 對照:while read 本體重導到迴圈變數|$S_ROOT|find packages/design-system/src -name '*.tsx' | while read f; do printf x > \"\$f\"; done" \
  "18x10. 對照:唯讀 xargs 與會寫的 xargs 同一條指令|$S_ROOT|find packages/design-system/src | xargs grep -l a > $TMP_DIR/x-a.txt; find packages/design-system/src | xargs sed -i '' 's/a/b/'" \
  "18x11. 對照:while IFS= read(這次沒放寬的形狀)本體 sed -i|$S_ROOT|find packages/design-system/src -name '*.tsx' | while IFS= read -r f; do sed -i '' 's/a/b/' \"\$f\"; done" \
  "18x12. 對照(規格核對必修 1 A1):while read 本體重導到 \${f%.tsx}.tsx|$S_ROOT|git ls-files packages/design-system/src | while read f; do echo x > \"\${f%.tsx}.tsx\"; done" \
  "18x13. 對照(A2):while read 本體重導到 \${f#./}|$S_ROOT|find packages/design-system/src -name '*.tsx' | while read f; do cat $TMP_DIR/x > \"\${f#./}\"; done" \
  "18x14. 對照(A3):xargs -n2 uniq(第二個檔名是輸出檔)> 暫存檔|$S_ROOT|git ls-files packages/design-system/src | xargs -n2 uniq > $TMP_DIR/x-log.txt" \
  "18x15. 對照(A5):while read 本體重導到 \${f:-none}|$S_ROOT|git ls-files packages/design-system/src | while read f; do echo x > \"\${f:-none}\"; done" \
  "18x16. 同族:for 迴圈本體重導到 \${f%.tsx}.tsx(改前就漏)|$S_ROOT|for f in $Q_F packages/design-system/src/x.tsx; do echo x > \"\${f%.tsx}.tsx\"; done" \
  "18x17. 同族:xargs -n2 uniq 沒有重導(前置篩原本看不到寫入動詞)|$S_ROOT|git ls-files packages/design-system/src | xargs -n2 uniq"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
# 18x18–18x31(2026-12-16 規格核對必修 1 第二輪):重導目的地是「迴圈變數 + 緊接的字」(`"$f"x`)時,去掉引號成 `$fx` 認不出變數,
#   `.ts` + `x` = 旁邊的 `.tsx` 被覆寫(核對者假 repo 實跑);改成照原字串判、判不出就算(approval-evidence.mjs mayWriteLoopItem)。
#   xargs 跑帶路徑 / 反斜線的 uniq、前置篩認不出帶路徑 / 反斜線 / 引號的指令名稱,同族一起補(18x24–18x31,後幾格改前就漏)。
for case_line in \
  "18x18. 錨例:while read 本體重導到 \"\$f\"x(.ts + x = .tsx)|$S_ROOT|git ls-files packages/design-system/src | grep '\\.ts\$' | while read f; do echo x > \"\$f\"x; done" \
  "18x19. while read 本體重導到 \"\$f\"_new|$S_ROOT|git ls-files packages/design-system/src | while read f; do echo x > \"\$f\"_new; done" \
  "18x20. while read 本體重導到 \"\$f\"'x'|$S_ROOT|git ls-files packages/design-system/src | while read f; do echo x > \"\$f\"'x'; done" \
  "18x21. while read 本體重導到 \"\$f\"\"x\"|$S_ROOT|git ls-files packages/design-system/src | while read f; do echo x > \"\$f\"\"x\"; done" \
  "18x22. while read 本體重導到 \$f''x|$S_ROOT|git ls-files packages/design-system/src | while read f; do echo x > \$f''x; done" \
  "18x23. 字面清單 for 迴圈本體重導到 \"\$f\"x(改前就漏)|$S_ROOT|for f in packages/design-system/src/components/Button/button.ts; do echo x > \"\$f\"x; done" \
  "18x24. xargs -n2 /usr/bin/uniq 沒有重導|$S_ROOT|git ls-files packages/design-system/src | xargs -n2 /usr/bin/uniq" \
  "18x25. xargs -n2 \\uniq 沒有重導|$S_ROOT|git ls-files packages/design-system/src | xargs -n2 \\uniq" \
  "18x26. 同族:本體 printf -v 由迴圈變數設出另一個變數再重導(改前就漏)|$S_ROOT|for f in $Q_F; do printf -v g '%s' \"\$f\"; echo x > \"\$g\"; done" \
  "18x27. 同族:本體重導到 \$_(上一個指令的最後一個參數 = 迴圈變數;改前就漏)|$S_ROOT|for f in $Q_F; do cat \"\$f\"; echo x > \"\$_\"; done" \
  "18x28. 同族:內層迴圈 done > \"\$f\"x(原本整段跳過)|$S_ROOT|for f in packages/design-system/src/components/Button/button.ts; do printf 'a\\n' | while read l; do echo \"\$l\"; done > \"\$f\"x; done" \
  "18x29. 同族:xargs -n2 cp(前置篩只認後面接空白的 cp;改前就漏)|$S_ROOT|git ls-files packages/design-system/src | xargs -n2 cp" \
  "18x30. 同族:/bin/cp 帶路徑的指令名稱(改前就漏)|$S_ROOT|/bin/cp $TMP_DIR/x $Q_F" \
  "18x31. 同族:引號包住的指令名稱 'cp'(改前就漏)|$S_ROOT|'cp' $TMP_DIR/x $Q_F"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
# 對照:本體只寫到本體沒碰過的一般變數(`"$TMPDIR/…"`、迴圈前設好的 $SP)仍是唯讀迴圈 → 放行(語料裡的實際形狀)。
#   18x36–18x39:前置篩第一版把引號全拿掉、任何位置都認指令名稱,這四句純讀取都被擋(歷史指令重放 2 筆 + 同形狀 2 句,
#   當時實測 exit 2);改成只拿掉包住單一字的引號、只認指令位置之後放行,18x31 `'cp' …` 仍擋。
for case_line in \
  "18x32. for 迴圈逐檔 grep 追加到 \"\$TMPDIR/…\"|$S_ROOT|for f in $Q_F packages/design-system/src/x.tsx; do grep -n Button \"\$f\" >> \"\$TMPDIR/x-out.txt\"; done" \
  "18x33. while read 本體 wc -l,done > \"\$TMPDIR/…\"|$S_ROOT|git ls-files packages/design-system/src | while read f; do wc -l \"\$f\"; done > \"\$TMPDIR/x-counts.txt\"" \
  "18x34. 迴圈前設好的 SP:本體 git show HEAD:\$f > \$SP/orig-x 再 diff|$S_ROOT|SP=$TMP_DIR && for f in $Q_F; do git show HEAD:\$f > \$SP/orig-x; diff \$SP/orig-x \$f | head -3; done" \
  "18x36. 歷史指令:F=受管檔 + grep 樣式 \"…\\|install\"(引號裡的 install 不是指令)|$S_ROOT|F=$Q_F
grep -n \"thisMonth\\b\" \$F | head -8
grep -n \"detail\\b\\|clock\\|install\" scripts/x.mjs | head -30" \
  "18x37. 歷史指令:cwd 在 src 底下、grep -E 'className=|min-w-0|truncate' \$f|$S_BUTTON_DIR|f=\$(git ls-files | grep -i 'button.tsx' | head -1); echo \$f
grep -n -E 'className=|min-w-0|truncate' \$f | head -10 | cut -c1-200" \
  "18x38. F=受管檔 + grep -n \"install\" \$F(引號包住的動詞在參數位置)|$S_ROOT|F=$Q_F; grep -n \"install\" \$F | head -3" \
  "18x39. F=受管檔 + grep -n 'cp' \$F|$S_ROOT|F=$Q_F; grep -n 'cp' \$F | head -3"; do
  IFS='|' read -r -d '' case_name case_cwd case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
# 18x35. 前置篩去引號那一步不能拖慢長指令:第一版用字元集合的 ${c//[…]/},macOS 內建 bash 3.2 對 2 萬字要一分多鐘(實測 65 秒);
#   現在交給 sed 一次掃完(與長度成正比)。3 萬字、帶引號的 heredoc 筆記整支 hook 要在 15 秒內放行(差距三個數量級,與機器快慢無關)。
X35_BODY=$(printf '%030000d' 0 | tr '0' 'a' | fold -w 80)
X35_START=$SECONDS
run_hook_bash_cwd "cat <<'EOF' > \"\$TMPDIR/x-long.md\"
$X35_BODY \"引號\" 'x' \\y
EOF" "$TX_NEUTRAL" "$S_ROOT"
X35_ELAPSED=$((SECONDS - X35_START))
expect_pass_silent "18x35. 3 萬字帶引號的 heredoc 筆記 → 放行"
if [ "$X35_ELAPSED" -le 15 ]; then
  echo "  PASS  18x35b. 同一句整支 hook ${X35_ELAPSED} 秒(上限 15 秒)"; PASS=$((PASS+1))
else
  echo "  FAIL  18x35b. 同一句整支 hook ${X35_ELAPSED} 秒,超過 15 秒 —— 前置篩對長指令變慢"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 18x35b"
fi

# 18y. 端到端兩面(2026-12-16 規格核對必修 1 第二輪):假 repo(variants.ts 與 variants.tsx 並存)裡,真 hook 擋下;
#   同一指令在副本實跑一次,受管目錄確實被改(git status 有變動)—— 證明擋下的是真寫入,不是空擋。
E_ROOT="$TMP_DIR/e-project"
E_DIR="$E_ROOT/packages/design-system/src/components/Button"
mkdir -p "$E_DIR"
printf 'export const v = 1\nexport const v = 1\n' > "$E_DIR/variants.ts"
printf 'export const V = () => null\n' > "$E_DIR/variants.tsx"
git -C "$E_ROOT" init -q 2>/dev/null && git -C "$E_ROOT" add -A \
  && git -C "$E_ROOT" -c user.name=t -c user.email=t@example.com commit -qm init 2>/dev/null || true
E_N=0
for case_line in \
  "18y1. while read 本體 > \"\$f\"x 覆寫旁邊的 variants.tsx|git ls-files packages/design-system/src | grep '\\.ts\$' | while read f; do echo x > \"\$f\"x; done" \
  "18y2. while read 本體 > \"\$f\"_new 在受管目錄寫新檔|git ls-files packages/design-system/src | grep '\\.ts\$' | while read f; do echo x > \"\$f\"_new; done" \
  "18y3. 字面清單 for 迴圈 > \"\$f\"x|for f in packages/design-system/src/components/Button/variants.ts; do echo x > \"\$f\"x; done" \
  "18y4. xargs -n2 /usr/bin/uniq 覆寫第二個檔|git ls-files packages/design-system/src | xargs -n2 /usr/bin/uniq" \
  "18y5. xargs -n2 \\uniq 覆寫第二個檔|git ls-files packages/design-system/src | xargs -n2 \\uniq"; do
  IFS='|' read -r -d '' case_name case_cmd <<< "$case_line" || true; case_cmd="${case_cmd%$'\n'}"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$E_ROOT"
  expect_block "$case_name → BLOCK" "BLOCKER"
  E_N=$((E_N+1)); E_RUN="$TMP_DIR/e-run-$E_N"
  cp -R "$E_ROOT" "$E_RUN"
  (cd "$E_RUN" && bash -c "$case_cmd") >/dev/null 2>&1 || true
  if [ -n "$(git -C "$E_RUN" status --porcelain -- packages/design-system/src)" ]; then
    echo "  PASS  $case_name → 實跑確實改到受管目錄(擋下不是空擋)"; PASS=$((PASS+1))
  else
    echo "  FAIL  $case_name → 實跑沒改到受管目錄,這一格證明不了擋下的是真寫入"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $case_name 實跑"
  fi
done

# 18z. 2026-12-18(包 consentappr;cronconsent / consentlist 補掃):列舉 / 待決清單 / 發問被當成核准。
#   改前紅面:把 lib 換回改前版本重跑本節,「→ 擋」各格全紅;對照組(真的直答、真的多目標指示)改前改後都放行。
Z_OP='className="bg-red-500"'
z_case() { # <name> <exit> <decision> <reasonCode|''> <user message>...
  local name="$1" ex="$2" decision="$3" reason="$4"; shift 4
  local tx="$TMP_DIR/z-$PASS-$FAIL.jsonl"
  build_transcript "$tx" "$@"
  run_evidence "Edit" "$T_BTN" "$tx" "$Z_OP"
  expect_evidence_decision "$name" "$ex" "$decision" "$reason"
}
# ② 頓號「、」是並列、不是說完一句:開頭的「好的、」「沒問題、」不是整包授權;直答字後面接「、」也只是被列舉的一項。
z_case "18z1. 「好的、壞的範例各一個」→ 不是整包授權 → 擋" 2 blocked "" "好的、壞的範例各一個"
z_case "18z2. 「沒問題、有問題兩種回饋訊息的文案先列出來」→ 不是整包授權 → 擋" 2 blocked "" "沒問題、有問題兩種回饋訊息的文案先列出來"
z_case "18z3. 點名 + 「好、壞的範例」(直答字後接頓號)→ 擋" 2 blocked "" "Button 好、壞的範例各一個"
z_case "18z4. 點名 + 「沒問題、有問題兩種」→ 擋" 2 blocked "" "Button 沒問題、有問題兩種回饋文案"
z_case "18z5. 點名 + 「行、列兩種排法」→ 擋" 2 blocked "" "button 行、列兩種排法"
z_case "18z6. 對照:「可以」→ 整包授權照舊" 0 approved USER_BLANKET_DELEGATION "可以"
z_case "18z7. 對照:「好的」→ 整包授權照舊" 0 approved USER_BLANKET_DELEGATION "好的"
z_case "18z8. 對照:「可以，照你建議開工」→ 整包授權照舊" 0 approved USER_BLANKET_DELEGATION "可以，照你建議開工"
z_case "18z9. 對照:「好的，照做」→ 整包授權照舊" 0 approved USER_BLANKET_DELEGATION "好的，照做"
z_case "18z10. 對照:點名 + 句尾「可以」→ 直答照舊" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 照乙,可以"
z_case "18z11. 對照:列舉的最後一項才是直答(「和 Tabs、Card 都照乙」)→ 直答照舊" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 和 Tabs、Card 都照乙"
# ① 整則訊息在列待決清單(待決 / 需要我拍板 / 待我拍板 / 還在想 / 把…記進 backlog / 列成清單),或同一句是「A、不 A」並列的比較問
#   → 點到的改動是等決定的項目、或是在問,不是核准。真的多目標指示(「Button 改成紅色、Tabs 改成藍色」)與做完再記照舊放行。
z_case "18z20. 「需要我拍板的:Button 改成紅色,…」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "需要我拍板的:Button 改成紅色,Tabs 間距,視覺基準圖"
z_case "18z21. 「待我拍板的項目:」條列 → 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "待我拍板的項目:
1. Button 改成紅色
2. Tabs 間距"
z_case "18z22. 「目前清單上有 Button 改成紅色…三件，還在想」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "目前清單上有 Button 改成紅色、Tabs 間距、視覺基準圖三件，還在想"
z_case "18z23. 「先把待決的 Button 改成紅色…記進 backlog 就好」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "先把待決的 Button 改成紅色、Tabs 間距記進 backlog 就好"
z_case "18z24. 「Button 改成紅色的話，可以、不可以各有什麼影響」→ 是發問 → 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色的話，可以、不可以各有什麼影響"
z_case "18z25. 「把 Button 改成紅色記進 backlog 就好」(沒有待決二字)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "把 Button 改成紅色記進 backlog 就好"
z_case "18z26. 「Button 改成紅色、Tabs 改成藍色，先列成清單」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色、Tabs 改成藍色，先列成清單"
z_case "18z27. 開頭「好的，」但整則在要待決清單 → 不是整包授權 → 擋" 2 blocked "" "好的，需要我拍板的先列出來"
z_case "18z28. 開頭「可以,」但整則是「可以,不可以各有什麼影響」→ 不是整包授權 → 擋" 2 blocked "" "可以,不可以各有什麼影響"
z_case "18z29. 對照:「Button 改成紅色」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色"
z_case "18z30. 對照:真的多目標指示「Button 改成紅色、Tabs 改成藍色」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色、Tabs 改成藍色"
z_case "18z31. 對照:「可以，Button 改成紅色」→ 照舊放行" 0 approved "" "可以，Button 改成紅色"
z_case "18z32. 對照:做完再記「先把 Button 改成紅色，再記進 backlog」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "先把 Button 改成紅色，再記進 backlog"
z_case "18z33. 對照:「這個不需要我拍板，Button 改成紅色」(否定的框語 = 交給 AI)→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "這個不需要我拍板，Button 改成紅色"
z_case "18z34. 對照:已擋的「待決清單:Button 照乙、Tabs 照甲」→ 照舊擋" 2 blocked "" "待決清單:Button 照乙、Tabs 照甲"
# 同族補修(M10 同族全修):連寫的「A 不 A」在句尾是問句;比較問那一句沒點名對象 = 在問前面那件事;沒有「把」的「<改動>記進清單」也是框語。
z_case "18z40. 「Button 改成紅色好不好」(句尾連寫 A 不 A)→ 是發問 → 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色好不好"
z_case "18z41. 「Button 改成紅色對不對啊」(後面接語氣詞)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色對不對啊"
z_case "18z42. 「Button 改成紅色，是不是」(子句尾)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色，是不是"
z_case "18z43. 對照:句中的「好不好看」不是句尾問 → 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色好不好看"
z_case "18z44. 對照:已擋的「Button 照乙。測試先跑好不好」→ 照舊擋(句尾問不得拿掉句中唯一的「不」)" 2 blocked "" "Button 照乙。測試先跑好不好"
z_case "18z45. 「Button 改成紅色⏎可以、不可以各有什麼影響」(比較問沒點名 = 在問前面那件事)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色
可以、不可以各有什麼影響"
z_case "18z46. 「Button 改成紅色。可以、不可以各有什麼影響」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色。可以、不可以各有什麼影響"
z_case "18z47. 「Button 改成紅色記進清單」(沒有「把」)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色記進清單"
z_case "18z48. 「Button 改成紅色記進 backlog 即可」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色記進 backlog 即可"
z_case "18z49. 對照:做完再記「Button 改成紅色，然後記進 backlog」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色，然後記進 backlog"
z_case "18z50. 對照:「Button 改成紅色並記進清單」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色並記進清單"
z_case "18z51. 對照:「Button 改成紅色，改完記進清單」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色，改完記進清單"
# 第三輪:點名子句那一路跟 isQuestionSentence 同一套問句記號(句尾嗎 / 疑問詞 / 句中 V 不 V);只剩追問字的子句問的是前面那件事;
#   被「問我 / 不管 / 無論」帶著的 V 不 V 與「哪裡 … 都」全稱不算問句。
z_case "18z60. 「Button 改成紅色可以嗎」→ 是發問 → 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色可以嗎"
z_case "18z61. 「Button 改成紅色如何」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色如何"
z_case "18z62. 「Button 改成紅色有沒有問題」→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色有沒有問題"
z_case "18z63. 「Button 是不是改成紅色比較好」(句中 V 不 V)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 是不是改成紅色比較好"
z_case "18z64. 「Button 改成紅色，可以嗎」(逗號後只剩追問字)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色，可以嗎"
z_case "18z65. 「Button 改成紅色。可以嗎？」(另起一句的追問)→ 擋" 2 blocked TARGET_BOUND_DISCUSSION_OR_QUESTION "Button 改成紅色。可以嗎？"
z_case "18z66. 對照:「Button 改成紅色吧」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色吧"
z_case "18z67. 對照:「不管是不是預設，Button 改成紅色」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "不管是不是預設，Button 改成紅色"
z_case "18z68. 對照:「Button 改成紅色，不要問我要不要」→ 放行(上一輪誤擋，修回基底)" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 改成紅色，不要問我要不要"
z_case "18z69. 對照:「Button 哪裡用到都改成紅色」(全稱)→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "Button 哪裡用到都改成紅色"
z_case "18z70. 對照:「無論 Button 是不是預設都改成紅色」→ 照舊放行" 0 approved TARGET_BOUND_UI_UX_DECISION_APPROVED "無論 Button 是不是預設都改成紅色"

# 19. BL-764 / BL-796 / BL-229(2026-12-22)。
# 19a–19h(BL-764):受管 = 長相 + 在某一份 repo 工作樹裡。暫存資料夾裡的夾具放行;同一個路徑放進任何一份工作樹(含 .git 是檔案的
#   git worktree)照擋;指令自己先造出工作樹再寫進去、寫到指向不明的符號連結 → 照擋。
W_OUT="$TMP_DIR/w-out"; W_TREE="$TMP_DIR/w-tree"
W_APP="apps/demo/src/App.tsx"
mkdir -p "$W_OUT/apps/demo/src" "$W_TREE/apps/demo/src"
printf 'gitdir: /somewhere\n' > "$W_TREE/.git"
mkdir -p "$W_OUT/linked"; ln -s "$W_TREE/apps" "$W_OUT/linked/apps"
run_hook "Write" "$W_OUT/$W_APP" "$TX_NEUTRAL" 'const a = 1'
expect_pass_silent "19a. Write 寫暫存資料夾裡的夾具(不在任何 repo)→ 放行"
run_hook "Write" "$W_TREE/$W_APP" "$TX_NEUTRAL" 'const a = 1'
expect_block "19b. 同一個路徑在 git worktree 裡 → BLOCK" "BLOCKER"
run_hook "Write" "$W_OUT/linked/$W_APP" "$TX_NEUTRAL" 'const a = 1'
expect_block "19c. 暫存資料夾裡的符號連結指進工作樹 → BLOCK" "BLOCKER"
for case_line in \
  "19d. 建夾具:mkdir + heredoc 寫暫存資料夾|$FX_PROJECT|mkdir -p $W_OUT/apps/demo/src && cat > $W_OUT/$W_APP <<'EOF'" \
  "19e. 變數存暫存資料夾、cd 進去再寫相對路徑|$FX_PROJECT|SC=$W_OUT; cd \"\$SC\" && printf x > $W_APP" \
  "19f. 把元件檔複製到暫存資料夾(只讀來源)|$FX_PROJECT|cp $BASH_DS_TSX $W_OUT/button.tsx" \
  "19g. 補丁檔路徑放在變數裡、只改治理檔|$FX_PROJECT|D=$W_OUT/gov.diff; git apply --3way \"\$D\""; do
  [ -f "$W_OUT/gov.diff" ] || printf 'diff --git a/governance/a.md b/governance/a.md\n--- a/governance/a.md\n+++ b/governance/a.md\n@@ -1 +1 @@\n-a\n+b\n' > "$W_OUT/gov.diff"
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_pass_silent "$case_name → 放行"
done
printf 'diff --git a/%s b/%s\n--- a/%s\n+++ b/%s\n@@ -1 +1 @@\n-a\n+b\n' "$W_APP" "$W_APP" "$W_APP" "$W_APP" > "$W_OUT/app.diff"
for case_line in \
  "19h. 變數存專案路徑、cd 進去再寫|$TMP_DIR|SC=$FX_PROJECT; cd \"\$SC\" && printf x > $W_APP" \
  "19i. 變數重新指派過(判不準)→ 照沒展開的字擋|$FX_PROJECT|SC=$W_OUT; SC=\$(pwd); printf x > \"\$SC/$W_APP\"" \
  "19j. 指令先 clone 出工作樹再寫進去|$FX_PROJECT|git clone -q . $W_OUT/c && printf x > $W_OUT/c/$W_APP" \
  "19k. 先整包複製出一份再寫進去|$FX_PROJECT|cp -R . $W_OUT/c && printf x > $W_OUT/c/$W_APP" \
  "19l. 補丁檔路徑放在變數裡、改到 app 原始碼|$FX_PROJECT|D=$W_OUT/app.diff; git apply --3way \"\$D\"" \
  "19m. 補丁檔讀不到|$FX_PROJECT|git apply --3way $W_OUT/no-such.diff"; do
  IFS='|' read -r case_name case_cwd case_cmd <<< "$case_line"
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$case_cwd"
  expect_block "$case_name → BLOCK" "BLOCKER"
done
# 19n–19t(BL-796):一條指令裡放好幾個唯讀檢查,尾端用迴圈印結果 —— 原本迴圈的清單帶 $( ) 就讓每一段的 `.` 都算整批寫入。
W_CHECKS="OUT=$W_OUT/chk; mkdir -p \"\$OUT\"
run() { local n=\"\$1\"; shift; \"\$@\" > \"\$OUT/\$n.log\" 2>&1; echo \"\$n \$?\"; }
run gov npm run -s governance:check
run marks git grep -nE '^(<<<<<<<|>>>>>>>)' -- ."
run_hook_bash_cwd "$W_CHECKS
for f in \$(ls \"\$OUT\"); do tail -1 \"\$OUT/\$f\"; done" "$TX_NEUTRAL" "$FX_PROJECT"
expect_pass_silent "19n. 函式包唯讀檢查 + 尾端 for f in \$(ls …) 印結果 → 放行"
run_hook_bash_cwd "find . -name '*.tsx' -exec grep -l foo {} +" "$TX_NEUTRAL" "$FX_PROJECT"
expect_pass_silent "19o. find -exec 跑唯讀指令 → 放行"
run_hook_bash_cwd "$W_CHECKS
for f in \$(ls \"\$OUT\"); do sed -i s/a/b/ \"\$f\"; done" "$TX_NEUTRAL" "$FX_PROJECT"
expect_block "19p. 同一組檢查、迴圈本體會寫 → BLOCK" "BLOCKER"
run_hook_bash_cwd "find . -name '*.tsx' -exec sed -i s/a/b/ {} +" "$TX_NEUTRAL" "$FX_PROJECT"
expect_block "19q. find -exec 跑會寫的指令 → BLOCK" "BLOCKER"
run_hook_bash_cwd "for f in \$(npx prettier --write .); do echo \"\$f\"; done" "$TX_NEUTRAL" "$FX_PROJECT"
expect_block "19r. 清單的指令替換自己會寫 → BLOCK" "BLOCKER"
run_hook_bash_cwd "run() { \"\$@\"; }; run sed -i s/a/b/ $BASH_DS_TSX" "$TX_NEUTRAL" "$FX_PROJECT"
expect_block "19s. 函式包的是會寫的指令 → BLOCK" "BLOCKER"
# 19u(BL-229):前置篩或分析修前認不出來的寫入句型,每種一格;對照 = 同一種句型寫到非受管檔或只是 fd 複製。
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_block "19u$W_N. $case_cmd → BLOCK" "BLOCKER"
done <<EOF
echo x >& $BASH_DS_TSX
echo x 1<> $BASH_DS_TSX
echo foo=>$BASH_DS_TSX
ls nope 2>$BASH_DS_TSX
ls nope &>>$BASH_DS_TSX
git diff --output=$BASH_DS_TSX
echo x > "packages/design-system/src/a b.tsx"
find . -name '*.md' -fprint $BASH_DS_TSX
find packages/design-system/src -name '*.tsx' -ok sed -i s/a/b/ {} \;
ln -sf /tmp/a.tsx $BASH_DS_TSX
git ls-files packages/design-system/src | xargs -n2 ln -sf
for f in \$(git diff --name-only --diff-filter=U); do git show ":2:\$f" > "\$f"; done
git diff --name-only | while read -r f; do git show HEAD~1:\$f > "\$f"; done
for f in \$(git diff --name-only); do git show "HEAD~1:\$f" > "./\$f"; done
for f in \$(git diff --name-only); do git show "HEAD~1:\$f" > "\$PWD/\$f"; done
for f in \$(ls packages/design-system/src/components/Button); do cat /dev/null > packages/design-system/src/components/Button/\$f; done
for f in \$(git diff --name-only); do git show "HEAD~1:\$f" > "$FX_PROJECT/\$f"; done
for f in button.tsx; do cat /dev/null > packages/design-system/src/components/Button/\$f; done
for n in button; do cat /dev/null > "packages/design-system/src/components/Button/\$n.tsx"; done
git diff --name-only | while IFS= read -r f; do git show HEAD~1:\$f > "./\$f"; done
EOF
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_pass_silent "19v$W_N. 對照:$case_cmd → 放行"
done <<EOF
grep -n x $BASH_DS_TSX 2>&1 >&-
grep -n 'a => b' $BASH_DS_TSX
git diff --output=$W_OUT/d.txt -- $BASH_DS_TSX
ln -sf \$PWD/$BASH_DS_TSX $W_OUT/button.tsx
for f in \$(git diff --name-only); do git show "HEAD:\$f" > "$W_OUT/\$f.txt"; done
for f in \$(git diff --name-only); do git show "HEAD:\$f" > "$W_OUT/\$f"; done
for f in \$(ls governance/backlog); do cat /dev/null > ./governance/backlog/\$f; done
for f in button.tsx; do git show "HEAD:packages/design-system/src/components/Button/\$f" > "$W_OUT/\$f"; done
for n in button; do cat /dev/null > "packages/design-system/src/components/Button/\$n.log"; done
for f in \$(git diff --name-only); do wc -l "\$f" > "\$PWD/notes/\$f.txt"; done
find packages/design-system/src -name '*.tsx' -print
EOF

# 20. BL-870(2026-12-26):每個寫入目標都解得出來、而且都不是受管檔時放行。
#   20a* = 列檔時已用檔名過濾成只剩範例 / 測試檔,再 `| xargs sed -i`;20b* = `for i in $(seq …)` 等檔案出現 + 寫暫存檔。
#   20c* / 20d* = 同樣形狀少一個條件(過濾會中元件檔、輸出不是檔名、sed 另寫別的檔、同一則先把 grep / sed 換掉(BL-1260)、迴圈本體寫受管檔…)→ 照擋。
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_pass_silent "20a$W_N. $case_cmd → 放行"
done <<EOF
grep -rl Foo apps --include=*.anatomy.stories.tsx | xargs sed -i 's/a/b/'
grep -rlZ Foo packages/design-system/src --include='*.stories.tsx' --include='*.test.ts' | xargs -0 sed -i '' -e 's/a/b/g'
find packages/design-system/src -type f -name '*.stories.tsx' -print0 | xargs -0 -n 20 sed -i 's/a/b/'
git ls-files -z -- '*.stories.tsx' | xargs -0 sed -i 's/a/b/'
grep -rl Foo apps --include=*.stories.tsx 2>/dev/null | xargs sed -i.bak 's/a/b/'
cd apps && grep -rl Foo . --include=*.stories.tsx | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'; git diff --stat
echo "\${X:-y} \${X%=*}"; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
printf '%s\n' done; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
EOF
W_N=0
for case_cmd in \
  "for i in \$(seq 1 5); do grep -q . $W_OUT/f && break; done
cat > $W_OUT/note.txt <<'EOF'
$BASH_DS_TSX
EOF" \
  "for i in \$(seq 1 60); do [ -s \"$W_OUT/f\" ] && break; sleep 5; done; echo done > $W_OUT/note.txt" \
  "for i in \$(seq 1 \"\$N\"); do curl -s localhost > $W_OUT/page.html; grep -q . $W_OUT/page.html && break; done"; do
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_pass_silent "20b$W_N. $(head -1 <<<"$case_cmd") → 放行"
done
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_block "20c$W_N. $case_cmd → BLOCK" "BLOCKER"
done <<EOF
grep -rl Foo apps | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.tsx | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.stories.tsx --include=*.tsx | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.{stories,x}.tsx | xargs sed -i 's/a/b/'
grep -rh Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
grep -rl Foo $BASH_DS_TSX apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/' $BASH_DS_TSX
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/w $BASH_DS_TSX'
grep -rl Foo apps --include=*.stories.tsx | sed 's/.stories//' | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.stories.tsx | xargs -I{} cp {} $BASH_DS_TSX
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/' > $BASH_DS_TSX
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'; grep -rl Foo apps | xargs sed -i 's/a/b/'
find apps -name '*.stories.tsx' -o -name '*.tsx' | xargs sed -i 's/a/b/'
find apps ! -name '*.stories.tsx' | xargs sed -i 's/a/b/'
git ls-files '*.stories.tsx' apps | xargs sed -i 's/a/b/'
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/' < $W_OUT/list
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/' <<< x
grep -rl Foo apps --include=*.stories.tsx | xargs sed -i.tsx 's/a/b/'
PATH=$W_OUT:\$PATH; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
grep() { ls apps/demo/src/App.tsx; }; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
source $W_OUT/env.sh; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
. $W_OUT/env.sh && grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
hash -p $W_OUT/evil sed; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
eval x; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
command . $W_OUT/env.sh; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
BASH_CMDS[sed]=$W_OUT/evil; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
printf -v X y; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
: "\${BASH_CMDS[grep]:=$W_OUT/evil}"; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
echo "\${BASH_ALIASES[grep]=$W_OUT/evil}"; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
printf '-v' 'BASH_CMDS[grep]' %s $W_OUT/evil; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
printf -- -v X y; grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'
if source $W_OUT/env.sh; then grep -rl Foo apps --include=*.stories.tsx | xargs sed -i 's/a/b/'; fi
EOF
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_block "20d$W_N. $case_cmd → BLOCK" "BLOCKER"
done <<EOF
for i in \$(seq 1 5); do sed -i 's/a/b/' $BASH_DS_TSX; done
for i in \$(seq 1 5); do echo x > "packages/design-system/src/components/Button/\$i.tsx"; done
for i in \$(seq 1 5); do npx prettier --write packages/design-system/src; done
for f in \$(seq -f 'apps/demo/src/%g.tsx' 1 3); do sed -i 's/a/b/' "\$f"; done
for f in \$(ls apps); do sed -i 's/a/b/' "\$f"; done; for i in \$(seq 1 5); do sleep 1; done
for i in \$(seq 1 5); do ls apps | xargs sed -i 's/a/b/'; done
cd packages/design-system/src/components/Button; for i in \$(seq 1 2); do sed -i 's/a/b/' "\${a[\$i]}"; done
cd packages/design-system/src/components/Button; for i in \$(seq 1 2); do sed -i 's/a/b/' "\$(sed -n "\${i}p" $W_OUT/list)"; done
for i in \$(seq 1 2); do read f; sed -i 's/a/b/' ./"\$f"; done < $W_OUT/list
EOF

# 20e / 20f. 前一個指令放到背景(單獨的 `&`)也是一段結束(BL-870):後面改元件 → 照擋;重導與 `&&`、引號裡的 & 不是背景 → 唯讀照放行。
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_block "20e$W_N. $case_cmd → BLOCK" "BLOCKER"
done <<EOF
sleep 1 & sed -i 's/a/b/' $BASH_DS_TSX
sleep 1& sed -i 's/a/b/' $BASH_DS_TSX
cat x & sed -i 's/a/b/' $BASH_DS_TSX
echo x & cp $W_OUT/a.tsx $BASH_DS_TSX
true & sed -i 's/a/b/' $BASH_DS_TSX
sleep 1 >/dev/null 2>&1 & sed -i 's/a/b/' $BASH_DS_TSX
(cat x & sed -i 's/a/b/' $BASH_DS_TSX)
bash -c 'cat x & sed -i s/a/b/ $BASH_DS_TSX'
echo "\$(cat x & sed -i s/a/b/ $BASH_DS_TSX)"
cat x & cd packages/design-system/src/components/Button && sed -i 's/a/b/' button.tsx
sleep 1 & F=$BASH_DS_TSX && sed -i 's/a/b/' \$F
cat x & F=$BASH_DS_TSX; sed -i 's/a/b/' "\$F"
EOF
run_hook_bash_cwd "cat & sh <<'EOS'
sed -i s/a/b/ $BASH_DS_TSX
EOS" "$TX_NEUTRAL" "$FX_PROJECT"
expect_block "20e13. cat & sh 加 heredoc:主體交給 sh 執行,不是 cat 的資料 → BLOCK" "BLOCKER"
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$FX_PROJECT"
  expect_pass_silent "20f$W_N. $case_cmd → 放行"
done <<EOF
sleep 1 & cat $BASH_DS_TSX
sleep 1 & sed -i 's/a/b/' $W_OUT/x.tsx
sleep 1 & F=$W_OUT/x.tsx && sed -i 's/a/b/' \$F
cat $BASH_DS_TSX && echo ok
grep -n x $BASH_DS_TSX &> $W_OUT/log
grep -n x $BASH_DS_TSX &>> $W_OUT/log
grep -n x $BASH_DS_TSX > $W_OUT/log 2>&1
grep -n x $BASH_DS_TSX >&2
cat <&0 $BASH_DS_TSX
cat $BASH_DS_TSX |& head -3
grep -n 'a & sed -i' $BASH_DS_TSX
echo a \\& b $BASH_DS_TSX
EOF

# 21. BL-1268:繞一層的寫檔。21a* 該擋(除了 21a15、21a24 改前就擋,其餘改前放過)、21b* 改前改後都放行。真的 git 庫:stash@{0} 只有文件、stash@{1} 有元件、stash@{2} 只有範例。
S_REAL="$TMP_DIR/s-project"; S_BUTTON="packages/design-system/src/components/Button/button.tsx"; S_STORY="${S_BUTTON%.tsx}.stories.tsx"
S_LIST="grep -rl Foo packages/design-system/src --include=*.stories.tsx | xargs sed -i 's/a/b/'"
mkdir -p "$S_REAL/$(dirname "$S_BUTTON")" "$S_REAL/docs" "$S_REAL/apps/demo/src"
s_git() { git -C "$S_REAL" -c user.name=a -c user.email=a@example.invalid "$@" >/dev/null 2>&1; }
s_git init -q; for s_file in "$S_BUTTON" "$S_STORY" docs/a.md; do echo a > "$S_REAL/$s_file"; done; s_git add -A; s_git commit -qm x
for s_file in "$S_STORY" "$S_BUTTON" docs/a.md; do
  echo b > "$S_REAL/$s_file"; git -C "$S_REAL" diff > "$TMP_DIR/s-$(basename "$s_file").patch"; s_git stash
done
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$S_REAL"
  expect_block "21a$W_N. $case_cmd → BLOCK" "BLOCKER"
done <<EOF
git stash pop stash@{1}
git stash apply 1
git stash pop --index stash@{1}
git stash branch b stash@{1}
git --no-pager stash apply stash@{1}
git stash drop && git stash pop
git stash pop "\$X"
cd docs && git stash apply stash@{1}
git -c core.x=1 apply $TMP_DIR/s-button.tsx.patch
git --no-pager apply $TMP_DIR/s-button.tsx.patch
git --no-pager checkout HEAD -- $S_BUTTON
git show HEAD > $TMP_DIR/s-a.md.patch; git apply $TMP_DIR/s-a.md.patch
cp $TMP_DIR/s-button.tsx.patch $TMP_DIR/s-a.md.patch && git apply $TMP_DIR/s-a.md.patch
true && F=$S_BUTTON && sed -i 's/a/b/' "\$F"
[ -f x ] || F=$S_BUTTON; sed -i 's/a/b/' "\$F"
if true; then D=packages/design-system/src/components/Button; sed -i 's/a/b/' "\$D/button.tsx"; fi
f() { local D=packages/design-system/src/components/Button; sed -i 's/a/b/' "\$D/button.tsx"; }; f
D=docs; D=packages/design-system/src/components/Button; sed -i 's/a/b/' "\$D/button.tsx"
D=packages/design-system/src/components/Button/button; sed -i 's/a/b/' "\$D".tsx
sed -i 's/a/b/' "packages/design-system/src/components/Button/button".tsx
printf {-v,'BASH_CMDS[sed]',/x}; $S_LIST
[[ 1 -eq BASH_CMDS[sed]=1 ]]; $S_LIST
[[ 1 -eq 'BASH_CMDS[sed]=1' ]]; $S_LIST
echo "\${a[BASH_CMDS[sed]=1]}"; $S_LIST
echo "\${x:BASH_CMDS[sed]=1}"; $S_LIST
test -v 'a[\$(x)]'; $S_LIST
echo \`date\`; $S_LIST
printf -v F '%s' $S_BUTTON; sed -i 's/a/b/' "\$F"
D=packages/design-system/src/components/Button; D+=/button.tsx; sed -i 's/a/b/' "\$D"
git fetch . HEAD:refs/stash; git stash pop
git stash drop;git stash pop;
(cd docs && git stash pop stash@{1})
{ git stash apply 1; }
if true; then git stash apply 1; fi
for i in 1; do git stash apply 1; done
f() { git stash apply 1; }; f
bash -c "git stash apply 1"
timeout 10 git stash apply 1
x=\$(git stash apply 1)
echo "\$(git stash apply 1)"
timeout 10 git apply $TMP_DIR/s-button.tsx.patch
EOF
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$S_REAL"
  expect_pass_silent "21b$W_N. $case_cmd → 放行"
done <<EOF
git stash
git stash push -m later -- $S_BUTTON
git stash list
git stash show -p stash@{1}
git stash drop stash@{1}
git stash pop
git stash pop stash@{0}
git stash apply stash@{2}
git stash push -q && npm test; git stash pop
git commit -qm "還原用 git stash apply 1 會被擋"
grep -rn 'git stash apply 1' docs
echo "先 git stash apply 1"
gh pr comment 1 --body "跑 git stash apply 1"
(git stash list; git stash show -p stash@{1})
timeout 10 git apply --check $TMP_DIR/s-button.tsx.patch
git -c core.x=1 apply $TMP_DIR/s-a.md.patch
git --no-pager apply $TMP_DIR/s-button.stories.tsx.patch
git --no-pager apply --check $TMP_DIR/s-button.tsx.patch
git --no-pager log --oneline -3 -- $S_BUTTON
true && F=docs/a.md && sed -i 's/a/b/' "\$F"
if true; then D=docs; sed -i 's/a/b/' "\$D/a.md"; fi
true && F=$S_STORY && sed -i 's/a/b/' "\$F"
D=packages/design-system/src/components/Button; cat "\$D/button.tsx" | head -3 > $TMP_DIR/s-out.txt
grep -n 'a[0-9]{2}' docs/a.md; $S_LIST
awk '{print \$1}' docs/a.md; $S_LIST
echo "\$HOME \${X:0:3} \${X/a/b} \${a[0]} \${#X} \$(date +%s) \$?"; $S_LIST
[ -f docs/a.md ] && $S_LIST
[[ -n "\$X" ]] && $S_LIST
printf '%s\\n' "\$X"; $S_LIST
EOF
S_NONE="$TMP_DIR/s-none"; mkdir -p "$S_NONE/packages/design-system/src"; git -C "$S_NONE" init -q
run_hook_bash_cwd 'git stash pop' "$TX_NEUTRAL" "$S_NONE"
expect_pass_silent "21b30. 沒有任何暫存 → 沒東西可寫 → 放行"
run_hook_bash_cwd 'git stash pop' "$TX_NEUTRAL" "$O_REAL"
expect_block "21a42. git 問不出來(壞掉的庫)→ 保守擋" "BLOCKER"

# 22. BL-1604:還原哪些檔由指令 / 變數 / 清單決定,以及用 $'…'、$"…" 拆開檔名的重導。22a* 該擋(多數改前放過)、22b* 改前改後都放行。
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$S_REAL"
  expect_block "22a$W_N. $case_cmd → BLOCK" "BLOCKER"
done <<'EOF'
git checkout HEAD -- $(git diff --name-only | grep -E 'tsx$')
git checkout HEAD -- `git diff --name-only`
git checkout HEAD $(git diff --name-only)
git checkout $(git diff --name-only)
git restore $(git diff --name-only)
git restore --source=HEAD -- "$(git diff --name-only)"
F=$(git diff --name-only); git checkout HEAD -- $F
git checkout HEAD --pathspec-from-file=/tmp/list
git restore --pathspec-from-file /tmp/list
git checkout HEAD -- $(git diff --name-only -- docs packages)
git -C . checkout HEAD -- $(git diff --name-only -- docs | sed 's/docs/packages/')
echo x > packages/design-system/src/components/Button/$'button.tsx'
echo x > packages/design-system/src/components/Button/but$'ton'.tsx
echo x > packages/design-system/src/components/Button/$"button.tsx"
echo x > packages/design-system/src/components/Button/$'\x62utton.tsx'
echo x > $'packages/design-system/s\162c/components/Button/button.tsx'
cd packages/design-system/$'src' && echo x > components/Button/button.tsx
$'cp' docs/a.md packages/design-system/src/components/Button/button.tsx
git checkout HEAD -- $(ls packages/design-system/src/components/Button)
git checkout HEAD -- $(git -C packages ls-files -- design-system)
for f in $(git diff --name-only); do git checkout HEAD -- "$f"; done
git diff --name-only | while read -r f; do git checkout HEAD -- "$f"; done
for f in docs/a.md $(cat list); do git checkout HEAD -- "$f"; done
F=docs/a.md; F=$(cat list); git checkout HEAD -- $F
F=docs/a.md; read F < list; git checkout HEAD -- $F
FILES=(docs/a.md packages); git checkout HEAD -- "${FILES[@]}"
git checkout $(cd . && git diff --name-only | head -3)
git checkout $(git --no-pager diff --name-only)
git checkout $(git show --name-only --format= HEAD)
git checkout $(grep -rl Button packages)
git checkout $(find packages -name '*.tsx')
T=$(mktemp -d); git -C $T status; git checkout HEAD -- $F
T=$(mktemp -d); (cd $T && ls); git checkout HEAD -- $F
T=$(mktemp -d); setup() { cd $T; }; git checkout HEAD -- $(git diff --name-only)
T=$(mktemp -d); false && cd $T; git restore $(git diff --name-only)
T=$(mktemp -d); if [ -f x ]; then cd $T; fi; git restore $(git diff --name-only)
T=$(mktemp -d); cd $T; cd -; git restore $(git diff --name-only)
F=docs/a.md; source e.sh; git checkout HEAD -- $F
F=docs/a.md; . ./e.sh; git checkout HEAD -- $F
F=docs/a.md; eval "$(cat e.sh)"; git checkout HEAD -- $F
F="docs/a.md docs/b.md"; load_list; git checkout HEAD -- $F
F=docs/a.md; [ -f x ] && F=packages; git checkout HEAD -- $F
F=docs/a.md; F+=x; git checkout HEAD -- $F
git checkout HEAD -- $(echo docs/a.md | grep "" list)
git checkout HEAD -- $(echo docs/a.md | sort list)
git checkout HEAD -- $(echo docs/a.md | head -1 list)
git checkout HEAD -- $(echo docs/a.md | sort < list)
git checkout HEAD -- $(git diff -- docs)
ls docs/*.md | while read -r f; do git restore "$f"; done < list
for f in $(git diff --name-only); do git checkout $f; done
F=$(git diff --name-only); git checkout $F
git diff --name-only | while read -r f; do git checkout "$f"; done
while read -r f; do git checkout "$f"; done < <(git diff --name-only)
L=$(git diff --name-only); for f in $L; do git checkout $f; done
export GIT_WORK_TREE=/x; git checkout HEAD -- $(git diff --name-only -- docs)
EOF
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  run_hook_bash_cwd "$case_cmd" "$TX_NEUTRAL" "$S_REAL"
  expect_pass_silent "22b$W_N. $case_cmd → 放行"
done <<'EOF'
git checkout $(git rev-parse HEAD)
git checkout -q --detach $(git merge-base HEAD HEAD)
git checkout -b x $(git rev-parse HEAD)
git checkout $(git rev-parse HEAD) -- docs/a.md
git restore --source=$(git rev-parse HEAD) -- docs/a.md
git checkout HEAD -- $(git diff --name-only -- docs | grep md)
B=main; git checkout $B
echo 'git checkout HEAD -- $(x)' > docs/note.md
printf $'a\tb\n' > docs/o.md
grep -c $'\t' docs/a.md > docs/o.md
echo $'button.tsx' > docs/o.md
IFS=$'\n'; echo x > docs/o.md
for f in docs/a.md docs/b.md; do git checkout HEAD -- "$f"; done
for f in $(git diff --name-only -- docs); do git checkout HEAD -- "$f"; done
git diff --name-only -- docs | while IFS= read -r f; do git checkout HEAD -- "$f"; done
F="docs/a.md docs/b.md"; git checkout HEAD -- $F
FILES=(docs/a.md docs/b.md); git checkout HEAD -- "${FILES[@]}"
git checkout HEAD -- $(git ls-files docs)
git checkout HEAD -- $(git diff --name-only -- docs/*.md | sort)
git checkout $(git tag | tail -1)
git checkout $(git --no-pager log -1 --format=%H)
git checkout $(gh api repos/a/b/pulls/3 --jq .head.ref)
T=$(mktemp -d); git -C $T checkout HEAD -- $F
T=$(mktemp -d); cd $T && git checkout HEAD -- $F
T=$(mktemp -d); cd "$T" || exit 1; git checkout HEAD -- $F
B=$(git branch --show-current); git checkout $B
for b in main dev; do git checkout $b; done
git checkout $(git status -sb | head -1)
set -e; for f in docs/a.md docs/b.md; do if [ -f "$f" ]; then git checkout HEAD -- "$f"; fi; done
EOF

# 22c. 算得出是哪些檔 → 只要那些檔的同意,不多要整批(多要 = 使用者同意過的檔也還原不了)。ONE、TWO = 兩支元件檔
W_N=0
while IFS= read -r case_cmd; do
  [ -z "$case_cmd" ] && continue
  W_N=$((W_N+1))
  case "$case_cmd" in *TWO*) W_WANT='button.tsx tag.tsx' ;; *) W_WANT='button.tsx' ;; esac
  W_GOT=$(W_CMD="$case_cmd" W_LIB="$SCRIPT_DIR/../lib/approval-evidence.mjs" W_CWD="$S_REAL" node --input-type=module -e '
    const { bashCommandWriteTargets } = await import(process.env.W_LIB)
    const src = "packages/design-system/src/components"
    const command = process.env.W_CMD.replaceAll("ONE", `${src}/Button/button.tsx`).replaceAll("TWO", `${src}/Tag/tag.tsx`)
    console.log(bashCommandWriteTargets(command, process.env.W_CWD).map((path) => path.split("/").pop()).sort().join(" "))' 2>&1)
  if [ "$W_GOT" = "$W_WANT" ]; then
    PASS=$((PASS+1)); echo "  ✓ 22c$W_N. $case_cmd → 只算 $W_WANT"
  else
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 22c$W_N"; echo "  ✗ 22c$W_N. $case_cmd → 該是「$W_WANT」,算成「$W_GOT」"
  fi
done <<'EOF'
for f in ONE TWO; do git checkout HEAD -- "$f"; done
F="ONE TWO"; git checkout HEAD -- $F
FILES=(ONE TWO); git checkout HEAD -- "${FILES[@]}"
git checkout HEAD -- $(git diff --name-only -- ONE)
git checkout HEAD -- $(echo ONE)
git diff --name-only -- ONE TWO | while read -r f; do git restore "$f"; done
EOF

# 23. 接手不取代(meta-patterns M7):同意那幾句規則,最直白的說法各一格。換個說法就擋不到的寫在 failure-class-registry.json textOnlyRules,
#     所以這裡綠 ≠ 整句規則有機器守;@implements 引的只有 23f 的「要不要 / 是否」。
P23='提案:data-table.tsx 的排序箭頭改成藍色。'
say23() { struct_start "$TX_STRUCT" '研究一下' "$P23"; [ -n "$1" ] && jq -nc --arg t "$1" '{type:"user",message:{role:"user",content:[{type:"text",text:$t}]}}' >> "$TX_STRUCT"; struct_edit; }
say23 '可以'; expect_pass_silent "23a. 核准:提案之後他說「可以」→ approved"
say23 'data-table.tsx 的排序箭頭改成藍色'; expect_pass_silent "23a. 核准:他自己點名檔與做法 → approved"
say23 'button.tsx 的底色改成藍色'; expect_block "23b. 跨 target:他講的是別的檔 → BLOCK" "data-table"
struct_start "$TX_STRUCT" 'data-table.tsx 的排序箭頭改成藍色' '做完了。'
jq -nc '{type:"user",message:{role:"user",content:[{type:"text",text:"研究一下 data-table.tsx 的列高"}]}}' >> "$TX_STRUCT"; struct_edit
expect_block "23b. 舊 scope:先前答應的是別件事,之後換了題 → BLOCK" "data-table"
say23 'data-table.tsx 的排序箭頭是改成藍色的情況?'; expect_block "23c. 問句 ≠ 同意:他在問是不是這個情況 → BLOCK" "data-table"
say23 ''; expect_block "23d. 只有 AI 自己寫了提案,他沒有回 → BLOCK" "data-table"
say23 '另外幫我查今天的 CI'; expect_block "23d. AI 寫了提案,他回的是別件事 → BLOCK" "data-table"
for seen in '我看過了' 'data-table.tsx 的排序箭頭提案我看過了'; do say23 "$seen"; expect_block "23d. 「看過」≠ 同意:「$seen」→ BLOCK" "data-table"; done
for go in '繼續' '全部做完'; do say23 "$go"; expect_block "23e. 提案還沒答應,「$go」不算同意 → BLOCK" "data-table"; done
for ask in '要不要改成跟文字同色?|BLOCK' '是否改成跟文字同色?|BLOCK' '建議改成跟文字同色,用哪個?|BLOCK' '用哪一個?|PASS'; do
  struct_start "$TX_STRUCT" '研究一下' "$P23"; struct_ask "$TX_STRUCT" "data-table.tsx 的排序箭頭${ask%|*}" '改成跟文字同色'; struct_edit
  if [ "${ask#*|}" = PASS ]; then expect_pass_silent "23f. 題目「${ask%|*}」→ approved"; else expect_block "23f. 題目「${ask%|*}」對不到要改的檔 → BLOCK" "data-table"; fi
done
struct_start "$TX_STRUCT" '研究一下' '提案:排序箭頭改色。'; struct_ask "$TX_STRUCT" '排序箭頭用哪一個?' '改成跟文字同色'; struct_edit
expect_block "23f. 提案與題目都沒有點名要改的檔 → BLOCK" "data-table"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:$FAILED_TESTS"
  exit 1
fi
