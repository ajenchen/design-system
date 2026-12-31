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
import { build } from 'esbuild'
import { parse } from 'yaml'
import { importClosure } from '../../gates/static/ci-steps-for-changes.mjs'
import { CONTROL_SCOPE_ENV, commandToRun, commandsOfLine, controlScope, rewriteControls, scopeFromEnv, wideScope } from '../../lib/ci-control-scope.mjs'
import { controlTargets, DS_SOURCE, pageImports, pageSources } from '../../lib/ci-control-targets.mjs'
import { changedCode, changedMutants, changedRows } from '../../lib/mutant-list-changes.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const A = 'scripts/gates/browser/a.mjs'
const B = 'scripts/gates/browser/b.mjs'
const PRODUCT = 'packages/design-system/src/components/Button/button.tsx'
const scripts = { 'test:a': `node ${A} && node ${A} --selftest`, 'test:b': `node ${B} --selftest`, 'test:pipe': `node ${A} --selftest | tail -3` }
const doc = { jobs: { one: { steps: [{ run: 'npm run test:a\nnode scripts/gates/browser/b.mjs --selftest --shard="$SHARD" --lanes=3' }] }, two: { steps: [{ run: `node ${B}` }] } } }
const texts = { [A]: 'const x = 1', [B]: "import { mutantFor } from '../../lib/m.mjs'\nmutantFor(root, 'components/Calendar/calendar.tsx')", 'scripts/lib/m.mjs': 'export const mutantFor = 1' }
const closure = { [A]: [A], [B]: [B, 'scripts/lib/m.mjs'] }
const targets = { [A]: ['packages/design-system/src/components/Tag/tag.tsx'], [B]: ['packages/design-system/src/components/Calendar/calendar.tsx'] }
const scope = (over = {}) => controlScope({ mode: 'selective', run: ['one'], files: [PRODUCT], doc, scripts, closureOf: (g) => closure[g] ?? [], readText: (f) => ({ ...texts, ...over.texts })[f] ?? (f.startsWith(DS_SOURCE) ? '' : undefined), targetsOf: (g) => targets[g], pageOf: (g) => new Set(targets[g]), ...over })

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
check('頁面用得到改到的元件(間接也算)→ 照跑;只有那一支照跑', () => assert.deepEqual(scope({ pageOf: (g) => new Set(g === A ? [PRODUCT] : []) }), { [B]: 'judge' }))
check('頁面用到哪些元件不知道 → 照跑', () => assert.deepEqual(scope({ pageOf: () => null }), {}))
check('沒給 pageOf → 一支都不略過', () => assert.deepEqual(scope({ pageOf: undefined }), {}))
check('改到樣式檔 → 照跑(編進每一頁)', () => assert.deepEqual(scope({ files: [`${DS_SOURCE}/styles/base.css`] }), {}))
check('改到的元件檔刪掉了 → 照跑(看不出誰用過)', () => assert.deepEqual(scope({ readText: (f) => { if (f === PRODUCT) throw new Error('ENOENT'); return texts[f] } }), {}))
check('只改說明文件 → 不看頁面,照樣可以略過', () => assert.deepEqual(scope({ files: [`${DS_SOURCE}/components/Button/button.spec.md`], pageOf: () => null }), { [A]: 'drop', [B]: 'judge' }))
{
  const files = { 'components/A/a.tsx': "import { B } from '../B/b'\nexport type { C } from '@/lib/c'", 'components/B/b.tsx': "const D = () => import('../../lib/d')", 'lib/c.ts': '', 'lib/d.ts': '' }
  const strange = { ...files, 'lib/e.ts': "import '@/app/main'" }
  const page = (code, gate) => pageSources(code, { gate, root: '', exists: (f) => f.slice(DS_SOURCE.length + 1) in strange, read: (f) => strange[f.slice(DS_SOURCE.length + 1)] })
  check('頁面用到的元件:一路跟著 import(型別、動態也算)', () => assert.deepEqual([...page("import { A } from './components/A/a'\nimport x from './helper.mjs'")].map((f) => f.slice(DS_SOURCE.length + 1)).sort(), Object.keys(files).sort()))
  for (const [why, code, gate] of [['沒寫到任何元件', 'const x = 1'], ['檔名是算出來的', "`import x from '@/design-system/components/${name}'`"], ['找不到檔', "import '@/design-system/components/Zzz/zzz'"], ['`@/` 後面認不得', "import '@/design-system/lib/c'; import '@/app/main'"], ['用到的檔裡面再 import 認不得的 `@/`', "import '@/lib/e'"], ['開的是建好的 Storybook', "import '@/design-system/lib/c'", "goto(`${base}/iframe.html?id=x`)"]]) check(`頁面用到的元件:${why} → null`, () => assert.equal(page(code, gate), null))
}
{
  // 只有突變名單改了:只跑定義有變的那幾個。C 的檢查認得 --changed、名單在另一支檔
  const C = 'scripts/gates/browser/c.mjs', LIST = 'scripts/lib/c-mutants.mjs', SHARED = 'scripts/lib/m.mjs'
  const narrow = (over = {}) => controlScope({ mode: 'selective', run: ['c'], files: [LIST], doc: { jobs: { c: { steps: [{ run: `node ${C} --selftest --shard="$SHARD"` }] } } }, scripts,
    closureOf: () => [C, LIST, SHARED], readText: (f) => ({ [C]: over.gate ?? "argv '--changed='", [LIST]: "file: 'components/Tag/tag.tsx'", [SHARED]: '' })[f] ?? '', targetsOf: () => null, changedOf: () => ['a', 'b'], pageOf: () => new Set([PRODUCT]), ...over })[C]
  check('只改突變名單 → 只跑定義有變的', () => assert.equal(narrow(), 'changed:a,b'))
  check('名單改了但沒有突變要跑(只改註解、拿掉一個)→ 只跑基準與靜態覆蓋', () => assert.equal(narrow({ changedOf: () => [] }), 'changed:'))
  for (const [why, over] of [['說不出是哪幾個', { changedOf: () => null }], ['檢查本身也改了', { files: [LIST, C] }], ['共用程式也改了', { files: [LIST, SHARED] }], ['頁面用得到的元件也改了', { files: [LIST, PRODUCT] }],
    ['要改壞的檔也改了', { files: [LIST, 'packages/design-system/src/components/Tag/tag.tsx'] }], ['頁面用到哪些元件不知道', { files: [LIST, `${DS_SOURCE}/components/Zzz/zzz.tsx`], pageOf: () => null }], ['檢查不認得 --changed', { gate: '' }], ['mode=pre-merge', { mode: 'pre-merge' }]]) {
    check(`改了突變名單,可是${why} → 整支照跑`, () => assert.equal(narrow(over), undefined))
  }
  check('改寫:原來的參數留著、後面接 --changed', () => {
    const line = `node ${C} --selftest --shard="$SHARD"`
    assert.deepEqual(JSON.parse(Buffer.from(/--instead=(\S+)/.exec(rewriteControls(line, { [C]: 'changed:a,b' }, scripts))[1], 'base64url').toString('utf8')), { skipped: [], keep: [`${line} --changed=a,b`] })
  })
  const wide = (over = {}) => wideScope({ run: ['c'], files: [LIST], doc: { jobs: { c: { steps: [{ run: `node ${C} --selftest --shard="$SHARD"` }] } } }, scripts, closureOf: () => [C, LIST], readText: () => "argv '--wide='", changedOf: () => ['a', 'b'], ...over })
  check('合併前:定義跟 main 不同的那幾個加量', () => assert.deepEqual(wide(), { [C]: 'wide:a,b' }))
  for (const [why, over] of [['名單沒改', { files: [C] }], ['說不出是哪幾個', { changedOf: () => null }], ['沒有突變變了', { changedOf: () => [] }], ['檢查不認得 --wide', { readText: () => '' }], ['那個 job 這一輪沒選到', { run: [] }]]) check(`合併前:${why} → 照原文跑`, () => assert.deepEqual(wide(over), {}))
  const own = (over = {}) => wide({ files: [C], readText: () => "argv '--wide=all'", changedOf: () => { throw new Error('名單在自己檔裡的不比對') }, ...over })
  check('合併前:名單在檢查自己檔裡、那支檔改了 → 每個突變量全部的列', () => assert.deepEqual(own(), { [C]: 'wide:all' }))
  for (const [why, code, want] of [['只改註解與空白', [], {}], ['程式改了', ['code'], { [C]: 'wide:all' }], ['說不出', null, { [C]: 'wide:all' }]]) check(`合併前:名單在自己檔裡,${why} → ${JSON.stringify(want)}`, () => assert.deepEqual(own({ codeOf: () => code }), want))
  for (const [why, now, want] of [['沒變', "check('R1', 1)", []], ['只改註解與空行', "// 說明\n\ncheck('R1', /* 一 */ 1)", []], ['判準改了', "check('R1', 2)", ['code']], ['字串裡像註解的字改了', "check('R1 // x', 1)", ['code']], ['讀不懂', 'check(', null]]) check(`程式新舊比對:${why} → ${JSON.stringify(want)}`, () => assert.deepEqual(changedCode("check('R1', 1)", now), want))
  for (const [was, now] of [['function f(){ return 1 }', 'function f(){ return\n1 }'], ['function f(){ return /* a */ 1 }', 'function f(){ return /* a\n */ 1 }'], ['a\n++\nb', 'a++\nb']]) check(`換行改變意思不算只改空白:${JSON.stringify(now)}`, () => assert.deepEqual(changedCode(was, now), ['code']))
  for (const [was, now] of [['f(1, 2)', 'f(1,\n  2)'], ['if (a) { b() }', 'if (a) {\n  // 說明\n  b()\n}']]) check(`換行不改變意思 → 沒改:${JSON.stringify(now)}`, () => assert.deepEqual(changedCode(was, now), []))
  // 元件原始碼與樣式檔(merge-point 要不要逐狀態對照、user-review-page 的「只改註解」都用這一支)
  const jsx = (body, tail = '') => `/** 說明 */\nexport const A = () => ${body}${tail}\n`
  for (const [why, path, was, now, want] of [
    ['畫面上的字裡有網址,網址後面的字改了', 'a.tsx', jsx('<p>見 https://a.example/x 說明</p>'), jsx('<p>見 https://a.example/x 刪除全部</p>'), ['code']],
    ['字串裡多一個空白', 'a.tsx', "const a = 'x y'", "const a = 'x  y'", ['code']],
    ['標籤前換行,畫面上少一個空白', 'a.tsx', jsx('<p>甲 <b>乙</b></p>'), jsx('<p>甲\n  <b>乙</b></p>'), ['code']],
    ['畫面上的字多一個空白', 'a.tsx', jsx('<p>甲 乙</p>'), jsx('<p>甲  乙</p>'), ['code']],
    ['樣板字串裡換行', 'a.ts', 'const a = `x y`', 'const a = `x\ny`', ['code']],
    ['屬性字串裡多一個空白', 'a.tsx', jsx('<p className="a b" />'), jsx('<p className="a  b" />'), ['code']],
    ['只改行尾、JSDoc 與 JSX 裡的註解', 'a.tsx', jsx('<p>{/* 一 */}甲</p>', ' // 舊'), jsx('<p>{/* 二 */}甲</p>', ' // 新').replace('說明', '另一段說明'), []],
    ['加一段 JSDoc', 'a.ts', 'export type A = { b: 1 }', '/** 一 */\nexport type A = {\n  /** 二 */\n  b: 1\n}', []],
    ['只改縮排與空行', 'a.tsx', jsx('<div><p>甲 乙</p></div>'), jsx('<div>\n    <p>\n      甲 乙\n    </p>\n  </div>'), []],
    ['讀不懂', 'a.tsx', jsx('<p>甲</p>'), jsx('<p>甲</div>'), null],
    ['不認得的檔', 'a.svg', '<svg/>', '<svg />', null],
    ['樣式檔:只改註解與縮排', 'a.css', '.a { color: red } /* 一 */', '.a {\n  color: red\n}\n/* 二 */', []],
    ['樣式檔:字串裡多一個空白', 'a.css', '.a::before { content: "x y" }', '.a::before { content: "x  y" }', ['code']],
    ['樣式檔:字串裡像註解的字改了', 'a.css', '.a::before { content: "/* x */" }', '.a::before { content: "/* y */" }', ['code']],
    ['樣式檔:字串沒關', 'a.css', '.a { content: "x }', '.a { content: "x  }', null],
  ]) check(`元件原始碼新舊比對:${why} → ${JSON.stringify(want)}`, () => assert.deepEqual(changedCode(was, now, path), want))
  // 接線:真的把比對結果接進合併前的判定(寫死成「沒改」的話,浮層那支永遠不寬量)
  check('ci-steps-for-changes 接的是 changedCode', () => assert.match(readFileSync(join(ROOT, 'scripts/gates/static/ci-steps-for-changes.mjs'), 'utf8'), /codeOf: \(gate\) => changedSince\(input\.groups, gate, changedCode\)/))
  for (const [why, over] of [['那支檔沒改', { files: [SHARED] }], ['那個 job 這一輪沒選到', { run: [] }]]) check(`合併前:名單在自己檔裡,${why} → 照原文跑`, () => assert.deepEqual(own(over), {}))
  // 真的那一支:改名、拿掉旗標、或 ci.yml 不再把清單帶進去,這裡就紅
  check('浮層點外關閉那支改了 → ci.yml 那一行真的多帶 --wide=all', () => {
    const doc = parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')), gate = 'scripts/gates/browser/overlay-nested-dismiss-invariant.mjs', job = 'verify-browser-nested-dismiss'
    const real = (files) => wideScope({ run: [job], files, doc, scripts, closureOf: (g) => importClosure(g), readText: (f) => readFileSync(join(ROOT, f), 'utf8'), changedOf: () => null })
    assert.deepEqual([real([gate]), real([PRODUCT])], [{ [gate]: 'wide:all' }, {}])
    assert.ok(doc.jobs[job].env[CONTROL_SCOPE_ENV])
    const line = doc.jobs[job].steps.flatMap((step) => String(step.run ?? '').split('\n')).find((text) => text.includes(gate))
    assert.deepEqual(JSON.parse(Buffer.from(/--instead=(\S+)/.exec(rewriteControls(line, real([gate]), scripts))[1], 'base64url').toString('utf8')).keep, [`${line.trim()} --wide=all`])
  })
  check('改寫:合併前是原來整支加 --wide,不略過', () => {
    const line = `node ${C} --selftest --shard="$SHARD"`
    assert.deepEqual(JSON.parse(Buffer.from(/--instead=(\S+)/.exec(rewriteControls(line, { [C]: 'wide:a,b' }, scripts))[1], 'base64url').toString('utf8')), { skipped: [], keep: [`${line} --wide=a,b`] })
  })
  check('合併前:檢查檔裡新加或改過的列 → 鄰居突變也量', () => assert.deepEqual(wide({ files: [C], readText: () => "'--wide=' '--rows='", rowsOf: () => ['R1', 'R2'] }), { [C]: 'wide:|R1,R2' }))
  check('改寫:突變與列各接各的;只有列時不接空的 --wide', () => {
    const line = `node ${C} --selftest --shard="$SHARD"`
    const kept = (verdict) => JSON.parse(Buffer.from(/--instead=(\S+)/.exec(rewriteControls(line, { [C]: verdict }, scripts))[1], 'base64url').toString('utf8')).keep
    assert.deepEqual([kept('wide:a|R1,R2'), kept('wide:|R1')], [[`${line} --wide=a --rows=R1,R2`], [`${line} --rows=R1`]])
  })
  const gate = (one, two, rest = '') => `${rest}await part(async () => { check('R1', ${one}) })\nawait part(async () => { check('R2', ${two}); check('R3', 1) })\n`
  for (const [why, now, want] of [['沒變', gate(1, 1), []], ['只改註解', gate(1, 1).replace("check('R1'", "/* 說明 */ check('R1'"), []], ['改一段', gate(1, 2), ['R2', 'R3']], ['新加一段', `${gate(1, 1)}await part(async () => { check('R4', 1) })`, ['R4']],
    ['段以外的程式改了', gate(1, 1, 'const z = 1\n'), []], ['沒有段', 'const x = 1', null]]) check(`列新舊比對:${why} → ${JSON.stringify(want)}`, () => assert.deepEqual(changedRows(gate(1, 1), now), want))
  const list = (body, rest = '') => `import { r } from './x.mjs'\n${rest}export const MUTANTS = [\n${body}\n]\n`
  const one = "  { id: 'one', expectRed: ['A'], apply: (s) => r(s, /a b/, 'x') },", two = "  { id: 'two', expectRed: ['B'] },", many = "  ...['p'].map((id) => ({ id, expectRed: ['C'] })),"
  const was = list(`${one}\n${two}\n${many}`)
  for (const [why, now, want] of [
    ['沒變', was, []], ['改該紅的列', was.replace("['A']", "['A', 'B']"), ['one']], ['改正規式裡的空白', was.replace('/a b/', '/a  b/'), ['one']], ['新增一個', was.replace(two, `${two}\n  { id: 'three', expectRed: ['B'] },`), ['three']],
    ['拿掉一個', was.replace(two, ''), []], ['只改註解與排版', was.replace(two, `  // 說明\n  { id: 'two',\n    expectRed: ['B'] },`), []], ['改名', was.replace("'two'", "'2'"), ['2']],
    ['改展開寫的那幾個', was.replace("['C']", "['D']"), null], ['改名單以外的程式', list(`${one}\n${two}\n${many}`, 'const z = 1\n'), null], ['id 重複', was.replace("'two'", "'one'"), null], ['名單不見了', 'export const X = []', null],
  ]) check(`名單新舊比對:${why} → ${JSON.stringify(want)}`, () => assert.deepEqual(changedMutants(was, now), want))
}
check('推不出突變目標檔 → 照跑', () => assert.deepEqual(scope({ targetsOf: (g) => (g === A ? null : targets[g]) }), { [B]: 'judge' }))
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
  const FAR = `${DS_SOURCE}/components/Zzz/zzz-unrelated.tsx`
  const readText = (file) => once(`t:${file}`, () => (file === FAR ? '' : readFileSync(join(ROOT, file), 'utf8')))
  const targetsOf = (gate) => once(`g:${gate}`, () => controlTargets(readText(gate), { root: ROOT }))
  const closureOf = (gate) => once(`c:${gate}`, () => importClosure(gate))
  const codeOf = (gate) => [...closureOf(gate)].filter((file) => /\.(?:mjs|cjs|js)$/.test(file)).map((file) => maskComments(readText(file))).join('\n')
  const pageOf = (gate) => once(`p:${gate}`, () => pageSources(codeOf(gate), { gate: maskComments(readText(gate)), root: ROOT }))
  const real = (files, page = pageOf) => controlScope({ pageOf: page, mode: 'selective', run: Object.keys(ci.jobs), files, doc: ci, scripts: aliases, closureOf, readText, targetsOf })
  const far = real([FAR])
  const known = [...gates].filter((gate) => targetsOf(gate))
  const paged = known.filter((gate) => pageOf(gate))
  check(`真 ci.yml ${gates.size} 支對照組:改一個都不相干的檔,略過的正好是推得出目標檔(${known.length} 支)、也知道頁面用到哪些元件的 ${paged.length} 支`, () => {
    assert.ok(gates.size > 100 && known.length > 10 && paged.length > 5, `${gates.size} / ${known.length} / ${paged.length}`)
    assert.deepEqual(Object.keys(far).sort(), [...paged].sort())
  })
  // 推的要包得住打包工具(跟檢查開頁面時同一份路徑設定)實際收進去的檔:漏一個 = 只改那個檔時對照組被誤略過
  const missed = async (files) => (await Promise.all(paged.map(async (gate) => {
    const { metafile } = await build({ stdin: { contents: [...new Set(pageImports(codeOf(gate)))].map((from) => `import '${from}'`).join('\n'), resolveDir: join(ROOT, DS_SOURCE), loader: 'tsx' }, bundle: true, write: false, metafile: true, outdir: 'out', format: 'esm', jsx: 'automatic', logLevel: 'silent', absWorkingDir: ROOT, tsconfig: join(ROOT, 'packages/design-system/tsconfig.json'), packages: 'external', ignoreAnnotations: true, loader: { '.css': 'empty', '.svg': 'dataurl', '.png': 'dataurl' } })
    const inside = Object.keys(metafile.inputs).filter((file) => file.startsWith(`${DS_SOURCE}/`))
    assert.ok(inside.length, `${gate}:打包工具一個元件原始碼都沒收到`)
    return inside.filter((file) => !files(gate).has(file)).map((file) => `${gate} ← ${file}`)
  }))).flat()
  const [none, some] = [await missed(pageOf), await missed((gate) => new Set([...pageOf(gate)].filter((file) => file !== `${DS_SOURCE}/lib/utils.ts`)))]
  check(`真 ci.yml:推得出的 ${paged.length} 支,頁面實際打包進去的檔都推到了`, () => assert.deepEqual(none, []))
  check('對照:推的少一個 lib/utils.ts → 上面那條會紅', () => assert.ok(some.length > 0))
  const COMMON = ['lib/utils.ts', 'lib/max-lines-class.ts'].map((file) => `${DS_SOURCE}/${file}`).concat(['Button/button', 'Popover/popover', 'Dialog/dialog', 'Tooltip/tooltip', 'Select/select'].map((name) => `${DS_SOURCE}/components/${name}.tsx`))
  const leaksOf = (page) => COMMON.flatMap((file) => Object.keys(real([file], page)).filter((gate) => { const used = pageOf(gate); return !used || used.has(file) }).map((gate) => `${gate} ← ${file}`))
  check('真 ci.yml:只改大家都用的檔(按鈕、小面板、共用小工具…),頁面用得到它的檢查一支都不略過', () => assert.deepEqual(leaksOf(pageOf), []))
  check('對照:不看頁面用不用得到(修前)→ 上面那條會紅', () => assert.ok(leaksOf(() => new Set()).length > 10))
  const byTarget = new Map()
  for (const gate of known) for (const file of targetsOf(gate)) byTarget.set(file, [...(byTarget.get(file) ?? []), gate])
  check(`真 ci.yml:${byTarget.size} 個突變目標檔逐個改,宣告它的那幾支都照跑`, () => {
    const leaks = [...byTarget].flatMap(([file, owners]) => { const skipped = real([file]); return owners.filter((gate) => skipped[gate]).map((gate) => `${gate} ← ${file}`) })
    assert.deepEqual(leaks, [])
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
