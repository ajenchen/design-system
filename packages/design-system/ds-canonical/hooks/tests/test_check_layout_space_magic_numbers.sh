#!/bin/bash
# Tests for check_layout_space_magic_numbers.sh(P0 BLOCKER,2026-05-27 codified)
#
# Hook 契約(PostToolUse,Edit|Write|MultiEdit):
#   - 讀 tool_name / tool_input.file_path(or notebook_path)/ tool_input.new_string(or content)
#   - Scope:只查 .tsx / .ts;skip packages/design-system/src/ + node_modules/
#   - BLOCKER(exit 2):content 任一行命中 Tailwind spacing magic-number regex
#       \b(p|px|py|pt|pb|pl|pr|gap|space-x|space-y|m|mx|my|mt|mb|ml|mr)-(0\.5|[1-9][0-9]?(\.[0-9])?)\b
#     且該行 **無** escape marker `@layout-space-magic-ok:`
#   - Escape:同行 OR 前一行加 `// @layout-space-magic-ok: <rationale>` → 該行被濾掉
#     (前一行支援 2026-06-03 補實作 — JSX className 行無法放同行 //,必靠前一行 {/* */})
#   - 非 Edit/Write/MultiEdit tool / 非 .tsx,.ts / DS src / 空 content → silent exit 0
#
# M34 broad-vs-narrow symmetry:
#   - over-narrow guard:p-4 / px-6 / gap-3 / gap-0.5 / m-2 等真 violation 必 fire
#   - over-broad guard:p-0(padding zero,regex 不收 `0`)/ token var() 用法 /
#     非 spacing class(text-sm / w-4 / size-3)/ JSX prop(size={24})必 silent

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_layout_space_magic_numbers.sh"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT

# Override GOVERNANCE_PROJECT_DIR so _log-fire.sh per-hook log lands in TMP_DIR
# (避免污染 repo .claude/logs/)
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"

# run_hook <tool> <file_path> <content_field> <content>
#   content_field ∈ {new_string, content} — 測 hook 兩條讀法都 work
run_hook() {
  local tool="$1"; local file_path="$2"; local field="$3"; local content="$4"
  local payload
  payload=$(jq -n \
    --arg t "$tool" --arg fp "$file_path" --arg c "$content" --arg f "$field" \
    '{hook_event_name:"PostToolUse", tool_name:$t,
      tool_input: ({file_path:$fp} + {($f):$c})}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

expect_block() {
  local name="$1"; local needle="${2:-LAYOUT-SPACE-MAGIC-NUMBER BLOCKER}"
  if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected BLOCK exit=2 + '$needle', got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent exit=0, got exit=$EXIT, stderr=$([ -n "$STDERR_TEXT" ] && echo non-empty || echo empty))"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_layout_space_magic_numbers tests ==="

APP_TSX="/Users/x/my-project/apps/template/src/screens/Dashboard.tsx"
APP_TS="/Users/x/my-project/apps/template/src/lib/layout.ts"
DS_TSX="/Users/x/my-project/packages/design-system/src/components/Button/button.tsx"

# ─────────────────────────────────────────────────────────────
# POSITIVE cases — SHOULD trigger BLOCKER (over-narrow guard)
# ─────────────────────────────────────────────────────────────

# P1. Classic consumer padding magic number → BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'export const Card = () => <div className="p-4 rounded-md">內容</div>;'
expect_block "P1. p-4 consumer padding → BLOCK"

# P2. Multiple spacing classes (px / py / gap) → BLOCK
run_hook "Edit" "$APP_TSX" "new_string" \
  '  return <section className="px-6 py-2 gap-3 flex">{children}</section>;'
expect_block "P2. px-6 py-2 gap-3 (new_string field) → BLOCK"

# P3. space-y magic → BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'const List = () => <ul className="space-y-4">{items}</ul>;'
expect_block "P3. space-y-4 → BLOCK"

# P4. Fractional 0.5 magic (edge of regex) → BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'const Row = () => <div className="gap-0.5">x</div>;'
expect_block "P4. gap-0.5 fractional → BLOCK"

# P5. margin family (mt / mb / mx) → BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'const Hero = () => <div className="mt-8 mb-12 mx-4">hero</div>;'
expect_block "P5. mt-8 mb-12 mx-4 margin → BLOCK"

# P6. Two-digit value (p-10) → BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'const Wide = () => <div className="p-10">wide</div>;'
expect_block "P6. p-10 two-digit → BLOCK"

# P7. Magic number in .ts (not just .tsx) → BLOCK
run_hook "Edit" "$APP_TS" "new_string" \
  'export const cardCls = "px-4 py-3 gap-2";'
expect_block "P7. magic in .ts file → BLOCK"

# P8. Mixed: one escaped line + one un-escaped magic line → still BLOCK
#     (un-escaped line is the real violation)
run_hook "Write" "$APP_TSX" "content" \
'const A = () => (
  <div>
    <span className="gap-1" /> {/* @layout-space-magic-ok: 4px icon stack non-layout */}
    <span className="p-6" />
  </div>
);'
expect_block "P8. mixed escaped + un-escaped magic → BLOCK"

# P9. `gap-2` remains a macro violation when the line has no canonical micro/list/control
#     structure. The fix for canonical item/Button geometry must not become a blanket gap-1/2
#     allowlist.
run_hook "Write" "$APP_TSX" "content" \
  'const Dashboard = () => <div className="flex flex-col gap-2"><SummaryCard /><RecentWork /></div>;'
expect_block "P9. macro parallel-section gap-2 without semantic micro evidence → BLOCK"

# P10. A micro-looking value plus unrelated macro spacing remains a violation. Classification is
#      per complete line, so canonical gap evidence cannot hide p-/m-/space-* magic.
run_hook "Write" "$APP_TSX" "content" \
  'const Label = () => <span className="inline-flex items-center gap-2 p-4"><Icon />Label</span>;'
expect_block "P10. canonical-looking inline gap plus p-4 → BLOCK"

# P11. `flex items-center gap-2` alone is not sufficient:the same utilities can describe a macro
#      row. A recognized inline/list/control/form semantic owner is mandatory.
run_hook "Write" "$APP_TSX" "content" \
  'const Row = () => <div className="flex items-center gap-2"><SummaryCard /><RecentWork /></div>;'
expect_block "P11. generic flex row gap-2 without semantic owner → BLOCK"

# P12. A nested phrasing child is not the class-bearing owner. Only `<span className="...">`
#      itself can establish phrasing micro geometry; otherwise any macro row could smuggle in a
#      harmless child span and bypass the gate.
run_hook "Write" "$APP_TSX" "content" \
  'const Row = () => <div className="flex items-center gap-2"><span>Title</span><SummaryCard /><RecentWork /></div>;'
expect_block "P12. macro div gap-2 cannot borrow nested span semantics → BLOCK"

# P13 / N-minmax(2026-11-28,GOV154,C12 同族):固定寬度 w-[Npx] 只認 class 開頭的 w-
run_hook "Write" "$APP_TSX" "content" \
  'const Panel = () => <aside className="w-[640px]">panel</aside>;'
expect_block "P13. 固定寬度 w-[640px] → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const Panel = () => <aside className="md:w-[640px]">panel</aside>;'
expect_block "P14. 變體前綴 md:w-[640px] → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const Panel = () => <aside className="min-w-[240px] max-w-[640px]">panel</aside>;'
expect_silent "N-minmax. min-w-[240px] / max-w-[640px](下限 / 上限,不是固定寬度)→ silent"

# ─────────────────────────────────────────────────────────────
# NEGATIVE cases — should NOT trigger (over-broad guard)
# ─────────────────────────────────────────────────────────────

# N1. layoutSpace token var() usage → silent (the canonical correct form)
run_hook "Write" "$APP_TSX" "content" \
  'const Card = () => <div className="p-[var(--layout-space-loose)] gap-[var(--layout-space-tight)]">ok</div>;'
expect_silent "N1. p-[var(--layout-space-loose)] token → silent"

# N2. NEAR-MISS: p-0 / m-0 (padding/margin zero — regex 不收 `0`) → silent
run_hook "Write" "$APP_TSX" "content" \
  'const Main = () => <main className="p-0 m-0">landmark padding=0 intentional</main>;'
expect_silent "N2. near-miss p-0 m-0 → silent (regex excludes 0)"

# N3. NEAR-MISS: non-spacing utilities that contain digits (w-4 / h-8 / text-sm / size-3 / z-10) → silent
run_hook "Write" "$APP_TSX" "content" \
  'const Icon = () => <svg className="w-4 h-8 text-sm z-10 size-3 rounded-2" />;'
expect_silent "N3. near-miss w-4/h-8/text-sm/size-3 non-spacing → silent"

# N4. Escape marker on the magic line → silent
run_hook "Write" "$APP_TSX" "content" \
  'const Stack = () => <div className="gap-1">x</div>; // @layout-space-magic-ok: 4px icon stack, non-consumer-layout'
expect_silent "N4. magic line with @layout-space-magic-ok escape → silent"

# N4b. 2026-06-03 回歸防護:escape marker 在「前一行」→ silent。JSX className 行無法放同行 //,
#      原 code 只查同行(doc 卻宣稱支援前一行)→ JSX escape 實質失效;修後前一行 marker 必被認。
run_hook "Write" "$APP_TSX" "content" \
  'const C = () => (
  {/* @layout-space-magic-ok: dev artifact wrapper, non-consumer-layout */}
  <div className="p-4">x</div>
);'
expect_silent "N4b. magic line with escape on PRECEDING line → silent(回歸防護)"

# N5. DS source file is excluded from scope → silent (even WITH magic number)
run_hook "Write" "$DS_TSX" "content" \
  'const Btn = () => <button className="px-4 py-2 gap-2">click</button>;'
expect_silent "N5. magic in packages/design-system/src → silent (out of scope)"

# N6(0.1.0-beta.168 BL-713 改):產品 .css 進同一份判準 —— 寫死的間距宣告換算成等價 utility 再判(lib/_css_utility_view.sh),
#     不另寫一套 CSS 版;註解、var() / calc()、0 / auto、theme 入口不算(以前 .css 整個跳過 = 下游 doc.css 寫死間距沒人擋)
run_hook "Write" "/Users/x/my-project/apps/template/src/globals.css" "content" \
  '.card { padding: 16px; } /* p-4 in a comment */'
expect_block "N6. 產品 .css 寫死 padding: 16px → BLOCK"
run_hook "Write" "/Users/x/my-project/apps/template/src/globals.css" "content" \
  '@import "tailwindcss";
@theme { --spacing-panel: 1rem; }
.card { padding: var(--space-loose); margin: 0 auto; gap: calc(var(--space-loose) * 2); } /* p-4 in a comment */'
expect_silent "N6b. theme 入口 / var() / calc() / 0 auto / 註解 → silent"
# 主題入口檔只略過 @theme / @import / @source(2026-12-22;以前整份略過 = 產品的 globals.css 全部不判):一般規則與一般 .css 同一個判定
run_hook "Write" "/Users/x/my-project/apps/template/src/globals.css" "content" \
  "@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
.scroll-hover { padding: 8px; }"
expect_block "N6c. 主題入口檔裡一般規則 padding: 8px → BLOCK"
run_hook "Write" "/Users/x/my-project/apps/template/src/globals.css" "content" \
  "@import 'tailwindcss';
@source '../src/**/*.{ts,tsx}'; @source inline(\"p-4 gap-3\");
@theme inline {
  --spacing-panel: 16px;
  @keyframes slide { from { padding: 8px; } to { padding: 0; } }
}
.order-panel { padding: var(--layout-space-loose); }"
expect_silent "N6c2. @theme / @source inline / @import 裡的值是設定,不是畫面樣式 → silent"
run_hook "Write" "/Users/x/my-project/apps/template/src/globals.css" "content" \
  "@import 'tailwindcss';
@theme { --a: 1px; }
.order-panel { @apply p-4 gap-3; }"
expect_block "N6c3. 主題入口檔裡的 @apply p-4 → BLOCK"
case "$STDERR_TEXT" in *"3:.order-panel"*) echo "  PASS  N6c4. 行號照原文"; PASS=$((PASS+1)) ;; *) echo "  FAIL  N6c4. 行號照原文"; FAIL=$((FAIL+1)); FAILED_TESTS="$FAILED_TESTS\n  - N6c4" ;; esac

# style={{ … }} 寫死的間距(2026-12-22):跟 className、樣式表同一條判準
style_case() { run_hook "Write" "$APP_TSX" "content" "const W = 72; const gap = 20
export const A = ({ pad }: { pad: number }) => $2"; "expect_$1" "$3"; }
style_case block '<section style={{ padding: 16, marginTop: 24 }}>x</section>' "ST1. style 數字內距 → BLOCK"
style_case block "<section style={{ color: 'red', padding: '12px 1rem' }}>x</section>" "ST2. style 字串 px / rem → BLOCK"
style_case block '<section style={{ marginTop: pad ? 24 : 0 }}>x</section>' "ST3. 三元式其中一邊寫死 → BLOCK"
style_case block '<Tabs><p style={{ gap: 12 }} className="flex items-center gap-2"><span className="size-2 rounded-full" />x</p></Tabs>' "ST4. 同一行另有合法的微間距也不能帶過 → BLOCK"
style_case silent '<div style={{ width: `${W}%`, height: 240, padding: pad, margin: "0 auto", gap, transform: "translateX(16px)" }} />' "ST5. 資料算出來的值、尺寸、位移 → silent"
style_case silent '<div style={{ padding: "var(--layout-space-loose)", marginTop: "calc(100% - 12px)", paddingLeft: 1 }} />' "ST6. token、calc、1px → silent"
style_case silent '<div style={{ display: "flex", alignItems: "center", gap: 8 }}><Truck />運送中</div>' "ST7. gap 8 在 style 裡看不出是不是微間距 → 不擋"
# 影片專案的數字是 1080p 畫面座標;同一份內容放在產品 app 裡、或放在 docs/film 但不是影片專案的資料夾 → 照擋
FILM_ROW='export const Card = () => <div style={{ position: "absolute", left: 168, top: 384, display: "flex", gap: 16 }}>片名</div>'
run_hook "Write" "/Users/x/my-project/docs/film/every-promise-kept/video/src/Film.tsx" "content" "$FILM_ROW"
expect_silent "FM1. 影片專案的畫面座標 → silent"
run_hook "Write" "/Users/x/my-project/apps/docs/src/Film.tsx" "content" "$FILM_ROW"
expect_block "FM2. 同一份內容在產品 app 裡 → BLOCK"
run_hook "Write" "/Users/x/my-project/docs/film/Notes.tsx" "content" "$FILM_ROW"
expect_block "FM3. docs/film 底下但不是影片專案 → BLOCK"
style_case silent '<p style={{ padding: `${x}px 12px`, gap: `${x}px` }}>x</p>' "ST9. 含插值的樣板字串 → silent"
style_case block '<p style={{ padding: `12px 16px` }}>x</p>' "ST10. 沒有插值的樣板字串 = 寫死 → BLOCK"
style_case silent '<Chart style={{ data: { padding: 16 } }} margin={{ top: 16 }} />' "ST8. 巢狀設定物件、不是 style 的參數 → silent"

# 一行字與它自己的圖示 / 色點、一排按鈕、文字骨架(2026-12-22;registry inline_label / button-row / skeleton-lines)
micro_case() { run_hook "Write" "$APP_TSX" "content" "import { Truck, Box } from 'lucide-react'
export const A = ({ label, rows }: P) => $2"; "expect_$1" "$3"; }
micro_case silent '<p className="flex items-center gap-2 text-body"><Truck size={16} aria-hidden />今日有 6 筆待出貨訂單</p>' "IL1. 圖示 + 字 gap-2 → silent"
micro_case silent '<div className="flex items-center gap-1">{label}<Truck size={16} /></div>' "IL2. 字 + 圖示 gap-1(字是變數)→ silent"
micro_case silent '<p className="flex items-center gap-2"><span className="size-2 rounded-full bg-error" aria-hidden /><span>付款<strong>失敗</strong></span></p>' "IL3. 色點 + 文字元素 → silent"
micro_case block '<div className="flex items-center gap-2"><Truck size={16} /><Button>匯出</Button></div>' "IL4. 圖示 + 按鈕 → BLOCK"
micro_case block '<div className="flex items-center gap-2"><Truck size={16} /><section>x</section></div>' "IL5. 圖示 + 內容塊 → BLOCK"
micro_case block '<div className="flex items-center gap-3"><Truck size={16} />運送中</div>' "IL6. 12px 不是這一種 → BLOCK"
micro_case block '<div className="flex flex-col items-center gap-2"><Truck size={16} />運送中</div>' "IL7. 直排 → BLOCK"
micro_case block '<div className="flex items-center gap-2"><Truck size={16} /><Box size={16} /></div>' "IL8. 只有圖示沒有字 → BLOCK"
micro_case block '<div className="flex items-center gap-2"><Truck size={16} />{rows.map((r) => <span key={r}>{r}</span>)}</div>' "IL9. 後面是一串 → BLOCK"
micro_case block '<div className="flex items-center gap-2"><Avatar size={24} />運送中</div>' "IL10. 不是圖示 → BLOCK"
micro_case block '<p className="flex items-center gap-2 p-4"><Truck size={16} />運送中</p>' "IL11. 同一個元素混了 p-4 → BLOCK"
for opaque in '{children}' '{actions}' '{renderToolbar()}' '{row.actions}' '{open && children}' '{cards}' '{rows}' '{menu}' '{left}{right}' '{props.left}' '{this.props.right}' '{props?.card}' '{[a, b, c]}' '{open ? [a, b] : label}' '{[a, b].filter(Boolean)}' '{([a, b])}' '{[actions, a][0]}' '{data.map(renderCard)[0]}' '{data.map(renderCard).at(-1)}' '{[<b>x</b>, a].at(0)}'; do
  micro_case block "<div className=\"flex items-center gap-2\"><Truck size={16} />$opaque</div>" "IL12. 圖示 + 看不出畫什麼的 $opaque → BLOCK"
done
micro_case block '<div className="flex items-center gap-2"><Truck size={16} /><a href="/a">A</a><a href="/b">B</a><a href="/c">C</a></div>' "IL13. 圖示 + 三個連結是一排並列 → BLOCK"
for text in '{label}' '{row.name}' '{rows.length} 筆' '{formatDate(row.at)}' '{open ? "展開" : "收合"}' '<span>{label}</span>' \
  "{[user.dept, user.title].filter(Boolean).join(' · ')}" '{[a, b].join(" / ")}' '{([a, b]).join(" / ")}' '{[...new Set(tags)].join("、")}' '{open ? [a, b].join("、") : label}' \
  '{data.map((d) => d.name)[0]}' '{data.map((d) => d.name).at(-1)}' '{data.map((d) => d.name).find(Boolean)}' '{data.map((d) => d.name)?.[0] ?? label}' '{[a, b][step]}' '{["draft", "sent"].includes(state) ? "未完成" : "完成"}' '{[a, b].toString()}' '{[start, end].map(fmt).join(" – ")}' '{Math.max(...data.map((d) => d.count))} 筆' '{user.group}' '{range.left}'; do
  micro_case silent "<div className=\"flex items-center gap-2\"><Truck size={16} />$text</div>" "IL14. 圖示 + 單純文字 $text → silent"
done
# 名字像一串東西,但同一份檔裡的定義寫著一段字 → 放;定義看不出來 → 照名字擋
named_case() { run_hook "Write" "$APP_TSX" "content" "import { Truck } from 'lucide-react'
export const A = ({ data, open }: P) => {
  const $2 = $3
  return <div className=\"flex items-center gap-2\"><Truck size={16} />{$2}</div>
}"; "expect_$1" "IL16. 圖示 + {$2},定義是 $3 → $1"; }
named_case silent right '`${data.length} 筆`'
named_case silent group 'open ? "展開" : "收合"'
named_case silent options '[data.size, data.color].join(" / ")'
named_case block actions 'useSlot("actions")'
named_case block rows 'useRows(data)'
named_case block content 'open ? <b>x</b> : "收合"'
# 名字看不出來時,看同一份檔裡的定義
inline_case() { run_hook "Write" "$APP_TSX" "content" "import { Truck } from 'lucide-react'
export const A = ({ data, renderCard }: P) => {
  const info = $2
  return <div className=\"flex items-center gap-2\"><Truck size={16} />{info}</div>
}"; "expect_$1" "IL15. 圖示 + 變數,定義是 $2 → $1"; }
for made in 'data.map(renderCard)' 'useMemo(() => data.map(renderCard), [data])' 'Array.from({ length: 3 }, renderCard)' '<Badge>3</Badge>' '[a, b]' '[a, b].slice(0, 1)' 'data.map(renderCard)[0]' 'open ? <Badge>3</Badge> : null'; do inline_case block "$made"; done
for made in '"運送中"' 'useMemo(() => formatDate(data.at), [data])' 'useMemo<string>(() => label(data), [data])' 'data.map((d) => d.name).join("、")' 'data.map((d) => d.id).filter(Boolean).length' 'data[0]' '[data.dept, data.title].filter(Boolean).join(" · ")' '[...new Set(data.tags)].join("、")' 'data.map((d) => d.name)[0]' 'open ? "展開" : "收合"' 'open ? <b>x</b> : null'; do inline_case silent "$made"; done
micro_case silent '<div className="flex gap-2"><Button variant="tertiary">存成草稿</Button><Button variant="primary">送出訂單</Button></div>' "BR1. 一排按鈕 gap-2 → silent"
micro_case block '<div className="flex items-center gap-2"><Input aria-label="搜尋訂單" /><Button>篩選</Button><Button>建立訂單</Button></div>' "BR2. 搜尋框與按鈕同一個 gap-2 → BLOCK"
micro_case block '<div className="flex gap-4"><Button>存成草稿</Button><Button>送出訂單</Button></div>' "BR3. 按鈕間 16px → BLOCK"
for opaque in '{children}' '{actions}' '{rows.map(renderAction)}'; do
  micro_case block "<div className=\"flex gap-2\"><Button>存成草稿</Button><Button>送出訂單</Button>$opaque</div>" "BR4. 按鈕 + $opaque → BLOCK"
done
micro_case silent '<div className="flex gap-2"><Button>存成草稿</Button>{open && <Button variant="primary">送出訂單</Button>}</div>' "BR5. 有條件的按鈕 → silent"
for opaque in '{children}' '{rows.map(renderCard)}'; do
  micro_case block "<div className=\"flex flex-col gap-2\">{open && <Skeleton />}$opaque</div>" "SK4. 骨架 + $opaque → BLOCK"
done
micro_case silent '<div role="status" className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>' "SK1. 骨架直排 gap-2 → silent"
micro_case silent '<div className="flex flex-col gap-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>' "SK5. Array.from 的第二個參數畫骨架 → silent"
micro_case block '<div className="flex flex-col gap-2">{Array.from({ length: 5 }, (_, i) => <section key={i}>訂單</section>)}</div>' "SK6. Array.from 畫的是內容塊 → BLOCK"
micro_case block '<div className="flex flex-col gap-2"><Skeleton className="h-8" /><p>訂單</p></div>' "SK2. 骨架混內容 → BLOCK"
micro_case block '<div className="flex flex-col gap-2"><section>A</section><section>B</section></div>' "SK3. 一般內容塊 → BLOCK"
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" \
  ".scroll-hover { padding: 8px; }"
expect_block "N6d. 一般 .css 同一行 padding: 8px → BLOCK"

# BL-713：宣告可跨行，變數或函式僅佔一個值。保留原始行號，不把函式內部當成間距。
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" \
  '.row { padding:
  var(--inset, 12px)
  8px; }'
expect_block "N6e. 換行混用 token 與固定值 → 擋固定值那一行" '3:  8px; }'
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" \
  '.row { gap: 8px calc(var(--extra) + 2px); }'
expect_block "N6f. 寫在函式前的固定值仍擋"
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" \
  '.row { gap: var(--a, 8px) calc(2px + var(--b)); }
   .row::after { content: "sample; padding: 8px;"; }
   @supports (gap: 8px) { .row { margin: auto; } }'
expect_silent "N6g. 函式內部、字串及條件不當宣告"
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" \
  $'.row {\r\n  margin: 8px;\r\n}'
expect_block "N6h. CRLF 仍是內容阻擋，不能變成分類器故障" '2:  margin: 8px;'

# N7. Wrong tool (Read) → silent
run_hook "Read" "$APP_TSX" "content" \
  'const Card = () => <div className="p-4">x</div>;'
expect_silent "N7. tool=Read → silent (only Edit/Write/MultiEdit)"

# N8. Empty content → silent
run_hook "Write" "$APP_TSX" "content" ""
expect_silent "N8. empty content → silent"

# N9. Clean consumer code with NO spacing classes at all → silent
run_hook "Write" "$APP_TSX" "content" \
  'export const Greeting = ({ name }: { name: string }) => <h1 className="text-lg font-semibold text-fg">Hello {name}</h1>;'
expect_silent "N9. clean code, no spacing class → silent"

# N10. node_modules path excluded → silent
run_hook "Write" "/Users/x/my-project/node_modules/@qijenchen/design-system/dist/x.tsx" "content" \
  'const X = () => <div className="p-4">x</div>;'
expect_silent "N10. node_modules path → silent (out of scope)"

# N11. Item/Button-style inline anatomy:the inline formatting context + cross-axis alignment is
#      mechanically sufficient evidence that gap-1/2 is fixed internal geometry, not macro layout.
run_hook "Write" "$APP_TSX" "content" \
  'const Meta = () => <span className="inline-flex items-center gap-1"><Info />Details</span>;'
expect_silent "N11. inline item/control gap-1 with structural evidence → silent"

# N12. A phrasing wrapper using flex (rather than inline-flex) is still bounded inline anatomy.
run_hook "Write" "$APP_TSX" "content" \
  'const Title = () => <span className="flex min-w-0 items-start gap-2"><Icon /><span>Title</span></span>;'
expect_silent "N12. span item-anatomy gap-2 with alignment evidence → silent"

# N13. Homogeneous semantic list rows own their fixed row gap per layoutSpace rule 3 boundary.
run_hook "Write" "$APP_TSX" "content" \
  'const List = () => <ul className="flex flex-col gap-2">{items.map((item) => <li key={item.id}>{item.name}</li>)}</ul>;'
expect_silent "N13. semantic homogeneous list gap-2 → silent"

# N14. Toolbar is a named control context; compact Button geometry is deliberately fixed.
run_hook "Write" "$APP_TSX" "content" \
  'const Toolbar = () => <div role="toolbar" className="flex items-center gap-1"><Button iconOnly /><Button iconOnly /></div>;'
expect_silent "N14. toolbar control gap-1 with role evidence → silent"

# N15. layoutSpace rule 5 permits a tightly grouped horizontal field pair at fixed gap-2. Both
#      the group semantic and two nearby field controls are required.
run_hook "Write" "$APP_TSX" "content" \
  'const Range = () => (
  <fieldset className="flex items-start gap-2">
    <Field label="Start"><Input /></Field>
    <Field label="End"><Input /></Field>
  </fieldset>
);'
expect_silent "N15. grouped horizontal field pair gap-2 (rule 5) → silent"

# ─────────────────────────────────────────────────────────────
# 一排 assist chip(chip.spec.md「一排 assist chip(訊息附件以外)」;user 2026-11-26 決策卡 E2
# 選「A:照附件列同一套寫進 chip 規格,閘放行」)。只放行這一個結構,每一格各有對照組:
#   合法樣本 N18 / N19 綠;手刻 div(P17)、沒寫 role="list"(P18)、間距不是 4(P19)、
#   清單裡不是 assist chip(P20 / P21)仍紅;拿掉放行(P22,同一份 N18 樣本)→ 紅。
# ─────────────────────────────────────────────────────────────

CHIP_ROW_MAPPED='const QuickPrompts = () => (
  <ul role="list" className="flex flex-wrap gap-1">
    {prompts.map((prompt) => (
      <li key={prompt.id}>
        <Chip variant="assist" onClick={() => ask(prompt.text)}>{prompt.text}</Chip>
      </li>
    ))}
  </ul>
);'

# N18. 合法:ul role=list + flex-wrap + gap-1,每顆 li 包 assist chip(map 產生)→ silent
run_hook "Write" "$APP_TSX" "content" "$CHIP_ROW_MAPPED"
expect_silent "N18. 一排 assist chip(ul role=list / li / gap-1,map)→ silent"

# N19. 合法:逐顆寫出、props 跨行、onClick(含 =>)寫在 variant 前面 → silent
run_hook "Write" "$APP_TSX" "content" \
'const QuickPrompts = () => (
  <ul role="list" className="flex flex-wrap gap-1">
    <li>
      <Chip onClick={() => ask("摘要這份報告")} variant="assist">摘要這份報告</Chip>
    </li>
    <li>
      <Chip
        onClick={() => ask("列出待辦事項")}
        variant="assist"
      >
        列出待辦事項
      </Chip>
    </li>
  </ul>
);'
expect_silent "N19. 一排 assist chip(逐顆寫、props 跨行、onClick 在 variant 前)→ silent"

