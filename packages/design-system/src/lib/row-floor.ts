/**
 * @internal — 欄位在窄排裡最窄多寬的上限,與包著它的那一排最窄多寬(BL-1372、BL-1374、BL-1384)。依內容寬的標籤列與頭像堆疊由 `lib/hug-room.ts` 分寬。
 *
 * 一、最窄寬最多到「整排扣掉旁邊壓到底還佔的寬」,寫成 `--field-room`,那一排不凸出:旁邊是按鈕、自己寫了下限的標題時沒有東西能讓,欄位只拿剩下的寬。寫成 `100% - 96px`:整排變寬變窄不必重寫,旁邊換了才重寫。
 *    用量的,不在 css 裡認旁邊的 class:認不全,`:has()` 配 `[style*=…]` 還會讓整頁每改一次行內樣式就重查一遍。
 * 二、欄位包在一排裡、那一排再排在另一排裡,而且使用端寫了 `min-w-0`:那一排會先被旁邊的長標題壓到比欄位窄,箭頭跑到框外。
 * 那一排的下限換成裡面每個東西的下限加起來(不超過它自己沒被壓時的寬),由裡到外,改由標題讓;一樣最多到外面那排扣掉旁邊的。
 * 使用端寫了別的下限、自己要裁切(`overflow`)、或不讓那一排縮的不動。規則 `components/Field/field-controls.spec.md`「寬度軸」。
 */

