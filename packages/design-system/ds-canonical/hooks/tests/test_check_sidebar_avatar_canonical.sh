#!/bin/bash
# Tests for check_sidebar_avatar_canonical.sh(2026-11-18 knowledge-prune H-M3 合併)
#
# 兩份原測試逐格搬入,兩面對照各自保留:
#   r1(原 test_check_chrome_header_avatar_canonical.sh,16 格)—— <SidebarHeader> 內 <ItemAvatar> → exit 2
#   r2(原 test_check_sidebar_menu_button_implicit_wrap.sh,13 格)—— 無 asChild 的 <SidebarMenuButton> 包 <Avatar>/<ItemAvatar> → exit 2
# 每一格另外斷言「另一條規則的訊息沒有出現」:合併後同一支跑兩條,不得互相誤報。
# 合併後新增(C 系列):兩條同時中、各自的 bypass 只放行自己那條、bypass 紀錄用各自的 event 名、
#   沒開遙測不寫紀錄、parser 失敗 fail closed(exit 70,不是放行)。
#
# Hook contract(read from hook source 2026-11-18):
#   Event:  PreToolUse only(其他 event → exit 0 silent)
#   Tools:  Edit | Write | MultiEdit(其他 tool → exit 0 silent)
#   Scope:  *.tsx only;排除 *.test.tsx + *.spec.md
#   Field:  .tool_input.content // .tool_input.new_string
#   Bypass: GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1 只放行 r1;GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1 只放行 r2
#
# M34 broad-vs-narrow symmetry:
#   - over-narrow guard(positive):real violation(多種 tool/field)必 fire
#   - over-broad guard(negative):near-miss(Footer / ItemAvatarGroup / AvatarGroup / raw Avatar / asChild / startIcon)必 NOT fire

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_sidebar_avatar_canonical.sh"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
# mktemp 失敗會回空字串;空字串拿去 cd / git init 就落回目前目錄(run-all.sh 已經切到測試語料)。先驗再用。
if [ -z "${TMP_DIR:-}" ] || [ ! -d "$TMP_DIR" ]; then
  echo "❌ mktemp -d failed(TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2
  exit 1
fi
TMP_DIR="$(cd "$TMP_DIR" && pwd -P)"
trap 'rm -rf "$TMP_DIR"' EXIT
# 任何 bypass 紀錄都落在這裡,不落在 repo
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"

R1_NEEDLE="Chrome header avatar canonical violation"
R2_NEEDLE="SidebarMenuButton implicit-wrap canonical violation"
INTEGRITY_NEEDLE="GOVERNANCE_INTEGRITY:"

# run_hook <file_path> <content> [field=content|new_string] [tool=Write] [event=PreToolUse] [ENV=VALUE ...]
run_hook() {
  local file_path="$1" content="$2" field="${3:-content}" tool="${4:-Write}" event="${5:-PreToolUse}"
  local -a extra_env=()
  if [ "$#" -gt 5 ]; then extra_env=("${@:6}"); fi
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg c "$content" --arg t "$tool" --arg e "$event" --arg f "$field" \
    '{hook_event_name:$e, tool_name:$t, tool_input:({file_path:$fp} + {($f):$c})}')
  printf '%s' "$payload" | env ${extra_env[@]+"${extra_env[@]}"} bash "$HOOK" >"$TMP_DIR/stdout" 2>"$TMP_DIR/stderr"
  EXIT=$?
  STDERR_TEXT=$(cat "$TMP_DIR/stderr")
}

record_fail() {
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"
  echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
}

has_needle() { printf '%s' "$STDERR_TEXT" | grep -qF "$1"; }

# expect_block <name> <needle that must appear> [needle that must NOT appear]
expect_block() {
  local name="$1" present="$2" absent="${3:-}"
  if [ "$EXIT" = "2" ] && has_needle "$present" && { [ -z "$absent" ] || ! has_needle "$absent"; }; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit=2 + '$present'${absent:+ without '$absent'}, got exit=$EXIT)"
    record_fail "$name"
  fi
}

# expect_block_both <name>:兩條規則的訊息都要出現
expect_block_both() {
  local name="$1"
  if [ "$EXIT" = "2" ] && has_needle "$R1_NEEDLE" && has_needle "$R2_NEEDLE"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit=2 + both rule messages, got exit=$EXIT)"
    record_fail "$name"
  fi
}

