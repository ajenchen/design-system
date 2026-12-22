#!/bin/bash
# 2026-06-11 payload 正交化:bare `open` 不匹配 R3 P6 regex(open={true})、Sheet 無 defaultOpen 觸 R3 — 合併檔跑全規則,payload 須對非受測規則 clean
# 2026-06-11 repoint:check_consumer_story_baseline.sh 已合併進 check_consumer_app_invariants.sh(prune merge;測試 payload 不變 = 行為等價驗證)
# Tests for check_consumer_app_invariants.sh(P0 BLOCKER,M31 codex synthesis 2026-05-27)
#
# Hook 規則(PreToolUse,Edit|Write|MultiEdit):
#   - tool_name not in {Edit,Write,MultiEdit} → silent exit 0
#   - file_path 必 match /(apps|consumer)/.*\.stories\.tsx$ 且 NOT packages/design-system/src/ → 否則 silent
#   - content = tool_input.new_string // tool_input.content;空 → silent
#   - escape:content 含 @story-baseline-allow: 或 @consumer-catalog-allow: → silent
#   - 偵測高風險 primitive 用法 regex `<DS\.(DataTable|Dialog|Sheet|Popover|DropdownMenu|
#     Tooltip|HoverCard|LinkInput|RadioGroup|CircularProgress|AppShell|Sidebar)\b`
#   - 若用了高風險 primitive 但無 `@story-baseline:[[:space:]]*\S` marker → BLOCK exit 2 + stderr
#   - 否則 silent exit 0
#
# Broad-vs-narrow(M34)symmetry coverage:
#   - over-narrow guard:真實 violation(<DS.Dialog 無 marker)必 BLOCK
#   - over-broad guard:near-miss(bare <Dialog / 註解提到 Dialog / <DS.SidebarItem)必 silent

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

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT

# Override GOVERNANCE_PROJECT_DIR so any _log-fire.sh state lands in TMP_DIR
# (避免污染 repo .claude/logs/)
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"

# run_hook <tool_name> <file_path> <content>
# content 走 tool_input.content(Write 形 shape);hook 讀 new_string // content 皆可。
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

# run_hook_edit <file_path> <new_string>
# 走 tool_input.new_string(Edit 形 shape)驗 new_string 路徑也讀得到。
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

echo "=== check_consumer_story_baseline tests ==="

CONSUMER_STORY="/repo/apps/template/src/Foo.stories.tsx"

# ── POSITIVE cases(SHOULD BLOCK exit 2)──────────────────────────────

# P1. apps/** stories wrap <DS.Dialog> 無 marker → BLOCK
#     (over-narrow guard:真實 violation 必被抓)
CONTENT_VIOLATION='import * as DS from "@qijenchen/design-system";
export const Basic = () => (
  <DS.Dialog open>
    <DS.Dialog.Content>hi</DS.Dialog.Content>
  </DS.Dialog>
);'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_VIOLATION"
expect_block "P1. <DS.Dialog> 無 marker → BLOCK" "CONSUMER-STORY-BASELINE BLOCKER"

# P2. consumer/** path variant + <DS.DataTable> 無 marker → BLOCK
CONTENT_DT='import * as DS from "@qijenchen/design-system";
export const Grid = () => <DS.DataTable data={rows} columns={cols} />;'
run_hook "Edit" "/repo/consumer/dashboard/Table.stories.tsx" "$CONTENT_DT"
# note: Edit shape via run_hook uses content field — hook reads new_string // content,content works.
expect_block "P2. consumer/** <DS.DataTable> 無 marker → BLOCK" "CONSUMER-STORY-BASELINE BLOCKER"

# P3. new_string path(Edit shape)+ <DS.Sidebar> 無 marker → BLOCK
NS_SIDEBAR='import * as DS from "@qijenchen/design-system";
export const Nav = () => <DS.Sidebar collapsible="icon" />;'
run_hook_edit "$CONSUMER_STORY" "$NS_SIDEBAR"
expect_block "P3. new_string path <DS.Sidebar> 無 marker → BLOCK" "CONSUMER-STORY-BASELINE BLOCKER"

