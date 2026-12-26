/**
 * @internal — 欄位在窄排裡最窄多寬的上限,與包著它的那一排最窄多寬(BL-1372、BL-1374、BL-1384)。依內容寬的標籤列與頭像堆疊由 `lib/hug-room.ts` 分寬。
 *
 * 一、同排有三樣以上(標題、按鈕、別的欄位)時,最窄寬最多到「整排扣掉旁邊壓到底還佔的寬」,寫成 `--hug-room`,那一排不凸出(兩樣的由 field.css 判斷)。寫成 `100% - 96px`:整排變寬變窄不必重寫,旁邊換了才重寫。
 * 二、欄位包在一排裡、那一排再排在另一排裡,而且使用端寫了 `min-w-0`:那一排會先被旁邊的長標題壓到比欄位窄,箭頭跑到框外。
 * 那一排的下限換成裡面每個東西的下限加起來(不超過它自己沒被壓時的寬),由裡到外,改由標題讓;一樣最多到外面那排扣掉旁邊的。
 * 使用端寫了別的下限、自己要裁切(`overflow`)、或不讓那一排縮的不動。規則 `components/Field/field-controls.spec.md`「寬度軸」。
 */
import { useLayoutEffect, useRef, type Ref } from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { keepTyping, layoutInlineSize } from '@/design-system/lib/layout-box'

/** 橫排的 flex 容器 */
export const inRow = (el: HTMLElement | null): boolean => {
  if (!el) return false
  const cs = getComputedStyle(el)
  return cs.display.endsWith('flex') && !cs.flexDirection.startsWith('column')
}

/** 排在同一排裡、佔位的直屬子元素 */
export const inFlow = (row: HTMLElement): HTMLElement[] =>
  (Array.from(row.children) as HTMLElement[]).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute')

/** 那一排壓到底時,裡面每個東西連間隔最少佔多寬。欄位的最窄寬(`min(100% - 8px, 50px)`)跟著那一排變,直接讀後面那個數字。`but` = 除了它;沒給 = 整排最少多寬(含自己的內距) */
const leastPx = (row: HTMLElement, but?: Element): number => {
  const { style } = row, css = style.cssText, gap = parseFloat(getComputedStyle(row).columnGap) || 0
  style.cssText += ';flex:none;width:0;min-width:0'
  const px = inFlow(row).reduce((sum, kid) => (kid === but ? sum : sum + gap + Math.max(layoutInlineSize(kid), parseFloat(getComputedStyle(kid).minWidth.split(',')[1]) || 0)), but ? 0 : layoutInlineSize(row) - gap)
  style.cssText = css
  return px
}

/** 掛在欄位外框上(依內容寬的標籤列與頭像堆疊沒有最窄寬,不作用) */
export function useRowFloor(ref?: Ref<HTMLDivElement>) {
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = frame.current, rows: HTMLElement[] = [], was: [CSSStyleDeclaration, string, string][] = []
    // 純顯示的沒有行內樣式,表格裡很多:先擋掉
    if (!el?.style.length) return
    for (let row = el.parentElement!; inRow(row); row = row.parentElement!) rows.push(row)
    if (!rows[0] || !getComputedStyle(el).minWidth.includes(',')) return
    /** 先還給使用端(中途自己改過的不蓋掉);`on` 有值才重算 */
    const fit = (on?: unknown) => keepTyping(() => {
      for (const [style, own, wrote] of was.splice(0)) if (style.minWidth === wrote) style.minWidth = own
      if (!on) return
      // 兩樣的由 field.css 判斷。沒變就不寫:整排變寬變窄時這個字串不變
      const room = inFlow(rows[0])[2] ? `100% - ${leastPx(rows[0], el)}px` : ''
      if (el.style.getPropertyValue('--hug-room') !== room) el.style.setProperty('--hug-room', room)
      for (const row of rows.slice(0, -1)) {
        const { style } = row, { minWidth, overflowX, flexShrink } = getComputedStyle(row), own = style.minWidth, css = style.cssText
        if (minWidth !== '0px' || overflowX !== 'visible' || flexShrink === '0') return
        style.flex = 'none'
        const full = layoutInlineSize(row)
        style.cssText = css
        style.minWidth = `min(100% - ${leastPx(row.parentElement!, row)}px, ${Math.min(full, leastPx(row))}px)`
        was.push([style, own, style.minWidth])
      }
    })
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
