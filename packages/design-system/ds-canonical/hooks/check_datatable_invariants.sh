#!/bin/bash
# check_datatable_invariants.sh — DataTable invariants multi-rule
# @implements packages/design-system/src/components/DataTable/data-table.spec.md#六之二、Column 寬度 API 「**不用 TanStack `size`** — DS 內 `size` 既定為 `'sm'|'md'|'lg'` density(49+ 處),避 namespace 衝突。」 sha:3bfec3ed2242
# @implements-reviewed 2026-12-20: 六之二只改第 (8) 條一句 —— 過期的「CI 捲軸 gutter 為 0」前提拿掉(CI 自 2026-10-13 起是 15px classic),改寫成「讓補償分支在任何捲軸幾何下都被走到」;I11b / I12 的透明邊框量法不變,本檔判定與配對測試不需改(BL-264 同族全修,r4 規格核對必修 1)
# @implements-reviewed 2026-12-13: 六之二段只把指向 AG Grid 升級文件的行號引用改成可點的 release-36.0.0 升級文件網址(owner-claims C6);規則句與寬度表沒動,判定不用改
# @implements-reviewed 2026-12-13: 六之二這版(2dd56573,BL-011)只改段內「對照基準的版本政策」(新句「2026-12-13 起標竿改成 37.0.0」):v33.3.2 那幾條改成指向本檔「標竿:AG Grid Community 37.0.0」、刪去重複的升級文件引文;欄寬的判定句(一欄寬只算一次、header 與 body 同一個整數、誤差由下一欄吸收)一字未動,本檔判定不用改
# @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「**必填 `getRowId`**」 sha:c202619a4aa9
# @implements-reviewed 2026-12-22: Row drag 段底下的「列拖曳的落點」只補列界在小數像素時怎麼選列;本檢查守必填 getRowId,與它無關,判定不用改
# @implements-reviewed 2026-12-11: Row drag 段這版(BL-296)在「樹狀搬移」(b) 補了「而且只念最新一趟」與 T12 / T15 閘清單;本檢查守必填 getRowId,與它無關,判定不用改
# @implements-reviewed 2026-12-14: Row drag 段這版(BL-011 結構照 37.0.0)只把把手「可視帶」改成「表身捲動盒的 client box 扣掉盒裡黏頂的表頭」;本檢查守必填 getRowId,與它無關,判定不用改
# @implements-reviewed 2026-12-17: Row drag 段這版在「Virtualization 整合」那一條加「**拖曳中表身捲到哪裡就停在哪裡**」(關掉 dnd-kit 的版面位移補償,BL-011);本檢查守必填 getRowId,與它無關,判定不用改
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M23 「外部 framework prop name(TanStack `size` / Radix `disabled` / dnd-kit attrs 等)跟 DS 既有 prop 同字不同義 → wrap-and-rename」 sha:2392c7369504
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔引的那一句沒動,判定不用改
#
# 2026-06-11 prune merge:r2 = 原 check_data_table_size_num_to_meta_width.sh
# (TanStack size:number → meta.width wrap,M23(c) anchor;規則逐字搬入)。
# 原檔 → packages/design-system/ds-canonical/hooks/retired/2026-06-11-prune-merge/
#
# 2026-12-20 BL-760 hook3b(hooks/README.md 第 5 條:判到 SSOT 違規就擋;偵測不準先改準):
#   B.1(enableRowDrag 沒 getRowId)、B.2(欄定義用 TanStack `size: <數字>`)由只出聲升為擋(exit 2),只擋這次新增的命中;
#   逐行豁免 `// @datatable-row-drag-skip: <理由>` / `// @datatable-column-size-skip: <理由>`(該行或上一行)。
#   改準:① 先遮註解再判(舊判式全樹唯一命中 data-table-row-move.tsx:13 是註解裡的 enableRowDrag、
#   AppShell/_demo-helpers.tsx:107 是註解裡的 `--chrome-header-avatar-size: 1.5rem`,兩筆都是誤判);
#   ② B.2 只比欄定義物件(有 accessorKey / accessorFn,或 helper.accessor / display / group 的參數物件)第一層的 `size: <數字>`,
#   不再拿整段文字裡任何 `size: 數字`(含 pageSize、icon size)去比;③ B.1 不把 `enableRowDrag={false}` 與型別宣告算成開了拖曳。
#   r2 併進 B.2 後刪除:r2 與 B.2 判同一件事(兩份 = M17),而且 r2 的修法寫錯(`meta: { width: 'sm'|'md'|'lg' }`;
#   column-types.ts `width?: number`,spec 六之二「`meta.width` / `meta.minWidth` / `meta.maxWidth`(px)」)。
#   CI 那一份 = scripts/gates/static/hook-ci-replay-invariant.mjs(failure-class-registry.json hookCiCopies)。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
# 豁免標記只認註解記號後面緊接的(GOVERNANCE_REAL_MARKER_PY 給下面內嵌的 python,BL-289)
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: hook integrity helper unavailable\n' >&2
  exit 70
}