# P4. empty @story-baseline: marker(no value after colon)→ 仍 BLOCK
#     (over-narrow guard on marker side:marker 必須有 non-whitespace value)
CONTENT_EMPTY_MARKER='// @story-baseline:
import * as DS from "@qijenchen/design-system";
export const Basic = () => <DS.Popover />;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_EMPTY_MARKER"
expect_block "P4. empty @story-baseline: value → still BLOCK" "CONSUMER-STORY-BASELINE BLOCKER"

# ── NEGATIVE cases(SHOULD NOT trigger,silent exit 0)─────────────────

# N1. 高風險 primitive + 有效 @story-baseline: marker → silent
CONTENT_OK='// @story-baseline: @qijenchen/design-system/components/Dialog/dialog.stories.tsx#Default
import * as DS from "@qijenchen/design-system";
export const Basic = () => <DS.Dialog defaultOpen><DS.Dialog.Content>hi</DS.Dialog.Content></DS.Dialog>;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_OK"
expect_pass_silent "N1. <DS.Dialog> + valid marker → silent"

for blank in '// @story-baseline-allow:  ' '/* @story-baseline-allow: */'; do
  run_hook "Write" "$CONSUMER_STORY" "$blank
import * as DS from '@qijenchen/design-system'
const Case = () => <DS.Dialog />"
  expect_block "N2a. 空白例外理由會擋下，$blank" "請說明無適用範例的原因"
done
# N2. escape clause @story-baseline-allow: → silent(即使無 marker)
CONTENT_ALLOW='// @story-baseline-allow: pure behavior test, no visual baseline needed
import * as DS from "@qijenchen/design-system";
export const KeyboardOnly = () => <DS.Sheet defaultOpen />;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_ALLOW"
expect_pass_silent "N2. @story-baseline-allow: escape → silent"

# N3. non-stories consumer file(App.tsx)→ out of scope → silent
run_hook "Write" "/repo/apps/template/src/App.tsx" "$CONTENT_VIOLATION"
expect_pass_silent "N3. non-stories file (App.tsx) → out of scope silent"

# N4. DS internal stories(packages/design-system/src/)→ excluded → silent
run_hook "Write" "/repo/packages/design-system/src/components/Dialog/dialog.stories.tsx" "$CONTENT_VIOLATION"
expect_pass_silent "N4. DS internal stories → excluded silent"

# N5. non-Edit/Write/MultiEdit tool(Read)→ silent
run_hook "Read" "$CONSUMER_STORY" "$CONTENT_VIOLATION"
expect_pass_silent "N5. tool=Read → silent"

# N6. over-broad guard A:bare <Dialog>(no DS. namespace prefix)from consumer-local import → silent
#     consumer 用自己的 local Dialog,不是高風險 DS primitive → 不該 fire
CONTENT_BARE='import { Dialog } from "./local-dialog";
export const Basic = () => <Dialog open>hi</Dialog>;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_BARE"
expect_pass_silent "N6. bare <Dialog> (local import) → silent (over-broad guard)"

# P5. named-import 除鏽 POSITIVE(2026-07-10):bare <Dialog> 但由 DS package named-import 進來
#     → 是真 DS Dialog(fork 慣用 named import 繞過 <DS.> 前綴)→ 無 marker 必 BLOCK
CONTENT_NAMED='import { Dialog, Button } from "@qijenchen/design-system";
export const Basic = () => <Dialog open><Button>ok</Button></Dialog>;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_NAMED"
expect_block "P5. named-import <Dialog> from DS pkg 無 marker → BLOCK" "CONSUMER-STORY-BASELINE BLOCKER"

# N7. over-broad guard B:comment / prose mentioning "Dialog DataTable Sheet" but no JSX usage → silent
CONTENT_PROSE='// This story demonstrates a layout. We avoid Dialog and DataTable here.
import * as DS from "@qijenchen/design-system";
export const Layout = () => <DS.Stack gap="md"><DS.Button>ok</DS.Button></DS.Stack>;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_PROSE"
expect_pass_silent "N7. prose mentions primitives but no <DS.X> usage → silent (over-broad guard)"

