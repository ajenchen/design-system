#!/bin/bash
# check_tabs_content_chrome_body_double_gap.sh — P0 BLOCKER(overlay-body layout-space guardian,2 checks)
#
# **Check 1**(tabs double-gap):`<TabsContent>` 被放進 chrome scroll body(`<DialogBody>` /
#   `<SheetBody>` / `<SurfaceBody>`)內卻沒 `mt-0` override → 雙重 gap owner。
# **Check 2**(overlay-body fixed macro gap,2026-07-01 Sheet gap-4 錨例):浮層 body 自身 className
#   用固定 `gap-[4-9]`(macro)而非 layout-space token → lg density 不縮放,drift。詳見下方 Check 2 段。
#
# 兩者同屬「overlay-body layout-space 合規」domain,折進一 hook(不增 hook 數)。
#
# Root invariant(item-anatomy.spec.md「垂直 padding 歸屬」+ layoutSpace.spec.md
# 規則 2「Header → element = 單一 tight」):兩元素之間的 gap 只能有一個 owner。
# - DialogBody/SheetBody/SurfaceBody 內層 padded div 已用 `pt-/py-[var(--layout-space-tight)]`
#   擁有 header→content 的 chrome gap。
# - TabsContent 預設帶 `mt-[var(--layout-space-tight)]`(tabs.tsx,為「緊接 tab bar 下方」而設)。
# - tabsSlot composition 把 tab bar 抬進 header,TabsContent 留在 body → 兩 owner 疊加 =
#   雙重 tight(md 24 / lg 32)。修法 = chrome body 內的 TabsContent 加 `className="mt-0"`
#   把 ownership 轉移給 body(對齊 AppShell 前例 app-shell.stories.tsx + Carbon/Radix「panel
#   單一 owner」benchmark)。
#
# Anchor:2026-07-01 user 在「專案設定」Dialog(dialog.stories.tsx WithTabsInHeader)DevTools
#   抓到「專案名稱」上方兩個 --layout-space-tight。歷次稽核漏抓,因既有
#   check_layout_space_magic_numbers.sh **明確 skip packages/design-system/src/**(該 hook L34)。
#   本 hook **反轉 scope** 專掃 DS src + apps composition,補該盲區。
#
# Scope:只掃 packages/design-system/src/** + apps/** 的 .tsx(含 .stories.tsx)。
# Level:P0 BLOCKER exit 2(layout-space SSOT 一律 P0,非 P1 WARN — per
#   feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27)。窄 gate(必同時含 chrome body + TabsContent)
#   控 false-positive。Escape:`// @tabs-content-gap-ok: <rationale>`(同行或前一註解行)。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/src/components/Tabs/tabs.spec.md#焦點框不壓字 「此時 TabsContent **必 `className="mt-0"`** 把 ownership 轉」 sha:d5fcbc3d5b11
# @implements-reviewed 2026-12-18: 「焦點框不壓字」段補一句不貼邊放法的捲動邊界(BL-651):本 hook 只管頁首 chrome 下 TabsContent 的 mt-0,宣告的那一句一字未改,判定不用改
# @implements-reviewed 2026-12-17: 只把頁首注入給 menu 模式捲動容器的 CSS 變數名 `--tabs-inset` 改成 `--tab-inset`(token 分類表登記、開頭照主人 Tabs 的 --tab-;BL-632 合回後 token-creation-invariant C1 / C2 紅),注入對象、值與幾何都不變,本檔判定不用改
# @implements-reviewed 2026-12-17: 「header 注入的內距加在哪一層」之後新增一段「溢出模式的捲動區撐到邊、兩端內距放進捲動內容」(BL-632:menu 模式捲動區撐到 header 邊與 ⌄),只管分頁列橫向幾何;本檔管的 TabsContent 在 chrome body 裡 mt-0 那一句一字未改,判定不用改
# @implements-reviewed 2026-12-12: 「TabsContent 與 TabsList 間距」那一句的括號改成「兩處 Empty 都靠上、上下各 2 × bottom」(右側面板由置中改靠上);不給上外距的範圍與本檔引用那一句一字未改,判定不用改
# @implements-reviewed 2026-12-12: 規格核對必修 2 —— 不給上外距那一句收窄成「DS 自己擺空狀態的兩處,面板裡只有一個沒傳 `placement` 的 Empty 時不給上外距」(自己寫的卡片裡與有傳 placement 的照舊給);本檔管的「TabsContent 在 chrome body 裡必寫 mt-0」那一句一字未改,判定不用改
# @implements-reviewed 2026-12-17: 「焦點框不壓字」段補兩句(BL-632 同族:表格「溢出模式的捲動容器」列寫 scroll 模式預留寬 = 箭頭實際寬 + 4;「溢出模式的捲動區撐到邊」段尾加「遮罩兩端的全透明段只留捲動容器推到容器外的那一段」),TabsContent 與 TabsList 間距那一句一字未改,本 hook 判定不用改
# @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#該用 token 「**核心**:layout-space token(density-scaling)只管 **macro 結構間距**」 sha:07dceb13de8c
# @implements-reviewed 2026-12-22: layoutSpace 的「機械強制」段只補兩句(一排 Tag 也認得;`.css` 用同一份判定),本檔引用的那一句一字未改,判定不用改

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}
# 產品登記過的共用層(BL-153)的判定住 lib/_provider_paths.sh governance_in_shared_workspace
source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: shared-workspace resolver unavailable\n' >&2
  exit 70
}

