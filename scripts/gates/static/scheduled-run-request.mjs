#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「想得出任何一種情境,就是代理,換成直接量那個性質。」 sha:9b2e8a1a6b26
 * @gate-contract
 *   保證: 排程監看(SCHEDULED_RUN_WORKFLOWS 每一支)的 push 觸發只在「這支 workflow 自己的請求檔還在、形狀合格、而且 branch 欄就是
 *        這次被推上去的分支」時才跑;請求檔已刪、或寫的是別條分支 → 閘輸出 run=false、結束碼 0(略過,不紅);形狀不合格、在 main、
 *        GITHUB_REF 與 GITHUB_REF_NAME 對不上、不是分支推送 → 指名哪一欄、exit 1、GITHUB_OUTPUT 不寫
 *   紅: --selftest 逐面餵壞形狀(多一個鍵 / 少一個鍵 / branch 是 main、refs/heads/…、帶空白或 .. 或換行 / reason 空白或帶換行 /
 *       requestedAt 沒時區 / 不是 JSON / 最外層是陣列 / schemaVersion 不是 1)任一面被放行就 throw;閘的兩面(分支不符 / 已刪除 → 略過;
 *       形狀不合格(含「形狀不合格又分支不符」不得被當成略過吞掉)/ 在 main / ref 對不上 / tag 推送 → 紅)任一面判錯就 throw;
 *       不在名單裡的 workflow(打錯名字)→ 用法錯 exit 2,不猜
 *   綠: 合格請求 + 分支相符 → run=true;純函式,不讀時間、不碰網路(--write 除外:它讀 git 目前分支與現在時間,只寫請求檔)
 *
 * 排程監看在分支上、合併前就跑的請求檔(2026-12-19,0.1.0-beta.168 sched 包;BL-055 / BL-212,goal-coverage.json 缺口 G-17)。
 *
 * 為什麼:governance-harnesses / a11y-and-size / focus-deep-gates / packaging-canary 原本只有排程與手動按鈕兩種觸發 —— 治理 token
 * 沒有 Actions 寫入權(按鈕 403),排程只在 main 上跑;於是一個版本的改動要**合併之後**等到下一次排程才知道紅不紅,
 * 紅了也常常沒人讀(BL-055:08-11 之後夜間沒全綠過;BL-212:visual-regression 12-16 紅在哪幾張圖沒人讀)。
 * 做法照 visual-regression.yml 已在用的那條路(scripts/gates/static/visual-rebake-request.mjs):push 事件跑的是**被推上去那個 commit
 * 自己的** workflow 檔,所以在非 main 分支上改這支 workflow 的請求檔並推上去,就用該分支自己的 workflow 跑一整輪排程那一套。
 * 合併後要立刻讀回(不等下一次排程):每支另聽 repository_dispatch,事件型別 = dispatchTypeOf(檔名)(只要 contents 寫入權,
 * POST /repos/<owner>/<repo>/dispatches {"event_type":"<型別>"};跑的是預設分支那一份 workflow 與它的 HEAD)。
 *
 * 「這次推送改到請求檔」**不是**「這是給這條分支的請求」(M37,同 visual-rebake-request.mjs 檔頭):請求檔被合併或 rebase 帶進別條
 * 分支、或 GitHub 對超過 1,000 個 commit / 差異逾時的推送一律觸發(不看 paths)時,那次推送也會觸發。所以 push 觸發只是「可能有請求」,
 * 真正的判定在每支 workflow 的輕量 job `request-gate`(本檔 --gate):請求檔寫明 branch,必須等於這次推送的分支(GITHUB_REF_NAME)
 * 才跑;檔案已刪 / 分支不符 = 略過、不紅;形狀不合格 = 紅。交接在合併前最後一個 commit 刪掉請求檔(閘略過),main 上不殘留。
 * 一支 workflow 一個請求檔(路徑 = requestPathOf(檔名) = .github/scheduled-run-request-<檔名去掉 .yml>.json,住 workflow 那一區):只想重跑其中一支時只改那一個檔,其他 workflow 根本不會被觸發。
 *
 * release:status 的排程監看(scripts/tools/release-orchestrator.mjs readScheduledMonitors)讀 event=schedule 的 run,加上本檔名單裡
 * 合併後在 main 上 repository_dispatch 的 run(BL-746:同一份 workflow、同一個 HEAD,綠了就不必等下一次 cron 才歸零);
 * 分支上 push 觸發的 run 不混進「連續幾次排程沒綠」的計數。
 *
 * 請求檔欄位封閉:
 *   schemaVersion   1
 *   branch          要跑的分支短名(= 推送時的 GITHUB_REF_NAME);不收 main、refs/ 開頭(判法與 visual-rebake-request.mjs 的 validBranchName 同一支)。
 *                   用 --write 寫(讀 `git branch --show-current`),不要手打(M32)
 *   reason          一行人話,為什麼要在這條分支上跑
 *   requestedAt     帶時區的 ISO 時間。每次請求換一個時間,檔案內容才會變、推送才會觸發
 *
 * 用法:
 *   node scripts/gates/static/scheduled-run-request.mjs --gate --workflow <檔名> --github-output "$GITHUB_OUTPUT"  (request-gate job,push 事件)
 *   node scripts/gates/static/scheduled-run-request.mjs --check --workflow <檔名> [--expect-branch <分支名>]      (只驗,不寫)
 *   node scripts/gates/static/scheduled-run-request.mjs --write --workflow <檔名> [--workflow <檔名> …] --reason <一行人話>
 *   node scripts/gates/static/scheduled-run-request.mjs --selftest
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pushedBranch, validBranchName } from './visual-rebake-request.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
// 請求檔住 .github/ 第一層(workflow 的觸發輸入,與 workflow 同一區;infra/governance 是 control-plane 正本區,收檔要進 canonical manifest)
export const SCHEDULED_RUN_REQUEST_PREFIX = '.github/scheduled-run-request-'
/** 有「分支上 push 請求 + 合併後 repository_dispatch」兩種觸發的排程 workflow(封閉;ci-workflow-scope.test.mjs 雙向斷言:名單 ↔ workflow 實際的觸發與閘 job) */
export const SCHEDULED_RUN_WORKFLOWS = Object.freeze(['a11y-and-size.yml', 'focus-deep-gates.yml', 'governance-harnesses.yml', 'packaging-canary.yml'])
export const SCHEDULED_RUN_REQUEST_KEYS = Object.freeze(['branch', 'reason', 'requestedAt', 'schemaVersion'])
export const REQUEST_GATE_JOB = 'request-gate'
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/
// @value-role: output-cap — reason 是給人看的一行說明,上限只防整段貼進來;與 visual-rebake-request.mjs 的 REASON_MAX 同值
const REASON_MAX = 300

