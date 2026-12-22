#!/usr/bin/env node
/**
 * scripts/lib/ci-control-scope.mjs:草稿那一輪哪些對照組可以不跑、改寫後的步驟真的怎麼跑(BL-848)。
 * 正反兩面都有:每一條「不能略過」各一格必須照跑;假的檢查真的從 CI 步驟的 shell 走一趟。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { CONTROL_SCOPE_ENV, commandToRun, commandsOfLine, controlScope, rewriteControls, scopeFromEnv } from '../../lib/ci-control-scope.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const A = 'scripts/gates/browser/a.mjs'
const B = 'scripts/gates/browser/b.mjs'
const PRODUCT = 'packages/design-system/src/components/Button/button.tsx'
const scripts = { 'test:a': `node ${A} && node ${A} --selftest`, 'test:b': `node ${B} --selftest`, 'test:pipe': `node ${A} --selftest | tail -3` }
const doc = { jobs: { one: { steps: [{ run: 'npm run test:a\nnode scripts/gates/browser/b.mjs --selftest --shard="$SHARD" --lanes=3' }] }, two: { steps: [{ run: `node ${B}` }] } } }
const texts = { [A]: 'const x = 1', [B]: "import { mutantFor } from '../../lib/m.mjs'\nmutantFor(root, 'components/Calendar/calendar.tsx')", 'scripts/lib/m.mjs': 'export const mutantFor = 1' }
const closure = { [A]: [A], [B]: [B, 'scripts/lib/m.mjs'] }
const scope = (over = {}) => controlScope({ mode: 'selective', run: ['one'], files: [PRODUCT], doc, scripts, closureOf: (g) => closure[g] ?? [], readText: (f) => ({ ...texts, ...over.texts })[f], ...over })

let count = 0
const check = (name, run) => { run(); count += 1; console.log(`✓ ${name}`) }

check('改別的元件:有另外判定的只略過對照組,只在對照組裡判的改跑正式判定', () => assert.deepEqual(scope(), { [A]: 'drop', [B]: 'judge' }))
check('正式判定在這一輪選到的另一個 job → 只略過對照組', () => assert.equal(scope({ run: ['one', 'two'] })[B], 'drop'))
check('正式判定所在的 job 這一輪沒選到 → 不當成有判', () => assert.equal(scope({ run: ['one'] })[B], 'judge'))
for (const mode of ['full', 'pre-merge', '', undefined]) check(`mode=${mode}:一支都不略過`, () => assert.deepEqual(scope({ mode }), {}))
check('檢查本身改了 → 照跑', () => assert.equal(scope({ files: [A] })[A], undefined))
check('import 的共用程式改了 → 照跑,別支不受影響', () => assert.deepEqual(scope({ files: ['scripts/lib/m.mjs'] }), { [A]: 'drop' }))
check('改壞的那個原始碼檔改了 → 照跑', () => assert.deepEqual(scope({ files: ['packages/design-system/src/components/Calendar/calendar.tsx'] }), { [A]: 'drop' }))
check('檔名只出現在註解裡 → 不算', () => assert.equal(scope({ texts: { [A]: '// button.tsx' } })[A], 'drop'))
check('會改壞原始碼、卻看不出改哪一檔 → 照跑', () => assert.equal(scope({ texts: { [B]: 'mutantFor(root, pick())' } })[B], undefined))
for (const file of ['package.json', 'package-lock.json', '.github/workflows/ci.yml', '.storybook/preview.tsx', 'packages/design-system/package.json']) check(`改到 ${file} → 一支都不略過`, () => assert.deepEqual(scope({ files: [PRODUCT, file] }), {}))
check('讀不到閉包 → 照跑', () => assert.deepEqual(scope({ closureOf: () => [] }), {}))
check('npm 別名展開、參數接在最後一支', () => assert.deepEqual(commandsOfLine('npm run test:a -- --shard=0/2', scripts), [`node ${A}`, `node ${A} --selftest --shard=0/2`]))

const decode = (line) => JSON.parse(Buffer.from(/--instead=(\S+)/.exec(line)[1], 'base64url').toString('utf8'))
check('改寫:正式判定留著、對照組換掉;沒列到的行一個字不變', () => {
  const [one, two, three] = rewriteControls(`  npm run test:a\nnode ${B} --selftest\necho ok`, { [A]: 'drop' }, scripts).split('\n')
  assert.deepEqual(decode(one).keep, [`node ${A}`])
  assert.deepEqual([two, three], [`node ${B} --selftest`, 'echo ok'])
})
check('改寫:judge 換成同一支的正式判定', () => assert.deepEqual(decode(rewriteControls('npm run test:b', { [B]: 'judge' }, scripts)).keep, [`node ${B}`]))
check('改寫:分片的正式判定只在第 0 片跑;片號讀不到就照跑', () => {
  const [entry] = decode(rewriteControls(`node ${B} --selftest --shard="$SHARD" --lanes=3`, { [B]: 'judge' }, scripts)).keep
  assert.deepEqual(['0/7', '1/7', '10/12', undefined].map((SHARD) => commandToRun(entry, { SHARD })), [`node ${B}`, null, null, `node ${B}`])
})
check('帶管線的別名看不懂 → 原文', () => assert.equal(rewriteControls('npm run test:pipe', { [A]: 'drop' }, scripts), 'npm run test:pipe'))
check('環境變數沒有 / 壞掉 / 空物件 → 照原文', () => assert.deepEqual([{}, { [CONTROL_SCOPE_ENV]: '{' }, { [CONTROL_SCOPE_ENV]: '{}' }, { [CONTROL_SCOPE_ENV]: '[]' }].map((env) => scopeFromEnv(env)), [null, null, null, null]))

// 真的從步驟的 shell 走:假檢查把自己收到的參數印出來;正式判定紅的時候步驟也要紅
const work = mkdtempSync(join(tmpdir(), 'ci-control-scope-'))
try {
  mkdirSync(join(work, 'scripts/gates/browser'), { recursive: true })
  symlinkSync(join(ROOT, 'scripts/lib'), join(work, 'scripts/lib'))
  writeFileSync(join(work, 'package.json'), JSON.stringify({ type: 'module', scripts: { 'test:a': scripts['test:a'] } }))
  const step = (body, env, script) => {
    writeFileSync(join(work, A), body)
    const file = join(work, 'step.sh')
    writeFileSync(file, script)
    return spawnSync(process.execPath, [join(ROOT, 'scripts/gates/static/ci-tail-keep-annotations.mjs'), '--shell', file], { cwd: work, env: { ...process.env, ...env }, encoding: 'utf8' })
  }
  const say = "console.log('跑了', process.argv.slice(2).join(' ') || '判定')"
  const env = { [CONTROL_SCOPE_ENV]: JSON.stringify({ [A]: 'drop' }) }
  const line = `node ${A} && true\nnpm run test:a`
  check('步驟 shell:沒有清單 → 判定與對照組都跑', () => { const r = step(say, { [CONTROL_SCOPE_ENV]: '' }, 'npm run test:a'); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /跑了 --selftest/) })
  check('步驟 shell:有清單 → 判定照跑、對照組不跑而且說明', () => { const r = step(say, env, line); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /跑了 判定/); assert.doesNotMatch(r.stdout, /跑了 --selftest/); assert.match(r.stdout, /⏭ 對照組這一輪不跑/) })
  check('步驟 shell:留下的判定紅 → 步驟紅、結束碼原樣', () => assert.equal(step('process.exit(3)', env, 'npm run test:a').status, 3))
  check('步驟 shell:同時跑的步驟也照樣換', () => { const r = step(say, env, '# ci-parallel: 2\nnpm run test:a\nnpm run test:a'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.doesNotMatch(r.stdout, /跑了 --selftest/) })
} finally { rmSync(work, { recursive: true, force: true }) }

// 真的 ci.yml:每個瀏覽器 job 都接上清單(漏接一個 = 那一格永遠全跑,省不到)
check('ci.yml:有瀏覽器對照組的 job 都帶 CI_CONTROL_SCOPE,ci-scope 有這個輸出', () => {
  const ci = parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
  const aliases = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts
  assert.equal(ci.jobs['ci-scope'].outputs.controls, '${{ steps.select.outputs.controls }}')
  const missing = Object.entries(ci.jobs).filter(([key, job]) => key.startsWith('verify-browser') && job.steps?.some((s) => String(s.run ?? '').split('\n').some((l) => (commandsOfLine(l, aliases) ?? []).some((c) => /^node scripts\/gates\/browser\/\S+ .*--selftest/.test(c)))) && job.env?.[CONTROL_SCOPE_ENV] !== '${{ needs.ci-scope.outputs.controls }}').map(([key]) => key)
  assert.deepEqual(missing, [])
})
console.log(`✓ ci-control-scope:${count} 格全過`)
