import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cancelAfterPress, isPointerPressed, retainPressTracking, runAfterPress } from '@/design-system/lib/press-settle'

/**
 * use-held-while-editing — 會讓正在編輯的那一格重新掛上的版面改變,等編輯結束再換(BL-1346)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `use-measured-state.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 *
 * 打到一半的字住在編輯器自己身上。那一格重新掛上 = 換一個新的編輯器,字不見、換回舊值,接著打再存就存成錯的值。
 * 所以同一格還在編輯、而且 `remounts` 說這次改變會重新掛上它 → 回上一次畫的那一份;其他時候直接回 `wanted`。
 * 編輯結束(存下、取消)或換到另一格的那一次重畫就換過去:新的編輯器還沒有字,直接在新的位置掛上。
 * 例外:按下滑鼠點別的地方時,編輯在按下那一刻就結束了,當場換會把正被按著的格子換掉,這一下點擊落空、焦點掉到 `body`
 * → 等這一下按完(`lib/press-settle.ts`)再換;點擊打開了另一格的編輯,就在那一次重畫換。
 *
 * @param wanted 現在想要的版面。沒有被擋下時原樣回傳(同一個物件),可以直接當 deps
 * @param editingCellId 正在編輯的格鍵(`cellEditId`);沒有在編輯 = null
 * @param remounts 由 `drawn`(畫面上這一份)換成 `wanted`,會不會重新掛上正在編輯的那一格
 */
export function useHeldWhileEditing<T>(
  wanted: T,
  editingCellId: string | null,
  remounts: (editingCellId: string, drawn: T, wanted: T) => boolean,
): T {
  const drawn = React.useRef({ value: wanted, editingCellId, pressing: false })
  const [, redraw] = React.useReducer((n: number) => n + 1, 0)
  const last = drawn.current
  const movesEditor = last.editingCellId != null && remounts(last.editingCellId, last.value, wanted)
  const pressing = editingCellId == null && (last.pressing || (movesEditor && isPointerPressed()))
  const value = pressing || (movesEditor && editingCellId === last.editingCellId) ? last.value : wanted
  // 畫上去之後才記:React 可能把一次重畫算兩遍或丟掉不用,記的要是真的在畫面上的那一份
  useLayoutEffect(() => { drawn.current = { value, editingCellId, pressing } })

  const tracking = editingCellId != null || pressing
  React.useEffect(() => (tracking ? retainPressTracking() : undefined), [tracking])
  useLayoutEffect(() => {
    if (!pressing) return
    const release = () => { drawn.current.pressing = false; redraw() }
    runAfterPress(release)
    return () => cancelAfterPress(release)
  }, [pressing])
  return value
}
