#!/bin/bash
# Tests for check_datatable_invariants.sh — merged 3 sub-rules
#
# B.1 / B.2 擋(exit 2,2026-12-20 BL-760 hook3b 由只出聲升級);B.3 是提醒(governance context,exit 0)。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_datatable_invariants.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable: $HOOK"; exit 1; }

PASS=0; FAIL=0; FAILED_TESTS=""

run_hook() {
  local file_path="$1" content="$2"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$content" \
    | jq -Rs --arg fp "$file_path" \
      '{hook_event_name:"PreToolUse", tool_name:"Write", tool_input:{file_path:$fp, content:.}}' \
    | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}

run_raw() {
  local payload="$1"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}

is_exact_context() {
  local needle="$1" compact
  compact=$(printf '%s' "$STDOUT_TEXT" | jq -c . 2>/dev/null) || return 1
  [ "$STDOUT_TEXT" = "$compact" ] || return 1
  printf '%s' "$STDOUT_TEXT" | jq -se --arg needle "$needle" '
    length == 1
    and (.[0] | type == "object" and (keys | sort) == ["governanceContext"])
    and (.[0].governanceContext |
      type == "object"
      and (keys | sort) == ["hookEventName", "message"]
      and .hookEventName == "PreToolUse"
      and (.message | type == "string" and length > 0 and contains($needle)))
  ' >/dev/null
}

expect_context() {
  local name="$1" needle="$2"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && is_exact_context "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exact PreToolUse context '$needle', exit $EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_block() {
  local name="$1" needle="$2"
  if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] && grep -qF "$needle" <<< "$STDERR_TEXT" \
    && ! grep -qF "GOVERNANCE_INTEGRITY:" <<< "$STDERR_TEXT"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected BLOCK exit 2 + '$needle', exit $EXIT, stdout: ${STDOUT_TEXT:0:80}, stderr: ${STDERR_TEXT:0:160})"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent exit 0, exit $EXIT, stderr: ${STDERR_TEXT:0:80})"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== B.1 row drag getRowId ==="

# 1. enableRowDrag without getRowId → 擋
run_hook "/r/src/app/products.tsx" '
<DataTable enableRowDrag onReorder={fn} />
'
expect_block "B.1.1 enableRowDrag without getRowId → 擋" "開了列拖曳卻沒有 getRowId"

# 2026-12-22:字串裡的範例文字不是開啟;樣板字串的 ${…} 與同檔真的開啟照擋
run_hook "/r/src/app/docs.tsx" '
const sample = "<DataTable enableRowDrag />"
const long = `
<DataTable enableRowDrag />
`
'
expect_silent "B.1.1b 字串裡的 enableRowDrag → silent"
run_hook "/r/src/app/docs.tsx" '
const sample = "<DataTable enableRowDrag />"
export const T = () => <DataTable title="訂單" enableRowDrag onReorder={fn} />
'
expect_block "B.1.1c 字串之外真的開了 → 擋(B.1.1b 的另一面)" "L3"

# 2. enableRowDrag + getRowId → silent
run_hook "/r/src/app/products.tsx" '
<DataTable enableRowDrag getRowId={(r) => r.id} onReorder={fn} />
'
expect_silent "B.1.2 enableRowDrag + getRowId → silent"

# 3. DataTable internal — skip
run_hook "/r/packages/design-system/src/components/DataTable/data-table.tsx" '
const x = "enableRowDrag"
'
expect_silent "B.1.3 DataTable internal skip → silent"

echo ""
echo "=== B.2 column size NUMBER → meta.width ==="

# 4. column with root size: NUMBER → 擋
run_hook "/r/src/app/orders.tsx" '
const cols = [
  { accessorKey: "name", size: 240 },
]
'
expect_block "B.2.1 root size NUMBER → 擋" "欄定義用了 TanStack"

# 4b. DS column helper(2026-12-03 TanStack v9:consumer 改用 createDataTableColumnHelper)+ display 欄 root size → 擋
run_hook "/r/src/app/orders.tsx" '
const col = createDataTableColumnHelper<Order>()
const cols = [col.display({ id: "actions", size: 96 })]
'
expect_block "B.2.1b createDataTableColumnHelper display size NUMBER → 擋" "欄定義用了 TanStack"

# 5. column with meta.width → silent
run_hook "/r/src/app/orders.tsx" '
const cols = [
  { accessorKey: "name", meta: { width: 240, type: "string" } },
]
'
expect_silent "B.2.2 meta.width → silent"

