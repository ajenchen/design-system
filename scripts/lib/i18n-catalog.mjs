// ═══════════════════════════════════════════════════════════════════════════
// DS 內建文字的字表(I18nProvider 的鍵)—— 從原始碼機械讀出(2026-12-01,0.1.0-beta.158 BL-087)
// ═══════════════════════════════════════════════════════════════════════════
//
// 兩支閘共用這一份讀法(只讀,不改任何檔):
//   · scripts/gates/static/i18n-label-catalog.mjs —— (a) 由 t() / resolveI18nLabels() 呼叫產生「全部可換的鍵」型別與 README 鍵清單,CI 比對;
//   · scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs —— (b) 出貨原始碼裡畫面 / 讀屏看得到的中文,必須是某個鍵的 DS 預設(在 t() 第三個參數裡,
//     或在交給 resolveI18nLabels / useI18nLabels 的預設字物件裡)。
//
// 讀法 = TypeScript 型別檢查器(不是正規表示式):鍵與值的型別取自原始碼本身 —— 預設字是函式時,型別就是它的參數簽名;
// 預設字物件由別檔展開進來(`...DATA_TABLE_SORT_DEFAULT_LABELS`)時跟著宣告走過去。
//
// 認得的寫法(lib/i18n/README.md「全部可換的鍵」的「元件內部只有兩種寫法」;其他寫法 = 讀不到鍵 → 閘紅,不默默略過):
//   1. t('<componentKey>', '<鍵>', <DS 預設>)             —— 鍵是字面字串;預設是字串或函式
//   2. resolveI18nLabels(t, '<componentKey>', <預設字物件>, <labels prop>[, { keyPrefix: '<前綴>' }])
//   3. useI18nLabels('<componentKey>', <預設字物件>, <labels prop>[, { keyPrefix: '<前綴>' }])
//      —— 預設字物件的每一個鍵都是可換的鍵(有前綴時 = 前綴 + 鍵首字大寫,同 AgentDecisionCard 的 decision*)
import ts from 'typescript'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { requireSubjects } from './source-files.mjs'

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const DS_ROOT = join(REPO_ROOT, 'packages/design-system')

/** 中日韓文字(含全形標點)。`。`、`,`、`「」` 這類全形標點本身也是中文畫面的字,一起算。 */
export const CJK_RE = /[　-〿㐀-䶿一-鿿＀-￯]/

/**
 * 建 DS 原始碼的 TypeScript program(讀 packages/design-system/tsconfig.json 的路徑別名;不輸出任何檔)。
 * `srcRoot` 可換成別棵樹(selftest 的合成樹)。
 */
export function loadProgram({ dsRoot = DS_ROOT, extraFiles = [] } = {}) {
  const cfgPath = join(dsRoot, 'tsconfig.json')
  const cfg = ts.readConfigFile(cfgPath, ts.sys.readFile)
  if (cfg.error) throw new Error(`讀不到 ${cfgPath}:${ts.flattenDiagnosticMessageText(cfg.error.messageText, '\n')}`)
  const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, dsRoot)
  const options = { ...parsed.options, noEmit: true, emitDeclarationOnly: false, declaration: false, declarationMap: false, composite: false, incremental: false, tsBuildInfoFile: undefined }
  return ts.createProgram([...parsed.fileNames, ...extraFiles], options)
}

const rel = (dsRoot, file) => relative(join(dsRoot, 'src'), file).split(sep).join('/')

/**
 * 出貨的檔 = 從套件入口(src/index.ts、src/{components,patterns}/**\/index.ts、src/tokens/**\/*.ts;同 vite.config.ts 的 lib entry)
 * 經 import 走得到的檔。stories / stories-helpers / `_` 開頭的 demo 與探針 / 只有 stories 引用的量測面板都走不到 → 不算出貨。
 */
