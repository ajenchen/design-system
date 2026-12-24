// 看板檢視頁範例:專案的 Board 檢視(`_` 前綴 = 示範用的私有 helper,不進 index)。照抄下游 Tasks `pages/work-items/WorkItemsBoard.tsx`。
// DS 沒有看板 / 泳道元件(待辦 BL-060 dropped:由產品自做),這一則是給消費者照抄的範例,不是元件。
// 改動(為了放進 DS 範例):Tasks 的資料層(store / 權限 / 匯出對話框 / 建立對話框)換成範例內的示範資料與 state,權限全開;
// 讀屏播報改用 DS `useDragAccessibility`(Tasks 原註解「DS 加『目的地容器』後改用」,BL-184)。
// ── 消費的 SSOT ──
// - 頁面:../AppShell/app-shell.tsx 主內容區;容器左右 loose、上 tight(頁首 → 工具列,layoutSpace.spec.md 規則 2)、下 loose(規則 4;
//   有看板時寫在捲動的內容裡、捲動區到主區底 —— _board-layout.ts BOARD_SCROLL_BLEED;空狀態才由整頁那一層給)
// - 工具列:_board-toolbar.tsx(action-bar.spec.md「搜尋框」);空狀態:../Empty/empty.tsx(無框 → 上下 2 × --layout-space-bottom,empty.spec.md「垂直定位」)
// - 捲動:../ScrollArea/scroll-area.tsx(欄內各自捲;viewportTabIndex={-1} = 裡面的卡片自己就是停點)
// - 按鈕:../Button/button.tsx(新增 = text xs;泳道收合 = text xs iconOnly + aria-expanded)
// - 收合箭頭轉動:../../tokens/motion/disclosure-motion.ts disclosureIndicatorMotion
// - 拖曳:_board-drag.tsx + ../../lib/drag-announcements.ts useDragAccessibility(播報 / polite 區 / 拖曳中 Esc 只取消拖曳)
// - 拖曳影像疊放:elevation.spec.md「疊放順序」拖曳影像 999
//
// 版面:欄 = 一個狀態分類(Unstarted / Started / Done;Cancelled 預設不顯示,⋮ 打開),寬度固定;欄與欄 8;
//   不分泳道:每一欄自己捲(欄高 = 內容,最多到離容器底 loose);放不下所有欄時整個看板水平捲。
//   依 Task group 分泳道:欄頭一列固定在上面;每個 Task group 一列(標題列 → 格子 8),整個看板一起上下捲。
// 這兩處跟 DS 規格不同,是下游 Tasks owner 2026-11-29 的決定(照抄):
//   - 欄頭 / 泳道的數字緊跟在名稱後、0 也顯示(DS item-anatomy.spec.md「Row header 計數 suffix」是數字靠右、0 不顯示)
//   - 泳道收合鈕在最前面(DS item-anatomy.spec.md「可收合 section header」是標題後面)
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DndContext, MeasuringStrategy } from '@dnd-kit/core'
import type { SortingState } from '@tanstack/react-table'
import { ChevronRight, Plus, SearchX, type LucideProps } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Empty } from '@/design-system/components/Empty/empty'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'
import { createEmptyFilterTree, isFilterTreeActive, type FilterTree } from '@/design-system/components/DataTable/data-table-filter-panel'
import { disclosureIndicatorMotion } from '@/design-system/tokens/motion/disclosure-motion'
import { useDragAccessibility } from '@/design-system/lib/drag-announcements'
import { DragOverlayPortal } from '@/design-system/lib/drag-overlay-portal'
import { cn } from '@/lib/utils'
import { BOARD_ITEMS, BOARD_MEMBERS, BOARD_STATUSES, BOARD_TYPES, type StatusCategory, type WorkItem } from './_board-data'
import { STATUS_CATEGORIES, statusCategoryVisual, toPersonValue, TypeIcon } from './_board-meta'
import {
  ALL_LANE_ID,
  DEFAULT_BOARD_CATEGORIES,
  NO_TASK_GROUP_LANE_ID,
  buildBoardLanes,
  categoryOf,
  isBoardCard,
  sortBoardCards,
  useBoardPrefs,
  type BoardLane,
  type BoardPrefs,
} from './_board-model'
import { BOARD_COLUMN_WIDTH, BOARD_LAYOUT, BOARD_SCROLL_BLEED } from './_board-layout'
import { cellKey, SortableCard, SortableCell, useBoardDrag } from './_board-drag'
import { BoardToolbar, evaluateWorkItemFilter } from './_board-toolbar'
import { BoardCard } from './_board-card'

