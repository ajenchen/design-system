#!/bin/bash
# Tests for session_start_governance_check.sh
#
# Scenarios:
#   1. healthy project — silent
#   2. shared AGENTS.md 800 行(剛好在上限)— 安靜
#   3. shared AGENTS.md 801 行 — BLOCKER
#   4. corrections 41 筆 — BLOCKER;40 筆 — 安靜
#   6. hook count 27 — soft prune trigger
#   7. hook count > hard cap — BLOCKER
#   8. provider branch namespaces counted together
#   9. memory sync isolation between provider HOMEs
#  10. read-only replay cannot rewrite counters
#  11. neutral writer/reader loop ignores poison in provider-owned logs
#  12. divergence recovery guidance is delegated and non-destructive
#  13. provider view group reachability(Check 12)
#  14. 上次 prune 181 天 — BLOCKER;100 天 — 安靜(Check 2)
#  15. 靜態:hook 裡沒有「只累加、從不讀」的變數(含合成檔對照組)
#  16. memory 索引條數(Check 8):上限 +1 → BLOCKER;等於上限 → 不出 BLOCKER(soft 照舊);索引與檔數分開數;
#      上限讀 contract;量具失效 → 點名「量不到」;soft 增量棘輪(BL-017):條數 = 最近 prune commit 的 Phase0-After 第四格 → 靜默、
#      多 1 → 響、shallow / 第四格讀不出 → 「量不到」、squash 合回後同版新增 → 照響、舊的三格 → 照舊響
#  17. 主資料夾落後遠端 main(Check 13)
#  18. 雲端 session 把 Node 釘到 scripts/.node-version(Check 11 (f)):寫一行 / 冪等 / source 後拿到那版 / 本機不寫 / 版本不符點名 / 唯讀不寫
#  19. 真實入口 run-provider-hook.mjs 把 CLAUDE_CODE_REMOTE / CLAUDE_ENV_FILE 交到 hook(對照組:不帶就沒有)
#  20. 標了略過寫入、硬碟上卻沒有的檔(Check 14,BL-206):在 → 安靜;不在 → 點名資料夾 + 每組正本位置(BL-282:不交指令);
#      補回之後再開場安靜;沒標略過寫入的缺檔不歸這格;sparse checkout 不適用
#  21. 交辦句型(BL-282):判準讀 stop_self_audit.sh Mechanism 10 的同一份定義;改前的兩段開場說法必中(對照組),
#      Test 17 / 20 的開場輸出一律不中
#  (原 Test 5 fire-weighted gap 與 Test 10 的 benchmark fetch 那格,隨 Check 5 / Check 4 刪除而刪除,2026-11-18)

set -u

# Test 9 intentionally verifies an isolated provider-cache write. Do not inherit
# the read-only replay flag from the aggregate runner.
export GOVERNANCE_READ_ONLY=0

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../session_start_governance_check.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED=""

# BL-282(2026-12-06):開場輸出不得出現交辦句型。判準不另寫一份 —— 直接讀 stop_self_audit.sh Mechanism 10 的定義行
#(同一份字串;兩支 hook 說法對齊)。讀不到任何一個 → Test 21 紅,不當成「沒有交辦」。
HANDOFF_DEFS=$(grep -E '^[[:space:]]*(HANDOFF_CMD_REF|HANDOFF_CMD_HEAD|STRONG_HANDOFF_RE|WEAK_HANDOFF_RE|DIRECT_KEY_HEAD|DIRECT_HANDOFF_RE)=' \
  "$SCRIPT_DIR/../stop_self_audit.sh" 2>/dev/null || true)
HANDOFF_CMD_REF=""; HANDOFF_CMD_HEAD=""; STRONG_HANDOFF_RE=""; WEAK_HANDOFF_RE=""; DIRECT_KEY_HEAD=""; DIRECT_HANDOFF_RE=""
eval "$HANDOFF_DEFS"
handoff_phrase_in() { # $1 = 開場輸出的 JSON 或純文字;回 0 = 含交辦句型
  local text
  text=$(printf '%s' "$1" | jq -r '.governanceContext.message // empty' 2>/dev/null || true)
  [ -n "$text" ] || text="$1"
  LC_ALL=C grep -qE "(${STRONG_HANDOFF_RE})|(${WEAK_HANDOFF_RE})|(${DIRECT_HANDOFF_RE})" <<< "$text"
}

setup_proj() {
  TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  # 2026-05-08 fix:test isolation — empty memory dir 強制 hook 走 PROJECT_DIR scope,
  # committed repo memory is the only SSOT; isolate it inside the fixture.
  mkdir -p "$TMP_PROJ/.governance-hooks/tests" "$TMP_PROJ/governance/memory"
  # NOTE: deliberately NOT creating benchmarks dir(absent dir = no warning,
  # creating an empty one = "never fetched" warning fires)
  # codex stub:hook L270 env-smoke 檢查 node_modules/.bin/codex(cd 到 PROJECT_DIR 後相對)。
  # TMP_PROJ 無 node_modules → env-smoke「codex 缺」advisory 會 fire,污染 governance 斷言。
  # 放可執行 stub 讓 env-smoke deterministic 靜默,測試只驗 governance 邏輯(2026-05-30 加,
  # 修 env-smoke feature 加入後沒同步更 test 的 pre-existing 失敗)。
  mkdir -p "$TMP_PROJ/node_modules/.bin"
  printf '#!/bin/sh\n' > "$TMP_PROJ/node_modules/.bin/codex"
  chmod +x "$TMP_PROJ/node_modules/.bin/codex"
  # 5-line healthy provider-neutral bootstrap
  printf '%s\n' a b c d e > "$TMP_PROJ/AGENTS.md"
  # init git for last-prune check (no commits → -1)
  ( cd "$TMP_PROJ" && git init -q && git -c commit.gpgsign=false -c user.name=test -c user.email=t@t.com commit --allow-empty -m "init" -q ) 2>/dev/null
  TEST_GIT_DIR=$(git -C "$TMP_PROJ" rev-parse --absolute-git-dir)
  TEST_GIT_DIR=$(cd "$TEST_GIT_DIR" && pwd -P)
  GOVERNANCE_TEST_STATE="$TEST_GIT_DIR/governance-runtime"
  mkdir -p "$GOVERNANCE_TEST_STATE"
}

teardown_proj() { rm -rf "$TMP_PROJ"; }

run_hook() {
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  GOVERNANCE_PROJECT_DIR="$TMP_PROJ" \
    GOVERNANCE_RUNTIME_ROOT="$GOVERNANCE_TEST_STATE" \
    GOVERNANCE_STATE_DIR="$GOVERNANCE_TEST_STATE" \
    GOVERNANCE_CANONICAL_HOOK_ROOT=".governance-hooks" \
    GOVERNANCE_TELEMETRY_OPT_IN=0 \
    bash "$HOOK" < /dev/null > "$STDOUT" 2>&1
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); rm -f "$STDOUT"
}

# Test 1: healthy project → silent
echo "Test 1: healthy project silent"
setup_proj
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 1 healthy silent"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 1 (exit=$EXIT, output='$STDOUT_TEXT')"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 1"
fi
teardown_proj

