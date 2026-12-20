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
# @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#該用 token 「**核心**:layout-space token(density-scaling)只管 **macro 結構間距**;**不是所有 px 都該 token 化**」 sha:f99b58b39c0a
# @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Main slot 「**完全遵循 `layoutSpace.spec.md` 既有 6 條規則 + 親疏 3 級**」 sha:53fd24674818
# @implements-reviewed 2026-12-12: 「Main slot」的「整頁 404 / 403」補一句「主內容區只放它時 DS 自動擺、不傳 `placement`」(BL-392,empty.spec.md「垂直定位」);留白值不變(仍是無框靠上、上下各 2 × bottom),本檔引用的那一句一字未改,判定不用改
# @implements packages/design-system/src/components/Chip/chip.spec.md#一排 assist chip(訊息附件以外) 「清單裡有不是 assist 的 Chip,照擋」 sha:adf2ae18953e
# @implements-reviewed 2026-12-20: 新宣告(0.1.0-beta.168 BL-269「改到就要判」):本檔早已量這一句(canonical_micro_geometry.assist_chip_row 結構辨識),只補宣告;判定與測試不用改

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

governance_hook_load_input
governance_hook_require_commands grep head sed python3
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'layout-space tool extraction failed'

case "${TOOL:-}" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // .tool_input.notebook_path // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'layout-space path extraction failed'

# Only check .tsx / .ts / .css in app code(也是重播預篩宣告,BL-152,scripts/lib/replay-path-scope.mjs)
# .css(2026-12-19,BL-713):產品樣式表的 @apply 與原生 padding / margin / gap 宣告,經 lib/_css_utility_view.sh 換成同義 utility 後
# 交給下面同一條正規式判(不另寫 css 版);自訂屬性與 var() 值不換,Tailwind 主題入口檔(@theme / @import tokens)整份不判。
# @replay-path-suffixes: .tsx .ts .css
case "$FILE" in *.tsx|*.ts|*.css) ;; *) exit 0 ;; esac
# Skip DS source (DS components have their own spacing logic via cva)
if governance_hook_grep_q 'layout-space exclusion matcher failed' "$FILE" -qE 'packages/design-system/src/|node_modules/'; then exit 0; fi

# Get new content
NEW_CONTENT=$(printf '%s' "$INPUT" | jq -r '.tool_input.new_string // .tool_input.content // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'layout-space content extraction failed'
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
case "$FILE" in
  *.css)
    # Tailwind 主題入口檔整份不判(BL-713「主題入口檔 … 不擋」;.css 是這一版才進來的範圍,入口檔不在內)
    if printf '%s' "$MASKED_CONTENT" | governance_css_theme_entry "${TOOL:-}" "$FILE"; then exit 0; fi
    MASKED_CONTENT=$(printf '%s' "$MASKED_CONTENT" | governance_css_utility_view) \
      || governance_hook_integrity_fail 'layout-space css utility view failed'
    ;;
esac
governance_hook_grep_capture MAGIC_LINES 'layout-space matcher failed' "$MASKED_CONTENT" -nE \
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
  LAYOUT_SPACE_NAMES=$(python3 - "$LAYOUT_SPACE_CSS" <<'PY'
import re, sys
names = sorted(set(re.findall(r'--layout-space-([a-z0-9-]+)\s*:', open(sys.argv[1], encoding='utf-8').read())))
print('|'.join(names))
PY
) || governance_hook_integrity_fail 'layout-space token declaration reader failed'
  [ -n "$LAYOUT_SPACE_NAMES" ] || governance_hook_integrity_fail 'layoutSpace.css 沒有宣告任何 --layout-space-* token'
  governance_hook_grep_capture PHANTOM 'layout-space phantom-token exclusion matcher failed' \
    "$PHANTOM_CANDIDATES" -vE "var\\(--layout-space-($LAYOUT_SPACE_NAMES)\\)"
fi
if [ -n "$PHANTOM" ]; then
  cat >&2 <<EOF_PH
