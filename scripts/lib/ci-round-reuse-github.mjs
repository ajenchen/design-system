/**
 * 沿用更早一輪的綠:從 GitHub 讀(BL-1506;判定只在 ci-round-reuse.mjs,這裡不另判)。
 * transport(method, path) → { ok, code, text } 由呼叫端給:CI 用 workflow 的 GITHUB_TOKEN,release:auto 用它自己的。
 * 讀不到一律往「不沿用」倒:欄位留 null、清單回 null、整套回整輪。只 import node: 內建與同資料夾的檔(full-suite job 沒裝套件)。
 */
import { readRunJobs } from './ci-full-suite.mjs'
import { notRecords, planRound, reuseEvidenceVerdict, REUSE_MAX_AGE_MS, roundProblem } from './ci-round-reuse.mjs'

/**
 * ci.yml 的 run-name(逐字;ci-workflow-scope 測試斷言)。GitHub 的 run 清單不寫「是不是草稿」與「併的是哪個 main」,只有名字是每一輪自己能寫的:
 * 寫 PR 編號、哪一種、合併 commit。main 與 head 再從那個合併 commit 的兩個 parent 讀,不信名字以外的說法。
 */
export const ROUND_RUN_NAME = "${{ github.event_name == 'pull_request' && format('PR #{0} {1} {2}', github.event.pull_request.number, github.event.pull_request.draft && '草稿' || '合併前', github.sha) || '' }}"
export function parseRoundTitle(title) {
  const m = /^PR #([1-9]\d*) (草稿|合併前) ([0-9a-f]{40})$/.exec(`${title ?? ''}`)
  return m ? { pr: Number(m[1]), draft: m[2] === '草稿', merge: m[3] } : null
}
const json = (response) => { try { return response?.ok ? JSON.parse(response.text) : null } catch { return null } }

/** run 清單的一筆 → 一輪的基本欄位(不含逐格);讀不到的欄位留 null,判定那邊當成讀不到。多一次 API:合併 commit 的兩個 parent。 */
export function readRoundHeader({ repository, run, transport }) {
  const title = parseRoundTitle(run?.display_title)
  const listed = Array.isArray(run?.pull_requests) ? run.pull_requests.map((p) => p?.number) : []
  const parents = title ? json(transport('GET', `repos/${repository}/git/commits/${title.merge}`))?.parents?.map((p) => p?.sha) : null
  const exact = Array.isArray(parents) && parents.length === 2 && parents[1] === run?.head_sha
  return {
    runId: run?.id ?? null, event: run?.event ?? null, workflow: run?.path ? `${run.path}`.split('@')[0].split('/').pop() : null,
    // 名字說的 PR 跟 GitHub 列的不同 → 當讀不到(null),不猜是哪一個
    pr: title && (!listed.length || listed.includes(title.pr)) ? title.pr : null,
    draft: title ? title.draft : null, head: exact ? parents[1] : null, base: exact ? parents[0] : null,
    status: run?.status ?? null, conclusion: run?.conclusion ?? null, createdAt: run?.created_at ?? null, startedAt: run?.run_started_at ?? null, attempt: run?.run_attempt ?? null, jobs: null, planned: null,
  }
}

/** 補上逐格:planned = 每一格都已經建立、而且沒有一格是略過的 job(還沒建立 = 不知道它要不要跑,不算) */
export function withJobs({ repository, round, transport, names }) {
  const jobs = readRunJobs((path) => transport('GET', path), `repos/${repository}/actions/runs/${round.runId}/jobs?filter=latest`)
  if (!jobs) return round
  const there = new Set(jobs.filter((j) => j?.conclusion !== 'skipped').map((j) => j?.name))
  return { ...round, jobs, planned: Object.keys(names).filter((k) => names[k].every((n) => there.has(n))) }
}

export const roundNow = (round) => ({ event: round.event, draft: round.draft, pr: round.pr, workflow: round.workflow, head: round.head, base: round.base })

/** 同一條分支、run 自己之前 24 小時內建立的每一輪(新的在前);讀不到或讀不完 → null */
export function readEarlierRuns({ repository, workflowFile, run, transport, perPage = 50, maxPages = 4 }) {
  const at = Date.parse(run?.created_at ?? '')
  if (!run?.head_branch || !Number.isFinite(at)) return null
  const since = new Date(at - REUSE_MAX_AGE_MS).toISOString().replace(/\.\d+Z$/, 'Z')
  const runs = []
  for (let page = 1; page <= maxPages; page += 1) {
    const body = json(transport('GET', `repos/${repository}/actions/workflows/${workflowFile}/runs?event=pull_request&branch=${encodeURIComponent(run.head_branch)}&created=${encodeURIComponent(`>=${since}`)}&per_page=${perPage}&page=${page}`))
    if (!Array.isArray(body?.workflow_runs) || !Number.isInteger(body.total_count)) return null
    runs.push(...body.workflow_runs)
    if (runs.length >= body.total_count) return runs.filter((r) => r?.id !== run.id && Date.parse(r?.created_at ?? '') <= at).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id)
    if (!body.workflow_runs.length) return null
  }
  return null
}

