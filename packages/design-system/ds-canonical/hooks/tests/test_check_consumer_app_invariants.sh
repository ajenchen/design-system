#!/bin/bash
# test_check_consumer_app_invariants.sh — 聚合測試(2026-06-11 prune merge 同名 coverage)
# check_consumer_app_invariants.sh 為 multi-rule 合併檔;各規則的完整 positive/negative 案例在下列既有
# per-rule 測試(已 repoint 至合併檔)。本檔 = name-matched coverage gate 入口,零重複。
set -uo pipefail
DIR="$(dirname "$0")"
fail=0
bash "$DIR/test_check_consumer_no_ds_catalog.sh" < /dev/null || { echo "SUB-FAIL: test_check_consumer_no_ds_catalog.sh"; fail=1; }
bash "$DIR/test_check_consumer_story_baseline.sh" < /dev/null || { echo "SUB-FAIL: test_check_consumer_story_baseline.sh"; fail=1; }
bash "$DIR/test_check_consumer_ds_primitive_misuse.sh" < /dev/null || { echo "SUB-FAIL: test_check_consumer_ds_primitive_misuse.sh"; fail=1; }
bash "$DIR/test_check_consumer_app_story_title.sh" < /dev/null || { echo "SUB-FAIL: test_check_consumer_app_story_title.sh"; fail=1; }

