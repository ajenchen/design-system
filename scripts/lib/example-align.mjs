// 對齊重拍:把一塊範例搬到指定的上緣再拍一次(BL-1199)
//
// 為什麼要:說明字的行高帶小數,把下面的範例推到不同的小數位置;同一個元件在 y 59.19 與 35.59 畫出來,字與圓角的邊緣會差幾個點到一千多點。
// 逐像素比因此把沒變的元件當成變了。改比量到的樣式補不完(漏量一種看得到的東西就放行),所以仍然比像素,只把兩版搬到同一個位置再拍;
// 位置就用兩版原來的那兩個,別的位置畫得一樣不代表使用者看到的那裡一樣。
//
// 怎麼搬:body 加 position: relative 與 top。相對位移不重排版(寬高、折行都不變),元素落在哪個小數位置跟真的排在那裡一樣;
// transform 不行 —— 它會讓整頁改走另一條繪製路。固定在視窗上的東西不跟著動,搬完要再量一次,那一塊真的到了才算。
// 哪幾塊、搬到哪 = caption-only-change.mjs alignmentPlan;拍到的東西一不一樣也由那一支判。
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
import { GLYPH_OVERHANG } from './caption-only-change.mjs'
import { examplesKept } from './example-kept.mjs'
import { EXAMPLE_ROOTS_PROBE } from './example-roots-probe.mjs'

const near = (m, n) => Math.abs(m - n) <= 1 / 64

/** 一行字的範圍(連筆畫超出行框的那 1 像素)裡只有一種顏色 → 那個顏色;有別的東西、或整行在畫面外 → null。 */
function onlyColour(png, [left, top, width, height]) {
  const x0 = Math.max(0, left - GLYPH_OVERHANG)
  const x1 = Math.min(png.width, left + width + GLYPH_OVERHANG)
  const y1 = Math.min(png.height, top + height + GLYPH_OVERHANG)
  let only = null
  for (let y = Math.max(0, top - GLYPH_OVERHANG); y < y1; y++) for (let x = x0; x < x1; x++) {
    const colour = png.data.readUInt32BE((y * png.width + x) * 4)
    if (only === null) only = colour
    else if (only !== colour) return null
  }
  return only
}

/** 一行字的範圍,兩張圖是不是逐像素相同。 */
function sameLine(a, b, [left, top, width, height]) {
  for (let y = Math.max(0, top - GLYPH_OVERHANG); y < Math.min(a.height, top + height + GLYPH_OVERHANG); y++) for (let x = Math.max(0, left - GLYPH_OVERHANG); x < Math.min(a.width, left + width + GLYPH_OVERHANG); x++) {
    const i = (y * a.width + x) * 4
    if (a.data.readUInt32BE(i) !== b.data.readUInt32BE(i)) return false
  }
  return true
}

/**
 * 量範例(EXAMPLE_ROOTS_PROBE),每一行字再補兩樣(caption-only-change.mjs 第 6 條要用),拍完放回原樣:
 * under = 說明字藏起來時底下的顏色;clear = 只留說明字、其他全藏、外層不裁時,這一行跟原本拍到的一樣(不一樣 = 上面疊了東西、或被外層切到)。
 */
export async function measureExamples(page, options) {
  const shot = async () => PNG.sync.read(await page.screenshot({ fullPage: false }))
  const plain = await shot()
  const measure = await page.evaluate(EXAMPLE_ROOTS_PROBE, { ...options, hide: true })
  try {
    if (!Array.isArray(measure.texts)) return measure
    const bare = await shot()
    const kept = await page.evaluate(() => window.__onlyExampleCaptions()) // 每一段字在外層都不裁之後還在不在原處
    const alone = await shot()
    return { ...measure, texts: measure.texts.map((text, n) => ({ ...text, under: text.lines.map((line) => onlyColour(bare, line)), clear: text.lines.map((line) => kept[n] && sameLine(plain, alone, line)) })) }
  } finally {
    await page.evaluate(() => window.__showExampleCaptions?.())
  }
}

