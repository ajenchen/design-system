/**
 * 瀏覽器檢查的對照組(--selftest)宣告要改壞哪些元件原始碼檔(BL-848,0.1.0-beta.168)。給 ci-control-scope 判「這次的改動碰不碰得到它」。
 * 只讀宣告、不猜:名字含 MUTANT / MUTATION 的陣列,每一筆都要是帶 `file:` 的物件,值是字串(或同檔的字串常數、兩邊都是字串的三元),
 * 而且那個檔真的在元件原始碼裡。有一筆推不出、沒有這種陣列、或另外攔網路改內容(route / fulfill:改的是打包後的檔,宣告裡沒有原始碼檔)
 * → 回 null,呼叫端一律照跑。想讓一支對照組可以略過,就在它每一筆突變寫明 `file:`。
 * 名單放在另一支檔、用 import 帶進來的也讀(給 `file` = 檢查的路徑);看起來是名單(MUTANTS / MUTATIONS)卻讀不到陣列 → null。
 *
 * `controlItems` 逐項讀:每一項是哪個 id、改哪幾檔、該紅哪幾列。讀不懂的那一欄是 null:id 讀不懂(用 map 展開的)= 點不到名、永遠照跑。
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

export const DS_SOURCE = 'packages/design-system/src'
const DECLARATION = /MUTANT|MUTATION/i

/**
 * 檢查的程式碼掛進頁面的元件原始碼(連同它們一路 import 的);有一個 import 找不到檔 → null(不知道包了什麼)。
 * 起點 = 程式碼裡寫到的每一個 `@/design-system/…`;型別、動態 import 也算進來(寧多勿少)。
 */
