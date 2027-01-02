// @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#D1 — Duplicate across homes(Rule-of-3) 「**一起新紅至少 2 次、A 從沒單獨紅過**(B 有跑完而且綠的那幾次 = A 單獨紅)→ A 是被 B 涵蓋的候選」
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#D1 — Duplicate across homes(Rule-of-3) 「沒有突變組 = 量不到,不判重疊」
// scripts/lib/defense-overlap.mjs 的判定表(BL-420 檢查重疊,0.1.0-beta.162 規格 (5)):每一格都是兩面 ——
// 「兩步總是一起紅」→ 候選;「各自單獨紅過」→ 不是候選;「資料空 / 全是環境紅」→ 量不到(不讀成沒重疊,M37 第八個形狀)。
// 歷史一律經 defense-health.mjs 的 readDefenseHealth(零捕獲那一份讀法,release:status 防線健康同一支)讀假的 GitHub 回應、
// 結果取 health.overlap(判定式注入成受測的那一份,突變版才量得到)—— 那個值是誰算的也一起測(M37 驗法),
// 而且測序列:同一份歷史一次多一筆,候選何時出現、何時消失。最後一段把判定式逐個改壞(拿掉 b = 0 等),每一個都必須讓這張表紅。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import * as real from '../../lib/defense-overlap.mjs'
import { defenseFindings, readDefenseHealth } from '../../lib/defense-health.mjs'

const LIB = new URL('../../lib/defense-overlap.mjs', import.meta.url)
const REPO = 'acme/widgets'
const realDoc = await real.readCiDoc()
const FAN_IN_NAME = realDoc?.jobs?.verify?.name
const SCOPE_NAME = realDoc?.jobs?.['ci-scope']?.name

// ── 假的 GitHub:只認零捕獲那一份讀法會送的兩種路徑,其餘 404 ──
const run = (id, conclusion, { branch = 'feature/a', at, attempt = 1 } = {}) => ({
  id, conclusion, run_attempt: attempt, head_branch: branch, event: 'pull_request', status: 'completed',
  created_at: at ?? `2026-12-01T00:${String(id % 60).padStart(2, '0')}:00Z`, html_url: `https://example.test/runs/${id}`,
})
const step = (name, conclusion) => ({ name, conclusion })
const job = (name, conclusion, steps) => ({ name, conclusion, steps: [step('Set up job', 'success'), step('Checkout reviewed source', 'success'), ...steps, step('Complete job', 'success')] })
/**
 * history = [{ run, jobs }];綠的 run 不給 jobs 時自動給一份全綠的(零捕獲那一份讀法要讀最近一次綠的 job 清單)。
 * schedules = { 檔名: [{ run, jobs }] }(排程;run 的 event 是 schedule),unreadable = 清單回 502 的排程檔名;requested 記下每個請求路徑。
 */
function fakeGitHub(history, { brokenRunId = null, schedules = {}, unreadable = [], requested = [], standIns = [] } = {}) {
  const all = [...history, ...Object.values(schedules).flat(), ...standIns]
  const byId = new Map(all.map(({ run: r, jobs }) => [String(r.id), jobs ?? [job('Lint', 'success', [step('ESLint', 'success')])]]))
  return (paths) => paths.map((path) => {
    requested.push(path)
    if (path === `repos/${REPO}/actions/workflows/ci.yml/runs?event=pull_request&status=completed&per_page=100&page=1`) {
      const runs = [...history].reverse().map(({ run: r }) => r)
      return { ok: true, code: 200, text: JSON.stringify({ total_count: runs.length, workflow_runs: runs }) }
    }
    const scheduleList = /^repos\/acme\/widgets\/actions\/workflows\/([\w.-]+)\/runs\?event=schedule&status=completed&per_page=50$/.exec(path)
    if (scheduleList) {
      if (unreadable.includes(scheduleList[1]) || !schedules[scheduleList[1]]) return { ok: false, code: 502, text: '{}' }
      const runs = [...schedules[scheduleList[1]]].reverse().map(({ run: r }) => r)
      return { ok: true, code: 200, text: JSON.stringify({ total_count: runs.length, workflow_runs: runs }) }
    }
    if (/^repos\/acme\/widgets\/actions\/workflows\/nightly\.yml\/runs\?event=repository_dispatch&branch=main&status=completed&per_page=50$/.test(path)) {
      return { ok: true, code: 200, text: JSON.stringify({ total_count: standIns.length, workflow_runs: standIns.map(({ run: r }) => r) }) }
    }
    const match = /^repos\/acme\/widgets\/actions\/runs\/(\d+)\/(?:attempts\/\d+\/)?jobs\?/.exec(path)
    if (match && byId.has(match[1])) {
      const jobs = byId.get(match[1]).map((item) => ({ ...item, run_id: Number(match[1] === brokenRunId ? 1 : match[1]) }))
      return { ok: true, code: 200, text: JSON.stringify({ total_count: jobs.length, jobs }) }
    }
    return { ok: false, code: 404, text: '{}' }
  })
}
/** 排程那一支的 workflow(假的;角色照真的 ciStepRoles 算) */
const NIGHTLY_DOC = { jobs: { harness: { name: 'Nightly harness', steps: [{ name: 'Checkout reviewed source', uses: 'actions/checkout@v4' }, { name: 'Gate X', run: 'node scripts/x.mjs' }, { name: 'Gate Y', run: 'node scripts/y.mjs' }] } } }
/** 夾具用的步驟名都要在 workflow 裡:真的 ci.yml 沒有的補進一個假 job(步驟改名不該弄壞這張表) */
const FIXTURE_STEPS = ['Focus and drag invariants (static)', 'Overlay invariants (browser)']
const CI_DOC = realDoc?.jobs && { ...realDoc, jobs: { ...realDoc.jobs, fixture: { name: 'Fixture gates', steps: FIXTURE_STEPS.filter((name) => !real.ciStepRoles(realDoc).runsByStep.has(name)).map((name) => ({ name, run: 'node scripts/fixture.mjs' })) } } }
/** 跑一次真的 readDefenseHealth(只餵 CI 歷史需要的;其餘給不讀檔、不跑 git 的版本),判定式用受測的 m.measureOverlap */
function readHealth(m, history, options = {}) {
  const schedules = options.schedules || {}
  const files = [...Object.keys(schedules), ...(options.unreadable || [])]
  return readDefenseHealth({
    repository: REPO, ciWorkflowFile: 'ci.yml', workflowRunFiles: [], githubBatch: fakeGitHub(history, options),
    monitors: files.length ? Object.fromEntries(files.map((file) => [file, { file, verdict: 'green', kind: 'ok', nonGreenStreak: 0, ...(options.standIns ? { standIn: true } : {}) }])) : null,
    git: () => ({ ok: false, stdout: '' }), readBacklog: () => null, deepAuditLastAt: () => null,
    readVerdicts: () => ({ schemaVersion: 1, verdicts: [] }), // 不讀真的判定紀錄:夾具用真的步驟名,判過「留」的會被拿掉
    readMergeLedger: () => null, readFrozenList: () => null, readFailureRegistry: () => null, readImplementsDebt: () => null,
    readRepoText: () => null, readFailureClasses: () => ({ error: '這裡不讀' }), readRepositoryIa: () => ({ error: '這裡不讀' }),
    readWorkflowDoc: (file) => (file === 'ci.yml' ? CI_DOC : NIGHTLY_DOC), measureStepOverlap: (args) => m.measureOverlap({ ...args, ...options.measure }),
  })
}
const measure = (m, history, options = {}) => readHealth(m, history, options).overlap

