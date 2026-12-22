/**
 * source-comments —— 「這份原始碼裡哪幾段是註解」的唯一判法(BL-817,2026-12-22)。
 *
 * 掃寫法的檢查要先把註解拿掉再比對。以前每支各寫一條正規式:先剝區塊註解、再剝行註解,不認字串 —— 字串或行註解裡只要出現
 * 區塊註解的開頭(`accept="image/*"`、說明文字裡的路徑萬用字元),就一路剝到下一個結尾,中間整段真程式從此看不到。
 * 實測全庫有兩份檔被剝掉一大段(data-table.tsx、file-upload.anatomy.stories.tsx),九支檢查都看不到那幾行裡的違規。
 *
 * 這一支認得字串、樣板字串(含巢狀 `${…}`)、正規式字面值、JSX 標籤與 JSX 內文;註解換成同樣長度的空白、換行留著,
 * 所以行號、每一行的欄位、字元位置都跟原檔一樣,呼叫端可以拿位置回去切原文。
 *
 * 為什麼不直接用 TypeScript 剖析:掃全庫的檢查每次都要讀六百多份檔,載入 typescript 加剖析要多花好幾秒。所以平常走這裡的逐字判讀,
 * 只有收尾對不起來(括號 / 標籤沒關,代表判讀走錯或檔案本身有語法錯)才改問 TypeScript。
 * 對不對由 scripts/tests/lib/test-source-comments.mjs 守:packages / apps / src 的每一份 .ts / .tsx,註解位置跟 TypeScript 逐段比對,差一段就紅。
 *
 * CSS 只有區塊註解(`url(https://…)` 裡的兩條斜線不是註解);.mdx 只認大括號包著的區塊註解。
 */
import { createRequire } from 'node:module'

/** 路徑 → 語法;沒給路徑的呼叫端當 .tsx(只認得多、不會少) */
export function sourceKind(path) {
  const ext = /\.([a-z]+)$/i.exec(String(path ?? ''))?.[1]?.toLowerCase()
  if (ext === 'css' || ext === 'mdx') return ext
  return ext === 'ts' || ext === 'mts' || ext === 'cts' ? 'ts' : 'tsx'
}

