/**
 * @implements infra/governance/release-workflow.json#steps.id=pr-checks.completion 「exact-head-full-ci-green」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「怎樣算過只住 `scripts/lib/ci-full-suite.mjs`,必過的 Full suite 與 release:auto 都照它判」
 * @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「合併前 exact head 要過「合併前全套」」
 * 合併前 exact head 一定要有一次「全套」CI 綠(BL-340,2026-12-09;0.1.0-beta.167 起「全套」= 全部跑過,或合併前那一輪略過的 job
 *   在比較基準 main 那一輪 push CI 都 success 的等價證據,見下「合併前那一輪」)—— release:auto 的 pr-checks 完成條件 exact-head-full-ci-green
 *(infra/governance/release-workflow.json)。
 * 「合併前全套」怎樣算過只住本檔(全盤稽核 167 P7):rules/work-process.md「合回點」、release:auto 的合併前停點(release-orchestrator 的
 * fullSuiteStepStatus 與合併前停下的訊息)、必過檢查名(FULL_SUITE_CHECK_NAME;infra/governance/desired/github.json 的 context 由
 * ci-workflow-scope 測試斷言逐字相同)都只引這裡,不另寫判法。
 *
 * 為什麼要這一條:PR CI 依改動選 job 之後(scripts/gates/static/ci-steps-for-changes.mjs --scope;草稿 PR 跟上次驗過的狀態選,
 * 正式 PR 跟 main 選 —— 0.1.0-beta.167 起,見下「合併前那一輪」),
 * 必過的 Verify 在「依改動略過」時也是綠的 —— 「Verify 綠」不再等於「全套綠」。合併前那一個 commit 跑全套(或略過的有等價證據),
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
 * 合併前那一輪(BL-578 附加,0.1.0-beta.167;user 2026-12-15:「然後167沒有要改任何畫面，除非bug，所以應該檢查非常快」):
 *   正式 PR 的 ci-scope 以「這個 PR 在 main 上的全部改動」選 job(mode pre-merge;CI 設定改了 / 分類不到 / 讀不出 → 全套)。
 *   上面「一個 skipped 都不准」因此多一個例外,只准 skippable(skippableJobs)點名的 job 略過 —— 點名的來源是呼叫端**自己重算**的選法
 *  (release-orchestrator readFullSuiteState → ci-steps-for-changes --scope --pre-merge,不信那一輪自己報的;M37:直接比「改到的檔 →
 *   要的 job」集合,不拿名字或數量當全套的代理),而且略過的每個 job 在比較基準 main 那一輪 push CI 必須 completed / success
 *  (baseEvidenceVerdict:等價證據要量;讀不到 = unreadable、還在跑 = running、不是綠 = red)。沒給 skippable = 照舊全套(最嚴)。
 *   第二個例外(BL-1506,user 2026-12-30 同意):跟同一個 PR 更早一輪正式的合併前檢查只差帳、待辦、公告文字或說明時,瀏覽器 job 沿用那一輪的綠。
 *   條件與判定只住 scripts/lib/ci-round-reuse.mjs(同一個 main、24 小時內、那一組逐格第 1 次就 success;那一組紅或讀不到 → 那一組照跑,那一輪別組紅不影響)。
 *   Full suite 逐格讀回那一輪;release:auto 不信雲端報的,自己從 GitHub 找更早的輪重算再讀回(readReuseState)。
 * 選項 B(user 2026-12-09 授權:「可以」—— 協調者問「我就照 B 改 GitHub 的合併保護設定，改完讀回確認」):GitHub 的必過檢查再加一個
 *   「Full suite(合併前 exact head 全套)」,只有全套那一輪、或合併前那一輪略過的 job 在比較基準 main 上都有綠的等價證據
 *  (那個 job 自己用 GITHUB_TOKEN 讀:readBaseCiEvidence + baseEvidenceVerdict,與 release:auto 同一支;規格核對必修 1)時,才會出現這個名字而且綠。名字依 ci-scope 的 mode 分流(fullSuiteNameExpression):
 *   草稿依改動那一輪 job 叫另一個名字 → 必過的 context 在那一輪根本不存在(GitHub 顯示 Expected,草稿本來就不能合併);
 *   ci-scope 紅(mode 空字串)落到必過的名字、而且判紅 —— fail closed。名字常數只住本檔:ci.yml 的 name 運算式、
 *   infra/governance/desired/github.json 的 context、release-orchestrator 讀的名字由 infra/governance/test/ci-workflow-scope.test.mjs 斷言三者相同。
 *   讀回時另核:必過名字的 job 綠了,那一輪就必須是全套,或略過的只有選法點名、而且在 main 那一輪都 success 的(其餘 skipped = 名字分流壞了
 *   → red,GitHub 那一層的機器擋失效,修 ci.yml)。
 */

import { FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB, scopeCondition as ciScopeCondition } from './ci-job-names.mjs'

const RED = new Set(['failure', 'timed_out', 'startup_failure', 'action_required', 'stale'])
const JOB_RED = new Set(['failure', 'timed_out', 'startup_failure', 'action_required', 'cancelled', 'stale'])

/**
 * 必過檢查的名字(GitHub ruleset 19814669 的 context;infra/governance/desired/github.json 同一字串)。名字裡的「全套」= 全部跑過,
 * 或合併前那一輪略過的 job 在比較基準 main 那一輪都 success(等價證據,那個 job 自己讀;規格核對必修 1 選擇保留名字、不改 ruleset 的 context)。
 */
export const FULL_SUITE_CHECK_NAME = 'Full suite(合併前 exact head 全套)'
/**
 * GitHub 上 job(check run)名能完整保留的長度,以 UTF-8 bytes 算。超過就被截短、尾巴接「...」,跟 ci.yml 展開的名字對不上 ——
 * 全套判定讀成「少了 job」、必過檢查與 release-self-audit 的 fresh-consumer 以名字找 check run 也找不到(0.1.0-beta.164 PR #197 實測,
 * 經過在 BL-514 evidence)。98、99 bytes 沒量到,取量得到的 97(保守)。
 */
// @value-source: governance/backlog/items.json 「GitHub 實測把 100 bytes 的 job 名截成 97 bytes 再接「...」」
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
 * 展不開就回 { names: null, gating: null, why, reason }(reason 只有「名字超過 GitHub 能完整保留的長度」填 'job-name-too-long',其餘 null;why 是給人看的字,不要比對它。include / exclude、軸不是純量陣列、名字裡有 matrix 以外的運算式、
 * job 的 if 不是「一定跑」或「依改動選」那兩種)—— 讀不懂 ≠ 沒有要求,呼叫端當 unreadable。
 */
export function expectedCiJobNames(doc, { scopeCondition = ciScopeCondition } = {}) {
  const names = []
  const namesOf = {}
  const unreadable = (why, reason = null) => ({ names: null, gating: null, why, reason })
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
  if (tooLong) return unreadable(`job 名「${tooLong}」${Buffer.byteLength(tooLong, 'utf8')} bytes,超過 GitHub 能完整保留的 ${GITHUB_JOB_NAME_MAX_BYTES} bytes(GitHub 會截短成尾巴「...」,跟這裡展開的對不上):把 job 名縮短`, 'job-name-too-long')
  const roots = Object.keys(jobs).filter((key) => key === FAN_IN_JOB || key === FULL_SUITE_JOB || String(jobs[key]?.name ?? '') === fullSuiteNameExpression())
  // jobs:每個 job 鍵 → 展開後的名字、與 job 整個被 if 略過時 GitHub 給的那一個名字(skippedName = name 原字,沒有 matrix 後綴;
  // 0.1.0-beta.166 run 49488141664 讀回 27 個 skipped job 全是這個形狀)。名字裡有運算式的 job 被略過時叫什麼沒量過 → null(不准略過)
  const byJob = Object.fromEntries(Object.entries(namesOf).map(([key, list]) => {
    const raw = String(jobs[key]?.name ?? key)
    return [key, { names: list, skippedName: raw.includes('${{') ? null : raw }]
  }))
  if (!roots.length) return { names, gating: [...names], jobs: byJob, why: null }
  const closure = new Set()
  const visit = (key) => {
    if (closure.has(key) || !Object.hasOwn(jobs, key)) return
    closure.add(key)
    for (const up of [jobs[key]?.needs ?? []].flat()) visit(up)
  }
  roots.forEach(visit)
  return { names, gating: [...closure].flatMap((key) => namesOf[key] ?? []), jobs: byJob, why: null }
}

