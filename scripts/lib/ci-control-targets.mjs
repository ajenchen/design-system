/**
 * 瀏覽器檢查的對照組(--selftest)宣告要改壞哪些元件原始碼檔(BL-848,0.1.0-beta.168)。給 ci-control-scope 判「這次的改動碰不碰得到它」。
 * 只讀宣告、不猜:名字含 MUTANT / MUTATION 的陣列,每一筆都要是帶 `file:` 的物件,值是字串(或同檔的字串常數、兩邊都是字串的三元),
 * 而且那個檔真的在元件原始碼裡。有一筆推不出、沒有這種陣列、或另外攔網路改內容(route / fulfill:改的是打包後的檔,宣告裡沒有原始碼檔)
 * → 回 null,呼叫端一律照跑。想讓一支對照組可以略過,就在它每一筆突變寫明 `file:`。
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

export const DS_SOURCE = 'packages/design-system/src'
const DECLARATION = /MUTANT|MUTATION/i

const ALIASES = [['@/design-system/', `${DS_SOURCE}/`], ['@/lib/', `${DS_SOURCE}/lib/`]] // 同 packages/design-system/tsconfig.json 的 paths
/** import 寫的字 → 元件原始碼檔(還沒補副檔名);外部套件 → null;`@/` 開頭卻認不得 → 原樣(找不到檔,整支當不知道) */
const sourcePath = (from, dir) => {
  if (from.startsWith('.')) return join(dir, from)
  const alias = ALIASES.find(([prefix]) => from.startsWith(prefix))
  return alias ? alias[1] + from.slice(alias[0].length) : /^@(?:\/|qijenchen\/)/.test(from) ? from : null
}
/** 檢查的程式裡寫給頁面 import 的字;相對路徑不收腳本自己 import 的(都帶副檔名)與樣式檔(改到樣式一律照跑) */
export const pageImports = (code) => [...code.matchAll(/@\/[^'"`\s]*|(?<=(?:from|import)\s*\(?\s*['"])\.\/[^'"`\s]*(?=['"])/g)].map(([from]) => from).filter((from) => !/^\.\/.*\.(?:mjs|cjs|js|json|css)$/.test(from))

/**
 * 檢查的頁面用得到哪些元件原始碼:程式碼裡寫到的每一個 `@/…`(與相對於元件原始碼目錄的 `./…`),連同它們一路 import 的(型別、動態 import 也算,寧多勿少)。
 * 不知道 → null,呼叫端照跑:一個都沒寫、有一個算出來才知道或找不到檔、`@/` 後面不是認得的那兩種、或開的是建好的 Storybook(裡面什麼元件都有)。
 * 推的有沒有包住打包工具實際收進去的檔,由 test-ci-control-scope 逐支核對。
 * code = 檢查與它 import 的程式,註解先拿掉;gate = 檢查自己那支。
 */
export function pageSources(code, { gate = code, exists = (file) => existsSync(file), read = (file) => readFileSync(file, 'utf8'), root = process.cwd() } = {}) {
  if (/openStory|StorybookBuild|storybook-static|iframe\.html|--static\b/.test(gate)) return null
  const ts = createRequire(import.meta.url)('typescript')
  const find = (path) => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => `${path}${end}`).find((path) => /\.[a-z]+$/.test(path) && exists(join(root, path)))
  const queue = pageImports(code).map((from) => sourcePath(from, DS_SOURCE))
  if (!queue.length) return null
  const seen = new Set()
  while (queue.length) {
    const file = find(queue.pop())
    if (!file) return null
    if (seen.has(file)) continue
    seen.add(file)
    if (!/\.tsx?$/.test(file)) continue
    for (const { fileName: from } of ts.preProcessFile(read(join(root, file)), true, true).importedFiles) {
      const path = sourcePath(from, dirname(file))
      if (path) queue.push(path)
    }
  }
  return seen
}

/** @returns {string[] | null} 元件原始碼檔(repo 相對路徑);推不出 → null */
export function controlTargets(text, { exists = (file) => existsSync(file), root = process.cwd() } = {}) {
  const ts = createRequire(import.meta.url)('typescript')
  const source = ts.createSourceFile('gate.mjs', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const constants = new Map()
  const lists = []
  const mutantForFiles = []
  let rewritesResponses = false
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      if (ts.isStringLiteralLike(node.initializer) && node.parent.flags & ts.NodeFlags.Const) constants.set(node.name.text, node.initializer.text)
      if (DECLARATION.test(node.name.text) && ts.isArrayLiteralExpression(node.initializer)) lists.push(node.initializer)
    }
    if (ts.isCallExpression(node)) {
      if (ts.isPropertyAccessExpression(node.expression) && ['route', 'fulfill'].includes(node.expression.name.text)) rewritesResponses = true
      if (ts.isIdentifier(node.expression) && node.expression.text === 'mutantFor') mutantForFiles.push(node.arguments[1])
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (rewritesResponses || !lists.length) return null

  const targets = new Set()
  const valuesOf = (node) => {
    if (!node) return null
    if (ts.isParenthesizedExpression(node)) return valuesOf(node.expression)
    if (ts.isStringLiteralLike(node)) return [node.text]
    if (ts.isIdentifier(node)) return constants.has(node.text) ? [constants.get(node.text)] : null
    if (ts.isConditionalExpression(node)) {
      const both = [valuesOf(node.whenTrue), valuesOf(node.whenFalse)]
      return both.every(Boolean) ? both.flat() : null
    }
    return null
  }
  const add = (values) => {
    if (!values) return false
    for (const value of values) {
      const file = `${DS_SOURCE}/${value}`
      if (!exists(join(root, file))) return false
      targets.add(file)
    }
    return true
  }
  const declared = (node) => {
    if (ts.isParenthesizedExpression(node)) return declared(node.expression)
    if (ts.isObjectLiteralExpression(node)) {
      const file = node.properties.find((property) => property.name && ts.isIdentifier(property.name) && property.name.text === 'file')
      return Boolean(file) && ts.isPropertyAssignment(file) && add(valuesOf(file.initializer))
    }
    // ...[…].map((x) => ({ …, file: … }))
    if (ts.isSpreadElement(node) && ts.isCallExpression(node.expression) && ts.isPropertyAccessExpression(node.expression.expression) && node.expression.expression.name.text === 'map') {
      const body = node.expression.arguments[0]
      return Boolean(body) && ts.isArrowFunction(body) && declared(body.body)
    }
    return false
  }
  for (const list of lists) if (!list.elements.length || !list.elements.every(declared)) return null
  // 清單以外直接叫 mutantFor 的也要說得出改哪一檔(`m.file` = 清單裡的那一欄)
  for (const node of mutantForFiles) if (!(node && ts.isPropertyAccessExpression(node) && node.name.text === 'file') && !add(valuesOf(node))) return null
  return [...targets].sort()
}
