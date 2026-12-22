#!/bin/bash
# Tests for enforce_home_charter.sh
#
# Hook gate:Write 新檔到 Level 1–9 classification dirs(provider hooks /
# skills / agents / commands / rules + packages/design-system/src/{components,
# patterns, tokens})時,verify charter README 存在 + file-name pattern
# 對齊 dir convention。
#
# Scenarios:
#   1. Non-Write tool → silent pass
#   2. Write to existing file → silent pass(only NEW files gate)
#   3. Write outside classification dirs → silent pass
#   4. Write new file inside classification dir → pass(charter exists)

set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../enforce_home_charter.sh"

[ -x "$HOOK" ] || { echo "FATAL: hook not executable"; exit 1; }

PASS=0; FAIL=0; FAILED=""

run_hook() {
  local payload="$1"
  STDOUT=$(echo "$payload" | bash "$HOOK" 2>&1); EXIT=$?
}

# Test 1: Read tool(non-Write)→ silent pass
echo "Test 1: non-Write tool → silent pass"
run_hook '{"tool_name":"Read","tool_input":{"file_path":"/tmp/x"}}'
if [ "$EXIT" = "0" ] && [ -z "$STDOUT" ]; then
  echo "  PASS  Test 1 silent pass on Read"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 1 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 1"
fi