/** 這一塊在視窗裡看得到的那一段(整數像素,往外取整);兩版的左緣、大小、上緣都一樣,所以取到的範圍也一樣。 */
function clipOf([left, , width, height], top, viewport) {
  const x = Math.max(0, Math.floor(left))
  const y = Math.max(0, Math.floor(top))
  const right = Math.min(viewport.width, Math.ceil(left + width))
  const bottom = Math.min(viewport.height, Math.ceil(top + height))
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null
}

/**
 * at = 這一版那一塊現在的 [左, 上, 寬, 高];canonical = 兩版共用的那一份(取範圍用);top = 要搬到的上緣。
 * measure = 重量頁面(回 { boxes });settle = 等畫面靜止。回那一塊的 RGBA sha256(含大小);搬不到、看不到 → null(呼叫端當成證不出)。
 */
export async function shootAligned(page, { at, canonical, top }, { measure, settle }) {
  const clip = clipOf(canonical, top, page.viewportSize())
  if (!clip) return null
  const before = await page.evaluate((by) => {
    const { position, top: was } = document.body.style
    if (getComputedStyle(document.body).position !== 'static') return null
    document.body.style.position = 'relative'
    document.body.style.top = `${by}px`
    return { position, top: was }
  }, top - at[1])
  if (!before) return null
  try {
    await settle(page)
    const { boxes } = await measure(page)
    if (!boxes?.some(({ at: [x, y, w, h] }) => near(x, at[0]) && near(y, top) && near(w, at[2]) && near(h, at[3]))) return null
    const png = PNG.sync.read(await page.screenshot({ clip }))
    return createHash('sha256').update(`${png.width}x${png.height}\n`).update(png.data).digest('hex')
  } finally {
    await page.evaluate(({ position, top: was }) => { document.body.style.position = position; document.body.style.top = was }, before)
  }
}

/** 一張圖的整份計畫:side = 'old' | 'new'。回 { [鍵]: 每個位置各一個 sha256;有一個位置拍不到 → null }。 */
export async function shootAlignedPlan(page, plan, side, tools) {
  const shots = {}
  for (const { key, old, new: head, tops } of plan) {
    const taken = []
    for (const top of tops) taken.push(await shootAligned(page, { at: side === 'old' ? old : head, canonical: head, top }, tools))
    shots[key] = taken.every(Boolean) ? taken.join('+') : null
  }
  return shots
}

/** 兩版都拍到、RGBA 一樣的那幾對。 */
export const alignedKeys = (oldShots, newShots) => new Set(Object.keys(newShots ?? {}).filter((key) => newShots[key] && newShots[key] === oldShots?.[key]))

// ── 元件沒變、只差說明文字與規格頁間距(BL-1038;propose-options SKILL「給 user 的決策頁」第 5 點「由 AI 逐張自查後自己換」)──
// 說明表格的內距、列高、欄寬、線一變,裡面的元件就換地方,整張圖逐像素比證不出來。這裡不比整張圖,改成每一邊各自交出證據,caption-only-change.mjs 的
// proveSpacingOnly 再兩邊相比。只有範例的骨架一樣、每一塊都配得上的圖才排進來(standaloneEntry),其他圖一張都不多拍。
const STANDALONE_MARGIN = 24

/** 這一張值不值得多拍:骨架一樣、每一塊範例與色樣照順序在上一版找得到、大小一樣。回 [{ kind, old, new, oldAt, newAt }](old / new = outline 第幾筆)或 null。 */
export function standaloneEntry(oldMeasure, newMeasure) {
  const { items } = newMeasure ?? {}
  if (!items?.length || !oldMeasure?.spots?.length || !(oldMeasure.docText > 0) || !(newMeasure.docText > 0) || newMeasure.roots?.some((root) => root.floating)) return null
  if (examplesKept(oldMeasure, newMeasure).kept !== true) return null
  const pairs = []
  let from = 0
  for (const item of items) {
    const [style, , same] = newMeasure.outline[item.at]
    let found = -1
    for (let i = from; i < oldMeasure.outline.length && found < 0; i++) if (oldMeasure.outline[i]?.[0] === style || oldMeasure.outline[i]?.[2] === same) found = i
    const [oldAt, newAt] = [oldMeasure.spots[found], newMeasure.spots[item.at]]
    if (!oldAt || !newAt || !near(oldAt[2], newAt[2]) || !near(oldAt[3], newAt[3])) return null // 大小不同的單獨拍也一定不同,先擋掉省一次拍
    pairs.push({ kind: item.kind, old: found, new: item.at, oldAt, newAt })
    from = found + oldMeasure.outline[found][1]
  }
  return pairs
}

