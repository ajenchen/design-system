#!/usr/bin/env node
/**
 * 推上公開 repo 之前的禁用字檢查(`.husky/pre-push` 叫它;沒過 = 這次推送不送出去)。
 *
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「公開 repo 一推上去就算公開,所以在推送之前查,沒過就不送出去」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「結果只看第幾條與位置」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「600 秒內沒有結論就當掃不了;掃不了不算過。」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「從 fork 來的 PR 由維護者以 `--head=<commit>` 補掃」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「- **推送**:`.husky/pre-push` 自動叫 `scripts/tools/public-push-check.mjs`,掃 main 之後到要推的 head 之間的每一個 commit(訊息、路徑、內容、新圖片上的字),已經推上去但沒掃過的也算;同一個 head 掃過就沿用。」
 * @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「PR 已是正式時 pre-push 不送出(草稿不判這一項);讀不到也不放行」
 * @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「PR 開著(草稿也算)時 pre-push 先跑首輪紅過的那幾支(`scripts/data/first-red-lines.json`),有紅或沒量到就不送出」
 *
 * 為什麼在推送前:推上去那一刻就已經公開,事後 CI 才紅來不及。禁用字清單是私密的,只放在私有 repo 的 Actions secret,
 * 這裡讀不到也不該讀到;所以把「main 之後到這個 head 的 commit」包成一份 git bundle,推到私有 repo 的暫存分支 `outgoing`
 * (只有這一條,每次蓋掉;掃描認的是 commit 編號,同時有人推也不會掃錯),由那邊的 `Denylist` 流程掃完回結論(只印第幾條與位置,不印字)。
 *
 * 省時間:
 *   - 沒有新 commit(只推既有的)→ 不掃。
 *   - 同一個 head 已經掃過而且過了 → 沿用,不重掃。
 *   - 只掃 main 之後的:commit 訊息、新路徑、新內容、新圖片上的字(掃描程式在私有 repo 的 apps/repo-health/scripts/public-push-scan.mjs)。
 *   - 範本、npm、Storybook 都從 main 的同一個 commit 產生,那個 commit 推上來時已經掃過,不另外掃。
 *
 * 誰會被擋:要推進這個公開 repo 的人。沒有私有 repo 權限的協作者推自己的 fork 再開 PR(那個網址不是這個 repo,這支不跑)。
 * 發版流程在 GitHub Actions 裡的推送(CI=true)來源就是已掃過的 commit,不跑。
 *
 * 推送前另判一件事(BL-1513):這一推會不會開一輪注定要重來的檢查。判法見 checkRound:
 *   - 合併會停的事:只在目標分支的 PR 已經是正式(不是草稿)時判 —— 那時每推一次就開一輪合併前整輪,現在就停,不等整輪跑完。
 *   - 首輪紅過的那幾支、加上 5 秒內的短檢查先跑一次(BL-1021;哪幾支、各幾秒、整份多久 = scripts/data/first-red-lines.json):PR 開著就跑,草稿也算;有紅或沒量到就不送。
 *     同一個 commit 剛跑過而且全過、主線、發布標籤、套件、名單也沒變 → 沿用那一筆,不重跑(check-placement priorFirstRedPass)。
 * 為什麼由掛鉤跑:0.1.0-beta.169 第九輪,名單上的「同名常數」一下就量得到,推之前沒有人跑,照樣紅到雲端。
 * 草稿為什麼也跑:草稿推一次一樣開一輪,實測牆鐘 38 到 47 分、機器約 1,100 分。0.1.0-beta.170 第三個合回點(14b308fd1)是草稿,名單上的
 *   弄壞對照與發版說明登記推之前沒有在那個 commit 跑,兩支都紅到雲端;整份名單在推之前跑過的兩次,兩次都先抓到真的紅。
 *
 * 合併前再認一次:`release:auto` 合併前用 headVerdict 查這個 head 有沒有掃過而且過了(有人用 --no-verify 或從網頁推的,在這裡停下)。
 *
 * 用法:
 *   git 自己叫(pre-push,stdin = `<local ref> <local sha> <remote ref> <remote sha>`):… --remote=<名稱> --url=<網址>
 *   貼 PR 內文 / 留言之前先查那段字:node scripts/tools/public-push-check.mjs --text=<檔> [--text=<檔>]
 *   補掃一個已經在公開 repo 的 head(例如別人從 fork 開的 PR):node scripts/tools/public-push-check.mjs --head=<40 碼>
 * PUBLIC_PUSH_SCAN_REF = 用私有 repo 哪一條分支上的掃描程式(預設 main;改掃描程式時用)。
 * 結束碼:0 = 可以推;1 = 有禁用字、讀不懂、或掃不了(掃不了不算過)。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { firstRedState, priorFirstRedPass } from '../lib/check-placement.mjs'

export const PUBLIC_REPOSITORY = 'ajenchen/design-system'
export const SCAN_REPOSITORY = 'ajenchen/workspace'
export const SCAN_WORKFLOW = 'denylist.yml'
// 掃一次實測 1 分 8 秒(2026-12-22,68 個新 commit、576 份新內容),排隊久一點也等得到
// @value-source: packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md 「600 秒內沒有結論就當掃不了」
const WAIT_SECONDS = 600
const ZERO = /^0+$/

/** 推送目標是不是公開 repo(https / ssh / git@ 三種寫法都認;別的 repo、fork → 不是) */
export const targetsPublic = (url, repository = PUBLIC_REPOSITORY) =>
  new RegExp(`[/:]${repository.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.git)?/?$`, 'i').test(url.trim())

