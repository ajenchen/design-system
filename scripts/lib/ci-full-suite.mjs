/**
 * @implements infra/governance/release-workflow.json#steps.id=pr-checks.completion 「exact-head-full-ci-green」 sha:ca325e8b8d74
 * 合併前 exact head 一定要有一次「全套」CI 綠(BL-340,2026-12-09)—— release:auto 的 pr-checks 完成條件 exact-head-full-ci-green
 *(infra/governance/release-workflow.json)。
 *
 * 為什麼要這一條:PR CI 依改動選 job 之後(scripts/gates/static/ci-steps-for-changes.mjs --scope;草稿 PR 才選、正式 PR 一律全套),
 * 必過的 Verify 在「依改動略過」時也是綠的 —— 「Verify 綠」不再等於「全套綠」。合併前那一個 commit 跑全套,
 * 必須是機器擋的,不是約定。
 *
 * 判法(meta-patterns M37:不用名字存在、不用 MERGED、不用 rollup 代替):
 *   讀這個 head_sha 的 ci.yml run(event = pull_request、run.head_sha 逐字相等),逐一讀它的 jobs(最新一次嘗試);
 *   「全套」= run 已完成、每個 job 的 head_sha 都是這個 head、這個 head 的 ci.yml 展開出來的每一個 job 名(expectedCiJobNames)都在、
 *   每個 job 都**跑了**(一個 skipped 都不准);「綠」= 餵進必過檢查的那一組(gating:verify、full-suite 與它們 needs 的閉包)每個都 success。
 *   必過那一組以外的 job(現在只有提示性的 verify-authority-candidate)要跑過,結論不擋 —— 它刻意不進 fan-in(ci.yml 該 job 檔頭:
 *   放進必過會把修它的 PR 也鎖死);R1(2026-12-09 規格核對):原本「run 結論 success、每個 job 都 success」把它也算進必綠,
 *   0.1.0-beta.161 實際合併的 head c7c5bf05(只有它紅)在新規則下判紅,release:auto 會自鎖。
 *   有一個就 green;沒有而有 run 還在跑 = running;最新那一個完成、沒被取消的 run 裡必過那一組有紅 = red;
 *   其餘(沒有 run、只有依改動略過的綠、被取消、只有提示性 job 紅)= missing → release:auto 觸發全套(草稿轉正式)並等;讀不到 / 展不開 = unreadable。
 *
 * 選項 B(user 2026-12-09 授權:「可以」—— 協調者問「我就照 B 改 GitHub 的合併保護設定，改完讀回確認」):GitHub 的必過檢查再加一個
 *   「Full suite(合併前 exact head 全套)」,只有全套那一輪才會出現這個名字而且綠。名字依 ci-scope 的 mode 分流(fullSuiteNameExpression):
 *   草稿依改動那一輪 job 叫另一個名字 → 必過的 context 在那一輪根本不存在(GitHub 顯示 Expected,草稿本來就不能合併);
 *   ci-scope 紅(mode 空字串)落到必過的名字、而且判紅 —— fail closed。名字常數只住本檔:ci.yml 的 name 運算式、
 *   infra/governance/desired/github.json 的 context、release-orchestrator 讀的名字由 infra/governance/test/ci-workflow-scope.test.mjs 斷言三者相同。
 *   讀回時另核:必過名字的 job 綠了,那一輪就必須是全套(有 skipped = 名字分流壞了 → red,GitHub 那一層的機器擋失效,修 ci.yml)。
 */

import { FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB, scopeCondition as ciScopeCondition } from './ci-job-names.mjs'

const RED = new Set(['failure', 'timed_out', 'startup_failure', 'action_required', 'stale'])
const JOB_RED = new Set(['failure', 'timed_out', 'startup_failure', 'action_required', 'cancelled', 'stale'])

/** 必過檢查的名字(GitHub ruleset 19814669 的 context;infra/governance/desired/github.json 同一字串) */
export const FULL_SUITE_CHECK_NAME = 'Full suite(合併前 exact head 全套)'
/**
 * GitHub 上 job(check run)名能完整保留的長度,以 UTF-8 bytes 算。超過就被截短、尾巴接「...」,跟 ci.yml 展開的名字對不上 ——
 * 全套判定讀成「少了 job」、必過檢查與 release-self-audit 的 fresh-consumer 以名字找 check run 也找不到(0.1.0-beta.164 PR #197 實測,
 * 經過在 BL-514 evidence)。98、99 bytes 沒量到,取量得到的 97(保守)。
 */