FAULT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${FAULT_DIR:-}" ] && [ -d "$FAULT_DIR" ] || { echo "❌ mktemp -d failed(FAULT_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf -- "$FAULT_DIR"' EXIT
# 2026-11-27 r72:hook 改成 source lib/_comment_mask.sh(缺 lib = GOVERNANCE_INTEGRITY exit 70,與 check_consumer_code_quality 同);
# 注入故障的複本放在 FAULT_DIR,旁邊要有同一份 lib,否則每一格都先停在「helper unavailable」,測不到它要測的故障。
mkdir -p "$FAULT_DIR/lib" && cp "$DIR/../lib/_comment_mask.sh" "$FAULT_DIR/lib/_comment_mask.sh"
# 2026-12-06(BL-153):hook 開頭也 source lib/_provider_paths.sh(共用層範圍判斷),同理放一份
cp "$DIR/../lib/_provider_paths.sh" "$FAULT_DIR/lib/_provider_paths.sh"
cp "$DIR/../lib/_hook_integrity.sh" "$FAULT_DIR/lib/_hook_integrity.sh"
awk '
  { print }
  $0 == "r1_no_ds_catalog() {" { print "return 1" }
' "$DIR/../check_consumer_app_invariants.sh" >"$FAULT_DIR/check_consumer_app_invariants.sh"
# 2026-12-04(BL-152):hook 開頭多了副檔名預篩(四條規則都不看的副檔名直接 exit 0),故障注入改用規則範圍內的路徑,
# 才走得到規則;以前用 `{}`(沒有路徑)也會跑到每條規則。
set +e
printf '%s' '{"tool_name":"Write","tool_input":{"file_path":"apps/demo/src/App.tsx","content":""}}' \
  | bash "$FAULT_DIR/check_consumer_app_invariants.sh" \
  >"$FAULT_DIR/stdout" 2>"$FAULT_DIR/stderr"
rc=$?
set -e
if [ "$rc" -eq 70 ] \
  && [ ! -s "$FAULT_DIR/stdout" ] \
  && grep -qF 'GOVERNANCE_INTEGRITY:' "$FAULT_DIR/stderr" \
  && grep -qF 'exit code 1' "$FAULT_DIR/stderr"; then
  echo "PASS: unexpected consumer child exit 1 uses integrity rc70"
else
  echo "SUB-FAIL: unexpected consumer child exit 1 was not failed closed (exit $rc)"
  fail=1
fi

set +e
printf '%s' '{"tool_name":"Write","tool_input":{"file_path":"apps/demo/src/App.tsx","content":"<RadioGroupItem value=\"a\" />"}}' \
  | bash "$DIR/../check_consumer_app_invariants.sh" \
      >"$FAULT_DIR/policy.stdout" 2>"$FAULT_DIR/policy.stderr"
rc=$?
set -e
if [ "$rc" -eq 2 ] && [ ! -s "$FAULT_DIR/policy.stdout" ] \
  && grep -qF 'CONSUMER-DS-PRIMITIVE-MISUSE BLOCKER' "$FAULT_DIR/policy.stderr" \
  && ! grep -qF 'GOVERNANCE_INTEGRITY:' "$FAULT_DIR/policy.stderr"; then
  echo "PASS: real consumer policy blocker remains stderr-only rc2"
else
  echo "SUB-FAIL: real consumer policy blocker contract changed (exit $rc)"
  fail=1
fi

# 2026-12-06(BL-153):產品登記過的共用層 packages/<名> 在 r3 範圍內(同一份違規照擋);沒登記 = 不在範圍(對照組)
SHARED_PROJECT="$FAULT_DIR/shared-project"
mkdir -p "$SHARED_PROJECT/packages/ui/src" "$SHARED_PROJECT/governance"
# 絕對路徑先在外面算好:DIR 可能是相對路徑,子 shell cd 進 SHARED_PROJECT 之後再算會落到 FAULT_DIR 那份注入故障的複本
REAL_HOOK="$(cd "$DIR/.." && pwd)/check_consumer_app_invariants.sh"
shared_r3() {
  set +e
  printf '%s' '{"tool_name":"Write","tool_input":{"file_path":"packages/ui/src/Choice.tsx","content":"<RadioGroupItem value=\"a\" />"}}' \
    | (cd "$SHARED_PROJECT" && GOVERNANCE_PROJECT_DIR="$SHARED_PROJECT" bash "$REAL_HOOK") \
        >"$FAULT_DIR/shared.stdout" 2>"$FAULT_DIR/shared.stderr"
  rc=$?
  set -e
}
shared_r3
if [ "$rc" -eq 0 ] && [ ! -s "$FAULT_DIR/shared.stderr" ]; then
  echo "PASS: unregistered packages/ui is out of scope (control)"
else
  echo "SUB-FAIL: unregistered packages/ui should be out of scope (exit $rc;$(head -c 300 "$FAULT_DIR/shared.stderr"))"
  fail=1
fi
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' >"$SHARED_PROJECT/governance/shared-workspaces.json"
shared_r3
if [ "$rc" -eq 2 ] && grep -qF 'CONSUMER-DS-PRIMITIVE-MISUSE BLOCKER' "$FAULT_DIR/shared.stderr"; then
  echo "PASS: registered shared layer packages/ui is checked like an app"
else
  echo "SUB-FAIL: registered shared layer packages/ui was not checked (exit $rc;$(head -c 300 "$FAULT_DIR/shared.stderr"))"
  fail=1
fi

# BL-153 r4:登記過的共用層 packages/<名> 的 story title 一律 Packages/<名>/ 開頭(story-rules.md「Title 命名」Shared layers 列);
# 冒用 Apps/ 與其他前綴都擋並指名共用層,@app-story-title-skip 照用;沒登記的 packages/ 不在範圍。
shared_r4() { # $1 = hook, $2 = title, $3 = 額外的一行(可空), $4 = 引號(預設單引號), $5 = 檔案路徑(預設共用層)
  local payload q="${4:-}"
  [ -n "$q" ] || q="'"
  payload=$(jq -nc --arg title "$2" --arg extra "$3" --arg q "$q" --arg path "${5:-packages/ui/src/Badge.stories.tsx}" \
    '{tool_name:"Write",tool_input:{file_path:$path,content:($extra + "export default { title: " + $q + $title + $q + " }\n")}}')
  set +e
  printf '%s' "$payload" | (cd "$SHARED_PROJECT" && GOVERNANCE_PROJECT_DIR="$SHARED_PROJECT" bash "$1") \
    >"$FAULT_DIR/r4.stdout" 2>"$FAULT_DIR/r4.stderr"
  rc=$?
  set -e
}
expect_r4() { # $1 = 期望 rc, $2 = 說明, $3 = 擋下時 stderr 必須含的字(可空)
  local ok=0
  if [ "$rc" -eq 0 ] && [ "$1" -eq 0 ] && [ ! -s "$FAULT_DIR/r4.stderr" ] && [ ! -s "$FAULT_DIR/r4.stdout" ]; then ok=1; fi
  if [ "$rc" -eq 2 ] && [ "$1" -eq 2 ] && grep -qF 'SHARED LAYER STORY TITLE BLOCKER' "$FAULT_DIR/r4.stderr" \
    && grep -qF 'packages/ui' "$FAULT_DIR/r4.stderr" && { [ -z "${3:-}" ] || grep -qF "$3" "$FAULT_DIR/r4.stderr"; }; then ok=1; fi
  if [ "$ok" -eq 1 ]; then
    echo "PASS: $2"
  else
    echo "SUB-FAIL: $2 (exit $rc;$(head -c 300 "$FAULT_DIR/r4.stderr"))"
    fail=1
  fi
}
shared_r4 "$REAL_HOOK" 'Packages/ui/Badge' ''
expect_r4 0 "r4: registered shared layer story titled Packages/ui/… passes"
shared_r4 "$REAL_HOOK" 'Packages/ui/Badge' '' '"'
expect_r4 0 "r4: double-quoted Packages/ui/… passes"
for _bad in 'Shared/ui/Badge' 'ui/Badge' 'Packages/billing/Badge' 'Packages/uikit/Badge' 'Packages/ui'; do
  shared_r4 "$REAL_HOOK" "$_bad" ''
  expect_r4 2 "r4: registered shared layer story titled $_bad blocks and names Packages/ui/" "title: 'Packages/ui/<Page Purpose>'"
done
shared_r4 "$REAL_HOOK" 'Apps/billing/Badge' ''
expect_r4 2 "r4: registered shared layer story impersonating Apps/billing/… blocks" '冒用'
shared_r4 "$REAL_HOOK" 'Apps/billing/Badge' '// @app-story-title-skip: migrated from apps/billing, moves next release
'
expect_r4 0 "r4: escape marker still applies to an Apps/… shared-layer story"
shared_r4 "$REAL_HOOK" 'Shared/ui/Badge' '// @app-story-title-skip: legacy sidebar group kept for the Q3 design review
'
expect_r4 0 "r4: escape marker still applies to a wrong-prefix shared-layer story"
# app 的 r4 不變:apps/<名> 裡寫 Packages/ 照樣是 app 的錯
shared_r4 "$REAL_HOOK" 'Packages/ui/Invoice Summary' '' '' 'apps/billing/src/Invoice.stories.tsx'
if [ "$rc" -eq 2 ] && grep -qF 'CONSUMER APP STORY TITLE BLOCKER' "$FAULT_DIR/r4.stderr" && grep -qF 'Apps/billing/' "$FAULT_DIR/r4.stderr"; then
  echo "PASS: r4: an app story titled Packages/… still blocks as an app story"
else
  echo "SUB-FAIL: r4: an app story titled Packages/… should block as an app story (exit $rc;$(head -c 300 "$FAULT_DIR/r4.stderr"))"
  fail=1
fi
mv "$SHARED_PROJECT/governance/shared-workspaces.json" "$FAULT_DIR/shared-workspaces.json.off"
for _title in 'Apps/billing/Badge' 'Shared/ui/Badge'; do
  shared_r4 "$REAL_HOOK" "$_title" ''
  expect_r4 0 "r4 control: unregistered packages/ui story titled $_title is out of scope"
done
mv "$FAULT_DIR/shared-workspaces.json.off" "$SHARED_PROJECT/governance/shared-workspaces.json"

# Full-file provider replays can be much larger than a pipe buffer.  Keep the
# first match at byte zero so a producer | grep -q implementation reliably
# exercises the SIGPIPE/raw-stderr failure class this regression guards.
awk 'BEGIN {
  for (i = 0; i < 12000; i++) {
    printf "// large-payload-filler-%05d abcdefghijklmnopqrstuvwxyz0123456789\n", i
  }
}' >"$FAULT_DIR/large-filler.txt"
if [ "$(wc -c <"$FAULT_DIR/large-filler.txt" | tr -d ' ')" -le 262144 ]; then
  echo "SUB-FAIL: large consumer payload fixture is not larger than 256 KiB"
  fail=1
