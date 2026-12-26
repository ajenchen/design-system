import { flushSync } from 'react-dom'

/**
 * @internal — 量了大小、又把結果留著用的地方,藏起來(自己或外層 `display: none`)時怎麼辦的唯一做法。
 * 藏著時量到的都是 0,不是真的 0:記下來的話,切回來第一格先照 0 畫、下一格才改回來。
 * 把量測函式包一層再交給觀察者:`el` 藏著時不量,留著藏之前的;再出現的那一次在畫之前量完、畫好
 *(第一次打開,或藏著時寬度變了,也是同一格就對)。一直看得到時跟直接呼叫 `measure` 一樣。
 * `onShown` = 再出現時先做的事(例:補一次捲動位置)。`el` 要有自己的盒子,不能是 `display: contents`。
 */
export function whenLaidOut<A extends unknown[]>(el: Element, measure: (...args: A) => void, onShown?: () => void): (...args: A) => void {
  let shown = isLaidOut(el)
  return (...args) => {
    const wasShown = shown
    shown = isLaidOut(el)
    if (!shown) return
    if (wasShown) { measure(...args); return }
    onShown?.()
    flushSync(() => measure(...args))
  }
}

/** @internal 此刻有沒有版面(沒有 = 自己或外層 `display: none`) */
export const isLaidOut = (el: Element): boolean => el.getClientRects().length > 0

/** @internal 寬高都不是 0。比 `isLaidOut` 嚴:外層用寬度收成 0 來收合時也算看不到,給遇到寬 0 就會壞的東西用(圖表、可縮放的圖) */
export const hasSize = (el: Element | null): boolean => !!el && el.clientWidth > 0 && el.clientHeight > 0
