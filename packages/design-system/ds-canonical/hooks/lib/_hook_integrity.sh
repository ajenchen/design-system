#!/bin/bash
# Shared fail-closed input/tooling boundary for canonical hooks.
# Policy violations remain hook-owned exit 2. Infrastructure, parser, and transport failures use
# the reserved integrity marker and exit 70 so provider adapters cannot misreport them as policy.

governance_hook_integrity_fail() {
  printf 'GOVERNANCE_INTEGRITY: %s\n' "$1" >&2
  exit 70
}

# governance-context-or-block 的 hook 共用收尾:呼叫端先把 stdout / stderr 都收進 $_HOOK_OUTPUT_CAPTURE(原輸出留在 fd 3 / 4)、
# 設好 $_HOOK_CONTEXT_EVENT,再 trap "governance_hook_finalize_context '<訊息用的名稱>' [warning|context]" EXIT。
#   exit 0 = 有輸出就包成 context;2 = 只送 stderr(夾帶 GOVERNANCE_INTEGRITY 時改 70);70 與其他值 = 量具失效。
governance_hook_finalize_context() {
  _hook_rc=$?
  local label="$1" envelope="${2:-warning}"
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
        printf 'GOVERNANCE_INTEGRITY: %s %s envelope encoding failed\n' "$label" "$envelope" >&2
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
        printf '%s hook blocked without diagnostic\n' "$label" >&2
      fi
      exit 2
      ;;
    70)
      if [ -n "$_hook_output" ]; then
        printf '%s\n' "$_hook_output" >&2
      else
        printf 'GOVERNANCE_INTEGRITY: %s failed without diagnostic\n' "$label" >&2
      fi
      exit 70
      ;;
    *)
      printf 'GOVERNANCE_INTEGRITY: %s undefined exit code %s\n' "$label" "$_hook_rc" >&2
      [ -n "$_hook_output" ] && printf '%s\n' "$_hook_output" >&2
      exit 70
      ;;
  esac
}

governance_hook_require_commands() {
  local command_name
  for command_name in "$@"; do
    command -v "$command_name" >/dev/null 2>&1 \
      || governance_hook_integrity_fail "required hook command is unavailable:${command_name}"
  done
}

# MultiEdit 直接送進來時只有 edits[](沒有 new_string、也沒有 content):寫入的文字 = 每筆 new_string 用換行接起來。
# 正式入口(scripts/run-provider-hook.mjs、fork/launchers/product-hook-dispatch-runtime.mjs)會先接好放進 content / new_string,
# 這一條接的是沒經過入口直接呼叫的情形 —— 以前讀成空字串,整支不判就放行(2026-12-22)。
# 唯一一份:自己用 jq 讀寫入內容的 hook 也接這個字串,不另外寫。
GOVERNANCE_JQ_EDITS_TEXT='([.tool_input.edits[]? | .new_string? | strings] | join("\n"))'

# 「寫完的樣子」只在這裡算(2026-12-23)。以前幾支 hook 各自把 old_string 換成 new_string,有三支只換第一處、不認 replace_all:
# 一次全部取代時,第二處以後的違規看不到就放行。
#   正式入口(registrations.json inputContract = proposed-text-v1):GOVERNANCE_WRITE_STATE_TRUST=runner-v1,tool_input 只有 file_path 與
#     governance_write_state(入口算好的整份檔),沒有 content / old_string → 直接用那一份。
#   直接呼叫(測試、手動):Write = content;Edit / MultiEdit = 磁碟檔逐筆套上改動。
# governance_after_image <text|event>:text = 印出寫完的整份檔;event = 印出等值的整份 Write(content = 寫完的樣子)。
#   exit 3 = 拼不出來(old_string 不在檔裡);4 = 入口交來的那一份缺了、壞了或是別的檔;5 = 這次是刪檔。
GOVERNANCE_AFTER_IMAGE_PY='
import json, os, sys
event = json.loads(sys.stdin.buffer.read())
mode, trust = sys.argv[1], sys.argv[2]
tool, tool_input = event.get("tool_name") or "", event.get("tool_input") or {}
path = tool_input.get("file_path") or ""
def out(text):
    if mode == "event":
        print(json.dumps(dict(event, tool_name="Write", tool_input={"file_path": path, "content": text})))
    else:
        sys.stdout.buffer.write(text.encode("utf-8", "surrogatepass"))
    sys.exit(0)
