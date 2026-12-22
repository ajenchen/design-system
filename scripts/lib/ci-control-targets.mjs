/**
 * 瀏覽器檢查的對照組(--selftest)宣告要改壞哪些元件原始碼檔(BL-848,0.1.0-beta.168)。給 ci-control-scope 判「這次的改動碰不碰得到它」。
 * 只讀宣告、不猜:名字含 MUTANT / MUTATION 的陣列,每一筆都要是帶 `file:` 的物件,值是字串(或同檔的字串常數、兩邊都是字串的三元),
 * 而且那個檔真的在元件原始碼裡。有一筆推不出、沒有這種陣列、或另外攔網路改內容(route / fulfill:改的是打包後的檔,宣告裡沒有原始碼檔)
 * → 回 null,呼叫端一律照跑。想讓一支對照組可以略過,就在它每一筆突變寫明 `file:`。
 */
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

export const DS_SOURCE = 'packages/design-system/src'
const DECLARATION = /MUTANT|MUTATION/i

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
