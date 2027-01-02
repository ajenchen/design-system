#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#CI 環境與量具 「同一格只重跑一次,結果只寫註記;第二次綠不放行」
 * ci.yml 的某一格紅了 → 在另一台機器照原文只重跑那一格,兩次結果都留紀錄(BL-1560)。
 *
 *   npm run ci:rerun-cell -- --job=<job id> [--matrix=shard=3/19] --sha=<紅那一輪的 commit> --red-step=<第一個紅的步驟名稱> --record=<紀錄檔> [--controls=<清單或檔>] [--base=<main 那一顆>] [--setup]
 *
 * 照雲端的量法:步驟指令、步驟與 job 的 env、步驟 → job → workflow 的 shell 與工作目錄(ci-tail-keep-annotations,CI_CONTROL_SCOPE 由它加到指令上)都讀 ci.yml,不另抄一份。
 * 這支不改合併規則:第二次綠不放行任何東西,只是讓人不用等整輪跑完就知道要不要動手。
 * 同一個 commit 的同一格只重跑一次。量不出「跟雲端同一件事」的情形一律拒跑(認不得的 ${{ }}、缺加量清單、commit 不對、工作樹有改動、
 * 紅的那一步不在這裡會重跑的步驟裡,例如安裝依賴)。上游建置在這台失敗 = 沒量到(結束碼 2),不算這一格第二次紅。
 *
 *   node scripts/gates/static/ci-rerun-cell.mjs --watch
 *
 * 盯同一個 commit 的 CI 那一輪:哪一格紅了,不等整輪跑完,就在這台機器原樣重跑那一格,結果只寫註記。
 * 由 .github/workflows/ci-red-cell-watch.yml 在合併前那一輪旁邊跑(參數走環境變數)。結束碼恆 0:它不裁決任何東西,也不是必過檢查。
 * 為什麼第二次綠不放行(反例,0.1.0-beta.169):range-latest strict-2 的 command-highlight-gone 紅得像慢機時序、重跑多半會綠,
 * 實際是元件從 0.1.0-beta.168 就有的真錯。
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import yaml from 'js-yaml'

const CONTROLS = '${{ needs.ci-scope.outputs.controls }}'
/** 這台機器上本來就有、或只為了在雲端搬檔的步驟:依賴安裝(--setup 才跑)、建置成品的打包與放回(這裡直接就地建) */
const SKIP = { setup: /\bsetup:dependencies\b/, transfer: /browser-build-artifact\.mjs\s+--(pack|restore)=|reference-build-artifact\.mjs\s+--(pack|restore)=/ }

const BASE = '${{ github.event.pull_request.base.sha || github.event.before }}'
/** DataTable 基準對照那兩格才要的「要不要建基準成品」:重跑它們自己 = 要 */
const REFERENCE = /^\$\{\{ contains\(fromJSON\(needs\.ci-scope\.outputs\.run\), 'verify-browser-datatable-pinned'\) \|\| contains\(fromJSON\(needs\.ci-scope\.outputs\.run\), 'verify-browser-datatable-baseline'\) \}\}$/

/** ${{ matrix.* }}、加量清單、PR 的 base 換成值;其他任何運算式都不猜 */
function fill(text, { matrix, controls, base }) {
  return String(text).replace(/\$\{\{[^}]*\}\}/g, (expression) => {
    if (expression === CONTROLS) {
      if (controls === null) throw new Error('這一格雲端會多量(CI_CONTROL_SCOPE):要給 --controls(合併前那一輪 ci-scope 印的清單;真的沒有就給空字串 --controls=)')
      return controls
    }
    if (expression === BASE) {
      if (!base) throw new Error('這一格比對 PR 的 base:要給 --base=<main 那一顆>')
      return base
    }
    if (REFERENCE.test(expression)) return 'true'
    const key = /^\$\{\{\s*matrix\.([\w-]+)\s*\}\}$/.exec(expression)?.[1]
    if (key && key in matrix) return matrix[key]
    throw new Error(`認不得的運算式 ${expression}:本機重現不了這一格`)
  })
}