# Test 2 / 3:Check 1 的邊界兩面 —— 800 行(剛好在上限)安靜、801 行 BLOCKER。
#   舊的 500 / 600 兩段只寫進不輸出的提醒變數,2026-11-18 刪除;這兩格證明刪的時候沒把 > 800 那段一起刪掉。
echo "Test 2: AGENTS.md 800 lines (at cap) stays silent"
setup_proj
yes '.' | head -800 > "$TMP_PROJ/AGENTS.md"
run_hook
if [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 2 silent at 800 lines"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 2 (output: $STDOUT_TEXT)"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 2"
fi
teardown_proj

echo "Test 3: AGENTS.md 801 lines → BLOCKER"
setup_proj
yes '.' | head -801 > "$TMP_PROJ/AGENTS.md"
run_hook
if [ "$EXIT" = "0" ] && echo "$STDOUT_TEXT" | grep -q "BLOCKER" && echo "$STDOUT_TEXT" | grep -qF "total 801 lines(hard cap 800 breached)"; then
  echo "  PASS  Test 3 hard-cap 800 BLOCKER at 801 lines"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 3 (output: $STDOUT_TEXT)"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 3"
fi
teardown_proj

# Test 4:Check 3 的邊界兩面 —— 41 筆 BLOCKER、40 筆安靜(舊的 > 20 soft 段已刪)。
echo "Test 4: corrections 41 → BLOCKER / 40 → silent"
setup_proj
yes '{}' | head -41 > "$GOVERNANCE_TEST_STATE/user-corrections.jsonl"
run_hook
OVER_OUT_4="$STDOUT_TEXT"; OVER_EXIT_4="$EXIT"
yes '{}' | head -40 > "$GOVERNANCE_TEST_STATE/user-corrections.jsonl"
run_hook
if [ "$OVER_EXIT_4" = "0" ] && echo "$OVER_OUT_4" | grep -q "BLOCKER" && echo "$OVER_OUT_4" | grep -qF "41 user-corrections pending(HARD THRESHOLD 40 breached)" \
  && [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ]; then
  echo "  PASS  Test 4 corrections 41 BLOCKER / 40 silent"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 4 (41: '${OVER_OUT_4:0:200}'; 40: '${STDOUT_TEXT:0:200}')"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 4"
fi
teardown_proj

# Test 6(2026-12-06 D6-B90 改寫):soft 門檻 = 增量棘輪。基準 = 最近一個帶 Phase0-After 的 commit 最後一行的第二格
# (/knowledge-prune 每個 prune commit 都寫);hook 數 = 基準 → 靜默,基準 + 1 → PRUNE_TRIGGERS。兩面都測(M32 對照組)。
fixture_commit() { git -C "$TMP_PROJ" -c commit.gpgsign=false -c user.name=test -c user.email=t@t.com commit --allow-empty -q -m "$1"; }
fake_hooks() { for i in $(seq 1 "$1"); do : > "$TMP_PROJ/.governance-hooks/check_fake_${i}.sh"; done; }
expect_hook_soft() {
  # $1 = 名稱;$2 = silent | trigger | unmeasured;$3 = trigger 時訊息必須含的字串
  local name="$1" want="$2" got
  if [ "$EXIT" != "0" ]; then got="exit-$EXIT"
  elif printf '%s' "$STDOUT_TEXT" | grep -q "Hook count.*量不到"; then got=unmeasured
  elif printf '%s' "$STDOUT_TEXT" | grep -q "Hook count"; then got=trigger
  else got=silent; fi
  if [ "$got" = "$want" ] && { [ "$want" = "silent" ] || printf '%s' "$STDOUT_TEXT" | grep -qF "$3"; }; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name(want $want, got $got;output: ${STDOUT_TEXT:0:240})"
    FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - $name"
  fi
}
echo "Test 6: hook count 增量棘輪(基準 = 最近一個 prune commit 的 Phase0-After)"
setup_proj
fixture_commit "prune(knowledge-prune D2-01): retire 一支 hook

Prune-Items: D2-01
Phase0-After: 5/27/100"
fixture_commit "後續一般 commit(沒有 Phase0-After,不得把基準洗掉)"
fake_hooks 27
run_hook
expect_hook_soft "Test 6a hook 數 = 基準 27 → 靜默(改前寫死 soft 26 會響)" silent
fake_hooks 28
run_hook
expect_hook_soft "Test 6b hook 數 28 = 基準 + 1 → PRUNE_TRIGGERS" trigger "Hook count 28 > 上次 prune 收尾時的 27"
teardown_proj

setup_proj
fixture_commit "squash 合回:同一則訊息有多行 Phase0-After,以最後一行為準

* prune(knowledge-prune D2-04): fixture

Phase0-After: 5/40/100
Phase0-After: 5/1,027/100"
fake_hooks 28
run_hook
expect_hook_soft "Test 6c 千分位逗號(1,027)照讀成 1027 → 28 沒超過、靜默" silent
teardown_proj

setup_proj
fixture_commit "squash 合回:最後一行比前面小

* prune(knowledge-prune D2-05): fixture

Phase0-After: 5/40/100
Phase0-After: 5/27/100"
fake_hooks 28
run_hook
expect_hook_soft "Test 6c' 同上但最後一行是 27 → 28 響(證明讀的是最後一行,不是第一行)" trigger "上次 prune 收尾時的 27"
teardown_proj

setup_proj
fake_hooks 27
run_hook
expect_hook_soft "Test 6d 完整歷史裡沒有任何 prune commit → soft 不適用、靜默(hard cap 由 Test 7 驗)" silent
teardown_proj

setup_proj
fixture_commit "prune(knowledge-prune D2-02): fixture

Phase0-After: 5/27/100"
fixture_commit "淺層邊界(之後把這個 commit 標成 shallow,上面那個 prune commit 就看不到)"
git -C "$TMP_PROJ" rev-parse HEAD > "$(git -C "$TMP_PROJ" rev-parse --absolute-git-dir)/shallow"
fake_hooks 27
run_hook
expect_hook_soft "Test 6e shallow clone 看不到基準 → 印「量不到」(量不到 ≠ 沒有變多,M37)" unmeasured "shallow clone"
teardown_proj

setup_proj
fixture_commit "prune(knowledge-prune D2-03): fixture

Phase0-After: 5/待量/100"
fake_hooks 27
run_hook
expect_hook_soft "Test 6f 最後一行 Phase0-After 讀不出 hook 數 → 印「量不到」" unmeasured "讀不出 hook 數"
teardown_proj

setup_proj
rm -rf "$TMP_PROJ/.governance-hooks"
run_hook
expect_hook_soft "Test 6g hook 根目錄不存在 → 印「量不到」(改前默默當成 0 支、什麼都不說)" unmeasured "hook 根目錄 .governance-hooks 不在"
teardown_proj

# Test 7: Hook count > hard cap → BLOCKER
# Cap 從 SSOT(session_start_governance_check.sh `HOOK_COUNT" -gt N`)動態讀,避免 cap 升級後測試 re-drift。
# Anchor:2026-05-29 cap 已升 45→60 但本測試寫死 46/「hard 45」→ CI hook-test 失敗 → 連帶 storybook
# build + GitHub Pages deploy 全卡(deploy-storybook job gated 在 Verify pass)。改動態讀後永不 drift。
HARD_CAP=$(grep -oE 'HOOK_COUNT" -gt [0-9]+' "$HOOK" | grep -oE '[0-9]+' | head -1)
echo "Test 7: hook count > hard cap ${HARD_CAP} → BLOCKER (cap 從 SSOT 讀)"
setup_proj
for i in $(seq 1 $((HARD_CAP + 5))); do
  : > "$TMP_PROJ/.governance-hooks/check_fake_${i}.sh"
done
run_hook
if [ "$EXIT" = "0" ] && echo "$STDOUT_TEXT" | grep -q "BLOCKER" && echo "$STDOUT_TEXT" | grep -qE "hard ${HARD_CAP}"; then
  echo "  PASS  Test 7 hook count hard BLOCKER (cap ${HARD_CAP})"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7 (output: ${STDOUT_TEXT:0:200})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 7"
fi
teardown_proj

# Test 8: every registry-declared provider branch namespace participates in one sprawl count.
echo "Test 8: Claude + Codex branch namespaces are counted together"
setup_proj
( cd "$TMP_PROJ" && git branch claude/one && git branch codex/two )
export GOVERNANCE_BRANCH_NAMESPACES_JSON='["claude/","codex/"]'
run_hook
unset GOVERNANCE_BRANCH_NAMESPACES_JSON
if [ "$EXIT" = "0" ] && echo "$STDOUT_TEXT" | grep -q "Local branch sprawl 2" && echo "$STDOUT_TEXT" | grep -q "claude/,codex/"; then
  echo "  PASS  Test 8 provider-neutral branch sprawl"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8 (output: ${STDOUT_TEXT:0:300})"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 8"
fi
teardown_proj

# Test 9: optional memory sync is provider runtime data; Codex never guesses a Claude HOME cache.
echo "Test 9: two HOME / two-provider memory sync isolation"
setup_proj
mkdir -p "$TMP_PROJ/scripts" "$TMP_PROJ/home-claude" "$TMP_PROJ/home-codex"
printf '%s\n' \
  'import { mkdirSync, writeFileSync } from "node:fs"' \
  'import { join } from "node:path"' \
  'mkdirSync(join(process.env.HOME, ".provider-cache"), { recursive: true })' \
  'writeFileSync(join(process.env.HOME, ".provider-cache/synced"), "yes")' \
  'console.log("copied: 1")' \
  > "$TMP_PROJ/scripts/sync-fixture.mjs"
HOME="$TMP_PROJ/home-claude" GOVERNANCE_MEMORY_SYNC_SCRIPT="scripts/sync-fixture.mjs" run_hook
HOME="$TMP_PROJ/home-codex" GOVERNANCE_MEMORY_SYNC_SCRIPT="" run_hook
if [ -f "$TMP_PROJ/home-claude/.provider-cache/synced" ] && [ ! -e "$TMP_PROJ/home-codex/.provider-cache" ]; then
  echo "  PASS  Test 9 provider runtime controls HOME cache"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 9 (Claude marker=$(test -f "$TMP_PROJ/home-claude/.provider-cache/synced" && echo yes || echo no),Codex cache=$(test -e "$TMP_PROJ/home-codex/.provider-cache" && echo yes || echo no))"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 9"
fi
teardown_proj

# Test 10: read-only SessionStart must not rewrite tracked counters.
#   (原本這格還放了一支假 fetch.sh 驗「不會去抓 benchmark」—— 那是 Check 4 的格,Check 4 已刪,2026-11-18。
#   任何寫入仍由下面的整樹指紋抓。)
echo "Test 10: read-only replay has zero workspace writes"
setup_proj
mkdir -p "$TMP_PROJ/scripts/tools"
cat > "$TMP_PROJ/scripts/tools/sync-governance-counters.mjs" <<'EOF'
import { writeFileSync } from 'node:fs'
if (!process.argv.includes('--check')) writeFileSync('counter-was-rewritten', 'bad\n')
EOF
BEFORE_TREE=$(find "$TMP_PROJ" -type f -print0 | sort -z | xargs -0 shasum)
export GOVERNANCE_READ_ONLY=1
run_hook
export GOVERNANCE_READ_ONLY=0
AFTER_TREE=$(find "$TMP_PROJ" -type f -print0 | sort -z | xargs -0 shasum)
if [ "$EXIT" = "0" ] && [ "$BEFORE_TREE" = "$AFTER_TREE" ] && [ ! -e "$TMP_PROJ/counter-was-rewritten" ]; then
  echo "  PASS  Test 10 read-only tree fingerprint is exact"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 10 (exit=$EXIT,counter=$(test -e "$TMP_PROJ/counter-was-rewritten" && echo yes || echo no))"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 10"
fi
teardown_proj

# Test 11: provider-owned poison is ignored; the neutral runtime feedback loop is live.
echo "Test 11: neutral feedback wins over provider-owned poison"
setup_proj
mkdir -p "$TMP_PROJ/.claude/logs"
yes '{}' | head -45 > "$TMP_PROJ/.claude/logs/user-corrections.jsonl"
run_hook
POISON_OUTPUT="$STDOUT_TEXT"
yes '{}' | head -45 > "$GOVERNANCE_TEST_STATE/user-corrections.jsonl"
: > "$TMP_PROJ/.claude/logs/user-corrections.jsonl"
run_hook
if [ -z "$POISON_OUTPUT" ] && echo "$STDOUT_TEXT" | grep -q "HARD THRESHOLD 40"; then
  echo "  PASS  Test 11 neutral feedback loop ignores .claude poison"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 11 (poison='${POISON_OUTPUT:0:120}',neutral='${STDOUT_TEXT:0:120}')"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11"
fi
teardown_proj

# Test 12: recovery guidance must remain delegated, non-destructive and protected.
echo "Test 12: divergence recovery guidance is delegated and non-destructive"
if ! grep -qF "git reset --hard" "$HOOK" \
  && grep -qF "git pull --ff-only" "$HOOK" \
  && grep -qF "Standing Authorization" "$HOOK" \
  && grep -qF "recovery branch" "$HOOK" \
  && grep -qF "protected PR" "$HOOK" \
  && grep -qF "禁止 reset、force rewrite 或 ruleset bypass" "$HOOK" \
  && ! grep -qF "取得 user 明確授權" "$HOOK"; then
  echo "  PASS  Test 12 delegated protected recovery without destructive rewrite"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 12 destructive, approval-gated, or incomplete divergence guidance"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 12"
fi

# Test 13: Check 12(2026-09-24)—— 產生檢視漏掉一群 hook 時,SessionStart 必須在 soft 通道印出提示(exit 0、不阻擋)。
#   fixture 用**真實**的 provider-view-group-reachability-invariant.mjs 與它讀的每一份文件的原樣副本
#   (腳本以自己所在目錄的上一層當 ROOT,所以整組搬進 TMP_PROJ 就能對 fixture 文件跑)。
#   儀器先有對照組:文件齊全時腳本本身要綠、hook 要安靜;之後才拿掉 claude 檢視 PreToolUse 最後一群,
#   要求 hook 點名該 event / 群組序號與失去覆蓋的 hook 名。序號與 hook 名都從 fixture 文件算,不寫死。
echo "Test 13: Check 12 provider 檢視漏群組 → SessionStart soft 提示"
setup_proj
REPO_ROOT_13="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
REGISTRY_13="packages/governance/canonical/providers.json"
REACH_REG_13=$(jq -r '.canonical.hookRegistrations' "$REPO_ROOT_13/$REGISTRY_13")
CLAUDE_VIEW_13=$(jq -r '.providers[] | select(.id == "claude") | .hookConfig' "$REPO_ROOT_13/$REGISTRY_13")
REACH_VIEWS_13=$(jq -r '.providers[] | select(.capabilities.nativeHooks == true and .hookConfigFormat == "json") | .hookConfig' "$REPO_ROOT_13/$REGISTRY_13")
FIXTURE_OK_13=1
for f in scripts/gates/static/provider-view-group-reachability-invariant.mjs scripts/lib/provider-runtime-contract.mjs \
         scripts/lib/provider-hook-output-transport.mjs \
         packages/governance/src/provider-review-binding.mjs packages/governance/src/canonical-order.mjs \
         "$REGISTRY_13" "$REACH_REG_13" $REACH_VIEWS_13; do
  if [ ! -f "$REPO_ROOT_13/$f" ]; then
    echo "  FAIL  Test 13 fixture source missing: $f"; FIXTURE_OK_13=0; break
  fi
  mkdir -p "$TMP_PROJ/$(dirname "$f")" && cp "$REPO_ROOT_13/$f" "$TMP_PROJ/$f"
done
if [ "$FIXTURE_OK_13" = "1" ]; then
  # 對照組:文件齊全 → 真實腳本在 fixture 裡要綠,hook 要安靜(證明 fixture 本身不是紅的來源)
  CONTROL_OUT_13=$(cd "$TMP_PROJ" && node scripts/gates/static/provider-view-group-reachability-invariant.mjs 2>&1); CONTROL_RC_13=$?
  run_hook
  CONTROL_HOOK_EXIT_13="$EXIT"; CONTROL_HOOK_OUT_13="$STDOUT_TEXT"
  # 弄壞:拿掉 claude 檢視 PreToolUse 最後一群;期望的群組序號 = 原群數 − 1,失去覆蓋的 hook 名從 registrations 讀
  GROUPS_13=$(jq -r '.hooks.PreToolUse | length' "$TMP_PROJ/$CLAUDE_VIEW_13")
  LOST_INDEX_13=$((GROUPS_13 - 1))
  LOST_HOOK_13=$(jq -r --argjson i "$LOST_INDEX_13" '.hooks.PreToolUse[$i].hooks[0].hook' "$TMP_PROJ/$REACH_REG_13")
  jq '.hooks.PreToolUse |= .[:-1]' "$TMP_PROJ/$CLAUDE_VIEW_13" > "$TMP_PROJ/view.tmp" && mv "$TMP_PROJ/view.tmp" "$TMP_PROJ/$CLAUDE_VIEW_13"
  run_hook
  if [ "$CONTROL_RC_13" = "0" ] && [ "$CONTROL_HOOK_EXIT_13" = "0" ] && [ -z "$CONTROL_HOOK_OUT_13" ] \
    && [ "$EXIT" = "0" ] \
    && echo "$STDOUT_TEXT" | grep -qF "本 session 有 hook 群組沒有派工入口" \
    && echo "$STDOUT_TEXT" | grep -qF "[claude] PreToolUse 第 ${LOST_INDEX_13} 群" \
    && echo "$STDOUT_TEXT" | grep -qF "失去覆蓋的 hook: ${LOST_HOOK_13}" \
    && echo "$STDOUT_TEXT" | grep -qF "重開 session" \
    && ! echo "$STDOUT_TEXT" | grep -q "BLOCKER"; then
    echo "  PASS  Test 13 齊全時安靜;漏群組時 soft 點名 PreToolUse 第 ${LOST_INDEX_13} 群 + ${LOST_HOOK_13}"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 13 (control: script rc=$CONTROL_RC_13 hook exit=$CONTROL_HOOK_EXIT_13 out='${CONTROL_HOOK_OUT_13:0:120}'; broken: exit=$EXIT out='${STDOUT_TEXT:0:400}')"
    FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 13"
  fi
else
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 13 (fixture source missing)"
fi
teardown_proj

# Test 14:Check 2 的邊界兩面 —— 上次 prune commit 在 181 天前 → BLOCKER;100 天前 → 安靜(舊的 > 90 soft 段已刪)。
#   日期寫進 fixture commit 的 committer date(Check 2 讀 %ct),相對於「現在」推導,不寫死日期(M37 第九種形狀)。
echo "Test 14: last prune 181 days → BLOCKER / 100 days → silent"
prune_commit_days_ago() {
  local ts=$(( $(date +%s) - $1 * 86400 - 60 ))
  ( cd "$TMP_PROJ" && GIT_AUTHOR_DATE="$ts +0000" GIT_COMMITTER_DATE="$ts +0000" \
      git -c commit.gpgsign=false -c user.name=test -c user.email=t@t.com \
      commit --allow-empty -q -m "${2:-prune(knowledge-prune fixture): days-ago prune

Prune-Items: D1-01
Phase0-After: 5/0/100}" )
}
setup_proj
prune_commit_days_ago 181
run_hook
OVER_OUT_14="$STDOUT_TEXT"; OVER_EXIT_14="$EXIT"
teardown_proj
setup_proj
prune_commit_days_ago 100
run_hook
SILENT_14="$EXIT|$STDOUT_TEXT"
teardown_proj
# 真的跑過是 181 天前;之後只是提到 prune、或一般 commit 照抄 trailer → 時鐘不得歸零(改前兩種都會)
setup_proj
prune_commit_days_ago 181
prune_commit_days_ago 9 "docs: 調整 /knowledge-prune 的說明;prune: 這個字也出現了"
prune_commit_days_ago 8 "docs(stories): 補依據

Prune-Items: D1-2
Phase0-After: 5/0/100"
run_hook
if [ "$OVER_EXIT_14" = "0" ] && echo "$OVER_OUT_14" | grep -q "BLOCKER" \
  && echo "$OVER_OUT_14" | grep -qF "Last /knowledge-prune was 181 days ago(HARD THRESHOLD 180 breached)" \
  && [ "$SILENT_14" = "0|" ] \
  && echo "$STDOUT_TEXT" | grep -qF "Last /knowledge-prune was 181 days ago"; then
  echo "  PASS  Test 14 prune 181d BLOCKER / 100d silent / 只提到 prune 的 commit 不歸零"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 14 (181d: '${OVER_OUT_14:0:200}'; 100d: '${SILENT_14:0:200}'; 只提到: '${STDOUT_TEXT:0:200}')"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 14"
fi
teardown_proj

# Test 14b(2026-12-22):全盤輪的 `Prune-Scope: full` 才算「上次」。
#   全盤 181 天前 + 局部輪 9 天前 → 照樣 BLOCKER(改前被局部輪歸零);全盤 100 天前 + 局部輪 9 天前 → 安靜。
echo "Test 14b: 局部輪不把 180 天的時鐘歸零"
FULL_14B="prune(knowledge-prune): 全盤輪收尾

Prune-Items: D1-01
Prune-Scope: full
Phase0-After: 5/0/100"
setup_proj
prune_commit_days_ago 181 "$FULL_14B"
prune_commit_days_ago 9
run_hook
OVER_14B="$STDOUT_TEXT"
teardown_proj
setup_proj
prune_commit_days_ago 100 "$FULL_14B"
prune_commit_days_ago 9
run_hook
if echo "$OVER_14B" | grep -qF "Last /knowledge-prune was 181 days ago" && [ "$EXIT|$STDOUT_TEXT" = "0|" ]; then
  echo "  PASS  Test 14b 局部輪不歸零 / 全盤 100 天前安靜"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 14b (181d: '${OVER_14B:0:200}'; 100d: '${STDOUT_TEXT:0:200}')"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 14b"
fi
teardown_proj

# Test 15:hook 裡不得有「只累加、從不讀」的變數(M37④:看起來像保護、其實沒有人看得到)。
#   2026-11-18 刪掉的舊提醒變數就是這種:Check 1 / 2 / 3 / 4 / 5 / 6 都往它累加,檔尾卻只輸出 BLOCKERS 與 PRUNE_TRIGGERS。
#   判法:形如 VAR="${VAR}…" 的累加變數,把它自己的累加片段拿掉之後,非註解行裡必須還讀得到 $VAR / ${VAR…}。
#   對照組:合成檔裡放一個只累加不讀的 DEAD(含 `cond && DEAD="${DEAD}…"` 這種不在行首的寫法)與一個有讀的 GOOD,
#   判法必須只點名 DEAD;之後拿真的 hook 跑,必須沒有任何名字。
echo "Test 15: no accumulate-only variables in the hook (static)"
dead_accumulators() {
  local file=$1 name code
  code=$(grep -vE '^[[:space:]]*#' "$file")
  for name in $(printf '%s\n' "$code" \
      | grep -oE '[A-Z_][A-Z0-9_]*="\$\{[A-Z_][A-Z0-9_]*\}' \
      | sed -E 's/^([A-Z0-9_]+)="\$\{([A-Z0-9_]+)\}$/\1 \2/' \
      | awk '$1 == $2 { print $1 }' | sort -u); do
    if ! printf '%s\n' "$code" | sed -E "s/${name}=\"\\\$\\{${name}\\}//g" \
        | grep -qE "\\\$\\{?${name}([^A-Za-z0-9_]|\$)"; then
      printf '%s\n' "$name"
    fi
  done
}
setup_proj
cat > "$TMP_PROJ/accumulator-fixture.sh" <<'EOF'
#!/bin/bash
GOOD=""
DEAD=""
GOOD="${GOOD}\n- read later"
DEAD="${DEAD}\n- never read"
[ -n "${X:-}" ] && DEAD="${DEAD}\n- never read either"
# a comment that mentions $DEAD does not count as a read
printf '%b' "$GOOD"
EOF
CONTROL_15=$(dead_accumulators "$TMP_PROJ/accumulator-fixture.sh")
REAL_15=$(dead_accumulators "$HOOK")
if [ "$CONTROL_15" = "DEAD" ] && [ -z "$REAL_15" ]; then
  echo "  PASS  Test 15 control names DEAD only; hook has no accumulate-only variable"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 15 (control='${CONTROL_15}' expected 'DEAD'; hook='${REAL_15}' expected empty)"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 15"
fi
teardown_proj

# Test 16:Check 8 數的是 MEMORY.md 的索引條目(和 CI 的 validate-memory-contract.mjs 同一個函式),上限讀 contract.json。
#   fixture 用真實的 validate-memory-contract.mjs 與 contract.json 原樣副本(腳本以自己所在目錄的上一層當 ROOT)。
#   上限從 contract.json 讀,不寫死(MAX_16)。各格:
#   (a) 索引 MAX+1 條、0 個內容檔 → BLOCKER(改前數檔數 = 0,會安靜 —— 這格分得出新舊數法)
#   (b) 索引 MAX 條 → 沒有 BLOCKER;soft(MAX−2)照舊進 PRUNE_TRIGGERS
#   (c) 索引 MAX−3 條 → 安靜
#   (d) 索引 MAX−3 條、MAX+2 個內容檔 → 安靜(改前數檔數會出 BLOCKER —— 這格也分得出新舊數法)
#   (e) contract 的 maxIndexEntries 改成 10、索引 11 條 → BLOCKER「hard 10」(證明上限是讀 contract 的)
#   (f) 有 contract、沒有 validator → PRUNE_TRIGGERS 點名「量不到」,不出 BLOCKER(量具失效不當成沒超標)
#   soft 增量棘輪(BL-017;基準 = 最近一個 prune commit 最後一行 Phase0-After 的第四格,2026-12-07 起讀訊息、不讀樹)。
#   (b) 沒有 prune commit = 照舊響,是這組的對照:
#   (g) 先一個 prune commit 記 MAX−2、後一個記 MAX−1,現在 MAX−1 條 → 靜默
#       (改前 ≥ MAX−2 就響;讀到較早那個 commit 也會響 —— 這格同時證明讀的是最近那個)
#   (h) prune commit 記 MAX−1,現在 MAX 條 → 響,點名基準 MAX−1,不出 BLOCKER
#   (i) 同 (g) 的條數,但 shallow clone 看不到 prune commit → 「量不到」(量不到 ≠ 沒有變多,M37)
#   (j) prune commit 在,第四格不是數字 → 「量不到」,點名第四格讀不出
#   (k) release squash 合回:一個 commit、樹裡 MAX−1 條(整版收尾),訊息裡 prune 那段記 MAX−2 → 響,點名基準 MAX−2
#       (0.1.0-beta.161 規格核對必修 1:改前讀那個 commit 的樹 = MAX−1,同版 prune 之後才加的條目被吃進基準 → 靜默)
#   (l) 本規則之前的三格 prune commit(沒有第四格)、現在 MAX−1 條 → 照舊響、要跑 prune(沒有基準 = 不放行)
echo "Test 16: Check 8 counts MEMORY.md index entries against contract maxIndexEntries"
REPO_ROOT_16="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
MAX_16=$(jq -r '.maxIndexEntries' "$REPO_ROOT_16/governance/memory/contract.json")
write_memory_index() {
  local i
  : > "$TMP_PROJ/governance/memory/MEMORY.md"
  for i in $(seq 1 "$1"); do
    printf -- '- [Entry %s](entry_%s.md) — fixture\n' "$i" "$i" >> "$TMP_PROJ/governance/memory/MEMORY.md"
  done
}
memory_fixture() {  # $1 = 索引條數;$2 = 要不要放 validator(1/0)
  mkdir -p "$TMP_PROJ/scripts/tools" "$TMP_PROJ/scripts/lib"
  cp "$REPO_ROOT_16/governance/memory/contract.json" "$TMP_PROJ/governance/memory/contract.json"
  [ "$2" = "1" ] && cp "$REPO_ROOT_16/scripts/tools/validate-memory-contract.mjs" "$TMP_PROJ/scripts/tools/validate-memory-contract.mjs"
  # validator 判「直接執行」用共用的 lib/direct-run.mjs(BL-325;它再 import 同資料夾的 browser-gate-markers.mjs),fixture 要一起放
  [ "$2" = "1" ] && cp "$REPO_ROOT_16/scripts/lib/direct-run.mjs" "$REPO_ROOT_16/scripts/lib/browser-gate-markers.mjs" "$TMP_PROJ/scripts/lib/"
  write_memory_index "$1"
}
if printf '%s' "$MAX_16" | grep -qE '^[0-9]+$' && [ "$MAX_16" -ge 4 ]; then
  setup_proj; memory_fixture $((MAX_16 + 1)) 1; run_hook; A_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture "$MAX_16" 1; run_hook; B_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 3)) 1; run_hook; C_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 3)) 1
  for i in $(seq 1 $((MAX_16 + 2))); do : > "$TMP_PROJ/governance/memory/note_${i}.md"; done
  run_hook; D_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture 11 1
  jq '.maxIndexEntries = 10' "$TMP_PROJ/governance/memory/contract.json" > "$TMP_PROJ/contract.tmp" \
    && mv "$TMP_PROJ/contract.tmp" "$TMP_PROJ/governance/memory/contract.json"
  run_hook; E_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 + 1)) 0; run_hook; F_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  prune_commit_16() {  # 把目前的 governance/memory 與 scripts 一起提交成 prune commit;$2 = Phase0-After 第四格(空 = 舊的三格)
    git -C "$TMP_PROJ" add governance/memory scripts
    fixture_commit "prune(knowledge-prune D8-$1): fixture

Prune-Items: D8-$1
Phase0-After: 5/0/100${2:+/$2}"
  }
  setup_proj; memory_fixture $((MAX_16 - 2)) 1; prune_commit_16 01 $((MAX_16 - 2))
  write_memory_index $((MAX_16 - 1)); prune_commit_16 02 $((MAX_16 - 1))
  run_hook; G_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 1)) 1; prune_commit_16 03 $((MAX_16 - 1))
  write_memory_index "$MAX_16"
  run_hook; H_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 1)) 1; prune_commit_16 04 $((MAX_16 - 1))
  fixture_commit "淺層邊界(標成 shallow 之後,上面的 prune commit 看不到)"
  git -C "$TMP_PROJ" rev-parse HEAD > "$(git -C "$TMP_PROJ" rev-parse --absolute-git-dir)/shallow"
  run_hook; I_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 1)) 1; prune_commit_16 05 "待量"
  run_hook; J_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 1)) 1
  git -C "$TMP_PROJ" add governance/memory scripts
  fixture_commit "0.1.0-beta.999:整版 squash 合回(prune 之後同版又加了一條 memory)

