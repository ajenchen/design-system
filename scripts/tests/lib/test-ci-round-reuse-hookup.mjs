#!/usr/bin/env node
// 沿用更早一輪接上流程之後的整條路(BL-1506):假的 GitHub API + 真的 ci.yml、真的選法、真的 git 小庫,量 ci-scope 要的計畫、放行讀回、release:auto 重算、取消與補按。
// @gate-contract
//   保證: 三處(ci-scope、Full suite、release:auto)對同一組輪次答案相同;名字、PR、合併 commit、main、逐格任一樣讀不到或對不上 → 不沿用;只差產品或檢查 → 不讀逐格、整輪;
//         ci-scope、Full suite、本機重算的指令真的執行得出答案;release:auto 不信那一輪報的,自己重算;沿用的輪變紅 / 還在跑 → 不放行;只取消一定用不到的輪;補按只按一次、而且等前面的輪都跑完
//   紅: 任一格不符 → 斷言失敗、exit 1;下方逐條弄壞的對照組少一條變紅 → 失敗
//   綠: 全部符合 → exit 0
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as github from '../../lib/ci-round-reuse-github.mjs'
import { mergedChanges, selectionForRound } from '../../lib/ci-round-reuse.mjs'
import * as fullSuite from '../../lib/ci-full-suite.mjs'
import * as selector from '../../gates/static/ci-steps-for-changes.mjs'
import * as companion from '../../tools/ci-round-companion.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const yaml = createRequire(join(ROOT, 'package.json'))('yaml')
const source = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')
const doc = yaml.parse(source)
const { expectedCiJobNames, FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME, skippableJobs } = fullSuite
const expected = expectedCiJobNames(doc)
const JOBS = selector.selectableJobs(doc)
const names = Object.fromEntries(JOBS.map((k) => [k, expected.jobs[k].names]))
const REPO = 'o/r'
const PR = 201
const VERIFY = companion.fanInNameOf(source)
assert.equal(VERIFY, doc.jobs.verify.name, '不 parse yaml 讀到的 Verify 名字要跟 parse 的一樣')
assert.equal(doc['run-name'], github.ROUND_RUN_NAME, 'ci.yml 的 run-name 要逐字等於 ROUND_RUN_NAME(名字讀不懂就永遠不沿用)')

// ── 真的 git 小庫:main 一顆,PR 上一顆功能、一顆待辦、一顆改檢查程式
const work = mkdtempSync(join(tmpdir(), 'round-hookup-'))
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const commit = (files, message) => { for (const [f, text] of Object.entries(files)) { mkdirSync(dirname(join(work, f)), { recursive: true }); writeFileSync(join(work, f), text) } git('add', '-A'); git('commit', '-qm', message); return git('rev-parse', 'HEAD').trim() }
git('init', '-q', '-b', 'main')
const LEDGER = 'governance/backlog/items.json'
const main = commit({ [LEDGER]: '1', 'scripts/gates/browser/theme-switch-invariant.mjs': '1' }, 'main')
const feature = commit({ 'packages/design-system/src/a.ts': '1' }, 'feature')
const ledger = commit({ [LEDGER]: '2' }, 'ledger')
const ledger2 = commit({ [LEDGER]: '3' }, 'ledger2')
const gate = commit({ 'scripts/gates/browser/theme-switch-invariant.mjs': '2' }, 'gate')
const H = (c) => c.repeat(40)

