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
 * 頁面裡跑:字改用灰階柔邊畫(on = true)或放回原樣(false)。只給「藏掉東西前後」要互比的那幾張用:CI 與拍標準圖的容器開著彩色柔邊,元件藏起來之後整頁的分層變了,
 * 別處的說明字會從灰階換成彩色。兩版互比的顏色不准從這幾張讀 —— 元件自己的字從彩色變灰階(自成一層)也是元件變了,用了就看不出來。
 * 整頁掛一個不改顏色的濾鏡,瀏覽器就只用灰階。頁面自己掛了濾鏡(本來就是灰階)、有東西因此走位,就照原樣拍 —— 只會多問,不會少問。
 */
const greyText = (on) => {
  if (on === Boolean(window.__greyText)) return
  const where = () => [...document.body.querySelectorAll('*')].map((el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].join() }).join('|')
  const off = () => { document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter((sheet) => sheet !== window.__greyText); delete window.__greyText }
  if (!on) return off()
  if (getComputedStyle(document.documentElement).filter !== 'none') return
  const before = where()
  window.__greyText = new CSSStyleSheet()
  window.__greyText.replaceSync('html { filter: hue-rotate(0deg) !important }')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.__greyText]
  if (where() !== before) off()
}

/**
 * 整張重畫一次再拍。換字、藏字、搬頁之後瀏覽器只重畫那一塊:彩色柔邊畫到字框外 1 像素,上一張的那一點留在原處;漸層只重畫一塊跟整張重畫也會差 1 / 255。
 * 兩種都跟等多久無關(等 1.5 秒照樣留著)。底色換掉一格再換回來,整張才會重畫。
 */
async function freshShot(page, options = {}) {
  await page.evaluate(async () => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('html { background: #010203 !important; transition: none !important }')
    const was = [...document.adoptedStyleSheets]
    document.adoptedStyleSheets = [...was, sheet]
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done))) // 這一格的回呼之後才排得到的工作 = 換過底色的那一格已經畫過
    document.adoptedStyleSheets = was
  })
  return PNG.sync.read(await page.screenshot(options))
}

/**
 * 量範例(EXAMPLE_ROOTS_PROBE),每一行字再補兩樣(caption-only-change.mjs 第 6 條要用),拍完放回原樣:
 * under = 說明字藏起來時底下的顏色;clear = 只留說明字、其他全藏、外層不裁時,這一行跟原本拍到的一樣(不一樣 = 上面疊了東西、或被外層切到)。
 */
export async function measureExamples(page, options) {
  const shot = () => freshShot(page)
  await page.evaluate(greyText, true)
  try {
    const plain = await shot()
    const measure = await page.evaluate(EXAMPLE_ROOTS_PROBE, { ...options, hide: true })
    if (!Array.isArray(measure.texts)) return measure
    const bare = await shot()
    const kept = await page.evaluate(() => window.__onlyExampleCaptions()) // 每一段字在外層都不裁之後還在不在原處
    const alone = await shot()
    return { ...measure, texts: measure.texts.map((text, n) => ({ ...text, under: text.lines.map((line) => onlyColour(bare, line)), clear: text.lines.map((line) => kept[n] && sameLine(plain, alone, line)) })) }
  } finally {
    await page.evaluate(() => window.__showExampleCaptions?.())
    await page.evaluate(greyText, false)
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
    const png = await freshShot(page, { clip })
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

// ── 換回上一版的值再拍(BL-1038)─────────────────────────────────────────────────────────────────
// 說明表格的內距、說明文字一變,裡面的元件就左右上下換地方,整張圖逐像素比證不出來。這裡不去認「哪一種樣子算變了」,反過來只准許兩樣東西變:
// 說明表格格子的內距(文件樣式自己的那一份)、說明文字的字。把這一版的這兩樣換成上一版的值,整頁重拍,要跟上一版逐像素相同;上一版換成這一版的值,也要跟這一版相同。
// 別的東西差一點(字色、斜體、底線、圓點、透明度、色樣、元件、線)兩張就不同,不必知道它是什麼;漏列一樣准許變的,結果只是多問。
// 逐像素相同只證「變的是這兩樣」,還有三件事要另外證,三件都一樣先假設不行、說得出來由才放行:
// 1. 換掉的字確定是說明(SWAP_SETUP 前半)。不列舉「哪些字是樣本」—— 補了三輪,每一輪都另外想得出漏掉的寫法 —— 反過來只放行確定的,認不出來的照舊問:
//    (1) 樣子跟說明頁小工具畫的一模一樣(比全部算出來的樣式;外層另外給了樣子也算不一樣);(2) 排在說明表格的格子或說明頁的文件流裡;外面若有頁面自己排的一框(橫排、間距),那一框裡要有元件;
//    (3) 附近沒有樣本(色樣、塗色、另外給了樣子的字):同一格、同一列、同一欄、同一框、40 像素內都不行。示範外框裡的字、標籤不准換;圖形字一個都不准變;同一段裡只准一截換(不然粗體、連結罩到的字會跟著變)。
//    真頁量過(152 頁):1472 段裡原本准換 993 段,反過來之後 991 段,多問的兩段一段是頭像旁邊的名字、一段緊貼在色樣表底下。
// 2. 元件沒有被排版連帶改到(steadyOf):換值前後每一塊的大小與畫出來的點一模一樣;跟旁邊的東西(別塊元件、表格、外框、沒換的說明字、自己那一格)距離不變,
//    變了就要在兩者中間找得到真的變大變小的說明字或表格,找不到 = 被推開。樣子不准跟著位置或寬度變:說明排版換值前後每一項算出來的樣式要一樣,元件搬到別處畫出來也要一樣,有底圖釘在畫面上就不放行。浮層認不出是誰觸發的,跟每一塊都要移一樣多;搬不動的(隨視窗固定)照原路問。
// 3. 說明文字看得清楚(legibleOf 與 clash):兩邊的畫面都沒有被元件蓋到、被外層切到(沒換的字本來就跟元件碰在一起、兩版畫出來一模一樣的不算);壓到別段字、跑出自己的格子或底色、壓到表格或外框、跑出頁面的,換值前後要一樣。
//    本來看不清楚、換了之後變清楚也不放行:那是排版好壞變了,不是只換了字。

/** 准許換的字:一般文字、數字、標點;全形字母、上標、圈字這類換了寫法的字(正規化之後是別的字)不算。 */
const PLAIN_LETTER = /^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}]$/u
const PLAIN_MARK = /^(?:\r\n|[ \t\n\u3000\x21-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E\u00B7\u2013\u2014\u2018-\u201D\u2026\u3001\u3002\u3008-\u3011\u3014\u3015\u30FB\u30FC\uFF01-\uFF0F\uFF1A-\uFF20\uFF3B-\uFF40\uFF5B-\uFF5E])$/u
/** 其餘的字(圈字、項目點、箭頭、色塊、表情、畫了刪除線的組合字)照順序留下來:兩版要一模一樣,它們可能是拿字當樣本。 */
const glyphs = (text) => [...new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }).segment(text)].map(({ segment }) => segment).filter((one) => !PLAIN_MARK.test(one) && !(PLAIN_LETTER.test(one) && one.normalize('NFKC') === one)).join(' ')

