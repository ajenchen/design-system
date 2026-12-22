#!/bin/bash
# check_sidebar_avatar_canonical.sh — PreToolUse Edit/Write 攔 Sidebar 裡頭像的三種擺錯(P0 BLOCKER ×3)
#
# 2026-11-18 prune merge(knowledge-prune H-M3;hook 58→57):兩支姐妹 hook 合成一支,仍然出貨給 consumer
#   (fork 分類 SHIP_AS_IS —— 不併進 chrome_header_dispatcher.sh,那支是 DROP,併進去 consumer 就沒人擋)。
#   r1_chrome_header_avatar = 原 check_chrome_header_avatar_canonical.sh(規則、escape、exit 2、訊息逐字搬入)
#   r2_menu_button_wrap     = 原 check_sidebar_menu_button_implicit_wrap.sh(規則、escape、exit 2、訊息逐字搬入)
#   逐處豁免(2026-11-27 r72;以前兩條只有 env 出口,CI 重播不帶 env = 產品在 CI 完全沒有出口):
#     r1 `@chrome-header-avatar-ok: <理由>`、r2 `@sidebar-menu-button-wrap-ok: <理由>`,寫在該區塊內或它開頭的上一行;
#     冒號後要有理由,空理由照擋。依據:user 2026-11-27 model2 留言(交接資料夾 notes/decisions/morning-151-answers.md)。
#   兩條共用同一份事件 / matcher / *.tsx 篩選(原兩支本來就相同);各自的 bypass 只放行自己那條。
#   兩條都中 → 兩則訊息都印、exit 2;任一條的 parser 失敗 → GOVERNANCE_INTEGRITY exit 70(與原兩支相同)。
#
# ── r1:SidebarHeader 內禁 ItemAvatar(2026-05-27)──
# Per user 2026-05-27 抓 UserFooter vertical stack drift + codex collab Step 4 cite battle:
#   header-canonical.spec.md「4.5 Chrome header avatar SSOT」+ sidebar.spec.md「不隨 item size variant 變」「Chrome 內容的約束」+ item-anatomy.spec.md「Avatar 尺寸選擇」的「Scope 例外:Chrome header 不是 row context」明文:
#   「Chrome header 不是 row context → 必 raw <Avatar size={24}>,禁 <ItemAvatar>(會誤啟動 row anatomy lookup)」
# Detection:`<SidebarHeader>` block 內含 `<ItemAvatar`(允許 SidebarFooter 內 ItemAvatar — footer 是 SidebarMenu row context)
# 2026-06-11 R2 held-item #9:strip 註解再 match — `9935caf9:apps/template/src/App.tsx:57`(當時位置)canonical citation
# 註解({/* ... 禁用 <ItemAvatar> ... */})在 SidebarHeader block 內被當真 JSX 誤發 P0(code 實際正確
# 用 raw <Avatar size={24}>)。Strip 順序:JSX comment {/* */} → block comment /* */ → 行首 // 整行
# (不 strip 行內 //,避免 mutilate https:// URL — 對齊 check_story_invariants.sh R9 idiom)。
#
# ── r2:SidebarMenuButton 沒 asChild 卻包著 Avatar(2026-05-27)──
# Per user 2026-05-27 抓 UserFooter Avatar 垂直 stack drift:
#   SidebarMenuButton(sidebar.tsx L1036-1043)在沒 asChild 時把所有 children 塞進 <ItemLabel> 單一 span,
#   Avatar + text-span 都在同 span 內 → 強迫垂直堆疊。
# Canonical:含 Avatar/ItemAvatar/icon prefix 的 SidebarMenuButton 必用 asChild + 單一 wrapper
#   (互動觸發行 <button type="button">,如 UserFooter 帳號選單;純展示 row <div role="group">),
#   per sidebar.tsx#SidebarMenuButton docblock:「asChild 的 consumer 自行放 icon + label」+ DS canonical
#   sidebar.stories.tsx#UserFooter 範例。
# Detection:`<SidebarMenuButton ...>` (no asChild) ... `<ItemAvatar` or `<Avatar` inside → BLOCKER
#   ALLOW:`<SidebarMenuButton startIcon={X}>label</SidebarMenuButton>`(用 startIcon prop 不 wrap)
#   ALLOW:`<SidebarMenuButton asChild>...</SidebarMenuButton>`(consumer 自管 layout)
#   (r2 原本就不 strip 註解,逐字保留;是否補 strip 不在本次合併範圍)
#
# Scope:
#   - packages/design-system/src/components/Sidebar/**.tsx + **.stories.tsx
#   - apps/**.tsx (consumer)
#   - node_modules/@qijenchen/design-system/**(禁改 — block_prototype_imports 已攔)
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#4.5 Chrome header avatar SSOT 「**禁用 `<ItemAvatar>`**(會誤啟動 row anatomy lookup)」 sha:0e39538654ed
# @implements-reviewed 2026-12-20: 4.5 段把 CHROME_HEADER_AVATAR_PX 對外匯出(BL-028),JS 端、必用 raw、帳號入口、Sync invariant 幾句的寫法從字面值 24 改成讀這個名字(值仍 24)(例:「必用 raw `<Avatar size={CHROME_HEADER_AVATAR_PX}>`」取代「必用 raw `<Avatar size={24}>`」);本 hook 判的是 SidebarHeader 內不准 ItemAvatar、SidebarMenuButton 沒 asChild 不准包頭像,兩條都不看 Avatar 的 size 怎麼寫,本檔引的那一句一字未改,判定不用改
# @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#Avatar 尺寸選擇 「更不要硬寫 `<Avatar size={N} />`」 sha:e208d5314028
# @implements-reviewed 2026-12-20: header-canonical.spec.md 4.5 那條宣告的引文縮成本檔真正擋的那句「**禁用 `<ItemAvatar>`**(會誤啟動 row anatomy lookup)」(r1:SidebarHeader 內出現 ItemAvatar → exit 2);原引文「chrome header 內 avatar 用 **raw `<Avatar size={24}>`**,**不用 `<ItemAvatar>`**」裡的尺寸 24 本檔不看(SidebarHeader 內放 `<Avatar size={32}>` 也 exit 0,2026-12-20 規格核對再驗實測),由 AI 在 chrome header 放頭像時照做;段落沒變,判定與測試不用改
# @implements-reviewed 2026-12-19: 這段只改「**列裡怎麼放頭像和圖示**(Sidebar / SelectMenu / TreeView / Combobox / Menu 這些清單元件裡面,以及以零件自組的列):用 `<ItemAvatar>` / `<ItemIcon>`,**不要** `import { AVATAR_SIZE }` 自己查表,更不要硬寫 `<Avatar size={N} />`(列元素裡直接寫 `<Avatar` 的固定寫法由 `check_sidebar_avatar_canonical.sh` r3 擋,範例與使用端都查;其餘要看情境的由 `/product-ui-audit` 判)。」的括號(機械面從「現無機械閘,靠 review」改成指本 hook r3 與 /product-ui-audit),規則本身沒變;r3 就是本 PR 為這句加的判定
# @implements-reviewed 2026-12-12: 段內「列裡怎麼放頭像和圖示」是死段名指標改指現行段名 / 搬家後的檔(BL-378 段落層死連結清理),規則沒改,判定不用改
# @implements-reviewed 2026-12-09: 4.5 段改了出處(舊版「per user directive」改成「AI 建議、user 採納」)與世界級對照(換成有原始碼出處的三家),並記 user 2026-12-08 定兩種密度都維持 24(新加「頭像不跟:兩種密度都是 24」;規格核對後 :81 再補判讀「讀為定案」、看過的對照收窄成「三家帳號頭像尺寸的對照」,BL-361);本 hook 判的是 SidebarHeader 內不准 ItemAvatar(該用 raw Avatar size={24}),尺寸與規則都沒變,判定不用改
# @implements-reviewed 2026-12-09: 4.5 段「Sync invariant」讀常數的清單加了 AccountMenu「觸發鈕寬高與裡面的 Avatar」與「AgentPanel 標頭左側的 AgentLogo」(稽核 L-39,drift6;兩處改讀 CHROME_HEADER_AVATAR_PX,值仍 24);本 hook 判的是 SidebarHeader 內不准 ItemAvatar,尺寸與規則都沒變,判定不用改
# @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#Chrome 內容的約束 「chrome header 不是 row context → 不該用 `<ItemAvatar>`」 sha:6ba9f41fec2b
# @implements-reviewed 2026-12-20: 新宣告(0.1.0-beta.168 BL-269「改到就要判」):本檔 r1 早已擋這一句(SidebarHeader 內出現 `<ItemAvatar` → exit 2),只補宣告;同段「consumer 用 **raw `<Avatar size={24}>`**」的尺寸 24 本檔不看(SidebarHeader 內放 `<Avatar size={32}>` 也 exit 0,2026-12-20 規格核對再驗實測),由 AI 照做、列 textOnlyRules rest;判定與測試不用改

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}

