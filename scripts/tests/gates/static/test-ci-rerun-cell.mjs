#!/usr/bin/env node
/** ci-rerun-cell(BL-1560)的行為:紅照紅、只重跑一次、量不出同一件事就拒跑;--watch 認得出是哪一格、彙整格不量、量到上限就停、第二次綠只是記下來。 */
// @gate-contract
//   保證: 重量的那一格跟雲端量同一件事,而且結論不說錯 —— 紅照寫紅;紅的那一步沒重跑、上游在這台失敗、認不得的寫法一律「沒量到」
//   紅: 把沒重跑寫成第二次綠、把上游失敗寫成第二次紅、同一格重跑兩次、或拿錯 commit 也量 → 斷言失敗、exit 1
//       盯梢讀失敗回空清單、漏了第一個紅的步驟、超過上限還量、重量帶著 token、流程多了寫入權限或跟 ci.yml 觸發不同 → 同樣斷言失敗
//   綠: 全部情境結束碼與字句都對、exit 0;在暫存夾具 repo 跑,API 與時間是注入的假物件,不連網,重跑結果相同
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { MAX_CELLS, cellNames, planCell, readers, watch, withoutToken } from '../../../gates/static/ci-rerun-cell.mjs'

const tool = fileURLToPath(new URL('../../../gates/static/ci-rerun-cell.mjs', import.meta.url))
const fixture = `
on: push
jobs:
  cell:
    runs-on: x
    env: { CI_CONTROL_SCOPE: "\${{ needs.ci-scope.outputs.controls }}" }
    strategy: { matrix: { shard: ['0/2', '1/2'] } }
    steps:
      - run: npm run --silent setup:dependencies
      - env: { SHARD: "\${{ matrix.shard }}" }
        run: test "$SHARD" = 0/2
  build-thing-artifact:
    runs-on: x
    steps:
      - { name: Build, run: exit 7 }
      - { uses: actions/upload-artifact@x, with: { name: thing } }
  consumer:
    runs-on: x
    needs: [build-thing-artifact]
    steps:
      - { uses: actions/download-artifact@x, with: { name: thing } }
      - { name: Use, run: echo ok }
  queued:
    runs-on: x
    needs: [build-thing-artifact]
    steps:
      - { name: Install, run: npm run --silent setup:dependencies }
      - { name: Only source, run: echo ok }
  pack-release:
    runs-on: x
    steps:
      - { uses: actions/upload-artifact@x, with: { name: packed } }
  installs:
    runs-on: x
    needs: [pack-release]
    steps:
      - { uses: actions/download-artifact@x, with: { name: packed } }
      - { name: Verify, run: cd packed }
  odd:
    runs-on: x
    steps:
      - run: echo \${{ github.token }}
`
const doc = yaml.load(fixture)
const plan = planCell(doc, { job: 'cell', matrix: { shard: '1/2' }, controls: 'a.mjs:wide:all' })
assert.equal(plan.length, 1, '依賴安裝那一步預設不跑')
assert.deepEqual(plan[0].env, { CI_CONTROL_SCOPE: 'a.mjs:wide:all', SHARD: '1/2' })
assert.throws(() => planCell(doc, { job: 'cell', matrix: { shard: '1/2' } }), /--controls/, '缺加量清單 = 量得比雲端少,拒跑')
assert.throws(() => planCell(doc, { job: 'cell', controls: '' }), /--matrix/, '沒指名是哪一格,拒跑')
assert.throws(() => planCell(doc, { job: 'odd', controls: '' }), /認不得的運算式/)
const gated = yaml.load("jobs:\n  g:\n    strategy: { matrix: { shard: ['0/2', '1/2'] } }\n    steps:\n      - { if: \"matrix.shard == '0/2'\", run: first }\n      - { run: every }\n  h:\n    steps:\n      - { if: github.ref == 'x', run: a }\n")
assert.deepEqual(planCell(gated, { job: 'g', matrix: { shard: '1/2' } }).map((s) => s.run), ['every'], '只在第 0 片跑的步驟,別片不跑')
assert.throws(() => planCell(gated, { job: 'h' }), /認不得的步驟條件/)

// shell 與工作目錄:步驟 → job → workflow,空字串 = 沒寫;看不出雲端怎麼跑的 shell 名稱拒跑
const settings = (step, job, workflow) => {
  const [planned] = planCell({ defaults: { run: workflow }, jobs: { j: { defaults: { run: job }, steps: [{ run: 'x', ...step }] } } }, { job: 'j' })
  return [planned.shell, planned.cwd]
}
const at = (name) => ({ shell: `${name} {0}`, 'working-directory': name }), empty = { shell: '', 'working-directory': '' }
assert.deepEqual(settings({}, at('job'), at('workflow')), ['job {0}', 'job'], 'job 設的 shell 與工作目錄蓋過 workflow')
assert.deepEqual(settings(at('step'), at('job'), at('workflow')), ['step {0}', 'step'], '步驟自己寫的最優先')
assert.deepEqual(settings({}, undefined, at('workflow')), ['workflow {0}', 'workflow'], 'job 沒設就用 workflow 的')
assert.deepEqual(settings(empty, empty, at('workflow')), ['workflow {0}', 'workflow'], '空字串 = 沒寫')
assert.deepEqual(settings({}, undefined, undefined), ['bash -eo pipefail {0}', '.'], '都沒寫')
assert.throws(() => settings({}, { shell: 'bash' }, at('workflow')), /沒有 \{0\}/, '沒有 {0} 的 shell 照字面跑會變成什麼都沒跑的綠,拒跑')

