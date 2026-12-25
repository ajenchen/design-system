#!/bin/bash
# Tests for check_wrapper_primitive_schema_drift.sh (M30 機械強制)
#
# Hook (PreToolUse Edit/Write/MultiEdit) on packages/design-system/src/components/**/*.tsx:
#   (a) NEW content declares `export interface XxxOption { ... }` + same name declared
#       in OTHER component file + no `extends <Other>Option` → exit 2 BLOCKER
#   (b) 手寫 X → SelectMenuOption 轉換(`): SelectMenuOption => ({` / `: SelectMenuOption[] = xs.map(` / `): SelectMenuOption {`)
#       沒經 toSelectMenuOption → exit 2 BLOCKER(2026-12-20 BL-760 hook3b 由只出聲升為擋;逐行豁免 @wrapper-schema-allow)
#   Allow escape:檔頭 `// @wrapper-schema-allow: <reason>` 整檔豁免
#   Out-of-scope file / 非 Edit|Write|MultiEdit → silent exit 0
#
# 測試策略:sandbox temp dir 復刻 .claude/hooks + packages/design-system/src/components 結構,
# 把 hook 複製進去跑 — 預埋既有元件含同名 interface,讓 hook 抓 drift。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_HOOK="$SCRIPT_DIR/../check_wrapper_primitive_schema_drift.sh"
LOG_FIRE_SH="$SCRIPT_DIR/../_log-fire.sh"

if [ ! -f "$SRC_HOOK" ]; then echo "FATAL: hook not found: $SRC_HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

