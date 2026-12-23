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
    && grep -qF 'GOVERNANCE_INTEGRITY:' <<<"$stderr_text"; then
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
# 收尾函式住在共用檔:共用檔不見時也要說得出原因,不能只有一個 70
mkdir -p "$TMP_ROOT/no-lib"
for hook in $(grep -l 'governance_hook_finalize_context' "$HOOK_DIR"/*.sh); do
  cp "$hook" "$TMP_ROOT/no-lib/"
  expect_integrity "$(basename "$hook") 的共用檔不見 → 70 並印出原因" '{}' bash "$TMP_ROOT/no-lib/$(basename "$hook")"
done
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
expect_silent 'content falls back to new_string, preserves spaces and ignores edits when a field is present' \
  '{"tool_name":"Edit","tool_input":{"file_path":"file.tsx","new_string":"  123\n  \n","edits":[{"new_string":"other"}]}}' \
  bash -c "$metadata_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" content Edit file.tsx $'  123\n  ' '' ''
for mode in write write-notebook content; do
  expect_silent "$mode projection joins edits[] when MultiEdit carries neither field" \
    '{"tool_name":"MultiEdit","tool_input":{"file_path":"x.tsx","edits":[{"old_string":"a","new_string":"  1"},{"old_string":"b"},{"old_string":"c","new_string":"2\n"}]}}' \
    bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" "$mode" MultiEdit x.tsx $'  1\n2'
  expect_silent "$mode projection keeps a present empty field over edits[]" \
    '{"tool_name":"MultiEdit","tool_input":{"file_path":"x.tsx","content":"","edits":[{"new_string":"1"}]}}' \
    bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" "$mode" MultiEdit x.tsx ''
done
for mode in write write-notebook event-path metadata metadata-notebook content; do
  expect_integrity "$mode projection rejects malformed nested alias" \
    '{"tool_input":{"file_path":"x.ts","edits":[{"new_string":7}]}}' \
    bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" "$mode" '' '' ''
  expect_integrity "$mode projection rejects embedded NUL before splitting" \
    '{"tool_name":"Write","tool_input":{"content":"x\u0000y"}}' \
    bash -c "$projection_check" -- "$HOOK_DIR/lib/_hook_integrity.sh" "$mode" '' '' ''
done

echo '=== MultiEdit 只帶 edits[](沒有 new_string、沒有 content)照判 ==='
# 直接呼叫 hook 時(測試、deep-audit、沒經過 run-provider-hook 的 provider)MultiEdit 只有 edits[]。以前這幾支讀成空字串就放行;
# 第一筆是無害的改動、違規放在第二筆,只讀第一筆也過不了。
multiedit_blocks() {
  local hook="$1" event="$2" path="$3" text="$4" rc=0
  jq -nc --arg e "$event" --arg p "$path" --arg t "$text" \
    '{hook_event_name:$e,tool_name:"MultiEdit",tool_input:{file_path:$p,edits:[{old_string:"a",new_string:"b"},{old_string:"c",new_string:$t}]}}' \
    | env GOVERNANCE_PROJECT_DIR="$REPO_ROOT" bash "$HOOK_DIR/$hook" >/dev/null 2>&1 || rc=$?
  if [ "$rc" -eq 2 ]; then printf '  PASS  %s\n' "$hook"; PASS=$((PASS + 1))
  else printf '  FAIL  %s:違規放在 edits[] 裡沒擋(rc=%s)\n' "$hook" "$rc"; FAIL=$((FAIL + 1)); fi
}
multiedit_blocks check_consumer_app_invariants.sh PreToolUse /repo/apps/web/src/App.tsx 'export const R = () => <DS.RadioGroupItem value="a" />'
multiedit_blocks check_datatable_invariants.sh PreToolUse "$TMP_ROOT/apps/web/src/orders.tsx" "const columns = [{ accessorKey: 'name', size: 240 }]"
multiedit_blocks check_ds_anchor_preflight.sh PreToolUse /some/packages/design-system/src/components/Notice/notice.tsx 'export const Notice = () => <div><Button>Refund</Button></div>'
multiedit_blocks check_dynamic_tailwind_class.sh PreToolUse /repo/packages/design-system/src/components/Foo/foo.tsx 'const c = <div className={`bg-${tone}`} />'
multiedit_blocks check_escape_marker_abuse.sh PreToolUse /repo/apps/template/src/App.tsx '<span>{/* @cat-solid-ok: */}</span>'
multiedit_blocks check_layout_space_magic_numbers.sh PostToolUse /repo/apps/template/src/doc.css $'.row {\n  margin: 8px;\n}'
multiedit_blocks check_opacity_token_usage.sh PreToolUse /repo/packages/design-system/src/components/Foo/foo.tsx 'className="opacity-50"'
multiedit_blocks check_overlay_open_focus_escape_probe.sh PreToolUse "$TMP_ROOT/apps/web/src/Edit.stories.tsx" '<Popover><PopoverTrigger>開啟</PopoverTrigger></Popover>'
multiedit_blocks check_sidebar_avatar_canonical.sh PreToolUse /repo/apps/template/src/AppShell.tsx $'<DropdownMenuItem>\n  <Avatar size={20} alt="Alan" />\n</DropdownMenuItem>'
multiedit_blocks check_storybook_addon_packaging.sh PreToolUse /x/.storybook/addons/density/preset.ts 'const here = __filename'
multiedit_blocks check_storybook_addon_packaging.sh PreToolUse /x/.storybook/addons/density/manager.ts "import { panel } from './panel/view'"
multiedit_blocks check_wrapper_primitive_schema_drift.sh PreToolUse /repo/packages/design-system/src/components/Custom/custom.tsx 'export interface SelectMenuOption { value: string }'
multiedit_blocks check_tailwind_wildcard_in_docs.sh PreToolUse /repo/packages/design-system/ds-canonical/hooks/tests/test_other.sh 'x var(--elevation-''*)'
# 全 hook 不變式:自己用 jq 讀 new_string 的,同一支一定也讀 edits[]。
EDITS_BLIND=$(cd "$HOOK_DIR" && grep -lE '^[[:space:]]*([^#[:space:]].*)?tool_input\.new_string' ./*.sh lib/*.sh | while IFS= read -r file; do
  grep -qE '^[[:space:]]*([^#[:space:]].*)?(tool_input\.edits|GOVERNANCE_JQ_EDITS_TEXT)' "$file" || printf '%s ' "$file"
done)
if [ -z "$EDITS_BLIND" ]; then printf '  PASS  每支自己讀 new_string 的 hook 都讀 edits[]\n'; PASS=$((PASS + 1))
else printf '  FAIL  只讀 new_string、沒讀 edits[](MultiEdit 會讀成空字串):%s\n' "$EDITS_BLIND"; FAIL=$((FAIL + 1)); fi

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
# CI 閘這一側(scripts/lib/real-marker.mjs):正規式直接讀 _hook_integrity.sh 那一條,有 @、沒有 @ 的家族各跑一次
gate_side() { [ "$(marker_count "$(node "$TMP_ROOT/real-marker-cli.mjs" "$1")")" -eq "$(marker_count "$1")" ]; }
bare_gate_side() {
  local text; text=$(sed -E 's/@x-(ok|allow|skip)/x-allow/g' <<< "$1")
  [ "$(node "$TMP_ROOT/real-marker-cli.mjs" "$text" | grep -o 'x-allow' | wc -l)" -eq "$(grep -o 'x-allow' <<< "$text" | wc -l)" ]
}
printf 'import { realMarkers } from "%s"\nconsole.log(realMarkers(process.argv[2]))\n' \
  "file://$REPO_ROOT/scripts/lib/real-marker.mjs" > "$TMP_ROOT/real-marker-cli.mjs"
# 對照:原本的放行寫法(整行找得到就算)一定有列會錯 —— 表分得出好壞
old_side() { [ "$(marker_count "$1")" -gt 0 ]; }
marker_table '放行端:只認註解記號後面的標記' release_side
marker_table '計數端:同一張表、同一個答案' count_side
marker_table '逐行放行 helper:同一張表' drop_side
marker_table '標記名沒有 @ 的家族:同一張表' bare_drop_side
marker_table '內嵌 python 的 has_marker:同一張表' python_side
marker_table 'CI 閘的 realMarkers:同一張表' gate_side
marker_table 'CI 閘的 realMarkers:標記名沒有 @ 的家族' bare_gate_side
# 其他字尾也是豁免標記,判法同一張表(加新字尾:marker-read-sites.py 的 MARK 與 _hook_integrity.sh 一起加)
SUFFIXES=$(sed -n 's/^MARK = .*(?:allow|ok|skip|\(.*\))(?!.*/\1/p' "$SCRIPT_DIR/marker-read-sites.py" | sed 's/exempt(?:-next)?/exempt|exempt-next/' | tr '|' ' ')
suffix_side() { # <一行>:三種字尾換成 $SUFFIX 之後,真標記留著、提到的不留
  local text kept; text=$(sed -E "s/@x-(ok|allow|skip)/@x-$SUFFIX/g" <<< "$1")
  kept=$(source "$HOOK_DIR/lib/_hook_integrity.sh"; governance_real_markers "$text")
  [ "$(grep -o "@x-$SUFFIX" <<< "$kept" | wc -l)" -eq "$(grep -o "@x-$SUFFIX" <<< "$text" | wc -l)" ]
}
[ "$(wc -w <<< "$SUFFIXES")" -ge 4 ] || { printf '  FAIL  讀不到 marker-read-sites.py 的字尾清單(%s)\n' "$SUFFIXES"; FAIL=$((FAIL + 1)); }
for SUFFIX in $SUFFIXES; do marker_table "放行端:-$SUFFIX 家族同一張表" suffix_side; done
# 每一個讀取點都要追得到過濾過的文字(BL-289;逐點判,判法見 marker-read-sites.py 檔頭)。
# 改成逐點之前是「整支檔有沒有用過共用判法」:同一支檔裡重讀原始輸入或磁碟原檔的 8 處都沒抓到。
# CI 閘與換給產品的那幾支(scripts/)認同一批標記,一起點:只看 hook 時那一側 28 處直接對整行找字都沒人管。
read_sites() { python3 -I "$SCRIPT_DIR/marker-read-sites.py" "$1" "$2"; }
SITES=$(read_sites "$HOOK_DIR" "$REPO_ROOT"); SITES_RC=$?
SITES_BAD=$(sed '$d' <<< "$SITES"); SITES_N=$(tail -1 <<< "$SITES" | tr -dc '0-9')
if [ "$SITES_RC" -eq 0 ] && [ -z "$SITES_BAD" ] && [ "${SITES_N:-0}" -ge 130 ]; then
  printf '  PASS  讀豁免標記的 %s 處都經過共用判法\n' "$SITES_N"; PASS=$((PASS + 1))
else printf '  FAIL  這幾處找標記沒經過共用判法(讀取點 %s,rc %s):\n%s\n' "${SITES_N:-讀不到}" "$SITES_RC" "$SITES_BAD"; FAIL=$((FAIL + 1)); fi
# 對照:把一處的過濾拿掉(同一支檔裡別處照樣過濾)→ 剛好指名那一處
BROKEN="$TMP_ROOT/broken-hooks"
break_site() { # <名稱> <檔> <原文> <換成> <該指名的標記>
  rm -rf "$BROKEN"; mkdir -p "$BROKEN/lib"; cp "$HOOK_DIR"/*.sh "$BROKEN/"; cp "$HOOK_DIR"/lib/*.sh "$HOOK_DIR"/lib/*.mjs "$BROKEN/lib/"
  case "$2" in scripts/*) mkdir -p "$BROKEN/$(dirname "$2")"; cp "$REPO_ROOT/$2" "$BROKEN/$2" ;; esac
  local out; out=$(python3 -I - "$BROKEN/$2" "$3" "$4" <<'PY'
import sys
path, old, new = sys.argv[1:]
text = open(path, encoding="utf-8").read()
assert text.count(old) == 1, f"原文在 {path} 出現 {text.count(old)} 次"
open(path, "w", encoding="utf-8").write(text.replace(old, new))
PY
) && out=$(read_sites "$BROKEN" "$BROKEN" | sed '$d')
  if [ "$(grep -c . <<< "$out")" -eq 1 ] && [[ "$out" == "$2:"*"($5)" ]]; then printf '  PASS  對照:%s → 指名 %s\n' "$1" "${out%%:讀*}"; PASS=$((PASS + 1))
  else printf '  FAIL  對照:%s,印出「%s」\n' "$1" "$out"; FAIL=$((FAIL + 1)); fi
}
break_site '重讀原始輸入沒過濾' check_field_family_invariants.sh 'A2_SRC=$(governance_real_markers "$A2_SRC")' ':' '@fcg-wrapper-allow'
break_site '直接讀磁碟原檔的檔頭' lib/_code_quality.sh '<<<"$(governance_marker_view "$(head -20 "$FILE_PATH")" code-quality-allow)"' '<<<"$(head -20 "$FILE_PATH")"' '@code-quality-allow'
break_site '檔頭放行換回自己的 awk' check_spec_class_drift.sh 'governance_spec_head_allows "$(cat "$FILE_PATH")" spec-class-drift-allow' "awk '/@spec-class-drift-allow:/ { found = 1 } END { exit(found ? 0 : 1) }' < \"\$FILE_PATH\"" '@spec-class-drift-allow'
break_site '換給產品的那一支直接讀磁碟檔頭' scripts/fork-hook-overrides/check_story_invariants.sh '"$(governance_real_markers "$DISK_HEAD")"' '"$DISK_HEAD"' '@story-baseline-allow'
break_site 'CI 閘直接對整行找字' scripts/gates/static/status-color-invariant.mjs 'ESCAPE.test(realMarkers(line))' 'ESCAPE.test(line)' 'status-color-allow'
CATALOG_HEAD='if [ -f "$FILE" ] && grep -q '"'@consumer-catalog-allow:'"' <<<"$(governance_real_markers "$(cat "$FILE" 2>/dev/null)")"; then exit 0; fi'
break_site 'case 的樣式直接比磁碟檔' check_consumer_app_invariants.sh "$CATALOG_HEAD" $'case "$(cat "$FILE" 2>/dev/null)" in\n  *"@consumer-catalog-allow:"*) exit 0 ;;\nesac' '@consumer-catalog-allow'
break_site '用 rg 直接讀磁碟檔' check_consumer_app_invariants.sh "$CATALOG_HEAD" "if rg -q '@consumer-catalog-allow:' \"\$FILE\"; then exit 0; fi" '@consumer-catalog-allow'
break_site '同一句先用共用判法、再直接讀磁碟檔' check_file_size_budget.sh 'if governance_spec_head_allows "$(cat "$rel")" size-budget-allow; then' "if governance_spec_head_allows \"\$(cat \"\$rel\")\" size-budget-allow || grep -q '@size-budget-allow:' \"\$rel\"; then" '@size-budget-allow、size-budget-allow'
# 先收完輸出再比:pipefail 下 grep -q 先離開會讓左邊收到 SIGPIPE,偶爾判成沒抓到
if [[ "$(marker_table '對照' old_side)" == *FAIL* ]]; then printf '  PASS  對照:整行找字的舊寫法過不了這張表\n'; PASS=$((PASS + 1))
else printf '  FAIL  對照:整行找字的舊寫法也全過,這張表分不出好壞\n'; FAIL=$((FAIL + 1)); fi
SHELL_MARKER_RE=$(sed -n "s/^GOVERNANCE_REAL_MARKER_RE='\(.*\)'\$/\1/p" "$HOOK_DIR/lib/_hook_integrity.sh")
if [ -n "$SHELL_MARKER_RE" ] && grep -qF "const REAL_MARKER = new RegExp(String.raw\`${SHELL_MARKER_RE}\`, 'y')" "$REPO_ROOT/scripts/governance-check.mjs"; then
  printf '  PASS  governance-check 的豁免清單用同一條正規式\n'; PASS=$((PASS + 1))
else printf '  FAIL  governance-check 的 REAL_MARKER 與 _hook_integrity.sh GOVERNANCE_REAL_MARKER_RE 不同字\n'; FAIL=$((FAIL + 1)); fi

# ── 開了 pipefail 就不准把東西接給 `grep -q` ─────────────────────────────────────
# grep -q 一找到就關管線,前面還沒寫完就收到 SIGPIPE;pipefail 讓整條變成失敗,「有」被讀成「沒有」。文字短時幾乎不發作,
# 長過管線緩衝區(64 KiB)時每次都發作。這個坑各支修過好幾次又長回來,所以在這裡一次掃完:
#   範圍 = 有開 pipefail 的 .sh(hook、它們的測試、scripts/、.github/、技能與範本附的腳本)+ lib/*.sh 與 _*.sh(自己不開,但由開了的 hook 載入)
#         + .github 的 .yml(CI 的步驟一律用 -eo pipefail 跑)。不含 retired/(不執行)與產生出來的副本。
#   改法 = `grep -q … <<<"$變數"`(沒有寫入端)。先存成變數再比也可以。
pipe_quiet_sites() { # <根目錄>
  python3 -I - "$1" <<'PY'
import os, re, sys
root = sys.argv[1]
SKIP = {"node_modules", ".git", ".claude", ".agents", ".codex", "tmp", "retired", "fork", "storybook-static", "dist"}
PIPE = re.compile(r"(?<!\|)\|&?\s*(?:\w+=\S*\s+|command\s+)*[ef]?grep\s+(?:-\S+\s+)*(?:-[A-Za-z]*q[A-Za-z]*|--quiet|--silent)\b")
seen = 0
for base, dirs, names in os.walk(root):
    dirs[:] = sorted(d for d in dirs if d not in SKIP)
    for name in sorted(names):
        path = os.path.join(base, name); rel = os.path.relpath(path, root).replace(os.sep, "/")
        workflow = rel.startswith(".github/") and name.endswith((".yml", ".yaml"))
        if not (name.endswith(".sh") or workflow): continue
        lines = open(path, encoding="utf-8", errors="replace").read().split("\n")
        if not (workflow or "/hooks/lib/" in rel or name.startswith("_") or any("pipefail" in l and not l.lstrip().startswith("#") for l in lines)): continue
        seen += 1; i = 0
        while i < len(lines):
            start, line = i, lines[i]
            while line.rstrip().endswith(("\\", "|")) and i + 1 < len(lines):
                i += 1; line = line.rstrip().rstrip("\\") + " " + lines[i].strip()
            if not line.lstrip().startswith("#") and PIPE.search(line): print(f"{rel}:{start + 1}")
            i += 1
print(seen)
PY
}
PQ=$(pipe_quiet_sites "$REPO_ROOT"); PQ_BAD=$(sed '$d' <<< "$PQ"); PQ_N=$(tail -n 1 <<< "$PQ" | tr -dc '0-9')
if [ -z "$PQ_BAD" ] && [ "${PQ_N:-0}" -ge 60 ]; then printf '  PASS  開了 pipefail 的 %s 支都沒有把東西接給 grep -q\n' "$PQ_N"; PASS=$((PASS + 1))
else printf '  FAIL  開了 pipefail 又接給 grep -q(找到了會被讀成沒找到),改成 grep -q … <<<"$變數"(掃到 %s 支):\n%s\n' "${PQ_N:-讀不到}" "$PQ_BAD"; FAIL=$((FAIL + 1)); fi
# 對照:五種寫法放進假目錄 → 剛好指名該抓的;同一段 20 萬字、要找的在最前面,舊寫法真的找不到、新寫法找得到
# (假檔與舊寫法裡的 grep 用變數 $G 拼,免得這支測試自己被掃成違規)
G=grep; PQ_DIR="$TMP_ROOT/pipe-quiet"; mkdir -p "$PQ_DIR/a/hooks/lib" "$PQ_DIR/.github/workflows"
printf '%s\n' 'set -uo pipefail' "printf '%s' \"\$X\" | $G -qF hit" "printf '%s' \"\$X\" \\" "  | LC_ALL=C $G -E -q hit" \
  "$G -q hit <<<\"\$X\" || $G -q hit \"\$F\"" "# printf | $G -q" "printf '%s' \"\$X\" | $G -c hit" > "$PQ_DIR/a/on.sh"
printf '%s\n' "echo \"\$X\" | $G -q hit" | tee "$PQ_DIR/a/off.sh" "$PQ_DIR/a/_s.sh" > "$PQ_DIR/a/hooks/lib/l.sh"
printf '%s\n' "run: echo \"\$X\" | $G -q hit" > "$PQ_DIR/.github/workflows/c.yml"
PQ_GOT=$(pipe_quiet_sites "$PQ_DIR" | LC_ALL=C sort | tr '\n' ' ')
LONG_TEXT="hit
$(awk 'BEGIN { for (i = 1; i <= 10000; i++) print "這一列跟判定無關,第 " i " 列" }')"
OLD_WAY=0; (set -o pipefail; printf '%s\n' "$LONG_TEXT" | "$G" -qxF hit) 2>/dev/null || OLD_WAY=1
if [ "$PQ_GOT" = '.github/workflows/c.yml:1 4 a/_s.sh:1 a/hooks/lib/l.sh:1 a/on.sh:2 a/on.sh:3 ' ] && [ "$OLD_WAY" = 1 ] && grep -qxF hit <<<"$LONG_TEXT"; then
  printf '  PASS  對照:該抓的 5 處剛好指名;20 萬字時舊寫法找不到、新寫法找得到\n'; PASS=$((PASS + 1))
else printf '  FAIL  對照:掃到「%s」,舊寫法找不到=%s\n' "$PQ_GOT" "$OLD_WAY"; FAIL=$((FAIL + 1)); fi

# ── 訊息與註解指到的規則段落要找得到 ─────────────────────────────────────────────
# 被擋的人照訊息去找規則;段名不在了,他就不知道怎麼修(2026-12-23 一次查出 16 處:段落改名、檔案搬走,hook 裡的字沒跟著改)。
#   範圍 = 現役 hook、lib/ 與換給產品的那幾支裡,檔名後面緊接「段名」的寫法。
#   段名 = 那個檔裡有這幾個字(不計反引號、星號、空白);同名的檔有好幾個時,有一個找得到就算。
#   看不到的:整個檔都不在了、只寫檔名、用行號指、檔名與「」之間隔了別的字。
pointer_gaps() { # <根目錄> <要看的資料夾…>
  python3 -I - "$@" <<'PY'
import os, re, sys
root, homes = sys.argv[1], sys.argv[2:]
SKIP = {"node_modules", ".git", ".claude", ".agents", ".codex", "tmp", "retired", "archive", "fork", "tests", "storybook-static", "dist"}
KIND = r"(?:md|css|tsx?|json|mjs|sh)"
index, cache, seen = {}, {}, 0
for base, dirs, names in os.walk(root):
    dirs[:] = [d for d in dirs if d not in SKIP]
    for name in names:
        if re.search(r"\." + KIND + "$", name): index.setdefault(name, []).append(os.path.join(base, name))
flat = lambda text: re.sub(r"[`*\\\s]", "", text)
def body(path):
    if path not in cache: cache[path] = flat(open(path, encoding="utf-8", errors="replace").read())
    return cache[path]
FILE = re.compile(r"([A-Za-z0-9_@.-]+\." + KIND + r")(?![A-Za-z0-9_])")
SECTION = re.compile("[`'\"\\s]*(?:的|段|與|和|及|、|\\+|/|\\s|§|#|:|第 ?[一二三四五六七八九十0-9]+ ?[節條])*[`'\"\\s]*「((?:[^「」]|「[^「」]*」)+)」")
for home in homes:
    for base, dirs, names in os.walk(os.path.join(root, home)):
        dirs[:] = sorted(d for d in dirs if d not in SKIP)
        for name in sorted(names):
            if not name.endswith((".sh", ".py", ".mjs")): continue
            path = os.path.join(base, name)
            for number, line in enumerate(open(path, encoding="utf-8").read().split("\n"), 1):
                for found in FILE.finditer(line):
                    targets = [p for p in index.get(found.group(1), []) if p != path]
                    at, section = found.end(), SECTION.match(line, found.end())
                    while section and targets:
                        seen += 1
                        if not any(flat(section.group(1)) in body(p) for p in targets):
                            print(f"{os.path.relpath(path, root)}:{number}:{found.group(1)}「{section.group(1)}」")
                        section = SECTION.match(line, section.end())
print(seen)
PY
}
GAPS=$(pointer_gaps "$REPO_ROOT" packages/design-system/ds-canonical/hooks scripts/fork-hook-overrides); GAPS_BAD=$(sed '$d' <<<"$GAPS"); GAPS_N=$(tail -n 1 <<<"$GAPS" | tr -dc '0-9')
if [ -z "$GAPS_BAD" ] && [ "${GAPS_N:-0}" -ge 200 ]; then printf '  PASS  hook 指到的 %s 個規則段落都找得到\n' "$GAPS_N"; PASS=$((PASS + 1))
else printf '  FAIL  hook 指到的規則段落找不到了,改成現在的段名(看了 %s 個):\n%s\n' "${GAPS_N:-讀不到}" "$GAPS_BAD"; FAIL=$((FAIL + 1)); fi
# 對照:假目錄放一份規格、一支 hook —— 訊息與註解各指一個還在的段、一個不在的段 → 剛好指名那兩個
GAP_DIR="$TMP_ROOT/pointer-gaps"; mkdir -p "$GAP_DIR/hooks/lib" "$GAP_DIR/spec"
printf '%s\n' '# 規格' '## `間距` 規則' '內文' > "$GAP_DIR/spec/box.spec.md"
printf '%s\n' '# 規則住 box.spec.md「間距 規則」' "echo '詳 spec/box.spec.md「間距規則」「改名前的段」'" > "$GAP_DIR/hooks/a.sh"
printf '%s\n' '// 見 box.spec.md 的「搬走的段」' '// nowhere.md「不認得的檔不判」' > "$GAP_DIR/hooks/lib/b.mjs"
GAP_GOT=$(pointer_gaps "$GAP_DIR" hooks | tr '\n' ' ')
if [ "$GAP_GOT" = 'hooks/a.sh:2:box.spec.md「改名前的段」 hooks/lib/b.mjs:1:box.spec.md「搬走的段」 4 ' ]; then
  printf '  PASS  對照:四個指標裡剛好指名不在的兩個\n'; PASS=$((PASS + 1))
else printf '  FAIL  對照:印出「%s」\n' "$GAP_GOT"; FAIL=$((FAIL + 1)); fi

echo
printf 'Results: %s PASS, %s FAIL\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
