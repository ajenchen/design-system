#!/usr/bin/env node
/**
 * 合併前沿用更早一輪(BL-1506)的兩個後續動作,由 .github/workflows/ci-round-companion.yml 以 main 上的這一份執行(PR 改不到):
 *   --superseded=<新的 run>  新的一輪開始時:同一個 PR 更早、還沒跑完、又一定用不到的輪 → 取消,機器讓給新的。
 *       正式 PR 的每一輪在 ci.yml 自成一組(不會自動互相取消),這裡接手。留著的只有一種:兩輪都是正式 PR、main 相同、差的全是帳或說明
 *       (加上範本快照:是不是單純重生要裝套件才量得到,這裡不判,留著)。讀不到 → 不取消(最多浪費機器,不會少驗)。
 *   --finished=<跑完的 run>  舊輪跑完時:同一個 PR 較新的一輪如果只有放行那一格紅(等它等到時限)、還是第 1 次 → 補按一次。
 *       它前面還有別的輪沒跑完 → 先不按(只能按一次,等最後一個跑完那次再按)。
 *       更早的輪每一輪都成功而且是第 1 次 → 只重跑放行那一格;其他(紅、被停、重跑過才綠)→ 整輪重跑,ci-scope 會重判,不能沿用的這次自己跑。
 *       重跑過的舊輪不等它跑完:GitHub 自動重跑的那一次跑完,不保證會再叫醒這支。
 * 不執行 PR 的任何程式:只讀 GitHub API 與 git 物件。GITHUB_TOKEN 要 actions: write;只印,不改 repo。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { FULL_SUITE_CHECK_NAME, readRunJobs } from '../lib/ci-full-suite.mjs'
import { FAN_IN_JOB } from '../lib/ci-job-names.mjs'
import { mergedChanges, RECORD_FILES, REUSE_MAX_AGE_MS } from '../lib/ci-round-reuse.mjs'
import { readRoundHeader } from '../lib/ci-round-reuse-github.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const WORKFLOW = 'ci.yml'
const SNAPSHOT = /^packages\/design-system\/product-template\//
const body = (response) => { try { return response?.ok ? JSON.parse(response.text) : null } catch { return null } }

/** 更早的一輪要不要取消:回理由(要取消)或 null(留著)。round / now = readRoundHeader 的結果,files = 兩次合併結果差的檔(null = 讀不到) */
export function supersededWhy({ now, round, files }) {
  if (!now?.pr || !round?.pr || round.pr !== now.pr || round.event !== 'pull_request' || round.workflow !== WORKFLOW || round.status === 'completed' || round.runId === now.runId) return null
  if (!(Date.parse(round.createdAt) <= Date.parse(now.createdAt))) return null
  if (now.draft === true) return '新的一輪是草稿,不沿用'
  if (round.draft === true) return '更早那一輪是草稿,不能沿用'
  if (now.draft !== false || round.draft !== false || !now.base || !round.base) return null
  if (round.base !== now.base) return 'main 前進過,不能沿用'
  if (!Array.isArray(files)) return null
  const other = files.find((f) => !SNAPSHOT.test(f) && !RECORD_FILES.some((re) => re.test(f)))
  return other ? `不只差帳或說明(例 ${other})` : null
}

/** 這一輪除了放行那一格,還有沒有別的紅(逐格讀不到 = 當成有:整輪重跑比較不會漏) */
export const reallyRed = (jobs) => !Array.isArray(jobs) || jobs.some((j) => j?.name !== FULL_SUITE_CHECK_NAME && !['success', 'skipped'].includes(j?.conclusion))

/** run 只剩放行那一格紅時要不要補按:回 'suite'(只重跑紅的)、'round'(整輪重跑)或 null。earlier = 它前面的正式輪 [{ status, conclusion, attempt }] */
export function resumeAction({ run, jobs, fanInName, earlier }) {
  if (run?.status !== 'completed' || run?.conclusion !== 'failure' || Number(run?.run_attempt) !== 1 || !Array.isArray(jobs)) return null
  if (reallyRed(jobs) || !jobs.some((j) => j?.name === FULL_SUITE_CHECK_NAME && j?.conclusion === 'failure')) return null
  // 沿用的那幾組一定是略過的;必過的 Verify 要是綠的(它紅就不是在等舊輪)
  if (!jobs.some((j) => j?.conclusion === 'skipped') || !jobs.some((j) => j?.name === fanInName && j?.conclusion === 'success')) return null
  if (!earlier.length) return null
  // 重跑過的舊輪不能當證據(要第 1 次就綠):不必等它,整輪重跑,ci-scope 會重判
  if (earlier.some((r) => Number(r.attempt) !== 1)) return 'round'
  if (earlier.some((r) => r.status !== 'completed')) return null
  return earlier.every((r) => r.conclusion === 'success') ? 'suite' : 'round'
}

function listRuns({ repository, branch, sinceMs, transport }) {
  const since = new Date(sinceMs).toISOString().replace(/\.\d+Z$/, 'Z')
  const list = body(transport('GET', `repos/${repository}/actions/workflows/${WORKFLOW}/runs?event=pull_request&branch=${encodeURIComponent(branch)}&created=${encodeURIComponent(`>=${since}`)}&per_page=100`))
  return Array.isArray(list?.workflow_runs) ? list.workflow_runs : []
}

