#!/bin/bash
# Pattern invariants unified hook(2026-05-08 cluster C consolidation)
#
# Merges 4 PreToolUse hooks(原各檔已 retire,合併入此):
#   C.1 overlay panel scroll chain(原 check_overlay_panel_scroll_chain;2026-11-21 起 P0 BLOCK exit 2,M25)
#   C.7 CommandEmpty 手刻簽名(P0 BLOCK,2026-09-08)
#   C.2 inline-action canonical gap(原 check_inline_action_canonical_gap;2026-11-21 起 P0 BLOCK exit 2)
#   C.3 primitive wrapper padding(原 check_primitive_wrapper_padding,P0 BLOCK exit 2)
#   C.4 row slot handcraft(原 check_row_slot_handcraft,P0 BLOCK exit 2)
#   C.5 弱化 icon 滑過與按住色階(P0 BLOCK exit 2)
#   C.6 selected token 狀態語意(color.spec.md「Selected state family」,P0 BLOCK exit 2)
#   C.8 Empty 上下手寫(P0 BLOCK exit 2,2026-12-08 BL-357)
#
# Why merge:皆 element-anatomy / overlay-surface SSOT 消費紀律 invariant,共用 INPUT
# parsing + tsx filter,散裝是 M17 違反(同一份 SSOT 散在多支 hook)。
#
# Output precedence:BLOCK(2,stderr)> silent(0)。
#   2026-11-21 C.1 / C.2 由「只提醒」升為擋(knowledge-prune D4-02 / WP-15b:SSOT invariant 不得只提醒,
#   governance/memory/feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md),本檔已沒有只提醒的規則;
#   exit 0 帶輸出的路徑只剩收容非預期輸出(仍包成 governanceContext,不靜默丟掉),所以 outputMode 維持
#   governance-context-or-block。C.1 / C.2 只看這次寫入的內容(NEW_CONTENT;PreToolUse 拿不到寫完的檔,
#   所以不用 lib/_added_lines.sh 的「新增行」—— 那支只能在 PostToolUse 用)。
#   升擋前全樹重放(a05da20a,340 個 .tsx 逐檔整檔寫入)C.1 2 筆、C.2 3 筆,5 筆全是偵測誤判,升擋時一併修掉
#   (細節在 C.1 / C.2 段);修完重放 C.1 / C.2 0 筆。
#
# Per-rule allowlist:
#   C.1: `// @scroll-chain-allow: <reason>`(any line)
#   C.2: `// @inline-action-gap-allow: <reason>`(any line;豁免早就有,升擋沿用)
#   C.3: `// @primitive-padding-allow: <reason>`(檔案前 5 行)
#   C.4: `// @row-slot-handcraft-allow: <reason>`(any line)
#   C.5: `// @hover-ramp-allow: <reason>`(any line)
#   C.6: `// @token-state-allow: <reason>`(行尾或緊接前一行的獨立註解)
#   C.8: `@empty-placement-ok: <reason>`(Empty 標籤或只包著它的那一層標籤所在的行、或上一行;JSX 裡寫成 {/* … */})
#   (2026-11-27 r72:C.1 / C.2 / C.4 / C.5 / C.6 / C.7 的豁免一律要「冒號 + 理由」才算 —— 以前檔內只要出現標記字串就放行,
#    空理由、只在說明文字裡提到標記名也過;C.3 本來就要冒號。理由必填、空理由照擋)
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M25 「root → SurfaceBody 之間**所有中間 wrapper 都 forward `flex flex-col h-full`**」 sha:33f47755dae5
# @implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M25 「Hook `check_pattern_invariants.sh` C.1」 sha:a8a8e547cf92
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔是被點名的那支,另宣告新住處同一列,判定不用改
# @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#多個 Inline Action 並排 「**間距**:`gap-2`(8px)——跟 fieldWrapperStyles 的元素間距一致」 sha:bf99231e7056
# @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#Icon 色彩 「預設 `fg-muted`,hover / active 時變 `fg-secondary`(**往前一階,不跳階**」 sha:d4a0f458e59a
# @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),inline-action.spec.md#Icon 色彩 規範字沒變,判定不用改;改到的字:「**預設（neutral host）**:預設 `fg-muted`,hover / active 時變 `fg-secondary`(**往前一階,不跳階**;2026-07-30 原記 user 拍板〔UD-J08〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)」
# @implements packages/design-system/src/tokens/color/color.spec.md#Selected state family 「`bg-neutral-selected-hover` | neutral-3 | **可取消切換鈕專屬**（**列元件禁用本 token**」 sha:016c73aa2646
# @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),color.spec.md#Selected state family 規範字沒變,判定不用改;改到的字:「原用途是」「鍵盤焦點停在選中列 → 底色深一階」「；user 拍板改為**畫框**(原話(逐字)」「A5畫框」「,2026-09-07 對話紀錄 b1e3fe19 第 89040 行,回的是 A5」「選中的列被鍵盤停在上面,用深一階底色還是畫框?」「;同 `patterns/element-anatomy/item-anatomy.spec.md`、`components/Menu/menu-item.spec.md` 的記載)（`focus-ring-inset`），底色通道不再承載第二個意義。」
# @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#Empty state 「搜尋無結果 / 打開就沒選項 → 一列 **`<MenuItem message>`**,由 `CommandEmpty` own」 sha:cd66d06d2e37
# @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),select-menu.spec.md#Empty state 規範字沒變,判定不用改;改到的字:「**2026-09-08 AI 建議、user 採納**(user 原話(逐字)」「沒有結果的高度可以跟只有一列選項的時候一樣，我沒意見」「,登記簿 UD-H11,對話紀錄 b1e3fe19 訊息 a1503de4;原話只說到」「沒有結果的高度 = 一列選項」「不是選項的列一律走 MenuItem 列幾何」「的推廣是 AI 推導):選單裡不是選項的列一律走 MenuItem 的列幾何。」「**文案(三態;user 原話(逐字)2026-09-08」「確保消費端可覆寫即可，目前可以一致」「No option」「之類的文案」「〔UD-H13〕、2026-09-09」「總之，只有實際上真的沒有任何選項可以選的時候才會顯示沒有結果的狀態」「〔UD-H14〕,對話紀錄 b1e3fe19;三句字樣由 AI 擬)**:一句到底、consumer 可覆寫。」
# @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#Prefix 垂直對齊 「或 `<ItemPrefix>`,不手刻 wrapper」 sha:a71968a48bbc
# @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group N — State precedence + chain invariants(2026-05-04 新增,M24/M25 codify) 「| 39 | **Row-layout slot primitive consumption**(M1+M17)| 禁自刻 `<span h-[1lh] shrink-0 flex items-center>` 或 `<span line-slot shrink-0>` slot wrapper(item-anatomy / field-wrapper 外),必消費 `<ItemPrefix>` / `<ItemSuffix>`。`line-slot-[…]`(帶錨線的家族預設)與沒有 `shrink-0` 的撐寬格子不算(正本 `element-anatomy.spec.md` 第一行中線)」 sha:0e14111ab0b6
# @implements packages/design-system/src/components/Empty/empty.spec.md#垂直定位 「消費端不在 Empty 上、也不在直接包住它的那個外層寫上下內距 / 外距 / 高度 / 置中」 sha:f6950f3a4156
# @implements-reviewed 2026-12-12: 「root → SurfaceBody 之間**所有中間 wrapper 都 forward `flex flex-col h-full`**」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
# @implements-reviewed 2026-12-12: 「**間距**:`gap-2`(8px)——跟 fieldWrapperStyles 的元素間距一致」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
# @implements-reviewed 2026-12-12: 「預設 `fg-muted`,hover / active 時變 `fg-secondary`(**往前一階,不跳階**」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
# @implements-reviewed 2026-12-12: 「`bg-neutral-selected-hover` | neutral-3 | **可取消切換鈕專屬**（**列元件禁用本 token**」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
# @implements-reviewed 2026-12-12: 「搜尋無結果 / 打開就沒選項 → 一列 **`<MenuItem message>`**,由 `CommandEmpty` own」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
# @implements-reviewed 2026-12-12: 「消費端不在 Empty 上、也不在直接包住它的那個外層寫上下內距 / 外距 / 高度 / 置中」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
# @implements-reviewed 2026-12-12: 規格核對兩條必修 —— framed 的上下改成可伸縮的留白(撐滿區域變矮時仍置中)、右側面板拆成有底部區(置中)/ 沒有底部區(靠上);引文那一句(消費端不寫上下)一字未改,C.8 判的是消費端寫的 class,判定不用改;擋下訊息「右側面板主體 → 不傳 placement」兩種都成立
# @implements-reviewed 2026-12-12: 同日第三次,判準第 1 條加值「上下各 `--layout-space-bottom`」、區塊卡片那一列改「`<Empty placement="framed">`;卡片只寫左右內距」、`placement="framed"` 加「上下至少各 `--layout-space-bottom`」(user「照你建議」);本檔引用那一句一字未改,C.8 判定不用改(擋的仍是 Empty 與直接外層手寫上下),擋下訊息加區塊卡片那一列
# @implements-reviewed 2026-12-12: 判準改成「先看容器高度;撐滿 / 固定高時上下兩邊都是畫出來的邊才置中」、加「視窗邊緣不算邊」(右側面板與沒有底部列的側滑面板改靠上,DS 自動擺);本檔引用的「消費端不寫上下 class」那一句一字未改,C.8 判的寫法不變,只改訊息裡的對照(有框改看上下兩邊、AppShell 兩處列進不傳 placement)
# @implements-reviewed 2026-12-12: 規格核對必修 2 —— 分頁內容那一列收窄成「主內容區直接放的分頁內容(頁首分頁的 `TabsContent`)只有空狀態」,其他沒有外框的分頁內容放回傳 placement 那一列;「消費端不寫上下 class」那一句一字未改,C.8 判定不用改(大寫元件 TabsContent 本來就只判置中,訊息裡「沒有外框的分頁內容 → placement="page"」與放回的那一列一致)
# @implements-reviewed 2026-12-12: 「垂直定位」加 DS 自動擺的三種容器(BL-392:AppShell 主內容區 / TabsContent / AppShellAside 主體裡唯一的 Empty 不傳 placement,DS 擺);「消費端不寫上下 class」那一句一字未改,C.8 的判定不用改(擋的仍是消費端在 Empty 與直接外層手寫上下 class)
# @implements-reviewed 2026-12-10: 「垂直定位」加「自己寫的有框卡片裡,靠上的空狀態是最後一塊 → 卡片底內距寫 0」(BL-401),本檔引用那一句的括號補「只有一個例外…見下方」;C.8 管的是 Empty 自己與直接包住它的外層,有框的外層(卡片)本來就不擋、底內距寫 0 也不擋,判定不用改(卡片底的距離由 header-first-gap-invariant.mjs 量)
# @implements-reviewed 2026-12-10: 「垂直定位」只把範例名「列尾移除後的焦點」改成「分享名單:角色選擇器與移除確認」(story id 不變);本檔引用的那一句一字未改,C.8 判定不用改
# @implements-reviewed 2026-12-09: 「垂直定位」段加判準(有框 / 無框看的是空狀態取代的那一塊的四邊,不是外面的容器)與情境表、卡片那一句由「尚未定」改定案;
#   「消費端不寫上下 class」那幾條一字未改,C.8 的三條判定不用改(上方有別的內容的那一塊 Empty 不是第一個子元素,本來就在看不到的範圍,由量測閘 header-first-gap 的範例目標守);錯誤訊息補一行對照
# @implements-reviewed 2026-12-12: 「垂直定位」卡片上下那一句(BL-357)加標 AI 推導與出處(BL-454),「消費端不在 Empty 上…」一字未改,判定不用改
# @implements-reviewed 2026-12-09: 「垂直定位」無框那一列再補「下面那一段也只由 Empty 給」(主體的底內距歸 0,layoutSpace.css「靠上的狀態」;下面留多少由 user 定:「上下各 96（建議）」);「消費端不寫上下 class」那幾條一字未改,C.8 不用改;同日再收說法 —— 兩張表合成一張(原「容器類型」表的做法搬到「每一列怎麼做到」、沿革搬到段尾「來由」)、用詞改白話(「只包著它的那一層」→「直接包住它的那個外層」,本檔引用的那一句跟著改),擋什麼、放行什麼都沒變,C.8 的判定與測試不用改

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