/**
 * 整套:從 GitHub 找更早的輪、比內容、判哪些可沿用。回 { now, nowMs, plan };讀不到 → plan 是整輪、寫明理由(不丟例外)。
 *   runId = 要判的那一輪;compare(old, base) → { compared, selection }(沒有 = null)。
 *   「現在」= 那一輪這次嘗試的開始時間(run_started_at):ci-scope、Full suite、release:auto 三處什麼時候問,答案都一樣;
 *   不用建立時間 —— 重跑同一輪時它不會變,隔兩天重跑會把過期的輪當成 24 小時內。讀不到 → 整輪。
 * 逐格讀很慢(一輪約 10 頁),所以先只比內容:沒有一輪是「只差帳或說明」就不讀;有的話從新的讀到第一輪跑滿的為止(再舊的用不到)。
 */
export function readReusePlan({ repository, workflowFile, runId, names, transport, compare, maxRounds = 12 }) {
  const full = (why, now = null, nowMs = NaN) => ({ now, nowMs, plan: { mode: 'full', why, reuse: {}, run: Object.fromEntries(Object.keys(names).map((k) => [k, why])), cancel: [], pending: false } })
  const run = json(transport('GET', `repos/${repository}/actions/runs/${runId}`))
  if (!run) return full('讀不到這一輪自己')
  const own = readRoundHeader({ repository, run, transport })
  const now = roundNow(own)
  const nowMs = Date.parse(own.startedAt ?? '')
  if (now.event !== 'pull_request' || now.draft !== false || !now.pr || !now.head || !now.base) return full('這一輪不是正式 PR,或它併的是哪個 main 讀不到', now, nowMs)
  const runs = readEarlierRuns({ repository, workflowFile, run, transport })
  if (!runs) return full('讀不到更早的輪', now, nowMs)
  const candidates = runs.slice(0, maxRounds).map((r) => {
    const round = readRoundHeader({ repository, run: r, transport })
    const usable = round.draft === false && round.pr === now.pr && round.base === now.base && round.head && ['success', 'failure', null].includes(round.conclusion)
    const compared = usable ? compare(round.head, now.base) : null
    return { round, compared: compared?.compared ?? null, selection: compared?.selection ?? null }
  })
  const close = (c) => Boolean(c.compared && c.selection && !c.selection.fullReasons?.length && !notRecords(c.selection).length)
  if (!candidates.some(close)) return full(candidates.length ? '更早的輪沒有一輪是只差帳或說明' : '沒有更早的輪', now, nowMs)
  const read = []
  for (const c of candidates) {
    c.round = withJobs({ repository, round: c.round, transport, names })
    read.push(c)
    if (close(c) && !roundProblem({ now, round: c.round, nowMs }) && c.round.planned?.length === Object.keys(names).length) break
  }
  return { now, nowMs, plan: planRound({ now, candidates: read, names, nowMs }) }
}

/** 放行前讀回沿用的來源;own = 這一輪的 run 編號。回 reuseEvidenceVerdict 的結果;這一輪自己讀不到 → 紅 */
export function readReuseEvidence({ repository, runId, reuse, names, transport }) {
  const red = (why) => ({ ok: false, status: 'red', problems: [why] })
  const run = json(transport('GET', `repos/${repository}/actions/runs/${runId}`))
  if (!run) return red('讀不到這一輪自己')
  const own = readRoundHeader({ repository, run, transport })
  const rounds = {}
  for (const id of new Set(Object.values(reuse ?? {}).map((r) => r?.runId))) {
    if (!/^\d+$/.test(`${id ?? ''}`)) return red(`沿用清單的 run 編號不是數字(${id ?? '空'})`)
    const from = json(transport('GET', `repos/${repository}/actions/runs/${id}`))
    if (from) rounds[id] = withJobs({ repository, round: readRoundHeader({ repository, run: from, transport }), transport, names })
  }
  return reuseEvidenceVerdict({ now: roundNow(own), reuse, names, rounds, nowMs: Date.parse(own.startedAt ?? '') })
}