/** 這一張值不值得換值重拍;值得 → { old: { pads, words }, new: { pads, words } }(換值要用的兩份);不值得 → { reason }。 */
export function swapEntry(oldMeasure, newMeasure) {
  const [a, b] = [oldMeasure?.sheet, newMeasure?.sheet]
  if (!a || !b || !(oldMeasure.docText > 0) || !(newMeasure.docText > 0)) return { reason: '說明文字沒有都用文件樣式' }
  if (a.pads.length !== b.pads.length || a.words.length !== b.words.length) return { reason: `說明表格的格數或說明文字的段數不同(${a.pads.length} → ${b.pads.length} 格、${a.words.length} → ${b.words.length} 段)` }
  const moved = a.pads.map((pad, i) => i).filter((i) => a.pads[i].join() !== b.pads[i].join())
  if (moved.some((i) => !a.own[i] || !b.own[i])) return { reason: '有一格的內距是頁面另外寫的,不是文件樣式的' }
  const said = a.words.map((word, i) => i).filter((i) => a.words[i] !== b.words[i])
  if (said.some((i) => glyphs(a.words[i]) !== glyphs(b.words[i]))) return { reason: '換掉的字裡有圖形字(圈字、項目點、箭頭、表情),可能是拿字當樣本' }
  if (!moved.length && !said.length) return { reason: '內距與說明文字都一樣,變的是別的東西' }
  const kept = examplesKept(oldMeasure, newMeasure)
  if (kept.kept !== true) return { reason: `元件的骨架也要一樣,但是${kept.detail}` }
  return { old: { pads: a.pads, words: a.words }, new: { pads: b.pads, words: b.words } }
}

