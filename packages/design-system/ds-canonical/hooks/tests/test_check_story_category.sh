#!/bin/bash
# Tests for check_story_category.sh
# Verifies trait-based compliance enforcement

set -u

export GOVERNANCE_PROVIDER=codex
export GOVERNANCE_READ_ONLY=1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Cluster A merge(2026-05-10):check_story_category.sh fold 進
# check_story_invariants.sh dispatcher R3。Test 走 dispatcher。
HOOK="$SCRIPT_DIR/../check_story_invariants.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED=""

setup_proj() {
  TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  mkdir -p "$TMP_PROJ/src/design-system/components/Foo" "$TMP_PROJ/.claude/hooks"
  echo 'log_hook_fire() { :; }' > "$TMP_PROJ/.claude/hooks/_log-fire.sh"
}
teardown_proj() { rm -rf "$TMP_PROJ"; }

run_hook() {
  local content="$1"
  local file_path="$2"
  local payload
  payload=$(jq -n \
    --arg fp "$file_path" \
    --arg ct "$content" \
    '{hook_event_name:"PreToolUse", tool_name:"Write", tool_input:{file_path:$fp, content:$ct}}')
  STDOUT=$(echo "$payload" | bash "$HOOK" 2>&1)
  EXIT=$?
}

run_proposed_hook() {
  local content="$1"
  local file_path="$2"
  local relative_path="$3"
  local payload
  payload=$(jq -n \
    --arg fp "$file_path" \
    --arg rp "$relative_path" \
    --arg ct "$content" \
    '{
      hook_event_name:"PreToolUse",
      tool_name:"Edit",
      tool_input:{
        file_path:$fp,
        new_string:"raw fragment must not win",
        governance_write_state:{
          schemaVersion:1,
          path:$rp,
          kind:"text",
          content:$ct
        }
      }
    }')
  STDOUT=$(printf '%s' "$payload" \
    | GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_WRITE_STATE_TRUST=runner-v1 \
      bash "$HOOK" 2>&1)
  EXIT=$?
}

# ── Test 1: no spec.md → silent pass ─────────────────────────────────────────
echo "Test 1: no spec.md → silent pass"
setup_proj
run_hook "export const Default = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 1"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 1 (exit=$EXIT, output=${STDOUT:0:100})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 1"
fi
teardown_proj

# ── Test 2: spec without traits frontmatter → silent pass ────────────────────
echo "Test 2: spec without traits → silent pass"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
# Foo
Some content.
EOF
run_hook "export const Default = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 2"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 2 (exit=$EXIT, output=${STDOUT:0:100})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 2"
fi
teardown_proj

# ── Test 3: 展示情境搭配設計規格矩陣 → pass ─────────────────────────
echo "Test 3: showcase scenario + anatomy matrices → pass"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
component: Foo
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
---
# Foo
EOF
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.anatomy.stories.tsx" <<EOF
export const ColorMatrix = {};
export const SizeMatrix = {};
export const StateBehavior = {};
EOF
run_hook "export const ShareReport = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 3"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 3 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 3"
fi
teardown_proj

# ── Test 4: hasSizes trait + per-size split → BLOCK ──────────────────────────
echo "Test 4: hasSizes + Small/Medium/Large split → block P0"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - hasSizes
---
EOF
run_hook "export const Default = {};
export const Small = {};
export const Medium = {};
export const Large = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "hasSizes → per-size split"; then
  echo "  PASS  Test 4 per-size split blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 4 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 4"
fi
teardown_proj

# ── Test 5: isOverlay trait + no OpenSnapshot → BLOCK ────────────────────────
echo "Test 5: isOverlay + no OpenSnapshot → block P0"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isOverlay
---
EOF
run_hook "export const Default = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "isOverlay"; then
  echo "  PASS  Test 5 overlay missing OpenSnapshot blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 5 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 5"
fi
teardown_proj

# ── Test 6: isOverlay + defaultOpen present → pass ───────────────────────────
echo "Test 6: isOverlay + defaultOpen=true present → pass"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isOverlay
---
EOF
run_hook "export const Default = { args: { defaultOpen: true } };" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 6 defaultOpen ✓ pass"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 6 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 6"
fi
teardown_proj

