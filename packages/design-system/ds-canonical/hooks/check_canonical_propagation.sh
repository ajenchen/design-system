#!/bin/bash
# Canonical propagation unified hook(2026-05-08 cluster E consolidation)
#
# Merges 3 PreToolUse hooks(原各檔已 retire,合併入此):
#   E.1 principles canonical(原 check_principles_canonical,P0 BLOCK new file / P1 warn existing)
#   E.2 L3 primitive import(原 check_l3_primitive_import,P0 BLOCK;2026-12-18 起只擋 item-anatomy 標 @internal 的接線零件,
#       公開的 ItemInlineAction / ItemInlineActionButton / ItemIcon 等放行,名單讀生成的 root barrel 排除列)
#   E.3 spec-impl default alignment(原 check_spec_impl_default_alignment;2026-12-06 收窄成只判真不一致,P0 BLOCK,見 E.3 段)
#
# Why merge:皆 canonical SSOT propagation invariant — principles structure / L3 layer 邊界 /
# spec→impl 一致性,共用 INPUT parsing 模式。散裝是 M17 違反(同一份 SSOT 散在多支 hook)。
#
# File scope per rule:
#   E.1: *.principles.stories.tsx
#   E.2: *.ts / *.tsx outside packages/design-system/src/{components,patterns,tokens,hooks}
#   E.3: *.spec.md
#
# Allowlist tags:
#   E.1: `// @principles-rationale: <reason>`
#   E.2: 檔頭 5 行 `// @l3-import-allow: <reason>`
#   E.3: spec 檔頭(第一個 `## ` 標題之前)寫 `<!-- @spec-impl-allow: <reason> -->`(舊寫法 `// @spec-impl-allow: <reason>` 照認;
#        Write 看寫入內容的檔頭,Edit / MultiEdit 看磁碟上原檔的檔頭)
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/skills/story-writing/references/category-templates.md#Canonical naming 「`Forbidden*` / `Donts` / `Pitfalls` / `Prohibitions` / `NonGoals` / `VisualDonts` | **`WhenNotToUse`**」 sha:cd848f445ff4
# @implements-reviewed 2026-12-20: 「既有分篇的命名」簡化對照表，既有別名和 WhenNotToUse 的對應沒有改動。
# @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#Escape hatch 「**app-code 不可直接 import 宿主的接線零件**(`RowSizeProvider` 與 `item-anatomy.tsx` 其他標 `@internal` 的符號,root 入口不匯出;生成的排除清單 = `../../index.ts` 的 `patterns/element-anatomy:` 註解列)」 sha:31b29370cc7b
# @implements AGENTS.md#每次任務前的 6 條 mindset 「**改一處必看三處**——code / spec / story 三方聯動。改 cva `defaultVariants`／variant／token 前先 grep 該元件所有檔案,一次改完。」 sha:bf5d58ccf74c

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: %s\n' "$(basename "$0") shared hook library unavailable"
  exit 70
}

set -uo pipefail

_HOOK_CONTEXT_EVENT="PreToolUse"
_HOOK_OUTPUT_CAPTURE=$(mktemp "${TMPDIR:-/tmp}/check-canonical-propagation.XXXXXX") || {
  printf 'GOVERNANCE_INTEGRITY: canonical propagation output capture unavailable\n' >&2
  exit 70
}
exec 3>&1 4>&2
exec >"$_HOOK_OUTPUT_CAPTURE" 2>&1