/** 頁面裡跑:分出說明排版與其餘的東西,準備好換值、搬頁、拿掉元件三個動作。回 { tall } 或 { problem }。 */
const SWAP_SETUP = ({ pads, words, changed, side }) => {
  const { docEls, hidden, isPainted, fillsWidth, SKIP, cells, words: nodes, SIDES, byDoc, foreign, outside, unclip, stillCuts, DETAILS_OPEN } = window.__examplePage
  const page = document.documentElement
  if (cells.length !== pads.length || nodes.length !== words.length) return { problem: '再開一次,格數或字的段數跟量的時候不同' }
  if (getComputedStyle(document.body).position !== 'static') return { problem: '頁面本身已經定位' }
  if (page.scrollWidth > page.clientWidth) return { problem: '頁面比畫面寬,看不全' }
  if ([page, document.body].some((el) => getComputedStyle(el).backgroundImage !== 'none')) return { problem: '整頁的底是圖或漸層,會跟著頁高變' }
  if ([...document.body.querySelectorAll('*')].some((el) => [null, '::before', '::after'].some((part) => { const cs = getComputedStyle(el, part); return cs.backgroundImage !== 'none' && cs.backgroundAttachment.includes('fixed') }))) return { problem: '有底圖釘在畫面上,東西換了位置樣子就跟著變' }
  const inSheet = new Set([...document.querySelectorAll('.document-table')].flatMap((table) => [table, ...table.querySelectorAll(':scope > :is(thead, tbody, tfoot, colgroup, caption), :scope > * > :is(tr, col), :scope > * > tr > :is(th, td)')]))
  const memo = new Map()
  const holds = (el) => { if (!memo.has(el)) memo.set(el, docEls.has(el) || inSheet.has(el) || [...el.children].some((child) => holds(child))); return memo.get(el) }
  // 元件 = 裡面沒有說明文字、也不是說明表格本身的最大一塊(色樣也算);殼 = 包著說明文字的其餘元素
  const things = []
  const shells = []
  const papers = [] // 說明排版的每一個元素(文件文字、說明表格的每一層、包著它們的外層)
  const content = (el) => ['::before', '::after'].some((which) => !['none', 'normal'].includes(getComputedStyle(el, which).content))
  const tableFrame = (el) => Boolean(el.closest('.document-table-frame') && el.querySelector('.document-table')) // 說明表格自己的捲動框
  let problem = null
  const walk = (el) => {
    if (SKIP.has(el.tagName) || getComputedStyle(el).display === 'none') return // 藏起來的外層,裡面可能有看得見的
    if (!holds(el)) { things.push(el); return }
    papers.push(el)
    if (!docEls.has(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) problem ??= `有認不出是不是說明文字的字(「${[...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim()).data.trim().slice(0, 20)}」)`
    if (!docEls.has(el) && !inSheet.has(el) && el !== document.body && ((isPainted(el) && !byDoc(el)) || content(el) || (foreign(el) && !tableFrame(el)))) shells.push(el)
    if (inSheet.has(el) && content(el)) problem ??= '說明表格另外畫了裝飾'
    for (const child of el.children) walk(child)
  }
  for (const child of document.body.children) walk(child)
  if (problem) return { problem }
  const unite = (all) => (all.length ? [Math.min(...all.map((b) => b.left)), Math.min(...all.map((b) => b.top)), Math.max(...all.map((b) => b.right)), Math.max(...all.map((b) => b.bottom))] : null)
  const every = (el) => [el, ...el.querySelectorAll('*')].filter((n) => !hidden(n))
  // 1 像素的線也算;沒有大小、只畫影子或裝飾的也算。只給讀屏的 1×1 不算
  const inked = (n) => { const cs = getComputedStyle(n); return cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || content(n) }
  // 沒畫東西、跟著格子變寬的包層不算:它變寬時元件沒有變
  const boxOf = (els) => unite(els.flatMap((el) => every(el).filter((n) => !fillsWidth(n)).flatMap((n) => { const b = n.getBoundingClientRect(); return (b.width > 0 && b.height > 0 && (b.width > 1 || b.height > 1)) || ((b.width === 0 || b.height === 0) && inked(n)) ? [b] : [] })))
  const seen = things.filter((el) => boxOf([el]))
  const cellOf = (el) => cells.findLast((cell) => cell.contains(el)) ?? null
  // 同一格裡的幾塊當成一整塊:彼此的距離也不准變
  const units = [...Map.groupBy(seen, (el) => cellOf(el) ?? el)].map(([home, els]) => ({ cell: cells.includes(home) ? home : null, els }))
  const story = document.querySelector('#storybook-root')
  const lineRects = (node) => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()].filter((b) => b.width > 1 && b.height > 1) }
  const upTo = (el, stop) => { const all = []; for (let up = el; up && up !== stop; up = outside(up)) all.push(up); return all }
  const visible = (node) => node.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && lineRects(node).length > 0 && !upTo(node.parentElement, page).some((up) => { const b = up.getBoundingClientRect(); return getComputedStyle(up).overflow !== 'visible' && (b.width <= 1 || b.height <= 1) })
  const outer = [...document.querySelectorAll('.document-table')].filter((table) => !table.parentElement.closest('.document-table'))
  const loose = units.filter(({ cell }) => !cell).map(({ els }) => els[0])
  const no = (why, i) => ({ problem: `${why}(「${nodes[i].data.trim().slice(0, 20)}」)` })

  // 一、換掉的字是不是說明
  // 樣本 = 頁面自己畫的(裡面沒有元件),或沒有字、也不能操作的一塊(色樣、線、圖示、圖);塗了色的格子也算。它的名字換了 = 換了示範的東西
  const draws = (n) => isPainted(n) || content(n) || n.matches('svg, img, canvas, video')
  const sample = (el) => { const all = every(el); return all.some(draws) && (!all.some(foreign) || (!el.textContent.trim() && !all.some((n) => n.matches('button, input, select, textarea, [role]:not([role="img"], [role="presentation"], [role="none"], [role="separator"])')))) }
  const samples = seen.filter(sample)
  const skin = (cell) => [cell, cell.parentElement, cell.parentElement.parentElement].map((el) => { const cs = getComputedStyle(el); return [cs.backgroundColor, cs.backgroundImage, cs.boxShadow, cs.outlineStyle].join() }).join('|')
  const rules = (el) => { const cs = getComputedStyle(el); return [...new Set(['Top', 'Right', 'Bottom', 'Left'].filter((side) => parseFloat(cs[`border${side}Width`]) > 0).map((side) => cs[`border${side}Style`] + cs[`border${side}Color`]))].join() } // 看得見的框線長什麼樣子
  const kin = (cell) => cells.filter((one) => one.closest('table') === cell.closest('table') && one.tagName === cell.tagName && one.parentElement.parentElement.tagName === cell.parentElement.parentElement.tagName)
  const tinted = (cell) => [cell, cell.parentElement, cell.parentElement.parentElement].some((el) => el.style.background || el.style.backgroundColor || el.style.backgroundImage) || kin(cell).some((one) => skin(one) !== skin(cell) || (rules(one) && rules(cell) && rules(one) !== rules(cell)))
  const nameless = (cell) => !nodes.some((node) => cell.contains(node) && visible(node))
  const isSample = (cell) => samples.some((el) => cell.contains(el)) || tinted(cell)
  const over = (m, n) => [Math.min(m[2], n[2]) - Math.max(m[0], n[0]), Math.min(m[3], n[3]) - Math.max(m[1], n[1])] // 兩個框左右、上下各疊多少
  const rectOf = (el) => unite([el.getBoundingClientRect()])
  // 名字管得到的格子:同一列;欄名、第一列、橫跨好幾欄的另外管下面那幾欄(看位置,不數格子:有合併的格子時數不準)
  const names = (cell, one) => { const [x, y] = over(rectOf(cell), rectOf(one)); return y > 1 || (x > 1 && (cell.tagName === 'TH' || cell.parentElement.rowIndex === 0 || cell.colSpan > 1)) }
  const beside = (m, n) => { const [a, b] = [boxOf([m]), unite(lineRects(n))]; return a && b && a[1] < b[3] && a[3] > b[1] }
  // 鋪滿整頁的純色底:不算示範外框。底是圖或漸層的會跟著頁高拉長,要算
  const backdrop = (el) => { const b = el.getBoundingClientRect(); return !foreign(el) && getComputedStyle(el).backgroundImage === 'none' && b.left === 0 && b.top === 0 && b.width === page.clientWidth && nodes.every((node) => el.contains(node)) }
  // 樣子 = 瀏覽器算出來的每一項樣式,連同裝飾、圓點、第一行、第一個字;不列舉要看哪些,只寫明哪幾類不看:
  const PLACED = new RegExp(`^(?:${[
    '(?:min-|max-)?(?:width|height|inline-size|block-size)|top|right|bottom|left|inset-.*|(?:perspective|transform)-origin', // 量到的大小與位置:字長一點就不同
    'padding-.*|margin-.*|(?:row-|column-)?gap', // 內距是准許變的那一樣;外距、間距只管放在哪裡,位置另外量(related)
    'display|position|float|clear|order|z-index|flex-.*|grid-.*|align-.*|justify-.*|overflow-.*|scroll-.*|scrollbar-.*', // 怎麼排、裁不裁、怎麼捲:位置與裁切另外量(related、clashes、legible)
  ].join('|')})$`)
  const LOOKS = [...getComputedStyle(document.body)].filter((name) => !PLACED.test(name))
  const PARTS = [null, '::before', '::after', '::marker', '::first-line', '::first-letter']
  const look = (el, parts = docEls.has(el) ? PARTS : PARTS.slice(0, 3)) => // 圓點、第一行、第一個字只有自己有字的才畫得出來
    parts.flatMap((part) => { const cs = getComputedStyle(el, part); return LOOKS.map((name) => cs.getPropertyValue(name)) })
  // 對照 = 同一串外層,只留標籤、文件樣式的名字,外加說明表格自己的兩個寫法:程式名字用等寬字、欄名與型別欄不折行
  const bare = new Map()
  const copy = (el) => {
    const one = document.createElement(el.tagName)
    one.className = [...el.classList].filter((name) => name.startsWith('document-') || (name === 'font-mono' && cellOf(el)) || (cells.includes(el) && name === 'whitespace-nowrap')).join(' ')
    if (el.hasAttribute('href')) one.setAttribute('href', '#')
    bare.set(el, one)
    one.append(...[...el.children].filter((child) => papers.includes(child)).map(copy))
    return one
  }
  /** 哪些元素的樣子是頁面另外給的。文字繼承得到的(字色、行高…)看字自己那一層;包著它的外層只看繼承不到、卻會改到裡面的(透明度、濾鏡、底線…)。 */
  const dressed = new Set()
  const dress = () => {
    const holder = document.createElement('div')
    holder.style.cssText = 'position: absolute; opacity: 0'
    holder.append(...papers.filter((el) => el.parentElement === document.body).map(copy))
    const plain = new Map()
    const mine = new Map(papers.map((el) => [el, look(el, PARTS)]))
    document.body.append(holder)
    for (const el of papers) plain.set(el, look(bare.get(el), PARTS))
    holder.remove()
    const FRAMES = /^(?:border|outline|background|box-shadow|.*-color$)/ // 外層的框線、底色另外看(shells、tinted);顏色是跟著字色算的,沒有線就看不到
    for (const el of papers) {
      const differs = mine.get(el).map((value, i) => (value !== plain.get(el)[i] ? i : -1)).filter((i) => i >= 0)
      if (!differs.length) continue
      // 格子的框線另外比過(tinted),上下對齊只管字放在格子的哪裡(位置另外量)
      const names = differs.filter((i) => !(inSheet.has(el) && /^(?:border|vertical-align$)/.test(LOOKS[i % LOOKS.length])))
      if (docEls.has(el)) { if (names.length) dressed.add(el); continue }
      const child = document.createElement('span')
      el.append(child)
      const passed = look(child, [null])
      child.remove()
      if (names.some((i) => !FRAMES.test(LOOKS[i % LOOKS.length]) && (i >= LOOKS.length || passed[i] !== mine.get(el)[i]))) dressed.add(el)
    }
  }
  if (changed.length) dress() // 沒有換字就沒有「名字換了」
  const sampled = (node) => upTo(node.parentElement, document.body).some((el) => dressed.has(el)) // 這段字自己就是樣本
  const styledNodes = nodes.filter((node) => visible(node) && sampled(node))
  const allMarks = [...samples, ...styledNodes.map((node) => node.parentElement)]
  const marks = allMarks.filter((el) => !cellOf(el))
  // 反過來判:只有確定是說明的字才准換,認不出來的一律照舊問。確定 = 樣子跟說明排版自己的一模一樣(sampled),而且
  // 直接排在說明表格的格子裡、或說明頁的文件流裡;頁面自己排的一框(橫排、間距;格子裡的也算)裡要有元件,才是替那個元件寫的說明 —— 沒有元件的那一框,示範的可能就是字或空白本身。
  // 離它 40 像素內不能有樣本(色樣、塗色、另外給了樣子的字);表格裡的字從整張表量起。40 = 真頁同一段裡的說明離色樣 4–19,下一段的標題離上一段的色樣最近 46
  const NEAR = 40
  const apartFrom = (box, all) => all.every((el) => over(box, boxOf([el]) ?? rectOf(el)).some((v) => v < -NEAR))
  const hosted = (at) => { const box = upTo(at, cellOf(at) ?? story).find((el) => !docEls.has(el) && !byDoc(el)); return !box || box.parentElement === story || seen.some((el) => box.contains(el) && !samples.includes(el)) }
  for (const i of changed) {
    if (sampled(nodes[i])) return no('自己指定了樣子的字換了,可能是拿字當樣本', i)
    const at = nodes[i].parentElement
    const cell = cellOf(at)
    if (cell) {
      if (isSample(cell) || styledNodes.some((node) => cell.contains(node))) return no('同一格有樣本(色樣、塗色、自己指定了樣子的字),旁邊的字換了', i)
      // 色樣自己那一格沒有字、或那一格的字就是樣本:名字在同一列,或在同一欄的欄名
      const mates = cells.filter((one) => one !== cell && one.closest('table') === cell.closest('table') && names(cell, one))
      if (mates.some((one) => (nameless(one) && isSample(one)) || styledNodes.some((node) => one.contains(node)))) return no('同一列或同一欄是樣本,它的名字換了', i)
      if (!apartFrom(rectOf(cell.closest('table')), marks)) return no('表格旁邊有樣本,表格裡的字換了', i)
    } else {
      const ups = [...upTo(at, story), story]
      const home = ups.find((up) => up?.contains(at) && [...loose, ...marks].some((el) => up.contains(el)))
      const around = ups.filter((up) => up === home || !nodes.every((node) => up.contains(node) || !visible(node))) // 包著整頁說明的那幾層不算
      if (marks.some((el) => around.some((up) => up.contains(el)) || beside(el, nodes[i])) || !apartFrom(unite(lineRects(nodes[i])), allMarks)) return no('樣本旁邊的字換了', i)
    }
    if (!hosted(at)) return no('頁面自己排的一框裡只有字、沒有元件,示範的可能就是字或空白本身', i)
    if (shells.some((el) => el.contains(at) && !backdrop(el)) || at.closest('label, legend, button')) return no('元件或範例外框裡的字換了', i)
  }
  // 同一段(或貼在一起)的字換了兩截以上:同一句話也可能只是粗體、連結罩到的字變了,分不出來
  const blockOf = (node) => { let up = node.parentElement; while (up.parentElement && /^(inline|contents)/.test(getComputedStyle(up).display)) up = up.parentElement; return up }
  const joined = (m, n) => { for (let next = m.nextSibling; next; next = next.nextSibling) { if (next === n) return true; if (next.nodeType === 1) return false } return false } // 中間沒有別的元素 = 同一種樣子的同一截
  const touching = (m, n) => lineRects(m).some((a) => lineRects(n).some((b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4 && Math.max(a.left, b.left) - Math.min(a.right, b.right) <= 8))
  for (const i of changed) for (const k of changed) if (k < i && !joined(nodes[k], nodes[i]) && (blockOf(nodes[i]) === blockOf(nodes[k]) || (cellOf(nodes[i].parentElement) === cellOf(nodes[k].parentElement) && touching(nodes[k], nodes[i])))) return no('同一段裡換了兩截字,可能是粗體或連結罩到的字變了', i)
  const [from, to] = [changed[0], changed.at(-1)]
  if (changed.length > 1 && nodes.slice(from, to + 1).map((node) => node.data).join('') === words.slice(from, to + 1).join('')) return no('字只是從一段搬到另一段', from)

  // 二、排版:每一種東西現在在哪裡
  const inner = (cell, pad) => { const [b, cs] = [cell.getBoundingClientRect(), getComputedStyle(cell)]; const edge = (side) => parseFloat(cs[`border${side}Width`]) + (pad ? parseFloat(cs[`padding${side}`]) : 0); return [b.left + edge('Left'), b.top + edge('Top'), b.right - edge('Right'), b.bottom - edge('Bottom')] }
  // 字壓到別段字、跑出自己的格子或底色、壓到別的表格或外框、跑出頁面;表格被外層切到。字的框比字高一點,上下差 4 以內不算
  const clashes = () => {
    const found = []
    const tags = [...docEls].filter((el) => isPainted(el) && el.getClientRects().length === 1)
    const all = nodes.map((node) => (visible(node) ? lineRects(node).map((b) => [b.left, b.top, b.right, b.bottom]) : []))
    const name = (i) => `「${nodes[i].data.trim().slice(0, 12)}」(第 ${i + 1} 段)`
    for (const [i, lines] of all.entries()) {
      const at = nodes[i].parentElement
      for (let k = 0; k <= i; k++) for (const [n, a] of lines.entries()) for (const b of k < i ? all[k] : lines.slice(0, n)) { const [x, y] = over(a, b); if (x > 1 && y > 4) found.push(`${name(i)}壓到${name(k)} ${Math.round(x)}×${Math.round(y)}`) }
      const home = upTo(at, story).find((el) => cells.includes(el) || isPainted(el))
      const room = home && (cells.includes(home) ? inner(home) : unite([...home.getClientRects()]))
      for (const a of lines) {
        if (a[0] < 0 || a[1] + scrollY < 0 || a[2] > page.clientWidth + 1) found.push(`${name(i)}跑出頁面`)
        const out = room && [room[0] - a[0], a[2] - room[2], (room[1] - a[1]) / 4, (a[3] - room[3]) / 4].map(Math.round)
        if (out?.some((v) => v > 1)) found.push(`${name(i)}超出自己的格子或底色 ${out}`)
        for (const [n, el] of [...outer, ...shells.filter((one) => !backdrop(one)), ...tags].entries()) if (!el.contains(at)) { const [x, y] = over(a, rectOf(el)); if (x > 1 && y > 4) found.push(`${name(i)}壓到第 ${n + 1} 個表格、外框或有底色的字 ${Math.round(x)}×${Math.round(y)}`) }
      }
    }
    for (const [n, table] of outer.entries()) if (upTo(table.parentElement, page).some((up) => { const b = up.getBoundingClientRect(); const t = table.getBoundingClientRect(); return getComputedStyle(up).overflow !== 'visible' && (t.left < b.left - 1 || t.right > b.right + 1 || t.top < b.top - 1 || t.bottom > b.bottom + 1) })) found.push(`第 ${n + 1} 張表格被外層切掉一截`)
    return found
  }
  // 樣子跟著大小變的底圖與圓角(漸層拉長、50% 的圓角):連大小一起記
  const stretched = (el) => (PARTS.slice(0, 3).some((part) => { const cs = getComputedStyle(el, part); return [cs.backgroundImage, cs.maskImage, cs.borderImageSource].some((v) => v && v !== 'none') || /%/.test([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomLeftRadius, cs.borderBottomRightRadius].join()) }) ? [el.offsetWidth, el.offsetHeight].join() : '')
  const facts = () => ({
    looks: side === 'new' ? papers.map((el) => [...look(el), stretched(el)]) : [], // 只有這一版那一頁比前後(related)
    units: units.map(({ cell, els }) => ({ box: boxOf(els), line: cell && inner(cell), content: cell && inner(cell, true) })),
    words: nodes.map((node) => (visible(node) ? unite(lineRects(node)) : null)),
    tables: outer.map(rectOf),
    shells: shells.map((el) => (backdrop(el) ? null : rectOf(el))),
    clash: clashes(),
  })
  const states = []
  let shown = null // 看得見的說明字;外層的裁切拿掉之後原本只給讀屏的會變大,所以先記住
  const close = (m, n) => Math.abs(m - n) <= 1 / 32
  const size = (b, axis) => b[axis + 2] - b[axis]
  /** 換值前後,每一塊元件跟旁邊的東西還是不是原來的關係:是 → true;不是 → 原因。 */
  const related = (was, now) => {
    for (const [i, one] of was.looks.entries()) { const k = one.findIndex((value, n) => value !== now.looks[i][n]); if (k >= 0) return `說明排版的樣子跟著內距或字變了(<${papers[i].tagName.toLowerCase()}> 的 ${k < one.length - 1 ? LOOKS[k % LOOKS.length] : '底圖或圓角'})` }
    for (const [i, { box }] of was.units.entries()) { const then = now.units[i].box; if (!box !== !then || (box && [0, 1].some((axis) => !close(size(box, axis), size(then, axis))))) return `第 ${i + 1} 塊元件的大小或排法跟著內距或字變了` }
    for (const [i, box] of was.shells.entries()) if (!box !== !now.shells[i] || (box && [0, 1].some((axis) => !close(size(box, axis), size(now.shells[i], axis))))) return '範例自己畫的外框大小跟著變了'
    const moved = (i) => [0, 1].map((axis) => now.units[i].box[axis] - was.units[i].box[axis])
    const together = (m, n) => m.every((v, axis) => close(v, n[axis]))
    const body = (kind, el, i, cell = null) => ({ kind, el, i, cell, was: kind === 'cell' ? was.units[i].content : kind === 'units' ? was.units[i].box : was[kind][i], now: kind === 'cell' ? now.units[i].content : kind === 'units' ? now.units[i].box : now[kind][i] })
    const pieces = units.map(({ cell, els }, i) => body('units', els[0], i, cell)).filter((one) => one.was)
    const texts = nodes.map((node, i) => body('words', node.parentElement, i, cellOf(node.parentElement))).filter((one) => one.was && one.now)
    const sheets = outer.map((table, i) => body('tables', table, i))
    const frames = shells.map((el, i) => body('shells', el, i)).filter((one) => one.was)
    const side = (a, b, axis) => (a[axis + 2] <= b[axis] + 1 / 32 ? 1 : b[axis + 2] <= a[axis] + 1 / 32 ? -1 : 0) // 1 = 前者在前、-1 = 後者在前、0 = 疊著
    const facing = (a, b, axis) => side(a.was, b.was, 1 - axis) === 0 || side(a.now, b.now, 1 - axis) === 0 // 正對著:另一個方向上有疊到(換值前後有一邊是就算)
    // 中間有沒有真的變大變小的說明字(或整張表):有 = 距離是它撐出來的。只看兩者最小的共同外層裡面的,別處的字不算;
    // 元件跟正對著它的字(並排或一上一下)之間,撐開的字還要跟其中一個同一排(或同一直欄),隔壁欄的字變高不算
    const pushed = (a, b, axis, ...spans) => {
      let root = a.el
      while (root.parentElement && !root.contains(b.el)) root = root.parentElement
      return [...texts, ...sheets].some((one) => one !== a && one !== b && one.cell === a.cell && root.contains(one.el) && (b.kind !== 'words' || !facing(a, b, axis) || [[a.was, b.was, one.was], [a.now, b.now, one.now]].some(([m, n, at]) => over(m, at)[1 - axis] > 0 || over(n, at)[1 - axis] > 0)) && !close(size(one.was, axis), size(one.now, axis)) && spans.some(([m, n]) => [[m, one.was], [n, one.now]].some(([[lo, hi], at]) => Math.min(Math.max(lo, hi), at[axis + 2]) - Math.max(Math.min(lo, hi), at[axis]) > 1 / 2)))
    }
    const kept = (a, b) => [0, 1].every((axis) => {
      const [then, here] = [side(a.was, b.was, axis), side(a.now, b.now, axis)]
      const starts = [[a.was[axis], b.was[axis]], [a.now[axis], b.now[axis]]]
      const ends = [[a.was[axis + 2], b.was[axis + 2]], [a.now[axis + 2], b.now[axis + 2]]]
      const [[s0, s1], [e0, e1]] = [starts, ends].map((pair) => pair.map(([m, n]) => m - n))
      const lined = close(s0, s1) || close(e0, e1) || close(s0 + e0, s1 + e1) // 靠前、靠後、置中,有一種還成立就是跟著一起動
      if (b.kind === 'words' && changed.includes(b.i) && (lined || !facing(a, b, axis))) return true // 換了的字自己會變長:只看正對著元件的,起點、終點或中間還對不對得上
      if (then && then === here) { const gap = [[a.was, b.was], [a.now, b.now]].map(([m, n]) => (then > 0 ? [m[axis + 2], n[axis]] : [n[axis + 2], m[axis]])); return close(gap[0][1] - gap[0][0], gap[1][1] - gap[1][0]) || pushed(a, b, axis, gap) }
      if (then === here && lined) return true
      const aligned = (by, m, n) => by === 0 && (close(m, 0) || close(n, 0) || close(m + n, 0))
      if (aligned(then, s0, e0) || aligned(here, s1, e1)) return false // 有一邊是對齊的、另一邊不是
      // 一上一下的兩塊,左右可以被同一排的字推開;本來並排的不能變成一高一低
      if (then !== here && (axis === 1 || side(a.was, b.was, 1) === 0 || side(a.was, b.was, 1) !== side(a.now, b.now, 1))) return false
      return pushed(a, b, axis, starts, ...(then === here ? [ends] : []))
    })
    const label = (one) => ({ units: `第 ${one.i + 1} 塊元件`, words: `說明字「${nodes[one.i]?.data.trim().slice(0, 12)}」`, tables: `第 ${one.i + 1} 張表格`, shells: '範例自己畫的外框', cell: '自己那一格' })[one.kind]
    for (const a of pieces) {
      if (a.cell) { if (!kept(a, { ...body('cell', a.cell, a.i), cell: a.cell })) return `${label(a)}在格子裡的位置變了` }
      for (const b of texts) if (b.cell === a.cell && !kept(a, b)) return `${label(a)}旁邊的字(${label(b)})離它的距離變了`
      if (!a.cell) for (const b of [...pieces.filter((one) => !one.cell && one.i < a.i), ...sheets, ...frames]) if (!kept(a, b)) return `${label(a)}跟${label(b)}中間沒有別的東西,距離或位置卻變了`
      // 疊在表格上的(標註點)、掛在頁面內容外面的浮層:認不出指著哪一格、是誰觸發的,所以跟每一塊都要移一樣多
      const on = a.cell ? [] : sheets.filter((b) => [[a.was, b.was], [a.now, b.now]].some(([m, n]) => over(m, n).every((v) => v > 0)))
      if (on.some((b) => [0, 1, 2, 3].some((k) => !close(b.now[k] - b.was[k], moved(a.i)[k % 2])))) return `${label(a)}疊在表格上,表格的大小或位置變了`
      const all = !story?.contains(a.el) ? pieces : pieces.filter((one) => on.some((b) => b.el.contains(one.el)))
      if (all.some((one) => !together(moved(one.i), moved(a.i)))) return `${label(a)}(浮層或標註)跟元件移得不一樣多`
    }
    for (const [n, a] of sheets.entries()) for (const b of [...sheets.slice(0, n), ...frames]) if (!kept(a, b)) return `${label(a)}跟${label(b)}中間沒有別的東西,距離或位置卻變了`
    for (const a of pieces) for (const b of pieces) if (a.cell && b.cell && b.i < a.i && outer.some((table) => table.contains(a.cell) && table.contains(b.cell)) && [0, 1].some((axis) => side(a.was, b.was, axis) !== side(a.now, b.now, axis))) return '同一張表裡有兩塊元件的左右或上下順序變了'
    return true
  }
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  for (const el of things) for (const n of [el, ...el.querySelectorAll('*')]) n.setAttribute('data-swap-thing', '') // 量不到大小的也一起藏:它畫的點會算給最近的那一塊,變了就看得出來
  const show = (bare) => sheet.replaceSync(`*, *::before, *::after { transition: none !important; caret-color: transparent !important }${bare ? ' [data-swap-thing], [data-swap-thing]::before, [data-swap-thing]::after { visibility: hidden !important }' : ''}`)
  show(false)
  const where = () => [...document.body.querySelectorAll('*')].map((el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].join() }).join('|')
  const before = where()
  document.body.style.position = 'relative'
  // 每一張的畫布一樣大:搬頁會改變可以捲的範圍,瀏覽器切圖塊的方式跟著變,同一個圓角會差 1 / 255
  const room = document.createElement('div')
  room.style.cssText = `position: absolute; left: 0; top: 0; visibility: hidden; width: ${3 * page.clientWidth}px; height: ${page.scrollHeight + 4 * page.clientHeight}px`
  const tall = page.scrollHeight
  page.append(room)
  page.style.setProperty('overflow', 'hidden', 'important')
  if (where() !== before) return { problem: '頁面定位之後有東西走位' }
  window.__swap = {
    look: ({ bare = false, by = [0, 0] }) => { show(bare); document.body.style.left = `${by[0]}px`; document.body.style.top = `${by[1]}px`; return units.map(({ els }) => boxOf(els)) },
    facts: () => { const one = facts(); states.push(one); return { units: one.units, clash: one.clash } },
    related: () => related(...states.slice(-2)),
    lines: () => { shown ??= nodes.filter(visible); return shown.flatMap((node) => lineRects(node).map((b) => [b.left, b.top, b.width, b.height, nodes.indexOf(node)])) },
    // 說明文字的外層全部不裁:回字還在不在原處
    unclip: () => {
      const before = window.__swap.lines()
      const chain = new Set(nodes.flatMap((node) => { const all = []; for (let up = node.parentElement; up && up !== page; up = outside(up)) all.push(up); return all }))
      if ([...chain].some((el) => el.scrollLeft || el.scrollTop)) return false
      unclip([...chain])
      const open = new CSSStyleSheet()
      open.replaceSync(DETAILS_OPEN)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, open]
      const now = window.__swap.lines()
      return ![...chain].some(stillCuts) && now.length === before.length && now.every((b, i) => b.every((v, k) => Math.abs(v - before[i][k]) <= 1 / 64))
    },
    swap: () => {
      shown = null
      cells.forEach((cell, i) => SIDES.forEach((name, k) => cell.style.setProperty(name, pads[i][k], 'important')))
      nodes.forEach((node, i) => { if (node.data !== words[i]) node.data = words[i] })
      return Math.max(...[...document.body.children].map((el) => el.getBoundingClientRect().bottom + scrollY))
    },
  }
  return { tall }
}

