/**
 * @internal — 純顯示 / 唯讀時只顯示「選中那一項的字」,SegmentedControl 與 RadioGroup 共用。
 * 選項照樣畫、由每一項自己認是不是選中的:選項包在產品自己的元件裡時,從外面看 children 只看得到那個元件,找不到裡面的值與字。
 */
import * as React from 'react'

/** 有值 = 在純顯示 / 唯讀裡。`onShown` = 告訴外層「有一項畫了字」,回傳收回的函式 */
const SelectedItemContext = React.createContext<{ selected: string; onShown: () => () => void } | null>(null)

/** 選中那一項的字;沒有任何一項是這個值 → 顯示值本身 */
export function SelectedItemText({ selected, children }: { selected: string; children: React.ReactNode }) {
  const [shown, setShown] = React.useState(0)
  const [checked, setChecked] = React.useState(false)
  const onShown = React.useCallback(() => {
    setShown((n) => n + 1)
    return () => setShown((n) => n - 1)
  }, [])
  // 子項的 layout effect 先跑:到這裡時選中的那一項已經報過了,換成值本身也在瀏覽器畫出來之前
  React.useLayoutEffect(() => setChecked(true), [])
  const ctx = React.useMemo(() => ({ selected, onShown }), [selected, onShown])
  return (
    <SelectedItemContext.Provider value={ctx}>
      {children}
      {checked && shown === 0 && selected}
    </SelectedItemContext.Provider>
  )
}

/** 這一項在不在純顯示 / 唯讀裡 */
export const useShowsSelectedText = () => React.useContext(SelectedItemContext) !== null

/** 一項在純顯示 / 唯讀時的樣子:自己是選中的才畫字;`text` 沒有 = 這一項說不出自己叫什麼 */
export function ItemTextWhenSelected({ value, text }: { value: unknown; text: React.ReactNode }) {
  const display = React.useContext(SelectedItemContext)
  const shows = display?.selected === value && text != null
  const onShown = display?.onShown
  React.useLayoutEffect(() => (shows ? onShown?.() : undefined), [shows, onShown])
  return shows ? text : null
}