# expect_silent <name>:exit 0 + stderr 全空
expect_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent, exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
    record_fail "$name"
  fi
}

# expect_integrity <name>:exit 70 + GOVERNANCE_INTEGRITY marker(fail closed,不是放行)
expect_integrity() {
  local name="$1"
  if [ "$EXIT" = "70" ] && has_needle "$INTEGRITY_NEEDLE"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit=70 + '$INTEGRITY_NEEDLE', got exit=$EXIT)"
    record_fail "$name"
  fi
}

APP_FILE="/repo/my-project/apps/template/src/AppShell.tsx"

echo "=== check_sidebar_avatar_canonical tests ==="

# ════════════════════════════════════════════════════════════════════════════
# r1 —— 原 test_check_chrome_header_avatar_canonical.sh(編號 R1-1…R1-16 對應原 1…16)
# ════════════════════════════════════════════════════════════════════════════
echo "--- r1 chrome header avatar ---"

# ── POSITIVE(should block — guards over-narrow regex)──
HEADER_DRIFT=$'<SidebarHeader>\n  <ItemAvatar alt="Acme" shape="square" color="blue" solid />\n  <span>Acme Corp</span>\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_DRIFT"
expect_block "R1-1. SidebarHeader + ItemAvatar (Write/content) → block" "$R1_NEEDLE" "$R2_NEEDLE"

run_hook "$APP_FILE" "$HEADER_DRIFT" "new_string" "Edit"
expect_block "R1-2. SidebarHeader + ItemAvatar (Edit/new_string) → block" "$R1_NEEDLE" "$R2_NEEDLE"

run_hook "$APP_FILE" "$HEADER_DRIFT" "new_string" "MultiEdit"
expect_block "R1-3. SidebarHeader + ItemAvatar (MultiEdit/new_string) → block" "$R1_NEEDLE" "$R2_NEEDLE"

run_hook "/repo/my-project/packages/design-system/src/components/Sidebar/sidebar.stories.tsx" "$HEADER_DRIFT"
expect_block "R1-4. DS Sidebar stories.tsx scope → block" "$R1_NEEDLE" "$R2_NEEDLE"

HEADER_DRIFT_MULTILINE=$'<SidebarHeader className="px-3">\n  <div className="flex items-center gap-2">\n    <ItemAvatar\n      alt="Brand"\n      shape="square"\n    />\n    <span>Brand</span>\n  </div>\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_DRIFT_MULTILINE"
expect_block "R1-5. nested ItemAvatar in header (multiline DOTALL) → block" "$R1_NEEDLE" "$R2_NEEDLE"

# ── NEGATIVE(should be silent — guards over-broad regex)──
FOOTER_OK=$'<SidebarFooter>\n  <ItemAvatar alt="Jane Doe" shape="circle" />\n  <span>Jane Doe</span>\n</SidebarFooter>'
run_hook "$APP_FILE" "$FOOTER_OK"
expect_silent "R1-6. SidebarFooter + ItemAvatar (row context, allowed) → silent"

HEADER_GROUP=$'<SidebarHeader>\n  <ItemAvatarGroup>\n    <span>A</span>\n  </ItemAvatarGroup>\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_GROUP"
expect_silent "R1-7. SidebarHeader + ItemAvatarGroup (word-boundary, not banned) → silent"

HEADER_RAW=$'<SidebarHeader>\n  <Avatar size={24} shape="square" color="blue" solid alt="Acme" />\n  <span className="text-body-lg font-medium truncate">Acme</span>\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_RAW"
expect_silent "R1-8. SidebarHeader + raw Avatar size=24 (canonical) → silent"

MIXED=$'<SidebarHeader>\n  <Avatar size={24} alt="Acme" />\n</SidebarHeader>\n<SidebarFooter>\n  <ItemAvatar alt="Jane" />\n</SidebarFooter>'
run_hook "$APP_FILE" "$MIXED"
expect_silent "R1-9. raw-Avatar header + ItemAvatar footer → silent"

run_hook "/repo/my-project/packages/design-system/src/components/Sidebar/sidebar.spec.md" "$HEADER_DRIFT"
expect_silent "R1-10. *.spec.md scope excluded → silent"

run_hook "/repo/my-project/apps/template/src/AppShell.test.tsx" "$HEADER_DRIFT"
expect_silent "R1-11. *.test.tsx scope excluded → silent"

run_hook "/repo/my-project/apps/template/src/AppShell.ts" "$HEADER_DRIFT"
expect_silent "R1-12. non-tsx (.ts) file → silent"

