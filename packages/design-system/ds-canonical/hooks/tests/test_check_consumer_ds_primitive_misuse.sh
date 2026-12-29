#!/bin/bash
# 2026-06-11 payload 正交化:合併檔跑全規則,payload 須對非受測規則 clean(合併前真系統行為相同 — 另一 hook 同樣會攔)
# 2026-06-11 repoint:check_consumer_ds_primitive_misuse.sh 已合併進 check_consumer_app_invariants.sh(prune merge;測試 payload 不變 = 行為等價驗證)
# Tests for check_consumer_app_invariants.sh(P0 BLOCKER,2026-05-27 user verbatim
# 「做產品真的要能使用跟 ds repo 一模一樣的元件」)
#
# Hook 契約(PreToolUse,tool=Edit|Write|MultiEdit):
#   - Scope:tool_input.file_path 必匹配 `/(apps|consumer)/.*\.(tsx|ts)$`
#            (Claude Code 永遠傳 absolute path → leading slash 前綴 apps/consumer)
#            排除 `packages/design-system/src/` + `node_modules/`
#   - Content:tool_input.new_string // tool_input.content
#   - 行級放行:`@ds-misuse-allow: <理由>` 只管同一行或緊接的下一行(7 起)
#   - Consumer anti-patterns include bare RadioGroupItem / placeholder-only LinkInput / closed
#     overlay stories / token bypasses. One-column DataTable and CircularProgress's
#     numeric size API is intentionally allowed and has explicit 16/20/32/48 canonical contexts.
#   - BLOCKER:exit 2 + stderr 含 "CONSUMER-DS-PRIMITIVE-MISUSE BLOCKER"
#   - 非觸發 tool / out-of-scope path / 空 content → silent exit 0
#
# Broad-vs-narrow symmetry(M34):每 pattern 同時測 fire(over-narrow guard)
# + near-miss(over-broad guard,canonical 用法不可誤攔)。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_consumer_app_invariants.sh"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

# Override GOVERNANCE_PROJECT_DIR so _log-fire.sh 寫進 TMP_DIR,不污染 repo .claude/logs/
TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"
mkdir -p "$TMP_DIR/node_modules"
ln -s "$(cd "$SCRIPT_DIR/../../../../.." && pwd -P)/node_modules/typescript" "$TMP_DIR/node_modules/typescript"

# 真實契約:Claude Code 傳 absolute path。Consumer app prod tsx / story tsx 各一條 base。
PROD_TSX="/Users/x/proj/apps/web/src/App.tsx"
PROD_TS="/Users/x/proj/apps/web/src/data.ts"
STORY_TSX="/Users/x/proj/apps/web/src/Demo.stories.tsx"

run_hook() {
  local file_path="$1"; local content="$2"; local tool="${3:-Write}"
  local payload
  if [ "$tool" = "Edit" ]; then
    # Edit 走 new_string field
    payload=$(jq -n --arg fp "$file_path" --arg c "$content" --arg t "$tool" \
      '{tool_name:$t, tool_input:{file_path:$fp, new_string:$c}}')
  else
    payload=$(jq -n --arg fp "$file_path" --arg c "$content" --arg t "$tool" \
      '{tool_name:$t, tool_input:{file_path:$fp, content:$c}}')
  fi
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null); STDOUT_TEXT=$(cat "$STDOUT" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

expect_block() {
  local name="$1"; local needle="${2:-CONSUMER-DS-PRIMITIVE-MISUSE BLOCKER}"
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
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT$STDOUT_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent exit=0, got exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_consumer_ds_primitive_misuse tests ==="

# ── Scope / event gating(NEGATIVE: should NOT fire)──────────────────────────

# 1. 非觸發 tool(Read)→ silent
payload_read=$(jq -n --arg fp "$PROD_TSX" '{tool_name:"Read", tool_input:{file_path:$fp}}')
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
printf '%s' "$payload_read" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$STDERR" 2>/dev/null); STDOUT_TEXT=$(cat "$STDOUT" 2>/dev/null); rm -f "$STDOUT" "$STDERR"
expect_silent "1. tool=Read → skip"

# 2. Out-of-scope path(DS internal src)→ silent,即使含 anti-pattern
run_hook "/Users/x/proj/packages/design-system/src/Foo.tsx" '<DS.Empty title="無資料" />'
expect_silent "2. packages/design-system/src/ → skip (DS internal)"

# 3. Out-of-scope path(node_modules)→ silent
run_hook "/Users/x/proj/node_modules/@qijenchen/design-system/apps/Foo.tsx" '<DS.Empty title="x" />'
expect_silent "3. node_modules/ → skip"

# 4. Non-consumer path(repo src/ 無 apps|consumer 前綴)→ silent
run_hook "/Users/x/proj/src/lib/util.tsx" '<DS.Empty title="x" />'
expect_silent "4. 非 apps/consumer path → skip"

# 5. 空 content → silent
run_hook "$PROD_TSX" ""
expect_silent "5. empty content → skip"

# 6. Clean innocuous consumer tsx → silent
run_hook "$PROD_TSX" 'export const Card = () => <div className="p-4"><h2>Hello</h2></div>'
expect_silent "6. clean innocuous consumer tsx → silent"

# ── Global escape(NEGATIVE)───────────────────────────────────────────────────

# 7. @ds-misuse-allow escape 即使含 anti-pattern → silent
run_hook "$PROD_TSX" '// @ds-misuse-allow: legacy migration draft
<DS.Empty title="無資料" />'
expect_silent "7. @ds-misuse-allow escape → silent"

# 7b–7l 只放行寫了理由的那一處(以前一句標記放行整個檔)
run_hook "$PROD_TSX" 'export const A = () => <>
  <p className="text-[#111]">報價</p> {/* @ds-misuse-allow: 對外報價單的列印色票 */}
  <p style={{ color: "#222" }}>小計</p>
  <p style={{ color: "#333" }}>合計</p> {/* @ds-misuse-allow: 對外報價單的列印色票 */}
</>'
expect_block "7b. 同檔一行有理由、一行沒有 → 只指名沒有的第 3 行" 'style={{ … }} 寫死色值(第 3 行)'
case "$STDERR_TEXT" in *'bg-[#hex]'*) echo "  FAIL  7c. 有理由的第 2 行不該再報"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 7c" ;; *) echo "  PASS  7c. 有理由的第 2 行不報"; PASS=$((PASS+1)) ;; esac
run_hook "$PROD_TSX" '// @ds-misuse-allow: 對外報價單的列印色票
import * as React from "react"
export const A = () => <p className="text-[#111]">報價</p>'
expect_block "7d. 寫在檔頭、隔了一行 → 照擋" '硬寫色值/字級/shadow'
for blank in '' ' 暫時' ' ————————————'; do
  run_hook "$PROD_TSX" "// @ds-misuse-allow:$blank
export const A = () => <p className=\"text-[#111]\">報價</p>"
  expect_block "7e. 理由空白或太短「$blank」→ 照擋" '硬寫色值/字級/shadow'
done
run_hook "$PROD_TSX" 'export const A = () => <>
  {/* @ds-misuse-allow: 對外報價單的列印色票 */}
  <p
    className="text-body"
    style={{ color: "#111" }}
  >報價</p>
  <p>小計</p>
</>'
expect_silent "7f. 標籤跨行,理由寫在它的上一行 → silent"
run_hook "$PROD_TSX" 'export const A = () => <>
  {/* @ds-misuse-allow: 對外報價單的列印色票 */}
  <p
    className="text-body"
  ><b style={{ color: "#111" }}>報價</b></p>
</>'
expect_block "7g. 放行的標籤裡面另一個元素 → 照擋" '第 5 行'
run_hook "$PROD_TSX" 'export const A = () => <>
  {/* @ds-misuse-allow: 對外報價單的列印色票 */}
  <Popover
    content={
      <div>
        <p style={{ color: "#111" }}>甲</p>
      </div>
    }
    style={{ color: "#222" }}
  >x</Popover>
</>'
expect_block "7g2. 放行的標籤,屬性裡另外寫的元素 → 照擋,只指名它那一行" '寫死色值(第 6 行)'
run_hook "$PROD_TS" '// @ds-misuse-allow: 比對反引號,不是介面上的資料表
export const TICK = "`"
export const BODY = "<table><thead><tr><th>項目</th></tr></thead></table>"
export const OTHER = `x`'
expect_block "7h2. 放行的那一行有單獨一個反引號的字串 → 下一行照擋" '<table>'
run_hook "$PROD_TS" '// @ds-misuse-allow: 文件內文的 HTML,不是介面上的資料表
export const BODY = `<table>
<thead><tr><th>項目</th></tr></thead></table>`
export const N = 1'
expect_silent "7h. 模板字串跨行,理由寫在它的上一行 → silent"
run_hook "$PROD_TS" '// @ds-misuse-allow: 文件內文的 HTML,不是介面上的資料表
export const BODY = `<table><thead><tr><th>項目</th></tr></thead></table>`
export const NEXT = `<table><thead><tr><th>項目</th></tr></thead></table>`'
expect_block "7i. 下一個字串沒有理由 → 照擋" '<table>'
run_hook "$PROD_TSX" '/* @ds-misuse-allow: 對外報價單的列印色票,
   跟紙本一致 */
export const A = () => <p className="text-[#111]">報價</p>'
expect_silent "7j. 理由寫了兩行的區塊註解 → silent"
run_hook "$PROD_TSX" 'export const A = () => <RadioGroup>
  <SelectionItem className="text-[#111]" control={x} /> {/* @ds-misuse-allow: 對外報價單的列印色票 */}
  <RadioGroupItem value="mail" />
</RadioGroup>'
expect_silent "7k. 放行的那一行同時是別條規則的依據 → 不冒出新的違規"
run_hook "$PROD_TSX" 'export const A = () => <p className="text-[#111]" title="// @ds-misuse-allow: 對外報價單的列印色票">報價</p>'
expect_block "7l. 標記寫在字串裡 → 照擋" '硬寫色值/字級/shadow'

# ── CircularProgress numeric public API(over-broad regression)───────────────

# 8. Default literal is a valid explicit value → silent
run_hook "$PROD_TSX" 'export const L = () => <DS.CircularProgress size={24} />'
expect_silent "8. <CircularProgress size={24}> public API → silent"

# 9. Standalone composition size from the component spec → silent
run_hook "$PROD_TSX" 'export const L = () => <DS.CircularProgress size={48} />'
expect_silent "9. <CircularProgress size={48}> standalone composition → silent"

# 9b. Multiline JSX must remain allowed; flattening must not revive the retired false-positive.
run_hook "$PROD_TSX" 'export const L = () => (
  <DS.CircularProgress
    variant="blue"
    size={48}
  />
)'
expect_silent "9b. 多行 <CircularProgress size={48}> public API → silent"

# ── P2 RadioGroupItem(broad-vs-narrow symmetry)───────────────────────────────

# 10. POSITIVE:RadioGroupItem 裸用,無 SelectionItem 無 label → BLOCK
run_hook "$PROD_TSX" 'export const R = () => <DS.RadioGroupItem value="a" />'
expect_block "10. P2 bare <RadioGroupItem> → BLOCK"

# 11. NEGATIVE:RadioGroupItem wrap 進 SelectionItem(canonical)→ silent
run_hook "$PROD_TSX" 'export const R = () => <DS.SelectionItem control={<DS.RadioGroupItem value="a" />} label="選項 A" />'
expect_silent "11. P2 nearmiss <SelectionItem control={<RadioGroupItem>}> → silent"

# 11b. DataTable column count is business schema,not a misuse heuristic.
run_hook "$PROD_TSX" 'export const T = () => <DS.DataTable columns={[{ accessorKey: "name", header: "名稱" }]} data={rows} />'
expect_silent "11b. one-column <DataTable> is valid → silent"

# ── P4 LinkInput(broad-vs-narrow symmetry)────────────────────────────────────

# 12. POSITIVE:LinkInput placeholder-only(無 value)→ BLOCK
run_hook "$PROD_TSX" 'export const L = () => <DS.LinkInput placeholder="https://example.com" />'
expect_block "12. P4 <LinkInput placeholder-only> → BLOCK"

# 13. NEGATIVE:LinkInput 有 value prop(canonical link/edit pattern)→ silent
run_hook "$PROD_TSX" 'export const L = () => <DS.LinkInput placeholder="https://example.com" value={url} onChange={setUrl} />'
expect_silent "13. P4 nearmiss <LinkInput value={url}> → silent"

# ── P6 overlay(.stories.tsx scope-gated;prod tsx 不攔)────────────────────────

# 17. POSITIVE:story 用非模態浮層、沒有開啟狀態 → BLOCK
# 標記要指到真的存在的範例(0.1.0-beta.168 BL-715 起驗目標;舊夾具 x.stories.tsx#Default 不存在、\n 是字面值黏在 export 名後面)
P6_BASE='// @story-baseline: @qijenchen/design-system/components/Dialog/dialog.stories.tsx#Default'
for overlay in Popover Tooltip DropdownMenu; do
  run_hook "$STORY_TSX" "$P6_BASE
export const S = () => <DS.$overlay><DS.${overlay}Content>內容</DS.${overlay}Content></DS.$overlay>"
  expect_block "17. P6 story <$overlay> 無 defaultOpen → BLOCK" "Story uses <$overlay> without defaultOpen"
done

# 17b. NEGATIVE:模態浮層要讀者操作後才開(story-rules.md「預設開啟的模態浮層 story」;BL-818)→ 關著的 Dialog / Sheet 不擋
for overlay in Dialog Sheet; do
  run_hook "$STORY_TSX" "$P6_BASE
export const S = () => <DS.$overlay><DS.${overlay}Content>內容</DS.${overlay}Content></DS.$overlay>"
  expect_silent "17b. P6 story 關著的模態 <$overlay> → silent"
done

# 17c–17g. 寫入後的 Edit 只收到片段(BL-818):開啟狀態在磁碟上的整檔裡就不擋,整檔也沒有、或只在註解裡提到照擋
P6_DISK_STORY="$TMP_DIR/apps/web/src/P6.stories.tsx"; mkdir -p "$(dirname "$P6_DISK_STORY")"
run_p6_edit() { # $1 = 磁碟上的整檔 $2 = 這次的片段 $3 = 事件 $4 = 工具
  printf '%s\n' "$1" > "$P6_DISK_STORY"
  STDERR_TEXT=$(jq -n --arg fp "$P6_DISK_STORY" --arg c "$2" --arg e "$3" --arg t "${4:-Edit}" \
    '{hook_event_name:$e,tool_name:$t,tool_input:{file_path:$fp,new_string:$c}}' | bash "$HOOK" 2>&1 >/dev/null) && EXIT=0 || EXIT=$?
}
P6_EDIT_TAG="$P6_BASE
  <DS.Popover"
P6_OPEN_FILE="$P6_BASE
export const S = () => (
  <DS.Popover
    defaultOpen
  ><DS.PopoverContent>內容</DS.PopoverContent></DS.Popover>
)"
P6_CLOSED_FILE="${P6_OPEN_FILE/    defaultOpen/    modal={false\}}"
run_p6_edit "$P6_OPEN_FILE" "$P6_EDIT_TAG" PostToolUse
expect_silent "17c. P6 Edit 片段沒有 defaultOpen、整檔有 → silent"
run_p6_edit "$P6_OPEN_FILE" "$P6_EDIT_TAG" PostToolUse MultiEdit
expect_silent "17d. P6 MultiEdit 同一情況 → silent"
run_p6_edit "$P6_CLOSED_FILE" "$P6_EDIT_TAG" PostToolUse
expect_block "17e. P6 Edit 片段與整檔都沒有開啟狀態 → BLOCK" "Story uses <Popover> without defaultOpen"
run_p6_edit "$P6_CLOSED_FILE
// 這一則刻意不寫 defaultOpen" "$P6_EDIT_TAG" PostToolUse
expect_block "17f. P6 整檔只在註解裡提到 defaultOpen → BLOCK" "Story uses <Popover> without defaultOpen"
run_p6_edit "$P6_OPEN_FILE" "$P6_EDIT_TAG" PreToolUse
expect_block "17g. P6 寫入前磁碟上還是舊檔,不拿來放行 → BLOCK" "Story uses <Popover> without defaultOpen"

# 18. NEGATIVE over-broad guard:同 overlay 在 prod .tsx(非 story)→ silent
run_hook "$PROD_TSX" 'export const S = () => <DS.Popover><DS.PopoverContent>內容</DS.PopoverContent></DS.Popover>'
expect_silent "18. P6 prod .tsx <Popover>(非 story scope)→ silent"

# 19. NEGATIVE:story Popover 有 defaultOpen(canonical visual-snapshot 用法)→ silent
run_hook "$STORY_TSX" '// @story-baseline: @qijenchen/design-system/components/Dialog/dialog.stories.tsx#Default
export const S = () => <DS.Popover defaultOpen><DS.PopoverContent>內容</DS.PopoverContent></DS.Popover>'
expect_silent "19. P6 nearmiss story <Popover defaultOpen> → silent"

# ── Edit field-path 契約(new_string 而非 content)────────────────────────────

# 20. Edit payload with a valid numeric size remains silent
run_hook "$PROD_TSX" 'export const L = () => <DS.CircularProgress size={48} />' "Edit"
expect_silent "20. Edit(new_string)<CircularProgress size={48}> → silent"

