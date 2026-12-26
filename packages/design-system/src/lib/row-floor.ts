/**
 * @internal — 包著欄位的那一排最窄多寬(BL-1372、BL-1384)。所有沒有標籤的欄位共用;有標籤的多選與多人欄由 `lib/hug-room.ts` 分寬。
 *
 * 欄位包在一排裡、那一排再排在另一排裡,而且使用端寫了 `min-w-0`:那一排會先被旁邊的長標題壓到比欄位窄,箭頭跑到框外。
 * 那一排的下限換成裡面每個東西的下限加起來(不超過它自己沒被壓時的寬),由裡到外,改由標題讓;外面那排連這個都放不下時,最多到它扣掉一段間隔(標題讓到 0 時間隔還在,同 fieldWidthStyle)。
 * 使用端寫了別的下限、自己要裁切(`overflow`)、或不讓那一排縮的不動。規則 `components/Field/field-controls.spec.md`「寬度軸」。
 */
import { useLayoutEffect, useRef, type Ref } from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { layoutInlineSize } from '@/design-system/lib/layout-box'

/** 橫排的 flex 容器 */
export const inRow = (el: HTMLElement | null): boolean => {
  if (!el) return false
  const cs = getComputedStyle(el)
  return cs.display.endsWith('flex') && !cs.flexDirection.startsWith('column')
}

/** 排在同一排裡、佔位的直屬子元素 */
export const inFlow = (row: HTMLElement): HTMLElement[] =>
  (Array.from(row.children) as HTMLElement[]).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute')

/** 掛在沒有標籤的欄位外框上 */
export function useRowFloor(ref?: Ref<HTMLDivElement>) {
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = frame.current, rows: HTMLElement[] = [], was: [CSSStyleDeclaration, string, string][] = []
    // 純顯示的沒有行內樣式,表格裡很多:先擋掉
    if (!el?.style.length) return
    for (let row = el.parentElement!; inRow(row) && inRow(row.parentElement); row = row.parentElement!) rows.push(row)
    if (!rows[0] || !getComputedStyle(el).minWidth.includes(',')) return
    /** 先還給使用端(中途自己改過的不蓋掉);`on` 有值才重算 */
    const fit = (on?: unknown) => {
      for (const [style, own, wrote] of was.splice(0)) if (style.minWidth === wrote) style.minWidth = own
      for (const row of on ? rows : []) {
        const { style } = row, { minWidth, overflowX, flexShrink, columnGap } = getComputedStyle(row), own = style.minWidth, css = style.cssText, gap = parseFloat(columnGap) || 0
        if (minWidth !== '0px' || overflowX !== 'visible' || flexShrink === '0') return
        style.flex = 'none'
        const full = layoutInlineSize(row)
        // 壓到底,每個東西剩下的寬就是它的下限;`min(100%, 50px)` 這種跟著那一排變,直接讀後面那個數字
        style.width = '0'
        const floor = inFlow(row).reduce((px, kid) => px + gap + Math.max(layoutInlineSize(kid), parseFloat(getComputedStyle(kid).minWidth.split(',')[1]) || 0), layoutInlineSize(row) - gap)
        style.cssText = css
        style.minWidth = `min(100% - 8px, ${Math.min(full, floor)}px)`
        was.push([style, own, style.minWidth])
      }
    }
    // 旁邊的東西之後變寬變窄、多一個少一個都重算;藏著掛上、後來才顯示的那一次也由大小的變動叫醒
    const sizes = new ResizeObserver(fit)
    const watch = () => {
      for (const row of rows) {
        kids.observe(row, { childList: true })
        for (const kid of row.children) sizes.observe(kid)
      }
      fit(rows)
    }
    const kids = new MutationObserver(watch)
    watch()
    return () => { sizes.disconnect(); kids.disconnect(); fit() }
  })
  return useComposedRefs<HTMLDivElement>(frame, ref)
}
