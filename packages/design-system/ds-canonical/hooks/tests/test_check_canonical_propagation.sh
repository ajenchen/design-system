#!/bin/bash
# Tests for check_canonical_propagation.sh — merged 3 sub-rules

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_canonical_propagation.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED_TESTS=""

run_hook() {
  local file_path="$1" content="$2" tool="${3:-Write}"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  jq -n --arg tool "$tool" --arg fp "$file_path" --arg c "$content" \
    '{hook_event_name:"PreToolUse", tool_name:$tool, tool_input:{file_path:$fp, content:$c}}' \
    | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}

run_raw() {
  local payload="$1"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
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

expect_exit() {
  local name="$1" expect="$2" needle="${3:-}"
  local ok=1
  if [ "$expect" = "0" ] && [ -n "$needle" ]; then
    [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && is_exact_context "$needle" && ok=0
  elif [ "$expect" = "0" ]; then
    [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ] && [ -z "$STDERR_TEXT" ] && ok=0
  elif [ "$expect" = "2" ]; then
    [ "$EXIT" = "2" ] && [ -z "$STDOUT_TEXT" ] \
      && { [ -z "$needle" ] || echo "$STDERR_TEXT" | grep -qF "$needle"; } && ok=0
  elif [ "$expect" = "70" ]; then
    [ "$EXIT" = "70" ] && [ -z "$STDOUT_TEXT" ] \
      && { [ -z "$needle" ] || echo "$STDERR_TEXT" | grep -qF "$needle"; } && ok=0
  fi
  if [ "$ok" = "0" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit $expect${needle:+ + needle '$needle'}, got exit $EXIT)"
    echo "  --- stdout ---"; echo "$STDOUT_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

echo "=== E.1 principles canonical ==="

# 1. New principles file with 0 universal core → BLOCK
run_hook "/r/packages/design-system/src/components/Foo/foo.principles.stories.tsx" "
const meta = { title: 'Design System/Components/Foo/設計原則' }
export default meta
export const SomeStory = () => <div />
" Write
expect_exit "E.1.1 0 universal core → BLOCK" 2 "principles canonical"

# 2. New principles with WhenToUse + WhenNotToUse → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.principles.stories.tsx" "
const meta = { title: 'Design System/Components/Foo/設計原則' }
export default meta
export const WhenToUse = () => <div />
export const WhenNotToUse = () => <div />
" Write
expect_exit "E.1.2 WhenToUse+WhenNotToUse → silent" 0 ""

# 3. UsageGuidance integrated single export → silent (counts as ≥2)
run_hook "/r/packages/design-system/src/components/Foo/foo.principles.stories.tsx" "
const meta = { title: 'Design System/Components/Foo/設計原則' }
export default meta
export const UsageGuidance = () => <div />
" Write
expect_exit "E.1.3 UsageGuidance integrated → silent" 0 ""

# 4. Deprecated naming Forbidden* on new file → BLOCK
run_hook "/r/packages/design-system/src/components/Foo/foo.principles.stories.tsx" "
const meta = { title: 'Design System/Components/Foo/設計原則' }
export default meta
export const ForbiddenPatterns = () => <div />
export const WhenToUse = () => <div />
" Write
expect_exit "E.1.4 deprecated Forbidden* on new → BLOCK" 2 "principles canonical"

# 5. Allowlist comment → silent
run_hook "/r/packages/design-system/src/components/Foo/foo.principles.stories.tsx" "
// @principles-rationale: legacy migration
const meta = { title: 'Design System/Components/Foo/設計原則' }
export default meta
" Write
expect_exit "E.1.5 allowlist → silent" 0 ""
run_hook "/r/packages/design-system/src/components/Foo/foo.principles.stories.tsx" "
const NOTE = '檔頭寫 @principles-rationale: 理由 就放行'
const meta = { title: 'Design System/Components/Foo/設計原則' }
export default meta
export const ForbiddenPatterns = () => <div />
export const WhenToUse = () => <div />
" Write
expect_exit "E.1.5b 標記寫在字串裡(BL-289)→ 照擋" 2 "principles canonical"

echo ""
echo "=== E.2 L3 primitive import ==="

# 2026-12-18:E.2 只擋 item-anatomy 標 @internal 的接線零件(名單 = 生成的 root barrel 排除列,
# packages/design-system/src/index.ts「//   - patterns/element-anatomy:<名>」);公開的 ItemInlineAction / ItemInlineActionButton 放行。
# 6. App code import 接線零件 → BLOCK(改寫前這格用 ItemInlineAction,它 0.1.0-beta.168 起公開)
run_hook "/r/src/app/page.tsx" "
import { RowSizeProvider } from '@/design-system/patterns/element-anatomy/item-anatomy'
" Write
expect_exit "E.2.1 app code internal L3 import → BLOCK" 2 "RowSizeProvider\` 是接線零件"

# 7. DS internal can import L3 → silent
run_hook "/r/packages/design-system/src/components/MyHost/my-host.tsx" "
import { RowSizeProvider, ItemInlineAction } from '@/design-system/patterns/element-anatomy/item-anatomy'
" Write
expect_exit "E.2.2 DS internal L3 → silent" 0 ""

# 8. App code with allowlist comment → silent
run_hook "/r/src/app/special.tsx" '// @l3-import-allow: spec.md L42 documented exception
import { RowSizeProvider } from "@/design-system/patterns/element-anatomy/item-anatomy"
' Write
expect_exit "E.2.3 app code allowlist → silent" 0 ""

# 8b. 公開的框內小鈕零件 → silent(改寫前會擋:這就是 workspace 回報「產品端拿不到同一顆 ×」的那條)
run_hook "/r/src/app/find-bar.tsx" "
import { ItemInlineAction, ItemInlineActionButton, type InlineActionConfig } from '@/design-system/patterns/element-anatomy/item-anatomy'
" Write
expect_exit "E.2.5 public ItemInlineAction(Button) → silent" 0 ""

# 8c. 子路徑 + 多行 + type / as 別名裡藏一個接線零件 → BLOCK,而且指名它
run_hook "/r/src/app/zoom.tsx" "
import {
  ItemInlineActionButton,
  type InlineActionConfig,
  RowSizeProvider as SizeScope,
} from '@qijenchen/design-system/patterns/element-anatomy'
" Write
expect_exit "E.2.6 subpath multi-line internal → BLOCK" 2 "RowSizeProvider\` 是接線零件"

# 8d. 整包匯入看不出用到哪幾個 → BLOCK
run_hook "/r/src/app/all.tsx" "
import * as Anatomy from '@/design-system/patterns/element-anatomy/item-anatomy'
" Write
expect_exit "E.2.7 namespace import → BLOCK" 2 "整包匯入"

# 8e. 名單讀不到 = 量具失效(exit 70),不讀成「沒有違規」
E2_EMPTY=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${E2_EMPTY:-}" ] && [ -d "$E2_EMPTY" ] || { echo "❌ mktemp -d failed;E.2 fixture unavailable" >&2; exit 1; }
GOVERNANCE_PROJECT_DIR="$E2_EMPTY" run_hook "/r/src/app/page.tsx" "
import { ItemInlineAction } from '@/design-system/patterns/element-anatomy/item-anatomy'
" Write
rmdir "$E2_EMPTY" 2>/dev/null || true
expect_exit "E.2.8 internal-symbol list missing → integrity 70" 70 "internal-symbol list unavailable"

# 9. App code without L3 import → silent
run_hook "/r/src/app/page.tsx" "
import { Button } from '@/design-system/components/Button/button'
" Write
expect_exit "E.2.4 no L3 import → silent" 0 ""

echo ""
echo "=== E.3 spec-impl default alignment ==="
# 2026-12-06 收窄(D6-B02):只判「這次改到的句子用反引號寫出 `prop` 與預設值,而同資料夾 tsx 對同名 prop 的預設是另一個值」→ 擋;
# 判定住 lib/spec-default-alignment.mjs。收窄前只要出現「預設」就提醒(exit 0 + context),104 份 spec 有 101 份命中。
# 每組兩面:違規情境(收窄前提醒、收窄後擋)/ 只提到「預設」但與程式一致或無從比較(收窄前提醒、收窄後不出聲)。
E3_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${E3_DIR:-}" ] && [ -d "$E3_DIR" ] || { echo "❌ mktemp -d failed;E.3 fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$E3_DIR"' EXIT
mkdir -p "$E3_DIR/components/Foo"
cat > "$E3_DIR/components/Foo/foo.tsx" <<'E3_TSX'
import { cva } from 'class-variance-authority'
export const fooVariants = cva('foo', {
  variants: { size: { sm: 'a', md: 'b', lg: 'c' }, tone: { neutral: 'x', brand: 'y' } },
  defaultVariants: { size: 'sm', tone: 'neutral' },
})
export function Foo({ dense = false, label }: { dense?: boolean; label?: string }) {
  return label ?? 'Untitled'
}
E3_TSX
# 範例 story 不算元件預設(同名參數寫在 story 裡不得被拿來比)
printf "export const Dense = () => Foo({ dense = true })\n" > "$E3_DIR/components/Foo/foo.stories.tsx"
E3_SPEC="$E3_DIR/components/Foo/foo.spec.md"

run_edit() {
  local file_path="$1" old="$2" new="$3"
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  jq -n --arg fp "$file_path" --arg o "$old" --arg n "$new" \
    '{hook_event_name:"PreToolUse", tool_name:"Edit", tool_input:{file_path:$fp, old_string:$o, new_string:$n}}' \
    | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
}

# 10. 錨例那種幾何預設(不是 prop 字面量)→ 收窄後放行(收窄前會提醒;commit 寫明的「放行的真違規」那一類)
run_hook "$E3_SPEC" '
## Width
預設 = trigger-width(同 popover anchor 寬)
' Write
expect_exit "E.3.1 幾何預設「預設 = trigger-width」(無 prop 字面量)→ silent(收窄後放行)" 0 ""

# 11. spec.md without default keyword → silent
run_hook "$E3_SPEC" '
## Behavior
按下 Esc 關閉。
' Write
expect_exit "E.3.2 no default keyword → silent" 0 ""

# 12. 檔頭豁免(舊寫法 // 與 <!-- --> 都認;正文裡的標記不算)
run_hook "$E3_SPEC" '// @spec-impl-allow: spec values are intentionally aspirational
## Size
`size` 預設 `md`
' Write
expect_exit "E.3.3 檔頭 // @spec-impl-allow → silent" 0 ""
run_hook "$E3_SPEC" '<!-- @spec-impl-allow: 草稿,實作下一包才改 -->
## Size
`size` 預設 `md`
' Write
expect_exit "E.3.3b 檔頭 <!-- @spec-impl-allow --> → silent" 0 ""
run_hook "$E3_SPEC" '## Size
`size` 預設 `md`
<!-- @spec-impl-allow: 寫在正文不算 -->
' Write
expect_exit "E.3.3c 標記寫在正文(不是檔頭)→ 照擋" 2 "spec 預設 ≠ 實作預設"
run_hook "$E3_SPEC" '檔頭可以寫 `<!-- @spec-impl-allow: 理由 -->` 整檔放行。
## Size
`size` 預設 `md`
' Write
expect_exit "E.3.3d 檔頭的說明文字提到標記(BL-289)→ 照擋" 2 "spec 預設 ≠ 實作預設"

# 13. 違規對照格(knowledge-prune「Hook 判定收窄」(2)):spec 寫 `size` 預設 `md`、tsx 的 defaultVariants 是 'sm' → 擋
run_hook "$E3_SPEC" '
## Size
`size` 預設 `md`(列表密集時改 sm)
' Write
expect_exit "E.3.4 spec \`size\` 預設 \`md\` ≠ tsx defaultVariants sm → BLOCK" 2 "\`size\`:spec 寫預設 \`md\`,tsx 的預設是 \`sm\`"
run_hook "$E3_SPEC" '
## Dense
預設 `dense = true`
' Write
expect_exit "E.3.4b 「預設 \`dense = true\`」≠ 解構預設 false → BLOCK" 2 "\`dense\`:spec 寫預設 \`true\`,tsx 的預設是 \`false\`"

# 14. 只提到「預設」、與程式一致 → 不出聲(收窄前會提醒)
run_hook "$E3_SPEC" '
## Size
`size` 預設 `sm`;`tone`(預設 `neutral`);`label` 預設 `Untitled`;預設 `dense = false`
' Write
expect_exit "E.3.5 預設值與 tsx 一致(cva / 解構 / ?? 後備)→ silent" 0 ""

# 15. 無從比較或講的不是本元件 → 不出聲
run_hook "$E3_SPEC" '
## Size
Ant 的 `size` 預設 `md`;`size` 原本預設 `md`,改成 sm;`size` 預設 `middle`;`variant` 預設 `primary`
' Write
expect_exit "E.3.6 別家 / 歷史 / 不是本 prop 的選項 / tsx 沒有的 prop → silent" 0 ""

# 16. 只看這次改到的行:Edit 的 old_string 已有那一句(這次沒改它)→ 不判;這次新寫的那一句 → 擋
run_edit "$E3_SPEC" '`size` 預設 `md`
舊段落' '`size` 預設 `md`
新段落'
expect_exit "E.3.7 Edit 沒改到「預設」那一句 → silent" 0 ""
run_edit "$E3_SPEC" '舊段落' '`size` 預設 `lg`'
expect_exit "E.3.7b Edit 新寫的「預設」句與 tsx 不一致 → BLOCK" 2 "spec 寫預設 \`lg\`"
# Write 整檔:磁碟原檔已有的行不算改到(檔案裡早就在的舊句交給稽核,不擋這次寫入)
printf '## Size\n`size` 預設 `md`\n' > "$E3_SPEC"
run_hook "$E3_SPEC" '## Size
`size` 預設 `md`
## Behavior
按下 Esc 關閉。
' Write
expect_exit "E.3.8 Write 整檔、「預設」那行原檔就有 → silent" 0 ""
rm -f "$E3_SPEC"

# 16b. 「固定 Npx」在同資料夾的程式裡找不到這個數字 → 擋;找得到(Npx 或 Tailwind 的 N/4)、講別家、講歷史 → 不出聲(2026-12-22,BL-842)
printf '.dense { height: 28px }\n' > "$(dirname "$E3_SPEC")/dense.css"
run_hook "$E3_SPEC" '
## Size
- 圖示與文字之間固定 52px。
' Write
expect_exit "E.3.9 規格寫固定 52px、程式沒有 → BLOCK" 2 "規格寫「固定 52px」"
printf '/* 2026-06-13 改過,原本 52px */\n.dense { height: 28px }\n' > "$(dirname "$E3_SPEC")/dense.css"
run_hook "$E3_SPEC" '
## Size
- 圖示與文字之間固定 52px。
' Write
expect_exit "E.3.9a 只有註解裡的日期與舊值對得上 → 照擋" 2 "規格寫「固定 52px」"
run_hook "$E3_SPEC" '
## Size
- 密集列高固定 28px。
- VS Code 固定 52px;原本固定 52px;固定 52px → 28px。
' Write
expect_exit "E.3.9b 樣式檔有這個數字 / 別家 / 歷史 → silent" 0 ""
rm -f "$(dirname "$E3_SPEC")/dense.css"

# 17. 量具失效不得讀成「一致」:tsx 解析不了 → integrity 70
mkdir -p "$E3_DIR/components/Broken"
printf 'export const x = (\n' > "$E3_DIR/components/Broken/broken.tsx"
run_hook "$E3_DIR/components/Broken/broken.spec.md" '`size` 預設 `md`' Write
expect_exit "E.3.9 tsx 解析失敗 → integrity 70" 70 "GOVERNANCE_INTEGRITY:"

# 18. 專案裡沒有 typescript → integrity 70。被管專案指到夾具(沒有 node_modules);夾具在暫存資料夾,上層剛好有別人的
# node_modules 也不得拿那一份來判(0.1.0-beta.167:改前在這種機器上讀到上層的 typescript,這一格會變成照常擋 2)
GOVERNANCE_PROJECT_DIR="$E3_DIR" run_hook "$E3_SPEC" '`size` 預設 `md`' Write
expect_exit "E.3.10 專案裡沒有 typescript → integrity 70(不拿上層的 typescript)" 70 "GOVERNANCE_INTEGRITY:"

# 19. 另一面(0.1.0-beta.167 S10):monorepo 把 TypeScript 提升到 repository 根(有 .git 的那一層),在子資料夾開 session → 照樣找得到、
# 照常擋 2(找的範圍到 repository 根為止,所以 E.3.10 不受影響;只認 <專案>/node_modules 的那一版在這一格回 70)
E3_MONO="$E3_DIR/mono"
git init -q "$E3_MONO" && mkdir -p "$E3_MONO/node_modules" "$E3_MONO/apps/web" \
  && ln -s "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)/node_modules/typescript" "$E3_MONO/node_modules/typescript"
GOVERNANCE_PROJECT_DIR="$E3_MONO/apps/web" run_hook "$E3_SPEC" '`size` 預設 `md`' Write
expect_exit "E.3.11 TypeScript 提升到 repository 根(monorepo 子資料夾)→ 找得到,照常擋" 2 "\`size\`:spec 寫預設 \`md\`,tsx 的預設是 \`sm\`"

# ── BL-760 hook3b(2026-12-20):E.1 既有檔也擋、只擋這次才出現的違規 —— 兩面對照(本段獨立)──
echo ""
echo "=== H3B E.1 既有檔 ==="
H3B_E1="$E3_DIR/components/Foo/h3b.principles.stories.tsx"
printf '%s\n' "const meta = { title: 'Design System/Components/Foo/設計原則' }" 'export default meta' 'export const WhenToUse = () => <div />' 'export const WhenNotToUse = () => <div />' > "$H3B_E1"
run_raw "$(jq -cn --arg fp "$H3B_E1" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"export const WhenNotToUse = () => <div />",new_string:"export const DontsList = () => <div />"}}')"
expect_exit "H3B-E1. 既有檔這次把 WhenNotToUse 改成 Donts* → 擋(以前既有檔只提醒)" 2 "Deprecated naming 'Donts*'"
run_raw "$(jq -cn --arg fp "$H3B_E1" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"export const WhenNotToUse = () => <div />",new_string:"export const Example = () => <div />"}}')"
expect_exit "H3B-E2. 既有檔這次讓核心掉到 1/2 → 擋" 2 "have 1/2"
printf '%s\n' "const meta = { title: 'Design System/Components/Foo/設計原則' }" 'export default meta' 'export const WhenToUse = () => <div />' 'export const ForbiddenPatterns = () => <div />' > "$H3B_E1"
run_raw "$(jq -cn --arg fp "$H3B_E1" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"export const ForbiddenPatterns",new_string:"export const WhenNotToUse"}}')"
expect_exit "H3B-E3. 改名修正 Forbidden* → WhenNotToUse 不被舊名擋(以前磁碟檔 + 新內容接起來算,修正本身會中)" 0 ""
run_raw "$(jq -cn --arg fp "$H3B_E1" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"export const WhenToUse = () => <div />",new_string:"export const WhenToUse = () => <section />"}}')"
expect_exit "H3B-E4. 寫入前就有的 Forbidden*,這次只改別處 → 寫入當下不擋" 0 ""
STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
jq -cn --arg fp "$H3B_E1" --rawfile c "$H3B_E1" '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:$fp,content:$c,new_string:$c}}' \
  | GOVERNANCE_STATIC_REPLAY=1 bash "$HOOK" >"$STDOUT" 2>"$STDERR"
EXIT=$?
set -e
STDOUT_TEXT=$(cat "$STDOUT"); STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDOUT" "$STDERR"
expect_exit "H3B-E5. CI 靜態重播整份判:既有的 Forbidden* 照擋" 2 "Deprecated naming 'Forbidden*'"

echo ""
echo "=== Output contract ==="

# Quotes/newlines in diagnostic data must survive the output contract.
# 2026-12-06 起 E.3 不再只提醒;2026-12-20 BL-760 hook3b 起 E.1 的既有檔也擋 —— 本 hook 已沒有只出聲的規則,
# 改驗擋下訊息(stderr-only exit 2)帶得出含引號 / 換行的檔名與內容。
O1_FILE="$E3_DIR/components/Foo/\"quoted\".principles.stories.tsx"
printf 'export const WhenToUse = () => null\n' > "$O1_FILE"
run_hook "$O1_FILE" '
const meta = { title: "Design System/Components/Foo/\"設計原則\"" }
export default meta
export const ForbiddenPatterns = () => <div />
' Edit
expect_exit "O.1 adversarial quotes/newlines → stderr-only block(既有檔這次才出現淘汰命名)" 2 "Deprecated naming 'Forbidden*'"

run_raw '{'
expect_exit "O.2 malformed input → stderr-only integrity failure" 70 "GOVERNANCE_INTEGRITY:"

echo "=== 寫完的樣子(2026-12-23:只有一份算法,入口算好的優先)==="
A1_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${A1_DIR:-}" ] && [ -d "$A1_DIR" ] || { echo "❌ mktemp -d failed;after-image fixture unavailable" >&2; exit 1; }
A1_FILE="$A1_DIR/packages/design-system/src/components/Foo/foo.principles.stories.tsx"; mkdir -p "${A1_FILE%/*}"
A1_TEXT='// 下面兩則:WhenToUse、WhenNotToUse
export const WhenToUse = () => <div />
export const WhenNotToUse = () => <div />
export const VsBarRule = () => <div />'
printf '%s\n' "$A1_TEXT" > "$A1_FILE"
a1_edit() { jq -cn --arg fp "$A1_FILE" --arg n "$1" --argjson all "$2" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,old_string:"WhenNotToUse",new_string:$n,replace_all:$all}}'; }
run_raw "$(a1_edit ForbiddenPatterns true)"
expect_exit "A.1 replace_all:第一處在註解、第二處才是 export → 擋(只換第一處會漏)" 2 "Deprecated naming 'Forbidden*'"
run_raw "$(a1_edit ForbiddenPatterns false)"
expect_exit "A.2 沒有 replace_all:只換到註解那一處 → silent" 0 ""
run_raw "$(a1_edit WhenNotToUse true)"
expect_exit "A.3 replace_all 但沒有違規 → silent" 0 ""
# 正式入口交來的形狀(proposed-text-v1):只有 file_path 與寫完的整份檔,沒有 content / old_string
proposed() { # <檔> <寫完的整份檔> [path 欄]
  jq -cn --arg fp "$1" --arg c "$2" --arg p "${3:-$1}" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,path:$fp,governance_write_state:{schemaVersion:1,path:$p,kind:"text",content:$c}}}'
}
export GOVERNANCE_WRITE_STATE_TRUST=runner-v1
run_raw "$(proposed "$A1_FILE" "${A1_TEXT//WhenNotToUse/ForbiddenPatterns}")"
expect_exit "A.4 入口交來的整份檔有違規 → 擋" 2 "Deprecated naming 'Forbidden*'"
run_raw "$(proposed "$A1_FILE" "$A1_TEXT")"
expect_exit "A.5 入口交來的整份檔乾淨 → silent" 0 ""
run_raw "$(proposed "$A1_FILE" "$A1_TEXT" "packages/other/file.tsx")"
expect_exit "A.6 入口交來的是別的檔 → 量具失效,不放行" 70 "GOVERNANCE_INTEGRITY:"
run_raw "$(jq -cn --arg fp "$A1_FILE" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,content:"x"}}')"
expect_exit "A.7 登記成入口交整份檔、卻沒交來 → 量具失效,不放行" 70 "GOVERNANCE_INTEGRITY:"
run_raw "$(jq -cn --arg fp "$A1_FILE" '{hook_event_name:"PreToolUse",tool_name:"Edit",tool_input:{file_path:$fp,governance_write_state:{schemaVersion:1,path:$fp,kind:"deleted"}}}')"
expect_exit "A.8 這次是刪檔 → silent" 0 ""
unset GOVERNANCE_WRITE_STATE_TRUST
rm -rf -- "$A1_DIR"

echo ""
echo "═══ Results: $PASS PASS, $FAIL FAIL ═══"
[ "$FAIL" -gt 0 ] && { printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; }
exit 0
