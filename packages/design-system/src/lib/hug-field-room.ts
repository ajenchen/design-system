/**
 * @internal 依內容寬(`width="hug"`)的欄位跟別的東西排在同一行時,分得到多少寬。多人欄位的頭像堆疊與標籤欄位共用。
 *
 * 規則 `../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」:**旁邊會縮的先縮到下限,欄位才開始收**。
 * - 下限 = 產品寫的 `min-w-*`;沒寫 = 那一節的標題預設 160px,內容不到 160 就是內容自己的寬(短標題一個字都不少)。
 * - 留了 160 就放不下一個「+N」→ 再讓,讓到「+N」放得下為止;但不會讓到比只剩「+N」的欄位還窄。
 *   連這樣都不夠(整排太窄)→ 兩邊照瀏覽器的比例一起縮。
 *
 * 不能扣標題此刻的寬:會縮的標題現在多寬,要看欄位畫了幾顆 —— 少畫一顆,標題就長進讓出來的空間,下一次扣更多,一路收到只剩「+N」。
 * 所以量的是兩個不受這個決定影響的寬,都由瀏覽器排:讓欄位佔滿整排,兄弟縮到底的寬;再讓它不縮,內容自己的寬。量完放回,中間不會畫出來。
 */

import { layoutContentInlineSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'

/** 標題沒寫下限時替它留的寬(action-bar.spec.md「搜尋框 / 標題」下限那一列:標題預設 160px) */
const DEFAULT_SIBLING_FLOOR_PX = 160

/** @param collapsedPx 只畫一個「+N」時欄位要多寬;在欄位佔滿整排的那一刻叫(那時外框一定沒被壓窄) */
export function hugFieldRoomPx(parent: HTMLElement, field: HTMLElement, collapsedPx: () => number): number {
  const { display, flexDirection, flexWrap, columnGap } = getComputedStyle(parent)
  const siblings = (Array.from(parent.children) as HTMLElement[]).filter((el) => el !== field && el.getClientRects().length > 0 && !/absolute|fixed/.test(getComputedStyle(el).position))
  // 另一個依內容寬的欄位照它現在的寬(多人欄位算完就把寬寫下來了),至少替它留一個「+N」
  const hugWidths = siblings.map((el) => el.matches('[data-field-mode].w-fit') && layoutOuterInlineSize(el))
  const fieldStyle = field.style.cssText
  field.style.flex = '0 0 100%'
  const collapsed = collapsedPx()
  let room = layoutContentInlineSize(parent), tightest = room // 兄弟留下限 / 兄弟再讓到跟只剩「+N」的欄位一樣窄
  if (/flexrow.*nowrap/.test(display + flexDirection + flexWrap)) siblings.forEach((el, i) => {
    const squeezed = layoutOuterInlineSize(el), style = el.style.cssText, gap = parseFloat(columnGap) || 0
    const floor = parseFloat(getComputedStyle(el).minInlineSize) || DEFAULT_SIBLING_FLOOR_PX // `min-w-0` 與 `auto` = 沒寫
    el.style.flexShrink = '0'
    const kept = hugWidths[i] ? Math.max(hugWidths[i], collapsed) : Math.min(layoutOuterInlineSize(el), floor)
    el.style.cssText = style
    room -= gap + Math.max(squeezed, kept)
    tightest -= gap + Math.max(squeezed, Math.min(kept, collapsed))
  })
  field.style.cssText = fieldStyle
  return room < collapsed && tightest >= collapsed ? collapsed : room
}