# P17. 手刻 div 排一排 assist chip(沒有語意清單)→ BLOCK
run_hook "Write" "$APP_TSX" "content" \
'const QuickPrompts = () => (
  <div className="flex flex-wrap gap-1">
    {prompts.map((prompt) => (
      <Chip key={prompt.id} variant="assist" onClick={() => ask(prompt.text)}>{prompt.text}</Chip>
    ))}
  </div>
);'
expect_block "P17. 手刻 div 排一排 assist chip → BLOCK"

# P18. ul 沒寫 role="list"(Tailwind 拿掉清單符號後讀屏不當清單念)→ BLOCK
run_hook "Write" "$APP_TSX" "content" "${CHIP_ROW_MAPPED/ role=\"list\"/}"
expect_block "P18. 一排 assist chip 的 ul 沒寫 role=list → BLOCK"

# P19. 間距不是 4(gap-2 = ChipGroup filter 的值,不是附件列的值)→ BLOCK
run_hook "Write" "$APP_TSX" "content" "${CHIP_ROW_MAPPED/gap-1/gap-2}"
expect_block "P19. 一排 assist chip 用 gap-2 → BLOCK"

# P20. 清單裡是 filter Chip(沒寫 variant="assist")→ BLOCK
run_hook "Write" "$APP_TSX" "content" "${CHIP_ROW_MAPPED/ variant=\"assist\"/ value=\"x\"}"
expect_block "P20. 換行清單裡是 filter Chip → BLOCK"

# P21. 換行清單裡不是 Chip(Badge 一排)→ BLOCK
run_hook "Write" "$APP_TSX" "content" \
'const Labels = () => (
  <ul role="list" className="flex flex-wrap gap-1">
    {labels.map((label) => (
      <li key={label.id}><Badge>{label.name}</Badge></li>
    ))}
  </ul>
);'
expect_block "P21. 換行清單裡不是 assist chip(Badge)→ BLOCK"

# P22. 拿掉放行:同一份 N18 合法樣本,consumer corpus 的 registry 把 assist_chip_row 的 item_variant
#      換成不存在的值(等同這條放行不在)→ BLOCK。證明 N18 的綠來自這條放行,不是別條規則順手放過。
CHIP_ROW_OFF_CORPUS="$TMP_DIR/chip-row-off-corpus"
mkdir -p "$CHIP_ROW_OFF_CORPUS/references"
python3 - "$SCRIPT_DIR/../../../src/tokens/utility-registry.json" "$CHIP_ROW_OFF_CORPUS/references/utility-registry.json" <<'PY'
import json, sys
registry = json.load(open(sys.argv[1], encoding="utf-8"))
registry["spacing"]["canonical_micro_geometry"]["assist_chip_row"]["item_variant"] = "lane-removed"
json.dump(registry, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
GOVERNANCE_CORPUS_ROOT="$CHIP_ROW_OFF_CORPUS" run_hook "Write" "$APP_TSX" "content" "$CHIP_ROW_MAPPED"
expect_block "P22. 拿掉 assist_chip_row 放行 → 同一份合法樣本 BLOCK"

# ─────────────────────────────────────────────────────────────
# 幻覺 token:白名單從 layoutSpace.css 現讀(寫死 loose|tight|bottom 會漏掉之後新增的 tier)
# ─────────────────────────────────────────────────────────────

# P13. 錨例 2026-07-08 WM:自創 --layout-space-distant(css 沒宣告)→ BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'const Detail = () => <div className="flex flex-col gap-[var(--layout-space-distant)]">內容</div>;'
expect_block "P13. 幻覺 token --layout-space-distant → BLOCK" "幻覺 layout-space token"

# P14. 同一行有一顆合法 token,不得把同行的幻覺 token 一起放掉(逐個 var() 判,不逐行判)→ BLOCK
run_hook "Write" "$APP_TSX" "content" \
  'const Detail = () => <div className="p-[var(--layout-space-loose)] gap-[var(--layout-space-distant)]">內容</div>;'
expect_block "P14. 合法 loose 與幻覺 distant 同一行 → BLOCK" "幻覺 layout-space token"

# N16. --layout-space-viewport-inset 是 layoutSpace.css 宣告的 token(寫死三顆的舊白名單會誤擋)→ silent
run_hook "Write" "$APP_TSX" "content" \
  'const Shell = () => <div className="p-[var(--layout-space-viewport-inset)]">內容</div>;'
expect_silent "N16. layoutSpace.css 宣告的 viewport-inset → silent"

# consumer 端:corpus 是 fork 分發的那一份(只有 references/,沒有 DS 原始碼),
# 改讀已安裝套件裡發布的同一份 layoutSpace.css(package.json files 含 src/**/*.css)
CONSUMER_CORPUS="$TMP_DIR/consumer-corpus"
CONSUMER_PROJECT="$TMP_DIR/consumer-project"
mkdir -p "$CONSUMER_CORPUS/references" "$CONSUMER_PROJECT/node_modules/@qijenchen/design-system/src/tokens/layoutSpace" "$CONSUMER_PROJECT/.claude/logs"
cp "$SCRIPT_DIR/../../../src/tokens/utility-registry.json" "$CONSUMER_CORPUS/references/utility-registry.json"
cp "$SCRIPT_DIR/../../../src/tokens/layoutSpace/layoutSpace.css" \
  "$CONSUMER_PROJECT/node_modules/@qijenchen/design-system/src/tokens/layoutSpace/layoutSpace.css"

# N17. consumer:node_modules 裡的 layoutSpace.css 宣告了 viewport-inset → silent
GOVERNANCE_CORPUS_ROOT="$CONSUMER_CORPUS" GOVERNANCE_PROJECT_DIR="$CONSUMER_PROJECT" run_hook "Write" "$APP_TSX" "content" \
  'const Shell = () => <div className="p-[var(--layout-space-viewport-inset)]">內容</div>;'
expect_silent "N17. consumer 讀 node_modules 的 layoutSpace.css,viewport-inset → silent"

# P15. consumer:同一份 css 下,自創 distant 仍 → BLOCK(讀到白名單不等於全放行)
GOVERNANCE_CORPUS_ROOT="$CONSUMER_CORPUS" GOVERNANCE_PROJECT_DIR="$CONSUMER_PROJECT" run_hook "Write" "$APP_TSX" "content" \
  'const Detail = () => <div className="gap-[var(--layout-space-distant)]">內容</div>;'
expect_block "P15. consumer 讀 node_modules 的 css,distant → BLOCK" "幻覺 layout-space token"

# P16. 兩處都讀不到 layoutSpace.css → 儀器失效(exit 70),不准默默放行
rm -rf "$CONSUMER_PROJECT/node_modules"
GOVERNANCE_CORPUS_ROOT="$CONSUMER_CORPUS" GOVERNANCE_PROJECT_DIR="$CONSUMER_PROJECT" run_hook "Write" "$APP_TSX" "content" \
  'const Shell = () => <div className="p-[var(--layout-space-viewport-inset)]">內容</div>;'
if [ "$EXIT" = "70" ] && echo "$STDERR_TEXT" | grep -qF "layout-space token SSOT unavailable"; then
  echo "  PASS  P16. 讀不到 layoutSpace.css → GOVERNANCE_INTEGRITY exit 70"; PASS=$((PASS+1))
else
  echo "  FAIL  P16. 讀不到 layoutSpace.css(expected exit=70 + integrity message, got exit=$EXIT)"
  echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - P16. 讀不到 layoutSpace.css"
fi

# ── E16 + E14 (1)(2026-11-27):註解不是程式 —— 掃遮罩後的內容,豁免標記仍對原文判 ──
# M1. 行尾註解提到 p-4 → 放行(舊實作逐行掃整段:紅)
run_hook "Write" "$APP_TSX" "content" \
  'export const Card = () => <div className="flex">內容</div>; // 以前是 p-4,已改 token'
expect_silent "M1. 行尾 // 註解裡的 p-4 不算 → silent"
# M2. JSX 註解 {/* gap-2 … */} → 放行
run_hook "Write" "$APP_TSX" "content" \
  'const A = () => <section className="flex">{/* 這裡不要用 gap-2,改用 token */}<span>x</span></section>;'
expect_silent "M2. {/* … */} 裡的 gap-2 不算 → silent"
# M3. 同一行程式真的寫 p-4、只是行尾也有說明 → 照擋(遮罩不吃程式)
run_hook "Write" "$APP_TSX" "content" \
  'export const Card = () => <div className="p-4">內容</div>; // 卡片內距'
expect_block "M3. 程式裡的 p-4 + 行尾一般註解 → BLOCK"
# M4. 同行豁免標記(本身是註解、遮罩後被抹掉)仍對原文判 → 放行
run_hook "Write" "$APP_TSX" "content" \
  'export const Card = () => <div className="p-4">內容</div>; // @layout-space-magic-ok: 第三方嵌入框固定內距'
expect_silent "M4. 同行 @layout-space-magic-ok 仍有效 → silent"
# M5. 字串裡的 https:// 不當註解起點(否則同一行後面的 p-4 會被遮掉 = 漏判)
run_hook "Write" "$APP_TSX" "content" \
  'export const L = () => <a href="https://example.com" className="p-4">x</a>;'
expect_block "M5. href 裡的 // 不是註解,後面的 p-4 照擋 → BLOCK"
# ── 字串先跳過再認註解(2026-11-27 h26 規格核對 + r72):151 的遮罩把字串裡的 /* 或 " // " 當註解開頭 ──
# M7. accept="image/*" 之後的 p-4,再後面有 {/* */} → 照擋(151:從 image/* 一路遮到 */,p-4 漏判)
run_hook "Write" "$APP_TSX" "content" \
  'export const U = () => (
  <div>
    <FileUpload accept="image/*" />
    <div className="p-4">內容</div>
    {/* 附註 */}
  </div>
);'
expect_block "M7. 字串裡的 /* 不是註解開頭,後面的 p-4 照擋 → BLOCK"
# M8. 字串裡的 " // " 之後同一行的 p-4 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'export const C = () => <div title="上一步 // 下一步" className="p-4">內容</div>;'
expect_block "M8. 字串裡的 // 不是註解開頭,同一行的 p-4 照擋 → BLOCK"
# M9. 反引號字串裡的 /*(跨行)之後的 p-4,再後面有真註解 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const glob = `assets/*`
export const G = () => <div className="p-4">{glob}</div>; /* 檔案清單 */'
expect_block "M9. 反引號字串裡的 /* 不是註解開頭 → BLOCK"
# M10. 字串之後的真註解照遮:字串裡有 //,同一行的 // 註解寫 gap-2 → 放行
run_hook "Write" "$APP_TSX" "content" \
  'const home = "https://example.com // 首頁"; // 這裡以前寫 gap-2
export const H = () => <a href={home} className="flex">首頁</a>;'
expect_silent "M10. 字串後面的 // 註解照遮 → silent"
# M11. JSX 文字裡的 Don'"'"'t 不當字串開頭,後面的 {/* … */} 照遮 → 放行
run_hook "Write" "$APP_TSX" "content" \
  'export const D = () => <p>Don'"'"'t mix them {/* 不要寫 gap-2 */} up</p>;'
expect_silent "M11. JSX 文字的撇號不吃掉後面的註解 → silent"

# ── H2 + H3 + H4(2026-11-27):規格登記的寫法(utility-registry canonical_micro_geometry.spec_registered_patterns)──
# 三種規格寫法放行(舊分類器:三格全紅 —— 對照組在交接紀錄);反例照擋。
# S1. 檔案清單:flex flex-col gap-2,鄰近 .map( 產出 <FileItem(file-item.spec.md「List wrapper 本身不加視覺」)
run_hook "Write" "$APP_TSX" "content" \
  'const Attachments = () => (
  <div className="flex flex-col gap-2">
    {files.map((f) => <FileItem key={f.id} mode="rich" name={f.name} />)}
  </div>
);'
expect_silent "S1. FileItem 清單 flex-col gap-2(規格寫法)→ silent"
# S1b. compact 清單 gap-1 同一筆登記
run_hook "Write" "$APP_TSX" "content" \
  'const Attachments = () => (
  <div className="flex flex-col gap-1">
    {files.map((f) => <FileItem key={f.id} mode="compact" name={f.name} />)}
  </div>
);'
expect_silent "S1b. FileItem 清單 flex-col gap-1(規格寫法)→ silent"
# S2. 頁面列表列:flex items-start gap-3 + 左右 loose,鄰近頭像 / Item 零件(item-anatomy.spec.md「頁面列表」)
# (2026-12-10 清單列一包:規格的上下留白改成消費 ROW_TEXT_PADDING,不寫死;這一組正反例不帶 py-3,否則反例會因為 py-3 本身被擋,對照組就失效)
run_hook "Write" "$APP_TSX" "content" \
  'const MemberRow = ({ member }) => (
  <div className="flex items-start gap-3 px-[var(--layout-space-loose)]">
    <Avatar src={member.photo} alt={member.name} size={32} />
    <ItemContent label={member.name} description={member.role} mode="reading" />
  </div>
);'
expect_silent "S2. 頁面列表列 gap-3 + 左右 loose + Avatar / ItemContent → silent"
# S2b. 頁面列表列放在已有左右留白的容器裡(DialogBody):左右 0 → flex items-start gap-3(item-anatomy.spec.md「頁面列表」padding-x 那一列;2026-12-09)
run_hook "Write" "$APP_TSX" "content" \
  'const ShareMembers = () => (
  <Dialog open>
    <DialogContent>
      <DialogBody>
        <ul className="flex flex-col">
          {members.map((m) => (
            <li key={m.id} className="flex items-start gap-3">
              <ItemAvatar mode="block" src={m.photo} alt={m.name} />
              <ItemContent className="flex-1" label={m.name} description={m.role} />
            </li>
          ))}
        </ul>
      </DialogBody>
    </DialogContent>
  </Dialog>
);'
expect_silent "S2b. DialogBody 裡的頁面列表列 gap-3(左右 0)+ ItemAvatar / ItemContent → silent"
# X2b. 反例:同一列不在 DialogBody / SheetBody / SurfaceBody 裡(頁面上自己一份清單,左右要 loose)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Members = () => (
  <section>
    <ul className="flex flex-col">
      {members.map((m) => (
        <li key={m.id} className="flex items-start gap-3">
          <ItemAvatar mode="block" src={m.photo} alt={m.name} />
          <ItemContent className="flex-1" label={m.name} description={m.role} />
        </li>
      ))}
    </ul>
  </section>
);'
expect_block "X2b. 不在浮層主體裡的 gap-3 列(少了左右 loose)→ BLOCK"
# X2c. 反例:在 DialogBody 裡,但沒有頭像也沒有 Item 零件的 gap-3 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Notes = () => (
  <DialogBody>
    <div className="flex items-start gap-3">
      <Info size={16} />
      <span>本週五 22:00 系統維護</span>
    </div>
  </DialogBody>
);'
expect_block "X2c. DialogBody 裡沒有頭像 / Item 零件的 gap-3 → BLOCK"
# S3. 浮層清單外框:role=list + flex flex-col py-2,在 DialogBody 底下(overlay-surface.spec.md「List-as-region」)
run_hook "Write" "$APP_TSX" "content" \
  'const Members = () => (
  <Dialog open>
    <DialogContent>
      <DialogBody className="!px-0 !pt-0 !pb-0">
        <div role="list" className="flex flex-col py-2">
          {members.map((m) => <MemberRow key={m.id} member={m} />)}
        </div>
      </DialogBody>
    </DialogContent>
  </Dialog>
);'
expect_silent "S3. DialogBody 裡 role=list flex-col py-2 → silent"
# S3b. <ul> + data-layout-region 在 SheetBody 底下
run_hook "Write" "$APP_TSX" "content" \
  'const Recent = () => (
  <SheetBody>
    <ul data-layout-region="unbounded" className="flex flex-col py-2">
      {projects.map((p) => <li key={p.id}>{p.name}</li>)}
    </ul>
  </SheetBody>
);'
expect_silent "S3b. SheetBody 裡 ul flex-col py-2 → silent"
# S3c–S3h(BL-311):規格自己的正例餵進來不該被擋;旁邊的反例照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Members = () => (
  <DialogBody className="!px-0">
    <div data-layout-region="unbounded" className="py-2">{members.map((m) => <MemberRow key={m.id} member={m} />)}</div>
  </DialogBody>
);'
expect_silent "S3c. overlay-surface.spec 的清單外框(沒寫 flex)→ silent"
run_hook "Write" "$APP_TSX" "content" \
  'const Members = () => (
  <DialogBody>
    <div className="py-2">{members.map((m) => <MemberRow key={m.id} member={m} />)}</div>
  </DialogBody>
);'
expect_block "X3c. DialogBody 裡沒標清單的 py-2 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const Spaces = () => (
  <DropdownMenuContent>
    <ScrollArea className="max-h-60">
      <div className="py-2">{spaces.map((space) => <DropdownMenuItem key={space.id}>{space.name}</DropdownMenuItem>)}</div>
    </ScrollArea>
  </DropdownMenuContent>
);'
expect_silent "S3d. dropdown-menu.spec 自己捲的那一串 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const Notes = () => (
  <ScrollArea>
    <div className="py-2">{notes.map((note) => <p key={note.id}>{note.text}</p>)}</div>
  </ScrollArea>
);'
expect_block "X3d. ScrollArea 裡不是選單項目的 py-2 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const Title = () => (
  <div className="flex items-center gap-2">
    <span>文件</span>
    <Badge count={12} variant="low" />
  </div>
);'
expect_silent "S3e. badge.spec 名稱 + 計數 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const State = () => (
  <div className="flex items-center gap-2">
    <Badge dot variant="critical" aria-label="同步失敗" />
    <span>同步失敗</span>
  </div>
);'
expect_silent "S3f. badge.spec 狀態點 + 描述 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const Title = () => (
  <div className="flex items-center gap-2">
    <Badge count={12} />
    <Button>匯出</Button>
  </div>
);'
expect_block "X3e. Badge 旁邊是按鈕 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const Row = () => (
  <div className="flex items-start gap-2">
    <ItemPrefix>
      <FileText size={16} />
    </ItemPrefix>
    <span className="min-w-0 flex-1 truncate">{label}</span>
  </div>
);'
expect_silent "S3g. item-anatomy.spec 前綴格 + 名稱 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const Row = () => (
  <div className="flex items-start gap-2">
    <ItemPrefix><FileText size={16} /></ItemPrefix>
    <ProjectCard project={project} />
  </div>
);'
expect_block "X3g. 前綴格旁邊是一整塊卡片 → BLOCK"
# ── 規格的正例餵進來不該被擋(2026-12-22):輸入元件並排、Popover 裡的清單、只開對話框的搜尋框 ──
# D. 欄位並排直接放 DS 輸入元件(field_control_elements;名單由 token-twin-invariant 對 field-controls.spec.md)
for control in Input NumberInput DatePicker DatePicker.Range Select Combobox LinkInput TimePicker Textarea PeoplePicker; do
  run_hook "Write" "$APP_TSX" "content" "const Period = () => (
  <div role=\"group\" aria-label=\"時段\" className=\"flex gap-2\">
    <$control aria-label=\"開始\" />
    <$control aria-label=\"結束\" />
  </div>
);"
  expect_silent "N1. 群組裡兩個 $control 並排 gap-2 → silent"
