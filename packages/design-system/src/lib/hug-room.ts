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
 * 只動欄位自己的外框,不碰旁邊的東西。
 */

import { layoutBorderBox, layoutContentInlineSize } from '@/design-system/lib/layout-box'

// 標題沒寫下限時留多寬:action-bar.spec.md「搜尋框 / 標題」
const TITLE_FLOOR_PX = 160

/** 橫排的 flex 容器 */
export const inRow = (el: HTMLElement | null): boolean => {
  if (!el) return false
  const cs = getComputedStyle(el)
  return cs.display.endsWith('flex') && !cs.flexDirection.startsWith('column')
}

/** 排在同一排裡、佔位的直屬子元素 */
export const inFlow = (row: HTMLElement): HTMLElement[] =>
  (Array.from(row.children) as HTMLElement[]).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute')

/** 一排的內容寬扣掉間隔(`count` 個東西) */
export const rowRoomPx = (row: HTMLElement, count: number): number =>
  layoutContentInlineSize(row) - (parseFloat(getComputedStyle(row).columnGap) || 0) * (count - 1)

/** 一排包在另一排裡,而且自己多寬由內容決定:量不到可靠的寬 */
export const isNestedRow = (row: HTMLElement): boolean => inRow(row.parentElement) && getComputedStyle(row).flexGrow === '0'

/** 旁邊那個東西最少留多寬。`titleFloor` = 標題沒寫下限時留多寬 */
export const besideFloorPx = (el: HTMLElement, titleFloor = TITLE_FLOOR_PX): number => {
  const cs = getComputedStyle(el)
  // 短標題留它自己的寬。讓它少 1px 以內:看不出來,差這一點就多收一個不值得(0.1.0-beta.167 也是這樣分)。`min(100%, 50px)` = 別種依內容寬的欄位,箭頭要在框裡(fieldWidthStyle)
  return cs.flexShrink === '0' ? layoutBorderBox(el).width : parseFloat(cs.minWidth) || Math.max(parseFloat(cs.minWidth.split(',')[1]) || 0, Math.min(titleFloor, el.scrollWidth - 1))
}

/** 一個依內容寬的欄位要多寬:最少(「+N」與箭頭)、全部放得下、擠的時候可以少留的空隙。標籤寬窄不一,另外給 `px[c]` = 看得見 c 個標籤最少多寬 */
export interface HugWant { least: number; full: number; spare: number; px?: number[] }

/**
 * 一排裡的這種欄位各分得到多寬。輸入框完整是前提,不夠的寬由標題讓:
 * `left` = 標題留住下限時一共剩多寬;`most` = 標題讓到底時一共剩多寬(標題自己寫了 `min-width` 的不越過)。
 * 每個先留最少的,多的從要得最少的分起;連最少的都放不下才用到 `most`,只要到最少的為止,不為了多露幾個再跟標題要。
 */
export function splitHugRoom(left: number, most: number, wants: HugWant[]): number[] {
  const least = wants.reduce((sum, want) => sum + want.least, 0)
  if (least > left) return wants.map((want) => want.least * Math.min(1, Math.max(0, most) / least))
  const widths: number[] = []
  let rest = left - least
  const more = ({ least, full, spare }: HugWant) => full - spare - least
  wants.map((_, i) => i).sort((m, n) => more(wants[m]) - more(wants[n])).forEach((i, done) => {
    const extra = Math.min(more(wants[i]), rest / (wants.length - done))
    widths[i] = wants[i].least + extra
    rest -= extra
  })
  return widths.map((width, i) => width + Math.min(wants[i].spare, rest / wants.length))
}

/** 同一排的欄位各要多寬,互相要知道;要的寬變了就叫醒同排的重算(`refits`) */
const claims = new WeakMap<Element, HugWant>()
const refits = new WeakMap<Element, () => void>()
const wakeRow = (frame: HTMLElement) => queueMicrotask(() => { for (const el of frame.parentElement?.children ?? []) if (el !== frame) refits.get(el)?.() })
/** 不再跟同排分寬:清掉登記,叫醒同排的 */
export const dropShare = (frame: HTMLElement): boolean => claims.delete(frame) && (wakeRow(frame), true)

/** 並排幾個標籤欄位:各留最少的,剩下的一直給差最少就能多露標籤的那一個,最後補回少留的空隙。連最少的都放不下 → 不歸這裡 */
function shareTags(wants: HugWant[], left: number): number[] | undefined {
  const widths = wants.map(({ least }) => least), shown = wants.map(() => 0)
  let rest = widths.reduce((sum, width) => sum - width, left)
  while (rest >= 0) {
    const [cost, i, count] = wants.flatMap(({ px }, i) => px!.map((width, c) => [c > shown[i] ? width - widths[i] : Infinity, i, c])).sort((a, b) => a[0] - b[0])[0]
    if (cost > rest) return widths.map((width, k) => { const back = shown[k] && Math.min(rest, wants[k].spare); rest -= back; return width + back })
    widths[i] += cost; shown[i] = count; rest -= cost
  }
}

