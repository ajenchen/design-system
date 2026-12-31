#!/usr/bin/env node
/** ci-rerun-cell(BL-1560)的行為:紅照紅、只重跑一次、量不出同一件事就拒跑。 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { planCell } from '../ci-rerun-cell.mjs'

const tool = fileURLToPath(new URL('../ci-rerun-cell.mjs', import.meta.url))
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

const root = mkdtempSync(join(tmpdir(), 'rerun-cell-test-'))
const git = (...args) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim() }
mkdirSync(join(root, '.github/workflows'), { recursive: true })
writeFileSync(join(root, '.github/workflows/ci.yml'), fixture)
git('init', '-q'); git('add', '.'); git('commit', '-qm', 'x')
const sha = git('rev-parse', 'HEAD')
const record = join(mkdtempSync(join(tmpdir(), 'rerun-cell-record-')), 'record.jsonl')
const run = (shard, extra = [`--sha=${sha}`]) => spawnSync(process.execPath, ['--', tool, `--root=${root}`, '--job=cell', `--matrix=shard=${shard}`, '--controls=', `--record=${record}`, ...extra], { encoding: 'utf8' })

assert.equal(run('0/2').status, 0, '綠的那一格')
const red = run('1/2')
assert.equal(red.status, 1, '紅的那一格要照紅')
assert.match(red.stdout, /兩次都紅/)
assert.equal(run('1/2').status, 2, '同一格同一顆只重跑一次')
assert.deepEqual(readFileSync(record, 'utf8').trim().split('\n').map((l) => JSON.parse(l).result), ['started', 'green', 'started', 'red'])
assert.equal(run('0/2', ['--sha=HEAD~1']).status, 2, 'commit 不對拒跑')
writeFileSync(join(root, '.github/workflows/ci.yml'), `${fixture}\n`)
assert.match(run('0/2').stderr, /沒提交的改動/)
console.log('✓ ci-rerun-cell:紅照紅、同一格只重跑一次、缺加量清單 / 指不出哪一格 / 認不得的運算式 / commit 不對 / 工作樹有改動都拒跑')
