#!/bin/bash
# Tests for check_review_page_publish.sh(PreToolUse:claude-artifacts publish_version / publish_files / edit_version)
#
# 兩面對照:機器產生的頁原樣 / 只補 ai-note → 放行;多放一項 / 改骨架 / head 過期 / 手寫的檢視頁 / edit_version 改檢視頁 /
# 參數形狀不認得 → 擋(exit 2)並指名;不是檢視頁的頁、別的工具 → 靜默放行。
# 夾具:臨時 git repo + 由 scripts/user-review-page.mjs 的 renderPage 產生的頁(與正式產生器同一支)。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_review_page_publish.sh"
GUARD="$SCRIPT_DIR/../lib/review-page-guard.mjs"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
GEN="$REPO_ROOT/scripts/user-review-page.mjs"

if [ ! -f "$HOOK" ]; then echo "FATAL: hook not found: $HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

WORK=$(mktemp -d "${TMPDIR:-/tmp}/review-page-publish-test.XXXXXX")
if [ -z "$WORK" ] || [ ! -d "$WORK" ]; then echo "FATAL: mktemp -d 失敗"; exit 1; fi
trap 'rm -rf "$WORK"' EXIT

# 夾具 repo:一個 commit,manifest 寫進它的 git-common-dir
FX="$WORK/repo"
mkdir -p "$FX" && git -C "$FX" init -q && git -C "$FX" -c user.email=t@t -c user.name=t commit -q --allow-empty -m init
HEAD_SHA=$(git -C "$FX" rev-parse HEAD)
PAGE="$WORK/page.html"
FX="$FX" HEAD_SHA="$HEAD_SHA" PAGE="$PAGE" GEN="$GEN" GUARD="$GUARD" node --input-type=module -e '
const { renderPage } = await import(process.env.GEN)
const { manifestPath } = await import(process.env.GUARD)
const { mkdirSync, writeFileSync } = await import("node:fs")
const { dirname } = await import("node:path")
const items = [{ id: "9.9.9/x", row: { entry: { target: "Tag 高度", note: "高 24 改 28。", spec: "src/a.spec.md「尺寸」" } }, candidates: [{ type: "file", path: "packages/design-system/src/components/Tag/tag.tsx" }], reasons: ["條目沒有 reviewPage 排除理由"] }]
const page = renderPage({ version: "9.9.9", base: "v9.9.8", head: process.env.HEAD_SHA, repo: process.env.FX, items, decisions: [], preview: "" })
writeFileSync(process.env.PAGE, page.html)
const m = manifestPath(process.env.FX)
mkdirSync(dirname(m), { recursive: true })
writeFileSync(m, JSON.stringify({ schemaVersion: 1, head: process.env.HEAD_SHA, ids: page.ids, skeletonDigest: page.skeletonDigest }))
' || { echo "FATAL: 夾具頁產生失敗"; exit 1; }

run_hook() {
  local tool="$1"; local input_json="$2"
  local payload
  payload=$(jq -n --arg tn "$tool" --argjson ti "$input_json" '{tool_name: $tn, tool_input: $ti}')
  STDERR=$(mktemp "$WORK/stderr.XXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >/dev/null 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDERR"
}
publish_content() { run_hook mcp__claude-artifacts__publish_version "$(jq -n --arg c "$1" '{title: "161 檢視頁", content: $c}')"; }

expect_pass() {
  if [ "$EXIT" = "0" ]; then echo "  PASS  $1"; PASS=$((PASS+1)); else
    echo "  FAIL  $1 (expected pass, exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"; fi
}
expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | grep -qF -- "$needle"; then echo "  PASS  $name"; PASS=$((PASS+1)); else
    echo "  FAIL  $name (expected block naming「$needle」, exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"; fi
}

set -e
ORIG=$(cat "$PAGE")
echo "== 放行"
publish_content "$ORIG"; expect_pass "產生器原樣的頁"
NOTED=$(printf '%s' "$ORIG" | sed 's#<!--ai-note:9.9.9/x--><p class="hint">[^<]*</p><!--/ai-note:9.9.9/x-->#<!--ai-note:9.9.9/x--><p>改前高 24、改後 28(量到 28 = 規則 md 28)</p><!--/ai-note:9.9.9/x-->#')
publish_content "$NOTED"; expect_pass "只補 ai-note 說明"
run_hook mcp__claude-artifacts__publish_version "$(jq -n '{title: "行事曆月檢視原型", content: "<!DOCTYPE html><h1>月檢視</h1>"}')"; expect_pass "不是檢視頁的頁"
run_hook Bash '{"command":"echo 檢視頁"}'; expect_pass "別的工具"
run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$PAGE" '{title: "161", files: [{as: "index.html", path: $p}]}')"; expect_pass "publish_files 指到產生器的頁"

echo "== 擋"
publish_content "${NOTED%</body>*}<section data-review-item=\"9.9.9/z\"><h3>手加的一項</h3></section></body></html>"; expect_block "多放一項(指名 id)" "9.9.9/z"
publish_content "${NOTED/<h2>要你看<\/h2>/<h2>要你看</h2><p>另外補充 SegmentedControl 根 role</p>}"; expect_block "骨架外加字" "骨架"
publish_content "<!DOCTYPE html><title>161 檢視頁</title><h2>要你看</h2><p>BL-270 五張基準</p>"; expect_block "手寫的檢視頁" "不是機器產生的檢視頁"
run_hook mcp__claude-artifacts__edit_version "$(jq -n '{slug: "s", base_version: "v", edits: [{old_text: "a", new_text: "<section data-review-item=\"9.9.9/z\">"}]}')"; expect_block "edit_version 改檢視頁" "edit_version"
run_hook mcp__claude-artifacts__publish_version '{"title":"161"}'; expect_block "參數形狀不認得" "review-page-guard.mjs"
git -C "$FX" -c user.email=t@t -c user.name=t commit -q --allow-empty -m later
publish_content "$NOTED"; expect_block "head 過期(之後又有 commit)" "重新產生"

echo
echo "═══ check_review_page_publish: $PASS PASS / $FAIL FAIL ═══"
if [ "$FAIL" -gt 0 ]; then printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; fi
exit 0
