#!/bin/bash
# Tests for check_opacity_token_usage.sh(2026-05-06 v14.5.2)
#
# Hook 規則:*.tsx 寫 raw `opacity-{N}`(N 是數字非 0/100)→ soft warn 用 DS opacity token。
# 允許白名單:opacity-0 / opacity-100 / opacity-disabled。
# 排除:.stories.tsx / .test.* / .spec.tsx / tokens/opacity/*。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_opacity_token_usage.sh"
PROJECT_ROOT=$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)
REGISTRY="$PROJECT_ROOT/packages/design-system/src/tokens/utility-registry.json"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

run_hook() {
  local file_path="$1"
  local content="$2"
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg c "$content" \
    '{hook_event_name:"PreToolUse", tool_name: "Write", tool_input: {file_path: $fp, content: $c}}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$PROJECT_ROOT" \
    bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

run_raw() {
  local payload="$1"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$PROJECT_ROOT" \
    bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT")
  STDERR_TEXT=$(cat "$STDERR")
  rm -f "$STDOUT" "$STDERR"
}

is_exact_context() {
  local needle="$1" compact
  compact=$(printf '%s' "$STDOUT_TEXT" | jq -c . 2>/dev/null) || return 1
  [ "$STDOUT_TEXT" = "$compact" ] || return 1
  printf '%s' "$STDOUT_TEXT" | jq -se --arg needle "$needle" '
    length == 1
    and (.[0] | type == "object" and (keys | sort) == ["governanceContext"])
    and (.[0].governanceContext |
      type == "object"
      and (keys | sort) == ["hookEventName", "message"]
      and .hookEventName == "PreToolUse"
      and (.message | type == "string" and length > 0 and contains($needle)))
  ' >/dev/null
}

expect_pass_silent() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected both channels silent, exit=$EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_warn() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit=2 + needle '$needle', got exit $EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

