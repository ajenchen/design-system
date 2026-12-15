#!/bin/bash
# PreToolUse feedback gate: never use protected main/master as an editing workbench.
# Remote GitHub rulesets are the hard authority; this local hook catches the mistake earlier.
# SSOT: AGENTS.md # Git / release canonical + governance/memory/feedback_solo_dev_workflow.md
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements AGENTS.md#Git / release canonical 「**1 chat = 1 working branch + 1 PR**;protected `main` + required CI 不可繞過」 sha:457a92f9222c
# @implements-reviewed 2026-12-12: 這段改了 1.5 發版同意的覆蓋範圍 —— 「必須重新確認」改成「從同意那版起算的成品頁(含待決題)0 項才免重新確認」(BL-458,含同日規格核對改寫實;判定在 release-orchestrator.mjs consentReviewCoverage),另刪了退役清單那句重複的檔案指標;本處實作的那一句字沒變、意思沒變,判定不用改。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
set -uo pipefail

INPUT=$(cat 2>/dev/null || echo '{}')
TOOL=$(echo "$INPUT" | jq -r '.tool_name // .tool // ""' 2>/dev/null)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // .tool_input.path // .file_path // .path // ""' 2>/dev/null)
PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"

case "${TOOL:-}" in
  Edit|Write|MultiEdit|edit_file|write_file) ;;
  *) exit 0 ;;
esac

[ -n "${FILE_PATH:-}" ] || exit 0

# Do not police files outside this checkout. Relative paths are project-relative.
case "$FILE_PATH" in
  /*)
    case "$FILE_PATH" in "$PROJECT_DIR"/*) ;; *) exit 0 ;; esac
    ;;
esac

if [ "${GOVERNANCE_BYPASS_MAIN_WORKBENCH:-0}" = "1" ]; then
  exit 0
fi

CURRENT_BRANCH=$(git -C "$PROJECT_DIR" branch --show-current 2>/dev/null || echo "")
if [ "${CURRENT_BRANCH:-}" != "main" ] && [ "${CURRENT_BRANCH:-}" != "master" ]; then
  exit 0
fi

# .gitignore 命中、而且沒有被追蹤的路徑放行(2026-11-04,待辦 3i):main 保護的是「會進版本紀錄的檔」;
# tmp/ 這類 gitignore 的工作區本來就不會進任何 commit,擋它只會逼人改用別的方式寫檔(等於繞過)。
# 判法:先算路徑的實體位置(連結、.. 都解開)—— 實體位置要仍在 checkout 裡,再問 git check-ignore;
# check-ignore 對已追蹤的檔一律答「不是 ignored」,所以被強制加進版本紀錄的檔照樣擋。
# 算不出實體位置(沒有 python3、路徑跑出 checkout)或 git 失敗 = 照舊擋(fail closed)。
IGNORED_TARGET=$(python3 - "$PROJECT_DIR" "$FILE_PATH" <<'PY' 2>/dev/null
import os, sys
root = os.path.realpath(sys.argv[1])
target = sys.argv[2] if os.path.isabs(sys.argv[2]) else os.path.join(sys.argv[1], sys.argv[2])
real = os.path.realpath(target)
if real != root and not real.startswith(root + os.sep):
    sys.exit(1)
print(os.path.relpath(real, root))
PY
) || IGNORED_TARGET=""
if [ -n "$IGNORED_TARGET" ] && [ "$IGNORED_TARGET" != "." ] \
  && git -C "$PROJECT_DIR" check-ignore -q -- "$IGNORED_TARGET" 2>/dev/null; then
  exit 0
fi

# 寫回 main 已提交的內容放行(2026-12-14,BL-492):只限 Write(整份內容已知)、目標是本機 HEAD 上已追蹤的檔、
# 寫入內容與本機 HEAD 那一份逐位元組相同 —— 這一寫不讓工作樹比本機 HEAD 多出任何差異,等於把工作樹還原成本機已提交版。
# 精確範圍(2026-12-15,BL-533 A#5):比的是**本機** HEAD,不是遠端受保護的 main。本機 main 若有還沒推的 commit,
# HEAD 那一份本身就可能沒經過 PR —— 那些 commit 推不上受保護的 main(遠端 ruleset 擋 direct push),不歸本閘判;
# 本閘只保證「這一寫」不在本機 HEAD 之外再加東西。比對的路徑是解開連結之後的實體位置(上面的 IGNORED_TARGET):
# 經符號連結寫入時,比的是連結指到的那個檔在 HEAD 的內容,不是連結本身的 blob(連結文字)。
# 錨例:主資料夾的 .claude/settings.json 標了 skip-worktree、受平台保護,停在舊版;要還原成 main 已提交的現行版時,
# 本閘分不出「還原」與「在 main 上改」而先擋,平台的權限提示根本跳不出來(M36(b) 自家的鎖)。
# Edit / MultiEdit 不算(局部替換,結果要套完才知道)。HEAD 沒有這個檔、內容差一個位元組、沒有 python3、git 讀不到 = 照擋。
if [ "${TOOL:-}" = "Write" ] && [ -n "$IGNORED_TARGET" ] && [ "$IGNORED_TARGET" != "." ] \
  && printf '%s' "$INPUT" | python3 -c '
import json, subprocess, sys
payload = json.load(sys.stdin)
content = (payload.get("tool_input") or {}).get("content")
if not isinstance(content, str):
    sys.exit(1)
committed = subprocess.run(["git", "-C", sys.argv[1], "cat-file", "blob", "HEAD:" + sys.argv[2]], capture_output=True)
if committed.returncode != 0:
    sys.exit(1)
sys.exit(0 if committed.stdout == content.encode("utf-8") else 1)
' "$PROJECT_DIR" "$IGNORED_TARGET" 2>/dev/null; then
  exit 0
fi

cat >&2 <<EOF
🚨 PROTECTED-MAIN WORKBENCH BLOCKER(M28)
  target: ${FILE_PATH}
  branch: ${CURRENT_BRANCH}

main/master 只接受通過 required checks 的 PR merge；任何 repo 檔案都不得直接在主分支編輯。
User 說「開 branch」不是留在 main 編輯的豁免；必須先真的切到本任務唯一 working branch。

修法:
  git switch <existing-task-branch>
  # 若本任務尚無 branch，僅建立一條:
  git switch -c <provider>/<task>

Recovery only: GOVERNANCE_BYPASS_MAIN_WORKBENCH=1。此旗標不能繞過 GitHub ruleset。
EOF
exit 2