* prune(knowledge-prune D8-06): fixture

Prune-Items: D8-06
Phase0-After: 5/0/100/$((MAX_16 - 2))

* 同版別包:memory 索引加一條(沒被 prune 判過)"
  run_hook; K_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  setup_proj; memory_fixture $((MAX_16 - 1)) 1; prune_commit_16 07
  run_hook; L_16="$EXIT|$STDOUT_TEXT"; teardown_proj
  CHECK_16=""
  case "$A_16" in "0|"*BLOCKER*"Memory index entries $((MAX_16 + 1))(hard ${MAX_16} = governance/memory/contract.json maxIndexEntries"*) ;; *) CHECK_16="${CHECK_16} a" ;; esac
  case "$B_16" in *BLOCKER*) CHECK_16="${CHECK_16} b" ;; "0|"*"Memory index entries ${MAX_16}(soft $((MAX_16 - 2)) trigger"*) ;; *) CHECK_16="${CHECK_16} b" ;; esac
  [ "$C_16" = "0|" ] || CHECK_16="${CHECK_16} c"
  [ "$D_16" = "0|" ] || CHECK_16="${CHECK_16} d"
  case "$E_16" in "0|"*BLOCKER*"Memory index entries 11(hard 10 = "*) ;; *) CHECK_16="${CHECK_16} e" ;; esac
  case "$F_16" in *BLOCKER*) CHECK_16="${CHECK_16} f" ;; "0|"*"Memory index 量不到"*) ;; *) CHECK_16="${CHECK_16} f" ;; esac
  [ "$G_16" = "0|" ] || CHECK_16="${CHECK_16} g"
  case "$H_16" in *BLOCKER*) CHECK_16="${CHECK_16} h" ;; "0|"*"Memory index entries ${MAX_16}(soft $((MAX_16 - 2)) trigger,${MAX_16} = hard cap)> 上次 prune 記下的 $((MAX_16 - 1)) 條"*) ;; *) CHECK_16="${CHECK_16} h" ;; esac
  case "$I_16" in *BLOCKER*) CHECK_16="${CHECK_16} i" ;; "0|"*"Memory index entries $((MAX_16 - 1))"*"增量基準量不到"*"shallow clone"*) ;; *) CHECK_16="${CHECK_16} i" ;; esac
  case "$J_16" in *BLOCKER*) CHECK_16="${CHECK_16} j" ;; "0|"*"Memory index entries $((MAX_16 - 1))"*"增量基準量不到"*"第四格讀不出"*) ;; *) CHECK_16="${CHECK_16} j" ;; esac
  case "$K_16" in *BLOCKER*) CHECK_16="${CHECK_16} k" ;; "0|"*"Memory index entries $((MAX_16 - 1))(soft $((MAX_16 - 2)) trigger,${MAX_16} = hard cap)> 上次 prune 記下的 $((MAX_16 - 2)) 條"*) ;; *) CHECK_16="${CHECK_16} k" ;; esac
  case "$L_16" in *BLOCKER*|*"上次 prune"*) CHECK_16="${CHECK_16} l" ;; "0|"*"Memory index entries $((MAX_16 - 1))(soft $((MAX_16 - 2)) trigger,${MAX_16} = hard cap):沒有上次的條數可比,當成變多. /knowledge-prune 評估要收掉哪幾條"*) ;; *) CHECK_16="${CHECK_16} l" ;; esac
  if [ -z "$CHECK_16" ]; then
    echo "  PASS  Test 16 index entries vs contract cap (a)–(l)"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 16 failing cells:${CHECK_16}"
    echo "    a='${A_16:0:220}'"; echo "    b='${B_16:0:220}'"; echo "    c='${C_16:0:220}'"
    echo "    d='${D_16:0:220}'"; echo "    e='${E_16:0:220}'"; echo "    f='${F_16:0:220}'"
    echo "    g='${G_16:0:220}'"; echo "    h='${H_16:0:220}'"; echo "    i='${I_16:0:220}'"; echo "    j='${J_16:0:220}'"
    echo "    k='${K_16:0:220}'"; echo "    l='${L_16:0:220}'"
    FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 16"
  fi
