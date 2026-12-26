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

/** 一排包在另一排裡,而且自己多寬由內容決定:量不到可靠的寬 */
export const isNestedRow = (row: HTMLElement): boolean => inRow(row.parentElement) && getComputedStyle(row).flexGrow === '0'

/** 旁邊那個東西最少留多寬。`hard` = 它縮到底的寬 */
export const besideFloorPx = (el: HTMLElement, hard: number): number => {
  const cs = getComputedStyle(el)
  // 短標題留它自己的寬。讓它少 1px 以內:看不出來,差這一點就多收一個不值得(0.1.0-beta.167 也是這樣分)
  return cs.flexShrink === '0' || parseFloat(cs.minWidth) > 0 ? hard : Math.max(hard, Math.min(TITLE_FLOOR_PX, el.scrollWidth - 1))
}

/**
 * 同排的標題、按鈕;`null` = 這裡不處理,照原本的畫:不是依內容寬、同排沒有別的東西、同排還有另一個這種欄位、一排包在另一排裡
 *(裡面那一排多寬也由內容決定,量不到可靠的寬)。
 */
export function besideHugField(frame: HTMLElement): HTMLElement[] | null {
  const row = frame.parentElement
  if (!row || !frame.classList.contains('w-fit') || !inRow(row) || isNestedRow(row)) return null
  const beside = (Array.from(row.children) as HTMLElement[]).filter((el) => el !== frame && el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute')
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
  const room = beside.reduce((left, el) => left - besideFloorPx(el, layoutBorderBox(el).width), layoutContentInlineSize(row) - (parseFloat(getComputedStyle(row).columnGap) || 0) * beside.length)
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
  const deep = besideHugField(frame) !== null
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
