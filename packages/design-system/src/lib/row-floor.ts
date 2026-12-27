/**
 * @internal — 欄位在窄排裡最窄多寬的上限,與包著它的那一排最窄多寬(BL-1372、BL-1374、BL-1384)。依內容寬的標籤列與頭像堆疊由 `lib/hug-room.ts` 分寬。
 *
 * 一、最窄寬最多到「整排扣掉旁邊壓到底還佔的寬」,寫成 `--field-room`,那一排不凸出:旁邊是按鈕、自己寫了下限的標題時沒有東西能讓,欄位只拿剩下的寬。寫成 `100% - 96px`:整排變寬變窄不必重寫,旁邊換了才重寫。
 *    用量的,不在 css 裡認旁邊的 class:認不全,`:has()` 配 `[style*=…]` 還會讓整頁每改一次行內樣式就重查一遍。
 * 二、欄位包在一排裡、那一排再排在另一排裡,而且使用端寫了 `min-w-0`:那一排會先被旁邊的長標題壓到比欄位窄,箭頭跑到框外。
 * 那一排的下限換成裡面每個東西的下限加起來(不超過它自己沒被壓時的寬),由裡到外,改由標題讓;一樣最多到外面那排扣掉旁邊的。
 * 使用端寫了別的下限、自己要裁切(`overflow`)、或不讓那一排縮的不動。規則 `components/Field/field-controls.spec.md`「寬度軸」。
 */

import { useInsertionEffect, useLayoutEffect, useRef, type Ref } from 'react'
import { capWrapped, inFlow, inRow, marginPx, SQUEEZED, wordsPx } from '@/design-system/lib/hug-room'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { inStep, type Run } from '@/design-system/lib/in-step'
import { keepTyping, layoutContentInlineSize, layoutInlineSize } from '@/design-system/lib/layout-box'

/** 欄位的最窄寬(`min(100% - 58px, 50px)`)後面那個數字;前面那個跟著那一排變 */
const floorPx = (el: HTMLElement): number => parseFloat(getComputedStyle(el).minWidth.split(',')[1]) || 0
/**
 * 那一排此刻:[`but` 旁邊的東西連間隔與外距佔多寬, 連 `but` 一共多寬]。一次讀完:每多壓一次就多排版一次。
 * `butPx` = `but` 是還沒寫下限的小排時,它要多寬。`but` 自己的外距也要扣:它不算在那個寬裡
 */
const leastPx = (row: HTMLElement, but: Element, butPx?: number): [beside: number, inside: number] => {
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  let beside = wordsPx(row, gap), own = 0
  for (const kid of inFlow(row)) {
    const px = Math.max(kid === but && butPx || layoutInlineSize(kid), floorPx(kid))
    beside += marginPx(kid)
    if (kid === but) own = px
    else beside += gap + px
  }
  return [beside, beside + own]
}

/** 我們寫過下限的那一排:[使用端自己的行內值, 我們寫的, 哪個欄位寫的]。同一排的欄位共用:哪一個變了,就由它重算 */
const floors = new WeakMap<HTMLElement, [string, string, HTMLElement]>()
/** 換成 `to`:0 = 使用端的、1 = 我們寫的(中途自己改過的不蓋掉) */
const swap = (row: HTMLElement, to: 0 | 1): void => {
  const pair = floors.get(row)
  if (pair && row.style.minWidth === pair[1 - to]) row.style.minWidth = pair[to]
}
/** 自己寫的還給使用端,有還回 `true`;別的欄位寫的不動 */
const giveBack = (row: HTMLElement, el: HTMLElement): boolean => {
  if (floors.get(row)?.[2] !== el) return false
  swap(row, 0)
  return floors.delete(row)
}

/** 掛著的:外框 → [它外面的每一排, 怎麼量] */
const live = new Map<HTMLElement, [HTMLElement[], Run]>()
/** 裡面有東西變了、要重算的那幾排;量的時候換成記正在量的 */
const busy = new Set<Node | null>()
/** 在那幾排裡的欄位一起重算 */
const flush = (): void => {
  if (busy.size) keepTyping(() => {
    // 不在頁面上的(複製出來的)拿掉
    const runs = [...live].filter(([el, [all]]) => (el.isConnected || !live.delete(el)) && all.some((row) => busy.has(row))).map(([, [, fit]]) => fit())
    busy.clear()
    inStep(runs)
    layoutInlineSize(document.body) // 當場排完版:尺寸通知送到一半時,瀏覽器才不會拿舊的寬通知下一個,再多送一輪
  })
}
/** 旁邊的東西之後變寬變窄都重算;藏著掛上、後來才顯示的那一次也由大小的變動叫醒 */
const newSizes = () => new ResizeObserver((entries) => {
  for (const { target } of entries) busy.add(target.parentElement)
  flush()
})
/** 整頁共用:一次改很多排的寬(拖欄寬、改視窗寬)時,一個回呼就拿到每一排的通知,才能一起量 */
let sizes: ResizeObserver, kids: MutationObserver
/** 自己一個的 */
const own = new WeakMap<HTMLElement, ResizeObserver>()
/**
 * 開始看旁邊的大小。此刻沒有最窄寬的不看。
 * 同一排有自己分寬的標籤列或頭像堆疊(`lib/hug-room.ts`;表格格子裡的不分)時自己建一個:通知照建立的先後送,要排在它們後面。
 * 排在前面的話,它們接著改寬,這邊看著的同一層就送不完,頁面會收到「ResizeObserver loop」
 */
