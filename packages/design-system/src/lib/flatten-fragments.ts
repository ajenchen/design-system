/**
 * @internal — 把 Fragment 攤平成一串直屬子項,key 不撞(2026-12-22 BL-633)。
 * 用的人:`patterns/action-bar/toolbar.tsx` Toolbar(要看到直屬的 ToolbarGroup / ToolbarOverflowMenu)、
 * `components/BulkActionBar/bulk-action-bar.tsx`(要看到 `actions` 裡的每一顆 Button)。
 * `React.Children.toArray` 不展開 Fragment,而且每一層各自從 `.0` 起編 key:兩個 Fragment 並排、直接接起來 key 會重複,
 * React 就認錯哪一顆是哪一顆 —— 所以裡面那一層的 key 前面加上外面 Fragment 的 key。
 */

import * as React from 'react'

export function flattenFragments(children: React.ReactNode, prefix = ''): React.ReactNode[] {
  const out: React.ReactNode[] = []
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) out.push(child)
    else if (child.type === React.Fragment) out.push(...flattenFragments(child.props.children, `${prefix}${child.key}`))
    else out.push(prefix ? React.cloneElement(child, { key: `${prefix}${child.key}` }) : child)
  }
  return out
}