const A = (conclusion) => job('Verify static(tsc + tests + build)', conclusion === 'success' ? 'success' : 'failure', [step('Focus and drag invariants (static)', conclusion)])
const B = (conclusion) => job('Verify browser(overlay gates) (a)', conclusion === 'success' ? 'success' : 'failure', [step('Overlay invariants (browser)', conclusion)])
const KEY_A = 'Verify static(tsc + tests + build) › Focus and drag invariants (static)'
// B 的 job 顯示名帶 matrix 格名後綴 (a);鍵是同一個 job 各格合一的身分(BL-482 (3):jobFamily 去格名後綴)
const KEY_B = 'Verify browser(overlay gates) › Overlay invariants (browser)'
const fanIn = (conclusion) => job(FAN_IN_NAME, conclusion, [step('Every verify job must have succeeded', conclusion)])
const green = (id, options) => ({ run: run(id, 'success', options) })
const red = (id, jobs, options) => ({ run: run(id, 'failure', options), jobs })
const pairOf = (result, a, b) => (result.candidates || []).find((pair) => pair.a === a && pair.b === b)

// ── 零捕獲的夾具:兩版 ci.yml(舊 = 拆格前 / 步驟搬家前;新 = 現行)。顯示名照 GitHub 的規則:name 沒用 matrix 值 → 另加「 (值)」 ──
const OLD_CI = { jobs: {
  'ci-scope': { name: 'CI scope(依改動選 job)', steps: [{ name: 'Pick jobs by change', run: 'node scope.mjs' }] },
  'verify-static': { name: 'Verify static(tsc + tests + build)', steps: [{ name: 'Checkout', uses: 'actions/checkout@v4' }, { name: 'Lint', run: 'npm run lint' }, { name: 'Typecheck', run: 'npm run tsc' }] },
  legacy: { name: 'Legacy gates', steps: [{ name: 'Gate X', run: 'node gate-x.mjs' }] },
} }
const NEW_CI = { jobs: {
  'ci-scope': { name: 'CI scope(依改動選 job)', steps: [{ name: 'Pick jobs by change', run: 'node scope.mjs' }] },
  'verify-static': { name: 'Verify static(tsc + tests + build)', strategy: { matrix: { part: ['a', 'b'] } }, steps: [{ name: 'Checkout', uses: 'actions/checkout@v4' }, { name: 'Install', run: 'npm run --silent setup:dependencies' }, { name: 'Lint', if: "matrix.part == 'a'", run: 'npm run lint' }, { name: 'Typecheck', if: "always() && matrix.part == 'b'", run: 'npm run tsc' }] },
  hooks: { name: 'Hook CI replay(${{ matrix.shard }})', strategy: { matrix: { shard: ['0/6', '1/6'] } }, steps: [{ name: 'Replay', run: 'node replay.mjs' }] },
  sweeps: { name: 'Verify browser(sweeps)', strategy: { matrix: { part: ['a', 'c'] } }, steps: [{ name: 'Sweep A', if: "matrix.part == 'a'", run: 'node sweep-a.mjs' }, { name: 'Sweep C', if: "matrix.part == 'c'", run: 'node sweep-c.mjs' }, { name: 'Gate X (moved)', run: 'node gate-x.mjs' }] },
  verify: { name: 'Verify(tsc + tests + compile + build)', steps: [{ name: 'Every verify job must have succeeded', run: 'node fan-in.mjs' }] },
} }
// 舊版三個 job 各自跑同一條指令(BL-499 之前每個瀏覽器 job 各建一次 Storybook 的形狀)→ 都對回現行唯一那一步 sweeps › Gate X (moved)
const OLD3_CI = { jobs: Object.fromEntries([1, 2, 3].map((n) => [`legacy${n}`, { name: `Legacy gates ${n}`, steps: [{ name: 'Gate X', run: 'node gate-x.mjs' }] }])) }
const ZDOCS = new Map([['old', OLD_CI], ['new', NEW_CI], ['old3', OLD3_CI]])
const zjob = (name, conclusion, steps) => ({ name, conclusion, steps: [{ name: 'Set up job', conclusion: 'success' }, ...steps.map(([stepName, stepConclusion]) => ({ name: stepName, conclusion: stepConclusion }))] })
const zrun = (id, sha, jobs, conclusion = 'failure') => ({ run: { id, head_sha: sha, conclusion }, jobs })
/** n 次失敗的 run(紅的只有 Replay 以外不相干的東西):每一步都跑完綠 —— 給每一步 n 次機會 */
const passes = (sha, n) => Array.from({ length: n }, (_, i) => zrun(100 + i, sha, [
  zjob('Verify static(tsc + tests + build) (a)', 'success', [['Install', 'success'], ['Lint', 'success'], ['Typecheck', 'skipped']]),
  zjob('Verify static(tsc + tests + build) (b)', 'success', [['Install', 'success'], ['Lint', 'skipped'], ['Typecheck', 'success']]),
  zjob('Hook CI replay(0/6)', 'success', [['Replay', 'success']]),
  zjob('Verify browser(sweeps) (a)', 'success', [['Sweep A', 'success'], ['Sweep C', 'skipped'], ['Gate X (moved)', 'success']]),
  zjob('Verify browser(sweeps) (c)', 'success', [['Sweep A', 'skipped'], ['Sweep C', 'success'], ['Gate X (moved)', 'success']]),
  zjob('CI scope(依改動選 job)', 'success', [['Pick jobs by change', 'success']]),
]))
const zc = (m, entries, min = 3) => m.zeroCatchSteps({ runs: entries.map((entry) => entry.run), jobsByRun: new Map(entries.map((entry) => [String(entry.run.id), entry.jobs])), docsBySha: ZDOCS, currentDoc: NEW_CI, minOpportunities: min })

