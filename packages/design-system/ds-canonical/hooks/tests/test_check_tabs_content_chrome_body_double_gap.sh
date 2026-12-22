#!/bin/bash
# test_check_tabs_content_chrome_body_double_gap.sh — overlay-body layout-space 哨測試
# (2026-07-10 補 hook-test-coverage debt;hook 2026-07-01 建,anchor = 專案設定 Dialog 雙 tight)
# 注意:本 hook 是 PostToolUse「讀完整檔」型(防 partial-edit 盲區)→ 測試必寫真實 temp 檔,
# 且路徑必須匹配 scope regex(packages/design-system/src/ 或 /apps/)。
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_tabs_content_chrome_body_double_gap.sh"
PASS=0; FAIL=0; FAILED_TESTS=""

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"

# scope 內的真實 temp 檔路徑(hook 讀 disk)
DS_DIR="$TMP_DIR/packages/design-system/src/components/Dialog"
mkdir -p "$DS_DIR"

run_hook_file() {
  local file_path="$1"; local content="$2"
  mkdir -p "$(dirname "$file_path")"
  printf '%s' "$content" > "$file_path"
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg c "$content" \
    '{tool_name:"Edit", tool_input:{file_path:$fp, new_string:$c}}')
  STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >/dev/null 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null); rm -f "$STDERR"
  rm -f "$file_path"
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

# 1. POSITIVE(Check 1 錨例):chrome body 內 TabsContent 無 mt-0 → 雙重 gap → BLOCK
run_hook_file "$DS_DIR/case1.stories.tsx" '<DialogBody><Tabs value={t}><TabsContent value="a"><p>內容</p></TabsContent></Tabs></DialogBody>'
expect_block "1. DialogBody 內 TabsContent 無 mt-0 → BLOCK"

# 2. NEGATIVE:TabsContent 帶 mt-0(ownership 轉移給 body)→ silent
run_hook_file "$DS_DIR/case2.stories.tsx" '<DialogBody><Tabs value={t}><TabsContent value="a" className="mt-0"><p>內容</p></TabsContent></Tabs></DialogBody>'
expect_silent "2. TabsContent className=mt-0 → silent"

# 3. NEGATIVE:TabsContent 不在 chrome body 內(頁面級 Tabs)→ silent
run_hook_file "$DS_DIR/case3.stories.tsx" '<Tabs value={t}><TabsList>…</TabsList><TabsContent value="a"><p>內容</p></TabsContent></Tabs>'
expect_silent "3. 頁面級 Tabs(無 chrome body)→ silent"

# 4. POSITIVE(Check 3 root 簽名):TabsList 手塞 DialogBody 同檔且無 tabsSlot → BLOCK
run_hook_file "$DS_DIR/case4.stories.tsx" '<DialogBody><TabsList size="sm"><TabsTrigger value="a">A</TabsTrigger></TabsList><TabsContent value="a" className="mt-0">x</TabsContent></DialogBody>'
expect_block "4. TabsList 手塞 chrome body 無 tabsSlot → BLOCK(root)"

# 5. NEGATIVE:escape 註解 → silent
run_hook_file "$DS_DIR/case5.stories.tsx" '{/* @tabs-content-gap-ok: 內容層分頁非 dialog chrome */}
<DialogBody><Tabs value={t}><TabsContent value="a">x</TabsContent></Tabs></DialogBody>'
expect_silent "5. @tabs-content-gap-ok escape → silent"

# 6. NEGATIVE:scope 外路徑(非 DS-src / apps)→ silent
run_hook_file "$TMP_DIR/docs/example.tsx" '<DialogBody><TabsContent value="a">x</TabsContent></DialogBody>'
expect_silent "6. scope 外路徑 → silent"

# 7.(2026-12-06,BL-153)產品登記過的共用層 packages/<名> 在範圍內;沒登記 = 不在範圍(對照組)
run_hook_file "$TMP_DIR/packages/ui/src/SettingsDialog.tsx" '<DialogBody><Tabs value={t}><TabsContent value="a"><p>內容</p></TabsContent></Tabs></DialogBody>'
expect_silent "7a. 沒登記的 packages/ui → silent(對照組)"
mkdir -p "$TMP_DIR/governance"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook_file "$TMP_DIR/packages/ui/src/SettingsDialog.tsx" '<DialogBody><Tabs value={t}><TabsContent value="a"><p>內容</p></TabsContent></Tabs></DialogBody>'
expect_block "7b. 登記過的共用層 DialogBody 內 TabsContent 無 mt-0 → BLOCK"
rm -rf "$TMP_DIR/packages/ui" "$TMP_DIR/governance"

# 8.(2026-12-11 BL-318 T1/T2)Check 3 (b) 照元素包含關係判,不再只看兩個字同檔出現。
# 8a. 錨例:同檔一支 story 的 Dialog 用 DialogBody、另一支 story 用頁面級 Tabs(accordion / segmented-control principles)→ silent
run_hook_file "$DS_DIR/case8a.principles.stories.tsx" 'export const WhenDialog = () => (
  <Dialog><DialogContent><DialogBody><p>工作區裡的專案會一起刪除。</p></DialogBody></DialogContent></Dialog>
)
export const WhenTabs = () => (
  <Tabs defaultValue="overview"><TabsList><TabsTrigger value="overview">總覽</TabsTrigger></TabsList></Tabs>
)'
expect_silent "8a. DialogBody 與 TabsList 分屬兩支 story → silent"

