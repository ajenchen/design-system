import * as React from 'react'
import { useInsertionEffect, useRef } from 'react'

/** @internal 事件要讀的最新值:畫面換上時才寫(同 effect 之前),還沒換上的那一遍不算 */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  useInsertionEffect(() => { ref.current = value })
  return ref
}

/**
 * @internal 要用 `useLayoutEffect` 一律從這裡拿。瀏覽器裡就是 React 的那一支;伺服器端先畫時它本來就不跑,
 * React 18 開發版卻每處印一次警告,換成同樣不跑、也不警告的 `useEffect`
 */
export const useLayoutEffect = typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect
