import * as React from 'react'

/**
 * @internal — 只給預設值的欄位,表單 `reset()` 時把值放回預設的唯一實作。
 *
 * 值由元件自己記,原生 reset 動不到它、也不發 change,所以要自己聽(field-controls.spec.md「有值」怎麼判)。
 * - 掛在表單外層,不掛在表單上:表單上的監聽都跑完才輪到這裡,看得到 reset 有沒有被取消(`preventDefault`),取消就不動。
 * - Radix 的 Checkbox、Switch、RadioGroup、Slider 自己也聽 reset,放回的是「掛上當時」的值,切過檢視或換過預設值之後就不是現在的預設;
 *   用它們的元件在 reset 期間不收它回報的值(`isFormResetting`)。
 * - **layout effect**:外層在換畫面的同一次更新裡送 reset 也收得到。
 * - 純顯示時沒有表單元素可以問,沿用最後一次所在的表單。
 *
 * @param node 欄位裡的一個元素(問它在哪張表單)
 * @param onReset 放回預設值;使用端自己控制值時給 null
 * @param remountKey 元素會跟著換掉的東西(模式)
 * @param formId 元素自己不認得 `form` 屬性時(例:Slider 的外框),使用端指定的表單 id
 */
export function useFormReset(node: React.RefObject<Element | null>, onReset: (() => void) | null, remountKey?: unknown, formId?: string) {
  const latest = React.useRef(onReset)
  latest.current = onReset
  const formRef = React.useRef<HTMLFormElement | null>(null)
  const enabled = onReset !== null
  React.useLayoutEffect(() => {
    if (!enabled) return
    const element = node.current
    if (element) formRef.current = formId ? element.ownerDocument.getElementById(formId) as HTMLFormElement | null : (element as HTMLInputElement).form ?? element.closest('form')
    const form = formRef.current
    if (!form) return
    const root = form.getRootNode()
    const handleReset = (event: Event) => {
      if (event.target === form && !event.defaultPrevented) latest.current?.()
    }
    root.addEventListener('reset', handleReset)
    return () => root.removeEventListener('reset', handleReset)
  }, [node, enabled, remountKey, formId])
}

/** 正在處理表單 reset 事件嗎 —— Radix 在這時候回報的值用它擋掉(見上) */
export const isFormResetting = () => typeof window !== 'undefined' && window.event?.type === 'reset'