const isCiRun = (run, ciWorkflowFile) => {
  const path = `${run?.path || ''}`
  return path === ciWorkflowFile || path.endsWith(`/${ciWorkflowFile}`)
}

/**
 * BL-578 附加(0.1.0-beta.167,user 2026-12-15「然後167沒有要改任何畫面，除非bug，所以應該檢查非常快」):合併前 exact head 那一輪
 * 不再無條件要全套,改成照「這一版相對 main 改了什麼」選 job(ci-steps-for-changes.mjs --scope --pre-merge;選法只有那一份)。
 * 這裡把「可以不跑的 job 鍵」換成 GitHub 上的名字:skipKeys = 選法回的 skip 的鍵;expected = expectedCiJobNames 的回傳。
 * 回 { byKey: { 鍵: { names, skippedName } } };有一個鍵不在這個 head 的 ci.yml、或被略過時叫什麼量不到(skippedName = null)→ null(呼叫端當讀不到)。
 */
export function skippableJobs(expected, skipKeys) {
  if (!expected?.jobs || !Array.isArray(skipKeys)) return null
  const byKey = {}
  for (const key of skipKeys) {
    const entry = expected.jobs[key]
    if (!entry || !entry.skippedName || !entry.names?.length) return null
    byKey[key] = entry
  }
  return { byKey }
}

/** 略過的 job 名 → 它的鍵(只認 skippable 點名的;不認得 = null) */
function skippedKeyOf(skippable, name) {
  for (const [key, entry] of Object.entries(skippable?.byKey ?? {})) if (entry.skippedName === name || entry.names.includes(name)) return key
  return null
}

/**
 * 一個 run 是不是這個 head 的全套綠:回 { full: bool, why, advisoryRed }(why = 不是全套的第一個理由;advisoryRed = 必過那一組以外、跑了但沒綠的 job 名)。
 * jobs = 這個 run 最新一次嘗試的 jobs(GET …/runs/{id}/jobs?filter=latest,翻完頁)。gatingNames 沒給 = 每個 job 都算必過那一組(最嚴)。
 * 不認得的 job 名(這個 head 的 ci.yml 展不出來的)一律當必過那一組(必須 success)。
 */
export function runIsFullSuiteGreen({ run, jobs, headSha, expectedNames, gatingNames = null, skippable = null }) {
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
  // 合併前依改動那一輪(skippable):略過的只准是選法點名可以不跑的 job(名字對得上它被略過時的名字);其餘 skipped = 不是這一輪要的
  const skipped = jobs.find((j) => j?.conclusion === 'skipped' && !skippedKeyOf(skippable, j?.name))
  if (skipped) return { full: false, why: `job「${skipped.name}」是 completed/skipped(${skippable ? '不在相對 main 的改動可以不跑的那一組' : '依改動略過 = 不是全套'})` }
  const skippedKeys = [...new Set(jobs.filter((j) => j?.conclusion === 'skipped').map((j) => skippedKeyOf(skippable, j.name)))]
  const notGreen = jobs.find((j) => j?.conclusion !== 'skipped' && mustSucceed(j?.name) && j?.conclusion !== 'success')
  if (notGreen) return { full: false, why: `job「${notGreen.name}」是 ${notGreen.status}/${notGreen.conclusion}(必過那一組)` }
  const notRun = jobs.find((j) => !mustSucceed(j?.name) && (j?.conclusion === 'cancelled' || !j?.conclusion))
  if (notRun) return { full: false, why: `job「${notRun.name}」是 ${notRun.status}/${notRun.conclusion}(沒跑完 = 不是全套)` }
  const seen = new Set(jobs.map((j) => j.name))
  const covered = new Set(skippedKeys.flatMap((key) => skippable.byKey[key].names))
  const missing = expectedNames.filter((n) => !seen.has(n) && !covered.has(n))
  if (missing.length) return { full: false, why: `少了 ${missing.length} 個 job(例「${missing[0]}」)` }
  const advisoryRed = jobs.filter((j) => !mustSucceed(j.name) && j.conclusion !== 'success').map((j) => `${j.name}=${j.conclusion}`)
  return { full: true, why: null, advisoryRed, skippedKeys }
}

