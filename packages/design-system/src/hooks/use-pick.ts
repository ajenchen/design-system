import * as React from 'react'

/** @internal 目前的值在最前面,後面是送出、產品還沒換上的那幾次(照先後) */
export type PickMemory = unknown[]
/**
 * @internal 選完就從畫面拿掉的控件(表格格子的編輯器)用外面給的這一份,再打開才記得剛送出過。一份只給一個控件用:
 * 選單的單選因此不經過這一支 —— 再打開時認不出是哪一組,兩組共用一份會互相拿掉對方的(兩組的值同名時,換回來那一下就沒送)。
 */
export const PickMemoryContext = React.createContext<PickMemory | null>(null)

/** `memory`、`run` 掛在函式上:也是「這一支已經比過有沒有變」的記號 */
type PickFn<T> = ((next: T) => void) & { memory: PickMemory; run: (next: T) => void }
/** @internal 包著的控件自己判了 → 裡面的控件照用,不再比一次 */
export const isPick = <T,>(send?: (next: T) => void): send is PickFn<T> => !!send && 'memory' in send

/**
 * @internal 改值就通知的控件共用:改完跟現在一樣 → 沒有變,不通知(收清單、還焦點由呼叫端照做)。
 * 產品晚一點才換上時,手上還是舊的值:中間送過別的就照送,最後一下才算數。所以改值的每一條路(清除也是)都要經過同一支:
 * 給的 `send` 已經是外層控件的這一支(單選 PeoplePicker 給 Select)→ 直接用它,不在裡面再判一次。
 * SelectMenu 也不經過這一支:多選框帶著同一份清單,會白帶這一段(`../components/Field/field-controls.spec.md`「重選目前這一項要不要通知？」)。
 *
 * @param keyOf 兩個值算不算同一個(產品存回來的寫法可以不同,例少了秒;陣列、物件不能比參考)
 */
export function usePick<T>(value: T, send?: (next: T) => void, keyOf: (value: T) => unknown = (v) => v): PickFn<T> {
  const [pick] = React.useState(() => Object.assign((next: T) => pick.run(next), { memory: [] }) as unknown as PickFn<T>) // `run` 在下面換上畫面時就補上(複查 2026-12-28)
  const given = React.useContext(PickMemoryContext), outer = isPick(send)
  // 畫面換上才記(還沒換上的那一遍不算)
  React.useInsertionEffect(() => {
    const key = keyOf(value), memory = pick.memory = (!outer && given) || pick.memory
    // 換上了 → 拿掉到這個值為止的;不是自己送的(找不到 = -1 → 全部)→ 從它重新記。只是再打開、值沒變 → 不動
    memory.splice(0, memory.indexOf(key) >>> 0)
    memory[0] = key
    pick.run = (next) => {
      const picked = keyOf(next)
      if (picked === key && picked === memory[memory.length - 1]) return
      memory.push(picked)
      send?.(next)
    }
  })
  return outer ? send : pick
}
