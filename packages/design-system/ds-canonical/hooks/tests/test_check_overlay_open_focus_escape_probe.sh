#!/bin/bash
# Tests for check_overlay_open_focus_escape_probe.sh(P0 BLOCKER,codex M31 finding 2026-05-27)
#
# Hook 規則(PreToolUse,Edit|Write|MultiEdit,只在 *.stories.tsx):
#   - Reads content from tool_input.new_string // tool_input.content。
#   - 只在 file_path 匹配 \.stories\.tsx$ 才作用,否則 exit 0 silent。
#   - File-level escapes(任一命中 → silent):
#       `@overlay-open-skip:` OR `@story-trait-allow:.*missing-opensnapshot`
#   - 偵測非模態 overlay primitive trigger usage(2026-12-11 BL-318:Dialog / Sheet 是模態浮層,
#     story-rules.md 規定讀者 story 按了才開,不要求開啟機制):
#       <(DS\.)?(Tooltip|Popover|DropdownMenu|HoverCard)Trigger\b
#   - 若用了 overlay trigger 但無 open-state mechanism →
#       BLOCK exit 2 + stderr「OVERLAY-OPEN-PROBE BLOCKER」。
#     open-state mechanism = defaultOpen | open={true|isOpen|isVisible}
#                            | play: async | play(...click
#
# M34 broad-vs-narrow symmetry:
#   - near-miss(over-broad guard):<DialogTriggerWrapper> 不該 fire(\b 阻擋)
#   - real violation(over-narrow guard):<TooltipTrigger> 等非模態 trigger 無 open → 必 fire

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_overlay_open_focus_escape_probe.sh"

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

