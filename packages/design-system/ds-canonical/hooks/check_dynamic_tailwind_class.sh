#!/usr/bin/env bash
# check_dynamic_tailwind_class — 攔「動態 Tailwind utility class」脆弱寫法(2026-07-09 root-cause 防線)
#
# 病根(user 以 GitHub Pages 對比抓出的 DataTable row-height regression):
#   `h-table-row-${size}` 這種「class 名本身含 ${...} 插值」的模板字串,Tailwind **靜態掃描看不到**
#   完整 class → 只能靠專案別處剛好有 literal(如 spec.md)被 content-detection 掃到才生成。
#   一旦那個脆弱 literal 消失 / 掃描樹變動(本 case 是 .gitignore 加 reference/)→ 整組 `.h-table-row-*`
#   規則不生成 → 元件靜默塌成內容高度(non-editable 33px / editable 44px 而非 token 40px)+ 選取控件走位。
#   tsc / build 全綠、CI 不紅 = 沉默陷阱。
#
# 正解(對齊 fieldWrapperStyles 的 `h-field-md` cva-literal 慣例):class 名必須是**完整 literal**;
#   要隨變數選 class 用 literal map:`{ sm:'h-table-row-sm', md:'h-table-row-md', lg:'h-table-row-lg' }[size]`。
#
# Scope:production tsx/ts(packages/design-system/src + apps)。方括號或 CSS 變數名裡的插值
#   (`[...${...}]`、`var(--x-${y})`)這支不判,但寫在 class 裡一樣不會生效;要隨變數變的值寫在 `style`
#   (references/tailwind-gotchas.md「class 名裡有插值」)。
# Escape:`// @dynamic-tailwind-allow: <理由>` per-line.
# @implements packages/design-system/ds-canonical/references/tailwind-gotchas.md#class 名裡有插值 「class 名一律寫成完整字面值」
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
source "$(dirname "$0")/lib/_comment_mask.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: comment mask unavailable\n' >&2
  exit 70
}
set -euo pipefail
governance_hook_load_input content
governance_hook_require_commands grep sed
fp=$HOOK_FILE
content=$HOOK_CONTENT
[ -z "$fp" ] && exit 0
# 重播預篩宣告(BL-152,scripts/lib/replay-path-scope.mjs):下面的範圍只看 .tsx / .ts
# @replay-path-suffixes: .tsx .ts
case "$fp" in *.tsx|*.ts) ;; *) exit 0 ;; esac
case "$fp" in
  *packages/design-system/src/*.tsx|*packages/design-system/src/*.ts|*apps/*/src/*.tsx|*apps/*/src/*.ts) ;;
  *packages/*/src/*) governance_in_shared_workspace "$fp" || exit 0 ;;
  *) exit 0 ;;
esac
[ -z "$content" ] && exit 0
# 只抓插值的 class 名(重播的內容預篩宣告,BL-626,scripts/lib/replay-path-scope.mjs)
# @replay-content-any: ${
case "$content" in *'${'*) ;; *) exit 0 ;; esac

# 抓:backtick 字串內、Tailwind 尺寸/間距/顏色 utility 前綴 + 之後含 `${` 讓 class 名不完整。
#   e.g. `h-table-row-${size}` / `h-${x}` / `min-h-${y}` / `w-col-${i}` / `gap-${g}` / `py-${p}`
# 排除:插值在任意值的中括號裡(`h-[var(--x-${y})]`)或 `var(` 裡 —— 逐個 class 看,同一行別的 class 不跟著放過(BL-836)。
SIZE_PREFIX='(h|w|min-h|max-h|min-w|max-w|size|gap|space-[xy]|p[xytblr]?|m[xytblr]?)'
# 顏色 / 框 / 圓角 / 陰影(2026-12-22,考題 q14:`bg-${tone}-subtle` 一樣掃不到、沒有顏色):這幾個前綴也常是一般字串(id、檔名)的開頭,
# 所以樣板字串要落在 className={…} 或 cn( / cva( / clsx( / twMerge( 的括號裡才算(governance_class_value_view;同一行另有 className 不算)。
PAINT_PREFIX='(bg|text|border|ring|outline|fill|stroke|rounded|shadow)'
DYNAMIC_CLASS='`[^`]*\b('"$SIZE_PREFIX|$PAINT_PREFIX"')-[a-z0-9-]*\$\{'

# 只留 class 值所在的括號內文,其餘換成空白(換行保留 → 行號不變)。
governance_class_value_view() {
  perl -0777 -ne '
    my $str = qr/"(?:[^"\\]|\\.)*"|\x27(?:[^\x27\\\n]|\\.)*\x27|`(?:[^`\\]|\\.)*`/s;
    my $group; $group = qr/[\{(\[](?:[^\{\}()\[\]"\x27`]++|$str|(??{ $group }))*+[\})\]]/s;
    my $text = $_; (my $out = $text) =~ s/[^\n]/ /g;
    while ($text =~ /(?:\bclass(?:Name)?\s*=\s*(?=\{)|\b(?:cn|cva|clsx|twMerge)\s*(?=\())($group)/g) {
      substr($out, $-[1], $+[1] - $-[1]) = $1;
    }
    print $out;
  '
}
# 判過遮罩與識別字之後的文字 → 每一行有沒有「class 名裡有插值」(BL-836:原本整行只要有 `var(` 或 `[…${` 就放過,
# `h-${x} px-[var(--layout-space-loose)]` 的 h-${x} 因此漏掉)。一個命中只在下列情形不算:
#   在還沒關的 `var(` 裡;在還沒關的 `[` 裡,而且是任意值(中括號與命中之間沒有反引號),或是 class 值以外的陣列;
#   是索引的 key(cache[`w-${id}`]),在不在 class 值裡都一樣:查到的才是 class。
governance_dynamic_class_lines() {
  { printf '%s\0' "$1"; printf '%s' "$1" | governance_class_value_view; } | perl -e '
    use strict; use warnings;
    my ($size, $paint) = map { qr/$_/ } @ARGV;
    my ($text, $class) = map { [split /\n/, $_, -1] } split /\0/, do { local $/; <STDIN> }, 2;
    for my $n (0 .. $#$text) {
      my ($line, $values) = ($text->[$n], $class->[$n] // "");
      while ($line =~ /\b(?:$size|$paint)-[a-z0-9-]*\$\{/g) {
        my ($at, $is_size) = ($-[0], defined $1);
        my ($before, $in_class) = (substr($line, 0, $at), substr($values, $at, 1) =~ /\S/);
        next if $before !~ /`/ || (!$is_size && (!$in_class || $before =~ /[A-Za-z0-9_-]\z/));
        (my $calls = $before) =~ s/`[^`]*`//g;
        1 while $calls =~ s/\([^()]*\)//;
        next if $calls =~ /\bvar\(/;
        next if $before =~ /[A-Za-z0-9_)\]]\[\s*`[^`]*\z/; # 查對照表的 key:gaps[`gap-${g}`]
        1 while $before =~ s/\[[^\[\]]*\]//;
        next if $before =~ /\[([^\[]*)\z/ && ($1 !~ /`/ || !$in_class);
        print $n + 1, "\n"; last;
      }
    }
  ' -- "$SIZE_PREFIX" "$PAINT_PREFIX"
}
governance_hook_grep_capture hits_candidates 'dynamic Tailwind matcher failed' "$content" -nE "$DYNAMIC_CLASS"
# BL-317:兩種不是 class 的命中不算 —— 註解裡的說明文字(data-table.tsx 寫病史那行),與 CSS 自訂屬性名 `--item-gap-…-${x}`
# (token 名,不是 utility)。2026-12-22 再加一種:JSX 屬性 key、id、name、htmlFor、href、data-*、aria-*、…Id、…Key 與物件的同名欄位,
# 值是識別字不是 class(產品寫 `{ id: `p-${i}` }`、`key={`w-${i}`}` 被誤擋)。變數宣告(`const sizeKey = `h-table-row-${size}``)與三元式的另一邊
# (`open ? id : `gap-${g}``)看不出是識別字,照擋。有候選才做:遮掉註解、把 `--名稱${` 換掉之後還命中的行號,才留原文那一行。
if [ -n "$hits_candidates" ]; then
  # class 緊黏著插值(`bg-canvas${open ? ' h-full' : ''}`)照擋:Tailwind 只讀得到插值裡的 h-full,讀不到黏著的 bg-canvas(2026-12-22 用 @tailwindcss/oxide 實測);要先空一格。
  masked=$(printf '%s' "$content" | governance_mask_comments | sed -E -e 's/--[A-Za-z0-9_-]+\$\{/--var{/g' \
    -e 's/(^|[^A-Za-z0-9_-])(key|id|[A-Za-z0-9_]+(Id|Key))=\{[[:space:]]*`[^`]*`/\1\2/g' \
    -e 's/(^[[:space:]]*|[{,][[:space:]]*)(key|id|[A-Za-z0-9_]+(Id|Key))[[:space:]]*:[[:space:]]*`[^`]*`/\1\2/g' \
    -e 's/(^|[^A-Za-z0-9_-])(name|htmlFor|href|(data|aria)-[a-z-]+)=\{[[:space:]]*`[^`]*`/\1\2/g') \
    || governance_hook_integrity_fail 'dynamic Tailwind comment mask failed'
  kept_lines=$(governance_dynamic_class_lines "$masked" | tr '\n' ' ') || governance_hook_integrity_fail 'dynamic Tailwind masked matcher failed'
  hits_candidates=$(printf '%s\n' "$hits_candidates" | awk -F: -v kept=" $kept_lines" 'index(kept, " " $1 " ")') \
    || governance_hook_integrity_fail 'dynamic Tailwind line filter failed'
fi
# 2026-11-27 r72:豁免要「冒號 + 理由」才算(以前只要字串出現 @dynamic-tailwind-allow 就放行,空理由也過)。
governance_hook_grep_capture hits 'dynamic Tailwind escape filter failed' \
  "$hits_candidates" -vE '@dynamic-tailwind-allow:[[:space:]]*[^[:space:]*]'

if [ -n "$hits" ]; then
  echo "🚨 BLOCKER: 動態 Tailwind class(class 名含 \${...} 插值)— Tailwind 靜態掃描看不到 → 靜默不生成規則" >&2
  echo "  file: $fp" >&2
  echo "$hits" | sed 's/^/    /' >&2
  echo "" >&2
  echo "  病根:2026-07-09 DataTable row-height regression(h-table-row-\${size} → utility 消失 → row 塌 + 選取走位)" >&2
  echo "  正解:class 本身完整、只是緊黏著插值(\`bg-canvas\${…}\`)→ 前面空一格就好;class 名裡有插值 → 改 literal map,寫完整字面 —" >&2
  echo "    const cls = { sm: 'h-table-row-sm', md: 'h-table-row-md', lg: 'h-table-row-lg' }[size]" >&2
  echo "  逃生:確實非 class(CSS var 值等)→ 行尾加 // @dynamic-tailwind-allow: <理由>(理由必填;有合理理由可自行豁免,DS 會定期看豁免清單)" >&2
  exit 2
fi
exit 0
