// 檢視頁同機量測:一張截圖裡「範例本身」在哪幾塊(元件根節點的框;BL-329)
//
// 為什麼要:檢視頁的前後圖與「肉眼看不出」排除原本只看整張截圖的像素差 —— 範例檔改到元件、差異卻只在說明文字時
//(161 BL-272:團隊列滑過才多兩顆鈕,整張圖只拍到說明那段字變了),整張比對分不出「元件變了」還是「只有字變了」。
// 同機量測拍每一張圖時另記這一塊塊的框,判定端(scripts/gates/static/user-review-page.mjs rootsTouched)逐塊比改前改後:
// 元件本身每一塊都一樣、差異只在框外 → 「靜態圖拍不到」這個改動,照實標、仍上頁。
//
// 怎麼分「說明」與「範例」:
//   頁上有文件樣式(stories-helpers/document.css,2026-12-22 起說明字一律用它,story-layer-drift-invariant.mjs 擋各頁自己套)→ 認樣式名:
//   一段字自己、或同一個 React 元件(或說明頁小工具 Th / Td)畫出來的上層帶文字類樣式名(DOC_TEXT)→「說明」。中間隔著別的元件(說明句裡夾的 Button)或版面的 div → 不算。
//   頁上沒有文件樣式(那之前的建置)→ 認模組:說明頁的版面元件只住下面 DOC_LAYOUT_MODULES 那幾個模組,呼叫端從建置的
//   assets/ 找出各自的 chunk 傳進來;頁面裡 import 那幾個 chunk(同一個網址 = 同一份模組實體),取它們匯出的元件,
//   往上找到的第一個 React 元件是其中之一 → 「說明」。模組被併進別的 chunk、或元件沒匯出(DocumentHeading)時認不出,所以有樣式名就不走這條。
// 「範例」= 從頁面往下找,子樹裡沒有任何說明字的最大一塊(DS 元件、範例自己的外框與場景都算;說明句裡夾的 DS 元件也自成一塊);說明表格的格子不算,往裡面找。
// 框 = 那一塊與它所有看得見的子孫的外框聯集(浮層、溢出也算進去;寬或高 ≤ 1 的只給讀屏的字不算),視窗座標 = 截圖像素(deviceScaleFactor 1)。
// census = 頁上範例用到的東西各有幾個(按鈕、輸入框、圖示、圖、有角色的、自己有底色或框線的塊;說明表格的格子、行內程式碼不數)。
// 新圖的框只看得到「新圖裡有的」;舊圖有、新圖拿掉的範例靠這個認出來(example-kept.mjs)。
//
// outline / roots[].part = 範例的骨架(example-kept.mjs 拿來判「範例的樣子有沒有變」)。每個元素一個指紋:標籤、底色、框線、圓角、陰影、
// 內距、間距、排列方式、寫死的寬度、高度、在上一層裡的高低位置、圖示的線條;有字的元素另記字級、字重、行高、顏色。**不記字的內容**,也不記
// 跟著字變的寬度與左右位置 —— 示範文字換了、說明字把範例往下推半個像素,指紋都不變。整棵沒有字的(滑桿、圖示)才記實際寬度與左右位置。
// outline = 整頁每個元素照文件順序的 [指紋, 這一棵有幾個元素, 連字與量到的寬度也算的指紋];兩種指紋有一種相同就是沒變。
// part = 這一塊範例的指紋,外面那幾層只管排列的 div(範例檔自己寫的)另列子節點。
//
// texts = 頁上每一段字:{ doc: 認得出是說明字, lines: 每一行字的框 [x, y, w, h] };roots[].floating = 掛在 story 外面的浮層。
// boxes = 頁上每個元素的框(跟 roots 同一種量法):上一版的說明字是手寫的時,roots 分不出範例在哪裡,靠它知道元件原本的位置。
// 框的 at = [左, 上, 寬, 高],沒有四捨五入:說明字的行高帶小數,範例就落在半個像素上,同一個元件畫出來的邊緣差幾個點(BL-1199 對齊重拍要用)。
// 只取字的行框,不取整格 —— 同一格裡說明頁畫的色樣不能算成字;帶底色的字塊(行內程式碼除外)與用行內 style 指定樣子的字是示範,不列。
// 這兩樣給 caption-only-change.mjs 證「只有說明字變」用(BL-1033)。
//
// hide = 量完把說明字藏起來(window.__onlyExampleCaptions() 改成只留說明字,window.__showExampleCaptions() 放回去);texts[].under、clear 由 example-align.mjs measureExamples 補。
//
// 量不到(說明模組載不進來、頁上沒有 React)→ roots = null 並寫原因;判定端把 null 當「量不到元件框」,不當成沒變。
// 這是 page.evaluate 的函式本體:不准引用模組裡的其他東西(Playwright 只送函式原始碼進頁面)。
//
// mark(點擊 / 聚焦狀態圖用;BL-329):每一塊範例標 data-review-root="<序>",另回每一塊要點的東西與「有沒有 Tab 停得到的東西」。
// 要點的東西 = 範例裡看得見、沒停用、中心在視窗裡的可點元素(按鈕、分頁、選項、勾選、開合鈕 …;離開頁面的連結不點),
// 同一「種」只點第一個(種 = 標籤 + role + 會不會開浮層 / 開合 + type + data-* 屬性名,不看字 —— 行事曆三十個事件方塊是同一種),
// 會開浮層 / 開合的排前面,其餘照文件順序;每塊最多 maxClicksPerRoot 種、整張最多 maxClicks 種。被選中的標 data-review-click="r<塊>-<種的雜湊>",
// 同一份建置重開同一則 story 再跑一次 = 同一組標記(呼叫端每點一個都重開,點完的狀態不帶到下一個);改前改後兩份建置照這個鍵配對。

