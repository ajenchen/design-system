#!/bin/bash
# Tests for check_story_invariants.sh(Cluster A merge dispatcher,2026-05-10)
#
# Hook 規則:Pre/PostToolUse + Edit|Write|MultiEdit + *.stories.tsx
# 內部 10 rules:
#   R1 anatomy(PreToolUse;raw hand-craft item/table/loading/overlay/dismiss → exit 2)
#   R2 slot_split(PreToolUse;WithStartIcon+WithEndIcon / 展示頁重放對照表 → exit 2)
#   R3 category(PreToolUse;trait-based — spec/frontmatter cases由 companion focused test cover)
#   R4 title_canonical(PreToolUse;story name 不是中文人話 → block,BL-760)
#   R5 name_jargon(PostToolUse;reads disk;story 那一層 name 的 L<n> / canonical / 中英夾雜 → 這次寫進去的行擋,BL-760 hook3b)
#   R6 description_jargon(2026-12-20 BL-760 hook3b 拿掉:判式不準,改由 Deep Audit Dim 12 判讀)
#   R7 story_baseline_reference(PreToolUse;wrap Sidebar/ChromeHeader/DataTable 無 baseline marker → 擋,BL-760 hook3b)
#   R8 story_archetype_registry(PreToolUse;讀 canonical references/story-baseline-registry.json;
#      block-severity antiPattern → P0 record_worst 2,2026-06-02 升 P0)
#   R9 handcraft_overlay_header(PreToolUse;手刻浮層/header chrome → exit 2)
#   R10 link_canonical(PreToolUse;link hover drift → block,BL-760)
#
# Test 重點:silent skip / 各 rule fire / allowlist marker escape。
# R3 spec/frontmatter 與 trusted after-image stale-disk 回歸在 test_check_story_category.sh。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_story_invariants.sh"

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