TMPROOT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMPROOT:-}" ] && [ -d "$TMPROOT" ] || { echo "❌ mktemp -d failed(TMPROOT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMPROOT"' EXIT

mkdir -p "$TMPROOT/.claude/hooks"
mkdir -p "$TMPROOT/packages/design-system/src/components/SelectMenu"
mkdir -p "$TMPROOT/packages/design-system/src/components/Combobox"
mkdir -p "$TMPROOT/packages/design-system/src/components/Select"
cp "$SRC_HOOK" "$TMPROOT/.claude/hooks/check_wrapper_primitive_schema_drift.sh"
chmod +x "$TMPROOT/.claude/hooks/check_wrapper_primitive_schema_drift.sh"
cp "$LOG_FIRE_SH" "$TMPROOT/.claude/hooks/_log-fire.sh" 2>/dev/null || true
mkdir -p "$TMPROOT/.claude/hooks/lib" && cp "$SCRIPT_DIR/../lib/_hook_integrity.sh" "$TMPROOT/.claude/hooks/lib/"

SANDBOX_HOOK="$TMPROOT/.claude/hooks/check_wrapper_primitive_schema_drift.sh"
COMPONENTS_DIR="$TMPROOT/packages/design-system/src/components"

# Pre-seed: primitive SSOT in SelectMenu (this is the canonical owner)
cat > "$COMPONENTS_DIR/SelectMenu/select-menu.tsx" <<'EOF'
export interface SelectMenuOption {
  value: string;
  label: string;
  avatar?: string;
  description?: string;
  disabled?: boolean;
}
EOF

run_hook() {
  # args: file_path tool content
  local file_path="$1"; local tool="$2"; local content="$3"
  local payload key
  if [ "$tool" = "Write" ]; then key="content"; else key="new_string"; fi
  payload=$(jq -n --arg fp "$file_path" --arg tn "$tool" --arg k "$key" --arg v "$content" \
    '{tool_name: $tn, tool_input: ({file_path: $fp} + {($k): $v})}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$TMPROOT" bash "$SANDBOX_HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent, exit=$EXIT, stderr non-empty=$([ -n "$STDERR_TEXT" ] && echo yes))"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && grep -qF "$needle" <<<"$STDERR_TEXT"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit 2 with '$needle', got exit $EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_warn_exit0() {
  local name="$1"; local needle="$2"
  local context
  context=$(printf '%s' "$STDOUT_TEXT" | jq -er \
    'select(keys == ["governanceContext"]) | .governanceContext
     | select(.hookEventName == "PreToolUse") | .message' 2>/dev/null || true)
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && grep -qF "$needle" <<<"$context"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exact governance context with '$needle', got exit $EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_wrapper_primitive_schema_drift tests ==="

# 1. Declare SelectMenuOption in Combobox file (same name as SSOT primitive, no extends) → BLOCK
COMBOBOX_TSX="$COMPONENTS_DIR/Combobox/combobox.tsx"
WEAK_SCHEMA='export interface SelectMenuOption {
  value: string;
  label: string;
}
export const Combobox = () => null;'
run_hook "$COMBOBOX_TSX" "Write" "$WEAK_SCHEMA"
expect_block "1. weak schema same name no extends → BLOCK" "M30 schema drift"

# 2. Declare with `extends <Other>Option` → silent pass
# Note: avoid `import .*SelectMenuOption.*from.*SelectMenu` in NEW_CONTENT because that
# triggers hook Check 2 path which under `set -euo pipefail` returns non-zero when
# menuOptions mapping is absent (pre-existing hook quirk — orthogonal to test).
EXTEND_SCHEMA='import type { BaseOption } from "../Base/base";
export interface ComboOption extends BaseOption {
  extraField?: string;
}
export const Combobox = () => null;'
run_hook "$COMBOBOX_TSX" "Write" "$EXTEND_SCHEMA"
expect_pass_silent "2. extends another Option (no SelectMenu import) → silent"

# 3. @wrapper-schema-allow escape → silent pass
ALLOW_ESCAPE='// @wrapper-schema-allow: legacy migration draft
export interface SelectMenuOption {
  value: string;
  label: string;
}'
run_hook "$COMBOBOX_TSX" "Write" "$ALLOW_ESCAPE"
expect_pass_silent "3. @wrapper-schema-allow escape → silent"

# 4. No Option interface declared at all → silent pass
PLAIN_TSX='export const Foo = () => null;'
run_hook "$COMBOBOX_TSX" "Write" "$PLAIN_TSX"
expect_pass_silent "4. no Option interface → silent"

# 5. Out-of-scope file (not in components/) → silent pass
run_hook "$TMPROOT/some/other/file.tsx" "Write" "$WEAK_SCHEMA"
expect_pass_silent "5. out-of-scope file → silent"

# 6. menuOptions mapping drops avatar/description/disabled → neutral context
# Hook reaches Check 2 only when an Option interface IS declared (DECLARES non-empty)
# AND no BLOCKER. We declare PickerOption + extends BaseOption (compliant), then import
# SelectMenuOption + menuOptions mapping that drops fields → WARN trigger.
MAP_DROPS_FIELDS='import type { BaseOption } from "../Base/base";
import { SelectMenuOption } from "../SelectMenu/select-menu";
export interface PickerOption extends BaseOption {
  id: string;
}
export const PeoplePicker = ({ options }: { options: any[] }) => {
  const menuOptions: SelectMenuOption[] = options.map((o) => ({
    value: o.id,
    label: o.name,
  }));
  return null;
};'
mkdir -p "$COMPONENTS_DIR/PeoplePicker"
run_hook "$COMPONENTS_DIR/PeoplePicker/people-picker.tsx" "Write" "$MAP_DROPS_FIELDS"
expect_block "6. menuOptions mapping drops fields → 擋" "M30 schema partial-forward"

# 7.(2026-11-26 紅案,workspace F 組 F4-2)toMenuOption 漏 iconClassName:轉發了 avatar / description / disabled
# (舊 Check 2「三欄有一欄就放行」會放過),也沒宣告任何 Option interface(舊版在 Check 1 前就提早 exit 0)→ 必須提醒
TOMENU_DROPS_ICONCLASS='import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
const toMenuOption = (opt: ComboboxOption): SelectMenuOption => ({
  value: opt.value,
  label: opt.label,
  icon: opt.icon,
  avatar: opt.avatar,
  description: opt.description,
  disabled: opt.disabled,
  group: opt.group,
})'
run_hook "$COMBOBOX_TSX" "Write" "$TOMENU_DROPS_ICONCLASS"
expect_block "7. hand-written toMenuOption (drops iconClassName) → 擋" "toSelectMenuOption"

# 8. 經共用 toSelectMenuOption → 不提醒
TOMENU_SHARED='import { SelectMenu, toSelectMenuOption, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
const toMenuOption = (opt: ComboboxOption): SelectMenuOption => toSelectMenuOption(opt)'
run_hook "$COMBOBOX_TSX" "Write" "$TOMENU_SHARED"
expect_pass_silent "8. toSelectMenuOption used → silent"
if [ -n "$STDOUT_TEXT" ]; then echo "  FAIL  8b. toSelectMenuOption used → no governance context"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 8b"; else echo "  PASS  8b. no governance context"; PASS=$((PASS+1)); fi

# 9. Edit 只帶片段(import 不在片段裡):看磁碟上的原檔有匯入 → 片段裡的手寫字面值照樣提醒
printf '%s\n' 'import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"' 'export const X = 1' > "$COMPONENTS_DIR/Select/select.tsx"
EDIT_SNIPPET='    const toMenuOption = React.useCallback((opt: SelectOption): SelectMenuOption => ({
      value: opt.value,
      label: opt.label,
    }), [])'