// ── 假的 GitHub:輪次用一行描述
const at = (minute) => new Date(Date.UTC(2026, 11, 30, 1, minute)).toISOString().replace('.000', '')
const cell = (name, conclusion = 'success', attempt = 1) => ({ name, status: conclusion ? 'completed' : 'in_progress', conclusion, run_attempt: attempt })
const others = expected.names.filter((n) => !Object.values(names).flat().includes(n))
/** 逐格:skip = 略過的 job;patch = 改幾格;suite = 放行那一格的結論 */
const jobsOf = ({ skip = [], patch = {}, suite = 'success', suiteName = FULL_SUITE_CHECK_NAME } = {}) => [
  ...others.filter((n) => n !== FULL_SUITE_CHECK_NAME).map((n) => cell(n, ...[patch[n] ?? 'success'].flat())),
  ...JOBS.flatMap((k) => (skip.includes(k) ? [cell(expected.jobs[k].skippedName, 'skipped')] : names[k].filter((n) => patch[n] !== 'absent').map((n) => cell(n, ...[Object.hasOwn(patch, n) ? patch[n] : 'success'].flat())))),
  ...(suite === undefined || suite === 'absent' ? [] : [cell(suiteName, suite)]),
]
const round = (id, head, minute, over = {}) => {
  const { draft = false, pr = PR, base = main, jobs = jobsOf(), title, parents, ...rest } = over
  const merge = `${id}`.padStart(40, 'a')
  return { merge, parents: parents ?? [base, head], jobs, run: { id, event: 'pull_request', path: '.github/workflows/ci.yml', head_branch: 'pkg/x', head_sha: head, display_title: title ?? `PR #${pr} ${draft ? '草稿' : '合併前'} ${merge}`, pull_requests: [], status: 'completed', conclusion: 'success', run_attempt: 1, created_at: at(minute), ...rest } }
}
const api = (rounds, { fail = null } = {}) => {
  const calls = []
  const transport = (method, path) => {
    calls.push(`${method} ${path}`)
    if (fail?.test(path)) return { ok: false, code: 502, text: '' }
    const reply = (value) => ({ ok: true, code: 200, text: JSON.stringify(value) })
    if (method === 'POST') return reply({})
    let m
    if ((m = /git\/commits\/([0-9a-f]{40})$/.exec(path))) { const r = rounds.find((x) => x.merge === m[1]); return r ? reply({ parents: r.parents.map((sha) => ({ sha })) }) : { ok: false, code: 404, text: '' } }
    if ((m = /actions\/runs\/(\d+)\/jobs.*&page=(\d+)$/.exec(path))) { const r = rounds.find((x) => x.run.id === Number(m[1])); const from = (Number(m[2]) - 1) * 20; return reply({ total_count: r.jobs.length, jobs: r.jobs.slice(from, from + 20).map((j) => ({ ...j, head_sha: r.run.head_sha })) }) }
    if ((m = /actions\/runs\/(\d+)$/.exec(path))) return reply(rounds.find((x) => x.run.id === Number(m[1])).run)
    if (/actions\/workflows\/ci\.yml\/runs\?/.test(path)) return reply({ total_count: rounds.length, workflow_runs: rounds.map((x) => x.run) })
    if (/actions\/runs\?head_sha=/.test(path)) return reply({ workflow_runs: rounds.map((x) => x.run).filter((r) => path.includes(r.head_sha)) })
    throw new Error(`沒有準備的網址 ${path}`)
  }
  return { transport, calls }
}
const comparedCache = new Map()
const compareFor = (to) => (old, base) => {
  const key = `${old} ${base} ${to}`
  if (!comparedCache.has(key)) comparedCache.set(key, compareOnce(old, base, to))
  return comparedCache.get(key)
}
const compareOnce = (old, base, to) => {
  const compared = mergedChanges({ base, from: old, to, gitRun: git })
  return compared && { compared, selection: selectionForRound({ selector, doc, yaml, compared, readFile: (ref, path) => { try { return ref ? git('show', `${ref}:${path}`) : readFileSync(join(work, path), 'utf8') } catch { return null } }, snapshotRegenerated: () => ({ ok: false, why: '測試不量' }) }) }
}
const RUNNING = { status: 'in_progress', conclusion: null }
const NESTED = 'verify-browser-nested-dismiss'
const ME = 50
const own = (head = ledger, over = {}) => round(ME, head, 50, { jobs: [], ...RUNNING, ...over })

