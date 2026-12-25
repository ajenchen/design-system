#!/bin/bash
# check_layout_space_magic_numbers.sh — P0 BLOCKER
#
# 偵測 consumer / DS app code 用 Tailwind spacing magic numbers
# (`p-4` / `px-6` / `py-2` / `gap-3` 等)而非 layoutSpace token
# (`p-[var(--layout-space-N) N∈{loose,tight}]` / `gap-[var(--layout-space-N) N∈{loose,tight}]`)。
# 2026-05-27 user verbatim「機械無強制就不會做?那為何不全部 ssot 都要強制吻合?」
# 永久 codify — SSOT canonical 必 P0 BLOCKER,不分級。
#
# Anchor:user 質疑「content 自動繼承 layoutSpace SSOT 嗎?」
# - app-shell.spec.md「Main slot」明文 `<main>` landmark padding=0 (intentional)
# - app-shell.spec.md「Main slot」consumer 必遵循 layoutSpace.spec.md 6 條規則 + 親疏 3 級
#
# PostToolUse Edit/Write detect magic Tailwind spacing → P0 BLOCKER exit 2
# 強制改 token OR 加 `// @layout-space-magic-ok: <rationale>` escape comment(per-line)。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 5:橫排 Input Gap(固定不隨 density) 「橫排並列的 input fields **固定 gap,不走 layout-space token**」
# @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 5:橫排 Input Gap(固定不隨 density) 「帶間距的那一層用 `<fieldset>`,或寫 `role="group"` 並給 `aria-label`;裡面直接放輸入元件或 `Field` 都可以。」
# @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#搜尋框 / 標題(列裡可壓縮的項目;搜尋框 2026-09-16、標題 2026-12-04、會縮不撐開的下拉 2026-12-05 BL-183) 「**例外:只開搜尋對話框、不在原地打字的搜尋框是按鈕**」
# @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#List-as-region in overlay body 「當 overlay body(Dialog / Sheet / Popover)**內容是一個 unbounded list**」
# @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲動區撐到邊界(留白放進捲動內容) 「寫死的 `py-2`(8px)只給清單:這一格的直屬內容要全是選單項目、語意清單或 Item 零件組的列」
# @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#該用 token 「**核心**:layout-space token(density-scaling)只管 **macro 結構間距**;**不是所有 px 都該 token 化**」
# @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#該用 token 「`.css` 用同一份判定:同一塊宣告的 `display` / `align-items` / `gap` 先換成同義的 class 再判,同一個值不會在 `.tsx` 放行、在 `.css` 擋下。」
# @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Main slot 「**完全遵循 `layoutSpace.spec.md` 既有 6 條規則 + 親疏 3 級**」
# @implements packages/design-system/src/components/Chip/chip.spec.md#一排 assist chip(訊息附件以外) 「清單裡有不是 assist 的 Chip,照擋」
# @implements packages/design-system/src/components/Tag/tag.spec.md#圓角與間距 「Tag 與 Tag 之間：`gap-1`（4px）。產品程式寫入當下由 `check_layout_space_magic_numbers.sh` 認得這一種排法（直屬內容全是 Tag 的橫排，`src/tokens/utility-registry.json` 的 `canonical_micro_geometry.tag_row`）；同樣的 class 包別的內容照擋」

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}
source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: layout-space corpus resolver unavailable\n' >&2
  exit 70
}
source "$(dirname "$0")/lib/_micro_geometry.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: layout-space micro-geometry classifier unavailable\n' >&2
  exit 70
}
source "$(dirname "$0")/lib/_comment_mask.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: layout-space comment mask unavailable\n' >&2
  exit 70
}
source "$(dirname "$0")/lib/_css_utility_view.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: layout-space css utility view unavailable\n' >&2
  exit 70
}

set -uo pipefail

governance_hook_load_input write-notebook
governance_hook_require_commands grep head sed perl python3
TOOL=$HOOK_KEY

case "${TOOL:-}" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

FILE=$HOOK_FILE