if trust == "runner-v1":
    state = tool_input.get("governance_write_state")
    if not isinstance(state, dict) or state.get("schemaVersion") != 1 or not isinstance(state.get("path"), str) or not state["path"]:
        sys.exit(4)
    if path != state["path"] and not path.endswith("/" + state["path"]):
        sys.exit(4)
    if state.get("kind") == "deleted" and "content" not in state:
        sys.exit(5)
    if state.get("kind") != "text" or not isinstance(state.get("content"), str):
        sys.exit(4)
    out(state["content"])
if trust not in ("", "unavailable"):
    sys.exit(4)
if tool == "Write" and isinstance(tool_input.get("content"), str):
    out(tool_input["content"])
edits = tool_input.get("edits") if isinstance(tool_input.get("edits"), list) else []
if not edits:
    new = tool_input.get("new_string")
    edits = [dict(tool_input, new_string=new if isinstance(new, str) else tool_input.get("content"))]
if not os.path.isfile(path):
    sys.exit(3)
with open(path, "rb") as handle:
    text = handle.read().decode("utf-8", "replace")
for edit in edits:
    old, new = (edit.get("old_string"), edit.get("new_string")) if isinstance(edit, dict) else (None, None)
    if not isinstance(old, str) or not old or not isinstance(new, str) or old not in text:
        sys.exit(3)
    text = text.replace(old, new) if edit.get("replace_all") is True else text.replace(old, new, 1)
out(text)
'
governance_after_image() { python3 -I -S -c "$GOVERNANCE_AFTER_IMAGE_PY" "$1" "${GOVERNANCE_WRITE_STATE_TRUST:-}" <<<"$INPUT"; }
# 把 $INPUT 換成等值的整份 Write(content = 寫完的樣子),後面照「整份寫入、跟磁碟原檔比」判。拼不出來 → $INPUT 不動,由 hook 退回只看片段;
# 刪檔 → 沒有寫完的樣子,exit 0;入口交來的壞了 → exit 70。
governance_hook_use_after_image() {
  local shaped rc=0
  shaped=$(governance_after_image event) || rc=$?
  case "$rc" in
    0) INPUT="$shaped" ;;
    3) ;;
    5) exit 0 ;;
    *) governance_hook_integrity_fail 'proposed write state is missing, malformed or for another path' ;;
  esac
}

