// scripts/lib/defense-overlap.mjs 的判定表(CI 檢查重疊偵測,0.1.0-beta.162 規格 (5)):每一格都是兩面 ——
// 「兩步總是一起紅」→ 候選;「各自單獨紅過」→ 不是候選;「資料空 / 全是環境紅」→ 量不到(不讀成沒重疊,M37 第八個形狀)。
// 歷史一律經 defense-health.mjs 的 readDefenseHealth(零捕獲那一份讀法)讀假的 GitHub 回應 —— 那個值是誰算的也一起測(M37 驗法),
// 而且測序列:同一份歷史一次多一筆,候選何時出現、何時消失。最後一段把判定式逐個改壞(拿掉 b = 0 等),每一個都必須讓這張表紅。
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

import * as real from './lib/defense-overlap.mjs'

const LIB = new URL('./lib/defense-overlap.mjs', import.meta.url)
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
/** history = [{ run, jobs }];綠的 run 不給 jobs 時自動給一份全綠的(零捕獲那一份讀法要讀最近一次綠的 job 清單) */
function fakeGitHub(history, { brokenRunId = null } = {}) {
  const byId = new Map(history.map(({ run: r, jobs }) => [String(r.id), jobs ?? [job('Lint', 'success', [step('ESLint', 'success')])]]))
  return (paths) => paths.map((path) => {
    if (path === `repos/${REPO}/actions/workflows/ci.yml/runs?event=pull_request&status=completed&per_page=50`) {
      const runs = [...history].reverse().map(({ run: r }) => r)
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
const measure = (m, history, options = {}) => m.measureOverlap({ history: m.readStepHistory({ repository: REPO, githubBatch: fakeGitHub(history, options) }), doc: realDoc, ...options.measure })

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
    return (r.state === 'unmeasured' && /0 筆/.test(r.reason)) || JSON.stringify(r)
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

test('判定表:現行原始碼每一列都對', () => {
  assert.ok(realDoc?.jobs, '真的 ci.yml 讀不到(js-yaml / 路徑)')
  assert.ok(FAN_IN_NAME, 'ci.yml 沒有 fan-in job 的名字')
  assert.deepEqual(runTable(real), [])
})

// ── 對照組:判定式逐個改壞,每一個都必須讓判定表至少一列不符 ──
const LIB_SOURCE = readFileSync(LIB, 'utf8')
const libDir = new URL('./lib/', import.meta.url)
const MUTANTS = [
  ['拿掉 b = 0 那個判斷(A 單獨紅過也列候選)', (src) => src.replace('pair.together >= minTogether && pair.onlyA === 0', 'pair.together >= minTogether')],
  ['連紅好幾輪每輪都算新抓到', (src) => src.replace("outcome === 'caught' && prior.get(key) !== 'caught'", "outcome === 'caught'")],
  ['B 早就紅著也算一起紅', (src) => src.replace("if (outcome === 'caught' && freshOf(run).has(b)) together += 1", "if (outcome === 'caught') together += 1")],
  ['看不到當成綠(沒跑完算只 A 紅)', (src) => src.replace("else if (outcome === 'passed') onlyA += 1", "else if (outcome !== 'caught') onlyA += 1")],
  ['看不夠也判量得到', (src) => src.replace('if (!measurable.length) {', 'if (false) {')],
  ['彙整 job 不跳過', (src) => src.replace('if (!jobName || skipJobs.has(jobName)) continue', 'if (!jobName) continue')],
  ['逾時 / 取消的 job 裡的紅也算抓到', (src) => src.replace("conclusion === 'failure' && jobFailed ? 'caught'", "conclusion === 'failure' ? 'caught'")],
  ['零捕獲那一份讀法量不到時照樣往下讀', (src) => src.replace("if (!health?.zeroCatch?.ok) return { ok: false, reason: `零捕獲那一份讀法量不到", "if (false) return { ok: false, reason: `零捕獲那一份讀法量不到")],
]

test('對照組:判定式逐個改壞,每一個都讓判定表紅', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'defense-overlap-mutant-'))
  try {
    // 突變版放暫存目錄;相對 import 與 repo 根改成指回真的 scripts/lib(只改這幾處,其餘逐字相同)
    const relocate = (src) => src.replace(/from '\.\/([\w-]+\.mjs)'/g, (_, file) => `from '${new URL(file, libDir).href}'`)
      .replace("new URL('../..', import.meta.url)", `new URL('../..', '${LIB.href}')`)
    const results = []
    for (const [index, [name, mutate]] of MUTANTS.entries()) {
      const mutated = mutate(LIB_SOURCE)
      assert.notEqual(mutated, LIB_SOURCE, `對照組「${name}」沒套上(找不到要改的那一段)`)
      const file = join(dir, `mutant-${index}.mjs`)
      writeFileSync(file, relocate(mutated))
      const wrong = runTable(await import(pathToFileURL(file).href))
      results.push([name, wrong.length])
    }
    t.diagnostic(`每個對照組紅幾列:${results.map(([name, count]) => `${name} ${count}`).join(';')}`)
    assert.deepEqual(results.filter(([, count]) => count === 0), [], `這些對照組沒讓判定表紅:${JSON.stringify(results)}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