# #71 soft WARN tier(micro_gap / fraction):2026-12-20 BL-760 hook3b 退場 → 改由 Dim 47 人工判讀,hook 不出聲(exit 0、無輸出)
expect_soft_flag() {
  local name="$1"
  if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected silent:soft flag 已退場,got exit=$EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== check_opacity_token_usage tests ==="

# 1. raw opacity-30 → warn
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
className="bg-surface opacity-30"
'
expect_warn "1. opacity-30 raw → warn" "M23 / Dim 47 violation"

# 2. raw opacity-50 → warn
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
className="opacity-50"
'
expect_warn "2. opacity-50 raw → warn" "M23 / Dim 47 violation"

# 3. opacity-disabled token utility → silent
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
className="opacity-disabled pointer-events-none"
'
expect_pass_silent "3. opacity-disabled token → silent"

# 4. opacity-0(visibility toggle)→ silent
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
className="opacity-0 group-hover:opacity-100"
'
expect_pass_silent "4. opacity-0 / opacity-100 visibility → silent"

# 5. story file → skip
run_hook "/repo/packages/design-system/src/components/Foo/foo.stories.tsx" '
className="opacity-30 opacity-50"
'
expect_pass_silent "5. .stories.tsx → skip"

# 6. token spec internal → skip
run_hook "/repo/packages/design-system/src/tokens/opacity/opacity.css" '
opacity: 0.30;
'
expect_pass_silent "6. tokens/opacity/* → skip"

# 7. multiple raw opacity values → warn(catch all)
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
const a = "opacity-25"
const b = "opacity-75"
'
expect_warn "7. multi opacity-N values → warn" "opacity-25"

# ── #71 micro_gap / fraction soft WARN tier(2026-07-11 接線)──────────────────
FP71="/repo/packages/design-system/src/components/Calendar/calendar.tsx"

# 8. gap-0.5(micro gap)→ 不出聲(soft flag 退場,Dim 47 人工判讀)
run_hook "$FP71" 'const a = <div className="gap-0.5" />'
expect_soft_flag "8. gap-0.5 micro gap → 不出聲(Dim 47 判)"

# 9. w-1/3(registry fraction)→ 不出聲
run_hook "$FP71" 'const a = <div className="w-1/3" />'
expect_soft_flag "9. w-1/3 registry fraction → 不出聲(Dim 47 判)"

# 10. w-1/2(合法,不在 registry 14 條)→ silent(不誤殺)
run_hook "$FP71" 'const a = <div className="w-1/2" />'
expect_pass_silent "10. w-1/2(合法留白)→ silent 不誤殺"

# 11. gap-2(合法)→ silent
run_hook "$FP71" 'const a = <div className="gap-2" />'
expect_pass_silent "11. gap-2(合法)→ silent"

# 12. 硬 violation + gap-0.5 → exit 2(硬違規照擋;訊息不再附 soft flag)
run_hook "$FP71" 'const a = <div className="text-muted-foreground gap-0.5" />'
expect_warn "12. 硬 violation + gap-0.5 → exit 2 block" "shadcn alias"

# 13. gap-0.5 + @token-registry-ok escape → silent
run_hook "$FP71" 'const a = <div className="gap-0.5" /> // @token-registry-ok: skeleton bone'
expect_pass_silent "13. gap-0.5 + escape → silent"

# 14.(2026-12-20 BL-760 hook3b 改寫)兩條 soft 都命中 → 仍不出聲;硬違規的擋下訊息也不附「soft flag」段
run_hook "$FP71" 'const a = <div className="gap-0.5 w-1/3" />'
expect_soft_flag "14. gap-0.5 + w-1/3 → 不出聲"
run_hook "$FP71" 'const a = <div className="text-muted-foreground gap-0.5 w-1/3" />'
if [ "$EXIT" = "2" ] && grep -qF "shadcn alias" <<< "$STDERR_TEXT" && ! grep -qF "soft flag" <<< "$STDERR_TEXT"; then
  echo "  PASS  14b. 硬違規照擋、不附 soft flag 段"; PASS=$((PASS+1))
else
  echo "  FAIL  14b. 硬違規照擋、不附 soft flag 段 (exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 14b"
fi

# Every explicit registry token must be behaviorally consumed. This is deliberately data-driven:
# adding a value to any authenticated block/warn list extends the regression without editing a
# second token inventory in this test.
while IFS=$'\t' read -r RULE_ID TOKEN; do
  run_hook "$FP71" "const a = <div className=\"$TOKEN\" />"
  expect_warn "registry block closure: $RULE_ID → $TOKEN" "$TOKEN"
done < <(jq -r '
  . as $registry
  | .enforcement.block[]
  | select(.tokenListPointer)
  | .id as $id
  | .tokenListPointer
  | split("/")[1:] as $path
  | $registry | getpath($path)[]
  | [$id, .] | @tsv
' "$REGISTRY")

while IFS=$'\t' read -r RULE_ID TOKEN; do
  run_hook "$FP71" "const a = <div className=\"$TOKEN\" />"
  expect_soft_flag "registry warn 清單照驗形狀、不出聲: $RULE_ID → $TOKEN"
done < <(jq -r '
  . as $registry
  | .enforcement.warn[]
  | select(.tokenListPointer)
  | .id as $id
  | .tokenListPointer
  | split("/")[1:] as $path
  | $registry | getpath($path)[]
  | [$id, .] | @tsv
' "$REGISTRY")

while IFS=$'\t' read -r RULE_ID LABEL FIXTURE; do
  run_hook "$FP71" "$FIXTURE"
  expect_warn "registry pattern closure: $RULE_ID" "[$LABEL]"
done <<'EOF_PATTERN_FIXTURES'
typography-leading-numeric	leading raw	const a = <div className="leading-7" />
typography-leading-numeric	leading raw	const a = <div className="leading-tight" />
primitive-color-family	primitive color as utility	const a = <div className="bg-magenta-6" />
primitive-color-family	primitive color as utility	const a = <div className="text-rose-500" />
typography-inline-style	typography inline style	const a = <div style={{ fontSize: 12 }} />
radius-arbitrary	radius arbitrary	const a = <div className="rounded-[7px]" />
radius-inline-style	radius inline style	const a = <div style={{ borderRadius: 7 }} />
opacity-numeric	opacity	const a = <div className="opacity-15" />
opacity-arbitrary	opacity arbitrary	const a = <div className="opacity-[0.42]" />
primitive-color-family	primitive color as utility	const a = <div className="bg-green-8" />
phantom-state-suffix	phantom state suffix(silent no-op)	const a = <div className="hover:bg-neutral-hovered" />
primitive-color-family	primitive color as utility	const a = <div className="bg-white" />
primitive-color-family	primitive color as utility	const a = <div className="bg-black/30" />
state-opacity-modifier	hover/active opacity modifier (use the -hover / -active token, opacity.spec.md Scope)	const a = <a className="text-primary hover:text-primary/80" />
state-opacity-modifier	hover/active opacity modifier (use the -hover / -active token, opacity.spec.md Scope)	const a = <div className="group-hover:border-divider/50" />
EOF_PATTERN_FIXTURES

# 0.1.0-beta.168 BL-654(下游 workspace ENG-32 回報 ⑤4 / ⑤5)兩面:對照組不誤擋
run_hook "$FP71" 'const a = <div className="bg-surface text-fg whitespace-nowrap"><span className="text-on-emphasis">ok</span></div>'
expect_pass_silent "white / black 只擋色值 utility:whitespace / text-on-emphasis → silent"
run_hook "$FP71" 'const a = <button className="bg-on-emphasis/60 hover:bg-on-emphasis/80 hover:bg-primary-hover" />'
expect_pass_silent "疊在圖片上的點 hover:bg-on-emphasis/80(Carousel)與 -hover token → silent"
# BL-713:產品 .css 的寫死圓角 / 字級換算成等價 utility 再判(lib/_css_utility_view.sh);var() / theme 入口不算
run_hook "/repo/apps/web/src/doc.css" '.doc-chip { border-radius: 6px; font-size: 13px; }'
expect_warn ".css 寫死 border-radius: 6px → block" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" '@import "tailwindcss";
@theme { --radius-card: 6px; }
.doc-chip { border-radius: var(--radius-md); font-size: var(--text-body); }'
expect_pass_silent ".css theme 入口 / var() → silent"
# BL-713：逐行豁免不得影響下一個宣告，也不能略過下一行未豁免的固定值。
run_hook "/repo/apps/web/src/doc.css" '.a { color:
  red; /* @token-registry-ok: existing color */
  border-radius: 6px; }'
expect_warn "豁免行含分號，下一行圓角仍擋" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" '.a
{ color: red; /* @token-registry-ok: existing color */
  border-radius: 6px; }'
expect_warn "豁免行含左大括號，下一行圓角仍擋" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" '.a { border-radius: /* @token-registry-ok: label only */
  6px; }'
expect_warn "宣告分行，值所在行沒有豁免" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" '.a { border-radius:
  6px; /* @token-registry-ok: allow only this radius */
  @apply shadow-md; /* @token-registry-ok: preserve existing shadow */ }'
