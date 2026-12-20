// scripts/lib/verify-consumer-gate.mjs — 沒有 GitHub 時的強制關卡:推送前跑 npm run verify:consumer(BL-576 第 2、4 點)
//
// 0.1.0-beta.168。user 2026-12-15:「此外也好奇如果是安裝npm package的且沒有接到 github 的消費者該如何檢查？」;
// 0.1.0-beta.167 合回點:「沒接 GitHub 的使用端，在本機合併前加一道會擋的檢查，跑範本那 5 項 … 量不到的項目 … 以「沒量到」紅燈，不當成通過。」
//
// 那 5 項只住一處:產品 package.json 的 "verify:consumer"(範本 = governance:check → typecheck → lint:imports → build → audit:a11y,
// 前一項沒過就停)。GitHub 的 audit.yml、GitLab 的 .gitlab-ci.yml、本檔寫的 pre-push、DS 發版的安裝驗證都只呼叫它(BL-576 第 9 點 (a))。
// audit:a11y 找不到瀏覽器時(判定只住 scripts/audit-consumer-a11y.mjs browserMeasurementPlan,這裡不另寫第二份):沒宣告受限 → INSTRUMENT-FAIL 紅;
// 宣告 closedNetwork、沒宣告瀏覽器鏡像 → 印一行「沒量到:…原因 <宣告>」、只量不需瀏覽器的靜態規則,不讓整串紅(2026-12-16 user:
// 「應該不會硬擋天生有環境限制的消費者？」)。其餘四項環境做得到,有錯照擋。
//
// 關卡:setup:all(scripts/setup-governance.mjs)在這個 clone 的 git hooks 位置寫 pre-push(PRE_PUSH_HOOK_TEXT):
//   · 推到 GitHub(遠端網址是 github.com)→ 不跑:那裡由受保護 main 的 Verify consumer 擋(重複跑只是多等)。
//   · 其他遠端(地端 GitLab、公司 git、沒有遠端時加的任何一個)→ 只驗得到目前簽出的 commit:要推的不是 HEAD、或工作樹有沒 commit 的改動
//     → 擋下並說明(量到的不會是要推的那一個 commit,M37);否則跑 npm run verify:consumer,沒過就擋下。
//   · 通過 → 把 HEAD 記進 <git-path>/governance-runtime/verify-consumer-passed(一行一個 commit)。
//   · git push --no-verify 跳過時沒有紀錄:governance:check 以 GOV-PRE-PUSH-001(WARNING,不擋)列出「推送過的 <sha> 沒有通過紀錄」
//    (unverifiedPushNotice)。紀錄只在這個 clone:別台機器推的 commit 也會被列,訊息照實說。
//   · 已有別人的 pre-push(不是本檔寫的)→ 不覆寫,setup 印一行說明;governance:check 照樣以 GOV-PRE-PUSH-001 列「關卡沒裝」。
// 出貨:受管的 scripts/lib/verify-consumer-gate.mjs(setup-governance 用)+ fork corpus 的 consumer/lib/verify-consumer-gate.mjs(已安裝的 checker 用);
// 兩份逐位元組相同(build-fork-governance.mjs)。只 import node 內建,不碰檔案也不跑 git(呼叫端給讀到的值,這裡只判)。

import { isAbsolute, join, resolve } from 'node:path'