const stemOf = (workflow) => workflow.replace(/\.ya?ml$/, '')
/** 這支 workflow 的請求檔路徑(repo 相對) */
export function requestPathOf(workflow) {
  if (!SCHEDULED_RUN_WORKFLOWS.includes(workflow)) throw new Error(`${workflow} 不在 SCHEDULED_RUN_WORKFLOWS(${SCHEDULED_RUN_WORKFLOWS.join(', ')})`)
  return `${SCHEDULED_RUN_REQUEST_PREFIX}${stemOf(workflow)}.json`
}
/** 這支 workflow 的 repository_dispatch 事件型別(合併後立刻讀回用;與 visual-regression.yml 的 visual-regression-run 同一種命名) */
export function dispatchTypeOf(workflow) {
  if (!SCHEDULED_RUN_WORKFLOWS.includes(workflow)) throw new Error(`${workflow} 不在 SCHEDULED_RUN_WORKFLOWS(${SCHEDULED_RUN_WORKFLOWS.join(', ')})`)
  return `${stemOf(workflow)}-run`
}

/** 純函式:請求檔文字 → { ok, request } 或 { ok:false, errors } */
export function parseScheduledRunRequest(text) {
  let value
  try { value = JSON.parse(text) } catch (error) { return { ok: false, errors: [`不是合法 JSON:${error.message}`] } }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, errors: ['最外層必須是物件'] }
  const errors = []
  const keys = Object.keys(value).sort()
  const extra = keys.filter((key) => !SCHEDULED_RUN_REQUEST_KEYS.includes(key))
  const missing = SCHEDULED_RUN_REQUEST_KEYS.filter((key) => !keys.includes(key))
  if (extra.length) errors.push(`不認得的欄位:${extra.join(', ')}(欄位封閉:${SCHEDULED_RUN_REQUEST_KEYS.join(', ')})`)
  if (missing.length) errors.push(`缺欄位:${missing.join(', ')}`)
  if (value.schemaVersion !== 1) errors.push('schemaVersion 必須是 1')
  if ('branch' in value && !validBranchName(value.branch)) {
    errors.push('branch 必須是要跑的分支短名(= 推送時的 GITHUB_REF_NAME,例 pkg/b168-sched);不收 main、refs/ 開頭、空白、.. 或其他 git 不收的形狀')
  }
  const reason = value.reason
  if (typeof reason !== 'string' || reason.trim().length < 4 || reason.length > REASON_MAX || /\p{Cc}/u.test(reason)) {
    errors.push(`reason 必須是一行人話(4–${REASON_MAX} 字、不含換行或控制字元)`)
  }
  const at = value.requestedAt
  if (typeof at !== 'string' || !ISO_WITH_ZONE.test(at) || !Number.isFinite(Date.parse(at))) {
    errors.push('requestedAt 必須是帶時區的 ISO 時間(例 2026-12-19T11:30:00+08:00)')
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, request: { schemaVersion: 1, branch: value.branch, reason, requestedAt: at } }
}

