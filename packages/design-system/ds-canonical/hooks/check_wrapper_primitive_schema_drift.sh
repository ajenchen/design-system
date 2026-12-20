#!/bin/bash
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M30 「**Wrapper-vs-primitive schema unify invariant — wrapper API option / config schema 必 `extends` primitive SSOT,且 wrapper 內部轉換 mapping 必 forward 全 primitive surface field**」 sha:213a3522d699
# @implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M30 「Hook `check_wrapper_primitive_schema_drift.sh` 機械強制(P0 BLOCKER)」 sha:9cecae34372e
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔是被點名的那支,另宣告新住處同一列,判定不用改
set -uo pipefail
# M30 機械強制:wrapper-vs-primitive schema unify invariant。
#
# PreToolUse(Edit / Write)hook —— 編輯 `packages/design-system/src/components/**/*.tsx` 時掃:
#   (a) 檢查同 file 是否 declare `export interface XxxOption` 同名於其他 file
#   (b) 若同名且未 `extends XxxOption from primitive`/`extends YyyOption` → BLOCKER
#   (c) 若 wrapper 用 `SelectMenuOption`(import from SelectMenu)、又手寫 SelectMenuOption 的物件字面值
#       而沒經 `toSelectMenuOption`(select-menu.tsx 鍵表 + 型別斷言)→ BLOCKER(2026-11-26 擴為 WARN、2026-12-20 改準升擋,workspace F 組 F4-2:
#       原本只看 `menuOptions` 往下 5 行、avatar / description / disabled 有一個就放行 —— 抓不到 `toMenuOption` 函式,
#       也抓不到漏轉 iconClassName;Select / Combobox 兩份手寫轉換都漏它。規則寬、閘窄 = M7 / M34 的落差)。
#       主防線是型別鍵表(`npm run build:lib`,CI 必跑);2026-12-20 BL-760 hook3b 起只認轉換的三種寫法、升為擋(見下方 Check 2)。
#
# Bug 史(2026-05-10):
#   `Select.SelectOption` Issue 4 補 avatar / description / disabled,但 `Combobox.SelectOption`
#   是同名 weak schema `{ value, label }`。TypeScript 不抓(不同 file 同名各 export);consumer
#   import 哪個版本看 import path 決定 → drift。PeoplePicker multi-mode dropdown 漏 avatar。
#
# Allow escape:
#   檔頭 `// @wrapper-schema-allow: <reason>` 整檔豁免(legacy migration 過渡期)。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -euo pipefail

INPUT=$(cat)
TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""')
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // ""')

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

# 重播預篩宣告(scripts/lib/replay-path-scope.mjs;DS 端 CI 重播 scripts/gates/static/hook-ci-replay-invariant.mjs 只對宣告的副檔名啟動子行程;
# 下一行的範圍包含下面原本的判斷,不改行為)
# @replay-path-suffixes: .tsx
case "$FILE_PATH" in *.tsx) ;; *) exit 0 ;; esac
case "$FILE_PATH" in
  */packages/design-system/src/components/**/*.tsx) ;;
  *) exit 0 ;;
esac

