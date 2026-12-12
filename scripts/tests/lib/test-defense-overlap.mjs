// @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#D1 — Duplicate across homes(Rule-of-3) 「**一起新紅至少 2 次、A 從沒單獨紅過**(B 有跑完而且綠的那幾次 = A 單獨紅)→ A 是被 B 涵蓋的候選」 sha:747bb9b35ab6
// @implements packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md#D1 — Duplicate across homes(Rule-of-3) 「沒有突變組 = 量不到,不判重疊」 sha:747bb9b35ab6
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
function fakeGitHub(history, { brokenRunId = null, schedules = {}, unreadable = [], requested = [] } = {}) {
  const all = [...history, ...Object.values(schedules).flat()]
  const byId = new Map(all.map(({ run: r, jobs }) => [String(r.id), jobs ?? [job('Lint', 'success', [step('ESLint', 'success')])]]))
  return (paths) => paths.map((path) => {
    requested.push(path)
    if (path === `repos/${REPO}/actions/workflows/ci.yml/runs?event=pull_request&status=completed&per_page=50`) {
      const runs = [...history].reverse().map(({ run: r }) => r)
      return { ok: true, code: 200, text: JSON.stringify({ total_count: runs.length, workflow_runs: runs }) }
    }
    const scheduleList = /^repos\/acme\/widgets\/actions\/workflows\/([\w.-]+)\/runs\?event=schedule&status=completed&per_page=50$/.exec(path)
    if (scheduleList) {
      if (unreadable.includes(scheduleList[1]) || !schedules[scheduleList[1]]) return { ok: false, code: 502, text: '{}' }
      const runs = [...schedules[scheduleList[1]]].reverse().map(({ run: r }) => r)
      return { ok: true, code: 200, text: JSON.stringify({ total_count: runs.length, workflow_runs: runs }) }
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
/** 跑一次真的 readDefenseHealth(只餵 CI 歷史需要的;其餘給不讀檔、不跑 git 的版本),判定式用受測的 m.measureOverlap */
function readHealth(m, history, options = {}) {
  const schedules = options.schedules || {}
  const files = [...Object.keys(schedules), ...(options.unreadable || [])]
  return readDefenseHealth({
    repository: REPO, ciWorkflowFile: 'ci.yml', workflowRunFiles: [], githubBatch: fakeGitHub(history, options),
    monitors: files.length ? Object.fromEntries(files.map((file) => [file, { file, verdict: 'green', kind: 'ok', nonGreenStreak: 0 }])) : null,
    git: () => ({ ok: false, stdout: '' }), readBacklog: () => null, deepAuditLastAt: () => null,
    readMergeLedger: () => null, readFrozenList: () => null, readFailureRegistry: () => null, readImplementsDebt: () => null,
    readRepoText: () => null, readFailureClasses: () => ({ error: '這裡不讀' }), readRepositoryIa: () => ({ error: '這裡不讀' }),
    readWorkflowDoc: (file) => (file === 'ci.yml' ? realDoc : NIGHTLY_DOC), measureStepOverlap: (args) => m.measureOverlap({ ...args, ...options.measure }),
  })
}
const measure = (m, history, options = {}) => readHealth(m, history, options).overlap

const A = (conclusion) => job('Verify static(tsc + tests + build)', conclusion === 'success' ? 'success' : 'failure', [step('Focus and drag invariants (static)', conclusion)])
const B = (conclusion) => job('Verify browser(overlay gates) (a)', conclusion === 'success' ? 'success' : 'failure', [step('Overlay invariants (browser)', conclusion)])
const KEY_A = 'Verify static(tsc + tests + build) › Focus and drag invariants (static)'
const KEY_B = 'Verify browser(overlay gates) (a) › Overlay invariants (browser)'
const fanIn = (conclusion) => job(FAN_IN_NAME, conclusion, [step('Every verify job must have succeeded', conclusion)])
const green = (id, options) => ({ run: run(id, 'success', options) })
const red = (id, jobs, options) => ({ run: run(id, 'failure', options), jobs })
const pairOf = (result, a, b) => (result.candidates || []).find((pair) => pair.a === a && pair.b === b)

// ── 判定表:每一列 = [名稱, (m) => 這一列對不對(true / 說明字串)] ──
const ROWS = [
  ['兩步總是一起紅(中間有綠)→ 候選,兩個方向都列、a=2 b=0', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('failure')]), green(2), red(3, [A('failure'), B('failure')]), green(4)])
    const pair = pairOf(r, KEY_A, KEY_B)
    return (r.state === 'measured' && pair?.together === 2 && pair.onlyA === 0 && pair.mutual === true && !!pairOf(r, KEY_B, KEY_A)) || JSON.stringify(r)
  }],
  ['各自單獨紅過 → 量得到、不是候選、兩個方向都證明不涵蓋', (m) => {
    const r = measure(m, [red(1, [A('failure'), B('success')]), green(2), red(3, [A('success'), B('failure')]), green(4), red(5, [A('failure'), B('failure')]), green(6)])
    return (r.state === 'measured' && r.candidates.length === 0 && r.distinctPairs === 2) || JSON.stringify(r)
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
  ['排程連紅只讀第一次的 job 清單(請求數有上限):紅紅紅綠紅 → 只讀第 1 與第 5 次', (m) => {
    const sched = (id, conclusion) => ({ run: { ...run(id, conclusion, { branch: 'main' }), event: 'schedule', workflow_id: 77 }, jobs: conclusion === 'failure' ? [job('Nightly harness', 'failure', [step('Gate X', 'failure'), step('Gate Y', 'success')])] : undefined })
    const requested = []
    measure(m, [red(1, [A('failure'), B('success')]), green(2)], { requested, schedules: { 'nightly.yml': [sched(20, 'failure'), sched(21, 'failure'), sched(22, 'failure'), sched(23, 'success'), sched(24, 'failure')] } })
    const read = requested.map((path) => /runs\/(2\d)\/jobs/.exec(path)?.[1]).filter(Boolean).sort()
    const picked = m.scheduledRunsToRead([20, 21, 22, 23, 24].map((id) => sched(id, id === 23 ? 'success' : 'failure').run)).fetch.map((r) => String(r.id))
    return (JSON.stringify(read) === '["20","24"]' && JSON.stringify(picked) === '["20","24"]') || JSON.stringify({ read, picked })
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
    const roles = { runsByStep: new Map([['Gate step', ['node scripts/x-invariant.mjs\nnpm run --silent test:y']], ['Dup', ['node scripts/a.mjs', 'node scripts/b.mjs']]]) }
    const packageScripts = { 'test:y': 'node scripts/y-invariant.mjs && node scripts/z.mjs' }
    const texts = { 'scripts/x-invariant.mjs': 'export const MUTANTS = []\nif (isDirectRun(import.meta.url)) {}', 'scripts/y-invariant.mjs': 'export const MUTANTS = []\nif (isDirectRun(import.meta.url)) {}', 'scripts/z.mjs': 'export const MUTANTS = []' }
    const get = (readScript) => m.stepMutantSource({ step: 'Job › Gate step', roles, packageScripts, readScript })
    const guarded = get((path) => (path === 'scripts/z.mjs' ? `${texts[path]}\nif (isDirectRun(import.meta.url)) {}` : texts[path] ?? null))
    const unguarded = get((path) => texts[path] ?? null)
    const missing = get((path) => (path === 'scripts/z.mjs' ? 'const x = 1' : texts[path] ?? null))
    const dup = m.stepMutantSource({ step: 'Job › Dup', roles, packageScripts, readScript: () => '' })
    return (guarded.state === 'importable' && guarded.scripts.length === 3 && unguarded.state === 'unmeasured' && /守門/.test(unguarded.reason)
      && missing.state === 'unmeasured' && /沒有匯出 MUTANTS/.test(missing.reason) && dup.state === 'unmeasured') || JSON.stringify({ guarded, unguarded, missing, dup })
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
  ['拿掉 b = 0 那個判斷(A 單獨紅過也列候選)', (src) => src.replace('pair.together >= minTogether && pair.onlyA === 0', 'pair.together >= minTogether')],
  ['連紅好幾輪每輪都算新抓到', (src) => src.replace("outcome === 'caught' && prior.get(key) !== 'caught'", "outcome === 'caught'")],
  ['B 早就紅著也算一起紅', (src) => src.replace("if (outcome === 'caught' && freshOf(run).has(b)) together += 1", "if (outcome === 'caught') together += 1")],
  ['看不到當成綠(沒跑完算只 A 紅)', (src) => src.replace("else if (outcome === 'passed') onlyA += 1", "else if (outcome !== 'caught') onlyA += 1")],
  ['看不夠也判量得到', (src) => src.replace('if (!measurable.length) {', 'if (false) {')],
  ['彙整 job 不跳過', (src) => src.replace('if (!jobName || skipJobs.has(jobName)) continue', 'if (!jobName) continue')],
  ['逾時 / 取消的 job 裡的紅也算抓到', (src) => src.replace("conclusion === 'failure' && jobFailed ? 'caught'", "conclusion === 'failure' ? 'caught'")],
  ['零捕獲那一份讀法量不到時照樣往下讀', (src) => src.replace("if (!history?.ok) return { state: 'unmeasured'", "if (false) return { state: 'unmeasured'")],
  ['排程連紅每一次都讀', (src) => src.replace("else if (conclusion === 'failure' && previous !== 'failure') keep.push(run)", "else if (conclusion === 'failure') keep.push(run)")],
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