# ── Test 7: valid scoped rationale ───────────────────────────────────────────
echo "Test 7: valid scoped @story-trait-rationale → pass"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isInputLike
---
EOF
run_hook "// @story-trait-rationale: isInputLike -> Validation — Validation renders invalid chrome and recovery, so an error-only duplicate adds no teaching value.
export const Validation = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 7 scoped rationale works"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 7"
fi
teardown_proj

# ── Test 8: anatomy/principles stories skipped ──────────────────────────────
echo "Test 8: .anatomy.stories.tsx skipped(not subject to trait typology)"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - hasSizes
---
EOF
run_hook "export const Small = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.anatomy.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 8 anatomy stories exempted"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 8"
fi
teardown_proj

# ── Test 9: trusted after-image cannot borrow removed exports from disk ───────
echo "Test 9: proposed removal of required export → block"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isInputLike
---
EOF
STORY_REL="src/design-system/components/Foo/foo.stories.tsx"
STORY_PATH="$TMP_PROJ/$STORY_REL"
cat > "$STORY_PATH" <<EOF
export const Default = {};
export const WithError = { render: () => <FieldError>請輸入姓名</FieldError> };
EOF
run_proposed_hook "export const Default = {};" "$STORY_PATH" "$STORY_REL"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "isInputLike → missing"; then
  echo "  PASS  Test 9 old-disk export gives no proposed-state credit"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 9 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 9"
fi
teardown_proj

