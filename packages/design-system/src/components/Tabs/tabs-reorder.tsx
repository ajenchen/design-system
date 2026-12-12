// @internal 模組:Tabs 內部用,子路徑 index 不轉出口(scripts/gates/static/gen-component-indexes.mjs 檔頭 @internal 排除)
import * as React from 'react'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { useDragAccessibility, type DragOutcome } from '@/design-system/lib/drag-announcements'
import { useSortableListItem, useSortableListSensors } from '@/design-system/lib/drag-sortable-list'
import type { TabsOverflowMenuItem } from './tabs-trailing'

/**
 * 分頁列直接拖曳排序(TabsList `enableReorder`,2026-12-01 BL-061;SSOT = tabs.spec.md「拖曳排序」)。
 *
 * ── 消費的 SSOT ──
 *   指標拖曳的感測器 / 每一項的接線:`lib/drag-sortable-list.ts`(`useSortableListSensors({ keyboard: false })` / `useSortableListItem`,
 *     與 DataTable 兩個工具面板、Tabs 展示 ⌄ 面板同一份;這裡是水平那一種:`horizontalListSortingStrategy`)
 *   鍵盤:`ds-canonical/references/drag-canonical.md`「情境 → 鍵位」表的「分頁列」列 —— Ctrl+Shift+Page Up / Page Down 每按一下移一格、
 *     立即 commit(同 TreeView 的自建分支;不用 dnd-kit KeyboardSensor:它的啟動鍵 Enter / 空白鍵正是分頁的啟用鍵)
 *   讀屏播報 + polite 區域 + 操作說明 + 指標拖曳中 Esc 只取消:`lib/drag-announcements.ts` `useDragAccessibility`
 *     (種類 `'tab'`、`sortable`、`keyboard: 'tab-list'`;念分頁名稱與位置、永不念 value;鍵盤每按即移用 `announceMoved`)
 *   邊緣捲動:dnd-kit `DndContext` 內建 `autoScroll`(預設開;指標進到捲動容器邊緣 20% 就捲)
 *
 * 不在這裡:分頁本身長什麼樣(TabsTrigger)、順序(產品持有,`onReorder` 收到新順序後自己改 children 的順序)。
 */

/** TabsTrigger 從 context 拿到的拖曳接線;null = 這個分頁列沒開拖曳排序,TabsTrigger 原樣 */
export interface TabsReorderState {
  /** 鍵盤每按一下移一格:-1 往左、+1 往右(到頭就不動) */
  moveBy: (value: string, delta: -1 | 1) => void
  /** 分頁的節點(鍵盤移動後把焦點放回被搬的分頁) */
  registerNode: (value: string, element: HTMLElement | null) => void
}

export const TabsReorderContext = React.createContext<TabsReorderState | null>(null)

/** 分頁名稱的字(TabsTrigger 的 children;不是字串時往下找字),給讀屏念;找不到 = undefined(只念種類與位置) */
export function tabLabelText(node: React.ReactNode): string | undefined {
  if (typeof node === 'string') return node.trim() || undefined
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node)) {
    const text = node.map(tabLabelText).filter(Boolean).join('')
    return text || undefined
  }
  if (React.isValidElement(node)) return tabLabelText((node.props as { children?: React.ReactNode }).children)
  return undefined
}

/**
 * 包住分頁列:DndContext(指標感測器 / 播報 / 邊緣捲動)+ SortableContext(水平)+ 鍵盤每按即移。
 * `items` = 全部分頁(順序同畫面,與 ⌄ 面板同一份 `toTabsOverflowMenuItems`)。
 */