_finalize_hook_output() {
  _hook_rc=$?
  trap - EXIT
  exec 1>&3 2>&4
  _hook_output=$(cat "$_HOOK_OUTPUT_CAPTURE" 2>/dev/null || true)
  rm -f "$_HOOK_OUTPUT_CAPTURE" 2>/dev/null || true

  case "$_hook_rc" in
    0)
      [ -z "$_hook_output" ] && exit 0
      if ! jq -cn \
        --arg event "$_HOOK_CONTEXT_EVENT" \
        --arg message "$_hook_output" \
        '{governanceContext:{hookEventName:$event,message:$message}}'; then
        printf 'GOVERNANCE_INTEGRITY: canonical propagation warning envelope encoding failed\n' >&2
        exit 70
      fi
      exit 0
      ;;
    2)
      if grep -q 'GOVERNANCE_INTEGRITY:' <<<"$_hook_output"; then
        printf '%s\n' "$_hook_output" >&2
        exit 70
      elif [ -n "$_hook_output" ]; then
        printf '%s\n' "$_hook_output" >&2
      else
        printf 'canonical propagation hook blocked without diagnostic\n' >&2
      fi
      exit 2
      ;;
    70)
      if [ -n "$_hook_output" ]; then
        printf '%s\n' "$_hook_output" >&2
      else
        printf 'GOVERNANCE_INTEGRITY: canonical propagation failed without diagnostic\n' >&2
      fi
      exit 70
      ;;
    *)
      printf 'GOVERNANCE_INTEGRITY: canonical propagation undefined exit code %s\n' "$_hook_rc" >&2
      [ -n "$_hook_output" ] && printf '%s\n' "$_hook_output" >&2
      exit 70
      ;;
  esac
}
trap _finalize_hook_output EXIT

INPUT=$(cat)
if ! jq -e 'type == "object"' <<<"$INPUT" >/dev/null 2>&1; then
  printf 'GOVERNANCE_INTEGRITY: canonical propagation invalid input envelope\n' >&2
  exit 70
fi
TOOL=$(jq -r '.tool_name // ""' <<<"$INPUT")
FILE_PATH=$(jq -r '.tool_input.file_path // ""' <<<"$INPUT")

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

