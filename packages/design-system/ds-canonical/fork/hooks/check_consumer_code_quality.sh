#!/usr/bin/env bash
# Provider-neutral, standalone consumer source gate. This is intentionally independent of the
# DS-author post_edit_dispatcher/lib tree so it can ship in the immutable fork corpus and replay in
# hooks-off CI. Native Claude/Codex events are only accelerators; exit 2 is also asserted directly.
#
# Two checks share one exit 2 report (2026-11-16, folded in instead of a 61st hook — hard cap 60):
#   1. consumer code quality — unchanged scope: apps/*/src/**/*.[cm]?[jt]sx?
#   2. DS removed / renamed names (lib/_ds_removed_names.sh) — code = (apps/<app>/)src/**/*.[cm]?[jt]sx? or .css,
#      doc = docs/**/*.md or governance/overlay.md; node_modules / dist excluded; names only from the corpus.
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/ui-development.md#Tailwind 5 條核心 「**禁 shadcn compat alias**(`bg-popover` / `text-muted-foreground` / `bg-accent` 等)」
# @implements node_modules/@qijenchen/design-system/src/components/AppShell/app-shell.spec.md#帳號入口(Account entry) 「**Rule:帳號入口只能出現一次**(視覺 SSOT,同 WorkspaceBrand)」
# @implements packages/design-system/ds-canonical/skills/code-quality-audit/SKILL.md#6 個 check 「`any` 使用 | P0 | grep `: any` / `as any`」
# @implements node_modules/@qijenchen/design-system/src/components/Columns/columns.spec.md#禁止事項 「**兩個 `w-1/2` / `basis-1/2` 或沒有窄寬退路的 `grid-cols-2` 排兩塊** —— 寫死各占一半,窄了每塊被擠到 240 以下」
# @implements node_modules/@qijenchen/design-system/src/components/Columns/columns.spec.md#機械強制 「沒有前綴的 `grid-cols-2`(含 `grid-cols-[1fr_1fr]`、`grid-cols-[repeat(2,…)]`)而同一個 className 沒有任何帶前綴的 `grid-cols-*` 退路,或同一層兩個以上沒有前綴的 `w-1/2` / `basis-1/2`(自己定位的元素不算:帶 `absolute` / `fixed`,或帶 `left-*` 這類位移而不是 `relative` —— 例如示意圖裡兩個錯開交疊的小視窗;`Skeleton` 的佔位寬不算)→ 擋」

set -uo pipefail
QUALITY_HOOK_DIR=$(dirname "$0") || exit 70
source "$QUALITY_HOOK_DIR/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$QUALITY_HOOK_DIR/lib/_provider_paths.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: consumer quality project resolver unavailable\n' >&2
  exit 70
}
source "$QUALITY_HOOK_DIR/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}
source "$QUALITY_HOOK_DIR/lib/_ds_removed_names.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: removed-names helper unavailable\n' >&2
  exit 70
}
source "$QUALITY_HOOK_DIR/lib/_comment_mask.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: consumer quality comment mask unavailable\n' >&2
  exit 70
}

governance_hook_load_input event-path
governance_hook_require_commands grep head perl python3 tr wc
EVENT=$HOOK_KEY
FILE_PATH=$HOOK_FILE

