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
import { importClosure } from '../../gates/static/ci-steps-for-changes.mjs'
import { CONTROL_SCOPE_ENV, commandToRun, commandsOfLine, controlScope, rewriteControls, scopeFromEnv, untouchedItems } from '../../lib/ci-control-scope.mjs'
import { bundledSources, controlItems, controlTargets, DS_SOURCE } from '../../lib/ci-control-targets.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const A = 'scripts/gates/browser/a.mjs'
const B = 'scripts/gates/browser/b.mjs'
const PRODUCT = 'packages/design-system/src/components/Button/button.tsx'
const scripts = { 'test:a': `node ${A} && node ${A} --selftest`, 'test:b': `node ${B} --selftest`, 'test:pipe': `node ${A} --selftest | tail -3` }
const doc = { jobs: { one: { steps: [{ run: 'npm run test:a\nnode scripts/gates/browser/b.mjs --selftest --shard="$SHARD" --lanes=3' }] }, two: { steps: [{ run: `node ${B}` }] } } }
const texts = { [A]: 'const x = 1', [B]: "import { mutantFor } from '../../lib/m.mjs'\nmutantFor(root, 'components/Calendar/calendar.tsx')", 'scripts/lib/m.mjs': 'export const mutantFor = 1' }
const closure = { [A]: [A], [B]: [B, 'scripts/lib/m.mjs'] }
const targets = { [A]: ['packages/design-system/src/components/Tag/tag.tsx'], [B]: ['packages/design-system/src/components/Calendar/calendar.tsx'] }
const scope = (over = {}) => controlScope({ mode: 'selective', run: ['one'], files: [PRODUCT], doc, scripts, closureOf: (g) => closure[g] ?? [], readText: (f) => ({ ...texts, ...over.texts })[f], targetsOf: (g) => targets[g], ...over })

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
check('宣告的突變目標檔改了 → 照跑(檔名沒出現在程式碼也一樣)', () => assert.deepEqual(scope({ files: targets[A] }), { [B]: 'judge' }))
check('推不出突變目標檔 → 照跑', () => assert.deepEqual(scope({ targetsOf: (g) => (g === A ? null : targets[g]) }), { [B]: 'judge' }))
for (const file of ['package.json', 'package-lock.json', '.github/workflows/ci.yml', '.storybook/preview.tsx', 'packages/design-system/package.json']) check(`改到 ${file} → 一支都不略過`, () => assert.deepEqual(scope({ files: [PRODUCT, file] }), {}))
check('讀不到閉包 → 照跑', () => assert.deepEqual(scope({ closureOf: () => [] }), {}))
// ── 逐項判:名單很長的檢查只跑這次改動碰得到的那幾項 ──
const src = (name) => `${DS_SOURCE}/${name}`
const LIST = [
  { id: 'tag-own', files: [src('components/Tag/tag.tsx')], rows: ['T1'] },
  { id: 'tag-relay', files: [src('lib/relay.ts')], rows: ['T1', 'R1'] },
  { id: 'card-own', files: [src('components/Card/card.tsx')], rows: ['C1'] },
  { id: 'menu-own', files: [src('components/Menu/menu.tsx')], rows: ['M1'] },
]
const all = new Set([...LIST.flatMap((item) => item.files), src('lib/shared.ts'), src('components/Card/card-look.ts'), src('components/Rating/rating.tsx')])
const untouched = (...names) => untouchedItems(LIST, names.map(src), all)
check('逐項:改到的檔自己那幾項、跟它們有同一列該紅的都跑,其餘不跑', () => assert.deepEqual(untouched('components/Tag/tag.tsx'), ['card-own', 'menu-own']))
check('逐項:改兩檔 → 兩邊碰得到的合起來', () => assert.deepEqual(untouched('components/Tag/tag.tsx', 'components/Card/card.tsx'), ['menu-own']))
check('逐項:沒有一項宣告它、同一個元件資料夾有 → 用那幾項', () => assert.deepEqual(untouched('components/Card/card-look.ts'), ['tag-own', 'tag-relay', 'menu-own']))
for (const name of ['lib/shared.ts', 'components/Rating/rating.tsx', 'styles/base.css']) check(`逐項:包進頁面、名單推不出誰碰得到的 ${name} → null(整支照跑)`, () => assert.equal(untouched(name), null))
check('逐項:沒包進頁面的元件、文件 → 全部碰不到', () => assert.equal(untouched('components/Zzz/zzz.tsx', 'components/Tag/tag.spec.md').length, LIST.length))
check('逐項:不知道包了什麼 → 沒宣告的一律 null', () => assert.equal(untouchedItems(LIST, [src('components/Zzz/zzz.tsx')], null), null))
check('逐項:改哪一檔、該紅哪幾列讀不出來的 → 永遠跑;改到的那一項讀不出該紅哪幾列 → null', () => {
  const odd = [...LIST, { id: 'no-file', files: null, rows: ['X1'] }, { id: 'no-rows', files: [src('components/Pop/pop.tsx')], rows: null }, { id: null, files: [src('components/Menu/menu.tsx')], rows: ['M1'] }]
  assert.deepEqual(untouchedItems(odd, [src('components/Card/card.tsx')], all), ['tag-own', 'tag-relay', 'menu-own'])
  assert.equal(untouchedItems(odd, [src('components/Pop/pop.tsx')], all), null)
})
{
  const aware = 'const u = untouchedFromArgs(ids)'
  const itemScope = (files, over = {}) => scope({ files, targetsOf: () => null, itemsOf: () => ({ items: LIST, spans: [], bundled: all }), readText: (f) => (f.startsWith('scripts/') ? { ...texts, [B]: aware, ...over.texts }[f] : over.gone ? undefined : ''), ...over.scope })
  check('逐項:清單寫不用跑的那幾項;檢查自己讀不懂 --untouched= 的不逐項判', () => assert.deepEqual(itemScope([src('components/Tag/tag.tsx')]), { [B]: { untouched: ['card-own', 'menu-own'] } }))
  check('逐項:全部碰不到 → 跟整支略過同一個做法', () => assert.deepEqual(itemScope([src('components/Zzz/zzz.tsx')]), { [B]: 'judge' }))
  check('逐項:檢查或它 import 的程式改了、改到的檔刪掉了 → 整支照跑', () => {
    assert.deepEqual(itemScope(['scripts/lib/m.mjs']), {})
    assert.deepEqual(itemScope([src('components/Tag/tag.tsx')], { gone: true }), {})
  })
  check('逐項:名單以外的程式碼寫到改動的檔名 → 整支照跑', () => assert.deepEqual(itemScope([src('components/Tag/tag.tsx')], { texts: { [B]: `${aware}; read('tag.tsx')` } }), {}))
  for (const mode of ['full', 'pre-merge']) check(`逐項:mode=${mode} 一項都不略過`, () => assert.deepEqual(itemScope([src('components/Tag/tag.tsx')], { scope: { mode } }), {}))
}
check('逐項:改寫後的指令留著原本的參數,接上不跑的那幾項', () => {
  const { keep, skipped, partial } = JSON.parse(Buffer.from(/--instead=(\S+)/.exec(rewriteControls(`node ${B} --selftest --shard="$SHARD"`, { [B]: { untouched: ['a', 'b-c'] } }, scripts))[1], 'base64url').toString('utf8'))
  assert.deepEqual([keep, skipped, partial.length], [[`node ${B} --selftest --shard="$SHARD" --untouched=a,b-c`], [], 1])
})
check('讀名單:import 進來的名單、map 展開的、三元的該紅列都讀得到;讀不懂的欄是 null', () => {
  const files = { '/r/scripts/lib/x-mutants.mjs': "export const MUTANTS = [{ id: 'a', file: 'a.tsx', expectRed: ['A'] }, ...[['b', 'b.tsx']].map(([id, file]) => ({ id, file, expectRed: ['B'] })), { id: 'c', file: 'c.tsx', expectRed: k ? ['C'] : ['D'] }, { id: 'd', file: pick(), expectRed: ROWS }]" }
  const gate = "import { MUTANTS } from '../../lib/x-mutants.mjs'\nmutantFor(r, m.file, f)"
  const opts = { root: '/r', file: A, exists: () => true, read: (path) => { if (!(path in files)) throw new Error('ENOENT'); return files[path] } }
  const read = controlItems(gate, opts)
  assert.deepEqual(read.items, [{ id: 'a', files: [src('a.tsx')], rows: ['A'] }, { id: null, files: [src('b.tsx')], rows: ['B'] }, { id: 'c', files: [src('c.tsx')], rows: ['C', 'D'] }, { id: 'd', files: null, rows: null }])
  assert.equal(read.spans[0].file, 'scripts/lib/x-mutants.mjs')
  assert.equal(controlItems(gate.replace('x-mutants', 'gone'), opts), null)
  assert.equal(controlTargets("import { MUTANTS } from '../../lib/x-mutants.mjs'"), null)
})
check('包進頁面的原始碼:一路跟著 import;找不到檔 → null', () => {
  const files = { [src('a.tsx')]: "import { b } from './b' // from './none'", [src('b.ts')]: "export * from '@/design-system/c'", [src('c.ts')]: '' }
  const opts = { root: '', exists: (path) => path in files, read: (path) => files[path] }
  assert.deepEqual([...bundledSources("import x from '@/design-system/a'", opts)].sort(), Object.keys(files).sort())
  assert.equal(bundledSources("import x from '@/design-system/gone'", opts), null)
})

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
  symlinkSync(join(ROOT, 'scripts/gates/static'), join(work, 'scripts/gates/static'))
  writeFileSync(join(work, 'package.json'), JSON.stringify({ type: 'module', scripts: { 'test:a': scripts['test:a'] } }))
  const step = (body, env, script) => {
    writeFileSync(join(work, A), body)
    const file = join(work, 'step.sh')
    writeFileSync(file, script)
    return spawnSync(process.execPath, ['scripts/gates/static/ci-tail-keep-annotations.mjs', '--shell', file], { cwd: work, env: { ...process.env, ...env }, encoding: 'utf8' })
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
// 讀宣告:推得出與推不出的寫法各一格
const read = (text) => controlTargets(text, { exists: (file) => !file.includes('missing') })
const at = (...names) => names.map((name) => `${DS_SOURCE}/${name}`)
check('宣告:字串、常數、三元、展開 map 都讀得到', () => assert.deepEqual(read("const C = 'c.tsx'; const MUTANTS = [{ file: 'a.tsx' }, { file: C }, ...['x'].map((k) => ({ file: k ? 'd.tsx' : 'e.tsx' }))]; mutantFor(r, m.file, f)"), at('a.tsx', 'c.tsx', 'd.tsx', 'e.tsx')))
for (const [why, text] of [
  ['沒有突變清單', "mutantFor(r, 'a.tsx', f)"], ['有一筆沒寫 file', "const MUTANTS = [{ file: 'a.tsx' }, { css: 'x' }]"], ['另一份清單沒寫 file', "const MUTANTS = [{ file: 'a.tsx' }]; const DOM_MUTATIONS = [{ dom: 1 }]"],
  ['值要算才知道', 'const MUTANTS = [{ file: pick() }]'], ['檔不存在', "const MUTANTS = [{ file: 'missing.tsx' }]"], ['檔名只在註解', "const MUTANTS = [{ name: 'a.tsx' /* file: a.tsx */ }]"],
  ['攔打包後的檔改內容', "const MUTANTS = [{ file: 'a.tsx' }]; page.route('**', (r) => r.fulfill({ body }))"], ['清單外另外改壞一個算出來的檔', "const MUTANTS = [{ file: 'a.tsx' }]; mutantFor(r, pick(), f)"], ['空清單', 'const MUTANTS = []'],
]) check(`宣告推不出:${why} → null`, () => assert.equal(read(text), null))

// 真的 ci.yml:有對照組的瀏覽器檢查逐支過一次 —— 推不出目標檔的,改什麼都不略過;推得出的,每一個目標檔改了都不略過
{
  const ci = parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
  const aliases = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts
  const gates = new Set(Object.values(ci.jobs).flatMap((job) => job.steps ?? []).flatMap((s) => String(s.run ?? '').split('\n')).flatMap((l) => commandsOfLine(l, aliases) ?? [])
    .filter((c) => /^node scripts\/gates\/browser\/\S+ (?:\S+ )*--selftest(?: |$)/.test(c)).map((c) => c.split(' ')[1]))
  const cache = new Map()
  const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key) }
  const readText = (file) => once(`t:${file}`, () => readFileSync(join(ROOT, file), 'utf8'))
  const targetsOf = (gate) => once(`g:${gate}`, () => controlTargets(readText(gate), { root: ROOT }))
  const closureOf = (gate) => once(`c:${gate}`, () => importClosure(gate))
  const real = (files) => controlScope({ mode: 'selective', run: Object.keys(ci.jobs), files, doc: ci, scripts: aliases, closureOf, readText, targetsOf })
  const far = real([`${DS_SOURCE}/components/Zzz/zzz-unrelated.tsx`])
  const known = [...gates].filter((gate) => targetsOf(gate))
  check(`真 ci.yml ${gates.size} 支對照組:改一個都不相干的檔,略過的正好是推得出目標檔的 ${known.length} 支`, () => {
    assert.ok(gates.size > 100 && known.length > 10, `${gates.size} / ${known.length}`)
    assert.deepEqual(Object.keys(far).sort(), [...known].sort())
  })
  const byTarget = new Map()
  for (const gate of known) for (const file of targetsOf(gate)) byTarget.set(file, [...(byTarget.get(file) ?? []), gate])
  check(`真 ci.yml:${byTarget.size} 個突變目標檔逐個改,宣告它的那幾支都照跑`, () => {
    const leaks = [...byTarget].flatMap(([file, owners]) => { const skipped = real([file]); return owners.filter((gate) => skipped[gate]).map((gate) => `${gate} ← ${file}`) })
    assert.deepEqual(leaks, [])
  })
  // 逐項判的兩支,拿真的名單比:每一支原始碼改了,宣告它的、跟它們同一列該紅的,一項都不准漏
  const names = ['escape-and-focus-contract', 'overlay-nested-dismiss'].map((name) => `scripts/gates/browser/${name}-invariant.mjs`)
  const itemsOf = (gate) => once(`i:${gate}`, () => controlItems(readText(gate), { root: ROOT, file: gate }))
  const { MUTANTS } = await import('../../lib/escape-and-focus-mutants.mjs')
  check(`真的焦點名單:逐項讀到的 ${itemsOf(names[0]).items.length} 筆跟執行時的 ${MUTANTS.length} 個對得上(檔、該紅的列)`, () => {
    const read = new Map(itemsOf(names[0]).items.filter((item) => item.id).map((item) => [item.id, item]))
    const wrong = MUTANTS.filter((m) => read.has(m.id) && (!read.get(m.id).files?.includes(src(m.file)) || m.expectRed.some((row) => !read.get(m.id).rows?.includes(row))))
    assert.deepEqual(wrong.map((m) => m.id), [])
    // 沒讀到 id 的(map 展開)永遠跑;它們改的檔也要在名單裡
    const known = new Set(itemsOf(names[0]).items.flatMap((item) => item.files ?? []))
    assert.deepEqual(MUTANTS.filter((m) => !known.has(src(m.file))).map((m) => m.id), [])
    assert.ok(read.size > MUTANTS.length * 0.9, `${read.size} / ${MUTANTS.length}`)
  })
  const leaksOf = (pick) => [...new Set(MUTANTS.map((m) => m.file))].flatMap((file) => {
    const skipped = new Set(pick(itemsOf(names[0]).items, [src(file)], itemsOf(names[0]).bundled) ?? [])
    const rows = new Set(MUTANTS.filter((m) => m.file === file).flatMap((m) => m.expectRed))
    return MUTANTS.filter((m) => skipped.has(m.id) && (m.file === file || m.expectRed.some((row) => rows.has(row)))).map((m) => `${m.id} ← ${file}`)
  })
  check('真的焦點名單:每一個目標檔逐個改,該跑的一項都沒漏', () => assert.deepEqual(leaksOf(untouchedItems), []))
  check('對照:判法漏掉「同一列該紅的別項」、或漏掉自己那一檔的一項 → 上面那條會紅', () => {
    const ownOnly = (items, files) => items.filter((item) => item.id && !item.files?.includes(files[0])).map((item) => item.id)
    assert.ok(leaksOf(ownOnly).length > 0)
    const oneLess = (items, files, bundled) => { const skip = untouchedItems(items, files, bundled); return skip && files[0] === src('components/Dialog/dialog.tsx') ? [...skip, items.find((item) => item.id && item.files?.includes(files[0])).id] : skip }
    assert.equal(leaksOf(oneLess).length, 1)
  })
  check('真 ci.yml:只改 Dialog 或 DataTable,焦點那支真的少跑、沒整支略過;不相干的檔兩支都不跑弄壞項;改名單或共用工具兩支都照跑全部', () => {
    const items = (files) => controlScope({ mode: 'selective', run: Object.keys(ci.jobs), files, doc: ci, scripts: aliases, closureOf, readText, targetsOf, itemsOf })
    for (const file of ['components/Dialog/dialog.tsx', 'components/DataTable/data-table.tsx']) assert.ok(items([src(file)])[names[0]].untouched.length > MUTANTS.length / 2, file)
    assert.ok(items([src('components/Dialog/dialog.tsx')])[names[1]].untouched.length > 0)
    for (const file of ['scripts/lib/ds-source-harness.mjs', 'scripts/lib/escape-and-focus-mutants.mjs']) assert.equal(items([file])[names[0]], undefined, file)
    assert.equal(items(['scripts/lib/ds-source-harness.mjs'])[names[1]], undefined)
  })
  for (const [gate, file] of [['link-input-clear', 'components/LinkInput/link-input.tsx'], ['dialog-width', 'components/Dialog/dialog.tsx'], ['overlay-height-cap', 'tokens/elevation/overlay-geometry.ts'], ['textarea-fill-height', 'components/Textarea/textarea.tsx']]) {
    check(`改打包後的檔的 ${gate}:改 ${file.split('/').pop()} 照跑`, () => {
      const path = `scripts/gates/browser/${gate}-invariant.mjs`
      assert.ok(gates.has(path))
      assert.equal(real([`${DS_SOURCE}/${file}`])[path], undefined)
    })
  }
}
console.log(`✓ ci-control-scope:${count} 格全過`)
