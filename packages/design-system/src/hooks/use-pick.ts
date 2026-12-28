import * as React from 'react'
import { useLatest } from '@/design-system/hooks/effects'

const picks = new WeakSet<object>()
/** @internal 這一支已經比過有沒有變(包著的控件自己判了)→ 裡面的控件照用,不再比一次 */
export const isPick = (send?: object): boolean => !!send && picks.has(send)

/** @internal 上次看到的值,和之後送出、產品還沒換上的那幾次(照先後) */
export type PickMemory = { seen?: unknown; sent: unknown[] }
/**
 * @internal 選完就從畫面拿掉的控件(表格格子的編輯器)用外面給的這一份,再打開才記得剛送出過。一份只給一個控件用:
 * 選單的單選因此不經過這一支 —— 再打開時認不出是哪一組,兩組共用一份會互相拿掉對方的(兩組的值同名時,換回來那一下就沒送)。
 */
export const PickMemoryContext = React.createContext<PickMemory | null>(null)

/**
 * @internal 改值就通知的控件共用:改完跟現在一樣 → 沒有變,不通知(收清單、還焦點由呼叫端照做)。
 * 產品晚一點才換上時,手上還是舊的值:中間送過別的就照送,最後一下才算數。所以改值的每一條路(清除也是)都要經過同一支:
 * 給的 `send` 已經是外層控件的這一支(Select 給它的清單、單選 PeoplePicker 給 Select)→ 直接用它,不在裡面再判一次(清單不知道外層清除過)。
 *
 * @param keyOf 兩個值算不算同一個(產品存回來的寫法可以不同,例少了秒;陣列、物件不能比參考)
 */
export function usePick<T>(value: T, send?: (next: T) => void, keyOf: (value: T) => unknown = (v) => v): (next: T) => void {
  const latest = useLatest({ value, send, keyOf })
  const [own] = React.useState<PickMemory>(() => ({ sent: [] }))
  const outer = isPick(send), given = React.useContext(PickMemoryContext)
  const memory = (!outer && given) || own
  const key = keyOf(value)
  // 值跟上次看到的不一樣才算換上了(只是再打開不算)→ 拿掉到這個值為止的那幾次;不是自己送的 → 全部拿掉
  React.useEffect(() => {
    if ('seen' in memory && memory.seen !== key) memory.sent = memory.sent.slice(memory.sent.indexOf(key) + 1 || Infinity)
    memory.seen = key
  }, [memory, key])
  const pick = React.useCallback((next: T) => {
    const now = latest.current, picked = now.keyOf(next)
    if (picked === now.keyOf(now.value) && [picked, ...memory.sent].pop() === picked) return
    memory.sent.push(picked)
    now.send?.(next)
  }, [latest, memory])
  picks.add(pick)
  return outer ? send! : pick
}