import { useLayoutEffect, useRef, type Ref } from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { keepTyping, layoutBorderBox, layoutInlineSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'

/** 橫排的 flex 容器 */
export const inRow = (el: HTMLElement | null): boolean => {
  if (!el) return false
  const cs = getComputedStyle(el)
  return cs.display.endsWith('flex') && !cs.flexDirection.startsWith('column')
}

/** 排在同一排裡、佔位的直屬子元素 */
export const inFlow = (row: HTMLElement): HTMLElement[] =>
  (Array.from(row.children) as HTMLElement[]).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute')

/** 暫時加上樣式、讀一個寬、放回去 */
const under = (row: HTMLElement, css: string, read: () => number): number => {
  const { style } = row, was = style.cssText
  style.cssText += css
  const px = read()
  style.cssText = was
  return px
}
const SQUEEZED = ';flex:none;width:0;min-width:0'
/**
 * 哪個東西自己的寬都沒算到的:外距,與直接寫在排裡的字(沒有包元素)連它的間隔。`wordsPx` = 字最多留多寬,0 = 壓到底(自己折行)。
 * 外距要壓到底才讀:`auto` 的外距平常把空位都吃掉
 */
export const loosePx = (row: HTMLElement, gap: number, wordsPx: number): number => {
  const words = Array.from(row.childNodes).filter((node) => node.nodeType === 3 && node.textContent!.trim()), range = document.createRange()
  const margins = () => inFlow(row).reduce((sum, el) => sum + layoutOuterInlineSize(el) - layoutBorderBox(el).width, 0)
  return (margins() && under(row, SQUEEZED, margins)) + (words[0] ? under(row, wordsPx ? ';white-space:nowrap' : SQUEEZED, () => words.reduce((sum, node) => {
    range.selectNode(node)
    // 畫面上的寬換回版面上的(正在縮放進場時兩個不同)
    return sum + gap + Math.min(wordsPx || Infinity, range.getBoundingClientRect().width * row.offsetWidth / (row.getBoundingClientRect().width || 1) || 0)
  }, 0)) : 0)
}

/**
 * 那一排壓到底時:[`but` 旁邊的東西連間隔與外距最少佔多寬, 整排最少多寬(含自己的內距)]。一次壓、一次讀完:每多壓一次就多排版一次,欄位多的頁面掛上會變慢。
 * 欄位的最窄寬(`min(100% - 58px, 50px)`)跟著那一排變,直接讀後面那個數字;`butPx` = `but` 是還沒寫下限的小排時,它要多寬。
 */
const leastPx = (row: HTMLElement, but: Element, butPx?: number): [beside: number, whole: number] => {
  const { style } = row, was = style.cssText, gap = parseFloat(getComputedStyle(row).columnGap) || 0, range = document.createRange()
  style.cssText += SQUEEZED
  let beside = 0, own = 0
  for (const kid of inFlow(row)) {
    const cs = getComputedStyle(kid), px = Math.max(kid === but && butPx !== undefined ? butPx : layoutInlineSize(kid), parseFloat(cs.minWidth.split(',')[1]) || 0)
    beside += (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0) // `but` 自己的外距也要扣:它不算在那個寬裡
    if (kid === but) own = px
    else beside += gap + px
  }
  // 直接寫在排裡、沒有包元素的字
  for (const node of row.childNodes) if (node.nodeType === 3 && node.textContent!.trim()) {
    range.selectNode(node)
    beside += gap + (range.getBoundingClientRect().width * row.offsetWidth / (row.getBoundingClientRect().width || 1) || 0)
  }
  const whole = beside + own + layoutInlineSize(row)
  style.cssText = was
  return [beside, whole]
}

/** 我們寫過下限的那一排:[使用端自己的行內值, 我們寫的]。同一排的欄位共用:哪一個變了,就由它重算 */
const floors = new WeakMap<HTMLElement, [string, string]>()

/** 掛在欄位外框上(依內容寬的標籤列與頭像堆疊沒有最窄寬,不作用) */
export function useRowFloor(ref?: Ref<HTMLDivElement>) {
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = frame.current, rows: HTMLElement[] = []
    // 純顯示的沒有行內樣式,表格裡很多:先擋掉
    if (!el?.style.length) return
    for (let row = el.parentElement!; inRow(row); row = row.parentElement!) rows.push(row)
    if (!rows[0] || !getComputedStyle(el).minWidth.includes(',')) return
    /** 先還給使用端(中途自己改過的不蓋掉);`on` 有值才重算 */
    const fit = (on?: unknown) => keepTyping(() => {
      for (const row of rows) {
        const [own, wrote] = floors.get(row) ?? []
        if (wrote && row.style.minWidth === wrote) row.style.minWidth = own!
        floors.delete(row)
      }
      if (!on) return
      let kid: HTMLElement = el, need = 0
      for (const row of rows) {
        const { style } = row, { minWidth, overflowX, flexShrink } = getComputedStyle(row), css = style.cssText
        const hold = row !== rows[rows.length - 1] && minWidth === '0px' && overflowX === 'visible' && flexShrink !== '0'
        let full = 0
        if (hold) { style.flex = 'none'; full = layoutInlineSize(row); style.cssText = css }
        const [beside, whole] = leastPx(row, kid, kid === el ? undefined : need), room = `100% - ${beside}px`
        // 沒變就不寫:整排變寬變窄時這個字串不變
        if (kid !== el) { floors.set(kid, [kid.style.minWidth, '']); kid.style.minWidth = `min(${room}, ${need}px)`; floors.get(kid)![1] = kid.style.minWidth }
        else if (el.style.getPropertyValue('--field-room') !== room) el.style.setProperty('--field-room', room)
        if (!hold) return
        kid = row
        need = Math.min(full, whole)
      }
    })
    // 外面沒有別排、現在又比最窄寬多 8 以上(沒量到時的預設就是扣 8):怎麼算都碰不到最窄寬,不量也不寫。只讀不寫,一頁幾十個欄位才共用同一次排版;之後變窄了由大小的變動叫醒。
    // 可以換行的一排照量:換不換到下一行看的是最窄寬,換下去之後變寬,就再也不會重算
    const check = () => { if (rows[1] || getComputedStyle(rows[0]).flexWrap !== 'nowrap' || !(layoutInlineSize(el) >= parseFloat(getComputedStyle(el).minWidth.split(',')[1]) + 8)) fit(rows) }
    // 旁邊的東西之後變寬變窄、多一個少一個都重算;藏著掛上、後來才顯示的那一次也由大小的變動叫醒
    const sizes = new ResizeObserver(() => { check(); layoutInlineSize(el) })
    const watch = () => {
      for (const row of rows) {
        kids.observe(row, { childList: true })
        for (const kid of row.children) sizes.observe(kid)
      }
      check()
    }
    const kids = new MutationObserver(watch)
    watch()
    return () => { sizes.disconnect(); kids.disconnect(); if (rows[1]) fit() }
  })
  return useComposedRefs<HTMLDivElement>(frame, ref)
}