// ── (一)ci-scope 的計畫:[說明, 輪次, 預期 { mode, reuse 幾個, why?, runs?, noJobs? }]
const planRows = [
  ['只差待辦、更早一輪全綠 → 全部沿用', [own(), round(7, feature, 10)], { mode: 'reuse', count: JOBS.length, from: 7 }],
  ['差到檢查程式 → 整輪,而且不讀逐格', [own(gate), round(7, feature, 10)], { mode: 'full', why: /沒有一輪是只差/, noJobs: true }],
  ['沒有更早的輪 → 整輪', [own()], { mode: 'full', why: /沒有更早的輪/ }],
  ['更早一輪是草稿 → 整輪', [own(), round(7, feature, 10, { draft: true, jobs: jobsOf({ suiteName: FULL_SUITE_SELECTIVE_NAME }) })], { mode: 'full' }],
  ['自己是草稿 → 不走這裡', [own(ledger, { draft: true }), round(7, feature, 10)], { mode: 'full', why: /不是正式 PR/ }],
  ['main 前進過 → 整輪', [own(), round(7, feature, 10, { base: H('9') })], { mode: 'full' }],
  ['別的 PR → 整輪', [own(), round(7, feature, 10, { pr: 5 })], { mode: 'full' }],
  ['GitHub 列的 PR 跟名字說的不同 → 整輪', [own(), round(7, feature, 10, { pull_requests: [{ number: 5 }] })], { mode: 'full' }],
  ['名字是舊格式 → 整輪', [own(), round(7, feature, 10, { title: 'fix: 舊的名字' })], { mode: 'full' }],
  ['名字寫的合併 commit 併的不是那個 head → 整輪', [own(), round(7, feature, 10, { parents: [main, ledger2] })], { mode: 'full' }],
  ['合併 commit 只有一個 parent → 整輪', [own(), round(7, feature, 10, { parents: [feature] })], { mode: 'full' }],
  ['有一格紅 → 只有那一組要跑', [own(), round(7, feature, 10, { conclusion: 'failure', jobs: jobsOf({ patch: { [names[NESTED][0]]: 'failure' }, suite: 'failure' }) })], { mode: 'reuse', count: JOBS.length - 1, not: NESTED }],
  ['還在跑、每一格都建立了 → 沿用、等它', [own(), round(7, feature, 10, { ...RUNNING, jobs: jobsOf({ patch: { [names[NESTED][0]]: null }, suite: 'absent' }) })], { mode: 'reuse', count: JOBS.length, pending: true }],
  ['還在跑、有一組還沒建立 → 那一組照跑', [own(), round(7, feature, 10, { ...RUNNING, jobs: jobsOf({ patch: Object.fromEntries(names[NESTED].map((n) => [n, 'absent'])), suite: 'absent' }) })], { mode: 'reuse', count: JOBS.length - 1, not: NESTED }],
  ['連推兩顆待辦:中間那輪也是沿用 → 直接用真的跑過的那一輪', [own(ledger2), round(8, ledger, 30, { jobs: jobsOf({ skip: JOBS }) }), round(7, feature, 10)], { mode: 'reuse', count: JOBS.length, from: 7 }],
  ['比自己晚的輪不算更早', [own(), round(60, feature, 55)], { mode: 'full', why: /沒有更早的輪/ }],
  ['超過 24 小時 → 整輪', [own(), round(7, feature, 10, { created_at: '2026-12-28T01:00:00Z' })], { mode: 'full' }],
]
const planOf = (m, rounds, to, options) => { const { transport, calls } = api(rounds, options); return { ...m.readReusePlan({ repository: REPO, workflowFile: 'ci.yml', runId: ME, names, transport, compare: compareFor(to) }), calls } }
const planFailures = (m) => planRows.filter(([, rounds, want]) => {
  try {
    const { plan, calls } = planOf(m, rounds, rounds[0].run.head_sha)
    const jobs = Object.keys(plan.reuse)
    return !(plan.mode === want.mode && jobs.length === (want.count ?? 0) && (!want.why || want.why.test(plan.why)) && (!want.not || !jobs.includes(want.not))
      && (!want.from || jobs.every((k) => plan.reuse[k].runId === want.from)) && (!want.pending || plan.pending) && (!want.noJobs || !calls.some((c) => /\/jobs/.test(c))))
  } catch { return true }
}).map(([label]) => `計畫:${label}`)
// 任何一種讀取失敗 → 整輪,不丟例外
const failFailures = (m) => [/actions\/runs\/50$/, /git\/commits/, /workflows\/ci\.yml\/runs/, /runs\/7\/jobs/].filter((fail) => {
  try { return planOf(m, [own(), round(7, feature, 10)], ledger, { fail }).plan.mode !== 'full' } catch { return true }
}).map((fail) => `讀取失敗:${fail}`)