export function shippedFiles(program, dsRoot = DS_ROOT) {
  const src = join(dsRoot, 'src') + sep
  const isEntry = (f) => {
    const r = f.startsWith(src) ? f.slice(src.length).split(sep).join('/') : null
    if (!r) return false
    if (r === 'index.ts') return true
    if (/^(components|patterns)\/.+\/index\.ts$/.test(r)) return true
    if (/^tokens\/.+\.ts$/.test(r) && !r.endsWith('.d.ts') && !r.endsWith('.spec.ts')) return true
    return false
  }
  const files = program.getSourceFiles().filter((sf) => sf.fileName.startsWith(src))
  const byName = new Map(files.map((sf) => [resolve(sf.fileName), sf]))
  const seen = new Set()
  const stack = files.filter((sf) => isEntry(resolve(sf.fileName))).map((sf) => resolve(sf.fileName))
  const opts = program.getCompilerOptions()
  while (stack.length) {
    const f = stack.pop()
    if (seen.has(f)) continue
    seen.add(f)
    const sf = byName.get(f)
    if (!sf) continue
    const specs = []
    const visit = (node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) specs.push(node.moduleSpecifier.text)
      else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) specs.push(node.arguments[0].text)
      ts.forEachChild(node, visit)
    }
    visit(sf)
    for (const s of specs) {
      const r = ts.resolveModuleName(s, f, opts, ts.sys).resolvedModule
      if (r && !r.isExternalLibraryImport) {
        const target = resolve(r.resolvedFileName)
        if (byName.has(target) && !seen.has(target)) stack.push(target)
      }
    }
  }
  const shipped = files.filter((sf) => seen.has(resolve(sf.fileName)))
  if (dsRoot === DS_ROOT) requireSubjects(['components', 'patterns'].map((name) => [`packages/design-system/src/${name} 的出貨檔`, shipped.filter((sf) => sf.fileName.startsWith(`${src}${name}/`)).length]))
  return shipped
}

