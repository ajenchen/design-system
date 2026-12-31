#!/usr/bin/env node
/** ci-watch-red-cells(BL-1560):認得出是哪一格、每格只量一次、彙整格不量、量到上限就停、第二次綠只是記下來。 */
// @gate-contract
//   保證: 盯梢認得出是哪一格、只量一次、不改合併判定;讀不到、量不了、雲端沒寫哪一步紅都照實寫,不寫成沒有紅
//   紅: 讀失敗回空清單、漏了第一個紅的步驟、超過上限還量、重量帶著 token、流程多了寫入權限或跟 ci.yml 觸發不同 → 斷言失敗、exit 1
//   綠: 全部情境判對、exit 0;API 與時間全是注入的假物件,不連網,重跑結果相同
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { MAX_CELLS, cellNames, readers, watch, withoutToken } from '../../../gates/static/ci-watch-red-cells.mjs'

const doc = yaml.load(`
jobs:
  plain: { name: Plain }
  auto: { name: Auto, strategy: { matrix: { shard: ['0/2', '1/2'] } } }
  named: { name: "Named \${{ matrix.part }}", strategy: { matrix: { part: [a, b] } } }
  verify: { name: Verify }
`)
const names = cellNames(doc)
assert.deepEqual(names.get('Auto (1/2)'), { job: 'auto', matrix: { shard: '1/2' } })
assert.deepEqual(names.get('Named b'), { job: 'named', matrix: { part: 'b' } })
assert.deepEqual(names.get('Plain'), { job: 'plain', matrix: {} })

const red = (name) => ({ name, status: 'completed', conclusion: 'failure', steps: [{ name: 'Setup', conclusion: 'success' }, { name: 'Gate', conclusion: 'failure' }, { name: 'After', conclusion: 'failure' }] })
const drive = async (rounds, status = () => 0, cellMinutes = 0) => {
  const notes = [], measured = []
  let i = 0, clock = 0
  const result = await watch({
    names, deadline: 100, now: () => clock, sleep: async () => { clock += 1 },
    findRun: async () => ({ id: 1, status: i >= rounds.length - 1 ? 'completed' : 'in_progress' }),
    listJobs: async () => rounds[Math.min(i++, rounds.length - 1)],
    measure: async (cell, step) => { assert.equal(step, 'Gate', '交給重量的是第一個紅的步驟'); clock += cellMinutes; measured.push(`${cell.job}:${Object.values(cell.matrix).join()}`); return status(cell) },
    note: (name, verdict) => notes.push(`${name} ${verdict}`),
  })
  return { notes, measured, result }
}

// 同一格紅著出現兩次只量一次;彙整格不量;第二次綠寫明規則沒變
const once = await drive([[red('Plain'), { name: 'Auto (0/2)', status: 'in_progress', conclusion: null }], [red('Plain'), red('Auto (0/2)'), red('Verify')]], (c) => (c.job === 'auto' ? 1 : 0))
assert.deepEqual(once.measured, ['plain:', 'auto:0/2'])
assert.match(once.notes[0], /第二次綠.*合併規則沒變/)
assert.match(once.notes[1], /第二次也紅/)
assert.equal(once.notes.length, 2)

// 紅一大片:量到上限就停,其餘寫明沒量
const many = await drive([Array.from({ length: MAX_CELLS + 2 }, (_, k) => red(`x${k}`))].map((jobs) => jobs.map((j, k) => ({ ...j, name: ['Plain', 'Auto (0/2)', 'Auto (1/2)', 'Named a', 'Named b'][k] ?? j.name }))))
assert.equal(many.measured.length, MAX_CELLS)

// 一格量很久:時限在量的途中過了,後面的格不再開始,逐格寫明
const slow = await drive([[red('Plain'), red('Auto (0/2)'), red('Named a')]], () => 1, 60)
assert.deepEqual(slow.measured, ['plain:', 'auto:0/2'])
assert.deepEqual(slow.notes.slice(2), ['Named a 沒有重量:時間不夠'])

// 量不了要照實說,不能讀成綠
assert.match((await drive([[red('Plain')]], () => 2)).notes[0], /量不了/)

// 雲端沒寫是哪一步紅(機器掉線)→ 不量、照實說;重量的子行程拿不到 token
const lost = await drive([[{ name: 'Plain', status: 'completed', conclusion: 'failure', steps: [] }]])
assert.deepEqual([lost.measured, /量不了/.test(lost.notes[0])], [[], true])
assert.deepEqual(withoutToken({ GITHUB_TOKEN: 'x', GH_TOKEN: 'y', PATH: 'p' }), { PATH: 'p' })

