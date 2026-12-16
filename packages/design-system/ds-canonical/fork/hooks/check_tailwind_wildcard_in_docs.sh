#!/bin/bash
# check_tailwind_wildcard_in_docs.sh — P0 BLOCKER
#
# Per 2026-05-28 beta.27 release fail anchor(6+ CI iterations 燒):
# Tailwind v4 vite plugin scans .md / .spec.md / docs by default。
# 文件範例 like `shadow-[var(--elevation-*)]` 或 `var(--field-height-*)` /
# `var(--elevation-100/200/300)` 是給 dev 看的 shorthand notation(`*` /  `/` 代表
# enumeration placeholder),但 Tailwind 不知 → 當 literal class string 抓 → 產
# invalid CSS `var(--X-*)` `var(--X-A/B/C)` → Storybook FULL smoke 死。
#
# 機械強制 PreToolUse Edit/Write:阻止寫入新檔含此 anti-pattern。
# 改用 math notation:`var(--X-N) N∈{a,b,c}` Tailwind 不會誤判。
#
# Scope:.md / .spec.md / .sh / .ts / .tsx / .css / .json 寫入時 grep new_string;不會被 Tailwind 掃到的位置與 CSS 註解不判
#   (BL-318,見下方「範圍要等於會被 Tailwind 掃到的地方」段)。
# Exit 2 BLOCKER + cite this anchor。Escape:`@tailwind-wildcard-allow:` comment。
# @implements packages/design-system/ds-canonical/references/tailwind-gotchas.md#文件裡列舉 CSS 變數不用星號或斜線 「CSS 變數名不用星號或斜線列舉」 sha:601619667e1e

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}
source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: Tailwind wildcard project-path resolver unavailable\n' >&2
  exit 70
}

set -uo pipefail

governance_hook_load_input
governance_hook_require_commands grep perl python3 sed sort
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'Tailwind wildcard tool extraction failed'

case "${TOOL:-}" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'Tailwind wildcard path extraction failed'
# Self-exemption:本 hook help-text 合法含 anti-pattern literal 作為文件範例(且 .sh 不被 Tailwind
# vite plugin 掃,無 build 風險)→ 不掃自己,避免 self-trigger false-positive(2026-05-30 test-surfaced)。
case "$FILE" in */check_tailwind_wildcard_in_docs.sh) exit 0 ;; esac
# Provider runtime artifacts no longer live inside the checkout. Do not add provider-specific path
# exemptions here: a future provider receives the same Tailwind protection without hook changes.
# Only check files Tailwind v4 might scan(*.spec.md 也以 .md 結尾;也是重播預篩宣告,BL-152,scripts/lib/replay-path-scope.mjs)
# @replay-path-suffixes: .md .sh .ts .tsx .css .json
case "$FILE" in *.md|*.sh|*.ts|*.tsx|*.css|*.json) ;; *) exit 0 ;; esac

