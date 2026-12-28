import * as React from 'react'
import { useLatest } from '@/design-system/hooks/effects'

const picks = new WeakSet<object>()

/** 送出、產品還沒換上的那幾次:「從這個值」→「改成這個值」,一次接一次 */
export type PickMemory = Map<unknown, unknown>
/**
 * @internal 選完就從畫面拿掉的控件(選單的單選、表格格子的編輯器)用外面給的這一份:記在自己身上的話,再打開就忘了剛送出過,
 * 使用者選回原來那一項會被當成沒有變。給的人:`DropdownMenu` 的根、`DataTable` 的每一格。
 */
export const PickMemoryContext = React.createContext<PickMemory | null>(null)

/** 從這個值一路接下去,最後送出的是哪一個 */
const lastFrom = (memory: PickMemory, key: unknown) => { while (memory.has(key)) key = memory.get(key); return key }

/**
 * @internal 改值就通知的控件共用:改完跟現在一樣 → 沒有變,不通知(收清單、還焦點由呼叫端照做)。
 * 產品晚一點才換上時,手上還是舊的值:中間送過別的就照送,最後一下才算數。所以改值的每一條路(清除也是)都要經過同一支:
 * 給的 `send` 已經是外層控件的這一支(Select 給它的清單)→ 直接用它,不在裡面再判一次(清單不知道外層清除過)。
 *
 * @param keyOf 兩個值算不算同一個(產品存回來的寫法可以不同,例少了秒;陣列、物件不能比參考)
 */
export function usePick<T>(value: T, send?: (next: T) => void, keyOf: (value: T) => unknown = (v) => v): (next: T) => void {
  const latest = useLatest({ value, send, keyOf })
  const [own] = React.useState<PickMemory>(() => new Map())
  const memory = React.useContext(PickMemoryContext) ?? own
  const key = keyOf(value)
  // 換上了 → 走到這個值的那幾步拿掉
  React.useEffect(() => { memory.forEach((_, from) => { if (lastFrom(memory, from) === key) memory.delete(from) }) }, [memory, key])
  const pick = React.useCallback((next: T) => {
    const now = latest.current, picked = now.keyOf(next), current = now.keyOf(now.value), last = lastFrom(memory, current)
    if (picked === current && last === current) return
    memory.delete(picked)
    if (last !== picked) memory.set(last, picked)
    now.send?.(next)
  }, [latest, memory])
  picks.add(pick)
  return send && picks.has(send) ? send : pick
}
