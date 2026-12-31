#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#CI 環境與量具 「同一格只重量一次,結果只寫註記;第二次綠不放行」
 * 盯同一個 commit 的 CI 那一輪:哪一格紅了,不等整輪跑完,就在這台機器原樣重跑那一格(ci-rerun-cell),結果只寫註記(BL-1560)。
 * 由 .github/workflows/ci-red-cell-watch.yml 在合併前那一輪旁邊跑。結束碼恆 0:它不裁決任何東西,也不是必過檢查。
 *
 * 為什麼第二次綠不放行(反例,0.1.0-beta.169):range-latest strict-2 的 command-highlight-gone 紅得像慢機時序、重跑多半會綠,
 * 實際是元件從 0.1.0-beta.168 就有的真錯。
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import yaml from 'js-yaml'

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

async function main() {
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
    return spawnSync(process.execPath, ['scripts/tools/ci-rerun-cell.mjs', ...args], { stdio: 'inherit', env: withoutToken(process.env) }).status ?? 2
  }
  const note = (name, verdict) => {
    console.log(`::warning title=紅格重量::${name}:${verdict}`)
    if (summary) appendFileSync(summary, `- ${name}:${verdict}\n`)
  }
  const names = cellNames(yaml.load(readFileSync('.github/workflows/ci.yml', 'utf8')))
  const done = await watch({ findRun, listJobs, measure, names, note, sleep: () => new Promise((r) => setTimeout(r, 30_000)), deadline: Date.now() + 100 * 60_000 })
  console.log(done.read ? `✓ 盯完:紅 ${done.seen} 格、重量 ${done.measured} 格` : `· 沒盯完(原因見上面的註記):看到紅 ${done.seen} 格、重量 ${done.measured} 格`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main()