run_hook() {
  local event="$1"; local tool="$2"; local file_path="$3"; local content="$4"
  local payload
  CURRENT_EVENT="$event"
  if [ "$tool" = "Edit" ]; then
    payload=$(printf '%s' "$content" | jq -Rs \
      --arg ev "$event" --arg tn "$tool" --arg fp "$file_path" \
      '{hook_event_name:$ev, tool_name:$tn, tool_input:{file_path:$fp, new_string:.}}')
  else
    payload=$(printf '%s' "$content" | jq -Rs \
      --arg ev "$event" --arg tn "$tool" --arg fp "$file_path" \
      '{hook_event_name:$ev, tool_name:$tn, tool_input:{file_path:$fp, content:.}}')
  fi
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$TMP_DIR" GOVERNANCE_PROVIDER=codex \
    GOVERNANCE_READ_ONLY=1 bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

run_raw() {
  local payload="$1"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$TMP_DIR" GOVERNANCE_PROVIDER=codex \
    GOVERNANCE_READ_ONLY=1 bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

run_raw_trusted() {
  local payload="$1"
  CURRENT_EVENT="PreToolUse"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" \
    | GOVERNANCE_PROJECT_DIR="$TMP_DIR" GOVERNANCE_PROVIDER=codex \
      GOVERNANCE_READ_ONLY=1 GOVERNANCE_WRITE_STATE_TRUST=runner-v1 \
      bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

run_raw_bounded() {
  local payload="$1"
  local input_file="$TMP_DIR/bounded-hook-input.json"
  CURRENT_EVENT="PreToolUse"
  printf '%s' "$payload" > "$input_file"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  python3 - "$HOOK" "$input_file" "$STDOUT" "$STDERR" "$TMP_DIR" <<'PY'
import os
import signal
import subprocess
import sys

hook, input_path, stdout_path, stderr_path, project_dir = sys.argv[1:]
environment = {
    **os.environ,
    "GOVERNANCE_PROJECT_DIR": project_dir,
    "GOVERNANCE_PROVIDER": "codex",
    "GOVERNANCE_READ_ONLY": "1",
}
with (
    open(input_path, "rb") as stdin,
    open(stdout_path, "wb") as stdout,
    open(stderr_path, "wb") as stderr,
):
    child = subprocess.Popen(
        ["bash", hook],
        stdin=stdin,
        stdout=stdout,
        stderr=stderr,
        env=environment,
        start_new_session=True,
    )
    try:
        exit_code = child.wait(timeout=20)
    except subprocess.TimeoutExpired:
        os.killpg(child.pid, signal.SIGKILL)
        child.wait()
        exit_code = 124
sys.exit(exit_code)
PY
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR" "$input_file"
}

is_exact_context() {
  local event="$1" needle="$2" compact
  compact=$(printf '%s' "$STDOUT_TEXT" | jq -c . 2>/dev/null) || return 1
  [ "$STDOUT_TEXT" = "$compact" ] || return 1
  printf '%s' "$STDOUT_TEXT" | jq -se --arg event "$event" --arg needle "$needle" '
    length == 1
    and (.[0] | type == "object" and (keys | sort) == ["governanceContext"])
    and (.[0].governanceContext |
      type == "object"
      and (keys | sort) == ["hookEventName", "message"]
      and .hookEventName == $event
      and (.message | type == "string" and length > 0 and contains($needle)))
  ' >/dev/null
}

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent, exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] \
    && grep -qF "$needle" <<< "$STDERR_TEXT" \
    && ! grep -qF "GOVERNANCE_INTEGRITY:" <<< "$STDERR_TEXT" \
    && ! grep -qiF "broken pipe" <<< "$STDERR_TEXT"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected BLOCK exit=2 + '$needle', got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_warn() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] \
    && is_exact_context "${CURRENT_EVENT:-PreToolUse}" "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exact governance context '$needle', exit=$EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_integrity() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "70" ] && [ -z "$STDOUT_TEXT" ] \
    && grep -qF "GOVERNANCE_INTEGRITY:" <<< "$STDERR_TEXT" \
    && grep -qF "$needle" <<< "$STDERR_TEXT"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected stderr-only integrity failure containing '$needle', exit=$EXIT)"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_story_invariants tests ==="

# 1. Non-stories file → skip
run_hook "PreToolUse" "Edit" "/foo/button.tsx" "<table>"
expect_pass_silent "1. non-stories.tsx → skip"

# 2. Wrong tool → skip
run_hook "PreToolUse" "Read" "/foo/button.stories.tsx" "<table>"
expect_pass_silent "2. tool=Read → skip"

# 3. R2 slot_split: WithStartIcon + WithEndIcon both → BLOCK exit 2
STORIES_BTN="/foo/my-project/packages/design-system/src/components/Button/button.stories.tsx"
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
export const Default = { args: {} };
export const WithStartIcon = { args: { startIcon: <Icon /> } };
export const WithEndIcon = { args: { endIcon: <Icon /> } };
'
expect_block "3. R2 WithStartIcon + WithEndIcon → BLOCK" "WithStartIcon + WithEndIcon"

# 4. R2 slot_split: allow marker → silent
run_hook "PreToolUse" "Write" "$STORIES_BTN" '// @story-split-rationale: legacy showcase
export const Default = { args: {} };
export const WithStartIcon = { args: { startIcon: <Icon /> } };
export const WithEndIcon = { args: { endIcon: <Icon /> } };
'
expect_pass_silent "4. R2 with @story-split-rationale marker → silent"

# 5a. R1 A.5: 展示層 story 用原生 <button> → BLOCK exit 2(2026-09-08)
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
export const Demo = { render: () => <button type="button" id="x" className="rounded-md border px-3 py-2">按我</button> };
'
expect_block "5a. R1 A.5 raw <button> in story → BLOCK" "A.5 raw form control"

# 5b. R1 A.5: asChild 觸發殼 / sr-only 測試輔助 → 放行
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
export const Demo = { render: () => (
  <DropdownMenuTrigger asChild>
    <button type="button" aria-label="帳號">A</button>
  </DropdownMenuTrigger>
) };
export const Aid = { render: () => <button type="button" className="sr-only">之前</button> };
'
expect_pass_silent "5b. R1 A.5 asChild wrapper + sr-only aid → silent"

# 5. R1 anatomy: raw <table> outside DataTable → BLOCK exit 2
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
export const Default = () => (
  <div>
    <table>
      <tr><td>x</td></tr>
    </table>
  </div>
);
'
expect_block "5. R1 raw <table> outside DataTable → BLOCK" "raw <table>"

# 6. R1 anatomy: allowlist @anatomy-exempt: → silent
run_hook "PreToolUse" "Write" "$STORIES_BTN" '// @anatomy-exempt: legacy demo with raw table
export const Default = () => (
  <div>
    <table>
      <tr><td>x</td></tr>
    </table>
  </div>
);
'
expect_pass_silent "6. R1 @anatomy-exempt marker → silent"

# 7. Clean story (no violations) → silent
STORIES_CLEAN="/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" '
export const ShareReport = { args: {} };
export const Disabled = { args: { disabled: true } };
'
expect_pass_silent "7. clean story (ShareReport + Disabled, no anti-patterns) → silent"

# 8. R5 name_jargon (PostToolUse, reads disk): 這次寫進去的 L<n> layer name → 擋(2026-12-20 BL-760 hook3b 由只出聲升級)
STORIES_DISK="$TMP_DIR/datatable.stories.tsx"
cat > "$STORIES_DISK" <<'EOF'
export const Default = {
  name: 'L1 基本展示',
};
EOF
run_hook "PostToolUse" "Edit" "$STORIES_DISK" "  name: 'L1 基本展示',"
expect_block "8. R5 PostToolUse 這次寫進去的 L<n> layer name → 擋" "L<n>"

# 9. R4 title_canonical: prop-leak syntax in name → 擋(2026-12-20 BL-760 由只提醒升級)
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export const Default = {
  name: 'Default (size=md)',
};
"
expect_block "9. R4 prop-leak syntax in name → block" "R4 title_canonical"

# 9b-9g(BL-760):判準改準 —— 只看 story 物件那一層的 name;純英文真的判得出來;豁免逐行
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export const Pressed: Story = {
  name: 'Pressed',
  render: () => null,
};
"
expect_block "9b. R4 純英文 story name(舊白名單裡的 Pressed)→ block,指名那一行" 'L3 "Pressed"  [pure English]'
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
const DEMO_USER = { name: 'Alan Chen' }
export const Default: Story = {
  name: '帳號入口',
  args: { user: { name: 'Alan Chen' }, files: [{ name: 'q1-report.pdf' }] },
};
"
expect_pass_silent "9c. R4 示範資料的人名 / 檔名(巢狀物件與非 export 物件)→ silent(舊判準誤判 25 支)"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export default { title: 'X', excludeStories: ['demoUser'] };
export const demoUser = { name: 'Alice Chen' };
"
expect_pass_silent "9c2. R4 excludeStories(陣列)列出的匯出不是 story → silent"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export default { title: 'X', excludeStories: /^demo/ };
export const demoUser = { name: 'Alice Chen' };
export const Other = { name: 'Alice Chen' };
"
expect_block "9c3. R4 excludeStories(正規式)沒列到的照擋" 'L4 "Alice Chen"'
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export const Default: Story = {
  // @story-name-canonical-allow: 對外 API 名稱就是英文,讀者以這個字搜尋
  name: 'onValueChange',
};
"
expect_pass_silent "9d. R4 上一行帶豁免(冒號後有理由)→ silent"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export const Default: Story = {
  name: 'Overview', // @story-name-canonical-allow:
};
"
expect_block "9e. R4 豁免沒寫理由 → 照擋" "R4 title_canonical"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "// @story-name-canonical-allow: 整檔舊豁免
export const A: Story = { name: '預設' };

export const B: Story = {
  name: 'Overview',
};
"
expect_block "9f. R4 檔首整檔豁免不再放行別行 → block" 'L5 "Overview"'
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "
export const Default: Story = {
  name: 'FAQ 常見問題',
  parameters: { docs: { description: { story: 'name: \"English\"' } } },
};
"
expect_pass_silent "9g. R4 中文名含專有名詞 / 字串裡的 name: 字樣 → silent"

# 10. R7 baseline reference: wrap <Sidebar> without baseline marker → stderr warn
# Use a path NOT in skip list (Sidebar/, DataTable/, etc are skipped self-family)
STORIES_APP="/foo/my-project/packages/design-system/src/components/AppShell/app-shell.stories.tsx"
run_hook "PreToolUse" "Write" "$STORIES_APP" '
export const Default = () => (
  <Sidebar>
    <SidebarHeader><WorkspaceBrand /></SidebarHeader>
  </Sidebar>
);
'
expect_block "10. R7 wrap <Sidebar> no @story-baseline → 擋(BL-760 hook3b)" "R7 story_baseline_reference"

# 11. R8 archetype registry P0(2026-06-02 升 P0;DS+consumer 零違規確認後升級):
#     wrap <Sidebar> + simplified <SidebarHeader><span> mock(registry block-severity antiPattern)→ BLOCK
#     有 @story-baseline marker(R7 missing-marker 不 fire)→ exit 2 純由 R8 record_worst 2 造成
mkdir -p "$TMP_DIR/.claude/references"
printf '%s\n' '{"components":{}}' > "$TMP_DIR/.claude/references/story-baseline-registry.json"
STORIES_R8="/foo/my-project/packages/design-system/src/components/AppShell/app-shell-r8.stories.tsx"
run_hook "PreToolUse" "Write" "$STORIES_R8" '
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const Default = () => (
  <Sidebar>
    <SidebarHeader><span>Acme</span></SidebarHeader>
  </Sidebar>
);
'
expect_block "11. R8 canonical registry blocks even when .claude view is poisoned" "R8 story_archetype_registry"

# 12. R8 MULTI-LINE Sidebar drift(2026-06-03 回歸防護;修前 grep -E line-oriented + \s 當字面 's' → 多行靜默漏 = 假 P0):
#     <SidebarHeader> 與 <span> 分行(真實 JSX 縮排格式)→ 修後(hook tr 換行→空格 + regex [[:space:]])應 BLOCK
run_hook "PreToolUse" "Write" "$STORIES_R8" '
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const Default = () => (
  <Sidebar>
    <SidebarHeader>
      <span>Acme</span>
    </SidebarHeader>
  </Sidebar>
);
'
expect_block "12. R8 多行 <SidebarHeader> 換行 <span> → P0 BLOCK(回歸防護)" "R8 story_archetype_registry"

# 13. R8 MULTI-LINE ChromeHeader drift:<ChromeHeader> 與 <span flex-1> 分行 → 修後應 BLOCK
#     (修前 [\s\S]*? 在 BSD grep -E 是字元類非「任意字元」+ line-oriented → 雙重漏)
STORIES_CH="/foo/my-project/packages/design-system/src/components/AppShell/app-shell-ch.stories.tsx"
run_hook "PreToolUse" "Write" "$STORIES_CH" '
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const Default = () => (
  <ChromeHeader>
    <SidebarTrigger />
    <span className="flex-1 text-body-lg">儀表板</span>
  </ChromeHeader>
);
'
expect_block "13. R8 多行 <ChromeHeader> 換行 <span flex-1> → P0 BLOCK" "R8 story_archetype_registry"

# 14. R8 false-positive 防護:正確多行 ChromeHeader(h1 緊鄰、無 flex-1 span)+ 另一 story 遠處(距 >160 字)
#     有無關 flex-1 span → .{0,160} 長度界擋住跨 story 誤匹配(greedy .* boolean 等同 lazy,故必設界)→ NO block
run_hook "PreToolUse" "Write" "$STORIES_CH" '
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const Correct = () => (
  <ChromeHeader>
    <SidebarTrigger />
    <h1 className="text-body-lg font-medium">儀表板</h1>
  </ChromeHeader>
);
export const Unrelated = () => (
  <div className="grid grid-cols-3 gap-4 rounded-lg border border-border bg-surface p-6 mt-4">
    <div className="text-body-sm text-muted">統計面板區塊內容說明文字</div>
    <span className="flex-1">無關的彈性間距元素</span>
  </div>
);
'
expect_pass_silent "14. R8 正確多行 ChromeHeader + 遠處無關 flex-1(>160 字)→ 不誤判"

# 14b–14e. BL-760 rule2(2026-12-20):R8 原本 severity warn 的兩條(Sidebar 帳號觸發鏈手刻、DataTable 工具列篩選 / 排序鈕沒包
#     DataTableFilterPanel / DataTableSortManager)升 block —— 兩面:手刻 → 擋;照 production archetype → 不出聲
run_hook "PreToolUse" "Write" "$STORIES_R8" '
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const AccountFooter = () => (
  <Sidebar>
    <SidebarFooter>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button"><Avatar name="林小美" /></button>
        </DropdownMenuTrigger>
      </DropdownMenu>
    </SidebarFooter>
  </Sidebar>
);
'
expect_block "14b. R8 Sidebar 帳號入口手刻(DropdownMenuTrigger 直包 <button> 再包 <Avatar>)→ BLOCK(原本只出聲)" "regex: <DropdownMenuTrigger"
run_hook "PreToolUse" "Write" "$STORIES_R8" '
// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const AccountFooter = () => (
  <Sidebar>
    <SidebarFooter>
      <DropdownMenu>
        <SidebarMenuButton asChild>
          <DropdownMenuTrigger asChild>
            <button type="button"><ItemAvatar alt="林小美" /><span data-sidebar="menu-label">林小美</span></button>
          </DropdownMenuTrigger>
        </SidebarMenuButton>
      </DropdownMenu>
    </SidebarFooter>
  </Sidebar>
);
'
expect_pass_silent "14c. R8 帳號選單的觸發器將 DOM id 交給按鈕 → 不出聲"
run_hook "PreToolUse" "Write" "$STORIES_R8" '
// @story-baseline: @qijenchen/design-system/components/DataTable/data-table.stories.tsx#Default
export const IssueTable = () => (
  <div>
    <Button size="sm" startIcon={Filter}>篩選</Button>
    <DataTable columns={columns} data={issues} />
  </div>
);
'
expect_block "14d. R8 DataTable 工具列篩選鈕沒包 DataTableFilterPanel → BLOCK(原本只出聲)" "regex: startIcon="
run_hook "PreToolUse" "Write" "$STORIES_R8" '
// @story-baseline: @qijenchen/design-system/components/DataTable/data-table.stories.tsx#Default
export const IssueTable = () => (
  <div>
    <Popover>
      <PopoverTrigger asChild><Button size="sm" startIcon={Filter}>篩選</Button></PopoverTrigger>
      <PopoverContent><DataTableFilterPanel table={table} /></PopoverContent>
    </Popover>
    <DataTable columns={columns} data={issues} />
  </div>
);
'
expect_pass_silent "14e. R8 對照組:篩選鈕包 Popover、內含 DataTableFilterPanel → 不出聲"