fi

{
  printf '%s\n' '// @ds-misuse-allow: large full-file replay regression'
  cat "$FAULT_DIR/large-filler.txt"
} | jq -Rs '{
  hook_event_name: "PreToolUse",
  tool_name: "Write",
  tool_input: {
    file_path: "apps/demo/src/App.tsx",
    content: .
  }
}' >"$FAULT_DIR/large-early-allow.json"
set +e
bash "$DIR/../check_consumer_app_invariants.sh" \
  <"$FAULT_DIR/large-early-allow.json" \
  >"$FAULT_DIR/large-early-allow.stdout" \
  2>"$FAULT_DIR/large-early-allow.stderr"
rc=$?
set -e
if [ "$rc" -eq 0 ] \
  && [ ! -s "$FAULT_DIR/large-early-allow.stdout" ] \
  && [ ! -s "$FAULT_DIR/large-early-allow.stderr" ]; then
  echo "PASS: >256 KiB early allow match remains silent rc0"
else
  echo "SUB-FAIL: >256 KiB early allow match violated output contract (exit $rc)"
  fail=1
fi

{
  printf '%s\n' '<select aria-label="large replay"></select>'
  cat "$FAULT_DIR/large-filler.txt"
} | jq -Rs '{
  hook_event_name: "PreToolUse",
  tool_name: "Write",
  tool_input: {
    file_path: "apps/demo/src/App.tsx",
    content: .
  }
}' >"$FAULT_DIR/large-early-block.json"
set +e
bash "$DIR/../check_consumer_app_invariants.sh" \
  <"$FAULT_DIR/large-early-block.json" \
  >"$FAULT_DIR/large-early-block.stdout" \
  2>"$FAULT_DIR/large-early-block.stderr"
