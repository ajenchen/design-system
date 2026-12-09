/**
 * @implements infra/governance/release-workflow.json#steps.id=pr-checks.completion 「exact-head-full-ci-green」 sha:ca325e8b8d74
 * 合併前 exact head 一定要有一次「全套」CI 綠(BL-340,2026-12-09)—— release:auto 的 pr-checks 完成條件 exact-head-full-ci-green
 *(infra/governance/release-workflow.json)。
 *
 * 為什麼要這一條:PR CI 依改動選 job 之後(scripts/ci-steps-for-changes.mjs --scope;草稿 PR 才選、正式 PR 一律全套),
 * 必過的 Verify 在「依改動略過」時也是綠的 —— 「Verify 綠」不再等於「全套綠」。合併前那一個 commit 跑全套,
 * 必須是機器擋的,不是約定。
 *
 * 判法(meta-patterns M37:不用名字存在、不用 MERGED、不用 rollup 代替):
 *   讀這個 head_sha 的 ci.yml run(event = pull_request、run.head_sha 逐字相等),逐一讀它的 jobs(最新一次嘗試);
 *   「全套綠」= run 已完成且 success、每個 job 的 head_sha 都是這個 head、每個 job 都 success(一個 skipped 都不准),
 *   而且這個 head 的 ci.yml 展開出來的每一個 job 名(expectedCiJobNames)都在、都 success。
 *   有一個就 green;沒有而有 run 還在跑 = running;最新那一個完成的 run 紅了 = red;
 *   其餘(沒有 run、只有依改動略過的綠、被取消)= missing → release:auto 觸發全套(草稿轉正式)並等;讀不到 / 展不開 = unreadable。
 */

import { scopeCondition as ciScopeCondition } from '../ci-steps-for-changes.mjs'

const RED = new Set(['failure', 'timed_out', 'startup_failure', 'action_required', 'stale'])

/**
 * ci.yml(已 parse)→ PR 全套跑時每一個 job 在 GitHub 上的名字(check-run 名)。
 * 命名規則(2026-12-09 以 run 48017343495 的 87 個 job 名核對):
 *   沒 matrix:name(沒寫用 key);有 matrix:name 裡有 `${{ matrix.x }}` 就代換,沒有就在後面加 ` (值, 值)`;
 *   matrix 的組合照軸的宣告順序展開(第一軸在外層)。
 * 展不開就回 { names: null, why }(include / exclude、軸不是純量陣列、名字裡有 matrix 以外的運算式、
 * job 的 if 不是「一定跑」或「依改動選」那兩種)—— 讀不懂 ≠ 沒有要求,呼叫端當 unreadable。
 */
export function expectedCiJobNames(doc, { scopeCondition = ciScopeCondition } = {}) {
  const names = []
  const PR_ONLY = "github.event_name == 'pull_request'"
  for (const [key, job] of Object.entries(doc?.jobs ?? {})) {
    const cond = job?.if ?? null
    if (cond !== null && cond !== 'always()' && cond !== PR_ONLY && !(scopeCondition && cond === scopeCondition(key))) {
      return { names: null, why: `${key} 的 if「${cond}」判不出 PR 全套時會不會跑` }
    }
    const template = String(job?.name ?? key)
    const matrix = job?.strategy?.matrix ?? null
    if (!matrix) {
      if (template.includes('${{')) return { names: null, why: `${key} 的名字有運算式「${template}」` }
      names.push(template)
      continue
    }
    if (typeof matrix !== 'object' || Array.isArray(matrix)) return { names: null, why: `${key} 的 matrix 不是物件` }
    const axes = Object.entries(matrix)
    if (axes.some(([axis]) => axis === 'include' || axis === 'exclude')) return { names: null, why: `${key} 的 matrix 有 include / exclude` }
    if (!axes.length || axes.some(([, values]) => !Array.isArray(values) || !values.length || values.some((v) => v === null || typeof v === 'object'))) {
      return { names: null, why: `${key} 的 matrix 軸不是純量陣列` }
    }
    let combos = [[]]
    for (const [axis, values] of axes) combos = combos.flatMap((c) => values.map((v) => [...c, [axis, String(v)]]))
    const expressions = [...template.matchAll(/\$\{\{\s*([^}]*?)\s*\}\}/g)]
    if (expressions.some((m) => !/^matrix\.[\w-]+$/.test(m[1]) || !Object.hasOwn(matrix, m[1].slice(7)))) {
      return { names: null, why: `${key} 的名字有 matrix 以外的運算式「${template}」` }
    }
    for (const combo of combos) {
      const values = Object.fromEntries(combo)
      names.push(expressions.length
        ? template.replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_, axis) => values[axis])
        : `${template} (${combo.map(([, v]) => v).join(', ')})`)
    }
  }
  return { names, why: null }
}

