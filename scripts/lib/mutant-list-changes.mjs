/**
 * 突變名單檔(`export const MUTANTS = [ … ]`)新舊兩版:哪幾個突變的定義變了。給 ci-control-scope 用 —— 草稿那一輪只改名單時,只跑那幾個。
 * 註解與空白不算。說不出是哪幾個 → null,呼叫端整支照跑:名單以外的程式改了、改到用展開(`...[…].map`)寫出來的那幾個、有一筆的 id 不是字串或重複、讀不到名單。
 * 拿掉的突變不列(沒有東西可跑);它負責的列還有沒有突變宣告,由檢查的第 0 片靜態驗。
 */
import { createRequire } from 'node:module'
import { maskComments } from './source-comments.mjs'

/** 一個一個字詞印出來:空白、換行不影響,字串與正規式裡面的空白照舊算 */
function plain(ts, node, source) {
  const words = []
  const visit = (child) => { if (child.getChildCount(source)) child.getChildren(source).forEach(visit); else words.push(child.getText(source)) }
  visit(node)
  return words.join('\n')
}

function readList(ts, text) {
  const source = ts.createSourceFile('mutants.mjs', maskComments(text), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const isList = (node) => ts.isVariableStatement(node) && node.declarationList.declarations.some((d) => d.name.getText(source) === 'MUTANTS' && d.initializer && ts.isArrayLiteralExpression(d.initializer))
  const lists = source.statements.filter(isList)
  if (source.parseDiagnostics.length || lists.length !== 1 || lists[0].declarationList.declarations.length !== 1) return null
  const byId = new Map()
  const spreads = []
  for (const element of lists[0].declarationList.declarations[0].initializer.elements) {
    if (ts.isSpreadElement(element)) { spreads.push(plain(ts, element, source)); continue }
    const id = ts.isObjectLiteralExpression(element) && element.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(source) === 'id')?.initializer
    if (!id || !ts.isStringLiteral(id) || byId.has(id.text)) return null
    byId.set(id.text, plain(ts, element, source))
  }
  return { byId, fixed: JSON.stringify([source.statements.filter((node) => !isList(node)).map((node) => plain(ts, node, source)), spreads]) }
}

/** @returns {string[] | null} 新版裡新增或定義變了的突變 id;說不出 → null */
export function changedMutants(before, after) {
  const ts = createRequire(import.meta.url)('typescript')
  const [was, now] = [readList(ts, before), readList(ts, after)]
  if (!was || !now || was.fixed !== now.fixed) return null
  return [...now.byId].filter(([id, text]) => was.byId.get(id) !== text).map(([id]) => id)
}
