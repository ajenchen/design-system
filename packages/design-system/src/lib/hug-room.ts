/**
 * @internal — 依內容寬的欄位(`width="hug"`)跟標題、按鈕排在同一橫排時,真的分得到多寬。
 *
 * 不處理的話,瀏覽器照兩邊原本的寬按比例壓:標題有幾百 px,欄位只分到幾十 px,標籤一個都看不到(BL-1270)。
 * 規則同 `patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」:標題先讓,讓到自己寫的 `min-width`,沒寫就讓到 160px;
 * 留了 160 放不下最少的樣子(箭頭與「+N」;只有一個標籤時是截短的那一個)→ 標題繼續往下讓,放得下就停;讓完還不夠,欄位只有剩下的寬,那一排不凸出(BL-1356)。
 * 並排幾個時各自登記要多寬(`claims`)、照同一份算(`takeShare`);有人要的寬變了或走了,叫醒同排的重算。標籤欄位與多人欄位共用。
 *
 * 量法:同一排的這種欄位都先撐到自己要的寬,讓瀏覽器把旁邊的東西縮到底,讀出它們的下限,再把樣式放回去。
 * 答案只看排的寬、旁邊的下限與各欄位要的寬,不看現在收了幾個,所以走到同一個寬的路不同,答案也相同,不會來回跳。
 * 只動欄位自己的外框,不碰旁邊的東西;一排包在另一排裡時,裡面那幾排也撐到裝得下(`takeShare`)。
 */