const CSS_TOKEN = /"(?:[^"\\\n]|\\[\s\S])*"?|'(?:[^'\\\n]|\\[\s\S])*'?|\/\*[\s\S]*?(?:\*\/|$)/g
const MDX_COMMENT = /\{\/\*[\s\S]*?\*\/\}/g
const SINGLE = /'(?:[^'\\\n]|\\[\s\S])*'?/y
const DOUBLE = /"(?:[^"\\\n]|\\[\s\S])*"?/y
// 正規式字面值:中括號裡的斜線不算結尾
const REGEX = /\/(?:[^/\\[\n]|\\[^\n]|\[(?:[^\]\\\n]|\\[^\n])*\])+\/[a-z]*/y
const JS_NEXT = /['"`/<{}]/g
const TEMPLATE_NEXT = /[`\\]|\$\{/g
const TEXT_NEXT = /[<{]/g
const TAG_NEXT = /['"{}<>/]/g
// 後面接的是運算式(不是除號 / 小於)的關鍵字
const BEFORE_EXPRESSION = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'do', 'else', 'instanceof', 'yield', 'await', 'default', 'extends'])
const WORD = /[\w$\u0080-\uffff]/

/** 逐字判讀;回 [起, 迄) 清單,收尾對不起來回 null */
export function lexComments(src, jsx) {
  const ranges = []
  // 層:js = 大括號裡的程式(end = 關掉之後回到哪裡);tag = 開頭 / 結尾標籤裡;text = JSX 內文
  const stack = [{ mode: 'js', depth: 0, end: null }]
  let i = 0
  if (src.startsWith('#!')) { i = src.indexOf('\n'); if (i < 0) return ranges }
  const n = src.length

  const comment = (at) => {
    const block = src[at + 1] === '*'
    let end = src.indexOf(block ? '*/' : '\n', at + 2)
    end = end < 0 ? n : block ? end + 2 : end
    if (!block && src[end - 1] === '\r') end -= 1
    ranges.push([at, end])
    return end
  }
  /** at 之前(跳過空白與註解)的最後一個字在哪;沒有 = -1 */
  const previous = (at) => {
    let p = at - 1
    let r = ranges.length - 1
    for (;;) {
      while (p >= 0 && /\s/.test(src[p])) p -= 1
      while (r >= 0 && ranges[r][0] > p) r -= 1
      if (r >= 0 && p < ranges[r][1] && p >= ranges[r][0]) { p = ranges[r][0] - 1; continue }
      return p
    }
  }
  /** 這個右括號關掉的是 if / while / for / with 的條件嗎(是 → 後面的斜線是正規式,不是除號)。只在右括號後面緊接斜線或小於時才往回找。 */
  const closesCondition = (close) => {
    let depth = 0
    for (let p = close; p >= 0; p -= 1) {
      if (src[p] === ')') depth += 1
      else if (src[p] === '(' && --depth === 0) return /(?:^|[^\w$.])(?:if|while|for|with)\s*$/.test(src.slice(Math.max(0, p - 12), p))
    }
    return false
  }
  /** at 這個位置接的是運算式開頭(→ 斜線是正規式、小於是 JSX)還是接在一個值後面(→ 除號、小於) */
  const expectsExpression = (at) => {
    const p = previous(at)
    if (p < 0) return true
    const c = src[p]
    if (WORD.test(c)) {
      let s = p
      while (s > 0 && WORD.test(src[s - 1])) s -= 1
      return BEFORE_EXPRESSION.has(src.slice(s, p + 1)) && src[s - 1] !== '.'
    }
    if (c === ')') return closesCondition(p)
    if (c === ']' || c === '"' || c === "'" || c === '`') return false
    if ((c === '+' || c === '-') && src[p - 1] === c) return false
    if (c === '!') { const q = previous(p); return q < 0 || !/[\w$)\]]/.test(src[q]) || src[q + 1] !== '!' }
    return true
  }
  /** `<` 是不是 JSX 的開頭(不是泛型的箭頭函式 / 型別參數) */
  const startsJsx = (at) => {
    if (!jsx || !/[A-Za-z_$>]/.test(src[at + 1] ?? '') || !expectsExpression(at)) return false
    const head = /^<([A-Za-z_$][\w$]*)(\s*,|\s+extends\b|\s*=[^>]|\s*>\s*\()/.exec(src.slice(at, at + 200))
    if (!head) return true
    if (!head[2].trim().startsWith('>')) return false
    return src.includes(`</${head[1]}`, at)
  }
  const template = (from) => {
    TEMPLATE_NEXT.lastIndex = from
    for (;;) {
      const m = TEMPLATE_NEXT.exec(src)
      if (!m) return null
      if (m[0] === '`') return m.index + 1
      if (m[0] === '\\') { TEMPLATE_NEXT.lastIndex = m.index + 2; continue }
      stack.push({ mode: 'js', depth: 0, end: 'backtick' }) // 不拿英文的「樣板」當值:ci-steps-for-changes 會把那個字當成同名的資料夾,引用這支的檢查全被選到
      return m.index + 2
    }
  }

  while (i < n) {
    const top = stack[stack.length - 1]
    if (top.mode === 'text') {
      TEXT_NEXT.lastIndex = i
      const m = TEXT_NEXT.exec(src)
      if (!m) return null
      if (m[0] === '{') { stack.push({ mode: 'js', depth: 0, end: 'jsx' }); i = m.index + 1; continue }
      if (src[m.index + 1] === '/') { stack.pop(); stack.push({ mode: 'tag', closing: true, angle: 0 }); i = m.index + 2 } else { stack.push({ mode: 'tag', closing: false, angle: 0 }); i = m.index + 1 }
      continue
    }
    if (top.mode === 'tag') {
      TAG_NEXT.lastIndex = i
      const m = TAG_NEXT.exec(src)
      if (!m) return null
      const at = m.index
      const c = m[0]
      if (c === '"' || c === "'") {
        // JSX 屬性的字串沒有跳脫、可以跨行
        const end = src.indexOf(c, at + 1)
        if (end < 0) return null
        i = end + 1
      } else if (c === '{') { stack.push({ mode: 'js', depth: 0, end: 'jsx' }); i = at + 1 } else if (c === '}') return null
      else if (c === '<') { top.angle += 1; i = at + 1 } else if (c === '/') {
        if (src[at + 1] === '/' || src[at + 1] === '*') i = comment(at)
        else if (src[at + 1] === '>') { stack.pop(); i = at + 2 } else i = at + 1
      } else if (top.angle > 0) { if (src[at - 1] !== '=') top.angle -= 1; i = at + 1 } else {
        stack.pop()
        if (!top.closing) stack.push({ mode: 'text' })
        i = at + 1
      }
      continue
    }
    JS_NEXT.lastIndex = i
    const m = JS_NEXT.exec(src)
    if (!m) break
    const at = m.index
    const c = m[0]
    if (c === "'" || c === '"') { const re = c === "'" ? SINGLE : DOUBLE; re.lastIndex = at; i = at + re.exec(src)[0].length } else if (c === '`') { const next = template(at + 1); if (next === null) return null; i = next } else if (c === '{') { top.depth += 1; i = at + 1 } else if (c === '}') {
      if (top.depth > 0) { top.depth -= 1; i = at + 1 } else {
        if (top.end === null) return null
        stack.pop()
        if (top.end === 'backtick') { const next = template(at + 1); if (next === null) return null; i = next } else i = at + 1
      }
    } else if (c === '/') {
      if (src[at + 1] === '/' || src[at + 1] === '*') { i = comment(at); continue }
      REGEX.lastIndex = at
      const re = expectsExpression(at) ? REGEX.exec(src) : null
      i = at + (re ? re[0].length : 1)
    } else if (startsJsx(at)) { stack.push({ mode: 'tag', closing: false, angle: 0 }); i = at + 1 } else i = at + 1
  }
  return stack.length === 1 && stack[0].depth === 0 ? ranges : null
}