done
run_hook "Write" "$APP_TSX" "content" \
  'const P = () => (
  <fieldset className="flex gap-4">
    <TimePicker aria-label="開始" />
    <TimePicker aria-label="結束" />
  </fieldset>
);'
expect_silent "N2. fieldset 裡兩個 TimePicker gap-4 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const P = () => (
  <div className="flex gap-2">
    <Input aria-label="開始" />
    <Input aria-label="結束" />
  </div>
);'
expect_block "NX1. 兩個 Input 沒有群組語意 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const P = () => (
  <div role="group" className="flex gap-2">
    <Input aria-label="搜尋" />
    <Button>匯出</Button>
  </div>
);'
expect_block "NX2. 群組裡一個 Input 配按鈕 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const P = () => (
  <div role="group" className="flex gap-2">
    <Slider aria-label="音量" />
    <Slider aria-label="亮度" />
  </div>
);'
expect_block "NX3. 群組裡兩個 Slider(不是輸入框) → BLOCK"
# B. Popover 主體跟 Dialog / Sheet 同一條
run_hook "Write" "$APP_TSX" "content" \
  'const M = () => (
  <PopoverBody className="!px-0">
    <div data-layout-region="unbounded" className="py-2">{members.map((m) => <MemberRow key={m.id} member={m} />)}</div>
  </PopoverBody>
);'
expect_silent "N3. PopoverBody 裡標了 unbounded 的清單 py-2 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const M = () => (
  <PopoverBody className="!px-0">
    <div className="py-2">{members.map((m) => <MemberRow key={m.id} member={m} />)}</div>
  </PopoverBody>
);'
expect_block "NX4. PopoverBody 裡沒標清單的 py-2 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const M = () => (
  <PopoverBody>
    <div className="flex items-center gap-3">
      <ItemAvatar mode="block" alt="小林" />
      <ItemContent mode="scanning" label="小林" description="北區" />
    </div>
  </PopoverBody>
);'
expect_silent "N4. PopoverBody 裡的零件列 gap-3 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const M = () => (
  <PopoverBody className="!px-0">
    <div className="flex items-center gap-3">
      <ItemAvatar mode="block" alt="小林" />
      <ItemContent mode="scanning" label="小林" description="北區" />
    </div>
  </PopoverBody>
);'
expect_block "NX5. PopoverBody 撤掉左右內距、列又沒給 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const M = () => (
  <PopoverContent>
    <div className="flex items-center gap-3">
      <ItemAvatar mode="block" alt="小林" />
      <ItemContent mode="scanning" label="小林" description="北區" />
    </div>
  </PopoverContent>
);'
expect_block "NX6. PopoverContent 裡沒有主體的零件列 → BLOCK"
# C. 只開對話框的搜尋框(action-bar.spec.md「例外」)
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_silent "N5. 開對話框的搜尋框 + 按鈕 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <div className="min-w-40 max-w-xs flex-1"><Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} /></div>
    <Button>問答</Button>
  </div>
);'
expect_silent "N6. 同上,外面包一層管寬度 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <SidebarInput data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_silent "N7. SidebarInput 同一條 → silent"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX7. 沒寫 data-opens-dialog → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input readOnly aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX8. 用 readOnly 代替 data-opens-dialog → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX9. 沒寫 aria-haspopup → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value="發票" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX10. 框裡有字 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value={query} aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX11. 值是變數 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" {...rest} onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX12. 展開屬性可能蓋掉記號 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX13. 兩個都是搜尋框 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex items-center gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Input aria-label="篩選" />
    <Button>問答</Button>
  </div>
);'
expect_block "NX14. 旁邊多一個可打字的欄位 → BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex flex-col gap-2">
    <Input data-opens-dialog="" aria-haspopup="dialog" value="" aria-label="搜尋文件" onClick={open} />
    <Button>問答</Button>
  </div>
);'
expect_block "NX15. 直排 → BLOCK"
# X1. 反例:沒有 FileItem 的 flex-col gap-2 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Cards = () => (
  <div className="flex flex-col gap-2">
    {cards.map((c) => <ProjectCard key={c.id} card={c} />)}
  </div>
);'
expect_block "X1. 沒有 FileItem 的 flex-col gap-2 → BLOCK"
# X2. 反例:沒有頭像也沒有 Item 零件的 gap-3 + 左右 loose → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Notice = () => (
  <div className="flex items-start gap-3 px-[var(--layout-space-loose)]">
    <Info size={16} />
    <span>本週五 22:00 系統維護</span>
  </div>
);'
expect_block "X2. 沒有頭像 / Item 零件的 gap-3 + 左右 loose → BLOCK"
# X3. 反例:不在浮層主體裡的 py-2 清單 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Members = () => (
  <section>
    <div role="list" className="flex flex-col py-2">
      {members.map((m) => <MemberRow key={m.id} member={m} />)}
    </div>
  </section>
);'
expect_block "X3. 不在 DialogBody / SheetBody / SurfaceBody 裡的 py-2 清單 → BLOCK"
# X3b. 反例:DialogBody 已經關掉,後面那份清單不在它底下 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Page = () => (
  <>
    <DialogBody>摘要</DialogBody>
    <div role="list" className="flex flex-col py-2">
      {members.map((m) => <MemberRow key={m.id} member={m} />)}
    </div>
  </>
);'
expect_block "X3b. DialogBody 已關閉後的 py-2 清單 → BLOCK"
# X4. 反例:規格組合多帶一個 magic(mb-4)→ 整組對不上 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const MemberRow = ({ member }) => (
  <div className="flex items-start gap-3 px-[var(--layout-space-loose)] mb-4">
    <Avatar src={member.photo} alt={member.name} size={32} />
    <ItemContent label={member.name} mode="reading" />
  </div>
);'
expect_block "X4. 頁面列表列多帶 mb-4 → BLOCK"
# X5. 反例:FileItem 清單換成 gap-3(不在登記的 gap-1 / gap-2)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Attachments = () => (
  <div className="flex flex-col gap-3">
    {files.map((f) => <FileItem key={f.id} name={f.name} />)}
  </div>
);'
expect_block "X5. FileItem 清單 gap-3(未登記)→ BLOCK"

# ── H26(2026-11-27):layoutSpace 規則 3「標題塊」—— 標題字列 → 它標示的有框內容 = 8(utility-registry title_block)──
# 三種寫法放行(改前分類器:三格全紅 —— 交接紀錄);缺標題 / 底下不是有框內容 / 不是 8 / 有框按鈕的標題列 /
# 夾了工具列 / .map( 產生好幾個 照擋;T9 拿掉放行 → 同一份 T1 樣本紅(證明 T1 的綠來自這一條)。
TITLE_BLOCK_GAP='const Statuses = () => (
  <section className="flex flex-col gap-2">
    <h3 className="text-h6 font-medium">Statuses</h3>
    <DataTable columns={statusColumns} data={statuses} />
  </section>
);'
# T1. 標題與表同包一層 flex flex-col gap-2 → 放行
run_hook "Write" "$APP_TSX" "content" "$TITLE_BLOCK_GAP"
expect_silent "T1. 標題塊:flex-col gap-2 [標題, DataTable] → silent"
# T2. 標題列(右邊無框小圖示鈕)上的 mb-2,下一個兄弟是表 → 放行
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <>
    <div className="flex items-start justify-between mb-2">
      <h3 className="text-h6 font-medium">Statuses</h3>
      <Button size="xs" iconOnly variant="text" aria-label="新增狀態"><Plus /></Button>
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </>
);'
expect_silent "T2. 標題塊:無框按鈕的標題列 mb-2 → DataTable → silent"
# T3. 有框內容(一組選項卡)上的 mt-2,className 寫在開標籤的下一行,上一個兄弟是標題 → 放行
run_hook "Write" "$APP_TSX" "content" \
  'const Channels = () => (
  <div>
    <h4 className="text-h6 font-medium">Channels</h4>
    <div
      role="radiogroup"
      className="mt-2 grid grid-cols-3 gap-[var(--layout-space-tight)]"
    >
      <label className="border border-border rounded-md">Email</label>
      <label className="border border-border rounded-md">Push</label>
    </div>
  </div>
);'
expect_silent "T3. 標題塊:標題 → 選項卡群組 mt-2(className 換行)→ silent"
# T4. 標題 → 搜尋列(role=search):mb-2 → 放行(搜尋列 → 表是 tight token,不是 8)
run_hook "Write" "$APP_TSX" "content" \
  'const Priorities = () => (
  <>
    <h3 className="text-h6 font-medium mb-2">Priorities</h3>
    <div role="search" className="flex items-center gap-[var(--layout-space-tight)]">
      <Input size="sm" placeholder="搜尋優先順序" />
    </div>
    <DataTable className="mt-[var(--layout-space-tight)]" columns={priorityColumns} data={priorities} />
  </>
);'
expect_silent "T4. 標題塊:標題 mb-2 → 搜尋列 → (tight)表 → silent"
# TX1. 缺標題(上面是一段說明文字)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <section className="flex flex-col gap-2">
    <p>狀態會出現在任務卡片上</p>
    <DataTable columns={statusColumns} data={statuses} />
  </section>
);'
expect_block "TX1. 標題塊:缺標題 → BLOCK"
# TX2. 底下不是有框內容(一段文字)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <>
    <h3 className="text-h6 font-medium mb-2">Statuses</h3>
    <p>還沒有任何狀態</p>
  </>
);'
expect_block "TX2. 標題塊:底下不是有框內容 → BLOCK"
# TX3. 數值不是 8(gap-3)→ 照擋
run_hook "Write" "$APP_TSX" "content" "${TITLE_BLOCK_GAP/gap-2/gap-3}"
expect_block "TX3. 標題塊:gap-3(不是 8)→ BLOCK"
# TX4. 標題列放有框按鈕(沒寫 variant=\"text\")= 有框控件列 → 應是 tight,mb-2 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <>
    <div className="flex items-start justify-between mb-2">
      <h3 className="text-h6 font-medium">Statuses</h3>
      <Button size="sm" variant="secondary">新增狀態</Button>
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </>
);'
expect_block "TX4. 標題塊:有框按鈕的標題列 mb-2 → BLOCK"
# TX5. 同一層夾了工具列(標題、工具列、表三個):工具列 → 表應是 tight,整層 gap-2 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <section className="flex flex-col gap-2">
    <h3 className="text-h6 font-medium">Statuses</h3>
    <div role="toolbar" className="flex items-center"><Input size="sm" /></div>
    <DataTable columns={statusColumns} data={statuses} />
  </section>
);'
expect_block "TX5. 標題塊:同層夾工具列(三個子元素)→ BLOCK"
# TX6. .map( 產生好幾張有框卡(標題描述的是好幾個東西)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Projects = () => (
  <section className="flex flex-col gap-2">
    <h3 className="text-h6 font-medium">Projects</h3>
    {projects.map((p) => <article key={p.id} className="border rounded-md">{p.name}</article>)}
  </section>
);'
expect_block "TX6. 標題塊:.map( 產生的好幾張卡 → BLOCK"
# TX7. 同一行多帶別的寫死間距(p-4)→ 照擋
run_hook "Write" "$APP_TSX" "content" "${TITLE_BLOCK_GAP/gap-2/gap-2 p-4}"
expect_block "TX7. 標題塊:同行多帶 p-4 → BLOCK"
# TX8. 擋下時的訊息要講 JSX 裡怎麼寫豁免
run_hook "Write" "$APP_TSX" "content" "${TITLE_BLOCK_GAP/gap-2/gap-3}"
expect_block "TX8. 擋下訊息含 JSX 的豁免寫法" '{/* @layout-space-magic-ok:'
# T5. 整塊寫在同一行(同一行有三個開標籤,只有帶 gap-2 的那一層算)→ 放行
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => <section className="flex flex-col gap-2"><h3 className="text-h6">Statuses</h3><DataTable columns={statusColumns} data={statuses} /></section>;'
expect_silent "T5. 標題塊寫在同一行 → silent"
# TX9. 標題列裡放了搜尋框(有框的控件)= 有框控件列 → 應是 tight,mb-2 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <>
    <div className="flex items-center justify-between mb-2">
      <h3 className="text-h6 font-medium">Statuses</h3>
      <Input size="sm" placeholder="搜尋狀態" />
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </>
);'
expect_block "TX9. 標題塊:標題列裡有搜尋框 mb-2 → BLOCK"
# TX10. 同一行兩層都帶 gap-2,只有內層是標題塊 → 外層仍是版面間距,照擋
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => <div className="flex flex-col gap-2"><section className="flex flex-col gap-2"><h3 className="text-h6">Statuses</h3><DataTable columns={statusColumns} data={statuses} /></section><p>說明</p></div>;'
expect_block "TX10. 同一行外層的 gap-2 不是標題塊 → BLOCK"
# ── 規格核對對抗樣本(2026-11-27 h26 第一輪 P1 / P2 / P4 / P18–P22):標題列改白名單、有框內容只看元素本身 ──
# TX11(P1). 整段內容(標題 + 說明 + 清單)當成標題列,mb-2 → 表 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <>
    <section className="mb-2">
      <h3 className="text-h6">Members</h3>
      <p>團隊成員與他們的角色</p>
      <ul>
        <li>Alice</li>
        <li>Bob</li>
      </ul>
    </section>
    <DataTable columns={memberColumns} data={members} />
  </>
);'
expect_block "TX11. 整段內容(h3 + p + ul)不是標題列 → BLOCK"
# TX12(P2). flex-col gap-2 包 [整段內容, 表] → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <div className="flex flex-col gap-2">
    <section>
      <h3 className="text-h6">Members</h3>
      <p>團隊成員</p>
      <ul><li>Alice</li><li>Bob</li></ul>
    </section>
    <DataTable columns={memberColumns} data={members} />
  </div>
);'
expect_block "TX12. gap-2 [整段內容, 表] → BLOCK"
# TX13(P4). 容器只有第一個子元素帶 border(容器本身不是有框內容)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <>
    <h3 className="text-h6 mb-2">Projects</h3>
    <div className="flex flex-col">
      <div className="border rounded">Website redesign</div>
      <p>其他說明文字</p>
    </div>
  </>
);'
expect_block "TX13. 只有第一個子元素帶 border 的容器 → BLOCK"
# TX14(P18). TX6 的 .map( 有框卡外面多包一層 div → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Projects = () => (
  <>
    <h3 className="text-h6 mb-2">Projects</h3>
    <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
      {projects.map((p) => <article key={p.id} className="border rounded-md">{p.name}</article>)}
    </div>
  </>
);'
expect_block "TX14. div 包 .map( 產生的好幾張有框卡 → BLOCK"
# TX15–TX17(P19 / P20 / P21). 標題列裡放有框控件(TimePicker / PeoplePicker / Chip)= 有框控件列 → 照擋
for CTRL in '<TimePicker size="sm" />' '<PeoplePicker size="sm" />' '<Chip variant="filter">只看我的</Chip>'; do
  run_hook "Write" "$APP_TSX" "content" \
    "const S = () => (
  <>
    <div className=\"flex justify-between mb-2\">
      <h3 className=\"text-h6\">Shifts</h3>
      $CTRL
    </div>
    <DataTable columns={shiftColumns} data={shifts} />
  </>
);"
  expect_block "TX15–17. 標題列裡有 ${CTRL%% *} → BLOCK"
