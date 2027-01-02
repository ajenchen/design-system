#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「想得出任何一種情境,就是代理,換成直接量那個性質。」
 * @gate-contract
 *   保證: 排程監看(SCHEDULED_RUN_WORKFLOWS 每一支)的 push 觸發只在「這支 workflow 自己的請求檔還在、形狀合格、而且 branch 欄就是
 *        這次被推上去的分支」時才跑;請求檔已刪、或寫的是別條分支 → 閘輸出 run=false、結束碼 0(略過,不紅);形狀不合格、在 main、
 *        GITHUB_REF 與 GITHUB_REF_NAME 對不上、不是分支推送 → 指名哪一欄、exit 1、GITHUB_OUTPUT 不寫
 *   紅: --selftest 逐面餵壞形狀(多一個鍵 / 少一個鍵 / branch 是 main、refs/heads/…、帶空白或 .. 或換行 / reason 空白或帶換行 /
 *       requestedAt 沒時區 / 不是 JSON / 最外層是陣列 / schemaVersion 不是 1)任一面被放行就 throw;閘的兩面(分支不符 / 已刪除 → 略過;
 *       形狀不合格(含「形狀不合格又分支不符」不得被當成略過吞掉)/ 在 main / ref 對不上 / tag 推送 → 紅)任一面判錯就 throw;
 *       不在名單裡的 workflow(打錯名字)→ 用法錯 exit 2,不猜
 *       等 PR 的 CI:還在跑、讀不到都不得判成可以跑,等滿上限要拒絕
 *   綠: 合格請求 + 分支相符 → run=true;判定都是純函式,不讀時間、不碰網路(--write 讀 git 目前分支與現在時間、只寫請求檔;--wait-for-ci 讀 GitHub)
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
 * 夜間整套不跟 PR 那一輪 CI 搶機器(--wait-for-ci;governance-harnesses.yml 的 `wait-for-ci` job):GitHub 同時約 40 台,2026-12-31 第八輪兩邊各要
 * 近 900 機器分、夜間最多佔 31 台,PR 那一輪從約 38 分變 52 分。手動、分支請求、合併後觸發都先等 ci.yml 的 PR 那幾輪跑完;等滿上限 → 紅,寫明在等哪一輪,
 * 不偷跑。排程那條不等(cron 時間本來就避開)。讀不到 GitHub = 不知道有沒有在跑 → 繼續等,不當成沒有。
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
 *   node scripts/gates/static/scheduled-run-request.mjs --wait-for-ci                                              (wait-for-ci job;要 GITHUB_TOKEN、GITHUB_REPOSITORY)
 *   node scripts/gates/static/scheduled-run-request.mjs --selftest
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decidePushRequest, readPushRequestShape } from './visual-rebake-request.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
// 請求檔住 .github/ 第一層(workflow 的觸發輸入,與 workflow 同一區;infra/governance 是 control-plane 正本區,收檔要進 canonical manifest)
export const SCHEDULED_RUN_REQUEST_PREFIX = '.github/scheduled-run-request-'
/** 有「分支上 push 請求 + 合併後 repository_dispatch」兩種觸發的排程 workflow(封閉;ci-workflow-scope.test.mjs 雙向斷言:名單 ↔ workflow 實際的觸發與閘 job) */
export const SCHEDULED_RUN_WORKFLOWS = Object.freeze(['a11y-and-size.yml', 'escape-focus-neighbours.yml', 'focus-deep-gates.yml', 'governance-harnesses.yml', 'packaging-canary.yml'])
export const SCHEDULED_RUN_REQUEST_KEYS = Object.freeze(['branch', 'reason', 'requestedAt', 'schemaVersion'])
export const REQUEST_GATE_JOB = 'request-gate'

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
  const { errors, value } = readPushRequestShape(text, {
    keys: SCHEDULED_RUN_REQUEST_KEYS,
    branchHint: '要跑的分支短名(= 推送時的 GITHUB_REF_NAME,例 pkg/b168-sched)',
    requestedAtExample: '2026-12-19T11:30:00+08:00',
  })
  if (errors.length) return { ok: false, errors }
  const { branch, reason, requestedAt } = value
  return { ok: true, request: { schemaVersion: 1, branch, reason, requestedAt } }
}

/** 讀檔 + 判定;檔案不在 = { ok:false, missing:true }(要不要紅由呼叫端決定:閘略過) */
export function readScheduledRunRequest(path) {
  if (!existsSync(path)) return { ok: false, missing: true, errors: [`請求檔不在:${path}(刪除不是請求)`] }
  return parseScheduledRunRequest(readFileSync(path, 'utf8'))
}

/** 閘(request-gate job)的判定:main 一律紅,其餘照 decidePushRequest 的四格。 */
export function decideScheduledRunGate({ result, ref, refName }) {
  if (ref === 'refs/heads/main') return { ok: false, errors: ['main 不收排程請求(push 觸發只給非 main 分支;main 上的排程照 cron 跑,合併後要立刻讀回用 repository_dispatch)'] }
  return decidePushRequest({ result, ref, refName })
}

