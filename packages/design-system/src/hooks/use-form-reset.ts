import { useLatest } from '@/design-system/hooks/use-latest'
import * as React from 'react'

/**
 * @internal — 只給預設值的欄位,表單 `reset()` 時把值放回預設的唯一實作。
 *
 * 值由元件自己記,原生 reset 動不到它、也不發 change,所以要自己聽(field-controls.spec.md「有值」怎麼判)。
 * - 掛在表單外層,不掛在表單上:表單上的監聽都跑完才輪到這裡,看得到 reset 有沒有被取消(`preventDefault`),取消就不動。
 *   有人擋住往上傳(`stopPropagation`,產品的 `onReset` 常見)時到不了外層 → 表單自己身上那一支等這一下跑完再補。
 *   這時 Radix(@radix-ui/utils 0.0.8 起)也等這一下跑完才放回:我們的掛在 capture、先排先補,同一下排的都跑完之前還算在重設(`late`)。
 * - Radix 的 Checkbox、Switch、RadioGroup、Slider 自己也聽 reset,放回的是「掛上當時」的值,切過檢視或換過預設值之後就不是現在的預設;
 *   用它們的元件在 reset 期間不收它回報的值(`isFormResetting`)。
 * - 純顯示時沒有表單元素可以問,沿用最後一次所在的表單:檢視時重設、切回編輯的同一次更新裡重設,都有人在聽。
 * - 現在的預設值換上畫面時記下(`latest`;比同一次更新裡產品的 layout effect、ref 早),換預設值的同一次更新裡重設也用新的。
 *   不在重畫當下記:`startTransition` 換到另一筆、還在載入時,重設畫面上這一筆會放回另一筆的預設。
 *
 * @param node 欄位裡的一個元素(問它在哪張表單)
 * @param onReset 放回預設值;使用端自己控制值時給 null
 * @param remountKey 元素會跟著換掉的東西(模式)
 * @param formId 使用端的 `form` 屬性;元素自己帶著它的(原生 input)不用給,Radix 只交給隱形 input 的(Checkbox、Switch、RadioGroup、Slider)要給
 */
export function useFormReset(node: React.RefObject<Element | null>, onReset: (() => void) | null, remountKey?: unknown, formId?: string) {
  const latest = useLatest(onReset)
  const formRef = React.useRef<HTMLFormElement | null>(null)
  const enabled = onReset !== null
  React.useEffect(() => {
    if (!enabled) return
    const element = node.current
    if (element) formRef.current = formId ? element.ownerDocument.getElementById(formId) as HTMLFormElement | null : (element as HTMLInputElement).form ?? element.closest('form')
    const form = formRef.current
    if (!form) return
    const root = form.getRootNode()
    let seen: Event | null = null
    const settle = (event: Event) => {
      if (seen === event) return
      seen = event
      if (!event.defaultPrevented) latest.current?.()
    }
    const putBack = (event: Event) => { if (event.target === form) settle(event) }
    const putBackLater = (event: Event) => {
      late = true // shadow-root 裡讀不到 `window.event`,這一下還在跑時也靠它
      const ours = event.target === form // 先記:shadow-root 裡的事件跑完,`target` 會被瀏覽器清掉
      setTimeout(() => {
        late = true
        setTimeout(() => { late = false }) // 比這一下裡排的都晚
        if (ours) settle(event)
      })
    }
    root.addEventListener('reset', putBack)
    form.addEventListener('reset', putBackLater, true)
    return () => {
      root.removeEventListener('reset', putBack)
      form.removeEventListener('reset', putBackLater, true)
    }
  }, [node, enabled, remountKey, formId, latest])
}

/** 表單重設的那一下剛跑完,晚到的還在補(見 `putBackLater`) */
let late = false

/** @internal 正在處理表單重設嗎 —— Radix 在這時候回報的值用它擋掉(見上)。晚到的是計時器叫的,手上沒有事件;有事件的是使用者操作,照收 */
export const isFormResetting = () => typeof window !== 'undefined' && (window.event ? window.event.type === 'reset' : late)