const rgbaHash = (png) => createHash('sha256').update(`${png.width}x${png.height}|`).update(png.data).digest('hex')

/** 兩個顏色(RGBA)差最多的那一色差多少。 */
const apart = (m, n) => Math.max(...[24, 16, 8, 0].map((bit) => Math.abs(((m >>> bit) & 255) - ((n >>> bit) & 255))))

/** 拿掉元件前後不一樣的那些點(差 1 / 255 是瀏覽器重新切圖塊的誤差,會落在說明表格自己的圓角上,不算),分給最近的那一塊:unit → { ink: 相對位置與顏色…, depth: 每一點跟拿掉時差多少, reach: 最遠畫到框外幾像素, over: 左上右下各凸出框外多少 }。boxes = 每一塊的框(null = 看不見);seen = 顏色從哪一張讀(預設第一張)。 */
export function inkOf(withThings, bare, boxes, clip = null, seen = withThings) {
  const origin = boxes.map((box) => box && [Math.floor(box[0] + 1 / 128), Math.floor(box[1] + 1 / 128)])
  const found = boxes.map(() => [])
  const depth = boxes.map(() => [])
  const reach = boxes.map(() => 0)
  const over = boxes.map(() => [0, 0, 0, 0])
  const { width } = withThings
  for (let i = 0; i < width * withThings.height; i++) {
    const colour = withThings.data.readUInt32BE(i * 4)
    const behind = bare.data.readUInt32BE(i * 4)
    if (colour === behind || apart(colour, behind) <= 1) continue
    const [x, y] = [(i % width) + (clip?.x ?? 0), Math.floor(i / width) + (clip?.y ?? 0)]
    let best = -1
    let far = Infinity
    for (let n = 0; n < boxes.length; n++) {
      const box = boxes[n]
      if (!box) continue
      const d = Math.max(box[0] - x - 1, x - box[2], box[1] - y - 1, y - box[3], 0)
      if (d < far) { far = d; best = n }
    }
    reach[best] = Math.max(reach[best], far)
    const at = boxes[best]
    for (const [k, out] of [at[0] - x, at[1] - y, x + 1 - at[2], y + 1 - at[3]].entries()) if (out >= 1 && out > over[best][k]) over[best][k] = out // 不到 1 = 框邊自己那一點的柔邊
    found[best].push(`${x - origin[best][0]},${y - origin[best][1]},${seen.data.readUInt32BE(i * 4)}`)
    depth[best].push(apart(colour, behind))
  }
  return found.map((one, n) => ({ ink: one.join(' '), depth: depth[n], reach: reach[n], over: over[n] }))
}