/** 登記這個欄位要多寬,回傳它分到多寬。只看整排的寬、旁邊的下限與各欄位要的寬,不看現在畫成什麼樣:走到同一個寬的路不同,結果也相同 */
export function takeShare(frame: HTMLElement, want: HugWant): number {
  const was = claims.get(frame), row = inFlow(frame.parentElement!)
  claims.set(frame, want)
  if (was?.least !== want.least || was.full !== want.full) wakeRow(frame)
  const fields = row.filter((el) => claims.has(el)), wants = fields.map((el) => claims.get(el)!)
  const left = (titleFloor?: number) => row.reduce((rest, el) => (claims.has(el) ? rest : rest - besideFloorPx(el, titleFloor)), rowRoomPx(frame.parentElement!, row.length))
  const room = left()
  return ((wants[1] && wants.every(({ px }) => px) && shareTags(wants, room)) || splitHugRoom(room, left(0), wants))[fields.indexOf(frame)]
}

/** 拿掉 `takeHugRoom` 寫在外框上的寬 */
export function dropHugRoom(frame: HTMLElement): void {
  frame.style.flexShrink = frame.style.maxInlineSize = ''
  dropShare(frame)
}

/** 標籤欄位分得到多寬,寫在外框上(寫 `max-inline-size`:使用端寫在 `style` 上的 `max-width` 不會被清掉)。`tagsPx` = 看得見 0、1、2… 個標籤時各多寬,在外框撐到最寬那一刻量;只有一個標籤時不給:它不收成「+N」,字縮到剩一個字寬。回傳有沒有分 */
export function takeHugRoom(frame: HTMLElement, tagsPx?: () => number[], spare = 0): boolean {
  const row = frame.parentElement
  frame.style.flexShrink = frame.style.maxInlineSize = ''
  if (!row || !frame.classList.contains('w-fit') || !inRow(row) || isNestedRow(row) || inFlow(row).length < 2) { dropHugRoom(frame); return false }
  const was = frame.style.cssText
  frame.style.cssText += ';flex:none;width:max-content' // 使用端自己寫的最小、最大寬照樣作用,`full` 就在那個範圍裡
  const full = layoutBorderBox(frame).width, px = tagsPx?.(), text = frame.querySelector('[data-tag-text]')
  const least = px ? Math.min(px[0], full) : full - Math.max(0, text ? layoutContentInlineSize(text) - parseFloat(getComputedStyle(text).fontSize) : 0)
  frame.style.cssText = was
  frame.style.maxInlineSize = `${Math.min(full, takeShare(frame, { least, full, spare, px: px?.map((width) => width - spare) ?? [least, full] }))}px`
  frame.style.flexShrink = '0'
  return true
}

/**
 * 同排多一個或少一個東西、標題換了字、同排的欄位要的寬變了時重算:欄位的寬寫死之後,這時沒有誰的寬會變,`ResizeObserver` 收不到。
 * 依內容寬的欄位裡面的變動不看(重算時會暫時改自己的字)。
 */
export function watchBesideChildren(frame: HTMLElement, refit: () => void): () => void {
  const row = frame.parentElement
  if (!frame.classList.contains('w-fit') || !row) return () => {}
  const observer = new MutationObserver((records) => {
    if (records.some(({ target }) => !(target instanceof Element ? target : target.parentElement)?.closest('.w-fit[data-field-mode]'))) refit()
  })
  const deep = inRow(row)
  observer.observe(row, { childList: true, characterData: deep, subtree: deep })
  refits.set(frame, refit)
  return () => { observer.disconnect(); refits.delete(frame) }
}

/** 分到的寬一直跟著同排走(只剩一個標籤時用;要收「+N」的由標籤列自己的觀察一起重算):先算一次,之後誰的寬變了、多一個少一個都重算 */
export function watchBeside(frame: HTMLElement, take: () => boolean): () => void {
  const sizes = new ResizeObserver(take)
  const start = () => {
    sizes.disconnect()
    if (take()) for (const el of [frame.parentElement!, ...frame.parentElement!.children]) sizes.observe(el)
  }
  start()
  const unwatch = watchBesideChildren(frame, start)
  return () => { unwatch(); sizes.disconnect(); dropHugRoom(frame) }
}
