/**
 * @internal — 「按著 Alt、Ctrl、⌘ 的組合不是給元件的」的唯一判準:留給瀏覽器(Alt+← 是上一頁)、輔助科技與產品的快捷鍵。
 * 規則住 `ds-canonical/references/keyboard-model-canonical.md`「帶修飾鍵的組合」;Shift 不算,很多元件拿它當「一次走更遠」。
 */

import type * as React from 'react'

interface ModifierState { altKey: boolean; ctrlKey: boolean; metaKey: boolean }

export function hasModifier(e: ModifierState): boolean {
  return e.altKey || e.ctrlKey || e.metaKey
}

/** 收著的欄位用 `↓` 打開:單按,或 APG 的 `Alt+↓`;`Ctrl`、`⌘` 的不算 */
export function isOpenKey(e: ModifierState & { key: string }): boolean {
  return e.key === 'ArrowDown' && !(e.ctrlKey || e.metaKey)
}

/**
 * 按鍵由 Radix 自己接的元件(滑桿、手風琴、下拉選單),把交給它的 `onKeyDown` 包起來:自己的先跑,方向鍵與頭尾鍵按著修飾鍵時讓 Radix 不處理。
 * Radix 的 `composeEventHandlers` 看到 `defaultPrevented` 就停;這裡只改 React 的那一份,原生事件沒動,瀏覽器與產品自己聽原生事件的照常。
 */
export function skipModified<T = Element>(own?: React.KeyboardEventHandler<T>): React.KeyboardEventHandler<T> {
  return (e) => {
    own?.(e)
    if (hasModifier(e) && /^(Arrow|Home|End|Page)/.test(e.key)) e.defaultPrevented = true
  }
}
