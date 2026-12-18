#!/bin/bash
# Naming + abstraction unified hook(2026-05-08 cluster D consolidation)
#
# Merges 3 PreToolUse hooks(原各檔已 retire,合併入此):
#   D.1 premature abstraction(原 check_premature_abstraction,P0 BLOCK)
#   D.2 internal namespace consistency(原 check_internal_namespace_consistency,P0 BLOCK)
#   D.3 primitive color var in tsx(原 check_primitive_color_var_in_tsx,P1 WARN stderr)
#
# Why merge:皆 命名 / 抽象 / token 消費紀律 invariant,共用 INPUT parsing 模式。
# 散裝是 M17 違反(同一份 SSOT 散在多支 hook)。
#
# Per-rule scope 差異(必保留各自 narrow):
#   D.1: Write only + components/X/X.tsx 或 spec.md 主檔 + 新檔
#   D.2: Edit/Write/MultiEdit + *.stories.tsx
#   D.3: Edit/Write/MultiEdit + *.tsx minus Tag/Avatar/Chart/tokens
#
# Per-rule allowlist:
#   D.1: 檔頭 10 行內 `// @separate-component-rationale: <world-class refs + 3-test 通過理由>`
#   D.2: (無 allowlist,但若 file 沒 title namespace 自動 skip)
#   D.3: 行尾 `// @primitive-color-allow: <reason>` OR 檔頭 `// primitive-color-allow-blanket`
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M18 「**新元件 / 新 sub-component 抽象前必過 prop variant test**」 sha:aa7a00c0bbfa
# @implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M18 「Hook:folded 入 `check_naming_and_abstraction.sh` D.1(P0 BLOCK」 sha:12681422008d
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔是被點名的那支,另宣告新住處同一列,判定不用改
# @implements-reviewed 2026-12-07: M18 的 M21 子規則後綴清單補上「Rich / Variant)」,對齊 check_naming_and_abstraction.sh D.1 早就有的 Variant(規格核對必修 4:程式與規則不一致);這次是規則追上 hook,D.1 的 SFX 清單(10 個)現在與規則逐字同一組,判定不用改
# @implements packages/design-system/ds-canonical/rules/ui-development.md#Tailwind 5 條核心 「**禁 primitive 色名作 utility**(`bg-neutral-3` / `text-blue-6`)— 依用途選語意色;也不要換成 `bg-[var(--color-blue-6)]` 讀原料」 sha:7e3afe9d5fa3
# @implements packages/design-system/ds-canonical/rules/ui-development.md#Public component vs Internal primitive 「storybook title `Design System/Internal/<Name>/...` OR `Design System/Internal Patterns/<Name>`」 sha:db4d493550dd
# @implements-reviewed 2026-12-18: 段內 public 組合 primitive 例子加了「`<ItemInlineAction>` `<ItemInlineActionButton>`(宿主 slot 內 consumer 放的框內小鈕」、符號級 @internal 例子由「`RowSizeProvider` / `ItemInlineAction(Button)` 等私有」改成只剩 RowSizeProvider(item-anatomy.tsx 拿掉 @internal),本支判的 internal 的 story title 沒變,判定不用改
# @implements-reviewed 2026-12-15: 段內 Root barrel 那一條只加了重產時機一句(「先重產元件 index 再重產 root barrel」,由 auto_regen_ds_barrel.sh 宣告實作,BL-311),本支判的 internal 的 story title 沒變,判定不用改
# @implements-reviewed 2026-12-12: 段內「asChild pattern 的責任」是死段名指標改指現行段名 / 搬家後的檔(BL-378 段落層死連結清理),規則沒改,判定不用改

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat)
TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""')
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // ""')

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