done
# TX18(P8). 標題列裡放 ToggleGroup(白名單外的元件)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <>
    <div className="flex justify-between mb-2">
      <h3 className="text-h6">Statuses</h3>
      <ToggleGroup type="single"><ToggleGroupItem value="a">全部</ToggleGroupItem></ToggleGroup>
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </>
);'
expect_block "TX18. 標題列裡有 ToggleGroup → BLOCK"
# TX19(P22). 標題 mb-2 + 表 mt-2 疊成 16 → 照擋(同一段只由一邊給)
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <>
    <h3 className="text-h6 mb-2">Statuses</h3>
    <DataTable className="mt-2" columns={statusColumns} data={statuses} />
  </>
);'
expect_block "TX19. mb-2 + mt-2 疊成 16 → BLOCK"
# T6. 白名單內:標題 + ⓘ(Tooltip 包無框 Button)+ 連結樣式按鈕,mb-2 → 表 → 放行
run_hook "Write" "$APP_TSX" "content" \
  'const S = () => (
  <>
    <div className="flex items-start gap-[var(--layout-space-tight)] mb-2">
      <h3 className="text-h6 font-medium">Statuses</h3>
      <Tooltip>
        <TooltipTrigger asChild><Button size="xs" iconOnly variant="text" startIcon={Info} aria-label="說明" /></TooltipTrigger>
        <TooltipContent>狀態會出現在任務卡片上</TooltipContent>
      </Tooltip>
      <Button size="xs" variant="link">管理</Button>
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </>
);'
expect_silent "T6. 標題列白名單(ⓘ + 連結樣式按鈕)mb-2 → silent"
# T9. 拿掉放行:consumer corpus 的 registry 把 title_block 的 bordered_components 換成不存在的元件 → 同一份 T1 樣本 BLOCK
TITLE_OFF_CORPUS="$TMP_DIR/title-block-off-corpus"
mkdir -p "$TITLE_OFF_CORPUS/references"
python3 - "$SCRIPT_DIR/../../../src/tokens/utility-registry.json" "$TITLE_OFF_CORPUS/references/utility-registry.json" <<'PY'
import json, sys
registry = json.load(open(sys.argv[1], encoding="utf-8"))
registry["spacing"]["canonical_micro_geometry"]["title_block"]["bordered_components"] = ["LaneRemoved"]
registry["spacing"]["canonical_micro_geometry"]["title_block"]["bordered_component_frame_props"] = [
    {"component": "LaneRemoved", "prop": "flush", "frame_when": False, "source": "test"}
]
json.dump(registry, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
GOVERNANCE_CORPUS_ROOT="$TITLE_OFF_CORPUS" run_hook "Write" "$APP_TSX" "content" "$TITLE_BLOCK_GAP"
expect_block "T9. 拿掉 title_block 的 DataTable → 同一份 T1 樣本 BLOCK"

# ── BL-036(2026-11-29,workspace 0.1.0-beta.154 回報 C2):標題列白名單漏網 ——
# DS 自己的 ⓘ 元件 InfoTooltip、沒寫 variant 的 iconOnly 鈕(Button 解析成 text)、標題列裡一層不帶框的分組、
# 不貼邊的 Calendar(格子區有框)。改前分類器:WS1 / WS2 / T10–T13 全紅(WS2 第 2、3 行都擋)。
# WS1 = workspace 回報的最小重現逐字(`…` 照原文);WS2 = 同一段照一般排版換行。
WS_C2_VERBATIM='<section className="flex flex-col gap-2"><div className="flex items-center gap-1"><h4>Done</h4><InfoTooltip info="…" /><span className="flex-1" /><Button variant="text" size="xs" iconOnly startIcon={Plus} aria-label="Add" /></div><DataTable … /></section>'
run_hook "Write" "$APP_TSX" "content" "$WS_C2_VERBATIM"
expect_silent "WS1. workspace C2 最小重現(逐字,同一行)→ silent"
WS_C2_MULTI='const StatusesTab = () => (
  <section className="flex flex-col gap-2">
    <div className="flex items-center gap-1">
      <h4>Done</h4>
      <InfoTooltip info="完成的狀態不會出現在看板上" />
      <span className="flex-1" />
      <Button variant="text" size="xs" iconOnly startIcon={Plus} aria-label="Add" />
    </div>
    <DataTable columns={statusColumns} data={doneStatuses} />
  </section>
);'
run_hook "Write" "$APP_TSX" "content" "$WS_C2_MULTI"
expect_silent "WS2. workspace C2(換行排版;標題列自己的 gap-1 = 標題 ↔ ⓘ 列內微距)→ silent"
# T10. 標題 + InfoTooltip,標題列 mb-2 → 表 → 放行
T10_INFO='const Fields = () => (
  <>
    <div className="flex items-center gap-1 mb-2">
      <h3 className="text-h6 font-medium">Custom fields</h3>
      <InfoTooltip info="自訂欄位會出現在每一張任務卡片上" />
    </div>
    <DataTable columns={fieldColumns} data={fields} />
  </>
);'
run_hook "Write" "$APP_TSX" "content" "$T10_INFO"
expect_silent "T10. 標題列有 InfoTooltip,mb-2 → DataTable → silent"
# T11. 沒寫 variant 的 iconOnly 鈕(Button 解析成 text = 無框)→ 放行
T11_ICON_ONLY='const Statuses = () => (
  <section className="flex flex-col gap-2">
    <div className="flex items-center justify-between">
      <h4 className="text-h6 font-medium">Statuses</h4>
      <Button iconOnly size="xs" startIcon={Plus} aria-label="新增狀態" />
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </section>
);'
run_hook "Write" "$APP_TSX" "content" "$T11_ICON_ONLY"
expect_silent "T11. 標題列無 variant 的 iconOnly 鈕 → silent"
# T12. 標題列裡一層不帶框的分組:左群 [標題, ⓘ]、右群無框鈕 → 放行
T12_GROUP='const Statuses = () => (
  <section className="flex flex-col gap-2">
    <div className="flex items-center justify-between">
      <div className="inline-flex items-center gap-1">
        <h4 className="text-h6 font-medium">Statuses</h4>
        <InfoTooltip info="狀態會出現在任務卡片上" />
      </div>
      <Button variant="text" size="xs" iconOnly startIcon={Plus} aria-label="新增狀態" />
    </div>
    <DataTable columns={statusColumns} data={statuses} />
  </section>
);'
run_hook "Write" "$APP_TSX" "content" "$T12_GROUP"
expect_silent "T12. 標題列左群包層 [標題, ⓘ] + 右側無框鈕 → silent"
# T13. 標題 → 不貼邊的 Calendar(格子區有框,calendar.tsx flush 預設 false)→ 放行
T13_CALENDAR='const Schedule = () => (
  <section className="flex flex-col gap-2">
    <h3 className="text-h6 font-medium">Team schedule</h3>
    <Calendar events={teamEvents} />
  </section>
);'
run_hook "Write" "$APP_TSX" "content" "$T13_CALENDAR"
expect_silent "T13. 標題 → Calendar(不貼邊)gap-2 → silent"
# 對照組:同結構換成有框鈕 / 拿掉外框 / 判不出 → 照擋
run_hook "Write" "$APP_TSX" "content" "${WS_C2_MULTI/variant=\"text\" /variant=\"tertiary\" }"
expect_block "TX20. WS2 同結構換成 variant=tertiary(有框鈕)→ BLOCK"
run_hook "Write" "$APP_TSX" "content" "${T11_ICON_ONLY/iconOnly size=\"xs\" startIcon=\{Plus\} aria-label=\"新增狀態\" \/>/size=\"xs\">新增狀態<\/Button>}"
expect_block "TX21. 沒寫 variant 也沒有 iconOnly(Button 預設 tertiary = 有框)→ BLOCK"
# 替換字串含 `{…}` 時先放進變數:直接寫在 ${變數/樣式/替換} 裡,替換字串的 `}` 會提早結束參數展開,
# 樣本變成屬性大括號沒關的壞 JSX(2026-12-01 BL-158 發現:TX22 / TX26 / TX27 以前測的其實是「解析不出來」,不是運算式 / bordered={false})
TX22_REP='<Button variant={actionVariant} iconOnly'
run_hook "Write" "$APP_TSX" "content" "${T11_ICON_ONLY/<Button iconOnly/$TX22_REP}"
expect_block "TX22. variant 寫成運算式(判不出有沒有框)→ BLOCK"
run_hook "Write" "$APP_TSX" "content" "${T12_GROUP/<h4 className=\"text-h6 font-medium\">Statuses<\/h4>/<div><h4 className=\"text-h6 font-medium\">Statuses<\/h4><\/div>}"
expect_block "TX23. 分組再包一層(兩層包層,只攤一層)→ BLOCK"
run_hook "Write" "$APP_TSX" "content" "${T12_GROUP/<InfoTooltip info=\"狀態會出現在任務卡片上\" \/>/<Input size=\"sm\" placeholder=\"搜尋\" \/>}"
expect_block "TX24. 分組裡放輸入框(不是標題列准放物)→ BLOCK"
run_hook "Write" "$APP_TSX" "content" "${T13_CALENDAR/<Calendar /<Calendar flush }"
expect_block "TX25. Calendar flush(貼邊,不畫框)→ BLOCK"
TX26_REP='<Calendar flush={isEmbedded} '
run_hook "Write" "$APP_TSX" "content" "${T13_CALENDAR/<Calendar /$TX26_REP}"
expect_block "TX26. Calendar flush 寫成運算式(判不出有框)→ BLOCK"
TX27_REP='<DataTable bordered={false} '
run_hook "Write" "$APP_TSX" "content" "${TITLE_BLOCK_GAP/<DataTable /$TX27_REP}"
expect_block "TX27. DataTable bordered={false}(拿掉外框,同族)→ BLOCK"
run_hook "Write" "$APP_TSX" "content" \
  'const Statuses = () => (
  <div className="flex items-center gap-2">
    <h4 className="text-h6 font-medium">Statuses</h4>
    <Input size="sm" placeholder="搜尋狀態" />
  </div>
);'
expect_block "TX28. 標題列的列內微距只認標題列:標題 + 輸入框的 flex gap-2 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${T10_INFO/<DataTable columns=\{fieldColumns\} data=\{fields\} \/>/<p>還沒有自訂欄位<\/p>}"
expect_block "TX29. 標題列 gap-1 mb-2,下一塊不是有框內容(mb-2 不成立)→ BLOCK"
# 拿掉放行 → 同一份樣本紅(證明 WS1 / T11 / T12 / T13 的綠各來自哪一格)
title_lane_off() {
  local dir="$TMP_DIR/title-lane-off-$1"
  mkdir -p "$dir/references"
  python3 - "$SCRIPT_DIR/../../../src/tokens/utility-registry.json" "$dir/references/utility-registry.json" "$1" <<'PY'
import json, sys
registry = json.load(open(sys.argv[1], encoding="utf-8"))
block = registry["spacing"]["canonical_micro_geometry"]["title_block"]
lane = sys.argv[3]
if lane == "components":
    block["heading_row_components"] = ["LaneRemoved"]
elif lane == "default-flags":
    block["heading_row_button_default_text_flags"] = ["laneRemoved"]
elif lane == "group-wrappers":
    block["heading_row_group_wrappers"] = ["LaneRemoved"]
elif lane == "calendar":
    block["bordered_components"] = [c for c in block["bordered_components"] if c != "Calendar"]
    block["bordered_component_frame_props"] = [e for e in block["bordered_component_frame_props"] if e["component"] != "Calendar"]
json.dump(registry, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
  printf '%s' "$dir"
}
GOVERNANCE_CORPUS_ROOT="$(title_lane_off components)" run_hook "Write" "$APP_TSX" "content" "$WS_C2_VERBATIM"
expect_block "T14. 拿掉 heading_row_components 的 InfoTooltip → 同一份 WS1 樣本 BLOCK"
GOVERNANCE_CORPUS_ROOT="$(title_lane_off default-flags)" run_hook "Write" "$APP_TSX" "content" "$T11_ICON_ONLY"
expect_block "T15. 拿掉 iconOnly 的預設 text → 同一份 T11 樣本 BLOCK"
GOVERNANCE_CORPUS_ROOT="$(title_lane_off group-wrappers)" run_hook "Write" "$APP_TSX" "content" "$T12_GROUP"
expect_block "T16. 拿掉一層分組包層 → 同一份 T12 樣本 BLOCK"
GOVERNANCE_CORPUS_ROOT="$(title_lane_off calendar)" run_hook "Write" "$APP_TSX" "content" "$T13_CALENDAR"
expect_block "T17. 拿掉 Calendar → 同一份 T13 樣本 BLOCK"
# T18. 分類器抄的是元件自己的解析規則 / 預設:元件原始碼改了(這幾句不在了)就紅,提醒同步 utility-registry title_block
DS_SRC="$SCRIPT_DIR/../../../src/components"
if grep -qF "dismiss ? 'text' :" "$DS_SRC/Button/button.tsx" \
  && grep -qF "variantProp ?? (iconOnly ? 'text' : 'tertiary')" "$DS_SRC/Button/button.tsx" \
  && grep -qE '^\s+flush = false,' "$DS_SRC/Calendar/calendar.tsx" \
  && grep -qF 'const framed = !flush' "$DS_SRC/Calendar/calendar.tsx" \
  && grep -qF 'defaultVariants: { bordered: true }' "$DS_SRC/DataTable/data-table.tsx"; then
  echo "  PASS  T18. Button / Calendar / DataTable 的解析規則與預設仍與 title_block 一致"; PASS=$((PASS+1))
else
  echo "  FAIL  T18. Button / Calendar / DataTable 的解析規則或預設改了 —— 同步 utility-registry title_block(heading_row_button_* / bordered_component_frame_props)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - T18"
fi

# ── H32(2026-11-27,workspace 回報;以 beta.150 實測):規格寫的固定間距檢查卻擋 ──
# R1. 規則 5 非緊密(不同組值並列)gap-4 —— 證據同 gap-2 那一格(橫排 + fieldset / role=group + 兩個以上欄位)→ 放行
run_hook "Write" "$APP_TSX" "content" \
  'const Schedule = () => (
  <fieldset className="flex items-start gap-4">
    <div role="group" aria-label="睡眠時段" className="flex items-start gap-2">
      <Field label="開始"><TimePicker /></Field>
      <Field label="結束"><TimePicker /></Field>
    </div>
    <div role="group" aria-label="工作時段" className="flex items-start gap-2">
      <Field label="開始"><TimePicker /></Field>
      <Field label="結束"><TimePicker /></Field>
    </div>
  </fieldset>
);'
expect_silent "R1. 規則 5 不同組欄位並排 gap-4 → silent"
# RX1. 直排(flex-col)gap-4 = 版面間距,照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Schedule = () => (
  <fieldset className="flex flex-col gap-4">
    <Field label="開始"><TimePicker /></Field>
    <Field label="結束"><TimePicker /></Field>
  </fieldset>
);'
expect_block "RX1. 規則 5:flex-col gap-4 → BLOCK"
# RX2. 沒有群組語意的 div gap-4 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Schedule = () => (
  <div className="flex items-start gap-4">
    <Field label="開始"><TimePicker /></Field>
    <Field label="結束"><TimePicker /></Field>
  </div>
);'
expect_block "RX2. 規則 5:沒有 fieldset / role=group 的 gap-4 → BLOCK"
# RX3. 只有一個欄位 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Schedule = () => (
  <div role="group" className="flex items-start gap-4">
    <Field label="開始"><TimePicker /></Field>
    <Button variant="text">清除</Button>
  </div>
);'
expect_block "RX3. 規則 5:gap-4 只有一個欄位 → BLOCK"

# ── BL-157(2026-12-01,workspace 回報;以 0.1.0-beta.157 實測):照帳本 0.1.0-beta.152/consumer-check-rule5-gap4 寫的
# 並排欄位群組仍被擋。根因:規則 5 的證據原本是「這一行往下 16 行內數到兩個 <Field」,Combobox 的屬性一長,
# 第二個 Field 就落在範圍外。改看 JSX 結構(帶間距的元素本身是欄位群組、直屬子元素裡至少兩個是欄位或包著欄位)。
# 下面的樣本照下游 NotificationTab.tsx 的形狀(role=group + flex flex-wrap gap-4,兩個 Field,第一個包屬性很長的 Combobox)。
RULE5_LONG='export const Delivery = ({ rule, updateRule }) => (
  <div role="group" aria-label="Delivery" className="flex flex-wrap gap-4">
    <Field className="min-w-60 flex-1">
      <FieldLabel>Eligible recipients</FieldLabel>
      <Combobox
        options={RECIPIENT_OPTIONS.map((recipient) => ({
          value: recipient,
          label: recipient,
        }))}
        value={rule.recipients}
        onChange={(values) =>
          updateRule(rule.id, (current) => ({
            ...current,
            recipients: values.filter(
              (value): value is NotificationRecipient =>
                RECIPIENT_OPTIONS.includes(value as NotificationRecipient),
            ),
          }))
        }
        placeholder="Select people"
        aria-label="Eligible recipients"
      />
    </Field>
    <Field className="min-w-60 flex-1">
      <FieldLabel>Enabled channels</FieldLabel>
      <Combobox options={CHANNEL_OPTIONS} value={rule.channels} onChange={setChannels} aria-label="Enabled channels" />
    </Field>
  </div>
);'
# 樣本自己的前提:第二個 <Field 真的落在舊分類器的鄰近範圍(往下 16 行)外 —— 否則這一格測不到回報的那種擋法。
# 2026-12-01(BL-158)起分類器已沒有行數範圍、registry 也拿掉 nearby_line_limit,這裡寫死舊值 16 只當樣本形狀的前提。
RULE5_NEARBY=16
RULE5_GAP_LINE=$(printf '%s\n' "$RULE5_LONG" | grep -n 'gap-4' | head -1 | cut -d: -f1)
RULE5_SECOND_FIELD=$(printf '%s\n' "$RULE5_LONG" | grep -n '<Field ' | sed -n 2p | cut -d: -f1)
if [ -n "$RULE5_NEARBY" ] && [ $((RULE5_SECOND_FIELD - RULE5_GAP_LINE)) -gt "$RULE5_NEARBY" ]; then
  echo "  PASS  R2-pre. 樣本的第二個 Field 在 gap-4 那一行之後 $((RULE5_SECOND_FIELD - RULE5_GAP_LINE)) 行(> nearby_line_limit $RULE5_NEARBY)"; PASS=$((PASS+1))
else
  echo "  FAIL  R2-pre. 樣本的第二個 Field 沒有落在鄰近範圍外(nearby=$RULE5_NEARBY gap=$RULE5_GAP_LINE field=$RULE5_SECOND_FIELD)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - R2-pre"
fi
# R2. 下游形狀:flex-wrap + 第二個欄位在 16 行外 → 放行
run_hook "Write" "$APP_TSX" "content" "$RULE5_LONG"
expect_silent "R2. 規則 5 gap-4:flex-wrap、欄位屬性很長(第二個欄位在 16 行外)→ silent"
# R3. 開標籤拆成好幾行(role 與 className 不在同一行,prettier 的寫法)→ 放行
run_hook "Write" "$APP_TSX" "content" "${RULE5_LONG/<div role=\"group\" aria-label=\"Delivery\" className=\"flex flex-wrap gap-4\">/<div
    role=\"group\"
    aria-label=\"Delivery\"
    className=\"flex flex-wrap gap-4\"
  >}"
expect_silent "R3. 規則 5 gap-4:開標籤拆行(role 與 className 不同行)→ silent"
# R4. 同族:同組起迄 gap-2 一樣看結構 —— 第二個欄位在 16 行外 → 放行
run_hook "Write" "$APP_TSX" "content" "${RULE5_LONG/flex flex-wrap gap-4/flex items-center gap-2}"
expect_silent "R4. 規則 5 gap-2:第二個欄位在 16 行外 → silent"
# 對照組(同一份長樣本,各拿掉一個條件 → 照擋)
run_hook "Write" "$APP_TSX" "content" "${RULE5_LONG/flex flex-wrap gap-4/flex flex-col gap-4}"
expect_block "RX4. 規則 5 長樣本:直排 flex-col gap-4 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${RULE5_LONG/role=\"group\" /}"
expect_block "RX5. 規則 5 長樣本:沒有 fieldset / role=group → BLOCK"
RULE5_ONE_FIELD=$(printf '%s\n' "$RULE5_LONG" | awk '/<Field className/ { n++ } n == 2 && !done { skip = 1 } skip && /<\/Field>/ { skip = 0; done = 1; next } !skip')
run_hook "Write" "$APP_TSX" "content" "$RULE5_ONE_FIELD"
expect_block "RX6. 規則 5 長樣本:只有一個欄位 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${RULE5_LONG/flex flex-wrap gap-4/flex flex-wrap gap-4 p-4}"
expect_block "RX7. 規則 5 長樣本:同一行夾雜 p-4 → BLOCK"
# RX8. 欄位寫在群組關掉之後(不是它的子元素)→ 照擋。以前數鄰近行數會放行(兩個 <Field 都在 16 行內)。
RULE5_OUTSIDE='export const Delivery = () => (
  <>
    <div role="group" aria-label="Delivery" className="flex gap-4">
      <Field label="Recipients"><Combobox options={RECIPIENTS} /></Field>
    </div>
    <Field label="Channels"><Combobox options={CHANNELS} /></Field>
  </>
);'
run_hook "Write" "$APP_TSX" "content" "$RULE5_OUTSIDE"
expect_block "RX8. 規則 5 gap-4:第二個欄位在群組外面 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${RULE5_OUTSIDE/flex gap-4/flex gap-2}"
expect_block "RX9. 規則 5 gap-2:第二個欄位在群組外面 → BLOCK"
# RX10. 一個 Field 包著 input 只算一個欄位(以前 gap-4 那一格把 <Field 與 <input 各算一個)→ 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Budget = () => (
  <div role="group" className="flex gap-4">
    <Field label="Amount"><input name="amount" /></Field>
  </div>
);'
expect_block "RX10. 規則 5 gap-4:一個 Field 包 input 只算一個欄位 → BLOCK"

# L1. 被擋的每一行都列出來(行號:原文)。以前只列前 10 行 —— CI 重播的欠債指紋取自這段輸出,第 11 行以後在 CI 看不見。
MANY_LINES=$(for i in $(seq 1 12); do printf '<div className="p-4">row %s</div>\n' "$i"; done)
run_hook "Write" "$APP_TSX" "content" "$MANY_LINES"
if [ "$EXIT" = "2" ] && printf '%s\n' "$STDERR_TEXT" | grep -qE '^    12:<div className="p-4">row 12</div>$' \
  && [ "$(printf '%s\n' "$STDERR_TEXT" | grep -cE '^    [0-9]+:<div className="p-4">')" = "12" ]; then
  echo "  PASS  L1. 12 行全部列出(含第 12 行的行號與原文)"; PASS=$((PASS+1))
else
  echo "  FAIL  L1. 沒有列出全部 12 行(exit=$EXIT)"
  echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - L1"
fi
# L2. 候選行之間有空白、中文與 CRLF。直接比原文，避免豁免串到下一行或指紋改變。
MIXED_LINES=$'  <div className="p-4">第一列</div>\r\n  {/* @layout-space-magic-ok: chip 文案例外 */}\r\n  <div className="gap-2"/>\r\n<div className="p-2"/> // @layout-space-magic-ok: 緊鄰按鈕\r\n<div className="p-4">下一列</div>\r\n// @layout-space-magic-ok: 不跨空白行\r\n\r\n\t<div className="px-6">最後: 100%</div>'
run_hook "Edit" "$APP_TSX" "new_string" "$MIXED_LINES"
if [ "$EXIT" = 2 ] && [ "$(printf '%s\n' "$STDERR_TEXT" | grep -E '^    [0-9]+:')" = \
  $'    1:  <div className="p-4">第一列</div>\r\n    5:<div className="p-4">下一列</div>\r\n    8:\t<div className="px-6">最後: 100%</div>' ]; then
  echo "  PASS  L2. 稀疏候選依原行號與原文輸出"; PASS=$((PASS+1))
else
  echo "  FAIL  L2. 候選行、標記或原文有誤(exit=$EXIT)"
  printf '%s\n' "$STDERR_TEXT"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - L2"
fi

# I1. 公開 Item 零件組的一列:直屬子元素全是 Item 零件、至少兩個、gap-2(item-anatomy.spec.md「消費元件預設」)→ 放行
ITEM_ROW='const Member = ({ m }) => (
  <div className="flex items-start gap-2">
    <ItemContent label={m.name} description={m.email} mode="reading" />
    {m.role ? <ItemSuffix><Badge>{m.role}</Badge></ItemSuffix> : null}
  </div>
);'
run_hook "Write" "$APP_TSX" "content" "$ITEM_ROW"
expect_silent "I1. ItemContent + ItemSuffix 的列 gap-2 → silent"
# IX1. 直屬子元素混了非 Item 零件(Badge 直接放)→ 照擋
run_hook "Write" "$APP_TSX" "content" "${ITEM_ROW/<ItemSuffix><Badge>{m.role}<\/Badge><\/ItemSuffix>/<Badge>{m.role}<\/Badge>}"
expect_block "IX1. Item 列混了非零件的直屬子元素 → BLOCK"
# IX2. 只有一個零件 → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const Member = ({ m }) => (
  <div className="flex items-start gap-2">
    <ItemContent label={m.name} mode="reading" />
  </div>
);'
expect_block "IX2. Item 列只有一個零件 → BLOCK"
# IX3. 直排(flex-col)→ 照擋
run_hook "Write" "$APP_TSX" "content" "${ITEM_ROW/flex items-start gap-2/flex flex-col items-start gap-2}"
expect_block "IX3. Item 零件直排 flex-col gap-2 → BLOCK"
# ── BL-711 (3)(2026-12-19,產品回報「列的前綴到內容」誤擋):item-anatomy.spec.md「前綴比兩行字高:字對前綴置中」的規格寫法
# (列 flex items-start gap-3、文字欄 justify-center + minHeight = 前綴高;判準只看高度,不看在不在卡片 / 選單裡)。兩面:
# LP1 / LP2 照規格寫 → 放行;LPX1–LPX4 各拿掉一個條件 → 照擋。
# LP1. 帳號選單第一列(64 頭像,在 DropdownMenu 裡;同 DS ProfileCard 頭像那一列)→ 放行
LARGE_PREFIX_ROW='const AccountHeader = ({ user }) => (
  <DropdownMenu>
    <DropdownMenuContent>
      <DropdownMenuGroup>
        <div className="flex items-start gap-3 px-[var(--item-px,var(--field-px))]">
          <Avatar size={64} src={user.src} alt={user.name} className="shrink-0" />
          <ItemContent label={user.name} description={user.email} mode="reading" size="lg" className="justify-center" style={{ minHeight: 64 }} />
        </div>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);'