// ── 判定表:每一列 = [名稱, (m) => 這一列對不對(true / 說明字串)] ──
const ROWS = [
  ['兩步總是一起紅(中間有綠)→ 候選,兩個方向都列、a=2 b=0', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4)])
    const pair = pairOf(r, KEY_A, KEY_B)
    return (r.state === 'measured' && pair?.together === 2 && pair.onlyA === 0 && pair.mutual === true && !!pairOf(r, KEY_B, KEY_A)) || JSON.stringify(r)
  }],
  ['步驟改過名(現在的 workflow 沒有那個名字)→ 不列候選、列在 gone 也印出來;還在的那一步照列', (m) => {
    const old = (conclusion) => job('Verify static(tsc + tests + build)', 'failure', [step('Renamed away (static)', conclusion)])
    const r = measure(m, [red(1, [old('failure'), B('failure')]), green(2), red(3, [old('failure'), B('failure')]), green(4)])
    const KEY_OLD = 'Verify static(tsc + tests + build) › Renamed away (static)'
    return (r.state === 'measured' && !pairOf(r, KEY_OLD, KEY_B) && !!pairOf(r, KEY_B, KEY_OLD) && r.gone?.join() === KEY_OLD && m.formatOverlapLines(r).some((line) => line.includes('已經沒有') && line.includes(KEY_OLD))) || JSON.stringify(r)
  }],
  ['步驟搬到別的 job(名字還在)→ 舊 job 那一份不列候選、列在 gone;認不出是哪個 job 的照列', (m) => {
    const doc = { jobs: { old: { name: 'Old home', steps: [{ name: 'Other', run: 'node o.mjs' }] }, next: { name: 'New home', steps: [{ name: 'Moved check', run: 'node m.mjs' }] }, b: { name: 'Bee', steps: [{ name: 'Check b', run: 'node b.mjs' }] } } }
    const at = (home) => {
      const runs = [1, 2, 3, 4].map((id) => ({ id, head_branch: 'x', conclusion: id % 2 ? 'failure' : 'success', created_at: `2026-12-0${id}T00:00:00Z` }))
      const jobsByRun = new Map(runs.map((run) => [String(run.id), [job(home, run.conclusion, [step('Moved check', run.conclusion)]), job('Bee', run.conclusion, [step('Check b', run.conclusion)])]]))
      return m.measureOverlap({ history: { ok: true, window: 4, runs, jobsByRun }, doc })
    }
    const moved = at('Old home')
    const unknown = at('Nobody knows')
    return (!pairOf(moved, 'Old home › Moved check', 'Bee › Check b') && moved.gone?.join() === 'Old home › Moved check' && !!pairOf(at('New home'), 'New home › Moved check', 'Bee › Check b') && !!pairOf(unknown, 'Nobody knows › Moved check', 'Bee › Check b')) || JSON.stringify([moved, unknown])
  }],
  ['各自單獨紅過 → 量得到、不是候選、兩個方向都證明不涵蓋', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('success')]), green(2), red(3, [A('success'), B('failure')]), green(4), red(5, [A('failure'), B('failure')]), green(6)])
    return (r.state === 'measured' && r.candidates.length === 0 && r.distinctPairs === 2) || JSON.stringify(r)
  }],
  ['一起新紅兩次、之後 B 修好了 A 還紅著 → A 單獨紅過,不是候選(反方向照列);樣本數不因連紅變大', (m) => {
    const history = [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), red(4, [A('failure'), B('success')]), red(5, [A('failure'), B('success')]), green(6)]
    const r = measure(m, history)
    const once = measure(m, [red(1, [A('failure'), B('failure')]), red(2, [A('failure'), B('success')]), red(3, [A('failure'), B('success')]), green(4)])
    return (r.state === 'measured' && !pairOf(r, KEY_A, KEY_B) && pairOf(r, KEY_B, KEY_A)?.together === 2 && once.state === 'unmeasured') || JSON.stringify({ r, once })
  }],
  ['連紅期間 B 也還紅著、或那次沒跑到 → 說明不了 A 單獨紅,照列候選', (m) => {
    const both = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), red(4, [A('failure'), B('failure')]), green(5)])
    const unseen = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), red(4, [A('failure'), B('cancelled')]), green(5)])
    return (!!pairOf(both, KEY_A, KEY_B) && !!pairOf(unseen, KEY_A, KEY_B)) || JSON.stringify({ both, unseen })
  }],
  ['一起紅兩次、但 A 單獨紅過一次 → b=1,不是候選', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4), red(5, [A('failure'), B('success')]), green(6)])
    return (r.state === 'measured' && !pairOf(r, KEY_A, KEY_B) && !!pairOf(r, KEY_B, KEY_A)) || JSON.stringify(r.candidates)
  }],
  ['資料空(PR CI 回 0 筆)→ 量不到,理由是讀法給的', (m) => {
    const r = measure(m, [])
    return (r.state === 'unmeasured' && /零捕獲那一份讀法量不到/.test(r.reason) && /0 筆/.test(r.reason)) || JSON.stringify(r)
  }],
  ['全是環境紅(裝依賴、uses 動作、彙整 job、逾時、取消)→ 量不到,不讀成沒重疊', (m) => {
    const env = job('Verify static(tsc + tests + build)', 'failure', [step('Install locked dependencies once', 'failure'), step('Focus and drag invariants (static)', 'skipped')])
    const timeout = job('Verify browser(overlay gates) (a)', 'timed_out', [step('Overlay invariants (browser)', 'failure')])
    const cancelled = job('Verify browser(overlay gates) (b)', 'cancelled', [step('Overlay invariants (browser, part b)', 'cancelled')])
    const action = job('Verify fresh consumer', 'failure', [{ name: 'Setup Node', conclusion: 'failure' }])
    const r = measure(m, [red(1, [env, timeout, cancelled, action, fanIn('failure')]), green(2), red(3, [env, fanIn('failure')]), green(4)])
    return (r.state === 'unmeasured' && r.excluded.length === 2 && /沒有一步算得上抓到/.test(r.reason)) || JSON.stringify(r)
  }],
  ['彙整 job(fan-in)每次都跟著紅 → 不算,也不會變成 A 的涵蓋者', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('success'), fanIn('failure')]), green(2), red(3, [A('failure'), B('success'), fanIn('failure')]), green(4)])
    return (r.state === 'measured' && r.candidates.length === 0 && !JSON.stringify(r.candidates).includes('Every verify job')) || JSON.stringify(r.candidates)
  }],
  ['A 紅時 B 都沒跑完(同 job 前一步紅,後面跳過)→ 看不到:量不到,不是候選也不是「沒重疊」', (m) => {
    const both = job('Verify static(tsc + tests + build)', 'failure', [step('Focus and drag invariants (static)', 'failure'), step('Overlay invariants (static)', 'skipped')])
    const r = measure(m, [red(1, [both]), green(2), red(3, [both]), green(4)])
    return (r.state === 'unmeasured' && /看不到/.test(r.reason)) || JSON.stringify(r)
  }],
  ['B 早就紅著(連紅好幾輪)、A 中途新紅兩次 → B 的紅說明不了它抓不抓得到 A 的事:不是候選', (m) => {
    const r = measure(m, [
      red(1, [A('success'), B('failure')]), red(2, [A('failure'), B('failure')]), red(3, [A('success'), B('failure')]),
      red(4, [A('failure'), B('failure')]), red(5, [A('success'), B('failure')]), green(6),
    ])
    return (!pairOf(r, KEY_A, KEY_B) && r.state === 'unmeasured') || JSON.stringify(r)
  }],
  ['同一件事連推兩輪沒修好(中間沒有綠)→ 只算一次:a=1,不是候選', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('failure')]), red(2, [A('failure'), B('failure')]), green(3)])
    return (r.state === 'unmeasured' && !pairOf(r, KEY_A, KEY_B)) || JSON.stringify(r)
  }],
  ['不同分支各自一起紅一次 → 各算一次:a=2,候選', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('failure')], { branch: 'feature/a' }), red(2, [A('failure'), B('failure')], { branch: 'feature/b' }), green(3)])
    return pairOf(r, KEY_A, KEY_B)?.together === 2 || JSON.stringify(r)
  }],
  ['分片 (0/2)(1/2) 合成一步,不會跟自己配成候選', (m) => {
    const shard = (n, conclusion) => job(`Verify browser(a11y axe baseline gate) (${n}/2)`, conclusion, [step('Axe gate (browser)', conclusion)])
    const r = measure(m, [red(1, [shard(0, 'failure'), shard(1, 'failure'), A('success')]), green(2), red(3, [shard(0, 'failure'), shard(1, 'failure'), A('success')]), green(4)])
    return (r.candidates?.length === 0 && r.distinctPairs === 1) || JSON.stringify(r)
  }],
  ['第 2 次嘗試仍紅 → 整次不算(分不出儀器失效與真紅)', (m) => {
    const r = measure(m, [{ run: run(1, 'failure', { attempt: 2 }), jobs: [A('failure'), B('failure')] }, green(2), { run: run(3, 'failure', { attempt: 2 }), jobs: [A('failure'), B('failure')] }, green(4)])
    return (r.state === 'unmeasured' && r.excluded.length === 2) || JSON.stringify(r)
  }],
  ['零捕獲那一份讀法判量不到(job 清單不是這次 run 的)→ 這裡也量不到,理由照抄', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4)], { brokenRunId: '3' })
    return (r.state === 'unmeasured' && /零捕獲那一份讀法量不到/.test(r.reason)) || JSON.stringify(r)
  }],
  ['序列:一次多一筆歷史 → 量不到 → 量不到 → 候選出現 → A 單獨紅一次後消失', (m) => {
    const history = [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4), red(5, [A('failure'), B('success')]), green(6)]
    const seen = []
    for (let length = 2; length <= history.length; length += 1) {
      const r = measure(m, [...history.slice(0, length - 1), green(100 + length)])
      seen.push(r.state === 'unmeasured' ? 'unmeasured' : pairOf(r, KEY_A, KEY_B) ? 'candidate' : 'measured')
    }
    const want = ['unmeasured', 'unmeasured', 'candidate', 'candidate', 'measured']
    return JSON.stringify(seen) === JSON.stringify(want) || `${JSON.stringify(seen)} ≠ ${JSON.stringify(want)}`
  }],
  ['k 是參數:同一份歷史 k=3 → 量不到(看不夠),k=2 → 候選', (m) => {
    const history = [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4)]
    const three = measure(m, history, { measure: { minTogether: 3 } })
    const two = measure(m, history, { measure: { minTogether: 2 } })
    return (three.state === 'unmeasured' && !!pairOf(two, KEY_A, KEY_B)) || JSON.stringify([three.state, two.candidates])
  }],
  ['排程(nightly)也在輸入裡:Gate X 與 Gate Y 每段連紅的第一次都一起紅 → 候選;PR CI 那一份另算', (m) => {
    const sched = (id, conclusion, x, y) => ({ run: { ...run(id, conclusion, { branch: 'main' }), event: 'schedule', workflow_id: 77 }, jobs: x ? [job('Nightly harness', 'failure', [step('Gate X', x), step('Gate Y', y)])] : undefined })
    const r = measure(m, [red(1, [A('failure'), B('success')]), green(2)], { schedules: { 'nightly.yml': [sched(10, 'failure', 'failure', 'failure'), sched(11, 'success'), sched(12, 'failure', 'failure', 'failure'), sched(13, 'success')] } })
    const pair = pairOf(r, 'Nightly harness › Gate X', 'Nightly harness › Gate Y')
    return (r.state === 'measured' && pair?.together === 2 && pair.onlyA === 0 && JSON.stringify(r.scheduled) === '["nightly.yml"]') || JSON.stringify(r)
  }],
  ['合併後在 main 上補跑的排程一起算(BL-746):補跑綠切開兩段連紅 → 第二段的第一次也讀;別條分支的 dispatch 混進來 → 那一支讀不到', (m) => {
    const sched = (id, conclusion, extra = {}) => ({ run: { ...run(id, conclusion, { branch: 'main' }), event: 'schedule', workflow_id: 77, ...extra }, jobs: conclusion === 'failure' ? [job('Nightly harness', 'failure', [step('Gate X', 'failure'), step('Gate Y', 'failure')])] : undefined })
    const history = [red(1, [A('failure'), B('success')]), green(2)]
    const schedules = { 'nightly.yml': [sched(10, 'failure'), sched(12, 'failure')] }
    const together = (standIns) => pairOf(measure(m, history, { schedules, ...(standIns ? { standIns } : {}) }), 'Nightly harness › Gate X', 'Nightly harness › Gate Y')?.together ?? 0
    const dispatch = (extra) => [sched(11, 'success', { event: 'repository_dispatch', ...extra })]
    const got = [together(null), together(dispatch({})), measure(m, history, { schedules, standIns: dispatch({ head_branch: 'pkg/x' }) }).scheduledUnread]
    return JSON.stringify(got) === '[0,2,["nightly.yml"]]' || JSON.stringify(got)
  }],
  ['排程連紅只讀第一次的 job 清單(請求數有上限):紅紅紅綠紅 → 只讀第 1 與第 5 次', (m) => {
    const sched = (id, conclusion) => ({ run: { ...run(id, conclusion, { branch: 'main' }), event: 'schedule', workflow_id: 77 }, jobs: conclusion === 'failure' ? [job('Nightly harness', 'failure', [step('Gate X', 'failure'), step('Gate Y', 'success')])] : undefined })
    const requested = []
    measure(m, [red(1, [A('failure'), B('success')]), green(2)], { requested, schedules: { 'nightly.yml': [sched(20, 'failure'), sched(21, 'failure'), sched(22, 'failure'), sched(23, 'success'), sched(24, 'failure')] } })
    const read = requested.map((path) => /runs\/(2\d)\/jobs/.exec(path)?.[1]).filter(Boolean).sort()
    const picked = m.scheduledRunsToRead([20, 21, 22, 23, 24].map((id) => sched(id, id === 23 ? 'success' : 'failure').run)).fetch.map((r) => String(r.id))
    return (JSON.stringify(read) === '["20","24"]' && JSON.stringify(picked) === '["20","24"]') || JSON.stringify({ read, picked })
  }],
  ['「只列、不停」的那個排程 job 不進重疊:它的兩步每次一起紅 → 沒有候選;別支 workflow 的同一組紅 → 照列', (m) => {
    const sched = (id, conclusion) => ({ run: { ...run(id, conclusion, { branch: 'main' }), event: 'schedule', workflow_id: 77 }, jobs: conclusion === 'failure' ? [job('Platform-dependent browser checks (iphone)', 'failure', [step('Gate X', 'failure'), step('Gate Y', 'failure')])] : undefined })
    const pair = (file) => pairOf(measure(m, [red(1, [A('failure'), B('success')]), green(2)], { schedules: { [file]: [sched(10, 'failure'), sched(11, 'success'), sched(12, 'failure'), sched(13, 'success')] } }), 'Platform-dependent browser checks › Gate X', 'Platform-dependent browser checks › Gate Y')?.together ?? 0
    const got = [pair('a11y-and-size.yml'), pair('nightly.yml')]
    return JSON.stringify(got) === '[0,2]' || JSON.stringify(got)
  }],
  ['排程清單讀不到 → 那一支記成讀不到、另出一項量不到的發現;PR CI 那一份照量', (m) => {
    const health = readHealth(m, [red(1, [A('failure'), B('success')]), green(2), red(3, [A('failure'), B('success')]), green(4)], { unreadable: ['broken.yml'] })
    const keys = defenseFindings(health, []).map((item) => item.key)
    return (health.overlap.state === 'measured' && JSON.stringify(health.overlap.scheduledUnread) === '["broken.yml"]' && keys.includes('defense-health/unmeasured/overlap/scheduled')) || JSON.stringify({ overlap: health.overlap, keys })
  }],
  ['發現鍵:候選一個 A 一項 defense-health/overlap/<A 的步驟鍵>,讀數放 detail;量不到 → defense-health/unmeasured/overlap', (m) => {
    const cand = readHealth(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4)])
    const none = readHealth(m, [])
    const keys = defenseFindings(cand, []).filter((item) => item.kind === 'overlap')
    const ok = keys.map((item) => item.key).sort().join('|') === [`defense-health/overlap/${KEY_A}`, `defense-health/overlap/${KEY_B}`].sort().join('|')
      && /a=2 b=0/.test(keys[0]?.detail ?? '') && defenseFindings(none, []).some((item) => item.key === 'defense-health/unmeasured/overlap')
    return ok || JSON.stringify(keys)
  }],
  ['ci.yml 角色由真的 ci.yml 算:fan-in 與全套是彙整、裝依賴與 uses 是準備、axe 閘是檢查', (m) => {
    const roles = m.ciStepRoles(realDoc)
    const ok = roles.skipJobs.has('Verify(tsc + tests + compile + build)') && roles.skipJobs.has('Full suite(合併前 exact head 全套)') && roles.skipJobs.has('Full suite(依改動那一輪,不是全套)')
      && roles.setupSteps.has('Install locked dependencies once') && roles.setupSteps.has('Checkout reviewed source') && roles.setupSteps.has('Setup Node')
      && !roles.setupSteps.has('Axe WCAG 2A + AA regression gate vs governed baseline (browser,全 story)') && roles.runsByStep.has('Axe WCAG 2A + AA regression gate vs governed baseline (browser,全 story)')
    return ok || JSON.stringify({ skip: [...roles.skipJobs], setupSample: [...roles.setupSteps].slice(0, 8) })
  }],
  ['突變確認判定:沒有突變組 / B 沒突變就紅 / 有一次沒量到 → 量不到;全紅 → covered;一個沒紅 → not-covered', (m) => {
    const mutants = [{ id: 'm1' }, { id: 'm2' }]
    const ok = { measured: true, red: false }
    const cases = [
      [m.judgeMutationCoverage({ mutants: [], baseline: ok, results: [] }).verdict, 'unmeasured'],
      [m.judgeMutationCoverage({ mutants, baseline: { measured: true, red: true }, results: [] }).verdict, 'unmeasured'],
      [m.judgeMutationCoverage({ mutants, baseline: ok, results: [{ measured: true, red: true }, { measured: false, red: false }] }).verdict, 'unmeasured'],
      [m.judgeMutationCoverage({ mutants, baseline: ok, results: [{ measured: true, red: true }, { measured: true, red: true }] }).verdict, 'covered'],
      [m.judgeMutationCoverage({ mutants, baseline: ok, results: [{ measured: true, red: true }, { measured: true, red: false }] }).verdict, 'not-covered'],
    ]
    return cases.every(([got, want]) => got === want) || JSON.stringify(cases)
  }],
  ['交叉跑:突變套上才跑 B、跑完寫回原文;突變沒套上 = 那一個量不到', (m) => {
    const files = new Map([['src/a.ts', 'export const gap = 8\n']])
    const order = []
    const out = m.crossRunMutants({
      mutants: [{ id: 'gap-0', file: 'src/a.ts', apply: (src) => src.replace('= 8', '= 0') }, { id: 'noop', file: 'src/a.ts', apply: (src) => src.replace('nothing', 'x') }],
      runB: () => { order.push(files.get('src/a.ts')); return { measured: true, red: files.get('src/a.ts').includes('= 0') } },
      readText: (file) => files.get(file), writeText: (file, text) => files.set(file, text),
    })
    const verdict = m.judgeMutationCoverage({ mutants: [{ id: 'gap-0' }, { id: 'noop' }], ...out })
    return (files.get('src/a.ts') === 'export const gap = 8\n' && order.length === 2 && out.results[0].red === true && out.results[1].measured === false && verdict.verdict === 'unmeasured') || JSON.stringify({ out, verdict, order })
  }],
  ['突變組跨不跨得過去(靜態):沒匯出 / 沒守門 → 量不到;都有 → importable', (m) => {
    const roles = { runsByStep: new Map([['Gate step', ['node scripts/x-invariant.mjs\nnpm run --silent test:y']], ['Dup', ['node scripts/a.mjs', 'node scripts/b.mjs']],
      ['Meta A', ['node scripts/lib/gate-selftest-meta.mjs scripts/x-invariant.mjs\nnode scripts/y-invariant.mjs']], ['Meta B', ['node scripts/lib/gate-selftest-meta.mjs scripts/z.mjs']]]) }
    const packageScripts = { 'test:y': 'node scripts/y-invariant.mjs && node scripts/z.mjs' }
    const texts = { 'scripts/x-invariant.mjs': 'export const MUTANTS = []\nif (isDirectRun(import.meta.url)) {}', 'scripts/y-invariant.mjs': 'export const MUTANTS = []\nif (isDirectRun(import.meta.url)) {}', 'scripts/z.mjs': 'export const MUTANTS = []' }
    const get = (readScript) => m.stepMutantSource({ step: 'Job › Gate step', roles, packageScripts, readScript })
    const guarded = get((path) => (path === 'scripts/z.mjs' ? `${texts[path]}\nif (isDirectRun(import.meta.url)) {}` : texts[path] ?? null))
    const unguarded = get((path) => texts[path] ?? null)
    const missing = get((path) => (path === 'scripts/z.mjs' ? 'const x = 1' : texts[path] ?? null))
    const dup = m.stepMutantSource({ step: 'Job › Dup', roles, packageScripts, readScript: () => '' })
    // 叫共用跑法點名閘:算那支閘,不算共用跑法自己;兩步點名不同的閘也不會因為入口同名被當成共用前提拿掉
    const viaMeta = [undefined, 'Job › Meta B'].map((sharedWith) => m.stepMutantSource({ step: 'Job › Meta A', sharedWith, roles, packageScripts, readScript: (path) => texts[path] ?? null }))
    return (guarded.state === 'importable' && guarded.scripts.length === 3 && unguarded.state === 'unmeasured' && /守門/.test(unguarded.reason)
      && missing.state === 'unmeasured' && /沒有匯出 MUTANTS/.test(missing.reason) && dup.state === 'unmeasured'
      && viaMeta.every((step) => step.scripts?.join() === 'scripts/x-invariant.mjs,scripts/y-invariant.mjs')) || JSON.stringify({ guarded, unguarded, missing, dup, viaMeta })
  }],
  // ── BL-482:身分、被取代的 run、取消連帶紅、條件跳過、路由 job、反例(重疊這一側);零捕獲那一側在下面的 ZERO_ROWS ──
  ['matrix 格名後綴 (a) / (b) 是同一個 job:B 在 (a) 紅一次、在 (b) 紅一次 → 合成一步,a=2 候選', (m) => {
    const Bx = (part) => job(`Verify browser(overlay gates) (${part})`, 'failure', [step('Overlay invariants (browser)', 'failure')])
    const r = measure(m, [red(1, [A('failure'), Bx('a')]), green(2), red(3, [A('failure'), Bx('b')]), green(4)])
    return (pairOf(r, KEY_A, KEY_B)?.together === 2) || JSON.stringify(r.candidates)
  }],
  ['被取代(取消)的 run 裡 job 自己跑完才紅 → 算一次抓到:一次取消 + 一次失敗 → a=2 候選', (m) => {
    const r = measure(m, [{ run: run(1, 'cancelled'), jobs: [A('failure'), B('failure')] }, green(2), red(3, [A('failure'), B('failure')]), green(4)])
    return (pairOf(r, KEY_A, KEY_B)?.together === 2) || JSON.stringify(r)
  }],
  ['取消後 always() 連帶紅不算:前一步被取消、後面那步紅 → 不是抓到(只剩一次一起紅 → 量不到)', (m) => {
    const cascade = (jobName, stepName) => job(jobName, 'failure', [step('Long gate', 'cancelled'), step(stepName, 'failure')])
    const r = measure(m, [{ run: run(1, 'cancelled'), jobs: [cascade('Verify static(tsc + tests + build)', 'Focus and drag invariants (static)'), cascade('Verify browser(overlay gates) (a)', 'Overlay invariants (browser)')] }, green(2), red(3, [A('failure'), B('failure')]), green(4)])
    return (r.state === 'unmeasured' && !pairOf(r, KEY_A, KEY_B)) || JSON.stringify(r)
  }],
  ['條件不成立的跳過(前面沒紅)不是看不到:B 在 (a) 綠、在 (b) 被 if 跳過 → B 算綠,A 單獨紅 → 不是候選、量得到', (m) => {
    const Bparts = [job('Verify browser(overlay gates) (a)', 'success', [step('Overlay invariants (browser)', 'success')]), job('Verify browser(overlay gates) (b)', 'success', [step('Overlay invariants (browser)', 'skipped')])]
    const r = measure(m, [red(1, [A('failure'), ...Bparts]), green(2), red(3, [A('failure'), ...Bparts]), green(4)])
    const pair = (r.pairs || []).find((item) => item.a === KEY_A && item.b === KEY_B)
    return (r.state === 'measured' && !pairOf(r, KEY_A, KEY_B) && r.distinctPairs >= 1) || JSON.stringify({ state: r.state, reason: r.reason, distinct: r.distinctPairs, pair })
  }],
  ['路由 job(CI scope)跟著紅也不算:不會變成 A 的涵蓋者', (m) => {
    const scope = job(SCOPE_NAME, 'failure', [step('Pick jobs by change', 'failure')])
    const r = measure(m, [red(1, [A('failure'), B('success'), scope]), green(2), red(3, [A('failure'), B('success'), scope]), green(4)])
    return (r.state === 'measured' && !JSON.stringify(r.candidates).includes('Pick jobs by change')) || JSON.stringify(r.candidates)
  }],
  ['反例:A 紅、B 那次看不到的 run 逐次列出(run id)', (m) => {
    const blindB = job('Verify browser(overlay gates) (a)', 'cancelled', [step('Overlay invariants (browser)', 'cancelled')])
    const r = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4), red(5, [A('failure'), blindB]), green(6)])
    return (JSON.stringify(pairOf(r, KEY_A, KEY_B)?.blindRuns) === '["5"]') || JSON.stringify(r.candidates)
  }],
  // ── 零捕獲(BL-482 判定表四格 + 機會數 + 路由 + 搬家 + 讀不到):直接測純函式 zeroCatchSteps;readDefenseHealth 接線在 test-defense-health.mjs ──
  ['零捕獲 (1) 拆格前舊名失敗 → 新名 (a)/(b) 算擋過:Lint 不列候選', (m) => {
    const r = zc(m, [zrun(1, 'old', [zjob('Verify static(tsc + tests + build)', 'failure', [['Lint', 'failure']])]), ...passes('new', 3)])
    return (r.ok && !r.candidates.includes('verify-static › Lint') && r.candidates.includes('verify-static › Typecheck')) || JSON.stringify(r)
  }],
  ['零捕獲 (2) 分片 0/6 擋 → 1/6 不列(同一個 job 鍵的同一步)', (m) => {
    const r = zc(m, [zrun(1, 'new', [zjob('Hook CI replay(0/6)', 'failure', [['Replay', 'failure']]), zjob('Hook CI replay(1/6)', 'success', [['Replay', 'success']])]), ...passes('new', 3)])
    return (r.ok && !r.candidates.some((key) => key.startsWith('hooks ›'))) || JSON.stringify(r)
  }],
  ['零捕獲 (3) 只在 part c 跑的步驟擋 → part a 那一步照列', (m) => {
    const r = zc(m, [zrun(1, 'new', [zjob('Verify browser(sweeps) (c)', 'failure', [['Sweep C', 'failure']]), zjob('Verify browser(sweeps) (a)', 'success', [['Sweep A', 'success']])]), ...passes('new', 3)])
    return (r.ok && r.candidates.includes('sweeps › Sweep A') && !r.candidates.includes('sweeps › Sweep C')) || JSON.stringify(r)
  }],
  ['零捕獲 (4) 取消 run 裡 always() 連帶紅 → 不算擋過;同一個取消 run 裡 job 自己跑完才紅 → 算', (m) => {
    const cascade = zrun(1, 'new', [zjob('Verify static(tsc + tests + build) (b)', 'failure', [['Install', 'cancelled'], ['Typecheck', 'failure']]), zjob('Verify browser(sweeps) (c)', 'failure', [['Sweep C', 'failure']])], 'cancelled')
    const r = zc(m, [cascade, ...passes('new', 3)])
    return (r.ok && r.candidates.includes('verify-static › Typecheck') && !r.candidates.includes('sweeps › Sweep C')) || JSON.stringify(r)
  }],
  ['零捕獲:跑完不到門檻次數 → 量不到、不列候選(沒觀察到 ≠ 沒擋過)', (m) => {
    const r = zc(m, [zrun(1, 'new', [zjob('Verify static(tsc + tests + build) (a)', 'success', [['Lint', 'success']])])])
    return (r.ok && !r.candidates.includes('verify-static › Lint') && r.unmeasured.some((row) => row.key === 'verify-static › Lint' && row.opportunities === 1)) || JSON.stringify(r)
  }],
  ['零捕獲:路由 job(CI scope)不在母體', (m) => {
    const r = zc(m, passes('new', 3))
    return (r.ok && !r.candidates.some((key) => key.startsWith('ci-scope')) && !r.unmeasured.some((row) => row.key.startsWith('ci-scope'))) || JSON.stringify(r)
  }],
  ['零捕獲:job 自己的建置前提(整步只有建套件 / 建 Storybook / 還原共用建置)不列候選、次數照算;同一步混了檢查 → 照列(BL-490 (2))', (m) => {
    const steps = [['Build libs', 'npm run build:lib'], ['Restore build', 'node scripts/lib/browser-build-artifact.mjs --restore="$RUNNER_TEMP/browser-build"'], ['Restore reference', 'node scripts/lib/browser-build-artifact.mjs --restore-reference="$RUNNER_TEMP/reference-storybook" --expect-commit="$(git merge-base HEAD origin/main)"'], ['Build and check', 'npm run build:lib\nnode check.mjs'], ['Check', 'node check.mjs'], ['Restore and check', 'node scripts/lib/browser-build-artifact.mjs --restore-reference="$R" --expect-commit="$(git rev-parse x)" && node check.mjs']]
    const doc = { jobs: { gates: { name: 'Gates', steps: steps.map(([name, run]) => ({ name, run })) } } }
    const entries = [1, 2, 3].map((id) => zrun(id, 'gates', [zjob('Gates', 'success', steps.map(([name]) => [name, 'success']))]))
    const r = m.zeroCatchSteps({ runs: entries.map((entry) => entry.run), jobsByRun: new Map(entries.map((entry) => [String(entry.run.id), entry.jobs])), docsBySha: new Map([['gates', doc]]), currentDoc: doc, minOpportunities: 3 })
    return (JSON.stringify(r.candidates) === '["gates › Build and check","gates › Check","gates › Restore and check"]' && r.prerequisites === 3 && r.rows.find((row) => row.key === 'gates › Build libs')?.opportunities === 3) || JSON.stringify(r)
  }],
  ['零捕獲:步驟搬到別的 job → 用跑的指令對回現在那一步(舊 job 擋過 = 新那一步擋過)', (m) => {
    const r = zc(m, [zrun(1, 'old', [zjob('Legacy gates', 'failure', [['Gate X', 'failure']])]), ...passes('new', 3)])
    return (r.ok && !r.candidates.includes('sweeps › Gate X (moved)')) || JSON.stringify(r)
  }],
  ['零捕獲:同一次 run 好幾個舊 job 對回現行同一步 → 只算一次機會,其中一個擋下 = 這一次擋下(0.1.0-beta.167)', (m) => {
    const legacy = (id, conclusions) => zrun(id, 'old3', conclusions.map((conclusion, i) => zjob(`Legacy gates ${i + 1}`, conclusion, [['Gate X', conclusion]])))
    const r = zc(m, [legacy(1, ['success', 'success', 'success']), legacy(2, ['failure', 'success', 'success'])])
    const row = r.rows?.find((x) => x.key === 'sweeps › Gate X (moved)')
    return (r.ok && row?.opportunities === 2 && row?.caught === 1) || JSON.stringify(row ?? r)
  }],
  ['零捕獲:head_sha 的 ci.yml 讀不到 / 紅過的 job 顯示名認不出 → 量不到(不讀成零捕獲)', (m) => {
    const unreadable = zc(m, [zrun(1, 'missing', [zjob('Verify static(tsc + tests + build) (a)', 'failure', [['Lint', 'failure']])]), ...passes('new', 3)])
    const unknown = zc(m, [zrun(1, 'new', [zjob('Mystery job', 'failure', [['Lint', 'failure']])]), ...passes('new', 3)])
    return (unreadable.ok === false && /讀不到/.test(unreadable.reason) && unknown.ok === false && /Mystery job/.test(unknown.reason)) || JSON.stringify({ unreadable, unknown })
  }],
]