import { onFontsLoaded } from '@/design-system/lib/font-load'
import { FIT_EPSILON_PX, keepTyping, layoutBorderBox, layoutContentInlineSize, layoutInlineSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'

// 標題沒寫下限時留多寬:action-bar.spec.md「搜尋框 / 標題」
const TITLE_FLOOR_PX = 160
// 箭頭右邊的內距(`--field-px`):擠的時候箭頭可以貼到框線
const ARROW_INSET_PX = 12

const wraps = (el: HTMLElement) => getComputedStyle(el).flexWrap !== 'nowrap'
/** 橫排的 flex 容器 */
export const inRow = (el: HTMLElement | null): boolean => {
  if (!el) return false
  const cs = getComputedStyle(el)
  return cs.display.endsWith('flex') && !cs.flexDirection.startsWith('column')
}

/** 排在同一排裡、佔位的直屬子元素 */
export const inFlow = (row: HTMLElement): HTMLElement[] =>
  (Array.from(row.children) as HTMLElement[]).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute')

/** 暫時加上樣式、讀、放回去 */
export const under = <T,>(row: HTMLElement, css: string, read: () => T): T => {
  const { style } = row, was = style.cssText
  style.cssText += css
  const got = read()
  style.cssText = was
  return got
}
export const SQUEEZED = ';flex:none;width:0;min-width:0'
/** 直接寫在排裡、沒有包元素的字,連它的間隔。畫面上的寬換回版面上的(正在縮放進場時兩個不同) */
export const wordsPx = (row: HTMLElement, gap: number, most = Infinity): number => {
  const range = document.createRange()
  let sum = 0
  for (const node of row.childNodes) if (node.nodeType === 3 && node.textContent!.trim()) {
    range.selectNode(node)
    sum += gap + Math.min(most, range.getBoundingClientRect().width * row.offsetWidth / (row.getBoundingClientRect().width || 1) || 0)
  }
  return sum
}
export const marginPx = (el: HTMLElement): number => layoutOuterInlineSize(el) - layoutBorderBox(el).width
/**
 * 哪個東西自己的寬都沒算到的:外距,與直接寫在排裡的字。`most` = 字最多留多寬,0 = 壓到底(自己折行)。
 * 外距要壓到底才讀:`auto` 的外距平常把空位都吃掉
 */
const loosePx = (row: HTMLElement, gap: number, most: number): number => {
  const margins = () => inFlow(row).reduce((sum, el) => sum + marginPx(el), 0)
  return (margins() && under(row, SQUEEZED, margins)) + (wordsPx(row, gap) && under(row, most ? ';white-space:nowrap' : SQUEEZED, () => wordsPx(row, gap, most || Infinity)))
}

/** 一排包在另一排裡,而且自己多寬由內容決定:它現在的寬 = 現在畫了幾個,不能拿來算放得下幾個(BL-1297)。可以換行的一塊跟標題同排時,撐滿的(`flex-1`)也算:它多寬要看標題 */
const isNestedRow = (row: HTMLElement): boolean => inRow(row.parentElement) && (getComputedStyle(row).flexGrow === '0' || wraps(row))
/** 欄位外面的每一排,由外到裡(最後一個 = 欄位所在的那一排) */
export function rowsAround(frame: Element): HTMLElement[] {
  const rows: HTMLElement[] = []
  for (let row = frame.parentElement; row; row = isNestedRow(row) ? row.parentElement : null) rows.unshift(row)
  return rows
}
/** 分得出多寬:每一排都不換行(可以換行的,放不下就換到下一行),而且包在另一排裡、或同排至少 `count` 個東西 */
export const canShare = (frame: HTMLElement, count = 2): boolean => {
  const rows = rowsAround(frame)
  return inRow(frame.parentElement) && !rows.some(wraps) && !!(rows[1] || inFlow(rows[0])[count - 1])
}

/** 自己的內距與框:再短也縮不掉 */
const ownPx = (el: HTMLElement): number => layoutBorderBox(el).width - layoutContentInlineSize(el)
/** 自己寫了固定寬(行內 px,例:欄位的 `width={60}`)的,最少要的寬不超過它:裡面裝不下也不會變寬 */
const withinWidth = ({ style: { width } }: HTMLElement, px: number): number => (width.endsWith('px') ? Math.min(px, parseFloat(width)) : px)
/** 旁邊那個東西最少留多寬。`titleFloor` = 標題沒寫下限時留多寬 */
const besideFloorPx = (el: HTMLElement, titleFloor: number): number => {
  const cs = getComputedStyle(el)
  // 短標題留它自己的寬。讓它少 1px 以內:看不出來,差這一點就多收一個不值得(0.1.0-beta.167 也是這樣分)。`min(100% - 8px, 50px)` = 別種依內容寬的欄位,箭頭要在框裡(fieldWidthStyle)
  // 旁邊那一小排自己分寬(`flex-1`):照裡面那幾個最少要的寬算,它們現在畫成多寬跟走過的路有關
  return cs.flexShrink === '0' ? layoutBorderBox(el).width : el.style.getPropertyValue('--field-block') ? blockFloorPx(el) : Math.max(ownPx(el), parseFloat(cs.minWidth) || withinWidth(el, Math.max(parseFloat(cs.minWidth.split(',')[1]) || 0, Math.min(titleFloor, inRow(el) && fieldsIn(el)[0] ? needPx(el, titleFloor, (each) => claims.get(each)!.px[0]) : el.scrollWidth + el.offsetWidth - el.clientWidth - 1))))
}

/** 可以換行的一塊最窄多寬 = 裡面最少要最寬的那一個(收成「+N」、只剩箭頭、按鈕) */
const blockFloorPx = (box: HTMLElement): number => Math.max(...inFlow(box).map((el) => besideFloorPx(el, 0))) + ownPx(box)

/**
 * 一個依內容寬的欄位要多寬:`px[0]` = 最少(「+N」與箭頭),`px[c]` = 看得見 c 個時最少多寬(已扣掉 `spare`);`spare` = 擠的時候可以少留的空隙。
 * `own` = 自己的內距與框,再擠也縮不掉。`even` = 頭像:每一個都一樣寬,並排時照多出來的寬平均分;`'text'` = 人員欄位還沒選人,只有提示字,擠到最後那個字也讓。
 */
export interface HugWant { px: number[]; spare: number; own: number; even?: boolean | 'text' }

/**
 * 一排裡的這種欄位各分得到多寬。輸入框完整是前提,不夠的寬由標題讓:
 * `left` = 標題留住下限時一共剩多寬;`most` = 標題讓到底時一共剩多寬(標題自己寫了 `min-width` 的不越過)。
 * 每個先留最少的;連最少的都放不下才用到 `most`,只要到最少的為止,不為了多露幾個再跟標題要。
 * 標題讓到底還不夠:先照比例擠掉大家的空隙(連箭頭右邊的內距;`besideSlack` = 旁邊沒有標籤的欄位一共擠得掉多少),再不夠才照比例縮。
 * 剩下的一次多露一步,給差最少的那一個(有頭像時給目前多拿最少的那一個),放得下的都給完,最後補回少留的空隙。都是標籤時,一個都還沒露的排最前面。
 */
export function splitHugRoom(left: number, most: number, wants: HugWant[], besideSlack: number): number[] {
  const widths = wants.map(({ px }) => px[0]), least = widths.reduce((sum, width) => sum + width, 0)
  if (least > left) {
    // 超過 8 的 `spare` 本身就是右內距;其他的另有 8(頭像 = 箭頭前的間隔,標籤 = 焦點框左右各留的 4),0 = 只有一個人。只有一個標籤的,最後那個字也讓
    const slack = wants.map(({ px, spare, own, even }) => Math.min(px[0] - own, (spare > 8 ? spare : ARROW_INSET_PX + (spare && 8)) + (even === true || px[2] ? 0 : 14))), squeeze = Math.min(1, Math.max(0, least - most) / slack.reduce((sum, each) => sum + each, besideSlack))
    const tight = widths.map((width, i) => width - slack[i] * squeeze)
    const room = Math.max(0, most + besideSlack * squeeze)
    let got = tight
    // 縮到只剩自己的內距與框就不再縮,少掉的由還縮得動的補:不然那一欄把整排撐出去。每一圈至少多認出一個縮不動的,圈數不超過欄位數
    for (const _ of wants) {
      const stuck = wants.map(({ own }, i) => got[i] <= own), left = wants.reduce((sum, { own }, i) => sum - (stuck[i] ? own : 0), room)
      const keep = Math.min(1, Math.max(0, left) / (tight.reduce((sum, width, i) => sum + (stuck[i] ? 0 : width), 0) || 1))
      got = tight.map((width, i) => Math.max(wants[i].own, stuck[i] ? 0 : width * keep))
    }
    return got
  }
  if (!wants[1]) return [left]
  const even = wants.some((want) => want.even)
  let rest = left - least
  const give = (i: number, width: number) => { widths[i] += width; rest -= width }
  /** 還一個標籤都沒露的,右邊少留的空隙先借給差一點的那個(BL-1374) */
  const lend = (k: number) => (wants[k].even || widths[k] > wants[k].px[0] ? 0 : wants[k].spare)
  /** 下一步給誰:[比大小用的寬, 第幾個欄位, 還差多少]。都是標籤時,一個都還沒露的先給:每一欄至少看得到一個 */
  const nextStep = () => wants.flatMap(({ px }, i) => px.map((width) => [(!even && px[2] && widths[i] === px[0] ? 0 : 1e4) + width - (even ? px[0] : widths[i]), i, width - widths[i]]))
    .filter(([, i, cost]) => cost > FIT_EPSILON_PX && cost <= wants.reduce((sum, _, k) => sum + (k === i ? 0 : lend(k)), rest + FIT_EPSILON_PX)).sort((a, b) => a[0] - b[0])[0]
  // 一定停得下來:每一圈把一個欄位加寬到它 `px` 裡更大的一個數、從不改窄,圈數不超過所有 `px` 加起來的個數
  for (let step; (step = nextStep()); ) give(step[1], step[2])
  // 都放不下一步了:補回少留的空隙(借過的照借的扣),再剩的給字還截短著的那一個
  const next = Math.max(0, wants.findIndex(({ px }, i) => !px[2] && widths[i] < px[1] - FIT_EPSILON_PX))
  wants.forEach(({ spare }, i) => give(i, Math.max(-lend(i), Math.min(rest, spare))))
  give(next, rest)
  return widths
}

/** 同一排的欄位各要多寬,互相要知道;要的寬變了就叫醒同排的重算(`refits`) */
const claims = new WeakMap<Element, HugWant>()
const refits = new WeakMap<Element, () => void>()
const hugsIn = (top?: HTMLElement): HTMLElement[] => [...(top?.querySelectorAll<HTMLElement>('.w-fit[data-field-mode]') ?? [])]
/** 最外面那一排裡一起分寬的欄位,不管各包在哪一小排;藏起來的不算 */
const fieldsIn = (top?: HTMLElement): HTMLElement[] =>
  hugsIn(top).filter((el) => claims.has(el) && inFlow(el.parentElement!).includes(el) && rowsAround(el)[0] === top)
/** 一路都是橫排的最外面那一排:自己分寬的那一小排(`flex-1`)外面還有一排,那裡的欄位照這裡登記的寬算。中間隔著直排的(旁邊一大塊表單)互不影響,不算。已經離開頁面的沒有外面 */
const outerRow = (frame: HTMLElement): HTMLElement | undefined => {
  let [top] = rowsAround(frame)
  while (top && inRow(top.parentElement)) top = top.parentElement!
  return top
}
/**
 * 正在叫醒的那一輪:被叫醒的只重算自己,不再叫醒別人。但它自己要的寬也變了(`missed`:字型晚到、同一刻改了好幾個)時,先算的那個用的是舊的寬,
 * 兩個加起來會超過整排 —— 這一輪完再整排走一輪(`last`)。要的寬只看內容,第二輪不會再變;一次改動最多兩輪,一定停得下來
 */
let waking = false, missed = false
const wakeRow = (frame: HTMLElement, self?: boolean, last?: boolean) => {
  missed = waking
  if (!waking) queueMicrotask(() => {
    const top = outerRow(frame)
    waking = true
    try { for (const el of hugsIn(top)) if (claims.has(el) && el.getClientRects()[0] && (self || el !== frame) && outerRow(el) === top) refits.get(el)?.() } finally { waking = false }
    if (missed && !last) wakeRow(frame, true, true)
  })
}
/** 裝著它們的那幾小排是使用端的:寫之前記住它自己的行內值,放掉時還給它 */
const rowShrink = new WeakMap<HTMLElement, string>()
/** 一排連內距與間隔最少佔多寬。一起分寬的欄位照 `got`,沒給 = 0;裝著它們的小排往裡加 */
const needPx = (row: HTMLElement, titleFloor = TITLE_FLOOR_PX, got?: (el: HTMLElement) => number): number => {
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  return inFlow(row).reduce((sum, el) => sum + gap + (claims.has(el) ? got?.(el) ?? 0 : rowShrink.has(el) ? needPx(el, titleFloor, got) : besideFloorPx(el, titleFloor)), loosePx(row, gap, titleFloor) - gap + ownPx(row))
}

/**
 * 欄位直接放在可以換行的一塊裡、那一塊又跟標題同排:那一塊最寬到標題留住 160(短的留它自己的寬;一起分寬的欄位照現在的寬)為止,寫在那一塊上由 `field.css` 取用。
 * 標題先讓到那裡,一行還放不下欄位才收;收到最少還放不下,標題才再往下讓。寫成百分比:整排變寬變窄不必重寫。外面那一排也可以換行 = 最寬一整行。回傳寫了什麼,不是這種排法 = 空字串
 */
export const capWrapped = (field: Element): string => {
  const box = field.parentElement, row = box?.parentElement as HTMLElement
  if (!box) return '' // 直接掛在 ShadowRoot 底下
  const room = (titleFloor: number) => `100% - ${needPx(row, titleFloor, layoutInlineSize) - besideFloorPx(box, titleFloor) - ownPx(row)}px`
  // 排成一欄才量:`flex-1` 的標題在橫排裡會撐滿,量不到它自己的字多寬。不是這種排法(例:窄畫面改直排)就不留
  const css = !wraps(box) || !inRow(row) ? '' : !wraps(row) ? under(row, ';display:grid;justify-items:start', () => `max(min(${blockFloorPx(box)}px, ${room(0)}), ${room(TITLE_FLOOR_PX)})`) : '100%'
  box.style.setProperty('--field-block', css)
  return css
}

/** 登記這個欄位要多寬(`measure`),回傳它分到多寬。只看整排的寬、旁邊的下限與各欄位要的寬,不看現在畫成什麼樣:走到同一個寬的路不同,結果也相同 */
export function takeShare(frame: HTMLElement, measure: () => number[], spare = 0, even?: HugWant['even']): number {
  const [top] = rowsAround(frame), was = claims.get(frame), want = { px: measure().map((width, c) => (c ? width - spare : width)), spare, own: ownPx(frame), even }
  claims.set(frame, want)
  const fields = fieldsIn(top), wants = fields.map((el) => claims.get(el)!), rows = [...new Set(fields.flatMap((el) => rowsAround(el).slice(1)))]
  // 剛打開時,旁邊那一小排的最窄寬要等它自己的欄位掛好才寫(`useRowFloor`):畫出來之前自己也再算一次
  if (`${was?.px}` !== `${want.px}`) wakeRow(frame, !was && !!rows[0])
  // 小排先放開才量:它們常寫 `min-width: 0`,會先被外面的標題壓窄;量完撐到裝得下
  for (const row of rows) {
    if (!rowShrink.has(row)) rowShrink.set(row, row.style.flexShrink)
    row.style.flexShrink = '0'
    row.style.maxInlineSize = ''
  }
  // 旁邊的東西常把字截短在裡面那一層(下拉、包了一層的標題),讀得到的寬跟著大家現在分到多寬變;整排的寬也可能看內容(自動寬的格線、表格):大家先回到完整的寬、由瀏覽器一起縮,全部算完再放回去
  const held = fields.map(({ style }, i) => { const css = style.cssText; style.cssText += `;flex:0 1 auto;width:${Math.max(...wants[i].px)}px;min-inline-size:0;max-inline-size:none`; return css })
  /** 一排的寬最多到哪:最外面的 = 現在的寬,小排 = 使用端自己寫的最寬(px) */
  const maxPx = (row: HTMLElement): number => { const { maxWidth } = getComputedStyle(row); return row === top ? layoutBorderBox(top).width : maxWidth.endsWith('px') ? parseFloat(maxWidth) : Infinity }
  // 由裡到外,每一排在自己的寬裡分給裝著的那幾個:裡面分到的就是外面再分時的上限,最後一次是整排
  const shares = fields.map(() => Infinity), all = [...rows.reverse(), top]
  let left = 0, most = 0
  for (const row of all) if (maxPx(row) < Infinity) {
    const inside = fields.flatMap((el, i) => (row.contains(el) ? i : []))
    left = maxPx(row) - needPx(row)
    most = maxPx(row) - needPx(row, 0)
    splitHugRoom(left, most, inside.map((i) => ({ ...wants[i], px: wants[i].px.map((px) => Math.min(px, shares[i])) })), all.flatMap((each) => row.contains(each) ? inFlow(each) : []).reduce((sum, el) => sum + (el.matches('[data-field-mode]') && !claims.has(el) ? Math.min(ARROW_INSET_PX, besideFloorPx(el, 0) - ownPx(el)) : 0), 0))
      .forEach((px, k) => { shares[inside[k]] = Math.min(shares[inside[k]], px) })
  }
  const used = shares.reduce((sum, share) => sum + share, 0)
  // 分出去的比「標題留住下限」剩的還多 = 標題讓過下限:沒用到的寬,裡外每一排的標題平均留
  const titleFloor = used > left + FIT_EPSILON_PX ? (most - used) / all.length : undefined, got = (el: HTMLElement) => shares[fields.indexOf(el)]
  /** 一排還剩多寬:不比外面那一排剩的多 */
  const freePx = (row: HTMLElement): number => Math.min(row === top ? Infinity : freePx(row.parentElement!), maxPx(row) - needPx(row, titleFloor, got))
  const caps = rows.map((row) => freePx(row) + needPx(row, titleFloor, got))
  held.forEach((css, i) => { fields[i].style.cssText = css })
  rows.forEach((row, i) => { row.style.maxInlineSize = `calc(${caps[i]}px)` }) // 可能是負的:`calc` 收在 0
  return got(frame)
}

/** 填滿寬與固定寬的外框最窄多寬(讓標題讓,不讓那一排凸出:最多到 `--field-room`,跟沒有標籤的欄位同一個上限;固定寬不超過它自己寫的寬)。寫成變數由外框的 class 取用,使用端自己的 `min-w-*` 照樣勝過它(BL-1297) */
export const setFillFloor = (frame: HTMLElement, px: number): void => {
  frame.style.setProperty('--field-min', `min(var(--field-room), ${withinWidth(frame, px)}px)`)
  frame.dispatchEvent(new Event('field-min')) // 包著它的那一排跟著重算(`lib/row-floor.ts`):只換了最窄寬,沒有誰的大小會變
}

/** 不再跟同排分寬:清掉登記,裡面那幾排還原,叫醒同排的 */
export function dropShare(frame: HTMLElement): void {
  if (!claims.delete(frame)) return
  wakeRow(frame)
  for (const row of rowsAround(frame)) if (rowShrink.has(row)) {
    row.style.flexShrink = rowShrink.get(row)!
    row.style.maxInlineSize = ''
    rowShrink.delete(row)
  }
}

const clearRoom = ({ style }: HTMLElement) => { style.flexShrink = style.maxInlineSize = ''; style.removeProperty('--field-min') }
/** 拿掉 `takeHugRoom` 寫在外框上的寬 */
export function dropHugRoom(frame: HTMLElement): void {
  clearRoom(frame)
  dropShare(frame)
}

/** 標籤欄位分得到多寬,寫在外框上(寫 `max-inline-size`:使用端寫在 `style` 上的 `max-width` 不會被清掉)。`tagsPx` = 看得見 0、1、2… 個標籤時各多寬,在外框撐到最寬那一刻量;只有一個標籤時不給:它不收成「+N」,字縮到剩一個字寬。回傳有沒有分 */
export const takeHugRoom = (...args: Parameters<typeof takeRoom>): boolean => keepTyping(() => takeRoom(...args))
function takeRoom(frame: HTMLElement, tagsPx?: () => number[], spare = 0): boolean {
  const { style } = frame
  clearRoom(frame)
  let full = 0
  const measure = () => {
    const was = style.cssText
    // 使用端自己寫的最小、最大寬照樣作用;自己帶的 `max-width: 100%` 不算:要多寬只看內容,不看這一排現在多寬
    style.cssText += `;flex:none;width:max-content${getComputedStyle(frame).maxWidth === '100%' ? ';max-inline-size:none' : ''}`
    full = layoutBorderBox(frame).width
    const text = frame.querySelector('[data-tag-text]')
    const px = tagsPx?.().map((width) => Math.min(full, width)) ?? [full - Math.max(0, text ? layoutContentInlineSize(text) - parseFloat(getComputedStyle(text).fontSize) : 0), full]
    style.cssText = was
    return px
  }
  const hug = frame.classList.contains('w-fit')
  if (!canShare(frame)) {
    dropShare(frame)
    // 可以換行的一塊裡:寬由那一塊給,只寫最窄多寬,再照它算那一塊的
    if (!hug || !capWrapped(frame)) return false
    setFillFloor(frame, measure()[0])
    return !!capWrapped(frame)
  }
  // 填滿寬:寬由外層給,只寫最窄多寬(平常比它寬,不起作用)
  if (!hug) { setFillFloor(frame, measure()[0]); return false }
  const share = takeShare(frame, measure, spare)
  style.maxInlineSize = `${Math.min(full, share)}px`
  style.flexShrink = '0'
  return true
}

/**
 * 在欄位內搜尋打字:字一進量尺(`mirror`)就當場重算,在畫面更新前、也在尺寸通知之前。等通知才算的話,欄位跟著變寬、旁邊的標題跟著變窄,
 * 它們都比量尺淺,瀏覽器那一輪送不出去,每打一個字就往頁面丟一次「ResizeObserver loop」
 */
export function watchTyped(mirror: Element | null | undefined, refit: () => void): () => void {
  const typed = new MutationObserver(refit)
  if (mirror) typed.observe(mirror, { characterData: true, childList: true, subtree: true })
  return () => typed.disconnect()
}

/**
 * 分到的寬一直跟著同排走(連外面那幾排):誰變寬變窄、多一個少一個、標題換了字、同排的欄位要的寬變了、字型載完,都叫 `refit`。`also` = 另外要看的。
 * 欄位的寬寫死之後,多一個少一個與換字時沒有誰的寬會變,`ResizeObserver` 收不到,所以另外看。依內容寬的欄位裡面的變動不看(重算時會暫時改自己的字)。
 */
export function watchBeside(frame: Element | null, refit: () => void, ...also: (Element | null)[]): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const hug = frame?.classList.contains('w-fit') && frame
  // 答案用到的:整排的寬、可以換行的那一塊最寬到哪、旁邊平常佔的、旁邊壓到底佔的、另外看的東西多寬。分開比:沒有標籤的欄位讀到的是它現在(被壓窄)的寬,跟整排一起變(直排、拖寬)或只換了尺寸時,相減看不出來。直排、區塊不分寬,只看外面多寬:一欄幾百個欄位各把整欄讀一遍會是份數的平方
  const look = () => {
    const outer = hug && rowsAround(hug)[0]
    // 格線的旁邊會改欄寬:讀算好的欄寬,一次就好。一列包了 `display: contents` 的,那一層沒有自己的盒子、讀不到欄寬,照橫排量旁邊(一列只有幾個)
    const { display, gridTemplateColumns } = outer ? getComputedStyle(outer) : ({} as CSSStyleDeclaration)
    return [outer && [layoutBorderBox(outer).width, inRow(outer) || display === 'contents' ? [capWrapped(hug as Element), needPx(outer), needPx(outer, 0)] : gridTemplateColumns], ...also.map((el) => el && layoutBorderBox(el).width)].join()
  }
  // 有另外看的(頭像那一格):剛開始看的第一次通知一定重算一次
  let seen = also[0] ? '' : look(), top: HTMLElement | undefined, across: boolean | undefined
  // 算完才記,也是當場排完版:不然同一格裡瀏覽器拿舊的寬通知同排下一個,排完又變了,就報「ResizeObserver loop」
  const fit = () => {
    if (hug) {
      hear(hug)
      capWrapped(hug)
    }
    refit()
    seen = look()
  }
  // 自己分到的寬一變,標題、同排的與欄位裡面也跟著變,但不影響答案:用到的都跟上次算完時一樣就不重算
  const sizes = new ResizeObserver(() => { if (look() !== seen) fit() })
  const watch = () => { for (const el of [...(hug ? rowsAround(hug).flatMap((row) => [row, ...(inRow(row) || /grid|contents/.test(getComputedStyle(row).display) ? row.children : [])]) : []), ...also]) if (el) sizes.observe(el) }
  if (!hug) {
    watch()
    // 最窄多寬只在旁邊有東西時才寫:旁邊多一個、少一個時自己的寬可能沒變(寫死的、已經縮到「+N」),尺寸通知叫不到
    const kids = new MutationObserver(refit)
    if (frame) kids.observe(frame.parentNode!, { childList: true })
    return () => { sizes.disconnect(); kids.disconnect() }
  }
  // 欄位自己畫的不算外面變了:還在頁面上的看它在不在會重算的欄位裡;已經離開頁面的,離開那一刻自己有另一筆紀錄
  const outside = (target: Node) => target.isConnected && !refits.has((target instanceof Element ? target : target.parentElement)?.closest('[data-field-mode]') as Element)
  const observer = new MutationObserver((records) => { if (records.some(({ target, type }) => outside(target) && (type !== 'attributes' || look() !== seen))) { watch(); fit() } })
  // 最外面是哪一排會變:掛上時還藏著、或還是直排(`hidden md:flex`、`flex-col md:flex-row`),變成橫排之後才認得出來,那時重新看起
  const hear = (frame: Element) => {
    const [row] = rowsAround(frame), deep = inRow(row)
    if (row === top && deep === across) return
    top = row
    across = deep
    observer.observe(row ?? frame.parentNode, { childList: true, characterData: deep, subtree: deep, attributeFilter: ['class'] })
    watch()
  }
  hear(hug)
  refits.set(hug, fit)
  const stopFonts = onFontsLoaded(fit) // 收在「+N」裡的標籤變寬變窄,沒有尺寸通知
  return () => { stopFonts(); sizes.disconnect(); observer.disconnect(); refits.delete(hug) }
}