run_hook "Write" "$APP_TSX" "content" "$LARGE_PREFIX_ROW"
expect_silent "LP1. 選單裡 64 頭像那一列 gap-3 + 文字欄 justify-center / minHeight → silent"
# LP2. 卡片第一列(40 圖示 > 名字 21 + 說明 15.6;產品自組的卡片,文字欄照規格範例用 div)→ 放行
LARGE_PREFIX_CARD='const AppCard = ({ app }) => (
  <article className="flex flex-col gap-[var(--layout-space-tight)] rounded-lg border border-border bg-surface p-[var(--layout-space-loose)]">
    <div className="flex items-start gap-3">
      <StoreAppIcon app={app} size={40} />
      <div className="flex min-w-0 flex-1 flex-col justify-center" style={{ minHeight: 40 }}>
        <span className="truncate text-body font-medium text-foreground">{app.name}</span>
        <span className="truncate text-caption text-fg-secondary">{app.owner}</span>
      </div>
      <AppActions app={app} />
    </div>
  </article>
);'
run_hook "Write" "$APP_TSX" "content" "$LARGE_PREFIX_CARD"
expect_silent "LP2. 卡片第一列 40 圖示 gap-3 + 文字欄 justify-center / minHeight → silent"
# LPX1. 產品原樣:items-center、文字欄沒有 justify-center / minHeight → 照擋
run_hook "Write" "$APP_TSX" "content" \
  'const AppCard = ({ app }) => (
  <article className="p-[var(--layout-space-loose)]">
    <div className="flex items-center gap-3">
      <StoreAppIcon app={app} size={40} />
      <div className="min-w-0 flex-1">{app.name}</div>
    </div>
  </article>
);'
expect_block "LPX1. items-center gap-3、文字欄沒有對前綴置中 → BLOCK"
# LPX2. 只有 justify-center、沒有 minHeight(文字欄沒有撐到前綴高,置中不成立)→ 照擋
run_hook "Write" "$APP_TSX" "content" "${LARGE_PREFIX_CARD/ style=\{\{ minHeight: 40 \}\}/}"
expect_block "LPX2. 文字欄少了 minHeight → BLOCK"
# LPX3. 同一個元素另帶寫死的上下留白(py-1)→ 照擋(gap-3 要是它唯一的寫死間距)
run_hook "Write" "$APP_TSX" "content" "${LARGE_PREFIX_ROW/flex items-start gap-3 px-/flex items-start gap-3 py-1 px-}"
expect_block "LPX3. 前綴列另帶 py-1 → BLOCK"
# LPX4. 直排(flex-col gap-3)裡面剛好有 justify-center / minHeight → 照擋
run_hook "Write" "$APP_TSX" "content" "${LARGE_PREFIX_CARD/flex items-start gap-3/flex flex-col items-start gap-3}"
expect_block "LPX4. flex-col gap-3 → BLOCK"
# LP3–LP7(BL-1050,2026-12-26):同一條規則,文字欄的一行另外認得名字加標籤、產品自己的元件(呼叫的地方給字級或固定高)、骨架;
# LPX5–LPX20 每一種各少一個條件(minHeight / justify-center / 看不出高度 / 標籤比字高到超過前綴)→ 照擋。
LP_STYLE=' style={{ minHeight: 40 }}'
large_row() { # $1 前綴、$2 第一行、$3 第二行、$4 文字欄 class、$5 文字欄 style
  printf '%s' "const AppCard = ({ app }) => (
  <article className=\"rounded-lg border border-border bg-surface p-[var(--layout-space-loose)]\">
    <div className=\"flex items-start gap-3\">
      $1
      <div className=\"flex min-w-0 flex-1 flex-col ${4-justify-center}\"${5-$LP_STYLE}>
        $2
        $3
      </div>
    </div>
  </article>
);"
}
LP_ICON='<StoreAppIcon app={app} size={40} />'
LP_NAME='<h3 className="min-w-0 truncate text-body font-medium text-foreground">{app.name}</h3>'
# 名字 ↔ 標籤的 gap-2 是另一條規則(row-suffix「名字後面」)判的,這裡用 token 寫,只看前綴列
tag_line() { printf '%s' "<div className=\"flex min-w-0 items-center gap-[var(--layout-space-tight)]\">$1{app.builtIn && <Tag${2- size=\"sm\"} className=\"shrink-0\">{t.builtIn}</Tag>}</div>"; }
LP_TAGGED=$(tag_line "$LP_NAME")
LP_OWNER='<div className="truncate text-caption text-fg-secondary">{app.owner}</div>'
LP_BONE='<Skeleton className="size-10 shrink-0" />'
LP_BONE1='<Skeleton className="h-4 w-1/3" />'
LP_BONE2='<Skeleton className="h-3 w-1/4" />'
lp_case() { run_hook "Write" "$APP_TSX" "content" "$2"; "$1" "$3"; }
lp_case expect_silent "$(large_row "$LP_ICON" "$LP_TAGGED" "$LP_OWNER")" "LP3. 第一行是名字加標籤 → silent"
lp_case expect_silent "$(large_row "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} className="truncate text-caption" />')" "LP4. 第二行是產品自己的元件,呼叫的地方給字級 → silent"
lp_case expect_silent "$(large_row "$LP_ICON" "$(tag_line '<AppName app={app} lines={1} className="text-body" />')" '<PublisherLine app={app} className="h-4" />')" "LP5. 名字與第二行都是產品自己的元件(字級 / 固定高)→ silent"
lp_case expect_silent "$(large_row "$LP_BONE" "$LP_BONE1" "$LP_BONE2")" "LP6. 前綴與兩行都是骨架 → silent"
lp_case expect_silent "$(large_row '<Skeleton className="h-12 w-12 shrink-0" />' '<Skeleton className="h-[21px] w-1/3" />' "$LP_BONE2" justify-center ' style={{ minHeight: 48 }}')" "LP7. 骨架高寫 h-12 w-12 / h-[21px] → silent"
for lp_kind in tag own bone; do
  case "$lp_kind" in
    tag) set -- "$LP_ICON" "$LP_TAGGED" "$LP_OWNER" ;;
    own) set -- "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} className="truncate text-caption" />' ;;
    bone) set -- "$LP_BONE" "$LP_BONE1" "$LP_BONE2" ;;
  esac
  lp_case expect_block "$(large_row "$1" "$2" "$3" justify-center '')" "LPX5-$lp_kind. 少了 minHeight → BLOCK"
  lp_case expect_block "$(large_row "$1" "$2" "$3" '')" "LPX6-$lp_kind. 少了 justify-center → BLOCK"
  lp_case expect_block "$(large_row "$1" "$2" "$3" justify-center ' style={{ minHeight: 32 }}')" "LPX7-$lp_kind. minHeight 不等於前綴高 → BLOCK"
done
lp_case expect_block "$(large_row "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} />')" "LPX8. 產品元件沒有給字級也沒有給高度 → BLOCK"
lp_case expect_silent "$(large_row "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} lines={2} className="text-caption" />')" "LP9. 說明限兩行:規格的兩行字高只算說明一行 → silent"
lp_case expect_block "$(large_row "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} className="h-5" />')" "LPX9. 產品元件的固定高太高(21 + 2 + 20 > 40)→ BLOCK"
lp_case expect_block "$(large_row "$LP_ICON" "$(tag_line "$LP_NAME" '')" "$LP_OWNER")" "LPX10. 標籤 md 24 高(24 + 2 + 15.6 > 40)→ BLOCK"
lp_case expect_block "$(large_row "$LP_ICON" "<div className=\"flex min-w-0 items-center\">$LP_NAME<Button size=\"sm\">x</Button></div>" "$LP_OWNER")" "LPX11. 名字旁邊是按鈕、不是標籤 → BLOCK"
lp_case expect_block "$(large_row "$LP_BONE" "$LP_BONE1" '<Skeleton className="w-1/4" />')" "LPX12. 骨架沒寫高 → BLOCK"
lp_case expect_block "$(large_row "$LP_BONE" '<Skeleton className="h-6 w-1/3" />' '<Skeleton className="h-4 w-1/4" />')" "LPX13. 骨架兩行 24 + 2 + 16 > 40 → BLOCK"
lp_case expect_block "$(large_row '<Skeleton className="h-10 w-full" />' "$LP_BONE1" "$LP_BONE2")" "LPX14. 前綴骨架不是固定大小的方塊 → BLOCK"
lp_n=14
for lp_extra in h-20 min-h-12 py-[10px] mb-[8px] border-b-8 border; do
  lp_n=$((lp_n+1))
  lp_case expect_block "$(large_row "$LP_ICON" "${LP_TAGGED/flex min-w-0 items-center/flex min-w-0 items-center $lp_extra}" "$LP_OWNER")" "LPX$lp_n. 名字加標籤那一行自己寫了 $lp_extra → BLOCK"
done
lp_case expect_silent "$(large_row "$LP_ICON" "${LP_TAGGED/flex min-w-0 items-center/flex min-w-0 items-center border-border}" "$LP_OWNER")" "LP10. 那一行只寫了框的顏色(不佔高度)→ silent"
# LP11 / LP12、LPX21–LPX27(BL-1261):字級與固定高同時寫 → 照高的那個算;高看不懂 → 照擋。原本只看字級、都放行
lp_case expect_silent "$(large_row "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} className="text-caption h-4" />')" "LP11. 字級加固定高 16(21 + 2 + 16 < 40)→ silent"
lp_case expect_silent "$(large_row "$LP_ICON" "$LP_NAME" '<PublisherLine app={app} className="text-caption h-3" />')" "LP12. 固定高比字矮 → 照字級算 → silent"
lp_n=12
for lp_extra in h-auto h-fit min-h-0 min-h-4; do
  lp_n=$((lp_n+1))
  lp_case expect_silent "$(large_row "$LP_ICON" "$LP_NAME" "<PublisherLine app={app} className=\"text-caption $lp_extra\" />")" "LP$lp_n. 字級加 $lp_extra(不會撐高,或撐高後仍小於 40)→ silent"
done
lp_n=20
for lp_extra in 'className="text-caption h-5"' 'className="text-caption h-[24px]"' 'className="text-caption" height={20}' 'className="text-caption h-[var(--row)]"' 'className="text-caption min-h-6"' 'className="text-caption" style={{ height: 24 }}'; do
  lp_n=$((lp_n+1))
  lp_case expect_block "$(large_row "$LP_ICON" "$LP_NAME" "<PublisherLine app={app} $lp_extra />")" "LPX$lp_n. 產品元件同時給字級與高($lp_extra)→ BLOCK"
done
lp_case expect_block "$(large_row "$LP_ICON" "${LP_NAME/text-body/text-body h-8}" "$LP_OWNER")" "LPX27. 名字那一行(HTML 元素)字級加 h-8 → BLOCK"
# 判定用的標籤高 = Tag 自己的高(tag.tsx TAG_HEIGHT_PX)
LP_TAG_SRC=$(sed -nE 's/^export const TAG_HEIGHT_PX = \{ sm: ([0-9]+), md: ([0-9]+), lg: ([0-9]+) \} as const$/\1 \2 \3/p' "$SCRIPT_DIR/../../../src/components/Tag/tag.tsx")
LP_TAG_HOOK=$(sed -nE 's/^TAG_LINE_PX = \{"sm": ([0-9]+), "md": ([0-9]+)\}$/\1 \2 \2/p' "$SCRIPT_DIR/../lib/_micro_geometry.sh")
if [ -n "$LP_TAG_SRC" ] && [ "$LP_TAG_SRC" = "$LP_TAG_HOOK" ]; then
  PASS=$((PASS+1)); echo "  ✅ LP8. 標籤高與 TAG_HEIGHT_PX 相同($LP_TAG_SRC)"
else
  FAIL=$((FAIL+1)); echo "  ❌ LP8. 標籤高對不上:tag.tsx=[$LP_TAG_SRC] hook=[$LP_TAG_HOOK]"
fi
# BL-711. 同一列只有容器或列自己帶左右留白，動作按鈕的樣式不屬於文字欄。
PAGE_ROW='<li className="flex items-start gap-3"><ItemAvatar mode="block" /><ItemContent label={name} /></li>'
PADDED_LIST='<article className="border p-[var(--layout-space-loose)]"><ul>'"$PAGE_ROW"'</ul></article>'
run_hook "Write" "$APP_TSX" "content" "$PADDED_LIST"
expect_silent "P1. 自組卡片已給左右留白 → silent"
run_hook "Write" "$APP_TSX" "content" "${PADDED_LIST/ p-/ py-}"
expect_block "P2. 只有上下留白 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${PADDED_LIST/gap-3/gap-3 hover:bg-surface}"
expect_block "P3. 滑過時有整列底色 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${PADDED_LIST/<li /<li onClick=\{select\} }"
expect_block "P4. 整列可點 → BLOCK"
run_hook "Write" "$APP_TSX" "content" '<div className="flex items-start gap-3"><Icon size={16}/><span>{name}</span><Button className="justify-center" style={{minHeight: 40}}/></div>'
expect_block "P8. 16px 圖示旁的按鈕有置中與高度，不能替文字欄作證 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${LARGE_PREFIX_ROW/minHeight: 64/minHeight: 48}"
expect_block "P9. 文字欄沒有撐到前綴高度 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${LARGE_PREFIX_ROW//64/47}"
expect_block "P10. 47px 只等於閱讀 lg 兩行字高 → BLOCK"
run_hook "Write" "$APP_TSX" "content" "${LARGE_PREFIX_ROW//64/48}"
expect_silent "P11. 超過閱讀 lg 兩行字高且文字欄對齊 → silent"
# ── BL-158(2026-12-01,BL-157 同族):其餘各條的證據也改看 JSX 結構(帶間距的元素自己的開標籤、直屬子元素、子樹、祖先鏈),
# 不看「往下 16 行 / 往上 24 行」,也不借同一行別的元素。每一格兩面:
#   放行 = 證據在舊範圍外(屬性寫很長 / 開標籤拆行);照擋 = 舊範圍內看得到、但結構上不是它的(元素關掉以後才出現 / 不是祖先 /
#   同一行別的元素)。舊分類器:放行那幾格紅、照擋那幾格綠(誤放)—— 對照組跑法見交接回報。
# 28 行的長屬性(超過舊的往下 16 行與往上 24 行)
LONG_ATTRS=$(for i in $(seq 1 14); do printf '        onFilterChange%s={(next) =>\n          setFilters((current) => ({ ...current, field%s: next }))}\n' "$i" "$i"; done)
LONG_ATTRS="${LONG_ATTRS%$'\n'}"
# 前提:長屬性真的超過 24 行
if [ "$(printf '%s\n' "$LONG_ATTRS" | wc -l | tr -d ' ')" -gt 24 ]; then
  echo "  PASS  B0. 長屬性樣本 $(printf '%s\n' "$LONG_ATTRS" | wc -l | tr -d ' ') 行(> 舊的 16 / 24 行範圍)"; PASS=$((PASS+1))
else
  echo "  FAIL  B0. 長屬性樣本不夠長"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - B0"
fi
# B1. 檔案清單:上傳控件屬性很長,.map( 產出的 FileItem 在 16 行外 → 放行
run_hook "Write" "$APP_TSX" "content" "const Attachments = () => (
  <div className=\"flex flex-col gap-2\">
    <FileUpload
        accept=\"image/*,application/pdf\"
$LONG_ATTRS
    />
    {files.map((f) => <FileItem key={f.id} mode=\"rich\" name={f.name} />)}
  </div>
);"
expect_silent "B1. FileItem 清單:FileItem 在 16 行外(同一個元素的子樹)→ silent"
# BX1. FileItem 寫在清單元素關掉以後 → 照擋(舊:16 行內看得到 .map( 與 <FileItem → 誤放)
run_hook "Write" "$APP_TSX" "content" 'const Attachments = () => (
  <>
    <div className="flex flex-col gap-2">
      <FileUpload accept="image/*" />
    </div>
    {files.map((f) => <FileItem key={f.id} mode="rich" name={f.name} />)}
  </>
);'
expect_block "BX1. FileItem 在清單元素外面 → BLOCK"
# B2. 頁面列表列:前面的 Checkbox 屬性很長,Avatar / ItemContent 在 16 行外 → 放行
run_hook "Write" "$APP_TSX" "content" "const MemberRow = ({ member }) => (
  <div className=\"flex items-start gap-3 px-[var(--layout-space-loose)]\">
    <Checkbox
        aria-label={member.name}
$LONG_ATTRS
    />
    <Avatar src={member.photo} alt={member.name} size={32} />
    <ItemContent label={member.name} description={member.role} mode=\"reading\" />
  </div>
);"
expect_silent "B2. 頁面列表列:頭像 / Item 零件在 16 行外(同一列的子樹)→ silent"
# BX2. 頭像寫在這一列關掉以後 → 照擋(舊:16 行內看得到 <Avatar → 誤放)
run_hook "Write" "$APP_TSX" "content" 'const Notice = () => (
  <>
    <div className="flex items-start gap-3 px-[var(--layout-space-loose)]">
      <span>本週五 22:00 系統維護</span>
    </div>
    <Avatar src={owner.photo} alt={owner.name} size={32} />
  </>
);'
expect_block "BX2. 頭像在這一列外面 → BLOCK"
# B3. 浮層清單外框:DialogBody 在 24 行以上(前面有屬性很長的搜尋框)→ 放行
run_hook "Write" "$APP_TSX" "content" "const Members = () => (
  <Dialog open>
    <DialogContent>
      <DialogBody className=\"!px-0 !pt-0 !pb-0\">
        <SearchField
        placeholder=\"搜尋成員\"
$LONG_ATTRS
        />
        <div role=\"list\" className=\"flex flex-col py-2\">
          {members.map((m) => <MemberRow key={m.id} member={m} />)}
        </div>
      </DialogBody>
    </DialogContent>
  </Dialog>
);"
expect_silent "B3. 浮層清單外框:DialogBody 在 24 行以上(真的祖先)→ silent"
# B3b. 開標籤拆行(role 與 className 不同行)→ 放行(舊:同一行要看到 role=list / <ul → 擋)
run_hook "Write" "$APP_TSX" "content" 'const Recent = () => (
  <SheetBody>
    <div
      role="list"
      aria-label="最近的專案"
      className="flex flex-col py-2"
    >
      {projects.map((p) => <ProjectRow key={p.id} project={p} />)}
    </div>
  </SheetBody>
);'
expect_silent "B3b. 浮層清單外框:開標籤拆行 → silent"
# BX3. 上面有一個自閉合的 <DialogBody />(不是祖先)→ 照擋(舊:往上 24 行有 <DialogBody 又找不到 </DialogBody> → 誤放)
run_hook "Write" "$APP_TSX" "content" 'const Page = () => (
  <>
    <DialogBody />
    <div role="list" className="flex flex-col py-2">
      {members.map((m) => <MemberRow key={m.id} member={m} />)}
    </div>
  </>
);'
expect_block "BX3. 自閉合的 DialogBody 不是祖先 → BLOCK"
# B4. 語意清單:第一個 li 內容很長,第二個 li 在 16 行外 → 放行
run_hook "Write" "$APP_TSX" "content" "const Milestones = () => (
  <ul className=\"flex flex-col gap-2\">
    <li>
      <MilestoneCard
        title=\"Q3 roadmap\"
$LONG_ATTRS
      />
    </li>
    <li>Q4 roadmap</li>
  </ul>
);"
expect_silent "B4. 語意清單:第二個 li 在 16 行外(直屬子元素)→ silent"
# B4b. .map( 產生的 li 包在 Fragment 裡 → 放行(Fragment 不產生 DOM,攤開算)
run_hook "Write" "$APP_TSX" "content" 'const Milestones = () => (
  <ul className="flex flex-col gap-2">
    {milestones.map((m) => (
      <Fragment key={m.id}>
        <li>{m.title}</li>
      </Fragment>
    ))}
  </ul>
);'
expect_silent "B4b. 語意清單:.map( 產生、Fragment 包著的 li → silent"
# BX4. 只有一個 li,另一個 li 在別的清單裡(清單關掉以後)→ 照擋(舊:16 行內數到兩個 <li → 誤放)
run_hook "Write" "$APP_TSX" "content" 'const Milestones = () => (
  <>
    <ul className="flex flex-col gap-2">
      <li>Q3 roadmap</li>
    </ul>
    <ul>
      <li>Archived</li>
    </ul>
  </>
);'
expect_block "BX4. 語意清單只有一個 li(另一個在清單外)→ BLOCK"
# B5. 一排 assist chip:第一顆的屬性很長、variant 寫在最後(在 16 行外)→ 放行
run_hook "Write" "$APP_TSX" "content" "const QuickPrompts = () => (
  <ul role=\"list\" className=\"flex flex-wrap gap-1\">
    <li>
      <Chip
        onClick={() => ask(\"摘要這份報告\")}
$LONG_ATTRS
        variant=\"assist\"
      >
        摘要這份報告
      </Chip>
    </li>
    <li>
      <Chip variant=\"assist\" onClick={() => ask(\"列出待辦事項\")}>列出待辦事項</Chip>
    </li>
  </ul>
);"
expect_silent "B5. 一排 assist chip:variant 與第二顆在 16 行外(清單自己的子樹)→ silent"
# BX5. 第三顆是 filter chip,前面包一層屬性很長的 Tooltip、整顆落在 16 行外 → 照擋(舊:只看前 16 行的兩顆 assist → 誤放)
run_hook "Write" "$APP_TSX" "content" "const QuickPrompts = () => (
  <ul role=\"list\" className=\"flex flex-wrap gap-1\">
    <li><Chip variant=\"assist\" onClick={() => ask(\"摘要這份報告\")}>摘要這份報告</Chip></li>
    <li><Chip variant=\"assist\" onClick={() => ask(\"列出待辦事項\")}>列出待辦事項</Chip></li>
    <li>
      <Tooltip
        content=\"只顯示標成緊急的項目\"
$LONG_ATTRS
      >
        <Chip variant=\"filter\" onClick={() => toggle(\"urgent\")}>只看緊急</Chip>
      </Tooltip>
    </li>
  </ul>
);"
expect_block "BX5. 一排 assist chip 裡有 filter chip(在 16 行外)→ BLOCK"
# B6. 工具列 / 清單列 / span 的開標籤拆行(role / 元素名與 className 不同行)→ 放行(舊:同一行要看到 role / <li / <span → 擋)
run_hook "Write" "$APP_TSX" "content" 'const Formatting = () => (
  <div
    role="toolbar"
    aria-label="文字格式"
    className="flex items-center gap-1"
  >
    <Button iconOnly variant="text" aria-label="粗體"><Bold /></Button>
    <Button iconOnly variant="text" aria-label="斜體"><Italic /></Button>
  </div>
);'
expect_silent "B6. 工具列:開標籤拆行 → silent"
run_hook "Write" "$APP_TSX" "content" 'const Rows = () => (
  <ul className="flex flex-col gap-1">
    {tasks.map((t) => (
      <li
        key={t.id}
        className="flex items-center gap-2"
      >
        <StatusDot status={t.status} />
        {t.title}
      </li>
    ))}
  </ul>
);'
expect_silent "B6b. 清單列 li:開標籤拆行 → silent"
run_hook "Write" "$APP_TSX" "content" 'const Owner = ({ person }) => (
  <span
    title={person.email}
    className="flex min-w-0 items-center gap-2"
  >
    <Avatar src={person.photo} alt={person.name} size={20} />
    {person.name}
  </span>
);'
expect_silent "B6c. span 列內:開標籤拆行 → silent"
# BX6. role=toolbar 在同一行的外層、帶 gap-1 的是裡面那一層 → 照擋(舊:同一行有 role=toolbar → 誤放)
run_hook "Write" "$APP_TSX" "content" 'const Formatting = () => (
  <div role="toolbar" aria-label="文字格式"><div className="flex items-center gap-1">
    <Button iconOnly variant="text" aria-label="粗體"><Bold /></Button>
  </div></div>
);'
expect_block "BX6. 工具列的 role 在別的元素上 → BLOCK"
# B7. 標題塊:標題與表之間隔著 17 行說明註解(結構上仍相鄰)→ 放行(舊:兩者相隔超過 16 行 → 擋)
LONG_COMMENT=$(for i in $(seq 1 17); do printf '      {/* 欄位說明 %s:這張表列出本季每一筆退款 */}\n' "$i"; done)
LONG_COMMENT="${LONG_COMMENT%$'\n'}"
run_hook "Write" "$APP_TSX" "content" "const Refunds = () => (
  <section className=\"flex flex-col gap-2\">
    <h3 className=\"text-h5\">退款紀錄</h3>
