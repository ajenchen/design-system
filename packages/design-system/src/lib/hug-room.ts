/**
 * @internal — 依內容寬的欄位(`width="hug"`)跟標題、按鈕排在同一橫排時,真的分得到多寬。
 *
 * 不處理的話,瀏覽器照兩邊原本的寬按比例壓:標題有幾百 px,欄位只分到幾十 px,標籤一個都看不到(BL-1270)。
 * 規則同 `patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」:標題先讓,讓到自己寫的 `min-width`,沒寫就讓到 160px;
 * 整排連 160 都放不下時,欄位先收到最少,再讓標題往下縮。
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

/** 旁邊那個東西最少留多寬。`titleFloor` = 標題沒寫下限時留多寬;`squeezed` = 已經知道它縮到底的寬,沒給就照它自己寫的 `min-width` */
export const besideFloorPx = (el: HTMLElement, titleFloor = TITLE_FLOOR_PX, squeezed?: number): number => {
  const cs = getComputedStyle(el), written = parseFloat(cs.minWidth) || 0
  const hard = squeezed ?? (cs.flexShrink === '0' ? layoutBorderBox(el).width : written)
  // 短標題留它自己的寬。讓它少 1px 以內:看不出來,差這一點就多收一個不值得(0.1.0-beta.167 也是這樣分)
  return cs.flexShrink === '0' || written ? hard : Math.max(hard, Math.min(titleFloor, el.scrollWidth - 1))
}

/** 一個依內容寬的欄位要多寬:最少(「+N」與箭頭)、全部放得下、擠的時候可以少留的空隙 */
export interface HugWant { least: number; full: number; spare: number }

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

/**
 * 同排的標題、按鈕;`null` = 這裡不處理,照原本的畫:不是依內容寬、同排沒有別的東西、同排還有另一個這種欄位、一排包在另一排裡
 *(裡面那一排多寬也由內容決定,量不到可靠的寬)。
 */
export function besideHugField(frame: HTMLElement): HTMLElement[] | null {
  const row = frame.parentElement
  if (!row || !frame.classList.contains('w-fit') || !inRow(row) || isNestedRow(row)) return null
  const beside = inFlow(row).filter((el) => el !== frame)
  return beside.length === 0 || beside.some((el) => el.matches('.w-fit[data-field-mode]')) ? null : beside
}

/** 拿掉 `takeHugRoom` 寫在外框上的寬 */
export function dropHugRoom(frame: HTMLElement): void {
  frame.style.flexShrink = ''
  frame.style.maxWidth = ''
}

/**
 * 量這個欄位分得到多寬,寫在外框上:不再被標題壓窄,最寬到那裡。標題留了下限之後連最少的都放不下 → 不寫、回傳 `false`,照原本的畫。
 * `least` = 最少要的寬(只剩「+N」),在欄位撐到最寬那一刻量。
 */
export function takeHugRoom(frame: HTMLElement, least: () => number): boolean {
  dropHugRoom(frame)
  const beside = besideHugField(frame)
  const row = frame.parentElement
  if (!row || !beside) return false
  const was = frame.style.cssText
  frame.style.cssText += ';flex:none;max-width:none;min-width:0;width:fit-content'
  const min = least()
  const room = beside.reduce((left, el) => left - besideFloorPx(el, TITLE_FLOOR_PX, layoutBorderBox(el).width), rowRoomPx(row, beside.length + 1))
  frame.style.cssText = was
  if (room < min) return false
  frame.style.flexShrink = '0'
  frame.style.maxWidth = `${room}px`
  return true
}

/**
 * 同排多一個或少一個東西、標題換了字時重算:欄位的寬寫死之後,這時沒有誰的寬會變,`ResizeObserver` 收不到。
 * 欄位裡面的變動不看;不歸這裡管的排法(`besideHugField` = `null`)只看直屬子元素,不看裡面的字。
 */
export function watchBesideChildren(frame: HTMLElement, refit: () => void): () => void {
  if (!frame.classList.contains('w-fit') || !frame.parentElement) return () => {}
  const observer = new MutationObserver((records) => {
    if (records.some((r) => !frame.contains(r.target)) && (frame.style.maxWidth || besideHugField(frame))) refit()
  })
  const deep = !!frame.style.maxWidth || besideHugField(frame) !== null
  observer.observe(frame.parentElement, { childList: true, characterData: deep, subtree: deep })
  return () => observer.disconnect()
}

/** 分到的寬一直跟著同排走(只剩一個標籤時用;要收「+N」的由標籤列自己的觀察一起重算):先算一次,之後誰的寬變了、多一個少一個都重算 */
export function watchBeside(frame: HTMLElement, take: () => void): () => void {
  const sizes = new ResizeObserver(() => take())
  const start = () => {
    take()
    sizes.disconnect()
    if (besideHugField(frame)) for (const el of [frame.parentElement, ...Array.from(frame.parentElement?.children ?? [])]) if (el) sizes.observe(el)
  }
  start()
  const unwatch = watchBesideChildren(frame, start)
  return () => { unwatch(); sizes.disconnect(); dropHugRoom(frame) }
}