# ── P8 硬寫色值/字級/shadow 繞 token(broad-vs-narrow symmetry,2026-06-02 CF conformance 主防線)──

# 21. POSITIVE:硬寫 hex 色 bg-[#hex] → BLOCK
run_hook "$PROD_TSX" 'export const C = () => <div className="bg-[#3b82f6] text-white">x</div>'
expect_block "21. P8 硬寫 hex 色 bg-[#hex] → BLOCK"

# 22. NEGATIVE over-broad guard:用 token bg-[var(--color-blue-6)] → silent
run_hook "$PROD_TSX" 'export const C = () => <div className="bg-[var(--color-blue-6)] text-body">x</div>'
expect_silent "22. P8 nearmiss bg-[var(--color-blue-6)] + text-body → silent"

# 23. POSITIVE:硬寫字級 text-[14px] → BLOCK
run_hook "$PROD_TSX" 'export const C = () => <p className="text-[14px]">x</p>'
expect_block "23. P8 硬寫字級 text-[14px] → BLOCK"

# 24. POSITIVE:raw shadow-md → BLOCK
run_hook "$PROD_TSX" 'export const C = () => <div className="shadow-md rounded">x</div>'
expect_block "24. P8 raw shadow-md → BLOCK"

# 25. NEGATIVE:用 elevation token shadow-[var(--elevation-100)] → silent
run_hook "$PROD_TSX" 'export const C = () => <div className="shadow-[var(--elevation-100)] rounded">x</div>'
expect_silent "25. P8 nearmiss shadow-[var(--elevation-100)] → silent"

# 26. NEGATIVE over-broad guard:arbitrary 非色/字級值(max-w-[600px] / grid layout)不該誤攔 → silent
run_hook "$PROD_TSX" 'export const C = () => <div className="max-w-[600px] grid-cols-[1fr_2fr]">x</div>'
expect_silent "26. P8 nearmiss max-w-[600px]/grid-cols-[...](非色字 shadow)→ silent"

# ── 手刻 menu-item 可點列(2026-07-10 WM TypeSettingsDialog 左 rail 錨例)──
# 27. POSITIVE:手刻 button + hover:bg-neutral-hover + bg-neutral-selected 成對 → BLOCK
run_hook "$PROD_TSX" 'const cls = `flex w-full items-center gap-2 rounded-md hover:bg-neutral-hover ${sel ? "bg-neutral-selected" : ""}`; export const C = () => <button type="button" className={cls}>Task</button>'
expect_block "27. 手刻 nav row(hover+selected 成對)→ BLOCK"

# 28. NEGATIVE:同簽名 token 出現但已消費 <MenuItem>(正道)→ silent
run_hook "$PROD_TSX" 'export const C = () => <MenuItem size="sm" selected startContent={<Badge/>}>Task</MenuItem> /* hover:bg-neutral-hover bg-neutral-selected */'
expect_silent "28. 消費 <MenuItem> → silent"

# 29. NEGATIVE:只有 hover 無 selected(單純 hover row,非 menu-item family 簽名)→ silent
run_hook "$PROD_TSX" 'export const C = () => <button className="hover:bg-neutral-hover">row</button>'
expect_silent "29. 只 hover 無 selected → silent"

# 30. NEGATIVE:escape marker → silent
run_hook "$PROD_TSX" 'export const C = () => <div className="hover:bg-neutral-hover bg-neutral-selected">x</div> // @nav-row-handcraft-ok: calendar cell 非 menu 語義'
expect_silent "30. @nav-row-handcraft-ok escape → silent"

# 2026-09-25 滑過底色放寬:認任何 `-hover` 配對 token(color.spec.md「Hover 換色配對總則」),不只 hover:bg-neutral-hover 這一串字;
# 唯一排除 neutral-selected-hover(切換鈕專屬)。放寬前 fixture 只有 neutral-hover,新認的配對 0 案例。
# 30b. POSITIVE:hover:bg-secondary-hover + bg-neutral-selected + button → 也被認得,BLOCK
run_hook "$PROD_TSX" 'const cls = `flex w-full items-center gap-2 rounded-md hover:bg-secondary-hover ${sel ? "bg-neutral-selected" : ""}`; export const C = () => <button type="button" className={cls}>Task</button>'
expect_block "30b. 手刻 nav row 用 hover:bg-secondary-hover 配對 → 也被認得,BLOCK"

# 30c. POSITIVE:var() + ! 寫法 hover:!bg-[var(--surface-hover)] → 也被認得,BLOCK
run_hook "$PROD_TSX" 'const cls = `flex w-full items-center gap-2 rounded-md hover:!bg-[var(--surface-hover)] ${sel ? "bg-neutral-selected" : ""}`; export const C = () => <button type="button" className={cls}>Task</button>'
expect_block "30c. 手刻 nav row 用 hover:!bg-[var(--surface-hover)] 寫法 → 也被認得,BLOCK"

# 30d. NEGATIVE(唯一排除):hover:bg-neutral-selected-hover 是可取消切換鈕專屬,出現它代表切換鈕不是 menu-item 列 → silent
run_hook "$PROD_TSX" 'export const C = () => <button type="button" aria-pressed={sel} className="bg-neutral-selected hover:bg-neutral-selected-hover">Bold</button>'
expect_silent "30d. hover:bg-neutral-selected-hover(切換鈕)不算 menu-item 列簽名 → silent"

# ── 2026-07-10 批次 A(治理覆蓋 matrix 收官)──
# 31. C5 POSITIVE:類別色實心底 + 寫死 text-white → BLOCK(深字桶 amber)
run_hook "$PROD_TSX" 'export const T = () => <span className="bg-[var(--color-amber-6)] text-white size-4">A</span>'
expect_block "31. C5 亮色底+text-white 配對 → BLOCK"

# 31b. C5 POSITIVE(2026-11-26):白字桶的 turquoise 寫死 text-white 也擋 —— 字色不得寫死,不看桶(桶由 categorical-color.ts 決定;
#      舊版只認 yellow/amber/orange/lime 名單,這一格在舊版是 silent)
run_hook "$PROD_TSX" 'export const T = () => <span className="bg-[var(--color-turquoise-6)] text-white size-4">A</span>'
expect_block "31b. C5 turquoise-6 寫死 text-white → BLOCK"

# 31c. C5 NEGATIVE(near-miss):step-1 淡底 + text-white 在別處 → 不是實心底,silent
run_hook "$PROD_TSX" 'export const T = () => <><span className="bg-[var(--color-orange-1)] text-[var(--color-orange-7)]">A</span><span className="text-white-space">B</span></>'
expect_silent "31c. C5 淡底 step-1 不算實心底 → silent"

# 32. C5 NEGATIVE:CAT_SOLID 正道(字色由 SSOT 決定)→ silent
run_hook "$PROD_TSX" 'export const T = () => <span className={`size-4 ${CAT_SOLID[hue]}`}>A</span>'
expect_silent "32. C5 消費 CAT_SOLID → silent"

# 33. C18 POSITIVE:children 計數括號串接 → BLOCK
run_hook "$PROD_TSX" 'export const H = () => <span>{group.label} ({items.length})</span>'
expect_block "33. C18 {label} ({count}) 串接 → BLOCK"

# 34. C18 NEGATIVE:aria-label 字串層(attr 非 children)→ silent
run_hook "$PROD_TSX" 'export const H = () => <span aria-label={`${label} (${count})`}>{label}</span>'
expect_silent "34. C18 aria-label 括號形 → silent"

# 35–36. C17(BL-628):判的是「旁邊是不是按鈕」,不是「有沒有 mx-」。每一組都是兩面對照:
#   同一個寫法只差在判準要看的那一件事,一面必擋、一面必放行(舊判準在 35b / 35c / 36 會判反)。
# 35. 按鈕之間的 vertical Separator → BLOCK(action region 群組線唯一實作是 ButtonDivider)
run_hook "$PROD_TSX" 'export const B = () => <><Button>A</Button><Separator orientation="vertical" className="h-6" /><Button>B</Button></>'
expect_block "35. C17 按鈕之間的 vertical Separator → BLOCK" "旁邊是按鈕"

# 35b. 同上但寫了 mx- → 仍 BLOCK(舊判準放行;action-bar.spec.md「分隔線幾何」不准用 Separator 畫群組線)
run_hook "$PROD_TSX" 'export const B = () => <><Button>A</Button><Separator orientation="vertical" className="h-6 mx-1" /><Button>B</Button></>'
expect_block "35b. C17 按鈕之間寫了 mx- 也 BLOCK" "旁邊是按鈕"

# 35c. 同一列的內容分組(DS「垂直」範例原樣:父層 gap、Separator 不帶 mx)→ silent(舊判準擋)
run_hook "$PROD_TSX" 'export const M = () => (
  <div className="flex h-4 items-center gap-2 text-caption text-fg-secondary">
    <span>陳雅婷 更新於 2026/04/18</span>
    <Separator orientation="vertical" />
    <span>12 頁</span>
  </div>
)'
expect_silent "35c. C17 同列 meta 分組不帶 mx → silent"

# 35d. 同一個 meta 列,後面接條件渲染的按鈕 → BLOCK(與 35c 只差右鄰是不是按鈕)
run_hook "$PROD_TSX" 'export const M = () => (
  <div className="flex h-4 items-center gap-2">
    <span>陳雅婷 更新於 2026/04/18</span>
    <Separator orientation="vertical" />
    {canEdit && <Button size="xs">編輯</Button>}
  </div>
)'
expect_block "35d. C17 meta 列右鄰是條件按鈕 → BLOCK" "旁邊是按鈕"

# 35e. 左鄰是條件渲染的 IconButton,中間隔一行 JSX 註解 → BLOCK
run_hook "$PROD_TSX" 'export const M = () => (
  <div className="flex items-center gap-2">
    {canEdit && <IconButton icon={Pencil} aria-label="編輯" />}
    {/* 作者資訊 */}
    <Separator orientation="vertical" />
    <span>陳雅婷</span>
  </div>
)'
expect_block "35e. C17 左鄰是條件 IconButton(隔註解)→ BLOCK" "旁邊是按鈕"

# 35g. 從別處 import 的 IconButton(被中和成 LOCAL_IconButton)緊鄰 → BLOCK(核對 r1 必修 2:名字曾被截成 LOCAL)
run_hook "$PROD_TSX" "import { IconButton } from './icon-button'
import { Separator } from '@qijenchen/design-system'
export const M = () => (
  <div className=\"flex items-center gap-2\">
    <IconButton icon={Pencil} aria-label=\"編輯\" />
    <Separator orientation=\"vertical\" />
    <span>陳雅婷</span>
  </div>
)"
expect_block "35g. C17 import 的 IconButton 緊鄰 → BLOCK" "旁邊是按鈕"

# 35h. 同上但鄰居是 import 的作者標籤(LOCAL_AuthorChip)→ silent(與 35g 只差鄰居是不是按鈕)
run_hook "$PROD_TSX" "import { AuthorChip } from './author-chip'
import { Separator } from '@qijenchen/design-system'
export const M = () => (
  <div className=\"flex items-center gap-2\">
    <AuthorChip name=\"陳雅婷\" />
    <Separator orientation=\"vertical\" />
    <span>更新於 2026/04/18</span>
  </div>
)"
expect_silent "35h. C17 import 的非按鈕鄰居 → silent"

# 35i. Separator 自己寫在條件式裡、外面是按鈕 → BLOCK(核對 r1 必修 3)
run_hook "$PROD_TSX" 'export const B = () => <><Button>A</Button>{canEdit && <Separator orientation="vertical" />}{canEdit && <Button>B</Button>}</>'
expect_block "35i. C17 條件式裡的 Separator 外鄰是按鈕 → BLOCK" "旁邊是按鈕"

# 35j. 同上但外面是 meta 文字 → silent(與 35i 只差鄰居)
run_hook "$PROD_TSX" 'export const M = () => <div className="flex h-4 items-center gap-2"><span>12 頁</span>{showSize && <Separator orientation="vertical" />}{showSize && <span>2.4 MB</span>}</div>'
expect_silent "35j. C17 條件式裡的 Separator 外鄰是文字 → silent"

# 35k. 文字以半形 ? 結尾、緊接 Separator、右鄰是按鈕 → BLOCK(核對 r2:? / : 是文字,不是條件式)
run_hook "$PROD_TSX" 'export function HelpBar() {
  return (
    <div className="flex items-center gap-2">
      Need help?
      <Separator orientation="vertical" />
      <Button variant="tertiary">聯絡客服</Button>
    </div>
  )
}'
expect_block "35k. C17 文字結尾 ? 後的 Separator 右鄰按鈕 → BLOCK" "旁邊是按鈕"

# 35l. 同上但右鄰是文字 → silent(與 35k 只差鄰居)
run_hook "$PROD_TSX" 'export function ShareMeta() {
  return (
    <div className="flex items-center gap-2">
      Share:
      <Separator orientation="vertical" />
      <span>陳雅婷</span>
    </div>
  )
}'
expect_silent "35l. C17 文字結尾 : 後的 Separator 右鄰文字 → silent"

# 35f. 水平 Separator 夾在按鈕之間 → silent(C17 只管 vertical)
run_hook "$PROD_TSX" 'export const B = () => <><Button>A</Button><Separator orientation="horizontal" /><Button>B</Button></>'
expect_silent "35f. C17 horizontal → silent"

# C17 同一個分隔位置，只換回傳值。宣告、事件內的按鈕與浮層內容不會變成操作列的按鈕。
c17_check() {
  run_hook "$PROD_TSX" "$1
export const Tools = () => <div role=\"toolbar\" aria-label=\"Tools\"><Glyph />{/* 插入 */}<Separator orientation = \"vertical\" /><span>Owner</span></div>"
}
c17_check 'function Glyph(){return <Tooltip><TooltipTrigger asChild><Button onClick={() => { if (!ready) return; run() }} /></TooltipTrigger><TooltipContent>Open</TooltipContent></Tooltip>}'
expect_block "C17 同檔元件的觸發器是按鈕 → BLOCK" "旁邊是按鈕"
c17_check 'function Glyph(){const render = () => <Button />; return <span>Author</span>}'
expect_silent "C17 回呼裡有按鈕，回傳文字 → silent"
c17_check 'function Glyph(){return <Tooltip><TooltipTrigger asChild><span>Author</span></TooltipTrigger><TooltipContent><Button /></TooltipContent></Tooltip>}'
expect_silent "C17 按鈕只在提示內容裡 → silent"
run_hook "$PROD_TSX" 'const Glyph = () => <Button />
export const Tools = () => <div><span>Date</span><Separator orientation="vertical" />{ready && <Glyph/>}</div>'
expect_block "C17 同檔元件在右方條件式 → BLOCK" "旁邊是按鈕"
run_hook "$PROD_TSX" '<Button /><Separator orientation="vertical" />' Edit
expect_block "C17 編輯片段相鄰的按鈕 → BLOCK" "旁邊是按鈕"

run_hook "$PROD_TSX" 'export const Tools = () => <div>
  {leading && <><span>Title</span><Separator orientation="vertical" /></>}
  {!leading && !listOpen && <><Button/></>}
</div>'
expect_silent "C17 互斥分支不會相鄰 → silent"
run_hook "$PROD_TSX" 'const button = "name"
export const Tools = () => <div><button>Save</button><Separator orientation="vertical" {...{className:"h-6"}} /></div>'
expect_block "C17 原生按鈕與同名變數無關 → BLOCK" "旁邊是按鈕"
run_hook "$PROD_TSX" 'export const Tools = () => <div><Button/>{/* @separator-geometry-ok: legend */}{show && <Separator orientation="vertical" />}Title</div>'
expect_silent "C17 註解只放行緊接的條件分隔線 → silent"
run_hook "$PROD_TSX" 'export const Tools = () => <div>{ready && <Button/>}{ready && <Separator orientation="vertical"/>}</div>'
expect_block "C17 同時出現的條件分支 → BLOCK" "旁邊是按鈕"
run_hook "$PROD_TSX" 'export const Tools = () => <div>{state.show && <><span>Name</span><Separator orientation="vertical"/></>}{!state.show && <Button/>}</div>'
expect_silent "C17 互斥的同一個狀態屬性 → silent"
run_hook "$PROD_TSX" 'export const Tools = () => <div><Button/>{false && <span/>}<Separator orientation="vertical"/></div>'
expect_block "C17 不會顯示的節點不能隔開按鈕與線 → BLOCK" "旁邊是按鈕"
run_hook "$PROD_TSX" 'function memo(v){return () => <span>Name</span>}
const Glyph=memo(()=> <Button/>)
export const Tools = () => <div><Glyph/><Separator orientation="vertical"/></div>'
expect_silent "C17 與 memo 同名的本機函式 → silent"
# 36. 豁免標記只管緊接的下一個 Separator:同檔第二條黏按鈕的線仍 BLOCK,而且指名第 7 行(舊判準整檔放行)
run_hook "$PROD_TSX" 'export const T = () => (
  <>
    <Button>A</Button>
    {/* @separator-geometry-ok: 舊工具列,下一版改 ButtonDivider */}
    <Separator orientation="vertical" />
    <Button>B</Button>
    <Separator orientation="vertical" />
    <Button>C</Button>
  </>
)'
expect_block "36. C17 標記不放行同檔第二條 → BLOCK 指名第 7 行" "這次寫入的第 7 行"

