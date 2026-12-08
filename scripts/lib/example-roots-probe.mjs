// 檢視頁同機量測:一張截圖裡「範例本身」在哪幾塊(元件根節點的框;BL-329)
//
// 為什麼要:檢視頁的前後圖與「肉眼看不出」排除原本只看整張截圖的像素差 —— 範例檔改到元件、差異卻只在說明文字時
//(161 BL-272:團隊列滑過才多兩顆鈕,整張圖只拍到說明那段字變了),整張比對分不出「元件變了」還是「只有字變了」。
// 同機量測拍每一張圖時另記這一塊塊的框,判定端(scripts/user-review-page.mjs rootsTouched)逐塊比改前改後:
// 元件本身每一塊都一樣、差異只在框外 → 「靜態圖拍不到」這個改動,照實標、仍上頁。
//
// 怎麼分「說明」與「範例」(查成品,不看 class 名):說明頁的版面元件只住三個模組 —— stories-helpers/anatomy/*、
// examples/example-captions、examples/tutorial-page(與 user-review-page.mjs DOC_LAYOUT_MODULES 同一份範圍;呼叫端從建置的
// assets/ 找出這三個模組各自的 chunk 傳進來)。頁面裡 import 那幾個 chunk(同一個網址 = 同一份模組實體),取它們匯出的元件;
// 一個元素有直接的字、而且往上找到的第一個 React 元件是這些版面元件之一 → 那段字是「說明」。
// 「範例」= 從頁面往下找,子樹裡沒有任何說明字的最大一塊(DS 元件、範例自己的外框與場景都算;說明句裡夾的 DS 元件也自成一塊)。
// 框 = 那一塊與它所有看得見的子孫的外框聯集(浮層、溢出也算進去;寬或高 ≤ 1 的只給讀屏的字不算),視窗座標 = 截圖像素(deviceScaleFactor 1)。
//
// 量不到(說明模組載不進來、頁上沒有 React)→ roots = null 並寫原因;判定端把 null 當「量不到元件框」,不當成沒變。
// 這是 page.evaluate 的函式本體:不准引用模組裡的其他東西(Playwright 只送函式原始碼進頁面)。

/** 頁面裡跑(async):回 { roots: [{ x, y, w, h, tag }] | null, docText, problem? }。docChunks = 說明版面模組 chunk 的網址(絕對)。 */
export const EXAMPLE_ROOTS_PROBE = async ({ docChunks }) => {
  if (!Array.isArray(docChunks) || !docChunks.length) return { roots: null, docText: 0, problem: '沒有說明版面模組的 chunk 可以載(建置裡找不到 anatomy-utils / example-captions / tutorial-page)' }
  const doc = new Set()
  for (const url of docChunks) {
    let mod
    try { mod = await import(url) } catch (error) { return { roots: null, docText: 0, problem: `說明版面模組載不進來(${url}):${String(error?.message ?? error).split('\n')[0]}` } }
    for (const value of Object.values(mod)) {
      if (!value || (typeof value !== 'function' && typeof value !== 'object')) continue
      doc.add(value)
      if (value.render) doc.add(value.render) // forwardRef
      if (value.type) doc.add(value.type) // memo
    }
  }
  const fiberOf = (el) => { const k = Object.keys(el).find((x) => x.startsWith('__reactFiber$')); return k ? el[k] : null }
  // FunctionComponent 0 / ClassComponent 1 / ForwardRef 11 / MemoComponent 14 / SimpleMemoComponent 15
  const COMPONENT = new Set([0, 1, 11, 14, 15])
  let reactSeen = false
  const isDocText = (el) => {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false
    const fiber = fiberOf(el)
    if (!fiber) return false
    reactSeen = true
    for (let f = fiber.return; f; f = f.return) if (COMPONENT.has(f.tag)) return doc.has(f.type) || doc.has(f.elementType)
    return false
  }
  const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT'])
  const hidden = (el) => { const cs = getComputedStyle(el); return cs.display === 'none' || cs.visibility === 'hidden' }
  const memo = new Map()
  let docText = 0
  const hasDoc = (el) => {
    if (memo.has(el)) return memo.get(el)
    let found = false
    if (isDocText(el)) { found = true; docText += 1 }
    for (const child of el.children) if (hasDoc(child)) found = true
    memo.set(el, found)
    return found
  }
  const boxOf = (el) => {
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
    for (const node of [el, ...el.querySelectorAll('*')]) {
      if (SKIP.has(node.tagName) || hidden(node)) continue
      const b = node.getBoundingClientRect()
      // 只給讀屏的字(sr-only:1×1、margin -1)與零寬高的不算畫面 —— 不然框會被拉到 (-1, -1)
      if (b.width <= 1 || b.height <= 1) continue
      x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom)
    }
    return x1 > x0 && y1 > y0 ? { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1) - Math.round(x0), h: Math.round(y1) - Math.round(y0) } : null
  }
  const roots = []
  const visit = (el) => {
    if (SKIP.has(el.tagName) || hidden(el)) return
    if (!hasDoc(el)) { const box = boxOf(el); if (box) roots.push({ ...box, tag: el.tagName.toLowerCase() }); return }
    for (const child of el.children) visit(child)
  }
  for (const child of document.body.children) visit(child)
  if (!reactSeen && !roots.length) return { roots: null, docText, problem: '頁上找不到 React 渲染的內容' }
  return { roots, docText }
}
