// text-fit.mjs — 字有沒有被切掉、有沒有畫出框外(瀏覽器裡量;產品的 audit:a11y 讀這一份)
//
// 只看兩件事,而且量的是畫面本身,不看 class 名:
//   text-cut    單行文字被切掉(有沒有省略號都算),滑過去也看不到全文。
//   text-spill  文字畫到自己那個框(有框線、底色或陰影)外面,或畫出頁面右緣,又沒有可以捲的容器。
//
// 「看不看得到全文」用真的滑鼠移上去判:移上去之後,畫面上這段字多出現一次 = 有全文(DS 元件自帶的提示、產品自己的提示都算);
// 原生 title 帶全文也算。不看元件名、不看 data-state —— 提示掛了卻打不開(BL-816 的錯)一樣要紅。
// 長相相同的元素(同標籤、同 class、同父層 class)只滑一個當代表:一張表 200 列不滑 200 次。
// 每一筆帶 cell(這段字在哪一格):清單裡有幾列被切,跟著那台電腦的字型寬窄變(同一份頁面,Inter 58 列、DejaVu Sans 66 列),
// 哪幾格會被切不變。登記欠債的一方用 cell 認,不用列數。寫法相同的列是同一格:一份清單的每一列、同一頁另一份寫法相同的清單都是
// (同一個原因、同一個修法);寫法不同的清單、同一列的另一行字、表格的另一欄是另一格。
//
// 不判(每一條都有對照樣本,scripts/tests/test-audit-consumer-a11y.mjs --text-fit):
//   兩行以上的 line-clamp(truncated-text.spec.md「何時不用」)、能捲得到的、整段都在可見範圍外的(輪播下一張、收起的側欄)、
//   放不下就換到看不見的下一行、整個不寫的(行事曆事件的時間;固定高度把整行裁光的不是換行,照判)、
//   讀屏專用的 1px 文字、aria-hidden / inert 裡的、旋轉或位移中的、絕對定位的小標、可編輯的內容、SVG 文字、
//   被整片遮罩蓋住的(用網址直接打開對話框時底下那一頁:滑鼠到不了,要量就把那一頁自己列進清單)。

const CUT_SPEC = 'packages/design-system/src/components/Tooltip/tooltip.spec.md'
const SPILL_SPEC = 'packages/design-system/src/components/DescriptionList/description-list.spec.md'

export const TEXT_FIT_RULES = Object.freeze({
  'text-cut': Object.freeze({ text: '截斷文字 → 用 tooltip 顯示完整內容', spec: CUT_SPEC }),
  'text-spill': Object.freeze({ text: '讓 URL / ID 等無空白長字串能斷行,避免撐破單列', spec: SPILL_SPEC }),
})

/** 滑過後等全文出現的上限;DS 提示停 0.5 秒才開,卡片型再久一點 */
const HOVER_LIMIT_MS = 1500

/**
 * 在頁面裡執行。必須自足,不引用外部變數。回 { found, clips }:
 * found = 每個有問題的元素(還沒判有沒有全文);clips = 換一套較寬的字型就會被某個框切掉或撐破那個框的每一格,不管這次放不放得下:
 * 只排一行的字都算;會換行的,要那一塊比框寬,或裡面有一段斷不開的字已經快跟框一樣寬。
 */