# 15. R8 disk @story-baseline-allow 豁免(2026-06-03 回歸防護,fragment-vs-file bug class,對抗稽核抓到):
#     檔頭有 @story-baseline-allow 的 disk 檔 + Edit 只送無 marker 片段(含 antiPattern)→ R8 不擋
#     (補查整檔 disk head;修前只查片段 → 編輯有 marker 的 story 任一非 marker 行就被 R8 誤擋)。
#     斷言 EXIT=0(R8 未 record_worst 2);R7 anti-pattern stderr 警告與否不影響此斷言。
DISK_STORY_R8="$TMP_DIR/r8-disk-allow.stories.tsx"
printf '%s\n' "// @story-baseline-allow: legacy migration RFC-123" "export const X = () => (<Sidebar><SidebarHeader><span>A</span></SidebarHeader></Sidebar>)" > "$DISK_STORY_R8"
run_hook "PreToolUse" "Edit" "$DISK_STORY_R8" '  <SidebarHeader><span>Acme</span></SidebarHeader>'
if [ "$EXIT" = "0" ]; then
  echo "  PASS  15. R8 disk @story-baseline-allow + Edit 無 marker 片段 → R8 不擋(回歸防護)"; PASS=$((PASS+1))
else
  echo "  FAIL  15. R8 disk marker exempt (expected exit 0, got exit=$EXIT)"
  echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 15. R8 disk marker"
fi

# 16. R9 hand-craft overlay/chrome header(2026-06-04 codify per upload-manager 面板 drift):
#     story 內手刻 <div px-[var(--layout-space-loose)] ... border-b border-divider> → P0 BLOCK
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-handcraft.stories.tsx" '
export const Panel = () => (
  <div className="max-w-md rounded-lg border bg-surface shadow-[var(--elevation-200)]">
    <div className="flex items-center justify-between px-[var(--layout-space-loose)] py-2 border-b border-divider">
      <span className="text-body font-medium">正在上傳 3 個項目</span>
    </div>
  </div>
);
'
expect_block "16. R9 手刻 <div px-loose border-b border-divider> overlay header → P0 BLOCK" "R9 hand-craft overlay"

# 17. R9 false-positive 防護:正確消費 SurfaceHeader + PopoverTitle → 不擋(silent)
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-correct.stories.tsx" '
export const Panel = () => (
  <div className="max-w-md flex flex-col rounded-lg border-border bg-surface-raised shadow-[var(--elevation-200)]">
    <SurfaceHeader className="justify-between">
      <div className="flex-1 min-w-0"><PopoverTitle>正在上傳 3 個項目</PopoverTitle></div>
    </SurfaceHeader>
  </div>
);
'
expect_pass_silent "17. R9 正確消費 SurfaceHeader+PopoverTitle → 不誤判"

# 18. R9 false-positive 防護:doc-table row 用 px-4(非 loose token)+ border-b → 不擋
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-doctable.stories.tsx" '
export const Tbl = () => (<div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">表頭列</div>);
'
expect_pass_silent "18. R9 doc-table px-4 + border-b(非 loose token)→ 不誤判"

# 19. R9 escape:檔頭 @story-baseline-allow → 不擋
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-allow.stories.tsx" '// @story-baseline-allow: legacy panel demo
export const P = () => (<div className="px-[var(--layout-space-loose)] py-2 border-b border-divider" />);
'
expect_pass_silent "19. R9 @story-baseline-allow 豁免 → 不擋"

# 20. R9 FN-001 回歸(2026-06-04 adversarial workflow):多行 className flatten 後多空格 → 仍 BLOCK
#     (修前單空格 regex 漏;改 border-b[[:space:]]+border-divider)
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-multispace.stories.tsx" 'export const P = () => (
  <div
    className="flex justify-between px-[var(--layout-space-loose)] py-2
      border-b
      border-divider"
  >正在上傳</div>
);
'
expect_block "20. R9 多行/多空格 className 手刻 header → BLOCK(FN-001 修)" "R9 hand-craft overlay"

# 21. R9 FP-001 防護:border-b border-divider 在 data-* 屬性(非 className)→ 不擋
#     (修前 [^>]* 跨屬性誤判;改 [^\">]* 限同 className 字串)
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-crossattr.stories.tsx" '
export const P = () => (<div className="px-[var(--layout-space-loose)]" data-x="border-b border-divider">x</div>);
'
expect_pass_silent "21. R9 border-divider 在 data-* 屬性 → 不誤判(FP-001 修)"

# 22. R9 FP-002 防護:純註解行含 pattern → 不擋(drop comment-only line 後 flatten)
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-comment.stories.tsx" '// 範例(禁): <div className="px-[var(--layout-space-loose)] border-b border-divider">
export const P = () => (<SurfaceHeader>x</SurfaceHeader>);
'
expect_pass_silent "22. R9 純註解行含 pattern → 不誤判(FP-002 修)"

# 23. R9 skip-list 補 isOverlay 家(FileViewer)→ 不擋(R9-SKIP-001)
run_hook "PreToolUse" "Write" "/foo/my-project/packages/design-system/src/components/FileViewer/fv.stories.tsx" '
export const P = () => (<div className="px-[var(--layout-space-loose)] border-b border-divider">x</div>);
'
expect_pass_silent "23. R9 skip FileViewer(isOverlay 家)→ 不檢查"

# 23a–23c. R9 頁面內有框區塊標頭(header-canonical.spec.md「何時不用」;user 2026-11-26 E6:消費者用 typography + token +
#   item anatomy 自組)。判法 = lib/tsx-governance-analysis.mjs page-block-header-mask。兩面:頁面區塊不擋、浮層內照擋。
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-page-block.stories.tsx" '
export const NotificationSettings = () => (
  <div className="rounded-md border border-border bg-surface">
    <div className="flex items-center justify-between px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] border-b border-divider">
      <h2 className="text-h6">通知設定</h2>
    </div>
    <div className="p-[var(--layout-space-loose)]">有人在留言中提及你時寄信通知</div>
  </div>
);
'
expect_pass_silent "23a. R9 頁面內有框區塊標頭(rounded-md + border、不在浮層裡)→ 不擋"

run_hook "PreToolUse" "Write" "$TMP_DIR/r9-block-in-dialog.stories.tsx" '
export const InDialog = () => (
  <Dialog open>
    <DialogContent>
      <div className="rounded-md border border-border bg-surface">
        <div className="flex items-center px-[var(--layout-space-loose)] py-2 border-b border-divider">
          <span className="text-body font-medium">付款方式</span>
        </div>
      </div>
    </DialogContent>
  </Dialog>
);
'
expect_block "23b. R9 同一個有框區塊放進 DialogContent(浮層內)→ 照擋" "R9 hand-craft overlay"

run_hook "PreToolUse" "Write" "$TMP_DIR/r9-block-not-first.stories.tsx" '
export const Rows = () => (
  <div className="rounded-md border border-border bg-surface">
    <p className="text-body">本週部署紀錄</p>
    <div className="px-[var(--layout-space-loose)] py-2 border-b border-divider">v2.4.1 已上線</div>
  </div>
);
'
expect_block "23c. R9 簽名元素不是區塊第一個子元素(不是區塊標頭)→ 照擋" "R9 hand-craft overlay"

# 23d. 區塊寫成同檔另一個元件、再放進浮層(間接引用)→ 照擋(同檔看得到;跨檔是已知限制)
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-block-indirect.stories.tsx" '
const BillingBlock = () => (
  <div className="rounded-md border border-border bg-surface">
    <div className="flex items-center px-[var(--layout-space-loose)] py-2 border-b border-divider">
      <span className="text-body font-medium">帳單資訊</span>
    </div>
    <p className="text-body">下次扣款日 12/01</p>
  </div>
);
export const InPopover = () => (
  <Popover open>
    <PopoverContent><BillingBlock /></PopoverContent>
  </Popover>
);
'
expect_block "23d. R9 有框區塊寫成同檔元件再放進 PopoverContent → 照擋" "R9 hand-craft overlay"