# 6. column with size 'md' (string density) → silent (not NUMBER)
run_hook "/r/src/app/orders.tsx" "
const cols = [
  { accessorKey: 'name', size: 'md' },
]
"
expect_silent "B.2.3 size 'md' string → silent"

# 7. cell-registry skip → silent
run_hook "/r/packages/design-system/src/components/DataTable/cell-registry.tsx" '
const cols = [{ accessorKey: "x", size: 240 }]
'
expect_silent "B.2.4 cell-registry skip → silent"

# 7b. 豁免標記只認註解記號後面緊接的(BL-289):真標記放行、寫在字串裡照擋
run_hook "/r/src/app/report.tsx" '
const cols = [col.display({ id: "actions", size: 96 })] // @datatable-column-size-skip: 匯出 PDF 固定欄寬
'
expect_silent "B.2.5 行尾有理由的豁免 → 放行"
run_hook "/r/src/app/report.tsx" '
const cols = [col.display({ id: "actions", size: 96, note: "@datatable-column-size-skip: 匯出" })]
'
expect_block "B.2.6 標記寫在字串裡 → 照擋" "欄定義用了 TanStack"

echo ""
echo "=== B.3 filter↔sort sibling sync ==="

# 8. edit filter panel → reminder
run_hook "/r/packages/design-system/src/components/DataTable/data-table-filter-panel.tsx" '
const x = 1
'
expect_context "B.3.1 edit filter → reminder" "data-table-sort-manager"

# 9. edit sort manager → reminder
run_hook "/r/packages/design-system/src/components/DataTable/data-table-sort-manager.tsx" '
const x = 1
'
expect_context "B.3.2 edit sort → reminder" "data-table-filter-panel"

# 10. unrelated tsx → silent
run_hook "/r/src/app/foo.tsx" 'const x = 1'
expect_silent "B.3.3 unrelated tsx → silent"

# Full-file replays can be hundreds of KiB. `producer | grep -q` makes the
# producer receive SIGPIPE after an early match and Bash emits a raw
# "write error: Broken pipe" on stderr, which correctly violates the neutral
# rc0 output contract. Keep the payload on stdin/here-strings instead.
LARGE_CONTENT=$(
  printf '%s\n' \
    'const columns = createColumnHelper<Row>()' \
    'const table = <DataTable enableRowDrag getRowId={(row) => row.id} />'
  awk 'BEGIN { for (i = 0; i < 24000; i += 1) print "// deterministic large replay filler 0123456789" }'
)
run_hook "/r/src/app/large-replay.tsx" "$LARGE_CONTENT"
expect_silent "large full-file replay has no broken-pipe stderr"
unset LARGE_CONTENT

# B.1 + B.2 同時命中 → 一次擋,stderr 兩條都列(2026-12-20 BL-760 hook3b;原本驗兩則提醒併成一個 context)。
run_hook "/r/src/app/products.tsx" '
const columns = [{ accessorKey: "name", size: 240 }]
const table = <DataTable enableRowDrag />
'
if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] && grep -qF "B.1 check_datatable_invariants" <<< "$STDERR_TEXT" \
  && grep -qF "B.2 check_datatable_invariants" <<< "$STDERR_TEXT"; then
  echo "  PASS  B.1 + B.2 同時命中 → 一次擋、兩條都列"
  PASS=$((PASS+1))
else
  echo "  FAIL  B.1 + B.2 同時命中 (exit $EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B.1+B.2 block aggregation"
fi

