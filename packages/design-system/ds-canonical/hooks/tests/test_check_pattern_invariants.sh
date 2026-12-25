#!/bin/bash
# Tests for check_pattern_invariants.sh — merged sub-rules(C.1-C.8)
#
# C.1 / C.2 於 2026-11-21(WP-15b,knowledge-prune D4-02)由提醒升為擋,兩面對照:
#   C.1 該擋 = 固定寬 root 缺 flex 鏈 / min-w-[…] 也算 / 浮層 Content 裡的固定寬 root
#       該放 = flex 鏈齊 / 豁免 / shadow-[…] 不是寬度(故事卡片誤判的回歸)/ div 與 SurfaceBody 之間隔著浮層 Content(Portal 外)
#   C.2 該擋 = inline action 的直接排版容器 gap-3 / 隔著 DropdownMenu、*Trigger asChild、Fragment 仍是同一個容器 / cn(…) 裡的 gap
#       該放 = gap-2 / SSOT 宿主 / 豁免 / 同檔其他跟 inline action 無關的 gap(AgentPanel / DataTable / Tabs 誤判的回歸)/
#              中間隔著別的元件(ItemSuffix 自己排版)

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_pattern_invariants.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED_TESTS=""

run_hook() {
  local file_path="$1" content="$2"
  # 顯式 template 尊重 TMPDIR(macOS BSD mktemp 無 template 時走 _CS_DARWIN_USER_TEMP_DIR、
  # 忽略 TMPDIR → 受限環境無法指定可寫目錄);空值硬守衛防下游 cat "" / rm -rf ""。
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/pattern-inv-out.XXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/pattern-inv-err.XXXXXX")
  [ -n "$STDOUT" ] && [ -f "$STDOUT" ] && [ -n "$STDERR" ] && [ -f "$STDERR" ] || { echo "FAIL setup: mktemp unusable (TMPDIR=${TMPDIR:-unset})"; exit 1; }
  set +e
  jq -n --arg fp "$file_path" --arg c "$content" \
    '{hook_event_name:"PreToolUse", tool_name:"Write", tool_input:{file_path:$fp, content:$c}}' \
    | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}