# 23e–23i. 頁首下面的直排內容區、重複的列都不是標頭(2026-12-22 考題實測的誤擋);單列工具列、浮層內、前面沒有頁首的照擋
run_hook "PreToolUse" "Write" "$TMP_DIR/r9-below-chrome.stories.tsx" '
// @story-baseline: packages/design-system/src/patterns/header-canonical/header-canonical.stories.tsx#SingleRow
export const CasePane = () => (
  <div className="flex h-full flex-col">
    <ChromeHeader className="bg-surface"><h1 className="flex-1 text-body-lg font-medium">客服案件</h1></ChromeHeader>
    <div className="flex shrink-0 flex-col gap-[var(--layout-space-tight)] border-b border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
      <Input startIcon={Search} placeholder="搜尋客戶、主旨或編號" aria-label="搜尋案件" />
      <SegmentedControl aria-label="處理狀態" options={STATUS} />
    </div>
    {opened ? <Empty title="找不到這個案件" /> : (
      <>
        <ScrollArea aria-label="案件內容" className="min-h-0 flex-1">
          <div className="flex flex-col gap-[var(--layout-space-loose)] border-b border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-loose)]">
            <p className="text-body-lg font-medium">發票抬頭要改</p>
          </div>
        </ScrollArea>
      </>
    )}
  </div>
);
'
expect_pass_silent "23e. R9 頁首下面的搜尋篩選區、會捲動的摘要(直排)→ 不擋"

run_hook "PreToolUse" "Write" "$TMP_DIR/r9-rows.stories.tsx" '
export const Loading = () => (
  <div role="status" aria-label="案件清單載入中">
    {Array.from({ length: 10 }, (_, i) => (
      <div key={i} className="flex flex-col gap-2 border-b border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]"><Skeleton className="h-4 w-24" /></div>
    ))}
  </div>
);
'
expect_pass_silent "23f. R9 重複的列(.map / Array.from)→ 不擋"

run_hook "PreToolUse" "Write" "$TMP_DIR/r9-single-row-toolbar.stories.tsx" '
// @story-baseline: packages/design-system/src/patterns/header-canonical/header-canonical.stories.tsx#SingleRow
export const CasePane = () => (
  <div className="flex h-full flex-col">
    <ChromeHeader><h1 className="text-body-lg font-medium">客服案件</h1></ChromeHeader>
    <div className="flex items-center justify-between border-b border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]"><h2 className="text-body font-medium">待處理</h2><Button size="sm">新增案件</Button></div>
  </div>
);
'
expect_block "23g. R9 頁首下面手刻的單列標題列 → 照擋" "R9 hand-craft overlay"

run_hook "PreToolUse" "Write" "$TMP_DIR/r9-column-in-overlay.stories.tsx" '
// @story-baseline: packages/design-system/src/patterns/header-canonical/header-canonical.stories.tsx#SingleRow
export const InPopover = () => (
  <PopoverContent>
    <ChromeHeader>上傳</ChromeHeader>
    <div className="flex flex-col border-b border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]"><span className="text-body font-medium">上傳檔案</span><span>3 個檔案</span></div>
  </PopoverContent>
);
'
expect_block "23h. R9 同一段直排放進浮層 → 照擋" "R9 hand-craft overlay"

run_hook "PreToolUse" "Write" "$TMP_DIR/r9-column-no-chrome.stories.tsx" '
export const UploadPanel = () => (
  <aside>
    <div className="flex flex-col border-b border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]"><span className="text-body font-medium">上傳檔案</span><span>3 個檔案</span></div>
  </aside>
);
'
expect_block "23i. R9 直排但前面沒有頁首(它自己就是標頭)→ 照擋" "R9 hand-craft overlay"

# 24. R10 link_canonical: text-primary hover:underline → 擋(2026-12-20 BL-760 由只提醒升級)
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.principles.stories.tsx" '
<span className="text-primary hover:underline font-medium cursor-pointer">查看詳情</span>
'
expect_block "24. R10 text-primary hover:underline → block,指名那一行" "L2: <span className=\"text-primary hover:underline"

# 25. R10 canonical(hover:text-primary-hover 換色)→ silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.principles.stories.tsx" '
<span className="text-primary hover:text-primary-hover font-medium cursor-pointer">查看詳情</span>
'
expect_pass_silent "25. R10 canonical hover:text-primary-hover → silent"

# 26. R10 escape marker @link-style-allow(緊接在上一行)→ silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.principles.stories.tsx" '// @link-style-allow: legacy doc-nav underline
<span className="text-primary hover:underline">查看詳情</span>
'
expect_pass_silent "26. R10 @link-style-allow 豁免 → silent"

# 26b-26d(BL-760):豁免逐行;註解裡的字不算
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.principles.stories.tsx" '// @link-style-allow: legacy doc-nav underline
<span className="text-primary hover:text-primary-hover">首頁</span>
<span className="text-primary hover:underline">查看詳情</span>
'
expect_block "26b. R10 豁免寫在別行(不是該行或上一行)→ 照擋" "L3:"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.principles.stories.tsx" '
<span className="text-primary hover:underline">查看詳情</span> {/* @link-style-allow: 外部文件站的連結樣式示意 */}
'
expect_pass_silent "26c. R10 同一行 JSX 註解豁免 → silent"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.principles.stories.tsx" '
// 舊寫法 text-primary hover:underline 已全部改成換色
{/* 不要寫 text-primary hover:underline */}
'
expect_pass_silent "26d. R10 註解裡提到舊寫法 → silent"

# 27. R10 broadened: class-separated(cursor-pointer 隔開)text-primary … hover:underline → warn
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.anatomy.stories.tsx" '
<button className="text-caption text-primary cursor-pointer hover:underline">重設</button>
'
expect_block "27. R10 class-separated text-primary…hover:underline → block" "R10 link_canonical"

# 28. R10 不誤判描述 label「text-primary · hover:underline」(· 非 class-char,如 LinkInput anatomy 註解)→ silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.anatomy.stories.tsx" '
<span className="text-fg-muted font-mono">text-primary · hover:underline · 點擊開啟連結</span>
'
expect_pass_silent "28. R10 描述 label(· 分隔)→ 不誤判"

# 28b. R11 component_in_render:元件定義在 render() 裡(接 props 的形狀)→ P0 BLOCK
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx" '
export const A = {
  render: () => {
    const [n, setN] = React.useState(0)
    const Section = ({ title }: { title: string }) => (
      <div>{title}</div>
    )
    return <Section title="x" />
  },
}
'
expect_block "28b. R11 元件寫在 render() 裡 → P0 block" "R11 component_in_render"

# 28c. R11 搬到 module 層 → silent(同一份內容,只差位置)
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx" '
const Section = ({ title }: { title: string }) => (
  <div>{title}</div>
)

export const A = {
  render: () => {
    const [n, setN] = React.useState(0)
    return <Section title="x" />
  },
}
'
expect_pass_silent "28c. R11 搬到 module 層 → silent"

# 28d. R11 不誤判零 props 的形狀(外層 render 無 state、只渲染一次;Rating / DateGrid / Dialog 共 7 處)
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx" '
export const A = {
  render: () => {
    const Interactive = () => {
      const [v, setV] = React.useState(0)
      return <div onClick={() => setV(v + 1)}>{v}</div>
    }
    return <Interactive />
  },
}
'
expect_pass_silent "28d. R11 零 props 形狀 → 不誤判"

# 28e. R11 豁免 marker → silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx" '// @component-in-render-allow: 示範重掛行為本身
export const A = {
  render: () => {
    const Section = ({ title }: { title: string }) => (
      <div>{title}</div>
    )
    return <Section title="x" />
  },
}
'
expect_pass_silent "28e. R11 @component-in-render-allow 豁免 → silent"

# 28f. R11 只管 *.stories.tsx,元件原始碼不在範圍(那裡的同寫法由 review 判斷)
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.tsx" '
export const A = () => {
  const [n, setN] = React.useState(0)
    const Section = ({ title }: { title: string }) => (
      <div>{title}</div>
    )
  return <Section title="x" />
}
'
expect_pass_silent "28f. R11 非 stories 檔 → 不檢查"

# 28g. R12 secondary_variant_pair:單獨的 secondary 觸發鈕 → P0 BLOCK
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Toast/toast.stories.tsx" '
<Button variant="secondary" onClick={fire}>複製檔案</Button>
'
expect_block "28g. R12 單獨的 secondary → P0 block" "R12 secondary_variant_pair"

# 28h. R12 改成 tertiary(= cva 預設)→ silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Toast/toast.stories.tsx" '
<Button variant="tertiary" onClick={fire}>複製檔案</Button>
'
expect_pass_silent "28h. R12 tertiary → silent"