run_hook "$APP_FILE" "$HEADER_DRIFT" "content" "Read"
expect_silent "R1-13. tool=Read (non-edit) → silent"

run_hook "$APP_FILE" "$HEADER_DRIFT" "content" "Write" "PostToolUse"
expect_silent "R1-14. event=PostToolUse → silent"

run_hook "$APP_FILE" $'export default function App() {\n  return <div className="p-4">Hello</div>;\n}'
expect_silent "R1-15. innocuous tsx (no SidebarHeader) → silent"

run_hook "$APP_FILE" "$HEADER_DRIFT" "content" "Write" "PreToolUse" GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1
expect_silent "R1-16. GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1 → silent"

# ════════════════════════════════════════════════════════════════════════════
# r2 —— 原 test_check_sidebar_menu_button_implicit_wrap.sh(編號 R2-1…R2-13 對應原 1…13)
# ════════════════════════════════════════════════════════════════════════════
echo "--- r2 SidebarMenuButton implicit wrap ---"

# DRIFT: SidebarMenuButton 無 asChild,body 含 <Avatar(user 抓的垂直 stack bug)
DRIFT_AVATAR='import { SidebarMenuButton, Avatar } from "@qijenchen/design-system";
export function UserFooter() {
  return (
    <SidebarMenuButton tooltip="Jane Cooper">
      <Avatar src="/jane.png" alt="Jane Cooper" size="sm" />
      <span className="truncate">Jane Cooper</span>
    </SidebarMenuButton>
  );
}'

# DRIFT: 同樣無 asChild,body 含 <ItemAvatar(另一 avatar prefix)
DRIFT_ITEMAVATAR='export function UserFooter() {
  return (
    <SidebarMenuButton id="user-footer">
      <ItemAvatar name="Jane Cooper" />
      <span>Jane Cooper</span>
    </SidebarMenuButton>
  );
}'

# CLEAN: asChild + consumer 自管 div role="group" layout(canonical 修法)
# 2026-12-19 BL-714 (a):原本這格寫 raw <Avatar size="sm">;item-anatomy.spec.md「Avatar 尺寸選擇」要 asChild 的列用 <ItemAvatar>,
# 原寫法現在由 r3 擋(搬到 R3-1 當正面)。這格仍是 r2 的近似反例(有 asChild),改成規格寫法。
CLEAN_ASCHILD='export function UserFooter() {
  return (
    <SidebarMenuButton asChild>
      <div role="group" className="flex items-center gap-2">
        <ItemAvatar src="/jane.png" alt="Jane Cooper" />
        <span data-sidebar="menu-label" className="min-w-0 flex-1 truncate">Jane Cooper</span>
      </div>
    </SidebarMenuButton>
  );
}'

# CLEAN: startIcon prop + 純文字 children(prop layout,不 wrap Avatar)
CLEAN_STARTICON='import { Settings } from "lucide-react";
export function NavItem() {
  return <SidebarMenuButton startIcon={Settings}>Settings</SidebarMenuButton>;
}'

# CLEAN (near-miss over-broad guard): <AvatarGroup 非 <Avatar(word-boundary 必須排除)
CLEAN_AVATARGROUP='export function TeamFooter() {
  return (
    <SidebarMenuButton id="team">
      <AvatarGroup users={members} max={3} />
    </SidebarMenuButton>
  );
}'

# CLEAN (near-miss over-broad guard): Avatar 在 block 外,SidebarMenuButton 用 startIcon
CLEAN_AVATAR_OUTSIDE='export function Footer() {
  return (
    <>
      <SidebarMenuButton startIcon={Home}>Home</SidebarMenuButton>
      <Avatar src="/x.png" alt="x" />
    </>
  );
}'

# CLEAN: 完全無 SidebarMenuButton(但有 Avatar)
CLEAN_NO_SMB='export function Card() {
  return <div className="card"><Avatar src="/x.png" alt="x" /></div>;
}'

USER_FOOTER="/repo/apps/template/src/UserFooter.tsx"

# ── POSITIVE(should block)──
run_hook "$USER_FOOTER" "$DRIFT_AVATAR"
expect_block "R2-1. SidebarMenuButton no-asChild + <Avatar → block" "$R2_NEEDLE" "$R1_NEEDLE"