set -uo pipefail
governance_hook_load_input content
governance_hook_require_commands python3
TOOL=$HOOK_KEY
FILE_PATH=$HOOK_FILE
EVENT=$HOOK_EVENT
NEW=$HOOK_CONTENT

[ "$EVENT" != "PreToolUse" ] && exit 0
case "$TOOL" in Edit|Write|MultiEdit) ;; *) exit 0 ;; esac
# @replay-path-suffixes: .tsx
case "$FILE_PATH" in *.tsx) ;; *) exit 0 ;; esac
case "$FILE_PATH" in *.test.tsx|*.spec.md) exit 0 ;; esac
# 三條規則都要有 <Avatar 或 <ItemAvatar 才成立(重播的內容預篩宣告,BL-626,scripts/lib/replay-path-scope.mjs)
# @replay-content-any: <Avatar <ItemAvatar
case "$NEW" in *'<Avatar'*|*'<ItemAvatar'*) ;; *) exit 0 ;; esac

REL=${FILE_PATH#"$GOVERNANCE_PROJECT_DIR"/}

# 記一筆 bypass(audit-logged;與原兩支同格式、同 event 名)
log_bypass() {
  if STATE_DIR="$(governance_runtime_state_dir 2>/dev/null)"; then
    mkdir -p "$STATE_DIR" 2>/dev/null
    jq -nc --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" --arg file "$FILE_PATH" --arg event "$1" \
      '{ts:$ts,event:$event,file:$file}' >> "$STATE_DIR/governance-bypass.jsonl" 2>/dev/null || true
  fi
}

BLOCKED=0

# BL-626:同一份原文只讀一次。三個函式各自判定，r1 / r3 分開處理註解與豁免，r2 仍讀原文。
# 不因第一處違規中斷後兩條規則。DS 內部實作仍只跑前兩條，範例三條都跑。
scan_row=1
case "$REL" in
  packages/design-system/src/*.stories.tsx|*/packages/design-system/src/*.stories.tsx) ;;
  packages/design-system/src/*|*/packages/design-system/src/*) scan_row=0 ;;
esac
avatar_hits=$(printf '%s' "$NEW" | python3 -S -c '
import re
import sys

ROW = ("SidebarMenuButton", "TreeItem", "MenuItem", "DropdownMenuItem", "DropdownMenuCheckboxItem",
       "DropdownMenuRadioItem", "CommandItem", "ContextMenuItem", "ItemPrefix")

def chrome_header(content):
    # 逐處豁免(2026-11-27 r72):該 SidebarHeader 區塊內、或它開頭那一行的上一行,寫 `@chrome-header-avatar-ok: <理由>`
    #(冒號後要有理由;空理由不算)。含豁免的註解先換成記號再剝註解,記號留在原位置判斷屬於哪一個區塊。
    exempt = re.compile(r"@chrome-header-avatar-ok:[ \t]*(?!\*/|-->)\S")
    SENTINEL = "\x00EXEMPT\x00"
    def strip(match):
        return SENTINEL if exempt.search(match.group(0)) else ""
    # Strip comments(citation 註解含 <ItemAvatar> 字樣不是 drift)
    content = re.sub(r"\{/\*.*?\*/\}", strip, content, flags=re.DOTALL)
    content = re.sub(r"/\*.*?\*/", strip, content, flags=re.DOTALL)
    content = re.sub(r"(?m)^[ \t]*//.*$", strip, content)
    # Find SidebarHeader blocks(opening tag → closing tag,non-greedy)
    for found in re.finditer(r"<SidebarHeader[^>]*>.*?</SidebarHeader>", content, re.DOTALL):
        block = found.group(0)
        if not re.search(r"<ItemAvatar\b", block):
            continue
        opening_line = content.rfind("\n", 0, found.start())
        previous_line = content.rfind("\n", 0, opening_line) if opening_line > 0 else -1
        scope = content[previous_line + 1:found.end()]
        if SENTINEL in scope or exempt.search(scope):
            continue
        return True