// ── 型別印成原始碼字串(給產生的型別檔用)──────────────────────────────────────────
// 參數型別只准是基本型別 / 字面值聯集 / 由它們組成的匿名物件與陣列 —— 有名字的型別要 import 才印得出來,產生的型別檔不 import 元件,
// 所以遇到印不出來的型別直接報錯(在元件那邊把參數型別寫開),不默默印成 any。
function printType(checker, type, where, depth = 0) {
  const flags = type.flags
  if (flags & ts.TypeFlags.String) return 'string'
  if (flags & ts.TypeFlags.Number) return 'number'
  if (flags & ts.TypeFlags.Boolean) return 'boolean'
  if (flags & ts.TypeFlags.Undefined) return 'undefined'
  if (flags & ts.TypeFlags.Null) return 'null'
  if (flags & ts.TypeFlags.BooleanLiteral) return checker.typeToString(type)
  if (flags & ts.TypeFlags.StringLiteral) return `'${String(type.value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  if (flags & ts.TypeFlags.NumberLiteral) return String(type.value)
  if (type.isUnion()) {
    // boolean 在聯集裡會拆成 true | false —— 合回 boolean 讓輸出跟原始碼寫法一樣
    const parts = type.types.map((t) => printType(checker, t, where, depth + 1))
    const set = new Set(parts)
    if (set.has('true') && set.has('false')) { set.delete('true'); set.delete('false'); set.add('boolean') }
    return [...set].join(' | ')
  }
  // 陣列(`string[]`,例:「…」裡套用中的那幾項,怎麼串起來各語系不同,所以交給字表):元素照同一套印,聯集與函式加括號
  if (checker.isArrayType(type)) {
    const of = checker.getTypeArguments(type)[0]
    const element = printType(checker, of, where, depth + 1)
    return (of.isUnion() && element.includes(' | ')) || of.getCallSignatures().length ? `(${element})[]` : `${element}[]`
  }
  const sigs = type.getCallSignatures()
  if (sigs.length === 1) return printSignature(checker, sigs[0], where, depth)
  if (flags & ts.TypeFlags.Object && depth < 3) {
    // 只展開匿名物件型別(字面寫開的 `{ label: string }` / 型別別名);有名字的 interface / class(例 Date、Row)印不出來 → 報錯
    const sym = type.getSymbol()
    if (sym && sym.name !== '__type' && sym.name !== '__object') throw new Error(`參數型別「${checker.typeToString(type)}」是有名字的型別 —— 字表的函式參數只准用基本型別 / 字面值聯集 / 寫開的物件`)
    const props = checker.getPropertiesOfType(type)
    if (props.length) {
      return `{ ${props.map((p) => {
        const optional = (p.flags & ts.SymbolFlags.Optional) !== 0
        const pt = checker.getTypeOfSymbolAtLocation(p, where)
        const printed = printType(checker, optional ? checker.getNonNullableType(pt) : pt, where, depth + 1)
        return `${p.name}${optional ? '?' : ''}: ${printed}`
      }).join('; ')} }`
    }
  }
  throw new Error(`印不出型別「${checker.typeToString(type)}」—— 字表的函式參數只准用基本型別 / 字面值聯集 / 由它們組成的物件與陣列(在元件那邊把參數型別寫開)`)
}

function printSignature(checker, sig, where, depth) {
  const params = sig.getParameters().map((p) => {
    const decl = p.valueDeclaration
    const optional = decl && ts.isParameter(decl) && (decl.questionToken || decl.initializer)
    let pt = checker.getTypeOfSymbolAtLocation(p, where)
    if (optional) pt = checker.getNonNullableType(pt)
    return `${p.name}${optional ? '?' : ''}: ${printType(checker, pt, where, depth + 1)}`
  })
  const ret = checker.getReturnTypeOfSignature(sig)
  const retText = ret.flags & ts.TypeFlags.StringLike ? 'string' : printType(checker, ret, where, depth + 1)
  return `(${params.join(', ')}) => ${retText}`
}

/** 預設字的值型別:字串 → 'string';函式 → 印出簽名。 */
function valueTypeText(checker, type, where) {
  if (type.flags & ts.TypeFlags.StringLike) return 'string'
  const sigs = type.getCallSignatures()
  if (sigs.length === 1) return printSignature(checker, sigs[0], where, 0)
  throw new Error(`預設字的型別必須是字串或單一簽名的函式,讀到「${checker.typeToString(type)}」`)
}

const lit = (node) => (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null)
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** 取屬性:`X.y` 或 `X['y-z']`(字串字面值的鍵;BL-749)→ 屬性名;不是這兩種 → null */
const accessKey = (node) => (ts.isPropertyAccessExpression(node) ? node.name.text : ts.isElementAccessExpression(node) ? lit(node.argumentExpression) : null)
/** 識別字或取屬性:預設字可以跟到宣告的寫法 */
const isRef = (node) => ts.isIdentifier(node) || accessKey(node) !== null
/** 取屬性節點拿符號用的那一個子節點 */
const symbolNode = (node) => (ts.isPropertyAccessExpression(node) ? node.name : ts.isElementAccessExpression(node) ? node.argumentExpression : node)

/** 走到宣告的初始值(別名 → 原宣告;變數 → initializer;物件屬性 → initializer;`as` / `satisfies` 包著的剝掉)。 */
function initializerOf(checker, node) {
  // `X.y` / `X['y']`:先從物件那一側的初始值按屬性名找(常數標成介面型別時,屬性的符號會指到介面宣告、不是物件字面值)
  const key = accessKey(node)
  if (key !== null) {
    const obj = initializerOf(checker, node.expression)
    if (obj && ts.isObjectLiteralExpression(obj)) {
      const prop = obj.properties.find((p) => ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === key)
      if (prop) {
        let init = prop.initializer
        while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init))) init = init.expression
        return init
      }
    }
  }
  let sym = checker.getSymbolAtLocation(symbolNode(node))
  if (!sym) return null
  if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym)
  const decl = sym.valueDeclaration ?? sym.declarations?.[0]
  if (!decl) return null
  let init = null
  if (ts.isVariableDeclaration(decl) || ts.isPropertyAssignment(decl)) init = decl.initializer ?? null
  else if (ts.isShorthandPropertyAssignment(decl)) init = null
  while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init))) init = init.expression
  return init
}

/** 預設字物件:物件字面值(含 `...X` 展開進來的別份、屬性值是另一個常數的)→ 把每一份的範圍記成「預設字範圍」 */
function markDefaultsObject(checker, expr, mark, seen = new Set()) {
  let node = expr
  while (node && (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node))) node = node.expression
  if (!node || seen.has(node)) return
  seen.add(node)
  if (isRef(node)) {
    const init = initializerOf(checker, node)
    if (init) markDefaultsObject(checker, init, mark, seen)
    return
  }
  mark(node)
  if (ts.isObjectLiteralExpression(node)) {
    for (const p of node.properties) {
      if (ts.isSpreadAssignment(p)) markDefaultsObject(checker, p.expression, mark, seen)
      else if (ts.isPropertyAssignment(p) && isRef(p.initializer)) markDefaultsObject(checker, p.initializer, mark, seen)
    }
  }
}

/** 預設字(t() 第三個參數):字面值 / 函式就地;識別字 / 屬性存取跟到宣告 */
function markDefaultValue(checker, expr, mark) {
  mark(expr)
  let node = expr
  while (node && (ts.isAsExpression(node) || ts.isParenthesizedExpression(node))) node = node.expression
  if (isRef(node)) {
    const init = initializerOf(checker, node)
    if (init) mark(init)
  }
}

/** 預設字的原始碼(識別字 / 屬性存取跟到宣告);給英文字表的對照用,不進產生的檔 */
function defaultTextOf(checker, node) {
  let n = node
  while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n))) n = n.expression
  if (isRef(n)) { const init = initializerOf(checker, n); if (init) return defaultTextOf(checker, init) }
  return n.getText()
}

function calleeName(call) {
  const e = call.expression
  if (ts.isIdentifier(e)) return e.text
  if (ts.isPropertyAccessExpression(e)) return e.name.text
  return null
}

const RESOLVERS = { resolveI18nLabels: 1, useI18nLabels: 0 } // 值 = componentKey 是第幾個參數

/** 函式本身的參數名 → 位置 */
function paramIndex(fn) {
  const m = new Map()
  fn.parameters?.forEach((p, i) => { if (ts.isIdentifier(p.name)) m.set(p.name.text, i) })
  return m
}

/**
 * 包一層的解析函式(例 horizontal-overflow 的 useHorizontalOverflowLabels(componentKey, defaults, overrides)):
 * 函式本體把**自己的參數**原封交給 useI18nLabels / resolveI18nLabels 當 componentKey 與預設字物件 → 它的呼叫端等同直接呼叫解析函式。
 * 回傳 Map<函式宣告節點, { ckIndex, defaultsIndex, prefixNode }>。
 */
function findWrappers(program, src) {
  const wrappers = new Map()
  for (const sf of program.getSourceFiles()) {
    if (!sf.fileName.startsWith(src)) continue
    const visit = (node, fn) => {
      const isFn = ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)
      const here = isFn ? node : fn
      if (ts.isCallExpression(node) && fn && Object.hasOwn(RESOLVERS, calleeName(node) ?? '')) {
        const off = RESOLVERS[calleeName(node)]
        const ckArg = node.arguments[off]
        const dArg = node.arguments[off + 1]
        const params = paramIndex(fn)
        if (ckArg && dArg && ts.isIdentifier(ckArg) && ts.isIdentifier(dArg) && params.has(ckArg.text) && params.has(dArg.text)) {
          wrappers.set(fn, { ckIndex: params.get(ckArg.text), defaultsIndex: params.get(dArg.text), optsNode: node.arguments[off + 3] })
        }
      }
      ts.forEachChild(node, (c) => visit(c, here))
    }
    visit(sf, null)
  }
  return wrappers
}

/** 呼叫端的被呼叫函式宣告(跟著 import 別名走) */
function calleeDeclaration(checker, call) {
  let sym = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(call.expression) ? call.expression.name : call.expression)
  if (!sym) return null
  if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym)
  const d = sym.valueDeclaration ?? sym.declarations?.[0]
  if (!d) return null
  if (ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) return d.initializer
  return d
}

/**
 * 讀出全部鍵。回傳:
 *   entries: [{ componentKey, key, type, file, line }](同一個鍵在多處讀 → 多筆;型別不一致記進 errors)
 *   defaultRanges: Map<檔名, [start, end][]>(預設字所在的原始碼範圍)
 *   errors: 讀不到鍵的呼叫(動態鍵、componentKey 不是字面值、型別印不出來…)
 */
export function collectCatalog(program, { dsRoot = DS_ROOT } = {}) {
  const checker = program.getTypeChecker()
  const src = join(dsRoot, 'src') + sep
  const libI18n = resolve(join(dsRoot, 'src/lib/i18n')) + sep
  const entries = []
  const errors = []
  const defaultRanges = new Map()
  const wrappers = findWrappers(program, src)
  const insideWrapper = (node) => { for (let p = node.parent; p; p = p.parent) if (wrappers.has(p)) return true; return false }
  // 預設字範圍可能落在別的檔(展開 / import 進來的預設字物件)→ 依節點自己的檔名歸位
  const mark = (n) => {
    const f = resolve(n.getSourceFile().fileName)
    if (!defaultRanges.has(f)) defaultRanges.set(f, [])
    defaultRanges.get(f).push([n.getStart(n.getSourceFile()), n.getEnd()])
  }
  for (const sf of program.getSourceFiles()) {
    if (!sf.fileName.startsWith(src)) continue
    if (/\.(stories|test|spec)\.tsx?$/.test(sf.fileName)) continue
    if (resolve(sf.fileName).startsWith(libI18n)) continue // 解析函式本身
    const fileRel = rel(dsRoot, sf.fileName)
    const at = (n) => `${fileRel}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`
    const push = (componentKey, key, type, node, defaultText) => entries.push({ componentKey, key, type, file: fileRel, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, defaultText })
    const fromDefaults = (call, how, ckNode, defaultsNode, optsNode) => {
      const ck = lit(ckNode)
      let prefix = ''
      if (optsNode) {
        const p = ts.isObjectLiteralExpression(optsNode) && optsNode.properties.find((x) => ts.isPropertyAssignment(x) && ts.isIdentifier(x.name) && x.name.text === 'keyPrefix')
        prefix = p ? lit(p.initializer) : null
        if (prefix === null) { errors.push(`${at(call)} ${how} 的 keyPrefix 必須是字面字串`); return }
      }
      if (ck === null || !defaultsNode) { errors.push(`${at(call)} ${how} 的 componentKey 不是字面字串 / 沒給預設字物件`); return }
      const dType = checker.getTypeAtLocation(defaultsNode)
      for (const p of checker.getPropertiesOfType(dType)) {
        const key = prefix ? prefix + capitalize(p.name) : p.name
        const init = p.valueDeclaration && ts.isPropertyAssignment(p.valueDeclaration) ? p.valueDeclaration.initializer : null
        try { push(ck, key, valueTypeText(checker, checker.getTypeOfSymbolAtLocation(p, defaultsNode), defaultsNode), call, init ? defaultTextOf(checker, init) : undefined) } catch (e) { errors.push(`${at(call)} ${ck}.${key}:${e.message}`) }
      }
      markDefaultsObject(checker, defaultsNode, mark)
    }
    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const name = calleeName(node)
        if (name === 't' && node.arguments.length === 3) {
          const [ckNode, keyNode, fbNode] = node.arguments
          const ck = lit(ckNode)
          const key = lit(keyNode)
          if (ck === null || key === null) {
            if (!insideWrapper(node)) errors.push(`${at(node)} t() 的 componentKey / 鍵不是字面字串 —— 動態鍵讀不出來(改用 resolveI18nLabels / useI18nLabels 交整份預設字物件)`)
          } else {
            try { push(ck, key, valueTypeText(checker, checker.getTypeAtLocation(fbNode), fbNode), node, defaultTextOf(checker, fbNode)) } catch (e) { errors.push(`${at(node)} ${ck}.${key}:${e.message}`) }
            markDefaultValue(checker, fbNode, mark)
          }
        } else if (name && Object.hasOwn(RESOLVERS, name)) {
          const off = RESOLVERS[name]
          if (!(insideWrapper(node) && !lit(node.arguments[off]))) fromDefaults(node, name, node.arguments[off], node.arguments[off + 1], node.arguments[off + 3])
        } else {
          const decl = calleeDeclaration(checker, node)
          const w = decl && wrappers.get(decl)
          if (w) fromDefaults(node, name ?? '包一層的解析函式', node.arguments[w.ckIndex], node.arguments[w.defaultsIndex], w.optsNode)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  // 同一個鍵在多處讀:型別必須一致(一處字串、一處函式 = 字表沒辦法同時滿足兩邊)
  const byKey = new Map()
  for (const e of entries) {
    const id = `${e.componentKey}.${e.key}`
    const prev = byKey.get(id)
    if (prev && prev.type !== e.type) errors.push(`${id} 在 ${prev.file}:${prev.line} 是 ${prev.type},在 ${e.file}:${e.line} 是 ${e.type} —— 同一個鍵兩種型別`)
    if (!prev) byKey.set(id, e)
  }
  return { entries, errors, defaultRanges, checker }
}

/**
 * 預設字範圍裡,模板字串直接插進句子的數字(型別是 number 的 `${n}`,沒經 `formatCount`)→ 四位數起不會有千分位逗號(BL-875)。
 * 回傳 [{ file, line, text }]。
 */
export function bareNumbersInDefaults(program, defaultRanges, { dsRoot = DS_ROOT, files, checker = program.getTypeChecker() } = {}) {
  const out = []
  const isNumber = (node) => { const t = checker.getNonNullableType(checker.getTypeAtLocation(node)); return (t.isUnion() ? t.types : [t]).every((x) => (x.flags & ts.TypeFlags.NumberLike) !== 0) }
  for (const sf of files ?? shippedFiles(program, dsRoot)) {
    const ranges = defaultRanges.get(resolve(sf.fileName))
    if (!ranges) continue
    const visit = (node) => {
      if (ts.isTemplateSpan(node) && ranges.some(([a, b]) => node.getStart(sf) >= a && node.getEnd() <= b) && isNumber(node.expression)) {
        out.push({ file: rel(dsRoot, sf.fileName), line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text: `\${${node.expression.getText(sf)}}` })
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  return out
}

/** 依 componentKey → 鍵 排好的字表(每個鍵一筆:型別 + 讀它的位置) */
export function catalogTable(entries) {
  const table = new Map()
  for (const e of entries) {
    if (!table.has(e.componentKey)) table.set(e.componentKey, new Map())
    const keys = table.get(e.componentKey)
    if (!keys.has(e.key)) keys.set(e.key, { type: e.type, sites: [] })
    keys.get(e.key).sites.push(`${e.file}:${e.line}`)
  }
  const sorted = [...table.keys()].sort()
  return sorted.map((ck) => ({ componentKey: ck, keys: [...table.get(ck).entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({ key, ...v })) }))
}

// ── (b) 出貨原始碼裡寫死的中文 ─────────────────────────────────────────────────────
// 給寫程式的人看、不進使用者畫面的字不算(研究 158 附錄 A 的三類,照語法位置判,不靠標記):
//   · console.* 的參數(開發模式警告)            · throw / new Error(…) 的訊息
//   · `xxxMeta = { component: … }`(componentMeta:建置與稽核用的用途說明)
/** 一行裡 `i18n-dev-only: <理由>` 的理由(到註解結尾 `*\/` 為止);沒有標記 → undefined、有標記沒理由 → '' */
export function devMarkerReason(line) {
  const m = line.match(/i18n-dev-only:(.*)$/)
  if (!m) return undefined
  return m[1].split('*/')[0].trim()
}

const NODE_ENV_GUARD = /process\.env\.NODE_ENV\s*!==?\s*['"]production['"]/
/** 被呼叫的函式本體只是把參數交給 console.*(例 `const warn = (msg) => console.warn(…)`、`warnStepOnce(key, msg)`)→ 它的參數也是開發者訊息。
 *  可以隔幾層:本體呼叫的函式本身會交給 console.*(例 `warnStepOnce` → DS 開發提醒出口 `dsDevWarn` → console.warn;2026-12-11 BL-429) */
function forwardsToConsole(checker, call, cache) {
  if (!checker) return false
  const e = call.expression
  let sym = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(e) ? e.name : e)
  if (!sym) return false
  if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym)
  const d = sym.valueDeclaration ?? sym.declarations?.[0]
  if (!d) return false
  if (cache.has(d)) return cache.get(d)
  const fn = ts.isVariableDeclaration(d) ? d.initializer : d
  let hit = false
  cache.set(d, false) // 遞迴中先當「不是」,互相呼叫不會無限遞迴
  if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) || ts.isFunctionDeclaration(fn)) && fn.body) {
    const scan = (n) => {
      if (hit) return
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'console') hit = true
      else if (ts.isCallExpression(n) && forwardsToConsole(checker, n, cache)) hit = true
      ts.forEachChild(n, scan)
    }
    scan(fn.body)
  }
  cache.set(d, hit)
  return hit
}

function isDevOnly(node, checker, cache = new Map()) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isCallExpression(p)) {
      const e = p.expression
      if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'console') return true
      if (forwardsToConsole(checker, p, cache)) return true
    }
    // 只在開發模式跑的區塊(`if (process.env.NODE_ENV !== 'production') { … }`)
    if (ts.isIfStatement(p) && NODE_ENV_GUARD.test(p.expression.getText()) && node.pos >= p.thenStatement.pos && node.end <= p.thenStatement.end) return true
    if (ts.isThrowStatement(p)) return true
    if (ts.isNewExpression(p) && ts.isIdentifier(p.expression) && /Error$/.test(p.expression.text)) return true
    if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) && /Meta$/.test(p.name.text) && p.initializer) {
      let init = p.initializer
      while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression
      if (ts.isObjectLiteralExpression(init) && init.properties.some((x) => ts.isPropertyAssignment(x) && ts.isIdentifier(x.name) && x.name.text === 'component')) return true
    }
    // 型別位置的字面值(例 `type Kind = '列'`)不是畫面字
    if (ts.isTypeNode(p) && !ts.isExpressionWithTypeArguments(p)) return true
  }
  return false
}

/**
 * 回傳 [{ file, line, text }]:出貨檔裡含中文、不在任何預設字範圍、也不是開發者訊息的字串 / 模板片段 / JSX 文字。
 * `files` = 要掃的 SourceFile(預設 = shippedFiles)。
 */
export function scanHardcodedCjk(program, defaultRanges, { dsRoot = DS_ROOT, files, checker = program.getTypeChecker() } = {}) {
  const out = []
  const cache = new Map()
  for (const sf of files ?? shippedFiles(program, dsRoot)) {
    const ranges = defaultRanges.get(resolve(sf.fileName)) ?? []
    const inDefault = (n) => { const s = n.getStart(sf); const e = n.getEnd(); return ranges.some(([a, b]) => s >= a && e <= b) }
    // 語法位置判不出的開發者訊息(例:回傳原因字串、由呼叫端丟進 Error):同一行或上一行標 `i18n-dev-only: <理由>`(理由必填)
    const lines = sf.text.split('\n')
    const devMarked = (n) => {
      const ln = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line
      if ([lines[ln], lines[ln - 1] ?? ''].some((l) => !!devMarkerReason(l))) return true
      // 整個宣告標一次(2026-12-11 BL-429,DS 開發提醒的代號登記表):宣告那一行的上一行標 `i18n-dev-only: <理由>` → 整個初始值都算
      for (let p = n.parent; p; p = p.parent) {
        if (ts.isVariableStatement(p)) {
          const at = sf.getLineAndCharacterOfPosition(p.getStart(sf)).line
          return !!devMarkerReason(lines[at - 1] ?? '')
        }
      }
      return false
    }
    const visit = (node) => {
      let text = null
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) text = node.text
      else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) text = node.text
      else if (ts.isJsxText(node)) text = node.text
      if (text !== null && CJK_RE.test(text) && !inDefault(node) && !isDevOnly(node, checker, cache) && !devMarked(node)) {
        out.push({ file: rel(dsRoot, sf.fileName), line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text: text.trim().slice(0, 60) })
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  return out
}

// ── 產出:型別檔與 README 鍵清單(同一份字表)──────────────────────────────────────
export const CATALOG_TS_REL = 'src/lib/i18n/i18n-label-catalog.ts'
export const README_REL = 'src/lib/i18n/README.md'
export const README_START = '<!-- i18n-label-catalog:start(scripts/gates/static/i18n-label-catalog.mjs --write 產生,不要手改)-->'
export const README_END = '<!-- i18n-label-catalog:end -->'

const propKey = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`)

