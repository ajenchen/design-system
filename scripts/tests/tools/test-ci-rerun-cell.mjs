#!/usr/bin/env node
/** ci-rerun-cell(BL-1560)的行為:紅照紅、只重跑一次、量不出同一件事就拒跑。 */
// @gate-contract
//   保證: 重量的那一格跟雲端量同一件事,而且結論不說錯 —— 紅照寫紅;紅的那一步沒重跑、上游在這台失敗、認不得的寫法一律「沒量到」
//   紅: 把沒重跑寫成第二次綠、把上游失敗寫成第二次紅、同一格重跑兩次、或拿錯 commit 也量 → 斷言失敗、exit 1
//   綠: 全部情境結束碼與字句都對、exit 0;在暫存夾具 repo 跑,不連網,重跑結果相同
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { planCell } from '../../tools/ci-rerun-cell.mjs'

const tool = fileURLToPath(new URL('../../tools/ci-rerun-cell.mjs', import.meta.url))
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
