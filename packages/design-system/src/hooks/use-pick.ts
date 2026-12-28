import * as React from 'react'
import { useLatest } from '@/design-system/hooks/effects'

/**
 * @internal 改值就通知的控件共用:改完跟現在一樣 → 沒有變,不通知(收清單、還焦點由呼叫端照做)。
 * 產品晚一點才換上時,手上還是舊的值:中間送過別的就照送,最後一下才算數。所以改值的每一條路(清除也是)都要經過這一支。
 */
export function usePick<T>(value: T, send?: (next: T) => void): (next: T | ((now: T) => T)) => void {
  const latest = useLatest({ value, send })
  // 送出、產品還沒換上的那幾次;到了的連同更早的拿掉,到的不是自己送的就全部不算
  const sent = React.useRef<T[]>([])
  React.useEffect(() => { sent.current = sent.current.slice(sent.current.indexOf(value) + 1 || Infinity) }, [value])
  return React.useCallback((next) => {
    const now = latest.current.value
    const picked = typeof next === 'function' ? (next as (now: T) => T)(now) : next
    if (picked === now && [now, ...sent.current].pop() === now) return
    sent.current.push(picked)
    latest.current.send?.(picked)
  }, [latest])
}