_HOOK_CONTEXT_EVENT="PreToolUse"
_HOOK_OUTPUT_CAPTURE=$(mktemp "${TMPDIR:-/tmp}/check-pattern-invariants.XXXXXX") || {
  printf 'GOVERNANCE_INTEGRITY: pattern invariants output capture unavailable\n' >&2
  exit 70
}
exec 3>&1 4>&2
exec >"$_HOOK_OUTPUT_CAPTURE" 2>&1

_finalize_hook_output() {
  _hook_rc=$?
  trap - EXIT
  exec 1>&3 2>&4
  _hook_output=$(cat "$_HOOK_OUTPUT_CAPTURE" 2>/dev/null || true)
  rm -f "$_HOOK_OUTPUT_CAPTURE" 2>/dev/null || true

  case "$_hook_rc" in
    0)
      [ -z "$_hook_output" ] && exit 0
      if ! jq -cn \
        --arg event "$_HOOK_CONTEXT_EVENT" \
        --arg message "$_hook_output" \
        '{governanceContext:{hookEventName:$event,message:$message}}'; then
        printf 'GOVERNANCE_INTEGRITY: pattern invariants warning envelope encoding failed\n' >&2
        exit 70
      fi
      exit 0
      ;;
    2)
      if grep -q 'GOVERNANCE_INTEGRITY:' <<<"$_hook_output"; then
        printf '%s\n' "$_hook_output" >&2
        exit 70
      elif [ -n "$_hook_output" ]; then
        printf '%s\n' "$_hook_output" >&2
      else
        printf 'pattern invariants hook blocked without diagnostic\n' >&2
      fi
      exit 2
      ;;
    70)
      if [ -n "$_hook_output" ]; then
        printf '%s\n' "$_hook_output" >&2
      else
        printf 'GOVERNANCE_INTEGRITY: pattern invariants failed without diagnostic\n' >&2
      fi
      exit 70
      ;;
    *)
      printf 'GOVERNANCE_INTEGRITY: pattern invariants undefined exit code %s\n' "$_hook_rc" >&2
      [ -n "$_hook_output" ] && printf '%s\n' "$_hook_output" >&2
      exit 70
      ;;
  esac
}
trap _finalize_hook_output EXIT

source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}
governance_hook_load_input metadata
TOOL=$HOOK_KEY
FILE_PATH=$HOOK_FILE

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

# 重播預篩宣告(BL-152;格式與檢查住 scripts/lib/replay-path-scope.mjs)
# @replay-path-suffixes: .tsx
case "$FILE_PATH" in *.tsx) ;; *) exit 0 ;; esac

