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

import { inFlow, inRow, loosePx } from '@/design-system/lib/row-floor'
import { keepTyping, layoutBorderBox, layoutContentInlineSize } from '@/design-system/lib/layout-box'

// 標題沒寫下限時留多寬:action-bar.spec.md「搜尋框 / 標題」
const TITLE_FLOOR_PX = 160
// 箭頭右邊的內距(`--field-px`):擠的時候箭頭可以貼到框線
const ARROW_INSET_PX = 12

/** 一排包在另一排裡,而且自己多寬由內容決定:它現在的寬 = 現在畫了幾個,不能拿來算放得下幾個(BL-1297) */
const isNestedRow = (row: HTMLElement): boolean => inRow(row.parentElement) && getComputedStyle(row).flexGrow === '0'
const hugs = (el: Element) => el.querySelectorAll('.w-fit[data-field-mode]').length
/** 還要再往外算一排:外面沒有另一組這種欄位。有的話兩組互相等,分不出多寬 */
const goesOut = (row: HTMLElement): boolean => isNestedRow(row) && hugs(row) === hugs(row.parentElement!)
/** 欄位外面的每一排,由外到裡(最後一個 = 欄位所在的那一排) */
export function rowsAround(frame: Element): HTMLElement[] {
  const rows: HTMLElement[] = []
  for (let row = frame.parentElement; row; row = goesOut(row) ? row.parentElement : null) rows.unshift(row)
  return rows
}
/** 分得出多寬:每一排都不換行(可以換行的,放不下就換到下一行),最外面那一排的寬不由內容決定,而且包在另一排裡、或同排至少 `count` 個東西 */
export const canShare = (frame: HTMLElement, count = 2): boolean => {
  const rows = rowsAround(frame)
  return inRow(frame.parentElement) && rows.every((row) => getComputedStyle(row).flexWrap === 'nowrap') && !isNestedRow(rows[0]) && !!(rows[1] || inFlow(rows[0])[count - 1])
}

/** 自己的內距與框:再短也縮不掉 */
const ownPx = (el: HTMLElement): number => layoutBorderBox(el).width - layoutContentInlineSize(el)
/** 旁邊那個東西最少留多寬。`titleFloor` = 標題沒寫下限時留多寬 */
const besideFloorPx = (el: HTMLElement, titleFloor = TITLE_FLOOR_PX): number => {
  const cs = getComputedStyle(el)
  // 短標題留它自己的寬。讓它少 1px 以內:看不出來,差這一點就多收一個不值得(0.1.0-beta.167 也是這樣分)。`min(100% - 8px, 50px)` = 別種依內容寬的欄位,箭頭要在框裡(fieldWidthStyle)
  return cs.flexShrink === '0' ? layoutBorderBox(el).width : Math.max(ownPx(el), parseFloat(cs.minWidth) || Math.max(parseFloat(cs.minWidth.split(',')[1]) || 0, Math.min(titleFloor, el.scrollWidth + el.offsetWidth - el.clientWidth - 1)))
}

/**
 * 一個依內容寬的欄位要多寬:`px[0]` = 最少(「+N」與箭頭),`px[c]` = 看得見 c 個時最少多寬(已扣掉 `spare`);`spare` = 擠的時候可以少留的空隙。
 * `own` = 自己的內距與框,再擠也縮不掉。`even` = 頭像:每一個都一樣寬,並排時照多出來的寬平均分。
 */
export interface HugWant { px: number[]; spare: number; own: number; even?: boolean }

/**
 * 一排裡的這種欄位各分得到多寬。輸入框完整是前提,不夠的寬由標題讓:
 * `left` = 標題留住下限時一共剩多寬;`most` = 標題讓到底時一共剩多寬(標題自己寫了 `min-width` 的不越過)。
 * 每個先留最少的;連最少的都放不下才用到 `most`,只要到最少的為止,不為了多露幾個再跟標題要。
 * 標題讓到底還不夠:先照比例擠掉大家的空隙(連箭頭右邊的內距;`besideSlack` = 旁邊沒有標籤的欄位一共擠得掉多少),再不夠才照比例縮。
 * 剩下的一次多露一步,給差最少的那一個(有頭像時給目前多拿最少的那一個),放得下的都給完,最後補回少留的空隙。
 */