# 36b. 同上只留標記下面那一條 → silent(與 36 只差有沒有第二條)
run_hook "$PROD_TSX" 'export const T = () => (
  <>
    <Button>A</Button>
    {/* @separator-geometry-ok: 舊工具列,下一版改 ButtonDivider */}
    <Separator orientation="vertical" />
    <Button>B</Button>
  </>
)'
expect_silent "36b. C17 標記管住緊接的那一條 → silent"

# 36c. 標記理由空白 → 不算豁免,BLOCK(與 36b 只差理由)
run_hook "$PROD_TSX" 'export const T = () => (
  <>
    <Button>A</Button>
    {/* @separator-geometry-ok: */}
    <Separator orientation="vertical" />
    <Button>B</Button>
  </>
)'
expect_block "36c. C17 標記沒寫理由 → BLOCK" "旁邊是按鈕"

# 36d. 標記與 Separator 中間隔了別的標籤 → 不算豁免,BLOCK(與 36b 只差中間多一個 <Button>)
run_hook "$PROD_TSX" 'export const T = () => (
  <>
    {/* @separator-geometry-ok: 舊工具列,下一版改 ButtonDivider */}
    <Button>A</Button>
    <Separator orientation="vertical" />
    <Button>B</Button>
  </>
)'
expect_block "36d. C17 標記與線之間隔了標籤 → BLOCK" "旁邊是按鈕"

# 36e–g. JSX 註解結尾就是理由的邊界，即使整列寫在同一行。
run_hook "$PROD_TSX" 'export const T = () => <><Button>A</Button>{/* @separator-geometry-ok: 舊工具列 */}<Separator orientation="vertical" /><Button>B</Button><Separator orientation="vertical" /></>'
expect_block "36e. C17 同行第二條未標記 → BLOCK" "旁邊是按鈕"

run_hook "$PROD_TSX" 'export const T = () => <><Button>A</Button>{/* @separator-geometry-ok: 舊工具列，待改 <ButtonDivider /> */}<Separator orientation="vertical" /><Button>B</Button></>'
expect_silent "36f. C17 同行標記的理由含標籤範例 → silent"

run_hook "$PROD_TSX" 'export const T = () => <>{/* @separator-geometry-ok: 舊工具列 */}<Button>A</Button><Separator orientation="vertical" /><Button>B</Button></>'
expect_block "36g. C17 同行中間有按鈕 → BLOCK" "旁邊是按鈕"

# 37. C20 POSITIVE:手刻 underline 連結字 → BLOCK
run_hook "$PROD_TSX" 'export const D = () => <span className="text-primary underline">upload</span>'
expect_block "37. C20 裸 underline 連結 → BLOCK"

# 38. C20 NEGATIVE:no-underline(合規移除底線)→ silent
run_hook "$PROD_TSX" 'export const D = () => <a className="no-underline text-primary">upload</a>'
expect_silent "38. C20 no-underline → silent"

# 39. C10 POSITIVE:spacer 把 Search 推最右 → BLOCK
run_hook "$PROD_TSX" 'export const T = () => <div><Button>Add</Button><span className="flex-1" /><Input placeholder="Search employees" /></div>'
expect_block "39. C10 業務 search 被推最右 → BLOCK"

# 40. C10 NEGATIVE:search 在業務層(無 spacer 前置)→ silent
run_hook "$PROD_TSX" 'export const T = () => <div><Button>Add</Button><Input placeholder="Search employees" /><span className="flex-1" /></div>'
expect_silent "40. C10 search 歸業務層 → silent"

# 41. C11 POSITIVE:DialogHeader 手放 X(雙 X)→ BLOCK
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader><DialogTitle>Edit</DialogTitle><Button iconOnly startIcon={X} aria-label="Close" /></DialogHeader>'
expect_block "41. C11 DialogHeader 雙 X → BLOCK"

# 42. C11 NEGATIVE:header 操作走 actions slot → silent
# (2026-11-27 起 header 控件一律 size="sm",C24;樣本補上 size="sm" 才是完全合規的 actions slot 寫法)
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader actions={<Button iconOnly size="sm" startIcon={X} aria-label="Prev" />}><DialogTitle>Edit</DialogTitle></DialogHeader>'
expect_silent "42. C11 actions slot → silent"

# 43. C12 POSITIVE:Select 硬寬 w-36 → BLOCK
run_hook "$PROD_TSX" 'export const F = () => <Select className="w-36" options={opts} />'
expect_block "43. C12 Select 硬寬 w-36 → BLOCK"

# 44. C12 NEGATIVE:width="hug" 語義軸 → silent
run_hook "$PROD_TSX" 'export const F = () => <Select width="hug" options={opts} />'
expect_silent "44. C12 width=hug → silent"

# 44a-44e(2026-11-28,workspace 回報 C12 誤判):w- 必須是 class 開頭 —— min-w- / max-w- 不是硬寬;w-N、w-[Npx]、變體前綴照擋
run_hook "$PROD_TSX" 'export const F = () => <Select width="hug" className="min-w-0" options={opts} />'
expect_silent "44a. C12 width=hug + min-w-0(讓它在一排裡可縮)→ silent"
run_hook "$PROD_TSX" 'export const F = () => <Select className="max-w-[240px]" options={opts} />'
expect_silent "44b. C12 max-w-[240px](上限,不是硬寬)→ silent"
run_hook "$PROD_TSX" 'export const F = () => <Select className="w-40" options={opts} />'
expect_block "44c. C12 w-40 → BLOCK"
run_hook "$PROD_TSX" 'export const F = () => <Select className="flex w-[240px]" options={opts} />'
expect_block "44d. C12 w-[240px](前面還有別的 class)→ BLOCK"
run_hook "$PROD_TSX" 'export const F = () => <Select className="md:w-40" options={opts} />'
expect_block "44e. C12 變體前綴 md:w-40 → BLOCK"

# 45. named-import 除鏽 POSITIVE:無 DS. 前綴的 LinkInput placeholder-only 也要抓 → BLOCK
run_hook "$PROD_TSX" 'export const L = () => <LinkInput placeholder="https://" />'
expect_block "45. named-import <LinkInput placeholder-only → BLOCK(除鏽)"

# ── C19 兩欄 dialog 共用捲軸(2026-07-10 user 拍板組合 canonical)──
# 46. POSITIVE:兩欄(border-l)+ 只有 1 個 ScrollArea = 共用捲軸 → BLOCK
run_hook "$PROD_TSX" 'export const D = () => <DialogBody><ScrollArea><div className="flex"><div>main</div><aside className="border-l">meta</aside></div></ScrollArea></DialogBody>'
expect_block "46. C19 兩欄共用單一 ScrollArea → BLOCK"

# 47. NEGATIVE:各欄自帶 ScrollArea(組合 canonical)→ silent
run_hook "$PROD_TSX" 'export const D = () => <DialogBody><div className="flex"><ScrollArea>main</ScrollArea><aside className="border-l"><ScrollArea>meta</ScrollArea></aside></div></DialogBody>'
expect_silent "47. C19 各欄自帶 ScrollArea → silent"

# 48. NEGATIVE:escape → silent
run_hook "$PROD_TSX" 'export const D = () => <DialogBody><div className="flex border-l">x</div></DialogBody> // @two-pane-dialog-ok: 非兩欄,版面裝飾線'
expect_silent "48. C19 @two-pane-dialog-ok escape → silent"

# ── C7 SelectMenu 直用 + C13 手刻 section header(2026-07-10 收官)──
# 49. C7 POSITIVE:<SelectMenu> 自閉合直用(沒有觸發點)→ BLOCK
run_hook "$PROD_TSX" 'export const M = () => <SelectMenu options={opts} onSelect={pick} />'
expect_block "49. C7 <SelectMenu> 直用 → BLOCK"

# 49b. C7 POSITIVE(2026-12-03 BL-213):觸發點是欄位(Input),底部有按鈕也一樣 → BLOCK(欄位觸發走 Select / Combobox)
run_hook "$PROD_TSX" 'export const M = () => (
  <SelectMenu options={opts} value={v} onValueChange={set} footer={<Button variant="tertiary" size="sm">管理標籤</Button>}>
    <Input readOnly value={v} />
  </SelectMenu>
)'
expect_block "49b. C7 <SelectMenu> 欄位觸發 → BLOCK"

# 49c. C7 NEGATIVE(2026-12-03 BL-213):觸發點是按鈕(行事曆「來源」的形狀)→ silent
run_hook "$PROD_TSX" 'export const M = () => (
  <SelectMenu multiple showSelectAll={false} options={opts} value={v} onValueChange={set}
    footer={<Button variant="tertiary" size="sm" startIcon={Plus}>新增來源</Button>}>
    <Button variant="tertiary" size="sm" startIcon={Layers} endIcon={ChevronDown}>來源</Button>
  </SelectMenu>
)'
expect_silent "49c. C7 <SelectMenu> 按鈕觸發 → silent"

# 50. C7 NEGATIVE:<Select>(正道)→ silent
run_hook "$PROD_TSX" 'export const M = () => <Select options={opts} onChange={pick} />'
expect_silent "50. C7 <Select> 正道 → silent"

# 51. C13 POSITIVE:手刻可收合標題列(Chevron + justify-between + button)→ BLOCK
run_hook "$PROD_TSX" 'export const H = () => <button onClick={toggle} className="flex w-full items-center justify-between"><span>Description</span><ChevronDown className="size-4" /></button>'
expect_block "51. C13 手刻可收合標題列 → BLOCK"

# 52. C13 NEGATIVE:共用 SectionHeader 元件(正道)→ silent
run_hook "$PROD_TSX" 'export const H = () => <SectionHeader title="Description" collapsed={c} onToggle={toggle} />'
expect_silent "52. C13 共用 SectionHeader → silent"

# 53. C13 NEGATIVE:escape(非 section 標題語義)→ silent
run_hook "$PROD_TSX" 'export const P = () => <button onClick={next} className="flex justify-between">next<ChevronRight /></button> // @section-header-ok: 分頁導航非 section 標題'
expect_silent "53. C13 @section-header-ok escape → silent"

# ── P10 native table semantic classifier(rich-text document vs app data grid)──
RICH_TEXT_DOCUMENT_TABLE='const ALLOWED_TAGS = new Set(["TABLE", "THEAD", "TBODY", "TR", "TH", "TD"])
function sanitizeRichText(html: string) {
  const template = document.createElement("template")
  template.innerHTML = html
  for (const child of Array.from(template.content.querySelectorAll("*"))) {
    if (!ALLOWED_TAGS.has(child.tagName)) child.replaceWith(...Array.from(child.childNodes))
    for (const attribute of Array.from(child.attributes)) child.removeAttribute(attribute.name)
  }
  return template.innerHTML
}
export function RichTextEditor({ onChange }) {
  const editorRef = useRef<HTMLDivElement>(null)
  const emitChange = () => {
    const editor = editorRef.current
    const next = sanitizeRichText(editor.innerHTML)
    onChange(next)
  }
  const insertTable = () => insertHtml("<table><thead><tr><th>Heading</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>")
  return <div ref={editorRef} contentEditable onInput={emitChange} />
}'

# 54. POSITIVE:contentEditable document + closed table tag allowlist + attribute-stripping
# sanitizer + sanitized innerHTML serialization is not an app data grid.
run_hook "$PROD_TSX" "$RICH_TEXT_DOCUMENT_TABLE"
expect_silent "54. P10 bounded rich-text document table → silent"

# 55. NEGATIVE:ordinary raw table remains blocked.
run_hook "$PROD_TSX" 'export const Grid = () => <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table>'
expect_block "55. P10 ordinary raw data table → BLOCK" "手刻 raw <table>"

# 56. NEGATIVE:contentEditable alone does not establish a bounded document serializer.
run_hook "$PROD_TSX" 'export const Editor = () => <div contentEditable>{"<table><tbody><tr><td>Unsafe</td></tr></tbody></table>"}</div>'
expect_block "56. P10 contentEditable without sanitizer → BLOCK" "手刻 raw <table>"

# 57. NEGATIVE:a sanitizer-like function without contentEditable remains an app raw table.
run_hook "$PROD_TSX" 'const ALLOWED_TAGS = new Set(["TABLE", "THEAD", "TBODY", "TR", "TH", "TD"]); function sanitizeRichText(html){ return html }; export const Grid = () => <table><tbody><tr><td>Ada</td></tr></tbody></table>'
expect_block "57. P10 sanitizer name without contentEditable → BLOCK" "手刻 raw <table>"

# 58. NEGATIVE:contentEditable + open passthrough serializer has no closed tag/attribute policy.
run_hook "$PROD_TSX" 'function sanitizeRichText(html){ return html }; export const Editor = ({onChange}) => <div contentEditable onInput={(event) => onChange(sanitizeRichText(event.currentTarget.innerHTML))}>{"<table><tbody><tr><td>Unsafe</td></tr></tbody></table>"}</div>'
expect_block "58. P10 contentEditable with unbounded serializer → BLOCK" "手刻 raw <table>"

# 59. Real PostToolUse Edit payload contains only the inserted table fragment; the hook must read
# the now-written full file before classifying its contentEditable + sanitizer/serializer context.
RICH_EDITOR_PATH="$TMP_DIR/apps/web/src/components/RichTextEditor.tsx"
mkdir -p "$(dirname "$RICH_EDITOR_PATH")"
printf '%s\n' "$RICH_TEXT_DOCUMENT_TABLE" > "$RICH_EDITOR_PATH"
run_hook "$RICH_EDITOR_PATH" 'insertHtml("<table><tbody><tr><td>Cell</td></tr></tbody></table>")' "Edit"
expect_silent "59. P10 Edit fragment uses full-file rich-text evidence → silent"

# 60. Write payload is the complete proposed file and remains authoritative even when a stale file
# already exists at the path (synthetic/provider pre-write runtimes may not have persisted it yet).
WRITE_EXISTING_PATH="$TMP_DIR/apps/web/src/components/Existing.tsx"
printf '%s\n' 'export const Existing = () => <div />' > "$WRITE_EXISTING_PATH"
run_hook "$WRITE_EXISTING_PATH" 'export const Grid = () => <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table>' "Write"
expect_block "60. P10 Write uses complete payload rather than stale disk file → BLOCK" "手刻 raw <table>"

# 61. Provider-normalized Edit replay can be read-only:retain the proposed fragment alongside the
# on-disk context so a stale clean file cannot erase a raw-table violation.
run_hook "$WRITE_EXISTING_PATH" 'export const Grid = () => <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table>' "Edit"
expect_block "61. P10 Edit retains proposed fragment when disk is stale → BLOCK" "手刻 raw <table>"

# 61b. Edit 片段本身不含表格。原檔裡的字串仍要進 P10，大小寫混用也要判。
printf '%s\n' 'export const markup = "<TaBLE><THEAD>title</THEAD></TaBLE>"' > "$WRITE_EXISTING_PATH"
run_hook "$WRITE_EXISTING_PATH" 'const title = "改標題"' Edit
expect_block "61b. P10 片段以外的序列化表格仍攔截" "手刻 raw <table>"

# 同一份 Write 同時涵蓋大小寫混用的字串、只有 th 的表頭，與非表格的其他違規。
run_hook "$PROD_TSX" 'const q="<tAbLe><tBoDy>"'
expect_block "61c. P10 Write 混合大小寫 tbody" "手刻 raw <table>"
run_hook "$PROD_TSX" 'const q="<TABLE><TH>"'
expect_block "61d. P10 Write 只有 th 也要判" "手刻 raw <table>"
run_hook "$PROD_TSX" 'const q=<Tag className="text-[13px]">A</Tag>'
expect_block "61e. 非表格仍判字級" '硬寫色值/字級/shadow'

# 62. A tag allowlist is closed, not merely table-complete. Unsafe extras cannot borrow the
# document-table exemption even when all required table tags and sanitizer wiring are present.
RICH_TEXT_UNSAFE_TAGS=${RICH_TEXT_DOCUMENT_TABLE/'"TD"]'/'"TD", "SCRIPT"]'}
run_hook "$PROD_TSX" "$RICH_TEXT_UNSAFE_TAGS"
expect_block "62. P10 unsafe ALLOWED_TAGS extra → BLOCK" "手刻 raw <table>"

# 63. Sanitized emission does not excuse a second raw editor serialization path in the same file.
RICH_TEXT_RAW_EMISSION=${RICH_TEXT_DOCUMENT_TABLE/'    onChange(next)'/$'    onChange(next)\n    onChange(editor.innerHTML)'}
run_hook "$PROD_TSX" "$RICH_TEXT_RAW_EMISSION"
expect_block "63. P10 mixed sanitized + raw innerHTML emission → BLOCK" "手刻 raw <table>"

# 64. A bounded rich-text editor can coexist with product UI, but it cannot classify an unrelated
# raw JSX application table as serialized document content.
RICH_TEXT_WITH_APP_TABLE="$RICH_TEXT_DOCUMENT_TABLE"$'\nexport const AppGrid = () => <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table>'
run_hook "$PROD_TSX" "$RICH_TEXT_WITH_APP_TABLE"
expect_block "64. P10 rich editor plus raw JSX app table → BLOCK" "手刻 raw <table>"