🚨 [P0 BLOCKER] 幻覺 layout-space token(CSS 未定義 = silent 0 = 佈局黏死):
$PHANTOM
→ 白名單 = layoutSpace.css 宣告的 --layout-space-{${LAYOUT_SPACE_NAMES//|/,}}(SSOT 現讀)。
  要更大一級間距 → 用 loose;真需新 tier → 走 DS token 新增流程(layoutSpace.spec),禁 consumer 端自創。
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

# layoutSpace.spec.md L265-284:token scaling owns macro structure, while fixed micro/control/list
# geometry and rule-5 grouped horizontal fields must not be over-tokenized. The shared classifier
# consumes the authenticated utility registry and admits only JSX-tree structural evidence about the
# element that carries the gap (its own opening tag, direct children, subtree and ancestor chain —
# never a window of N lines and never another element on the same line; BL-157 / BL-158). It also
# requires every magic token on the line to be a registered gap-1/2 (or one registered spec
# pattern's exact set), so an inline gap cannot hide p-/m-/space-* macro magic.
MAGIC_LINES_FILTERED=$(governance_filter_canonical_micro_geometry "$NEW_CONTENT" "$MAGIC_LINES") \
  || governance_hook_integrity_fail 'layout-space canonical micro-geometry classification failed'
MAGIC_LINES="$MAGIC_LINES_FILTERED"

if [ -z "$MAGIC_LINES" ]; then
  exit 0
fi

# Filter out lines with escape marker on same line OR immediately preceding line
# 2026-06-03 修(doc-vs-code bug,M32):L41 文件宣稱支援「preceding line OR same line」,
# 但原 code 只檢查同行 → JSX className 行無法放同行 `//` comment(會破壞 JSX)→ escape 對 JSX
# 實質失效。補實作前一行檢查(grep -n 行號 → sed 取前一行),對齊文件 + 解 JSX 必需。
UNJUSTIFIED=""
while IFS= read -r line; do
  lineno="${line%%:*}"
  # MAGIC_LINES 出自遮罩後的內容:報告與豁免判斷一律換回原文那一行
  orig_line=$(sed -n "${lineno}p" <<< "$NEW_CONTENT" 2>/dev/null) \
    || governance_hook_integrity_fail 'layout-space original-line extraction failed'
  line="${lineno}:${orig_line}"
  # same-line marker
  if governance_hook_grep_q 'layout-space same-line escape matcher failed' "$orig_line" -qF "$ESCAPE_MARKER"; then continue; fi
  # preceding-line marker(JSX `{/* @layout-space-magic-ok: ... */}` 在上一行)。
  # 對齊 ESLint disable-next-line 慣例:前一行 marker 僅在該行是「註解專用行」(trimmed 開頭
  # //、{/*、/*、*)時生效 — 否則上一行 code 的「同行 escape」會誤串到下一行(P8 conflict)。
  if [ "$lineno" -gt 1 ] 2>/dev/null; then
    prev=$(sed -n "$((lineno-1))p" <<< "$NEW_CONTENT" 2>/dev/null) \
      || governance_hook_integrity_fail 'layout-space preceding-line extraction failed'
    if governance_hook_grep_q 'layout-space preceding escape matcher failed' "$prev" -qF "$ESCAPE_MARKER" \
      && governance_hook_grep_q 'layout-space preceding comment matcher failed' "$prev" -qE '^[[:space:]]*(//|\{?/\*|\*)'; then
      continue
    fi
  fi
  UNJUSTIFIED="${UNJUSTIFIED}${line}\n"
done <<< "$MAGIC_LINES"

if [ -z "$UNJUSTIFIED" ]; then
  exit 0
fi

# 被擋的每一行都列(行號:原文)。2026-12-01(BL-157)以前只列前 10 行:CI 重播(governance-check.mjs)的欠債
# 指紋取自這段輸出,第 11 行以後的違規在 CI 看不見、也記不進基準。下面的說明文字是基準指紋的一部分,改字 = 每個產品的
# 這支 hook 欠債全部失效,不要動。
cat >&2 << EOF
🚨 LAYOUT-SPACE-MAGIC-NUMBER BLOCKER(P0,2026-05-27 user verbatim「機械無強制就不會做?
為何不全部 ssot 都要強制吻合?」永久 codify)

  Detected Tailwind spacing magic numbers in $FILE without escape:
$(printf '%b' "$UNJUSTIFIED" | sed 's/^/    /')

  per app-shell.spec.md L205-219 + layoutSpace.spec.md SSOT:consumer content 必遵循
  layoutSpace 6 條規則 + 親疏 3 級,**禁** 硬寫 Tailwind magic numbers。改用:
    p-[var(--layout-space-loose)]      /* 16px 規則 1A/1B chrome / wrap */
    gap-[var(--layout-space-tight)]    /* 12px 規則 3 親 gap(跨範疇相關) */
    gap-[var(--layout-space-loose)]    /* 16px 規則 3 疏 gap(跨範疇 parallel;lg 密度自動 24px) */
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
  一般 flex/grid/section 的 gap-1/2 沒有這些語意證據時仍是 blocker(手刻 div 排一排 chip 也是)。

  完整 6 條規則 → packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md
EOF
exit 2
