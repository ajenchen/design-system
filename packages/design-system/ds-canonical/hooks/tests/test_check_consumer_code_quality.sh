#!/usr/bin/env bash
set -uo pipefail
HOOK="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/check_consumer_code_quality.sh"
REPO_ROOT=$(git -C "$(dirname "$HOOK")" rev-parse --show-toplevel)
REGISTRY="$REPO_ROOT/packages/design-system/src/tokens/utility-registry.json"
# 顯式 template 尊重 TMPDIR:macOS BSD mktemp 無 template 時走 _CS_DARWIN_USER_TEMP_DIR,
# 忽略 TMPDIR → 受限環境(agent sandbox / CI 容器)無法指定可寫目錄。
TMP=$(mktemp -d "${TMPDIR:-/tmp}/consumer-code-quality-test.XXXXXX")
# mktemp 硬守衛(失敗記憶索引 2026-07-28 錨例:mktemp 失敗回空字串 → rm -rf "" / cd "" 誤刪 cwd,
# 且下游 mkdir -p "$(dirname "$FILE")" 會變成寫 /apps 這種絕對路徑)。空值或非目錄一律 fail-loud。
[ -n "$TMP" ] && [ -d "$TMP" ] || { echo "FAIL setup: mktemp -d did not yield a directory (TMPDIR=${TMPDIR:-unset})"; exit 1; }
trap 'rm -rf "$TMP"' EXIT
export GOVERNANCE_PROJECT_DIR="$TMP"
export GOVERNANCE_CORPUS_ROOT="$REPO_ROOT"
FILE="$TMP/apps/demo/src/App.tsx"
mkdir -p "$(dirname "$FILE")"
payload() { jq -nc --arg p "$FILE" '{hook_event_name:"PostToolUse",tool_name:"Write",tool_input:{file_path:$p}}'; }
expect() {
  local want="$1" label="$2"
  set +e; payload | bash "$HOOK" >/dev/null 2>"$TMP/last.stderr"; local got=$?; set -e
  [ "$got" -eq "$want" ] || { echo "FAIL $label: expected $want got $got"; exit 1; }
}

