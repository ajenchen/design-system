#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「代號 → 類別的登記表只住出口 `../../lib/dev-warnings.ts` 的 `DS_DEV_WARNINGS`」 sha:c39829da9788
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「經 `../../lib/dev-warnings.ts` 的出口 `dsDevWarn` 印」 sha:c39829da9788
 * @implements-reviewed 2026-12-11: 「四、行高模式」規格核對後協調者採乙案,提醒分兩類那段改成「開發提醒只在非正式建置跑(正式建置不帶登記表與字句)」;本檔 W2 同一個 PR 改成「dsDevWarn 呼叫必須在開發判斷底下、import.meta.env 一律紅」配對這句(--selftest 四紅三綠 + 真實 rating.tsx 兩面),登記表與出口兩句引文沒變
 * @implements-reviewed 2026-12-12: 「四、行高模式」模型段改成「第一行在看得到的區域(列高扣掉分隔線)置中、上下內距相等」(BL-447,0.1.0-beta.162),公式段改寫成 --table-cell-py =(H − 第一行盒 − 分隔線)÷ 2、--table-cell-pb 退場,機械閘段跟著改容差;開發提醒的出口與登記表兩句沒變,本檔判定不用改
 * @implements-reviewed 2026-12-13: 「四、行高模式」「想矮一點」段裡範例「影片素材庫」的數字改成傳 48(每一列多 8px、列高 71 → 79、縮圖上下各 12,附 user 原話;BL-461,0.1.0-beta.162);本檔判的是開發提醒的登記表與出口,範例數字跟它無關,判定不用改
 * @implements-reviewed 2026-12-17: 0.1.0-beta.168 BL-599 把第一行中線原則收成 element-anatomy.spec.md 一份正本;本段原句不動,只在第一行規則那一句後多一句指向正本與本元件的錨線值:「第一行規則的錨線 = 第一行盒 `--table-first-line`;原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`」「第一行中線」「,上方整列置中是它的例外 2。」;本檔宣告實作的句子一字未改,判定不用改
 * @implements-reviewed 2026-12-20: data-table.spec.md「四、行高模式」第一行盒那一段的載體清單補網址(唯讀)/ 可開啟的文字 / DataTableCellContent,並寫明「框只有一份 `nakedCellViewBorderY`」(0.1.0-beta.168 BL-755);本支判開發提醒的登記表與出口,引用的兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-22: 加一條「跟頁首的置中基準不同,看裡面裝什麼」(BL-657);開發警告那兩句一字未改
 * @gate-contract
 *   保證: DS 開發提醒只有一個出口(`packages/design-system/src/lib/dev-warnings.ts` 的 `dsDevWarn`),每一則帶一個登記過的代號,
 *         代號登記表(代號 → 類別 寫錯 misuse / 代價 tradeoff → 說明)只住出口那一份(2026-12-11 BL-429;認領規則 → 該資料夾 README.md
 *         「dev-warnings.ts:開發提醒的出口與認領」)。這是消費端認領檔(scripts/audit-consumer-a11y.mjs)判「認領了甲類 / 不存在的代號」
 *         的依據 —— 新提醒不登記就進不來,DS 這側不漂移。
 *   紅: 下列任一筆,逐一指名 file:line,exit 1 ——
 *     W1 出貨原始碼(packages/design-system/src 底下的 .ts / .tsx,範例 *.stories.tsx、測試 *.test.* / *.spec.ts、宣告檔 .d.ts 除外)
 *        在出口以外用到 `console.warn` / `console.error`(呼叫、別名、`console['warn']` 都算)。
 *     W2 `dsDevWarn(` 的呼叫不在開發判斷底下 —— 開發檢查只在非正式建置跑(2026-12-11 協調者採乙案):呼叫必須在
 *        `if (process.env.NODE_ENV !== 'production'[ && …])` 的成立分支、`process.env.NODE_ENV !== 'production' && …` 的右邊,
 *        或同一個區塊前面已有 `if (process.env.NODE_ENV === 'production'[ || …]) return`;否則消費端正式建置刪不掉那一則的字句與登記表。
 *        另外 `import.meta.env` 一律紅(DS 的 lib 建置會把它換成常數,消費端的建置模式傳不進來)。
 *     W3 `dsDevWarn(` 的第一個參數不是登記過的代號字面值:只收字串字面值、兩邊都是字面值的三元式,或外層函式型別寫明 `DsDevWarningCode`
 *        的參數(呼叫端的字面值由型別擋,`npm run build:lib`);`as` 轉型一律紅。
 *     W4 登記表本身:讀不到 `DS_DEV_WARNINGS`、代號不是 `元件/情況` 的 kebab-case、重複、`kind` 不是 misuse / tradeoff、`summary` 空。
 *     W5 登記了卻沒有任何出貨檔用到的代號(孤兒;字面值只在出口檔出現不算)。
 *     W6 出口 `dsDevWarn` 本體不是「整段包在 `if (process.env.NODE_ENV !== 'production') { … }` 裡、沒有 else」(含找不到這支函式):
 *        開頭 return 的寫法下,esbuild(size-limit 量體積用的打包器)只要呼叫端也是開頭 return,就把整份登記表留在正式建置
 *        (2026-12-11 實測:DataTable / TreeView / Sidebar 的量測 bundle 都帶著登記表;Vite 的 Rollup 會刪,esbuild 不會)。
 *     W7 直接量正式建置(BL-437):整份 DS(`src/index.ts`,外部套件留在外面)用 esbuild 照 size-limit 的方式(minify、NODE_ENV = production)
 *        打包,產物裡出現任何一個登記過的代號字面值 = 紅,指名代號與用到它的檔。W2 / W6 判的是寫法,經包裝函式呼叫的漏網它們看不到
 *        (2026-12-11 tree-view.tsx 的 warnStepOnce:W2 / W6 都綠,正式建置照樣帶著代號與字句)。
 *        對照組每次都跑:同一份打包換成 development,每一個代號都要在 —— 少任何一個 = 這份打包量不到它,儀器失效。
 *   綠: W1–W7 都 0 筆。W1–W6 純靜態讀檔(TypeScript 只做語法樹,不開型別檢查),W7 打包兩份(約 1 秒);同一棵樹重跑結果相同,不量時間。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL): 掃到 0 個出貨檔、出口檔不存在、W7 打包不起來或開發版少了代號 —— 不讀成通過。
 *   `--selftest`: 合成樹逐條一紅一綠(W1 三種寫法、W2 四種紅三種綠、W3 五種、W4 四種、W5 一種、W6 兩種,範例檔不算);
 *       外加真實資料兩面:把真的 button.tsx 第一個 dsDevWarn 換回 console.warn → 必紅且只指名 button.tsx;
 *       拿掉真的 rating.tsx 那一處開發判斷 → 必紅且只指名 rating.tsx 的 W2;
 *       在真的登記表加一個沒人用的代號 → 必紅且只指名那個代號;把真的出口本體改回開頭 return → 必紅且只指名出口的 W6;還原 → 綠;
 *       拿掉 tree-view.tsx 經 warnStepOnce 包裝的那一段開發判斷(W1–W6 都看不到的那種漏網)→ W7 必紅且指名那個代號。
 *
 * 用法:node scripts/gates/static/ds-dev-warning-invariant.mjs [--selftest]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import ts from 'typescript'
import { isDirectRun } from '../../lib/direct-run.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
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

// W2 開發判斷:`process.env.NODE_ENV` 與 'production' 比較(打包器在正式建置換成常數、整段刪掉)
const unparen = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; return e }
const isNodeEnv = (e, sf) => ts.isPropertyAccessExpression(e) && e.name.text === 'NODE_ENV' && /^process\.env\??$/.test(e.expression.getText(sf))
const isProduction = (e) => ts.isStringLiteral(e) && e.text === 'production'
function comparesNodeEnv(e, sf, ops) {
  e = unparen(e)
  if (!ts.isBinaryExpression(e) || !ops.includes(e.operatorToken.kind)) return false
  const [l, r] = [unparen(e.left), unparen(e.right)]
  return (isNodeEnv(l, sf) && isProduction(r)) || (isNodeEnv(r, sf) && isProduction(l))
}
const NOT_EQUAL = [ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]
const EQUAL = [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken]
/** 條件成立 ⇒ 一定不是正式建置(`!== 'production'` 或含它的 && 串) */
function assertsDev(e, sf) {
  e = unparen(e)
  if (comparesNodeEnv(e, sf, NOT_EQUAL)) return true
  return ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && (assertsDev(e.left, sf) || assertsDev(e.right, sf))
}
/** 正式建置時條件一定成立(`=== 'production'` 或含它的 || 串) */
function trueInProduction(e, sf) {
  e = unparen(e)
  if (comparesNodeEnv(e, sf, EQUAL)) return true
  return ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.BarBarToken && (trueInProduction(e.left, sf) || trueInProduction(e.right, sf))
}
const leaves = (s) => ts.isReturnStatement(s) || ts.isThrowStatement(s) || (ts.isBlock(s) && s.statements.length > 0 && leaves(s.statements[s.statements.length - 1]))
/** 這個節點只在非正式建置跑得到:往上找開發判斷(跨過函式邊界也算 —— 包在判斷裡的 callback 一樣被刪) */
export function underDevGuard(node, sf) {
  for (let child = node, a = node.parent; a; child = a, a = a.parent) {
    if (ts.isIfStatement(a) && child === a.thenStatement && assertsDev(a.expression, sf)) return true
    if (ts.isBinaryExpression(a) && a.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && child === a.right && assertsDev(a.left, sf)) return true
    if (ts.isConditionalExpression(a) && child === a.whenTrue && assertsDev(a.condition, sf)) return true
    if (ts.isBlock(a) || ts.isSourceFile(a)) {
      const before = a.statements.slice(0, Math.max(0, a.statements.indexOf(child)))
      if (before.some((st) => ts.isIfStatement(st) && trueInProduction(st.expression, sf) && leaves(st.thenStatement))) return true
    }
  }
  return false
}

/** W6:出口 dsDevWarn 的本體只有一句 `if (開發判斷) { … }`、沒有 else */
export function exitBodyProblems(text, rel = EXIT_FILE) {
  const sf = parse(rel, text)
  const fn = sf.statements.find((st) => ts.isFunctionDeclaration(st) && st.name?.text === 'dsDevWarn')
  if (!fn?.body) return [{ rule: 'W6', file: rel, line: 1, why: '出口檔裡找不到 function dsDevWarn' }]
  const [only, ...rest] = fn.body.statements
  const ok = rest.length === 0 && only && ts.isIfStatement(only) && !only.elseStatement && assertsDev(only.expression, sf)
  return ok ? [] : [{ rule: 'W6', file: rel, line: lineOf(sf, fn), why: "dsDevWarn 本體要整段包在 if (process.env.NODE_ENV !== 'production') { … } 裡、不寫開頭 return —— 開頭 return 的寫法 esbuild 會把整份登記表留在正式建置" }]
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
        // W2 開發提醒只在非正式建置跑
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'dsDevWarn' && !underDevGuard(node, sf)) {
          problems.push({ rule: 'W2', file: rel, line: lineOf(sf, node), why: "dsDevWarn 不在開發判斷底下 —— 包進 if (process.env.NODE_ENV !== 'production'),或在同一區塊前面 if (process.env.NODE_ENV === 'production') return;否則正式建置帶著字句與登記表" })
        }
        if (ts.isPropertyAccessExpression(node) && node.name.text === 'env' && ts.isMetaProperty(node.expression)) {
          problems.push({ rule: 'W2', file: rel, line: lineOf(sf, node), why: "用 import.meta.env 判開發模式 —— DS 的 lib 建置會把它換成常數(消費端的建置模式傳不進來);改用 process.env.NODE_ENV !== 'production'" })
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
  // W6 出口本體整段包在開發判斷裡(開頭 return 的寫法 esbuild 刪不掉登記表)
  problems.push(...exitBodyProblems(files.get(EXIT_FILE)))
  // W5 孤兒
  for (const [code, { line }] of registry.codes) {
    if (!used.has(code)) problems.push({ rule: 'W5', file: EXIT_FILE, line, why: `代號「${code}」登記了,出口以外沒有任何出貨檔用到(刪掉或接上它的提醒)` })
  }
  return { problems, scanned: files.size, registry }
}

/** 整份 DS 打包一次(照 size-limit:minify、外部套件不算),`files` 蓋掉磁碟上的同名原始碼(對照組用) */
async function bundleDs(mode, files) {
  const root = join(ROOT, SRC)
  const result = await build({
    entryPoints: [join(root, 'index.ts')], bundle: true, write: false, minify: true, format: 'esm', platform: 'browser', jsx: 'automatic', charset: 'utf8',
    packages: 'external', logLevel: 'silent', tsconfig: join(ROOT, 'packages/design-system/tsconfig.json'),
    define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
    loader: { '.css': 'empty' },
    plugins: [{
      name: 'tree-under-test',
      setup(b) {
        b.onLoad({ filter: /\.(ts|tsx)$/ }, ({ path }) => {
          const contents = files.get(relative(ROOT, path).split(sep).join('/'))
          return contents == null ? null : { contents, loader: path.endsWith('.tsx') ? 'tsx' : 'ts', resolveDir: dirname(path) }
        })
      },
    }],
  })
  return result.outputFiles[0].text
}

/** W7:正式建置的產物裡不得有任何代號;開發版要每一個都在(對照組)。回 { problems, instrument } */
export async function scanProductionBundle(files, codes) {
  let production, development
  try { [production, development] = await Promise.all([bundleDs('production', files), bundleDs('development', files)]) } catch (error) {
    return { problems: [], instrument: `W7 打包不起來:${error?.errors?.[0]?.text ?? String(error?.message ?? error).split('\n')[0]}` }
  }
  const missing = codes.filter((code) => !development.includes(code))
  if (missing.length) return { problems: [], instrument: `W7 開發版打包裡沒有這些代號:${missing.join('、')} —— 用到它的檔沒打進來,正式版的 0 筆證明不了什麼` }
  const problems = codes.filter((code) => production.includes(code)).map((code) => {
    const file = [...files].find(([rel, text]) => rel !== EXIT_FILE && text.includes(`'${code}'`))?.[0] ?? EXIT_FILE
    return { rule: 'W7', file, line: (files.get(file) ?? '').split('\n').findIndex((line) => line.includes(`'${code}'`)) + 1, why: `正式建置的產物裡還有代號「${code}」(字句也一起留著)—— 這一處呼叫不在 process.env.NODE_ENV 判斷底下(經包裝函式呼叫時,呼叫端自己也要包)` }
  })
  return { problems, instrument: null }
}

async function judge(files) {
  const scan = scanDevWarnings(files)
  if (scan.instrument) return scan
  const w7 = await scanProductionBundle(files, [...scan.registry.codes.keys()])
  return { ...scan, problems: [...scan.problems, ...w7.problems], instrument: w7.instrument }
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
  console.log(`✓ ds-dev-warning:${scanned} 個出貨檔,開發提醒全經 dsDevWarn;登記 ${registry.codes.size} 個代號(寫錯 ${kinds.misuse ?? 0} / 代價 ${kinds.tradeoff ?? 0}),每個都有人用;正式建置的產物裡一個都沒有`)
  return 0
}

// ── 對照組 ──────────────────────────────────────────────────────────────────────────────────────────
async function selftest() {
  const EXIT = `// @internal
export type DsDevWarningCode = keyof typeof DS_DEV_WARNINGS
export const DS_DEV_WARNINGS = {
  'demo/misuse-case': { kind: 'misuse', summary: '寫錯' },
  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },
} as const
export function dsDevWarn(code: DsDevWarningCode, message: string) { if (process.env.NODE_ENV !== 'production') { console.warn(message) } }
`
  const COMP = `import { dsDevWarn } from '../lib/dev-warnings'
export function A() { if (process.env.NODE_ENV !== 'production') dsDevWarn('demo/misuse-case', 'x'); return null }
export function B(n: number) { if (process.env.NODE_ENV !== 'production' && n > 1) dsDevWarn(n > 1 ? 'demo/tradeoff-case' : 'demo/misuse-case', 'y') }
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
    ['W2 沒包開發判斷', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { dsDevWarn('demo/misuse-case', 'x') }` }), 'W2'],
    ['W2 判斷寫反(=== production 的成立分支)', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { if (process.env.NODE_ENV === 'production') dsDevWarn('demo/misuse-case', 'x') }` }), 'W2'],
    ['W2 || 串(正式建置也可能成立)', tree({ [`${SRC}/components/C.tsx`]: `export const C = (x: boolean) => { if (process.env.NODE_ENV !== 'production' || x) dsDevWarn('demo/misuse-case', 'x') }` }), 'W2'],
    ['W2 import.meta.env', tree({ [`${SRC}/components/C.tsx`]: `export const C = () => { if (import.meta.env?.DEV) return 1 }` }), 'W2'],
    ['effect 開頭 if (=== production) return 之後的呼叫算有包', tree({ [`${SRC}/components/C.tsx`]: `export const C = (x: boolean) => { useEffect(() => { if (process.env.NODE_ENV === 'production' || !x) return\n dsDevWarn('demo/misuse-case', 'x') }) }` }), ''],
    ['&& 右邊、process.env?.NODE_ENV 都算有包', tree({ [`${SRC}/components/C.tsx`]: `export const C = (x: boolean) => { process.env?.NODE_ENV !== 'production' && x && dsDevWarn('demo/misuse-case', 'x') }` }), ''],
    ['包在判斷裡的 callback 算有包', tree({ [`${SRC}/components/C.tsx`]: `export const C = (xs: string[]) => { if (process.env.NODE_ENV !== 'production') xs.forEach(() => dsDevWarn('demo/misuse-case', 'x')) }` }), ''],
    ['W3 沒登記的代號', tree({ [`${SRC}/components/C.tsx`]: `if (process.env.NODE_ENV !== 'production') dsDevWarn('demo/unknown-case', 'x')` }), 'W3'],
    ['W3 三元式一邊沒登記', tree({ [`${SRC}/components/C.tsx`]: `if (process.env.NODE_ENV !== 'production') dsDevWarn(ok ? 'demo/misuse-case' : 'demo/nope', 'x')` }), 'W3'],
    ['W3 as 轉型', tree({ [`${SRC}/components/C.tsx`]: `if (process.env.NODE_ENV !== 'production') dsDevWarn('demo/nope' as DsDevWarningCode, 'x')` }), 'W3'],
    ['W3 沒標型別的變數', tree({ [`${SRC}/components/C.tsx`]: `function f(code: string) { if (process.env.NODE_ENV !== 'production') dsDevWarn(code, 'x') }` }), 'W3'],
    ['W3 樣板字串', tree({ [`${SRC}/components/C.tsx`]: 'if (process.env.NODE_ENV !== \'production\') dsDevWarn(`demo/${k}`, \'x\')' }), 'W3'],
    ['型別寫明 DsDevWarningCode 的參數可以轉交', tree({ [`${SRC}/components/C.tsx`]: `const once = (code: DsDevWarningCode, m: string) => { if (process.env.NODE_ENV !== 'production') dsDevWarn(code, m) }\nonce('demo/misuse-case', 'x')` }), ''],
    ['W4 kind 不對', tree({}, EXIT.replace("kind: 'tradeoff'", "kind: 'maybe'")), 'W4'],
    ['W4 summary 空', tree({}, EXIT.replace("summary: '代價'", "summary: ''")), 'W4'],
    ['W4 代號不是 元件/情況', tree({}, EXIT.replace("'demo/tradeoff-case'", "'DemoTradeoff'")), 'W3,W4,W5'],
    ['W4 重複登記', tree({}, EXIT.replace("  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },", "  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },\n  'demo/tradeoff-case': { kind: 'tradeoff', summary: '代價' },")), 'W4'],
    ['W5 孤兒代號', tree({}, EXIT.replace("} as const", "  'demo/orphan-case': { kind: 'misuse', summary: '沒人用' },\n} as const")), 'W5'],
    ['W6 出口本體寫開頭 return', tree({}, EXIT.replace("{ if (process.env.NODE_ENV !== 'production') { console.warn(message) } }", "{ if (process.env.NODE_ENV === 'production') return; console.warn(message) }")), 'W6'],
    ['W6 判斷外面還有別的句子', tree({}, EXIT.replace("{ if (process.env.NODE_ENV !== 'production') { console.warn(message) } }", "{ const k = code; if (process.env.NODE_ENV !== 'production') { console.warn(message + k) } }")), 'W6'],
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
  const RATING = `${SRC}/components/Rating/rating.tsx`
  const unguarded = new Map(real)
  unguarded.set(RATING, real.get(RATING).replace("if (process.env.NODE_ENV !== 'production' && (max > 7", 'if ((max > 7'))
  const bg = scanDevWarnings(unguarded).problems
  const bgOk = unguarded.get(RATING) !== real.get(RATING) && bg.length === 1 && bg[0].rule === 'W2' && bg[0].file === RATING
  ok &&= bgOk
  console.log(`${bgOk ? '✓' : '✗'} 拿掉真實 rating.tsx 的開發判斷 → 紅、只指名 rating.tsx 的 W2(${bg.map((p) => `${p.rule} ${p.file}:${p.line}`).join(';') || '沒紅'})`)
  const orphan = new Map(real)
  orphan.set(EXIT_FILE, real.get(EXIT_FILE).replace('} as const satisfies', "  'demo/never-used': { kind: 'misuse', summary: '沒人用' },\n} as const satisfies"))
  const b2 = scanDevWarnings(orphan).problems
  const b2Ok = b2.length === 1 && b2[0].rule === 'W5' && b2[0].why.includes('demo/never-used')
  ok &&= b2Ok
  console.log(`${b2Ok ? '✓' : '✗'} 真實登記表加一個沒人用的代號 → 紅、只指名它(${b2.map((p) => p.why).join(';') || '沒紅'})`)
  const early = new Map(real)
  const wrapped = "  if (process.env.NODE_ENV !== 'production') {\n    const { kind } = DS_DEV_WARNINGS[code]"
  early.set(EXIT_FILE, real.get(EXIT_FILE).replace(wrapped, "  if (process.env.NODE_ENV === 'production') return\n  {\n    const { kind } = DS_DEV_WARNINGS[code]"))
  const b3 = early.get(EXIT_FILE) === real.get(EXIT_FILE) ? null : scanDevWarnings(early).problems
  const b3Ok = !!b3 && b3.length === 1 && b3[0].rule === 'W6' && b3[0].file === EXIT_FILE
  ok &&= b3Ok
  console.log(`${b3Ok ? '✓' : '✗'} 真實出口改回開頭 return → 紅、只指名出口的 W6(${b3 ? b3.map((p) => `${p.rule} ${p.file}:${p.line}`).join(';') || '沒紅' : '儀器失效:找不到出口本體那一段,改壞的替換沒生效'})`)
  // W7:包裝函式的呼叫端少包開發判斷 —— W1–W6 看不到,只有量產物抓得到
  const TREE = `${SRC}/components/TreeView/tree-view.tsx`
  const CODE = 'tree-view/unselectable-leaf-step'
  const leaked = new Map(real)
  leaked.set(TREE, real.get(TREE).replace(/if \(process\.env\.NODE_ENV !== 'production'\) \{(\s*if \(!selectable && !hasChildren\) warnStepOnce)/, '{$1'))
  const codes = [...base.registry.codes.keys()]
  const [w7Now, w7Leaked] = leaked.get(TREE) === real.get(TREE) ? [null, null] : await Promise.all([scanProductionBundle(real, codes), scanProductionBundle(leaked, codes)])
  const w7Ok = !!w7Now && !w7Now.instrument && w7Now.problems.length === 0 && scanDevWarnings(leaked).problems.length === 0
    && w7Leaked.problems.length > 0 && w7Leaked.problems.every((p) => p.rule === 'W7' && p.file === TREE) && w7Leaked.problems.some((p) => p.why.includes(CODE))
  ok &&= w7Ok
  console.log(`${w7Ok ? '✓' : '✗'} W7 真實 tree-view.tsx 包裝函式的呼叫端拿掉開發判斷 → W1–W6 綠、量產物紅且指名 ${CODE}(${w7Leaked ? w7Leaked.instrument ?? (w7Leaked.problems.map((p) => `${p.file}:${p.line}`).join(';') || '沒紅') : '儀器失效:找不到那一段,改壞的替換沒套上'})`)
  const restored = scanDevWarnings(real).problems.length === 0
  ok &&= restored
  console.log(`${restored ? '✓' : '✗'} 還原 → 綠`)
  console.log(ok ? '\n✓ ds-dev-warning --selftest:每條一紅一綠、真實資料兩面都成立' : '\n✗ ds-dev-warning --selftest 有格子不符')
  return ok ? 0 : 1
}

if (isDirectRun(import.meta.url)) {
  process.exitCode = process.argv.includes('--selftest') ? await selftest() : report(await judge(readTree()))
}