/**
 * 依改動略過的 job 有沒有等價證據(BL-578 附加;純函式):那幾個 job 在**比較基準那個 main commit**(baseSha)上那一輪 CI 都 success。
 * 「main 已在同一份產品與閘上綠」不准用假設的,要量(M37):選法說它們讀的檔在這一版沒改,所以它們在 base 上的結果就是在這個 head 上的結果 ——
 * 前提是 base 上那一輪真的跑了、而且綠。base = { status: 'read' | 'running' | 'unreadable', sha, runId, jobs, detail }(readBaseCiEvidence 讀)。
 * 回 null(都有證據)或 { status: 'running' | 'unreadable' | 'red', detail }。
 */
export function baseEvidenceVerdict({ skippable, skippedKeys = [], base }) {
  if (!skippedKeys.length) return null
  if (!base || base.status === 'unreadable') return { status: 'unreadable', detail: `讀不到比較基準 main ${String(base?.sha ?? '').slice(0, 12)} 那一輪 CI(${base?.detail ?? '沒讀'})—— 依改動略過的 ${skippedKeys.length} 個 job 沒有等價證據` }
  if (base.status === 'running') return { status: 'running', detail: `比較基準 main ${String(base.sha).slice(0, 12)} 那一輪 CI(run ${base.runId})還在跑 —— 依改動略過的 job 等它的結果當證據` }
  const byName = new Map((base.jobs ?? []).map((j) => [j?.name, j]))
  for (const key of skippedKeys) {
    for (const name of skippable.byKey[key].names) {
      const job = byName.get(name)
      if (job?.status !== 'completed' || job?.conclusion !== 'success') {
        return { status: 'red', detail: `依改動略過的「${name}」在比較基準 main ${String(base.sha).slice(0, 12)} 那一輪(run ${base.runId})是 ${job ? `${job.status}/${job.conclusion}` : '缺席'} —— 沒有等價證據,不放行:讓 main 那一輪重新取得裁決(或修好 main)後再判(release:auto 重跑;CI 的 full-suite job 重跑那一個 job)` }
      }
    }
  }
  return null
}

/**
 * 讀 `…/jobs` 一頁幾筆:release:auto 與 CI 只用這一個數(ci-instrument-rerun.yml 那一行由 ci-workflow-scope.test.mjs 對它)。
 * GitHub 組一頁 job(帶 steps)超過 10 秒就回 HTTP 502,同一個網址再讀也一樣。實測 2026-12-24 run 51165835121(111 個 job),每頁
 * 100 筆:5 次都 502;50 筆:6.6–7.5 秒;30 筆:7 次 2.9–4.7 秒、1 次 502;20 筆:5 次都讀到,2.7–3.7 秒。
 */
export const JOBS_PER_PAGE = 20

/**
 * 一輪 workflow run 的 job 清單讀全(BL-499 之後 CI 一輪一百多個 job,只讀第一頁會漏掉後面的)。
 * request(path) → { ok, text };jobsPath = …/jobs 或 …/jobs?filter=latest(不帶 per_page / page,由這裡接)。逐頁讀到 total_count
 *(沒有 total_count 就讀到不滿一頁的那一頁);任一頁讀不到 / 不是 JSON / 讀完仍少於 total_count / 超過 maxPages(30 頁 = 600 個 job)→
 * null(讀不到 ≠ 沒有,交給呼叫端 fail closed)。一次並行補讀一批的版本在 lib/defense-health.mjs 的 readJobPages(趨勢那幾輪用它)。
 */