# BL-733: native and batch entry points use the same decision. A replay of
# the broad quality hook must not pay the parser cost on each file in CI.
(
  set -eu
  mkdir -p "$TMP/scripts" "$TMP/node_modules" "$TMP/.git"
  printf 'throw new Error("mutable consumer script must not run")\n' > "$TMP/scripts/lint-ds-internal-imports.mjs"
  cat > "$FILE" <<'JS'
import { Button, DialogFooter, PopoverContent, InlineEdit, SidebarMenuButton, createDataTableColumnHelper } from '@qijenchen/design-system'
import { Check } from 'lucide-react'
const col = createDataTableColumnHelper()
const label = col.display({cell: r=><span className="truncate">{r.label}</span>})
const footer = <DialogFooter><Button variant="primary"/><Button variant={"primary" as const}/></DialogFooter>
const item = <SidebarMenuButton asChild><a><Check size={16}/></a></SidebarMenuButton>
const layer = <PopoverContent data-density="lg"/>
const date = <InlineEdit renderRead={value=>value.toLocaleDateString()} />
JS
  GOVERNANCE_PROVIDER=ci-replay GOVERNANCE_STATIC_REPLAY=1 expect 0 batch-uses-lint
  expect 70 missing-project-parser
  ln -s "$REPO_ROOT/node_modules/typescript" "$TMP/node_modules/typescript"
  for provider in claude codex; do
    GOVERNANCE_PROVIDER=$provider GOVERNANCE_STATIC_REPLAY=1 expect 2 native-with-stale-replay
    grep -Fq '[primary-per-action]' "$TMP/last.stderr" || exit 1
  done
  expect 2 consumer-ui
  for key in primary-per-action truncated-label row-icon inline-date overlay-density; do
    grep -Fq "[$key]" "$TMP/last.stderr" || { echo "FAIL missing $key"; exit 1; }
  done
  # Title rows that have a public component: the same two rules, one row bad and one row right.
  printf '%s\n' 'import { Button, ChromeHeader, TruncatedText } from "@qijenchen/design-system"' \
    '<ChromeHeader><h1 className="flex-1 truncate text-body-lg font-medium">{name}</h1><div className="flex gap-2"><Button variant="primary"/><Button variant="primary"/></div></ChromeHeader>' > "$FILE"
  expect 2 title-row
  for key in primary-per-action truncated-label; do
    grep -Fq "[$key]" "$TMP/last.stderr" || { echo "FAIL title-row missing $key"; exit 1; }
  done
  printf '%s\n' 'import { Button, ChromeHeader, TruncatedText } from "@qijenchen/design-system"' \
    '<ChromeHeader><h1 className="flex-1 truncate text-body-lg font-medium"><TruncatedText display="block">{name}</TruncatedText></h1><div className="flex gap-2"><Button variant="tertiary"/><Button variant="primary"/></div></ChromeHeader>' > "$FILE"
  expect 0 title-row-full-text-one-primary
  cp "$FILE" "$TMP/apps/demo/src/App.stories.tsx"
  FILE="$TMP/apps/demo/src/App.stories.tsx" expect 0 story-excluded
  printf '%s\n' 'import { PopoverContent } from "@qijenchen/design-system"' '<PopoverContent data-ui-size="lg" className="z-20"/>' > "$FILE"
  expect 0 single-axis-and-advisory
  # BL-842: settled by the text alone, so a file without a DS import counts too. One bad and one right each.
  plain() {
    local want="$1" key="$2" target="$TMP/apps/demo/src/$3"
    mkdir -p "$(dirname "$target")"; printf '%s\n' "$4" > "$target"
    FILE="$target" expect "$want" "plain-$key-$want"
    [ "$want" = 0 ] || grep -Fq "[$key]" "$TMP/last.stderr" || { echo "FAIL missing $key"; exit 1; }
  }
  plain 2 color-dot-only Dot.tsx 'export const Dot = () => <td><span className="size-2 rounded-full bg-error" /></td>'
  plain 0 color-dot-only Dot.tsx 'export const Dot = () => <td><span aria-hidden className="size-2 rounded-full bg-error" />付款失敗</td>'
  plain 2 copied-license vendor/pad.ts '/* SPDX-License-Identifier: GPL-3.0-or-later */ export const pad = 1'
  plain 0 copied-license vendor/pad.ts '/* SPDX-License-Identifier: MIT */ export const pad = 1'
  plain 2 placeholder-example Order.stories.tsx 'export const Order = () => <ul><li>Option A</li><li>Option B</li></ul>'
  plain 0 placeholder-example Order.stories.tsx 'export const Order = () => <ul><li>A 棟倉庫</li><li>B 棟倉庫</li></ul>'
  rm "$TMP/node_modules/typescript"
  expect 0 advisory-needs-no-parser
  rm "$TMP/scripts/lint-ds-internal-imports.mjs"
  rmdir "$TMP/.git"
)