export function renderCatalogTs(table) {
  const out = [
    '// 自動產生 —— `node scripts/gates/static/i18n-label-catalog.mjs --write`;不要手改(CI 跑 `--check` 比對原始碼)。',
    '// 鍵與型別由原始碼裡的 t() / resolveI18nLabels / useI18nLabels 呼叫機械讀出(scripts/lib/i18n-catalog.mjs;lib/i18n/README.md「全部可換的鍵」)。',
    '',
    '/**',
    ' * DS 全部可換的字:componentKey → 鍵 → 型別(字串,或帶參數的句子的函式簽名)。',
    ' * 下游整份字表寫成 `const labels = { … } satisfies I18nLabelCatalog`,少一個鍵、多一個不存在的鍵、',
    ' * 型別不對(該給函式卻給字串)在型別層就報;只換一部分的照舊用 `I18nLabels` / `Partial`。',
    ' * 新版 DS 多了鍵 → 這個型別跟著多,沒補的字表編不過(= 「缺鍵」的訊號,BL-087 (a))。',
    ' */',
    'export interface I18nLabelCatalog {',
  ]
  for (const { componentKey, keys } of table) {
    out.push(`  ${propKey(componentKey)}: {`)
    for (const { key, type } of keys) out.push(`    ${propKey(key)}: ${type}`)
    out.push('  }')
  }
  out.push('}', '')
  return out.join('\n')
}