run_hook "$COMPONENTS_DIR/Select/select.tsx" "Edit" "$EDIT_SNIPPET"
expect_block "9. Edit 片段裡的手寫轉換 → 擋" "toSelectMenuOption"

# ── BL-760 hook3b(2026-12-20):Check 2 改準 + 升為擋 —— 兩面對照(本段獨立)──
# 舊判式的兩筆誤中(本機對話紀錄重播):select-menu.tsx 的 renderOption 型別參數、dropdown-menu.tsx 的註解 → 現在不判
RENDER_PARAM='import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
const renderOption = (opt: SelectMenuOption, row?: VirtualRowProps) => (
  <Tag size={size} color={color}>{opt.label}</Tag>
)'
run_hook "$COMBOBOX_TSX" "Write" "$RENDER_PARAM"
expect_pass_silent "H3B-W1. 參數型別是 SelectMenuOption、JSX 屬性 ={…} → 不是轉換,不判(舊判式誤中)"
COMMENT_ONLY='import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
// CommandItem / SelectMenuOption 同一個欄位,M30 不平行宣告 —— 例:(o): SelectMenuOption => ({ … })
export const X = { a: 1 }'
run_hook "$COMBOBOX_TSX" "Write" "$COMMENT_ONLY"
expect_pass_silent "H3B-W2. 註解裡的轉換字樣 → 不判"
DATA_LITERAL='import type { SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
const OPTIONS: SelectMenuOption[] = [{ value: "todo", label: "待辦" }]'
run_hook "$COMBOBOX_TSX" "Write" "$DATA_LITERAL"
expect_pass_silent "H3B-W3. 資料字面值(不是從別的物件轉過來)→ 不判"
STORY_MAP='const toMenuOption = (opt: ComboboxOption): SelectMenuOption => ({ value: opt.value, label: opt.label })'
mkdir -p "$COMPONENTS_DIR/Combobox"
run_hook "$COMPONENTS_DIR/Combobox/combobox.stories.tsx" "Write" "$STORY_MAP"
expect_pass_silent "H3B-W4. stories 是使用端示範 → 不判"
LINE_ALLOW='const toMenuOption = (opt: LegacyOption): SelectMenuOption => ({ // @wrapper-schema-allow: 舊資料只有兩欄,遷移完成前保留
  value: opt.id,
  label: opt.name,
})'
run_hook "$COMBOBOX_TSX" "Write" "$LINE_ALLOW"
expect_pass_silent "H3B-W5. 同一行 @wrapper-schema-allow → 放行"
STRING_ALLOW='const toMenuOption = (opt: LegacyOption): SelectMenuOption => ({ note: "@wrapper-schema-allow: 舊資料只有兩欄",
  value: opt.id,
  label: opt.name,
})'
run_hook "$COMBOBOX_TSX" "Write" "$STRING_ALLOW"
expect_block "H3B-W5b. 標記寫在字串裡 → 不是豁免,照擋" "M30 schema partial-forward"
FUNC_BODY='function toMenuOption(opt: PickerOption): SelectMenuOption {
  return { value: opt.id, label: opt.name }
}'
run_hook "$COMBOBOX_TSX" "Write" "$FUNC_BODY"
expect_block "H3B-W6. 函式本體寫法 `): SelectMenuOption {` → 擋" "M30 schema partial-forward"
# 只擋這次新增:old_string 裡早就有同一行轉換 → 不擋
EXISTING_MAP='const toMenuOption = (opt: ComboboxOption): SelectMenuOption => ({ value: opt.value, label: opt.label })'
EDIT_PAYLOAD=$(jq -cn --arg fp "$COMBOBOX_TSX" --arg o "$EXISTING_MAP
// 舊註解" --arg n "$EXISTING_MAP
// 新註解" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:$o,new_string:$n}}')
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
printf '%s' "$EDIT_PAYLOAD" | GOVERNANCE_PROJECT_DIR="$TMPROOT" bash "$SANDBOX_HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
expect_pass_silent "H3B-W7. 既有的轉換不是這次寫的(只改旁邊的註解)→ 寫入當下不擋"

# ── BL-760 hook3b 規格核對必修 1(2026-12-20):豁免分兩種 —— 檔頭 = 整檔、逐行 = 只放過那一行(本段獨立)──
# 以前寫入內容裡任何一處有記號就整支放行,H3B-W5 分不出是逐行還是整份。這段每格都要分得出來。
run_edit() {
  # args: file_path old_string new_string
  local payload
  payload=$(jq -cn --arg fp "$1" --arg o "$2" --arg n "$3" \
    '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:$o,new_string:$n}}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$TMPROOT" bash "$SANDBOX_HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}
expect_block_naming() {
  # args: name needle must-not-contain
  local name="$1"; local needle="$2"; local absent="$3"
  if [ "$EXIT" = "2" ] && grep -qF "$needle" <<<"$STDERR_TEXT" && ! grep -qF "$absent" <<<"$STDERR_TEXT"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit 2 naming '$needle' and not '$absent', got exit $EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}
TWO_MAPS='import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
// @wrapper-schema-allow: 舊資料只有兩欄,遷移完成前保留
const toLegacyOption = (opt: LegacyOption): SelectMenuOption => ({ value: opt.id, label: opt.name })
const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'
run_hook "$COMBOBOX_TSX" "Write" "$TWO_MAPS"
expect_block_naming "H3B-FX1. 一個轉換有逐行豁免、另一個沒有 → 擋,只點名沒豁免的那一個" "toPersonOption" "toLegacyOption"
HEADER_ALLOW='// @wrapper-schema-allow: PeoplePicker 舊 API 遷移中,整檔過渡
import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'
run_hook "$COMBOBOX_TSX" "Write" "$HEADER_ALLOW"
expect_pass_silent "H3B-FX2. 只有檔頭豁免 → 整檔放行"
BODY_MARK_NOT_HEADER='import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"
export interface SelectMenuOption {
  value: string;
  label: string;
}
// @wrapper-schema-allow: 這行下面不是轉換
export const PAGE_SIZE = 20

const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'
run_hook "$COMBOBOX_TSX" "Write" "$BODY_MARK_NOT_HEADER"
expect_block "H3B-FX3a. 記號在檔身(不在檔頭)→ 不是整檔豁免:Check 2 照擋" "M30 schema partial-forward"
expect_block "H3B-FX3b. 同上:Check 1 的平行宣告也照擋" "M30 schema drift"
# Edit 只帶片段:檔頭在磁碟檔裡,判的是寫完的整份檔
PICKER_TSX="$COMPONENTS_DIR/Select/people-picker.tsx"
printf '%s\n' '// @wrapper-schema-allow: PeoplePicker 舊 API 遷移中,整檔過渡' \
  'import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"' \
  'export const PAGE_SIZE = 20' > "$PICKER_TSX"
run_edit "$PICKER_TSX" 'export const PAGE_SIZE = 20' 'const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'
expect_pass_silent "H3B-FX4. Edit 片段沒有檔頭、磁碟檔的檔頭有豁免 → 放行"
printf '%s\n' 'import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"' \
  'export const PAGE_SIZE = 20' > "$PICKER_TSX"
run_edit "$PICKER_TSX" 'export const PAGE_SIZE = 20' 'const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'
expect_block "H3B-FX4b. 對照:同一個 Edit、磁碟檔沒有豁免 → 擋" "M30 schema partial-forward"
# 逐行豁免寫在片段外的上一行(磁碟檔裡):寫完的檔看得到 → 只放過那一行
printf '%s\n' 'import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"' \
  '// @wrapper-schema-allow: 舊資料只有兩欄,遷移完成前保留' \
  'export const PAGE_SIZE = 20' \
  'export const MAX = 50' > "$PICKER_TSX"
run_edit "$PICKER_TSX" 'export const PAGE_SIZE = 20' 'const toLegacyOption = (opt: LegacyOption): SelectMenuOption => ({ value: opt.id, label: opt.name })'
expect_pass_silent "H3B-FX5. 逐行豁免在片段外的上一行 → 寫完的檔看得到,放行"
run_edit "$PICKER_TSX" 'export const MAX = 50' 'const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'
expect_block "H3B-FX5b. 對照:同一份檔、離豁免兩行以外的新轉換 → 擋(豁免只管那一行)" "M30 schema partial-forward"

# 大檔:hook 輸入超過 1 MiB(Linux 單一環境字串上限 128 KiB、macOS 參數加環境合計 1 MiB)。
# 0.1.0-beta.168 hook3b 把整份輸入放環境變數給 python3,CI 重播 6 片因 Argument list too long 全儀器失效;改走 stdin 後兩面照判。
# payload 用 jq --rawfile 從檔案讀,免得測試自己也撞上參數上限
run_hook_big() {
  # args: file_path content_file
  local payload_file="$TMPROOT/big-payload.json"
  jq -n --arg fp "$1" --rawfile v "$2" '{tool_name: "Write", tool_input: {file_path: $fp, content: $v}}' > "$payload_file"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  GOVERNANCE_PROJECT_DIR="$TMPROOT" bash "$SANDBOX_HOOK" < "$payload_file" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}
BIG_TSX="$COMPONENTS_DIR/Select/big-select.tsx"
BIG_CLEAN="$TMPROOT/big-clean.txt"
BIG_BAD="$TMPROOT/big-bad.txt"
{ printf '%s\n' 'export const PAGE_SIZE = 20'; yes '// filler line for a large write' | head -n 40000; } > "$BIG_CLEAN"
{ printf '%s\n' 'import { SelectMenu, type SelectMenuOption } from "@/design-system/components/SelectMenu/select-menu"' \
  'const toPersonOption = (person: Person): SelectMenuOption => ({ value: person.id, label: person.displayName })'; cat "$BIG_CLEAN"; } > "$BIG_BAD"
run_hook_big "$BIG_TSX" "$BIG_CLEAN"
expect_pass_silent "H3B-BIG1. Write 超過 1 MiB、沒有違規 → 放行(不是儀器失效 exit 70)"
run_hook_big "$BIG_TSX" "$BIG_BAD"
expect_block "H3B-BIG1b. 對照:同一份大檔多一行手寫轉換 → 擋(大檔真的有判,不是跳過)" "M30 schema partial-forward"

# ── 寫完的樣子(2026-12-23):一次全部取代時,第二處以後也要算 ──
RA_FILE="$COMPONENTS_DIR/Combobox/combobox-replace-all.tsx"
RA_TEXT='// 轉換結果的型別是 : Row
export const toRow = (person: Person): Row => ({ value: person.id, label: person.name })'
printf '%s\n' "$RA_TEXT" > "$RA_FILE"
run_replace() { # <replace_all> <new_string>
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  jq -cn --arg fp "$RA_FILE" --argjson all "$1" --arg n "$2" '{tool_name:"Edit",tool_input:{file_path:$fp,old_string:": Row",new_string:$n,replace_all:$all}}' \
    | GOVERNANCE_PROJECT_DIR="$TMPROOT" bash "$SANDBOX_HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}
run_replace true ': SelectMenuOption'
expect_block "RA1. replace_all:第一處在註解、第二處才是轉換 → 擋(只換第一處會漏)" "M30 schema partial-forward"
run_replace false ': SelectMenuOption'
expect_pass_silent "RA2. 沒有 replace_all:只換到註解那一處 → 放行"
run_replace true ': PersonRow'
expect_pass_silent "RA3. replace_all 但不是轉成 SelectMenuOption → 放行"
# 正式入口交來的形狀(proposed-text-v1):只有 file_path 與寫完的整份檔,沒有 content / old_string
proposed() { # <檔> <寫完的整份檔> [path 欄]
  jq -cn --arg fp "$1" --arg c "$2" --arg p "${3:-$1}" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,path:$fp,governance_write_state:{schemaVersion:1,path:$p,kind:"text",content:$c}}}'
}
run_proposed() {
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$1" | GOVERNANCE_WRITE_STATE_TRUST=runner-v1 GOVERNANCE_PROJECT_DIR="$TMPROOT" bash "$SANDBOX_HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}
run_proposed "$(proposed "$RA_FILE" "${RA_TEXT//: Row/: SelectMenuOption}")"
expect_block "RA4. 入口交來的整份檔有手寫轉換 → 擋" "M30 schema partial-forward"
run_proposed "$(proposed "$RA_FILE" "$RA_TEXT")"
expect_pass_silent "RA5. 入口交來的整份檔乾淨 → 放行"
run_proposed "$(jq -cn --arg fp "$RA_FILE" '{tool_name:"Edit",tool_input:{file_path:$fp}}')"
if [ "$EXIT" = 70 ] && grep -qF 'GOVERNANCE_INTEGRITY:' <<<"$STDERR_TEXT"; then echo "  PASS  RA6. 入口沒交來整份檔 → 量具失效,不放行"; PASS=$((PASS+1))
else echo "  FAIL  RA6(exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - RA6"; fi
rm -f -- "$RA_FILE"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:$FAILED_TESTS"
  exit 1
fi
