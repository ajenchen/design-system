/** @internal 收進收合鈕的項目裡,套用中的那幾項的名字:Toolbar 與 Calendar 工具列共用的一份,不對外出口(action-bar.spec.md 第七節「收起來的項目有套用中的條件」) */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'

/** 一顆會收的項目:它在工具列上的元素,與套用中時的名字(沒套用不給) */
export interface CollapsibleEntry { el: HTMLElement | null; applied?: string }

/** 項目依它在工具列上的先後排(DOM 順序;量不到元素的排最後) */
export function byToolbarOrder(a: CollapsibleEntry, b: CollapsibleEntry) {
  if (!a.el || !b.el) return a.el ? -1 : b.el ? 1 : 0
  return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}

/** `indices` = 此刻收起的那幾顆。項目每次畫完都會通知 `listeners`;名字沒變就不重畫 */
export function useCollapsedApplied(entries: ReadonlyMap<number, CollapsibleEntry>, listeners: Set<() => void>, indices: readonly number[]): string[] {
  const [key, setKey] = React.useState('')
  useLayoutEffect(() => {
    const read = () => setKey(indices
      .flatMap((i) => entries.get(i) ?? [])
      .sort(byToolbarOrder)
      .flatMap((entry) => entry.applied ?? [])
      .join('\n'))
    listeners.add(read)
    read()
    return () => { listeners.delete(read) }
  }, [entries, listeners, indices])
  return key ? key.split('\n') : []
}