else
  echo "  FAIL  Test 16 contract maxIndexEntries unreadable or < 4: '${MAX_16}'"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 16 (contract unreadable)"
fi

# Test 17:Check 13 主資料夾落後遠端 main(2026-11-21 PROC-H,CG0-BEHIND-CHECK)。origin 用本機 bare repo,不連網。
#   (a) 沒設 origin → 安靜(Test 1 已涵蓋,這裡再鎖一次);(b) 跟遠端 main 同一個 commit → 安靜;
#   (c) 遠端多一個本機還沒抓的 commit → FIRST_REPLY 要點名、附 user 要打的那一行;
#   (d) fetch 之後(物件在本機)→ 說「落後 1 個 commit」;(e) 本機在遠端 main 之上(工作分支)→ Check 13 安靜;
#   (f) origin 指到不存在的 repo → 印「量不到」,不當成已同步。
# fixture 不靠 git 的預設分支名(2026-11-21 第五個合回點:CI「Governance hooks(Linux portability)」紅、macOS 綠):
#   Apple 的 git 由 CommandLineTools 的系統 gitconfig 設 init.defaultBranch=main,上游 git(Ubuntu CI)沒設 = master。
#   改前 bare origin 沿用預設;master 時 origin 的 HEAD 指向不存在的 master → clone 出來的 other 停在沒有 commit 的 master,
#   「remote ahead」變成無關的根 commit、push main 被拒(non-fast-forward)→ run_hook 留下的 set -e 讓整支測試在這裡
#   中途結束,沒有任何 FAIL 字樣。
#   現在:origin 照 GitHub 的樣子把 HEAD 指到 main、clone 指名 main;整段在預設 master / main 各跑一輪
#   (GIT_CONFIG_COUNT 追加一組 init.defaultBranch,本輪 setup_proj 的 git init 也照它),兩種預設在 macOS 與 Linux 上都量得到。
#   每一步另驗 fixture 前提(推上去了沒、遠端是不是剛好多一個 commit),不成立就點名「fixture」,不混成 hook 的紅,
#   也不讓 set -e 靜默中斷。
echo "Test 17: Check 13 main folder behind origin/main"
GIT_17=(-c commit.gpgsign=false -c user.name=test -c user.email=t@t.com)
CHECK_17=""
REPORT_17=""
test17_round() {
  local db="$1" pin="${GIT_CONFIG_COUNT:-0}" had_count="${GIT_CONFIG_COUNT+1}" saved_count="${GIT_CONFIG_COUNT-}"
  local fx="" base="" ahead="" a b c d e f
  export "GIT_CONFIG_KEY_${pin}=init.defaultBranch" "GIT_CONFIG_VALUE_${pin}=${db}" "GIT_CONFIG_COUNT=$((pin + 1))"
  REMOTE_17=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${REMOTE_17:-}" ] && [ -d "$REMOTE_17" ] || { echo "❌ mktemp -d failed(REMOTE_17;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  git init -q --bare "$REMOTE_17/origin.git" || fx="${fx} init-bare"
  git -C "$REMOTE_17/origin.git" symbolic-ref HEAD refs/heads/main || fx="${fx} origin-HEAD"
  setup_proj
  run_hook; a="$EXIT|$STDOUT_TEXT"
  git -C "$TMP_PROJ" remote add origin "$REMOTE_17/origin.git" || fx="${fx} remote-add"
  git -C "$TMP_PROJ" push -q origin HEAD:refs/heads/main 2>/dev/null || fx="${fx} push-base"
  base=$(git -C "$TMP_PROJ" rev-parse --verify -q 'HEAD^{commit}' 2>/dev/null) || base=""
  [ -n "$base" ] && [ "$(git -C "$REMOTE_17/origin.git" rev-parse --verify -q refs/heads/main 2>/dev/null)" = "$base" ] \
    || fx="${fx} origin-main≠HEAD"
  run_hook; b="$EXIT|$STDOUT_TEXT"
  git clone -q --branch main "$REMOTE_17/origin.git" "$REMOTE_17/other" 2>/dev/null || fx="${fx} clone"
  git -C "$REMOTE_17/other" "${GIT_17[@]}" commit -q --allow-empty -m "remote ahead" || fx="${fx} commit-ahead"
  git -C "$REMOTE_17/other" push -q origin HEAD:refs/heads/main 2>/dev/null || fx="${fx} push-ahead"
  ahead=$(git -C "$REMOTE_17/origin.git" rev-parse --verify -q refs/heads/main 2>/dev/null) || ahead=""
  [ -n "$ahead" ] && [ "$ahead" != "$base" ] \
    && [ "$(git -C "$REMOTE_17/origin.git" rev-parse --verify -q "${ahead}^" 2>/dev/null)" = "$base" ] \
    || fx="${fx} origin-not-1-ahead"
  run_hook; c="$EXIT|$STDOUT_TEXT"
  git -C "$TMP_PROJ" fetch -q origin 2>/dev/null || fx="${fx} fetch"
  run_hook; d="$EXIT|$STDOUT_TEXT"
  git -C "$TMP_PROJ" "${GIT_17[@]}" merge -q --ff-only origin/main 2>/dev/null || fx="${fx} ff-merge"
  git -C "$TMP_PROJ" "${GIT_17[@]}" commit -q --allow-empty -m "local work" || fx="${fx} commit-local"
  run_hook; e="$EXIT|$STDOUT_TEXT"
  git -C "$TMP_PROJ" remote set-url origin "$REMOTE_17/does-not-exist.git" || fx="${fx} set-url"
  run_hook; f="$EXIT|$STDOUT_TEXT"
  teardown_proj
  rm -rf "$REMOTE_17"
  unset "GIT_CONFIG_KEY_${pin}" "GIT_CONFIG_VALUE_${pin}"
  if [ -n "$had_count" ]; then export GIT_CONFIG_COUNT="$saved_count"; else unset GIT_CONFIG_COUNT; fi
  local cells=""
  [ -z "$fx" ] || cells="${cells} fixture(${fx# })"
  [ "$a" = "0|" ] || cells="${cells} a"
  [ "$b" = "0|" ] || cells="${cells} b"
  case "$c" in "0|"*"主資料夾沒有包含 GitHub 最新的 main"*"遠端 main 有本機還沒抓下來的 commit"*"兩樹更新"*"有未提交改動"*) ;; *) cells="${cells} c" ;; esac
  case "$d" in "0|"*"落後 1 個 commit"*"不把 git 指令交給 user"*) ;; *) cells="${cells} d" ;; esac
  # BL-282:落後時的說法不得是交辦(改前「請在自己的終端機打這一行」→ c / d 必中)
  handoff_phrase_in "${c#*|}" && cells="${cells} c(handoff)"
  handoff_phrase_in "${d#*|}" && cells="${cells} d(handoff)"
  # (e)(f) 的本機分支跟 origin/main 可能分叉,Check 9 照舊會出它自己的提示;這裡只看 Check 13 的兩種字樣。
  case "$e" in "0|"*"主資料夾沒有包含"*|"0|"*"量不到"*) cells="${cells} e" ;; "0|"*) ;; *) cells="${cells} e" ;; esac
  case "$f" in "0|"*"主資料夾沒有包含"*) cells="${cells} f" ;; "0|"*"落後 GitHub main 這次量不到"*) ;; *) cells="${cells} f" ;; esac
  if [ -n "$cells" ]; then
    CHECK_17="${CHECK_17} [init.defaultBranch=${db}]${cells}"
    REPORT_17="${REPORT_17}    [init.defaultBranch=${db}]
    a='${a:0:200}'
    b='${b:0:200}'
    c='${c:0:300}'
    d='${d:0:300}'
    e='${e:0:200}'
    f='${f:0:300}'