/** 頁面裡跑:把要比的元素標起來、量每一塊在自己那一格裡的位置。回 { items, loose } 或 { problem }。之後 window.__standalone(模式) 換成要拍的樣子。 */
const STANDALONE_SETUP = (wanted) => {
  if (!window.__exampleElements) return { problem: '再開一次,量不到範例' }
  const { order, docEls, furniture, outside, page, unclip, stillCuts, DETAILS_OPEN } = window.__exampleElements
  const els = wanted.map((at) => order[at])
  if (els.some((el) => !el?.isConnected)) return { problem: '再開一次,元素的順序跟量的時候不同' }
  const owner = (el) => els.findIndex((one) => one.contains(el))
  // 元件與色樣以外的每一段字(自己走一遍:有底色的表頭不在 texts 裡)。認不出是說明文字的記進 loose,由判定端拿字去對:
  // 上一版手寫的表格認不出來的,同一句要在這一版的說明文字裡找得到;這一版自己有認不出的 → 照問
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const letters = []
  while (walker.nextNode()) {
    const node = walker.currentNode
    const el = node.parentElement
    if (!node.textContent.trim() || ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(el.tagName) || owner(el) >= 0) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    if (getComputedStyle(el).visibility !== 'hidden' && [...range.getClientRects()].some((b) => b.width > 1 && b.height > 1)) letters.push({ el, range, text: node.textContent.trim() })
  }
  const known = (el) => docEls.has(el) || (el.tagName === 'TH' && Boolean(el.closest('.document-table')))
  // 每一塊在第幾張表、第幾列、第幾格、格子裡第幾個
  const tables = [...document.querySelectorAll('table')].filter((table) => owner(table) < 0)
  const cells = els.map((el) => el.parentElement?.closest('td, th') ?? null)
  // 哪一格:第幾張表、畫面上第幾列第幾欄、原始碼第幾列第幾格;表格包在別的表格裡時,前面接上外面那一格
  const rank = (all, one, edge) => { const at = (el) => el.getBoundingClientRect()[edge]; return [...all].filter((other) => at(other) < at(one) - 0.5).length }
  const pathOf = (cell) => {
    if (!cell) return '表格外'
    const [row, table] = [cell.parentElement, cell.closest('table')]
    const outer = table.parentElement.closest('td, th')
    return [...(outer ? [pathOf(outer)] : []), tables.indexOf(table), rank(table.rows, row, 'top'), rank(row.cells, cell, 'left'), row.rowIndex, cell.cellIndex].join('/')
  }
  // 說明文字:哪一格的哪一句、畫成什麼樣子。known = 認得出是說明文字;styled = 範例檔自己又寫了行內樣式(可能是字的色樣、字級示範)
  const words = letters.map(({ el, text }) => {
    const cell = el.closest('td, th')
    const cs = getComputedStyle(el)
    let styled = false
    for (let up = el; up && up.tagName !== 'TABLE' && !up.querySelector('table'); up = up.parentElement) if (/(?:^|;)\s*(?:color|font|background|border|text-|opacity|outline|box-shadow|letter-spacing|filter)/.test(up.getAttribute('style') ?? '')) styled = true
    return { cell: pathOf(cell), text, known: known(el), head: cell?.tagName === 'TH', styled, colour: cs.color, look: [cs.color, cs.fontSize, cs.fontWeight].join(' ') }
  })
  // 格子自己的底(表頭不算:那是規格表的樣子):格子可能就是色樣
  const fills = tables.flatMap((table) => [...table.querySelectorAll('tbody, tr, td')]).filter((el) => owner(el) < 0 && tables.includes(el.closest('table'))).map((el) => { const cs = getComputedStyle(el); return [pathOf(el.closest('td') ?? el.querySelector('td, th')), el.tagName, /, 0\)$|\/ 0\)$/.test(cs.backgroundColor) ? '' : cs.backgroundColor, cs.backgroundImage === 'none' ? '' : cs.backgroundImage, cs.boxShadow === 'none' ? '' : cs.boxShadow, cs.outlineStyle === 'none' ? '' : cs.outline] }).filter((one) => one.slice(2).some(Boolean)).map((one) => one.join(' '))
  if (cells.some((cell) => !cell || owner(cell) >= 0)) return { problem: '有一塊範例不在說明表格的格子裡' }
  const place = els.map((el, i) => ({ cell: `${pathOf(cells[i])}/${cells.slice(0, i).filter((one) => one === cells[i]).length}`, table: tables.indexOf(cells[i].closest('table')), align: getComputedStyle(cells[i]).verticalAlign }))
  const rects = els.map((el) => { const all = [el, ...el.querySelectorAll('*')].map((n) => n.getBoundingClientRect()).filter((b) => b.width > 1 && b.height > 1); return { x0: Math.min(...all.map((b) => b.left)), y0: Math.min(...all.map((b) => b.top)), x1: Math.max(...all.map((b) => b.right)), y1: Math.max(...all.map((b) => b.bottom)) } })
  // 外層捲動過 → 拿掉溢出會捲回原點,不拍;外層圓角蓋到元件 → 分不出有沒有切到
  for (const [i, el] of els.entries()) for (let up = outside(el); up && up !== document.documentElement; up = outside(up)) {
    if (up.scrollLeft || up.scrollTop) return { problem: '外層捲動過' }
    const cs = getComputedStyle(up)
    const b = up.getBoundingClientRect()
    const [tl, tr, bl, br] = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map((name) => Math.max(...cs[`border${name}Radius`].split(' ').map((v) => (v.endsWith('%') ? (parseFloat(v) / 100) * Math.max(b.width, b.height) : parseFloat(v)))))
    const r = rects[i]
    if ((r.x0 < b.left + tl && r.y0 < b.top + tl) || (r.x1 > b.right - tr && r.y0 < b.top + tr) || (r.x0 < b.left + bl && r.y1 > b.bottom - bl) || (r.x1 > b.right - br && r.y1 > b.bottom - br)) return { problem: '外層的圓角蓋到元件' }
  }
  // 格子的內容框(扣掉內距與框線):塞一個零高的 div、讓格子靠上與靠下各量一次,不自己算框線(合併框線只佔一半,算不準)
  const content = new Map()
  for (const cell of new Set(cells)) {
    const style = cell.getAttribute('style')
    const ruler = document.createElement('div')
    const read = (align, put) => { cell.style.setProperty('vertical-align', align, 'important'); put(ruler); const b = ruler.getBoundingClientRect(); ruler.remove(); return b }
    const top = read('top', (one) => cell.prepend(one))
    const bottom = read('bottom', (one) => cell.append(one))
    if (style === null) cell.removeAttribute('style'); else cell.setAttribute('style', style)
    content.set(cell, { left: top.left, top: top.top, bottom: bottom.bottom })
  }
  // 色樣旁邊的那一句字:同一格、同一行裡最近的那一段。色樣跟著它走,所以比的是跟它的距離
  const beside = els.map((el, i) => {
    const r = rects[i]
    const near = letters.filter((one) => one.el.closest('td, th') === cells[i]).flatMap(({ range, text }) => [...range.getClientRects()].filter((b) => b.top < r.y1 && b.bottom > r.y0).map((b) => ({ text, side: b.left >= r.x1 - 1 ? '右' : b.right <= r.x0 + 1 ? '左' : '上', gap: Math.max(b.left - r.x1, r.x0 - b.right), drop: (r.y0 + r.y1 - b.top - b.bottom) / 2 })))
    return near.sort((a, b) => a.gap - b.gap)[0] ?? null
  })
  const items = place.map((one, i) => { const c = content.get(cells[i]); const r = rects[i]; return { ...one, left: r.x0 - c.left, top: r.y0 - c.top, middle: (r.y0 + r.y1 - c.top - c.bottom) / 2, beside: beside[i], box: [r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0] } })

  // 從這裡開始改樣子:這一頁拍完就關,不放回
  const nodes = els.map((el) => [el, ...el.querySelectorAll('*')].filter((n) => getComputedStyle(n).visibility !== 'hidden'))
  for (const node of nodes.flat()) node.setAttribute('data-standalone', '')
  for (const { el } of letters) el.setAttribute('data-standalone-words', '')
  for (const { el } of letters) if (el.tagName === 'CODE' && known(el)) el.setAttribute('data-standalone-code', '')
  for (const el of document.body.querySelectorAll('table, thead, tbody, tfoot, tr, th, td')) if (furniture.has(el.tagName) && owner(el) < 0) el.setAttribute('data-standalone-table', '')
  const shell = new Set()
  for (const el of [...els.map(outside), ...letters.map((one) => one.el)]) for (let up = el; up; up = outside(up)) shell.add(up)
  for (const up of shell) if (up !== page && (up.scrollLeft || up.scrollTop)) return { problem: '外層捲動過' }
  const lit = new Highlight(...letters.map(({ range }) => range))
  const all = (name) => `[${name}], [${name}]::before, [${name}]::after`
  const noWords = '::highlight(standalone-words) { color: transparent; -webkit-text-fill-color: transparent } [data-standalone-words] { text-decoration: none !important } [data-standalone-words]::marker { color: transparent !important }'
  const noItems = `${all('data-standalone')} { visibility: hidden !important }`
  const plain = (name) => `[${name}] { background: none !important; border-color: transparent !important; box-shadow: none !important; outline: none !important }`
  const nothing = 'body *, body *::before, body *::after, body::before, body::after { visibility: hidden !important }'
  const noLook = plain('data-standalone-words') + plain('data-standalone-table')
  const LOOKS = {
    asis: '', // 原樣
    ground: noWords + noItems, // 元件也拿掉:看它背後的底色
    blank: noWords + noItems + plain('data-standalone-table') + plain('data-standalone-code'), // 表格的線與底、行內程式碼的底也拿掉:整頁要是空的(別的字自己有底、有框的會留下來)
    bare: noItems, // 只拿掉元件:說明文字那幾行要跟原圖一樣(元件沒有蓋到字)
    letters: noItems + noLook, // 只留說明文字,外層照樣裁、上面疊的東西照樣在
    lettersAlone: `${nothing} [data-standalone-words] { visibility: visible !important } ${noLook}`, // 同一批字,別的全藏、外層不裁:跟上面那張一樣才是沒被蓋、沒被切
    items: `${nothing} ${all('data-standalone-show')} { visibility: visible !important }`, // 只留元件
  }
  // 外層的圓角讓瀏覽器換一條路畫圖示,邊緣差到 7 / 255;單獨比之前先拿掉(圓角蓋到元件的上面已經擋掉)
  window.__standaloneSquare = () => { for (const up of shell) up.style.setProperty('border-radius', '0', 'important') }
  const spots = () => letters.flatMap(({ range }) => [...range.getClientRects()].flatMap((b) => [b.left, b.top, b.width, b.height]))
  const before = spots()
  // 外層不再裁任何東西;回字還在不在原處
  window.__standaloneUnclip = () => {
    unclip([...shell])
    const open = new CSSStyleSheet()
    open.replaceSync(DETAILS_OPEN)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, open]
    const now = spots()
    return ![...shell].some(stillCuts) && now.length === before.length && now.every((v, i) => Math.abs(v - before[i]) <= 1 / 64)
  }
  // 搬整頁要把 body 定位;有東西跟著它走位的頁不拍
  if (getComputedStyle(document.body).position !== 'static') return { problem: '頁面本身已經定位' }
  const everywhere = () => [...document.body.querySelectorAll('*')].map((el) => { const b = el.getBoundingClientRect(); return `${b.left},${b.top},${b.width},${b.height}` }).join('|')
  const was = everywhere()
  const tall = page.scrollHeight
  if (page.scrollWidth > page.clientWidth) return { problem: '頁面比畫面寬,看不全' }
  document.body.style.position = 'relative'
  // 每一張的畫布都一樣大:整頁搬動會改變可以捲的範圍,瀏覽器切圖塊的方式跟著變,同一個圓角在同一個位置會差 1 / 255
  const room = document.createElement('div')
  room.style.cssText = `position: absolute; left: 0; top: 0; visibility: hidden; width: ${2 * page.scrollWidth + 2000}px; height: ${2 * page.scrollHeight + 2000}px`
  page.append(room)
  page.style.setProperty('overflow', 'hidden', 'important')
  if (everywhere() !== was) return { problem: '頁面定位之後有東西走位' }
  // 每換一種樣子都讓整頁重畫:只重畫有變的那一小塊時,瀏覽器替小圖示的邊緣算出來的會差一點(最多 8 / 255),同一種樣子前後兩張就不一樣。
  // 做法是在畫滿整頁的那一層加一張全透明的底圖,每次換一個寫法
  const canvas = [document.documentElement, document.body].find((el) => { const cs = getComputedStyle(el); return cs.backgroundImage !== 'none' || !/, 0\)$|\/ 0\)$/.test(cs.backgroundColor) }) ?? document.body
  if (getComputedStyle(canvas).backgroundImage !== 'none') return { problem: '整頁的底是圖片' }
  window.__standaloneGround = (colour) => canvas.style.setProperty('background-color', colour, 'important')
  let turn = 0
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  // only = 只留哪幾塊(沒給 = 全部);by = 整頁搬多遠
  window.__standalone = (look, only, by) => {
    sheet.replaceSync(`*, *::before, *::after { transition: none !important; caret-color: transparent !important } ${LOOKS[look]}`)
    if (LOOKS[look].includes('::highlight')) CSS.highlights.set('standalone-words', lit); else CSS.highlights.delete('standalone-words') // 掛著就算沒樣式也會讓字分段畫,邊緣差一點
    nodes.forEach((list, i) => { for (const node of list) node.toggleAttribute('data-standalone-show', !only || only.includes(i)) })
    document.body.style.left = `${by?.[0] ?? 0}px`
    document.body.style.top = `${by?.[1] ?? 0}px`
    canvas.style.setProperty('background-image', `linear-gradient(${turn++ % 360}deg, transparent, transparent)`, 'important')
    return els.map((el) => { const b = el.getBoundingClientRect(); return [b.left, b.top] })
  }
  const lines = letters.flatMap(({ range }) => [...range.getClientRects()].map((b) => [b.left, b.top, b.width, b.height]))
  return { items, words, fills, lines, tall, tables: tables.map((table) => { const b = table.getBoundingClientRect(); return [b.left, b.top, b.width, b.height] }), at: els.map((el) => { const b = el.getBoundingClientRect(); return [b.left, b.top] }) }
}