function collectTextFit() {
  const EDGE = 1.5 // 次像素與字距尾巴
  const MIN_VISIBLE = 8 // 看得到的部分比一個字還窄 = 收起來了,不是切掉
  const FONT_SPREAD = 1.25 // 換一套字型,一般的字最寬是最窄的 1.2 倍以內,全是窄字母的才到 1.25(Inter、DejaVu Sans、文泉驛、Liberation Sans 實測)
  const styles = new Map()
  const styleOf = (el) => styles.get(el) ?? (styles.set(el, getComputedStyle(el)), styles.get(el))
  const alpha = (color) => {
    if (color === 'transparent') return 0
    const parts = color.match(/[\d.]+%?/g)
    return color.includes('/') || /^rgba|^hsla/.test(color) ? parseFloat(parts.at(-1)) : 1
  }
  const paintedBackground = (el) => {
    for (let node = el; node; node = node.parentElement) if (alpha(styleOf(node).backgroundColor) > 0) return styleOf(node).backgroundColor
    return 'none'
  }
  // 讀者看得出這個元素的邊在哪裡:框線、陰影,或和外面不同的底色
  const hasEdge = (el) => {
    const style = styleOf(el)
    if (style.boxShadow !== 'none') return true
    if (parseFloat(style.borderRightWidth) > 0 && style.borderRightStyle !== 'none' && alpha(style.borderRightColor) > 0) return true
    return alpha(style.backgroundColor) > 0 && el.parentElement !== null && paintedBackground(el.parentElement) !== style.backgroundColor
  }
  const hidden = (el) => {
    if (el.closest('[aria-hidden="true"], [inert], [contenteditable=""], [contenteditable="true"], svg')) return true
    for (let node = el; node; node = node.parentElement) if (parseFloat(styleOf(node).opacity) === 0) return true
    return styleOf(el).visibility !== 'visible'
  }
  const blockOf = (el) => {
    let node = el
    while (node.parentElement && ['inline', 'contents'].includes(styleOf(node).display)) node = node.parentElement
    return node
  }
  const clientBox = (el) => {
    const box = el.getBoundingClientRect()
    const left = box.left + el.clientLeft
    const top = box.top + el.clientTop
    return { left, right: left + el.clientWidth, top, bottom: top + el.clientHeight }
  }
  const inlineLimits = (el) => el === document.documentElement || el === document.body
  // 位移、旋轉、絕對定位:再往外的框不一定裁得到它
  const detached = (style) => style.transform !== 'none' || style.translate !== 'none' || style.rotate !== 'none' || ['absolute', 'fixed'].includes(style.position)
  // 從 start 往外(到 end 為止,沒給就到底)的框看,一行字上下露出超過 1px 才算畫在畫面上;往下捲得到的也算
  const drawnFrom = (start, end) => {
    let top = -Infinity
    let bottom = Infinity
    for (let node = start; node && !inlineLimits(node); node = node.parentElement) {
      const style = styleOf(node)
      if (/auto|scroll/.test(style.overflowY)) break
      if (/hidden|clip/.test(style.overflowY)) {
        const box = clientBox(node)
        top = Math.max(top, box.top)
        bottom = Math.min(bottom, box.bottom)
      }
      if (node === end || detached(style)) break
    }
    return (rect) => Math.min(rect.bottom, bottom) - Math.max(rect.top, top) > 1
  }
  const showsText = (el) => [...byBlock].some(([other, parts]) => el.contains(other) && parts.some((part) => part.rects.some(drawnFrom(other))))
  // 一列只放一段字時,再寬也留在第一行;作者在前面放一個零寬的 ::before 佔住第一行,放不下才換得下去(行事曆 1 小時以上的事件)
  const firstLineHeld = (row, node) => node === row.firstElementChild && parseFloat(getComputedStyle(row, '::before').width) === 0
  // 整段都沒畫出來:是不是放不下、換到看不見的下一行(整個不寫)。從自己到裁掉它的那個框之間有一層會換行,而且
  // 那一層還有別的字看得到,或那一層自己就是裁掉它的框、第一行是零寬的 ::before 佔住的、旁邊那幾列還有字看得到
  const leftOut = (block, rects) => {
    for (let node = block; rects.some(drawnFrom(block, node)) && !detached(styleOf(node)); node = node.parentElement) {
      const row = node.parentElement
      const { display, flexWrap } = styleOf(row)
      const flexes = display.endsWith('flex')
      if (flexes ? flexWrap === 'nowrap' : !styleOf(node).display.startsWith('inline')) continue
      if (showsText(row)) return true
      if (flexes && firstLineHeld(row, node) && !rects.some(drawnFrom(block, row)) && showsText(row.parentElement)) return true
    }
    return false
  }
  const isOneLine = (style) => ['nowrap', 'pre'].includes(style.whiteSpace)
  const cls = (el) => (typeof el?.className === 'string' ? el.className : '')
  // 哪一格 = 往外每一層的 role(沒有就用標籤)+ 外層的 class + 同一層的第幾種字 + 表格的哪一欄 + 排一行還是會換行 + 切它的框在往外第幾層。
  // 自己的 class 只用來分同一層的第幾種(標題、期限、期限 = 第 0 種、第 1 種、第 1 種);每列各包一層時,已讀、未讀、選取不會變成另一格。
  const whereOf = (block) => {
    const path = []
    for (let node = block; node && node !== document.body; node = node.parentElement) path.push(node.getAttribute('role') ?? node.localName)
    const parent = block.parentElement
    const alike = [...parent.children].filter((el) => el.localName === block.localName && el.textContent.trim())
    const place = alike.findIndex((el) => cls(el) === cls(block))
    const tableCell = block.closest('[data-column-id], [role="cell"], [role="gridcell"], td')
    const column = tableCell ? tableCell.dataset.columnId ?? [...tableCell.parentElement.children].indexOf(tableCell) : ''
    return [path.join('<'), cls(parent), place, column]
  }

  const pageRight = document.documentElement.clientWidth
  const range = document.createRange()
  // 最長的那一段斷不開的字(編號、網址)有多寬,在連字號斷成幾行的看最寬的那一行;樣式讓它隨處可斷 = 0
  const wordWidth = (node, style) => {
    if (style.overflowWrap !== 'normal' || /break-(all|word)/.test(style.wordBreak)) return 0
    const word = (node.data.match(/[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]+/g) ?? []).reduce((a, b) => (b.length > a.length ? b : a), '')
    if (!word) return 0
    range.setStart(node, node.data.indexOf(word))
    range.setEnd(node, node.data.indexOf(word) + word.length)
    return Math.max(...[...range.getClientRects()].map((rect) => rect.width), 0)
  }
  const byBlock = new Map()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.data
    const start = text.search(/\S/)
    if (start < 0 || !node.parentElement || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'OPTION'].includes(node.parentElement.tagName)) continue
    range.setStart(node, start)
    range.setEnd(node, text.trimEnd().length)
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0)
    if (!rects.length || hidden(node.parentElement)) continue
    const block = blockOf(node.parentElement)
    const entry = byBlock.get(block) ?? byBlock.set(block, []).get(block)
    const style = styleOf(node.parentElement)
    entry.push({ text, rects, nowrap: isOneLine(style), word: wordWidth(node, style) })
  }

  const found = []
  const clips = new Map()
  for (const [block, all] of byBlock) {
    const lines = all.flatMap((part) => part.rects)
    const drawn = drawnFrom(block)
    // 換到看不見的下一行的不判:同一段還有別行看得到,或整段就是放不下、不寫的那一個
    const wrappedAway = !lines.every(drawn) && (lines.some(drawn) ? !isOneLine(styleOf(block)) : leftOut(block, lines))
    const parts = wrappedAway ? all.map((part) => ({ ...part, rects: part.rects.filter(drawn) })) : all
    const rects = parts.flatMap((part) => part.rects)
    const left = Math.min(...rects.map((rect) => rect.left))
    const right = Math.max(...rects.map((rect) => rect.right))
    const own = block.getBoundingClientRect()
    const ownClient = clientBox(block)
    // 字超出自己那一塊,或這一塊自己就比外面的框還寬(flex 子項被長字撐開)才算;排在後面、整塊被推出去的不算
    const outgrows = right > ownClient.right + EDGE || left < ownClient.left - EDGE
    // 只留被切掉的那幾段字:同一行放得下的部分(事件的時間、圖示旁的小標)不要求提示再說一次
    let where
    const cellAt = (depth) => JSON.stringify([...(where ??= whereOf(block)), oneLine ? 'line' : 'wrap', depth])
    const add = (kind, owner, box, depth) => {
      const over = parts.filter((part) => part.rects.some((rect) => rect.right > box.right + EDGE || rect.left < box.left - EDGE))
      const cut = over.length ? over : parts
      const text = cut.map((part) => part.text).join('')
      const visible = Math.min(right, box.right) - Math.max(left, box.left)
      if (visible < MIN_VISIBLE) return
      found.push({ kind, block, owner, cell: cellAt(depth), text: text.replace(/\s+/g, ' ').trim(), shown: cut.some((part) => part.rects.some(drawn)) ? Math.round(visible) : 0, full: Math.round(right - left) })
    }
    const clamp = styleOf(block).webkitLineClamp
    const oneLine = clamp === '1' || parts.some((part) => part.nowrap)
    const word = Math.max(...all.map((part) => part.word))
    const wordEnd = ownClient.left + parseFloat(styleOf(block).paddingLeft) + FONT_SPREAD * word
    const mayClip = (kind, depth, box) => {
      if (oneLine || own.width > box.right - box.left + EDGE || (word && wordEnd > box.right)) clips.set(`${kind} ${cellAt(depth)}`, { id: kind, cell: cellAt(depth) })
    }
    if (clamp === '1') mayClip('text-cut', 0, ownClient)
    if (clamp === '1' && block.scrollHeight > block.clientHeight + EDGE) { add('text-cut', block, ownClient, 0); continue }
    if (clamp !== 'none' && clamp !== '1') continue
    let settled = false
    let framed = false // 撐破只跟最近的那個框比:字在自己的框裡、框本身跨出去(行事曆的跨日長條)不算
    let depth = 0
    for (let node = block; node && !settled; node = node.parentElement, depth += 1) {
      if (inlineLimits(node)) break
      const style = styleOf(node)
      const box = clientBox(node)
      const beyond = right > box.right + EDGE || left < box.left - EDGE
      const tooWide = outgrows || own.width > box.right - box.left + EDGE
      if (/auto|scroll/.test(style.overflowX)) settled = true
      else if (/hidden|clip/.test(style.overflowX)) {
        mayClip('text-cut', depth, box)
        if (beyond && tooWide) { add('text-cut', node, box, depth); settled = true }
      } else if (!framed && hasEdge(node)) {
        framed = true
        mayClip('text-spill', depth, box)
        if (beyond && tooWide) { add('text-spill', node, box, depth); settled = true }
      }
      if (detached(style)) settled = true
    }
    if (settled) continue
    const page = { left: 0, right: pageRight }
    mayClip('text-spill', 'page', page)
    if ((outgrows || own.width > pageRight) && right > pageRight + EDGE && left < pageRight - MIN_VISIBLE) add('text-spill', document.body, page, 'page')
  }
  return { found, clips: [...clips.values()] }
}