run_raw() {
  local payload="$1"
  # 顯式 template 尊重 TMPDIR(macOS BSD mktemp 無 template 時走 _CS_DARWIN_USER_TEMP_DIR、
  # 忽略 TMPDIR → 受限環境無法指定可寫目錄);空值硬守衛防下游 cat "" / rm -rf ""。
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/pattern-inv-out.XXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/pattern-inv-err.XXXXXX")
  [ -n "$STDOUT" ] && [ -f "$STDOUT" ] && [ -n "$STDERR" ] && [ -f "$STDERR" ] || { echo "FAIL setup: mktemp unusable (TMPDIR=${TMPDIR:-unset})"; exit 1; }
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

expect_exit() {
  local name="$1" expect="$2" needle="${3:-}"
  local ok=1
  if [ "$expect" = "0" ] && [ -n "$needle" ]; then
    [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && is_exact_context "$needle" && ok=0
  elif [ "$expect" = "0" ]; then
    [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ] && ok=0
  elif [ "$expect" = "2" ]; then
    [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] \
      && { [ -z "$needle" ] || echo "$STDERR_TEXT" | grep -qF "$needle"; } && ok=0
  elif [ "$expect" = "70" ]; then
    [ "$EXIT" = "70" ] && [ -z "$STDOUT_TEXT" ] \
      && { [ -z "$needle" ] || echo "$STDERR_TEXT" | grep -qF "$needle"; } && ok=0
  fi
  if [ "$ok" = "0" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit $expect${needle:+ + needle '$needle'}, got exit $EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== C.1 overlay panel scroll chain ==="

C1="overlay scroll chain BLOCKER"

# 1. SurfaceBody + wrapper without flex flex-col h-full → 擋(2026-11-21 前是 exit 0 + governance context)
run_hook "/r/src/app/foo.tsx" '
function Panel() {
  return (
    <div className="w-[640px]">
      <SurfaceHeader>x</SurfaceHeader>
      <SurfaceBody>y</SurfaceBody>
    </div>
  )
}
'
expect_exit "C.1.1 SurfaceBody w/o flex chain → BLOCK" 2 "$C1"

# 2. SurfaceBody + correct flex chain → silent
run_hook "/r/src/app/foo.tsx" '
function Panel() {
  return (
    <div className="w-[640px] flex flex-col h-full min-h-0">
      <SurfaceBody>y</SurfaceBody>
    </div>
  )
}
'
expect_exit "C.1.2 SurfaceBody w/ flex chain → silent" 0 ""

# 3. allowlist → silent
run_hook "/r/src/app/foo.tsx" '
// @scroll-chain-allow: fixed widget no scroll
function Panel() { return <div className="w-[640px]"><SurfaceBody/></div> }
'
expect_exit "C.1.3 allowlist → silent" 0 ""

# C.1.3b(2026-11-27 r72):CI 重播是 LC_ALL=C;違規行在第 100 個字附近有中文 → 截斷後仍要是合法 UTF-8(以前 awk substr 按位元組切)
LC_ALL=C LANG=C run_hook "/r/src/app/foo.tsx" '
function Panel() {
  return (
    <div className="w-[640px]" aria-label="選擇要匯出的欄位與格式設定面板選擇要匯出的欄位與格式設定面板選擇要匯出的欄位">
      <SurfaceBody>y</SurfaceBody>
    </div>
  )
}
'
if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | python3 -c 'import sys; sys.stdin.buffer.read().decode("utf-8")' 2>/dev/null \
  && printf '%s' "$STDERR_TEXT" | grep -qF 'aria-label="選擇'; then
  echo "  PASS  C.1.3b LC_ALL=C 下截斷含中文的違規行 → 合法 UTF-8"; PASS=$((PASS+1))
else
  echo "  FAIL  C.1.3b LC_ALL=C 下截斷含中文的違規行 → 不是合法 UTF-8 或沒擋(exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - C.1.3b"
fi

# 該放:shadow-[…] 不是寬度(2026-11-21 前子字串 /w-\[/ 把 sha-dow-[ 當固定寬;
#   FileItem / header-canonical 兩支故事的卡片示意因此命中)
run_hook "/r/packages/design-system/src/components/FileItem/file-item.principles.stories.tsx" '
function Demo() {
  return (
    <div className="max-w-md flex flex-col rounded-lg border border-border bg-surface-raised shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
      <SurfaceBody>y</SurfaceBody>
    </div>
  )
}
'
expect_exit "C.1.4 shadow-[…] 不算固定寬 → silent" 0 ""

# 該放:div 與 SurfaceBody 之間隔著浮層 Content(Content 走 Portal,那個 div 不在 root → SurfaceBody 的鏈上)
run_hook "/r/src/app/foo.tsx" '
function Demo() {
  return (
    <div className="w-[640px]">
      <Popover>
        <PopoverContent>
          <SurfaceBody>y</SurfaceBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}
'
expect_exit "C.1.5 固定寬示範框 → Popover Content(Portal)→ SurfaceBody → silent" 0 ""

# 該擋:浮層 Content 裡的固定寬 root 缺 flex 鏈(真正的違規形狀,上一格的對照組)
run_hook "/r/src/app/foo.tsx" '
function Demo() {
  return (
    <PopoverContent>
      <div className="w-[640px]">
        <SurfaceBody>y</SurfaceBody>
      </div>
    </PopoverContent>
  )
}
'
expect_exit "C.1.6 Content 裡的固定寬 root 缺 flex 鏈 → BLOCK" 2 "$C1"

# 該擋:min-w-[…] 也算固定寬;開始標籤跨行照樣接起來判
run_hook "/r/src/app/foo.tsx" '
function Demo() {
  return (
    <div className="min-w-[320px] flex flex-col"
      data-slot="panel">
      <SurfaceBody>y</SurfaceBody>
    </div>
  )
}
'
expect_exit "C.1.7 跨行開始標籤的 min-w-[…] 缺 h-full / min-h-0 → BLOCK" 2 "$C1"

echo ""
echo "=== C.2 inline-action canonical gap ==="

C2="inline-action gap BLOCKER"

# 4. components/ ItemInlineAction + gap-3 → 擋(2026-11-21 前是 exit 0 + governance context)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
<div className="flex gap-3"><ItemInlineAction /></div>
'
expect_exit "C.2.1 gap-3 inline-action → BLOCK" 2 "$C2"

# 5. components/ ItemInlineAction + gap-2 → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
<div className="flex gap-2"><ItemInlineAction /></div>
'
expect_exit "C.2.2 gap-2 inline-action → silent" 0 ""

# 6. SSOT host item-anatomy → skip
run_hook "/r/packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx" '
<div className="flex gap-3"><ItemInlineAction /></div>
'
expect_exit "C.2.3 SSOT host skip → silent" 0 ""

# 該擋:隔著 DropdownMenu / *Trigger asChild(不產生 DOM)的 inline action,直接排版容器仍是外面那個 div
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
function Row() {
  return (
    <div className="flex items-center gap-1">
      <ItemInlineAction />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ItemInlineActionButton onClick={() => setOpen((v) => !v)} />
        </DropdownMenuTrigger>
      </DropdownMenu>
    </div>
  )
}
'
expect_exit "C.2.4 隔著 DropdownMenu / Trigger asChild 的容器 gap-1 → BLOCK" 2 "$C2"

# 該擋:Fragment 不產生 DOM;cn(…) 裡的 gap 也算
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
function Row({ dense }) {
  return (
    <span className={cn("inline-flex items-center", dense ? "gap-1" : "gap-4")}>
      <>
        <ItemInlineActionButton aria-label="編輯" />
        <ItemInlineActionButton aria-label="刪除" />
      </>
    </span>
  )
}
'
expect_exit "C.2.5 Fragment 裡的 inline action,容器 cn(…) 帶 gap-1 → BLOCK" 2 "$C2"

# 該擋:同一檔另有無關的 gap-1 時,真正違規的那個容器照擋(收窄只拿掉無關的 gap)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
function Card() {
  return (
    <div className="flex flex-col gap-1">
      <ul className="flex flex-col gap-1"><li>附件 A</li></ul>
      <div className="flex items-center gap-3">
        <ItemInlineAction />
      </div>
    </div>
  )
}
'
if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] && echo "$STDERR_TEXT" | grep -qF "$C2" \
  && echo "$STDERR_TEXT" | grep -qF '(gap-3)' && ! echo "$STDERR_TEXT" | grep -qF '(gap-1)'; then
  echo "  PASS  C.2.6 只報 inline action 的容器(gap-3),不報同檔無關的 gap-1"; PASS=$((PASS+1))
else
  echo "  FAIL  C.2.6 只報 inline action 的容器 (exit $EXIT)"
  echo "$STDERR_TEXT" | sed 's/^/    /'
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - C.2.6"
fi

# 該放:同檔其他跟 inline action 無關的 gap(2026-11-21 前「寫入內容任一行 className 的 gap-1」都算:
#   全樹重放 AgentPanel / DataTable / Tabs 三筆都是這種)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
function Composer() {
  return (
    <div className="flex flex-col">
      <div className="mb-2 flex flex-wrap gap-1">{attachments}</div>
      <ul className="list-disc list-inside flex flex-col gap-1"><li>錯誤</li></ul>
      <div className="flex items-center gap-2">
        <ItemInlineAction />
      </div>
    </div>
  )
}
'
expect_exit "C.2.7 同檔無關的 gap-1、inline action 容器 gap-2 → silent" 0 ""

# 該放:往外先碰到別的元件(ItemSuffix 自己負責排版)→ 不判
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
<div className="flex gap-4">
  <ItemSuffix>
    <ItemInlineAction />
  </ItemSuffix>
</div>
'
expect_exit "C.2.8 中間隔著 ItemSuffix → silent" 0 ""

# 該放:豁免(早就有的 @inline-action-gap-allow,升擋沿用)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
// @inline-action-gap-allow: 表格格子內與 cell padding 對齊,見 data-table.spec.md
<div className="flex gap-3"><ItemInlineAction /></div>
'
expect_exit "C.2.9 @inline-action-gap-allow → silent" 0 ""

# 註解記號在字串裡、違規在後面(BL-837):image/* 的 /* 不是註解開頭;真的註解裡寫的照樣不算
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
<input accept="image/*" />
<div className="flex gap-3"><ItemInlineAction /></div>
{/* 說明 */}
'
expect_exit "C.2.10 字串裡有註解記號、gap-3 在後面 → BLOCK" 2 "$C2"
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
<input accept="image/*" />
{/* <div className="flex gap-3"><ItemInlineAction /></div> */}
<div className="flex gap-2"><ItemInlineAction /></div>
'
expect_exit "C.2.11 字串裡有註解記號、gap-3 只寫在後面的註解裡 → silent" 0 ""

echo ""
echo "=== C.3 primitive wrapper padding (BLOCK) ==="

# 7. <div p-2><DateGrid /></div> → BLOCK
run_hook "/r/src/app/foo.tsx" '
function Foo() {
  return <div className="p-2"><DateGrid /></div>
}
'
expect_exit "C.3.1 p-2 wrapping DateGrid → BLOCK" 2 "primitive wrapper padding"

# 8. <DateGrid /> direct → silent
run_hook "/r/src/app/foo.tsx" '
function Foo() { return <DateGrid /> }
'
expect_exit "C.3.2 DateGrid direct → silent" 0 ""

# 9. file-level allowlist (first 5 lines) → silent
run_hook "/r/src/app/foo.tsx" '// @primitive-padding-allow: legacy migration

function Foo() {
  return <div className="p-2"><DateGrid /></div>
}
'
expect_exit "C.3.3 file allowlist → silent" 0 ""

# 9b. <div p-4><Calendar /></div> → silent:Calendar 根節點沒有內距、四周距離由容器給(calendar.spec.md「外殼」),
#     外層包 p-* 是照規格的寫法(R8-E27;名單還有 Calendar 時這一格會被擋)
run_hook "/r/src/app/foo.tsx" '
function Foo() {
  return <div className="p-4"><Calendar /></div>
}
'
expect_exit "C.3.4 p-4 wrapping Calendar → silent(container gives the spacing)" 0 ""

# 9c. 註解裡的反例 → silent;同檔註解之外真的包 → 照擋
run_hook "/r/src/app/foo.tsx" '
// 不要寫 <div className="p-2"><DateGrid /></div>
function Foo() { return <DateGrid /> }
'
expect_exit "C.3.5 註解裡的反例 → silent" 0 ""
run_hook "/r/src/app/foo.tsx" '
// 不要寫 <div className="p-2"><DateGrid /></div>
function Foo() { return <div className="p-2"><DateGrid /></div> }
'
expect_exit "C.3.6 註解之外真的包 → BLOCK" 2 "line 3"

echo ""
echo "=== C.4 row slot handcraft (BLOCK) ==="

# 10. components/ self-coded h-[1lh] shrink-0 flex items-center → BLOCK
run_hook "/r/packages/design-system/src/components/Bad/bad.tsx" '
function F() { return <span className="h-[1lh] shrink-0 flex items-center"><Icon/></span> }
'
expect_exit "C.4.1 row slot handcraft → BLOCK" 2 "row slot handcraft"

# 11. SSOT host item-anatomy → skip
run_hook "/r/packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx" '
const x = "h-[1lh] shrink-0 flex items-center"
'
expect_exit "C.4.2 item-anatomy SSOT skip → silent" 0 ""

# 12. Using ItemPrefix → silent
run_hook "/r/packages/design-system/src/components/Good/good.tsx" '
import { ItemPrefix } from "@/design-system/patterns/element-anatomy/item-anatomy"
function F() { return <ItemPrefix><Icon/></ItemPrefix> }
'
expect_exit "C.4.3 ItemPrefix consume → silent" 0 ""

# 13. allowlist → silent
run_hook "/r/packages/design-system/src/components/Edge/edge.tsx" '
// @row-slot-handcraft-allow: forced width
function F() { return <span className="h-[1lh] shrink-0 flex items-center"><Icon/></span> }
'
expect_exit "C.4.4 row slot allowlist → silent" 0 ""

# 14-16(BL-612):0.1.0-beta.168 起一行高格子收成 line-slot —— 手刻 `line-slot shrink-0` 也擋;
# 帶錨線的家族預設 `line-slot-[…] shrink-0` 與沒有 shrink-0 的撐寬格子不擋。
# 對照組:check_pattern_invariants.sh 拿掉 C4_LINE_SLOT 那一行偵測,C.4.5 必紅(只認舊寫法擋不到)。
run_hook "/r/packages/design-system/src/components/Bad/bad.tsx" '
function F() { return <span className="line-slot shrink-0"><Icon/></span> }
'
expect_exit "C.4.5 line-slot shrink-0 row slot handcraft → BLOCK" 2 "row slot handcraft"

run_hook "/r/packages/design-system/src/components/Good/good.tsx" '
function F() { return <span className="line-slot-[var(--table-first-line)] shrink-0"><Icon/></span> }
'
expect_exit "C.4.6 line-slot-[anchor] family preset → silent" 0 ""

run_hook "/r/packages/design-system/src/components/Good/good.tsx" '
function F() { return <span className="line-slot flex-1">{label}</span> }
'
expect_exit "C.4.7 line-slot without shrink-0 (stretching cell) → silent" 0 ""

echo ""
echo ""
echo "=== C.5 弱化 icon 的滑過與按住色階(inline-action.spec.md「Icon 色彩」)==="

# 負例:rest fg-muted 直接跳 foreground(跳兩階)→ BLOCK
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <button className="text-fg-muted hover:text-foreground" />
'
expect_exit "C.5.1 fg-muted → foreground 跳階 → BLOCK" 2 "hover 跳階"

# 正例:一階 fg-muted → fg-secondary → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <button className="text-fg-muted hover:text-fg-secondary" />
'
expect_exit "C.5.2 fg-muted → fg-secondary → silent" 0 ""

# 零誤判:rest 已是 fg-secondary 的整列/文字 hover → foreground 本身就是一階(chip.tsx / TreeItem row 錨例)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <div className="text-fg-secondary hover:text-foreground" />
'
expect_exit "C.5.3 secondary → foreground 合規一階 → silent" 0 ""

# 豁免
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
// @hover-ramp-allow: legacy third-party surface
const x = <button className="text-fg-muted hover:text-foreground" />
'
expect_exit "C.5.4 @hover-ramp-allow 豁免 → silent" 0 ""

# 取自 AppShell 的 LaneToggleChevron。滑過整個泳道鈕時，裡面的箭頭也只前進一階。
C5_PATH="/r/packages/design-system/src/components/AppShell/_board-view.tsx"
run_hook "$C5_PATH" '<ChevronRight className="text-fg-muted group-hover/lane-toggle:text-fg-secondary" />'
expect_exit "C.5.5 具名群組的正當滑過色 → silent" 0 ""
run_hook "$C5_PATH" '<ChevronRight className="text-fg-muted group-hover/lane-toggle:text-foreground" />'
expect_exit "C.5.6 具名群組滑過跳階 → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<ChevronRight className="peer-hover/control:text-foreground size-4 text-fg-muted" />'
expect_exit "C.5.7 同層具名控制項，文字順序相反 → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<button className="text-fg-muted hover:text-fg-secondary active:text-foreground" />'
expect_exit "C.5.8 滑過合規但按住跳階 → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<button className="text-fg-secondary disabled:text-fg-muted hover:text-foreground" />'
expect_exit "C.5.9 停用色不等於起始色 → silent" 0 ""
run_hook "$C5_PATH" '/* 舊版寫法 text-fg-muted hover:text-foreground */
const x = <Icon className={active ? "text-fg-muted" : "text-fg-secondary hover:text-foreground"} />'
expect_exit "C.5.10 註解和互斥的字串不跨組比對 → silent" 0 ""
run_hook "$C5_PATH" 'const x = <Icon className="text-fg-muted group-active/lane:!text-foreground" />'
expect_exit "C.5.11 具名群組強制按下色跳階 → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<Icon className="text-fg-muted group-hover/lane:text-fg-secondary active:text-fg-secondary" />'
expect_exit "C.5.12 滑過和按住各自合規 → silent" 0 ""
run_hook "$C5_PATH" '<Icon className="md:text-fg-muted md:hover:text-foreground" />'
expect_exit "C.5.13 同一斷點內跳階 → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<Icon className="text-fg-muted hover:text-foreground/100" />'
expect_exit "C.5.14 明寫不透明仍為 foreground → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<button className="[&_svg]:hover:text-foreground [&_svg]:text-fg-muted" />'
expect_exit "C.5.15 相同子元素且順序相反 → BLOCK" 2 "hover 跳階"
run_hook "$C5_PATH" '<button className="[&_svg]:text-fg-muted [&_span]:hover:text-foreground" />'
expect_exit "C.5.16 不同子元素不能配成一對 → silent" 0 ""
run_hook "$C5_PATH" '<button className="text-fg-muted md:group-hover/name:text-foreground" />'
expect_exit "C.5.17 通用起始色加上斷點後的具名滑過色 → BLOCK" 2 "hover 跳階"

echo ""
echo "=== C.6 選取色與狀態語意(P0 BLOCK)==="

# 負例:按壓專屬 -active 借到 hover 鏈(2026-07-05 D4 借 -active 裝反白的錨例形狀)→ BLOCK
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <div className="bg-neutral-selected hover:bg-neutral-selected-active" />
'
expect_exit "C.6.1 hover: 借用 -active → BLOCK" 2 "selected token 狀態語意"

# 負例:焦點鏈上底色(-focus 已退役,鍵盤焦點只畫框)→ BLOCK
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <li className="focus-visible:bg-neutral-selected-active" />
'
expect_exit "C.6.2 focus-visible: 借用 -active → BLOCK" 2 "selected token 狀態語意"

# 負例:虛擬游標反白(Radix data-highlighted)拿切換鈕專屬 -hover → BLOCK
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <div className="data-[highlighted]:bg-neutral-selected-hover" />
'
expect_exit "C.6.3 data-[highlighted]: 借用 -hover → BLOCK" 2 "selected token 狀態語意"

# 正例:按壓鏈用 -active = 誕生語意 → silent
# (0.1.0-beta.168 BL-654:選中底要有狀態帶它 —— 沒有 aria-pressed 的按鈕整顆塗選中色由「選取色當一般底」擋,所以 fixture 帶 aria-pressed)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <button aria-pressed={on} className="bg-neutral-selected active:bg-neutral-selected-active" />
'
expect_exit "C.6.4 active: 用 -active 合法 → silent" 0 ""

# 正例:切換鈕 pressed 上 hover 深一階 = -hover 唯一合法用途 → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const x = <button aria-pressed className="bg-neutral-selected hover:bg-neutral-selected-hover" />
'
expect_exit "C.6.5 hover:bg-neutral-selected-hover(切換鈕 pressed)合法 → silent" 0 ""

# 豁免
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
// @token-state-allow: 第三方虛擬游標無法分流
const x = <div className="hover:bg-neutral-selected-active" />
'
expect_exit "C.6.6 @token-state-allow 豁免 → silent" 0 ""

# 2026-11-27 r72:豁免要冒號 + 理由才算(以前檔內只要出現標記字串就放行,空理由、只在說明裡提到也過)
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
// @token-state-allow
const x = <div className="hover:bg-neutral-selected-active" />
'
expect_exit "C.6.6b 沒冒號沒理由的 @token-state-allow → 照擋" 2 ""
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
{/* @token-state-allow: */}
const x = <div className="hover:bg-neutral-selected-active" />
'
expect_exit "C.6.6c 空理由的 @token-state-allow: → 照擋" 2 ""

# 2026-09-26 bug 形狀:輸入是含反引號的 template literal,而 hook 的訊息 heredoc 裡也有反引號。
# 原本 heredoc 那行寫成兩個反斜線,反引號被當成指令替換 → 訊息在「例外」那行斷掉並印 syntax error。
# 兩面都要守:仍必須 BLOCK,且 stderr 要有完整的例外提示行(反引號原樣)、不得出現 shell 錯誤字樣。
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
const cls = `flex items-center hover:bg-neutral-selected-active ${extra}`
const x = <div className={cls} />
'
if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] \
  && printf '%s' "$STDERR_TEXT" | grep -qF 'selected token 狀態語意' \
  && printf '%s' "$STDERR_TEXT" | grep -qF '例外:行尾 `// @token-state-allow: <reason>`' \
  && ! printf '%s' "$STDERR_TEXT" | grep -qiE 'syntax error|command not found|unexpected EOF'; then
  echo "  PASS  C.6.7 反引號輸入 → BLOCK 且訊息完整(例外提示行原樣、無 shell 錯誤)"; PASS=$((PASS+1))
else
  echo "  FAIL  C.6.7 反引號輸入 → BLOCK 且訊息完整 (exit $EXIT)"
  echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - C.6.7 反引號輸入訊息完整"
fi

echo ""
echo "=== C.4 擴:class 不只寫在 className=\"…\"(0.1.0-beta.168 BL-654)==="
# 以前只抽 className="…";同一串 class 放在 const / cn( / 單引號 / 反引號 / cva( 裡就漏。現在抽遮掉註解後的每個字串字面
run_hook "/r/packages/design-system/src/components/Bad/bad.tsx" "
const slot = 'h-[1lh] shrink-0 flex items-center'
function F() { return <span className={slot}><Icon/></span> }
"
expect_exit "C.4.8 row slot class 放在 const(單引號)→ BLOCK" 2 "row slot handcraft"
run_hook "/r/packages/design-system/src/components/Bad/bad.tsx" '
function F() { return <span className={cn(`h-[1lh] shrink-0 flex items-center`, x)}><Icon/></span> }
'
expect_exit "C.4.9 row slot class 放在 cn( 反引號 → BLOCK" 2 "row slot handcraft"
run_hook "/r/packages/design-system/src/components/Bad/bad.tsx" '
// const slot = "h-[1lh] shrink-0 flex items-center"
function F() { return <span className="flex"><Icon/></span> }
'
expect_exit "C.4.10 註解掉的 class 字串 → silent" 0 ""

# BL-625 (a):變體前綴 / 重要記號 / 拆成 cn 多個參數寫的同一個列槽
c4_case() {
  run_hook "/r/packages/design-system/src/components/Bad/bad.tsx" "$2"
  expect_exit "$1" "$3" "$4"
}
c4_case "C.4.11 變體前綴 md:shrink-0 → BLOCK" '<span className="line-slot md:shrink-0"><Bell size={16} /></span>' 2 "row slot handcraft"
c4_case "C.4.12 重要記號 !line-slot shrink-0! → BLOCK" '<span className="!line-slot shrink-0!"><Bell size={16} /></span>' 2 "row slot handcraft"
c4_case "C.4.13 拆成 cn 兩個參數 → BLOCK" "<span className={cn('line-slot', compact && 'shrink-0')}><Bell size={16} /></span>" 2 "row slot handcraft"
c4_case "C.4.14 兩個不同元素各有一半 → silent" "<><span className={cn('line-slot', 'grow')}>Inbox</span><span className={cn('shrink-0', 'px-2')}>12</span></>" 0 ""

echo ""
echo "=== C.6 續:選取色當一般底(0.1.0-beta.168 BL-654;下游 workspace ENG-32 回報 ⑤1)==="
run_hook "/x/proj/apps/web/src/RuleCard.tsx" '
export function RuleCard() { return <div className="bg-neutral-selected rounded-md">Notify me when a task is assigned</div> }
'
expect_exit "C.6.8 卡片底塗 bg-neutral-selected(沒有狀態條件)→ BLOCK" 2 "選取色當一般底"
run_hook "/x/proj/apps/web/src/RuleCard.tsx" '
const v = cva("bg-neutral-selected rounded")
export const B = () => <div className={cn("rounded-md", "bg-neutral-selected")} />
'
expect_exit "C.6.9 cva / cn( 無條件字串 → BLOCK" 2 "選取色當一般底"
run_hook "/x/proj/apps/web/src/RuleCard.tsx" '
export const A = ({ on, sel }) => <>
  <div className="data-[selected=true]:bg-neutral-selected" />
  <div className={cn("rounded-md", on && "bg-neutral-selected")} />
  <div aria-selected={on} className="bg-neutral-selected" />
  <div className={on ? "bg-neutral-selected" : "bg-surface"} />
  <div className={`row ${sel ? "bg-neutral-selected" : ""}`} />
  {/* <div className="bg-neutral-selected" /> */}
</>
const meta = { bg: ["bg-neutral-hover", "bg-neutral-selected"] }
const v = cva("rounded", { variants: { selected: { true: "bg-neutral-selected" } } })
'
expect_exit "C.6.10 狀態修飾 / 條件式 / aria-selected / 模板插值 / 註解 / token 清單 / cva variants → silent" 0 ""
run_hook "/x/proj/apps/web/src/RuleCard.tsx" '
export function RuleCard() { return <div className="bg-neutral-selected rounded-md">x</div> } // @token-state-allow: 示意選中色票
'
expect_exit "C.6.11 @token-state-allow: 理由 → silent" 0 ""
run_hook "/x/proj/apps/web/src/RuleCard.tsx" '
const v = cva("flex", { variants: { selected: { true: ["bg-neutral-selected", "text-foreground"], false: "" } } })
export const A = ({ on, toggle }) => <>
  <button className="rounded bg-neutral-selected" onClick={() => toggle()} aria-pressed="true" />
  <div className={cn("rounded", on && ["text-foreground", "bg-neutral-selected"])} />
</>
'
expect_exit "C.6.14 variants / 條件式的陣列值、狀態屬性寫在箭頭函式後面 → silent" 0 ""
run_hook "/x/proj/apps/web/src/RuleCard.tsx" '
export const A = () => <div className={cn(["rounded", "bg-neutral-selected"])} onClick={() => open()}><i aria-pressed="true" /></div>
'
expect_exit "C.6.15 沒有條件的陣列、狀態屬性在子元素上 → 照擋" 2 "選取色當一般底"
# C.6 兩條規則共用豁免邊界。行尾只管當行,獨立註解只管緊接的下一行。
C6_PATH=/x/proj/apps/web/src/RuleCard.tsx
C6_BAD='const a = <div className="hover:bg-neutral-selected-active" />'
C6_BG='const b = <div className="bg-neutral-selected" />'
C6_ALLOW='// @token-state-allow: 示意選中色票'
run_hook "$C6_PATH" "$C6_BAD $C6_ALLOW
$C6_BG"
expect_exit "C.6.11a 行尾不能放過下一行的一般底" 2 "2: bg-neutral-selected"
run_hook "$C6_PATH" "$C6_ALLOW
$C6_BG
$C6_BAD"
expect_exit "C.6.11b 前一行只豁免第一筆,後面的修飾鏈照擋" 2 "selected token 狀態語意"
run_hook "$C6_PATH" "$C6_ALLOW
$C6_BG"
expect_exit "C.6.11c 獨立理由可豁免緊接的一般底" 0 ""
run_hook "$C6_PATH" "$C6_BAD $C6_ALLOW"
expect_exit "C.6.11d 行尾理由可豁免該行修飾鏈" 0 ""
run_hook "$C6_PATH" "const doc = \"$C6_ALLOW\"
$C6_BG"
expect_exit "C.6.11e 字串不是豁免註解" 2 "2: bg-neutral-selected"
run_hook "$C6_PATH" "$C6_ALLOW

$C6_BAD"
expect_exit "C.6.11f 與違例隔行的理由已失效" 2 "selected token 狀態語意"
run_hook "$C6_PATH" 'const c = cn("bg-neutral-selected", // @token-state-allow: 示意選中色票
  "bg-neutral-selected")'
expect_exit "C.6.11g 豁免不能遮掉 cn 的後續參數" 2 "2: bg-neutral-selected"
run_raw "$(jq -n --arg p "$C6_PATH" --arg a "$C6_ALLOW" --arg b "$C6_BAD" \
  '{tool_name:"MultiEdit",tool_input:{file_path:$p,edits:[{new_string:$a},{new_string:$b}]}}')"
expect_exit "C.6.11h 不同編輯片段之間不傳遞豁免" 2 "selected token 狀態語意"
run_raw "$(jq -n --arg p "$C6_PATH" --arg c "$C6_BG $C6_ALLOW
$C6_BG" '{tool_name:"Write",tool_input:{file_path:$p, content:$c,new_string:$c,edits:[{new_string:$c}]}}')"
expect_exit "C.6.11i 重播只報未豁免行" 2 "2: bg-neutral-selected"
if [ "$(printf '%s\n' "$STDERR_TEXT" | grep -E '^[0-9]+: bg-neutral-selected')" != '2: bg-neutral-selected' ]; then
  echo "  FAIL  C.6.11i 重播重複報告或錯誤行號"; FAIL=$((FAIL+1)); FAILED_TESTS="$FAILED_TESTS\n  - C.6.11i 重播行號"
fi
run_hook "$C6_PATH" "/* 範例
$C6_ALLOW
*/ $C6_BAD"
expect_exit "C.6.11j 區塊註解內提到豁免不能授權" 2 "selected token 狀態語意"
run_hook "$C6_PATH" "// @token-state-allow:　"$'\n'"$C6_BG"
expect_exit "C.6.11k 全形空格不是理由" 2 "2: bg-neutral-selected"
run_hook "$C6_PATH" "/* 套件 */ $C6_BG $C6_ALLOW"
expect_exit "C.6.11l 行首另有註解不影響真正的行尾理由" 0 ""
run_hook "$C6_PATH" "const example = \"$C6_ALLOW\"; $C6_BG $C6_ALLOW"
expect_exit "C.6.11m 字串內的範例不干擾行尾的真正理由" 0 ""
# eng32h 修正輪:產品 CI 重播的 payload 把同一份整檔放在 content、new_string、edits 三欄(fork/consumer/governance-check.mjs),
# 行號要照檔案算 —— 5 行的檔只能報第 3 行,不能報 8 / 13(接起來之後的位置,在檔尾之後;修正前實報 3 8 13)
C6_CI_FILE='import { cn } from "@qijenchen/design-system"

export const RuleCard = () => <div className="bg-neutral-selected rounded-md">Notify me</div>

export default RuleCard'
run_raw "$(jq -n --arg c "$C6_CI_FILE" '{hook_event_name:"PreToolUse", tool_name:"Write", tool_input:{file_path:"/x/proj/apps/web/src/RuleCard.tsx", content:$c, new_string:$c, edits:[{old_string:"", new_string:$c}]}}')"
expect_exit "C.6.12 CI 重播形狀(三欄同一份)→ BLOCK" 2 "選取色當一般底"
C6_LINES=$(printf '%s\n' "$STDERR_TEXT" | grep -oE '^[0-9]+: bg-neutral-selected' | cut -d: -f1 | tr '\n' ' ')
if [ "$C6_LINES" = "3 " ]; then
  echo "  PASS  C.6.12b 行號只報第 3 行(實際報:$C6_LINES)"; PASS=$((PASS+1))
else
  echo "  FAIL  C.6.12b 行號要只報第 3 行,實際報:${C6_LINES:-<無>}"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - C.6.12b C.6 行號對檔案"
fi

echo ""
echo "=== C.8 Empty 上下手寫(2026-12-08,BL-357)==="

C8="Empty 上下手寫 BLOCKER"
P="/r/src/app/orders.tsx"

# 該擋:2026-12-08 前 DS 自己的範例與下游常見的幾種手寫
run_hook "$P" '<div className="py-12"><Empty description="還沒有訂單" /></div>'
expect_exit "C.8.1 無框包層 py-12 包 Empty → BLOCK" 2 "$C8"

run_hook "$P" '<Empty className="my-8" description="還沒有訂單" />'
expect_exit "C.8.2 Empty 自己 my-8 → BLOCK" 2 "$C8"

run_hook "$P" '<div className="flex h-full items-center justify-center"><Empty description="還沒有訂單" /></div>'
expect_exit "C.8.3 橫列 flex items-center 手寫置中 → BLOCK" 2 "$C8"

run_hook "$P" '<div className="relative border border-border rounded-md h-80 flex items-center justify-center">
  <Empty description="正在切換" />
</div>'
expect_exit "C.8.4 有框但在框上手寫置中 → BLOCK" 2 "$C8"

run_hook "$P" '<section className="py-6">{rows.length === 0 && <Empty description="還沒有訂單" />}</section>'
expect_exit "C.8.5 條件式裡的 Empty、外層 py-6 → BLOCK" 2 "$C8"

run_hook "$P" '<DataTable columns={c} data={d} emptyState={<Empty className={cn("md:py-6", x)} description="還沒有訂單" />} />'
expect_exit "C.8.6 屬性裡的 Empty、cn(…) 帶前綴的 md:py-6 → BLOCK" 2 "$C8"

run_hook "$P" '<CardContent className="flex h-64 items-center"><Empty description="還沒有訂單" /></CardContent>'
expect_exit "C.8.7 大寫元件上手寫置中 → BLOCK" 2 "$C8"

run_hook "$P" '{/* @empty-placement-ok: */}
<Empty className="p-8" description="x" />'
expect_exit "C.8.8 豁免沒寫理由 → BLOCK" 2 "$C8"

run_hook "$P" '<Empty className="min-h-[320px] justify-center" description="還沒有訂單" />'
expect_exit "C.8.9 Empty 自己 min-h + justify-center → BLOCK" 2 "$C8"

# 該放
run_hook "$P" '<Empty placement="page" className="px-[var(--layout-space-loose)]" titleAs="h1" title="找不到這個頁面" description="x" action={a} />'
expect_exit "C.8.10 placement=page + 左右 px → silent" 0

run_hook "$P" '<div className="flex h-80 flex-col rounded-md border border-border"><Empty placement="framed" description="x" /></div>'
expect_exit "C.8.11 有框直欄 + placement=framed → silent" 0

run_hook "$P" '<div className="border border-border rounded-md p-8 max-w-md"><Empty description="x" /></div>'
expect_exit "C.8.12 框自己的內距 p-8 → silent" 0

run_hook "$P" '<ScrollArea fillX fillY className="w-full h-full">
  {/* @empty-placement-ok: 舞台四邊同值 p-8 */}
  <Empty placement="framed" className="p-8" description="x" />
</ScrollArea>'
expect_exit "C.8.13 上一行豁免 + 理由、ScrollArea 的 h-full 不算 → silent" 0

run_hook "$P" '<TabsContent value="a" className="mt-0"><Empty className="gap-x-4 min-h-0 mt-0" description="x" /></TabsContent>'
expect_exit "C.8.14 值 0 與 gap-x 不算 → silent" 0

run_hook "$P" '<div className="py-12"><h2>訂單</h2><Empty description="x" /></div>'
expect_exit "C.8.15 Empty 不是第一個子元素 → silent" 0

run_hook "/r/src/app/orders.test.tsx" '<div className="py-12"><Empty description="x" /></div>'
expect_exit "C.8.16 測試檔不判 → silent" 0

run_hook "$P" '<div className="flex justify-center"><EmptyState className="py-4" /><Empty description="x" /></div>'
expect_exit "C.8.17 別的元件名、橫列 justify-center(水平)→ silent" 0

run_hook "$P" '// ❌ <div className="py-12"><Empty description="x" /></div>
/* <Empty className="my-8" /> */
<Empty placement="page" description="x" />'
expect_exit "C.8.18 註解裡的寫法不算 → silent" 0

run_hook "$P" '<input accept="image/*" />
<div className="py-12"><Empty description="還沒有訂單" /></div>
{/* 說明 */}'
expect_exit "C.8.51 字串裡有註解記號、手寫 py-12 在後面 → BLOCK" 2 "$C8"
run_hook "$P" '<input accept="image/*" />
{/* <div className="py-12"><Empty description="x" /></div> */}
<Empty placement="page" description="x" />'
expect_exit "C.8.52 字串裡有註解記號、py-12 只寫在後面的註解裡 → silent" 0

# 2026-12-09 規格核對建議 S1 甲(沒傳 placement)與 S3(inline style)
# 該擋
run_hook "$P" '<section className="space-y-4"><Empty description="還沒有訂單" /></section>'
expect_exit "C.8.19 沒有框的 section 第一個子元素、沒傳 placement → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<div>
  {orders.length === 0 && <Empty description="還沒有訂單" />}
</div>'
expect_exit "C.8.20 條件式裡的 Empty、外層無框 div、沒傳 placement → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<Empty placement="page" style={{ paddingTop: 64 }} description="還沒有訂單" />'
expect_exit "C.8.21 Empty 自己 style paddingTop → BLOCK" 2 "style paddingTop: 64"

run_hook "$P" '<div style={{ padding: "48px 0" }}><Empty placement="page" description="還沒有訂單" /></div>'
expect_exit "C.8.22 無框包層 style padding 上下 48 → BLOCK" 2 "style padding: \"48px 0\""

run_hook "$P" '<Empty placement="framed" style={{ marginBlock: gap }} description="x" />'
expect_exit "C.8.23 style 值是變數(證明不了是 0)→ BLOCK" 2 "style marginBlock: gap"

# 該放
run_hook "$P" '<section className="space-y-4"><Empty placement="page" description="還沒有訂單" /></section>'
expect_exit "C.8.24 無框 section 裡傳了 placement → silent" 0

run_hook "$P" '<div className="h-full"><Empty {...emptyProps} /></div>'
expect_exit "C.8.25 {...props} 展開(看不到)→ 當作有傳 → silent" 0

run_hook "$P" '<Empty placement="page" style={{ paddingInline: 24, margin: "0 auto", paddingTop: 0 }} description="x" />'
expect_exit "C.8.26 style 只有左右、上下 0 → silent" 0

run_hook "$P" '<TabsContent value="members"><Empty description="x" /></TabsContent>'
expect_exit "C.8.27 大寫元件裡沒傳 placement(看不到外層)→ silent" 0

run_hook "$P" '<div className="rounded-md border border-border" style={{ padding: 32 }}><Empty description="x" /></div>'
expect_exit "C.8.28 有框那一層的 style 內距是框自己的、有框不判 placement → silent" 0

run_hook "$P" '<div>
  {/* @empty-placement-ok: 範例只示範圖示尺寸,不是擺位情境 */}
  <Empty description="x" />
</div>'
expect_exit "C.8.29 Empty 上一行豁免 + 理由 → silent" 0

run_hook "$P" '<div data-layout-body="fill" className="flex min-h-full flex-col px-[var(--layout-space-loose)]">
  {section === "notifications" ? <Empty title="還沒有追蹤任何專案" /> : <Settings />}
</div>'
expect_exit "C.8.30 DS 撐滿層(data-layout-body)裡只放 Empty、不傳 placement → silent" 0

# 2026-12-09 規格核對複驗建議 S6–S9(修前:31 / 32 / 34 / 35 放行、36 擋、38 訊息只寫 className、39 / 40 擋 → 都紅)
# S6:條件裡的比較運算子 / 箭頭函式不是 JSX 標籤
run_hook "$P" '<div>
  {orders.length < 1 && <Empty description="還沒有訂單" />}
</div>'
expect_exit "C.8.31 條件裡有 < 的 {cond && <Empty/>}、無框 div、沒傳 placement → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<div className="flex h-full flex-col justify-center">
  {orders.filter((o) => o.open).length === 0 && <Empty placement="framed" description="x" />}
</div>'
expect_exit "C.8.32 條件裡有 => 與 ===、包層直欄 justify-center → BLOCK" 2 "只包著 Empty 的 <div> 寫了上下 / 置中:justify-center"

run_hook "$P" '<div>
  {orders.length > 0 ? <OrderList orders={orders} /> : <Empty description="x" />}
</div>'
expect_exit "C.8.33 Empty 在 else 分支(前面有 JSX 標籤)→ 不是第一個子元素 → silent" 0

# S7:Empty 屬性值裡的巢狀 JSX 不算 Empty 自己那一層
run_hook "$P" '<div>
  <Empty description="x" action={<Button {...resetProps}>重設</Button>} />
</div>'
expect_exit "C.8.34 action 裡 Button 的 {...展開} 不算 Empty 傳了 placement → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<section>
  <Empty description="x" action={<Tooltip placement="top"><Button>重設</Button></Tooltip>} />
</section>'
expect_exit "C.8.35 action 裡 Tooltip 的 placement 不算 Empty 的 → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<Empty placement="page" description="x" action={<Button className="mt-2" style={{ marginTop: 8 }}>重設</Button>} icon={<CircularProgress style={{ margin: 4 }} />} />'
expect_exit "C.8.36 action / icon 裡元件的 className / style 不算 Empty 自己的 → silent" 0

run_hook "$P" '<Empty placement="page" className="mt-4" description="x" action={<Button>重設</Button>} />'
expect_exit "C.8.37 遮掉巢狀 JSX 後 Empty 自己的 className 照判(訊息只寫 className)→ BLOCK" 2 "自己的 className 寫了上下 / 置中:mt-4"

# S8:Empty 自己寫 style 時訊息帶 style
run_hook "$P" '<Empty placement="page" style={{ paddingTop: 64 }} description="x" />'
expect_exit "C.8.38 Empty 自己 style → 訊息「className / style 寫了上下 / 置中」→ BLOCK" 2 "自己的 className / style 寫了上下 / 置中:style paddingTop: 64"

# S9:出貨給產品的稽核參考檔「正解」照抄進沒有框的頁面區段 → 不會被 C.8 擋(正解要帶 placement)
DOCS="$SCRIPT_DIR/../../skills/product-ui-audit/references"
MISUSE_FIX=$(awk '/^### .*自寫 flex\+icon\+title\+desc/{s=1} s&&/^\*\*正解\*\*/{f=1;next} f&&/^```tsx/{c=1;next} c&&/^```/{exit} c{print}' "$DOCS/common-misuses.md" 2>/dev/null)
AUDIT_FIX=$(perl -0777 -ne 'print $1 if /### Check 2\.1:.*?\*\*Fix\*\*:\s*`([^`]*<Empty[^`]*)`/s' "$DOCS/audit-checks.md" 2>/dev/null)
for pair in "C.8.39|common-misuses.md「自寫 flex+icon+title+desc」正解|MISUSE_FIX" "C.8.40|audit-checks.md Check 2.1 Fix|AUDIT_FIX"; do
  id=${pair%%|*}; rest=${pair#*|}; label=${rest%|*}; var=${rest##*|}
  snippet=${!var}
  if printf '%s' "$snippet" | grep -q '<Empty'; then
    run_hook "$P" "<section>
$snippet
</section>"
    expect_exit "$id $label 照抄進無框 section → silent" 0
  else
    echo "  FAIL  $id 取不到 $label 的程式碼(儀器失效,不讀成通過)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $id 取不到 $label"
  fi
done

# S10:屬性值 {…} 裡巢狀 JSX 文字的引號照字面(不當字串開頭);placement / 展開只看最外層
run_hook "$P" '<div>
  <Empty action={<Button>Don'"'"'t show again</Button>} placement="page" description="x" />
</div>'
expect_exit "C.8.41 巢狀 JSX 文字有單引號、placement 寫在它後面 → 照算有傳 → silent" 0

run_hook "$P" '<div>
  <Empty action={<Button>換成 27" 螢幕</Button>} placement="page" description="x" />
</div>'
expect_exit "C.8.42 巢狀 JSX 文字有落單的雙引號、placement 寫在後面 → silent" 0

run_hook "$P" '<div>
  <Empty action={<Button>按 ` 鍵重設</Button>} placement="page" description="x" />
</div>'
expect_exit "C.8.43 巢狀 JSX 文字有反引號、placement 寫在後面 → silent" 0

run_hook "$P" '<div>
  <Empty
    action={
      canReset ? <Button>重設</Button> : null // don'"'"'t show to viewers
    }
    placement="page"
    description="x"
  />
</div>'
expect_exit "C.8.44 屬性值裡行尾註解有單引號、placement 寫在後面 → silent" 0

run_hook "$P" '<div>
  <Empty placement="page" description={<>You haven'"'"'t added any orders</>} />
  <p className="mt-2">x</p>
</div>'
expect_exit "C.8.45 巢狀 JSX 文字有單引號 → 後面元素的 mt-2 不算 Empty 自己的 → silent" 0

run_hook "$P" '<div>
  <Empty action={<Button>Don'"'"'t show again</Button>} description="x" />
</div>'
expect_exit "C.8.46 巢狀 JSX 文字有單引號、真的沒傳 placement → 照擋 → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<div>
  <Empty description="x" action={renderAction({ ...opts })} />
</div>'
expect_exit "C.8.47 非 JSX 屬性值裡的物件展開不算 Empty 自己的 {...props} → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<div>
  <Empty description="x" style={{ ...base }} />
</div>'
expect_exit "C.8.48 style 物件裡的展開不算 Empty 自己的 {...props} → BLOCK" 2 "沒傳 placement"

run_hook "$P" '<div>
  <Empty action={<Button disabled={items<limit}>重設</Button>} placement="page" description="x" />
</div>'
expect_exit "C.8.49 屬性值裡 a<b(前面是值)是比較、不是 JSX → placement 照算 → silent" 0

run_hook "$P" 'const Orders = () => (
  <div>
    <Empty placement="page" description={<>You haven'"'"'t added any orders</>} />
  </div>
);
const Customers = () => (
  <section>
    <Empty description="y" />
  </section>
);'
expect_exit "C.8.50 前一個 Empty 的巢狀 JSX 文字有單引號 → 後面另一個沒傳 placement 的 Empty 照判 → BLOCK" 2 "沒傳 placement"

echo ""
echo "=== Output contract ==="

# C.1 + C.2 同時踩(2026-11-21 起都擋)→ 一次 exit 2、stdout 空、兩段訊息都在 stderr
run_hook "/r/packages/design-system/src/components/Foo/foo.tsx" '
<div className="w-[640px] gap-3">
  <ItemInlineAction />
  <SurfaceBody>content</SurfaceBody>
</div>
'
if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] \
  && echo "$STDERR_TEXT" | grep -qF "$C1" \
  && echo "$STDERR_TEXT" | grep -qF "$C2"; then
  echo "  PASS  O.1 C.1+C.2 → one exit 2, both messages on stderr"
  PASS=$((PASS+1))
else
  echo "  FAIL  O.1 C.1+C.2 block aggregation contract (exit $EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - O.1 block aggregation"
fi

run_raw '{"tool_name":"Edit","tool_input":{"file_path":"apps/a/x.tsx","edits":[{"new_string":42}]}}'
expect_exit "O.2a 損壞的編輯欄位不能被當成沒有改寫" 70 "GOVERNANCE_INTEGRITY:"
run_raw $'{}\n{}'
expect_exit "O.2b 只接受單一事件" 70 "GOVERNANCE_INTEGRITY:"
run_hook "$C6_PATH" "// $C6_BAD"
expect_exit "C.6 註解內解說錯誤用法不等於使用" 0 ""
run_raw "$(jq -n --arg p "$C6_PATH" --arg c 'const x = 0' --arg b "$C6_BG" \
  '{tool_name:"Edit",tool_input:{file_path:$p,content:$c,new_string:$b}}')"
expect_exit "C.6 內容不同不能只檢第一個欄位" 2 "bg-neutral-selected"
run_raw '{'
expect_exit "O.2 malformed input → stderr-only integrity failure" 70 "GOVERNANCE_INTEGRITY:"

echo ""
echo "═══ Results: $PASS PASS, $FAIL FAIL ═══"
[ "$FAIL" -gt 0 ] && { printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; }
exit 0