/** pre-push 的 stdin → 要推上去的 commit(刪分支的那幾行沒有內容,不算) */
export const pushedCommits = (stdin) => [...new Set(stdin.split('\n').map((line) => line.trim().split(/\s+/)).filter((p) => p.length === 4 && !ZERO.test(p[1])).map((p) => p[1]))]

/** 要推上去的分支 / 標籤名稱(名稱本身也會公開) */
export const pushedNames = (stdin) => [...new Set(stdin.split('\n').map((line) => line.trim().split(/\s+/)).filter((p) => p.length === 4 && !ZERO.test(p[1])).map((p) => p[2].replace(/^refs\/(?:heads|tags)\//, '')))]

/** pre-push 的 stdin → 內容真的有變的分支(刪分支、標籤、沒有變的不算) */
export const pushedBranches = (stdin) => stdin.split('\n').map((line) => line.trim().split(/\s+/))
  .filter((p) => p.length === 4 && !ZERO.test(p[1]) && p[1] !== p[3] && p[2].startsWith('refs/heads/'))
  .map((p) => ({ sha: p[1], branch: p[2].slice('refs/heads/'.length) }))

const RETRY = '再推一次就會重讀;一直讀不到,先看 gh api rate_limit 與登入的帳號有沒有這個 repo 的權限'

/**
 * 這一推會不會開一輪注定重來的檢查(BL-1513)。合併會停的事只管 PR 已是正式的分支,規則都是合併那一步的那一份(deps.stops),這裡不另寫;
 * 首輪紅過的那幾支,PR 開著就先跑(草稿也算,BL-1021)。
 *   PR 讀不到、停點讀不到 → 擋(讀不到 ≠ 沒事;跟合併那一步同一個方向)
 *   上一輪還沒結束 → 照推:停點用「還在跑的那幾輪、和這一推要開的那一輪都算進去」的讀數判(deps.stops 的 live),
 *   因為每跑完一輪,看最近幾百次的窗就移一格。只多了帳或說明、可以沿用前一輪(BL-1506)的那一推也走同一條,不另開例外
 *   停點清了才跑首輪紅過的那幾支(deps.firstRed):紅(1)、沒量到(2)、起不來都擋 —— 沒量到不算過。
 *   跑之前先抓主線(deps.fetchMain:git push 不會更新 origin/main,舊的會假紅假綠),抓不到 = 沒量到
 *   抓完主線再看上一筆全過的(deps.priorPass):commit、工作樹、主線、發布標籤、裝好的套件、名單六樣都沒變才沿用,任一樣不同照跑
 *   要推的不是現在這份工作樹 → 擋:停點讀的是工作樹裡的待辦與帳,首輪紅過的那幾支跑的也是工作樹,判的會是別份內容
 * @returns {{ ok: boolean, message: string | null }} message null = 不歸這裡管(沒有 PR)
 */
export function checkRound(pushes, deps) {
  const ready = []
  const open = []
  for (const push of pushes) {
    const pull = deps.pullRequest(push.branch)
    if (pull.state === 'unreadable') return { ok: false, message: `讀不到 ${push.branch} 的 PR 是草稿還是正式,不知道這一推會不會開整輪(${pull.detail ?? '沒有訊息'};不是不合格)。${RETRY}` }
    if (pull.state === 'ready') ready.push(push)
    if (pull.state === 'ready' || pull.state === 'draft') open.push(push)
  }
  if (!open.length) return { ok: true, message: null }
  for (const { sha } of open) {
    if (sha !== deps.head() || deps.dirty()) return { ok: false, message: `要推的 ${sha.slice(0, 12)} 不是這個資料夾現在的內容(HEAD 不同,或有沒提交的改動)。到那個 commit、提交乾淨再推` }
  }
  const stopped = ready.length ? roundStops(ready[0], deps) : null
  if (stopped) return stopped
  const main = deps.fetchMain()
  if (!main.ok) return { ok: false, message: `抓不到最新的主線,首輪紅過的那幾支不知道跟哪一版比(沒量到,不算過):${main.detail}。${RETRY}` }
  const prior = deps.priorPass()
  if (prior.at && !prior.drift.length) return { ok: true, message: `${ready.length ? '合併會停的事都清了,' : ''}首輪紅過的那幾支不重跑,沿用這個 commit 在 ${prior.at} 全過的那一筆(工作樹乾淨,主線、發布標籤、套件、名單都沒變)` }
  const first = deps.firstRed()
  if (first.status !== 0) return { ok: false, message: `首輪紅過的那幾支先跑,${first.status === 1 ? '有紅' : `沒量到(結束碼 ${first.status ?? '無'};不算過)`}。修好、提交再推;單獨重跑:${FIRST_RED_COMMAND}\n${firstRedReport(first.output)}` }
  return { ok: true, message: ready.length ? '合併會停的事都清了,首輪紅過的那幾支也過了' : '首輪紅過的那幾支過了' }
}

/** PR 已是正式的那一推:合併那一步會停在哪幾項(沒有 = null) */
function roundStops({ sha, branch }, deps) {
  const live = deps.liveRounds()
  if (live === null) return { ok: false, message: `讀不到現在有哪幾輪檢查還在跑(不是不合格)。${RETRY}` }
  const stops = deps.stops({ live, sha, branch })
  return stops.length ? { ok: false, message: `PR 已經是正式,這一推會開一輪整輪檢查,但合併那一步會停在下面 ${stops.length} 項。先一次清完再推(還要分次推就先把 PR 轉回草稿):\n${stops.map((line) => `  - ${line}`).join('\n')}${stops.some((line) => line.startsWith('讀不到')) ? `\n讀不到的那幾項:${RETRY}` : ''}` } : null
}

/** 推送前先跑首輪紅過的那幾支:挑哪幾支、怎麼跑、結束碼都住 ci-steps-for-changes,這裡不另寫 */
export const FIRST_RED_ARGS = Object.freeze(['scripts/gates/static/ci-steps-for-changes.mjs', '--merge-point', '--cheap-static', '--run'])
const FIRST_RED_COMMAND = `node ${FIRST_RED_ARGS.join(' ')}`

/** 比對的是哪個主線 + 最後的總結,去掉「交 CI」那幾百行;沒有總結(起不來)→ 最後 20 行(純函式) */
export function firstRedReport(output) {
  const lines = String(output ?? '').trimEnd().split('\n')
  const at = lines.findLastIndex((line) => line.startsWith('DONE '))
  const compared = lines.filter((line) => line.startsWith('比對用的主線 '))
  return (at < 0 ? lines.slice(-20) : [...compared, ...lines.slice(at).filter((line) => !line.startsWith('  SKIP '))]).map((line) => `  ${line}`).join('\n')
}

/** 同一份要公開的內容 → 同一個代號(開頭是 head,後面是 head + 名稱 + 附帶文字的指紋);掃過就沿用 */
export const outgoingId = ({ heads, names = [], texts = [] }) =>
  [...heads.map((sha) => sha.slice(0, 12)).slice(0, 3), createHash('sha256').update(JSON.stringify([[...heads].sort(), [...names].sort(), texts])).digest('hex').slice(0, 16)].join('-')

/** 私有 repo 的掃描 runs → 這個代號的結論:pass / fail / running / none */
export function verdictOf(runs, id) {
  const mine = runs.filter((run) => String(run.display_title ?? '').includes(id))
  if (mine.some((run) => run.status === 'completed' && run.conclusion === 'success')) return { state: 'pass', run: mine.find((run) => run.conclusion === 'success') }
  const live = mine.find((run) => run.status !== 'completed')
  if (live) return { state: 'running', run: live }
  return mine.length ? { state: 'fail', run: mine[0] } : { state: 'none' }
}

/** 這個 head 掃過而且過了嗎(release:auto 合併前用;不管當時用哪個分支名推) */
export const headVerdict = (runs, sha) => verdictOf(runs, `${sha.slice(0, 12)}-`)

/** 掃描流程最近的手動 run(一次一頁就夠:合併前要找的那次就在最近幾次) */
export const SCAN_RUNS_API = `repos/${SCAN_REPOSITORY}/actions/workflows/${SCAN_WORKFLOW}/runs?event=workflow_dispatch&per_page=100`

/**
 * 跑一次(I/O 都由 deps 給,測試換成假的)。
 * @returns {Promise<{ ok: boolean, message: string }>}
 */
export async function checkOutgoing({ heads, names, texts }, deps) {
  if (!heads.length && !texts.length) return { ok: true, message: '沒有新的 commit 要公開,不用掃' }
  const id = outgoingId({ heads, names, texts: texts.map((t) => t.body) })
  let runs
  try {
    runs = await deps.runs()
  } catch (error) {
    return { ok: false, message: `連不到私有的掃描 repo(${SCAN_REPOSITORY}):${String(error.message ?? error).split('\n')[0]}。沒有權限的協作者請推到自己的 fork 再開 PR;有權限的請先登入 gh` }
  }
  let verdict = verdictOf(runs, id)
  if (verdict.state === 'pass') return { ok: true, message: `這份內容掃過而且過了(${verdict.run.html_url})` }
  if (verdict.state !== 'running') {
    try {
      await deps.submit(id, { heads, names, texts })
    } catch (error) {
      return { ok: false, message: `送不出去掃描:${String(error.message ?? error).split('\n')[0]}` }
    }
    verdict = { state: 'running' }
  }
  const failedBefore = new Set(runs.filter((run) => String(run.display_title ?? '').includes(id) && run.status === 'completed').map((run) => run.id))
  for (const until = deps.now() + WAIT_SECONDS * 1000; deps.now() < until;) {
    await deps.sleep(5000)
    verdict = verdictOf((await deps.runs()).filter((run) => !failedBefore.has(run.id)), id)
    if (verdict.state === 'pass') return { ok: true, message: `禁用字檢查通過(${verdict.run.html_url})` }
    if (verdict.state === 'fail') return { ok: false, message: `禁用字檢查沒過,這次不推。位置:\n${await deps.report(verdict.run)}\n  ${verdict.run.html_url}` }
  }
  return { ok: false, message: `掃描 ${WAIT_SECONDS} 秒內沒有結論,這次不推(掃不了不算過)` }
}

/**
 * 要掃的 commit 包成 bundle 的 git 參數。從 main 起算,不看 origin 其他分支:已經推上去卻沒掃過的(--no-verify、CI 寫回)也包進來,
 * 裁決才涵蓋整個 PR;補掃已在 origin 的 head 也不會包出空的。進得了 main 的 commit 合併前都掃過。
 */
export const outgoingBundleArgs = (file, refs) => ['bundle', 'create', file, ...refs, '--not', 'refs/remotes/origin/main']

/** checkRound 真的 I/O:PR、上一輪、停點都用發版工具現成的讀法 */
async function liveRoundDeps(root) {
  // git 跑 pre-push 時會帶 GIT_DIR 這類變數;停點會去讀別的工作樹,帶著就會讀錯地方
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_PREFIX']) delete process.env[name]
  const [{ curlGitHub, loadReleaseWorkflow, lookupBranchPullRequest, withGitHubReadBudget }, { readRoundStopsLive }] = await Promise.all([import('./release-orchestrator.mjs'), import('./release-self-audit.mjs')])
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim()
  return {
    budget: (fn) => withGitHubReadBudget('推送之前先看合併會不會停', fn),
    head: () => git('rev-parse', 'HEAD^{commit}'),
    dirty: () => git('status', '--porcelain', '--untracked-files=no') !== '',
    pullRequest: (branch) => {
      const found = lookupBranchPullRequest(PUBLIC_REPOSITORY, branch)
      if (found.state !== 'found') return { state: found.state === 'none' ? 'none' : 'unreadable', detail: found.detail }
      const { state, isDraft, number, headRefOid } = found.pullRequest
      if (state !== 'OPEN') return { state: 'none' }
      return typeof isDraft === 'boolean' ? { state: isDraft ? 'draft' : 'ready', number, head: headRefOid } : { state: 'unreadable', detail: '回應沒有寫是不是草稿' }
    },
    fetchMain: () => {
      const run = spawnSync('git', ['fetch', '--quiet', '--tags', 'origin', 'main:refs/remotes/origin/main'], { cwd: root, encoding: 'utf8' })
      return { ok: run.status === 0, detail: (run.stderr || run.error?.message || '沒有訊息').trim().split('\n').at(-1) }
    },
    priorPass: () => { try { return priorFirstRedPass(root, firstRedState(root, { main: git('rev-parse', 'refs/remotes/origin/main^{commit}'), tags: git('for-each-ref', 'refs/tags') })) } catch { return { at: null, drift: [] } } },
    firstRed: () => {
      console.error('· 推上去會開一輪檢查,之前先跑首輪紅過的那幾支與 5 秒內的短檢查(整份多久見 scripts/data/first-red-lines.json)。指令的時限不夠就改在背景推;中途被停掉 = 還沒送出去,重推即可')
      const run = spawnSync(process.execPath, FIRST_RED_ARGS, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })
      return { status: run.status, output: `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? `\n${run.error.message}` : ''}` }
    },
    liveRounds: () => liveRoundsOf(curlGitHub('GET', `repos/${PUBLIC_REPOSITORY}/actions/workflows/${loadReleaseWorkflow().automation.ciWorkflow.file}/runs?event=pull_request&per_page=100`)),
    stops: ({ live, sha, branch }) => readRoundStopsLive({
      live,
      upcoming: { id: Number.MAX_SAFE_INTEGER, event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 1, head_sha: sha, head_branch: branch, created_at: new Date().toISOString() },
    }),
  }
}

/** 還沒結束的那幾輪;讀不到或形狀不對 → null(純函式) */
export function liveRoundsOf(response) {
  let runs = null
  try { runs = response?.ok ? JSON.parse(response.text).workflow_runs : null } catch { return null }
  return Array.isArray(runs) ? runs.filter((run) => run.status !== 'completed') : null
}

/** 真的 I/O:gh(REST)+ git plumbing(不動工作目錄) */
export function liveDeps(root) {
  const git = (args, input) => execFileSync('git', args, { cwd: root, input, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] }).trim()
  const api = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
  return {
    now: () => Date.now(),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    runs: async () => JSON.parse(api(SCAN_RUNS_API)).workflow_runs,
    submit: async (id, { heads, names, texts }) => {
      const dir = mkdtempSync(join(tmpdir(), 'public-push-'))
      try {
        const blob = (body) => git(['hash-object', '-w', '--stdin'], body)
        const entries = [...texts.map((t, i) => [`text-${i + 1}-${basename(t.name)}`, blob(t.body)]), ['names.txt', blob(`${names.join('\n')}\n`)]]
        if (heads.length) {
          const file = join(dir, 'outgoing.bundle')
          const refs = heads.map((sha, i) => { const ref = `refs/public-push/${id}-${i}`; git(['update-ref', ref, sha]); return ref })
          try {
            git(outgoingBundleArgs(file, refs))
          } finally {
            for (const ref of refs) git(['update-ref', '-d', ref])
          }
          entries.push(['outgoing.bundle.uri', blob(`data:application/octet-stream;base64,${readFileSync(file).toString('base64')}\n`)])
        }
        const tree = git(['mktree'], `${entries.map(([name, sha]) => `100644 blob ${sha}\t${name}`).join('\n')}\n`)
        const commit = git(['commit-tree', tree, '-m', `outgoing ${id}`])
        git(['push', '--quiet', '--no-verify', `https://github.com/${SCAN_REPOSITORY}.git`, `+${commit}:refs/heads/outgoing`])
        api('-X', 'POST', `repos/${SCAN_REPOSITORY}/actions/workflows/${SCAN_WORKFLOW}/dispatches`, '-f', `ref=${process.env.PUBLIC_PUSH_SCAN_REF || 'main'}`, '-f', `inputs[outgoing]=${commit}`, '-f', `inputs[receipt]=${id}`)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    },
    report: async (run) => {
      const { jobs } = JSON.parse(api(`repos/${SCAN_REPOSITORY}/actions/runs/${run.id}/jobs`))
      const job = jobs.find((j) => j.conclusion === 'failure')
      if (!job) return '  讀不到失敗的那個 job'
      const log = api(`repos/${SCAN_REPOSITORY}/actions/jobs/${job.id}/logs`).split('\n').map((line) => line.replace(/^[0-9TZ:.-]+ /, ''))
      const at = log.findIndex((line) => line.startsWith('✗'))
      return at < 0 ? '  紀錄裡沒有結論' : log.slice(at, at + 40).filter((line) => !line.startsWith('##[')).map((line) => `  ${line}`).join('\n')
    },
  }
}

async function main(argv) {
  const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
  const value = (name) => argv.filter((arg) => arg.startsWith(`--${name}=`)).map((arg) => arg.slice(name.length + 3))
  const texts = value('text').map((file) => ({ name: file, body: readFileSync(resolve(file), 'utf8') }))
  let heads = value('head')
  let names = []
  if (!texts.length && !heads.length) {
    if (process.env.CI === 'true' || !targetsPublic(value('url')[0] ?? '')) return 0
    const stdin = readFileSync(0, 'utf8')
    names = pushedNames(stdin)
    const branches = pushedBranches(stdin)
    if (branches.length) {
      // 先判這個、再送掃描:會被換掉的 head 不必掃
      let round
      try {
        const deps = await liveRoundDeps(root)
        round = deps.budget(() => checkRound(branches, deps))
      } catch (error) { round = { ok: false, message: `讀停點時出錯:${String(error?.message ?? error).split('\n')[0]}` } }
      if (round.message) console.error(`${round.ok ? '✓' : '✗'} 開整輪之前:${round.message}`)
      if (!round.ok) return 1
    }
    const pushed = pushedCommits(stdin)
    const isNew = pushed.length ? execFileSync('git', ['rev-list', ...pushed, '--not', `--remotes=${value('remote')[0] ?? 'origin'}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim() : ''
    heads = isNew ? pushed : []
  }
  const { ok, message } = await checkOutgoing({ heads, names, texts }, liveDeps(root))
  console.error(`${ok ? '✓' : '✗'} 公開前的禁用字檢查:${message}`)
  return ok ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // 不用 top-level await:main 會動態載入發版工具,而發版工具又 import 本檔,等在這裡會互等
  main(process.argv.slice(2)).then((code) => { process.exitCode = code }, (error) => { console.error(error); process.exitCode = 1 })
}