const watch = (el: HTMLElement): void => {
  const [all] = live.get(el) ?? [[]], top = all[all.length - 1]
  if (!top || !floorPx(el)) return
  if (top.querySelector('.w-fit[data-field-mode]') && !el.closest('[data-column-id]')) { if (!own.has(el)) own.set(el, newSizes()) }
  const to = own.get(el) ?? (sizes ??= newSizes())
  for (const row of all) for (const kid of row.children) to.observe(kid)
}
/** 最晚在繪製前重算那個欄位在的那一排。現在才有最窄寬的(標籤列晚一步寫),從這時起也看旁邊的大小 */
const ask = ({ target }: { target: EventTarget | null }): void => {
  busy.add((target as Node).parentNode)
  queueMicrotask(() => { watch(target as HTMLElement); flush() })
}

const enroll = (el: HTMLElement): void => {
  // 多一個少一個都重算
  kids ??= new MutationObserver((records) => {
    for (const { target } of records) busy.add(target)
    live.forEach(([all], el) => { if (all.some((row) => busy.has(row))) watch(el) })
    flush()
  })
  const all: HTMLElement[] = []
  for (let row = el.parentElement!; inRow(row); row = row.parentElement!) all.push(row)
  /** 每一步只讀或只寫(`lib/in-step.ts` inStep):大家做完這一步才走下一步,幾百個一起量也只排版幾次 */
  const fit: Run = function* () {
    all.forEach((row) => swap(row, 0))
    yield
    const rows: HTMLElement[] = [], floor = floorPx(el)
    const top = all[all.length - 1]
    // 此刻沒有最窄寬的(標籤列還沒寫)不量,寬也不讀;寫了會通知(`setFillFloor`)。
    // 現在比最窄寬多 8 以上(沒量到時的預設就是扣 8),要守的那幾排又都裝得下裡面的東西:怎麼算都碰不到,不必量
    let roomy = !floor || layoutInlineSize(el) >= floor + 8, kid: HTMLElement = el, need = 0
    if (floor) for (const row of all) {
      const { flexWrap, minWidth, overflowX, flexShrink } = getComputedStyle(row)
      rows.push(row)
      // 可以換行的一排照量:換不換到下一行看的是最窄寬,換下去之後變寬,就再也不會重算
      roomy &&= flexWrap === 'nowrap'
      // 到此為止、這一排不替它守:外面沒有橫排了、使用端沒寫 `min-width: 0`、自己裁切、不縮(例:表格的儲存格)
      if (row === top || minWidth !== '0px' || overflowX !== 'visible' || flexShrink === '0') break
      roomy &&= leastPx(row, kid)[1] <= layoutContentInlineSize(row) + 0.05
      kid = row
    }
    const last = rows[rows.length - 1]
    // 同排有依內容寬的欄位:它分寬時要讀這幾排的最窄寬(`lib/hug-room.ts`),碰不到也要寫
    if (rows[1] && last.querySelector('.w-fit[data-field-mode]')) roomy = false
    yield
    // 還沒輪到的先放回去:旁邊的量的時候要看得到
    all.forEach((row, i) => { if (roomy || i > rows.length - 2) giveBack(row, el); swap(row, 1) })
    if (roomy) return
    // 最外面同一排的輪流:一個壓扁的時候,別的會讀到它
    do yield; while (busy.has(top))
    busy.add(top)
    rows.forEach((row) => swap(row, 0))
    yield
    capWrapped(el)
    kid = el
    for (const row of rows) {
      const { style } = row, was = style.cssText
      if (row !== last) style.flex = 'none'
      yield
      const full = layoutInlineSize(row)
      yield
      style.cssText = was + SQUEEZED
      yield
      const [beside, inside] = leastPx(row, kid, need), room = `100% - ${beside}px`, whole = inside + layoutInlineSize(row)
      yield
      style.cssText = was
      if (kid !== el) { const own = kid.style.minWidth; kid.style.minWidth = `min(${room}, ${need}px)`; floors.set(kid, [own, kid.style.minWidth, el]) }
      else el.style.setProperty('--field-room', room)
      yield
      kid = row
      need = Math.min(full, whole)
    }
    busy.delete(top)
  }
  for (const row of all) kids.observe(row, { childList: true })
  live.set(el, [all, fit])
  ask({ target: el })
  el.addEventListener('field-min', ask)
}
/** 這一次提交裡有欄位、還沒量 */
let fresh = false

/**
 * 掛在欄位外框上(依內容寬的標籤列與頭像堆疊沒有最窄寬,不作用)。
 * 一次提交裡第一個跑到 layout effect 的欄位替大家一起量完:外層的 layout effect 當場讀到的就是定案的寬(同 `OverflowIndicator/overflow-tag-list.tsx`)。
 */
export function useRowFloor(ref?: Ref<HTMLDivElement>) {
  const frame = useRef<HTMLDivElement>(null)
  useInsertionEffect(() => { fresh = true })
  useLayoutEffect(() => {
    const el = frame.current
    // 沒有 ResizeObserver 的測試環境不做
    if (!el || typeof ResizeObserver === 'undefined') return
    if (fresh) {
      fresh = false
      // 別人的 ref 還沒接上:從畫面找
      for (const node of document.querySelectorAll<HTMLElement>('[data-field-mode][style*="--field-min"]')) if (!live.has(node) && node.getClientRects()[0]) enroll(node)
      flush()
    }
    // 純顯示的沒有行內樣式,表格裡很多:先擋掉
    if (el.style.length && !live.has(el)) enroll(el)
    watch(el)
    return () => {
      own.get(el)?.disconnect()
      own.delete(el)
      // 還了的那幾排,留在裡面的別的欄位補寫;外面那一排的也重算,它們留的寬看這一排最少要多寬
      live.get(el)?.[0].forEach((row) => { if (giveBack(row, el)) busy.add(row).add(row.parentNode) })
      live.delete(el)
      queueMicrotask(flush)
    }
  })
  return useComposedRefs<HTMLDivElement>(frame, ref)
}