/** 說明頁排版用的模組。為什麼只收這幾個見 user-review-page.mjs docHelperNames 上面那一段;檢視頁、它的同機量測與 visual-audit.mjs 重拍標準圖都讀這一份。 */
export const DOC_LAYOUT_MODULES = /(^|\/)stories-helpers\/(anatomy\/[^/'"]+|examples\/(document|section-heading|example-captions|tutorial-page))(\.tsx?)?$/

/**
 * 純函式:說明版面模組在一份建置裡的 chunk。modulePaths = 原始碼裡 stories-helpers 的檔;assetNames = 建置 assets/ 的檔名。
 * chunk = assets/<檔名>-<8 碼雜湊>.js(只比開頭會把 document-theme-….js 當成 document 的)。
 */
export function docLayoutChunkPaths(modulePaths, assetNames) {
  return modulePaths.filter((path) => DOC_LAYOUT_MODULES.test(path)).flatMap((path) => {
    const stem = path.split('/').pop().replace(/\.tsx?$/, '')
    return assetNames.filter((name) => name.startsWith(`${stem}-`) && /^[A-Za-z0-9_-]+\.js$/.test(name.slice(stem.length + 1)) && name.length === stem.length + 12).map((name) => `/assets/${name}`)
  })
}

// sheet = 說明表格每一格的內距(pads)、是不是文件樣式自己的那一份(own)、每一段說明文字(words);expose = 把這幾樣的元素留在 window.__examplePage,給換值重拍用(BL-1038)。
/** 頁面裡跑(async):回 { roots: [{ x, y, w, h, at, tag, part, inner, floating? }] | null, outline, texts, census, docText, sheet?, problem?, targets?(mark 時)}。docChunks = 說明版面模組 chunk 的網址(絕對)。 */
export const EXAMPLE_ROOTS_PROBE = async ({ docChunks, mark = false, hide = false, expose = false, maxClicksPerRoot = 6, maxClicks = 12, maxFocusRoots = 6 }) => {
  if (!Array.isArray(docChunks) || !docChunks.length) return { roots: null, docText: 0, problem: '沒有說明版面模組的 chunk 可以載(建置裡找不到 DOC_LAYOUT_MODULES 那幾個)' }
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
  const DOC_TEXT = /^document-(?:text|h[1-4]|heading|caption(?:-warn)?|label(?:-[a-z]+)?|list|table|summary|quote|pre(?:-text)?|code(?:-small)?|link)$/
  const TEXT_TAG = new Set(['P', 'SPAN', 'STRONG', 'EM', 'B', 'I', 'CODE', 'A', 'PRE', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'CAPTION', 'SUMMARY', 'BLOCKQUOTE'])
  const ROWS = new Set(['TR', 'THEAD', 'TBODY', 'TFOOT'])
  const styled = Boolean(document.querySelector('[class*="document-"]'))
  const owner = (el) => { for (let f = fiberOf(el)?.return; f; f = f.return) if (COMPONENT.has(f.tag)) return f; return null }
  const styledText = (el) => {
    if (el.matches('.document-inline a, .document-inline code')) return true
    let by = owner(el)
    let below = null
    for (let n = el; n; below = n, n = n.parentElement) {
      const o = owner(n)
      if (o !== by && o?.alternate !== by) {
        // 說明頁的小工具(Th / Td …)包在樣式名裡面:往上接著看;範例檔把表格的一列拆成自己的元件(最外層就是 <tr>)也是,它只排列;別的元件(說明句裡夾的 Button)→ 不是說明字
        if (!by || !(doc.has(by.type) || doc.has(by.elementType) || ROWS.has(below?.tagName))) return false
        by = o
      }
      if ([...n.classList].some((c) => DOC_TEXT.test(c))) return true
      if (!TEXT_TAG.has(n.tagName)) return false
    }
    return false
  }
  const isDocText = (el) => {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false
    const fiber = fiberOf(el)
    if (!fiber) return false
    reactSeen = true
    if (styled) return styledText(el)
    for (let f = fiber.return; f; f = f.return) if (COMPONENT.has(f.tag)) return doc.has(f.type) || doc.has(f.elementType)
    return false
  }
  const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT'])
  const hidden = (el) => { const cs = getComputedStyle(el); return cs.display === 'none' || cs.visibility === 'hidden' }
  const memo = new Map()
  const docEls = new Set()
  let docText = 0
  const hasDoc = (el) => {
    if (memo.has(el)) return memo.get(el)
    let found = false
    if (isDocText(el)) { found = true; docText += 1; docEls.add(el) }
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
    return x1 > x0 && y1 > y0 ? { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1) - Math.round(x0), h: Math.round(y1) - Math.round(y0), at: [x0, y0, x1 - x0, y1 - y0] } : null
  }
  const hashText = (text) => { let a = 0x811c9dc5; let b = 0x1000193; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b + c, 0x5bd1e995) >>> 0; b ^= b >>> 13 } return a.toString(36) + (b >>> 0).toString(36) }
  const near = (v) => Math.round(v * 2) / 2
  const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? near(n) : v }
  const SHAPE = ['d', 'points', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2', 'viewBox']
  const BOX = ['x', 'y', 'width', 'height']
  // 放進 flex 裡的元素,瀏覽器會把 inline-block 算成 block:只跟外面怎麼排有關,兩種寫成同一個
  const flow = (display) => display.replace(/^inline-/, '').replace(/^inline$/, 'block')
  const boxStyle = (cs) => [flow(cs.display), cs.opacity, cs.transform === 'none' ? '' : 't', cs.backgroundColor, cs.backgroundImage === 'none' ? '' : cs.backgroundImage.replace(/url\([^)]*\)/g, 'url'), cs.boxShadow, cs.outlineStyle === 'none' ? '' : `${cs.outlineWidth}${cs.outlineColor}`, cs.borderTopLeftRadius, cs.borderBottomRightRadius, cs.flexDirection, cs.justifyContent, cs.alignItems, cs.textAlign,
    ...['Top', 'Right', 'Bottom', 'Left'].map((side) => (cs[`border${side}Style`] === 'none' || parseFloat(cs[`border${side}Width`]) === 0 ? '' : `${px(cs[`border${side}Width`])}${cs[`border${side}Style`]}${cs[`border${side}Color`]}`)),
    ...['Top', 'Right', 'Bottom', 'Left'].map((side) => px(cs[`padding${side}`])), px(cs.rowGap), px(cs.columnGap)].join(',')
  // 樣式表寫的寬度(auto / 480px / 50%),不是量到的寬度:有字的元件量到的寬度會跟著字變,寫死的寬度改了才是元件變了
  // 最寬 100% 跟沒寫、最窄 auto 跟 0 一樣(差別只在內容太長時,那時看得到的是有沒有凸出外層,outlineOf 另記)
  const WIDTHS = ['width', 'min-width', 'max-width', 'flex-grow', 'flex-basis', 'grid-template-columns']
  const setWidth = (el) => { const map = el.computedStyleMap?.(); return map ? WIDTHS.map((name) => String(map.get(name) ?? '').replace(/^100%$/, name === 'max-width' ? 'none' : '100%').replace(/^auto$/, name === 'min-width' ? '0px' : 'auto')).join(',') : '' }
  // 樣式表寫的左右外距、靠哪一邊、位移、順序與絕對定位:有字的那一棵不記量到的左右位置(會跟著字變),改了外距或靠邊的方向要看得出來
  const PLACES = ['margin-left', 'margin-right', 'order', 'left', 'right', 'align-self', 'justify-self', 'translate']
  const setPlace = (el) => { const map = el.computedStyleMap?.(); const free = getComputedStyle(el).position === 'static'; return map ? PLACES.map((name) => (free && (name === 'left' || name === 'right') ? '' : String(map.get(name) ?? ''))).join(',').replace(/^0px,0px,0,(?:auto|),(?:auto|),auto,auto,none$/, '') : '' }
  const textStyle = (cs) => [cs.fontFamily.split(',')[0], px(cs.fontSize), cs.fontWeight, px(cs.lineHeight), cs.color, cs.textDecorationLine, cs.fontStyle, cs.letterSpacing].join(',')
  // 行內的字量到的外框是字身高(17),同一行改成區塊後是行高(21),畫面一樣:都換成行高
  const boxOfLine = (el, cs) => {
    const b = el.getBoundingClientRect()
    const grow = cs.display === 'inline' && !el.ownerSVGElement ? parseFloat(cs.lineHeight) - (el.getClientRects()[0]?.height ?? NaN) : NaN
    return Number.isFinite(grow) ? { top: b.top - grow / 2, left: b.left, right: b.right, width: b.width, height: b.height + grow } : b
  }
  const story = document.getElementById('storybook-root')
  const CLEAR = /^rgba\(.*, 0\)$|^transparent$/
  const isPainted = (el) => { const cs = getComputedStyle(el); return !CLEAR.test(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || ['Top', 'Right', 'Bottom', 'Left'].some((side) => cs[`border${side}Style`] !== 'none' && parseFloat(cs[`border${side}Width`]) > 0) }
  // 沒畫東西、寬度由外面給的包層(格子裡包著元件的那個 div):格子變寬它就變寬,看得到的一樣都沒變。不記它的寬度,裡面每一塊自己的寬度與位置照記
  const fillsWidth = (el) => {
    const cs = getComputedStyle(el)
    return el.children.length > 0 && !el.ownerSVGElement && ['block', 'flex', 'grid'].includes(cs.display) && String(el.computedStyleMap?.().get('width')) === 'auto'
      && !isPainted(el) && ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && ['::before', '::after'].every((which) => ['none', 'normal'].includes(getComputedStyle(el, which).content))
  }
  const outline = []
  const texts = []
  // 一段字的行框:行內、裡面只有字的那種(行內程式碼、連結)連自己的底色與內距一起算;其餘只取字。清單的圓點不是文字節點,另加清單左緣到字之間那一格
  const linesOf = (el, cs) => {
    if (el.hasAttribute('style') || (!['CODE', 'KBD'].includes(el.tagName) && (!CLEAR.test(cs.backgroundColor) || cs.backgroundImage !== 'none'))) return []
    const rects = cs.display === 'inline' && !el.children.length ? [...el.getClientRects()]
      : [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((node) => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()] })
    if (rects.length && cs.display === 'list-item' && cs.listStyleType !== 'none' && cs.listStylePosition === 'outside') {
      const left = el.parentElement.getBoundingClientRect().left
      const { top, bottom, height } = rects[0]
      rects.push({ left, right: el.getBoundingClientRect().left, top, bottom, width: el.getBoundingClientRect().left - left, height })
    }
    return rects.filter((b) => b.width > 1 && b.height > 1).map((b) => { const x = Math.floor(b.left); const y = Math.floor(b.top); return [x, y, Math.ceil(b.right) - x, Math.ceil(b.bottom) - y] })
  }
  const info = new Map()
  // 每個元素的骨架;看不見的不列。回 { s: 指紋, n: 元素數, text: 這一棵有沒有字 } | null
  // moving = 外層正在動;clip = 外層會切掉內容的右緣(被切掉的長字不算凸出去);outer = 上層的外框
  const outlineOf = (el, { moving = false, clip = Infinity, outer = null } = {}) => {
    if (SKIP.has(el.tagName) || hidden(el)) return null
    const cs = getComputedStyle(el)
    // display: contents 的包層沒有自己的外框:位置以最近有外框的上層為準
    const boxless = cs.display === 'contents' && outer
    const b = boxless ? outer : boxOfLine(el, cs)
    if (b.width <= 1 && b.height <= 1 && !el.children.length) return null
    const at = outline.length
    outline.push(null)
    const lines = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) ? linesOf(el, cs) : []
    if (lines.length) texts.push({ el, lines })
    const down = { moving: moving || Boolean(el.getAnimations?.().length), clip: cs.overflowX === 'visible' ? clip : Math.min(clip, b.right), outer: b }
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
    const kids = [...el.children].map((child) => outlineOf(child, down)).filter(Boolean)
    const text = own || kids.some((k) => k.text)
    const pseudo = ['::before', '::after'].map((which) => { const p = getComputedStyle(el, which); return p.content === 'none' || p.content === 'normal' ? '' : `${boxStyle(p)},${px(p.height)}` })
    const inSvg = Boolean(el.ownerSVGElement)
    // 轉圈這類正在動的、圖示裡面的線:量到的外框跟著角度變,只看線條本身寫的座標
    const still = !inSvg && !down.moving
    const shape = el.namespaceURI?.endsWith('/svg') ? [cs.stroke, cs.strokeWidth, cs.fill, ...SHAPE.map((a) => el.getAttribute(a) ?? ''), ...(inSvg && el.tagName !== 'text' ? BOX.map((a) => el.getAttribute(a) ?? '') : [])].join(',') : ''
    const field = ['INPUT', 'TEXTAREA'].includes(el.tagName) ? getComputedStyle(el, '::placeholder').color : ''
    const look = [el.tagName, boxStyle(cs), own ? textStyle(cs) : '', field, still && !boxless ? near(b.height) : '', shape, ...pseudo]
    const width = still && !boxless && !fillsWidth(el) ? near(b.width) : ''
    const top = (k) => (k.still && still ? near(k.top - b.top) : '')
    const left = (k) => (k.still && still ? near(k.left - b.left) : '')
    const s = hashText([...look, setWidth(el), text ? '' : width, '(', ...kids.map((k) => `${k.s}@${top(k)}${text ? `~${k.place}` : `/${left(k)}`}${Math.min(k.right, down.clip) > b.right + 1 ? '>' : ''}`), ')'].join('|'))
    // 字也一樣的那一種:字、量到的寬高與位置全部相同(同一個寬度換寫法、多一個不影響畫面的屬性都不算變)
    const words = own ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('|') + (el.value ?? '') + (el.getAttribute('placeholder') ?? '') : ''
    const same = hashText([...look, words, width, '(', ...kids.map((k) => `${k.same}@${top(k)}/${left(k)}`), ')'].join('|'))
    const n = outline.length - at
    outline[at] = [s, n, same]
    const it = { s, same, n, text, still, place: setPlace(el), top: b.top, left: b.left, right: b.right, el, kids }
    info.set(el, it)
    return it
  }
  for (const child of document.body.children) outlineOf(child)
  // 範例檔或說明頁排版元件自己寫的 div(沒有字、沒有底色):只管排列與外框,是說明頁排版的一部分,指紋對不上時往裡面比
  // 誰寫的 = 往上第一個不是單純把它當 children 轉交的元件(只包一層 context 的元件不算寫的人)
  const passed = (props, node, depth = 0) => Array.isArray(node) ? node.some((n) => passed(props, n, depth)) : Boolean(node) && typeof node === 'object' && (node.props === props || (depth < 8 && passed(props, node.props?.children, depth + 1)))
  const writer = (el) => {
    const h = fiberOf(el)
    for (let f = h?.return; f; f = f.return) if (COMPONENT.has(f.tag) && !passed(h.memoizedProps, f.memoizedProps?.children)) return f.type
    return null
  }
  // 寫這一頁的元件 = 包在第一個說明排版元件外面的那幾層(範例函式與它呼叫的整頁元件);頁上沒有說明排版 → 包在最外層元素外面的那幾層
  const pageTypes = new Set()
  const pageTop = [...document.body.querySelectorAll('*')].find((el) => fiberOf(el) && doc.has(writer(el))) ?? document.querySelector('#storybook-root > *') ?? document.body
  for (let f = fiberOf(pageTop)?.return; f; f = f.return) if (COMPONENT.has(f.tag) && !doc.has(f.type)) pageTypes.add(f.type)
  const byPage = (el) => { const type = writer(el); return Boolean(type) && (pageTypes.has(type) || doc.has(type)) }
  const arranges = (el) => ['DIV', 'SECTION'].includes(el.tagName) && !el.getAttribute('role') && byPage(el) && CLEAR.test(getComputedStyle(el).backgroundColor) && ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
  const partOf = (el) => { const it = info.get(el); return it ? { s: it.s, same: it.same, ...(arranges(el) ? { kids: it.kids.map((k) => partOf(k.el)).filter(Boolean) } : {}) } : null }
  // 說明版面自己的底色與框線(表格格子、行內程式碼、引文、說明字)不數:新舊兩版說明字的寫法不同,數了會把「說明換樣式」當成範例少一塊
  const FURNITURE = new Set(['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'CODE', 'PRE', 'KBD', 'BLOCKQUOTE', 'HR', 'HTML', 'BODY'])
  // 範例檔自己寫的、什麼都沒畫的排列用外框,裡面每一塊的框(一層一層往下);外框變寬、裡面沒動時逐塊比用
  const innerOf = (el) => (arranges(el) && el.tagName === 'DIV' ? [...el.children].filter((child) => !SKIP.has(child.tagName) && !hidden(child)).map((child) => { const box = boxOf(child); return box ? { ...box, tag: child.tagName.toLowerCase(), inner: innerOf(child) } : null }).filter(Boolean) : [])
  const roots = []
  const rootEls = []
  // 說明表格的格子是說明排版,不是範例:格子跟著說明字變寬變高,裡面的元件沒變。元件自己的表格(最近的 table 沒有 document-table)照算範例
  // 整塊都由說明頁排版元件畫的(色樣、圖例),或說明表格的格子裡沒有任何元件:也不是範例
  // 格子裡由範例檔自己畫的色塊、外框仍是範例(顏色對照表就是這樣畫的);說明排版元件畫的不是
  const drawnByDoc = (el) => [el, ...el.querySelectorAll('*')].every((n) => doc.has(writer(n)) || (el.closest('.document-table') && byPage(n) && (FURNITURE.has(n.tagName) ? !n.style.backgroundColor && !n.style.backgroundImage : !isPainted(n))))
  const docCell = (el) => ['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'COLGROUP', 'COL'].includes(el.tagName) && Boolean(el.closest('table')?.classList.contains('document-table'))
  const visit = (el) => {
    if (SKIP.has(el.tagName) || hidden(el)) return
    if (!hasDoc(el) && drawnByDoc(el)) return
    if (!hasDoc(el) && !docCell(el)) { const box = boxOf(el); if (box) { roots.push({ ...box, tag: el.tagName.toLowerCase(), part: partOf(el), inner: innerOf(el), ...(story?.contains(el) ? {} : { floating: true }) }); rootEls.push(el) } return }
    for (const child of el.children) visit(child)
  }
  for (const child of document.body.children) visit(child)
  if (!reactSeen && !roots.length) return { roots: null, docText, problem: '頁上找不到 React 渲染的內容' }
  const PIECE = 'button, input, select, textarea, img, svg, canvas, video, [role]'
  const census = {}
  for (const el of document.body.querySelectorAll('*')) {
    if (SKIP.has(el.tagName) || el.closest('svg') !== (el.tagName.toLowerCase() === 'svg' ? el : null)) continue
    const b = el.getBoundingClientRect()
    if (b.width <= 1 || b.height <= 1 || hidden(el) || FURNITURE.has(el.tagName) || hasDoc(el)) continue
    const painted = isPainted(el)
    if (painted && !el.matches(PIECE) && byPage(el)) continue // 範例檔、說明頁自己畫的外框
    const key = el.matches(PIECE) ? (el.getAttribute('role') ?? el.tagName.toLowerCase()) : painted ? 'painted' : null
    if (key) census[key] = (census[key] ?? 0) + 1
  }
  const said = texts.map(({ el, lines }) => ({ doc: docEls.has(el), lines }))
  const boxes = [...info.keys()].map(boxOf).filter(Boolean)
  if (hide) {
    // 說明字藏起來(不重排):認得出的整個元素藏,裡面不是說明字的照樣看得見;整頁都認不出說明字(手寫的舊頁)→ 只把每一段字的筆畫變透明。
    // 頁上認得出說明字時,認不出的字是元件的,不藏 —— 元件的字凸到說明字底下要看得到
    const touched = new Map()
    // 藏掉聚焦中的東西,瀏覽器會把焦點收走、元件收到失焦就收合:這段期間的焦點事件不讓頁面收到,放回時再聚焦回去
    const focused = document.activeElement
    const ring = focused?.matches(':focus-visible') ?? false
    const mute = (event) => event.stopImmediatePropagation()
    const FOCUS_EVENTS = ['focus', 'blur', 'focusin', 'focusout']
    for (const type of FOCUS_EVENTS) window.addEventListener(type, mute, true)
    const show = (el, value) => { if (!touched.has(el)) touched.set(el, el.getAttribute('style')); el.style.setProperty('transition', 'none', 'important'); el.style.setProperty('visibility', value, 'important') }
    const drawn = [...docEls].flatMap((el) => [...el.children]).filter((child) => !docEls.has(child) && !hidden(child)) // 先看完再藏:藏了之後裡面都算看不見
    for (const el of docEls) show(el, 'hidden')
    for (const child of drawn) show(child, 'visible')
    const sheet = new CSSStyleSheet()
    if (!docText) {
      const ranges = texts.flatMap(({ el }) => [...el.childNodes].filter((n) => n.nodeType === 3)).map((node) => { const range = document.createRange(); range.selectNodeContents(node); return range })
      CSS.highlights.set('example-captions', new Highlight(...ranges))
      sheet.replaceSync('::highlight(example-captions) { color: transparent; -webkit-text-fill-color: transparent }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    }
    const alone = new CSSStyleSheet()
    // 反過來:只留說明字,其他全藏(連偽元素)。認不出說明字的舊頁 → 留每一段字,那些元素自己的底與框也不畫
    window.__onlyExampleCaptions = () => {
      alone.replaceSync('body *, body *::before, body *::after, body::before, body::after { visibility: hidden !important; transition: none !important } ' + DETAILS_OPEN)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((one) => one !== sheet), alone]
      CSS.highlights.delete('example-captions')
      for (const child of drawn) show(child, 'hidden')
      // 外層(連說明字自己)會裁掉東西的樣式全部拿掉再拍:帶著它拍,這一張跟原圖被切得一樣,看不出切到說明字(BL-1199)。
      // 不去算「哪一種切得到」(2026-12-31、2027-01-01 兩次列舉都漏):拿掉之後字沒有動、拍起來也跟原圖一樣,才是沒被切。
      // 溢出隱藏拿掉會改排版的那幾樣(外距合併、彈性盒子的最小寬高)一起補回;補不回、字動了 → 不算,照原路問
      const chain = new Set()
      for (const { el } of texts) if (!docText || docEls.has(el)) for (let up = el; up; up = outside(up)) chain.add(up)
      // 捲動過的外層不動它:拿掉溢出會捲回原點,放回時元件會收到捲動
      const scrolled = new Set([...chain].filter((el) => el !== page && (el.scrollLeft || el.scrollTop)))
      const spot = ({ el }) => [...el.childNodes].filter((n) => n.nodeType === 3).flatMap((node) => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()].flatMap((b) => [b.left, b.top, b.width, b.height]) })
      const before = texts.map(spot)
      unclip([...chain].filter((el) => !scrolled.has(el)), (el) => { if (!touched.has(el)) touched.set(el, el.getAttribute('style')) })
      for (const el of docText ? docEls : texts.map((text) => text.el)) {
        show(el, 'visible')
        if (!docText) for (const [name, value] of [['background', 'none'], ['border-color', 'transparent'], ['box-shadow', 'none'], ['outline', 'none'], ['backdrop-filter', 'none']]) el.style.setProperty(name, value, 'important')
      }
      // 每一段字有沒有留在原處(版面單位 1/64 以內),而且外層沒有捲動過、也沒有還在裁的
      return texts.map((text, i) => { const now = spot(text); for (let up = text.el; up; up = outside(up)) if (scrolled.has(up) || stillCuts(up)) return false; return now.length === before[i].length && now.every((v, k) => Math.abs(v - before[i][k]) <= 1 / 64) })
    }
    window.__showExampleCaptions = () => {
      // 先不准過場再放回,放完才交還:不然帶過場的元件會從藏起來的樣子慢慢變回來,後面拍到半路
      alone.replaceSync('*, *::before, *::after { transition: none !important }')
      if (!document.adoptedStyleSheets.includes(alone)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, alone]
      // 先讀一次再拿掉:Chrome 對還沒被讀過的 style 直接 removeAttribute,會留下一個空的 style=""
      for (const [el, style] of touched) if (style === null) { el.getAttribute('style'); el.removeAttribute('style') } else el.setAttribute('style', style)
      CSS.highlights.delete('example-captions')
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet)
      void document.body.offsetWidth
      if (focused && focused !== document.body && document.activeElement !== focused) focused.focus({ preventScroll: true, focusVisible: ring })
      void getComputedStyle(document.body).visibility
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== alone)
      for (const type of FOCUS_EVENTS) window.removeEventListener(type, mute, true)
      delete window.__onlyExampleCaptions
      delete window.__showExampleCaptions
    }
  }
  const outside = (el) => el.assignedSlot ?? el.parentElement ?? el.getRootNode().host ?? null
  const page = document.documentElement // 它的溢出與捲動是整個視窗的,不裁說明字
  // 把這幾個元素會裁掉東西的樣式全部拿掉(行內 !important)。溢出隱藏拿掉會改排版的那幾樣(外距合併、彈性盒子的最小寬高)一起補回
  const unclip = (els, before = () => {}) => {
    const plans = els.map((el) => {
      const cs = getComputedStyle(el)
      const set = []
      for (const [name, none] of [['clip-path', 'none'], ['mask-image', 'none'], ['mask-border-source', 'none'], ['-webkit-mask-box-image-source', 'none'], ['clip', 'auto'], ['filter', 'none'], ['content-visibility', 'visible']]) if (cs.getPropertyValue(name) && cs.getPropertyValue(name) !== none && !(el === page && name === 'filter' && window.__greyText)) set.push([name, none]) // __greyText = 量的時候自己掛的濾鏡(example-align.mjs),裁不到東西
      const contain = cs.contain.replace('strict', 'size layout style').replace('content', 'layout style').replace(/\bpaint\b/, '').trim() || 'none'
      if (contain !== cs.contain) set.push(['contain', contain])
      if (el !== page && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
        set.push(['overflow', 'visible'])
        if (cs.display === 'block') set.push(['display', 'flow-root'])
        if (cs.display === 'list-item') set.push(['display', 'flow-root list-item'])
        for (const name of ['min-width', 'min-height']) if (cs.getPropertyValue(name) === 'auto') set.push([name, '0px'])
      }
      return [el, set]
    })
    for (const [el, set] of plans) if (set.length) { before(el); for (const [name, value] of set) el.style.setProperty(name, value, 'important') }
  }
  // 展開區的內容盒只能用樣式表蓋,寫在 @layer 裡的 !important 蓋不過:再讀一次,沒真的拿掉就當成會裁
  const DETAILS_OPEN = 'details[open]:not(#a):not(#a)::details-content { overflow: visible !important; clip-path: none !important; mask: none !important; filter: none !important; contain: none !important; content-visibility: visible !important; transition: none !important }'
  const stillCuts = (el) => { if (el.tagName !== 'DETAILS' || !el.open) return false; const cs = getComputedStyle(el, '::details-content'); return cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.clipPath !== 'none' || cs.maskImage !== 'none' || cs.filter !== 'none' || cs.contain !== 'none' }
  // 說明排版這一層「准許變」的兩樣:格子的內距、說明文字的字。給「換回上一版的值再拍」用(example-align.mjs shootSwapped;BL-1038)
  // own = 這一格的內距就是文件樣式自己的那一份(頁面沒有另外寫):跟一格乾淨的一樣,而且這張表同一種格子全都一樣,不列舉寫法。
  // 只比乾淨的那一格不夠:頁面寫「第一列最後一格」時,乾淨的那一格自己也是第一列最後一格,會一起被改到
  const sheetOf = () => {
    const cells = [...document.querySelectorAll('.document-table')].flatMap((table) => [...table.rows].flatMap((row) => [...row.cells]))
    const SIDES = ['top', 'right', 'bottom', 'left'].map((side) => `padding-${side}`)
    const read = (cell) => { const cs = getComputedStyle(cell); return SIDES.map((name) => cs.getPropertyValue(name)) }
    const pads = cells.map(read)
    const kindOf = (cell) => `${cell.parentElement.parentElement.tagName}/${cell.tagName}`
    const clean = new Map()
    for (const cell of cells) {
      const key = kindOf(cell)
      const table = cell.closest('table')
      if (!clean.has(table)) clean.set(table, new Map())
      if (clean.get(table).has(key)) continue
      const bare = document.createElement('table')
      bare.className = 'document-table'
      bare.style.cssText = 'position: absolute; visibility: hidden; left: 0; top: 0'
      const [section, tr, one] = [document.createElement(cell.parentElement.parentElement.tagName), document.createElement('tr'), document.createElement(cell.tagName)]
      tr.append(one); section.append(tr); bare.append(section); table.after(bare)
      clean.get(table).set(key, read(one).join())
      bare.remove()
    }
    const mixed = new Map([...clean].map(([table]) => [table, new Set()]))
    for (const [i, cell] of cells.entries()) if (clean.get(cell.closest('table')).get(kindOf(cell)) !== pads[i].join()) mixed.get(cell.closest('table')).add(kindOf(cell))
    const own = cells.map((cell) => !mixed.get(cell.closest('table')).has(kindOf(cell)))
    const words = [...docEls].flatMap((el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()))
    return { cells, pads, own, words, SIDES }
  }
  const { cells: sheetCells, pads, own: ownPads, words: wordNodes, SIDES } = styled ? sheetOf() : { cells: [], pads: [], own: [], words: [], SIDES: [] }
  // foreign = 不是說明排版、也不是這一頁的範例檔寫的(元件自己的外框);包著整頁的那幾層(Storybook 的外層)不算
  const byDoc = (el) => doc.has(writer(el)) || [...el.classList].some((c) => c.startsWith('document-'))
  if (expose) window.__examplePage = { docEls, hidden, isPainted, fillsWidth, SKIP, cells: sheetCells, words: wordNodes, SIDES, outside, unclip, stillCuts, DETAILS_OPEN, byDoc, foreign: (el) => !byDoc(el) && !byPage(el) && !el.contains(pageTop) }
  if (!mark) return { roots, boxes, outline, texts: said, census, docText, sheet: { pads, own: ownPads, words: wordNodes.map((n) => n.data) } }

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
  return { roots, census, docText, targets }
}