/**
 * 在頁面裡執行:哪幾筆被整片遮罩蓋住。遮罩 = 固定定位、蓋滿視窗、會攔滑鼠,而且疊在這段字那一層上面。
 * 有的對話框不把背景標成 aria-hidden(跟側邊面板並存的那種),只看標記會把背景的字當成「滑過去沒有全文」。
 * 只認蓋滿視窗的:卡片上鋪一層透明連結、把提示擋掉的,是真的看不到全文,照判。
 * 一層只看一次(層 = 最近的固定定位祖先,沒有就是頁面本身),而且不捲動:捲到才畫的長清單一捲,列就換掉,後面量不到。
 */
function behindBackdrop(found) {
  const layerOf = (el) => {
    for (let node = el; node; node = node.parentElement) if (getComputedStyle(node).position === 'fixed') return node
    return null
  }
  const { clientWidth, clientHeight } = document.documentElement
  const isBackdrop = (el) => {
    if (getComputedStyle(el).position !== 'fixed') return false
    const box = el.getBoundingClientRect()
    return box.left <= 0 && box.top <= 0 && box.right >= clientWidth && box.bottom >= clientHeight
  }
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9]
  const stacks = steps.flatMap((x) => steps.map((y) => document.elementsFromPoint(clientWidth * x, clientHeight * y)))
  const covered = new Map()
  const judge = (layer) => {
    for (const stack of stacks) {
      const backdrop = stack.findIndex((el) => el !== layer && !el.contains(layer) && isBackdrop(el))
      const own = stack.findIndex((el) => layerOf(el) === layer)
      if (backdrop >= 0 && own >= 0) return backdrop < own
    }
    return false
  }
  return found.map(({ block }) => {
    const layer = layerOf(block)
    if (!covered.has(layer)) covered.set(layer, judge(layer))
    return covered.get(layer)
  })
}

