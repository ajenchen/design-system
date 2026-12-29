/**
 * @internal — 指令面板(CommandDialog)固定多高。
 *
 * 打字會讓清單變短變長。外框跟著內容縮的話,置中的對話框會上下跳、搜尋列也跟著跑(2026-12-24 實測「全域指令面板」:
 * 9 項打到剩 0 項,外框 354 → 90、搜尋列往下掉 132px),所以外框固定(`../Dialog/dialog.spec.md`「高度軸」:開著時內容高度會變 → 'fill')。
 * 固定在「搜尋列 + 清單捲動上限」:清單放滿時的高度,跟固定前一樣。
 *
 * 清單上限是使用端可以調的(`CommandList` 的 `maxHeight`,`command.spec.md`「清單捲動上限(半列原則)」),所以由面板裡的 CommandList 登記進來,
 * 不在這裡另寫一份。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import type { RowSize } from '@/design-system/tokens/uiSize/icon-size'

/** CommandDialog 提供的登記入口;不在指令面板裡 = null。 */
export const ListCapContext = React.createContext<((cap: string) => void) | null>(null)

/** CommandList 把自己的捲動上限告訴外面的指令面板。畫出來之前就登記好,看不到先高後矮。 */
export function useRegisterListCap(cap: string) {
  const setListCap = React.useContext(ListCapContext)
  useLayoutEffect(() => setListCap?.(cap), [cap, setListCap])
}

/** 外框高 = 搜尋列(CommandInput 的最小高)+ 清單捲動上限 + 外框上下框線各 1px */
export function commandDialogHeight(size: RowSize, listCap: string): string {
  return `calc(var(--field-height-${size}) + 8px + ${listCap} + 2px)`
}
