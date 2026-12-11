#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「代號 → 類別的登記表只住出口 `../../lib/dev-warnings.ts` 的 `DS_DEV_WARNINGS`」 sha:e400125b1420
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「經 `../../lib/dev-warnings.ts` 的出口 `dsDevWarn` 印」 sha:e400125b1420
 * @gate-contract
 *   保證: DS 開發提醒只有一個出口(`packages/design-system/src/lib/dev-warnings.ts` 的 `dsDevWarn`),每一則帶一個登記過的代號,
 *         代號登記表(代號 → 類別 寫錯 misuse / 代價 tradeoff → 說明)只住出口那一份(2026-12-11 BL-429;認領規則 → 該資料夾 README.md
 *         「dev-warnings.ts:開發提醒的出口與認領」)。這是消費端認領檔(scripts/audit-consumer-a11y.mjs)判「認領了甲類 / 不存在的代號」
 *         的依據 —— 新提醒不登記就進不來,DS 這側不漂移。
 *   紅: 下列任一筆,逐一指名 file:line,exit 1 ——
 *     W1 出貨原始碼(packages/design-system/src 底下的 .ts / .tsx,範例 *.stories.tsx、測試 *.test.* / *.spec.ts、宣告檔 .d.ts 除外)
 *        在出口以外用到 `console.warn` / `console.error`(呼叫、別名、`console['warn']` 都算)。
 *     W2 出口以外用 `process.env.NODE_ENV` / `import.meta.env` 判開發模式 —— 開發檢查一律問 `dsDevChecksEnabled()`,
 *        否則消費端測試(開正式建置、放收集器)看不見那一則(BL-429:正式建置裡 NODE_ENV 判斷已被打包器刪掉)。
 *     W3 `dsDevWarn(` 的第一個參數不是登記過的代號字面值:只收字串字面值、兩邊都是字面值的三元式,或外層函式型別寫明 `DsDevWarningCode`
 *        的參數(呼叫端的字面值由型別擋,`npm run build:lib`);`as` 轉型一律紅。
 *     W4 登記表本身:讀不到 `DS_DEV_WARNINGS`、代號不是 `元件/情況` 的 kebab-case、重複、`kind` 不是 misuse / tradeoff、`summary` 空。
 *     W5 登記了卻沒有任何出貨檔用到的代號(孤兒;字面值只在出口檔出現不算)。
 *   綠: W1–W5 都 0 筆。純靜態讀檔(TypeScript 只做語法樹,不開型別檢查),同一棵樹重跑結果相同,不量時間。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 掃到 0 個出貨檔、或出口檔不存在 —— 不讀成通過。
 *   `--selftest`: 合成樹逐條一紅一綠(W1 三種寫法、W2 兩種、W3 五種、W4 四種、W5 一種,範例檔不算);
 *       外加真實資料兩面:把真的 button.tsx 第一個 dsDevWarn 換回 console.warn → 必紅且只指名 button.tsx;
 *       在真的登記表加一個沒人用的代號 → 必紅且只指名那個代號;還原 → 綠。
 *
 * 用法:node scripts/ds-dev-warning-invariant.mjs [--selftest]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { isDirectRun } from './lib/direct-run.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = 'packages/design-system/src'
export const EXIT_FILE = `${SRC}/lib/dev-warnings.ts`
const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/
const KINDS = new Set(['misuse', 'tradeoff'])

/** 出貨原始碼:範例、測試、宣告檔不算 */
export function isShippedSource(rel) {
  if (!/\.(ts|tsx)$/.test(rel) || rel.endsWith('.d.ts')) return false
  if (/\.stories\.tsx$/.test(rel) || /\.test\.(ts|tsx)$/.test(rel) || /\.spec\.ts$/.test(rel)) return false
  return true
}

function readTree() {
  const files = new Map()
  const walk = (dir) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      const rel = `${dir}/${name}`
      const st = statSync(join(ROOT, rel))
      if (st.isDirectory()) walk(rel)
      else if (isShippedSource(rel)) files.set(rel, readFileSync(join(ROOT, rel), 'utf8'))
    }
  }
  walk(SRC)
  return files
}

