/**
 * @internal — 純顯示 / 唯讀時只顯示「選中那一項的字」,SegmentedControl 與 RadioGroup 共用。
 * 選項包在產品自己的元件裡時,從外面看 children 只看得到那個元件,找不到裡面的值與字 → 選項照樣掛載但整塊藏起來,
 * 由選中的那一項把自己的字交上來。產品自己畫的外框、小標題、分開寫的標籤都不會出現在欄位裡。
 */
// ── 消費的 SSOT ──
// - lib/slot-content.ts hasSlotContent:標籤是空值(null / undefined / false)就算沒有字,改顯示值本身
// - spec refs: components/Field/field-controls.spec.md「Mode — 表單三態」(唯讀 / 純顯示時顯示選中那一項的字)
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { hasSlotContent } from '@/design-system/lib/slot-content'

/** 有值 = 在純顯示 / 唯讀裡。`report` = 選中的那一項把字交給外層,回傳收回的函式 */
const SelectedItemContext = React.createContext<{ selected: string; report: (text: React.ReactNode) => () => void } | null>(null)

/** 選中那一項的字;沒有任何一項是這個值、或那一項說不出自己叫什麼 → 顯示值本身 */
export function SelectedItemText({ selected, children }: { selected: string; children: React.ReactNode }) {
  const [text, setText] = React.useState<React.ReactNode>(null)
  const [checked, setChecked] = React.useState(false)
  const report = React.useCallback((next: React.ReactNode) => {
    setText(next)
    return () => setText((current) => (current === next ? null : current))
  }, [])
  // 子項的 layout effect 先跑:到這裡時選中的那一項已經報過了,換上字或值本身都在瀏覽器畫出來之前
  useLayoutEffect(() => setChecked(true), [])
  const ctx = React.useMemo(() => ({ selected, report }), [selected, report])
  return (
    <>
      <span hidden><SelectedItemContext.Provider value={ctx}>{children}</SelectedItemContext.Provider></span>
      {text ?? (checked ? selected : null)}
    </>
  )
}

/** 這一項在不在純顯示 / 唯讀裡 */
export const useShowsSelectedText = () => React.useContext(SelectedItemContext) !== null

/** 一項在純顯示 / 唯讀時:自己是選中的就把字交給外層,自己不畫東西;`text` 沒有 = 這一項說不出自己叫什麼 */
export function ReportSelectedItemText({ value, text }: { value: unknown; text: React.ReactNode }) {
  const display = React.useContext(SelectedItemContext)
  const selected = display?.selected === value && hasSlotContent(text)
  const report = display?.report
  useLayoutEffect(() => (selected ? report?.(text) : undefined), [selected, report, text])
  return null
}