# Test 2: Write to existing file → silent pass(only NEW files gate)
echo "Test 2: Write to existing file → silent pass"
TMP=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP\"}}"
if [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 2 silent pass on existing file"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 2 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 2"
fi
rm -f "$TMP"

# Test 3: Write new file outside classification dirs → silent pass
echo "Test 3: Write new file outside classification dirs → silent pass"
run_hook '{"tool_name":"Write","tool_input":{"file_path":"/tmp/random/new-file.tsx"}}'
if [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 3 silent pass on non-classified path"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 3 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 3"
fi

# Test 4: Write new file inside classification dir(charter exists)→ pass
echo "Test 4: Write new file in classified dir(charter exists)→ pass"
TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJ/.agents/skills"
echo "# Skills charter" > "$TMP_PROJ/.agents/skills/README.md"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/.agents/skills/new-skill/SKILL.md\"}}"
if [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 4 pass on charter-present dir"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 4 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 4"
fi
rm -rf "$TMP_PROJ"

# Test 5:unknown concrete provider is onboarded by registry fixture data only.
echo "Test 5: unknown provider managed home comes from registry data"
TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJ/corpus" "$TMP_PROJ/.orion/workflows"
echo "# Orion workflow charter" > "$TMP_PROJ/.orion/workflows/README.md"
cat > "$TMP_PROJ/corpus/providers.json" <<'EOF'
{
  "canonical": {"roots": {
    "hooks":"canonical/hooks", "skills":"canonical/skills", "contextForkAgents":"canonical/agents",
    "commands":"canonical/commands", "rules":"canonical/rules", "references":"canonical/references"
  }},
  "providers": [{
    "id":"orion", "instructionEntry":"ORION.md", "sharedInstructionEntry":"AGENTS.md",
    "skillDirectory":".orion/workflows",
    "adapter":{"repositoryManagedTrees":{"rules":".orion/rules"}}
  }]
}
EOF
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_CORPUS_ROOT="$TMP_PROJ/corpus" \
  GOVERNANCE_PROVIDER_REGISTRY=providers.json GOVERNANCE_PROVIDER=orion \
  run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/.orion/workflows/new/WORKFLOW.md\"}}"
if [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 5 registry-only future provider home recognized"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 5 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 5"
fi
rm -rf "$TMP_PROJ"

# Test 6:unsafe registry path fails closed before it can widen a managed home.
echo "Test 6: unsafe provider root fails closed"
TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJ/corpus"
cat > "$TMP_PROJ/corpus/providers.json" <<'EOF'
{
  "canonical":{"roots":{
    "hooks":"canonical/hooks","skills":"canonical/skills","contextForkAgents":"canonical/agents",
    "commands":"canonical/commands","rules":"canonical/rules","references":"canonical/references"
  }},
  "providers":[{
    "id":"orion","instructionEntry":"ORION.md","sharedInstructionEntry":"AGENTS.md",
    "skillDirectory":"../escape","adapter":{"repositoryManagedTrees":{}}
  }]
}
EOF
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_CORPUS_ROOT="$TMP_PROJ/corpus" \
  GOVERNANCE_PROVIDER_REGISTRY=providers.json GOVERNANCE_PROVIDER=orion \
  run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/new-file.md\"}}"
if [ "$EXIT" = "70" ] && echo "$STDOUT" | grep -q 'GOVERNANCE_INTEGRITY:HOME_CHARTER_MANAGED_ROOTS_UNAVAILABLE'; then
  echo "  PASS  Test 6 traversal path rejected"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 6 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 6"
fi
rm -rf "$TMP_PROJ"

# Tests 7-10:待辦唯一住處(2026-11-28)。有正本的 repo 擋正本外新建的清單檔;consumer repo(沒有正本)不擋。
TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJ/governance/backlog" "$TMP_PROJ/tmp/work/notes"
echo '{}' > "$TMP_PROJ/governance/backlog/items.json"

echo "Test 7: new tmp/work/notes/TRACKER.md in a repo with the backlog canonical → block"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/tmp/work/notes/TRACKER.md\"}}"
if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q 'governance/backlog/items.json'; then
  echo "  PASS  Test 7 handoff tracker blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 7 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 7"
fi

echo "Test 8: new docs/MASTER-TODO.md and 待辦清單.md → block"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/docs/MASTER-TODO.md\"}}"
E1="$EXIT"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/tmp/待辦清單.md\"}}"
if [ "$E1" = "2" ] && [ "$EXIT" = "2" ]; then
  echo "  PASS  Test 8 todo-named lists blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 8 (exit=$E1/$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 8"
fi

echo "Test 9: control — canonical home file, code named todo-*.ts, ordinary notes file → pass"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/governance/backlog/notes.md\"}}"
E1="$EXIT"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/src/todo-utils.ts\"}}"
E2="$EXIT"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/tmp/work/notes/progress-bl.md\"}}"
if [ "$E1" = "0" ] && [ "$E2" = "0" ] && [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 9 non-list writes pass"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 9 (exit=$E1/$E2/$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 9"
fi
rm -rf "$TMP_PROJ"

echo "Test 10: consumer repo without the backlog canonical → same TRACKER.md passes"
TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
mkdir -p "$TMP_PROJ/tmp/work/notes"
GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "{\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$TMP_PROJ/tmp/work/notes/TRACKER.md\"}}"
if [ "$EXIT" = "0" ]; then
  echo "  PASS  Test 10 consumer repo not blocked"; PASS=$((PASS+1))
else
  echo "  FAIL  Test 10 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 10"
fi
rm -rf "$TMP_PROJ"

# Tests 11-15:scripts/ 子資料夾分類(BL-315 ②)。判定 = 本 repo scripts/lib/script-placement.mjs(連同它 import 的兩支 lib 複製進夾具 repo)。
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null)"
if [ -n "$REPO_ROOT" ] && [ -f "$REPO_ROOT/scripts/lib/script-placement.mjs" ]; then
  TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  mkdir -p "$TMP_PROJ/scripts/lib" "$TMP_PROJ/scripts/gates/static" "$TMP_PROJ/scripts/tools" "$TMP_PROJ/.github/workflows"
  for f in script-placement.mjs direct-run.mjs browser-gate-markers.mjs; do cp "$REPO_ROOT/scripts/lib/$f" "$TMP_PROJ/scripts/lib/$f"; done
  printf 'name: ci\non:\n  pull_request:\njobs:\n  x:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: node scripts/gates/static/wired-gate.mjs\n      - run: node scripts/gates/static/planned-gate.mjs\n' > "$TMP_PROJ/.github/workflows/ci.yml"
  printf '{"scripts":{}}\n' > "$TMP_PROJ/package.json"
  printf 'console.log(1)\n' > "$TMP_PROJ/scripts/gates/static/wired-gate.mjs"
  printf 'console.log(1)\n' > "$TMP_PROJ/scripts/tools/some-tool.mjs"
  git -C "$TMP_PROJ" init -q && git -C "$TMP_PROJ" add -A
  write_new() { GOVERNANCE_PROJECT_DIR="$TMP_PROJ" GOVERNANCE_PROVIDER=codex run_hook "$(jq -cn --arg p "$TMP_PROJ/$1" --arg c "$2" '{tool_name:"Write",tool_input:{file_path:$p,content:$c}}')"; }

  echo "Test 11: new scripts/<file> directly under scripts/ → block and name the sub-folder"
  write_new scripts/new-check.mjs 'console.log(1)'
  if [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q 'scripts/ 第一層只放出貨給消費端的檔' && echo "$STDOUT" | grep -q 'scripts/tools/new-check.mjs'; then
    echo "  PASS  Test 11 top-level script blocked"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 11 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11"
  fi

  echo "Test 11b: file shipped to consumers at the same path (managed-repos.json) may sit at scripts/ first level"
  mkdir -p "$TMP_PROJ/infra/governance/inventory"
  printf '{"repos":[{"paths":[{"pattern":"scripts/setup-thing.mjs","mode":"upstream-managed"}]}]}\n' > "$TMP_PROJ/infra/governance/inventory/managed-repos.json"
  write_new scripts/setup-thing.mjs 'console.log(1)'
  E1="$EXIT"
  write_new scripts/tools/setup-thing.mjs 'console.log(1)'
  if [ "$E1" = "0" ] && [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q '出貨給消費端'; then
    echo "  PASS  Test 11b consumer-shipped file stays at first level"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 11b (exit=$E1/$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 11b"
  fi
  rm -f "$TMP_PROJ/infra/governance/inventory/managed-repos.json"

  echo "Test 12: paired test follows its subject (gates/static) — right folder passes, wrong folder blocks"
  write_new scripts/tests/gates/static/test-wired-gate.mjs 'console.log(1)'
  E1="$EXIT"
  write_new scripts/tests/tools/test-wired-gate.mjs 'console.log(1)'
  if [ "$E1" = "0" ] && [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q 'scripts/tests/gates/static/test-wired-gate.mjs'; then
    echo "  PASS  Test 12 test placement follows subject"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 12 (exit=$E1/$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 12"
  fi

  echo "Test 13: data file outside scripts/data → block;inside → pass"
  write_new scripts/tools/x-baseline.json '{}'
  E1="$EXIT"
  write_new scripts/data/x-baseline.json '{}'
  if [ "$E1" = "2" ] && [ "$EXIT" = "0" ]; then
    echo "  PASS  Test 13 data placement"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 13 (exit=$E1/$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 13"
  fi

  echo "Test 14: not-yet-wired gate may sit in gates/ (browser split must match);a CI-wired script written to tools/ → block"
  write_new scripts/gates/browser/new-browser-gate.mjs "import { chromium } from 'playwright'"
  E1="$EXIT"
  write_new scripts/gates/static/new-browser-gate2.mjs "import { chromium } from 'playwright'"
  E2="$EXIT"
  write_new scripts/tools/planned-gate.mjs 'console.log(1)'
  if [ "$E1" = "0" ] && [ "$E2" = "2" ] && [ "$EXIT" = "2" ] && echo "$STDOUT" | grep -q 'scripts/gates/static/planned-gate.mjs'; then
    echo "  PASS  Test 14 gate / tool split"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 14 (exit=$E1/$E2/$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 14"
  fi
  rm -rf "$TMP_PROJ"

  echo "Test 15: repo without scripts/lib/script-placement.mjs (consumer) → top-level scripts/new.mjs passes"
  TMP_PROJ=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  [ -n "${TMP_PROJ:-}" ] && [ -d "$TMP_PROJ" ] || { echo "❌ mktemp -d failed(TMP_PROJ;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
  mkdir -p "$TMP_PROJ/scripts"
  write_new scripts/new.mjs 'console.log(1)'
  if [ "$EXIT" = "0" ]; then
    echo "  PASS  Test 15 consumer repo not blocked"; PASS=$((PASS+1))
  else
    echo "  FAIL  Test 15 (exit=$EXIT, output=$STDOUT)"; FAIL=$((FAIL+1)); FAILED="${FAILED}\n  - Test 15"
  fi
  rm -rf "$TMP_PROJ"
else
  echo "Tests 11-15: skipped — 這份 hook 測試不在設計系統 repo 裡(沒有 scripts/lib/script-placement.mjs,消費端)"
fi

echo ""
echo "════ Results: $PASS PASS, $FAIL FAIL ════"
if [ "$FAIL" -gt 0 ]; then
  echo "Failed:"
  printf "%b\n" "$FAILED"
  exit 1
fi
exit 0
