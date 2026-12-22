#!/bin/bash
# inject_deploy_url_after_push.sh — UserPromptSubmit + PostToolUse: 偵測 git push 後自動 inject deploy URL
# @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「**回報 Netlify deploy preview 連結**(`deploy-preview-<PR>--<site>.netlify.app`)給 user 檢視」
#
# Per user verbatim 2026-05-26:「完成部署之後都應該自動回吐部署的連結,每次必定自動回,不論是現在這個 session 還是其他的」
# Per user verbatim 2026-05-27:「不管在任何 repo,只要有部署東西到 netlify 上不管是否是 production 都應該要提供連結」
#
# Mechanism(2026-05-27 v2 expand scope per user complaint — DS GH Pages also auto-provide URL):
#   PostToolUse Bash:tool_input.command 含 `git push origin <branch>` → 偵測 → multi-target URL detection:
#     1. Netlify(scripts/deploy-url.mjs + .netlify/state.json)— PW + fork
#     2. Netlify dashboard-link(netlify.toml exists,no state.json)— PW with Netlify auto-build
#     3. GitHub Pages(.github/workflows/*.yml 含 pages action)— DS repo
#   → output URL list inject into AI context(下個 reply 必看到)
#
# 為何走 Hook(per shared governance Level 7 Hook 自動化):
#   - 不靠 AI 記得「每次推完都要 echo URL」(會忘記 — 本 session user 抓「你他媽到底做得怎樣」)
#   - 不靠 user 每次問「部署到哪?」(無聊重複)
#   - Hook 機械保證每 push 必觸發,跨 session / 跨 fork user 自動受惠
#
# Scope expanded(2026-05-27):
#   - Netlify CLI-linked (.netlify/state.json + scripts/deploy-url.mjs) → 直接 script 抓 URL
#   - Netlify dashboard-linked (netlify.toml + branch deploys) → 用 git remote 推導 site name
#   - GitHub Pages (.github/workflows/*.yml 含 pages.yml OR ci.yml deploy-pages) → 推導 GH Pages URL
#
# 對齊:canonical codex-collab skill PostToolUse pattern

HOOK_DIR="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)" || {
  printf 'GOVERNANCE_INTEGRITY: deploy URL hook directory is unavailable\n' >&2
  exit 70
}
source "$HOOK_DIR/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: canonical hook integrity helper is unavailable\n' >&2
  exit 70
}
source "$HOOK_DIR/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail
governance_hook_load_input
governance_hook_require_commands grep git sed awk tr tail
EVENT=$(printf '%s' "$INPUT" | jq -r '.hook_event_name // ""') \
  || governance_hook_integrity_fail 'deploy URL event could not be decoded'
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""') \
  || governance_hook_integrity_fail 'deploy URL tool name could not be decoded'
CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // ""') \
  || governance_hook_integrity_fail 'deploy URL command could not be decoded'

# Scope:PostToolUse Bash 且 cmd 含 git push to remote(main / branch)
[ "$EVENT" != "PostToolUse" ] && exit 0
[ "$TOOL" != "Bash" ] && exit 0

# Heuristic:detect `git push origin <branch>` patterns
# 2026-06-06 fix:要求 `git push` 在「命令邊界」(行首 / ; / && / || / $( )擋字串提及(`P='git push origin'`)。
# 2026-06-07 fix(對抗 sweep):容忍 env-prefix(`GIT_SSH_COMMAND=… git push`)/ `git -C <dir>` /
# push 前後任意 flag(`--force-with-lease` / `-f` / `--set-upstream` / `--no-verify` 等)。原本只認 `-u`
# → 漏 fire 在這些「真實 push」上 = 該吐 URL 卻沒吐,defeat hook purpose。
_ENVP='([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]+[[:space:]]+)*'
_GITPRE='git[[:space:]]+(-C[[:space:]]+[^[:space:]]+[[:space:]]+|-[A-Za-z][^[:space:]]*[[:space:]]+)*push'
_PUSHFLAGS='([[:space:]]+-{1,2}[A-Za-z][^[:space:]]*)*'
if ! grep -qE "(^|[;&|(])[[:space:]]*${_ENVP}${_GITPRE}${_PUSHFLAGS}[[:space:]]+origin\b" <<<"$CMD"; then
  exit 0
fi