[ "$EVENT" != "PostToolUse" ] && exit 0
# 重播預篩宣告(BL-152,scripts/lib/replay-path-scope.mjs):下面兩種範圍的副檔名聯集 ——
# code = .[cm]?[jt]sx? 與 .css、doc = .md
# @replay-path-suffixes: .js .jsx .ts .tsx .cjs .cjsx .cts .ctsx .mjs .mjsx .mts .mtsx .css .md
case "$FILE_PATH" in *.js|*.jsx|*.ts|*.tsx|*.cjs|*.cjsx|*.cts|*.ctsx|*.mjs|*.mjsx|*.mts|*.mtsx|*.css|*.md) ;; *) exit 0 ;; esac
# Keep grep's line semantics for unusual paths. Ordinary paths need no subprocess.
quality_path_matches() {
  local path="$1" pattern="$2"
  if [[ "$path" == *$'\n'* ]] || shopt -q nocasematch; then
    grep -Eq "$pattern" <<<"$path"
  else
    [[ "$path" =~ $pattern ]]
  fi
}
QUALITY=0
quality_path_matches "$FILE_PATH" '(^|/)apps/[^/]+/src/.*\.[cm]?[jt]sx?$' && QUALITY=1
# 產品登記過的共用層(BL-153)的 src 同 app 的 src
quality_path_matches "$FILE_PATH" '(^|/)packages/[^/]+/src/.*\.[cm]?[jt]sx?$' && governance_in_shared_workspace "$FILE_PATH" && QUALITY=1
KIND=""
case "$FILE_PATH" in
  */node_modules/*|*/dist/*) ;;
  *)
    if quality_path_matches "$FILE_PATH" '(^|/)(apps/[^/]+/)?src/.*\.([cm]?[jt]sx?|css)$'; then KIND=code
    elif quality_path_matches "$FILE_PATH" '(^|/)docs/.*\.md$|(^|/)governance/overlay\.md$'; then KIND=doc
    fi ;;
esac
[ "$QUALITY" = 0 ] && [ -z "$KIND" ] && exit 0
FILE_PATH=$(governance_hook_project_file_path "$FILE_PATH" 2>/dev/null) \
  || governance_hook_integrity_fail 'consumer quality target escapes the project or crosses a symlink'
if [ -L "$FILE_PATH" ] || [ ! -f "$FILE_PATH" ] || [ ! -r "$FILE_PATH" ]; then
  governance_hook_integrity_fail 'consumer quality target is unavailable or unsafe'
fi
VIOLATIONS=""

# ── 1. consumer code quality(原範圍 apps/*/src 的 js/ts/jsx/tsx;含登記過的共用層)──
if [ "$QUALITY" = 1 ]; then
# 字串先跳過再剝註解(2026-12-22):`accept="image/*"` 的 /* 以前被當成註解開頭,後面整段程式沒判到。
# Remove comments before structural signatures. Escape markers are checked against the original.
BODY=$(perl -0777 -pe 's{((?<![A-Za-z0-9_])\x27(?:[^\x27\\\n]|\\.)*\x27|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\{/\*.*?\*/\}|/\*.*?\*/|^[ \t]*//[^\n]*$}{defined $1 ? $1 : ""}gsme' "$FILE_PATH" 2>/dev/null) \
  || governance_hook_integrity_fail 'consumer quality target could not be parsed'
add_violation() { VIOLATIONS="${VIOLATIONS}\n- $1"; }
has_rationale() {
  local marker="$1"
  # 只認註解記號後面緊接的標記(BL-289);標記名一律帶 @,跟擋下時教的寫法一樣
  grep -Eq "@${marker#@}:[[:space:]]*.{8,}" <<<"$MARKED"
}

# The deny-list stays in the runner-authenticated corpus. The fork builder mechanically rewrites
# this canonical source path to references/utility-registry.json; neither role may rediscover a
# mutable consumer installation or a hook-relative fallback after the trust boundary is crossed.
CORPUS_ROOT=$(governance_corpus_root 2>/dev/null) \
  || governance_hook_integrity_fail 'consumer quality corpus root could not be resolved'
PROJECT_ROOT=$(governance_project_root 2>/dev/null) \
  || governance_hook_integrity_fail 'consumer quality project root could not be resolved'
# BL-733: only the edited file. Full lint already shares the consumer source walk
# during verify:consumer. The review-only findings stay in that batch report.
# BL-842: the same run also reports mistakes the text settles alone (a status dot with no words, a GPL notice, Option A/B/C).
UI_WORDS=''
case "$FILE_PATH" in
  *.stories.[jt]sx) UI_WORDS=. ;;
  *.[jt]sx) UI_WORDS='@qijenchen/design-system|\\|rounded-full|A?GPL-|General Public License' ;;
  *.[jt]s|*.[cm][jt]s) UI_WORDS='A?GPL-|General Public License' ;;
esac
case "$UI_WORDS" in
  ?*)
    # Only the product CI runner identifies itself as ci-replay. A shell
    # may pass a stale replay flag through to a native write event.
    if [ "${GOVERNANCE_PROVIDER:-}:${GOVERNANCE_STATIC_REPLAY:-0}" != ci-replay:1 ] && grep -qE "$UI_WORDS" "$FILE_PATH"; then
      UI_ANALYZER="$(cd "$QUALITY_HOOK_DIR" && pwd -P)/lib/tsx-governance-analysis.mjs"
      UI_REPORT=$(cd "$PROJECT_ROOT" && (GOVERNANCE_CORPUS_ROOT="$CORPUS_ROOT" node -- "$UI_ANALYZER" consumer-ui "$FILE_PATH") < "$FILE_PATH") \
        || governance_hook_integrity_fail 'consumer UI analysis failed'
      [ -z "$UI_REPORT" ] || add_violation "$UI_REPORT"
    fi ;;