printf 'export const clean: string = "ok"\n' > "$FILE"; expect 0 clean
printf 'export const bad: any = 1\n' > "$FILE"; expect 2 any
# E16 + E14 (1)(2026-11-27):`any` 對遮罩後的行判 —— 行尾 // 與 {/* … */} 裡的字不算;程式裡的 any 照擋;any-allow 仍對原文判
printf 'export const n: number = 1 // the API may return: any shape\n' > "$FILE"; expect 0 any-in-trailing-comment
printf 'export const V = () => <div>{/* props: any were removed */}</div>\n' > "$FILE"; expect 0 any-in-jsx-comment
printf 'export const bad: any = 1 // legacy\n' > "$FILE"; expect 2 any-code-with-trailing-comment
printf 'export const hint = "accepts: any shape, cast as any"\n' > "$FILE"; expect 0 any-inside-string
printf 'export const V = () => <p>Allowed: any file</p>\n' > "$FILE"; expect 0 any-in-jsx-text
printf 'export const bad = parse("x") as any as Row\n' > "$FILE"; expect 2 any-cast-after-string
printf "export type Bad = Record<'a', any>\n" > "$FILE"; expect 2 any-record-with-string-key
printf 'export const ok: any = 1 // any-allow: third-party callback payload is untyped upstream\n' > "$FILE"; expect 0 any-allow-same-line
printf "export const ok: any = parse('any-allow: third-party callback payload')\n" > "$FILE"; expect 2 any-allow-inside-string
printf '<div className="flex gap-2 px-[var(--layout-space-loose)] hover:bg-neutral-hover rounded-md" />\n' > "$FILE"; expect 2 raw-row
# 2026-09-25 滑過底色放寬:任何 `-hover` 配對 token 都是手刻列簽名(含 var() 與 ! 寫法);非配對 token 不算(對照組)
printf '<div className="flex gap-2 px-[var(--layout-space-loose)] hover:bg-secondary-hover rounded-md" />\n' > "$FILE"; expect 2 raw-row-secondary-hover
printf '<div className="flex gap-2 px-[var(--layout-space-loose)] hover:!bg-[var(--surface-hover)] rounded-md" />\n' > "$FILE"; expect 2 raw-row-var-hover
printf '<div className="flex gap-2 px-[var(--layout-space-loose)] hover:opacity-80 rounded-md" />\n' > "$FILE"; expect 0 raw-row-no-hover-pair-token
printf '<div className="px-[var(--layout-space-loose)] border-b border-divider" />\n' > "$FILE"; expect 2 overlay
# 2026-12-22:字串裡的 /* 不是註解開頭(以前一路吃到後面的 */,中間的手刻列沒判到)
printf '<input accept="image/*" />\n<div className="px-[var(--layout-space-loose)] border-b border-divider" />\n/** note */\n' > "$FILE"; expect 2 overlay-after-accept-glob
printf '/* <div className="px-[var(--layout-space-loose)] border-b border-divider" /> */\nexport const ok = 1\n' > "$FILE"; expect 0 overlay-only-in-comment
# 頁面內有框區塊的標頭(header-canonical.spec.md「何時不用」;user 2026-11-26 E6)→ 不擋;同一塊放進浮層 → 照擋。
printf 'export const S = () => (\n  <div className="rounded-md border border-border bg-surface">\n    <div className="flex items-center px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] border-b border-divider"><h2 className="text-h6">帳單資訊</h2></div>\n    <p>下次扣款日 12/01</p>\n  </div>\n)\n' > "$FILE"; expect 0 overlay-page-block-header
printf 'export const S = () => (\n  <PopoverContent>\n    <div className="rounded-md border border-border bg-surface">\n      <div className="flex items-center px-[var(--layout-space-loose)] py-2 border-b border-divider"><span>帳單資訊</span></div>\n    </div>\n  </PopoverContent>\n)\n' > "$FILE"; expect 2 overlay-page-block-in-popover
# 頁首下面的直排搜尋區(2026-12-22 考題實測的誤擋)→ 不擋;前面沒有頁首 → 照擋
printf 'export const S = () => (\n  <div>\n    <ChromeHeader><h1>客服案件</h1></ChromeHeader>\n    <div className="flex flex-col px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] border-b border-divider"><Input aria-label="搜尋案件" /></div>\n  </div>\n)\n' > "$FILE"; expect 0 overlay-below-chrome-header
printf 'export const S = () => (\n  <div>\n    <div className="flex flex-col px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] border-b border-divider"><span>上傳檔案</span></div>\n  </div>\n)\n' > "$FILE"; expect 2 overlay-column-without-chrome-header
printf '<AppShell layout="primary-header"><SidebarFooter /></AppShell>\n' > "$FILE"; expect 2 primary-header
# Menu 浮層補品牌的豁免(2026-10-15):只認「這一份畫在浮層裡」useSidebarSurface();整個 Menu 的 display.menu 兩份同時成立、細列也長出標頭 → 不豁免
printf 'const { display } = useAppShell()\n<AppShell layout="primary-header" globalHeader={<GH />}>{display.menu === "overlay" && <SidebarHeader>brand</SidebarHeader>}</AppShell>\n' > "$FILE"; expect 2 primary-header-display-menu-not-exempt
printf 'const onOverlay = useSidebarSurface() === "overlay"\n<AppShell layout="primary-header" globalHeader={<GH />}>{onOverlay && <SidebarHeader>brand</SidebarHeader>}</AppShell>\n' > "$FILE"; expect 0 primary-header-surface-exempt