// ── (二)放行讀回 + 必過 Full suite 的判定
const reuseAll = Object.fromEntries(JOBS.map((k) => [k, { runId: 7, head: feature }]))
const evidence = (m, older) => m.readReuseEvidence({ repository: REPO, runId: ME, reuse: reuseAll, names, transport: api([own(), older]).transport })
const evidenceRows = [
  ['全綠 → 綠', round(7, feature, 10), 'green'],
  ['事後有一格紅 → 紅', round(7, feature, 10, { conclusion: 'failure', jobs: jobsOf({ patch: { [names[NESTED][0]]: 'failure' }, suite: 'failure' }) }), 'red'],
  ['還在跑 → 等', round(7, feature, 10, { ...RUNNING, jobs: jobsOf({ patch: { [names[NESTED][0]]: null }, suite: 'absent' }) }), 'running'],
  ['那一輪換了 head → 紅', round(7, ledger2, 10), 'red'],
]
const evidenceFailures = (m) => evidenceRows.filter(([, older, want]) => { try { return evidence(m, older).status !== want } catch { return true } }).map(([l]) => `讀回:${l}`)
const needs = (over = {}, outputs = {}) => ({
  'ci-scope': { result: 'success', outputs: { mode: 'pre-merge', run: '[]', skip: JSON.stringify(Object.fromEntries(JOBS.map((k) => [k, '沿用']))), 'skip-names': JSON.stringify(names), 'verified-base': main, 'verified-head': ledger, reuse: JSON.stringify(reuseAll), ...outputs } },
  verify: { result: 'success' }, 'verify-static': { result: 'success' }, ...Object.fromEntries(JOBS.map((k) => [k, { result: 'skipped' }])), ...over,
})
const GREEN = { ok: true, status: 'green', problems: [] }
const suiteRows = [
  ['沿用的都綠 → 綠', needs(), GREEN, true],
  ['沒有讀回 → 紅', needs(), null, false],
  ['還在跑 → 紅', needs(), { ok: false, status: 'running', problems: [] }, false],
  ['讀回是紅 → 紅', needs(), { ok: false, status: 'red', problems: ['x'] }, false],
  ['沿用清單讀不懂 → 紅', needs({}, { reuse: '[1]' }), GREEN, false],
  ['沿用清單點名沒略過的 → 紅', needs({}, { reuse: JSON.stringify({ ...reuseAll, 'verify-static': { runId: 7, head: feature } }) }), GREEN, false],
  ['沒有沿用清單、也沒有 main 的證據 → 紅', needs({}, { reuse: '' }), GREEN, false],
  ['別的上游紅 → 紅', needs({ 'verify-static': { result: 'failure' } }), GREEN, false],
]
const suiteFailures = (m) => suiteRows.filter(([, n, e, ok]) => m.fullSuiteVerdict(n, { evidence: e }).ok !== ok).map(([l]) => `Full suite:${l}`)