def menu_button(content):
    # 逐處豁免(2026-11-27 r72):該 SidebarMenuButton 區塊內、或它開頭那一行的上一行,寫
    # `@sidebar-menu-button-wrap-ok: <理由>`(冒號後要有理由;空理由不算)。
    exempt = re.compile(r"@sidebar-menu-button-wrap-ok:[ \t]*(?!\*/|-->)\S")
    # Find SidebarMenuButton blocks(opening tag → closing tag,non-greedy multiline)
    # match opening `<SidebarMenuButton ...>` capture full open tag
    for m in re.finditer(r"<SidebarMenuButton\b([^>]*)>(.*?)</SidebarMenuButton>", content, re.DOTALL):
        open_tag, body = m.group(1), m.group(2)
        # Skip if asChild present
        if re.search(r"\basChild\b", open_tag):
            continue
        # Drift = body 含 <ItemAvatar 或 <Avatar(both = avatar prefix)
        if re.search(r"<(ItemAvatar|Avatar)\b", body):
            opening_line = content.rfind("\n", 0, m.start())
            previous_line = content.rfind("\n", 0, opening_line) if opening_line > 0 else -1
            if exempt.search(content[previous_line + 1:m.end()]):
                continue
            return True

def raw_row(content):
    exempt = re.compile(r"@row-avatar-ok:[ \t]*(?!\*/|-->)\S")
    SENTINEL = "\x00EXEMPT\x00"
    def strip(match):
        return SENTINEL if exempt.search(match.group(0)) else ""
    content = re.sub(r"\{/\*.*?\*/\}", strip, content, flags=re.DOTALL)
    content = re.sub(r"/\*.*?\*/", strip, content, flags=re.DOTALL)
    content = re.sub(r"(?m)^[ \t]*//.*$", strip, content)
    RAW = re.compile(r"<Avatar\b")
    headers = [(m.start(), m.end()) for m in re.finditer(r"<SidebarHeader\b.*?</SidebarHeader>", content, re.DOTALL)]
    def open_tag_end(start):
        depth, i = 0, start
        while i < len(content):
            ch = content[i]
            if ch == "{": depth += 1
            elif ch == "}": depth -= 1
            elif ch == ">" and depth == 0: return i
            i += 1
        return -1
    for m in re.finditer(r"<(" + "|".join(ROW) + r")\b", content):
        name, start = m.group(1), m.start()
        if any(a <= start < b for a, b in headers):
            continue
        end = open_tag_end(m.end())
        if end < 0:
            continue
        attrs = content[m.end():end]
        self_closing = attrs.rstrip().endswith("/")
        if name == "SidebarMenuButton" and not re.search(r"\basChild\b", attrs):
            continue
        hit = RAW.search(attrs)
        block_end = end
        if not hit and not self_closing:
            close = content.find("</" + name + ">", end)
            if close > 0:
                hit = RAW.search(content, end, close)
                block_end = close
        if not hit:
            continue
        opening_line = content.rfind("\n", 0, start)
        previous_line = content.rfind("\n", 0, opening_line) if opening_line > 0 else -1
        if SENTINEL in content[previous_line + 1:block_end] or exempt.search(content[previous_line + 1:block_end]):
            continue
        return name