# ── Test 10: removing a trait escape marker takes effect immediately ─────────
echo "Test 10: proposed removal of trait rationale → block"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isInputLike
---
EOF
STORY_REL="src/design-system/components/Foo/foo.stories.tsx"
STORY_PATH="$TMP_PROJ/$STORY_REL"
cat > "$STORY_PATH" <<EOF
// @story-trait-rationale: isInputLike -> Baseline — Baseline renders the invalid field and its recovery in one reader-facing scenario.
export const Baseline = {};
EOF
run_proposed_hook "export const Baseline = {};" "$STORY_PATH" "$STORY_REL"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "isInputLike → missing"; then
  echo "  PASS  Test 10 stale disk marker gives no proposed-state exemption"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 10 (exit=$EXIT, output=${STDOUT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 10"
fi
teardown_proj

# ── Test 11: legacy file-wide marker is malformed ───────────────────────────
echo "Test 11: legacy file-wide trait marker → block"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - hasSizes
---
EOF
run_hook "// @story-trait-rationale: experimental design exploration
export const Baseline = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "malformed @story-trait-rationale"; then
  echo "  PASS  Test 11 file-wide escape blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 11 (exit=$EXIT, output=${STDOUT:0:240})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11"
fi
teardown_proj

# ── Test 12: rationale trait must be declared ────────────────────────────────
echo "Test 12: rationale for undeclared trait → block"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - hasSizes
---
EOF
run_hook "// @story-trait-rationale: isInputLike -> Validation — Validation already renders the resolved invalid state.
export const Validation = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "trait not declared in spec"; then
  echo "  PASS  Test 12 undeclared trait blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 12 (exit=$EXIT, output=${STDOUT:0:240})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 12"
fi
teardown_proj

# ── Test 13: rationale target must exist ─────────────────────────────────────
echo "Test 13: rationale target missing → block"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isInputLike
---
EOF
run_hook "// @story-trait-rationale: isInputLike -> Validation — Validation already renders the resolved invalid state.
export const Baseline = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "target export missing: Validation"; then
  echo "  PASS  Test 13 missing target blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 13 (exit=$EXIT, output=${STDOUT:0:240})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 13"
fi
teardown_proj

# ── Test 14: deferred reasons are not rationales ─────────────────────────────
echo "Test 14: deferred rationale → block"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isInputLike
---
EOF
run_hook "// @story-trait-rationale: isInputLike -> Validation — WithError is tracked separately for later.
export const Validation = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "reason is deferred"; then
  echo "  PASS  Test 14 deferred reason blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 14 (exit=$EXIT, output=${STDOUT:0:240})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 14"
fi
teardown_proj

# ── Test 15: marker only satisfies its exact trait ───────────────────────────
echo "Test 15: scoped marker cannot exempt another trait"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - isSelectionMulti
  - isInputLike
---
EOF
run_hook "// @story-trait-rationale: isSelectionMulti -> Baseline — Baseline demonstrates how to select multiple options.
export const Baseline = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q "isInputLike → missing" && ! echo "$STDOUT" | grep -q "isSelectionMulti → missing"; then
  echo "  PASS  Test 15 exact-trait scope enforced"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 15 (exit=$EXIT, output=${STDOUT:0:260})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 15"
fi
teardown_proj

# ── Test 16: typed anatomy export receives structural credit ────────────────
echo "Test 16: typed anatomy SizeMatrix → pass"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - hasSizes
---
EOF
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.anatomy.stories.tsx" <<EOF
import type { StoryObj } from '@storybook/react-vite';
type Story = StoryObj;
export const SizeMatrix: Story = {};
EOF
run_hook "export const Representative = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 16 typed anatomy export credited"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 16 (exit=$EXIT, output=${STDOUT:0:240})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 16"
fi
teardown_proj

# ── Test 17: scoped anatomy omission rationale receives credit ───────────────
echo "Test 17: anatomy SizeMatrix rationale → pass"
setup_proj
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.spec.md" <<EOF
---
traits:
  - hasSizes
---
EOF
cat > "$TMP_PROJ/src/design-system/components/Foo/foo.anatomy.stories.tsx" <<EOF
// @anatomy-rationale:
//   SizeMatrix represented by Overview — the component has one fixed visual tier.
import type { StoryObj } from '@storybook/react-vite';
export const Overview = {};
EOF
run_hook "export const Representative = {};" "$TMP_PROJ/src/design-system/components/Foo/foo.stories.tsx"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 17 anatomy rationale credited"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 17 (exit=$EXIT, output=${STDOUT:0:240})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 17"
fi
teardown_proj

# 18) 同目錄的其他規格、原則頁及展示頁同名矩陣均不得補足本元件的設計規格。
setup_proj
DIR="$TMP_PROJ/src/design-system/components/Foo"
echo "# supplementary spec" > "$DIR/a.spec.md"
cat > "$DIR/foo.spec.md" <<EOF
---
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
---
EOF
cat > "$DIR/foo.principles.stories.tsx" <<EOF
export const ColorMatrix = {};
export const SizeMatrix = {};
export const StateBehavior = {};
EOF
cp "$DIR/foo.principles.stories.tsx" "$DIR/other.anatomy.stories.tsx"
run_hook "export const AllSizes = {};
export const Disabled = {};" "$DIR/foo.stories.tsx"
if [ "$EXIT" = 2 ] && [[ "$STDOUT" == *"hasSizes → 請在同名"* && "$STDOUT" == *"hasVariants → 請在同名"* && "$STDOUT" == *"hasInteractiveStates → 請在同名"* ]]; then
  echo "  PASS  Test 18 原則頁、展示頁、其他元件不得替代規格頁"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 18 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\\n  - Test 18"
fi
teardown_proj

# 19) OpenSnapshot 可隱藏，展示頁仍要有一個看得到的情境。
setup_proj
DIR="$TMP_PROJ/src/design-system/components/Foo"
cat > "$DIR/foo.spec.md" <<EOF
---
traits:
  - isOverlay
---
EOF
probe="export const OpenSnapshot = { tags: ['test-only'] };"
run_hook "$probe" "$DIR/foo.stories.tsx"
if [ "$EXIT" = 2 ] && [[ "$STDOUT" == *"展示頁至少需要一則"* ]]; then
  echo "  PASS  Test 19a 隱藏測試無法充當公開情境"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 19a (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\\n  - Test 19a"
fi
run_hook "export const ShareReport = {};
${probe}" "$DIR/foo.stories.tsx"
if [ "$EXIT" = 0 ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 19b 公開情境搭配隱藏快照"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 19b (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\\n  - Test 19b"
fi
teardown_proj

# 20) 合併或刪除之後，保留下來的情境必須仍能承接原本的用途。
setup_proj
DIR="$TMP_PROJ/src/design-system/components/Foo"
check_coverage() {
  local label=$1 traits=$2 content=$3 expected=${4:-}
  printf '%s\n' '---' "traits: [$traits]" '---' > "$DIR/foo.spec.md"
  run_hook "$content" "$DIR/foo.stories.tsx"
  if { [ -z "$expected" ] && [ "$EXIT" = 0 ] && [ -z "$STDOUT" ]; } ||
     { [ -n "$expected" ] && [ "$EXIT" = 2 ] && [[ "$STDOUT" == *"$expected"* ]]; }; then
    echo "  PASS  $label"; PASS=$((PASS+1))
  else
    echo "  FAIL  $label (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - $label"
  fi
}
check_coverage "20a 刪快照後剩下說明和關閉初值" isOverlay '
  // 右鍵選單沒有 defaultOpen
  export const Menu = { args: { defaultOpen: false }, render: () => <MenuDemo defaultOpen={false} /> }
' "isOverlay → missing"
check_coverage "20b 其他控制項的狀態不能代替開啟" isOverlay '
  export const Menu = { render: () => {
    const [checked, setChecked] = useState(true)
    return <MenuDemo checked={checked} />
  } }
' "isOverlay → missing"
check_coverage "20c 開啟狀態可由控制項傳入" isOverlay '
  export const Menu = { render: () => {
    const [shown, setShown] = React.useState<boolean>(true)
    return <MenuDemo open={shown} />
  } }
'
reason="// @story-trait-rationale: isInputLike -> InField — 表單內已示範如何更正輸入"
check_coverage "20d 引用的範例轉為隱藏" isInputLike "$reason
export const Basic = {}
export const InField = { tags: ['test-only'] }" "target export missing: InField"
check_coverage "20e 移除最後一個 trait 後還留著舊理由" "" "$reason
export const InField = {}" "trait not declared in spec: isInputLike"

# 21) 一組選項要真的畫在讀者看得到的範例裡，不看範例叫什麼名字。
group="import { FooGroup } from './foo-group'"
check_coverage "21a 別的名字的公開範例畫了一組" isSelectionMulti "$group
export const PickReports = { render: () => <FooGroup><Foo /></FooGroup> }"
check_coverage "21b 一組寫在範例共用的小元件裡" isSelectionMulti "$group
const Reports = () => <FooGroup />
export const PickReports = { render: () => <Reports /> }"
check_coverage "21c 只有隱藏的範例畫了一組" isSelectionMulti "$group
export const PickOne = { render: () => <Foo /> }
export const VerticalGroup = { tags: ['test-only'], render: () => <FooGroup /> }" "isSelectionMulti → missing"
check_coverage "21d 公開的和隱藏的各畫一組" isSelectionMulti "$group
export const PickReports = { render: () => <FooGroup><Foo /></FooGroup> }
export const VerticalGroup = { tags: ['test-only'], render: () => <FooGroup /> }"
check_coverage "21e 名字叫 Group，裡面只有一個" isSelectionMulti "$group
export const Group = { render: () => <Foo /> }" "isSelectionMulti → missing"
check_coverage "21f 說明版面用的分組不是元件" isSelectionMulti "import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
export const PickOne = { render: () => <ExampleGroup><Foo /></ExampleGroup> }" "isSelectionMulti → missing"
check_coverage "21g 只在註解裡提到" isSelectionMulti "$group
// 一組的寫法見 <FooGroup />
export const PickOne = { render: () => <Foo /> }" "isSelectionMulti → missing"

# 22) 輸入錯誤要真的畫在讀者看得到的範例裡，不看範例叫什麼名字。
check_coverage "22a 別的名字的公開範例畫出錯誤說明" isInputLike "export const ReturnForm = { render: () => <Field invalid><Foo /><FieldError>請填原因</FieldError></Field> }"
check_coverage "22b 操作步驟驗到欄位標成錯誤" isInputLike "export const ClosedDays = { play: async () => { await expect(input).toHaveAttribute('aria-invalid', 'true') } }"
check_coverage "22c 只有隱藏的範例畫出錯誤" isInputLike "export const Basic = { render: () => <Foo /> }
export const WithError = { tags: ['test-only'], render: () => <FieldError>請填原因</FieldError> }" "isInputLike → missing"
check_coverage "22d 名字叫 WithError，裡面沒有錯誤" isInputLike "export const WithError = { render: () => <Foo /> }" "isInputLike → missing"
check_coverage "22e 只驗到沒有標成錯誤" isInputLike "export const Basic = { play: async () => { await expect(input).not.toHaveAttribute('aria-invalid', 'true') } }" "isInputLike → missing"
check_coverage "22f 只有隱藏的範例，操作步驟驗到標成錯誤" isInputLike "export const Basic = { render: () => <Foo /> }
export const Typed = { tags: ['test-only'], play: async () => { await expect(input).toHaveAttribute('aria-invalid', 'true') } }" "isInputLike → missing"
teardown_proj

# ── Summary ─────────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════"
echo "  Results: $PASS PASS, $FAIL FAIL"
echo "════════════════════════════════════════"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED"; exit 1
fi
exit 0