$LONG_COMMENT
    <DataTable columns={columns} data={refunds} />
  </section>
);"
expect_silent "B7. 標題塊:標題與表之間隔 17 行註解(仍是直屬的兩個子元素)→ silent"
# B8. 屬性裡的 JSX(startContent={<span …>})自己就是 owner:span 列內 gap-2 → 放行(Tabs 檢視清單的真實寫法)
run_hook "Write" "$APP_TSX" "content" 'const ViewRow = ({ view, selected, onSelect }) => (
  <MenuItem
    selected={selected}
    onClick={onSelect}
    className="relative px-[var(--layout-space-loose)]"
    startContent={
      <span className="flex items-center gap-2">
        <GripVertical size={16} aria-hidden />
        <ViewIcon type={view.type} />
      </span>
    }
  >
    {view.name}
  </MenuItem>
);'
expect_silent "B8. 屬性裡的 span 自己帶列內 gap-2 → silent"
# BX8. 同一行外層元素自己的 gap-2 不能借屬性裡 span 的結構(舊:同一行有 span 帶 flex + 對齊 + gap → 誤放)
run_hook "Write" "$APP_TSX" "content" 'const Panel = () => (
  <Card startContent={<span className="flex items-center gap-2"><Info size={16} />說明</span>} className="flex flex-col gap-2">
    <p>本週五 22:00 系統維護</p>
    <p>維護期間無法登入</p>
  </Card>
);'
expect_block "BX8. 外層自己的 flex-col gap-2 不借屬性裡 span 的結構 → BLOCK"
# B9. 檔案前面有 `bytes < 1024` 這種比較(`<` 後面不是名字)→ 不是標籤,後面的 JSX 照樣解析(workspace AttachmentList.tsx 實例;
#     以前被當成片段開頭一路掃下去,整份檔後面的元素都沒解析到,要看結構的那幾條全擋)
run_hook "Write" "$APP_TSX" "content" 'const formatSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
export function Files({ files }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-h5">附件</h3>
      <DataTable columns={columns} data={files} />
    </section>
  )
}'
expect_silent "B9. 前面有 a < b 比較,後面的標題塊照樣認得 → silent"
# B10. 同一行兩個 span 各帶自己的列內 gap(gap-1 / gap-2)→ 逐元素判,兩個都成立 → 放行(workspace Compose.tsx 欄位 cell 寫法)
run_hook "Write" "$APP_TSX" "content" 'const sourceColumn = col.display({ id: "src", header: "來源", cell: (i) => <span className="flex flex-col items-start gap-1">{i.row.original.sources.map((s) => <span key={s.id} className="flex min-w-0 items-center gap-2"><span className="truncate">{s.name}</span><Tag size="sm">{s.tag}</Tag></span>)}</span> });'
expect_silent "B10. 同一行兩個 span 各自是列內微距 → silent"
# BX9. 同一行外層 div 的直排 gap-2 不借裡面 span 的列內結構(舊:同一行有 span 帶 flex + 對齊 + gap → 整行放行 → 誤放;workspace ImportVerify.tsx 實例)
run_hook "Write" "$APP_TSX" "content" 'const Options = () => (
  <div className="grid gap-[var(--layout-space-loose)] xl:grid-cols-3">
    <div className="flex flex-col gap-2"><span className="flex items-center gap-2"><b className="text-body">現在</b><Tag size="sm">原型目前的做法</Tag></span><span className="text-caption">貼上就比對</span></div>
  </div>
);'
expect_block "BX9. 同一行外層直排 gap-2 不借 span 的列內結構 → BLOCK"

# ── BL-278(2026-12-06,workspace 0.1.0-beta.160 回報第 3 條):layoutSpace.spec.md 總原則 ③ 第 3 條「一串」——
# 縫:元件規格沒定的預設 8(gap-2);單獨是貼著內容的面板的主內容 → tight。改前:K1 的兩行(SortableList 的 flex-col gap-2、
# 列內 gap-2)都擋 —— 前者落在「語意清單」那一條(要 ul / role=list + li),後者落在「清單的一列」(要 li / role=listitem)。
# chain_doc <縫的 class> <刪除鈕圖示> <map 開頭> <外層:none|plain|add>:workspace 欄位選項清單的寫法
#(每列 = 把手 + Input + 刪除,useSortableListItem 自訂列;列是同一個檔案裡的元件)
chain_doc() {
  local seam="$1" icon="$2" open="$3" wrap="$4" list
  list="    <SortableList
      gutter=\"none\"
      className=\"$seam\"
      items={options.map((o) => o.id)}
      onReorder={(next) => onChange(reorder(options, next))}
      getItemName={(id) => options.find((o) => o.id === id)?.label}
      itemKind=\"item\"
    >
      $open
        <OptionRow key={option.id} option={option} onRename={(label) => rename(option.id, label)} onRemove={() => remove(option.id)} />
      ))}
    </SortableList>"
  case "$wrap" in
    plain) list="    <div className=\"flex flex-col gap-2\">
$list
    </div>" ;;
    add) list="    <div className=\"flex flex-col gap-2\">
$list
      <Button variant=\"tertiary\" startIcon={Plus} onClick={add}>新增選項</Button>
    </div>" ;;
  esac
  cat <<EOF_CHAIN
import { GripVertical, Plus, Trash2 } from "lucide-react"
import { Button, Input, ItemInlineActionButton, SortableList, dragHandleCursorClass, useSortableListItem } from "@qijenchen/design-system"