ACTIVE_PROVIDER="${GOVERNANCE_PROVIDER:-${GOVERNANCE_SELF_PROVIDER:-}}"
provider_contract_available() {
  printf '%s' "$ACTIVE_PROVIDER" | grep -qE '^[a-z][a-z0-9-]*$' || return 1

  # A product hook may trust adapter bytes only when they are byte-for-byte the provider record in
  # the immutable manifest beside this shipped hook. An arbitrary direct-hook environment cannot
  # invent a provider/adapter; the verified dispatcher is what selects and exports this exact row.
  local hook_dir installed_manifest expected_adapter supplied_adapter
  hook_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd -P)" || return 1
  installed_manifest="$hook_dir/../manifest.json"
  if [ -f "$installed_manifest" ] && [ ! -L "$installed_manifest" ]; then
    [ -n "${GOVERNANCE_PROVIDER_ADAPTER_JSON:-}" ] || return 1
    expected_adapter=$(jq -ce --arg provider "$ACTIVE_PROVIDER" '
      .providerAdapters[$provider]
      | select(
      type == "object"
      and .schemaVersion == 1
      and (.capabilities | type == "object")
      and (.normalization | type == "object")
      and (.contextOutputTransport | type == "string" and length > 0)
      and (.stopDecisionTransport | type == "string" and length > 0)
      )
    ' "$installed_manifest" 2>/dev/null) || return 1
    supplied_adapter=$(printf '%s' "$GOVERNANCE_PROVIDER_ADAPTER_JSON" | jq -ce '.' 2>/dev/null) || return 1
    [ "$supplied_adapter" = "$expected_adapter" ]
    return
  fi

  # DS-author hooks and direct hermetic tests run through the canonical registry resolver. Load it
  # only for a real push: unrelated file edits/Bash commands must remain a strict no-op even when a
  # provider has no native hook surface or the optional deploy relay is unavailable.
  source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || return 1
  governance_provider_string_field instructionEntry >/dev/null 2>&1
}
provider_contract_available || {
  governance_hook_integrity_fail \
    "deploy URL provider contract is unavailable:${ACTIVE_PROVIDER:-<missing>}"
}

# 刪遠端分支不是部署:`--delete` / `-d`(寫在 origin 前或後都算)、`origin :<branch>` 整段跳過。
# 一條指令可以有好幾段 push(先刪舊的再推新的)→ 逐段判,取第一段「不是刪除」的當 PUSH_SEG;每一段都是刪除 → 不印。
# 單獨一個 `:`(= 推所有同名分支)不是刪除。
push_segment_deletes() { # push_segment_deletes <push 段>
  local words refspecs
  words=$(tr -d "\"'" <<<"$1" | tr -s '[:space:]' '\n')
  grep -qE '^(--delete|-[fnquv]*d)$' <<<"$words" && return 0
  refspecs=$(awk 'seen && !/^-/ && NF { print } $0 == "origin" { seen = 1 }' <<<"$words")
  [ -n "$refspecs" ] || return 1
  ! grep -qvE '^[+]?:.' <<<"$refspecs"
}
PUSH_SEGS=$(grep -oE "(^|[;&|(])[[:space:]]*${_ENVP}${_GITPRE}${_PUSHFLAGS}[[:space:]]+origin([[:space:]][^;&|]*)?" <<<"$CMD")
PUSH_SEG=""
while IFS= read -r _seg; do
  [ -n "$_seg" ] || continue
  if ! push_segment_deletes "$_seg"; then PUSH_SEG="$_seg"; break; fi
done <<<"$PUSH_SEGS"
[ -n "$PUSH_SEG" ] || exit 0
# 同一段裡夾著要刪的(`origin :old main`)→ 拿掉,下面取分支名才不會取到被刪的那一支
PUSH_SEG=$(sed -E "s/[[:space:]][\"']?[+]?:[^[:space:]]+//g" <<<"$PUSH_SEG")