const parse = (rel, text) => ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
const lineOf = (sf, node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1

/** 讀登記表:{ codes: Map<code, { kind, summary, line }>, problems: [] } */
export function readRegistry(text, rel = EXIT_FILE) {
  const sf = parse(rel, text)
  const problems = []
  const codes = new Map()
  let found = false
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'DS_DEV_WARNINGS' && node.initializer) {
      let init = node.initializer
      while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression
      if (!ts.isObjectLiteralExpression(init)) { problems.push({ rule: 'W4', file: rel, line: lineOf(sf, node), why: 'DS_DEV_WARNINGS 不是物件字面值' }); return }
      found = true
      for (const prop of init.properties) {
        const line = lineOf(sf, prop)
        if (!ts.isPropertyAssignment(prop) || !ts.isStringLiteral(prop.name)) { problems.push({ rule: 'W4', file: rel, line, why: '登記表的鍵要寫成字串字面值(代號)' }); continue }
        const code = prop.name.text
        if (!CODE_RE.test(code)) problems.push({ rule: 'W4', file: rel, line, why: `代號「${code}」不是「元件/情況」的 kebab-case` })
        if (codes.has(code)) problems.push({ rule: 'W4', file: rel, line, why: `代號「${code}」重複登記` })
        let kind = null
        let summary = ''
        if (ts.isObjectLiteralExpression(prop.initializer)) {
          for (const p of prop.initializer.properties) {
            if (!ts.isPropertyAssignment(p) || !ts.isIdentifier(p.name)) continue
            if (p.name.text === 'kind' && ts.isStringLiteral(p.initializer)) kind = p.initializer.text
            if (p.name.text === 'summary' && ts.isStringLiteral(p.initializer)) summary = p.initializer.text.trim()
          }
        }
        if (!KINDS.has(kind)) problems.push({ rule: 'W4', file: rel, line, why: `代號「${code}」的 kind 要是 misuse(寫錯)或 tradeoff(代價),現在是 ${JSON.stringify(kind)}` })
        if (!summary) problems.push({ rule: 'W4', file: rel, line, why: `代號「${code}」沒有 summary(一句話說明)` })
        codes.set(code, { kind, summary, line })
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  if (!found && !problems.length) problems.push({ rule: 'W4', file: rel, line: 1, why: '讀不到 DS_DEV_WARNINGS 登記表' })
  return { codes, problems }
}

/** 外層函式裡,型別寫明 DsDevWarningCode 的參數名 */
function typedCodeParam(node, name) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isFunctionLike(p)) {
      for (const param of p.parameters ?? []) {
        if (ts.isIdentifier(param.name) && param.name.text === name && param.type && param.type.getText() === 'DsDevWarningCode') return true
      }
    }
  }
  return false
}

/**
 * 掃一棵樹(Map<相對路徑, 原始碼>)。回傳 { problems, scanned, registry }。
 * `files` 只放出貨原始碼(isShippedSource);出口檔(EXIT_FILE)必須在裡面。
 */
