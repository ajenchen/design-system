// @internal — DS-internal 單元(Input / NumberInput 的 `endAction` 畫法 + 焦點交接;consumer 用 `endAction` prop,不直用);不隨 index.ts re-export 進 npm public surface。
// ── 消費的 SSOT ──
// - patterns/element-anatomy/item-anatomy.tsx `ItemInlineAction` / `inlineActionList`(inline-action.spec.md「多個 Inline Action 並排」:間距 = 外框的 gap-2,這裡不包 DOM)
// - 焦點規則 = ds-canonical/references/keyboard-model-canonical.md「焦點不可因 DOM unmount 掉到 body」,與 `./field-wrapper.tsx` `keepFieldFocusBeforeUnmount` 同一條
//
// ── 為什麼不直接用 keepFieldFocusBeforeUnmount ──
// 清除 × 按下就知道自己會卸載,可以先交焦點再清;`endAction` 是使用端給的,按下當時不知道它會不會消失(顯示密碼不會、清除搜尋會、送出後才消失也可能)。
// 所以等它真的卸載、而且當時握著焦點才交;交的時間點在 DOM 換完之後 —— 整個欄位一起卸載時不會搶,輸入框的 onFocus 也照常送出。
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { ItemInlineAction, inlineActionList, type InlineActionConfig, type RowSize } from '@/design-system/patterns/element-anatomy/item-anatomy'

interface ActionKeys { labels: readonly string[]; keys: readonly number[]; next: number }

/**
 * 每一顆的身分:同名的沿用;顆數沒變、只有名字換了(顯示密碼 ↔ 隱藏密碼)= 同一顆,不重掛、焦點留在它身上;
 * 顆數變了(清除消失,上一筆 / 下一筆往前遞補)只認名字,焦點不會落到遞補上來的那顆。
 */
function matchActionKeys(prev: ActionKeys, labels: readonly string[]): ActionKeys {
  const used = new Set<number>()
  const keys: (number | undefined)[] = labels.map((label) => {
    const at = prev.labels.findIndex((l, i) => l === label && !used.has(i))
    if (at < 0) return undefined
    used.add(at)
    return prev.keys[at]
  })
  const inPlace = labels.length === prev.labels.length
  let next = prev.next
  return { labels, keys: keys.map((key, i) => key ?? (inPlace && !used.has(i) ? prev.keys[i] : next++)), next }
}

function useActionKeys(labels: readonly string[]): readonly number[] {
  const [state, setState] = React.useState<ActionKeys>(() => ({ labels, keys: labels.map((_, i) => i), next: labels.length }))
  if (labels.length === state.labels.length && labels.every((l, i) => l === state.labels[i])) return state.keys
  const matched = matchActionKeys(state, labels)
  setState(matched)
  return matched.keys
}

/** 一顆;卸載那一刻焦點在它身上就記下來(版面效果收尾,DOM 還在) */
function FieldEndAction({ action, size, leftWithFocus }: { action: InlineActionConfig; size: RowSize; leftWithFocus: React.MutableRefObject<boolean> }) {
  const ref = React.useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const button = ref.current
    return () => { if (button?.contains(button.ownerDocument.activeElement)) leftWithFocus.current = true }
  }, [leftWithFocus])
  return <ItemInlineAction ref={ref} action={action} size={size} />
}

/** @internal — `FieldEndActions` 的 props。 */
export interface FieldEndActionsProps {
  /** 這一刻要畫的;不畫時傳 undefined、不要拆掉本元件 —— 最後一顆消失那一次也要由它交焦點 */
  action: InlineActionConfig | InlineActionConfig[] | undefined
  size: RowSize
  /** 焦點交給誰(欄位的輸入框) */
  inputRef: React.RefObject<HTMLInputElement | null>
}

/** @internal — Input / NumberInput 的 `endAction`:握著焦點的那顆卸載時,焦點回輸入框;按鈕還在、或使用端已把焦點移走就不動。 */
export function FieldEndActions({ action, size, inputRef }: FieldEndActionsProps) {
  const actions = inlineActionList(action)
  const keys = useActionKeys(actions.map((a) => a.label))
  const leftWithFocus = React.useRef(false)
  useLayoutEffect(() => {
    if (!leftWithFocus.current) return
    leftWithFocus.current = false
    const input = inputRef.current
    const active = input?.ownerDocument.activeElement
    if (active && active !== input?.ownerDocument.body) return
    input?.focus({ preventScroll: true })
  })
  return <>{actions.map((a, i) => <FieldEndAction key={keys[i]} action={a} size={size} leftWithFocus={leftWithFocus} />)}</>
}
FieldEndActions.displayName = 'FieldEndActions'