source = sys.stdin.buffer.read().decode("utf-8", "replace")
header_hit = chrome_header(source)
wrap_hit = menu_button(source)
row_hit = raw_row(source) if sys.argv[1] == "1" else None
print(int(bool(header_hit)), int(bool(wrap_hit)), row_hit or "-")
' "$scan_row" 2>/dev/null) || governance_hook_integrity_fail 'sidebar avatar parser failed'
# 輸出缺欄或失敗不得當成零命中。
avatar_result='^([01]) ([01]) (-|[A-Za-z][A-Za-z0-9]*)$'
[[ "$avatar_hits" =~ $avatar_result ]] || governance_hook_integrity_fail 'invalid sidebar avatar parser output'
header_hit=${BASH_REMATCH[1]}
wrap_hit=${BASH_REMATCH[2]}
row_hit=${BASH_REMATCH[3]}

# ── r1_chrome_header_avatar ──
r1_chrome_header_avatar() {
  [ "$header_hit" = 1 ] || return 0

  # Override env var
  if [ "${GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR:-0}" = "1" ]; then
    log_bypass chrome-header-avatar-bypass
    return 0
  fi

  cat >&2 <<EOF
🚨 Chrome header avatar canonical violation(per user 2026-05-27 抓 + codex collab cite battle):

📁 File: $REL
🔍 偵測:<SidebarHeader> block 內含 <ItemAvatar>(禁用)

Canonical citation:
  - header-canonical.spec.md「4.5 Chrome header avatar SSOT」:「Chrome header 不是 row context → 必用 raw <Avatar size={24}>,禁用 <ItemAvatar>(會誤啟動 row anatomy lookup)」
  - sidebar.spec.md「不隨 item size variant 變」「Chrome 內容的約束」:「consumer 用 raw <Avatar size={24}>(chrome header 不是 row context → 不該用 <ItemAvatar>)」
  - item-anatomy.spec.md「Avatar 尺寸選擇」的「Scope 例外:Chrome header 不是 row context」:「ItemAvatar scope = row context only;Chrome header 有自己的 canonical = raw <Avatar size={24}>」

修法(per DS canonical):
  ❌ <SidebarHeader>
       <ItemAvatar alt="..." shape="square" color="..." solid />
       <span>brand</span>
     </SidebarHeader>

  ✅ <SidebarHeader>
       <Avatar size={24} shape="square" color="..." solid alt="..." />
       <span className="text-body-lg font-medium truncate">brand</span>
     </SidebarHeader>

注意:SidebarFooter 內 ItemAvatar OK(footer 是 SidebarMenu row context)。本 hook 只攔 SidebarHeader。

有合理理由要例外:在該 <SidebarHeader> 區塊內或它上一行寫 {/* @chrome-header-avatar-ok: <理由> */}
  (理由必填、寫這一處為什麼要例外;不必等 DS 同意,DS 會定期看豁免清單補情境;CI 重播也認)。
Bypass(只在本機寫入當下有效,CI 重播不認):GOVERNANCE_BYPASS_CHROME_HEADER_AVATAR=1 env var(audit-logged)。
EOF
  # 2026-05-31:exit 0 → exit 2(folded-hook-audit:原宣稱 BLOCKER 但 exit 0 = 假 enforcement;
  # chrome-header avatar 是 SSOT canonical [feedback_ssot_mechanical_p0_not_p1 = 必 P0 BLOCK],
  # verified clean on 現有 canonical sidebar code + 有 env escape 兜 false-positive)。
  BLOCKED=1
}