NEW_CONTENT=$(jq -r '
  (.tool_input.content // "") + "\n" +
  (.tool_input.new_string // "") + "\n" +
  ([.tool_input.edits[]? | .new_string] | join("\n"))
' <<<"$INPUT" 2>/dev/null || echo "")

grep -q '[^[:space:]]' <<<"$NEW_CONTENT" || exit 0
NEW_CONTENT=$(governance_real_markers "$NEW_CONTENT")

# 重播預篩宣告(scripts/lib/replay-path-scope.mjs;DS 端 CI 重播 scripts/gates/static/hook-ci-replay-invariant.mjs 只對宣告的副檔名啟動子行程):
# 下一行 = E.1(*.principles.stories.tsx)/ E.2(*.ts / *.tsx)/ E.3(*.spec.md)三段範圍的聯集,不改行為
# @replay-path-suffixes: .ts .tsx .spec.md
case "$FILE_PATH" in *.ts|*.tsx|*.spec.md) ;; *) exit 0 ;; esac

WORST=0
record_worst() { local lvl=$1; [ "$lvl" -gt "$WORST" ] && WORST=$lvl; }

# ── E.1 principles canonical(*.principles.stories.tsx)──────────────────────
# 2026-12-20 BL-760 hook3b:既有檔也擋(原本既有檔只出 [P1] 提醒、新檔才擋)。2026-12-20 全樹 71 支 principles stories 0 筆違規,
# 既有檔升擋不會誤擋現況。判的對象改成「寫完的整份檔」(Write = content;Edit / 原生 MultiEdit = 磁碟檔逐筆把 old_string 換成
# new_string;拼不出來才退回舊做法「磁碟檔 + 新內容」),只擋「這次才出現」的違規:淘汰命名這次才出現、或核心這次才掉到 < 2
#(寫入前的磁碟檔已經違規的,寫入當下不擋,CI 靜態重播整份判)。以前把磁碟檔與新內容接起來算,改名修正
#(Forbidden → WhenNotToUse)時舊名還在磁碟檔裡,修正本身會被算成違規。豁免照舊:`// @principles-rationale: <reason>`。
case "$FILE_PATH" in
  *.principles.stories.tsx)
    if ! grep -q "@principles-rationale:" <<<"$NEW_CONTENT"; then
      # hook 輸入走 stdin(here-string),不放環境變數:Linux 單一環境字串上限 128 KiB(同 check_wrapper_primitive_schema_drift.sh,0.1.0-beta.168)
      E1_RESULT=$(E1_FILE="$FILE_PATH" E1_STATIC="${GOVERNANCE_STATIC_REPLAY:-0}" python3 -c '
import json, os, re, sys
event = json.loads(sys.stdin.read())
tool = event.get("tool_name") or ""
ti = event.get("tool_input") or {}
path = os.environ["E1_FILE"]
static = os.environ.get("E1_STATIC") == "1"
disk = ""
if os.path.isfile(path):
    with open(path, encoding="utf-8", errors="surrogateescape") as fh:
        disk = fh.read()
def after_image():
    if tool == "Write" and isinstance(ti.get("content"), str):
        return ti["content"], True
    edits = ti.get("edits") if isinstance(ti.get("edits"), list) else None
    pairs = [(e.get("old_string") or "", e.get("new_string") or "") for e in edits] if edits else \
        [(ti.get("old_string") or "", ti.get("new_string") if isinstance(ti.get("new_string"), str) else (ti.get("content") or ""))]
    text = disk
    for old, new in pairs:
        if not old or old not in text:
            return None, False
        text = text.replace(old, new, 1)
    return text, True
DEPRECATED = ["Forbidden", "Donts", "Pitfalls", "Prohibitions", "NonGoals", "VisualDonts"]
def judge(text):
    exports = sorted(set(re.findall(r"^export const ([A-Z][a-zA-Z]+)", text, re.M)))
    deprecated = sorted({d for d in DEPRECATED for e in exports if e.startswith(d)})
    when, when_not, vs, content, usage = 0, 0, 0, 0, 0
    for e in exports:
        if e in ("WhenToUse", "UsageScenarioRule", "WhatItIs"): when = 1
        if e == "WhenNotToUse" or any(e.startswith(d) for d in DEPRECATED): when_not = 1
        if re.fullmatch(r"Vs[A-Z].*Rule|.+Vs.+Rule", e): vs = 1
        if e == "ContentGuidelines": content = 1
        if e == "UsageGuidance": usage = 1
    core = 2 if usage else when + when_not + vs + content
    return deprecated, core
after, exact = after_image()
if after is None:
    after = disk + "\n" + (ti.get("content") or ti.get("new_string") or "\n".join((e.get("new_string") or "") for e in (ti.get("edits") or [])))
dep_after, core_after = judge(after)
if static or not disk:
    dep_before, core_before = [], 99
else:
    dep_before, core_before = judge(disk)
for d in dep_after:
    if d not in dep_before:
        print(f"  • [P0] Deprecated naming \x27{d}*\x27 — rename to \x27WhenNotToUse\x27")
if core_after < 2 and core_before >= 2:
    print(f"  • [P0] Need ONE complete UsageGuidance or ≥ 2 split decision dimensions; have {core_after}/2")
' <<<"$INPUT") || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.1 analyzer failed\n' >&2; exit 70; }
      if [ -n "$E1_RESULT" ]; then
        cat >&2 <<EOF

┄┄┄ E.1 check_canonical_propagation — principles canonical BLOCKER ┄┄┄

[P0] ${FILE_PATH}
Violations:
${E1_RESULT}