export function renderReadmeSection(table) {
  const total = table.reduce((n, c) => n + c.keys.length, 0)
  const fn = table.reduce((n, c) => n + c.keys.filter((k) => k.type !== 'string').length, 0)
  const out = [
    README_START,
    '',
    `共 ${table.length} 個 componentKey、${total} 個鍵(其中 ${fn} 個是函式 = 帶參數的句子,標 \`()\`;簽名見 \`I18nLabelCatalog\`,\`./i18n-label-catalog.ts\`)。`,
    '',
    '| componentKey | 鍵 |',
    '|---|---|',
  ]
  for (const { componentKey, keys } of table) {
    out.push(`| \`${componentKey}\` | ${keys.map(({ key, type }) => `\`${key}${type === 'string' ? '' : '()'}\``).join(' · ')} |`)
  }
  out.push('', README_END)
  return out.join('\n')
}

/** README 裡兩個標記之間換成新內容;沒有標記 → null */
export function spliceReadme(readme, section) {
  const a = readme.indexOf(README_START)
  const b = readme.indexOf(README_END)
  if (a < 0 || b < a) return null
  return readme.slice(0, a) + section + readme.slice(b + README_END.length)
}

// ── selftest 用的合成樹(兩支閘共用)─────────────────────────────────────────────
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'

const syntheticRoots = []
/** 在暫存資料夾造一棵最小 DS 樹(tsconfig + src/...),回傳 dsRoot;程式結束時刪掉(呼叫端造好之後還會再讀)。`files` = { 'src/相對路徑': 內容 } */
export function makeSyntheticDs(files) {
  const root = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'i18n-catalog-selftest-'))
  if (!root || !existsSync(root)) throw new Error('mkdtemp 失敗(回空)')
  if (!syntheticRoots.length) process.once('exit', () => syntheticRoots.forEach((dir) => rmSync(dir, { recursive: true, force: true })))
  syntheticRoots.push(root)
  writeFileSync(join(root, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', jsx: 'preserve', strict: true, skipLibCheck: true, noEmit: true, types: [], baseUrl: '.', paths: { '@/design-system/*': ['./src/*'] } },
    include: ['src'],
  }))
  const stub = [
    'export type I18nLabelValue = string | ((...args: never[]) => string)',
    'export function useI18n(): { t: { (c: string, k: string, f: string): string; <F extends (...a: never[]) => string>(c: string, k: string, f: F): F } } { return null as never }',
    'export function resolveI18nLabels<T extends object>(t: unknown, ck: string, d: T, o?: Partial<T>, opts?: { keyPrefix?: string }): T { return d }',
    'export function useI18nLabels<T extends object>(ck: string, d: T, o?: Partial<T>, opts?: { keyPrefix?: string }): T { return d }',
  ].join('\n')
  const all = { 'src/lib/i18n/i18n-context.tsx': stub, ...files }
  for (const [p, src] of Object.entries(all)) {
    mkdirSync(dirname(join(root, p)), { recursive: true })
    writeFileSync(join(root, p), src)
  }
  return root
}
