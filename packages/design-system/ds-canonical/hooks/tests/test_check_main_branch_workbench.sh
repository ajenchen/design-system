#!/bin/bash
# Tests for the protected-main editing feedback gate(M28).

set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_main_branch_workbench.sh"
[ -x "$HOOK" ] || { echo "FATAL: hook not executable: $HOOK"; exit 1; }

TMP_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_ROOT:-}" ] && [ -d "$TMP_ROOT" ] || { echo "❌ mktemp -d failed(TMP_ROOT;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_ROOT"' EXIT
REPO_MAIN="$TMP_ROOT/repo-main"
REPO_FEAT="$TMP_ROOT/repo-feature"

setup_repo() {
  local dir="$1" branch="$2"
  mkdir -p "$dir"
  git -C "$dir" init -q -b main 2>/dev/null || { git -C "$dir" init -q; git -C "$dir" checkout -q -b main; }
  git -C "$dir" config user.email test@example.invalid
  git -C "$dir" config user.name test
  printf 'seed\n' > "$dir/seed.txt"
  git -C "$dir" add seed.txt
  git -C "$dir" commit -qm seed
  [ "$branch" = main ] || git -C "$dir" checkout -q -b "$branch"
}
setup_repo "$REPO_MAIN" main
setup_repo "$REPO_FEAT" codex/feature

PASS=0
FAIL=0

run_hook() {
  local file_path="$1" project_dir="$2" tool="${3:-Edit}"
  local payload stdout_file stderr_file
  payload=$(jq -n --arg fp "$file_path" --arg tool "$tool" '{tool_name:$tool,tool_input:{file_path:$fp}}')
  stdout_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); stderr_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$project_dir" bash "$HOOK" >"$stdout_file" 2>"$stderr_file"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$stderr_file")
  rm -f "$stdout_file" "$stderr_file"
}

expect_pass() {
  local name="$1"
  if [ "$EXIT" = 0 ] && [ -z "$STDERR_TEXT" ]; then echo "  PASS  $name"; PASS=$((PASS+1));
  else echo "  FAIL  $name(exit=$EXIT)"; FAIL=$((FAIL+1)); fi
}
expect_block() {
  local name="$1"
  if [ "$EXIT" = 2 ] && echo "$STDERR_TEXT" | grep -qF 'PROTECTED-MAIN WORKBENCH BLOCKER'; then echo "  PASS  $name"; PASS=$((PASS+1));
  else echo "  FAIL  $name(exit=$EXIT)"; echo "$STDERR_TEXT"; FAIL=$((FAIL+1)); fi
}

echo "=== check_main_branch_workbench protected-main tests ==="
run_hook "$REPO_MAIN/README.md" "$REPO_MAIN" Read
expect_pass "1. read tool skips"

run_hook "$REPO_FEAT/README.md" "$REPO_FEAT"
expect_pass "2. edits on the task branch pass"

run_hook "$REPO_MAIN/packages/design-system/src/Foo.tsx" "$REPO_MAIN"
expect_block "3. production edit on main blocks"

run_hook "$REPO_MAIN/.claude/rules/meta-patterns.md" "$REPO_MAIN"
expect_block "4. governance/doc edit on main also blocks"

run_hook "$TMP_ROOT/outside.txt" "$REPO_MAIN"
expect_pass "5. file outside checkout skips"

payload=$(jq -n --arg fp "$REPO_MAIN/README.md" '{tool_name:"Edit",tool_input:{file_path:$fp}}')
stdout_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); stderr_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$REPO_MAIN" GOVERNANCE_BYPASS_MAIN_WORKBENCH=1 bash "$HOOK" >"$stdout_file" 2>"$stderr_file"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$stderr_file")
rm -f "$stdout_file" "$stderr_file"
expect_pass "6. local recovery override passes"

# 2026-11-04(待辦 3i):gitignore 命中、沒被追蹤的工作區放行;其餘照擋(兩面對照)
printf 'tmp/\n*.log\n' > "$REPO_MAIN/.gitignore"
git -C "$REPO_MAIN" add .gitignore && git -C "$REPO_MAIN" commit -qm ignore
mkdir -p "$REPO_MAIN/tmp/work" "$REPO_MAIN/src"
printf 'x\n' > "$REPO_MAIN/src/tracked.ts" && git -C "$REPO_MAIN" add src/tracked.ts
printf 'forced\n' > "$REPO_MAIN/tmp/forced.md" && git -C "$REPO_MAIN" add -f tmp/forced.md
git -C "$REPO_MAIN" commit -qm tracked
run_hook "$REPO_MAIN/tmp/work/notes.md" "$REPO_MAIN" Write
expect_pass "7. main 上寫 gitignore 的 tmp/ 工作檔 → 放行"
run_hook "tmp/work/notes.md" "$REPO_MAIN"
expect_pass "8. 相對路徑的 gitignore 工作檔 → 放行"
run_hook "$REPO_MAIN/src/tracked.ts" "$REPO_MAIN"
expect_block "9. 對照組:main 上改受追蹤檔 → 仍擋"
run_hook "$REPO_MAIN/tmp/forced.md" "$REPO_MAIN"
expect_block "10. 對照組:檔在 ignored 目錄、但被強制加進版本紀錄 → 仍擋"
run_hook "$REPO_MAIN/tmp/../src/tracked.ts" "$REPO_MAIN"
expect_block "11. 對照組:經 tmp/../ 繞回受追蹤檔 → 仍擋"
ln -s ../src "$REPO_MAIN/tmp/link"
run_hook "$REPO_MAIN/tmp/link/tracked.ts" "$REPO_MAIN"
expect_block "12. 對照組:ignored 目錄裡的連結指回受追蹤目錄 → 仍擋"
run_hook "$REPO_MAIN/src/new-file.ts" "$REPO_MAIN" Write
expect_block "13. 對照組:main 上新建沒被 ignore 的檔 → 仍擋"
NO_PY_BIN="$TMP_ROOT/no-python-bin"
mkdir -p "$NO_PY_BIN"
for tool in jq git cat dirname; do ln -s "$(command -v "$tool")" "$NO_PY_BIN/$tool"; done
payload=$(jq -n --arg fp "$REPO_MAIN/tmp/work/notes.md" '{tool_name:"Write",tool_input:{file_path:$fp}}')
stdout_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); stderr_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
set +e
printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$REPO_MAIN" PATH="$NO_PY_BIN" /bin/bash "$HOOK" >"$stdout_file" 2>"$stderr_file"
EXIT=$?
set -e
STDERR_TEXT=$(cat "$stderr_file")
rm -f "$stdout_file" "$stderr_file"
expect_block "14. 對照組:沒有 python3、算不出實體位置 → 不放行(fail closed)"