export function readRunJobs(request, jobsPath, { maxPages = 30 } = {}) {
  if (/[?&](?:per_)?page=/.test(jobsPath)) throw new Error(`readRunJobs 自己決定一頁幾筆,網址不要帶 per_page / page:${jobsPath}`)
  const jobs = []
  for (let page = 1; page <= maxPages; page += 1) {
    const response = request(`${jobsPath}${jobsPath.includes('?') ? '&' : '?'}per_page=${JOBS_PER_PAGE}&page=${page}`)
    let body = null
    try { body = response?.ok ? JSON.parse(response.text) : null } catch { body = null }
    if (!body || !Array.isArray(body.jobs)) return null
    jobs.push(...body.jobs)
    const total = Number.isInteger(body.total_count) ? body.total_count : null
    if (total !== null ? jobs.length >= total : body.jobs.length < JOBS_PER_PAGE) return jobs
    if (!body.jobs.length) return null
  }
  return null
}

/**
 * 比較基準那個 main commit 上守護 main 的那一輪 CI(event = push、ci.yml;最新那一筆、最新一次嘗試的 jobs,翻完頁)—— baseEvidenceVerdict 的 base。
 * 回 { status: 'read' | 'running' | 'unreadable', sha, runId, jobs, detail };沒有 push 那一輪 = unreadable(沒有證據 ≠ 綠)。
 * 讀法只有這一份,兩個呼叫端注入各自的傳輸(transport(method, path) → { ok, code, text },同步):release:auto 用 curlGitHub
 *(release-orchestrator.mjs readBaseCiEvidence);CI 的 full-suite job 用 workflow 的 GITHUB_TOKEN(ci-steps-for-changes.mjs --full-suite;規格核對必修 1)。
 */
export function readBaseCiEvidence(repository, sha, ciWorkflowFile, { transport } = {}) {
  if (typeof transport !== 'function') return { status: 'unreadable', sha, runId: null, jobs: null, detail: '沒有讀 GitHub API 的傳輸' }
  const none = (detail) => ({ status: 'unreadable', sha, runId: null, jobs: null, detail })
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) return none('比較基準不是 40 碼 sha')
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? '')) return none(`repository「${repository}」不是 owner/name`)
  const response = transport('GET', `repos/${repository}/actions/runs?head_sha=${sha}&event=push&per_page=50`)
  if (!response.ok) return none(`讀不到 run 清單(HTTP ${response.code})`)
  let runs = null
  try { runs = JSON.parse(response.text).workflow_runs } catch { runs = null }
  if (!Array.isArray(runs)) return none('run 清單不是 JSON')
  const latest = runs
    .filter((r) => isCiRun(r, ciWorkflowFile))
    .filter((r) => r.head_sha === sha && r.event === 'push')
    .sort((a, b) => `${b.created_at}`.localeCompare(`${a.created_at}`) || (b.id ?? 0) - (a.id ?? 0))[0]
  if (!latest) return none(`main ${sha.slice(0, 12)} 沒有 push 的 ${ciWorkflowFile} run`)
  if (latest.status !== 'completed') return { status: 'running', sha, runId: latest.id, jobs: null, detail: null }
  const jobs = readRunJobs((path) => transport('GET', path), `repos/${repository}/actions/runs/${latest.id}/jobs?filter=latest`)
  if (!jobs) return none(`讀不到 run ${latest.id} 的 jobs`)
  return { status: 'read', sha, runId: latest.id, jobs, detail: null }
}