/**
 * 同一塊搬到別處再拍:一成以上的點換了顏色(任一色差超過 2 / 255),或有一點差得很多(超過 32 / 255)= 樣子跟著位置變。
 * 柔邊換位置會差幾點、每點差一點點(真頁 21 張量到 20 次:最多 0.8% 的點、每點最多差 12 / 255),漸層整片會差 1;那兩種再搬回同一個位置比。
 * 邊界:瀏覽器每 256 像素切一塊畫,圓角 8 以上的元件搬家前後只有一邊跨過塊邊時,圓角的柔邊會差到 70,這裡會多問一次(真頁沒遇到)。放寬門檻會漏掉「底圖釘在畫面上、只佔幾點」的,所以照舊問。
 */
function tiedToPlace(a, b) {
  const points = ({ ink }) => (ink ? ink.split(' ').map((point) => { const [x, y, colour] = point.split(','); return [`${x},${y}`, Number(colour)] }) : [])
  const two = new Map(points(b))
  const off = points(a).map(([at, colour], n) => (two.has(at) ? apart(colour, two.get(at)) : a.depth[n])) // 另一邊沒畫的那一點:跟拿掉元件時差多少
  return off.filter((by) => by > 2).length > Math.max(8, off.length / 10) || off.some((by) => by > 32)
}

