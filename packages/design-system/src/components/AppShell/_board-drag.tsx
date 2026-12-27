// 看板檢視頁範例:拖曳(放下後寫回、拖曳中的預覽)。`_` 前綴 = 示範用的私有 helper,不進 index。
// 照抄下游 Tasks `pages/work-items/board-drag.tsx`;讀屏播報改用 DS 的 `useDragAccessibility`(Tasks 原註解「DS 加『目的地容器』後改用」,
// 0.1.0-beta.160 起 DragOutcome 有 destination,待辦 BL-184),接線在 _board-view.tsx(DndContext 同一檔)。
// ── 消費的 SSOT ──
// - 拖曳庫:@dnd-kit/core + @dnd-kit/sortable(DS 同一套,drag-canonical.md)
// - 播報:../../lib/drag-announcements.ts DragOutcome(name + destination)
// - 拖到邊緣時的自動捲動:../../lib/drag-auto-scroll.ts(分泳道時欄標題黏在捲動盒頂端,上緣的觸發區要從它下緣量起)
// - 碰撞:drag-canonical.md「Collision canonical」(先 pointerWithin,沒有再 rectIntersection)
//
// 拖曳的樣子是產品的決定(下游 Tasks owner 2026-11-29),**跟 DS drag-canonical.md 的列 / 欄拖曳不同**(invariant 1、4:原位留半透明 + 藍色落點線):
//   - 拿起來的卡片離開原位、黏在指標上,原位不留半透明的那一張;
//   - 移到可以放的地方時,那裡直接空出一張卡片大小的空位,旁邊的卡片讓開;
//   - 沒有落點線,欄的底色不變色;不能放的欄(類型沒有那個分類的狀態、子任務換泳道)在拖曳中變淡、不出現空位。
// 鍵盤與單指標的替代路徑:卡片 Enter 打開詳情改狀態(卡片不放 ⋮;下游 Tasks owner 2026-11-29)。
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import {
  PointerSensor,
  closestCenter,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy, type SortingStrategy } from '@dnd-kit/sortable'
import { CSS as DndCSS } from '@dnd-kit/utilities'
import type { SortingState } from '@tanstack/react-table'
import type { DragItemInfo, DragItemRef, DragOutcome } from '@/design-system/lib/drag-announcements'
import { createDragAutoScroll } from '@/design-system/lib/drag-auto-scroll'
import type { Status, StatusCategory, WorkItem, WorkItemType } from './_board-data'
import { STATUS_CATEGORIES } from './_board-meta'
import { ALL_LANE_ID, NO_TASK_GROUP_LANE_ID, boardTargetStatus, sortBoardCards, taskGroupOf, type BoardLane } from './_board-model'
import { attrValue } from '@/design-system/lib/attr-value'

/** 指標要移動多少才算開始拖(照抄 Tasks 的 5;DS 統一值是 drag-visual.ts DRAG_ACTIVATION_DISTANCE_PX = 8):點一下仍然是打開詳情 */
const DRAG_ACTIVATION_DISTANCE = 5

const CELL_KEY_SEPARATOR = '::'

/** 一格 = 一個泳道裡的一個分類 */
export function cellKey(laneId: string, category: StatusCategory): string {
  return `${laneId}${CELL_KEY_SEPARATOR}${category}`
}

function parseCellKey(key: string): { laneId: string; category: StatusCategory } {
  const index = key.lastIndexOf(CELL_KEY_SEPARATOR)
  return { laneId: key.slice(0, index), category: key.slice(index + CELL_KEY_SEPARATOR.length) as StatusCategory }
}

function isCellKey(id: string): boolean {
  return id.includes(CELL_KEY_SEPARATOR)
}

/** 排序中:格子裡的卡片不讓位(位置由排序決定,空位直接出現在排序後的位置) */
const keepPlaceStrategy: SortingStrategy = () => null

