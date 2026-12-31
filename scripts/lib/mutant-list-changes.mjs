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

/** JSX 內文畫出來的字:換行兩邊的空白(含空行)不畫,同一行裡的照畫 —— 標籤前換行會少掉一個空白,那算改 */
function jsxWords(raw) {
  const lines = raw.split(/\r\n|\n|\r/)
  return lines.map((line, i) => { const head = i ? line.replace(/^[ \t]+/, '') : line; return i < lines.length - 1 ? head.replace(/[ \t]+$/, '') : head }).filter(Boolean).join(' ')
}

/** 語法樹:每個節點的種類與層次 + 字詞。只比字詞會漏掉換行改變意思的寫法(return 後面換行就變成沒有回傳值)。註解不在樹上(JSDoc 節點略過) */
function shape(ts, node, source) {
  if (node.kind === ts.SyntaxKind.JsxText) { const words = jsxWords(node.getFullText(source)); return words && `${node.kind}:${words}` }
  const children = node.getChildren(source).filter((child) => !ts.isJSDoc(child))
  return children.length ? `${node.kind}(${children.map((child) => shape(ts, child, source)).filter(Boolean).join('\n')})` : `${node.kind}:${node.getText(source)}`
}

const CSS_STRING_OR_SPACE = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|\s+/g
/** 樣式檔:註解拿掉、字串以外的空白併成一格;字串沒關好 → null */
function cssShape(text) {
  const masked = maskComments(text, { kind: 'css' })
  if (/["']/.test(masked.replace(CSS_STRING_OR_SPACE, ''))) return null
  return masked.replace(CSS_STRING_OR_SPACE, (word) => (/^\s/.test(word) ? ' ' : word)).trim()
}

const SCRIPT_KINDS = { ts: 'TS', mts: 'TS', cts: 'TS', tsx: 'TSX', jsx: 'JSX', js: 'JS', mjs: 'JS', cjs: 'JS' }
/**
 * 程式本身有沒有變(「只改註解與空白」的唯一判法):字詞與語法樹一起比,註解與不改變意思的空白不算,字串與畫面上的字裡的空白算。
 * 一樣 → [];不一樣 → ['code'];任一版讀不懂、或不是程式也不是樣式檔 → null,呼叫端一律當成有改。
 * @returns {string[] | null}
 */
export function changedCode(before, after, path = 'gate.mjs') {
  const extension = /\.([a-z]+)$/i.exec(path)?.[1]?.toLowerCase()
  const read = () => {
    if (extension === 'css') return cssShape
    if (!SCRIPT_KINDS[extension]) return () => null
    const ts = createRequire(import.meta.url)('typescript')
    return (text) => {
      const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind[SCRIPT_KINDS[extension]])
      return source.parseDiagnostics.length ? null : shape(ts, source, source)
    }
  }
  const [was, now] = [before, after].map(read())
  if (was === null || now === null) return null
  return was === now ? [] : ['code']
}

/** @returns {string[] | null} 新版裡新增或定義變了的突變 id;說不出 → null */
export function changedMutants(before, after) {
  const ts = createRequire(import.meta.url)('typescript')
  const [was, now] = [readList(ts, before), readList(ts, after)]
  if (!was || !now || was.fixed !== now.fixed) return null
  return [...now.byId].filter(([id, text]) => was.byId.get(id) !== text).map(([id]) => id)
}

/**
 * 檢查檔新舊兩版:哪幾列是新加的、或它所在的那一段(`part(…)` 一次呼叫)改了。註解與空白不算;一段裡改到一行,整段的列都算。
 * 段以外的共用函式改了看不出來(整支每一列都可能受影響,由每週那一輪量)。讀不懂、或任一版沒有段 → null。
 * @returns {string[] | null}
 */
export function changedRows(before, after) {
  const ts = createRequire(import.meta.url)('typescript')
  const read = (text) => {
    const source = ts.createSourceFile('gate.mjs', maskComments(text), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
    const parts = new Map()
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'part') parts.set(plain(ts, node, source), node.getText(source))
      ts.forEachChild(node, visit)
    }
    visit(source)
    return source.parseDiagnostics.length || !parts.size ? null : parts
  }
  const [was, now] = [read(before), read(after)]
  if (!was || !now) return null
  return [...new Set([...now].filter(([key]) => !was.has(key)).flatMap(([, text]) => [...text.matchAll(/\bcheck\('([^']+)'/g)].map((m) => m[1])))].sort()
}