/** 一張圖裡一塊範圍是不是只有一種顏色 → 那個顏色(含透明度);不是、或整塊在畫面外 → null。skip(x, y) 的點不看。 */
function flatColour(png, [left, top, width, height], skip = () => false) {
  let only = null
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(png.height, Math.ceil(top + height)); y++) for (let x = Math.max(0, Math.floor(left)); x < Math.min(png.width, Math.ceil(left + width)); x++) {
    if (skip(x, y)) continue
    const colour = png.data.readUInt32BE((y * png.width + x) * 4)
    if (only === null) only = colour
    else if (only !== colour) return null
  }
  return only
}
const sameIn = (a, b, [left, top, width, height]) => {
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(a.height, Math.ceil(top + height)); y++) for (let x = Math.max(0, Math.floor(left)); x < Math.min(a.width, Math.ceil(left + width)); x++) {
    const i = (y * a.width + x) * 4
    if (a.data.readUInt32BE(i) !== b.data.readUInt32BE(i)) return false
  }
  return true
}

/**
 * 一張圖、一邊的證據。pairs = standaloneEntry 的回傳;side = 'old' | 'new'。這一頁之後不能再用。
 * 回 { items: [{ cell, align, left, top, middle, ground, shots }], loose, said } 或 { problem }。
 */