CWD=$(pwd)
# 2026-06-07 fix:偵測「真實 working dir」作 deploy-target 偵測根,跨 repo push 不吐「錯 repo」URL
# (anchor:syncing ds-product-template 時吐成 DS 站台 URL)。優先 `git -C <dir>`;否則命令鏈中
# 「最後一個 cd」(= push 時 effective cwd,**非第一個**;`echo x && cd /other && git push` 必用 /other)。
_GITC=$(grep -m 1 -oE 'git[[:space:]]+-C[[:space:]]+[^[:space:]]+' <<<"$CMD" | sed -n '1p' | sed -E 's/.*-C[[:space:]]+//; s/^"//; s/"$//')
_LASTCD=$(echo "$CMD" | grep -oE '(^|[;&|(])[[:space:]]*cd[[:space:]]+[^;&|]+' | tail -1 | sed -E 's/.*cd[[:space:]]+//; s/[[:space:]]+$//; s/^"//; s/"$//')
for _d in "$_GITC" "$_LASTCD"; do
  if [ -n "$_d" ] && [ -d "$_d" ] && git -C "$_d" rev-parse --git-dir >/dev/null 2>&1; then CWD="$_d"; break; fi
done
URLS_FOUND=""
# 2026-06-07 ROOT fix:只從「git push ... origin <ref>」這一段擷取 branch,不是整條 compound command 的
# 第一個 `origin X`。否則 `git fetch origin --quiet && git push origin main` 會誤抓 fetch 段的 `--quiet`
# 當 branch → 推導 `--quiet--site` 404(此前 5 道 guard 都沒擋到,因 `--quiet` 全是合法 git ref 字元)。
# 隔出 push 段(到下個 command 分隔 ; & | 為止)後,取 origin 後第一個 token。
# PUSH_SEG 已在上面用同一 env/-C/flag-tolerant prefix 隔出(到下個分隔 ; & | 為止、跳過刪除分支的段),這裡取 origin 後第一 token
BRANCH=$(grep -m 1 -oE 'origin[[:space:]]+[^[:space:]]+' <<<"$PUSH_SEG" | sed -n '1p' | awk '{print $2}')
# origin 後第一個 token 是 flag(`git push origin --force` = 無顯式 branch)→ 清空走 current-branch fallback
case "$BRANCH" in -*) BRANCH="" ;; esac
# 2026-06-06 fix:refspec `src:dst` → 取 dst(`HEAD:main` → `main`),否則推導出 `HEAD:main--site` 404 URL
case "$BRANCH" in *:*) BRANCH="${BRANCH##*:}" ;; esac
# 2026-06-07 fix:full-ref dst — `HEAD:refs/heads/main` → `main`(否則 `refs/heads/main--site` 誤判 preview);
# `refs/tags/...` → tag push,skip
case "$BRANCH" in refs/tags/*) exit 0 ;; esac
BRANCH="${BRANCH#refs/heads/}"
# 2026-06-06 fix:`git push origin HEAD`(或 `@`)= symbolic ref 指向當前 branch → 解析成真 branch 名。
# 2026-06-07 fix:detached HEAD 時 show-current 回「空字串 + exit 0」→ BRANCH 留空,交給下方 value-based fallback
# (原 `|| echo ""` 沒用,因 git 不是失敗而是成功回空)。
if [ "$BRANCH" = "HEAD" ] || [ "$BRANCH" = "@" ]; then
  BRANCH=$(git -C "$CWD" branch --show-current 2>/dev/null)
fi
# 2026-06-06 fix:BRANCH 含非法 git ref 字元(" ' 空白 \ 等)→ 此命令只是「字串裡含 git push origin」
# (測試迴圈 / 文件 / echo),非真推送 → skip,避免把 `main"` 等垃圾推導成 404 URL 注入 context。
# git ref 合法字元集 ⊂ [A-Za-z0-9._/-];非此集 = 必為解析噪音(root guard,涵蓋 refspec/tag 之外的雜訊)。
if [ -n "$BRANCH" ] && ! grep -qE '^[A-Za-z0-9._/-]+$' <<<"$BRANCH"; then exit 0; fi
# 2026-06-06 fix:tag push(`v1.2.3` 等)不產 branch-preview / production deploy → skip,
# 否則把 tag 名當 branch 推導出 `v0.1.0-beta.56--site` 404 URL(release tag push 每次都誤吐)
if grep -qE '^v[0-9]' <<<"$BRANCH"; then exit 0; fi
if [ -n "$BRANCH" ] && git -C "$CWD" rev-parse --verify --quiet "refs/tags/$BRANCH" >/dev/null 2>&1; then exit 0; fi
# 2026-06-07 fix:仍空(bare `git push origin` / detached HEAD / 解析不出)→ 取 current branch(value-based);
# 仍空 → 無法產生合法 URL(會變 `https://--site` malformed)→ skip,不亂猜 main。
[ -z "$BRANCH" ] && BRANCH=$(git -C "$CWD" branch --show-current 2>/dev/null)
[ -z "$BRANCH" ] && exit 0

# v3 2026-05-27:curl HEAD verify URL before reporting(per user「你確定有做到」complaint)
# v4 2026-05-27:add content sniff(防 squat URLs 200 但 unrelated content)
verify_url() {
  local url="$1"
  local code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 5 -I "$url" 2>/dev/null)
  case "$code" in
    200|301|302) echo "OK" ;;
    *) echo "FAIL:$code" ;;
  esac
}

# 網址後面那句狀態(空 = 沒命中)。範本的站預設要帳密(netlify/edge-functions/basic-auth.ts:帳密沒設或格式錯回 503、沒帶帳密回 401),
# 所以「站存在」不能只認 200。401 / 503 只對使用者自己設定的網址算數:猜出來的候選回 401 可能是別人的站。
site_state_note() { # site_state_note <verify_url 的結果>
  case "$1" in
    FAIL:401) printf '✅ 站在、要帳密(401)' ;;
    FAIL:503) printf '⚠️ 站在、但回 503:多半是帳密沒設好 —— Netlify 環境變數 STORYBOOK_BASIC_AUTH(格式 user:password)沒設或格式錯;設好重新部署仍 503 就查 Netlify 狀態' ;;
  esac
}

# origin 遠端 → REMOTE_HOST / REPO_KEY(<owner>/<repo>;GitLab 子群組是 <群組>/<子群組>/<repo>)。帳密與埠號拿掉,不帶進訊息。
# 不是 github.com 的遠端推不出 Netlify / GitHub Pages 網址(OWNER 留空 = 不猜),只用使用者設定的那一個。
read_origin_remote() {
  local rest
  GH_REMOTE=$(git -C "$CWD" remote get-url origin 2>/dev/null)
  rest="${GH_REMOTE%/}"; rest="${rest%.git}"
  local scheme=0
  case "$rest" in *://*) scheme=1; rest="${rest#*://}" ;; esac
  case "${rest%%/*}" in *@*) rest="${rest#*@}" ;; esac
  REMOTE_HOST=$(printf '%s' "${rest%%[:/]*}" | tr '[:upper:]' '[:lower:]')
  rest="${rest#"${rest%%[:/]*}"}"
  [ "$scheme" = 1 ] && rest=$(sed -E 's|^:[0-9]+/|/|' <<<"$rest")
  REPO_KEY="${rest#[:/]}"
  OWNER=""; REPO=""
  case "$REMOTE_HOST" in
    github.com|www.github.com|ssh.github.com)
      case "$REPO_KEY" in
        */*/*) ;;
        ?*/?*) OWNER="${REPO_KEY%%/*}"; REPO="${REPO_KEY#*/}" ;;
      esac ;;
  esac
}
read_origin_remote