# 2026-12-14(BL-492):Write 的內容與 HEAD 已提交的那一份逐位元組相同 = 還原,放行;其餘照擋(兩面對照)
run_write() {
  local file_path="$1" content="$2" path_override="${3:-}"
  local payload stdout_file stderr_file
  payload=$(jq -n --arg fp "$file_path" --arg c "$content" '{tool_name:"Write",tool_input:{file_path:$fp,content:$c}}')
  stdout_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); stderr_file=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  if [ -n "$path_override" ]; then
    printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$REPO_MAIN" PATH="$path_override" /bin/bash "$HOOK" >"$stdout_file" 2>"$stderr_file"
  else
    printf '%s' "$payload" | GOVERNANCE_PROJECT_DIR="$REPO_MAIN" bash "$HOOK" >"$stdout_file" 2>"$stderr_file"
  fi
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$stderr_file")
  rm -f "$stdout_file" "$stderr_file"
}
mkdir -p "$REPO_MAIN/.claude"
printf '{\n  "hooks": {}\n}\n' > "$REPO_MAIN/.claude/settings.json"
git -C "$REPO_MAIN" add .claude/settings.json && git -C "$REPO_MAIN" commit -qm settings
printf '{ "stale": true }\n' > "$REPO_MAIN/.claude/settings.json"
run_write "$REPO_MAIN/.claude/settings.json" "$(git -C "$REPO_MAIN" show HEAD:.claude/settings.json)
"
expect_pass "15. main 上 Write 受追蹤檔、內容與 HEAD 逐位元組相同(還原已提交版)→ 放行"
run_write "$REPO_MAIN/.claude/settings.json" '{
  "hookz": {}
}
'
expect_block "16. 對照組:內容只差一個位元組(hooks → hookz)→ 仍擋"
run_write "$REPO_MAIN/.claude/settings.json" '{ "stale": true }
'
expect_block "17. 對照組:內容等於工作樹的舊版、不等於 HEAD → 仍擋"
run_write "$REPO_MAIN/src/brand-new.ts" 'x
'
expect_block "18. 對照組:HEAD 沒有這個檔(新檔)→ 仍擋"
run_write "$REPO_MAIN/.claude/settings.json" "$(git -C "$REPO_MAIN" show HEAD:.claude/settings.json)
" "$NO_PY_BIN"
expect_block "19. 對照組:沒有 python3、比不了內容 → 不放行(fail closed)"
run_hook "$REPO_MAIN/.claude/settings.json" "$REPO_MAIN" Edit
expect_block "20. 對照組:Edit(局部替換)同一檔 → 仍擋"

# 2026-12-15(BL-533 A#5):經符號連結寫入時,比的是連結指到的那個檔在 HEAD 的內容,不是連結本身的 blob(連結文字)。
# 對照組:若改成拿沒解開的路徑去讀 HEAD:<連結>,22 會被放行 —— 把連結文字寫進實體檔,工作樹就多出一份沒經過 PR 的內容。
mkdir -p "$REPO_MAIN/docs"
printf 'alpha\n' > "$REPO_MAIN/docs/a.md"
ln -s docs/a.md "$REPO_MAIN/alias.md"
git -C "$REPO_MAIN" add docs/a.md alias.md && git -C "$REPO_MAIN" commit -qm symlink
printf 'stale\n' > "$REPO_MAIN/docs/a.md"
run_write "$REPO_MAIN/alias.md" 'alpha
'
expect_pass "21. 經受追蹤的符號連結 Write、內容等於連結指到的檔在 HEAD 的版本 → 放行(還原)"
run_write "$REPO_MAIN/alias.md" "$(git -C "$REPO_MAIN" cat-file blob HEAD:alias.md)"
expect_block "22. 對照組:內容等於連結本身的 blob(連結文字 docs/a.md)、不等於實體檔 → 仍擋"

echo "Passed: $PASS / $((PASS + FAIL))"
[ "$FAIL" -eq 0 ]