export function runCompanion({ mode, runId, repository, transport, fetchHeads, gitRun, fanInName, log = console.log }) {
  const run = body(transport('GET', `repos/${repository}/actions/runs/${runId}`))
  if (!run || run.event !== 'pull_request' || !run.head_branch) { log(`· run ${runId} 不是 PR 的那一輪或讀不到,不動`); return [] }
  const runs = listRuns({ repository, branch: run.head_branch, sinceMs: Date.parse(run.created_at) - REUSE_MAX_AGE_MS, transport }).filter((r) => r?.id !== run.id)
  const own = readRoundHeader({ repository, run, transport })
  const done = []
  const post = (path, text) => { const response = transport('POST', path); log(`${response?.ok ? '✓' : '✗'} ${text}${response?.ok ? '' : `(HTTP ${response?.code})`}`); if (response?.ok) done.push(path) }
  if (mode === 'superseded') {
    for (const older of runs.filter((r) => r.status !== 'completed')) {
      const round = readRoundHeader({ repository, run: older, transport })
      const same = own.base && own.base === round.base && own.head && round.head && own.draft === false && round.draft === false
      const files = same && fetchHeads([own.base, own.head, round.head]) ? mergedChanges({ base: own.base, from: round.head, to: own.head, gitRun })?.files ?? null : null
      const why = supersededWhy({ now: own, round, files })
      if (why) post(`repos/${repository}/actions/runs/${older.id}/cancel`, `取消 run ${older.id}:${why}`)
      else log(`· 留著 run ${older.id}`)
    }
    return done
  }
  if (!own.pr || own.draft !== false) { log('· 跑完的這一輪不是正式 PR 的,不動'); return done }
  const jobsOf = (id) => readRunJobs((path) => transport('GET', path), `repos/${repository}/actions/runs/${id}/jobs?filter=latest`)
  const rounds = [run, ...runs].map((r) => ({ raw: r, header: r === run ? own : readRoundHeader({ repository, run: r, transport }) })).filter(({ header }) => header.pr === own.pr && header.draft === false)
  // 這一輪自己也在內:它可能就是等舊輪的那一輪,而舊輪在它變紅之前剛好跑完
  for (const { raw: newer } of rounds.filter(({ raw }) => raw.status === 'completed' && raw.conclusion === 'failure' && Number(raw.run_attempt) === 1 && Date.parse(raw.created_at) >= Date.parse(run.created_at))) {
    const earlier = rounds.filter(({ raw }) => raw !== newer && Date.parse(raw.created_at) <= Date.parse(newer.created_at)).map(({ raw }) => ({ status: raw.status, conclusion: raw.conclusion, attempt: raw.run_attempt }))
    const action = resumeAction({ run: newer, jobs: jobsOf(newer.id), fanInName, earlier })
    if (!action) { log(`· run ${newer.id} 不用補按`); continue }
    // 按之前再讀一次:別人按過了就不按
    const latest = body(transport('GET', `repos/${repository}/actions/runs/${newer.id}`))
    if (Number(latest?.run_attempt) !== 1 || latest?.status !== 'completed') { log(`· run ${newer.id} 已經被重跑,不按`); continue }
    post(`repos/${repository}/actions/runs/${newer.id}/${action === 'suite' ? 'rerun-failed-jobs' : 'rerun'}`, `${action === 'suite' ? '重跑放行那一格' : '整輪重跑(沿用的那一輪有紅)'}:run ${newer.id}`)
  }
  return done
}

/** ci.yml 上必過 Verify 的名字(不裝套件,不 parse yaml:讀 job 那一段的 name 行) */
export const fanInNameOf = (source) => new RegExp(`^ {2}${FAN_IN_JOB}:\\n(?: {4}.*\\n)*? {4}name: (.+)$`, 'm').exec(source)?.[1].trim() ?? null

if (isDirectRun(import.meta.url)) {
  const [mode, runId] = /^--(superseded|finished)=(\d+)$/.exec(process.argv[2] ?? '')?.slice(1) ?? []
  const token = process.env.GITHUB_TOKEN
  if (!mode || !token || !process.env.GITHUB_REPOSITORY) { console.error('✗ ci-round-companion:要 --superseded=<run id> 或 --finished=<run id>,以及 GITHUB_TOKEN、GITHUB_REPOSITORY'); process.exit(2) }
  const { readFileSync } = await import('node:fs')
  const transport = (method, path) => {
    const r = spawnSync('curl', ['-sS', '--retry', '3', '--retry-delay', '2', '--max-time', '30', '-X', method, '-H', '@-', '-H', 'Accept: application/vnd.github+json', '-H', 'X-GitHub-Api-Version: 2022-11-28', '-H', 'User-Agent: ci-round-companion', '-w', '\n%{http_code}', `https://api.github.com/${path}`], { input: `Authorization: Bearer ${token}\n`, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const raw = `${r.stdout ?? ''}`
    const at = raw.lastIndexOf('\n')
    const code = Number(raw.slice(at + 1)) || 0
    return { code, ok: code >= 200 && code < 300, text: raw.slice(0, at) }
  }
  const gitRun = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
  // 只取物件、不簽出:PR 的程式一行都不執行
  const fetchHeads = (oids) => oids.every((x) => /^[0-9a-f]{40}$/.test(x)) && spawnSync('git', ['fetch', '--no-tags', '--quiet', 'origin', ...oids], { stdio: 'inherit' }).status === 0
  runCompanion({ mode, runId, repository: process.env.GITHUB_REPOSITORY, transport, gitRun, fetchHeads, fanInName: fanInNameOf(readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8')) })
}
