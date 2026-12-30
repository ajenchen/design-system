/**
 * @internal — 整頁一起量、一起重畫(BL-1375、BL-1376);做法寫在 `inStep`。
 */

import { flushSync } from 'react-dom'

/** 量一排、必要時換個樣子再量、最後重畫。讀跟寫各自成一步,步與步之間 `yield`:讀 → 寫 → 讀 → 放回 → 讀。重畫會改到大小(多出或收掉東西)的回 `true` */
export type Run = () => Generator<void, boolean | void>

/** 看著的 → 有動就叫誰 */
const told = new Map<Element, Set<() => void>>()
/** 有人要看外框的;其餘看內容寬 */
const outer = new WeakSet<Element>()
const due = new Set<Run>()
/** 下一格才(重新)開始看的 */
const late = new Set<Element>()
let observer: ResizeObserver

/**
 * 整頁一起量、一起重畫。
 * 每一步大家都做完才走下一步:一百排各自「換樣子、量、放回、重畫」,瀏覽器要排版幾百次;一起走只要幾次。
 */
export function inStep(runs: ReturnType<Run>[]): boolean {
  let resizes = false
  while (runs.length) runs = runs.filter((run) => {
    const { done, value } = run.next()
    resizes ||= !!value
    return !done
  })
  return resizes
}

/** 一排出錯不連累別排(別排要走完,換過的樣子才會放回);錯照樣丟出去 */
function* guarded(run: ReturnType<Run>): ReturnType<Run> {
  try { return yield* run } catch (error) { queueMicrotask(() => { throw error }) }
}

/** @internal 重畫前後各量一次,看大小變了沒 */
export const sizeOf = (el: Element): string => { const { width, height } = el.getBoundingClientRect(); return width + '/' + height }

function flush() {
  const runs = [...due].map((run) => guarded(run()))
  due.clear()
  // 拿掉的子元素不留著(看 parentNode:掛在 ShadowRoot 最外層的沒有 parentElement,但還在畫面上)
  for (const el of told.keys()) if (!el.parentNode) told.delete(el)
  let before: [Element, string][] = []
  flushSync(() => { if (inStep(runs)) before = [...told.keys()].map((el) => [el, sizeOf(el)]) })
  // 重畫改到看著的東西:瀏覽器這一輪不會再送,會往頁面丟「ResizeObserver loop」錯誤 → 先不看,下一格再接著看
  for (const [el, was] of before) if (sizeOf(el) !== was) {
    observer.unobserve(el)
    later(el)
  }
}

/** 通知送到一半時才開始看也會丟同一種錯誤,所以一律從下一次 rAF 開始 */
function later(el: Element) {
  if (!late.size) requestAnimationFrame(() => {
    for (const el of late) if (told.has(el)) {
      observer.unobserve(el) // 重看一次 = 再通知一次
      observer.observe(el, { box: outer.has(el) ? 'border-box' : 'content-box' })
    }
    late.clear()
  })
  late.add(el)
}

/** 用法同 ResizeObserver;`again` = 不是大小變的(增減、改字、換間距)也要做 */
export type Sizes = Pick<ResizeObserver, 'observe' | 'disconnect'> & { again: () => void }

/** 沒有 `ResizeObserver` 的環境(產品的單元測試):那裡沒有版面,不看 */
const unwatched: Sizes = { observe() {}, disconnect() {}, again() {} }

/** @internal 一頁只會有一排的(檢視器縮圖列):自己看、自己重畫,不必帶著整頁一起走的那一套 */
export function ownSizes(run: Run): Sizes {
  if (typeof ResizeObserver === 'undefined') return unwatched
  const again = () => queueMicrotask(() => flushSync(() => inStep([run()])))
  return Object.assign(new ResizeObserver(again), { again })
}

/** 寫在外面:在 `sharedSizes` 裡面建的話,這個不會消失的觀察會一直抓著第一個使用者的元素 */
const tellAll = (entries: ResizeObserverEntry[]) => { for (const { target } of entries) told.get(target)?.forEach((again) => again()) }
/** @internal 整頁共用一個:一輪通知裡有事的一起做、只重畫一次 */
export function sharedSizes(run: Run): Sizes {
  if (typeof ResizeObserver === 'undefined') return unwatched
  observer ??= new ResizeObserver(tellAll)
  let first: Element | undefined
  // 排進這一輪一起做(同一件事只做一次),在繪製前
  const again = () => {
    // 視窗改寬:每一排各收到一次事件,同一格又會收到尺寸通知 → 併進那一輪(重看一次 = 一定會通知),不多做一輪
    if (first && window.event?.type === 'resize') return later(first)
    if (!due.size) queueMicrotask(flush)
    due.add(run)
  }
  return {
    again,
    observe(el, options) {
      const all = told.get(el) ?? new Set()
      if (all.has(again)) return
      told.set(el, all.add(again))
      if (options) outer.add(el)
      first ??= el
      later(el)
    },
    disconnect() {
      told.forEach((all, el) => { if (all.delete(again) && !all.size) { told.delete(el); observer.unobserve(el) } })
    },
  }
}
