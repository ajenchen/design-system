// ═══════════════════════════════════════════════════════════════════════════
// 小型可排序清單的拖曳接線:感測器 + 每一列的把手(2026-11-29,0.1.0-beta.154)
// ═══════════════════════════════════════════════════════════════════════════
//
// **管哪一種清單**:面板裡一條直的、用 `@dnd-kit/sortable` 的 `useSortable` + `sortableListCollision` 排序的短清單 ——
// 0.1.0-beta.160 起清單本身是公開元件 `components/SortableList/sortable-list.tsx`(`SortableList` 用本檔的感測器、
// `SortableListItem` 用本檔的把手接線;BL-078),DataTable 的欄位顯示面板、排序面板(自訂列 `SortRow` 直接用 `useSortableListItem`)、
// Tabs 展示「專案檢視分頁」⌄ 面板都消費它;水平那一種 = Tabs 分頁列直接拖曳排序
// (components/Tabs/tabs-reorder.tsx,TabsList `enableReorder`,2026-12-01 BL-061;只用指標,鍵盤走分頁列自己的鍵)。不管 DataTable 的列 / 欄拖曳與 TreeView ——
// 那些走 `useDraggable` + `useDroppable`,落點語意各自不同(`ds-canonical/references/drag-canonical.md`「現行能力矩陣」)。
//
// **為什麼收成一份**:兩個表格面板的感測器(指標移動 `DRAG_ACTIVATION_DISTANCE_PX` 才算拖曳 + 鍵盤)與每一列的把手接線
// (useSortable → 位移 / 過渡 / 來源半透 → 把手灑 activator 屬性與 listeners)逐字相同;Tabs 範例要同一種清單時會變成第三份
// —— 依 drag-canonical.md invariant 7「同一能力跨元件必進 SSOT」收在這裡,三處同一份。
//
// **不在這裡**:`DndContext` / `SortableContext` 本身與播報、`Esc` 層(`./drag-announcements.ts` `useDragAccessibility`)
// —— 住 `SortableList`;搬移與守衛(鎖定欄、完整順序)—— 呼叫端的 `onReorder`;把手長什麼樣(一律 `ItemInlineActionButton`
// + `GripVertical`,尺寸跟所在的列)。產品要可排序清單用 `SortableList`,不照下面的用法自己組(下面是元件內部與自訂列的接法)。
//
// 用法:
// ```tsx
// const sensors = useSortableListSensors()
// const drag = useDragAccessibility({ getOutcome: () => outcomeRef.current, kind: 'column', describe: (item) => ({ name: labelOf(item.id), position: ids.indexOf(String(item.id)) + 1 }) })
// <DndContext sensors={sensors} collisionDetection={sortableListCollision} onDragEnd={…} accessibility={drag.accessibility}>
//   {drag.liveRegion}
//   <SortableContext items={ids} strategy={verticalListSortingStrategy}>{rows}</SortableContext>
// </DndContext>
//
// function Row({ id }) {
//   const item = useSortableListItem(id)
//   return (
//     <div ref={item.setNodeRef} style={item.style}>
//       <ItemInlineActionButton icon={GripVertical} aria-label="拖曳重排" {...item.handleProps} />
//     </div>
//   )
// }
// ```

import type * as React from 'react'
import { KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type CollisionDetection, type KeyboardSensorOptions, type SensorDescriptor, type SensorOptions } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { DRAG_ACTIVATION_DISTANCE_PX, createStepToNeighborCoordinateGetter, dragSourceStyle, forwardDragActivatorAttributes } from '@/design-system/lib/drag-visual'

/** `useSortableListSensors` 的選項 */
export interface UseSortableListSensorsOptions {
  /**
   * `false` = 不掛 dnd-kit 的鍵盤感測器(只留指標)。給「鍵盤另走自建分支」的清單用 —— 啟動鍵 Enter / 空白鍵是項目自己的動作時,
   * 抓取模式會把它吃掉(`ds-canonical/references/drag-canonical.md`「情境 → 鍵位」表;例:分頁列,TabsList `enableReorder`,BL-061)。
   * 不傳 = 掛上(兩個表格面板與產品同類清單:把手只有拖曳這一件事)。
   */
  keyboard?: boolean
}

/**
 * 鍵盤按一下 = 移一格(計算與 DataTable 同一份,`./drag-visual.ts`);dnd-kit 預設一下 25px、列高約 32px,按三下只移兩格。
 * 只停在 `items` 裡的列:鎖定的列也登記成落點,但在 `SortableContext` 裡的位置是 -1、排不到它的位置上。
 * 放在模組層:選項每次換新會讓 dnd-kit 整份感測器重建。
 */