set -uo pipefail

governance_hook_load_input metadata-notebook
governance_hook_require_commands awk cat grep head python3 sed
TOOL=$HOOK_KEY

case "${TOOL:-}" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

FILE=$HOOK_FILE

# Scope:DS source + apps,.tsx only(INVERSE of check_layout_space_magic_numbers.sh 的 DS-src skip)
# 副檔名那一道也是重播預篩宣告(BL-152,scripts/lib/replay-path-scope.mjs)
# @replay-path-suffixes: .tsx
case "$FILE" in *.tsx) ;; *) exit 0 ;; esac
if ! governance_hook_grep_q 'tabs-body scope matcher failed' "$FILE" -qE '(packages/design-system/src/|/apps/|(^|/)apps/)' \
  && ! governance_in_shared_workspace "$FILE"; then exit 0; fi

# PostToolUse:file 已寫入磁碟,讀「完整檔」做 containment 分析(避免 hunk-only partial-edit 盲區 —
# 部分 edit 的 new_string 可能只含 TabsContent 行不含外層 DialogBody,window 分析會漏)。
FILE=$(governance_hook_project_file_path "$FILE" 2>/dev/null) \
  || governance_hook_integrity_fail 'tabs-body target escapes the project or crosses a symlink'
if [ -L "$FILE" ] || [ ! -f "$FILE" ] || [ ! -r "$FILE" ]; then
  governance_hook_integrity_fail 'tabs-body target is unavailable or unsafe'
fi
CONTENT=$(cat "$FILE" 2>/dev/null) || governance_hook_integrity_fail 'tabs-body target read failed'
CONTENT=$(governance_real_markers "$CONTENT")
[ -z "$CONTENT" ] && exit 0
# 每一條都要有 chrome body 元件才成立(重播的內容預篩宣告,BL-626,scripts/lib/replay-path-scope.mjs)
# @replay-content-any: DialogBody SheetBody SurfaceBody PopoverBody
case "$CONTENT" in *'DialogBody'*|*'SheetBody'*|*'SurfaceBody'*|*'PopoverBody'*) ;; *) exit 0 ;; esac

# Check 3 (b) 的包含關係判定(BL-318):印出落在 chrome body 裡的 <TabsList 行號,空 = 沒有。
#   用 read -d '' 收 heredoc(不放進 $(…):bash 3.2 解析 $(…) 裡 heredoc 的引號會出錯)。
TABS_IN_BODY_PY=''
IFS= read -r -d '' TABS_IN_BODY_PY <<'PY_TABS_IN_BODY'
import re
import sys

