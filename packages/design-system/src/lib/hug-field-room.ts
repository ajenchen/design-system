/**
 * @internal 依內容寬(`width="hug"`)的欄位跟別的東西排在同一行時,分得到多少寬。
 *
 * 規則 `../patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」:**旁邊會縮的先縮到下限,欄位才開始收**。
 * - 下限 = 產品寫的 `min-w-*`;沒寫 = 那一節的標題預設 160px,內容不到 160 就是內容自己的寬(短標題一個字都不少)。
 * - 留了 160 就放不下一個「+N」→ 再讓,讓到「+N」放得下為止;但不會讓到比只剩「+N」的欄位還窄。
 *   連這樣都不夠(整排太窄)→ 兩邊照瀏覽器的比例一起縮。
 *
 * 不能扣兄弟此刻的寬:會縮的標題現在多寬,要看欄位畫了幾顆 —— 少畫一顆,標題就長進讓出來的空間,下一次扣更多,一路收到只剩「+N」。
 * 所以量的是兩個不受這個決定影響的寬,都由瀏覽器排:讓欄位佔滿整排,兄弟縮到底的寬;再讓它們不縮,內容自己的寬。量完放回,中間不會畫出來。
 */

import { layoutContentInlineSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'

/** 標題沒寫下限時替它留的寬(action-bar.spec.md「搜尋框 / 標題」下限那一列:標題預設 160px) */
const DEFAULT_SIBLING_FLOOR_PX = 160

export const isHugField = (el: Element): boolean => el.matches('[data-field-mode].w-fit')

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/**
 * @param collapsedPx 只畫一個「+N」時欄位要多寬;在欄位佔滿整排的那一刻叫(那時外框一定沒被壓窄)
 * @param hugSiblingPx 旁邊另一個依內容寬的欄位要替它留多寬
 */
export function hugFieldRoomPx(parent: HTMLElement, field: HTMLElement, collapsedPx: () => number, hugSiblingPx: (el: HTMLElement) => number): number {
  const content = layoutContentInlineSize(parent)
  const cs = getComputedStyle(parent)
  const inRow = cs.display.endsWith('flex') && cs.flexDirection.startsWith('row') && cs.flexWrap === 'nowrap'
  const siblings = (inRow ? Array.from(parent.children) as HTMLElement[] : []).filter((el) => {
    if (el === field) return false
    const s = getComputedStyle(el)
    return s.display !== 'none' && s.position !== 'absolute' && s.position !== 'fixed'
  })
  if (siblings.length === 0) { collapsedPx(); return content }

  const others = siblings.filter((el) => !isHugField(el))
  const left = content - siblings.length * (parseFloat(cs.columnGap) || 0) - sum(siblings.filter(isHugField).map(hugSiblingPx))
  const { flexGrow, flexShrink, flexBasis } = field.style
  field.style.flex = '0 0 100%'
  const collapsed = collapsedPx()
  const squeezed = others.map(layoutOuterInlineSize)
  // 沒寫下限又會縮的:看它內容自己多寬
  const open = others.filter((el) => { const s = getComputedStyle(el); return s.flexShrink !== '0' && !(parseFloat(s.minInlineSize) > 0) })
  const before = open.map((el) => el.style.flexShrink)
  for (const el of open) el.style.flexShrink = '0'
  const natural = others.map(layoutOuterInlineSize)
  open.forEach((el, i) => { el.style.flexShrink = before[i] })
  Object.assign(field.style, { flexGrow, flexShrink, flexBasis })

  const roomLeaving = (floor: number) => left - sum(others.map((_, i) => Math.max(squeezed[i], Math.min(natural[i], floor))))
  const room = roomLeaving(DEFAULT_SIBLING_FLOOR_PX)
  return room < collapsed && roomLeaving(Math.min(collapsed, DEFAULT_SIBLING_FLOOR_PX)) >= collapsed ? collapsed : room
}