/**
 * 這個 head 的全套 CI 狀態(純函式;判定表在 infra/governance/test/release-workflow.test.mjs「BL-340」)。
 * runs = GET actions/runs?head_sha=<head>&event=pull_request 的 workflow_runs;jobsByRun = { [runId]: jobs | null(讀不到) },
 * 沒讀的 run 不放(undefined)。gatingNames = expectedCiJobNames 的 gating(沒給 = 全部都是必過那一組)。
 * reuseByRun = { [runId]: { byKey, status, detail } }(BL-1506,user 2026-12-30 同意):那一輪略過、又不是「相對 main 可以不跑」的 job,沿用的是同一個 PR
 *   更早一輪;呼叫端自己從 GitHub 重算、讀回(不信那一輪報的)。status 不是 green → 那一輪不算綠;沒給 = 一個都不准沿用。
 * 回 { status: 'green' | 'running' | 'red' | 'missing' | 'unreadable', runId, detail }。
 */
export function classifyFullSuite({ headSha, runs, jobsByRun = {}, expectedNames, gatingNames = null, ciWorkflowFile, skippable = null, base = null, reuseByRun = {} }) {
  const reuseOf = (run) => reuseByRun[run.id] ?? null
  const allowed = (run) => (reuseOf(run) ? { byKey: { ...reuseOf(run).byKey, ...skippable?.byKey } } : skippable)
  if (!/^[0-9a-f]{40}$/.test(headSha ?? '')) return { status: 'unreadable', runId: null, detail: 'head 不是 40 碼 sha' }
  if (!Array.isArray(runs)) return { status: 'unreadable', runId: null, detail: '讀不到這個 head 的 run 清單' }
  if (!Array.isArray(expectedNames) || !expectedNames.length) return { status: 'unreadable', runId: null, detail: '展不開 ci.yml 的 job 清單' }
  const gating = new Set(gatingNames ?? expectedNames)
  const expectedSet = new Set(expectedNames)
  const candidates = runs
    .filter((r) => isCiRun(r, ciWorkflowFile) && r?.event === 'pull_request' && r?.head_sha === headSha)
    .sort((a, b) => `${b.created_at}`.localeCompare(`${a.created_at}`) || (b.id ?? 0) - (a.id ?? 0))
  // 被取消的 run 沒有裁決(concurrency 取消、手動取消):不當全套、也不當紅
  const finished = candidates.filter((r) => r.status === 'completed' && r.conclusion !== 'cancelled')
  // 選項 B 的讀回核對:必過名字的 job 綠了,那一輪必過那一組略過的只准是「相對 main 的改動可以不跑」的那幾個(skippable;沒給 = 一個都不准)——
  // 草稿依改動那一輪(跟上次驗過的狀態比,可能略過更多)出現必過名字的綠、或合併前那一輪略過了選法說要跑的 job
  // = 名字分流或 --full-suite / --scope 判定壞了。只看必過那一組:提示性 job 被略過只是「不是這一輪要的」(missing),不是分流壞了
  for (const run of finished) {
    const jobs = jobsByRun[run.id]
    if (!Array.isArray(jobs)) continue
    // 整個被略過的 matrix job 在 GitHub 上叫原名(沒有後綴),不在展開的名字裡 —— 同 runIsFullSuiteGreen:認不得的名字當必過那一組(原本這裡漏看它)
    const skipped = jobs.find((j) => (gating.has(j?.name) || !expectedSet.has(j?.name)) && j?.conclusion === 'skipped' && !skippedKeyOf(allowed(run), j?.name))
    if (skipped && jobs.some((j) => j?.name === FULL_SUITE_CHECK_NAME && j?.conclusion === 'success')) {
      return { status: 'red', runId: run.id, detail: `run ${run.id} 必過那一組有 skipped 的 job(例「${skipped.name}」${skippable ? ',相對 main 的改動要它跑' : ''}),卻出現必過名字「${FULL_SUITE_CHECK_NAME}」的綠 —— 名字分流壞了(或選法壞了),GitHub 必過檢查那一層的機器擋失效(修 ci.yml 的 full-suite name 運算式、--full-suite 或 --scope 判定)` }
    }
  }
  let baseBlock = null
  const notes = []
  for (const [index, run] of finished.entries()) {
    const jobs = jobsByRun[run.id]
    if (jobs === null) return { status: 'unreadable', runId: run.id, detail: `讀不到 run ${run.id} 的 jobs` }
    if (jobs === undefined) {
      if (index === 0) return { status: 'unreadable', runId: run.id, detail: `最新完成的 run ${run.id} 沒有讀 jobs` }
      break
    }
    const reuse = reuseOf(run)
    // 放行那一格等沿用的舊輪等到時限而紅、其餘都綠:還沒有裁決,ci-round-companion.yml 會在舊輪跑完後補按一次。第 2 次還紅就照紅的判
    const onlySuiteRed = reuse && Number(run.run_attempt) === 1 && jobs.some((j) => j?.name === FULL_SUITE_CHECK_NAME && j?.conclusion === 'failure')
      && runIsFullSuiteGreen({ run, jobs: jobs.map((j) => (j?.name === FULL_SUITE_CHECK_NAME ? { ...j, conclusion: 'success' } : j)), headSha, expectedNames, gatingNames: [...gating], skippable: allowed(run) }).full
    if (onlySuiteRed) return { status: 'running', runId: run.id, detail: `run ${run.id} 只有放行那一格紅,它沿用的更早一輪 ${reuse.status === 'green' ? '已經綠,等雲端補按' : `還沒綠(${reuse.detail})`}` }
    const verdict = runIsFullSuiteGreen({ run, jobs, headSha, expectedNames, gatingNames: [...gating], skippable: allowed(run) })
    if (verdict.full && reuse && reuse.status !== 'green') { baseBlock ??= { status: reuse.status, detail: reuse.detail, runId: run.id }; notes.push(reuse.detail); continue }
    // 有依改動略過的 job:那幾個在比較基準 main 上那一輪要真的 success(等價證據要量,不是假設);沒有 → 這一輪不算,看更舊的(可能有真的全套)
    const blocked = verdict.full ? baseEvidenceVerdict({ skippable, skippedKeys: verdict.skippedKeys.filter((k) => !reuse || Object.hasOwn(skippable?.byKey ?? {}, k)), base }) : null
    if (blocked) { baseBlock ??= { ...blocked, runId: run.id }; notes.push(blocked.detail); continue }
    if (verdict.full) {
      const advisory = verdict.advisoryRed.length ? `;必過那一組以外的 ${verdict.advisoryRed.length} 個 job 跑了沒綠(${verdict.advisoryRed.slice(0, 2).join('、')}),不擋` : ''
      if (verdict.skippedKeys.length) {
        return { status: 'green', runId: run.id, skippedKeys: verdict.skippedKeys, detail: `run ${run.id}:相對 main 的改動要跑的 job 都跑了、必過那一組跑的全 success;依改動略過 ${verdict.skippedKeys.length} 個 job(例 ${verdict.skippedKeys[0]}),${reuse ? `${reuse.detail}(逐格 success)${verdict.skippedKeys.some((k) => Object.hasOwn(skippable?.byKey ?? {}, k)) ? `,其餘在比較基準 main ${String(base?.sha).slice(0, 12)} 那一輪都 success` : ''}` : `它們在比較基準 main ${String(base?.sha).slice(0, 12)} 那一輪(run ${base?.runId})都 success`}${advisory}` }
      }
      return { status: 'green', runId: run.id, skippedKeys: [], detail: `run ${run.id}:${jobs.length} 個 job 都跑了,必過那一組 ${[...gating].length} 個全 success,含 ci.yml 展開的 ${expectedNames.length} 個${advisory}` }
    }
    notes.push(verdict.why)
  }
  if (baseBlock) return baseBlock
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
    detail: candidates.length ? `這個 head 沒有全套綠(或略過的有等價證據)的 run(${notes[0] ?? `最新的 run ${last.id} 是 ${last.conclusion}`})` : '這個 head 沒有任何 pull_request 的 CI run',
  }
}