/** 讀檔 + 判定;檔案不在 = { ok:false, missing:true }(要不要紅由呼叫端決定:閘略過) */
export function readScheduledRunRequest(path) {
  if (!existsSync(path)) return { ok: false, missing: true, errors: [`請求檔不在:${path}(刪除不是請求)`] }
  return parseScheduledRunRequest(readFileSync(path, 'utf8'))
}

/**
 * 閘(request-gate job)的判定,純函式(與 visual-rebake-request.mjs 的 decideRebakeGate 同一套四格):
 *   請求檔不在(已刪)→ 略過(run=false、不紅);形狀不合格 → 紅(先於分支比對:壞的請求要被看見);
 *   branch ≠ 這次推送的分支 → 略過;branch = 這次推送的分支 → 跑。
 * 回傳 { ok:true, run, reason, request? } 或 { ok:false, errors }。
 */
export function decideScheduledRunGate({ result, ref, refName }) {
  if (ref === 'refs/heads/main') return { ok: false, errors: ['main 不收排程請求(push 觸發只給非 main 分支;main 上的排程照 cron 跑,合併後要立刻讀回用 repository_dispatch)'] }
  const pushed = pushedBranch({ ref, refName })
  if (!pushed.ok) return { ok: false, errors: [pushed.error] }
  if (result.missing) return { ok: true, run: false, reason: '請求檔不在(已刪除)—— 刪除不是請求,略過' }
  if (!result.ok) return { ok: false, errors: result.errors }
  if (result.request.branch !== pushed.refName) {
    return { ok: true, run: false, reason: `請求寫的是 ${result.request.branch},這次推送的是 ${pushed.refName} —— 不是給這條分支的請求,略過`, request: result.request }
  }
  return { ok: true, run: true, reason: `請求寫的分支 = 這次推送的分支(${pushed.refName})`, request: result.request }
}