set -uo pipefail

_HOOK_CONTEXT_EVENT="PreToolUse"
_HOOK_CAPTURE_DIR=$(mktemp -d "${TMPDIR:-/tmp}/check-datatable-invariants.XXXXXX") || {
  printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: output capture unavailable\n' >&2
  exit 70
}
_HOOK_STDOUT_CAPTURE="$_HOOK_CAPTURE_DIR/stdout"
_HOOK_STDERR_CAPTURE="$_HOOK_CAPTURE_DIR/stderr"
exec 3>&1 4>&2
exec >"$_HOOK_STDOUT_CAPTURE" 2>"$_HOOK_STDERR_CAPTURE"

_finalize_hook_output() {
  _hook_rc=$?
  trap - EXIT
  exec 1>&3 2>&4
  _hook_stdout=$(cat "$_HOOK_STDOUT_CAPTURE" 2>/dev/null || true)
  _hook_stderr=$(cat "$_HOOK_STDERR_CAPTURE" 2>/dev/null || true)
  rm -rf -- "$_HOOK_CAPTURE_DIR" 2>/dev/null || true

  case "$_hook_rc" in
    0)
      if [ -n "$_hook_stderr" ]; then
        printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: rc0 child output included raw stderr\n' >&2
        exit 70
      fi
      [ -z "$_hook_stdout" ] && exit 0
      _encoded_warning=$(jq -cn \
        --arg event "$_HOOK_CONTEXT_EVENT" \
        --arg message "$_hook_stdout" \
        '{governanceContext:{hookEventName:$event,message:$message}}') || {
        printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: warning envelope encoding failed\n' >&2
        exit 70
      }
      printf '%s\n' "$_encoded_warning"
      exit 0
      ;;
    2)
      if [ -z "$_hook_stdout" ] && [ -n "$_hook_stderr" ] \
        && ! grep -qF 'GOVERNANCE_INTEGRITY:' <<<"$_hook_stderr"; then
        printf '%s\n' "$_hook_stderr" >&2
        exit 2
      fi
      printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: rc2 必須是 stderr-only nonempty policy blocker\n' >&2
      exit 70
      ;;
    70)
      if [ -z "$_hook_stdout" ] && [ -n "$_hook_stderr" ] \
        && grep -qF 'GOVERNANCE_INTEGRITY:' <<<"$_hook_stderr"; then
        printf '%s\n' "$_hook_stderr" >&2
      else
        printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: rc70 必須是 stderr-only marker\n' >&2
      fi
      exit 70
      ;;
    *)
      printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: undefined exit code %s\n' "$_hook_rc" >&2
      exit 70
      ;;
  esac
}
trap _finalize_hook_output EXIT

INPUT=$(cat 2>/dev/null) || {
  printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: 無法讀取 canonical input\n' >&2
  exit 70
}
if ! printf '%s' "$INPUT" | jq -e 'type == "object"' >/dev/null 2>&1; then
  printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: invalid input envelope\n' >&2
  exit 70
fi