run_hook "$USER_FOOTER" "$DRIFT_ITEMAVATAR"
expect_block "R2-2. SidebarMenuButton no-asChild + <ItemAvatar → block" "$R2_NEEDLE" "$R1_NEEDLE"

run_hook "$USER_FOOTER" "$DRIFT_AVATAR" "new_string" "Edit"
expect_block "R2-3. Edit new_string path + drift → block" "$R2_NEEDLE" "$R1_NEEDLE"

# ── NEGATIVE — clean input(should be SILENT)──
run_hook "$USER_FOOTER" "$CLEAN_ASCHILD"
expect_silent "R2-4. asChild + div role=group → silent"

run_hook "/repo/apps/template/src/NavItem.tsx" "$CLEAN_STARTICON"
expect_silent "R2-5. startIcon prop, no Avatar → silent"

run_hook "/repo/apps/template/src/TeamFooter.tsx" "$CLEAN_AVATARGROUP"
expect_silent "R2-6. <AvatarGroup (word-boundary) → silent"

run_hook "/repo/apps/template/src/Footer.tsx" "$CLEAN_AVATAR_OUTSIDE"
expect_silent "R2-7. Avatar outside SidebarMenuButton block → silent"

run_hook "/repo/apps/template/src/Card.tsx" "$CLEAN_NO_SMB"
expect_silent "R2-8. no SidebarMenuButton → silent"

# ── NEGATIVE — out-of-scope gating(should be SILENT)──
run_hook "$USER_FOOTER" "$DRIFT_AVATAR" "content" "Write" "PostToolUse"
expect_silent "R2-9. event=PostToolUse → skip (silent)"

run_hook "/repo/apps/template/src/UserFooter.ts" "$DRIFT_AVATAR"
expect_silent "R2-10. non-.tsx file → skip (silent)"

run_hook "/repo/apps/template/src/UserFooter.test.tsx" "$DRIFT_AVATAR"
expect_silent "R2-11. *.test.tsx excluded → silent"

run_hook "$USER_FOOTER" "$DRIFT_AVATAR" "content" "Read"
expect_silent "R2-12. tool=Read → skip (silent)"

run_hook "$USER_FOOTER" "$DRIFT_AVATAR" "content" "Write" "PreToolUse" GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1
expect_silent "R2-13. GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1 → silent"

# ════════════════════════════════════════════════════════════════════════════
# C —— 合併後才有的情境:兩條同一支跑,不得互相吞掉、bypass 不得跨規則
# ════════════════════════════════════════════════════════════════════════════
echo "--- C combined ---"

# 同一份 Sidebar:標頭用 ItemAvatar(r1)+ 帳號列沒 asChild 包 Avatar(r2)
BOTH_DRIFT='export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarHeader>
        <ItemAvatar alt="Acme" shape="square" color="blue" solid />
        <span>Acme Corp</span>
      </SidebarHeader>
      <SidebarFooter>
        <SidebarMenuButton tooltip="Jane Cooper">
          <Avatar src="/jane.png" alt="Jane Cooper" size="sm" />
          <span className="truncate">Jane Cooper</span>
        </SidebarMenuButton>
      </SidebarFooter>
    </Sidebar>
  );
}'

run_hook "$APP_FILE" "$BOTH_DRIFT"
expect_block_both "C-1. 兩條同時中 → exit 2,兩則訊息都印(不因第一條中就停)"

run_hook "$APP_FILE" "$BOTH_DRIFT" "content" "Write" "PreToolUse" GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1
expect_block "C-2. 只 bypass r1 → r2 照擋(r1 的 bypass 不放行 r2)" "$R2_NEEDLE" "$R1_NEEDLE"

run_hook "$APP_FILE" "$BOTH_DRIFT" "content" "Write" "PreToolUse" GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1
expect_block "C-3. 只 bypass r2 → r1 照擋(r2 的 bypass 不放行 r1)" "$R1_NEEDLE" "$R2_NEEDLE"

run_hook "$APP_FILE" "$BOTH_DRIFT" "content" "Write" "PreToolUse" \
  GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1 GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1
expect_silent "C-4. 兩條都 bypass → silent"

# C-5 / C-6:bypass 紀錄。紀錄只寫進 Git 擁有的 runtime 目錄,所以在 TMP_DIR 底下建一個 repo 當 project。
LOG_REPO="$TMP_DIR/bypass-log-repo"
mkdir -p "$LOG_REPO"
git -C "$LOG_REPO" init -q
LOG_FILE="$(cd "$(git -C "$LOG_REPO" rev-parse --absolute-git-dir)" && pwd -P)/governance-runtime/governance-bypass.jsonl"