export function splitHugRoom(left: number, most: number, wants: HugWant[], besideSlack: number): number[] {
  const widths = wants.map(({ px }) => px[0]), least = widths.reduce((sum, width) => sum + width, 0)
  if (least > left) {
    // 超過 8 的 `spare` 本身就是右內距;其他的另有 8(頭像 = 箭頭前的間隔,標籤 = 焦點框左右各留的 4),0 = 只有一個人。只有一個標籤的,最後那個字也讓
    const slack = wants.map(({ px, spare, own, even }) => Math.min(px[0] - own, (spare > 8 ? spare : ARROW_INSET_PX + (spare && 8)) + (even || px[2] ? 0 : 14))), squeeze = Math.min(1, Math.max(0, least - most) / slack.reduce((sum, each) => sum + each, besideSlack))
    const tight = widths.map((width, i) => width - slack[i] * squeeze)
    return tight.map((width) => width * Math.min(1, Math.max(0, most + besideSlack * squeeze) / tight.reduce((sum, each) => sum + each)))
  }
  if (!wants[1]) return [left]
  const even = wants.some((want) => want.even)
  let rest = left - least
  const give = (i: number, width: number) => { widths[i] += width; rest -= width }
  /** 還一個標籤都沒露的,右邊少留的空隙先借給差一點的那個(BL-1374) */
  const lend = (k: number) => (wants[k].even || widths[k] > wants[k].px[0] ? 0 : wants[k].spare)
  /** 下一步給誰:[比大小用的寬, 第幾個欄位, 還差多少] */
  const nextStep = (limit: number) => wants.flatMap(({ px }, i) => px.map((width) => [even ? width - px[0] : width - widths[i], i, width - widths[i]]))
    .filter(([, i, cost]) => cost > 0 && cost <= wants.reduce((sum, _, k) => sum + (k === i ? 0 : lend(k)), limit)).sort((a, b) => a[0] - b[0])[0]
  // 一定停得下來:每一圈把一個欄位加寬到它 `px` 裡更大的一個數、從不改窄,圈數不超過所有 `px` 加起來的個數
  for (let step; (step = nextStep(rest)); ) give(step[1], step[2])
  // 都放不下一步了:補回少留的空隙(借過的照借的扣),再剩的給差最少的那一個
  const next = nextStep(Infinity)?.[1] ?? 0
  wants.forEach(({ spare }, i) => give(i, Math.max(-lend(i), Math.min(rest, spare))))
  give(next, rest)
  return widths
}

/** 同一排的欄位各要多寬,互相要知道;要的寬變了就叫醒同排的重算(`refits`) */
const claims = new WeakMap<Element, HugWant>()
const refits = new WeakMap<Element, () => void>()
/** 正在叫醒的那一輪:被叫醒的只重算自己,不再叫醒別人 —— 一次改動最多叫醒同排一輪,一定停得下來 */
let waking = false
const wakeRow = (frame: HTMLElement) => {
  if (!waking) queueMicrotask(() => {
    waking = true
    try { for (const el of frame.parentElement?.children ?? []) if (el !== frame) refits.get(el)?.() } finally { waking = false }
  })
}
/** 裡面那幾排是使用端的:寫之前記住它自己的行內值,放掉時還給它 */
const rowShrink = new WeakMap<HTMLElement, string>()
/** 一排裡旁邊的東西連間隔最少佔多寬(`frame` 自己不算;登記過的欄位只算間隔) */
const besidePx = (row: HTMLElement, frame: Element, titleFloor?: number): number => {
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  return inFlow(row).reduce((sum, el) => (el === frame ? sum : sum + gap + (claims.has(el) ? 0 : besideFloorPx(el, titleFloor))), loosePx(row, gap, titleFloor ?? TITLE_FLOOR_PX))
}
/** `el`(欄位,或包著它的那一排)分得到多寬:最外面那一排的寬,每一層都扣掉旁邊的東西 */
const roomPx = (el: Element, titleFloor?: number): number => {
  const row = el.parentElement!
  return (goesOut(row) ? rowCapPx(row, titleFloor) - layoutBorderBox(row).width : 0) + layoutContentInlineSize(row) - besidePx(row, el, titleFloor)
}
/** 裡面那一排最多撐到多寬;使用端自己寫了最寬(px)的照它(行內那個是我們上次寫的,不算) */
const rowCapPx = (row: HTMLElement, titleFloor?: number): number => {
  const max = getComputedStyle(row).maxWidth, room = roomPx(row, titleFloor)
  return max.endsWith('px') && !row.style.maxInlineSize ? Math.min(room, parseFloat(max)) : room
}

/**
 * 登記這個欄位要多寬(`measure`),回傳它分到多寬。只看整排的寬、旁邊的下限與各欄位要的寬,不看現在畫成什麼樣:走到同一個寬的路不同,結果也相同。
 * 裡面那幾排先放開才量:它們常寫 `min-width: 0`,會先被外面的標題壓窄,欄位的 `max-width: 100%` 就擋在那個寬;量完撐到裝得下。
 */
