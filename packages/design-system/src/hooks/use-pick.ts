import * as React from 'react'
import { useLatest } from '@/design-system/hooks/effects'

const picks = new WeakSet<object>()

/**
 * @internal 改值就通知的控件共用:改完跟現在一樣 → 沒有變,不通知(收清單、還焦點由呼叫端照做)。
 * 產品晚一點才換上時,手上還是舊的值:中間送過別的就照送,最後一下才算數。所以改值的每一條路(清除也是)都要經過同一支:
 * 給的 `send` 已經是外層控件的這一支(Select 給它的清單)→ 直接用它,不在裡面再判一次(清單不知道外層清除過)。
 *
 * @param keyOf 兩個值算不算同一個(產品存回來的寫法可以不同,例少了秒;陣列、物件不能比參考)
 */
export function usePick<T>(value: T, send?: (next: T) => void, keyOf: (value: T) => unknown = (v) => v): (next: T) => void {
  const latest = useLatest({ value, send, keyOf })
  // 送出、產品還沒換上的那幾次;到了的連同更早的拿掉,到的不是自己送的就全部不算
  const sent = React.useRef<unknown[]>([])
  const key = keyOf(value)
  React.useEffect(() => { sent.current = sent.current.slice(sent.current.indexOf(key) + 1 || Infinity) }, [key])
  const pick = React.useCallback((next: T) => {
    const now = latest.current, picked = now.keyOf(next)
    if (picked === now.keyOf(now.value) && [picked, ...sent.current].pop() === picked) return
    sent.current.push(picked)
    now.send?.(next)
  }, [latest])
  picks.add(pick)
  return send && picks.has(send) ? send : pick
}