# 11. Composite integrity:an undefined child status must not be rewritten as advisory success.
FAULT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${FAULT_DIR:-}" ] && [ -d "$FAULT_DIR" ] || { echo "❌ mktemp -d failed(FAULT_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf -- "$FAULT_DIR"' EXIT
mkdir -p "$FAULT_DIR/lib" && cp "$(dirname "$HOOK")/lib/_hook_integrity.sh" "$FAULT_DIR/lib/"
awk '
  { print }
  $0 == "r1_datatable_invariants() {" { print "return 1" }
' "$HOOK" >"$FAULT_DIR/check_datatable_invariants.sh"
set +e
printf '%s' '{}' | bash "$FAULT_DIR/check_datatable_invariants.sh" \
  >"$FAULT_DIR/stdout" 2>"$FAULT_DIR/stderr"
FAULT_RC=$?
set -e
if [ "$FAULT_RC" -eq 70 ] \
  && [ ! -s "$FAULT_DIR/stdout" ] \
  && grep -qF 'GOVERNANCE_INTEGRITY:' "$FAULT_DIR/stderr" \
  && grep -qF 'exit code 1' "$FAULT_DIR/stderr"; then
  echo "  PASS  composite child exit 1 → dedicated integrity rc70"
  PASS=$((PASS+1))
else
  echo "  FAIL  composite child exit 1 was not failed closed (exit $FAULT_RC)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - composite undefined child rc"
fi

run_raw '{'
if [ "$EXIT" = "70" ] && [ -z "$STDOUT_TEXT" ] \
  && echo "$STDERR_TEXT" | grep -qF "GOVERNANCE_INTEGRITY:" \
  && echo "$STDERR_TEXT" | grep -qF "invalid input envelope"; then
  echo "  PASS  malformed input → stderr-only integrity rc70"
  PASS=$((PASS+1))
else
  echo "  FAIL  malformed input output contract"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - malformed input"
fi

# A well-formed child policy denial remains stderr-only rc2, never integrity rc70.
awk '
  { print }
  $0 == "r1_datatable_invariants() {" {
    print "printf '\''synthetic DataTable policy blocker\\n'\'' >&2"
    print "return 2"
  }
' "$HOOK" >"$FAULT_DIR/check_datatable_policy.sh"
set +e
printf '%s' '{"hook_event_name":"PreToolUse","tool_name":"Write","tool_input":{"file_path":"apps/demo/src/App.tsx","content":"x"}}' \
  | bash "$FAULT_DIR/check_datatable_policy.sh" >"$FAULT_DIR/policy.stdout" 2>"$FAULT_DIR/policy.stderr"
POLICY_RC=$?
set -e
if [ "$POLICY_RC" -eq 2 ] && [ ! -s "$FAULT_DIR/policy.stdout" ] \
  && grep -qF 'synthetic DataTable policy blocker' "$FAULT_DIR/policy.stderr" \
  && ! grep -qF 'GOVERNANCE_INTEGRITY:' "$FAULT_DIR/policy.stderr"; then
  echo "  PASS  genuine child policy denial → stderr-only rc2"
  PASS=$((PASS+1))
else
  echo "  FAIL  genuine child policy denial contract (exit $POLICY_RC)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - genuine policy rc2"
fi

# 12. 規則分派 SIGPIPE 同族回歸(69230cef,2026-09-25;寫法同 test_check_consumer_app_invariants.sh 的同名一格):
#     規則不讀 stdin 就退出時,不得被判成「未定義 exit code」rc70;而且要斷言規則 **真的跑到**。
#     300KB 輸入超過管線緩衝區(64KiB),舊寫法 `printf | rule` 必定 SIGPIPE,不靠時序。
#     (2026-12-20 BL-760 hook3b:r2 併進 B.2 刪除後只剩 r1,改成在 r1 開頭插「不讀 stdin 就退出」;判的是同一件事 ——
#      分派迴圈的 here-string + 子殼層,不是哪一支規則。)
_BIG_INPUT="$FAULT_DIR/big-input.json"
{ printf '%s' '{"hook_event_name":"PreToolUse","tool_name":"Write","tool_input":{"file_path":"/r/src/app/large.tsx","content":"'; head -c 300000 /dev/zero | tr '\0' 'x'; printf '%s' '"}}'; } >"$_BIG_INPUT"
_R2_MARKER="$FAULT_DIR/r2-reached"
awk '
  { print }
  $0 == "r1_datatable_invariants() {" { print ": >\"$R2_MARKER\"; exit 0" }
' "$HOOK" >"$FAULT_DIR/check_datatable_bigstdin.sh"
set +e
R2_MARKER="$_R2_MARKER" bash "$FAULT_DIR/check_datatable_bigstdin.sh" <"$_BIG_INPUT" \
  >"$FAULT_DIR/big.stdout" 2>"$FAULT_DIR/big.stderr"
BIG_RC=$?
set -e
if [ "$BIG_RC" -eq 0 ] && [ ! -s "$FAULT_DIR/big.stdout" ] && [ ! -s "$FAULT_DIR/big.stderr" ] && [ -f "$_R2_MARKER" ]; then
  echo "  PASS  large stdin + 規則不讀 stdin → 仍 rc0 silent 且規則真的跑到"
  PASS=$((PASS+1))
else
  echo "  FAIL  large stdin + 規則不讀 stdin → exit $BIG_RC, rule reached=$([ -f "$_R2_MARKER" ] && echo yes || echo no) ($(head -c 200 "$FAULT_DIR/big.stderr"))"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - large stdin r2 marker"
fi

# ── BL-760 hook3b(2026-12-20):B.1 / B.2 升為擋後的判準改準 —— 兩面對照(本段獨立)──
echo ""
echo "=== H3B B.1 / B.2 改準 ==="
# 舊判式全樹兩筆唯一命中,兩筆都是註解(data-table-row-move.tsx:13、AppShell/_demo-helpers.tsx:111)→ 現在不出聲
run_hook "/r/src/app/row-move.tsx" '
/** 拖曳的單指標替代路徑:開了 `enableRowDrag` 又傳了 `rowActions` 時,⋯ 選單裡要放它 */
export function RowMove() { return null }
'
expect_silent "H3B-DT1. 註解裡的 enableRowDrag → 不算(舊判式誤判)"
run_hook "/r/src/app/demo-helpers.tsx" '
const columns = createDataTableColumnHelper<Row>()
// 頭像尺寸跟 --chrome-header-avatar-size: 1.5rem 走
const style = { width: 24 }
'
expect_silent "H3B-DT2. 註解裡的 size: 數字 → 不算(舊判式誤判)"
run_hook "/r/src/app/orders.tsx" '
const cols = [{ accessorKey: "name", meta: { width: 240 } }]
const paging = { pageSize: 20 }
const icon = <Icon size={16} />
const avatar = { size: 24 }
'
expect_silent "H3B-DT3. pageSize / icon size / 不是欄定義的物件 → 不算(只比欄定義第一層)"
run_hook "/r/src/app/products.tsx" '
<DataTable columns={c} data={d} enableRowDrag={false} />
'
expect_silent "H3B-DT4. enableRowDrag={false} → 沒開拖曳,不要求 getRowId"
run_hook "/r/src/app/orders.tsx" '
const cols = [
  // @datatable-column-size-skip: 這一頁示範 TanStack 原生寫法的對照
  { accessorKey: "name", size: 240 },
]
'
expect_silent "H3B-DT5. 上一行 @datatable-column-size-skip → 放行"
run_hook "/r/src/app/products.tsx" '
<DataTable columns={c} data={d} enableRowDrag /> {/* @datatable-row-drag-skip: 唯讀展示,拖曳由外層 sortable 接手 */}
'
expect_silent "H3B-DT6. 同一行 @datatable-row-drag-skip → 放行"
# 只擋這次新增:檔案裡早就有的 size: 240,這次只改別的欄 → 不擋;這次新加的才擋
H3B_DT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${H3B_DT_DIR:-}" ] && [ -d "$H3B_DT_DIR" ] || { echo "❌ mktemp -d failed(H3B_DT_DIR)" >&2; exit 1; }
printf '%s\n' 'const cols = [' '  { accessorKey: "name", size: 240 },' '  { accessorKey: "owner", meta: { width: 120 } },' ']' > "$H3B_DT_DIR/orders.tsx"
run_raw "$(jq -cn --arg fp "$H3B_DT_DIR/orders.tsx" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"width: 120",new_string:"width: 160",content:"width: 160"}}')"
expect_silent "H3B-DT7. 既有的 size: 240 不是這次寫的 → 寫入當下不擋"
run_raw "$(jq -cn --arg fp "$H3B_DT_DIR/orders.tsx" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"meta: { width: 120 }",new_string:"size: 120",content:"size: 120"}}')"
expect_block "H3B-DT8. 這次把 meta.width 改成 size: 120 → 擋(片段拼回整份檔再比)" "L3:"
STATIC_PAYLOAD=$(jq -cn --arg fp "$H3B_DT_DIR/orders.tsx" --rawfile c "$H3B_DT_DIR/orders.tsx" '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:$fp,content:$c,new_string:$c}}')
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
printf '%s' "$STATIC_PAYLOAD" | GOVERNANCE_STATIC_REPLAY=1 bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
expect_block "H3B-DT9. CI 靜態重播整份判:既有的 size: 240 照擋(CI 那一份 = hook-ci-replay-invariant)" "L2:"
B3_PAYLOAD=$(jq -cn '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:"/r/packages/design-system/src/components/DataTable/data-table-sort-manager.tsx",content:"const x = 1",new_string:"const x = 1"}}')
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
printf '%s' "$B3_PAYLOAD" | GOVERNANCE_STATIC_REPLAY=1 bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
expect_silent "H3B-DT10. CI 靜態重播沒有「這次編輯」→ B.3 連動提醒不出(寫入當下照提醒,見 B.3.2)"
run_raw "$B3_PAYLOAD"
expect_context "H3B-DT10b. 對照:同一份寫入、不是靜態重播 → B.3 照提醒" "data-table-filter-panel"
# BL-836:操作欄 / 勾選欄不接資料,只有 id 加 cell 或 header
for col in "{ id: 'actions', header: '', size: 48, cell: ActionsCell }" "{ id: 'select', size: 40, cell: ({ row }) => <Checkbox checked={row.getIsSelected()} /> }" "{ header: '操作', id: 'actions', size: 96 }"; do
  run_hook "/Users/x/proj/apps/web/src/orders.tsx" "const columns: ColumnDef<Order>[] = [
  $col,
]"
  expect_block "H3B-DT11. $col → 擋" "L2:"