# B.1 / B.2 的唯一判法(argv:暫存夾 tool 靜態重播 skipB1 skipB2 檔名;暫存夾裡 new / old / disk 三份原文)。
# 遮註解(//… 與 /*…*/,字串原樣保留、換成等長空白讓行號不變)→ 找命中 → 原文該行或上一行有豁免記號就略過。
read -r -d '' _DATATABLE_SCAN_PY <<'DATATABLE_SCAN_PY'
import os, re, sys
from collections import Counter
exec(os.environ["GOVERNANCE_REAL_MARKER_PY"])
scan_dir, tool, static_replay, skip_b1, skip_b2, file_path = sys.argv[1:7]
def rd(name):
    with open(os.path.join(scan_dir, name), encoding="utf-8", errors="surrogateescape") as fh:
        return fh.read()
new, old, disk = rd("new"), rd("old"), rd("disk")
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
        if c in "\"'`" and not (c == "'" and i > 0 and text[i - 1].isalnum()):
            quote = c
        out.append(c); i += 1
    return "".join(out)
DRAG = re.compile(r"\benableRowDrag\b(?!\s*(?:=\s*\{\s*false\s*\}|\??\s*:\s*(?:false\b|boolean\b)))")
SIZE_KEY = re.compile(r"size\s*:\s*-?\d+(?:\.\d+)?\b")
KEY = re.compile(r"([A-Za-z_$][\w$]*)\s*\??\s*:")
HELPER_CALL = re.compile(r"\.(?:accessor|display|group)\s*\((?:[^()]|\([^()]*\))*$", re.S)
def drag_hits(masked):
    return [masked.count("\n", 0, m.start()) + 1 for m in DRAG.finditer(masked)]
def size_hits(masked):
    # 每個 { … } 物件:第一層 key 有 accessorKey / accessorFn,或它是 helper.accessor / display / group 呼叫的參數 → 欄定義;
    # 欄定義第一層的 `size: <數字>` = 命中(行號)。
    hits, stack, i, n, quote = [], [], 0, len(masked), ""
    while i < n:
        c = masked[i]
        if quote:
            if c == "\\":
                i += 2; continue
            if c == quote or (c == "\n" and quote != "`"):
                quote = ""
            i += 1; continue
        if c in "\"'`" and not (c == "'" and i > 0 and masked[i - 1].isalnum()):
            quote = c; i += 1; continue
        if c == "{":
            prefix = masked[max(0, i - 200):i]
            stack.append({"keys": set(), "sizes": [], "helper": bool(HELPER_CALL.search(prefix)), "depth": 0, "expect": True})
            i += 1; continue
        if c == "}":
            if stack:
                obj = stack.pop()
                if obj["helper"] or obj["keys"] & {"accessorKey", "accessorFn"}:
                    hits.extend(obj["sizes"])
            i += 1; continue
        if stack:
            top = stack[-1]
            if c in "([":
                top["depth"] += 1
            elif c in ")]":
                top["depth"] -= 1
            elif c == ",":
                if top["depth"] == 0:
                    top["expect"] = True
            elif top["depth"] == 0 and top["expect"] and not c.isspace():
                k = KEY.match(masked, i)
                if k:
                    top["keys"].add(k.group(1))
                    if k.group(1) == "size" and SIZE_KEY.match(masked, i):
                        top["sizes"].append(masked.count("\n", 0, i) + 1)
                top["expect"] = False
        i += 1
    return sorted(hits)
def lines(text):
    return text.split("\n")
def escaped(orig_lines, ln, marker):
    return any(has_marker(orig_lines[j], marker) for j in (ln - 1, ln - 2) if 0 <= j < len(orig_lines))
def new_hits(after, before, finder, marker):
    al, bl = lines(after), lines(before)
    found = [ln for ln in finder(mask(after)) if not escaped(al, ln, marker)]
    if static_replay == "1":
        return [(ln, al[ln - 1].strip()) for ln in found]
    before_count = Counter(bl[ln - 1].strip() for ln in finder(mask(before)))
    out = []
    for ln in found:
        text = al[ln - 1].strip()
        if before_count[text] > 0:
            before_count[text] -= 1
        else:
            out.append((ln, text))
    return out
if tool == "Write" or static_replay == "1":
    after, before = new, ("" if static_replay == "1" else disk)
    row_id_scope = after
