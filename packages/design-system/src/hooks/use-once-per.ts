import * as React from 'react'

/**
 * @internal effect 裡「這組值已經做過了嗎」:第一次問是 true,同一組再問是 false。
 * React 把整塊藏起來再打開(`Activity`)、嚴格模式多跑一次時,依賴沒變的 effect 也會重跑。捲到起點、重設使用者動過的狀態只該在值真的變了時做,
 * 不然使用者停的位置會不見。要量版面、掛監聽的 effect 不用它:那些重跑才對。
 */
export function useOncePer(): (...now: unknown[]) => boolean {
  return React.useState(() => {
    let done: unknown[] | undefined
    return (...now: unknown[]) => {
      if (done && now.every((value, i) => Object.is(value, done![i]))) return false
      done = now
      return true
    }
  })[0]
}