NEW_CONTENT=$(echo "$INPUT" | jq -r '
  if .tool_input.new_string then .tool_input.new_string
  elif .tool_input.content then .tool_input.content
  else "" end
')

# Allow escape
if grep -qE '@wrapper-schema-allow:' <<<"$NEW_CONTENT"; then
  exit 0
fi

# Check 1: new file declares `export interface XxxOption {` ?
# (2026-11-26:沒有宣告時不再整支提早結束 —— Check 2 不需要宣告也要跑;沒宣告時 Check 1 的迴圈讀空字串、什麼都不做)
DECLARES=$(grep -oE 'export interface [A-Z][a-zA-Z]*Option\b[^{]*\{' <<<"$NEW_CONTENT" || true)

# For each declared OptionLike interface, check if same name declared elsewhere
PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
DS_COMPONENTS_DIR="$PROJECT_DIR/packages/design-system/src/components"

# normalize FILE_PATH relative to project for self-skip
SELF_BASENAME="$(basename "$FILE_PATH")"

BLOCKERS=()

while IFS= read -r decl; do
  # `|| true`:沒宣告時 decl 是空字串、grep 回 1,set -e 下會整支提早退出(2026-11-26 前靠上方提早 exit 0 遮住)
  IFACE_NAME=$(grep -m 1 -oE '[A-Z][a-zA-Z]*Option' <<<"$decl" || true)
  [ -z "$IFACE_NAME" ] && continue
  # Skip if extends another OptionLike interface(M30 compliant)
  if grep -qE "interface $IFACE_NAME\b.*extends [A-Z][a-zA-Z]*Option" <<<"$NEW_CONTENT"; then
    continue
  fi
  # Find other files declaring same name(skip self by basename — imperfect but Edit context is single-file)
  OTHER_DECLS=$(grep -rlE "export interface $IFACE_NAME\b" "$DS_COMPONENTS_DIR" 2>/dev/null | grep -v "/$SELF_BASENAME$" || true)
  if [ -n "$OTHER_DECLS" ]; then
    BLOCKERS+=("M30 schema drift: \`$IFACE_NAME\` declared in this file (no extends) + also in: $(sed -n '1,3p' <<<"$OTHER_DECLS" | xargs -n1 basename | tr '\n' ',' | sed 's/,$//')")
  fi
done <<< "$DECLARES"

# Check 2(2026-11-26 擴;2026-12-20 BL-760 hook3b 改準並升為擋):wrapper 手寫「X → SelectMenuOption」的轉換、沒經 toSelectMenuOption → 擋。
# 改準(hooks/README.md 第 5 條):舊判式是「提到 SelectMenuOption 那行起 3 行內有 `({` 或 `= {`」,JSX 屬性 `size={size}`、註解、
#   型別參數 `(opt: SelectMenuOption, …) => (` 都會中(本機對話紀錄 19 筆提到 SelectMenuOption 的元件寫入裡 2 筆命中,兩筆都不是轉換)。
#   現在只認「轉換」的三種寫法(先遮註解):
#     ①`(o: Foo): SelectMenuOption => ({`  ②`: SelectMenuOption[] = xs.map(`  ③`(o: Foo): SelectMenuOption {`(函式本體)
#   2026-11-26 那兩份漏轉 iconClassName 的轉換(select.tsx `toMenuOption`、combobox.tsx `toMenuOption`,eb985952a 之前)都是 ①。
#   該行起 3 行內呼叫 toSelectMenuOption → 不算;stories 是使用端示範(資料字面值不是轉換),不判;SelectMenu/ 是 primitive 本身,不判。
#   只擋這次新增的命中(Edit 比 old_string、Write 比磁碟上的檔);CI 靜態重播整份判。
#   逐行豁免:該行或上一行 `// @wrapper-schema-allow: <理由>`(與檔頭整檔豁免同一個記號)。
# 主防線仍是型別鍵表(select-menu-option 的 toSelectMenuOption 鍵表 + 型別斷言,`npm run build:lib`);這裡擋的是繞過它的手寫轉換。
case "$FILE_PATH" in
  *.stories.tsx|*/components/SelectMenu/*) ;;
  *)
    SMO_OLD=""
    if [ "${GOVERNANCE_STATIC_REPLAY:-0}" != "1" ]; then
      if [ "$TOOL" = "Write" ]; then
        [ -f "$FILE_PATH" ] && SMO_OLD=$(cat "$FILE_PATH" 2>/dev/null || true)
      else
        SMO_OLD=$(echo "$INPUT" | jq -r '.tool_input.old_string // ""')
      fi
    fi
    SMO_HITS=$(SMO_NEW="$NEW_CONTENT" SMO_OLD="$SMO_OLD" python3 -c '
import os, re
from collections import Counter
def mask(text):
    out, i, n, quote = [], 0, len(text), ""
    while i < n:
        c = text[i]
        if quote:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(text[i + 1]); i += 2; continue
            if c == quote or (c == "\n" and quote != "`"):
                quote = ""
            i += 1; continue
        if text.startswith("//", i) and (i == 0 or text[i - 1] in " \t\n;,)}>({["):
            j = text.find("\n", i); j = n if j < 0 else j
            out.append(" " * (j - i)); i = j; continue
        if text.startswith("/*", i):
            j = text.find("*/", i + 2); j = n if j < 0 else j + 2
            out.append(re.sub(r"[^\n]", " ", text[i:j])); i = j; continue
        if c in "\"\x27`" and not (c == "\x27" and i > 0 and text[i - 1].isalnum()):
            quote = c
        out.append(c); i += 1
    return "".join(out)
PATTERNS = [
    re.compile(r"\)\s*:\s*SelectMenuOption\s*=>\s*\(\s*\{"),
    re.compile(r"SelectMenuOption\s*(?:\[\])?\s*=\s*[A-Za-z_$][\w$.?]*\.map\s*\("),
    re.compile(r"\)\s*:\s*SelectMenuOption\s*\{"),
]
def hits(text):
    orig, masked = text.split("\n"), mask(text).split("\n")
    out = []
    for k, line in enumerate(masked):
        if not any(p.search(line) for p in PATTERNS):
            continue
        if any("toSelectMenuOption" in x for x in masked[k:k + 4]):
            continue
        if any("@wrapper-schema-allow:" in orig[j] for j in (k, k - 1) if 0 <= j < len(orig)):
            continue
        out.append((k + 1, orig[k].strip()))
    return out
before = Counter(t for _, t in hits(os.environ.get("SMO_OLD", "")))
for ln, t in hits(os.environ.get("SMO_NEW", "")):
    if before[t] > 0:
        before[t] -= 1; continue
    print(f"L{ln}: {t[:160]}")
') || { printf '🚨 GOVERNANCE_INTEGRITY: M30 Check 2 scan failed\n' >&2; exit 70; }
    if [ -n "$SMO_HITS" ]; then
      BLOCKERS+=("M30 schema partial-forward:手寫 X → SelectMenuOption 轉換、沒經 \`toSelectMenuOption\` —— 逐欄手抄會在底層加欄位時漏轉(2026-11-26 前 Select / Combobox 的轉換都漏 iconClassName)。改呼叫 select-menu.tsx 的 \`toSelectMenuOption\`(鍵表 + 型別斷言,漏轉 build:lib 紅);真例外在該行或上一行寫 \`// @wrapper-schema-allow: <理由>\`。
$(printf '%s\n' "$SMO_HITS" | sed 's/^/      /')")
    fi
    ;;
esac

# Output
if [ ${#BLOCKERS[@]} -gt 0 ]; then
  echo "🚨 M30 wrapper-vs-primitive schema drift BLOCKER:" >&2
  for b in "${BLOCKERS[@]}"; do echo "  • $b" >&2; done
  echo "" >&2
  echo "Fix: declare \`interface ${IFACE_NAME:-XxxOption} extends <PrimitiveSSoT>\` (e.g. \`extends SelectMenuOption\`);轉換一律經 \`toSelectMenuOption\`" >&2
  echo "  詳 packages/design-system/ds-canonical/rules/meta-patterns.md M30 + Polaris ChoiceList / Material Autocomplete idiom" >&2
  exit 2
fi

exit 0