# N8. over-broad guard C:near-miss token <DS.SidebarItem>(longer ident, Sidebar\b 不該 match)→ silent
#     Sidebar\b 要求 word boundary;SidebarItem 的 'r'→'I' 非邊界 → 不 match,正確不 fire
CONTENT_NEARMISS='import * as DS from "@qijenchen/design-system";
export const Nav = () => <DS.SidebarItem label="Home" />;'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_NEARMISS"
expect_pass_silent "N8. <DS.SidebarItem> (not Sidebar\\b) → silent (over-broad guard)"

# N9. empty content → silent
run_hook "Write" "$CONSUMER_STORY" ""
expect_pass_silent "N9. empty content → silent"

# N10. consumer stories with only non-high-risk DS primitives → silent
CONTENT_LOWRISK='import * as DS from "@qijenchen/design-system";
export const Form = () => (<DS.Field><DS.Input /><DS.Button>Save</DS.Button></DS.Field>);'
run_hook "Write" "$CONSUMER_STORY" "$CONTENT_LOWRISK"
expect_pass_silent "N10. only low-risk DS primitives → silent"

# ── 標記的目標要存在(0.1.0-beta.168 BL-715 (2);下游 workspace ENG-32 回報:探針標記指的 Popover 範例 export「Default」不存在照樣過)──
# T1. 目標檔存在、export 不存在 → BLOCK(以前「有這行字」就過)
# @cite-fixture:下面兩行故意指到 DS 沒有的 export(T1 要它紅),不是引用
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: @qijenchen/design-system/components/Popover/popover.stories.tsx#Default
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Popover open><DS.PopoverContent>hi</DS.PopoverContent></DS.Popover>;'
expect_block "T1. marker export 不存在(popover.stories.tsx#Default)→ BLOCK" "@story-baseline 標記指到的 DS 範例不存在"  # @cite-fixture
# T2. 目標檔不存在 → BLOCK;寫法 none 也不是引用 → BLOCK(沒有對照的範例要寫 @story-baseline-allow: 理由)
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: @qijenchen/design-system/components/Sidebarz/sidebar.stories.tsx#IconCollapse
export const A = () => <div />;'
expect_block "T2. marker 目標檔不存在 → BLOCK(不論有沒有用高風險元件)" "已安裝的 DS 套件裡沒有這個 story 檔"
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: none
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
expect_block "T3. marker 寫 none(不是引用)→ BLOCK" "@story-baseline-allow"
# T4. story 檔只收 story 範例,規格錨點在這裡不算(check_ds_anchor_preflight 才收)
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: overlay-surface.spec.md「Viewport-aware scroll chain invariant」
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
expect_block "T4. 必寫標記的 story 檔,marker 指規格 → BLOCK" "不是規格"
# T4b(eng32h 修正輪,BL-715 (1) 訊息照實):必寫標記的檔,寫法認不出(產品 20 個檔的實際寫法,指的 IconCollapse 範例其實存在)→ 照擋,
#     但訊息說「寫法認不出」並給正確寫法,不說「範例不存在 = 沒有讀過」;寫法對、檔不存在 → 才說範例不存在(T2 同一支 lib)
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: node_modules/@qijenchen/design-system — Sidebar/展示 `IconCollapse`(收合成一排圖示的導覽列)
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | grep -qF '寫法認不出指到哪一個 DS 範例' \
  && printf '%s' "$STDERR_TEXT" | grep -qF 'stories.tsx#<Export>' \
  && ! printf '%s' "$STDERR_TEXT" | grep -qF '範例不存在' && ! printf '%s' "$STDERR_TEXT" | grep -qF '沒有讀過'; then
  echo "  PASS  T4b. 寫法認不出 → 擋,訊息講寫法、不說範例不存在"; PASS=$((PASS+1))
else
  echo "  FAIL  T4b. 寫法認不出的訊息不對(exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - T4b"
fi
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: @qijenchen/design-system/components/Sidebarz/sidebar.stories.tsx#IconCollapse
export const A = () => <div />;'
if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | grep -qF '範例不存在' && ! printf '%s' "$STDERR_TEXT" | grep -qF '寫法認不出'; then
  echo "  PASS  T4c. 寫法對、檔不存在 → 只說範例不存在"; PASS=$((PASS+1))
else
  echo "  FAIL  T4c. 寫法對、檔不存在的訊息不對(exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - T4c"
