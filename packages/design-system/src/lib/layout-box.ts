/**
 * @internal — 「元素在版面上多大」的唯一量法:不受祖先 transform 影響(2026-11-29,待辦 BL-040;workspace 0.1.0-beta.154 回報 C4b)。
 *
 * `getBoundingClientRect()` 量的是**畫面上**的大小:祖先正在 `transform: scale()`(Dialog / Popover 的 「zoom-in-95」 進場動畫、
 * Storybook 工具列縮放)時量到的是縮放後的值。拿它去做「放不放得下」的決定(工具列收幾顆、標籤列顯示幾顆、分頁列降到哪一階),
 * 掛載當下正在縮放就多收;縮放結束版面尺寸沒變、ResizeObserver 不會再叫,錯的決定就一直留著。
 * 這裡一律量**版面盒**:`getComputedStyle` 的 width / height 是版面上的使用值(DS `styles/base.css` 全域 border-box → 就是外框;
 * consumer 把 box-sizing 蓋成 content-box 時把內距與框線加回去,量到的仍是外框),保留小數;
 * 讀不到(`auto`:行內元素、`display: contents`、還沒排版)時退回 `offsetWidth` / `offsetHeight`(也是版面值,但取整數)。
 *
 * 前身:DataTable `layoutBoxHeight`(2026-10-13,待辦總帳 Q2c)與 Calendar `layoutBorderBoxSize` 兩份私有實作;
 * 工具列收合 `useOverflowCollapse` 是第三處 → 收成這一份(M17 Rule-of-3)。同族逐支改:`hooks/use-overflow-items.ts`、
 * `components/OverflowIndicator/overflow-tag-list.tsx`、`components/Pagination/pagination.tsx`、`components/PeoplePicker/people-picker.tsx`、
 * `components/PeoplePicker/avatar-stack-overflow.ts`、`components/DataTable/data-table.tsx`、`components/Calendar/calendar.tsx`。
 * `patterns/horizontal-overflow/horizontal-overflow.tsx` 量的是「捲到哪裡」(畫面座標差),已自己除回縮放比,不在這一族。
 */

/** 算出來的樣式值(`12px`)取數字;`normal`、`auto` 算 0 */
export const px = (v: string): number => parseFloat(v) || 0

/**
 * 「放不放得下」比寬度時的容差(px)。版面的寬是 1/64px 的倍數,同一段內容「照內容算」與「寫死」各自取整會差一格,幾個加起來差幾格;
 * 讀出來又只到小數三位,加上去再減掉也回不到原來的數(106 變成 105.99999)。剛好放得下的不能因此被收起來;0.1px 看不出來。
 * 字寬是小數的機器(Mac)才踩得到,CI 的 Linux 字寬多半是整數。全 DS 一份,不要各寫各的。
 */
export const FIT_EPSILON_PX = 0.1

const EDGES = {
  width: ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'],
  height: ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'],
} as const
/** 加上(1)或扣掉(-1)那個方向的內距與框線 */
const withEdges = (size: number, cs: CSSStyleDeclaration, side: keyof typeof EDGES, sign: 1 | -1) => EDGES[side].reduce((sum, edge) => sum + sign * px(cs[edge]), size)
/** 一個方向的外框。只讀要用的那一個方向:一次拖很多列的寬時,連高一起讀就多花一倍 */
const outer = (el: Element, side: keyof typeof EDGES, cs = getComputedStyle(el)): number => {
  const size = parseFloat(cs[side])
  if (!Number.isFinite(size)) return el instanceof HTMLElement ? el[side === 'width' ? 'offsetWidth' : 'offsetHeight'] : 0
  return cs.boxSizing === 'border-box' ? size : withEdges(size, cs, side, 1)
}
/** 扣掉那個方向的內距與框線 */
const inner = (el: Element, side: keyof typeof EDGES, cs = getComputedStyle(el)) => withEdges(outer(el, side, cs), cs, side, -1)

/** 只要外框寬時用這支 */
export const layoutInlineSize = (el: Element): number => outer(el, 'width')
/** 元素的版面外框寬與高(border-box,CSS px、含小數),不受祖先 transform 影響 */
export const layoutBorderBox = (el: Element): { width: number; height: number } => ({ width: outer(el, 'width'), height: outer(el, 'height') })

/** 元素連左右外距的版面寬(小數 px):工具列分隔線兩端的 4px 是外距(`ButtonDivider` `mx-1`) */
export function layoutOuterInlineSize(el: Element): number {
  const cs = getComputedStyle(el)
  return outer(el, 'width', cs) + px(cs.marginLeft) + px(cs.marginRight)
}

/** 容器的版面內容寬(小數 px):外框寬扣掉左右內距與邊框 */
export const layoutContentInlineSize = (el: Element): number => inner(el, 'width')

/** 元素連上下外距的版面高(小數 px):`layoutOuterInlineSize` 的直向版 */
export function layoutOuterBlockSize(el: Element): number {
  const cs = getComputedStyle(el)
  return outer(el, 'height', cs) + px(cs.marginTop) + px(cs.marginBottom)
}

/** 容器的版面內容高(小數 px):外框高扣掉上下內距與邊框 */
export const layoutContentBlockSize = (el: Element): number => inner(el, 'height')