const isCiRun = (run, ciWorkflowFile) => {
  const path = `${run?.path || ''}`
  return path === ciWorkflowFile || path.endsWith(`/${ciWorkflowFile}`)
}

/**
 * 一個 run 是不是這個 head 的全套綠:回 { full: bool, why }(why = 不是全套的第一個理由)。
 * jobs = 這個 run 最新一次嘗試的 jobs(GET …/runs/{id}/jobs?filter=latest,翻完頁)。
 */
export function runIsFullSuiteGreen({ run, jobs, headSha, expectedNames }) {
  if (run?.head_sha !== headSha) return { full: false, why: `run ${run?.id} 的 head_sha ${run?.head_sha} 不是 ${headSha}` }
  if (run?.status !== 'completed' || run?.conclusion !== 'success') return { full: false, why: `run ${run?.id} 是 ${run?.status}/${run?.conclusion}` }
  if (!Array.isArray(jobs) || !jobs.length) return { full: false, why: `run ${run?.id} 讀不到 jobs` }
  const wrongHead = jobs.find((j) => j?.head_sha !== headSha)
  if (wrongHead) return { full: false, why: `job「${wrongHead.name}」的 head_sha ${wrongHead.head_sha} 不是 ${headSha}` }
  const notGreen = jobs.find((j) => j?.status !== 'completed' || j?.conclusion !== 'success')
  if (notGreen) return { full: false, why: `job「${notGreen.name}」是 ${notGreen.status}/${notGreen.conclusion}${notGreen.conclusion === 'skipped' ? '(依改動略過 = 不是全套)' : ''}` }
  const seen = new Set(jobs.map((j) => j.name))
  const missing = expectedNames.filter((n) => !seen.has(n))
  if (missing.length) return { full: false, why: `少了 ${missing.length} 個 job(例「${missing[0]}」)` }
  return { full: true, why: null }
}

/**
 * 這個 head 的全套 CI 狀態(純函式;判定表在 infra/governance/test/release-workflow.test.mjs「BL-340」)。
 * runs = GET actions/runs?head_sha=<head>&event=pull_request 的 workflow_runs;jobsByRun = { [runId]: jobs | null(讀不到) }。
 * 回 { status: 'green' | 'running' | 'red' | 'missing' | 'unreadable', runId, detail }。
 */
export function classifyFullSuite({ headSha, runs, jobsByRun = {}, expectedNames, ciWorkflowFile }) {
  if (!/^[0-9a-f]{40}$/.test(headSha ?? '')) return { status: 'unreadable', runId: null, detail: 'head 不是 40 碼 sha' }
  if (!Array.isArray(runs)) return { status: 'unreadable', runId: null, detail: '讀不到這個 head 的 run 清單' }
  if (!Array.isArray(expectedNames) || !expectedNames.length) return { status: 'unreadable', runId: null, detail: '展不開 ci.yml 的 job 清單' }
  const candidates = runs
    .filter((r) => isCiRun(r, ciWorkflowFile) && r?.event === 'pull_request' && r?.head_sha === headSha)
    .sort((a, b) => `${b.created_at}`.localeCompare(`${a.created_at}`) || (b.id ?? 0) - (a.id ?? 0))
  const notes = []
  for (const run of candidates) {
    if (run.status !== 'completed' || run.conclusion !== 'success') continue
    const jobs = jobsByRun[run.id]
    if (jobs === null || jobs === undefined) return { status: 'unreadable', runId: run.id, detail: `讀不到 run ${run.id} 的 jobs` }
    const verdict = runIsFullSuiteGreen({ run, jobs, headSha, expectedNames })
    if (verdict.full) return { status: 'green', runId: run.id, detail: `run ${run.id}:${jobs.length} 個 job 全 success,含 ci.yml 展開的 ${expectedNames.length} 個` }
    notes.push(verdict.why)
  }
  const running = candidates.find((r) => r.status !== 'completed')
  if (running) return { status: 'running', runId: running.id, detail: `run ${running.id} 還在跑(${running.status})` }
  const latest = candidates[0]
  if (latest && RED.has(`${latest.conclusion}`)) return { status: 'red', runId: latest.id, detail: `最新的 run ${latest.id} 是 ${latest.conclusion}` }
  return {
    status: 'missing',
    runId: latest?.id ?? null,
    detail: candidates.length ? `這個 head 沒有全套綠的 run(${notes[0] ?? `最新的 run ${latest.id} 是 ${latest.conclusion}`})` : '這個 head 沒有任何 pull_request 的 CI run',
  }
}