// @value-source: governance/backlog/items.json:19464 「GitHub 實測把 100 bytes 的 job 名截成 97 bytes 再接「...」」
export const GITHUB_JOB_NAME_MAX_BYTES = 97
/** 草稿依改動那一輪,同一個 job 的名字(不是必過的 context) */
export const FULL_SUITE_SELECTIVE_NAME = 'Full suite(依改動那一輪,不是全套)'
/**
 * ci.yml full-suite job 的 name 運算式(逐字;GitHub 文件 Contexts「Context availability」:jobs.<job_id>.name 可用 needs)。
 * mode = selective → 非必過名字;其餘(full,或 ci-scope 紅 / 沒輸出 = 空字串)→ 必過名字。
 */
export const fullSuiteNameExpression = (scopeJob = SCOPE_JOB) =>
  `\${{ needs.${scopeJob}.outputs.mode == 'selective' && '${FULL_SUITE_SELECTIVE_NAME}' || '${FULL_SUITE_CHECK_NAME}' }}`

/**
 * ci.yml(已 parse)→ PR 全套跑時每一個 job 在 GitHub 上的名字(check-run 名),與其中「必過那一組」(gating)的名字。
 * 命名規則(2026-12-09 以 run 48017343495 的 87 個 job 名核對):
 *   沒 matrix:name(沒寫用 key);有 matrix:name 裡有 `${{ matrix.x }}` 就代換,沒有就在後面加 ` (值, 值)`;
 *   matrix 的組合照軸的宣告順序展開(第一軸在外層)。名字逐字等於 fullSuiteNameExpression() 的 job → 全套那一輪的名字 FULL_SUITE_CHECK_NAME。
 * gating = 必過檢查的 job(verify、full-suite)與它們 needs 的閉包;ci.yml 裡兩個都沒有(只有測試的小 fixture)→ 全部都算 gating(最嚴)。
 * 展不開就回 { names: null, gating: null, why }(include / exclude、軸不是純量陣列、名字裡有 matrix 以外的運算式、
 * job 的 if 不是「一定跑」或「依改動選」那兩種)—— 讀不懂 ≠ 沒有要求,呼叫端當 unreadable。
 */
export function expectedCiJobNames(doc, { scopeCondition = ciScopeCondition } = {}) {
  const names = []
  const namesOf = {}
  const unreadable = (why) => ({ names: null, gating: null, why })
  const PR_ONLY = "github.event_name == 'pull_request'"
  const jobs = doc?.jobs ?? {}
  for (const [key, job] of Object.entries(jobs)) {
    const cond = job?.if ?? null
    if (cond !== null && cond !== 'always()' && cond !== PR_ONLY && !(scopeCondition && cond === scopeCondition(key))) {
      return unreadable(`${key} 的 if「${cond}」判不出 PR 全套時會不會跑`)
    }
    const template = String(job?.name ?? key)
    const matrix = job?.strategy?.matrix ?? null
    if (!matrix) {
      if (template === fullSuiteNameExpression()) { names.push(FULL_SUITE_CHECK_NAME); namesOf[key] = [FULL_SUITE_CHECK_NAME]; continue }
      if (template.includes('${{')) return unreadable(`${key} 的名字有運算式「${template}」`)
      names.push(template)
      namesOf[key] = [template]
      continue
    }
    if (typeof matrix !== 'object' || Array.isArray(matrix)) return unreadable(`${key} 的 matrix 不是物件`)
    const axes = Object.entries(matrix)
    if (axes.some(([axis]) => axis === 'include' || axis === 'exclude')) return unreadable(`${key} 的 matrix 有 include / exclude`)
    if (!axes.length || axes.some(([, values]) => !Array.isArray(values) || !values.length || values.some((v) => v === null || typeof v === 'object'))) {
      return unreadable(`${key} 的 matrix 軸不是純量陣列`)
    }
    let combos = [[]]
    for (const [axis, values] of axes) combos = combos.flatMap((c) => values.map((v) => [...c, [axis, String(v)]]))
    const expressions = [...template.matchAll(/\$\{\{\s*([^}]*?)\s*\}\}/g)]
    if (expressions.some((m) => !/^matrix\.[\w-]+$/.test(m[1]) || !Object.hasOwn(matrix, m[1].slice(7)))) {
      return unreadable(`${key} 的名字有 matrix 以外的運算式「${template}」`)
    }
    namesOf[key] = []
    for (const combo of combos) {
      const values = Object.fromEntries(combo)
      const name = expressions.length
        ? template.replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_, axis) => values[axis])
        : `${template} (${combo.map(([, v]) => v).join(', ')})`
      names.push(name)
      namesOf[key].push(name)
    }
  }
  // 展開後超過 GitHub 能完整保留的長度 → 展不開(呼叫端當 unreadable、指名是哪一個),不默默判成「這一輪少了 job」
  const tooLong = names.find((name) => Buffer.byteLength(name, 'utf8') > GITHUB_JOB_NAME_MAX_BYTES)
  if (tooLong) return unreadable(`job 名「${tooLong}」${Buffer.byteLength(tooLong, 'utf8')} bytes,超過 GitHub 能完整保留的 ${GITHUB_JOB_NAME_MAX_BYTES} bytes(GitHub 會截短成尾巴「...」,跟這裡展開的對不上):把 job 名縮短`)
  const roots = Object.keys(jobs).filter((key) => key === FAN_IN_JOB || key === FULL_SUITE_JOB || String(jobs[key]?.name ?? '') === fullSuiteNameExpression())
  if (!roots.length) return { names, gating: [...names], why: null }
  const closure = new Set()
  const visit = (key) => {
    if (closure.has(key) || !Object.hasOwn(jobs, key)) return
    closure.add(key)
    for (const up of [jobs[key]?.needs ?? []].flat()) visit(up)
  }
  roots.forEach(visit)
  return { names, gating: [...closure].flatMap((key) => namesOf[key] ?? []), why: null }
}