export function scanDevWarnings(files) {
  const problems = []
  if (!files.has(EXIT_FILE)) return { problems, scanned: files.size, registry: null, instrument: `讀不到出口 ${EXIT_FILE}` }
  if (files.size <= 1) return { problems, scanned: files.size, registry: null, instrument: '掃到 0 個出貨檔(出口以外)' }
  const registry = readRegistry(files.get(EXIT_FILE))
  problems.push(...registry.problems)
  const used = new Set()
  const registered = (code) => registry.codes.has(code)
  for (const [rel, text] of files) {
    if (!isShippedSource(rel)) continue
    const sf = parse(rel, text)
    const isExit = rel === EXIT_FILE
    const visit = (node) => {
      // 字面值用到哪些代號(孤兒判定;出口檔自己不算)
      if (!isExit && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && registered(node.text)) used.add(node.text)
      if (!isExit) {
        // W1 console.warn / console.error(呼叫、別名、元素存取)
        if (ts.isPropertyAccessExpression(node) && (node.name.text === 'warn' || node.name.text === 'error')) {
          const target = node.expression
          const isConsole = (ts.isIdentifier(target) && target.text === 'console') || (ts.isPropertyAccessExpression(target) && target.name.text === 'console')
          if (isConsole) problems.push({ rule: 'W1', file: rel, line: lineOf(sf, node), why: `直接用 ${node.getText(sf)} —— 開發提醒一律經 lib/dev-warnings.ts 的 dsDevWarn(代號, 字句)` })
        }
        if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'console'
          && ts.isStringLiteralLike(node.argumentExpression) && /^(warn|error)$/.test(node.argumentExpression.text)) {
          problems.push({ rule: 'W1', file: rel, line: lineOf(sf, node), why: `直接用 ${node.getText(sf)} —— 開發提醒一律經 dsDevWarn` })
        }
        // W2 開發模式判斷不經出口
        if (ts.isPropertyAccessExpression(node) && node.name.text === 'NODE_ENV' && /\bprocess\.env\??$/.test(node.expression.getText(sf).replace(/\?$/, '?'))) {
          problems.push({ rule: 'W2', file: rel, line: lineOf(sf, node), why: '用 process.env.NODE_ENV 判開發模式 —— 改問 dsDevChecksEnabled()(正式建置放了收集器時也要跑)' })
        }
        if (ts.isPropertyAccessExpression(node) && node.name.text === 'env' && ts.isMetaProperty(node.expression)) {
          problems.push({ rule: 'W2', file: rel, line: lineOf(sf, node), why: '用 import.meta.env 判開發模式 —— DS 的 lib 建置會把它換成常數(消費端永遠看不到);改問 dsDevChecksEnabled()' })
        }
        // W3 dsDevWarn 的代號
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'dsDevWarn') {
          const arg = node.arguments[0]
          const line = lineOf(sf, node)
          const literalOk = (a) => (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) && registered(a.text)
          let ok = false
          let why = ''
          if (!arg) why = 'dsDevWarn 沒有代號'
          else if (ts.isAsExpression(arg) || ts.isTypeAssertionExpression(arg)) why = `代號用 as 轉型(${arg.getText(sf)})—— 只收登記過的字面值`
          else if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) { ok = literalOk(arg); why = `代號「${arg.text}」沒登記在 DS_DEV_WARNINGS` }
          else if (ts.isConditionalExpression(arg)) {
            ok = literalOk(arg.whenTrue) && literalOk(arg.whenFalse)
            why = `三元式的兩邊都要是登記過的代號字面值(${arg.getText(sf)})`
          } else if (ts.isIdentifier(arg)) {
            ok = typedCodeParam(node, arg.text)
            why = `代號是變數 ${arg.text},但它不是外層函式型別寫明 DsDevWarningCode 的參數`
          } else why = `代號不是字面值(${arg.getText(sf)})`
          if (!ok) problems.push({ rule: 'W3', file: rel, line, why })
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  // W5 孤兒
  for (const [code, { line }] of registry.codes) {
    if (!used.has(code)) problems.push({ rule: 'W5', file: EXIT_FILE, line, why: `代號「${code}」登記了,出口以外沒有任何出貨檔用到(刪掉或接上它的提醒)` })
  }
  return { problems, scanned: files.size, registry }
}

function report({ problems, scanned, registry, instrument }) {
  if (instrument) {
    console.error(`INSTRUMENT-FAIL: ${instrument} —— 沒量到不是通過`)
    return 2
  }
  if (problems.length) {
    for (const p of problems) console.error(`✗ ${p.rule} ${p.file}:${p.line} ${p.why}`)
    console.error(`\n✗ ds-dev-warning:${problems.length} 處不經出口或代號沒登記(規則:${SRC}/lib/README.md「dev-warnings.ts:開發提醒的出口與認領」)`)
    return 1
  }
  const kinds = [...registry.codes.values()].reduce((m, { kind }) => ({ ...m, [kind]: (m[kind] ?? 0) + 1 }), {})
  console.log(`✓ ds-dev-warning:${scanned} 個出貨檔,開發提醒全經 dsDevWarn;登記 ${registry.codes.size} 個代號(寫錯 ${kinds.misuse ?? 0} / 代價 ${kinds.tradeoff ?? 0}),每個都有人用`)
  return 0
}

// ── 對照組 ──────────────────────────────────────────────────────────────────────────────────────────
function selftest() {
  const EXIT = `// @internal
export type DsDevWarningCode = keyof typeof DS_DEV_WARNINGS
export const DS_DEV_WARNINGS = {
  'demo/misuse-case': { kind: 'misuse', summary: '寫錯' },
  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },
} as const
export function dsDevChecksEnabled() { return process.env.NODE_ENV !== 'production' }
export function dsDevWarn(code: DsDevWarningCode, message: string) { console.warn(message) }
`
  const COMP = `import { dsDevChecksEnabled, dsDevWarn } from '../lib/dev-warnings'
export function A() { if (dsDevChecksEnabled()) dsDevWarn('demo/misuse-case', 'x'); return null }
export function B(n: number) { if (dsDevChecksEnabled()) dsDevWarn(n > 1 ? 'demo/tradeoff-case' : 'demo/misuse-case', 'y') }
`
  const tree = (extra = {}, exit = EXIT) => new Map([[EXIT_FILE, exit], [`${SRC}/components/A.tsx`, COMP], ...Object.entries(extra)])
  const rulesOf = (files) => scanDevWarnings(files).problems.map((p) => p.rule).sort().join(',')
  const cases = [
    ['基準(合成樹)', tree(), ''],
    ['W1 console.warn', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { console.warn('x') }` }), 'W1'],
    ['W1 console.error', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { console.error('x') }` }), 'W1'],
    ['W1 別名 const w = console.warn', tree({ [`${SRC}/components/C.tsx`]: `const w = console.warn\nexport const C = () => w('x')` }), 'W1'],
    ["W1 console['warn']", tree({ [`${SRC}/components/C.tsx`]: `export const C = () => console['warn']('x')` }), 'W1'],
    ['W1 globalThis.console.warn', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => globalThis.console.warn('x')` }), 'W1'],
    ['範例檔裡的 console.warn 不算', new Map([...tree(), [`${SRC}/components/C.stories.tsx`, `console.warn('x')`]]), ''],
    ['console.log 不算', tree({ [`${SRC}/components/_probe.tsx`]: `console.log('x')` }), ''],
    ['W2 process.env.NODE_ENV', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { if (process.env.NODE_ENV !== 'production') return 1 }` }), 'W2'],
    ['W2 process.env?.NODE_ENV', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { if (process.env?.NODE_ENV !== 'production') return 1 }` }), 'W2'],
    ['W2 import.meta.env', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { if (import.meta.env?.DEV) return 1 }` }), 'W2'],
    ['W3 沒登記的代號', tree({ [`${SRC}/components/C.tsx`]: `dsDevWarn('demo/unknown-case', 'x')` }), 'W3'],
    ['W3 三元式一邊沒登記', tree({ [`${SRC}/components/C.tsx`]: `dsDevWarn(ok ? 'demo/misuse-case' : 'demo/nope', 'x')` }), 'W3'],
    ['W3 as 轉型', tree({ [`${SRC}/components/C.tsx`]: `dsDevWarn('demo/nope' as DsDevWarningCode, 'x')` }), 'W3'],
    ['W3 沒標型別的變數', tree({ [`${SRC}/components/C.tsx`]: `function f(code: string) { dsDevWarn(code, 'x') }` }), 'W3'],
    ['W3 樣板字串', tree({ [`${SRC}/components/C.tsx`]: 'dsDevWarn(`demo/${k}`, \'x\')' }), 'W3'],
    ['型別寫明 DsDevWarningCode 的參數可以轉交', tree({ [`${SRC}/components/C.tsx`]: `const once = (code: DsDevWarningCode, m: string) => { dsDevWarn(code, m) }\nonce('demo/misuse-case', 'x')` }), ''],
    ['W4 kind 不對', tree({}, EXIT.replace("kind: 'tradeoff'", "kind: 'maybe'")), 'W4'],
    ['W4 summary 空', tree({}, EXIT.replace("summary: '代價'", "summary: ''")), 'W4'],
    ['W4 代號不是 元件/情況', tree({}, EXIT.replace("'demo/tradeoff-case'", "'DemoTradeoff'")), 'W3,W4,W5'],
    ['W4 重複登記', tree({}, EXIT.replace("  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },", "  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },\n  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },")), 'W4'],
    ['W5 孤兒代號', tree({}, EXIT.replace("} as const", "  'demo/orphan-case': { kind: 'misuse', summary: '沒人用' },\n} as const")), 'W5'],
  ]
  let ok = true
  for (const [name, files, want] of cases) {
    const got = rulesOf(files)
    const pass = got === want
    ok &&= pass
    console.log(`${pass ? '✓' : '✗'} ${name}:期望 ${want || '綠'},得到 ${got || '綠'}`)
  }
  const missingExit = scanDevWarnings(new Map([[`${SRC}/components/A.tsx`, COMP]]))
  const instrumentOk = Boolean(missingExit.instrument)
  ok &&= instrumentOk
  console.log(`${instrumentOk ? '✓' : '✗'} 儀器失效:沒有出口檔 → 判成儀器失效(exit 2),不讀成通過`)

  // 真實資料兩面
  const real = readTree()
  const base = scanDevWarnings(real)
  const baseOk = base.problems.length === 0 && !base.instrument
  ok &&= baseOk
  console.log(`${baseOk ? '✓' : '✗'} 真實樹(${real.size} 檔)現況綠`)
  const BTN = `${SRC}/components/Button/button.tsx`
  const broken = new Map(real)
  // 只換呼叫、代號字面值留著(否則那個代號同時變孤兒,兩條一起紅就分不出是哪一條抓到的)
  broken.set(BTN, real.get(BTN).replace(/dsDevWarn\((\s*'button\/)/, 'console.warn($1'))
  const b1 = scanDevWarnings(broken).problems
  const b1Ok = b1.length > 0 && b1.every((p) => p.file === BTN && p.rule === 'W1')
  ok &&= b1Ok
  console.log(`${b1Ok ? '✓' : '✗'} 真實 button.tsx 第一個 dsDevWarn 換回 console.warn → 紅、只指名 button.tsx(${b1.map((p) => `${p.rule} ${p.file}:${p.line}`).join(';') || '沒紅'})`)
  const orphan = new Map(real)
  orphan.set(EXIT_FILE, real.get(EXIT_FILE).replace('} as const satisfies', "  'demo/never-used': { kind: 'misuse', summary: '沒人用' },\n} as const satisfies"))
  const b2 = scanDevWarnings(orphan).problems
  const b2Ok = b2.length === 1 && b2[0].rule === 'W5' && b2[0].why.includes('demo/never-used')
  ok &&= b2Ok
  console.log(`${b2Ok ? '✓' : '✗'} 真實登記表加一個沒人用的代號 → 紅、只指名它(${b2.map((p) => p.why).join(';') || '沒紅'})`)
  const restored = scanDevWarnings(real).problems.length === 0
  ok &&= restored
  console.log(`${restored ? '✓' : '✗'} 還原 → 綠`)
  console.log(ok ? '\n✓ ds-dev-warning --selftest:每條一紅一綠、真實資料兩面都成立' : '\n✗ ds-dev-warning --selftest 有格子不符')
  return ok ? 0 : 1
}

if (isDirectRun(import.meta.url)) {
  process.exitCode = process.argv.includes('--selftest') ? selftest() : report(scanDevWarnings(readTree()))
}