run_hook "$APP_FILE" "$BOTH_DRIFT" "content" "Write" "PreToolUse" \
  GOVERNANCE_PROJECT_DIR="$LOG_REPO" GOVERNANCE_TELEMETRY_OPT_IN=1 GOVERNANCE_READ_ONLY=0 \
  GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1 GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1
EVENTS=""
[ -f "$LOG_FILE" ] && EVENTS=$(jq -r '"\(.event)|\(.file)"' "$LOG_FILE" 2>/dev/null)
EXPECTED_EVENTS="chrome-header-avatar-bypass|$APP_FILE
sidebar-menu-button-wrap-bypass|$APP_FILE"
if [ "$EXIT" = "0" ] && [ "$EVENTS" = "$EXPECTED_EVENTS" ]; then
  echo "  PASS  C-5. 開遙測時 bypass 各記一筆,event 名沿用原兩支(chrome-header-avatar-bypass / sidebar-menu-button-wrap-bypass)"
  PASS=$((PASS+1))
else
  echo "  FAIL  C-5. bypass 紀錄不對(exit=$EXIT)"
  echo "    expected:"; printf '%s\n' "$EXPECTED_EVENTS" | sed 's/^/      /'
  echo "    actual:";   printf '%s\n' "$EVENTS" | sed 's/^/      /'
  record_fail "C-5. bypass 紀錄"
fi

rm -f "$LOG_FILE"
run_hook "$APP_FILE" "$BOTH_DRIFT" "content" "Write" "PreToolUse" \
  GOVERNANCE_PROJECT_DIR="$LOG_REPO" GOVERNANCE_TELEMETRY_OPT_IN=0 GOVERNANCE_READ_ONLY=0 \
  GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1 GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1
if [ "$EXIT" = "0" ] && [ ! -e "$LOG_FILE" ]; then
  echo "  PASS  C-6. 沒開遙測時 bypass 不寫任何紀錄(byte-for-byte read-only)"
  PASS=$((PASS+1))
else
  echo "  FAIL  C-6. 沒開遙測卻寫了紀錄或沒放行(exit=$EXIT, log=$([ -e "$LOG_FILE" ] && echo present || echo absent))"
  record_fail "C-6. 沒開遙測不寫紀錄"
fi

# C-7:python 壞掉 → fail closed(exit 70),不得當成「沒偵測到」而放行
POISON_BIN="$TMP_DIR/poison-bin"
mkdir -p "$POISON_BIN"
printf '#!/bin/sh\nexit 1\n' > "$POISON_BIN/python3"
chmod +x "$POISON_BIN/python3"
run_hook "$APP_FILE" "$BOTH_DRIFT" "content" "Write" "PreToolUse" PATH="$POISON_BIN:$PATH"
expect_integrity "C-7. parser 失敗 → GOVERNANCE_INTEGRITY exit 70(fail closed)"