# 帳號入口 duplicate(2026-07-30 WM F9 layer 3;dual-entry conjunction,mode 字面不在檔內)
ACCT_HEADER_MENU='<SidebarHeader><DropdownMenu><DropdownMenuTrigger asChild><button aria-label="Open account menu"><Avatar alt="Me" size={24} /></button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>Logout</DropdownMenuItem></DropdownMenuContent></DropdownMenu></SidebarHeader>'
ACCT_FOOTER_USER='<SidebarFooter><SidebarMenu><SidebarMenuItem><ItemAvatar alt="Me" /></SidebarMenuItem></SidebarMenu></SidebarFooter>'
printf '<Sidebar>%s%s</Sidebar>\n' "$ACCT_HEADER_MENU" "$ACCT_FOOTER_USER" > "$FILE"; expect 2 account-entry-dup
# 同一份輸入需要同時保留兩項診斷；雙欄按原始行號判，帳號檢查按移除註解後的結構判。
printf '/*\n */\n<Sidebar>%s<SidebarHeader><AccountMenu /></SidebarHeader></Sidebar>\n<div className="grid-cols-2" />\n' "$ACCT_FOOTER_USER" > "$FILE"
expect 2 combined-account-and-columns
grep -qF 'duplicate account entry' "$TMP/last.stderr" && grep -qF 'L4 grid-cols-2' "$TMP/last.stderr" \
  || { echo "FAIL combined account and columns diagnostics"; exit 1; }
printf '<Sidebar><SidebarHeader><WorkspaceBrand /></SidebarHeader>%s</Sidebar>\n' "$ACCT_FOOTER_USER" > "$FILE"; expect 0 account-entry-footer-only
printf '<Sidebar><SidebarHeader><WorkspaceBrand /><div className="flex-1" /><AccountMenu /></SidebarHeader><SidebarContent /></Sidebar>\n' > "$FILE"; expect 0 account-entry-overlay-mirror
printf '<Sidebar><SidebarHeader><DropdownMenu><DropdownMenuTrigger asChild><button aria-label="Switch workspace"><Avatar alt="Acme" /></button></DropdownMenuTrigger></DropdownMenu></SidebarHeader>%s</Sidebar>\n' "$ACCT_FOOTER_USER" > "$FILE"; expect 0 account-entry-workspace-switcher
printf 'const layouts = ["primary-header", "primary-sidebar"]\n<Sidebar>%s%s</Sidebar>\n' "$ACCT_HEADER_MENU" "$ACCT_FOOTER_USER" > "$FILE"; expect 0 account-entry-multi-mode-demo-skip
printf '// @account-entry-allow: migration 過渡期刻意雙入口\n<Sidebar>%s%s</Sidebar>\n' "$ACCT_HEADER_MENU" "$ACCT_FOOTER_USER" > "$FILE"; expect 0 account-entry-escape
printf '{/* 帳號入口 comment mention only */}\n<Sidebar><SidebarHeader><WorkspaceBrand /></SidebarHeader>%s</Sidebar>\n' "$ACCT_FOOTER_USER" > "$FILE"; expect 0 account-entry-comment-decoy
printf '<Sidebar>%s%s</Sidebar>\n' "$ACCT_HEADER_MENU" "$ACCT_FOOTER_USER" > "$FILE"
set +e
payload | bash "$HOOK" >/dev/null 2>"$TMP/acct.stderr"
set -e
grep -qF 'duplicate account entry' "$TMP/acct.stderr" \
  || { echo "FAIL account-entry-dup-needle: stderr lacks 'duplicate account entry'"; exit 1; }