BODY_TAGS = ('DialogBody', 'SheetBody', 'SurfaceBody')


def mask_comments(text):
    """註解換成等長空白(保留換行與字串);JSX 的 {/* */} 一併遮掉。"""
    out = list(text)
    i, n = 0, len(text)
    while i < n:
        c = text[i]
        nxt = text[i + 1] if i + 1 < n else ''
        if c == '/' and nxt == '/':
            j = text.find('\n', i)
            j = n if j < 0 else j
            for k in range(i, j):
                out[k] = ' '
            i = j
            continue
        if c == '/' and nxt == '*':
            j = text.find('*/', i + 2)
            j = n if j < 0 else j + 2
            for k in range(i, j):
                if out[k] != '\n':
                    out[k] = ' '
            i = j
            continue
        if c in '\'"`':
            j = i + 1
            while j < n and text[j] != c:
                if text[j] == '\\':
                    j += 1
                elif c != '`' and text[j] == '\n':
                    break
                j += 1
            i = j + 1
            continue
        i += 1
    return ''.join(out)


def open_tag_end(text, start):
    """從 `<Name` 起找開標籤的 `>`(略過 {…} 運算式與字串);回 (結束位置, 是否自閉合)。"""
    depth, i, n = 0, start + 1, len(text)
    while i < n:
        c = text[i]
        if c in '\'"' and depth == 0:
            j = text.find(c, i + 1)
            i = n if j < 0 else j + 1
            continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth = max(0, depth - 1)
        elif c == '>' and depth == 0:
            return i + 1, text[i - 1] == '/'
        i += 1
    return n, False


def element_spans(text, name):
    """每個非自閉合 `<name …>` 到配對 `</name>` 的區間;找不到配對 → 到檔尾(保守)。"""
    spans = []
    tag = re.compile(r'<(/?)' + re.escape(name) + r'\b')
    for m in re.finditer(r'<' + re.escape(name) + r'\b', text):
        end, self_closing = open_tag_end(text, m.start())
        if self_closing:
            continue
        depth, pos, close_end = 1, end, len(text)
        for t in tag.finditer(text, end):
            if t.group(1):
                depth -= 1
                if depth == 0:
                    close_end = t.end()
                    break
            else:
                _, inner_self = open_tag_end(text, t.start())
                if not inner_self:
                    depth += 1
        spans.append((m.start(), close_end))
    return spans


def top_level_components(text):
    """頂層宣告的大寫名稱 → 宣告範圍(到下一個頂層宣告前);照行首判,寧可多算。"""
    decl = re.compile(r'^(?:export\s+)?(?:default\s+)?(?:const|let|var|function)\s+([A-Z][A-Za-z0-9_]*)', re.M)
    marks = [(m.start(), m.group(1)) for m in decl.finditer(text)]
    extents = {}
    for idx, (start, name) in enumerate(marks):
        end = marks[idx + 1][0] if idx + 1 < len(marks) else len(text)
        extents.setdefault(name, []).append((start, end))
    return extents


LOWER_DECL = re.compile(r'^([ \t]*)(?:export\s+)?(?:default\s+)?(?:const|let|var|function)\s+([a-z_$][\w$]*)', re.M)
CONTINUATION = (')', ']', '}', '</', '/>', '.', '?', ':', '&&', '||', '??', '+')


def mask_strings(text):
    """字串內容換成空白(保留引號與換行);只給找小寫名稱的引用用。"""
    out = list(text)
    i, n = 0, len(text)
    while i < n:
        c = text[i]
        if c in '\'"`':
            j = i + 1
            while j < n and text[j] != c:
                if text[j] == '\\':
                    j += 1
                elif c != '`' and text[j] == '\n':
                    break
                j += 1
            for k in range(i + 1, min(j, n)):
                if out[k] != '\n':
                    out[k] = ' '
            i = j + 1
            continue
        i += 1
    return ''.join(out)


