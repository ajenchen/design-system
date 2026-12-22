#!/bin/bash
# test_check_dynamic_tailwind_class.sh — 動態 Tailwind class 哨測試
# (2026-07-10 補 hook-test-coverage debt;hook 2026-07-09 建,anchor = h-table-row-${size} row 塌)
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_dynamic_tailwind_class.sh"
PASS=0; FAIL=0; FAILED_TESTS=""

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"

PROD_TSX="/Users/x/proj/packages/design-system/src/components/DataTable/data-table.tsx"

run_hook() {
  local file_path="$1"; local content="$2"
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg c "$content" \
    '{tool_name:"Edit", tool_input:{file_path:$fp, new_string:$c}}')
  STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >/dev/null 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null); rm -f "$STDERR"
}

expect_block() {
  local name="$1"
  if [ "$EXIT" = "2" ]; then echo "  PASS  $name"; PASS=$((PASS+1))
  else echo "  FAIL  $name (expected exit=2, got exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"; fi
}
expect_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then echo "  PASS  $name"; PASS=$((PASS+1))
  else echo "  FAIL  $name (expected silent exit=0, got exit=$EXIT, stderr=${STDERR_TEXT:+non-empty})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"; fi
}

# 1. POSITIVE:病根錨例 h-table-row-${size}(class 名含插值)→ BLOCK
run_hook "$PROD_TSX" 'const cls = `h-table-row-${size} flex`'
expect_block "1. h-table-row-\${size} → BLOCK"

# 2. POSITIVE:間距 utility gap-${g} → BLOCK
run_hook "$PROD_TSX" 'const cls = `flex gap-${g}`'
expect_block "2. gap-\${g} → BLOCK"

# 3. NEGATIVE:正解 literal map → silent
run_hook "$PROD_TSX" "const cls = { sm: 'h-table-row-sm', md: 'h-table-row-md', lg: 'h-table-row-lg' }[size]"
expect_silent "3. literal class 對照表 → silent"

# 4. NEGATIVE:arbitrary value 內插值(是值不是 class 名)→ silent
run_hook "$PROD_TSX" 'const cls = `h-[calc(100%_-_${offset}px)]`'
expect_silent "4. h-[calc(\${x})] arbitrary → silent"

# 5. NEGATIVE:var() 內插值 → silent
run_hook "$PROD_TSX" 'const cls = `w-[var(--col-${i})]`'
expect_silent "5. w-[var(--x-\${i})] → silent"

# 6. NEGATIVE:色彩 utility 不在 scope(hook 只鎖尺寸/間距)→ silent
run_hook "$PROD_TSX" 'const cls = `text-${color}`'
expect_silent "6. text-\${color}(非尺寸間距)→ silent"

# 7. NEGATIVE:escape 註解 → silent
run_hook "$PROD_TSX" 'const cls = `size-${px}` // @dynamic-tailwind-allow: 傳給 canvas 非 class'
expect_silent "7. @dynamic-tailwind-allow escape → silent"

# 7b / 7c(2026-11-27 r72):豁免要冒號 + 理由;只寫標記或只寫冒號 → 照擋
run_hook "$PROD_TSX" 'const cls = `size-${px}` // @dynamic-tailwind-allow'
expect_block "7b. 沒冒號沒理由的 @dynamic-tailwind-allow → BLOCK"
run_hook "$PROD_TSX" 'const cls = `size-${px}` // @dynamic-tailwind-allow:   '
expect_block "7c. 空理由的 @dynamic-tailwind-allow: → BLOCK"

# 7d–7g(BL-317):註解裡的說明文字與 CSS 自訂屬性名都不是 class;同一份內容真的有動態 class 時照擋、只列那一行
run_hook "$PROD_TSX" '  // 舊 `h-table-row-${size}` 模板字串 Tailwind 靜態掃描看不到
const cls = ROW[size]'
expect_silent "7d. 註解裡提到動態 class → silent"
run_hook "$PROD_TSX" 'const token = `--item-gap-label-desc-${mode}${size}`'
expect_silent "7e. CSS 自訂屬性名 → silent"
run_hook "$PROD_TSX" '  // 舊 `h-table-row-${size}` 說明
const token = `--item-gap-label-desc-${mode}`
const cls = `h-table-row-${size}`'
expect_block "7f. 同一份裡真的動態 class → 照擋"
if printf '%s' "$STDERR_TEXT" | grep -qE '^    [12]:'; then EXIT=1; STDERR_TEXT='註解行或 token 名那行也被列出來'; else EXIT=0; STDERR_TEXT=''; fi
expect_silent "7g. 只列真的那一行"

# 8. NEGATIVE:非 production path(tests/)→ silent
run_hook "/Users/x/proj/scripts/gen-something.mjs" 'const cls = `h-${x}`'
expect_silent "8. 非 tsx production path → silent"

# 9.(2026-12-06,BL-153)產品登記過的共用層 packages/<名>/src 同 app 的 src;沒登記 = 不在範圍(對照組)
SHARED_TSX="$TMP_DIR/packages/ui/src/Toolbar.tsx"
mkdir -p "$TMP_DIR/packages/ui/src" "$TMP_DIR/governance"
run_hook "$SHARED_TSX" 'const cls = `flex gap-${g}`'
expect_silent "9a. 沒登記的 packages/ui → silent(對照組)"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook "$SHARED_TSX" 'const cls = `flex gap-${g}`'
expect_block "9b. 登記過的共用層 gap-\${g} → BLOCK"
rm -rf "$TMP_DIR/packages" "$TMP_DIR/governance"

