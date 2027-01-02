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

// ── 換回上一版的值再拍(BL-1038)─────────────────────────────────────────────────────────────────
// 說明表格的內距、說明文字一變,裡面的元件就左右上下換地方,整張圖逐像素比證不出來。這裡不去認「哪一種樣子算變了」,反過來只准許兩樣東西變:
// 說明表格格子的內距(文件樣式自己的那一份)、說明文字的字。把這一版的這兩樣換成上一版的值,整頁重拍,要跟上一版逐像素相同;上一版換成這一版的值,也要跟這一版相同。
// 別的東西差一點(字色、斜體、底線、圓點、透明度、色樣、元件、線)兩張就不同,不必知道它是什麼;漏列一樣准許變的,結果只是多問。
// 剩下一件事:內距與字變了之後,元件有沒有被排版連帶改到(擠窄、換行、被切、被蓋)。同一頁換值前後,拿掉元件時圖上少掉的那些點要一模一樣。
// 元件之間也看:緊接著的兩塊、浮層跟元件要移得一樣多。位置隨視窗固定的浮層(多數選單、對話框)搬不動、拍不到同一個位置,照原路問。

/** 准許換的字:文字、數字、標點。圖形字(色塊、表情)可能是拿字當樣本,不在內。 */
const PLAIN_WORDS = /^[\p{L}\p{M}\p{N}\p{P}\p{Z}\p{Sc}\s+<=>|~^`$×÷±→←↑↓≤≥≠≈]*$/u

/** 這一張值不值得換值重拍;值得 → { old: { pads, words }, new: { pads, words } }(換值要用的兩份);不值得 → { reason }。 */
export function swapEntry(oldMeasure, newMeasure) {
  const [a, b] = [oldMeasure?.sheet, newMeasure?.sheet]
  if (!a || !b || !(oldMeasure.docText > 0) || !(newMeasure.docText > 0)) return { reason: '說明文字沒有都用文件樣式' }
  if (a.pads.length !== b.pads.length || a.words.length !== b.words.length) return { reason: `說明表格的格數或說明文字的段數不同(${a.pads.length} → ${b.pads.length} 格、${a.words.length} → ${b.words.length} 段)` }
  const moved = a.pads.map((pad, i) => i).filter((i) => a.pads[i].join() !== b.pads[i].join())
  if (moved.some((i) => !a.own[i] || !b.own[i])) return { reason: '有一格的內距是頁面另外寫的,不是文件樣式的' }
  const said = a.words.map((word, i) => i).filter((i) => a.words[i] !== b.words[i])
  if (said.some((i) => !PLAIN_WORDS.test(a.words[i]) || !PLAIN_WORDS.test(b.words[i]))) return { reason: '換掉的字裡有圖形字,可能是拿字當樣本' }
  if (!moved.length && !said.length) return { reason: '內距與說明文字都一樣,變的是別的東西' }
  const kept = examplesKept(oldMeasure, newMeasure)
  if (kept.kept !== true) return { reason: `元件的骨架也要一樣,但是${kept.detail}` }
  return { old: { pads: a.pads, words: a.words }, new: { pads: b.pads, words: b.words } }
}

/** 頁面裡跑:分出說明排版與其餘的東西,準備好換值、搬頁、拿掉元件三個動作。回 { tall } 或 { problem }。 */
const SWAP_SETUP = ({ pads, words, changed }) => {
  const { docEls, hidden, isPainted, SKIP, cells, words: nodes, SIDES, byDoc, foreign, outside, unclip, stillCuts, DETAILS_OPEN } = window.__examplePage
  const page = document.documentElement
  if (cells.length !== pads.length || nodes.length !== words.length) return { problem: '再開一次,格數或字的段數跟量的時候不同' }
  if (getComputedStyle(document.body).position !== 'static') return { problem: '頁面本身已經定位' }
  if (page.scrollWidth > page.clientWidth) return { problem: '頁面比畫面寬,看不全' }
  const inSheet = new Set([...document.querySelectorAll('.document-table')].flatMap((table) => [table, ...table.querySelectorAll(':scope > :is(thead, tbody, tfoot, colgroup, caption), :scope > * > :is(tr, col), :scope > * > tr > :is(th, td)')]))
  const memo = new Map()
  const holds = (el) => { if (!memo.has(el)) memo.set(el, docEls.has(el) || inSheet.has(el) || [...el.children].some((child) => holds(child))); return memo.get(el) }
  // 元件 = 裡面沒有說明文字、也不是說明表格本身的最大一塊(色樣也算);殼 = 包著說明文字的其餘元素
  const things = []
  const shells = []
  const content = (el) => ['::before', '::after'].some((which) => !['none', 'normal'].includes(getComputedStyle(el, which).content))
  const tableFrame = (el) => Boolean(el.closest('.document-table-frame') && el.querySelector('.document-table')) // 說明表格自己的捲動框
  let problem = null
  const walk = (el) => {
    if (SKIP.has(el.tagName) || hidden(el)) return
    if (!holds(el)) { things.push(el); return }
    if (!docEls.has(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) problem ??= `有認不出是不是說明文字的字(「${[...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim()).data.trim().slice(0, 20)}」)`
    if (!docEls.has(el) && !inSheet.has(el) && el !== document.body && ((isPainted(el) && !byDoc(el)) || content(el) || (foreign(el) && !tableFrame(el)))) shells.push(el)
    if (inSheet.has(el) && content(el)) problem ??= '說明表格另外畫了裝飾'
    for (const child of el.children) walk(child)
  }
  for (const child of document.body.children) walk(child)
  if (problem) return { problem }
  const rectOf = (el) => { const all = [el, ...el.querySelectorAll('*')].filter((n) => !hidden(n)).map((n) => n.getBoundingClientRect()).filter((b) => b.width > 1 && b.height > 1); return all.length ? [Math.min(...all.map((b) => b.left)), Math.min(...all.map((b) => b.top)), Math.max(...all.map((b) => b.right)), Math.max(...all.map((b) => b.bottom))] : null }
  const seen = things.filter(rectOf)
  const cellOf = (el) => cells.findLast((cell) => cell.contains(el)) ?? null
  // 同一格裡的幾塊當成一整塊:彼此的距離也不准變
  const units = [...Map.groupBy(seen, (el) => cellOf(el) ?? el)].map(([home, els]) => ({ cell: cells.includes(home) ? home : null, els }))
  // 要移一樣多的:緊接著、中間沒有說明文字的兩塊;浮層(掛在頁面內容外面)跟每一塊 —— 認不出它是誰觸發的,所以全部要一樣
  const story = document.querySelector('#storybook-root')
  const nextSeen = (el) => { for (let next = el.nextElementSibling; next && !holds(next); next = next.nextElementSibling) if (seen.includes(next)) return next; return null }
  const loose = units.map(({ cell, els }) => (cell ? null : els[0]))
  const ties = loose.flatMap((el, i) => (!el ? [] : story?.contains(el) ? [[i, loose.indexOf(nextSeen(el))]] : units.map((one, k) => [i, k]))).filter(([i, k]) => k >= 0 && k !== i)
  // 換了字的那一格裡有色樣(不是元件、是頁面自己畫的)→ 字就是色樣的名字,不准換
  const owned = (el) => byDoc(el) || el.closest('.document-table')
  for (const i of changed) { const cell = cellOf(nodes[i].parentElement); if (cell && seen.some((el) => cell.contains(el) && isPainted(el) && !el.textContent.trim() && !el.matches('button, input, [role]') && owned(el))) return { problem: `色樣旁邊的字換了(「${nodes[i].data.trim().slice(0, 20)}」)` } }
  // 換了字的那一段包在元件裡、或包在範例自己畫的外框裡(不是鋪滿整頁的底色)→ 那是示範用的字,不是說明
  const backdrop = (el) => { const b = el.getBoundingClientRect(); return b.left === 0 && b.top === 0 && b.width === page.clientWidth }
  for (const i of changed) if (shells.some((el) => el.contains(nodes[i]) && !backdrop(el))) return { problem: `元件或範例外框裡的字換了(「${nodes[i].data.trim().slice(0, 20)}」)` }
  const lineRects = (node) => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()].filter((b) => b.width > 1 && b.height > 1) }
  const outer = [...document.querySelectorAll('.document-table')].filter((table) => !table.parentElement.closest('.document-table'))
  const facts = () => units.map(({ cell, els }) => {
    const all = els.map(rectOf).filter(Boolean)
    const box = all.length ? [Math.min(...all.map((b) => b[0])), Math.min(...all.map((b) => b[1])), Math.max(...all.map((b) => b[2])), Math.max(...all.map((b) => b[3]))] : null
    // 跟元件同一行的說明文字:離元件多遠
    const beside = cell && box ? nodes.flatMap((node, i) => (cell.contains(node) && !changed.includes(i) ? lineRects(node).filter((b) => all.some((r) => b.top < r[3] && b.bottom > r[1])).map((b) => [i, b.left - box[0], b.top - box[1]]) : [])) : []
    return { box, beside, table: cell ? outer.findIndex((table) => table.contains(cell)) : -2 }
  })
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  for (const el of seen) for (const n of [el, ...el.querySelectorAll('*')]) n.setAttribute('data-swap-thing', '')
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
    look: ({ bare = false, by = [0, 0] }) => { show(bare); document.body.style.left = `${by[0]}px`; document.body.style.top = `${by[1]}px`; return facts().map((one) => one.box) },
    facts: () => ({ units: facts(), ties, tables: outer.map((table) => { const b = table.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom] }), shells: shells.map((el) => { const b = el.getBoundingClientRect(); return [b.width, backdrop(el) ? 0 : b.height] }) }), // 鋪滿整頁的底色跟著頁高走,不算外框
    lines: () => nodes.flatMap(lineRects).map((b) => [b.left, b.top, b.width, b.height]),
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
      cells.forEach((cell, i) => SIDES.forEach((name, k) => cell.style.setProperty(name, pads[i][k], 'important')))
      nodes.forEach((node, i) => { if (node.data !== words[i]) node.data = words[i] })
      return Math.max(...[...document.body.children].map((el) => el.getBoundingClientRect().bottom + scrollY))
    },
  }
  return { tall }
}

const rgbaHash = (png) => createHash('sha256').update(`${png.width}x${png.height}|`).update(png.data).digest('hex')

/** 拿掉元件前後不一樣的那些點,分給最近的那一塊:unit → { ink: 相對位置與顏色…, reach: 最遠畫到框外幾像素 }。boxes = 每一塊的框(null = 看不見)。 */
function inkOf(withThings, bare, boxes, clip = null) {
  const origin = boxes.map((box) => box && [Math.floor(box[0] + 1 / 128), Math.floor(box[1] + 1 / 128)])
  const found = boxes.map(() => [])
  const reach = boxes.map(() => 0)
  const { width } = withThings
  for (let i = 0; i < width * withThings.height; i++) {
    const colour = withThings.data.readUInt32BE(i * 4)
    if (colour === bare.data.readUInt32BE(i * 4)) continue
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
    found[best].push(`${x - origin[best][0]},${y - origin[best][1]},${colour}`)
  }
  return found.map((one, n) => ({ ink: one.join(' '), reach: reach[n] }))
}

/**
 * 一張圖、一邊:原樣整頁拍、換成另一版的值再整頁拍。entry = swapEntry 的回傳;side = 'old' | 'new'。這一頁之後不能再用。
 * 回 { asis: [sha], swapped: [sha], steady | legible: true | 原因 } 或 { problem }。元件有沒有被連帶改到(steady)由這一版那一頁量;
 * 說明文字有沒有被元件蓋到、被外層切到(legible)由上一版那一頁換成這一版的值之後量 —— 逐像素相同時它就是這一版的畫面。
 */
export async function shootSwapped(page, entry, side, { docChunks, settle }) {
  const other = entry[side === 'old' ? 'new' : 'old']
  const mine = entry[side]
  const changed = mine.words.map((word, i) => i).filter((i) => mine.words[i] !== other.words[i])
  await page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks, expose: true })
  const ready = await page.evaluate(SWAP_SETUP, { ...other, changed })
  if (ready.problem) return ready
  const { width, height } = page.viewportSize()
  const shot = async (how = {}, clip = null) => { const boxes = await page.evaluate((one) => window.__swap.look(one), how); return { png: PNG.sync.read(await page.screenshot(clip ? { clip } : {})), boxes } }
  const whole = async (tall) => { const all = []; for (let top = 0; top < tall; top += height) all.push((await shot({ by: [0, -top] })).png); return all }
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
  if (side === 'old') return { ...result, legible: await legibleOf(Math.max(tall, 1)) }
  if (typeof real === 'string') return { ...result, steady: real }
  await page.evaluate(() => { window.__swap.look({}) })
  const after = await page.evaluate(() => window.__swap.facts())
  return { ...result, units: facts.units.filter(({ box }) => box).map(({ box: [x, y, right, bottom] }) => ({ x, y, w: right - x, h: bottom - y })), steady: await steadyOf() }

  async function legibleOf(tall) {
    const lines = await page.evaluate(() => { window.__swap.look({}); return window.__swap.lines() })
    const covered = (a, b, top) => lines.some(([x, y, w, h]) => y - top < height && y - top + h > 0 && !sameLine(a, b, [x, y - top, w, h].map(Math.round)))
    const before = []
    for (let top = 0; top < tall; top += height) {
      const [a, b] = [await shot({ by: [0, -top] }), await shot({ by: [0, -top], bare: true })]
      if (covered(a.png, b.png, top)) return '元件跟說明文字疊在一起'
      before.push(b.png)
    }
    await page.evaluate(() => { window.__swap.look({}) })
    if (!await page.evaluate(() => window.__swap.unclip())) return '外層的裁切拿掉之後字會動、或拿不掉,看不出有沒有切到'
    for (const [n, png] of before.entries()) if (covered(png, (await shot({ by: [0, -n * height], bare: true })).png, n * height)) return '說明文字被外層切掉一截'
    return true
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
      const [a, b] = [await shot({ by: [by[0], by[1] - top] }, clip), await shot({ by: [by[0], by[1] - top], bare: true }, clip)]
      if (list.some((i) => !near(a.boxes[i][0], boxes[i][0] + by[0]) || !near(a.boxes[i][1], boxes[i][1] + by[1] - top))) return '元件不跟著頁面搬,拍不到同一個位置'
      const found = inkOf(a.png, b.png, a.boxes, clip)
      for (const i of list) ink.set(i, found[i])
    }
    return ink
  }

  /** 換值前後元件有沒有被排版連帶改到:沒有 → true。 */
  async function steadyOf() {
    const same = (m, n) => m.length === n.length && m.every((v, i) => near(v, n[i]))
    if (facts.shells.some((one, i) => !same(one, after.shells[i]))) return '範例自己畫的外框大小跟著變了'
    const size = (b) => b && [b[2] - b[0], b[3] - b[1]]
    for (const [i, { box, beside }] of facts.units.entries()) {
      const now = after.units[i]
      if (!box !== !now.box || (box && !same(size(box), size(now.box)))) return `第 ${i + 1} 塊元件的大小或排法跟著內距或字變了`
      if (beside.length !== now.beside.length || beside.some((one, k) => !same(one, now.beside[k]))) return `第 ${i + 1} 塊元件旁邊的字離它的距離變了`
    }
    const shift = (i) => [0, 1].map((axis) => (facts.units[i].box && after.units[i].box ? after.units[i].box[axis] - facts.units[i].box[axis] : 0))
    if (facts.ties.some(([i, k]) => facts.units[i].box && facts.units[k].box && !same(shift(i), shift(k)))) return '緊接著的兩塊元件距離變了,或浮層跟觸發它的元件移得不一樣多'
    // 左右上下的順序:同一張表裡的兩塊、表外的兩塊,以及整張表跟別張表或表外的那一塊
    const beyond = (m, n) => [m[2] <= n[0], n[2] <= m[0], m[3] <= n[1], n[3] <= m[1]].join()
    const spots = (one) => [...one.units.map(({ box, table }) => ({ box, group: table })), ...one.tables.map((box) => ({ box, group: -1 }))]
    const [was, now] = [spots(facts), spots(after)]
    for (let i = 0; i < was.length; i++) for (let j = 0; j < i; j++) if (was[i].group === was[j].group && was[i].box && was[j].box && beyond(was[i].box, was[j].box) !== beyond(now[i].box, now[j].box)) return '有兩塊元件(或兩張表)的左右或上下順序變了'
    // 先只挪到同一個小數位置(很多塊挪得一樣多,一次拍完);這樣還不同的再搬到完全同一個位置 —— 瀏覽器分塊畫圖,整數位置不同時圓角偶爾也會差一點
    let left = facts.units.map((one, i) => i).filter((i) => facts.units[i].box)
    for (const exact of [false, true]) {
      const moves = Map.groupBy(left, (i) => [0, 1].map((axis) => { const d = facts.units[i].box[axis] - after.units[i].box[axis]; return Math.round((exact ? d : d - Math.round(d)) * 64) }).join())
      left = []
      for (const [key, group] of moves) {
        const ink = await drawn(after.units.map((one) => one.box), key.split(',').map((v) => v / 64), group, exact ? Math.max(...group.map((i) => real.get(i).reach)) : null)
        if (typeof ink === 'string') return ink
        for (const i of group) if (ink.get(i).ink !== real.get(i).ink) left.push(i)
        if (exact && left.length) return `第 ${left[0] + 1} 塊元件跟著內距或字變了之後,畫出來不一樣(被切、被蓋,或排法變了)`
      }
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
  if (oldShot.legible !== true) return no(oldShot.legible ?? '沒有量說明文字有沒有被蓋到')
  if (newShot.steady !== true) return no(newShot.steady ?? '沒有量元件有沒有被排版連帶改到')
  return newShot.units?.length ? { proven: true, swapped: true, blocks: newShot.units, captions: null } : no('圖裡看不到任何範例或色樣')
}
