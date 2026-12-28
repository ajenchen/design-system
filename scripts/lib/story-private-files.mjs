// 元件資料夾裡 `_` 開頭的檔(範例的示範小工具、量測夾具):哪些是「讀者看得到的範例」的一部分(2026-12-28)
//
// 為什麼要分:範例分層檢查(scripts/gates/static/story-layer-drift-invariant.mjs)原本只看 *.stories.tsx,同一段寫死的間距從範例檔
// 搬進旁邊的 `_x-demo.tsx` 就看不到。但不能照檔名整批收:
//   · 只被 test-only 範例用到的(量測夾具、點擊探針)讀者看不到 —— 跟檢查對 test-only 範例的界線同一條;
//   · 只被元件自己的程式用到的(例:Menu/_disabled-parts.tsx)是出貨的元件,不是範例。
// 所以看的是「誰用它」:從每個範例檔**給讀者看的部分**匯入的,以及它再匯入的 `_` 檔。
import ts from 'typescript'
import { resolveDsImport } from './story-import-reach.mjs'

const STORY = /\.stories\.tsx$/
const HELPERS = 'packages/design-system/src/stories-helpers/'
/** 元件 / patterns / tokens 資料夾裡 `_` 開頭的程式檔,或住在 `_` 開頭資料夾裡的(共用小工具資料夾另有自己的檢查) */
export const isPrivateFile = (path) => /^packages\/design-system\/src\/.*\/_.+\.tsx?$/.test(path) && !path.startsWith(HELPERS) && !/\.(?:stories|test|d)\.tsx?$/.test(path)
/** 沿著它繼續往下追的檔:`_` 檔與共用小工具。元件自己的程式不追(它用到的 `_` 檔是出貨程式) */
const isFollowed = (path) => isPrivateFile(path) || path.startsWith(HELPERS)

/** 一個檔裡真的用到的匯入(只有型別的不算);`hidden` = 不算「用到」的區段(test-only 範例) */
function usedImports(path, text, hiddenRanges) {
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const hidden = hiddenRanges ? hiddenRanges(sf) : []
  const visible = (pos) => !hidden.some(([a, b]) => pos >= a && pos < b)
  const names = new Set()
  const out = new Set()
  const visit = (n) => {
    if (ts.isImportDeclaration(n)) return
    if (ts.isIdentifier(n) && visible(n.getStart(sf))) names.add(n.text)
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) && visible(n.getStart(sf))) out.add(n.arguments[0].text)
    ts.forEachChild(n, visit)
  }
  ts.forEachChild(sf, visit)
  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) && st.moduleSpecifier && !st.isTypeOnly) out.add(st.moduleSpecifier.text)
    if (!ts.isImportDeclaration(st)) continue
    const clause = st.importClause
    if (clause?.isTypeOnly) continue
    const bound = clause?.namedBindings
    const locals = [clause?.name?.text, ...(bound && ts.isNamespaceImport(bound) ? [bound.name.text] : []),
      ...(bound && ts.isNamedImports(bound) ? bound.elements.filter((e) => !e.isTypeOnly).map((e) => e.name.text) : [])].filter(Boolean)
    if (!clause || locals.some((name) => names.has(name))) out.add(st.moduleSpecifier.text)
  }
  return [...out]
}

/**
 * @param {{ files: string[], has: (path: string) => boolean, read: (path: string) => string }} tree 檔案樹(files = 範例檔 + `_` 檔 + 共用小工具)
 * @param {(sf: ts.SourceFile) => [number, number][]} testOnlyRanges 範例檔裡讀者看不到的區段(由呼叫端給,界線只有一份)
 * @returns {{ visible: string[], hidden: string[], unresolved: string[] }} visible / hidden 只列 .tsx(.ts 沒有畫面,只用來往下追)
 */
export function storyPrivateFiles(tree, testOnlyRanges) {
  const seen = new Set()
  const unresolved = []
  const follow = (path, hiddenRanges) => {
    const text = tree.read(path)
    if (typeof text !== 'string') { unresolved.push(`${path}(讀不到內容)`); return }
    // 先用字面篩一次再剖語法;共用小工具之間會用 `./x` 互相匯入,看不出來,一律剖
    if (!path.startsWith(HELPERS) && !/['"`][^'"`\n]*\/(?:_|stories-helpers\/)/.test(text)) return
    for (const spec of usedImports(path, text, hiddenRanges)) {
      const hit = resolveDsImport(tree.has, path, spec)
      if (hit === null) { if (/\/_/.test(spec)) unresolved.push(`${path} → ${spec}`); continue }
      if (hit === undefined || !isFollowed(hit) || seen.has(hit)) continue
      seen.add(hit)
      follow(hit)
    }
  }
  for (const path of tree.files) if (STORY.test(path)) follow(path, testOnlyRanges)
  const candidates = tree.files.filter((f) => isPrivateFile(f) && f.endsWith('.tsx')).sort()
  return { visible: candidates.filter((f) => seen.has(f)), hidden: candidates.filter((f) => !seen.has(f)), unresolved }
}