printf '<div className="h-[var(--chrome-header-height)] border-b border-divider" />\n' > "$FILE"; expect 2 chrome
printf '<div className="bg-popover text-popover-foreground" />\n' > "$FILE"; expect 2 shadcn-alias
# 2026-11-27 r72:shadcn 別名的逐行豁免(以前沒有任何出口)。附理由放行;空理由 / 太短 / 有一行沒標記照擋
printf '<div className="bg-popover text-popover-foreground" /> {/* @shadcn-alias-ok: 第三方日曆套件只吃 shadcn 變數名 */}\n' > "$FILE"; expect 0 shadcn-alias-exempt-same-line
printf '// @shadcn-alias-ok: 第三方日曆套件只吃 shadcn 變數名\n<div className="bg-popover text-popover-foreground" />\n' > "$FILE"; expect 0 shadcn-alias-exempt-previous-line
printf '// @shadcn-alias-ok:\n<div className="bg-popover text-popover-foreground" />\n' > "$FILE"; expect 2 shadcn-alias-empty-reason
printf '// @shadcn-alias-ok: 暫時\n<div className="bg-popover text-popover-foreground" />\n' > "$FILE"; expect 2 shadcn-alias-short-reason
printf '// @shadcn-alias-ok: 第三方日曆套件只吃 shadcn 變數名\n<div className="bg-popover" />\n<p />\n<span className="bg-popover" />\n' > "$FILE"; expect 2 shadcn-alias-one-line-unmarked
printf '<div className="bg-popover" />\n' > "$FILE"
set +e
payload | bash "$HOOK" >/dev/null 2>"$TMP/alias.stderr"
set -e
grep -qF '@shadcn-alias-ok: <至少 8 個字的理由>' "$TMP/alias.stderr" \
  || { echo "FAIL shadcn-alias-teaches-escape: stderr lacks the escape shape"; exit 1; }
printf '<div className="px-[var(--layout-space-loose)] border-b border-divider" />\n' > "$FILE"
set +e
payload | bash "$HOOK" >/dev/null 2>"$TMP/overlay.stderr"
set -e
grep -qF '@overlay-handcraft-allow: <至少 8 個字的理由>' "$TMP/overlay.stderr" \
  || { echo "FAIL overlay-teaches-escape: stderr lacks the escape shape"; exit 1; }
printf '// @overlay-handcraft-allow: 這是報表匯出預覽,不是可關閉的浮層\n<div className="px-[var(--layout-space-loose)] border-b border-divider" />\n' > "$FILE"; expect 0 overlay-escape-with-reason
printf 'const hint = "加上 @overlay-handcraft-allow: 這是報表匯出預覽"\n<div className="px-[var(--layout-space-loose)] border-b border-divider" />\n' > "$FILE"; expect 2 overlay-escape-inside-string
while IFS= read -r ALIAS; do
  printf '<div className="%s" />\n' "$ALIAS" > "$FILE"
  expect 2 "registry-alias-$ALIAS"
done < <(jq -r '.shadcn_alias.block.color_alias[]' "$REGISTRY")