/** TypeScript 認定的註解位置(標準答案;逐字判讀收尾對不起來時、以及對照測試用) */
export function typescriptCommentRanges(src, kind = 'tsx') {
  const ts = createRequire(import.meta.url)('typescript')
  const file = ts.createSourceFile(`x.${kind}`, src, ts.ScriptTarget.Latest, false, kind === 'ts' ? ts.ScriptKind.TS : ts.ScriptKind.TSX)
  const texts = []
  const ends = [0]
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) { texts.push([node.pos, node.end]); return }
    const children = node.getChildren(file)
    if (children.length === 0) ends.push(node.pos, node.end)
    for (const child of children) if (!ts.isJSDoc?.(child)) visit(child)
  }
  visit(file)
  const inText = (at) => texts.some(([a, b]) => at >= a && at < b)
  const found = new Map()
  for (const at of new Set(ends)) {
    for (const r of [...(ts.getLeadingCommentRanges(src, at) ?? []), ...(ts.getTrailingCommentRanges(src, at) ?? [])]) if (!inText(r.pos)) found.set(r.pos, r.end)
  }
  return [...found].sort((a, b) => a[0] - b[0])
}

/** 註解的 [起, 迄) 位置(字元位置,照先後) */
export function commentRanges(src, { path, kind = sourceKind(path) } = {}) {
  if (!src.includes('/*') && (kind === 'css' || kind === 'mdx' || !src.includes('//'))) return []
  if (kind === 'css') return [...src.matchAll(CSS_TOKEN)].filter((m) => m[0][0] === '/').map((m) => [m.index, m.index + m[0].length])
  if (kind === 'mdx') return [...src.matchAll(MDX_COMMENT)].map((m) => [m.index, m.index + m[0].length])
  return lexComments(src, kind === 'tsx') ?? typescriptCommentRanges(src, kind)
}

const memo = new Map()
/** 註解換成同樣長度的空白(換行留著);同一份內容在同一個行程裡只判讀一次 */
export function maskComments(src, { path, kind = sourceKind(path) } = {}) {
  let byText = memo.get(kind)
  if (!byText) memo.set(kind, byText = new Map())
  const known = byText.get(src)
  if (known !== undefined) return known
  let out = ''
  let last = 0
  for (const [start, end] of commentRanges(src, { kind })) {
    out += src.slice(last, start)
    let from = start
    for (let nl = src.indexOf('\n', from); nl >= 0 && nl < end; nl = src.indexOf('\n', from)) { out += ' '.repeat(nl - from) + '\n'; from = nl + 1 }
    out += ' '.repeat(end - from)
    last = end
  }
  out += src.slice(last)
  byText.set(src, out)
  return out
}