const stepToSortableNeighbor = createStepToNeighborCoordinateGetter((targetId, _activeId, context) => {
  const sortable = context.droppableContainers.get(targetId)?.data?.current?.sortable as { index?: number } | undefined
  return (sortable?.index ?? -1) >= 0
})

/** 對不到任何落點的 id:被拖那一項原本的位置也算一格 —— 不算的話,按 ↓ 再按 ↑ 會越過原位、跳到上一項去。 */
const COUNT_ORIGIN_AS_STEP = ''

const SORTABLE_KEYBOARD_OPTIONS: KeyboardSensorOptions = {
  coordinateGetter: (event, args) => stepToSortableNeighbor(event, { ...args, active: COUNT_ORIGIN_AS_STEP }),
}

/**
 * 小型可排序清單的感測器:指標移動 `DRAG_ACTIVATION_DISTANCE_PX`(8px)才算開始拖曳(只是點一下不會變成拖曳 ——
 * 2026-09-07 C4:沒設時零位移就啟動,點一下核取方塊卻收到兩則播報)+ 鍵盤(空白鍵提起、方向鍵一下移一格、空白鍵放下、`Esc` 取消;`keyboard: false` 不掛)。
 */
export function useSortableListSensors(options: UseSortableListSensorsOptions = {}): SensorDescriptor<SensorOptions>[] {
  const pointer = useSensor(PointerSensor, { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX } })
  const keyboard = useSensor(KeyboardSensor, SORTABLE_KEYBOARD_OPTIONS)
  // useSensors 會濾掉 null(@dnd-kit/core useSensors);兩支 useSensor 一律呼叫,不條件呼叫 hook
  return useSensors(pointer, options.keyboard === false ? null : keyboard)
}

/**
 * @internal
 * 落在哪一列。每列一樣高 → 看中心(`closestCenter`)。清單裡有帶子清單的列(整塊好幾列高)→ 看指標停在哪一列:
 * 高的那一塊看中心的話,抓著它頂端往上拖,要多拖半塊的距離才換位(2026-12-31 實測)。鍵盤沒有指標座標,照舊看中心。
 */
export const sortableListCollision: CollisionDetection = (args) => {
  const y = args.pointerCoordinates?.y
  const spots = args.droppableContainers
  if (y === undefined || !spots.some((spot) => spot.data.current?.nested)) return closestCenter(args)
  return spots.map((spot) => {
    const { top = Infinity, bottom = 0 } = args.droppableRects.get(spot.id) ?? {}
    return { id: spot.id, data: { droppableContainer: spot, value: Math.max(top - y, y - bottom, 0) } }
  }).sort((a, b) => a.data.value - b.data.value)
}

/**
 * `useSortableListItem` 回傳:列的節點、列的樣式、把手要灑的屬性。
 * 型別名照 DS 既有 hook 回傳型別 `Use<Hook>Result`(`UseScrollEdgesResult` / `UseOverflowIndicesResult`,hooks/use-overflow-items.ts);
 * 命名三重 test 見 drag-canonical.md「小型可排序清單的命名」。
 */
export interface UseSortableListItemResult {
  /** 掛在整列上(被搬動的是整列) */
  setNodeRef: (element: HTMLElement | null) => void
  /** 整列的位移 / 過渡 + 拖曳中的來源半透(`dragSourceStyle`,讀 `--opacity-disabled`) */
  style: React.CSSProperties
  /**
   * 灑在把手上(dnd-kit 的 activator 屬性 + 指標 / 鍵盤 listeners)。activator 屬性先過 `forwardDragActivatorAttributes`:
   * 拿掉 dnd-kit 拖曳中無條件加的 `aria-pressed`(會把把手畫成切換鈕的按下狀態),保留 role / tabIndex / 讀屏說明的接線。
   */
  handleProps: Record<string, unknown>
}

/**
 * 可排序清單的一列。`disabled` = 這一列不能拖(例:鎖定欄;它仍佔位、別列可以排到它前後,由呼叫端的 `onDragEnd` 守衛決定)。
 * `nested` = 這一列底下帶著子清單(`sortableListCollision`)。
 */
export function useSortableListItem(id: string, options: { disabled?: boolean; nested?: boolean } = {}): UseSortableListItemResult {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: options.disabled, data: { nested: options.nested } })
  return {
    setNodeRef,
    // 只搬位置:Transform 會連「縮放成目標那一列的大小」一起套,一列一塊高度不同時被拖的那一塊會變形
    style: { transform: CSS.Translate.toString(transform), transition, ...dragSourceStyle(isDragging) },
    handleProps: { ...forwardDragActivatorAttributes(attributes), ...listeners },
  }
}
