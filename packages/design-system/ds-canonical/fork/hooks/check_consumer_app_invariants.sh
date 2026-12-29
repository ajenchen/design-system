#!/bin/bash
# check_consumer_app_invariants.sh — P0 BLOCKER ×4 — consumer app DS 使用紀律(2026-05-27/28 user directive 家族)
#
# 2026-06-11 四支獨立 hook 併成一支(user 拍板「照你建議做」):r1_no_ds_catalog、r2_story_baseline、r3_ds_primitive_misuse、r4_app_story_title。
# 各規則跑在獨立子 shell:規則內 exit 不中斷其他規則;任一 exit 2 → 整體 exit 2。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#常見應用 「| Dialog Cancel / Back | **tertiary** |」
# @implements packages/design-system/src/components/Button/button.spec.md#Variant — 視覺強調等級 「關閉、Close 只給離開用」
# @implements packages/design-system/ds-canonical/references/build-ui-canonicals.md#既有 DS 元件 / primitive 優先消費 「任何視覺 / 行為命中既有元件 → 必消費,不 hand-craft raw HTML 繞過」
# @implements packages/design-system/src/tokens/color/color.spec.md#Action — Primary 「**連結 hover = 換色(`text-primary-hover`),不用底線**」
# @implements packages/design-system/src/components/AppShell/app-shell.spec.md#Consumer 紀律 「❌ 禁:`sidebar={<div>...</div>}`(應傳 `<Sidebar>` primitive,確保視覺 SSOT」
# @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#分隔線幾何 「也不再用 `<Separator>` 畫 action region 群組線」
# @implements packages/design-system/src/components/Separator/separator.spec.md#Consumer 手動放 → Separator 元件 「旁邊是按鈕的 action region 群組線不在此列,用 `<ButtonDivider />`」
# @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#兩欄 dialog 組合 canonical 「**各欄自帶 `<ScrollArea>` 獨立捲動**——禁兩欄共用單一 ScrollArea / 共用一條捲軸」
# @implements packages/design-system/ds-canonical/rules/story-rules.md#預設開啟的模態浮層 story 「讀者操作後才開啟模態浮層。截圖、無障礙和互動測試需要的開啟快照集中在 `test-only` 的 `OpenSnapshot`」
# @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「產品頁的第一層依資料夾區分。」
# @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「產品的共用層依 `governance/shared-workspaces.json` 登記，名稱取自 `packages/` 下第一層目錄。」
# @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「| 應用程式 `apps/` | `Apps/{app-kebab-name}/{Page Purpose}` |」
# @implements packages/design-system/ds-canonical/rules/story-rules.md#Title 命名與顯示 「| 已登記的共用層 `packages/` | `Packages/{name}/{Page Purpose}` |」
# @implements packages/design-system/ds-canonical/rules/ui-development.md#Tailwind 5 條核心 「**禁 `shadow-sm/md/lg`」
# @implements packages/design-system/ds-canonical/rules/ui-development.md#Tailwind 5 條核心 「硬寫色值」
# @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#4. Dismiss icon button 「header 內**所有 field-height 控件**(Button / Input / Select / SegmentedControl / Combobox 等)一律 `sm`,禁混雜不同 field height」
# @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#Row primitives 必須共用的規格 「分組標題帶總數時 = **標題靠左、純數字靠右**(space-between,即 suffix slot 位置 `ml-auto`)」
# @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#Row primitives 必須共用的規格 「(1) chevron = **title 後的 suffix inline action**(非 prefix、非獨立按鈕群)」
# @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#Search 的角色判斷 「過濾當前視圖的資料 | **業務** | Data table / Kanban / list 的搜尋框，和 filter / sort / group 同類」
# @implements packages/design-system/src/tokens/elevation/elevation.spec.md#產品怎麼寫疊放 「外層容器加 `isolate`,裡面幾層、多大的數字都行。沒有 `isolate` 就用 20 以內」
# @implements packages/design-system/src/tokens/motion/motion.spec.md#產品怎麼寫動效 「產品可以自己做任何轉場和動畫。只有一條規則:時間用 DS 的值。」
# @implements packages/design-system/src/tokens/token-system.spec.md#產品可以改到 DS 元件的哪裡(2026-12-22) 「**自己的東西自由改;DS 畫在元件裡面的東西,寫一句理由才放行**」
# @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 類型 「`indicator="switch"` 開關外觀 = 單獨一個即時生效的設定(全寬顯示)」
# @implements packages/design-system/src/tokens/color/color.spec.md#Surface 分層（非常重要） 「(黏住的欄頭、操作列)也是遮蓋別人,底要不透明」
# @implements packages/design-system/src/components/FileItem/file-item.spec.md#`surface="form"`(預設)— 表單 / 訊息附件 「| Row-click | **`onClick` 為主要 affordance** → **預設 FileViewer 開啟**」
# @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#六、溢出選單 「**溢出按鈕預設最低視覺重量（無框 icon-only）**：同一排別的鈕有框，不是替它加框的理由」
# @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#六、溢出選單 「產品有自己的合理理由可以加框，在那一顆上面寫一句理由（`@ds-misuse-allow: <理由>`）」
# @implements packages/design-system/src/components/Field/field-controls.spec.md#null / undefined 值(2026-07-08 user 拍板 — 半形 hyphen + editable × surface 分流) 「**打開的那一處寫一句理由**(`@ds-misuse-allow: <理由>`,同一行或緊接的上一行),沒寫時產品的檢查會擋」

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
# 共用註解遮罩(2026-11-27 r72:r3 的 C24 / C25 對遮掉註解後的內容判,註解裡引用的範例碼不算;豁免標記照舊對原文判)
source "$(dirname "$0")/lib/_comment_mask.sh" 2>/dev/null || {
  printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: comment mask helper unavailable\n' >&2
  exit 70
}
# 產品登記過的共用層(BL-153):r1–r3 的範圍判斷用 governance_in_shared_workspace;r4 對共用層的 story title 見 r4 前的
# SHARED_STORY_TITLE_PREFIX(Packages/<名>/;冒用 Apps/ 或其他前綴都擋)
source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || {
  printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: shared-workspace resolver unavailable\n' >&2
  exit 70
}

set -uo pipefail
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: hook integrity helper unavailable\n' >&2
  exit 70
}