// 讀失敗不等於沒紅:整輪已結束也要再讀到為止;到時限仍讀不到就照實寫
const later = await drive([null, [red('Plain')]])
assert.deepEqual(later.measured, ['plain:'])
assert.equal(later.result.read, true)
const never = await drive([null])
assert.equal(never.result.read, false)
assert.match(never.notes.join(), /沒讀到.*不知道/)

// 真的那兩個讀取(main 接的就是這兩個):API 丟錯 → null,不是空清單;分頁讀滿
const broken = readers(async () => { throw new Error('GitHub 502') }, 'abc', 9, () => {})
assert.equal(await broken.listJobs(1), null)
assert.equal(await broken.findRun(), null)
const paged = readers(async (path) => ({ total_count: 2, jobs: [{ name: path.endsWith('page=1') ? 'a' : 'b' }] }), 'abc', 9)
assert.deepEqual((await paged.listJobs(1)).map((j) => j.name), ['a', 'b'])

// 草稿轉正式:新的那一輪還沒列出來時,不拿同一個 commit 的舊那一輪(已結束 → 會直接收工);列出來了才拿
const own = Date.parse('2026-12-31T19:05:27Z')
const at = (id, ms, status = 'in_progress') => ({ id, status, created_at: new Date(own + ms).toISOString() })
const listed = (runs) => readers(async (path) => (path === 'actions/runs/9' ? at(9, 0) : { workflow_runs: runs }), 'abc', 9, () => {}).findRun()
const old = at(1, -40 * 60_000, 'completed')
assert.equal(await listed([old]), null)
assert.equal((await listed([at(2, 1000), old])).id, 2)
assert.equal((await listed([at(3, -1000), old])).id, 3, '同一個事件開的那一輪早一秒建立,也是它')
// 同一個 commit 的前後兩輪:上一輪只早 5 秒、已被取消(雲端真的有這種)→ 不拿
assert.equal(await listed([at(4, -5000, 'completed')]), null)
// 讀不到自己的建立時間 → 這次當沒讀到,不隨便拿一輪
assert.equal(await readers(async (path) => (path === 'actions/runs/9' ? {} : { workflow_runs: [old] }), 'abc', 9, () => {}).findRun(), null)

// 流程本身:只讀、不是草稿才跑、不在 ci.yml 的必過清單裡
const flow = yaml.load(readFileSync(new URL('../../../../.github/workflows/ci-red-cell-watch.yml', import.meta.url), 'utf8'))
// 盯的觸發要跟合併前那一輪同一組:少了 ready_for_review,草稿轉正式開的那一輪沒人盯
const ciDoc = yaml.load(readFileSync(new URL('../../../../.github/workflows/ci.yml', import.meta.url), 'utf8'))
assert.deepEqual(flow.on.pull_request, ciDoc.on.pull_request, '盯梢與 ci.yml 的 pull_request 觸發不同')
assert.deepEqual(flow.permissions, { contents: 'read', actions: 'read' })
assert.equal(flow.jobs.watch.permissions, undefined)
assert.equal(flow.jobs.watch.if, 'github.event.pull_request.draft == false')
// 清單登記成只寫註記的 PR 流程(三個條件由 gate-reachability 判)
const registry = JSON.parse(readFileSync(new URL('../../../../packages/design-system/ds-canonical/references/failure-class-registry.json', import.meta.url), 'utf8'))
assert.equal(registry.defenses.find((d) => d.id === 'workflow:ci-red-cell-watch.yml')?.trigger, 'pr-note')
// 真的 ci.yml:每一格的顯示名稱不重複,才認得回是哪一格
const real = yaml.load(readFileSync(new URL('../../../../.github/workflows/ci.yml', import.meta.url), 'utf8'))
const cells = Object.values(real.jobs).reduce((n, j) => n + Object.values(j.strategy?.matrix ?? {}).reduce((m, v) => m * v.length, 1), 0)
assert.equal(cellNames(real).size, cells, 'ci.yml 有兩格顯示成同一個名稱')
console.log(`✓ ci-watch-red-cells:${cells} 格都認得回來;每格只量一次、彙整格不量、上限 ${MAX_CELLS} 格、第二次綠只記錄`)