# 28i. R12 真的正負並存(寫出負面選項)→ silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx" '// @secondary-pair: 放棄變更(danger)
<Button variant="secondary">儲存草稿</Button>
<Button variant="secondary" danger>放棄變更</Button>
'
expect_pass_silent "28i. R12 @secondary-pair 豁免 → silent"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Foo/foo.stories.tsx" '
<Button variant="secondary" title="寫 @secondary-pair: 理由 就放行">儲存草稿</Button>
'
expect_block "28i2. R12 標記寫在字串裡(BL-289)→ P0 block" "R12 secondary_variant_pair"

# 28j. R12 Button 自家 stories 是 variant 展示場 → 不檢查
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Button/button.stories.tsx" '
<Button variant="secondary">儲存草稿</Button>
'
expect_pass_silent "28j. R12 Button 自家展示場 → 不檢查"

# 28k–28n(2026-11-27 r72):同一個元素帶 danger 的 secondary 是 button.spec.md「danger prop — 語意意圖」明文允許的組合 → 不算;照元素判
# 28k. 單行 variant="secondary" danger → silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.principles.stories.tsx" '
<Button variant="secondary" danger startIcon={Trash2}>永久刪除專案</Button>
'
expect_pass_silent "28k. R12 secondary + danger(單行)→ silent"
# 28l. 跨行的開始標籤,danger 在下一行(中間還有含 > 的箭頭函式)→ silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/FileViewer/file-viewer.principles.stories.tsx" '
<Button
  variant="secondary"
  onClick={() => setOpen(n => n > 0)}
  danger
  startIcon={Trash2}
>
  刪除檔案
</Button>
'
expect_pass_silent "28l. R12 secondary + danger(跨行元素)→ silent"
# 28m. 對照:danger 在旁邊另一個元素(不是同一個)→ 照擋
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Toast/toast.stories.tsx" '
<Button variant="secondary" onClick={fire}>複製檔案</Button>
<Button variant="text" danger>刪除</Button>
'
expect_block "28m. R12 danger 在別的元素 → P0 block" "R12 secondary_variant_pair"
# 28m2–28m4(BL-311):button.spec.md「danger prop」用法範例 —— 儲存草稿緊鄰放棄變更 = 正負並存
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.stories.tsx" '
<Button variant="secondary">儲存草稿</Button>
{/* 負面選項 */}
<Button variant="secondary" danger>放棄變更</Button>
'
expect_pass_silent "28m2. R12 緊鄰 secondary danger → silent"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.stories.tsx" '
<Button variant="secondary" danger>放棄變更</Button>
<Button variant="secondary" startIcon={Save} />
'
expect_pass_silent "28m3. R12 負面選項在前 → silent"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.stories.tsx" '
<div><Button variant="secondary">儲存草稿</Button></div>
<p>說明</p>
<Button variant="secondary" danger>放棄變更</Button>
'
expect_block "28m4. R12 不緊鄰(隔著別的元素)→ P0 block" "R12 secondary_variant_pair"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.stories.tsx" '
variant="secondary">存檔</Button>
<p>說明</p>
<Card><Button variant="secondary" danger>放棄變更</Button></Card>
'
expect_block "28m5. R12 片段從標籤中間開始、danger 隔很遠 → P0 block" "R12 secondary_variant_pair"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.stories.tsx" '
<Tag variant="secondary" danger>逾期</Tag><Button variant="secondary">儲存草稿</Button>
'
expect_block "28m6. R12 旁邊帶 danger 的不是 Button → P0 block" "R12 secondary_variant_pair"
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Dialog/dialog.stories.tsx" '
<Button variant="secondary">儲存草稿</Button>
<Button variant="secondary" danger>放棄變更</Button>
<Button variant="secondary">匯出</Button>
'
expect_block "28m7. R12 一顆負面鈕只配一顆,第三顆照判 → P0 block" "R12 secondary_variant_pair"
# 28n. 對照:danger={false} 不算 danger → 照擋
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Toast/toast.stories.tsx" '
<Button variant="secondary" danger={false}>複製檔案</Button>
'
expect_block "28n. R12 danger={false} → P0 block" "R12 secondary_variant_pair"
# 28o. 對照(規格核對 E1):danger 只出現在字串值裡(aria-label)/ 別的屬性的運算式裡 → 不是 danger 屬性 → 照擋
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Toast/toast.stories.tsx" '
<Button variant="secondary" aria-label="danger zone 設定" onClick={() => warn(danger)}>設定</Button>
'
expect_block "28o. R12 danger 只在字串 / 運算式裡 → P0 block" "R12 secondary_variant_pair"
# 28p. danger={isRisky}(動態)仍是 danger 屬性 → silent
run_hook "PreToolUse" "Edit" "/foo/my-project/packages/design-system/src/components/Toast/toast.stories.tsx" '
<Button variant="secondary" danger={isRisky}>移除成員</Button>
'
expect_pass_silent "28p. R12 danger={變數} → silent"

# 28q–28t(2026-12-11 BL-318 R2):Button 自家 stories 的逐字複本(composition-fidelity identity 比對)跟著豁免;
# 其餘複本照判(兩面對照:同一段內容只換檔頭)。
R12_REPLICA_BODY='
<Button size="sm" iconOnly variant="secondary" startIcon={Download} aria-label="下載" />
'
run_hook "PreToolUse" "Write" "/foo/my-project/apps/template/src/CompositionFidelityReplica.stories.tsx" "// @composition-fidelity-mode: pixel
// @story-baseline: @qijenchen/design-system/components/Button/button.stories.tsx#IconOnly
$R12_REPLICA_BODY"
expect_pass_silent "28q. R12 Button stories 的 pixel 複本 → silent"

run_hook "PreToolUse" "Write" "/foo/my-project/apps/template/src/CompositionFidelityReplica.stories.tsx" "// @composition-fidelity-mode: shell-only
// @story-baseline: @qijenchen/design-system/components/Button/button.stories.tsx#IconOnly
$R12_REPLICA_BODY"
expect_block "28r. R12 shell-only(內容刻意不同)→ 照判 P0 block" "R12 secondary_variant_pair"

run_hook "PreToolUse" "Write" "/foo/my-project/apps/template/src/CompositionFidelityReplica.stories.tsx" "// @composition-fidelity-mode: pixel
// @story-baseline: @qijenchen/design-system/components/Toast/toast.stories.tsx#Default
$R12_REPLICA_BODY"
expect_block "28s. R12 baseline 指向別的元件 → 照判 P0 block" "R12 secondary_variant_pair"

R12_FILLER=$(printf '<p>第 %s 段說明</p>\n' 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16)
run_hook "PreToolUse" "Write" "/foo/my-project/apps/template/src/CompositionFidelityReplica.stories.tsx" "$R12_FILLER
$R12_REPLICA_BODY
// @composition-fidelity-mode: pixel
// @story-baseline: @qijenchen/design-system/components/Button/button.stories.tsx#IconOnly"
expect_block "28t. R12 標記不在檔頭(寫在檔尾)→ 照判 P0 block" "R12 secondary_variant_pair"

# 28u–28x(2026-12-11 BL-318 R1):R5 只管讀者看得到的 story 名稱;test-only story 不在側欄、不進 Autodocs。
# 判定 = scripts/lib/reader-visible-story.mjs(發版同意算可見內容的同一份)。
R5_DISK="$TMP_DIR/r5-mixed.stories.tsx"
cat > "$R5_DISK" <<'R5A'
const meta = { title: 'Fixtures/R5' }
export default meta
export const Probe = {
  name: '量測用(canonical)',
  tags: ['test-only'],
}
R5A
run_hook "PostToolUse" "Edit" "$R5_DISK" "(any update marker)"
expect_pass_silent "28u. R5 test-only story 的名稱 → silent"

cat > "$R5_DISK" <<'R5B'
const meta = { title: 'Fixtures/R5' }
export default meta
export const Probe = {
  name: '量測用(canonical)',
  tags: ['test-only'],
}
export const Visible = {
  name: '基本(canonical)',
}
R5B
run_hook "PostToolUse" "Write" "$R5_DISK" "$(cat "$R5_DISK")"
expect_block "28v. R5 同檔讀者看得到的 story 照擋" "8:"
if grep -qF '4:' <<< "$STDERR_TEXT"; then
  echo "  FAIL  28v'. 警告不該列 test-only 那一行(第 4 行)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 28v'"
else
  echo "  PASS  28v'. 警告只列讀者看得到的那一行"; PASS=$((PASS+1))
fi

cat > "$R5_DISK" <<'R5C'
const meta = { title: 'Fixtures/R5', tags: ['test-only'] }
export default meta
export const Probe = { name: 'L2 量測' }
R5C
run_hook "PostToolUse" "Edit" "$R5_DISK" "(any update marker)"
expect_pass_silent "28w. R5 meta 整檔 test-only → silent"