"
  fi
}
test17_round master
test17_round main
if [ -z "$CHECK_17" ]; then
  echo "  PASS  Test 17 behind check (a)–(f),init.defaultBranch = master / main 兩輪"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 17 failing cells:${CHECK_17}"
  printf '%s' "$REPORT_17"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 17"
fi

# Test 17b(2026-12-15,BL-542 第 2、3 點):連不上 GitHub 時改用本機已有的紀錄比(不需要網路)。
#   origin 指到不存在的 repo(= ls-remote 失敗,跟 12-15 開場逾時同一條路)。
#   (g) 本機有已發布的 v* tag 不在 HEAD 裡(主資料夾停在舊版)→ 點名那個版本、要「先同步再開工」,不得寫「不用為此停下」(改前就是這句);
#   (h) 同步之後(HEAD 包含那個 tag)→ 不點名、不要求同步,只印「量不到」;
#   (i) 沒有 tag、但本機 origin/main 比 HEAD 新 → 點名落後幾個 commit 並附同步做法。
echo "Test 17b: Check 13 offline fallback(local origin/main + published tags)"
CHECK_17B=""
setup_proj
git -C "$TMP_PROJ" remote add origin "$TMP_PROJ/does-not-exist.git" || CHECK_17B="${CHECK_17B} fixture(remote)"
BASE_17B=$(git -C "$TMP_PROJ" rev-parse HEAD)
git -C "$TMP_PROJ" "${GIT_17[@]}" checkout -q -b release-17b || CHECK_17B="${CHECK_17B} fixture(branch)"
git -C "$TMP_PROJ" "${GIT_17[@]}" commit -q --allow-empty -m "0.1.0-beta.165" || CHECK_17B="${CHECK_17B} fixture(commit)"
git -C "$TMP_PROJ" tag v0.1.0-beta.165 || CHECK_17B="${CHECK_17B} fixture(tag)"
git -C "$TMP_PROJ" "${GIT_17[@]}" checkout -q "$BASE_17B" 2>/dev/null || CHECK_17B="${CHECK_17B} fixture(checkout-old)"
run_hook; G_17B="$EXIT|$STDOUT_TEXT"
case "$G_17B" in "0|"*"先同步再開工"*"v0.1.0-beta.165"*"兩樹更新"*) ;; *) CHECK_17B="${CHECK_17B} g" ;; esac
case "$G_17B" in *"不用為此停下"*) CHECK_17B="${CHECK_17B} g(still-says-no-need-to-stop)" ;; esac
handoff_phrase_in "${G_17B#*|}" && CHECK_17B="${CHECK_17B} g(handoff)"
git -C "$TMP_PROJ" "${GIT_17[@]}" checkout -q release-17b 2>/dev/null || CHECK_17B="${CHECK_17B} fixture(checkout-new)"
run_hook; H_17B="$EXIT|$STDOUT_TEXT"
case "$H_17B" in "0|"*"先同步"*|"0|"*"兩樹更新"*) CHECK_17B="${CHECK_17B} h" ;; "0|"*"落後 GitHub main 這次量不到"*) ;; *) CHECK_17B="${CHECK_17B} h" ;; esac
git -C "$TMP_PROJ" tag -d v0.1.0-beta.165 >/dev/null || CHECK_17B="${CHECK_17B} fixture(tag-d)"
git -C "$TMP_PROJ" update-ref refs/remotes/origin/main "$(git -C "$TMP_PROJ" rev-parse HEAD)" || CHECK_17B="${CHECK_17B} fixture(track)"
git -C "$TMP_PROJ" "${GIT_17[@]}" checkout -q "$BASE_17B" 2>/dev/null || CHECK_17B="${CHECK_17B} fixture(checkout-old2)"
run_hook; I_17B="$EXIT|$STDOUT_TEXT"
case "$I_17B" in "0|"*"多 1 個 commit"*"兩樹更新"*) ;; *) CHECK_17B="${CHECK_17B} i" ;; esac
teardown_proj
if [ -z "$CHECK_17B" ]; then
  echo "  PASS  Test 17b offline fallback (g)(h)(i)"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 17b failing cells:${CHECK_17B}"
  printf '    g=%s\n    h=%s\n    i=%s\n' "${G_17B:0:400}" "${H_17B:0:300}" "${I_17B:0:400}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 17b"