esac
REGISTRY="$CORPUS_ROOT/references/utility-registry.json"
if [ -L "$REGISTRY" ] || [ ! -f "$REGISTRY" ] || [ ! -r "$REGISTRY" ]; then
  governance_hook_integrity_fail "consumer quality canonical utility registry is unavailable or unsafe:${REGISTRY}"
fi
CANONICAL_REGISTRY_OWNER='packages/design-system'"/src/tokens/utility-registry.json"
SHADCN_ALIASES=$(jq -er --arg owner "$CANONICAL_REGISTRY_OWNER" '
  select(
    type == "object"
    and .schemaVersion == 1
    and ._meta.owner == $owner
    and (._meta.provider_view_policy | type == "string" and length > 0)
  )
  | .shadcn_alias.block.color_alias
  | arrays
  | if length > 0 and (unique | length) == length
    then .[]
    else error("empty or duplicate alias registry")
    end
' "$REGISTRY" 2>/dev/null) || {
  governance_hook_integrity_fail 'consumer quality canonical alias registry is invalid'
}
# 逐行豁免(2026-11-27 r72;以前這條沒有任何出口):用到別名的每一行,同一行或上一行寫
# `@shadcn-alias-ok: <理由>`(冒號後至少 8 個字,與本檔 has_rationale 同一個門檻)。判定照舊用去註解後的 BODY;
# 豁免要「每一個用到該別名的程式行」都有標記才算,一行沒有就照擋(只出現在行尾註解、沒有程式行 = 不算豁免,照舊擋)。
MARKED=$(governance_marker_view "$(cat "$FILE_PATH")" any-allow code-quality-allow overlay-handcraft-allow menu-item-handcraft-allow) \
  || governance_hook_integrity_fail 'consumer quality exemption marker scan failed'
CODE_MASKED=$(governance_mask_comments < "$FILE_PATH") \
  || governance_hook_integrity_fail 'consumer quality alias comment mask failed'
# BL-626:整份名單逐行驗證。grep -F 將換行分隔的字串逐項搜尋,只省去全文沒有任何別名時的逐項掃描。
# 命中後仍照 registry 順序檢查邊界與逐行豁免。只有 grep 回 1 代表沒找到。
if grep -Evq '^[a-z][a-z0-9-]*$' <<< "$SHADCN_ALIASES"; then
  governance_hook_integrity_fail 'consumer quality canonical alias registry is unsafe'
elif [ "$?" -ne 1 ]; then
  governance_hook_integrity_fail 'consumer quality canonical alias validation failed'