function OptionRow({ option, onRename, onRemove }: OptionRowProps) {
  const sortable = useSortableListItem(option.id)
  return (
    <div ref={sortable.setNodeRef} style={sortable.style} className="flex items-center gap-2">
      <ItemInlineActionButton icon={GripVertical} aria-label={\`拖曳重排「\${option.label}」\`} className={dragHandleCursorClass} {...sortable.handleProps} />
      <Input aria-label="選項名稱" value={option.label} onChange={(e) => onRename(e.target.value)} className="flex-1" />
      <Button variant="text" iconOnly startIcon={$icon} aria-label={\`刪除「\${option.label}」\`} onClick={onRemove} />
    </div>
  )
}

export function OptionsEditor({ options, onChange }: OptionsEditorProps) {
  return (
$list
  )
}
EOF_CHAIN
}
CHAIN_OPEN='{options.map((option) => ('
# K1. workspace 的寫法 → 兩行(縫、列內)都放行
CHAIN_WS=$(chain_doc "flex flex-col gap-2" Trash2 "$CHAIN_OPEN" none)
run_hook "Write" "$APP_TSX" "content" "$CHAIN_WS"
expect_silent "K1. 一串(SortableList flex-col gap-2 + 同檔元件列內 gap-2,每列帶刪除鈕)→ silent"
# K2. 筆直接寫在 map 裡(區塊回傳)、每筆自帶框(③ 第 3 條「每筆有框」),最後一排「加一筆」→ 放行
run_hook "Write" "$APP_TSX" "content" 'import { Plus } from "lucide-react"
export const Contacts = ({ contacts }) => (
  <div className="flex flex-col gap-2">
    {contacts.map((c) => {
      const label = `${c.name}(${c.role})`
      return (
        <div key={c.id} className="rounded-md border px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">{label}</div>
      )
    })}
    <Button variant="tertiary" startIcon={Plus}>新增聯絡人</Button>
  </div>
);'
expect_silent "K2. 每筆有框的一串 + 加一筆那排 gap-2 → silent"
# K3. SortableList 只能放列:外面再包一層 [一串, 加一筆那排],兩層的 gap-2 都是一串的縫(加一筆那排算一筆)→ 放行
run_hook "Write" "$APP_TSX" "content" "$(chain_doc "flex flex-col gap-2" Trash2 "$CHAIN_OPEN" add)"
expect_silent "K3. 外層 [SortableList 一串, 加一筆] gap-2 → silent"
# K3a.(對照)同一份拿掉加一筆那排:外層只包一個子元素、不是一串 → 外層 BLOCK(只擋外層那一行)
run_hook "Write" "$APP_TSX" "content" "$(chain_doc "flex flex-col gap-2" Trash2 "$CHAIN_OPEN" plain)"
expect_block "K3a. 外層只包 SortableList、沒有加一筆 → BLOCK"
# ── 反例:不是一串的任意 gap-2 照擋 ──
# KX1. map 出來的表單欄位(每一項各管一件事,③ 第 4 條「不算一串」;沒有框、沒有移除鈕)→ BLOCK
run_hook "Write" "$APP_TSX" "content" 'export const Settings = ({ fields }) => (
  <div className="flex flex-col gap-2">
    {fields.map((f) => <Field key={f.id} label={f.label}><Input value={f.value} /></Field>)}
  </div>
);'
expect_block "KX1. map 出來的表單欄位(沒有框 / 移除鈕)flex-col gap-2 → BLOCK"
# KX2. 刪除鈕的圖示不是從 lucide-react 匯入的移除圖示(這個檔看不出它是移除鈕)→ 拿不出證據 → BLOCK
run_hook "Write" "$APP_TSX" "content" "$(chain_doc "flex flex-col gap-2" DeleteGlyph "$CHAIN_OPEN" none)"
expect_block "KX2. 刪除鈕的圖示認不出是移除圖示 → BLOCK"
# KX3. 一串單獨是貼著內容的面板(SurfaceBody)的主內容:縫是 tight、不是 8(③ 第 3 條)→ gap-2 照擋
run_hook "Write" "$APP_TSX" "content" 'import { Plus, X } from "lucide-react"
export const Conditions = ({ rows }) => (
  <SurfaceBody className="flex flex-col gap-[var(--layout-space-tight)]">
    <div className="flex flex-col gap-2">
      {rows.map((r) => <div key={r.id} className="flex items-center gap-2"><Select options={r.options} /><Button iconOnly dismiss startIcon={X} /></div>)}
    </div>
    <Button variant="tertiary" startIcon={Plus}>加條件</Button>
  </SurfaceBody>
);'
expect_block "KX3. 面板裡單獨的一串用 gap-2(該 tight)→ BLOCK"
# KX3b.(對照)同一份換成 tight token:縫不是寫死間距,列內 gap-2 照一串的一筆放行
run_hook "Write" "$APP_TSX" "content" 'import { Plus, X } from "lucide-react"
export const Conditions = ({ rows }) => (
  <SurfaceBody className="flex flex-col gap-[var(--layout-space-tight)]">
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      {rows.map((r) => <div key={r.id} className="flex items-center gap-2"><Select options={r.options} /><Button iconOnly dismiss startIcon={X} /></div>)}
    </div>
    <Button variant="tertiary" startIcon={Plus}>加條件</Button>
  </SurfaceBody>
);'
expect_silent "KX3b. 面板裡的一串用 tight token、列內 gap-2 → silent"
# KX4. 直屬子元素不是 map 的回傳(條件產生的一筆 + 別的元素包著的 map;BL-166 記的探針同形)→ BLOCK
run_hook "Write" "$APP_TSX" "content" 'import { X } from "lucide-react"
export const Rows = ({ open, rows }) => (
  <div className="flex flex-col gap-2">
    {open && <div className="rounded border">草稿</div>}
    <Hidden>{rows.map((r) => <div key={r.id} className="rounded border">{r.name}<Button iconOnly startIcon={X} /></div>)}</Hidden>
  </div>
);'
expect_block "KX4. 子元素不是 map 的回傳 → BLOCK"
# KX5. 兩個 map(兩種條目)並列 → 不是同一串 → BLOCK
run_hook "Write" "$APP_TSX" "content" 'export const Mixed = ({ a, b }) => (
  <div className="flex flex-col gap-2">
    {a.map((x) => <div key={x.id} className="rounded border">{x.name}</div>)}
    {b.map((y) => <div key={y.id} className="rounded border">{y.name}</div>)}
  </div>
);'
expect_block "KX5. 兩個 map 並列 → BLOCK"
# KX6. 一串的縫混了別的寫死間距(gap-2 p-4)→ 照擋(macro 不能被一串藏起來)
run_hook "Write" "$APP_TSX" "content" "$(chain_doc "flex flex-col gap-2 p-4" Trash2 "$CHAIN_OPEN" none)"
expect_block "KX6. 一串的縫混 p-4 → BLOCK"
# KX7. 橫排(不是 flex-col)的 map → 不是直排的一串 → BLOCK
run_hook "Write" "$APP_TSX" "content" "$(chain_doc "flex gap-2" Trash2 "$CHAIN_OPEN" none)"
expect_block "KX7. 橫排的 map gap-2 → BLOCK"
# KX8. 一般元件的根元素(沒有被任何一串 map)列內 gap-2 → 照擋(「一串的一筆」要真的是一串的筆)
run_hook "Write" "$APP_TSX" "content" 'import { Trash2 } from "lucide-react"
export function Toolbar() {
  return (
    <div className="flex items-center gap-2">
      <Input aria-label="名稱" />
      <Button iconOnly startIcon={Trash2} aria-label="刪除" />
    </div>
  )
}'
expect_block "KX8. 沒被任何一串 map 的元件根元素列內 gap-2 → BLOCK"
# KX9. map 的回傳裡包了條件(元素不是回傳值本身)→ BLOCK
run_hook "Write" "$APP_TSX" "content" "$(chain_doc "flex flex-col gap-2" Trash2 '{options.map((option) => option.visible && (' none)"
expect_block "KX9. map 回傳值是條件運算(元素不是回傳值本身)→ BLOCK"
# KX10. 拿掉放行:consumer corpus 的 registry 把 chain 的移除圖示換成不存在的名字 → 同一份 K1 樣本 BLOCK
CHAIN_OFF_CORPUS="$TMP_DIR/chain-off-corpus"
mkdir -p "$CHAIN_OFF_CORPUS/references"
python3 - "$SCRIPT_DIR/../../../src/tokens/utility-registry.json" "$CHAIN_OFF_CORPUS/references/utility-registry.json" <<'PY2'
import json, sys
registry = json.load(open(sys.argv[1], encoding="utf-8"))
registry["spacing"]["canonical_micro_geometry"]["chain"]["remove_icon_names"] = ["LaneRemoved"]
json.dump(registry, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY2
GOVERNANCE_CORPUS_ROOT="$CHAIN_OFF_CORPUS" run_hook "Write" "$APP_TSX" "content" "$CHAIN_WS"
expect_block "KX10. 拿掉 chain 的移除圖示 → 同一份 K1 樣本 BLOCK"

# ── 161 規格核對必修 1:「單獨是貼著內容的面板的主內容 → tight」(③ 第 3 條)不只認父層剛好是 SurfaceBody / PopoverContent。
# 每種寫法兩面:縫寫 gap-2 → 擋(needle = 縫那一行);同一份縫換 tight token → 放行(列內 gap-2 照一串的一筆放行)。
# panel_doc <面板內容>:上傳管理面板的檔案列(③ 第 3 條自己舉的例),每列有框 + 移除鈕
FILE_ROW='{files.map((f) => <div key={f.id} className="flex items-center gap-2 rounded-md border"><span className="truncate">{f.name}</span><Button variant="text" iconOnly dismiss startIcon={X} aria-label={`移除 ${f.name}`} /></div>)}'
panel_doc() {
  printf 'import { X } from "lucide-react"\nexport const Uploads = ({ files }) => (\n%s\n);\n' "$1"
}
TIGHT='gap-[var(--layout-space-tight)]'
# KP1. Popover 的標準 body(popover.spec.md「結構化組合」:PopoverHeader + PopoverBody),一串是 PopoverBody 裡唯一的內容
KP1=$(panel_doc "  <PopoverContent>
    <PopoverHeader><PopoverTitle>上傳中的檔案</PopoverTitle></PopoverHeader>
    <PopoverBody>
      <div className=\"flex flex-col gap-2\">
        $FILE_ROW
      </div>
    </PopoverBody>
  </PopoverContent>")
run_hook "Write" "$APP_TSX" "content" "$KP1"
expect_block "KP1. PopoverBody 裡單獨的一串用 gap-2(該 tight)→ BLOCK" '<div className="flex flex-col gap-2">'
run_hook "Write" "$APP_TSX" "content" "${KP1/flex flex-col gap-2/flex flex-col $TIGHT}"
expect_silent "KP1b.(對照)同一份縫換 tight token、列內 gap-2 → silent"
# KP2. 一串本身就是面板 body(SurfaceBody 自己直排 map,與 SurfaceHeader 同在 PopoverContent 裡)
KP2=$(panel_doc "  <PopoverContent>
    <SurfaceHeader><SurfaceTitle>上傳中的檔案</SurfaceTitle></SurfaceHeader>
    <SurfaceBody className=\"flex flex-col gap-2\">
      $FILE_ROW
    </SurfaceBody>
  </PopoverContent>")
run_hook "Write" "$APP_TSX" "content" "$KP2"
expect_block "KP2. 一串本身就是 SurfaceBody 用 gap-2 → BLOCK" '<SurfaceBody className="flex flex-col gap-2">'
run_hook "Write" "$APP_TSX" "content" "${KP2/flex flex-col gap-2/flex flex-col $TIGHT}"
expect_silent "KP2b.(對照)同一份縫換 tight token → silent"
# KP2c.(反向對照,BL-297)同一份內容住在對話框 / 側板裡(整頁尺度)→ 不是貼著內容的面板,縫是預設 8 → gap-2 放行
run_hook "Write" "$APP_TSX" "content" "${KP2//PopoverContent/DialogContent}"
expect_silent "KP2c. 對話框裡的 SurfaceBody 用 gap-2 → silent"
run_hook "Write" "$APP_TSX" "content" "${KP2//PopoverContent/SheetContent}"
expect_silent "KP2d. 側板裡的 SurfaceBody 用 gap-2 → silent"
# KP3. 一串本身就是 PopoverContent
KP3=$(panel_doc "  <PopoverContent className=\"flex flex-col gap-2\">
    $FILE_ROW
  </PopoverContent>")
run_hook "Write" "$APP_TSX" "content" "$KP3"
expect_block "KP3. 一串本身就是 PopoverContent 用 gap-2 → BLOCK" '<PopoverContent className="flex flex-col gap-2">'
# KP4. 面板與一串之間多一層只包它的外包
KP4=$(panel_doc "  <PopoverContent>
    <div className=\"px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]\">
      <div className=\"flex flex-col gap-2\">
        $FILE_ROW
      </div>
    </div>
  </PopoverContent>")
run_hook "Write" "$APP_TSX" "content" "$KP4"
expect_block "KP4. 面板與一串之間隔一層外包,gap-2 → BLOCK" '<div className="flex flex-col gap-2">'
run_hook "Write" "$APP_TSX" "content" "${KP4/flex flex-col gap-2/flex flex-col $TIGHT}"
expect_silent "KP4b.(對照)同一份縫換 tight token → silent"
# KP5.(反向對照)面板裡除了一串還有別的內容(一行說明)→ 不是單獨的主內容 → 縫預設 8,gap-2 放行
run_hook "Write" "$APP_TSX" "content" "$(panel_doc "  <PopoverContent>
    <PopoverBody>
      <p className=\"text-body-sm\">已選 3 個檔案,上傳完會通知你</p>
      <div className=\"flex flex-col gap-2\">
        $FILE_ROW
      </div>
    </PopoverBody>
  </PopoverContent>")"
expect_silent "KP5. 面板裡還有說明文字的一串 gap-2 → silent"
# KP6.(反向對照)一串在面板裡一個有框的群組框中(data-table.spec.md「巢狀群組的間距」:群組框裡的條件 8)→ 不是面板的主內容 → gap-2 放行
run_hook "Write" "$APP_TSX" "content" "$(panel_doc "  <PopoverContent>
    <PopoverBody>
      <div className=\"rounded-md border p-[var(--layout-space-tight)]\">
        <div className=\"flex flex-col gap-2\">
          $FILE_ROW
        </div>
      </div>
    </PopoverBody>
  </PopoverContent>")"
expect_silent "KP6. 面板裡有框群組框中的一串 gap-2 → silent"

# ── 161 規格核對必修 2:一個控件裡的選項(③ 第 4 條「不算一串」;radio-group.spec.md「排列方向」不要在 className 另寫 flex / gap-*)
PLAN_CARDS='{plans.map((p) => <SelectionItem key={p.id} value={p.id} label={p.name} description={p.price} className="rounded-md border" />)}'
# KO1. RadioGroup 自己直排 map 帶框選項卡 → 照擋(改前 BL-278 把它當一串放行)
KO1="export const Plans = ({ plans, value, onChange }) => (
  <RadioGroup value={value} onValueChange={onChange} className=\"flex flex-col gap-2\">
    $PLAN_CARDS
  </RadioGroup>
);"
run_hook "Write" "$APP_TSX" "content" "$KO1"
expect_block "KO1. RadioGroup flex-col gap-2 + map 帶框選項卡 → BLOCK" 'className="flex flex-col gap-2">'
# KO1c.(對照)同一份結構換成一般 div(不是控件的選項群組)→ 是一串,放行 —— 證明擋下的原因是選項群組
run_hook "Write" "$APP_TSX" "content" "${KO1//RadioGroup/div}"
expect_silent "KO1c.(對照)同結構的 div → silent"
# KO2. role=radiogroup 手刻的選項群組 → BLOCK
run_hook "Write" "$APP_TSX" "content" "${KO1/<RadioGroup /<div role=\"radiogroup\" }"
expect_block "KO2. role=radiogroup 的直排 map gap-2 → BLOCK" 'className="flex flex-col gap-2">'
# KO3. CheckboxGroup 裡再包一層直排 map(祖先是選項群組)→ BLOCK
run_hook "Write" "$APP_TSX" "content" "export const Channels = ({ channels }) => (
  <CheckboxGroup aria-label=\"通知管道\">
    <div className=\"flex flex-col gap-2\">
      {channels.map((c) => <SelectionItem key={c.id} value={c.id} label={c.name} className=\"rounded-md border\" />)}
    </div>
  </CheckboxGroup>
);"
expect_block "KO3. CheckboxGroup 裡的直排 map gap-2 → BLOCK" '<div className="flex flex-col gap-2">'

# ── BL-346(2026-12-08,workspace 0.1.0-beta.161 升級回報):「選項群組」改量性質 —— ARIA 的 role="group" 只是一般分組,
# 成員(直屬子元素;一串往上找祖先時 = 這一串的每一筆)全是單選 / 複選控件(Checkbox / RadioGroupItem / Switch / SelectionItem、
# role=checkbox|radio|switch、<input type="checkbox|radio">、或 <label> 包著其中一個;同檔元件看它回傳的根)才算一個控件的選項
#(③ 第 4 條「不算一串」;規則 3 的選項卡群組同一個判定)。改前 role=group 一律算 → 給一串加有名字的 group,縫與列內間距都誤擋。
# KG1. workspace apps/tasks/src/pages/type-settings/field-settings-shared.tsx 的形狀(只重建最小形狀):SortableList 帶 role="group"
#      與 aria-label(屬性各一行),每列 = 把手 + Input + 刪除鈕(同檔元件,列內 items-start gap-2)→ 縫、列內兩行都放行
KG_ATTRS='className="flex w-full flex-col gap-2"
      role="group"
      aria-label="Options"'
KG1="${CHAIN_WS/className=\"flex flex-col gap-2\"/$KG_ATTRS}"
KG1="${KG1/className=\"flex items-center gap-2\"/className=\"flex items-start gap-2\"}"
run_hook "Write" "$APP_TSX" "content" "$KG1"
expect_silent "KG1. 一串(SortableList role=group + aria-label,每列帶刪除鈕)→ 縫與列內 gap-2 都 silent"
# KG1c.(對照)同一份把 role 換成 radiogroup(宣告本身就是選項群組)→ 照擋縫那一行 —— 證明放行看的是成員,不是有沒有 role
run_hook "Write" "$APP_TSX" "content" "${KG1/role=\"group\"/role=\"radiogroup\"}"
expect_block "KG1c.(對照)同結構 role=radiogroup → BLOCK" 'className="flex w-full flex-col gap-2"'
# KG2. role=group 直屬子元素全是 Checkbox(帶框選項卡,map)→ 照擋
KG2='export const Channels = ({ channels }) => (
  <div role="group" aria-label="通知管道" className="flex flex-col gap-2">
    {channels.map((c) => <Checkbox key={c.id} value={c.id} label={c.name} className="rounded-md border" />)}
  </div>
);'
run_hook "Write" "$APP_TSX" "content" "$KG2"
expect_block "KG2. role=group 包 Checkbox 的直排 map gap-2 → BLOCK" 'className="flex flex-col gap-2">'
# KG2c.(對照)同一份每筆換成一般帶框的 div(不是單選 / 複選控件)→ 一串,放行
run_hook "Write" "$APP_TSX" "content" 'export const Channels = ({ channels }) => (
  <div role="group" aria-label="通知管道" className="flex flex-col gap-2">
    {channels.map((c) => <div key={c.id} className="rounded-md border">{c.name}</div>)}
  </div>
);'
expect_silent "KG2c.(對照)role=group 包帶框 div → silent"
# KG3. Switch 版 → 照擋
run_hook "Write" "$APP_TSX" "content" "${KG2//Checkbox/Switch}"
expect_block "KG3. role=group 包 Switch 的直排 map gap-2 → BLOCK" 'className="flex flex-col gap-2">'
# KG4. 原生寫法:每筆是 <label> 包 <input type="checkbox"> → 照擋
KG4='export const Channels = ({ channels }) => (
  <div role="group" aria-label="通知管道" className="flex flex-col gap-2">
    {channels.map((c) => (
      <label key={c.id} className="rounded-md border">
        <input type="checkbox" name="channels" value={c.id} />
        {c.name}
      </label>
    ))}
  </div>
);'
run_hook "Write" "$APP_TSX" "content" "$KG4"
expect_block "KG4. role=group 包 label > input[type=checkbox] 的直排 map gap-2 → BLOCK" 'className="flex flex-col gap-2">'
# KG4c.(對照)同一份 input 換成 type="text"(不是單選 / 複選)→ 一串,放行
run_hook "Write" "$APP_TSX" "content" "${KG4/type=\"checkbox\"/type=\"text\"}"
expect_silent "KG4c.(對照)label > input[type=text] → silent"
# KG5. 祖先是 role=group、中間隔一層排版外層;每筆是同檔元件、回傳 Checkbox → 照擋(一串往上找時看這一串的每一筆)
KG5='function ChannelOption({ channel }) {
  return <Checkbox value={channel.id} label={channel.name} className="rounded-md border" />
}

export const Channels = ({ channels }) => (
  <div role="group" aria-label="通知管道">
    <div className="flex flex-col gap-2">
      {channels.map((c) => <ChannelOption key={c.id} channel={c} />)}
    </div>
  </div>
);'
run_hook "Write" "$APP_TSX" "content" "$KG5"
expect_block "KG5. role=group 祖先 + 同檔元件回傳 Checkbox 的直排 map gap-2 → BLOCK" '<div className="flex flex-col gap-2">'
# KG5c.(對照)同檔元件改回傳帶框的 div → 一串,放行
run_hook "Write" "$APP_TSX" "content" 'function ChannelOption({ channel }) {
  return <div className="rounded-md border">{channel.name}</div>
}

export const Channels = ({ channels }) => (
  <div role="group" aria-label="通知管道">
    <div className="flex flex-col gap-2">
      {channels.map((c) => <ChannelOption key={c.id} channel={c} />)}
    </div>
  </div>
);'
expect_silent "KG5c.(對照)role=group 祖先 + 同檔元件回傳帶框 div → silent"
# KG6. CheckboxGroup 本身直排 map Checkbox(宣告本身就是選項群組,不看成員)→ 照擋
run_hook "Write" "$APP_TSX" "content" "${KG2/<div role=\"group\" aria-label=\"通知管道\" className=\"flex flex-col gap-2\">/<CheckboxGroup aria-label=\"通知管道\" className=\"flex flex-col gap-2\">}"
expect_block "KG6. CheckboxGroup 本身直排 map gap-2 → BLOCK" 'className="flex flex-col gap-2">'
# TG1. 規則 3 同一個判定:標題 → role=group 的選項卡(<label> 包 checkbox,每張帶框)mt-2 → 放行
TG1='const Channels = () => (
  <div>
    <h4 className="text-h6 font-medium">Channels</h4>
    <div role="group" aria-label="Channels" className="mt-2 grid grid-cols-3 gap-[var(--layout-space-tight)]">
      <label className="rounded-md border"><input type="checkbox" name="channels" value="email" />Email</label>
      <label className="rounded-md border"><input type="checkbox" name="channels" value="push" />Push</label>
    </div>
  </div>
);'
run_hook "Write" "$APP_TSX" "content" "$TG1"
expect_silent "TG1. 標題塊:標題 → role=group 選項卡群組 mt-2 → silent"
# TG1x.(對照)role=group 底下是帶框的一般 div(不是選項)= 只是包著有框東西的容器 → mt-2 照擋
run_hook "Write" "$APP_TSX" "content" "$(printf '%s' "$TG1" | sed 's#<label className="rounded-md border"><input type="checkbox" name="channels" value="[a-z]*" />\([A-Za-z]*\)</label>#<div className="rounded-md border">\1</div>#')"
expect_block "TG1x.(對照)標題 → role=group 包帶框 div mt-2 → BLOCK" 'className="mt-2 grid'

# M6. 多行 /* … */ 註解裡的 gap-2 → 放行(M1 = 行尾 //、M2 = {/* … */},這一格補第三種寫法)
run_hook "Write" "$APP_TSX" "content" \
  '/*
 * 列與列之間不要寫 gap-2,改用 layout-space token
 */
export const Rows = () => <div className="flex">內容</div>;'
expect_silent "M6. 多行 /* … */ 裡的 gap-2 不算 → silent"

# ── BL-166(2026-12-11):語意清單 / chip 列 / 檔案清單的「map 產生」要求清單項本身是 .map( 的回傳 ─────────────────
# 修前三格(BL166-1 / 2 / 3 的 BLOCK)都放行:語意清單與 chip 列只看「內容裡有 .map(」,檔案清單只看「子樹任何深度有 FileItem」。
# BL166-1. 探針(規格核對 S3 原句):唯一的 li 是條件式產生,.map( 在別的元素裡 → 照擋
run_hook "Write" "$APP_TSX" "content" 'const Milestones = () => (
  <ul className="flex flex-col gap-2">
    {open && <li>Q3 roadmap</li>}
    <Hidden>{rows.map((r) => <span key={r.id}>{r.title}</span>)}</Hidden>
  </ul>
);'
expect_block "BL166-1. 語意清單:唯一的 li 不是 .map( 的回傳(.map( 在 Hidden 裡)→ BLOCK"
# BL166-1b. 對照:同一份,li 改成 .map( 的回傳 → 放行
run_hook "Write" "$APP_TSX" "content" 'const Milestones = () => (
  <ul className="flex flex-col gap-2">
    {rows.map((r) => <li key={r.id}>{r.title}</li>)}
  </ul>
);'
expect_silent "BL166-1b. 語意清單:li 是 .map( 的回傳 → silent"
# BL166-1c. 對照:return 區塊寫法的 map 回傳 → 放行
run_hook "Write" "$APP_TSX" "content" 'const Milestones = () => (
  <ul className="flex flex-col gap-2">
    {rows.map((r) => {
      const done = r.state === "done"
      return <li key={r.id}>{done ? "✓ " : ""}{r.title}</li>
    })}
  </ul>
);'
expect_silent "BL166-1c. 語意清單:.map( 的 return 區塊回傳 li → silent"
# BL166-1d. 對照(story-layer-drift 抓到的誤判,CircularProgress 原則頁原句):對象含物件字面值、箭頭與 li 之間隔一行註解 → 放行
run_hook "Write" "$APP_TSX" "content" 'const Loading = () => (
  <ul aria-label="載入中的項目" className="flex flex-col gap-2 w-72">
    {Array.from({ length: 4 }).map((_, i) => (
      // 列內 旋轉指示 ↔ 文字 8px
      <li key={i}>載入項目 {i + 1}</li>
    ))}
  </ul>
);'
expect_silent "BL166-1d. 語意清單:Array.from({…}).map( 的回傳、中間隔註解 → silent"
# BL166-1e. 反面:同一份,註解後面接的是條件式(li 不是回傳值)→ 照擋
run_hook "Write" "$APP_TSX" "content" 'const Loading = () => (
  <ul aria-label="載入中的項目" className="flex flex-col gap-2 w-72">
    {Array.from({ length: 4 }).map((_, i) => (
      // 只顯示第一列
      i === 0 && <li key={i}>載入項目 {i + 1}</li>
    ))}
  </ul>
);'
expect_block "BL166-1e. 語意清單:註解後是條件式的 li(不是回傳值)→ BLOCK"
# BL166-2. chip 列:唯一的 li 是條件式,.map( 在 li 裡面(chip 不是一顆一個 li)→ 照擋
run_hook "Write" "$APP_TSX" "content" 'const QuickPrompts = () => (
  <ul role="list" className="flex flex-wrap gap-1">
    {open && <li>{prompts.map((p) => <Chip key={p.id} variant="assist">{p.text}</Chip>)}</li>}
  </ul>
);'
expect_block "BL166-2. assist chip 列:唯一的 li 不是 .map( 的回傳 → BLOCK"
# BL166-3. 檔案清單:FileItem 在別的元件裡(不是這個清單的清單項)→ 照擋
run_hook "Write" "$APP_TSX" "content" 'const Attachments = () => (
  <div className="flex flex-col gap-2">
    <FileUpload accept="image/*" />
    <Preview>{files.map((f) => <FileItem key={f.id} mode="rich" name={f.name} />)}</Preview>
  </div>
);'
expect_block "BL166-3. 檔案清單:FileItem 不是這個元素的清單項(包在 Preview 裡)→ BLOCK"
# BL166-3b. 對照:.map( 產生、Fragment 包著的 FileItem(直屬子元素經 map)→ 放行
run_hook "Write" "$APP_TSX" "content" 'const Attachments = () => (
  <div className="flex flex-col gap-2">
    <FileUpload accept="image/*" />
    {files.map((f) => (
      <Fragment key={f.id}>
        <FileItem mode="rich" name={f.name} />
      </Fragment>
    ))}
  </div>
);'
expect_silent "BL166-3b. 檔案清單:.map( 產生、Fragment 包著的 FileItem → silent"
# ── 規格核對必修 1(2026-12-11):file-item.spec.md「List wrapper 本身不加視覺」明文「上傳控件到它的清單同包一層 flex-col gap-N」。
# BL166-3c. 規格那句的寫法:FileUpload 與一個本身就是檔案清單的直屬子節點並排(清單在 {cond && …} 裡)→ 放行(1a0b8b97 誤擋)
run_hook "Write" "$APP_TSX" "content" 'const Attachments = () => (
  <div className="flex flex-col gap-2">
    <FileUpload accept="image/*" />
    {files.length > 0 && (
      <div className="flex flex-col gap-2">
        {files.map((f) => <FileItem key={f.id} mode="rich" name={f.name} />)}
      </div>
    )}
  </div>
);'
expect_silent "BL166-3c. 上傳控件 + 本身就是檔案清單的直屬子節點 → silent"
# BL166-3d. 反面:並排的那一個不是檔案清單(FileItem 在它下面的 Card 裡、任意深度)→ 照擋(外層自己的 gap-2)
run_hook "Write" "$APP_TSX" "content" 'const Attachments = () => (
  <div className="flex flex-col gap-2">
    <FileUpload accept="image/*" />
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <Card>{files.map((f) => <FileItem key={f.id} mode="rich" name={f.name} />)}</Card>
    </div>
  </div>
);'
expect_block "BL166-3d. 上傳控件 + 並排的包裝裡 FileItem 在任意深度 → BLOCK"
# BL166-3e. 反面:有檔案清單、但並排的不是上傳控件 → 照擋(只認 item_companions 列的元件)
run_hook "Write" "$APP_TSX" "content" 'const Attachments = () => (
  <div className="flex flex-col gap-2">
    <SectionHeader title="附件" />
    <div className="flex flex-col gap-2">
      {files.map((f) => <FileItem key={f.id} mode="rich" name={f.name} />)}
    </div>
  </div>
);'
expect_block "BL166-3e. 檔案清單旁邊並排的不是上傳控件 → BLOCK"

# ── 一排 Tag(BL-711 / BL-755 同族;產品端 168 候選實測誤擋):tag.spec.md「圓角與間距」「Tag 與 Tag 之間：gap-1（4px）」──
tag_row() { run_hook "Write" "$APP_TSX" "content" "$2"; "$1" "$3"; }
ROW='<div className="flex flex-wrap gap-1">'
tag_row expect_silent "export const A = () => $ROW<Tag>財務</Tag><Tag>急件</Tag></div>;" "TR1. 直接並排的兩顆 Tag → silent"
tag_row expect_silent "export const A = () => $ROW{tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>;" "TR2. map 出來的 Tag → silent"
tag_row expect_silent "export const A = () => $ROW{tags.map((t) => (
  <Tooltip key={t.id}><TooltipTrigger asChild><Tag>{t.name}</Tag></TooltipTrigger><TooltipContent>{t.note}</TooltipContent></Tooltip>
))}</div>;" "TR3. 每顆 Tag 外面包 Tooltip → silent"
# 欄位裡的 Tag 區:內容先存成變數,每顆由同檔函式畫,最後一格是打字的地方(combobox.spec.md「邊界案例」Empty)
FIELD='export function Recipients() {
  const plain = (r: Row) => {
    const onKey = () => { return null }
    if (!r.tip) return <Tag key={r.id} onKeyDown={onKey}>{r.name}</Tag>
    const t = <Tag key={r.id}>{r.name}</Tag>
    return <Tooltip key={r.id}><TooltipTrigger asChild>{t}</TooltipTrigger><TooltipContent>{r.tip}</TooltipContent></Tooltip>
  }
  const box = (<span className="flex flex-1"><input aria-label="收件人" /></span>)
  const cells = rows.map((r) => (r.bad ? BAD(r) : plain(r)))
  cells.splice(cells.length, 0, box)
  return <div className={cn(error && "border-error", "flex w-full flex-wrap items-center gap-1 rounded-md border")}>{cells}</div>
}
function BAD(r: Row) { return <Button>{r.name}</Button> }'
tag_row expect_silent "${FIELD//BAD(r)/plain(r)}" "TR4. 欄位的 Tag 區:變數 + 同檔函式 + 打字那一格 → silent"
tag_row expect_block "$(sed 's/^function BAD.*//; s/^export function/function BAD(r: Row) { return <Button>{r.name}<\/Button> }\nexport function/' <<<"$FIELD")" "TR5. 同一份,其中一種會畫成 Button → BLOCK"
tag_row expect_block "${FIELD//<input aria-label=\"收件人\" \/>/收件人}" "TR6. 加進去的那一格不是打字的地方 → BLOCK"
# 同一組 class 包別的內容照擋
tag_row expect_block "export const A = () => $ROW<Tag>財務</Tag><Button>編輯</Button></div>;" "TR7. Tag 與 Button 混排 → BLOCK"
tag_row expect_block "export const A = () => $ROW{people.map((p) => <span key={p}>{p}</span>)}</div>;" "TR8. 一般內容 → BLOCK"
tag_row expect_block "export const A = () => $ROW{children}<Tag>財務</Tag><Tag>急件</Tag></div>;" "TR9. 裡面有看不出畫什麼的內容 → BLOCK"
tag_row expect_block "export const A = () => $ROW 部門<Tag>財務</Tag><Tag>急件</Tag></div>;" "TR10. 裡面有直接寫的字 → BLOCK"
tag_row expect_block "export const A = () => <div className=\"flex flex-col gap-1\"><Tag>財務</Tag><Tag>急件</Tag></div>;" "TR11. 直排 → BLOCK"
tag_row expect_block "export const A = () => <div className=\"flex flex-wrap gap-2\"><Tag>財務</Tag><Tag>急件</Tag></div>;" "TR12. 間距不是 4px → BLOCK"

# 擋下時的訊息要帶到對的值:標籤 8px 被擋,訊息只列 12 / 16 → 產品端實測照著改成 12px,仍然不是規格的 4px。
# TR13 看訊息;TR15 = 照訊息改完的同一段內容要放行(文字、按鈕留在外層)。
MIXED() { printf '%s' "export const A = () => (
  <div role=\"group\" aria-label=\"已套用的篩選條件\" className=\"flex flex-wrap items-center $1\">
    <span>符合條件 12 張</span>
    $2{conditions.map(({ key, text }) => <Tag key={key} onRemove={() => clear(key)}>{text}</Tag>)}$3
    <Button variant=\"text\" size=\"xs\" onClick={clearAll}>清除全部</Button>
  </div>
);"; }
run_hook "Write" "$APP_TSX" "content" "$(MIXED gap-2 '' '')"
expect_block "TR13. 標籤跟文字、按鈕混排 8px → BLOCK,訊息講出標籤之間用 gap-1" "標籤之間用 gap-1"
tag_row expect_block "export const A = () => <div className=\"flex flex-wrap gap-2\">{tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>;" "TR14. 整排只有標籤但 8px → BLOCK"
run_hook "Write" "$APP_TSX" "content" "$(MIXED 'gap-[var(--layout-space-tight)]' '<div className="flex flex-wrap gap-1">' '</div>')"
expect_silent "TR15. 照訊息改:標籤自己包一層 gap-1 → silent"

# ── 同一個值在 .tsx 與 .css 同一個判定(BL-713;產品端 168 候選實測:膠囊 .tsx 放行、.css 擋下)──
# 每一列:名稱 | .tsx 的 class | .css 的宣告 | 兩邊共同的判定
while IFS='|' read -r name cls css verdict; do
  run_hook "Write" "$APP_TSX" "content" "export const A = () => <a href=\"/d\" className=\"$cls\">文件</a>;"
  "expect_$verdict" "CSS=TSX $name(.tsx)→ $verdict"
  run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" ".doc { $css }"
  "expect_$verdict" "CSS=TSX $name(.css)→ $verdict"
done <<'PAIRS'
膠囊圖示與字 4px|inline-flex items-center gap-1 rounded-md|display: inline-flex; align-items: center; gap: 4px; border-radius: var(--radius-md)|silent
同上,8px|inline-flex items-center gap-2|display: inline-flex; align-items: center; gap: .5rem|silent
左右外距 1px|inline-flex mx-px|display: inline-flex; margin: 0 1px|silent
膠囊左右留白 6px|inline-flex items-center gap-1 px-1.5|display: inline-flex; align-items: center; gap: 4px; padding: 0 6px|block
膠囊間距 12px|inline-flex items-center gap-3|display: inline-flex; align-items: center; gap: 12px|block
沒有對齊|inline-flex gap-1|display: inline-flex; gap: 4px|block
一般橫排|flex items-center gap-1|display: flex; align-items: center; gap: 4px|block
PAIRS
# 一塊宣告不能借隔壁那一塊的 inline-flex;@apply 與宣告同一個判定
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" '.a { display: inline-flex; align-items: center; gap: 4px } .b { display: grid; gap: 4px }'
expect_block "CSS1. 同一行另一塊的 gap 沒有自己的證據 → BLOCK"
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" '.a { @apply inline-flex items-center gap-1; }'
expect_silent "CSS2. @apply inline-flex items-center gap-1 → silent"
run_hook "Write" "/Users/x/my-project/apps/template/src/doc.css" "content" '.a { @apply grid gap-1; }'
expect_block "CSS3. @apply grid gap-1 → BLOCK"

# ── 規格每一列寫的值,檢查都認得(2026-12-22,產品回報:頁面列表的頭像到文字規格寫 gap-3,左右用 token 時卻被擋)──
# 值直接讀 item-anatomy.spec.md 的表,不在這裡抄一份:規格改了值而登記沒跟上,放行那幾格就紅。
ITEM_SPEC="$SCRIPT_DIR/../../../src/patterns/element-anatomy/item-anatomy.spec.md"
SPEC_VALUES=$(python3 - "$ITEM_SPEC" <<'PY'
import re, sys
text = open(sys.argv[1], encoding="utf-8").read()
page = text.split("### 頁面列表", 1)[1].split("\n## ", 1)[0]
row = lambda name: next(line for line in page.split("\n") if line.startswith(f"| {name} |")).split("|")[2]
side = re.findall(r"`(px-[^`]+)`", row("padding-x"))
gap = re.findall(r"`(gap-[^`]+)`", row("prefix ↔ content gap"))
owner = text.split("## 垂直 padding 歸屬", 1)[1].split("\n## ", 1)[0]
tree = next(line for line in owner.split("\n") if line.startswith("| `TreeView`(獨立使用"))
outer = re.findall(r"`(py-[^`]+)`", tree)
if len(side) != 1 or len(gap) != 1 or len(outer) != 1:
    raise SystemExit(f"規格表的值讀不到:{side} {gap} {outer}")
print(side[0], gap[0], outer[0])
PY
) || { echo "  FAIL  SV0. 規格表的值讀不到"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - SV0"; SPEC_VALUES="x x x"; }
read -r SV_SIDE SV_GAP SV_OUTER <<< "$SPEC_VALUES"
SV_PARTS='<ItemAvatar mode="block" src={m.photo} alt={m.name} /><ItemContent mode="scanning" label={m.name} description={m.role} />'
# sv_row <列的 class> [<列裡面的東西>] [<標籤與屬性>]
sv_row() {
  local kids="${2:-$SV_PARTS}" tag="${3:-li}"
  printf 'const Members = () => (\n  <ul className="flex flex-col">\n    {members.map((m) => (\n      <%s className="%s">\n        %s\n      </%s>\n    ))}\n  </ul>\n);' \
    "$tag" "$1" "$kids" "${tag%% *}"
}
sv_case() { # sv_case silent|block <名稱> <內容>
  run_hook "Write" "$APP_TSX" "content" "$3"
  if [ "$1" = silent ]; then expect_silent "$2 → silent"; else expect_block "$2 → BLOCK"; fi
}
SV_TIGHT='py-[var(--layout-space-tight)]'
sv_case silent "SV1. 頁面列表列:$SV_GAP + $SV_SIDE" "$(sv_row "flex items-start $SV_GAP $SV_SIDE $SV_TIGHT")"
# 左右寫死 16:寬鬆密度比頁首的標題往外 8(規格只留跟密度變的那一種)
sv_case block "SV2. 同一列,左右寫死 px-4" "$(sv_row "flex items-start $SV_GAP px-4 $SV_TIGHT")"
sv_case block "SV2b. 列上只有名字零件,左右寫死 px-4" "$(sv_row "flex items-start px-4" '<ItemContent label={m.name} />')"
sv_case silent "SV3. 同上,整列可點、滑過有底色" "$(sv_row "flex items-start $SV_GAP $SV_SIDE hover:bg-neutral-hover" "" 'button onClick={open}')"
sv_case silent "SV4. 同上,頭像是產品自己的包裝(由 ItemContent 作證)" \
  "$(sv_row "flex items-start $SV_GAP $SV_SIDE" '<PersonAvatar person={m} /><ItemContent label={m.name} />')"
sv_case silent "SV5. 列上只有名字零件:只寫 $SV_SIDE" "$(sv_row "flex items-start $SV_SIDE" '<ItemContent label={m.name} />')"
# 同一列的五種包法:放行只看左右,寫死 px-4 的同一列照擋
while IFS='|' read -r name tag kids; do
  sv_case silent "SV5. $name:$SV_SIDE" "$(sv_row "flex items-start $SV_GAP $SV_SIDE" "$kids" "$tag")"
  sv_case block "SV5x. $name:px-4" "$(sv_row "flex items-start $SV_GAP px-4" "$kids" "$tag")"
done <<'ROWS'
列是路由的 Link|Link to={m.url}|<ItemAvatar src={m.photo} alt={m.name} /><ItemContent label={m.name} />
列是 section|section|<ItemAvatar src={m.photo} alt={m.name} /><ItemContent label={m.name} />
頭像包在連結裡、內容包一層|li|<Link to={m.url}><ItemAvatar src={m.photo} alt={m.name} /></Link><div className="min-w-0 flex-1"><ItemContent label={m.name} /></div>
只有內容、包一層|li|<div className="min-w-0 flex-1"><ItemContent label={m.name} /></div>
有照片才畫頭像、內容包一層|li|{m.photo && <ItemAvatar src={m.photo} alt={m.name} />}<div className="min-w-0 flex-1"><ItemContent label={m.name} /></div>
ROWS
sv_case silent "SV6. 獨立使用的 TreeView 外層 $SV_OUTER" "const Folders = () => (
  <div className=\"rounded-md border border-divider $SV_OUTER\"><TreeView items={folders} /></div>
);"
SV_LIST="const Members = () => (
  <ul className=\"flex flex-col rounded-md border border-divider $SV_OUTER\">
    {members.map((m) => (
      <li key={m.id} className={cn('flex items-start', ROW_TEXT_PADDING.scanning.md)}>$SV_PARTS</li>
    ))}
  </ul>
);"
sv_case silent "SV7. 有框的語意清單外層 $SV_OUTER" "$SV_LIST"
# 反例:每一條都差一個條件
sv_case block "SVX1. 沒有頭像也沒有 Item 零件" "$(sv_row "flex items-start $SV_GAP $SV_SIDE" '<Info size={16} /><span>北區本週五維護</span>')"
sv_case block "SVX2. 零件在更深一層,不是這一列的" "$(sv_row "flex items-start $SV_GAP $SV_SIDE" '<Card><ItemAvatar /></Card><Card />')"
sv_case block "SVX3. 直排" "$(sv_row "flex flex-col items-start $SV_GAP $SV_SIDE")"
sv_case block "SVX4. 列距不是規格的值(gap-4)" "$(sv_row "flex items-start gap-4 $SV_SIDE")"
sv_case block "SVX5. 左右只在寬螢幕才有" "$(sv_row "flex items-start $SV_GAP md:$SV_SIDE")"
sv_case block "SVX6. 左邊又收成 0" "$(sv_row "flex items-start $SV_GAP $SV_SIDE pl-0")"
sv_case block "SVX7. 上下寫死 py-3" "$(sv_row "flex items-start $SV_GAP $SV_SIDE py-3")"
sv_case block "SVX8. 左右寫死 px-4、裡面不是列" "$(sv_row "px-4" '<p>{m.note}</p>')"
sv_case block "SVX9. TreeView 旁邊還有別的東西" "const Folders = () => (
  <div className=\"$SV_OUTER\"><h3>北區資料夾</h3><TreeView items={folders} /></div>
);"
sv_case block "SVX10. 有分隔線的清單(列自己給上下)" "${SV_LIST/flex flex-col rounded/flex flex-col divide-y rounded}"
sv_case block "SVX11. 沒有框的清單" "${SV_LIST/ rounded-md border border-divider/}"
sv_case block "SVX12. 有框但不是清單" "const Card = () => (
  <div className=\"border $SV_OUTER\"><ItemContent label={name} /></div>
);"
# 對照:拿掉這三筆登記,放行那幾格就紅(證明放行真的來自登記)
SV_OFF_CORPUS="$TMP_DIR/spec-values-off"
mkdir -p "$SV_OFF_CORPUS/references" "$SV_OFF_CORPUS/packages/design-system/src/tokens/layoutSpace"
cp "$SCRIPT_DIR/../../../src/tokens/layoutSpace/layoutSpace.css" "$SV_OFF_CORPUS/packages/design-system/src/tokens/layoutSpace/layoutSpace.css"
python3 - "$SCRIPT_DIR/../../../src/tokens/utility-registry.json" "$SV_OFF_CORPUS/references/utility-registry.json" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
policy = data["spacing"]["canonical_micro_geometry"]
drop = {"page-list-row", "tree-wrapper", "framed-row-list"}
kept = [p for p in policy["spec_registered_patterns"] if p["id"] not in drop]
assert len(policy["spec_registered_patterns"]) - len(kept) == len(drop)
policy["spec_registered_patterns"] = kept
json.dump(data, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
PY
export GOVERNANCE_CORPUS_ROOT="$SV_OFF_CORPUS"
sv_case block "SVC1. 拿掉登記:$SV_GAP + $SV_SIDE" "$(sv_row "flex items-start $SV_GAP $SV_SIDE")"
sv_case block "SVC2. 拿掉登記:有框清單 $SV_OUTER" "$SV_LIST"
unset GOVERNANCE_CORPUS_ROOT

# ── BL-869:自帶上下 8px 的清單格,直屬畫出來的東西每一個都要是列(registry list_cell)──
# 每一格跑兩次:現行版照預期,弄壞那一條之後要翻面(第三個參數 = 弄壞哪一條)。翻不了面 = 這一格沒有在量它說的事。
LC="$TMP_DIR/list-cell"
python3 - "$SCRIPT_DIR/.." "$LC" <<'PY'
import json, os, re, shutil, sys
hooks, out = sys.argv[1:]
lib = open(f"{hooks}/lib/_micro_geometry.sh", encoding="utf-8").read()
registry = open(f"{hooks}/../../src/tokens/utility-registry.json", encoding="utf-8").read()
# 程式的每一條:(原文, 弄壞成)
code = {
    "every-one": ("        if got is None:\n            return None\n        out += [(kind, many or again)", "        if got is None:\n            continue\n        out += [(kind, many or again)"),
    "see-through": ("    return None if kids is None else rows_of(lines, kids, listed, depth)", "    kids = [(kid, True) for kid, _ in dom_children(node)] if kids is None else kids\n    return rows_of(lines, kids, listed, depth)"),
    "label-only": ('any(kind != "label" for kind in kinds)', "bool(kinds)"),
    "several": ("several = lambda kind: kinds.count(kind) >= 2 or (kind, True) in rows", "several = lambda kind: True"),
    "one-owner": ("own = _OWN_VERTICAL_RE.search(attrs) is None and is_stacked(node)", "own = is_stacked(node)"),
    "stacked": ("rows = rows_in(lines, node, listed, depth) if is_stacked(node) else None", "rows = rows_in(lines, node, listed, depth)"),
    "field-in-item": (" if listed and not (kids and all(is_field_control(kid) for kid in kids)) else None", " if listed else None"),
    "known-design-system": ('known = node["name"] in imports or name != node["name"] or name.endswith', "known = name.endswith"),
    "known-field-name": (" or name.endswith(tuple(field_controls))", ""),
    "item-needs-list": ('return [("item", False)] if listed and not', 'return [("item", False)] if not'),
    "unseen-needs-list": ("if listed and own_component else None", "if own_component else None"),
    "row-direction": ('or own_component) and not has_utility(attrs, "flex-col")', "or own_component)"),
    "row-component": ('(name in list_cell["row_elements"] or own_component)', 'name in list_cell["row_elements"]'),
    "tree-row": ('if node["name"] in drawing:', "if False:"),
    "control-row": ('return [("control-row" if any(is_field_control(kid) for kid in kids) else "row", False)]', 'return None if any(is_field_control(kid) for kid in kids) else [("row", False)]'),
    "control-row-several": ('"control-row" if any(is_field_control(kid) for kid in kids) else "row"', '"row"'),
    "nested-list": ("if is_list_element(node) and name[:1].islower():", "if False:"),
    "item": ('if name in list_items or has_role(attrs, list_item_roles | {"option"}):', "if False:"),
    "item-holds-row": ('if wrapped and all(kind == "row" for kind, _ in wrapped):', "if False:"),
    "item-holds-label": ('if wrapped and all(kind == "row" for kind, _ in wrapped):', "if wrapped:"),
    "listbox": ('list_container_roles | {"listbox"}', "list_container_roles"),
    "same-file": ("    if inside is not None:\n        # 樹狀", "    if False:\n        # 樹狀"),
    "same-file-wrapped": ("wrap = _COMPONENT_WRAP_RE.match(text, lo, hi)", "wrap = None"),
    "unseen": ("return [(name, False)] if listed and own_component else None", "return None"),
    "screen-reader-only": ('if "sr-only" in (jsx_prop(node, "className")[1] or "").split():', "if False:"),
    "anchor": ('return node["self_closing"] and node["name"] in ("div", "span") and all(', "return False and all("),
    "import-alias": ('name = imports.get(node["name"]) or (', "name = ("),
    "namespace": ('head == "DS" or head + "." in imports', "False"),
}
# 登記的每一份名單:換成對不到的名字
lists = ["menu_items", "menu_companions", "list_components", "row_parts", "row_elements", "wrappers", "floating_components", "unpainted_members"]
def edit(change):
    data = json.loads(registry)
    change(data["spacing"]["canonical_micro_geometry"])
    return json.dumps(data, ensure_ascii=False)
def patterns(policy, change):
    for p in policy["spec_registered_patterns"]:
        if p["id"] in ("scroll-area-list", "overlay-list-region"):
            change(p)
corpora = {name: edit(lambda policy, name=name: policy["list_cell"].update({name: ["LaneRemoved"]})) for name in lists}
corpora["double-inset"] = edit(lambda policy: policy["list_cell"]["wrappers"].append("MenuGroup"))
corpora["marked"] = edit(lambda policy: patterns(policy, lambda p: p.pop("owner_any", None)))
corpora["framed-off"] = edit(lambda policy: policy.update(spec_registered_patterns=[p for p in policy["spec_registered_patterns"] if p["id"] != "framed-row-list"]))
# 改成只看裡面有沒有一個零件(BL-869 以前的寫法)
corpora["framed-any-part"] = edit(lambda policy: [(p.pop("rows_only"), p.update(subtree_components=["ItemLabel", "ItemContent", "MenuItem"], subtree_min=1)) for p in policy["spec_registered_patterns"] if p["id"] == "framed-row-list"])
corpora["ancestor"] = edit(lambda policy: patterns(policy, lambda p: p.pop("ancestor_any")))
for name in sorted({*code, *corpora}):
    target = f"{out}/{name}"
    shutil.copytree(f"{hooks}/lib", f"{target}/hooks/lib")
    for item in ("check_layout_space_magic_numbers.sh", "_log-fire.sh"):
        if os.path.exists(f"{hooks}/{item}"):
            shutil.copy(f"{hooks}/{item}", f"{target}/hooks/{item}")
    text = lib
    if name in code:
        before, after = code[name]
        assert lib.count(before) == 1, (name, lib.count(before))
        text = lib.replace(before, after)
    open(f"{target}/hooks/lib/_micro_geometry.sh", "w", encoding="utf-8").write(text)
    os.makedirs(f"{target}/corpus/references")
    os.makedirs(f"{target}/corpus/packages/design-system/src/tokens/layoutSpace")
    shutil.copy(f"{hooks}/../../src/tokens/layoutSpace/layoutSpace.css", f"{target}/corpus/packages/design-system/src/tokens/layoutSpace/")
    open(f"{target}/corpus/references/utility-registry.json", "w", encoding="utf-8").write(corpora.get(name, registry))
PY
LC_IMPORTS="import { Alert, DropdownMenuItem, Empty, Input, MenuItem as Item, SortableList } from '@qijenchen/design-system'
import * as Kit from '@qijenchen/design-system'
import { MemberRow } from './member-row'"
# lc_scroll / lc_body <格子的開標籤> <裡面> [同檔的其他宣告]
# 裡面另起一行:寫著 Separator 的那一行整行不判,寫在同一行會把格子一起放掉
lc_scroll() { printf '%s\n%s\nconst Panel = () => (\n  <ScrollArea className="max-h-60">\n    <%s>\n      %s\n    </%s>\n  </ScrollArea>\n);' "$LC_IMPORTS" "${3:-}" "$1" "$2" "${1%% *}"; }
lc_body() { printf '%s\n%s\nconst Panel = () => (\n  <DialogBody className="!px-0">\n    <%s>\n      %s\n    </%s>\n  </DialogBody>\n);' "$LC_IMPORTS" "${3:-}" "$1" "$2" "${1%% *}"; }
lc() {
  local want="$1" name="$2" broken="$3" content="$4" hook="$HOOK"
  run_hook "Write" "$APP_TSX" "content" "$content"
  "expect_$want" "$name"
  HOOK="$LC/$broken/hooks/check_layout_space_magic_numbers.sh"; export GOVERNANCE_CORPUS_ROOT="$LC/$broken/corpus"
  run_hook "Write" "$APP_TSX" "content" "$content"
  HOOK="$hook"; unset GOVERNANCE_CORPUS_ROOT
  if [ "$want" = silent ]; then expect_block "${name%%.*} 弄壞 $broken → 擋"; else expect_silent "${name%%.*} 弄壞 $broken → 放行"; fi
}
LC_DIV='div className="py-2"'
LC_REGION='div data-layout-region="unbounded" className="py-2"'
LC_LIST='div role="list" className="flex flex-col py-2"'
LC_UL='ul className="py-2"'
LC_MENU='{spaces.map((s) => <DropdownMenuItem key={s.id}>{s.name}</DropdownMenuItem>)}'
LC_LI='{members.map((m) => <li key={m.id}>{m.name}</li>)}'
LC_ROWS='{members.map((m) => <MemberRow key={m.id} member={m} />)}'
LC_PARTS='<div key={m.id} className="flex items-start"><ItemAvatar src={m.src} /><ItemContent label={m.name} /></div>'

# 放行:捲動區
lc silent "LC1. 選單項目" menu_items "$(lc_scroll "$LC_DIV" "$LC_MENU")"
lc silent "LC2. 選單項目,中間夾小標題與分隔線" menu_companions "$(lc_scroll "$LC_DIV" "<DropdownMenuLabel>我的</DropdownMenuLabel>$LC_MENU<DropdownMenuSeparator />$LC_MENU")"
lc silent "LC3. 選單項目分組(群組自己不帶上下內距)" wrappers "$(lc_scroll "$LC_DIV" "<DropdownMenuGroup>$LC_MENU</DropdownMenuGroup>")"
lc silent "LC4. 子選單:開在旁邊的內容不算這一格" floating_components "$(lc_scroll "$LC_DIV" '<DropdownMenuSub><DropdownMenuSubTrigger>移到</DropdownMenuSubTrigger><DropdownMenuSubContent><Input /></DropdownMenuSubContent></DropdownMenuSub>')"
lc silent "LC5. Item 零件組的列" row_parts "$(lc_scroll "$LC_DIV" "{members.map((m) => $LC_PARTS)}")"
lc silent "LC6. 同上,列的元素" row_elements "$(lc_scroll "$LC_DIV" "{members.map((m) => $LC_PARTS)}")"
lc silent "LC6b. 同上,整列是路由的 Link" row-component "$(lc_scroll "$LC_DIV" '{members.map((m) => <Link key={m.id} to={m.url} className="flex items-start"><ItemAvatar src={m.src} /><ItemContent label={m.name} /></Link>)}')"
lc silent "LC6c. 同上,列尾端放角色選單" control-row "$(lc_scroll "$LC_DIV" '{members.map((m) => <div key={m.id} className="flex items-start gap-3 px-[var(--layout-space-loose)]"><ItemAvatar src={m.src} /><ItemContent label={m.name} /><Select options={roles} /></div>)}')"
lc silent "LC7. 裡面一份 ul" nested-list "$(lc_scroll "$LC_DIV" "<ul>$LC_LI</ul>")"
lc silent "LC8. 這一格自己就是 ul" item "$(lc_scroll "$LC_UL" "$LC_LI")"
lc silent "LC9. role=listbox + role=option(同 TimePicker 的欄)" listbox "$(lc_scroll 'div role="listbox" className="flex flex-col py-2"' '{hours.map((h) => <button key={h} role="option">{h}</button>)}')"
lc silent "LC10. 導覽清單 SidebarMenu" list_components "$(lc_scroll "$LC_DIV" '<SidebarMenu>{links}</SidebarMenu>')"
lc silent "LC11. 列寫成同檔元件" same-file "$(lc_scroll "$LC_DIV" '{members.map((m) => <PersonRow key={m.id} m={m} />)}' "function PersonRow({ m }: { m: Member }) {
  if (!m) return null
  return ($LC_PARTS)
}")"
lc silent "LC12. 同上,包在 memo / forwardRef 裡" same-file-wrapped "$(lc_scroll "$LC_DIV" '{spaces.map((s) => <SpaceItem key={s.id} s={s} />)}' 'const SpaceItem = React.memo(forwardRef<HTMLDivElement, Props>(({ s }, ref) => <DropdownMenuItem ref={ref}>{s.name}</DropdownMenuItem>))')"
lc silent "LC12b. 樹狀清單:列元件裡面畫自己" tree-row "$(lc_scroll "$LC_DIV" '{pages.map((p) => <PageRow key={p.id} p={p} />)}' 'function PageRow({ p }: { p: Page }) {
  return <><DropdownMenuItem>{p.name}</DropdownMenuItem>{p.children.map((c) => <PageRow key={c.id} p={c} />)}</>
}')"
lc silent "LC13. 捲到底才載入的定位點" anchor "$(lc_scroll "$LC_DIV" "$LC_MENU<div ref={sentinelRef} aria-hidden />")"
lc silent "LC14. 只給讀屏的狀態" screen-reader-only "$(lc_scroll "$LC_DIV" "$LC_MENU<div role=\"status\" className=\"sr-only\">{message}</div>")"
lc silent "LC15. 換了名字匯入" import-alias "$(lc_scroll "$LC_DIV" '{spaces.map((s) => <Item key={s.id}>{s.name}</Item>)}')"
lc silent "LC16. 整包匯入(Kit.MenuItem)" namespace "$(lc_scroll "$LC_DIV" '{spaces.map((s) => <Kit.MenuItem key={s.id}>{s.name}</Kit.MenuItem>)}')"
# 放行:對話框主體裡標成清單的那一格
lc silent "LC17. 別檔的列元件" unseen "$(lc_body "$LC_REGION" "$LC_ROWS")"
lc silent "LC18. 可拖曳的清單(拖曳外層與讀屏播報不畫東西)" unpainted_members "$(lc_body "$LC_REGION" "<DndContext onDragEnd={end}>{drag.liveRegion}<SortableContext items={ids}>$LC_ROWS</SortableContext></DndContext>")"
lc silent "LC19. ol" item "$(lc_body 'ol className="py-2"' "$LC_LI")"
LC_FRAME='div role="list" className="rounded-lg border border-border py-2"'
lc silent "LC19b. 只有一筆的清單,裡面是一列零件" item-holds-row "$(lc_scroll "$LC_UL" '<li><div className="flex items-start gap-3 px-[var(--layout-space-loose)]"><ItemAvatar src={me.src} /><ItemContent label={me.name} /></div></li>')"
lc silent "LC20. 有外框的列清單" framed-off "$(lc_scroll "$LC_FRAME" "$LC_MENU" | sed 's/ScrollArea/section/')"

