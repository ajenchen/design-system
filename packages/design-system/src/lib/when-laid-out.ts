import { flushSync } from 'react-dom'

/**
 * @internal — 量了大小、又把結果留著用的地方,藏起來(自己或外層 `display: none`)時怎麼辦的唯一做法。
 * 藏著時量到的都是 0,不是真的 0:記下來的話,切回來第一格先照 0 畫、下一格才改回來。
 * 把量測函式包一層再交給觀察者:`el` 藏著時不量,留著藏之前的;再出現的那一次在畫之前量完、畫好
 *(第一次打開,或藏著時寬度變了,也是同一格就對)。一直看得到時跟直接呼叫 `measure` 一樣。
 * `onShown` = 再出現時先做的事(例:補一次捲動位置)。`el` 要有自己的盒子,不能是 `display: contents`。
 */
export function whenLaidOut<A extends unknown[]>(el: Element, measure: (...args: A) => void, onShown?: () => void): (...args: A) => void {
  let hidden = !isLaidOut(el)
  return (...args) => {
    const wasHidden = hidden
    hidden = !isLaidOut(el)
    if (hidden) return
    if (!wasHidden) { measure(...args); return }
    onShown?.()
    flushSync(() => measure(...args))
  }
}

/** @internal 此刻有沒有版面(沒有 = 自己或外層 `display: none`) */
export const isLaidOut = (el: Element): boolean => el.getClientRects().length > 0