fi
# T4d–T4f(2026-12-22,BL-837;錨例 = 產品 24 個範例檔):不必寫標記的檔 —— 沒用到高風險元件、同名元件是產品自己的、或寫了有理由的豁免 ——
#     寫法認不出不擋;寫法認得出、卻指到從來沒有的範例照擋(T2 是檔不存在,T4g 是 export 不存在)
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: node_modules/@qijenchen/design-system — AppShell/展示 `FourRegions`(Menu + Main)、AgentPanel/展示
import { Button } from "@qijenchen/design-system";
export const A = () => <Button>ok</Button>;'
expect_pass_silent "T4d. 不必寫標記的檔,寫法認不出 → 不擋"
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: story-rules.md「Technical probe visibility」
import { Dialog } from "./local-dialog";
export const A = () => <Dialog open>hi</Dialog>;'
expect_pass_silent "T4e. 同名元件是產品自己的,寫法認不出 → 不擋"
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: Dialog/展示
// @story-baseline-allow: 只量鍵盤順序,沒有可對照的範例
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
expect_pass_silent "T4f. 有理由的豁免 + 寫法認不出 → 不擋"
# @cite-fixture:下面故意指到 DS 從來沒有的 export
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: AppShell/展示
// @story-baseline: @qijenchen/design-system/components/Dialog/dialog.stories.tsx#FormDialog
export const A = () => <div />;'
if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | grep -qF '沒有 export FormDialog' && ! printf '%s' "$STDERR_TEXT" | grep -qF '寫法認不出'; then
  echo "  PASS  T4g. 不必寫標記的檔,指到從來沒有的範例 → 擋,而且只講那一個"; PASS=$((PASS+1))
else
  echo "  FAIL  T4g. 不必寫標記的檔,指到從來沒有的範例沒擋、或訊息夾了寫法(exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - T4g"
fi
# T4h(2026-12-22,BL-837;錨例 = 產品 9 個標記):DS 自己改名 / 併掉的範例,舊名在 ds-story-moves.json 裡 → 不擋,必寫標記的檔也一樣;
#     只寫檔名也對得到。同一個檔裡、對照表沒有的名字照擋。
# @cite-fixture:下面三個是舊名與不存在的名字,不是引用
for ref in '@qijenchen/design-system/components/Accordion/accordion.stories.tsx#SettingsSections' 'accordion.stories.tsx#SettingsSections(舊名)' 'packages/design-system/src/components/CircularProgress/circular-progress.principles.stories.tsx#SizeMatchContextRule'; do
  run_hook "Write" "$CONSUMER_STORY" "// @story-baseline: $ref
import * as DS from \"@qijenchen/design-system\";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;"
  expect_pass_silent "T4h. DS 改過名的範例,標記寫舊名 → 不擋($ref)"
done
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: @qijenchen/design-system/components/Accordion/accordion.stories.tsx#SettingsSection
export const A = () => <div />;'  # @cite-fixture
expect_block "T4i. 對照表沒有的名字(差一個字)→ 照擋" "沒有 export SettingsSection"
# T5. 對照組:存在的 story export、DS 範例共用的 demo helper export → silent
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
// @story-baseline: packages/design-system/src/components/AppShell/_demo-helpers.tsx#GlobalHeader
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
expect_pass_silent "T5. 存在的 story export 與 demo helper export → silent"
# T5b. 標記後面直接接說明(括號 / 逗號),export 只取識別字 —— DS 自己的範例就這樣寫(agent-panel.stories.tsx)
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#PrimarySidebarWithTabs(整頁示範的舞台)
// @story-baseline: header-canonical.stories.tsx#WithTabs,同一種標頭
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
expect_pass_silent "T5b. 標記後接括號 / 逗號說明 → silent"
# @cite-fixture T5c 故意引用不存在的 Retired，驗證同行第二筆也會被攔下。
# 兩種寫法分別是同檔簡寫與完整路徑。
# 色碼和下個標記仍是不同資料。
for suffix in ' + #Retired' '，另見 components/Tabs/tabs.stories.tsx#Retired。'; do
  run_hook "Write" "$CONSUMER_STORY" "// @story-baseline: components/Tabs/tabs.stories.tsx#OverflowScroll${suffix}
import * as DS from \"@qijenchen/design-system\";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;"
  expect_block "T5c. 同行第二筆舊匯出被抓 $suffix" "Retired"