# 64a / 64b(2026-11-28,BL-050,M37 判性質不判寫法):模板字串帶 ${} 不再直接判違規,與字串串接一樣走文件內容證明。
# 64a:同一個富文字檔改用模板字串插表格(workspace 回報的形狀)→ silent;舊版直接判違規。
# 替換字串先放進變數:反引號直接寫在 ${變數/樣式/替換} 裡,bash 會當成指令替換(macOS 內建 bash 3.2 實測)
RICH_TEXT_PLAIN_INSERT='insertHtml("<table><thead><tr><th>Heading</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>")'
RICH_TEXT_TEMPLATE_INSERT='insertHtml(`<table><thead><tr><th>${heading}</th></tr></thead><tbody>${bodyRows}</tbody></table>`)'
RICH_TEXT_TEMPLATE_TABLE=${RICH_TEXT_DOCUMENT_TABLE/"$RICH_TEXT_PLAIN_INSERT"/"$RICH_TEXT_TEMPLATE_INSERT"}
[ "$RICH_TEXT_TEMPLATE_TABLE" != "$RICH_TEXT_DOCUMENT_TABLE" ] || { echo "  FAIL  64a fixture substitution did not apply"; FAIL=$((FAIL+1)); }
run_hook "$PROD_TSX" "$RICH_TEXT_TEMPLATE_TABLE"
expect_silent "64a. P10 bounded rich-text document inserts table via template literal → silent"

# 64b:沒有 contentEditable / 清理器的 app 檔用模板字串組資料表 → 照擋(走證明,證明不成立)。
run_hook "$PROD_TSX" 'export function MemberGrid({ members }) { const html = `<table><thead><tr><th>Name</th></tr></thead><tbody>${memberRows(members)}</tbody></table>`; return <div dangerouslySetInnerHTML={{ __html: html }} /> }'
expect_block "64b. P10 app template-literal data table without document evidence → BLOCK" "手刻 raw <table>"
# 2026-12-22:固定的文件 HTML(表格那一段沒有插值、一個字串有頭有尾、只交給 dangerouslySetInnerHTML)不是資料表
run_hook "$PROD_TSX" 'const DOC = `<h2>${quarter} 檢討</h2><table><tbody><tr><td>準時率</td><td>94%</td></tr></tbody></table>`; export const A = () => <article dangerouslySetInnerHTML={{ __html: DOC }} />'
expect_silent "64c. 固定的文件表格 HTML → 不報"
run_hook "$PROD_TSX" 'const DOC = `<table><tbody>${rows}</tbody></table>`; export const A = () => <article dangerouslySetInnerHTML={{ __html: DOC }} />'
expect_block "64d. 表格裡有插值 → BLOCK" "手刻 raw <table>"
run_hook "$PROD_TSX" 'const DOC = "<table><tbody><tr><td>A</td></tr></tbody></table>"; export const A = () => <article dangerouslySetInnerHTML={{ __html: rows.map(r => DOC.replace("A", r)).join("") }} />'
expect_block "64e. 固定字串再用資料列改寫 → BLOCK" "手刻 raw <table>"

# ── C24(2026-11-27,上游判定 E21):header 內 field-height 控件一律 sm(header-canonical.spec.md「4. Dismiss icon button」)──
# 2026-12-20(BL-689):沒寫 size 的由標頭給 sm(ChromeHeader / SurfaceHeader 是區域)→ C24 只擋明寫了 sm 以外的字面值;
# 下面原本「沒寫 size → BLOCK」的格改成明寫 md(判法同一條、只換成仍違規的寫法),另加「沒寫 size → silent」的對照
# 65. DialogHeader actions 裡的 Button 沒寫 size → silent(標頭給 sm)
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader title="編輯成員" actions={<Button variant="secondary">匯出</Button>} />'
expect_silent "65. DialogHeader actions 的 Button 沒寫 size → silent(標頭給 sm,BL-689)"
# 65b. 同一顆明寫 size="md" → BLOCK
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader title="編輯成員" actions={<Button variant="secondary" size="md">匯出</Button>} />'
expect_block "65b. DialogHeader actions 的 Button 明寫 size=\"md\" → BLOCK" 'header 內 field-height 控件'
# 65c. 大括號裡的字面值 lg → BLOCK;運算式 size={density} 看不出值 → 不擋(65d)
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader title="編輯成員" actions={<Button variant="secondary" size={"lg"}>匯出</Button>} />'
expect_block "65c. DialogHeader actions 的 Button 大括號裡明寫 lg → BLOCK" 'header 內 field-height 控件'
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader title="編輯成員" actions={<Button variant="secondary" size={density}>匯出</Button>} />'
expect_silent "65d. DialogHeader actions 的 Button size={density}(運算式)→ silent"
# 66. 同一顆寫 size="sm" → silent
run_hook "$PROD_TSX" 'export const D = () => <DialogHeader title="編輯成員" actions={<Button variant="secondary" size="sm">匯出</Button>} />'
expect_silent "66. DialogHeader actions 的 Button size=\"sm\" → silent"
# 67. ChromeHeader 子樹裡的 Select size="md" → BLOCK;子樹外的 md 按鈕不算
run_hook "$PROD_TSX" 'export const P = () => (<><ChromeHeader title="專案"><Select size="md" options={views} /></ChromeHeader><Button>新增</Button></>)'
expect_block "67. ChromeHeader 裡 Select size=\"md\" → BLOCK" 'Select: <Select size="md"'
run_hook "$PROD_TSX" 'export const P = () => (<><ChromeHeader title="專案"><Select size="sm" options={views} /></ChromeHeader><Button>新增</Button></>)'
expect_silent "68. ChromeHeader 裡 sm、子樹外的預設按鈕 → silent"
# 68a–68c(2026-12-11 BL-427):右側面板 AppShellAside 的 actions={…} 也是標頭 → 同一條;同一個開標籤的 footer={…} 是底部區、不歸 C24
run_hook "$PROD_TSX" 'export const A = () => <AppShellAside title="ENG-1042" actions={<Button variant="secondary" size="md">複製連結</Button>}><IssueDetail /></AppShellAside>'
expect_block "68a. AppShellAside actions 的 Button 明寫 size=\"md\" → BLOCK" 'header 內 field-height 控件'
run_hook "$PROD_TSX" 'export const A = () => <AppShellAside title="ENG-1042" actions={<Button variant="text" size="sm" iconOnly startIcon={Link2} aria-label="複製連結" />}><IssueDetail /></AppShellAside>'
expect_silent "68b. AppShellAside actions 的 Button size=\"sm\" → silent"
run_hook "$PROD_TSX" 'export const A = () => <AppShellAside title="ENG-1042" actions={<Button variant="text" size="sm" iconOnly startIcon={Link2} aria-label="複製連結" />} footer={<Button variant="primary">儲存變更</Button>}><IssueDetail /></AppShellAside>'
expect_silent "68c. AppShellAside footer 裡的預設 md 按鈕不歸 C24 → silent"

# ── C25(2026-11-27,上游判定 E24 (b)):DropdownMenuItem 裡放 Switch / Checkbox → 用 DropdownMenuCheckboxItem ──
# 69. badge={<Switch …/>} → BLOCK
run_hook "$PROD_TSX" 'export const M = () => <DropdownMenuContent><DropdownMenuItem badge={<Switch checked={dense} />}>緊湊顯示</DropdownMenuItem></DropdownMenuContent>'
expect_block "69. DropdownMenuItem badge 放 Switch → BLOCK" 'DropdownMenuCheckboxItem'
# 70. children 放 Checkbox → BLOCK
run_hook "$PROD_TSX" 'export const M = () => <DropdownMenuContent><DropdownMenuItem onSelect={toggle}><Checkbox checked={showDone} />顯示已完成</DropdownMenuItem></DropdownMenuContent>'
expect_block "70. DropdownMenuItem 子元素放 Checkbox → BLOCK" 'DropdownMenuCheckboxItem'
# 71. DropdownMenuCheckboxItem → silent;自閉合的 DropdownMenuItem 之後另一處的 Switch 不算
run_hook "$PROD_TSX" 'export const M = () => (<><DropdownMenuContent><DropdownMenuCheckboxItem checked={dense} onCheckedChange={setDense}>緊湊顯示</DropdownMenuCheckboxItem><DropdownMenuItem label="重新整理" /></DropdownMenuContent><Switch checked={on} /></>)'
expect_silent "71. DropdownMenuCheckboxItem / 選單外的 Switch → silent"
# 72.(2026-11-27 規格核對必修 2)自閉合 item 帶箭頭函式 onSelect={() => …}:=> 的 > 不是開標籤結尾;
#     檔內別處(選單外)的 Checkbox 不算 → silent(舊判法停在 => 的 >,把後面整段當子元素 → 誤擋)
run_hook "$PROD_TSX" 'export const Row = ({ row }) => (<><DropdownMenuContent><DropdownMenuItem onSelect={() => edit(row)} label="編輯" /></DropdownMenuContent><Checkbox checked={row.selected} aria-label="選取這一列" /></>)'
expect_silent "72. 自閉合 item + 箭頭 onSelect + 選單外 Checkbox → silent"
# 73. 對照:同樣的箭頭 onSelect,Checkbox 真的放在 item 裡 → BLOCK
run_hook "$PROD_TSX" 'export const Row = ({ row }) => (<DropdownMenuContent><DropdownMenuItem onSelect={() => toggle(row)}><Checkbox checked={row.done} />標記完成</DropdownMenuItem></DropdownMenuContent>)'
expect_block "73. 箭頭 onSelect + item 內 Checkbox → BLOCK" 'DropdownMenuCheckboxItem'
# 74. 對照:箭頭 onSelect 在前、badge={<Switch />} 在後的屬性寫法 → BLOCK(舊第一式 [^>]* 停在 => 的 >,漏判)
run_hook "$PROD_TSX" 'export const M = () => <DropdownMenuContent><DropdownMenuItem onSelect={() => setDense(!dense)} badge={<Switch checked={dense} />}>緊湊顯示</DropdownMenuItem></DropdownMenuContent>'
expect_block "74. 箭頭 onSelect 之後 badge 放 Switch → BLOCK" 'DropdownMenuCheckboxItem'
# ── C25 續(2026-11-27 H41):開關外觀的新寫法 indicator="switch" 不擋;被擋訊息要指向它 ──
# 75. Chat 房間選單的舊寫法(Switch 自己接點擊,放在 DropdownMenuItem 子元素)→ BLOCK,訊息指名 indicator="switch"
run_hook "$PROD_TSX" 'export const RoomMenu = () => (<DropdownMenuContent><DropdownMenuItem onSelect={(e) => e.preventDefault()}>Full width<Switch checked={fullWidth} onCheckedChange={setFullWidth} /></DropdownMenuItem></DropdownMenuContent>)'
expect_block "75. DropdownMenuItem 子元素放會自己接點擊的 Switch → BLOCK、訊息指向 indicator=\"switch\"" 'indicator="switch"'
# 76. 新寫法:<DropdownMenuCheckboxItem indicator="switch"> → silent(選單外另有一顆 Switch 也不算)
run_hook "$PROD_TSX" 'export const RoomMenu = () => (<><DropdownMenuContent><DropdownMenuItem onSelect={() => copyLink()}>Copy link</DropdownMenuItem><DropdownMenuCheckboxItem indicator="switch" checked={fullWidth} onCheckedChange={setFullWidth}>Full width</DropdownMenuCheckboxItem></DropdownMenuContent><Switch checked={notify} aria-label="Notify" /></>)'
expect_silent "76. DropdownMenuCheckboxItem indicator=\"switch\" / 選單外的 Switch → silent"

# ── 2026-11-27 r72(workspace 151 實測 apps/agent/src/TAgentPage.tsx):C24 / C25 對遮掉註解的內容判;違規片段按字元截斷 ──
# 75. JSX 註解裡引用的範例按鈕碼(沒寫 size)→ 不報;真的按鈕寫了 size="sm"
run_hook "$PROD_TSX" 'export const A = () => (<ChromeHeader title="代理">{/* 釘選鈕寫法:<Button variant="text" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選" /> */}<Button variant="text" size="sm" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選" /></ChromeHeader>)'
expect_silent "75. ChromeHeader 內 JSX 註解裡的範例碼 → 不報"
# 76. 對照:同一段,真的按鈕沒寫 size → 照報
run_hook "$PROD_TSX" 'export const A = () => (<ChromeHeader title="代理">{/* 釘選鈕寫法見規格 */}<Button variant="text" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選" size="md" /></ChromeHeader>)'
expect_block "76. ChromeHeader 內真的按鈕明寫 size=\"md\" → BLOCK" 'header 內 field-height 控件'
# 76b. 同一段,真的按鈕沒寫 size → silent(標頭給 sm,BL-689)
run_hook "$PROD_TSX" 'export const A = () => (<ChromeHeader title="代理">{/* 釘選鈕寫法見規格 */}<Button variant="text" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選" /></ChromeHeader>)'
expect_silent "76b. ChromeHeader 內真的按鈕沒寫 size → silent(標頭給 sm)"
# 77. 行尾 // 註解裡的範例(跨行內容)→ 不報;遮罩在攤平換行之前做,// 不會吃掉後面的程式
run_hook "$PROD_TSX" 'export const A = () => (
  <ChromeHeader title="代理">
    {/* 檢視切換 */}
    <Select size="sm" options={views} /> // 舊寫法 <Select size="md" /> 已改
  </ChromeHeader>
)'
expect_silent "77. 行尾 // 註解裡的範例 → 不報"
# 77b / 77c(r72 規格核對必修 3 + h26 遮罩修正):字串裡的 /*(accept="image/*")或 " // " 不是註解開頭,
#     後面的程式照判(以前遮罩一路遮到下一個 */ 或行尾 → C24 / C25 漏判)
run_hook "$PROD_TSX" 'export const A = () => (<>
  <FileUpload accept="image/*" />
  <DialogHeader title="上傳" actions={<Button variant="text" iconOnly startIcon={X} aria-label="關閉" size="md" />} />
  {/* 附註 */}
</>)'
expect_block "77b. 字串 image/* 之後 header 按鈕明寫 md → BLOCK" 'header 內 field-height 控件'
run_hook "$PROD_TSX" 'export const M = () => <DropdownMenuContent><DropdownMenuLabel>{"說明 // 次要"}</DropdownMenuLabel> <DropdownMenuItem onSelect={toggle}><Switch checked={on} />全寬</DropdownMenuItem></DropdownMenuContent>'
expect_block "77c. 字串裡 \" // \" 之後同一行 DropdownMenuItem 放 Switch → BLOCK" 'DropdownMenuCheckboxItem'
# 78. CI 重播是 LC_ALL=C:中文剛好落在第 80 位元組的違規片段,截斷後的訊息仍是合法 UTF-8(以前按位元組切出半個「釘」)
LC_ALL=C LANG=C run_hook "$PROD_TSX" 'export const A = () => <DialogHeader title="代理" actions={<Button variant="text" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選這段對話到側欄最上方方便之後找" size="md" />} />'
if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | python3 -c 'import sys; sys.stdin.buffer.read().decode("utf-8")' 2>/dev/null \
  && printf '%s' "$STDERR_TEXT" | grep -qF 'aria-label="釘'; then
  echo "  PASS  78. LC_ALL=C 下截斷含中文的違規片段 → 合法 UTF-8"; PASS=$((PASS+1))
else
  echo "  FAIL  78. LC_ALL=C 下截斷含中文的違規片段 → 不是合法 UTF-8 或沒擋(exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 78"
fi