function selftest() {
  const good = { schemaVersion: 1, branch: 'pkg/b168-sched', reason: '在整合鏈 head 上跑一輪夜間 harness', requestedAt: '2026-12-19T11:30:00+08:00' }
  const text = (patch) => JSON.stringify({ ...good, ...patch })
  const accepted = [['基本形狀', text({})], ['UTC 時間', text({ requestedAt: '2026-12-19T03:30:00Z' })], ['帶秒以下', text({ requestedAt: '2026-12-19T03:30:00.123Z' })]]
  for (const [why, input] of accepted) {
    const got = parseScheduledRunRequest(input)
    if (!got.ok) throw new Error(`selftest:${why} 應放行,得到 ${got.errors.join(' / ')}`)
  }
  const { reason: _omitReason, ...withoutReason } = good
  const rejected = [
    ['多一個鍵', text({ workflows: ['governance-harnesses.yml'] }), /不認得的欄位/],
    ['少一個鍵', JSON.stringify(withoutReason), /缺欄位:reason/],
    ['schemaVersion 不是 1', text({ schemaVersion: 2 }), /schemaVersion/],
    ['branch 是 main', text({ branch: 'main' }), /branch/],
    ['branch 寫成完整 ref', text({ branch: 'refs/heads/pkg/b168-sched' }), /branch/],
    ['branch 帶空白', text({ branch: 'pkg b168' }), /branch/],
    ['branch 含 ..', text({ branch: 'pkg/../main' }), /branch/],
    ['branch 帶換行(會在 GITHUB_OUTPUT 多長一行)', text({ branch: 'pkg/x\nrun=true' }), /branch/],
    ['reason 空白', text({ reason: '   ' }), /reason/],
    ['reason 帶換行', text({ reason: '第一行\n第二行' }), /reason/],
    ['requestedAt 沒有時區', text({ requestedAt: '2026-12-19T11:30:00' }), /requestedAt/],
    ['不是 JSON', '{"schemaVersion":1,', /合法 JSON/],
    ['最外層是陣列', '[]', /物件/],
  ]
  for (const [why, input, pattern] of rejected) {
    const got = parseScheduledRunRequest(input)
    if (got.ok) throw new Error(`selftest:${why} 應拒絕,卻放行了`)
    if (!pattern.test(got.errors.join(' / '))) throw new Error(`selftest:${why} 錯誤訊息沒指名:${got.errors.join(' / ')}`)
  }
  const gone = readScheduledRunRequest('/nonexistent/scheduled-run-request.json')
  if (gone.ok || !gone.missing) throw new Error('selftest:檔案不在應判 missing')
  const on = { ref: 'refs/heads/pkg/b168-sched', refName: 'pkg/b168-sched' }
  const gate = (result, at = on) => decideScheduledRunGate({ result, ...at })
  const go = gate(parseScheduledRunRequest(text({})))
  if (!go.ok || go.run !== true) throw new Error(`selftest:閘對「分支相符」應跑,得到 ${JSON.stringify(go)}`)
  for (const [why, got] of [
    ['分支不符(別條分支留下的請求,例:合併進整合鏈帶過去的)', gate(parseScheduledRunRequest(text({ branch: 'pkg/b168' })))],
    ['請求檔已刪除', gate(gone)],
  ]) {
    if (!got.ok || got.run !== false) throw new Error(`selftest:閘對「${why}」應略過(ok + run=false),得到 ${JSON.stringify(got)}`)
  }
  for (const [why, got, pattern] of [
    ['形狀不合格', gate(parseScheduledRunRequest(text({ reason: '' }))), /reason/],
    ['形狀不合格且分支不符(不得因分支不符就吞掉壞請求)', gate(parseScheduledRunRequest(text({ branch: 'pkg/b168', requestedAt: 'yesterday' }))), /requestedAt/],
    ['在 main', gate(parseScheduledRunRequest(text({})), { ref: 'refs/heads/main', refName: 'main' }), /main 不收/],
    ['GITHUB_REF 與 GITHUB_REF_NAME 對不上', gate(parseScheduledRunRequest(text({})), { ref: 'refs/heads/pkg/b168-sched', refName: 'pkg/other' }), /對不上/],
    ['不是分支推送', gate(parseScheduledRunRequest(text({})), { ref: 'refs/tags/v1.0.0', refName: 'v1.0.0' }), /不是分支推送/],
  ]) {
    if (got.ok) throw new Error(`selftest:閘對「${why}」應紅,得到 ${JSON.stringify(got)}`)
    if (!pattern.test(got.errors.join(' / '))) throw new Error(`selftest:閘對「${why}」錯誤沒指名:${got.errors.join(' / ')}`)
  }
  for (const workflow of SCHEDULED_RUN_WORKFLOWS) {
    if (requestPathOf(workflow) !== `.github/scheduled-run-request-${workflow.replace(/\.yml$/, '')}.json`) throw new Error(`selftest:${workflow} 的請求檔路徑不對`)
    if (dispatchTypeOf(workflow) !== `${workflow.replace(/\.yml$/, '')}-run`) throw new Error(`selftest:${workflow} 的 dispatch 型別不對`)
  }
  let threw = false
  try { requestPathOf('visual-regression.yml') } catch { threw = true }
  if (!threw) throw new Error('selftest:不在名單的 workflow 應丟錯(visual-regression 走自己的 rebake-request.json)')
  console.log(`✓ scheduled-run-request selftest:合格 ${accepted.length} 形 / 拒絕 ${rejected.length} 形 / 檔案不在判 missing / 閘:相符 → 跑、分支不符與已刪除 → 略過、形狀不合格與 main 與 ref 對不上與 tag → 紅 / ${SCHEDULED_RUN_WORKFLOWS.length} 支的路徑與 dispatch 型別 / 名單外丟錯`)
}