# ── E-series(2026-11-27 r72):逐處豁免,附理由放行、空理由 / 沒標記照擋(CI 重播不帶 env,以前兩條只有 env 出口)──
echo "--- E 逐處豁免 ---"
HEADER_EXEMPT=$'<SidebarHeader>\n  {/* @chrome-header-avatar-ok: 品牌規定標頭用 Item 頭像的圓角版本 */}\n  <ItemAvatar alt="Acme" shape="square" color="blue" solid />\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_EXEMPT"
expect_silent "E-1. SidebarHeader 區塊內附理由的 @chrome-header-avatar-ok → 放行"
HEADER_EXEMPT_ABOVE=$'{/* @chrome-header-avatar-ok: 品牌規定標頭用 Item 頭像的圓角版本 */}\n<SidebarHeader>\n  <ItemAvatar alt="Acme" shape="square" color="blue" solid />\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_EXEMPT_ABOVE"
expect_silent "E-2. 區塊上一行附理由的豁免 → 放行"
HEADER_EXEMPT_EMPTY=$'<SidebarHeader>\n  {/* @chrome-header-avatar-ok: */}\n  <ItemAvatar alt="Acme" shape="square" color="blue" solid />\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_EXEMPT_EMPTY"
expect_block "E-3. 空理由的 @chrome-header-avatar-ok → 照擋" "$R1_NEEDLE"
HEADER_EXEMPT_OTHER=$'{/* @chrome-header-avatar-ok: 只豁免第一個標頭 */}\n<SidebarHeader>\n  <ItemAvatar alt="A" />\n</SidebarHeader>\n<div />\n<div />\n<SidebarHeader>\n  <ItemAvatar alt="B" />\n</SidebarHeader>'
run_hook "$APP_FILE" "$HEADER_EXEMPT_OTHER"
expect_block "E-4. 豁免只管它所在 / 緊接的那一個區塊,另一個標頭照擋" "$R1_NEEDLE"
WRAP_EXEMPT=$'<SidebarMenuButton id="acct">\n  {/* @sidebar-menu-button-wrap-ok: 唯讀展示列,頭像與名字刻意上下排 */}\n  <Avatar alt="x" />\n  <span>Ada</span>\n</SidebarMenuButton>'
run_hook "$USER_FOOTER" "$WRAP_EXEMPT"
expect_silent "E-5. SidebarMenuButton 區塊內附理由的 @sidebar-menu-button-wrap-ok → 放行"
WRAP_EXEMPT_EMPTY=$'<SidebarMenuButton id="acct">\n  {/* @sidebar-menu-button-wrap-ok:   */}\n  <Avatar alt="x" />\n</SidebarMenuButton>'
run_hook "$USER_FOOTER" "$WRAP_EXEMPT_EMPTY"
expect_block "E-6. 空理由的 @sidebar-menu-button-wrap-ok → 照擋" "$R2_NEEDLE"
run_hook "$USER_FOOTER" "$DRIFT_AVATAR"
expect_block "E-7. 對照:沒標記 → 照擋,訊息教怎麼豁免" "@sidebar-menu-button-wrap-ok: <理由>"

echo "--- R3 列裡直接寫 <Avatar>(2026-12-19 BL-714 (a);row-raw-avatar)---"
R3_NEEDLE="列裡直接寫 <Avatar>(row-raw-avatar"
R3_ASCHILD_RAW=$'<SidebarMenuButton asChild>\n  <div role="group" className="flex items-center gap-2">\n    <Avatar src="/jane.png" alt="Jane Cooper" size="sm" />\n    <span data-sidebar="menu-label">Jane Cooper</span>\n  </div>\n</SidebarMenuButton>'
run_hook "$USER_FOOTER" "$R3_ASCHILD_RAW"
expect_block "R3-1. SidebarMenuButton asChild 裡 raw <Avatar>(R2-4 改前的寫法)→ 擋" "$R3_NEEDLE" "$R2_NEEDLE"
run_hook "$APP_FILE" $'<DropdownMenuItem onSelect={assign}>\n  <Avatar size={20} alt="Alan" />\n  <span>Alan Chen</span>\n</DropdownMenuItem>' "new_string" "Edit"
expect_block "R3-2. DropdownMenuItem 子節點 raw <Avatar>(Edit)→ 擋" "$R3_NEEDLE" "$R1_NEEDLE"
run_hook "$APP_FILE" $'<MenuItem startContent={<Avatar size={20} alt="Alan" />} onSelect={pick}>Alan Chen</MenuItem>'
expect_block "R3-3. MenuItem 的 startContent={<Avatar …/>} → 擋" "$R3_NEEDLE"
run_hook "$APP_FILE" $'<div className="flex">\n  <ItemPrefix><Avatar size={24} alt="Alan" /></ItemPrefix>\n  <ItemContent label="Alan Chen" />\n</div>'
expect_block "R3-4. 以零件自組的列 <ItemPrefix><Avatar/></ItemPrefix> → 擋" "$R3_NEEDLE"
run_hook "/repo/my-project/packages/design-system/src/components/Sidebar/sidebar.stories.tsx" "$R3_ASCHILD_RAW"
expect_block "R3-5. DS 範例(*.stories.tsx)同一寫法 → 擋(範例是使用端照抄的)" "$R3_NEEDLE"
# 反面(不擋)
run_hook "$USER_FOOTER" $'<SidebarMenuButton asChild>\n  <button type="button"><ItemAvatar alt="Alan" /><ItemLabel>Alan</ItemLabel></button>\n</SidebarMenuButton>'
expect_silent "R3-6. 規格寫法 ItemAvatar → 放行"
run_hook "$APP_FILE" $'<MenuItem avatar={{ alt: "Alan" }} onSelect={pick}>Alan Chen</MenuItem>'
expect_silent "R3-7. MenuItem 的 avatar prop → 放行"
run_hook "$APP_FILE" $'<SidebarHeader>\n  <SidebarMenuButton asChild>\n    <a href="/"><Avatar size={24} shape="square" alt="Acme" /><span>Acme</span></a>\n  </SidebarMenuButton>\n</SidebarHeader>'
expect_silent "R3-8. SidebarHeader 內的 raw <Avatar size={24}>(chrome header 不是列,規格要 raw)→ 放行"
run_hook "$APP_FILE" $'<div className="flex items-center gap-2">\n  <Avatar size={32} alt="Alan" />\n  <h2>Alan Chen</h2>\n</div>'
expect_silent "R3-9. 不在列裡的單獨 <Avatar>(個人頁標頭)→ 放行(情境判斷不歸本條)"
run_hook "$APP_FILE" $'<DropdownMenuItem onSelect={a}>指派</DropdownMenuItem>\n<AvatarGroup><Avatar alt="A" /></AvatarGroup>'
expect_silent "R3-10. 列結束之後的 <Avatar>(不在列裡)→ 放行"
run_hook "/repo/my-project/packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx" $'<ItemPrefix align={align}><Avatar size={px} {...props} /></ItemPrefix>'
expect_silent "R3-11. DS 元件實作(ItemAvatar 本身)→ 放行"
run_hook "$APP_FILE" $'{/* @row-avatar-ok: 品牌規定這一列用 32 的方形頭像 */}\n<DropdownMenuItem>\n  <Avatar size={32} shape="square" alt="Acme" />\n</DropdownMenuItem>'
expect_silent "R3-12. 上一行附理由的 @row-avatar-ok → 放行"
run_hook "$APP_FILE" $'{/* @row-avatar-ok: */}\n<DropdownMenuItem>\n  <Avatar size={32} alt="Acme" />\n</DropdownMenuItem>'
expect_block "R3-13. 空理由的 @row-avatar-ok → 照擋" "$R3_NEEDLE"
run_hook "$APP_FILE" $'<DropdownMenuItem>\n  <Avatar size={20} alt="Alan" />\n</DropdownMenuItem>' "content" "Write" "PreToolUse" "GOVERNANCE_BYPASS_ROW_RAW_AVATAR=1"
expect_block "R3-14. r3 沒有整條略過的環境變數,設了也照擋;例外只走 @row-avatar-ok" "$R3_NEEDLE" "GOVERNANCE_BYPASS_ROW_RAW_AVATAR"