# ── 0.1.0-beta.168 eng32h(BL-712 / BL-654 / BL-689 / BL-713;下游 workspace ENG-32 回報)──
# 每條兩面:違規那一筆紅、合法寫法不紅(M34 broad-vs-narrow)。
# C17 擴:Tooltip 包著的按鈕、Separator 別名、orientation 寫成變數都算按鈕旁的直線;非按鈕(meta 列)與水平不算
run_hook "$PROD_TSX" "import { Button, Separator, Tooltip } from '@qijenchen/design-system'
export const T = () => <div className=\"flex items-center\"><Tooltip content=\"複製連結\"><Button iconOnly startIcon={Link} aria-label=\"複製連結\" /></Tooltip><Separator orientation=\"vertical\" /><span>作者</span></div>"
expect_block "79a. C17 Tooltip 包著的按鈕旁 vertical Separator → BLOCK" 'ButtonDivider'
run_hook "$PROD_TSX" "import { Button, Separator as Divider } from '@qijenchen/design-system'
export const T = () => <div className=\"flex items-center\"><Button>編輯</Button><Divider orientation=\"vertical\" /><Button>刪除</Button></div>"
expect_block "79b. C17 Separator as Divider 夾在按鈕間 → BLOCK" 'ButtonDivider'
run_hook "$PROD_TSX" "import { Button, Separator } from '@qijenchen/design-system'
export const T = ({ dir }) => <div className=\"flex items-center\"><Button>編輯</Button><Separator orientation={dir} /><Button>刪除</Button></div>"
expect_block "79c. C17 orientation={變數} 夾在按鈕間 → BLOCK" 'ButtonDivider'
run_hook "$PROD_TSX" "import { Separator, Tooltip } from '@qijenchen/design-system'
export const T = () => <div className=\"flex items-center text-fg-muted\"><Tooltip content=\"建立時間\"><span>3 天前</span></Tooltip><Separator orientation=\"vertical\" /><span>王小明</span></div>"
expect_silent "79d. C17 Tooltip 包著文字(meta 列)旁 vertical Separator → 不報"
run_hook "$PROD_TSX" "import { Button, Separator } from '@qijenchen/design-system'
export const T = () => <div><Button>編輯</Button><Separator orientation={\"horizontal\"} /><Button>刪除</Button></div>"
expect_silent "79e. C17 orientation={\"horizontal\"} → 不報"
# C24 反向清單(BL-689):所有 DS *Header(名單從 DS 原始碼現讀)的 actions 與子樹
run_hook "$PROD_TSX" "import { SidebarHeader, Button } from '@qijenchen/design-system'
export const S = () => <SidebarHeader><Button size=\"md\" startIcon={Plus}>新增專案</Button></SidebarHeader>"
expect_block "80a. C24 SidebarHeader 子樹的 Button 明寫 md → BLOCK" 'header 內 field-height 控件'
run_hook "$PROD_TSX" "import { DialogPaneHeader, Button } from '@qijenchen/design-system'
export const S = () => <DialogPaneHeader title=\"篩選\" actions={<Button variant=\"text\" size=\"lg\">清除</Button>} />"
expect_block "80b. C24 DialogPaneHeader actions 的 Button 明寫 lg → BLOCK" 'header 內 field-height 控件'
run_hook "$PROD_TSX" "import { SidebarHeader, Button } from '@qijenchen/design-system'
export const S = () => <><SidebarHeader><Button size=\"sm\" startIcon={Plus}>新增專案</Button></SidebarHeader><Button>外面的鈕</Button></>"
expect_silent "80c. C24 header 內 size=sm、header 外預設 Button → 不報"
# C25 擴:CheckboxItem / RadioItem / SubTrigger 列、列裡的 Button
run_hook "$PROD_TSX" "import { DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, Switch } from '@qijenchen/design-system'
export const M = () => <DropdownMenu><DropdownMenuContent><DropdownMenuCheckboxItem checked={on}>顯示已完成 <Switch checked={on} /></DropdownMenuCheckboxItem></DropdownMenuContent></DropdownMenu>"
expect_block "81a. C25 CheckboxItem 裡放 Switch → BLOCK" '選單列(DropdownMenuItem / CheckboxItem / RadioItem / SubTrigger)'
run_hook "$PROD_TSX" "import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, Button } from '@qijenchen/design-system'
export const M = () => <DropdownMenu><DropdownMenuContent><DropdownMenuItem>封存專案 <Button size=\"sm\">確認</Button></DropdownMenuItem></DropdownMenuContent></DropdownMenu>"
expect_block "81b. C25 DropdownMenuItem 裡放 Button → BLOCK" '選單列(DropdownMenuItem / CheckboxItem / RadioItem / SubTrigger)'
run_hook "$PROD_TSX" "import { DropdownMenu, DropdownMenuContent, DropdownMenuSub, DropdownMenuSubTrigger, Checkbox } from '@qijenchen/design-system'
export const M = () => <DropdownMenu><DropdownMenuContent><DropdownMenuSub><DropdownMenuSubTrigger><Checkbox /> 移到</DropdownMenuSubTrigger></DropdownMenuSub></DropdownMenuContent></DropdownMenu>"
expect_block "81c. C25 SubTrigger 裡放 Checkbox → BLOCK" '選單列(DropdownMenuItem / CheckboxItem / RadioItem / SubTrigger)'
run_hook "$PROD_TSX" "import { DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, MenuItem, Switch } from '@qijenchen/design-system'
export const M = () => <><DropdownMenu><DropdownMenuContent><DropdownMenuCheckboxItem indicator=\"switch\" checked={on}>通知</DropdownMenuCheckboxItem></DropdownMenuContent></DropdownMenu><MenuItem label=\"深色模式\" end={<Switch tabIndex={-1} aria-hidden checked={dark} />} /></>"
expect_silent "81d. C25 CheckboxItem indicator=switch、MenuItem 尾端 Switch tabIndex=-1 aria-hidden → 不報"
# A parameter can shadow either import. Only its own lexical uses are local.
C25_IMPORT="import { DropdownMenuRadioItem, Switch } from '@qijenchen/design-system'"
C25_LOCAL='function Demo(Switch){return <DropdownMenuRadioItem><Switch/></DropdownMenuRadioItem>}'
run_hook "$PROD_TSX" "$C25_IMPORT
$C25_LOCAL"
expect_silent "81e. C25 same-name parameter does not refer to the imported switch"
run_hook "$PROD_TSX" "$C25_IMPORT
$C25_LOCAL
const row = <DropdownMenuRadioItem><Switch/></DropdownMenuRadioItem>"
expect_block "81f. C25 same spelling outside the function is still DS" '選單列(DropdownMenuItem / CheckboxItem / RadioItem / SubTrigger)'

# C26 頁尾取消鈕
run_hook "$PROD_TSX" "import { DialogFooter, Button } from '@qijenchen/design-system'
export const F = () => <DialogFooter><Button variant=\"secondary\">取消</Button><Button variant=\"primary\">儲存</Button></DialogFooter>"
expect_block "82a. C26 DialogFooter 取消鈕寫 variant=secondary → BLOCK" '對話框 / 側板頁尾的取消'
run_hook "$PROD_TSX" "import { DialogFooter, Button } from '@qijenchen/design-system'
export const F = () => <DialogFooter><Button>Cancel</Button><Button variant=\"primary\">Save</Button></DialogFooter>"
expect_silent "82b. C26 取消鈕沒寫 variant(預設 tertiary)→ 不報"
# BL-712。與產品的取消鈕反例對照，不能把取消訂單、條件本身或相斥分支當成取消鈕。
footer_case() {
  run_hook "$PROD_TSX" "import { SheetFooter as Foot, Button } from '@qijenchen/design-system'
export const F = () => <Foot><Button $1</Button></Foot>"
}
footer_case "variant=\"secondary\">{L('Cancel', '取消')}"
expect_block "C26 兩個語系都是取消" '對話框 / 側板頁尾的取消'
footer_case 'variant="text">{tx.cancel}'
expect_block "C26 字表的取消" '對話框 / 側板頁尾的取消'
footer_case "variant=\"text\">{n > 0 ? 'Keep role' : 'Cancel'}"
expect_block "C26 文字分支是取消" '對話框 / 側板頁尾的取消'
footer_case "variant={busy ? 'tertiary' : 'text'}>Cancel"
expect_block "C26 取消鈕的 variant 有錯誤分支" '對話框 / 側板頁尾的取消'
footer_case 'variant="secondary">{tx.cancelOrder}'
expect_silent "C26 取消訂單不是取消"
footer_case "variant=\"secondary\">{action === 'Cancel' ? 'Keep' : 'Save'}"
expect_silent "C26 條件不顯示"
footer_case "variant={busy ? 'tertiary' : 'primary'}>{busy ? 'Cancel' : 'Save'}"
expect_silent "C26 不組合互斥分支"
footer_case "variant={busy ? 'tertiary' : 'tertiary'}>{tx.cancel}"
expect_silent "C26 所有分支都是 tertiary"
footer_case 'variant="primary">{tx.common.close}'
expect_block "C26 分層字表的關閉" '對話框 / 側板頁尾的取消'
footer_case "variant=\"secondary\">{L('Cancel sending', '取消傳送')}"
expect_silent "C26 取消傳送是業務動作"
footer_case 'variant="primary">{tx.common.closeAccount}'
expect_silent "C26 關閉帳號不是關閉視窗"
footer_case 'variant="primary"><b>Cancel</b>'
expect_block "C26 取消鈕文字有粗體" '對話框 / 側板頁尾的取消'
footer_case "variant={'secondary' as const}>取消"
expect_block "C26 取消鈕的 variant 為 const 斷言" '對話框 / 側板頁尾的取消'
footer_case "variant={('secondary' as const)}><><strong><span>{tx.common.back}</span></strong></>"
expect_block "C26 多層純文字包裝與括號" '對話框 / 側板頁尾的取消'
footer_case "variant='primary'><em>{'Close' as const}</em>"
expect_block "C26 關閉文字為 const 斷言" '對話框 / 側板頁尾的取消'
footer_case "variant={'tertiary' as const}><b>取消</b>"
expect_silent "C26 取消按鈕仍用 tertiary"
footer_case 'variant="primary"><b>取消</b>訂單'
expect_silent "C26 不取業務動作的局部文字"
footer_case 'variant="primary"><b>Cancel</b><b> order</b>'
expect_silent "C26 不取兄弟節點的局部文字"
footer_case 'variant="primary"><span hidden>Close</span>'
expect_silent "C26 不從隱藏文字推定按鈕用途"
footer_case "variant={select('secondary' as const)}>取消"
expect_silent "C26 不猜函式傳回的 variant"
footer_case "variant={'secondary' as const}><span>{action === 'Cancel' ? 'Keep' : 'Save'}</span>"
expect_silent "C26 包裝內的條件不是顯示值"
# 做完了的那一顆用 primary:寫「完成」「Done」「知道了」放行;還寫「關閉」「Close」照擋,訊息要講怎麼改字。
footer_case 'variant="primary">完成'
expect_silent "C26 做完了寫「完成」用 primary"
footer_case 'variant="primary">Done'
expect_silent "C26 做完了寫 Done 用 primary"
footer_case 'variant="primary">知道了'
expect_silent "C26 做完了寫「知道了」用 primary"
footer_case 'variant="primary">關閉'
expect_block "C26 寫「關閉」用 primary → 擋,訊息講怎麼改字" '字改成「完成」「Done」「知道了」'
footer_case 'variant="primary">Close'
expect_block "C26 寫 Close 用 primary → 擋,訊息講怎麼改字" '字改成「完成」「Done」「知道了」'
run_hook "$PROD_TSX" "import { DialogFooter, Button } from '@qijenchen/design-system'
// @footer-cancel-variant-ok: 安裝精靈最後一頁,沿用作業系統的用字
export const F = () => <DialogFooter><Button variant=\"primary\">Close</Button></DialogFooter>"
expect_silent "C26 寫了理由的 Close 放行"
# 82c. 同一批有改名匯入、跨行、同名元件。原文、遮罩攤平與保留行號三條路都要中和本地標籤。
LOCAL_VIEWS='import { Choice as RadioGroupItem,
  DropdownMenuCheckboxItem, DialogFooter } from "./local"
import { Button, Switch } from "@qijenchen/design-system"
export const Example = () => <>
  <RadioGroupItem value="local" />
  <DropdownMenuCheckboxItem><Switch /></DropdownMenuCheckboxItem>
  <DialogFooter><Button variant="text">Cancel</Button></DialogFooter>
  {/* <DS.DropdownMenuCheckboxItem><Switch /></DS.DropdownMenuCheckboxItem> */}