// @value-source: 第八輪 CI 52 分是最近最久的一輪(run 53091332323);90 分 = 等得完一輪再加一輪平常的(約 38 分)。倍數是 AI 推導
const CI_WAIT_CAP_MS = 90 * 60_000
const CI_POLL_MS = 120_000 // 不帶身分時同一個 IP 一小時 60 次,兩分鐘一次用不到一半
/** runs = 還沒跑完的 ci.yml,PR 觸發與手動觸發都算,一樣佔機器(null = 這次讀不到)→ 'go' / 'wait' / 'refuse' */
export function decideCiWait({ runs, waitedMs, capMs = CI_WAIT_CAP_MS }) {
  if (runs && !runs.length && waitedMs >= CI_POLL_MS) return 'go' // 同一次推送的 CI 可能晚幾秒才建立:第一次看到沒有,再等一輪確認(讀一次 GitHub 就過了幾毫秒,比 > 0 等於沒有再等)
  return waitedMs >= capMs ? 'refuse' : 'wait'
}
/** 這個 job 只有 contents: read。帶 token 被說沒權限(401 / 403)就改成不帶身分讀:公開庫的執行紀錄誰都讀得到,不必加權限 */
export const activeCiRuns = async (repository, token, get = fetch) => {
  const response = await get(`https://api.github.com/repos/${repository}/actions/workflows/ci.yml/runs?per_page=50`, { headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(30_000) })
  if (token && [401, 403].includes(response.status)) { console.log(`帶 token 讀不到(HTTP ${response.status}),改用公開讀取`); return activeCiRuns(repository, '', get) }
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()).workflow_runs.filter((run) => run.status !== 'completed').map((run) => `${run.html_url}(${run.head_branch})`)
}
async function waitForCi() {
  const repository = process.env.GITHUB_REPOSITORY, from = Date.now()
  if (!repository) { console.error('✗ --wait-for-ci 要 GITHUB_REPOSITORY'); return 2 }
  for (;;) {
    const runs = await activeCiRuns(repository, process.env.GITHUB_TOKEN).catch((error) => { console.log(`這次讀不到 GitHub(${error.message}),不知道有沒有在跑,再等`); return null })
    const waitedMs = Date.now() - from, verdict = decideCiWait({ runs, waitedMs })
    if (verdict === 'go') { console.log(`→ PR 的 CI 沒有在跑,開始夜間整套(等了 ${Math.round(waitedMs / 60_000)} 分)`); return 0 }
    if (verdict === 'refuse') { console.error(`✗ 等了 ${Math.round(waitedMs / 60_000)} 分,${runs?.length ? `PR 的 CI 還在跑:${runs.join('、')}` : '一直讀不到 GitHub'} —— 夜間整套不跟它搶機器,這次不跑;等它跑完再觸發一次`); return 1 }
    if (runs) console.log(runs.length ? `等 PR 的 CI 跑完:${runs.join('、')}` : '沒有在跑;再確認一次')
    await new Promise((done) => setTimeout(done, CI_POLL_MS))
  }
}

async function selftest() {
  {
    const asked = [], body = { workflow_runs: [{ status: 'completed' }, { status: 'queued', html_url: 'u', head_branch: 'b' }] }
    const get = (status) => async (url, { headers }) => { if (/[?&]event=/.test(url)) throw new Error('selftest:只問某一種觸發,手動觸發的整套會看不到'); asked.push(Boolean(headers.authorization)); return headers.authorization ? { ok: false, status } : { ok: true, json: async () => body } }
    const runs = await activeCiRuns('o/r', 't', get(403))
    if (asked.join() !== 'true,false' || runs.join() !== 'u(b)') throw new Error(`selftest:token 沒權限要改用公開讀取,得到 ${asked.join()} / ${runs.join()}`)
    if (!await activeCiRuns('o/r', 't', get(500)).then(() => false, () => true)) throw new Error('selftest:伺服器錯誤要當成讀不到')
  }
  for (const [why, input, want] of [
    ['第一眼沒有在跑 → 再確認一次', { runs: [], waitedMs: 0 }, 'wait'], ['剛讀完第一次(幾百毫秒)→ 還是再確認', { runs: [], waitedMs: 900 }, 'wait'], ['確認過沒有 → 跑', { runs: [], waitedMs: CI_POLL_MS }, 'go'],
    ['還在跑 → 等', { runs: ['x'], waitedMs: 60_000 }, 'wait'], ['讀不到 → 等,不當成沒有', { runs: null, waitedMs: 60_000 }, 'wait'],
    ['等滿還在跑 → 拒絕', { runs: ['x'], waitedMs: CI_WAIT_CAP_MS }, 'refuse'], ['一直讀不到 → 拒絕', { runs: null, waitedMs: CI_WAIT_CAP_MS }, 'refuse'],
  ]) if (decideCiWait(input) !== want) throw new Error(`selftest:等 CI:${why},得到 ${decideCiWait(input)}`)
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
  if (argv.includes('--selftest')) return selftest().then(() => 0)
  if (argv.includes('--wait-for-ci')) return waitForCi()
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
  try { process.exitCode = await main(process.argv.slice(2)) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
