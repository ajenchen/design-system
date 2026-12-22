#!/usr/bin/env bash
# Targeted regression coverage for the reserved infrastructure result:
# policy violations stay exit 2; malformed transport, unreadable authority, and parser faults use
# stderr marker GOVERNANCE_INTEGRITY plus exit 70.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK_DIR="$SCRIPT_DIR/.."
REPO_ROOT=$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)
TMP_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_ROOT:-}" ] && [ -d "$TMP_ROOT" ] || { echo "❌ mktemp -d failed(TMP_ROOT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_ROOT"' EXIT

PASS=0
FAIL=0

expect_integrity() {
  local name="$1" payload="$2"
  shift 2
  local stdout_file stderr_file rc stderr_text
  stdout_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  stderr_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | "$@" >"$stdout_file" 2>"$stderr_file"
  rc=$?
  set -e
  stderr_text=$(cat "$stderr_file")
  if [ "$rc" -eq 70 ] && [ ! -s "$stdout_file" ] \
    && printf '%s' "$stderr_text" | grep -qF 'GOVERNANCE_INTEGRITY:'; then
    printf '  PASS  %s\n' "$name"
    PASS=$((PASS + 1))
  else
    printf '  FAIL  %s (rc=%s)\n' "$name" "$rc"
    printf '%s\n' "$stderr_text" | sed 's/^/    /'
    FAIL=$((FAIL + 1))
  fi
  rm -f "$stdout_file" "$stderr_file"
}

expect_silent() {
  local name="$1" payload="$2"
  shift 2
  local stdout_file stderr_file rc
  stdout_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  stderr_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | "$@" >"$stdout_file" 2>"$stderr_file"
  rc=$?
  set -e
  if [ "$rc" -eq 0 ] && [ ! -s "$stdout_file" ] && [ ! -s "$stderr_file" ]; then
    printf '  PASS  %s\n' "$name"
    PASS=$((PASS + 1))
  else
    printf '  FAIL  %s (rc=%s)\n' "$name" "$rc"
    sed 's/^/    stdout: /' "$stdout_file"
    sed 's/^/    stderr: /' "$stderr_file"
    FAIL=$((FAIL + 1))
  fi
  rm -f "$stdout_file" "$stderr_file"
}

echo '=== malformed canonical input envelopes ==='
for hook_name in \
  check_dynamic_tailwind_class.sh \
  check_substantive_edit_approval_preflight.sh \
  check_sidebar_avatar_canonical.sh \
  check_ds_anchor_preflight.sh \
  check_field_family_invariants.sh \
  check_story_invariants.sh \
  check_opacity_token_usage.sh \
  check_full_story_visual_interaction_sweep.sh \
  check_overlay_open_focus_escape_probe.sh \
  check_escape_marker_abuse.sh \
  check_tailwind_wildcard_in_docs.sh \
  check_consumer_code_quality.sh \
  check_layout_space_magic_numbers.sh \
  check_tabs_content_chrome_body_double_gap.sh
do
  expect_integrity "$hook_name malformed JSON → 70" '{' \
    env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" bash "$HOOK_DIR/$hook_name"
done
expect_integrity 'block_prototype_imports malformed JSON → 70' '{' \
  env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" python3 "$HOOK_DIR/block_prototype_imports.py"
expect_integrity 'multiple JSON documents are not one envelope → 70' $'{}\n{}' \
  env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" bash "$HOOK_DIR/check_dynamic_tailwind_class.sh"
expect_integrity 'NUL-bearing strings are rejected before shell extraction → 70' \
  '{"tool_name":"Write","tool_input":{"file_path":"apps/demo/src/App.tsx\u0000escape"}}' \
  env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" bash "$HOOK_DIR/check_dynamic_tailwind_class.sh"

# BL-626: one pass through the complete envelope, including aliases we do not project.
# The Write projection intentionally prefers a present empty new_string to content.
projection_check='
  source "$1" || exit 1
  governance_hook_load_input "$2"
  [[ "$HOOK_KEY" == "$3" && "$HOOK_FILE" == "$4" && "$HOOK_CONTENT" == "$5" ]]
'
expect_silent 'write projection preserves escaped content, multiline text and alias precedence' \
  '{"tool_name":"Edit","tool_input":{"file_path":"apps/a b/文件.tsx","new_string":"  \\x\n\t2\n\n","content":"wrong"}}' \
  bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" write Edit 'apps/a b/文件.tsx' $'  \\x\n\t2'
expect_silent 'empty new_string does not fall back to content' \
  '{"tool_name":"Write","tool_input":{"file_path":"x.md","new_string":"","content":"wrong"}}' \
  bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" write Write x.md ''
expect_silent 'quality projection preserves fallback event and path' \
  '{"event":"PostToolUse","path":"x.md","tool_input":{"content":"not projected"}}' \
  bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" event-path PostToolUse x.md ''
expect_silent 'only the notebook-aware projection falls back to notebook_path' \
  '{"tool_name":"MultiEdit","tool_input":{"notebook_path":"apps/報表 A.tsx","new_string":"gap-4","content":"ignored"}}' \
  bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" write-notebook MultiEdit 'apps/報表 A.tsx' gap-4
expect_silent 'a present empty path wins over notebook_path' \
  '{"tool_name":"Write","tool_input":{"file_path":"","notebook_path":"ignored","content":"gap-4"}}' \
  bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" write-notebook Write '' gap-4
expect_silent 'ordinary write still ignores notebook-only paths' \
  '{"tool_name":"Write","tool_input":{"notebook_path":"ignored","content":"gap-4"}}' \
  bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" write Write '' gap-4
# The shared projection must not reinterpret provider-specific aliases or reorder edits.
metadata_check='
  source "$1" || exit 1
  governance_hook_load_input "$2"
  [[ "$HOOK_KEY" == "$3" && "$HOOK_FILE" == "$4" && "$HOOK_CONTENT" == "$5" &&
     "$HOOK_EVENT" == "$6" && "$HOOK_TRANSCRIPT" == "$7" ]]
'
expect_silent 'metadata preserves raw event and transcript with jq trailing-LF semantics' \
  '{"tool_name":"Edit\n","hook_event_name":"PreToolUse\n","transcript_path":" 名 稱\t\n","tool_input":{"file_path":" a\nb.tsx\n","content":"ignored"}}' \
  bash -c "$metadata_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" metadata Edit $' a\nb.tsx' '' PreToolUse $' 名 稱\t'
expect_silent 'metadata-notebook resolves notebook only, not event/path aliases or content' \
  '{"event":"PostToolUse","path":"wrong","tool_name":"Write","tool_input":{"notebook_path":"x.ipynb","content":"unused"}}' \
  bash -c "$metadata_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" metadata-notebook Write x.ipynb '' '' ''
expect_silent 'content preserves present empty content even if new_string is set' \
  '{"tool_name":"Write","tool_input":{"notebook_path":"wrong","content":"","new_string":"wrong"}}' \
  bash -c "$metadata_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" content Write '' '' '' ''
expect_silent 'content falls back to new_string, preserves spaces and ignores edits' \
  '{"tool_name":"Edit","tool_input":{"file_path":"file.tsx","new_string":"  123\n  \n","edits":[{"new_string":"other"}]}}' \
  bash -c "$metadata_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" content Edit file.tsx $'  123\n  ' '' ''
for mode in write write-notebook event-path metadata metadata-notebook content; do
  expect_integrity "$mode projection rejects malformed nested alias" \
    '{"tool_input":{"file_path":"x.ts","edits":[{"new_string":7}]}}' \
    bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" "$mode" '' '' ''
  expect_integrity "$mode projection rejects embedded NUL before splitting" \
    '{"tool_name":"Write","tool_input":{"content":"x\u0000y"}}' \
    bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" "$mode" '' '' ''
done

POISON_BIN="$TMP_ROOT/poison-bin"
mkdir -p "$POISON_BIN"
printf '#!/bin/sh\nexit 2\n' > "$POISON_BIN/grep"
chmod +x "$POISON_BIN/grep"
LAYOUT_POISON_PAYLOAD=$(jq -nc \
  '{hook_event_name:"PostToolUse",tool_name:"Write",tool_input:{file_path:"apps/demo/src/App.tsx",content:"<div className=\"p-4\" />"}}')
expect_integrity 'layout matcher command failure → 70' "$LAYOUT_POISON_PAYLOAD" \
  env PATH="$POISON_BIN:$PATH" GOVERNANCE_PROJECT_DIR="$REPO_ROOT" \
  bash "$HOOK_DIR/check_layout_space_magic_numbers.sh"
TABS_POISON_PAYLOAD=$(jq -nc \
  '{hook_event_name:"PostToolUse",tool_name:"Edit",tool_input:{file_path:"apps/demo/src/App.tsx"}}')
expect_integrity 'tabs matcher command failure → 70' "$TABS_POISON_PAYLOAD" \
  env PATH="$POISON_BIN:$PATH" GOVERNANCE_PROJECT_DIR="$REPO_ROOT" \
  bash "$HOOK_DIR/check_tabs_content_chrome_body_double_gap.sh"

echo '=== authority, transcript, report, and read failures ==='
FIELD_REAL="$TMP_ROOT/field-real.tsx"
FIELD_LINK="$TMP_ROOT/field-link.tsx"
printf 'export const x = 1\n' > "$FIELD_REAL"
ln -s "$FIELD_REAL" "$FIELD_LINK"
FIELD_PAYLOAD=$(jq -nc --arg p "$FIELD_LINK" \
  '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:$p,content:"export const x = 2"}}')
expect_integrity 'field-family symlink target → 70' "$FIELD_PAYLOAD" \
  bash "$HOOK_DIR/check_field_family_invariants.sh"

MALFORMED_TRANSCRIPT="$TMP_ROOT/malformed.jsonl"
printf '{broken\n' > "$MALFORMED_TRANSCRIPT"
ANCHOR_PAYLOAD=$(jq -nc --arg t "$MALFORMED_TRANSCRIPT" \
  '{hook_event_name:"PreToolUse",tool_name:"Write",transcript_path:$t,tool_input:{file_path:"/repo/apps/demo/src/App.tsx",content:"export const App = () => <Sidebar />"}}')
expect_integrity 'DS-anchor malformed transcript → 70' "$ANCHOR_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" bash "$HOOK_DIR/check_ds_anchor_preflight.sh"

APPROVAL_PAYLOAD=$(jq -nc --arg t "$MALFORMED_TRANSCRIPT" \
  '{hook_event_name:"PreToolUse",tool_name:"Edit",transcript_path:$t,tool_input:{file_path:"packages/design-system/src/components/Button/button.tsx",new_string:"export const x = 1"}}')
expect_integrity 'approval malformed transcript → 70' "$APPROVAL_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" bash "$HOOK_DIR/check_substantive_edit_approval_preflight.sh"

MISSING_TABS="$TMP_ROOT/apps/demo/src/Missing.tsx"
TABS_PAYLOAD=$(jq -nc --arg p "$MISSING_TABS" \
  '{hook_event_name:"PostToolUse",tool_name:"Edit",tool_input:{file_path:$p}}')
expect_integrity 'tabs PostToolUse missing target → 70' "$TABS_PAYLOAD" \
  bash "$HOOK_DIR/check_tabs_content_chrome_body_double_gap.sh"

CORPUS_BAD_TOKEN="$TMP_ROOT/corpus-token"
mkdir -p "$CORPUS_BAD_TOKEN/packages/design-system/src/tokens"
printf '{broken\n' > "$CORPUS_BAD_TOKEN/packages/design-system/src/tokens/utility-registry.json"
TOKEN_PAYLOAD=$(jq -nc \
  '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:"packages/design-system/src/components/Foo/foo.tsx",content:"className=\"opacity-30\""}}')
expect_integrity 'malformed canonical utility registry → 70' "$TOKEN_PAYLOAD" \
  env GOVERNANCE_CORPUS_ROOT="$CORPUS_BAD_TOKEN" GOVERNANCE_PROJECT_DIR="$REPO_ROOT" \
  bash "$HOOK_DIR/check_opacity_token_usage.sh"

CORPUS_BAD_STORY="$TMP_ROOT/corpus-story"
mkdir -p "$CORPUS_BAD_STORY/packages/governance/canonical"
mkdir -p "$CORPUS_BAD_STORY/packages/design-system/ds-canonical/references"
cp "$REPO_ROOT/packages/governance/canonical/providers.json" \
  "$CORPUS_BAD_STORY/packages/governance/canonical/providers.json"
jq '
  .components.Sidebar.antiPatterns[0].regex = "("
' "$REPO_ROOT/packages/design-system/ds-canonical/references/story-baseline-registry.json" \
  > "$CORPUS_BAD_STORY/packages/design-system/ds-canonical/references/story-baseline-registry.json"
STORY_PAYLOAD=$(jq -nc \
  '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:"packages/design-system/src/components/AppShell/bad.stories.tsx",content:"// @story-baseline: Sidebar#IconCollapse\nexport const X = () => <Sidebar><SidebarHeader><span>x</span></SidebarHeader></Sidebar>"}}')
expect_integrity 'R8 invalid registry regex → 70' "$STORY_PAYLOAD" \
  env GOVERNANCE_CORPUS_ROOT="$CORPUS_BAD_STORY" GOVERNANCE_PROJECT_DIR="$REPO_ROOT" \
  GOVERNANCE_PROVIDER=codex bash "$HOOK_DIR/check_story_invariants.sh"

CONSUMER_PROJECT="$TMP_ROOT/consumer-project"
CONSUMER_FILE="$CONSUMER_PROJECT/apps/demo/src/App.tsx"
mkdir -p "$(dirname "$CONSUMER_FILE")"
mkdir -p "$CONSUMER_PROJECT/node_modules/@qijenchen/design-system/src/tokens"
printf 'export const App = () => <div />\n' > "$CONSUMER_FILE"
printf '{broken\n' \
  > "$CONSUMER_PROJECT/node_modules/@qijenchen/design-system/src/tokens/utility-registry.json"
CONSUMER_PAYLOAD=$(jq -nc --arg p "$CONSUMER_FILE" \
  '{hook_event_name:"PostToolUse",tool_name:"Write",tool_input:{file_path:$p}}')
expect_silent 'consumer-quality ignores malformed mutable installed registry' "$CONSUMER_PAYLOAD" \
  env GOVERNANCE_CORPUS_ROOT="$REPO_ROOT" GOVERNANCE_PROJECT_DIR="$CONSUMER_PROJECT" \
  bash "$HOOK_DIR/check_consumer_code_quality.sh"
expect_integrity 'consumer-quality malformed authenticated registry → 70' "$CONSUMER_PAYLOAD" \
  env GOVERNANCE_CORPUS_ROOT="$CORPUS_BAD_TOKEN" GOVERNANCE_PROJECT_DIR="$CONSUMER_PROJECT" \
  bash "$HOOK_DIR/check_consumer_code_quality.sh"

OUTSIDE_PROJECT="$TMP_ROOT/outside-project"
BOUNDARY_PROJECT="$TMP_ROOT/boundary-project"
OUTSIDE_FILE="$OUTSIDE_PROJECT/apps/demo/src/App.tsx"
mkdir -p "$(dirname "$OUTSIDE_FILE")" "$BOUNDARY_PROJECT"
printf 'export const bad: any = 1\n' > "$OUTSIDE_FILE"
OUTSIDE_PAYLOAD=$(jq -nc --arg p "$OUTSIDE_FILE" \
  '{hook_event_name:"PostToolUse",tool_name:"Write",tool_input:{file_path:$p}}')
expect_integrity 'consumer-quality outside-project target → 70' "$OUTSIDE_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$BOUNDARY_PROJECT" bash "$HOOK_DIR/check_consumer_code_quality.sh"

SYMLINK_PROJECT="$TMP_ROOT/symlink-project"
SYMLINK_OUTSIDE="$TMP_ROOT/symlink-outside"
mkdir -p "$SYMLINK_PROJECT" "$SYMLINK_OUTSIDE/demo/src"
printf 'export const x = 1\n' > "$SYMLINK_OUTSIDE/demo/src/App.tsx"
ln -s "$SYMLINK_OUTSIDE" "$SYMLINK_PROJECT/apps"
SYMLINK_FILE="$SYMLINK_PROJECT/apps/demo/src/App.tsx"
FIELD_SYMLINK_PAYLOAD=$(jq -nc --arg p "$SYMLINK_FILE" \
  '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:$p,content:"export const x = 2"}}')
expect_integrity 'field-family ancestor symlink target → 70' "$FIELD_SYMLINK_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$SYMLINK_PROJECT" bash "$HOOK_DIR/check_field_family_invariants.sh"
TABS_SYMLINK_PAYLOAD=$(jq -nc --arg p "$SYMLINK_FILE" \
  '{hook_event_name:"PostToolUse",tool_name:"Edit",tool_input:{file_path:$p}}')
expect_integrity 'tabs-body ancestor symlink target → 70' "$TABS_SYMLINK_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$SYMLINK_PROJECT" bash "$HOOK_DIR/check_tabs_content_chrome_body_double_gap.sh"

MANIFEST_PROJECT="$TMP_ROOT/manifest-project"
mkdir -p "$MANIFEST_PROJECT/packages/design-system"
printf '{}\n' > "$MANIFEST_PROJECT/packages/design-system/ds-story-manifest.json"
REPORT_PAYLOAD=$(jq -nc \
  '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:"/tmp/audit-report.json",content:"{\"storyResults\":[]}"}}')
expect_integrity 'invalid full-story manifest → 70' "$REPORT_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$MANIFEST_PROJECT" \
  bash "$HOOK_DIR/check_full_story_visual_interaction_sweep.sh"

NO_APPS_PROJECT="$TMP_ROOT/no-apps-project"
mkdir -p "$NO_APPS_PROJECT"
ESCAPE_PAYLOAD=$(jq -nc \
  '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:"/repo/apps/demo/src/App.tsx",content:"// @ds-misuse-allow: documented exception"}}')
expect_integrity 'escape-marker unavailable repository scan root → 70' "$ESCAPE_PAYLOAD" \
  env GOVERNANCE_PROJECT_DIR="$NO_APPS_PROJECT" bash "$HOOK_DIR/check_escape_marker_abuse.sh"

# ── 豁免標記只認註解記號後面緊接的那一個(BL-289)────────────────────────────────
# 一張判定表給放行端(governance_real_markers)與計數端(_micro_geometry.sh countable_markers)各跑一次,兩面都要對;
# scripts/governance-check.mjs 的豁免清單用的正規式必須與放行端逐字相同。1 = 算標記,0 = 只是提到。
REAL_MARKER_CASES=$(cat <<'CASES'
1|// @x-ok: 理由
1|  {/* @x-ok: 理由 */}
1|/* @x-allow: 理由 */
1| * @x-skip: 理由
1|@x-ok: 區塊註解續行
1|<!-- @x-allow: 理由 -->
1|foo() // @x-ok: 理由
1|foo()// @x-ok: 理由
1|}// @x-ok: 理由
1|const a = 12// @x-ok: 理由
1|const s = 'it\'s'; // @x-ok: 理由
1|<p>Don't</p> {/* @x-ok: 理由 */}
1|`; // @x-ok: 理由
1|{/* @anatomy-exempt-next  @x-ok: 理由 */}
1|const u = 'https://a.b/c' // @x-ok: 理由
1|<A a="b" /> {/* @x-ok: it's "fine" */}
1|# @x-allow: 理由
0|// 這裡不標 @x-ok: 理由
0|const m = '加上 // @x-ok: 理由'
0|const m = "@x-ok: 理由"
0|const m = `// @x-ok: 理由`
0|const re = /@x-ok:/
0|<p>寫 @x-ok: 理由 就放行</p>
0| * 請在該行加 `@x-ok: 理由`
0|說明:`<!-- @x-ok: 理由 -->` 這樣寫
1|<B /> {/* @x-ok: 甲 */} <C /> {/* @x-ok: 乙 */}
CASES
)
marker_table() { # <名稱> <判定函式:印出還算標記的 @x-* 個數,全部都算才回 0>
  local name="$1" judge="$2" wrong='' line want text
  while IFS= read -r line; do
    want=${line%%|*}; text=${line#*|}
    if "$judge" "$text"; then [ "$want" = 1 ] || wrong="$wrong
    不該算:$text"
    else [ "$want" = 0 ] || wrong="$wrong
    該算:$text"; fi
  done <<< "$REAL_MARKER_CASES"
  if [ -z "$wrong" ]; then printf '  PASS  %s\n' "$name"; PASS=$((PASS + 1))
  else printf '  FAIL  %s%s\n' "$name" "$wrong"; FAIL=$((FAIL + 1)); fi
}
marker_count() { grep -oE '@x-(ok|allow|skip)' <<< "$1" | wc -l; }
release_side() { [ "$(marker_count "$(source "$HOOK_DIR/lib/_hook_integrity.sh"; governance_real_markers "$1")")" -eq "$(marker_count "$1")" ]; }
# 計數端認的家族是 `-allow`,把表裡的三種字尾都換成它再數
count_side() {
  local text; text=$(sed -E 's/@x-(ok|allow|skip)/@x-allow/g' <<< "$1")
  [ "$(source "$HOOK_DIR/lib/_provider_paths.sh"; source "$HOOK_DIR/lib/_hook_integrity.sh"; source "$HOOK_DIR/lib/_micro_geometry.sh"
       governance_countable_escape_markers "$text" | grep -c '^@x-allow$')" -eq "$(marker_count "$text")" ]
}
# 不直接呼叫 governance_real_markers 的放行端也過同一張表(2026-12-22):
#   逐行放行 helper(lib/_added_lines.sh;token / overlay / 程式品質 / 欄位契約 / 全選 / 像素量測 / 選人器各支都走它),
#   內嵌 python 的 has_marker(datatable / wrapper schema / 掃整個 app 的計數),標記名沒有 @ 的家族(any-allow、overlay-handcraft-allow)。
drop_side() { # <一行> [標記 ERE]:命中被放行才回 0
  local file="$TMP_ROOT/marker-line.tsx" left
  printf '%s\n' "$1" > "$file"
  left=$(source "$HOOK_DIR/lib/_added_lines.sh"; governance_drop_escaped_hits "1:$1" "$file" "${2:-@x-(ok|allow|skip):[ \t]*[^ \t]}" same) || return 2
  [ -z "$left" ]
}
bare_drop_side() { drop_side "$(sed -E 's/@x-(ok|allow|skip)/x-allow/g' <<< "$1")" 'x-allow:[ \t]*[^ \t]'; }
python_side() {
  (source "$HOOK_DIR/lib/_hook_integrity.sh"; printf '%s' "$1" | python3 -c '
import os, re, sys
exec(os.environ["GOVERNANCE_REAL_MARKER_PY"])
line = sys.stdin.read()
sys.exit(0 if any(has_marker(line, f"@x-{kind}:") for kind in ("ok", "allow", "skip")) else 1)')
}
# 對照:原本的放行寫法(整行找得到就算)一定有列會錯 —— 表分得出好壞
old_side() { [ "$(marker_count "$1")" -gt 0 ]; }
marker_table '放行端:只認註解記號後面的標記' release_side
marker_table '計數端:同一張表、同一個答案' count_side
marker_table '逐行放行 helper:同一張表' drop_side
marker_table '標記名沒有 @ 的家族:同一張表' bare_drop_side
marker_table '內嵌 python 的 has_marker:同一張表' python_side
# 每支讀豁免標記的 hook 都要經過上面其中一種判法(放行寫法是直接找字的檔案在這裡點名);
# 讀對話或派工文字的四支與整檔找禁用字的不是程式碼註解,不在內
UNFILTERED=$(cd "$HOOK_DIR" && python3 - <<'PY'
import glob, re
NAME = re.compile(r"[a-z][a-z0-9-]*-(?:allow|ok|skip):")
NOT_CODE = re.compile(r"^\s*(?:#|//|\*|-|\d+\.)|echo|printf|VIOLATIONS\+=|豁免|Escape|Allow:|逃生")
FILTER = re.compile(r"governance_real_markers|governance_marker_view|governance_drop_escaped_hits|has_marker\(|HOOK_CONTENT|GOVERNANCE_REAL_MARKER")
CHAT = {"check_audit_sample_escape.sh", "check_codex_brief_invariants.sh", "check_codex_collab_5step.sh", "check_propose_discipline.sh"}
# 自己寫了等價判法的:檔頭逐行錨定(benchmark-citation.mjs)、呼叫端先過濾再餵(tsx-governance-analysis.mjs ← check_item_list_gap.sh)
OWN = {"lib/benchmark-citation.mjs", "lib/tsx-governance-analysis.mjs"}
for path in sorted(glob.glob("*.sh") + glob.glob("lib/*.sh") + glob.glob("lib/*.mjs")):
    text = open(path, encoding="utf-8").read()
    if path in CHAT or path in OWN or FILTER.search(text):
        continue
    if any(NAME.search(line) and not NOT_CODE.search(line) for line in text.split("\n")):
        print(path)
PY
)
if [ -z "$UNFILTERED" ]; then printf '  PASS  讀豁免標記的 hook 都經過共用判法\n'; PASS=$((PASS + 1))
else printf '  FAIL  這幾支直接找標記文字,沒經過共用判法:\n%s\n' "$UNFILTERED"; FAIL=$((FAIL + 1)); fi
if marker_table '對照' old_side | grep -q FAIL; then printf '  PASS  對照:整行找字的舊寫法過不了這張表\n'; PASS=$((PASS + 1))
else printf '  FAIL  對照:整行找字的舊寫法也全過,這張表分不出好壞\n'; FAIL=$((FAIL + 1)); fi
SHELL_MARKER_RE=$(sed -n "s/^GOVERNANCE_REAL_MARKER_RE='\(.*\)'\$/\1/p" "$HOOK_DIR/lib/_hook_integrity.sh")
if [ -n "$SHELL_MARKER_RE" ] && grep -qF "const REAL_MARKER = new RegExp(String.raw\`${SHELL_MARKER_RE}\`, 'y')" "$REPO_ROOT/scripts/governance-check.mjs"; then
  printf '  PASS  governance-check 的豁免清單用同一條正規式\n'; PASS=$((PASS + 1))
else printf '  FAIL  governance-check 的 REAL_MARKER 與 _hook_integrity.sh GOVERNANCE_REAL_MARKER_RE 不同字\n'; FAIL=$((FAIL + 1)); fi

echo
printf 'Results: %s PASS, %s FAIL\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