function currentBranch(root) {
  const branch = execFileSync('git', ['-C', root, 'branch', '--show-current'], { encoding: 'utf8' }).trim()
  if (!branch) throw new Error('git branch --show-current 回空字串(detached HEAD?)—— 讀不到分支就不寫請求,不猜')
  return branch
}

function main(argv) {
  if (argv.includes('--selftest')) { selftest(); return 0 }
  const valuesOf = (flag) => argv.flatMap((token, index) => (token === flag && index + 1 < argv.length ? [argv[index + 1]] : []))
  const workflows = valuesOf('--workflow')
  const githubOutput = valuesOf('--github-output')[0] ?? null
  const mode = ['--gate', '--check', '--write'].filter((flag) => argv.includes(flag))
  const usage = '用法:--gate --workflow <檔名> --github-output <GITHUB_OUTPUT 路徑> | --check --workflow <檔名> [--expect-branch <分支名>] | --write --workflow <檔名> [--workflow …] --reason <一行人話> | --selftest'
  if (mode.length !== 1 || workflows.length === 0) { console.error(usage); return 2 }
  const unknown = workflows.filter((workflow) => !SCHEDULED_RUN_WORKFLOWS.includes(workflow))
  if (unknown.length) { console.error(`不在名單的 workflow:${unknown.join(', ')}(名單:${SCHEDULED_RUN_WORKFLOWS.join(', ')};visual-regression.yml 走自己的 rebake-request.json)`); return 2 }

  if (mode[0] === '--write') {
    const reason = valuesOf('--reason')[0] ?? ''
    const branch = currentBranch(ROOT)
    const requestedAt = new Date().toISOString()
    for (const workflow of workflows) {
      // reason 尾端帶 workflow 檔名:一次寫幾支時內容才不會逐字相同(repository-hygiene-invariant R4 不收未宣告的同內容檔)
      const checked = parseScheduledRunRequest(JSON.stringify({ schemaVersion: 1, branch, reason: `${reason}(${workflow})`, requestedAt }))
      if (!checked.ok) { console.error(`✗ 不寫 ${workflow}:${checked.errors.join(' / ')}`); return 1 }
      const path = join(ROOT, requestPathOf(workflow))
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, `${JSON.stringify(checked.request, null, 2)}\n`)
      console.log(`寫入 ${requestPathOf(workflow)}:branch=${checked.request.branch} requestedAt=${checked.request.requestedAt}`)
    }
    console.log('推上去後,每支 workflow 的 request-gate 判「給這條分支的請求」才跑;合併前最後一個 commit 刪掉請求檔')
    return 0
  }

  if (workflows.length !== 1) { console.error(usage); return 2 }
  const [workflow] = workflows
  const file = join(ROOT, requestPathOf(workflow))
  const result = readScheduledRunRequest(file)
  if (mode[0] === '--gate') {
    if (!githubOutput) { console.error(usage); return 2 }
    const decision = decideScheduledRunGate({ result, ref: process.env.GITHUB_REF || '', refName: process.env.GITHUB_REF_NAME || '' })
    if (!decision.ok) {
      console.error(`✗ 排程請求閘(${workflow}):不合格(${requestPathOf(workflow)}):`)
      for (const error of decision.errors) console.error(`  · ${error}`)
      return 1
    }
    appendFileSync(githubOutput, `run=${decision.run ? 'true' : 'false'}\n`)
    console.log(`${decision.run ? '→ 跑' : '→ 略過(不紅)'}(${workflow}):${decision.reason}`)
    if (decision.request) console.log(`  reason:${decision.request.reason}\n  requestedAt:${decision.request.requestedAt}`)
    return 0
  }
  if (!result.ok) {
    console.error(`✗ 排程請求不合格(${requestPathOf(workflow)}):`)
    for (const error of result.errors) console.error(`  · ${error}`)
    return 1
  }
  console.log(`排程請求(${workflow}):branch=${result.request.branch} requestedAt=${result.request.requestedAt}\n  reason:${result.request.reason}`)
  const expected = valuesOf('--expect-branch')[0]
  if (expected !== undefined && expected !== result.request.branch) {
    console.error(`✗ 請求寫的分支 ${result.request.branch} ≠ 預期 ${expected}(推上去閘會判「不是給這條分支的請求」而略過)`)
    return 1
  }
  return 0
}

// 比 realpath 不比字面路徑:經 symlink 呼叫時字面不等,CLI 會靜默不跑、結束碼 0(假綠)
const invokedDirectly = (() => { try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()
if (invokedDirectly) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