expect_pass_silent "固定值和 @apply 所在行均豁免"
# BL-713：橢圓圓角兩軸沿用相同判準，斜線兩側的空白與換行不應影響結果。
run_hook "/repo/apps/web/src/doc.css" '.a { border-radius: 0/6px; }'
expect_warn "橢圓圓角直向寫死" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" '.a { border-radius: 6px/0; }'
expect_warn "橢圓圓角橫向寫死" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" $'.a { border-radius: calc(var(--r) / 2)\r\n  /6px; }'
expect_warn "CRLF 後的圓角仍要檢查" "[radius arbitrary] rounded-[6px]"
run_hook "/repo/apps/web/src/doc.css" '.a { border-radius: var(--r, 6px)/calc(var(--r) / 2); }
  .a::after { content: "border-radius: 0/6px;"; } /* border-radius: 6px/0; */'
expect_pass_silent "函式內的除號、字串與註解都不是固定圓角"
# 主題入口檔的一般規則也換算(2026-12-22;以前整份不換算 = 產品 globals.css 的圓角沒人判);@theme 裡的 token 定義不換;
# 同一行放在一般 .css 照紅;入口檔裡 @apply 寫死值是這支原本就判的範圍,照紅(既有範圍不縮)
run_hook "/repo/apps/web/src/globals.css" "@import 'tailwindcss';
@import '@qijenchen/design-system/styles/tokens';
.scroll-hover::-webkit-scrollbar-thumb { background: transparent; border-radius: 4px; }"
expect_warn ".css 主題入口檔裡一般規則 border-radius: 4px → block" "[radius arbitrary] rounded-[4px]"
run_hook "/repo/apps/web/src/globals.css" "@import 'tailwindcss';
@theme { --radius-card: 12px; }
.card { border-radius: var(--radius-md); }"
expect_pass_silent ".css 主題入口檔的 token 定義與 var() → silent"
run_hook "/repo/apps/web/src/doc.css" ".scroll-hover::-webkit-scrollbar-thumb { background: transparent; border-radius: 4px; }"
expect_warn "一般 .css 同一行 border-radius: 4px → block" "[radius arbitrary] rounded-[4px]"
run_hook "/repo/apps/web/src/globals.css" "@import 'tailwindcss';
.card { @apply shadow-md; }"
expect_warn ".css 主題入口檔裡 @apply shadow-md → 照舊 block(既有範圍)" "shadow-md"