# 字串裡的 /* 不是註解開頭(遮罩用 lib/_comment_mask.sh):accept="image/*" 後面的程式照判,配只差那個字的對照
STAR_TAIL=$'\nexport const x = 1 /* 說明 */'
run_hook "$APP_FILE" $'<SidebarHeader>\n  <input accept="image/png" />\n  <ItemAvatar alt="A" />\n</SidebarHeader>'"$STAR_TAIL"
expect_block "M-1. r1:accept=image/png → 擋(對照)" "$R1_NEEDLE"
run_hook "$APP_FILE" $'<SidebarHeader>\n  <input accept="image/*" />\n  <ItemAvatar alt="A" />\n</SidebarHeader>'"$STAR_TAIL"
expect_block "M-2. r1:accept=image/* → 照擋" "$R1_NEEDLE"
run_hook "$APP_FILE" $'<input accept="image/*" />\n<DropdownMenuItem>\n  <Avatar size={20} alt="A" />\n</DropdownMenuItem>'"$STAR_TAIL"
expect_block "M-3. r3:accept=image/* → 照擋" "$R3_NEEDLE"
run_hook "$APP_FILE" $'<SidebarHeader>\n  <input accept="image/*" />\n  {/* 不要用 <ItemAvatar /> */}\n  <Avatar size={24} alt="A" />\n</SidebarHeader>'"$STAR_TAIL"
expect_silent "M-4. 真的寫在註解裡的 <ItemAvatar> → 放行(另一面)"
run_hook "$APP_FILE" $'<input accept="image/*" />\n{/* @row-avatar-ok: 品牌規定\n    這一列用方形頭像 */}\n<DropdownMenuItem>\n  <Avatar size={32} alt="A" />\n</DropdownMenuItem>'
expect_silent "M-5. 跨行的 @row-avatar-ok 註解緊接在列上方 → 放行"
run_hook "$APP_FILE" $'const u = 1 // 只收 image/*\n<SidebarHeader>\n  <ItemAvatar alt="A" />\n</SidebarHeader>'"$STAR_TAIL"
expect_block "M-6. 行尾 // 註解裡的 /* 不會吃掉後面的程式 → 照擋" "$R1_NEEDLE"
# 同一份來源，三條同時命中，按原順序逐一回報。只啟動一次判讀，不得因第一條違規就停。
TRIPLE_DRIFT="$BOTH_DRIFT"$'\n'"$R3_ASCHILD_RAW"
TRACE_BIN="$TMP_DIR/trace-bin"
mkdir -p "$TRACE_BIN"
cat >"$TRACE_BIN/python3" <<'TRACE'
#!/bin/sh
printf 'scan\n' >>"$SCANS"
exec "$REAL_PYTHON" "$@"
TRACE
chmod +x "$TRACE_BIN/python3"
run_hook "$APP_FILE" "$TRIPLE_DRIFT" "content" "Write" "PreToolUse" \
  PATH="$TRACE_BIN:$PATH" REAL_PYTHON="$(command -v python3)" SCANS="$TMP_DIR/scans"
