#!/bin/bash
# Tests for check_tailwind_wildcard_in_docs.sh(P0 BLOCKER,2026-05-28 beta.27 anchor)
#
# Hook 規則(PreToolUse,Edit | Write | MultiEdit):
#   - tool_input.file_path 必匹配 \.(md|spec\.md|sh|ts|tsx|css|json)$ 才檢查(其餘 silent)
#   - content 取自 tool_input.new_string // tool_input.content
#   - content 含 `@tailwind-wildcard-allow:` escape comment → silent
#   - 偵測 anti-pattern:CSS var() 名含 `*` / `/` enumeration placeholder
#     regex: var\(--[a-z][a-z0-9-]*[\*/]+[a-z0-9-]*\)
#     命中 → exit 2 + stderr cite「TAILWIND v4 WILDCARD-IN-DOCS BLOCKER」
#   - 非 Edit/Write/MultiEdit tool → silent
#   - 空 content → silent
#
# 此 hook 不寫 state file(除 _log-fire.sh fire log);仍 override GOVERNANCE_PROJECT_DIR
# 指向 TMP_DIR 以免污染 repo .claude/logs/。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_tailwind_wildcard_in_docs.sh"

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

# isolate any fire-log writes into TMP_DIR(不污染 repo logs)
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"

# run_hook <tool_name> <file_path> <content>
# 預設用 tool_input.content;Edit-shape(new_string)由 run_hook_edit 處理
run_hook() {
  local tool="$1"; local file_path="$2"; local content="$3"
  local payload
  payload=$(jq -n \
    --arg t "$tool" --arg fp "$file_path" --arg c "$content" \
    '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:{file_path:$fp, content:$c}}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

# run_hook_edit <file_path> <new_string> — Edit-shape payload(tool_input.new_string)
run_hook_edit() {
  local file_path="$1"; local new_string="$2"
  local payload
  payload=$(jq -n \
    --arg fp "$file_path" --arg ns "$new_string" \
    '{hook_event_name:"PreToolUse", tool_name:"Edit", tool_input:{file_path:$fp, new_string:$ns}}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

expect_block() {
  local name="$1"; local needle="${2:-TAILWIND v4 WILDCARD-IN-DOCS BLOCKER}"
  if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected BLOCK exit=2 + '$needle', got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent exit=0, got exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_tailwind_wildcard_in_docs tests ==="

# ──────────────────────────────────────────────────────────────
# POSITIVE cases — SHOULD BLOCK(real violation,guards over-narrow regex / M34)
# ──────────────────────────────────────────────────────────────

# P1. var(--X-*) wildcard placeholder in a .md doc → BLOCK
run_hook "Write" "/repo/packages/design-system/src/tokens/elevation.spec.md" \
  'Use \`shadow-[var(--elevation-*)]\` for any elevation level.'
expect_block "P1. var(--elevation-*) in .spec.md → BLOCK"

# P2. var(--field-height-*) in a .ts file → BLOCK
run_hook "Write" "/repo/src/foo.ts" \
  'const note = "var(--field-height-*) maps to sm/md/lg";'
expect_block "P2. var(--field-height-*) in .ts → BLOCK"

# P3. var(--layout-space-*) in a .tsx comment → BLOCK
run_hook "Write" "/repo/src/Foo.tsx" \
  '// height token: var(--layout-space-*)'
expect_block "P3. var(--layout-space-*) in .tsx → BLOCK"

# P4. Edit-shape payload (tool_input.new_string) → BLOCK
run_hook_edit "/repo/notes.md" 'docs: var(--elevation-*) shorthand'
expect_block "P4. Edit new_string var(--elevation-*) → BLOCK"

# P5. MultiEdit tool also in scope → BLOCK
run_hook "MultiEdit" "/repo/a.css" '.x { box-shadow: var(--elevation-*); }'
expect_block "P5. MultiEdit var(--elevation-*) in .css → BLOCK"

# P6. single-slash enumeration var(--a/b) → BLOCK (regex covers single slash)
run_hook "Write" "/repo/b.md" 'token var(--elevation-100/200) shorthand'
expect_block "P6. var(--elevation-100/200) single-slash → BLOCK"

# P7. TWO-slash enumeration var(--elevation-100/200/300) → SHOULD BLOCK
#     Hook header L7/L51/L57 explicitly cites this exact form as a target
#     anti-pattern("var(--elevation-100/200/300) → var(--elevation-N)").
#     This asserts the hook's DOCUMENTED intent. If the regex misses it,
#     this case (correctly) fails and surfaces an over-narrow-regex bug.
run_hook "Write" "/repo/c.spec.md" 'elevation enum: var(--elevation-100/200/300)'
expect_block "P7. var(--elevation-100/200/300) two-slash enum → BLOCK (documented intent)"

# ──────────────────────────────────────────────────────────────
# NEGATIVE cases — SHOULD NOT BLOCK(clean/near-miss,guards over-broad regex / M34)
# ──────────────────────────────────────────────────────────────

# N1. legit concrete token var(--elevation-100) — no wildcard → silent
run_hook "Write" "/repo/ok.css" '.card { box-shadow: var(--elevation-100); }'
expect_silent "N1. concrete var(--elevation-100) → silent"

# N2. math-notation replacement (the prescribed fix) → silent
run_hook "Write" "/repo/ok.spec.md" 'use var(--elevation-N) N∈{100,200}'
expect_silent "N2. var(--elevation-N) math notation → silent"

# N3. near-miss: Tailwind fraction utility w-1/2 (slash NOT inside var()) → silent
run_hook "Write" "/repo/ok.tsx" '<div className="w-1/2 h-full" />'
expect_silent "N3. w-1/2 fraction utility (slash outside var) → silent"

# N4. near-miss: calc with division (slash NOT inside a var name) → silent
run_hook "Write" "/repo/ok.css" '.x { width: calc(100% / 3); padding: var(--space-2); }'
expect_silent "N4. calc(100% / 3) division → silent"

# N5. near-miss: aspect-ratio 16/9 (bare slash, no var) → silent
run_hook "Write" "/repo/ok.css" '.media { aspect-ratio: 16/9; }'
expect_silent "N5. aspect-ratio 16/9 → silent"

# N0. 反例就寫在這支測試裡:自己的測試檔不判;別支的測試檔照判
run_hook "Write" "/repo/packages/design-system/ds-canonical/hooks/tests/test_check_tailwind_wildcard_in_docs.sh" 'x var(--elevation-*)'
expect_silent "N0a. 自己的測試檔 → silent"
run_hook "Write" "/repo/packages/design-system/ds-canonical/hooks/tests/test_other.sh" 'x var(--elevation-*)'
expect_block "N0b. 別支的測試檔 → BLOCK"

# N6. escape clause present → silent even with real wildcard
run_hook "Write" "/repo/escaped.md" \
  'token var(--elevation-*) here // @tailwind-wildcard-allow: documenting raw token form'
expect_silent "N6. @tailwind-wildcard-allow escape → silent"

# N6b / N6c(2026-11-27 r72):只寫冒號、或冒號後只剩 md 註解收尾 → 照擋(理由必填)
run_hook "Write" "/repo/escaped.md" \
  'token var(--elevation-*) here // @tailwind-wildcard-allow:'
expect_block "N6b. 空理由的 @tailwind-wildcard-allow: → BLOCK"
run_hook "Write" "/repo/escaped.md" \
  'token var(--elevation-*) here <!-- @tailwind-wildcard-allow: -->'
expect_block "N6c. 冒號後只剩 --> 的 @tailwind-wildcard-allow: → BLOCK"

# N7. out-of-scope file extension (.txt) → silent even with wildcard
run_hook "Write" "/repo/raw.txt" 'var(--elevation-*) shorthand'
expect_silent "N7. .txt out-of-scope extension → silent"

# N8. non-Edit/Write tool (Read) → silent
run_hook "Read" "/repo/x.md" 'var(--elevation-*)'
expect_silent "N8. tool=Read out-of-event → silent"

# N9. empty content → silent
run_hook "Write" "/repo/empty.md" ''
expect_silent "N9. empty content → silent"

# ──────────────────────────────────────────────────────────────
# W 段(BL-318 W1–W5,2026-12-11):範圍 = 會被 Tailwind 掃到的地方。路徑要落在專案根(GOVERNANCE_PROJECT_DIR)底下才算得出
# 相對路徑,所以這段用 $TMP_DIR/… 當檔名;上面 /repo/… 的格在專案外 → 照判(行為不變)。
# 每組兩面:誤判那格(綠)與同一處的真違規(紅)。
# ──────────────────────────────────────────────────────────────
PROJ="$(cd "$TMP_DIR" && pwd -P)"
run_hook "Write" "$PROJ/packages/design-system/src/tokens/motion/motion.spec.md" '延遲分三檔:`var(--motion-delay-*)`'
expect_silent "W1. DS src 的 .spec.md(src/globals.css source(none)、@source 只收 ts/tsx/jsx/js)→ silent"
run_hook "Write" "$PROJ/packages/design-system/ds-changes.json" '{"note":"token var(--color-*) 改名"}'
expect_silent "W2. DS 套件根的 .json(ds-changes.json)→ silent"
run_hook "Write" "$PROJ/packages/design-system/src/components/Tabs/tabs.css" \
  $'/* 高度吃 var(--tab-height-*) 三檔 */\n.tab { height: var(--tab-height-md); }'
expect_silent "W3. .css 的註解裡寫 var(--tab-height-*) → silent(註解不進輸出)"
run_hook "Write" "$PROJ/packages/design-system/src/components/Tabs/tabs.css" \
  $'/* 高度 */\n.tab { height: var(--tab-height-*); }'
expect_block "W3r. 同一支 .css 的宣告裡寫 var(--tab-height-*) → BLOCK(真的無效 CSS)"
run_hook "Write" "$PROJ/packages/design-system/src/components/Tabs/tabs.css" \
  $'/* @tailwind-wildcard-allow: 文件範例 */\n.tab { height: var(--tab-height-*); }'
expect_silent "W3e. .css 豁免標記寫在註解裡 → 對原文判,silent"
# 註解記號在字串裡(BL-837):'../src/*.tsx' 的 /* 不是註解開頭;CSS 也沒有 // 註解
run_hook "Write" "$PROJ/apps/web/src/app.css" \
  $'@source \'../src/*.tsx\';\n.tab { height: var(--tab-height-*); }\n/* 說明 */'
expect_block "W3s. 字串裡有註解記號、違規在後面 → BLOCK"
run_hook "Write" "$PROJ/apps/web/src/app.css" \
  $'@source \'../src/*.tsx\';\n/* 高度吃 var(--tab-height-*) */\n.tab { height: var(--tab-height-md); }'
expect_silent "W3t. 字串裡有註解記號、後面真的註解裡才寫 → silent"
run_hook "Write" "$PROJ/apps/web/src/app.css" \
  $'.tab { color: red; // height: var(--tab-height-*);\n}'
expect_block "W3u. .css 的 // 不是註解 → BLOCK"
run_hook "Write" "$PROJ/packages/design-system/src/tokens/foo.ts" 'const note = "var(--field-height-*)"'
expect_block "W4r. DS src 的 .ts(@source 會掃)→ BLOCK"
run_hook "Write" "$PROJ/packages/design-system/ds-canonical/skills/demo/SKILL.md" '用 `var(--elevation-*)`'
expect_block "W5r. ds-canonical 的 .md(會投影進產品 repo、被自動偵測掃到)→ BLOCK"
run_hook "Write" "$PROJ/packages/design-system/CLAUDE.md" '用 `var(--elevation-*)`'
expect_block "W6r. DS 套件根的 .md(產品 repo 會連結過去)→ BLOCK"
run_hook "Write" "$PROJ/apps/web/docs/notes.md" '用 `var(--elevation-*)`'
expect_block "W7r. 產品 app 的 .md(@import 'tailwindcss' 自動偵測會掃)→ BLOCK"

# ──────────────────────────────────────────────────────────────
# S 段:W1 / W2 的前提(這些入口不掃 .md / .json)寫在入口檔裡;入口改了,這裡紅,提醒回頭改 hook 的範圍。
# ──────────────────────────────────────────────────────────────
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd -P)"
premise_ok=1
premise_why=""
if ! grep -qE '^@import "tailwindcss" source\(none\);' "$REPO_ROOT/src/globals.css" 2>/dev/null; then
  premise_ok=0; premise_why="${premise_why} src/globals.css 不再是 source(none);"
fi
for entry in src/globals.css apps/template/src/globals.css; do
  [ -f "$REPO_ROOT/$entry" ] || { premise_ok=0; premise_why="${premise_why} 找不到 $entry;"; continue; }
  # `@source not` 只會少掃、不會多掃,不影響前提;其餘每一行照判
  source_lines=$(grep -E '^@source ' "$REPO_ROOT/$entry" | grep -vE '^@source not ')
  [ -n "$source_lines" ] || { premise_ok=0; premise_why="${premise_why} $entry 沒有 @source;"; continue; }
  while IFS= read -r line; do
    exts=$(printf '%s' "$line" | sed -nE 's/.*\*\.\{([a-z,]+)\}.*/\1/p')
    [ -n "$exts" ] || { premise_ok=0; premise_why="${premise_why} $entry 的 @source 不是 *.{副檔名} 形式:$line;"; continue; }
    for ext in $(printf '%s' "$exts" | tr ',' ' '); do
      case "$ext" in ts|tsx|js|jsx) ;; *) premise_ok=0; premise_why="${premise_why} $entry 的 @source 收了 .$ext;" ;; esac
    done
  done <<< "$source_lines"
done
readme_source=$(grep -E "^@source '\.\./node_modules/@qijenchen/design-system/" "$REPO_ROOT/packages/design-system/README.md" | head -1)
case "$readme_source" in
  *'/src/**/*.{js,ts,jsx,tsx}'"';") ;;
  *) premise_ok=0; premise_why="${premise_why} README Quick start 的 @source 不再只收 js/ts/jsx/tsx:${readme_source:-<沒找到>};" ;;
esac
if [ "$premise_ok" = 1 ]; then
  echo "  PASS  S1. 前提:DS 根建置 source(none) + 各入口 @source 只收 ts/tsx/jsx/js"; PASS=$((PASS+1))
else
  echo "  FAIL  S1. 前提變了(W1 / W2 的豁免要重看):$premise_why"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - S1. premise"
fi

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