/** 一格:可以放的區域 + 這一格卡片的排序範圍 */
export function SortableCell({
  id,
  itemIds,
  disabled,
  sorted,
  label,
  className,
  style,
  children,
}: {
  id: string
  itemIds: string[]
  disabled: boolean
  /** 工具列有排序 */
  sorted: boolean
  label: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const { setNodeRef } = useDroppable({ id, disabled })
  return (
    <SortableContext id={id} items={itemIds} strategy={sorted ? keepPlaceStrategy : verticalListSortingStrategy}>
      <section ref={setNodeRef} aria-label={label} className={className} style={style}>
        {children}
      </section>
    </SortableContext>
  )
}

/**
 * 一張可以拖的卡片。拖曳中原位換成一張空白的卡片(同大小、同外框,沒有內容)= 放開後的位置。
 * 只掛指標的拖曳(listeners),不掛 dnd-kit 的 role / tabIndex:卡片可聚焦的是標題那顆按鈕(_board-card.tsx)。
 */
export function SortableCard({
  id,
  draggable,
  droppable,
  placeholderHeight,
  children,
}: {
  id: string
  draggable: boolean
  droppable: boolean
  placeholderHeight?: number
  children: (props: { ref: (element: HTMLElement | null) => void; style: CSSProperties; listeners: Record<string, unknown> }) => ReactNode
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id,
    disabled: { draggable: !draggable, droppable: !droppable },
  })
  const style: CSSProperties = { transform: DndCSS.Translate.toString(transform), transition }
  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        aria-hidden
        className="shrink-0 rounded-md border border-divider bg-surface"
        style={{ ...style, height: placeholderHeight }}
      />
    )
  }
  return <>{children({ ref: setNodeRef, style, listeners: (draggable ? listeners : undefined) ?? {} })}</>
}

