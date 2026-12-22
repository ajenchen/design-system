#!/bin/bash
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M28 「鐵律:1 chat(session)= 1 working branch + 1 PR」 sha:b196eaed9f7b
# @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「**禁止**:direct push main / 同 chat 多 branch 或多 PR」 sha:798549344510
# @implements-reviewed 2026-12-15: 五步表、1.5 發版同意、公開入口與禁止清單逐字搬到 「standard-release/SKILL.md」(BL-496;AGENTS.md 該段只留一句指向,語意一字未改);宣告改指新住處、引文不變,判定不用改
# @implements-reviewed 2026-12-16: standard-release 五步表加了 1.6 產品候選驗證、merge 那一列句尾加「產品在等的版本另要 1.6 的候選驗證收據」、readback 那一列加「發布後 session 專案資料夾以兩樹更新同步到發布的 commit」(機器正本早有的 session-project-folder-synced)、公開入口改成「公開入口只有四支」(加 release:candidate);本檔引的那一句一字未改,本檔的判定不用改(候選驗證的判定在 release-orchestrator.mjs productCandidateCoverage)
# @implements-reviewed 2026-12-18: 公開入口的手動落地改成帶 「--session-id <本 session 對話紀錄檔名>」(來源核對:依原話在那份對話紀錄找 user 打的那一則);本檔引的禁止清單「direct push main / 同 chat 多 branch 或多 PR」一字未改,攔截判定不受影響
set -uo pipefail
# PreToolUse hook: enforce protected-main solo-work canonical (M28)
# SSOT: governance/memory/feedback_solo_dev_workflow.md + AGENTS.md # Git / release canonical
#
# Blocks 3 violations:
#   R1. A second working branch in this project's repo in the same session(checkout -b or switch -c).
#       The session→branch record is enforcement state, not telemetry(_log-fire.sh
#       governance_enforcement_state_dir):遙測開不開都一樣有作用。2026-11-18 之前它住在遙測目錄裡,
#       遙測預設關 → R1 預設從不擋(knowledge-prune D4-01)。
#       R1 記不到、也就擋不到的情況(照實列):GOVERNANCE_READ_ONLY=1(CI replay、hooks:test)、
#       不經 adapter 直接跑本檔(沒有 GOVERNANCE_RUNTIME_ROOT)、payload 沒有 session_id、
#       runtime root 不是本 repo Git 目錄下的 governance-runtime(例:managed host 刻意給的停用 root)、
#       紀錄檔被換成 symlink / hard link(拒寫也拒讀)。
#       偵測寫法(2026-11-21 PROC-H,J-2931c7ba29):先經 hooks/lib/_deny_norm.py 的 canon_subs 拆子指令、
#       展開函式 / 變數包裝與 sh -c / eval、還原 git -C / -c / 別名 / 絕對路徑(deny 比對用的同一份正規化),
#       再認開分支的動作:checkout 的 -b / -B(前後可夾 -q 等旗標)、switch 的 -c / -C / --create / --force-create、
#       worktree add -b / -B、`git branch <名>`(不帶刪除 / 改名 / 列表類旗標)。改前只認 `git` 後面緊接
#       `checkout -b` / `switch -c`,`git checkout -q -b x`、`git switch --create x`、`git -C . checkout -b x`、
#       `git branch x && git switch x`、`git worktree add -b x ../wt` 五種都放行。
#       正規化載入失敗時退回改前的逐字比對(不因此放掉原本擋得到的寫法)。
#       仍認不到的(照實列):~/.gitconfig 的別名、函式回傳的指令名、`git branch -c / -C` 複製出來的分支。
#       只算開在本專案 repo 的分支(2026-11-21 PROC-H 審查必修):scratch clone 的本地分支不是 PR 分支
#       (SSOT「one session = one working branch = one pull request」),多包流程在各 clone 用 `git -C <clone> switch -c`、
#       `cd <clone> && git checkout -q -B` 開分支不能被記成本 session 的分支、也不能被擋。做法:hooks/lib/_deny_norm.py 的
#       canon_subs_at 從 payload 的 cwd(沒有 → 專案根)起算,經同一則的 cd 與 git -C 推出 git 作用的目錄,
#       拿它的 git common dir 和專案根的比(linked worktree 算同一個 repo)。推不出來的(本則沒定義的變數、指令替換、
#       --git-dir / GIT_DIR=)照改前的逐字比對。仍看不到的(照實列):( … ) 子 shell 裡的 cd 會被當成延續到括號外;
#       `cd <不存在的目錄>; git checkout -b x`(cd 失敗、git 其實在原目錄跑)會被當成不在本專案。
#   R2. Any direct push to main. PR is the only merge path.(同一份正規化:`git -C . push origin main` 也算)
#   R3. 沒查禁用字就用 `gh api` 把文字貼到公開 repo(PR / issue / 留言 / 發布說明的標題或內文)。
#       @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「PR 標題與內文、留言、發布說明貼出去之前,先存成檔跑 `node scripts/tools/public-push-check.mjs --text=<檔>`;沒查就貼的 `gh api` 由 `check_solo_workflow.sh` R3 擋下」 sha:55fde770b24e
#       同一則指令先跑 public-push-check.mjs --text 就放行;沒有那支程式的 repo(產品端)不管。
#       看不到的(照實列):指令寫在別的檔裡再執行、從網頁貼。那些由私有 repo 的定時掃描找。
# Tag/release lifecycle belongs to `release:auto` + protected workflows; the retired
# local release-preflight R4 branch must not insert a sixth standard release gate.
#
# Managed recovery override: GOVERNANCE_BYPASS_SOLO_WORKFLOW=1 in the hook host
# environment (audit-logged to solo-workflow-bypass.jsonl in the same enforcement state
# as R1, under the same conditions — telemetry not required). Command text can never
# activate the override.
#
# 違反歷史:本 hook 2026-05-08 codified — 同 session AI 開 5 個 branch + 2 PR
# 後 user 第 3 次糾正才升 mechanical (markdown rule + memory file 都不夠)。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