# ── Shared: 中和 consumer 自有 local 元件的裸 tag(named-import 除鏽的反向保護,2026-07-10 N6 根治)──
# 多數 r2/r3 pattern 用 `<(DS\.)?X`(named-import 除鏽,抓 fork 用 named import `<Dialog>` 繞過
# `<DS.>` 前綴)→ 但會誤殺 consumer 自有的同名 local 元件。判準:裸 <X> 只在「明確 named-import
# 自非 DS 模組」(local './x' 或他 package)時才確定是 consumer 自有 → 中和成 <LOCAL_X;
# 無 import(fixture 慣例)或 DS-package import → 視為 DS,保留(維持除鏽 intent)。
# namespace <DS.X>(capture 到 "DS" token → skip)/ raw 小寫 HTML tag 不受影響。
neutralize_local_tags() {
  local content="$1"
  # 只有 named import 與標籤同時出現才有東西可替換。沒匯入 DS 的檔仍須跑其餘規則。
  if [[ "$content" != *import* || "$content" != *'<'* ]]; then printf '%s' "$content"; return; fi
  # 名單從攤平的副本抽(抓跨行 import block);替換在原文上做、保留原換行
  # (r2 的空 @story-baseline: marker 偵測是逐行的,flatten 會讓下一行內容誤填空 marker → P4)。
  # 名稱按位元組序逐一替換,不合成 alternation:A 與 LOCAL_A 同時匯入時要連續替換。標籤名後面是換行的那一種不換(舊寫法逐行 sed 也不換)。
  # 一支 perl 做完(BL-626:原本 tr / grep / sed / sort 九個子行程串起來,每個檔呼叫 3–4 次)。
  printf '%s' "$content" | perl -0777 -e '
    my $text = <STDIN> // "";
    (my $flat = $text) =~ tr/\n/ /;
    my %names;
    while ($flat =~ /(import\s*\{([^}]*)\}\s*from\s*[\x27"][^\x27"]+[\x27"])/ag) {
      my ($statement, $list) = ($1, $2);
      next if $statement =~ m{from\s*[\x27"]\@qijenchen/design-system}a;
      for my $name (split /,/, $list) {
        $name =~ s/^.*\sas\s+([A-Za-z0-9_]+).*$/$1/a;
        $name =~ s/\s//ag;
        $names{$name} = 1 if $name ne "DS" && $name =~ /\A[A-Z][A-Za-z0-9_]*\z/;
      }
    }
    for my $name (sort keys %names) {
      $text =~ s{<(/?)$name([ \t\x0b\f\r/>])}{<$1LOCAL_$name$2}g;
    }
    print $text;
  ' || return 70
  return
}

r1_no_ds_catalog() {
set -uo pipefail

# Only check consumer storybook files
if ! grep -qE '(^|/)(apps|consumer)/.*\.stories\.tsx$' <<<"$FILE" \
  && ! { case "$FILE" in *.stories.tsx) governance_in_shared_workspace "$FILE" ;; *) false ;; esac; }; then exit 0; fi
# Skip DS source
if grep -qE 'packages/design-system/src/' <<<"$FILE"; then exit 0; fi

[ -z "$CONTENT" ] && exit 0

# Escape clause — 2026-06-03 修(同 R8 fragment-vs-file bug class):Edit 只送 new_string 片段,
# 但 @consumer-catalog-allow marker 在檔頭(不在每次 edit 的片段裡)→ 編輯有 marker 的 portal 檔
# 任一非 marker 行就被誤擋。本 hook 是 PostToolUse(檔已落 disk)→ 補查整檔 marker。
if grep -q '@consumer-catalog-allow:' <<<"$CONTENT"; then exit 0; fi
if [ -f "$FILE" ] && grep -q '@consumer-catalog-allow:' <<<"$(governance_real_markers "$(cat "$FILE" 2>/dev/null)")"; then exit 0; fi

VIOLATIONS=""

# Pattern 1: file basename forbidden
basename=$(basename "$FILE" .stories.tsx)
# 2026-11-27(上游判定 E18):範本的 import smoke 改名 DsImportSmoke.stories.tsx(不再是 catalog 檔名),
# AllDsComponents 的 portal 專屬例外一併拿掉 —— catalog 檔名一律擋,真有需要走上方 @consumer-catalog-allow。
if grep -qE '^(EveryDsComponent|AllDsComponents|AllComponents|DsCatalog|EveryComponent)$' <<<"$basename"; then
  VIOLATIONS="${VIOLATIONS}  - File basename '$basename' = catalog pattern. PW 不該重寫 DS catalog.\n"
fi

# Pattern 2: title claims per-component default
if grep -qE "title:.*['\"](所有 DS 元件|Every DS Component|All DS Components.*render|每元件 default)" <<<"$CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - Story title claims per-component default render. PW catalog 只可 import smoke + DS portal proxy.\n"
fi

# Pattern 3: iterate-render anti-pattern
if grep -qE 'Object\.keys\(DS\)\.(map|forEach)' <<<"$CONTENT" || \
   grep -qE 'Object\.entries\(DS\)\.(map|forEach)' <<<"$CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - Detected Object.keys/entries(DS).map iterate-render pattern. 禁 iterate render DS exports.\n"
fi

# Pattern 4: mass hand-mock(≥5 different <DS.X> tags in same file)
DS_TAG_COUNT=$(printf '%s' "$CONTENT" | governance_mask_comments | grep -oE '<DS\.[A-Z][a-zA-Z]+' | sort -u | wc -l | tr -d ' ')
if [ "$DS_TAG_COUNT" -ge 5 ]; then
  VIOLATIONS="${VIOLATIONS}  - Detected ${DS_TAG_COUNT} distinct <DS.X> renders in single file. 大量 hand-mock = drift risk(per 2026-05-27 7-bug 錨例). 重構成 single composition demo.\n"
fi

if [ -n "$VIOLATIONS" ]; then
  cat >&2 << EOF
🚨 CONSUMER-NO-DS-CATALOG BLOCKER(P0,2026-05-27 user 永久 directive「確保跟 ds repo 一模一樣」)

  Consumer file $FILE 違反:
$(echo -e "$VIOLATIONS")
  分工:
    - DS owns per-component canonical pixels(all inventory-discovered components × applicable story tiers in DS Storybook)
    - PW(consumer)owns 真實業務 composition demos(AppShell Dashboard etc.)
    - Catalog → DS canonical Storybook iframe/link proxy,**禁** PW 重寫 <DS.X minimal mock>

  歷史錨點 2026-05-27 7 bugs:CircularProgress size=32 hardcode / RadioGroup raw item 沒 SelectionItem / DataTable mock 欄位語意薄弱 / LinkInput placeholder mock / Empty 缺說明 / Overlay trigger-only / Tooltip context — ALL 從 PW hand-mock minimal-prop drift.

  修法 2 選 1:
    (a) 改成 import smoke + 連到 DS canonical Storybook 的入口(per template apps/template/src/DsImportSmoke.stories.tsx)
    (b) Escape:加 \`// @consumer-catalog-allow: <rationale>\` 顯式 documented

  完整 SSOT → DS package ds-story-manifest.json
EOF
  exit 2
fi

exit 0
}

r2_story_baseline() {
set -uo pipefail

# Only check consumer storybook files
if ! grep -qE '(^|/)(apps|consumer)/.*\.stories\.tsx$' <<<"$FILE" \
  && ! { case "$FILE" in *.stories.tsx) governance_in_shared_workspace "$FILE" ;; *) false ;; esac; }; then exit 0; fi
if grep -qE 'packages/design-system/src/' <<<"$FILE"; then exit 0; fi

[ -z "$CONTENT" ] && exit 0

# 理由不可空白。註解結尾不算理由。
if grep -qE '@story-baseline-allow:[[:space:]]*(\*/\}?)?[[:space:]]*$' <<<"$CONTENT"; then
  BLANK_ALLOW=1
else
  BLANK_ALLOW=0
fi

# High-risk DS primitives requiring baseline marker(名單 = lib/_story_baseline_target.sh,check_ds_anchor_preflight.sh 同一份)
source "$(dirname "$0")/lib/_story_baseline_target.sh" 2>/dev/null \
  || governance_hook_integrity_fail 'story-baseline target resolver unavailable'
HIGH_RISK_PRIMITIVES=$GOVERNANCE_STORY_BASELINE_HIGH_RISK

# Detect usage(named-import 除鏽:namespace <DS.X> + DS-named-import 的裸 <X> 皆計入;
# consumer 自有 local 元件已由 neutralize_local_tags 中和成 <LOCAL_X 不會誤匹配;N6 over-broad guard;shared helper SSOT)
# USED 空 = 這個檔不必寫標記:沒有用到高風險元件,或寫了有理由的豁免。
USED=''
if ! grep -qE '@story-baseline-allow:|@consumer-catalog-allow:' <<<"$CONTENT"; then
  LOCALIZED=$(neutralize_local_tags "$CONTENT") || governance_hook_integrity_fail 'local component mapping failed'
  # 註解裡提到 <Dialog> 不是用了它(BL-836)
  USED=$(printf '%s' "$LOCALIZED" | governance_mask_comments | grep -oE "<(DS\.)?($HIGH_RISK_PRIMITIVES)\\b" | sort -u | awk 'NR <= 10')
fi

# 標記的目標要存在(2026-12-19,BL-715):寫法認得出的標記,不論這個檔必不必寫,指到的 story 檔與 export 都要在已安裝的 DS 套件裡
# 找得到(lib/_story_baseline_target.sh;check_ds_anchor_preflight.sh 共用同一份)。寫法認不出的,只在必寫標記的檔擋(2026-12-22,BL-837)。
if grep -qE '@story-baseline:[[:space:]]*\S' <<<"$CONTENT"; then
  BAD_BASELINE=$(printf '%s' "$CONTENT" | governance_story_baseline_bad_targets "$(dirname "$0")")
  case $? in
    0) ;;
    70) printf '🚨 GOVERNANCE_INTEGRITY: story-baseline 標記量不到 —— 找不到已安裝的 DS 套件(node_modules/@qijenchen/design-system):%s\n' "$FILE" >&2; exit 70 ;;
    *) printf '🚨 GOVERNANCE_INTEGRITY: story-baseline target resolver failed:%s\n' "$FILE" >&2; exit 70 ;;
  esac
  BAD_BASELINE=$(printf '%s\n' "$BAD_BASELINE" | governance_story_baseline_blocking "$([ -n "$USED" ] && echo 1 || echo 0)")
  if [ -n "$BAD_BASELINE" ]; then
    # 訊息本體共用 lib 的 governance_story_baseline_report:寫法認不出與範例不存在分開講(eng32h 修正輪,BL-715 (1) 訊息照實)
    {
      printf '🚨 CONSUMER-STORY-BASELINE BLOCKER:@story-baseline 標記對不到 DS 範例\n\n  File %s:\n' "$FILE"
      printf '%s\n' "$BAD_BASELINE" | governance_story_baseline_report
    } >&2
    exit 2
  fi
fi

if [ "$BLANK_ALLOW" = "1" ]; then
  printf 'CONSUMER-STORY-BASELINE BLOCKER: @story-baseline-allow 請說明無適用範例的原因，%s\n' "$FILE" >&2
  exit 2
fi

if [ -z "$USED" ]; then exit 0; fi

# Check for @story-baseline: marker
if grep -qE '@story-baseline:[[:space:]]*\S' <<<"$CONTENT"; then exit 0; fi

cat >&2 << EOF
🚨 CONSUMER-STORY-BASELINE BLOCKER(P0,2026-05-27)

  Consumer file $FILE 用高風險 DS primitive 但無 \`// @story-baseline:\` marker:
$(echo "$USED" | sed 's/^/    • /')

  標記是「寫之前讀過最相近的 DS 範例」的引用(composition-fidelity.md「機制三層」層 1):先讀那個範例、照它的結構寫,
  再把它引在檔裡;標記指到的 story 檔與 export 要在已安裝的 DS 套件裡找得到。不做截圖比對 —— 用對 DS 由層 2 的靜態檢查判
  (同一支 hook 的 r3、check_layout_space_magic_numbers.sh 等)。

  High-risk list:DataTable / Dialog / Sheet / Popover / DropdownMenu / Tooltip /
  HoverCard / LinkInput / RadioGroup / CircularProgress / AppShell / Sidebar.

  修法 2 選 1:
    (a) 加 marker(檔頭或 story body):
        // @story-baseline: @qijenchen/design-system/components/<Name>/<name>.stories.tsx#<ExportName>
        例:// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse
    (b) Escape:\`// @story-baseline-allow: <rationale>\` 顯式 documented exception
        (eg. pure behavior test)

  完整 mapping → node_modules/@qijenchen/design-system/ds-story-manifest.json(DS package ship)
EOF
exit 2
}

# @ds-misuse-allow 只放行寫了理由的那一處(同一行,或緊接上一行的獨立註解;理由至少 8 個字,與 lint-ds-internal-imports.mjs 同一個判法):
# 把那一行的程式換成空白再判;開標籤或模板字串從那一行開始、跨到後面幾行的,換到它結尾(屬性大括號裡另外寫的元素不算,照判)。以前一句標記放行整個檔、三十幾條規則一起不跑。
_r3_drop_allowed() {
  local name="${2:-ds-misuse-allow}" masked
  [[ "$1" == *"@$name:"* ]] || { printf '%s' "$1"; return 0; }
  masked=$(printf '%s' "$1" | governance_mask_comments) || return 70
  # 兩份一起走 stdin(大檔放進環境變數會超過系統上限)
  printf '%s\0%s' "$1" "$masked" | R3_MARKER="$name" perl -0777 -e '
    use strict; use warnings; my $marker = quotemeta $ENV{R3_MARKER};
    # 專用標記的理由照舊寫了就算(consumer-governance.md「Reasoned exemptions」的額度另外管);看整塊結構才成立的那三條,管到那個元素結束
    my $least = $ENV{R3_MARKER} eq "ds-misuse-allow" ? 8 : 1; my $block = $ENV{R3_MARKER} =~ /^(?:section-header|handcraft-table|two-pane-dialog)-ok$/;
    my $tag_end = sub { my ($s, $k) = @_; my $d = 0;
      for (pos($s) = $k; $s =~ /("[^"]*"|\x27[^\x27\n]*\x27|\x60[^\x60]*\x60|[{}>])/g;) { if ($1 eq "{") { $d++ } elsif ($1 eq "}") { $d-- } elsif ($1 eq ">" && $d <= 0) { return $-[0] } }
      return length $s };
    my ($text, $masked) = split /\0/, <STDIN> // "", 2;
    my @raw = split /\n/, $text, -1; my @code = split /\n/, $masked, -1;
    push @code, "" while @code < @raw;
    my $view = join "\n", @code[0 .. $#raw]; my (@at, %cover); my $at = 0;
    for (@code[0 .. $#raw]) { push @at, $at; $at += length($_) + 1 }
    for my $i (0 .. $#raw) {
      next unless $raw[$i] =~ m{\@$marker:\s*(.*)};
      (my $reason = $1) =~ s{\s*\*/.*}{}; utf8::decode($reason);
      next if length($reason) < $least || $reason !~ /[\p{L}\p{N}]/;
      my $n = $i;
      # 獨立註解管下一行;註解還沒寫完(多行)就接著往下找到第一行程式
      if ($code[$n] !~ /[^\s{}]/) { $n++; $n++ while $n < $#raw && $code[$n] !~ /\S/ && $raw[$n] =~ /\S/ }
      $cover{$n} = 1 if $n <= $#raw;
    }
    for my $n (keys %cover) {
      my ($from, $to) = ($at[$n], $at[$n] + length $code[$n]); my @span = ([$from, $to]);
      pos($view) = $from;
      while ($view =~ /(?<![\w)\]])<[A-Za-z][\w.]*/g && $-[0] < $to) {
        my ($k, $depth, $start, @own) = ($+[0], 0, $-[0]); my $tag_at = $start;
        pos($view) = $k;
        while ($view =~ /("[^"]*"|\x27[^\x27\n]*\x27|\x60[^\x60]*\x60|(?<![\w)\]])<[A-Za-z]|[{}>])/g) {
          my ($t, $here) = ($1, $-[0]);
          if ($t eq "{") { $depth++ } elsif ($t eq "}") { last if --$depth < 0; $start = $here if !$depth && !defined $start }
          elsif ($t =~ /^</) { if ($depth && defined $start) { push @own, [$start, $here]; $start = undef } }
          elsif ($t eq ">" && !$depth) { push @span, @own, [$start, pos $view]; last }
        }
        if ($block) {
          my ($name) = substr($view, $tag_at) =~ /\A<([\w.]+)/; my $e = $tag_end->($view, $k);
          if ($name && substr($view, $e - 1, 1) ne "/") {
            my $open = 1; my $rest = substr $view, $e + 1;
            while ($open && $rest =~ m{<(/?)\Q$name\E(?![\w.])}g) {
              if ($1) { $open-- } else { $open++ if substr($rest, $tag_end->($rest, $+[0]) - 1, 1) ne "/" }
              push @span, [$e, $e + 1 + pos $rest] unless $open;
            }
          }
        }
        pos($view) = $k;
      }
      (my $ticks = $view) =~ s/(["\x27])\x60\1/   /g; # 單獨一個反引號的字串不是模板字串的開頭
      my $before = () = substr($ticks, 0, $from) =~ /\x60/g; my $inside = () = substr($ticks, $from, $to - $from) =~ /\x60/g;
      if ($before % 2 == 0 && $inside % 2) { my $close = index $ticks, "\x60", $to; push @span, [$to, $close + 1] if $close >= 0 }
      for (@span) {
        my ($a, $size) = ($_->[0], $_->[1] - $_->[0]);
        (my $gap = substr $text, $a, $size) =~ s/[^\n]/ /g;
        substr($text, $a, $size) = $gap;
      }
    }
    # 簽名靠變數名的那條:理由寫在宣告那一行,同一個變數後面的使用處不用再寫;Chevron 只有匯入那一行提到不算使用
    if ($ENV{R3_MARKER} eq "form-validation-ok") {
      my %named; for my $n (keys %cover) { $named{$1} = 1 while $code[$n] =~ /\[\s*(showErrors?|submitAttempt|attemptedSubmit)\b/g }
      for my $v (keys %named) { $text =~ s/\b$v\b/" " x length $v/ge }
    }
    $text =~ s{^(import\b[^;\n]*)}{" " x length $1}gem if %cover && $ENV{R3_MARKER} eq "section-header-ok";
    print $text;
  '
}

r3_ds_primitive_misuse() {
[[ "$CONTENT" == *'@ds-misuse-allow:'* ]] || { _r3_judge; return; }
( R3_ALLOWED_LINES=1; _r3_judge ) 2>"$_CAPTURE_DIR/r3.allowed"
local rc=$?
if [ "$rc" = 2 ]; then
  # 拿掉放行的那一行,可能連帶拿掉別條規則要看的字(例:SelectionItem):原文沒有的違規不算。
  ( _r3_judge ) 2>"$_CAPTURE_DIR/r3.original"
  case $? in
    0) exit 0 ;;
    2) _confirmed_violations "$_CAPTURE_DIR/r3.allowed" "$_CAPTURE_DIR/r3.original" >"$_CAPTURE_DIR/r3.kept" || exit 0
       cat "$_CAPTURE_DIR/r3.kept" >&2; exit 2 ;;
    *) cat "$_CAPTURE_DIR/r3.original" >&2; exit 70 ;;
  esac
fi
cat "$_CAPTURE_DIR/r3.allowed" >&2
exit "$rc"
}

# 這幾條規則各有專用標記(訊息裡寫著 @<標記>:)。判法與 @ds-misuse-allow 相同,差別只在它只放行自己那一條(BL-1001:以前寫一次就放行整個檔):
# 拿掉標記管的那一處再判一次,那一條還在 = 有別處沒寫理由,照擋;訊息換成剩下的那幾處。
_R3_RULE_MARKERS='cat-solid-ok count-in-label-ok dialog-chrome-ok dropdown-item-control-ok empty-value-ok field-width-ok footer-cancel-variant-ok form-validation-ok handcraft-table-ok header-control-size-ok landmark-muted-ok nav-row-handcraft-ok search-right-ok section-header-ok selectmenu-direct-ok size-param-classname-ok submit-disabled-ok two-pane-dialog-ok'
_r3_judge() {
  local marker found="$_CAPTURE_DIR/r3.found"
  [ -z "$CONTENT" ] || ( _r3_rules ) 2>"$found"
  case $? in 0) exit 0 ;; 2) ;; *) cat "$found" >&2; exit 70 ;; esac
  for marker in $_R3_RULE_MARKERS; do
    [[ "$CONTENT" == *"@$marker:"* ]] && grep -qF "@$marker:" "$found" || continue
    ( R3_EXEMPT_RULE="$marker"; _r3_rules ) 2>"$found.rest"
    case $? in 0 | 2) ;; *) cat "$found.rest" >&2; exit 70 ;; esac
    perl -e '
      use strict; use warnings;
      my ($marker, @file) = @ARGV; my ($found, $rest) = map { local (@ARGV, $/) = $_; scalar(<>) // "" } @file;
      my $name = sub { my ($n) = $_[0] =~ /\A  - (.*?)(?:\(|\xEF\xBC\x88|\xE2\x86\x92|\z)/s; $n };
      my %rest = map { $name->($_) => $_ } grep { /\A  - / } split /\n/, $rest;
      my @kept = grep { defined } map { /\A  - / && index($_, "\@$marker:") >= 0 ? $rest{$name->($_)} : $_ } split /\n/, $found, -1;
      print join "\n", @kept; exit((grep { /\A  - / } @kept) ? 0 : 3);
    ' -- "$marker" "$found" "$found.rest" >"$found.kept"
    case $? in 0) cat "$found.kept" >"$found" ;; 3) exit 0 ;; *) governance_hook_integrity_fail 'rule marker filter failed' ;; esac
  done
  cat "$found" >&2
  exit 2
}

_r3_rules() {
set -uo pipefail

# Cover BOTH stories AND production .tsx in consumer apps;.css 只跑 Pattern 8(字級 / 色值 / shadow,BL-713,下方 R3_CSS 段)
if ! grep -qE '(^|/)(apps|consumer)/.*\.(tsx|ts|css)$' <<<"$FILE" \
  && ! { case "$FILE" in *.tsx|*.ts|*.css) governance_in_shared_workspace "$FILE" ;; *) false ;; esac; }; then exit 0; fi
case "$FILE" in *.css) R3_CSS=1 ;; *) R3_CSS=0 ;; esac
if grep -qE 'packages/design-system/src/|node_modules/' <<<"$FILE"; then exit 0; fi

[ -z "$CONTENT" ] && exit 0

if [ "${R3_ALLOWED_LINES:-0}" = 1 ]; then
  CONTENT=$(_r3_drop_allowed "$CONTENT") || governance_hook_integrity_fail 'ds-misuse-allow line filter failed'
fi
if [ -n "${R3_EXEMPT_RULE:-}" ]; then
  CONTENT=$(_r3_drop_allowed "$CONTENT" "$R3_EXEMPT_RULE") || governance_hook_integrity_fail 'rule marker line filter failed'
fi

# PostToolUse Edit payloads contain only the changed fragment. Native table classification needs
# the complete, now-written file to prove that a table belongs to one bounded contentEditable
# document pipeline rather than an app data grid. Keep all other checks fragment-based; only P10
# consumes this full-file view; every rule's fragment verdict is re-judged on the whole file at the end of this script. A symlink is never accepted as classification evidence.
TABLE_CONTEXT="$CONTENT"
if { [ "$TOOL" = "Edit" ] || [ "$TOOL" = "MultiEdit" ]; } \
  && [ -f "$FILE" ] && [ ! -L "$FILE" ]; then
  TABLE_FILE_CONTEXT=$(cat -- "$FILE" 2>/dev/null) || {
    printf '🚨 GOVERNANCE_INTEGRITY: cannot read consumer file for native-table classification:%s\n' "$FILE" >&2
    exit 70
  }
  if [ "${R3_ALLOWED_LINES:-0}" = 1 ]; then
    TABLE_FILE_CONTEXT=$(_r3_drop_allowed "$(governance_real_markers "$TABLE_FILE_CONTEXT")") || governance_hook_integrity_fail 'ds-misuse-allow line filter failed'
  fi
  if [ -n "${R3_EXEMPT_RULE:-}" ]; then
    TABLE_FILE_CONTEXT=$(_r3_drop_allowed "$(governance_real_markers "$TABLE_FILE_CONTEXT")" "$R3_EXEMPT_RULE") || governance_hook_integrity_fail 'rule marker line filter failed'
  fi
  # Keep the exact proposed fragment in the evidence set. Provider-normalized replay may carry a
  # complete patch while the synthetic/read-only fixture has not persisted it to disk; replacing
  # the fragment with stale file bytes would turn raw-table violations into false greens. The full
  # file contributes only the bounded serializer evidence needed for the rich-text exception.
  TABLE_CONTEXT="${CONTENT}"$'\n'"${TABLE_FILE_CONTEXT}"
fi

# 2026-06-03 修(同 R8 bug class):換行→空格 flatten。真實 JSX 屬性跨行(<DS.X\n  size={N}\n/>),
# grep 逐行 + 各 pattern 用 [^>]+ 跨屬性匹配 → 不 flatten 的話多行 component 靜默繞過全部 anti-pattern 檢查
# (= BLOCKER false-negative,consumer DS misuse 沒被擋)。[^>]+ 自帶 tag 邊界(遇 > 停),flatten 後不會跨 component。
# 2026-11-27 r72(workspace 151 實測:apps/agent/src/TAgentPage.tsx 的 JSX 註解裡引用一段範例按鈕碼,被 C24 當成 header 裡
# 沒寫 size="sm" 的控件):C24 / C25 改對 CODE_CONTENT 判 = 先用 lib/_comment_mask.sh 把 //…、/*…*/、{/*…*/} 換成等長空白
#(必須在攤平換行之前遮,否則行尾 // 會吃掉後面整份內容),再攤平。豁免標記(@header-control-size-ok 等)照舊對原文 CONTENT 判。
JSX_RULE_MASKED=$(printf '%s' "$CONTENT" | governance_mask_comments) || {
  printf '🚨 GOVERNANCE_INTEGRITY: consumer misuse comment mask failed\n' >&2
  exit 70
}
# 攤平前的原文留一份給要看「行」的判定(C17:豁免標記只管緊接的那一個標籤、違規指名第幾行;BL-628)。
LINE_CONTENT="$CONTENT"
CONTENT=$(echo "$CONTENT" | tr '\n' ' ')

# 違規輸出(.tsx 跑完全部 pattern、.css 只跑 Pattern 8 後都走這裡;產品登記過的欠債認「規則那一句」與括號裡的位置:「→」之後、說明行可以隨便改字;規則那一句換說法要跟舊句有一半以上的字相同,換掉太多就會重新擋,見 scripts/governance-check.mjs 的 contentDebtFinding)
_r3_emit_and_exit() {
if [ -n "$VIOLATIONS" ]; then
  cat >&2 << EOF
🚨 CONSUMER-DS-PRIMITIVE-MISUSE BLOCKER(P0,2026-05-27 user verbatim「做產品真的要能使用跟 ds repo 一模一樣的元件」)

  File $FILE detected anti-pattern DS API usage:
$(echo -e "$VIOLATIONS")
  有規格出處的,附在該條的括號裡。

  Anchor:user 2026-05-27 抓 7 個 visual bug 全 root cause = consumer minimal-mock 抹平
  DS canonical 設計意圖。本 hook 攔 production 重犯同 pattern。

  修法 2 選 1:
    (a) 改用 DS canonical pattern(照各條「→」後面的寫法).
    (b) 有理由保留:在那一行或緊接的上一行寫 \`// @ds-misuse-allow: <理由,至少 8 個字>\`(JSX 裡用 {/* … */}),只放行那一處;
        條目自己有專用標記的(@…-ok)用專用標記。寫在檔頭不會放行整個檔。
EOF
  exit 2
fi

exit 0
}

# 快篩(BL-626):每條規則先用 bash 比對「不含這幾個字就一定不成立」的字面,有才開 grep / perl / python;
# 規則本身一字不動,快篩只准放寬、不准代替規則(字面必須是該條正規式每一種命中都含的字)。
_r3_has() { local word; for word in "$@"; do case "$CONTENT" in *"$word"*) return 0 ;; esac; done; return 1; }

VIOLATIONS=""

# Pattern 8 的判準與訊息(.tsx 與 .css 共用同一份;規則那一句改字照上一段)
R3_P8_RE='\b[a-z][a-z-]*-\[(#[0-9a-fA-F]{3,8}|rgb|rgba|hsl|hsla)[(]?|\btext-\[[0-9]|\bshadow-(sm|md|lg|xl|2xl)\b'
R3_P8_MSG="  - 硬寫色值/字級/shadow 繞過 DS token(bg-[#hex] / text-[14px] / shadow-md)→ 改 semantic color token / text-body 等 typography token / shadow-[var(--elevation-N)](per ui-development.md「Tailwind 5 條核心」rule 3)\n"
# C32 疊放層級:只擋「自己排到整頁那一層」(2026-12-22,BL-732;user 原話「第四題可以照你建議，但消費者要有足夠的客製化空間」)。
# C33 動畫時間:只擋「DS 沒有的時長」(同一天、同一則原話;跟 C32 走同一支函式、同一次啟動)。
# C34 改到 DS 元件裡面:選擇器選到的那個元素是 DS 畫的、不是產品寫的 → 寫一句理由才放行(BL-844;user 2026-12-22 對這一題回「照你建議」)。
# 局部疊放、浮層裡面的疊放、DS 出貨的時長、產品自己的元素與放進元件裡的內容都放行。判法住 lint-ds-internal-imports.mjs 的
# findLayerMotionIssues(.tsx / .ts / .css 同一支);時長的允許值從已安裝的 DS 現讀。片段看不到外層容器,留給整檔重播判。
R3_LM_RE='z-\[?(2[1-9]|[3-9][0-9]|[0-9]{3,})|z-?[iI]ndex|duration-\[?[0-9.]|(^|[^a-zA-Z0-9-])[0-9.]*[0-9]m?s([^a-zA-Z0-9]|$)'
# C34 只有這幾種寫法要看:樣式檔裡用 role / data-* / cmdk-* 選,或 class 裡的 [&…]: 與 *:。
R3_REACH_RE='\[[^] ]*&[^ ]*\]:|\*:'
[ "$R3_CSS" = 1 ] && R3_REACH_RE='\[ *(role|data-|cmdk)'
_r3_layer_motion() {
  if [ "$TOOL" != Write ] && [ "${GOVERNANCE_WRITE_STATE_TRUST:-}" != runner-v1 ]; then return; fi
  grep -qE "$R3_LM_RE|$R3_REACH_RE" <<<"$JSX_RULE_MASKED" || return 0
  local corpus project result src="" cand kind line detail text page="" own="" motion="" reach=""
  corpus=$(governance_corpus_root) || governance_hook_integrity_fail 'C32 corpus unavailable'
  project=$(governance_project_root) || governance_hook_integrity_fail 'C32 project unavailable'
  for cand in "$project/node_modules/@qijenchen/design-system/src" "$project/packages/design-system/src" "$(cd "$(dirname "$0")/../../src" 2>/dev/null && pwd -P)"; do
    if [ -n "$cand" ] && [ -f "$cand/tokens/motion/motion.css" ]; then src="$cand"; break; fi
  done
  if [ -z "$src" ]; then
    printf '🚨 GOVERNANCE_INTEGRITY: C33 量不到 —— 找不到已安裝的 DS(node_modules/@qijenchen/design-system/src),動畫時長讀不到;先 npm install 再寫:%s\n' "$FILE" >&2
    exit 70
  fi
  result=$(cd "$project" && printf '%s' "$LINE_CONTENT" | R3_DS_SRC="$src" GOVERNANCE_CORPUS_ROOT="$corpus" \
    node -- "$(cd "$(dirname "$0")" && pwd -P)/lib/tsx-governance-analysis.mjs" consumer-layer-motion "$FILE") ||
    governance_hook_integrity_fail 'C32 layer and motion classifier failed'
  [ "$result" = clean ] && return 0
  while IFS=$'\t' read -r kind line detail text; do
    case "$kind:$detail" in
      layer:page) page="${page:+$page;}第 $line 行 $text" ;;
      layer:own:*) own="${own:+$own;}第 $line 行 <${detail#own:}> 的 $text" ;;
      motion:*) motion="${motion:+$motion;}第 $line 行 $text(${detail})" ;;
      ds-inside:*) reach="${reach:+$reach;}第 $line 行 $text"; [ "$detail" = - ] || reach="$reach(${detail})" ;;
      *) governance_hook_integrity_fail 'C32 classifier returned an invalid row' ;;
    esac
  done <<<"$result"
  if [ -n "$page" ]; then
    VIOLATIONS="${VIOLATIONS}  - 這一層會跟整頁比高低($page)→ 三選一:(a) 只在同一塊內容裡疊 → 外層容器加 isolate,裡面幾層、多大的數字都行(或直接用 20 以內;.css 要寫成 .外層 .裡面 才看得出上下層);(b) 要蓋住整頁 → 放進 DS 的 Popover / Dialog / Sheet / DropdownMenu / HoverCard / Coachmark,裡面內容自由;(c) 真的要自己蓋整頁 → 在那一行或上一行寫註解 @layer-allow: <蓋住什麼、為什麼 DS 浮層不合用>(elevation.spec.md「產品怎麼寫疊放」)\n"
  fi
  if [ -n "$own" ]; then
    VIOLATIONS="${VIOLATIONS}  - 改了 DS 浮層自己的層級($own)→ 拿掉這個 z,DS 已經排好;從你自己寫的更高一層打開、拿掉會被蓋住 → 留著,在那一行或上一行寫註解 @layer-allow: <要蓋過什麼、為什麼>(elevation.spec.md「產品怎麼寫疊放」)\n"
  fi
  if [ -n "$motion" ]; then
    VIOLATIONS="${VIOLATIONS}  - 動畫時間不是 DS 的值($motion)→ 改成 duration-[var(--motion-duration-overlay)](小東西出現 / 換樣子)、--motion-duration-disclosure(原地展開收合)或 --motion-duration-surface(大面板);CSS 與 style 直接寫 var(--motion-duration-…)。三個都不合用 → 在那一行或上一行寫註解 @motion-allow: <為什麼要這個時間>(motion.spec.md「產品怎麼寫動效」)\n"
  fi
  if [ -n "$reach" ]; then
    VIOLATIONS="${VIOLATIONS}  - 選到 DS 元件裡面、不是你寫的元素($reach)→ 可以改,要寫一句理由:DS 升級換了結構,這種樣式會不聲不響失效,升級時就照理由逐條檢查。先看能不能不選進去:(a) 元件有對應的參數就用參數;(b) 掛在你自己寫的元素、放進元件裡的東西、或元件的 className(外距、位置、排列;寬有參數就用參數)上,這三種自由改、不用理由。都不行 → 在那一行或上一行寫註解 @ds-inside-allow: 要把<哪裡>改成<什麼>,DS 沒有這個參數(角括號換成你的內容;空白、照抄沒填、只寫「暫時」「設計需要」不算。token-system.spec.md「產品可以改到 DS 元件的哪裡」)\n"
  fi
}
# .css(2026-12-19,BL-713):產品樣式表只跑 Pattern 8 —— @apply 那一行原樣判,原生 font-size 寫死的值經 lib/_css_utility_view.sh
# 換成 text-[值] 接在同一行再判(var() 值與自訂屬性不換)。其餘 pattern 都是 JSX 寫法,.css 不適用。
# Tailwind 設定區(@theme / @import / @source)不判,同一份檔的一般規則照判(lib 的 governance_css_theme_mask)。
if [ "$R3_CSS" = 1 ]; then
  source "$(dirname "$0")/lib/_css_utility_view.sh" 2>/dev/null || {
    printf '🚨 GOVERNANCE_INTEGRITY: consumer css utility view unavailable\n' >&2
    exit 70
  }
  # 前面已對同一份原文完成註解遮罩，設定區遮罩和字級色值判讀直接讀這一份。
  # 整檔才有完整的註解、字串、豁免與主題上下文。片段留待整檔重播判原生色值。
  R3_CSS_MODE=""
  if [ "$TOOL" = Write ] || [ "${GOVERNANCE_WRITE_STATE_TRUST:-}" = runner-v1 ]; then R3_CSS_MODE=--colors; fi
  R3_CSS_VIEW=$(printf '%s' "$JSX_RULE_MASKED" | governance_css_theme_mask | governance_css_utility_view "$R3_CSS_MODE") || {
    printf '🚨 GOVERNANCE_INTEGRITY: consumer css utility view failed:%s\n' "$FILE" >&2
    exit 70
  }
  if grep -qE "$R3_P8_RE" <<<"$R3_CSS_VIEW"; then
    VIOLATIONS="${VIOLATIONS}${R3_P8_MSG}"
  fi
  _r3_layer_motion
  _r3_emit_and_exit
fi

# C24 / C25 需攤平後才處理本機標籤，C26–C31 保留原行號。共用遮罩，不共用攤平結果。
# 2026-12-22(BL-836):判寫法一律看 CODE_CONTENT(遮掉註解),找豁免標記才看原文 CONTENT。原本 C24 / C25 以外都對原文判,
# 註解寫「不要用 shadow-md,改 elevation token」被 Pattern 8 擋;反過來註解提到 SelectionItem / useFormValidation 也被當成已經用了。
CODE_CONTENT=$(printf '%s' "$JSX_RULE_MASKED" | tr '\n' ' ')
# 中和 consumer 自有 local 元件的裸 tag(N6 over-broad guard;shared helper SSOT,對齊 r2_story_baseline)
CONTENT=$(neutralize_local_tags "$CONTENT") || governance_hook_integrity_fail 'local component mapping failed'
CODE_CONTENT=$(neutralize_local_tags "$CODE_CONTENT") || governance_hook_integrity_fail 'local component mapping failed'

# CircularProgress intentionally accepts numeric sizes. The component spec names 16/20 for
# field-height hosts and 32/48 for standalone compositions, so a literal-number regex cannot
# distinguish valid context from misuse. Context suitability remains a product-ui audit judgment;
# this hook must not reject the public API's canonical examples.

# Pattern 1:<RadioGroupItem> 沒寫 label(整份檔沒畫出 SelectionItem 也沒有 label= 才擋,只匯入或寫在註解裡不算;舊寫法 <SelectionItem control> 照舊放過)
if _r3_has RadioGroupItem && grep -qE '<(DS\.)?RadioGroupItem\b' <<<"$CODE_CONTENT" && ! grep -qE '<(DS\.|LOCAL_)?SelectionItem\b|<(DS\.)?RadioGroupItem[^>]+label=' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - <RadioGroupItem> 沒寫 label → 加 label=\"…\"(點字也能選;不裸用 SelectionItem,selection-item.spec.md「何時用 / 何時不用」)\n"
fi

# Pattern 2: <LinkInput placeholder=...> without value prop
if _r3_has LinkInput && grep -qE '<(DS\.)?LinkInput[^>]+placeholder=' <<<"$CODE_CONTENT" && ! grep -qE '<(DS\.)?LinkInput[^>]+(value|defaultValue)=' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - <LinkInput placeholder=...> 沒 value prop = placeholder-only mode 抹平 link/edit canonical (per link-input.spec.md「兩種顯示狀態」)\n"
fi

# Pattern 8: 硬寫色值 / 字級 / shadow 繞過 DS token(2026-06-02 CF conformance-model 補主防線 —
# composition-fidelity 從 pixel-identity 收窄成 identity-opt-in 後,「consumer 用對 DS token」改由靜態
# conformance 防線保證,對齊 Polaris stylelint-polaris / Atlassian eslint-plugin / Carbon stylelint。
# 既有 check_layout_space_magic_numbers 守「間距」;此 pattern 補「色值/字級/shadow」缺口。
# 零誤判優先:只抓 hardcoded(`-[var(--...)]` token 用法不匹配)。
if _r3_has '-[' shadow- && grep -qE "$R3_P8_RE" <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}${R3_P8_MSG}"
fi
# 同一條判準的 style={{ … }} 寫法(2026-12-22;考題 q11:color: '#d32f2f' 寫在 style 沒人擋)。值換成同義 utility 再判,列出行號。
if _r3_has 'style'; then
  case "$JSX_RULE_MASKED" in
    *style*=*{*{*)
      source "$(dirname "$0")/lib/_css_utility_view.sh" 2>/dev/null || {
        printf '🚨 GOVERNANCE_INTEGRITY: consumer jsx style view unavailable\n' >&2
        exit 70
      }
      R3_STYLE_VIEW=$(printf '%s' "$JSX_RULE_MASKED" | governance_jsx_style_view --paint) || {
        printf '🚨 GOVERNANCE_INTEGRITY: consumer jsx style view failed:%s\n' "$FILE" >&2
        exit 70
      }
      R3_SHADOW_VIEW=$(printf '%s' "$JSX_RULE_MASKED" | governance_jsx_style_view --shadow) || {
        printf '🚨 GOVERNANCE_INTEGRITY: consumer jsx shadow view failed:%s\n' "$FILE" >&2
        exit 70
      }
      if [ "$R3_SHADOW_VIEW" != "$JSX_RULE_MASKED" ]; then
        R3_STYLE_HITS=$(diff <(printf '%s\n' "$JSX_RULE_MASKED") <(printf '%s\n' "$R3_SHADOW_VIEW") | grep -oE '^[0-9,]+c' | tr -d c | tr '\n' ' ')
        VIOLATIONS="${VIOLATIONS}  - style={{ … }} 寫死陰影(第 ${R3_STYLE_HITS% } 行)→ 陰影改 shadow-[var(--elevation-N)] 或 boxShadow: 'var(--elevation-N)';當描邊用的,顏色改 var(--token)(per ui-development.md「Tailwind 5 條核心」rule 3)\n"
      fi
      if [ "$R3_STYLE_VIEW" != "$JSX_RULE_MASKED" ]; then
        R3_STYLE_HITS=$(diff <(printf '%s\n' "$JSX_RULE_MASKED") <(printf '%s\n' "$R3_STYLE_VIEW") | grep -oE '^[0-9,]+c' | tr -d c | tr '\n' ' ')
        VIOLATIONS="${VIOLATIONS}  - style={{ … }} 寫死色值(第 ${R3_STYLE_HITS% } 行)→ 顏色改 semantic color class(text-error-text / bg-surface)或 var(--token)(per ui-development.md「Tailwind 5 條核心」rule 3)\n"
      fi
      ;;
  esac
fi

# Pattern 9(2026-06-12,user 抓 fork「四不像」G4 補洞):AppShell slot 餵 raw HTML element。
# app-shell.spec.md「Consumer 紀律」段明文禁 sidebar={<div>}/header={<header>},原註「靠 audit 把關」
# 無機械閘 → 兌現成 P0(per memory feedback_ssot_mechanical_p0_not_p1_warn)。
# 零誤判:雙條件 = 同檔有 <DS.AppShell> + slot 屬性直接餵 raw tag(div/header/nav/aside/section)。
if _r3_has AppShell && grep -qE '<(DS\.)?AppShell\b' <<<"$CODE_CONTENT" && \
   grep -qE '\b(header|sidebar|aside)=\{ *<(div|header|nav|aside|section)\b' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - <AppShell header/sidebar/aside={<raw element>}> — slot 必餵 DS 元件(ChromeHeader / Sidebar / AppShellAside),raw div/header 漏接 border/scroll/responsive canonical(per app-shell.spec.md「Consumer 紀律」段)\n"
fi

# Pattern 10(2026-06-16,user 抓 fork prototype 手刻 table 不用 DataTable):RAW PRIMITIVE 手刻
# r3 既有 Pattern 1-9 只抓「DS 元件用錯」(<DS.X> 已在用但用法錯),漏掉**根本沒用 DS 元件、亂刻
# raw HTML** —— 即 mindset #2 +「# SSOT 消費 canonical」+ build-ui-canonicals.md「命中既有元件
# → 必消費,不 hand-craft raw HTML 繞過」這條**必定遵循大原則**的機械閘缺口。反 pattern 由
# build-ui-canonicals.md ❌→✅ 對照表(SSOT)驅動。零誤判:只抓高信心 raw-tag 訊號;<DS.X> 元件是
# PascalCase + DS. prefix 不匹配小寫 raw tag;node_modules 已於上方排除;有理由可 @ds-misuse-allow escape。
#
# Narrow semantic class(2026-08-02):a native table serialized inside a WYSIWYG document is
# document content, not an application data grid. It is exempt only when the same complete file
# mechanically proves every condition below:contentEditable host; one closed safe-tag allowlist
# containing TABLE / THEAD / TBODY / TR / TH / TD and no unsafe/dynamic extras; that exact allowlist
# plus attribute stripping inside the sanitizer; editor.innerHTML passed through that sanitizer;
# every use of that editor serialization limited to sanitize/compare/safe write-back; and every
# onChange emission bound to the sanitized value. Raw JSX tables are classified before serialized
# document strings, so an unrelated app table cannot borrow editor evidence. Missing any condition
# stays blocked. This is not a filename allowlist.
# JSX 與字串兩條路都要有 <table。先看含原檔的 TABLE_CONTEXT，保留大小寫混寫與 Edit 片段。
TABLE_CLASSIFICATION=clean
# Write 的 JSX 和字串兩條路都必須同時有 <table 和 <th 或 <tb 開頭的字樣。
# 只排除連這些字樣都沒有的輸入，保留混合大小寫與所有邊界判斷給原分類器。
# Edit / MultiEdit 另外讀了原檔，維持舊入口，讓讀取或編碼失敗照舊被攔下。
if [[ "$TABLE_CONTEXT" == *'<'[tT]* ]] && {
  [[ "$TOOL" != Write ]] || [[ "$TABLE_CONTEXT" == *'<'[tT][aA][bB][lL][eE]* && "$TABLE_CONTEXT" == *'<'[tT][hHbB]* ]]
}; then
TABLE_CLASSIFICATION=$(python3 -S - 3<<<"$TABLE_CONTEXT" <<'PY'
import os
import re

source = os.fdopen(3, encoding="utf-8").read()
required_table_tags = {"TABLE", "THEAD", "TBODY", "TR", "TH", "TD"}
safe_rich_text_tags = {
    "A", "B", "BLOCKQUOTE", "BR", "CODE", "DIV", "EM", "FONT",
    "H1", "H2", "H3", "H4", "H5", "H6", "I", "IMG", "LI", "OL",
    "P", "PRE", "S", "SPAN", "STRIKE", "STRONG", "TABLE", "TBODY",
    "TD", "TH", "THEAD", "TR", "U", "UL",
}
identifier = r"[A-Za-z_$][A-Za-z0-9_$]*"


def blank(mask, start, end):
    for offset in range(start, end):
        if mask[offset] not in "\r\n":
            mask[offset] = " "


def lexical_view(text):
    """Mask comments/strings while retaining offsets and literal contents."""
    mask = list(text)
    literals = []
    index = 0
    while index < len(text):
        if text.startswith("//", index):
            end = text.find("\n", index + 2)
            end = len(text) if end < 0 else end
            blank(mask, index, end)
            index = end
            continue
        if text.startswith("/*", index):
            close = text.find("*/", index + 2)
            end = len(text) if close < 0 else close + 2
            blank(mask, index, end)
            index = end
            continue
        quote = text[index]
        if quote not in ("'", '"', chr(96)):
            index += 1
            continue
        start = index
        index += 1
        while index < len(text):
            if text[index] == "\\":
                index = min(index + 2, len(text))
                continue
            if text[index] == quote:
                index += 1
                break
            index += 1
        literals.append((start, index, quote, text[start + 1:max(start + 1, index - 1)]))
        blank(mask, start, index)
    return "".join(mask), literals


code, literals = lexical_view(source)
raw_jsx_table = (
    re.search(r"<table\b", code) is not None
    and re.search(r"<(?:thead|tbody|th)\b", code) is not None
)
serialized_literals = [
    (quote, value)
    for _start, _end, quote, value in literals
    if re.search(r"<table\b", value, re.IGNORECASE)
    and re.search(r"<(?:thead|tbody|th)\b", value, re.IGNORECASE)
]
serialized_table = bool(serialized_literals)

if not raw_jsx_table and not serialized_table:
    print("clean")
    raise SystemExit(0)
# 2026-11-28(BL-050,M37):原本「模板字串裡有 ${}」直接判違規、不進下面的文件內容證明 —— 判的是寫法不是性質:
# 同樣動態的字串串接照走證明,workspace 富文字編輯器插表格改回串接就不擋。現在模板字串與其他字串一樣只走證明
# (contentEditable 宿主 + 封閉白名單 + 清理器 + 只寫回清理後的值);沒有這些的 app 檔照擋。raw JSX 表格仍直接判違規。
if raw_jsx_table:
    print("violation")
    raise SystemExit(0)
# 文件內容裡寫死的表格(2026-12-22,考題 q37):一個字串裡有頭有尾、表格那一段沒有 ${…},而且只交給 dangerouslySetInnerHTML 顯示
# = 一段固定的文件 HTML,不是把資料列畫成表格。有插值、字串拆開串接、沒有收尾標籤的照舊走下面的證明(證不了 = 擋)。
fixed_tables = all(
    len(re.findall(r"<table\b", value, re.IGNORECASE)) == len(re.findall(r"</table\s*>", value, re.IGNORECASE))
    and all("${" not in part for part in re.findall(r"<table\b.*?</table\s*>", value, re.IGNORECASE | re.DOTALL))
    for _quote, value in serialized_literals
)
if fixed_tables and "dangerouslySetInnerHTML" in code and "contentEditable" not in code \
        and not re.search(r"\.(?:map|join|concat|reduce|innerHTML|replace(?:All)?)\b", code):
    print("clean")
    raise SystemExit(0)


def bounded_function_body(name):
    declaration = re.search(
        rf"\bfunction\s+{re.escape(name)}\s*\([^)]*\)\s*(?::[^{{}}]+)?\{{",
        code,
    )
    if declaration is None:
        return None
    open_brace = declaration.end() - 1
    depth = 0
    for offset in range(open_brace, len(code)):
        if code[offset] == "{":
            depth += 1
        elif code[offset] == "}":
            depth -= 1
            if depth == 0:
                return code[open_brace + 1:offset]
    return None


bounded = re.search(r"\bcontentEditable\b", code) is not None
allow_declarations = list(re.finditer(
    r"\b(?P<name>[A-Z_]*ALLOWED[A-Z_]*TAGS)\s*=\s*new\s+Set\s*\(\s*\[",
    code,
))
bounded = bounded and len(allow_declarations) == 1
allow_name = ""
if bounded:
    declaration = allow_declarations[0]
    allow_name = declaration.group("name")
    array_start = declaration.end()
    array_end = code.find("]", array_start)
    bounded = array_end >= 0 and re.match(r"\s*\)", code[array_end + 1:]) is not None
if bounded:
    array_source = source[array_start:array_end]
    tag_matches = list(re.finditer(r"(['\"])([A-Z][A-Z0-9]*)\1", array_source))
    residual = list(array_source)
    for match in tag_matches:
        blank(residual, match.start(), match.end())
    observed_tags = [match.group(2) for match in tag_matches]
    bounded = (
        re.sub(r"[\s,]", "", "".join(residual)) == ""
        and len(observed_tags) == len(set(observed_tags))
        and required_table_tags.issubset(observed_tags)
        and set(observed_tags).issubset(safe_rich_text_tags)
    )

binding_pattern = re.compile(
    rf"\b(?:const|let)\s+(?P<safe>{identifier})\s*=\s*"
    rf"(?P<sanitizer>sanitize[A-Za-z0-9_$]*)\s*\(\s*"
    rf"(?P<editor>{identifier})\.innerHTML\s*\)"
)
bindings = list(binding_pattern.finditer(code))
bounded = bounded and bool(bindings)
safe_variables = {match.group("safe") for match in bindings}
sanitizers = {match.group("sanitizer") for match in bindings}
editors = {match.group("editor") for match in bindings}

if bounded:
    for sanitizer in sanitizers:
        body = bounded_function_body(sanitizer)
        if body is None or re.search(rf"\b{re.escape(allow_name)}\s*\.\s*has\s*\(", body) is None \
          or re.search(r"\.removeAttribute\s*\(", body) is None:
            bounded = False
            break

on_change_calls = list(re.finditer(r"\bonChange\s*\(\s*([^()]*)\)", code))
bounded = bounded and bool(on_change_calls) and all(
    match.group(1).strip() in safe_variables for match in on_change_calls
)

if bounded:
    for editor in editors:
        editor_html = rf"\b{re.escape(editor)}\.innerHTML\b"
        allowed_offsets = set()
        for sanitizer in sanitizers:
            for match in re.finditer(
                rf"\b{re.escape(sanitizer)}\s*\(\s*(?P<html>{editor_html})\s*\)",
                code,
            ):
                allowed_offsets.add(match.start("html"))
        for safe in safe_variables:
            comparison_patterns = [
                rf"\b{re.escape(safe)}\b\s*(?:===|!==|==|!=)\s*(?P<html>{editor_html})",
                rf"(?P<html>{editor_html})\s*(?:===|!==|==|!=)\s*\b{re.escape(safe)}\b",
                rf"(?P<html>{editor_html})\s*=\s*\b{re.escape(safe)}\b",
            ]
            for pattern in comparison_patterns:
                for match in re.finditer(pattern, code):
                    allowed_offsets.add(match.start("html"))
        observed_offsets = {match.start() for match in re.finditer(editor_html, code)}
        if not observed_offsets or not observed_offsets.issubset(allowed_offsets):
            bounded = False
            break

print("clean" if bounded else "violation")
PY
) || {
  printf '🚨 GOVERNANCE_INTEGRITY: native-table classifier failed for:%s\n' "$FILE" >&2
  exit 70
}
fi
if [ "$TABLE_CLASSIFICATION" = "violation" ]; then
  VIOLATIONS="${VIOLATIONS}  - 手刻 raw <table><thead>/<tbody> 資料表 → 必用 <DataTable columns={...} data={...} />(build-ui-canonicals.md「資料表格」那一列 ❌→✅;這是「優先消費既有元件」大原則,無理由不得手刻)\n"
elif [ "$TABLE_CLASSIFICATION" != "clean" ]; then
  printf '🚨 GOVERNANCE_INTEGRITY: native-table classifier returned invalid state:%s\n' "$TABLE_CLASSIFICATION" >&2
  exit 70
fi
# 2026-07-08 WM 戰役 R4:偽表格視覺簽名(div-grid 表格繞過字面 <table> 偵測 — WM 5 檔
# MINI_TABLE grid-cols + header bg + row 常數重複宣告實證,spec broad / hook narrow M34 gap)。
# 簽名 = 同段 content 有 grid-cols-[ 且(bg-muted|bg-neutral-selected 當 header 底 或 自創
# ROW_PAD 類常數)。escape:@handcraft-table-ok:(真非表格的 grid 佈局)。
if _r3_has 'grid-cols-[' && grep -qE 'grid-cols-\[' <<<"$CODE_CONTENT" && grep -qE '(bg-muted|bg-neutral-selected)[^a-z-]' <<<"$CODE_CONTENT" && grep -qiE 'ROW_PAD|MINI_TABLE|<div[^>]*grid[^>]*font-medium' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 偽表格簽名(div grid-cols + header bg + row 常數):div-grid 手刻資料表 → 必用 <DataTable size=\"sm\" maxHeight=\"none\">(舊寫法 height=\"auto\" 已移除;data-table.spec「嵌入式表格」canonical;WM MembersTab 等 5 檔錨例)。真非表格 grid 佈局 → 行內 @handcraft-table-ok: <rationale>\n"
fi
if _r3_has '<img' && grep -qE '<img\b[^>]*rounded-full' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 手刻 <img ... rounded-full> 頭像 → 必用 <Avatar>(build-ui-canonicals.md「使用者頭像」那一列)\n"
fi
if _r3_has '<select' && grep -qE '<select\b' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - native <select> 手刻下拉 → 必用 <Select> / <DropdownMenu>(build-ui-canonicals.md「Select / 下拉選單」那一列)\n"
fi
# 2026-07-08 WM 戰役 R4:手刻表單 validation 簽名(WM CreateWorkItemDialog 註解引 canonical
# 卻手刻 showErrors state = M23(d)「cite 存在 ≠ consume」;useFormValidation hook 零消費偵測缺口)。
# 簽名 = 檔內有 showErrors/submitAttempt 類 state + FieldError 渲染,但無 useFormValidation import。
if _r3_has useState && _r3_has FieldError && grep -qE '\b(showErrors|showError|submitAttempt|attemptedSubmit)\b' <<<"$CODE_CONTENT" && grep -q 'FieldError' <<<"$CODE_CONTENT" && ! grep -q 'useFormValidation' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 手刻表單 validation state(showErrors/submitAttempt + FieldError)→ 必消費 useFormValidation hook(form-validation.spec.md 的 blur 驗證 / 送出全驗 / DOM 序 anchor 隨 hook 自帶;root barrel 有 export)。特殊表單 → 在宣告那一行 @form-validation-ok: <rationale>\n"
fi
if _r3_has '<hr' && grep -qE '<hr\b' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 手刻 <hr> 分隔線 → 用 <Separator>(或 separator.spec 允許的 CSS border)(build-ui-canonicals.md「分隔線」那一列)\n"
fi
# 2026-07-10 WM 戰役收官:手刻 menu-item 可點列簽名(WM TypeSettingsDialog 左 rail 錨例 —
# 手刻 <button hover:bg-neutral-hover + bg-neutral-selected> nav row,未消費 MenuItem)。
# 前置:DS API 根因已修(MenuItem startContent slot,beta.84)→ 有合法替代才上機械攔(避免
# fork 無路可走 brick)。簽名 = 滑過底色 token(當初只認 hover:bg-neutral-hover,2026-09-25 擴大,見下)與 bg-neutral-selected 成對出現
# (= menu-item family 狀態語義)+ 可點訊號(<button/<a/onClick),且沒在消費 <MenuItem。
# 注意:不 tag-anchor className(WM 錨例把 class 抽 const 再 className={cls} 引用,
# tag-anchored regex 會漏 — test 27 抓到的真實 shape)。
# 2026-09-25:滑過底色認任何 `-hover` 配對 token,不只 `hover:bg-neutral-hover` 這一串字(color.spec.md「Hover 換色配對總則」:
# 有自己靜止底色的列換成那個底自己的 -hover,例 --secondary-hover)。唯一排除 `--neutral-selected-hover`:
# 它是可取消切換鈕專屬、列元件禁用(color.spec.md「Selected state family」),出現它代表切換鈕而不是 menu-item 列。
# 先收進變數再判斷:管線末端若用 `grep -q` 會提早關管線,上游收到 SIGPIPE,pipefail 讓條件整條變假(本檔 :692 同一個坑)。
ROW_HOVER_TOKENS=''
_r3_has 'hover:' && ROW_HOVER_TOKENS=$(grep -oE 'hover:!?bg-(\[var\(--)?[a-z0-9-]+-hover' <<<"$CODE_CONTENT" | grep -vE 'neutral-selected-hover$' || true)
if [ -n "$ROW_HOVER_TOKENS" ] && \
   grep -q 'bg-neutral-selected' <<<"$CODE_CONTENT" && \
   grep -qE '<button\b|<a\b|onClick=' <<<"$CODE_CONTENT" && \
   ! grep -q '<MenuItem' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 手刻 menu-item 可點列(滑過底色 token(如 hover:bg-neutral-hover)+ bg-neutral-selected 成對)→ 必包 <MenuItem>(subpath @qijenchen/design-system/components/Menu;selected prop + startIcon/avatar/startContent slot;menu-item.spec.md「結構」)。非 menu-item 語義 → 行內 @nav-row-handcraft-ok: <rationale>\n"
fi

# ── 2026-07-10 批次 A(治理覆蓋 matrix 收官;來源 governance/planning/2026-07-10-consumer-coverage-remediation.md)──
# C5 類別色實心底的字色不得寫死:任一類別色相 step-6 當底 + 寫死 text-white / text-black。
# 2026-11-26 改:原本只認「深字桶 yellow/amber/orange/lime + text-white」,桶的名單寫死在這裡,原則一改就說錯話
# (orange 那天改成白字)。字色由 tokens/categorical-color.ts「實心底字色原則」決定(user 2026-11-26),
# 消費端只准拿 CAT_SOLID / CAT_SOLID_TOKENS 的配對;DS repo 內同一條規則的 CI 閘 = scripts/gates/static/categorical-color-invariants.mjs I6。
if _r3_has text-white text-black && grep -qE '(^|[^A-Za-z0-9_-])text-(white|black)([^A-Za-z0-9_-]|$)' <<<"$CODE_CONTENT" && \
   grep -qE 'bg-\[var\(--color-(blue|green|deep-orange|yellow|red|orange|amber|lime|turquoise|indigo|purple|magenta)-6\)\]' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 類別色實心底(--color-<hue>-6)配寫死的 text-white / text-black → 消費 CAT_SOLID / CAT_SOLID_TOKENS pair(字色由 tokens/categorical-color.ts「實心底字色原則」決定,白字對比不低於綠色才是白字)。特例 → @cat-solid-ok: <rationale>\n"
fi
# C18 計數串接:element children 出現 {label} ({count/length/total})。attr(aria-label)字串層合法
# — regex 錨 children 的 > 前綴,attribute 不中(item-anatomy.spec.md「Row primitives 必須共用的規格」的「Row header 計數 suffix」條禁括號串接)。
# 同一串寫成一個樣板字串({`${title} (${count})`})由下方 JSX_RULE_PY 的 C18 判(BL-836);aria-label={`…`} 這種屬性不算。
C18_MSG="  - 計數括號串接 {label} ({count}) → row header 用「標題左、純數字右 space-between + tabular-nums」(item-anatomy.spec.md「Row header 計數 suffix」條);互動元素(tab/chip/button)用 badge slot。aria/純文字匯出層 → @count-in-label-ok: <rationale>\n"
C18_HIT=0
if _r3_has '({' && grep -qE '>[^<]*\{[a-zA-Z0-9_.]+\} *\(\{[a-zA-Z0-9_.]*(count|Count|length|total)[a-zA-Z0-9_.]*\}\)' <<<"$CODE_CONTENT"; then
  C18_HIT=1
  VIOLATIONS="${VIOLATIONS}${C18_MSG}"
fi
# C17 分隔線用錯元件(BL-628、BL-654)。只把可能有方向設定的 Separator 交給共用 TSX 分析器。
# 依據 separator.spec.md「Consumer 手動放」。緊鄰操作控件用 ButtonDivider，文字之間保留 Separator。
# 同檔單一回傳的動作元件與 Tooltip 的觸發器同判。@separator-geometry-ok: 理由只管緊接的那條線。
if [[ "$CONTENT" == *Separator* && "$CONTENT" == *'<'* && "$CONTENT" =~ orientation[[:space:]]*(=|/) ]]; then
  SEP_ANALYZER="$(cd "$(dirname "$0")" && pwd -P)/lib/tsx-governance-analysis.mjs"
  SEP_ROOT=$(governance_corpus_root) || governance_hook_integrity_fail 'C17 corpus unavailable'
  SEP_PROJECT=$(governance_project_root) || governance_hook_integrity_fail 'C17 project unavailable'
  SEP_CLASSIFICATION=$(cd "$SEP_PROJECT" && printf '%s' "$LINE_CONTENT" |
    GOVERNANCE_CORPUS_ROOT="$SEP_ROOT" node -- "$SEP_ANALYZER" consumer-separator "$FILE") ||
    governance_hook_integrity_fail 'C17 separator classifier failed'
  case "$SEP_CLASSIFICATION" in
    clean) ;;
    violation:*)
      VIOLATIONS="${VIOLATIONS}  - vertical <Separator> 旁邊是按鈕(這次寫入的第 ${SEP_CLASSIFICATION#violation:} 行)= action region 群組線 → 改用 <ButtonDivider/>(長度與間距內建;寫了 mx- 也不行,action-bar.spec.md「分隔線幾何」)。同一列的內容分組(例:作者 | 更新時間 | 頁數)才用 Separator(separator.spec.md「Consumer 手動放」),間距由父層 gap 給、Separator 不帶 mx(Separator 範例「文件資訊與內文」);版面切分(欄界、pane 邊界)用 border,不用 Separator。特例 → 在那一個 Separator 前寫 {/* @separator-geometry-ok: <理由> */}(只管緊接的下一個 Separator)\n" ;;
    *)
      printf '🚨 GOVERNANCE_INTEGRITY: separator classifier returned invalid state:%s\n' "$SEP_CLASSIFICATION" >&2
      exit 70 ;;
  esac
fi
# C20 連結字手刻 underline:平常有沒有底線看位置(button.spec.md「連結的三種樣子」),句子裡的連結走 Button 的 inline 樣子,底線由元件給;
# FileItem 錯誤說明裡的原生 <a href> 照 file-item.spec.md「Description ReactNode 可含 clickable 元素」自己寫 underline,不算手刻;
# dropzone 連結走 FileUpload children slot。no-underline / hover:underline 不算。判法 = 下方 JSX_RULE_PY 的 C20
# (2026-12-22 BL-836:原本只認 className="…",包一層 cn(…) 或寫成樣板字串就沒擋)。
# C10 業務 search 被推最右:spacer(flex-1 自閉合 / ml-auto)緊接 Search Input。
# 過濾當前檢視的 search = 業務層,與其他操作同區(action-bar.spec.md「Search 的角色判斷」);無標題 toolbar 靠左(同檔「二、標準結構」)。
if _r3_has 'placeholder="Search' 'placeholder="搜尋' && grep -qE '(flex-1[^>]*/>|ml-auto)[^<]{0,80}<(DS\.)?Input[^>]{0,200}placeholder="(Search|搜尋)' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 業務 search(過濾當前檢視)被 spacer 推到最右 → 歸業務層與其他操作同區(action-bar.spec.md「Search 的角色判斷」;無標題 toolbar 業務層靠左,同檔「二、標準結構」)。工具型跨頁 search 置最右合法 → @search-right-ok: <rationale>\n"
fi
# C11 dialog chrome 雙 X:DialogHeader 之後 250 字窗內手放 startIcon={X} 且窗內無 actions=
# (DialogHeader 自帶 Close;header 操作走 actions slot — action-bar.spec.md「五、分隔線規則」誤觸保護)。
DH_WIN=''
_r3_has DialogHeader && DH_WIN=$(echo "$CODE_CONTENT" | grep -oE '<(DS\.)?DialogHeader.{0,250}' || true)  # BSD grep bound 上限 255
if [ -n "$DH_WIN" ] && grep -qE 'startIcon=\{X\}' <<<"$DH_WIN" && ! grep -q 'actions=' <<<"$DH_WIN"; then
  VIOLATIONS="${VIOLATIONS}  - DialogHeader 內手放 X 關閉鈕(DialogHeader 已自帶 Close = 雙 X)→ header 操作走 actions slot(自動 ButtonDivider 分隔,action-bar.spec.md「五、分隔線規則」誤觸保護)。特例 → @dialog-chrome-ok: <rationale>\n"
fi
# C7 SelectMenu 直用:觸發點是欄位 → 用 <Select> / <Combobox> / <PeoplePicker>;觸發點是按鈕 → 可直接用
# (2026-12-03 BL-213 起公開;select-menu.spec.md「何時用」,判準 popover.spec.md「按鈕彈出的清單:選單、選單型清單、面板」)。
# 之前是 internal、一律擋。判法(下方 JSX_RULE_PY 的 C7):每個 <SelectMenu> 的最後一個子元素(= children = 觸發點)
# 必須是 Button / IconButton,或三元運算式而且每一支都是(BL-836);自閉合(沒有觸發點)或觸發點是別的(Input 等欄位)→ 擋。
# C13 手刻可收合 section header(2026-07-10 收官:R3-7 拍板 SectionHeader 留產品客製、但 layout
# 全消費 canonical — 組合鐵律 codify 於 item-anatomy.spec.md「可收合 section header」;簽名 =
# Chevron toggle + justify-between + 可點,且檔內無 SectionHeader 共用元件)。
if _r3_has Chevron && grep -qE 'Chevron(Down|Right|Up)' <<<"$CODE_CONTENT" && \
   grep -q 'justify-between' <<<"$CODE_CONTENT" && \
   grep -qE '<button\b|onClick=' <<<"$CODE_CONTENT" && \
   ! grep -q 'SectionHeader' <<<"$CODE_CONTENT"; then
  VIOLATIONS="${VIOLATIONS}  - 手刻可收合 section 標題列(Chevron + justify-between + 可點)→ 抽共用 SectionHeader 元件並照 item-anatomy.spec.md「可收合 section header 組合 canonical」(chevron = title 後 suffix inline action / desc 用 item-gap token / endSlot 垂直置中;WM SectionHeader 錨例)。非 section 標題語義 → @section-header-ok: <rationale>\n"
fi
# C19 兩欄 dialog 共用捲軸(2026-07-10 user 拍板:兩欄是組合非元件;組合鐵律 = 各欄自帶
# ScrollArea,overlay-surface.spec.md「兩欄 dialog 組合 canonical」)。簽名 = Dialog body +
# 欄分隔 border-l + ScrollArea 少於 2 = 兩欄共用單一捲軸。
if _r3_has DialogBody DialogContent && grep -qE '<(DS\.)?Dialog(Body|Content)\b' <<<"$CODE_CONTENT" && \
   grep -q 'border-l' <<<"$CODE_CONTENT" && \
   grep -qE 'className=("[^"]*|\{[^}]*)flex' <<<"$CODE_CONTENT" && \
   [ "$(echo "$CODE_CONTENT" | grep -o '<ScrollArea' | wc -l | tr -d ' ')" -lt 2 ]; then
  VIOLATIONS="${VIOLATIONS}  - 兩欄 dialog(border-l 欄分隔)但 ScrollArea < 2 = 共用單一捲軸 → 各欄自帶 <ScrollArea> 獨立捲(overlay-surface.spec.md「兩欄 dialog 組合 canonical」;archetype = WM WorkItemDetailDialog / FileViewer InfoPanel)。非兩欄語義 → @two-pane-dialog-ok: <rationale>\n"
fi
# C12 Field family 硬寬:Select/Combobox/DatePicker/PeoplePicker 帶 w-N / w-[Npx] 硬寬
# → width="hug"/"fill" 語義軸(field-controls.spec.md「寬度」)。
# 2026-11-28(GOV154,workspace 回報):`w-` 必須是 class 的開頭(前一個字不是英數 / _ / -;變體前綴 md:w-40、!w-40 照擋)。
# 原本的 \bw- 在 `-` 與 `w` 之間也算字界,`min-w-0`(讓 hug 的 Select 在一排裡可縮)與 `max-w-[240px]`(上限,不是硬寬)被當成硬寬擋下。
# 判法 = 下方 JSX_RULE_PY 的 C12(BL-836:className={cn("w-40")} 照擋)。
# 已安裝的 DS 原始碼(C24 的標頭名單、C27 的尺寸參數都從這裡現讀,不手寫清單):使用端 node_modules → DS repo 自己 → hook 所在的套件。
# 認 components/Button/button.tsx 才算(產品自己的 src/components 不能冒充)。
R3_DS_SRC=""
_R3_PROJECT=$(governance_project_root 2>/dev/null || true)
for _R3_CAND in "${_R3_PROJECT:+$_R3_PROJECT/node_modules/@qijenchen/design-system/src}" "${_R3_PROJECT:+$_R3_PROJECT/packages/design-system/src}" "$(cd "$(dirname "$0")/../../src" 2>/dev/null && pwd -P)"; do
  if [ -n "$_R3_CAND" ] && [ -f "$_R3_CAND/components/Button/button.tsx" ]; then R3_DS_SRC="$_R3_CAND"; break; fi
done
# C24 範圍 = DS 匯出的每一個 *Header(BL-689,0.1.0-beta.168:negative-list,不再只認 Surface/Dialog/Sheet/PopoverHeader 的 actions;
# SidebarHeader 內容、DialogPaneHeader actions、標題區控件原本都漏)。名單從 DS 原始碼的 export 現讀;讀不到時退回 Chrome / Surface 兩支 primitive
#(兩個家族的根,header-canonical.spec.md「4. Dismiss icon button」A / B 家族)。
R3_HEADER_NAMES=""
# 內容沒有 Header 就用不到 DS 匯出名單,不掃(AppShellAside 另由下方判定,不看名單)。
if [ -n "$R3_DS_SRC" ] && _r3_has Header; then
  # 名單只跟已安裝的 DS 原始碼有關:CI 重播時同一次執行共用(lib/_provider_paths.sh GOVERNANCE_REPLAY_MEMO_PY;BL-626),
  # 寫入當下照舊每次讀。暫存紀錄不合規格(結束碼 3)= 儀器失效,不退回兩支 primitive 的名單。
  R3_HEADER_PY=""
  IFS= read -r -d '' R3_HEADER_PY <<'PY' || true
import os, re, sys
src = sys.argv[1]


def build():
    files = [os.path.join(src, "index.ts")]
    for root in ("components", "patterns"):
        for dp, _d, fs in os.walk(os.path.join(src, root)):
            files += [os.path.join(dp, f) for f in fs if f.endswith(".tsx") and not f.startswith("_") and ".stories." not in f and ".test." not in f]
    names = set()
    for f in files:
        try:
            t = open(f, encoding="utf-8").read()
        except OSError:
            continue
        for m in re.finditer(r"^export\s*\{([^}]*)\}", t, re.M):
            names.update(re.findall(r"\b([A-Z]\w*Header)\b(?!\w)", m.group(1)))
        names.update(re.findall(r"^export\s+(?:const|function)\s+([A-Z]\w*Header)\b", t, re.M))
    return "|".join(sorted(n for n in names if not n.endswith("PropsHeader")))


try:
    print(governance_replay_memo("r3-header-names", src, build, lambda v: isinstance(v, str) and re.fullmatch(r"[A-Za-z0-9_|]*", v) is not None))
except ReplayMemoUnsafe as error:
    sys.stderr.write("%s\n" % error)
    sys.exit(3)
PY
  R3_HEADER_NAMES=$(python3 -S -c "$GOVERNANCE_REPLAY_MEMO_PY"$'\n'"$R3_HEADER_PY" "$R3_DS_SRC" 2>/dev/null)
  case $? in
    0) ;;
    3)
      printf '🚨 GOVERNANCE_INTEGRITY: C24 標頭名單的重播共用紀錄不合規格(GOVERNANCE_REPLAY_MEMO_DIR):%s\n' "$FILE" >&2
      exit 70
      ;;
    *) R3_HEADER_NAMES="" ;;
  esac
fi
[ -n "$R3_HEADER_NAMES" ] || R3_HEADER_NAMES='ChromeHeader|SurfaceHeader'
# C24(2026-11-27,上游判定 E21):header 內的 field-height 控件一律 size="sm"
# (patterns/header-canonical/header-canonical.spec.md「4. Dismiss icon button(close X)」:「永遠 size="sm"」,header 內「所有 field-height 控件」一律 sm)。
# 2026-12-20(BL-689):沒寫 size 的由標頭給 sm(ChromeHeader / SurfaceHeader 是區域,同段「sm 由標頭給、不靠每處寫」;
# 區域清單住 overlay-surface/overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)→ 本條只擋**明寫了 sm 以外**的字面值(md / lg …);
# 沒寫 size 或寫成運算式(size={density})的不擋 —— 前者元件給 sm,後者看不出值。範圍 = Surface/Dialog/Sheet/PopoverHeader 的 actions={…}、AppShellAside 的 actions={…} 那一段
# (2026-12-11 BL-427 右側面板標頭開了 actions;同一個開標籤的 footer={…} 是底部區、不歸這條)與 <ChromeHeader> 子樹裡的
# Button / Input / Select / SegmentedControl / Combobox;唯一例外「Tabs 取代整個 header 的 standalone size="lg"」不是這幾種控件。
# 開標籤以大括號深度判結尾(actions={<Button>…</Button>} 裡的 > 不算)。
# PERL_TAG_END = C24 / C25 共用的開標籤結尾判法(2026-11-27 規格核對必修 2:C25 原本用 [^/]> 找結尾,停在 => 的 >)。
PERL_TAG_END='
  my $tag_end = sub {
    my ($t, $i) = @_; my $d = 0;
    for (my $j = $i; $j < length $t; $j++) {
      my $c = substr($t, $j, 1);
      if ($c eq "{") { $d++ } elsif ($c eq "}") { $d-- if $d > 0 } elsif ($c eq ">" && $d == 0) { return $j }
    }
    return length($t) - 1;
  };'
HEADER_SIZE_HITS=''
! _r3_has Header AppShellAside || HEADER_SIZE_HITS=$(printf '%s' "$CODE_CONTENT" | R3_HEADER_NAMES="$R3_HEADER_NAMES" perl -MEncode -0777 -n -e "$PERL_TAG_END" -e '
  my $s = $_;
  my @regions;
  # DS 匯出的每一個 *Header(R3_HEADER_NAMES):開標籤的屬性(actions / title …,同一個開標籤的 footer={…} 是底部區、不算)+ 子樹
  my $hdr = $ENV{R3_HEADER_NAMES} // ""; $hdr =~ s/[^A-Za-z0-9|]//g;
  if ($hdr ne "") {
    while ($s =~ /<(?:DS\.)?($hdr)(?![A-Za-z0-9_.])/g) {
      my ($name, $p) = ($1, $-[0]); my $e = $tag_end->($s, $p); my $open = substr($s, $p, $e - $p + 1);
      if ($open =~ /(?<![A-Za-z0-9_])footer=\{/) {
        my ($fs, $k, $d) = ($-[0], $+[0], 1);
        for (; $k < length $open && $d > 0; $k++) { my $c = substr($open, $k, 1); if ($c eq "{") { $d++ } elsif ($c eq "}") { $d-- } }
        substr($open, $fs, $k - $fs) = "";
      }
      push @regions, $open;
      if (substr($s, $e - 1, 1) ne "/") {
        my $rest = substr($s, $e + 1);
        my $close = ($rest =~ /<\/(?:DS\.)?\Q$name\E\s*>/) ? $-[0] : length($rest);
        push @regions, substr($rest, 0, $close);
      }
      pos($s) = $e + 1;
    }
  }
  while ($s =~ /<(?:DS\.)?AppShellAside\b/g) {
    my $p = $-[0]; my $e = $tag_end->($s, $p); my $open = substr($s, $p, $e - $p + 1);
    next unless $open =~ /\bactions=\{/;
    my ($st, $d, $k) = ($+[0], 1, $+[0]);
    for (; $k < length $open && $d > 0; $k++) { my $c = substr($open, $k, 1); if ($c eq "{") { $d++ } elsif ($c eq "}") { $d-- } }
    push @regions, substr($open, $st, $k - $st);
  }
  my %seen;
  for my $r (@regions) {
    while ($r =~ /<(?:DS\.)?(Button|Input|Select|SegmentedControl|Combobox)\b/g) {
      my ($name, $q) = ($1, $-[0]); my $e = $tag_end->($r, $q); my $tag = substr($r, $q, $e - $q + 1);
      # 只擋明寫的字面值、而且不是 sm(沒寫的由標頭給 sm,BL-689;運算式看不出值,不擋)
      next unless $tag =~ /(?<![A-Za-z0-9_])size=(?:"(\w+)"|\x27(\w+)\x27|\{\s*["\x27](\w+)["\x27]\s*\})/;
      next if (($1 // $2 // $3) eq "sm");
      # 截斷按字元、不按位元組(2026-11-27 r72:CI 重播 LC_ALL=C,按位元組切會把「釘選」切成半個字 → 輸出不是合法 UTF-8
      # → governance-check 判成 GOV-CONTENT-002)。先以 UTF-8 解碼(不合法的位元組換成替代字)再切,印前編回 UTF-8。
      (my $show = $tag) =~ s/\s+/ /g;
      $show = Encode::decode("UTF-8", $show, Encode::FB_DEFAULT);
      $show = Encode::encode("UTF-8", substr($show, 0, 80));
      print "$name: $show\n" unless $seen{"$name: $show"}++;
    }
  }
' 2>/dev/null) || HEADER_SIZE_HITS='__PARSE_FAILED__'
if [ "$HEADER_SIZE_HITS" = '__PARSE_FAILED__' ]; then
  printf '🚨 GOVERNANCE_INTEGRITY: header control size parser failed\n' >&2
  exit 70
fi
if [ -n "$HEADER_SIZE_HITS" ]; then
  VIOLATIONS="${VIOLATIONS}  - header 內 field-height 控件明寫了 sm 以外的 size(md / lg …)→ 拿掉 size(標頭自動給 sm)或寫 size=\"sm\"(header-canonical.spec.md「4. Dismiss icon button」:header 內 field-height 控件一律 sm):$(printf '%s' "$HEADER_SIZE_HITS" | tr '\n' ';')。特例 → @header-control-size-ok: <rationale>\n"
fi
# C25 (BL-654). Only the ambiguous parameter case needs a scope check.
# Do not skip the row or file: the same spelling outside this scope can
# still name a real DS control. Never use the masked view for other rules.
C25_CONTENT="$CODE_CONTENT"
if [[ "$CODE_CONTENT" == *'@qijenchen/design-system'* && "$CODE_CONTENT" == *DropdownMenu* &&
      ( "$CODE_CONTENT" == *'<Switch'* || "$CODE_CONTENT" == *'<DS.Switch'* ) ]] &&
    grep -Eq '\(([^)]*[,{:])?[[:space:]]*(Switch|DS|DropdownMenu(CheckboxItem|RadioItem|SubTrigger|Item))[[:space:]]*[,}):?=]|(^|[^[:alnum:]_$.])(Switch|DS|DropdownMenu(CheckboxItem|RadioItem|SubTrigger|Item))[[:space:]]*=>' <<<"$CODE_CONTENT"; then
  C25_ANALYZER="$(cd "$(dirname "$0")" && pwd -P)/lib/tsx-governance-analysis.mjs"
  C25_ROOT=$(governance_corpus_root) || governance_hook_integrity_fail 'C25 corpus unavailable'
  C25_MASKED=$(cd "$_R3_PROJECT" && printf '%s' "$LINE_CONTENT" |
    GOVERNANCE_CORPUS_ROOT="$C25_ROOT" node -- "$C25_ANALYZER" consumer-menu-shadow "$FILE") ||
    governance_hook_integrity_fail 'C25 scope analysis failed'
  if [ -n "$C25_MASKED" ]; then
    C25_MASKED=$(printf '%s' "$C25_MASKED" | governance_mask_comments | tr '\n' ' ') ||
      governance_hook_integrity_fail 'C25 comment mask failed'
    C25_CONTENT=$(neutralize_local_tags "$C25_MASKED") || governance_hook_integrity_fail 'C25 local tags failed'
  fi
fi
DROPDOWN_ITEM_CONTROL=''
! _r3_has DropdownMenu || DROPDOWN_ITEM_CONTROL=$(printf '%s' "$C25_CONTENT" | perl -0777 -n -e "$PERL_TAG_END" -e '
  my $s = $_; my $hit = 0;
  # 選單列 = DropdownMenu 的 Item / CheckboxItem / RadioItem / SubTrigger(BL-654:原本只認 DropdownMenuItem);
  # 獨立互動元素 = Switch / Checkbox / 名字以 Button 結尾的元件(Button / IconButton …;產品自己的 XxxButton 中和成 LOCAL_ 也算)/ 原生 <button>。
  # 不在 DropdownMenu 裡的 MenuItem 不在此列(item-anatomy.spec.md 允許列尾 Switch,條件 tabIndex={-1} + aria-hidden)。
  my $row = qr/<(?:DS\.)?DropdownMenu(?:Item|CheckboxItem|RadioItem|SubTrigger)(?![A-Za-z0-9_])/;
  my $stopre = qr/<\/(?:DS\.)?DropdownMenu(?:Item|CheckboxItem|RadioItem|SubTrigger)>|<(?:DS\.)?DropdownMenu(?:Item|CheckboxItem|RadioItem|SubTrigger)(?![A-Za-z0-9_])/;
  my $ctl = qr/<(?:(?:DS\.)?(?:Switch|Checkbox)(?![A-Za-z0-9_])|(?:DS\.|LOCAL_)?[A-Za-z0-9]*Button(?![A-Za-z0-9_])|button(?![A-Za-z0-9_]))/;
  # 原本那一種(DropdownMenuItem 裡放 Switch / Checkbox)印 hit,沿用原訊息(改字 = 產品這條的欠債全部失效);擴充的形狀印 ext,另一行訊息。
  my %kind;
  while ($s =~ /$row/g) {
    my $p = $-[0]; my $e = $tag_end->($s, $p); my $open = substr($s, $p, $e - $p + 1);
    my $is_item = ($open =~ /^<(?:DS\.)?DropdownMenuItem(?![A-Za-z0-9_])/) ? 1 : 0;
    my $region = $open;
    if (substr($s, $e - 1, 1) ne "/") {
      my $rest = substr($s, $e + 1);
      my $stop = ($rest =~ $stopre) ? $-[0] : length($rest);
      $region .= substr($rest, 0, $stop);
    }
    while ($region =~ /$ctl/g) {
      my $c = $&;
      $kind{($is_item && $c =~ /^<(?:DS\.)?(?:Switch|Checkbox)$/) ? "hit" : "ext"} = 1;
    }
    pos($s) = $e + 1;
  }
  print join(" ", sort keys %kind);
' 2>/dev/null) || DROPDOWN_ITEM_CONTROL='__PARSE_FAILED__'
if [ "$DROPDOWN_ITEM_CONTROL" = '__PARSE_FAILED__' ]; then
  printf '🚨 GOVERNANCE_INTEGRITY: dropdown item control parser failed\n' >&2
  exit 70
fi
case " $DROPDOWN_ITEM_CONTROL " in *" hit "*) DROPDOWN_ITEM_ORIG=1 ;; *) DROPDOWN_ITEM_ORIG=0 ;; esac
if [ "$DROPDOWN_ITEM_ORIG" = 1 ]; then
  VIOLATIONS="${VIOLATIONS}  - <DropdownMenuItem> 裡放 <Switch> / <Checkbox>(badge= / tag= / 子元素)→ 改用 <DropdownMenuCheckboxItem checked onCheckedChange>:單獨一個即時生效的設定(例:全寬顯示)加 indicator=\"switch\"(列尾開關外觀),一組裡挑幾個用預設勾選外觀(checkbox.spec.md「選單裡」;dropdown-menu.spec.md「禁止事項」item 內不放獨立互動元素)。特例 → @dropdown-item-control-ok: <rationale>\n"
fi
case " $DROPDOWN_ITEM_CONTROL " in *" ext "*)
    VIOLATIONS="${VIOLATIONS}  - 選單列(DropdownMenuItem / CheckboxItem / RadioItem / SubTrigger)裡放獨立互動元素(Switch / Checkbox / Button / <button>)→ 列本身就是互動單位:開關用 <DropdownMenuCheckboxItem>(要開關外觀加 indicator=\"switch\"),單選用 <DropdownMenuRadioItem>,動作就是那一列的 onSelect(dropdown-menu.spec.md「禁止事項」:不要在 item 內放獨立互動元素(如 Button、Switch))。特例 → @dropdown-item-control-ok: <rationale>\n"
  ;;
esac

# C26–C31(BL-712 / BL-654)、C35–C38(BL-885 / BL-886 / BL-997),0.1.0-beta.168:「規格已寫明、看文字就判得出」的寫法,一支分析器跑完
# (同一份 JSX 切法:開標籤結尾以大括號深度 + 屬性字串判、子樹以同名標籤配對;DS 匯入別名 `X as Y` 照原名判)。
#   C26 對話框 / 側板 / 浮層頁尾(Dialog/Sheet/Surface/PopoverFooter 子樹)裡,文字是 取消 / 返回 / 關閉 / Cancel / Back / Close 的 <Button>
#       明寫 variant 不是 tertiary → 紅;沒寫 variant 不紅(button.tsx cva 預設 tertiary)。button.spec.md Variant 表 tertiary 列
#      「取消、關閉、一般輔助操作都用這個」、action-bar.spec.md「常見應用」Dialog Cancel / Back = tertiary。範圍只到頁尾:
#       工具列的取消鈕照同表是 text,不在此列。做完了的那一顆寫「完成 / Done / 知道了」、用 primary,不在字表裡;
#       還寫「關閉 / Close」就照擋,訊息教他改字(看字分不出是離開還是做完,所以規格定「關閉、Close 只給離開用」)。
#   C27 元件自己有尺寸參數,卻用 className 改同一軸(BL-712 第 2 點的根規則,不逐元件寫):參數清單從已安裝的 DS 原始碼現讀 ——
#       `interface <標籤>Props` 的成員與它 extends 的 cva VariantProps 鍵(props-naming.md「尺寸參數」五個名字 + size)。
#       參數名就是它管的軸:width → w- / size-;height → h- / size-;minWidth → min-w-;maxWidth → max-w-;minHeight / maxHeight 同理;
#       size 型別含 number(正方形媒體:Avatar / CircularProgress …)→ size- / w- / h-;size 是檔位(sm/md/lg)不連到長寬 class。
#       width 被元件寫成行內 max-width(Dialog:`maxWidth: min(${widthCss}…)`,dialog.spec.md「最大寬、四邊 48、沒有下限」)→ 也管 max-w-。
#       元件只在「有傳參數」時才寫那個行內屬性(Sheet `width != null && … ? { width }`、Popover `typeof width === "number"`)
#       → 沒傳參數時 className 照常有效,只有同一個標籤也傳了該參數才算衝突(sheet.spec.md「className 仍可用」)。
#       min-w-0 / min-h-0 不算(讓 flex 子項可縮)。Field 家族的寫死寬 w-N 由 C12 報(帶 hug / fill 修法),這裡不重報。
#       值本身不擋(數字寬、任意 px 頭像合法:dialog.spec.md「自訂寬(數字)」、avatar.spec.md「尺寸」),擋的是繞過參數。
#       繞過參數的後果(量過):<Avatar className="size-9"> 外框 36 × 36、可見圓仍 32 × 32(avatar.spec.md「外框 = 可見圓」硬契約破);
#       <DialogContent className="max-w-[440px]"> 仍是 480 寬(className 沒有作用)。DS 內部檔不受這條管(DS 的 CI 重播 0 新增)。
#   C28 空值自己寫 'N/A' / '—' / '–' 蓋掉元件自動給的「-」:範圍取 field-controls.spec.md「null / undefined 值」user 原話三種
#       (表格不可編輯格、單獨不可編輯 display、readonly)與 DescriptionList 的值 —— <DescriptionItem> 的值、DS 元件的
#       value / defaultValue / displayValue、DataTable 欄定義的 cell / accessorFn 回傳。一般內文(<span>{owner ?? "N/A"}</span>)不在範圍。
#   C29 表單送出鈕手寫停用條件:type="submit" 或 form="…" 的按鈕 disabled={…trim()…} → 接 useFormValidation 的 form.submitDisabled
#      (form-validation.spec.md「需要填的欄位只有一個」寫法:「不在各處手寫 `!value.trim()`」)。非表單動作鈕(尋找與取代的「取代」)不在範圍。
#   C30 版面區塊整塊塗 bg-muted:<aside|nav|header|main|section|footer> 或地標 role(region / complementary / navigation / banner / main /
#       contentinfo)的 className 無條件含 bg-muted → 紅(color.spec.md「Static Subtle Background」:bg-muted = 退化 / placeholder / locked 的靜態面;
#       overlay-surface.spec.md 兩欄:右欄 <aside> 自持 border-l border-divider)。條件式(locked && "bg-muted")、<div> 不在範圍。
#   C31 送出時空值分支用 Toast 擋(BL-654,handcraft-form-validation 同族):onSubmit / type="submit" onClick 的處理函式(含它呼叫的同檔函式)
#       裡 if (空值判斷) { toast…(…); return } → 紅。空值判斷 = !x.trim() / x.length === 0 / x === "" / !<useState 值>;
#       !res.ok 這類不是欄位值的判斷、toast.success、catch 裡的伺服器錯誤不算;檔內已用 useFormValidation 不判。
#       toast.spec.md「何時不用」欄位級驗證錯誤 → Field error;form-validation.spec.md「需要填的欄位只有一個」行為「不用 Toast」。
#   C35 會蓋住內容的一層用了 bg-surface(BL-885):同一個元素在同一種狀態下是 sticky / fixed / absolute、底色又是 bg-surface → 紅。
#       深色的 bg-surface 是 8% 白,底下捲過去的字會透上來(color.spec.md「Surface 分層」)。後寫的底色贏;max-sm: 這類前綴只在那個寬度下算;
#       二選一的兩個 class 不會同時成立,不判;排在內容後面的(-z-)、before: / [&>…]: 這種選到別的元素的前綴、style 裡的 position、先存成常數的 class 不判。
#   C36 附件沒接點擊(BL-886):<FileItem> 沒有 status、不是 upload-manager,也沒有 onClick → 紅(file-item.spec.md「`surface="form"`(預設)— 表單 / 訊息附件」Row-click)。
#       只有 onDownload 一樣紅:沒有 status 時元件不畫下載鈕。用 {...props} 傳進來的看不出來,不判。
#   C37 「更多」鈕畫了框(BL-997):<Button> 只有三點圖示、沒有字,variant 寫 primary / secondary / tertiary → 紅
#       (action-bar.spec.md「六、溢出選單」:預設無框;產品有自己的理由,在那一顆上面寫 @ds-misuse-allow: 就放行)。本來就可以有框的不判:有字的「更多 ▾」、寫著目前值的選單鈕、
#       SplitButton 的箭頭。橫的三點也用來省略路徑與頁碼(props-naming.md),名稱說它是更多 / 操作才判。
#   C38 停用時顯示提示字沒寫理由:DS 欄位寫了 showPlaceholderWhenDisabled(值不是 {false})→ 紅,在那一處寫 @ds-misuse-allow: 就放行
#       (field-controls.spec.md「null / undefined 值」的「停用時顯示提示字」:預設停用沒值畫「-」)。用 {...props} 傳進來的看不出來,不判。
# 豁免(只放行那一處:同一行,或緊接的下一行):@footer-cancel-variant-ok: / @size-param-classname-ok: / @empty-value-ok: / @submit-disabled-ok: / @landmark-muted-ok: /
#   @form-validation-ok:(C31 與 handcraft-form-validation 共用)。C35–C38 沒有自己的標記,用只放行那一處的 @ds-misuse-allow:
# 分析器原始碼先讀進變數再交給 python3(不寫成 $( … <<'PY' ):macOS 內建 bash 3.2 掃 $( ) 時會把 heredoc 內容裡落單的
# 引號 / 括號當成 shell 語法,整支 hook 語法錯誤(實測 2026-12-19)。
JSX_RULE_PY=""
IFS= read -r -d '' JSX_RULE_PY <<'PY' || true
import os
import re

src = os.fdopen(3, encoding="utf-8").read()
DS_SRC = os.environ.get("R3_DS_SRC", "")
SIZING = ("size", "width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight")

# DS 匯入別名:import { Separator as Divider } from '@qijenchen/design-system…' → Divider 照 Separator 判
ALIAS = {}
for imp in re.finditer(r"import\s*\{([^}]*)\}\s*from\s*['\"]@qijenchen/design-system[^'\"]*['\"]", src):
    for spec in imp.group(1).split(","):
        m = re.match(r"\s*(?:type\s+)?([A-Za-z0-9_]+)\s+as\s+([A-Za-z0-9_]+)\s*$", spec)
        if m:
            ALIAS[m.group(2)] = m.group(1)


def base(name):
    name = name[3:] if name.startswith("DS.") else name
    return ALIAS.get(name, name)


def line_of(pos):
    return src.count("\n", 0, pos) + 1


def tag_end(s, i):
    """開標籤結尾:大括號深度 0 的 >;深度 0 的屬性字串(="…" / ='…')裡的 > 不算(className="[&>svg]:…")。"""
    d, j, n = 0, i + 1, len(s)
    while j < n:
        c = s[j]
        if d == 0 and c in "\"'" and s[j - 1] == "=":
            k = s.find(c, j + 1)
            j = n if k < 0 else k + 1
            continue
        if c == "{":
            d += 1
        elif c == "}":
            d = max(0, d - 1)
        elif c == ">" and d == 0:
            return j
        j += 1
    return n - 1


TAG = re.compile(r"<((?:DS\.)?[A-Za-z_][A-Za-z0-9_.]*)")


def elements(s):
    for m in TAG.finditer(s):
        raw = m.group(1)
        if raw[0].islower() or raw.startswith("LOCAL_"):
            continue
        e = tag_end(s, m.start())
        yield raw, m.start(), e


def subtree_end(s, raw, open_end):
    if s[open_end - 1] == "/":
        return open_end + 1
    pat = re.compile(r"<(/?)" + re.escape(raw) + r"(?![A-Za-z0-9_.])")
    depth, pos = 1, open_end + 1
    while True:
        m = pat.search(s, pos)
        if not m:
            return len(s)
        if m.group(1):
            depth -= 1
            if depth == 0:
                return m.start()
            pos = m.end()
        else:
            e = tag_end(s, m.start())
            if s[e - 1] != "/":
                depth += 1
            pos = e + 1


def attr_value(open_tag, name):
    # 只認這個標籤自己的屬性;寫在別的屬性裡的元素(control={<RadioGroupItem value="n/a" />})不算
    own = [m for m in re.finditer(r"(?<![A-Za-z0-9_-])" + name + r"=", open_tag)
           if open_tag.count("{", 0, m.start()) == open_tag.count("}", 0, m.start())]
    if not own:
        return None
    m = own[0]
    i = m.end()
    if i < len(open_tag) and open_tag[i] in "\"'":
        k = open_tag.find(open_tag[i], i + 1)
        return open_tag[i:k + 1] if k > 0 else open_tag[i:]
    if i < len(open_tag) and open_tag[i] == "{":
        d = 0
        for k in range(i, len(open_tag)):
            if open_tag[k] == "{":
                d += 1
            elif open_tag[k] == "}":
                d -= 1
                if d == 0:
                    return open_tag[i:k + 1]
    return None


STRLIT = re.compile(r"\"([^\"\n]*)\"|'([^'\n]*)'|`([^`]*)`")
hits = []


def class_words(value):
    """className 值裡寫得出來的每個 class:"…"、cn(…) / 三元式裡的字串、樣板字串(${…} 裡的字串另外收)。拿來比較的字串(x === "w-4")不是 class。"""
    for sm in STRLIT.finditer(value):
        if re.search(r"[=!]==?\s*$", value[:sm.start()]) and value[:sm.start()].strip():
            continue
        text = next(g for g in sm.groups() if g is not None)
        if sm.group(3) is None:
            yield from text.split()
            continue
        yield from re.sub(r"\$\{[^{}]*\}", " ", text).split()
        for inner in re.finditer(r"\$\{([^{}]*)\}", text):
            yield from class_words(inner.group(1))


def bare_class(word):
    """去掉變體前綴(md:、[&>svg]:)與 !。"""
    return re.sub(r"^(?:[a-z0-9-]+(?:\[[^\]]*\])?:|\[[^\]]*\]:)+", "", word.strip("!")).strip("!")


ELEMENTS = list(elements(src))

# ── C7 SelectMenu 的觸發點(最後一個子元素)要是按鈕 ──
def node_end(s, i):
    """s[i] 起那個 JSX 元素結束後的位置;不是元素 → None。"""
    m = TAG.match(s, i)
    if not m:
        return None
    e = tag_end(s, i)
    if s[e - 1] == "/":
        return e + 1
    close = s.find(">", subtree_end(s, m.group(1), e))
    return len(s) if close < 0 else close + 1


def brace_end(s, i):
    d = 0
    for k in range(i, len(s)):
        d += (s[k] in "({") - (s[k] in ")}")
        if d == 0:
            return k
    return len(s) - 1


def last_child(kids):
    i, last = 0, ""
    while i < len(kids):
        stop = i + 1
        if kids[i] == "<":
            stop = node_end(kids, i)
            if stop is None:
                return ""
            last = kids[i:stop]
        elif kids[i] == "{":
            stop = brace_end(kids, i) + 1
            if kids[i + 1:stop - 1].strip():
                last = kids[i:stop]
        elif not kids[i].isspace():
            last = ""
        i = stop
    return last


def only_button(s):
    """一個 <Button> / <IconButton>,或三元運算式而且每一支都是。"""
    s = s.strip()
    while s[:1] and s[0] in "({" and brace_end(s, 0) == len(s) - 1:
        s = s[1:-1].strip()
    if s.startswith("<"):
        m = TAG.match(s)
        return bool(m) and base(m.group(1)) in ("Button", "IconButton") and node_end(s, 0) == len(s)
    ask, depth, i = None, 0, 0
    while i < len(s):
        c = s[i]
        quoted = STRLIT.match(s, i) if c in "\"'`" else None
        if quoted:
            i = quoted.end()
            continue
        if c == "<" and s[:i].rstrip()[-1:] in ("?", ":", "(", "&", "|"):
            stop = node_end(s, i)
            if stop:
                i = stop
                continue
        if c in "({[":
            i = brace_end(s, i) + 1 if c != "[" else i + 1
            continue
        if s.startswith(("?.", "??"), i):
            i += 2
            continue
        if c == "?":
            if ask is None:
                ask = i
            else:
                depth += 1
        elif c == ":" and ask is not None:
            if depth == 0:
                return only_button(s[ask + 1:i]) and only_button(s[i + 1:])
            depth -= 1
        i += 1
    return False


for raw, start, end in ELEMENTS:
    if base(raw) != "SelectMenu":
        continue
    if src[end - 1] == "/" or not only_button(last_child(src[end + 1:subtree_end(src, raw, end)])):
        hits.append("C7:%d:<SelectMenu>" % line_of(start))

# ── C12 Field 家族硬寬 / C20 手刻底線 ──
for raw, start, end in ELEMENTS:
    if base(raw) in ("Select", "Combobox", "DatePicker", "PeoplePicker"):
        cls = attr_value(src[start:end + 1], "className")
        if cls and any(re.match(r"w-(?:[0-9]+|\[[0-9]+(?:px|rem)\])", bare_class(w)) for w in class_words(cls)):
            hits.append("C12:%d:<%s>" % (line_of(start), base(raw)))
FILE_ITEM_NOTES = []  # FileItem 的 description={…} 範圍:裡面的原生 <a href> 自己寫 underline 是規格的寫法(file-item.spec.md「Description ReactNode 可含 clickable 元素」)
for raw, start, end in ELEMENTS:
    note = attr_value(src[start:end + 1], "description") if base(raw) == "FileItem" else None
    if note and note[0] == "{":
        at = src.index(note, start)
        FILE_ITEM_NOTES.append((at, at + len(note)))
for m in re.finditer(r"<(?:span|a|button|div)(?![A-Za-z0-9_.-])", src):
    tag = src[m.start():tag_end(src, m.start()) + 1]
    cls = attr_value(tag, "className")
    if m.group(0) == "<a" and cls == '"underline"' and attr_value(tag, "href") and any(lo <= m.start() < hi for lo, hi in FILE_ITEM_NOTES):
        continue
    if cls and "underline" in class_words(cls):
        hits.append("C20:%d:%s" % (line_of(m.start()), m.group(0)))

# ── C18 標題與計數寫成一個樣板字串(子元素 {`${title} (${count})`};屬性 aria-label={`…`} 不算)──
for m in re.finditer(r"\{\s*`([^`]*)`\s*\}", src):
    if src[:m.start()].rstrip()[-1:] != "=" and re.search(r"\$\{[^{}`]+\} *\(\$\{[^{}`]*(?:count|Count|length|total)[^{}`]*\}\)", m.group(1)):
        hits.append("C18:%d:%s" % (line_of(m.start()), "`"))

# ── C26 頁尾的取消 / 返回鈕 ──
CANCEL = re.compile(r"^(?:取消|返回|關閉|cancel|back|close)$", re.I)


# BL-712。只讀完整的顯示值，不把條件、回呼或部分字串當作按鈕文字。
def footer_values(raw, label=False):
    # 只剝完整、沒有屬性的行內文字包裝。例如 <b>取消</b>，但不取
    # <b>取消</b>訂單的局部文字，也不猜自訂元件或隱藏內容的顯示結果。
    if label:
        while raw.startswith("<"):
            wrapper = re.match(r"<(b|i|em|strong|span|)>", raw)
            if not wrapper:
                return []
            end_tag = "</" + wrapper.group(1) + ">"
            if not raw.endswith(end_tag):
                return []
            raw = raw[wrapper.end():-len(end_tag)].strip()
        if not raw.startswith("{"):
            return [raw]
    expr = raw[1:-1].strip() if raw.startswith("{") else raw
    # TypeScript 的 const 斷言不影響字面值。仍要求整段匹配，不擷取函式參數或條件。
    if raw.startswith("{"):
        while expr.startswith("(") and expr.endswith(")"):
            expr = expr[1:-1].strip()
    if label:
        key = re.fullmatch(r"tx(?:\.[a-zA-Z_$][\w$]*)*\.(cancel|back|close)", expr)
        if key:
            return [key.group(1)]
        translated = re.fullmatch(r"""L\(\s*(['"])([^'"\\]+)\1\s*,\s*(['"])([^'"\\]+)\3\s*\)""", expr)
        if translated and all(CANCEL.fullmatch(s.strip()) for s in translated.group(2, 4)):
            return [translated.group(2)]
    # 只拆單層的字串選擇。未知值、巢狀條件和運算交給產品檢查。
    branch = re.fullmatch(r"""(?!true\b|false\b)[\w$.!<>=&| \t]+\?\s*(['"])([^'"\\]*)\1\s*:\s*(['"])([^'"\\]*)\3""", expr)
    if branch:
        return list(branch.group(2, 4))
    literal = re.fullmatch(r"""(['"])([^'"\\]*)\1(?:\s+as\s+const)?""", expr)
    return [literal.group(2)] if literal else []


for raw, start, end in ELEMENTS:
    if not re.fullmatch(r"(?:Dialog|Sheet|Surface|Popover)Footer", base(raw)):
        continue
    stop = subtree_end(src, raw, end)
    for bm in re.finditer(r"<((?:DS\.)?[A-Za-z0-9_]+)", src[end:stop]):
        if base(bm.group(1)) != "Button":
            continue
        bs = end + bm.start()
        be = tag_end(src, bs)
        if src[be - 1] == "/":
            continue
        close = src.find("</" + bm.group(1), be)
        if close < 0 or close >= stop:
            continue
        labels = footer_values(src[be + 1:close].strip(), label=True)
        cancel = next((s.strip() for s in labels if CANCEL.fullmatch(s.strip())), None)
        if not cancel:
            continue
        variants = footer_values(attr_value(src[bs:be + 1], "variant") or "")
        # 兩邊都條件化時可能互斥，不能把不同分支拼成違規。
        if len(set(labels)) == len(set(variants)) == 2:
            continue
        if any(v != "tertiary" for v in variants):
            hits.append("C26:%d:%s" % (line_of(bs), cancel))

# ── C27 用 className 改元件自己有參數管的尺寸 ──
PROPS = {}


def load_props():
    """尺寸參數表只跟已安裝的 DS 原始碼有關:CI 重播時同一次執行共用(lib/_provider_paths.sh GOVERNANCE_REPLAY_MEMO_PY;BL-626)。"""
    if PROPS or not DS_SRC:
        return
    try:
        PROPS.update(governance_replay_memo("c27-size-props", DS_SRC, build_props, valid_props))
    except ReplayMemoUnsafe as error:
        import sys
        sys.stderr.write("C27 尺寸參數表的重播共用紀錄不合規格:%s\n" % error)
        sys.exit(3)


def valid_props(value):
    return isinstance(value, dict) and all(
        isinstance(name, str) and isinstance(owns, dict) and all(
            isinstance(axis, str) and isinstance(info, list) and len(info) == 2
            and isinstance(info[0], bool) and isinstance(info[1], str)
            for axis, info in owns.items()
        )
        for name, owns in value.items()
    )


def build_props():
    PROPS = {"__loaded__": {}}
    cva_keys = {}
    texts = []
    for root in ("components", "patterns"):
        for dirpath, _dirs, files in os.walk(os.path.join(DS_SRC, root)):
            for f in files:
                if f.endswith(".tsx") and ".stories." not in f and ".test." not in f:
                    with open(os.path.join(dirpath, f), encoding="utf-8") as fh:
                        texts.append(fh.read())

    def brace_body(t, i):
        d = 0
        for k in range(i, len(t)):
            if t[k] == "{":
                d += 1
            elif t[k] == "}":
                d -= 1
                if d == 0:
                    return t[i + 1:k]
        return t[i + 1:]

    def top_keys(body):
        keys, d = {}, 0
        for m in re.finditer(r"[{}]|(?:^|[\n;,])\s*(?:readonly\s+)?([A-Za-z_][A-Za-z0-9_]*)\??\s*:\s*([^;\n{]*)", body):
            tok = m.group(0)
            if tok == "{":
                d += 1
            elif tok == "}":
                d -= 1
            elif d == 0 and m.group(1):
                keys[m.group(1)] = m.group(2)
        return keys

    for t in texts:
        for m in re.finditer(r"\bconst\s+(\w+)\s*=\s*cva\(", t):
            v = re.compile(r"\bvariants\s*:\s*\{").search(t, m.end())
            if v:
                cva_keys[m.group(1)] = top_keys(brace_body(t, v.end() - 1))
    for t in texts:
        for m in re.finditer(r"\binterface\s+(\w+)Props\b([^{]*)\{", t):
            members = {k: v for k, v in top_keys(brace_body(t, m.end() - 1)).items() if k in SIZING}
            for ref in re.findall(r"VariantProps<\s*typeof\s+(\w+)\s*>", m.group(2)):
                for k in cva_keys.get(ref, {}):
                    if k in SIZING:
                        members.setdefault(k, "variant")
            if members:
                owns = PROPS.setdefault(m.group(1), {})
                for axis, info in axis_owners(t, members).items():
                    if axis not in owns or not info[0]:
                        owns[axis] = info
    return PROPS


def written_conditionally(t, param, css):
    """元件原始碼只在有傳參數時才寫那個 CSS 屬性(例:Sheet `width != null && … ? { width: … }`)→ 沒傳參數時 className 照常有效。"""
    p = re.escape(param)
    return re.search(r"(?:\b%s\s*!=\s*null|typeof\s+%s\s*===|\b%s\s*&&|\b%s\s*\?)[^\n]*\b%s\s*:" % (p, p, p, p, css), t) is not None


def axis_owners(t, members):
    """哪個參數管哪一軸:名字就是那一軸(props-naming.md「尺寸參數」);size 收數字 = 正方形媒體,同時管寬高;
    參數被寫成行內 max-width(Dialog 的 width「都是最大寬」:`maxWidth: `min(${widthCss}…`)→ 也管 max-w-。
    值 = (只在有傳參數時才寫, 參數名)。"""
    owns = {}

    def add(axis, cond, param):
        if axis not in owns or not cond:
            owns[axis] = (cond, param)

    for param, typ in members.items():
        if param == "size":
            if "number" in typ:
                for axis in ("size", "w", "h"):
                    add(axis, False, "size")
            continue
        css = {"width": "width", "height": "height", "minWidth": "minWidth", "maxWidth": "maxWidth",
               "minHeight": "minHeight", "maxHeight": "maxHeight"}[param]
        cond = written_conditionally(t, param, css)
        for axis in {"width": ("w", "size"), "height": ("h", "size"), "minWidth": ("min-w",), "maxWidth": ("max-w",),
                     "minHeight": ("min-h",), "maxHeight": ("max-h",)}[param]:
            add(axis, cond, param)
        if param in ("width", "height"):
            cap = "maxWidth" if param == "width" else "maxHeight"
            mm = re.search(r"\b%s\s*:\s*[^,\n]*\$\{\s*%s" % (cap, param), t)
            if mm:
                add("max-w" if param == "width" else "max-h", written_conditionally(t, param, cap), param)
    return owns


def conflicts(util, owns, open_tag):
    m = re.fullmatch(r"(size|w|h|min-w|max-w|min-h|max-h)-(.+)", util)
    if not m or m.group(1) not in owns:
        return None
    if m.group(1) in ("min-w", "min-h") and m.group(2) == "0":
        return None
    cond, param = owns[m.group(1)]
    if cond and attr_value(open_tag, param) is None:
        return None
    return param


C27_PREFILTER = re.compile(r"(?<![A-Za-z0-9_-])(?:size|w|h|min-w|max-w|min-h|max-h)-")
for raw, start, end in ELEMENTS:
    open_tag = src[start:end + 1]
    cls = attr_value(open_tag, "className")
    if not cls or not C27_PREFILTER.search(cls):
        continue
    if not DS_SRC:
        hits.append("C27-UNMEASURED:%d:%s" % (line_of(start), base(raw)))
        continue
    load_props()
    owns = PROPS.get(base(raw))
    if not owns:
        continue
    found = []
    for tok in class_words(cls):
        util = bare_class(tok)
        got = conflicts(util, owns, open_tag)
        # Field 家族的寫死寬(w-N / w-[Npx])由上面 C12 報(訊息帶 hug / fill 修法),這裡不重報同一處
        if got and base(raw) in ("Select", "Combobox", "DatePicker", "PeoplePicker") and re.fullmatch(r"w-(?:[0-9]+|\[[0-9]+(?:px|rem)\])", util):
            continue
        if got:
            found.append("%s → %s" % (util, got))
    if found:
        hits.append("C27:%d:<%s className> %s" % (line_of(start), base(raw), "; ".join(sorted(set(found)))))

# ── C28 空值自己寫 N/A / — ──
EMPTY = re.compile(r"(?i)^\s*(?:n/a|—|–)\s*$")


def literal_values(text):
    return [sm.group(1) or sm.group(2) or sm.group(3) or "" for sm in STRLIT.finditer(text)]


def empty_literal(text):
    return any(EMPTY.match(value) for value in literal_values(text))


# 選項的 value 是識別值、不是畫面上的值(<Chip value="n/a">不適用</Chip>)。只認列得出名字的選項元件:
# 產品自己的顯示元件也常叫 …Item / …Content(<StatItem value={owner ?? '—'} />),照判。
# 選擇類元件的 value / defaultValue 等於同一份檔裡某個選項的識別值 = 選中那一項;Input 這類欄位顯示的就是那段字,不在內。
OPTION = {"RadioGroupItem", "DropdownMenuRadioItem", "SegmentedControlItem", "TabsTrigger", "TabsContent",
          "AccordionItem", "StepItem", "Checkbox", "Chip", "option"}
CHOOSER = {"RadioGroup", "DropdownMenuRadioGroup", "SegmentedControl", "Tabs", "Accordion", "Steps", "CheckboxGroup", "ChipGroup", "select"}
# 選項寫在 options / groups 的元件:只看它自己那一份(直接寫,或同一份檔的常數)。
OPTIONS_CHOOSER = {"Select", "Combobox", "SelectMenu"}
OPTION_VALUE = re.compile(r"(?<![\w$])['\"]?value['\"]?\s*:\s*(?:\"([^\"\n]*)\"|'([^'\n]*)'|`([^`]*)`)")


def array_after(at):
    """at 之後第一個 [ … ] 的內容;字串裡的括號不算。"""
    begin = src.find("[", at)
    depth, k = 0, begin
    while 0 <= k < len(src):
        quoted = STRLIT.match(src, k)
        if quoted:
            k = quoted.end()
            continue
        depth += (src[k] == "[") - (src[k] == "]")
        if depth == 0:
            return src[begin:k + 1]
        k += 1
    return ""


def option_values(open_tag):
    """這個元件列出來的識別值;選項來自別的檔、參數或函式(這裡讀不到)回傳 None = 不判。"""
    found, seen = set(), set()
    todo = [text for attr in ("options", "groups") if (text := (attr_value(open_tag, attr) or "")[1:-1].strip())]
    for text in todo:
        if re.fullmatch(r"[A-Za-z_$][\w$]*", text):
            if text in seen:
                continue
            seen.add(text)
            made = re.search(r"\bconst\s+" + re.escape(text) + r"(?![\w$])[^=]*=(?![=>])", src)
            text = array_after(made.end()) if made else ""
        if not text or text[0] != "[":
            return None
        for spread in re.finditer(r"\.\.\.\s*(?:([A-Za-z_$][\w$]*)(?=\s*[,\]]))?", text):
            if not spread[1]:
                return None
            todo.append(spread[1])
        found.update(m[1] or m[2] or m[3] or "" for m in OPTION_VALUE.finditer(text))
    return found


choice_values = set()
for raw, start, end in ELEMENTS:
    if base(raw) in OPTION:
        choice_values.update(literal_values(attr_value(src[start:end + 1], "value") or ""))

for raw, start, end in ELEMENTS:
    b = base(raw)
    open_tag = src[start:end + 1]
    if b == "DescriptionItem" and src[end - 1] != "/":
        stop = subtree_end(src, raw, end)
        kids = src[end + 1:stop]
        if EMPTY.match(kids) or empty_literal(kids):
            hits.append("C28:%d:<DescriptionItem> 的值" % line_of(start))
            continue
    for attr in ("value", "defaultValue", "displayValue"):
        if attr == "value" and b in OPTION:
            continue
        v = attr_value(open_tag, attr)
        picked = () if attr == "displayValue" else choice_values if b in CHOOSER else option_values(open_tag) if b in OPTIONS_CHOOSER else ()
        if v and picked is not None and any(EMPTY.match(text) and text not in picked for text in literal_values(v)):
            hits.append("C28:%d:<%s %s>" % (line_of(start), b, attr))
if re.search(r"DataTable|ColumnDef", src):
    for cm in re.finditer(r"\b(cell|accessorFn)\s*:\s*(?:async\s*)?(?:\([^()]*\)|[A-Za-z_]\w*)\s*(?::\s*[^=]+?)?=>\s*", src):
        i, d = cm.end(), 0
        for k in range(cm.end(), len(src)):
            c = src[k]
            if c in "([{":
                d += 1
            elif c in ")]}":
                if d == 0:
                    break
                d -= 1
            elif c == "," and d == 0:
                break
            i = k
        if empty_literal(src[cm.end():i + 1]):
            hits.append("C28:%d:DataTable 欄定義 %s" % (line_of(cm.start()), cm.group(1)))

# ── C29 表單送出鈕手寫 trim 停用條件 ──
for m in re.finditer(r"<((?:DS\.)?[A-Za-z0-9_]+)", src):
    raw = m.group(1)
    if raw != "button" and base(raw) != "Button":
        continue
    e = tag_end(src, m.start())
    open_tag = src[m.start():e + 1]
    ty = attr_value(open_tag, "type")
    is_submit = (ty is not None and "submit" in ty) or attr_value(open_tag, "form") is not None
    dis = attr_value(open_tag, "disabled")
    if is_submit and dis and ".trim(" in dis:
        hits.append("C29:%d:%s" % (line_of(m.start()), re.sub(r"\s+", " ", dis)[:60]))

# ── C30 地標整塊塗 bg-muted ──
def class_groups(v):
    """className 值裡的每個字串 → (字串, 是不是條件式)。條件式 = 前面是 && / ? / : / ||、後面是 :(物件 key);樣板字串先拿掉 ${…}。"""
    if v[0] in "\"'":
        yield v[1:-1], False
        return
    for sm in STRLIT.finditer(v):
        val = next(g for g in sm.groups() if g is not None)
        if sm.group(3) is not None:
            val = re.sub(r"\$\{[^}]*\}", " ", val)
        before = v[:sm.start()].rstrip()
        after = v[sm.end():].lstrip()
        yield val, before.endswith(("&&", "?", ":", "||")) or after.startswith(":")


def unconditional_strings(v):
    return (text for text, conditional in class_groups(v) if not conditional)


LANDMARK_ROLE = re.compile(r"\brole=\{?\s*[\"'](?:region|complementary|navigation|banner|main|contentinfo)[\"']")
MUTED = re.compile(r"(?<![\w:/\[-])bg-muted(?![\w/-])")
for m in re.finditer(r"<([a-z][a-z0-9]*)(?![A-Za-z0-9_.-])", src):
    e = tag_end(src, m.start())
    open_tag = src[m.start():e + 1]
    if m.group(1) not in ("aside", "nav", "header", "main", "section", "footer") and not LANDMARK_ROLE.search(open_tag):
        continue
    v = attr_value(open_tag, "className")
    if v and any(MUTED.search(x) for x in unconditional_strings(v)):
        hits.append("C30:%d:<%s>" % (line_of(m.start()), m.group(1)))

# ── C31 送出時空值分支用 Toast 擋 ──
if not re.search(r"\buseFormValidation\b", src):
    STATE_NAMES = {m.group(1) for m in re.finditer(r"const\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*[A-Za-z_$][\w$]*\s*\]\s*=\s*(?:React\.)?useState\b", src)}
    IDENT = r"[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*"
    TRIM = r"(?:\s*\??\.\s*trim\s*\(\s*\))?"

    def close_of(i, o, c):
        d = 0
        for k in range(i, len(src)):
            if src[k] == o:
                d += 1
            elif src[k] == c:
                d -= 1
                if d == 0:
                    return k
        return len(src) - 1

    def empty_term(t):
        t = t.strip()
        while t.startswith("(") and t.endswith(")"):
            t = t[1:-1].strip()
        m = re.fullmatch(r"!\s*(" + IDENT + r")(" + TRIM + r")((?:\s*\??\.\s*length)?)", t)
        if m:
            root = re.split(r"\??\.", m.group(1))[0]
            return "field" if (m.group(2) or m.group(3) or root in STATE_NAMES) else "maybe"
        if re.fullmatch(r"(" + IDENT + r")" + TRIM + r"\s*\??\.\s*length\s*(?:===?\s*0|<\s*1)", t):
            return "field"
        if re.fullmatch(r"(" + IDENT + r")" + TRIM + r"\s*===?\s*(?:\"\"|''|``)", t):
            return "field"
        return None

    regions, names, done = [], set(), set()

    def collect_calls(body):
        for c in re.finditer(r"(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(", body):
            names.add(c.group(1))
        for c in re.finditer(r"handleSubmit\s*\(\s*([A-Za-z_$][\w$]*)", body):
            names.add(c.group(1))
        mm = re.fullmatch(r"\{\s*([A-Za-z_$][\w$]*)\s*\}", body)
        if mm:
            names.add(mm.group(1))

    for m in re.finditer(r"<((?:DS\.)?[A-Za-z_][A-Za-z0-9_.]*)", src):
        e = tag_end(src, m.start())
        open_tag = src[m.start():e + 1]
        vals = [attr_value(open_tag, "onSubmit")]
        ty = attr_value(open_tag, "type")
        if ty is not None and "submit" in ty:
            vals.append(attr_value(open_tag, "onClick"))
        for v in vals:
            if v and v.startswith("{"):
                at = src.find(v, m.start())
                regions.append((at, at + len(v)))
                collect_calls(v)
    for _ in range(4):
        for n in sorted(names - done):
            done.add(n)
            d = re.search(r"(?:const|let|var)\s+" + re.escape(n) + r"\s*(?::[^=]+)?=\s*(?:useCallback\s*\(\s*)?(?:async\s*)?(?:\([^()]*\)|[A-Za-z_$][\w$]*)\s*(?::\s*[^=>{]+)?=>\s*\{|(?:async\s+)?function\s+" + re.escape(n) + r"\s*\([^()]*\)\s*(?::\s*[^{]+)?\{", src)
            if d:
                o = d.end() - 1
                c = close_of(o, "{", "}")
                regions.append((o, c + 1))
                collect_calls(src[o:c + 1])
    TOAST = re.compile(r"\btoast(?:\.(?!success\b|promise\b|dismiss\b)[A-Za-z]+)?\s*\(")
    seen = set()
    for a, b in regions:
        for im in re.finditer(r"\bif\s*\(", src[a:b]):
            p0 = a + im.end() - 1
            p1 = close_of(p0, "(", ")")
            terms = [empty_term(t) for t in re.split(r"\|\|", src[p0 + 1:p1])]
            if not terms or None in terms or "field" not in terms:
                continue
            k = p1 + 1
            while k < len(src) and src[k] in " \t\r\n":
                k += 1
            if k < len(src) and src[k] == "{":
                branch = src[k:close_of(k, "{", "}") + 1]
            else:
                nl = src.find("\n", k)
                branch = src[k:nl if nl >= 0 else len(src)]
            if TOAST.search(branch) and re.search(r"\breturn\b", branch) and p0 not in seen:
                seen.add(p0)
                hits.append("C31:%d:if (%s)" % (line_of(p0), re.sub(r"\s+", " ", src[p0 + 1:p1])[:50]))

# ── C35 會蓋住內容的一層用了 bg-surface ──
POSITION = ("sticky", "fixed", "absolute", "relative", "static")
NOT_A_COLOR = re.compile(r"bg-(?:\[(?:image|url|length|size|position)|(?:none|cover|contain|auto|fixed|local|scroll|center|top|bottom|left|right|repeat|no-repeat)$|(?:clip|origin|blend|gradient|linear|radial|conic|repeat)-)")
OTHER_ELEMENT = re.compile(r"before:|after:|\[&|\*|placeholder:|file:|marker:|selection:|backdrop:|first-l")


def covering_surface(groups):
    """有一種狀態同時是 sticky / fixed / absolute、底色又是 bg-surface → 回那個定位字;沒有 → None。"""
    groups = list(groups)
    for on in [None] + [k for k, (_, conditional) in enumerate(groups) if conditional]:
        words = [w for k, (text, conditional) in enumerate(groups) if not conditional or k == on for w in text.split()]
        picked = {}
        for w in words:
            name = bare_class(w)
            prefix = w[:w.rindex(name)].rstrip("!") if name else ""
            kind = "position" if name in POSITION else "behind" if re.match(r"-z-|z-\[-", name) else "paint" if name.startswith("bg-") and not NOT_A_COLOR.match(name) else None
            if kind and not OTHER_ELEMENT.search(prefix):
                picked.setdefault(prefix, {})[kind] = name
        base_state = picked.get("", {})
        for state in picked.values():
            state = {**base_state, **state}
            if state.get("position") in POSITION[:3] and state.get("paint") == "bg-surface" and "behind" not in state:
                return state["position"]
    return None


for m in TAG.finditer(src):
    v = attr_value(src[m.start():tag_end(src, m.start()) + 1], "className")
    word = covering_surface(class_groups(v)) if v and "bg-surface" in v else None
    if word:
        hits.append("C35:%d:<%s> %s" % (line_of(m.start()), m.group(1).replace("LOCAL_", ""), word))

# ── C36 附件沒接點擊 ──
for raw, start, end in ELEMENTS:
    open_tag = src[start:end + 1]
    if base(raw) != "FileItem" or attr_value(open_tag, "onClick") or attr_value(open_tag, "status"):
        continue
    if any(open_tag.count("{", 0, m.start()) == open_tag.count("}", 0, m.start()) for m in re.finditer(r"\{\s*\.\.\.", open_tag)):
        continue
    if re.fullmatch(r"\{?[\"']form[\"']\}?", attr_value(open_tag, "surface") or '"form"'):
        hits.append("C36:%d:<FileItem>" % line_of(start))

# ── C37 「更多」鈕畫了框 ──
MORE_ICON = re.compile(r"\{\s*(?:Lucide)?(?:(MoreVertical|EllipsisVertical)|MoreHorizontal|Ellipsis)(?:Icon)?\s*\}")
for raw, start, end in ELEMENTS:
    open_tag = src[start:end + 1]
    icon = MORE_ICON.fullmatch(attr_value(open_tag, "startIcon") or "")
    if base(raw) != "Button" or not icon or src[end + 1:subtree_end(src, raw, end)].strip():
        continue
    label = attr_value(open_tag, "aria-label") or ""
    if not icon.group(1) and (not re.search(r"更多|操作|動作|more|action", label, re.I) or re.search(r"路徑|頁碼|path|breadcrumb|page", label, re.I)):
        continue
    framed = [v for v in footer_values(attr_value(open_tag, "variant") or "") if v in ("primary", "secondary", "tertiary")]
    if framed:
        hits.append("C37:%d:%s" % (line_of(start), framed[0]))

# ── C38 停用時顯示提示字沒寫理由 ──
HINT_FIELDS = {"Input", "Textarea", "LinkInput", "NumberInput", "Select", "Combobox", "PeoplePicker", "DatePicker", "DatePicker.Range", "TimePicker"}
for raw, start, end in ELEMENTS:
    open_tag = src[start:end + 1]
    if "showPlaceholderWhenDisabled" not in open_tag or base(raw) not in HINT_FIELDS:
        continue
    shown = [m for m in re.finditer(r"(?<![\w-])showPlaceholderWhenDisabled(?![\w-])", open_tag)
             if open_tag.count("{", 0, m.start()) == open_tag.count("}", 0, m.start())]
    if shown and not re.match(r"\s*=\s*\{\s*false\s*\}", open_tag[shown[0].end():]):
        hits.append("C38:%d:<%s>" % (line_of(start), base(raw)))

import sys
sys.stdout.buffer.write(("\n".join(hits)).encode("utf-8"))
PY
# 每條各自一定要有的字:C7 SelectMenu / C12 w- / C18 }` / C20 underline / C26 Footer / C27 尺寸 class / C28 空值字面 / C29 .trim( / C30 bg-muted / C31 toast / C35 bg-surface / C36 FileItem / C37 三點圖示 / C38 showPlaceholderWhenDisabled;一個都沒有就不開分析器。
JSX_RULE_HITS=''
if _r3_has SelectMenu ')`}' underline Footer size- w- h- N/A n/a N/a n/A — – '.trim(' bg-muted toast bg-surface FileItem MoreVertical MoreHorizontal Ellipsis showPlaceholderWhenDisabled; then
JSX_RULE_DATA=$(neutralize_local_tags "$JSX_RULE_MASKED") || governance_hook_integrity_fail 'local component mapping failed'
JSX_RULE_HITS=$(R3_DS_SRC="$R3_DS_SRC" python3 -S -c "$GOVERNANCE_REPLAY_MEMO_PY"$'\n'"$JSX_RULE_PY" 3<<<"$JSX_RULE_DATA") || {
  printf '🚨 GOVERNANCE_INTEGRITY: consumer jsx rule analyzer failed for:%s\n' "$FILE" >&2
  exit 70
}
fi
if [ -n "$JSX_RULE_HITS" ]; then
if grep -q '^C27-UNMEASURED:' <<<"$JSX_RULE_HITS"; then
  printf '🚨 GOVERNANCE_INTEGRITY: C27 量不到 —— 找不到已安裝的 DS 原始碼(node_modules/@qijenchen/design-system/src),元件尺寸參數讀不到;先 npm install 再寫:%s\n' "$FILE" >&2
  exit 70
fi
_JSX_LIST() { grep "^$1:" <<<"$JSX_RULE_HITS" | cut -d: -f2- | sed -E 's/^([0-9]+):/第 \1 行 /' | paste -sd';' - ; }
if grep -q '^C7:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - <SelectMenu> 直用但觸發點不是按鈕(select-menu.spec.md「何時用」:觸發點是欄位 → 用 <Select> / <Combobox> / <PeoplePicker>,欄位的標籤、錯誤、清除鈕都在它們身上;按鈕觸發才直接用,children = <Button>)。極特例 → @selectmenu-direct-ok: <rationale>\n"
fi
if grep -q '^C12:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - Field 家族控件 className 硬寬(w-N / w-[Npx])→ 用 width=\"hug\"(內容自適)或預設 fill(field-controls.spec.md「寬度」;WM 詳情 metadata 全 hug 拍板錨例)。特例 → @field-width-ok: <rationale>\n"
fi
if [ "$C18_HIT" = 0 ] && grep -q '^C18:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}${C18_MSG}"
fi
if grep -q '^C20:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 手刻 underline 連結字 → 句子裡的連結用 <Button variant=\"link\" inline asChild> 包 <a href>(底線與滑過換色由元件給,button.spec.md「連結的三種樣子」);dropzone 連結走 <FileUpload> children slot\n"
fi
if grep -q '^C26:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 對話框 / 側板頁尾的取消、返回、關閉鈕明寫了 tertiary 以外的 variant($(_JSX_LIST C26))→ 只是離開:拿掉 variant(Button 預設 tertiary)或寫 variant=\"tertiary\";代表做完了(流程最後一步):留著 primary,字改成「完成」「Done」「知道了」(button.spec.md「離開、做完、往前」;action-bar.spec.md「常見應用」Dialog Cancel / Back = tertiary)。特例 → @footer-cancel-variant-ok: <rationale>\n"
fi
if grep -q '^C27:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 元件有尺寸參數卻用 className 改同一軸($(_JSX_LIST C27))→ 改傳那個參數(例:<DialogContent width={440}> / width=\"sm\";<Avatar size={36}>;width=\"fill\" / \"hug\");收數字的(浮層、頭像這類)照舊可以是任意數字,只收 fill / hug 的(Button、SegmentedControl 的 width)不收數字,要變高矮改 size(props-naming.md「尺寸參數」;實測 <Avatar className=\"size-9\"> 外框 36、可見圓 32,破 avatar.spec.md「外框 = 可見圓」;<DialogContent className=\"max-w-[440px]\"> 量到 480 寬,className 沒作用)。特例 → @size-param-classname-ok: <rationale>\n"
fi
if grep -q '^C28:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 空值自己寫 'N/A' / '—'($(_JSX_LIST C28))→ 傳 null / undefined / 空字串,元件自動顯示半形「-」(field-controls.spec.md「null / undefined 值」user 原話:表格不可編輯格、單獨不可編輯 display、readonly 的空值都用 \"-\";description-list.spec.md「空值呈現」)。特例 → @empty-value-ok: <rationale>\n"
fi
if grep -q '^C30:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 版面區塊(aside / nav / header / main / section / footer 或地標 role)整塊塗 bg-muted($(_JSX_LIST C30))→ bg-muted 只給「還沒準備好 / 不可操作 / placeholder」的靜態面(color.spec.md「Static Subtle Background」判斷法);一般側欄 / 區塊用 bg-surface 或不塗底,分隔用 border-divider(overlay-surface.spec.md 兩欄:右欄 <aside> 自持 border-l border-divider)。特例 → @landmark-muted-ok: <rationale>\n"
fi
if grep -q '^C35:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 會蓋住內容的一層(sticky / fixed / absolute)用了 bg-surface($(_JSX_LIST C35))→ 深色的 bg-surface 是半透明,底下的字會透上來,淺色看不出來。換成不透明的底:黏住的列站在頁面上 → bg-canvas;站在 bg-surface 的容器裡 → bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))];浮在內容上的一塊 → bg-surface-raised(color.spec.md「Surface 分層」)。\n"
fi
if grep -q '^C36:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 附件沒接點擊,點了沒反應、檔案打不開($(_JSX_LIST C36))→ 接 onClick,預設用 <FileViewer> 打開(file-item.spec.md「表單 / 訊息附件」Row-click);只給 onDownload 不夠,沒有 status 時元件不畫下載鈕。上傳中的列給 status。\n"
fi
if grep -q '^C37:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 「更多」鈕(只有三點圖示)畫了框($(_JSX_LIST C37))→ 預設不畫框,旁邊的鈕有框不是理由:拿掉 variant(只有圖示的 Button 預設無框)或寫 variant=\"text\"。這一顆真的有理由要框 → 在它上面寫 @ds-misuse-allow: <理由>,就放行(action-bar.spec.md「六、溢出選單」)。圖示用直的 MoreVertical。\n"
fi
if grep -q '^C38:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 停用時改畫提示字,沒寫理由($(_JSX_LIST C38))→ 停用又沒有值預設畫「-」。提示字說得出為什麼還不能填(例:「請先選擇專案」)就可以打開 → 寫自己的 placeholder,並在它上面寫 @ds-misuse-allow: <理由>,就放行;只是「選擇…」這種填寫提示 → 拿掉 showPlaceholderWhenDisabled(field-controls.spec.md「null / undefined 值」)。\n"
fi
if grep -q '^C31:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 送出時欄位沒填用 Toast 擋($(_JSX_LIST C31))→ 欄位錯誤顯示在欄位下方(Field error),不用 Toast(toast.spec.md「何時不用」欄位級驗證錯誤;form-validation.spec.md「需要填的欄位只有一個」行為「按下時在欄位下方顯示錯誤…不用 Toast」);用 useFormValidation 接 Field。伺服器回錯、送出成功的 Toast 不在此列。特例 → @form-validation-ok: <rationale>\n"
fi
if grep -q '^C29:' <<<"$JSX_RULE_HITS"; then
  VIOLATIONS="${VIOLATIONS}  - 表單送出鈕手寫停用條件 disabled={…trim()…}($(_JSX_LIST C29))→ useFormValidation({ soleRequiredField: '<那一欄>' }) 後接 disabled={form.submitDisabled}(form-validation.spec.md「需要填的欄位只有一個」寫法)。特例 → @submit-disabled-ok: <rationale>\n"
fi
fi

# Pattern 6: Overlay trigger without defaultOpen state for visual demo
# (Skip in production .tsx; only enforce in .stories.tsx where visual snapshot matters)
# 只管非模態浮層。Dialog / Sheet 是模態:規格要讀者操作後才開,開啟快照集中在 test-only 的 OpenSnapshot(BL-818;本檔頭 @implements)。
# 寫入後的 Edit / MultiEdit 只收到改到的片段,開啟狀態常寫在別行:由檔尾的整檔複判處理(所有規則共用);註解裡提到的不算。
if grep -qE '\.stories\.tsx$' <<<"$FILE"; then
  P6_OPEN_RE='(defaultOpen|open=\{(true|isOpen)\})'
  for overlay in Tooltip Popover DropdownMenu; do
    if grep -qE "<(DS\.)?${overlay}\b" <<<"$CODE_CONTENT" && ! grep -qE "$P6_OPEN_RE" <<<"$CODE_CONTENT"; then
      VIOLATIONS="${VIOLATIONS}  - Story uses <${overlay}> without defaultOpen — visual audit can't see overlay content\n"
    fi
  done
fi

_r3_layer_motion
_r3_emit_and_exit
exit 0
}

# 登記過的共用層(packages/<名>,governance/shared-workspaces.json;BL-153)裡的 story title 要以什麼開頭;{name} = packages/ 之後那一段。
# 出處:rules/story-rules.md「Title 命名」Shared layers 列,照 apps/<名> → Apps/<名>/ 的取法推得(AI 推導 2026-12-08,不是 user 拍板)。
SHARED_STORY_TITLE_PREFIX='Packages/{name}/'

r4_app_story_title() {
set -uo pipefail

# Scope:apps/<name>/**/*.stories.(tsx|ts|mdx);以及登記過的共用層 packages/<name>/**/*.stories.(tsx|ts|mdx)(BL-153,下方判定)
if ! grep -qE '(^|/)(apps|packages)/[^/]+/.+\.stories\.(tsx|ts|mdx)$' <<<"$FILE"; then exit 0; fi

[ -z "$CONTENT" ] && exit 0

# Escape clause
if grep -qE '@app-story-title-skip:' <<<"$CONTENT"; then exit 0; fi

# Extract expected app name from file path(2026-11-27 M10 同族:以前貪婪 sed 取最後一個 apps/<x>/,巢狀路徑
# apps/alpha/src/apps/zzz/x.stories.tsx 會要求 Apps/zzz/;改用與 escape marker 計數同一支取法 —— 相對專案根、apps/ 之後第一段)
source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || {
  printf '🚨 GOVERNANCE_INTEGRITY: app story title path helper unavailable\n' >&2
  exit 70
}
APP_NAME=$(governance_app_name_for_path "$FILE")
SHARED_WORKSPACE=''
[ -z "$APP_NAME" ] && SHARED_WORKSPACE=$(governance_shared_workspace_for_path "$FILE")
[ -z "$APP_NAME" ] && [ -z "$SHARED_WORKSPACE" ] && exit 0

# Find title field(支援 single/double/backtick quote)
TITLE_LINE=$(grep -m 1 -oE "title:\s*['\"\`][^'\"\`]+['\"\`]" <<<"$CONTENT")

# 若無 title field,skip(no-op stories OK)
[ -z "$TITLE_LINE" ] && exit 0

if [ -n "$SHARED_WORKSPACE" ]; then
  SHARED_NAME="${SHARED_WORKSPACE#packages/}"
  # title 的值:去掉 `title:`、前導空白與開頭引號
  TITLE_VALUE=$(printf '%s' "$TITLE_LINE" | sed -E "s/^title:[[:space:]]*['\"\`]//")
  SHARED_EXPECTED=$(printf '%s' "$SHARED_STORY_TITLE_PREFIX" | sed "s/{name}/${SHARED_NAME}/g")
  case "$TITLE_VALUE" in
    Apps/*)
      SHARED_PROBLEM="Apps/<名>/ 是 app 的命名空間;共用層 ${SHARED_WORKSPACE} 的 story 冒用它,會混進某個 app 的側欄分組、和那個 app 的 story 撞 id"
      ;;
    "$SHARED_EXPECTED"*) exit 0 ;;
    *) SHARED_PROBLEM="共用層 ${SHARED_WORKSPACE} 的 story title 必須以 ${SHARED_EXPECTED} 開頭" ;;
  esac
  cat >&2 << SHARED_EOF
🚨 SHARED LAYER STORY TITLE BLOCKER(P0,BL-153)

  File: $FILE
  Detected title: $TITLE_LINE

  Why blocked:
    ${SHARED_PROBLEM}
    (node_modules/@qijenchen/design-system/ds-canonical/rules/story-rules.md「Title 命名」)。

  Fix:
    title: '${SHARED_EXPECTED}<Page Purpose>'

  Escape(極罕見):add \`// @app-story-title-skip: <rationale>\`
SHARED_EOF
  exit 2
fi

EXPECTED_PREFIX="Apps/${APP_NAME}/"

# Check title 是否開頭 `Apps/<app-name>/`
if ! grep -qE "title:\s*['\"\`]Apps/${APP_NAME}/" <<<"$TITLE_LINE"; then
  cat >&2 << EOF
🚨 CONSUMER APP STORY TITLE BLOCKER(P0,2026-05-28 codify per create-app duplicate-id anchor)

  File: $FILE
  Detected title: $TITLE_LINE
  Expected prefix: \`title: 'Apps/${APP_NAME}/...'\`

  Why blocked:
    Consumer apps 內 stories 必用 \`Apps/<app-name>/<page-purpose>\` 開頭 namespace
    (per node_modules/@qijenchen/design-system/ds-canonical/rules/story-rules.md
    「Title 命名」Consumer apps 列)。
    錯 prefix → Storybook glob 撈到後與 template/其他 app 撞 id → build duplicate
    warning + 只顯第一個 → 新 app 在 sidebar 不可見。

  Anchor:2026-05-28 npm run create-app 不改 story title 導致 e2e 抓 4 個 collisions。

  Fix:
    title: 'Apps/${APP_NAME}/<Your Page Purpose>'  // ex: 'Apps/${APP_NAME}/Dashboard'

  Escape(極罕見):add \`// @app-story-title-skip: <rationale>\`
EOF
  exit 2
fi

exit 0
}

# 重播預篩宣告(BL-152;格式與檢查住 scripts/lib/replay-path-scope.mjs):四條規則看的副檔名的聯集 ——
# r1 / r2 *.stories.tsx、r3 *.tsx / *.ts / *.css(.css 只跑 Pattern 8,BL-713)、r4 *.stories.tsx / *.stories.ts / *.stories.mdx。其他副檔名四條規則都不看。
# BL-626:四條規則共用一次驗證與解析。每條規則在子殼層裡改 CONTENT 或 exit，
# 都不會影響其他規則。來源仍是同一份完整封包，保留 Edit 片段優先於 content 的判準。
governance_hook_load_input write
TOOL=$HOOK_KEY
FILE=$HOOK_FILE
CONTENT=$HOOK_CONTENT
# @replay-path-suffixes: .ts .tsx .stories.mdx .css
case "$FILE" in *.ts|*.tsx|*.stories.mdx|*.css) ;; *) exit 0 ;; esac
case "$TOOL" in Edit|Write|MultiEdit) ;; *) exit 0 ;; esac

_CAPTURE_DIR=$(mktemp -d "${TMPDIR:-/tmp}/check-consumer-app-invariants.XXXXXX") || {
  printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: output capture unavailable\n' >&2
  exit 70
}
trap 'rm -rf -- "$_CAPTURE_DIR"' EXIT
# 禁用管線傳輸大檔，避免不讀 stdin 的規則提早結束造成 SIGPIPE。
_RULE_INDEX=0

# 寫入後(PostToolUse)的 Edit / MultiEdit 只帶改到的片段;檔頭的標記與豁免、外層的 SelectionItem、SelectMenu 的觸發鈕、註解的開頭都可能在片段以外,
# 光看片段會擋下整檔其實合規的寫法(BL-836)。所以片段判違規時,拿磁碟上寫完的整檔用同一條規則再判:整檔也違規的那幾條才算數。
# 片段不在磁碟檔裡(還沒寫進去的預演)、讀不到或是符號連結 → 沒有整檔可看,照片段判。整檔別處的既有問題不會因此冒出來;CI 照舊送整檔。
WHOLE_CONTENT=''
_load_whole_file() {
  [ -z "$WHOLE_CONTENT" ] || return 0
  [ "$HOOK_EVENT" = PostToolUse ] && [ "$TOOL" != Write ] && [ -f "$FILE" ] && [ ! -L "$FILE" ] || return 1
  local disk
  disk=$(cat -- "$FILE" 2>/dev/null) || return 1
  FRAGMENT="$CONTENT" perl -0777 -ne '
    for my $line (split /\n/, $ENV{FRAGMENT}) { $line =~ s/\A\s+|\s+\z//g; exit 1 if length $line && index($_, $line) < 0 }
  ' <<<"$disk" || return 1
  WHOLE_CONTENT=$(governance_real_markers "$disk")
}
# 逐條違規的名字(「  - 名字(細節)→ 修法」的名字)兩邊都有才留;不是逐條列的規則(r2 / r4)直接用整檔那份訊息。
_confirmed_violations() {
  perl -e '
    use strict; use warnings;
    my ($part, $whole) = map { local (@ARGV, $/) = $_; scalar <> } @ARGV;
    my $name = sub { my ($n) = $_[0] =~ /\A  - (.*?)(?:\(|\xEF\xBC\x88|\xE2\x86\x92|\z)/s; $n };
    if ($part !~ /^  - /m) { print $whole; exit 0 }
    my %real = map { $name->($_) => 1 } grep { /\A  - / } split /\n/, $whole;
    my @kept = grep { !/\A  - / || $real{$name->($_)} } split /\n/, $part, -1;
    exit 1 unless grep { /\A  - / } @kept;
    print join "\n", @kept;
  ' -- "$1" "$2"
}

for _rule in r1_no_ds_catalog r2_story_baseline r3_ds_primitive_misuse r4_app_story_title; do
  _RULE_INDEX=$((_RULE_INDEX + 1))
  _stdout="$_CAPTURE_DIR/$_RULE_INDEX.stdout"
  _stderr="$_CAPTURE_DIR/$_RULE_INDEX.stderr"
  ( "$_rule" ) </dev/null >"$_stdout" 2>"$_stderr"
  _rc=$?
  case "$_rc" in
    0)
      if [ -s "$_stdout" ] || [ -s "$_stderr" ]; then
        printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: rule %s rc0 必須完全 silent\n' \
          "$_rule" >&2
        exit 70
      fi
      ;;
    2)
      if [ ! -s "$_stdout" ] && [ -s "$_stderr" ] \
        && ! grep -qF 'GOVERNANCE_INTEGRITY:' "$_stderr"; then
        if _load_whole_file; then
          ( CONTENT="$WHOLE_CONTENT"; "$_rule" ) </dev/null >"$_stdout.whole" 2>"$_stderr.whole"
          case $? in
            0) continue ;;
            2) _confirmed_violations "$_stderr" "$_stderr.whole" >"$_stderr.kept" || continue
               cat "$_stderr.kept" >&2; exit 2 ;;
            *) cat "$_stderr.whole" >&2; exit 70 ;;
          esac
        fi
        cat "$_stderr" >&2
        exit 2
      fi
      printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: rule %s rc2 必須是 stderr-only nonempty policy blocker\n' \
        "$_rule" >&2
      exit 70
      ;;
    70)
      if [ ! -s "$_stdout" ] && [ -s "$_stderr" ] \
        && grep -qF 'GOVERNANCE_INTEGRITY:' "$_stderr"; then
        cat "$_stderr" >&2
      else
        printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: rule %s rc70 必須是 stderr-only marker\n' \
          "$_rule" >&2
      fi
      exit 70
      ;;
    *)
      printf '🚨 GOVERNANCE_INTEGRITY: CONSUMER APP INVARIANTS FAILURE: rule %s 回傳未定義 exit code %s\n' \
        "$_rule" "$_rc" >&2
      exit 70
      ;;
  esac
done
exit 0
