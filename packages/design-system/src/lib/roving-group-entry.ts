import type * as React from 'react'

type GroupHandlers = Pick<React.DOMAttributes<HTMLDivElement>, 'onFocus' | 'onKeyDown'>

const ITEM = '[data-radix-collection-item]'

/** 走進這一組要停的那一顆:選中的;它停用、或沒有選中的 → 上次停的;再沒有 → 第一顆能停的(順序同 Radix) */
const stopOf = (group: HTMLElement): HTMLElement | null => {
  const item = (which = '') => group.querySelector<HTMLElement>(ITEM + ':enabled' + which)
  return item(':is([aria-selected="true"],[aria-checked="true"],[aria-pressed="true"])') ?? item('[tabindex="0"]') ?? item()
}

/**
 * @internal
 * 用鍵盤走進、走出一整組(分頁列、分段控件、單選組、標籤組;都用 Radix 的輪轉停靠點)。補 Radix 漏掉的兩格:
 * - **走進來**停在 `stopOf` 那一顆。Radix 平常自己會送,但它按下滑鼠就記「這次是滑鼠點的」、等下一次聚焦才清掉:點已經有焦點的
 *   那一顆不會再聚焦(同一顆點兩次)、或那一次聚焦被擋掉(Tabs),記號就留著 → 下次走進來,焦點停在整組容器,看不到焦點在哪、方向鍵沒反應。
 *   產品在群組的 `onFocus` 擋掉預設 → 照 Radix 不送。
 * - **往回走**(Shift+Tab)離得開。Radix 只在選項上按時把容器暫時跳過;組裡的輸入框、連結按了會先落到容器、又被送回選中的那一顆,來回走不出去。
 *
 * 展開在產品的 props 之後。`list` = 群組容器不是掛的這一層時,怎麼找到它(Tabs 掛在外層,等 Radix 先送)。
 */
export function rovingGroup({ onFocus, onKeyDown }: GroupHandlers, list?: string): GroupHandlers {
  const groupOf = (event: React.SyntheticEvent<HTMLDivElement>): HTMLElement | null =>
    list ? (event.target as Element).closest<HTMLElement>(list) : event.currentTarget
  return {
    onFocus: (event) => {
      const stoppedInside = event.defaultPrevented
      onFocus?.(event)
      const group = groupOf(event)
      if (group && event.target === group && !(list ? stoppedInside : event.defaultPrevented) && group.matches(':focus-visible')) stopOf(group)?.focus()
    },
    onKeyDown: (event) => {
      onKeyDown?.(event)
      const group = event.key === 'Tab' && event.shiftKey ? groupOf(event) : null
      if (!group || group.tabIndex < 0 || (event.target as Element).closest(ITEM)) return
      // 只管這一下:焦點在這個事件之後、下一拍之前就移走。還沒走進來過的組,Radix 一顆停靠點都沒給 → 先給一顆,不然會被整個跳過
      const stop = group.querySelector(ITEM + '[tabindex="0"]') ? null : stopOf(group)
      group.tabIndex = -1
      if (stop) stop.tabIndex = 0
      setTimeout(() => {
        group.tabIndex = 0
        if (stop && !stop.matches(':focus')) stop.tabIndex = -1
      })
    },
  }
}