/** 在頁面裡執行:這段字在畫面上出現幾次;給了 above = 有沒有比它多(waitForFunction 用)。 */
function pageTextCount({ text, above }) {
  const plain = (value) => value.replace(/\s+/g, '').toLowerCase()
  const count = plain(document.body.innerText).split(plain(text)).length - 1
  return above === undefined ? count : count > above
}

/**
 * 量這一頁現在的寬度。回 { rows, readable, clips }:
 *   rows     每一處問題 [{ id, cell, tag, cls, text, shown, full, ownerTag, ownerCls }];空陣列 = 沒有問題。
 *   readable 有切、但滑過去看得到全文的格子 [{ id, cell }]。
 *   clips    換一套較寬的字型就會被切掉或撐破外框的每一格 [{ id, cell }],不管這次放不放得下。
 * 會移動滑鼠與捲動頁面,所以排在同一頁其他量測之後;結束時滑鼠移回左上角。
 */
export async function measureTextFit(page) {
  const collected = await page.evaluateHandle(collectTextFit)
  const handle = await collected.getProperty('found')
  try {
    const clips = await collected.evaluate((result) => result.clips)
    const rows = await handle.evaluate((found) => found.map(({ kind, block, owner, cell, text, shown, full }) => {
      const cls = (el) => (typeof el?.className === 'string' ? el.className : '')
      return {
        id: kind, cell, tag: block.tagName.toLowerCase(), cls: cls(block), text, shown, full,
        ownerTag: owner.tagName.toLowerCase(), ownerCls: cls(owner),
        look: [block.tagName, cls(block), cls(block.parentElement), block.hasAttribute('data-state')].join('\n'),
        titled: (block.closest('[title]')?.getAttribute('title') ?? '').replace(/\s+/g, '').includes(text.replace(/\s+/g, '')),
      }
    }))
    const covered = await handle.evaluate(behindBackdrop)
    const readable = new Map()
    for (const [index, row] of rows.entries()) {
      if (row.id !== 'text-cut' || row.titled || covered[index] || readable.has(row.look)) continue
      readable.set(row.look, await hoverShowsFullText(page, handle, index, row.text))
    }
    const hasFullText = (row) => row.id === 'text-cut' && (row.titled || readable.get(row.look))
    const seen = rows.filter((row, index) => !covered[index])
    return {
      rows: seen.filter((row) => !hasFullText(row)).map(({ look, titled, ...row }) => row),
      readable: seen.filter(hasFullText).map(({ id, cell }) => ({ id, cell })),
      clips,
    }
  } finally {
    await page.mouse.move(0, 0)
    await handle.dispose()
    await collected.dispose()
  }
}