# Only check .tsx / .ts / .css in app code(也是重播預篩宣告,BL-152,scripts/lib/replay-path-scope.mjs)
# .css(2026-12-19,BL-713):產品樣式表的 @apply 與原生 padding / margin / gap 宣告,經 lib/_css_utility_view.sh 換成同義 utility 後
# 交給下面同一條正規式判(不另寫 css 版);自訂屬性與 var() 值不換,Tailwind 設定區(@theme / @import / @source)不判、同一份檔的一般規則照判。
# @replay-path-suffixes: .tsx .ts .css
case "$FILE" in *.tsx|*.ts|*.css) ;; *) exit 0 ;; esac
# Skip DS source (DS components have their own spacing logic via cva)
if governance_hook_grep_q 'layout-space exclusion matcher failed' "$FILE" -qE 'packages/design-system/src/|node_modules/'; then exit 0; fi
# 影片專案(product-story-film 收進 docs/film/<片名>/video/ 的引擎與故事)不判:裡面的數字是 1080p 畫面座標,不是產品介面的間距
if governance_hook_grep_q 'layout-space film matcher failed' "$FILE" -qE '(^|/)docs/film/[^/]+/video/'; then exit 0; fi

# Get new content
NEW_CONTENT=$HOOK_CONTENT
[ -z "$NEW_CONTENT" ] && exit 0

# Escape clause:single line escape comment per line of magic number usage
# `// @layout-space-magic-ok: <rationale>` immediately above the line OR on same line
ESCAPE_MARKER='@layout-space-magic-ok:'

# Detect magic spacing classes (Tailwind class strings only — NOT JSX props like size={24})
# Match per line so we can check per-line escape comments
# 2026-07-08 WM 戰役 R4 擴 scope(broad-vs-narrow gap 實證修補):
#   (a) logical properties ps-/pe-/ms-/me-(WM 6 筆 ps-4 漏網實證)
#   (b) arbitrary bracket 固定 px:gap-[7px] / p-[13px] 類(spacing 家族)
#   (c) 固定寬度 w-[Npx](WM w-[640px] 丟失 min() viewport clamp 實證;w-[min(...)]/var()/% 不攔)
#   (d) grid-template 固定 px 欄寬:grid-cols-[...Npx...](WM mini-table 88px/72px 黏死實證)
# 2026-11-28(GOV154,C12 同族):(c) 的 w-[Npx] 只認 class 開頭的 w-(前一個字不是英數 / _ / -)——原本 \bw- 在 `-` 與 `w` 之間也算字界,
#   `min-w-[240px]`(下限)/ `max-w-[640px]`(上限)被當成固定寬度擋下;變體前綴 md:w-[640px] 照擋。
#   間距那幾組的 \b 同樣會吃到 `-mx-4`(負邊距)與 `scroll-m-2`(捲動邊距):兩者都是間距的魔術數字,照擋、不改。
# 註解不是程式(2026-11-27 上游判定 E16 + E14 (1)):掃遮罩後的內容(註解換成等長空白、行號不變);
# 豁免標記仍對原文判(下面逐行取 NEW_CONTENT 的原文)。
MASKED_CONTENT=$(printf '%s' "$NEW_CONTENT" | governance_mask_comments) \
  || governance_hook_integrity_fail 'layout-space comment mask failed'