export const VERIFY_CONSUMER_SCRIPT = 'verify:consumer'
export const PRE_PUSH_RULE = 'GOV-PRE-PUSH-001'
/** hook 檔第二行;認得出是不是本檔寫的(版本變了就整檔換新)。 */
export const PRE_PUSH_MARKER = '# qijenchen-ds verify:consumer pre-push v1'
/** 通過紀錄,相對 `git rev-parse --git-path` 的位置。 */
export const PRE_PUSH_RECEIPT_GIT_PATH = 'governance-runtime/verify-consumer-passed'
const ZERO_SHA = /^0+$/
const SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/
// 只比 Git URL 或 scp 寫法的主機。直接把同一式嵌進 hook，網址只由 stdin 讀入。
const GITHUB_REMOTE = /^(?:(?:https?|ssh|git|git\+ssh|ssh\+git):\/\/(?:[^\s\\/?#@]+@)?github\.com(?::\d+)?\/|(?:[^\s\\/@:]+@)?github\.com:)[^\s/]/i

export const PRE_PUSH_HOOK_TEXT = `#!/bin/sh
${PRE_PUSH_MARKER} — written by npm run setup:all (scripts/setup-governance.mjs, BL-576); setup:all rewrites it, do not edit.
# Runs package.json "verify:consumer" (the same checks as the Verify consumer CI job) before a push to a remote that is not GitHub.
# Skip once with: git push --no-verify  (npm run governance:check then lists the pushed commit as ${PRE_PUSH_RULE}).
if printf '%s' "$2" | node -e 'process.exit(${GITHUB_REMOTE}.test(require("node:fs").readFileSync(0, "utf8")) ? 0 : 1)'; then
  exit 0
fi
head=$(git rev-parse HEAD) || exit 1
while read -r local_ref local_sha remote_ref remote_sha; do
  case "$local_sha" in *[!0]*) ;; *) continue ;; esac
  if [ "$local_sha" != "$head" ]; then
    echo "pre-push (verify:consumer): only the checked-out commit can be verified; $local_ref is not HEAD. Switch to it and push again, or skip once with git push --no-verify." >&2
    exit 1
  fi
done
if [ -n "$(git status --porcelain)" ]; then
  echo "pre-push (verify:consumer): the working tree has uncommitted or untracked changes, so the checks would not measure the pushed commit. Commit or stash them and push again." >&2
  exit 1
fi
if ! npm run --silent ${VERIFY_CONSUMER_SCRIPT}; then
  echo "pre-push: npm run ${VERIFY_CONSUMER_SCRIPT} failed, push blocked. Fix it, or skip once with git push --no-verify (npm run governance:check lists the push)." >&2
  exit 1
fi
receipt=$(git rev-parse --git-path ${PRE_PUSH_RECEIPT_GIT_PATH}) || exit 1
mkdir -p "$(dirname "$receipt")" && echo "$head" >> "$receipt"
`

/**
 * git 推送時會跑的那一份 pre-push 在哪:repo 自己設了 core.hooksPath(husky 等)→ 那個資料夾;沒設 → <git common dir>/hooks。
 * 不用 `git rev-parse --git-path hooks/pre-push`:受控的 git(closed-tool-execution.mjs runClosedGit)一律帶 -c core.hooksPath=/dev/null
 *(防它在檢查途中執行 hook),那樣問會拿到 /dev/null/pre-push。只讀 repo 本地設定(--local --no-includes),與 git 實際用的那一份相同
 *(使用者層級的 core.hooksPath 不在 closed git 允許的範圍,assertClosedGitLocalConfiguration 也只認本地的)。
 * git(args) = 回 stdout(去頭尾空白)或 null。回絕對路徑;讀不到 git common dir → null。
 */
export function prePushHookPath(root, git) {
  const configured = git(['config', '--local', '--no-includes', '--get', 'core.hooksPath'])
  if (configured) return join(resolve(root, configured), 'pre-push')
  const common = git(['rev-parse', '--git-common-dir'])
  if (!common) return null
  return join(isAbsolute(common) ? common : resolve(root, common), 'hooks', 'pre-push')
}

/** 這份 hook 是不是本檔寫的(第二行是 PRE_PUSH_MARKER 開頭)。 */
export function isOwnPrePushHook(text) {
  return typeof text === 'string' && text.split('\n')[1]?.startsWith(PRE_PUSH_MARKER) === true
}

/** 遠端網址是不是 GitHub，與 hook 共用主機判斷。 */
export function isGitHubRemoteUrl(url) {
  return typeof url === 'string' && GITHUB_REMOTE.test(url)
}

/** 通過紀錄的內容 → commit 集合(壞行略過;不是 sha 的行不算通過)。 */
export function parsePassedCommits(text) {
  return new Set(String(text ?? '').split(/\r?\n/).map((line) => line.trim()).filter((line) => SHA.test(line) && !ZERO_SHA.test(line)))
}

/**
 * governance:check 要不要列 GOV-PRE-PUSH-001(WARNING,不擋;BL-576 第 2 點「可用 --no-verify 跳過但 governance:check 會列出來」)。
 * 輸入都是呼叫端讀到的值(讀不到給 null):
 *   hookText      = git hooks 位置的 pre-push 內容(沒有這個檔 = null)
 *   upstreamSha   = 目前分支 @{u} 的 commit(沒有 upstream = null:還沒推過,沒有東西可列)
 *   upstreamUrl   = 那個 upstream 所屬遠端的網址
 *   passedText    = 通過紀錄的內容(沒有 = null)
 * 回要列的那一句,或 null。GitHub 遠端不列(那裡由 Verify consumer 擋)。
 */
export function unverifiedPushNotice({ hookText = null, upstreamSha = null, upstreamUrl = null, passedText = null } = {}) {
  if (!upstreamSha || !SHA.test(upstreamSha) || isGitHubRemoteUrl(upstreamUrl)) return null
  if (!isOwnPrePushHook(hookText)) {
    return `推送前的關卡沒裝:這個 clone 的 pre-push 不是 setup:all 寫的那一份(${hookText === null ? '沒有這個檔' : '已有別的 pre-push,setup:all 不覆寫'}),`
      + `推到這個遠端前無法確認已跑 npm run ${VERIFY_CONSUMER_SCRIPT}。重跑 npm run setup:all 裝上，已有自己的 pre-push 就在裡面加一行 npm run ${VERIFY_CONSUMER_SCRIPT}`
  }
  if (parsePassedCommits(passedText).has(upstreamSha)) return null
  return `推送過的 ${upstreamSha.slice(0, 12)}(目前分支的 upstream)在這個 clone 沒有 npm run ${VERIFY_CONSUMER_SCRIPT} 通過紀錄`
    + '(git push --no-verify 跳過,或是在別台機器推的):在這個 commit 上跑一次 npm run verify:consumer,沒過就修'
}