# 2026-12-22:CSS 變數沒包 var()(Tailwind v4 靜默失效)、層級寫到提示之上(elevation.spec.md 層級表)
run_hook "$FP71" 'const a = <section className="pt-[--layout-space-loose]" />'
expect_warn "pt-[--token] 沒包 var() → block" "css variable without var()"
run_hook "$FP71" 'const a = <section className="[--row-gap:4px] pt-[var(--layout-space-loose)]" />'
expect_pass_silent "定義變數、包了 var() → silent"
run_hook "$FP71" 'const a = <div className="sticky z-[9999]" />'
expect_warn "z-[9999] 蓋過提示 → block" "z-index above the tooltip layer"
run_hook "$FP71" 'const a = <div className="isolate z-10 z-[60]" />'
expect_pass_silent "提示以下的層級 → silent"

run_hook "$FP71" 'const a = <div className="rounded-[inherit]" />'
expect_pass_silent "registry pattern exclusion: rounded-[inherit] remains allowed"

# 2026-11-15 圓角收成四檔(radius.spec.md「四檔」):2px 這一檔叫 rounded-sm(放行),Tailwind 預設的 rounded-xs 擋
run_hook "$FP71" 'const a = <div className="h-2 w-2 rounded-sm" />'
expect_pass_silent "radius scale: rounded-sm(2px)is on the scale"
run_hook "$FP71" 'const a = <div className="h-2 w-2 rounded-xs" />'
expect_warn "radius scale: rounded-xs is a Tailwind default outside the scale" "[radius out-of-range]"

run_raw '{'
if [ "$EXIT" = "70" ] && [ -z "$STDOUT_TEXT" ] \
  && echo "$STDERR_TEXT" | grep -qF "GOVERNANCE_INTEGRITY:" \
  && echo "$STDERR_TEXT" | grep -qF "invalid input envelope"; then
  echo "  PASS  15. malformed input → stderr-only integrity failure"
  PASS=$((PASS+1))
else
  echo "  FAIL  15. malformed input output contract"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 15. malformed input"
fi