const isCiRun = (run, ciWorkflowFile) => {
  const path = `${run?.path || ''}`
  return path === ciWorkflowFile || path.endsWith(`/${ciWorkflowFile}`)
}

/**
 * 一個 run 是不是這個 head 的全套綠:回 { full: bool, why, advisoryRed }(why = 不是全套的第一個理由;advisoryRed = 必過那一組以外、跑了但沒綠的 job 名)。
 * jobs = 這個 run 最新一次嘗試的 jobs(GET …/runs/{id}/jobs?filter=latest,翻完頁)。gatingNames 沒給 = 每個 job 都算必過那一組(最嚴)。
 * 不認得的 job 名(這個 head 的 ci.yml 展不出來的)一律當必過那一組(必須 success)。
 */
export function runIsFullSuiteGreen({ run, jobs, headSha, expectedNames, gatingNames = null }) {
  if (run?.head_sha !== headSha) return { full: false, why: `run ${run?.id} 的 head_sha ${run?.head_sha} 不是 ${headSha}` }
  if (run?.status !== 'completed') return { full: false, why: `run ${run?.id} 是 ${run?.status}/${run?.conclusion}` }
  if (!Array.isArray(jobs) || !jobs.length) return { full: false, why: `run ${run?.id} 讀不到 jobs` }
  const wrongHead = jobs.find((j) => j?.head_sha !== headSha)
  if (wrongHead) return { full: false, why: `job「${wrongHead.name}」的 head_sha ${wrongHead.head_sha} 不是 ${headSha}` }
  const expected = new Set(expectedNames)
  const gating = new Set(gatingNames ?? expectedNames)
  const mustSucceed = (name) => gating.has(name) || !expected.has(name)
  const notDone = jobs.find((j) => j?.status !== 'completed')
  if (notDone) return { full: false, why: `job「${notDone.name}」是 ${notDone.status}/${notDone.conclusion}` }
  const skipped = jobs.find((j) => j?.conclusion === 'skipped')
  if (skipped) return { full: false, why: `job「${skipped.name}」是 completed/skipped(依改動略過 = 不是全套)` }
  const notGreen = jobs.find((j) => mustSucceed(j?.name) && j?.conclusion !== 'success')
  if (notGreen) return { full: false, why: `job「${notGreen.name}」是 ${notGreen.status}/${notGreen.conclusion}(必過那一組)` }
  const notRun = jobs.find((j) => !mustSucceed(j?.name) && (j?.conclusion === 'cancelled' || !j?.conclusion))
  if (notRun) return { full: false, why: `job「${notRun.name}」是 ${notRun.status}/${notRun.conclusion}(沒跑完 = 不是全套)` }
  const seen = new Set(jobs.map((j) => j.name))
  const missing = expectedNames.filter((n) => !seen.has(n))
  if (missing.length) return { full: false, why: `少了 ${missing.length} 個 job(例「${missing[0]}」)` }
  const advisoryRed = jobs.filter((j) => !mustSucceed(j.name) && j.conclusion !== 'success').map((j) => `${j.name}=${j.conclusion}`)
  return { full: true, why: null, advisoryRed }
}

/**
 * 這個 head 的全套 CI 狀態(純函式;判定表在 infra/governance/test/release-workflow.test.mjs「BL-340」)。
 * runs = GET actions/runs?head_sha=<head>&event=pull_request 的 workflow_runs;jobsByRun = { [runId]: jobs | null(讀不到) },
 * 沒讀的 run 不放(undefined)。gatingNames = expectedCiJobNames 的 gating(沒給 = 全部都是必過那一組)。
 * 回 { status: 'green' | 'running' | 'red' | 'missing' | 'unreadable', runId, detail }。
 */