# BL-626:預篩只看字面,判定仍守住邊界、逐行豁免、原本的註解判法與名單順序。
printf '<div className="bg-card-extra xbg-card bg-card_1" />\n' > "$FILE"; expect 0 alias-word-boundaries
printf 'const n = 1 // bg-card\n' > "$FILE"; expect 2 alias-trailing-comment-only
expected=$(jq -r '.shadcn_alias.block.color_alias[]' "$REGISTRY")
printf '<div className="%s" />\n' "$(jq -r '.shadcn_alias.block.color_alias | reverse | join(":")' "$REGISTRY")" > "$FILE"
set +e
payload | bash "$HOOK" >"$TMP/multi.out" 2>"$TMP/multi.err"
got=$?
set -e
names=$(sed -n 's/^- shadcn compatibility alias \([^;]*\);.*/\1/p' "$TMP/multi.err")
[ "$got" -eq 2 ] && [ ! -s "$TMP/multi.out" ] && [ "$names" = "$expected" ] \
  || { echo "FAIL alias order or shared delimiter: $names"; exit 1; }

# 沒有命中也要驗整份名單。只在隔離的測試語料及工具中注入錯誤。
printf 'export const clean = true\n' > "$FILE"
bad_registry="$TMP/bad/packages/design-system/src/tokens/utility-registry.json"
mkdir -p "$(dirname "$bad_registry")" "$TMP/bin"
jq '.shadcn_alias.block.color_alias += ["invalid.*"]' "$REGISTRY" > "$bad_registry"
expect_quality_failure() {
  local reason="$1" got
  shift
  set +e
  payload | env "$@" bash "$HOOK" >"$TMP/failure.out" 2>"$TMP/failure.err"
  got=$?
  set -e
  [ "$got" -eq 70 ] && [ ! -s "$TMP/failure.out" ] && grep -Fxq "GOVERNANCE_INTEGRITY: consumer quality $reason" "$TMP/failure.err" \
    || { echo "FAIL quality integrity: $reason"; exit 1; }
}
expect_quality_failure 'canonical alias registry is unsafe' GOVERNANCE_CORPUS_ROOT="$TMP/bad"
# 有帳號 / 雙欄字樣(SidebarFooter、*-1/2、grid-cols-*)但沒有命中的檔，也必須能執行結構分析，異常退出與空回覆都不能當成功；
# 三種字樣都沒有的檔一定沒有命中，不開分析(BL-626)，分析壞了也不影響它。
cat > "$TMP/bin/python3" <<'PROBE'
#!/usr/bin/env bash
case " $* " in " -S -c "*|" -c "*) exit "$SCAN_RC" ;; esac
exec "$REAL_PYTHON" "$@"
PROBE
chmod +x "$TMP/bin/python3"
export REAL_PYTHON="$(command -v python3)"
set +e; payload | SCAN_RC=1 PATH="$TMP/bin:$PATH" bash "$HOOK" >/dev/null 2>&1; got=$?; set -e
[ "$got" -eq 0 ] || { echo "FAIL no-trigger file must not start the account/columns scanner: $got"; exit 1; }
printf '<div className="grid-cols-1" />\n' > "$FILE"
expect_quality_failure 'account/columns scanner failed' REAL_PYTHON="$(command -v python3)" SCAN_RC=1 PATH="$TMP/bin:$PATH"
expect_quality_failure 'account/columns scanner returned invalid output' REAL_PYTHON="$(command -v python3)" SCAN_RC=0 PATH="$TMP/bin:$PATH"
rm "$TMP/bin/python3"
cat > "$TMP/bin/grep" <<'PROBE'
#!/usr/bin/env bash
if [ "$1" = -Fq ] && [ "$2" = -- ]; then exit 2; fi
exec "$REAL_GREP" "$@"
PROBE
chmod +x "$TMP/bin/grep"
expect_quality_failure 'alias prefilter failed' REAL_GREP="$(command -v grep)" PATH="$TMP/bin:$PATH"

# A consumer can own and mutate its installed package tree. That tree must never shadow the
# runner-authenticated registry selected before hook execution.
SHADOW_REGISTRY="$TMP/node_modules/@qijenchen/design-system/src/tokens/utility-registry.json"
mkdir -p "$(dirname "$SHADOW_REGISTRY")"
printf '{"schemaVersion":1,"shadcn_alias":{"block":{"color_alias":["harmless-shadow-only"]}}}\n' > "$SHADOW_REGISTRY"
printf '<div className="bg-card text-card-foreground text-primary-foreground" />\n' > "$FILE"
expect 2 mutable-installed-registry-cannot-shadow-corpus
printf '// menu-item-handcraft-allow: virtualized third-party row contract\n<div className="flex gap-2 px-[var(--layout-space-loose)] hover:bg-neutral-hover rounded-md" />\n' > "$FILE"; expect 0 reasoned-escape

