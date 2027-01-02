import { flushSync } from 'react-dom'

/**
 * @internal — 這一下(事件處理)跑完就做 `run`,而且當場畫完,下一格畫面一定看得到。
 * 給「要等 React 先把這一下的更新畫完,才有東西可以接著開」的用:截斷提示在焦點到了才量、量完才掛上,要補開一次(tooltip.tsx、Field/field-value-tip.tsx)。
 * 為什麼不能只用 `queueMicrotask`:由程式放上焦點時(沒有按鍵或滑鼠事件在跑)React 把這次更新排到之後的工作才畫,機器忙時下一格畫面先到,提示就晚一格才出。
 * 微任務跑的時候 React 一定不在畫,所以 `flushSync` 在這裡可以用。
 */
export const flushSoon = (run: () => void): void => queueMicrotask(() => flushSync(run))