/**
 * 一張圖、一邊:原樣整頁拍、換成另一版的值再整頁拍。entry = swapEntry 的回傳;side = 'old' | 'new'。這一頁之後不能再用。
 * 回 { asis: [sha], swapped: [sha], legible: true | 原因, steady(只有 new): true | 原因 } 或 { problem }。元件有沒有被連帶改到(steady)由這一版那一頁量;
 * 說明文字有沒有被元件蓋到、被外層切到(legible)在換值之後量 —— 逐像素相同時它就是另一版的畫面,所以兩邊各量一次就是兩版都看過。
 */
export async function shootSwapped(page, entry, side, { docChunks, settle }) {
  const other = entry[side === 'old' ? 'new' : 'old']
  const mine = entry[side]
  const changed = mine.words.map((word, i) => i).filter((i) => mine.words[i] !== other.words[i])
  await page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks, expose: true })
  const ready = await page.evaluate(SWAP_SETUP, { ...other, changed, side })
  if (ready.problem) return ready
  const { width, height } = page.viewportSize()
  // grey:拿掉元件前後互比的用灰階畫字;要跟另一版、或換值前後互比顏色的照原樣畫(greyText)
  const shot = async (how, clip = null, grey = true) => { await page.evaluate(greyText, grey); const boxes = await page.evaluate((one) => window.__swap.look(one), how); return { png: await freshShot(page, clip ? { clip } : {}), boxes } }
  const whole = async (tall) => { const all = []; for (let top = 0; top < tall; top += height) all.push((await shot({ by: [0, -top] }, null, false)).png); return all }
  const asis = await whole(ready.tall)
  await page.evaluate(() => { window.__swap.look({}) }) // 翻頁拍完先回到最上面再量位置
  const facts = await page.evaluate(() => window.__swap.facts())
  const half = Math.floor(height / 2)
  const real = side === 'new' ? await drawn(facts.units.map((one) => one.box), [0, 0], facts.units.map((one, i) => i).filter((i) => facts.units[i].box)) : null // 換值之前先拍:元件在原樣的頁上畫了哪些點
  await page.evaluate(() => { window.__swap.look({}) })
  const tall = await page.evaluate(() => window.__swap.swap())
  await settle(page)
  const swapped = await whole(Math.max(tall, 1))
  const result = { asis: asis.map(rgbaHash), swapped: swapped.map(rgbaHash) }
  if (side === 'old') return { ...result, ...await legibleOf(Math.max(tall, 1)) }
  if (typeof real === 'string') return { ...result, legible: null, steady: real }
  await page.evaluate(() => { window.__swap.look({}) })
  const after = await page.evaluate(() => window.__swap.facts())
  return { ...result, units: facts.units.filter(({ box }) => box).map(({ box: [x, y, right, bottom] }) => ({ x, y, w: right - x, h: bottom - y })), steady: await steadyOf(), ...await legibleOf(Math.max(tall, 1)) }

  async function legibleOf(tall) {
    const lines = await page.evaluate(() => { window.__swap.look({}); return window.__swap.lines() })
    const covered = (a, b, top) => lines.filter(([x, y, w, h]) => y - top < height && y - top + h > 0 && !sameLine(a, b, [x, y - top, w, h].map(Math.round)))
    const before = []
    const touched = [] // 沒換的字本來就跟元件碰在一起(影子落在標題上、字緊接著色樣):記下那一行畫出來的樣子,兩版要一模一樣
    for (let top = 0; top < tall; top += height) {
      const [a, b] = [await shot({ by: [0, -top] }), await shot({ by: [0, -top], bare: true })]
      let seen = null // 那一行的樣子要跟另一版互比:從照原樣的那一張讀
      for (const [x, y, w, h, i] of covered(a.png, b.png, top)) {
        if (changed.includes(i)) return { legible: '元件跟說明文字疊在一起' }
        seen ??= (await shot({ by: [0, -top] }, null, false)).png
        const [left, up] = [Math.max(0, Math.round(x) - GLYPH_OVERHANG), Math.max(0, Math.round(y - top) - GLYPH_OVERHANG)]
        const part = new PNG({ width: Math.min(width - left, Math.round(w) + 2 * GLYPH_OVERHANG), height: Math.min(height - up, Math.round(h) + 2 * GLYPH_OVERHANG) })
        PNG.bitblt(seen, part, left, up, part.width, part.height, 0, 0)
        touched.push(`${i}:${rgbaHash(part)}`)
      }
      before.push(b.png)
    }
    await page.evaluate(() => { window.__swap.look({}) })
    if (!await page.evaluate(() => window.__swap.unclip())) return { legible: '外層的裁切拿掉之後字會動、或拿不掉,看不出有沒有切到' }
    for (const [n, png] of before.entries()) if (covered(png, (await shot({ by: [0, -n * height], bare: true })).png, n * height).length) return { legible: '說明文字被外層切掉一截' }
    return { legible: true, touched }
  }

  // 原樣的頁與換值後的頁,每一塊畫了哪些點。換值後的頁先挪零點幾像素,讓那一塊落在同一個小數位置才比得準
  async function drawn(boxes, by, only, reach = null) {
    const ink = new Map()
    // 每一塊上下都留空:影子畫在框外,貼著畫面邊就拍不到
    const tops = Map.groupBy(only, (i) => half * Math.max(0, Math.floor((boxes[i][1] + by[1] - Math.min(half / 2, Math.max(0, half - (boxes[i][3] - boxes[i][1])))) / half)))
    for (const [top, list] of tops) {
      if (list.some((i) => boxes[i][0] < 0 || boxes[i][2] > width || boxes[i][1] < 0 || boxes[i][3] + by[1] - top > height)) return '有一塊元件比畫面大,拍不完整'
      // 給了 reach(這幾塊原樣時畫到框外多遠)就只拍那麼大一塊,省時間
      const around = [0, 1].map((axis) => Math.max(0, Math.floor(Math.min(...list.map((i) => boxes[i][axis] + by[axis] - (axis ? top : 0))) - reach - 2)))
      const until = [0, 1].map((axis) => Math.min([width, height][axis], Math.ceil(Math.max(...list.map((i) => boxes[i][axis + 2] + by[axis] - (axis ? top : 0))) + reach + 2)))
      const clip = reach !== null ? { x: around[0], y: around[1], width: until[0] - around[0], height: until[1] - around[1] } : null
      const at = { by: [by[0], by[1] - top] }
      const [seen, a, b] = [await shot(at, clip, false), await shot(at, clip), await shot({ ...at, bare: true }, clip)] // 哪些點是元件的:灰階那兩張比;那些點的顏色:照原樣那一張讀
      if (list.some((i) => !near(a.boxes[i][0], boxes[i][0] + by[0]) || !near(a.boxes[i][1], boxes[i][1] + by[1] - top))) return '元件不跟著頁面搬,拍不到同一個位置'
      const found = inkOf(a.png, b.png, a.boxes, clip, seen.png)
      for (const i of list) ink.set(i, found[i])
    }
    return ink
  }

  /** 換值前後元件有沒有被排版連帶改到:沒有 → true。 */
  async function steadyOf() {
    const related = await page.evaluate(() => window.__swap.related())
    if (related !== true) return related
    const clash = (m, n) => m.clash.find((one) => !n.clash.includes(one))
    const [worse, better] = [clash(facts, after), clash(after, facts)]
    if (worse || better) return worse ? `換了之後${worse}` : `本來${better},換了之後沒有了:排版好壞變了,不是只換了字`
    // 先只挪到同一個小數位置(很多塊挪得一樣多,一次拍完);這樣還不同的再搬到完全同一個位置 —— 瀏覽器分塊畫圖,整數位置不同時圓角偶爾也會差一點
    let left = facts.units.map((one, i) => i).filter((i) => facts.units[i].box)
    for (const exact of [false, true]) {
      const moves = Map.groupBy(left, (i) => [0, 1].map((axis) => { const d = facts.units[i].box[axis] - after.units[i].box[axis]; return Math.round((exact ? d : d - Math.round(d)) * 64) }).join())
      left = []
      for (const [key, group] of moves) {
        const ink = await drawn(after.units.map((one) => one.box), key.split(',').map((v) => v / 64), group, exact ? Math.max(...group.map((i) => real.get(i).reach)) : null)
        if (typeof ink === 'string') return ink
        for (const i of group) if (ink.get(i).ink !== real.get(i).ink) {
          if (!exact && tiedToPlace(ink.get(i), real.get(i))) return `第 ${i + 1} 塊元件換了位置,畫出來就不一樣(樣子跟著位置變,或被切、被蓋、排法變了)`
          left.push(i)
        }
        if (exact && left.length) return `第 ${left[0] + 1} 塊元件跟著內距或字變了之後,畫出來不一樣(被切、被蓋,或排法變了)`
      }
    }
    // 畫出來的東西(連影子、外框)離自己那一格的四條邊:兩邊都在格子裡才算沒事;有一邊凸出去(壓到格線或隔壁)就要凸得一樣多
    for (const [i, { box, line }] of facts.units.entries()) if (box && line) for (const k of [0, 1, 2, 3]) {
      const room = ({ box: at, line: edge }) => (k < 2 ? at[k] - edge[k] : edge[k] - at[k])
      const [was, now] = [room(facts.units[i]), room(after.units[i])]
      if (Math.min(was, now) < real.get(i).over[k] - 1 / 2 && !near(was, now)) return `第 ${i + 1} 塊元件凸出自己那一格,壓到的地方變了`
    }
    return true
  }
}

