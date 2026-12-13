// 檢視頁同機量測:一張截圖裡「範例本身」在哪幾塊(元件根節點的框;BL-329)
//
// 為什麼要:檢視頁的前後圖與「肉眼看不出」排除原本只看整張截圖的像素差 —— 範例檔改到元件、差異卻只在說明文字時
//(161 BL-272:團隊列滑過才多兩顆鈕,整張圖只拍到說明那段字變了),整張比對分不出「元件變了」還是「只有字變了」。
// 同機量測拍每一張圖時另記這一塊塊的框,判定端(scripts/gates/static/user-review-page.mjs rootsTouched)逐塊比改前改後:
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
//
// mark(點擊 / 聚焦狀態圖用;BL-329):每一塊範例標 data-review-root="<序>",另回每一塊要點的東西與「有沒有 Tab 停得到的東西」。
// 要點的東西 = 範例裡看得見、沒停用、中心在視窗裡的可點元素(按鈕、分頁、選項、勾選、開合鈕 …;離開頁面的連結不點),
// 同一「種」只點第一個(種 = 標籤 + role + 會不會開浮層 / 開合 + type + data-* 屬性名,不看字 —— 行事曆三十個事件方塊是同一種),
// 會開浮層 / 開合的排前面,其餘照文件順序;每塊最多 maxClicksPerRoot 種、整張最多 maxClicks 種。被選中的標 data-review-click="r<塊>-<種的雜湊>",
// 同一份建置重開同一則 story 再跑一次 = 同一組標記(呼叫端每點一個都重開,點完的狀態不帶到下一個);改前改後兩份建置照這個鍵配對。

/** 頁面裡跑(async):回 { roots: [{ x, y, w, h, tag }] | null, docText, problem?, targets?(mark 時)}。docChunks = 說明版面模組 chunk 的網址(絕對)。 */
export const EXAMPLE_ROOTS_PROBE = async ({ docChunks, mark = false, maxClicksPerRoot = 6, maxClicks = 12, maxFocusRoots = 6 }) => {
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
  const rootEls = []
  const visit = (el) => {
    if (SKIP.has(el.tagName) || hidden(el)) return
    if (!hasDoc(el)) { const box = boxOf(el); if (box) { roots.push({ ...box, tag: el.tagName.toLowerCase() }); rootEls.push(el) } return }
    for (const child of el.children) visit(child)
  }
  for (const child of document.body.children) visit(child)
  if (!reactSeen && !roots.length) return { roots: null, docText, problem: '頁上找不到 React 渲染的內容' }
  if (!mark) return { roots, docText }

  for (const n of document.querySelectorAll('[data-review-root], [data-review-click]')) { n.removeAttribute('data-review-root'); n.removeAttribute('data-review-click') }
  const CLICKABLE = 'button, summary, input[type="checkbox"], input[type="radio"], a[href^="#"], [role="button"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="checkbox"], [role="switch"], [role="radio"], [role="treeitem"], [role="combobox"], [aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded]'
  const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex], [contenteditable="true"], [contenteditable=""]'
  // 會隨狀態出現 / 消失的 data-* 名(開著、選中、滑過、聚焦 …)不算種類,不然同一種東西在改前改後會變成兩種
  const VOLATILE = /^data-(state|highlighted|focus|pointer|selected|disabled|active|pressed|hover|open|checked|review)/
  // 停用的、被浮層 / 對話框藏到背後的(inert、aria-hidden —— Radix 開著時把其他地方標成 aria-hidden)都不點、不聚焦
  const off = (n) => n.matches(':disabled') || Boolean(n.closest('[aria-disabled="true"], [inert], [aria-hidden="true"], fieldset:disabled'))
  // 點得到 = 中心那一點最上層就是它(或它裡面的東西):滑過才出現(pointer-events: none)、被蓋住的不點 —— 真點會等到逾時
  const hittable = (n) => {
    const b = n.getBoundingClientRect()
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return Boolean(top) && (top === n || n.contains(top))
  }
  const inView = (n) => {
    if (hidden(n)) return false
    const b = n.getBoundingClientRect()
    if (b.width <= 1 || b.height <= 1) return false
    const cx = b.left + b.width / 2
    const cy = b.top + b.height / 2
    return cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight
  }
  const hash = (text) => { let h = 0x811c9dc5; for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(16).padStart(8, '0') }
  const kindOf = (n) => [n.tagName.toLowerCase(), n.getAttribute('role') ?? '', n.matches('[aria-haspopup]:not([aria-haspopup="false"])') ? 'popup' : '', n.hasAttribute('aria-expanded') ? 'expand' : '', n.getAttribute('type') ?? '',
    ...[...n.attributes].map((a) => a.name).filter((a) => a.startsWith('data-') && !VOLATILE.test(a)).sort()].join('|')
  const opens = (n) => n.matches('[aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded], [aria-controls]')
  const nameOf = (n) => (n.getAttribute('aria-label') || n.textContent || n.getAttribute('title') || n.tagName.toLowerCase()).replace(/\s+/g, ' ').trim().slice(0, 40)
  const targets = []
  let clicks = 0
  rootEls.forEach((el, i) => {
    el.setAttribute('data-review-root', String(i))
    const within = (selector) => [...(el.matches(selector) ? [el] : []), ...el.querySelectorAll(selector)]
    const focusable = i < maxFocusRoots && within(FOCUSABLE).some((n) => n.tabIndex >= 0 && !off(n) && n.getClientRects().length && !hidden(n))
    const firstOfKind = new Map()
    for (const n of within(CLICKABLE)) {
      if (off(n) || !inView(n) || !hittable(n) || n.matches('input[type="file"]') || n.closest('a[href]:not([href^="#"])')) continue
      const kind = kindOf(n)
      if (!firstOfKind.has(kind)) firstOfKind.set(kind, n)
    }
    const chosen = [...firstOfKind].map(([kind, n], order) => ({ kind, n, order })).sort((a, b) => Number(opens(b.n)) - Number(opens(a.n)) || a.order - b.order)
    const list = []
    for (const { kind, n } of chosen.slice(0, maxClicksPerRoot)) {
      if (clicks >= maxClicks) break
      const key = `r${i}-${hash(kind)}`
      n.setAttribute('data-review-click', key)
      list.push({ key, label: nameOf(n), kind })
      clicks += 1
    }
    targets.push({ root: i, focusable, clicks: list })
  })
  return { roots, docText, targets }
}