</>'
run_hook "$PROD_TSX" "$LOCAL_VIEWS"
expect_silent "82c. 批次處理保留本地標籤與註解例外"
run_hook "$PROD_TSX" "$LOCAL_VIEWS
export const Bad = () => <DS.DialogFooter><DS.Button variant=\"text\">Cancel</DS.Button></DS.DialogFooter>"
expect_block "82d. 本地同名不掩蓋 DS 違規，保留第 10 行" '第 10 行 Cancel'
# C27 用 className 改元件有參數管的尺寸(參數清單從 DS 原始碼現讀)
run_hook "$PROD_TSX" "import { Avatar } from '@qijenchen/design-system'
export const A = () => <Avatar className=\"size-9\" />"
expect_block "83a. C27 Avatar className=size-9(size 參數管)→ BLOCK" '元件有尺寸參數卻用 className 改同一軸'
run_hook "$PROD_TSX" "import { DialogContent } from '@qijenchen/design-system'
export const A = () => <DialogContent className=\"max-w-[440px]\">x</DialogContent>"
expect_block "83b. C27 DialogContent className=max-w-[440px](width 參數管)→ BLOCK" '元件有尺寸參數卻用 className 改同一軸'
run_hook "$PROD_TSX" "import { SheetContent } from '@qijenchen/design-system'
export const A = () => <SheetContent width={480} className=\"w-full\">x</SheetContent>"
expect_block "83c. C27 SheetContent 同時傳 width 與 className w-full → BLOCK" '元件有尺寸參數卻用 className 改同一軸'
run_hook "$PROD_TSX" "import { SheetContent, PopoverContent, Avatar } from '@qijenchen/design-system'
export const A = () => <><SheetContent className=\"w-full sm:max-w-lg\">x</SheetContent><PopoverContent className=\"w-80\">y</PopoverContent><Avatar size={36} className=\"min-w-0\" /></>"
expect_silent "83d. C27 沒傳參數時 className 有效(Sheet / Popover)、min-w-0 → 不報"
# ── 83M:CI 重播共用 DS 推導值(BL-626;lib/_provider_paths.sh GOVERNANCE_REPLAY_MEMO_PY)──
# C24 標頭名單與 C27 尺寸參數表只跟 DS 原始碼有關,CI 重播同一次執行只算一次。兩面:預放一筆「不同的」紀錄 → 判定跟著紀錄走
#(證明真的讀它、沒有重掃);拿掉紀錄 → 照原判定並寫回;紀錄 / 暫存夾不合規格、或不是 CI 重播卻帶暫存夾 → exit 70(不靜默重掃)。
MEMO_DIR="$TMP_DIR/replay-memo"
mkdir -m 700 "$MEMO_DIR"
DS_SRC_REAL=$(python3 -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$SCRIPT_DIR/../../../src")
MEMO_KEY=$(python3 -c 'import hashlib, sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest())' "$DS_SRC_REAL")
HEADER_MEMO="$MEMO_DIR/r3-header-names-$MEMO_KEY.json"
PROPS_MEMO="$MEMO_DIR/c27-size-props-$MEMO_KEY.json"
SIDEBAR_HEADER_SRC="import { SidebarHeader, Button } from '@qijenchen/design-system'
export const S = () => <SidebarHeader><Button size=\"md\" startIcon={Plus}>新增專案</Button></SidebarHeader>"
AVATAR_SIZE_SRC="import { Avatar } from '@qijenchen/design-system'
export const A = () => <Avatar className=\"size-9\" />"
( umask 077; jq -n --arg root "$DS_SRC_REAL" '{schemaVersion: 1, mode: "r3-header-names", root: $root, value: "ChromeHeader|SurfaceHeader"}' > "$HEADER_MEMO" )
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$SIDEBAR_HEADER_SRC"
expect_silent "83M1a. 預放標頭名單紀錄(不含 SidebarHeader)→ 照紀錄不報(= 80a 被紀錄改判)"
rm -f "$HEADER_MEMO"
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$SIDEBAR_HEADER_SRC"
expect_block "83M1b. 沒有紀錄 → 重讀 DS 原始碼,照 80a 擋" 'header 內 field-height 控件'
if jq -e --arg root "$DS_SRC_REAL" '.root == $root and .mode == "r3-header-names" and (.value | split("|") | index("SidebarHeader") != null)' "$HEADER_MEMO" >/dev/null 2>&1; then
  echo "  PASS  83M1c. 重讀後寫回標頭名單紀錄(含 SidebarHeader)"; PASS=$((PASS+1))
else
  echo "  FAIL  83M1c. 重讀後沒有寫回含 SidebarHeader 的紀錄"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 83M1c"
fi
( umask 077; jq -n --arg root "$DS_SRC_REAL" '{schemaVersion: 1, mode: "c27-size-props", root: $root, value: {"__loaded__": {}}}' > "$PROPS_MEMO" )
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$AVATAR_SIZE_SRC"
expect_silent "83M2a. 預放空的尺寸參數表紀錄 → 照紀錄不報(= 83a 被紀錄改判)"
rm -f "$PROPS_MEMO"
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$AVATAR_SIZE_SRC"
expect_block "83M2b. 沒有紀錄 → 重讀 DS 原始碼,照 83a 擋" '元件有尺寸參數卻用 className 改同一軸'
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$AVATAR_SIZE_SRC"
expect_block "83M2c. 讀回剛寫的紀錄 → 判定與重讀相同" '元件有尺寸參數卻用 className 改同一軸'
expect_exit_70() {
  if [ "$EXIT" = "70" ] && echo "$STDERR_TEXT" | grep -qF 'GOVERNANCE_INTEGRITY'; then
    echo "  PASS  $1"; PASS=$((PASS+1))
  else
    echo "  FAIL  $1(預期 exit 70 + GOVERNANCE_INTEGRITY,實際 exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"
  fi
}
GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$AVATAR_SIZE_SRC"
expect_exit_70 "83M3. 不是 CI 重播卻帶共用暫存夾 → exit 70"
( umask 077; jq -n --arg root "$DS_SRC_REAL" '{schemaVersion: 1, mode: "r3-header-names", root: $root, value: ["SidebarHeader"]}' > "$HEADER_MEMO" )
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$SIDEBAR_HEADER_SRC"
expect_exit_70 "83M4. 標頭名單紀錄形狀不對 → exit 70(不退回兩支 primitive 的名單)"
rm -f "$HEADER_MEMO"
( umask 077; jq -n --arg root "$DS_SRC_REAL" '{schemaVersion: 1, mode: "c27-size-props", root: $root, value: {"Avatar": {"size": [false]}}}' > "$PROPS_MEMO" )
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$AVATAR_SIZE_SRC"
expect_exit_70 "83M5. 尺寸參數表紀錄形狀不對 → exit 70"
rm -f "$PROPS_MEMO"
chmod 755 "$MEMO_DIR"
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" run_hook "$PROD_TSX" "$AVATAR_SIZE_SRC"
expect_exit_70 "83M6. 共用暫存夾權限開給別人 → exit 70"
rm -rf "$MEMO_DIR"
# C28 空值自己寫 N/A / —
run_hook "$PROD_TSX" "import { DescriptionItem } from '@qijenchen/design-system'
export const D = () => <DescriptionItem label=\"Owner\">{owner ?? 'N/A'}</DescriptionItem>"
expect_block "84a. C28 DescriptionItem 值寫 'N/A' → BLOCK" '空值自己寫'
run_hook "$PROD_TSX" "import { DataTable } from '@qijenchen/design-system'
const columns = [{ accessorKey: 'owner', cell: ({ row }) => row.original.owner ?? '—' }]
export const D = () => <DataTable columns={columns} data={rows} />"
expect_block "84b. C28 DataTable 欄 cell 回傳 '—' → BLOCK" '空值自己寫'
run_hook "$PROD_TSX" "import { DescriptionItem } from '@qijenchen/design-system'
export const D = () => <><DescriptionItem label=\"Owner\">{owner}</DescriptionItem><span>{note ?? 'N/A'}</span></>"
expect_silent "84c. C28 傳原值、一般內文 <span> 的 N/A → 不報"
KIND_OPTIONS="const KINDS: SelectOption[] = [{ value: 'home', label: '住家 [1]' }, { value: 'n/a', label: '不適用' }]"
for picked in "<Select defaultValue=\"n/a\" options={[{ value: 'n/a', label: '不適用' }]} />" \
  "<Select value={kind ?? 'n/a'} options={KINDS} />" \
  "<Select value={kind ?? 'n/a'} groups={[{ label: '其他', options: [{ value: 'n/a', label: '不適用' }] }]} />" \
  "<Combobox value={kinds ?? ['n/a']} options={KINDS} onChange={setKinds} />" \
  "<Select value={kind ?? 'n/a'} options={[...KINDS, { value: 'other', label: '其他' }]} />" \
  "<SelectMenu value={kind ?? 'n/a'} options={KINDS}><Button>類別</Button></SelectMenu>" \
  "<ChipGroup defaultValue=\"n/a\"><Chip value=\"n/a\">不適用</Chip></ChipGroup>"; do
  run_hook "$PROD_TSX" "import { Button, Select, Combobox, SelectMenu, Chip, ChipGroup, type SelectOption } from '@qijenchen/design-system'
$KIND_OPTIONS
export const D = () => $picked"
  expect_silent "84d. C28 選項的識別值 n/a $picked → 不報"
done
# 選項不在這個檔(匯入、參數、函式)= 讀不到有沒有這個識別值 → 不判(2026-12-22,BL-842)
for elsewhere in "<Select value={kind ?? 'n/a'} options={KINDS} />" "<Select value={kind ?? 'n/a'} options={kindOptions(locale)} />" "<Combobox value={kinds ?? ['n/a']} groups={props.groups} onChange={setKinds} />" "<Select value={kind ?? 'n/a'} options={[...KINDS, { value: 'other', label: '其他' }]} />" "<Select value={kind ?? 'n/a'} options={[...kindOptions(locale)]} />"; do
  run_hook "$PROD_TSX" "import { Select, Combobox } from '@qijenchen/design-system'
import { KINDS, kindOptions } from './kinds'
export const D = (props) => $elsewhere"
  expect_silent "84d0. C28 選項來自別的檔 $elsewhere → 不報"
done
for shown in "<Select value={owner ?? 'N/A'} options={PEOPLE} />" "<Select value={owner ?? 'N/A'} options={KINDS} />" "<Combobox value={owners ?? ['—']} options={[{ value: 'a', label: '—' }]} />"; do
  run_hook "$PROD_TSX" "import { Select, Combobox, type SelectOption } from '@qijenchen/design-system'
$KIND_OPTIONS
const PEOPLE = [{ value: 'a', label: 'N/A' }]
export const D = () => $shown"
  expect_block "84d1. C28 選項裡沒有這個值 $shown → BLOCK" '空值自己寫'
done
run_hook "$PROD_TSX" "import { SelectionItem, RadioGroupItem } from '@qijenchen/design-system'
export const D = () => <SelectionItem control={<RadioGroupItem value=\"n/a\" />} label=\"不適用\" />"
expect_silent "84d2. C28 單選的識別值 n/a → 不報"
run_hook "$PROD_TSX" "import { Input, Select } from '@qijenchen/design-system'
export const D = () => <><Select options={[{ value: 'none', label: '不適用' }]} /><Input value={owner ?? 'N/A'} /></>"
expect_block "84e. C28 欄位顯示值寫 'N/A' → BLOCK" '空值自己寫'
for shown in "<StatItem label=\"Owner\" value={owner ?? '—'} />" "<InfoItem value=\"N/A\" />" "<MetricContent value={owner ?? 'N/A'} />"; do
  run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
const show = ({ value }) => <span>{value}</span>
const StatItem = show, InfoItem = show, MetricContent = show
export const D = () => <><Button>編輯</Button>$shown</>"
  expect_block "84f. C28 名字像選項的顯示元件 $shown → BLOCK" '空值自己寫'
done
run_hook "$PROD_TSX" "import { Input, Select, Chip } from '@qijenchen/design-system'
export const D = () => <><Select value={kind} options={[{ value: 'N/A', label: '不適用' }]} /><Chip value=\"N/A\">不適用</Chip><Input value={owner ?? 'N/A'} /></>"
expect_block "84g. C28 同檔有同名選項,欄位顯示值照判 → BLOCK" '空值自己寫'
run_hook "$PROD_TSX" "import { Tabs, TabsTrigger, TabsContent, SegmentedControl, SegmentedControlItem } from '@qijenchen/design-system'
export const D = () => <><Tabs value={tab ?? 'n/a'}><TabsTrigger value=\"n/a\">不適用</TabsTrigger><TabsContent value=\"n/a\">x</TabsContent></Tabs><SegmentedControl defaultValue=\"n/a\"><SegmentedControlItem value=\"n/a\">不適用</SegmentedControlItem></SegmentedControl></>"
expect_silent "84h. C28 分頁、分段的識別值 n/a → 不報"
# C29 送出鈕手寫 trim 停用條件
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const S = () => <Button type=\"submit\" disabled={!title.trim()}>建立</Button>"
expect_block "85a. C29 type=submit disabled={!title.trim()} → BLOCK" '表單送出鈕手寫停用條件'
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const S = () => <><Button disabled={find.trim().length === 0}>取代</Button><Button type=\"submit\" disabled={form.submitDisabled}>建立</Button></>"
expect_silent "85b. C29 非送出鈕(取代)與 form.submitDisabled → 不報"
# C30 版面區塊整塊塗 bg-muted(BL-712 第 4 種)
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = () => <aside aria-label=\"Details\" className=\"w-80 border-l border-divider bg-muted\">Assignee</aside>"
expect_block "86a. C30 <aside> 整塊 bg-muted → BLOCK" '版面區塊'
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = ({ locked }) => <><aside className=\"w-80 border-l border-divider\">a</aside><div className=\"bg-muted\" /><section className={cn(\"p-4\", locked && \"bg-muted\")}>b</section></>"
expect_silent "86b. C30 aside 只有分隔線、<div> bg-muted、條件式 locked && bg-muted → 不報"
# C31 送出時空值用 Toast 擋(BL-654 ④1)
run_hook "$PROD_TSX" "import { Button, Input, toast } from '@qijenchen/design-system'
export function F() {
  const [title, setTitle] = useState('')
  const submit = () => { if (!title.trim()) { toast.error('Enter a title'); return } saveTask(title) }
  return <form onSubmit={(e) => { e.preventDefault(); submit() }}><Input value={title} onChange={(e) => setTitle(e.target.value)} /><Button type=\"submit\" variant=\"primary\">Create</Button></form>
}"
expect_block "87a. C31 onSubmit 裡空值分支 toast.error + return → BLOCK" '送出時欄位沒填用 Toast 擋'
run_hook "$PROD_TSX" "import { Button, Input, toast } from '@qijenchen/design-system'
export function F() {
  const [title, setTitle] = useState('')
  const submit = async () => { const res = await fetch('/api'); if (!res.ok) { toast.error('Could not save'); return } toast.success('Saved') }
  const copy = () => { if (!title.trim()) { toast.error('Nothing to copy'); return } }
  return <form onSubmit={(e) => { e.preventDefault(); submit() }}><Input value={title} onChange={(e) => setTitle(e.target.value)} /><Button onClick={copy}>Copy</Button><Button type=\"submit\">Create</Button></form>
}"
expect_silent "87b. C31 伺服器回錯 / 成功 Toast、非送出動作的空值 Toast → 不報"
# BL-713:產品 .css 也進同一份判準(r3 Pattern 8;theme 入口不擋)
PROD_CSS="/Users/x/proj/apps/web/src/doc.css"
run_hook "$PROD_CSS" '.doc-title { font-size: 13px; }'
expect_block "88a. 產品 .css 寫死 font-size → BLOCK" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '@import "tailwindcss";
@import "@qijenchen/design-system/tokens.css";
@theme { --font-display: var(--font-sans); }
.doc-title { font-size: var(--text-body); padding: 0; }'
expect_silent "88b. theme 入口 / var() / 0 → 不報"
# 主題入口檔只略過 @theme / @import / @source(2026-12-22):一般規則寫死字級與一般 .css 同一個判定
run_hook "/Users/x/proj/apps/web/src/globals.css" "@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
.scroll-hover { font-size: 13px; }"
expect_block "88c. 主題入口檔裡一般規則 font-size: 13px → BLOCK" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.scroll-hover { font-size: 13px; }'
expect_block "88d. 一般 .css 同一行 font-size: 13px → BLOCK" '硬寫色值/字級/shadow'

run_hook "$PROD_CSS" 'html { font-size: 100%; }'
expect_silent "88d2. font-size: 100%(沿用外層字級)→ 不報"
run_hook "$PROD_CSS" '.doc-title { font-size: 110%; }'
expect_block "88d3. font-size: 110% → BLOCK" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc-title { font-size:
  13px; }'
expect_block "88e. 跨行 font-size → BLOCK" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc-title { font-size: var(--font, 13px); content: "sample; font-size: 13px;"; }'
expect_silent "88f. 字級 fallback 和字串不是固定字級"
run_hook "$PROD_CSS" '.spec-h3 { font: 600 15px/22px var(--spec-font); margin: 0; }'
expect_block "88g. font 簡寫與長寫應同樣擋固定字級" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" $'.title { FONT: italic 600\r\n  /* size */ .9EM / 1.3 "UI"; }'
expect_block "88h. 簡寫跨行、註解、大小寫與分開的斜線" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.title { font: 15px"UI"; }'
expect_block "88i. 字族可緊貼字級" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc { font: 600 var(--font-body-size, 15px)/22px "UI 14px"; }
  .lead { font: italic calc(1em / 2) / 24px var(--body); } .system { font: caption; }'
expect_silent "88j. 重量、行高、函式與字族不是固定字級"
run_hook "$PROD_CSS" '.doc { --font: 600 15px/22px serif; content: "font: 15px Arial;"; }
  /* font: 15px serif; */ @supports (font: 15px serif) { .doc { font: inherit; } }'
expect_silent "88k. 自訂屬性、字串、註解與支援度條件"
run_hook "$PROD_CSS" '@theme { --font-ui: serif; } .doc { font: 600 15px/22px serif; }'
expect_block "88l. 有 @theme 的檔,一般規則照判" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '/* @theme */
.b { font: 600 15px/22px serif; }'
expect_block "88m. 主題宣告只在註解裡，正文簡寫字級仍要判" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '/* .a { font: 600 15px/22px serif; }
.b { color:#afa; } */'
expect_silent "88n. 多行註解裡的字級和色值不誤判"

echo ""
# 同一個 r3 Pattern 8，原生色彩只接完整 CSS 的單值宣告。
run_hook "$PROD_CSS" '.doc { color: #34a; }'
expect_block "89a. 文字單色 hex" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc { background: rgb(27 34 48 / 72%) }'
expect_block "89b. 背景 rgb 空白與透明度" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc { border-color: RGBA(1, 2, 3, .5) !important; }'
expect_block "89c. 框色舊式 rgba 與 important" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc { content: "ok"; BACKGROUND-COLOR:
  /* accent */ #aBcDeF88 }'
expect_block "89d. 多行背景色、大小寫與八位 hex" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc { fill: #abc1; }'
expect_block "89e. fill 四位 hex" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '.doc { stroke: rgb(1,2,3); }'
expect_block "89f. stroke 三色通道" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" '/* .a { color: #fff; } */ .doc { --color: #bbb; --x: rgb(1,2,3); color: var(--ink, #222); background: color-mix(in srgb, #fff 50%, var(--bg)); }'
expect_silent "89g. 註解、自訂屬性、var 的後備值、混色"
run_hook "$PROD_CSS" '.emoji { color: rgb(from currentColor r g b / 1); fill: currentColor; stroke: url(#abc); background: rgb(var(--rgb) / .5); }'
expect_silent "89h. 相對色、參照、變數"
run_hook "$PROD_CSS" '.demo::after { content: ".doc { color: #00f; }"; background: url("data:image/svg+xml;fill:#abc;"); } @supports (color: #abc) { .x { color: inherit; } }'
expect_silent "89i. 內容字串、圖片資料與支援度條件"
run_hook "$PROD_CSS" '@theme { --color-ink: #222; } .doc { color: #111; }'
expect_block "89j. 主題入口內的一般規則" '硬寫色值/字級/shadow'
run_hook "$PROD_CSS" "@import 'tailwindcss';
@theme { --color-ink: #222; --text-x: 13px; }
.doc { color: var(--color-ink); }"
expect_silent "89j2. 主題區塊裡定義 token → 不報"
run_hook "$PROD_CSS" '/* @ds-misuse-allow: external print palette */ .doc { color: #111; }'
expect_silent "89k. 同一行寫了理由"
run_hook "$PROD_CSS" '.doc { color: #111; }' Edit
expect_silent "89l. 獨立片段可能在字串或註解中，留待整檔驗"
run_hook "$PROD_CSS" '.doc { --theme-map: { color: #abc; }; background: linear-gradient(#fff,#000); color: #12345; }'
expect_silent "89m. 變數內區塊、複合漸層與非法 hex"

# style={{ … }} 寫死的色值(2026-12-22;同一條判準的第三種寫法)
PROD_TSX="/Users/x/proj/apps/web/src/screens/Orders.tsx"
run_hook "$PROD_TSX" "export const A = () => (
  <p className=\"text-body\" style={{ color: '#d32f2f' }}>付款失敗</p>
)"
expect_block "90a. style 文字色 hex,指出行號" '第 2 行'
run_hook "$PROD_TSX" "export const A = ({ on }: P) => <p style={{ display: 'flex', backgroundColor: on ? 'rgb(1, 2, 3)' : undefined }}>x</p>"
expect_block "90b. 三元式其中一邊寫死 rgb" 'style={{ … }} 寫死色值'
run_hook "$PROD_TSX" "export const A = ({ hue, a }: P) => <p style={{ backgroundColor: \`hsl(\${hue} 58% 50%)\`, color: \`rgba(0, 0, 0, \${a})\` }}>x</p>"
expect_silent "90b2. 含插值的樣板字串(資料帶進來的顏色)→ silent"
run_hook "$PROD_TSX" "export const A = () => <p style={{ backgroundColor: \`hsl(210 58% 50%)\` }}>x</p>"
expect_block "90b3. 沒有插值的樣板字串 = 寫死" 'style={{ … }} 寫死色值'
run_hook "$PROD_TSX" "export const A = () => <p style={{ fontSize: 13 }}>x</p>"
expect_silent "90c. style 字級由 typography-inline-style 擋,這裡不重報"
run_hook "$PROD_TSX" "// style={{ color: '#fff' }}
export const A = ({ tag }: P) => <p style={{ color: tag.color, background: 'var(--surface, #fff)', width: 13, borderColor: 'currentColor' }}>訂單 #1024 {'#fff'}</p>"
expect_silent "90d. 資料帶進來的顏色、token、註解、內文的 #1024"
run_hook "$PROD_TSX" "// @ds-misuse-allow: external print palette
export const A = () => <p style={{ color: '#111' }}>x</p>"
expect_silent "90e. 上一行寫了理由"

# C32 疊放層級 / C33 動畫時間(2026-12-22,BL-732)。判法的細格在 scripts/tests/test-setup-governance.mjs,這裡只守接線、放行與訊息
run_hook "$PROD_TSX" 'export const A = () => <div className="fixed inset-0 z-50">x</div>'
expect_block "91a. 蓋整頁的 z-50 → 擋,指出行號" '第 1 行 z-50'
run_hook "$PROD_TSX" 'export const A = () => <div className="fixed inset-0 z-50">x</div>'
expect_block "91a2. 訊息給得出三條路" '@layer-allow:'
run_hook "$PROD_TSX" 'export const A = () => <div className="relative isolate"><i className="absolute z-[999]" /><b className="absolute z-10" /></div>'
expect_silent "91b. isolate 裡隨便排、20 以內 → 放行"
run_hook "$PROD_TSX" 'export const A = () => <Popover><PopoverContent><i className="absolute z-50" /></PopoverContent></Popover>'
expect_silent "91c. DS 浮層裡面自由疊 → 放行"
run_hook "$PROD_TSX" 'export const A = () => <PopoverContent className="z-[70] p-2">x</PopoverContent>'
expect_block "91d. 改 DS 浮層自己的層級 → 擋" '改了 DS 浮層自己的層級'
run_hook "$PROD_TSX" 'export const A = () => (
  // @layer-allow: 全頁編輯器要蓋過 AI agent 浮層
  <div className="fixed inset-0 z-[46]">x</div>
)'
expect_silent "91e. 上一行寫了理由 → 放行"
run_hook "$PROD_TSX" 'export const A = () => <div className="transition-colors duration-700">x</div>'
expect_block "91f. DS 沒有的時長 → 擋,指名 token" 'duration-[var(--motion-duration-overlay)]'
run_hook "$PROD_TSX" 'export const A = () => <div className="transition-colors duration-150 hover:duration-[var(--motion-duration-surface)]"><i className="animate-[blink_1s_infinite]" /></div>'
expect_silent "91g. DS 的時長、token、一直重複的動畫 → 放行"
run_hook "$PROD_TSX" 'export const A = () => <div className="duration-700" /* @motion-allow: 定位後的底色要停久一點 */>x</div>'
expect_silent "91h. 同一行寫了理由 → 放行"
run_hook "$PROD_CSS" '.a { position: fixed; z-index: 50; transition: opacity .3s; }'
expect_block "91i. .css 的 z-index" 'z-index: 50'
run_hook "$PROD_CSS" '.a { isolation: isolate; } .a .b { z-index: 90; transition: opacity .15s; }'
expect_silent "91j. .css 有 isolation 圈住、DS 的時長 → 放行"
run_hook "$PROD_TSX" '<div className="absolute z-50" />' Edit
expect_silent "91k. 片段看不到外層容器,留待整檔驗"
run_hook "$PROD_TSX" 'export const A = ({ open }) => <div style={{ position: "fixed", zIndex: open ? 1000 : 1 }}>x</div>'
expect_block "91l. style 條件式裡的層級(快篩要讓它進來)" 'zIndex: 1000'
run_hook "$PROD_CSS" '.a {
  transition:
    opacity 0.4s ease;
}'
expect_block "91m. .css 換行寫的時長(快篩要讓它進來)" 'opacity 0.4s ease'
run_hook "$PROD_TSX" 'export const A = () => (
  /** @layer-allow: 全頁白板要蓋過側欄 */
  <div className="fixed inset-0 z-[46]">x</div>
)'
expect_silent "91n. JSDoc 形式的理由 → 放行"

# C34 改到 DS 元件裡面(2026-12-22,BL-844):沒寫理由 → 擋,寫了一句具體理由 → 放行。判法的細格在 scripts/tests/test-setup-governance.mjs,這裡守接線、快篩與訊息。
mkdir -p "$TMP_DIR/apps/web/src"
printf '%s' 'export const Orders = () => <div className="orders" />' > "$TMP_DIR/apps/web/src/Orders.tsx"
run_hook "$PROD_CSS" '.orders [role="columnheader"] { background: var(--surface-raised); }'
expect_block "96a. .css 改 DataTable 的表頭格 → 擋,並給一句可以照抄再填的理由" '@ds-inside-allow: 要把<哪裡>改成<什麼>'
run_hook "$PROD_CSS" '.orders { border: 1px solid var(--border); }
.orders:has([data-state="open"]) { background: var(--surface-raised); }
[data-theme="dark"] .orders { color: var(--foreground); }'
expect_silent "96b. 改自己的外框、選擇器只當條件 → 放行"
run_hook "$PROD_CSS" '/* @ds-inside-allow: 表頭要分兩段看;DataTable 沒有表頭底色的參數 */
.orders [role="columnheader"] { background: var(--surface-raised); }'
expect_silent "96c. 上一行寫了理由 → 放行"
run_hook "$PROD_CSS" '/* @ds-inside-allow: 暫時 */
.orders [role="columnheader"] { background: var(--surface-raised); }'
expect_block "96c2. 理由只寫「暫時」→ 照擋,並說這一句不算" '寫的「暫時」看不出改什麼,不算理由'
run_hook "$PROD_CSS" '/* @ds-inside-allow: 要把<哪裡>改成<什麼>,DS 沒有這個參數 */
.orders [role="columnheader"] { background: var(--surface-raised); }'
expect_block "96c3. 照抄那一句沒填 → 照擋" '不算理由'
run_hook "$PROD_TSX" "import { Avatar } from '@qijenchen/design-system'
export const A = () => <Avatar alt=\"王小明\" className=\"[&>div]:!rounded-none\" />"
expect_block "96d. class 往 DS 元件裡面選 → 擋,並指出行號與參數" '第 2 行 [&>div]:!rounded-none(Avatar 畫的,參數有 size、shape'
run_hook "$PROD_TSX" "import { Avatar } from '@qijenchen/design-system'
// @ds-inside-allow: 要把拼貼頭像改成直角,DS 沒有這個參數
export const A = () => <Avatar alt=\"王小明\" className=\"[&>div]:!rounded-none\" />"
expect_silent "96d2. 上一行寫了理由 → 放行"
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = () => <div className=\"[&_svg]:rotate-90 [&>p]:mt-2\"><p>訂單</p><Button startIcon={ChevronRight} className=\"mt-4 self-end [&_svg]:rotate-90\">展開</Button></div>"
expect_silent "96e. 自己的元素、傳進去的圖示、元件最外層的外距與位置 → 放行"
GOVERNANCE_STATIC_REPLAY=1 run_hook "$PROD_CSS" '.orders [role="columnheader"] { background: var(--surface-raised); }'
expect_block "96f. 整庫重播一樣擋" '選到 DS 元件裡面'

# 95. 寫入後的 Edit / MultiEdit 只帶片段(BL-836):整檔合規就不擋,整檔也違規照擋
WHOLE_TSX="$TMP_DIR/apps/web/src/Whole.tsx"
run_whole_edit() { # $1 = 磁碟上寫完的整檔 $2 = 片段 $3 = 事件 $4 = 工具
  printf '%s\n' "$1" > "$WHOLE_TSX"
  STDERR_TEXT=$(jq -n --arg fp "$WHOLE_TSX" --arg c "$2" --arg e "${3:-PostToolUse}" --arg t "${4:-Edit}" \
    '{hook_event_name:$e,tool_name:$t,tool_input:{file_path:$fp,new_string:$c}}' | bash "$HOOK" 2>&1 >/dev/null) && EXIT=0 || EXIT=$?
}
WHOLE_RADIO='export const R = () => (
  <SelectionItem
    control={
      <RadioGroupItem value="mail" />
    }
    label="寄信通知"
  />
)'
run_whole_edit "$WHOLE_RADIO" '      <RadioGroupItem value="mail" />'
expect_silent "95a. 片段只有 RadioGroupItem,整檔已包在 SelectionItem → silent"
run_whole_edit "${WHOLE_RADIO//SelectionItem/Row}" '      <RadioGroupItem value="mail" />'
expect_block "95b. 整檔也沒有 SelectionItem → BLOCK" '沒寫 label'
run_whole_edit "import { SelectionItem, RadioGroupItem } from '@qijenchen/design-system'
${WHOLE_RADIO//<SelectionItem/<Row}" '      <RadioGroupItem value="mail" />'
expect_block "95m. 整檔只匯入 SelectionItem、沒包 → BLOCK" '沒寫 label'
run_whole_edit "$WHOLE_RADIO" '      <RadioGroupItem value="mail" />' PreToolUse
expect_block "95c. 寫入前磁碟還是舊檔,不拿來放行 → BLOCK" '沒寫 label'
run_whole_edit "$WHOLE_RADIO" '      <RadioGroupItem value="sms" />'
expect_block "95d. 片段不在磁碟檔裡(還沒寫進去)→ 照片段判" '沒寫 label'
WHOLE_MENU='export const M = () => (
  <SelectMenu
    options={STATUS}
    value={status}
  >
    <Button variant="secondary">狀態</Button>
  </SelectMenu>
)'
run_whole_edit "$WHOLE_MENU" '  <SelectMenu
    options={STATUS}'
expect_silent "95e. 片段只有 SelectMenu 的開頭,整檔的觸發點是 Button → silent"
run_whole_edit "${WHOLE_MENU//Button/Input}" '  <SelectMenu
    options={STATUS}'
expect_block "95f. 整檔的觸發點是欄位 → BLOCK" '直用但觸發點不是按鈕'
run_whole_edit "$WHOLE_MENU
$WHOLE_RADIO" '  <SelectMenu
    options={STATUS}
      <RadioGroupItem value="mail" />' PostToolUse MultiEdit
expect_silent "95g. MultiEdit 兩段接起來,整檔都合規 → silent"
run_whole_edit "// @ds-misuse-allow: 對外報價單的列印色票
export const P = () => <p className=\"text-[#111]\">報價</p>" '<p className="text-[#111]">報價</p>'
expect_silent "95h. 理由在上一行、不在片段裡 → silent"
run_whole_edit "export const P = () => <p className=\"text-[#111]\">報價</p>" '<p className="text-[#111]">報價</p>'
expect_block "95i. 整檔沒有豁免 → BLOCK" '硬寫色值/字級/shadow'
run_whole_edit "/*
 * 陰影不要用 shadow-md,改 elevation token
 */
export const P = () => <p className=\"text-body\">報價</p>" ' * 陰影不要用 shadow-md,改 elevation token'
expect_silent "95j. 片段是區塊註解的中間一行 → silent"
run_whole_edit "$WHOLE_RADIO
export const P = () => <p className=\"text-[#111]\">報價</p>" '      <RadioGroupItem value="mail" />'
expect_silent "95k. 檔案別處的既有問題不算到這次編輯頭上 → silent"
run_whole_edit "$WHOLE_RADIO
export const P = () => <p className=\"text-[#111]\">報價</p>" '      <RadioGroupItem value="mail" />
export const P = () => <p className="text-[#111]">報價</p>'
if [ "$EXIT" = 2 ] && grep -qF '硬寫色值/字級/shadow' <<<"$STDERR_TEXT" && ! grep -qF '沒 wrap' <<<"$STDERR_TEXT"; then
  echo "  PASS  95l. 兩條裡只有一條成立 → 只列成立的那條"; PASS=$((PASS+1))
else
  echo "  FAIL  95l. 兩條裡只有一條成立(exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 95l"
fi

# 92. 註解不是程式(BL-836)
for note in '// 不要用 shadow-md,改 elevation token' '{/* 舊寫法:text-[14px] */}' '/* <select> 改成 Select;<hr> 改成 Separator */' '// <a className="underline"> 已拿掉'; do
  run_hook "$PROD_TSX" "$note
export const A = () => <p className=\"text-body\">訂單</p>"
  expect_silent "92a. 註解提到違規寫法 → silent:$note"
done
run_hook "$PROD_TSX" '// 不要用 shadow-md,改 elevation token
export const A = () => <div className="shadow-md">訂單</div>'
expect_block "92b. 註解之外真的用了 → BLOCK" '硬寫色值/字級/shadow'
run_hook "$PROD_TSX" '// 之後要包 SelectionItem
export const R = () => <RadioGroupItem value="a" />'
expect_block "92c. 只在註解裡提到 SelectionItem 不算包了 → BLOCK" '沒寫 label'
run_hook "$PROD_TSX" "export const A = () => <a href=\"https://example.com/a\" className=\"shadow-md\">說明</a>"
expect_block "92d. 網址裡的 // 不是註解,後面照判 → BLOCK" '硬寫色值/字級/shadow'

# 93. C7 觸發點寫成三元運算式(BL-836)
for trigger in '{compact ? <Button iconOnly startIcon={Filter} aria-label="篩選" /> : <Button>篩選</Button>}' \
  '{compact ? (<IconButton aria-label="篩選:全部" />) : isAdmin ? <Button>管理</Button> : <Button onClick={() => open()}>篩選</Button>}' \
  '<DS.Button>篩選</DS.Button>{/* 觸發點 */}'; do
  run_hook "$PROD_TSX" "export const M = () => <SelectMenu options={STATUS}>$trigger</SelectMenu>"
  expect_silent "93a. 每一支都是按鈕 → silent:${trigger:0:40}"
done
for trigger in '{compact ? <Button>篩選</Button> : <Input value={x} />}' '{compact ? <Input value={x} /> : <Button>篩選</Button>}' \
  '{compact ? <Button>篩選</Button> : null}' '{trigger}' '<Input value={a ? 1 : 2} />' '<Button>篩選</Button><Input value={x} />'; do
  run_hook "$PROD_TSX" "export const M = () => <SelectMenu options={STATUS}>$trigger</SelectMenu>"
  expect_block "93b. 有一支不是按鈕 → BLOCK:${trigger:0:40}" '直用但觸發點不是按鈕'
done

# 94. 同一個值換一種寫法(BL-836)
for cls in 'className={cn("underline text-primary")}' 'className={cn("text-primary", active && "underline")}' 'className={`${base} underline`}' 'className={`text-primary ${on ? "underline" : ""}`}' "className={'underline'}"; do
  run_hook "$PROD_TSX" "export const A = () => <a onClick={() => go()} $cls>檢視全部</a>"
  expect_block "94a. 手刻底線 $cls → BLOCK" '手刻 underline 連結字'
done
for cls in 'className={cn("no-underline text-primary")}' 'className={cn("hover:underline")}' 'className={cn(mark === "underline" && "text-primary")}' 'className="text-primary" data-mark={cn("underline")}'; do
  run_hook "$PROD_TSX" "export const A = () => <a $cls>檢視全部</a>"
  expect_silent "94b. 不是底線 class $cls → silent"
done
for cls in 'className={cn("w-40")}' 'className={`md:w-[180px] ${x}`}' 'className={wide ? "w-80" : "w-40"}' 'className={cn("!w-40", x)}'; do
  run_hook "$PROD_TSX" "export const A = () => <Select options={ROLES} $cls />"
  expect_block "94c. 欄位硬寬 $cls → BLOCK" 'Field 家族控件 className 硬寬'
done
for cls in 'className={cn("min-w-0 max-w-[240px]")}' 'className={cn("flex-1", x)}' 'className={cn(size === "w-40" && "shrink-0")}'; do
  run_hook "$PROD_TSX" "export const A = () => <DatePicker value={d} $cls />"
  expect_silent "94d. 不是硬寬 $cls → silent"
done
run_hook "$PROD_TSX" 'export const A = () => <h3>{`${title} (${items.length})`}</h3>'
expect_block "94e. 標題與計數寫成樣板字串 → BLOCK" '計數括號串接'
run_hook "$PROD_TSX" 'export const A = () => <section aria-label={`${title} (${items.length})`} onClick={() => go()}><h3>{title}</h3><p>{`${name} (${unit})`}</p></section>'
expect_silent "94f. 讀屏名稱、括號裡不是計數 → silent"
run_hook "$PROD_TSX" 'export const F = () => <Chip value={f}>{`${labels[f]} (${count(f)})`}</Chip>'
expect_block "94m. 標題用索引、計數用呼叫 → BLOCK" '計數括號串接'
run_hook "$PROD_TSX" '// @count-in-label-ok: 匯出成純文字
export const A = () => <h3>{`${title} (${items.length})`}</h3>'
expect_silent "94g. 有理由的豁免 → silent"
# 專用標記只放行那一處(BL-1001):以前寫一次就放行整個檔的那一條。逐個標記四種:沒寫 → 擋;緊貼上一行 → 放行;寫在檔頭 → 擋;兩處只寫一句 → 擋
marker_scope() {
  local marker="$1" pre="$2" bad="$3" post="$4" note="{/* @$1: 有理由的寫法 */}"
  run_hook "$PROD_TSX" "$pre
$bad
$post"
  expect_block "95. 沒寫標記 $marker → BLOCK" "@$marker:"
  run_hook "$PROD_TSX" "$pre
$note
$bad
$post"
  expect_silent "95. 緊貼上一行 $marker → silent"
  run_hook "$PROD_TSX" "// @$marker: 有理由的寫法
import x from 'x'
$pre
$bad
$post"
  expect_block "95. 寫在檔頭 $marker → BLOCK" "@$marker:"
  run_hook "$PROD_TSX" "$pre
$note
$bad
<p/>
$bad
$post"
  expect_block "95. 兩處只寫一句 $marker → BLOCK" "@$marker:"
}
marker_scope cat-solid-ok 'const A = () => <div>' '<b className="bg-[var(--color-red-6)] text-white">x</b>' '</div>'
marker_scope count-in-label-ok 'const A = () => <div>' '<h3>{title} ({count})</h3>' '</div>'
marker_scope dialog-chrome-ok 'const A = () => <Dialog open>' '<DialogHeader><Button startIcon={X} iconOnly aria-label="x"/></DialogHeader>' '</Dialog>'
marker_scope dropdown-item-control-ok 'const A = () => <DropdownMenu>' '<DropdownMenuItem><Switch/></DropdownMenuItem>' '</DropdownMenu>'
marker_scope empty-value-ok 'const A = () => <DescriptionList>' '<DescriptionItem label="a">{x ?? "N/A"}</DescriptionItem>' '</DescriptionList>'
marker_scope field-width-ok 'const A = () => <div>' '<Select className="w-40"/>' '</div>'
marker_scope footer-cancel-variant-ok 'const A = () => <DialogFooter>' '<Button variant="text">取消</Button>' '</DialogFooter>'
marker_scope handcraft-table-ok 'const A = () => <main>' '<section>
<div className="grid grid-cols-[1fr_2fr] bg-muted font-medium">a</div>
<div className="grid grid-cols-[1fr_2fr]">b</div>
</section>' '</main>'
marker_scope header-control-size-ok 'const A = () => <DialogHeader>' '<Button size="md">x</Button>' '</DialogHeader>'
marker_scope landmark-muted-ok 'const A = () => <div>' '<aside className="bg-muted">x</aside>' '</div>'
marker_scope nav-row-handcraft-ok 'const A = () => <div>' '<button
 className={cn("hover:bg-neutral-hover",
  on && "bg-neutral-selected")}>x</button>' '</div>'
marker_scope search-right-ok 'const A = () => <div>' '<div className="flex-1" /><Input placeholder="Search"/>' '</div>'
marker_scope section-header-ok "import { ChevronDown } from 'lucide-react'
const A = () => <main><div className=\"flex justify-between\"><Button onClick={go}>x</Button></div>" '<div className="flex justify-between">
<button onClick={() => t()}><ChevronDown/></button>
<div>y</div>
</div>' '</main>'
marker_scope selectmenu-direct-ok 'const A = () => <div>' '<SelectMenu options={o}><Input/></SelectMenu>' '</div>'
marker_scope size-param-classname-ok 'const A = () => <div>' '<Avatar className="size-9"/>' '</div>'
marker_scope submit-disabled-ok 'const A = () => <form>' '<Button type="submit" disabled={!v.trim()}>送出</Button>' '</form>'
marker_scope two-pane-dialog-ok 'const A = () => <DialogContent>' '<DialogBody className="flex">
<div>a</div>
<div className="border-l">b</div></DialogBody>' '</DialogContent>'
FORM_STATE="const [showErrors, setShowErrors] = useState(false)
  return <Field>{showErrors && <FieldError/>}</Field>
}"
run_hook "$PROD_TSX" "const A = () => {
  // @form-validation-ok: 匯入精靈逐步檢查
  $FORM_STATE"