export function bundledSources(code, { exists = (file) => existsSync(file), root = process.cwd(), read = diskRead } = {}) {
  const find = (path) => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => `${path}${end}`).find((path) => /\.[a-z]+$/.test(path) && exists(join(root, path)))
  const queue = [...code.matchAll(/['"`]@\/design-system\/([^'"`]+)['"`]/g)].map((match) => `${DS_SOURCE}/${match[1]}`)
  const ts = createRequire(import.meta.url)('typescript')
  const seen = new Set()
  if (!queue.length) return null
  while (queue.length) {
    const file = find(queue.pop())
    if (!file) return null
    if (seen.has(file)) continue
    seen.add(file)
    if (!/\.tsx?$/.test(file)) continue
    for (const { fileName: from } of ts.preProcessFile(read(join(root, file)), true, true).importedFiles) {
      if (!from.startsWith('.') && !from.startsWith('@/design-system/')) continue
      queue.push(from.startsWith('.') ? join(dirname(file), from) : `${DS_SOURCE}/${from.slice('@/design-system/'.length)}`)
    }
  }
  return seen
}

const IMPORTED_LIST = /MUTANTS|MUTATIONS/i

/** 檢查原始碼 → 名單陣列(自己寫的加 import 進來的)、各檔的字串常數;攔網路改內容或讀不到名單 → null */
function readLists(text, { root, file, read }) {
  const ts = createRequire(import.meta.url)('typescript')
  const lists = []
  const mutantForFiles = []
  const parse = (name, body) => {
    const source = ts.createSourceFile(name, body, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
    const constants = new Map()
    const found = { source, constants, lists: [], calls: [], rewritesResponses: false }
    const visit = (node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        if (ts.isStringLiteralLike(node.initializer) && node.parent.flags & ts.NodeFlags.Const) constants.set(node.name.text, node.initializer.text)
        if (DECLARATION.test(node.name.text) && ts.isArrayLiteralExpression(node.initializer)) found.lists.push({ name: node.name.text, node: node.initializer, constants, file: name })
      }
      if (ts.isCallExpression(node)) {
        if (ts.isPropertyAccessExpression(node.expression) && ['route', 'fulfill'].includes(node.expression.name.text)) found.rewritesResponses = true
        if (ts.isIdentifier(node.expression) && node.expression.text === 'mutantFor') found.calls.push({ node: node.arguments[1], constants })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    return found
  }
  const own = parse(file ?? 'gate.mjs', text)
  if (own.rewritesResponses) return null
  lists.push(...own.lists)
  mutantForFiles.push(...own.calls)
  for (const statement of own.source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings || !ts.isNamedImports(statement.importClause.namedBindings)) continue
    for (const element of statement.importClause.namedBindings.elements) {
      const name = (element.propertyName ?? element.name).text
      if (!IMPORTED_LIST.test(name)) continue
      const from = statement.moduleSpecifier.text
      if (!file || !from.startsWith('.')) return null
      let other
      const path = join(dirname(file), from)
      try { other = parse(path, read(join(root, path))) } catch { return null }
      const list = other.lists.find((entry) => entry.name === name)
      if (!list || other.rewritesResponses) return null
      lists.push(list)
    }
  }
  return lists.length ? { ts, lists, mutantForFiles } : null
}

/** 一個寫法 → 它可能的字串;要算才知道 → null */
function stringsOf(ts, node, constants) {
  if (!node) return null
  if (ts.isParenthesizedExpression(node)) return stringsOf(ts, node.expression, constants)
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (ts.isIdentifier(node)) return constants.has(node.text) ? [constants.get(node.text)] : null
  if (ts.isConditionalExpression(node)) {
    const both = [stringsOf(ts, node.whenTrue, constants), stringsOf(ts, node.whenFalse, constants)]
    return both.every(Boolean) ? both.flat() : null
  }
  return null
}
const valueOf = (ts, object, names) => object.properties.find((property) => ts.isPropertyAssignment(property) && names.includes(property.name.text))?.initializer
const diskRead = (path) => readFileSync(path, 'utf8')

/** @returns {string[] | null} 元件原始碼檔(repo 相對路徑);推不出 → null */
export function controlTargets(text, { exists = (file) => existsSync(file), root = process.cwd(), file = null, read = diskRead } = {}) {
  const found = readLists(text, { root, file, read })
  if (!found) return null
  const { ts, lists, mutantForFiles } = found
  const targets = new Set()
  const add = (values) => {
    if (!values) return false
    for (const value of values) {
      const target = `${DS_SOURCE}/${value}`
      if (!exists(join(root, target))) return false
      targets.add(target)
    }
    return true
  }
  const declared = (node, constants) => {
    if (ts.isParenthesizedExpression(node)) return declared(node.expression, constants)
    if (ts.isObjectLiteralExpression(node)) return add(stringsOf(ts, valueOf(ts, node, ['file']), constants))
    // ...[…].map((x) => ({ …, file: … }))
    if (ts.isSpreadElement(node) && ts.isCallExpression(node.expression) && ts.isPropertyAccessExpression(node.expression.expression) && node.expression.expression.name.text === 'map') {
      const body = node.expression.arguments[0]
      return Boolean(body) && ts.isArrowFunction(body) && declared(body.body, constants)
    }
    return false
  }
  for (const { node: list, constants } of lists) if (!list.elements.length || !list.elements.every((node) => declared(node, constants))) return null
  // 清單以外直接叫 mutantFor 的也要說得出改哪一檔(`m.file` = 清單裡的那一欄)
  for (const { node, constants } of mutantForFiles) if (!(node && ts.isPropertyAccessExpression(node) && node.name.text === 'file') && !add(stringsOf(ts, node, constants))) return null
  return [...targets].sort()
}

/**
 * @returns {{ items: { id: string | null, files: string[] | null, rows: string[] | null }[], spans: { file: string, from: number, to: number }[], bundled: Set<string> | null } | null}
 *   bundled = bundledSources;spans = 名單在哪一檔的哪一段(比對「程式碼有沒有寫到改動的檔名」時要扣掉:名單寫到它是逐項判的事)
 */
export function controlItems(text, { exists = (file) => existsSync(file), root = process.cwd(), file, read = diskRead } = {}) {
  const found = readLists(text, { root, file, read })
  if (!found) return null
  const { ts, lists, mutantForFiles } = found
  if (mutantForFiles.some(({ node }) => !(node && ts.isPropertyAccessExpression(node) && node.name.text === 'file'))) return null
  const items = []
  const isObject = (node) => (node && ts.isParenthesizedExpression(node) ? isObject(node.expression) : node && ts.isObjectLiteralExpression(node) ? node : null)
  /** 該紅的列;三元的兩邊都算 */
  const rowsOf = (node, constants) => {
    if (node && ts.isConditionalExpression(node)) { const both = [rowsOf(node.whenTrue, constants), rowsOf(node.whenFalse, constants)]; return both.every(Boolean) ? both.flat() : null }
    const rows = node && ts.isArrayLiteralExpression(node) ? node.elements.map((element) => stringsOf(ts, element, constants)) : null
    return rows?.length && rows.every(Boolean) ? rows.flat() : null
  }
  const readEntry = (object, constants) => {
    return {
      files: stringsOf(ts, valueOf(ts, object, ['file']), constants)?.map((name) => `${DS_SOURCE}/${name}`) ?? null,
      rows: rowsOf(valueOf(ts, object, ['expectRed', 'red']), constants),
    }
  }
  for (const { node: list, constants } of lists) {
    for (const node of list.elements) {
      const own = isObject(node)
      const call = !own && ts.isSpreadElement(node) && ts.isCallExpression(node.expression) ? node.expression : null
      const body = call && call.arguments[0] && ts.isArrowFunction(call.arguments[0]) ? isObject(call.arguments[0].body) : null
      const entry = own || body ? readEntry(own ?? body, constants) : { files: null, rows: null }
      if (!own && !entry.files) {
        // map 展開的:檔名在被展開的那幾筆裡 → 這一段寫到的每一個元件檔都算
        const paths = new Set()
        const visit = (child) => { if (ts.isStringLiteralLike(child) && /\.(?:tsx?|css)$/.test(child.text)) paths.add(`${DS_SOURCE}/${child.text}`); ts.forEachChild(child, visit) }
        visit(node)
        entry.files = paths.size ? [...paths] : null
      }
      if (entry.files && !entry.files.every((name) => exists(join(root, name)))) entry.files = null
      const id = own ? stringsOf(ts, valueOf(ts, own, ['id']), constants) : null
      // id 會接在指令後面(--untouched=),寫法不單純就當成點不到名
      items.push({ id: id?.length === 1 && /^[\w-]+$/.test(id[0]) ? id[0] : null, ...entry })
    }
  }
  const ids = items.map((item) => item.id).filter(Boolean)
  if (!ids.length || new Set(ids).size !== ids.length) return null
  return { items, bundled: bundledSources(text, { exists, root, read }), spans: lists.map(({ node, file: name }) => ({ file: name, from: node.getStart(), to: node.getEnd() })) }
}
