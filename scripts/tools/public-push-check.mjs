#!/usr/bin/env node
/**
 * 推上公開 repo 之前的禁用字檢查(`.husky/pre-push` 叫它;沒過 = 這次推送不送出去)。
 *
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「公開 repo 一推上去就算公開,所以在推送之前查,沒過就不送出去」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「結果只看第幾條與位置」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「600 秒內沒有結論就當掃不了;掃不了不算過。」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「從 fork 來的 PR 由維護者以 `--head=<commit>` 補掃」
 * @implements packages/design-system/ds-canonical/skills/standard-release/references/public-text-check.md#公開前的禁用字檢查 「- **推送**:`.husky/pre-push` 自動叫 `scripts/tools/public-push-check.mjs`,掃 main 之後到要推的 head 之間的每一個 commit(訊息、路徑、內容、新圖片上的字),已經推上去但沒掃過的也算;同一個 head 掃過就沿用。」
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
 * 合併前再認一次:`release:auto` 合併前用 headVerdict 查這個 head 有沒有掃過而且過了(有人用 --no-verify 或從網頁推的,在這裡停下)。
 *
 * 用法:
 *   git 自己叫(pre-push,stdin = `<local ref> <local sha> <remote ref> <remote sha>`):… --remote=<名稱> --url=<網址>
 *   貼 PR 內文 / 留言之前先查那段字:node scripts/tools/public-push-check.mjs --text=<檔> [--text=<檔>]
 *   補掃一個已經在公開 repo 的 head(例如別人從 fork 開的 PR):node scripts/tools/public-push-check.mjs --head=<40 碼>
 * PUBLIC_PUSH_SCAN_REF = 用私有 repo 哪一條分支上的掃描程式(預設 main;改掃描程式時用)。
 * 結束碼:0 = 可以推;1 = 有禁用字、讀不懂、或掃不了(掃不了不算過)。
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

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
    const pushed = pushedCommits(stdin)
    const isNew = pushed.length ? execFileSync('git', ['rev-list', ...pushed, '--not', `--remotes=${value('remote')[0] ?? 'origin'}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim() : ''
    heads = isNew ? pushed : []
  }
  const { ok, message } = await checkOutgoing({ heads, names, texts }, liveDeps(root))
  console.error(`${ok ? '✓' : '✗'} 公開前的禁用字檢查:${message}`)
  return ok ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2))