expect_silent "95. 理由寫在宣告那一行 form-validation-ok → silent"
run_hook "$PROD_TSX" "// @form-validation-ok: 匯入精靈逐步檢查
import x from 'x'
const A = () => {
  $FORM_STATE"
expect_block "95. 寫在檔頭 form-validation-ok → BLOCK" '@form-validation-ok:'
run_hook "$PROD_TSX" 'const A = () => <div>
  <Select className="w-40"/>{/* @field-width-ok: 表頭那一欄固定寬 */}
  <Select className="w-56"/>
</div>'
expect_block "95. 寫在程式後面只管自己那一行 → BLOCK" '@field-width-ok:'
run_hook "$PROD_TSX" 'const A = () => <div>
  {/* @field-width-ok: 表頭那一欄固定寬 */}
  <Select className="w-40"/>
  <aside className="bg-muted">x</aside>
</div>'
expect_block "95. 標記只關自己那一條,別條照擋 → BLOCK" '@landmark-muted-ok:'
run_hook "$PROD_TSX" 'export const A = () => <Dialog open={open}><DialogBody className={cn("flex gap-4")}><div className="border-l"><ScrollArea>x</ScrollArea></div></DialogBody></Dialog>'
expect_block "94h. 兩欄對話框的 flex 寫在 cn(…) → BLOCK" '兩欄 dialog'
for style in "border: '1px solid #ccc'" "borderBottom: \`2px dashed rgb(1, 2, 3)\`" "outline: on ? '2px solid #1677ff' : 'none'"; do
  run_hook "$PROD_TSX" "export const A = () => (
  <div style={{ display: 'flex', $style }}>x</div>
)"
  expect_block "94i. style 框線簡寫裡寫死色值 $style → BLOCK,指出行號" 'style={{ … }} 寫死色值(第 2 行)'
