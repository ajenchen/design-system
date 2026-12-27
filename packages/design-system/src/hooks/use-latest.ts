import { useInsertionEffect, useRef } from 'react'

/** @internal 事件要讀的最新值:畫面換上時才寫(同 effect 之前),還沒換上的那一遍不算 */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  useInsertionEffect(() => { ref.current = value })
  return ref
}