async function hoverShowsFullText(page, handle, index, text) {
  // 上一個提示收乾淨才開始,否則會把上一個的字算進來
  await page.mouse.move(0, 0)
  await page.waitForFunction(() => !document.querySelector('[role="tooltip"], [data-radix-popper-content-wrapper]'), null, { timeout: HOVER_LIMIT_MS }).catch(ignoreTimeout)
  const point = await handle.evaluate((found, at) => {
    const { block, owner } = found[at]
    block.scrollIntoView({ block: 'center', inline: 'nearest' })
    const a = block.getBoundingClientRect()
    const b = owner.getBoundingClientRect()
    const left = Math.max(a.left, b.left, 0)
    const right = Math.min(a.right, b.right, document.documentElement.clientWidth)
    return { x: (left + right) / 2, y: (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2 }
  }, index)
  const above = await page.evaluate(pageTextCount, { text })
  await page.mouse.move(point.x - 2, point.y)
  await page.mouse.move(point.x, point.y)
  return page.waitForFunction(pageTextCount, { text, above }, { timeout: HOVER_LIMIT_MS, polling: 100 }).then(() => true, ignoreTimeout)
}

function ignoreTimeout(error) {
  if (error?.name !== 'TimeoutError') throw error
  return false
}

export function describeTextFit(row) {
  const shown = row.text.length > 60 ? `${row.text.slice(0, 60)}…` : row.text
  return row.id === 'text-cut'
    ? `「${shown}」只看得到 ${row.shown}px / 全長 ${row.full}px,滑過去也沒有全文。改用 <TruncatedText>,或讓它換行`
    : `「${shown}」長 ${row.full}px,畫到 <${row.ownerTag}> 外面(框內只有 ${row.shown}px)。讓它斷行(break-words / break-all),或改用 <TruncatedText>`
}