governance_hook_load_input() {
  governance_hook_require_commands cat jq
  if ! INPUT=$(cat); then
    governance_hook_integrity_fail 'hook input could not be read'
  fi
  local valid='
    length == 1
    and (
    .[0]
    | type == "object"
    and ([.. | strings | select(contains("\u0000"))] | length == 0)
    and ((.tool_name? // "") | type == "string")
    and ((.tool? // "") | type == "string")
    and ((.hook_event_name? // "") | type == "string")
    and ((.event? // "") | type == "string")
    and ((.transcript_path? // "") | type == "string")
    and ((.file_path? // "") | type == "string")
    and ((.path? // "") | type == "string")
    and (
      .changed_paths? == null
      or (.changed_paths | type == "array" and all(.[]; type == "string"))
    )
    and ((.tool_input? // {}) | type == "object")
    and (
      (.tool_input? // {}) as $tool
      | [
          $tool.file_path?,
          $tool.path?,
          $tool.notebook_path?,
          $tool.content?,
          $tool.new_string?,
          $tool.old_string?,
          $tool.command?,
          $tool.prompt?,
          $tool.script?,
          $tool.skill?,
          $tool.args?
        ]
      | all(. == null or type == "string")
    )
    and (
      (.tool_input.changed_paths? == null)
      or (.tool_input.changed_paths | type == "array" and all(.[]; type == "string"))
    )
    and (
      (.tool_input.edits? == null)
      or (
        .tool_input.edits
        | type == "array"
        and all(.[];
          type == "object"
          and ([.file_path?, .path?, .content?, .new_string?]
            | all(. == null or type == "string"))
        )
      )
    )
    )
  '
  # BL-626: extract common fields during the same full validation pass. INPUT is unchanged.
  # The projection is fixed by the calling hook, never supplied by the input.
  local key='.tool_name' file_path='.tool_input.file_path' body_expr='""'
  case "${1-}" in
    '')
      printf '%s' "$INPUT" | jq -s -e "$valid" >/dev/null 2>&1 \
        || governance_hook_integrity_fail 'invalid input envelope'
      return 0 ;;
    event-path)
      key='.hook_event_name // .event'
      file_path+=' // .file_path // .path' ;;
    metadata|metadata-notebook) ;;
    # Empty strings are intentional. Edit-aware checks prefer new_string, while
    # content checks preserve the opposite precedence. Both fall back to edits[]
    # (GOVERNANCE_JQ_EDITS_TEXT) when the event carries neither field.
    write|write-notebook) body_expr=".tool_input.new_string // .tool_input.content // $GOVERNANCE_JQ_EDITS_TEXT" ;;
    content) body_expr=".tool_input.content // .tool_input.new_string // $GOVERNANCE_JQ_EDITS_TEXT" ;;
    *) governance_hook_integrity_fail 'invalid input projection' ;;
  esac
  case "$1" in
    write-notebook|metadata-notebook) file_path+=' // .tool_input.notebook_path' ;;
  esac

  # Keep raw event and transcript separate from the fallback aliases. Validation
  # rejects embedded NUL, and only a successful jq supplies the final delimiter.
  local projection="($key // \"\"), \"\\u0000\", ($file_path // \"\"), \"\\u0000\",
    (.hook_event_name // \"\"), \"\\u0000\", (.transcript_path // \"\"), \"\\u0000\", ($body_expr // \"\")"
  if ! {
    IFS= read -r -d '' HOOK_KEY && IFS= read -r -d '' HOOK_FILE &&
      IFS= read -r -d '' HOOK_EVENT && IFS= read -r -d '' HOOK_TRANSCRIPT &&
      IFS= read -r -d '' HOOK_CONTENT
  } < <(printf '%s' "$INPUT" | jq -sej "if ($valid) then .[0] | ($projection) else empty end" 2>/dev/null && printf '\0'); then
    governance_hook_integrity_fail 'invalid input envelope'
  fi
  # Match $(jq -r ...) trailing LF handling without forking for ordinary paths.
  if [[ "$HOOK_KEY" == *$'\n' ]]; then HOOK_KEY=$(printf '%s' "$HOOK_KEY"); fi
  if [[ "$HOOK_FILE" == *$'\n' ]]; then HOOK_FILE=$(printf '%s' "$HOOK_FILE"); fi
  if [[ "$HOOK_EVENT" == *$'\n' ]]; then HOOK_EVENT=$(printf '%s' "$HOOK_EVENT"); fi
  if [[ "$HOOK_TRANSCRIPT" == *$'\n' ]]; then HOOK_TRANSCRIPT=$(printf '%s' "$HOOK_TRANSCRIPT"); fi
  if [[ "$HOOK_CONTENT" == *$'\n' ]]; then HOOK_CONTENT=$(printf '%s' "$HOOK_CONTENT"); fi
  if [[ "$HOOK_CONTENT" =~ @[a-z][a-z0-9-]*-(ok|allow|skip|exempt|rationale|pair) ]]; then HOOK_CONTENT=$(governance_real_markers "$HOOK_CONTENT"); fi
}

# ── 豁免標記只認註解記號後面緊接的那一個(BL-289;與 BL-202 @ds-workaround 同一個判法)──────────────
# 放行(「有標記就跳過」)與計數(每檔額度、整個 app 額度、scripts/governance-check.mjs 的豁免清單)讀同一條正規式,兩邊不會不同步:
#   算標記:// /* {/* <!-- # 後面緊接的 @x-ok: / @x-allow: / @x-skip:、區塊註解續行(行首可有 *),以及同一處連著寫的第二個標記;
#   不算:說明文字、字串、正則裡提到的標記名稱 —— 以前整句寫進字串或說明就會放行,只提到名稱也會被計進額度。
# governance_real_markers <text>:原樣印回,只把不算的標記的 @ 換成空白(行號、欄位都不變)→ 各 hook 原本的比對式不用改。
#   字尾 = 現有會放行的全部家族(-ok / -allow / -skip / -exempt / -exempt-next / -rationale / -pair);加新家族時這裡一起加。
# 逐行判(寫入時常只有改到的片段,看不到整份檔的註解範圍):多行字串裡以 // 開頭的一行仍會算,寧可多放行、不誤擋。
# 正規式同一份給 perl(這裡)、python(_micro_geometry.sh 掃整個 app)、scripts/governance-check.mjs(逐字相同由 test_hook_integrity_classification.sh 守)。
GOVERNANCE_REAL_MARKER_RE='(?:[^"\x27\x60\\]|\\.|"(?:[^"\\]|\\.)*"|(?!(?<=[A-Za-z])\x27[A-Za-z])\x27(?:[^\x27\\]|\\.)*\x27|\x60(?:[^\x60\\]|\\.)*\x60|(?<=[A-Za-z])\x27(?=[A-Za-z])|"(?![^"]*")|\x27(?![^\x27]*\x27)|\x60(?![^\x60]*\x60)|\\$)*?(?:(?:(?<![^\s{}\[\];,()>0-9])(?:/\*+|//+|<!--|#)|(?<![^\n])[ \t]*\**)[ \t]*((?:@[a-z][a-z0-9-]*[ \t]+)*@[a-z][a-z0-9-]*))'
export GOVERNANCE_REAL_MARKER_RE
# 上面那條正規式的 python 讀法,唯一一份:hook 內嵌的 python 用 exec(os.environ["GOVERNANCE_REAL_MARKER_PY"]) 取用
#(自己 import os、re;沒載入本檔 = 量不到,照錯誤退出)。
#   real_marker_starts(line) → 這一行真標記的 @ 位置集合;has_marker(line, marker) → 這一行有沒有真的寫了 marker(例 "@x-allow:")。
GOVERNANCE_REAL_MARKER_PY='
_real_marker_re = re.compile(os.environ["GOVERNANCE_REAL_MARKER_RE"])
def real_marker_starts(line):
    starts, at = set(), 0
    while True:
        match = _real_marker_re.match(line, at)
        if not match:
            return starts
        starts.update(match.start(1) + mark.start() for mark in re.finditer("@", match.group(1)))
        at = match.end()
def has_marker(line, marker):
    return marker in line and any(line.startswith(marker, at) for at in real_marker_starts(line))
'
export GOVERNANCE_REAL_MARKER_PY
governance_real_markers() {
  [[ "$1" =~ @[a-z][a-z0-9-]*-(ok|allow|skip|exempt|rationale|pair) ]] || { printf '%s' "$1"; return 0; }
  printf '%s' "$1" | perl -ne '
    BEGIN { $real = qr/$ENV{GOVERNANCE_REAL_MARKER_RE}/ }
    my %keep;
    while (/\G$real/gc) { my ($at, $marks) = ($-[1], $1); $keep{$at + $-[0]} = 1 while $marks =~ /@/g }
    s{@(?=(?:[a-z][a-z0-9]*-)+(?:ok|allow|skip|exempt(?:-next)?|rationale|pair)(?![\w-]))}{ $keep{$-[0]} ? "@" : " " }ge;
    print;
  ' || governance_hook_integrity_fail 'exemption marker scan failed'
}

# governance_spec_head_allows <規格全文> <標記名,不含 @>:檔頭(第一個 `## ` 標題之前)有這個真標記、冒號後有理由 → 回 0。
# 規格的整檔豁免只有這一種寫法,幾支 hook 共用這一份(以前各抄一份 awk,其中兩份讀的是沒過濾的原文)。
governance_spec_head_allows() {
  local text
  text=$(governance_real_markers "$1") || exit 70
  awk -v re="@$2:[ \t]*[^ \t>*-]" '/^## / { body = 1 } !body && $0 ~ re { found = 1 } END { exit(found ? 0 : 1) }' <<<"$text"
}

# governance_marker_view <text> [沒有 @ 的標記名…]:同 governance_real_markers;給了名字(`any-allow` 這種沒有 @ 的家族)就先在它前面補 @ 再判,
# 比對端一律找 `@<名字>:`。只供「這一行有沒有真標記」用,欄位會位移、行號不變。
governance_marker_view() {
  local text="$1" name; shift
  for name in "$@"; do
    [[ "$text" != *"$name:"* ]] || text=$(printf '%s' "$text" | MARKER_NAME="$name" perl -pe 's/(?<![\w@-])(?=\Q$ENV{MARKER_NAME}\E:)/@/g') \
      || governance_hook_integrity_fail 'bare exemption marker scan failed'
  done
  governance_real_markers "$text"
}

# 一般路徑的捷徑(BL-626:寫入檢查幾乎每次都是這種路徑,不必為它開一支 python):root 是絕對路徑的真資料夾、
# target 字面上在它底下、兩者都沒有 . / .. / 空段 / 換行,而且從 root 起每一段都不是連結 → 回 0。
# 此時下面兩份 python(governance_hook_project_file_path、_provider_paths.sh 的 governance_project_relative_path)
# 的答案就是 target 本身 / 去掉 root 的那一段。任一條不成立 → 回 1,由 python 照舊判。
governance_plain_path_below() {
  local root="$1" target="$2" rest cursor
  case "$root" in /*) ;; *) return 1 ;; esac
  case "$root/$target" in *$'\n'*) return 1 ;; esac
  case "$root/" in *//*|*/./*|*/../*) return 1 ;; esac
  case "$target/" in *//*|*/./*|*/../*) return 1 ;; esac
  case "$target" in "$root"/?*) ;; *) return 1 ;; esac
  [ -d "$root" ] && [ ! -L "$root" ] || return 1
  rest="${target#"$root"/}"
  cursor="$root"
  while [ -n "$rest" ]; do
    cursor="$cursor/${rest%%/*}"
    [ ! -L "$cursor" ] || return 1
    case "$rest" in */*) rest="${rest#*/}" ;; *) rest='' ;; esac
  done
}

governance_hook_project_file_path() {
  local raw_path="$1"
  local project_root="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
  if governance_plain_path_below "$project_root" "$raw_path"; then
    printf '%s\n' "$raw_path"
    return 0
  fi
  governance_hook_require_commands python3
  python3 -S - "$project_root" "$raw_path" <<'PY'
import os
import sys

root_input = os.path.abspath(sys.argv[1])
raw = sys.argv[2]
if not os.path.isdir(root_input):
    raise SystemExit(2)
root = os.path.realpath(root_input)
target = os.path.abspath(raw if os.path.isabs(raw) else os.path.join(root, raw))
real_target = os.path.realpath(target)
try:
    if os.path.commonpath([root, real_target]) != root:
        raise ValueError("outside project")
except ValueError:
    raise SystemExit(2)

# Preserve the caller's spelling when it is lexically below the configured root. This permits
# macOS's /var -> /private/var system alias above the project while still detecting every symlink
# at or below the project root. A physically equivalent alternate spelling falls back to real paths.
relative = os.path.relpath(target, root_input)
if relative == os.pardir or relative.startswith(os.pardir + os.sep):
    traversal_root = root
    relative = os.path.relpath(real_target, root)
else:
    traversal_root = root_input

cursor = traversal_root
if os.path.islink(cursor):
    raise SystemExit(2)
if relative != ".":
    for segment in relative.split(os.sep):
        cursor = os.path.join(cursor, segment)
        if not os.path.lexists(cursor):
            break
        if os.path.islink(cursor):
            raise SystemExit(2)
print(target)
PY
}

governance_hook_grep_q() {
  local failure_message="$1"
  local text="$2"
  shift 2
  local grep_rc
  if grep "$@" <<< "$text" >/dev/null 2>&1; then
    grep_rc=0
  else
    grep_rc=$?
  fi
  case "$grep_rc" in
    0|1) return "$grep_rc" ;;
    *) governance_hook_integrity_fail "$failure_message" ;;
  esac
}

governance_hook_grep_capture() {
  local output_name="$1"
  local failure_message="$2"
  local text="$3"
  shift 3
  local grep_output grep_rc
  if grep_output=$(grep "$@" <<< "$text" 2>/dev/null); then
    grep_rc=0
  else
    grep_rc=$?
  fi
  case "$grep_rc" in
    0|1) ;;
    *) governance_hook_integrity_fail "$failure_message" ;;
  esac
  printf -v "$output_name" '%s' "$grep_output"
}