fi
if grep -Fq -- "$SHADCN_ALIASES" <<< "$BODY"; then
  while IFS= read -r ALIAS; do
    if grep -Eq "(^|[^A-Za-z0-9_-])${ALIAS}([^A-Za-z0-9_-]|$)" <<<"$BODY"; then
      ALIAS_EXEMPT=$(ALIAS_NAME="$ALIAS" perl -e '
        open(my $fh, "<&=", 5) or exit 3;
        my @orig = <$fh>; close $fh;
        my @masked = split /\n/, do { local $/; my $m = <STDIN>; defined $m ? $m : "" }, -1;
        my $alias = quotemeta $ENV{ALIAS_NAME};
        my $ok = qr/\@shadcn-alias-ok:\s*(?!\*\/)\S.{7,}/;
        my ($seen, $all) = (0, 1);
        for my $i (0 .. $#orig) {
          my $code = defined $masked[$i] ? $masked[$i] : "";
          next unless $code =~ /(^|[^A-Za-z0-9_-])$alias([^A-Za-z0-9_-]|$)/;
          $seen = 1;
          $all = 0 unless $orig[$i] =~ $ok || ($i > 0 && $orig[$i - 1] =~ $ok);
        }
        print(($seen && $all) ? "exempt" : "");
      ' <<< "$CODE_MASKED" 5<<< "$MARKED" 2>/dev/null) || governance_hook_integrity_fail 'consumer quality alias exemption parser failed'
      [ "$ALIAS_EXEMPT" = exempt ] \
        || add_violation "shadcn compatibility alias ${ALIAS}; consume the direct design-system semantic token(真有理由:那一行或上一行寫 // @shadcn-alias-ok: <至少 8 個字的理由>)"
    elif [ "$?" -ne 1 ]; then
      governance_hook_integrity_fail 'consumer quality alias matcher failed'
    fi
  done <<< "$SHADCN_ALIASES"
elif [ "$?" -ne 1 ]; then
  governance_hook_integrity_fail 'consumer quality alias prefilter failed'
fi

# TypeScript escape hatch requires a concrete rationale on the same or immediately preceding line.
# 2026-11-27(上游判定 E16 + E14 (1)):`any` 對遮罩後的行判(行尾 //、{/* … */} 裡的字不算),any-allow 豁免仍對原文判。
# 2026-12-22:同一行的單、雙引號字串先清空,`: any` 後面接著另一個字的是說明文字(「Allowed: any file」),都不是型別。
# 遮罩後沒有 any 這三個字母就一定沒有命中,不開 perl(BL-626;下面 STRUCTURE / OVERLAY / RAW_ROW 同法:先比對該條一定要有的字)。
ANY_HITS=''
[[ "$CODE_MASKED" != *any* ]] || ANY_HITS=$(ORIG_PATH="$FILE_PATH" perl -e '
  open(my $fh, "<", $ENV{ORIG_PATH}) or exit 3;
  my @orig = <$fh>; close $fh;
  open(my $mark_fh, "<&=5") or exit 3;
  my @marks = <$mark_fh>;
  my @masked = split /\n/, do { local $/; my $m = <STDIN>; defined $m ? $m : "" }, -1;
  my ($prev, $hit_count) = (0, 0);
  for my $i (0 .. $#orig) {
    my $line = $orig[$i];
    my $code = defined $masked[$i] ? $masked[$i] : "";
    $code =~ s/(?<![A-Za-z0-9])\x27(?:[^\x27\\]|\\.)*\x27|"(?:[^"\\]|\\.)*"/""/g;
    my $allow = ($marks[$i] // "") =~ /\@any-allow:\s*.{8,}/; next if $line =~ /^\s*(\/\/|\*|\/\*)/;
    if (!$prev && !$allow && ($code =~ /(:\s*any\b(?!\s+[A-Za-z])|\bas\s+any\b|<any>|\bany\[\]|Record<[^,]+,\s*any>)/)) {
      print(($i + 1) . ":$line");
      $hit_count++;
      last if $hit_count >= 5;
    }
    $prev = $allow;
  }
' <<< "$CODE_MASKED" 5<<< "$MARKED" 2>/dev/null) || governance_hook_integrity_fail 'consumer quality any parser failed'
[ -n "$ANY_HITS" ] && add_violation "TypeScript any without // any-allow: <specific rationale>: ${ANY_HITS//$'\n'/ | }"

if quality_path_matches "$FILE_PATH" '\.tsx$'; then
  LINES=$(wc -l < "$FILE_PATH" | tr -d ' ') \
    || governance_hook_integrity_fail 'consumer quality line counter failed'
  if [ "${LINES:-0}" -gt 800 ]; then
    FILE_HEAD=$(sed -n '1,20p' <<<"$MARKED")
    if ! grep -Eq '@code-quality-allow:[[:space:]]*file-size[[:space:]]+.{8,}' <<<"$FILE_HEAD"; then
      add_violation "tsx file has ${LINES} lines (>800) without a reasoned file-size exception(真有理由:檔案前 20 行寫 // code-quality-allow: file-size <至少 8 個字的理由>)"
    fi
  fi
fi

# 頁面內不可關閉的有框區塊,標頭由消費者自組(header-canonical.spec.md「何時不用」;user 2026-11-26 E6),可能也寫成
# px-loose + border-divider。先用 lib/tsx-governance-analysis.mjs page-block-header-mask(與 story 閘 R9 同一份判法)把
# 「正向認得出、不在浮層裡」的區塊標頭遮掉再跑簽名;解析不了 → 用原文 = 照擋。
# A caller can explicitly enable nocasematch. Keep literal checks case-sensitive.
quality_body_contains() {
  if shopt -q nocasematch; then
    grep -Fq -- "$1" <<< "$BODY"
  else
    [[ "$BODY" == *"$1"* ]]
  fi
}
OVERLAY_BODY="$BODY"
if quality_body_contains 'border-divider' && quality_body_contains 'px-[var(--layout-space-loose)]'; then
  OVERLAY_ANALYZER="$(cd "$QUALITY_HOOK_DIR" 2>/dev/null && pwd -P)/lib/tsx-governance-analysis.mjs"
  for OVERLAY_ROOT in "$(governance_project_root 2>/dev/null)" "$(git -C "$QUALITY_HOOK_DIR" rev-parse --show-toplevel 2>/dev/null)"; do
    [ -n "$OVERLAY_ROOT" ] && [ -f "$OVERLAY_ANALYZER" ] || continue
    if OVERLAY_MASKED=$(cd "$OVERLAY_ROOT" && node -- "$OVERLAY_ANALYZER" page-block-header-mask 2>/dev/null <<< "$BODY"); then
      OVERLAY_BODY="$OVERLAY_MASKED"
      break
    fi
  done
fi
OVERLAY=''
! quality_body_contains 'border-divider' || OVERLAY=$(printf '%s' "$OVERLAY_BODY" | perl -0777 -ne 'print "hit" if /<div\b[^>]*className="(?=[^"]*px-\[var\(--layout-space-loose\)\])(?=[^"]*border-(?:b|t))(?=[^"]*border-divider)[^"]*"/s') \
  || governance_hook_integrity_fail 'consumer quality overlay parser failed'
if [ -n "$OVERLAY" ] && ! has_rationale 'overlay-handcraft-allow'; then
  add_violation 'hand-crafted overlay chrome; consume Popover/Dialog/Sheet/Surface header/body/footer primitives(頁面內不可關閉的有框區塊標頭不在此限:直接寫在 rounded-md + border 區塊最上方、不在浮層裡,由你用 typography + token + item anatomy 自組,見 header-canonical.spec.md「何時不用」;真有理由:檔內寫 // @overlay-handcraft-allow: <至少 8 個字的理由>)'
fi

# 滑過底色認任何 `-hover` 配對 token(2026-09-25;color.spec.md「Hover 換色配對總則」:有自己靜止底色的列換成那個底自己的 -hover,
# 只認 `hover:bg-neutral-hover` 會漏掉用 --secondary-hover / --surface-strong-hover 等配對 token 的手刻列)
RAW_ROW=''
! quality_body_contains 'px-[var(--layout-space-loose)]' || RAW_ROW=$(printf '%s' "$BODY" | perl -0777 -ne 'print "hit" if /<div\b[^>]*className="(?=[^"]*\bflex\b)(?=[^"]*\bgap-[12]\b)(?=[^"]*px-\[var\(--layout-space-loose\)\])(?=[^"]*hover:!?bg-(?:\[var\(--)?[a-z0-9-]+-hover\b)(?=[^"]*rounded)[^"]*"/s') \
  || governance_hook_integrity_fail 'consumer quality row parser failed'
if [ -n "$RAW_ROW" ] && ! has_rationale 'menu-item-handcraft-allow'; then
  add_violation 'hand-crafted MenuItem-like row; consume the DS row/menu primitive(真有理由:檔內寫 // @menu-item-handcraft-allow: <至少 8 個字的理由>)'
fi

# All three literals exclude spaces and newlines. Replacing LF by spaces cannot change a match.
if quality_body_contains 'h-[var(--chrome-header-height)]' && quality_body_contains 'border-b' && quality_body_contains 'border-divider' \
  && ! has_rationale '@chrome-header-handcraft-allow'; then
  add_violation 'hand-crafted chrome header; consume ChromeHeader(真有理由:檔內寫 // @chrome-header-handcraft-allow: <至少 8 個字的理由>)'
fi

if quality_body_contains 'primary-header' && grep -Eq 'layout="primary-header"|layout=\{('\''|")primary-header('\''|")\}' <<<"$BODY"; then
  PRIMARY=""
  if ! grep -qE 'globalHeader[[:space:]]*=' <<<"$BODY"; then
    PRIMARY="${PRIMARY}\n- AppShell primary-header layout requires globalHeader"
  fi
  # Menu 浮層時補品牌的豁免(app-shell.spec.md 浮層精修;觸發條件 = 這一份畫在浮層裡 useSidebarSurface(),
  # 2026-10-14 前是 768 斷點的 isMobile;2026-10-14 版的 useAppShell().display.menu 兩份同時成立、細列也長出標頭,2026-10-15 起不豁免)
  if grep -Eq '<SidebarHeader([^A-Za-z]|$)' <<<"$BODY" && ! grep -qE "useSidebarSurface" <<<"$BODY"; then
    PRIMARY="${PRIMARY}\n- primary-header layout must not duplicate an unguarded SidebarHeader"
  fi
  if grep -Eq '<SidebarFooter([^A-Za-z]|$)' <<<"$BODY"; then
    PRIMARY="${PRIMARY}\n- primary-header account entry belongs in the global header (or the Menu overlay header), not SidebarFooter"
  fi
  if [ -n "$PRIMARY" ] && ! has_rationale '@app-shell-primary-header-allow'; then
    VIOLATIONS="${VIOLATIONS}${PRIMARY}\n- (真有理由:檔內寫 // @app-shell-primary-header-allow: <至少 8 個字的理由>)"
  fi
