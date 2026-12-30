/**
 * scripts/lib/story-import-reach.mjs —— 一個範例檔順著 import 一路追下去,碰不碰得到指定的原始碼(例:畫表格的那一支)
 *
 * 用途(2026-12-22):逐像素基準閘把「這次改過的範例檔」全部打開看有沒有表格;改 234 個檔時多開 688 則,
 * 逐則開過 0 則有表格。畫得出表格的前提是載入得到畫表格的那支程式 → 先追 import,碰不到的不必開瀏覽器。
 *
 * 判不出來一律當成碰得到(照舊打開),所以只會多開、不會漏開:相對路徑 / 別名解析不到檔、`import(變數)`、`import.meta.glob`、
 * 從套件名稱引用 DS 自己(`@qijenchen/*`)。只有型別的 import 也算一條邊(多開,不影響判定)。
 */
import { posix } from 'node:path'
import ts from 'typescript'

const ALIASES = [['@/design-system/', 'packages/design-system/src/'], ['@/lib/', 'packages/design-system/src/lib/'], ['@/', 'src/']]
const TRY = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.mdx', '.json', '/index.tsx', '/index.ts', '/index.js']
const CODE = /\.(tsx?|jsx?|mjs|mdx)$/
const UNKNOWN_HINT = /import\.meta\.glob|\bimport\(/ // 先用字面篩一次,有才剖語法(註解裡提到不算)

/** 匯入的字 → repo 相對路徑;第三方套件回 undefined,解析不到檔回 null(`has` = 這棵樹有沒有這個檔) */
export function resolveDsImport(has, from, spec) {
  const alias = ALIASES.find(([prefix]) => spec.startsWith(prefix))
  if (!alias && !spec.startsWith('.')) return undefined
  const bare = (alias ? alias[1] + spec.slice(alias[0].length) : posix.join(posix.dirname(from), spec)).replace(/\?.*$/, '')
  return TRY.map((ext) => posix.normalize(bare + ext)).find((p) => has(p)) ?? null
}

/** 有沒有追不下去的載入:`import(不是字串)` 或 `import.meta.glob` */
function hasUnknownLoad(path, text) {
  if (!UNKNOWN_HINT.test(text)) return false
  const kind = /\.(tsx|jsx|mdx)$/.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  let found = false
  const visit = (node) => {
    if (found) return
    if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword && !(node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]))) found = true
      else if (/^import\.meta\.glob/.test(node.expression.getText())) found = true
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind))
  return found
}

/**
 * @param {{ has: (path: string) => boolean, read: (path: string) => string }} tree 檔案樹(repo 相對路徑;工作樹或某個 commit)
 * @param {(path: string, text: string) => boolean} isTarget 這個檔是不是要找的
 * @returns {(entry: string) => { reaches: boolean, why: string }}
 */
export function createImportReach(tree, isTarget) {
  const facts = new Map()
  const factOf = (path) => {
    if (facts.has(path)) return facts.get(path)
    const text = tree.read(path)
    const fact = { next: [], stop: null }
    if (isTarget(path, text)) fact.stop = `${path} 就是目標`
    else if (!CODE.test(path)) { /* 樣式、JSON、圖片:沒有程式 import */ }
    else if (hasUnknownLoad(path, text)) fact.stop = `${path} 有解析不了的動態載入`
    else {
      for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
        if (fileName.startsWith('@qijenchen/')) { fact.stop = `${path} 從套件名稱引用 ${fileName}`; break }
        const hit = resolveDsImport(tree.has, path, fileName)
        if (hit === undefined) continue // 第三方套件
        if (hit === null) { fact.stop = `${path} 的 ${fileName} 解析不到檔`; break }
        fact.next.push(hit)
      }
    }
    facts.set(path, fact)
    return fact
  }
  return (entry) => {
    const start = posix.normalize(entry)
    if (!tree.has(start)) return { reaches: true, why: `${start} 不在這棵樹` }
    const seen = new Set([start]); const queue = [start]
    while (queue.length) {
      const fact = factOf(queue.pop())
      if (fact.stop) return { reaches: true, why: fact.stop }
      for (const p of fact.next) if (!seen.has(p)) { seen.add(p); queue.push(p) }
    }
    return { reaches: false, why: `追過 ${seen.size} 個檔` }
  }
}