def lower_declarations(text):
    """小寫名稱的宣告(變數 / 函式,任何縮排)→ [(名稱, 起點, 終點)]。
    終點 = 之後第一個縮排不深於宣告、而且不是接續行(收尾括號、`.`、`?`、`&&` …)的非空行。"""
    decls = []
    for m in LOWER_DECL.finditer(text):
        indent = len(m.group(1))
        end = len(text)
        pos = text.find('\n', m.end())
        while pos >= 0:
            line_start = pos + 1
            nl = text.find('\n', line_start)
            line = text[line_start:nl if nl >= 0 else len(text)]
            stripped = line.lstrip(' \t')
            if stripped and len(line) - len(stripped) <= indent and not stripped.startswith(CONTINUATION):
                end = line_start
                break
            pos = nl
        decls.append((m.group(2), m.start(), end))
    return decls


def lower_reads(masked, start, end, names):
    """區間裡小寫名稱被「讀」的位置:在 {…} 裡(大括號深度相對區間起點),或緊接在 = / => / return 之後。
    不算:屬性存取(.name)、宣告名本身、屬性名或指派(name=)。回 [(名稱, 位置)]。"""
    if not names:
        return []
    pat = re.compile(r'(?<![\w$.])(' + '|'.join(re.escape(x) for x in sorted(names)) + r')(?![\w$])')
    seg = masked[start:end]
    depth_at, d = [], 0
    for ch in seg:
        depth_at.append(d)
        if ch == '{':
            d += 1
        elif ch == '}':
            d = max(0, d - 1)
    reads = []
    for m in pat.finditer(seg):
        k = m.start()
        before = seg[max(0, k - 40):k].rstrip()
        if re.search(r'\b(?:const|let|var|function)$', before):
            continue
        if re.match(r'\s*=(?![=>])', seg[m.end():]):
            continue
        if depth_at[k] > 0 or before.endswith('=') or before.endswith('=>') or re.search(r'\breturn$', before):
            reads.append((m.group(1), start + k))
    return reads


def resolve(decls, name, pos):
    """引用 → 同名宣告:取引用位置之前最近的那份;之前沒有就取之後第一份(函式宣告可先用後宣告)。"""
    same = [d for d in decls if d[0] == name]
    prior = [d for d in same if d[1] <= pos]
    if prior:
        return max(prior, key=lambda d: d[1])
    return min(same, key=lambda d: d[1]) if same else None


def inside(spans, pos):
    return any(a <= pos < b for a, b in spans)


def tabs_list_in_chrome_body(source):
    text = mask_comments(source)
    masked = mask_strings(text)
    extents = top_level_components(text)
    lowers = lower_declarations(text)
    lower_names = {d[0] for d in lowers}
    # 1. 會畫出 TabsList 的同檔元件(大寫,以 <Name 用)與小寫變數 / 函式(以 {name}、name() 用)(遞移)
    tabs_names = {'TabsList'}
    tabs_decls = set()

    def renders_tabs(a, b):
        chunk = text[a:b]
        if any(re.search(r'<' + re.escape(t) + r'\b', chunk) for t in tabs_names):
            return True
        return any(resolve(lowers, name, pos) in tabs_decls for name, pos in lower_reads(masked, a, b, lower_names))

    changed = True
    while changed:
        changed = False
        for name, ranges in extents.items():
            if name in tabs_names:
                continue
            if any(renders_tabs(a, b) for a, b in ranges):
                tabs_names.add(name)
                changed = True
        for decl in lowers:
            if decl not in tabs_decls and renders_tabs(decl[1], decl[2]):
                tabs_decls.add(decl)
                changed = True
    # 2. chrome body 區間;本身把 children 放進 chrome body 的同檔元件,它的元素區間也算(遞移)
    body_names = set(BODY_TAGS)
    changed = True
    while changed:
        changed = False
        for name, ranges in extents.items():
            if name in body_names:
                continue
            for a, b in ranges:
                chunk = text[a:b]
                for body in list(body_names):
                    if any(re.search(r'\bchildren\b', chunk[s:e]) for s, e in element_spans(chunk, body)):
                        body_names.add(name)
                        changed = True
                        break
                if name in body_names:
                    break
    spans = []
    for body in body_names:
        spans.extend(element_spans(text, body))
    hits = []
    for t in tabs_names:
        for m in re.finditer(r'<' + re.escape(t) + r'\b', text):
            if inside(spans, m.start()):
                hits.append(text.count('\n', 0, m.start()) + 1)
    # 3. body 區間裡讀到「會畫出 TabsList 的小寫變數 / 函式」({tabs}、{renderTabs()})也算
    for a, b in spans:
        for name, pos in lower_reads(masked, a, b, lower_names):
            if resolve(lowers, name, pos) in tabs_decls:
                hits.append(text.count('\n', 0, pos) + 1)
    return sorted(set(hits))