TRACK_NAME=session-branch-track.jsonl
BYPASS_NAME=solo-workflow-bypass.jsonl

# Enforcement state is resolved lazily — only on the R1 path. Resolving it costs python3 calls, and the
# vast majority of Bash calls are not git branch commands(see the early exit below; G4 複核二).
STATE_DIR=""
STATE_WRITES=0
TRACK_FILE=""
solo_enforcement_state_init() {
  STATE_DIR="$(governance_enforcement_state_dir 2>/dev/null)" || STATE_DIR=""
  [ -n "$STATE_DIR" ] || return 0
  # Same filename validation as telemetry(rejects symlink / hard link / non-regular file).
  TRACK_FILE="$(governance_runtime_file_path "$TRACK_NAME" "$STATE_DIR" 2>/dev/null)" || TRACK_FILE=""
  [ -n "$TRACK_FILE" ] && STATE_WRITES=1
  return 0
}

INPUT=$(cat 2>/dev/null || echo '{}')
TOOL_NAME=$(jq -r '.tool_name // .tool // empty' <<<"$INPUT" 2>/dev/null)
SESSION_ID=$(jq -r '.session_id // empty' <<<"$INPUT" 2>/dev/null)
# 這則 Bash 的起點目錄(provider payload 的 cwd);R1 用它推開分支開在哪個 repo。
PAYLOAD_CWD=$(jq -r 'if (.cwd | type) == "string" then .cwd else empty end' <<<"$INPUT" 2>/dev/null)

# === Managed recovery override ===
# Only a value injected into the hook host environment before the provider starts
# is authoritative. Treating a token in tool_input.command as an override would
# let the command being inspected disable its own guard.
if [ "${GOVERNANCE_BYPASS_SOLO_WORKFLOW:-0}" = "1" ]; then
  governance_append_enforcement_record "$BYPASS_NAME" \
    "$(jq -nc --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" --arg tool "$TOOL_NAME" --arg session "$SESSION_ID" \
      '{ts:$ts,tool:$tool,session:$session}' 2>/dev/null)" 2>/dev/null || true
  exit 0
fi

# 正規化的唯一實作(與 check_bash_command_shape.sh 的 deny 比對同一份)。python3 -B:不在 hooks/lib 留 __pycache__。
DENY_NORM_LIB="$(cd "$(dirname "$0")" && pwd)/lib/_deny_norm.py"