export function classifyFullSuite({ headSha, runs, jobsByRun = {}, expectedNames, gatingNames = null, ciWorkflowFile }) {
  if (!/^[0-9a-f]{40}$/.test(headSha ?? '')) return { status: 'unreadable', runId: null, detail: 'head 不是 40 碼 sha' }
  if (!Array.isArray(runs)) return { status: 'unreadable', runId: null, detail: '讀不到這個 head 的 run 清單' }
  if (!Array.isArray(expectedNames) || !expectedNames.length) return { status: 'unreadable', runId: null, detail: '展不開 ci.yml 的 job 清單' }
  const gating = new Set(gatingNames ?? expectedNames)
  const candidates = runs
    .filter((r) => isCiRun(r, ciWorkflowFile) && r?.event === 'pull_request' && r?.head_sha === headSha)
    .sort((a, b) => `${b.created_at}`.localeCompare(`${a.created_at}`) || (b.id ?? 0) - (a.id ?? 0))
  // 被取消的 run 沒有裁決(concurrency 取消、手動取消):不當全套、也不當紅
  const finished = candidates.filter((r) => r.status === 'completed' && r.conclusion !== 'cancelled')
  // 選項 B 的讀回核對:必過名字的 job 綠了,那一輪必過那一組就一個都不能 skipped —— 依改動那一輪(必過那一組有 skipped)出現必過名字的綠
  // = 名字分流或 --full-suite 判定壞了。只看必過那一組:提示性 job 被略過只是「不是全套」(missing),不是分流壞了
  for (const run of finished) {
    const jobs = jobsByRun[run.id]
    if (!Array.isArray(jobs)) continue
    const skipped = jobs.find((j) => gating.has(j?.name) && j?.conclusion === 'skipped')
    if (skipped && jobs.some((j) => j?.name === FULL_SUITE_CHECK_NAME && j?.conclusion === 'success')) {
      return { status: 'red', runId: run.id, detail: `run ${run.id} 必過那一組有 skipped 的 job(例「${skipped.name}」),卻出現必過名字「${FULL_SUITE_CHECK_NAME}」的綠 —— 名字分流壞了,GitHub 必過檢查那一層的機器擋失效(修 ci.yml 的 full-suite name 運算式或 --full-suite 判定)` }
    }
  }
  const notes = []
  for (const [index, run] of finished.entries()) {
    const jobs = jobsByRun[run.id]
    if (jobs === null) return { status: 'unreadable', runId: run.id, detail: `讀不到 run ${run.id} 的 jobs` }
    if (jobs === undefined) {
      if (index === 0) return { status: 'unreadable', runId: run.id, detail: `最新完成的 run ${run.id} 沒有讀 jobs` }
      break
    }
    const verdict = runIsFullSuiteGreen({ run, jobs, headSha, expectedNames, gatingNames: [...gating] })
    if (verdict.full) {
      const advisory = verdict.advisoryRed.length ? `;必過那一組以外的 ${verdict.advisoryRed.length} 個 job 跑了沒綠(${verdict.advisoryRed.slice(0, 2).join('、')}),不擋` : ''
      return { status: 'green', runId: run.id, detail: `run ${run.id}:${jobs.length} 個 job 都跑了,必過那一組 ${[...gating].length} 個全 success,含 ci.yml 展開的 ${expectedNames.length} 個${advisory}` }
    }
    notes.push(verdict.why)
  }
  const running = candidates.find((r) => r.status !== 'completed')
  if (running) return { status: 'running', runId: running.id, detail: `run ${running.id} 還在跑(${running.status})` }
  const latest = finished[0]
  if (latest && RED.has(`${latest.conclusion}`)) {
    const red = (jobsByRun[latest.id] ?? []).filter((j) => gating.has(j?.name) && JOB_RED.has(`${j?.conclusion}`))
    if (red.length) return { status: 'red', runId: latest.id, detail: `最新的 run ${latest.id} 必過那一組有 ${red.length} 個紅(例「${red[0].name}」=${red[0].conclusion})` }
    notes.unshift(`最新的 run ${latest.id} 是 ${latest.conclusion},但必過那一組沒有紅(只有提示性 job 紅,或那一輪不是全套)`)
  }
  const last = candidates[0]
  return {
    status: 'missing',
    runId: last?.id ?? null,
    detail: candidates.length ? `這個 head 沒有全套綠的 run(${notes[0] ?? `最新的 run ${last.id} 是 ${last.conclusion}`})` : '這個 head 沒有任何 pull_request 的 CI run',
  }
}