elif tool == "Edit" and old and disk.count(old) >= 1:
    after, before = disk.replace(old, new, 1), disk
    row_id_scope = after
else:
    # 拼不出寫完的整份檔(Edit 的 old_string 不在磁碟檔裡 / MultiEdit 合併):只比片段,getRowId 看磁碟檔 + 片段(同舊判法 COMBINED)。
    after, before = new, old
    row_id_scope = disk + "\n" + new
msgs = []
if skip_b1 != "1":
    drags = new_hits(after, before, drag_hits, "@datatable-row-drag-skip:")
    if drags and not re.search(r"\bgetRowId\b", mask(row_id_scope)):
        msgs.append("\n".join([
            "",
            "╔═══ B.1 check_datatable_invariants — 開了列拖曳卻沒有 getRowId ═══",
            f"[P0 BLOCKER] {file_path}",
            *[f"  L{ln}: {t[:160]}" for ln, t in drags],
            "  data-table.spec.md「Row drag」:**必填 `getRowId`**(否則 dnd 用 row.index,reorder 後錯位;runtime 不會 throw)。",
            "  修法:<DataTable … enableRowDrag getRowId={(row) => row.id} />。",
            "  真例外:該行或上一行寫 // @datatable-row-drag-skip: <理由>",
        ]))
if skip_b2 != "1":
    sizes = new_hits(after, before, size_hits, "@datatable-column-size-skip:")
    if sizes:
        msgs.append("\n".join([
            "",
            "╔═══ B.2 check_datatable_invariants — 欄定義用了 TanStack `size: <數字>` ═══",
            f"[P0 BLOCKER] {file_path}",
            *[f"  L{ln}: {t[:160]}" for ln, t in sizes],
            "  data-table.spec.md「六之二、Column 寬度 API」:欄寬寫 `meta.width` / `meta.minWidth` / `meta.maxWidth`(px)。",
            "  **不用 TanStack `size`** —— DS 內 `size` 是 'sm'|'md'|'lg' 密度(M23(c) 同字不同義 → wrap-and-rename)。",
            "  修法:{ accessorKey: 'name', size: 240 } → { accessorKey: 'name', meta: { width: 240 } }",
            "  真例外:該行或上一行寫 // @datatable-column-size-skip: <理由>",
        ]))
if msgs:
    print("\n".join(msgs))
DATATABLE_SCAN_PY

r1_datatable_invariants() {
set -uo pipefail

INPUT=$(cat)
TOOL=$(jq -r '.tool_name // ""' <<<"$INPUT")
FILE_PATH=$(jq -r '.tool_input.file_path // ""' <<<"$INPUT")

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

# 重播預篩宣告(scripts/lib/replay-path-scope.mjs;DS 端 CI 重播 scripts/gates/static/hook-ci-replay-invariant.mjs 只對宣告的副檔名啟動子行程):
# @replay-path-suffixes: .tsx
case "$FILE_PATH" in *.tsx) ;; *) exit 0 ;; esac

NEW_CONTENT=$(jq -r '.tool_input.content // .tool_input.new_string // ""' <<<"$INPUT")