export async function shootStandalone(page, pairs, side, { docChunks }) {
  const cdp = await page.context().newCDPSession(page)
  const shot = async (clip) => PNG.sync.read(Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) })).data, 'base64'))
  await page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks, expose: true })
  const facts = await page.evaluate(STANDALONE_SETUP, pairs.map((pair) => pair[side]))
  if (facts.problem) return facts
  const look = async (name, only, by, clip) => {
    const at = await page.evaluate((args) => window.__standalone(...args), [name, only, by])
    // 真的搬到了才算:固定在視窗上的東西不跟著動,拍到的會是一片空白
    if (only?.some((i) => [0, 1].some((axis) => Math.abs(at[i][axis] - facts.at[i][axis] - by[axis]) > 1 / 32))) return null
    return shot(clip)
  }
  const { width, height } = page.viewportSize()
  const seen = ([x, y, w, h]) => x < width && y < height && x + w > 0 && y + h > 0
  const shown = facts.items.filter((item) => seen(item.box))
  if (!shown.length) return { problem: '畫面裡看不到任何一塊' }
  // 帶著圓角先拍只留說明文字的那張(圓角也會切到字)。之後圓角拿掉再拍:帶著圓角時,同一個小圖示的邊緣前後兩張會差 1 個像素
  const letters = await look('letters')
  await page.evaluate(() => window.__standaloneSquare())
  // 兩種樣子在這幾塊範圍裡一樣嗎。偶爾一張沒重畫完整會差一點,所以不一樣就兩張都重拍,最多三次;真的不一樣的每一次都不一樣
  const same = async (one, two, boxes) => {
    for (let n = 0; n < 3; n++) { const [a, b] = [await look(one), await look(two)]; if (boxes.every((box) => sameIn(a, b, box))) return true }
    return false
  }
  const asis = await look('asis')
  // 整頁都看,連畫面外的:每一塊背後的底色;上一版有、這一版拿掉的東西也在這裡現形
  const blanks = []
  const behind = facts.items.map(() => new Set())
  for (let top = 0; top < facts.tall; top += height) {
    const ground = await look('ground', null, [0, -top])
    for (const [i, { box: [x, y, w, h] }] of facts.items.entries()) if (seen([x, y - top, w, h])) behind[i].add(flatColour(ground, [x, y - top, w, h]))
    blanks.push(flatColour(await look('blank', null, [0, -top]), [0, 0, width, height]))
  }
  if (behind.some((colours) => colours.size !== 1 || colours.has(null))) return { problem: '元件背後不是單一顏色' }
  const grounds = behind.map((colours) => [...colours][0])
  const stand = (colour) => page.evaluate((c) => window.__standaloneGround(c), `#${colour.toString(16).padStart(8, '0')}`) // 元件單獨站在哪個底色上
  if (blanks.includes(null) || new Set(blanks).size !== 1) return { problem: '元件、說明文字、說明表格以外還畫了別的東西' }
  const lines = facts.lines.filter(seen)
  if (!await same('asis', 'bare', lines)) return { problem: '元件蓋到說明文字' }
  const kept = new Map()
  for (const colour of new Set(grounds)) { await stand(colour); kept.set(colour, await look('items')) }
  await stand(blanks[0])
  if (!await page.evaluate(() => window.__standaloneUnclip())) return { problem: '外層的裁切拿掉之後字會動、或拿不掉,看不出有沒有切到' }
  const lettersAlone = await look('lettersAlone')
  if (lines.some((line) => !sameIn(letters, lettersAlone, line))) return { problem: '說明文字上面疊了別的東西,或被外層切掉一截' }
  const near24 = (x, y) => shown.some(({ box: [left, top, w, h] }) => x >= left - STANDALONE_MARGIN && x < left + w + STANDALONE_MARGIN && y >= top - STANDALONE_MARGIN && y < top + h + STANDALONE_MARGIN)
  // 每一塊都站在自己背後的那個底色上比:跟整頁同色的字與圖示,放在整頁的底色上會看不見
  for (const colour of new Set(grounds)) {
    await stand(colour)
    const mine = facts.items.filter((item, i) => grounds[i] === colour && seen(item.box)).map((item) => item.box)
    let alone = null
    // 原圖裡那一塊要等於「元件單獨放在同一個底色上」:字、裝飾、跟底色同色的東西蓋在上面,都會不一樣
    for (let n = 0; n < 3 && !(alone && mine.every((box) => sameIn(asis, alone, box))); n++) alone = await look('items')
    if (!mine.every((box) => sameIn(asis, alone, box))) return { problem: '有東西蓋在元件上' }
    if (!sameIn(kept.get(colour), alone, [0, 0, width, height])) return { problem: '外層的樣式動到元件(切掉一截或變色)' }
    if (flatColour(alone, [0, 0, width, height], near24) === null) return { problem: '元件在離自己很遠的地方也畫了東西' }
  }
  // 只留元件,在兩版原來的位置各拍一張。兩邊要落在完全相同的座標上:只有小數位置相同、整數位置不同時,有的色樣與圓角還是會差一點(實量 128 塊裡有 1 塊)。
  // 搬動得一樣多、裁下來的範圍又不相碰的幾塊放在同一張拍,省時間
  const M = STANDALONE_MARGIN
  // 畫面外的搬進來:先整頁搬半個畫面的整數倍(同一段的幾塊搬得一樣多);連同四周放不進畫面的拍不完整,不拍
  const into = (start, size, room) => {
    const fits = (at) => at >= 0 && at + size + 1 <= room
    const half = Math.floor(room / 2)
    const paged = start - half * Math.floor(start / half)
    if (fits(start) || fits(paged)) return fits(start) ? start : paged
    return null
  }
  const todo = pairs.flatMap((pair, i) => [pair.oldAt, pair.newAt].map((spot, which) => {
    const size = pair.newAt.slice(2)
    const to = [0, 1].map((axis) => into(spot[axis], size[axis], [width, height][axis]))
    const [x, y] = to.map((v) => Math.max(0, Math.floor(v) - M))
    const [right, bottom] = [Math.min(width, Math.floor(to[0]) + Math.ceil(size[0]) + M + 1), Math.min(height, Math.floor(to[1]) + Math.ceil(size[1]) + M + 1)]
    if (to.includes(null)) return null
    return { i, which, by: to.map((v, axis) => v - pair[`${side}At`][axis]), clip: { x, y, width: right - x, height: bottom - y } }
  }))
  if (todo.includes(null)) return { problem: '元件比畫面大,拍不完整' }
  const clear = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
  const taken = pairs.map(() => [])
  const inked = new Map() // 整頁的哪一點是哪一塊畫的
  let standing = null
  while (todo.length) {
    const batch = []
    for (const one of todo) if (!batch.length || (grounds[one.i] === grounds[batch[0].i] && one.by.every((v, axis) => Math.abs(v - batch[0].by[axis]) < 1 / 128) && batch.every((other) => other.i !== one.i && clear(other.clip, one.clip)))) batch.push(one)
    const only = batch.length === 1 ? batch[0].clip : undefined
    if (grounds[batch[0].i] !== standing) { standing = grounds[batch[0].i]; await stand(standing) }
    const png = await look('items', batch.map(({ i }) => i), batch[0].by, only)
    if (!png) return { problem: '元件不跟著頁面移動(固定在視窗上),拍不到' }
    for (const one of batch) {
      const { clip } = one
      const [x, y] = only ? [0, 0] : [clip.x, clip.y]
      const hash = createHash('sha256').update(`${clip.width}x${clip.height}|`)
      for (let row = y; row < y + clip.height; row++) hash.update(png.data.subarray((row * png.width + x) * 4, (row * png.width + x + clip.width) * 4))
      taken[one.i][one.which] = hash.digest('hex')
      // 兩塊畫到同一點 → 誰在上面看得出來,單獨拍看不到
      if (one.which === (side === 'old' ? 0 : 1)) for (let row = 0; row < clip.height; row++) for (let col = 0; col < clip.width; col++) {
        if (png.data.readUInt32BE(((y + row) * png.width + x + col) * 4) === grounds[one.i]) continue
        const spot = Math.round(clip.y + row - one.by[1]) * 65536 + Math.round(clip.x + col - one.by[0])
        if ((inked.get(spot) ?? one.i) !== one.i) return { problem: '兩塊元件疊在一起' }
        inked.set(spot, one.i)
      }
      todo.splice(todo.indexOf(one), 1)
    }
  }
  return { items: facts.items.map((item, i) => ({ ...item, ground: grounds[i], shots: taken[i].join('+') })), words: facts.words, fills: facts.fills, tables: facts.tables }
}
