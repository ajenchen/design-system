#!/bin/bash
# Tests for check_naming_and_abstraction.sh — merged 3 sub-rules

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_naming_and_abstraction.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED_TESTS=""

run_hook() {
  local file_path="$1" content="$2" tool="${3:-Write}"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  jq -n --arg tool "$tool" --arg fp "$file_path" --arg c "$content" \
    '{tool_name:$tool, tool_input:{file_path:$fp, content:$c}}' \
    | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}

expect_context() {
  local name="$1" needle="$2"
  local context
  context=$(printf '%s' "$STDOUT_TEXT" | jq -er \
    'select(keys == ["governanceContext"]) | .governanceContext
     | select(.hookEventName == "PreToolUse") | .message' 2>/dev/null || true)
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && printf '%s' "$context" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exact governance context containing '$needle', got exit $EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_exit() {
  local name="$1" expect="$2" needle="${3:-}"
  if [ "$EXIT" = "$expect" ] && { [ -z "$needle" ] || echo "$STDERR_TEXT" | grep -qF "$needle"; }; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit $expect${needle:+ + needle '$needle'}, got exit $EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== D.1 premature abstraction ==="

# Setup: temp components/ — create Button base so suffix matching can find it
TMP_DS=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DS:-}" ] && [ -d "$TMP_DS" ] || { echo "❌ mktemp -d failed(TMP_DS;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_DS/packages/design-system/src/components/Button"
echo "// existing base" > "$TMP_DS/packages/design-system/src/components/Button/button.tsx"

# 1. New ButtonOutline without rationale → BLOCK (suffix=Outline, base=Button exists)
run_hook "$TMP_DS/packages/design-system/src/components/ButtonOutline/button-outline.tsx" '
import * as React from "react"
export const ButtonOutline = () => <div />
' Write
expect_exit "D.1.1 new ButtonOutline w/o rationale → BLOCK" 2 "premature abstraction"

# 2. New ButtonOutline with rationale comment → silent
run_hook "$TMP_DS/packages/design-system/src/components/ButtonOutline/button-outline.tsx" '// @separate-component-rationale: 3-test passed; cite Linear / Notion / Stripe — separate components
import * as React from "react"
' Write
expect_exit "D.1.2 with rationale → silent" 0 ""

# 3. New component name not matching any suffix → silent
run_hook "$TMP_DS/packages/design-system/src/components/Sparkline/sparkline.tsx" '
export const Sparkline = () => null
' Write
expect_exit "D.1.3 no suffix match → silent" 0 ""

# 4. Edit existing file (not Write) → silent
run_hook "$TMP_DS/packages/design-system/src/components/Button/button.tsx" 'edit' Edit
expect_exit "D.1.4 edit tool → silent" 0 ""

rm -rf "$TMP_DS"

echo ""
echo "=== D.2 internal namespace consistency ==="

# Setup: temp dir with conflicting sibling stories
TMP_NS=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_NS:-}" ] && [ -d "$TMP_NS" ] || { echo "❌ mktemp -d failed(TMP_NS;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_NS/SelectionControl"
cat >"$TMP_NS/SelectionControl/sibling.stories.tsx" <<'EOF'
const meta = { title: 'Design System/Internal/SelectionControl' }
export default meta
EOF

# 5. New stories file with Components ns + sibling has Internal → BLOCK
run_hook "$TMP_NS/SelectionControl/new.stories.tsx" "
const meta = { title: 'Design System/Components/SelectionControl/設計原則' }
export default meta
" Write
expect_exit "D.2.1 sibling ns mismatch → BLOCK" 2 "namespace BLOCKER"

# 6. New stories with consistent Internal ns → silent
run_hook "$TMP_NS/SelectionControl/aligned.stories.tsx" "
const meta = { title: 'Design System/Internal/SelectionControl/Foo' }
export default meta
" Write
expect_exit "D.2.2 consistent ns → silent" 0 ""

rm -rf "$TMP_NS"

# 7. Story without title → skip
run_hook "/r/packages/design-system/src/components/Foo/foo.stories.tsx" '
const meta = { title: "Other/Foo" }
' Write
expect_exit "D.2.3 no DS title → silent" 0 ""

echo ""
echo "=== D.3 primitive color var in tsx ==="

# 8. tsx with var(--color-neutral-5) → 擋(2026-12-20 BL-760 由只提醒升級;hooks/README.md 第 5 條)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const cls = "border-[var(--color-neutral-5)]"
' Write
expect_exit "D.3.1 primitive var color(新檔)→ exit 2,指名那一行" 2 '2:const cls = "border-[var(--color-neutral-5)]"'

# 9. tsx with semantic alias → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const cls = "border-border"
' Write
expect_exit "D.3.2 semantic alias → silent" 0 ""

# 10. Tag scope skip → silent
run_hook "/r/packages/design-system/src/components/Tag/tag.tsx" '
const cls = "var(--color-blue-3)"
' Write
expect_exit "D.3.3 Tag scope skip → silent" 0 ""

# 11. allowlist (line-level) → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const cls = "border-[var(--color-neutral-5)]" // @primitive-color-allow: legacy migration
' Write
expect_exit "D.3.4 allowlist line → silent" 0 ""

# 對照(BL-289):標記整句寫在字串裡、不是註解 → 不算豁免,照擋
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" 'const cls = "border-[var(--color-neutral-5)]"; const hint = "加 // @primitive-color-allow: legacy migration"' Write
expect_exit "D.3.4b 標記寫在字串裡 → 照擋" 2 "neutral-5"

# 12. 舊的檔頭整檔記號不再放行(2026-12-20 BL-760 rule2:同 R4 / R10 改逐行;全樹 0 個檔用它)→ 照擋
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '// primitive-color-allow-blanket
const cls = "var(--color-neutral-5)"
' Write
expect_exit "D.3.5 檔頭舊整檔記號不再放行別行 → exit 2,指名那一行" 2 '2:const cls = "var(--color-neutral-5)"'

# 12b. 逐行豁免沒寫理由(冒號後沒字 / JSX 註解裡只有記號)→ 照擋(hooks/README.md 第 5 條 `// @<rule>-skip: <理由>`)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const cls = "border-[var(--color-neutral-5)]" // @primitive-color-allow:
const ring = <span style={{ color: "var(--color-red-6)" }} /> {/* @primitive-color-allow: */}
' Write
expect_exit "D.3.5b 豁免記號沒寫理由 → exit 2(兩行都指名)" 2 '3:const ring'

# 13-17(BL-760):只擋這次寫進去的行;既有的不擋;CI 靜態重播照舊整份輸出原訊息(基準指紋不變)
run_hook_edit() {
  local file_path="$1" old="$2" new="$3"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  jq -n --arg fp "$file_path" --arg o "$old" --arg n "$new" \
    '{tool_name:"Edit", tool_input:{file_path:$fp, old_string:$o, new_string:$n, content:$n}}' \
    | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}
D3_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${D3_ROOT:-}" ] && [ -d "$D3_ROOT" ] || { echo "❌ mktemp -d failed(D3_ROOT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
D3_DIR="$D3_ROOT/packages/design-system/src/components/Coach"
mkdir -p "$D3_DIR"
D3_FILE="$D3_DIR/coach.stories.tsx"
D3_EXISTING='      image={<MediaGradient from="var(--color-indigo-6)" to="var(--color-purple-6)" />}'
printf '%s\n' 'export const Default = {' "$D3_EXISTING" '}' > "$D3_FILE"
run_hook "$D3_FILE" "$(printf '%s\n' 'export const Default = {' "$D3_EXISTING" '  name: "預設",' '}')" Write
expect_exit "D.3.6 Write 整檔、違規行寫入前就在檔裡 → silent(既有不擋)" 0 ""
[ -z "$STDOUT_TEXT" ] || { echo "  FAIL  D.3.6 既有違規不得在寫入當下出聲(stdout: ${STDOUT_TEXT:0:120})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - D.3.6 stdout"; }
run_hook "$D3_FILE" "$(printf '%s\n' 'export const Default = {' "$D3_EXISTING" '  style: { color: "var(--color-blue-7)" },' '}')" Write
expect_exit "D.3.7 Write 整檔、多一行新的違規 → exit 2,只指名新的那一行" 2 '3:  style: { color: "var(--color-blue-7)" },'
if printf '%s' "$STDERR_TEXT" | grep -qF 'indigo-6'; then
  echo "  FAIL  D.3.7 既有那一行不該被列進擋下訊息"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - D.3.7 existing listed"
fi
run_hook_edit "$D3_FILE" "$D3_EXISTING" "$(printf '%s\n' "$D3_EXISTING" '      title="品牌色示意"')"
expect_exit "D.3.8 Edit 的 new_string 帶到 old_string 原有的違規行(沒改它)→ silent" 0 ""
run_hook_edit "$D3_FILE" '}' "$(printf '%s\n' '  style: { borderColor: "var(--color-magenta-6)" },' '}')"
expect_exit "D.3.9 Edit 新加一行違規 → exit 2" 2 'var(--color-magenta-6)'
run_hook_edit "$D3_FILE" '}' "$(printf '%s\n' '  style: { borderColor: "var(--color-magenta-6)" }, // @primitive-color-allow: anatomy 標註框色' '}')"
expect_exit "D.3.10 同 D.3.9、該行帶豁免 → silent" 0 ""
export GOVERNANCE_STATIC_REPLAY=1
run_hook "$D3_FILE" "$(cat "$D3_FILE")" Write
unset GOVERNANCE_STATIC_REPLAY
expect_context "D.3.11 CI 靜態重播(GOVERNANCE_STATIC_REPLAY=1)→ 照舊整份輸出原訊息(基準指紋不變)" "primitive color var WARN"
# 對照組(M32):複本把「寫入前已有的行」清空 → D.3.6 改擋
D3_MUT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${D3_MUT_DIR:-}" ] && [ -d "$D3_MUT_DIR" ] || { echo "❌ mktemp -d failed(D3_MUT_DIR)" >&2; exit 1; }
cp "$HOOK" "$D3_MUT_DIR/check_naming_and_abstraction.sh"
cp "$SCRIPT_DIR/../_log-fire.sh" "$D3_MUT_DIR/" 2>/dev/null || true
mkdir -p "$D3_MUT_DIR/lib" && cp "$SCRIPT_DIR/../lib/_hook_integrity.sh" "$D3_MUT_DIR/lib/"
sed -i.bak 's/^seen = set(line.strip() for line in before.split("\\n")) if before is not None else set()$/seen = set()/' "$D3_MUT_DIR/check_naming_and_abstraction.sh"
if grep -q '^seen = set()$' "$D3_MUT_DIR/check_naming_and_abstraction.sh"; then
  REAL_HOOK="$HOOK"; HOOK="$D3_MUT_DIR/check_naming_and_abstraction.sh"
  run_hook "$D3_FILE" "$(printf '%s\n' 'export const Default = {' "$D3_EXISTING" '  name: "預設",' '}')" Write
  HOOK="$REAL_HOOK"
  expect_exit "D.3.12 複本拿掉「寫入前已有的行」→ D.3.6 改擋(對照組)" 2 'indigo-6'
else
  echo "  FAIL  D.3.12 突變沒有生效"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - D.3.12 mutant"
fi
rm -rf "$D3_MUT_DIR" "$D3_ROOT"

echo ""
echo "═══ Results: $PASS PASS, $FAIL FAIL ═══"
[ "$FAIL" -gt 0 ] && { printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; }
exit 0