// ── (三)release:auto 的判定:略過的 job 靠呼叫端自己讀回的沿用結果
const runGreen = round(ME, ledger, 50, { jobs: jobsOf({ skip: JOBS }) })
const waiting = (attempt = 1) => round(ME, ledger, 50, { run_attempt: attempt, conclusion: 'failure', jobs: jobsOf({ skip: JOBS, suite: 'failure' }) })
const byKey = skippableJobs(expected, JOBS).byKey
const classify = (m, r, reuse) => m.classifyFullSuite({ headSha: ledger, runs: [r.run], jobsByRun: { [ME]: r.jobs.map((j) => ({ ...j, head_sha: ledger })) }, expectedNames: expected.names, gatingNames: expected.gating, ciWorkflowFile: 'ci.yml', reuseByRun: reuse ? { [ME]: { byKey, ...reuse } } : {} }).status
const classifyRows = [
  ['自己讀回綠 → 綠', runGreen, { status: 'green', detail: '' }, 'green'],
  ['沒有讀回就略過 → 紅', runGreen, null, 'red'],
  ['讀回紅 → 紅', runGreen, { status: 'red', detail: '' }, 'red'],
  ['讀回還在跑 → 等', runGreen, { status: 'running', detail: '' }, 'running'],
  ['放行那一格等到時限而紅(第 1 次)→ 等,不當紅', waiting(), { status: 'running', detail: '' }, 'running'],
  ['舊輪已綠、還沒補按 → 等', waiting(), { status: 'green', detail: '' }, 'running'],
  ['補按過還紅 → 紅', waiting(2), { status: 'green', detail: '' }, 'red'],
  ['沒有沿用卻只有放行那一格紅 → 不等', round(ME, ledger, 50, { conclusion: 'failure', jobs: jobsOf({ suite: 'failure' }) }), null, 'red'],
]
const classifyFailures = (m) => classifyRows.filter(([, r, reuse, want]) => { try { return classify(m, r, reuse) !== want } catch { return true } }).map(([l]) => `release:auto:${l}`)