rc=$?
set -e
if [ "$rc" -eq 2 ] \
  && [ ! -s "$FAULT_DIR/large-early-block.stdout" ] \
  && grep -qF 'CONSUMER-DS-PRIMITIVE-MISUSE BLOCKER' "$FAULT_DIR/large-early-block.stderr" \
  && ! grep -qF 'GOVERNANCE_INTEGRITY:' "$FAULT_DIR/large-early-block.stderr"; then
  echo "PASS: >256 KiB early policy match remains stderr-only rc2"
else
  echo "SUB-FAIL: >256 KiB early policy match violated output contract (exit $rc)"
  fail=1
fi

cat "$FAULT_DIR/large-filler.txt" | jq -Rs '{
  hook_event_name: "PreToolUse",
  tool_name: "Write",
  tool_input: {
    file_path: "apps/demo/src/App.tsx",
    content: .
  }
}' >"$FAULT_DIR/large-no-match.json"
set +e
bash "$DIR/../check_consumer_app_invariants.sh" \
  <"$FAULT_DIR/large-no-match.json" \
  >"$FAULT_DIR/large-no-match.stdout" \
  2>"$FAULT_DIR/large-no-match.stderr"
rc=$?
set -e
if [ "$rc" -eq 0 ] \
  && [ ! -s "$FAULT_DIR/large-no-match.stdout" ] \
  && [ ! -s "$FAULT_DIR/large-no-match.stderr" ]; then
  echo "PASS: >256 KiB no-match replay remains silent rc0"
else
  echo "SUB-FAIL: >256 KiB no-match replay violated output contract (exit $rc)"
  fail=1
fi

# 規則分派 SIGPIPE 同族回歸(69230cef,2026-09-25;同族另見 test_check_datatable_invariants.sh 第 12 格、test_check_storybook_addon_packaging.sh):
# 上面三格只看 exit 與輸出,證明不了「後面的規則有跑」—— 拿掉管線卻沒補子殼層的那一版,r1 的 exit 0 直接結束整支 hook,
# r2-r4 根本沒跑,而 exit 0 看起來像修好了。這裡把 r2(第二條)與 r4(最後一條)注入成「不讀 stdin、留標記、exit 0」,
# 用同一份 >256 KiB 輸入跑,斷言兩個標記都存在:不讀 stdin 就退出不得被判成 rc70,而且鏈條要走到最後一條。
_R2_MARKER="$FAULT_DIR/r2-reached"
_R4_MARKER="$FAULT_DIR/r4-reached"
awk '
  { print }
  $0 == "r2_story_baseline() {" { print ": >\"$R2_MARKER\"; exit 0" }
  $0 == "r4_app_story_title() {" { print ": >\"$R4_MARKER\"; exit 0" }