# Helper: R1 / R2 的偵測,一支 python 做完。stdin = 指令文字;argv[1] = r1 | r2;argv[2] = _deny_norm.py;
#   argv[3] = payload 的 cwd(這則 Bash 的起點目錄;沒有 → 專案根)。
#   r1:印出新分支名(結束碼 0),沒有開分支 → 1。r2:直接推 main → 0,否則 1。
#   載入正規化失敗 → 退回改前的逐字比對(shlex,引號裡的字不當指令)。
#   R1 只算開在本專案 repo 的分支(2026-11-21 PROC-H 修正):每條開分支的子指令,用 canon_subs_at 推出 git 作用的目錄
#   (起點 cwd → 同一則的 cd → git -C),拿它的 git common dir 和專案根的比 ——
#     同一個 repo(含它的 linked worktree)→ 算;別的 repo(scratch clone 等)、存在但不是 git repo、
#     寫死的路徑還不存在(同一則裡才 clone / mkdir 出來;同一則有 `git worktree add` 時不套這條)→ 不算;
#     推不出來(本則沒定義的變數、指令替換、--git-dir 等)或 git 讀不出來 → 照改前的逐字比對(只認 git 後面緊接 checkout -b / switch -c)。
#   R2 不看目錄:從 clone 推 main 一樣是推到同一個遠端。
detect_git_action() {
  python3 -I -B -c '
import importlib.util, os, shlex, subprocess, sys
mode, lib, start_cwd = sys.argv[1], sys.argv[2], sys.argv[3]
cmd = sys.stdin.read()

def legacy_tokens(text):
    try:
        return shlex.split(text, comments=True)
    except Exception:
        return []

def legacy_branch(text):
    # 改前(f87872c8)的逐字比對,原樣保留:git 後面緊接 checkout -b/-B 或 switch -c/-C。
    t = legacy_tokens(text)
    for i in range(len(t) - 3):
        if t[i] == "git" and ((t[i + 1] == "checkout" and t[i + 2] in ("-b", "-B"))
                              or (t[i + 1] == "switch" and t[i + 2] in ("-c", "-C"))):
            return t[i + 3]
    return None

subs = None
dn = None
try:
    spec = importlib.util.spec_from_file_location("_deny_norm", lib)
    dn = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(dn)
    subs = []
    for _raw, norm in dn.canon_subs(cmd):
        try:
            subs.append(shlex.split(norm))
        except Exception:
            continue
except Exception:
    subs = None
    dn = None
if subs is None:
    subs = [legacy_tokens(cmd)]

# 只拿掉「指定 repo 位置」的變數(-C 才是要量的目錄);其餘 GIT_CONFIG_* 等照 adapter 給的環境。
GIT_LOCATION_ENV = ("GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY",
                    "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_NAMESPACE", "GIT_PREFIX")
GIT_ENV = dict((k, v) for k, v in os.environ.items() if k not in GIT_LOCATION_ENV)
GIT_ENV["LC_ALL"] = "C"

def common_dir(d):
    # 回 (狀態, 路徑):("repo", git common dir 實體路徑) / ("none", None) = 確定不是 git repo / ("unknown", None)。
    try:
        r = subprocess.run(["git", "-C", d, "rev-parse", "--git-common-dir"], capture_output=True, text=True,
                           timeout=10, env=GIT_ENV, stdin=subprocess.DEVNULL)
    except Exception:
        return ("unknown", None)
    out = r.stdout.strip()
    if r.returncode == 0 and out:
        return ("repo", os.path.realpath(os.path.join(d, out)))
    if "not a git repository" in r.stderr:
        return ("none", None)
    return ("unknown", None)

def project_root():
    p = os.environ.get("GOVERNANCE_PROJECT_DIR", "").strip()
    if p:
        return p
    try:
        r = subprocess.run(["git", "-C", os.path.dirname(os.path.abspath(lib)), "rev-parse", "--show-toplevel"],
                           capture_output=True, text=True, timeout=10, env=GIT_ENV, stdin=subprocess.DEVNULL)
        return r.stdout.strip() if r.returncode == 0 else ""
    except Exception:
        return ""

def in_project(d, project_cd, makes_worktree):
    # True = 本專案 repo;False = 確定不是;None = 推不出來(呼叫端照改前逐字比對)。
    if not d or project_cd is None:
        return None
    if not os.path.exists(d):
        return None if makes_worktree else False
    st, cd = common_dir(d)
    if st == "repo":
        return cd == project_cd
    if st == "none":
        return False
    return None

NON_CREATE_BRANCH = {"-d", "-D", "--delete", "-m", "-M", "--move", "-c", "-C", "--copy", "-a", "--all", "-r",
                     "--remotes", "-l", "--list", "-v", "-vv", "--verbose", "--show-current", "--contains",
                     "--no-contains", "--merged", "--no-merged", "-u", "--unset-upstream", "--edit-description",
                     "--points-at", "--sort", "--format", "--column", "--no-column", "-h", "--help"}

def new_branch(t):
    for i in range(len(t) - 2):
        if t[i] != "git":
            continue
        sub, rest = t[i + 1], t[i + 2:]
        if sub == "checkout":
            for j, x in enumerate(rest):
                if x in ("-b", "-B") and j + 1 < len(rest):
                    return rest[j + 1]
        elif sub == "switch":
            for j, x in enumerate(rest):
                if x in ("-c", "-C", "--create", "--force-create") and j + 1 < len(rest):
                    return rest[j + 1]
                for pre in ("--create=", "--force-create="):
                    if x.startswith(pre) and len(x) > len(pre):
                        return x[len(pre):]
        elif sub == "worktree" and rest[:1] == ["add"]:
            for j, x in enumerate(rest[1:], 1):
                if x in ("-b", "-B") and j + 1 < len(rest):
                    return rest[j + 1]
        elif sub == "branch" and rest:
            if any(x in NON_CREATE_BRANCH or x.startswith(("--set-upstream-to", "--sort=", "--format=", "--points-at=",
                                                           "--contains=", "--merged=", "--no-merged=")) for x in rest):
                continue
            names = [x for x in rest if not x.startswith("-")]
            if names:
                return names[0]
    return None

def push_main(t):
    for i in range(len(t) - 2):
        if t[i] == "git" and t[i + 1] == "push":
            for j in range(i + 2, min(i + 6, len(t))):
                x = t[j]
                if x == "main" or x.endswith(":main") or x.endswith(" main"):
                    return True
    return False

if mode == "r1":
    if dn is None:
        b = legacy_branch(cmd)
        if b:
            print(b)
            sys.exit(0)
        sys.exit(1)
    proj = project_root()
    start = start_cwd if start_cwd and os.path.isdir(start_cwd) else (None if start_cwd else (proj or None))
    project_cd = None
    if proj and os.path.isdir(proj):
        st, cd = common_dir(proj)
        project_cd = cd if st == "repo" else None
    entries = []
    try:
        located = dn.canon_subs_at(cmd, start)
    except Exception:
        # 推目錄這段自己壞掉 → 退回改前的逐字比對(不靜默放掉改前擋得到的寫法)
        b = legacy_branch(cmd)
        if b:
            print(b)
            sys.exit(0)
        sys.exit(1)
    for raw, norm, d in located:
        try:
            entries.append((raw, shlex.split(norm), d))
        except Exception:
            continue
    makes_worktree = any(t[:3] == ["git", "worktree", "add"] for _, t, _ in entries)
    for raw, t, d in entries:
        b = new_branch(t)
        if not b:
            continue
        where = in_project(d, project_cd, makes_worktree)
        if where is True:
            print(b)
            sys.exit(0)
        if where is None:
            lb = legacy_branch(raw)
            if lb:
                print(lb)
                sys.exit(0)
    sys.exit(1)
sys.exit(0 if any(push_main(t) for t in subs) else 1)
' "$1" "$DENY_NORM_LIB" "${PAYLOAD_CWD:-}" 2>/dev/null
}
detect_git_new_branch() { detect_git_action r1; }
detect_push_main() { detect_git_action r2; }