done
for col in "{ id: 'actions', header: '', meta: { width: 48 }, cell: ActionsCell }" "{ id: 'avatar', size: 40 }" "{ header: '人數', size: 40 }"; do
  run_hook "/Users/x/proj/apps/web/src/orders.tsx" "const columns = [
  $col,
]"
  expect_silent "H3B-DT12. $col → 不擋"
done
run_hook "/Users/x/proj/apps/web/src/orders.tsx" "const columns = [
  // @datatable-column-size-skip: 圖示欄固定
  { id: 'icon', header: '', size: 48, cell: IconCell },
]"
expect_silent "H3B-DT13. 有理由的豁免 → 不擋"
rm -rf -- "$H3B_DT_DIR"

echo "=== 寫完的樣子(2026-12-23):一次全部取代時,第二處以後也要算 ==="
RA_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${RA_DIR:-}" ] && [ -d "$RA_DIR" ] || { echo "❌ mktemp -d failed(RA_DIR)" >&2; exit 1; }
RA_FILE="$RA_DIR/orders.tsx"
RA_TEXT="// width: 240 是名稱欄的寬
const columns = [{ accessorKey: 'name', width: 240 }]"
printf '%s\n' "$RA_TEXT" > "$RA_FILE"
ra_edit() { jq -cn --arg fp "$RA_FILE" --argjson all "$1" --arg n "$2" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"width: 240",new_string:$n,replace_all:$all}}'; }
run_raw "$(ra_edit true 'size: 240')"
expect_block "RA1. replace_all:第一處在註解、第二處才是欄定義 → 擋(只換第一處會漏)" "B.2 check_datatable_invariants"
run_raw "$(ra_edit false 'size: 240')"
expect_silent "RA2. 沒有 replace_all:只換到註解那一處 → 不擋"
run_raw "$(ra_edit true 'minWidth: 240')"
expect_silent "RA3. replace_all 但不是 size → 不擋"
run_raw "$(jq -cn --arg fp "$RA_FILE" '{hook_event_name:"PreToolUse",tool_name:"MultiEdit",tool_input:{file_path:$fp,edits:[{old_string:"width: 240 是",new_string:"寬是"},{old_string:"width: 240",new_string:"size: 240"}]}}')"
expect_block "RA4. MultiEdit 逐筆套上再判整份檔 → 擋" "B.2 check_datatable_invariants"
# 正式入口交來的形狀(proposed-text-v1):只有 file_path 與寫完的整份檔,沒有 content / old_string
proposed() { # <檔> <寫完的整份檔> [path 欄]
  jq -cn --arg fp "$1" --arg c "$2" --arg p "${3:-$1}" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,path:$fp,governance_write_state:{schemaVersion:1,path:$p,kind:"text",content:$c}}}'
}
export GOVERNANCE_WRITE_STATE_TRUST=runner-v1
run_raw "$(proposed "$RA_FILE" "${RA_TEXT//width: 240/size: 240}")"
expect_block "RA5. 入口交來的整份檔有違規 → 擋" "B.2 check_datatable_invariants"
run_raw "$(proposed "$RA_FILE" "$RA_TEXT")"
expect_silent "RA6. 入口交來的整份檔乾淨 → 不擋"
run_raw "$(jq -cn --arg fp "$RA_FILE" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp}}')"
if [ "$EXIT" = 70 ] && [ -z "$STDOUT_TEXT" ] && grep -qF 'GOVERNANCE_INTEGRITY:' <<<"$STDERR_TEXT"; then echo "  PASS  RA7. 入口沒交來整份檔 → 量具失效,不放行"; PASS=$((PASS+1))
else echo "  FAIL  RA7(exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - RA7"; fi
unset GOVERNANCE_WRITE_STATE_TRUST
rm -rf -- "$RA_DIR"

echo ""
echo "═══ Results: $PASS PASS, $FAIL FAIL ═══"
[ "$FAIL" -gt 0 ] && { printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; }
exit 0