' "$DIR/../check_consumer_app_invariants.sh" >"$FAULT_DIR/check_consumer_bigstdin.sh"
set +e
R2_MARKER="$_R2_MARKER" R4_MARKER="$_R4_MARKER" \
  bash "$FAULT_DIR/check_consumer_bigstdin.sh" <"$FAULT_DIR/large-no-match.json" \
    >"$FAULT_DIR/big.stdout" 2>"$FAULT_DIR/big.stderr"
rc=$?
set -e
if [ "$rc" -eq 0 ] && [ ! -s "$FAULT_DIR/big.stdout" ] && [ ! -s "$FAULT_DIR/big.stderr" ] \
  && [ -f "$_R2_MARKER" ] && [ -f "$_R4_MARKER" ]; then
  echo "PASS: >256 KiB input + r2/r4 exit without reading stdin → rc0 and both rules were reached"
else
  echo "SUB-FAIL: large stdin + non-reading rules → exit $rc, r2 reached=$([ -f "$_R2_MARKER" ] && echo yes || echo no), r4 reached=$([ -f "$_R4_MARKER" ] && echo yes || echo no) ($(head -c 200 "$FAULT_DIR/big.stderr"))"
  fail=1
fi

# BL-311:句中連結的底線(button.spec.md「連結的三種樣子」、file-item.spec.md「Description ReactNode 可含 clickable 元素」)
underline_case() { # $1 名稱  $2 期待 rc  $3 內容
  local payload got
  payload=$(python3 -c 'import json,sys; print(json.dumps({"tool_name":"Write","tool_input":{"file_path":"apps/demo/src/App.tsx","content":sys.argv[1]}}))' "$3")
  set +e
  printf '%s' "$payload" | bash "$DIR/../check_consumer_app_invariants.sh" >"$FAULT_DIR/u.stdout" 2>"$FAULT_DIR/u.stderr"
  got=$?
  set -e
  if [ "$got" -eq "$2" ] && { [ "$2" -eq 0 ] || grep -qF '手刻 underline 連結字' "$FAULT_DIR/u.stderr"; }; then
    echo "PASS: $1"
  else
    echo "SUB-FAIL: $1(exit $got):$(head -c 400 "$FAULT_DIR/u.stderr")"
    fail=1
  fi
}
underline_case "FileItem 錯誤說明裡的原生連結(規格範例)→ 放行" 0 'const Row = () => (
  <FileItem mode="compact" name="backup-failed.json" status="error"
    description={<>網路連線逾時。{" "}<a href={`/uploads/${upload.uid}/log`} className="underline">查看紀錄</a></>}
    onRetry={retry} />
)'
underline_case "description 前面有箭頭函式與元件 prop → 放行" 0 'const Row = () => (
  <FileItem name="backup.json" status="error" onRetry={() => retry(1)} actions={<Button>重試</Button>} description={<>逾時。<a href="/uploads/1/log" className="underline">查看紀錄</a></>} />
)'
underline_case "FileItem 說明裡只有 data-href → 照擋" 2 'const Row = () => (
  <FileItem name="backup.json" description={<><a data-href="x" className="underline">查看紀錄</a></>} />
)'
underline_case "FileItem 外面的手刻底線連結 → 照擋" 2 'const Row = () => (
  <><FileItem name="backup.json" description={<>已完成</>} /><p>細節看<a href="/help" className="underline">說明</a></p></>
)'
underline_case "FileItem 說明裡不是連結的底線字 → 照擋" 2 'const Row = () => (
  <FileItem name="backup.json" description={<><span className="underline">查看紀錄</span></>} />
)'
exit $fail