if [ "$EXIT" = 2 ] && [ "$(cat "$TMP_DIR/scans")" = scan ] && \
   [[ "$STDERR_TEXT" == *"$R1_NEEDLE"*"$R2_NEEDLE"*"$R3_NEEDLE"* ]]; then
  echo "  PASS  C-8. 三條同中，單次判讀，依序回報"
  PASS=$((PASS+1))
else
  echo "  FAIL  C-8. 單次判讀或回報順序不符"
  record_fail "C-8. 單次判讀或回報順序不符"
fi
# r1/r3 擦去註解，r2 讀原文。共用程序不能混用它們的判斷依據。
run_hook "$APP_FILE" "/* $TRIPLE_DRIFT */"
if [ "$EXIT" = 2 ] && ! has_needle "$R1_NEEDLE" && has_needle "$R2_NEEDLE" && ! has_needle "$R3_NEEDLE"; then
  echo "  PASS  C-9. 三條的註解處理彼此獨立"
  PASS=$((PASS+1))
else
  echo "  FAIL  C-9. 註解處理不符"
  record_fail "C-9. 註解處理不符"
fi
# 就算判讀程序退出碼為 0，缺少任一欄也不能放行。
printf '#!/bin/sh\ncat >/dev/null\nprintf "0 0\\n"\n' >"$POISON_BIN/python3"
run_hook "$APP_FILE" "$TRIPLE_DRIFT" "content" "Write" "PreToolUse" PATH="$POISON_BIN:$PATH"
expect_integrity "C-10. 判讀結果少一欄 → GOVERNANCE_INTEGRITY exit 70"

# 對照組(M32):弄壞 r3 的列清單 → R3-1 的寫法要放行(證明 R3-1 會紅)。副本放在暫存目錄、帶上 lib,不寫進 repo。
BROKEN_R3="$TMP_DIR/broken-r3/hooks"; mkdir -p "$BROKEN_R3/lib"
cp "$SCRIPT_DIR/../lib/"* "$BROKEN_R3/lib/" 2>/dev/null; cp "$SCRIPT_DIR/../_log-fire.sh" "$BROKEN_R3/" 2>/dev/null
sed -e 's/^ROW = ("SidebarMenuButton", "TreeItem", "MenuItem", "DropdownMenuItem", "DropdownMenuCheckboxItem",$/ROW = ("__none__",/' \
    -e 's/^       "DropdownMenuRadioItem", "CommandItem", "ContextMenuItem", "ItemPrefix")$/)/' "$HOOK" >"$BROKEN_R3/check_sidebar_avatar_canonical.sh"
if grep -q '^ROW = ("__none__",$' "$BROKEN_R3/check_sidebar_avatar_canonical.sh"; then
  SAVED_HOOK="$HOOK"; HOOK="$BROKEN_R3/check_sidebar_avatar_canonical.sh"
  run_hook "$USER_FOOTER" "$R3_ASCHILD_RAW"
  expect_silent "R3-16. 對照組:列清單清空 → R3-1 的寫法放行(證明 R3-1 會紅)"
  HOOK="$SAVED_HOOK"
else
  echo "  FAIL  R3-16. 對照組沒改到列清單(ROW 那兩行改寫了?)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - R3-16"
fi
echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