# v4 content sniff:check 200 URL 是 Storybook real deploy(not squat)
# 用 Storybook hallmark patterns(sb-manager / sb-addons / @storybook/core title)
is_storybook_deploy() {
  local url="$1"
  local body
  body=$(curl -s --max-time 5 -L "$url" 2>/dev/null) || return 1
  grep -qE "sb-manager|sb-addons|@storybook/core|storybook-static" <<<"$body"
}

# Detection 1:Netlify CLI-linked(.netlify/state.json + scripts/deploy-url.mjs)
DEPLOY_SCRIPT="$CWD/scripts/deploy-url.mjs"
if [ -f "$DEPLOY_SCRIPT" ] && [ -f "$CWD/.netlify/state.json" ]; then
  URL_INFO=$(node "$DEPLOY_SCRIPT" --json 2>/dev/null)
  if [ -n "$URL_INFO" ]; then
    URL=$(echo "$URL_INFO" | jq -r '.url // ""' 2>/dev/null)
    IS_PROD=$(echo "$URL_INFO" | jq -r '.isProd // false' 2>/dev/null)
    if [ -n "$URL" ]; then
      if [ "$IS_PROD" = "true" ]; then
        URLS_FOUND="${URLS_FOUND}🚀 Netlify PRODUCTION(${BRANCH}): ${URL}\n"
      else
        URLS_FOUND="${URLS_FOUND}🔍 Netlify PREVIEW(${BRANCH}): ${URL}\n"
      fi
    fi
  fi
