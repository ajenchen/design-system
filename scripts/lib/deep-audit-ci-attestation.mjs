// 深度稽核讀「同一個 commit 的 PR CI 結果」(BL-279 第 4 點:確定性的檢查進 PR CI,技能讀同 commit 的 CI 結果、不重跑)。
// 規則唯一住處 = packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md「觸發層級」兩條補充第 1 條;
// 本檔只做三件事:(1) 從 ci.yml 算出深度稽核計畫裡每條指令在 CI 哪一個 job / step 跑(純函式);(2) 判一次 CI 執行能不能替那一維作證
//(純函式,判定表在 scripts/test-deep-audit-ci-attestation.mjs);(3) 以注入的唯讀 GET 讀 GitHub。
// 誰呼叫:scripts/run-deterministic-deep-audit.mjs --from-ci(寫收據)、scripts/verify-deep-audit-coverage.mjs(驗收據)。
//
// 接受規則(全部成立才接受;任一不成立 = 不接受,改在本機 --execute 跑,不是「當成過了」):
//   1. CI 執行的 head_sha 與稽核快照的 HEAD 逐字相同(40 碼);稽核時工作樹必須乾淨(含未追蹤檔),否則 CI 驗的不是稽核的內容。
//   2. workflow 是 release-workflow.json 的 PR CI 檔、repository 是同一份的 automation.repository。
//   3. 執行已完成、結論 success。
//   4. 那一維的每一條指令都在 ci.yml 找得到(逐字相同,或 package.json 別名展開後逐字相同;而且那個 step 的 working-directory
//      等於計畫指令的 cwd —— 根目錄的 build 不得被 apps/template 底下的同名 build 冒充,2026-12-07 規格核對 gates#2);每一個跑它的 job(matrix 每一格)
//      都有讀回、結論 success,而且那個 step 讀回的結論是 success —— skipped 不算(路徑篩選跳過的 job 等於沒驗)。
//   5. job 清單讀不完整(total_count 對不上)、篩選沒生效(回來的 head_sha 不對)→ 量不到,不接受(M37 第八種形狀)。

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { ciSteps } from '../ci-steps-for-changes.mjs'

const norm = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
const GIT_OID = /^[0-9a-f]{40}$/
const NPM_RUN = /^npm run(?: --silent)? ([A-Za-z0-9:_.-]+)$/

/** 一行指令的等價寫法:本身 + npm 別名的兩個方向(`npm run x` ↔ x 的內容)。純函式。 */
function equivalentForms(line, packageScripts) {
  const forms = new Set([norm(line)])
  const alias = NPM_RUN.exec(norm(line))
  if (alias && typeof packageScripts?.[alias[1]] === 'string') forms.add(norm(packageScripts[alias[1]]))
  return forms
}

/**
 * 計畫裡每條指令 → CI 裡跑它的 step 清單 [{ job, jobName, matrix, step }]。找不到 = 空陣列(那條指令不能由 CI 作證)。
 * steps = scripts/ci-steps-for-changes.mjs 的 ciSteps(ci.yml);packageScripts = package.json scripts。純函式。
 */
export function mapPlanCommandsToCiSteps({ commands, steps, packageScripts }) {
  const out = new Map()
  const directoryKey = (directory) => norm(directory || '.').replace(/^\.\/+/, '').replace(/\/+$/, '') || '.'
  const sameDirectory = (stepDirectory, commandDirectory) => directoryKey(stepDirectory) === directoryKey(commandDirectory)
  for (const command of commands) {
    const wanted = equivalentForms(command.argv.join(' '), packageScripts)
    const hits = []
    for (const step of steps) {
      if (!sameDirectory(step.workingDirectory, command.cwd)) continue
      const matches = step.commands.some((line) => {
        const forms = equivalentForms(line, packageScripts)
        return [...forms].some((form) => wanted.has(form))
      })
      if (matches) hits.push({ job: step.job, jobName: step.jobName, matrix: Boolean(step.matrix), step: step.step })
    }
    out.set(command.id, hits)
  }
  return out
}

/** 一維能不能由 CI 作證:每條指令都至少有一個 CI step。純函式。 */
export function ciAttestableDimension(dimension, mapping) {
  const missing = dimension.commandIds.filter((id) => !(mapping.get(id)?.length))
  return { attestable: missing.length === 0, missing }
}

/** 讀回的 job 是不是 ci.yml 那個 job 的執行(matrix 的格子名是「名字 (值, …)」)。純函式。 */
const jobInstanceOf = (jobName, matrix) => (observed) => observed.name === jobName || (matrix && observed.name.startsWith(`${jobName} (`))

/**
 * 判一次 CI 執行能不能替一維作證。run = workflow run 讀回;jobs = 那次執行的 job 讀回(含 steps);head = 稽核快照 HEAD。
 * 回傳 { ok: true, steps } 或 { ok: false, reasons }。純函式。
 */