fi

# Test 18:Check 11 (f) 雲端 session 把 Node 釘到 scripts/.node-version(2026-11-29 TPL154;workspace 回報 0.1.0-beta.153:
#   雲端映像的 session PATH 把預裝的 /opt/node22/bin 排在 /usr/local/bin 前面)。fixture 帶受管的 scripts/cloud-setup.sh 與
#   scripts/.node-version,CLOUD_SETUP_NODE_ROOT 指到暫存的假安裝位置(假 node 回報版本)。
#   (a) 雲端 + 環境檔 + 版本對 → 環境檔恰好一行 export(字面 $PATH)、hook 安靜;再跑一次仍一行(續接的 session 會再跑 SessionStart)
#   (b) source 環境檔後 command -v node = 假 node;對照組:不 source → 不是假 node
#   (c) 本機(沒有 GOVERNANCE_CLOUD_SESSION)→ 環境檔不變、安靜
#   (d) 版本不符 → 不寫、env-smoke 點名「Node 沒釘上」與實際版本、exit 0(不擋 session)
#   (e) 唯讀重播 → 不寫
echo "Test 18: cloud session pins Node from scripts/.node-version"
REPO_ROOT_18="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
CHECK_18=""
FX18=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${FX18:-}" ] && [ -d "$FX18" ] || { echo "❌ mktemp -d failed(FX18;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
setup_proj
mkdir -p "$TMP_PROJ/scripts"
cp "$REPO_ROOT_18/scripts/cloud-setup.sh" "$REPO_ROOT_18/scripts/.node-version" "$TMP_PROJ/scripts/" || CHECK_18="${CHECK_18} fixture(cp)"
V18=$(tr -d '[:space:]' < "$TMP_PROJ/scripts/.node-version")
mkdir -p "$FX18/good/node-v$V18/bin" "$FX18/bad/node-v$V18/bin"
printf '#!/bin/sh\necho v%s\n' "$V18" > "$FX18/good/node-v$V18/bin/node"
printf '#!/bin/sh\necho v0.0.1\n' > "$FX18/bad/node-v$V18/bin/node"
chmod +x "$FX18/good/node-v$V18/bin/node" "$FX18/bad/node-v$V18/bin/node"
GOOD_NODE_18="$FX18/good/node-v$V18/bin/node"
LINE_18="export PATH=\"$FX18/good/node-v$V18/bin:\$PATH\""
: > "$FX18/env-a"; : > "$FX18/env-c"; : > "$FX18/env-d"; : > "$FX18/env-e"
run_hook_18() { # <session env file> [VAR=VALUE ...]
  local env_file="$1"; shift
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  env -u GOVERNANCE_CLOUD_SESSION "$@" \
    GOVERNANCE_PROJECT_DIR="$TMP_PROJ" \
    GOVERNANCE_RUNTIME_ROOT="$GOVERNANCE_TEST_STATE" \
    GOVERNANCE_STATE_DIR="$GOVERNANCE_TEST_STATE" \
    GOVERNANCE_CANONICAL_HOOK_ROOT=".governance-hooks" \
    GOVERNANCE_TELEMETRY_OPT_IN=0 \
    GOVERNANCE_SESSION_ENV_FILE="$env_file" \
    bash "$HOOK" < /dev/null > "$STDOUT" 2>&1
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); rm -f "$STDOUT"
}
run_hook_18 "$FX18/env-a" GOVERNANCE_CLOUD_SESSION=true CLOUD_SETUP_NODE_ROOT="$FX18/good"
[ "$EXIT|$STDOUT_TEXT" = "0|" ] || CHECK_18="${CHECK_18} a1(${EXIT}:${STDOUT_TEXT:0:160})"
run_hook_18 "$FX18/env-a" GOVERNANCE_CLOUD_SESSION=true CLOUD_SETUP_NODE_ROOT="$FX18/good"
[ "$EXIT|$STDOUT_TEXT" = "0|" ] || CHECK_18="${CHECK_18} a2(${EXIT}:${STDOUT_TEXT:0:160})"
[ "$(cat "$FX18/env-a")" = "$LINE_18" ] || CHECK_18="${CHECK_18} a-file($(cat "$FX18/env-a" | head -c 200))"
SOURCED_18=$(bash -c 'source "$1"; command -v node' _ "$FX18/env-a" 2>/dev/null || true)
CONTROL_18=$(bash -c 'command -v node' 2>/dev/null || true)
[ "$SOURCED_18" = "$GOOD_NODE_18" ] || CHECK_18="${CHECK_18} b-sourced(${SOURCED_18})"
[ "$CONTROL_18" != "$GOOD_NODE_18" ] || CHECK_18="${CHECK_18} b-control(${CONTROL_18})"
run_hook_18 "$FX18/env-c" CLOUD_SETUP_NODE_ROOT="$FX18/good"
[ "$EXIT|$STDOUT_TEXT" = "0|" ] && [ ! -s "$FX18/env-c" ] || CHECK_18="${CHECK_18} c(${EXIT}:${STDOUT_TEXT:0:160})"
run_hook_18 "$FX18/env-d" GOVERNANCE_CLOUD_SESSION=true CLOUD_SETUP_NODE_ROOT="$FX18/bad"
case "$EXIT|$STDOUT_TEXT" in "0|"*"Node 沒釘上"*"v0.0.1"*"v$V18"*) ;; *) CHECK_18="${CHECK_18} d(${EXIT}:${STDOUT_TEXT:0:200})" ;; esac
[ ! -s "$FX18/env-d" ] || CHECK_18="${CHECK_18} d-file"
run_hook_18 "$FX18/env-e" GOVERNANCE_CLOUD_SESSION=true CLOUD_SETUP_NODE_ROOT="$FX18/good" GOVERNANCE_READ_ONLY=1
[ ! -s "$FX18/env-e" ] || CHECK_18="${CHECK_18} e"
teardown_proj
if [ -z "$CHECK_18" ]; then
  echo "  PASS  Test 18 cloud Node pin (a)–(e)"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 18 failing cells:${CHECK_18}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 18"