CONTENT=$(printf '%s' "$INPUT" | jq -r '.tool_input.new_string // .tool_input.content // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'Tailwind wildcard content extraction failed'
[ -z "$CONTENT" ] && exit 0
# 豁免標記一律對原文判(CSS 的標記寫在註解裡,下面遮掉註解後就看不到了)
ORIGINAL_CONTENT="$CONTENT"

# ── 範圍要等於「會被 Tailwind 掃到的地方」(BL-318 W1–W5,2026-12-11)──
# 這支防的是「Tailwind 把檔裡的 var(--X-*) 當成 class 候選、產出無效 CSS」,前提是**該檔會被某個 Tailwind 建置掃到**。
# beta.27 錨例那時 DS 根建置是自動偵測(會掃 .md);2026-07-04 起改 source(none),下面兩處已不會被掃,判了就是誤擋:
#  (1) DS 元件原始碼樹與套件根的非程式檔:專案根下 packages/design-system/src/ 的 .md / .json / .sh,與套件根那一層的 .json
#      (ds-changes.json 等)。DS 根建置 src/globals.css 是 `source(none)`、@source 只收 ts / tsx / jsx / js;產品從
#      node_modules 讀 DS,自動偵測不掃 node_modules,產品入口的 @source 也只收 js / ts / jsx / tsx
#      (packages/design-system/README.md Quick start、apps/template/src/globals.css)。這個前提由
#      tests/test_check_tailwind_wildcard_in_docs.sh 的 S 段讀這幾份入口守著:任一份改成會掃到 .md / .json,測試紅。
#      套件裡其他地方照判:ds-canonical/、product-template/ 會投影進產品 repo、在產品端被自動偵測掃到;套件根的 .md
#      (CLAUDE.md 等)會被產品 repo 連結過去。產品 repo 沒有這個路徑,行為不變。路徑算不出來(專案外)→ 照判。
#  (2) CSS 註解:自動偵測本來就略過 .css 檔,CSS 檔只有宣告會進輸出、註解不會 → .css 先把 /* … */ 換成等長空白再判
#      (宣告裡的 var(--X-*) 是真的無效 CSS,照擋)。
case "$FILE" in
  *.md|*.json|*.sh)
    REL_PATH=$(governance_project_relative_path "$FILE" 2>/dev/null) || REL_PATH=''
    case "$REL_PATH" in
      packages/design-system/src/*) exit 0 ;;
      packages/design-system/*/*) ;;
      packages/design-system/*.json) exit 0 ;;
    esac
    ;;
  *.css)
    CONTENT=$(printf '%s' "$CONTENT" | perl -0777 -pe 's#/\*.*?\*/#(my $m = $&) =~ s/[^\n]/ /g; $m#gse') \
      || governance_hook_integrity_fail 'Tailwind wildcard CSS comment mask failed'
    ;;
esac

# Escape clause(2026-11-27 r72:冒號後要有理由才算;以前只有冒號、空理由也放行。docs / md 不在
# check_escape_marker_abuse 的空理由檢查範圍內,所以在這裡自己判)
if governance_hook_grep_q 'Tailwind wildcard escape matcher failed' "$ORIGINAL_CONTENT" -qE '@tailwind-wildcard-allow:[[:space:]]*[^[:space:]*-]'; then exit 0; fi

# Detect anti-patterns(class form with wildcard / slash enumeration in CSS var)
# 2026-05-30 fix(test-surfaced M34 over-narrow):slash-segment 改 repeatable,
# 否則漏多段斜線列舉形式(beta.27 anchor 的 N-段 enum,hook header 列為必擋 anti-pattern)。
governance_hook_grep_capture ANTI_PATTERNS_UNSORTED 'Tailwind wildcard matcher failed' \
  "$CONTENT" -oE 'var\(--[a-z][a-z0-9-]*([\*/]+[a-z0-9-]*)+\)'
ANTI_PATTERNS=$(sort -u <<< "$ANTI_PATTERNS_UNSORTED" 2>/dev/null) \
  || governance_hook_integrity_fail 'Tailwind wildcard sorter failed'

if [ -n "$ANTI_PATTERNS" ]; then
  cat >&2 << EOF
🚨 TAILWIND v4 WILDCARD-IN-DOCS BLOCKER(P0,2026-05-28 beta.27 anchor)

  File: $FILE
  Detected anti-pattern(s):
$(echo "$ANTI_PATTERNS" | sed 's/^/    /')

  Why blocked:
    Tailwind v4 vite plugin scans .md/.ts/etc → 把 \`var(--X-*)\` / \`var(--X-A/B/C)\`
    當 literal class string 抓 → 產 invalid CSS(CSS 變數名禁 \`*\` / \`/\`)→ Storybook
    build 死 → release CI fail。本 anchor:beta.27 6+ CI iteration 燒此問題。

  改用 math notation(Tailwind 不誤判):
    var(--elevation-*)         → var(--elevation-N) N∈{100,200}
    var(--elevation-100/200) → var(--elevation-N) N∈{100,200}
    var(--field-height-*)      → var(--field-height-N) N∈{sm,md,lg}
    var(--layout-space-*)      → var(--layout-space-N) N∈{loose,tight}
    var(--radix-*-available-height) → var(--radix-{popover|hover-card|dialog}-content-available-height)

  Escape(本 file 真需要 wildcard token literal,有合理理由可自行豁免、不必等 DS 同意):
    add \`// @tailwind-wildcard-allow: <rationale>\` to file content(理由必填,只寫冒號照擋)
EOF
  exit 2
fi

exit 0