# 8b. 真違規(多行):TabsList 在 SheetBody 裡 → BLOCK
run_hook_file "$DS_DIR/case8b.stories.tsx" 'export const Settings = () => (
  <Sheet><SheetContent>
    <SheetBody className="flex flex-col">
      <Tabs defaultValue="general">
        <TabsList><TabsTrigger value="general">一般</TabsTrigger></TabsList>
      </Tabs>
    </SheetBody>
  </SheetContent></Sheet>
)'
expect_block "8b. 多行 SheetBody 內 TabsList → BLOCK"

# 8c. 真違規(同檔元件間接):SurfaceBody 裡放會畫出 TabsList 的同檔元件 → BLOCK
run_hook_file "$DS_DIR/case8c.stories.tsx" 'function SettingsTabs() {
  return <Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>
}
export const Panel = () => (
  <SurfaceBody>
    <SettingsTabs />
  </SurfaceBody>
)'
expect_block "8c. SurfaceBody 內放同檔會畫 TabsList 的元件 → BLOCK"

# 8d. 真違規(同檔包裝元件):把 children 放進 DialogBody 的包裝元件,裡面放 TabsList → BLOCK
run_hook_file "$DS_DIR/case8d.stories.tsx" 'function SettingsShell({ children }: { children: React.ReactNode }) {
  return <Dialog><DialogContent><DialogBody>{children}</DialogBody></DialogContent></Dialog>
}
export const Shelled = () => (
  <SettingsShell>
    <Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>
  </SettingsShell>
)'
expect_block "8d. 包裝元件把 children 放進 DialogBody、children 含 TabsList → BLOCK"

# 8e. 註解裡寫 <TabsList> 不算(DialogBody 裡只有說明註解,TabsList 本體在頁面級)→ silent
run_hook_file "$DS_DIR/case8e.stories.tsx" 'export const Confirm = () => (
  <DialogBody>
    {/* 不要把 <TabsList> 放這裡,改放到標頭 */}
    <p>確定要封存?</p>
  </DialogBody>
)
export const Page = () => <Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>'
expect_silent "8e. 註解裡的 <TabsList> 不算 → silent"

# 8f / 8g.(2026-12-11 BL-318 規格核對必修 1:Tv5 / Tv6)小寫變數 / 小寫函式裝 TabsList、再讀進 chrome body → BLOCK
run_hook_file "$DS_DIR/case8f.stories.tsx" 'export const Settings = () => {
  const tabs = (
    <Tabs defaultValue="general">
      <TabsList><TabsTrigger value="general">一般</TabsTrigger></TabsList>
    </Tabs>
  )
  return (
    <Dialog><DialogContent>
      <DialogBody>{tabs}</DialogBody>
    </DialogContent></Dialog>
  )
}'
expect_block "8f(Tv5). 小寫變數裝 TabsList、{tabs} 放進 DialogBody → BLOCK"

run_hook_file "$DS_DIR/case8g.stories.tsx" 'export const Settings = () => {
  const renderTabs = () => <TabsList><TabsTrigger value="general">一般</TabsTrigger></TabsList>
  return (
    <Dialog><DialogContent>
      <DialogBody><Tabs defaultValue="general">{renderTabs()}</Tabs></DialogBody>
    </DialogContent></Dialog>
  )
}'
expect_block "8g(Tv6). 小寫函式畫 TabsList、{renderTabs()} 放進 DialogBody → BLOCK"

# 8h. 對照:小寫變數裝 TabsList 但只用在頁面級,DialogBody 讀的是另一個不畫 TabsList 的小寫變數 → silent
run_hook_file "$DS_DIR/case8h.principles.stories.tsx" 'export const WhenDialog = () => {
  const summary = <p>工作區裡的專案會一起刪除。</p>
  return <Dialog><DialogContent><DialogBody>{summary}</DialogBody></DialogContent></Dialog>
}
export const WhenTabs = () => {
  const tabs = <Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>
  return <div>{tabs}</div>
}'
expect_silent "8h. 小寫變數裝 TabsList 只在頁面級、body 讀別的變數 → silent"

# 8i. 對照:同名小寫變數在兩支 story 各宣告一次,body 讀的是自己那份(不畫 TabsList)→ silent
run_hook_file "$DS_DIR/case8i.principles.stories.tsx" 'export const WhenTabs = () => {
  const content = <Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>
  return <div>{content}</div>
}
export const WhenDialog = () => {
  const content = <p>封存後成員就看不到這個專案。</p>
  return <Dialog><DialogContent><DialogBody>{content}</DialogBody></DialogContent></Dialog>
}'
expect_silent "8i. 同名小寫變數各自宣告、body 讀的那份不畫 TabsList → silent"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; fi
exit 0