NEW_CONTENT=$(printf '%s' "$INPUT" | jq -r '
  (.tool_input.content // "") + "\n" +
  (.tool_input.new_string // "") + "\n" +
  ([.tool_input.edits[]? | .new_string] | join("\n"))
' 2>/dev/null) || governance_hook_integrity_fail 'pattern edit payload extraction failed'
NEW_CONTENT=$(governance_real_markers "$NEW_CONTENT")

grep -q '[^[:space:]]' <<<"$NEW_CONTENT" || exit 0

WORST=0
record_worst() { local lvl=$1; [ "$lvl" -gt "$WORST" ] && WORST=$lvl; }

# C.5 與 C.6 共用註解遮罩。先按路徑和必要字串篩選，無關的編輯不多開子程序。
CHECK_RAMP=0
case "$FILE_PATH" in
  *components/*.tsx|*patterns/*.tsx)
    if [[ "$NEW_CONTENT" == *text-fg-muted* && "$NEW_CONTENT" == *text-foreground* &&
          ( "$NEW_CONTENT" == *hover* || "$NEW_CONTENT" == *active* ) ]]; then
      CHECK_RAMP=1
    fi
    ;;
esac
COLOR_TEXT=""
if [[ "$NEW_CONTENT" == *bg-neutral-selected* || "$CHECK_RAMP" == 1 ]]; then
  # CI 三欄是同一份檔案。不同的寫入片段隔一空行,避免前一段末尾的註解授權下一段。
  # 遮罩保留位元組數。讀取失敗或不完整的輸出都不能當成沒有違例。
  color_complete_mask() {
    local LC_ALL=C
    [ "${#COLOR_TEXT}" -eq "${#COLOR_SRC}" ]
  }
  COLOR_SRC=$(printf '%s' "$INPUT" | jq -er '
    [.tool_input.content, .tool_input.new_string, .tool_input.edits[]?.new_string]
    | map(select(. != null and . != "")) as $parts
    | if ($parts | all(. == $parts[0])) then $parts[0] else ($parts | join("\n\n")) end
  ') && source "$(dirname "$0")/lib/_comment_mask.sh" && \
  COLOR_TEXT=$(printf '%s\n' "$COLOR_SRC" | governance_mask_comments "" "@token-state-allow" "bg-neutral-selected") && color_complete_mask || {
    printf 'GOVERNANCE_INTEGRITY: C.5 / C.6 scoped comment analysis failed\n' >&2
    exit 70
  }
fi
# ── C.6 selected token 狀態語意(P0 BLOCK exit 2)──────────
# 可取消切換鈕與選中列的條件見 color.spec.md「Selected state family」與
# item-anatomy.spec.md「選中 × 互動疊加」。C.6 只檢查能從寫法判定的部分。
if [[ "$COLOR_TEXT" == *bg-neutral-selected-* ]]; then
  SUSPECT_C6=$(printf '%s' "$COLOR_TEXT" | grep -oE "[][A-Za-z0-9_=:.-]*bg-neutral-selected-(active|hover)" | while IFS= read -r tok; do
    case "$tok" in
      (*active:*) ;;                                # 修飾鏈含按壓(active:)= 合法按壓用途
      (*hover:*bg-neutral-selected-hover) ;;        # 切換鈕 pressed 上 hover 深一階(neutral-2 → neutral-3,2026-09-07 起)= 誕生語意,合法
      (*)
        case "$tok" in
          (*hover:*|*focus-visible:*|*focus:*|*data-\[highlighted*|*data-\[selected*)
            printf '%s\n' "$tok" ;;
        esac ;;
    esac
  done | sort -u)
  if [ -n "$SUSPECT_C6" ]; then
    # 下方 heredoc 沒加引號:反引號要寫成 \` 才是字面值(2026-09-26 修:原本寫成兩個反斜線,反引號變成指令替換,訊息在「例外」那行斷掉並印 syntax error)
    cat >&2 <<EOF

┄┄┄ C.6 check_pattern_invariants — selected token 狀態語意 BLOCKER ┄┄┄

[P0] ${FILE_PATH}
偵測按壓/切換鈕專屬 token 被借用到反白·焦點·hover 修飾鏈:
$SUSPECT_C6

教義(item-anatomy.spec.md「選中 × 互動疊加」+ color.spec.md「Selected state family」):
  滑鼠 hover 選中列 → 釘住 bg-neutral-selected 不變
  鍵盤游標停在任何列 → 畫框(focus-ring-inset)、不上底色;選中列 = 框疊在 bg-neutral-selected 上
    (focus-canonical 規則二,user 2026-09-09 拍板;-focus 深一階 token 已於 2026-09-07 退役)
    ⚠️ **selector 必須對上該元件的焦點模型**:會搶反白的虛擬游標(cmdk data-selected / Radix data-highlighted)
       由元件依 hooks/use-input-modality.ts 的 useCursorMover(反白來歷)才掛 focus-ring-inset;
       aria-activedescendant 容器(TimePicker 欄)看容器自己的 :focus-visible(group-focus-visible/listbox:);
       真焦點元件用 focus-visible:focus-ring-inset。2026-09-06 實測:寫錯 selector 的樣式**從未生效**
       (當時 TreeView 列無 tabIndex、MenuItem 根節點非可聚焦,都曾寫 focus-visible: 而永不 match)。
       正確示範:command.tsx CommandItem 與 dropdown-menu.tsx radixCursorClass(依反白來歷分流)、
       sidebar.tsx / tree-view.tsx 列的 focus-visible:focus-ring-inset(真焦點;TreeView 2026-09-25 起列上 roving tabindex,待辦總帳 B9)。
  bg-neutral-selected-active → 只准出現在含 active:(按壓)的修飾鏈
  bg-neutral-selected-hover  → 只准切換鈕 pressed 上 hover(深一階;2026-09-07 起 neutral-3)
例外:行尾 \`// @token-state-allow: <reason>\`

EOF
    record_worst 2
  fi
fi

# ── C.6 續:選取色當一般底(2026-12-19,BL-654;下游 workspace ENG-32 回報 ⑤1)───────────────────
# color.spec.md「Selected state family」:bg-neutral-selected = 持續選中 / toggle on 的狀態色;卡片、面板的底是 bg-surface。
# 上面那段只抓 -active / -hover 字尾借錯修飾;沒有任何狀態條件的 bg-neutral-selected 就是把選取色當底,一樣是借用。
# 判法(class 位置才算,遮掉註解後判):className="…" 字面、className={…} / cn( / clsx( / cva( / twMerge( 參數裡的字串字面,
# 出現沒有修飾前綴的 bg-neutral-selected,而且 ——
#   不是條件式(前面接 && / ? / :,或後面接 : 當物件 key;cva variants 的值在 : 後面 = 條件)
#   同一個標籤沒有 aria-selected / aria-current / aria-pressed / data-state / data-selected / data-active(狀態由屬性帶)
# → 紅。data-[selected=true]:bg-neutral-selected、selected && "bg-neutral-selected"、componentMeta 的 token 清單陣列都不算。
# 條件式但條件不是「被選取」(例:hover 才套)看文字判不出,歸判斷類(BL-714)。例外同上:`// @token-state-allow: <reason>`
if [[ "$COLOR_TEXT" == *bg-neutral-selected* ]]; then
  C6S_PY='
import re, sys
src = sys.stdin.read()
STR = re.compile(r"\"([^\"\n]*)\"|\x27([^\x27\n]*)\x27|`([^`]*)`")
STATE_ATTR = re.compile(r"(?<![\w-])(?:aria-selected|aria-current|aria-pressed|data-state|data-selected|data-active)(?![\w-])")
TOKEN = re.compile(r"(?<![\w:/\[-])bg-neutral-selected(?![\w/-])")


def close_paren(i, open_ch, close_ch):
    d = 0
    for k in range(i, len(src)):
        c = src[k]
        if c == open_ch:
            d += 1
        elif c == close_ch:
            d -= 1
            if d == 0:
                return k
    return len(src)


regions = []
for m in re.finditer(r"\bclassName\s*=\s*", src):
    j = m.end()
    if j < len(src) and src[j] in "\"\x27":
        e = src.find(src[j], j + 1)
        regions.append((j, e + 1 if e >= 0 else len(src)))
    elif j < len(src) and src[j] == "{":
        regions.append((j, close_paren(j, "{", "}") + 1))
for m in re.finditer(r"\b(?:cn|clsx|cva|twMerge|classnames)\s*\(", src):
    regions.append((m.end() - 1, close_paren(m.end() - 1, "(", ")") + 1))

hits = []
for a, b in regions:
    for sm in STR.finditer(src, a, b):
        val = sm.group(1) if sm.group(1) is not None else sm.group(2) if sm.group(2) is not None else sm.group(3)
        if sm.group(3) is not None:
            val = re.sub(r"\$\{[^}]*\}", " ", val)
        if not TOKEN.search(val):
            continue
        before = src[a:sm.start()].rstrip()
        after = src[sm.end():b].lstrip()
        if before.endswith(("&&", "?", ":", "||")) or after.startswith(":"):
            continue
        tag_start = src.rfind("<", 0, sm.start())
        tag_end = src.find(">", sm.end())
        if tag_start >= 0 and STATE_ATTR.search(src[tag_start:tag_end if tag_end >= 0 else len(src)]):
            continue
        hits.append("%d: %s" % (src.count("\n", 0, sm.start()) + 1, val.strip()[:80]))
print("\n".join(sorted(set(hits), key=lambda h: int(h.split(":")[0]))))
'
  SUSPECT_C6S=$(printf '%s' "$COLOR_TEXT" | python3 -S -c "$C6S_PY") || {
    printf 'GOVERNANCE_INTEGRITY: C.6 selected-as-surface analyzer failed\n' >&2
    exit 70
  }
  if [ -n "$SUSPECT_C6S" ]; then
    cat >&2 <<EOF

┄┄┄ C.6 check_pattern_invariants — 選取色當一般底 BLOCKER ┄┄┄

[P0] ${FILE_PATH}
沒有狀態條件的 bg-neutral-selected(第幾行: class 字串):
$SUSPECT_C6S

bg-neutral-selected = 持續選中 / toggle on 的狀態色(color.spec.md「Selected state family」),不是一般底:
  卡片 / 面板 / 區塊的底 → bg-surface(color.spec.md「Surface」)
  真的是選中狀態 → 由狀態帶:data-[selected=true]:bg-neutral-selected / aria-selected 的列 / 條件式 selected && "bg-neutral-selected"
    (能用 DS 元件就用:MenuItem selected、SelectionItem、Sidebar 列都自帶選中底)
例外:行尾 \`// @token-state-allow: <reason>\`

EOF
    record_worst 2
  fi
fi

# ── C.7 CommandEmpty 手刻簽名(P0 BLOCK exit 2;2026-09-08)────────────────────
# 空狀態由 CommandEmpty own(select-menu.spec.md「Empty state」,2026-09-08 定稿):MenuGroup + 一列 MenuItem message,
# 不經 Empty、沒有任何最小高度(舊 minRows / getMenuListMinHeight 已退役)。
# 2026-09-08 之前 SelectMenu、AgentPanel 各手刻一份、Command 自家 story 是裸文字 —— 三種長相(user 抓到)。
# 攔:`<CommandEmpty` 標籤內出現 items-center / justify-center / minHeight,或它的下一行手放 <Empty。
# 例外:行尾 `// @command-empty-handcraft-ok: <reason>`
if ! grep -q '@command-empty-handcraft-ok:[[:space:]]*[^[:space:]*]' <<<"$NEW_CONTENT"; then
  SUSPECT_C7=$(printf '%s' "$NEW_CONTENT" | tr '\n' ' ' | grep -oE "<CommandEmpty[^>]*(items-center|justify-center|minHeight)[^>]*>|<CommandEmpty[^>]*>[[:space:]]*<Empty\b" | head -3)
  if [ -n "$SUSPECT_C7" ]; then
    cat >&2 <<EOF

┄┄┄ C.7 check_pattern_invariants — CommandEmpty 手刻簽名 BLOCKER ┄┄┄

[P0] ${FILE_PATH}
偵測到在 CommandEmpty 上手刻置中 / 最小高度 / Empty:
$SUSPECT_C7

空狀態的長相由 CommandEmpty own:MenuGroup 包一列 MenuItem message(非互動、次要色、字級同選項、置中),
不經 Empty、沒有任何最小高度(舊 minRows / getMenuListMinHeight 已退役,0 筆與 1 筆結果等高);
consumer 只傳文案:<CommandEmpty size={size}>{emptyText}</CommandEmpty>
loading 放 <CommandLoading label=…/> 當 children(同一種訊息列 + 前綴轉圈)。SSOT:select-menu.spec.md「Empty state」「Loading」。
例外:行尾 \`// @command-empty-handcraft-ok: <reason>\`

EOF
    record_worst 2
  fi
fi

# ── C.1 overlay panel scroll chain(P0 BLOCK exit 2,2026-11-21 由 P1 WARN 升級;M25)──────────────
# 偵測:行首 `<div` 的 class 有固定寬(w-[…] / min-w-[…] / max-w-[…]),缺 flex + flex-col / h-full / min-h-0 其一,
#   而往下 30 行內、遇到 `</div>` 之前出現 <SurfaceBody。
# 2026-11-21 升擋時修的兩個誤判(升擋前全樹重放 C.1 的 2 筆都是 (a)):
#   (a) 寬度判斷原本是子字串 /w-\[/ → `shadow-[…]`(sha-dow-[)也算「固定寬」:
#       components/FileItem/file-item.principles.stories.tsx、patterns/header-canonical/header-canonical.stories.tsx
#       兩支故事裡的卡片示意(不是浮層)因此命中。改成 class 邊界:前一字不是英數 / `_` / `-`,`min-` / `max-` 前綴照算。
#   (b) div 與 SurfaceBody 之間若隔著浮層的 Content(Popover / Dialog / Sheet / HoverCard / DropdownMenu /
#       ContextMenu / AlertDialog),那個 div 在 Portal 外面,不在 root → SurfaceBody 的鏈上(M3 Portal 逃逸),不算。
#       目前樹裡 0 筆是這種,但故事 / 產品頁「固定寬示範框裡放一個 Popover」是常見寫法,升擋前先排除。
#   兩者都是收窄;真正的違規形狀(浮層 Content 裡的固定寬 root 缺 flex 鏈)仍擋 —— 測試 C.1.1 / C.1.6 / C.1.7。
if ! grep -q '@scroll-chain-allow:[[:space:]]*[^[:space:]*]' <<<"$NEW_CONTENT" \
   && grep -q '<SurfaceBody' <<<"$NEW_CONTENT"; then
  SUSPECT_C1=$(printf '%s' "$NEW_CONTENT" | awk '
    /^[[:space:]]*<div[[:space:]]/ {
      line = $0
      while (index(line, ">") == 0 && (getline next_line) > 0) line = line " " next_line
      if (line ~ /(^|[^A-Za-z0-9_-])((min|max)-)?w-\[/ && (line !~ /flex[^"]*flex-col/ || line !~ /h-full/ || line !~ /min-h-0/)) {
        for (k = 0; k < 30 && (getline next_line) > 0; k++) {
          if (next_line ~ /<(Popover|Dialog|Sheet|HoverCard|DropdownMenu|ContextMenu|AlertDialog)Content([^A-Za-z0-9_]|$)/) break
          if (next_line ~ /<SurfaceBody/) {
            print "[panel root w-[...] 缺 flex flex-col h-full min-h-0]: " line
            break
          }
          if (next_line ~ /<\/div>/) break
        }
      }
    }
  ' | perl -MEncode -ne '
    # 截斷按字元、不按位元組(2026-11-27 r72:CI 重播 LC_ALL=C,awk substr 按位元組切會把中文切成半個字 →
    # 輸出不是合法 UTF-8 → governance-check 判成 GOV-CONTENT-002)。原本 awk substr(line, 1, 100) 改到這裡做。
    chomp; my ($head, $rest) = split /\]: /, $_, 2; $rest = "" unless defined $rest;
    my $text = Encode::decode("UTF-8", $rest, Encode::FB_DEFAULT);
    print "$head]: " . Encode::encode("UTF-8", substr($text, 0, 100)) . "\n";
  ')
  if [ -n "$SUSPECT_C1" ]; then
    cat >&2 <<EOF

┄┄┄ C.1 check_pattern_invariants — overlay scroll chain BLOCKER ┄┄┄

[P0] ${FILE_PATH}
${SUSPECT_C1}

⚠️  M25 canonical:Popover/HoverCard/Dialog/Sheet viewport-aware scroll 要求 root → SurfaceBody
    所有中間 wrapper forward \`flex flex-col h-full\`。斷鏈 → SurfaceBody flex-1 失效。

修法:wrapper className 加 \`flex flex-col h-full\`(最小組合 \`flex flex-col h-full min-h-0\`)
詳 patterns/overlay-surface/overlay-surface.spec.md「Viewport-aware scroll chain invariant」/ M25
例外:行尾 \`// @scroll-chain-allow: <reason>\`

EOF
    record_worst 2
  fi
fi

# ── C.2 inline-action canonical gap(P0 BLOCK exit 2,2026-11-21 由 P1 WARN 升級)─────────────────
# 規則:inline-action.spec.md「多個 Inline Action 並排」—— 一個宿主上的 inline action 彼此間距 gap-2(8px)。
# 偵測(2026-11-21 改寫):找每個 <ItemInlineAction> / <ItemInlineActionButton> 的「直接排版容器」——
#   往外走過不產生 DOM 的包裝(Fragment / Radix Root 如 DropdownMenu、Popover / asChild 的 *Trigger、PopoverAnchor、Slot)
#   後的第一個小寫 DOM 元素;
#   該元素的屬性(className / cn(…) 全段)帶非 gap-2 的 gap-N 才算違規。往外先碰到其他大寫元件(ItemSuffix 之類,
#   它自己負責排版)→ 不判。
# 改寫前是「這次寫入裡有 ItemInlineAction,就把寫入內容任一行 className 的 gap-1/3/4… 都算」:
#   升擋前全樹重放 C.2 的 3 筆 —— components/AgentPanel/agent-panel.tsx(附件列 gap-1、引用區 flex-col gap-1、
#   標籤列 gap-1)、components/DataTable/data-table.tsx(錯誤訊息清單 flex-col gap-1)、components/Tabs/tabs.tsx
#   (徽章 + 結尾圖示 gap-1)—— 全是同一檔裡跟 inline action 無關的 gap,升成擋會擋錯。這是收窄;
#   違規形狀(同一個容器裡的 inline action 用非 gap-2)仍擋 —— 測試 C.2.1 / C.2.4 / C.2.5 / C.2.6。
# JSX 掃描用 perl(C.3 已依賴 perl,缺 perl 同樣 fail-closed 擋);純註解行與 /* */ 先剝掉(保留行號)。
case "$FILE_PATH" in
  *components/*.tsx|*patterns/*.tsx)
    case "$FILE_PATH" in
      */item-anatomy.tsx|*.stories.tsx|*.test.*) ;; # SSOT/test skip
      *)
        if ! grep -q '@inline-action-gap-allow:[[:space:]]*[^[:space:]*]' <<<"$NEW_CONTENT" \
           && grep -qE '<ItemInlineAction(Button)?([^A-Za-z0-9_]|$)' <<<"$NEW_CONTENT"; then
          if ! command -v perl >/dev/null 2>&1; then
            echo '🚨 check_pattern_invariants: required interpreter perl is unavailable — C.2 gate cannot run(fail-closed)' >&2
            exit 2
          fi
          WRONG_GAP=$(printf '%s' "$NEW_CONTENT" | perl -MEncode -0777 -ne '
            my $src = $_;
            # 剝註解但保留換行(行號才對得上)
            $src =~ s{/\*.*?\*/}{ (my $m = $&) =~ s/[^\n]//g; $m }gse;
            $src =~ s{^[ \t]*//[^\n]*}{}gm;
            my @stack;
            my %seen;
            # 不產生 DOM 的包裝:Fragment、Radix Root(Context provider)、asChild 觸發點
            my $transparent = qr/^(?:|React\.Fragment|Fragment|Slot|Tooltip|TooltipProvider|DropdownMenu|Popover|HoverCard|ContextMenu|[A-Za-z.]*Trigger|PopoverAnchor)$/;
            my $len = length $src;
            # 標籤起點:前一字不是識別字 / ) / ] / .(排除 useRef<T>、a<b 這類泛型與比較);
            # 名字可空只限 <> / </>(Fragment)
            while ($src =~ /(?<![\w\$)\].])<(\/?)([A-Za-z][\w.]*|(?=>))/g) {
              my ($closing, $name) = ($1, $2);
              my $start = $-[0];
              my $i = $+[0];
              my ($depth, $quote, $selfClose) = (0, "", 0);
              while ($i < $len) {
                my $c = substr($src, $i, 1);
                if ($quote ne "") { $quote = "" if $c eq $quote && substr($src, $i - 1, 1) ne "\\"; $i++; next }
                if ($c eq "\"" || $c eq "\x27" || $c eq "`") { $quote = $c; $i++; next }
                if ($c eq "{") { $depth++; $i++; next }
                if ($c eq "}") { $depth-- if $depth > 0; $i++; next }
                if ($c eq ">" && $depth == 0) { $selfClose = (substr($src, $i - 1, 1) eq "/") ? 1 : 0; last }
                $i++;
              }
              my $attrs = substr($src, $start, $i - $start);
              pos($src) = $i < $len ? $i + 1 : $len;
              if ($closing eq "/") {
                for (my $k = $#stack; $k >= 0; $k--) { if ($stack[$k]{name} eq $name) { splice(@stack, $k); last } }
                next;
              }
              if ($name =~ /^ItemInlineAction(?:Button)?$/) {
                for (my $k = $#stack; $k >= 0; $k--) {
                  my $anc = $stack[$k];
                  next if $anc->{name} =~ $transparent;
                  last if $anc->{name} !~ /^[a-z]/;
                  if ($anc->{attrs} =~ /(?<![\w-])(gap-(?:1|3|4|5|6|8|10|12))(?![\w-])/) {
                    my $gap = $1;
                    my $line = (substr($src, 0, $anc->{start}) =~ tr/\n//) + 1;
                    # 截斷按字元(2026-11-27 r72:LC_ALL=C 下按位元組切會切出半個中文字 → 輸出不是合法 UTF-8)
                    my $head = $anc->{attrs}; $head =~ s/\s+/ /g;
                    $head = Encode::encode("UTF-8", substr(Encode::decode("UTF-8", $head, Encode::FB_DEFAULT), 0, 100));
                    print "$line: $head … ($gap)\n" unless $seen{$anc->{start}}++;
                  }
                  last;
                }
              }
              push @stack, { name => $name, attrs => $attrs, start => $start } unless $selfClose;
            }
          ')
          if [ -n "$WRONG_GAP" ]; then
            cat >&2 <<EOF

┄┄┄ C.2 check_pattern_invariants — inline-action gap BLOCKER ┄┄┄

[P0] ${FILE_PATH}
ItemInlineAction* 的直接排版容器用非 \`gap-2\` 的 gap class:
${WRONG_GAP}

⚠️  inline-action.spec.md「多個 Inline Action 並排」:inline action 彼此間距 \`gap-2\`(8px)。
    12px = --table-cell-px(cell L/R padding,不是 inline-action gap)。

修法:該容器的 gap → gap-2 / 真有理由 → 加 \`// @inline-action-gap-allow: <reason>\` 行尾豁免

EOF
            record_worst 2
          fi
        fi
        ;;
    esac
    ;;
esac


# ── C.5 弱化 icon 滑過與按住色階(P0 BLOCK exit 2)─────────────
# Root invariant:hover 往前一階,不跳階。rest \`text-fg-muted\`(neutral-7)的弱化 icon
# hover 必 \`text-fg-secondary\`(neutral-8),不得直接跳 \`text-foreground\`(neutral-9)。
# rule owner = inline-action.spec.md「Icon 色彩」段 + tokens/color/semantic.css 檔頭註解框「弱化 icon hover 後變 fg-secondary」那一行。
# 世界級:Fluent 2 neutralForeground3Hover === neutralForeground2 / MUI Chip deleteIcon .26→.4。
# 錨例:2026-04-08 97e62a80 為修「colored Tag 上 fg-muted 不連貫」而 unified 全 variant 繼承文字色,
# 連中性宿主一起改且未經 user 拍板;primitive 本身也一直跳兩階,四個月無機械防線。
# rest 已是 fg-secondary 的整列/文字 hover(→ foreground)本身就是一階,不在射程內。
if [[ "$CHECK_RAMP" == 1 ]] && ! grep -q '@hover-ramp-allow:[[:space:]]*[^[:space:]*]' <<<"$NEW_CONTENT"; then
  # 同行同一字串才配對。具名 group / peer 和直接操作走相同階梯。
  SKIP_RAMP=$(perl -ne '
    for my $classes (split /["\x27\x60]/) {
      my (%rest, @targets);
      for my $token (split /\s+/, $classes) {
        next unless $token =~ m{^((?:\S+:)?)!?text-(fg-muted|foreground)(?:/\S+)?!?$};
        my ($scope, $color) = ($1, $2);
        if ($color eq "fg-muted") {
          $rest{$scope} = 1;
        } elsif ($scope =~ s{(?:^|(?<=:))(?:(?:group|peer)-)?(?:hover|active)(?:/[\w-]+)?:}{}) {
          push @targets, $scope;
        }
      }
      # 只去掉這次互動的修飾，保留斷點和子元素選擇器。未加條件的起始色也適用。
      next unless grep { $rest{""} || $rest{$_} } @targets;
      print "$.:$_";
      exit if ++$reported == 3;
      last;
    }
  ' <<<"$COLOR_TEXT") || governance_hook_integrity_fail 'C.5 color analysis failed'
  if [ -n "$SKIP_RAMP" ]; then
    cat >&2 <<EOF

┄┄┄ C.5 check_pattern_invariants — 弱化 icon hover 跳階 / active 跳階 BLOCK ┄┄┄

[P0] ${FILE_PATH}
rest \`text-fg-muted\` 的弱化 icon 滑過或按住時直接跳到 \`text-foreground\`(跳兩階):
${SKIP_RAMP}

❌ inline-action.spec.md「Icon 色彩」+ tokens/color/semantic.css 檔頭註解框「弱化 icon hover 後變 fg-secondary」:
   弱化 icon hover 後變 \`fg-secondary\`(neutral-8),不是 \`foreground\`(neutral-9)。
   世界級對照:Fluent 2 neutralForeground3Hover = neutralForeground2 / MUI Chip deleteIcon .26→.4。

修法:保留原本的修飾條件，將滑過或按住時的 \`text-foreground\` 改為 \`text-fg-secondary\`。
      優先直接消費 \`ItemInlineActionButton\`(primitive 已內建正確階梯)而非手刻。
      真有理由跳階 → 加 \`// @hover-ramp-allow: <rationale>\` 行豁免。

EOF
    exit 2
  fi
fi

# ── C.3 primitive wrapper padding(P0 BLOCK exit 2)───────────────────────────
# File-level allowlist:檔頭前 5 行
ALLOW_C3=0
FIRST_LINES_NEW=$(printf '%s\n' "$NEW_CONTENT" | sed -n '1,5p')
grep -qE '//[[:space:]]*@primitive-padding-allow:' <<<"$FIRST_LINES_NEW" && ALLOW_C3=1
if [ -f "$FILE_PATH" ] && [ "$ALLOW_C3" = "0" ]; then
  ON_DISK_FIRST=$(governance_real_markers "$(sed -n '1,5p' "$FILE_PATH" 2>/dev/null || true)")
  grep -qE '//[[:space:]]*@primitive-padding-allow:' <<<"$ON_DISK_FIRST" && ALLOW_C3=1
fi
if [ "$ALLOW_C3" = "0" ]; then
  # 缺 perl = C3 防線無法判 → 明確 BLOCK,不得靜默放行(fail-closed;cloud 前提宣告)。
  if ! command -v perl >/dev/null 2>&1; then
    echo '🚨 check_pattern_invariants: required interpreter perl is unavailable — C3 gate cannot run(fail-closed)' >&2
    exit 2
  fi
  # Calendar 不在名單:它的根節點沒有內距、四周距離由容器給(calendar.spec.md「外殼」的「四周距離:元件不帶外距,由容器給」),
  # 外層包 p-* 是正確用法;2026-11-27 前名單裡有它,會把照規格寫的範例外層擋下(R8-E27)。
  PRIMITIVES_REGEX='DateGrid|Surface|SurfaceHeader|SurfaceBody|SurfaceFooter'
  VIOLATIONS_C3=$(printf '%s' "$NEW_CONTENT" | perl -0777 -ne '
    while (/<div\b[^>]*className\s*=\s*["\x27`][^"\x27`]*\bp-\d+[^"\x27`]*["\x27`][^>]*>(?:[^<]*<(?!\/div\b)){0,8}\s*<('"$PRIMITIVES_REGEX"')\b/gs) {
      my $primitive = $1;
      my $offset = $-[0];
      my $before = substr($_, 0, $offset);
      my $line = ($before =~ tr/\n//) + 1;
      print "line $line: <div className=\"...p-X...\"> wrapping <$primitive>\n";
    }
  ')
  if [ -n "$VIOLATIONS_C3" ]; then
    cat >&2 <<EOF

┄┄┄ C.3 check_pattern_invariants — primitive wrapper padding BLOCKER ┄┄┄

[P0] ${FILE_PATH}
${VIOLATIONS_C3}

SSOT primitive 自帶 outer padding,**consumer 不得另加 padding wrapper**:
  - DateGrid:root 自帶 p-3
  - Surface{Header,Body,Footer}:各 segment 自帶 padding

修法:直接放 primitive,不包 padding div。
  ❌ <div className="p-2"><DateGrid /></div>
  ✅ <DateGrid />

整檔豁免:檔頭前 5 行加 \`// @primitive-padding-allow: <reason>\`(需 spec rationale)。
詳 mindset #2 + M1 SSOT 消費。

EOF
    record_worst 2
  fi
fi

# ── C.4 row slot handcraft(P0 BLOCK exit 2)──────────────────────────────────
case "$FILE_PATH" in
  *components/*.tsx|*patterns/*.tsx)
    case "$FILE_PATH" in
      */item-anatomy.tsx|*/field-wrapper.tsx|*.stories.tsx|*.test.*|*.spec.tsx) ;; # SSOT/test skip
      *)
        # 2026-05-30(dim 39 M7/M34 fix):order-INDEPENDENT — extract className attrs,require ALL 4 tokens
        # present(natural Tailwind 序 `flex items-center gap-2 shrink-0 h-[1lh]` 之前漏抓)。BSD/GNU grep 通用。
        # 2026-12-17(BL-612):0.1.0-beta.168 起一行高格子收成 `line-slot`(element-anatomy.spec.md「第一行中線」),
        # 手刻列槽多一種寫法 = 獨立的 `line-slot` 字 + `shrink-0`;`line-slot-[…]`(帶錨線的家族預設)與沒有 shrink-0 的撐寬格子不算。
        # 2026-12-19(BL-654,下游 ENG-32):原本只抽 className="…" 雙引號字面,cn(…) 的參數、單引號、樣板字串、常數、cva 基底字串都漏。
        # 改成:遮掉註解後,檔內**每一個字串字面**(" / ' / `)都當 class 候選 —— 寫法換了、class 字串本身沒變,同一條規則就該抓到。
        # 每個字面印成一行、外面包雙引號,下面兩條判斷照舊。
        # 2026-12-22(BL-625 (a)):變體前綴與重要記號先剝掉(md:shrink-0、shrink-0!、!line-slot 都是同一個 class);
        # cn / clsx / cx / twMerge 一次呼叫裡的字面另外合成一行 —— 拆成多個參數寫的手刻列槽也是同一個元素的 class。
        C4_TEXT="$NEW_CONTENT"
        if source "$(dirname "$0")/lib/_comment_mask.sh" 2>/dev/null; then
          C4_TEXT=$(printf '%s' "$NEW_CONTENT" | governance_mask_comments) || C4_TEXT="$NEW_CONTENT"
        fi
        C4_CLASSES=$(printf '%s' "$C4_TEXT" | perl -0777 -ne '
          sub literals { my $t = $_[0]; my @v; while ($t =~ /"([^"\n]*)"|\x27([^\x27\n]*)\x27|`([^`]*)`/g) { push @v, defined $1 ? $1 : defined $2 ? $2 : $3 } @v }
          sub show { my $v = join " ", map { s/^!|!$//gr } map { s/^(?:[\w@*-]*(?:\[[^\]\s]*\])?(?:\/[\w-]+)?:)+//r } split /\s+/, $_[0]; print "\"$v\"\n" }
          show($_) for literals($_);
          while (/\b(?:cn|clsx|cx|twMerge)(\((?:[^()]++|(?1))*+\))/g) { my $call = $1; my @v = literals($call); show(join " ", @v) if @v > 1 }
        ' 2>/dev/null || true)
        C4_OLD=$(printf '%s\n' "$C4_CLASSES" | grep -F 'h-[1lh]' | grep -F 'shrink-0' | grep -F 'flex' | grep -F 'items-center' 2>/dev/null || true)
        C4_LINE_SLOT=$(printf '%s\n' "$C4_CLASSES" | grep -E '["[:space:]]line-slot["[:space:]]' | grep -E '["[:space:]]shrink-0["[:space:]]' 2>/dev/null || true)
        if ! grep -q '@row-slot-handcraft-allow:[[:space:]]*[^[:space:]*]' <<<"$NEW_CONTENT" \
           && [ -n "$C4_OLD$C4_LINE_SLOT" ]; then
          cat >&2 <<EOF

┄┄┄ C.4 check_pattern_invariants — row slot handcraft BLOCKER ┄┄┄

[P0] ${FILE_PATH}
偵測自刻 row-layout slot:\`<span class="h-[1lh] shrink-0 flex items-center...">\` 或 \`<span class="line-slot shrink-0">\`
M1+M17 違反 — 該消費 L1 primitive。

⚠️  M19 canonical(2026-05-05 v8):row prefix/suffix slot 必走 patterns/element-anatomy:
  import { ItemPrefix, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
  <ItemPrefix><StartIcon /></ItemPrefix>
  <ItemSuffix>{chevron}</ItemSuffix>

\`<ItemPrefix>\` / \`<ItemSuffix>\` 內部就是一行高格子(\`line-slot shrink-0\`;0.1.0-beta.168 前寫成 \`h-[1lh] shrink-0 flex items-center\`)。
原則正本 = element-anatomy.spec.md「第一行中線」;清單列做法 = item-anatomy.spec.md「Prefix 垂直對齊:items-start + h-[1lh] wrapper」。
例外:行尾 \`// @row-slot-handcraft-allow: <reason>\`

EOF
          record_worst 2
        fi
        ;;
    esac
    ;;
esac

# ── C.8 Empty 上下手寫(P0 BLOCK exit 2;2026-12-08,BL-357)──────────────────────────
# 規則:empty.spec.md「垂直定位(DS 擺,消費端不寫上下 class)」—— Empty 外面的上下由 DS 擺:
#   無框 `placement="page"`、有框(撐滿 / 定高的框、區塊卡片,2026-12-12)`placement="framed"`、DataTable emptyState / DialogBody / SheetBody / AppShell 主內容區與右側面板主體不傳(容器擺)。
#   有框 / 無框看的是空狀態取代的那一塊(2026-12-09)的上下兩邊(2026-12-12,視窗邊緣不算邊):上方還有別的內容(邀請欄下的清單清空)→ 算無框。
#   起因:user 2026-12-08 回報下游 AI 用 Empty 時上下間距常跟規格不一樣(不只 workspace);修前規格把外面的上下交給消費端,
#   值只住散文,DS 自己的範例也各寫一份(py-12 / py-6 / 手寫置中包層)。
# 判法(perl 掃 JSX,剝註解但保留位置;C.2 已依賴 perl,缺 perl 同樣 fail-closed 擋):
#   (1) 每個 <Empty …> 標籤自己的 className(含 cn(…) / 條件式裡的字串;Tailwind 前綴 md: / ! / - 先剝掉):
#       上下內距 / 外距 p py pt pb pbs pbe m my mt mb mbs mbe(值 0 除外)、gap / gap-y / space-y(值 0 除外)、
#       h / min-h / max-h(值 0 / auto / none 除外)、justify-center / place-content-center / self-center / place-self-center。
#   (2) 第一個子元素就是 Empty 的那一層(前面只有空白 / 空的 {} / `{cond &&` / `{cond ?`):
#       讓 Empty 上下置中的 class —— 直欄 flex:justify-center / place-content-center;橫列 flex:items-center / place-items-center;
#       grid:items-center / place-items-center / content-center / place-content-center;其他:content-center / place-content-center。
#       那一層是小寫 DOM 元素、又沒有框(沒有 border / border-N / shadow / ring)時,上下內距 / 外距(同 (1) 的清單)也擋。
#       大寫元件(ScrollArea / TabsContent / DialogBody …)與有框的那一層只判置中:內距是元件或框自己的。
#   (3) 同 (2) 的那一層是小寫 DOM 元素、又沒有框,Empty 卻沒傳 placement → 擋(上下 0,跟規格表不一樣;
#       寫了 {...props} 展開的看不到、當作有傳;那一層宣告 data-layout-body(DS 的撐滿 / 貼內容層,layoutSpace.css 擺)不判)。
#       2026-12-09 規格核對建議 S1 甲。
#   (1)(2) 也判寫在標籤上的 style={{ … }}:padding / margin 與 Top / Bottom / Block / BlockStart / BlockEnd(值 0 除外,
#       簡寫只看上下那兩格;不是字面量的值證明不了是 0,照擋);(2) 只判沒有框的小寫 DOM 層。2026-12-09 規格核對建議 S3。
#   看不到:Empty 經變數傳進容器(DataTable 內部 `{emptyContent}`)、標籤屬性裡的 JSX(`emptyState={<div …><Empty/></div>}` 的外層;
#   Empty 自己那段 (1) 仍判)、Edit 片段沒帶到的外層、Empty 直接放在大寫元件裡或檔案最外層(外層在別的檔)、style={變數}。
# 豁免:Empty 標籤或那一層標籤所在的行、或它的上一行寫 `@empty-placement-ok: <reason>`(冒號 + 理由)。
# 範圍:所有 .tsx(DS 與產品同一支);*.test.* / *.spec.tsx 不判(測試要驗 className 合併)。
# 補充(2026-12-09 規格核對複驗建議 S6 / S7;放在上一行之後,上面兩處被待辦 quoteCoverage 引用的行號不動):
#   (2)(3) 的 `{cond &&` / `{cond ?` 條件裡可以有比較運算子與箭頭函式(`orders.length < 1`、`filter((o) => o.open)`);
#       只有真正的 JSX 標籤(`<` 後接字母、`/` 或 `>`)才表示 Empty 前面還有別的元素(`a<b` 不留空白會被當成標籤、看不到)。
#   (1)(3) 只看 Empty 自己那一層的屬性:屬性值裡的巢狀 JSX(`action={<Button …/>}`、`icon={<CircularProgress …/>}`)先遮掉,
#       裡面元件的 className / style / placement / `{...展開}` 不算 Empty 的(那是 Empty 裡面的東西)。
#   讀屬性值 `{…}` 時認得 JS 字串、樣板字串、行尾 // 註解與巢狀 JSX:巢狀 JSX 文字裡的單引號(`Don't`)、雙引號、反引號照字面,
#       不再被當成字串開頭、把後面的屬性(含 Empty 自己的 placement)或後面的元素算進來;「有沒有傳 placement / 自己的
#       `{...展開}`」只看最外層,屬性值裡的物件展開(`style={{ ...base }}`、`render({ ...o })`)不算。2026-12-09 第三輪核對建議 S10。
case "$FILE_PATH" in
  *.test.*|*.spec.tsx) ;;
  *)
    if grep -qE '<Empty([^A-Za-z0-9_.]|$)' <<<"$NEW_CONTENT"; then
      if ! command -v perl >/dev/null 2>&1; then
        echo '🚨 check_pattern_invariants: required interpreter perl is unavailable — C.8 gate cannot run(fail-closed)' >&2
        exit 2
      fi
      C8_OUT=$(printf '%s' "$NEW_CONTENT" | perl -0777 -ne '
        use strict;
        my $orig = $_;
        my $src = $orig;
        # 剝註解:換成等長空白(位置與行號都對得上);豁免標記另外對原文判
        $src =~ s{/\*.*?\*/}{ (my $m = $&) =~ s/[^\n]/ /g; $m }gse;
        $src =~ s{^([ \t]*)(//[^\n]*)}{ $1 . (" " x length($2)) }gme;
        my @lines = split /\n/, $orig, -1;
        my $len = length $src;
        my @hits;
        my $line_of = sub { my $s = substr($src, 0, $_[0]); return ($s =~ tr/\n//) + 1 };
        my $has_marker = sub {
          my ($from, $to) = @_;
          $from = 1 if $from < 1;
          for my $n ($from .. $to) {
            my $l = $lines[$n - 1];
            next unless defined $l;
            return 1 if $l =~ /\@empty-placement-ok:[ \t]*[^\s*]/;
          }
          return 0;
        };
        # 從 { 走到對應的 } 之後(S10):認得 JS 字串(單 / 雙引號,到換行為止)、樣板字串、行尾 // 註解與巢狀 JSX;
        # 巢狀 JSX 的文字裡的單引號、雙引號、反引號照字面,不當字串開頭。< 只有在值的開頭(前面是 ( , = : ? & | { [ ! > ; 或 return)
        # 才當 JSX,前面是值(a<b、Array<T>)就是比較 / 泛型。$s 是字串參考;到 $end 還沒收尾就回 $end。
        my ($skip_js, $skip_jsx);
        $skip_js = sub {
          my ($s, $i, $end) = @_;
          my $d = 0;
          while ($i < $end) {
            my $c = substr($$s, $i, 1);
            if ($c eq "\"" || $c eq "\x27") {
              my $j = $i + 1;
              while ($j < $end) { my $ch = substr($$s, $j, 1); if ($ch eq "\\") { $j += 2; next } last if $ch eq $c || $ch eq "\n"; $j++ }
              $i = $j + 1;
              next;
            }
            if ($c eq "\x60") {
              my $j = $i + 1;
              while ($j < $end) { my $ch = substr($$s, $j, 1); if ($ch eq "\\") { $j += 2; next } last if $ch eq "\x60"; $j++ }
              $i = $j + 1;
              next;
            }
            if ($c eq "/" && substr($$s, $i + 1, 1) eq "/") { my $n = index($$s, "\n", $i); $i = ($n < 0 || $n > $end) ? $end : $n; next }
            if ($c eq "<" && substr($$s, $i + 1, 1) =~ /^[A-Za-z>]$/) {
              my $k = $i - 1;
              $k-- while $k >= 0 && substr($$s, $k, 1) =~ /\s/;
              my $pc = $k >= 0 ? substr($$s, $k, 1) : "";
              if ($pc eq "" || index("(,=:?&|{[!>;", $pc) >= 0 || ($k >= 5 && substr($$s, $k - 5, 6) eq "return" && ($k == 5 || substr($$s, $k - 6, 1) !~ /[\w\$]/))) {
                $i = $skip_jsx->($s, $i, $end);
                next;
              }
            }
            if ($c eq "{") { $d++; $i++; next }
            if ($c eq "}") { $d--; $i++; return $i if $d <= 0; next }
            $i++;
          }
          return $end;
        };
        # $i 指在 JSX 元素的 < 上,回到整個元素(開標籤、子元素、結束標籤)之後
        $skip_jsx = sub {
          my ($s, $i, $end) = @_;
          $i++;
          while ($i < $end) {
            my $c = substr($$s, $i, 1);
            if ($c eq "\"" || $c eq "\x27") { my $j = index($$s, $c, $i + 1); $i = ($j < 0 || $j >= $end) ? $end : $j + 1; next }
            if ($c eq "{") { $i = $skip_js->($s, $i, $end); next }
            return $i + 2 if $c eq "/" && substr($$s, $i + 1, 1) eq ">";
            if ($c eq ">") { $i++; last }
            $i++;
          }
          while ($i < $end) {
            my $c = substr($$s, $i, 1);
            if ($c eq "{") { $i = $skip_js->($s, $i, $end); next }
            if ($c eq "<") {
              my $n = substr($$s, $i + 1, 1);
              if ($n eq "/") { my $j = index($$s, ">", $i); return ($j < 0 || $j >= $end) ? $end : $j + 1 }
              if ($n =~ /^[A-Za-z>]$/) { $i = $skip_jsx->($s, $i, $end); next }
            }
            $i++;
          }
          return $end;
        };
        # 從標籤名後一路找到開標籤結尾的 >(屬性字串與 {…} 裡的 > 不算)
        my $tag_end = sub {
          my $i = $_[0];
          while ($i < $len) {
            my $c = substr($src, $i, 1);
            if ($c eq "\"" || $c eq "\x27") { my $j = index($src, $c, $i + 1); $i = $j < 0 ? $len : $j + 1; next }
            if ($c eq "{") { $i = $skip_js->(\$src, $i, $len); next }
            last if $c eq ">";
            $i++;
          }
          return $i;
        };
        # Empty 自己那一層的屬性:屬性值 `={…}` 裡有 JSX 標籤的整段遮成等長空白(S7);第二個參數為真 = 每個 `={…}` 都遮
        # (判「有沒有傳 placement / 自己的 {...展開}」只看最外層:屬性值裡的物件展開不算 Empty 自己的,S10)
        my $own_attrs = sub {
          my ($av, $all) = @_;
          my $alen = length $av;
          my $i = 0;
          while ($i < $alen) {
            my $c = substr($av, $i, 1);
            if ($c eq "\"" || $c eq "\x27") { my $j = index($av, $c, $i + 1); $i = $j < 0 ? $alen : $j + 1; next }
            if ($c eq "{") {
              my $j = $skip_js->(\$av, $i, $alen);
              my $v = substr($av, $i, $j - $i);
              substr($av, $i, $j - $i) = " " x ($j - $i) if substr($av, 0, $i) =~ /=\s*$/ && ($all || $v =~ /<(?:[A-Za-z]|>)/);
              $i = $j;
              next;
            }
            $i++;
          }
          return $av;
        };
        # 取 className 的值(字串或 {…} 整段)
        my $class_value = sub {
          my $attrs = $_[0];
          my @vals;
          my $alen = length $attrs;
          while ($attrs =~ /(?<![\w-])className\s*=\s*/g) {
            my $p = $+[0];
            my $c = substr($attrs, $p, 1);
            if ($c eq "\"" || $c eq "\x27") {
              my $e = index($attrs, $c, $p + 1);
              $e = $alen if $e < 0;
              push @vals, substr($attrs, $p + 1, $e - $p - 1);
            } elsif ($c eq "{") {
              my $i = $skip_js->(\$attrs, $p, $alen);
              push @vals, substr($attrs, $p, $i - $p);
            }
          }
          return join(" ", @vals);
        };
        # 切成 class,剝掉前綴(最後一個不在 [] 裡的 :)、! 與負號 → [原字, 本體]
        my $utilities = sub {
          my $v = $_[0];
          my @out;
          while ($v =~ /((?:[^\s"\x27\x60{}(),?\[]|\[[^\]\s"\x27\x60]*\])+)/g) {
            my $t = $1;
            my ($depth, $cut) = (0, -1);
            for my $k (0 .. length($t) - 1) {
              my $ch = substr($t, $k, 1);
              if ($ch eq "[") { $depth++ } elsif ($ch eq "]") { $depth-- if $depth > 0 } elsif ($ch eq ":" && $depth == 0) { $cut = $k }
            }
            my $u = substr($t, $cut + 1);
            $u =~ s/^!//; $u =~ s/!$//; $u =~ s/^-//;
            push @out, [$t, $u] if length $u;
          }
          return @out;
        };
        # 取 style={{ … }} 的物件字面量(只認寫在標籤上的物件;style={變數} 看不到)
        my $style_value = sub {
          my $attrs = $_[0];
          my @vals;
          my $alen = length $attrs;
          while ($attrs =~ /(?<![\w-])style\s*=\s*\{\s*(?=\{)/g) {
            my $p = $+[0];
            my $i = $skip_js->(\$attrs, $p, $alen);
            push @vals, substr($attrs, $p, $i - $p);
          }
          return @vals;
        };
        # style 物件裡的上下 padding / margin(值 0 除外;不是字面量的值證明不了是 0,照擋)
        my $style_bad = sub {
          my @bad;
          for my $obj (@_) {
            while ($obj =~ /(?:^|[\s,{])["\x27]?(padding|margin)(Top|Bottom|Block|BlockStart|BlockEnd)?["\x27]?\s*:\s*("[^"]*"|\x27[^\x27]*\x27|\x60[^\x60]*\x60|[^,}]+?)\s*(?=[,}])/g) {
              my ($base, $side, $raw) = ($1, $2 // "", $3);
              my $v = $raw;
              my $literal = 0;
              if ($v =~ /^["\x27](.*)["\x27]$/s || ($v =~ /^\x60(.*)\x60$/s && $v !~ /\$\{/)) { $v = $1; $literal = 1 }
              elsif ($v =~ /^-?\d+(?:\.\d+)?$/) { $literal = 1 }
              my $zero = 0;
              if ($literal) {
                my @t = split " ", $v;
                my @vert = $side eq "" ? ($t[0], $t[2] // $t[0]) : $side eq "Block" ? ($t[0], $t[1] // $t[0]) : ($t[0]);
                $zero = (@t && !grep { !defined($_) || $_ !~ /^-?0(?:\.0+)?(?:px|rem|em|%)?$/ } @vert) ? 1 : 0;
              }
              push @bad, "style $base$side: $raw" unless $zero;
            }
          }
          return @bad;
        };
        my $is_zero = sub { return $_[0] =~ /^(?:0|\[0(?:px|rem|em|%)?\])$/ };
        my $vspace = qr/^(?:p|py|pt|pb|pbs|pbe|m|my|mt|mb|mbs|mbe)-(.+)$/;
        my $empty_bad = sub {
          my @bad;
          for my $pair ($utilities->($_[0])) {
            my ($t, $u) = @$pair;
            if ($u =~ $vspace || $u =~ /^(?:gap(?!-x-)|gap-y|space-y)-(.+)$/) { push @bad, $t unless $is_zero->($1); next }
            if ($u =~ /^(?:h|min-h|max-h)-(.+)$/) { my $v = $1; push @bad, $t unless $is_zero->($v) || $v eq "auto" || $v eq "none"; next }
            push @bad, $t if $u =~ /^(?:justify-center|place-content-center|self-center|place-self-center)$/;
          }
          return @bad;
        };
        my $is_framed = sub {
          return scalar grep { $_->[1] =~ /^(?:border(?:-\d+|-\[[^\]]+\])?|shadow(?:-(?!none$)\S+)?|ring(?:-\d+)?)$/ } $utilities->($_[0]);
        };
        my $wrapper_bad = sub {
          my ($v, $is_dom) = @_;
          my @u = $utilities->($v);
          my %has = map { $_->[1] => 1 } @u;
          my $framed = $is_framed->($v);
          my $col = $has{"flex-col"} || $has{"flex-col-reverse"};
          my $flex = $has{"flex"} || $has{"inline-flex"};
          my $grid = $has{"grid"} || $has{"inline-grid"};
          my @center = $flex && $col ? qw(justify-center place-content-center)
            : $flex ? qw(items-center place-items-center)
            : $grid ? qw(items-center place-items-center content-center place-content-center)
            : qw(content-center place-content-center);
          my %center = map { $_ => 1 } @center;
          my @bad;
          for my $pair (@u) {
            my ($t, $u) = @$pair;
            if ($center{$u}) { push @bad, $t; next }
            if ($is_dom && !$framed && $u =~ $vspace) { push @bad, $t unless $is_zero->($1) }
          }
          return @bad;
        };
        # (1) 每個 <Empty> 自己的 className(含標籤屬性裡的 Empty)
        while ($src =~ /(?<![\w\$)\].])<Empty(?![\w.])/g) {
          my ($start, $name_end) = ($-[0], $+[0]);
          my $end = $tag_end->($name_end);
          my $own = $own_attrs->(substr($src, $start, $end - $start));
          my @style = $style_bad->($style_value->($own));
          my @bad = ($empty_bad->($class_value->($own)), @style);
          pos($src) = $name_end;
          next unless @bad;
          my ($l1, $l2) = ($line_of->($start), $line_of->($end));
          next if $has_marker->($l1 - 1, $l2);
          push @hits, "$l1: <Empty> 自己的 " . (@style ? "className / style" : "className") . " 寫了上下 / 置中:" . join(" ", @bad);
        }
        # (2) 第一個子元素就是 Empty 的那一層(同 C.2 的標籤堆疊;標籤屬性裡的 JSX 不進堆疊)
        my @stack;
        pos($src) = 0;
        while ($src =~ /(?<![\w\$)\].])<(\/?)([A-Za-z][\w.]*|(?=>))/g) {
          my ($closing, $name, $start, $name_end) = ($1, $2, $-[0], $+[0]);
          my $i = $tag_end->($name_end);
          my $self_close = ($i < $len && $i > 0 && substr($src, $i - 1, 1) eq "/") ? 1 : 0;
          my $end = $i < $len ? $i + 1 : $len;
          my $attrs = substr($src, $start, $i - $start);
          pos($src) = $end;
          if ($closing eq "/") {
            for (my $k = $#stack; $k >= 0; $k--) { if ($stack[$k]{name} eq $name) { splice(@stack, $k); last } }
            next;
          }
          if ($name eq "Empty" && @stack) {
            my $p = $stack[-1];
            my $gap = substr($src, $p->{end}, $start - $p->{end});
            if ($gap =~ /^\s*(?:\{\s*\}\s*)*(?:\{(?:[^<{}]|<(?![A-Za-z\/>]))*?(?:&&|\?)\s*\(?\s*)?$/) {
              my $pclass = $class_value->($p->{attrs});
              my $is_dom = $p->{name} =~ /^[a-z]/ ? 1 : 0;
              my $bare = $is_dom && !$is_framed->($pclass);
              my @bad = $wrapper_bad->($pclass, $is_dom);
              push @bad, $style_bad->($style_value->($p->{attrs})) if $bare;
              my ($pl1, $pl2) = ($line_of->($p->{start}), $line_of->($p->{end}));
              my ($el1, $el2) = ($line_of->($start), $line_of->($end));
              my $marked = $has_marker->($pl1 - 1, $pl2) || $has_marker->($el1 - 1, $el2);
              push @hits, "$pl1: 只包著 Empty 的 <$p->{name}> 寫了上下 / 置中:" . join(" ", @bad) if @bad && !$marked;
              # (3) 沒有框的手寫 DOM 層裡直接放 Empty、又沒傳 placement → 上下 0(展開 {...props} 看不到,當作有傳;
              #     那一層宣告 data-layout-body = DS 的撐滿 / 貼內容層,由 layoutSpace.css 擺,不判)
              push @hits, "$el1: <Empty> 是沒有框的 <$p->{name}> 的第一個子元素、又沒傳 placement(上下 0)"
                if $bare && !$marked && $own_attrs->($attrs, 1) !~ /(?<![\w-])placement\s*=|\{\s*\.\.\./
                  && $p->{attrs} !~ /(?<![\w-])data-layout-body(?![\w-])/;
            }
          }
          push @stack, { name => $name, attrs => $attrs, start => $start, end => $end } unless $self_close;
        }
        my %seen;
        print join("\n", grep { !$seen{$_}++ } @hits), (@hits ? "\n" : "");
      ')
      C8_RC=$?
      if [ "$C8_RC" -ne 0 ]; then
        printf 'GOVERNANCE_INTEGRITY: pattern invariants C.8 scanner failed (perl exit %s)\n' "$C8_RC" >&2
        exit 70
      fi
      if [ -n "$C8_OUT" ]; then
        C8_SHOW=$(printf '%s\n' "$C8_OUT" | head -8)
        cat >&2 <<EOF

┄┄┄ C.8 check_pattern_invariants — Empty 上下手寫 BLOCKER ┄┄┄

[P0] ${FILE_PATH}
${C8_SHOW}

Empty 外面的上下(上下留白、垂直置中)由 DS 擺,消費端不寫(empty.spec.md「垂直定位」):
  無框(頁面區段、沒有外框的分頁內容)            → <Empty placement="page" …/>(上下各 2 × --layout-space-bottom)
  有框:高度固定、上下兩邊都是畫出來的邊(定高的框) → <Empty placement="framed" …/>(撐滿剩下的高、垂直置中;
                                                    外層是 flex 直欄,或 Empty 是它唯一的子元素;視窗邊緣不算邊)
  有框:區塊卡片(高度跟著內容)只有空狀態         → <Empty placement="framed" …/>(上下各 --layout-space-bottom;卡片只寫左右內距)
  DataTable / DialogBody / SheetBody / AppShell 主內容區與右側面板主體 → 不傳 placement:DataTable 用 emptyState,其他只放一個 Empty
  有框 / 無框看的是空狀態取代的那一塊的上下兩邊:上方還有別的內容(例:邀請欄下的清單清空)、下緣是視窗底 → 算無框
左右(px)照容器規則可寫;整頁標題用 titleAs="h1"(不在外層另包 h1)。
  ❌ <div className="py-12"><Empty …/></div>      ✅ <Empty placement="page" …/>
  ❌ <div className="flex h-full items-center justify-center"><Empty …/></div>
                                                  ✅ <div className="flex h-full flex-col"><Empty placement="framed" …/></div>
  ❌ <section><Empty …/></section>(沒有框、沒傳 placement → 上下 0)
                                                  ✅ <section><Empty placement="page" …/></section>
  ❌ <Empty style={{ paddingTop: 64 }} …/>         ✅ 同上表選 placement(style 的上下 padding / margin 一樣不寫)
真有理由不照表 → Empty 標籤或那一層標籤所在的行、或上一行寫 \`@empty-placement-ok: <reason>\`

EOF
        record_worst 2
      fi
    fi
    ;;
esac

exit $WORST