print(' '.join(str(n) for n in tabs_list_in_chrome_body(sys.stdin.read())))
PY_TABS_IN_BODY
[ -n "$TABS_IN_BODY_PY" ] || governance_hook_integrity_fail 'tabs-body containment analyzer unavailable'

# ── Check 3(2026-07-08 WM 戰役 R4:root 偵測,不只 symptom)──
# WM 實證:app 把 TabsList 塞 DialogBody + `!pt-0` hack 對抗 primitive,TabsContent 加了 mt-0
# 就繞過 Check 2 —— 但 root 錯誤是「沒用 DialogHeader tabsSlot canonical」(雙線 + 底線內縮 +
# spacing owner 自組)。偵測兩個 root 簽名(任一 → BLOCK 指路 tabsSlot):
#   (a) DialogBody/SheetBody/SurfaceBody className 含 `!pt-0`(important 對抗 primitive 的 pt owner)
#   (b) <TabsList 落在 DialogBody/SheetBody/SurfaceBody 元素裡、且檔裡無 tabsSlot 字樣
governance_hook_grep_capture ROOT_SIG_A_CANDIDATES 'tabs-body root signature matcher failed' \
  "$CONTENT" -nE '(DialogBody|SheetBody|SurfaceBody)[^>]*className=[^>]*!pt-0'
governance_hook_grep_capture ROOT_SIG_A 'tabs-body root signature escape filter failed' \
  "$ROOT_SIG_A_CANDIDATES" -v '@tabs-content-gap-ok:'
#   (b) 判「TabsList 真的在 chrome body 裡」(2026-12-11 BL-318 T1/T2):原本只看兩個字在同檔出現,
#       同檔一支 story 用 Tabs、另一支 story 的 Dialog 用 DialogBody 就被當成 TabsList 塞進 body(accordion /
#       segmented-control principles 的「何時用 Tabs」對照)。改成元素包含關係:<TabsList(或同檔會畫出它的元件)
#       落在 <DialogBody|SheetBody|SurfaceBody …>…</…> 區間內(同檔把 children 放進 body 的包裝元件也算 body)。
#       間接層:大寫元件以 <Name 用;小寫變數 / 函式(`const tabs = (<Tabs><TabsList…)`、`const renderTabs = () => …`)
#       以 {tabs}、{renderTabs()} 讀進 body 也算(核對者 Tv5 / Tv6:這兩種舊判法擋、只認大寫的版本漏放)。
#       註解裡的字不算;找不到配對的結束標籤 → 區間到檔尾(照擋)。兩個字都出現才叫解析器(大檔不付成本)。
ROOT_SIG_B=""
if governance_hook_grep_q 'tabs-body TabsList matcher failed' "$CONTENT" -q '<TabsList' \
  && governance_hook_grep_q 'tabs-body chrome-body matcher failed' "$CONTENT" -qE '<(DialogBody|SheetBody|SurfaceBody)\b' \
  && ! governance_hook_grep_q 'tabs-body tabsSlot matcher failed' "$CONTENT" -q 'tabsSlot' \
  && ! governance_hook_grep_q 'tabs-body root escape matcher failed' "$CONTENT" -q '@tabs-content-gap-ok:'; then
  ROOT_SIG_B_LINES=$(python3 -S -c "$TABS_IN_BODY_PY" <<< "$CONTENT") \
    || governance_hook_integrity_fail 'tabs-body containment analysis failed'
  [ -n "$ROOT_SIG_B_LINES" ] && ROOT_SIG_B="found"