/** 步驟的 if:只認得 matrix / env 比較,前後可帶 always() / success() || failure();其他不猜。前面紅了就停,後面的步驟不用判(結果已經是紅) */
function wanted(condition, { matrix, env }) {
  if (condition === undefined) return true
  const text = String(condition).replace(/^\$\{\{|\}\}$/g, '').trim().replace(/^always\(\)\s*&&\s*|\s*&&\s*\(success\(\) \|\| failure\(\)\)$/g, '')
  if (text === 'always()' || text === 'success()') return true
  if (text === 'failure()') return false
  const [, scope, key, operator, value] = /^(matrix|env)\.([\w-]+)\s*(==|!=)\s*'([^']*)'$/.exec(text) ?? []
  const values = scope === 'matrix' ? matrix : env
  if (key && key in values) return (values[key] === value) === (operator === '==')
  throw new Error(`認不得的步驟條件「${text}」:本機重現不了這一格`)
}

/** 步驟自己寫的 → job 的 defaults.run → workflow 的 defaults.run(與雲端同一個順序;空字串 = 沒寫,往外找) */
const runSetting = (doc, job, step, key) => step[key] || job.defaults?.run?.[key] || doc.defaults?.run?.[key]
/** 只收帶 {0} 的寫法:雲端把 `bash` 這種名稱換成另一串旗標,照字面跑會變成一支空的 bash、什麼都沒跑也是綠 */
function runShell(shell = 'bash -eo pipefail {0}') {
  if (!shell.split(/\s+/).includes('{0}')) throw new Error(`shell「${shell}」沒有 {0},這裡不知道雲端實際怎麼跑,重現不了`)
  return shell
}

/** 要跑的步驟清單;建置類的上游 job(build-*-artifact)先就地跑一次 */
export function planCell(doc, { job, matrix = {}, controls = null, base = null, setup = false }) {
  const target = doc.jobs?.[job]
  if (!target) throw new Error(`ci.yml 沒有 job「${job}」`)
  const declared = target.strategy?.matrix ?? {}
  for (const [key, values] of Object.entries(declared)) {
    if (!Array.isArray(values)) throw new Error(`job「${job}」的 matrix.${key} 不是固定清單,本機重現不了`)
    if (!values.map(String).includes(matrix[key])) throw new Error(`--matrix 要給 ${key}=${values.join('|')}(紅的是哪一格就給哪一格)`)
  }
  const extra = Object.keys(matrix).filter((key) => !(key in declared))
  if (extra.length) throw new Error(`job「${job}」沒有 matrix ${extra.join('、')}`)
  // 只就地建這一格真的下載的成品;有的格 needs 建置只是為了排隊順序(BL-1538),跟著建只是白等
  const artifacts = (id, action) => (doc.jobs[id]?.steps ?? []).filter((s) => String(s.uses ?? '').startsWith(`actions/${action}-artifact@`)).map((s) => s.with?.name)
  const wantedArtifacts = artifacts(job, 'download')
  const needs = [target.needs ?? []].flat().filter((id) => /^build-.*artifact$/.test(id) && artifacts(id, 'upload').some((name) => wantedArtifacts.includes(name)))
  // 要下載的每一份都要有這裡會就地建的來源;少一份,紅的就會是「找不到成品」,不是雲端那件事
  const missing = wantedArtifacts.filter((name) => !needs.some((id) => artifacts(id, 'upload').includes(name)))
  if (missing.length) throw new Error(`job「${job}」要下載成品 ${missing.join('、')},這裡不會就地建,重現不了`)
  return [...needs, job].flatMap((id) => {
    const source = doc.jobs[id]
    if (source.container || source.services) throw new Error(`job「${id}」要容器或服務,本機重現不了`)
    const context = { matrix: id === job ? matrix : {}, controls, base }
    const fillAll = (values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, fill(v, context)]))
    return (source.steps ?? []).filter((s) => s.run && !SKIP.transfer.test(s.run) && (setup || !SKIP.setup.test(s.run)))
      .filter((s) => wanted(s.if, { matrix: context.matrix, env: fillAll({ ...doc.env, ...source.env }) }))
      .map((s) => ({
        job: id,
        name: s.name ? fill(s.name, context) : `Run ${s.run.split('\n')[0]}`,
        cwd: runSetting(doc, source, s, 'working-directory') || '.',
        shell: runShell(runSetting(doc, source, s, 'shell') || undefined),
        run: fill(s.run, context),
        env: fillAll({ ...doc.env, ...source.env, ...s.env }),
      }))
  })
}