cat > "$R5_DISK" <<'R5D'
const meta = { title: 'Fixtures/R5' }
export default meta
// 只在註解提到 test-only,沒有任何 story 標它
export const Visible = { name: 'L2 基本' }
R5D
run_hook "PostToolUse" "Edit" "$R5_DISK" "export const Visible = { name: 'L2 基本' }"
expect_block "28x. R5 檔裡只有 test-only 字樣、沒標 story → 照判" "L<n>"

# 29.(2026-12-20 BL-760 hook3b 改寫)R6 拿掉之後,description 裡的 TS 型別不再出聲;同檔這次寫進去的 R5 違規照擋,
#     擋下訊息只有 R5 一份(原本這格驗 R5 + R6 兩則提醒併成一個 context)。
STORIES_MULTI="$TMP_DIR/multi-warning.stories.tsx"
cat > "$STORIES_MULTI" <<'EOF'
export const Default = {
  name: 'L2 API canonical',
  parameters: {
    docs: {
      description: {
        story: `回傳 Record<string, string>`,
      },
    },
  },
};
EOF
run_hook "PostToolUse" "Edit" "$STORIES_MULTI" "  name: 'L2 API canonical',"
if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] && grep -qF "R5 name_jargon" <<< "$STDERR_TEXT" \
  && ! grep -qE '(^|[^A-Za-z0-9])R6 ' <<< "$STDERR_TEXT"; then # 認規則名(後面有空格),不認暫存路徑裡剛好有的 R6
  echo "  PASS  29. R5 擋、R6 已拿掉不出聲"
  PASS=$((PASS+1))
else
  echo "  FAIL  29. R5 擋、R6 已拿掉不出聲 (exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 29. R5 block / R6 retired"
fi

run_raw '{'
if [ "$EXIT" = "70" ] && [ -z "$STDOUT_TEXT" ] \
  && grep -qF "GOVERNANCE_INTEGRITY:" <<< "$STDERR_TEXT" \
  && grep -qF "invalid input envelope" <<< "$STDERR_TEXT"; then
  echo "  PASS  30. malformed input → stderr-only integrity failure"
  PASS=$((PASS+1))
else
  echo "  FAIL  30. malformed input output contract"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 30. malformed input"
fi

# 31-33. Large-payload regressions: every payload exceeds 256 KiB and places the
# decisive allow/policy token before a large trailing body. These caught producer
# SIGPIPE under `set -o pipefail` when `grep -q` stopped reading early.
LARGE_FILLER=$(awk 'BEGIN {
  for (i = 0; i < 5000; i++) {
    printf "safe_%08d_abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", i
  }
}')
if [ "${#LARGE_FILLER}" -le 262144 ]; then
  echo "FATAL: large story regression fixture must exceed 256 KiB"
  exit 1
fi

LARGE_ALLOW_CONTENT="// @story-split-rationale: intentional split for migration
export const WithStartIcon = { args: { startIcon: true } };
export const WithEndIcon = { args: { endIcon: true } };
// ${LARGE_FILLER}"
run_hook "PreToolUse" "Write" "$STORIES_BTN" "$LARGE_ALLOW_CONTENT"
expect_pass_silent "31. >256KiB early allow marker → exact silent allow"

LARGE_CLEAN_CONTENT="export const Disabled = { args: { disabled: true } };
// ${LARGE_FILLER}"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "$LARGE_CLEAN_CONTENT"
expect_pass_silent "32. >256KiB clean payload → exact silent allow"

LARGE_FINDING_CONTENT="export const Variants = { args: {} };
// ${LARGE_FILLER}"
run_hook "PreToolUse" "Write" "$STORIES_CLEAN" "$LARGE_FINDING_CONTENT"
expect_block "33. >256KiB early policy finding → exact block, no integrity failure" "設計規格 ColorMatrix"

# 34. Provider-neutral normalized envelopes may carry compatibility aliases for
# the same mutation. The hook must select the tool's authoritative field once,
# rather than multiplying one finding through content/new_string/edits.
ALIAS_FINDING='<table><tr><td>x</td></tr></table>'
ALIAS_PAYLOAD=$(jq -cn \
  --arg content "$ALIAS_FINDING" \
  --arg fp "$STORIES_BTN" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      content:$content,
      new_string:$content,
      edits:[{new_string:$content}]
    }
  }')
run_raw "$ALIAS_PAYLOAD"
ALIAS_FINDING_COUNT=$(grep -c '\[A.2 raw <table>\]' <<< "$STDERR_TEXT" || true)
if [ "$EXIT" = "2" ] && [ "$ALIAS_FINDING_COUNT" = "1" ] \
  && [ -z "$STDOUT_TEXT" ] \
  && ! grep -qF "GOVERNANCE_INTEGRITY:" <<< "$STDERR_TEXT"; then
  echo "  PASS  34. normalized compatibility aliases → authoritative Edit payload scanned once"
  PASS=$((PASS+1))
else
  echo "  FAIL  34. normalized compatibility aliases duplicated or corrupted the finding (exit=$EXIT, count=$ALIAS_FINDING_COUNT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 34. normalized alias selection"
fi

# 35. Real stories are line-rich, not just one very long line. Keep an explicit
# process-group timeout so a regression in flattening/per-line scanning fails
# promptly instead of hanging the canonical enforcement suite.
LINE_RICH_CONTENT=$(awk 'BEGIN {
  for (i = 0; i < 4000; i++) {
    printf "const safeLine%04d = %d; // inert story fixture padding for linear replay\n", i, i
  }
}')
LINE_RICH_PAYLOAD=$(printf '%s' "$LINE_RICH_CONTENT" | jq -Rs \
  --arg fp "$STORIES_CLEAN" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      content: .,
      new_string: .,
      edits:[{new_string:.}]
    }
  }')
run_raw_bounded "$LINE_RICH_PAYLOAD"
expect_pass_silent "35. 4,000-line normalized full-file replay → silent within 20s budget"

# 36. event-v1 fallback must ignore a null compatibility alias and select the
# valid provider materialization instead of silently scanning an empty string.
NULL_ALIAS_PAYLOAD=$(jq -cn \
  --arg content "$ALIAS_FINDING" \
  --arg fp "$STORIES_BTN" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{file_path:$fp,new_string:null,content:$content}
  }')
run_raw "$NULL_ALIAS_PAYLOAD"
expect_block "36. null Edit alias + valid content fallback → R1 still blocks" "raw <table>"

# 37-38. The event-v1 adapter shape can expose Edit content without a native
# new_string. R7/R8 must consume the unified mutation text.
CONTENT_ONLY_R7=$(jq -cn \
  --arg fp "$STORIES_APP" \
  --arg content '<Sidebar><WorkspaceBrand /></Sidebar>' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{file_path:$fp,content:$content}
  }')
run_raw "$CONTENT_ONLY_R7"
expect_block "37. adapter-shaped Edit content-only → R7 照擋" "R7 story_baseline_reference"

CONTENT_ONLY_R8=$(jq -cn \
  --arg fp "$STORIES_R8" \
  --arg content '<Sidebar><SidebarHeader><span>Acme</span></SidebarHeader></Sidebar>' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{file_path:$fp,content:$content}
  }')
run_raw "$CONTENT_ONLY_R8"
expect_block "38. adapter-shaped Edit content-only → R8 block survives" "R8 story_archetype_registry"

# 39-43. proposed-text-v1 is the managed PreToolUse contract. The trusted full
# after-image wins over raw fragments for Edit and MultiEdit; malformed,
# mismatched, or untrusted states fail closed.
PROPOSED_REL="packages/design-system/src/components/AppShell/proposed.stories.tsx"
PROPOSED_FP="$TMP_DIR/$PROPOSED_REL"
PROPOSED_VIOLATION='<Sidebar><SidebarHeader><span>Acme</span></SidebarHeader></Sidebar>'
PROPOSED_PAYLOAD=$(jq -cn \
  --arg fp "$PROPOSED_FP" \
  --arg rel "$PROPOSED_REL" \
  --arg proposed "$PROPOSED_VIOLATION" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      new_string:"<Sidebar><WorkspaceBrand /></Sidebar>",
      governance_write_state:{
        schemaVersion:1,
        path:$rel,
        kind:"text",
        content:$proposed
      }
    }
  }')
run_raw_trusted "$PROPOSED_PAYLOAD"
expect_block "39. proposed-text Edit after-image wins over clean raw fragment" "R8 story_archetype_registry"

PROPOSED_MULTI=$(jq -cn \
  --arg fp "$PROPOSED_FP" \
  --arg rel "$PROPOSED_REL" \
  --arg proposed "$PROPOSED_VIOLATION" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"MultiEdit",
    tool_input:{
      file_path:$fp,
      edits:[{new_string:"clean fragment"}],
      governance_write_state:{
        schemaVersion:1,
        path:$rel,
        kind:"text",
        content:$proposed
      }
    }
  }')
run_raw_trusted "$PROPOSED_MULTI"
expect_block "40. proposed-text MultiEdit receives the same R8 enforcement" "R8 story_archetype_registry"