export function useBoardDrag({
  lanes,
  itemById,
  typeById,
  statusById,
  statuses,
  canEditItem,
  groupByTaskGroup,
  sorting,
  updateWorkItem,
  reorderWorkItems,
  onOpenItem,
  headerRef,
}: {
  lanes: BoardLane[]
  itemById: Map<string, WorkItem>
  typeById: (id: string) => WorkItemType | undefined
  statusById: (id: string) => Status | undefined
  /** 專案用得到的狀態(排序中算空位的位置) */
  statuses: Status[]
  canEditItem: (item: WorkItem) => boolean
  groupByTaskGroup: boolean
  sorting: SortingState
  updateWorkItem: (id: string, patch: Partial<Pick<WorkItem, 'statusId' | 'parentId'>>) => void
  reorderWorkItems: (sourceId: string, targetId: string, position: 'before' | 'after') => void
  onOpenItem: (id: string) => void
  /** 分泳道時黏在捲動盒頂端的欄頭列;不分泳道時是空的 */
  headerRef: RefObject<HTMLDivElement | null>
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE } }))
  /** 每一格目前的卡片順序(看板畫出來的樣子) */
  const baseCells = useMemo(() => {
    const cells = new Map<string, string[]>()
    for (const lane of lanes) {
      for (const [category, cards] of lane.cells) cells.set(cellKey(lane.id, category), cards.map((card) => card.id))
    }
    return cells
  }, [lanes])
  /** 拖曳中:卡片移到別格之後的樣子(放開才寫回) */
  const [dragCells, setDragCells] = useState<Map<string, string[]> | null>(null)
  const cells = dragCells ?? baseCells
  const cellsRef = useRef(cells)
  cellsRef.current = cells
  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeSize, setActiveSize] = useState<{ width: number; height: number } | null>(null)
  const lastOverIdRef = useRef<string | null>(null)
  /** 剛放開拖曳的那一下不要當成點卡片(指標放開在卡片上時瀏覽器會送 click) */
  const suppressClickUntilRef = useRef(0)
  /** 這一趟拖曳真的寫回了什麼(DS 播報的 getOutcome;沒寫回 = null,DS 念「沒有變更」) */
  const outcomeRef = useRef<DragOutcome | null>(null)
  const activeItem = activeId ? itemById.get(activeId) : undefined
  // 只建一次:給 DndContext 的設定身分要固定。不分泳道時沒有黏住的標題列,每一欄照 dnd-kit 預設捲
  const [dragScroll] = useState(() => {
    const own = createDragAutoScroll(() => {
      const header = headerRef.current
      const box = header?.closest<HTMLElement>('[data-radix-scroll-area-viewport]')
      // 觸發區 = 盒高的 20%(dnd-kit 的預設):往下的範圍照舊,往上從欄頭列下緣起一樣大
      return header && box ? { box, headerHeight: header.offsetHeight, edgeHeight: box.offsetHeight * 0.2 } : null
    })
    return { ...own, options: { canScroll: own.canScroll } }
  })
  useEffect(() => dragScroll.stop, [dragScroll])

  const laneOfItem = useCallback(
    (item: WorkItem) => (groupByTaskGroup ? taskGroupOf(item, itemById, typeById) ?? NO_TASK_GROUP_LANE_ID : ALL_LANE_ID),
    [groupByTaskGroup, itemById, typeById],
  )

  /** 這張卡能不能放進這一格(不能放的格在拖曳中變淡、不出現空位) */
  const canDropInCell = useCallback(
    (item: WorkItem, key: string) => {
      const { laneId, category } = parseCellKey(key)
      if (!canEditItem(item)) return false
      // 換泳道 = 換 Task group(改 Parent);只有直接掛在 Task group 底下那一層能換,子任務跟著它的上層
      if (laneId !== laneOfItem(item) && typeById(item.typeId)?.level !== 'task') return false
      return Boolean(boardTargetStatus(item, category, typeById(item.typeId), statusById))
    },
    [canEditItem, laneOfItem, statusById, typeById],
  )

  const findCell = (id: string, map: Map<string, string[]> = cellsRef.current): string | undefined => {
    if (isCellKey(id)) return map.has(id) ? id : undefined
    for (const [key, ids] of map) if (ids.includes(id)) return key
    return undefined
  }

  const collisionDetection: CollisionDetection = useCallback((args) => {
    dragScroll.follow(args.pointerCoordinates, false)
    const pointer = pointerWithin(args)
    const hits = pointer.length > 0 ? pointer : rectIntersection(args)
    let overId = getFirstCollision(hits, 'id')
    if (overId != null) {
      const key = String(overId)
      if (isCellKey(key)) {
        // 落在格子上:取格子裡離指標最近的那張卡(格子是空的就是格子本身)
        const ids = cellsRef.current.get(key) ?? []
        if (ids.length > 0) {
          const nearest = closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter((container) => ids.includes(String(container.id))),
          })
          overId = nearest[0]?.id ?? overId
        }
      }
      lastOverIdRef.current = String(overId)
      return [{ id: overId }]
    }
    // 指標移到兩格之間的空隙:沿用上一個落點,空位不閃
    return lastOverIdRef.current ? [{ id: lastOverIdRef.current }] : []
  }, [dragScroll])

  const reset = () => {
    dragScroll.stop()
    setActiveId(null)
    setActiveSize(null)
    setDragCells(null)
    lastOverIdRef.current = null
    suppressClickUntilRef.current = performance.now() + 300
  }

  const handleDragStart = ({ active }: DragStartEvent) => {
    dragScroll.stop()
    outcomeRef.current = null
    // 拖曳開始的那一刻 dnd-kit 還沒量好 active.rect,空位與拖曳影像的大小直接量那張卡
    const card = document.querySelector<HTMLElement>(`[data-work-item-card="${attrValue(String(active.id))}"]`)
    const rect = card?.getBoundingClientRect() ?? active.rect.current.initial
    setActiveId(String(active.id))
    setActiveSize(rect ? { width: rect.width, height: rect.height } : null)
    setDragCells(new Map([...baseCells].map(([key, ids]) => [key, [...ids]])))
  }

  /** 移到別格:空位跟著過去(同一格裡的讓位由 SortableContext 處理) */
  const handleDragOver = ({ active, over }: DragOverEvent) => {
    const item = itemById.get(String(active.id))
    if (!over || !item) return
    const fromKey = findCell(String(active.id))
    const toKey = findCell(String(over.id))
    if (!fromKey || !toKey || fromKey === toKey || !canDropInCell(item, toKey)) return
    setDragCells((previous) => {
      if (!previous) return previous
      const next = new Map(previous)
      const to = (next.get(toKey) ?? []).filter((id) => id !== item.id)
      let index = to.length
      if (sorting.length > 0) {
        // 排序中:空位直接放在換了狀態之後、照排序該在的位置
        const status = boardTargetStatus(item, parseCellKey(toKey).category, typeById(item.typeId), statusById)
        const candidates = [...to.flatMap((id) => itemById.get(id) ?? []), { ...item, statusId: status?.id ?? item.statusId }]
        index = sortBoardCards(candidates, sorting, statuses).findIndex((card) => card.id === item.id)
      } else if (!isCellKey(String(over.id))) {
        const overIndex = to.indexOf(String(over.id))
        const translated = active.rect.current.translated
        const below = translated ? translated.top + translated.height / 2 > over.rect.top + over.rect.height / 2 : false
        if (overIndex >= 0) index = overIndex + (below ? 1 : 0)
      }
      to.splice(index, 0, item.id)
      next.set(fromKey, (next.get(fromKey) ?? []).filter((id) => id !== item.id))
      next.set(toKey, to)
      return next
    })
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    outcomeRef.current = null
    const item = itemById.get(String(active.id))
    const map = cellsRef.current
    const key = findCell(String(active.id), map)
    reset()
    if (!item || !key || !over || !canDropInCell(item, key)) return
    let ids = map.get(key) ?? []
    const overId = String(over.id)
    if (sorting.length === 0 && !isCellKey(overId) && overId !== item.id && findCell(overId, map) === key) {
      ids = arrayMove(ids, ids.indexOf(item.id), ids.indexOf(overId))
    }
    const { laneId, category } = parseCellKey(key)
    const nextStatus = boardTargetStatus(item, category, typeById(item.typeId), statusById)
    if (!nextStatus) return
    const patch: Partial<Pick<WorkItem, 'statusId' | 'parentId'>> = {}
    if (nextStatus.id !== item.statusId) patch.statusId = nextStatus.id
    if (groupByTaskGroup && laneId !== laneOfItem(item)) {
      patch.parentId = laneId === NO_TASK_GROUP_LANE_ID ? undefined : laneId
    }
    if (Object.keys(patch).length > 0) updateWorkItem(item.id, patch)
    // 順序:不排序時照放下的位置排(改的是專案的手動順序);排序中位置由排序決定
    const before = baseCells.get(key) ?? []
    const orderChanged = ids.length !== before.length || ids.some((id, index) => id !== before[index])
    if (sorting.length === 0 && orderChanged) {
      const index = ids.indexOf(item.id)
      if (ids[index + 1]) reorderWorkItems(item.id, ids[index + 1], 'before')
      else if (ids[index - 1]) reorderWorkItems(item.id, ids[index - 1], 'after')
    }
    // 播報(DS DragOutcome):換欄念「到哪一欄」(Tasks 原例「Moved P9-4 to In progress」),換泳道念泳道名,同一格重排只念名稱
    const laneName = laneId === NO_TASK_GROUP_LANE_ID ? 'No task group' : itemById.get(laneId)?.title
    if (patch.statusId) outcomeRef.current = { kind: { text: 'work item' }, name: item.index, destination: nextStatus.name }
    else if ('parentId' in patch) outcomeRef.current = { kind: { text: 'work item' }, name: item.index, destination: laneName }
    else if (orderChanged) outcomeRef.current = { kind: { text: 'work item' }, name: item.index }
  }

  /** DS 播報念名稱:卡片 = 編號,格子 = 欄名(永不念內部 id) */
  const describe = useCallback(
    (ref: DragItemRef): DragItemInfo | undefined => {
      const id = String(ref.id)
      if (isCellKey(id)) return { name: STATUS_CATEGORIES.find((category) => category.key === parseCellKey(id).category)?.label }
      const item = itemById.get(id)
      return item ? { name: item.index } : undefined
    },
    [itemById],
  )

  const openCard = (id: string) => {
    if (performance.now() < suppressClickUntilRef.current) return
    onOpenItem(id)
  }

  /** 拖曳中這一格能不能放(不能放 = 變淡、卡片不收落點) */
  const cellAllowed = (laneId: string, category: StatusCategory) => !activeItem || canDropInCell(activeItem, cellKey(laneId, category))

  return {
    sensors,
    collisionDetection,
    autoScroll: dragScroll.options,
    cells,
    activeItem,
    activeSize,
    outcomeRef,
    describe,
    openCard,
    cellAllowed,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDragCancel: reset,
  }
}