done
for style in "boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1)'" "boxShadow: up ? '0 4px 12px #0002' : 'none'"; do
  run_hook "$PROD_TSX" "export const A = () => (
  <div style={{ display: 'flex', $style }}>x</div>
)"
  expect_block "94j. style 寫死陰影 $style → BLOCK,指出行號" 'style={{ … }} 寫死陰影(第 2 行)'
done
run_hook "$PROD_TSX" "export const A = ({ tag }: P) => <div style={{ border: '1px solid var(--border)', borderTop: 0, outline: 'none', boxShadow: 'var(--elevation-100)' }}><i style={{ border: \`1px solid \${tag.color}\`, boxShadow: 'none', borderBottom: '1px solid var(--line, #ccc)' }}>#ccc</i></div>"
expect_silent "94k. token、資料帶進來的顏色、none → silent"

# C35 會蓋住內容的一層用了半透明的 bg-surface(BL-885)
for bar in '<div className="sticky bottom-0 z-10 bg-surface">x</div>' \
  "<div className={cn('sticky top-0 z-[1] grid bg-surface pb-2', LAYOUT.columnGap)}>x</div>" \
  '<SheetFooter className="sticky bottom-0 flex-wrap bg-surface">x</SheetFooter>' \
  '<div className="fixed inset-x-0 bottom-0 max-sm:bg-surface">x</div>' \
  '<div className="bg-surface max-sm:sticky max-sm:bottom-0">x</div>' \
  '<div className={cn("bg-surface p-2", stuck && "sticky bottom-0")}>x</div>' \
  '<div className={cn("absolute inset-0", flat ? "bg-surface" : "bg-canvas")}>x</div>' \
  '<div className="sticky top-0 bg-surface bg-[image:linear-gradient(var(--surface),var(--surface))]">x</div>' \
  '<div className={`sticky top-0 bg-surface ${extra}`}>x</div>'; do
  run_hook "$PROD_TSX" "import { cn } from '@qijenchen/design-system'
export const A = () => $bar"
  expect_block "97a. C35 $bar → BLOCK,指出行號" '會蓋住內容的一層(sticky / fixed / absolute)用了 bg-surface(第 2 行'
done
for bar in '<div className="sticky bottom-0 bg-canvas">x</div>' \
  '<div className="sticky top-0 bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))]">x</div>' \
  '<div className="absolute bottom-4 left-4 bg-surface-raised">x</div>' \
  '<div className="relative bg-surface"><div className="sticky top-0 bg-canvas">x</div></div>' \
  '<div className={cn("bg-surface p-2", stuck && "sticky bottom-0 bg-canvas")}>x</div>' \
  '<div className={stuck ? "sticky bottom-0" : "bg-surface"}>x</div>' \
  '<div className="bg-surface max-sm:sticky max-sm:bg-canvas">x</div>' \
  '<div className="max-sm:sticky md:bg-surface">x</div>' \
  '<div className="absolute inset-0 -z-10 bg-surface">x</div>' \
  '<div className="absolute [&>p]:bg-surface before:bg-surface">x</div>'; do
  run_hook "$PROD_TSX" "export const A = () => $bar"
  expect_silent "97b. C35 底不透明、沒有蓋住、不會同時成立 $bar → silent"
done
run_hook "$PROD_TSX" 'export const A = () => <>
  {/* @ds-misuse-allow: 蓋滿整頁的放映畫面,後面沒有東西會捲過去 */}
  <div className="fixed inset-0 bg-surface">x</div>
</>'
expect_silent "97c. C35 那一處寫了理由 → silent"
run_hook "$PROD_TSX" 'export const A = () => <>
  {/* @ds-misuse-allow: 蓋滿整頁的放映畫面,後面沒有東西會捲過去 */}
  <div className="fixed inset-0 bg-surface">x</div>
  <div className="sticky top-0 bg-surface">x</div>
</>'
expect_block "97d. C35 理由只管那一處,同檔另一處照擋 → BLOCK" '用了 bg-surface(第 4 行'
# C36 附件沒接點擊(BL-886)
for file in '<FileItem name={f.name} />' '<FileItem mode="rich" name={f.name} description="2 MB" onDownload={() => save(f)} />' \
  '<FileItem surface="form" name={f.name} actions={<Button onClick={() => del(f)}>刪除</Button>} />'; do
  run_hook "$PROD_TSX" "import { FileItem, Button } from '@qijenchen/design-system'
export const A = () => $file"
  expect_block "98a. C36 $file → BLOCK,指出行號" '附件沒接點擊,點了沒反應、檔案打不開(第 2 行 <FileItem>)'
done
for file in '<FileItem name={f.name} onClick={() => open(f)} />' '<FileItem name={f.name} status={f.status} progress={40} />' \
  '<FileItem surface="upload-manager" name={f.name} />' '<FileItem surface={surface} name={f.name} />' '<FileItem {...file} />'; do
  run_hook "$PROD_TSX" "import { FileItem } from '@qijenchen/design-system'
export const A = () => $file"
  expect_silent "98b. C36 $file → silent"
done
run_hook "$PROD_TSX" "import { FileItem } from './file-item'
export const A = () => <FileItem name={f.name} />"
expect_silent "98c. C36 產品自己的 FileItem → silent"
run_hook "$PROD_TSX" "import { FileItem } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: 預覽訊息長什麼樣,檔案還沒寄出 */}
  <FileItem name=\"報價單.pdf\" />
</>"
expect_silent "98d. C36 那一處寫了理由 → silent"
run_hook "$PROD_TSX" "import { FileItem } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: 預覽訊息長什麼樣,檔案還沒寄出 */}
  <FileItem name=\"報價單.pdf\" />
  <FileItem name=\"合約.pdf\" />
</>"
expect_block "98e. C36 理由只管那一處,同檔另一處照擋 → BLOCK" '點了沒反應、檔案打不開(第 5 行 <FileItem>)'

# C37 「更多」鈕畫了框(BL-997)
for more in '<Button variant="tertiary" iconOnly startIcon={MoreVertical} aria-label={t.moreBulkActions} />' \
  '<Button variant="tertiary" iconOnly startIcon={MoreHorizontal} aria-label="更多整批操作" />' \
  '<Button iconOnly size="sm" variant={"secondary"} startIcon={EllipsisVertical} aria-label="任務" />' \
  '<Button iconOnly variant={compact ? "text" : "primary"} startIcon={MoreVertical} aria-label="更多"></Button>' \
  '<Button variant="tertiary" iconOnly startIcon={Ellipsis} aria-label={tx.moreActions} />'; do
  run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = () => <><Button variant=\"tertiary\">匯出</Button>
$more</>"
  expect_block "99a. C37 $more → BLOCK,指出行號" '「更多」鈕(只有三點圖示)畫了框(第 3 行'
done
for more in '<Button variant="text" iconOnly startIcon={MoreVertical} aria-label="更多操作" />' \
  '<Button iconOnly startIcon={MoreVertical} aria-label="更多操作" />' \
  '<Button variant={variant} iconOnly startIcon={MoreVertical} aria-label="更多操作" />' \
  '<Button variant="tertiary" startIcon={MoreVertical}>更多</Button>' \
  '<Button variant="tertiary" endIcon={ChevronDown}>更多</Button>' \
  '<SplitButton variant="tertiary" menuLabel="更多匯出方式" menu={<DropdownMenuItem>CSV</DropdownMenuItem>}>匯出</SplitButton>' \
  '<Button variant="tertiary" iconOnly startIcon={Filter} aria-label="更多篩選" />' \
  '<Button variant="tertiary" iconOnly startIcon={open ? X : MoreVertical} aria-label="更多操作" />' \
  '<Button variant="tertiary" iconOnly startIcon={MoreHorizontal} aria-label="顯示折疊的層級" />' \
  '<Button variant="tertiary" iconOnly startIcon={MoreHorizontal} aria-label="Show more breadcrumbs" />' \
  '<Tag startIcon={MoreVertical} variant="primary" />'; do
  run_hook "$PROD_TSX" "import { Button, SplitButton, Tag } from '@qijenchen/design-system'
export const A = () => <>$more</>"
  expect_silent "99b. C37 $more → silent"
done
run_hook "$PROD_TSX" "import { Button } from './button'
export const A = () => <Button variant=\"tertiary\" iconOnly startIcon={MoreVertical} aria-label=\"更多操作\" />"
expect_silent "99c. C37 產品自己的 Button → silent"
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: 這一顆單獨浮在照片上,沒有框看不出能按 */}
  <Button variant=\"tertiary\" iconOnly startIcon={MoreVertical} aria-label=\"更多操作\" />
</>"
expect_silent "99d. C37 上一行寫了理由 → silent"
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: 這一顆單獨浮在照片上,沒有框看不出能按 */}
  <Button variant=\"tertiary\" iconOnly startIcon={MoreVertical} aria-label=\"更多操作\" />
  <Button variant=\"tertiary\" iconOnly startIcon={MoreVertical} aria-label=\"更多操作\" />
</>"
expect_block "99e. C37 理由只管那一顆,沒寫的照擋 → BLOCK" '「更多」鈕(只有三點圖示)畫了框(第 5 行'
run_hook "$PROD_TSX" "import { Button } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: */}
  <Button variant=\"tertiary\" iconOnly startIcon={MoreVertical} aria-label=\"更多操作\" />
</>"
expect_block "99f. C37 標記沒寫理由 → BLOCK" '「更多」鈕(只有三點圖示)畫了框(第 4 行'

# C38 停用時顯示提示字沒寫理由(user 2026-12-29)
for hint in '<Select showPlaceholderWhenDisabled disabled={!project} placeholder="請先選擇專案" options={options} />' \
  '<Input disabled placeholder="請先選擇專案" showPlaceholderWhenDisabled={true} />' \
  '<Textarea showPlaceholderWhenDisabled={locked} placeholder="請先選擇專案" />' \
  '<DS.PeoplePicker showPlaceholderWhenDisabled people={people} value={null} />' \
  '<DatePicker.Range showPlaceholderWhenDisabled placeholder={["先選專案", "先選專案"]} />' \
  '<OwnerPicker showPlaceholderWhenDisabled placeholder="請先選擇專案" />'; do
  run_hook "$PROD_TSX" "import { Select, Input, Textarea, DatePicker, Combobox as OwnerPicker } from '@qijenchen/design-system'
export const A = () => <><span>里程碑</span>
$hint</>"
  expect_block "100a. C38 $hint → BLOCK,指出行號" '停用時改畫提示字,沒寫理由(第 3 行'
done
for hint in '<Select disabled placeholder="選擇里程碑" options={options} />' \
  '<Select showPlaceholderWhenDisabled={false} disabled placeholder="選擇里程碑" options={options} />' \
  '<Field label={<Hint showPlaceholderWhenDisabled />}><Input placeholder="例:付款改版" /></Field>' \
  '<MilestonePicker showPlaceholderWhenDisabled />'; do
  run_hook "$PROD_TSX" "import { Select, Field, Input } from '@qijenchen/design-system'
export const A = () => <>$hint</>"
  expect_silent "100b. C38 $hint → silent"
done
run_hook "$PROD_TSX" "import { Select } from './select'
export const A = () => <Select showPlaceholderWhenDisabled disabled placeholder=\"請先選擇專案\" />"
expect_silent "100c. C38 產品自己的 Select → silent"
run_hook "$PROD_TSX" "import { Select } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: 里程碑屬於專案,沒選專案前要讓人知道先選哪一欄 */}
  <Select showPlaceholderWhenDisabled disabled placeholder=\"請先選擇專案\" options={options} />
</>"
expect_silent "100d. C38 上一行寫了理由 → silent"
run_hook "$PROD_TSX" "import { Select } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: 里程碑屬於專案,沒選專案前要讓人知道先選哪一欄 */}
  <Select showPlaceholderWhenDisabled disabled placeholder=\"請先選擇專案\" options={options} />
  <Select showPlaceholderWhenDisabled disabled placeholder=\"請先選擇專案\" options={options} />
</>"
expect_block "100e. C38 理由只管那一欄,沒寫的照擋 → BLOCK" '停用時改畫提示字,沒寫理由(第 5 行 <Select>)'
run_hook "$PROD_TSX" "import { Select } from '@qijenchen/design-system'
export const A = () => <>
  {/* @ds-misuse-allow: */}
  <Select showPlaceholderWhenDisabled disabled placeholder=\"請先選擇專案\" options={options} />
</>"
expect_block "100f. C38 標記沒寫理由 → BLOCK" '停用時改畫提示字,沒寫理由(第 4 行'

echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