# 10.(2026-12-22)顏色 / 框 / 圓角 / 陰影拼接一樣掃不到;一般字串(id、檔名、CSS 變數)不算
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <p className={`text-body bg-${tone}-subtle`}>付款失敗</p>'
expect_block "10a. className 裡 bg-\${tone}-subtle → BLOCK"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const cls = cn("flex", `rounded-${size}`)'
expect_block "10b. cn() 裡 rounded-\${size} → BLOCK"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const id = `text-${row.id}`; const file = `border-${n}.svg`'
expect_silent "10c. 一般字串 text-\${id} → silent"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <p className={`text-body ${TONE[tone]}`} id={`p-x`}>x</p>'
expect_silent "10d. 整個 class 從對照表取 → silent"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <section className={`flex bg-canvas${open ? " h-full" : ""}`}>x</section>'
expect_block "10e. class 緊黏插值,Tailwind 一樣讀不到(要先空一格) → BLOCK"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <section className={`flex bg-canvas ${open ? "h-full" : ""}`}>x</section>'
expect_silent "10f. 插值前空一格 → silent"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <li className="text-body" key={`text-${id}`} id={`border-${id}`} data-testid={`bg-${id}`}>x</li>'
expect_silent "10g. 同一行有 className,樣板字串是 key / id / data-testid → silent"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <li key={`text-${id}`} className={`text-${tone}`}>x</li>'
expect_block "10h. 同一行兩個都有,className 裡那個照擋 → BLOCK"
run_hook "/Users/x/proj/apps/web/src/App.tsx" 'const a = <p className={cn(
  "flex",
  `bg-${tone}-subtle`,
)}>x</p>'
expect_block "10i. className 跨行 → BLOCK"

# 2026-12-22:識別字不是 class
run_hook "$PROD_TSX" 'const row = { id: `p-${i}`, label }'
expect_silent "FB1. 物件的 id: 樣板字串 → silent"
run_hook "$PROD_TSX" 'return <li key={`w-${i}`} data-testid={`h-${i}`}>{x}</li>'
expect_silent "FB2. key / data-testid → silent"
run_hook "$PROD_TSX" 'return <li key={`w-${i}`} className={`gap-${g}`}>{x}</li>'
expect_block "FB3. 同一行 key 之外的 className 照擋(FB2 的另一面)"
run_hook "$PROD_TSX" 'const sizeKey = `h-table-row-${size}`'
expect_block "FB4. 變數名叫 …Key 不代表值是識別字 → BLOCK"
run_hook "$PROD_TSX" 'const cls = open ? id : `gap-${g}`'
expect_block "FB5. 三元式的另一邊 → BLOCK"
run_hook "$PROD_TSX" 'const rows = items.map((x, i) => ({
  rowId: `p-${i}`,
  label: x }))
const cell = <Cell rowKey={`w-${i}`} />'
expect_silent "FB6. 物件欄位 rowId: 與屬性 rowKey= → silent"

# 2026-12-22(BL-836):var( 與中括號只放過它包住的那個 class,不是整行
run_hook "$PROD_TSX" 'const a = <div className={`h-${x} px-[var(--layout-space-loose)]`}>x</div>'
expect_block "VR1. 同一行另有 px-[var(…)],h-\${x} 照擋"
run_hook "$PROD_TSX" 'const a = <div className={`px-[var(--layout-space-loose)] h-${x}`}>x</div>'
expect_block "VR2. 順序反過來也照擋"
run_hook "$PROD_TSX" 'const a = <div className={`bg-${tone}-subtle w-[calc(100%-${gap}px)]`}>x</div>'
expect_block "VR3. 底色 class 旁邊有任意值,底色照擋"
run_hook "$PROD_TSX" 'const a = <div className={cn([`gap-${g}`, "flex"])}>x</div>'
expect_block "VR4. cn([…]) 陣列裡的 class 照擋"
run_hook "$PROD_TSX" 'const a = <div style={{ width: `var(--w-${size})` }} className={`gap-${g}`}>x</div>'
expect_block "VR5. 同一行 style 有 var(…),className 照擋"
run_hook "$PROD_TSX" 'const a = <div className={`h-[var(--row-h-${size})] w-[calc(100%-var(--w-${x}))] px-[max(1px,theme(spacing.p-${n}))]`}>x</div>'
expect_silent "VR6. 插值都在任意值裡 → silent"
run_hook "$PROD_TSX" 'const cell = cache[`w-${id}`]; const ids = [`p-${a}`, `p-${b}`]'
expect_silent "VR7. 索引與識別字陣列不是 class → silent"
run_hook "$PROD_TSX" 'const cell = cache[`w-${id}`]; const cls = `h-${x}`'
expect_block "VR8. 同一行索引之外的 class 照擋(VR7 的另一面)"
run_hook "$PROD_TSX" 'const a = <div className={gaps[`gap-${g}`]}>x</div>'
expect_silent "VR9. className 裡查對照表的 key → silent(另一面 = VR4)"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; fi
exit 0
