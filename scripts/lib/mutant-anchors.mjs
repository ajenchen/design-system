/**
 * 弄壞對照(突變)要改的原始碼片段還在不在(靜態;不開瀏覽器)。
 *
 * 檢查的 --selftest 把 DS 原始碼的某一段換成壞的寫法,用 scripts/lib/ds-source-harness.mjs 的 replaceOnce 找那一段;原始碼改了、找不到
 * (或找到兩處)就丟 SELFTEST-STALE。那要等瀏覽器開起來、輪到那一個突變才知道,而且一次只報一個:2026-12-31 一輪雲端檢查裡
 * 13 格因此變紅(run 52985367616),改一次表格原始碼就要多等一輪。這裡直接讀檢查的程式,把每一段拿去比對現在的原始碼,一次列完。
 *
 * 只判看得懂的:片段是寫死的正規式(或同檔 const 指到的)、改的檔寫得出來、而且這是那個突變的第一次替換(之後幾次改的是改過的內容,
 * 靜態算不出來)。看不懂的列數字,不當成過,照舊由 --selftest 自己量。
 * 故意寫一段不存在的(證明對不上會紅的那一格):同一行或上一行註解寫「刻意對不上:<理由>」。
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const DS_SRC = 'packages/design-system/src'
const ON_PURPOSE = /刻意對不上[:\uFF1A]\s*\S{2,}/

/** 一支檢查的程式 → [{ line, pattern: RegExp, file: string }](看得懂的)與 unread(看不懂的次數)。純函式。 */
function anchorsOf(source, ts) {
  const tree = ts.createSourceFile('gate.mjs', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  // 名字 → const 的初值;同一個名字在這支檔裡還有別的宣告(參數、let、另一個 const、解構)就不採:分不清這裡用的是哪一個
  const consts = new Map()
  const collect = (node) => {
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node)) && ts.isIdentifier(node.name)) {
      const own = ts.isVariableDeclaration(node) && node.initializer && node.parent.flags & ts.NodeFlags.Const
      consts.set(node.name.text, own && !consts.has(node.name.text) ? node.initializer : null)
    }
    ts.forEachChild(node, collect)
  }
  collect(tree)
  const resolve = (node) => (node && ts.isIdentifier(node) ? consts.get(node.text) ?? null : node ?? null)
  const text = (node) => { const value = resolve(node); return value && ts.isStringLiteralLike(value) ? value.text : null }
  const regex = (node) => {
    const value = resolve(node)
    if (!value || !ts.isRegularExpressionLiteral(value)) return null
    const [, body, flags] = /^\/([\s\S]*)\/([a-z]*)$/.exec(value.text)
    try { return new RegExp(body, `${flags.replace('g', '')}g`) } catch { return null }
  }
  /** 這個函式拿到的是檔案原文:突變物件(有 file)的屬性,或 mutantFor 的引數 */
  const takesOriginal = (fn) => (ts.isPropertyAssignment(fn.parent) && fn.parent.parent.properties.some((property) => property.name?.getText(tree) === 'file'))
    || (ts.isCallExpression(fn.parent) && fn.parent.expression.getText(tree) === 'mutantFor')
  /** 第一次替換 = 拿到的就是檔案原文:那個函式的參數名,而且函式裡沒有改過它(=、+=、&&=、解構、++ 都算) */
  const readsOriginal = (node) => {
    if (!ts.isIdentifier(node)) return false
    const names = (target) => (ts.isIdentifier(target) ? target.text === node.text : Boolean(ts.forEachChild(target, (child) => names(child) || undefined)))
    for (let up = node.parent; up; up = up.parent) {
      if (!ts.isFunctionLike(up) || !up.parameters.some((param) => names(param.name))) continue
      if (!up.parameters.some((param) => ts.isIdentifier(param.name) && param.name.text === node.text) || !takesOriginal(up)) return false
      let changed = false
      const look = (child) => {
        if (ts.isBinaryExpression(child) && child.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && child.operatorToken.kind <= ts.SyntaxKind.LastAssignment && names(child.left)) changed = true
        else if ((ts.isPrefixUnaryExpression(child) || ts.isPostfixUnaryExpression(child)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(child.operator) && names(child.operand)) changed = true
        ts.forEachChild(child, look)
      }
      look(up.body)
      return !changed
    }
    return false
  }
  const targetOf = (node) => {
    for (let up = node.parent; up; up = up.parent) {
      if (ts.isCallExpression(up) && up.expression.getText(tree) === 'mutantFor') return text(up.arguments[1])
      if (!ts.isObjectLiteralExpression(up)) continue
      const file = up.properties.find((property) => ts.isPropertyAssignment(property) && property.name.getText(tree) === 'file')
      if (file) return text(file.initializer)
    }
    return null
  }
  const lines = source.split('\n')
  const onPurpose = (line) => ON_PURPOSE.test(lines[line - 1] ?? '') || (/^\s*\/\//.test(lines[line - 2] ?? '') && ON_PURPOSE.test(lines[line - 2]))
  const anchors = []
  let unread = 0
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'replaceOnce') {
      const pattern = regex(node.arguments[1])
      const file = pattern && readsOriginal(node.arguments[0]) ? targetOf(node) : null
      const line = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
      if (!file) unread += 1
      else if (!onPurpose(line)) anchors.push({ line, pattern, file })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { anchors, unread }
}

/** 每一支檢查的片段比對現在的 DS 原始碼。gates = 相對 root 的路徑;readGate 給對照組塞一支假的檢查。 @returns {{ problems: string[], checked: number, unread: number }} */
export function staleAnchors(root, gates, readGate = (gate) => readFileSync(join(root, gate), 'utf8')) {
  const ts = createRequire(import.meta.url)('typescript')
  const sources = new Map()
  const read = (file) => {
    if (!sources.has(file)) { const path = join(root, DS_SRC, file); sources.set(file, existsSync(path) ? readFileSync(path, 'utf8') : null) }
    return sources.get(file)
  }
  const problems = []
  let checked = 0
  let unread = 0
  for (const gate of gates) {
    const source = readGate(gate)
    if (!source.includes('replaceOnce') || !/ds-source-harness\.mjs/.test(source)) continue
    const found = anchorsOf(source, ts)
    unread += found.unread
    for (const { line, pattern, file } of found.anchors) {
      checked += 1
      const target = read(file)
      const hits = target === null ? null : target.match(pattern)?.length ?? 0
      if (hits !== 1) problems.push(`${gate}:${line} 要改的那一段在 ${DS_SRC}/${file} ${hits === null ? '讀不到(檔案不在)' : `有 ${hits} 處(應為 1)`}:${pattern.source.slice(0, 160)}`)
    }
  }
  return { problems, checked, unread }
}