# run-hook helper: pipes JSON into the hook via stdin.
#   $1 tool_name, $2 file_path, $3 content (mapped to new_string)
run_hook() {
  local tool="$1"; local file_path="$2"; local content="$3"
  local payload
  payload=$(jq -n \
    --arg t "$tool" --arg fp "$file_path" --arg c "$content" \
    '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:{file_path:$fp, new_string:$c}}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

# Variant that puts content under tool_input.content (Write convention) to
# exercise the `.tool_input.new_string // .tool_input.content` fallback.
run_hook_content_field() {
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

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent exit=0, got exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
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

STORY="apps/template/src/components/Demo.stories.tsx"
BLOCK_NEEDLE="OVERLAY-OPEN-PROBE BLOCKER"

echo "=== check_overlay_open_focus_escape_probe tests ==="

# ---------------------------------------------------------------------------
# POSITIVE cases — SHOULD trigger BLOCKER (exit 2)
# ---------------------------------------------------------------------------

# P1. 模態 + 非模態並存、沒有開啟機制 → BLOCK,而且只列非模態那個(BL-318 V1 的真違規面)
run_hook "Edit" "$STORY" \
  'export const Basic = () => (<><Dialog><DialogTrigger>Open</DialogTrigger><DialogContent>Hi</DialogContent></Dialog><Tooltip><TooltipTrigger>?</TooltipTrigger><TooltipContent>tip</TooltipContent></Tooltip></>)'
expect_block "P1. DialogTrigger + TooltipTrigger no open → BLOCK" "<TooltipTrigger"
if printf '%s' "$STDERR_TEXT" | grep -q '<DialogTrigger'; then
  echo "  FAIL  P1b. 訊息不該列模態的 <DialogTrigger>"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - P1b"
else
  echo "  PASS  P1b. 訊息只列非模態的 trigger"; PASS=$((PASS+1))
fi

# P2. Namespaced DS.PopoverTrigger, no open mechanism → BLOCK
run_hook "Write" "$STORY" \
  'export const Pop = () => (<DS.Popover><DS.PopoverTrigger>x</DS.PopoverTrigger><DS.PopoverContent>c</DS.PopoverContent></DS.Popover>)'
expect_block "P2. DS.PopoverTrigger no open → BLOCK" "$BLOCK_NEEDLE"

# P3. Tooltip trigger with open={false} (NOT a real open state) → BLOCK
#     guards that regex anchors on true/isOpen/isVisible, not any open= prop
run_hook "Edit" "$STORY" \
  'export const T = () => (<Tooltip open={false}><TooltipTrigger>?</TooltipTrigger><TooltipContent>tip</TooltipContent></Tooltip>)'
expect_block "P3. TooltipTrigger open={false} (not real open) → BLOCK" "$BLOCK_NEEDLE"

# P4. content field (Write convention) instead of new_string → still BLOCK (field fallback)
run_hook_content_field "Write" "$STORY" \
  'export const S = () => (<DropdownMenu><DropdownMenuTrigger>menu</DropdownMenuTrigger><DropdownMenuContent>side</DropdownMenuContent></DropdownMenu>)'
expect_block "P4. DropdownMenuTrigger via tool_input.content fallback → BLOCK" "$BLOCK_NEEDLE"

# ---------------------------------------------------------------------------
# NEGATIVE cases — should NOT trigger (silent exit 0)
# ---------------------------------------------------------------------------

# N1. DialogTrigger WITH defaultOpen → silent
run_hook "Edit" "$STORY" \
  'export const Open = () => (<Dialog defaultOpen><DialogTrigger>x</DialogTrigger><DialogContent>c</DialogContent></Dialog>)'
expect_pass_silent "N1. DialogTrigger + defaultOpen → silent"

# N2. PopoverTrigger WITH open={true} controlled → silent
run_hook "Edit" "$STORY" \
  'export const Ctl = () => (<Popover open={true}><PopoverTrigger>x</PopoverTrigger><PopoverContent>c</PopoverContent></Popover>)'
expect_pass_silent "N2. PopoverTrigger + open={true} → silent"

# N3. DropdownMenuTrigger WITH play() click interaction → silent
run_hook "Edit" "$STORY" \
  'export const Play = {render: () => (<DropdownMenu><DropdownMenuTrigger>m</DropdownMenuTrigger></DropdownMenu>), play: async ({canvasElement}) => { await userEvent.click(trigger); }}'
expect_pass_silent "N3. DropdownMenuTrigger + play: async → silent"

# N4. HoverCardTrigger no open BUT file-level @overlay-open-skip escape → silent
run_hook "Edit" "$STORY" \
  '// @overlay-open-skip: behavior-only test, no visual snapshot needed
export const HC = () => (<HoverCard><HoverCardTrigger>@u</HoverCardTrigger><HoverCardContent>card</HoverCardContent></HoverCard>)'
expect_pass_silent "N4. HoverCardTrigger + @overlay-open-skip escape → silent"

# N5. HoverCardTrigger no open BUT @story-trait-allow missing-opensnapshot escape → silent
run_hook "Edit" "$STORY" \
  '// @story-trait-allow: missing-opensnapshot (HoverCard codex exception)
export const HC2 = () => (<HoverCard><HoverCardTrigger>@u</HoverCardTrigger></HoverCard>)'
expect_pass_silent "N5. HoverCardTrigger + @story-trait-allow missing-opensnapshot → silent"

# N6. No overlay primitive at all (plain Button story) → silent
run_hook "Edit" "$STORY" \
  'export const Btn = () => (<Button variant="primary">Save</Button>)'
expect_pass_silent "N6. plain Button story (no overlay) → silent"

# N7. Non-stories file (component .tsx) using a trigger → silent (scope excluded)
run_hook "Edit" "apps/template/src/components/Demo.tsx" \
  'export const D = () => (<Dialog><DialogTrigger>x</DialogTrigger></Dialog>)'
expect_pass_silent "N7. non-stories .tsx file → silent (scope excluded)"

# N8. Non-Edit/Write/MultiEdit tool (Read) → silent
run_hook "Read" "$STORY" \
  'export const D = () => (<Dialog><DialogTrigger>x</DialogTrigger></Dialog>)'
expect_pass_silent "N8. tool=Read → silent (event excluded)"

# N9. OVER-BROAD GUARD (near-miss): <DialogTriggerWrapper> is a DIFFERENT identifier.
#     \b after 'Trigger' must NOT match because 'W' is a word char → no false fire.
run_hook "Edit" "$STORY" \
  'export const W = () => (<DialogTriggerWrapper>custom non-DS wrapper, not a real overlay trigger</DialogTriggerWrapper>)'
expect_pass_silent "N9. near-miss <DialogTriggerWrapper> → silent (over-broad guard)"

# V1 / V2(BL-318,2026-12-11):只有模態浮層(Dialog / Sheet)的讀者 story、沒有開啟機制 → silent。
#   story-rules.md「預設開啟的模態浮層 story」:讀者看的 story 一律按了才開,開著的快照只放 test-only「開啟狀態」。
#   (舊版這兩格判 BLOCK = 逼人寫 defaultOpen,反而違規。)
run_hook "Edit" "$STORY" \
  'export const Basic = () => (<Dialog><DialogTrigger>Open</DialogTrigger><DialogContent>Hi</DialogContent></Dialog>)'
expect_pass_silent "V1. 只有 DialogTrigger、按了才開 → silent(模態浮層照 story-rules.md 不得預設開)"
run_hook_content_field "Write" "$STORY" \
  'export const S = () => (<Sheet><SheetTrigger>menu</SheetTrigger><SheetContent>side</SheetContent></Sheet>)'
expect_pass_silent "V2. 只有 SheetTrigger、按了才開 → silent"

# S1–S5(BL-317):skip 只管它所在的那一則;寫在檔頭才是整檔。改前任何一處寫了,整檔放行 —— S1 / S2 都不會擋。
SKIPPED_STORY='// @overlay-open-skip: 這一則看的是工具列,選單打開的樣子由另一則負責
export const Toolbar = () => (<DropdownMenu><DropdownMenuTrigger>更多</DropdownMenuTrigger></DropdownMenu>)'
run_hook_content_field "Write" "$STORY" "import { x } from 'y'

$SKIPPED_STORY

export const Added = () => (<Popover><PopoverTrigger>篩選</PopoverTrigger></Popover>)"
expect_block "S1. 別則的 skip 不放行後來新加的浮層" "<PopoverTrigger"
if printf '%s' "$STDERR_TEXT" | grep -q '<DropdownMenuTrigger'; then EXIT=1; else EXIT=0; fi; STDERR_TEXT=''
expect_pass_silent "S1b. 有豁免的那一則不列名"
run_hook_content_field "Write" "$STORY" "const Row = () => {
  // @overlay-open-skip: 這一格看的是列,不是選單
  return <DropdownMenu><DropdownMenuTrigger>更多</DropdownMenuTrigger></DropdownMenu>
}
export const Added = () => (<Tooltip><TooltipTrigger>說明</TooltipTrigger></Tooltip>)"
expect_block "S2. 寫在某一則裡面的 skip 也只管那一則" "<TooltipTrigger"
run_hook_content_field "Write" "$STORY" "import { x } from 'y'

$SKIPPED_STORY"
expect_pass_silent "S3. 只有被豁免的那一則 → silent(另一面)"
run_hook_content_field "Write" "$STORY" "// @overlay-open-skip: 本檔是設計原則頁,打開的畫面由展示頁的 OpenSnapshot 負責
import { x } from 'y'

export const A = () => (<Popover><PopoverTrigger>篩選</PopoverTrigger></Popover>)

export const B = () => (<Tooltip><TooltipTrigger>說明</TooltipTrigger></Tooltip>)"
expect_pass_silent "S4. 寫在檔頭(第一個宣告之前)→ 整檔放行"

# E 系列:寫入後才跑(PostToolUse),Edit 只收到改到的片段 → 判磁碟上寫完的整檔
DISK_STORY="$TMP_DIR/apps/web/src/Edit.stories.tsx"; mkdir -p "$(dirname "$DISK_STORY")"
run_edit_fragment() { # $1 = 磁碟上的整檔 $2 = 這次的片段(執行器正規化後放在 content)
  printf '%s\n' "$1" > "$DISK_STORY"
  STDERR_TEXT=$(jq -n --arg fp "$DISK_STORY" --arg c "$2" \
    '{hook_event_name:"PostToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"x",content:$c}}' | bash "$HOOK" 2>&1 >/dev/null) && EXIT=0 || EXIT=$?
}
CLOSED_STORY='export const A = () => (
  <Popover>
    <PopoverTrigger asChild>篩選</PopoverTrigger>
  </Popover>)'
run_edit_fragment "${CLOSED_STORY/<Popover>/<Popover defaultOpen>}" '    <PopoverTrigger asChild>篩選</PopoverTrigger>'
expect_pass_silent "E1. 只改 trigger 那一行、整檔有 defaultOpen → silent"
run_edit_fragment "$CLOSED_STORY" '    <PopoverTrigger asChild>篩選</PopoverTrigger>'
expect_block "E2. 只改 trigger 那一行、整檔沒有開啟機制 → BLOCK" "<PopoverTrigger"
run_edit_fragment "$CLOSED_STORY" '  <Popover>'
expect_block "E3. 這次拿掉 defaultOpen、片段裡沒有 trigger → BLOCK(只看片段會漏)" "<PopoverTrigger"

# N10. Empty content payload → silent (hook guards [ -z CONTENT ])
run_hook "Edit" "$STORY" ''
expect_pass_silent "N10. empty content → silent"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