done
run_hook "Write" "$CONSUMER_STORY" '// @story-baseline: components/Tabs/tabs.stories.tsx#OverflowScroll + #OverflowMenu — 色碼 #abcdef
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
expect_pass_silent "T5d. 同檔兩筆有效、色碼不是引用"
# T6. 訊息照實:不再宣稱「CI 對 DS canonical story 做 visual diff」(composition-fidelity.md 層 1:marker 不做截圖比對)
run_hook "Write" "$CONSUMER_STORY" 'import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Dialog defaultOpen><DS.DialogContent>hi</DS.DialogContent></DS.Dialog>;'
if [ "$EXIT" = "2" ] && ! printf '%s' "$STDERR_TEXT" | grep -qF 'visual diff' && printf '%s' "$STDERR_TEXT" | grep -qF '不做截圖比對'; then
  echo "  PASS  T6. 缺 marker 的訊息不宣稱截圖比對"; PASS=$((PASS+1))
else
  echo "  FAIL  T6. 缺 marker 的訊息仍宣稱截圖比對或沒擋(exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - T6"
fi

# T7. 寫入後的 Edit / MultiEdit 只帶片段(BL-836):標記在檔頭就不擋,整檔沒有標記照擋
WHOLE_STORY="$TMP_DIR/apps/web/src/Whole.stories.tsx"; mkdir -p "$(dirname "$WHOLE_STORY")"
WHOLE_BODY='import * as DS from "@qijenchen/design-system";
export const A = () => (
  <DS.Dialog defaultOpen>
    <DS.DialogContent>確認送出?</DS.DialogContent>
  </DS.Dialog>
);'
run_whole_edit() { # $1 = 磁碟上寫完的整檔 $2 = 片段 $3 = 事件 $4 = 工具
  printf '%s\n' "$1" > "$WHOLE_STORY"
  STDERR_TEXT=$(jq -n --arg fp "$WHOLE_STORY" --arg c "$2" --arg e "${3:-PostToolUse}" --arg t "${4:-Edit}" \
    '{hook_event_name:$e,tool_name:$t,tool_input:{file_path:$fp,new_string:$c}}' | bash "$HOOK" 2>&1 >/dev/null) && EXIT=0 || EXIT=$?
}
WHOLE_MARK='// @story-baseline: components/Tabs/tabs.stories.tsx#OverflowScroll'
run_whole_edit "$WHOLE_MARK
$WHOLE_BODY" '  <DS.Dialog defaultOpen>'
expect_pass_silent "T7a. Edit 片段沒有標記、檔頭有 → silent"
run_whole_edit "$WHOLE_MARK
$WHOLE_BODY" '  <DS.Dialog defaultOpen>
    <DS.DialogContent>確認送出?</DS.DialogContent>' PostToolUse MultiEdit
expect_pass_silent "T7b. MultiEdit 同一情況 → silent"
run_whole_edit "$WHOLE_BODY" '  <DS.Dialog defaultOpen>'
expect_block "T7c. 整檔也沒有標記 → BLOCK" "DS.Dialog"
run_whole_edit "$WHOLE_MARK
$WHOLE_BODY" '  <DS.Dialog defaultOpen>' PreToolUse
expect_block "T7d. 寫入前磁碟還是舊檔,不拿來放行 → BLOCK" "DS.Dialog"
run_whole_edit "// @story-baseline-allow: 行為測試,不給讀者看
$WHOLE_BODY" '  <DS.Dialog defaultOpen>'
expect_pass_silent "T7e. 檔頭有寫理由的豁免 → silent"
# @cite-fixture T7f 故意指到 DS 沒有的 export
run_whole_edit "// @story-baseline: components/Tabs/tabs.stories.tsx#Retired
$WHOLE_BODY" '  <DS.Dialog defaultOpen>'
expect_block "T7f. 檔頭標記指到不存在的範例 → BLOCK,訊息說的是那個標記" "Retired"
run_hook "Write" "$CONSUMER_STORY" '// 之後可能改用 <DS.Dialog>
import * as DS from "@qijenchen/design-system";
export const A = () => <DS.Button>送出</DS.Button>;'
expect_pass_silent "T7g. 只在註解裡提到 <DS.Dialog> → silent"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
