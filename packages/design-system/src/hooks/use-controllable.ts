import { useLatest } from '@/design-system/hooks/effects'
import { useCallback, useState } from 'react'

/**
 * Controlled / Uncontrolled dual-mode state hook。
 *
 * 對齊 Radix `useControllableState` 慣例:
 * - 提供 `value` → controlled,setter 純 callback,內部不存 state
 * - 不提供 `value`(or undefined)→ uncontrolled,內部 state + callback 同步
 * - `null` 在這裡算「有給」:Select 之類的元件用它表示「空」。沒有「空」這種值的(開合、位置、日期、目前頁)呼叫時自己寫 `?? undefined`:
 *   產品把存過的值讀回來,第一次來讀到的是 null,型別又擋不住(`JSON.parse` 回 any)—— 當成沒給,不能因此畫不出來(2026-12-28)。
 *
 * 使用情境:Field / Switch / Checkbox / DataTable selection / DropdownMenu open 等
 * 雙模式 prop。
 */
export function useControllable<T>({
  value,
  defaultValue,
  onChange,
}: {
  value?: T
  defaultValue: T
  onChange?: (next: T) => void
}): [T, (next: T | ((prev: T) => T)) => void, (next: T) => boolean] {
  const isControlled = value !== undefined
  const [internal, setInternal] = useState<T>(defaultValue)
  const onChangeRef = useLatest(onChange)

  const current = isControlled ? (value as T) : internal
  // 2026-07-07 C14:setter identity 穩定化——原 deps 含 `current`,值一變 setter 就換 identity
  // (consumer 放 useEffect deps / useCallback 鏈會白重跑)。對齊 Radix useControllableState:
  // current 走 ref、setter 只依 isControlled,functional updater 讀的是畫面上那一次的值。
  const currentRef = useLatest(current)
  // 含「剛設、還沒重畫」的值;只給 putBack 比對用
  const newestRef = useLatest(current)

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const computed =
        typeof next === 'function' ? (next as (prev: T) => T)(currentRef.current) : next
      if (!isControlled) {
        newestRef.current = computed
        setInternal(computed)
      }
      onChangeRef.current?.(computed)
    },
    [currentRef, isControlled, newestRef, onChangeRef]
  )

  // 表單重設用:放回 next,跟現在的值不同才設、才通知;回傳有沒有動(同 Radix:值沒變不發 change)
  const putBack = useCallback((next: T) => {
    if (Object.is(newestRef.current, next)) return false
    setValue(next)
    return true
  }, [newestRef, setValue])

  return [current, setValue, putBack]
}