# ── E16 + E14 (1)(2026-11-27):註解不是程式;豁免標記仍對原文判 ──
# 16. 行尾註解寫到 opacity-50 → silent(舊實作逐行掃整段:warn)
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
className="opacity-disabled" // 以前用 opacity-50,已換 token
'
expect_pass_silent "16. 行尾 // 註解裡的 opacity-50 不算 → silent"
# 17. {/* … */} 裡的 opacity-30 → silent
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
<div className="opacity-disabled">{/* 不要寫 opacity-30 */}</div>
'
expect_pass_silent "17. JSX 註解裡的 opacity-30 不算 → silent"
# 18. 程式裡真的寫 opacity-50 + 行尾一般註解 → 照 warn(遮罩不吃程式)
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
className="opacity-50" // 半透明
'
expect_warn "18. 程式裡的 opacity-50 + 行尾註解 → warn" "M23 / Dim 47 violation"

# ── E17 (a)(2026-11-27):原料色經 var() bracket 讀 = 越過語意層(color.spec.md「禁止事項」;registry rationale)──
# 19. DS 一般元件寫 bg-[var(--color-blue-6)] → block
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
<div className="bg-[var(--color-blue-6)]" />
'
expect_warn "19. bg-[var(--color-blue-6)] → block" "primitive color via var() bracket"
# 20. 帶 variant 前綴與其他屬性家族(hover:text- / border-l-)也擋
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
<div className="hover:text-[var(--color-red-7)] border-l-[var(--color-deep-orange-6)]" />
'
expect_warn "20. hover:text-[var(--color-red-7)] / border-l- → block" "primitive color via var() bracket"
# 21. token-registry「--color-」的 dsReaders(Tag / Avatar / Calendar)→ 豁免
run_hook "/repo/packages/design-system/src/components/Tag/tag.tsx" '
const neutral = "bg-[var(--color-neutral-9)] text-inverse-fg"
'
expect_pass_silent "21. Tag(dsReaders)讀類別色 → silent"
# 22. 語意 token 的 var() bracket 不是原料色 → silent
run_hook "/repo/packages/design-system/src/components/Foo/foo.tsx" '
<div className="bg-[var(--surface-hover)] text-[var(--fg-muted)]" />
'
expect_pass_silent "22. 語意 token var() bracket → silent"

# ── BL-318 O5/O9(2026-12-11):名單裡長得像識別字的名字(rounded / shadow)在 .tsx 只算 class 的位置 ──
# 23. 錨例 number-input.tsx:變數 const rounded = Math.round(precision) → silent
run_hook "/repo/packages/design-system/src/components/NumberInput/number-input.tsx" '
const rounded = Math.round(precision)
return clamp(rounded, min, max)
'
expect_pass_silent "23. 變數名 rounded → silent(O5 錨例)"
# 23b. 同一段加上真的 class → 擋(兩面對照)
run_hook "/repo/packages/design-system/src/components/NumberInput/number-input.tsx" '
const rounded = Math.round(precision)
const a = <div className="rounded p-2">{rounded}</div>
'
expect_warn "23b. 同檔 className 字串裡的 rounded → block" "[radius ambiguous default] rounded"
# 24. 樣板字串:${rounded} 是運算式 → silent;字面的 rounded → 擋
run_hook "$FP71" 'const a = <div className={`p-2 ${rounded ? "x" : "y"}`} />'
expect_pass_silent "24. 樣板字串 \${…} 裡的變數 rounded → silent"
run_hook "$FP71" 'const a = <div className={`p-2 rounded ${tone}`} />'
expect_warn "24b. 樣板字串字面的 rounded → block" "[radius ambiguous default] rounded"
# 25. clsx 物件 key 是 class → 擋;shadow 當變數 → silent,當 class 字串 → 擋
run_hook "$FP71" 'const a = <div className={cn({ rounded: isRound })} />'
expect_warn "25. clsx 物件 key rounded → block" "[radius ambiguous default] rounded"
run_hook "$FP71" 'const shadow = useElevation(level)
const a = <div style={{ boxShadow: shadow }} />'
expect_pass_silent "25b. 變數名 shadow → silent"
run_hook "$FP71" "const a = <div className={cn('shadow', active && 'p-2')} />"
expect_warn "25c. cn 字串裡的 shadow → block" "shadow"
# 26. .css 照舊全文比對
run_hook "/repo/packages/design-system/src/components/Foo/foo.css" '.foo { @apply rounded; }'
expect_warn "26. .css 的 rounded → block(不受 .tsx 位置判定影響)" "[radius ambiguous default] rounded"