export function runCell(steps, { root, env = process.env, print = console.log }) {
  const work = mkdtempSync(join(tmpdir(), 'ci-rerun-cell-'))
  for (const [index, step] of steps.entries()) {
    const file = join(work, `${index}.sh`)
    writeFileSync(file, step.run)
    print(`── ${step.job} › ${step.name}`)
    // 相對路徑的 shell 腳本照雲端從 repo 根解析(步驟有 working-directory 時 ci.yml 自己往上退)
    const [command, ...args] = step.shell.split(/\s+/).map((word) => (word === '{0}' ? file : word))
    const r = spawnSync(command, args, { cwd: join(root, step.cwd), env: { ...env, CI: 'true', RUNNER_TEMP: work, ...step.env }, stdio: 'inherit' })
    if (r.status !== 0) return { status: r.status ?? 1, failedStep: step.name, failedJob: step.job }
  }
  return { status: 0, failedStep: null, failedJob: null }
}

const git = (root, ...args) => {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} 失敗:${r.stderr.trim()}`)
  return r.stdout.trim()
}

function main(argv) {
  const options = { matrix: {}, controls: null, setup: false, root: process.cwd() }
  for (const arg of argv) {
    const [, key, value] = /^--([\w-]+)(?:=(.*))?$/s.exec(arg) ?? []
    if (key === 'setup') options.setup = true
    else if (key === 'matrix' && value) options.matrix = Object.fromEntries(value.split(',').map((pair) => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]))
    else if (key === 'controls') options.controls = value && existsSync(value) ? readFileSync(value, 'utf8').trim() : (value ?? '')
    else if (['job', 'sha', 'record', 'root', 'base', 'red-step'].includes(key) && value) options[key] = value
    else throw new Error(`不認得的參數 ${arg}`)
  }
  for (const key of ['job', 'sha', 'red-step', 'record']) if (!options[key]) throw new Error(`要給 --${key}`)
  const root = resolve(options.root)
  const head = git(root, 'rev-parse', 'HEAD')
  if (git(root, 'rev-parse', `${options.sha}^{commit}`) !== head) throw new Error(`工作樹在 ${head.slice(0, 9)},不是紅那一輪的 ${options.sha}`)
  if (git(root, 'status', '--porcelain', '--untracked-files=no')) throw new Error('工作樹有沒提交的改動,量的不是那一顆')
  const record = resolve(options.record)
  const earlier = existsSync(record) ? readFileSync(record, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []
  const same = (e) => e.sha === head && e.job === options.job && JSON.stringify(e.matrix) === JSON.stringify(options.matrix)
  if (earlier.some(same)) throw new Error('這一格在這個 commit 上已經重跑過一次,不再重跑(紀錄檔裡看結果)')
  const steps = planCell(yaml.load(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')), options)
  if (!steps.some((step) => step.job === options.job && step.name === options['red-step'])) throw new Error(`紅的是「${options['red-step']}」,這一步在這裡不會重跑(安裝、搬檔、uses),重跑其餘的步驟說不出它還會不會紅`)
  const entry = { sha: head, job: options.job, matrix: options.matrix, controls: options.controls, host: hostname(), startedAt: new Date().toISOString() }
  // 開跑就記:中途被砍掉也算用掉這一次,紀錄上看得到沒有結果
  appendFileSync(record, `${JSON.stringify({ ...entry, result: 'started' })}\n`)
  const { status, failedStep, failedJob } = runCell(steps, { root })
  const result = status === 0 ? 'green' : failedJob === options.job ? 'red' : 'not-measured'
  appendFileSync(record, `${JSON.stringify({ ...entry, result, status, failedStep, seconds: Math.round((Date.now() - Date.parse(entry.startedAt)) / 1000) })}\n`)
  if (result === 'not-measured') throw new Error(`上游 ${failedJob} › ${failedStep} 在這台失敗(結束碼 ${status}),這一格一步都沒跑到`)
  console.log(result === 'red'
    ? `\n✗ 第二次也紅(${options.job} › ${failedStep},結束碼 ${status}):兩次都紅,當真的去修`
    : '\n第二次綠(第一次紅):兩次結果都留在紀錄檔。這不放行任何東西 —— 合併規則沒變,整輪跑完仍要重跑紅掉的那一格')
  return status === 0 ? 0 : 1
}

// ── 盯整輪(--watch) ──

/** 一台機器最多重量幾格:一次紅一大片 = 不是偶發,量下去只是佔機器 */
export const MAX_CELLS = 5

/** Actions 上顯示的 job 名稱 → 是 ci.yml 的哪一格(job id + matrix 值) */
export function cellNames(doc) {
  const names = new Map()
  for (const [id, job] of Object.entries(doc.jobs)) {
    const combos = Object.entries(job.strategy?.matrix ?? {}).reduce(
      (all, [key, values]) => (Array.isArray(values) ? all.flatMap((c) => values.map((v) => ({ ...c, [key]: String(v) }))) : all), [{}])
    for (const matrix of combos) {
      const template = String(job.name ?? id)
      const filled = template.replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_, key) => matrix[key])
      const values = Object.values(matrix)
      names.set(filled === template && values.length ? `${template} (${values.join(', ')})` : filled, { job: id, matrix })
    }
  }
  return names
}

/** 這一次看到的 job 清單裡,還沒處理過的紅格 */
export const newReds = (jobs, names, seen) => jobs
  .filter((j) => j.status === 'completed' && j.conclusion === 'failure' && !seen.has(j.name))
  .map((j) => ({ name: j.name, cell: names.get(j.name) ?? null, step: (j.steps ?? []).find((s) => s.conclusion === 'failure')?.name ?? null }))

export const verdictOf = (status) => (status === 0 ? '第二次綠(第一次紅):只是記下來,合併規則沒變' : status === 1 ? '第二次也紅' : '量不了(重現不了同一件事,原因見這一步的輸出)')

export async function watch({ findRun, listJobs, measure, names, note, sleep, deadline, now = Date.now }) {
  const seen = new Set()
  let run = null
  let measured = 0
  let unread = false
  while (now() < deadline) {
    // 讀不到時沿用上一次認得的那一輪
    run = await findRun(run?.id) ?? run
    // null = 這次沒讀到,不是「沒有紅」:整輪剛好結束也要再讀,讀到了才收工
    const jobs = run ? await listJobs(run.id) : null
    unread = run !== null && jobs === null
    if (jobs) {
      for (const red of newReds(jobs, names, seen)) {
        seen.add(red.name)
        // 彙整格(Verify、Full suite)跟著別格紅,不是量測
        if (!red.cell || ['verify', 'full-suite'].includes(red.cell.job)) continue
        if (measured >= MAX_CELLS) { note(red.name, `沒有重量:這一輪已經量了 ${MAX_CELLS} 格`); continue }
        // 一格一格同步量,一輪最多五格:每格開始前都看時限,不然會量到整台被砍,後面的註記全沒了
        if (now() >= deadline) { note(red.name, '沒有重量:時間不夠'); continue }
        measured += 1
        // 沒有紅的步驟(機器掉線、整格逾時)= 不知道要重量什麼
        note(red.name, red.step ? `${verdictOf(await measure(red.cell, red.step))}(紅在「${red.step}」)` : '量不了(雲端沒有寫是哪一步紅)')
      }
      if (run.status === 'completed') return { seen: seen.size, measured, read: true }
    }
    await sleep()
  }
  note('整輪', unread ? '沒讀到:到時限仍讀不到 job 清單,紅了幾格不知道'
    : run ? '盯到時限還沒跑完,之後紅的沒有重量' : '沒讀到:到時限仍找不到這一輪,紅了幾格不知道')
  return { seen: seen.size, measured, read: false }
}

/**
 * 兩個讀取。讀不到就下一次再讀(盯的人不能因為 API 一次沒回就收工),而且回 null、不回空清單:
 * 空清單會被讀成「沒有紅」。
 * ownRun = 盯的這一輪自己的編號。同一個 commit 可能有好幾輪(草稿時一輪、轉正式又一輪):比自己早建立的是上一輪,不拿 ——
 * 新的那一輪還沒列出來時拿到舊的,會看到「已經結束」就收工。同一個事件開的兩支流程實測差 0 到 1 秒(2026-12-31 讀 147 對),
 * 同一個 commit 的前後兩輪最近只差 5 秒,所以只容許 2 秒。
 */
export const SAME_EVENT_MS = 2_000
export function readers(api, head, ownRun, log = console.log) {
  const soft = (read) => async (...args) => { try { return await read(...args) } catch (error) { log(`· 這次沒讀到:${error.message}`); return null } }
  return {
    findRun: soft(async (id) => {
      if (id) return api(`actions/runs/${id}`)
      const since = Date.parse((await api(`actions/runs/${ownRun}`)).created_at) - SAME_EVENT_MS
      if (!Number.isFinite(since)) throw new Error(`讀不到自己這一輪(${ownRun})的建立時間`)
      const { workflow_runs: runs } = await api(`actions/workflows/ci.yml/runs?head_sha=${head}&event=pull_request&per_page=10`)
      return runs.find((run) => Date.parse(run.created_at) >= since) ?? null
    }),
    listJobs: soft(async (id) => {
      const all = []
      for (let page = 1; ; page++) {
        const { jobs, total_count: total } = await api(`actions/runs/${id}/jobs?per_page=100&page=${page}`)
        all.push(...jobs)
        if (!jobs.length || all.length >= total) return all
      }
    }),
  }
}

/** 雲端的量測格拿不到 token,重量的也不給 */
export const withoutToken = ({ GITHUB_TOKEN: _, GH_TOKEN: __, ...env }) => env

async function watchMain() {
  const { GITHUB_REPOSITORY: repo, GITHUB_TOKEN: token, GITHUB_RUN_ID: ownRun, HEAD_SHA: head, CONTROLS_FILE, BASE_SHA: base, GITHUB_STEP_SUMMARY: summary, RECORD_FILE: record = 'tmp/ci-rerun-cell.jsonl' } = process.env
  const api = async (path) => {
    const r = await fetch(`https://api.github.com/repos/${repo}/${path}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } })
    if (!r.ok) throw new Error(`GitHub ${r.status} ${path}`)
    return r.json()
  }
  const { findRun, listJobs } = readers(api, head, ownRun)
  const checkout = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim()
  const measure = ({ job, matrix }, step) => {
    const args = [`--job=${job}`, `--red-step=${step}`, `--sha=${checkout}`, `--record=${record}`, `--controls=${CONTROLS_FILE}`, `--base=${base}`]
    if (Object.keys(matrix).length) args.push(`--matrix=${Object.entries(matrix).map(([k, v]) => `${k}=${v}`).join(',')}`)
    return spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], { stdio: 'inherit', env: withoutToken(process.env) }).status ?? 2
  }
  const note = (name, verdict) => {
    console.log(`::warning title=紅格重量::${name}:${verdict}`)
    if (summary) appendFileSync(summary, `- ${name}:${verdict}\n`)
  }
  const names = cellNames(yaml.load(readFileSync('.github/workflows/ci.yml', 'utf8')))
  const done = await watch({ findRun, listJobs, measure, names, note, sleep: () => new Promise((r) => setTimeout(r, 30_000)), deadline: Date.now() + 100 * 60_000 })
  console.log(done.read ? `✓ 盯完:紅 ${done.seen} 格、重量 ${done.measured} 格` : `· 沒盯完(原因見上面的註記):看到紅 ${done.seen} 格、重量 ${done.measured} 格`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === '--watch') await watchMain()
  else try {
    process.exit(main(process.argv.slice(2)))
  } catch (error) {
    console.error(`✗ ci-rerun-cell 沒有量:${error.message}`)
    process.exit(2)
  }
}