# ── r2_menu_button_wrap ──
r2_menu_button_wrap() {
  [ "$wrap_hit" = 1 ] || return 0

  # Override env(audit-logged)
  if [ "${GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP:-0}" = "1" ]; then
    log_bypass sidebar-menu-button-wrap-bypass
    return 0
  fi

  cat >&2 <<'EOF'
🚨 SidebarMenuButton implicit-wrap canonical violation(per user 2026-05-27 UserFooter 垂直 stack 事件):

🔍 偵測:SidebarMenuButton 內含 ItemAvatar 或 Avatar 但 **無 asChild**

⚠️ 後果(per sidebar.tsx#SidebarMenuButton source code):
  SidebarMenuButton 沒 asChild → children 全塞進 ItemLabel(單 span)
  → Avatar + text 在同 span 內 → 強迫垂直堆疊(user 抓的 bug)

修法(per DS canonical sidebar.stories.tsx#UserFooter):

  ❌ SidebarMenuButton id="..." 直接放 ItemAvatar + span 為 children

  ✅ SidebarMenuButton asChild 包單一 wrapper 內含 ItemAvatar + span data-sidebar="menu-label" min-w-0 flex-1 truncate
     (wrapper:互動觸發行用 <button type="button">,如 UserFooter 帳號選單;純展示 row 用 <div role="group">)

Or use startIcon prop(自動 layout,不 wrap):
  ✅ SidebarMenuButton startIcon={SomeLucideIcon} 直接 children 為純文字

有合理理由要例外:在該 SidebarMenuButton 區塊內或它上一行寫 {/* @sidebar-menu-button-wrap-ok: <理由> */}
  (理由必填、寫這一處為什麼要例外;不必等 DS 同意,DS 會定期看豁免清單補情境;CI 重播也認)。
Bypass(只在本機寫入當下有效,CI 重播不認):GOVERNANCE_BYPASS_SIDEBAR_MENU_BUTTON_WRAP=1 env var(audit-logged)。

Citation:
  - packages/design-system/src/components/Sidebar/sidebar.tsx#SidebarMenuButton(asChild docblock)
  - packages/design-system/src/components/Sidebar/sidebar.stories.tsx UserFooter(canonical;帳號選單觸發行)
EOF
  # 2026-05-31:exit 0 → exit 2(folded-hook-audit:原宣稱 BLOCKER 但 exit 0 = 假 enforcement;
  # SidebarMenuButton implicit-wrap 是 SSOT canonical,verified clean on 現有 sidebar code + 有 env escape)。
  BLOCKED=1
}

# ── r3_row_raw_avatar(2026-12-19 BL-714 (a),failure-class-registry.json avatar-anatomy-misuse 的機械半邊 row-raw-avatar)──
# 規格:item-anatomy.spec.md「Avatar 尺寸選擇」—— 列裡的頭像用 <ItemAvatar>(或 PersonValue),不硬寫 <Avatar size={N} />。
# 判的是固定寫法(看文字判得出):清單元件的列(SidebarMenuButton asChild / TreeItem / MenuItem / DropdownMenu*Item /
# CommandItem / ContextMenuItem)與以零件自組的列(<ItemPrefix>)的子節點或屬性(startContent={<Avatar …/>})裡出現 raw <Avatar>。
# 不判:SidebarHeader 內(chrome header 不是列,規格要 raw <Avatar size={24}>,r1 管)、SidebarMenuButton 沒 asChild(r2 管)、
# Avatar 單獨用的合法場景(不在上述列裡 → 本條不看;該不該走 ItemAvatar 的情境判斷由 product-ui-audit 逐類判接手 ——
# 產品改到畫面檔時,出貨的 check_fork_product_quality.sh 在結束前要綁這次改動的收據,failure-class-registry.json avatar-anatomy-misuse)、
# DS 自己的元件實作(packages/design-system/src 底下、不是 *.stories.tsx:ItemAvatar / PersonValue 本身就是 ItemPrefix 包 Avatar)。
# 實測(2026-12-19,repo 全部 git 追蹤的 *.tsx):命中只有 3 處,全在 DS 實作 / 刻意對照組(item-anatomy.tsx、person-display.tsx、
# DataTable/_first-line-fixture.tsx 的 @item-gap-exempt 對照組)→ 上面那條範圍排除;範例(*.stories.tsx)與 apps/** 0 處。
r3_row_raw_avatar() {
  local found="$row_hit"
  [ "$found" = "-" ] && return 0
  if [ "${GOVERNANCE_BYPASS_ROW_RAW_AVATAR:-0}" = "1" ]; then
    log_bypass row-raw-avatar-bypass
    return 0
  fi
  cat >&2 <<EOF
🚨 列裡直接寫 <Avatar>(row-raw-avatar;failure-class-registry.json avatar-anatomy-misuse 的機械半邊):

📁 File: $REL
🔍 偵測:<$found> 這一列裡出現 raw <Avatar>(子節點或 startContent 屬性)

規格:item-anatomy.spec.md「Avatar 尺寸選擇」—— 列裡的頭像用 <ItemAvatar>(讀這一列的尺寸自動查表、外面自動包 ItemPrefix),
  人物用 PersonValue / MenuItem 的 avatar prop;不要硬寫 <Avatar size={N} />、不要自己 import AVATAR_SIZE 查表
  (硬寫的尺寸在別的列尺寸會錯、與文字第一行的對齊會跑掉)。

修法:
  ❌ <SidebarMenuButton asChild><button type="button"><Avatar size={24} alt="Alan" /><span>Alan</span></button></SidebarMenuButton>
  ✅ <SidebarMenuButton asChild><button type="button"><ItemAvatar alt="Alan" /><ItemLabel>Alan</ItemLabel></button></SidebarMenuButton>
  ❌ <MenuItem startContent={<Avatar size={20} alt="Alan" />}>Alan</MenuItem>
  ✅ <MenuItem avatar={{ alt: "Alan" }}>Alan</MenuItem>

不在本條範圍:SidebarHeader 內的頭像(chrome header 不是列,規格要 raw <Avatar size={24}>)。
有合理理由要例外:在該列的區塊內或它上一行寫 {/* @row-avatar-ok: <理由> */}(理由必填;CI 重播也認)。
Bypass(只在本機寫入當下有效,CI 重播不認):GOVERNANCE_BYPASS_ROW_RAW_AVATAR=1 env var(audit-logged)。
EOF
  BLOCKED=1
}

r1_chrome_header_avatar
r2_menu_button_wrap
r3_row_raw_avatar

[ "$BLOCKED" = "1" ] && exit 2
exit 0