fi

# 帳號入口 duplicate(2026-07-30 WM F9 layer 3;app-shell.spec.md「帳號入口(Account entry)放置 SSOT」:帳號入口只能出現一次)。
# 上段攔「宣告 primary-header + SidebarFooter」;本段補 mode 字面不在檔內的 dual-entry 缺口(WM 錨例 =
# apps/work/src/App.tsx pre-fix 1a26bd1^:SidebarHeader 右上 avatar 帳號選單與 SidebarFooter user 區並存):
#   header 帳號簽名 = SidebarHeader block 內 <AccountMenu> OR(<DropdownMenuTrigger> + <Avatar>/<ItemAvatar>
#   + account/logout 語彙);footer user 簽名 = SidebarFooter block 內 <Avatar>/<ItemAvatar>/<AccountMenu>。
# 零誤判 bound(M23 R9 零誤判簽名 precedent;DS apps/template/src + WM 全 corpus 實測 0 hit、錨例 fire):
#   - workspace switcher in header(trigger+avatar、無 account/logout 語彙)不中 — 語彙 conjunction;
#   - Menu 浮層鏡像(header AccountMenu、footer 無 user 區,app-shell.spec.md 浮層精修子句)不中;
#   - 多 mode demo 檔(primary-header + primary-sidebar 字面並存)skip → 跨 story 誤攔防護,歸 product-ui-audit;
#   - BODY 已 strip 註解(WM 修復檔 SidebarHeader 註解即含「帳號入口」字樣);local 同名元件不中和 —
#     duplicate 語義違規與 primitive 來源無關。
# 帳號及雙欄共用一次 Python，仍逐檔驗證執行結果。兩者的註解處理不同，不能共用遮罩。
# Bash 變數不含 NUL，以它分隔兩份原輸入。保留原本 here-string 給第二份的結尾換行。
STRUCTURE='OK:'
[[ "$BODY" != *SidebarFooter* && "$CODE_MASKED" != *-1/2* && "$CODE_MASKED" != *grid-cols-* ]] \
  || STRUCTURE=$(printf '%s\0%s\n' "$BODY" "$CODE_MASKED" | python3 -S -c '
import bisect, os, re, sys
content, masked = sys.stdin.read().split("\0")
account = re.compile(r"[Aa]ccount|[Ll]og\s?-?[Oo]ut|LogOut|[Ss]ign\s?-?[Oo]ut|SignOut|登出|個人資料|帳號")
headers = re.findall(r"<SidebarHeader\b[^>]*>.*?</SidebarHeader>", content, re.DOTALL)
footers = re.findall(r"<SidebarFooter\b[^>]*>.*?</SidebarFooter>", content, re.DOTALL)
header_account = any(
    re.search(r"<AccountMenu\b", b)
    or (re.search(r"<DropdownMenuTrigger\b", b)
        and re.search(r"<(Avatar|ItemAvatar)\b", b)
        and account.search(b))
    for b in headers)
footer_user = any(re.search(r"<(Avatar|ItemAvatar|AccountMenu)\b", b) for b in footers)
multi_mode = ("primary-header" in content) and ("primary-sidebar" in content)
print("DUP:" if header_account and footer_user and not multi_mode else "OK:", end="")

# 寫死各占一半的左右兩塊(2026-12-19 BL-724;columns.spec.md「禁止事項」「機械強制」):兩塊並排用 <Columns>,看那一區自己的寬,
# 放不下(每塊 < 240)就上下排。擋兩種寫法(遮掉註解後判,豁免標記對原文判):
#   (A) 沒有前綴的 grid-cols-2(含 grid-cols-[1fr_1fr]、grid-cols-[repeat(2,…)]、grid-cols-[minmax(0,1fr)_minmax(0,1fr)]),
#       而同一個 className 沒有任何帶前綴的 grid-cols-*(`md:grid-cols-1`、`@lg:grid-cols-2`…)退路。「同一個 className」=
#       JSX 開標籤的整段屬性;不在標籤裡(cn / cva / 常數)= 包住那個字串的那一對括號裡,沒有括號 = 那個字串本身。
#   (B) 同一個父元素底下兩個以上的子元素 className 帶沒有前綴的 w-1/2 或 basis-1/2(<Skeleton> 的佔位寬不算)。
#       自己定位的元素(absolute / fixed,或帶 left-* / right-* / top-* / bottom-* / inset-* 這類位移而不是 relative / sticky)不算:
#       它不佔並排的位置,換成 <Columns> 會把畫面拆開(2026-12-22,BL-837;錨例 = 產品縮放設定的示意圖,兩個小視窗錯開交疊)。
#       父子靠開 / 關標籤配對(不跨 .map 回呼推算執行期的筆數:回呼裡只寫一個 w-1/2 元素不判 —— 認不出會有幾筆)。
# 豁免:那一行或上一行(B 另認父元素那一行與它上一行)寫 `@columns-allow: <至少 8 個字的理由>`。
# 零誤判界線:DS apps/template/src 實測 0 筆(2026-12-19);錨例 = 下游通知規則卡片(BL-724 evidence[0])兩個 w-1/2 → 擋。
with os.fdopen(5, encoding="utf-8", errors="replace") as fh:
    original = fh.read()
half = re.compile(r"(?<![\w:/\[\]!-])!?(?:w|basis)-1/2(?![\w/-])")
two = re.compile(r"(?<![\w:/\[\]!-])!?grid-cols-(?:2|\[(?:1fr_1fr|repeat\(2,[^\]\s\"\x27`]*\)|minmax\(0,1fr\)_minmax\(0,1fr\))\])(?![\w\[-])")
placed = re.compile(r"(?<![\w:/\[\]!-])!?(?:absolute|fixed)(?![\w:=-])")
offset = re.compile(r"(?<![\w:/\[\]!-])!?-?(?:left|right|top|bottom|start|end|inset(?:-[xy])?)-[\d\[(p]")
in_flow = re.compile(r"(?<![\w:/\[\]!-])!?(?:relative|sticky)(?![\w:=-])")
def positioned(attrs):
    return bool(placed.search(attrs) or (offset.search(attrs) and not in_flow.search(attrs)))
# 先用命中規則本身確認有候選，才建立 JSX 父子關係、回查同區塊與逐行豁免。
if not half.search(masked) and not two.search(masked):
    sys.exit(0)
orig = original.split("\n")
allow = re.compile(r"@columns-allow:\s*(?!\*/)\S.{7,}")
starts = [0] + [m.end() for m in re.finditer(r"\n", masked)]
line_of = lambda pos: bisect.bisect_right(starts, pos) - 1
def allowed(lines):
    return any(0 <= j < len(orig) and allow.search(orig[j]) for i in lines for j in (i, i - 1))
prefixed = re.compile(r"[\w\]\)]:!?grid-cols-")
n = len(masked)
def skip_string(i):
    q = masked[i]; i += 1
    while i < n and masked[i] != q:
        i += 2 if masked[i] == "\\" else 1
    return i + 1
def tag_end(i):
    depth = 0
    while i < n:
        c = masked[i]
        if c in "\"\x27`": i = skip_string(i); continue
        if c == "{": depth += 1
        elif c == "}": depth -= 1
        elif c == ">" and depth <= 0: return i
        i += 1
    return n
tags, stack, members = [], [], {}
tag_re = re.compile(r"<(?:(/)|(?<![A-Za-z0-9_$)\]]))(?:([A-Za-z][\w.]*)(?=[\s>/])|(?=>))")
pos = 0
while True:
    m = tag_re.search(masked, pos)
    if not m: break
    closing, name = m.group(1) == "/", m.group(2) or ""
    end = tag_end(m.end())
    attrs = masked[m.end():end]
    if closing:
        if any(t["name"] == name for t in stack):
            while stack.pop()["name"] != name: pass
        pos = end + 1; continue
    node = {"name": name, "line": line_of(m.start()), "start": m.end(), "end": end, "parent": stack[-1] if stack else None}
    tags.append(node)
    if half.search(attrs) and name.split(".")[-1] != "Skeleton" and not positioned(attrs):
        key = id(node["parent"]) if node["parent"] else 0
        members.setdefault(key, (node["parent"], []))[1].append(node)
    if not attrs.rstrip().endswith("/"): stack.append(node)
    pos = end + 1
hits = []
for parent, kids in members.values():
    if len(kids) < 2: continue
    lines = [k["line"] for k in kids] + ([parent["line"]] if parent else [])
    if not allowed(lines): hits.append("L%d 同一層 %d 個 w-1/2 / basis-1/2" % (kids[1]["line"] + 1, len(kids)))
def enclosing(pos):
    for t in tags:
        if t["start"] <= pos < t["end"]: return masked[t["start"]:t["end"]]
    depth, i = 0, pos
    while i > 0:
        i -= 1
        c = masked[i]
        if c == ")": depth += 1
        elif c == "(":
            if depth == 0: break
            depth -= 1
    if i > 0 or masked[0:1] == "(":
        d, k = 0, i
        while k < n:
            if masked[k] == "(": d += 1
            elif masked[k] == ")":
                d -= 1
                if d == 0: return masked[i:k + 1]
            k += 1
    lo = max(masked.rfind(q, 0, pos) for q in "\"\x27`")
    hi = min([x for x in (masked.find(q, pos) for q in "\"\x27`") if x >= 0] or [n])
    return masked[lo + 1:hi]
for m in two.finditer(masked):
    if prefixed.search(enclosing(m.start())): continue
    if allowed([line_of(m.start())]): continue
    hits.append("L%d %s 沒有窄寬退路" % (line_of(m.start()) + 1, m.group(0)))
print(" | ".join(hits[:5]))
' 5<<< "$MARKED" 2>/dev/null) \
  || governance_hook_integrity_fail 'consumer quality account/columns scanner failed'
case "$STRUCTURE" in
  DUP:*|OK:*) ACCOUNT_DUP=${STRUCTURE%%:*}; HALVES=${STRUCTURE#*:} ;;
  *) governance_hook_integrity_fail 'consumer quality account/columns scanner returned invalid output' ;;