export function TabsReorder({ items, onReorder, children }: {
  items: TabsOverflowMenuItem[]
  onReorder: (values: string[]) => void
  children: React.ReactNode
}) {
  const sensors = useSortableListSensors({ keyboard: false })
  // 播報「有沒有真的搬」:onDragEnd 開頭清空、真的搬了才設(lib/drag-announcements.ts 契約)
  const outcomeRef = React.useRef<DragOutcome | null>(null)
  const values = items.map((item) => item.value)
  const nameOf = (id: string | number) => tabLabelText(items.find((item) => item.value === String(id))?.label)
  const drag = useDragAccessibility({
    getOutcome: () => outcomeRef.current,
    kind: 'tab',
    sortable: true,
    keyboard: 'tab-list',
    describe: (item) => {
      const index = values.indexOf(String(item.id))
      return { name: nameOf(item.id), position: index >= 0 ? index + 1 : undefined }
    },
  })
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    outcomeRef.current = null
    // 沒有落點 / 放回原位 = 不改順序(drag-canonical.md invariant 2「無意圖不得 commit」)
    if (!over || active.id === over.id) return
    const from = values.indexOf(String(active.id))
    const to = values.indexOf(String(over.id))
    if (from < 0 || to < 0) return
    outcomeRef.current = { kind: 'tab', name: nameOf(active.id), position: to + 1, count: values.length }
    onReorder(arrayMove(values, from, to))
  }

  // ── 鍵盤每按即移(drag-canonical.md「情境 → 鍵位」分頁列)──
  // 最新的順序與回呼經 ref 讀:TabsTrigger 拿到的 moveBy 只建一份,分頁不會因順序變了就換 context
  const latest = React.useRef({ values, items, onReorder, announceMoved: drag.announceMoved })
  latest.current = { values, items, onReorder, announceMoved: drag.announceMoved }
  const nodes = React.useRef(new Map<string, HTMLElement>())
  // 產品照新順序重排 children 時,React 可能把被搬的分頁節點拔起再插回(焦點掉到 body)→ 順序真的變了以後把焦點放回去
  const pendingFocus = React.useRef<string | null>(null)
  const state = React.useMemo<TabsReorderState>(() => ({
    moveBy: (value, delta) => {
      const { values: current, items: currentItems, onReorder: commit, announceMoved } = latest.current
      const from = current.indexOf(value)
      const to = from + delta
      if (from < 0 || to < 0 || to >= current.length) return
      pendingFocus.current = value
      commit(arrayMove(current, from, to))
      announceMoved({ kind: 'tab', name: tabLabelText(currentItems[from]?.label), position: to + 1, count: current.length })
    },
    registerNode: (value, element) => {
      if (element) nodes.current.set(value, element)
      else nodes.current.delete(value)
    },
  }), [])
  const order = values.join('\u0000')
  React.useLayoutEffect(() => {
    const value = pendingFocus.current
    if (value === null) return
    pendingFocus.current = null
    const node = nodes.current.get(value)
    if (!node) return
    if (document.activeElement !== node) node.focus()
    // 溢出時被搬的分頁可能搬出可視範圍:捲到看得見(nearest:已經看得見就不動)
    node.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [order])

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} accessibility={drag.accessibility}>
      <SortableContext items={values} strategy={horizontalListSortingStrategy}>
        <TabsReorderContext.Provider value={state}>
          {/* 指標拖曳中的 Esc 只取消拖曳(drag-canonical.md invariant 8):掛在裝著分頁的那一層;display: contents 不產生版面盒 */}
          <div className="contents" {...drag.escapeLayer}>
            {children}
          </div>
        </TabsReorderContext.Provider>
      </SortableContext>
      {drag.liveRegion}
    </DndContext>
  )
}

/**
 * 分頁列的移動鍵:Ctrl+Shift+Page Up 往左、Ctrl+Shift+Page Down 往右,不收其他修飾鍵
 *(鍵位與世界級出處住 drag-canonical.md「情境 → 鍵位」表的「分頁列」列)。
 */
function tabMoveDelta(event: React.KeyboardEvent): -1 | 1 | null {
  if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) return null
  if (event.key === 'PageUp') return -1
  if (event.key === 'PageDown') return 1
  return null
}

/** 一個分頁的拖曳接線(只在 TabsReorderContext 裡呼叫)。回傳 TabsTrigger 要合併的 ref / style / 事件 / 讀屏說明 */
export interface TabsSortableTrigger {
  setNodeRef: (element: HTMLElement | null) => void
  style: React.CSSProperties
  onPointerDown?: (event: React.PointerEvent) => void
  onKeyDown: (event: React.KeyboardEvent) => void
  /** 操作說明(「按 Ctrl+Shift+Page Up 把分頁往左移…」)那一段的 id */
  describedBy?: string
}

export function useTabsSortableTrigger(state: TabsReorderState, value: string, disabled: boolean): TabsSortableTrigger {
  const item = useSortableListItem(value, { disabled })
  // 只拿指標 listener 與操作說明:dnd-kit 的 role="button" / tabIndex / aria-roledescription 會蓋掉分頁的 role="tab" 與 Radix 的 roving tabindex
  const { onPointerDown, 'aria-describedby': describedBy } = item.handleProps as {
    onPointerDown?: (event: React.PointerEvent) => void
    'aria-describedby'?: string
  }
  const { setNodeRef: setSortableNode } = item
  const { registerNode, moveBy } = state
  const setNodeRef = React.useCallback((element: HTMLElement | null) => {
    setSortableNode(element)
    registerNode(value, element)
  }, [setSortableNode, registerNode, value])
  return {
    setNodeRef,
    style: item.style,
    onPointerDown,
    onKeyDown: (event) => {
      if (disabled) return
      const delta = tabMoveDelta(event)
      if (delta === null) return
      // 先 preventDefault:Radix 的分頁導覽跳過,瀏覽器自己的「移動分頁」也不動
      event.preventDefault()
      moveBy(value, delta)
    },
    describedBy: disabled ? undefined : describedBy,
  }
}
