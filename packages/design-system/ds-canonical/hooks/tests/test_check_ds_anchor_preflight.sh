#!/bin/bash
# Tests for check_ds_anchor_preflight.sh(M29 mechanical enforcement)
#
# Scope:
#   - packages/design-system/src/**.tsx (DS internal)
#   - apps/**.tsx (consumer fork-user)
#   - node_modules/@qijenchen/design-system/**.tsx (禁改)
# Excluded: *.stories.tsx / *.test.tsx / *.spec.md / *.spec.ts

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_ds_anchor_preflight.sh"

if [ ! -f "$HOOK" ]; then echo "FATAL: hook not found: $HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

# Create temp transcript file(empty by default = no canonical read trace)
TMP_TRANSCRIPT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
TMP_TRANSCRIPT_WITH_READ=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
# Simulate canonical Grep tool_use in transcript
cat > "$TMP_TRANSCRIPT_WITH_READ" <<'EOF'
{"message":{"content":[{"type":"tool_use","name":"Grep","input":{"path":"packages/design-system/src/components/Sidebar/sidebar.stories.tsx"}}]}}
EOF

run_hook() {
  local file_path="$1"; local content="$2"; local transcript="$3"; local static_replay="${4:-0}"
  local payload
  payload=$(jq -n --arg fp "$file_path" --arg c "$content" --arg tp "$transcript" \
    '{hook_event_name: "PreToolUse", tool_name: "Write", tool_input: {file_path: $fp, content: $c}, transcript_path: $tp}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_STATIC_REPLAY="$static_replay" bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT" 2>/dev/null)
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

# Test 1:apps/** tsx wrap <Sidebar> 無 canonical read → soft BLOCKER context
echo "Test 1: apps/** wrap <Sidebar> 無 canonical read → context inject"
CONTENT='import { Sidebar } from "@qijenchen/design-system"; export default () => <Sidebar collapsible="icon" />'
run_hook "/tmp/ds-product-template/apps/template/src/App.tsx" "$CONTENT" "$TMP_TRANSCRIPT"
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "M29 DS Anchor Preflight"; then
  echo "  PASS  Test 1"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 1 (no inject;stderr=${STDERR_TEXT:0:200})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 1"
fi

# Test 2:有 canonical Grep trace → silent
echo "Test 2: wrap <Sidebar> 有 Grep canonical → silent"
run_hook "/tmp/ds-product-template/apps/template/src/App.tsx" "$CONTENT" "$TMP_TRANSCRIPT_WITH_READ"
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 2"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 2 (unexpected inject;stderr=${STDERR_TEXT:0:200})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 2"
fi

# Test 3:stories.tsx scope excluded
echo "Test 3: *.stories.tsx 排除"
run_hook "/some/path/sidebar.stories.tsx" "$CONTENT" "$TMP_TRANSCRIPT"
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 3"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 3 (should skip stories.tsx)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 3"
fi

# Test 4:non-DS-primitive code skip(no wrap pattern)
echo "Test 4: 不 wrap DS primitive 跳過"
run_hook "/some/apps/foo/src/utils.tsx" "export const helper = (x) => x * 2;" "$TMP_TRANSCRIPT"
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 4"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 4 (should skip non-primitive)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 4"
fi

# Test 5:@story-baseline marker present → silent
echo "Test 5: @story-baseline marker → silent"
CONTENT_WITH_MARKER='// @story-baseline: sidebar.stories.tsx#IconCollapse
import { Sidebar } from "@qijenchen/design-system";
export default () => <Sidebar collapsible="icon" />'
# Use TMP_TRANSCRIPT empty(no canonical read);marker should pass
echo '{"message":{"content":"@story-baseline: sidebar.stories.tsx#IconCollapse"}}' > "$TMP_TRANSCRIPT"
run_hook "/some/apps/_template/src/App.tsx" "$CONTENT_WITH_MARKER" "$TMP_TRANSCRIPT"
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 5"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 5 (marker should pass)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 5"
fi

# Test 6:null transcript is a valid provider payload and must fail closed without committed evidence
echo "Test 6: null/missing transcript + no marker → block"
run_hook "/some/apps/product/src/App.tsx" "$CONTENT" ""
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "deterministic evidence missing"; then
  echo "  PASS  Test 6"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 6 (null transcript false-green;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 6"
fi

# Test 7:CI replay must not accept a provider transcript as its evidence boundary
echo "Test 7: static replay ignores transcript trace and requires committed marker"
run_hook "/some/apps/product/src/App.tsx" "$CONTENT" "$TMP_TRANSCRIPT_WITH_READ" 1
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "deterministic evidence missing"; then
  echo "  PASS  Test 7"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7 (static replay accepted ephemeral transcript;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 7"
fi

# Test 7b/7c(2026-12-22 BL-715 (3)):沒有對話紀錄時,產品程式只要求高風險 primitive 帶標記;DS 自己的原始碼照舊全要(對照組 = Test 7 的 <Sidebar>)
echo "Test 7b: static replay + 非高風險 primitive(Button / Tag)+ no marker → pass"
run_hook "/some/apps/product/src/OrderActions.tsx" 'export const OrderActions = () => <div><Tag>Paid</Tag><Button>Refund</Button></div>' "" 1
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
  echo "  PASS  Test 7b"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7b (low-risk primitive still needs a marker;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 7b"
fi
echo "Test 7c: static replay + DS 原始碼用 Button + no marker → block"
run_hook "/some/packages/design-system/src/components/Notice/notice.tsx" 'export const Notice = () => <div><Button>Refund</Button></div>' "" 1
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "deterministic evidence missing"; then
  echo "  PASS  Test 7c"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7c (DS source scope shrank;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 7c"
fi

# Test 8:the same static predicate accepts durable evidence in the source
echo "Test 8: static replay + committed marker → pass"
run_hook "/some/apps/product/src/App.tsx" "$CONTENT_WITH_MARKER" "" 1
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
  echo "  PASS  Test 8"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8 (durable marker rejected;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 8"
fi

# Test 8t1–8t5(0.1.0-beta.168 BL-715 (2)):標記的目標要存在 —— 以前「有這行字」就過(M37 代理)
# 共用 lib/_story_baseline_target.sh(r2 同一份);這支另收 owner 規格錨點 <name>.spec.md「<段落>」(M29 的另一種證據)
anchor_case() {
  local name="$1" marker="$2" want="$3" needle="${4:-}"
  run_hook "/some/apps/product/src/App.tsx" "// @story-baseline: $marker
$CONTENT" "" 1
  if { [ "$want" = block ] && [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | grep -qF "$needle"; } \
    || { [ "$want" = pass ] && [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; }; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (want=$want exit=$EXIT;stderr=${STDERR_TEXT:0:240})"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}
anchor_case "Test 8t1: marker export 不存在 → block" "@qijenchen/design-system/components/Popover/popover.stories.tsx#Default" block "沒有 export Default"
anchor_case "Test 8t2: marker 檔不存在 → block" "@qijenchen/design-system/components/Sidebarz/sidebar.stories.tsx#IconCollapse" block "沒有這個 story 檔"
# @deadlink-allow: 測試夾具故意指到不存在的段落,驗 hook 會擋
anchor_case "Test 8t3: 規格錨點段落不存在 → block" "overlay-surface.spec.md「不存在的段落」" block "這一段"
# eng32h 修正輪(BL-715 (1) 訊息照實):產品 packages/platform-ui/src/ClassicTitleBar.tsx 的寫法 → 照擋,訊息講寫法(含規格錨點寫法)
anchor_case "Test 8t3b: 寫法認不出 → block 並給正確寫法" "node_modules/@qijenchen/design-system — patterns/header-canonical \`SingleRow\`(單列:標題 + 動作列)" block "寫法認不出指到哪一個 DS 範例"
# 8t3c–8t3f(2026-12-22,BL-837):不必寫標記的產品檔,寫法認不出不擋、也不算證據;指到從來沒有的範例照擋;DS 改過名的舊名不擋
LOW_RISK='import { Button } from "@qijenchen/design-system"
export const Save = () => <Button>儲存</Button>'
low_case() {
  echo "$1"
  run_hook "/some/apps/product/src/Save.tsx" "// @story-baseline: $2
$LOW_RISK" "${4:-}" 1
  if [ "$3" = pass ] && [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] || { [ "$3" = block ] && [ "$EXIT" = "2" ]; }; then
    echo "  PASS  $1"; PASS=$((PASS+1))
  else
    echo "  FAIL  $1 (exit=$EXIT)"; echo "$STDERR_TEXT" | head -8 | sed 's/^/    /'
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"
  fi
}
low_case "Test 8t3c: 沒用高風險元件,寫法認不出 → pass" "node_modules/@qijenchen/design-system — Button/展示" pass
low_case "Test 8t3d: 沒用高風險元件,指到從來沒有的範例 → block" "@qijenchen/design-system/components/Button/button.stories.tsx#NeverExisted" block  # @cite-fixture
low_case "Test 8t3e: DS 改過名的舊名 → pass" "@qijenchen/design-system/components/Accordion/accordion.stories.tsx#SettingsSections" pass  # @cite-fixture
anchor_case "Test 8t3f: 用了高風險元件,DS 改過名的舊名 → pass" "@qijenchen/design-system/components/Accordion/accordion.stories.tsx#SettingsSections" pass  # @cite-fixture
anchor_case "Test 8t4: 規格錨點存在 → pass" "overlay-surface.spec.md「Viewport-aware scroll chain invariant」" pass
anchor_case "Test 8t5: 完整路徑的 story export / demo helper export → pass" "packages/design-system/src/components/AppShell/_demo-helpers.tsx#GlobalHeader" pass

# Test 8b/8c/8d(2026-11-27 r72):CI 重播的逐檔豁免 @story-baseline-allow —— 附理由放行、空理由照擋、訊息教怎麼豁免
echo "Test 8b: static replay + reasoned @story-baseline-allow → pass"
run_hook "/some/apps/product/src/App.tsx" "// @story-baseline-allow: DS 沒有可對照的唯讀側欄範例
$CONTENT" "" 1
if [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 8b"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8b (reasoned allow rejected;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 8b"
fi
echo "Test 8c: static replay + empty @story-baseline-allow → block"
run_hook "/some/apps/product/src/App.tsx" "{/* @story-baseline-allow: */}
$CONTENT" "" 1
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "deterministic evidence missing"; then
  echo "  PASS  Test 8c"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8c (empty allow accepted;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 8c"
fi
echo "Test 8d: block message teaches the reasoned exemption shape"
run_hook "/some/apps/product/src/App.tsx" "$CONTENT" "" 1
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -qF "@story-baseline-allow: <理由>"; then
  echo "  PASS  Test 8d"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8d (message does not teach the exemption;exit=$EXIT)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 8d"
fi

# Test 9(2026-12-20 BL-760 hook3b 改寫):「第一期 WARN 純手刻嫌疑」拿掉,改由 product-ui-audit Dim 2 判讀 ——
#   同一段手刻內容(沒有 DS primitive)寫入當下不出聲、不擋(另一面:有 DS primitive 的 Test 1 / 8 照擋)。
echo "Test 9: 沒有 DS primitive 的手刻內容 → 不出聲(WARN 已退場)"
HANDCRAFT_CONTENT='<div className="flex border px-2">
  <div className="flex rounded py-2">A</div>
  <div className="absolute shadow gap-2">B</div>
</div>'
run_hook "/some/apps/product/src/Handcraft.tsx" "$HANDCRAFT_CONTENT" ""
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 9"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 9 (exit=$EXIT, stdout=${STDOUT_TEXT:0:120})"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 9"
fi

# ── Test 10–13(WP-05):M29 bypass 的稽核紀錄是功能狀態,遙測沒開也要寫;唯讀 / 沒有 adapter 照舊不寫 ──
FIXTURE=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${FIXTURE:-}" ] && [ -d "$FIXTURE" ] || { echo "❌ mktemp -d failed(FIXTURE;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
FIXTURE="$(cd "$FIXTURE" && pwd -P)"
trap 'rm -rf "$FIXTURE"' EXIT
git -C "$FIXTURE" init -q
FIX_GIT_DIR="$(cd "$(git -C "$FIXTURE" rev-parse --absolute-git-dir)" && pwd -P)"
FIX_RUNTIME="$FIX_GIT_DIR/governance-runtime"
BYPASS_LOG="$FIX_RUNTIME/governance-bypass.jsonl"
# 沒有 canonical read、也沒有 marker 的 transcript → 不 bypass 就會被擋(Test 13 對照)。
BYPASS_TRANSCRIPT="$FIXTURE/transcript.jsonl"
: > "$BYPASS_TRANSCRIPT"

# usage: run_bypass_case <bypass 0|1> [env(1) edits...]
# 呼叫端的修改交給第二個 env:env(1) 的選項(-u)只能出現在變數指派之前,
# 寫在固定指派後面會被當成指令名(exit 127)。
run_bypass_case() {
  local bypass="$1"; shift
  local payload
  payload=$(jq -n --arg fp "/some/apps/product/src/App.tsx" --arg c "$CONTENT" --arg tp "$BYPASS_TRANSCRIPT" \
    '{hook_event_name: "PreToolUse", tool_name: "Write", tool_input: {file_path: $fp, content: $c}, transcript_path: $tp}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | env GOVERNANCE_PROJECT_DIR="$FIXTURE" GOVERNANCE_STATIC_REPLAY=0 \
    GOVERNANCE_TELEMETRY_OPT_IN=0 GOVERNANCE_READ_ONLY=0 \
    GOVERNANCE_RUNTIME_ROOT="$FIX_RUNTIME" GOVERNANCE_STATE_DIR="$FIX_RUNTIME" \
    GOVERNANCE_BYPASS_DS_ANCHOR="$bypass" env "$@" bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT" 2>/dev/null)
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}
bypass_lines() { if [ -f "$BYPASS_LOG" ]; then grep -c '"event":"ds-anchor-bypass"' "$BYPASS_LOG" || true; else echo 0; fi; }
# 每格只看「這一次」加了幾行,不看累計:一格紅不會連帶讓後面幾格跟著紅(看得出是哪一個條件壞了)。
bypass_case() {
  local before
  before=$(bypass_lines)
  run_bypass_case "$@"
  ADDED=$(( $(bypass_lines) - before ))
}

echo "Test 10: bypass + 遙測關 + adapter 環境 → 放行且寫進 governance-bypass.jsonl"
bypass_case 1
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ -z "$STDOUT_TEXT" ] && [ "$ADDED" = "1" ] \
   && grep -qF '"file":"/some/apps/product/src/App.tsx"' "$BYPASS_LOG"; then
  echo "  PASS  Test 10"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 10 (bypass not audit-logged with telemetry off;exit=$EXIT added=$ADDED)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 10"
fi

echo "Test 11: bypass + READ_ONLY=1 → 放行,一個檔都不寫"
bypass_case 1 GOVERNANCE_READ_ONLY=1
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ "$ADDED" = "0" ]; then
  echo "  PASS  Test 11"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 11 (read-only wrote or blocked;exit=$EXIT added=$ADDED)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 11"
fi

echo "Test 12: bypass + 直接跑(沒有 adapter 的 runtime root)→ 放行,不寫"
bypass_case 1 -u GOVERNANCE_RUNTIME_ROOT
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ] && [ "$ADDED" = "0" ]; then
  echo "  PASS  Test 12"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 12 (direct probe wrote or blocked;exit=$EXIT added=$ADDED)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 12"
fi

echo "Test 13: 對照 —— 同一份內容不 bypass → 擋,而且不寫稽核紀錄"
bypass_case 0
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "M29 DS Anchor Preflight" && [ "$ADDED" = "0" ]; then
  echo "  PASS  Test 13"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 13 (control did not block or wrote;exit=$EXIT added=$ADDED)"
  FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 13"
fi

rm -rf "$FIXTURE"
rm -f "$TMP_TRANSCRIPT" "$TMP_TRANSCRIPT_WITH_READ"

# Test 14(2026-12-06,BL-153):產品登記過的共用層 packages/<名> 在範圍內;沒登記 = 不在範圍(對照組)
echo "Test 14: 登記過的共用層 wrap <Sidebar> 無 canonical read → 擋;沒登記 → 放行"
SHARED_PROJECT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${SHARED_PROJECT:-}" ] && [ -d "$SHARED_PROJECT" ] || { echo "❌ mktemp -d failed(SHARED_PROJECT)" >&2; exit 1; }
mkdir -p "$SHARED_PROJECT/packages/ui/src" "$SHARED_PROJECT/governance"
export GOVERNANCE_PROJECT_DIR="$SHARED_PROJECT"
SHARED_TRANSCRIPT="$SHARED_PROJECT/transcript.jsonl"
: > "$SHARED_TRANSCRIPT"
run_hook "$SHARED_PROJECT/packages/ui/src/Shell.tsx" "$CONTENT" "$SHARED_TRANSCRIPT"
if [ "$EXIT" = "0" ] && [ -z "$STDERR_TEXT" ]; then
  echo "  PASS  Test 14a(沒登記 → 放行,對照組)"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 14a (exit=$EXIT;stderr=${STDERR_TEXT:0:200})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 14a"
fi
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' > "$SHARED_PROJECT/governance/shared-workspaces.json"
run_hook "$SHARED_PROJECT/packages/ui/src/Shell.tsx" "$CONTENT" "$SHARED_TRANSCRIPT"
if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -q "M29 DS Anchor Preflight"; then
  echo "  PASS  Test 14b(登記過 → 擋)"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 14b (exit=$EXIT;stderr=${STDERR_TEXT:0:200})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 14b"
fi
unset GOVERNANCE_PROJECT_DIR
rm -rf "$SHARED_PROJECT"

# Test 15(BL-798):用 shell 讀規格也是讀;只提到路徑的指令不算
check15() { # $1 名稱;$2 期望結束碼;$3(可省)= stdout / stderr 要含的字
  if [ "$EXIT" = "$2" ] && { [ -z "${3:-}" ] || printf '%s%s' "$STDOUT_TEXT" "$STDERR_TEXT" | grep -qF "$3"; }; then
    echo "  PASS  $1"; PASS=$((PASS+1))
  else
    echo "  FAIL  $1 (exit=$EXIT 期望 $2;out=${STDOUT_TEXT:0:200} err=${STDERR_TEXT:0:200})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"
  fi
}
SIB_TMP=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${SIB_TMP:-}" ] && [ -d "$SIB_TMP" ] || { echo "❌ mktemp -d failed(SIB_TMP)" >&2; exit 1; }
SIB_TMP="$(cd "$SIB_TMP" && pwd -P)"
tool_record() { jq -nc --arg n "$1" --argjson i "$2" '{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",name:$n,input:$i}]}}'; }
bash_record() { tool_record Bash "$(jq -nc --arg c "$1" '{command:$c}')"; }
DS_TSX="/tmp/ds/packages/design-system/src/components/Button/button.tsx"
bash_record "cd /tmp/ds && sed -n '1,80p' packages/design-system/src/components/Button/button.spec.md" > "$SIB_TMP/shell-read.jsonl"
run_hook "$DS_TSX" "$CONTENT" "$SIB_TMP/shell-read.jsonl"
check15 "Test 15a: 用 sed -n 讀過規格 → 放行" 0
bash_record "git add packages/design-system/src/components/Button/button.spec.md" > "$SIB_TMP/shell-add.jsonl"
run_hook "$DS_TSX" "$CONTENT" "$SIB_TMP/shell-add.jsonl"
check15 "Test 15b: 只有 git add 提到規格路徑(沒讀)→ 擋" 2 "M29 DS Anchor Preflight"

# Test 16(BL-798):副本裡寫檔經正式入口 —— 看「寫的人自己的」對話紀錄;先前這支在副本整支不跑
SIB_REPO="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null)" || SIB_REPO=""
SIB_GROUP=$(jq -r '.hooks.PreToolUse | to_entries[] | select(any(.value.hooks[]; .hook == "check_ds_anchor_preflight.sh")) | .key' "$SCRIPT_DIR/../registrations.json" 2>/dev/null) || SIB_GROUP=""
if [ -n "$SIB_REPO" ] && [ -n "$SIB_GROUP" ] && SIB_REPO="$(cd "$SIB_REPO" && pwd -P)" && git clone -q --shared --no-checkout "$SIB_REPO" "$SIB_TMP/copy" 2>/dev/null; then
  mkdir -p "$SIB_TMP/main/subagents"
  tool_record Read '{"file_path":"/x/packages/design-system/src/components/Button/button.spec.md"}' > "$SIB_TMP/main.jsonl"
  cp "$SIB_TMP/main.jsonl" "$SIB_TMP/main/subagents/agent-read0001.jsonl"
  bash_record 'git status' > "$SIB_TMP/main/subagents/agent-noread01.jsonl"
  run_copy_write() { # $1 = agent_id(空 = 不是子代理)
    local payload out="$SIB_TMP/out" err="$SIB_TMP/err"
    payload=$(jq -cn --arg fp "$SIB_TMP/copy/packages/design-system/src/components/Probe/probe.tsx" --arg c "$CONTENT" --arg tx "$SIB_TMP/main.jsonl" --arg a "$1" \
      '{hook_event_name:"PreToolUse",tool_name:"Write",tool_input:{file_path:$fp,content:$c},transcript_path:$tx,session_id:"bl798"} + (if $a == "" then {} else {agent_id:$a} end)')
    EXIT=0
    (cd "$SIB_REPO" && printf '%s' "$payload" | env -i HOME="$HOME" PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}" GOVERNANCE_READ_ONLY=1 \
      node scripts/run-provider-hook.mjs --provider claude --event PreToolUse --group "$SIB_GROUP") > "$out" 2> "$err" || EXIT=$?
    STDOUT_TEXT=$(cat "$out"); STDERR_TEXT=$(cat "$err")
  }
  # 同一組還有別的寫入閘(新建 tsx 缺檔頭等)會擋,所以看的是「這支有沒有判擋」,不看整組的結束碼
  anchor_verdict() { # $1 名稱;$2 = blocked / quiet;$3(可省)= 另要出現的字
    local got=quiet
    printf '%s%s' "$STDOUT_TEXT" "$STDERR_TEXT" | grep -qF 'M29 DS Anchor Preflight' && got=blocked
    [ "$got" = "$2" ] && EXIT=0 || EXIT="$got"
    check15 "$1" 0 "${3:-}"
  }
  run_copy_write noread01
  anchor_verdict "Test 16a: 子代理在副本寫 DS 元件、自己沒讀過規格(主 session 讀過不算)→ 擋" blocked
  run_copy_write read0001
  anchor_verdict "Test 16b: 同一次寫入、子代理自己讀過規格 → 這支不擋" quiet
  run_copy_write ""
  anchor_verdict "Test 16c: 不是子代理(主 session 直接寫副本)→ 看主 session 的紀錄,讀過 → 這支不擋" quiet
  run_copy_write missing01
  anchor_verdict "Test 16d: 找不到子代理的對話紀錄 → 照舊延後並通知,不猜" quiet "副本寫檔"
else
  echo "  FAIL  Test 16: 建不出副本(repo=${SIB_REPO:-無} group=${SIB_GROUP:-無})"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - Test 16"
fi
rm -rf "$SIB_TMP"

# Test 17:「寫過 owner 表 / 標記」只認 AI 自己寫的字。這支的擋下訊息也含那些字,會以工具結果或 user 訊息回到對話紀錄 —— 不算
echo "Test 17: 擋下訊息回到對話紀錄 → 原樣重送照擋"
ANCHOR_CONTENT='import { Sidebar } from "@qijenchen/design-system"; export default () => <Sidebar collapsible="icon" />'
anchor_words() { # $1 名稱 $2 預期 exit $3 對話紀錄
  printf '%s\n' "$3" > "$TMP_TRANSCRIPT"
  run_hook "/tmp/ds-product-template/apps/template/src/App.tsx" "$ANCHOR_CONTENT" "$TMP_TRANSCRIPT"
  if [ "$EXIT" = "$2" ]; then echo "  PASS  $1"; PASS=$((PASS+1)); else
    echo "  FAIL  $1 (exit=$EXIT)"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"; fi
}
anchor_words "Test 17a: 沒有任何依據 → 擋(取得訊息本體)" 2 '{"type":"user","message":{"role":"user","content":"做側欄"}}'
BLOCK_TEXT="$STDERR_TEXT"
anchor_words "Test 17b: 擋下訊息以工具結果回到紀錄 → 照擋" 2 \
  "$(jq -nc --arg m "$BLOCK_TEXT" '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"t1",is_error:true,content:$m}]}}')"
anchor_words "Test 17c: 擋下訊息以 user 訊息回到紀錄 → 照擋" 2 \
  "$(jq -nc --arg m "$BLOCK_TEXT" '{type:"user",message:{role:"user",content:$m}}')"
anchor_words "Test 17d: AI 自己寫了 owner 表 → 放行(另一面)" 0 \
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"| owner spec | canonical sentence | conflicting code |"}]}}'
anchor_words "Test 17e: AI 寫的檔帶 @story-baseline → 放行(另一面)" 0 \
  '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","name":"Write","input":{"file_path":"apps/a/src/B.tsx","content":"// @story-baseline: sidebar.stories.tsx#IconCollapse"}}]}}'

echo ""
echo "════ Results: $PASS PASS, $FAIL FAIL ════"
if [ "$FAIL" -gt 0 ]; then printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; fi
exit 0