esac
if [ "$ACCOUNT_DUP" = "DUP" ] && ! has_rationale '@account-entry-allow'; then
  add_violation 'duplicate account entry: SidebarHeader account menu + SidebarFooter user area coexist; app-shell.spec.md 帳號入口只能出現一次(primary-sidebar → SidebarFooter / primary-header → globalHeader 右);escape @account-entry-allow: <rationale>'
fi
if [ -n "$HALVES" ]; then
  add_violation "hard-coded side-by-side halves (${HALVES}): blocks fixed at w-1/2 / basis-1/2, or grid-cols-2 without a narrow fallback, get squeezed below 240px when their region narrows; use <Columns> — it stacks the two blocks when the region is narrower than 2 × 240 + --layout-space-loose(columns.spec.md「版面規則」;真有理由:那一行或上一行寫 // @columns-allow: <至少 8 個字的理由>)"
fi
fi
# ── 1 結束 ──

# ── 2. DS 已移除 / 改名的名字(lib/_ds_removed_names.sh;名單只讀 corpus)──
REMOVED_REPORT=""
if [ -n "$KIND" ]; then
  CORPUS_ROOT=$(governance_corpus_root 2>/dev/null) \
    || governance_hook_integrity_fail 'removed-names corpus root could not be resolved'
  PROJECT_ROOT=$(governance_project_root 2>/dev/null) \
    || governance_hook_integrity_fail 'removed-names project root could not be resolved'
  # 範圍以專案根為準:apps/<app>/src 或 src(DS 作者 repo 的 packages/** 是名字的主人,不是消費端);
  # DS 作者 repo(專案根有 packages/design-system/ds-changes.json)不查 docs —— 那裡寫歷史是正常的。
  REL=$(governance_project_relative_path "$FILE_PATH" 2>/dev/null) \
    || governance_hook_integrity_fail 'removed-names target path could not be made project-relative'
  REMOVED_SCOPE=1
  case "$KIND" in
    code) quality_path_matches "$REL" '^(apps/[^/]+/)?src/' \
      || { quality_path_matches "$REL" '^packages/[^/]+/src/' && governance_in_shared_workspace "$FILE_PATH"; } \
      || REMOVED_SCOPE=0 ;;
    doc) quality_path_matches "$REL" '^docs/|^governance/overlay\.md$' || REMOVED_SCOPE=0 ;;
  esac
  [ "$KIND" = doc ] && [ -f "$PROJECT_ROOT/packages/design-system/ds-changes.json" ] && REMOVED_SCOPE=0
  if [ "$REMOVED_SCOPE" = 1 ]; then
    REMOVED_REPORT=$(governance_ds_removed_names_scan "$FILE_PATH" "$KIND" "$CORPUS_ROOT")
    REMOVED_STATUS=$?
    case "$REMOVED_STATUS" in
      0|2) ;;
      *) governance_hook_integrity_fail "removed-names matcher failed (exit ${REMOVED_STATUS})" ;;
    esac
  fi
fi

if [ -n "$VIOLATIONS" ] || [ -n "$REMOVED_REPORT" ]; then
  [ -n "$VIOLATIONS" ] && printf 'GOV-CONSUMER-QUALITY-001:%b\nFile:%s\n' "$VIOLATIONS" "$FILE_PATH" >&2
  [ -n "$REMOVED_REPORT" ] && printf '%s\n' "$REMOVED_REPORT" >&2
  exit 2
fi
exit 0
