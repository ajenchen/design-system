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

const px = (v: string): number => parseFloat(v) || 0

/**
 * 「放不放得下」比寬度時的容差(px)。版面的寬是 1/64px 的倍數,同一段內容「照內容算」與「寫死」各自取整會差一格,幾個加起來差幾格;
 * 讀出來又只到小數三位,加上去再減掉也回不到原來的數(106 變成 105.99999)。剛好放得下的不能因此被收起來;0.1px 看不出來。
 * 字寬是小數的機器(Mac)才踩得到,CI 的 Linux 字寬多半是整數。全 DS 一份,不要各寫各的。
 */
export const FIT_EPSILON_PX = 0.1

/** 元素的版面外框寬與高(border-box,CSS px、含小數),不受祖先 transform 影響 */
export function layoutBorderBox(el: Element): { width: number; height: number } {
  const cs = getComputedStyle(el)
  const width = parseFloat(cs.width)
  const height = parseFloat(cs.height)
  const html = el instanceof HTMLElement ? el : null
  const contentBox = cs.boxSizing !== 'border-box'
  return {
    width: !Number.isFinite(width) ? (html?.offsetWidth ?? 0)
      : contentBox ? width + px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth) : width,
    height: !Number.isFinite(height) ? (html?.offsetHeight ?? 0)
      : contentBox ? height + px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth) : height,
  }
}

/**
 * 只要寬、而且不想把整支帶進去的地方用(`lib/row-floor.ts`:每個輸入框都帶著它)。跟 `layoutBorderBox().width` 同一個值;
 * 使用端把 box-sizing 蓋成 content-box 時取 `offsetWidth`(同樣是版面上的外框,只是取整數)。
 */
export function layoutInlineSize(el: HTMLElement): number {
  const cs = getComputedStyle(el)
  return (cs.boxSizing === 'border-box' && parseFloat(cs.width)) || el.offsetWidth || 0 // svg 沒有 `offsetWidth`
}

/** 元素連左右外距的版面寬(小數 px):工具列分隔線兩端的 4px 是外距(`ButtonDivider` `mx-1`) */
export function layoutOuterInlineSize(el: Element): number {
  const cs = getComputedStyle(el)
  return layoutBorderBox(el).width + px(cs.marginLeft) + px(cs.marginRight)
}

/** 容器的版面內容寬(小數 px):外框寬扣掉左右內距與邊框 */
export function layoutContentInlineSize(el: Element): number {
  const cs = getComputedStyle(el)
  return layoutBorderBox(el).width - px(cs.paddingLeft) - px(cs.paddingRight) - px(cs.borderLeftWidth) - px(cs.borderRightWidth)
}

/** 元素連上下外距的版面高(小數 px):`layoutOuterInlineSize` 的直向版 */
export function layoutOuterBlockSize(el: Element): number {
  const cs = getComputedStyle(el)
  return layoutBorderBox(el).height + px(cs.marginTop) + px(cs.marginBottom)
}

/** 容器的版面內容高(小數 px):外框高扣掉上下內距與邊框 */
export function layoutContentBlockSize(el: Element): number {
  const cs = getComputedStyle(el)
  return layoutBorderBox(el).height - px(cs.paddingTop) - px(cs.paddingBottom) - px(cs.borderTopWidth) - px(cs.borderBottomWidth)
}

/**
 * 包住「先把那一排撐開、量完再收回來」的重算:撐開的那一刻,瀏覽器會把正在打字的輸入框捲到哪裡收短,收回來之後游標就捲不見了。
 * 先記下來,算完還回去(`lib/overflow-judge.ts` 量的時候也這樣做)。
 */
export function keepTyping<T>(size: () => T): T {
  const typing = document.activeElement, at = typing?.scrollLeft, atEnd = at && at > typing!.scrollWidth - typing!.clientWidth - 2, result = size()
  // 本來就捲到底的(游標在最後)留在底:旁邊先變窄的那一格,瀏覽器已經把位置收短過
  if (at) typing!.scrollLeft = atEnd ? typing!.scrollWidth : at
  return result
}
