// text-fit.mjs — 字有沒有被切掉、有沒有畫出框外(瀏覽器裡量;產品的 audit:a11y 讀這一份)
//
// 只看兩件事,而且量的是畫面本身,不看 class 名:
//   text-cut    單行文字被切掉(有沒有省略號都算),滑過去也看不到全文。
//   text-spill  文字畫到自己那個框(有框線、底色或陰影)外面,或畫出頁面右緣,又沒有可以捲的容器。
//
// 「看不看得到全文」用真的滑鼠移上去判:移上去之後,畫面上這段字多出現一次 = 有全文(DS 元件自帶的提示、產品自己的提示都算);
// 原生 title 帶全文也算。不看元件名、不看 data-state —— 提示掛了卻打不開(BL-816 的錯)一樣要紅。
// 長相相同的元素(同標籤、同 class、同父層 class)只滑一個當代表:一張表 200 列不滑 200 次。
//
// 不判(每一條都有對照樣本,scripts/tests/test-audit-consumer-a11y.mjs --text-fit):
//   兩行以上的 line-clamp(truncated-text.spec.md「何時不用」)、能捲得到的、整段都在可見範圍外的(輪播下一張、收起的側欄)、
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

/** 在頁面裡執行:回傳每個有問題的元素(還沒判有沒有全文)。必須自足,不引用外部變數。 */
function collectTextFit() {
  const EDGE = 1.5 // 次像素與字距尾巴
  const MIN_VISIBLE = 8 // 看得到的部分比一個字還窄 = 收起來了,不是切掉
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
    return { left: box.left + el.clientLeft, right: box.left + el.clientLeft + el.clientWidth }
  }
  const inlineLimits = (el) => el === document.documentElement || el === document.body

  const pageRight = document.documentElement.clientWidth
  const range = document.createRange()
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
    entry.push({ text, rects })
  }

  const found = []
  for (const [block, parts] of byBlock) {
    const rects = parts.flatMap((part) => part.rects)
    const left = Math.min(...rects.map((rect) => rect.left))
    const right = Math.max(...rects.map((rect) => rect.right))
    const own = block.getBoundingClientRect()
    const ownClient = clientBox(block)
    // 字超出自己那一塊,或這一塊自己就比外面的框還寬(flex 子項被長字撐開)才算;排在後面、整塊被推出去的不算
    const outgrows = right > ownClient.right + EDGE || left < ownClient.left - EDGE
    // 只留被切掉的那幾段字:同一行放得下的部分(事件的時間、圖示旁的小標)不要求提示再說一次
    const add = (kind, owner, box) => {
      const cut = parts.filter((part) => part.rects.some((rect) => rect.right > box.right + EDGE || rect.left < box.left - EDGE))
      const text = (cut.length ? cut : parts).map((part) => part.text).join('')
      const visible = Math.min(right, box.right) - Math.max(left, box.left)
      if (visible < MIN_VISIBLE) return
      found.push({ kind, block, owner, text: text.replace(/\s+/g, ' ').trim(), shown: Math.round(visible), full: Math.round(right - left) })
    }
    const clamp = styleOf(block).webkitLineClamp
    if (clamp === '1' && block.scrollHeight > block.clientHeight + EDGE) { add('text-cut', block, ownClient); continue }
    if (clamp !== 'none' && clamp !== '1') continue
    let settled = false
    let framed = false // 撐破只跟最近的那個框比:字在自己的框裡、框本身跨出去(行事曆的跨日長條)不算
    for (let node = block; node && !settled; node = node.parentElement) {
      if (inlineLimits(node)) break
      const style = styleOf(node)
      const box = clientBox(node)
      const beyond = right > box.right + EDGE || left < box.left - EDGE
      const tooWide = outgrows || own.width > box.right - box.left + EDGE
      if (/auto|scroll/.test(style.overflowX)) settled = true
      else if (/hidden|clip/.test(style.overflowX)) {
        if (beyond && tooWide) { add('text-cut', node, box); settled = true }
      } else if (!framed && hasEdge(node)) {
        framed = true
        if (beyond && tooWide) { add('text-spill', node, box); settled = true }
      }
      if (style.transform !== 'none' || style.translate !== 'none' || style.rotate !== 'none' || ['absolute', 'fixed'].includes(style.position)) settled = true
    }
    if (!settled && (outgrows || own.width > pageRight) && right > pageRight + EDGE && left < pageRight - MIN_VISIBLE) {
      add('text-spill', document.body, { left: 0, right: pageRight })
    }
  }
  return found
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
 * 量這一頁現在的寬度。回 [{ id, tag, cls, text, shown, full, ownerTag, ownerCls }];空陣列 = 沒有問題。
 * 會移動滑鼠與捲動頁面,所以排在同一頁其他量測之後;結束時滑鼠移回左上角。
 */
export async function measureTextFit(page) {
  const handle = await page.evaluateHandle(collectTextFit)
  try {
    const rows = await handle.evaluate((found) => found.map(({ kind, block, owner, text, shown, full }) => {
      const cls = (el) => (typeof el?.className === 'string' ? el.className : '')
      return {
        id: kind, tag: block.tagName.toLowerCase(), cls: cls(block), text, shown, full,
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
    return rows.filter((row, index) => !covered[index] && (row.id !== 'text-cut' || !(row.titled || readable.get(row.look))))
      .map(({ look, titled, ...row }) => row)
  } finally {
    await page.mouse.move(0, 0)
    await handle.dispose()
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