fi

# Test 19:真實入口 scripts/run-provider-hook.mjs 把 Claude 的 CLAUDE_CODE_REMOTE / CLAUDE_ENV_FILE 交到本 hook
#   (registry 的 environmentMap 對到 GOVERNANCE_CLOUD_SESSION / GOVERNANCE_SESSION_ENV_FILE)。改前兩個變數都被子環境白名單丟掉,
#   hook 永遠看不到雲端 session(2026-11-29 在 52663cc0 上實跑:環境檔 0 bytes、輸出沒有任何 Node 字樣)。
#   runner 一律在自己所在的 repo 上跑,Node 在不在 /opt 看機器:雲端容器裝過 → 環境檔多一行 /opt/node-v<版本>/bin;
#   其他機器 → env-smoke 點名「Node 沒釘上」。兩種結果都證明變數到了 hook。對照組:不帶 CLAUDE_CODE_REMOTE → 環境檔不變、沒有那句。
echo "Test 19: real provider entry delivers CLAUDE_CODE_REMOTE / CLAUDE_ENV_FILE to the hook"
RUNNER_19="$REPO_ROOT_18/scripts/run-provider-hook.mjs"
CHECK_19=""
: > "$FX18/env-19"; : > "$FX18/env-19c"
run_e2e_19() { # <session env file> [VAR=VALUE ...]
  local env_file="$1"; shift
  set +e
  E2E_OUT=$(cd "$REPO_ROOT_18" && printf '%s' '{"hook_event_name":"SessionStart","session_id":"node-pin-e2e","source":"startup"}' \
    | env -u CLAUDE_CODE_REMOTE -u GOVERNANCE_CLOUD_SESSION -u GOVERNANCE_SESSION_ENV_FILE "$@" CLAUDE_ENV_FILE="$env_file" \
      node "$RUNNER_19" --provider claude --hook session_start_governance_check.sh 2>&1)
  E2E_RC=$?
  set -e
}
if [ ! -f "$RUNNER_19" ]; then
  CHECK_19=" missing-runner"
else
  run_e2e_19 "$FX18/env-19" CLAUDE_CODE_REMOTE=true
  OPT_LINE_19="export PATH=\"/opt/node-v$V18/bin:\$PATH\""
  if [ "$E2E_RC" != 0 ]; then CHECK_19="${CHECK_19} remote-rc(${E2E_RC}:${E2E_OUT:0:200})"
  elif [ "$(cat "$FX18/env-19")" = "$OPT_LINE_19" ]; then :
  elif [ -s "$FX18/env-19" ] || ! grep -qF "Node 沒釘上" <<<"$E2E_OUT"; then CHECK_19="${CHECK_19} remote(file=$(head -c 120 "$FX18/env-19");out=${E2E_OUT:0:200})"
  fi
  run_e2e_19 "$FX18/env-19c"
  if [ "$E2E_RC" != 0 ] || [ -s "$FX18/env-19c" ] || grep -qF "Node 沒釘上" <<<"$E2E_OUT"; then
    CHECK_19="${CHECK_19} control(${E2E_RC}:${E2E_OUT:0:200})"
  fi
fi
rm -rf "$FX18"
if [ -z "$CHECK_19" ]; then
  echo "  PASS  Test 19 real entry carries the cloud session variables (and not without them)"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 19 failing cells:${CHECK_19}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 19"
fi

# Test 20:Check 14 標了略過寫入(skip-worktree)、硬碟上卻沒有的檔(2026-12-03,BL-206)。
#   (a) 標了、檔在 → 安靜;(b) 一整個技能資料夾不在硬碟上 + 另一個技能只缺一個檔 → FIRST_REPLY 點名兩組、缺幾檔、每組正本位置
#       (有 ds-canonical 正本的指正本,沒有的指 owner 分類表);(c) BL-282:不交指令(沒有 checkout-index 那一行、交辦判準不中);
#       檔補回之後再開場 → 安靜;
#   (d) 沒標略過寫入的檔不在硬碟上(git status 會報)→ 不歸這格;(e) sparse checkout(略過寫入是刻意的)→ 不適用。
echo "Test 20: Check 14 skip-worktree files missing on disk"
CHECK_20=""
setup_proj
GIT_20=(-c commit.gpgsign=false -c user.name=test -c user.email=t@t.com)
mkdir -p "$TMP_PROJ/.claude/skills/story-film/references" "$TMP_PROJ/.claude/skills/triage"
printf 'film\n' > "$TMP_PROJ/.claude/skills/story-film/SKILL.md"
printf 'ref\n' > "$TMP_PROJ/.claude/skills/story-film/references/shot-list.md"
printf 'triage\n' > "$TMP_PROJ/.claude/skills/triage/SKILL.md"
printf 'notes\n' > "$TMP_PROJ/.claude/skills/triage/notes.md"
printf 'plain\n' > "$TMP_PROJ/plain.md"
mkdir -p "$TMP_PROJ/packages/design-system/ds-canonical/skills/story-film"
printf 'film\n' > "$TMP_PROJ/packages/design-system/ds-canonical/skills/story-film/SKILL.md"
git -C "$TMP_PROJ" add -A && git -C "$TMP_PROJ" "${GIT_20[@]}" commit -q -m skills || CHECK_20="${CHECK_20} fixture(commit)"
git -C "$TMP_PROJ" ls-files -z -- .claude/skills | xargs -0 git -C "$TMP_PROJ" update-index --skip-worktree -- \
  || CHECK_20="${CHECK_20} fixture(skip-worktree)"
[ "$(git -C "$TMP_PROJ" ls-files -v -- .claude/skills | grep -c '^S ')" = 4 ] || CHECK_20="${CHECK_20} fixture(S≠4)"
run_hook
case "$EXIT|$STDOUT_TEXT" in "0|"*"略過寫入"*) CHECK_20="${CHECK_20} a" ;; "0|"*) ;; *) CHECK_20="${CHECK_20} a(exit=$EXIT)" ;; esac
PARK_20=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${PARK_20:-}" ] && [ -d "$PARK_20" ] || { echo "❌ mktemp -d failed(PARK_20;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mv "$TMP_PROJ/.claude/skills/story-film" "$PARK_20/" || CHECK_20="${CHECK_20} fixture(mv-dir)"
mv "$TMP_PROJ/.claude/skills/triage/notes.md" "$PARK_20/" || CHECK_20="${CHECK_20} fixture(mv-file)"
printf 'local edit\n' >> "$TMP_PROJ/.claude/skills/triage/SKILL.md"
[ -z "$(git -C "$TMP_PROJ" status --porcelain -- .claude)" ] || CHECK_20="${CHECK_20} fixture(status-not-silent)"
run_hook
B_20="$EXIT|$STDOUT_TEXT"
case "$B_20" in
  "0|"*"有 3 個檔在 git 裡、標了略過寫入"*".claude/skills/story-film(缺 2 檔;正本 packages/design-system/ds-canonical/skills/story-film)"*".claude/skills/triage(缺 1 檔;正本:查 infra/governance/protected-root-classification.json 的 owner)"*"直接讀上面列的正本"*) ;;
  *) CHECK_20="${CHECK_20} b" ;;