{
  printf 'export const clean: string = "ok"\n// '
  awk 'BEGIN { for (i = 0; i < 300000; i++) printf "x" }'
  printf '\n'
} >"$FILE"
expect 0 large-clean

{
  printf 'export const bad: any = 1\n// '
  awk 'BEGIN { for (i = 0; i < 300000; i++) printf "x" }'
  printf '\n'
} >"$FILE"
set +e
payload | bash "$HOOK" >"$TMP/large.stdout" 2>"$TMP/large.stderr"
got=$?
set -e
if [ "$got" -ne 2 ] \
  || [ -s "$TMP/large.stdout" ] \
  || ! grep -qF 'GOV-CONSUMER-QUALITY-001:' "$TMP/large.stderr" \
  || grep -qF 'GOVERNANCE_INTEGRITY:' "$TMP/large.stderr"; then
  echo "FAIL large-early-policy: expected stderr-only rc2 without integrity"
  exit 1
fi

# 2026-12-19(BL-724;columns.spec.md「禁止事項」「機械強制」):寫死各占一半的左右兩塊 → 擋;有窄寬退路 / 不是兩塊並排 / 附理由 → 不擋
# 錨例 = 下游通知規則卡片的原寫法(BL-724 evidence[0])
printf 'export const Rules = () => (\n  <div className="flex gap-[var(--layout-space-loose)]">\n    <div className="w-1/2">Email 通知</div>\n    <div className="w-1/2">站內通知</div>\n  </div>\n)\n' > "$FILE"; expect 2 halves-two-w-1-2-anchor
printf '<div className="flex"><section className="basis-1/2 p-4" /><section className="basis-1/2 p-4" /></div>\n' > "$FILE"; expect 2 halves-two-basis-1-2
printf '<div className="grid grid-cols-2 gap-[var(--layout-space-loose)]"><Card /><Card /></div>\n' > "$FILE"; expect 2 halves-grid-cols-2
printf '<div className="grid grid-cols-[1fr_1fr]"><Card /><Card /></div>\n' > "$FILE"; expect 2 halves-grid-cols-1fr-1fr
printf '<div className="grid grid-cols-[repeat(2,minmax(0,1fr))]"><Card /><Card /></div>\n' > "$FILE"; expect 2 halves-grid-cols-repeat-2
printf '<div className={cn("grid grid-cols-2", className)}><Card /><Card /></div>\n' > "$FILE"; expect 2 halves-grid-cols-2-in-cn
printf 'const twoUp = cva("grid grid-cols-2 gap-4")\n' > "$FILE"; expect 2 halves-grid-cols-2-in-cva
# 對照組(不擋)
printf '<div className="grid grid-cols-1 md:grid-cols-2"><Card /><Card /></div>\n' > "$FILE"; expect 0 halves-viewport-prefixed-only
printf '<div className="grid grid-cols-2 @max-md:grid-cols-1"><Card /><Card /></div>\n' > "$FILE"; expect 0 halves-grid-cols-2-with-fallback
printf '<div className="grid grid-cols-12 grid-cols-20"><Card /></div>\n' > "$FILE"; expect 0 halves-other-col-counts
printf '<div className="h-2 bg-muted"><div className="w-1/2 h-2 bg-primary" /></div>\n' > "$FILE"; expect 0 halves-single-w-1-2-progress
printf '<div className="flex"><div className="md:w-1/2" /><div className="md:w-1/2" /></div>\n' > "$FILE"; expect 0 halves-prefixed-w-1-2
printf '<div className="space-y-2"><Skeleton className="w-1/2 h-4" /><Skeleton className="w-1/2 h-4" /></div>\n' > "$FILE"; expect 0 halves-skeleton-placeholders
printf '<div><div><div className="w-1/2" /></div><div><div className="w-1/2" /></div></div>\n' > "$FILE"; expect 0 halves-different-parents
printf '<ul>{rows.map((r) => <li key={r.id} className="w-1/2">{r.name}</li>)}</ul>\n' > "$FILE"; expect 0 halves-one-element-in-map
# 自己定位的元素不佔並排的位置(2026-12-22,BL-837;錨例 = 產品縮放設定的示意圖,兩個小視窗錯開交疊)→ 不擋;relative 位移、或只有一塊定位、另外兩塊照排 → 照擋
printf 'const a = <><MiniWindow className={/* 插圖比例 */ "left-2 top-1.5 w-1/2"} /><MiniWindow className="right-2 bottom-1.5 w-1/2" /></>\n' > "$FILE"; expect 0 halves-offset-overlap-anchor
printf '<div className="relative"><div className="absolute left-0 w-1/2" /><div className="absolute right-0 w-1/2" /></div>\n' > "$FILE"; expect 0 halves-absolute
printf '<div className="flex"><div className="relative left-2 w-1/2" /><div className="relative w-1/2" /></div>\n' > "$FILE"; expect 2 halves-relative-offset-still-in-flow
printf '<div className="flex"><i className="absolute w-1/2" /><div className="w-1/2" /><div className="w-1/2" /></div>\n' > "$FILE"; expect 2 halves-two-in-flow-plus-one-absolute
printf '<div className="flex"><div className="w-1/2 md:absolute text-left border-right-2" /><div className="w-1/2" /></div>\n' > "$FILE"; expect 2 halves-lookalike-words-not-positioned
printf 'export const V = () => <div>{/* 以前是 grid-cols-2 與兩個 w-1/2 */}<Columns><A /><B /></Columns></div>\n' > "$FILE"; expect 0 halves-comment-mention
printf 'const isSmall = a < b && c > d\n' > "$FILE"; expect 0 halves-comparison-not-tag
printf '// @columns-allow: 匯出 A4 報表固定兩欄,紙張寬度不會變\n<div className="grid grid-cols-2"><Card /><Card /></div>\n' > "$FILE"; expect 0 halves-escape-previous-line
printf '<div className="flex"> {/* @columns-allow: 簽名欄固定左右兩格,列印版面不會變窄 */}\n<div className="w-1/2" /><div className="w-1/2" /></div>\n' > "$FILE"; expect 0 halves-escape-on-parent-line
printf '// @columns-allow: 暫時\n<div className="grid grid-cols-2"><Card /><Card /></div>\n' > "$FILE"; expect 2 halves-escape-short-reason
printf '<div className="grid grid-cols-2"><Card /><Card /></div>\n' > "$FILE"
set +e
payload | bash "$HOOK" >/dev/null 2>"$TMP/halves.stderr"
set -e
grep -qF '@columns-allow: <至少 8 個字的理由>' "$TMP/halves.stderr" && grep -qF '<Columns>' "$TMP/halves.stderr" \
  || { echo "FAIL halves-teaches-columns-and-escape: stderr lacks <Columns> or the escape shape"; exit 1; }

# 2026-12-06(BL-153):產品登記過的共用層 packages/<名>/src 同 app 的 src;沒登記 = 不在品質範圍(對照組)
FILE="$TMP/packages/ui/src/Toolbar.tsx"
mkdir -p "$(dirname "$FILE")" "$TMP/governance"
printf 'export const bad: any = 1\n' > "$FILE"; expect 0 shared-layer-unregistered-control
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' > "$TMP/governance/shared-workspaces.json"
expect 2 shared-layer-registered-any
printf 'export const clean: string = "ok"\n' > "$FILE"; expect 0 shared-layer-registered-clean

echo '✅ consumer code-quality standalone + authenticated registry closure PASS'