if [ "$TOOL_NAME" = "Bash" ]; then
  COMMAND=$(jq -r '.tool_input.command // empty' <<<"$INPUT" 2>/dev/null)
  # === Rule 3: 貼到公開 repo 的文字先查禁用字 ===
  case "$COMMAND" in
    *public-push-check.mjs*--text*) ;;
    *gh*api*repos/ajenchen/design-system/*|*gh*api*repos/ajenchen/ds-product-template/*)
      if [ -f "${GOVERNANCE_PROJECT_DIR:-${CLAUDE_PROJECT_DIR:-.}}/scripts/tools/public-push-check.mjs" ] \
        && grep -Eq 'repos/ajenchen/(design-system|ds-product-template)/(issues|pulls|releases)' <<<"$COMMAND" \
        && grep -Eq "(-f|-F|--field|--raw-field)[ =]?[\"']?(body|title|name)=|--input" <<<"$COMMAND"; then
        cat >&2 <<EOF

┄┄┄ check_solo_workflow — R3 BLOCKER ┄┄┄

[P0 BLOCKER] 要貼到公開 repo 的文字還沒查禁用字

修法:把標題和內文存成檔,同一則指令先查再貼:
  node scripts/tools/public-push-check.mjs --text=<檔> && gh api … -F body=@<檔>
EOF
        exit 2
      fi ;;
  esac

  # R1 / R2 都只看 git 指令。不含 git 的指令(絕大多數 Bash 呼叫)直接放行,不再每次叫兩次 python3 ——
  # 缺 python3 時也不會因此把 `ls`、`brew install python3` 一起卡住(G4 複核二,2026-10-07)。
  case "$COMMAND" in *git*) ;; *) exit 0 ;; esac

  # === Rule 1: 1 session = 1 working branch ===
  # Use shlex tokenizer(quoted-string-safe)— quoted examples are not treated as commands.
  NEW_BRANCH=$(echo "$COMMAND" | detect_git_new_branch)
  if [ -n "$NEW_BRANCH" ]; then
    solo_enforcement_state_init

    if [ "$STATE_WRITES" = "1" ] && [ -f "$TRACK_FILE" ] && [ -n "$SESSION_ID" ]; then
      EXISTING=$(jq -rs --arg s "$SESSION_ID" 'map(select(.session_id == $s))[0].branch // empty' "$TRACK_FILE" 2>/dev/null)
      if [ -n "$EXISTING" ] && [ "$EXISTING" != "null" ] && [ "$EXISTING" != "$NEW_BRANCH" ]; then
        cat >&2 <<EOF

┄┄┄ check_solo_workflow — R1 BLOCKER (M28) ┄┄┄

[P0 BLOCKER] create second branch: $NEW_BRANCH

本 session ($SESSION_ID) 已有 working branch:
  → $EXISTING

❌ 1 session = 1 working branch (SSOT: governance/memory/feedback_solo_dev_workflow.md)。
   即使既有 branch 已 merged + deleted,本 session 內**不再開新 branch**。

修法:
  1. 重用既有 branch:
       git switch $EXISTING
     (若 local 已刪除，從 origin 的同名 branch 恢復；不要改開第二條。)
  2. 例外 recovery override:GOVERNANCE_BYPASS_SOLO_WORKFLOW=1 (audit logged)

違反史:本 session 已開 5 branch + 2 PR,M13 trigger 升 hook 防線。
EOF
        exit 2
      fi
    fi

    # Record new session branch (first creation OK)
    # jq 組 JSON(舊版 printf 直接塞字串:分支名帶 `"` 就寫出一行壞 JSON,之後 jq -s 整檔讀失敗 →
    # 每個 session 的 R1 都靜默放行)。
    if [ "$STATE_WRITES" = "1" ] && [ -n "$SESSION_ID" ] && [ -n "$NEW_BRANCH" ]; then
      governance_append_enforcement_record "$TRACK_NAME" \
        "$(jq -nc --arg s "$SESSION_ID" --arg b "$NEW_BRANCH" --arg t "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
          '{session_id:$s,branch:$b,created_at:$t}' 2>/dev/null)" 2>/dev/null || true
    fi
    exit 0
  fi

  # === Rule 2: direct push to main is never a supported path ===
  if echo "$COMMAND" | detect_push_main; then
    cat >&2 <<EOF

┄┄┄ check_solo_workflow — R2 BLOCKER (M28) ┄┄┄

[P0 BLOCKER] direct push to main

❌ protected main 只能透過單一 PR + required checks 合併。
	   Standing Authorization 也不是 direct-main bypass。

修法:
  1. push working branch
  2. create/update its single PR
		  3. required CI / conversations 全綠後用 PR merge；release 續作交給 release:auto
EOF
		    exit 2
		  fi
fi

exit 0