export function judgeCiAttestation({ dimension, mapping, run, jobs, jobsComplete, head, tree = null, workflowFile, repository }) {
  const reasons = []
  if (!run) return { ok: false, reasons: ['讀不到 CI 執行'] }
  if (!GIT_OID.test(String(head))) reasons.push(`稽核的 HEAD 不是 40 碼 commit:${head}`)
  if (run.head_sha !== head) reasons.push(`CI 執行的 head_sha ${run.head_sha} 不是稽核的 HEAD ${head}`)
  if (tree && run.head_commit?.tree_id && run.head_commit.tree_id !== tree) reasons.push(`CI 執行的 tree ${run.head_commit.tree_id} 不是稽核的 tree ${tree}`)
  if (!String(run.path ?? '').endsWith(`/${workflowFile}`) && run.path !== `.github/workflows/${workflowFile}`) reasons.push(`workflow 是 ${run.path},不是 ${workflowFile}`)
  if (run.repository?.full_name && run.repository.full_name !== repository) reasons.push(`repository 是 ${run.repository.full_name},不是 ${repository}`)
  if (run.status !== 'completed' || run.conclusion !== 'success') reasons.push(`CI 執行 ${run.status}/${run.conclusion},不是 completed/success`)
  if (!jobsComplete) reasons.push('job 清單讀不完整 —— 量不到,不接受')
  const attested = []
  for (const commandId of dimension.commandIds) {
    const places = mapping.get(commandId) ?? []
    if (!places.length) { reasons.push(`${commandId}:ci.yml 沒有這條指令`); continue }
    for (const place of places) {
      const instances = (jobs ?? []).filter(jobInstanceOf(place.jobName, place.matrix))
      if (!instances.length) { reasons.push(`${commandId}:讀回的 job 裡沒有「${place.jobName}」`); continue }
      for (const instance of instances) {
        const step = (instance.steps ?? []).find((item) => item.name === place.step)
        if (instance.conclusion !== 'success') reasons.push(`${commandId}:job「${instance.name}」結論 ${instance.conclusion}`)
        else if (!step) reasons.push(`${commandId}:job「${instance.name}」讀回沒有 step「${place.step}」`)
        else if (step.conclusion !== 'success') reasons.push(`${commandId}:job「${instance.name}」的 step「${place.step}」結論 ${step.conclusion}`)
        else attested.push({ commandId, job: place.job, jobName: instance.name, jobId: instance.id, step: place.step, conclusion: 'success' })
      }
    }
  }
  return reasons.length ? { ok: false, reasons } : { ok: true, steps: attested }
}

/**
 * 讀 head 的最新一次 PR CI 執行與它的 job。ghGet(path) → 解析後的 JSON(唯讀 GET,path 相對 repos/<repository>/)。
 * 回傳 { run, jobs, jobsComplete } 或 { error }。篩選沒生效(回來的不是這個 head)= error。
 */
export async function readCiRunForHead({ ghGet, workflowFile, head }) {
  const runs = await ghGet(`actions/workflows/${workflowFile}/runs?head_sha=${head}&per_page=20`)
  const list = Array.isArray(runs?.workflow_runs) ? runs.workflow_runs : null
  if (!list) return { error: '讀不到 workflow runs' }
  if (list.some((item) => item.head_sha !== head)) return { error: 'head_sha 篩選沒生效(回來的執行不是這個 commit)' }
  if (!list.length) return { error: `這個 commit(${head})沒有 ${workflowFile} 的執行` }
  const run = [...list].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || (b.run_attempt ?? 0) - (a.run_attempt ?? 0))[0]
  const jobs = []
  let total = null
  for (let page = 1; page <= 10; page += 1) {
    const response = await ghGet(`actions/runs/${run.id}/jobs?filter=latest&per_page=100&page=${page}`)
    if (!Array.isArray(response?.jobs)) return { error: `讀不到執行 ${run.id} 的 job` }
    total = response.total_count
    jobs.push(...response.jobs)
    if (jobs.length >= total || !response.jobs.length) break
  }
  return { run, jobs, jobsComplete: Number.isInteger(total) && jobs.length === total }
}

/**
 * 讀 repo 裡的 ci.yml / package.json / release-workflow.json,回傳 { steps, packageScripts, workflowFile, repository }。
 * 稽核快照的 HEAD 與工作樹相同時(--from-ci 會先擋髒工作樹),這份 ci.yml 就是那次 CI 跑的那一份。
 */
export function loadCiAttestationContext(repoRoot) {
  const automation = JSON.parse(readFileSync(resolve(repoRoot, 'infra/governance/release-workflow.json'), 'utf8')).automation
  const workflowFile = automation.ciWorkflow.file
  const yaml = createRequire(resolve(repoRoot, 'package.json'))('yaml')
  const steps = ciSteps(yaml.parse(readFileSync(resolve(repoRoot, '.github/workflows', workflowFile), 'utf8')))
  const packageScripts = JSON.parse(readFileSync(resolve(repoRoot, 'package.json'), 'utf8')).scripts ?? {}
  return { steps, packageScripts, workflowFile, repository: automation.repository }
}