function runTable(m) {
  const wrong = []
  for (const [name, check] of ROWS) {
    let outcome
    try { outcome = check(m) } catch (error) { outcome = `丟錯:${error instanceof Error ? error.message : error}` }
    if (outcome !== true) wrong.push(`${name}|${outcome}`)
  }
  return wrong
}

// ── 對照組:判定式逐個改壞,每一個都必須讓判定表至少一列不符 ──
const LIB_SOURCE = readFileSync(LIB, 'utf8')
const libDir = new URL('../../lib/', import.meta.url)
const MUTANTS = [
  ['拿掉「A 從沒單獨紅過」那個判斷(A 單獨紅過也列候選)', (src) => src.replace('pair.together >= minTogether && !wasAlone(pair)', 'pair.together >= minTogether')],
  ['改過名的步驟照列候選', (src) => src.replace('if (!roles.runsByStep.has(stepName)) return true', 'if (!roles.runsByStep.has(stepName)) return false')],
  ['搬離那個 job 的步驟照列候選', (src) => src.replace('return homes.length > 0 && !homes.some(', 'return false && !homes.some(')],
  ['連紅期間 A 單獨紅不算反證', (src) => src.replace('pair.onlyA > 0 || pair.stillAlone > 0', 'pair.onlyA > 0')],
  ['連紅期間的單獨紅灌進樣本數', (src) => src.replace('      const stillAlone = usable.filter(', '      onlyA += usable.filter((run) => run.outcomes.get(a) === \'caught\' && run.outcomes.get(b) === \'passed\' && !freshOf(run).has(a)).length\n      const stillAlone = usable.filter(')],
  ['連紅期間 B 沒跑到也當成 A 單獨紅', (src) => src.replace("run.outcomes.get(b) === 'passed' && !freshOf(run).has(a)).length\n", "run.outcomes.get(b) !== 'caught' && !freshOf(run).has(a)).length\n")],
  ['連紅好幾輪每輪都算新抓到', (src) => src.replace("outcome === 'caught' && prior.get(key) !== 'caught'", "outcome === 'caught'")],
  ['B 早就紅著也算一起紅', (src) => src.replace("if (outcome === 'caught' && freshOf(run).has(b)) {", "if (outcome === 'caught') {")],
  ['看不到當成綠(沒跑完算只 A 紅)', (src) => src.replace("else if (outcome === 'passed') onlyA += 1", "else if (outcome !== 'caught') onlyA += 1")],
  ['看不夠也判量得到', (src) => src.replace('if (!measurable.length) {', 'if (false) {')],
  ['彙整 job 不跳過', (src) => src.replace('if (!jobName || skipJobs.has(jobName)) continue', 'if (!jobName) continue')],
  ['逾時 / 取消的 job 裡的紅也算抓到', (src) => src.replace("conclusion === 'failure' && jobFailed && !cancelledBefore ? 'caught'", "conclusion === 'failure' ? 'caught'")],
  ['零捕獲那一份讀法量不到時照樣往下讀', (src) => src.replace("if (!history?.ok) return { state: 'unmeasured'", "if (false) return { state: 'unmeasured'")],
  ['排程連紅每一次都讀', (src) => src.replace("else if (conclusion === 'failure' && previous !== 'failure') keep.push(run)", "else if (conclusion === 'failure') keep.push(run)")],
  ['job 顯示名當身分(不去 matrix 格名後綴)', (src) => src.replace(".replace(MATRIX_SUFFIX, '')", '')],
  ['取消的 run 整次不看', (src) => src.replace("if (conclusion !== 'failure' && conclusion !== 'cancelled') continue", "if (conclusion !== 'failure') continue")],
  ['取消後 always() 連帶紅也算抓到', (src) => src.replace("&& jobFailed && !cancelledBefore ? 'caught'", "&& jobFailed ? 'caught'")],
  ['條件不成立的跳過當成看不到', (src) => src.replace("if (conclusion === 'skipped' && !brokenBefore) continue", '')],
  ['路由 job 不扣', (src) => src.replace('if (jobs[SCOPE_JOB]) skipJobs.add', 'if (false) skipJobs.add')],
  ['反例不列', (src) => src.replace('blindRuns.push(String(run.runId))', 'void 0')],
  ['零捕獲:用顯示名當身分(不還原 job 鍵)', (src) => src.replace('const identity = jobKeyOf ? jobKeyOf(jobName) : jobName', 'const identity = jobName')],
  ['零捕獲:機會不足也列候選', (src) => src.replace('row.caught === 0 && row.opportunities >= minOpportunities', 'row.caught === 0')],
  ['零捕獲:建置前提也列候選', (src) => src.replace('if (lines.length && lines.every((line) => BUILD_PREREQUISITE_LINE.test(line))) prerequisites.add(key)', '')],
  ['零捕獲:步驟搬家不對回', (src) => src.replace('current = moved.length === 1 ? moved[0] : null', 'current = null')],
  ['零捕獲:紅過的 job 認不出照樣判', (src) => src.replace("if (unresolvedFailed.size) return { ok: false", "if (false) return { ok: false")],
  ['零捕獲:同一次 run 對回同一步的每個舊 job 各算一次機會', (src) => src.replace("thisRun.set(current, thisRun.get(current) === 'caught' ? 'caught' : outcome)", "thisRun.set(`${current}\\u0000${key}`, outcome)").replace('const row = tally.get(current)\n      row.opportunities', "const row = tally.get(current.split('\\u0000')[0])\n      row.opportunities")],
]