# 間距與結構判的原文:.tsx / .ts = 遮罩後的原文與原文;.css = 換算成同義 class 的那一份(宣告塊的 display / align-items / gap 一起),
# 同一個值與 .tsx 同一份判定
SPACING_VIEW=$MASKED_CONTENT
GEOMETRY_TEXT=$NEW_CONTENT
case "$FILE" in
  *.css)
    # 主題入口檔只略過 @theme / @import / @source,其餘一般規則照判(lib 的 governance_css_theme_mask)
    SPACING_VIEW=$(printf '%s' "$MASKED_CONTENT" | governance_css_theme_mask | governance_css_utility_view --owner-class) \
      || governance_hook_integrity_fail 'layout-space css utility view failed'
    GEOMETRY_TEXT=$SPACING_VIEW
    ;;
  *.tsx)
    # style={{ padding: 16 }} 寫死的間距換成同義 utility 交給同一條判準(lib 的 governance_jsx_style_view);沒有 style 的檔不多開行程
    case "$MASKED_CONTENT" in
      *style*=*{*{*)
        SPACING_VIEW=$(printf '%s' "$MASKED_CONTENT" | governance_jsx_style_view --spacing) \
          || governance_hook_integrity_fail 'layout-space jsx style view failed'
        [ "$SPACING_VIEW" = "$MASKED_CONTENT" ] || GEOMETRY_TEXT=$SPACING_VIEW
        ;;
    esac
    ;;
esac
governance_hook_grep_capture MAGIC_LINES 'layout-space matcher failed' "$SPACING_VIEW" -nE \
  '\b(p|px|py|pt|pb|pl|pr|ps|pe|gap|space-x|space-y|m|mx|my|mt|mb|ml|mr|ms|me)-(0\.5|[1-9][0-9]?(\.[0-9])?)\b|\b(p|px|py|pt|pb|pl|pr|ps|pe|gap|m|mx|my|mt|mb|ml|mr|ms|me)-\[[0-9]+(\.[0-9]+)?px\]|(^|[^A-Za-z0-9_-])w-\[[0-9]+(\.[0-9]+)?px\]|\bgrid-(cols|rows)-\[[^]]*[0-9]+px[^]]*\]'

# ── 幻覺 token 攔截(錨例 2026-07-08 WM 戰役:app 自創 var(--layout-space-distant) → CSS 未定義
# silent 解析 0 → 區塊全黏死,PDF「全部擠在一起」根因之一)。白名單 = layoutSpace.css 宣告的
# --layout-space-* 全部(SSOT 現讀,不寫死;新增 tier 走 DS token 流程,不在 consumer 端發明)。
# 逐個 var() 判(-o),不逐行判:同一行有一顆合法 token 時,逐行的 -v 會把同行的幻覺 token 一起放掉 ──
governance_hook_grep_capture PHANTOM_CANDIDATES 'layout-space phantom-token candidate matcher failed' \
  "$MASKED_CONTENT" -noE 'var\(--layout-space-[a-z0-9-]+\)'
PHANTOM=""
if [ -n "$PHANTOM_CANDIDATES" ]; then
  # DS repo 讀 src;consumer 讀已安裝套件裡發布的同一份 src(package.json files 含 src/**/*.css)
  LAYOUT_SPACE_CSS=""
  for _ls_css in "$(governance_corpus_root 2>/dev/null)/packages/design-system/src/tokens/layoutSpace/layoutSpace.css" \
                 "$(governance_project_root 2>/dev/null)/node_modules/@qijenchen/design-system/src/tokens/layoutSpace/layoutSpace.css"; do
    if [ -f "$_ls_css" ] && [ -r "$_ls_css" ] && [ ! -L "$_ls_css" ]; then LAYOUT_SPACE_CSS="$_ls_css"; break; fi
  done
  [ -n "$LAYOUT_SPACE_CSS" ] \
    || governance_hook_integrity_fail 'layout-space token SSOT unavailable(DS repo 與 node_modules/@qijenchen/design-system 都找不到 layoutSpace.css)'
  LAYOUT_SPACE_NAMES=$(perl -0777 -ne 'my %n; $n{$1} = 1 while /--layout-space-([a-z0-9-]+)\s*:/g; print join("|", sort keys %n)' "$LAYOUT_SPACE_CSS") || governance_hook_integrity_fail 'layout-space token declaration reader failed'
  [ -n "$LAYOUT_SPACE_NAMES" ] || governance_hook_integrity_fail 'layoutSpace.css 沒有宣告任何 --layout-space-* token'
  governance_hook_grep_capture PHANTOM 'layout-space phantom-token exclusion matcher failed' \
    "$PHANTOM_CANDIDATES" -vE "var\\(--layout-space-($LAYOUT_SPACE_NAMES)\\)"
fi
if [ -n "$PHANTOM" ]; then
  cat >&2 <<EOF_PH
🚨 [P0 BLOCKER] 幻覺 layout-space token(CSS 未定義 = silent 0 = 佈局黏死):
$PHANTOM
→ 白名單 = layoutSpace.css 宣告的 --layout-space-{${LAYOUT_SPACE_NAMES//|/,}}(SSOT 現讀)。
  比 loose 再大一級 = 組與組之間,上下各一個 loose(合計 loose × 2;layoutSpace.spec.md 規則 3「組 ↔ 組」);真需新 tier → 走 DS token 新增流程(layoutSpace.spec),禁 consumer 端自創。
  錨例:2026-07-08 WM --layout-space-distant ×4 處,整個 detail modal 區塊黏死。
EOF_PH
  exit 2
fi

# 2026-07-10 批次 A:divider 幾何是**正解**,不該被 magic-number 攔(原本懲罰 canonical 修法、
# 放行違規 = 治理自我打架)。2026-08-07 更新:action region 群組線的長度已由 ButtonDivider 讀
# 公式自動算(2026-11-11 起內縮值住 ButtonDivider 自己的元件內變數),不再出現硬值;此處放行的是寫著 Separator / ButtonDivider 那一行的間距(只豁免、不擋);按鈕旁該用 ButtonDivider 的 Separator 由 check_consumer_app_invariants.sh C17 擋(BL-628)。
governance_hook_grep_capture MAGIC_LINES_FILTERED 'layout-space canonical-divider filter failed' \
  "$MAGIC_LINES" -vE '(Separator|ButtonDivider)'
MAGIC_LINES="$MAGIC_LINES_FILTERED"
[ -n "$MAGIC_LINES" ] || exit 0

# layoutSpace.spec.md:token scaling owns macro structure, while fixed micro/control/list
# geometry and rule-5 grouped horizontal fields must not be over-tokenized. The shared classifier
# consumes the authenticated utility registry and admits only JSX-tree structural evidence about the
# element that carries the gap (its own opening tag, direct children, subtree and ancestor chain —
# never a window of N lines and never another element on the same line; BL-157 / BL-158). It also
# requires every magic token on the line to be a registered gap-1/2 (or one registered spec
# pattern's exact set), so an inline gap cannot hide p-/m-/space-* macro magic.
MAGIC_LINES_FILTERED=$(governance_filter_canonical_micro_geometry "$GEOMETRY_TEXT" "$MAGIC_LINES") \
  || governance_hook_integrity_fail 'layout-space canonical micro-geometry classification failed'
MAGIC_LINES="$MAGIC_LINES_FILTERED"

if [ -z "$MAGIC_LINES" ]; then
  exit 0
fi

# grep -n 和分類器依原檔順序列出候選行。原文只讀一遍，保留當行與前一行。
# 只用 LF 分行，保留縮排、CR 及反斜線。遮罩內容只提供行號，不能取代豁免理由或報告原文。
UNJUSTIFIED=""
row=0
orig_line=""
comment_start='^[[:space:]]*(//|\{?/\*|\*)'
shopt -u nocasematch
while IFS= read -r line; do
  lineno=${line%%:*}
  [[ "$line" == *:* && "$lineno" =~ ^[1-9][0-9]*$ && "$lineno" -gt "$row" ]] \
    || governance_hook_integrity_fail 'layout-space candidate line number invalid'
  while (( row < lineno )); do
    prev=$orig_line
    IFS= read -r orig_line <&3 || governance_hook_integrity_fail 'layout-space original-line extraction failed'
    (( row += 1 ))
  done
  # 同行標記只管當行。純註解行的標記才延伸到下一行，包含 JSX 的 {/* … */}。
  if [[ "$orig_line" == *"$ESCAPE_MARKER"* ]]; then continue; fi
  if [[ "$prev" == *"$ESCAPE_MARKER"* && "$prev" =~ $comment_start ]]; then continue; fi
  UNJUSTIFIED+="${lineno}:${orig_line}\n"
done 3<<< "$NEW_CONTENT" <<< "$MAGIC_LINES" || governance_hook_integrity_fail 'layout-space line scan failed'

if [ -z "$UNJUSTIFIED" ]; then
  exit 0
fi

# 被擋的每一行都列(行號:原文)。2026-12-01(BL-157)以前只列前 10 行:CI 重播(governance-check.mjs)的欠債
# 指紋取自這段輸出,第 11 行以後的違規在 CI 看不見、也記不進基準。下面寫死的說明文字不參與登記比對(BL-837),改字不會讓產品的欠債失效。
cat >&2 << EOF
🚨 LAYOUT-SPACE-MAGIC-NUMBER BLOCKER(P0,2026-05-27 user verbatim「機械無強制就不會做?
為何不全部 ssot 都要強制吻合?」永久 codify)

  Detected Tailwind spacing magic numbers in $FILE without escape:
$(printf '%b' "$UNJUSTIFIED" | sed 's/^/    /')

  per app-shell.spec.md「Main slot」+ layoutSpace.spec.md SSOT:consumer content 必遵循
  layoutSpace 6 條規則 + 親疏 3 級,**禁** 硬寫 Tailwind magic numbers。改用:
    p-[var(--layout-space-loose)]      /* 16px 規則 1A/1B chrome / wrap */
    gap-[var(--layout-space-tight)]    /* 12px 規則 3 親 gap(跨範疇相關) */
    gap-[var(--layout-space-loose)]    /* 16px 規則 3 疏 gap(跨範疇 parallel;lg 密度自動 24px) */
    gap-1                              /* 4px 標籤之間用 gap-1(tag.spec.md「圓角與間距」);整排只有 <Tag> 會直接放行,
                                          跟文字、按鈕混排時標籤自己包一層 <div className="flex flex-wrap gap-1"> */
    (token 全集以 layoutSpace.css 宣告為準 — 錨例:自創 --layout-space-distant 類 = 幻覺 token,本 hook 會攔)

  修法 2 選 1:
    (a) 改 token:換成 var(--layout-space-N) N∈{loose,tight} family per 6 規則 + 親疏 3 級
    (b) Escape(有理由要跟規格不一樣時;理由寫具體):
        .ts / JSX 外:同一行行尾 \`// @layout-space-magic-ok: <理由>\`
        JSX 裡(className 那一行不能放 //):上一行單獨一行 \`{/* @layout-space-magic-ok: <理由> */}\`
        (eg.「\`gap-1\` 是 4px stack icon — non-spacing context,not consumer layout」)

  注意:canonical inline item/control、semantic homogeneous list、toolbar、rule-5 grouped
  horizontal fields(gap-2 / 不同組並排 gap-4)、Item 零件組的一列(直屬子元素全是 ItemContent /
  ItemSuffix 等、gap-2)與一排 assist chip(<ul role="list" className="flex flex-wrap gap-1">,每顆
  <li><Chip variant="assist">;chip.spec.md「一排 assist chip(訊息附件以外)」)
  會由 utility-registry 結構規則自動辨識,不需 escape。
  標題塊(layoutSpace.spec.md 規則 3「標題塊」:標題字列 → 它標示的有框內容 = 8)認得三種寫法:
  [標題, 有框內容] 同包一層 flex flex-col gap-2、標題(或一個標題 + 無框 / 連結樣式按鈕、ⓘ、連結的標題列)上 mb-2、
  有框內容(DataTable、搜尋列 / 工具列、自帶 border、每張都帶框的選項卡群組)上 mt-2,兩邊不疊用;
  標題列裡有其他東西(輸入控件、Chip、有框按鈕…)/ 搜尋列 / 工具列 → 表用 gap-[var(--layout-space-tight)],塊與塊用 loose。
  捲動區(ScrollArea)與對話框主體裡自帶 py-2 的清單格:直屬內容全是選單項目、清單(ul / ol / role="list",每筆 li / role="listitem")
  或 Item 零件組的列才放行。說明、輸入框、空狀態移到這一格外面;列元件寫在別的檔時,給這一格 role="list"。
  一般 flex/grid/section 的 gap-1/2 沒有這些語意證據時仍是 blocker(手刻 div 排一排 chip 也是)。

  完整 6 條規則 → node_modules/@qijenchen/design-system/src/tokens/layoutSpace/layoutSpace.spec.md
EOF
exit 2