esac
# (c) BL-282:不交指令 —— 改前這裡有一行 `cd … && git ls-files … | xargs -0 git checkout-index …` 要 user 在自己的終端機打
case "$B_20" in *"checkout-index"*|*"終端機"*) CHECK_20="${CHECK_20} c(command)" ;; esac
handoff_phrase_in "${B_20#*|}" && CHECK_20="${CHECK_20} c(handoff)"
# 已在硬碟上的檔(triage/SKILL.md 有本機改動)checkout-index 不帶 -f 會略過並回非零 —— 只看缺的檔有沒有補回
git -C "$TMP_PROJ" ls-files -z -- .claude/skills | xargs -0 git -C "$TMP_PROJ" checkout-index -q --ignore-skip-worktree-bits -- >/dev/null 2>&1 || true
[ "$(cat "$TMP_PROJ/.claude/skills/story-film/SKILL.md" 2>/dev/null)" = film ] || CHECK_20="${CHECK_20} fixture(film-not-restored)"
[ "$(cat "$TMP_PROJ/.claude/skills/triage/notes.md" 2>/dev/null)" = notes ] || CHECK_20="${CHECK_20} fixture(notes-not-restored)"
run_hook
case "$EXIT|$STDOUT_TEXT" in "0|"*"略過寫入"*) CHECK_20="${CHECK_20} c(still-reported)" ;; "0|"*) ;; *) CHECK_20="${CHECK_20} c(exit=$EXIT)" ;; esac
mv "$TMP_PROJ/plain.md" "$PARK_20/" || CHECK_20="${CHECK_20} fixture(mv-plain)"
run_hook
case "$EXIT|$STDOUT_TEXT" in "0|"*"略過寫入"*) CHECK_20="${CHECK_20} d" ;; "0|"*) ;; *) CHECK_20="${CHECK_20} d(exit=$EXIT)" ;; esac
mv "$PARK_20/plain.md" "$TMP_PROJ/" || CHECK_20="${CHECK_20} fixture(mv-plain-back)"
mv "$TMP_PROJ/.claude/skills/triage/notes.md" "$PARK_20/notes-2.md" || CHECK_20="${CHECK_20} fixture(mv-notes-again)"
git -C "$TMP_PROJ" config core.sparseCheckout true
run_hook
case "$EXIT|$STDOUT_TEXT" in "0|"*"略過寫入"*) CHECK_20="${CHECK_20} e" ;; "0|"*) ;; *) CHECK_20="${CHECK_20} e(exit=$EXIT)" ;; esac
git -C "$TMP_PROJ" config core.sparseCheckout false
run_hook
case "$EXIT|$STDOUT_TEXT" in "0|"*"有 1 個檔在 git 裡、標了略過寫入"*) ;; *) CHECK_20="${CHECK_20} e(control:sparse-off-should-report)" ;; esac
teardown_proj
rm -rf "$PARK_20"
if [ -z "$CHECK_20" ]; then
  echo "  PASS  Test 20 skip-worktree files missing on disk are named with a restore line (and only those)"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 20 failing cells:${CHECK_20}"
  [ -n "${B_20:-}" ] && echo "    b='${B_20:0:600}'"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 20"
fi

# Test 21:交辦句型判準(BL-282)。判準本身要先證明會紅:讀得到 Mechanism 10 的六個定義、改前兩段開場說法必中、
#   改後的說法不中;Test 17 / 20 拿同一支 handoff_phrase_in 驗真實開場輸出。
echo "Test 21: session-start wording never hands commands to the user (Mechanism 10 detector)"
CHECK_21=""
for var_21 in HANDOFF_CMD_REF HANDOFF_CMD_HEAD STRONG_HANDOFF_RE WEAK_HANDOFF_RE DIRECT_KEY_HEAD DIRECT_HANDOFF_RE; do
  [ -n "${!var_21}" ] || CHECK_21="${CHECK_21} missing(${var_21})"
done
OLD_13_21='在你的第一則回覆就告訴 user:請在自己的終端機打這一行(AI 不替 user 跑;有未提交改動時 switch 會拒絕,先跟 user 確認怎麼處理,不要丟棄):'
OLD_14_21='原因是平台沙箱鎖住這些路徑,AI 寫不進去(不解鎖、不換路繞)。在你的第一則回覆就告訴 user:請在自己的終端機打這一行(只補寫缺的檔,已在硬碟上的不動):'
handoff_phrase_in "$OLD_13_21" || CHECK_21="${CHECK_21} control(old-check13-not-caught)"
handoff_phrase_in "$OLD_14_21" || CHECK_21="${CHECK_21} control(old-check14-not-caught)"
NEW_21=$(grep -E '由 AI 自己同步|不把指令交給 user' "$HOOK" || true)
[ -n "$NEW_21" ] || CHECK_21="${CHECK_21} new-wording-missing"
handoff_phrase_in "$NEW_21" && CHECK_21="${CHECK_21} new-wording-caught"
# 檔頭「Checks + thresholds」索引(AGENTS.md「# 治理 canonical」指它為門檻 SSOT)的 Check 13 / 14 兩列要跟行為同一個說法
#(BL-282 規格核對 M5:改了行為、檔頭還寫「user 在自己終端機打的那一行」)
HEADER_21=$(sed -n '/^#   13\. /,/^#   單檔行數上限/p' "$HOOK")
[ -n "$HEADER_21" ] || CHECK_21="${CHECK_21} header-index-missing"
printf '%s' "$HEADER_21" | grep -q '終端機' && CHECK_21="${CHECK_21} header-still-hands-command"
printf '%s' "$HEADER_21" | grep -q '兩樹更新' || CHECK_21="${CHECK_21} header-check13-stale"
printf '%s' "$HEADER_21" | grep -q '不交指令' || CHECK_21="${CHECK_21} header-check14-stale"
if [ -z "$CHECK_21" ]; then
  echo "  PASS  Test 21 handoff detector loads from stop_self_audit.sh, catches the old wording, passes the new"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 21 failing cells:${CHECK_21}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 21"
fi

# Test 22(2026-12-14,BL-497 兩面對照):開場輸出只給協調者 session。
#   子代理(輸入帶 agent_id)→ 三條通道都不輸出;壓縮後重跑(source = compact)→ 只留 BLOCKERS。
#   同一個專案狀態(AGENTS.md 801 行 = BLOCKER、hook 數比上次整理多 = 進 PRUNE_TRIGGERS),只差 hook 輸入。
run_hook_input() {  # $1 = hook 輸入 JSON
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$1" | GOVERNANCE_PROJECT_DIR="$TMP_PROJ" \
    GOVERNANCE_RUNTIME_ROOT="$GOVERNANCE_TEST_STATE" \
    GOVERNANCE_STATE_DIR="$GOVERNANCE_TEST_STATE" \
    GOVERNANCE_CANONICAL_HOOK_ROOT=".governance-hooks" \
    GOVERNANCE_TELEMETRY_OPT_IN=0 \
    bash "$HOOK" > "$STDOUT" 2>&1
  EXIT=$?
  set -e
  STDOUT_TEXT=$(cat "$STDOUT"); rm -f "$STDOUT"
}
CHECK_22=""
setup_proj
fixture_commit "prune(knowledge-prune D9-01): fixture

Prune-Items: D9-01
Phase0-After: 5/2/100"
fake_hooks 3
yes '.' | head -801 > "$TMP_PROJ/AGENTS.md"
run_hook_input '{"hook_event_name":"SessionStart","source":"startup"}'
printf '%s' "$STDOUT_TEXT" | grep -qF 'total 801 lines' || CHECK_22="${CHECK_22} startup-no-blocker"
printf '%s' "$STDOUT_TEXT" | grep -qF 'Hook count 3 > 上次 prune 收尾時的 2' || CHECK_22="${CHECK_22} startup-no-prune-trigger"
run_hook_input '{"hook_event_name":"SessionStart","source":"startup","agent_id":"a1b2c3d4"}'
{ [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ]; } || CHECK_22="${CHECK_22} subagent-not-silent"
run_hook_input '{"hook_event_name":"SessionStart","source":"compact"}'
printf '%s' "$STDOUT_TEXT" | grep -qF 'total 801 lines' || CHECK_22="${CHECK_22} compact-dropped-blocker"
printf '%s' "$STDOUT_TEXT" | grep -qF 'Hook count 3 > 上次 prune 收尾時的 2' && CHECK_22="${CHECK_22} compact-repeated-prune-trigger"
printf '\n' > "$TMP_PROJ/AGENTS.md"
run_hook_input '{"hook_event_name":"SessionStart","source":"compact"}'
{ [ "$EXIT" = "0" ] && [ -z "$STDOUT_TEXT" ]; } || CHECK_22="${CHECK_22} compact-without-blocker-not-silent"
run_hook_input '{"hook_event_name":"SessionStart","source":"resume"}'
printf '%s' "$STDOUT_TEXT" | grep -qF 'AUTO-RUN /knowledge-prune' || CHECK_22="${CHECK_22} resume-lost-prune-directive"
printf '%s' "$STDOUT_TEXT" | grep -qF '只有寫到 /knowledge-prune 的那幾行' || CHECK_22="${CHECK_22} resume-prune-directive-unscoped"
teardown_proj
echo "Test 22: SessionStart output only for the coordinator(subagent silent / compact keeps only BLOCKERS)"
if [ -z "$CHECK_22" ]; then
  echo "  PASS  Test 22 coordinator startup speaks; subagent silent; compact keeps BLOCKERS only; resume unchanged"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 22 failing cells:${CHECK_22}"
  FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 22"
fi

echo ""
echo "════ Results: $PASS PASS, $FAIL FAIL ════"
[ "$FAIL" -gt 0 ] && { printf "Failed:%b\n" "$FAILED"; exit 1; }
exit 0