// 改壞版在自己的子行程裡載入:治理 harness 只准字面字串的 import()(infra/governance/lib/harness-source-inventory.mjs
// 「forbidden dynamic module loading」;與 scripts/tests/test-app-shell-layout-model.mjs 同一做法,見 scripts/.gate-bundles/README.md)。
// 子行程把改壞的原始碼寫到固定檔名、相對 import 與 repo 根改成指回真的 scripts/lib(只改這幾處,其餘逐字相同),
// 再以字面字串 import;每個子行程只 import 一次,不會吃到模組快取。
if (process.argv.includes('--mutant-run')) {
  const report = (result) => writeSync(1, `MUTANT_RESULT ${JSON.stringify(result)}\n`)
  const index = Number(process.env.DEFENSE_OVERLAP_MUTANT_INDEX)
  const entry = Number.isInteger(index) ? MUTANTS[index] : undefined
  if (!entry) { report({ error: `沒有第 ${process.env.DEFENSE_OVERLAP_MUTANT_INDEX} 個改壞版` }); process.exit(2) }
  const [name, mutate] = entry
  const mutated = mutate(LIB_SOURCE)
  if (mutated === LIB_SOURCE) { report({ error: `對照組「${name}」沒套上(找不到要改的那一段)` }); process.exit(2) }
  const relocated = mutated.replace(/from '\.\/([\w-]+\.mjs)'/g, (_, file) => `from '${new URL(file, libDir).href}'`)
    .replace("new URL('../..', import.meta.url)", `new URL('../..', '${LIB.href}')`)
  mkdirSync(new URL('../../.gate-bundles/', import.meta.url), { recursive: true })
  writeFileSync(new URL('../../.gate-bundles/defense-overlap-mutant.mjs', import.meta.url), relocated)
  const mutant = await import('../../.gate-bundles/defense-overlap-mutant.mjs')
  report({ wrong: runTable(mutant) })
  process.exit(0)
}