# 擋:混了別的內容
lc block "LCX1. 說明 + 輸入框 + 一個選單項目" every-one "$(lc_scroll "$LC_DIV" '<p>先選範圍</p><Input value={q} /><DropdownMenuItem>全部</DropdownMenuItem>')"
lc block "LCX2. 一行字 + 選單項目" see-through "$(lc_scroll "$LC_DIV" "共 3 個$LC_MENU")"
lc block "LCX3. 選單項目 + 看不出畫什麼的運算式" see-through "$(lc_scroll "$LC_DIV" "$LC_MENU{footer}")"
lc block "LCX4. 沒有資料時換成空狀態" every-one "$(lc_scroll "$LC_DIV" '{spaces.length ? spaces.map((s) => <DropdownMenuItem key={s.id}>{s.name}</DropdownMenuItem>) : <Empty title="沒有 space" />}')"
lc block "LCX5. 分組裡混了輸入框" every-one "$(lc_scroll "$LC_DIV" "<DropdownMenuGroup><Input />$LC_MENU</DropdownMenuGroup>")"
lc block "LCX6. 只有小標題,沒有項目" label-only "$(lc_scroll "$LC_DIV" '<DropdownMenuLabel>我的</DropdownMenuLabel>')"
lc block "LCX7. MenuGroup 自己帶上下 8,再包一層變 16" double-inset "$(lc_scroll "$LC_DIV" "<MenuGroup>$LC_MENU</MenuGroup>")"
lc block "LCX8. 裡面的 ul 自己又帶上下內距" one-owner "$(lc_scroll "$LC_DIV" "<ul className=\"py-[var(--layout-space-tight)]\">$LC_LI</ul>")"
lc block "LCX9. 橫排的 ul" stacked "$(lc_scroll 'ul className="flex py-2"' "$LC_LI")"
lc block "LCX10. 清單項裡只有輸入框" field-in-item "$(lc_scroll "$LC_UL" '{fields.map((f) => <li key={f}><Input /></li>)}')"
lc block "LCX11. 清單只有一項" several "$(lc_scroll "$LC_UL" '<li><section><Input /></section></li>')"
lc block "LCX11b. 清單只有一項,裡面只有一列「名稱 + 輸入框」" item-holds-label "$(lc_scroll "$LC_UL" '<li><div className="flex items-start"><ItemLabel>名稱</ItemLabel><Input value={name} /></div></li>')"
lc block "LCX12. li 不在清單裡" item-needs-list "$(lc_scroll "$LC_DIV" "$LC_LI")"
lc block "LCX13. 別檔的列元件,這一格沒標成清單" unseen-needs-list "$(lc_scroll "$LC_DIV" "$LC_ROWS")"
lc block "LCX14. 直排的零件(不是一列)" row-direction "$(lc_scroll "$LC_DIV" '<div className="flex flex-col"><ItemLabel>名稱</ItemLabel><p>說明</p></div>')"
# 擋:標成清單,裡面不是
lc block "LCX14b. 只有一列「名稱 + 輸入框」" control-row-several "$(lc_scroll "$LC_DIV" '<div className="flex items-start"><ItemLabel>名稱</ItemLabel><Input value={name} /></div>')"
lc block "LCX15. 標了清單,其實是輸入框" every-one "$(lc_body "$LC_REGION" "<Input value={q} />$LC_ROWS")"
lc block "LCX16. 標了清單,其實是一段說明" see-through "$(lc_body "$LC_REGION" "請先選擇範圍$LC_ROWS")"
lc block "LCX17. 列的後面接一張表單" several "$(lc_body "$LC_REGION" "$LC_ROWS<InviteForm />")"
lc block "LCX18. 一排設計系統的 Alert" known-design-system "$(lc_body "$LC_LIST" '{alerts.map((a) => <Alert key={a.id} title={a.title} />)}')"
lc block "LCX19. 一排產品自己的輸入框" known-field-name "$(lc_body "$LC_REGION" '{fields.map((f) => <NameInput key={f} />)}')"
lc block "LCX20. 清單元件自己帶上下 8(SortableList)" known-design-system "$(lc_body "$LC_REGION" '{groups.map((g) => <SortableList key={g.id} items={g.items} />)}')"
lc block "LCX20b. 有外框、標了清單,裡面是說明與一個零件" framed-any-part "$(lc_scroll "$LC_FRAME" '<p>說明</p><div className="flex flex-col"><ItemLabel>名稱</ItemLabel><Input /></div>' | sed 's/ScrollArea/section/')"
lc block "LCX21. 對話框裡沒標成清單" marked "$(lc_body "$LC_DIV" "$LC_MENU")"
lc block "LCX22. 不在捲動區也不在浮層主體" ancestor "$(lc_scroll "$LC_DIV" "$LC_MENU" | sed 's/ScrollArea/section/')"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