// ── (四)取消與補按
const act = (m, mode, rounds, runId = ME) => {
  const { transport } = api(rounds)
  return m.runCompanion({ mode, runId, repository: REPO, transport, gitRun: git, fetchHeads: () => true, fanInName: VERIFY, log: () => {} }).map((p) => p.replace(/^repos\/o\/r\/actions\/runs\//, ''))
}
const redOlder = round(7, feature, 10, { conclusion: 'failure', jobs: jobsOf({ patch: { [names[NESTED][0]]: 'failure' }, suite: 'failure' }) })
const companionRows = [
  ['只差待辦 → 留著舊輪', 'superseded', [own(), round(7, feature, 10, RUNNING)], ME, []],
  ['差到檢查程式 → 取消舊輪', 'superseded', [own(gate), round(7, feature, 10, RUNNING)], ME, ['7/cancel']],
  ['舊輪是草稿 → 取消', 'superseded', [own(), round(7, feature, 10, { ...RUNNING, draft: true })], ME, ['7/cancel']],
  ['新的是草稿 → 取消舊輪', 'superseded', [own(ledger, { draft: true }), round(7, feature, 10, RUNNING)], ME, ['7/cancel']],
  ['main 前進過 → 取消舊輪', 'superseded', [own(), round(7, feature, 10, { ...RUNNING, base: H('9') })], ME, ['7/cancel']],
  ['別的 PR → 不動', 'superseded', [own(gate), round(7, feature, 10, { ...RUNNING, pr: 5 })], ME, []],
  ['名字讀不懂 → 不動', 'superseded', [own(gate), round(7, feature, 10, { ...RUNNING, title: 'x' })], ME, []],
  ['比較新的輪 → 不動', 'superseded', [own(gate), round(60, feature, 55, RUNNING)], ME, []],
  ['跑完的輪 → 不動', 'superseded', [own(gate), round(7, feature, 10)], ME, []],
  ['舊輪綠 → 只重跑放行那一格', 'finished', [round(7, feature, 10), waiting()], 7, ['50/rerun-failed-jobs']],
  ['舊輪有紅 → 整輪重跑', 'finished', [redOlder, waiting()], 7, ['50/rerun']],
  ['已經按過 → 不按', 'finished', [round(7, feature, 10), waiting(2)], 7, []],
  ['前面還有一輪沒跑完 → 先不按', 'finished', [round(8, feature, 20), round(7, feature, 10, RUNNING), waiting()], 8, []],
  ['舊輪儀器失效、自動重跑後才綠 → 整輪重跑(它不能當證據)', 'finished', [round(7, feature, 10, { run_attempt: 2 }), waiting()], 7, ['50/rerun']],
  ['舊輪正在自動重跑 → 不等它,整輪重跑', 'finished', [round(7, feature, 10, { ...RUNNING, run_attempt: 2 }), waiting()], ME, ['50/rerun']],
  ['舊輪被停掉 → 整輪重跑', 'finished', [round(7, feature, 10, { conclusion: 'cancelled' }), waiting()], 7, ['50/rerun']],
  ['中間那輪也只是在等、補按過 → 整輪重跑(會再判一次沿用)', 'finished', [round(8, ledger, 20, { conclusion: 'failure', run_attempt: 2, jobs: jobsOf({ skip: JOBS, suite: 'failure' }) }), round(7, feature, 10), waiting()], 8, ['50/rerun']],
  ['等的那一輪自己最後才跑完 → 也會補按', 'finished', [round(7, feature, 10), waiting()], ME, ['50/rerun-failed-jobs']],
  ['較新的一輪還有別的紅 → 不按', 'finished', [round(7, feature, 10), round(ME, ledger, 50, { conclusion: 'failure', jobs: jobsOf({ skip: JOBS, patch: { [others.find((n) => n.startsWith('Verify static'))]: 'failure' }, suite: 'failure' }) })], 7, []],
  ['較新的一輪沒有略過任何一組 → 不按', 'finished', [round(7, feature, 10), round(ME, ledger, 50, { conclusion: 'failure', jobs: jobsOf({ suite: 'failure' }) })], 7, []],
]
const companionFailures = (m) => companionRows.filter(([, mode, rounds, id, want]) => { try { return JSON.stringify(act(m, mode, rounds, id)) !== JSON.stringify(want) } catch { return true } }).map(([l]) => `取消與補按:${l}`)

const all = (m) => [...planFailures(m), ...failFailures(m), ...evidenceFailures(m), ...suiteFailures(m), ...classifyFailures(m), ...companionFailures(m)]
const real = { ...github, fullSuiteVerdict: selector.fullSuiteVerdict, classifyFullSuite: fullSuite.classifyFullSuite, runCompanion: companion.runCompanion }
assert.deepEqual(all(real), [])
console.log(`✓ 計畫 ${planRows.length} 列、讀取失敗 4 種、放行讀回 ${evidenceRows.length} 列、Full suite ${suiteRows.length} 列、release:auto ${classifyRows.length} 列、取消與補按 ${companionRows.length} 列都符合`)

// ── (五)release:auto 叫的那支指令真的執行一次(互相 import 時它會空手結束,用函式測看不到)。要乾淨的工作樹:用這個 repo 現在的樹另開一顆
{
  const clone = mkdtempSync(join(tmpdir(), 'round-compare-'))
  const inClone = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: clone, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter((f) => f && !/\.(?:png|jpe?g|webp|mp4|woff2?)$/.test(f))
  for (const f of files) { mkdirSync(dirname(join(clone, f)), { recursive: true }); cpSync(join(ROOT, f), join(clone, f), { recursive: true, verbatimSymlinks: true }) }
  symlinkSync(join(ROOT, 'node_modules'), join(clone, 'node_modules'))
  writeFileSync(join(clone, '.gitignore'), 'node_modules\n')
  const save = (file, text) => { if (file) writeFileSync(join(clone, file), text); inClone('add', '-A'); inClone('commit', '-qm', 'x', '--allow-empty'); return inClone('rev-parse', 'HEAD').trim() }
  inClone('init', '-q', '-b', 'main')
  const base = save()
  // 這個 PR 改到選 job 的程式:相對 main 一定整輪
  const chooser = 'scripts/gates/static/ci-steps-for-changes.mjs'
  const old = save(chooser, `${readFileSync(join(clone, chooser), 'utf8')}\n// 改一行\n`)
  const compareCli = (from) => JSON.parse(execFileSync(process.execPath, ['scripts/tools/ci-round-compare.mjs', `--old=${from}`, `--base=${base}`, '--json'], { cwd: clone, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }))
  save('governance/backlog/x.json', '{}')
  const ledgerOnly = compareCli(old)
  assert.deepEqual([ledgerOnly.full, ledgerOnly.compared.files, ledgerOnly.selection.run], [null, ['governance/backlog/x.json'], []], '只差待辦 → 一格瀏覽器檢查都不用跑')
  assert.ok(ledgerOnly.reusable > 100, '可沿用的格數要數得出來')
  assert.match(compareCli(base).full ?? '', /./, '差到程式那邊的檔 → 要整輪')
  // 雲端那兩步的指令也真的執行:簽出 PR 的合併 commit、GitHub 換成本機的假伺服器(GITHUB_API_URL)
  const ledgerHead = inClone('rev-parse', 'HEAD').trim()
  const merge = inClone('commit-tree', `${ledgerHead}^{tree}`, '-p', base, '-p', ledgerHead, '-m', 'merge').trim()
  inClone('checkout', '-q', '--detach', merge)
  const cloud = async (older) => {
    const fake = api([round(ME, ledgerHead, 50, { base, jobs: [], ...RUNNING }), older])
    const server = createServer((req, res) => { const reply = fake.transport(req.method, req.url.slice(1)); res.writeHead(reply.code, { 'content-type': 'application/json' }); res.end(reply.text) })
    await new Promise((done) => server.listen(0, '127.0.0.1', done))
    const env = { ...process.env, no_proxy: '127.0.0.1', NO_PROXY: '127.0.0.1', GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`, GITHUB_REPOSITORY: REPO, GITHUB_RUN_ID: `${ME}`, GITHUB_TOKEN: 'x', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' }
    const step = (args, more) => new Promise((done) => execFile(process.execPath, ['scripts/gates/static/ci-steps-for-changes.mjs', ...args], { cwd: clone, env: { ...env, ...more }, encoding: 'utf8', maxBuffer: 1 << 28 }, (error, stdout, stderr) => done({ code: error ? error.code ?? 1 : 0, text: `${stdout}${stderr}` })))
    try {
      const output = join(clone, 'tmp-output')
      writeFileSync(output, '')
      const scoped = await step(['--scope', '--ci'], { CI_SCOPE_EVENT: 'pull_request', CI_SCOPE_DRAFT: 'false', GITHUB_OUTPUT: output })
      const outputs = Object.fromEntries(readFileSync(output, 'utf8').trim().split('\n').map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]))
      const ran = JSON.parse(outputs.run ?? '[]')
      const results = Object.fromEntries(doc.jobs[selector.FULL_SUITE_JOB].needs.map((k) => [k, { result: JOBS.includes(k) && !ran.includes(k) ? 'skipped' : 'success', outputs: {} }]))
      results[selector.SCOPE_JOB].outputs = outputs
      const suite = await step(['--full-suite'], { CI_NEEDS: JSON.stringify(results) })
      return { scoped, outputs, ran, suite }
    } finally { server.close() }
  }
  const good = await cloud(round(7, old, 10, { base }))
  assert.deepEqual([good.scoped.code, good.ran, Object.keys(JSON.parse(good.outputs.reuse)).length, good.outputs.mode], [0, [], JOBS.length, 'pre-merge'], good.scoped.text.slice(-2000))
  assert.equal(good.suite.code, 0, good.suite.text.slice(-2000))
  const bad = await cloud(round(7, old, 10, { base, conclusion: 'failure', jobs: jobsOf({ patch: { [names[NESTED][0]]: 'failure' }, suite: 'failure' }) }))
  assert.deepEqual([bad.ran, bad.suite.code], [[NESTED], 0], `只有紅的那一組要重跑\n${bad.scoped.text.slice(-2000)}`)
  const draft = await cloud(round(7, old, 10, { base, draft: true }))
  assert.deepEqual([draft.ran.length, draft.outputs.reuse], [JOBS.length, '{}'], '更早的是草稿 → 整輪')
  console.log('✓ ci-scope 與 Full suite 的指令真的執行:全部沿用、只重跑紅的那一組、草稿整輪')
  rmSync(clone, { recursive: true, force: true })
  console.log('✓ 本機重算那支真的執行:只差待辦可沿用、差到別的整輪')
}

// ── 弄壞一次:每條規則各拿掉一次,一定要有列變紅
const G = 'scripts/lib/ci-round-reuse-github.mjs'
const F = 'scripts/lib/ci-full-suite.mjs'
const C = 'scripts/tools/ci-round-companion.mjs'
const broken = [
  ['不核對合併 commit 的 head', G, ' && parents[1] === run?.head_sha', ''],
  ['一個 parent 也收', G, 'parents.length === 2 && parents[1] === run?.head_sha', 'true'],
  ['不核對 GitHub 列的 PR', G, '(!listed.length || listed.includes(title.pr))', 'true'],
  ['還沒建立的也當會跑', G, 'names[k].every((n) => there.has(n))', 'true'],
  ['比自己晚的也算', G, " && Date.parse(r?.created_at ?? '') <= at", ''],
  ['讀到第一輪就停', G, "if (close(c) && !roundProblem", 'if (true || !roundProblem'],
  ['先讀逐格再比內容', G, 'if (!candidates.some(close)) return', 'if (false) return'],
  ['自己是草稿也走', G, 'now.draft !== false || ', ''],
  ['沿用的輪紅了也算全套綠', F, "if (verdict.full && reuse && reuse.status !== 'green')", 'if (false)'],
  ['等舊輪的紅當成真的紅', F, 'if (onlySuiteRed)', 'if (false)'],
  ['補按過還是一直等', F, 'Number(run.run_attempt) === 1 && ', ''],
  ['不管內容,一律留著舊輪', C, 'return other ? ', 'return false ? '],
  ['不管 PR 就取消', C, ' || round.pr !== now.pr', ''],
  ['取消比較新的輪', C, 'if (!(Date.parse(round.createdAt) <= Date.parse(now.createdAt))) return null', ''],
  ['草稿的舊輪不取消', C, "if (round.draft === true) return '更早那一輪是草稿,不能沿用'", ''],
  ['main 前進過不取消', C, "if (round.base !== now.base) return 'main 前進過,不能沿用'", ''],
  ['前面還在跑就按', C, "if (earlier.some((r) => r.status !== 'completed')) return null", ''],
  ['舊輪紅也只重跑放行那一格', C, "'suite' : 'round'", "'suite' : 'suite'"],
  ['重跑過的舊輪當成沒重跑', C, "if (earlier.some((r) => Number(r.attempt) !== 1)) return 'round'", ''],
  ['別的紅也按', C, 'reallyRed(jobs) || ', ''],
  ['沒有略過也按', C, "!jobs.some((j) => j?.conclusion === 'skipped') || ", ''],
]
const copy = mkdtempSync(join(tmpdir(), 'round-hookup-broken-'))
for (const [index, [label, file, from, to]] of broken.entries()) {
  const text = readFileSync(join(ROOT, file), 'utf8')
  assert.equal(text.split(from).length, 2, `「${label}」要改的那段要剛好出現一次`)
  const base = join(copy, `${index}`)
  for (const dir of ['scripts/lib', 'scripts/tools']) {
    mkdirSync(join(base, dir), { recursive: true })
    for (const f of readdirSync(join(ROOT, dir)).filter((x) => x.endsWith('.mjs'))) if (`${dir}/${f}` !== file) writeFileSync(join(base, dir, f), readFileSync(join(ROOT, dir, f)))
  }
  symlinkSync(join(ROOT, 'node_modules'), join(base, 'node_modules'))
  writeFileSync(join(base, file), text.replace(from, () => to))
  const load = (f) => import(pathToFileURL(join(base, f)))
  const m = { ...await load(G), fullSuiteVerdict: selector.fullSuiteVerdict, classifyFullSuite: (await load(F)).classifyFullSuite, runCompanion: (await load(C)).runCompanion }
  const red = all(m)
  assert.ok(red.length, `弄壞「${label}」卻沒有任何一列變紅`)
  console.log(`✓ 弄壞「${label}」→ ${red.length} 列紅,例:${red[0].slice(0, 70)}`)
}
for (const d of [work, copy]) rmSync(d, { recursive: true, force: true })
console.log(`✓ ${broken.length} 條各弄壞一次都會紅`)