fi
if [ -n "$ROOT_SIG_A" ] || [ -n "$ROOT_SIG_B" ]; then
  cat >&2 << 'EOF_C3'
🚨 TABS-IN-BODY ROOT BLOCKER(P0,2026-07-08 WM 戰役 — 攔 root 非 symptom)

  偵測到「TabsList 手塞 chrome body / body 用 !pt-0 hack」簽名 —— 這是「沒用 header tabsSlot
  canonical」的 root 錯誤(後果:header 與 TabsList 雙底線、tabs 底線被 body padding 內縮不滿寬、
  spacing owner 鏈自組)。WM ProjectSettings/TypeSettings 錨例。

  ── 正解 ──
  <Tabs> wrap → <DialogHeader tabsSlot={<TabsList/>}> → <DialogBody><TabsContent className="mt-0">
  照 dialog.stories.tsx#WithTabsInHeader 逐字結構(header-canonical.spec.md Rule W2)。
  body 最前面放的是自帶上下內距的清單(不是 tabs):清單外框請標 data-layout-region="unbounded",
  不要寫 !pt-0 —— 容器頂部會自己判成 0(tokens/layoutSpace/layoutSpace.css「頂部」段;2026-11-27 起),只撤左右用 !px-0。
  Escape:`// @tabs-content-gap-ok: <rationale>`(例:tabs 本來就不屬 header 的內容分頁場景)
EOF_C3
  exit 2
fi


# ══ Check 2:overlay body 自身用固定 macro gap-N → 該用 layout-space token(2026-07-01 Sheet gap-4 錨例)══
# Root(layoutSpace.spec.md 規則 2/3):浮層 body 直接堆疊內容的垂直 gap 屬 macro layout-space,該用
#   density-scaling token(並列 = loose / functional 交互 = tight),非固定 gap-N(lg 不縮放 → 跟 DS
#   自己 dialog.stories 的 gap-[var(--layout-space-loose)] 不一致)。窄 gate:只抓 overlay body 自身
#   className 的固定 gap-[4-9](macro range;排除 gap-1/2/3 micro + 已 tokenize 的 gap-[var)。
#   全庫掃證實零現存假陽性(純防未來 drift)。Escape:同行或前一註解行 @overlay-body-gap-ok:。
GAP_MARKER='@overlay-body-gap-ok:'
governance_hook_grep_capture GAP_CANDIDATES 'tabs-body fixed-gap matcher failed' "$CONTENT" -nE \
  '<(DialogBody|SheetBody|PopoverBody|SurfaceBody)[^>]*gap-[4-9]([^0-9]|$)'
governance_hook_grep_capture GAP_HITS 'tabs-body tokenized-gap filter failed' \
  "$GAP_CANDIDATES" -v 'gap-\[var'
GAP_UNJUSTIFIED=""
if [ -n "$GAP_HITS" ]; then
  while IFS= read -r hit; do
    [ -z "$hit" ] && continue
    ln="${hit%%:*}"
    cur="${hit#*:}"
    if governance_hook_grep_q 'tabs-body gap escape matcher failed' "$cur" -qF "$GAP_MARKER"; then continue; fi
    if [ "$ln" -gt 1 ] 2>/dev/null; then
      prev=$(sed -n "$((ln-1))p" <<< "$CONTENT" 2>/dev/null) \
        || governance_hook_integrity_fail 'tabs-body gap preceding-line extraction failed'
      if governance_hook_grep_q 'tabs-body preceding gap escape matcher failed' "$prev" -qF "$GAP_MARKER" \
        && governance_hook_grep_q 'tabs-body preceding gap comment matcher failed' "$prev" -qE '^[[:space:]]*(//|\{?/\*|\*)'; then
        continue
      fi
    fi
    GAP_UNJUSTIFIED="${GAP_UNJUSTIFIED}${ln}: $(echo "$cur" | sed 's/^[[:space:]]*//')\n"
  done <<< "$GAP_HITS"