/** 泳道收合鈕的箭頭:收合時朝右、展開時轉 90° 朝下;顏色 fg-muted、滑過整顆 → fg-secondary */
const LaneToggleChevron = forwardRef<SVGSVGElement, LucideProps>(function LaneToggleChevron({ className, ...props }, ref) {
  return (
    <ChevronRight
      ref={ref}
      className={cn(className, 'text-fg-muted group-hover/lane-toggle:text-fg-secondary', disclosureIndicatorMotion, 'group-aria-expanded/lane-toggle:rotate-90')}
      {...props}
    />
  )
})

/** 欄頭與泳道標題旁的數量:跟前面的字一樣大、離前面的字 8、muted、一般字重、tabular-nums;0 也顯示(看板的欄固定並排) */
function BoardCount({ count }: { count: number }) {
  return (
    <span className="shrink-0 text-body font-normal tabular-nums text-fg-muted">
      {count}
      <span className="sr-only"> work item{count === 1 ? '' : 's'}</span>
    </span>
  )
}

/** 範例的資料層:一份工作項目 state,改狀態 / 換上層 / 手動排序都寫回這裡(產品裡是 store) */
function useDemoWorkItems() {
  const [items, setItems] = useState<WorkItem[]>(BOARD_ITEMS)
  const updateWorkItem = useCallback((id: string, patch: Partial<Pick<WorkItem, 'statusId' | 'parentId'>>) => {
    setItems((previous) => previous.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }, [])
  const reorderWorkItems = useCallback((sourceId: string, targetId: string, position: 'before' | 'after') => {
    setItems((previous) => {
      const source = previous.find((item) => item.id === sourceId)
      if (!source) return previous
      const rest = previous.filter((item) => item.id !== sourceId)
      const index = rest.findIndex((item) => item.id === targetId)
      if (index < 0) return previous
      rest.splice(position === 'before' ? index : index + 1, 0, source)
      return rest
    })
  }, [])
  return { items, updateWorkItem, reorderWorkItems }
}

const statusById = (id: string) => BOARD_STATUSES.find((status) => status.id === id)
const typeById = (id: string) => BOARD_TYPES.find((type) => type.id === id)
const memberById = (id: string) => BOARD_MEMBERS.find((member) => member.id === id)
/** 範例權限全開(產品裡依角色與項目判斷) */
const canEditItem = () => true

export function BoardView({
  projectName,
  onOpenItem,
  onCreateItem,
  initialPrefs,
}: {
  projectName: string
  onOpenItem: (item: WorkItem) => void
  onCreateItem: (defaults: { category: string; laneTitle?: string }) => void
  /** 一開始的看板設定(分泳道那一則 story 用) */
  initialPrefs?: Partial<BoardPrefs>
}) {
  const { items, updateWorkItem, reorderWorkItems } = useDemoWorkItems()
  const [prefs, updatePrefs] = useBoardPrefs(initialPrefs)
  const [search, setSearch] = useState('')
  const [filterTree, setFilterTree] = useState<FilterTree>(() => createEmptyFilterTree('flat'))
  const [sorting, setSorting] = useState<SortingState>([])
  const searchInputRef = useRef<HTMLInputElement>(null)
  /** 不分泳道時欄的最大高 = 看板那一塊的高 − 底部 loose(欄裡自己捲;那段 loose 在捲動內容裡,橫向捲軸浮在上面) */
  const [boardFrame, setBoardFrame] = useState<HTMLDivElement | null>(null)
  const [boardHeight, setBoardHeight] = useState<number | undefined>(undefined)
  useEffect(() => {
    if (!boardFrame) return
    const observer = new ResizeObserver(() => setBoardHeight(boardFrame.clientHeight))
    observer.observe(boardFrame)
    return () => observer.disconnect()
  }, [boardFrame])

  const boardItems = useMemo(() => items.filter((item) => isBoardCard(item, typeById)), [items])
  const personOf = useCallback((id: string) => {
    const member = memberById(id)
    return member ? toPersonValue(member) : null
  }, [])

  const categories = useMemo<StatusCategory[]>(
    () => (prefs.showCancelled ? [...DEFAULT_BOARD_CATEGORIES, 'cancelled'] : DEFAULT_BOARD_CATEGORIES),
    [prefs.showCancelled],
  )
  const searchQuery = search.trim()
  const otherFiltersActive = isFilterTreeActive(filterTree)
  const filterActive = Boolean(searchQuery) || otherFiltersActive
  const cards = useMemo(() => {
    const query = searchQuery.toLowerCase()
    const visible = boardItems.filter(
      (item) =>
        categories.includes(categoryOf(item, statusById) as StatusCategory) &&
        (!query || `${item.title} ${item.index}`.toLowerCase().includes(query)) &&
        evaluateWorkItemFilter(filterTree, item, personOf),
    )
    return sortBoardCards(visible, sorting, BOARD_STATUSES)
  }, [boardItems, categories, filterTree, personOf, searchQuery, sorting])
  const lanes = useMemo(
    () =>
      buildBoardLanes({
        cards,
        allItems: items,
        categories,
        groupByTaskGroup: prefs.groupByTaskGroup,
        showEmptyLanes: !filterActive,
        statusById,
        typeById,
      }),
    [cards, categories, filterActive, items, prefs.groupByTaskGroup],
  )
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  const openItem = (id: string) => {
    const item = itemById.get(id)
    if (item) onOpenItem(item)
  }
  const drag = useBoardDrag({
    lanes,
    itemById,
    typeById,
    statusById,
    statuses: BOARD_STATUSES,
    canEditItem,
    groupByTaskGroup: prefs.groupByTaskGroup,
    sorting,
    updateWorkItem,
    reorderWorkItems,
    onOpenItem: openItem,
  })
  // 讀屏播報(DS):放下念「Moved work item MA-3 to In progress」;只有指標拖曳 → keyboard: 'none'(提起句只念放開放下、Esc 取消;鍵盤改走卡片 Enter 開詳情)
  const dragA11y = useDragAccessibility({
    getOutcome: () => drag.outcomeRef.current,
    kind: { text: 'work item' },
    describe: drag.describe,
    sortable: true,
    keyboard: 'none',
  })

  const clearFilters = () => {
    setSearch('')
    setFilterTree(createEmptyFilterTree('flat'))
    window.setTimeout(() => searchInputRef.current?.focus(), 0)
  }

  const columns = STATUS_CATEGORIES.filter((category) => categories.includes(category.key))
  // 建立對話框不提供 Cancelled,所以 Cancelled 欄沒有新增鈕
  const canCreateIn = (category: StatusCategory) => category !== 'cancelled'
  const laneTitle = (lane: BoardLane) => lane.taskGroup?.title ?? 'No task group'
  const requestCreate = (label: string, lane: BoardLane) =>
    onCreateItem({ category: label, laneTitle: lane.id !== ALL_LANE_ID && lane.id !== NO_TASK_GROUP_LANE_ID ? laneTitle(lane) : undefined })
  const assigneesOf = (item: WorkItem) =>
    item.assigneeIds.flatMap((id) => {
      const member = memberById(id)
      return member ? [member] : []
    })

  /** 一格裡的卡片(拖曳中照拖曳的預覽)+ 新增鈕 */
  const cellContent = (lane: BoardLane, category: StatusCategory, label: string) => {
    const allowed = drag.cellAllowed(lane.id, category)
    const ids = drag.cells.get(cellKey(lane.id, category)) ?? []
    return (
      <>
        {ids.map((id) => {
          const card = itemById.get(id)
          if (!card) return null
          return (
            <SortableCard
              key={id}
              id={id}
              draggable={canEditItem()}
              droppable={!drag.activeItem || allowed}
              placeholderHeight={drag.activeSize?.height}
            >
              {({ ref, style, listeners }) => (
                <BoardCard
                  ref={ref}
                  style={style}
                  {...listeners}
                  item={card}
                  type={typeById(card.typeId)}
                  status={statusById(card.statusId)}
                  assignees={assigneesOf(card)}
                  onOpen={drag.openCard}
                />
              )}
            </SortableCard>
          )
        })}
        {canCreateIn(category) && (
          <Button
            variant="text"
            size="xs"
            startIcon={Plus}
            // 撐滿欄寬用寬度參數(button.spec.md「橫排裡不被擠」:fill = `w-full`);shrink-0 = 欄內卡片多到要捲時這顆不被壓扁(fill 不帶 shrink-0,只有 hug 帶)
            width="fill"
            className="shrink-0"
            aria-label={`Create work item in ${label}${lane.taskGroup ? `, ${lane.taskGroup.title}` : ''}`}
            onClick={() => requestCreate(label, lane)}
          >
            Create
          </Button>
        )}
      </>
    )
  }

  /** 一格的外框:淺灰底;拖曳中不能放的格變淡(不變色、不出現空位) */
  const cellClassName = (laneId: string, category: StatusCategory, extra: string) =>
    cn(BOARD_LAYOUT.cell, !drag.cellAllowed(laneId, category) && 'opacity-disabled', extra)

  /** 每一欄的卡片數(篩選後;分泳道時是各泳道加起來) */
  const countByCategory = new Map<StatusCategory, number>()
  for (const card of cards) {
    const category = categoryOf(card, statusById)
    if (category) countByCategory.set(category, (countByCategory.get(category) ?? 0) + 1)
  }

  /** 欄頭:分類圖示 16 → 8 → 名稱 14 → 8 → 數量;最右邊可以放 xs 的新增鈕(這一列的高 = xs 按鈕高) */
  const columnHeader = (category: StatusCategory, label: string, action?: ReactNode) => {
    const visual = statusCategoryVisual(category)
    const Icon = visual.icon
    return (
      <div className={BOARD_LAYOUT.header}>
        <div className={BOARD_LAYOUT.headerRow}>
          <Icon aria-hidden size={16} className={cn('shrink-0', visual.colorClass)} />
          <h2 className="min-w-0 truncate text-body font-medium text-foreground">{label}</h2>
          <BoardCount count={countByCategory.get(category) ?? 0} />
          {action && <span className="ml-auto flex shrink-0">{action}</span>}
        </div>
      </div>
    )
  }

  const noResults = filterActive && cards.length === 0
  /** 分泳道時,欄頭那一列與每個泳道那一列用同一組欄寬 → 上下對齊 */
  const laneGridStyle: CSSProperties = { gridTemplateColumns: `repeat(${columns.length}, ${BOARD_COLUMN_WIDTH}px)` }

  const board = prefs.groupByTaskGroup ? (
    // ── 依 Task group 分泳道:整個看板一起捲,欄頭一列固定在上面 ──
    // 捲動區用 DS ScrollArea(Tasks 原為原生 overflow-auto;DS 規定跨 OS 一致的捲軸,build-ui-canonicals.md「overflow 使用三規則」)
    <ScrollArea className={cn('min-h-0 flex-1', BOARD_SCROLL_BLEED.scroller)}>
      {/* 底部 loose(BOARD_SCROLL_BLEED.content)接在最後一個泳道後面、跟著一起捲 */}
      <div className={cn('flex w-max flex-col', BOARD_SCROLL_BLEED.content)}>
        {/* 欄頭列 → 第一個泳道 = tight,這段底是欄頭列自己帶的(同底色):捲動時格子不會貼著欄頭滑進去 */}
        {/* 底色要擋得住:卡片會從這一列底下捲過去。深色的 --surface 是半透明白,單用 bg-surface 卡片的字會透上來疊在欄名上,
            所以實底 --canvas 上再疊一層 --surface(同 ../Calendar/calendar-more-list.tsx);沒捲的時候顏色不變,淺色兩者都不透明 */}
        <div
          className={cn(
            'sticky top-0 z-[1] grid bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))] pb-[var(--layout-space-tight)]',
            BOARD_LAYOUT.columnGap,
          )}
          style={laneGridStyle}
        >
          {columns.map(({ key, label }) => (
            <div key={key} className={BOARD_LAYOUT.cell}>
              {columnHeader(key, label)}
            </div>
          ))}
        </div>
        {/* 泳道與泳道 tight:比泳道標題 → 自己的格子的 8 大,看得出標題屬於下面那一排。
            data-layout-region="bounded":整個看板是一整塊格子(同一種灰底格子橫著並排,幾排都算、泳道收合也算 ——
            layoutSpace.spec.md 總原則 ③ 第 2 條 (a))→ 底 = 上一層那段 loose,不照「一串」的縫。標在這一層、不標在給底部內距的上一層
            (標在那一層會把內距算進一整塊裡,量不到它離邊多遠)。主區沒有宣告 data-layout-body,這個標記只給閘認、不改值。
            isolate:泳道自成一層疊放(卡片頭像的 z-[1] 只在這一層裡比),捲過去時不畫到上面固定的欄頭列(z-[1])之上(BL-354 實量) */}
        <div data-layout-region="bounded" className="isolate flex flex-col gap-[var(--layout-space-tight)]">
          {lanes.map((lane) => {
            const collapsed = prefs.collapsedLanes.includes(lane.id)
            const title = laneTitle(lane)
            const regionId = `board-lane-${lane.id}`
            const laneType = lane.taskGroup ? typeById(lane.taskGroup.typeId) : undefined
            return (
              <section key={lane.id} aria-label={title} className={BOARD_LAYOUT.lane}>
                {/* 泳道標題列:收合鈕在最前面(下游 Tasks owner 照參考圖;DS 可收合標題列放在標題後面)→ 類型圖示 → 編號｜標題 → 卡片數
                    @section-header-ok: 收合鈕放最前面是下游 Tasks owner 2026-11-29 的決定(照抄) */}
                <div className={BOARD_LAYOUT.laneHeader}>
                  <Button
                    variant="text"
                    size="xs"
                    iconOnly
                    startIcon={LaneToggleChevron}
                    className="group/lane-toggle shrink-0"
                    aria-label={`Expand or collapse ${title}`}
                    aria-expanded={!collapsed}
                    aria-controls={regionId}
                    onClick={() =>
                      updatePrefs({
                        collapsedLanes: collapsed ? prefs.collapsedLanes.filter((id) => id !== lane.id) : [...prefs.collapsedLanes, lane.id],
                      })
                    }
                  />
                  {lane.taskGroup ? (
                    // Task group 的圖示 + 編號｜標題 = 那個 Task group 本身:點了打開它的詳情;滑過整塊變 hover 藍,不加底線
                    <h2 className="flex min-w-0">
                      <button type="button" className={cn('group/lane-title', BOARD_LAYOUT.laneTitle)} onClick={() => onOpenItem(lane.taskGroup!)}>
                        {laneType && <TypeIcon type={laneType} size="md" />}
                        <span className="truncate text-body font-medium text-foreground group-hover/lane-title:text-primary-hover">
                          <span className="font-normal tabular-nums text-fg-secondary group-hover/lane-title:text-primary-hover">{lane.taskGroup.index}｜</span>
                          {title}
                        </span>
                      </button>
                    </h2>
                  ) : (
                    <h2 className="min-w-0 truncate text-body font-medium text-foreground">{title}</h2>
                  )}
                  <BoardCount count={lane.count} />
                </div>
                {!collapsed && (
                  <div id={regionId} className={cn('grid', BOARD_LAYOUT.columnGap)} style={laneGridStyle}>
                    {columns.map(({ key, label }) => (
                      <SortableCell
                        key={key}
                        id={cellKey(lane.id, key)}
                        itemIds={drag.cells.get(cellKey(lane.id, key)) ?? []}
                        disabled={Boolean(drag.activeItem) && !drag.cellAllowed(lane.id, key)}
                        sorted={sorting.length > 0}
                        label={`${title}, ${label}`}
                        className={cellClassName(lane.id, key, BOARD_LAYOUT.bodyAll)}
                      >
                        {cellContent(lane, key, label)}
                      </SortableCell>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  ) : (
    // ── 不分泳道:每一欄自己捲,欄高 = 內容(最多到可用高度)──
    // 橫向捲動用 DS ScrollArea(Tasks 原為原生 overflow-x-auto);ScrollArea 的內層不給確定的高,欄的最大高改量外層的高(boardHeight)
    // 捲動區到主區底(橫向捲軸貼主區底);底部 loose 在捲動內容裡(BOARD_SCROLL_BLEED.content),所以欄的最大高扣掉它 → 欄最高停在離主區底 loose
    <div ref={setBoardFrame} className={cn('flex min-h-0 flex-1', BOARD_SCROLL_BLEED.scroller)}>
      <ScrollArea className="min-w-0 flex-1">
      <div className={cn('flex w-max items-start', BOARD_LAYOUT.columnGap, BOARD_SCROLL_BLEED.content)}>
        {columns.map(({ key, label }) => (
          <SortableCell
            key={key}
            id={cellKey(ALL_LANE_ID, key)}
            itemIds={drag.cells.get(cellKey(ALL_LANE_ID, key)) ?? []}
            disabled={Boolean(drag.activeItem) && !drag.cellAllowed(ALL_LANE_ID, key)}
            sorted={sorting.length > 0}
            label={label}
            className={cellClassName(ALL_LANE_ID, key, 'shrink-0')}
            style={{ width: BOARD_COLUMN_WIDTH, maxHeight: boardHeight === undefined ? undefined : `calc(${boardHeight}px - var(--layout-space-loose))` }}
          >
            {columnHeader(
              key,
              label,
              canCreateIn(key) ? (
                <Button
                  variant="text"
                  size="xs"
                  iconOnly
                  startIcon={Plus}
                  aria-label={`Create work item in ${label}`}
                  onClick={() => lanes[0] && requestCreate(label, lanes[0])}
                />
              ) : undefined,
            )}
            <ScrollArea className="min-h-0" fillX viewportTabIndex={-1}>
              <div className={BOARD_LAYOUT.body}>{lanes[0] && cellContent(lanes[0], key, label)}</div>
            </ScrollArea>
          </SortableCell>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  )

  return (
    <div className="flex h-full min-h-0 flex-col" role="region" aria-label={`${projectName} board`}>
      {/* 下方的 loose 只有空狀態由這一層給;有看板時寫在捲動的內容裡,捲動區與橫向捲軸到主區底(BL-354,BOARD_SCROLL_BLEED) */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)]',
          noResults && 'pb-[var(--layout-space-loose)]',
        )}
      >
        <BoardToolbar
          search={search}
          setSearch={setSearch}
          searchInputRef={searchInputRef}
          filterTree={filterTree}
          setFilterTree={setFilterTree}
          filterTypes={BOARD_TYPES.filter((type) => boardItems.some((item) => item.typeId === type.id))}
          filterStatuses={BOARD_STATUSES.filter((status) => boardItems.some((item) => item.statusId === status.id))}
          filterMembers={BOARD_MEMBERS.filter((member) => boardItems.some((item) => item.assigneeIds.includes(member.id)))}
          sorting={sorting}
          setSorting={setSorting}
          prefs={prefs}
          updatePrefs={updatePrefs}
        />

        {/* 搜尋 / 篩選後的結果數(常駐的 polite live region;0 筆由下面的空狀態那一格報) */}
        <p role="status" className="sr-only">
          {filterActive && cards.length > 0 ? `${cards.length} work item${cards.length === 1 ? '' : 's'} found` : ''}
        </p>

        <div role="status">
          {/* 看板沒有外框 → placement="page"(empty.spec.md「垂直定位」無框:貼上方、上下 2 × bottom,由 Empty 給) */}
          {noResults && (
            <Empty
              placement="page"
              icon={SearchX}
              description={
                searchQuery && otherFiltersActive
                  ? `No work items match “${searchQuery}” and the selected filters.`
                  : searchQuery
                    ? `No work items match “${searchQuery}”.`
                    : 'No work items match the selected filters.'
              }
              action={
                <Button variant="tertiary" onClick={clearFilters}>
                  {isFilterTreeActive(filterTree) ? 'Clear filters' : 'Clear search'}
                </Button>
              }
            />
          )}
        </div>

        {!noResults && (
          <DndContext
            sensors={drag.sensors}
            collisionDetection={drag.collisionDetection}
            measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            onDragStart={drag.handleDragStart}
            onDragOver={drag.handleDragOver}
            onDragEnd={drag.handleDragEnd}
            onDragCancel={drag.handleDragCancel}
            accessibility={dragA11y.accessibility}
          >
            {/* 拖曳中的 Esc 只取消拖曳、不關外層浮層(drag-canonical.md invariant 8) */}
            <div {...dragA11y.escapeLayer} className="flex min-h-0 flex-1 flex-col">
              {board}
            </div>
            {dragA11y.liveRegion}
            {/* 拖曳影像:黏在指標上的那張卡;經 lib/drag-overlay-portal.tsx portal 到 body、帶看板所在那一區的主題與密度(BL-023),
                層級 999 收在那一支(elevation.spec.md 疊放順序第 10 列);放下的飛回動畫照 dnd-kit 預設(修前就是預設) */}
            <DragOverlayPortal>
              {drag.activeItem ? (
                <BoardCard
                  overlay
                  item={drag.activeItem}
                  type={typeById(drag.activeItem.typeId)}
                  status={statusById(drag.activeItem.statusId)}
                  assignees={assigneesOf(drag.activeItem)}
                  style={drag.activeSize ? { width: drag.activeSize.width } : undefined}
                />
              ) : null}
            </DragOverlayPortal>
          </DndContext>
        )}
      </div>
    </div>
  )
}