PROPOSED_MISSING=$(jq -cn \
  --arg fp "$PROPOSED_FP" \
  '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,new_string:"clean"}}')
run_raw_trusted "$PROPOSED_MISSING"
expect_integrity "41. runner trust without proposed state → fail closed" "missing or malformed"

PROPOSED_MISMATCH=$(jq -cn \
  --arg fp "$PROPOSED_FP" \
  --arg proposed "$PROPOSED_VIOLATION" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{
        schemaVersion:1,
        path:"packages/design-system/src/components/Other/other.stories.tsx",
        kind:"text",
        content:$proposed
      }
    }
  }')
run_raw_trusted "$PROPOSED_MISMATCH"
expect_integrity "42. mismatched proposed state path → fail closed" "does not match"

PROPOSED_DELETED=$(jq -cn \
  --arg fp "$PROPOSED_FP" \
  --arg rel "$PROPOSED_REL" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"deleted"}
    }
  }')
run_raw_trusted "$PROPOSED_DELETED"
expect_pass_silent "43. trusted deletion after-image → silent"

# 44. A line-rich story can legitimately contain many harmless divs. Keep this
# separate from inert text so the R1 candidate prefilter itself stays bounded.
DIV_HEAVY_CONTENT=$(awk 'BEGIN {
  for (i = 0; i < 2500; i++) {
    printf "<div className=\"grid gap-2\">safe-%04d</div>\n", i
  }
}')
DIV_HEAVY_PAYLOAD=$(printf '%s' "$DIV_HEAVY_CONTENT" | jq -Rs \
  --arg fp "$STORIES_CLEAN" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{file_path:$fp,new_string:.}
  }')
run_raw_bounded "$DIV_HEAVY_PAYLOAD"
expect_pass_silent "44. 2,500 harmless div lines → silent within 20s budget"

# 45-50. A trusted full after-image is the sole marker authority. Removing an
# old disk exemption/citation must take effect in the same mutation.
MARKER_REL="packages/design-system/src/components/Foo/marker-removal.stories.tsx"
MARKER_FP="$TMP_DIR/$MARKER_REL"
mkdir -p "$(dirname "$MARKER_FP")"

printf '%s\n' \
  '// @anatomy-exempt: old exception' \
  '<table><tr><td>x</td></tr></table>' > "$MARKER_FP"
MARKER_PAYLOAD=$(jq -cn \
  --arg fp "$MARKER_FP" --arg rel "$MARKER_REL" \
  --arg proposed '<table><tr><td>x</td></tr></table>' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}
    }
  }')
run_raw_trusted "$MARKER_PAYLOAD"
expect_block "45. removing @anatomy-exempt → R1 blocks immediately" "raw <table>"

# 45b. 磁碟原檔的檔頭只是在字串裡提到標記(BL-289)→ 不算整檔豁免,Edit 片段照判
printf '%s\n' 'const HOWTO = "檔首寫 // @anatomy-exempt: 理由"' 'export const Rows = {}' > "$MARKER_FP"
run_hook "PreToolUse" "Edit" "$MARKER_FP" '<table><tr><td>x</td></tr></table>'
expect_block "45b. disk header mentions @anatomy-exempt in a string → R1 blocks" "raw <table>"
printf '%s\n' '// @anatomy-exempt: 規格表格用 raw <table>' 'export const Rows = {}' > "$MARKER_FP"
run_hook "PreToolUse" "Edit" "$MARKER_FP" '<table><tr><td>x</td></tr></table>'
expect_pass_silent "45c. disk header really has @anatomy-exempt → silent"

printf '%s\n' \
  '// @story-split-rationale: old exception' \
  'export const WithStartIcon = {};' \
  'export const WithEndIcon = {};' > "$MARKER_FP"
MARKER_PAYLOAD=$(jq -cn \
  --arg fp "$MARKER_FP" --arg rel "$MARKER_REL" \
  --arg proposed $'export const WithStartIcon = {};\nexport const WithEndIcon = {};' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}
    }
  }')
run_raw_trusted "$MARKER_PAYLOAD"
expect_block "46. removing @story-split-rationale → R2 blocks immediately" "WithStartIcon + WithEndIcon"

printf '%s\n' \
  '// @story-name-canonical-allow: old exception' \
  "export const Default = { name: 'Default (size=md)' };" > "$MARKER_FP"
MARKER_PAYLOAD=$(jq -cn \
  --arg fp "$MARKER_FP" --arg rel "$MARKER_REL" \
  --arg proposed "export const Default = { name: 'Default (size=md)' };" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}
    }
  }')
run_raw_trusted "$MARKER_PAYLOAD"
expect_block "47. removing @story-name-canonical-allow → R4 blocks immediately" "R4 title_canonical"

printf '%s\n' \
  '// @story-baseline: old citation being removed' \
  '<Sidebar><WorkspaceBrand /></Sidebar>' > "$MARKER_FP"
MARKER_PAYLOAD=$(jq -cn \
  --arg fp "$MARKER_FP" --arg rel "$MARKER_REL" \
  --arg proposed '<Sidebar><WorkspaceBrand /></Sidebar>' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}
    }
  }')
run_raw_trusted "$MARKER_PAYLOAD"
expect_block "48. removing @story-baseline citation → R7 立刻擋" "R7 story_baseline_reference"

printf '%s\n' \
  '// @story-baseline-allow: old exception' \
  '<Sidebar><SidebarHeader><span>Acme</span></SidebarHeader></Sidebar>' > "$MARKER_FP"
MARKER_PAYLOAD=$(jq -cn \
  --arg fp "$MARKER_FP" --arg rel "$MARKER_REL" \
  --arg proposed '<Sidebar><SidebarHeader><span>Acme</span></SidebarHeader></Sidebar>' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}
    }
  }')
run_raw_trusted "$MARKER_PAYLOAD"
expect_block "49. removing @story-baseline-allow → R8 blocks immediately" "R8 story_archetype_registry"

printf '%s\n' \
  '// @story-baseline-allow: old exception' \
  '<div className="px-[var(--layout-space-loose)] border-b border-divider" />' > "$MARKER_FP"
MARKER_PAYLOAD=$(jq -cn \
  --arg fp "$MARKER_FP" --arg rel "$MARKER_REL" \
  --arg proposed '<div className="px-[var(--layout-space-loose)] border-b border-divider" />' \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{
      file_path:$fp,
      governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}
    }
  }')
run_raw_trusted "$MARKER_PAYLOAD"
expect_block "50. removing @story-baseline-allow → R9 blocks immediately" "R9 hand-craft overlay"

# 51. Exercise the actual R1 candidate path at the provider line ceiling. A
# per-line external-process implementation exceeds the child runtime budget;
# the canonical single-pass scanner must stay comfortably bounded.
CANDIDATE_HEAVY_CONTENT=$(awk 'BEGIN {
  for (i = 0; i < 16000; i++) {
    printf "<div className=\"absolute inset-0 flex\">safe-%05d</div>\n", i
  }
}')
CANDIDATE_HEAVY_PAYLOAD=$(printf '%s' "$CANDIDATE_HEAVY_CONTENT" | jq -Rs \
  --arg fp "$STORIES_CLEAN" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Edit",
    tool_input:{file_path:$fp,new_string:.}
  }')
run_raw_bounded "$CANDIDATE_HEAVY_PAYLOAD"
expect_pass_silent "51. 16,000 R1 candidate lines → silent within 20s budget"

# 52. TMPDIR is data, not shell source. A valid directory name containing
# spaces/metacharacters must neither break cleanup nor execute injected text.
TRICKY_TMPDIR="$TMP_DIR/tmp space;touch\${IFS}trap-sentinel;#"
TRAP_SENTINEL="$TMP_DIR/trap-sentinel"
mkdir -p "$TRICKY_TMPDIR"
TRAP_PAYLOAD=$(jq -cn \
  --arg fp "$STORIES_CLEAN" \
  '{
    hook_event_name:"PreToolUse",
    tool_name:"Write",
    tool_input:{file_path:$fp,content:"export const Disabled = {};"}
  }')
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
(
  cd "$TMP_DIR" || exit 71
  printf '%s' "$TRAP_PAYLOAD" \
    | TMPDIR="$TRICKY_TMPDIR" GOVERNANCE_PROJECT_DIR="$TMP_DIR" \
      GOVERNANCE_PROVIDER=codex GOVERNANCE_READ_ONLY=1 \
      bash "$HOOK"
) >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDOUT_TEXT=$(cat "$STDOUT")
STDERR_TEXT=$(cat "$STDERR")
rm -f "$STDOUT" "$STDERR"
if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ] \
  && [ ! -e "$TRAP_SENTINEL" ]; then
  echo "  PASS  52. metacharacter TMPDIR → safe cleanup, no command injection"
  PASS=$((PASS+1))
else
  echo "  FAIL  52. metacharacter TMPDIR cleanup contract (exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 52. TMPDIR cleanup safety"