test('判定表:現行原始碼每一列都對', () => {
  assert.ok(realDoc?.jobs, '真的 ci.yml 讀不到(js-yaml / 路徑)')
  assert.ok(FAN_IN_NAME, 'ci.yml 沒有 fan-in job 的名字')
  assert.deepEqual(runTable(real), [])
})

test('對照組:判定式逐個改壞,每一個都讓判定表紅', (t) => {
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const results = []
  for (const [index, [name]] of MUTANTS.entries()) {
    const child = spawnSync(process.execPath, ['--', fileURLToPath(import.meta.url), '--mutant-run'], {
      encoding: 'utf8',
      env: { ...env, DEFENSE_OVERLAP_MUTANT_INDEX: String(index) },
    })
    const line = (child.stdout ?? '').split('\n').find((l) => l.startsWith('MUTANT_RESULT '))
    const result = line ? JSON.parse(line.slice('MUTANT_RESULT '.length)) : null
    assert.ok(child.status === 0 && Array.isArray(result?.wrong), `對照組「${name}」的子行程沒有回報判定結果(exit ${child.status}):${result?.error ?? ''}${(child.stderr ?? '').slice(0, 300)}`)
    results.push([name, result.wrong.length])
  }
  t.diagnostic(`每個對照組紅幾列:${results.map(([name, count]) => `${name} ${count}`).join(';')}`)
  assert.deepEqual(results.filter(([, count]) => count === 0), [], `這些對照組沒讓判定表紅:${JSON.stringify(results)}`)
})
