import * as React from 'react'
import { flushSync } from 'react-dom'
import { isLaidOut } from '@/design-system/lib/when-laid-out'

// 看著的元素 → 上次看不看得到、再出現時叫誰。整頁共用一個觀察:一次切回來好幾個時一起畫,各畫各的會每個都重排一次
// (2026-12-26 實測 200 支滑桿一起切回來 82.5 對 222 毫秒)
const watched = new Map<Element, { shown: boolean; isShown: (el: Element) => boolean; next: () => void }>()
let observer: ResizeObserver | undefined

function onResize(entries: ResizeObserverEntry[]) {
  const back: (() => void)[] = []
  for (const { target } of entries) {
    const item = watched.get(target)
    if (!item) continue
    const shown = item.isShown(target)
    if (shown && !item.shown) back.push(item.next)
    item.shown = shown
  }
  // 兩步:先重新掛上(mounting),掛好再換回平常的樣子;都在這一格畫出來之前
  const step = () => back.forEach((next) => next())
  if (back.length) { flushSync(step); flushSync(step) }
}

/**
 * @internal — 裡面是第三方零件、自己量大小又沒有開關可以擋時(滑桿的把手、圖表):它藏著時照樣記下 0,切回來又晚一格才改。
 * 這種零件剛掛上時是當場量的,所以再出現的那一次,在畫之前讓它重新掛上:回傳值拿去當它的 `key`。
 * `mounting` = 正在重新掛的那一步:在畫之前就會變回 false,給要等別人先掛好才量得對的東西用(圖例剛掛上時系列還沒到)。
 * `isShown` = 怎樣算看得到,預設有版面就算;零件遇到寬 0 也會壞的(圖表)自己給。寫在元件外面,不要每次重畫都換一支。
 * `drawn` = `ref` 那個元素有沒有畫;會換的才要給(唯讀的滑桿不畫軌道)。
 */
export function useShownKeys(ref: React.RefObject<Element | null>, isShown = isLaidOut, drawn = true): [shown: number, mounting: boolean] {
  const [steps, next] = React.useReducer((n: number) => n + 1, 0)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    watched.set(el, { shown: isShown(el), isShown, next })
    const ro = observer ??= new ResizeObserver(onResize)
    ro.observe(el)
    return () => { watched.delete(el); ro.unobserve(el) }
  }, [ref, isShown, drawn])
  return [(steps + 1) >> 1, steps % 2 === 1]
}