fi
if [ -n "$GAP_UNJUSTIFIED" ]; then
  cat >&2 << EOF
🚨 OVERLAY-BODY FIXED-GAP BLOCKER(P0,2026-07-01 Sheet demo gap-4 錨例)

  在 $FILE 偵測到浮層 body(Dialog/Sheet/Popover/Surface Body)自身用固定 macro gap-N:
$(printf '%b' "$GAP_UNJUSTIFIED" | sed 's/^/    /' | awk 'NR <= 10')

  ── 為什麼 ──
  浮層 body 直接堆疊內容(並列表單欄位 / 區塊)的垂直 gap 屬 macro layout-space,該用
  density-scaling token(並列 = loose / functional 交互 = tight),非固定 gap-N(lg 不縮放 →
  跟 DS 自己 dialog.stories 的 gap-[var(--layout-space-loose)] 不一致)。

  ── 修法 2 選 1 ──
    (a) gap-N → gap-[var(--layout-space-loose)](並列)/ gap-[var(--layout-space-tight)](functional 交互)
    (b) Escape:該行或前一註解行加 \`// @overlay-body-gap-ok: <rationale>\`(刻意 list 間距 / 視覺平衡)

  canonical → tokens/layoutSpace/layoutSpace.spec.md 規則 2/3
EOF
  exit 2
fi

# ══ Check 1:<TabsContent> 在 chrome body 內雙重 gap(原 beta.78 邏輯)══
# Gate:必同時含 chrome body open tag 且 TabsContent 才啟動(narrow surface,絕大多數 edit 靜默)
if ! governance_hook_grep_q 'tabs-body containment gate matcher failed' "$CONTENT" -qE '<(DialogBody|SheetBody|SurfaceBody)[ />]'; then exit 0; fi
if ! governance_hook_grep_q 'tabs-content gate matcher failed' "$CONTENT" -q '<TabsContent'; then exit 0; fi

ESCAPE_MARKER='@tabs-content-gap-ok:'

# 逐行 depth-counter(awk):進 chrome body +1、出 -1;TabsContent 在 depth>0 = 在 chrome body 內。
# - 註解行(JSDoc `*` / `//` / `{/*` / `/*` / `*/`)整行跳過,不計 depth 也不判 TabsContent
#   (避免 JSDoc 內 `<DialogBody>` 範例污染 depth / 內含的 mt-0 example 被誤判)。
# - 同行 open 先加 depth 再判 TabsContent 再減 close → 同行 `<DialogBody><TabsContent>` 與
#   `<TabsContent>...</DialogBody>` 都正確歸屬「inside」。
# - TabsContent opening tag 可能跨行:accumulate 到 `>` 再驗 className 有無 canonical `mt-0`
#   (class-boundary anchored;非-0 / arbitrary 值需 escape marker)。
# 輸出:每個「chrome body 內且無 mt-0 override」的 TabsContent 起始行號(供 bash escape 過濾)。
CANDIDATES=$(printf '%s\n' "$CONTENT" | awk '
  function check_tag(tag, ln) {
    # 只認 canonical `mt-0`(class-boundary anchored):排除 `mt-0.5` / `mt-04` 等 substring 假通過
    # (mt-0.5 是本 DS 真實 class,`9cc29038:packages/design-system/src/patterns/element-anatomy/item-anatomy.stories.tsx:766`;2px 不抵銷 pt-tight → 仍雙重)。
    # arbitrary `mt-[...]` / 非-0 值 = 非 canonical → 需 escape marker 明示 documented(非靜默通過)。
    if (tag ~ /(^|[^a-zA-Z0-9])mt-0([^a-zA-Z0-9.]|$)/) return
    print ln
  }
  BEGIN { depth=0; collecting=0; buf=""; startline=0 }
  {
    raw=$0
    if (collecting) {
      buf = buf " " raw
      if (raw ~ />/) { collecting=0; check_tag(buf, startline); buf="" }
      next
    }
    t=raw; sub(/^[ \t]+/,"",t)
    if (t ~ /^(\*|\/\/|\{?\/\*|\*\/)/) next          # skip comment-only lines
    tmp=raw;  o=gsub(/<(DialogBody|SheetBody|SurfaceBody)[ \t\/>]/,"X",tmp)
    tmpc=raw; c=gsub(/<\/(DialogBody|SheetBody|SurfaceBody)>/,"X",tmpc)
    depth += o
    if (raw ~ /<TabsContent/ && depth > 0) {
      idx = index(raw, "<TabsContent")
      rest = substr(raw, idx)
      if (rest ~ />/) { gt = index(rest, ">"); check_tag(substr(rest, 1, gt), NR) }
      else { collecting=1; buf=rest; startline=NR }
    }
    depth -= c
  }
') || governance_hook_integrity_fail 'tabs-body containment parser failed'

if [ -z "$CANDIDATES" ]; then exit 0; fi

# Escape 過濾:同行 OR 前一「註解專用行」含 @tabs-content-gap-ok: → 豁免(對齊
# check_layout_space_magic_numbers.sh L57-69 已 debug 過的 preceding-line marker 邏輯)。
UNJUSTIFIED=""
while IFS= read -r ln; do
  [ -z "$ln" ] && continue
  cur=$(sed -n "${ln}p" <<< "$CONTENT" 2>/dev/null) \
    || governance_hook_integrity_fail 'tabs-body candidate-line extraction failed'
  if governance_hook_grep_q 'tabs-body same-line escape matcher failed' "$cur" -qF "$ESCAPE_MARKER"; then continue; fi
  if [ "$ln" -gt 1 ] 2>/dev/null; then
    prev=$(sed -n "$((ln-1))p" <<< "$CONTENT" 2>/dev/null) \
      || governance_hook_integrity_fail 'tabs-body preceding-line extraction failed'
    if governance_hook_grep_q 'tabs-body preceding escape matcher failed' "$prev" -qF "$ESCAPE_MARKER" \
      && governance_hook_grep_q 'tabs-body preceding comment matcher failed' "$prev" -qE '^[[:space:]]*(//|\{?/\*|\*)'; then
      continue
    fi
  fi
  UNJUSTIFIED="${UNJUSTIFIED}${ln}: $(echo "$cur" | sed 's/^[[:space:]]*//')\n"
done <<< "$CANDIDATES"


if [ -z "$UNJUSTIFIED" ]; then exit 0; fi

cat >&2 << EOF
🚨 TABS-CONTENT-CHROME-BODY DOUBLE-GAP BLOCKER(P0,2026-07-01 user「專案名稱上方兩個 space-tight」)

  在 $FILE 偵測到 <TabsContent> 放在 chrome scroll body(DialogBody/SheetBody/SurfaceBody)內
  但未 override margin-top:
$(printf '%b' "$UNJUSTIFIED" | sed 's/^/    /' | awk 'NR <= 10')

  ── 為什麼是 bug ──
  DialogBody/SheetBody/SurfaceBody 內層已用 pt-/py-[var(--layout-space-tight)] 擁有 header→content
  的 chrome gap;TabsContent 預設又帶 mt-[var(--layout-space-tight)](tabs.tsx,為緊接 tab bar 而設)。
  tabsSlot composition 把 tab bar 抬進 header 後,兩個 owner 疊加 = 雙重 tight(md 24 / lg 32)。
  一軸只能有一個 spacing owner(item-anatomy.spec.md「垂直 padding 歸屬」)。

  ── 修法 2 選 1 ──
    (a) chrome body 內的 TabsContent 加 \`className="mt-0"\` 把 ownership 轉移給 body
        (對齊 AppShell 前例 app-shell.stories.tsx + Carbon/Radix「panel 單一 owner」benchmark)
    (b) Escape:該行或前一註解行加 \`// @tabs-content-gap-ok: <rationale>\`(顯式 documented 例外)

  完整 canonical → components/Tabs/tabs.spec.md「出現在 Dialog」段
                 + tokens/layoutSpace/layoutSpace.spec.md 規則 2
EOF
exit 2