/** 兩邊的換值重拍合起來判。回 { proven: true, swapped: true, blocks: 每一塊元件的框 } 或 { proven: false, reason }。 */
export function proveSwapped(oldShot, newShot) {
  const no = (reason) => ({ proven: false, reason })
  for (const [name, one] of [['上一版', oldShot], ['這一版', newShot]]) if (!one?.asis?.length || !one.swapped?.length) return no(`${name}:${one?.problem ?? '沒有換值重拍'}`)
  const same = (m, n) => m.length === n.length && m.every((v, i) => v === n[i])
  if (!same(newShot.swapped, oldShot.asis)) return no('這一版換回上一版的內距與說明文字,跟上一版還是不同:變的不只這兩樣')
  if (!same(oldShot.swapped, newShot.asis)) return no('上一版換成這一版的內距與說明文字,跟這一版還是不同:變的不只這兩樣')
  if (newShot.steady !== true) return no(newShot.steady ?? '沒有量元件有沒有被排版連帶改到')
  for (const [name, one] of [['這一版', oldShot], ['上一版', newShot]]) if (one.legible !== true) return no(`${name}的畫面:${one.legible ?? '沒有量說明文字有沒有被蓋到'}`)
  if (!same(oldShot.touched ?? [], newShot.touched ?? [])) return no('元件跟說明文字疊在一起,兩版疊得不一樣')
  return newShot.units?.length ? { proven: true, swapped: true, blocks: newShot.units, captions: null } : no('圖裡看不到任何範例或色樣')
}