fi

# Detection 2:Netlify dashboard-linked(netlify.toml + no state.json)
# v4:try multiple naming conventions + content sniff to filter squat URLs
if [ -z "$URLS_FOUND" ] && [ -f "$CWD/netlify.toml" ]; then
  deploy_preferences_file() {
    local candidate="${GOVERNANCE_DEPLOY_TARGETS_FILE:-}" config_home="${XDG_CONFIG_HOME:-}"
    if [ -n "$candidate" ] && [ -f "$candidate" ] && [ ! -L "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
    [ -z "$config_home" ] && [ -n "${HOME:-}" ] && config_home="$HOME/.config"
    if [ -n "$config_home" ]; then
      candidate="$config_home/qijenchen-governance/deploy-targets.json"
      if [ -f "$candidate" ] && [ ! -L "$candidate" ]; then
        printf '%s\n' "$candidate"
        return 0
      fi
    fi
    # Claude's old preference location is a compatibility input for Claude only. A Codex or
    # future-provider invocation must be invariant to arbitrary bytes under ~/.claude.
    if [ "$ACTIVE_PROVIDER" = "claude" ] && [ -n "${HOME:-}" ]; then
      candidate="$HOME/.claude/local/deploy-targets.json"
      if [ -f "$candidate" ] && [ ! -L "$candidate" ]; then
        printf '%s\n' "$candidate"
        return 0
      fi
    fi
    return 1
  }

  # v5 multi-candidate strategy(Netlify naming conventions in order of likelihood):
  # 1. provider-neutral preference(explicit env > XDG config;Claude-only legacy fallback)— win all
  # 2. <owner>-<package.json.name>.netlify.app(setup-netlify script convention,per scripts/setup-netlify-access.mjs `${ghUser}-${repoName}` formula)
  # 3. <owner>-<repo-from-remote>.netlify.app(Netlify Import default,fork users without setup script)
  # 4. <repo-from-remote>.netlify.app(simple,rare)
  USER_OVERRIDE=""
  DEPLOY_PREFERENCES="$(deploy_preferences_file 2>/dev/null || true)"
  if [ -n "$DEPLOY_PREFERENCES" ]; then
    # 舊版在遠端不是 github.com 時把整串遠端網址當鍵,已經照那樣設定的照收
    USER_OVERRIDE=$(jq -r --arg key "$REPO_KEY" --arg legacy "$GH_REMOTE" '.[$key] // .[$legacy] // ""' "$DEPLOY_PREFERENCES" 2>/dev/null)
  fi
  # Read package.json.name for setup-script convention
  PKG_NAME=""
  if [ -f "$CWD/package.json" ]; then
    PKG_NAME=$(jq -r '.name // ""' "$CWD/package.json" 2>/dev/null | sed -E 's|^@[^/]+/||')  # strip npm scope
  fi
  CANDIDATES=""
  if [ -n "$USER_OVERRIDE" ]; then
    CANDIDATES="$USER_OVERRIDE"
  elif [ -n "$OWNER" ]; then
    # Setup-script convention candidate(highest match rate for fork users following docs)
    if [ -n "$PKG_NAME" ]; then CANDIDATES="$CANDIDATES https://${OWNER}-${PKG_NAME}.netlify.app"; fi
    # Netlify Import default(no setup script, manual dashboard import)
    if [ "$REPO" != "$PKG_NAME" ]; then
      CANDIDATES="$CANDIDATES https://${OWNER}-${REPO}.netlify.app"
    fi
    # Simple fallback
    CANDIDATES="$CANDIDATES https://${REPO}.netlify.app"
  fi

  REAL_URL=""; REAL_NOTE=""
  if [ "$BRANCH" = "main" ] || [ "$BRANCH" = "master" ]; then
    # 2026-06-07 fix:優先「200 + Storybook content」;沒有則退「200(內容非 Storybook)」,
    # **不丟棄**已驗 200 的 candidate。anchor:apps/template 是真 product app(非 Storybook)→ 原
    # is_storybook_deploy 把活著的 200 deploy 誤當 squat 報「全 404」,違反 user「不管是否 production 都給連結」。
    FALLBACK_URL=""; TRIED=""
    for candidate in $CANDIDATES; do
      STATE=$(verify_url "$candidate")
      if [ "$STATE" = "OK" ]; then
        if is_storybook_deploy "$candidate"; then
          REAL_URL="$candidate"; REAL_NOTE="✅ verified 200 + Storybook content"; break
        elif [ -z "$FALLBACK_URL" ]; then
          FALLBACK_URL="$candidate"
        fi
      elif [ -n "$USER_OVERRIDE" ] && [ -n "$(site_state_note "$STATE")" ]; then
        REAL_URL="$candidate"; REAL_NOTE=$(site_state_note "$STATE"); break
      else
        TRIED="${TRIED}   ${candidate} 回 ${STATE#FAIL:}"
        case "$STATE" in FAIL:401|FAIL:503) TRIED="${TRIED}(有站,但這個網址是猜的,未確認是不是這個 repo 的)" ;; FAIL:000) TRIED="${TRIED}(連不上)" ;; esac
        TRIED="${TRIED}\n"
      fi
    done
    if [ -z "$REAL_URL" ] && [ -n "$FALLBACK_URL" ]; then
      REAL_URL="$FALLBACK_URL"; REAL_NOTE="✅ verified 200(內容非 Storybook — 可能 product app deploy)"
    fi
    if [ -n "$REAL_URL" ]; then
      URLS_FOUND="${URLS_FOUND}🚀 Netlify PRODUCTION(${BRANCH}): ${REAL_URL}  ${REAL_NOTE}\n"
    else
      if [ -n "$TRIED" ]; then
        URLS_FOUND="${URLS_FOUND}🚀 Netlify PRODUCTION URL 未驗,逐一試過:\n${TRIED}"
      else
        URLS_FOUND="${URLS_FOUND}🚀 Netlify PRODUCTION URL 不知道:origin 遠端不是 github.com(或讀不到),不猜網址。\n"
      fi
      if [ -n "$USER_OVERRIDE" ]; then
        URLS_FOUND="${URLS_FOUND}   網址來自 ${DEPLOY_PREFERENCES}:到 Netlify Dashboard 的 Deploys 核對站名與建置狀態。\n"
      else
        URLS_FOUND="${URLS_FOUND}   需要 user 手動 share dashboard URL,OR 創 ${XDG_CONFIG_HOME:-$HOME/.config}/qijenchen-governance/deploy-targets.json(也可設 GOVERNANCE_DEPLOY_TARGETS_FILE):\n   {\"${REPO_KEY}\": \"https://<actual-site>.netlify.app\"}\n"
      fi
    fi
  else
    # Branch preview:always use `<branch>--<sitename>` pattern,but sitename unknown unless USER_OVERRIDE
    if [ -n "$USER_OVERRIDE" ]; then
      SITENAME=$(echo "$USER_OVERRIDE" | sed -E 's|https?://([^.]+)\.netlify\.app.*|\1|')
      # 2026-07-17 bug 修:DNS 單標籤硬上限 63 字元。`<branch>--<site>` 超過 → 該子網域**無法存在**
      # (curl 連 header 都收不到,非 404)。舊版直接拼不截斷 → 長 branch 名吐「物理上不可能」的網址,
      # verify 失敗後還印該 URL 誤導 user。修:超長時截 branch + 誠實標示「branch 名太長,預覽不可靠」。
      BRANCH_SLUG=$(echo "$BRANCH" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9-]/-/g; s/-+/-/g')
      BUDGET=$(( 63 - ${#SITENAME} - 2 ))
      TRUNCATED=0
      if [ ${#BRANCH_SLUG} -gt $BUDGET ]; then
        BRANCH_SLUG=$(echo "${BRANCH_SLUG:0:$BUDGET}" | sed -E 's/-+$//')
        TRUNCATED=1
      fi
      CANDIDATE="https://${BRANCH_SLUG}--${SITENAME}.netlify.app"
      STATE=$(verify_url "$CANDIDATE")
      if [ "$STATE" = "OK" ]; then
        URLS_FOUND="${URLS_FOUND}🔍 Netlify PREVIEW(${BRANCH}): ${CANDIDATE}  ✅ verified 200\n"
      elif [ -n "$(site_state_note "$STATE")" ]; then
        URLS_FOUND="${URLS_FOUND}🔍 Netlify PREVIEW(${BRANCH}): ${CANDIDATE}  $(site_state_note "$STATE")\n"
      elif [ $TRUNCATED -eq 1 ]; then
        URLS_FOUND="${URLS_FOUND}⚠️ branch 名太長(『${BRANCH}』+ --${SITENAME} 超過 DNS 63 字元)→ Netlify 建不出預覽子網域;截斷版 ${CANDIDATE} 也未命中。可靠做法:縮短 branch 名(≤${BUDGET} 字元)重推,或合 main 後看正式站 https://${SITENAME}.netlify.app\n"
      else
        URLS_FOUND="${URLS_FOUND}🔍 Netlify PREVIEW 推導: ${CANDIDATE}  ⚠️ 未命中,回 ${STATE#FAIL:}(preview 未啟 / build pending / 此 branch 未啟 branch-deploy — 查 Netlify Dashboard Deploys)\n"
      fi
    else
      URLS_FOUND="${URLS_FOUND}🔍 Netlify PREVIEW(${BRANCH}) — sitename 未知;設 ${XDG_CONFIG_HOME:-$HOME/.config}/qijenchen-governance/deploy-targets.json(或 GOVERNANCE_DEPLOY_TARGETS_FILE)後 hook 可推 preview URL\n"
    fi
  fi
fi

# Detection 3:GitHub Pages(.github/workflows/*.yml deploys to gh-pages OR uses actions/deploy-pages)
if ls "$CWD/.github/workflows/"*.yml >/dev/null 2>&1; then
  if grep -l "actions/deploy-pages\|gh-pages\|github.io" "$CWD/.github/workflows/"*.yml >/dev/null 2>&1; then
    if [ -n "$OWNER" ] && [ -n "$REPO" ] && { [ "$BRANCH" = "main" ] || [ "$BRANCH" = "master" ]; }; then
      CANDIDATE="https://${OWNER}.github.io/${REPO}/"
      VERIFY=$(verify_url "$CANDIDATE")
      if [ "$VERIFY" = "OK" ]; then
        URLS_FOUND="${URLS_FOUND}📄 GitHub Pages(${BRANCH}): ${CANDIDATE}  ✅ verified 200\n"
      else
        URLS_FOUND="${URLS_FOUND}📄 GitHub Pages 推導 URL: ${CANDIDATE}  ⚠️ ${VERIFY}(build ~3-5 min;若仍 404 check Actions tab build status)\n"
      fi
    fi
  fi
fi

# No deploy target detected → silent skip
[ -z "$URLS_FOUND" ] && exit 0

# Inject into AI context
# 2026-05-29 ROOT-CAUSE FIX:PostToolUse hook 的純 stdout **不會**注入 AI context(只進 transcript)→
# 原 `printf` 輸出讓 AI 看不到 URL → AI 每次 push 都沒 relay 給 user(user verbatim「部署完都沒給我 url」)。
# 必須輸出 neutral governance context,再由 adapter 轉成 provider-native transport。
# 推送當下推得出的網址 ≠ 線上已是這個 commit(Netlify 還在建置時 200 的是舊那份;2026-09-11 user 看的預覽落後兩個 commit 還回報「很卡」)。
# repo 有 verify-preview-head.mjs(讀預覽站 build-info.json 比 HEAD)就要 AI 交連結前先跑;沒有這支工具的 repo 不印這句(BL-488 E-03,
# 規則原本只住 governance/memory/reference_deploy_targets.md「交預覽連結給 user 之前必驗它是不是這個 commit」)。
PREVIEW_HEAD_NOTE=""
if [ -f "$CWD/scripts/tools/verify-preview-head.mjs" ]; then
  PREVIEW_HEAD_NOTE="\n(叫 user 去看預覽之前先跑 \`node scripts/tools/verify-preview-head.mjs --wait=600\`:線上那份不是這個 commit 就照實說還在建置、附線上那份的 commit,不要說「你去看預覽」)"
fi
MSG=$(printf '%b' "🚀 Deploy URLs auto-detected — RELAY 給 user(per user 2026-05-26「完成部署都自動回吐連結」+ 2026-05-27「不管 repo」):\n${URLS_FOUND}\n(AI:必須把上面 URL 貼給 user,不可省略)${PREVIEW_HEAD_NOTE}")
CONTEXT=$(jq -nc --arg ctx "$MSG" \
  '{governanceContext:{hookEventName:"PostToolUse",message:$ctx}}') \
  || governance_hook_integrity_fail 'deploy URL governance context could not be encoded'
printf '%s\n' "$CONTEXT"

exit 0