Per category-templates.md「Principles canonical」:
  ‣ ONE complete UsageGuidance is sufficient
  ‣ Split style needs ≥ 2 distinct dimensions of {WhenToUse, WhenNotToUse, Vs*Rule, ContentGuidelines}
  ‣ Extra stories only when they teach a distinct topic and pass earn-existence
  ‣ Anti-pattern naming → WhenNotToUse(Forbidden/Donts/Pitfalls/Prohibitions/NonGoals/VisualDonts deprecated)
  ‣ 例外:加 \`// @principles-rationale: <reason>\`

EOF
        record_worst 2
      fi
    fi
    ;;
esac

# ── E.2 L3 primitive import(*.ts/.tsx outside DS internal)───────────────────
case "$FILE_PATH" in
  *.ts|*.tsx)
    case "$FILE_PATH" in
      */packages/design-system/src/components/*|*/packages/design-system/src/patterns/*|*/packages/design-system/src/tokens/*|*/packages/design-system/src/hooks/*) ;; # DS internal skip
      *)
        # File-level allowlist:檔頭 5 行
        ALLOW_E2=0
        FIRST_LINES_E2=$(printf '%s\n' "$NEW_CONTENT" | sed -n '1,5p')
        grep -qE '//[[:space:]]*@l3-import-allow:' <<<"$FIRST_LINES_E2" && ALLOW_E2=1
        if [ -f "$FILE_PATH" ] && [ "$ALLOW_E2" = "0" ]; then
          ON_DISK_FIRST=$(governance_real_markers "$(sed -n '1,5p' "$FILE_PATH" 2>/dev/null || true)")
          grep -qE '//[[:space:]]*@l3-import-allow:' <<<"$ON_DISK_FIRST" && ALLOW_E2=1
        fi
        if [ "$ALLOW_E2" = "0" ]; then
          # 只有寫入內容真的從 item-anatomy(DS 內部別名路徑)或 element-anatomy 子路徑匯入時才判(其餘寫入不讀任何檔)。
          L3_IMPORT_PATTERN='["'"'"'][^"'"'"']*patterns/element-anatomy(/item-anatomy)?["'"'"']'
          if grep -qE "$L3_IMPORT_PATTERN" <<<"$NEW_CONTENT"; then
            # 哪些符號是接線零件(不給 app code 直接用)= item-anatomy.tsx 標 @internal 的符號;唯一投影 = 生成的 root barrel
            # 排除清單(packages/design-system/src/index.ts 的「//   - patterns/element-anatomy:<名>」註解列,gen-design-system-barrel.mjs 寫)。
            # 不在 hook 裡另抄一份名單(M17);讀不到 / 清單空 = 量具失效 → exit 70,不讀成「沒有違規」。
            # 2026-12-18 前:只要從 item-anatomy 匯入就擋(連公開的 ItemIcon / ItemInlineAction 也擋)。
            E2_ROOT="${GOVERNANCE_PROJECT_DIR:-}"
            [ -n "$E2_ROOT" ] || E2_ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel 2>/dev/null) \
              || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.2 project root unavailable\n' >&2; exit 70; }
            E2_BARREL="$E2_ROOT/packages/design-system/src/index.ts"
            [ -f "$E2_BARREL" ] && [ -r "$E2_BARREL" ] \
              || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.2 internal-symbol list unavailable(%s)\n' "$E2_BARREL" >&2; exit 70; }
            E2_HITS=$(printf '%s' "$NEW_CONTENT" | python3 -c '
import re, sys
barrel = open(sys.argv[1], encoding="utf-8").read()
internal = set(re.findall(r"^//\s+-\s+patterns/element-anatomy:([A-Za-z_$][\w$]*)\s*$", barrel, re.M))
if not internal:
    sys.exit(3)
src = sys.stdin.read()
lines = src.split("\n")
def line_of(pos):
    return src.count("\n", 0, pos) + 1
mod = r"[\x22\x27][^\x22\x27]*patterns/element-anatomy(?:/item-anatomy)?[\x22\x27]"
out = []
# 具名匯入 / 轉出:import { A, type B as C } from ... / import D, { A } from ... / export { A } from ...
for m in re.finditer(r"\b(?:import|export)\s+(?:type\s+)?(?:[A-Za-z_$][\w$]*\s*,\s*)?\{([^}]*)\}\s*from\s*" + mod, src):
    for part in m.group(1).split(","):
        name = re.sub(r"^\s*type\s+", "", part).strip().split(" as ")[0].strip()
        if name in internal:
            n = line_of(m.start())
            out.append("%d\t%s\t%s" % (n, name, lines[n - 1].strip()))
# 整包匯入 / 整包轉出:看不出用到哪幾個符號 → 照擋(改具名匯入)
for m in re.finditer(r"\b(?:import\s+(?:type\s+)?\*\s+as\s+[A-Za-z_$][\w$]*|export\s+\*(?:\s+as\s+[A-Za-z_$][\w$]*)?)\s+from\s*" + mod, src):
    n = line_of(m.start())
    out.append("%d\t*\t%s" % (n, lines[n - 1].strip()))
print("\n".join(out))
' "$E2_BARREL")
            E2_RC=$?
            [ "$E2_RC" = "3" ] && { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.2 internal-symbol list empty(%s 沒有 patterns/element-anatomy: 排除列)\n' "$E2_BARREL" >&2; exit 70; }
            [ "$E2_RC" = "0" ] || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.2 import analyzer failed\n' >&2; exit 70; }
            if [ -n "$E2_HITS" ]; then
              E2_LIST=$(awk -F '\t' '{ if ($2 == "*") why = "整包匯入,看不出用到哪幾個符號"; else why = "`" $2 "` 是接線零件"; printf "  > L%s %s(%s)\n", $1, $3, why }' <<<"$E2_HITS")
              cat >&2 <<EOF

┄┄┄ E.2 check_canonical_propagation — L3 primitive import BLOCKER ┄┄┄

[P0] ${FILE_PATH}
${E2_LIST}

\`RowSizeProvider\` 等標 @internal 的符號是宿主自己的接線零件(root 入口不匯出;清單 = packages/design-system/src/index.ts
的 patterns/element-anatomy: 排除列),不是 app code 用的。

修法(擇一;inline-action.spec.md「Escape hatch」):
  (a) host config API(90%):<Input endAction={{…}} /> 或 endAction={[{…}, {…}]}(多顆)/ <TreeItem inlineActions={[…]} />
  (b) host slot escape(10%):<Input endSlot={…} /> 裡放公開的 ItemInlineAction / ItemInlineActionButton(不傳 size,宿主給尺寸)
  (c) 宿主外的獨立按鈕:<Button iconOnly />(inline-action.spec.md「Predicate:Inline Action vs Button iconOnly」)

刻意 import 接線零件:檔首 5 行加 \`// @l3-import-allow: <reason + spec.md anchor>\`

EOF
              record_worst 2
            fi
          fi
        fi
        ;;
    esac
    ;;
esac

# ── E.3 spec-impl default alignment(*.spec.md)──────────────────────────────
# 要防的事:spec 寫的預設與實作的預設不一致(2026-05-04 錨例:SelectMenu spec「width 預設跟 trigger 同寬」,
#   實作被 PopoverContent 的 w-72 蓋掉,canonical 從沒生效)。
# 2026-12-06 收窄(D6-B02):原本只要寫入內容出現「預設 / default」就整段提醒、不擋 —— 104 份 spec 有 101 份命中,
#   分不出 spec 與實作有沒有對齊,而且「偵測後只提醒、exit 0」是 governance/memory/feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md
#   說的假裝 enforcement。現在:
#   ① 只看這次寫入**改到的行**:Edit / MultiEdit = new_string 扣掉 old_string 原有的行;Write = 寫入內容扣掉磁碟原檔已有的行
#      (新檔 = 全部);正式入口的 event-v1 形狀(只有 content + old_string)照 lib/_added_lines.sh 檔頭 (b) 的取法。
#   ② 判定只住 lib/spec-default-alignment.mjs:改到的句子用反引號寫出 `prop` 與預設值,而同資料夾 tsx 的 cva defaultVariants /
#      解構預設 / `?? 字面量` 對同名 prop 是另一個值 → 擋(exit 2,與 E.1 / E.2 同一級)。一致或無從比較 → 不出聲。
#   ③ 量具失效(TypeScript 不在、tsx 解析失敗)→ GOVERNANCE_INTEGRITY exit 70,不得讀成「一致」。
# 收窄後會放行的真違規(knowledge-prune SKILL「Hook 判定收窄」(1)):不是以 prop 字面量寫出的預設 —— 錨例那種幾何預設
#   (「width 預設 = trigger 寬」)、表格欄位裡的預設、沒有反引號的散文、由具名常數或運算式決定的預設,以及 tsx 不在同一個資料夾。
#   錨例那一類現在由各元件的瀏覽器閘量(SelectMenu 寬度 = scripts/gates/browser/overlay-height-cap-invariant.mjs W 列),本段不接。
# 違規對照格(同上 (2)):tests/test_check_canonical_propagation.sh E.3.4(spec 寫 `size` 預設 `md`、tsx 是 'sm' → 擋;收窄前是提醒)
#   與 E.3.5(與程式一致 → 不出聲;收窄前會提醒)。收窄前後全樹重放(104 份 spec 整檔當成改到的行):0 筆不一致,19 句有對到 tsx 預設而且一致。
case "$FILE_PATH" in
  *.spec.md)
    # 豁免只認檔頭(第一個 `## ` 標題之前)、冒號後要有理由
    spec_impl_header_allows() {
      awk '
        /^## / { body = 1 }
        !body && /@spec-impl-allow:[ \t]*[^ \t>*-]/ { found = 1 }
        END { exit(found ? 0 : 1) }
      '
    }
    ALLOW_E3=0
    if [ "$TOOL" = "Write" ]; then
      jq -r '.tool_input.content // ""' <<<"$INPUT" | spec_impl_header_allows && ALLOW_E3=1
    elif [ -f "$FILE_PATH" ]; then
      spec_impl_header_allows < "$FILE_PATH" && ALLOW_E3=1
    fi
    if [ "$ALLOW_E3" = "0" ]; then
      DISK_E3="$FILE_PATH"
      [ "$TOOL" = "Write" ] && [ -f "$FILE_PATH" ] || DISK_E3=/dev/null
      CHANGED_E3=$(jq -r --rawfile disk "$DISK_E3" '
        def lines: split("\n");
        (.tool_input // {}) as $t
        | if (($t.edits? // []) | length) > 0 then
            [$t.edits[] | (((.new_string // "") | lines) - ((.old_string // "") | lines))[]]
          elif ($t.new_string | type) == "string" then
            (($t.new_string | lines) - (($t.old_string // "") | lines))
          elif .tool_name == "Write" then
            ((($t.content // "") | lines) - ($disk | lines))
          else
            ((($t.content // "") | lines) - (($t.old_string // "") | lines))
          end
        | .[]
      ' <<<"$INPUT") || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.3 changed lines could not be decoded\n' >&2; exit 70; }
      if grep -qE '預設|[Dd]efault' <<<"$CHANGED_E3"; then
        E3_HELPER="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)/lib/spec-default-alignment.mjs"
        E3_ROOT="${GOVERNANCE_PROJECT_DIR:-}"
        [ -n "$E3_ROOT" ] || E3_ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel 2>/dev/null) \
          || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.3 project root unavailable\n' >&2; exit 70; }
        case "$FILE_PATH" in /*) E3_SPEC="$FILE_PATH" ;; *) E3_SPEC="$PWD/$FILE_PATH" ;; esac
        E3_MISMATCH=$(cd "$E3_ROOT" && printf '%s\n' "$CHANGED_E3" | node -- "$E3_HELPER" "$E3_SPEC") \
          || { printf 'GOVERNANCE_INTEGRITY: canonical propagation E.3 TypeScript analyzer unavailable or tsx malformed\n' >&2; exit 70; }
        if [ -n "$E3_MISMATCH" ]; then
          E3_LIST=$(awk -F '\t' '{ printf "  • `%s`:spec 寫預設 `%s`,tsx 的預設是 `%s`(%s)\n    > %s\n", $1, $2, $3, $4, $5 }' <<<"$E3_MISMATCH")
          cat >&2 <<EOF

┄┄┄ E.3 check_canonical_propagation — spec 預設 ≠ 實作預設 BLOCKER ┄┄┄

[P0] ${FILE_PATH}
${E3_LIST}

修法(擇一):
  - spec 寫錯 → 改成實作現在的預設
  - 要改預設 → 先改 tsx(cva defaultVariants / 參數預設),再改 spec;改預設是相容性變更,照 props-naming.md「相容政策」登記
整檔豁免:spec 檔頭(第一個 \`## \` 之前)加 \`<!-- @spec-impl-allow: <reason> -->\`

EOF
          record_worst 2
        fi
      fi
    fi
    ;;
esac

exit $WORST