assert.deepEqual(planCell(doc, { job: 'consumer' }).map((s) => s.name), ['Build', 'Use'], '真的下載成品的,上游先就地建')
assert.deepEqual(planCell(doc, { job: 'queued' }).map((s) => s.name), ['Only source'], '只為排隊的 needs 不就地建')

const root = mkdtempSync(join(tmpdir(), 'rerun-cell-test-'))
const git = (...args) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim() }
mkdirSync(join(root, '.github/workflows'), { recursive: true })
writeFileSync(join(root, '.github/workflows/ci.yml'), fixture)
git('init', '-q'); git('add', '.'); git('commit', '-qm', 'x')
const sha = git('rev-parse', 'HEAD')
const record = join(mkdtempSync(join(tmpdir(), 'rerun-cell-record-')), 'record.jsonl')
const run = (shard, extra = [`--sha=${sha}`]) => spawnSync(process.execPath, ['--', tool, `--root=${root}`, '--job=cell', `--matrix=shard=${shard}`, '--controls=', `--record=${record}`, '--red-step=Run test "$SHARD" = 0/2', ...extra], { encoding: 'utf8' })
const runJob = (job, step) => spawnSync(process.execPath, ['--', tool, `--root=${root}`, `--job=${job}`, '--controls=', `--sha=${sha}`, `--record=${record}`, `--red-step=${step}`], { encoding: 'utf8' })

assert.equal(run('0/2').status, 0, '綠的那一格')
const red = run('1/2')
assert.equal(red.status, 1, '紅的那一格要照紅')
assert.match(red.stdout, /兩次都紅/)
assert.equal(run('1/2').status, 2, '同一格同一顆只重跑一次')
assert.deepEqual(readFileSync(record, 'utf8').trim().split('\n').map((l) => JSON.parse(l).result), ['started', 'green', 'started', 'red'])
assert.equal(run('0/2', ['--sha=HEAD~1']).status, 2, 'commit 不對拒跑')
// 紅的那一步這裡不會重跑 → 沒量到,不能寫成第二次綠;上游在這台失敗 → 沒量到,不能寫成這一格第二次紅
const skipped = runJob('queued', 'Install')
assert.deepEqual([skipped.status, /第二次綠/.test(skipped.stdout), /不會重跑/.test(skipped.stderr)], [2, false, true], '紅在安裝那一步')
const upstream = runJob('consumer', 'Use')
assert.deepEqual([upstream.status, /第二次也紅/.test(upstream.stdout), /一步都沒跑到/.test(upstream.stderr)], [2, false, true], '上游建置失敗')
const lacking = runJob('installs', 'Verify')
assert.deepEqual([lacking.status, /第二次也紅/.test(lacking.stdout), /不會就地建/.test(lacking.stderr)], [2, false, true], '要下載的成品這裡建不出來')
assert.equal(runJob('queued', 'Only source').status, 0, '紅的那一步真的重跑了')
writeFileSync(join(root, '.github/workflows/ci.yml'), `${fixture}\n`)
assert.match(run('0/2').stderr, /沒提交的改動/)
console.log('✓ ci-rerun-cell:紅照紅、同一格只重跑一次、缺加量清單 / 指不出哪一格 / 認不得的運算式 / commit 不對 / 工作樹有改動都拒跑')

// ── 盯整輪(--watch) ──
{
  const doc = yaml.load(`
  jobs:
    plain: { name: Plain }
    auto: { name: Auto, strategy: { matrix: { shard: ['0/2', '1/2'] } } }
    named: { name: "Named \${{ matrix.part }}", strategy: { matrix: { part: [a, b] } } }
    more: { name: More, strategy: { matrix: { part: [a, b] } } }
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
  const cellsOver = [...names.keys()].filter((name) => name !== 'Verify')
  assert.ok(cellsOver.length > MAX_CELLS, '假資料要比上限多,不然量不到上限')
  const many = await drive([cellsOver.map(red)])
  assert.equal(many.measured.length, MAX_CELLS)
  assert.equal(many.notes.filter((n) => /沒有重量:這一輪已經量了/.test(n)).length, cellsOver.length - MAX_CELLS)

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
  console.log(`✓ ci-rerun-cell --watch:${cells} 格都認得回來;每格只量一次、彙整格不量、上限 ${MAX_CELLS} 格、第二次綠只記錄`)
}