export function takeShare(frame: HTMLElement, measure: () => number[], spare = 0, even?: boolean): number {
  const inner = rowsAround(frame).slice(1), was = claims.get(frame)
  for (const row of inner) {
    if (!rowShrink.has(row)) rowShrink.set(row, row.style.flexShrink)
    row.style.flexShrink = '0'
    row.style.maxInlineSize = ''
  }
  const want = { px: measure().map((width, c) => (c ? width - spare : width)), spare, own: ownPx(frame), even }
  claims.set(frame, want)
  if (`${was?.px}` !== `${want.px}`) wakeRow(frame)
  const kids = inFlow(frame.parentElement!), fields = kids.filter((el) => claims.has(el))
  // 旁邊會縮的(沒有標籤的欄位、包了一層的標題)把自己的字截短,讀得到的寬跟著大家現在分到多寬變:大家先回到完整的寬、由瀏覽器一起縮,全部算完再放回去
  const beside = kids.filter((el) => !claims.has(el) && el.matches('[data-field-mode]')), freed = kids.some((el) => !claims.has(el) && getComputedStyle(el).flexShrink !== '0') ? fields : []
  const held = freed.map(({ style }, i) => { const was = style.cssText; style.cssText += `;flex:0 1 ${Math.max(...claims.get(fields[i])!.px)}px;min-inline-size:0;max-inline-size:none`; return was })
  const left = roomPx(frame), most = roomPx(frame, 0)
  const shares = splitHugRoom(left, most, fields.map((el) => claims.get(el)!), beside.reduce((sum, el) => sum + Math.min(ARROW_INSET_PX, besideFloorPx(el, 0) - ownPx(el)), 0)), used = shares.reduce((sum, share) => sum + share, 0)
  // 分出去的比「標題留住下限」剩的還多 = 標題讓過下限:沒用到的寬,裡外每一排的標題平均留
  const titleFloor = used > left + 0.05 ? (most - used) / (inner.length + 1) : undefined
  const caps = inner.map((row) => rowCapPx(row, titleFloor))
  freed.forEach(({ style }, i) => { style.cssText = held[i] })
  inner.forEach((row, i) => { row.style.maxInlineSize = `calc(${caps[i]}px)` }) // 可能是負的:`calc` 收在 0
  return shares[fields.indexOf(frame)]
}

/** 填滿寬的外框最窄多寬(讓標題讓,不讓那一排凸出:最多到 `--field-room`,跟沒有標籤的欄位同一個上限)。寫成變數由外框的 class 取用,使用端自己的 `min-w-*` 照樣勝過它(BL-1297) */
export const setFillFloor = (frame: HTMLElement, px: number): void => frame.style.setProperty('--field-min', `min(var(--field-room), ${px}px)`)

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
  if (!canShare(frame)) { dropShare(frame); return false }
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
  // 填滿寬:寬由外層給,只寫最窄多寬(平常比它寬,不起作用)
  if (!frame.classList.contains('w-fit')) { setFillFloor(frame, measure()[0]); return false }
  const share = takeShare(frame, measure, spare)
  style.maxInlineSize = `${Math.min(full, share)}px`
  style.flexShrink = '0'
  return true
}

/**
 * 分到的寬一直跟著同排走(連外面那幾排):誰變寬變窄、多一個少一個、標題換了字、同排的欄位要的寬變了,都叫 `refit`。`also` = 另外要看的。
 * 欄位的寬寫死之後,多一個少一個與換字時沒有誰的寬會變,`ResizeObserver` 收不到,所以另外看。依內容寬的欄位裡面的變動不看(重算時會暫時改自己的字)。
 */
export function watchBeside(frame: Element | null, refit: () => void, ...also: (Element | null)[]): () => void {
  const hug = frame?.classList.contains('w-fit') && frame
  // 兩個都比:旁邊沒有標籤的欄位讀到的是它現在(被壓窄)的寬,整排跟它一起變窄時第一個看不出來
  const room = () => hug && `${roomPx(hug)},${roomPx(hug, 0)}`, outer = hug && rowsAround(hug)[0]
  let seen = room()
  const fit = () => { seen = room(); refit() }
  const sizes = new ResizeObserver((entries) => {
    // 自己分到的寬一變,標題也跟著變寬變窄,但不影響答案:剩多寬沒變就不重算。最外面那一排自己變了一律重算:直排時旁邊的東西跟著它一起變寬,剩多寬永遠一樣
    if (room() === seen && !entries.some(({ target }) => target === outer || also.includes(target))) return
    fit()
    room() // 當場排完版:不然同一格裡瀏覽器拿舊的寬通知同排下一個,排完又變了,就報「ResizeObserver loop」
  })
  const watch = () => { for (const el of [...(hug ? rowsAround(hug).flatMap((row) => [row, ...row.children]) : []), ...also]) if (el) sizes.observe(el) }
  watch()
  if (!hug) return () => sizes.disconnect()
  // 欄位自己畫的不算外面變了:還在頁面上的看它在不在會重算的欄位裡;已經離開頁面的,離開那一刻自己有另一筆紀錄
  const outside = (target: Node) => target.isConnected && !refits.has((target instanceof Element ? target : target.parentElement)?.closest('[data-field-mode]') as Element)
  const observer = new MutationObserver((records) => { if (records.some(({ target }) => outside(target))) { watch(); fit() } })
  const [row] = rowsAround(hug), deep = inRow(row)
  observer.observe(row, { childList: true, characterData: deep, subtree: deep })
  refits.set(hug, fit)
  return () => { sizes.disconnect(); observer.disconnect(); refits.delete(hug) }
}