# ── BL-318 O11(2026-12-11):Storybook manager 端(import manager-api)不載 DS 的 CSS / token ──
O11_BODY='import React from "react"
import { useChannel } from "storybook/manager-api"
export const Panel = () => <div className="rounded text-xs">面板</div>'
run_hook "/repo/packages/storybook-config/addons/ds-devmode/Panel.tsx" "$O11_BODY"
expect_pass_silent "27. manager 面板(import storybook/manager-api)→ silent(O11 錨例)"
run_hook "/repo/packages/storybook-config/addons/ds-devmode/Panel.tsx" 'import React from "react"
export const Panel = () => <div className="rounded text-xs">面板</div>'
expect_warn "27b. 同一段拿掉 manager-api import → block" "M23 / Dim 47 violation"
# 27c. Edit 片段沒帶 import:讀磁碟上的原檔(真的 ThemeTool.tsx 有 import)→ silent;真的 number-input.tsx 沒有 → block
run_raw "$(jq -n --arg fp "$PROJECT_ROOT/packages/storybook-config/addons/ds-devmode/ThemeTool.tsx" \
  '{hook_event_name:"PreToolUse", tool_name:"Edit", tool_input:{file_path:$fp, old_string:"x", new_string:"<div className=\"rounded\" />"}}')"
expect_pass_silent "27c. Edit manager 工具列片段(磁碟原檔有 import)→ silent"
run_raw "$(jq -n --arg fp "$PROJECT_ROOT/packages/design-system/src/components/NumberInput/number-input.tsx" \
  '{hook_event_name:"PreToolUse", tool_name:"Edit", tool_input:{file_path:$fp, old_string:"x", new_string:"<div className=\"rounded\" />"}}')"
expect_warn "27d. Edit 一般元件片段(磁碟原檔沒有 import)→ block" "[radius ambiguous default] rounded"

# ── 2026-12-22:DS 元件的 class 寫死字級 / 色值(修前只有產品端會擋)──
FP28="/repo/packages/design-system/src/components/Foo/foo.tsx"
run_hook "$FP28" '<h3 className="text-[#333333]">標題</h3>'
expect_warn "28. DS 元件 text-[#333333] → block" "[color literal in a class] text-[#333333"
run_hook "$FP28" '<div className="hover:bg-[rgba(0,0,0,0.4)] border-t-[#eee]" />'
expect_warn "28b. DS 元件 rgba / 單邊框色 → block" "[color literal in a class]"
run_hook "$FP28" '<span className="text-[13px] tabular-nums">42%</span>'
expect_warn "28c. DS 元件 text-[13px] → block" "[typography size arbitrary] text-[13px]"
run_hook "/repo/packages/design-system/src/components/Foo/foo.css" '.foo { font-size: 13px; }'
expect_warn "28d. DS 元件 .css 的 font-size: 13px → block" "[typography size arbitrary] text-[13px]"
run_hook "$FP28" '<path className="text-[var(--foreground)] text-[length:var(--font-caption)] w-[13px] text-caption" fill="#fff" />'
expect_pass_silent "28e. token 變數、非字級的尺寸、SVG 屬性 → silent"
run_hook "$FP28" "const a = 'text-[10px] leading-none' // @token-registry-ok: badge.spec.md「字體例外」"
expect_pass_silent "28f. 行尾寫了理由的例外 → silent"
run_hook "/repo/apps/web/src/order-page.tsx" '<span className="text-[13px] text-[#333333]">42%</span>'
expect_pass_silent "28g. 產品檔由 check_consumer_app_invariants Pattern 8 判,這裡不重複報"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:$FAILED_TESTS"
  exit 1
fi