NEW_CONTENT=$(echo "$INPUT" | jq -r '
  (.tool_input.content // "") + "\n" +
  (.tool_input.new_string // "") + "\n" +
  ([.tool_input.edits[]? | .new_string] | join("\n"))
' 2>/dev/null || echo "")

grep -q '[^[:space:]]' <<<"$NEW_CONTENT" || exit 0

# 重播預篩宣告(scripts/lib/replay-path-scope.mjs;DS 端 CI 重播 scripts/gates/static/hook-ci-replay-invariant.mjs 只對宣告的副檔名啟動子行程):
# 下一行 = D.1(components 主檔 .tsx / .spec.md)/ D.2(*.stories.tsx)/ D.3(*.tsx)三段範圍的聯集,不改行為
# @replay-path-suffixes: .tsx .spec.md
case "$FILE_PATH" in *.tsx|*.spec.md) ;; *) exit 0 ;; esac

WORST=0
CONTEXT_MESSAGE=""
record_worst() { local lvl=$1; [ "$lvl" -gt "$WORST" ] && WORST=$lvl; }

# ── D.1 premature abstraction(Write only,新元件 BLOCK)──────────────────────
if [ "$TOOL" = "Write" ]; then
  case "$FILE_PATH" in
    */packages/design-system/src/components/*/[^.]*.tsx|*/packages/design-system/src/components/*/*.spec.md)
      if [ ! -f "$FILE_PATH" ]; then
        COMPONENT_DIR=$(echo "$FILE_PATH" | sed -E 's|.*/components/([^/]+)/.*|\1|')
        SUFFIX=""
        BASE_NAME=""
        for SFX in Time Range Color Light Dark Filled Outline Compact Rich Variant; do
          if [[ "$COMPONENT_DIR" =~ ${SFX}$ ]] && [ "$COMPONENT_DIR" != "$SFX" ]; then
            BASE=$(echo "$COMPONENT_DIR" | sed -E "s/${SFX}$//")
            [ -z "$BASE" ] && continue
            COMPONENTS_ROOT=$(echo "$FILE_PATH" | sed -E 's|(.*/components)/.*|\1|')
            if [ -d "$COMPONENTS_ROOT/$BASE" ]; then
              SUFFIX="$SFX"; BASE_NAME="$BASE"; break
            fi
          fi
        done
        if [ -n "$SUFFIX" ]; then
          # Allowlist:檔頭 10 行內 rationale comment
          FIRST_TEN=$(sed -n '1,10p' <<<"$NEW_CONTENT")
          if ! grep -qE '//\s*@separate-component-rationale:|^\s*#?\s*@separate-component-rationale:' <<<"$FIRST_TEN"; then
            cat >&2 <<EOF

┄┄┄ D.1 check_naming_and_abstraction — premature abstraction BLOCKER ┄┄┄

[P0] 新元件 \`${COMPONENT_DIR}\`(後綴 \`${SUFFIX}\`)
基底元件 \`${BASE_NAME}\` 已存在 → 強烈 signal 應為 prop variant on \`${BASE_NAME}\`。

歷史(M21):
  - DateTimePicker → \`<DatePicker showTime>\`
  - DataTableFilterPanel → sub-file pattern

3-test 通過才能分:
  1. \`${BASE_NAME}\` 加 prop 達不到同 DOM/behavior?
  2. ≥3 家 world-class DS 用分離元件而非 prop?(必 cite source)
  3. value 結構或 contract 真的不同(如 Range = [start, end])?

通過 → spec.md 加 rationale + 檔頭 10 行內加:
  // @separate-component-rationale: <world-class refs + 3-test 通過理由>

EOF
            record_worst 2
          fi
        fi
      fi
      ;;
  esac
fi

# ── D.2 internal namespace consistency(stories sibling check,BLOCK)──────────
case "$FILE_PATH" in
  *.stories.tsx)
    NEW_NS=$(grep -m 1 -oE "title:[[:space:]]*['\"]Design System/(Components|Internal)/" <<<"$NEW_CONTENT" | grep -oE "(Components|Internal)" || true)
    if [ -z "$NEW_NS" ] && [ -f "$FILE_PATH" ]; then
      NEW_NS=$(grep -m 1 -oE "title:[[:space:]]*['\"]Design System/(Components|Internal)/" "$FILE_PATH" 2>/dev/null | grep -oE "(Components|Internal)" || true)
    fi
    if [ -n "$NEW_NS" ]; then
      DIR=$(dirname "$FILE_PATH")
      INCONSISTENT=""
      while IFS= read -r SIB; do
        [ "$SIB" = "$FILE_PATH" ] && continue
        [ -f "$SIB" ] || continue
        SIB_NS=$(grep -m 1 -oE "title:[[:space:]]*['\"]Design System/(Components|Internal)/" "$SIB" 2>/dev/null | grep -oE "(Components|Internal)" || true)
        if [ -n "$SIB_NS" ] && [ "$SIB_NS" != "$NEW_NS" ]; then
          INCONSISTENT="${INCONSISTENT}  - ${SIB} → ${SIB_NS}"$'\n'
        fi
      done < <(find "$DIR" -maxdepth 1 -name '*.stories.tsx' 2>/dev/null)
      if [ -n "$INCONSISTENT" ]; then
        cat >&2 <<EOF

┄┄┄ D.2 check_naming_and_abstraction — sibling stories namespace BLOCKER ┄┄┄

[P0] ${FILE_PATH} → ${NEW_NS}
Sibling stories 不一致:
${INCONSISTENT}
3 stories(展示 / anatomy / principles)title namespace 必全 Components/ 或全 Internal/。

決策:照 packages/design-system/ds-canonical/rules/story-rules.md「Internal vs Components 判準」→ 把全 3 檔統一。

EOF
        record_worst 2
      fi
    fi
    ;;
esac

# ── D.3 primitive color var in tsx(P1 WARN stderr only)──────────────────────
case "$FILE_PATH" in
  *.tsx)
    case "$FILE_PATH" in
      */components/Tag/*|*/components/Avatar/*|*/components/Chart/*|*/tokens/*) ;; # codified primitive-consumer skip
      *)
        if ! grep -q 'primitive-color-allow-blanket' <<<"$NEW_CONTENT"; then
          VIOLATIONS_D3=$(printf '%s' "$NEW_CONTENT" | grep -nE 'var\(--color-[a-z][a-z-]*-[0-9]{1,2}(-opaque)?\)' | grep -v 'primitive-color-allow' || true)
          if [ -n "$VIOLATIONS_D3" ]; then
            CONTEXT_MESSAGE=$(cat <<EOF

┄┄┄ D.3 check_naming_and_abstraction — primitive color var WARN ┄┄┄

[P1] ${FILE_PATH}
tsx 內直接消費 primitive token \`var(--color-*-N)\`:
${VIOLATIONS_D3}

⚠️  Token 命名 rule 4:禁 primitive 色名作 utility,用 semantic alias。
修法 3 擇 1:
  1. 加 semantic alias 在 tokens/color/semantic.css(consumer 用 semantic)
  2. 既有 semantic 已存在 → \`var(--border)\` / \`var(--bg-disabled)\`
  3. 例外(Tag / Avatar / Chart 自動 allowed): \`// @primitive-color-allow: <reason>\` 行尾豁免

詳 tokens/color/color.spec.md「架構流派定位」+「Primitive 色票與 Tag / Avatar 的消費」。

EOF
)
          fi
        fi
        ;;
    esac
    ;;
esac

if [ "$WORST" -ge 2 ]; then
  [ -n "$CONTEXT_MESSAGE" ] && printf '%s\n' "$CONTEXT_MESSAGE" >&2
  exit 2
fi
if [ -n "$CONTEXT_MESSAGE" ]; then
  jq -nc --arg ctx "$CONTEXT_MESSAGE" \
    '{governanceContext:{hookEventName:"PreToolUse",message:$ctx}}'
fi
exit 0