# ── B.1 row drag getRowId / B.2 column size NUMBER → meta.width(擋;2026-12-20 BL-760 hook3b)──────────
# 判法只有一份:_DATATABLE_SCAN_PY(遮過註解的文字 + 原文判豁免)。寫入前的樣子 = 磁碟上的檔(PreToolUse 還沒寫);
# 寫完的樣子 = 磁碟檔把 old_string 換成 new_string(Edit 找不到 old_string / MultiEdit 合併 → 只比片段:old_string → content)。
# 命中 = 寫完的樣子裡有、寫入前的樣子裡沒有的那幾行(同一行文字多重集合相減);CI 靜態重播(寫完 = 寫入前 = 整份檔)整份判。
OLD_STRING=$(jq -r '.tool_input.old_string // ""' <<<"$INPUT")
DISK_CONTENT=""
[ -f "$FILE_PATH" ] && DISK_CONTENT=$(cat "$FILE_PATH" 2>/dev/null || true)
SKIP_B1=0; SKIP_B2=0
case "$FILE_PATH" in */data-table.tsx|*/data-table.spec.md) SKIP_B1=1 ;; esac
case "$FILE_PATH" in */data-table.tsx|*/cell-registry.tsx|*/column-types.ts) SKIP_B2=1 ;; esac
SCAN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/check-datatable-scan.XXXXXX") || {
  printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: scan scratch unavailable\n' >&2
  exit 70
}
printf '%s' "$NEW_CONTENT" > "$SCAN_DIR/new"
printf '%s' "$OLD_STRING" > "$SCAN_DIR/old"
printf '%s' "$DISK_CONTENT" > "$SCAN_DIR/disk"
BLOCK_MSG=$(python3 -c "$_DATATABLE_SCAN_PY" "$SCAN_DIR" "$TOOL" "${GOVERNANCE_STATIC_REPLAY:-0}" "$SKIP_B1" "$SKIP_B2" "$FILE_PATH")
SCAN_RC=$?
rm -rf -- "$SCAN_DIR"
if [ "$SCAN_RC" -ne 0 ]; then
  printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: B.1/B.2 scan failed(rc %s)\n' "$SCAN_RC" >&2
  exit 70
fi
if [ -n "$BLOCK_MSG" ]; then
  printf '%s\n' "$BLOCK_MSG" >&2
  exit 2
fi

# ── B.3 filter↔sort sibling sync reminder(P2 reminder)────────────────────────
# 2026-07-14 拆檔對齊:filter row/group renderer 移居 data-table-filter-group.tsx(@internal),
# row-layout 類 sync 關注點跟著搬 → 兩檔皆觸發 filter 側 reminder(M7 hook regex 對齊 file layout)。
# 2026-12-20 BL-760 hook3b:B.3 是「這次編輯要不要連動另一支檔」的提醒、不是違規 —— CI 靜態重播(GOVERNANCE_STATIC_REPLAY=1)沒有「這次編輯」,
# 不出(這支登記 hookCiCopies 之後,重播把 exit 0 帶 context 也算違規;不關掉會把提醒凍進 hook-ci-replay-baseline.json)。
[ "${GOVERNANCE_STATIC_REPLAY:-0}" = "1" ] && FILE_PATH_B3="" || FILE_PATH_B3="$FILE_PATH"
case "$FILE_PATH_B3" in
  *data-table-filter-panel.tsx|*data-table-filter-group.tsx)
    cat <<EOF

┄┄┄ B.3 check_datatable_invariants — sibling sync reminder ┄┄┄

[P2] 動到 filter panel(或其 row/group renderer)→ 是否需要對應修 data-table-sort-manager.tsx?
Self-check:row gap / row layout / row meta button / chrome corner action /
empty state 行為 / CTA button variant — sort row 是否同步?

EOF
    ;;
  *data-table-sort-manager.tsx)
    cat <<EOF

┄┄┄ B.3 check_datatable_invariants — sibling sync reminder ┄┄┄

[P2] 動到 sort manager → 是否需要對應修 data-table-filter-panel.tsx(row renderer 在
data-table-filter-group.tsx)?
Self-check:row gap / row layout / row meta button / chrome corner action /
empty state 行為 / CTA button variant — filter row 是否同步?

EOF
    ;;
esac

exit 0
}

# 用 here-string 餵輸入,不用 `printf | rule`:規則沒讀 stdin 就先退出時,寫端會收到 SIGPIPE,
# pipefail 讓管線回 141 並被當成規則的結果(同族修正見 check_consumer_app_invariants.sh、check_storybook_addon_packaging.sh,2026-09-25)。
# 子殼層 `( "$_rule" )` 不可省:規則裡的 `exit` 只能結束它自己。
for _rule in r1_datatable_invariants; do
  ( "$_rule" ) <<<"$INPUT"
  _rc=$?
  case "$_rc" in
    0) ;;
    2) exit 2 ;;
    70) exit 70 ;;
    *)
      printf '🚨 GOVERNANCE_INTEGRITY: DATATABLE INVARIANTS FAILURE: rule %s 回傳未定義 exit code %s\n' \
        "$_rule" "$_rc" >&2
      exit 70
      ;;
  esac
done
exit 0