fi

# ── BL-232(2026-12-11):R1 三個比對缺口,每項兩面 ─────────────────────────────────────────────
# (2) A.2 / A.5 用共用遮罩(lib/_comment_mask.sh)切出的行:註解裡寫的 <table> / <button> / {/* <input> */} 不算;真控件照擋。
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
// 這裡不用 <table>,改用 DataTable
// 這裡不要用 <button>
export const Demo = { render: () => (
  <div>
    {/* <input> 是舊寫法 */}
    <Button>送出</Button>
  </div>
) };
'
expect_pass_silent "BL232-2a. 註解裡的 <table> / <button> / {/* <input> */} → silent"
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
// 這裡不要用 <button>
export const Demo = { render: () => <button type="button" className="rounded-md border px-3 py-2">送出</button> };
'
expect_block "BL232-2b. 註解之外的真 <button>(同檔也有註解)→ BLOCK" "A.5 raw form control"
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
// 這裡不用 <table>
export const Demo = { render: () => <table><tbody><tr><td>x</td></tr></tbody></table> };
'
expect_block "BL232-2c. 註解之外的真 <table> → BLOCK" "A.2 raw <table>"
run_hook "PreToolUse" "Write" "$STORIES_BTN" "
export const Demo = { parameters: { docs: { description: { story: '欄位多時不用 <table>,改用 DataTable' } } }, render: () => <Button>送出</Button> };
"
expect_pass_silent "BL232-2d. 說明字串裡的 <table> → silent"
run_hook "PreToolUse" "Write" "$STORIES_BTN" "
export const Demo = { render: () => <div dangerouslySetInnerHTML={{ __html: '<table></table>' }} /> };
"
expect_block "BL232-2e. __html 真的畫出表格 → BLOCK(2d 的另一面)" "A.2 raw <table>"

# (3) B:開標籤裡的 {…}(含 =>)不再截斷比對
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
export const Demo = { render: () => <Button onClick={() => setOpen(false)}>關閉</Button> };
'
expect_block "BL232-3a. <Button onClick={() => setOpen(false)}>關閉</Button> → BLOCK" "B dismiss via label"
run_hook "PreToolUse" "Write" "$STORIES_BTN" '
export const Demo = { render: () => <Button onClick={() => { setOpen(false) }}>儲存</Button> };
'
expect_pass_silent "BL232-3b. 同樣的 onClick、標籤不是關閉類(儲存)→ silent"

# (1) proposed-text-v1 有寫入前內容(磁碟上的檔)→ 只報這次寫入新出現的違規;CI 靜態重播照舊整份判
DIFF_REL="packages/design-system/src/components/Foo/before-image.stories.tsx"
DIFF_FP="$TMP_DIR/$DIFF_REL"
mkdir -p "$(dirname "$DIFF_FP")"
printf '%s\n' '<table><tr><td>舊表</td></tr></table>' > "$DIFF_FP"
trusted_payload() {
  jq -cn --arg fp "$DIFF_FP" --arg rel "$DIFF_REL" --arg proposed "$1" \
    '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,governance_write_state:{schemaVersion:1,path:$rel,kind:"text",content:$proposed}}}'
}
run_raw_trusted "$(trusted_payload $'<table><tr><td>舊表</td></tr></table>\n<p>新增說明</p>')"
expect_pass_silent "BL232-1a. 既有的 <table> 沒動、只加一行無關內容 → silent"
run_raw_trusted "$(trusted_payload $'<table><tr><td>舊表</td></tr></table>\n<table><tr><td>新表</td></tr></table>')"
expect_block "BL232-1b. 新加一個 <table> → BLOCK" "新表"
run_raw_trusted "$(trusted_payload $'<table><tr><td>舊表</td></tr></table>\n<table><tr><td>舊表</td></tr></table>')"
expect_block "BL232-1c. 一模一樣的 <table> 再加一份(數量多了)→ BLOCK" "A.2 raw <table>"
printf '%s\n' '<DropdownMenuTrigger asChild>' '  <button type="button" aria-label="帳號">A</button>' '</DropdownMenuTrigger>' > "$DIFF_FP"
run_raw_trusted "$(trusted_payload $'<DropdownMenuTrigger>\n  <button type="button" aria-label="帳號">A</button>\n</DropdownMenuTrigger>')"
expect_block "BL232-1d. 沒改 <button> 那行、但拿掉上一行的 asChild(違規是這次才出現的)→ BLOCK" "A.5 raw form control"
printf '%s\n' '<table><tr><td>舊表</td></tr></table>' > "$DIFF_FP"
export GOVERNANCE_STATIC_REPLAY=1
run_raw_trusted "$(trusted_payload $'<table><tr><td>舊表</td></tr></table>\n<p>新增說明</p>')"
unset GOVERNANCE_STATIC_REPLAY
expect_block "BL232-1e. CI 靜態重播(磁碟 = 同一份)照舊整份判,既有的 <table> 照擋" "A.2 raw <table>"

# ── BL-760 hook3b(2026-12-20):R5 / R7 由只出聲升為擋、R6 拿掉 —— 兩面對照(本段獨立,不與其他包的格號交錯)──
H3B_DISK="$TMP_DIR/h3b-r5.stories.tsx"
cat > "$H3B_DISK" <<'H3BA'
export const Default = {
  name: 'L1 基本展示',
};
export const Second = {
  name: '第二則',
};
H3BA
run_hook "PostToolUse" "Edit" "$H3B_DISK" "  name: '第二則',"
expect_pass_silent "H3B-1. R5 違規是檔裡早就在的、這次沒寫到 → 寫入當下不出聲"

export GOVERNANCE_STATIC_REPLAY=1
run_hook "PostToolUse" "Edit" "$H3B_DISK" "  name: '第二則',"
unset GOVERNANCE_STATIC_REPLAY
expect_warn "H3B-2. CI 靜態重播照舊整份輸出既有的 R5 命中(指紋進重播基線)" "R5 name jargon(既有)"

cat > "$H3B_DISK" <<'H3BB'
export const Default = {
  // @story-name-canonical-allow: 這一則示範客服分級,L1 是業務名詞
  name: 'L1 客服分流',
};
H3BB
run_hook "PostToolUse" "Write" "$H3B_DISK" "$(cat "$H3B_DISK")"
expect_pass_silent "H3B-3. R5 上一行寫 @story-name-canonical-allow → 放行"

cat > "$H3B_DISK" <<'H3BC'
export const Default = {
  name: '客服工單清單',
  args: { rows: [{ name: 'L1 canonical row' }] },
};
H3BC
run_hook "PostToolUse" "Write" "$H3B_DISK" "$(cat "$H3B_DISK")"
expect_pass_silent "H3B-4. R5 只看 story 那一層的 name:示範資料裡的 name 不算(判準改準)"

cat > "$H3B_DISK" <<'H3BD'
export const Default = {
  name: '工單列表(row 版)',
};
H3BD
run_hook "PostToolUse" "Write" "$H3B_DISK" "$(cat "$H3B_DISK")"
expect_block "H3B-5. R5 中英夾雜(row)→ 擋" "中英夾雜"

cat > "$H3B_DISK" <<'H3BE'
export const Default = {
  name: '匯入預覽',
  parameters: { docs: { description: { story: `回傳 Record<string, string[]>,用 \`onSelect\` 接` } } },
};
H3BE
run_hook "PostToolUse" "Write" "$H3B_DISK" "$(cat "$H3B_DISK")"
expect_pass_silent "H3B-6. R6 已拿掉:description 裡的 TS 型別 / prop 名不再出聲(改由 Deep Audit Dim 12 判讀)"

run_hook "PreToolUse" "Write" "$STORIES_APP" '// @story-baseline: packages/design-system/src/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const Default = () => (
  <Sidebar>
    <SidebarHeader><WorkspaceBrand /></SidebarHeader>
  </Sidebar>
);
'
expect_pass_silent "H3B-7. R7 檔頭寫了 @story-baseline → 放行(與 10. 同一段內容的另一面)"

run_hook "PreToolUse" "Write" "$STORIES_APP" '// @story-baseline: packages/design-system/src/components/Sidebar/sidebar.stories.tsx#IconCollapse
export const Default = () => (
  <Sidebar>
    <SidebarHeader><span>Acme</span></SidebarHeader>
  </Sidebar>
);
'
if [ "$EXIT" = "2" ] && grep -qF "components.Sidebar.antiPatterns" <<< "$STDERR_TEXT" && ! grep -qF "❌ R7 anti-pattern" <<< "$STDERR_TEXT"; then
  echo "  PASS  H3B-8. <SidebarHeader><span> 只由 R8 registry 擋一次,R7 不再印重複的那一條"; PASS=$((PASS+1))
else
  echo "  FAIL  H3B-8. <SidebarHeader><span> 只由 R8 擋 (exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - H3B-8"
fi

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:$FAILED_TESTS"
  exit 1
fi
