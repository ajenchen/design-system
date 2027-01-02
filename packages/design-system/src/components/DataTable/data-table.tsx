// code-quality-allow: file-size — foundational composite — 拆檔會複雜化 context / ref / state 同步
//
// ── 檔案結構(2026-05-03 split matrix;2026-06-11 自 data-table.spec.md 遷入,Level 4 code home)──
// 每個檔過 M21 / M17 / Rule-of-3 三 test:
//   - data-table.tsx(主,foundational)
//   - data-table-filter-panel.tsx + data-table-sort-manager.tsx + data-table-column-visibility-panel.tsx(panel state 隔離)
//   - data-table-filter-group.tsx + data-table-filter-value-picker.tsx(@internal;2026-07-14 filter panel
//     過 800 hard cap 拆檔 — row/nested-group renderer + ValueShape picker,只被 panel 消費)
//   - cell-registry.tsx(column type → cell view / edit 解析 SSOT)
//   - data-table-interaction-layer.tsx + active-editor-controller.ts(spreadsheet overlay + portal editor)
//   - column-types.ts + filter-operators.ts(✓ Rule-of-3 SSOT,3+ consumer)
//   - filter-tree.ts(pure data + eval,test isolation)
//   - lib/column-meta.ts(Internal SSOT,消 5 處 `(col as any)`)
//   - + stories / spec / css
// M21 retract:filter-value-picker.tsx 1 consumer → 2026-05-03 inline 回 panel(上列 2026-07-14
//   @internal 拆檔非 M21 迴轉:非 public 抽象,file-size hard cap 驅動,consumer 仍只見 panel)。
import * as React from 'react'
import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import { listen } from '@/design-system/lib/listen'
// 這一段的先後有用意:打包照 import 的先後排,而壓縮(gzip)只認得前 32KB 內出現過的寫法 —— 先表格引擎與拖放、再整批元件(欄位與選單
// 彼此的寫法最像)、最後才是表格自己的小檔,傳到瀏覽器的整包少約 1.9 kB;打散就又變大。畫面與行為跟先後無關。
// `./cell-registry` 會帶進整批欄位,算元件那一批:搬到最後,省下的就全部吐回去。
import {
  useTable,
  flexRender,
  type ColumnDef,
  type AccessorColumnDef,
  type DisplayColumnDef,
  type RowData,
  type SortingState,
  type TableOptions,
  type Column,
} from '@tanstack/react-table'
import { dataTableFeatures, type DataTableFeatures } from './lib/table-features'
// **v15.0 Path B**(對齊 user:source 留原位 / indicator 為 drop preview / 不 auto-shift(轉述)directive):
// 砍 useSortable + SortableContext 用 useDraggable + useDroppable 分離 hooks(對齊 DS 內 TreeView SSOT)。
import { DndContext, useDraggable, useDroppable, closestCenter, pointerWithin, rectIntersection, useSensor, useSensors, PointerSensor, KeyboardSensor, type DragEndEvent, type DragMoveEvent, type CollisionDetection } from '@dnd-kit/core'
import { elementScroll, measureElement, observeElementOffset, observeElementRect, Virtualizer, type VirtualItem, type VirtualizerOptions } from '@tanstack/react-virtual'
import { Empty } from '@/design-system/components/Empty/empty'
// L5 分頁(2026-07-06):Pagination = 分頁完整功能 SSOT(頁碼 + showTotal + 每頁筆數選單
// 全 own 在 Pagination)—— DataTable 只轉發 config
import { Pagination, type PaginationLabels } from '@/design-system/components/Pagination/pagination'
import { cellDrawsNavigateShell, cellHasOpenTarget, cellStartContent, isNavigateValuedType } from './lib/navigate-valued'
import { resolveCellComponent, CELL_EDIT_ENTRY_ATTR, DATA_TABLE_CELL_DEFAULT_LABELS, DataTableCellLabelsContext, type CellComponentProps, type DataTableCellLabels } from './cell-registry'
import { RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import { DropdownMenu, DropdownMenuTrigger, PlainDropdownMenuContent as DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { DataTableInteractionLayer } from './data-table-interaction-layer'
import { holdFocusAcrossRegions, relayFocusFromDetachingBar, relayFocusFromDetachingRow } from './data-table-removal-focus'
import { smoothUnlessReduced } from '@/design-system/lib/scroll-behavior'
import { focusableContainer } from '@/design-system/lib/collection-removal-focus'
import { DEFAULT_ROW_MOVE_ACTIONS, ROW_TREE_ROOT, buildRowTree, createRowWriteTrips, isRowMoveNoop, isRowMoveStructurallyValid, rowDropZone, rowMoveLanding, rowSiblingStep, siblingsWithout, type DataTableRowMoveAction, type DataTableRowMovePosition, type RowTree } from './lib/row-move'
import { DataTableAutoRowMoveMenu, DataTableRowIdContext, DataTableRowMoveControllerContext, DataTableRowMoveDialog, rowMoveParentCandidates, type RowMoveController, type RowMoveDialogLabels, type RowMoveItemState, type RowMoveMenuLabels } from './data-table-row-move-dialog'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { escapeLayerProps, isEscapeForControl } from '@/design-system/lib/overlay-escape'
import { scrollFromOwner, scrollerFrom } from '@/design-system/lib/overlay-scroll-handoff'
import { createPortal, flushSync } from 'react-dom'
import { FieldInnerLayerProvider, FieldSurfaceSizeProvider, TableScrollProvider, useFieldContext, useTableIsScrolling } from '@/design-system/components/Field/field-context'
import { cva, type VariantProps } from 'class-variance-authority'
import { ChevronDown, ChevronRight, ArrowUp, ArrowDown, MoveHorizontal, Filter as FilterIcon, EyeOff, X as XIcon, GripVertical, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { disclosureIndicatorMotion } from '@/design-system/tokens/motion/disclosure-indicator-motion'
import { ResizeHandle } from '@/design-system/patterns/resize-handle/resize-handle'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { type DragItemInfo, type DragItemRef, type DragOutcome, useDragAccessibility } from '@/design-system/lib/drag-announcements'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { trackArrowPress } from '@/design-system/lib/radio-arrow-press'
import { onFontsLoaded } from '@/design-system/lib/font-load'
import { named, withStatics } from '@/design-system/lib/named-component'
import { registerTabOrder, tabbableOrder } from '@/design-system/lib/focus-after-trigger'
import { compositeRootOf, isTextEntryElement } from '@/design-system/lib/roving-list-keyboard'
import { dsDevSubjectOf, dsDevWarn, useDevEffect } from '@/design-system/lib/dev-warnings'
import { dragSourceStyle, dragGhostClass, dropIndicatorRow, dropIndicatorColumn, dragActiveCursor, dragHandleCursorClass, forwardDragActivatorAttributes, reconstructFullRowGhost, snapToCursorModifier, DRAG_ACTIVATION_DISTANCE_PX, createStepToNeighborCoordinateGetter, dropIndicatorInside } from '@/design-system/lib/drag-visual'
import { DragOverlayPortal } from '@/design-system/lib/drag-overlay-portal'
import { nakedCellEditableDisplayHover, nakedCellViewBorderY, fieldDisplayTextClass } from '@/design-system/components/Field/field-wrapper'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { FocusedTextTip } from '@/design-system/patterns/element-anatomy/focused-text-tip'
import { ItemAvatar, ItemContent, ItemIcon, ItemInlineActionButton, ItemPrefix, ItemSuffix, RowSizeProvider } from '@/design-system/patterns/element-anatomy/item-anatomy'
import type { AvatarData } from '@/design-system/components/Avatar/avatar'
import { columnTypeDefaults, type ColumnType } from './column-types'
import { nextSorting, columnMenuSortItems, sortPriorityLabel, sortPriorityDescription, sortChangeAnnouncement, DATA_TABLE_SORT_DEFAULT_LABELS, type DataTableSortLabels, type SortAction } from './lib/sort-cycle'
import { columnAllowsFilter, columnAllowsResize, columnMenuGroups, type ColumnMenuItem } from './lib/column-menu'
import { cellEditId, editingCellMovesRegion, editingRowIndexesOf } from './lib/editing-rows'
import { useHeldWhileEditing } from './lib/use-held-while-editing'
import { useMeasuredState } from './lib/use-measured-state'
import { useTableUnderlay } from './lib/use-table-underlay'
import { watchShift } from '@/design-system/lib/watch-shift'
import { whenLaidOut } from '@/design-system/lib/when-laid-out'
import { heightsByRow, heldAmong, rowsDrawn, rowsStacked, scrollTopFor, scrollWithContent, standInForTop, useKeepPlace, type HeldRow } from './lib/keep-place'
import { OWN_ROW, ownAll, ownCell, ownClosest, watchPointerOver } from './lib/own-table'
import { attrValue } from '@/design-system/lib/attr-value'
import { tableOptionsRenderDeps } from './lib/render-input-deps'
import { ScrollbarFilm, SkeletonFilm } from './lib/scrollbar-film'
import { rowDataSnapshot, rowStructureSignature, runCellRenderer, sameRowData, sameRowStructure, trackCellContext, wholeTableStale, type WholeTableReads } from './lib/row-cache-key'
import { batchRowIndexes, nextRowCostMs, nextScrollBatch, nextScrollOutrun, trailingRowsToKeep } from './lib/scroll-outrun'
import { canStartColumnFilter, leafColumnDefs, resolveColumnName } from './lib/column-meta'
import type { DataTableColumnGroupDef } from './data-table-column-group'
import { sortFnForColumnType } from './lib/column-sorting'
import { middleAlignBlockedBy, middleAlignWarning, readMiddleRowCells, resolveRowVerticalAlign, resolveVerticalAlign, rowHeightVariesWarning, splitExtraContentHits, undeclaredExtraContentRows, undeclaredExtraContentWarning } from './lib/vertical-align'
import { fitPinnedLeft } from './lib/pinned-fit'
import { rowDividerAttr } from './lib/row-divider'
import { pauseWatch } from './lib/pause-watch'
import { snapBarEnd } from './lib/bar-release'
import { watchRowHeights, type RowHeightWatch } from './lib/row-height-watch'
import { columnDropSide, resolveColumnDropTarget } from './lib/column-drop'
import { createDragAutoScroll } from '@/design-system/lib/drag-auto-scroll'
import { errorMessagesOf, useCellErrorAnnouncement } from './lib/cell-error-announcement'
import { hasSlotContent } from '@/design-system/lib/slot-content'
import { formatCount } from '@/design-system/lib/format-count'

export type { DataTableRowMoveAction, DataTableRowMovePosition } from './lib/row-move'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { PickMemoryContext, usePick, type PickMemory } from '@/design-system/hooks/use-pick'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { claimLanding } from '@/design-system/lib/landing-claims'
import { handFocusTo, isFocusLost, restingFocusOf } from '@/design-system/lib/overlay-focus-return'
import { createDragReleaseGuard, isOwnPointerTarget, pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'

// 格的 click 略過落在格裡「另有自己動作」的零件上的點擊(2026-12-04 BL-214 同族:零件不擋冒泡 —— 擋了,頁面上別的非 modal 浮層「點外面關閉」會失效)。
// 選取格:勾選框 / 單選鈕自己切換(表格在 `<form>` 裡時,Radix 選完會對藏著的原生 input 再發一次 click,也是它自己的);資料格:巢狀列展開箭頭、連結格的鉛筆(LinkInput `data-link-edit`)
const SELECT_CELL_OWN_CLICK = '[role="checkbox"], [role="radio"], input'
const CELL_OWN_CLICK = '[data-dt-expander], [data-link-edit]'
import { FIXED_ORIGIN_PROBE_INNER_STYLE, FIXED_ORIGIN_PROBE_STYLE, originFromProbe, toLocal, VIEWPORT_ORIGIN, type FixedLayerOrigin } from '@/design-system/lib/fixed-layer-origin'
import { resolveI18nLabels, useI18n, type I18nHookResult } from '@/design-system/lib/i18n/i18n-context'
import { pointerFocusGuard, pointerPressActive, POINTER_FOCUS_ATTR } from '@/design-system/lib/pointer-focus-guard'
import { Button } from '@/design-system/components/Button/button'

// ── 版面尺寸一律用不受 transform 影響的值(2026-10-13,待辦總帳 Q2c)────────────────────
// `getBoundingClientRect()` 量的是**畫面上**的大小:祖先有 `transform: scale()` 時(Dialog / Popover 的 「zoom-in-95」 進場動畫、
// Storybook 工具列縮放)量到的是縮放後的值,拿去寫成 CSS 的寬 / 高 / 上限就永遠差 1–10px(實測 scale 0.8:操作欄表頭 48 / 表身 38、
// 填滿高度上限 690 → 552、多區自動行高三區 66 / 83 / 66)。凡是「量出來 → 寫回 CSS 長度」的地方一律量版面盒;
// 要小數(列高三區比對)用 computed `height`(版面值、保留小數),只要整數用 `offsetWidth` / `offsetHeight`。
// 同一個理由早寫在 data-table.spec.md 六之二「整數量測刻意用 offsetWidth/clientWidth,不可改用 getBoundingClientRect()」。
// 閘:scripts/gates/browser/data-table-header-scroll-sync.mjs T1–T3(scale 0.8 / 1.25 祖先下量,與不縮放時相等)。
/** 版面盒(border-box)高,CSS px、保留小數,不受祖先 transform 影響。量法唯一住處 = lib/layout-box.ts(2026-11-29 BL-040 由本檔、Calendar、工具列收合三份收成一份) */
const layoutBoxHeight = (el: Element): number => layoutBorderBox(el).height

// ── 填滿高度(maxHeight="100%" / "100vh")的格子量法 ────────────────────────────
// outer 用 `maxHeight:100%` 而不是 `height:100%`(資料少要 hug),所以它自己的高度被 body 反向決定,不能量它;
// 要量的是它**能拿到**的格子:第一個有盒子的祖先(跳過 `display:contents`)最多給它多高(下面 fillHeightRoom)。
// 2026-09-29(待辦總帳 OE3);消費端契約見 data-table.spec.md「二、高度模式」。
function resolveFillHeightParent(outer: HTMLElement): HTMLElement | null {
  let el = outer.parentElement
  while (el && getComputedStyle(el).display === 'contents') el = el.parentElement
  return el
}
/** 兄弟是分頁表、此刻沒有分頁列時,外面那一層沒有盒子(composedContent),佔高的是裡面的表格 */
const flowBox = (child: Element): Element => (child.hasAttribute('data-dt-solo') ? child.firstElementChild! : child)
const isColumn = (cs: CSSStyleDeclaration): boolean => cs.flexDirection.startsWith('column') && cs.display.includes('flex')
/** 從這一層往外,第一個會捲、`fits` 也認可的盒;整頁一起捲(只有 body、html 在捲)不算。ScrollArea 的那一層剛掛上時還沒換成會捲,認它的記號:等它換好才量,資料先到的表格會先把每一列都畫出來 */
function scrollerOf(el: HTMLElement | null, fits: (el: HTMLElement) => boolean): HTMLElement | null {
  for (; el; el = el.parentElement) if ((el.hasAttribute('data-radix-scroll-area-viewport') || /auto|scroll/.test(getComputedStyle(el).overflowY)) && fits(el)) break
  return el === document.body || el === document.documentElement ? null : el
}
/**
 * 父層最多給這一盒的**裡面**多高:父層的內容盒,扣掉這一盒自己的框線(不扣的話底部被裁 2px)與同一個流向裡其他的兄弟(工具列;橫排、格線排的兄弟不在同一條線上,不扣)。
 * 直排 flex 的父層由 CSS 分,不走這裡;只有表格抽離了版面(absolute / fixed,CSS 分不到它)才會用直排的那一層來量:兄弟之間的間距也扣,會長的兄弟不扣(它自己會讓)。
 * 父層的高可能是表格撐出來的(只有 max-height、被祖父層壓著的 min-h-0…):量它現在的高再寫回去就鎖死,列變多、外面變大都長不回來
 * → 暫時把這一盒的下內距撐到很高、讀父層真的長到多少、馬上放回去。
 * 撐的是內距:這一盒自己的上限壓不住它,裡面的捲動盒這時只會變矮,捲動位置不受影響。
 * 父層要多高給多高(`grows`;對話框、側板、頁面內容區:內容至少撐滿、多了就捲)→ 格子是外面那個捲動盒看得到的高,扣掉裡面這一盒以外的東西;資料先到、晚到量到的都一樣。
 * 以外的東西再多,也至少留看得到的一半高:表格照樣自己捲、只畫看得到的列,外面再捲一點看得到底。沒有那個盒(整頁一起捲)→ room 是 null,不設上限。
 */
function fillHeightRoom(box: HTMLElement, parent: HTMLElement, cs: CSSStyleDeclaration): { room: number | null; grows: boolean; scroller?: HTMLElement | null } {
  const px = (v: string) => parseFloat(v) || 0
  /** 放回去之後當場排一次:不排的話,同一輪裡別的觀察器(ScrollArea)讀到的是撐高那一刻的大小,下一輪送不出去就往頁面丟「ResizeObserver loop」錯誤 */
  const restore = () => { box.style.paddingBottom = was; if (!fixed) layoutBoxHeight(parent) }
  const borders = (of: CSSStyleDeclaration) => px(of.borderTopWidth) + px(of.borderBottomWidth)
  const was = box.style.paddingBottom
  const fixed = parent.computedStyleMap?.().get('height')?.toString().endsWith('px') // 高寫死的不可能被撐大,省這一趟;認不出來就照撐
  if (!fixed) box.style.paddingBottom = '99999px'
  let room = layoutBoxHeight(parent)
  const grows = !fixed && room >= 99999
  if (grows) {
    const scroller = scrollerOf(parent, (el) => el.clientHeight < 99999)
    room = scroller ? Math.floor(scroller.clientHeight - scroller.scrollHeight + layoutBoxHeight(box)) : 0
    restore()
    return { grows, scroller, room: scroller && Math.max(room, Math.floor(scroller.clientHeight / 2)) - borders(getComputedStyle(box)) }
  }
  restore()
  room -= px(cs.paddingTop) + px(cs.paddingBottom) + borders(cs) + borders(getComputedStyle(box))
  const column = isColumn(cs)
  if (column || !/flex|grid/.test(cs.display)) for (const child of Array.from(parent.children, flowBox)) {
    const own = getComputedStyle(child)
    if (child.contains(box) || /none|contents/.test(own.display) || /absolute|fixed/.test(own.position) || (column && +own.flexGrow)) continue
    room -= layoutBoxHeight(child) + px(own.marginTop) + px(own.marginBottom) + (column ? px(cs.rowGap) : 0)
  }
  return { grows, room: Math.max(0, room) }
}

// ── 高度上限(`maxHeight`)→ 內部 CSS 上限字串 ─────────────────────────────────────
// 對外參數 `maxHeight`(2026-11-15「尺寸:甲」)。內部一整串判斷吃的是一種 CSS 上限字串
//('auto' = 沒有上限、'100%' / '100vh' = 父層格子、其餘 CSS 長度 = 固定上限),這裡把參數翻成那種字串。
// 數字 = px;CSS 的 'none'(沒有上限)對應內部的 'auto'。
function maxHeightToCss(maxHeight: number | string | undefined): string | undefined {
  return typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight === 'none' ? 'auto' : maxHeight
}

// ── Variants ─────────────────────────────────────────────────────────────────

// 外框線色 = `--divider`(同 row divider 色)— T-junction connectivity 設計原則:
// row divider 兩端 meet table outer border;若不同色 → 交匯處視覺斷層;
// divider 不能加重(過搶眼)→ 淡化 outer border 至 divider 同色,seamless。
// table outer + divider 同色。
// 詳 tokens/color/color.spec.md「T-junction connectivity」段。
//
// **有外框時,根節點不用圓角裁切內容**(2026-12-17,BL-011;data-table-scroll-performance.spec.md「捲動開始不回主執行緒」)。
// 捲動盒自己或任何祖先帶「圓角 + 裁切」時,Chromium 每次捲動開始都把「指標底下捲哪一個盒」丟回主執行緒問
// (trace `PostingHitTestToMainThread`),主執行緒正在忙就得等它手上那件工作做完,第一下才動。所以:
//   - 根節點只留外框的位置(有寬、有色、不畫的 `border`,data-table.css `border-image`;寬記在 `--dt-outer-bw`)與圓角底色(`bg-clip-padding`:只畫到外框內緣),**不裁切**;
//   - 內容由 body-viewport 做**方形**裁切(`overflow-clip`,下方 bodyRef),裁切範圍 = 根節點的內容盒,與原本只差四個圓角;
//   - 看得見的外框那一圈由最上層四條細邊畫(data-table.css `.dtFrameEdge`):先墊回表格底下原本的底(與黏住的 lane 同一套),
//     再畫 `--divider`(與列分隔線同一顆),蓋在內容方形四角壓到外框弧線的那幾個像素上面。外框只由這一層畫一次:
//     `--divider` 與深色的 `--surface` 都是半透明色,根節點再畫一次會疊深(所以根節點的 border 不畫、底色不畫到外框底下)。
//   - `min-w-0 min-h-0`:原本 `overflow-hidden` 順帶讓根節點在 flex / grid 父層裡可以被壓到比內容小,拿掉裁切後由這兩個補回同一個行為。
// `bordered={false}` 沒有外框線可以蓋四角,維持圓角裁切(已知限制:捲動開始仍回主執行緒問一次,同一份規格)。
//   - `flex flex-col` + body-viewport 的 `min-h-0`:根節點被壓得比內容矮時(父層高度不夠、產品給了高度或高度上限),裁切的那一層跟著它縮,
//     裁切範圍才仍是根節點的內容盒;不縮的話列會畫到外框外,蓋住表格下面的東西(data-table.spec.md「二、高度模式」)。
//   - `isolate`:表頭、釘選欄、外框那一圈的層級(1–5)只在表格裡比,不跟產品疊在表格上的東西比(data-table.spec.md「六、外框規則」)。
//   - `border-(color:--dt-outer-hold)` = 「產品沒有自己給框色」的記號(顏色同 `--divider`):產品用 className / style 改了框寬、框線、框色,
//     `lib/use-table-underlay.ts` 認得出來,改由根節點自己畫(data-table.css `[data-own-frame]`)。
const tableFrameVariants = cva('bg-surface rounded-md min-w-0 min-h-0 flex flex-col isolate', {
  // `--dt-outer-bw` = 外框寬:四條細邊與根節點焦點框的疊畫對齊 border box 都讀它;寫在留外框位置的同一處,不會對不齊。
  variants: { bordered: { true: 'border border-(color:--dt-outer-hold) bg-clip-padding [--dt-outer-bw:1px]', false: 'overflow-hidden' } },
  defaultVariants: { bordered: true },
})

/** 公開給產品的那一份:在自己的盒子上照表格的底、圓角、外框。上面那一份靠表格根節點才有的變數與細邊,套在別的盒子上框會變成文字色,所以分開(閘 data-table-scrollbar-color.mjs S15)。 */
const dataTableVariants = cva('bg-surface rounded-md overflow-hidden', {
  variants: { bordered: { true: 'border border-divider', false: '' } },
  defaultVariants: { bordered: true },
})

// ── Types ────────────────────────────────────────────────────────────────────

type TableSize = 'sm' | 'md' | 'lg'

/**
 * DataTable 一欄的定義 = TanStack `ColumnDef` 去掉欄位群組(`{ header, columns: [...] }` 巢狀)。
 * 標頭分組用 `dataTableColumnGroup`(`./data-table-column-group.tsx`)建,不收手寫的巢狀物件:分組要的程式掛在那支函式建出來的定義上,
 * 沒用到的產品不會打包進去。欄陣列請標成 `DataTableColumnDef<Row>[]`;
 * 標成 TanStack 的 `ColumnDef<Row>[]` 會被擋 —— 那一型包含群組。`columnHelper.accessor()` / `.display()` 的回傳值直接可用,
 * `columnHelper.group()` 不行。
 */
// any-allow: TanStack ColumnDef TValue idiom(per-column value 型別異質,官方範例同)— 同下方 DataTableProps.columns(2026-11-18 複查仍成立:table-core 的 ColumnDef 預設 TValue = unknown,值型別不同的 accessor 欄放進同一個陣列會 TS2322)
// v9(2026-12-03,BL-011):TanStack 每個核心型別第一個參數都是功能集合;這裡綁好 DataTable 的那一份(`./lib/table-features.ts`),
// 欄陣列照舊標成 `DataTableColumnDef<Row>[]`。產品建欄定義用 `createDataTableColumnHelper<Row>()`(同檔),不必自己裝 TanStack。
export type DataTableColumnDef<TData extends RowData, TValue = any> =
  (DisplayColumnDef<DataTableFeatures, TData, TValue> | AccessorColumnDef<DataTableFeatures, TData, TValue>) & { columns?: never }

export { createDataTableColumnHelper, type DataTableFeatures } from './lib/table-features'

/**
 * DataTable 主體的字(2026-11-26,workspace F 組 F3):列拖曳把手的讀屏名與排序中的停用提示,原本寫死中文。
 * 2026-11-27(workspace H42)起也涵蓋表頭 ⌄ 欄位選單與排序的字:選單六項、⌄ 的讀屏名,以及排序的順位描述與播報句
 * (`DataTableSortLabels` 那一份,`lib/sort-cycle.ts`;鍵名照原樣併進來)。
 * 取值順序照 `lib/i18n/README.md`「Fallback chain」:`labels` prop → I18nProvider 的 `data-table` 那一組 → 下方預設(就是原本寫死的字,一字不改)。
 * 帶參數的句子是函式(`columnMenu`、`columnResizeHandle`、`priorityDescription`、`announce…` 那幾句),同一條路(2026-12-01 起 I18nProvider 也收函式,BL-086;同 Pagination `labels.range`)。
 * 句子裡的 {欄名} 一律是 `columnAccessibleName`(`meta.headerName` → 欄標題字串 → 欄 id;BL-150)。
 * 2026-12-01(BL-087)起主體其餘寫死的字也併進來:列勾選框的 fallback 讀屏名、樹狀列展開鈕、預設空狀態、捲動區名稱,
 * 格子裡的字(`DataTableCellLabels`,`cell-registry.tsx`;經 `DataTableCellLabelsContext` 交給格子)與播報句之間的接字(`announcementSeparator`)。
 * 拖曳播報走全 DS 共用的 `lib/drag-announcements.ts`(I18nProvider `drag-announcements`),不在這裡。
 */
export interface DataTableLabels extends DataTableSortLabels, DataTableCellLabels, RowMoveMenuLabels, RowMoveDialogLabels {
  /** 列拖曳把手的讀屏名(可拖) */
  rowDragHandle: string
  /** 列拖曳把手的讀屏名(排序中不能拖) */
  rowDragHandleDisabled: string
  /** 排序中滑過把手的停用提示(Tooltip) */
  rowDragDisabledTooltip: string
  /**
   * `getRowCanDrag` 回 `false` 的列不能搬的原因(產品沒傳 `getRowDragDisabledReason` 或它回空字串時):
   * 停用把手的 Tooltip 與讀屏名、⋯ 停用搬移項的原因(2026-12-08 BL-316)
   */
  rowDragDisabledReason: string
  /** 多選時表頭「全選」勾選框的讀屏名(2026-11-27 起經 labels;之前寫死在元件裡) */
  selectAllVisibleRows: string
  /** 表頭 ⌄ 欄位選單鈕的讀屏名(「{欄名} 欄位選單」;欄名 = `meta.headerName` → 欄標題字串 → 欄 id) */
  columnMenu: (column: string) => string
  /** 欄寬把手的讀屏名(「調整 {欄名} 欄寬」;`enableColumnResize` 才有;2026-12-01 起可換,BL-150) */
  columnResizeHandle: (column: string) => string
  /** ⌄ 選單項:依此欄篩選(有 `onColumnFilterTrigger`、而且這一欄沒關掉篩選才出現) */
  filterByColumn: string
  /** ⌄ 選單項:隱藏這一欄(`column.getCanHide()` 才出現) */
  hideColumn: string
  /** ⌄ 選單項:自動調整欄寬(`enableColumnResize`、而且這一欄沒關掉調整寬度才出現) */
  autoFitColumnWidth: string
  /** 列勾選框 / 單選鈕的讀屏名(沒傳 `getRowAriaLabel` 時;2026-12-01 起可換,BL-087) */
  selectRow: string
  /** 樹狀列(巢狀資料)展開鈕的讀屏名:收合時 / 展開時 */
  expandRow: string
  collapseRow: string
  /** 樹狀列(巢狀資料)第 2 層以下,只給讀屏的層級(level 由 1 起算;`spreadsheetMode` 由列上的 `aria-level` 說,不用這一句) */
  rowLevel: (level: number) => string
  /** 沒有資料時 Empty 的說明字(`emptyState` 參數沒給時;給了字串或元素就用參數) */
  emptyState: string
  /** 唯讀模式可捲動時,中間捲動區(`role="rowgroup"`)的讀屏名 */
  scrollRegion: string
  /** 一次出現好幾格錯誤(`cellErrors`)時唸的那一句(count = 此刻有錯的格數) */
  cellErrorCount: (count: number) => string
  // 列 ⋯ 鈕與搬移項(`RowMoveMenuLabels`)、「移到…」對話框(`RowMoveDialogLabels`)的字住在 data-table-row-move-dialog.tsx,
  // 由上面的 extends 併進來(同 DataTableSortLabels / DataTableCellLabels;2026-12-05 BL-261 前在這裡重複宣告一次)
  /** 搬移項停用的原因:已在最前 / 最後、排序中、判斷回呼不允許、沒有可放的上層 */
  moveRowAtFirst: string
  moveRowAtLast: string
  moveRowSorted: string
  moveRowNotAllowed: string
  moveRowNoTarget: string
  /** 沒有名字的列(表格沒有 `type: 'title'` 欄)在「上層」選單裡的字(position = 依資料順序第幾列,1 起算) */
  moveRowUnnamed: (position: number) => string
}

export const DATA_TABLE_DEFAULT_LABELS: DataTableLabels = {
  ...DATA_TABLE_SORT_DEFAULT_LABELS,
  ...DATA_TABLE_CELL_DEFAULT_LABELS,
  rowDragHandle: '拖曳重排此列', // i18n-allow: DS 預設(中文);labels prop / I18nProvider 可換
  rowDragHandleDisabled: '排序中無法拖曳', // i18n-allow: DS 預設
  rowDragDisabledTooltip: '排序中無法拖曳，清除排序後可重排', // i18n-allow: DS 預設
  rowDragDisabledReason: '這一列無法移動', // i18n-allow: DS 預設(同 moveRowSorted 的「無法移動」)
  selectAllVisibleRows: '全選可見列', // i18n-allow: DS 預設
  columnMenu: (column) => `${column} 欄位選單`, // i18n-allow: DS 預設(帶參數的句子;labels prop / I18nProvider 可換)
  columnResizeHandle: (column) => `調整 ${column} 欄寬`, // i18n-allow: DS 預設(= 2026-12-01 前寫死在把手上的字)
  filterByColumn: '依此欄篩選…', // i18n-allow: DS 預設
  hideColumn: '隱藏欄位', // i18n-allow: DS 預設
  autoFitColumnWidth: '自動調整寬度', // i18n-allow: DS 預設
  selectRow: '選取此列', // i18n-allow: DS 預設(= 修前寫死的字)
  expandRow: '展開', // i18n-allow: DS 預設
  collapseRow: '收合', // i18n-allow: DS 預設
  rowLevel: (level) => `第 ${formatCount(level)} 層`, // i18n-allow: DS 預設
  emptyState: '沒有資料', // i18n-allow: DS 預設
  scrollRegion: '表格內容，可捲動', // i18n-allow: DS 預設
  cellErrorCount: (count) => `${formatCount(count)} 格有錯`, // i18n-allow: DS 預設
  rowMoreActions: '更多操作', // i18n-allow: DS 預設(= 「九、Row Actions」範例的 ⋯ 讀屏名)
  moveRowUp: '上移', // i18n-allow: DS 預設
  moveRowDown: '下移', // i18n-allow: DS 預設
  moveRowTo: '移到…', // i18n-allow: DS 預設
  moveRowAtFirst: '已經在最前面', // i18n-allow: DS 預設
  moveRowAtLast: '已經在最後面', // i18n-allow: DS 預設
  moveRowSorted: '排序中無法移動，清除排序後可移動', // i18n-allow: DS 預設(同 rowDragDisabledTooltip 的句型)
  moveRowNotAllowed: '不能移到這個位置', // i18n-allow: DS 預設
  moveRowNoTarget: '沒有可以放的上層', // i18n-allow: DS 預設
  moveRowDialogTitle: (name) => (name ? `移動「${name}」` : '移動列'), // i18n-allow: DS 預設
  moveRowParentLabel: '上層', // i18n-allow: DS 預設
  moveRowNoParent: '沒有上層', // i18n-allow: DS 預設
  moveRowParentDescription: (parent) => `在「${parent}」底下`, // i18n-allow: DS 預設
  moveRowPositionLabel: '位置', // i18n-allow: DS 預設
  moveRowPositionBefore: (name, position) => (name ? `「${name}」之前` : `第 ${formatCount(position)} 個`), // i18n-allow: DS 預設
  moveRowPositionLast: '最後', // i18n-allow: DS 預設
  moveRowCancel: '取消', // i18n-allow: DS 預設
  moveRowSubmit: '移動', // i18n-allow: DS 預設
  moveRowUnnamed: (position) => `第 ${formatCount(position)} 列`, // i18n-allow: DS 預設
}

/**
 * `labels` prop 與 I18nProvider、預設值合併成一份(每個鍵各自取):
 * prop → I18nProvider `data-table.<鍵>` → 預設;字串與函式(帶參數的句子)同一條路(2026-12-01 起 I18nProvider 也收函式,BL-086)。
 * 鍵清單就是 `DATA_TABLE_DEFAULT_LABELS` 的鍵 —— 新增一個字只要在介面與預設值各加一行,不必再改這裡。
 */
function resolveDataTableLabels(overrides: Partial<DataTableLabels> | undefined, t: I18nHookResult['t']): DataTableLabels {
  return resolveI18nLabels(t, 'data-table', DATA_TABLE_DEFAULT_LABELS, overrides)
}

/**
 * DataTable 的命令式方法(`apiRef`;2026-11-29,工作區 H12:修前產品只能自己用 `data-cell-id` 查 DOM 再 `.focus()`,
 * 繞過格游標 —— 試算表模式藍框不跟、虛擬捲動下那一格根本還沒掛上)。名字照 MUI X DataGrid 的 `apiRef`
 * (https://mui.com/x/react-data-grid/api-object/ )。
 */
export interface DataTableApi {
  /**
   * 把焦點放到第 `rowId` 列、`columnId` 欄那一格,跟表格自己的鍵盤焦點同一套(不另存一份狀態):
   * - 試算表模式(`spreadsheetMode`):格游標移到那一格(= 點那一格;區間重設成單格),焦點在表格上(同方向鍵移動);
   * - 一般模式:焦點放到那一格的 Tab 停靠點(可編輯、點格即編輯的格),沒有就放到格裡第一個控件(連結、鉛筆、勾選框、開詳情按鈕);
   *   兩個都沒有的格(唯讀的一般值)沒有地方放焦點 —— 會捲到那一格,焦點不動。
   * 看不到的那一格先捲進畫面(虛擬捲動時先捲到那一列、等它掛上再放焦點)。不進編輯。
   * @returns 那一格在目前畫面的資料裡(列沒被篩掉、不在別頁,欄是看得見的資料欄)= `true`;否則 `false`,什麼都不做。
   */
  focusCell: (rowId: string, columnId: string) => boolean
}

export interface DataTableProps<TData extends RowData>
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>,
    VariantProps<typeof dataTableVariants> {
  /** 欄定義,或 `dataTableColumnGroup` 建的一組(標頭分組;不收手寫的巢狀物件) */
  columns: (DataTableColumnDef<TData> | DataTableColumnGroupDef<TData>)[]
  data: TData[]
  size?: TableSize
  /**
   * 標準列高(px,標準密度下的值):一行內容的列有多高(列的下分隔線含在裡面)—— 第一行在看得到的區域(列高扣掉分隔線)置中、
   * 上下內距相等 =(標準列高 − 一行字高 − 2 × 框寬 − 分隔線)÷ 2,虛擬捲動估計值一起跟著它算。**表頭不跟**:表頭高 = `size` × 密度那一檔(2026-12-10;想讓整張表含表頭變矮用 `size="sm"`)。不寫 = `size` 那一檔(`--table-row-{size}`)。列高只有一種算法:取大者(標準列高, 內容 + 內距)——
   * 內容比一行高的列(`meta.wrap` 欄、自訂格、錯誤訊息)照樣往下長,不截斷。寬鬆密度 +8(同三檔);小於該密度下最矮的一檔
   *(`--table-row-sm`,標準 32 / 寬鬆 40)會夾到它並在開發時警告。規則住 data-table.spec.md「四、行高模式」。
   * 0.1.0-beta.160 前另有 `rowHeight="hug"`(跟內容長)與不寫(固定、超出截斷)兩種模式,已合成這一種、參數移除(帳本 `DataTableProps.rowHeight`)。
   * 產品自組、要跟資料列同高的列(「+ 新增」列)用 `dataTableStandardRowHeight(size, standardRowHeight)` 取同一個值。
   */
  standardRowHeight?: number
  /**
   * 列裡內容的垂直對齊。以「列高會不會因內容而變」為準(2026-12-11 BL-428)。不寫 = 自動:內容高度可以預期的表整列置中(內容格、選取勾選框 / 單選鈕、
   * 列尾操作、展開箭頭一起置中);兩種表靠上(第一行規則:每一格的第一行在標準列高看得到的區域中線、多的往下長)、不警告 ——
   * 有任一可編輯欄(`meta.editable` 或 `spreadsheetMode`)、任一換行欄(`meta.wrap: true`;換不換行逐欄決定,沒標的文字欄單行截斷;自動時當列高會變)。
   * `"top"` = 一律靠上(例:縮圖很高的表)。`"middle"` = 產品宣告列高不因內容而變:照做置中(有換行欄也置中),開發時實量,
   * 有一列比其他置中列高(> 0.5px)就提醒並指名那幾列(乙類,可在消費端認領);可編輯的表退回靠上並在開發時警告(甲類寫錯,不能認領)。
   * 一句判斷:不管資料怎麼變,每一列都一樣高嗎?是 → 可以寫 `"middle"`;不是 → 不寫或寫 `"top"`;仍要置中 → 寫 `"middle"` 並認領提醒。
   * 置中的表裡,此刻有 `cellErrors`、或 `getRowHasExtraContent` 回 true 的那一列照第一行規則靠上,其他列不動。
   * 列高跟對齊無關(同一張表三種寫法每一列一樣高)。規則住 data-table.spec.md「四、行高模式」。
   */
  verticalAlign?: 'top' | 'middle'
  /**
   * 這一列此刻有沒有額外內容(產品自己在格子裡、只在某些條件或時間才出現的第二行起的內容,例:「邀請已寄出,等待接受」)。
   * 回 true → 置中的表裡只有這一列照第一行規則靠上、多的往下長,其他列不動(與 `cellErrors` 同一條規則);靠上的表沒有作用。
   * 只看你宣告的值,表格不量內容:長出內容卻沒宣告,那一列照置中長高、同列其他格往下漂。結果要能從這一列的資料算出;
   * 依外部狀態(例:時間)時,狀態變了請換一個新的函式,列才會重畫、重量高度。規則住 data-table.spec.md「四、行高模式」的「垂直對齊」段。
   */
  getRowHasExtraContent?: (row: TData) => boolean
  /**
   * 高度上限。表格**永遠跟著資料長高**(資料少 = 內容高度),超過上限才在表身內捲動(表頭固定、資料多時啟用虛擬捲動)。
   * - 數字 = px(`maxHeight={400}`);也收 CSS 長度字串(`"30rem"`)。固定長度管的是**表身**(資料列捲動區)的上限,表頭另計
   *   (2026-11-15 量:`maxHeight={300}` 50 筆 → 整張表 342 = 表頭 40 + 表身 300 + 上下外框 2)。
   * - `"100%"`(或 `"100vh"`)= 整張表(有分頁列時連分頁列)的上限是父層給的格子,表身拿扣掉表頭後的剩餘。父層是直排 flex 時由 CSS 分,
   *   其他父層量內容盒、扣掉同一流向裡的工具列(data-table.spec.md「二、高度模式」)。對話框、側板、頁面這種「多了就捲」的內容區:停在看得到的高,自己捲。
   * - `"none"` = 沒有上限,整張表跟著頁面一起捲(少量資料的嵌入式表格)。
   * - 不傳:沒開分頁 = `400`;開了分頁 = `"none"`(L5 分頁 2026-07-06:頁碼是唯一導覽通道,再疊表身內捲動 = 雙重導覽;
   *   高度罩是顯式選配)。明寫的值一律尊重(分頁 + 頁內捲動可並用)。
   *
   * 2026-11-15 前這個參數叫 `height`,但它從來就是上限、不是高度(資料少時表格比它矮)—— 【AI 推導 2026-11-15】把「尺寸:甲」(上下限叫 minWidth / maxWidth,
   * 高度同理)套到這個參數(user 原話沒有點名 DataTable)改成 `maxHeight`;舊名 `height` 已移除、不留舊名(0.x 相容政策)。
   * 注意:數字只管**表身**(表頭另計);`"100%"` 才是整張表的上限(data-table.spec.md「二、高度模式」)。
   */
  maxHeight?: number | string
  overscan?: number
  emptyState?: React.ReactNode
  /**
   * 載入中(2026-12-19,BL-723)。`true` 而且**還沒有資料列**時:表頭照 `columns` 照常畫(勾選欄、操作欄、釘選、欄寬都與載入完相同,
   * 所以載入前後每一欄的位置不變),表身畫骨架(快速捲動時未掛載區那一套圖案,照 `Skeleton` 脈動),不出現空狀態;
   * 表格根節點標 `aria-busy`,骨架不進讀屏。骨架的高度:有分頁 = 每頁筆數那麼多列;有高度上限 = 剛好填滿上限;都沒有 = 10 列。
   * **已經有資料列時這個參數不改畫面**(重新整理的作法、載入失敗怎麼顯示:data-table.spec.md「十三、狀態處理職責邊界」)。
   */
  loading?: boolean
  enableHover?: boolean
  estimateRowHeight?: number
  /**
   * 直接交給 TanStack Table 的選項(`getRowId` / `getSubRows` / 受控 `state` 與對應的 `on…Change` / `globalFilterFn` …)。
   * 2026-12-03(BL-011)起是 TanStack v9 的選項:列模型與功能由 DataTable 註冊(`./lib/table-features.ts`),
   * **不再傳 `getFilteredRowModel` 之類的 `get*RowModel`**(v9 沒有這些選項;篩選列模型已內建,傳 `state.globalFilter` + `globalFilterFn` 即可)。
   * 分頁走 `pagination` 參數,這裡的 `manualPagination` 由 DataTable 決定。
   * 可以直接傳行內物件(2026-12-17):表格比的是內容(逐鍵,`state` 往下一層);`on…Change` 與只在算列模型時才讀的函式換身分不會讓列重畫
   * (規則 `./lib/render-input-deps.ts`)。其餘的值(`meta` 等)換身分 = 掛著的列全部重畫,請傳穩定的參照。
   */
  tableOptions?: Partial<Omit<TableOptions<DataTableFeatures, TData>, 'data' | 'columns' | 'features' | 'manualPagination'>>
  /**
   * 每列尾端的操作(回傳什麼就畫什麼)。函式換身分時,每列的操作格各重跑一次、列的其他格不動;
   * 大表建議傳穩定的參照(`useCallback`),勾一列 / 編一格時連操作格都不重跑。
   * **操作格只在這個函式換身分、或那一列的資料換了的時候重跑**(2026-12-17 起;以前列一重畫就跟著重跑):
   * 用 `useCallback` 時,函式裡讀到的外部值(權限、目前使用者、畫面狀態)都要列進依賴,漏列 = 操作格停在舊值。
   */
  rowActions?: (row: TData) => React.ReactNode
  /**
   * Issue 9 cell error system(2026-05-10)。
   *
   * Map of `${rowId}:${colId}` → error message(string | string[])。Cell view mode 在 content
   * 下方渲 `text-body text-error-text` 訊息(與表單欄位的 FieldError 同一個顏色),gap-1 spacing。Multi-error 用 array → ul / li 分行渲。
   *
   * **使用建議**:
   *   - 有錯誤訊息的那一列往下長(跟其他比一行高的內容同一套列高算法,不另設特例;第一行照第一行規則)。
   *   - Edit cell 自動 clear 自己的 error(展開 portal Field 時消失,新值 commit 由 consumer
   *     onCellCommit 驗證後決定 set / clear)。
   *   - aria-describedby:cell wrapper 接 error message id,AT 讀 cell 內容後讀 error。
   *   - 一次只有一格出錯 → 馬上唸那一則;一次出現好幾格 → 只唸一句「N 格有錯」(`labels.cellErrorCount`),不一格一格打斷。
   *
   */
  cellErrors?: Record<string, string | string[]>
  /** 釘在左側的欄 id。可以傳行內陣列:內容相同就沿用上一次的,不會讓列重畫(`pinnedRightColumns` 同)。 */
  pinnedLeftColumns?: string[]
  pinnedRightColumns?: string[]
  /** Inline edit 視覺模式：body cell 間加垂直分隔線，select 類欄位顯示指示器 */
  inlineEdit?: boolean
  /**
   * Slice D Step 1B(2026-05-10):啟用 spreadsheet-grade interaction overlay。
   * 預設 false(實驗中的功能,要用的頁面自己開 —— 名字的 experimental 前綴就是這個意思【AI 推導 2026-11-16:讀行為推出來的理由,原文只寫了相容】)。Enable 後 hover/editor/selected/range 由
   * `DataTableInteractionLayer` overlay 統一畫,per `governance/planning/datatable-spreadsheet-rfc.md`。
   * 現況:hover ring + selection ring + active editor host 三個 sub-layer
   * (詳 `data-table-interaction-layer.tsx` 檔頭)。
   */
  experimentalSpreadsheetOverlay?: boolean
  /**
   * Slice D Step 3.2(2026-05-10):啟用 ActiveEditorController portal Field。
   * 預設 false(實驗中的功能,同上【AI 推導 2026-11-16:讀行為推出來的理由,原文只寫了相容】)。
   * Enable 後 active edit cell 不 render Field inline,改 portal 進 overlay layer
   * (per RFC Contract 8 「one geometry, two paint owners」)。
   * 當前 scaffold:prop 已收,functional portal logic Step 3.3 實作。
   * Per codex Q-7 string-first canary:string cell first,picker types 漸進。
   */
  experimentalActiveEditorController?: boolean
  /**
   * Slice D Step 4(spreadsheet semantics,2026-05-10 user 拍板 + codex Layer B Q2.1 confirm):
   * 試算表式選格:click 1=select / click 2=edit / Shift+click=range。
   * Default false opt-in(per codex「DataTable is not a spreadsheet」既有原則 +
   * data-table.principles.stories.tsx「使用指引」principle story)。
   * Enable 後 cell click 行為(**每一格都一樣**,含唯讀格、開關格與連結格的空白處;user 2026-09-26
   * 點任何格,藍框都跟過去(轉述)):
   *   - Plain click → setSelectedCellId(格游標移到這一格),**不**進 edit mode
   *   - Click on already-selected → 執行這一格的主要動作:「點格即編輯」的格進 edit;可編輯的 boolean 格切換並送出;有連結的 url 格開連結;唯讀格不動(data-table.spec.md「格的主要動作:整格是點擊範圍」)
   *   - Shift+click → extend range from anchor
   *   - Double-click / Enter / F2 / printable(deferred) → enter edit on selected
   *   - Click empty area → clear selection
   * 視覺:格游標 = DS 焦點框(`focus-ring-inset`,2px `--ring` 往內;layer `CELL_RING_STYLES.selected`),
   *   有格游標時表格根節點不另畫外框(根節點與格游標框不同時出現,R21 第 5 題 (b)「只留一個焦點框」為 AI 建議、09-26 user 未另提 → AI 判讀照建議做;方向來自 user 原話「一個藍色focus ring 就已經夠顯眼了」);
   *   焦點離開格線區(Tab 到表頭控件 / 表外)時格游標框收起、位置保留,回來原格重現;格裡的控件被鍵盤聚焦、自己畫框時
   *   格游標框也收起,格游標跟著鍵盤焦點走到那一格(2026-10-21 r1b DT-03 / NEW-1;`data-table.css` + 根節點 onFocus);range 視覺
   *   = cell-bg `--primary-subtle`(`[data-range-cell]` CSS),outer ring 已 2026-05-10 retire
   *   — per user:不要 dash 直接實的就好(轉述)+ codex Q2.2 token。
   */
  spreadsheetMode?: boolean
  /**
   * 表格的命令式方法(2026-11-29,工作區 H12):目前只有 `focusCell(rowId, columnId)` —— 把焦點放到某一格,
   * 跟表格自己的格游標 / 鍵盤焦點同一套(試算表模式 = 格游標移過去;一般模式 = 那一格的 Tab 停靠點或格裡第一個控件)。
   * 用 `React.useRef<DataTableApi>(null)` 傳進來。`ref` 照舊指向表格根節點(DOM),不另做第二個意思。
   * 規則 → data-table.spec.md「A11y 預設」的「Focus」段。
   */
  apiRef?: React.Ref<DataTableApi>

  // ── L2 Selection(see data-table.spec.md「L2 選取」)──
  /**
   * 已選列(controlled):`{ mode: 'include', ids }` 或反向選取 `{ mode: 'all', excluded }`。
   * 型別與 `onSelectionChange` 送出的同一個(受控值進出同形 —— 收到什麼就原樣傳回來);
   * 存在 state 裡傳,不要每次 render 現做新物件(身分每次變 = 依賴 selection 的快取每次失效)。
   */
  selection?: DataTableSelection
  /** 預設選取(uncontrolled);同上 */
  defaultSelection?: DataTableSelection
  /** Selection 變更 callback(emit DataTableSelection union;include / all 兩模型) */
  onSelectionChange?: (next: DataTableSelection) => void
  /** 是否啟用 selection / 模式;true 等同 'multi' */
  selectable?: boolean | 'single' | 'multi'
  /**
   * 多選模式給不給「全選」(預設 true):表頭的全選勾選框與 Cmd/Ctrl+A(全選可見列)是同一個動作,一起開關。
   * `false` = 表頭選取格同單選模式(不畫勾選框、點了不動),Cmd/Ctrl+A 不攔、交還瀏覽器;逐列勾選、Shift 區間選、Esc 清除照舊。
   * 給產品規則不准一鍵全選的表用(例:選了類別才准全選 → `showSelectAll={categoryChosen}`)。單選模式本來就沒有全選,傳了沒有作用。
   * 名字同 SelectMenu `showSelectAll`(多選的全選鈕收掉)。規則 → data-table.spec.md「L2 選取」三、全選邏輯(2026-12-11 BL-408)。
   */
  showSelectAll?: boolean
  /** Row 是否可選(disabled rows 只 disable checkbox,row 內容正常 render)。擴到全部(`mode: 'all'`)時不能選的列也不算在內:總數給可選的總數,不知道就不寫數字;執行時產品自己扣掉它們 */
  isRowSelectable?: (row: TData) => boolean
  /** 取 row 唯一 ID(selection 用);default `(row, index) => String(index)` */
  getRowId?: (row: TData, index: number) => string
  /** Checkbox aria-label fallback;default `'選取此列'` */
  getRowAriaLabel?: (row: TData) => string
  /** Filter 後 hidden selected rows 是否保留(default false) */
  preserveSelectionOnFilter?: boolean

  // ── L3 Column visibility(顯示隱藏)──
  /** 欄位顯隱(controlled),Record<columnId, boolean>;true / undefined = 顯示 */
  columnVisibility?: Record<string, boolean>
  /** 預設顯隱(uncontrolled) */
  defaultColumnVisibility?: Record<string, boolean>
  /** 顯隱變更 callback */
  onColumnVisibilityChange?: (next: Record<string, boolean>) => void

  // ── L3 Sort(排序)──
  /** 啟用多重排序(Shift+點擊 / Shift+Enter / Shift+Space 把這一欄加進排序、表頭顯示「箭頭 + 順位數字」;一般點擊仍只用這一欄);default true。規則 → data-table.spec.md「Multi-sort header」列 */
  enableMultiSort?: boolean
  /**
   * 表頭 ⌄ 欄位選單(排序 / 篩選 / 隱藏 / 自動調整寬度);default true。`false` = 整張表每一欄都不畫 ⌄(也不留排序區 ↔ ⌄ 的 8px),
   * 排序區照常可點、Enter / Space(含 Shift)照舊。點表頭只在升冪 ↔ 降冪之間切、不會回到沒排序 —— 關掉之後要取消排序,
   * 給使用者排序面板(`DataTableSortManager`)或由產品改受控的 `tableOptions.state.sorting`。規則 → data-table.spec.md「九之二」表頭選單那一列。
   */
  enableColumnMenu?: boolean

  // ── L3 Filter trigger(callback only — UI in consumer)──
  /** Cell ⌄ menu「Filter by this」點擊,emit columnId 讓 consumer 開 global filter panel + prefill。
   *  filter 永遠 global,不 per-cell inline。 */
  onColumnFilterTrigger?: (columnId: string) => void

  // ── L4 Inline edit ──
  /**
   * Cell value commit callback。User 改完(blur/Enter/select-option)→ 觸發本 callback;打字的格沒有改就離開,不觸發。
   * Consumer 自管 data update + persistence。
   * 啟用條件:該 column `meta.editable` 為 true 或 fn 回傳 true。詳 `column-types.ts`。
   * 可以傳行內函式:只在送出當下呼叫最新的那一個,換身分不會讓列重畫。
   */
  onCellCommit?: (rowId: string, columnId: string, value: unknown) => void

  // ── L4 Row drag ──
  /**
   * 啟用 row drag reorder。為 true 時,row 最左出 GripVertical handle(hover-revealed),
   * 拖曳改 default order via `onRowReorder` callback。
   *
   * Sort × Drag 互斥:`sorting.length > 0` 時 drag handle 視覺 disabled + Tooltip
   * 「排序中無法拖曳，清除排序後可重排」。
   *
   * **必填 `getRowId`**:enableRowDrag 為 true 時 consumer 必傳 `getRowId`,用穩定 row identity 作 dnd source / target id。否則 dnd 用 row.index 會在 reorder 後錯位(runtime 不會 throw,但 reorder 行為不正確)。
   *
   * **v2(2026-05-05)修正**:
   * - Virtualizer × transform:被拖 row 略過 `measureElement`(透過 SortableRowCtx 廣播 active id),避免 transform 干擾測量;
   *   其他列拖曳中照常量(2026-12-02 BL-175:v2 的「drag 期整個略過」防的是 useSortable 套在列上的 transform,v10 / v15 起已沒有)
   * - 3-panel mirror sync:primary region 呼叫 `useDraggable`,有一趟列拖曳時才加掛 `useDroppable`(`RowDropTarget`);mirror region 不掛 dnd-kit hook(v15.4 split;2026-12-04 起連 `useDroppable` 也拿掉),isDragging 由父層傳 → 三 region 視覺一致
   * - Cross-parent drop:拖曳中 nested 全 row 各自 `useDroppable`,只傳 `onRowReorder` 時落點過濾出「同 parent siblings」;要跨上層傳 `onRowMove`
   *
   * 每一列的 ⋯ 選單有「上移 / 下移」(樹狀模式另有「移到…」)= 拖曳的單指標替代路徑:沒傳 `rowActions` 時 DS 自動補一顆 ⋯;
   * 傳了 `rowActions` 就在自己的 ⋯ 選單裡放 `DataTableRowMoveItems`。
   *
   * 詳 `data-table.spec.md`「Row drag」段(「樹狀搬移」「點得到的替代路徑」)。
   */
  enableRowDrag?: boolean
  /**
   * Row reorder callback。User 拖曳完成觸發(同一層重排;傳了 `onRowMove` 時改呼叫那一支,這一支不再被呼叫)。
   * 寫回失敗時回 `false`(或 Promise 解成 `false` / 被拒絕)→ DS 不念「已移動」,改念「未變更順序」;回 Promise 時放下那一刻不念、結果出來再念。
   * 不回傳 = 寫進去了(2026-12-06 BL-257 (b);與 `onRowMove` 同一條)。
   * @param sourceId 拖曳的 row id
   * @param targetId 放下的目標 row id
   * @param position 'before' | 'after' — 放在 target 前 OR 後
   */
  onRowReorder?: (sourceId: string, targetId: string, position: 'before' | 'after') => void | boolean | Promise<boolean | void>
  /**
   * 子列(巢狀資料 `row.depth > 0`)也顯示拖曳把手(預設 false:只有最上層的列有把手)。只決定把手與選單的搬移項;
   * 子列能放到哪裡由 `onRowReorder`(同一層)/ `onRowMove` + `canDropRow`(樹狀)決定。2026-12-04 BL-084。
   */
  enableSubRowDrag?: boolean
  /**
   * 這一列能不能被搬(產品規則,例:沒有編輯權限的列、已封存的列)。回 `false` = 這一列的把手照樣滑過出現但停用、滑上去說明原因,
   * ⋯ 的搬移項照列、停用、帶同一句原因(原因 = `getRowDragDisabledReason`);它照樣是別的列的落點。不傳 = 有把手的列都能搬。
   * 2026-12-06 BL-257 (a);2026-12-08 BL-316 起停用帶原因(之前是沒有把手、不列搬移項)。
   */
  getRowCanDrag?: (row: TData) => boolean
  /**
   * `getRowCanDrag` 回 `false` 的列為什麼不能搬(例:「已完成的任務不能移動」):滑過停用把手的 Tooltip 與讀屏名、⋯ 停用搬移項的原因同一句。
   * 只問 `getRowCanDrag` 回 `false` 的列;不傳或回空字串 = `labels.rowDragDisabledReason`(預設「這一列無法移動」)。2026-12-08 BL-316。
   */
  getRowDragDisabledReason?: (row: TData) => string | undefined
  /**
   * 列的名字:拖曳與選單搬移的播報、「移到…」對話框的標題與選項(例:工作項目編號「P9-4」)。
   * 不傳或回空字串 = 取 `type: 'title'` 欄的值;也沒有 title 欄 = 「第 n 列」(`labels.moveRowUnnamed`)。2026-12-06 BL-257 (d)。
   */
  getRowName?: (row: TData) => string
  /**
   * 判斷回呼:把 `sourceId` 放到 `targetId` 的 `position` 可不可以(產品規則,例:子任務只能在任務底下)。
   * 指標拖曳(不行的位置沒有落點)、選單的「上移 / 下移」(不行就停用帶原因)、「移到…」(只列可以的上層與位置)都問它;
   * 不傳 = 結構合法就可以。自己或自己的子孫、搬完位置不變由 DS 擋,不會問到這裡。只在樹狀模式(`onRowMove`)用。2026-12-04 BL-084。
   */
  canDropRow?: (sourceId: string, targetId: string, position: DataTableRowMovePosition) => boolean
  /**
   * 寫回回呼(樹狀搬移):傳了 = 樹狀模式,可以跨上層、可以放進某一列底下(`'inside'` = 成為它的最後一個子列)。
   * 指標拖曳與列選單的搬移都只呼叫這一支(`onRowReorder` 不再被呼叫)。DS 不持有順序與上下層,產品寫回資料。2026-12-04 BL-084。
   * 寫回失敗時回 `false`(或 Promise 解成 `false` / 被拒絕)→ DS 不念「已移動」,改念「未變更順序」;回 Promise 時放下那一刻不念、結果出來再念。
   * 不回傳 = 寫進去了。被拒絕的 Promise DS 不吞,照樣往外拋。2026-12-06 BL-257 (b)。
   * @param sourceId 被搬的列 id
   * @param targetId 目標列 id
   * @param position 'before' | 'after'(同一層,放在目標前 / 後)| 'inside'(放進目標底下,最後一個)
   */
  onRowMove?: (sourceId: string, targetId: string, position: DataTableRowMovePosition) => void | boolean | Promise<boolean | void>
  /**
   * 指標拖曳放開在這張表的某一列上、但那裡不能放(判斷回呼不允許、自己的子孫;只能同一層重排時的別層列)時呼叫,產品可以據此提示。
   * `targetId` = 放開時指標底下那一列。放在原位、表頭、表格外或按 Esc 取消不算(那些是取消,不是被擋)。2026-12-06 BL-257 (c)。
   */
  onRowDropRejected?: (sourceId: string, targetId: string) => void
  /**
   * 列 ⋯ 選單裡放哪幾個搬移項、什麼順序:DS 自動補的 ⋯ 與產品 ⋯ 裡的 `DataTableRowMoveItems` 都照它。
   * 預設 `['up', 'down', 'move-to']`(「移到…」只有樹狀模式 `onRowMove` 才有,只傳 `onRowReorder` 時略過);`[]` = 都不放、DS 也不補 ⋯。
   * 只管選單:把手與指標拖曳照舊。拿掉之後,這張表拖曳的點得到的替代路徑由產品自己負責(DS 不強制;同 TreeView `moveActions`)。2026-12-06 BL-257 (e)。
   */
  rowMoveActions?: readonly DataTableRowMoveAction[]
  /**
   * DataTable 主體的字(Partial,與 `DATA_TABLE_DEFAULT_LABELS` 合併;沒給的鍵再看 I18nProvider 的 `data-table` 那一組,字串鍵與函式鍵都是):
   * 列拖曳把手的讀屏名與排序中的停用提示(2026-11-26 起,workspace F 組 F3)、表頭 ⌄ 欄位選單的項目與讀屏名、排序的順位描述與播報句
   * (2026-11-27 起,workspace H42)。之前寫死中文;預設值就是原本的字。
   */
  labels?: Partial<DataTableLabels>
  /**
   * 啟用全表 column resize(2026-05-06 v11):
   * - `true`: 所有 data columns 全 fixed width,header 右邊出現 resize handle(hover 顯色 +
   *   cursor:col-resize),user 拖拉調整 column width。System columns(checkbox / drag handle /
   *   row actions)永遠 fixed,不在 resize 集合。
   * - `false`(default): 所有 data columns 均分剩餘寬度(算一次,表頭與資料格寫同一個整數)。
   *
   * **二選一 canonical** — 不支援 per-column
   * mixed,簡單明確。Min width 預設 80px,consumer 透過欄定義的 `meta.minWidth` override。
   */
  enableColumnResize?: boolean
  /**
   * Column resize callback。User 拖完一輪觸發(commit-on-pointerup,非 live)。Consumer 收到
   * 自管 width persistence(localStorage / URL / API)— DS 不持久化(對齊「DS 不包全域 provider」原則)。
   * @param columnId 被 resize 的 column id
   * @param width 最終 width(px)
   */
  onColumnResize?: (columnId: string, width: number) => void
  /**
   * 啟用全表 column reorder(2026-05-06 v11):
   * - `true`: 所有 data column header 可拖曳重排,拖影(ghost)經 `lib/drag-overlay-portal.tsx` portal 到 body(BL-023)
   * - `false`(default): 不啟用
   *
   * 使用 `columnDef.meta.locked = true` 標示鎖定欄(無 grab cursor、不啟動 drag、被拖過不顯
   * drop indicator)。
   */
  enableColumnReorder?: boolean
  /**
   * Column reorder callback。
   * @param sourceId source column id
   * @param targetId target column id
   * @param position 'before' | 'after'
   * @param order 換好之後整份欄順序(含藏起來的欄、不含系統欄),可以直接寫回 `state.columnOrder`。標頭有分組時用這一個:
   *   拖整組的 `sourceId` 是那一組的 id,一次搬好幾欄
   */
  onColumnReorder?: (sourceId: string, targetId: string, position: 'before' | 'after', order: string[]) => void
  /**
   * L5 分頁(2026-07-06):`true` 或 config 物件啟用——內部接 TanStack 分頁列模型(v9 `createPaginatedRowModel`,註冊在 `./lib/table-features.ts`;v8 名 `getPaginationRowModel`),
   * 表格下方渲染分頁列(消費 `<Pagination>` 獨立元件,間距 tight、頁碼靠右)。
   * 啟用時虛擬滾動自動關閉(TanStack 官方:互斥替代策略)。v1 = client-side only。
   * 詳 data-table.spec.md「L5:分頁」段。
   */
  pagination?: boolean | DataTablePaginationOptions
}

/** L5 分頁 config(頁碼 1-based 對外,對齊 Pagination;詳 data-table.spec.md「L5:分頁」段) */
export interface DataTablePaginationOptions {
  /** 每頁筆數(預設 20)。初始值:取打開分頁那一刻的;之後改不生效,使用者選過的照使用者的 */
  pageSize?: number
  /** 每頁筆數選項;傳了才渲染「每頁 N 筆」Select(消費既有 Select size="sm") */
  pageSizeOptions?: number[]
  /** 左側「共 N 筆」文字(opt-in;數源 = filter 後全集 getPrePaginationRowModel,非 selection all-mode 的 server-side 全集數 M — 那是 consumer 自持) */
  showTotal?: boolean
  /** 當前頁(1-based,controlled;不傳 = uncontrolled) */
  page?: number
  /** uncontrolled 初始頁(1-based,預設 1) */
  defaultPage?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  /** 分頁列帶數字的兩段字(range 資訊、「N 筆/頁」),原樣轉發 `<Pagination labels>`(pagination.spec.md「完整形態」;2026-11-26 前沒有轉發,表格裡的分頁列換不了字) */
  labels?: Partial<PaginationLabels>
  /** 上一頁鈕的 aria-label,原樣轉發 `<Pagination prevAriaLabel>`(不傳 = I18nProvider `pagination.previous` → 「上一頁」) */
  prevAriaLabel?: string
  /** 下一頁鈕的 aria-label,原樣轉發 `<Pagination nextAriaLabel>`(不傳 = I18nProvider `pagination.next` → 「下一頁」) */
  nextAriaLabel?: string
}

// ── Cell Rendering(Phase C 2026-05-05 — type-keyed registry SSOT)─────────────
//
// 原 `renderTypedValue` switch + `EditableCellContent` switch 兩條平行 type-switch
// 已 collapse 為單一 `cellRegistry`(./cell-registry.tsx)— 每個 type → 一個 cell component,
// 同時處理 view + edit mode(底層 Field control 的 mode prop)。對齊 M17 SSOT consolidation。
//
// 對齊 Notion / Airtable type-aware inline edit canonical(詳 spec §十二):
//   - string / number / currency:cell click → inline edit
//   - date / time / select / multiSelect / person / multiPerson:cell click → 進 edit mode
//   - boolean:不分 read/edit mode,直接 `<Checkbox>` 點即 toggle + commit
//   - url:read = LinkInput view(連結盒子只有網址文字寬,點擊範圍延伸到整格)+ 滑過 / 聚焦出現的 Pencil;格裡 Pencil 以外開連結,Pencil 進 edit
//
// Cell id format: `${rowId}__${columnId}`(編輯狀態 keying)
// Commit: 打字的格 blur / Enter / F2 → 值有改才呼叫 onCellCommit;浮層型選的那一下就呼叫(日期加時間按「確定」才呼叫),收起不呼叫
// Cancel: Esc → 退出 edit mode 不 commit
//
// World-class source(@benchmark-unverified):AG Grid cellRendererSelector / Material X-Grid
// `valueGetter + renderCell` / Notion property type registry。

// 格鍵與它的反函式(「哪幾列正在編輯」)住在 lib/editing-rows.ts(2026-11-16 A25 覆核 SF10:反函式要有判定表守著)

/** 這一格能不能編輯:`editable` 是函式就逐列問 */
// column meta 是使用端自訂的包,不適合窄型化
// any-allow: free-form consumer meta — same rationale as L143 renderTypedValue
const isCellEditable = (meta: Record<string, any> | undefined, row: unknown): boolean => {
  const e = meta?.editable
  return (typeof e === 'function' ? e(row) : e) === true
}

/** 開了勾選欄就把它排在最前面(使用端自己排進去的照原位) */
const selectColumnFirst = (ids: readonly string[]): string[] => (ids.includes(SELECT_COL_ID) ? [...ids] : [SELECT_COL_ID, ...ids])

/** 欄的可讀名(`meta.headerName` → 欄標題字串 → 欄 id;`lib/column-meta.ts` `resolveColumnName`,篩選 / 排序面板的欄名同一支;BL-150)——
 *  表頭 ⌄ 欄位選單、欄寬把手、排序播報、格內控件的預設名字共用這一支。 */
const columnAccessibleName = (column: { id: string; columnDef: { header?: unknown; meta?: unknown } }): string =>
  resolveColumnName(column.columnDef.header, column.columnDef.meta, column.id)

/**
 * 格內控件(勾選框 / 開關、各型編輯器)的讀屏名稱(2026-11-29,工作區 H9;data-table.spec.md「A11y 預設」格內控件的名字):
 * `meta.ariaLabel` 是函式 → 這一列的名字;是字串 → 整欄同一個;沒給 → 欄名(`columnAccessibleName`,修前唯一的來源)。
 * 兩條畫格子的路(MemoCellSlot 與試算表浮層編輯器)都從這一支取,算出來是字串,不破壞 memo。
 */
const cellAccessibleName = (column: { id: string; columnDef: { header?: unknown; meta?: unknown } }, row: unknown): string => {
  const label = (column.columnDef.meta as { ariaLabel?: string | ((row: unknown) => string) } | undefined)?.ariaLabel
  return typeof label === 'function' ? label(row) : typeof label === 'string' && label !== '' ? label
    : columnAccessibleName(column)
}

/** 欄頭的 DOM id(欄寬把手 `aria-controls` 指向它)。`base` = 表格自己的 `useId()`(同頁兩張表欄 id 相同也不撞);
 *  欄 id 可能含空白(IDREF 以空白分隔)→ encodeURIComponent,一對一不撞名。欄頭與把手只從這一支取,不各寫一份。 */
const columnHeaderDomId = (base: string, columnId: string): string => `${base}col-${encodeURIComponent(columnId)}`

/** 格子錯誤訊息的 DOM id(格的 `aria-describedby` 指向它):同欄頭帶這張表自己的 `useId()` —— 同頁兩張表同一列同一欄都有錯時,讀屏才不會念到另一張表的。列 / 欄 id 可能含空白,一樣要編碼。 */
const cellErrorDomId = (base: string, rowId: string, columnId: string): string => `${base}err-${encodeURIComponent(rowId)}-${encodeURIComponent(columnId)}`

/**
 * 格裡自己能操作的東西(試算表模式 Enter / F2 把焦點放進格裡時,落在第一個;2026-10-13 待辦總帳 Q3c):
 * 連結格 = 網址連結 → 鉛筆;開關格 = 勾選框。W3C APG grid(https://www.w3.org/WAI/ARIA/apg/patterns/grid/)"Editing and Navigating Inside a Cell":
 * Enter / F2 "If the cell contains one or more widgets, places focus on the first widget."
 * (owner `ds-canonical/references/keyboard-model-canonical.md`「進格用什麼鍵 › 規則」那一段:F2 恆為進到格裡的控件,再按一次回到格導覽)。
 */
const CELL_WIDGET_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), [role="checkbox"]:not([aria-disabled="true"])'

// ── Constants ────────────────────────────────────────────────────────────────

// Phase C(2026-05-05):cell 水平 padding 從 magic `0.75rem` 提升為 `--table-cell-px` token
//   (詳 ./data-table.css)— consumer 可走 CSS override 改值,不再 hard-code in TS。
// L2 selection 內部 column id(避免 magic string 重複)
const SELECT_COL_ID = '__select__'
/** 列勾選框「Space 按下了、還沒放開」的那幾顆(放開才切換,BL-483;選取格的 onKeyDown / onKeyUp / onBlur 讀寫) */
const spaceArmedCheckboxes = new WeakSet<Element>()

/**
 * L2 選取模型(discriminated union,2026-06-22:
 * include 列出選到的,exclude 列出「全選之外」的)。
 *
 * - mode==='include' (ids):只選 ids 列(預設;= 載入/可見列逐一選取)。
 * - mode==='all' (excluded):全資料集(filter 後)選取,扣掉 excluded —— 反向選取(inverted)。
 *   解決「全選 10k 筆只載 50 筆 → 無法列舉其餘 ID」:all 模式「選取 = 全集 − excluded」,
 *   任何 toggle 都只是 excluded 的 add/remove,對任意順序封閉、O(1)、不需列舉未載入 ID。
 *
 * 計數(consumer):mode==='all' ? M − excluded.length : ids.length(M = consumer 自持的
 * server-side / filter 後、扣掉不能選的列的總數;2026-07-13 D1 拍板:DataTable 不收 totalCount prop — DS 內部
 * 零消費 no-op 已移除,計數本來就全由 consumer 端算)。
 * 進入 all 模式:consumer 在「選取全部 M」hint 點擊時 setSelection({ mode: 'all', excluded: [] })。
 */
export type DataTableSelection =
  | { mode: 'include'; ids: string[] }
  | { mode: 'all'; excluded: string[] }

// union-aware「把 ids 設成 willSelect 狀態」純函式(對任意 toggle 順序封閉)
function applySelectIds(
  sel: DataTableSelection,
  ids: string[],
  willSelect: boolean,
): DataTableSelection {
  // all 模式:選取 = 全集 − excluded → 選 = 移出 excluded、取消選取 = 加進 excluded
  const all = sel.mode === 'all', set = new Set(all ? sel.excluded : sel.ids), had = set.size
  ids.forEach((id) => { if (willSelect === all) set.delete(id); else set.add(id) })
  // 只會加或只會減,所以數量沒變 = 內容沒變 → 原樣還回去(不通知;hooks/use-pick.ts)。跟去過重的比:產品給的可能有重複的 id
  if (set.size === had) return sel
  return all ? { mode: 'all', excluded: Array.from(set) } : { mode: 'include', ids: Array.from(set) }
}
// 上下內距讀同一個值 --table-cell-py(2026-12-12 BL-447:有下分隔線的列,公式在格子層扣掉線寬 —— 第一行在看得到的區域置中、
// 上下相等;data-table.css「格子的上下內距」段,規則 = data-table.spec.md「四、行高模式」)。分隔線由列上的 data-row-divider 旗標畫(lib/row-divider.ts)。
const cellPadding: React.CSSProperties = { paddingTop: 'var(--table-cell-py)', paddingBottom: 'var(--table-cell-py)', paddingInline: 'var(--table-cell-px)' }
// ── 第一行規則(靠上的列;data-table.spec.md「四、行高模式」)──
// 同一列每一格的第一行,中線都在標準列高看得到的區域中線「列頂 +(標準列高 − 分隔線)÷ 2」,多出來的高度往下長;由格子保證、不由內容保證。
// 盒高 `--table-first-line` = 一行字 + 上下各一條框寬 = 編輯框的第一行(data-table.css 註冊成長度、在每一格算好)。
// 第一行盒:不撐滿整列、最小高 = 盒高、比盒矮的內容置中(勾選框 / 裸文字 / 圖示 + 字);比盒高的多行內容從盒頂開始。
const FIRST_LINE_BOX = 'self-start min-h-[var(--table-first-line)] items-center'
// 整列置中(`verticalAlign` 不寫或寫 "middle" 而且沒有擋因,BL-159)用同一個盒,只把盒對到列中線:列高 = 取大者(x, 內容 + 內距)跟對齊無關,
// 盒高不變 → 同一張表寫不寫 middle 每一列一樣高、全部單行的表兩者逐像素相同(閘 I51「置中對靠上逐列等高」)。
const FIRST_LINE_BOX_MIDDLE = 'self-center min-h-[var(--table-first-line)] items-center'
// 第一行槽 = 表格家族的一行高格子(styles/base.css `line-slot`,錨線 = 盒高 --table-first-line;element-anatomy.spec.md「第一行中線」):
// 比盒高的控件(列操作的 24px 鈕)上下等量溢出、不把列撐高。
const FIRST_LINE_SLOT = 'line-slot-[var(--table-first-line)]'

// ── 標準列高 x(2026-12-01 BL-159;data-table.spec.md「四、行高模式」標準列高)──
// 一行內容的列有多高(含列的下分隔線);內距、第一行中線(列頂 +(x − 分隔線)÷ 2)、固定列高、虛擬捲動估計值都由它推。表頭不跟(2026-12-10,data-table.css `--table-header-row`)。
// 不傳 `standardRowHeight` = 該 size 的 `--table-row-{size}`(size × 密度那一檔,畫面與 2026-12-01 前相同);
// 傳 px 數字 = 標準密度下的值:寬鬆密度跟三檔同一條規則 +8(data-table.css「寬鬆密度:三檔統一 +0.5rem」—— 差值 = 當下的
// `--table-row-sm` 減掉標準密度的 sm 2rem),下限 = 該密度下最矮的一檔 `--table-row-sm`(傳更小 → 夾到下限、開發時警告)。
// 生效值住元件內變數 `--table-standard-row`(token-system.spec.md「命名」的元件內變數:只在主人自己的元素上設值、只有主人自己讀,不是 token、
// 不在 :root 宣告、不登記;先例 Sidebar `--sidebar-rail-icon-slot`,sidebar.css:16-18)。**每張表的根元素都宣告自己的值**:
// data-table.css `[data-table-size]` 三條給預設 `var(--table-row-{size})`,傳了才由根元素行內樣式蓋 —— 放在另一張表格子裡的表格
// (data-table.spec.md「焦點離開格線區時格游標框收起」那條寫到的「裝著本表的外層表格」)因此不會繼承外層的 x。
// 在根元素外的拖曳影子外殼一律帶 data-table-size、傳了 x 時另外帶同一個值(下方 DragOverlay;BL-170)。
/**
 * 列高 token `--table-row-{size}` 在 el 那裡的生效值(px);讀不到(樣式沒載入)= null。值只住 data-table.css(標準密度在 `:root`、
 * 寬鬆密度 +8 在密度選擇器),這裡不留數字副本 —— 2026-12-10 BL-379 L-02:修前寫死標準密度的三檔(32 / 40 / 48),寬鬆密度下
 * 標準列高的下限警告與掛上前的估計值都差 8px(token-system.spec.md「擺放」規則 2:對照常數只准用在不隨密度切換的值)。
 */
function readTableRowPx(el: Element, size: TableSize): number | null {
  const raw = getComputedStyle(el).getPropertyValue(`--table-row-${size}`).trim()
  const px = raw.endsWith('rem')
    ? parseFloat(raw) * parseFloat(getComputedStyle(document.documentElement).fontSize || '16')
    : parseFloat(raw)
  return Number.isFinite(px) && px > 0 ? px : null
}

const neverChanges = () => () => {}

/** 墊底骨架(`under`)的高:跟表頭以下的可視範圍一樣高,列比較少時只到最後一列 */
const underSkeletonHeight = (total: number, visible: number) => Math.max(0, Math.min(total, visible))

/** 虛擬化器看捲動盒多大:藏起來時不回報(高 0 不是真的 0),再出現的那一格就照當下的高掛好列(`lib/when-laid-out.ts`) */
const observeBodyRect = (v: Virtualizer<HTMLDivElement, Element>, cb: (rect: { width: number; height: number }) => void) =>
  observeElementRect(v, v.scrollElement ? whenLaidOut(v.scrollElement, cb) : cb)

/**
 * 清虛擬捲動的尺寸快取、**保留已掛上的列的真實高度**(本檔唯一可以呼叫 `measure()` 的地方;BL-172,閘 data-table-invariants I53)。
 * TanStack Virtual 的 `measure()` 只把尺寸快取清空,不重量已掛上的列(3.13.23 起;2026-12-13 BL-011 升到 virtual-core 3.20.0 重讀 `@tanstack/virtual-core/src/index.ts` 的 `measure` 仍是清快取 + notify):列沒有重畫(ref 不會再呼叫 measureElement)、
 * 尺寸也沒變(ResizeObserver 不觸發)時,那一列就停在估計值,比估計值高的列壓到下一列。2026-12-01 實量:寬鬆密度載入時估計值
 * 從退路 40 讀成 48、觸發清快取 → 展示「自動行高」第 4 張表(虛擬捲動)列 0 高 91 壓到列 1 43px(= 91 − 48),載入後 3 秒、捲 1px 都還在。
 * 做法:清完先照新的估計值重算位置表(resizeItem 拿那一列的 item.size 當比較基準,不重算就比到舊尺寸、差 0 不寫回),
 * 再把仍在文件裡的列節點逐一量回真實高度(與 measureElement 同一支量法;不經 measureElement 是因為它在捲動中會略過)。
 */
function measureKeepingMountedRows(v: Virtualizer<HTMLDivElement, Element>) {
  v.measure()
  v.getVirtualItemForOffset(0)
  for (const node of v.elementsCache.values()) {
    if (!node.isConnected) continue
    const index = v.indexFromElement(node)
    if (index >= 0) v.resizeItem(index, v.options.measureElement(node, undefined, v))
  }
}
/**
 * 捲動盒(center body)視窗頂端那一列與露出比例 + 當時的 scrollTop(密度切換的錨點;BL-180 / BL-181)。
 * 沒有虛擬捲動、還在頂端、或讀不到那一列 → null。虛擬項目的 start 含 scrollMargin(本結構表頭在捲動盒外,值為 0;照讀不寫死)。
 */
function readTopAnchor(v: Virtualizer<HTMLDivElement, Element> | null, sc: HTMLElement | null): { top: number; index: number; shown: number } | null {
  if (!v || !sc || !v.options.enabled) return null
  const top = sc.scrollTop
  if (!(top > 0)) return null
  const offset = top + v.options.scrollMargin
  const item = v.getVirtualItemForOffset(offset)
  return item && item.size > 0 ? { top, index: item.index, shown: Math.min(1, Math.max(0, (offset - item.start) / item.size)) } : null
}
/**
 * 這張表生效的標準列高(CSS 長度字串;data-table.spec.md「四、行高模式」標準列高)。表格本身用它,產品自組、要跟資料列同高的列
 * (表格底部的「+ 新增」列)也用它:`style={{ height: dataTableStandardRowHeight(size, standardRowHeight) }}`,兩邊傳同一組值。
 * 不傳 `standardRowHeight` = `var(--table-row-{size})`;傳了 = 標準密度下的 px、寬鬆密度 +8、不低於當下密度的 `--table-row-sm`。
 */
export function dataTableStandardRowHeight(size: TableSize = 'md', standardRowHeight?: number): string {
  if (standardRowHeight == null || !Number.isFinite(standardRowHeight)) return `var(--table-row-${size})`
  return `max(var(--table-row-sm), calc(${standardRowHeight}px + var(--table-row-sm) - ${STANDARD_ROW_FLOOR_REM}rem))`
}
/** 標準密度下最矮的一檔(`--table-row-sm`,rem)。`standardRowHeight` 寫的是標準密度的 px,所以會不會被夾到下限只跟它比、跟密度無關:
 *  寬鬆密度的下限與生效值都 +8(36 → 44,下限 40,沒被夾)。 */
const STANDARD_ROW_FLOOR_REM = 2

/**
 * 自訂儲存格的公開「第一行」寫法(data-table.spec.md「十一之一、Cell 垂直對齊」):內容自帶跟 Field 檢視載體一樣的
 * 上下透明框(一條 `--field-border-width`),所以第一行字的中線落在格子的第一行線上,換成兩行時第一行不動、多的往下長。
 * 比一行字高的東西(24px 頭像 / Tag / xs 鈕)放進 `ItemPrefix`(`h-[1lh]` 槽)—— 佔一行字的高、置中、不把列撐高。
 * 排版同 item-anatomy 的列(`flex items-start gap-2`):前綴對第一行、文字欄往下長。整列置中的列整塊置中、靠上的列對第一行(單行時兩者相同)。
 * 裡面的 `ItemAvatar` / `ItemIcon` 照這張表的尺寸查表(`RowSizeProvider`,item-anatomy.spec.md「asChild pattern 的責任」)。
 * 「頭像 + 兩行字」用 `avatar` + `description`:頭像大小由整張表的對齊決定(spec「十一之一」,BL-168 (10))。
 * 名字 + 說明由 item-anatomy 的 `ItemContent`(快速找)畫,不另寫一份(BL-409):說明的字級、顏色、與名字的間距都住那裡;
 * 名字行高 = 外層的列給(表格的第一行行高),item-anatomy.spec.md「兩種閱讀模式」「名字行高」那一列。
 */
export interface DataTableCellContentProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * 頭像(同 MenuItem 的 `AvatarData`)。給了由格子畫成 `ItemAvatar`、`children` 是它右邊的第一行字。尺寸照這張表的尺寸查 `AVATAR_SIZE`;
   * 有 `description`(頭像 + 兩行字)時跟著整張表的對齊:置中的表 = `block`、對齊兩行字整塊的中心(= 列中線),靠上的表 = `inline`、對齊第一行;
   * 出錯 / 產品宣告額外內容而逐列靠上的列不換大小。沒有 `description` = `inline`。規則住 data-table.spec.md「十一之一」。
   */
  avatar?: AvatarData
  /**
   * 第二行(例:email),接在 `children`(第一行)下面:單行截斷。字級、顏色、與名字的間距照 item-anatomy.spec.md「兩種閱讀模式」
   * 快速找那一欄(`ItemContent mode="scanning"`:caption 12px、`fg-secondary`、`--item-gap-label-desc-scanning`);
   * 寬鬆尺寸(lg)的表一樣 12px(user 2026-12-04「字維持 12px」,規則住 data-table.spec.md「十一之一」)。
   * 2026-12-04 前是 `fg-muted`(BL-168 (10) 新加時);0.1.0-beta.162 前名字與說明之間 0px(手寫的第二份,BL-409)。
   */
  description?: React.ReactNode
}
/** 整張表交給 `DataTableCellContent` 的情境:尺寸 + 整張表的對齊(`resolveVerticalAlign`,只看宣告;逐列靠上不算 —— 逐列靠上的列不換頭像大小,spec「十一之一」) */
interface DataTableCellLayout { size: TableSize; tableAlign: 'top' | 'middle' }
const DataTableCellLayoutContext = React.createContext<DataTableCellLayout | null>(null)
/** 一行字高的固定槽(都是 `shrink-0`):格子變窄時不會縮 */
const FIXED_CELL_SLOTS: ReadonlySet<unknown> = new Set([ItemPrefix, ItemSuffix, ItemAvatar, ItemIcon])
/** 只有字,或裡面只有字的原生元素(`<a>`、`<span>`):整塊就是一段字 */
const isPlainText = (node: React.ReactNode): boolean =>
  !React.isValidElement<{ children?: React.ReactNode }>(node) ||
  (typeof node.type === 'string' && React.Children.toArray(node.props.children).every((child) => !React.isValidElement(child)))
/**
 * 格裡會縮的內容是不是只有一段字(其他都是上面的固定槽)。換行欄據此決定能不能把最小寬放掉(`wrap-anywhere`):
 * 只有一段字時,沒有空白的長字才縮得進欄寬;有兩段以上,或那一塊裡面還有元素、看不出排法時不放 ——
 * `overflow-wrap` 會往裡繼承,並排的短字會跟著長字一起縮、在字中斷開(spec「十一」換行欄的長字)。
 */
function hasSingleText(children: React.ReactNode): boolean {
  let texts = 0
  let afterText = false // 相鄰的字串在 DOM 裡是同一段字,算一段
  for (const child of React.Children.toArray(children)) {
    const isElement = React.isValidElement(child)
    if (isElement && FIXED_CELL_SLOTS.has(child.type)) {
      afterText = false
      continue
    }
    if (!isPlainText(child)) return false
    if (isElement || !afterText) texts += 1
    afterText = !isElement
  }
  return texts === 1
}
export const DataTableCellContent = React.forwardRef<HTMLSpanElement, DataTableCellContentProps>(
  function DataTableCellContent({ className, avatar, description, children, ...props }, ref) {
    const layout = React.useContext(DataTableCellLayoutContext)
    // 表格外(沒有情境)= 靠上、尺寸照外層的列(useRowSize 的預設):跟加這兩個參數之前一樣
    const blockAvatar = avatar != null && hasSlotContent(description) && layout?.tableAlign === 'middle'
    const composed = avatar != null || hasSlotContent(description)
    const body = (
      <span
        ref={ref}
        className={cn('flex min-w-0 items-start gap-2', !composed && hasSingleText(children) && 'in-data-dt-wrap:wrap-anywhere', nakedCellViewBorderY, className)}
        {...props}
      >
        {composed ? (
          <>
            {/* block 頭像對齊兩行字整塊的中心:ItemAvatar 的槽高讀後面 ItemContent 的說明種類(item-anatomy「24px 閾值對齊規則」的公式,
                名字一行 + 間距 + 說明一行),頭像大於一行字的部分上下等量溢出,不把列撐高 */}
            {avatar != null && <ItemAvatar mode={blockAvatar ? 'block' : 'inline'} src={avatar.src} alt={avatar.alt} color={avatar.color} hoverCard={avatar.hoverCard} />}
            {/* 名字 + 說明 = item-anatomy 的 ItemContent 快速找(說明 caption 12px + fg-secondary + 間距 token;spec「十一之一」)。
                不傳 size:寬鬆尺寸的表說明也維持 12px(user 2026-12-04「只改顏色，字維持 12px」);名字的字級與行高是表格這一列的(ItemContent 不設) */}
            <ItemContent data-table-cell-text="" mode="scanning" label={children} description={description} descriptionWrap={false} />
          </>
        ) : children}
      </span>
    )
    return layout ? <RowSizeProvider value={layout.size}>{body}</RowSizeProvider> : body
  },
)
// 穩定的空陣列:`?? []` 每次 render 新身分會讓 TanStack 的 pinning / columns memo 失效(Codex R6 2026-09-08)
const EMPTY_COLUMN_IDS: string[] = []
// 同款:非虛擬模式下 `rowVirtualItems` 的空陣列。寫成字面值 `[]` 每次 render 都是新身分,拿它當相依的 effect(焦點掉到 body 的補對)
// 就每次 render 都跑(exhaustive-deps 2026-09-29)。
const NO_RESOLVED_WIDTHS: Map<string, number> = new Map()
const EMPTY_VIRTUAL_ITEMS: VirtualItem[] = []
// 表頭面板:**只帶底色**。底色**畫在 panel 不畫在 row**,因為 `--muted` 是半透明,
// 兩層會疊出兩種深淺(見 renderHeaderRow 的註解)。三個 panel 共用同一個常數 = 單一住所。
// 下分隔線**不在這裡**:它掛在外層列群組的 `.dtHeaderRowGroup::after`(data-table.css),見下文。
// **分隔線用偽元素不用 `border-b`**(2026-09-04 對抗式稽核抓到):body row 的線含在 `rowHeight`
// 的 border-box 之內(40 含線;線寬 = `--table-row-divider-width`,表頭列底部留同一個寬給偽元素),而 panel 沒有指定高度 —— 掛 `border-b` 會讓表頭變成
// row 40 + border 1 = **41**,比每一列高 1px、分隔線落在 40 的節奏之外,header cell 的置中
// 也位移 0.5px。改用貼齊底緣的 1px 偽元素:不佔盒模型,表頭回到 40,線照樣橫跨整個 panel
// (含讓給垂直捲軸的那條 strip —— 那正是把線從 row 搬到 panel 的原因)。
// 機制與同檔既有的 `dtPanelBoundaryRight/Left::after`(凍結邊界線)一致,
// 也符合「1px 線一律用元素/border 機制、禁用陰影」的鐵律。
//
// **線畫在外層的列群組上,不畫在三個 panel 上**(2026-09-04 第二次修正):panel 各自是
// **捲動容器**,而絕對定位的子元素屬於捲動溢位內容 —— 會跟著內容一起位移。實測 center header
// 捲到底(scrollLeft=382)時,線的左緣從 x=−265 起算,右側 382px 完全沒有線,缺口寬度恆等於
// scrollLeft。線改掛在不捲動、不裁切的 header 列群組(`dtHeaderRowGroup`)上,一條橫貫整表,
// 天生涵蓋讓給垂直捲軸的那條 strip,也不可能出現分段接縫。
const HEADER_PANEL = 'bg-muted'

/**
 * overlay 捲軸(macOS 預設,捲軸不佔版面、厚度量到 0)時,橫向代理捲軸疊在表身底部的那一帶高度。
 * 照 AG Grid 37.0.0 的 `INVISIBLE_SCROLLBAR_SIZE = 16`(同一情境的同一個手段;
 * https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/abstractFakeScrollComp.ts#L19)。
 */
const OVERLAY_HSCROLL_PX = 16
/**
 * 右側釘選面板(表頭、表身兩塊)的 `right` 要少這一點(px)= 往外挪一點。
 * 面板右緣剛好落在半個裝置像素時(1.25 / 1.5 倍的整數寬、1 倍下置中的半像素位置),瀏覽器把 sticky 的位置往左取整、捲動盒的裁切往右取整,
 * 中間那一個裝置像素沒有面板蓋住,從底下捲過去的字就露出來。往外挪最小的一格,兩邊就往同一個方向取整。
 * 為什麼是 1/32:瀏覽器的版面座標以 1/64 個裝置像素為單位、不足一格捨去;1/64px 在縮小檢視(低於 100%)時會被捨成 0,
 * 1/32px 到縮小 50% 都還有一格。挪動遠小於一個裝置像素,可捲範圍不變。
 * 不在面板外側多畫一圈底來蓋:面板那一層就不再整塊不透明,瀏覽器會把裡面的字從彩色字邊改成灰階字邊。
 * 挪這一點只決定往哪邊取整,縮小檢視(67%、80%、90%)時面板偶爾還是整塊少畫一格 → 底下另墊一條(PINNED_RIGHT_BACKING_PX)。
 */
const PINNED_RIGHT_OUTSET_PX = 1 / 32
/**
 * 右側釘選面板右緣底下的墊條(表頭、表身各一條,同一套底色)往左、往右各多寬(px)。面板少畫一格時,露出來的是它,不是底下捲過去的字。
 * 它在面板底下自己一層,面板那一層不變(字邊不變);寬度用負的左外距抵掉,sticky 只會往左拉、不會超出內容尾,可捲範圍不變。
 * 4 = 縮小 50% 時兩個裝置像素。
 */
const PINNED_RIGHT_BACKING_PX = 4
/**
 * overlay 捲軸時,最後一次捲動之後代理捲軸還看得見、接指標多久(ms)。照 AG Grid 37.0.0:停止捲動判定 150ms
 * (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L34)
 * 之後再等 `SCROLLING_CSS_HIDE_DELAY` 400ms 才拿掉 `ag-scrollbar-scrolling`
 * (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/abstractFakeScrollComp.ts)。
 */
const OVERLAY_SCROLL_ACTIVE_MS = 150 + 400
/** 聚焦表身捲動盒按 ←/→ 一次橫捲的 px(取瀏覽器方向鍵捲動的量級;AI 推導 2026-12-13,未逐瀏覽器實測) */
const KEYBOARD_HSCROLL_PX = 40

// Column sizing canonical(2026-05-06 v11 — table-level all-or-nothing):
//   - **Table-level prop `enableColumnResize`** 控制全表 mode(per-column mixed 已 retire,
//     全表二選一,簡單明確)
//   - `enableColumnResize=true`  → 所有 data columns 全 fixed width(尊重 user 拖拉)
//   - `enableColumnResize=false` → 所有 data columns 均分剩餘寬度(算一次,表頭與資料格寫同一個整數;預設,minWidth 保護)
//   - **System columns**(`__select__` / drag handle / row actions)永遠 fixed,跟 enableColumnResize 無關
//   - maxSize 有寫就 forward 為 maxWidth(防 flex 無限擴張)
//
// 預設 min width = `MIN_COLUMN_WIDTH`(80px),consumer
// 可透過欄定義的 `meta.minWidth` override(下方 columnSizeStyle 讀的就是它)。
export const MIN_COLUMN_WIDTH = 80

// `distributeColumnWidths` 已抽成獨立純模組(`./column-widths`)—— 它是「每欄多寬」的唯一決定者,
// 抽出來才能純函式單測(凍結分支在 story 裡走不到)。
// **`import` 與 `export` 都要寫**:單純 `export { x } from './y'` 是 re-export,**不會**把名字帶進本模組
// 的作用域,下面 `resolvedWidths` 就會 TS2304。而且 `tsc -b` 抓不到這條、`npm run build:lib` 才抓到
// (失敗記憶索引既有條目:型別 surface 改動必跑 build:lib)。
import { distributeColumnWidths } from './column-widths'
export { distributeColumnWidths }

function columnSizeStyle(
  col: {
    id: string
    getSize: () => number
    columnDef: { minSize?: number; maxSize?: number; meta?: { minWidth?: number; maxWidth?: number } }
  },
  resize: boolean,
  resolvedWidths: Map<string, number>,
): React.CSSProperties {
  const baseSize = col.getSize()
  // 已由 `distributeColumnWidths` 算好 → 寫絕對值,header 與 body 讀同一個整數。
  // 這一支優先於下面所有分支:它就是「算一次」的出口。
  const w = resolvedWidths.get(col.id)
  if (w != null) {
    return { flex: `0 0 ${w}px`, width: w, minWidth: w, maxWidth: w }
  }
  // **Regression fix(2026-05-06 v14.1)**:default fallback 從 `MIN_COLUMN_WIDTH (80)` 改回
  // `baseSize`(等於 v9 行為)。前 v11 column resize commit 改 fallback 為 80 後,enableColumnResize=false
  // 的 default flex case 全 column 可 shrink 到 80 → flex 均分忽視 `size` prop → Note 360 被擠到 204
  // → text wrap 行數爆增 → autoRow cell 變高 → edit textarea rows=3 估算更不準 → shrink 看起來壞掉。
  // v9 直覺:沒明示 minSize 預設不 shrink 低於 size。enableColumnResize=true 仍 honour `MIN_COLUMN_WIDTH`
  // (因 user 主動拖拉時要能縮)。
  // 下限一律讀**公開契約** `meta.minWidth`,不讀 `columnDef.minSize`:
  // TanStack v8 的 `defaultColumnSizing.minSize = 20` 會 merge 進每一個 columnDef,而本檔上游的
  // pre-process 又會把 `meta.minWidth` copy 進去 —— 於是 `columnDef.minSize` 的語意是
  // 「有宣告就是宣告值、沒宣告是 20」,`?? DS 下限` 那個 fallback 永遠不會 fire。
  // **2026-09-04 修正**:我先前為了避開那個 20,把整條改成 `opts.resize ? MIN : baseSize`,
  // 結果連 consumer 宣告的 `meta.minWidth` 也一起丟掉 —— 若宣告值 < 80(例如 40),把手的 `min`
  // 是 40、`aria-valuenow` 會報 40,但 CSS 把實際寬度夾在 80 → 拖到底時畫面停住而數值繼續變,
  // 可視寬度與無障礙數值不一致。直接讀 meta 才同時避開 20 又尊重宣告值(與 `meta.maxWidth` 對稱)。
  const minSize = col.columnDef.meta?.minWidth ?? (resize ? MIN_COLUMN_WIDTH : baseSize)
  // 沒寫上限時是 TanStack 的預設最大整數 = 沒有上限,不寫 max-width(寫出來是 9.0072e+15px)
  const maxSize = col.columnDef.maxSize === Number.MAX_SAFE_INTEGER ? undefined : col.columnDef.maxSize
  // System columns 永遠 fixed(checkbox / drag handle 等內建欄位,不在 resize 集合)
  if (isSystemColumn(col.id)) {
    return { width: baseSize, minWidth: baseSize, maxWidth: maxSize }
  }
  // Data columns:enableColumnResize=true → fixed 尊重 user 拖拉
  if (resize) {
    return { width: baseSize, minWidth: minSize, maxWidth: maxSize }
  }
  // Data columns:enableColumnResize=false → flex grow but NOT shrink below `size` prop。
  // 對齊 v9 行為:column 沒明示 minSize 時固定 ≥ baseSize(尊重 user `size` 設定),table 寬不夠
  // 觸發 H scroll(預期)。前 v11 換 MIN_COLUMN_WIDTH=80 fallback 讓 columns 全擠等寬,違 user
  // 預期。
  // **Tanstack default 干擾**:tanstack v8 `defaultColumn.minSize=20` 會 merge 進 column.columnDef
  // → `col.columnDef.minSize` 永遠不 undefined → `?? baseSize` 不 fall back。
  // 解法:直接用 baseSize(若 user 要明示 shrink-below-size,改 `enableColumnResize=true` 或別自設
  // `minSize` < size)。
  //
  // **flex-basis: baseSize(2026-05-06 v14.2)**:把 baseSize 當 explicit basis(不是 `0%`)。
  // 為什麼:flex item base = basis + padding(box-sizing: border-box content-box 行為)。前 `0%`
  // basis → cell padding 變 base 一部分。view(padding 12)vs edit(padding 0,Field 接管)
  // 兩態 base 不同 → flex 重分配 → user 報:Price cell 進 edit 寬度縮 12px(轉述)
  // (量測:Price view 130.5 → edit 118.5 = -12px)。
  // explicit basis = baseSize 讓 padding 不參與 base 計算 → view↔edit 寬度穩定。
  return { flex: `1 1 ${baseSize}px`, minWidth: baseSize, maxWidth: maxSize }
}

/** 自動調整寬度的餘裕(px)。padding 由 clone 繼承真實 CSS 帶進來,所以只需要一點呼吸空間
 *  (v33 的 `autoSizePadding` 預設 20 是因為它也不另補 padding;我們同理只留小 buffer)。 */
const AUTO_FIT_BUFFER = 8

/**
 * 量「內容真正需要的寬」—— 把內容複製到一個不受欄寬限制的量測容器裡量。
 *
 * **不能直接讀 DOM 的 `scrollWidth`**(2026-09-03 跨模型對照 v33 抓到的真缺陷):cell 內容走
 * `TruncatedText` 的 `truncate`(= `overflow:hidden` + `white-space:nowrap` + ellipsis),而
 * `overflow:hidden` 元素的 `scrollWidth` **不會超過自己的寬**,量到的是「現在的寬」而不是
 * 「需要的寬」→ 按一次「自動調整寬度」只會 +buffer,被截斷的字永遠露不出來。
 * typed cell(Field naked 撐滿 cell)與 `meta.wrap` 的 break-words 同理不溢出。
 *
 * 作法:深拷貝進一個離畫面的 dummy、**清掉限制寬度的那幾個 inline 值**後量 `offsetWidth`。
 * class 與其餘樣式全保留、dummy 掛在表格內 → 字體、token、圖示、cell padding 都跟真實 cell 一致,
 * 所以**不需要再加一個猜出來的 padding 常數**(舊版硬寫 `+32`,一旦 consumer override
 * `--table-cell-px` 就漂移)。
 */
function measureNaturalWidth(els: HTMLElement[], host: HTMLElement, cap: number): number {
  if (els.length === 0) return 0
  const dummy = document.createElement('div')
  dummy.setAttribute('aria-hidden', 'true')
  // position:fixed 逃出表格的 overflow;visibility:hidden 仍會排版(display:none 不會)。
  dummy.style.cssText =
    'position:fixed;top:-10000px;left:0;width:auto;visibility:hidden;pointer-events:none;'
  host.appendChild(dummy)
  let max = 0
  try {
    for (const el of els) {
      const clone = el.cloneNode(true) as HTMLElement
      // **清掉 clone 上的 `data-state="open"`**(2026-09-04 對抗式稽核抓到):這個 handler 是在
      // Radix 的 `composeEventHandlers(props.onClick, handleSelect)` 裡先跑的,執行當下選單**還開著**
      // → header 的 ⌄ 按鈕因「裡面有 open 狀態就改成 inline-flex」那條 class 正在佔位,`cloneNode(true)` 把
      // `data-state` 一起複製,clone 裡 `:has()` 依然命中 → 標題較長的欄位會多算一顆 ⌄ 加 gap(24px)。
      // 清掉之後 clone 回到「沒有 hover、沒有開選單」的靜止外觀,量到的才是真正需要的寬度。
      dummy.replaceChildren(clone)
      dummy.querySelectorAll('[data-state="open"]').forEach((n) => n.removeAttribute('data-state'))
      // **上限 = 可視寬,不是 `none`**(2026-09-04 稽核抓到):`max-content` 對
      // `white-space: pre-wrap` 的內容(`meta.wrap` 欄、Textarea 的 view 態)
      // 等於「最長那一行完全不折」,一段長備註會量成數千 px 並直接寫進 columnSizing。
      // 夾在可視寬:不換行的內容照樣拿到自然寬(它本來就比可視窄),會換行的內容最多撐到看得見的範圍。
      Object.assign(clone.style, { width: 'max-content', minWidth: '0', maxWidth: `${Math.max(0, Math.round(cap))}px`, flex: 'none' })
      max = Math.max(max, clone.offsetWidth)
    }
  } finally {
    dummy.remove()
  }
  return max
}

const SYSTEM_COL_IDS = new Set([SELECT_COL_ID, '__drag__', '__actions__'])
const isSystemColumn = (colId: string) => SYSTEM_COL_IDS.has(colId)

/** 看得見的欄,照畫面由左到右:左凍結 → 中間 → 右凍結。要「第幾欄」「旁邊那一欄」一律讀這一份:`getVisibleLeafColumns()` 只照欄序,
 *  凍結的欄在欄序裡夾在中間時跟畫面不同(方向鍵會跳過幾欄、播報念錯第幾項)。 */
const columnsOnScreen = <C,>(table: Record<`get${'Start' | 'Center' | 'End'}VisibleLeafColumns`, () => C[]>): C[] =>
  [...table.getStartVisibleLeafColumns(), ...table.getCenterVisibleLeafColumns(), ...table.getEndVisibleLeafColumns()]

/** 格游標走得到的列與欄(照畫面順序,勾選欄不算) */
const cursorGrid = (table: Parameters<typeof columnsOnScreen<{ id: string }>>[0] & { getRowModel: () => { rows: { id: string }[] } }) => {
  const allCols = columnsOnScreen(table).map((c) => c.id).filter((id) => id !== SELECT_COL_ID)
  return [table.getRowModel().rows.map((r) => r.id), allCols]
}

/** 這一欄的 `meta`(產品自己加的鍵也讀得到) */
const columnMetaOf = (table: { getAllLeafColumns: () => { id: string; columnDef: { meta?: object } }[] }, colId: string) =>
  // any-allow: column meta free-form
  table.getAllLeafColumns().find((c) => c.id === colId)?.columnDef.meta as Record<string, any> | undefined

/** 這一格編輯結束後焦點的落點:試算表 = 表格本身;一般模式 = 打開編輯的那個東西(鉛筆,沒有就是那一格) */
const editHome = (root: HTMLElement | null, cellId: string, spreadsheetMode: boolean): HTMLElement | null => {
  if (spreadsheetMode) return root
  const cellEl = ownCell(root, cellId)
  // 送出的值讓這一格變成不能改(`meta.editable` 看列的值)→ 沒有鉛筆、也不是停靠點,照樣停在那一格
  return cellEl?.querySelector<HTMLElement>(`[${CELL_EDIT_ENTRY_ATTR}] button`) ?? (cellEl && focusableContainer(cellEl))
}

/** 試算表的格編號 `列:欄` 拆成兩段(列編號自己可以帶冒號,所以從最後一個拆) */
const splitCellId = (cellId: string): [rowId: string, colId: string] => {
  const at = cellId.lastIndexOf(':')
  return [cellId.slice(0, at), cellId.slice(at + 1)]
}

/** 欄位內容的水平對齊:`meta.align` 優先,否則照欄型預設(`column-types.ts` `columnTypeDefaults`)。
 *  表身的格子與骨架的色條(`unmountedSkeletonStyle`)讀這同一份,骨架才會跟資料到了之後的內容同一側(BL-723 規格核對 N1)。 */
const resolveColumnAlign = (meta: unknown): 'left' | 'right' | 'center' | undefined => {
  const m = meta as { align?: 'left' | 'right' | 'center'; type?: unknown } | undefined
  const colType = m?.type as ColumnType | undefined
  return m?.align ?? (colType ? columnTypeDefaults[colType].align : undefined)
}

/** 表頭 ⌄ 欄位選單每一項的圖示(項目清單 = lib/column-menu.ts `columnMenuGroups`;「自動調整寬度」不用排序的上下箭頭,見 data-table.spec.md「表頭 ⌄ 欄位選單」) */
const COLUMN_MENU_ICONS: Record<ColumnMenuItem, LucideIcon> = {
  sortAscending: ArrowUp,
  sortDescending: ArrowDown,
  cancelSort: XIcon,
  filterByColumn: FilterIcon,
  hideColumn: EyeOff,
  autoFitColumnWidth: MoveHorizontal,
}

// ── 未掛載區的骨架底(2026-09-12;user 拍板:確認,改 data-table.tsx(轉述))──────────────
// **這是「永不空白」的地板,不是加速器。** 這一層在 commit 當下就畫完,之後純由合成器搬運。
//
// 為什麼非要有這一層:捲動跑在**合成執行緒**上,跟主執行緒是刻意隔離的 ——
//   Chromium RenderingNG:「Separating the main and compositor threads is critically important
//   for performance isolation of animation and scrolling from main thread work.」
//   https://developer.chrome.com/docs/chromium/renderingng-architecture
// 所以主執行緒被長工卡住時,合成器照樣每 16ms 送一幀,而 React 不可能在那段期間把列放到新位置。
// 實測(CPU×1、`roadmap-all-in-one`、6000px 手勢):手勢 663ms 中有 4 個長工合計 324ms,
// 送出的 38 幀裡 **27 幀整片空白、最嚴重 17/17 帶全空、最長連續 410ms**。
// **任何需要主執行緒的機制都輸掉這場競速**。
// 世界級對照也沒有人靠預測:react-window 官方對 overscan 只敢說「**can reduce** visual flickering
// near the edges」(https://react-window.vercel.app/);AG Grid 未載入的列交給 cell renderer 畫佔位,
// 重點是「列元素永遠在,只是內容是佔位」(https://www.ag-grid.com/javascript-data-grid/infinite-scrolling/)。
//
// 本層改成**幾何保證**:每個面板最底下鋪一塊跟可視範圍一樣高、黏在可視範圍上的骨架,已掛載的列蓋在上面。
// 覆蓋 = 整個可視範圍,**恆真,與時序無關**。圖案是靜態的、建一次、不進逐幀路徑,由瀏覽器跟著內容移。
//
// **「gradient 是一張貼圖、零逐幀工作,所以不可能造成卡頓」這句是錯的,2026-09-14 實測推翻。**
// 它不是貼圖,是**每欄一層的 paint-time shader**(層數 = 欄數 + 1),Skia 每次光柵化都要重建並取樣。
// 用 CDP `LayerTree.makeSnapshot` + `profileSnapshot` 重放同一份 display list,量 1680×4900
// (視窗 + Chrome 的預繪區)這塊。**同樣的視覺結果、四種畫法**(合成頁面隔離實驗
// `scripts/tools/probe-skeleton-band-raster.mjs`,null control = 空層 1.30ms):
//   空層(下限對照)                      1.30ms
//   純色                                  2.97ms
//   **13 層漸層**                         **47.80ms**
//   **實心 div 色條(1,722 個節點)**       **4.82ms**
//   **實心 div 色條(6,706 個節點)**       **4.67ms**
// 也就是:實心矩形比漸層便宜 **10 倍**,而且**節點多寡不影響成本** —— 只有預繪區內的那些會被畫。
//
// **「看不見」不等於「不收費」**:骨架底的 visibleArea 是 0(它在摺線下),但 Chrome 的光柵化範圍
// 遠大於可視區,所以它照樣每次都被畫。這也是先前所有量測都看不到它的原因 —— 一直盯著可視區與主執行緒。
// user 2026-09-14 在他的機器上實測:純 hover 時 main(github.io)每幀 17ms、分支(netlify.app)33ms ——
// 後證明差異來自網域注入,不是這一層(見下方結案)。
//
// 已實測否決的替代寫法(留檔免得有人重試):
//   background-size 整數化                46.7 → 49.0ms(沒用;「非整數尺寸走不了快路徑」不成立)
//   一條橫向漸層畫所有色條                 91ms(更貴 —— 拉滿 19,160px 的漸層得在整片上求值)
//   + mask-image 切列間隙                 136ms(更貴得多)
//   單層 canvas 貼圖 repeat               45-47ms(貼圖仍走取樣路徑,不是 memcpy)
//   純色但保留一條分隔線漸層               49ms(只要有 background-image 就付全額)
//   **圖案只鋪在已掛載列附近、更遠只留純色**  光柵 11.0ms,但**慢機器上會露出純色**:
//     本機 4 倍降速實測 44-46 幀空白(鋪滿全高是 0-1 幀),CI 的 2 vCPU runner 上 37-46 幀。
//     零空白是硬不變條件,拿它換光柵成本不成立;而且同一趟的主執行緒指標兩者在雜訊內
//     (長工 6 vs 6 個、script 1135 vs 1158ms、平均幀距 28.8 vs 29.4ms)—— 等於什麼都沒換到。
//     2026-09-15 退回鋪滿全高。
//   **實心 `<div>` 色條(DOM 骨架)**            真頁面光柵 5.92ms(漸層 46.06ms、main 2.60ms),但 DOM 骨架
//     換不到零空白:4 倍降速 10-15 幀空白,且空白數隨元素數單調上升(0 個 → 0 幀、7,000 個 → 10-15 幀),
//     因為鋪 DOM 本身就是主執行緒工作。2026-09-15 連同 `?skeleton=bars` 開關一起拆除(見下方結案)。
//
// **現行寫法:每個面板一塊(`under`;沒有捲動時間軸的瀏覽器另有一條 `all`),裡面一個 `<svg>`:一條跟塊同寬的直虛線(實段 1px = 列底線)+ 每欄一條直的虛線(實段 = 色條)**
//(虛線:2026-12-19 起,BL-731;以前是每欄一層漸層,逐像素對照的結果:governance/planning/2026-12-17-bl011-scroll-performance-evidence.md「4-14」)。
// 用 `position: sticky` 黏在可視範圍上,裡面那一層由捲動驅動的動畫跟著內容往上移(lib/scrollbar-film.tsx `SkeletonFilm`):不動的話,手在捲、畫面卻像卡住。
// 它因此比窗口多高一輪花樣(`SKELETON_CYCLE` 列),移滿一輪從頭來。捲到哪裡都不用重畫,前緣的磚還沒畫好時看到的就是它。
// 已掛載的那一段由一塊不透明的底(`.dtMountedGround`)蓋住,左右各讓 1px —— 整層都不透明時,瀏覽器對沒畫好的磚直接填底色,不看底下有什麼(scroll-cost 閘 S7)。
// 那塊底帶 `isolate`:畫面不變,給無障礙檢查(axe)看的 —— axe 把黏住的 `under` 排到它上面,每個字就變成「底下有圖,判不出對比」。
// **有捲動時間軸的瀏覽器,不要再加一份跟著內容捲的骨架**(2026-12-23 至 2026-12-29 有過,一整條或上、下兩塊):捲到新位置就要新畫一批磚,沒有顯示卡加速時一張畫面的時間大半花在這裡。
// 沒有捲動時間軸的(Firefox、舊 Safari)才照舊鋪一條(`all`):那裡沒有別的辦法讓骨架在頁面忙時照樣動。
// 節點數 = 欄數 + 6(有置右 / 置中欄時各多一個群組),不隨高度增加(與上面被拆掉的 DOM 骨架不同)。
// 捲動時色條長短錯開(下方 `SKELETON_CYCLE`),每個資料欄多一條線、短的那幾條另成一到兩個群組。
// 視覺消費既有 SSOT,不自創:bar 用 `--muted`(= `Skeleton` 的 `bg-muted`)、幾何 = `Skeleton` 的
// 高 12px、寬 `w-3/5`(系統欄 `h-4 w-4`)、列底線用 `--divider`(同真列的下分隔線:data-table.css `[role="row"][data-row-divider]`)、
// 色條照欄的對齊(`resolveColumnAlign`,與表身格子同一份):靠左欄從「欄左緣 + 格內距」起、置右欄收在「欄右緣 − 格內距」、置中欄置中,
// 跟資料到了之後的內容同一側(`skeleton.spec.md`「用灰色色塊模擬真實內容的形狀與排版」;BL-723 規格核對 N1)。
// 已知落差:虛線的實段是直角,沒有 `Skeleton` 的 `rounded-md` 圓角。快速捲動時這一層只出現在「本來會是全白」的地方、
// 只活幾十到幾百毫秒,看不出來;但載入中(`loading`,BL-723)用的也是這一層,畫面是停住的(只有整帶脈動),直角看得到。
// 留直角的理由:兩種情境共用同一套畫法(一欄一條虛線,實段 = 色條),而 SVG 虛線的每一段只能是直角,或 `stroke-linecap: round`
// 的半圓 —— 半圓的直徑等於線寬,這裡的線寬就是色條寬(數十 px),畫出來是兩端整個圓掉的膠囊,不是 `rounded-md` 那種小圓角。
// 規格沒有定表格骨架要圓角:`skeleton.spec.md`「為何無 Inspector」寫「Skeleton 唯一變因是「形狀」(w / h / rounded),由 consumer
// 透過 className 決定」—— 圓角是使用處的選擇,不是 Skeleton 的固定外觀。
//
// **為什麼從漸層換成虛線(2026-12-19;同機數字與量法:同一份證據檔「4-14」)**:
// 下方 2026-09-15 結案寫「光柵成本已知且接受」,針對的是 hover 那個症狀;這裡是另一個症狀 —— 慢機器(或降速)快捲時
// 合成器自己往前捲,畫面幾乎都在這一層上,最前緣那一排磚來不及畫完,那一幀就缺圖(畫成底色 = 快捲閘的空白帶)。
// 漸層光柵時逐像素計算;虛線的實段是實心矩形,每塊磚(256×256)的光柵時間約是漸層的十分之一。
//
// **結構上有三件事不能改(各有量過的反例,留檔免得有人重試;數字在「4-14」)**:
//   1. **一帶只有一個 `<svg>`,線自己不帶 `transform`。** 色條的位置有一段隨格內距 token(`--table-cell-px`)變,JS 拿不到它的 px,
//      所以那一段只能交給 CSS。試過「每條線各帶一個 CSS transform」與「每欄一個用 CSS `left` 定位的小 `<svg>`」:畫面一樣,
//      但大步距捲動(每步 280px)時每隔幾步整帶重畫,重畫的磚數是下面這個寫法的兩倍多。現行寫法把隨 token 變的那一段
//      收成**每種對齊一個群組位移**(資料欄靠左 / 置右 / 置中各一組、系統欄一組;靠左與系統欄兩組恆畫,置右 / 置中只在有那種欄時畫;
//      見 `unmountedSkeletonStyle` 裡的算式),線自己的 x 只有 px —— 重畫的磚數與「位置全用 px」的對照組相同(量的是 2026-12-19
//      只有兩組的版本;2026-12-20 依對齊拆組後線數不變、多的只是位移固定的群組,重畫的磚數沒有重量)。
//   2. **列底線那條線的線寬要剛好等於帶寬**(帶宣告成容器、線寬 `100cqw`)。線寬寫成固定大值(20 萬 px)、列區 1,600 萬 px 高時
//      每塊磚的光柵時間比漸層還貴。
//   3. 「帶只當裁切窗、圖案放在位置不動的內層」沒有量得到的好處(重畫的磚數相同),所以用單純的結構(`<svg>` 直接鋪滿帶)。

/** 每一次重畫量到的捲動狀況(shellRef);最後一行可省的 = 還沒發生 */
interface ShellMoment {
  lastOffset: number | null; renderOffset: number | null; committedRenderOffset: number | null; committedRenderStart: number; lastRows: unknown; renderStart: number
  newFull: number; overscan: number; aheadDir: number; lead: number; trail: number; outrun: boolean; outran: number
  batch: boolean; batchRaf: number; speed: number; speedNext: number; rowMs: number; rowMsNext: number; paintedRows: number; busyMs: number; drivenAt: number; wheelAt: number; rollAt?: number; settle?: (() => void) | null
  full: Set<string>; fullNow: Set<string>; wide: number; seen: number; swapped?: boolean; left?: number
  wasScrolling: boolean; outrunNext: boolean; batchNext: boolean
  scrollCommit?: boolean; scrolling?: boolean; batchStop?: boolean; shown?: boolean; resized?: boolean; command?: unknown; syncHover?: (() => void) | null
}

/** 給檢查讀的捲動狀態(`data-shell-state`,只有開了除錯旗標才寫) */
const shellState = (S: { overscan: number; lead: number; trail: number; outrun: boolean; outrunNext: boolean; outran: number }) =>
  `overscan=${S.overscan} lead=${S.lead} trail=${S.trail} outrun=${S.outrunNext ? 1 : 0} outran=${S.outran + (S.outrunNext && !S.outrun ? 1 : 0)}`

/**
 * 2026-09-15 結案:user 回報:分支 hover 33ms、main 17ms(轉述)**不是程式碼造成的**。
 * 用 Long Animation Frames API 在他的機器上歸因(https://developer.chrome.com/docs/web-platform/long-animation-frames):
 *   分支(netlify.app)   20 秒 82 個長幀,script 5315ms,其中 5301ms 在 `FrameRequestCallback @thin-client-min.js`
 *   main(netlify.app)   同樣:7333ms 在 `thin-client-min.js`
 *   main(github.io)     893 幀全 17ms,0 個長幀,來源「無」
 * `thin-client-min.js` 不在我們的建置裡,是那台機器的網路/安全產品對 `*.netlify.app` 注入的遠端隔離 thin client
 *(逐幀 rAF + WebSocket 同步)。github.io 在白名單、本地渲染。三個組合的唯一變數是**網域**。
 * 因此兩天內為此做的實心色條畫法(`?skeleton=bars`)已拆除;漸層是唯一畫法(2026-12-19 起改成 SVG 虛線,
 * 為的是另一個症狀 —— 降速快捲時最前緣缺圖,見上方「為什麼從漸層換成虛線」)。留下的量測結論仍成立
 *(真頁面光柵漸層 46.06ms vs 實心 5.92ms、DOM 骨架換不到零空白),但它們解的不是這個症狀。
 * 教訓收進 M32 錨例 (h):**跨網域/跨主機的效能比較無效,先歸因(長幀 script 來源)再消融**。
 */
/**
 * 載入中(`loading`)、表格高度隨內容又沒分頁時,骨架畫幾列(BL-723;規則住 data-table.spec.md「十三、狀態處理職責邊界」)。
 * 10 = Fluent UI ShimmeredDetailsList `SHIMMER_INITIAL_ITEMS = 10`
 *(https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react/src/components/DetailsList/ShimmeredDetailsList.base.tsx)、
 * AG Grid 37 loading rows 預設 10 列(https://www.ag-grid.com/react-data-grid/loading-rows/)、`material-react-table` v3 預設每頁 10 筆時 10 列
 *(`Math.min(pageSize, 20)`,https://raw.githubusercontent.com/KevinVandy/material-react-table/v3/packages/material-react-table/src/hooks/useMRT_TableInstance.ts);
 * 有分頁 / 有高度上限時不用這個數(見 renderLaneBody 的 loadingHeight)。
 */
const LOADING_SKELETON_ROWS = 10

/**
 * 捲動時的骨架,資料欄的色條長短每 7 列一輪(2026-12-24)。每一列都一樣長時,一格滾輪剛好跳整數列、前後兩張就完全相同,
 * 關掉平滑捲動的人滾得快時看到的是畫面停住(證據檔 4-24)。固定樣式、不隨機:同一列同一欄每次都一樣長。
 * 7 = 質數,一格滾輪會跳的列數(3、5、10、12…)都對不上一輪;同一個面板裡相鄰的欄從不同的列開始。
 * 長的照舊(格內寬的 0.6),短的 0.4。表格類產品的骨架也是長短錯開而且固定:AG Grid 37 照列號算
 *(`75 + 25 * sin / cos(rowIndex)` %,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/cellRenderers/skeletonCellRenderer.ts)、
 * MUI X Data Grid 用固定種子的 40–80%(https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/components/cell/GridSkeletonCell.tsx)。
 * 載入中(`loading`)那一帶不錯開:它是停住的畫面,樣子照舊。弄壞會紅:data-table-scroll-cost.mjs S7「滾整數列時骨架看得出在動」。
 */
const SKELETON_CYCLE = 7
const SKELETON_SHORT_ROWS = [1, 4, 5]
const SKELETON_BAR_LONG = 0.6
const SKELETON_BAR_SHORT = 0.4
/** 一輪裡只畫 `rows`(由小到大)那幾列的虛線:實段 = 色條高 `bh`,空段補到下一個要畫的列。 */
const skeletonDash = (rows: number[], bh: number, top: number, pitch: number): React.CSSProperties => ({
  strokeDasharray: rows.map((r, i) => `${bh} ${((rows[i + 1] ?? rows[0] + SKELETON_CYCLE) - r) * pitch - bh}`).join(' '),
  strokeDashoffset: -(rows[0] * pitch + top),
})

type SkeletonLine = { x: number; style: React.CSSProperties }
type SkeletonGroup = { key: 'data-left' | 'data-right' | 'data-center' | 'system' | 'short-left' | 'short-right'; shift: React.CSSProperties | undefined; lines: SkeletonLine[] }
const unmountedSkeletonStyle = (
  cols: { id: string; getSize: () => number; columnDef?: { meta?: unknown } }[],
  resolvedWidths: Map<string, number>,
  pitch: number,
  /** 捲動時色條長短錯開;載入中每列一樣長 */
  varied: boolean,
): {
  divider: React.CSSProperties
  groups: SkeletonGroup[]
} => {
  // 列分隔線:少了它整片 bar 讀不出「這是一列一列」。用真列同一條 token。
  // 一條跟帶同寬的直線(帶是容器,`100cqw` = 帶寬;線放在正中),實段只有 1px、落在每一列的最後 1px。畫在最前面 = 墊在色條底下。
  const line = Math.max(0, pitch - 1)
  const divider: React.CSSProperties = { stroke: 'var(--divider)', strokeWidth: '100cqw', strokeDasharray: `1 ${line}`, strokeDashoffset: -line }
  const lines: Record<SkeletonGroup['key'], SkeletonLine[]> = { 'data-left': [], 'data-right': [], 'data-center': [], system: [], 'short-left': [], 'short-right': [] }
  let x = 0, nth = 0
  for (const c of cols) {
    const w = resolvedWidths.get(c.id) ?? c.getSize()
    const sys = isSystemColumn(c.id)
    const bh = sys ? 16 : 12
    const top = Math.max(0, Math.round((pitch - bh) / 2))
    // 每欄一條直線:畫在色條的水平中心、線寬 = 色條寬;實段 = 色條高,往下錯開 top 讓實段落在色條的位置。
    const bar: React.CSSProperties = { stroke: 'var(--muted)', strokeDasharray: `${bh} ${Math.max(0, pitch - bh)}`, strokeDashoffset: -top }
    // 色條寬 bw、照欄的對齊放(與表身格子同一份 resolveColumnAlign)。中心裡隨格內距變的那一段放在群組位移(下方 groups 的 shift),
    // 線自己的 x 只有 px:
    //   系統欄          bw = 16px                     中心 = x + 格內距 + 8          = (x + 8)       + 1 × 格內距
    //   資料欄 靠左     bw = (w − 2 × 格內距) × 0.6    中心 = x + 格內距 + bw / 2     = (x + w × 0.3) + 0.4 × 格內距
    //   資料欄 置右                                    中心 = x + w − 格內距 − bw / 2 = (x + w × 0.7) − 0.4 × 格內距
    //   資料欄 置中                                    中心 = x + w / 2(與格內距無關)
    if (sys) { lines.system.push({ x: x + 8, style: { ...bar, strokeWidth: '16px' } }); x += w; continue }
    const align = resolveColumnAlign(c.columnDef?.meta) ?? 'left'
    // 捲動時長短錯開:同一欄畫兩條線,各管自己那幾列(每一格照舊只有一根色條)。算式同上,0.6 換成那一條的比例 f:中心 = x + w × f / 2 + (1 − f) × 格內距
    const push = (f: number, dash: React.CSSProperties) => {
      const key: SkeletonGroup['key'] = f === SKELETON_BAR_SHORT && align !== 'center' ? `short-${align}` : `data-${align}`
      lines[key].push({ x: x + w * (align === 'right' ? 1 - f / 2 : align === 'center' ? 0.5 : f / 2), style: { ...bar, ...dash, strokeWidth: `calc((${w}px - 2 * var(--table-cell-px)) * ${f})` } })
    }
    if (!varied) push(SKELETON_BAR_LONG, {})
    else {
      const rowsOf = (short: boolean) => Array.from({ length: SKELETON_CYCLE }, (_, r) => r).filter((r) => SKELETON_SHORT_ROWS.includes((r + nth * 3) % SKELETON_CYCLE) === short)
      push(SKELETON_BAR_LONG, skeletonDash(rowsOf(false), bh, top, pitch))
      push(SKELETON_BAR_SHORT, skeletonDash(rowsOf(true), bh, top, pitch))
    }
    x += w; nth += 1
  }
  // 靠左與系統欄兩組恆畫、順序在前(與 2026-12-19 只有這兩組時的 DOM 相同:只有靠左欄的表一個元素都不變,
  // DataTable 逐像素基準閘比的是每個元素的位置與 class / style);置右 / 置中兩組只在有那種欄時才畫,接在後面。
  const all: [SkeletonGroup['key'], string][] = [
    ['data-left', 'calc(0.4 * var(--table-cell-px))'],
    ['system', 'var(--table-cell-px)'],
    ['data-right', 'calc(-0.4 * var(--table-cell-px))'],
    ['data-center', ''],
    ['short-left', `calc(${1 - SKELETON_BAR_SHORT} * var(--table-cell-px))`],
    ['short-right', `calc(${SKELETON_BAR_SHORT - 1} * var(--table-cell-px))`],
  ]
  return { divider, groups: all.flatMap(([key, by], i) => (i < 2 || lines[key].length ? [{ key, shift: by ? { transform: `translateX(${by})` } : undefined, lines: lines[key] }] : [])) }
}

// ── TruncatedText ── 2026-07-19:truncate+tooltip 引擎 + presentation 已抽成 SSOT primitive
// `patterns/element-anatomy/truncated-text`(`<TruncatedText>` 消費 `useTruncated` hook)。原 file-local
// shared RO(2026-04-22 D3 perf audit 的「全 DS 共用單一 RO」特性由 hook 承接)+ TruncateCell 已移除,
// 改用 `<TruncatedText tooltip={children} className={...}>`(display 預設 inline,保 cell baseline)。
// compound 欄位仍在 renderCellContent bypass(見下)—— 只 primitive string/number 走 TruncatedText。

// ── L4 Row Drag: SortableRowContext(v15 Path B;2026-07-14 JSDoc 對齊實作)──────
// 每 region(left / center / right)各 mount 一次 SortableRowProvider,依 role 分流(v15.4 split):
//   primary → SourceRowProvider(useDraggable;拖曳中才加掛 useDroppable)= 唯一 drag source;
//   mirror  → MirrorRowProvider(不掛 dnd-kit hook;2026-12-04 起連 useDroppable 也拿掉,理由見該元件),isDragging 由父層傳。
// 無 SortableContext / useSortable(v15.0 Path B 已砍,見檔頭 import 註解)。listeners 全走
// RowDragHandle Button(v15.6 button-only;row 本身不接 listeners)。primary = left region 若存在否則 center。
interface SortableRowCtxValue {
  setNodeRef: (el: HTMLElement | null) => void
  style: React.CSSProperties
  isDragging: boolean
  /** **v15.6 button-only drag**:
   *  整列拖 + ghost 跟 cursor 在 multi-instance same-id pinned column 場景互相矛盾——
   *  唯一 single-source-of-activation = visible RowDragHandle Button。
   *  Source DOM = primary row(`setNodeRef`),activator = button(`handleSetActivatorNodeRef`),
   *  listeners = button(`handleListeners`)。User 從哪個 region 都看見 portal'd button → 點下啟動。
   *  Row click 不觸發 drag(允許 row click → select / open detail 等別的 UX)。
   *  所以列本身不收 listeners / attributes,這裡也沒有那兩欄。 */
  /** RowDragHandle Button 用:接 setActivatorNodeRef → button rect 當 activator;
   *  primary 才提供(mirror 不需要,RowDragHandle 只在 primary region 渲染) */
  handleSetActivatorNodeRef?: (el: HTMLElement | null) => void
  handleListeners?: Record<string, unknown>
  handleAttributes?: Record<string, unknown>
}
const SortableRowCtx = React.createContext<SortableRowCtxValue | null>(null)
/**
 * 表格的浮層宿主(2026-11-27,PR #174 CI layout-body-edges):**放在表格外框之前**的零尺寸元素,收 dnd-kit 的讀屏節點
 * (HiddenText + LiveRegion,dnd-kit 預設就地接在 DndContext 子節點之後)與列拖曳把手 / 定位基準探針的 portal。
 * 修前這些節點接在表格外框**後面**,容器自判底距(tokens/layoutSpace/layoutSpace.css `:nth-last-child(1 of …)`)看到的最後一個子元素
 * 變成它們、不是有框的表格 → 底距從 loose 變 48(DialogBody 裡 enableRowDrag 的表格實測 48,應 16 / 24);
 * 規格「容器看最後一個佔版面的子孫」(layoutSpace.spec.md),這些節點都不佔版面。放在前面同 liveRegions 的理由(下方 return 註解)。
 */
const DataTableOverlayHostCtx = React.createContext<HTMLElement | null>(null)

/** Per-region per-row drag wrapper(v15.4 architectural split)。
 *  同 row.id 在 left/center/right 三 region 各 mount 一次,但 hook mount tree 完全分離:
 *  primary → SourceRowProvider(useDraggable;拖曳中才加掛 useDroppable);mirror → MirrorRowProvider
 *  (不掛 dnd-kit hook,isDragging 由父層傳)。activator / listeners 只給
 *  primary 的 RowDragHandle Button(v15.6 button-only);mirror 不提供避免雙觸發。 */
function SortableRowProvider(props: {
  id: string
  disabled?: boolean
  role: 'primary' | 'mirror'
  /** mirror 列用:這一列是否正在被拖(父層 activeDragId === id)。不讓 mirror 列訂閱整個 dnd PublicContext(Codex R6 2026-09-08)。 */
  isDragging?: boolean
  /** primary 列用:此刻有沒有一列正在被拖(父層 activeDragId != null)。只有這時才登記成落點,見 RowDropTarget。 */
  dragActive?: boolean
  children: (ctx: SortableRowCtxValue) => React.ReactNode
}) {
  // **v15.4 final architectural split**:multi-instance same-id 是 dnd-kit anti-pattern。
  // 必須完全分離 component 讓 hook mount tree 不衝突:
  //   - primary 走 SourceRowProvider(useDraggable;拖曳中才加掛 useDroppable,見 RowDropTarget)— 唯一 source
  //   - mirror 走 MirrorRowProvider(不掛 dnd-kit hook)— 不當 drag source,也不註冊 droppable
  //     (落點照指標底下的列找 id、拿 center 那份 droppable;同 id 的 droppable 註冊兩份會讓自動捲動找錯容器,2026-12-04)
  // 之前 v15.2/15.3 同 component 内 conditional setNodeRef/disabled 仍讓 mirror instance 進入
  // dnd-kit context store,導致 last-mount-wins 把 activator 取成 mirror region row → ghost
  // 起點偏離 cursor。Split 後 dnd-kit 只看到 primary instance,問題消滅。
  return props.role === 'primary' ? <SourceRowProvider {...props} /> : <MirrorRowProvider {...props} />
}

const ROW_DND_DATA = { type: 'row' } as const
/**
 * 把一列登記成 dnd-kit 的落點 —— **只在有一趟列拖曳時掛**(2026-12-23,真滑鼠滾輪的卡頓根因之一)。
 * dnd-kit 的 `useDroppable` 掛上 / 卸下各 dispatch 一次,DndContext 就整個重跑、`PublicContext` 換身分;React 18 換一個 context 的值會把
 * Provider 底下**每一個**節點走一遍找誰在讀。虛擬捲動每一幀都有列掛上卸下 → 沒有人在拖,每一幀也把整張表(兩三萬個節點)走兩遍。
 * 落點只有拖曳中才讀(rowDropCollisionDetection、dnd-kit 自動捲動找容器、鍵盤座標),所以拖起時才一起登記、放開就卸下。
 */
function RowDropTarget({ id, disabled, nodeRef, attachRef }: {
  id: string
  disabled?: boolean
  nodeRef: React.RefObject<HTMLElement | null>
  attachRef: React.MutableRefObject<((el: HTMLElement | null) => void) | null>
}) {
  const { setNodeRef } = useDroppable({ id, disabled, data: ROW_DND_DATA })
  useLayoutEffect(() => {
    attachRef.current = setNodeRef
    setNodeRef(nodeRef.current)
    return () => { attachRef.current = null; setNodeRef(null) }
  }, [attachRef, nodeRef, setNodeRef])
  return null
}

function SourceRowProvider({
  id,
  disabled,
  dragActive = false,
  children,
}: {
  id: string
  disabled?: boolean
  dragActive?: boolean
  children: (ctx: SortableRowCtxValue) => React.ReactNode
}) {
  // **v15.6 button-only drag**:setActivatorNodeRef 不接 row,改由 RowDragHandle Button 接(via ctx)。
  // setNodeRef = primary row(source DOM,ghost 抓這個);落點(RowDropTarget)登記的也是同一個節點。
  // setNodeRef 先解構再呼叫:dnd-kit 的 setNodeRef 是 `useCallback(…, [])` 的穩定函式、不讀 this,但 useDraggable
  // 每次 render 都回新物件。寫成 `draggable.setNodeRef(el)` 會被 exhaustive-deps 視為「方法呼叫依賴接收者」而要求列整個 draggable,
  // 列了 setRefs 就每 render 換身分 → React 每 render 先用 null 再用元素呼叫 ref → dnd-kit 每次都重登記節點。
  const { setNodeRef: setDraggableNodeRef, setActivatorNodeRef, isDragging, attributes, listeners } = useDraggable({ id, disabled, data: ROW_DND_DATA })
  const rowNodeRef = React.useRef<HTMLElement | null>(null)
  const attachDropTargetRef = React.useRef<((el: HTMLElement | null) => void) | null>(null)
  const setRefs = React.useCallback((el: HTMLElement | null) => {
    rowNodeRef.current = el
    setDraggableNodeRef(el)
    attachDropTargetRef.current?.(el)
  }, [setDraggableNodeRef])
  // a11y(2026-05-07 v15.10 codex P1 fix):button-only drag mode 下,row 本身不該成為
  // keyboard tab stop。dnd-kit `useDraggable.attributes` 含 `role="button" tabIndex=0
  // aria-roledescription="..."` 全給 activator 用,套到 row div 會讓每筆 row tabbable
  // (large table 累積上百 inert focus stops,grid navigation 體驗壞)。
  // **拆分**:rowAttributes 留空(row 是 passive container)/ handleAttributes 全給
  // RowDragHandle Button(它是真 activator,Button 自帶 role/tabIndex 完全相容)。
  const handleAttrs = attributes as unknown as Record<string, unknown>
  // 2026-07-05 D3 perf fix:ctxValue useMemo — 原每 render 新 object,RowDragHandle 的
  // useLayoutEffect deps [rowEl, ctx] 在每次 DataTableInner render 都 teardown/重掛
  // MutationObserver + window scroll/resize listener(×每個 visible primary row)。
  // memo 後 identity 只在 drag 相關值真變(isDragging 等)時才換。
  const ctxValue: SortableRowCtxValue = React.useMemo(() => ({
    setNodeRef: setRefs,
    style: dragSourceStyle(isDragging),
    isDragging,
    // Button activator + listener:portal'd RowDragHandle Button 走這條 ctx,
    // user 從任何 region 看見 button → 點下啟動 drag,activator rect = button DOM(24×24),
    // ghost 起點 = button 位置(table outer 左 12px),cursor 在 ghost 左前段(自然視覺)。
    handleSetActivatorNodeRef: setActivatorNodeRef,
    handleListeners: listeners as unknown as Record<string, unknown> | undefined,
    handleAttributes: handleAttrs,
  }), [setRefs, isDragging, setActivatorNodeRef, listeners, handleAttrs])
  // 2026-09-08(捲動卡頓根因,fiber 歸因實測;Codex R7 校正鏈的歸屬):useDraggable / useDroppable 整個消費
  // dnd-kit 的 InternalContext(無 selector),InternalContext 的 memo deps 含 activators;activators 隨 sensors
  // 換身分(見 `dndSensorOptions` 的註解)→ 27 個舊列的 Provider 全部重繪;render-prop `children(ctxValue)` 每次
  // 重呼叫就重產整列元素,上游的列元素快取在這裡被抵銷(每步舊列裡 2754 個元件重繪)。列掛卸造成的 droppable
  // 集合換身分是另一條鏈(PublicContext),舊版 MirrorRowProvider 用 useDndContext 訂閱它,已改由父層傳 boolean。
  // children 函式(來自快取元素,身分穩定)與 ctxValue(已 memo)沒變就不重產。閘:`scripts/gates/browser/data-table-scroll-cost.mjs` R4。
  const content = React.useMemo(() => children(ctxValue), [children, ctxValue])
  return (
    <SortableRowCtx.Provider value={ctxValue}>
      {content}
      {dragActive && <RowDropTarget id={id} disabled={disabled} nodeRef={rowNodeRef} attachRef={attachDropTargetRef} />}
    </SortableRowCtx.Provider>
  )
}

// mirror 列不向 dnd-kit 註冊任何節點,ref 收不收都一樣;模組層一份、身分穩定(ctxValue 的 memo 不因它失效)
const mirrorRowNodeRef = () => {}

function MirrorRowProvider({
  isDragging = false,
  children,
}: {
  isDragging?: boolean
  children: (ctx: SortableRowCtxValue) => React.ReactNode
}) {
  // Mirror region(left / right pinned)**不掛任何 dnd-kit hook**:不當拖曳來源,也不註冊成 droppable。
  // 2026-12-04(BL-084):原本 mirror 掛 `useDroppable`(同一個 id)。dnd-kit 的 droppable 表以 id 為鍵、後掛的蓋掉先掛的,
  // 於是「指標底下那一列」的節點變成釘選區那一份;dnd-kit 拿 over 節點的可捲動祖先決定自動捲動誰,釘選面板 overflow hidden →
  // 拖曳中停在表身頂邊不會往上捲(實測「列拖曳重排」補上自動 ⋯ 欄後:捲到 2000 拖起一列、指標停在頂邊 3 秒,scrollTop 一直 2028;
  // 同一則範例在沒有釘選區的修前 build 1.5 秒捲到 0)。
  // 這跟 v15.4 拆 Source / Mirror 的理由同一條(同 id 多份實例是 dnd-kit 反模式),那次只拆了 draggable。
  // 落點不需要 mirror 的 droppable:rowDropCollisionDetection 用 elementsFromPoint 找指標底下的列(釘選區的列也算)、
  // 再用列的 id 去 droppable 表拿 center 那一份。閘:scripts/gates/browser/data-table-invariants.mjs G2(列拖曳重排 story 有自動 ⋯ 欄 = 右側釘選區)。
  // RowDragHandle Button 只在 primary region 渲染(per `showDragHandle = ... && isPrimaryRegion`),
  // mirror 沒有把手,也就沒有人讀 SortableRowCtx → 不包 Provider,ctxValue 只交給 children 畫列。
  // **v15.8 Bug 3 fix**(對齊 user:source 沒一整條都有 disabled opacity(轉述)):
  //   mirror region drag 期間需跟 primary 同步顯 opacity-disabled,讓 source row 跨三 region
  //   視覺一致(SKU 釘選欄 + center + Updated 釘選欄整列半透明)。isDragging 由父層傳(見下)。
  // 2026-09-08(Codex R6):原本 `useDndContext().active?.id === id` 讓每一列 mirror 訂閱整個 PublicContext ——
  // 虛擬捲動每步都有列掛卸 → droppable 集合變動 → context 換身分 → 69 個 mirror 列全部重繪。改由父層傳 boolean。
  // 2026-07-05 D3 perf fix:ctxValue useMemo(同 SourceRowProvider — 消掉 RowDragHandle
  // effect 的每 render observer/listener churn;mirror 雖不渲 handle,identity 穩定仍省下游 diff)
  const ctxValue: SortableRowCtxValue = React.useMemo(() => ({
    setNodeRef: mirrorRowNodeRef,
    style: dragSourceStyle(isDragging),
    isDragging,
  }), [isDragging])
  // 2026-09-08(捲動卡頓根因,fiber 歸因實測;Codex R7 校正鏈的歸屬):useDraggable / useDroppable 整個消費
  // dnd-kit 的 InternalContext(無 selector),InternalContext 的 memo deps 含 activators;activators 隨 sensors
  // 換身分(見 `dndSensorOptions` 的註解)→ 27 個舊列的 Provider 全部重繪;render-prop `children(ctxValue)` 每次
  // 重呼叫就重產整列元素,上游的列元素快取在這裡被抵銷(每步舊列裡 2754 個元件重繪)。列掛卸造成的 droppable
  // 集合換身分是另一條鏈(PublicContext),舊版 MirrorRowProvider 用 useDndContext 訂閱它,已改由父層傳 boolean。
  // children 函式(來自快取元素,身分穩定)與 ctxValue(已 memo)沒變就不重產。閘:`scripts/gates/browser/data-table-scroll-cost.mjs` R4。
  return React.useMemo(() => children(ctxValue), [children, ctxValue])
}

/** DraggableHeaderCell — wrap header cell 跟 dnd-kit useDraggable + useDroppable 接軌
 *  (2026-05-06 v14.2;v15.0 Path B 改分離 hooks,無 SortableContext)。
 *
 *  Why wrap-not-rewrite:`headerCellEl` 既有邏輯複雜(sort / resize / select column / right region 等),
 *  改 inline useDraggable/useDroppable 入侵性高。本 wrapper cloneElement 注入 ref / style / listeners → 既有 render
 *  保持 untouched,單一職責 = 加 drag affordance。
 *
 *  Behavior:
 *    - useDraggable + useDroppable 永遠 call(Rules of Hooks)— `disabled=true` 時不啟動 listeners
 *    - `data: { type: 'column', columnId }` 餵 dnd-kit handleDragStart / handleDragEnd 區分 row/column drag
 *    - 注入 ref(setNodeRef)+ transform style + transition + opacity(drag 時 source invisible,DragOverlay 顯 ghost)
 *    - draggable 時注入 attributes + listeners + cursor:grab / `data-column-id` (DragOverlay snapshot 用)
 *    - locked column / system column → disabled,無 grab cursor / 不啟動 drag
 *
 *  對齊 TanStack Column DnD canonical(<https://tanstack.com/table/latest/docs/framework/react/examples/column-dnd>) */
function DraggableHeaderCell({
  id,
  disabled,
  isLocked,
  dropIndicatorSide,
  carries,
  children,
}: {
  id: string
  disabled: boolean
  isLocked: boolean
  /** 藍線落點指示(2026-05-06 v14.4):'before' = 左邊緣藍線 / 'after' = 右邊緣藍線 / null = 無 */
  dropIndicatorSide: 'before' | 'after' | null
  /** 拖這一格時一起走的格(群組標題:底下的欄名)—— 一起變淡 */
  carries?: string[]
  children: React.ReactElement
}) {
  // **v15.0 Path B refactor**(對齊 TreeView SSOT):分離 useDraggable + useDroppable,不 auto-shift
  const dnd = { id, disabled, data: { type: 'column', columnId: id, carries } }
  const draggable = useDraggable(dnd)
  const droppable = useDroppable(dnd)
  // setNodeRef 先解構再呼叫(同 SourceRowProvider 的理由:穩定函式,但接收者物件每 render 都新)。
  const { setNodeRef: setDraggableNodeRef } = draggable
  const { setNodeRef: setDroppableNodeRef } = droppable
  const setRefs = React.useCallback((el: HTMLElement | null) => {
    setDraggableNodeRef(el)
    setDroppableNodeRef(el)
  }, [setDraggableNodeRef, setDroppableNodeRef])
  const isDragging = draggable.isDragging || (draggable.active?.data.current?.carries as string[] | undefined)?.includes(id) === true
  // cloneElement 注入 — 不額外加 wrapper div(避免破壞 flex / column width 計算)
  const childProps = (children as React.ReactElement<{ style?: React.CSSProperties; className?: string; role?: string }>).props
  // useDraggable.attributes 含 `role="button"` + `tabIndex` 等 — 全部 spread 會蓋掉 header 原 `role="columnheader"`
  // (a11y 必保 columnheader 語意)。strip role + 保留 aria-* / tabIndex / aria-roledescription:
  const { role: _draggableRole, ...draggableAttrs } = draggable.attributes as unknown as Record<string, unknown>
  // Drop indicator(SSOT 對齊 TreeView):2px primary line via pseudo-element
  const indicatorClass = dropIndicatorSide === 'before'
    ? dropIndicatorColumn.pseudoBefore
    : dropIndicatorSide === 'after'
    ? dropIndicatorColumn.pseudoAfter
    : ''
  // dnd-kit KeyboardSensor 的 activator = listeners.onKeyDown,掛在整個 header cell 上(column
  // 無獨立 activator node,不像 row drag 的 button-only handle)。巢狀互動 descendant(more-menu
  // 按鈕 / resize separator / 排序 chevron)的 Enter/Space 冒泡到此 → dnd-kit preventDefault 啟動
  // 欄位拖曳,吃掉按鈕原生啟動。包一層 guard:事件來自互動 descendant(非 header cell 本身)時
  // 交回原生,不啟動拖曳。對齊 dnd-kit「activator node 排除互動 descendant」idiom。
  const rawListeners = draggable.listeners as Record<string, ((e: React.SyntheticEvent) => void) | undefined> | undefined
  const guardedListeners: Record<string, unknown> | undefined = rawListeners
    ? {
        ...rawListeners,
        onKeyDown: (e: React.KeyboardEvent) => {
          const target = e.target as HTMLElement
          if (
            target !== e.currentTarget &&
            target.closest('button, a, input, select, textarea, [role="menuitem"], [role="separator"]')
          ) {
            return
          }
          rawListeners.onKeyDown?.(e)
        },
      }
    : rawListeners
  return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
    ref: setRefs,
    style: { ...childProps.style, ...dragSourceStyle(isDragging) },
    'data-column-id': id,
    'data-column-locked': isLocked || undefined,
    ...(!disabled && { ...forwardDragActivatorAttributes(draggableAttrs), ...guardedListeners }),
    // 2026-05-06 v14.9 cursor canonical:
    // **idle hover NOT 顯 cursor-grab** — header click 觸發 sort,grab cursor 會誤導使用者以為點下去就是拖曳;
    // **drag activation 後**(isDragging=true,過 8px activationConstraint)才顯 cursor-grabbing。
    // user 點 = sort / 長壓 = drag,兩語意分開不互踩。
    // 焦點框往內(2026-10-21,r1b DT-02):可拖的欄頭本身是 Tab 停靠點(dnd-kit attributes 帶 tabIndex=0,鍵盤 Space 提起重排),
    // 它撐滿表頭列的高、左右貼著鄰欄 —— 四周淨空 0,外描邊被表頭面板裁到只剩左右兩邊(最後一欄只剩左邊)。
    // focus-canonical.md「問題二」:被聚焦元素四邊最小淨空 < 4px 才往內,撐滿容器的列(tab / 選單項)屬此類 —— 這裡的障礙
    //(鄰欄、表頭列上下緣)是設計上真的存在的,不是 bug 造出來的(對照 DT-01 連結格:截斷 wrapper 是 bug → 修 wrapper、往外)。
    // 排序區(裡面那顆 role=button)上下左右有 7–12px,維持往外(見 headerCellEl 排序區 className 註解)。
    className: cn(childProps.className, !disabled && 'focus-visible:focus-ring-inset', isDragging && dragActiveCursor, indicatorClass),
  })
}

/** Row drag handle — Portal-rendered, position:fixed 真正水平置中於 table outer border line。
 *
 *  v15.6 button-only drag(推翻 v15.2「整列接 listeners」,2026-07-14 JSDoc 對齊):Button =
 *  唯一 activator,接 handleSetActivatorNodeRef + handleListeners(SourceRowProvider ctx);
 *  row div 不接 listeners,row click 保留給 select / open detail 等 UX。
 *
 *  Why Portal + position:fixed(2026-05-05 v4):
 *    DataTable 結構含三層 overflow-hidden(outer wrapper / leftBody / row),用 absolute + translate-x:-50%
 *    凸出 row 左 border 會被三層任一裁切。position:fixed escape 所有 ancestor overflow constraint。
 *
 *  - 不佔 column 空間;hover-revealed 透過 row.dataset.hovered MutationObserver 觸發
 *  - Button variant="tertiary" iconOnly size="xs"(24px chip)
 *  - 任何 row drag 進行時(activeDragId != null)整體隱藏 — 對齊 user directive:
 *    drag 期間「INDICATOR + GHOST」就夠了,所有 row 不顯 hover bg / drag button */
// code-quality-allow: long-function — Portal escape + cross-region hover delegation + MutationObserver + scroll-tracking 4 mechanism 結合在 RowDragHandle 內;每 mechanism 獨立 hook 會破壞 row context coupling

/**
 * 把 dnd-kit 的**鍵盤啟動器**從列拖曳把手上拿掉。
 *
 * 2026-09-06 實測:列的鍵盤拖曳 Space 會啟動(落點線出現),但按方向鍵後落點線消失、
 * 放下後順序完全不變 —— 看起來有鍵盤路徑、實際不能完成重排,比沒有更糟(a11y 稽核會判定「已支援」)。
 * 根因:`DndContext` 只有一組 sensors(欄與列共用),而 dnd-kit 的鍵盤座標自 activator 矩形起算;
 * 欄位的 activator 是 header cell、落在其他 header 矩形內故解得出 `over`(**實測欄位鍵盤重排可用,
 * 因此 sensor 不能移除**),列的 activator 是貼表格左緣的 fixed 浮層把手、不在任何列矩形內。
 * 所以只拆列這條假路徑:不 spread 鍵盤啟動用的 `onKeyDown`。
 * 單指標替代路徑 = 列 ⋯ 選單的「上移 / 下移 / 移到…」(2026-12-04 BL-084 + BL-029,`data-table.spec.md`
 * Row drag「點得到的替代路徑」);不做鍵盤拾起與縮排快捷鍵(同段理由)。
 */
function stripKeyboardActivator(listeners: Record<string, unknown> | undefined) {
  const { onKeyDown: _onKeyDown, ...rest } = listeners ?? {}
  return rest
}

/**
 * 列把手的捲動閂鎖(2026-09-10;user:「jira 在捲動 table 的時候會把 drag button 藏起來直到滑鼠再次滑到其他 table row」)。
 *
 * 任何捲動(表格 body、釘選面板、頁面)一發生,正在畫的列把手**立即**隱藏(不淡出、不跟列走),直到指標**真的移動**
 * (座標改變)才依 hover 重新顯示。Chromium 在捲動後會用**同一座標**補發 mouseover / mousemove(實測 scroll 事件前 1–2ms
 * 就把 data-hovered 換到指標底下的新列),那不算移動 —— 否則把手會在 user 沒有任何意圖下換列(實測 row 3 → row 6),
 * 舊把手還會半裁地掛在表頭線下淡出(殘影)。
 * 所以浮層把手不在捲動中追著列跑。
 *
 * 模組層一份:同一時間畫面上只有一顆把手在管,多表時捲任一張都藏、下一次真實移動就恢復;座標追蹤是 document 上一個
 * listener(ref-count),訂閱者只有渲染過把手的實例(有 pos),不會為 200 列各掛一個。
 */
/**
 * 最後已知的指標座標(模組層一份)。`rowDragScrollLatch` 也在追同一件事,但它只在有列把手時才掛
 * listener(ref-count);hover 同步需要在**沒有列拖曳**的表格上也成立,所以另開一個一樣輕的追蹤器:
 * 一個 window listener、只寫兩個數字,由第一張啟用 hover 的表格掛上、最後一張卸載時移除。
 */
/** 交還焦點時不捲動 */
const NO_SCROLL = { preventScroll: true }
/** ref 回呼:節點換掉或拿掉時,先收掉上一次掛的 */
function bindEach(attach: (el: HTMLElement | null) => (() => void) | undefined) {
  let off: (() => void) | undefined
  return (el: HTMLElement | null) => {
    off?.()
    off = undefined
    off = attach(el)
  }
}
const rowPointerPos = { x: NaN, y: NaN, tracked: 0, off: () => {} }
/** `mouseout` 沒有下一個元素 = 滑鼠離開視窗:忘掉位置。留著的話,慣性還在捲時會把那個位置的列又標亮,滑鼠回來才會熄 */
const onRowPointerMove = (e: PointerEvent | MouseEvent) => { rowPointerPos.x = e.type === 'mouseout' && !e.relatedTarget ? NaN : e.clientX; rowPointerPos.y = e.clientY }
function trackRowPointer() {
  if (rowPointerPos.tracked++ === 0) rowPointerPos.off = listen(window, 'pointermove mousemove mouseout', onRowPointerMove)
  return () => { if (--rowPointerPos.tracked === 0) rowPointerPos.off() }
}

const rowDragScrollLatch = {
  active: false,
  lastX: NaN,
  lastY: NaN,
  subscribers: new Set<(engaged: boolean) => void>(),
  tracked: 0,
  off: () => {},
  onPointer(e: PointerEvent | MouseEvent) {
    const L = rowDragScrollLatch
    const moved = e.clientX !== L.lastX || e.clientY !== L.lastY
    L.lastX = e.clientX
    L.lastY = e.clientY
    if (L.active && moved) {
      L.active = false
      // 先補跑閂上期間被延後的量測,訂閱者才拿得到當下的位置。
      L.runDeferred()
      L.subscribers.forEach((cb) => cb(false))
    }
  },
  /** 捲動發生:閂上並通知(已閂上就不動)。基準就是最後一個座標:閂著時座標一變就放開,兩者不會不同。 */
  engage() {
    const L = rowDragScrollLatch
    if (L.active) return
    L.active = true
    L.subscribers.forEach((cb) => cb(true))
  },
  /** 座標追蹤(每個 primary 列掛載時 ref-count 一次;listener 只有一個)。 */
  track() {
    const L = rowDragScrollLatch
    if (L.tracked++ === 0) L.off = listen(window, 'pointermove mousemove', L.onPointer)
    return () => {
      if (--L.tracked === 0) {
        L.off()
        // 等這一次重畫做完再看是不是真的沒有列了:一次捲很多時整批列換掉,舊列先全部卸下、新列才掛上,當場清掉閂鎖,新的一列就會冒出把手
        queueMicrotask(() => { if (!L.tracked) L.active = false })
      }
    }
  },
  subscribe(cb: (engaged: boolean) => void) {
    rowDragScrollLatch.subscribers.add(cb)
    return () => { rowDragScrollLatch.subscribers.delete(cb) }
  },
  /**
   * 閂上期間被延後的位置量測(2026-09-10)。
   *
   * 閂上 = 把手一定是隱藏的,這時算它的位置沒有任何人看得到。但 hover 代理會在捲動中不停把
   * `data-hovered` 換到指標底下的新列,每換一次就跑一次 `update()` —— 實測一次 40 步的滾輪手勢
   * 有 243 次 `getBoundingClientRect` + 81 次 `clientHeight` 出自這裡(佔全表捲動幾何讀取的 11%),
   * 全部都算在隱藏的東西上。
   *
   * **延後而不是跳過**:跳過會留下「指標停在同一列不動、閂鎖放開後 `data-hovered` 沒再變 →
   * 沒有任何事件重新量 → 把手回不來」的洞。延後則保證放開的那一刻補量,行為與原本完全相同。
   */
  /** 閂上期間被延後的位置量測:key 是量測本身,value 回答「這一筆還需要補嗎」。 */
  deferred: new Map<() => void, () => boolean>(),
  /**
   * 閂鎖放開時補量。**只補「指標現在真的停在上面」的那一列**。
   *
   * 第一版把整批累積的更新一次全部跑完、沒有任何節制 —— 而觸發點正是「捲完之後使用者第一次移動滑鼠」。
   * 一次捲動會經過上百列,每列都排一次更新,放手那一刻就變成一個上百列 × (4 次 getBoundingClientRect + 兩個
   * React state 更新) 的單一任務:CI 的 2 vCPU runner 實測主執行緒最長任務 66ms → **661ms**、呈現幀距
   * 最大 220ms → 861ms,使用者的感受就是「捲完之後 hover 要等很久才有反應」(user 2026-09-11 回報)。
   *
   * 正解不是切片,是**根本不用補那麼多**:把手同時只會畫一顆,其餘幾百列的位置沒有人看,補了也立刻作廢。
   * 需要補的只有兩種列:(a) 指標現在真的停在上面的(要把把手畫到正確位置);
   * (b) **現在有畫出把手、但已經不是 hover 中的**(要把它藏起來)—— 漏掉這種會讓舊把手停在原地不消失
   * (`data-table-handle-clip-invariant` 的 P1b / P3a / P3b 會紅)。兩種加起來至多一兩列,其餘直接丟掉,
   * 它們下次被 hover 時本來就會重新量。
   */
  runDeferred() {
    const L = rowDragScrollLatch, pending = [...L.deferred]
    L.deferred.clear()
    pending.forEach(([run, needed]) => needed() && run())
  },
}

// 「這一列在被浮層擋住的樹裡」:並存浮層的原生 inert,或模態對話框的 aria-hidden(理由見 RowDragHandle 的 hostBlocked)。
// test-data-table-invariants.mjs ㉘ (h) 在建置複本裡把它改回只認 inert,證明閘 T8 會紅。
const BLOCKED_TREE_SELECTOR = '[inert],[aria-hidden="true"]'

/**
 * 緊接在某個元素後面、什麼都不畫:那個元素掛上時跑 `start`,拿掉時跑它回傳的收尾。不能放在裡面:那時外層的 ref 還沒接上。
 * 給「要盯著一個會晚出現、會整個換掉的元素」用:寫在表格自己的 effect 裡,掛載那一刻元素還不在就結束了,換成新的也沒有人再跑一次(BL-1343)。
 */
function WhileMounted({ start }: { start: () => void | (() => void) }) {
  // 比表格自己的 layout effect 早跑:監看先接上,打開時量的那一趟就登記進去,不必再量一趟(BL-1418)
  useLayoutEffect(start, [start])
  return null
}

/** 放在拖影裡、什麼都不畫:拖影真的離開頁面之後叫一次 `onExit`。dnd-kit 在拖曳結束後還會多留拖影一拍,拖曳結束那一刻問指標底下是誰,答案還是拖影。 */
function DragGhostExit({ onExit }: { onExit: () => void }) {
  React.useEffect(() => onExit, [onExit])
  return null
}

// `hoverRowIndex` = 所屬列的 `data-row-index` 值,寫到把手的專用屬性 `data-hover-row-index` 上,
// 讓表格層的 hover 代理把「指標在把手上」算成「指標還在這一列」(巢狀 hover;理由見 enterLeaveHandlers 的 rowIndexAt 註解)。
// 由父層直接傳,不在 render 裡讀 `rowEl.dataset.rowIndex`:render 時 DOM 還是上一輪的值,列換索引(排序 / 虛擬捲動)會差一拍。
// disabled = 排序中(整張表);disabledReason = 產品說這一列不能搬(getRowCanDrag 回 false;BL-316)的原因 —— 有它就停用,
// 讀屏名與 Tooltip 都念它(這一列本身不能搬,清除排序也不會變成能搬,所以蓋過排序那一句)
function RowDragHandle({ disabled, disabledReason, anyDragActive, hoverRowIndex, labels }: { disabled: boolean; disabledReason?: string; anyDragActive: boolean; hoverRowIndex: number; labels: DataTableLabels }) {
  const ctx = React.useContext(SortableRowCtx)! // 把手只畫在中間區的列(renderRowFresh showDragHandle),外面一定有 SourceRowProvider
  const overlayHost = React.useContext(DataTableOverlayHostCtx)
  const [rowEl, setRowEl] = React.useState<HTMLDivElement | null>(null)
  const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null)
  // fits = 24px 把手整顆落在所屬 body 面板的可視帶(client box,不含水平捲軸)內;放不下就不顯示(見 update())。座標只記在 positionRef(排 pos 之前一定先寫好)
  const [pos, setPos] = React.useState<{ rowHovered: boolean; fits: boolean } | null>(null)
  // Portal 逃逸 row DOM → cursor 移到 button 上時 row mouseleave → button hide → cycle flicker(2026-05-05)。
  // Fix:button 自帶 hover state,visibility = rowHovered || buttonHovered || isDragging。
  const [buttonHovered, setButtonHovered] = React.useState(false)
  // 表格被浮層擋住時收起(BL-099,2026-12-01;2026-12-04 BL-084 補上模態對話框):觸控點列之後沒有 pointerleave,列的滑過狀態留著;
  // 把手若照舊畫出來,就是一顆點不到的按鈕。頁面擋住表格所在的樹有兩種寫法、同一個目的(lib/overlay-coexistence.ts 檔頭):
  //   - 並存對話框 / AI agent 浮層:宿主以外的樹設原生 `inert`(inertOutside);
  //   - 一般模態對話框(Radix modal 的 hideOthers):設 `aria-hidden="true"`。
  // 修前只認 inert(M37:拿其中一種寫法代替「被擋住」本身)→ 觸控點列後開模態對話框,把手畫在遮罩下面、點不到
  // (BL-084 實測:hasTouch 點列 → 程式開「移到…」,列在 aria-hidden 的樹裡、不在 inert 的樹裡,把手 opacity 1;閘 T8)。
  // 只在把手可能畫出來時才觀察(屬性設在祖先上,列本身收不到事件 → 觀察整頁這兩個屬性的變化,問的是「這一列在不在被擋住的樹裡」本身)。
  const [hostBlocked, setHostBlocked] = React.useState(false)
  const mayShow = pos != null && (pos.rowHovered || buttonHovered)
  React.useEffect(() => {
    if (!rowEl || !mayShow) { setHostBlocked(false); return }
    const check = () => setHostBlocked(rowEl.closest(BLOCKED_TREE_SELECTOR) != null)
    check()
    const observer = new MutationObserver(check)
    observer.observe(document.body, { attributeFilter: ['inert', 'aria-hidden'], subtree: true })
    return () => observer.disconnect()
  }, [rowEl, mayShow])
  const handleRef = React.useRef<HTMLButtonElement | null>(null)
  // positionRef 存**視窗座標**(fits 的可視帶判定用);寫進把手 style 的是換算到 fixed 定位基準的座標(syncHandlePosition 與 render 的 styleAt,同一份 toLocal)。
  const positionRef = React.useRef<{ top: number; left: number; fits: boolean } | null>(null)
  // fixed 把手此刻真正的定位基準(2026-11-26,workspace F 組 F3):表格祖先帶 transform / translate / filter(DS Dialog 的進場動畫、
  // AppShell portalContainer 舞台)時,fixed 不再以視窗為基準,視窗座標直接寫進 style 會多偏出那個祖先的原點(實測 +256 / +30)。
  // 量跟把手放在同一個 portal 目標的常駐零尺寸探針反推(lib/fixed-layer-origin.ts originFromProbe,不列舉會產生基準的屬性 —— M37);
  // **不量把手本身**:把手自己的位移(量具注入的偏移、誤套的 translate)會被當成基準扣掉、從此量不出來(2026-11-26 規格核對抓到)。
  // 沒有這類祖先時 = VIEWPORT_ORIGIN,座標逐字不變。
  const originRef = React.useRef<FixedLayerOrigin>(VIEWPORT_ORIGIN)
  const probeRef = React.useRef<HTMLSpanElement | null>(null)
  const updateRef = React.useRef<(() => void) | null>(null)
  const [, forceRender] = React.useReducer((n: number) => n + 1, 0)
  const setActivatorNodeRef = ctx.handleSetActivatorNodeRef
  const handleRefCallback = React.useCallback((node: HTMLButtonElement | null) => {
    handleRef.current = node
    // 停用的把手(排序中 / 這一列不能搬)不當拖曳的啟動點
    if (!disabled && disabledReason === undefined) setActivatorNodeRef?.(node)
  }, [disabled, disabledReason, setActivatorNodeRef])
  const syncHandlePosition = React.useCallback(() => {
    const handle = handleRef.current
    const position = positionRef.current
    if (!handle || !position) return
    // React inline style(下方 render)與這裡寫同一份換算(toLocal),否則下一次 render 會把修正蓋回去
    const local = toLocal(originRef.current, position.left, position.top)
    handle.style.top = `${local.top}px`
    handle.style.left = `${local.left}px`
  }, [])
  /** 量探針、反推定位基準(在**寫新座標之前**讀:版面乾淨,不多一次強制排版)。探針還沒掛上(第一次 update)就沿用目前的值。 */
  const measureHandleOrigin = React.useCallback(() => {
    if (probeRef.current) originRef.current = originFromProbe(probeRef.current)
  }, [])
  // 這一次畫面要的 opacity / pointerEvents(下方 render 寫入)。捲動時收起是直接改 DOM,React 不知道;同一個工作裡又放開的話,
  // 前後兩次算出來的值一樣、React 就不寫回去,把手停在看不見。所以每次畫完照這一份寫一次;還閂著就不寫(直接改的那一份才是對的)
  const paintRef = React.useRef<Pick<React.CSSProperties, 'opacity' | 'pointerEvents'>>({})
  // A render caused by hover/DnD must not restore an earlier scroll position.
  useLayoutEffect(() => {
    syncHandlePosition()
    if (handleRef.current && !rowDragScrollLatch.active) Object.assign(handleRef.current.style, paintRef.current)
  })

  // Anchor span ref callback finds the parent row element(自身位置 = row 內部,parentElement = row div)。
  // 用 useState 觸發 effect re-run(child ref callback 會 fire 在 commit phase,early enough for layout effect)
  const anchorRef = React.useCallback((node: HTMLSpanElement | null) => {
    setRowEl((node?.parentElement as HTMLDivElement) ?? null)
  }, [])

  // 2026-09-08 捲動成本根因:原本依賴整個 `ctx` 物件,而 ctxValue 的 memo 依賴含 `handleAttrs`/
  // `listeners`(每次 render 可能重建)→ 虛擬捲動每一步、每一列都重跑本 effect、各量兩次
  // getBoundingClientRect(實測 roadmap story 每步 55 次,全 DataTable 捲動成本最大宗)。
  // 改成只依賴用到的原始值;把手沒被 hover/拖曳時根本不渲染(下方 `!pos` return anchor),
  // 所以掛載時也只在「可能可見」才量,其餘交給 data-hovered 的 MutationObserver 與拖曳狀態。
  const ctxDragging = ctx.isDragging
  useLayoutEffect(() => {
    if (!rowEl) return

    // Portal target = 表格的浮層宿主(DataTableOverlayHostCtx;跟 table outer 同一個 parent、排在外框之前 → 同樣的 CSS variable / theme scope
    // 與同一個 fixed 定位基準;沒有宿主時退回 table outer 的 parent)。不 portal 到 document.body — body 沒 theme tokens 會使 Button tertiary 變透明
    const tableEl = rowEl.closest<HTMLElement>('[data-data-table-outer]')
    // 要量的列 = 正被滑到的,或排過把手的(還沒畫上去的也算,所以看 positionRef 不看 pos)。後者不再被滑到也要量一次,不然沒有人叫它的把手收起來
    const needsUpdate = () => rowEl.hasAttribute('data-hovered') || positionRef.current !== null
    const update = () => {
      if (!tableEl) return
      // 閂上(= 把手隱藏中)且不是正在拖曳:整段量測延後到閂鎖放開,理由見 `rowDragScrollLatch.deferred`。
      if (rowDragScrollLatch.active && !ctxDragging) {
        rowDragScrollLatch.deferred.set(update, () => rowEl.isConnected && needsUpdate())
        return
      }
      setPortalTarget(overlayHost ?? tableEl.parentElement)
      const rRect = rowEl.getBoundingClientRect()
      const tableRect = tableEl.getBoundingClientRect()
      // v15.1:drag 期間 source button hide(visible 邏輯已 guard isDragging),
      // 此處只報「真實 hover」狀態,不疊 isDragging mask。
      const rowHovered = rowEl.hasAttribute('data-hovered')
      const top = rRect.top + rRect.height / 2
      const left = tableRect.left // table outer 左 border line position(viewport coords)
      // 所屬 body 面板的可視帶 = 列真正被裁切的邊界(表頭是 body 上方的獨立面板、不是 sticky,列滑到它底下就是被裁掉);
      // 用 **client box**(padding box 減掉水平捲軸;2026-09-09 用 border-box 讓把手在傳統 17px 捲軸下坐到捲軌上)。
      // 把手 24px 置中於列中心,**整顆放得進可視帶才顯示**(2026-09-10):2026-09-09 的做法是列被裁多少把手就 clip-path 裁多少,
      // 一顆有邊框、圓角、不透明底色的 24px chip 被切成 9–12px 殘片看起來是壞掉(user:「這樣的效果看起來好醜,drag button 會直接被裁掉」);
      // 部分露出的列不出把手(捲進一點就有),把手也永遠不會出現在 body 可視帶之外(user 2026-09-09 的規則不變)。
      // 2026-12-13 BL-011 第 2 步:可視帶 = 表身唯一捲動盒的 client box(面板本身不裁切,高度是整段虛擬高)。
      // 2026-12-14 單盒結構:表頭在同一個捲動盒裡黏頂,列從它底下捲過去 —— 可視帶的上緣是表頭下緣,不是捲動盒上緣
      const panelEl = rowEl.closest<HTMLElement>('[data-datatable-hscroll]')
      const pRect = panelEl ? panelEl.getBoundingClientRect() : tableRect
      const stickyHeader = panelEl?.querySelector<HTMLElement>(':scope > div > .dtHeaderRowGroup')
      const bandTop = panelEl ? Math.max(pRect.top + panelEl.clientTop, stickyHeader?.getBoundingClientRect().bottom ?? -Infinity) : pRect.top
      const bandBottom = panelEl ? pRect.top + panelEl.clientTop + panelEl.clientHeight : pRect.bottom
      const half = (handleRef.current?.offsetHeight || 24) / 2
      const fits = top - half >= bandTop - 0.5 && top + half <= bandBottom + 0.5
      // 定位基準跟著這一次一起量(探針已掛上時;第一次掛上由下方 hasPos 的 layout effect 校正)
      measureHandleOrigin()
      positionRef.current = { top, left, fits }
      // Position belongs to the scroll event, not to a later React render/rAF.
      // React still owns reveal/fade state and the original Button styling.
      syncHandlePosition()
      setPos((prev) => prev && prev.rowHovered === rowHovered && prev.fits === fits ? prev : { rowHovered, fits })
    }
    updateRef.current = update

    // 重跑(例:捲動把滑鼠底下的把手收掉 → buttonHovered 變)時,上一輪排著的補量已被清理丟掉,在這裡重排
    if (needsUpdate() || ctxDragging) update()

    // Observe row data-hovered changes(cross-region hover delegation 設置 dataset.hovered)
    const observer = new MutationObserver(update)
    observer.observe(rowEl, { attributeFilter: ['data-hovered'] })

    // 指標在這張表上時,它(或包著它的東西)一捲就閂上,不只看這一刻有沒有列算滑過:一次捲很多時整批列換掉,瀏覽器先補發滑鼠事件、列先熄,
    // 捲動事件才來,只認滑過就沒人閂上,滑鼠沒動、新的一列卻冒出把手。指標不在這張表上就不閂:閂鎖整頁共用,會把別張表的把手一起收掉
    const onScroll = (event: Event) => {
      // Mirrored pinned panels dispatch their own scroll events, but do not move
      // this primary row. Ignore those and unrelated tables.
      if (event.target instanceof Element && !event.target.contains(rowEl)) return
      if (rowEl.hasAttribute('data-hovered') || buttonHovered || ctxDragging || tableEl?.matches(':hover')) rowDragScrollLatch.engage()
    }
    const offs = [listen(window, 'scroll', onScroll), listen(window, 'resize', onScroll, false), rowDragScrollLatch.track()]

    return () => {
      observer.disconnect()
      offs.forEach((off) => off())
      rowDragScrollLatch.deferred.delete(update)
      updateRef.current = null
    }
  }, [rowEl, ctxDragging, buttonHovered, syncHandlePosition, measureHandleOrigin, overlayHost])

  // 閂鎖訂閱(layout effect:把手畫出來之前就訂好,不然剛出現就捲動時沒人叫它收):只有渲染過把手的實例(pos 非 null)訂閱。閂上 → 直接把 DOM 藏掉(不等 React commit、不淡出);
  // 鬆開 → 這列若仍被 hover 就重量位置(列在捲動期間移動過)再顯示;React 的 visible 也讀同一個閂鎖,兩邊一致。
  const hasPos = pos != null
  // 把手與探針第一次掛上:量一次定位基準,不是視窗就改寫(layout effect = paint 之前,畫面不會先閃到偏掉的位置)。之後每次 update() 都順手重量。
  useLayoutEffect(() => {
    if (!hasPos) return
    const before = originRef.current
    measureHandleOrigin()
    if (originRef.current !== before) syncHandlePosition()
  }, [hasPos, measureHandleOrigin, syncHandlePosition])
  useLayoutEffect(() => {
    if (!hasPos) return
    return rowDragScrollLatch.subscribe((engaged) => {
      const handle = handleRef.current
      if (engaged && handle) {
        handle.style.opacity = '0'
        handle.style.pointerEvents = 'none'
      }
      if (!engaged && rowEl?.hasAttribute('data-hovered')) updateRef.current?.()
      forceRender()
    })
  }, [hasPos, rowEl])

  // 把手畫著、指標沒動,表格上方的內容變了:列被推走,把手要跟過去。捲動中(閂上)與拖曳中把手藏著,不看
  const follows = mayShow && !ctxDragging && !rowDragScrollLatch.active
  React.useEffect(() => {
    if (!follows || !rowEl || typeof ResizeObserver === 'undefined') return
    // 整張表藏起來時列的位置量到 0,把手會跟到左上角:藏著時不跟,再出現的那一格就擺好
    const follow = whenLaidOut(rowEl, () => updateRef.current?.())
    const stop = watchShift(rowEl, follow)
    const shown = new ResizeObserver(follow)
    shown.observe(rowEl)
    return () => { stop(); shown.disconnect() }
  }, [follows, rowEl])

  // 永遠 render anchor span(讓 anchorRef 可拿到 row element)。
  // A3 fix(2026-05-05):顯式 `top:0 left:0 pointer-events:none` — 雖 width/height=0 不該佔
  // flex space,但部分瀏覽器對 abs span 在 flex container 行為微妙 → 顯式座標固定原點,
  // 確保第一個 cell 文字位置不被推開。
  // 還沒有位置(沒滑過這一列)時 anchor 仍渲染但不渲 handle Portal
  const anchor = (
    <span
      ref={anchorRef}
      aria-hidden
      style={{ position: 'absolute', top: 0, left: 0, width: 0, height: 0, pointerEvents: 'none' }}
    />
  )

  if (!pos) return anchor

  const locked = disabledReason !== undefined
  const canDrag = !disabled && !locked
  // Visibility canonical v15.3(user directive
  // source 的 drag button 反倒是可以留在原本的位置維持被壓住的狀態(轉述)):
  //   - idle:rowHovered || buttonHovered → 顯示
  //   - drag 進行中:**source row 強制顯示 + active 視覺**(讓 user 知道哪個被壓住)
  //                  其他 row 的 button 隱藏(由 anyDragActive guard)
  //   - 捲動閂鎖(2026-09-10):捲動後、指標未真的移動前一律隱藏;放不進 body 可視帶(fits=false)也不顯示
  const latched = rowDragScrollLatch.active
  //   - 表格在被浮層擋住的樹裡(inert 或 aria-hidden:並存浮層 / 模態對話框打開):不顯示(BL-099 / BL-084,見上方 hostBlocked)
  //   - 鍵盤焦點**不**帶出把手(2026-12-05 定案 = 回到原本版本,依 user 授權;原話與出處見 data-table.spec.md「Row drag」Handle 條):把手不在 Tab 順序、不能用鍵盤操作,
  //     鍵盤搬列走列尾 ⋯「上移 / 下移」;滑過 + 鍵盤焦點在第一格控件時,把手蓋住那個焦點框左緣 3px(user 接受)
  const visible = ctx.isDragging || (!anyDragActive && !latched && pos.fits && !hostBlocked && mayShow)
  // 寫進 style 的座標 = 視窗座標換算到 fixed 定位基準(與 syncHandlePosition 同一份換算;沒有會產生基準的祖先時逐字等於視窗座標)
  const styleAt = toLocal(originRef.current, positionRef.current!.left, positionRef.current!.top)

  // 2026-05-12 fix(user 抓 image 1):
  //   (a) tooltip 偶爾不出 — root cause:`disabled={!canDrag}` HTML attribute 阻 pointer events
  //       → Radix Tooltip pointerenter 不 fire → tooltip 不 trigger。Fix:改 `aria-disabled`
  //       only(Button cva 已 handle disabled visual via aria-disabled),pointer events 仍 fire,
  //       Tooltip stable trigger。
  //   (b) drag button bg 透明蓋不住 row content — 加 `bg-surface-raised` overlay。
  //   (c) source row drag button 在 drag 中應 dimmed visual — `isDragging` 加 `opacity-disabled`。
  // dnd-kit 在拖曳中會送 `aria-pressed="true"`(`@dnd-kit/core` core.esm.js:3436:
  //   `'aria-pressed': isDragging && role === defaultRole ? true : undefined`),
  // 而本 DS 的 Button 把 `aria-pressed` 當成 **toggle 按下**(button.tsx `buttonVariants` 基底的
  // 「aria-pressed:bg-primary-subtle」 / `text-primary / border-transparent`,2026-05-21 e58576a6
  // 為 Radix overlay trigger 加的 fallback)。**拖曳把手不是 toggle**,語意與視覺都不該套那組。
  // 用 CSS 反壓會連 `:active` 一起蓋掉(違反 user 2026-09-06「其餘不變,然後壓著那顆鈕的時候狀態應該是active吧？」),
  // 所以在來源就把這個屬性擋掉,讓 Button 完全照它平常的 initial / hover / active 走。
  const handle = (
    <Button
      ref={handleRefCallback}
      variant="tertiary"
      iconOnly
      size="xs"
      startIcon={GripVertical}
      aria-label={canDrag ? labels.rowDragHandle : (disabledReason ?? labels.rowDragHandleDisabled)}
      aria-disabled={!canDrag || undefined}
      // 量具認「這是列拖曳把手」用的記號(2026-11-26):閘原本用 aria-label 文字選把手 —— 文案是「這是把手」的代理值,換字就找不到(M37)
      data-row-drag-handle=""
      // 2026-05-12 fix(a):移除 disabled HTML attr(改 aria-disabled);pointer events 必 fire 才能
      // 接 Tooltip pointerenter。Button cva 已 handle aria-disabled visual styling。
      onMouseEnter={() => setButtonHovered(true)}
      onMouseLeave={() => setButtonHovered(false)}
      // 巢狀 hover(2026-09-25,user 選「卡片保留、按鈕再亮一層」;SSOT = data-table.spec.md「八、Row 狀態」巢狀 hover 條):
      // 指標在把手上時,整列保留 data-hovered 底色,把手再照 Button 自己的 hover 走。專用屬性,**不是** data-row-index(理由見 rowIndexAt)。
      data-hover-row-index={hoverRowIndex}
      style={{
        position: 'fixed',
        top: styleAt.top,
        left: styleAt.left,
        transform: 'translate(-50%, -50%)',
        // 自己一個圖層(2026-12-23;使用者:「我感覺我只要滑鼠停在會觸發反應的地方就幾乎捲不動」)。
        // 沒有的話,瀏覽器會把這顆接指標的把手跟當時那一整片蓋住表格、不接指標的外框層(2026-12-29 起是四條細邊)
        // 併成同一個圖層 —— 範圍 = 整張表,「這裡要不要捲」就不確定,每一格滾輪都得等程式回答;使用者那台 Mac(1 倍螢幕、沒有顯示卡加速)
        // 上是整串滾輪不動(同一台 12 段對照:把手與外框層都在的 9 段全卡,拿掉其中一樣的都順)。
        // 有自己的圖層時範圍就是這 24px,其餘地方照瀏覽器自己的節奏捲。閘:`scripts/gates/browser/data-table-scroll-cost.mjs` S0b。
        willChange: 'transform',
        // 層級不寫在這裡:className 的 `z-20` = elevation.spec.md 層級表第 2 列「舞台常駐框架」(浮在頁面內容上、在所有浮層之下)。
        // 2026-12-01 前寫死 50(第 7 列一般 modal 與錨定浮層)—— 表格在頁面裡、並存對話框打開時,把手畫在並存遮罩 z-30 與並存本體 z-40 上面
        // (BL-099,workspace 觸控點列後開並存對話框重現)。表格在 Dialog / Sheet / AgentPanel 浮層裡時,宿主跟著表格在那一層的疊放脈絡裡,照樣蓋在表格內容(第 1 列,≤ 20)之上。
        // 2026-05-12 fix v2(user 抓:drag column sort 啟用時 button 不是 disable 視覺(轉述)):
        // 前 Round 4.5 加 `「aria-disabled:opacity-[var(--opacity-disabled)]」` 在 Button cva
        // 沒生效 — 因為 inline style `opacity` 永遠 win over Tailwind class。Fix:把 disabled
        // state opacity 也 compute 進 inline style。
        //
        // **2026-09-06 拖曳中隱藏來源把手(user 提案,理由逐字)**:
        //   「我們這種拖拉應該是有 ssot,像是 treeview 應該也是同樣的設計,但 table 比起 treeview
        //     更難被發現可以拖曳,所以 hover 時加上了把手,這是他們的差異;但當使用者已知使用把手時,
        //     其實整個設計就可以回歸 ssot」
        // 把手存在的唯一理由是**可發現性**(表格列看不出來能拖);拖曳一旦開始,那個理由就消失,
        // 此時回到 `lib/drag-visual.ts` 的 SSOT:來源半透明 + 落點線,畫面上沒有把手 ——
        // 跟 TreeView(`tree-view.tsx#TreeViewProps` 的 `draggable`:啟用後整列可拖、沒有把手,靠移動距離(`DRAG_ACTIVATION_DISTANCE_PX`)區分 click vs drag)完全一致。
        // 拖影本來就不含把手(它 clone `[role="row"]`,而把手是 portal 出去的 fixed 浮層),
        // 所以隱藏之後來源與拖影的視覺語彙才對稱;也少一個會隨自動捲動滑移的浮動物件。
        //
        // **鍵盤拖曳不需要例外**(user 反駁,實測證實):把手本身不進 tab 順序、鍵盤啟動已拆(stripKeyboardActivator),
        // 沒有鍵盤拖曳;「拖曳中隱藏會害鍵盤使用者失去聚焦位置」的前提不成立。
        // 鍵盤焦點也不帶出把手(2026-12-05 定案,見上方 `visible` 註解;12-04 加的「聚焦時出現」已撤)。
        //
        // priority order:invisible 0 → **拖曳中 0**(本次)→ canDrag=false(sort active / 這一列不能搬 BL-316)0.45 → idle 1。
        // eslint-disable-next-line repo/no-ref-write-in-render -- 只有上面那條每次畫完都跑的 layout effect 讀,它跑之前剛畫過的就是換上去的這一遍(2026-12-27 新增)
        ...(paintRef.current = {
          opacity: ctx.isDragging || !visible ? 0 : canDrag ? 1 : 'var(--opacity-disabled)',
          pointerEvents: visible ? 'auto' : 'none',
        }),
      }}
      className={cn(
        // 2026-05-12 debug fix(user 抓:hover 還是透明(轉述))— Round 4.5 我未授權加
        // `border / 陰影 / hover:bg-neutral-hover` = over-design + hover override 讓
        // drag button hover bg 變 neutral-hover 跟 row hover bg 同色 → 視覺融入 row = 透明。
        // 撤回:**只保 bg-surface-raised(idle + hover + 所有 state 都同 bg)**,
        // border / 陰影 / hover override 全 retire(user verbatim「我有叫你加 elevation 嗎」)。
        // 對所有 state(idle / hover / aria-disabled / data-state)套同 bg-surface-raised — 跟
        // row 任何 state 視覺都有 token-level 對比(在 token 差異存在的 mode;light mode --surface-raised
        // 等於 --surface 是 design token semantic,非本 fix scope)。
        // **2026-09-06 回歸修正(user 逐字重申當初的定義)**:
        //   「只有定義要把按鈕底色改成不透明的 bg-surface-raised,其 initial / hover / active 狀態
        //     都是只改底色為 bg-surface-raised,**其餘不變**,壓著那顆鈕的時候狀態應該是 active,
        //     **本來就不需要 invalid**,我們不是就已經有引導的落點線了嗎」
        // 依此拆掉兩處從未經過 user 的東西(考古見 commit message):
        //   (1) 禁止游標 + 強制的紅字紅框 —— 2026-05-08 4c867134 換成 Button
        //       時實作者自己加的;`drag-visual.ts` 這個拖曳視覺 SSOT 從頭到尾沒有 invalid 這一態,
        //       TreeView 與欄位重排兩個消費者也都沒有,DataTable 是唯一把「不能放」畫在把手上的 → M23 違反。
        //       「不能放」的訊號本來就在目標(不出落點線),不該畫在起點。
        //   (2) `cursor-grabbing` —— 違反 `drag-visual.ts` 的 `dragHandleCursorClass`
        //       (2026-05-07 v15.7 user directive:只 cursor-grab,不變 grabbing(轉述))。
        'bg-surface-raised hover:bg-surface-raised aria-disabled:bg-surface-raised',
        // 滑過才出現的東西瞬間切換,不淡入(tokens/motion/motion.spec.md「hover 回饋不做過渡」;同檔欄寬把手)
        // 層級表第 2 列(見上方 style 註解;BL-099):低於並存遮罩(第 3 列 z-30)
        'z-20',
        canDrag && dragHandleCursorClass,
      )}
      // 操作說明不掛:一個 DndContext 只有一份,念的是欄頭能用的鍵(空白鍵提起…),這顆把手按了沒有反應(2026-12-28)
      {...(canDrag && { ...stripKeyboardActivator(ctx.handleListeners), ...forwardDragActivatorAttributes(ctx.handleAttributes), 'aria-describedby': undefined })}
      // 2026-09-06:鍵盤啟動已拆(見 stripKeyboardActivator),留在 tab 順序只會是一個
      // 「看不見又按了沒反應」的死站點,故一律 -1。指標拖曳不受影響。
      // **必須放在兩個 spread 之後** —— dnd-kit 的 attributes 自帶 `tabIndex: 0`
      // (`@dnd-kit/core` core.esm.js:3407),放前面會被它覆蓋掉。
      tabIndex={-1}
    />
  )

  // 停用的把手滑上去說明原因(排序中 / 產品說這一列不能搬,BL-316;同 data-table.spec.md「Sort × Drag 互斥」的畫法)
  const wrapped = !canDrag ? (
    <Tooltip>
      <TooltipTrigger asChild>{handle}</TooltipTrigger>
      <TooltipContent>{disabledReason ?? labels.rowDragDisabledTooltip}</TooltipContent>
    </Tooltip>
  ) : handle

  // 定位基準探針:跟把手放在同一個 portal 目標 → 同一個 fixed 定位基準;零尺寸、看不見、不接指標,只給 originFromProbe 量
  const probe = (
    <span ref={probeRef} aria-hidden data-fixed-origin-probe="" style={FIXED_ORIGIN_PROBE_STYLE}>
      <span style={FIXED_ORIGIN_PROBE_INNER_STYLE} />
    </span>
  )

  return (
    <>
      {anchor}
      {portalTarget && createPortal(<>{probe}{wrapped}</>, portalTarget)}
    </>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// 結構(2026-12-14 BL-011 單盒結構;每處出處見 render 段 BODY 與 renderLaneBody 的註解):
//
//  table
//  └── body-viewport(凍結邊界線、捲軸厚度探針、代理捲軸、捲動區焦點框掛在這一層,因為它既不裁切也不捲動)
//      ├── 捲動盒 [data-datatable-hscroll](overflow:auto、原生捲軸藏起來)
//      │   ├── 表頭列群組(position:sticky top 0;左 / 右表頭 sticky left / right)
//      │   ├── 列容器 [data-datatable-rows](isolation:isolate、橫向 flex)
//      │   │   ├── 左面板 [data-datatable-panel="left"](一整塊 sticky left 0、z 3、不透明底)
//      │   │   ├── 中面板 [data-datatable-panel="center"](flex 1 0 auto、寬多留直捲軸寬)
//      │   │   ├── 右面板 [data-datatable-panel="right"](一整塊 sticky right = 直捲軸寬、z 3、不透明底)
//      │   │   └── 右面板右緣底下的墊條 .dtStickyLane[aria-hidden](z 2;表頭也有一條,見 PINNED_RIGHT_BACKING_PX)
//      │   │       每個面板裡直接是這一區的列元素(role="row"),自己定位(absolute + top = AG .ag-row-position-absolute + suppressRowTransform 那條路);
//      │   │       量高只掛在中面板那一份。釘選是「每一側一整塊黏住」,不是每列各自黏(2026-12-18 BL-673)
//      │   └── 捲動區停點 [data-datatable-scroll-stop](Tab 停點,放在表頭與列之後 = main 的 Tab 順序)
//      ├── 橫向代理捲軸 [data-datatable-hscroll-proxy](= AG .ag-body-horizontal-scroll)
//      ├── 捲軸交會方塊 [data-datatable-scroll-corner](右下角;空的原生捲動元素,瀏覽器畫 = 與軌道同色)
//      └── 直向代理捲軸 [data-datatable-vscroll-proxy](從表頭下緣開始 = AG .ag-body-vertical-scroll)
//
// 兩軸都由瀏覽器原生捲動同一個盒子,釘選面板與中間同一幀位移;代理捲軸只是手把,scroll 事件寫回捲動盒。
// ══════════════════════════════════════════════════════════════════════════════

// ── MemoCellSlot(2026-07-05 D3 perf fix)────────────────────────────────────
// cell-registry 2026-05-13 已把每個 cell type 包成 module-level cached `React.memo(CellWithSurface)`,
// 但 renderCellContent 每次 render 傳 3 個全新 inline closure(onCommit / onCommitLive /
// onRequestEdit)+ `meta ?? {}` 新 object → memo shallow-compare 100% fail,防線靜默失效
// (DataTableInner 任何 re-render — scroll / resize / drag / spreadsheet 選取 / portal keystroke —
// 都讓全部 visible cells 的 Field view subtree 整棵重渲)。
// Fix:中介 memo slot — 從 parent 接 stable callback(commitCell / cancelCellEdit / onCellCommit /
// enterCellEdit)+ primitive rowId / colId,在 slot 內 useCallback 綁 per-cell closure;
// props 全 primitive / stable reference → memo 真命中,unchanged cells render 成本歸零。
const EMPTY_META: Record<string, unknown> = {}

/** 兩份清單逐項(Object.is)相同 */
const sameDeps = (a: readonly unknown[] | undefined | null, b: readonly unknown[]) => a?.length === b.length && a.every((v, i) => Object.is(v, b[i]))

/** 先量一次,尺寸變了再量 */
function watchBox(el: Element, measure: () => void) {
  measure()
  const obs = new ResizeObserver(whenLaidOut(el, measure))
  obs.observe(el)
  return () => obs.disconnect()
}

/** 等價於 `React.useMemo(() => ({}), deps)`(長度相同且每一項 Object.is 全等 → 回同一個 epoch 物件,否則換新),
 *  差別只在相依清單是**變數**:`epochDeps` / `headerEpochDeps` 刻意手列成變數,由 scripts/gates/static/data-table-row-cache-deps-invariant.mjs
 *  機械對照渲染函式真正讀到的外層變數(比 exhaustive-deps 的靜態檢查嚴),而 exhaustive-deps 只接受陣列字面值、對變數一律報錯;
 *  把清單抄進字面值 = 同一份清單兩個住所,必漂移。比對在 render 期做,跟同一段的 rowRenderTickRef 同款。 */
function useDepsEpoch(deps: unknown[]): object {
  const ref = React.useRef<{ deps: unknown[]; epoch: object } | null>(null)
  const prev = ref.current
  const next = prev && sameDeps(prev.deps, deps) ? prev : { deps, epoch: {} }
  // eslint-disable-next-line repo/no-ref-write-in-render -- 只有重畫自己跟上一次比;那一遍被丟掉,頂多多換一次記號、多畫一次(2026-12-27 新增)
  ref.current = next
  return next.epoch
}

/** 內容(逐項 Object.is)相同就回上一次的陣列(產品現做的字串陣列,例 `pinnedLeftColumns={['id']}`)。 */
function useStableList<T extends unknown[] | undefined>(list: T): T {
  const ref = React.useRef(list)
  const kept = list && list !== ref.current && sameDeps(ref.current, list) ? ref.current : list
  // 提交了才記:重畫到一半被丟掉的那一遍(startTransition 被打斷)也記,下一遍就以為內容變了
  useLayoutEffect(() => { ref.current = kept })
  return kept
}

/**
 * 捲動中才掛上的列先畫輕量版(`TableScrollProvider`:頭像不掛名片外層等),停捲後補完整版;
 * **已經畫過完整版的列不因為開始捲動而降回輕量版**(2026-12-17,BL-011)。
 * **慢速捲動(這一次重畫只換進一兩列)新掛上的列直接畫完整版,不先輕量再補**(2026-12-18,BL-679;`RowScrollMountFullContext`,掛上時讀一次)——
 * 輕量版是為了快速捲動時一次掛很多列掛得快;一次只換進一兩列時省不到什麼,停下後卻要把那一列再畫一次
 *(鍵盤把格游標移出可視範圍,每按一下多一次重畫;慢慢捲一段,停下那一刻整段新列一起補)。
 * 修前整張表共用一個「捲動中」值:一開始捲,掛著的每一列裡的頭像 / 人員格都整棵卸載重掛成輕量版(圖片跟著重掛重載),停下再全部換回來 ——
 * 鍵盤把格游標移出可視範圍時,每按一下就是一次開始加一次結束(60 列的試算表範例實測:每按一下 114 筆節點增刪,真正換進來的只有一列)。
 * 這一層包在列元素快取裡面、每列每段一個:表層的值切換時只有它自己重跑(回同一個值,列的內容不動);連續捲動中沒有任何一層重跑。
 * **例外只有一列:開始捲動那一刻名片開著的那一列照舊換成輕量版**(`RowScrollOpenCardContext`)—— 名片外層跟著卸載,名片立刻收起(現行行為,不改);
 * 不換的話名片留在原地,表格捲動後名片移到指標底下、把之後的滾輪都接走,表格捲不動。
 * 捲動途中才打開的名片(開啟延遲在捲動中才到)同樣處理:打開的那一刻換那一列 —— 捲動期間沒有任何一張名片開著(現行行為:整張表都是輕量版,名片開不了)。
 * 閘:scripts/gates/browser/data-table-scroll-cost.mjs S1(鍵盤捲一列)、S2(名片開著時開始捲動)、S3(名片正要開時慢慢捲)。
 */
function RowScrollGate({ rowId, children }: { rowId: string; children: React.ReactNode }) {
  const scrolling = useTableIsScrolling()
  const openCardRowId = React.useContext(RowScrollOpenCardContext)
  const mountFull = React.useContext(RowScrollMountFullContext)
  const [everIdle, setEverIdle] = React.useState(() => !scrolling || mountFull.current)
  if (!scrolling && !everIdle) setEverIdle(true)
  return <TableScrollProvider isScrolling={scrolling && (!everIdle || openCardRowId === rowId)}>{children}</TableScrollProvider>
}
/** 捲動期間名片開著的那一列(列 id;沒有就是 null)。值由表格在「捲動中」翻面的那一次 render 讀一次;捲動途中又有名片打開就換成那一列,停捲時清掉。 */
const RowScrollOpenCardContext = React.createContext<string | null>(null)
/**
 * 「這一次重畫新掛上的列直接畫完整版嗎」(慢速捲動 = 是)。值放在身分固定的物件裡、只在列掛上的那一刻讀一次(RowScrollGate 的初始狀態):
 * 表格每次重畫寫它,不讓任何已經掛著的列跟著重跑。
 */
const RowScrollMountFullContext = React.createContext<{ current: boolean }>({ current: false })
/**
 * 「慢速捲動」的門檻:一次重畫換進來的列數不超過這個數,新列就直接畫完整版(BL-679 規格原文「一次只換進一兩列」)。
 * 60Hz、標準密度(列高約 36px)下,每幀換進 2 列約是每秒 4300px;滑鼠滾輪一格、快速甩動觸控板、拖捲軸都超過它,照舊先畫輕量版。
 */
const SLOW_SCROLL_MAX_ENTERING_ROWS = 2
/** 名片開著的頭像(Avatar 的 hoverCard 外層把 `data-state` 掛在頭像根節點,`data-avatar-size` 在它的下一層;人員格也走它)。輕量版拿掉的就是這一層,見 avatar.tsx「DataTable scrolling 期間跳 HoverCard wrapper」。 */
const OPEN_NAME_CARD_TRIGGER = '[data-state="open"] > [data-avatar-size]'
/** 產品函式或資料給的字:空字串、不是字 = 沒有給 */
const textOrNone = (value: unknown) => (typeof value === 'string' && value) || undefined
/** 一列自己的樣式,跟格子無關:虛擬捲動時的上緣、自成一個堆疊層、三區等高要的最矮高 */
type RowPlace = readonly [top: number | undefined, isolation: 'isolate' | undefined, minHeight: number | undefined]

/**
 * 列操作的 render prop(`rowActions`)經 context 交給每一列的操作格(2026-12-17,BL-011)。
 * 產品幾乎都傳行內函式(`rowActions={(row) => <DropdownMenu>…</DropdownMenu>}`),每次父層重畫身分都變。它是 render 輸入(閉包裡可能抓了產品的狀態),
 * 不能像事件回呼那樣只讀最新值了事 —— 所以不放列元素快取的全表依賴(放了 = 父層一重畫,整張表掛著的列全部重畫),
 * 改成操作格自己訂閱:函式換了,只有每列那一格重跑一次 `rowActions(row)`,列的其他格不動。
 */
const DataTableRowActionsRenderContext = React.createContext<((row: never) => React.ReactNode) | undefined>(undefined)
const RowActionsSlot = React.memo(function RowActionsSlot({ original }: { original: unknown }) {
  const render = React.useContext(DataTableRowActionsRenderContext)
  return <>{render?.(original as never)}</>
})

/**
 * 編輯中再按一次 F2 = 結算、回到格導覽(keyboard-model-canonical.md「進格用什麼鍵」)。打字的格自己結算(cell-registry.tsx `commitOnF2`,已 preventDefault);
 * 走到這裡的是浮層型(選項、人員、日期、時間):值在選的那一下已經送出(日期加時間要按「確定」才送,還沒確定的不留),收起就好,跟 Esc 同一條收尾。浮層裡的按鍵沿元件樹冒到包著編輯器的那一層。
 */
const leaveOverlayEditorOnF2 = (e: React.KeyboardEvent, leave: () => void) => {
  if (e.key !== 'F2' || e.defaultPrevented || isImeComposing(e)) return
  e.preventDefault()
  leave()
}

/** 每一格剛送出、產品還沒換上的值:編輯器選完就拆掉,記在表格(`hooks/use-pick.ts` `PickMemoryContext`) */
type CellPicks = Map<string, PickMemory>
const picksOfCell = (cells: CellPicks, id: string) => { const picks = cells.get(id) ?? []; cells.set(id, picks); return picks }

interface MemoCellSlotProps {
  Cell: React.ComponentType<CellComponentProps>
  rowId: string
  colId: string
  // any-allow: free-form column value(consumer-defined,同 CellComponentProps.value)
  value: any
  // any-allow: free-form consumer meta bag(同 CellComponentProps.meta)
  meta: Record<string, any>
  mode: 'view' | 'edit'
  size: 'sm' | 'md' | 'lg'
  isEditable: boolean
  onCommitCell: (rowId: string, colId: string, next: unknown) => void
  onCancelCell: (rowId: string, colId: string) => void
  cellPicks: CellPicks
  onCellCommitLive?: (rowId: string, colId: string, next: unknown) => void
  onEnterEdit: (rowId: string, colId: string) => void
  /** 欄標題(`columnAccessibleName`)→ 格內編輯器的 accessible name(字串,不破壞 memo) */
  ariaLabel: string
  /** 這一列的原始資料(`row.original`,身分隨資料穩定、不破壞 memo)→ select 欄編輯器的 `meta.getRowOptions(row)` */
  row: unknown
}

const MemoCellSlot = React.memo(function MemoCellSlot({
  Cell, rowId, colId, onCommitCell, onCancelCell, cellPicks, onCellCommitLive, onEnterEdit, ariaLabel, row, ...cell
}: MemoCellSlotProps) {
  const onCommit = React.useCallback((next: unknown) => onCommitCell(rowId, colId, next), [onCommitCell, rowId, colId])
  const onCommitLive = React.useCallback((next: unknown) => onCellCommitLive?.(rowId, colId, next), [onCellCommitLive, rowId, colId])
  const onCancel = React.useCallback(() => onCancelCell(rowId, colId), [onCancelCell, rowId, colId])
  const onRequestEdit = React.useCallback(() => onEnterEdit(rowId, colId), [onEnterEdit, rowId, colId])
  const content = (
    <Cell {...cell} onCommit={onCommit} onCommitLive={onCommitLive} onCancel={onCancel} onRequestEdit={onRequestEdit} ariaLabel={ariaLabel} row={row} />
  )
  // 只有編輯中的那一格要;檢視與編輯本來就是兩份(cell-registry.tsx `key={mode}`),多包一層不會多拆東西
  return cell.mode === 'edit' ? <PickMemoryContext.Provider value={picksOfCell(cellPicks, `${rowId}:${colId}`)}>{content}</PickMemoryContext.Provider> : content
})

// ── ConsumerCell(2026-12-14 BL-512)──────────────────────────────────────────
// 自訂格(沒有 meta.type)要不要包 TruncatedText,看的是 **cell 函式的回傳值**(data-table.spec.md「十一、Cell 單行截斷原則」):
// 回傳字串 / 數字 = 純文字 → 單行截斷 + 截斷才出提示;回傳元素 = 使用端自己排版 → 原樣交出、不包。
// 修前看的是 flexRender 的結果:TanStack 的 flexRender 對任何函式都 createElement(@tanstack/react-table build/lib/index.mjs
// `isReactComponent` 含 `typeof component === 'function'`),沒寫 cell 時的預設 cell 也是函式(table-core `_getDefaultColumnDef`
// 的 `props.renderValue()?.toString?.()`)→ 函式型 cell 一律被當成元素、永不截斷:字型較寬時純文字換成兩行、整列撐高
// (workspace 回報,0.1.0-beta.162)。
// 回傳值只能在**元件裡**呼叫 cell(ctx) 拿:直接在 DataTable 的 render 裡呼叫,消費者 cell 裡的 hooks 會掛到 DataTable 身上、
// 隨畫出來的格數增減而亂序。所以每格一個 ConsumerCell 實例,hooks 歸它;key 跟著 cell 函式的身分換 = flexRender 把函式當元件型別時
// 「換一支函式就重掛」的語意(換成 hooks 數不同的另一支函式也不會錯位)。
// class 元件與 React.memo / forwardRef 包過的元件不能當函式呼叫 → 照舊走 flexRender(看不到回傳值,當元素、不包)。
/** 可以直接當函式呼叫、拿到回傳值的 cell(一般函式 / 箭頭函式;class 元件不算) */
function isCallableCellRenderer(template: unknown): template is (context: unknown) => unknown {
  return typeof template === 'function' && !(template.prototype as { isReactComponent?: unknown } | undefined)?.isReactComponent
}
const consumerCellKeys = new WeakMap<object, number>()
let nextConsumerCellKey = 0
/** 同一支 cell 函式同一把 key(模組層 WeakMap,函式被回收就跟著清) */
function consumerCellKey(render: object): number {
  let key = consumerCellKeys.get(render)
  if (key == null) {
    key = nextConsumerCellKey++
    consumerCellKeys.set(render, key)
  }
  return key
}
interface ConsumerCellProps {
  render: (context: unknown) => unknown
  context: unknown
  /** 回傳字串 / 數字時要不要包單行截斷(編輯中、換行欄、已知自帶排版的格 = false;判斷在 renderCellContent) */
  truncate: boolean
  /** 這一份列元素的記號:cell 讀了整張表就記一筆(lib/row-cache-key.ts 第 3 項) */
  reads: WholeTableReads
}
/** 字一樣就不重畫:拖外框時每一步整張表都重算欄寬,純文字的格子只有寬變,放不放得下由 `useTruncated` 自己看著那一格(2026-12-28 新增,BL-1439) */
const CellText = React.memo(TruncatedText)
function ConsumerCell({ render, context, truncate, reads }: ConsumerCellProps) {
  // 記號跟著列元素換、交給產品的 context 不跟著換:同一格重畫時 context 的身分跟以前一樣穩定
  const readsRef = React.useRef(reads)
  // eslint-disable-next-line repo/no-ref-write-in-render -- 同一遍重畫裡,產品的格子讀整張表時就要記到這一份(2026-12-27 新增)
  readsRef.current = reads
  const tracked = React.useMemo(() => trackCellContext(context as object, readsRef), [context])
  const out = runCellRenderer(render, tracked, reads) as React.ReactNode
  if (truncate && (typeof out === 'string' || typeof out === 'number')) return <CellText>{out}</CellText>
  return <>{out}</>
}

/** 內建文字 / 數字格外面那一層的盒子(renderCellContent);樣式同 `TruncatedText` 預設的行內方塊,只是不帶提示 */
const CELL_TEXT_BOX = 'truncate min-w-0 inline-block max-w-full overflow-x-clip overflow-y-visible'

/** DS 自動補的列 ⋯(開了列拖曳、有寫回回呼、沒傳 rowActions 時當 rowActions 用;模組層一份,身分穩定) */
const autoRowMoveActions = (): React.ReactNode => <DataTableAutoRowMoveMenu />

/** 樹狀搬移的落點要讀的最新值(列拖曳的落點回呼身分穩定,經 ref 讀) */
interface TreeDropContext {
  treeMove: boolean
  rowTree: RowTree
  judgeRowMove: (sourceId: string, targetId: string, position: DataTableRowMovePosition) => boolean
  /** 目標列展開著、底下有看得到的子列 */
  expandedWithChildren: (id: string) => boolean
}

/**
 * 樹狀搬移(2026-12-04 BL-084):指標在目標列的哪一段 → 位置(./lib/row-move.ts rowDropZone);循環 / 判斷回呼不允許 → 'rejected'(沒有落點、
 * 放開算「被擋」,onRowDropRejected;2026-12-06 BL-257 (c));原位 / 量不到列高 → null(沒有落點、不算被擋)。
 * 目標列已由「列拖曳的落點」選定(elementsFromPoint:指標底下看得到的那一列);這裡只量那一列自己的上下緣算指標在第幾成,不拿矩形找列
 * (同 TreeView handleDragOver 量 `[data-tree-row]` 自己的框)。
 */
function rowDropOnRow(rowEl: HTMLElement, pointerY: number, sourceId: string, targetId: string, ctx: TreeDropContext): DataTableRowMovePosition | 'rejected' | null {
  if (!isRowMoveStructurallyValid(ctx.rowTree, sourceId, targetId)) return 'rejected'
  const box = rowEl.getBoundingClientRect()
  const ratio = box.height > 0 ? (pointerY - box.top) / box.height : Number.NaN
  if (!Number.isFinite(ratio)) return null
  const position = rowDropZone(ratio, ctx.judgeRowMove(sourceId, targetId, 'inside'), ctx.expandedWithChildren(targetId))
  if (!position || (position !== 'inside' && !ctx.judgeRowMove(sourceId, targetId, position))) return 'rejected'
  return isRowMoveNoop(ctx.rowTree, sourceId, targetId, position) ? null : position
}

/**
 * 寫回回呼(`onRowMove` / `onRowReorder`)的結果(2026-12-06 BL-257 (b)):`false`、Promise 解成 `false` 或被拒絕 = 沒寫進去;其餘(含不回傳)= 寫進去了。
 * 同步就知道 → 回 true / false;Promise → 回 'pending',結果出來時呼叫 `settled(ok)`。被拒絕的 Promise 不吞,照樣往外拋(產品的錯誤回報看得到)。
 */
type RowWriteResult = void | boolean | Promise<boolean | void>
function settleRowWrite(result: RowWriteResult, settled: (ok: boolean) => void): boolean | 'pending' {
  if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {
    void (result as Promise<boolean | void>).then((value) => settled(value !== false), (error: unknown) => { settled(false); throw error })
    return 'pending'
  }
  return result !== false
}

/** 放到哪一筆的位置上 → 從哪一邊擠進去:往後搬 = 它後面、往前搬 = 它前面;放回原位、或不在這一串裡 → null */
function sideOfDrop(ids: readonly string[], sourceId: string, targetId: string): 'before' | 'after' | null {
  const from = ids.indexOf(sourceId), to = ids.indexOf(targetId)
  return from < 0 || to < 0 || from === to ? null : from < to ? 'after' : 'before'
}

/** 方向鍵在格與格之間走哪個方向:[列, 欄] */
const CELL_STEP: Record<string, readonly [number, number] | undefined> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

/** 落點判定算好、跟著 collision 帶出來的位置(樹狀搬移才有) */
function treeDropFromCollisions(collisions: ReadonlyArray<{ id: string | number; data?: Record<string, unknown> }> | null | undefined): { id: string; position: DataTableRowMovePosition } | null {
  const hit = collisions?.[0]
  const position = hit?.data?.position as DataTableRowMovePosition | undefined
  return hit && position ? { id: String(hit.id), position } : null
}

/** 捲動區焦點框的框圖層(捲動區停點是 0 大小、自己畫不出框,框畫在這一層;位置與何時出現見 DataTableInner 裡掛它的那一處)。
 *  抽成具名常數,停點的 `@focus-suppress C` 才能用宣告名指到承擔者(行號會隨上方改動偏掉)。 */
const SCROLL_STOP_RING_CLASS = 'dtScrollStopRing pointer-events-none absolute bottom-0 z-[3] focus-ring-inset'
/** 拖影對齊游標的 modifier(理由在用到它的那一行);放模組層,身分固定。 */
const DND_MODIFIERS = [snapToCursorModifier]
/**
 * 拖曳容器(DndContext)與表格內容分開更新(2026-12-23,真滑鼠滾輪的卡頓根因之一)。
 * DndContext 每重跑一次,`ActiveDraggableContext` 的值就是一個新物件(@dnd-kit/core 6.3.1 `adjustScale` 每次回新的),React 18 於是把它底下
 * 每一個節點走一遍。內容若直接當 DndContext 的 children,表格每次捲動重畫都換 children → DndContext 跟著重跑 → 每一幀走一遍整張表。
 * 所以 DndContext 的 props 全部身分固定、children 是每張表同一個元素;會變的內容放在 `DndContentBox`,由 DndContentSlot 讀。
 * 叫 DndContentSlot 重畫有兩條路:
 * - **捲動叫的重畫**(BL-1477,2026-12-31):跟表格在同一次更新裡直接叫它(`tick`),context 不換值。context 一換值,React 19 就把畫面上每一列從頭走到尾
 *   找讀它的人,每捲一步都付;AG Grid 37 捲動也只更新列的容器
 *   (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-react/src/reactUi/rows/rowContainerComp.tsx)。
 * - 其他重畫:context 換值。React 18 遇到同一種 Provider 就不往下走,所以 DndContentSlot 自己再包一層。
 */
interface DndContentBox {
  /** 這一遍要畫的內容 */
  content?: React.ReactNode
  /** 畫面上那一遍的 context 值,與那一遍算到哪一次「捲動叫的重畫」 */
  given?: React.ReactNode
  rowsTick: RowsTick
  /** DndContentSlot 掛著才有 */
  tick?: () => void
  slot?: React.ReactElement
}
/** 捲動叫的重畫:叫的是哪一個 DndContentSlot(整張表重新掛上會換一個)、第幾次 */
type RowsTick = readonly [slot: (() => void) | undefined, n: number]
const DndContentCtx = React.createContext<React.ReactNode>(null)
function DndContentSlot({ box }: { box: DndContentBox }) {
  React.useContext(DndContentCtx)
  const [, tick] = React.useReducer((n: number) => n + 1, 0)
  useLayoutEffect(() => {
    box.tick = tick
    return () => { box.tick = undefined }
  }, [box])
  return <DndContentCtx.Provider value={null}>{box.content}</DndContentCtx.Provider>
}

/** 正在 ref 回呼裡量列高、或虛擬化器跟著提交更新(React 提交到一半):這時不能 flushSync */
let measuringRows = false
const duringCommit = (run: () => void) => { const was = measuringRows; measuringRows = true; try { run() } finally { measuringRows = was } }
/**
 * 虛擬化器。同 react-virtual 3.15.4 的 `useVirtualizer`(MIT,packages/react-virtual/src/index.tsx),只差它不自己叫 React 重畫,由 `onChange` 叫:
 * 才能跟 DndContentSlot 放進同一次更新。
 */
function useRowVirtualizer(options: VirtualizerOptions<HTMLDivElement, Element>) {
  const [virtualizer] = React.useState(() => {
    const v = new Virtualizer(options), measure = v.measureElement
    v.measureElement = (node) => {
      duringCommit(() => {
        measure(node)
        // 瀏覽器正在通知列高時才掛上的列,虛擬化器排到下一格才量:這一格照估計的高排,跟旁邊的列疊到(BL-1461)→ 沒量過的當場量。
        // `observer` 是函式庫沒公開的;它改名時照舊下一格才量,data-table-click-outside-invariant.mjs 的 Q-grown-overlap 會紅
        const index = node && v['observer']?.isDelivering?.() ? v.indexFromElement(node) : -1
        if (index >= 0 && !v.itemSizeCache.has(v.options.getItemKey(index))) v.resizeItem(index, v.options.measureElement(node!, undefined, v))
      })
    }
    return v
  })
  virtualizer.setOptions(options)
  useLayoutEffect(() => virtualizer._didMount(), [virtualizer])
  // 在 React 提交到一半時補寫捲動位置(virtual-core 3.22.5 起會),引出的那一筆重畫跟量列高一樣不當場做:提交完 React 自己會在畫出來之前補上
  useLayoutEffect(() => duringCommit(() => virtualizer._willUpdate()))
  return virtualizer
}

/** 現在幾毫秒 */
const nowMs = () => performance.now()

/** 位置由主執行緒寫(拖直捲軸、捲動鍵、捲到指定列、在捲軸上滾):那一次重畫一定跟新位置一起上畫面,不分批(規格「快滾時分批補列」) */
const noteDriven = (shell: React.MutableRefObject<ShellMoment>) => { shell.current.drivenAt = nowMs() }

/**
 * 由程式決定捲到哪、而瀏覽器自己的翻頁或滾輪動畫還在跑時用:寫一次位置不會停掉那段動畫,瀏覽器把還沒走完的距離加在新的位置上,停在半路
 * (Chromium 147、Firefox 148;WebKit 26.4 寫了就停)。按一次翻頁鍵照舊由瀏覽器滑(馬上就動,不等整頁的列畫完),所以要收掉它。
 * 1. Chromium:overflow 換成 clip 再換回來,那段動畫就停了;同一格裡換完,畫面、焦點、橫捲的位置都不變。這是瀏覽器現在的行為、不是標準寫的:
 *    哪天改了,退成只有第 2 步,一樣到位,只是途中會閃幾張(click-outside 的 Q-edge-mid-page 會先紅)。別的引擎換了沒有用,還多一次排版,不換。
 * 2. 已經送出去的那一兩格會晚到 → 0.3 秒內(至少三格)每一格照目標再寫一次。
 * 表身沒在滑(最近 0.3 秒內沒上下動過,也沒按翻頁、頭尾鍵;`rollAt`)時叫的 focusCell 不走這裡:沒有剩下的距離要收,守著只會把產品接著自己寫的捲動位置蓋掉(2027-01-02)。
 * 放手只寫在這裡:這段時間使用者在頁面任何地方按鍵、轉滾輪、按下指標(含觸控)就不再寫,不拉回去。在最外層先聽到,
 * 表格哪一支鍵盤處理接走那個鍵、是不是虛擬捲動都一樣(2027-01-02 前分兩處寫,試算表的方向鍵、列裡的 Tab、短表的滾輪都漏了)。
 */
const settleScroll = (box: HTMLElement, shell: React.MutableRefObject<ShellMoment>, write: () => void) => {
  const S = shell.current, until = nowMs() + 300
  let left = 3
  if (/Chrom/.test(navigator.userAgent)) {
    box.style.overflow = 'clip'
    void box.offsetHeight
    box.style.overflow = ''
  }
  const off = listen(document, 'keydown wheel pointerdown', () => { S.settle = null }, { capture: true, passive: true })
  const go = S.settle = () => {
    noteDriven(shell)
    write()
    requestAnimationFrame(() => S.settle === go && (left-- > 0 || S.drivenAt < until) && !pointerPressActive(document) ? go() : off())
  }
  go()
}

/** 表身捲到哪。整張藏起來時(切走的分頁籤)瀏覽器回 0,不是捲到最上面 → 沿用藏之前的;當成真的 0 會判成「還在捲」,停下就不補滿了 */
const scrollTopOf = (box: HTMLElement | null, S: ShellMoment) => box?.clientHeight ? box.scrollTop : S.lastOffset ?? 0

/** 閘用的讀數與開關(2026-12-26;只有 scripts/gates/browser/data-table-scroll-cost.mjs 與 data-table-fast-scroll.mjs 會在頁面上放這個物件;正常執行沒有它) */
const renderStats = () => typeof window === 'undefined' ? undefined : (window as unknown as { __dtRowRenderStats?: {
  fresh: number; renders?: number;
  scrollBatch?: boolean; noScrollBatch?: boolean; liteOnSlowScroll?: boolean; dropCellStateDep?: boolean
} }).__dtRowRenderStats

/** 表格外面包了哪幾層:分頁列外那一層、每一列的拖曳層、拖曳容器。不一樣 = 整張表連根節點重新掛上 */
type TableFrame = { pagination: unknown; enableRowDrag: boolean; enableColumnReorder: boolean }
const frameOf = (t: TableFrame) => `${!!t.pagination} ${t.enableRowDrag} ${t.enableRowDrag || t.enableColumnReorder}`
const frameRemounts = (_editingCellId: string, drawn: TableFrame, wanted: TableFrame) => frameOf(drawn) !== frameOf(wanted)

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
function DataTableInner<TData extends RowData>(
  {
    columns: columnTree,
    data, size = 'md', standardRowHeight, verticalAlign, getRowHasExtraContent, maxHeight: maxHeightProp,
    overscan = 5, emptyState, loading = false, enableHover = true, bordered,
    estimateRowHeight, tableOptions, rowActions: rowActionsProp, cellErrors,
    pinnedLeftColumns: pinnedLeftColumnsProp, pinnedRightColumns: pinnedRightColumnsProp, inlineEdit = false,
    selection: selectionProp, defaultSelection, onSelectionChange,
    selectable = false, showSelectAll = true, isRowSelectable, getRowId, getRowAriaLabel,
    preserveSelectionOnFilter = false,
    columnVisibility: columnVisibilityProp, defaultColumnVisibility, onColumnVisibilityChange,
    enableMultiSort = true,
    enableColumnMenu = true,
    onColumnFilterTrigger,
    onCellCommit: onCellCommitProp,
    enableRowDrag: wantsRowDrag = false,
    onRowReorder,
    enableSubRowDrag = false,
    getRowCanDrag,
    getRowDragDisabledReason,
    getRowName,
    canDropRow,
    onRowMove,
    onRowDropRejected,
    rowMoveActions: rowMoveActionsProp = DEFAULT_ROW_MOVE_ACTIONS,
    labels: labelsProp,
    enableColumnResize = false,
    onColumnResize,
    enableColumnReorder: wantsColumnReorder = false,
    onColumnReorder,
    experimentalSpreadsheetOverlay = false,
    experimentalActiveEditorController = false,
    spreadsheetMode = false,
    apiRef,
    pagination: wantedPagination,
    // 外面的 style 要跟根節點自己的(撐滿時的高度上限、標準列高變數)合併,不得留在 ...props:展開時會整個取代那兩項
    className, style, ...props
  }: DataTableProps<TData>,
  ref: React.ForwardedRef<HTMLDivElement>
) {
  // editingCellId: `${rowId}__${columnId}` 標識當前進 edit mode 的 cell;null = 無
  const [editingCellId, setEditingCellId] = React.useState<string | null>(null)
  const editingCellIdRef = useLatest(editingCellId)
  const [, bumpShell] = React.useReducer((x: number) => x + 1, 0)
  const [rowsTick, bumpRows] = React.useReducer(([by, n]: RowsTick, slot: () => void): RowsTick => [slot, by === slot ? n + 1 : 0], [undefined, 0])
  const [dndBox] = React.useState(() => {
    const box: DndContentBox = { rowsTick }
    box.slot = <DndContentSlot box={box} />
    return box
  })
  /** 捲動叫的重畫。兩支同一刻叫,React 放在同一次更新裡;表格先(React 18 的 `ReactDOM.render` 不合併,DndContentSlot 要讀到新內容) */
  const bumpShellTick = React.useCallback(() => {
    const { tick } = dndBox
    if (tick) { bumpRows(tick); tick() } else bumpShell()
  }, [dndBox])
  // 開、關分頁或拖曳,整張表會重新掛上(frameOf);正在編輯時先照舊的畫,編輯結束再換(BL-1347)
  const tableFrame = useHeldWhileEditing(
    { pagination: wantedPagination, enableRowDrag: wantsRowDrag, enableColumnReorder: wantsColumnReorder }, editingCellId, frameRemounts)
  const { pagination, enableRowDrag, enableColumnReorder } = tableFrame
  // L5 分頁 × 高度上限預設(2026-07-06):未顯式傳時 —— 分頁 = 'auto' 自然高度
  // (頁碼是唯一導覽通道,不疊 body 內捲動),
  // 未分頁 = 既有 '400px' 預設不變。顯式傳一律尊重(prop docblock 有完整規則)。
  // 下面的 `height` 是內部的 CSS 上限字串('auto' = 沒有上限),下游一整串判斷都吃它;對外參數叫 `maxHeight`(「尺寸:甲」)。
  const height = maxHeightToCss(maxHeightProp) ?? (pagination ? 'auto' : '400px')
  // 列的搬移(2026-12-04 BL-084 + BL-029;data-table.spec.md「點得到的替代路徑」):開了列拖曳、有寫回回呼 = 每一列的 ⋯ 選單有搬移項。
  // 沒傳 rowActions → DS 自動補一顆只有搬移項的 ⋯(模組層常數,身分穩定:rowActions 輸出快取以函式身分判斷);傳了 → 產品在自己的 ⋯ 裡放 DataTableRowMoveItems
  const treeMove = enableRowDrag && !!onRowMove
  const rowMoveEnabled = enableRowDrag && (!!onRowReorder || !!onRowMove)
  // 選單放哪幾項(BL-257 (e);同 TreeView moveActions):「移到…」只有樹狀模式;重複的只留第一個。以內容當依據 —— 產品每次畫傳新的陣列字面值也不重算
  const rowMoveActionsKey = rowMoveActionsProp.join(' ')
  const rowMoveActions = React.useMemo(
    () => [...new Set(rowMoveActionsKey.split(' ').filter(Boolean) as DataTableRowMoveAction[])].filter((action) => action !== 'move-to' || treeMove),
    [rowMoveActionsKey, treeMove],
  )
  // 一項都不放 = DS 不補 ⋯(空選單沒有意義;同 TreeView `moveActions={[]}`)
  const rowActions = rowActionsProp ?? (rowMoveEnabled && rowMoveActions.length ? autoRowMoveActions : undefined)
  // 主體的字:prop → I18nProvider `data-table` → DS 預設(lib/i18n/README.md「Fallback chain」;DataTableLabels 註解;函式鍵同一條路,BL-086)
  const { t } = useI18n()
  const tableLabels = React.useMemo<DataTableLabels>(() => resolveDataTableLabels(labelsProp, t), [labelsProp, t])
  // 列高只有一種算法(2026-12-04 BL-168 (3)(7);data-table.spec.md「四、行高模式」):每一列 = 取大者(標準列高, 內容 + 內距),
  // 每一格照第一行規則;0.1.0-beta.160 前的「固定、超出截斷」模式(不寫 rowHeight)與「固定表的錯誤列切成自動列」特例都已退場。
  // scripts/gates/static/audit-data-table-row-mode-ssot.mjs 守「原始碼沒有第二種列模式」。
  // 整列置中(`verticalAlign`,2026-12-01 BL-159;data-table.spec.md「四、行高模式」):只給列高不因內容而變的表。不寫 = 自動(可以置中就置中)。
  // 自動時兩種表不置中、照第一行規則靠上:有可編輯欄(看 meta.editable,不是 inlineEdit 那個視覺參數;試算表模式也算)、
  // 有換行欄(meta.wrap;換不換行逐欄決定,2026-12-04 BL-168 (2))。明寫 "middle":可編輯的表退回靠上並開發時警告(甲類寫錯);
  // 有換行欄照做置中(2026-12-11 BL-428 user 選甲),開發時實量、有列比其他置中列高才提醒(下方 BL-416 / BL-428 那段)。
  // 逐列(BL-168 (8)(9)):此刻有格子錯誤、或產品宣告有額外內容(getRowHasExtraContent)的那一列照第一行規則,其他列照整張表 ——
  // 每一列 / 每一格只讀 rowVerticalAlign(唯一呼叫 resolveRowVerticalAlign 的地方)。
  // 擋因、三態決議、警告字句、逐列決議只住 lib/vertical-align.ts(純函式;判定表 = scripts/gates/browser/data-table-invariants.mjs I52)
  // 標頭分組(BL-1580):主體其他地方認的都是一欄一欄,分組只有畫表頭與拖欄位用得到(data-table-column-group.tsx)
  const columns = React.useMemo(() => leafColumnDefs(columnTree) as DataTableColumnDef<TData>[], [columnTree])
  const columnGroups = (columnTree.find((c) => 'groupParts' in c) as DataTableColumnGroupDef<TData> | undefined)?.groupParts
  const middleBlockedBy = middleAlignBlockedBy(columns, { spreadsheetMode })
  const verticalAlignResolved = resolveVerticalAlign(verticalAlign, middleBlockedBy)
  const middleAligned = verticalAlignResolved.middle
  // 交給 DataTableCellContent 的情境(BL-168 (10),user 2026-12-04「甲可以…」):「頭像 + 兩行字」的頭像大小跟整張表的對齊(不是這一列的),尺寸查表跟表格尺寸
  const cellLayout = React.useMemo<DataTableCellLayout>(() => ({ size, tableAlign: middleAligned ? 'middle' : 'top' }), [size, middleAligned])
  const warnMiddleBlocked = verticalAlignResolved.warn
  useDevEffect(() => {
    if (process.env.NODE_ENV !== 'production' && warnMiddleBlocked)
      dsDevWarn('datatable/middle-on-editable', middleAlignWarning(), { subject: dsDevSubjectOf(tableRef.current) })
  }, [warnMiddleBlocked])
  // 放進 Field 當控件 = 整塊控件、寬 = 控件列寬(BL-123;data-table.spec.md「放進 Field」):Field 的控件列是 flex(field.tsx「Control area」),
  // flex 子項的寬是內容寬 → 修前表格縮成欄寬總和、不跟上面的欄位同寬,要產品自己寫 w-full。表格在 Field 裡就撐滿最外層,
  // 欄寬再照 distributeColumnWidths 長滿(column-widths.ts);不在 Field 裡不動。consumer 的 className 排在後面,照樣蓋得過
  //(field.tsx 控件排法「consumer 顯式指定 > primitive 自我宣告 > 預設」;區塊 / 行內的宣告在 `DataTable` 宣告處的 `fieldLayout`)。
  const fillsFieldControl = useFieldContext() !== null
  // ── 產品現做的 props 不換掉列元素快取(2026-12-17,BL-011)────────────────────────────────
  // 產品常直接寫 `pinnedLeftColumns={['id']}`、`onCellCommit={(…) => …}`:每次父層重畫都是新陣列 / 新函式,內容沒變。
  // 拿身分當依賴,釘選狀態 → 三區欄清單 → 列元素快取整串失效(受控選取時勾一列 = 一次父層重畫 = 整張表掛著的列全部重畫)。
  // 釘選清單:內容相同就沿用上一次的陣列。送出回呼:只在事件當下被呼叫、不是 render 輸入 → 經 ref 讀最新的,身分只跟「有沒有傳」走。
  // (tableOptions 見 `tableOptionsEpoch`;列操作的 render prop 見 `DataTableRowActionsRenderContext`。)
  const pinnedLeftColumns = useStableList(pinnedLeftColumnsProp)
  const pinnedRightColumns = useStableList(pinnedRightColumnsProp)
  const onCellCommitRef = useLatest(onCellCommitProp)
  const hasOnCellCommit = onCellCommitProp != null
  const onCellCommit = React.useMemo<typeof onCellCommitProp>(
    () => (hasOnCellCommit ? (rowId, colId, next) => onCellCommitRef.current?.(rowId, colId, next) : undefined),
    [hasOnCellCommit, onCellCommitRef],
  )
  // ── L4 Inline edit state ──
  // Phase 7 D.3 portal Field virtualizer unmount preserve draft(2026-05-10 per codex Q-B4 verdict):
  // Lifted draft state in DataTable — Cell DOM unmount(virtualizer scroll out)時 draft 不丟,
  // mount-back 時 portal Field value=draft 而非 row.value,user 編輯中字保留。
  // draft 生命週期(2026-07-05 D4 fix):cancelCellEdit / commitCell 清 draft;Tab 換格
  // (handleEditTab)先 commit 當前 draft 再換格 — 原註解宣稱「editingCellId 變時 useEffect
  // reset draft」的 effect 從未存在,曾致 Tab 換格後下一格顯示上一格草稿。
  const [editingDraft, setEditingDraft] = React.useState<unknown>(undefined)

  // ── Slice D Step 4 spreadsheet semantics state(2026-05-10) ──
  // selectedCellId:`${rowId}:${colId}` 試算表式選取(click 1)
  // rangeAnchor / rangeFocus:Shift+click range 起點 / 終點(rectangle from anchor↔focus)
  const [selectedCellId, setSelectedCellId] = React.useState<string | null>(null)
  const [rangeAnchor, setRangeAnchor] = React.useState<string | null>(null)
  const [rangeFocus, setRangeFocus] = React.useState<string | null>(null)
  /** 格游標換到這一格、區間從它重新開始;null = 都清掉 */
  const moveCellCursor = React.useCallback((cellId: string | null) => {
    setSelectedCellId(cellId)
    setRangeAnchor(cellId)
    setRangeFocus(null)
  }, [])
  // 事件當下才讀「現在有沒有範圍起點」(格的 Shift+點擊):列元素快取不拿 rangeAnchor 當全表依賴(見「列元素快取」段的每列依賴),
  // 沒重畫的列手上的閉包是舊的,所以經 ref 讀最新值
  const rangeAnchorRef = useLatest(rangeAnchor)
  // 焦點在不在格線區(根節點 / 格內 / 浮層編輯器)—— 格游標框只在 true 時畫,位置由 selectedCellId 保留(見根節點 onFocus)
  const [gridHasFocus, setGridHasFocus] = React.useState(false)
  // 滑鼠按在本表以外 → 游標與區間一起清掉(user 2026-12-23 看過圖後選「取消」;原話與規則住 data-table.spec.md「試算表模式」)。
  // pointerdown 落在 table outer 外
  //  → clear selection + range。內 cell click 由 onClick 自處理(不衝突)。
  // 「外」= **本表**的外框以外(2026-11-03,n2 同族掃 / 交接稽核 G-18):修前寫成 `!target.closest('[data-data-table-outer]')`,
  // 「按在**任何一張**表的外框裡」被當成按在本表裡 —— 同一頁兩張試算表時點另一張表的格,本表的區間底色與游標都留著
  // (點頁面空白卻會清,同一條規則兩種結果);本表裝在另一張表的格子裡時,點外層表格也不清。用「同一類容器的任何一個」
  // 代替「這一個」(M37),與 SelectMenu / InlineEdit 點外判斷同日修的是同一個形狀(lib/composite-field-focus.ts useOwnTreeEvents)。
  // tableRef 宣告在下方;handler 在事件發生時才讀 `.current`,那時早已掛上。閘:scripts/gates/browser/data-table-click-outside-invariant.mjs。
  React.useEffect(() => {
    if (!spreadsheetMode) return
    if (selectedCellId == null && rangeAnchor == null) return
    const handler = (e: PointerEvent) => {
      const target = e.target as Node
      // 點本表外框以外 → clear all selection
      if (!tableRef.current?.contains(target)) {
        moveCellCursor(null)
      }
    }
    return listen(document, 'pointerdown', handler)
  }, [spreadsheetMode, selectedCellId, rangeAnchor, moveCellCursor])
  // 2026-07-05 D4 fix:edit 退出(commit / cancel)後還原 spreadsheet selection 到該 cell +
  // 收回焦點到 table root — 原本只清 editingCellId,editor unmount 後 document.activeElement
  // 掉到 body、selection 不還原 → 每次編輯後鍵盤導覽死巷(方向鍵全滅、必須滑鼠重點),違反
  // datatable-spreadsheet-rfc.md Contract 11「退出後還給 active cell」。
  const restoreCellSelection = React.useCallback((rowId: string, colId: string) => {
    const cellId = `${rowId}:${colId}`
    const home = () => editHome(tableRef.current, cellId, spreadsheetMode)
    // 浮層型編輯器(人員、選項、日期)收起時也會找落點,比下面的 requestAnimationFrame 早:先說好這一格的落點是哪裡,
    // 否則它往後找下一站,停在格子裡的大頭貼、名片自己打開(2026-12-24)
    for (const el of [ownCell(tableRef.current, cellId), tableRef.current?.querySelector('[data-active-editor-host]')]) if (el) claimLanding(el, home)
    if (!spreadsheetMode) {
      // 一般模式(2026-10-13,待辦總帳 Q3d I):編輯結束後焦點回到**打開編輯的那個東西** —— 連結格回鉛筆(同 LinkInput
      // 「Enter / Esc 後焦點給鉛筆」,link-input.spec.md「驗證」3、4)、其他格回那一格(可編輯格本來就是 Tab 停靠點)。
      // 修前直接 return:編輯器卸載後焦點掉到 <body>(keyboard-model-canonical.md「焦點不可因 DOM unmount 掉到 body」)。
      // 只在結算當下焦點還在編輯器裡(鍵盤 Enter / Esc / F2、在浮層清單裡選值)才接手;失焦結算(點了別處、Tab 走了)
      // 的那一刻焦點已經是 body(blur 期間)或別人,不搶 —— 同 LinkInput「只在焦點真的掉了才接手」。
      // 「焦點掉了沒」一律用 lib isFocusLost(2026-11-27,workspace H 組 H16):浮層(DS Dialog / Sheet)裡編輯器卸載後,
      // Radix FocusScope 先把焦點搬到對話框外框 —— 修前只認 body,在浮層裡永遠不接手,焦點停在外框。
      if (isFocusLost(document.activeElement, tableRef.current)) return
    // 編輯中游標一定是空的(enterCellEdit);這時已經有游標 = 同一下已經點到別格(選單、日期那種浮層比那一下的點擊晚收)→ 留在新的那一格
    } else if (editingCellIdRef.current === cellEditId(rowId, colId)) {
      setSelectedCellId((now) => now ?? cellId)
      setRangeAnchor((now) => now ?? cellId)
    } else moveCellCursor(cellId)
    // 等 editor unmount 完成後才收回焦點;焦點已被別的東西接走(user 點了其他 focusable /
    // Tab 換格後下一格 editor autoFocus)時不搶焦點。「掉了」= isFocusLost(含浮層外框接住的那種,H16)。
    requestAnimationFrame(() => {
      if (isFocusLost(document.activeElement, tableRef.current)) home()?.focus(NO_SCROLL)
    })
  }, [spreadsheetMode, moveCellCursor, editingCellIdRef])
  const [cellPicks] = React.useState<CellPicks>(() => new Map())
  // cancel 路徑(Esc / popover dismiss):清 draft、還原 selection(2026-07-05 D4,Contract 11)
  const cancelCellEdit = React.useCallback((rowId: string, colId: string) => {
    setEditingCellId(null)
    setEditingDraft(undefined)
    restoreCellSelection(rowId, colId)
  }, [restoreCellSelection])
  // commit 路徑:送出,收尾同 cancel
  const commitCell = React.useCallback(
    (rowId: string, colId: string, next: unknown) => {
      onCellCommit?.(rowId, colId, next)
      cancelCellEdit(rowId, colId)
    },
    [onCellCommit, cancelCellEdit],
  )
  // 進編輯只有這一個入口:格游標與區間一起清掉,編輯框自己就是那一格的框(stable identity 維持 MemoCellSlot memo 命中)
  const enterCellEdit = React.useCallback((rowId: string, colId: string) => {
    // 浮層編輯器疊在格子上面、格子照樣在:焦點停在格裡的大頭貼上進編輯,名單會把它記成開啟者、收起時還給它、名片自己打開。
    // 先放到這一格的落點再開(Tab 換格時焦點在上一格的編輯器裡,不動它)
    if (experimentalActiveEditorController && !editingCellIdRef.current) editHome(tableRef.current, `${rowId}:${colId}`, spreadsheetMode)?.focus(NO_SCROLL)
    setEditingCellId(cellEditId(rowId, colId))
    moveCellCursor(null)
  }, [spreadsheetMode, moveCellCursor, experimentalActiveEditorController, editingCellIdRef])
  // 2026-07-16 round16:cell「disabled」態廢除(世界級 grid 無 disabled cell;meta.disabled 全庫 0 消費)。
  // 鎖定 cell = `editable:(row)=>false`(= isCellEditable 模型),非灰化 disabled 態。原 isCellDisabled
  // helper + bg-disabled TD 灰化 + isDisabled prop 全移除。
  const [sorting, setSorting] = React.useState<SortingState>(tableOptions?.state?.sorting as SortingState ?? [])

  // ── L3 Column visibility state(controllable)──
  const [columnVisibility, setColumnVisibility] = useControllable<Record<string, boolean>>({
    value: columnVisibilityProp,
    defaultValue: defaultColumnVisibility ?? {},
    onChange: onColumnVisibilityChange,
  })

  // ── L2 Selection state ──
  const enabled = selectable !== false
  const mode = selectable === 'single' ? 'single' : 'multi'
  // 有沒有「全選」(表頭全選勾選框 + Cmd/Ctrl+A,同一個動作;BL-408):只有多選才有,產品可用 showSelectAll={false} 收掉。
  // 表頭格與鍵盤兩處只讀這一個值(單選與收掉全選的多選,表頭選取格畫法相同)。
  const selectAllEnabled = mode === 'multi' && showSelectAll
  // 受控值直接用 consumer 傳進來的物件,不在這裡另做新物件(2026-09-08 捲動卡頓根因之一,Codex R6 第 2 步時抓到:
  // 當時把 string[] 簡寫正規化成新物件,controlled 模式下 `selection` 身分每步都變 → toggleRow / 列元素快取 /
  // 一切依賴 selection 的 memo 每步失效 → 整張表每個滾輪刻度重繪。2026-11-16 簡寫移除後不再需要正規化)。
  const [selection, putSelection] = useControllable<DataTableSelection>({
    value: selectionProp,
    defaultValue: defaultSelection ?? { mode: 'include', ids: [] },
    onChange: onSelectionChange,
  })
  const pickSelection = usePick(selection, putSelection)
  const selectionRef = useLatest(selection)
  const setSelection = React.useCallback((next: DataTableSelection | ((now: DataTableSelection) => DataTableSelection)) =>
    pickSelection(typeof next === 'function' ? next(selectionRef.current) : next), [pickSelection, selectionRef])
  // Shift-click anchor:存最後一次「單擊」的 row id,shift-click 時做區間選
  const anchorRowIdRef = React.useRef<string | null>(null)

  // 注入 checkbox column(L2 selection;L4 row drag handle 不佔 column,absolute 浮在 row 左 border)
  // 順序:[__select__?, ...consumer columns]
  // **Column resizable canonical**(2026-05-05 user E rule):per-column `enableResizing` flag
  //   決定 width 行為(getCanResize=true → fixed / false → flex 1 1 0%)。**無 auto-default**
  //   "last column !resizable" — consumer 顯式設(對齊 user 拒絕 `autoFillLastColumn` 的決策,轉述)。
  //
  // **2026-05-06 v14.3 DS canonical width API**:consumer 寫 `meta.width` / `meta.minWidth` /
  //   `meta.maxWidth`(DS-internal naming,避開跟 `size: 'sm'|'md'|'lg'` density 命名衝突)。
  //   此 pre-process 把 meta 值 copy 到 root size/minSize/maxSize,確保 TanStack column
  //   resize state 正常運作。**meta 一律勝出**(2026-11-16):寫了 meta.width / minWidth / maxWidth 就蓋掉同一欄的
  //   TanStack root `size` / `minSize` / `maxSize` —— 欄寬的公開寫法只有 meta 這一套;舊的「root 有寫就以 root 為準」
  //   理由只有相容,已移除(props-naming.md「相容政策」;登記變更帳本 ds-changes.json)。型別上不擋 root size:
  //   TanStack 的 ColumnDef 每一型都宣告 `size?: number`,用 Omit / never 擋會讓每個型別標成 ColumnDef 的欄陣列
  //   (含 columnHelper 產出的)全部編譯失敗,不管有沒有寫 size。
  // 有 `meta.type`、沒自帶 `sortFn` 的欄掛該型比法(`./lib/column-sorting.ts`,理由在其檔頭;spec「七、Column Type」排序表);select / multiSelect 帶 `meta.options`(照選項順序)。
  // v9 起欄定義的比法欄位叫 `sortFn`(v8 `sortingFn`;TanStack v9 升級指南「Rename sorting APIs」)。
  const dsProcessedColumns = React.useMemo<ColumnDef<DataTableFeatures, TData>[]>(() => {
    const prepare = (c: DataTableColumnDef<TData> | DataTableColumnGroupDef<TData>): ColumnDef<DataTableFeatures, TData> => {
      if (c.columns) return { ...c, columns: (c as DataTableColumnGroupDef<TData>).columns.map(prepare) } as ColumnDef<DataTableFeatures, TData>
      const meta = c.meta as { width?: number; minWidth?: number; maxWidth?: number; type?: ColumnType; options?: ReadonlyArray<{ value: unknown }> } | undefined
      if (!meta) return c as ColumnDef<DataTableFeatures, TData>
      const cAny = c as { sortFn?: unknown }
      return {
        ...c,
        ...(meta.width !== undefined && { size: meta.width }),
        ...(meta.minWidth !== undefined && { minSize: meta.minWidth }),
        ...(meta.maxWidth !== undefined && { maxSize: meta.maxWidth }),
        ...(meta.type !== undefined && cAny.sortFn === undefined && { sortFn: sortFnForColumnType<TData>(meta.type, meta.options) }),
      } as ColumnDef<DataTableFeatures, TData>
    }
    return columnTree.map(prepare)
  }, [columnTree])

  const columnsWithSelection = React.useMemo(() => {
    if (!enabled) return dsProcessedColumns
    const selectCol: ColumnDef<DataTableFeatures, TData, any> = {
      id: SELECT_COL_ID,
      size: 40,
      enableSorting: false,
      enableResizing: false,
      enableHiding: false,  // selection col 不能藏(L3 column visibility)
      header: 'Select',  // header cell 由下方自訂 render 取代
      cell: () => null,  // body cell 由下方自訂 render 取代
    }
    return [selectCol, ...dsProcessedColumns]
  }, [dsProcessedColumns, enabled])

  // pinned-left 自動加 __select__(__select__ 永遠最左)
  const requestedPinnedLeft = React.useMemo(() => {
    const list = pinnedLeftColumns ?? []
    return enabled ? selectColumnFirst(list) : [...list]
  }, [pinnedLeftColumns, enabled])
  // **凍結欄 RWD**(2026-12-04 BL-005;規則與出處 data-table.spec.md「Left / Right 區」、純函式 `lib/pinned-fit.ts`):表格框寬扣掉左凍結區與右區後
  // 可捲動區不到門檻 → 從最右邊的左凍結欄逐欄解凍,夠寬恢復。這一刻留幾欄由下方(右區寬算出來之後)的 layout effect 算,null = 全留。
  // 產品傳的 pinnedLeftColumns 不變;選取欄永遠留著。
  const [pinnedLeftKept, setPinnedLeftKept] = useMeasuredState<number | null>(null)
  const effectivePinnedLeft = React.useMemo(
    () => (pinnedLeftKept == null || pinnedLeftKept >= requestedPinnedLeft.length ? requestedPinnedLeft : requestedPinnedLeft.slice(0, pinnedLeftKept)),
    [requestedPinnedLeft, pinnedLeftKept],
  )

  // columnOrder 自動加 __select__ 在最前:consumer 傳的 columnOrder 通常只列 data
  // columns,TanStack 會把不在 order 的 column 推到末位 → 同步幫他補上
  const userColumnOrder = tableOptions?.state?.columnOrder
  const effectiveColumnOrder = React.useMemo(() => {
    return userColumnOrder && enabled ? selectColumnFirst(userColumnOrder) : userColumnOrder
  }, [userColumnOrder, enabled])

  // 注意:`...tableOptions` 必 spread 在 `state` 前,否則 user 傳的 tableOptions 會
  // 整個 override 掉我們組的 state(含 __select__ 自動 pinning + columnOrder 注入)。
  // 之前 bug:checkbox column 跑到右邊 = 此處 spread 順序錯。
  // ── L5 分頁 state(2026-07-06)──────────────────────────────────────────────
  // 共用模式(user 拍板):<Pagination> 獨立元件為頁碼視覺 SSOT,DataTable 內建接 TanStack
  // 分頁模型消費它
  // (分頁 render 在元件 JSX 內)。
  const paginationEnabled = !!pagination
  const paginationOpts = typeof pagination === 'object' ? pagination : undefined
  // `pageSize`、`defaultPage` 是初始值 = 打開分頁那一刻的值:執行中才打開也算,不是表格第一次掛上時的;
  // 使用者自己選的筆數、翻到的頁另外記,關掉分頁再打開也留著(BL-1364)
  const [pickedPageSize, setPickedPageSize] = React.useState<number>()
  const [opened, setOpened] = React.useState({ paged: paginationEnabled, opts: paginationOpts })
  if (opened.paged !== paginationEnabled) setOpened({ paged: paginationEnabled, opts: paginationOpts })
  const pageSizeState = pickedPageSize ?? opened.opts?.pageSize ?? 20
  // 1-based 對外(對齊 Pagination);餵 TanStack state 時換算 0-based
  const [pickedPage, setCurrentPage] = useControllable<number | undefined>({
    value: paginationOpts?.page,
    defaultValue: undefined,
    onChange: paginationOpts?.onPageChange as ((page?: number) => void) | undefined, // 只會帶頁碼
  })
  const wantedPage = pickedPage ?? opened.opts?.defaultPage ?? 1
  // 資料變少、要的那一頁不在了 → 畫最後一頁(下方「頁碼夾回」在同一次重畫裡設)
  const [lastPage, setLastPage] = React.useState(Infinity)
  const currentPage = Math.min(wantedPage, lastPage)
  const paginationState = React.useMemo(
    () => (paginationEnabled ? { pageIndex: currentPage - 1, pageSize: pageSizeState } : undefined),
    [paginationEnabled, currentPage, pageSizeState],
  )

  // TanStack 的 memo 用「依賴的身分」判斷要不要重算:這兩個 state 物件若每次 render 都重組,分頁 row model 每步重算 →
  // `rows` 換身分 → 列元素快取整批失效(2026-09-08 roadmap 實測每步 84 列全部重繪的元兇);memo 成穩定身分。
  // v9 釘選用邏輯方位 start / end(v8 left / right;TanStack v9 升級指南「Replace physical column pinning with logical pinning」)。
  // DataTable 只支援由左到右,start = 左、end = 右;公開參數名(`pinnedLeftColumns` / `pinnedRightColumns`)不變。
  const wantedPinning = React.useMemo(
    () => ({ start: effectivePinnedLeft, end: pinnedRightColumns ?? EMPTY_COLUMN_IDS }),
    [effectivePinnedLeft, pinnedRightColumns],
  )
  // 正在編輯的那一格屬於要換區的欄(自動解凍 / 恢復、產品改凍結欄)→ 先照舊的畫、等編輯結束再換(BL-1346):換區會把整格重新掛上,
  // 打到一半的字就丟了、之後存下的也是錯的(同「編輯中不會被捲走」)。換到下一格的那一刻也算結束:新的編輯器還沒有字,直接在新的區掛上
  const columnPinningState = useHeldWhileEditing(wantedPinning, editingCellId, editingCellMovesRegion)
  // 編輯釘選欄的格子時,捲動盒那一側的 scroll-padding 歸零(BL-1355):輸入框拿到焦點與打字時,瀏覽器會把**游標**捲進來,這一步不看
  // scroll-margin(實測:掛著負的 scroll-margin 照樣捲;聚焦時叫它不捲,打字時也捲)→ 橫向整個捲走。這一格黏在邊上、本來就看得到,不必讓。
  // 跟編輯器同一次 commit 寫上去:瀏覽器先捲才發聚焦事件,等事件來不及。不寫成 :has(:focus):捲動盒上的 :has() 會讓每插 / 拔一列都重算整張表的樣式。
  const editingIn = (side: 'start' | 'end') => editingCellId != null && columnPinningState[side].some((id) => editingCellId.endsWith(cellEditId('', id)))
  const editingLane = editingIn('start') ? 'scrollPaddingLeft' : editingIn('end') ? 'scrollPaddingRight' : null
  // 這一欄在哪一區;欄只在自己那一區裡換位(凍結區的順序由釘選清單決定,換到別區畫面不會動)
  const columnZoneOf = React.useCallback(
    (id: string) => (columnPinningState.start.includes(id) ? 'start' : columnPinningState.end.includes(id) ? 'end' : 'center'),
    [columnPinningState],
  )
  // v9:`useTable` 每次 render 回傳一個新的包裝物件(`{ ...table, options, state }`,@tanstack/react-table 9.3.7 `useTable.js`),
  // 方法與 `store` 指向同一個核心表格。本檔的 memo 與列元素快取把 `table` 當依賴(v8 的表格身分固定),所以改拿第一次的那一份當穩定把手
  // (下方 `table`);讀狀態一律走 `table.store.state`(即時值,render 中讀到的就是這次 render 的受控 state),
  // 不讀包裝上的 `state` / `options` 快照(第一次的包裝物件上那兩個欄位是舊值,本檔不讀)。
  // 重畫照舊:`useTable` 內部以 useSelector 訂閱全部已註冊的狀態,任一狀態變動都會讓本元件重畫(與 v8 useReactTable 相同)。
  const tableInstance = useTable({
    // 資料一變不收合展開列(v8 行為;放在 tableOptions 之前,產品要 v9 預設可傳 `autoResetExpanded: true`)。
    // v8 8.21.3 只在分組列模型變動時重設展開(`build/lib/utils/getGroupedRowModel.js:137`,DataTable 不註冊分組);
    // v9 9.3.1 改成核心列模型一變就排程重設(`dist/core/row-models/createCoreRowModel.js:20` →
    // `features/row-expanding/rowExpandingFeature.utils.js:30`,預設 `!manualExpanding`)—— 不關掉的話,樹狀搬移寫回資料後整棵樹收合
    // (2026-12-13 BL-011 升級時 data-table-invariants T2–T12 抓到)。
    autoResetExpanded: false,
    ...tableOptions,
    features: dataTableFeatures,
    data, columns: columnsWithSelection,
    state: {
      sorting, columnVisibility,
      ...tableOptions?.state,
      // columnPinning + columnOrder 在 user state 後 override,確保 __select__ 永遠左
      columnPinning: columnPinningState,
      ...(effectiveColumnOrder && { columnOrder: effectiveColumnOrder }),
      // L5 分頁:必在 ...tableOptions?.state 之後 spread(同 columnPinning override 理由——
      // 防 user state 蓋掉內建接線);頁碼變更由 <Pagination onPageChange> 驅動,不走 TanStack 內部 setter
      ...(paginationState && { pagination: paginationState }),
    },
    enableMultiSort,
    // **#1 fix(2026-05-04)**:chain user `tableOptions.onSortingChange`(spread 在前被 override = 之前 bug)
    // 同 onColumnVisibilityChange:both internal setState + forward 給 user external state
    onSortingChange: (updater) => {
      setSorting(updater)
      tableOptions?.onSortingChange?.(updater)
    },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === 'function' ? updater(columnVisibility) : updater
      setColumnVisibility(next)
      tableOptions?.onColumnVisibilityChange?.(updater)
    },
    // 列模型(排序 / 展開 / 篩選 / 分頁)在功能集合裡註冊(`./lib/table-features.ts`)。
    // L4 nested rows:consumer 透過 tableOptions.getSubRows + state.expanded forward。
    // L5 分頁:沒開分頁時略過分頁列模型(TanStack 官方:pagination 與 virtualization 為互斥替代策略;v8 是條件掛載列模型,
    // v9 功能在建表時就固定,改用 `manualPagination` 略過 —— 理由見 table-features.ts 檔頭)。
    manualPagination: !paginationEnabled,
    getRowId: getRowId,
    // 欄寬:TanStack 內部管 columnSizing state(uncontrolled),把手拖拉中直接寫它、欄位即時跟著動;
    // `columnSizingState` 變動透過 useEffect 觀測 + 呼 callback。
    //
    // 前 v11 用 `onColumnSizingChange` 接管 updater 但忘了 setColumnSizing,導致 state 永遠不變動 →
    // column.getSize() 永遠回初始值 → drag visual 完全沒效果(user 報 "drag 沒反應")。本 v13.2 改回
    // tanstack uncontrolled state(預設行為)+ useEffect 觀測 columnSizing 變動 fire callback。
  })
  // 穩定把手(理由見上方 `tableInstance` 註解):方法與 store 都在核心表格上,第一次的包裝物件就夠用。
  const table = React.useRef(tableInstance).current

  // ── 表頭排序(2026-11-03 立,2026-11-11 user R16 定案改寫;判定的唯一住所 = lib/sort-cycle.ts `nextSorting`)──────────────
  // 表頭點擊、表頭 Enter / Space(含 Shift)、⌄ 欄位選單三項都經這一支,呼叫端只說「使用者對哪一欄做了什麼」(`SortAction`),
  // 不自己判斷:以**表格此刻的排序**(受控時 = consumer 的 state,也就是排序面板寫的那一份)算出下一個,
  // 用**值**(不是 updater)交給 TanStack → 上面的 onSortingChange:內部 state 與 consumer 拿到同一個值,不會各自從舊值推出兩個答案。
  // 播報拿的「之前」就是交給 `nextSorting` 的同一個值(不另外推)。
  // 修前走 TanStack 內建 `getToggleSortingHandler`:一般點擊多重排序的最後一欄不清掉其他欄、數字 / 人員欄第一下是降冪(見 sort-cycle.ts 檔頭)。
  const [sortAnnouncement, setSortAnnouncement] = React.useState('')
  // 拖過欄之後放開的那一下 click 不算點表頭
  const [columnDragRelease] = React.useState(createDragReleaseGuard)
  const applyHeaderSorting = (columnId: string, action: SortAction) => {
    const previous = table.store.state.sorting ?? []
    const next = nextSorting(previous, columnId, action)
    table.setSorting(next)
    setSortAnnouncement(sortChangeAnnouncement(previous, next, columnId, (id) => {
      const column = table.getColumn(id)
      return column ? columnAccessibleName(column) : id
    }, tableLabels))
  }

  // v13.2:onColumnResize callback 透過 useEffect 觀測 columnSizing state 變動 fire(uncontrolled state pattern)
  // 2026-07-06 D3 fix:兌現 prop docblock「commit-on-pointerup,非 live」契約 —
  // drag 中 columnSizing 每 mousemove 變一次(視覺即時跟動,
  // 保留),原 effect 無 gate → callback 每 mousemove fire 一次;docblock 明文建議 consumer
  // 在此 callback 做 width persistence(localStorage / URL / API)= 每 mousemove I/O。
  // → 拖拉中不 fire、也不推進 snapshot(保留 drag 前基準),放開才 fire 一次最終寬度(下方 `liveColumnResizeRef`)。
  const columnSizingState = table.store.state.columnSizing
  const prevColumnSizingRef = React.useRef(columnSizingState)
  // 2026-09-02 SSOT 收斂:欄寬把手改消費 patterns/resize-handle(與 AgentPanel 同元件),拖拉中的
  // live 更新不再經 TanStack getResizeHandler → 以本 ref 標記「拖拉中」讓下方 effect 不 fire;放開 / 鍵盤每步由 onValueCommit 解除。
  // onColumnResize 只有下方 effect 一個出口:跟上次通知的寬不同才 fire(「自動調整寬度」原本自己又 fire 一次;到了上限再按 End 也 fire)。
  const liveColumnResizeRef = React.useRef(false)
  // 用指標拖欄寬的期間,列照「開始拖那一刻」的欄寬快取、不重畫;被拖那一欄的格子寬由下方 layout effect 直接寫(2026-12-22)。
  // 為什麼:欄寬是列元素快取的全表依賴,每動一步整張表掛著的列全部重畫。
  // AG Grid 同一個做法:欄寬變了只對那一欄的格子寫 `width`
  // (https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts)。
  // null = 沒有在拖。鍵盤調整與「自動調整寬度」不經過這裡(一次一步,照舊重畫)。
  const pointerResizingRef = React.useRef(false)
  const holdingSizingRef = React.useRef<typeof columnSizingState | null>(null)
  const [heldColumnSizing, setHeldColumnSizing] = React.useState<typeof columnSizingState | null>(null)
  const rowColumnSizing = heldColumnSizing ?? columnSizingState
  React.useEffect(() => {
    if (!onColumnResize) return
    if (liveColumnResizeRef.current) return
    const prev = prevColumnSizingRef.current
    Object.keys(columnSizingState).forEach(id => {
      if (columnSizingState[id] !== prev[id]) {
        onColumnResize(id, columnSizingState[id])
      }
    })
    prevColumnSizingRef.current = columnSizingState
  }, [columnSizingState, onColumnResize])

  const { rows } = table.getRowModel()
  // 載入中而且還沒有資料列(`loading`,BL-723):表身畫骨架、不畫空狀態;其餘照「有資料」畫(左右釘選面板、凍結線、欄寬),
  // 所以載入完列換進來時表頭與欄位不動。有資料列時 `loading` 不改畫面(data-table.spec.md「十三、狀態處理職責邊界」)。
  const loadingBody = loading && rows.length === 0
  const isEmpty = rows.length === 0 && !loadingBody
  /** 分頁列此刻畫不畫:空表、載入中還沒有資料列時不畫(BL-723) */
  const showsPaginationBar = paginationEnabled && rows.length > 0

  // L5 分頁的頁碼夾回:filter / data 縮小時 TanStack 不自動 clamp 當前頁(會停在空頁)。畫的當下就夾,不等畫完再改(2026-12-28):
  // 等的話會先畫一次「沒有資料」、分頁列拆掉重掛,這時才要接焦點的(收起上層)也找不到那一列。
  const shownPage = Math.min(wantedPage, (paginationEnabled && table.getPageCount()) || Infinity)
  if (!Object.is(shownPage, currentPage)) setLastPage(shownPage) // 頁碼可能是 NaN(產品從網址讀不成數字):用 !== 會一直不相等、重畫到丟錯
  React.useEffect(() => {
    if (currentPage < wantedPage) setCurrentPage(currentPage) // 告訴管頁碼的人
  }, [currentPage, wantedPage, setCurrentPage])
  /** 樹狀的試算表模式:根節點是 `treegrid`,列帶層級(data-table.spec.md「ARIA / Pattern」) */
  const isTreeGrid = spreadsheetMode && !!tableOptions?.getSubRows
  const hasHeightConstraint = height !== 'auto'
  // Fill-parent mode:height='100%' / '100vh' 百分比 / 視口語義 → outer flex column + body flex-1 撐滿。
  // 固定 px/rem 仍維持 maxHeight cap 行為(資料少 = 內容高度,資料多 = 上限後 scroll)— 對齊既有 stories 預期。
  // 不收 'fill'(2026-12-10 BL-379 L-01):規格「二、高度模式」明寫不用這個字(全 DS 的 fill 是「永遠撐滿」),修前收進來再原樣送進
  // max-height = 無效 CSS;現在它跟其他不是 CSS 長度的字串一樣,由下方開發期警告指出來。
  const isFillHeight = /^(100%|100vh)$/.test(height)
  useDevEffect(() => {
    if (process.env.NODE_ENV === 'production' || height === 'auto' || typeof CSS === 'undefined' || CSS.supports('max-height', height)) return
    dsDevWarn('datatable/max-height-invalid', `[DataTable] maxHeight=${JSON.stringify(maxHeightProp)} 不是有效的 CSS 長度,瀏覽器會丟掉這個上限;要以父層格子為上限用 "100%",不要上限用 "none"(data-table.spec.md「二、高度模式」)`, { subject: dsDevSubjectOf(tableRef.current) })
  }, [height, maxHeightProp])
  // **Virtualization threshold(2026-05-07 v15.9 Bug G fix)**:小資料集 skip 虛擬化。
  // Root cause:虛擬化器(TanStack Virtual)`getVirtualItems()` 在 scrollElement
  // 還沒 mount(first render,centerBodyRef = null)時會返回空陣列 →「0 row → N row」
  // 跨 frame transition,user 看到:table 從矮長高 + 資料慢慢露出(轉述)。≤ 30 rows
  // direct render 完全 bypass 此 race,且小資料下虛擬化沒效益(浪費 reflow)。
  // 需要時才開虛擬化。
  // 規則與 consumer 什麼時候傳 height 的判斷住 data-table.spec.md「二、高度模式」;教學頁與範例說明引同一個數字(閘 data-table-tree-view-doc-invariant P2)。
  const VIRTUAL_THRESHOLD = 30
  // L5 分頁互斥:分頁後每頁 rows ≤ pageSize,虛擬化無效益(TanStack 官方:兩者為互斥替代策略)
  const useVirtual = !paginationEnabled && hasHeightConstraint && rows.length > VIRTUAL_THRESHOLD
  const hasRowActions = !!rowActions

  // 欄頭 id 的前綴:欄寬把手以 `aria-controls` 指向自己那一欄的欄頭(APG Window Splitter,https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/;同頁兩張表欄 id 相同也不撞)
  const headerIdBase = React.useId()

  // Refs
  const tableRef = React.useRef<HTMLDivElement | null>(null)
  // 分頁列收掉(0 筆、載入中)時,握在裡面的焦點交給表格本身(BL-1358;React 拆節點之前先解 ref)
  const barRef = React.useRef<HTMLDivElement | null>(null)
  const bindBar = React.useCallback((bar: HTMLDivElement | null) => {
    if (!bar && barRef.current) relayFocusFromDetachingBar(barRef.current, () => tableRef.current, () => barRef.current)
    barRef.current = bar
  }, [])
  // 哪幾欄凍結變了(自動解凍 / 恢復、產品改凍結欄)→ 那幾欄換到另一區、整格重新掛上:趁舊的還在畫面上記下握著焦點的是哪一顆,
  // 換完接回同一顆(data-table-removal-focus.ts;BL-1337)。effect 裡才記就太晚,那時舊的已經拆掉。開、關分頁或拖曳(整張表重新掛上)也一樣(BL-1347)
  const frame = frameOf(tableFrame)
  // 格子錯誤出現或消失(錯誤那一格多包一層)、資料或欄換了(那一格變成不能改,鉛筆、勾選框跟著收掉)也會拆掉握著焦點的那一顆
  const shownColumns = table.getVisibleLeafColumns().map((c) => c.id).join()
  const heldFocus = React.useRef({ pinning: columnPinningState, frame, shownColumns, cellErrors, data, columns, restore: null as ReturnType<typeof holdFocusAcrossRegions> })
  const { current: drawn } = heldFocus, remounts = drawn.pinning !== columnPinningState || drawn.frame !== frame || drawn.shownColumns !== shownColumns
  if (remounts || drawn.cellErrors !== cellErrors || drawn.data !== data || drawn.columns !== columns) {
    // eslint-disable-next-line repo/no-ref-write-in-render -- 要趁舊的還在畫面上記,提交時已經拆掉;那一遍被丟掉、凍結欄又不同的話會重記(2026-12-27 新增)
    heldFocus.current = { pinning: columnPinningState, frame, shownColumns, cellErrors, data, columns, restore: tableRef.current && holdFocusAcrossRegions(tableRef.current, () => barRef.current, remounts ? 'region' : drawn.cellErrors !== cellErrors ? 'cell' : 'data', spreadsheetMode) }
  }
  useLayoutEffect(() => { if (tableRef.current) heldFocus.current.restore?.(tableRef.current); heldFocus.current.restore = null }, [columnPinningState, frame, shownColumns, cellErrors, data, columns])
  const composedTableRef = useComposedRefs<HTMLDivElement>(tableRef, ref)
  // 整張表重新掛上時節點全換:盯著根節點、捲動盒的 effect 都要帶 `frame` 重接,不然從此只盯著舊的,外框再變寬、換密度都不會重量(2026-12-27,BL-011)
  useTableUnderlay(tableRef, frame)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const centerHeaderRef = React.useRef<HTMLDivElement>(null)
  const centerBodyRef = React.useRef<HTMLDivElement>(null)
  /**
   * 佔版面的直捲軸寬。欄寬由 distributeColumnWidths 算一次、兩邊寫同一個整數,不需要補償;
   * 這個值用來從可分的寬裡扣掉直捲軸、讓右釘選區讓過直捲軸(data-table.spec.md 六之二不變條件 (6)(7))。
   * 不用 `scrollbar-gutter: stable`:那會在沒有捲軸時也永久預留 15px,content-fit 看起來像恆有捲軸。
   *
   * 世界級對照(2026-09-03 讀 AG Grid v33.3.2 第一手原始碼,經跨模型獨立取證;
   * https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L28-L60、
   * https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L428、
   * https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts#L117-L135):
   * **結構性免疫來自「寬度只算一次」,不是來自「把 header 塞進捲動容器」** —— 這兩件事
   * 是分開的,先前這段註解把它們綁在一起是錯的:
   * - AG Grid v33.3.2(2026-09 時對照的那一代,見 data-table.spec.md「對照基準的版本政策」)的 header **就是獨立 viewport**,由 `GridBodyScrollFeature`
   *   同步 `scrollLeft`(跟我們一樣);而欄寬同時只算一次存進 `AgColumn.actualWidth`
   *   (唯一寫入口 `setActualWidth`,進門先夾 min 再夾 max),`HeaderCellCtrl.setupWidth` 與
   *   `CellPositionFeature.onWidthChanged` 各自訂閱同一個 `widthChanged`、各自讀同一個
   *   `getActualWidth()` 寫成 inline px。**兩邊沒有任何 `flexGrow`**(`.ag-cell` 是
   *   `position:absolute` + inline px)→ 分歧在結構上不可能發生。
   * - **更正(2026-09-04 對抗式稽核)**:假捲軸 **v33 就有**(`fakeVScrollComp.ts` /
   *   `fakeHScrollComp.ts` / `abstractFakeScrollComp.ts` 都在 v33.3.2 的目錄樹裡,且出現在
   *   `gridBodyComp` 的 template)。v36(2026 重寫)追加的只是「header 併進 body 同一個 scroller」。
   *   兩者都與能不能對齊無關,只改變捲軸的視覺落點。spec.md:139 一直寫對,是這段註解沒同步。
   * 亦即:我們現在的「算一次 + 兩邊寫同一個整數 + spacer 補 header 內容寬」就是 v33 的模型本身,
   * 不需要為了對齊去改捲動容器結構。詳 spec 不變條件 (6)(7)。
   * 另兩家同型前例(隱藏原生捲軸 + header 尾端補等寬):MUI X DataGrid 的 `GridScrollbarFillerCell`
   * (寬 = `var(--DataGrid-hasScrollY) * var(--DataGrid-scrollbarSize)`,
   * https://github.com/mui/mui-x/blob/v8.5.0/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L767-L768)、
   * Handsontable 表頭浮層的 `width -= getScrollbarWidth(rootDocument)`
   * (https://github.com/handsontable/handsontable/blob/15.3.0/handsontable/src/3rdparty/walkontable/src/overlay/top.js#L195-L197)。
   */
  // 2026-12-13 BL-011 第 2 步:上面說的縱軸補償(`hScrollbarGutter`,釘選區的透明讓位下邊框)已退場 —— 三區在同一個直向捲動盒裡,
  // 可視列高天生相等;水平捲軸改成表身下方一整條原生代理(見 BODY)。代理的厚度 = 這台機器的傳統捲軸厚度(探針量,overlay 捲軸 = 0)。
  const [hScrollThickness, setHScrollThickness] = useMeasuredState<number>(0)
  /** 三區內容寬是否超過捲動盒可視寬(有才畫代理捲軸)。 */
  const [hasHOverflow, setHasHOverflow] = useMeasuredState<boolean>(false)
  const hScrollProbeRef = React.useRef<HTMLDivElement>(null)
  /**
   * Header 內容尾端要補的 spacer 寬 = center body 垂直捲軸佔掉的寬度。
   * **不是 padding,是內容寬**:欄寬已是絕對值,加寬容器不會改變欄寬,只會延長可捲動內容 ——
   * 這樣 header 與 body 的水平捲動範圍才相等(否則捲到最右端 header 會少 15px 而落後)。
   * 這就是 AG Grid v33 `CenterWidthFeature` 的 `addSpacer`:
   * `if (relevantWidth === 0 && scrollVisibleSvc.verticalScrollShowing) totalWidth += scrollVisibleSvc.getScrollbarWidth()`
   * (https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/centerWidthFeature.ts#L48-L53)。
   */
  const [vScrollbarSpacer, setVScrollbarSpacer] = useMeasuredState<number>(0)
  const pinnedRight = vScrollbarSpacer - PINNED_RIGHT_OUTSET_PX
  const pinnedRightBacking = (
    <div aria-hidden className="dtStickyLane" style={{ position: 'sticky', right: pinnedRight - PINNED_RIGHT_BACKING_PX, zIndex: 2, width: 2 * PINNED_RIGHT_BACKING_PX, flex: '0 0 auto', marginLeft: -2 * PINNED_RIGHT_BACKING_PX }} />
  )
  /** 單盒結構:表頭(在捲動盒裡黏頂)的高 —— 盒高要加上它、直向代理捲軸從它下緣開始(AG `.ag-body-vertical-scroll-start-spacer`)。 */
  // 第一次畫就先用列高的 token(一行的表頭跟列一樣高),量到不一樣再換。先當 0 的話盒子少一個表頭高,量到後長高,虛擬化器要等尺寸通知才知道,
  // 第一格之後整張表又畫一輪(500 列多 5–9 毫秒,BL-1418)。接手伺服器畫好的那一次照伺服器的 0:React 接手時不改寫不一樣的行內樣式,盒子會一直矮一截
  const takingOver = React.useSyncExternalStore(neverChanges, () => false, () => true)
  const [firstHeaderH] = React.useState(() => (takingOver ? 0 : readTableRowPx(document.documentElement, size) ?? 0))
  const [agHeaderH, setAgHeaderH] = useMeasuredState<number>(firstHeaderH)
  /** 單盒結構:捲動盒直向捲得動(有才畫直向代理)、以及直向代理內層要多高(= 捲動盒內容高 − 表頭高)。 */
  const [hasVOverflow, setHasVOverflow] = useMeasuredState<boolean>(false)
  // 直向代理內層的高直接寫 DOM、不經 React(AG `fakeVScrollComp` 同樣直接設內層高):列高量測回填會一路改捲動盒內容高,
  // 經 state 的話每一次都要整張表重畫一輪(捲動中由 ResizeObserver 觸發、排在下一個工作)。代理掛上時由 callback ref 補寫目前的值。
  const vScrollContentHRef = React.useRef(0)
  const vProxyContentElRef = React.useRef<HTMLDivElement | null>(null)
  const vProxyContentRef = React.useCallback((el: HTMLDivElement | null) => {
    vProxyContentElRef.current = el
    if (el) el.style.height = `${vScrollContentHRef.current}px`
  }, [])
  /** 單盒結構:直向代理捲軸(AG `fakeVScrollComp`,aria-hidden)。 */
  const vProxyRef = React.useRef<HTMLDivElement | null>(null)
  /**
   * 按著直捲軸的這一趟(`rows` = 按下時有幾列;`from` = 按下時的位置;`at` = 上次讀到的位置;`end` = 在最底;`waits` = 放開後等了幾輪),放開、停下來才清掉。
   * 換行表的列畫出來才量得到真高,內容越捲越長:內層高跟著變,拇指就在滑鼠底下往回縮,拖到軌道底了表還在半路。
   * 所以這一趟內層高不動,拇指剩下的路對到表剩下的內容,到了最底就一直貼著底;清掉時才換回真的高。
   */
  const vBarRef = React.useRef<{ rows: number; from: number; at: number; end?: boolean; waits?: number } | null>(null)
  /** 兩條代理捲軸與捲動盒:我們上次替那一邊寫的位置(讀回的實際值);使用者把那一邊捲到別處之後 = null(判法見下方 `isOwnScroll`)。 */
  const syncedScrollRef = React.useRef<Record<'proxyX' | 'proxyY' | 'boxY', number | null | undefined>>({ proxyX: null, proxyY: null, boxY: null })
  /** 單盒結構:捲動區的 Tab 停點(Tab 順序與焦點框同 main:表頭控件 → 列勾選框 → 捲動區)。 */
  const scrollStopRef = React.useRef<HTMLDivElement>(null)
  /** 捲動區的焦點框(畫在捲動盒外):停點 :focus-visible 時由 syncScrollStopRing 標 `data-visible`。
   *  不用 CSS `:has()`:`:has()` 掛在捲動盒的祖先上,捲動中每插一列都要重驗、整張表重算樣式(2026-12-14 追蹤實測 1364 次排程)。 */
  const scrollStopRingRef = React.useRef<HTMLDivElement>(null)
  const syncScrollStopRing = (e: React.FocusEvent<HTMLDivElement> | React.KeyboardEvent<HTMLDivElement>) => {
    // 滑鼠點格交過來的焦點(focusScrollStopOnCellPointer)不畫框、之後真的按了鍵才畫:停點掛著 `data-pointer-focus` 時不標
    // (`lib/pointer-focus-guard.ts`「按著指標的那一下被程式聚焦」;停點的 onFocus / onKeyDown / onBlur 先過 pointerFocusGuard 再到這裡)。
    const stop = e.currentTarget
    scrollStopRingRef.current?.toggleAttribute('data-visible', e.type !== 'blur' && stop.matches(':focus-visible') && !stop.hasAttribute(POINTER_FOCUS_ATTR))
  }
  /**
   * 點表身的格(唯讀文字、格的空白)→ 焦點交給捲動區停點(規格核對 B-11,2026-12-14)。
   * 起點版的中間捲動區本身是 Tab 停點、又是格的祖先,點下去瀏覽器就把焦點給它,之後按鍵時捲動區畫焦點框;
   * 單盒結構的停點是盒子裡的兄弟節點,點格時焦點落到 body,鍵盤照樣捲、卻看不出作用在哪。
   * 中間與釘選欄的列都管(釘選欄 2026-12-28 起:不然焦點落在 body,瀏覽器自己捲,End 停在半路;表頭不管)。可勾選的表,釘選欄不管:瀏覽器把焦點給最外層,
   * 最外層自己接捲動鍵,而且表放在對話框裡時 Esc 要先清勾選 —— 焦點搬到停點就變成關掉對話框;落在可聚焦元素(勾選框、連結、拖曳把手、編輯器)上的交給瀏覽器;
   * **放開滑鼠才接手**(2026-12-23):按下時瀏覽器正在開始選字,那時把焦點移到別的元素,這一次拖曳就選不到字
   * (修前按下後 setTimeout 0 就交,捲得動的唯讀表整個不能拖選複製;起點版的停點是格的祖先,瀏覽器自己給焦點,沒有這件事)。
   * 放開時焦點落在停點的祖先(body、有勾選的表的根節點、Dialog 內容)才給停點(preventScroll),不搶格裡的控件或別處已拿到焦點的元素。
   * 試算表模式沒有停點(centerTabStop),不受影響;按下後被別的處理器 preventDefault 的(拖曳類)不接手。
   */
  const focusStopByPointer = (stop: HTMLElement) => {
    stop.focus(NO_SCROLL)
    stop.setAttribute(POINTER_FOCUS_ATTR, '')
    scrollStopRingRef.current?.removeAttribute('data-visible')
  }
  const pointerReleaseRef = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => pointerReleaseRef.current?.(), [])
  const focusScrollStopOnCellPointer = (e: React.MouseEvent<HTMLDivElement>) => {
    pointerReleaseRef.current?.() // 上一次按下沒等到放開(變成原生拖曳)的,作廢
    const stop = scrollStopRef.current
    if (e.button !== 0 || e.defaultPrevented || !stop) return
    const target = e.target as Element
    const lane = target.closest(`[data-datatable-rows] [data-datatable-panel${enabled ? '="center"' : ''}]`)
    if (!lane) return
    // 只看**格裡面**的可聚焦元素(2026-12-14 再驗 M-2):`closest` 會一路找到表格外 —— 有勾選的表根節點本身 tabindex=0
    // (Dialog 內容、帶 tabindex 的容器同理),原本找到它就放手,焦點落在根節點、↓ / PageDown 不捲。起點版捲動區是格的祖先,
    // 比根節點近,焦點一律先落在捲動區;所以只有格裡面(lane 之內)的可聚焦元素該讓給瀏覽器。
    const focusable = target.closest('a[href], button, input, select, textarea, [tabindex], [contenteditable="true"], [contenteditable=""]')
    if (focusable && lane.contains(focusable)) return
    const onRelease = () => {
      pointerReleaseRef.current?.()
      // 焦點落在停點的祖先(body、有勾選的表的根節點、Dialog 內容…)= 瀏覽器把點擊焦點給了最近的可聚焦祖先,
      // 起點版那一位就是捲動區 → 交給停點;落在別處(格裡的控件、別的元件)不搶。
      const active = document.activeElement
      if (active === null || (active !== stop && active.contains(stop))) {
        // 這個焦點是滑鼠給的:不畫框,之後真的按了鍵才畫(2026-12-17 逐狀態對照抓到:修前滑鼠點一下唯讀格,整個捲動區就出現焦點框)。
        // 起點版是瀏覽器自己把滑鼠點出來的焦點判成不畫框;這裡是程式呼叫 focus(),瀏覽器一律判 `:focus-visible`(Chromium 實測,
        // 全新頁面、沒按過任何鍵也一樣)—— 所以明寫 `data-pointer-focus`,不靠「指標還按著」的時間窗(快速點一下時 click 可能先到)。
        focusStopByPointer(stop)
      }
    }
    const off = listen(window, 'mouseup', onRelease)
    pointerReleaseRef.current = () => {
      off()
      pointerReleaseRef.current = null
    }
  }
  /**
   * 按捲軸 → 焦點照原生捲軸的規則:捲動區是停點就交給它(↓ / PageDown / → 接著捲整張表),沒有停點(試算表模式)就留在原處。
   * 原生捲軸長在捲動盒上,瀏覽器本來就這樣給(Chromium `mouse_event_manager.cc` `HandleMouseFocus`:點捲軸只在有可聚焦的祖先時才換焦點);
   * 代理是另一個元素而且 `tabIndex={-1}`(不進 Tab 順序),不攔的話焦點落在 `aria-hidden` 的代理上,只剩自己那一軸的鍵有反應。
   * `preventDefault` 只擋預設聚焦,拖滑塊、點軌道照舊(瀏覽器把捲軸的按下另外處理)。
   */
  const onProxyMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    const stop = scrollStopRef.current
    if (stop && e.button === 0) focusStopByPointer(stop)
  }
  /** 捲動盒的可視寬(左右釘選、直向捲軸都在裡面)。欄寬分配要的中間可用寬從它**算**(下方 `centerBodyWidth`),空表的 Empty 對它置中。 */
  const [scrollBoxWidth, setScrollBoxWidth] = useMeasuredState<number>(0)
  /**
   * 中間可用寬(下方 `centerBodyWidth`)的事件當下讀法(雙擊欄寬把手 auto-fit 的上限)。auto-fit 寫在表頭列的 render 裡,表頭列照 headerEpochDeps 快取;
   * 直接讀 state 會把「快取那一刻的寬」關進閉包 —— 寬度變了、表頭列沒重畫,auto-fit 仍用舊寬(row-cache-deps 靜態閘抓到,2026-12-14 規格核對 B-5)。
   * 修前讀 `centerBodyRef.current.clientWidth`(事件當下讀 ref);單盒結構的捲動盒 clientWidth 含左右釘選,改讀算好的這個 ref。
   */
  const centerBodyWidthRef = React.useRef(0)
  /**
   * 缺陷 S 的觀測點:一個 0 高、`width:100%` 的空元素,擺在 center body 裡交給 ResizeObserver。
   *
   * **為什麼非它不可**:垂直捲軸出現時,center body 的 **border-box 一點都沒變**(捲軸是從內部
   * 吃掉空間),所以觀察 body 本身的 RO 一次都不會響 —— 2026-09-03 實測:`clientWidth`
   * 1143 → 1128 → 1143 期間 RO fire **0 次**。body 的內層 wrapper 也救不了:它的寬由(過期的)
   * 欄寬決定而不是由容器決定,容器變窄時它反而溢出、寬度不變 → 同樣不響。
   * `width: 100%` 是相對**內容盒**算的,捲軸一出現內容盒就變窄,這個元素的 border-box **真的**變了,
   * RO 就一定會響(實測:容器 clientWidth 300 → 285 時,它同步 300 → 285)。
   * 這正是 `spec.md` 缺陷 S 自己寫下的兩個解法之一,另一個是改捲動架構(見缺陷 O)。
   *
   * `aria-hidden` + `role="presentation"`:它是 `role="rowgroup"` 的子元素,不能被當成一個「列」
   * (2026-07-29 WM beta.95 錨例:修 `scrollable-region-focusable` 反而引爆 `aria-required-children`)。
   */
  const widthSentinelRef = React.useRef<HTMLDivElement>(null)
  /**
   * 捲動幾何快取:**只快取 `clientHeight`**(`scrollTop` 必須讀 DOM 現值,理由見它的讀取點)。
   *
   * **為什麼要快取**(2026-09-10,CDP trace 實測):在 render 或 layout effect 裡讀這兩個值,會逼瀏覽器
   * 把還沒算完的樣式與版面**同步**算完(forced reflow)。捲動時每次 commit 都讀 → 4× 節流的一次手勢裡
   * 207 次 Layout 有 200 次、288 次樣式重算有 277 次是被 JS 逼出來的,合計 493ms,其中 420ms 都發生在
   * React 的工作迴圈內(`scheduler` 的 `performWorkUntilDeadline`)—— 是當時最大的單一成本。
   *
   * **為什麼快取不會失準**:兩個值都有各自的權威更新點,而且那些地方本來就要讀它。
   * `clientHeight` 由 `measureScrollbarGutters` 更新(掛載一次 + 兩支 ResizeObserver,見它們的宣告:捲軸出現 / 消失時
   * 不一定改到內容盒 —— 表身不限高時水平捲軸只改外框高 —— 所以表身另有一支看外框的),它在一次手勢裡本來就不會變,快取不會失準。
   *
   * 同檔 `measureScrollbarGutters` 那段早就記過同一類病(「原本無依賴 → 每次 render 都讀 clientWidth/offsetHeight(強制 layout)」),
   * 這裡是把剩下的四個讀取點一起收乾淨。世界級對照:AG Grid 33.3.2 的 `onVScroll` 也是在捲動事件裡把 `scrollTop` 記進
   * `nextScrollTop`,畫列時讀那個記錄,不回頭問 DOM
   * (https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L255-L273 / #L396-L400)。
   */
  const scrollGeomRef = React.useRef({ height: 0 })
  const underHeightRef = React.useRef('') // 墊底骨架上次寫進去的高
  // 空表(2026-11-26,產品 canary 回報 C2;data-table.spec.md「空表」):表身只畫中間區那一格、左右釘選面板不畫,
  // 中間捲動區因此是整表的可見寬,Empty 對它置中(`scrollBoxWidth`)。
  const isEmptyRef = React.useRef(isEmpty)
  // 中間捲動區此刻捲不捲得動(任一軸捲動距離 > 1px;1px 以內當放得下 = 小數像素捨入,同 ScrollArea `useViewportOverflows`)
  // —— 決定它要不要當 Tab 停點(BL-360,見中間區 tabIndex)。量之前(SSR、掛載前)當捲得動:沒量到時寧可多一個停點,
  // 也不要讓真的捲得動的表鍵盤到不了;掛載後同一個 layout effect 就量到實值,畫面不會看到中間狀態。
  const [centerScrollable, setCenterScrollable] = useMeasuredState<boolean>(true)
  // 橫向單一寫入口(applyScrollX,宣告在下方三區那一段)的參照:量測這支是穩定的 callback,透過 ref 呼叫,不必把它掛進依賴
  const applyScrollXRef = React.useRef<(raw: number) => void>(() => {})
  const measureScrollbarGutters = React.useCallback(() => {
    const body = centerBodyRef.current
    // 整張表藏起來(分頁籤 / 收合區塊切走、產品設 display:none):寬量到 0 不是真的 0。照著量會把最大橫捲量變成 0、橫向位置夾回最左邊,
    // 再打開就回不去;各欄寬與直向捲軸也會白算兩輪。留著藏之前的值,再出現時下面的觀察者會重量(2026-12-24)
    if (!body || body.clientWidth === 0) return
    const centerHeader = centerHeaderRef.current
    const headerGroup = centerHeader?.parentElement ?? null
    // 單盒結構(BL-011):捲動盒的原生捲軸藏起來(`scrollbar-width:none`),直 / 橫都由代理捲軸當手把,
    // 所以 body.clientWidth = 整個表身寬。傳統捲軸(佔版面)時直向代理疊在最右、寬 = 捲軸厚度,右釘選 lane 的 sticky 位移 = 這個寬
    // (右位移 = 直捲軸寬)。
    // 探針:一個 overflow:scroll 的隱形方塊,offsetHeight − clientHeight = 這台機器的傳統捲軸厚度;overlay 捲軸 = 0。
    const probe = hScrollProbeRef.current
    const thickness = probe ? probe.offsetHeight - probe.clientHeight : 0
    setHScrollThickness(thickness)
    const hasV = body.scrollHeight - body.clientHeight > 1
    const vGutter = hasV ? thickness : 0
    setVScrollbarSpacer(vGutter)
    // 表頭在捲動盒裡黏頂(`position:sticky;top:0`):盒高要把它算進去、直向代理從它下緣開始
    const hh = headerGroup ? headerGroup.offsetHeight : 0
    setAgHeaderH(hh)
    setHasVOverflow(hasV)
    const vContent = Math.max(0, body.scrollHeight - hh)
    const bar = vBarRef.current
    const left = body.scrollHeight - body.clientHeight - body.scrollTop
    // 內容變矮、瀏覽器把位置夾低,捲動事件還沒到:還貼在最底就先記成我們的,不然下一刻又長高會被當成有人捲走(2026-12-29)
    if (bar?.end && left < 1) syncedScrollRef.current.boxY = body.scrollTop
    const wrote = syncedScrollRef.current.boxY
    // 放開了(-1);按著時列數變了(捲到底載入更多);或手已經放開、位置不是我們最後寫的那個(產品捲到別處,捲動事件還沒到)—— 不貼回底
    const letGo = bar && (bar.rows !== rowsRef.current.length || (overlayProxyStateRef.current.pressed !== 'y' && wrote != null && Math.abs(body.scrollTop - wrote) >= 1))
    if (letGo) vBarRef.current = null
    if (bar && !letGo) {
      if (bar.end && left >= 1) {
        body.scrollTop = body.scrollHeight
        syncedScrollRef.current.boxY = body.scrollTop
        noteDriven(shellRef)
        // 這裡在「量到尺寸變了」的通知裡,這個畫面更新的捲動事件已經派完:不補一筆,這一格最底下那幾列是空的(同 onVProxyScroll)。
        // 量測也會在 React 提交途中跑,那時不能當場重畫,所以排在這一段跑完、畫出來之前
        queueMicrotask(() => {
          centerBodyRef.current?.dispatchEvent(new Event('scroll'))
          noteDriven(shellRef)
        })
      }
    } else if (letGo || vContent !== vScrollContentHRef.current) {
      vScrollContentHRef.current = vContent
      const vInner = vProxyContentElRef.current
      // 直向內容高變了:先前替代理寫的位置可能被舊高度夾住(換行欄一次捲到底:列掛上才量到真高,內容比寫的那一刻長),照捲動盒再對一次。
      // 代理不在我們寫的那個位置 = 使用者正在拖它(事件還沒到),不動它(橫向同一件事在下面 max 那一段)。
      // 改高之前就要問:內容變矮時瀏覽器會把代理夾低,改完才問就成了「有人在拖」,下一格表身被拉過去(藏著時換密度再打開,跳五六列)
      const proxy = vProxyRef.current
      const synced = syncedScrollRef.current.proxyY
      const ours = proxy && (letGo || (synced != null && Math.abs(proxy.scrollTop - synced) < 1))
      if (vInner) vInner.style.height = `${vContent}px`
      if (ours) {
        if (Math.abs(proxy.scrollTop - body.scrollTop) >= 1) proxy.scrollTop = body.scrollTop
        syncedScrollRef.current.proxyY = proxy.scrollTop
      }
    }
    setScrollBoxWidth(body.clientWidth)
    scrollGeomRef.current.height = body.clientHeight - hh
    // 墊底骨架跟可視範圍一樣高:高變了這裡直接寫,不為它整張表重畫(虛擬化器只在掛的列變了才叫重畫;同上面直向代理內層的高)
    const under = `${underSkeletonHeight(virtualizerRef.current?.getTotalSize() || body.scrollHeight - hh, body.clientHeight - hh)}px`
    if (under !== underHeightRef.current) {
      underHeightRef.current = under
      for (const el of ownAll(tableRef.current!, '[data-row-shell-band="under"]')) Object.assign(el.style, { height: under, marginBottom: `-${under}` })
    }
    const max = Math.max(0, body.scrollWidth - body.clientWidth)
    const overflowX = max > 1
    setHasHOverflow(overflowX)
    if (max !== maxScrollXRef.current) {
      maxScrollXRef.current = max
      // 最大捲動量變了(欄寬、容器寬、釘選變動):目前位置夾回範圍內,右面板位移與中間裁切跟著新的最大值重算
      applyScrollXRef.current(scrollXRef.current)
    }
    setCenterScrollable(overflowX || hasV)
  }, [setAgHeaderH, setCenterScrollable, setHScrollThickness, setHasHOverflow, setHasVOverflow, setScrollBoxWidth, setVScrollbarSpacer])
  // 2026-09-08:只在掛載時量一次;之後由下面兩支 ResizeObserver 接手。原本無依賴 → **每次 render 都讀 clientWidth/offsetHeight**(強制 layout),
  // 捲動時虛擬列一換就 render、就量 —— 是「上一次大修正後變慢」的一半元兇。
  // **更正(2026-12-08,BL-362)**:這裡原本寫「捲軸出現/消失會改 content box,RO 會 fire」—— 只對**表身有高度上限**的表成立
  // (外框高固定,水平捲軸只能從內容盒裡吃空間)。三區那一層是 `flex items-start`(見下方 bodyRef),表身不限高時高度跟內容走:
  // 水平捲軸出現 / 消失改的是**外框**高(+15 / −15),內容盒一個像素都不變;原本觀察的四個元素(表身、表頭、列容器、寬度哨兵)
  // 也都不變尺寸 → 一次都不 fire。下游實錄(user 2026-12-08 轉述):外框變窄 → 欄寬重分配之前那一幀真的有 15px 捲軸、量到 15;
  // 欄寬算好捲軸消失,沒有人再量 → 釘選面板底下的凹槽與讓位邊框一直留著。修法見下方第二支觀察者。
  useLayoutEffect(measureScrollbarGutters, [measureScrollbarGutters, frame])
  // 有資料 ↔ 空表切換時(篩選到沒結果、資料載入):左右釘選面板掛上 / 卸下,量測的對象跟著換 → 當下重量一次
  useLayoutEffect(() => {
    if (isEmptyRef.current === isEmpty) return
    isEmptyRef.current = isEmpty
    measureScrollbarGutters()
  }, [isEmpty, measureScrollbarGutters])
  const pauseContentRef = React.useRef<(() => void) | null>(null)
  /**
   * 捲動中新掛的列量到真的高:虛擬化器自己重畫要到下一格,這一格列已經變高、位置還照估計 → 列互相疊到。
   * 當場把內容總高、列與底下那塊底的位置寫好,跟下一次重畫寫的一樣。總高要一起寫:晚一格才變,正好碰上剛接著看的觀察者,瀏覽器會丟「ResizeObserver loop」錯誤。
   * 下一次重畫完再對一次:還沒重畫就換了資料、列剛好回到上一次畫的位置時,React 看前後兩次一樣就不改寫,會停在這裡寫的位置。
   */
  const placeGrownRows = () => {
    const v = virtualizerRef.current!, table = tableRef.current
    // 資料同時換少:空表沒有列容器,30 列以內改成整張直接畫,位置歸瀏覽器排。
    // 整張表剛被拿掉(`table` 是空的):React 19 的 flushSync 會把排著的「拿掉」一起做完,叫這一支時表已經不在
    if (!table || !shellRef.current.resized || !useVirtual) return
    rowsContainerRef.current?.style.setProperty('height', `${v.getTotalSize()}px`)
    for (const { dataset, style } of ownAll(table, '[data-row-index],[data-row-shell-cover]')) {
      const [from, to] = (dataset.rowShellCover ?? dataset.rowIndex!).split(',').map((i) => v.measurementsCache[i as never]!)
      // 找不到那一列、或列沒有「到第幾列」時算出 NaN,瀏覽器不收,樣式照舊。扣掉的那一份:iOS 還在滑時虛擬化器先留著位置補償,畫出來的整批往上移同樣多
      style.top = `${from?.start - v['_holdOffset']}px`
      style.height = `${to?.end - from?.start}px`
    }
  }
  useLayoutEffect(() => {
    const body = centerBodyRef.current
    if (!body || typeof ResizeObserver === 'undefined') return
    // padding 只加在 header 與 pinned 區,不會回頭改變 center body 的尺寸 → 不會形成量測迴圈。
    const measure = whenLaidOut(body, measureScrollbarGutters, () => {
      // 藏著時捲動位置也讀到 0:剛捲完就藏起來,虛擬化器在藏著的時候才讀那一次「停在哪」,記成停在最上面 → 再打開掛的是最上面那幾列,
      // 看得到的那一段停在灰色佔位。瀏覽器還原位置不送捲動事件,對不上就補發一次,當場換成內容(同切密度那一段)
      awayRef.current.show?.()
      const known = virtualizerRef.current?.scrollOffset
      if (known != null && Math.abs(known - body.scrollTop) > 1) body.dispatchEvent(new Event('scroll'))
      // 分批補列要等「位置 60ms 沒變」才補滿,而藏著時位置讀到 0、再打開又跳回來,看起來一直在動:快捲途中藏起來會從頭等,
      // 剛捲就藏(那一筆在藏著時才送到)也會被當成快速大跳而開始分批,前幾格都是空白。藏過就是停了,當場補滿(BL-1369)
      const S = shellRef.current
      if (S.batch) { S.batchStop = true; flushSync(bumpShellTick) }
      S.shown = true
      requestAnimationFrame(() => { S.shown = false })
    })
    const ro = new ResizeObserver(measure)
    ro.observe(body)
    // header 自己的尺寸變(視窗寬、面板拖曳)也要重量,否則只有 body 端的變化會被看到。
    const header = centerHeaderRef.current
    if (header) ro.observe(header)
    // **不可用 `firstElementChild`**:2026-09-04 起第一個子元素是下面那個寬度 sentinel,
    // 不是列容器。要觀察的是列容器(它的寬 = 欄寬總和,欄集合變動時會變)。
    const inner = body.querySelector(':scope > div:not([role="presentation"])')
    if (inner) ro.observe(inner)
    // 捲到沒量過的列,虛擬化器會把這一層改高(lib/pause-watch.ts)
    const content = inner ? pauseWatch(ro, inner) : null
    pauseContentRef.current = content?.pause ?? null
    // 單盒結構:上面那個 inner 是可捲內容那一層(寬 = 左 + 中 + 右 + 直捲軸寬,寫死在 style 上)—— 欄寬重分配後它跟著變,
    // 代理捲軸不會一直留著(I58:縮窄 40px 後代理要消失)。空表時中間區另看一次(它的寬 = L + C + R,不在 inner 的 style 上)。
    const centerPanel = centerPanelRef.current
    if (centerPanel) ro.observe(centerPanel)
    // 缺陷 S:看得到「垂直捲軸出現/消失」的觀測點(理由見 widthSentinelRef 的宣告);不限高時的水平捲軸它看不到(BL-362,下方第二支)。
    // 沒有它,補償就只剩「React 重繪後量一次」一條路 —— 圖片載入撐高列、字體 swap、動畫結束
    // 這些不經過 React 的變化會讓補償永遠停在過期值。
    const sentinel = widthSentinelRef.current
    if (sentinel) ro.observe(sentinel)
    // **第二支:看表身的外框**(2026-12-08,BL-362;上方「更正」那段)。表身不限高時水平捲軸出現 / 消失只改外框高,
    // 上面那支(預設看內容盒)看不到。同一支觀察者對同一個元素只能用一種盒(再 observe 一次只會換掉選項),所以另開一支。
    // 不會形成量測迴圈:量完寫回的是釘選面板的讓位邊框與凹槽(都不在表身裡),表身的外框高只跟自己的內容與捲軸有關。
    const roBorder = new ResizeObserver(measure)
    roBorder.observe(body, { box: 'border-box' })
    return () => { content?.stop(); pauseContentRef.current = null; ro.disconnect(); roBorder.disconnect() }
  }, [measureScrollbarGutters, frame, bumpShellTick])

  // estimate 預設 size-aware 對齊 token(--table-row-{sm,md,lg})
  // Q7 fix(2026-05-04):前用 hardcode 36 跟真高 40 差 4px,N rows 累積誤差呈現「table 慢慢長高」假象。
  // ResizeObserver+measureElement 的修正過程被 user 看見 = mount-time growth bug 的真因。
  //
  // **2026-09-10 修密度落差**:這張表寫死的是 **md 密度**的值,但 `tokens/uiSize/uiSize.css`
  // 在 **lg 密度**下 `--table-row-{sm,md,lg}` 是 40 / 48 / 56 —— 每一列都跟估計值差 8px。
  // 差一點的代價不是「差一點」:TanStack Virtual 3.13.23 的 `resizeItem` 只要 delta !== 0 就換掉
  // `itemSizeCache` 的身分,而 `getMeasurements` 的記憶化就掛在那個身分上 → 每一列進場都觸發
  // 一次 O(列數) 的重算,外加一次捲動位置補償。(2026-12-13 BL-011 升到 virtual-core 3.20.0 重讀:記憶化改掛 `itemSizeCacheVersion`,
  // delta !== 0 仍 +1 → 下一次 `getMeasurements` 照樣重算;另外 3.20.0 在「量到的值剛好等於估計值」時也會記一筆(`resizeItem` 的 else 分支),
  // 估計值準不再省掉那一筆記錄,但省掉的是重算與補償 —— 結論不變。)所以估計值改成**讀實際生效的 token**,
  // 寫死的表只當拿不到 DOM 時的退路(SSR / 首次 render)。
  // 2026-12-10 BL-379 L-02:掛上前(這張表自己的元素還沒有)讀**文件根**的 token 生效值(密度多半宣告在 <html>,讀到的就是那一階);
  // 傳了標準列高時退路 = 它(夾到 sm)。修前讀模組常數(標準密度三檔),寬鬆密度差 8px。表格自己那一區另有密度時,掛上後下方 read() 量生效值補正。
  // 讀不到(SSR、樣式沒載入)才用 40 這個純估計;只在 size / 標準列高 / estimateRowHeight 變了才讀,不在捲動路徑上。
  const estimateFallback = React.useMemo(() => {
    if (estimateRowHeight != null) return estimateRowHeight
    const rootPx = (s: TableSize) => (typeof document === 'undefined' ? null : readTableRowPx(document.documentElement, s))
    if (standardRowHeight != null && Number.isFinite(standardRowHeight)) return Math.max(rootPx('sm') ?? 0, standardRowHeight)
    return rootPx(size) ?? 40
  }, [estimateRowHeight, standardRowHeight, size])
  const [tokenEstimate, setTokenEstimate] = useMeasuredState<number | null>(null)
  // **密度訊號**(2026-12-02 BL-176):這張表所在那一區的 `data-density` / `data-ui-size` 變了 → +1。全表**唯一**一支盯密度屬性的觀察者,
  // 兩個消費者吃同一個訊號:下方估計值重讀、三區等高全量重量(`syncSharedRowHeights(true)` 的依賴)。不受 `estimateRowHeight` 影響。
  // 【AI 推導,工程修正,user 沒有提過】修前這支觀察者寫在估計值的 effect 裡(傳了 estimateRowHeight 就整支跳過),三區等高也從來沒有接上密度:
  // 切密度後列被舊的行內 min-height 撐住、或釘選區停在舊高(2026-12-02 驗證實量:展示「自動行高」寬鬆 → 標準,第 3 / 4 張表停在 91 / 49 / 69,
  // 應 83 / 41 / 61;標準 → 寬鬆,第 4 張表高的列左 83 / 中 91 / 右 83)。
  //
  // **只在密度真的變了才動**(2026-09-10 自己踩到、用 trace 抓出來):第一版寫成沒有依賴陣列的 layout effect,於是每次 render 都跑一次
  // getComputedStyle —— 捲動中每一幀都在強迫重算樣式,`getPropertyValue` 自時間衝到 80ms(5.4%)。密度是祖先上的屬性,用 MutationObserver 盯屬性即可,零輪詢。
  //
  // **盯哪些屬性(2026-11-12 修,f90c767a 雙寫法的同族)**:列高 token 屬於控制項大小軸,區塊可以只寫
  // `data-ui-size`(勝過同元素的 data-density;density.spec.md「同一個元素帶兩種屬性」),所以兩個都要盯;
  // 原本只盯最近一個帶 data-density 的祖先 —— 區塊只寫 data-ui-size、或之後才在更近的祖先加上屬性,列高 token
  // 變了估計值卻停在舊的。改成盯整份文件這兩個屬性,但只有「變動的元素包著這張表」才算(浮層開關也會寫
  // data-ui-size,那些不在表的祖先鏈上,不觸發)。
  const [densityEpoch, setDensityEpoch] = React.useState(0)
  // **切密度那一刻的視窗頂端錨點**(2026-12-02 BL-180;【AI 推導,工程修正,user 沒有逐字談過做法】):虛擬捲動、捲離頂端時,
  // 觀察者一收到密度改變就記下「頂端那一列 + 露出比例」—— 那一刻畫面、量測、捲動位置都還沒被任何一波動過。下方「列高估計值變了」那個
  // effect 換算捲動位置時用它(只用同一次密度訊號記的;`epoch` = 記下它的那一次訊號,與 densityEpoch 同步 +1)。
  // 為什麼不在那個 effect 裡當場算:等它跑的時候,三區等高的全量重量(列重畫 → 列的 ref 再量)與 measureKeepingMountedRows 已經
  // 各補償過一波捲動位置,TanStack Virtual 一次處理一批列時會把剛好在頂端的一兩列也算成「上方」多補償 → 列內位置偏最多 16px
  // (2026-12-02 驗證者逐步追蹤,展示「自動行高」第 4 張表:掛著列 8–34、頂端列 18,真的在上方 10 列卻補償 12 次)。
  // 同一次切換連發幾筆時不覆寫位置、只把 epoch 往後帶;估計值沒變(傳了 estimateRowHeight、或這一區的密度沒改到列高 token)→ 下方讀 token 那支清掉。
  const densityAnchorRef = React.useRef<{ epoch: number; index: number; shown: number } | null>(null)
  // **最後一次 scroll 事件當下的視窗頂端錨點**(2026-12-04 BL-181;【AI 推導,工程修正;方向 = 待辦 BL-181 suggestion】):
  // 外層的密度屬性由 React 重畫改(產品用 React 狀態控制外層容器的 data-density / data-ui-size)時,屬性與表格的列**同一次重畫**:
  // 列先被重量(列的 ref 量測)、虛擬化器先補償一波捲動位置,觀察者(微任務)收到屬性時位置已被推過 —— 在那一刻才算的錨點偏了
  // (驗證者 2026-12-02 第六輪實量:釘選 + 自動行高列內偏 15.4px 或差一列、沒有釘選差一列或偏 13.4px、固定列高偏 20–22px)。
  // 所以 center body 每次 scroll 事件(`onCenterBodyScroll`)都記一次「頂端那一列 + 露出比例 + 當時的 scrollTop」;觀察者收到密度改變時,
  // **最後一次 scroll 事件之後虛擬化器補償過捲動位置**(`compensatedSinceScrollRef`,見 useVirtualizer 的 scrollToFn)才用這一份,否則照 BL-180 當場算
  // (直接 setAttribute 的路:觀察者先到、還沒補償 → 當場算;程式捲動 `scrollTop = …` / `scrollToOffset` 不是補償,也當場算 —— 修前只看「位置有沒有被動過」,
  // 同一個任務裡先程式捲動、再 setAttribute 切密度會跳回程式捲動之前那一列,2026-12-04 規格核對實量 4/4)。
  // 不在保證內:同一個任務裡產品先用程式捲動、再用 React 改密度(補償與程式捲動都在事件之前 —— 會回到程式捲動之前的那一列)。
  const scrollAnchorRef = React.useRef<{ top: number; index: number; shown: number } | null>(null)
  // 最後一次 scroll 事件之後,虛擬化器有沒有因列高變動補償過捲動位置(virtual-core 3.20.0 `resizeItem` 補償走 `applyScrollAdjustment` →
  // `_scrollToOffset(offset, { adjustments: delta })`(`@tanstack/virtual-core/src/index.ts:1091-1094`),程式捲動 `scrollToOffset` 走 `_startScroll`、不帶 adjustments;
  // 3.13.23 同一個分法,行號 1051-1052 / 1197);每次 scroll 事件歸零(`onCenterBodyScroll`)。
  // **3.20.0 起不在保證內(WebKit 限定)**:Safari 滾輪事件後 150ms 內、iOS 手指拖動中、橡皮筋回彈中,補償改成「暫扣」(`_canWriteScroll` 為 false →
  // `_holdOffset`,不呼叫 scrollToFn),之後放手寫回時也不帶 adjustments(3.20.0 `@tanstack/virtual-core/src/index.ts:1422`、`@tanstack/virtual-core/src/index.ts:1470` 的 `_scrollToOffset(this.getScrollOffset())`)—— 這段時間裡由 React 改密度,錨點照 BL-180 當場算。
  const compensatedSinceScrollRef = React.useRef(false)
  const densitySignalSeqRef = React.useRef(0)
  const densityEpochRef = React.useRef(densityEpoch)
  useLayoutEffect(() => {
    const el = tableRef.current
    if (!el) return
    const mo = new MutationObserver((records) => {
      if (!records.some((r) => r.target instanceof Node && r.target.contains(el))) return
      const epoch = ++densitySignalSeqRef.current
      const pending = densityAnchorRef.current
      if (pending && pending.epoch > densityEpochRef.current) pending.epoch = epoch
      else {
        densityAnchorRef.current = null
        const body = centerBodyRef.current
        const atEvent = scrollAnchorRef.current
        const item = body && atEvent && compensatedSinceScrollRef.current ? atEvent : readTopAnchor(virtualizerRef.current, body)
        if (item) densityAnchorRef.current = { epoch, index: item.index, shown: item.shown }
      }
      setDensityEpoch((n) => n + 1)
    })
    mo.observe(document.documentElement, { subtree: true, attributeFilter: ['data-density', 'data-ui-size'] })
    return () => mo.disconnect()
  }, [frame])
  useLayoutEffect(() => {
    // 上方切密度記的錨點只給「這張表的估計值真的會變」那一次用;不會變就在這裡清掉,不留到下一次(BL-180)
    let px: number | null = null
    const el = estimateRowHeight == null && centerBodyRef.current
    if (el) {
      // 讀的是 CSS 變數本身(不是量元素),所以不受列內容影響;密度是 `data-density` 屬性,
      // 會沿祖先繼承到這裡,getPropertyValue 拿到的就是實際生效的那一階。只在 size / 標準列高 / 密度訊號變了才讀(上方)。
      if (standardRowHeight == null) px = readTableRowPx(el, size)
      else {
        // 傳了標準列高(BL-159):生效值是 max() / calc() 算式(寬鬆密度 +8、夾到 sm),字串解析不出來 → 讀一個高 = 那個變數的探針。
        // 讀**計算後的長度**(getComputedStyle 的 height),不讀畫面上的盒(getBoundingClientRect):表格放在 Dialog / Popover 裡時,
        // 掛載那一刻浮層正在進場縮放(zoom 95%),畫面上的盒是縮過的 —— 2026-12-01 驗證實量 x=56、60 列總高 3223(應 3360),
        // 而且動畫結束後不會重讀。計算後的長度不受 transform 影響。探針絕對定位、寬 0、讀完立刻拿掉(同一個 layout effect 裡,不會畫出來)。
        const probe = document.createElement('div')
        probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:0;height:var(--table-standard-row)'
        el.appendChild(probe)
        const measured = parseFloat(getComputedStyle(probe).height)
        probe.remove()
        px = measured
      }
      if (px) setTokenEstimate(px)
    }
    if (!px || px === lastEstimateRef.current) densityAnchorRef.current = null
  }, [estimateRowHeight, size, standardRowHeight, densityEpoch, setTokenEstimate])
  // 標準列高會被夾到最矮的一檔 → 開發期警告。跟標準密度的下限比(STANDARD_ROW_FLOOR_REM),不跟這一區生效的 `--table-row-sm` 比:
  // 寬鬆密度那個值是 40、傳進來的卻是還沒 +8 的原值,32–39 沒被夾也會警告。字句裡的實際高度讀這張表那裡的生效值,切密度(densityEpoch)重讀。
  useDevEffect(() => {
    if (process.env.NODE_ENV === 'production' || standardRowHeight == null) return
    const el = centerBodyRef.current
    const min = el ? readTableRowPx(el, 'sm') : null
    const floor = STANDARD_ROW_FLOOR_REM * parseFloat(getComputedStyle(document.documentElement).fontSize)
    if (min == null || standardRowHeight >= floor) return
    dsDevWarn('datatable/standard-row-height-below-min', `[DataTable] standardRowHeight ${standardRowHeight} 小於標準密度最矮的一檔 ${floor}px,照 --table-row-sm 畫(這裡是 ${min}px;data-table.spec.md「四、行高模式」)。`, { subject: dsDevSubjectOf(tableRef.current) })
  }, [standardRowHeight, densityEpoch])
  const resolvedEstimate = estimateRowHeight ?? tokenEstimate ?? estimateFallback
  // 2026-05-06 v10 DragOverlay canonical:retire windowed sticky range extractor (v4-v9 workaround)。
  // 改用 `<DragOverlay>`(不在任何一列裡;2026-12-20 BL-023 起經 `lib/drag-overlay-portal.tsx` portal 到 body)把 source row 視覺解耦 — source 即使 unmount(virtual scroll out)
  // overlay 仍 render 由 cloned outerHTML 提供視覺。dnd-kit transform / collision 走 active item id
  // (DndContext store 以 active id 追蹤,跟 hook instance mount 狀態無關;v15 無 SortableContext)。
  // 對齊 dnd-kit issue 1674 + drag-overlay docs canonical「virtualized list MUST use DragOverlay」。
  // overscan 仍輕微拉高(避免 source row 旁邊 rows 也 unmount 致使 hover signal 計算抖動)。
  const effectiveOverscan = enableRowDrag ? Math.max(overscan, 5) : overscan
  const activeDragIdRef = React.useRef<string | null>(null)

  const [activeDragId, setActiveDragId] = React.useState<string | null>(null)

  // ── C1 修:dnd-kit 會播報假的成功(2026-09-07)──────────────────────────
  // 根因:dnd-kit 從它自己的 onDragEnd 播報「Draggable item X was dropped over Y」
  //(core.esm.js:64-72 的英文預設),**完全不知道我們的守衛已經 return、根本沒重排**。
  // handleDragEnd 的任何提早 return(例:沒有 over、放回自己、不能換的位置)
  // 發生時,螢幕閱讀器仍會聽到「已放到 X」。
  // 這是對輔助科技宣稱假結果,不是措辭問題。
  //
  // 修法:dnd-kit 的 dispatch 順序是 `handler?.(event)` 先跑、`dispatchMonitorEvent`
  //(播報)後跑(core.esm.js:3166-3170 實查),所以在 handler 內記下「有沒有真的 commit」,
  // 播報時讀它即可。不需要重算一次判定,避免兩份邏輯漂移。
  // 'pending' = 寫回回呼回了 Promise,放下那一刻不念、結果出來再念(BL-257 (b);lib/drag-announcements.ts getOutcome)
  const reorderOutcomeRef = React.useRef<DragOutcome | null | 'pending'>(null)
  // 放開那一刻指標底下那一列不能放 → 那一列的 id(rowDropCollisionDetection 每次判定時記;handleDragEnd 讀了就清;BL-257 (c))
  const rejectedDropRef = React.useRef<string | null>(null)

  // 消費共用 SSOT `lib/drag-announcements.ts`(四個 DndContext 同一份,見該檔檔頭):播報 + polite 區域 + 操作說明(字經 I18nProvider `drag-announcements`)
  //(2026-09-27 OE10:先前直接把 createDragAnnouncements 交給 dnd-kit,文字落在它寫死的 assertive 區域,每到一個落點就打斷)。
  // 本 DndContext 同時承載列與欄兩種拖曳 —— 種類要看當下拖的是什麼,不能寫死。
  // 寫死時起始會說「已提起**項目**」而結束說「已移動**欄位**」,同一趟用兩個名字。
  // 浮層宿主(DataTableOverlayHostCtx):掛上後才有元素,所以用 state(ref 不觸發重畫,dnd-kit 的 container 與把手 portal 都要拿到它)
  const [overlayHost, setOverlayHost] = React.useState<HTMLDivElement | null>(null)
  const drag = useDragAccessibility({
    getOutcome: () => reorderOutcomeRef.current,
    kind: (active) => (active.data?.current?.type === 'column' ? 'column' : 'row'),
    // 名稱 + 位置(BL-085);`describeDragItem` 宣告在 handleDragEnd 旁,只在拖曳事件裡呼叫(不在 render 中)
    describe: (item) => describeDragItem(item),
    // 列只能用指標拖、欄兩種都行:照這一趟怎麼提起的念(handleDragStart 記,先於播報)
    pickedUpByPointer: () => pointerDragRef.current,
    container: overlayHost,
  })

  // AG Grid `rowBuffer` 的預設值(每側 10 列;https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/gridOptions.ts#L1047-L1049)。
  // 我們的上限對齊它,不自己發明數字。
  const AG_GRID_ROW_BUFFER = 10
  // 捲動中「捲動方向那一側」的緩衝列數(2026-12-17 起 20、2026-12-20 改回 10,BL-709 ③;data-table.spec.md「與標竿的差異」捲動機制 (3))。
  // 為什麼是 10:與 AG `rowBuffer` 上下對稱的 10 相同,回到標竿(出處見下方 virtualizer 的 overscan)。2026-12-20 同機交錯兩輪
  // (釘選欄滾輪 tick64 三組、滑鼠滾輪、連續手勢;數字 → BL-011 證據「4-17」):20 → 10 的中央區最長空白、中央區露白面積、釘選區露白
  // 都沒有變差到雜訊以外,主執行緒變輕(連續手勢降速 2 倍的長工合計 1035–1135 → 880–951ms,main 1038–1053)。
  // 2026-12-17 選 20 的量測(中央區露白 112 → 35、釘選欄露白幀 40 → 24;24 列沒有更好、30 列長工合計 386ms)是 BL-673 面板與「先不畫」之前量的。
  // 反向那一側維持不動:試過縮成 4 列的三個變體都沒有效果(中央區 92 / 101 / 92,與不改的 86–112 相同)。
  // 常數保留:捲得比重畫快的進入門檻(下方 nextScrollOutrun 的 leadPx)與列範圍函式都讀它。
  const SCROLL_LEAD_ROW_BUFFER = 10
  // 「捲得比重畫快」時捲動方向那一側只掛幾列(2026-12-22;在那之前是基本緩衝 10 列)。這時掛出去的列落地前就被捲過去,少掛 8 列 = 每一次重畫短一截。
  // 為什麼是 2:同機交錯 0 / 2 / 5 / 10 列,2 列在滑鼠、連續手勢、釘選欄三種快捲的每一項讀數都最好或分不出(數字 → BL-011 證據「4-21」)。
  const SCROLL_OUTRUN_ROW_BUFFER = 2
  // 快到畫滿一個視窗會落後一整個視窗時,一次補幾列(BL-905;規格「快滾時分批補列」)
  const SCROLL_BATCH_ROWS = 4
  // 分批中位置多久沒變才算停(ms):比滾輪兩格之間的空檔長,比停捲判定短
  const SCROLL_BATCH_STILL_MS = 60
  // 停止捲動判定(ms):照 AG 37 `SCROLL_END_TIMEOUT` 150(出處見下方 virtualizer 的註解)。虛擬化器的 isScrollingResetDelay 與停捲判定(observeRowOffset)用同一個數
  const SCROLL_END_MS = 150
  const shellRef = React.useRef<ShellMoment>({
    lastOffset: null, renderOffset: null, committedRenderOffset: null, committedRenderStart: 0, lastRows: null, renderStart: 0,
    newFull: 0, overscan: 5, wasScrolling: false, aheadDir: 1, lead: 0, trail: 0, outrun: false, outrunNext: false, outran: 0,
    batch: false, batchNext: false, batchRaf: 0, speed: 0, speedNext: 0, rowMs: 8, rowMsNext: 8, paintedRows: 0, busyMs: 0, drivenAt: -Infinity, wheelAt: -Infinity,
    full: new Set<string>(), fullNow: new Set<string>(), wide: 0, seen: 0,
  })
  // 虛擬化器實例(useVirtualizer 每次 render 回同一個實例):render 開始時要讀它當下的 isScrolling,實例在下面才建,先用 ref 拿上一輪的
  // (上方密度觀察者也經它拿實例,在切密度那一刻記視窗頂端錨點;BL-180)
  const virtualizerRef = React.useRef<Virtualizer<HTMLDivElement, Element> | null>(null)
  // 上一次 render 掛著的虛擬項目(下方 rowVirtualItems 算完寫回):判「內容是不是大半換掉了」要在 virtualizer 算新範圍之前知道
  const rowVirtualItemsRef = React.useRef<readonly VirtualItem[]>(EMPTY_VIRTUAL_ITEMS)
  // 同一批的列號(列範圍函式判「反向那一側哪幾列已經掛著」)
  const mountedRowIndexesRef = React.useRef<ReadonlySet<number>>(new Set())
  {
    const S = shellRef.current
    const now = nowMs()
    // 基準一律讀「上一次真的 commit 的 render」留下的值;這一次 render 只寫 pending,layout effect 才提升為 committed ——
    // StrictMode 雙 render、或被 TanStack flushSync 打斷而丟棄的 render 不會把基準蓋掉(多代理審查 P2)。
    const prevRenderStart = S.committedRenderStart
    S.renderStart = now
    // **`scrollTop` 一定要讀 DOM 現值,不可讀快取**(2026-09-10):長 commit 期間捲動事件根本送不進來,讀快取等於永遠看到舊位置。
    const offsetNow = scrollTopOf(centerBodyRef.current, S)
    const viewportHeight = scrollGeomRef.current.height
    const visibleRowCount = Math.max(1, Math.ceil(viewportHeight / Math.max(1, resolvedEstimate)))
    // ── 預掛緩衝:上下固定各 10 列 ──(data-table-scroll-performance.spec.md「預掛緩衝」;照機器快慢自動增減的做法已拿掉,理由在下面)
    // 為什麼要有:TanStack 的 `defaultRangeExtractor` 只渲染 `[start−overscan, end+overscan]`
    // (virtual-core 3.20.0 `src/index.ts` 115-130),範圍外的列一 commit 就卸載,**沒有任何保留舊列的機制**。
    const renderOffsetPrev = S.committedRenderOffset
    S.renderOffset = offsetNow
    // 「還在捲」= scrollTop 變了 **或** 虛擬化器仍在 isScrolling(最後一個 scroll 事件後 `SCROLL_END_MS` 內)。只比 scrollTop 不夠:長 commit 之後
    // 下一次 render 常常讀到還沒更新的 scrollTop,會被誤判成「停捲」。
    const offsetChanged = S.lastOffset != null && offsetNow !== S.lastOffset
    // isScrolling 直接讀實例當下的值(不是上一次 commit effect 的快照 —— 快照晚一個 commit,停捲後多等一次 150ms 的 commit 才開始補)
    const scrolling = offsetChanged || (virtualizerRef.current?.isScrolling ?? S.wasScrolling)
    S.scrolling = scrolling
    // 捲動用的列緩衝(2026-12-14 起):固定 `rowBuffer` 10(AG_GRID_ROW_BUFFER;出處見下方 virtualizer 的 overscan),
    // 不低於 consumer 的 overscan(列拖曳另有下限,見 effectiveOverscan)。兩容器結構時代的自適應(按「一次全量 commit 留在
    // 50ms 長工界線內」算付得起的列數,data-table-scroll-performance.spec.md「預掛緩衝」)在這個結構上兩面量測,中央區最長連續空白
    // 反而變長(同機 n=3 中位數 269 / 35ms),所以拿掉。`S.overscan` 就是實際套用的值:`data-shell-state` 的 overscan 欄位讀它,
    // 回報的與套用的是同一個數(M37)。
    // **停住、還沒捲過的內容只掛 consumer 的 overscan(預設 5),捲過才放寬到 10**(2026-12-22):每側 10 列是給捲動用的,
    // 而首次渲染、排序、篩選換掉整批列時,多掛的每一列都是當場要畫、要排版的成本(500 列範例 31 列對 25 列,篩選慢 1.20 倍)。
    // 第一次捲動**停下的那一次重畫**才補(2026-12-28):跟起步擠在同一格,那一格要多畫 10 列,第一下就晚動。
    // 兩側同一次補。第一次捲動途中反向就先留到 10 列,停下可以少補一側,但途中每張畫面多 5 列,滑過列、格確定變慢 → 不做(BL-1477,規格「預掛緩衝」)。
    // 之後停住也留著(不為了收回幾列再重畫一次);掛著的列換掉一半以上(排序、篩選、換頁)才從頭算。`wide`:0 沒捲過、1 正在第一次捲、2 停過、兩側補滿。
    // 只看「換掉大半」不看 rows 身分:送出一格編輯、刪一列也會換身分,那時縮回去只會讓下一次捲動重掛同一批列。
    // 捲到最底載入更多也一次補滿,不先少掛、之後再補:捲軸會早一點變長,但按完馬上快捲,空白變多(2027-01-02 試過退回,數字在規格「預掛緩衝」;BL-1619)。
    // 停住時整批列換掉(`swapped`,BL-1618;排序、篩選):沒量過的列照估計高排,列會換行時估得比真的矮,一屏算出來就太多列 —— 多掛的要畫、要量,
    // 量完又卸。這一次最多掛到「換掉之前看得到幾列」,量到真高之後當場再補一次(提交時 bumpShellTick,同一張畫面),不夠的在那一次補滿。
    // 捲動還沒停就換掉的不走這條,照舊:6 欄、限高 600 的表量到它已經比 0.1.0-beta.167 快;1,000 列有換行欄的表放慢 4 倍時仍慢(566 對 701 毫秒),還沒做完(BL-1618)。
    // 「正在捲」要 `scrolling`,而且上下(`moved`,不含跟著內容補的位置)或左右(`left`)真的動了:量到真高把位置往下推的那一段 `moved` 是 0,不是使用者捲的,不補滿捲動用的緩衝;
    // 停下那一次重畫常常才看到最後不到一列的那一小段,`moved` 不是 0 但已經停了,要照「停下」補滿。
    const moved = Math.abs(offsetNow - (renderOffsetPrev ?? offsetNow))
    S.swapped = false
    const left = centerBodyRef.current?.scrollLeft
    if (scrolling && (moved || left !== S.left)) S.wide ||= 1
    else if (!scrolling) {
      if (S.wide === 1) S.wide = 2
      else if (S.lastRows !== rows) {
        // 上一次掛著的那幾個位置,現在換成別列的有幾個(上一次是整張都畫的話沒有這種位置 = 0,剛換成虛擬捲動不算換掉)
        const was = rowVirtualItemsRef.current, gone = was.filter((r) => !S.full.has(rows[r.index]?.id)).length
        if (gone * 2 > was.length) {
          S.wide = 0
          S.swapped = useVirtual
        }
      }
    }
    S.left = left
    S.overscan = S.wide > 1 ? Math.max(effectiveOverscan, AG_GRID_ROW_BUFFER) : effectiveOverscan
    // 捲得比重畫快時不多掛(2026-12-17,BL-011;判定與理由在 lib/scroll-outrun.ts,規格 data-table-scroll-performance.spec.md「捲得比重畫快時不多掛」)。
    // 基準讀上一次**已提交**的狀態(`S.outrun`),這一次 render 只寫 `outrunNext`,commit 後才提升 —— 被丟棄的 render 不會把基準蓋掉。
    const rolling = scrolling && useVirtual && activeDragId == null
    S.outrunNext = nextScrollOutrun(S.outrun, {
      scrolling: rolling,
      movedPx: moved,
      viewportPx: viewportHeight,
      leadPx: SCROLL_LEAD_ROW_BUFFER * resolvedEstimate,
    })
    // 快滾時分批補列(BL-905;判定與選列在 lib/scroll-outrun.ts,規格「快滾時分批補列」)。這一次 render 只寫 …Next,commit 後才提升。
    {
      const elapsed = now - prevRenderStart
      const sampled = S.wasScrolling && moved > 0 && elapsed > 4
      // 位置沒變的重畫不是樣本:分批中沿用上一次的速度;已經停住、或還沒進入分批就歸零
      S.speedNext = sampled ? moved / elapsed : S.batch && !S.batchStop ? S.speed : 0
      S.rowMsNext = nextRowCostMs(S.rowMs, S.busyMs, S.paintedRows)
      // 閘用開關(2026-12-25;data-table-fast-scroll.mjs (d) 的對照組;正常執行沒有這個物件):設了 = 落後時照舊整窗重畫,用來證明那條檢查會紅
      const batchOff = renderStats()?.noScrollBatch
      S.batchNext = nextScrollBatch(S.batch, {
        // 位置由主執行緒寫的(noteDriven 的幾處):整窗重畫一定落在畫面上 —— 不分批
        scrolling: rolling && !S.batchStop && !batchOff && now - S.drivenAt > SCROLL_END_MS,
        movedPx: sampled ? moved : 0, speed: S.speedNext, rowMs: S.rowMsNext, visibleRows: visibleRowCount, viewportPx: viewportHeight,
      })
      // 退出分批的那一次只畫看得到的,其餘等停捲那一次補
      if (S.batch && !S.batchNext && scrolling) S.outrunNext = true
    }
    if (moved) S.aheadDir = offsetNow > renderOffsetPrev! ? 1 : -1
    // rows identity 變了(排序 / 篩選 / 換資料)那一次不算捲動 commit(Codex R20 修法 A)
    S.scrollCommit = rolling && S.lastRows === rows
    S.newFull = 0; S.fullNow = new Set()
  }
  /** 記下這一次畫了哪些列(三區同一列只記一次),以及其中上一次沒畫過的有幾列(newFull:分批補列的輸入)。 */
  const noteRowDrawn = (rowId: string) => {
    const S = shellRef.current
    if (S.fullNow.has(rowId)) return
    S.fullNow.add(rowId)
    if (!S.full.has(rowId)) S.newFull += 1
  }
  // **編輯中的那一列永遠在虛擬範圍裡**(2026-11-05 審查 D2 提出、2026-11-16 A25 拆出先上):編輯框住在格子裡,列被捲出範圍 →
  // 虛擬化把它卸載 → 一般 inlineEdit 打到一半的草稿沒提交也沒提示就丟了(草稿只在格子自己的元件狀態裡)、覆蓋層編輯器焦點掉到 body。
  // 編輯中只要不是使用者自己結束編輯,列就留著(畫在它原本的位置,捲出視窗看不到,捲回來編輯框、焦點與草稿都還在)。
  // 找編輯列用 `cellEditId` 的**反函式**精確比(lib/editing-rows.ts `editingRowIndexesOf`,判定表 scripts/tests/test-data-table-editing-rows.mjs):
  // 前綴 `${row.id}__` 之後剩下的必須正好是一個欄 id —— 只比前綴是「同一列」的代理(列 id 本身含 `__`、又是另一列 id 的前綴時會配錯,M37)。
  const editingRowIndexes = React.useMemo(() => {
    if (editingCellId == null || !useVirtual) return [] as number[]
    return editingRowIndexesOf(editingCellId, rows.map((r) => r.id), table.getAllLeafColumns().map((c) => c.id))
  }, [editingCellId, rows, useVirtual, table])
  // 虛擬範圍 = 可視範圍上下各 overscan 列的緩衝(AG `rowBuffer`;見下方 virtualizer 的 overscan)+ 編輯中的列;
  // **捲動中,捲動方向那一側多掛到 SCROLL_LEAD_ROW_BUFFER 列**(反向與停住時不變;數字與量測見該常數)。2026-12-20 起它與基本緩衝同為 10
  // (基本緩衝本來就不低於 10),所以捲動中兩側的上限一樣多;捲得比重畫快時反向那一側不掛。
  // 範圍只在可視範圍變動時重算(TanStack 的 memo),所以停下後多掛的那幾列留到下一次可視範圍變動才收回 —— 不另外重畫一次去收。
  // **捲得比重畫快時**(`outrunNow`;lib/scroll-outrun.ts)捲動方向那一側只掛 SCROLL_OUTRUN_ROW_BUFFER 列、反向那一側不掛:這時掛出去的列落地前就整批被捲過去,
  // 多掛只讓每一次重畫更長。這個狀態一變(進入 / 退出 / 停捲),範圍要當場重算 —— 所以它是這個函式的依賴,不是只從 ref 讀
  // (TanStack 只在可視範圍、overscan 或這個函式換了的時候重算;只從 ref 讀,停下來之後反向那一側會一直空著)。
  // 可視窗下緣外、被黏頂表頭頂下去的列(rowsBelowFold)從下方那一側扣掉。`S.lead` / `S.trail` 記扣之前的列數,`data-shell-state` 的 lead / trail 欄位讀它(回報的與套用的是同一個數,M37)。
  // **捲動中,反向那一側只留已經掛著的列、不新掛**(2026-12-22,`trailingRowsToKeep`):那是使用者正在離開的方向,新掛的列看不到,卻讓快捲的每一次重畫多畫 10 列(38 對 28)。
  // 慢慢捲時結果不變(那些列本來就掛著,一路留到第 10 列);停下來那一次照常補滿。
  const outrunNow = shellRef.current.outrunNext
  const batchNow = shellRef.current.batchNext
  const swappedNow = shellRef.current.swapped
  // 停下來那一次要把反向那一側補滿:停捲也要讓範圍當場重算。
  const scrollingNow = shellRef.current.scrolling
  // 表頭在捲動盒裡黏頂,虛擬化器的可視高含表頭那一段:最下面有幾列其實在可視窗下緣之外(被表頭頂下去),它們本來就是緩衝,從緩衝裡扣掉。
  const rowsBelowFold = Math.floor(agHeaderH / Math.max(1, resolvedEstimate))
  const rowsRef = React.useRef(rows)
  /** 屬性上的列號 → 那一列的 id;沒有列號、列已不在 = null */
  const rowIdAt = React.useCallback((index: string | null | undefined) => (index != null ? rowsRef.current[Number(index)]?.id ?? null : null), [])
  const laneRangeExtractor = React.useCallback((range: { startIndex: number; endIndex: number; overscan: number; count: number }) => {
    const S = shellRef.current
    // 握著焦點的那一列也留著(焦點在它開出來的選單裡也算):拆掉它,焦點就掉到頁面最外層(BL-1234)
    const held = tableRef.current && ownClosest(tableRef.current, restingFocusOf(document.activeElement, tableRef.current)?.element, '[data-row-index]')
    // 列號讀的是畫面上那一份的順序,用列 id 換成這一次的(資料重抓、前面插了一列也找得到)
    const heldId = held && rowsRef.current[Number(held.dataset.rowIndex)]?.id
    const always = [...editingRowIndexes, heldId == null ? -1 : rows.findIndex((r) => r.id === heldId)]
    if (batchNow) {
      S.lead = 0; S.trail = 0
      return batchRowIndexes({
        startIndex: range.startIndex, endIndex: range.endIndex, count: range.count, down: S.aheadDir >= 0,
        aheadRows: Math.round((S.speedNext * (SCROLL_BATCH_ROWS * S.rowMsNext + 16)) / Math.max(1, resolvedEstimate)),
        batchRows: SCROLL_BATCH_ROWS, mounted: mountedRowIndexesRef.current, always,
      })
    }
    const lead = scrollingNow && outrunNow ? Math.min(range.overscan, SCROLL_OUTRUN_ROW_BUFFER) : range.overscan
    const down = S.aheadDir >= 0
    const trailMax = scrollingNow && outrunNow ? 0 : range.overscan
    const trail = !scrollingNow ? trailMax : trailingRowsToKeep({
      edgeIndex: down ? range.startIndex : range.endIndex, step: down ? -1 : 1, maxRows: trailMax, belowFold: down ? 0 : rowsBelowFold,
      isMounted: (i) => mountedRowIndexesRef.current.has(i),
    })
    S.lead = lead; S.trail = trail
    const from = range.startIndex - (down ? trail : lead)
    // 整批列剛換掉:不照估計高多掛(上面 `swapped`)。同一次重畫可能再用舊的那一支算一遍,所以每次都寫、以最後一遍為準
    const end = range.startIndex + S.seen
    S.swapped = swappedNow && end < range.endIndex
    if (S.swapped) range.endIndex = end
    else S.seen = range.endIndex - range.startIndex
    const to = range.endIndex + Math.max(0, (down ? lead : trail) - rowsBelowFold)
    const out = new Set(always)
    for (let i = from; i <= to; i++) out.add(i)
    // TanStack 要求索引遞增
    return [...out].filter((i) => i >= 0 && i < range.count).sort((a, b) => a - b)
  }, [editingRowIndexes, rows, outrunNow, scrollingNow, rowsBelowFold, batchNow, swappedNow, resolvedEstimate])
  useLayoutEffect(() => {
    const S = shellRef.current
    const renderedAtNewOffset = S.committedRenderOffset !== S.renderOffset
    S.committedRenderOffset = S.renderOffset
    S.committedRenderStart = S.renderStart
    S.wasScrolling = virtualizer.isScrolling
    S.lastOffset = scrollTopOf(centerBodyRef.current, S)
    // 換了資料:列變少時瀏覽器自己把位置收回到底,那一段不是使用者捲的 → 從收完的位置起算(另一半見 useVirtualizer 的 scrollToFn)
    if (S.lastRows !== rows) S.committedRenderOffset = S.lastOffset
    S.lastRows = rows
    if (S.outrunNext && !S.outrun) S.outran += 1
    S.outrun = S.outrunNext
    placeGrownRows()
    S.batch = S.batchNext; S.batchStop = S.resized = false
    // 閘用讀數(2026-12-25;同上一個物件,正常執行沒有它):這一次是不是分批
    const stats = renderStats()
    if (stats) stats.scrollBatch = S.batch
    S.speed = S.speedNext; S.rowMs = S.rowMsNext; S.paintedRows = S.newFull
    // 這一次重畫真的忙多久:從 render 開始,到這個畫面更新排版、繪製完(rAF 之後的第一個工作)。不用兩次重畫的間隔:那裡面有閒著等下一格的時間
    S.busyMs = 0
    if (S.batch) {
      const from = S.renderStart
      requestAnimationFrame(() => { setTimeout(() => { if (S.committedRenderStart === from) S.busyMs = nowMs() - from }) })
    }
    // 分批中位置滿 SCROLL_BATCH_STILL_MS 沒變就把看得到的補滿,不等停捲判定的 150ms。
    // 從下一個畫面更新才開始比:同一個畫面更新裡 rAF 排在捲動事件之後,位置一定跟剛提交的一樣。
    if (S.batch && !S.batchRaf) {
      let seen = S.committedRenderOffset
      let since = 0
      const watch = () => {
        S.batchRaf = 0
        if (!S.batch) return
        const top = scrollTopOf(centerBodyRef.current, S)
        const at = nowMs()
        if (top !== seen || since === 0) { seen = top; since = at }
        else if (at - since >= SCROLL_BATCH_STILL_MS) { S.batchStop = true; bumpShellTick(); return }
        S.batchRaf = requestAnimationFrame(watch)
      }
      S.batchRaf = requestAnimationFrame(() => { S.batchRaf = requestAnimationFrame(watch) })
    }
    // 捲動造成的 commit:指標底下可能已經換了一列,瀏覽器不會派 mouseover(見 syncHoverUnderPointer 註解)。
    // 2026-09-12 補 `renderedAtNewOffset`:原本只在「捲動中」時同步,
    // 但**捲動停下後還會再重畫一次**(虛擬視窗收斂 / 量測回填),那一次同樣會換掉指標底下那一列,
    // 條件卻不成立 → 指標沒動、底下那一列卻永遠標不到,使用者看到的就是「滑過去沒反應」。
    // CI(共享 2 vCPU)實測 16 次取樣有 3 次整整 1.5 秒都沒反應;本機快、量不到(3 輪 48 次全正常)。
    // 只在「這次重畫換了捲動位置」時才跑 —— `syncHoverUnderPointer` 內部會呼叫 `elementFromPoint`,
    // 那會逼出一次版面計算,不能每次重畫都付。
    if (S.scrollCommit || renderedAtNewOffset) { S.syncHover = null; syncHoverUnderPointer() }
    S.full = S.fullNow
    if (S.swapped) bumpShellTick()
  })
  React.useEffect(() => () => { cancelAnimationFrame(shellRef.current.batchRaf); shellRef.current.batchRaf = 0 }, [])

  // **停捲 = 上一筆捲動處理完(含那一次重畫)之後,安靜滿 SCROLL_END_MS**(2026-12-22)。虛擬化器的計時器從「收到那一筆」起算,重畫佔住主執行緒超過 150ms 時
  // 計時器比下一筆捲動事件先到:還在快捲卻被判成停住,在同一個位置把兩側緩衝補滿(多畫 10 列、100ms 以上),下一刻才發現還在捲。
  // 主執行緒沒空收事件的時間不算安靜;計時器到得太早就把剩下的等完,期間收到新的一筆就作廢。每一筆捲動位置都當場交給虛擬化器,不留、不併
  // (試過「落地時整批在畫面外就先不畫」:慢機器的長工少,但主執行緒送出的畫面會有一段沒有列;數字在 data-table-scroll-performance.spec.md「收到位置的那個畫面更新就畫完」)。
  const observeRowOffset = React.useCallback((instance: Virtualizer<HTMLDivElement, Element>, cb: (offset: number, isScrolling: boolean) => void) => {
    let quietTimer = 0
    let confirmFrame = 0
    let handledAt = 0
    // 剛捲完、剛補完位置就整張藏起來(分頁籤切走):那一筆送到時捲動盒讀到 0,不是捲到最上面 → 沿用藏之前的位置
    const tell = (offset: number, scrolling: boolean) => {
      const top = instance.scrollElement?.clientHeight ? offset : instance.scrollOffset ?? 0
      // 最後一小段沒跨過一整列時,虛擬化器不叫重畫,停下那一次重畫才看到新位置 → 會被當成還在捲,兩側一直補不滿(觸控板的尾巴都這樣)。停下就先記住停在哪
      if (!scrolling) shellRef.current.lastOffset = top
      cb(top, scrolling)
      shellRef.current.syncHover?.() // 這一筆沒有換列才輪到它(見 onCenterBodyScroll)
      shellRef.current.syncHover = null
    }
    // 時間到了再等一個畫面更新才算停(BL-905):主執行緒被別的工作卡住超過 150ms 時,計時器會搶在下一筆捲動事件之前跑,還在捲卻被當成停住。
    // 捲動事件排在同一個畫面更新的 rAF 之前 —— 還在捲的話那一筆先到,這裡就作廢。分頁在背景時沒有畫面更新,當場算停。
    const settle = (offset: number) => {
      if (document.visibilityState === 'hidden') { tell(offset, false); return }
      confirmFrame = requestAnimationFrame(() => tell(instance.scrollElement?.scrollTop ?? offset, false))
    }
    // 最後一次轉滾輪(含觸控板)的時間:scrollToFn 補列高時選省時間的寫法(BL-1461)
    const offWheel = listen(tableRef.current, 'wheel', () => { shellRef.current.wheelAt = nowMs() }, { passive: true })
    // 捲動換掉滑鼠底下的列之後,瀏覽器補送的「滑進來」寫著從換掉的那一格來。React 收到時常常還記著那一格,以為「離開」會另外處理、整筆不理 —— 頭像的名片就不開
    // (停下那次重畫越短越常發生)。那一格已經不在頁面上,不會有「離開」了 → 當成沒有來處
    const offOver = listen(tableRef.current, 'pointerover mouseover', (e: MouseEvent) => {
      if (!(e.relatedTarget as Node | null)?.isConnected) Object.defineProperties(e, { relatedTarget: { value: null }, fromElement: { value: null } })
    })
    const stop = observeElementOffset(instance, (offset, isScrolling) => {
      clearTimeout(quietTimer)
      cancelAnimationFrame(confirmFrame)
      if (isScrolling) { tell(offset, true); handledAt = nowMs(); return }
      const remaining = instance.isScrolling ? handledAt + SCROLL_END_MS - nowMs() : 0
      if (remaining <= 1) { settle(offset); return }
      quietTimer = setTimeout(() => settle(offset), remaining) as unknown as number
    })
    return () => {
      stop?.()
      offWheel(); offOver()
      clearTimeout(quietTimer)
      cancelAnimationFrame(confirmFrame)
    }
  }, [])

  // ── 填滿高度(isFillHeight)的上限:外框裡面交給 CSS,外框在父層裡能拿多少由這裡量 ──
  // 排在虛擬化器前面:layout effect 照寫的順序跑,上限先寫好,虛擬化器第一次量到的才是停住的高;排在後面的話,父層會一直長時它先量到整張表,每一列都畫出來一次
  // CSS 那一半:外框、表身外層(bodyRef)、捲動盒一層層直排、會自己縮,所以捲動盒不會超出外框 —— 任何父層、第一次排版、捲軸出現或消失都成立。
  // 父層是直排 flex 也交給 CSS:只要這一盒先縮(`data-dt-yield`,data-table.css;工具列沒寫 shrink-0 也不會被壓扁),不量。
  //   父層只有 max-height 時一定要這樣或照它的上限量:它的高由表格決定,量它現在的高再寫回去就鎖死,列變多、視窗放大都長不回來。
  //   橫排的父層不標:同一個屬性在橫排是分寬度,會改到旁邊那一欄的寬。
  // 量的這一半:其餘的父層(fillHeightRoom)。父層是一般區塊時 `100%` 不扣工具列;橫排、格線排只有 max-height 時 `100%` 沒有東西可算。
  // 量到的只寫一處:表身外層的 `max-height`;有分頁列時要塞進父層的是外面那一層,寫在它身上。React 的 style 都不寫這兩處;
  //   這個屬性不往下繼承,拖動中不會讓每一格重算樣式。
  // 2026-12-26 前上限在捲動盒上、存兩份(停手才更新的 state、拖動中直接寫的):捲軸出現或消失那次重畫會把舊的寫回去,表格矮 150px(BL-1237)。
  // **Q7 mount-time growth fix(2026-05-04 v3 真因)**:不是 visibility race,是 estimateRowHeight
  // 預設 36 ≠ 真實 row height(token md=40 / sm=32 / lg=48),virtualizer initial total = 6×36 = 216,
  // 後續 measureElement 修正到 6×40 = 240,差 24px 視覺看起來像「table 慢慢長高」。fix = estimate
  // 預設 size-aware 對齊 token(見下方 estimateRowHeight default 計算)。
  /** 下面那一段量一次的函式:用 style 換 position 時只叫它,不整段重來(重來會先清掉上限,表格寫 `block` 時捲動位置被夾回最上面) */
  const refitRef = React.useRef<(() => void) | null>(null)
  useLayoutEffect(() => refitRef.current?.(), [style?.position]) // 放在前面:掛上時還沒有東西可叫,不會量兩次
  useLayoutEffect(() => {
    const body = bodyRef.current
    const table = tableRef.current
    if (!isFillHeight || !body || !table || typeof ResizeObserver === 'undefined') return
    /** 有分頁列時外面那一層:要塞進父層的是它,上限寫在它身上,表格在它裡面由 CSS 先縮 */
    const paged = table.parentElement?.hasAttribute('data-dt-paged') ? table.parentElement : null
    // 量的是父層能給多少,不量這一盒自己:自己的高是裡面的列撐出來的,拿它當上限會卡在第一次量到的值,父層變大也長不回來。
    // 父層算內容盒,再扣掉同一個流向裡的兄弟(`fillHeightRoom`)。以前拿父層連內距的高、又只觀察父層:父層有內距、
    // 工具列變高時,橫捲軸與最後一列被外框裁掉(待辦總帳 OE3)。表頭多高不必量:外框裡面由 CSS 自己縮。
    //   閘:`scripts/gates/browser/data-table-invariants.mjs` I37。
    const outer = paged ?? table
    let parentEl: HTMLElement | null = null, scroller: HTMLElement | null = null, growing = false, frame = 0
    const compute = () => {
      // 父層會換人(外面那一層由 `display: contents` 變成有盒子,或反過來):每次重找,換了就重綁。只讀 display,不多排一次版
      const found = resolveFillHeightParent(outer)
      if (!found) return
      if (found !== parentEl) {
        parentEl = found
        bind()
      }
      // 整張表藏著(寬 0):格子高量到 0 不是真的 0,留著藏之前的上限;再出現時觀察器會重量
      if (table.offsetWidth === 0) return
      const cs = getComputedStyle(found) // 每次重看:父層的排法可能隨視窗寬換掉
      const column = isColumn(cs)
      const own = getComputedStyle(table)
      outer.toggleAttribute('data-dt-yield', column)
      // 直排由 CSS 分,不寫(直排自己也會一直長的才寫);有分頁列時上限寫在外面那一層,沒有時寫在外框裡面那一層(外框自己的 maxHeight 歸 React 與產品寫)
      const lifted = /absolute|fixed/.test(own.position)
      let room: number | null = null, grows = false
      if (paged || !lifted) {
        const got = fillHeightRoom(outer, found, cs), was = scroller
        ;({ room, grows, scroller = null } = got)
        growing = grows
        if (scroller !== was) bind() // 用量到的那一個:只寫了橫捲的一層,直向也算會捲,可是它自己也跟著長
        if (column && !grows) room = null
        ;(paged ?? body).style.maxHeight = room == null ? '' : `${room}px`
      }
      // 產品把表格抽離版面(absolute / fixed):它不在直排裡,CSS 不會替它扣掉分頁列、工具列 → 量放它的那一層還剩多少,壓在裡面那一層。
      // 產品自己給了高(`inset-0`、`h-full`)時外框比這個高,就填滿外框。那一層沒有高(只放了這張表,量到 0)時照外框自己的 100%,走下面。
      const holder = paged ?? found
      const left = lifted && fillHeightRoom(table, holder, getComputedStyle(holder)).room
      if (left) {
        body.style.maxHeight = `${left}px`
        body.style.maxHeight = `${Math.max(left, table.clientHeight)}px`
      } else if (paged || column || lifted) {
        // 產品改了外框的 display(「hidden md:block」):外框不是直排,裡面那一層不會自己縮 → 同一種量法(撐這一層的內距、讀外框真的拿到多少)直接壓在它身上
        // 抽離版面的也量:不寫的話,換回一般、重量的那一下捲動盒整個攤開,捲動位置被夾回最上面
        const loose = lifted || own.display !== 'flex'
        // 上限先壓成 0:清掉的話捲動盒整個攤開,捲動位置被夾回最上面。撐的是框線不是內距:直捲軸絕對定位在這一層裡,內距變高它也變高、位置歸 0
        if (loose) Object.assign(body.style, { maxHeight: '0px', borderBottom: '99999px solid' })
        const cap = paged ? null : room // 直排的父層會一直長:上限寫在這一層,不清掉
        body.style.maxHeight = loose ? `${Math.min(table.clientHeight, cap ?? Infinity)}px` : cap == null ? '' : `${cap}px`
        body.style.borderBottom = ''
      }
      if (!loadingBody || grows) return // 父層會跟著長的照預設列數,不把對話框撐滿再縮回來
      // 載入中的骨架要填滿:先撐到比視窗高、讀這一層真的拿到多少;沒有人壓著它(讀回來一樣高)就照預設列數。變數會往下繼承,只在載入中寫(這時沒有資料列)
      body.style.setProperty('--dt-fill-h', '200vh')
      const got = layoutBoxHeight(body)
      body.style.setProperty('--dt-fill-h', got < 2 * innerHeight - 1 ? `${got}px` : '')
    }
    // ⭐ 觀察名單 = 父層(內容盒:padding 變了就是格子變了)+ 父層裡的每個兄弟(border-box:佔掉的是含 padding / border 的整個盒子);
    // 與表身外層(父層自己的大小沒變、只換了排法時,只有它會變大)。父層子節點增減(分頁列在資料到齊後才出現、工具列後掛)→ 重綁名單再算一次。
    // ResizeObserver 在畫之前叫(一格最多一次),直接算才跟得上這一格;不再另外排到下一格
    // 例外:父層會一直長、變的只有捲動盒裡面的東西(工具列變高)→ 下一格才算。當場算的話,裡面那幾層同一格先變高又變回來,瀏覽器丟「ResizeObserver loop」錯誤
    const obs = new ResizeObserver((entries) => {
      if (!growing || !entries.every(({ target }) => target !== scroller && scroller?.contains(target))) compute()
      else frame ||= requestAnimationFrame(() => { frame = 0; compute() })
    })
    const childList = new MutationObserver(() => { bind(); compute() })
    // 父層只改了上限或排法(class、style)時也沒有東西變大小:當場量一次。往上每一層都看:上限可能寫在更外面(父層 `max-height: inherit`、用外層的變數),放大時父層自己不會變。不重綁:重綁會連最外層一起通知,頁面跟著變高時瀏覽器丟「ResizeObserver loop」錯誤,產品的錯誤監看會收到。
    // 先比這幾樣真的變了沒有:拖動、進場動畫每一格都在改 style,不比的話每一格多量一次(父層只有上限時要多排兩次版)
    let layers: HTMLElement[] = [], limit = ''
    const readLimit = () => layers.map((el) => { const { display, flexDirection, maxHeight, overflowY } = getComputedStyle(el); return display + flexDirection + maxHeight + overflowY }).join()
    const limits = new MutationObserver(() => {
      const now = readLimit()
      if (now === limit) return
      limit = now
      compute()
    })
    const bind = () => {
      for (const each of [obs, childList, limits]) each.disconnect()
      layers = []
      for (let el = outer.parentElement; el; el = el.parentElement) {
        layers.push(el)
        obs.observe(el)
        limits.observe(el, { attributeFilter: ['class', 'style'] })
      }
      limit = readLimit()
      // 執行中換 class(展開 / 收合:`absolute inset-0` ↔ 一般):沒有東西變大小,觀察器不響,上限會停在舊的。只看 class:量的時候會動外框的 style,看 style 會自己叫自己
      childList.observe(table, { attributeFilter: ['class'] })
      // 往上每一層都看(含沒有盒子的,長出盒子時會響):父層的高是表格撐的時候,外面變大父層自己不會變
      obs.observe(body)
      // 外面有捲動盒時,到它為止每一層的兄弟都佔它的高,一起看
      for (let el = parentEl; el; el = !scroller || el === scroller ? null : el.parentElement) {
        childList.observe(el, { childList: true })
        for (const child of el.children) if (!child.contains(outer)) for (const each of [child, flowBox(child)]) obs.observe(each, { box: 'border-box' }) // 兩個都看:那張表的分頁列出現、收掉時換另一個佔高
      }
    }
    compute() // 畫之前先算一次
    refitRef.current = compute
    const unlisten = listen(window, 'resize', compute, false) // 父層只有 max-height(vh、斷點)時,視窗變高它自己不會變大,觀察器不響
    return () => {
      for (const each of [obs, childList, limits]) each.disconnect()
      cancelAnimationFrame(frame)
      unlisten()
      refitRef.current = null
      if (paged) paged.style.maxHeight = ''
      // 寫的人自己收:分頁設定有無切換時,React 會把這個節點沿用成裡面那一層(捲動盒),留著就卡在不該在的地方
      body.style.maxHeight = ''
      body.style.removeProperty('--dt-fill-h')
    }
    // 分頁列出現 / 收掉時,外面那一層換了排法(composedContent):格子高跟著變,重綁一次
  }, [isFillHeight, frame, showsPaginationBar, loadingBody])

  // 2026-12-14 起照 AG Grid 37.0.0:捲動時的列緩衝 = 可視範圍上下各 10 列(`rowBuffer` 預設 10;停住沒捲過時只掛 effectiveOverscan,
  // https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/gridOptions.ts#L1047-L1049、
  // https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/rowRenderer.ts#L1679-L1683;
  // 值 = `S.overscan`,上方「列緩衝」那段算、`data-shell-state` 回報的同一個數),捲動中的前後分配見 laneRangeExtractor;
  // 停止捲動判定 150ms(`SCROLL_END_TIMEOUT`,
  // https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L34)。
  // 上面的列多了、少了,看得到的列留在原處(lib/keep-place.ts)
  // 列數跨過門檻的那一次(整張都畫 ↔ 虛擬捲動):虛擬化器剛開或剛關,改從換之前的畫面讀(heldAmong)。
  // wasVirtualRef = 畫面上此刻是哪一種,提交後才換(同一次更新重畫第二遍讀到的仍是換之前那一種)
  const wasVirtualRef = React.useRef(useVirtual)
  // 整張表藏著(分頁籤切走)時捲動盒讀到 0、寫不進去:用藏之前記下的。`top` = 該在的位置、`seen` = 捲動盒最後送來的位置(NaN = 它後來又捲過,
  // 那一筆藏著才送到),都由捲動事件記;`heights` = 整張都畫的換行表每一列的高,由瀏覽器告訴我們
  const awayRef = React.useRef({ top: 0, seen: 0, heights: new Map<unknown, number>(), show: null as (() => void) | null, shown: null as object | null })
  const isAway = () => !centerBodyRef.current?.clientHeight // React 19 的 `Activity` 藏起來時 ref 是 null
  // 虛擬化器在重畫當下就換列、改位置,可是這一遍可能被丟掉;沒提交之前瀏覽器也照樣來通知列高、捲動,會拿還沒上畫面的列去算。
  // 所以每一遍都從畫面上那一份(`shown`)開始,畫完先換回去,提交時才換上這一遍的(`pass.draft`)
  const place = () => { const v = virtualizerRef.current; return v && { options: v.options, scrollOffset: v.scrollOffset, pendingScrollAnchor: v['pendingScrollAnchor'], _holdOffset: v['_holdOffset'] } }
  const switchTo = (to: object) => { Object.assign(virtualizerRef.current!, to).getVirtualItems() }
  // `Activity` 藏著時提交過、還沒打開:虛擬化器已經是那一次的,也從藏之前那一份開始
  const hidden = isAway()
  if (hidden && awayRef.current.shown) switchTo(awayRef.current.shown)
  const shown = place(), pass = { draft: null as typeof shown, row: null as HeldRow | null }
  awayRef.current.shown = shown
  const lastTop = awayRef.current.top
  React.useInsertionEffect(() => {
    // 提交才換:它跟畫面上的列號是一對。重畫時就換的話,這一遍重來(StrictMode 每遍畫兩次、轉場被打斷)就拿新的順序去認舊的列號,留錯列、焦點掉了
    rowsRef.current = rows
    if (!pass.draft) return
    // 畫完到提交之間又捲了多少,一起算進去(補捲動、列高變了都會叫它重畫,不會走到這裡)。整張都畫時虛擬化器沒在記,看捲動事件;
    // 不當場讀捲動盒:這一刻列已經換了一半,讀到的是瀏覽器收過的位置
    const [now, then] = wasVirtualRef.current ? [virtualizerRef.current!.scrollOffset!, shown!.scrollOffset] : [awayRef.current.top, lastTop]
    const moved = now === then ? 0 : now - topNow
    if (pass.row) pass.row.below -= moved
    pass.draft.scrollOffset! += moved
    switchTo(pass.draft)
  })
  const { ids: rowIds, before: rowIdsBefore, keep: mayKeep } = useKeepPlace(rows), box = centerBodyRef.current
  const changed = rowIds !== rowIdsBefore, live = changed && !(hidden || !wasVirtualRef.current)
  // 關掉的虛擬化器記的位置是舊的,整張都畫時讀捲動盒。換資料時也讀:產品在同一刻自己捲過,虛擬化器晚一格才知道,照它記的算會捲回舊位置
  const topNow = (live ? box!.scrollTop + shown!._holdOffset : wasVirtualRef.current ? shown?.scrollOffset : hidden ? awayRef.current.top : box?.scrollTop) ?? 0, keep = mayKeep && topNow > 0
  // 只給這一遍用,不寫進 `shown`:這一遍沒提交時,虛擬化器要等通知到了才知道捲過,才會掛上那裡的列
  if (live) virtualizerRef.current!.scrollOffset = topNow
  const crossing = wasVirtualRef.current !== useVirtual
  // 要停在原處的那一列。看得見又沒跨門檻的由虛擬化器或瀏覽器自己留;整張都畫的照樣先記著:藏起來跟換資料可能是同一次更新,提交時才知道
  const was = keep && (!hidden && crossing ? changed && rowsDrawn(box!) : !wasVirtualRef.current ? rowsStacked(rowIdsBefore, awayRef.current.heights, resolvedEstimate) : hidden && changed && virtualizerRef.current!.measurementsCache)
  const heldRow = pass.row = was ? heldAmong(was, hidden ? topNow : box!.scrollTop, scrollGeomRef.current.height, rowIdsBefore, rowIds) : null
  const keepPlace = keep && changed && useVirtual && !crossing && !heldRow
  const topIsBack = keepPlace && virtualizerRef.current ? standInForTop(virtualizerRef.current, rowIds) : null
  // 列高照列 id 記:刪列、插列、排序、展開子列後,每一列的高跟著它走,不必重量
  const rowKeyAt = React.useCallback((index: number) => rowIds[index]?.id ?? index, [rowIds])
  const virtualizer = useRowVirtualizer({
    count: rows.length,
    getItemKey: rowKeyAt,
    // 'end' = 換資料時照列 id 把看得到的列留在原處(認最上面那一列;它自己被拿掉時由 standInForTop 換成下一個還在的)。它另外會在捲到最底時跟著列變高往下捲,這裡不要(門檻 -1 = 永遠不算在最底)
    anchorTo: keepPlace ? 'end' : 'start', scrollEndThreshold: -1,
    // V scroll 現在在 centerBodyRef(不是外層 bodyRef)
    getScrollElement: () => centerBodyRef.current,
    estimateSize: () => resolvedEstimate,
    overscan: shellRef.current.overscan,
    // 換回整張都畫的那一次還開著,提交了才關(下方):重畫時就關,那一遍被丟掉時量好的列高已經清了
    enabled: useVirtual || wasVirtualRef.current, rangeExtractor: laneRangeExtractor,
    observeElementOffset: observeRowOffset,
    // 剛從「整張都畫」變成虛擬捲動的那一次重畫,虛擬化器還沒量到捲動盒,預設當高 0 = 一列都不畫 → 每一列卸掉再掛,正在打的字就不見(BL-1347)。
    // 捲動盒早就在,直接給它此刻的高與位置;量到之後就用量到的,這兩個不再讀。第一次掛載時盒還不在 = 照預設。
    // 整張表藏著時才變成虛擬捲動:此刻的高是 0,用藏之前記下的,不然切回來第一格沒有列、操作欄的表頭縮成空表那麼窄(BL-1357)
    initialRect: { width: 0, get height() { return centerBodyRef.current?.clientHeight || scrollGeomRef.current.height } },
    initialOffset: () => centerBodyRef.current?.scrollTop ?? 0,
    // 剛換成虛擬捲動:畫面上量好的列高直接交過去,不必從估計值重來
    initialMeasurementsCache: heldRow?.sizes,
    // 整張表藏起來時捲動盒的高量到 0:照著算就一列都不掛,切回來第一格只有灰色佔位、操作欄的表頭縮成空表那麼窄
    observeElementRect: observeBodyRect,
    onChange: (_, sync) => {
      if (sync && !measuringRows) flushSync(bumpShellTick)
      else bumpShellTick()
      // 整張表剛再出現的那一格:藏著時換了密度、寬度,列高這一刻才量到真的,虛擬化器自己重畫要到下一格 → 畫出來之前先畫好(一批列只畫一次)
      const S = shellRef.current
      placeGrownRows()
      if (!S.shown) return
      S.shown = false
      queueMicrotask(() => { S.shown = true; flushSync(bumpShellTick) })
    },
    // 整張表藏起來時每一列都量到 0:當成真的 0,再打開時上方的列一列列「長回來」,直向位置就被補償推走 —— 沿用藏之前的高(2026-12-24)
    measureElement: (el, entry, instance) => {
      const size = measureElement(el, entry, instance), box = instance.scrollElement, index = instance.indexFromElement(el), grown = instance.measurementsCache[index]?.size !== size
      if (size > 0 || box?.clientWidth) {
        // 這一次通知會把整張內容改高:比列淺的兩層先不看
        if (entry && grown) { pauseContentRef.current?.(); rowHeightWatchRef.current?.pause(); shellRef.current.resized = true }
        // 產品剛捲過、捲動事件還沒到:虛擬化器還記著舊位置,照它補列高會捲回原處(剛停下補列那一次最常撞上)→ 變高變矮的列交出去之前先補發一次讓它知道,每一列都照新位置決定補不補。
        // 高沒變的列不補發:用不到位置,這一刻多重畫一次,瀏覽器會多報「ResizeObserver loop」。
        // 換資料、換虛擬捲動、藏起來再打開的那一次不算:捲動盒還沒搬,位置本來就不一樣
        if (size > 0 && box?.clientHeight && !changed && grown && !crossing && !awayRef.current.show && Math.abs(box.scrollTop - (instance['_lastSeenOffset'] ?? box.scrollTop)) > 1) {
          const key = instance.options.getItemKey(index)
          box.dispatchEvent(new Event('scroll'))
          // 補發那一下會當場重畫,產品同一格排著的換資料也一起畫完:第幾列已經是別列了 → 記到這個元素現在那一列,原本那一格維持原來的高
          if (instance.options.getItemKey(index) !== key) {
            if (el.isConnected) instance.resizeItem(instance.indexFromElement(el), size)
            return instance.itemSizeCache.get(instance.options.getItemKey(index)) ?? instance.measurementsCache[index]?.size ?? size
          }
        }
        return size
      }
      return instance.itemSizeCache.get(instance.options.getItemKey(index)) ?? instance.options.estimateSize(index)
    },
    // 表頭在捲動盒裡黏頂(照 AG 37):捲到某一列(scrollToIndex,格游標 / focusCell)時,可視窗下緣要扣掉被表頭佔去的那一段,
    // 否則往下對齊的列會停在可視窗下緣再往下一個表頭高(看不到)。只影響「捲到某一列」的對齊,不影響掛哪些列。
    scrollPaddingEnd: agHeaderH,
    // 預設寫法(react-virtual 的 elementScroll)不變,只多記兩件事:位置跟著內容搬了多遠;這一筆是不是列高補償(帶數字的 adjustments)—— 密度觀察者用(BL-181,見 compensatedSinceScrollRef)
    scrollToFn: (offset, options, instance) => {
      if (options.adjustments !== undefined) compensatedSinceScrollRef.current = true
      // 有人叫它捲到某一列。`behavior` 有沒有值分不出來:virtual-core 3.22.5 起每一筆都帶、沒指定就是 'instant' → 'instant' 要另看有沒有進行中的指令
      const called = options.adjustments === undefined && options.behavior && (options.behavior !== 'instant' || instance['scrollState'])
      const withContent = !called && (keepPlace || heldRow || options.adjustments !== undefined)
      const from = instance.scrollElement?.scrollTop ?? 0, synced = syncedScrollRef.current
      // 還沒放開直捲軸:虛擬化器替長高的列補位置不是使用者捲的,照自己寫的記,不然捲動事件一到就當成使用者接手、停在半路(2026-12-29)。
      // 補的時候頁面還沒長高,瀏覽器會夾住,長高後它再寫一次,那一次不帶 adjustments,只認得出「不是有人叫它捲」(scrollState 空的)。
      // 寫之前位置已經不是我們寫的 = 使用者或產品真的捲了,不記
      const ours = vBarRef.current && (withContent || !instance['scrollState']) && synced.boxY != null && Math.abs(from - synced.boxY) < 1
      // 換資料那一次不寫 `scrollTop`(會把產品同一刻叫的平滑捲取消),挪不動才寫。往上捲時補列高也一樣(BL-1461):產品平滑捲回最上面,路上的列一量到真高就要補,一寫就停在半路。
      // 在最底附近補的時候頁面還沒長高:先挪到當下的最底,長高後虛擬化器再叫一次(不帶 adjustments),那一次也不寫
      // 分不出是不是平滑捲沒關係:停的位置相同,挪的多排一次版 —— 所以剛轉過滾輪(`wheelAt`)、表格自己捲的(`drivenAt`)照舊用寫的;往下不挪(終點在下面,補了也追不上)
      const box = instance.scrollElement
      if (!box) return // 上一次重畫可能把表格拿掉了(BL-1599)
      const keep = withContent && options.adjustments === undefined
      const up = !called && instance.scrollDirection === 'backward' && performance.now() - Math.max(shellRef.current.wheelAt, shellRef.current.drivenAt) > SCROLL_END_MS
      if (!(keep || up) || !scrollWithContent(box, Math.min(offset + (options.adjustments ?? 0), box.scrollHeight - box.clientHeight))) elementScroll(offset, options, instance)
      // 列高補償不算 —— 快甩途中每次重畫都會補,算了就等於整段都不分批
      if (called) noteDriven(shellRef)
      // 同一道指令又寫一次 = 量到真高後在動畫影格裡補位置。這張畫面的捲動事件已經派送完,等下一筆的話這一張就是「位置到了、列還沒換」(自動換行的表按 End 閃一張)
      // → 當場補一筆,跟拖直捲軸同一種寫法;AG Grid 37 也是寫完位置就在同一圈重畫(`gridBodyScrollFeature.ts#L651-L652`)。
      // 第一次寫不補:可能在 layout effect 裡(產品叫 focusCell),那時不能同步重畫(BL-1477,2027-01-01)
      const command = instance['scrollState'], again = called && shellRef.current.command === command
      shellRef.current.command = command
      if (again) box.dispatchEvent(new Event('scroll'))
      if (ours) synced.boxY = box.scrollTop
      // 資料或列高變了、位置跟著內容搬的那一段不是使用者捲的:上一次重畫的位置一起搬,才不會算成捲得很快、只補幾列(BL-905 快滾時分批補列)。
      // 有人叫它捲到某一列的(`called`),照算
      if (withContent) {
        const S = shellRef.current, to = box.scrollTop, moved = to - from
        // 緊接著整張表就藏起來的話,瀏覽器挪的這一段不會再通知;不記,打開時會當成產品自己捲過
        if (!isAway()) awayRef.current.seen = to
        if (S.renderOffset != null) S.renderOffset += moved
        if (S.committedRenderOffset != null) S.committedRenderOffset += moved
      }
    },
    // 2026-05-14 P3 perf tune(per codex+Layer A 共識,user 拍板「全部做完」+
    // CPU-throttle-reproducible verify infra):停捲判定 150ms(`SCROLL_END_MS`,
    // 同 AG Grid 37 的 `gridBodyScrollFeature.ts#L34`)。對齊 TanStack Virtual `isScrollingResetDelay` API。
    isScrollingResetDelay: SCROLL_END_MS,
    // **收到捲動位置的那一個畫面更新裡就畫完**(`onChange` 裡的 `flushSync`,2026-12-22;同 react-virtual 預設的 `useFlushSync: true`)。AG 37 是「捲動事件只記位置,同一個畫面更新的 rAF 裡 flushSync 提交」
    // (data-table-scroll-performance.spec.md「照搬 AG Grid 參數的前提」排程列)—— 兩種都趕得上那一次送出的畫面。交給 React 排程(`false`)時,重畫排在那個畫面更新**之後**:
    // 主執行緒每一次送出畫面,捲進來的那一段都還沒有列,看得到骨架底。同機交錯、釘選欄滾輪:中央區只剩骨架底最長 275ms → 0(beta.167 也是 0)。
    // 2026-12-14 到 12-22 之間是 `false`:當時量到同步畫的長工較多,多的是同一個位置重掛緩衝列(停捲誤判,見 observeRowOffset)與反向新掛的列(見 laneRangeExtractor),
    // 兩個都修掉之後長工與 beta.167 相當。更早的兩面量測原文在 governance/planning/2026-12-17-bl011-scroll-performance-evidence.md。
  })

  topIsBack?.()
  // 剛換成虛擬捲動:同一次重畫就照那一列的新位置掛列,捲動盒由虛擬化器在提交時寫
  if (useVirtual && heldRow) {
    virtualizer.getTotalSize()
    virtualizer.scrollOffset = Math.max(0, scrollTopFor(virtualizer.measurementsCache, heldRow, rowIds) ?? 0)
    // 來回跨門檻是掛回同一個捲動盒,虛擬化器會改用盒子此刻(還沒搬)的位置 → 當成沒掛過
    virtualizer['_detachedFrom'] = null
  }
  // eslint-disable-next-line repo/no-ref-write-in-render -- 掛上之後一直是同一個物件(2026-12-27 新增)
  virtualizerRef.current = virtualizer
  // 列高估計值變了(密度在掛載後才改:整頁、區塊 data-ui-size / data-density;上方「estimate 預設 size-aware 對齊 token」)→
  // 清一次量測快取,並把捲動位置換算回原本在視窗頂端的那一列(2026-11-17 A69;data-table.spec.md「二、高度模式」)。
  // 為什麼要清:TanStack Virtual 的位置表只從「這次量到尺寸有變的最小列號」往後重算(virtual-core `getMeasurements` 的 min),
  // 估計函式換了不算 —— 捲到中段才換密度,視窗上方沒再畫過的列停在舊列高,一萬列量到總高 440,080(應 480,000)。
  // 為什麼要換算:清掉之後每一列的位置都照新列高重排,不換算的話同一個 scrollTop 指到的是別的列(畫面跳走)。
  // 換算 = 頂端那一列的新起點 + 原本露出的比例 × 新列高;畫面上留著的仍是同一批列。
  // **頂端那一列與比例從哪來(2026-12-02 BL-180)**:密度改變 → 用上方觀察者在「偵測到密度改變那一刻」記的錨點(同一次密度訊號的才用);
  // 沒有錨點(估計值是因為 size / standardRowHeight 變的)才照下方當場算。換算之後**立刻在表身補發一次 scroll 事件**。
  // 為什麼要補發【AI 推導,工程修正;2026-12-02 驗證者逐步追蹤 + 試改版七種情境實量;2026-12-13 BL-011 升 virtual-core 3.20.0 重驗】:
  // 換算(`scrollToOffset`)之後、瀏覽器的 scroll 事件到之前,虛擬化器記的捲動位置還是舊的,這段窗口裡任何一次列高補償都算錯。
  // 兩代錯法不同:3.13.23 的 `resizeItem` 寫 `scrollTo(記下的捲動位置 + 累計補償量)`(`@tanstack/virtual-core/src/index.ts:1034-1062`),把換算整個蓋掉
  // (2026-12-02 實量展示「自動行高」第 4 張表捲到 990、標準 → 寬鬆:換算寫 1016,下一次補償寫 1403,頂端列 18 → 24);
  // 3.19.x 起改成指令讀回前(`_awaitingCommandReadBack`,3.20.0 `@tanstack/virtual-core/src/index.ts:3231`)這段窗口的補償直接不做 —— 錨點上方的列在這段時間變高,錨點列就被往下推。
  // 補發的那一次讓虛擬化器當下讀到新位置,之後的補償從對的位置算起;瀏覽器本來就會為這次捲動位置改變送一次真的,只是早幾毫秒。
  // 三版同一個場景的重演數字(錨點列此刻 807;不補發 / 補發):3.13.23 = 1093 / 807、3.19.17 = 800 / 807、3.20.0 = 800 / 807
  // —— 閘 `scripts/gates/browser/data-table-row-estimate-density-invariant.mjs` 的 `tanstackStaleOffsetCheck`(--selftest 跑,含兩面假套件)。
  // 不改成關掉虛擬化器的捲動補償(`shouldAdjustScrollPositionOnItemSizeChange`):換算之後才掛上的列就不補償,畫面反而偏。
  const lastEstimateRef = React.useRef(resolvedEstimate)
  useLayoutEffect(() => {
    const prev = lastEstimateRef.current
    lastEstimateRef.current = resolvedEstimate
    if (prev === resolvedEstimate) return
    const signalled = densityAnchorRef.current
    densityAnchorRef.current = null
    if (!useVirtual) return
    const own = signalled && signalled.epoch === densityEpochRef.current ? signalled : null
    const el = centerBodyRef.current
    const offset = el ? el.scrollTop : 0
    // 先讀一次(也順便消化掉待重算的列號 —— 量到新尺寸的列會排一個「從這一列往後重算」,下面清完之後就不會只從那一列算起)
    const anchor = virtualizer.getVirtualItemForOffset(offset)
    const shown = anchor && anchor.size > 0 ? Math.min(1, Math.max(0, (offset - anchor.start) / anchor.size)) : 0
    // 清快取但已掛上的列量回真實高度(measureKeepingMountedRows;只清不量 = 沒重畫、尺寸沒變的列停在估計值,高的列壓到下一列,BL-172)
    measureKeepingMountedRows(virtualizer)
    // 立刻重算整張位置表(getVirtualItemForOffset 會跑一次 getMeasurements;待重算的列號上面已消化 → 從第 0 列算起)。
    // 不等下一次 render 才算:中間若有列被量到新尺寸,位置表又會只從那一列往後算,上方停在舊列高
    virtualizer.getVirtualItemForOffset(0)
    if (!own && (!anchor || offset <= 0)) return
    const moved = virtualizer.measurementsCache[own ? own.index : anchor!.index]
    if (!moved) return
    virtualizer.scrollToOffset(moved.start + (own ? own.shown : shown) * moved.size, { align: 'start' })
    el?.dispatchEvent(new Event('scroll'))
  }, [resolvedEstimate, useVirtual, virtualizer])
  // 一次 render 只取一次 virtual items(預排隊 / 列高同步 / 三區 render 共用同一份快照;Codex R20 A3)
  // 非虛擬模式回模組層常數,不寫 `[]`:字面值每次 render 都是新身分,會讓拿它當相依的 effect 每次 render 都跑。
  const rowVirtualItems = useVirtual ? virtualizer.getVirtualItems() : EMPTY_VIRTUAL_ITEMS
  // 這一次重畫換進來幾列(跟上一次掛著的範圍比):不超過門檻 = 慢速捲動,新掛上的列直接畫完整版(RowScrollGate 掛上時讀;2026-12-18 BL-679)。
  // 以 virtual items 的身分記「算過了」:同一份範圍重跑(StrictMode 的第二次 render、與捲動無關的重畫)不重算,免得第二次看到 0 列換進來。
  const rowMountFullRef = React.useRef(true)
  if (rowVirtualItemsRef.current !== rowVirtualItems) {
    // 閘用開關(scripts/gates/browser/data-table-scroll-cost.mjs S1 對照組三;同 `__dtRowRenderStats` 其他欄位,正常執行沒有這個物件):
    // 設了 = 慢速捲動也先畫輕量版(= 拿掉這條規則),用來證明那條檢查在規則被拿掉時會紅。
    // eslint-disable-next-line repo/no-ref-write-in-render -- 這一遍新掛上的列在同一遍重畫裡就要讀(2026-12-27 新增)
    rowMountFullRef.current = !renderStats()?.liteOnSlowScroll && rowVirtualItems.filter((r) => !mountedRowIndexesRef.current.has(r.index)).length <= SLOW_SCROLL_MAX_ENTERING_ROWS
  }
  // eslint-disable-next-line repo/no-ref-write-in-render -- 只有算要掛哪幾列時讀(重畫、提交),事件不讀;那一遍被丟掉,頂多多掛或少掛幾列緩衝(2026-12-27 新增)
  rowVirtualItemsRef.current = rowVirtualItems
  // eslint-disable-next-line repo/no-ref-write-in-render -- 同上一行(2026-12-27 新增)
  mountedRowIndexesRef.current = new Set(rowVirtualItems.map((r) => r.index))
  /**
   * 指標底下那一列的 id(2026-09-11;user:「游標明明到了,table row 的反應卻要等好一陣子」)。
   *
   * 用 ref 不用 state:hover 是高頻事件,改 state 會每次 mousemove 重繪整張表(delegation 當初就是為了避免這個)。
   */
  const hoveredRowIdRef = React.useRef<string | null>(null)
  const markedRef = React.useRef<HTMLElement[]>([])
  /** 有列亮著時拆掉表外監聽的函式(見 setHoveredRow) */
  const unwatchRef = React.useRef<(() => void) | null>(null)
  // 關掉的表放掉自己記著的畫面:瀏覽器引擎或產品只要還拿著這張表的 `table`,就經由它的設定連到這支元件手上的元素,整張表的畫面跟著收不掉(BL-1427)。
  // 三處:標過的列;虛擬化器剛放開的捲動盒(virtual-core `cleanup` 的 `_detachedFrom`,等同一個盒再掛回來);浮層宿主(拖曳的設定也拿著它,從拆下來的那棵樹拿開就只剩它自己)。
  // 寫成 insertion effect:它的收尾只有真的關掉才跑,整塊藏起來、嚴格模式都不跑;看「元素還在不在頁面上」分不出來 —— 產品自己掛的容器可能先移走。等這次更新做完才放:浮層宿主 React 自己也要拿開
  const lastHostRef = React.useRef(overlayHost)
  // eslint-disable-next-line repo/no-ref-write-in-render -- 只在整張表關掉時讀,那時記著的宿主不管是哪一遍寫的都該收掉(2026-12-27 新增)
  if (overlayHost) lastHostRef.current = overlayHost
  React.useInsertionEffect(() => () => queueMicrotask(() => {
    markedRef.current = []
    unwatchRef.current?.()
    virtualizer['_detachedFrom'] = null
    lastHostRef.current?.remove()
  }), [virtualizer])
  /** 這一趟拖曳有沒有丟掉過「滑進來」(寫入端 = enterLeaveHandlers.onMouseOver,讀取端 = syncMissedHover) */
  const missedHoverRef = React.useRef(false)

  /**
   * 這個元素在**本表**的哪一列(null = 不在);滑進、滑出、捲動後的補正都問這一支(BL-1323)。
   *
   * 列號每張表都從 0 起,所以列要認最近的那張表是不是自己:滑鼠一步跳到另一張表、從列裡開的浮層放著另一張表(mouseover 經 React portal 冒泡進來)
   * 都不算;格子裡放著另一張表時往外找,算到裝著它的那一列。把手 portal 在浮層宿主裡、不在任何列裡(見 RowDragHandle),認自己的宿主。
   */
  const rowIndexAt = React.useCallback((target: EventTarget | null): string | null => {
    if (!(target instanceof Element)) return null
    const handle = target.closest<HTMLElement>('[data-hover-row-index]')
    if (handle && overlayHost?.contains(handle)) return handle.dataset.hoverRowIndex ?? null
    return ownClosest(tableRef.current, target, '[data-row-index]')?.dataset.rowIndex ?? null
  }, [overlayHost])

  /**
   * hover 標記的**唯一寫入者**(2026-09-16 user:「捲動之後很容易會出現一個畫面同時有兩筆 row 呈現 hover 的狀態」)。
   *
   * 不變式:**同一時間最多一列被標記,而且是指標底下那一列**。後半句本來就有人守,前半句以前沒有任何一行程式負責 ——
   * 它只是「mouseover 加 / mouseout 減成對出現」的副作用,而捲動會把這一對拆散:
   *   捲動中瀏覽器不會每幀重算指標在哪一列(它的命中點落後畫面 1–4 列),於是 `syncHoverUnderPointer` 先把標記移到新列;
   *   瀏覽器遲來的 mouseout 帶著**舊**索引,去刪一個早就被清掉的索引(空轉),剛才那一列的標記就成了孤兒;
   *   接著遲來的 mouseover 只加不清 —— 畫面上兩列同時亮。
   * 而且不會自己好:sync 的快速略過條件只看「指標底下那列有沒有被標」,孤兒出現後它永遠成立(見下方 sync)。
   *
   * 所以清除**不能用瀏覽器記得的舊索引定址**,只能用「接下來該亮哪一列」反推:標記新列的同一個動作把其餘所有列清掉。
   * 列的底色只吃這個標記(`data-[hovered]:bg-neutral-hover`),瀏覽器原生 `:hover` 不參與上色,
   * 所以標記留在舊列上時,不管重算幾次都救不回來 —— 必須由寫入端保證互斥。
   * 機械閘:`scripts/gates/browser/data-table-hover-exclusivity-invariant.mjs`(任一幀最多一列亮;對照組拿掉互斥必紅)。
   */
  const setHoveredRow = React.useCallback(function mark(idx: string | null) {
    const table = tableRef.current
    if (!table) return
    unwatchRef.current?.()
    // 滑出不一定會到(見 watchPointerOver),所以有列亮著時,指標到了不是本表任何一列的地方就熄掉
    unwatchRef.current = idx == null ? null : watchPointerOver((e) => rowIndexAt(e.target) ?? mark(null))
    for (const n of markedRef.current) delete n.dataset.hovered
    markedRef.current = []
    hoveredRowIdRef.current = rowIdAt(idx)
    if (idx != null) {
      const next = ownAll(table, `[data-row-index="${idx}"]`)
      for (const n of next) n.dataset.hovered = ''
      markedRef.current = next
    }
  }, [rowIndexAt, rowIdAt])

  /**
   * 捲動造成的「指標底下換了一列」瀏覽器不會告訴我們,所以每次捲動 commit 之後自己對一次(2026-09-11)。
   *
   * 實測(4× 節流、指標完全不動、`Input.synthesizeScrollGesture`):整段手勢期間指標底下那一列
   * **一次 `mouseover` 都沒有收到** —— `data-hovered` 還留在早就捲出視窗的舊列上,指標底下的列
   * 既沒有底色也沒有把手;手勢結束後瀏覽器才補派一次。CSS `:hover` 沒有這個問題(瀏覽器每幀自己算),
   * 本表因為要跨三個捲動區同步同一「邏輯列」才用
   * `data-hovered` 代理,代價就是得自己補上瀏覽器免費提供的那一半。
   *
   * 做法:用最後已知的指標座標做一次 `elementFromPoint`,把 `data-hovered` 與 `hoveredRowIdRef` 對到真正在指標底下的那一列。
   * 每一筆捲動只問一次:有換列的在換完那次 commit 之後問,沒換列的在捲動事件當下問(見 onCenterBodyScroll)。
   */
  // 指標座標追蹤只在啟用 hover 時掛(模組層一個 listener,多張表共用 ref-count)。
  React.useEffect(() => (enableHover ? trackRowPointer() : undefined), [enableHover])

  const syncHoverUnderPointer = React.useCallback(() => {
    if (!enableHover) return
    const table = tableRef.current
    const { x, y } = rowPointerPos
    if (!table || Number.isNaN(x)) return
    // 巢狀 hover(2026-09-25,SSOT = data-table.spec.md「八、Row 狀態」巢狀 hover 條):指標停在本表的列把手上 = 還在它那一列。
    // 一般捲動時把手已被 rowDragScrollLatch 設成 pointer-events:none、這裡打不到它;會走到這支的是「捲動停下後的補齊重畫」
    // 剛好發生在指標已移到可見把手上的那一刻(依程式時序推得,未實測重現)—— 不認把手,那一刻整列會被清掉、只剩把手亮。
    const idx = rowIndexAt(document.elementFromPoint?.(x, y))
    const id = rowIdAt(idx)
    // 不能只比 id:同一列**換了一個 DOM 節點**時,新節點身上沒有 `data-hovered`,
    // 而 id 沒變 —— 只比 id 會在那一幀直接 return,留下「列在指標底下卻沒底色」的空窗(實測 1 幀)。
    // 略過條件必須含**互斥**:只比「指標底下那列有沒有被標」會在髒狀態下判定一切正常 —— 孤兒列亮在別處,
    // 這個條件看不到它,於是每次 commit 都被略過,兩列同時亮的狀態永遠不會被清掉(2026-09-16 實測:等 10 秒、
    // 滑到別列、把指標移出表格都不會好,只有那列被虛擬捲動回收才消失)。改成「被標記的**全部**都是這一列」。
    const marked = markedRef.current
    const exclusive = marked.length > 0 && marked.every((n) => n.isConnected && n.dataset.rowIndex === idx)
    if (id === hoveredRowIdRef.current && (idx == null || exclusive)) return
    setHoveredRow(idx)
  }, [enableHover, setHoveredRow, rowIndexAt, rowIdAt])
  /**
   * 拖影從頁面拿掉之後,把拖曳中丟掉的「滑進來」補上(BL-1269)。
   * 拖影在指標右下方:最後一下往左上移時,指標先壓到底下的列,那次 `mouseover` 被「拖曳中只准來源列亮」擋掉;按 Esc 後瀏覽器認為指標
   * 沒換地方、不會再送,那一列要離開再回來才會亮。只在真的丟掉過時才問:觸控拖曳不送 `mouseover`,手指放開後不該有列亮著。
   */
  const syncMissedHover = React.useCallback(() => { if (missedHoverRef.current) syncHoverUnderPointer() }, [syncHoverUnderPointer])

  /**
   * 捲動結構(單盒結構,照 AG Grid 37.0.0;data-table.spec.md「三、三區域架構」):表身與表頭在**同一個**原生捲動盒裡
   * (`centerBodyRef`,`overflow:auto`、原生捲軸藏起來),直 / 橫都由瀏覽器(合成器)捲整盒;表頭黏頂、左右釘選各一整塊面板 sticky,
   * 所以三區與表頭恆在同一個捲動位移上,沒有任何 JS 同步捲動。使用者看得到的兩條捲軸是原生代理捲動元素(`hProxyRef` / `vProxyRef`,
   * AG `fakeHScrollComp` / `fakeVScrollComp`),捲動盒動了代理跟上、代理被拖了寫回捲動盒 —— 同 AG
   * `gridBodyScrollFeature.ts`(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L320-L338)。
   * 不會互相回打:scroll 事件晚一拍才到,到的時候**另一邊可能已經又往前捲了**,所以「兩邊現在的值不同」不代表使用者動了這一邊。
   * 要分辨的是「這一邊停在我們上次寫進去的地方」還是「使用者把它帶到別處」—— 記住每次寫進去、讀回來的值(`syncedScrollRef`),
   * 事件到時跟它比:一樣 = 我們自己寫的,不傳回去;不一樣 = 使用者捲的,才帶動另一邊。
   * (2026-12-22:直向原本比的是捲動盒現在的位置,每一格滾輪都可能被寫回上一格,同樣的輸入少捲兩成。)
   */
  const writeScroll = React.useCallback((el: HTMLElement | null, axis: 'x' | 'y', value: number) => {
    if (!el) return
    if (axis === 'x') { if (el.scrollLeft !== value) el.scrollLeft = value }
    else if (Math.abs(el.scrollTop - value) >= 1) el.scrollTop = value
  }, [])
  const isOwnScroll = React.useCallback((side: 'proxyX' | 'proxyY' | 'boxY', now: number) => {
    const synced = syncedScrollRef.current, at = synced[side]
    if (at != null && Math.abs(now - at) < 1) return true
    synced[side] = null
    return false
  }, [])
  const hProxyRef = React.useRef<HTMLDivElement | null>(null)
  /** 空表時的中間區(列區只有一列空狀態);有資料時的列在 rowsContainerRef(renderLaneBody)。 */
  const centerPanelRef = React.useRef<HTMLDivElement>(null)
  const rowsContainerRef = React.useRef<HTMLDivElement>(null)
  /** 目前的橫向位置(捲動盒與代理都已套用的值);scroll 事件拿它判斷「是不是我們自己寫的那一筆」。 */
  const scrollXRef = React.useRef(0)
  /** 橫向最大捲動量 = 捲動盒內容寬 − 可視寬(measureScrollbarGutters 算)。 */
  const maxScrollXRef = React.useRef(0)
  /**
   * overlay 捲軸(厚度 0)時兩條代理疊在表身上(橫的在底部 16px、直的在最右 16px):**平常看不見也不接指標**
   * (最後一列底部、最右一欄那一帶照常點得到),只有那一軸正在捲(最後一次捲動後 `OVERLAY_SCROLL_ACTIVE_MS` 內)
   * 或指標正按著它拖時才出現、才接 —— 照 AG Grid 37.0.0 `.ag-apple-scrollbar`:平常 `opacity:0; visibility:hidden`,
   * 那一軸 bodyScroll 時加 `ag-scrollbar-scrolling`、停一段時間拿掉(ag-grid-community@37.0.0 dist/package/main.esm.mjs
   * 第 11331–11375 行 `addActiveListenerToggles` / `onScrollStart` / `onScrollEnd`;CSS 同檔核心樣式 `.ag-body-horizontal-scroll,.ag-body-vertical-scroll`)。
   * 滑鼠停在已經出現的捲軸上時不收(AG 的 `ag-scrollbar-active`;macOS 原生捲軸也是,Chromium `ui/native_theme/scrollbar_animator_mac.cc`
   * `MouseDidEnter`)—— 收了的話,捲完再移過去按,會按到底下的格子。直接寫屬性,不經 React(捲動時不重畫表格)。傳統捲軸(佔版面)不受影響。
   */
  // x / y = 那一軸「停下來」的計時器,0 = 沒有在捲
  const overlayProxyStateRef = React.useRef({ x: 0, y: 0, pressed: null as 'x' | 'y' | null, hovered: null as HTMLElement | null })
  const syncOverlayProxy = React.useCallback((axis: 'x' | 'y') => {
    const p = axis === 'x' ? hProxyRef.current : vProxyRef.current
    if (!p || !p.hasAttribute('data-overlay')) return
    const s = overlayProxyStateRef.current
    p.toggleAttribute('data-active', s[axis] > 0 || s.pressed === axis || s.hovered === p)
  }, [])
  const markOverlayProxyScrolling = React.useCallback((axis: 'x' | 'y') => {
    const p = axis === 'x' ? hProxyRef.current : vProxyRef.current
    if (!p || !p.hasAttribute('data-overlay')) return
    const s = overlayProxyStateRef.current, was = s[axis]
    clearTimeout(was)
    s[axis] = setTimeout(() => { s[axis] = 0; syncOverlayProxy(axis) }, OVERLAY_SCROLL_ACTIVE_MS) as unknown as number
    if (!was) syncOverlayProxy(axis)
  }, [syncOverlayProxy])
  React.useEffect(() => () => { const s = overlayProxyStateRef.current; clearTimeout(s.x); clearTimeout(s.y) }, [])
  const onOverlayProxyHover = (axis: 'x' | 'y') => (e: React.PointerEvent<HTMLElement>) => {
    overlayProxyStateRef.current.hovered = e.type === 'pointerenter' ? e.currentTarget : null
    syncOverlayProxy(axis)
  }
  /**
   * 放開直捲軸:等它停了(按軌道是平滑捲一頁)、貼著底的列也量完了,才換回真的高;使用者自己又捲了表身(`now`)就不等。
   * 放手前先量一次,還沒貼著底就貼回去再等:主執行緒忙的時候,這個計時器可能搶在「內容長高了」的通知之前,不量就停在半路(2026-12-29)。
   * 內容一直在長的表等 20 輪(每輪 150ms,最少 3 秒)就放手,不會一直抓著。【AI 推導】沒有外部出處:放慢 10 倍時量到一次重畫最久約 2 秒,3 秒蓋得過;
   * 主執行緒忙的時候計時器不會跑,輪數不會白白用掉。再久,拇指就一直停在按著時的比例,跟表身對不上。
   */
  const letGoOfBar = React.useCallback((now?: boolean) => {
    const bar = vBarRef.current
    if (!bar || overlayProxyStateRef.current.pressed) return
    const moving = () => nowMs() - shellRef.current.drivenAt < SCROLL_END_MS
    if (!now && !moving()) measureScrollbarGutters()
    if (!now && moving() && (bar.waits = (bar.waits ?? 0) + 1) < 20) { setTimeout(letGoOfBar, SCROLL_END_MS); return }
    bar.rows = -1
    measureScrollbarGutters()
  }, [measureScrollbarGutters])
  // 按著代理拖:放開(pointerup / pointercancel)或下一次沒按鍵的指標移動才算結束 —— 原生捲軸拖曳時瀏覽器不一定把放開送給頁面,
  // 只等 pointerup 會讓代理一直接指標、擋住表身邊緣的點擊。
  /** 浮在上面的捲軸(厚度 0)才有的屬性,橫直兩條同一份 */
  const overlayProxyProps = (axis: 'x' | 'y') => hScrollThickness === 0 && {
    'data-overlay': '', onPointerEnter: onOverlayProxyHover(axis), onPointerLeave: onOverlayProxyHover(axis),
  }
  const onOverlayProxyPointerDown = (axis: 'x' | 'y') => (down: React.PointerEvent<HTMLElement>) => {
    const s = overlayProxyStateRef.current, p = down.currentTarget, x = axis === 'x', at = x ? p.scrollLeft : p.scrollTop
    s.pressed = axis
    syncOverlayProxy(axis)
    if (axis === 'y') vBarRef.current = { rows: rowsRef.current.length, from: at, at }
    const release = (e: PointerEvent) => {
      if (e.type === 'pointermove' && e.buttons !== 0) return
      off()
      s.pressed = null
      syncOverlayProxy(axis)
      // 頁面忙時最後幾步被瀏覽器丟掉,把手停在半路(直 BL-1503、橫 BL-1598)。只補左鍵(右鍵不是拖);按著時載入了更多列也不補,補了會跳過剛載入的那一批
      if (e.type === 'pointerup' && !down.button && (x || vBarRef.current?.rows === rowsRef.current.length)) snapBarEnd(p, at, down, e, x)
      if (x) onHProxyScroll(); else onVProxyScroll() // 放開前最後那一下的捲動事件可能還沒到
      letGoOfBar() // 放開橫的也要:剛放開直的就按住橫的,直的那一次還沒收尾
    }
    const off = listen(window, 'pointerup pointercancel pointermove', release)
  }
  /**
   * 橫向位置的寫入口(單盒結構,照 AG Grid 37.0.0):捲動盒本身原生橫捲(`overflow:auto`),表頭在盒裡黏頂、左右釘選面板各自
   * `position:sticky`,所以橫捲只要寫捲動盒;代理捲軸跟上。鍵盤 ←/→、格游標、代理拖曳都走這一支。
   */
  const applyScrollX = React.useCallback((raw: number) => {
    const cb = centerBodyRef.current
    if (!cb) return
    writeScroll(cb, 'x', Math.min(maxScrollXRef.current, Math.max(0, raw)))
    // 捲動盒被瀏覽器夾住 / 取整之後的實際值才是真相(縮放時 scrollLeft 可能是小數)
    const actual = cb.scrollLeft
    writeScroll(hProxyRef.current, 'x', actual)
    syncedScrollRef.current.proxyX = hProxyRef.current?.scrollLeft
    if (actual !== scrollXRef.current) markOverlayProxyScrolling('x')
    scrollXRef.current = actual
  }, [writeScroll, markOverlayProxyScrolling])
  // eslint-disable-next-line repo/no-ref-write-in-render -- 這支的身分一直不變(2026-12-27 新增)
  applyScrollXRef.current = applyScrollX
  const onCenterBodyScroll = React.useCallback(() => {
    const cb = centerBodyRef.current
    if (!cb) return
    // 每次 scroll 事件記一次視窗頂端錨點、補償旗標歸零(密度觀察者用;BL-181,見 scrollAnchorRef)。垂直位置沒變就不重算(橫捲不影響頂端那一列)
    compensatedSinceScrollRef.current = false
    const store = awayRef.current
    store.show?.() // 剛打開的第一筆可能比尺寸的通知先到
    store.seen = cb.clientHeight ? store.top = cb.scrollTop : NaN
    if (cb.scrollTop !== scrollAnchorRef.current?.top) {
      shellRef.current.rollAt = nowMs()
      scrollAnchorRef.current = readTopAnchor(virtualizerRef.current, cb)
      // 直向代理跟上(AG `gridBodyScrollFeature.ts` onVScroll 先同步代理捲軸,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L320-L338)
      // 這個位置是代理帶過來的就不寫回去:使用者還在拖,代理可能已經又往前了
      // 還貼在最底就不是有人捲走:內容變矮時瀏覽器自己把位置夾低,不算,再長高時照樣跟到底(2026-12-29)
      if (vBarRef.current?.end && cb.scrollHeight - cb.clientHeight - cb.scrollTop < 1) syncedScrollRef.current.boxY = cb.scrollTop
      if (!isOwnScroll('boxY', cb.scrollTop)) {
        letGoOfBar(true)
        if (!vBarRef.current) {
          writeScroll(vProxyRef.current, 'y', cb.scrollTop)
          syncedScrollRef.current.proxyY = vProxyRef.current?.scrollTop
        }
      }
      markOverlayProxyScrolling('y')
      // 指標底下那一列在捲動事件當下就標好 hover(2026-12-14):瀏覽器捲動中不送 mouseover,晚一格畫面更新就有一格沒有底色。
      // 虛擬捲動時等虛擬化器處理完這一筆才對(`observeRowOffset` 的 tell):換了列的,換完那一次已經對過;先在這裡對一次,馬上就被它蓋掉,
      // 白多一次 `elementFromPoint`(每張畫面 1 毫秒多,捲動途中滑過就慢這麼多;2027-01-01,BL-1477)
      if (useVirtual) shellRef.current.syncHover = syncHoverUnderPointer
      else syncHoverUnderPointer()
    }
    // 橫向:捲動盒原生橫捲(滾輪、觸控、瀏覽器的焦點捲動)→ 代理跟上
    if (cb.scrollLeft !== scrollXRef.current) applyScrollX(cb.scrollLeft)
  }, [applyScrollX, writeScroll, isOwnScroll, letGoOfBar, markOverlayProxyScrolling, syncHoverUnderPointer, useVirtual])
  // 代理捲軸:使用者拖曳 / 點軌道 → 寫捲動盒;停在我們上次寫的位置 = 自己寫的那一筆,不回寫
  const onHProxyScroll = () => {
    const p = hProxyRef.current
    if (p && !isOwnScroll('proxyX', p.scrollLeft)) applyScrollX(p.scrollLeft)
  }
  const onVProxyScroll = () => {
    const p = vProxyRef.current
    const cb = centerBodyRef.current
    if (!p || !cb || isOwnScroll('proxyY', p.scrollTop)) return
    noteDriven(shellRef)
    const bar = vBarRef.current, y = p.scrollTop, was = cb.scrollTop
    let to = y
    if (bar) {
      const max = p.scrollHeight - p.clientHeight, bodyMax = cb.scrollHeight - cb.clientHeight, by = y - bar.at
      bar.end = y > max - 1
      // 一頁以內照原距離:按一下軌道、箭頭是「捲一頁、一格」,放大就跳過沒看到的列
      if (bar.end) to = bodyMax
      else if (y) to = was + by * (Math.abs(y - bar.from) <= p.clientHeight ? 1 : by > 0 ? (bodyMax - was) / (max - bar.at) : was / bar.at)
      bar.at = y
    }
    writeScroll(cb, 'y', to)
    syncedScrollRef.current.boxY = cb.scrollTop
    // 列在同一次處理裡就照新位置換好(2026-12-29):這裡已經在派送捲動事件,表身自己的那一筆 Chrome 159 要到下一個畫面更新才給
    // (Chromium 147 同一個就給),那時捲軸又往前拖了 —— 每次送出的都是「新位置、上一個位置的列」,拖多久就多久只看得到骨架底。AG Grid 37.0.0 同樣寫完位置就在同一個畫面更新裡換列
    // (`gridBodyScrollFeature.ts` onVScroll,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L313-L337)。
    // 瀏覽器自己那一筆照樣會到,位置相同,不會再換一次列。
    // 換完再記一次時間:機器忙的時候換一次列就超過 SCROLL_END_MS,只記換列之前的,放開那一刻會被當成早就停了、不等最底那幾列量完(見 letGoOfBar)
    if (cb.scrollTop !== was) cb.dispatchEvent(new Event('scroll'))
    noteDriven(shellRef)
  }
  /**
   * 滑鼠停在捲軸上滾**另一個方向**:代理是捲動盒的兄弟、只捲得動自己那一軸,另一軸瀏覽器會往上找祖先,找不到這張表 —— 不帶就是完全不動
   * (原生捲軸長在捲動盒上,兩個方向都捲得動)。只在另一軸真的有量、捲動盒那一軸也還捲得動時接手,其餘(自己那一軸、已經到底、Ctrl 縮放)
   * 照舊由瀏覽器處理,捲到底再捲就輪到頁面。原生監聽 + `passive: false`:React 的 `onWheel` 是 passive,擋不掉頁面一起捲。
   * 只掛在捲動盒外面這幾塊(捲軸、交會方塊、列首把手;拖曳影子只在拖著時聽),不掛外層 —— 掛外層會讓表身上的每一次滾輪都等主執行緒。
   * `own` = 自己捲得動的那一軸(只有兩條捲軸有)。把手與影子在 beta.167 也沒有轉,停在上面整張表不動(2026-12-23 一起修)。
   * 橫向捲到底不攔,跟停在表身上一樣交給瀏覽器(理由見捲動盒上方 overscroll-behavior 那段)。
   */
  const [hProxyBind, vProxyBind, vStartBind, cornerBind, handleBind, forwardWheel] = React.useMemo(() => {
    const forward = (e: WheelEvent, own: 'x' | 'y' | null) => {
      const cb = centerBodyRef.current
      if (!cb || e.ctrlKey || e.defaultPrevented) return false // 已經有人轉過(拖著時視窗先轉一次)就不再捲第二次
      const shifted = e.shiftKey && e.deltaX === 0
      const dx = shifted ? e.deltaY : e.deltaX
      const dy = shifted ? 0 : e.deltaY
      const maxX = cb.scrollWidth - cb.clientWidth
      const canX = maxX > 1 && dx !== 0 && (dx < 0 ? cb.scrollLeft > 0 : cb.scrollLeft < maxX - 1)
      const canY = dy < 0 ? cb.scrollTop > 0 : dy > 0 && cb.scrollTop < cb.scrollHeight - cb.clientHeight - 1
      if (!((own !== 'x' && canX) || (own !== 'y' && canY))) return false
      e.preventDefault()
      noteDriven(shellRef)
      cb.scrollBy({ left: dx, top: dy, behavior: 'instant' })
      return true
    }
    const bind = (own: 'x' | 'y' | null, ref?: React.MutableRefObject<HTMLDivElement | null>, sticky = false) => {
      return bindEach((el) => {
        if (ref) ref.current = el as HTMLDivElement | null
        if (!el) return
        let release: (() => void) | null = null
        // 列首把手一捲就藏起來、不再接指標,而它有一半在表格外面:指標停在那一半時,停手後再滾就落到頁面上,要動一下滑鼠才捲得動。
        // 所以指標移動之前繼續轉給這張表。只收落在表格祖先上的滾輪(指標底下換成別的東西就不搶);停在表身裡的那一半瀏覽器自己會捲,不掛。
        const hold = (at: WheelEvent) => {
          const cb = centerBodyRef.current
          const box = cb?.getBoundingClientRect()
          if (release || !cb || !box || (at.clientX >= box.left && at.clientX < box.right)) return
          const onHeldWheel = (e: WheelEvent) => { if (e.target instanceof Node && e.target !== cb && e.target.contains(cb)) forward(e, null) }
          const onMove = (e: PointerEvent) => { if (e.clientX !== at.clientX || e.clientY !== at.clientY) release?.() }
          const offWheel = listen(window, 'wheel', onHeldWheel, { passive: false, capture: true }), offMove = listen(window, 'pointermove', onMove)
          release = () => {
            offWheel()
            offMove()
            release = null
          }
        }
        const onWheel = (e: WheelEvent) => {
          if (forward(e, own)) { if (sticky) hold(e) }
          else if (sticky) scrollFromOwner(e, centerBodyRef.current) // 表格這個方向沒得捲 → 外面那一層(對話框內容)
        }
        const offWheel = listen(el, 'wheel', onWheel, { passive: false })
        return () => { release?.(); offWheel() }
      })
    }
    return [bind('x', hProxyRef), bind('y', vProxyRef), bind(null), bind(null), bind(null, undefined, true), forward] as const
  }, [])
  // 浮層宿主裡會接指標的只有列首把手,掛一次就涵蓋每一列
  const overlayHostBind = React.useCallback((el: HTMLDivElement | null) => { handleBind(el); setOverlayHost(el) }, [handleBind])
  // 對話框裡 Shift+滾輪橫捲(2026-12-23):對話框鎖住背景捲動的那一層(react-remove-scroll,在 document 上攔滾輪)只看 `deltaY`,Shift+滾輪被當成直向、
  // 表格直向捲不動就整個擋掉。這裡自己橫捲。只在對話框裡掛 —— 那裡的滾輪本來就等主執行緒,不多花;頁面上的表格照舊由瀏覽器原生捲。
  React.useEffect(() => {
    const root = tableRef.current
    if (!root?.closest('[role="dialog"], [role="alertdialog"]')) return
    const onWheel = (e: WheelEvent) => {
      const cb = centerBodyRef.current
      if (!cb || !e.shiftKey || e.ctrlKey || e.deltaX !== 0 || e.defaultPrevented) return
      const before = cb.scrollLeft
      cb.scrollBy({ left: e.deltaY, behavior: 'instant' })
      if (cb.scrollLeft !== before) e.preventDefault()
    }
    return listen(root, 'wheel', onWheel, { passive: false })
  }, [frame])
  /**
   * 滑鼠停在釘選欄(左 / 右面板)上時在捲動盒標 `data-pinned-pointer`:滾輪捲到頂或底不帶動外面的頁面,跟 beta.167 一樣(規則與理由在 data-table.css)。
   * - 只認滑鼠 —— 手指每滑一次都重新決定要捲誰,沒有「被外面那層佔住」的問題,到底照舊輪到頁面。
   * - 只管滾輪 —— 同一條樣式連鍵盤也擋(焦點在釘選欄的勾選框、到底後按 PageDown,頁面不動),所以按著鍵的時候拿掉、放開再標回來。
   *   按著鍵切去別的視窗(Cmd+Tab)收不到放開,視窗失去焦點也算放開。
   * - 直接改屬性、不進 React state:滑鼠進出一次不該重畫整張表。用原生事件:React 的 `onPointerLeave` 把從釘選欄開出去的選單也算在裡面,
   *   滑鼠移進選單不算離開,選單在滑鼠底下關掉時標記就留在表上。面板拿掉時(取消釘選)不會有離開事件,在這裡清掉。
   */
  const [pinnedLeftBind, pinnedRightBind] = React.useMemo(() => {
    const bind = () => {
      return bindEach((el) => {
        if (!el) return
        const mark = (on: boolean) => { centerBodyRef.current?.toggleAttribute('data-pinned-pointer', on) }
        const onKey = (e: Event) => mark(e.type !== 'keydown')
        let offKeys: (() => void)[] = [] // 含 watchPointerOver:pointerleave 不一定會到
        const leave = () => {
          offKeys.forEach((offKey) => offKey())
          mark(false)
        }
        const enter = (e: PointerEvent) => {
          if (e.pointerType !== 'mouse') return
          leave()
          offKeys = [watchPointerOver((over) => el.contains(over.target as Node) || leave()), listen(window, 'keydown keyup', onKey), listen(window, 'blur', onKey, false)]
          mark(true)
        }
        const offHover = [listen(el, 'pointerenter', enter, false), listen(el, 'pointerleave', leave, false)]
        return () => {
          offHover.forEach((offEach) => offEach())
          leave()
        }
      })
    }
    return [bind(), bind()] as const
  }, [])
  // (單盒結構:表身上的滾輪 / 觸控橫滑不再轉發 —— 表頭、釘選 lane、中間區都在同一個 `overflow:auto` 捲動盒裡,直 / 橫都由瀏覽器原生捲;
  // 原本的 `makeBindWheelForward` / `onHeaderScroll` / `onSecondaryScroll` 隨表頭自己的捲動盒與面板一起退場。)

  // ── Phase 9 Issue 1 fix(2026-05-10):range cells lifted compute + Set ────
  // 計算 spreadsheet range cell IDs(Shift+click rectangle from anchor↔focus),
  // 提供 `rangeCellIdSet` Set → cell wrapper data-range-cell attr for cell-bg fill
  // (per codex Q1 verdict:bg fill 走 cell bg layer 不在 overlay,內容才不被蓋;
  //  layer 的 outer ring / rangeCellIds prop 已 retire — 2026-07-14 對齊清理)
  const rangeCellIdSet = React.useMemo(() => {
    const ids = new Set<string>()
    if (!spreadsheetMode || !rangeAnchor || !rangeFocus || rangeAnchor === rangeFocus) return ids
    const grid = cursorGrid(table)
    const from = splitCellId(rangeAnchor), to = splitCellId(rangeFocus)
    // 列、欄各取錨點到焦點那一段;有一端已經不在畫面上就沒有範圍
    const [rowsIn, colsIn] = grid.map((all, i) => {
      const a = all.indexOf(from[i]), b = all.indexOf(to[i])
      return a < 0 || b < 0 ? [] : all.slice(Math.min(a, b), Math.max(a, b) + 1)
    })
    for (const r of rowsIn) for (const c of colsIn) ids.add(`${r}:${c}`)
    return ids
    // any-allow: react-table runtime lookup
  }, [spreadsheetMode, rangeAnchor, rangeFocus, table])

  // 三區域欄位
  // v9 邏輯方位:start = 左、end = 右(見 columnPinningState)
  const leftCols = table.getStartVisibleLeafColumns()
  const centerCols = table.getCenterVisibleLeafColumns()
  const rightCols = table.getEndVisibleLeafColumns()
  const hasLeft = leftCols.length > 0
  const hasRight = rightCols.length > 0 || hasRowActions
  // 2026-05-06 v13.1:Center region SSOT width — header inner wrapper + body inner wrapper 共用
  // 同一個 minWidth 算法,確保 header / body cell 寬度永遠對齊(前 v8 用 `w-max min-w-full`
  // 在 header(content max-content 小)vs body(content max-content 大)會 diverge 76+ px,
  // user 報:header / row 對不起來(轉述))。
  const centerColsWidth = centerCols.reduce((a, c) => a + c.getSize(), 0)

  /**
   * 橫捲軸是表身下方一整條代理,跨過左右釘選區(data-table.spec.md「捲軸(pinned header / column + scroll canonical)」)。
   * 它本來就跨過釘選區,所以釘選欄底下不讓位、也不另外畫凹槽(2026-12-13 BL-011 第 2 步;對應 AG Grid 37.0.0 的
   * `.ag-body-horizontal-scroll`,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/fakeHScrollComp.ts#L11-L20)。
   */


  /* ── 手寫的巢狀 `columns` ─────────────────────────────────────────
   * 標頭分組要的程式掛在 `dataTableColumnGroup` 建出來的定義上(data-table-column-group.tsx 檔頭);TanStack 的 `{ header, columns: [...] }`
   * 直接寫只畫得出底下的欄名、沒有群組標題。型別已經擋(`DataTableColumnGroupDef` 要有 `groupParts`),這裡給繞過型別的寫法(`as never` / `any` 轉型)。
   */
  useDevEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    const grouped = columnTree.filter((c) => c.columns && !('groupParts' in c))
    if (grouped.length === 0) return
    dsDevWarn('datatable/grouped-columns',
      `[DataTable] ${grouped.length} 個欄位定義手寫了巢狀 \`columns\`,群組標題不會出現;請用 dataTableColumnGroup 建(data-table-header.spec.md「標頭分組」)。`,
      { subject: dsDevSubjectOf(tableRef.current) },
    )
  }, [columnTree])
  /**
   * 欄寬:**算一次**,header 與 body 共用同一組整數(見 `distributeColumnWidths` 的說明)。
   * 這個 Map 是欄寬的唯一真相源,兩邊各自「讀」它、
   * 沒有任何一邊自己重算分配(AG Grid v33.3.2 是 `HeaderCellCtrl.setupWidth` 與 `CellPositionFeature.onWidthChanged`
   * 各自訂閱同一個 `widthChanged`,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L428、
   * https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts#L117-L135;我們是 React 受控渲染讓兩棵 DOM 在同一次 commit 讀同一個 Map,
   * 對 React 而言更強 —— 不可能有一邊漏訂閱)。
   *
   * **三個區都要進來**(2026-09-03 跨模型對照 v33 原始碼後補上釘選區):v33 的
   * `HeaderCellCtrl.setupWidth` / `CellPositionFeature.onWidthChanged` **不分區**,left/center/right
   * 一律寫同一個 `getActualWidth()`;釘選欄只是不參與 flex 分配,不是不走「算一次」。
   * 我先前只做 center,釘選區仍落回 `flex: 1 1 baseSize` 由瀏覽器在 header / body 兩個容器各跑一次
   * ——內容把其中一邊撐寬時兩邊就對不上(spec 缺陷 B;不是使用者回報的「愈右邊差愈多」那個機制,釘選區兩個容器同寬、沒有差額可分)。
   * 我當時把修法定價成「要改成單一捲動容器才拿得到結構性免疫」是錯的:免疫來自「寬度單一來源」,
   * v33 在 header 獨立 viewport 的架構下就已經做到,和捲動容器結構無關。
   *
   * 可用寬度 = 捲動盒寬 − 左右兩塊 − 直向捲軸(`centerBodyWidth`),**算出來的,不是量出來的**;header 比它多出來的部分
   * 變成尾端空白,由 panel 的表頭底色蓋住 —— 這就是 v33 `CenterWidthFeature` 的 `addSpacer`。
   * 拖拉欄寬模式(`enableColumnResize`)本來就兩邊同源(同一個 `getSize()`),不進這條路。
   */
  // 拖拉模式一律回同一個空 Map(2026-12-22):它是列快取的依賴,而拖釘選欄時中段可用寬每一步都變 —— 每步換一個新的空 Map = 每步整張表重畫
  // 四個來源任何一個變了,同一次重畫就分配好。2026-12-14 單盒結構後量的是表頭左右兩塊現在的寬,可是多出一塊(勾選欄、列操作、執行中釘欄)時捲動盒、
  // 表頭中間、內容那一層的大小都不變,觀察器不響 → 欄寬停在舊的,表格多出橫捲,到下一次外框變寬窄才好(2026-12-27,BL-011)
  const [measuredRightWidth, setMeasuredRightWidth] = useMeasuredState<number>(0) // 有列操作時右邊那一塊的寬,只能量(見下方 `rightWidth`)
  const pinnedWidth = (cols: typeof leftCols) => cols.reduce((a, c) => a + Math.round(c.getSize()), 0)
  const centerBodyWidth = scrollBoxWidth && Math.max(0, scrollBoxWidth - pinnedWidth(leftCols) - (hasRowActions ? measuredRightWidth : pinnedWidth(rightCols)) - vScrollbarSpacer)
  const distributableWidth = enableColumnResize ? 0 : centerBodyWidth
  const resolvedWidths = React.useMemo(() => {
    if (enableColumnResize) return NO_RESOLVED_WIDTHS
    const map = new Map<string, number>()
    // 釘選欄不參與彈性分配(同 v33:只有 centerCols 進 flex service),但一樣寫成絕對整數。
    for (const c of [...leftCols, ...rightCols]) map.set(c.id, Math.round(c.getSize()))
    if (distributableWidth <= 0 || centerCols.length === 0) return map
    const dataCols = centerCols.filter((c) => !isSystemColumn(c.id))
    const systemWidth = centerCols
      .filter((c) => isSystemColumn(c.id))
      .reduce((a, c) => a + c.getSize(), 0)
    const widths = distributeColumnWidths(
      dataCols.map((c) => c.getSize()),
      dataCols.map((c) => (c.columnDef as { maxSize?: number }).maxSize),
      distributableWidth - systemWidth,
    )
    dataCols.forEach((c, i) => map.set(c.id, widths[i]))
    return map
  }, [leftCols, rightCols, centerCols, distributableWidth, enableColumnResize])

  /**
   * 釘選面板寬 = 該區欄寬總和(**算出來的,不是量出來的**)。
   *
   * 2026-09-04 從「量 header panel 的 `offsetWidth` → `setState` → 灌給 body panel」改成這樣。
   * 舊路徑是本檔第二條「量 DOM → setState → 覆寫」的旁路,跟 `resolvedWidths` 想消滅的是同一個病,
   * 只是換到面板這一層:欄位隱藏 / 釘選變動的那一幀,body 面板會被一個過期的寬度覆蓋掉自己已經
   * 正確的固有寬;而 `ResizeObserver` 回呼裡直接 `setState`,只要量到的值在兩個數之間來回(非整數
   * 縮放、字型載入、捲軸出現)就會變成無限更新迴圈(React #185「更新深度超過上限」)。
   *
   * 現在 header 與 body 兩個面板寫的是**同一個數字**,而且這個數字與每個 cell 拿到的寬度同源
   * (`resolvedWidths`,拖拉模式下同為 `getSize()`)—— 對不齊在結構上不可能發生,也不再有回饋迴圈。
   * 這正是 v33 `PinnedColumnService` 的做法:`leftWidth` 由欄寬相加算出,再分別推給 header
   * (`setupHeaderPinnedWidth`)與 body(`SetPinnedWidthFeature`),兩邊都不量對方。
   */
  // 拖拉欄寬模式下 `resolvedWidths` 是空 map,面板寬走 `c.getSize()`;`getSize()` 讀的是 TanStack 的 columnSizing 狀態,
  // leftCols / rightCols 的陣列身分不隨欄寬變 —— 每次重畫直接加總,不記(記的話依賴要帶 columnSizing,漏了面板寬就停在舊值):
  // 曾經漏過,拖拉中與放開後面板寬都停在舊值(2026-09-09 user:「釘選欄位的欄寬調整功能被你搞壞了…實際拖拉的寬度跟視覺上顯示的完全對不起來」;
  // 實測 main 面板 140 → 220 跟著長、本分支卡在 140 把長出來的部分裁掉。f3fe9f2e「面板寬改算不改量」引入)。
  const panelWidth = (cols: typeof leftCols) => cols.reduce((a, c) => a + (resolvedWidths.get(c.id) ?? c.getSize()), 0)
  const leftWidth = panelWidth(leftCols), rightColsWidth = panelWidth(rightCols)

  /**
   * `rowActions` 是右區唯一**不是欄位**的參與者:它的格子是 `flex-1` + 內容固有寬,沒有 `size`
   * 可加總,所以那一種情形的面板寬**算不出來、只能量**(v33 沒有這個對應物 —— 它的操作欄也是一個
   * 有寬度的 column,所以整條路徑都能算)。分開處理:
   * - 沒有 `rowActions` → 右區全是欄位,和左區一樣用算的,header 與 body 寫同一個數字;
   * - 有 `rowActions` → 量 header 面板,**而且此時 header 面板不可以寫死寬度**,否則就變成
   *   「量自己 → setState → 寫回自己」的自我參照,那才是真正會炸成 React #185 的形狀。
   * 量測一律先比對舊值再 setState(相同值不進 render),ResizeObserver 因此不可能自我激發。
   *
   * body 面板一定要拿到明確寬度:虛擬捲動時列是 `position:absolute`,面板沒有固有寬會塌成 0
   * (2026-09-04 實測:改成純算出來時,右區 body 面板寬 = 0,整區消失)。
   */
  /**
   * 表頭操作格的隱形佔位(2026-11-27,workspace H 組 H8):**目前畫出來的每一列**的 rowActions 疊在同一格
   * (grid,每份 `[grid-area:1/1]`),格寬 = 最寬那一列 —— 右區寬是量這一格量出來的(上方說明),
   * 修前只畫 `rows[0]` 一份:第一列沒有操作(回 null)或比較少,右區就只有第一列那麼寬,其他列的按鈕被裁掉。
   * 「畫出來的列」= 沒有虛擬捲動時這一頁的全部列,有虛擬捲動時虛擬範圍裡的列(含 overscan,與表身同一份 `rowVirtualItems`);
   * 空表 0 份。每列一份元素快取(列身分與 rowActions 都沒變就回同一個元素):捲動時範圍裡留著的列直接 bail out,只畫新進範圍的列。
   * **捲動中沿用捲動前的範圍,停下後才換**(虛擬化器 isScrolling,最後一個 scroll 事件後 isScrollingResetDelay(= `SCROLL_END_MS`,150ms)才轉 false、觸發重畫):
   * 捲動的每一幀不多畫一份操作鈕(快速捲動的主執行緒成本,data-table-scroll-cost 量的就是這個);代價是捲動途中新進範圍的列若操作比較多,
   * 停下前那 150ms 內可能被裁【AI 推導】,停下後一定齊(I43 量的是靜止狀態)。
   */
  const liveActionsIdxKey = !hasRowActions ? '' : useVirtual ? rowVirtualItems.map((v) => v.index).join(',') : `all:${rows.length}`
  const frozenActionsIdxKeyRef = React.useRef(liveActionsIdxKey)
  const actionsScrollingNow = useVirtual && virtualizer.isScrolling
  // eslint-disable-next-line repo/no-ref-write-in-render -- 只有重畫自己讀:捲動中沿用捲動前的範圍(2026-12-27 新增)
  if (!actionsScrollingNow) frozenActionsIdxKeyRef.current = liveActionsIdxKey
  const actionsPlaceholderIdxKey = actionsScrollingNow ? frozenActionsIdxKeyRef.current : liveActionsIdxKey
  // 開始捲動那一刻名片開著的那一列(見 RowScrollGate):在「捲動中」翻面的那一次 render 讀一次 —— 這時畫面還是捲動前那一版,名片開著的頭像還在
  const openCardRowIdNow = React.useCallback(
    () => rowIdAt(ownClosest(tableRef.current, rowsContainerRef.current?.querySelector(OPEN_NAME_CARD_TRIGGER), '[data-row-index]')?.dataset.rowIndex),
    [rowIdAt],
  )
  const scrollOpenCardRef = React.useRef<{ scrolling: boolean; rowId: string | null }>({ scrolling: false, rowId: null })
  if (scrollOpenCardRef.current.scrolling !== actionsScrollingNow) {
    // eslint-disable-next-line repo/no-ref-write-in-render -- 要趁捲動前的畫面還在時讀一次;只有重畫自己用(2026-12-27 新增)
    scrollOpenCardRef.current = { scrolling: actionsScrollingNow, rowId: actionsScrollingNow ? openCardRowIdNow() : null }
  }
  // 捲動途中才打開的名片:滑到頭像後、名片的開啟延遲還沒到就開始慢慢捲(留著完整版的列,名片外層與它的計時都還在),
  // 延遲一到名片照樣打開,表格再捲,名片就移到指標底下把滾輪接走。捲動期間盯著 `data-state`,名片一打開就同樣只換那一列
  // (同一個工作內、畫面還沒畫出來之前換掉,名片不會閃一下);停捲時清掉。閘:data-table-scroll-cost S3。
  const [scrollLateCardRowId, setScrollLateCardRowId] = React.useState<string | null>(null)
  React.useEffect(() => {
    const box = rowsContainerRef.current
    if (!actionsScrollingNow || !box) return
    let found = false
    const check = (sync: boolean) => {
      const id = openCardRowIdNow()
      if (id == null) return
      found = true
      if (sync) flushSync(() => setScrollLateCardRowId(id))
      else setScrollLateCardRowId(id)
    }
    const observer = new MutationObserver(() => check(true))
    observer.observe(box, { subtree: true, attributeFilter: ['data-state'] })
    check(false) // 這一次 render 到掛上觀察器之間打開的
    return () => { observer.disconnect(); if (found) setScrollLateCardRowId(null) }
  }, [actionsScrollingNow, openCardRowIdNow])
  const scrollOpenCardRowId = scrollLateCardRowId ?? scrollOpenCardRef.current.rowId
  const actionsPlaceholderCacheRef = React.useRef<{ fn: unknown; map: Map<string, { original: unknown; el: React.ReactElement }> }>({ fn: null, map: new Map() })
  const headerActionsPlaceholder = React.useMemo(() => {
    if (!hasRowActions) return null
    const cache = actionsPlaceholderCacheRef.current
    if (cache.fn !== rowActions) { cache.fn = rowActions; cache.map = new Map() }
    // 範圍由 key 本身表達(捲動中是凍結的那一份):虛擬 = 逗號分隔的列索引;非虛擬 = 這一頁全部列
    const idxs = actionsPlaceholderIdxKey.startsWith('all:') ? rows.map((_, i) => i) : actionsPlaceholderIdxKey.split(',').filter(Boolean).map(Number)
    const next = new Map<string, { original: unknown; el: React.ReactElement }>()
    const out: React.ReactElement[] = []
    for (const i of idxs) {
      const row = rows[i]
      if (!row) continue
      const hit = cache.map.get(row.id)
      const entry = hit && hit.original === row.original
        ? hit
        : { original: row.original, el: <div key={row.id} className="flex items-center justify-end gap-2 [grid-area:1/1]"><DataTableRowIdContext.Provider value={row.id}>{rowActions!(row.original)}</DataTableRowIdContext.Provider></div> }
      next.set(row.id, entry)
      out.push(entry.el)
    }
    cache.map = next
    // 空表下限(2026-12-01,BL-143):沒有畫出來的列時,佔位 = 一顆 xs 圖示鈕(規格「Row actions」:操作一律 Button iconOnly size="xs",
    // 正方形 = h-field-xs + aspect-square,同 button.tsx ICON_ONLY_BASE)。修前空表 0 份 → 操作欄寬 0,第一列出現時從 0 長出來、其他欄跟著跳寬。
    if (out.length === 0) out.push(<div key="__empty-lower-bound" className="h-field-xs aspect-square [grid-area:1/1]" />)
    return out
  }, [hasRowActions, rowActions, rows, actionsPlaceholderIdxKey])
  const rightHeaderRef = React.useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!hasRowActions) return
    const el = rightHeaderRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      // 版面寬(offsetWidth,整數),不是畫面寬:祖先縮放中量 getBoundingClientRect 會把縮放後的值寫給表身面板,
      // 操作欄表頭 / 表身永久錯開(Dialog 「zoom-in-95」 進場後差 1px、Storybook 縮放 1.25 時 48 / 60)。見檔頭 layoutBoxHeight 說明。
      const w = el.offsetWidth
      if (w === 0 && !tableRef.current?.offsetWidth) return // 整張表藏著:不是真的 0,留著藏之前的(同 measureScrollbarGutters)
      setMeasuredRightWidth(w)
    }
    return watchBox(el, measure)
  }, [hasRowActions, rightCols, rows.length, actionsPlaceholderIdxKey, setMeasuredRightWidth, frame])
  const rightWidth = hasRowActions ? measuredRightWidth : rightColsWidth
  // 三區欄寬總和。沒有左 / 右區時那一側的寬本來就是 0(沒有欄可加),用的地方不必再判一次有沒有那一區
  const colsWidth = leftWidth + centerColsWidth + rightWidth
  // 給捲動路徑讀的最新值(鍵盤移格的可視窗計算;不在 render 以外的地方讀 state)
  const leftWidthRef = React.useRef(leftWidth)
  const rightWidthRef = React.useRef(rightWidth)
  // 代理捲軸佔版面的高度(傳統捲軸才佔;overlay 捲軸疊在表身底部,不佔)
  const proxyInFlowH = hasHOverflow && hScrollThickness > 0 ? hScrollThickness : 0
  // 凍結欄 RWD(BL-005;見上方 requestedPinnedLeft):表格框寬 = 根元素內容寬(左區 + 中間捲動區含垂直捲軸 + 右區),
  // ResizeObserver 量;左凍結欄寬 = 算出來的欄寬(`getSize()`,不變條件 (9)「算出來的不是量出來的」),藏起的欄算 0;右區寬 = 上一行。
  // 三個輸入都不隨「留幾欄」改變(框寬是容器給的、欄寬是欄定義的),所以收斂只要一次重畫、不會來回跳。
  // 只有產品真的傳了左凍結欄才量(多數表格沒有,不多掛觀察者)。
  const [frameWidth, setFrameWidth] = useMeasuredState<number>(0)
  const hasRequestedLeftPins = !!pinnedLeftColumns?.length
  useLayoutEffect(() => {
    const el = tableRef.current
    if (!el || !hasRequestedLeftPins || typeof ResizeObserver === 'undefined') { setFrameWidth(0); return }
    const measure = () => { const w = el.clientWidth; if (w > 0) setFrameWidth(w) } // 0 = 整張表藏著,留著藏之前的
    return watchBox(el, measure)
  }, [hasRequestedLeftPins, setFrameWidth, frame])
  useLayoutEffect(() => {
    // 不用 table.getColumn:產品傳了不存在的欄 id 時它在開發模式印錯誤;不存在 / 藏起的欄算 0
    const byId = new Map(table.getAllLeafColumns().map((c) => [c.id, c]))
    const widthOf = (id: string) => {
      const col = byId.get(id)
      return col && col.getIsVisible() ? Math.round(col.getSize()) : 0
    }
    const fitted = fitPinnedLeft(requestedPinnedLeft, { frameWidth, rightWidth, widthOf, keep: (id) => id === SELECT_COL_ID })
    const next = fitted.length === requestedPinnedLeft.length ? null : fitted.length
    setPinnedLeftKept(next)
  }, [table, requestedPinnedLeft, frameWidth, rightWidth, columnSizingState, columnVisibility, columnsWithSelection, setPinnedLeftKept])
  // 中間捲動區要不要當 Tab 停點(BL-360;規格 data-table.spec.md「A11y 預設」ARIA / Pattern 與 Focus 兩段):
  // **真的捲得動、且這張表沒有走遍每一格的鍵盤導覽**才給 —— 同 ScrollArea「內容真的放不下才加 tabIndex=0」(scroll-area.tsx `useViewportOverflows`,BL-042)。
  // 只有 `spreadsheetMode` 的方向鍵走得到每一格(游標格會被捲進畫面)→ 不需要;勾選模式不算:勾選欄釘在左區、不在捲動區裡,
  // 方向鍵不動(單選時還會改選取),修前拿「開了勾選」當代理(M37)把勾選表的捲動區停點拿掉 → 表頭沒有可聚焦控件時右邊被遮住的欄、
  // 單選時下面的列,鍵盤都到不了。空表同一條(欄寬總和比可見寬寬才捲得動,2026-11-26 C2 那時另算的 emptyScrollsX 收進這裡)。
  const centerTabStop = !spreadsheetMode && centerScrollable

  /* ── 缺陷 F:列高單一真相來源(2026-09-04)────────────────────────────────────────
   * 兩容器架構下,同一列在 left / center / right 是**三個各自獨立的 DOM row**。全部一行的列三區都 = x
   * 所以自然同高;但列比一行高時(`meta.wrap` 欄、自訂格、錯誤訊息)每一區只看得到自己那幾欄,於是各算各的高度 —— 內容換行落在哪一區,哪一區就變高,其餘兩區
   * 維持原高,同一列在三區錯開。虛擬捲動更糟:`vr.start` 全由 center 的量測推出,pinned 區比 center
   * 高的那幾列會直接壓到下一列的位置。
   *
   * AG Grid v33 對這題的模型是「**算一次、廣播給該列的所有 GUI**」:`rowAutoHeightService`
   * 取該列所有 autoHeight 欄的 max 收斂成一個純量存進 `rowNode.rowHeight`,再由
   * `rowCtrl.onRowHeightChanged()` 推給 `allRowGuis`(同一列最多 4 份 GUI:左釘選 / 中間 / 右釘選 /
   * full-width)。關鍵是 **max 跨區取**(`visibleColsService` 的 autoHeight 欄集合不分區)
   * (https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/row/rowAutoHeightService.ts#L32-L75、
   * https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/row/rowCtrl.ts#L1551-L1567、
   * https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/columns/visibleColsService.ts#L81)。
   * 這裡照同一個模型。
   *
   * **量測為什麼不會自我激發**:先把上一輪寫上去的 inline height **整批清掉**,強制一次 reflow
   * 後再讀 —— 讀到的永遠是「內容的自然高度」。若直接讀 `offsetHeight` 取 max,列高只會漲不會縮
   * (內容變短時三區都讀到上一輪寫進去的 max,新 max 等於舊 max,永遠卡住)。清完立刻同步還原,
   * 所以 ResizeObserver 在影格結束觀測到的盒子沒有淨變化,不會被自己的量測叫醒。
   *
   * **只在需要時跑**:單一區的表(沒有釘選欄也沒有 rowActions)本來就不可能錯位,直接跳過整個
   * 量測 —— 強制 reflow 的成本只落在真的會出這個缺陷的組合上。
   * 列高合成一套之後(2026-12-04 BL-168 (3),規劃檔 3f「全部單行的表不多出跨區量高的成本」):會讓列比 x 高的只有三種內容 ——
   * 換行欄(`meta.wrap: true`)、自訂格(沒有 `meta.type`,高度由產品決定)、錯誤訊息;內建欄型不換行時只佔第一行盒,三區自然同高 = x。
   * 沒有這三種內容的表跳過量測(合成前「固定列高的表」不量,這條讓它們照舊不量)。
   */
  // 自訂格(沒有 meta.type):高度由產品決定;「有一列比其他置中列高」的開發提醒要量它(下方 BL-416 / BL-428 那段,另一種是明寫 middle 的表有換行欄)
  const hasCustomCells = columns.some((c) => !c.meta?.type)
  const rowsMayGrow = (cellErrors != null && Object.keys(cellErrors).length > 0)
    || hasCustomCells || columns.some((c) => c.meta?.wrap === true)
  const multiRegion = hasLeft || hasRight
  const [measuredRowHeights, setSharedRowHeights] = React.useState<Map<number, number>>(() => new Map())
  // 這一份是照哪一份列清單的「第幾列」記的;列清單換了就照列 id 搬(lib/keep-place.ts),重量之前每一列先是自己的高
  const heightsOfRef = React.useRef({ measured: measuredRowHeights, ids: rowIds })
  const sharedRowHeightsRef = React.useRef(measuredRowHeights)
  // 狀態真的換了才蓋:照列 id 搬好之後、重量完的狀態換上來之前會先重畫一次(虛擬化器補位置),每次都蓋就換回照「第幾列」記的舊高,看得到的列會跑掉
  // eslint-disable-next-line repo/no-ref-write-in-render -- 這一遍就要用。列高通知也讀,但那一遍被丟掉後列清單會換身分、同一刻就全部重量,實跑看不到錯的高(2026-12-27 新增)
  if (heightsOfRef.current.measured !== measuredRowHeights) sharedRowHeightsRef.current = measuredRowHeights
  // eslint-disable-next-line repo/no-ref-write-in-render -- 同上一行(2026-12-27 新增)
  if (heightsOfRef.current.ids !== rowIds) sharedRowHeightsRef.current = heightsByRow(sharedRowHeightsRef.current, heightsOfRef.current.ids, rowIds)
  // eslint-disable-next-line repo/no-ref-write-in-render -- 同上面兩行(2026-12-27 新增)
  heightsOfRef.current = { measured: measuredRowHeights, ids: rowIds }
  const sharedRowHeights = sharedRowHeightsRef.current
  // 內容不經 render 自己改高時的重量信號(lib/row-height-watch.ts);標準列高給它判斷哪幾列長高過
  const rowHeightWatchRef = React.useRef<RowHeightWatch | null>(null)
  const rowHeightWatchInputRef = React.useRef({ useVirtual, standard: 0 })
  // 事件、觀察器與 effect 要讀的最新值,提交才換:換資料、換凍結欄的那一遍可能還沒換上,畫面上仍是舊的欄寬
  React.useInsertionEffect(() => {
    densityEpochRef.current = densityEpoch
    centerBodyWidthRef.current = centerBodyWidth
    leftWidthRef.current = isEmpty ? 0 : leftWidth
    rightWidthRef.current = isEmpty ? 0 : rightWidth
    rowHeightWatchInputRef.current = { useVirtual, standard: tokenEstimate ?? estimateFallback }
  })

  // 拖欄寬中:只把被拖過的欄寫到掛著的格子上(列沒有重畫,見 heldColumnSizing)。每次 commit 都跑 —— 拖曳中捲動新掛上的列用的可能是快取裡的舊寬。
  // 放開那一次也要跑:拖回原寬時 React 前後兩次的 style 相同、不會補寫,DOM 要在這裡回到原寬。
  // 一定在下面量列高的 effect 之前(換行欄的高度要照新欄寬量)。
  const liveWidthColsRef = React.useRef<Set<string>>(new Set())
  useLayoutEffect(() => {
    const touched = liveWidthColsRef.current
    if (heldColumnSizing) {
      for (const id of Object.keys(columnSizingState)) if (columnSizingState[id] !== heldColumnSizing[id]) touched.add(id)
    }
    if (touched.size === 0) return
    const container = rowsContainerRef.current ?? centerPanelRef.current
    const widthOf = new Map([...touched].map((id) => [id, table.getColumn(id)?.getSize()]))
    for (const cell of container?.querySelectorAll<HTMLElement>('[data-row-index] > [data-column-id]') ?? []) {
      const w = widthOf.get(cell.dataset.columnId ?? '')
      // 格子裡再放一張表(巢狀表)時,裡面那張表的格子不是這一張的
      if (w == null || cell.closest('[data-data-table-outer]') !== tableRef.current) continue
      const px = `${w}px`
      if (cell.style.width !== px) cell.style.width = px
    }
    if (!heldColumnSizing) touched.clear()
  })

  /** full = 全量;不是的話只量還沒量過的列,加上 `again` 點名要重量的列號 */
  const syncSharedRowHeights = React.useCallback((full = true, again: readonly number[] = []) => {
    const prev = sharedRowHeightsRef.current
    // 單盒結構:同一列在左 / 中 / 右三個面板各有一個列元素,以 data-row-index 歸組取最高(AG autoHeight 同一件事:
    // 量每一格、列高取最高的那格)。查的範圍是列容器(renderLaneBody 的 rowsContainerRef)。三個面板各自排版,同一列等高只靠這裡
    // 寫回的 min-height(2026-12-18 BL-673 起不再有「同一列三區包在一個 flex 外層」可以互相撐高)。
    const container = rowsMayGrow && multiRegion && rowsContainerRef.current
    if (!container) {
      if (prev.size) setSharedRowHeights(new Map())
      return
    }
    const all = [...container.querySelectorAll<HTMLElement>(`${OWN_ROW}[data-row-auto]`)]
    rowHeightWatchRef.current?.see(all)
    // 2026-09-08 增量:捲動只會讓**新進視窗**的列需要量,已量過的列高度不會因為捲動而變。
    // 原本每次都清掉所有列的 minHeight → 逐列 getBoundingClientRect → 寫回,一趟三次 layout,
    // 且掛在無依賴的 layoutEffect 上每次 render 都跑 —— 火焰圖裡 getBoundingClientRect 佔最大宗。
    // full=true(掛載 / 尺寸 / 字型 / 資料或欄寬變動)才全量重量。
    const els = full ? all : all.filter((el) => !prev.has(Number(el.dataset.rowIndex)) || again.includes(Number(el.dataset.rowIndex)))
    if (els.length === 0) {
      if (full && prev.size) setSharedRowHeights(new Map())
      return
    }
    // 閘用的計數器(scripts/gates/browser/data-table-invariants.mjs I15「字型晚到」設 window.__dtHeightSyncStats 後才計;正常執行零成本,
    // 同 __dtRowRenderStats):每一趟真的清掉行內 min-height 重量(= 一次強制 reflow)記一次,full = 全量。量「每次有字型載完就重量一次、
    // 字型一開始就在時不多量、閒著時不量(不輪詢)」(BL-513)。
    const syncStats = (window as unknown as { __dtHeightSyncStats?: { passes: number; full: number } }).__dtHeightSyncStats
    if (syncStats) { syncStats.passes += 1; if (full) syncStats.full += 1 }
    // 先存下現有 inline min-height(React 認為它已經寫上去了,不會替我們補寫回來),再整批清空。
    const saved = els.map((el) => el.style.minHeight)
    // 全部清空時,量的那一刻內容會變矮:每一列由哪一區撐高不一定(這列是左釘選區的長字、下一列是中間的),三區各自加總都比「每列取最高」的總和矮。
    // 捲在最底時,瀏覽器當場把位置往上夾,還原之後不會自己回來 → 先把列容器撐在此刻的高,量完一起放掉:位置沒動過,也就沒有捲動事件。
    // 虛擬捲動的列容器自己寫了總高,不會變矮;只重量幾列的那條(捲動、編輯)其他列都還撐著,也不會。+0.01:算好的高只給到小數三位,不補會少 1/64px
    const heldOpen = full && container.style.height === ''
    // 量的時候也不讓瀏覽器挑錨點(overflow-anchor):捲在最底、列都清矮時,看得到的那一段一列都沒有,它會改挑外層的盒,之後上面的列變高,看得到的列就不留在原處
    if (heldOpen) Object.assign(container.style, { minHeight: `${layoutBoxHeight(container) + 0.01}px`, overflowAnchor: 'none' })
    for (const el of els) el.style.minHeight = ''
    const next = full ? new Map<number, number>() : new Map([...prev].filter(([idx]) => !again.includes(idx)))
    const heights: number[] = []
    for (const el of els) {
      const idx = Number(el.dataset.rowIndex)
      // 要小數(不用 offsetHeight:後者取整,三區各差 0.5px 時會被抹平成「已經對齊」的假象,M32),
      // 也要版面值(不用 getBoundingClientRect:祖先縮放時量到縮放後的高,寫回 min-height 就三區錯開或整列變高 —— 檔頭 layoutBoxHeight)。
      const h = layoutBoxHeight(el)
      heights.push(h)
      if (!Number.isFinite(idx)) continue
      const cur = next.get(idx)
      if (cur == null || h > cur) next.set(idx, h)
    }
    // 整張表藏著(分頁籤切走,父層 `display: none`):每一列都量到 0,不是真的 0 → 不採用,沿用藏之前的;再出現時寬從 0 變回來,會重量(lib/row-height-watch.ts)。
    // 修前藏著時換資料,列寫著的高全變 0,打開的那一刻內容變矮,捲在最底的位置就被往上夾
    const hidden = heights.every((h) => h === 0)
    // 還原之前記:此刻的排版就是剛量的那一份,連格子內容的高一起讀,不多一次重排
    if (!hidden) rowHeightWatchRef.current?.track(els, heights, next, rowHeightWatchInputRef.current.standard, els.length === all.length)
    // 同步還原 —— 一定要在讓出這一幀之前做完,否則 ResizeObserver 會觀測到「高度歸零又長回來」。
    els.forEach((el, i) => { el.style.minHeight = saved[i] })
    if (heldOpen) {
      container.style.minHeight = ''
      layoutBoxHeight(container) // 先排回原來的樣子,再讓它挑
      container.style.overflowAnchor = ''
    }
    if (hidden) return
    if (next.size === prev.size && [...next].every(([k, v]) => Math.abs((prev.get(k) ?? -1) - v) < 0.5)) return
    sharedRowHeightsRef.current = next // 同一次重畫裡後面再量一次的(離開編輯),接著這一份算,不蓋掉
    setSharedRowHeights(next)
  }, [rowsMayGrow, multiRegion])

  // 2026-09-08:只在虛擬視窗換列、列數、欄寬、尺寸變動時跑,而且捲動那條走增量。
  // 原本 `useLayoutEffect(() => sync())` 無依賴 = 每次 render 全量重量,是變慢的另一半元兇。
  const virtualItemsForSync = rowVirtualItems
  // 看整份列號,不只頭尾:分批補列時中間補進來的列不會動到頭尾
  const virtualRangeKey = virtualItemsForSync.map((item) => item.index).join(',')
  // 全量重量的觸發用 `rows` 本身而不是 `rows.length`:同筆數但內容變短(編輯 / 排序 / 換頁換資料)
  // 時舊的 minHeight 會把列撐住、ResizeObserver 不會因「自然內容變短」而觸發,增量路徑又只量新列,
  // 列高就永遠縮不回去(Codex R4 2026-09-08 反例)。TanStack 的 rows 只在資料/狀態變時換身分。
  // **不變式**【AI 推導 2026-12-02,BL-176;規格「三、三區域架構」】:行內 min-height 永遠等於此刻三區不帶 min-height 的自然高度的最大值;
  // 任何會改變列自然高度的輸入,都必須觸發這一條全量重量。密度 = 上方的密度訊號 `densityEpoch`(修前沒有:切密度後列被舊的 min-height 撐住、釘選區停在舊高)。
  // 同族(2026-12-02 同族判定表實測,每個輸入兩個方向 × 容器可長 / 固定高):執行期改 standardRowHeight、cellErrors 內容變(仍非空)、
  // 藏起一欄、取消釘選也會改列的自然高度,修前都不在清單上(量到列被舊 min-height 撐住:107 對自然 83;或三區錯開 83 / 107 / 83)。
  // 用字串鍵、不用物件身分:產品常寫成行內物件 / 陣列,每次 render 都是新身分,拿身分當依賴會每次 render 全量重量(強制 reflow)。
  const cellErrorsKey = cellErrors ? Object.entries(cellErrors).map(([k, v]) => `${k}=${Array.isArray(v) ? v.join('\n') : v}`).join('\u0000') : ''
  const cellErrorLiveRegions = useCellErrorAnnouncement(cellErrors, cellErrorsKey, editingCellId, tableLabels.cellErrorCount)
  const columnVisibilityKey = Object.entries(columnVisibility ?? {}).filter(([, visible]) => visible === false).map(([id]) => id).sort().join(',')
  const columnPinningKey = `${columnPinningState.start.join(',')}|${columnPinningState.end.join(',')}`
  // 解析後的欄寬(非拖拉模式由 centerBodyWidth 分配,見 resolvedWidths):外框、直向捲軸、列操作的寬量到之後,下一次 render 才分配,
  // 三區的 ResizeObserver 在那之前就量了(拿到舊欄寬下的高),分配完欄寬面板尺寸不再變 → 修前取消釘選後停在 104(自然 83)。
  const resolvedWidthsKey = [...resolvedWidths].map(([id, w]) => `${id}:${w}`).join(',')
  // 產品宣告的額外內容(BL-168 (9),2026-12-04 核對必修 2):依外部狀態(例:時間)時產品換函式、資料不變 → rows 不換身分,
  // 修前不重量:內容消失後列停在長高後的高(55.59 對自然 40)、固定高的表出現時三區錯開(55.59 / 40 / 40)。用「此刻宣告的列 id」當鍵,不拿函式身分(同 cellErrorsKey)。
  const extraContentKey = React.useMemo(() => (getRowHasExtraContent ? rows.filter((r) => getRowHasExtraContent(r.original) === true).map((r) => r.id).join('\u0000') : ''), [rows, getRowHasExtraContent])
  useLayoutEffect(() => { syncSharedRowHeights(true) }, [syncSharedRowHeights, rows, columnSizingState, size, densityEpoch, standardRowHeight, cellErrorsKey, extraContentKey, columnVisibilityKey, columnPinningKey, resolvedWidthsKey])
  // 排在全量那一條後面:開表時全部量過了,這一條就沒有沒量過的列,不多量一趟
  useLayoutEffect(() => { syncSharedRowHeights(false) }, [syncSharedRowHeights, virtualRangeKey])
  // 正在編輯的那一列:進編輯(錯誤訊息收起)、打字(刪掉幾行)、離開而資料沒換(按 Esc、沒改),上面那條都不會跑,列會停在撐高後的高 → 只重量那一列。
  // 編輯框撐滿整格,格子的盒看不出內容變矮(lib/row-height-watch.ts),所以打字時直接重量;沒撐高的列不量。字變多也可能變矮(長網址中間打一個空白),不挑
  const editedCellRef = React.useRef(editingCellId)
  useLayoutEffect(() => {
    const remeasure = (...cellIds: (string | null)[]) => {
      const tall = cellIds.flatMap((id) => (id == null ? [] : editingRowIndexesOf(id, rows.map((r) => r.id), table.getAllLeafColumns().map((c) => c.id)))).filter((idx) => (sharedRowHeightsRef.current.get(idx) ?? 0) > rowHeightWatchInputRef.current.standard + 0.5)
      if (tall.length > 0) syncSharedRowHeights(false, tall)
    }
    const left = editedCellRef.current
    editedCellRef.current = editingCellId
    if (left !== editingCellId) remeasure(left, editingCellId)
    const container = rowsContainerRef.current
    if (editingCellId == null || !container) return
    let frame = 0
    const onInput = (e: Event) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        // 先只問打字的那一區(三區都拿掉再排,每打一個字多忙一倍):比寫回的高矮了,才重量整列
        const row = ownClosest(tableRef.current, e.target as Element, '[data-row-index]')
        const held = row?.style.minHeight ?? ''
        if (!row || !(parseFloat(held) > rowHeightWatchInputRef.current.standard + 0.5)) return
        row.style.minHeight = ''
        const own = layoutBoxHeight(row)
        row.style.minHeight = held
        if (own < parseFloat(held) - 0.5) remeasure(editingCellId)
      })
    }
    const off = listen(container, 'input', onInput, false)
    return () => { cancelAnimationFrame(frame); off() }
  }, [editingCellId, rows, table, syncSharedRowHeights])
  // 剛換回整張都畫:列都排好、三區一樣高(上面那幾個 effect)之後,畫出來之前把那一列捲回原處。藏著時寫不進捲動盒 → 記著,再出現那一刻才捲(`whenLaidOut` 的 onShown)
  useLayoutEffect(() => {
    wasVirtualRef.current = useVirtual
    // 那一列只用一次:`Activity` 再打開時不重畫就重跑這一步,不能拿上一次的再捲一次
    const held = pass.row, store = awayRef.current, gone = isAway()
    store.shown = pass.row = null
    // `show` 會留著:它用到的捲動盒當場從 ref 讀,不放在這一層 —— 留著的函式會連帶抓著它,產品拿著 `table` 時關掉的表就收不回來
    if (changed) store.show = null
    // 不等下一次重畫:馬上又換成虛擬捲動時,要重新掛上才會寫捲動盒的位置
    if (!useVirtual) { virtualizer.options.enabled = false; virtualizer._willUpdate() }
    if (held || gone && keepPlace) {
      const top = virtualizer.scrollOffset
      const show = () => {
        const box = centerBodyRef.current!
        box.scrollTop = useVirtual ? top! : scrollTopFor(rowsDrawn(box), held!, rowIds) ?? 0
      }
      if (hidden || gone) {
        if (held) {
          store.heights = new Map(held.sizes.map(({ key, size }) => [key, size]))
          store.top = scrollTopFor(rowsStacked(rowIds, store.heights, resolvedEstimate), held, rowIds)!
        }
        store.show = () => {
          const box = centerBodyRef.current
          if (!box?.clientHeight) return
          store.show = null
          // 瀏覽器先放回藏之前的位置。不在那裡 = 打開的同時產品自己捲過(停在剛新增的那一列),照產品的
          if (!(Math.abs(box.scrollTop - Math.min(store.seen, box.scrollHeight - box.clientHeight)) > 1)) show()
        }
        // 切走又切回在同一格裡:大小沒變過,沒有「再出現」的通知
        requestAnimationFrame(() => store.show?.())
      } else if (crossing && !useVirtual) show()
    }
    // `Activity` 藏著時這個 effect 不跑,打開才跑:此刻已經看得到,沒有下一次「再出現」
    store.show?.()
  })
  // 整張都畫的換行表:每一列多高由瀏覽器告訴我們(藏起來時回報的 0 不算)
  React.useEffect(() => {
    const lane = rowsContainerRef.current?.querySelector(':scope > [data-datatable-panel="center"]')
    if (useVirtual || !rowsMayGrow || !hasHeightConstraint || !lane || typeof ResizeObserver === 'undefined') return
    const store = awayRef.current, idOf = new Map<Element, unknown>()
    if (!isAway()) store.heights = new Map()
    const ro = new ResizeObserver((entries) => { for (const { target, borderBoxSize: [{ blockSize }] } of entries) if (blockSize) store.heights.set(idOf.get(target), blockSize) })
    for (const el of lane.children) { idOf.set(el, rowIds[Number((el as HTMLElement).dataset.rowIndex)]?.id); ro.observe(el) }
    return () => ro.disconnect()
  }, [rowIds, useVirtual, rowsMayGrow, hasHeightConstraint])
  // 置中的表裡「有一列比其他置中列高」的開發提醒(2026-12-11 BL-416、BL-428;規格「四、行高模式」垂直對齊):量此刻畫出來的置中列,
  // 某一列比其他置中列高(> 0.5px)、撐高它的格子不是 DS 自己負責置中的兩行格、也不是每一列都有 → 開發時提醒一次、逐一指名那幾列與欄。
  // 撐高的是換行欄 → `datatable/middle-row-height-varies`(明寫 middle 但列高會變,BL-428);其他欄 → `datatable/undeclared-extra-content`
  // (自訂格長出沒宣告的內容,BL-416)。兩則都是乙類(可在消費端認領),各自每張表一次。只警告 —— 對齊照舊只讀宣告(rowVerticalAlign),
  // DS 不拿量到的內容決定對齊。要量的表:有自訂格(高度由產品決定),或明寫 middle 的表有換行欄(middleBlockedBy === 'wrap' 而此刻置中 = 明寫 middle;
  // 不寫時有換行欄整張表靠上、不量);其他內建欄型不換行時只佔第一行盒、不會長高,不量。量此刻畫出來的列(虛擬捲動只量視窗裡的,捲動不重量)。
  // 判準與量法只住 lib/vertical-align.ts;判定表 + 瀏覽器兩面對照 = scripts/gates/browser/data-table-invariants.mjs I52「沒宣告提醒」。
  const extraContentWarnedRef = React.useRef<Set<'wrap' | 'undeclared'>>(new Set())
  useDevEffect(() => {
    // @row-mode-global-allow: 2026-12-11 只當前置過濾 —— resolveRowVerticalAlign 只會把列從置中改成靠上,整張表不置中 ⇒ 沒有任何置中列、不用量;逐列對齊由 data-row-align(= rowMiddle)讀(data-table.spec.md「四、行高模式」垂直對齊開發時提醒)
    if (process.env.NODE_ENV !== 'production' && extraContentWarnedRef.current.size !== 2 && middleAligned && (hasCustomCells || middleBlockedBy === 'wrap')) {
      const frame = requestAnimationFrame(() => {
        const root = tableRef.current
        const read = root ? readMiddleRowCells(root, layoutBoxHeight) : null
        if (!read) return
        const wrapColIds = new Set(table.getAllLeafColumns().filter((c) => (c.columnDef.meta as { wrap?: boolean } | undefined)?.wrap === true).map((c) => c.id))
        const split = splitExtraContentHits(undeclaredExtraContentRows(read.rows, read.firstLine), wrapColIds)
        const subject = dsDevSubjectOf(root)
        const named = (hits: readonly { rowIndex: number; colIds: string[] }[]) =>
          hits.flatMap((h) => { const row = rows[h.rowIndex]; return row ? [{ rowId: row.id, colIds: h.colIds }] : [] })
        const warned = extraContentWarnedRef.current
        const wrapRows = named(split.wrap)
        if (wrapRows.length > 0 && !warned.has('wrap')) {
          warned.add('wrap')
          dsDevWarn('datatable/middle-row-height-varies', rowHeightVariesWarning(wrapRows), { subject })
        }
        const undeclaredRows = named(split.undeclared)
        if (undeclaredRows.length > 0 && !warned.has('undeclared')) {
          warned.add('undeclared')
          dsDevWarn('datatable/undeclared-extra-content', undeclaredExtraContentWarning(undeclaredRows), { subject })
        }
      })
      return () => cancelAnimationFrame(frame)
    }
    // @row-mode-global-allow: 2026-12-11 同上一個前置過濾(整張表改成置中時要重量一次;data-table.spec.md「四、行高模式」垂直對齊開發時提醒)
  }, [middleAligned, hasCustomCells, middleBlockedBy, table, rows, size, densityEpoch, standardRowHeight, cellErrorsKey, extraContentKey, columnVisibilityKey, resolvedWidthsKey])
  // 跟列容器同進退(renderLaneBody 裡的 WhileMounted):列容器在沒資料時不在,開關虛擬捲動(列數過門檻、限高改變)時整個換一個。
  // 2026-12-26 前寫在表格自己的 effect 裡,資料晚到或列數過門檻之後就沒人看,格子內容再長高,釘選區停在舊高
  const watchRowsContainer = React.useCallback(() => {
    if (!rowsMayGrow || !multiRegion) return
    // 換行取決於欄寬,欄寬取決於容器寬 —— 容器寬變了就要重算(視窗、面板拖曳、字型載入)。
    const target = rowsContainerRef.current
    if (!target) return
    // 列容器的高 = 列高總和,列高一變(含這支自己寫回的 min-height、切密度)就會響,所以高變不直接重量(2026-12-14 規格核對 B-6:
    // 直接重量 = 每次列高變動都多一趟全量重量)。格子內容自己長高 / 變矮(不經 render)只在同一列各區高不一致時重量 ——
    // 判準住 lib/row-height-watch.ts(2026-12-24;修前只認寬,格子裡展開明細、圖片晚載入、輸入框自動長高時釘選區 / 勾選欄 / 列操作停在舊高)。
    const watch = watchRowHeights(target, () => rowHeightWatchInputRef.current.useVirtual, () => syncSharedRowHeights(), (idx) => { sharedRowHeightsRef.current.delete(idx) })
    rowHeightWatchRef.current = watch
    // 內容變動幾乎都經由 render(上面全量重量那條 layout effect 的依賴);**字型載入是例外** —— 它換掉字面尺寸卻不觸發 render,
    // 列容器的寬也不變、上面只認寬的觀察者不響。所以**每次有字型載完**(document.fonts 的 loadingdone)就全量重量一次,
    // 卸載時移除;只聽事件、不輪詢(2026-12-14 BL-513)。修前只聽一次 document.fonts.ready —— 它只在第一次載完時 resolve,
    // 之後才載入的字型(unicode-range 分段字型、晚掛上的 web font)換上時同一列三區錯開(中間 59 / 釘選 40)。
    // 不再另聽 fonts.ready:掛載時已經載完的字型,掛載那次全量重量就量到了;在這個 effect 跑之前才載完、錯過事件的,
    // 掛載那次量的就是換好的字(監看在量之前就接上,WhileMounted)—— 字型一開始就在時不多量一次。
    const stopFonts = onFontsLoaded(() => { syncSharedRowHeights(); watch.hold() })
    return () => { stopFonts(); watch.disconnect(); rowHeightWatchRef.current = null }
  }, [rowsMayGrow, multiRegion, syncSharedRowHeights])

  // 2026-07-09 root-cause fix(user 以線上站對比抓出 regression):
  //   舊 `h-table-row-${size}` 模板字串 Tailwind **靜態掃描看不到** → `.h-table-row-{sm,md,lg}` 規則
  //   唯一靠 uiSize.spec.md 裡的 literal 被 content-detection 掃到才生成;戰役期間掃描樹變動後未生成
  //   → 規則消失 → row 塌成「內容高度」(非編輯 33px / 編輯 44px)而非固定 token 40px,連帶選取控件與
  //   列文字對不齊。改用 literal map(對齊 field-wrapper cva 的 `h-field-md` literal 慣例),Tailwind
  //   永遠掃得到、不再依賴脆弱的 spec.md literal → 永不再漂移。
  // 表頭列的高 = 尺寸 × 密度那一檔 `--table-row-{size}`,不讀 `--table-standard-row`(2026-12-10,0.1.0-beta.162;data-table.spec.md「四、行高模式」
  // 表頭那一句)。user 2026-12-10 「自動行高*自訂標準列高:影片素材庫那個範例,我看起來之後,我覺得 table header 的 padding似乎不用跟著 table body row走,否則變得好高,你看怎樣比較好」。
  // 三區(左凍結 / 中 / 右)的表頭列都用這一個值 → 等高;表頭格的上下內距同樣回到該檔(data-table.css「表頭格的上下內距」)。
  // 資料列、拖曳影子、虛擬捲動估計值、產品自組的「+ 新增」列(dataTableStandardRowHeight)照舊跟 x。
  // 有任何一欄的欄名可以換行 → 三區的欄名列都改成「至少一行高、跟著最高的那一格長」(headerRowProps)
  const headerWraps = columns.some((c) => c.meta?.headerWrap)
  const headerAlign = headerWraps && 'items-start' // 沒有欄名換行時,每一格的寫法與畫面都跟以前逐字相同
  const SortSlot = headerWraps ? ItemPrefix : 'span' // 欄名換行時,箭頭對齊第一行
  const headerPanel = cn(HEADER_PANEL, headerWraps && 'grid') // 三區本來就等高:格線讓裡面那一列把高撐滿
  /** 分組表格現在每一塊(欄或一組)的位置;沒有分組 = undefined */
  const groupUnits = React.useCallback(() => columnGroups?.units(table, isSystemColumn), [columnGroups, table])
  const headerDepth = table.getHeaderGroups().length

  // ── Cross-region row hover (2026-04-22 D3 perf audit):event delegation 改 per-row closure
  // 舊:每 row 建 `{ onMouseEnter, onMouseLeave }` + 2 arrow functions → 100 row = 200 closures/render
  // 新:表格層 single onMouseOver / onMouseOut,透過 event.target.closest 找 data-row-index
  const enterLeaveHandlers = React.useMemo(() => {
    if (!enableHover) return {}
    // **判 `Element` 不判 `HTMLElement`**(2026-09-04 user 回報「hover chevron 後table row的hover底色消失是bug吧？」
    // 的根因):lucide 圖示渲染出來的是 `<svg>`/`<path>`,屬於 `SVGElement`,`instanceof HTMLElement`
    // 恆為 false。指標移到 inline action 的圖示上時,`onMouseOut` 的 `relatedTarget` 判不出「還在同一列」
    // 就把 `data-hovered` 刪了,接著 `onMouseOver` 又在這裡提早 return、沒把它補回來 —— 底色因此消失。
    // `closest()` 定義在 `Element` 上,兩種元素都能用。
    // **列把手歸屬它那一列**(2026-09-25 巢狀 hover,user 選「卡片保留、按鈕再亮一層」;SSOT = data-table.spec.md「八、Row 狀態」巢狀 hover 條):
    // 把手是 portal 出去的 fixed 浮層(見 RowDragHandle 註解),DOM 上不在任何 `[data-row-index]` 裡 ——
    // 先前指標從列移到把手時,下面 onMouseOut 判成「離開了列」、整列 data-hovered 被清掉,只剩把手亮。
    // 把手改帶**專用**的 `data-hover-row-index`(值 = 所屬列的索引),這裡把它當成列的備援。
    // 刻意不讓把手直接帶 `data-row-index`:那個屬性還有 setHoveredRow 的標記定址、自動列高量測等讀者,
    // 它們都只該找到**列**本身;只有 hover 歸屬這一處需要認得把手。
    return {
      onMouseOver: (e: React.MouseEvent) => {
        // v15.3:drag 進行中只允許 source row 自己被標 hover(維持 active 視覺
        // source 維持 pressed 狀態)。其他 row 抑制。
        if (activeDragIdRef.current != null) {
          const target = e.target instanceof Element ? e.target : null
          const rowEl = ownClosest(tableRef.current, target, '[data-sortable-row-id]')
          const isSource = rowEl?.dataset.sortableRowId === activeDragIdRef.current
          if (!isSource) { missedHoverRef.current = true; return }
        }
        const idx = rowIndexAt(e.target)
        if (idx == null) return
        // 標新列 = 清其餘所有列(互斥由 setHoveredRow 保證,不靠 mouseout 成對出現)
        setHoveredRow(idx)
      },
      onMouseOut: (e: React.MouseEvent) => {
        const idx = rowIndexAt(e.target)
        // 仍在同一 row 的子元素間 bubble(e.g. cell → text node)則 relatedTarget 還在 row 內;
        // 移到本列的列把手上同樣算「還在這一列」(rowIndexAt 認得把手的 data-hover-row-index,見上方)。
        const relatedIdx = rowIndexAt(e.relatedTarget)
        if (idx != null && relatedIdx === idx) return
        // **依「接下來該亮哪一列」清**,不依瀏覽器記得的舊索引:捲動時那個索引早就過期,拿它定址會空轉、留下孤兒。
        // 同時修掉「指標從列上移進浮層(下拉選單 / tooltip)時什麼都不清」—— 舊版的 `if (idx == null) return` 讓它漏掉。
        setHoveredRow(relatedIdx)
      },
    }
  }, [enableHover, setHoveredRow, rowIndexAt])

  // ── Cell render(Phase C 2026-05-05 — type-keyed registry SSOT)──
  // 命中 columnType → 走 cellRegistry(view / edit mode 同元件 with `mode` prop);
  // 無 columnType → consumer 自訂 cell.columnDef.cell。
  // editable / isEditingThisCell 由 cellEl 算好傳進來,格與內容讀同一份
  const renderCellContent = (cell: ReturnType<typeof rows[number]['getVisibleCells']>[number], reads: WholeTableReads, editable: boolean, isEditingThisCell: boolean) => {
    const meta = cell.column.columnDef.meta
    const colType = meta?.type as ColumnType | undefined
    // title 格有字前的前置節點(BL-201)= 前置槽在欄位外框裡(Input / Textarea / LinkInput 自己截斷)→ 不包文字截斷;
    // 換不換行照 `meta.wrap`(有前置節點也一樣,節點對第一行;data-table.spec.md「可開啟的文字欄」的「前置節點」)
    const titleHasStartContent = cellStartContent(colType, meta, cell.row.original) != null
    const wrap = meta?.wrap === true
    // 已知 compound 欄位(Tag / PersonDisplay / LinkInput 等自帶 layout)直接 bypass TruncatedText,
    // 因為 `truncate` 的 inline baseline context 會破壞自訂 layout 的垂直對齊。
    // 2026-05-09 D-path:date / time 加入(showDisplayEndIcon → Field naked-view 需 full width 才能
    //   右對齊 ItemSuffix。TruncatedText 的 `<span truncate min-w-0>` block-display 會 collapse Field
    //   to content size,讓 Calendar / Clock icon 緊貼 value text 而非右邊緣)。
    // 2026-09-07 補 'boolean'(user 追問「若該元素四周的視覺就是空蕩蕩的,到底為何要往內描邊?」查出的根因):
    // boolean 欄渲染的是 <Checkbox>(cell-registry.tsx#BooleanCell)—— 一個互動元素,
    // 但它不在本清單裡,於是掉進下方的 <TruncatedText>,被一個 `truncate min-w-0`
    // (padding 0、overflow hidden、四邊剛好貼死 16px 勾選框)的**文字截斷** span 包住。
    // 實測:勾選框到該 wrapper 四邊都是 0px,但到儲存格邊其實有 11.5 / 12 / 62px 空白。
    // 也就是焦點框不是「沒空間」,是被一個**用錯地方的文字截斷 wrapper** 裁掉 ——
    // 勾選框永遠不需要文字截斷。修根因(不包)而不是讓焦點框改成內描邊去遷就它。
    // 網址格與有可開目標的 title 格畫的是 LinkInput 外殼(自己截斷);沒有目標的 title 格就是文字格(StringCell),照 string 包截斷
    // —— 「畫不畫外殼」只問 lib/navigate-valued.ts `cellDrawsNavigateShell`(data-table.spec.md「Navigate-valued cell 通用類別」定義段)。
    const isKnownCompound = (colType && !['string', 'number', 'currency', 'url', 'title'].includes(colType))
      || cellDrawsNavigateShell(colType, cell.getValue(), meta, cell.row.original) || titleHasStartContent

    let content: React.ReactNode
    if (colType) {
      const Cell = resolveCellComponent(colType)
      // 2026-05-10 Slice D Step 5(D.3 portal Field):當 portal flag 啟 + cell 編輯中 →
      // cell 保持 view mode(SSOT preserved per codex Q6.2),portal layer 渲 edit Field 在上。
      // 預設 inline-edit:isEditingThisCell ? edit : view。
      const cellMode: 'edit' | 'view' = isEditingThisCell && !experimentalActiveEditorController ? 'edit' : 'view'
      // 2026-07-05 D3 perf fix:改經 MemoCellSlot — 原 inline closure props 讓 CellWithSurface
      // memo 100% miss(詳 MemoCellSlot 檔頭註解)。
      content = (
        <MemoCellSlot
          Cell={Cell}
          rowId={cell.row.id}
          colId={cell.column.id}
          value={cell.getValue()}
          meta={meta ?? EMPTY_META}
          mode={cellMode}
          size={size}
          isEditable={editable}
          onCommitCell={commitCell}
          onCancelCell={cancelCellEdit}
          cellPicks={cellPicks}
          onCellCommitLive={onCellCommit}
          onEnterEdit={enterCellEdit}
          ariaLabel={cellAccessibleName(cell.column, cell.row.original)}
          row={cell.row.original}
        />
      )
    } else {
      // 自訂格:截不截斷由 ConsumerCell 看 cell 函式的回傳值決定(上方 ConsumerCell 註解,BL-512)——
      // 這一層拿到的永遠是 ConsumerCell 元素,下面不再包;字串 template(`cell: '—'`)flexRender 原樣回字串,照純文字包。
      const template = cell.column.columnDef.cell
      content = isCallableCellRenderer(template)
        ? <ConsumerCell key={consumerCellKey(template)} render={template} context={cell.getContext()} truncate={!isEditingThisCell && !wrap && !isKnownCompound} reads={reads} />
        : flexRender(template, trackCellContext(cell.getContext(), { current: reads }) as ReturnType<typeof cell.getContext>)
    }
    // Consumer 自訂 cell(無 colType)回傳 React element = compound — consumer 自己處理
    // 對齊與截斷。回傳 primitive(string / number)才走 TruncatedText(判斷在 ConsumerCell,看回傳值、不看 flexRender 的結果)。
    // 理由:TruncatedText 的 `span.truncate` 強制 white-space:nowrap + inline baseline,
    // 對 inline-flex / icon+text 自訂結構會拉歪(見 circular-progress sync table 案例)。
    // **edit mode bypass**(2026-05-05 v9 Bug 2 修):editing cell 內部是 Field 控件
    // (Input/Textarea/Select etc.)自管 layout + 替代元素(textarea)不該被包進 inline span
    // baseline context — 否則 line-box descender 加 5-7px 致 cell 進 edit 後 row 撐高 layout shift。
    const isConsumerCompound = !colType && React.isValidElement(content)
    return isEditingThisCell ? content
      : wrap ? <span data-dt-wrap="" className="break-words min-w-0">{content}</span>
      : (isKnownCompound || isConsumerCompound) ? content
      // 內建的文字 / 數字格:字由裡面的 Input / NumberInput 自己截斷、自己出提示(TruncatedText),這一層只給同一個盒子 ——
      // 再包一個 TruncatedText 是每格兩套提示,外層又永遠量不到溢出(裡面最寬就到它),一次換一批列時白掛一半
      : colType ? <span className={CELL_TEXT_BOX}>{content}</span>
      : <TruncatedText>{content}</TruncatedText>
  }

  // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
  // 傳了 standardRowHeight 時蓋掉 data-table.css 的預設;表格根元素與在它外面的拖曳影子讀同一份(BL-159 / BL-170)
  const standardRowStyle = standardRowHeight != null ? { '--table-standard-row': dataTableStandardRowHeight(size, standardRowHeight) } as React.CSSProperties : undefined

  // 2026-05-09 D-path retired:`getEditIndicator(colType)` parallel system 移除。
  // Indicator authority 從 DataTable cellEl 移交 **Field naked-view branch via `showDisplayEndIcon` opt-in**
  //   — Select / TimePicker / DatePicker / Combobox / PeoplePicker 5 picker 的 view mode 內建
  //   `<ItemSuffix>` 渲對應 trigger icon(同 edit DOM 結構)。LinkInput URL anchor 例外(無 suffix)。
  // SSOT chain:cell-registry.tsx(opt-in props)→ Field component(intrinsic icon + ItemSuffix DOM)→
  //   item-anatomy ItemPrefix/ItemSuffix layout SSOT。詳 `governance/planning/cell-indicator-ssot-rfc.md`。
  // 不再有 DataTable-level cell indicator code path — 跨元件 SSOT 對齊 Field family。

  // L4 row drag:sort active 時 drag handle disabled
  // 讀**表格此刻的排序**(`table.store.state`;v8 `table.getState()`),不讀內部 `sorting`:consumer 以 tableOptions.state.sorting 受控、
  // 只從排序面板(DataTableSortManager)加排序時,內部那份一直是 [] —— 修前表格明明在排序,列把手照樣能拖(2026-11-03 實測,專案排程範例)。
  const dragDisabled = (table.store.state.sorting?.length ?? 0) > 0

  // ── L4 Row drag v2:nested rows + parent map ─────────────────────────────────
  // v2 cross-parent fix:全 row 各自掛 useDraggable/useDroppable(含 sub-rows;v15 無 SortableContext),
  // custom collisionDetection 過濾掉 cross-parent over candidates,保留「同 parent siblings」。沒命中 → invalid drop signal。
  // parentMap: rowId → parentId(top-level row 的 parent = '' 哨兵 string)
  const { allRowIds, parentMap } = React.useMemo(() => {
    const ids: string[] = []
    const pmap = new Map<string, string>()
    const walk = (r: typeof rows[number], parentId: string) => {
      ids.push(r.id)
      pmap.set(r.id, parentId)
      r.subRows.forEach(s => walk(s, r.id))
    }
    rows.forEach(r => { if (r.depth === 0) walk(r, '') })
    return { allRowIds: ids, parentMap: pmap }
  }, [rows])

  // ── 樹狀搬移 + 點得到的替代路徑(2026-12-04,0.1.0-beta.160,BL-084 + BL-029;data-table.spec.md「樹狀搬移」「點得到的替代路徑」)──
  // 指標拖曳(列的落點)與列選單(上移 / 下移 / 移到…)共用:樹、判斷、寫回、播報。純判斷住 ./lib/row-move.ts。
  const rowTree = React.useMemo<RowTree>(() => buildRowTree(allRowIds, parentMap), [allRowIds, parentMap])
  // 列名 = 產品給的 getRowName(BL-257 (d))→ type: 'title' 欄這一列的值(BL-085)→ 都沒有 = 沒有名字(呼叫端念「第 n 列」)。
  // 拖曳播報(describeDragItem)、選單搬移的播報、「移到…」對話框共用這一份
  const rowNameOf = React.useCallback((id: string): string | undefined => {
    const row = table.getCoreRowModel().rowsById[id]
    const named = textOrNone(row && getRowName?.(row.original))
    if (named) return named
    const titleColumn = table.getAllLeafColumns().find((c) => (c.columnDef.meta as { type?: string } | undefined)?.type === 'title')
    return textOrNone(titleColumn && row?.getValue(titleColumn.id))
  }, [table, getRowName])
  // 這一列能不能被搬:產品的 getRowCanDrag(BL-257 (a));不傳 = 可以。把手與選單的搬移項都問它
  const rowCanDrag = React.useCallback((id: string): boolean => {
    if (!getRowCanDrag) return true
    const row = table.getCoreRowModel().rowsById[id]
    return !!row && getRowCanDrag(row.original)
  }, [table, getRowCanDrag])
  // 不能搬的列為什麼不能搬(BL-316):能搬 = undefined;不能搬 = 產品的 getRowDragDisabledReason → labels.rowDragDisabledReason。
  // 停用把手的 Tooltip / 讀屏名與 ⋯ 停用搬移項念同一句
  const rowDragDisabledReasonOf = React.useCallback((id: string): string | undefined => {
    if (rowCanDrag(id)) return undefined
    const row = table.getCoreRowModel().rowsById[id]
    return textOrNone(row && getRowDragDisabledReason?.(row.original)) ?? tableLabels.rowDragDisabledReason
  }, [rowCanDrag, table, getRowDragDisabledReason, tableLabels])
  // 判斷:結構(不是自己 / 子孫)由 DS 擋,其餘問產品的 canDropRow(不傳 = 可以)
  const judgeRowMove = React.useCallback(
    (sourceId: string, targetId: string, position: DataTableRowMovePosition) =>
      isRowMoveStructurallyValid(rowTree, sourceId, targetId) && (canDropRow?.(sourceId, targetId, position) ?? true),
    [rowTree, canDropRow],
  )
  // 搬完要念的那一句:新上層底下第幾項、共幾項;換了上層才帶上層(drag-announcements.ts DragOutcome.destination 的 `{ parent }`)
  const rowMoveOutcome = React.useCallback((sourceId: string, targetId: string, position: DataTableRowMovePosition): DragOutcome | null => {
    const landing = rowMoveLanding(rowTree, sourceId, targetId, position)
    if (!landing) return null
    const count = siblingsWithout(rowTree, landing.parentId, sourceId).length + 1
    const moved = landing.parentId !== rowTree.parentOf.get(sourceId)
    return {
      kind: 'row', name: rowNameOf(sourceId), position: landing.index + 1, count,
      ...(moved ? { destination: { parent: landing.parentId === ROW_TREE_ROOT ? null : { name: rowNameOf(landing.parentId) } } } : {}),
    }
  }, [rowTree, rowNameOf])
  // 寫回:樹狀模式只呼叫 onRowMove;否則 onRowReorder(只有 before / after)。回傳寫回回呼的結果(BL-257 (b))
  const writeRowMove = React.useCallback((sourceId: string, targetId: string, position: DataTableRowMovePosition): RowWriteResult => {
    if (onRowMove) return onRowMove(sourceId, targetId, position)
    if (position !== 'inside') return onRowReorder?.(sourceId, targetId, position)
    return false
  }, [onRowMove, onRowReorder])
  // 「移到…」對話框開著的那一列(null = 關著)
  const [moveDialogRowId, setMoveDialogRowId] = React.useState<string | null>(null)
  const { announceMoved, announceUnchanged } = drag
  // 寫回結果晚到時只念最新一趟(BL-296;./lib/row-move.ts createRowWriteTrips):拖曳開始(handleDragStart)與選單搬移各開一趟,
  // Promise 的結果出來時表格已卸載、或已經是下一趟 → 不念
  const [rowWriteTrips] = React.useState(createRowWriteTrips)
  React.useEffect(() => {
    rowWriteTrips.setMounted(true)
    return () => rowWriteTrips.setMounted(false)
  }, [rowWriteTrips])
  // 寫回有結果了才念:這一趟還是最新、表格還在才念(BL-296)
  const rowWriteSettled = React.useCallback((trip: number, outcome: DragOutcome | null) => (ok: boolean) => {
    if (!rowWriteTrips.isCurrent(trip)) return
    if (!ok) announceUnchanged(); else if (outcome) announceMoved(outcome)
  }, [announceMoved, announceUnchanged, rowWriteTrips])
  // 選單路徑(上移 / 下移 / 「移到…」)的寫回 + 播報:寫進去了才念「已移動…」,沒寫進去念「未變更順序」(BL-257 (b));Promise 等結果出來再念
  const commitRowMove = React.useCallback((sourceId: string, targetId: string, position: DataTableRowMovePosition) => {
    const outcome = rowMoveOutcome(sourceId, targetId, position)
    const settled = rowWriteSettled(rowWriteTrips.begin(), outcome)
    const sync = settleRowWrite(writeRowMove(sourceId, targetId, position), settled)
    if (sync !== 'pending') settled(sync)
  }, [rowMoveOutcome, writeRowMove, rowWriteSettled, rowWriteTrips])
  const rowMoveController = React.useMemo<RowMoveController | null>(() => {
    if (!rowMoveEnabled) return null
    const off = (reason: string): RowMoveItemState => ({ disabled: true, disabledReason: reason, run() {} })
    // 上移 / 下移 = 同一層前一列之前 / 後一列之後;排序中、已在最前 / 最後、判斷回呼不允許 → 停用帶原因
    const step = (id: string, direction: 'up' | 'down'): RowMoveItemState => {
      if (dragDisabled) return off(tableLabels.moveRowSorted)
      const target = rowSiblingStep(rowTree, id, direction)
      if (!target) return off(direction === 'up' ? tableLabels.moveRowAtFirst : tableLabels.moveRowAtLast)
      if (treeMove && !judgeRowMove(id, target.targetId, target.position)) return off(tableLabels.moveRowNotAllowed)
      return { disabled: false, run: () => commitRowMove(id, target.targetId, target.position) }
    }
    // 有搬移項的列 = 有把手的列:最上層,或開了 enableSubRowDrag 的子列。
    // 產品的 getRowCanDrag 說不行的列照樣有(BL-316;BL-257 (a) 時是不列):每一項停用、帶同一句原因(rowDragDisabledReasonOf)
    const hasMoveItems = (id: string) => {
      const parentId = rowTree.parentOf.get(id)
      return parentId !== undefined && (parentId === ROW_TREE_ROOT || enableSubRowDrag)
    }
    const hasMoveTo = rowMoveActions.includes('move-to') // 沒有上下層的表,rowMoveActions 已先拿掉「移到…」
    return {
      hasMoveItems,
      actions: rowMoveActions,
      labels: tableLabels,
      itemsFor: (id) => {
        if (!hasMoveItems(id)) return null
        // 這一列本身不能搬:原因先於排序 / 已在最前…(那些都是「換個時候就能搬」,這一列換什麼時候都不能)
        const lockedReason = rowDragDisabledReasonOf(id)
        if (lockedReason !== undefined) {
          const locked = off(lockedReason)
          return { up: locked, down: locked, moveTo: hasMoveTo ? locked : undefined }
        }
        // 沒放「移到…」就不掃可放的上層(要走過整棵樹)
        const moveTo = !hasMoveTo ? undefined : dragDisabled
          ? off(tableLabels.moveRowSorted)
          : rowMoveParentCandidates(rowTree, allRowIds, id, judgeRowMove).length === 0
            ? off(tableLabels.moveRowNoTarget)
            : { disabled: false, run: () => setMoveDialogRowId(id) }
        return { up: step(id, 'up'), down: step(id, 'down'), moveTo }
      },
    }
  }, [rowMoveEnabled, treeMove, enableSubRowDrag, rowDragDisabledReasonOf, dragDisabled, rowTree, allRowIds, judgeRowMove, commitRowMove, tableLabels, rowMoveActions])

  // active drag state(state for invalid signal re-render;ref for fast lookup in collisionDetection)

  // sync ref(collisionDetection 讀它)。2026-12-01 拿掉這裡的 `virtualizer.measure()`(BL-172):原註解寫「force virtualizer recompute
  // so rangeExtractor 看得到新 active id」,那是 v4–v9 視窗化 sticky range extractor 的需要;v10 起改 DragOverlay、那支已退場,現行
  // laneRangeExtractor 的相依只有 editingRowIndexes,不讀拖曳中的列。留下的唯一效果是清尺寸快取 ——
  // 拖曳中 measureElement 整個略過,自動行高的列全部退回估計值:兩行的列每一列壓下一列 14.59px,取消拖曳後還在。
  React.useEffect(() => {
    activeDragIdRef.current = activeDragId
  }, [activeDragId])


  // code-quality-allow: long-function — cell render 含 selection / pinned / type-aware formatter 三邏輯,拆會增 prop drilling
  // 缺陷 M(2026-09-05 第二次修正):「本區最後一欄不畫欄間線」的判準**只有 `isLastInRegion` 一份**,
  // 表頭(`showDivider`)與列(這裡的 `data-dt-last-col`)都吃它。列這側原本靠 CSS
  // `.dtCellGrid:last-child::after{content:none}` 判 DOM 位置 —— 但列的最後一個子元素不一定是 cell:
  // 拖曳列時 `dropIndicatorRow.after` 會接在最後一格之後,最後一格瞬間不再是 `:last-child`,
  // 線就冒出來,而表頭同一欄沒線(2026-09-04 ledger 寫「拖曳中最後一格突然畫線」查無此事,
  // 是只查了表頭那側的 ResizeHandle;列這側可重現,現撤回)。改成由 JS 判準寫 attribute,
  // CSS 只認 attribute(`.dtCellGrid[data-dt-last-col]::after`),DOM 位置再也影響不到它。
  // 比第一行盒高 / 矮的控件放進第一行槽(選取格、列操作格;第一行規則)。
  // 這一列實際的對齊(BL-168 (8)(9) 逐列):data-table.tsx 唯一呼叫 resolveRowVerticalAlign 的地方,輸入只有兩個逐列宣告的訊號 ——
  // 此刻有沒有格子錯誤(讀整列每一欄,三區同一列同一個答案;有訊息的判法同 cellEl 的 cellErrorMessages)、
  // 產品有沒有宣告此刻有額外內容(getRowHasExtraContent;不量內容)。只決定對齊,不決定列高 —— 列高只有一種(BL-168 (3)(7))。
  const rowVerticalAlign = (row: typeof rows[number]): 'top' | 'middle' => resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', {
    cellError: cellErrors != null && row.getVisibleCells().some((c) => errorMessagesOf(cellErrors[`${row.id}:${c.column.id}`]).length > 0),
    extraContent: getRowHasExtraContent?.(row.original) === true,
  })
  const inFirstLineSlot = (node: React.ReactNode) => <span className={FIRST_LINE_SLOT}>{node}</span>
  // rowMiddle = 這一列實際置不置中(呼叫端 renderRowFresh 由 rowVerticalAlign 算一次傳進來;格子不另推導)
  const cellEl = (cell: ReturnType<typeof rows[number]['getVisibleCells']>[number], isLastInRegionCell: boolean, rowMiddle: boolean, siblingExpand: boolean, reads: WholeTableReads) => {
    // L2 selection:__select__ 欄自訂 render
    // multi 模式 → Checkbox(可多選)
    // single 模式 → Radio(單選 visual)
    if (enabled && cell.column.id === SELECT_COL_ID) {
      const rowId = cell.row.id
      const rowOriginal = cell.row.original
      const isDisabled = isRowSelectable ? !isRowSelectable(rowOriginal) : false
      // 勾選框放第一行槽(高 = 第一行盒,列高跟對齊無關);靠上 / 置中只換對齊(整列置中生效時槽對到列中線,BL-159)
      const ariaLabel = getRowAriaLabel?.(rowOriginal) ?? tableLabels.selectRow
      const checkboxSize = size === 'lg' ? 'lg' : 'md'
      // Cell 整格可點:click cell padding 也觸發 toggle/select。
      // 點在內部 checkbox/radio 上由它自己切換,格子略過、不再切一次(SELECT_CELL_OWN_CLICK);兩者都不擋冒泡(BL-214)。
      //
      // ⚠️ 2026-09-24 我把這段拿掉過一次,是錯的,當天就改回來。留下完整經過,不要再犯:
      //
      // 拿掉的理由我寫的是「命中區要等於懸停回饋的形狀,而這一格自己沒有懸停回饋(變色的是整列)」。
      // user 當場反問(2026-09-24 19:19,逐字):
      // 「如果表格是每一欄的垂直格線都畫出來的那種，其checkbox 所在的cell一整個就是可以被點擊的視覺範圍啊，為何要把可觸控範圍改到只剩 checkbox?」
      //
      // 去查四家一手原始碼之後,結論是:
      //
      // (1) **我那條前提在四家裡 0/4 成立。** AG Grid / MUI X / react-data-grid 全都是
      //     **hover 回饋畫在列、點擊目標卻是格** —— 命中區跟懸停回饋形狀不一致是常態,不是 bug。
      //     rdg 更是每個 cell 四邊都有格線、hover 仍在列、選取欄 checkbox 仍只有 20px。
      //     那條規則是本 DS 針對**行內動作按鈕**的裁示(user 2026-09-24 15:20「都是18*18」),
      //     成立範圍是控件層;我把它外推到表格 cell,沒有做 M8/M26 benchmark,這是根因。
      //
      // (2) **四家沒有任何一家讓選取格的空白處變成死區。** AG Grid 聚焦該 cell(原始碼註解逐字
      //     「we need to make sure the cell wrapping that checkbox is focused」)、MUI X 該 cell
      //     出現 focus outline、rdg 該 cell 變 active、Glide Data Grid 直接選列(整格無命中測試;
      //     https://github.com/glideapps/glide-data-grid/blob/v6.0.3/packages/core/src/data-editor/data-editor.tsx#L1737-L1793)。
      //
      // (3) **我把 MUI 那句註解讀反了。** `useGridRowSelection.ts` 的
      //     「click on checkbox should not trigger row selection」住在 `handleRowClick` 裡,
      //     跟 detail panel、actions 欄的 early-return 並列 —— 它擋的是「欄位已經有自己的控制項,
      //     別讓列點擊再觸發一次」,不是「整個選取格不可點」。同檔仍照常發 cellMouseDown/cellKeyDown。
      //
      // (4) **「有格線 → 整格可點」這條因果查無一手依據。** 真正切的那一刀是 cellSelection 這個
      //     feature flag。反證:AG Grid 的 columnBorder 預設是 `color: 'transparent'` ——
      //     同一份 DOM、同一份 JS,只差上不上色。所以本檔不依「有沒有畫格線」分流。
      //
      // 世界級在 DOM 上的做法還有第二種:把 checkbox **自己的**命中區撐大到接近整格
      //(AG Grid `rowSelection.css` 的 `::before { inset: -8px }`,16→32;MUI Checkbox 自帶 padding)。
      // 那是後續可以評估的選項,但**不能拿它當拿掉整格可點的理由** —— 兩者不是替代關係。
      // 不擋冒泡(2026-12-04 BL-214:擋了頁面上別的非 modal 浮層「點外面關閉」會失效;列本身沒有點擊行為,原本也沒有要擋誰);
      // 點在勾選框 / 單選鈕本身 = 它自己切換(下方兩支),格子略過、不再切一次
      const onCellClick = isDisabled ? undefined : (e: React.MouseEvent<HTMLElement>) => {
        if (!pressLandedInDom(e) || pressLandedOnInner(e, SELECT_CELL_OWN_CLICK)) return
        if (mode === 'single') setSelection({ mode: 'include', ids: [rowId] })
        else toggleRow(rowId, rowOriginal, { shiftKey: e.shiftKey })
      }
      return (
        <div
          key={cell.id}
          // grid 的子代必須是 gridcell(role 跟著根節點走,treegrid 也一樣;見根節點 `role={spreadsheetMode ? …}` 那段說明)
          role={spreadsheetMode ? 'gridcell' : 'cell'}
          // data-column-id 給 CSS scope:`[data-column-id="__select__"]` 在 data-table.css 加
          // border-right divider,視覺把 system selection col 跟 data col 切開。
          // **只有 inlineEdit + selectable 模式且 select 不在 leftBody 邊界時** style
          // 才生效(避免雙線)— CSS 用 `:not(:last-child)` selector 處理。
          data-column-id={SELECT_COL_ID}
          // 欄間線:選取欄跟其他欄一樣走 `dtCellGrid`(user 2026-09-24 拍板)。
          // 它曾經有過自己的 ad-hoc 規則(`[data-column-id="__select__"]:not(:last-child)`),
          // 2026-05-12 退役時註解寫的理由是「走 inlineEdit canonical」—— 但這個分支在套上
          // `dtCellGrid` 之前就 early-return 了,於是舊線被拿掉、新線沒接到,**兩頭落空**。
          // 實測(roadmap-all-in-one):全表 325 個格有格線,選取格是唯一沒有的那一個,
          // 於是勾選框跟第一個資料欄在視覺上併成同一個盒。這是「規則說由某某接手,
          // 而某某根本碰不到它」那一族(M37)。
          data-dt-last-col={isLastInRegionCell ? '' : undefined}
          // 勾選框 / 單選鈕放在第一行(第一行規則,data-table.spec.md 第四節);整列置中生效時對到列中線。
          // 補字級 = 資料格同一份(fieldDisplayTextClass),盒高 --table-first-line 才取得到同一個「一行字」。
          className={cn('flex justify-center shrink-0 self-stretch', rowMiddle ? 'items-center' : 'items-start', fieldDisplayTextClass(size), inlineEdit && 'dtCellGrid', !isDisabled && 'cursor-pointer')}
          style={{ ...columnSizeStyle(cell.column, enableColumnResize, resolvedWidths), ...cellPadding }}
          onClick={onCellClick}
        >
          {inFirstLineSlot(mode === 'single' ? (
            <RadioGroupItem
              size={checkboxSize}
              value={rowId}
              disabled={isDisabled}
              aria-label={ariaLabel}
              // 整組一個 Tab 停點,是哪一顆見 `radioTabStopId`(BL-366)
              tabIndex={rowId === radioTabStopId ? 0 : -1}
            />
          ) : (
            <Checkbox
              size={checkboxSize}
              checked={isSelectedId(rowId)}
              disabled={isDisabled}
              aria-label={ariaLabel}
              onClick={(e) => {
                if (isDisabled) return
                e.preventDefault()  // 攔截 Radix 內部 toggle,自己 toggle 帶 shiftKey
                toggleRow(rowId, rowOriginal, { shiftKey: e.shiftKey })
              }}
              // Shift+點擊之後不畫焦點框(3f G-16,同排序區)
              onPointerDown={pointerFocusGuard.onPointerDown}
              onFocus={pointerFocusGuard.onFocus}
              onBlur={(e) => {
                pointerFocusGuard.onBlur(e)
                spaceArmedCheckboxes.delete(e.currentTarget)
              }}
              // Space 放開才切換(2026-12-13 BL-483,data-table.spec.md「八、a11y 預設」鍵盤那一條):對齊 DS 自己的 Checkbox / Switch
              // (Radix 按鈕,瀏覽器原生在放開時補 click)。修前按下就切換,與 DS 不一致。這裡自己接放開,不交給原生 click:
              // 要帶 Shift 做區間選,而鍵盤補的 click 帶不帶修飾鍵各瀏覽器不一。按下只攔預設(不捲頁、也不讓瀏覽器放開時再補一次 click)
              // 並記下「這一顆按下了」;按住不放的連發不算;焦點離開就作廢(同原生按鈕:在別處放開不觸發)。
              onKeyDown={(e) => {
                pointerFocusGuard.onKeyDown(e)
                if (e.key === ' ' && !isDisabled) {
                  e.preventDefault()
                  if (!e.repeat) spaceArmedCheckboxes.add(e.currentTarget)
                }
              }}
              onKeyUp={(e) => {
                if (e.key !== ' ') return
                e.preventDefault()
                const armed = spaceArmedCheckboxes.delete(e.currentTarget)
                if (armed && !isDisabled) toggleRow(rowId, rowOriginal, { shiftKey: e.shiftKey })
              }}
            />
          ))}
        </div>
      )
    }
    const meta = cell.column.columnDef.meta
    const colType = meta?.type as ColumnType | undefined
    const align = resolveColumnAlign(meta)
    // L4 inline edit 整合
    const cellRowId = cell.row.id
    const cellColId = cell.column.id
    const cellEditable = isCellEditable(meta, cell.row.original)
    const isEditingThisCell = editingCellId === cellEditId(cellRowId, cellColId)
    // Indicator canonical(2026-05-09 D-path retire):**Field naked-view branch own** via
    //   `showDisplayEndIcon` opt-in(per-picker `<ItemSuffix>` 渲 ChevronDown/Calendar/Clock)。
    //   DataTable cellEl 不再 render parallel indicator — SSOT 對齊 Field family。
    //   詳 `governance/planning/cell-indicator-ssot-rfc.md` Step 9。
    // Cell click → 進 edit mode(boolean 不需 — 勾選框 / 開關自己切換,它的延伸區鋪滿整格,點格裡任何地方都是點控件;cell-registry.tsx BOOLEAN_CELL_STRETCH)。
    // url(2026-11-06 user「照①乙②b」;data-table.spec.md「Navigate-valued cell 通用類別」第 1 條):有連結的網址格,格裡鉛筆以外
    // 點了開連結(LinkInput 的延伸連結鋪滿整格,瀏覽器照常開),鉛筆 = 滑鼠唯一的編輯入口 → 它**不是**「點格即編輯」的格:點格不進編輯。
    // 空值 / 不是網址 = 沒有連結可開,照其他可編輯格(點格進編輯)。判斷與 LinkInput 畫不畫連結同一支。
    // 10-13 – 11-06 是「只有點網址文字開連結、其他地方進編輯」(待辦總帳 Q3f 乙)。
    const cellSpreadsheetId = `${cellRowId}:${cellColId}`
    const isSelectedCell = spreadsheetMode && selectedCellId === cellSpreadsheetId
    // 可開啟的文字欄(title,2026-11-29)同一條:有字、而且有 meta.onRowOpen 或這一列的網址(meta.getRowHref)= 點了開詳情、不是點格即編輯的格(lib/navigate-valued.ts,與網址格同一支判斷)
    const cellOpensTarget = cellHasOpenTarget(colType, cell.getValue(), meta, cell.row.original)
    // 這一格畫的是不是「值 + 鉛筆」那一套外殼(網址格一律是;title 有可開目標才是,沒有就是文字格 —— 跟文字欄一模一樣)
    const cellDrawsShell = cellDrawsNavigateShell(colType, cell.getValue(), meta, cell.row.original)
    const cellClickEntersEdit = cellEditable && colType !== 'boolean' && !cellOpensTarget
    // 滑過外框(L4,field.spec.md)= 「這格可以編輯」,跟著**能不能編輯**走,不跟點擊結果走(2026-11-10 user「表格跟輸入框難道不應該是類似的邏輯嗎？
    // hover連結表格難道不應該出現更深顏色的框嗎？…這樣不是跟輸入框一致？」):可編輯的網址格有連結時點了開連結,但照樣出外框
    // —— 同 LinkInput 編輯模式的連結狀態,外框滑過變深、框裡點了開連結。不能編輯的格不出(同唯讀 LinkInput);boolean 是勾選框自己切換,不出。
    // 手形游標仍只跟「點格即編輯」(有連結的格手形由延伸連結自己給)。
    const cellShowsEditableHover = cellEditable && colType !== 'boolean' && !isEditingThisCell
    // 這一下點擊是不是落在格裡「自有行為」的東西上、或只是選字(網址格):是的話不進編輯 —— 有連結的網址格本來就不是點格即編輯的格
    // (上方),這裡管的是沒有連結、畫成一般文字的值(例:不是網址的字):按著拖過字再放開 = 選字,不算點一下
    //(判準全 DS 共用 lib/pointer-press.ts,不另寫一份)。鉛筆不擋冒泡(2026-12-04 BL-214),落在它上面的點擊由下方 CELL_OWN_CLICK 先略過。
    // 只管畫外殼的格:沒有可開目標的 title 格是文字格,點擊規則跟文字欄一模一樣(0.1.0-beta.155 規格核對前這裡問的是「是不是這一類」,
    // 那種 title 格按著拖過字再放開不進編輯,文字欄會進)。
    const clickIsForCellContent = (e: React.MouseEvent<HTMLElement>): boolean => {
      if (!cellDrawsShell) return false
      const target = e.target
      if (target instanceof Element && isOwnPointerTarget(e.currentTarget, target)) return true
      const selection = window.getSelection()
      return !!selection && !selection.isCollapsed && !!selection.anchorNode && e.currentTarget.contains(selection.anchorNode)
    }
    // 兩支格子 click 都先過 `pressLandedInDom`(2026-11-26,workspace F 組 F1;data-table.spec.md「Inline Edit」段):
    // 格裡頭像的名片、多人格的「+N」浮出清單畫在 portal(body),上面的點擊照元件樹冒到格子 —— 那不是點這一格:
    // 修前點名片的「傳訊息 / 語音通話 / 查看更多」或名片空白處,格子就進編輯(檢視態卸載、名片跟著消失、選人清單打開),
    // 試算表模式則把格游標搬到頭像那一格。判準全 DS 共用 lib/pointer-press.ts(Calendar 日期格、SelectMenu 觸發欄位同一支)。
    const onEditableCellClick = cellClickEntersEdit && !isEditingThisCell
      ? (e: React.MouseEvent<HTMLElement>) => {
        if (!pressLandedInDom(e) || pressLandedOnInner(e, CELL_OWN_CLICK)) return
        if (clickIsForCellContent(e)) return
        // Default(non-spreadsheet)inline-edit behavior:click → enter edit
        enterCellEdit(cellRowId, cellColId)
      }
      : undefined
    // 非 spreadsheet 的 Tab 停靠:點格即編輯的格,**連結格除外** —— 它的鍵盤入口是格裡的連結與鉛筆
    // (同 link-input.spec.md「A11y 預設 › 外框本身不是 tab stop」;否則一格三個停靠點)。
    // 「格裡畫的是連結 + 鉛筆」= 網址格(有沒有網址都有鉛筆)與有可開目標的 title 格;沒有目標的 title 格畫的是文字格,照文字格停靠
    // (2026-11-29 L12 f 實跑抓到:修前整個 title 型別都不停靠,沒有 onRowOpen 的 title 格鍵盤進不了編輯)。判斷 = cellDrawsShell(同上)。
    const cellIsTabStop = !!onEditableCellClick && !spreadsheetMode && !cellDrawsShell
    // spreadsheet 模式:**點任何格,格游標都跟過去**(user 2026-09-26 同意 R21 第 5 題 (c))——
    // 唯讀格、開關格與連結格的空白處也一樣。原本只有「點格即編輯」的格掛點擊,於是滑鼠點不到、方向鍵卻走得到唯讀格,
    // 同一個開關格點勾選框會帶游標(經 commit → restoreCellSelection)、點旁邊空白卻不會。
    // 世界級同向(一手原始碼,2026-09-26 R21 實測兩主題):AG Grid 36.2.0 按下即 `cellCtrl.focusCell(...)`
    // (https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L183-L196)、
    // MUI X 9.14.0 放開時 `setCellFocus`
    // (https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/hooks/features/focus/useGridFocus.ts#L390-L427),
    // 都不看能不能編輯;W3C APG grid 原文「In a grid, every cell contains a focusable element or is itself focusable,
    // regardless of whether the cell content is editable or interactive.」
    // (https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L74)。
    // 格內自己處理點擊的控件照舊:勾選框切換值(commit 後游標本來就回到這一格)、連結開連結、
    // 鉛筆鈕 `stopPropagation` 進編輯 —— 這裡只負責「游標跟過去」。
    const onSpreadsheetCellClick = spreadsheetMode && !isEditingThisCell
      ? (e: React.MouseEvent<HTMLElement>) => {
        // portal 浮層(名片 / 「+N」清單)冒上來的點擊不算點這一格 —— 放最上面,Shift+點延伸那一支一起擋(上方 onEditableCellClick 註解);
        // 巢狀列箭頭、連結格的鉛筆自己做事(CELL_OWN_CLICK;2026-12-04 BL-214 前它們擋冒泡)
        if (!pressLandedInDom(e) || pressLandedOnInner(e, CELL_OWN_CLICK)) return
        // Slice D Step 4 spreadsheet semantics(2026-05-10 user 拍板,2026-05-12 v2 fix):
        //   Shift+click → extend range(set focus,**anchor 保持 selectedCellId**)
        //   Click on already-selected → enter edit(只有點格即編輯的格;其餘沒有可進的編輯)
        //   Plain click → select(no edit)+ reset range to single cell
        // 2026-05-12 fix(user 抓:世界級設計藍邊框留在第一個選的 cell(轉述)):前 v1 setSelectedCellId
        // 到 focus(終點)→ 藍框跑去終點。Fix:selectedCellId 維持 anchor(起點)
        // (anchor 永遠 own
        // active-cell border,range 用 fill 視覺)。
        if (e.shiftKey && rangeAnchorRef.current != null) {
          setRangeFocus(cellSpreadsheetId)
          // selectedCellId stays at anchor (起點 keep active border canonical)
          return
        }
        if (isSelectedCell) {
          // 唯讀 / boolean 再點一次:沒有可進的編輯,游標留在原格 —— 可編輯的布林格選中後控件延伸區鋪滿整格(data-dt-select-first 拿掉),
          // 這一下其實點在控件上:控件自己切換並送出(2026-11-27,data-table.spec.md「格的主要動作:整格是點擊範圍」),這裡不必再管;
          // 連結格點到網址文字(開連結)或在選字:也不進編輯
          if (!cellClickEntersEdit || clickIsForCellContent(e)) return
          // 2nd click on already-selected → enter edit
          enterCellEdit(cellRowId, cellColId)
          return
        }
        // 1st click → select only,no edit
        moveCellCursor(cellSpreadsheetId)
      }
      : undefined
    // Shift+點 = 延伸格範圍,瀏覽器預設卻把兩次點擊之間的文字一起反白(沒選到的欄也藍一片)→ 擋掉這一下的預設。
    // 預設聚焦也一起擋掉了,所以自己把焦點交給根節點(點格原本就落在它身上)。沒按 Shift、還沒有起點、不是試算表模式:拖選字照舊。
    const onSpreadsheetCellMouseDown = onSpreadsheetCellClick
      ? (e: React.MouseEvent<HTMLElement>) => {
        if (e.button !== 0 || !e.shiftKey || rangeAnchorRef.current == null || !pressLandedInDom(e) || pressLandedOnInner(e, CELL_OWN_CLICK)) return
        e.preventDefault()
        if (document.activeElement !== tableRef.current) tableRef.current?.focus(NO_SCROLL)
      }
      : undefined

    // L4 nested rows:該 cell 是否是 row 第 1 個非 select content cell(注入 chevron + indent)
    // 對齊 TreeView design language(token `--tree-indent-{sm,md,lg}` 為 SSOT,跨元件視覺一致)
    const firstContentCell = cell.row.getVisibleCells().find(c => c.column.id !== SELECT_COL_ID)
    const isFirstContent = firstContentCell?.id === cell.id
    const { depth } = cell.row
    const canExpand = cell.row.getCanExpand()
    const isExpanded = cell.row.getIsExpanded()
    // 2026-07-08 sibling-aware 佔位(WM root-cause 戰役):spec:382「同層 sibling 有 expandable
    // 時 leaf 也佔位」原本沒實作 — depth-0 leaf(無 children 的頂層列)拿不到 w-4+mr-2 佔位,
    // 與同層有 chevron 的列左緣錯位(PDF「chevron 空間」問題)。同層 = 同 parent 的 subRows;
    // 頂層 = core rows。同層掃一次的結果由 rowEl 算好傳進來(siblingsCanExpand:每一層每一代算一次,同時是這一列的每列依賴 ——
    // 同層別列多了 / 少了子列,這一列自己的資料沒變也要重畫;2026-12-18 BL-677)。
    const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || siblingExpand)
    // Issue 9 cell error(2026-05-10):lookup `${rowId}:${colId}` in cellErrors map
    // editing cell 自動 clear visual error(per spec 「edit-clears-own-cell」)— consumer 走
    // onCellCommit 驗證後決定回填新 error(由 consumer 端控制 cellErrors map state)。
    const rawCellError = cellErrors?.[cellSpreadsheetId]
    // edit-clears-own-cell visual:編輯中不顯示
    const cellErrorMessages = isEditingThisCell ? [] : errorMessagesOf(rawCellError)
    const hasCellError = cellErrorMessages.length > 0
    // 出錯那一刻由表格前面的播報區唸(lib/cell-error-announcement.tsx),格裡的訊息不掛 `alert`:捲出去再捲回來會重新掛上、又唸一次
    // 格裡的訊息是 `note`:訊息已由 `aria-describedby` 念,沒有角色時瀏覽器又把它算進格的名稱,走到那一格會念兩次
    const cellErrorId = hasCellError ? cellErrorDomId(headerIdBase, cellRowId, cellColId) : undefined
    // 對齊:照第一行規則靠上;這一列置中時(rowMiddle:整張表置中、而且這一列此刻沒有格子錯誤或宣告的額外內容;BL-159 / BL-168 (8)(9))整列置中。
    // 置中只換對齊,不換盒:第一行盒照樣套(列高 = 取大者(x, 內容 + 內距)跟對齊無關),盒從靠上(self-start)改成對到列中線(self-center)。
    // 列高只有一種(2026-12-04 BL-168 (3)(7)):原本固定表的列整格置中、錯誤列另切自動列(H1,2026-05-10),兩條都退場。
    const cellAlignClass = rowMiddle ? 'items-center' : 'items-start'
    // 沒在編輯的格:內層包裝給「第一行盒」(data-table.spec.md「四、行高模式」第一行規則;盒高 = --table-first-line,data-table.css)。
    // 不撐滿整列(多出來的高度留在下面)、最小高 = 一行字 + 上下各一條框寬、比它矮的內容置中 → 每一種內容的第一行都落在看得到的區域中線「列頂 +(標準列高 − 分隔線)÷ 2」。
    // 編輯中不套:編輯框要填滿整格(`!h-full`),它自己的第一行就是同一個盒。
    const firstLineBox = !isEditingThisCell
    const firstLineBoxClass = rowMiddle ? FIRST_LINE_BOX_MIDDLE : FIRST_LINE_BOX
    // ── L4 巢狀列的展開箭頭(2026-09-04 從手刻改為消費 primitive)──
    // 原本是一段手刻 `<button className="w-4 h-4 mr-2">` + `<ChevronDown style={rotate(-90deg)}>`,
    // 而且在 cell-error 與非 error 兩個分支各複製一份。三個可量的後果:
    //   (a) lg 尺寸箭頭裝不進槽 —— 圖示是 `ICON_SIZE.lg`(20px),按鈕盒卻寫死 `w-4 h-4`(16px);
    //   (b) lg 尺寸子列對不齊父列 —— 槽寬寫死 16+8=24,但縮排每層吃 `--tree-indent-lg`(28px),
    //       每深一層錯開 4px;TreeView 的 `INDENT_STEP = chevronSize + 8` 兩邊同源所以不會錯;
    //   (c) 多行 / cell error 時外層是 `items-start`,槽沒有 `h-[1lh]`,箭頭貼上緣而不是對齊
    //       第一行文字中線 —— `ItemPrefix` 的 `h-[1lh]` 正是為此存在。
    // 改成消費 `ItemPrefix`(槽,對齊第一行中線 + 鎖槽寬)+ `ItemInlineActionButton`(行內圖示按鈕
    // SSOT:盒 = `ICON_SIZE[size]`、hover 底色 = `INLINE_ACTION_HOVER_BG_SIZE[size]`、
    // `fg-muted → fg-secondary` 一階色彩梯)。槽寬 `iconSize` + `mr-2`(8px)= 24/24/28,與
    // `--tree-indent-{sm,md,lg}` 逐尺寸相等,子列的箭頭因此永遠對齊父列的箭頭。
    // 圖示改 `ChevronRight` + `rotate-90`(展開時),對齊 TreeView 的 chevron 慣例
    // (`tree-view.tsx` `TreeItem` 的展開箭頭),不再用 `ChevronDown` 反轉 −90 度這種繞法。
    const nestedPrefix = showNestedPrefix ? (
      <span
        className={cn('flex shrink-0', firstLineBox && firstLineBoxClass)}
        style={{ paddingLeft: depth > 0 ? `calc(${depth} * var(--tree-indent-${size}, var(--tree-indent-md)))` : 0 }}
      >
        {/* 第幾層只靠縮排看得到(WCAG 1.3.1),`table` 的列又不准帶 `aria-level`(WAI-ARIA 1.2 `row`)→ 第 2 層以下給讀屏一個有名字、沒有字的圖。
            不放隱藏的字:複製、Ctrl+F 會把它一起帶走;`select-none` 讓帶格式的複製也不帶這個標籤 */}
        {depth > 0 && !isTreeGrid && <span data-dt-row-level role="img" aria-label={tableLabels.rowLevel(depth + 1)} className="sr-only select-none" />}
        <ItemPrefix className="mr-2" style={{ width: iconSize }}>
          {canExpand ? (
            <ItemInlineActionButton
              icon={ChevronRight}
              size={size}
              aria-label={isExpanded ? tableLabels.collapseRow : tableLabels.expandRow}
              aria-expanded={isExpanded}
              // 旋轉的時長與曲線 = 原地展開那一檔(disclosureIndicatorMotion,與 TreeView 箭頭同一份;motion.spec.md「展開箭頭跟它打開的東西同步」)
              iconClassName={cn(disclosureIndicatorMotion, isExpanded && 'rotate-90')}
              // 不擋冒泡(BL-214):所在的格(點格即編輯 / 試算表格游標)自己略過落在它上面的點擊(CELL_OWN_CLICK)
              data-dt-expander=""
              // 疊在延伸點擊範圍之上(BL-258,workspace 2026-12-05 回報):第一欄是可開的標題 / 網址 / 勾選格時,開詳情的連結 / 按鈕用
              // ::before 鋪滿整格(data-table.spec.md「格的主要動作:整格是點擊範圍」)。箭頭排在連結之前,兩者都是定位元素、z-index 都是 auto
              // 時照樹的順序畫 —— 延伸區畫在箭頭上面,點箭頭中心變成開詳情。只把箭頭疊上來(elevation.spec.md「疊放順序」第 1 列 z-1),
              // 不縮延伸區:縮排空白與字右邊的空白照樣開詳情。scripts/gates/browser/data-table-link-cell-invariant.mjs L14
              className="z-1"
              onClick={cell.row.getToggleExpandedHandler()}
            />
          ) : null}
        </ItemPrefix>
      </span>
    ) : null
    // 內容那一層,有沒有錯誤訊息都是這一個(有訊息的格一定不在編輯:編輯時錯誤訊息清掉)。
    // data-dt-cell-box = 第一行盒的記號(值 = 欄 id;編輯中沒有盒):長出內容卻沒宣告的開發提醒讀它(lib/vertical-align.ts readMiddleRowCells,BL-416)
    const contentBox = (
      <span data-dt-cell-box={firstLineBox ? cell.column.id : undefined} className={cn(
        'flex-1 min-w-0 flex',
        // 沒在編輯 → 第一行盒(上方 firstLineBox);編輯中撐滿整格(編輯框填滿)。
        // (2026-05-12 user 抓過「錯誤列裡沒有錯誤的格置中在變高的列」—— 列高合成一套後每一列同一套對齊,那一族不再有第二條路。)
        firstLineBox ? firstLineBoxClass : cn('self-stretch', cellAlignClass),
        align === 'right' && 'justify-end',
      )}>
        {renderCellContent(cell, reads, cellEditable, isEditingThisCell)}
      </span>
    )

    return (
      <div
        key={cell.id}
        // grid 的子代必須是 gridcell(role 跟著根節點走)
        role={spreadsheetMode ? 'gridcell' : 'cell'}
        // group/cell + data-row-mode:讓 Field naked 用 `group-data-[row-mode=auto]/cell:` 從 cell 取對齊與第一行盒(field-wrapper.tsx;
        // CSS propagation,Field API 不變;view↔edit 同 alignment)。列高合成一套後(BL-168 (3))每一格都是 auto —— 值留著是 Field 那邊認的標記,
        // 表格外的欄位沒有它、不受影響。
        data-row-mode="auto"
        data-column-id={cell.column.id}
        // Slice D Step 1B(2026-05-10):composite cell-id `${rowId}:${colId}` 給 Interaction Layer
        // getCellRect 用,per RFC §Overlay Geometry。
        data-cell-id={cellSpreadsheetId}
        // Phase 9 Issue 1 fix(2026-05-10):range cell bg fill via CSS [data-range-cell],
        // 不在 overlay layer(避免 layer fixed-position bg 蓋 cell content)。
        data-range-cell={spreadsheetMode && rangeCellIdSet.has(cellSpreadsheetId) ? '' : undefined}
        // 缺陷 M:本區最後一欄 → `.dtCellGrid[data-dt-last-col]::after{content:none}` 不畫欄間線
        // (凍結邊界線 / 外框接管)。判準與表頭 `showDivider` 同一個 `isLastInRegion`。
        data-dt-last-col={isLastInRegionCell ? '' : undefined}
        // Issue 9 cell error(2026-05-10):aria-describedby 接 error message id 給 AT 讀
        aria-describedby={cellErrorId}
        aria-invalid={hasCellError || undefined}
        // 試算表模式:焦點進到格裡的東西(連結、勾選框、大頭貼、自訂的按鈕,不分內容種類)時,那是「格內模式」—— 自己的一層:Esc 先回到格導覽,
        // 不關外面的 Dialog / Sheet(keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」;處理在 tableKeyboardHandler)
        {...escapeLayerProps(spreadsheetMode && !isEditingThisCell, 'subtree')}
        // 試算表模式:格的主要動作(網址格開連結、布林格切換)整格都是點擊範圍,但**沒選中時點空白處第一下只選格**
        // (不然沒辦法只選這一格去複製 / 框選)—— 這個標記讓 data-table.css 先收起控件的延伸區,選中後才鋪滿,再點一下就執行。
        // 規則 = data-table.spec.md「格的主要動作:整格是點擊範圍」(2026-11-27;網址格 2026-11-06 user「照①乙②b」是它的第一個實例)
        data-dt-select-first={spreadsheetMode && (cellDrawsShell || colType === 'boolean') && !isSelectedCell ? '' : undefined}
        className={cn(
          // Cell box(2026-05-05 v6 — A4 canonical: Field frame seamlessly replaces cell border):
          //   - `self-stretch`: cell 永遠填 row 高
          //   - **vertical alignment by row-mode**: autoRow=items-start(top per spec) /
          //     fixed=items-center(centered per spec)。indicator + 非 Field 內容跟 cell 走。
          //   - **editing cell**: padding=0 + 無 right divider → Field naked(高度撐滿,左右 / 上下內距強制成
          //     cell-px / cell-py)邊框與 table divider 無縫接軌,seamlessly replace cell border。
          //     Adjacent cell padding+divider 仍在,只 editing cell 自己改觀。對齊 user reminder
          //     框框跟 cell 一樣大並取代 cell 的框且與 table 隔線無縫接軌(轉述)(2026-05-05)。
          //   - **沒有** cell 自己 box-shadow ring — focus / hover / open ring 由 Field naked 自帶
          //     state machine 提供(對齊 user:狀態樣式取決於原輸入框(轉述)reminder)
          // 字級隨 size:sm/md text-body / lg text-body-lg(fieldDisplayTextClass),對齊 Field family
          // size→font SSOT。此為非-Field content(consumer 自訂 cell / TruncatedText 純文字)的 fallback 字級;
          // typed cell 各自的 Field 控件已自帶 size→font(cell-registry 傳 size)。
          'group/cell flex text-foreground font-normal shrink-0 relative self-stretch',
          fieldDisplayTextClass(size),
          // 格子一律 overflow-hidden:列跟內容長(列高合成一套,BL-168 (3)),多行內容與錯誤訊息撐的是列高、不是溢出格子。
          // 原本錯誤列整列改 overflow-visible(Issue 9 / H1,2026-05-10)是固定列高時代讓訊息撐高列的特例,隨 (7) 退場。
          'overflow-hidden',
          cellAlignClass,
          align === 'right' && 'justify-end text-right',
          align === 'center' && 'justify-center text-center',
          // Phase 9 Issue 8 fix(2026-05-10 user 撞 + codex 重比稿 verdict ADOPT):
          // 之前 `border-r border-divider` 只 right edge → hover overlay outline:-1px 只 right
          // 邊壓 cell border,上左下 sub-pixel 不一致(user 抓:右 1px / 上左下 2px(轉述)bug)。
          // 改 `dtCellGrid`(data-table.css 的 `.dtCellGrid`)box-shadow inset **只保右邊**
          // `inset -1px 0 0 var(--divider)`(bottom 由列的下分隔線接管 —— 2026-12-12 起由 data-row-divider 旗標畫、本區最後一欄以
          // `[data-dt-last-col]` 設 none 防 2px;2026-07-04 對齊 css 現況 — 原「4 邊 inset」敘述已被
          // v2/v3 取代;2026-09-04 陰影再改 1px 偽元素,見 data-table.css),不佔 layout
          // (per user 轉述:在 cell 內容起始位置不變前提)→ 視覺 4 邊 grid line 由
          // row border + 相鄰 cell 合成 → overlay outline:-1px 壓 cell border line。
          // Field naked edit border 仍 own(per Field SSOT)— 編輯時 Field 自帶 border 1px、撐滿整格:
          // 只有右邊跟本格的右格線是同一個 pixel(線蓋線);左邊緊貼鄰格的右格線、下邊緊貼列分隔線,各差 1px
          // (2026-12-22 實量:格 117–317、鄰格右線 116–117;格底 123.59、列分隔線 123.59–124.59)。
          inlineEdit && 'dtCellGrid',
          onEditableCellClick && 'cursor-pointer',
          cellShowsEditableHover && nakedCellEditableDisplayHover,  // editable cell view hover affordance(可編輯就出,含有連結的網址格)
          // a11y(2026-07-14 dim-10 修):非 spreadsheet inlineEdit cell 可 Tab 聚焦(見下方
          // tabIndex/onKeyDown)— focus-visible ring 對齊本檔 expand button / sortable header canonical。
          !spreadsheetMode && 'focus-visible:focus-ring-inset',
          // z-10 raise inline-edit cell;portal mode 不需(layer 「z-3」 already on top)。
          isEditingThisCell && !experimentalActiveEditorController && 'z-10',
        )}
        style={{
          ...columnSizeStyle(cell.column, enableColumnResize, resolvedWidths),
          // Padding override 只在 inline-edit cell(naked Field 撐滿 cell);portal mode cell 走正常 view padding
          ...(isEditingThisCell && !experimentalActiveEditorController ? {} : cellPadding),
          // Slice D Step 2(2026-05-10):flag 開時 set CSS variable 抑制 Field naked hover outline,
          // 讓 overlay layer 接管 hover ring paint(per RFC Contract 8 「one geometry owner, two paint owners」)。
          // flag 關時不設 → field-wrapper 預設 `var(--border-hover)`(沒有 overlay 接手時,格子自己畫滑過外框)。
          // 名字 2026-11-15 前叫 --cell-hover-outline-color(開頭對不到主人;data-table.spec.md「儲存格滑過外框色」,稽核 P16)
          ...(experimentalSpreadsheetOverlay && { '--table-cell-hover-outline-color': 'transparent' } as React.CSSProperties),
        }}
        onMouseDown={onSpreadsheetCellMouseDown}
        onClick={spreadsheetMode ? onSpreadsheetCellClick : onEditableCellClick}
        // a11y(2026-07-14 dim-10 修):非 spreadsheet 的 inlineEdit cell 原本只有 onClick —
        // 鍵盤 user 無法聚焦 cell、無法進入編輯(WCAG 2.1.1)。
        // editable view cell 可 Tab 聚焦,Enter / F2 進 edit。
        // spreadsheetMode 不加(該模式走 table-level selectedCellId 鍵盤導覽 SSOT,per-cell
        // tab stop 會跟 roving 模型衝突);cell 內 embedded 控件事件不攔(target guard)。
        tabIndex={cellIsTabStop ? 0 : undefined}
        onKeyDown={cellIsTabStop ? (e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === 'F2') {
            e.preventDefault()
            enterCellEdit(cellRowId, cellColId)
          }
        } : isEditingThisCell ? (e) => leaveOverlayEditorOnF2(e, () => cancelCellEdit(cellRowId, cellColId)) : undefined}
      >
        {/* Issue 9 cell error(2026-05-10):有 error → cell 內外結構切 flex-col,
            上 row 渲既有 nested + content,下 row 渲 error message `text-body text-error-text`(與 FieldError 同一個顏色)。
            無 error 時走原 flex-row(沒有錯誤就不多一層,版面 0 位移)。 */}
        {hasCellError ? (
          <span className="flex flex-col self-stretch w-full min-w-0 gap-1">
            <span className="flex flex-1 min-w-0">
              {nestedPrefix}
              {contentBox}
            </span>
            {/* 錯誤訊息一律從行首排(text-start),不跟欄位的靠右走(user 2026-12-05「A可以」= 丁;data-table.spec.md「Cell errors」):
                靠右只為了資料之間比較位數,錯誤訊息不是資料 —— 跟「表頭一律靠左」同一個理由。 */}
            <span id={cellErrorId} role="note" data-dt-cell-error="" className="text-body text-error-text break-words text-start">
              {cellErrorMessages.length === 1 ? (
                cellErrorMessages[0]
              ) : (
                // 多則錯誤 = DS 清單既有值:圓點在外、左縮排 20、項目之間 4,換行接在文字底下(不回到圓點底下)。
                // 出處 ../AgentPanel/agent-panel.spec.md「代理回覆的內文」清單列 + ../../stories-helpers/examples/tutorial-page.tsx `TutorialList`
                // (圓點清單、左縮排 20、間距 4);Field 的 FieldError 一個欄位只畫一行,沒有更近的多則清單。0.1.0-beta.160 前圓點放在文字裡面。
                <ul className="list-disc ps-5 [&>li+li]:mt-1">
                  {cellErrorMessages.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              )}
            </span>
          </span>
        ) : (
          <>
            {nestedPrefix}
            {contentBox}
          </>
        )}
      </div>
    )
  }

  // ── L2 Selection helpers ──
  // 通過篩選的列 id:列模型換身分(重新載入 / 編輯回填)但這組 id 沒變時沿用上一份清單,Set 與下面的 filter effect 都只跟著它走。
  // 讀篩選後、分頁與展開之前的列模型(`flatRows` 含每一層子列),不讀畫面上的列(`rows`):收合的子列、別頁的列都還通過篩選,不能因為此刻看不到就清掉它們的選取
  // (data-table.spec.md「L5:分頁」:跨頁已選 ids 翻頁不清除;L2 七:只有被篩掉的才清)。
  // Set 必須只依賴這份清單、不能依賴 rows:Set 若跟著 rows 換身分,filter effect 會在每次 rows 換身分時白跑一遍。
  const filteredFlatRows = table.getFilteredRowModel().flatRows
  const filteredRowIds = useStableList(React.useMemo(() => filteredFlatRows.map(r => r.id), [filteredFlatRows]))
  const filteredRowIdsSet = React.useMemo(() => new Set(filteredRowIds), [filteredRowIds])

  // 對齊 spec L2 七、Filter 套用 → filtered-out selected rows 預設清掉
  React.useEffect(() => {
    if (!enabled || preserveSelectionOnFilter) return
    setSelection(prev => {
      // all 模式 = 「全部符合當前 filter」→ 不清(excluded 留著,被 filter 掉的 excluded 列無害)
      if (prev.mode === 'all') return prev
      const filtered = prev.ids.filter(id => filteredRowIdsSet.has(id))
      return filtered.length === prev.ids.length ? prev : { mode: 'include', ids: filtered }
    })
  }, [enabled, preserveSelectionOnFilter, filteredRowIdsSet, setSelection])

  // Visible 可選 row IDs(扣除 disabled)
  // 內容沒變就沿用上一個陣列(2026-12-22):它是表頭快取的依賴,而送出一格編輯、產品每次重畫都傳新的行內 isRowSelectable
  // 都會讓它換身分 —— 照身分比 = 整列表頭跟著重畫。
  const selectableVisibleIds = useStableList(React.useMemo(
    () => (enabled ? rows.filter((r) => !isRowSelectable || isRowSelectable(r.original)).map((r) => r.id) : []),
    [rows, enabled, isRowSelectable],
  ))

  // Union-aware「某列是否選取」+ 計數(include = ids 內;all = 不在 excluded 內)
  // 點名的那幾列:逐列選 = 選中的;全部選取 = 排除的
  const namedSet = React.useMemo(() => new Set(selection.mode === 'all' ? selection.excluded : selection.ids), [selection])
  // 擴到全部時,不能選的列不算選到(同本頁全選跳過它們;data-table.spec.md「五、Disabled rows」)
  const selectableIds = selection.mode === 'all' ? selectableVisibleIds : null
  const selectableSet = React.useMemo(() => new Set(selectableIds), [selectableIds])
  const isSelectedId = React.useCallback(
    (id: string) => (selection.mode === 'include' ? namedSet.has(id) : selectableSet.has(id) && !namedSet.has(id)),
    [selection.mode, namedSet, selectableSet],
  )
  // 事件當下才讀「現在選了誰」:toggleRow 的身分不跟著選取變(它是列元素快取的全表依賴;身分一變,整張表掛著的列全部重畫)
  const isSelectedIdRef = useLatest(isSelectedId)
  const hasAnySelection = selection.mode === 'all' || namedSet.size > 0
  // Header tri-state checkbox value
  const visibleSelectedCount = selectableVisibleIds.filter(isSelectedId).length
  const headerCheckedState: boolean | 'indeterminate' =
    visibleSelectedCount === 0 ? false
      : visibleSelectedCount === selectableVisibleIds.length || 'indeterminate'

  const toggleHeaderCheckbox = React.useCallback(() => {
    // header tri-state visible-scoped:全可見已選 → 取消可見;否則 → 選全可見。
    // include / all 兩模型由 applySelectIds 處理(all 模式 toggle 改寫 excluded)。
    const willSelect = headerCheckedState !== true
    setSelection(prev => applySelectIds(prev, selectableVisibleIds, willSelect))
  }, [headerCheckedState, selectableVisibleIds, setSelection])

  // 產品的 isRowSelectable 也在事件當下經 ref 讀(2026-12-19):產品多半傳行內函式,列在 useCallback 的依賴裡 = 產品每重畫一次
  // 這支就換身分,而它是列元素快取的全表依賴。畫面上「這一列能不能選」由 rowEl 的每列依賴比每一列的答案。
  const isRowSelectableRef = useLatest(isRowSelectable)
  const toggleRow = React.useCallback((rowId: string, rowOriginal: TData, opts?: { shiftKey?: boolean }) => {
    const selectableNow = isRowSelectableRef.current
    if (selectableNow && !selectableNow(rowOriginal)) return
    const willCheck = !isSelectedIdRef.current(rowId)
    if (mode === 'single') {
      setSelection({ mode: 'include', ids: willCheck ? [rowId] : [] })
      anchorRowIdRef.current = rowId
      return
    }
    // multi 模式
    const anchor = anchorRowIdRef.current
    if (opts?.shiftKey && anchor && anchor !== rowId) {
      // 區間選:從 anchor 到 rowId(在 visible 順序內),全 toggle 成 willCheck 狀態
      // 列清單在事件當下經 ref 讀(2026-12-18 BL-677):它只在 Shift+點的那一下才用,不是 render 輸入;修前列在 useCallback 的依賴裡,
      // 資料一換這支函式就換身分,它又是列元素快取的全表依賴 —— 送出一格編輯,整張表掛著的列全部重算。
      const liveRows = rowsRef.current
      const a = liveRows.findIndex(r => r.id === anchor)
      const b = liveRows.findIndex(r => r.id === rowId)
      if (a !== -1 && b !== -1) {
        const [from, to] = a < b ? [a, b] : [b, a]
        const rangeIds = liveRows.slice(from, to + 1).filter(row => !selectableNow || selectableNow(row.original)).map(row => row.id)
        // shift-click 把 range 全變「rowId 點擊後該變的狀態」
        setSelection(prev => applySelectIds(prev, rangeIds, willCheck))
        return
      }
    }
    // 一般 toggle + 更新 anchor(include / all 由 applySelectIds 處理)
    setSelection(prev => applySelectIds(prev, [rowId], willCheck))
    anchorRowIdRef.current = rowId
  }, [mode, setSelection, isRowSelectableRef, isSelectedIdRef])

  // ── Cmd+A / Esc / Arrow keys 鍵盤 handler(table-level)──
  // code-quality-allow: long-function — single keyboard dispatch covering Cmd+A / Esc / Arrow / Space + selection state mutations,拆 sub-handler 會切散 keyboard mode coherence
  const tableKeyboardHandler = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // ── Spreadsheet mode keyboard nav(Phase B1+B2,2026-05-10 per codex Q-B verdict)──
    // ActiveCellId 由 mouse click(spreadsheet click 1)+ keyboard arrow 共用 SSOT。
    // ↑↓←→ 移動 / Enter / F2 進 edit / Esc exit edit OR clear active。
    // Codex Q-B1:不分 mouse selected vs keyboard focused,共用 selectedCellId state。
    // Phase B3 IME guard(2026-05-10 per codex Q-B3):中文輸入法組字中 ignore 所有 nav keys。
    // 2026-05-16 Round 5 audit Dim 27 fix:`keyCode` deprecated but still in KeyboardEvent type — no cast needed。
    if (isImeComposing(e)) return // 判準唯一住所 lib/ime-composition.ts(2026-09-30 收成一支)
    // 2026-07-14 dim-10 修:spreadsheet 分支排除 descendant 互動控件 — 焦點在 cell 內
    // action button / link / input 時,Enter 應 activate 該控件、方向鍵交還控件,
    // 原 handler 會 preventDefault 取消按鈕 activation、拿舊 selectedCellId 導覽。
    // 對齊下方 row-selection 分支 2026-07-09 既有 input-family guard + AG Grid
    // embedded-control convention(cell renderer 內控件 own keyboard)。
    const arrow = CELL_STEP[e.key]
    const spreadsheetKbTarget = e.target as HTMLElement | null
    const targetIsEmbeddedControl = !!spreadsheetKbTarget?.closest?.(
      'button, a[href], input, select, textarea, [contenteditable="true"]',
    )
    // 2026-07-05 D4 fix:spreadsheet 鍵盤入口 — selection 尚未建立時按方向鍵,seed 第一個
    // visible cell(原本唯一 set 起點是 mouse click → 鍵盤-only 使用者 Tab 進 table 後方向鍵
    // 全 no-op,整個 spreadsheet 導覽被滑鼠 gate,違反 spec「鍵盤完整可操作」驗證宣稱。
    // focus grid → first cell active)。
    // 帶 Alt、Ctrl、⌘ 的方向鍵不是移動格游標(keyboard-model-canonical.md「帶修飾鍵的組合」);Shift 是擴大區間
    if (e.key.startsWith('Arrow') && hasModifier(e)) return
    if (spreadsheetMode && !targetIsEmbeddedControl && selectedCellId == null && editingCellId == null
      && arrow) {
      const [allRows, allCols] = cursorGrid(table)
      if (allRows.length && allCols.length) {
        e.preventDefault()
        moveCellCursor(`${allRows[0]}:${allCols[0]}`)
      }
      return
    }
    // 格內模式 → 格導覽(2026-10-13,待辦總帳 Q3c):焦點在某一格裡的控件上(連結 / 鉛筆 / 勾選框)時,
    // F2 或 Esc 把焦點收回表格根節點、格游標停在那一格。W3C APG grid(https://www.w3.org/WAI/ARIA/apg/patterns/grid/):"A subsequent press of F2 restores grid navigation
    // functions." / "Escape: restores grid navigation."(owner keyboard-model-canonical.md「進格用什麼鍵 › 規則」那一段:出格一律 Escape,F2 亦可)。
    // 在編輯器裡(editingCellId)的 F2 / Esc 屬於編輯器(結算 / 取消),不走這裡。
    // Escape 看「焦點在格裡面」(大頭貼不是控件也算),不看是哪一種控件;格裡的東西自己還有一層(打了還沒存的欄位)→ 這一下是它的。
    const cellEl = spreadsheetKbTarget?.closest<HTMLElement>('[data-cell-id]')
    if (spreadsheetMode && editingCellId == null && (e.key === 'F2' ? targetIsEmbeddedControl : e.key === 'Escape' && cellEl !== spreadsheetKbTarget)) {
      const ownerId = cellEl?.getAttribute('data-cell-id')
      if (cellEl && ownerId && tableRef.current?.contains(cellEl)) {
        if (e.key === 'Escape' && spreadsheetKbTarget?.closest('[data-escape-layer]') !== cellEl) return
        if (e.key === 'Escape' && !isEscapeForControl(e)) return
        e.preventDefault()
        moveCellCursor(ownerId)
        tableRef.current.focus(NO_SCROLL)
        return
      }
    }
    // 只接這幾個鍵;其他的(Cmd/Ctrl+A)往下走,跟沒有格游標時一樣
    if (spreadsheetMode && !targetIsEmbeddedControl && selectedCellId != null && editingCellId == null
      && (arrow || ['Enter', 'F2', 'Escape'].includes(e.key))) {
      const [curRowId, curColId] = splitCellId(selectedCellId)
      const [allRows, allCols] = cursorGrid(table)
      if (!allRows.includes(curRowId) || !allCols.includes(curColId)) return
      // Shift+方向鍵 = 從格游標(起點)往那個方向擴大 / 縮小區間(2026-09-29,待辦總帳 N46;WCAG 2.1.1:
      // Shift+點擊做得到的,鍵盤也要做得到)。起點不動(selectedCellId / rangeAnchor 留在原格,藍框留在起點,
      // 同 Shift+點擊的 canonical,見 onSpreadsheetCellClick),動的是終點 rangeFocus;第二下起從上一次的終點繼續。
      // 一手:AG Grid "Focusing a cell and then holding down ⇧ Shift and using the arrow keys will create a range
      // starting from the focused cell."(https://www.ag-grid.com/javascript-data-grid/cell-selection/);
      // MUI X "Use the arrow keys to focus on a cell, then hold Shift and navigate to another cell"
      //(https://mui.com/x/react-data-grid/cell-selection/)。2026-09-29 前方向鍵一律重設起點,Shift 被忽略。
      if (arrow) {
        const [fromRowId, fromColId] = splitCellId((e.shiftKey ? rangeFocus : null) ?? selectedCellId)
        const fromRowIdx = allRows.indexOf(fromRowId), fromColIdx = allCols.indexOf(fromColId)
        if (fromRowIdx < 0 || fromColIdx < 0) return
        const toRowId = allRows[fromRowIdx + arrow[0]], toColId = allCols[fromColIdx + arrow[1]]
        if (toRowId === undefined || toColId === undefined) return // 已經在邊上
        e.preventDefault()
        const toCellId = `${toRowId}:${toColId}`
        if (!e.shiftKey) moveCellCursor(toCellId) // 捲進畫面由格游標那個 layout effect 做
        else {
          setRangeFocus(toCellId)
          // 格游標沒動,那個 effect 不會跑 → 終點自己捲進畫面。只有按鍵捲:Shift+點的那一格本來就在指標底下。
          // AG Grid 37.0.0 也是擴完範圍就把終點捲進畫面(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/cell/cellKeyboardListenerFeature.ts#L77-L94)
          scrollCellIntoView(toCellId, fromRowIdx + arrow[0], arrow)
        }
        return
      }
      if (e.key !== 'Escape') {
        const row = table.getRowModel().rowsById[curRowId]
        const meta = columnMetaOf(table, curColId)
        // 格裡裝的是控件(連結格 = 連結 + 鉛筆、開關格 = 勾選框):Enter / F2 把焦點放到格裡第一個控件(2026-10-13,待辦總帳 Q3c;
        // APG(https://www.w3.org/WAI/ARIA/apg/patterns/grid/)"If the cell contains one or more widgets, places focus on the first widget.",owner keyboard-model-canonical.md
        // 「F2 恆為進到格裡的控件」)。之後 Tab 到鉛筆、F2 / Esc 回格導覽(上方「格內模式 → 格導覽」);Space 由控件自己處理
        // (勾選框原生切換)—— 焦點在格上時 Space 沒有規定,不加。修前這裡把這兩種格整個排除,按了沒反應。
        // 「值裡有開啟目標」的格(網址 / 可開啟的文字欄,lib/navigate-valued.ts)格裡沒有控件時(title 沒有 onRowOpen 或沒有字 = 一般文字格)
        // 照其他可編輯格進編輯;url 沒有控件時本來就不能編輯(可編輯的網址格一定有鉛筆),也不會進。
        // 唯讀格看格裡實際有沒有控件(展開箭頭、字前的按鈕也算);那一列沒掛上就看不到 → 問值開不開得了、第一欄有沒有展開箭頭。都沒有 = 不動、不捲
        const cursorCell = ownCell(tableRef.current, selectedCellId)
        const holdsWidget = meta?.type === 'boolean' || isNavigateValuedType(meta?.type)
        if (!(isCellEditable(meta, row.original) ? meta?.type : holdsWidget && (cursorCell ? cursorCell.querySelector(CELL_WIDGET_SELECTOR)
          : cellHasOpenTarget(meta?.type, row.getValue(curColId), meta, row.original) || (!allCols.indexOf(curColId) && row.getCanExpand())))) return
        e.preventDefault()
        // 裝控件的格交給 focusCell 的逐幀等:列掛上了才看得到格裡有什麼
        if (holdsWidget) setCellFocusRequest({ cellId: selectedCellId, rowIndex: cursorRowIndex!, enter: () => enterCellEdit(curRowId, curColId) })
        else {
          // 起點可能已經在畫面外(範圍擴遠了、自己捲走了):先捲回來再進,疊在格子上面的編輯器不會自己捲
          scrollCellIntoView(selectedCellId, cursorRowIndex!)
          enterCellEdit(curRowId, curColId)
        }
        return
      }
      // 只剩 Escape
      // 格游標是焦點所在控件自己的一層(表格根 data-escape-layer="self"):放在 Dialog 裡第一下 Esc 只清游標、不關對話框;
      // 這一下已被 Radix 用來關掉別的浮層、或被拖曳取消獨占 → 不動(lib/overlay-escape.ts;keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」)
      if (!isEscapeForControl(e)) return
      e.preventDefault()
      moveCellCursor(null)
      return
    }
    // ── Row selection mode keyboard handler(下方既有)──
    if (!enabled) return
    // 2026-07-09 fix(圖一 Ctrl+A bug):焦點在可編輯輸入元素(cell edit / inline edit / 搜尋框)時,
    // 鍵盤(Cmd/Ctrl+A 全選、Esc)應交給該元素(全選 cell 文字 / 取消編輯),**不**攔成 row selection。
    // 編輯格內 Ctrl+A = 選格內文字,非選全表列。
    if (
      editingCellId != null ||
      spreadsheetKbTarget?.matches('input, textarea, select') || spreadsheetKbTarget?.isContentEditable
    ) return
    // Cmd/Ctrl+A:選全可見(扣 disabled)。跟表頭全選勾選框同一個動作:
    // 單選、或多選但產品收掉全選(showSelectAll={false},BL-408)時不攔,交還瀏覽器。大寫鎖定開著時送來的是「A」
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'a' && selectAllEnabled) {
      e.preventDefault()
      setSelection(prev => applySelectIds(prev, selectableVisibleIds, true))
      return
    }
    // Esc:clear selection(列選取是焦點所在控件自己的一層,同上方格游標那條)
    if (e.key === 'Escape' && hasAnySelection) {
      if (!isEscapeForControl(e)) return
      e.preventDefault()
      setSelection({ mode: 'include', ids: [] })
      anchorRowIdRef.current = null
    }
  }

  // 欄寬把手的三個回呼:一欄的把手與一組的把手共用(`sizes` 把新的寬換成要寫回的欄寬;一組 = 底下每一欄)
  const columnResizeWires = (sizes: (next: number) => Record<string, number>) => ({
    onValueChange: (next: number) => {
      liveColumnResizeRef.current = true
      if (pointerResizingRef.current && !holdingSizingRef.current) {
        // 當場讀(不寫成 updater):updater 等到下一次 render 才跑,那時讀到的已經是這一步的新寬
        setHeldColumnSizing(holdingSizingRef.current = table.store.state.columnSizing)
      }
      table.setColumnSizing((prev) => ({ ...prev, ...sizes(next) }))
    },
    onValueCommit: () => { liveColumnResizeRef.current = false },
    // 只點一下(或拖回原點)不 commit(resize-handle.spec.md API 段,2026-10-14):拖拉結束一律解除「拖拉中」標記,
    // 否則下方 effect 會一直以為還在拖、之後「自動調整寬度」選單的寬度變化永遠不回報
    onDraggingChange: (dragging: boolean) => {
      pointerResizingRef.current = dragging
      if (dragging) return
      const before = holdingSizingRef.current
      // 沒有 commit 就結束(按 Esc、拖回原點):整份還原,不然那一欄多記一個寬,下方 effect 會通知一次
      if (before && liveColumnResizeRef.current) table.setColumnSizing(before)
      liveColumnResizeRef.current = false
      holdingSizingRef.current = null
      setHeldColumnSizing(null)
    },
  })

  // ── Header cell ──
  // code-quality-allow: long-function — header render 含 selection tri-state / sort indicator / column dropdown / pinned / divider 五邏輯,拆 sub-fn 會切散 column type-aware rendering coherence
  const headerCellEl = (header: ReturnType<typeof table.getHeaderGroups>[number]['headers'][number], showDivider: boolean) => {
    // L2 selection:__select__ 欄自訂 render(tri-state header checkbox)
    if (enabled && header.column.id === SELECT_COL_ID) {
      // 沒有全選(單選,或多選但 showSelectAll={false},BL-408)→ 跟「可選的列為 0」一樣停用:不畫勾選框、點了不動
      const isHeaderDisabled = selectableVisibleIds.length === 0 || !selectAllEnabled
      const headerCheckbox = selectAllEnabled && (
        <Checkbox
          size={size === 'lg' ? 'lg' : 'md'}
          checked={headerCheckedState}
          onCheckedChange={() => toggleHeaderCheckbox()}
          aria-label={tableLabels.selectAllVisibleRows}
          disabled={isHeaderDisabled}
        />
      )
      return (
        <div
          key={header.id}
          role="columnheader"
          // 整格可點，同列身選取格（理由與 2026-09-24 那次錯誤拿掉的完整經過見列身那段長註解）。
          // 同族兩處永遠一起改（M10）：只改一邊就是「另一條不變」那種沒掃完的訊號。
          // 欄間線:與列身選取格同步(見那邊的長註解)。表頭的通用分隔線機制在泛用分支裡,
          // 這個分支 early-return 碰不到,所以直接套表頭短線 `dtHeaderColDivider`(不是列身的 `dtCellGrid`,那一條是整格高)。
          data-dt-last-col={showDivider ? undefined : ''}
          // 不加 self-stretch:其他表頭格是內容高、由列的 align-items:center 置中(實測 38 in 40),
          // 加了會變 39、跟隔壁差 1px。**必須帶 fieldDisplayTextClass(size)**:表頭欄間線的內縮量
          // 由 `--table-cell-py` 給,而那個 calc 含 `1lh` —— 不帶字級 class 會繼承到根字級(16/24),
          // 算出 7 而不是隔壁的 8.5,線就跟隔壁不等長(2026-09-24 實測翻案)。
          className={cn('flex items-center justify-center shrink-0 select-none', headerAlign, fieldDisplayTextClass(size), 'dtHeaderColDivider', !isHeaderDisabled && 'cursor-pointer')}
          style={{ ...columnSizeStyle(header.column, enableColumnResize, resolvedWidths), ...cellPadding }}
          // 點在全選框本身 = 它自己切換(onCheckedChange),格子略過、不再切一次;兩者都不擋冒泡(BL-214,同選取格 SELECT_CELL_OWN_CLICK)
          onClick={isHeaderDisabled ? undefined : (e) => { if (!pressLandedOnInner(e, SELECT_CELL_OWN_CLICK)) toggleHeaderCheckbox() }}
        >
          {headerWraps ? <ItemPrefix>{headerCheckbox}</ItemPrefix> : headerCheckbox}
        </div>
      )
    }
    // **表頭不讀 `meta.align`**(2026-09-04 user 拍板:「header 的規格就是要一致,只有內容會置右」):
    // 對齊只作用在儲存格內容,表頭一律靠左,所以這裡刻意不算 `align` —— 留著一個沒人用的變數
    // 會讓下一個人以為表頭還吃對齊。儲存格那側仍照常讀(見 `renderBodyRows` 的 cell 分支)。
    // Sort UI(Phase A.1):header cell 兩區結構
    //   左區(label + indicator slot):點擊 / Enter / Space → 排序(兩態:已排序的欄只在升冪 ↔ 降冪之間切,點不回沒排序;lib/sort-cycle.ts)
    //   右區:⌄ 欄位選單(排序 / 篩選 / 隱藏 / 自動調整寬度;滑過或鍵盤焦點才展開,一直在 Tab 順序裡)
    // Indicator inline collapse:已套才顯;未套不顯(任何混雜組合不推)
    const canSort = header.column.getCanSort()
    // 逐欄關掉(`meta.resizable: false` / `enableResizing: false`)→ 沒有把手,⌄ 選單也沒有「自動調整寬度」(同一個判定)
    const isResizable = enableColumnResize && !isSystemColumn(header.column.id) && columnAllowsResize(header.column.columnDef)
    const sortDir = header.column.getIsSorted() // false | 'asc' | 'desc'
    // 多重排序(≥2 欄)時每個被排序的欄顯示「箭頭 + 順位數字」(2026-11-03;user 2026-10-30 規格,data-table.spec.md「Multi-sort header」列)。
    // 2026-05-04 的 K7 在多重排序時把箭頭與「取消排序」藏起來,理由是「沒有順位編號的箭頭是片段資訊」—— 有了順位數字,箭頭恢復;
    // ⌄ 選單的「取消排序」在多重排序時也顯示,按了只拿掉這一欄、後面順位往前補(lib/sort-cycle.ts `columnMenuShowsCancelSort` / `nextSorting` 的 `remove`)。
    // 只有一欄排序時不顯示數字(`sortPriorityLabel` 回 null);0 欄自然不顯示(canSort && sortDir 短路)。
    const sortingState = table.store.state.sorting ?? []
    const priorityLabel = canSort && sortDir && sortPriorityLabel(sortingState, header.column.id)
    const priorityDescription = canSort && sortDir && sortPriorityDescription(sortingState, header.column.id, tableLabels)
    const priorityDescriptionId = priorityDescription ? `${columnHeaderDomId(headerIdBase, header.column.id)}-sort-priority` : undefined
    const SortIcon = sortDir === 'asc' ? ArrowUp : ArrowDown // 未套不渲染;套用後二擇一
    // 點擊 / Enter / Space 與 Shift+點擊 / Shift+Enter / Shift+Space 同一支;Shift 只在「這張表允許、這一欄也允許多重排序」時算數,
    // 且只對**沒排序的欄**有差別(加到最後 vs 取代全部);已排序的欄兩者都只翻方向。判定在 lib/sort-cycle.ts `nextSorting`
    const activateSort = (shiftKey: boolean) => {
      const additive = shiftKey && enableMultiSort && header.column.getCanMultiSort()
      applyHeaderSorting(header.column.id, { kind: 'activate', additive })
    }
    // ⌄ 欄位選單的項目:一份清單(lib/column-menu.ts `columnMenuGroups`),觸發鈕畫不畫、選單畫哪幾項、分隔線畫在哪都讀它。
    // 一組都沒有(例:關掉欄位隱藏的不可排序欄)→ 不畫 ⌄,連外層與展開時的 8px 都不畫;分隔線只在兩組之間(2026-11-27,workspace H42)。
    const columnMenu = columnMenuGroups(canSort ? columnMenuSortItems(sortingState, header.column.id) : [], {
      // `enableColumnMenu={false}` = 整張表關掉選單 → 清單恆空、每一欄都不畫 ⌄(排序區不受影響)
      enabled: enableColumnMenu,
      canFilter: Boolean(onColumnFilterTrigger) && columnAllowsFilter(header.column.columnDef) && canStartColumnFilter(header.column.columnDef.meta),
      canHide: header.column.getCanHide(),
      // 2026-05-06 v11:Auto-fit 放 more menu(不綁 double-click,避免跟 click-to-sort 衝突);System columns 永遠 fixed 不顯此 item。
      canAutoFit: isResizable,
    })
    // 「自動調整寬度」:scan column body cells max scrollWidth + cellPadding → reset column.size。
    const autoFitColumnWidth = () => {
      // 查詢限定在本表格內:同一頁若有兩個 DataTable 而欄位 id 相同(例如都叫 `name`),
      // 掃全文件會讓這一欄的寬度被另一張表的內容決定。旁邊的 collision detection
      // 早就因為同樣理由改用 tableRef,這裡補上(2026-09-03 稽核抓到)。
      const host = tableRef.current
      if (!host) return
      // **量 cell 本身,不是 `firstElementChild`**:樹狀列 cell 的第一個子元素是
      // 縮排/chevron 前綴 span(w-4 + mr-2 = 24px),量它會讓欄寬塌到下限、名稱被截斷。
      // **header 也要量**(v33 `skipHeaderOnAutoSize` 預設 false):標題比所有 cell 都長
      // 很常見(數字欄配「上次更新時間」這種標題),不量的話 auto-fit 後反而看不到欄位名。
      const targets = ownAll(host, `:is([role="cell"],[role="gridcell"],[role="columnheader"])[data-column-id="${header.column.id}"]`)
      // 量測上限取 center body 的可視內容寬:一欄不該 auto-fit 到比看得見的表格還寬。
      const natural = measureNaturalWidth(
        targets,
        host,
        // 中間可視寬(捲動盒現在包著三區,它的 clientWidth 含左右釘選;BL-011 第 2 步)。讀 ref 不讀 state:這段在快取的表頭列閉包裡(見 centerBodyWidthRef)
        centerBodyWidthRef.current || host.clientWidth,
      )
      const meta = header.column.columnDef.meta as
        | { minWidth?: number; maxWidth?: number }
        | undefined
      // 下限讀**公開契約** `meta.minWidth`(不是 TanStack 的 `columnDef.minSize` ——
      // 它永遠被 defaultColumnSizing 填成 20,`??` 不會 fall back);上限同理只認 meta。
      const lo = meta?.minWidth ?? MIN_COLUMN_WIDTH
      const next = Math.min(Math.max(lo, Math.ceil(natural) + AUTO_FIT_BUFFER), meta?.maxWidth ?? Infinity)
      header.column.resetSize()
      table.setColumnSizing(prev => ({ ...prev, [header.column.id]: next }))
    }
    // 選單每一項做什麼。排序三項的結果都經 lib/sort-cycle.ts `nextSorting`(與表頭點擊同一支):
    // 升冪 / 降冪只列這一欄目前不是的那個方向(`columnMenuShowsSortDirection`;選了沒變化的不列,多重排序也看這一欄自己;
    // user 2026-11-10 PR #172 留言 + AG Grid / MUI X 同做法,出處在該函式)→ 已排序的欄只剩相反方向一項,點了只翻這一欄;
    // 沒排序的欄兩項都列,點了取代全部(同一般點擊)。
    // 取消排序 = 這一欄在排序裡就出現(`columnMenuShowsCancelSort`),按了只拿掉這一欄、後面順位往前補(user 2026-11-11 R16 定案)。
    const runColumnMenuItem = (item: ColumnMenuItem) => {
      switch (item) {
        case 'sortAscending': return applyHeaderSorting(header.column.id, { kind: 'set', direction: 'asc' })
        case 'sortDescending': return applyHeaderSorting(header.column.id, { kind: 'set', direction: 'desc' })
        case 'cancelSort': return applyHeaderSorting(header.column.id, { kind: 'remove' })
        case 'filterByColumn': return onColumnFilterTrigger?.(header.column.id)
        case 'hideColumn': return header.column.toggleVisibility(false)
        case 'autoFitColumnWidth': return autoFitColumnWidth()
      }
    }
    // 會換行的欄名:⌄ 照格子的規則浮在字上、不讓位(掛格子的 group 與 hoverGroup)—— 讓位會重新折行,標頭變高、整張表往下跳。
    // 已排序時箭頭在第一行最後,替 ⌄ 留它自己那一格(24 + 8),才不會蓋住箭頭;出現前後一樣寬,照樣不重新折行
    const headerWrap = header.column.columnDef.meta?.headerWrap
    const menuRoom = headerWrap && sortDir && columnMenu.length > 0
    const HeaderTitle = headerWrap ? 'span' : TruncatedText
    return (
      <div
        key={header.id}
        role="columnheader"
        // 欄寬把手的 `aria-controls` 指向這裡(見下方 ResizeHandle)
        id={columnHeaderDomId(headerIdBase, header.column.id)}
        // `data-column-id` 不在這裡寫:唯一的呼叫點 `DraggableHeaderCell`(見下方 renderHeaderRow)
        // 的 `cloneElement` 已經**無條件**注入它(不在 disabled 三元運算內),不論有沒有啟用欄位拖曳。
        // 2026-09-04 稽核抓到我先前在這裡重複寫了一次(值相同、行為零差異,但屬多餘),已移除。
        aria-sort={sortDir ? `${sortDir}ending` : 'none'}
        // 分組時欄名前面帶群組名(dataTableColumnGroup 寫進 meta.headerName):兩組都有「目標」時,只念畫面上的字分不出是哪一個
        aria-label={header.column.parent && columnAccessibleName(header.column)}
        className={cn(
          // **Inline action canonical**(2026-05-05 v2):header 用 `flex items-center`,排序區 ↔ ⌄ 的 8px
          // (inline-action.spec.md SSOT `gap-2`)寫在這一層;⌄ 收起時由 ItemSuffix 自己抵掉(2026-12-03 BL-221,見下方 ⌄ 註解),
          // more action 為 inline shrink-0 sibling 而非
          // absolute → hover 顯時佔位 → label 自動讓出空間給 sort + more,**不再重疊**
          // (user 圖示質疑)。
          // cell padding 12px 由外層 cellPadding style 提供 → more 距 cell 右邊 = 12px。
          // header 字級也隨 size(原寫死 text-body → lg 表格 header 字偏小,跟 body 不一致)。
          // 對齊 cell wrapper + Field family size→font SSOT。色弱化由 text-fg-secondary 維持。
          // 不再 `overflow-hidden`(2026-09-10,AD63):它會把欄寬把手跨到鄰格上的外側 3px 裁掉 → 把手只剩自己這側 4px 可點
          // (main 也如此,resize-handle.spec.md 寫的是「跨 boundary 抓得到」)。缺陷 E 的「hover ⌄ 選單撐大釘選面板 max-content」
          // 修正靠的是 columnSizeStyle 給的 inline width / minWidth / maxWidth 固定寬,不是裁切;下面的 `min-w-0` 只是保險
          // (inline minWidth 一定蓋過它)。label 截斷由 TruncatedText 自管。閘:pinned-resize R3。
          'group group/column-header relative flex items-center gap-2 text-fg-secondary font-normal shrink-0 min-w-0 select-none', headerAlign, headerWrap && 'group/cell',
          fieldDisplayTextClass(size),
          // **表頭一律靠左,不跟著欄位的 align 走**(2026-09-04 user 拍板:「header 的規格就是要一致,
          // 只有內容會置右」)。表頭是結構標籤,一整列標題對齊同一條左緣才掃得順;數值右對齊的目的是
          // 讓小數點與位數在**資料之間**縱向比較,標題不是資料、不參與那個比較。
          // 先前 2026-09-03 我把表頭一起推到右邊並寫進規格,是**未經拍板的擅自改動**,此處撤回。
        )}
        style={{ ...columnSizeStyle(header.column, enableColumnResize, resolvedWidths), ...cellPadding }}
      >
        {/* 左區:label + sort indicator(整區點擊:沒排序的欄 → 只剩這一欄、升冪;已排序的欄 → 只翻這一欄的方向,其他欄不動;
            Shift+點擊沒排序的欄 → 加到多重排序最後,enableMultiSort 啟用時。取消只走 ⌄ 選單「取消排序」或排序面板) */}
        <div
          // 標題放不下時的全文提示畫在 body、照元件樹冒上來:點它不算點標題(lib/pointer-press.ts pressLandedInDom)
          onClick={canSort ? (e) => { if (pressLandedInDom(e) && !columnDragRelease.isRelease(e)) activateSort(e.shiftKey) } : undefined}
          {...(canSort && {
            role: 'button',
            tabIndex: 0,
            // Shift+點擊之後不畫焦點框(3f G-16;理由在 `lib/pointer-focus-guard.ts` 檔頭)
            onPointerDown: (e: React.PointerEvent<HTMLElement>) => { columnDragRelease.pressed(); pointerFocusGuard.onPointerDown(e) },
            onFocus: pointerFocusGuard.onFocus,
            onBlur: pointerFocusGuard.onBlur,
            // 鍵盤等價(WCAG 2.1.1「Shift+點擊做得到的,鍵盤也要做得到」;data-table.spec.md 鍵盤段):Enter / Space = 點擊、Shift+Enter / Shift+Space = Shift+點擊。
            // AG Grid v33 表頭同一個鍵(headerCellCtrl.ts onEnterKeyDown:`progressSort(column, e.shiftKey)`)。
            onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { pointerFocusGuard.onKeyDown(e); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activateSort(e.shiftKey) } },
          })}
          // 多重排序時讀屏的順位(「排序順位 2」);畫面上的數字 aria-hidden —— 不然排序區的名字會變成「標題2」
          aria-describedby={priorityDescriptionId}
          className={cn(
            // 焦點框 = 全域 `:focus-visible` 外描邊(往外,理由見下方 `canSort && 'rounded-md'` 那段 2026-09-10 註解);這裡不能留 outline-none ——
            // 那會把這個 tab stop 的框整個吃掉(H2a 同款)。2026-10-21 前這句寫「由 canSort 那行的 focus-ring-inset 負責」,與下方「改回往外」矛盾(r1b DT-02)。
            // label ↔ 排序指示 8px(`gap-2`)= 緊跟在字後面的元素與字的全 DS 間距(tabs.spec.md「單個 Trigger 內部」label ─gap-2─ suffix、
            // button.spec.md icon ↔ label 實際 8px、row-suffix.spec.md「列的右端後綴與內容的最小距離」的「不變」一條 —— 推到列最右端的後綴才讀列的右內距);2026-11-12 前是 4px(`gap-1`),
            // 那是 2026-05-22 搬遷時帶進來的值,沒有規格或決策依據(SSOT = data-table.spec.md「Multi-sort header」列)。
            'flex items-center min-w-0 flex-1 gap-2', headerWraps && 'items-start self-stretch', // 標頭因為別欄換行而變高時,排序區跟著長:欄名下面也按得到
            // 這一層**不再跟著欄位 align 走**(見外層說明):表頭一律靠左。
            // 排序點擊區維持 `flex-1` 撐滿,點擊範圍不縮水。
            // hover 字色瞬間切換,不寫 transition-colors(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色,待辦總帳 L9 / N4(3))。
            canSort && 'cursor-pointer hover:text-foreground',
            // 巢狀 hover(2026-09-25,user 選「卡片保留、按鈕再亮一層」;SSOT = data-table.spec.md「八、Row 狀態」巢狀 hover 條):
            // 指標在本欄 ⌄ 欄位選單上時,排序區保留上一行的 hover 字色(排序箭頭繼承此字色,一起保留),⌄ 再亮自己那層。
            // ⌄ 是排序區的**同層兄弟**(排序區是 role=button,不能再包按鈕),指標在兄弟上時排序區不算 :hover。
            // 只認 `[data-col-menu]`,不寫泛用的 `~ *:hover`:欄寬把手也是後面的兄弟,指到它時排序區不該亮(2026-09-25 實測)。
            // `:where()` 讓特異性維持 (0,1,0);不加媒體條件,與上一行 `hover:` 同一條件(所有裝置都生效,styles/base.css `@custom-variant hover`,BL-006)。
            // 值與 `hover:` 同一個,改一邊必須同步改另一邊。
            canSort && '[&:where(:has(~[data-col-menu]:hover))]:text-foreground',
            // 2026-07-04:當時與 md 同值的 rounded-sm → rounded-md(一般元件 = md 4px,radius.spec.md「四檔」)
            // 2026-09-10:焦點框改回往外(= 不寫)。原本的內描邊是 2026-07-14 憑「對齊本檔其他站點」加的,沒有量過。
            // 實測(column-resize / AppShell 兩個 story、五個欄位):上 9 / 下 10 / 左 9–12 / 右 7(右邊那 7px 是排序箭頭),
            // 四周最小 7px ≥ 4 → 依 focus-canonical「問題二」預設往外。水平捲動時把表頭捲到一半不算「設計上貼邊」(v3 判準)。
            canSort && 'rounded-md',
            headerWrap && !menuRoom && 'hover-reveal-overlay-content',
          )}
          // 排序中又能換行:箭頭一直都在,右邊固定讓出 ⌄ 的位置(24 + 間距 8),字不會被它蓋住
          style={menuRoom ? { marginRight: 32 } : undefined}
        >
          <HeaderTitle className={cn('min-w-0', headerWrap && 'break-words')}>{flexRender(header.column.columnDef.header, header.getContext())}</HeaderTitle>
          {canSort && sortDir && (
            // 排序指示 = 箭頭 + (多重排序時)順位數字,一個單位、同進同出,佔原本單一箭頭的位置(label 之後、gap-2 = 8px);
            // 寬高由「箭頭 + 數字」決定(2026-11-03;user 2026-10-30 規格,data-table.spec.md「Multi-sort header」列)。
            // 箭頭 ↔ 數字 2px(`gap-0.5`)= user 2026-10-30 視覺偏好(「不用給我看2px和4px的差異,我自己早就看過了,我認為視覺上2px比較好看,主要是不確定合理性」)
            // + AI 合理性查證(data-table.spec.md 同一列):元件內間距由該列自管;2px 比 label ↔ 指示的 8px(gap-2)更近,數字跟著箭頭成組、不跟 label 成組 ——
            // 依 tokens/layoutSpace/layoutSpace.spec.md 規則 3「gap 只看親疏不看 role」的親疏原理(Gestalt proximity)類推(同範疇的間距該規則交給元件 spec 自管)。
            <SortSlot data-sort-indicator="" className="inline-flex items-center gap-0.5 shrink-0">
              {/* 2026-05-18 改 per user 拍板:DataTable sort 跟 row size 變(轉述)+「做完」approval:
                  原固定 14 違反 uiSize.spec.md Icon Tier(sm/md→16, lg→20)。改 ICON_SIZE[size] 隨 DataTable size prop 變。
                  顏色不釘死(2026-08-18 user 拍板:與 label 同色連動(轉述)):繼承點擊區文字色 —
                  靜止 fg-secondary、hover 隨父層 hover:text-foreground 與 label 同升。禁 fg-muted
                  (muted 家 = 永遠在場的裝飾/affordance 標記;排序箭頭 = 套用後才出現的狀態資訊)、
                  禁 primary。SSOT → data-table.spec.md「Header cell internal」表 sort arrow 顏色列。 */}
              <SortIcon size={ICON_SIZE[size]} aria-hidden className="shrink-0" />
              {/* 順位數字:字級 / 行高 / 字重繼承表頭字(fieldDisplayTextClass(size),與 label 同一個),顏色繼承點擊區 = 與箭頭同一個 currentColor;
                  1–9 照寫、第 10 個以後「9+」(lib/sort-cycle.ts sortPriorityLabel)。aria-hidden:讀屏的順位走上面的 aria-describedby。 */}
              {priorityLabel && <span data-sort-priority="" aria-hidden className="shrink-0">{priorityLabel}</span>}
            </SortSlot>
          )}
          {/* `hidden` 而不是 sr-only:sr-only 的字會算進排序區(role=button)的名字;被 aria-describedby 直接指到的 hidden 節點仍算描述
              (accname 1.2 §4.3.2 step 2A「not directly referenced by aria-labelledby or aria-describedby」)。 */}
          {priorityDescription && <span id={priorityDescriptionId} hidden>{priorityDescription}</span>}
        </div>
        {/* 右區:⌄ menu(滑過整格 / 格裡有鍵盤焦點 / 選單開著才顯;**不顯示時不佔位**)
            **Layout canonical**(2026-05-06 v3 user explicit rule):不顯示時不佔位,label 取得整個 header width;顯示時 label 截斷讓位。
            2026-12-03 起整個 DS 的「滑過才出現的列尾後綴」同一條規則、同一份實作(BL-221):這裡改用 `ItemSuffix hoverReveal hoverGroup="column-header"`,
            規則與一手對照在 `../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」。
            對照:不佔 = MUI X 表頭選單鈕 `width: 0`、滑過 / 焦點 / 選單開著 `width: 'auto'`
            (https://github.com/mui/mui-x/blob/5f6a93fde7954fe1105cb36598e5828d0d97056f/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L546-L557);
            預留 = AG Grid 舊版表頭選單鈕只切透明度
            (https://github.com/ag-grid/ag-grid/blob/873c67c04ac78c746e62696460a1e13816bb03e6/packages/ag-grid-community/src/theming/core/css/_header.css#L157-L165)、
            Material(MDC Web)表頭排序鈕只切透明度
            (https://github.com/material-components/material-components-web/blob/6ceadb81df508ac08ab007c52c4d3dc1d811cc15/packages/mdc-data-table/_data-table-header-cell-checkbox-sorting.scss#L82-L92)——
            業界兩派都有,DS 照 user 規則選不佔。
            **收起 = 寬 0 + 透明 + 裁掉,不是 display:none**(2026-10-28,待辦總帳 R1b-DT1):2026-10-21 實測 display 揭示 + `:focus-visible`,
              Tab 從排序區移到 ⌄ 的那一下群組裡一時沒有 :focus-visible → ⌄ 變 display:none → 焦點掉到 <body>。寬 0 的節點一直可聚焦,Tab 到就展開。
              鍵盤條件排除 `[data-pointer-focus]`(3f G-16),不用 focus-within(r1b DT-06;理由住 item-anatomy.tsx `SUFFIX_HOVER_REVEAL_BY_GROUP` JSDoc)。
            排序區 ↔ ⌄ 的 8px = 本格的 `gap-2`,收起時 ItemSuffix 以負 margin 抵掉(寬 0 的節點仍會吃到 flex gap)。
            ItemInlineActionButton asChild-compatible,size="md" 因 header 不在 RowSizeProvider。 */}
        {/* `data-col-menu`:讓左側排序區用 `:has(~[data-col-menu]:hover)` 認出「指標在本欄 ⌄ 上」,保留自己的 hover 字色(巢狀 hover,見排序區 className 註解)。
            選單沒有任何項目(`columnMenu` 是空的)→ 整個外層不畫:沒有 ⌄,滑過 / 聚焦時也不給下面那 8px(2026-11-27,workspace H42;修前一律畫,點開是空選單)。
            沒有滑過能力的裝置(觸控)不另外處理,跟桌機同一套 —— user 2026-09-26 對「手機上滑過才出現的按鈕」已決「先維持」、不客製
            (governance/planning/2026-09-25-interaction-and-hover-remediation.md 的 L11 那一列,含原話)。2026-11-12 AI 曾在這裡加過
            「不能滑過的裝置 ⌄ 恆顯示」(c78b35e1),做的正是當時沒被選的選項,2026-11-14 收回。2026-12-04 起(BL-006)觸控點一下表頭也露出 ⌄,跟桌機同一套。 */}
        {columnMenu.length > 0 && <ItemSuffix data-col-menu="" hoverReveal hoverGroup={headerWrap ? 'cell' : 'column-header'}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <ItemInlineActionButton
                icon={ChevronDown}
                size="md"
                aria-label={tableLabels.columnMenu(columnAccessibleName(header.column))}
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {/* 項目與分組來自 `columnMenu`(上方 columnMenuGroups):組與組之間才畫分隔線(dropdown-menu.spec.md「Item 類型」Separator =
                  劃分邏輯群組),只有一組時不畫 —— 修前分隔線固定畫在排序項後面,關掉隱藏後底部多一條沒有下文的線。字一律經 tableLabels。 */}
              {columnMenu.map((group, groupIndex) => (
                <React.Fragment key={group[0]}>
                  {groupIndex > 0 && <DropdownMenuSeparator />}
                  {group.map((item) => (
                    <DropdownMenuItem key={item} startIcon={COLUMN_MENU_ICONS[item]} onClick={() => runColumnMenuItem(item)}>{tableLabels[item]}</DropdownMenuItem>
                  ))}
                </React.Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </ItemSuffix>}
        {/* Header divider + resize handle(2026-05-06 v11,**2026-05-10 H2+H3 重構**):
            - **2026-05-10 split**(per user 抓:pinned 欄位右邊分隔線無法 resize(轉述)):
              `showDivider` 只 gate **idle 的 1px line**(panel boundary col 的 idle 線由凍結邊界線
              `dtPanelBoundaryRight/Left::after` 接,不重複;hover / 拖拉的狀態色仍由 ResizeHandle 畫在同一像素,
              2026-09-10 修「釘選欄 resize 分隔線不變藍」);**resize hot zone** 改 gate by `isResizable` 獨立,
              panel boundary col 仍可拖 resize。
            - **2026-05-10 H3**:per-column `meta.resizable === false` opt-out — consumer 可標
              「此 col 寬度由內容決定不允許 resize」(對齊 AG Grid `colDef.resizable` /
              Material X-DataGrid 同 API)。System cols(__select__ / __drag__ / __actions__
              row-actions)自動 false(永遠固定寬)。
            - 視覺:1px line `bg-divider` 在 showDivider 時 paint
            - Hot zone:absolute 7px 兩側,讓 mouse 容易 hit(在 isResizable 時 render)
            - Hover/Active:「bg-border-hover」 / `bg-primary`(hot zone 內 1px line 變色)
            - role="separator" + aria-orientation="vertical" 對齊 WAI-ARIA(isResizable 時)*/}
        {(() => {
          const colId = header.column.id
          const colMeta = header.column.columnDef.meta as
            | { minWidth?: number; maxWidth?: number }
            | undefined
          // 下限讀**公開契約** `meta.minWidth`(spec 六之二:「`minWidth` = 拖拉下限(default 80)」)。
          // **不可讀 `columnDef.minSize`**:TanStack v8 的 `defaultColumnSizing.minSize = 20` 會 merge
          // 進每一個 columnDef,所以 `columnDef.minSize ?? MIN_COLUMN_WIDTH` 永遠拿到 20,那個 `??`
          // 從來沒有 fall back 過 —— 使用者真的能把欄位拖到 20px(cell 左右 padding 合計就 24px,
          // 內容區變負值 = 整格空白),比 spec 寫的 80 與 AG Grid 的 36 都低
          // (2026-09-03 跨模型對照 v33 抓到;v33 是 `initMinAndMaxWidths` 把預設寫進 column 實例,
          //  之後每次 `setActualWidth` 都夾得到,預設一定生效)。
          // H2: 不論 showDivider,只要 isResizable 就 render 把手(panel boundary col 仍可拖)
          if (!showDivider && !isResizable) return null
          // 2026-09-02:欄寬把手 = patterns/resize-handle 同一顆元件(視覺 / 拖拉 / 鍵盤 / ARIA 全由它擁有;
          // AgentPanel 面板寬同元件)。max 只取 consumer 的 meta.maxWidth(TanStack 的 maxSize 預設
          // MAX_SAFE_INTEGER,不可當上限輸出);無上限 = 不輸出 aria-valuemax、End 停用。
          return (
            <ResizeHandle
              direction="horizontal"
              position="end"
              value={Math.round(header.column.getSize())}
              min={colMeta?.minWidth ?? MIN_COLUMN_WIDTH}
              max={colMeta?.maxWidth}
              // 名稱帶欄名、aria-controls 指向自己那一欄的欄頭(2026-10-20 r1b 複核 D2:原本每顆都叫「調整欄寬」、沒有 aria-controls,
              // 讀屏器在一排把手之間分不出誰是誰 —— WCAG 2.4.6、APG Window Splitter(https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/);句型同 AppShell「調整 {title} 寬度」與「{欄名} 欄位選單」)
              ariaLabel={tableLabels.columnResizeHandle(columnAccessibleName(header.column))}
              ariaControls={columnHeaderDomId(headerIdBase, colId)}
              disabled={!isResizable}
              showLine={showDivider}
              lineInsetStart="var(--table-cell-py)"
              lineInsetEnd="var(--table-cell-py)"
              // 表頭格掛著 dnd-kit 欄位拖曳:按下把手的那一下不得冒泡上去,否則拉欄寬會變成拖欄位(resize-handle.spec.md API「isolatePointerDown」)
              isolatePointerDown
              {...columnResizeWires((next) => ({ [colId]: next }))}
            />
          )
        })()}
      </div>
    )
  }

  // ── Region helpers ──
  // hoist region id Sets 一次,避免 n_rows × n_regions 重建(virtual mode 1000+ rows 場景效益顯著)
  const regionIds = React.useMemo(() => new Map([leftCols, centerCols, rightCols].map((cols) => [cols, new Set(cols.map((c) => c.id))])), [leftCols, centerCols, rightCols])

  // 缺陷 M(2026-09-05):「本區最後一欄」的**唯一**判準。表頭 `showDivider = !isLastInRegion(...)`、
  // 列 `data-dt-last-col={isLastInRegion(...)}` 都吃這一份,兩邊不可能分岔(M17「SSOT 必可傳播」)。
  // 右釘選區帶 rowActions 時,最後一欄後面還接一格操作格,所以它**不是**本區最後一格、照畫線。
  const isLastInRegion = (index: number, count: number, isRight: boolean) =>
    index === count - 1 && !(isRight && hasRowActions)

  const getRegionHeaders = (cols: Column<DataTableFeatures, TData, unknown>[]) => {
    const ids = regionIds.get(cols)!
    // 欄名都在最下面一層(標頭分組時上面幾層是群組;沒有分組就只有這一層)
    return table.getHeaderGroups().slice(-1)[0]?.headers.filter(h => ids.has(h.id)) ?? []
  }

  const getRegionCells = (row: typeof rows[number], cols: Column<DataTableFeatures, TData, unknown>[]) => {
    const ids = regionIds.get(cols)!
    return row.getVisibleCells().filter(c => ids.has(c.column.id))
  }

  // 2026-05-06 v14.4 藍線落點指示(column reorder visual canonical)
  // 必須宣告在 renderHeaderRow 之前(closure 引用,避 minified bundler TDZ false-positive)
  // side 'inside' 只在樹狀搬移(onRowMove)出現:放進那一列底下(2026-12-04 BL-084)
  const [dropIndicator, setDropIndicator] = React.useState<{ id: string; side: DataTableRowMovePosition; type: 'row' | 'column' } | null>(null)
  // 2026-07-05 D3 perf fix:shallow-compare setter — drag 中每次 over 變更 handleDragOver 都
  // set 全新 object,即使 id/side/type 沒變也觸發整個 DataTableInner 重渲(全 visible rows +
  // cells + header)。值相同 → 回傳 prev reference 讓 React bail out(對齊檔內 invalidRef guard
  // pattern;`setDropIndicator(null)` 自帶 Object.is bail out 不需經此)。
  const setDropIndicatorIfChanged = React.useCallback(
    (next: { id: string; side: DataTableRowMovePosition; type: 'row' | 'column' } | null) => {
      setDropIndicator((prev) =>
        prev && next && prev.id === next.id && prev.side === next.side && prev.type === next.type ? prev : next,
      )
    },
    [],
  )

  // ── Render header row for a region ──
  const renderHeaderRowFresh = (cols: Column<DataTableFeatures, TData, unknown>[], isRight: boolean) => {
    const headers = getRegionHeaders(cols)
    // a11y(2026-04-25 axe aria-required-children):若 region 無 visible cells(只有
    // invisible rowActions placeholder 或 region 本身空),不設 role='row' — 改為純
    // layout div,避免 axe 抓到「row 無 cell/columnheader 子元素」violation。
    const hasVisibleChildren = headers.length > 0
    const rowRole = hasVisibleChildren ? 'row' : undefined
    // 底色**不畫在 row 上**,改畫在三個 header panel 上(見 HEADER_PANEL);下分隔線則掛在
    // 外層列群組 `.dtHeaderRowGroup::after`(data-table.css),panel 與 row 都不畫。
    // 原因:`--muted` 是半透明(light `oklch(0 0 0 / 4%)` / dark `oklch(1 0 0 / …)`),
    // panel 與 row 各畫一層會在重疊處疊成兩層 → 讓給捲軸的那條 strip(只有 panel)比欄位區
    // 淺一階,深色模式則反過來偏暗(2026-09-03 user 抓到)。只留一層,兩邊才會同色。
    // 下內距 = 線寬 `--table-row-divider-width`(data-table.css;跟列的下分隔線、表頭偽元素的高同一個值,2026-12-12 BL-447 前寫死 「pb-px」):
    // 分隔線改由偽元素畫(不佔盒模型)之後,若 row 不留這一條線寬,內容盒會從 39 變 40,`items-center` 的文字中心跟著下移 0.5px ——
    // body row 的線是含在自己 border-box 內的(39 看得到的區域 + 1 線),留同一條線寬才是同一條規則:表頭格在看得到的區域置中。
    // 整列仍是一行高(border-box)40,不影響對齊。
    // (**註解不可寫成 `return (` 之後的 JSX 註解** —— `tsc -b` 會過但 esbuild 會炸,
    //  見失敗記憶索引「JSX 註解放在根元素前」。)
    /** 表頭一列的高與對齊:一行高、格子置中;有標題可以換行的那一列(data-table-header.spec.md「標頭標題換行」)= 至少一行高、每一格撐滿、跟著最高的那一格長。
     *  換行那一種上下各讓半條線寬、底下再留線的那 1px:只有一行時,字跟不能換行的表頭同一個位置(那邊是 38 高的格子在 39 裡置中)。 */
    const headerRowProps = (wraps: boolean) => wraps
      ? { className: 'flex', style: { minHeight: 'var(--table-header-row)', paddingBlock: 'calc(var(--table-row-divider-width) / 2) calc(var(--table-row-divider-width) * 1.5)' } }
      : { className: cn('flex items-center pb-[var(--table-row-divider-width)]', { sm: 'h-[var(--table-row-sm)]', md: 'h-[var(--table-row-md)]', lg: 'h-[var(--table-row-lg)]' }[size]) }
    // 落點線:目標是一組時,標題與那一側最外面的欄名各畫一段(edge),線從上到下連著
    // 欄的落點只有前後(`columnDropSide`);`inside` 是列才有的
    const drop = dropIndicator?.type === 'column' ? (dropIndicator as { id: string; side: 'before' | 'after' }) : null
    const dropIds = drop && (groupUnits()?.edge(drop.id, drop.side) ?? [drop.id])
    const dropSideOf = (id: string) => (dropIds?.includes(id) ? drop!.side : null)
    const names = (
      <div role={rowRole} aria-rowindex={columnGroups && rowRole ? headerDepth : undefined} {...headerRowProps(headerWraps)}>
        {headers.map((h, i) => {
          // 缺陷 M(2026-09-04 / 2026-09-05 第二次修正):**表頭與列的欄間線必須用同一個判準**。
          // 2026-09-04 那版是兩個不同種類的判準:表頭看陣列索引 + rowActions 旗標,列看 CSS
          // `:last-child`(DOM 位置);只在「列的最後一個子元素是 cell」時碰巧同義 —— 拖曳列時
          // `dropIndicatorRow.after` 接在最後一格之後,列那側就多畫一條線而表頭沒有。
          // 現在兩邊都吃 `isLastInRegion`(見 getRegionHeaders 之前),列這側寫成 `data-dt-last-col`
          // attribute、CSS 只認 attribute,判準真的只剩一份。
          // AG Grid v33.3.2 的對照(原註解寫「兩邊都無條件畫 / `.ag-header-cell::before`」有誤,更正):
          //   - 表頭欄間線是 `.ag-header-cell::after { border-right: var(--ag-header-column-border) }`
          //     (`::before` 是 hover / moving 的底色層),預設 `headerColumnBorder: false` = 不畫;
          //     https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/theming/core/css/_header.css#L85-L90 (::before) / #L215-L224 (::after)
          //   - 列欄間線是 `.ag-cell { border-right: var(--ag-column-border) }`,預設 `columnBorder.color:
          //     'transparent'` = 也不畫;最後一欄另有 `.ag-column-last { border-right-color: transparent }`
          //     明文壓掉 —— v33 一樣有「最後一欄不畫」的判準,不是靠外框蓋。
          //     https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L117-L119 / #L131-L134
          //     https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/theming/core/core-css.ts#L854-L859
          // 我們的區邊界另有 `dtLeftBoundary/dtRightBoundary` 專責,所以取「本區最後一格不畫」。
          const showDivider = !isLastInRegion(i, headers.length, isRight)
          const colId = h.column.id
          const meta = h.column.columnDef.meta as { locked?: boolean } | undefined
          const isLocked = meta?.locked === true
          const isSystem = isSystemColumn(colId)
          // useDraggable + useDroppable per header(Rules of Hooks compliant — same hook count per render
          // as long as headers count consistent;column reorder/hide 整 row reflow 自然觸發 React reconcile)。
          // disabled=true 時仍 call hook 不啟動 listeners。
          const isDraggable = enableColumnReorder && !isLocked && !isSystem
          // 拖欄寬中只有被拖那一格要重畫:其他欄頭的輸入沒變(headerCellsEpoch 相同、自己的寬也相同)就回同一個元素
          const cellKey = `${isRight ? 'r' : 'c'}:${h.id}`
          const cellDeps: unknown[] = [cols, headerCellsEpoch, i, headers.length, h.column.getSize()]
          const known = headerCellCacheRef.current.get(cellKey)
          if (known && sameDeps(known.deps, cellDeps)) return known.el
          const el = (
            <DraggableHeaderCell
              key={h.id}
              id={colId}
              disabled={!isDraggable}
              isLocked={isLocked}
              dropIndicatorSide={dropSideOf(colId)}
            >
              {headerCellEl(h, showDivider)}
            </DraggableHeaderCell>
          )
          headerCellCacheRef.current.set(cellKey, { deps: cellDeps, el })
          return el
        })}
        {isRight && hasRowActions && (
          <div data-dt-actions-placeholder="" className="grid items-center shrink-0 flex-1 invisible" aria-hidden style={cellPadding}>
            {/* 畫出來的每一列的 actions 疊在同一格佔位(headerActionsPlaceholder,H8),格寬 = 最寬那一列,確保 header 和每一列的 body 都同寬
                (aria-hidden 避免 screen reader 讀出 invisible 內容)。
                **`flex-1` 必須跟 body 那格一致**(2026-09-03 稽核抓到):body 的操作格是 `flex-1`
                (basis 0 且會 grow),header 這格若只有固有寬,右側 pinned 區的剩餘空間在兩邊會分給
                不同的項目集合 → 同一欄的 header 比 body 窄 `(P−F)/(n+1)`(n=1、P≈80 時就是 40px)。
                目前 stories 沒有「pinned right + rowActions」的組合,所以是 API 允許但沒被看見的地雷。*/}
            {headerActionsPlaceholder}
          </div>
        )}
      </div>
    )
    if (!columnGroups) return names
    return (
      <columnGroups.Rows
        table={table}
        zone={cols === leftCols ? 'start' : isRight ? 'end' : 'center'}
        rowProps={headerRowProps}
        textClassName={fieldDisplayTextClass(size)}
        cellStyle={cellPadding}
        widthOf={(column) => resolvedWidths.get(column.id) ?? column.getSize()}
        enableResize={enableColumnResize}
        enableReorder={enableColumnReorder}
        actionsAfter={isRight && hasRowActions}
        minColumnWidth={MIN_COLUMN_WIDTH}
        resizeWires={columnResizeWires}
        resizeLabel={tableLabels.columnResizeHandle}
        dropSideOf={dropSideOf}
        DraggableCell={DraggableHeaderCell}
      >
        {names}
      </columnGroups.Rows>
    )
  }

  // ── Render body rows for a region ──
  // code-quality-allow: long-function — virtualizer × sticky region × empty state × per-row drag 四正交 render path 集中,拆 sub-fn 會將 virtualItems / rows / colVirtualizer 三 closure 跨 fn 傳
  // ── 列元素快取(memo 邊界;Codex R6 第 2 步,2026-09-08)────────────────────────────
  // 剖析:每個滾輪刻度在 scroll 事件內 flushSync 重繪整個 DataTableInner,三區 69 列 × 全部格子沒有任何
  // 「沒變就不重畫」的邊界。列的渲染閉包(cellEl / renderCellContent)抓了幾十個外層值,直接抽成 React.memo 元件
  // 要把整條依賴鏈搬家;這裡改用等價的做法 —— **快取每一列的 React element**:依賴全部相同就回傳同一個 element,
  // React 對同一個 element 參照直接 bail out,整棵列子樹不重繪。依賴分兩層:
  //   - 每列:row 身分 / idx / start / isLast / cols / 區域寬 / 該列共享高度 / 該列的落點線 / 拖曳中 / 任一拖曳中 /
  //     這一列有沒有被選 / 這一列的格層級狀態(編輯中的格、格游標、選取範圍;見下方「逐列的選取 / 格層級狀態」)
  //   - 全表 epoch:其餘會影響格子內容的狀態(TanStack state、rows、欄寬、錯誤、props)一變就整批失效。
  // 純捲動時只有 virtual items 變 → 舊列全部命中,只有新進視窗的列真的執行。閘:scripts/gates/browser/data-table-scroll-cost.mjs v3。
  // ── 單選圓鈕的 Tab 停點(2026-12-10,BL-366)────────────────────────────────────────
  // 整組圓鈕只佔一個 Tab 停點,由本元件決定是哪一顆(W3C APG 單選群組 https://www.w3.org/WAI/ARIA/apg/patterns/radio/ 「Tab and Shift + Tab: Move focus into
  // and out of the radio group.」「If a radio button is checked, focus is set on the checked button.」「If none of the radio buttons are checked, focus is set on
  // the first radio button in the group.」):選中的那一列畫著(可選、已掛載)→ 它;否則已掛載、可選的第一列(虛擬捲動時 = 畫面附近的第一列,同修前 Radix 的退路)。
  // 修前交給 Radix:RadioGroup 的根(包整張表、tabIndex 0)聚焦時轉給圓鈕 —— 正向 Tab 從表外直接跳到圓鈕(根節點與表頭控件走不到),
  // 反向 Shift+Tab 在「圓鈕 → 表頭 → 根節點 → RadioGroup 根 → 圓鈕」繞圈(RadioGroup 根的 onBlur 在焦點於群組內移動時就把「正在往回 Tab」重設)。
  // 現在 RadioGroup 根 tabIndex -1(下方 `RadioGroupPrimitive.Root`),每顆圓鈕的 tabIndex 由這裡給(子元素的 prop 蓋掉 Radix roving 給的值,
  // 機制同 radio-group.tsx 唯讀那一段);方向鍵移動並選取仍是 Radix 的(選中的跟著焦點走,停點跟著選中走)。
  // 每列只讀「自己是不是停點」→ 放在 rowEl 的每列依賴(不放全表 epoch:虛擬捲動換範圍時退路那一列會變,只重畫變的那兩列)。
  const radioTabStopId: string | undefined = (() => {
    if (!enabled || mode !== 'single') return undefined
    const mounted = useVirtual ? rowVirtualItems.map((v) => rows[v.index]).filter((r): r is typeof rows[number] => r != null) : rows
    const canSelect = (r: typeof rows[number]) => !isRowSelectable || isRowSelectable(r.original)
    const checkedId = selection.mode === 'include' ? selection.ids[0] : undefined
    return (mounted.find((r) => r.id === checkedId && canSelect(r)) ?? mounted.find(canSelect))?.id
  })()
  // ── 逐列的選取 / 格層級狀態(2026-12-17,BL-011)──────────────────────────────────────────
  // 列與格只讀「是不是自己」:這一列有沒有被選(選取格的 `isSelectedId(rowId)`)、正在編輯的是不是這一格(`isEditingThisCell`)、
  // 格游標是不是在這一格(`isSelectedCell`)、選取範圍有沒有蓋到這一格(`data-range-cell`)。所以它們是 rowEl 的每列依賴,不是全表 epoch ——
  // 放全表 = 勾一列、移一格游標、點一格進編輯,整張表掛著的列全部重畫(500 列範例勾一列:修前真的重算 93 個列元素 = 掛著的 31 列 × 3 段,改成每列依賴後 3 個;數字出處見效能規格六之三)。
  // 這裡的三個判斷式與 cellEl / renderCellContent 讀的是同一個算式(不是「列 id 開頭一樣」那種近似:M37),逐欄比過;
  // 沒有任何一種狀態時回空字串(整張表只比一次 null,不逐欄跑)。事件當下才讀的(toggleRow 的選取、Shift+點格的範圍起點)經 ref 讀最新值。
  const cellStateColIds = [...leftCols, ...centerCols, ...rightCols].map((c) => c.id)
  const rowCellStateKey = (rowId: string): string => {
    // 量測用的對照組開關(scripts/gates/browser/data-table-scroll-cost.mjs R6「把每列依賴拿掉一項」):頁面在診斷物件上設了 dropCellStateDep 時
    // 這一項恆為空字串 = 等於沒有這一項每列依賴(格游標 / 範圍變了,列不重畫)。只有那支閘會設;沒設時多一次全域屬性讀取。
    if (renderStats()?.dropCellStateDep) return ''
    const hasRange = spreadsheetMode && rangeCellIdSet.size > 0
    const hasCursor = spreadsheetMode && selectedCellId != null
    if (editingCellId == null && !hasCursor && !hasRange) return ''
    let key = ''
    for (const colId of cellStateColIds) {
      if (editingCellId === cellEditId(rowId, colId)) key += `e:${colId};`
      const sheetId = `${rowId}:${colId}`
      if (hasCursor && selectedCellId === sheetId) key += `s:${colId};`
      if (hasRange && rangeCellIdSet.has(sheetId)) key += `r:${colId};`
    }
    return key
  }
  // ── 這一列是不是「同一列」(2026-12-18,BL-677;判斷與理由住 lib/row-cache-key.ts)────────────────────────
  // 資料陣列一換,表格引擎重建全部列物件;列元素快取若拿列物件的身分當鍵,只改一列也是整張表掛著的列全部重算。
  // 改成比內容:列資料的身分(rowEl 每列依賴第 0 項 row.original)+ 第一層欄位值(下方 sameRowData,防就地改欄位)+ 這一列在樹裡的位置與子孫
  // (rowStructureKey)+ 同層有沒有可展開的列(siblingsCanExpand;第一個內容格的箭頭佔位讀它)。
  // 每一代列模型(rows 換身分 = 資料 / 排序 / 篩選 / 展開 / 換頁變了)每列算一次簽章;跟上一代同一列的簽章相同就沿用同一個代號,每列依賴比的是代號。
  // 只留這一代與上一代:沒掛著的列本來就沒有元素可沿用(下方 prune)。平面表的列(最上層、沒有子列)代號 = 負的序位,不進這張表。
  const rowStructureRef = React.useRef<{ rows: unknown; cur: Map<string, { sig: number | unknown[]; token: number }>; prev: Map<string, { sig: number | unknown[]; token: number }>; next: number }>({ rows: null, cur: new Map(), prev: new Map(), next: 0 })
  const rowStructureKey = (row: typeof rows[number]): number => {
    const S = rowStructureRef.current
    if (S.rows !== rows) { S.rows = rows; S.prev = S.cur; S.cur = new Map() }
    const known = S.cur.get(row.id)
    if (known) return known.token
    const sig = rowStructureSignature(row)
    if (typeof sig === 'number') return -1 - sig
    const before = S.prev.get(row.id)
    const token = before && sameRowStructure(before.sig, sig) ? before.token : (S.next += 1)
    S.cur.set(row.id, { sig, token })
    return token
  }
  // 同一層(同一個父列底下;最上層 = 全部最上層的列)有沒有任何一列可以展開:每一層每一代算一次(修前每畫一次第一個內容格就掃一次同層,
  // 一萬列的平面表每列掃一萬次)。產品的 getRowCanExpand 換身分(tableOptions 不比它的身分,lib/render-input-deps.ts)或全表依賴變了也重算。
  const siblingExpandRef = React.useRef<{ rows: unknown; epoch: unknown; canExpandFn: unknown; byParent: Map<string, boolean> }>({ rows: null, epoch: null, canExpandFn: null, byParent: new Map() })
  const siblingsCanExpand = (row: typeof rows[number]): boolean => {
    const S = siblingExpandRef.current
    const canExpandFn = tableOptions?.getRowCanExpand
    if (S.rows !== rows || S.epoch !== rowRenderEpoch || S.canExpandFn !== canExpandFn) { S.rows = rows; S.epoch = rowRenderEpoch; S.canExpandFn = canExpandFn; S.byParent = new Map() }
    const key = row.parentId ?? ''
    let known = S.byParent.get(key)
    if (known === undefined) {
      const siblings = row.getParentRow()?.subRows ?? table.getCoreRowModel().rows
      known = siblings.some((r) => r.getCanExpand())
      S.byParent.set(key, known)
    }
    return known
  }
  const rowElCacheRef = React.useRef<Map<string, { deps: unknown[]; tick: number; el?: React.ReactElement; draw: (place: RowPlace) => React.ReactElement; place?: RowPlace; row: unknown; data: Record<string, unknown> | null; rows: unknown; reads: WholeTableReads }>>(new Map())
  const rowRenderTickRef = React.useRef(0)
  // eslint-disable-next-line repo/no-ref-write-in-render -- 只有重畫自己認這是第幾次,清快取用(2026-12-27 新增)
  rowRenderTickRef.current += 1
  // 注意:不能拿整份表格狀態當依賴 —— 我們每次 render 都重組 state 物件(columnPinning 等),它永遠是新身分,
  // 快取會永遠 miss(第一版就是這樣量不到差別)。只拿會變的子狀態(TanStack 內部 state 物件在沒變時保持同身分)。
  // v9(2026-12-03):`table.store.state`(v8 `table.getState()`);只列有註冊的功能的子狀態(`./lib/table-features.ts`)——
  // v8 時代列的 rowSelection / grouping 兩個功能 DataTable 沒有用、v9 也沒註冊,狀態不存在,不會變。
  const tableStateForEpoch = table.store.state
  // tableOptions 用「會影響畫面的內容」判斷有沒有變,不用身分(產品多半傳行內物件;規則與理由 lib/render-input-deps.ts)
  const tableOptionsEpoch = useDepsEpoch(tableOptionsRenderDeps(tableOptions))
  const epochDeps: unknown[] = [
    // 由 scripts/gates/static/data-table-row-cache-deps-invariant.mjs 機械對照:renderRowFresh(含 helper)用到的每個外層變數
    // 都必須在這裡、或在該閘的「已證明穩定/已由 rowEl deps 覆蓋」白名單,否則閘紅(2026-09-08 I2 漏 resolvedWidths 的教訓)。
    // Codex R7(2026-09-08)補:tableStateForEpoch.sorting(consumer 可經 tableOptions.state 覆蓋本地 sorting)、tableOptions(enableSorting /
    // enableHiding / meta 等 table options 都從它來;TanStack 改 options 時 rows / cols / column 身分全不變,快取不會順便失效)、setSelection(只依 isControlled)。
    // 2026-12-18 BL-677:列清單(rows)不在這裡 —— 資料一換它就換身分,放這裡 = 送出一格編輯整張表掛著的列全部重算。
    // 每一列自己的資料、位置與子孫由 rowEl 的每列依賴比(row.original / rowStructureKey / siblingsCanExpand,lib/row-cache-key.ts)。
    cellErrors, onCellCommit, rowColumnSizing, spreadsheetMode, isTreeGrid, size, bordered, dragDisabled, paginationEnabled, currentPage, pageSizeState, hasRowActions, enableRowDrag, sorting, columnVisibility, tableStateForEpoch.expanded, tableStateForEpoch.columnOrder, tableStateForEpoch.columnFilters, tableStateForEpoch.globalFilter, resolvedWidths, selectable, inlineEdit, enableColumnResize, experimentalActiveEditorController, experimentalSpreadsheetOverlay, dropIndicator, leftCols, rightCols, cancelCellEdit, commitCell, enterCellEdit, isCellEditable, toggleRow, activeDragId, virtualizer, regionIds, enabled, mode, iconSize, tableStateForEpoch.sorting, tableOptionsEpoch, setSelection, enableMultiSort,
    // 2026-11-27(HB2 包尾):F3 起列拖曳把手讀 tableLabels(labels prop → I18nProvider → 預設中文),換字時舊列要重畫
    tableLabels,
    // 2026-12-01 BL-159:整列置中(選取格、內容格、列尾操作、展開箭頭的對齊都讀它)
    middleAligned,
    // 2026-12-04 BL-084:子列有沒有把手(showDragHandle 讀它)
    enableSubRowDrag,
    // BL-1580:列序號從標頭有幾層之後開始數
    headerDepth,
    // 2026-12-19:產品的逐列函式(isRowSelectable / getRowAriaLabel / getRowHasExtraContent / getRowCanDrag / getRowDragDisabledReason)
    // 不在這裡 —— 產品多半傳行內函式,比身分 = 產品每重畫一次整張表掛著的列全部重算。rowEl 的每列依賴比每一列的答案。
  ]
  {
    // 閘用的計數器,只有 scripts/gates/browser/data-table-scroll-cost.mjs 設了 window.__dtRowRenderStats 才計
    const stats = renderStats()
    if (stats) stats.renders = (stats.renders ?? 0) + 1 // 這個元件函式跑了幾次(含最後沒有更新畫面的空跑,commit 數看不到;同閘 S4)
  }
  const rowRenderEpoch = useDepsEpoch(epochDeps)

  // 表頭元素快取(2026-09-08):表頭不隨捲動改變,但 DataTableInner 每步 render 都重呼叫 renderHeaderRow → 每步 593 個
  // 表頭元件重繪(fiber 歸因實測)。與列快取同款:deps 全等就回同一個元素,React 在表頭 fiber 直接 bailout。
  // `headerEpochDeps` 由 scripts/gates/static/data-table-row-cache-deps-invariant.mjs 機械對照 renderHeaderRowFresh 的外層變數。
  const headerEpochDeps: unknown[] = [
    rowRenderEpoch, enableColumnReorder, headerCheckedState, selectableVisibleIds, onColumnFilterTrigger, toggleHeaderCheckbox,
    enableColumnMenu,
    // 2026-12-11 BL-408:表頭選取格畫不畫全選勾選框(showSelectAll)
    selectAllEnabled,
    // BL-1580:標頭分組的接點、欄名能不能換行
    columnGroups, groupUnits, headerWraps,
  ]
  // 欄頭格的輸入(不含欄寬:每一格另比自己的寬);整列表頭另依此刻的欄寬 —— 拖欄寬時列不跟著重畫(rowColumnSizing),
  // 表頭那一格要(把手的 aria-valuenow 要跟上)
  const headerCellsEpoch = useDepsEpoch(headerEpochDeps)
  const headerCellCacheRef = React.useRef<Map<string, { deps: unknown[]; el: React.ReactElement }>>(new Map())
  const headerElCacheRef = React.useRef<Map<string, { deps: unknown[]; el: React.ReactElement }>>(new Map())
  const renderHeaderRow = (cols: Column<DataTableFeatures, TData, unknown>[], isRight: boolean) => {
    const key = cols === leftCols ? 'left' : cols === rightCols ? 'right' : 'center'
    // 右區另依「表頭操作格佔位」(H8):虛擬捲動換範圍時它會變,只讓右區這一列重畫,三區表頭不整批失效
    const deps: unknown[] = [cols, isRight, headerCellsEpoch, columnSizingState, isRight ? headerActionsPlaceholder : null]
    const hit = headerElCacheRef.current.get(key)
    if (hit && sameDeps(hit.deps, deps)) return hit.el
    const el = renderHeaderRowFresh(cols, isRight)
    headerElCacheRef.current.set(key, { deps, el })
    return el
  }
  const renderBodyRows = (cols: Column<DataTableFeatures, TData, unknown>[], isCenter: boolean, isRight: boolean, laneOut?: Map<number, React.ReactNode>) => {
    if (isEmpty) {
      // 有框容器 → 垂直置中(design principle)。
      // 空狀態包成跨全欄的一列一格(role 跟根節點走:table → row > cell、grid → row > gridcell):空狀態的 Action 槽放按鈕
      //(empty.spec.md「Action」)時,按鈕才落在表格合法的子節點裡 —— 直接放在 table 底下、不在任何列 / 格之內的可互動元素,
      // axe 判 aria-required-children(critical;2026-10-28 DataTable「空狀態」放「新增商品」實測)。同 Ant Design Table(rc-table)把空狀態畫成
      // 跨全欄的一列一格(`${prefixCls}-placeholder` + `colSpan={flattenColumns.length}`,
      // https://github.com/react-component/table/blob/057acc818680ec824244698bc87d16be00c6f572/src/Body/index.tsx#L118-L130)。版面不變:列是一般區塊,置中那層的 class 原樣搬到格上。
      const emptyContent = emptyState && typeof emptyState !== 'string'
        ? emptyState
        : <Empty description={typeof emptyState === 'string' ? emptyState : tableLabels.emptyState} /> // emptyState 參數 → labels / I18nProvider `data-table.emptyState` → 預設
      // 2026-11-26(產品 canary 回報 C2):這一格跨**全部**欄 —— 左右釘選面板在空表時不畫表身,中間區撐成 L + C + R(見中間區內層 minWidth)。
      // Empty 對「可見寬」置中:內層 sticky 貼左、寬 = 捲動區可見寬(measureScrollbarGutters 記的 scrollBoxWidth),橫向捲動時 Empty 留在畫面中央;
      // 修前只在中間區置中,左右釘選寬不同時偏一邊、欄寬總和比容器寬時捲到一半才看得到。
      return (
        <div role="row" aria-rowindex={headerDepth + 1}>
          <div role={spreadsheetMode ? 'gridcell' : 'cell'} aria-colspan={table.getVisibleLeafColumns().length} className="flex-1 flex">
            <div
              data-datatable-empty=""
              className="sticky left-0 flex items-center justify-center py-[var(--layout-space-bottom)]"
              style={{ width: scrollBoxWidth > 0 ? scrollBoxWidth : '100%' }}
            >
              {emptyContent}
            </div>
          </div>
        </div>
      )
    }

    // **v15.4 architectural decision** — primary 永遠 = center region(不論是否 pinnedLeft)。
    // 之前 `primary = left if hasLeft else center` 有兩問題:
    //   1. multi-instance same-id 是 dnd-kit anti-pattern,setActivatorNodeRef 救不了
    //      (last-mount-wins,用 last region 的 rect 當 activator → ghost 起點偏離 cursor)
    //   2. user 從 center 主視覺 grab 才直觀;pinned-left(SKU)/ pinned-right(Updated)
    //      是「鎖定欄」語意,不是 drag handle:
    //      不接 drag listeners,純視覺鎖。
    // 改 center-only listeners → ghost activator = center row → cursor 跟 ghost 維持初始
    // 相對位置(SSOT 對齊 user directive)。
    // code-quality-allow: long-function — audit 誤偵測 isPrimaryRegion 為 function(實為 const);真實 long body = 下方 rowEl render closure(virtualizer × sticky × drag listeners × hover delegation),拆會破壞 closure capture
    const isPrimaryRegion = isCenter

    // code-quality-allow: long-function — virtualizer × sticky panel × drag listeners × hover delegation × per-row state 多 closure capture;拆會破壞 dnd-kit hooks 跟 row idx 的 stable binding
    const regionKey = isCenter ? 'c' : isRight ? 'r' : 'l'
    // top 有值 = 虛擬捲動。列擺在哪、多高(place)不進下面的依賴:變了只換列自己的樣式,格子照舊沿用。
    // 列自己定位,外面不另包一層:200 列、左右都釘的表一打開就少 600 個元素(BL-1418)
    const rowEl = (row: typeof rows[number], idx: number, top?: number, isolation?: 'isolate') => {
      const isThisRowDraggingNow = enableRowDrag && activeDragId === row.id
      const rowDrop = dropIndicator?.type === 'row' && dropIndicator.id === row.id ? dropIndicator.side : null
      const cacheKey = `${regionKey}:${row.id}`
      noteRowDrawn(row.id)
      const isLast = idx === rows.length - 1
      const siblingExpand = siblingsCanExpand(row)
      const deps: unknown[] = [row.original, idx, isLast, cols, rowDrop, isThisRowDraggingNow, activeDragId != null, rowRenderEpoch, row.id === radioTabStopId, enabled && isSelectedId(row.id), rowCellStateKey(row.id), rowStructureKey(row), siblingExpand, enabled && isRowSelectable != null && !isRowSelectable(row.original), enabled && getRowAriaLabel?.(row.original), getRowHasExtraContent?.(row.original) === true, enableRowDrag && (!row.depth || enableSubRowDrag) && isPrimaryRegion && rowDragDisabledReasonOf(row.id), row.getCanExpand(), row.getIsExpanded()]
      const place: RowPlace = [top, isolation, sharedRowHeights.get(idx)]
      let kept = rowElCacheRef.current.get(cacheKey)
      // 列物件換了(資料陣列換過)而列資料是同一個物件:再比第一層欄位值 —— 產品就地改欄位再傳新陣列時,這一列照樣重畫(lib/row-cache-key.ts)
      // 自訂格讀過整張表(合計、排名、第幾 / 共幾)的列:列清單換了就重畫,其他列照舊沿用(lib/row-cache-key.ts 第 3 項)
      if (!kept || !sameDeps(kept.deps, deps) || wholeTableStale(kept.reads, kept.rows, rows) || !(kept.row === row || sameRowData(kept.data, row.original))) {
        // 閘用的計數器(scripts/gates/browser/data-table-scroll-cost.mjs 設 window.__dtRowRenderStats 後才計;正常執行零成本)。
        const stats = renderStats()
        if (stats) stats.fresh += 1
        const reads: WholeTableReads = { used: false }
        rowElCacheRef.current.set(cacheKey, kept = { deps, tick: 0, draw: renderRowFresh(row, idx, isLast, siblingExpand, reads, isThisRowDraggingNow, rowDrop), row, data: rowDataSnapshot(row.original), rows, reads })
      }
      kept.tick = rowRenderTickRef.current
      kept.row = row
      kept.rows = rows
      // 只有列自己的樣式變了(量好列高寫回、上面的列長高、編輯進出)也走這裡:換列,格子照舊沿用
      if (!sameDeps(kept.place, place)) {
        kept.place = place
        // 外面包一層 RowScrollGate:畫過完整版的列不因為開始捲動而降回輕量版(見 RowScrollGate)。只有虛擬捲動用得到,但一直包著,理由見 renderLaneBody 結尾
        kept.el = <RowScrollGate key={row.id} rowId={row.id}>{kept.draw(place)}</RowScrollGate>
      }
      return kept.el!
    }
    // siblingExpand = 同層有沒有可展開的列(rowEl 算、同時放進每列依賴;這裡只收結果,不自己掃同層 —— 畫出來的與依賴比的是同一個值)
    // isThisRowDragging / dropSide 也由 rowEl 算好傳進來(同時是每列依賴)
    const renderRowFresh = (row: typeof rows[number], idx: number, isLast: boolean, siblingExpand: boolean, reads: WholeTableReads, isThisRowDragging: boolean, dropSide: 'before' | 'after' | 'inside' | null) => {
      const showBorder = bordered === false || !isLast
      // 子列也各自掛 useDraggable/useDroppable;把手只看 showDragHandle(子列要 enableSubRowDrag),
      // 落點由 rowDropCollisionDetection 判:沒有 onRowMove = 只接受同一層,有 = 判斷回呼 + 結構(自己 / 子孫 / 原位)

      // 列高只有一種(2026-12-04 BL-168 (3)(7)):每一列 = 取大者(x, 內容 + 內距),不釘高、不裁切;錯誤訊息照樣撐高那一列。
      // 原本「固定列高」與「固定表的錯誤列切成自動列」(H1,2026-05-10,effectiveAutoRow)兩條路已退場。
      // 第一行規則(靠上)只在這一列不置中時套;置中的列(BL-159)照樣跟內容長,內容整列置中。
      // 這一列置不置中只問 rowVerticalAlign(整張表的對齊 × 這一列此刻有沒有格子錯誤或宣告的額外內容;BL-168 (8)(9)),格子與列尾操作都吃這一個值。
      // 列尾操作的第一行槽與補字級每一列都套,不跟對齊 —— 列高跟對齊無關。
      const rowMiddle = rowVerticalAlign(row) === 'middle'
      const rowAlignClass = rowMiddle ? 'items-center' : 'items-start'

      // L4 row drag:handle absolute 貼齊 row 左 border,不佔 column 空間。
      // 只在 primary region render — primary 永遠 = center(v15.4 撤銷「left 優先」,
      // 見上方 isPrimaryRegion 註解);只在這裡判一次,RowDragHandle 裡不再判。子列(depth > 0)只有開了 enableSubRowDrag 才有把手(2026-12-04 BL-084;之前恆為只有最上層)。
      // 產品說這一列不能搬(getRowCanDrag)→ 把手照樣滑過出現、停用、滑上去說明原因(2026-12-08 BL-316,同排序中的畫法;
      // 2026-12-06 BL-257 (a) 時是沒有把手)。原因 = rowDragDisabledReasonOf(能搬 = undefined)
      const showDragHandle = enableRowDrag && (!row.depth || enableSubRowDrag) && isPrimaryRegion
      const rowDragLockedReason = showDragHandle ? rowDragDisabledReasonOf(row.id) : undefined
      // v15.2 SSOT 對齊 TreeView:drag 期間 suppress 全表 hover state
      // (user directive:drag 時 row 不應 hover / drag button 不應出現(轉述))
      const anyDragActive = activeDragId != null
      // 這一次畫出來的列節點(callback ref 掛上時記、解開時交給移除接力;每次重畫是新的一份)
      let attachedRow: HTMLElement | null = null
      const content = (
        <>
          {showDragHandle && <RowDragHandle disabled={dragDisabled} disabledReason={rowDragLockedReason} anyDragActive={anyDragActive} hoverRowIndex={idx} labels={tableLabels} />}
          {/* 2026-05-06 v14.6 row drop indicator(SSOT 對齊 TreeView):水平 2px primary line at top/bottom edge */}
          {dropSide === 'before' && (
            <div className={dropIndicatorRow.before} aria-hidden />
          )}
          {getRegionCells(row, cols).map((cell, ci, arr) => cellEl(cell, isLastInRegion(ci, arr.length, isRight), rowMiddle, siblingExpand, reads))}
          {isRight && hasRowActions && (
            // 操作鈕放進第一行槽(24px 鈕在一行字 + 2 框寬的盒裡置中、上下各溢出一點,不把列撐高);靠上 / 置中跟著整列。
            // 補字級 = 資料格同一份,盒高裡的「一行字」才不會取到別的行高(lg 修前取到 21 而不是 24)。
            <div data-row-actions="" role={spreadsheetMode ? 'gridcell' : 'cell'} className={cn('flex justify-end shrink-0 gap-2 flex-1', rowAlignClass, fieldDisplayTextClass(size))} style={cellPadding}>
              {/* 列 id 交給 rowActions 裡的 DataTableRowMoveItems / DS 自動補的 ⋯(rowActions 只收 row.original) */}
              <span className={cn(FIRST_LINE_SLOT, 'gap-2')}><DataTableRowIdContext.Provider value={row.id}><RowActionsSlot original={row.original} /></DataTableRowIdContext.Provider></span>
            </div>
          )}
          {dropSide === 'after' && (
            <div className={dropIndicatorRow.after} aria-hidden />
          )}
        </>
      )
      // code-quality-allow: long-function — baseRowDiv 含 row drag listeners / sticky panel / hover delegation / cell render loop / divider drawing 多 closure;拆 sub-fn 會破壞 dnd-kit hooks + row.id stable binding
      const baseRowDiv = ([top, isolation, minHeight]: RowPlace, extra?: SortableRowCtxValue) => (
        <div
          key={row.id}
          ref={(el) => {
            extra?.setNodeRef(el)
            // 虛擬捲動的量高只量中面板那一份:被拖的列略過、拖曳中照常量其他列(BL-175,閘 I53 (d)(e));重畫時節點沒換就不重量
            if (isCenter && top !== undefined && !isThisRowDragging && virtualizer.elementsCache.get(row.id) !== el) virtualizer.measureElement(el)
            // 焦點所在的列被移除後接力(BL-062;data-table-removal-focus.ts):React 18 在拆掉列的節點之前先解 ref(收到 null),
            // 那一刻鄰列都還在 —— 記下這一次掛上的節點,解開時交給接力(只是重畫的話節點還在文件裡,那邊會跳過)
            if (el) attachedRow = el
            else if (attachedRow) {
              const gone = attachedRow
              attachedRow = null // 存起來重用的列元素還抓著這個函式:拆掉了就放手,不替它留著整列節點
              relayFocusFromDetachingRow(gone, tableRef.current, table, row.id)
            }
          }}
          // 「這是虛擬捲動的列」的標記,三區都帶
          data-index={top === undefined ? undefined : idx}
          data-row-index={idx}
          data-sortable-row-id={enableRowDrag ? row.id : undefined}
          // v15.4:primary region(center)= drag source row — ghost reconstruction 用此 marker
          // 找 source row(避免 multi-region 場景挑錯 region 的 row 當 ghost)
          data-row-drag-source={enableRowDrag && isPrimaryRegion ? 'true' : undefined}
          role="row"
          // L5 分頁(2026-07-07 C13):rowindex 加分頁 offset — aria-rowcount 是全集,
          // 第 2 頁起 index 必須接續(否則 AT 讀到「第 129 列中的第 2 列」錯位);
          // 不可用 row.index(sort/filter 後是原始資料序,非視覺序)
          aria-rowindex={(paginationEnabled ? (currentPage - 1) * pageSizeState : 0) + idx + 1 + headerDepth}
          // 樹狀的試算表模式(treegrid):第幾層、展開沒有掛在列上,左右釘選面板裡同一列的那幾段都掛;不能展開的列不掛 aria-expanded(data-table.spec.md「ARIA / Pattern」)
          {...(isTreeGrid && { 'aria-level': row.depth + 1, 'aria-expanded': row.getCanExpand() ? row.getIsExpanded() : undefined })}
          className={cn(
            'group/row flex min-h-[var(--table-standard-row)]',
            top === undefined ? 'relative' : 'absolute left-0 w-full',
            // 列不釘高、不裁切(列高合成一套,BL-168 (3)):最矮 = x,內容多就往下長。x 寫在列上,不等格子撐:欄全部釘住時中間那一區沒有格子,只剩 1px,虛擬捲動卻拿它當列高
            rowAlignClass,
            // v15.3 hover bg canonical:hover class 永遠生效,但 onMouseOver delegate
            // 在 drag 期間只允許 source row 寫 data-hovered → 其他 row 自然不顯 bg。
            // (source 維持 active 視覺,其他 row 完全靜止)
            // hover 底色瞬間切換,不做過渡(user 2026-09-10 拍板「第三題改成全部瞬間」;SSOT = tokens/motion/motion.spec.md「hover 回饋不做過渡」)
            'data-[hovered]:bg-neutral-hover',
            extra?.isDragging && 'bg-neutral-hover',
            // 樹狀搬移「放進去」的落點(2026-12-04 BL-084):整列 drop-target 底色,TreeView 同一支(lib/drag-visual.ts dropIndicatorInside;排在其他底色之後)
            dropSide === 'inside' && dropIndicatorInside,
            // **v15.3.1**:不變 cursor。
            // 整列可拖的 affordance 由可見的 RowDragHandle Button 提供,不靠 cursor 暗示。
            // 之前 cursor-grab → drag 中 user 看到 cursor 變化反而干擾 indicator+ghost 的視覺焦點。
          )}
          // 缺陷 F 的量測標記(跨區對齊量的就是這些列;合成一套後每一列都帶,要不要量由上方 rowsMayGrow 決定)。
          data-row-auto=""
          // 這一列實際的對齊(rowVerticalAlign;長出內容卻沒宣告的開發提醒只讀置中的列,lib/vertical-align.ts readMiddleRowCells,BL-416)
          data-row-align={rowMiddle ? 'middle' : 'top'}
          // 有下分隔線的列:旗標畫線,格子的上下內距各扣半條線寬 —— 分隔線含在列高裡(單行列 = x)、第一行在看得到的區域置中
          // (lib/row-divider.ts;data-table.css「格子的上下內距」段)。
          {...rowDividerAttr(showBorder)}
          style={{
            // 缺陷 F:列高單一真相來源 —— 三區同一列一律吃 `sharedRowHeights` 算出的同一個數字。
            // 沒有量到(單區表 / 尚未量測)就維持原本各自 auto,不強加。
            // 用 `minHeight` 而不是 `height`:兩者對齊結果相同(共用值 = 三區自然高度的 max,
            // 所以沒有任何一區會超過它),但 `minHeight` 在內容意外變高時讓列自己長出來而不是被裁掉 /
            // 溢出 —— 「修錯方向」的代價從「看不到內容」降成「暫時錯位一幀」。
            minHeight,
            ...extra?.style,
            top, isolation,
          }}
        >
          {content}
        </div>
      )

      if (enableRowDrag) {
        // code-quality-allow: long-function — 此 const 之下的整個 if-block 含 dnd-kit hooks + SortableRowProvider + baseRowDiv composition;audit 把 const 誤認為 function entry,實 long body 在 closure 內 dnd-kit + per-row state 多 capture,拆會破壞 hook order invariant
        return (place: RowPlace) => (
          <SortableRowProvider key={row.id} id={row.id} disabled={dragDisabled} role={isPrimaryRegion ? 'primary' : 'mirror'} isDragging={isThisRowDragging} dragActive={anyDragActive}>
            {/* primary 掛 useDraggable+useDroppable 合成 ref;mirror 的 ref 是空函式
                (v15.4 split + 2026-12-04 — mirror 不進 dnd-kit 任何 store,isDragging 由父層傳) */}
            {(ctx) => baseRowDiv(place, ctx)}
          </SortableRowProvider>
        )
      }
      return baseRowDiv
    }

    // 缺陷 N(2026-09-04 / 2026-09-05 第二次修正):這裡**不算也不收區寬** —— lane 的寬由 renderLaneBody 寫,中段用 `centerColsWidth`
    // (與表頭 wrapper 同一個值),左右用 `leftWidth` / `rightWidth`;列的內容不讀區寬,所以它也不在列快取的依賴裡(2026-12-22 拿掉,
    // 原本拖欄寬每一步都因它整區重畫)。單一來源在資料不在實例,同 AG Grid 的 `visibleCols.bodyWidth`:
    //   https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/columns/visibleColsService.ts#L53
    // ── 這裡只交出每一列這一區的列元素,由 renderLaneBody 放進各面板 ──
    if (useVirtual) {
      for (const vr of rowVirtualItems) {
        laneOut!.set(vr.index, rowEl(rows[vr.index], vr.index, vr.start, editingRowIndexes.includes(vr.index) ? undefined : 'isolate'))
      }
    } else for (let i = 0; i < rows.length; i++) laneOut!.set(i, rowEl(rows[i], i))
    // ↑ `laneOut` 不准被這一支裡的任何函式抓住(例:寫成 forEach 的回呼):存起來重用的列元素帶著同一個作用域的函式,會連著這一次畫的每一列;
    // 下一次又重用其中幾列 → 一次串一次,捲走的列與關掉的整張表都收不回來(BL-1424)
    // 這一輪沒被用到的該區快取項目丟掉(排序 / 換頁 / 捲離的列),記憶體上限 = 可見列數
    for (const [k, v] of rowElCacheRef.current) if (k.startsWith(regionKey + ':') && v.tick !== rowRenderTickRef.current) rowElCacheRef.current.delete(k)
    return null
  }
  // ── 表身的列(單盒結構;捲動盒、黏頂表頭、代理捲軸照 AG Grid 37.0.0,釘選改成每一側一整塊面板)──
  // 列容器是橫向 flex,裡面依序是左 / 中 / 右三個面板;左右面板各自一整塊 `position:sticky`、z 3、不透明底,中面板 `flex:1 0 auto`、z 0。
  // 每個面板裡直接是這一區的列元素,虛擬捲動時自己絕對定位 + 行內 `top`(2026-12-28 前每列外面另包一層,BL-1418)。
  // **與 AG 37 的差異(2026-12-18,BL-673)**:AG 是每列一個外層、裡面三段,左右兩段每列各自 sticky(`rowComp.ts` 依序 append
  // `ag-grid-pinned-left-cells`、`ag-grid-scrolling-cells`、`ag-grid-pinned-right-cells`:
  // https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/row/rowComp.ts#L94-L108;
  // sticky 與底色 `_general.css#L345-L364`)。我們 2026-12-14 起照抄過那個形狀,每列左右各一個黏住的合成圖層(掛 50 列 = 100 個),
  // 合成器先捲、該列還沒畫好就露出底:釘選欄上滾輪快捲釘選區閃白 22–27 張(三容器結構 0 張),捲動中主執行緒每幀要更新一百個圖層。
  // 改成每側一整塊之後圖層 102 → 22,同機交錯 n=3 釘選區閃白 27 / 22 / 23 → 6 / 7 / 5 張、輸入延遲中位 66.7 → 54.8ms,
  // 靜止畫面逐像素相同(governance/planning/2026-12-17-bl011-scroll-performance-evidence.md 4-3;data-table.spec.md「與標竿的差異」)。
  // 列絕對定位(AG `.ag-row-position-absolute`,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L389-L391)
  // + 行內 `top`:AG 預設寫 `translateY`,`suppressRowTransform` 時寫 `top`(ag-grid-community@37.0.0 dist/package/main.esm.mjs 第 39043–39052、41101 行);
  // 我們走 top,兩面量測(同機 n=3,釘選欄上滾輪)translateY 的中央區最長連續空白 313 / top 175ms、checkerboard 115 / 95 次(data-table.spec.md「與標竿的差異」捲動機制)。
  // 右面板的 sticky 位移 = 直捲軸寬(AG `updatePinnedColumnStickyOffsets`,ag-grid-community@37.0.0 dist/package/main.esm.mjs 第 13453–13462 行)。
  // 列容器 `isolation:isolate`:捲動中的列(含 z 3 的釘選面板)不會蓋過黏頂的表頭(同檔 #L134-L142)。
  // 中面板多留直捲軸寬:右面板讓過直捲軸之後,最後一個中間欄捲到底仍完整露出(AG 37 實測:中間那一段寬 = 中間欄寬總和 + 直捲軸寬)。
  // 未掛載區的骨架帶(本 DS 的既有行為,AG 沒有)每個面板各畫自己那一區,釘選面板的不透明底就是骨架的底,所以快速捲動時釘選欄與中間一樣有骨架而不是白。
  // 列的 role 不變:每個面板裡是原本的列元素(role="row",同 main 三個面板各自的列)。
  // 同一列在三個面板各自排版:等高靠 syncSharedRowHeights 寫回的 min-height(只有會長高的內容才量,同 main);整列滑過的底色靠
  // data-row-index 對到同一列的三個列元素(markRow);虛擬捲動的量高只掛在中面板那一份。
  // **Tab 順序同 main**:兩個面板的結構裡 DOM 是「表頭 → 左區全部列 → 中間捲動區(停點)與中間全部列 → 右區全部列」,Tab 照這個順序走;
  // 三個面板的 DOM 已經是「左區全部列 → 中間全部列 → 右區全部列」,只差捲動區停點在所有列之後(main 在左區與中間之間)。
  // 捲動盒裡按 Tab / Shift+Tab 時照 main 的順序找下一站:表頭控件 → 左面板各列 → 捲動區停點 → 中面板各列 → 右面板各列
  //(判準同瀏覽器,`lib/focus-after-trigger.ts` tabbableOrder)。到頭(第一站往前、最後一站往後)先把焦點放到捲動盒 DOM 的同一頭,
  // 不攔預設動作,由瀏覽器從那裡往外走 —— 出口的鄰居與 main 相同。從表後面 Shift+Tab 進來時另見 onBodyFocusIn。
  // 子元件自己處理 Tab(defaultPrevented)時不攔;焦點不在捲動盒的 Tab 路上(例:掛到 body 的浮層編輯器)也不攔。
  // 只搬停點這一站,其餘照 DOM(2026-12-24):修前逐區重新收集,空表格那一塊沒收到(空狀態裡的按鈕走不到),
  // 格子裡再放一張表時內層的列也被收進來、同一顆出現兩次(往下 Tab 繞圈出不去)。
  /** 捲動盒裡排在捲動區停點之前的只有**自己這張表**的表頭與左釘選區;中 / 右區、空狀態、格子裡另一張表的控件都在停點之後。 */
  const isBeforeScrollStop = React.useCallback((box: HTMLElement, el: Element) =>
    [box.querySelector('.dtHeaderRowGroup'), rowsContainerRef.current?.querySelector(':scope > [data-datatable-panel="left"]')].some((part) => part?.contains(el)), [])
  const bodyTabOrder = React.useCallback((box: HTMLElement, dom: HTMLElement[]) => {
    const stop = scrollStopRef.current
    if (!stop || !dom.includes(stop)) return dom
    return [...dom.filter((el) => isBeforeScrollStop(box, el)), stop, ...dom.filter((el) => el !== stop && !isBeforeScrollStop(box, el))]
  }, [isBeforeScrollStop])
  // 用 Tab / Shift+Tab 從表外走進來:瀏覽器落在捲動盒 DOM 的第一站 / 最後一站,main 的順序那一站可能是別的元素 → 轉過去。
  //   往前進來:DOM 第一站是第一列中間的控件,main 是捲動區停點(表頭沒有控件、沒有左釘選控件的表;修前停點往前按 Tab 永遠走不到);
  //   往回進來:DOM 最後一站是捲動區停點,main 是右 / 中 lane 最後一個控件(修前從停點再往回就直接到表頭,中 / 右區的控件整段跳過)。
  // 方向問「這一下按的是不是 Tab、有沒有 Shift」(tabKeyRef:document 層在 keydown 當下記、同一個工作結束就清),不問前一個焦點在表的前面還後面:
  // 從 body 進來(剛載入就按 Tab、點過空白處再按 Shift+Tab)沒有前一個焦點;對話框把 Tab 繞回第一站 / 最後一站時,前一個焦點的位置與方向相反
  // (2026-12-17 Tab 順序探針:修前只認「前一個焦點在表後面」,這兩種都漏)。瀏覽器的 Tab 搬焦點與 keydown 在同一個工作裡;
  // 之後才發生的程式聚焦(還原焦點、格游標)讀不到這筆紀錄,不會被轉走。從瀏覽器網址列或外層頁面(iframe 外)按 Tab 進來時頁面收不到 keydown,照瀏覽器的落點。
  // 同一筆紀錄帶著按鍵當下的捲動位置:瀏覽器把焦點放到 DOM 那一站時已經為它捲過(第一列中間的控件在畫面外 → 表身橫捲過去),
  // 轉走之前先捲回按鍵當下的位置,再照新的那一站該不該捲來處理(同一個工作裡完成,畫面上看不到來回;閘 I32 步驟 8 量橫向位移 0)。
  const tabKeyRef = React.useRef<{ shift: boolean; left: number; top: number } | null>(null)
  React.useEffect(() => {
    const doc = centerBodyRef.current?.ownerDocument ?? document
    let timer = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || hasModifier(e)) return
      const box = centerBodyRef.current
      tabKeyRef.current = { shift: e.shiftKey, left: box?.scrollLeft ?? 0, top: box?.scrollTop ?? 0 }
      clearTimeout(timer)
      timer = setTimeout(() => { tabKeyRef.current = null }, 0) as unknown as number
    }
    const off = listen(doc, 'keydown', onKey)
    return () => { off(); clearTimeout(timer) }
  }, [])
  // 列上的選單、格子裡的下拉開著時按 Tab,下一站由它們自己算 —— 登記同一份順序,開著或關著按 Tab 到的是同一站(不登記就照 DOM,會走回捲動區停點)
  useLayoutEffect(() => {
    const box = centerBodyRef.current
    if (!box) return
    return registerTabOrder(box, {
      order: (stops) => bodyTabOrder(box, stops),
      beforeFocus: (stop) => {
        tabKeyRef.current = null // 這一站已經照本表的順序算好,不是從表外走進來 —— onBodyFocusIn 不要再轉一次
        return stop === scrollStopRef.current ? NO_SCROLL : undefined
      },
    })
  }, [bodyTabOrder, frame])
  const onBodyFocusIn = (e: React.FocusEvent<HTMLDivElement>) => {
    const key = tabKeyRef.current
    if (!key) return
    const box = e.currentTarget
    const from = e.relatedTarget
    if (from instanceof Node && box.contains(from)) return // 盒子裡的移動歸 onBodyTabKey
    const dom = tabbableOrder(box)
    if (e.target !== dom.slice(key.shift ? -1 : 0)[0]) return
    const order = bodyTabOrder(box, dom)
    const entry = order.slice(key.shift ? -1 : 0)[0]
    if (!entry || entry === e.target) return
    // 先捲回按鍵當下的位置(瀏覽器已為 DOM 那一站捲過),再聚焦:停點不捲(同 onBodyTabKey),其他控件照瀏覽器為它捲進畫面
    if (box.scrollLeft !== key.left) applyScrollX(key.left) // 橫向經 applyScrollX:代理捲軸與 scrollXRef 一起回去
    if (box.scrollTop !== key.top) box.scrollTop = key.top
    entry.focus(entry === scrollStopRef.current ? NO_SCROLL : undefined)
  }
  const onBodyTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || e.defaultPrevented || hasModifier(e)) return
    const box = e.currentTarget
    // 往回走時跳過目前這一項的群組根(單選鈕、分段控制):焦點給它會轉回同一項,走不出去(見 compositeRootOf)
    const ownRoot = e.shiftKey && document.activeElement ? compositeRootOf(document.activeElement) : null
    const dom = tabbableOrder(box, (el) => el === ownRoot)
    const order = bodyTabOrder(box, dom)
    const i = order.indexOf(document.activeElement as HTMLElement)
    if (i < 0) return
    const next = order[i + (e.shiftKey ? -1 : 1)]
    // 捲動區停點是黏在盒底的 0×0 元素,聚焦時瀏覽器會照它在文件流裡的位置去捲盒子(實測捲 251px)—— 停點不捲(同 main 停點聚焦不捲);
    // 格內控件照瀏覽器原生的「捲進可視範圍」(同 main)
    if (next) {
      e.preventDefault()
      // 對話框會在同一次 Tab 冒泡時根據當時的焦點判斷是否要繞回首站。
      // 停點位在 DOM 末端時等它判斷完，並保留外層已接走的焦點。
      if (!e.shiftKey && next === scrollStopRef.current && next === dom[dom.length - 1] && box.closest('[role="dialog"],[role="alertdialog"]')) {
        const from = order[i]
        queueMicrotask(() => {
          if (scrollStopRef.current === next && next.isConnected && box.contains(next) && box.ownerDocument.activeElement === from) {
            next.focus(NO_SCROLL)
          }
        })
      } else {
        next.focus(next === scrollStopRef.current ? NO_SCROLL : undefined)
      }
      return
    }
    const edge = dom.slice(e.shiftKey ? 0 : -1)[0]
    if (edge !== document.activeElement) edge?.focus(NO_SCROLL)
  }
  const renderLaneBody = () => {
    const L = new Map<number, React.ReactNode>(), C = new Map<number, React.ReactNode>(), R = new Map<number, React.ReactNode>()
    if (hasLeft) renderBodyRows(leftCols, false, false, L)
    renderBodyRows(centerCols, true, false, C)
    if (hasRight) renderBodyRows(rightCols, false, true, R)
    const vT = vScrollbarSpacer
    // 捲動時的骨架只有一塊(`under`):跟可視範圍一樣高、黏在可視範圍上、墊在列下面,由瀏覽器跟著內容移(SkeletonFilm),一直是畫好的。
    // 已掛載的那一段用一塊不透明的底(mounted)蓋住。瀏覽器沒有捲動時間軸(Firefox、舊 Safari)時,上面再鋪一條跟著內容捲的(`all`):
    // 那裡 `under` 只能由捲動事件帶,頁面一忙就停住;多畫的磚換它照樣跟著手走
    const pitch = Math.max(1, Math.round(resolvedEstimate))
    const bands: { key: string; top: number; height: number | string; short?: boolean }[] = []
    // 一段連續的列一塊:分批補列(BL-905)與捲出範圍還留著的編輯列會讓中間空一截,整條蓋到底會把那一截的骨架也蓋掉、變成全空
    const mounted: { top: number; height: number | '100%'; rows: '' | [from: number, to: number] }[] = []
    // 目前看得到的那幾列底下再墊一塊不透明的板,自己一層:瀏覽器就跳過底下被擋住的骨架,每一張畫面少疊一層。
    // 只墊看得到的那幾列:它們的磚是畫好了才換上來的;之後才捲進來的列,磚還沒畫好時照樣看得到骨架
    let plate: { top: number; height: number } | undefined
    if (useVirtual && rowVirtualItems[0]) {
      const total = virtualizer.getTotalSize()
      rowVirtualItems.forEach((item) => {
        const seg = mounted[mounted.length - 1]
        if (seg?.rows[1] === item.index - 1) { seg.height = item.end - seg.top; (seg.rows as number[])[1] = item.index }
        else mounted.push({ top: item.start, height: item.size, rows: [item.index, item.index] })
      })
      const seen = virtualizer.range, inSight = seen ? rowVirtualItems.filter((item) => item.index >= seen.startIndex && item.index <= seen.endIndex) : []
      const last = inSight[inSight.length - 1]
      if (last && last.index - inSight[0].index === inSight.length - 1) plate = { top: inSight[0].start, height: last.end - inSight[0].start }
      bands.push({ key: 'under', top: agHeaderH, height: underSkeletonHeight(total, (virtualizer.scrollRect?.height ?? 0) - agHeaderH) })
      if (!('ScrollTimeline' in window)) bands.push({ key: 'all', top: 0, height: total })
    }
    // 30 列以內整張直接畫的短表也墊:捲之前看不到的那幾列瀏覽器還沒畫,一次捲到底會先閃一格空白(BL-1485)。
    // 捲得動才鋪;底只要一整塊,列有多高都蓋得滿。
    // 短表留著瀏覽器的捲動錨定,所以骨架與底都標「不當基準」(overflow-anchor):被挑中的話,上方的列變高時畫面會跳
    const shortScrolls = !useVirtual && hasVOverflow && hasHeightConstraint && rows.length > 0
    if (shortScrolls) {
      mounted.push({ top: 0, height: '100%', rows: '' })
      // `short`:短表的骨架帶多帶一個記號,WebKit 上由 data-table.css 整塊收掉(BL-1530)
      bands.push({ key: 'under', top: agHeaderH, height: scrollGeomRef.current.height, short: true })
      if (!('ScrollTimeline' in window)) bands.push({ key: 'all', top: 0, height: '100%', short: true })
    }
    // 載入中(loadingBody,BL-723):整個列區一條骨架帶,高度照 data-table.spec.md「十三、狀態處理職責邊界」的列數規則 ——
    // 有分頁 = 每頁筆數(有高度上限時不超過上限);有高度上限 = 剛好填滿上限(捲動盒的上限扣掉表頭與佔版面的橫向捲軸,同下方捲動盒 maxHeight 的算式);
    // 都沒有 = LOADING_SKELETON_ROWS 列。填滿父層(isFillHeight)在量到格子之前先畫 LOADING_SKELETON_ROWS 列,量到後(`--dt-fill-h`)填滿。
    const rowsTall = (n: number) => n * pitch
    const loadingHeight: number | string = !loadingBody ? 0
      : isFillHeight ? `max(${pitch}px, var(--dt-fill-h, ${rowsTall(LOADING_SKELETON_ROWS) + proxyInFlowH + agHeaderH}px) - ${proxyInFlowH + agHeaderH}px)`
        : paginationEnabled ? (hasHeightConstraint ? `min(${rowsTall(pageSizeState)}px, calc(${height} - ${proxyInFlowH}px))` : rowsTall(pageSizeState))
          : hasHeightConstraint ? `calc(${height} - ${proxyInFlowH}px)` : rowsTall(LOADING_SKELETON_ROWS)
    if (loadingBody) bands.push({ key: 'loading', top: 0, height: loadingHeight })
    // 這一區的骨架帶:每帶一個 <svg> = 列底線 + 每種對齊一個群組(資料欄靠左 / 置右 / 置中、系統欄;靠左與系統欄兩組恆畫,置右 / 置中只在有那種欄時畫)。為什麼是這個結構 → unmountedSkeletonStyle 檔頭「結構上有三件事不能改」
    // 載入中照 Skeleton 脈動(skeleton.tsx 同一組 class;只有一個元素、動的是透明度,合成器做,不重畫);捲動時的那一塊不脈動(skeleton.spec.md「A11y 預設」「動畫」的例外:一次很多格、只活幾十到幾百毫秒的佔位)
    const skeletonBands = (cols: typeof leftCols) => bands.map(({ key, top, height, short, under = key === 'under', loading = key === 'loading' }: { key: string; top: number; height: number | string; short?: boolean; under?: boolean; loading?: boolean }) => {
      const { divider, groups } = unmountedSkeletonStyle(cols, resolvedWidths, pitch, !loading)
      return (
        <div
          key={key}
          aria-hidden
          data-row-shell-band={key}
          data-row-shell-short={short ? '' : undefined}
          className={cn(under ? 'w-full overflow-clip' : 'absolute left-0 w-full', loading && 'animate-pulse motion-reduce:animate-none')}
          style={{ top, height, pointerEvents: 'none', overflowAnchor: 'none', containerType: 'inline-size' as React.CSSProperties['containerType'], ...(under && { position: 'sticky', marginBottom: `-${height}px` }) }}
        >
          {/* `all` 先鋪一塊不透明的底,蓋住墊在下面的 `under`,兩份骨架不會疊在一起(左右各讓 1px 的理由同 mounted) */}
          {!under && !loading && <div className="dtMountedGround absolute inset-y-0 inset-x-px" />}
          {/* 載入中而且有外框:少畫最後 1px,最後一列的底線不貼著外框變兩條(同資料列「加框時最後一行底線去掉」) */}
          <SkeletonFilm ground={under && cols !== centerCols} cycle={under ? SKELETON_CYCLE * pitch : 0} total={under ? (useVirtual ? virtualizer.getTotalSize() : rows.length * pitch) : 0} height={loading && bordered !== false ? 'calc(100% - 1px)' : undefined}>
            <svg className="block size-full" shapeRendering="crispEdges">
              {/* 捲動時列底線左右各短 2px:蓋住列的底左右各讓 1px(下方 mounted),停住時才不會從那 1px 露出來 */}
              <line x1="50%" x2="50%" y1="0" y2="100%" style={loading ? divider : { ...divider, strokeWidth: 'calc(100cqw - 4px)' }} />
              {groups.map((g) => (
                <g key={g.key} data-skeleton-group={g.key} style={g.shift}>
                  {g.lines.map((l, i) => <line key={i} x1={l.x} x2={l.x} y1="0" y2="100%" style={l.style} />)}
                </g>
              ))}
            </svg>
          </SkeletonFilm>
        </div>
      )
    })
    // 一個面板的內容:這一區的骨架帶 + 這一區的列
    const panelRows = (cols: typeof leftCols, out: Map<number, React.ReactNode>) => (
      <>
        {skeletonBands(cols)}
        {plate && <div key="plate" aria-hidden data-row-shell-plate="" className="dtMountedGround absolute inset-x-0" style={{ ...plate, pointerEvents: 'none', willChange: 'transform' }} />}
        {/* 釘選欄的列那一層從最頂鋪到底:只包住掛著的列時,每換一批列起點就移,整層的磚重畫,左右兩區比中間慢一步、露出骨架。
            瀏覽器照畫得到的範圍決定那一層多大,所以左緣要有一條真的會畫、看不出來的線。中間那一層很寬,撐高反而讓捲動變慢,不加 */}
        {cols !== centerCols && mounted.length > 0 && <div key="span" aria-hidden data-row-shell-span="" className="absolute inset-0" style={{ borderLeft: '1px solid color-mix(in srgb, var(--canvas) 1%, transparent)', pointerEvents: 'none' }} />}
        {mounted.map(({ rows: span, ...seg }, i) => <div key={`cover-${i}`} aria-hidden data-row-shell-cover={span} className="dtMountedGround absolute isolate inset-x-px" style={{ ...seg, pointerEvents: 'none', overflowAnchor: 'none' }} />)}
        {[...out.values()]}
      </>
    )
    const rowgroup = (
      // 載入中這個 rowgroup 裡還沒有列(只有 aria-hidden 的骨架帶):標忙碌 = 「還沒有必要的子節點」是正在載入
      //(WAI-ARIA 1.2 aria-busy;axe-core 4.11 aria-required-children 對 aria-busy="true" 的元素放行)
      <div ref={rowsContainerRef} role="rowgroup" aria-busy={loadingBody || undefined} data-datatable-rows="" className="relative flex" style={{ isolation: 'isolate', height: useVirtual ? virtualizer.getTotalSize() : loadingBody ? loadingHeight : undefined }}>
        {hasLeft && (
          <div ref={pinnedLeftBind} data-datatable-panel="left" className="dtStickyLane" style={{ position: 'sticky', left: 0, zIndex: 3, width: leftWidth, flex: '0 0 auto' }}>{panelRows(leftCols, L)}</div>
        )}
        {/* 中間 lane 自成堆疊層:裡面再高的層級(編輯格的 z-10)都留在 lane 裡,橫捲到釘選 lane(z 3)底下時蓋得住 ——
            2026-12-23 前沒有這層,選中 / 編輯中的格浮在釘選欄上面(以前三區各自裁切,擋得住)。 */}
        <div data-datatable-panel="center" className="relative" style={{ isolation: 'isolate', flex: '1 0 auto', minWidth: centerColsWidth + vT }}>{panelRows(centerCols, C)}</div>
        {hasRight && (
          <div ref={pinnedRightBind} data-datatable-panel="right" className="dtStickyLane" style={{ position: 'sticky', right: pinnedRight, zIndex: 3, width: rightWidth, flex: '0 0 auto' }}>{panelRows(rightCols, R)}</div>
        )}
        {hasRight && pinnedRightBacking}
      </div>
    )
    // 自訂格裡沒寫 size 的欄位控件與評分跟表格尺寸(BL-1228);內建型別的格自己有一層(cell-registry.tsx buildCellWithSurface)
    const body = (
      <FieldSurfaceSizeProvider size={size} kind="content">
        {rowgroup}
        <WhileMounted start={watchRowsContainer} />
      </FieldSurfaceSizeProvider>
    )
    // 三層一直包著(不是虛擬捲動時 = 沒在捲):只在虛擬捲動時才包的話,列數過門檻那一刻是另一棵樹,每一列都重掛,正在打的字就不見(BL-1347)
    return <RowScrollMountFullContext.Provider value={rowMountFullRef}><RowScrollOpenCardContext.Provider value={scrollOpenCardRowId}><TableScrollProvider isScrolling={useVirtual && virtualizer.isScrolling}>{body}</TableScrollProvider></RowScrollOpenCardContext.Provider></RowScrollMountFullContext.Provider>
  }

  // 試算表模式此刻有沒有格游標 —— 有:焦點框由格游標畫(interaction layer 的 SelectionRing),根節點不畫;
  // 沒有(勾選列模式、Esc 清掉游標之後):根節點畫。兩者不同時出現(見根節點 className 註解)。
  //
  // 2026-09-26(M37):「有游標」要量的性質是**游標格此刻畫得出來**,不是「`selectedCellId` 還有值」。
  // 兩者分開的時候:游標所在的列被篩掉 / 換頁 / 刪掉 —— id 還在,格卻不在列模型裡,格上沒框、根節點也不畫
  // → 鍵盤聚焦零指示(WCAG 2.4.7)。所以判準改成「游標的列在目前的列模型裡」,懸空的 id 由下面的 effect 清掉。
  // (虛擬捲動把列暫時卸載不算消失:列還在模型裡,游標仍有效;鍵盤移動 / Tab 回表時由下面的「捲進可視範圍」接住。)
  // 2026-10-07 補同族的另一半(M10;獨立驗證抓到):游標所在的**欄**被隱藏時同樣懸空 —— 列還在、欄不在可見欄裡,格一樣畫不出來,
  // 而鍵盤 handler 開頭 `curColIdx < 0` 就 return,連 Esc 都走不到;根節點卻仍以「有游標」宣告 Esc 層(下方 escapeLayerProps),
  // 放在 Dialog 裡按 Esc 五下都關不掉對話框(鍵盤陷阱,WCAG 2.1.2)。判準與 handler 同一條:列在列模型裡 **且** 欄在可見欄裡。
  const rowIndexById = React.useMemo(() => new Map(rows.map((r, i) => [r.id, i] as const)), [rows])
  const cursorAt = selectedCellId != null ? splitCellId(selectedCellId) : []
  const cursorRowIndex = rowIndexById.get(cursorAt[0])
  // 可見欄與鍵盤 handler 同一份(`getVisibleLeafColumns` 扣掉勾選欄),TanStack 自己依 columnVisibility / columnOrder memo
  const cursorColVisible = table.getVisibleLeafColumns().some((c) => c.id !== SELECT_COL_ID && c.id === cursorAt[1])
  const cursorDrawable = cursorRowIndex != null && cursorColVisible
  const hasCellCursor = spreadsheetMode && cursorDrawable
  React.useEffect(() => {
    if (selectedCellId == null || cursorDrawable) return
    moveCellCursor(null)
  }, [selectedCellId, cursorDrawable, moveCellCursor])
  // 正在編輯的那一格同一條:列或欄不在畫面的資料裡了 = 取消編輯。編輯器跟著列拆掉、沒有人來結束它,留著的話方向鍵與 Ctrl+A 一直以為還在編輯,
  // 那一列回來時編輯框又自己打開、搶走焦點。
  // 那一格變成不能改也一樣,跟按 Esc 同一條路(焦點回到那一格);等到畫完才收的話,那之前離開會把字送出去
  useLayoutEffect(() => {
    if (editingCellId == null) return
    const row = rows[editingRowIndexesOf(editingCellId, [...rowIndexById.keys()], table.getVisibleLeafColumns().map((c) => c.id))[0]]
    const colId = row && editingCellId.slice(cellEditId(row.id, '').length)
    if (!row) {
      setEditingCellId(null)
      setEditingDraft(undefined)
      // 編輯器浮在格子上的那一種不在格子裡,拆列、拆欄時接不到它:收掉之後焦點回表格本身
      const floating = tableRef.current?.querySelector('[data-active-editor-host],[data-active-editor-host-scaffold]'), home = () => tableRef.current && focusableContainer(tableRef.current)
      if (floating) {
        claimLanding(floating, home)
        requestAnimationFrame(() => { if (isFocusLost(document.activeElement, tableRef.current)) home()?.focus(NO_SCROLL) })
      }
    } else if (!isCellEditable(columnMetaOf(table, colId), row.original)) cancelCellEdit(row.id, colId)
  }, [editingCellId, rowIndexById, rows, table, columns, columnVisibilityKey, cancelCellEdit])
  // 游標格捲進可視範圍(鍵盤移動、Tab 進表、編輯退出還原)——
  // 游標到了看不到的地方等於沒有游標。只動 centerBody 的 scrollTop / scrollLeft(兩側釘住的面板由 onCenterBodyScroll 同步,
  // 不對格子呼叫 scrollIntoView —— 那會直接捲 overflow:hidden 的側面板,繞過同步)。
  // 虛擬捲動下游標格還沒掛上 → 直向請虛擬化器捲到那一列,橫向照表頭捲到那一欄;掛上之後不會再對一次。
  // 捲的那一支(scrollCellIntoView)與公開的 focusCell 共用(2026-11-29 H12;回傳「那一格此刻掛上了沒」)。
  /** 中間的東西(`c`)被左右釘選欄蓋住時,橫捲到看得到;可視窗 = 捲動盒扣掉左右釘選寬與直捲軸寬,寫入走 applyScrollX。`from` = 從哪個位置起算 */
  const revealX = React.useCallback((body: HTMLElement, b: DOMRect, c: DOMRect, from: number) => {
    const kx = b.width / body.offsetWidth || 1
    const viewLeft = b.left + (body.clientLeft + leftWidthRef.current) * kx
    const viewRight = b.left + (body.clientLeft + body.clientWidth - rightWidthRef.current - vScrollbarSpacer) * kx
    if (c.left < viewLeft) applyScrollX(from - (viewLeft - c.left) / kx)
    else if (c.right > viewRight) applyScrollX(from + Math.min(c.right - viewRight, c.left - viewLeft) / kx)
  }, [applyScrollX, vScrollbarSpacer])
  const scrollCellIntoView = React.useCallback((cellId: string, rowIndex: number, [down, right]: readonly [number, number] = [1, 1]): HTMLElement | null => {
    const body = centerBodyRef.current; const root = tableRef.current
    if (!body || !root) return null
    const cell = ownCell(root, cellId); const b = body.getBoundingClientRect()
    // 橫向量表頭那一格:表頭一直在、跟下面的格同寬同位置,那一列還沒掛上也量得到(等列掛上再捲的話沒有人會再叫一次,停在看不到的欄,BL-1640)。
    // 只在中間那一區找:釘選欄恆在可視區,不捲。AG Grid 37.0.0 也是分開的兩件事:`ensureCellVisible` 先捲到列、
    // 再捲到欄,欄的位置從欄寬算、不看格在不在(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/navigation/navigationService.ts#L924-L941)
    const head = right && centerHeaderRef.current?.querySelector(`[data-column-id="${attrValue(splitCellId(cellId)[1])}"]`)
    if (head) revealX(body, b, head.getBoundingClientRect(), scrollXRef.current)
    if (!cell) { if (down && useVirtual) virtualizer.scrollToIndex(rowIndex, { align: 'auto' }) }
    else if (down) {
      const c = cell.getBoundingClientRect()
      // 畫面座標的差要換回 CSS px 才能當捲動量(祖先縮放時兩者差一個倍率;同檔頭 layoutBoxHeight 的理由,2026-10-13 Q2c 同族)
      const ky = b.height / body.offsetHeight || 1
      // 單盒結構:表頭在捲動盒裡黏頂,列的可視窗從表頭下緣開始
      const top = b.top + agHeaderH * ky
      if (c.top < top) body.scrollTop -= (top - c.top) / ky
      else if (c.bottom > b.bottom) body.scrollTop += (c.bottom - b.bottom) / ky
    }
    return cell
  }, [useVirtual, virtualizer, revealX, agHeaderH])
  useLayoutEffect(() => {
    if (!spreadsheetMode || selectedCellId == null || cursorRowIndex == null) return
    scrollCellIntoView(selectedCellId, cursorRowIndex)
  }, [spreadsheetMode, selectedCellId, cursorRowIndex, scrollCellIntoView])
  // Tab 到中間面板裡被釘選區蓋住的格內控件(BL-011 第 2 步):瀏覽器的焦點捲動只保證它在捲動盒的內容盒裡,
  // 而三區同在一個捲動盒,被左 / 右釘選區蓋住的那段在瀏覽器眼中「看得到」→ 不會捲。這裡補上中間可視窗的那一段。
  // 中間表頭裡的控件(排序鈕、欄位選單)同理,捲的是那個控件本身(2026-12-23)。
  const revealFocusedCenterCell = (e: React.FocusEvent<HTMLDivElement>) => {
    const t = e.target
    if (!(t instanceof HTMLElement) || !t.closest('[data-datatable-panel="center"], [data-datatable-header-panel="center"]') || maxScrollXRef.current <= 0) return
    // 指標按下時，聚焦不能把正在點的格子移出指標下方。觸控的相容滑鼠事件也由同一份追蹤處理。
    if (pointerPressActive(t.ownerDocument)) return
    const body = e.currentTarget
    // 從捲動盒此刻的位置算,不讀 scrollXRef:瀏覽器先替焦點捲過才發這個事件,scroll 事件還沒到,那份記的是捲之前的 ——
    // 拿它算會把瀏覽器剛讓出來的又捲回去(點進編輯 100 → 12 → 88,格子照樣被蓋住;BL-1355)
    revealX(body, body.getBoundingClientRect(), (t.closest<HTMLElement>('[data-cell-id]') ?? t).getBoundingClientRect(), body.scrollLeft)
  }
  // ── 公開的 focusCell(`apiRef`,2026-11-29 工作區 H12;data-table.spec.md「Focus」段)──
  // 不另存一份「被聚焦的格」:試算表模式寫的就是格游標(selectedCellId,同點一下那一格),一般模式直接把 DOM 焦點放到那一格的
  // Tab 停靠點 / 格裡第一個控件(同 Tab 走到那裡)。請求放在 state,等這一輪 commit 完再放焦點 —— 試算表模式根節點的 onFocus
  // 要看到已經寫好的格游標(否則它會把游標設成第一格);虛擬捲動時那一格還沒掛上,逐幀等它掛上(上限 30 幀,掛不上就放棄)。
  // 試算表的 Enter / F2 也走這裡(帶 `enter`):焦點給格裡第一個控件,沒有控件就叫 `enter` 進編輯;等的途中格游標走到別格 = 作廢。
  // 一次請求只放一次焦點:放好或放棄就記下(handledCellFocusRef)。之後換尺寸、換密度讓這個 effect 重跑時,不再把焦點從別處搶回來。
  const [cellFocusRequest, setCellFocusRequest] = React.useState<{ cellId: string; rowIndex: number; rolling?: boolean; enter?: () => void } | null>(null)
  const handledCellFocusRef = React.useRef<typeof cellFocusRequest>(null)
  React.useEffect(() => {
    if (!cellFocusRequest || handledCellFocusRef.current === cellFocusRequest) return
    const { cellId, rowIndex, rolling, enter } = cellFocusRequest
    const toRoot = spreadsheetMode && !enter
    let frames = 0
    let raf = 0
    const attempt = () => {
      const root = tableRef.current
      if (!root || (enter && rangeAnchorRef.current !== cellId)) return setCellFocusRequest(null)
      // 試算表模式也在這裡捲一次:格游標本來就停在那一格時(使用者捲走了,產品再叫一次),上方那個 layout effect 不會再跑(BL-1640)
      const cell = scrollCellIntoView(cellId, rowIndex)
      if (!toRoot && !cell && ++frames < 30) { raf = requestAnimationFrame(attempt); return }
      handledCellFocusRef.current = cellFocusRequest
      if (toRoot) root.focus(NO_SCROLL)
      else if (cell) {
        const target = cell.tabIndex >= 0 ? cell : cell.querySelector<HTMLElement>(CELL_WIDGET_SELECTOR)
        if (target) target.focus(NO_SCROLL)
        else enter?.()
        if (rolling) settleScroll(centerBodyRef.current!, shellRef, () => scrollCellIntoView(cellId, rowIndex))
      }
    }
    attempt()
    return () => cancelAnimationFrame(raf)
  }, [cellFocusRequest, spreadsheetMode, scrollCellIntoView, rangeAnchorRef])
  React.useImperativeHandle(apiRef, () => ({
    focusCell: (rowId: string, columnId: string) => {
      const rowIndex = rowIndexById.get(rowId)
      const columnVisible = table.getVisibleLeafColumns().some((c) => c.id === columnId && !isSystemColumn(c.id))
      if (rowIndex == null || !columnVisible) return false
      const cellId = `${rowId}:${columnId}`
      if (spreadsheetMode) moveCellCursor(cellId)
      setCellFocusRequest({ cellId, rowIndex, rolling: nowMs() - shellRef.current.rollAt! < 300 })
      return true
    },
  }), [rowIndexById, table, spreadsheetMode, moveCellCursor])
  // 焦點此刻在不在「格線區」:表格根節點本身、某一格裡(含格內控件,例:勾選框;控件自己畫框時格游標框由 data-table.css 收起)、或浮層編輯器裡。
  // 表頭控件(排序區、⌄ 欄位選單)雖在根節點底下,但不算 —— 焦點到那裡時格游標框要收起(見根節點 onFocus / onBlur)。
  const isGridFocusTarget = (root: HTMLElement, el: EventTarget | null): boolean =>
    el instanceof Element && (el === root || (root.contains(el) && el.closest('[role="gridcell"], [data-active-editor-host]') != null))
  // 持有焦點的格被虛擬捲動卸載時瀏覽器不一定發 blur(焦點靜靜掉到 body),`gridHasFocus` 會停在 true;
  // 之後游標格捲回畫面,框會畫著但焦點不在 —— 每次虛擬列集合變動後對一次 document.activeElement。
  // `rows` 也列進來:非虛擬模式下列集合只隨 rows 變(列被資料變動 / 篩選卸載時同樣不發 blur);先前非虛擬模式的
  // `rowVirtualItems` 是每 render 新的 `[]`,這個 effect 因此每次 render 都跑、順便蓋到這種情況,改成穩定常數後由 rows 明確承接。
  React.useEffect(() => {
    if (!gridHasFocus) return
    const root = tableRef.current
    if (root && !isGridFocusTarget(root, document.activeElement)) setGridHasFocus(false)
  }, [gridHasFocus, rowVirtualItems, rows])

  // **根節點與中間捲動區成了連續兩站 → 根節點讓位**(2026-12-08,BL-360;工程判斷【AI 推導,user 沒有談過】):
  // 勾選模式根節點是 Tab 停點(Cmd/Ctrl+A、Esc),中間捲動區捲得動時也是(`centerTabStop`)。兩者之間通常隔著全選框 / 表頭控件 / 列的勾選框,
  // 但什麼都沒有時(沒有可選的列、表頭沒有可聚焦控件、單選還沒聚焦過任何一列)就是同一張表連按兩下 Tab 才進到內容。
  // 擇一留捲動區:它捲得動,而 Cmd/Ctrl+A、Esc 從它冒泡到根節點的 onKeyDown 照樣生效(2026-12-08 實測;Esc 與焦點在勾選框上時同一條:
  // 根節點的 Esc 層是 `self`,放在對話框裡時這一下先關對話框)—— 根節點能做的它都做得到。
  // 世界級同向:一個元件一個容器層停點、停點落在內容上 —— W3C APG grid「Only one of the focusable elements contained by the grid is included
  // in the page tab sequence」(https://www.w3.org/WAI/ARIA/apg/patterns/grid/);MUI X 根節點不可聚焦,捲動盒在 Firefox 還特地設 tabIndex -1
  // 擋掉瀏覽器自動停點(8.5.0 `getScrollerProps` 的 `tabIndex: platform.isFirefox ? -1 : undefined`,
  // https://github.com/mui/mui-x/blob/v8.5.0/packages/x-data-grid/src/hooks/features/virtualization/useGridVirtualScroller.tsx#L721-L723),停點在格上。跳過的做法照 AG Grid 的 tab guard:按 Tab 當下改掉邊界上的停點 / 焦點,
  // 讓瀏覽器預設的 Tab 跳過它(原始碼註解「to avoid the browser tabbing to the tab guard from inside the component」,
  // https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/widgets/tabGuardCtrl.ts#L256-L289;
  // 要把焦點送出容器時先聚焦邊界那一格,同檔 #L312-L331 `forceFocusOutOfContainer`)。
  // 判準在按鍵 / 聚焦當下讀 DOM(不另存狀態):勾選框 / 單選鈕 / 表頭控件誰在 Tab 路上,在 DOM 上讀最直接(單選鈕的停點 2026-12-10 BL-366 起由 `radioTabStopId` 給)。
  const hasTabStopBetween = (root: HTMLElement, center: HTMLElement): boolean => {
    const box = centerBodyRef.current
    for (const el of root.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]')) {
      if (el === center || (center.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return false
      // 捲動盒裡 DOM 排在停點之前、Tab 順序卻在停點之後的(bodyTabOrder)不算「之間」。認自己這張表的區塊,不用選擇器往外找:
      // 這張表若放在另一張表的格子裡,往外找會認到外層那張,自己的全選框與列勾選框全被當成在停點之後、整段跳過
      if (box?.contains(el) && !isBeforeScrollStop(box, el)) continue
      if (el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert]') && el.getClientRects().length > 0) return true
    }
    return false
  }
  // 從表外用 Tab 進到根節點、下一站就是捲動區 → 直接把焦點交給捲動區。從表內倒退回來(Shift+Tab)與滑鼠點空白處不轉。
  const yieldRootToScrollStop = (e: React.FocusEvent<HTMLDivElement>) => {
    const root = e.currentTarget
    const center = scrollStopRef.current
    if (!centerTabStop || !center || e.target !== root) return
    if (e.relatedTarget instanceof Node && root.contains(e.relatedTarget)) return
    if (!root.matches(':focus-visible') || hasTabStopBetween(root, center)) return
    center.focus(NO_SCROLL)
  }
  // 在捲動區按 Shift+Tab、上一站就是根節點 → 先把焦點放到根節點,瀏覽器預設的 Shift+Tab 接著從根節點往前走一站 = 跳過根節點
  // (根節點的 onFocus 看到 relatedTarget 在表內,不會又轉回來)。
  const skipRootOnShiftTab = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !e.shiftKey || e.target !== e.currentTarget) return
    const root = tableRef.current
    if (root && !hasTabStopBetween(root, e.currentTarget)) root.focus(NO_SCROLL)
  }
  // 2026-12-13 BL-011 第 2 步:捲動盒是 overflow-x: hidden(橫向由 applyScrollX 寫),瀏覽器不會替聚焦的捲動盒做
  // ←/→ 橫捲 —— 這裡補上,與聚焦捲動區按方向鍵的原生行為一致(直向的鍵在聚焦捲動區時也由這裡代捲,見下)。
  // 只處理捲動盒自己有焦點的時候;格子裡的方向鍵(試算表移格、控件)不經過這裡。
  // 單盒結構:Tab 停點(scrollStopRef)不是捲動盒本身(捲動盒裡還有表頭與列勾選框,停點放在它們之後才能維持 main 的 Tab 順序),
  // 所以聚焦捲動區時的方向鍵 / PageUp / PageDown / Home / End / 空白鍵由這裡代為捲動盒 —— 步距取瀏覽器原生的量級
  // (直向一格 = 一列高的量級 KEYBOARD_HSCROLL_PX;一頁 = 可視列區高扣一列,同瀏覽器「保留一點重疊」的翻頁)。
  // 虛擬捲動、焦點在列裡(剛勾完的勾選框、連結)按住 PageUp / PageDown:重複鍵也由這裡捲。瀏覽器自己捲會跑動畫,位置走在換列前面,按住時整片只剩骨架底(2026-12-30)。
  // AG Grid 37.0.0 不管焦點在哪一格都由表格翻頁、到頭尾
  // (`navigationService.ts` onPageDown、onHomeOrEndKey,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/navigation/navigationService.ts)。
  // 按一次不接:照舊由瀏覽器滑,馬上就動;自己捲要等整頁的列畫完。打字的地方、格裡自己還捲得動的盒子照舊是它們自己的。
  // 虛擬捲動,往最上面、最下面的鍵直接到、不跑動畫。瀏覽器自己捲的話會到不了:翻頁的動畫剛跑完、主執行緒還在換列時,瀏覽器會丟掉接著來的這一個鍵(BL-1614);
  // 列高不一時,一路經過的列第一次量到真高、位置跟著補,動畫停在半路。往下寫一次 `scrollTop`
  // 也不夠,底下那幾列量到真高後底又往下移 → 用虛擬化器捲到第一列、最後一列(focusCell 同一支):每一格照新的高再對一次,到位才停,使用者自己捲就停手。
  // 之後載入更多不會跟著往下跑(認的是按的當下那一列)。打字的地方、選單、格裡自己還捲得動的盒子各用自己的 Home / End。
  // 翻頁的動畫還沒跑完就按,剩下的距離由 settleScroll 收掉(2027-01-02)
  // 焦點在停點或表格最外層(`own`)時瀏覽器捲的不是這個盒子,不虛擬的表也由這裡接
  const onScrollerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const from = e.target as Element, box = centerBodyRef.current, own = from === e.currentTarget
    const end = e.key === 'End' || (e.metaKey && e.key === 'ArrowDown'), edge = end || e.key === 'Home' || (e.metaKey && e.key === 'ArrowUp')
    // 焦點在列裡、減少動態:瀏覽器自己捲也是一次到位。跑動畫時位置一直在走,照樣分批;不捲動的鍵、打字不算(2026-12-29)
    if (/^(Page|Home|End)/.test(e.key) && !isTextEntryElement(from)) {
      shellRef.current.rollAt = nowMs() // 動畫還沒動,focusCell 也要知道
      if (smoothUnlessReduced() === 'auto') noteDriven(shellRef)
    }
    // 讀原生的那一份:選單鈕按著 Ctrl / ⌘ 時只把 React 那一份標成處理過(lib/modifier-keys.ts),瀏覽器照樣會捲
    const off = e.nativeEvent.defaultPrevented || e.shiftKey
    if (!box || (!own && (off || isTextEntryElement(from) || from.matches('[type="range"]')))) return
    let dy = 0
    if (edge) {
      // 一次捲一整份內容的高 = 一定到底(頂)
      if ((useVirtual || own) && !off && !e.altKey) dy = end ? box.scrollHeight : -box.scrollHeight
    } else if (!hasModifier(e) && (own || (useVirtual && e.repeat && /^Page/.test(e.key)))) {
      const [down, dir] = CELL_STEP[e.key] ?? [0, 0]
      if (dir) {
        const x = Math.min(maxScrollXRef.current, Math.max(0, scrollXRef.current + dir * KEYBOARD_HSCROLL_PX))
        if (Math.abs(x - scrollXRef.current) < 1) return
        e.preventDefault()
        applyScrollX(x)
        return
      }
      const page = Math.max(KEYBOARD_HSCROLL_PX, box.clientHeight - agHeaderH - KEYBOARD_HSCROLL_PX)
      dy = down * KEYBOARD_HSCROLL_PX || ({ PageDown: page, PageUp: -page, ' ': e.shiftKey ? -page : page }[e.key] ?? 0)
    }
    // 已經到底(頂、最左、最右)就不攔:交給瀏覽器接著捲外面的頁面,跟聚焦在原生捲動區上一樣(beta.167)
    if (!dy || scrollerFrom(own ? box : from, 'y', dy) !== box) return
    e.preventDefault()
    noteDriven(shellRef)
    if (edge && useVirtual) settleScroll(box, shellRef, () => virtualizer.scrollToIndex(end ? rows.length - 1 : 0, { align: end ? 'end' : 'start' }))
    else box.scrollTop += dy
  }
  // 這一格能打開編輯框:寫了 type、不是勾選框(boolean),能不能編輯只問 isCellEditable
  const cellOpensEditor = (rowId: string, colId: string): boolean => {
    const meta = columnMetaOf(table, colId)
    const row = table.getRowModel().rowsById[rowId]
    return !!row && !!meta?.type && meta.type !== 'boolean' && isCellEditable(meta, row.original)
  }
  // Single mode 用 RadioGroup wrap 整 table(Radix RadioGroup 用 context 傳遞 value/onValueChange;它的根不是 Tab 停點,BL-366)
  // Multi mode 不需 wrap(Checkbox 各自 controlled,不靠 context)
  const tableContent = (
    <div
      ref={composedTableRef}
      data-table-size={size}
      data-data-table-outer  // anchor for RowDragHandle Portal getBoundingClientRect (M25 invariant: outer 一定存在)
      // 邊緣標記(2026-11-17 A102):表格外框完整 = bounded region 的邊緣(layoutSpace.spec.md「region 子分類」bounded、規則 4 第 2 列)。
      // 放進會自己給上下內距的容器(DialogBody / SheetBody / SurfaceBody 等 data-layout-body)且是最後一個東西時,容器底自動 = loose
      // (tokens/layoutSpace/layoutSpace.css);後面接分頁列時最後一個是分頁列 —— 分頁列自己標 data-layout-region="control-row"
      // (下方 paginationBar;分頁列是最後一塊 → 容器底 = tight,不論後面接不接 footer:BL-081 接 footer、BL-082 整頁尺度)。
      data-layout-region="bounded"
      // 填滿高度(`isFillHeight`,height = 100% / 100vh)的直接標記,給量具認「這張表的高度跟著格子走」用。
      // 2026-11-06:捲軸可見閘的 E(格子縮 1–3px 後不得裁切)原本用「捲動盒有 inline maxHeight」代認填滿高度 ——
      // 固定 px 的上限也掛在中央表身的 inline maxHeight,E 於是量到固定高度的表(契約外)。
      data-dt-fill-height={isFillHeight ? '' : undefined}
      data-dt-yield={isFillHeight && showsPaginationBar ? '' : undefined}
      // 2026-05-12 fix(user 抓:為什麼按 shift 那麼容易會在 table 外圈出現一層藍色邊框(轉述)):
      // table outer tabIndex=0(spreadsheet keyboard nav needs)→ click 取得 focus →
      // browser default `:focus-visible` 來自 globals.css L63「outline: 2px solid var(--ring)」
      // → 整 table 藍框。Fix:`outline-none` 抑制 outer focus visual,cell selection rect
      // (SelectionRect z 2)IS the visual focus indicator per spreadsheet canonical
      // (focused cell own active border,
      // table 容器無 focus ring)。
      // 2026-09-07:**改成內描邊,不再抑制**。
      //
      // 2026-05-12 抑制它的理由是 user 抓到:按 shift 那麼容易會在 table **外圈**出現一層藍色邊框(轉述)。
      // 今天實測那個觸發條件**已經不存在**:一般點擊與 Shift+點擊都讓焦點落在列的核取方塊上,
      // 表格根節點根本不命中 `:focus-visible`;只有**鍵盤 Tab** 會(三種情境都量過)。
      // 而抑制的代價是:Tab 落在這裡時**什麼都不畫**,根節點與表內都沒有任何線索(WCAG 2.4.7)。
      // 那句既有註解說「儲存格選取框 IS the visual focus indicator」只在**已選過一格之後**才成立。
      //
      // 用**內**描邊而不是外描邊,正好避開原始抱怨的形狀 —— 框畫在表格邊框內側,不會在外圈多一圈。
      //
      // 2026-09-26:**試算表模式有格游標時,根節點不畫**(R21 第 5 題 (b):AI 建議、09-26 user 未另提 → AI 判讀照建議做;方向來自 user 原話「一個藍色focus ring 就已經夠顯眼了」)。
      // 這裡原本寫「外圈框與儲存格選取框兩者不衝突:一個說焦點在這張表,一個說游標在哪一格」—— 與正本相反:
      // `ds-canonical/references/focus-canonical.md` A 類把「DataTable 根」列為「框畫在被指到的那一項上、
      // 容器抑制瀏覽器預設外框」。實測 Tab 進表、點格後按 ↓,都同時出現根節點 2px 框 + 格上 1px 框(兩個焦點指示)。
      // 世界級同向(R21 實測):AG Grid 容器不畫、格「use a border only to indicate focus」
      // (https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_general.css#L409-L420)、
      // MUI X 根 `outline: 'none'`
      // (https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L184)。
      // 仍由根節點畫的兩種情況(否則焦點在表上卻什麼都看不到,WCAG 2.4.7):
      //   - 非 spreadsheet 的勾選列模式 —— 沒有格游標,根節點的框是唯一指示(見下方 A4);
      //   - spreadsheet 模式但此刻沒有任何格被指到(例:按 Esc 清掉格游標之後)。
      // 判準只有「此刻有沒有格游標」(`hasCellCursor`),所以根節點與格游標框恆只出現一個。
      // 格游標框本身也只在焦點在格線區裡時才畫(`gridHasFocus`,見下方 onFocus / onBlur):焦點移到表頭控件或離開表格,
      // 框收起、游標位置保留,Tab / Shift+Tab 回來原格重現 —— 否則表頭控件的焦點框與格游標框是兩個一模一樣的藍框。
      //
      // **A4 仍未關閉**:純選取模式仍然沒有**列**層級的游標(只有表格層級的框)。
      // 那還卡在:虛擬捲動下 activedescendant 目標必須真實存在、同一列在三面板各渲染一次
      // 故 IDREF 歸屬未定(`role=grid` 那個前提已於本日解除)。
      className={cn(
        // `relative`:外框四條細邊(`.dtFrameEdge`)與根節點焦點框的疊畫(data-table.css `[data-data-table-outer]::after`)以根節點為定位基準;根節點的直接子代只有 body-viewport(relative)、直捲軸頂端接指標的那一片(同樣以根節點定位)與互動層(fixed),定位基準不受影響
        tableFrameVariants({ bordered }), 'relative',
        // 在 Field 裡 = 整塊控件、寬 = 控件列寬(上方 fillsFieldControl;有分頁列時外層那一層也撐滿,見 composedContent)
        fillsFieldControl && 'w-full',
        hasCellCursor
          // @focus-suppress A — 試算表模式有格游標:焦點框畫在被指到的那一格,根節點不另畫(兩者不同時出現);承擔者:data-table-interaction-layer.tsx#CELL_RING_STYLES.selected
          ? 'focus-visible:outline-none'
          // `not-data-pointer-focus`(3f G-16):上方 2026-05-12 user 抓到的「按 shift…table 外圈…藍色邊框」2026-11-05 仍重現 ——
          // 點選取格空白處焦點落在這裡,再 Shift+點就出框(「觸發條件已經不存在」只量了點勾選框)。
          : 'focus-visible:not-data-pointer-focus:focus-ring-inset',
        className,
      )}
      // isFillHeight:`maxHeight: 100%`(不是 height:100%)— content 小 → outer = intrinsic
      // (hug rows);content 大或 window 縮 < content → outer cap 到 100% of parent。
      // 行為:**永遠 hug rows**,只在被約束時才 cap + body shrink + V scroll。
      // 簡單需求:有約束 → rows 沒超就 hug;超就 cap+scroll;RWD 同理。
      // 標準列高(BL-159):`--table-standard-row` 由 data-table.css `[data-table-size]` 在這個元素上宣告預設(= `--table-row-{size}`);
      // 傳了 standardRowHeight 才用行內樣式蓋(資料列的內距、列高與估計值讀它;表頭不讀 —— data-table.css「表頭格的上下內距」)。沒傳時行內樣式不變、畫面與改前相同
      // (列的 class 改成讀這個變數,DOM 的 class 字串跟改前不同)。
      // 每張表各自宣告 → 表格格子裡的表格不繼承外層的值。
      style={{ ...(isFillHeight && { maxHeight: height }), ...standardRowStyle, ...style }}
      // L5 分頁:aria-rowcount = 全集筆數非當頁(ARIA 規範;getPrePaginationRowModel = filter 後全集)+ 表頭一列;空表再 + 空狀態那一列(見 renderBodyRows)
      // 2026-09-07:**`spreadsheetMode` 時才宣稱 grid**。
      // ARIA 的 `grid` 是「容器管理鍵盤導覽、儲存格可聚焦」的複合元件;
      // spreadsheet 模式正是如此(方向鍵移動儲存格游標、Enter/F2 進編輯)。
      // 先前一律宣稱 `table` 卻同時掛 `tabIndex=0` + 方向鍵導覽 —— **宣稱與行為不一致**:
      // 螢幕閱讀器使用者被告知這是靜態表格,不會知道要按方向鍵,而且瀏覽模式會把方向鍵
      // 攔去朗讀而不是傳給我們。
      // 非 spreadsheet 的表格維持 `table`:那裡儲存格不可聚焦,宣稱 grid 會讓 AT 進入
      // 它提供不了的互動模式(比宣稱 table 更糟)。
      // 有子列時是 `treegrid`(層級 `aria-level`、展開 `aria-expanded` 只有它的列能帶);不是 spreadsheet 的樹狀表同樣維持 `table`:treegrid 也要求方向鍵。
      role={spreadsheetMode ? (isTreeGrid ? 'treegrid' : 'grid') : 'table'} aria-rowcount={(paginationEnabled ? table.getPrePaginatedRowModel().rows.length : rows.length) + (isEmpty ? 1 : 0) + headerDepth}
      // 載入中(loadingBody,BL-723):容器標忙碌、骨架帶 aria-hidden(skeleton.spec.md「A11y 預設」:loading region 的容器如 DataTable 設 aria-busy)
      aria-busy={loadingBody || undefined}
      // Phase 9 Issue 12 fix(2026-05-10 codex 抓):**single tabIndex prop**,合併 selection
      // 跟 spreadsheet 兩 path。React 在 dup props 只 keep last 是 silent regression risk。
      tabIndex={enabled || spreadsheetMode ? 0 : undefined}
      // 焦點就在最外層時,捲動鍵(End、Home、PageUp、PageDown、空白鍵)捲這張表;方向鍵不管(試算表移格,可勾選的表無作用)
      // 2026-05-10:`enabled || spreadsheetMode` — spreadsheet keyboard nav 跨 row-selection-disabled 場景也要 fire
      onKeyDown={enabled || spreadsheetMode ? (e) => { pointerFocusGuard.onKeyDown(e); tableKeyboardHandler(e); if (!e.defaultPrevented && (e.metaKey || !CELL_STEP[e.key])) onScrollerKeyDown(e) } : undefined}
      // 3f G-16:onFocus / onBlur 在下方各自的處理裡先呼叫
      onPointerDown={enabled || spreadsheetMode ? pointerFocusGuard.onPointerDown : undefined}
      // Esc 層宣告(2026-10-01;規則 keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」):此刻有格游標 / 列選取 → 根節點自己是一層
      //(格游標用 `hasCellCursor` = 游標格此刻畫得出來,與鍵盤 handler 能不能處理 Esc 同一條;2026-10-07 前用 `selectedCellId != null`,欄被隱藏時宣告了卻沒人處理)
      //(`self`:只有焦點就在根上才算;焦點進到格裡的控件時由那個控件自己宣告)。拖曳中的 Esc 由 lib/drag-announcements.ts useDragAccessibility 收下,
      // 格游標與浮層都不動
      {...escapeLayerProps((hasCellCursor && editingCellId == null) || (enabled && hasAnySelection), 'self')}
      // 2026-09-07:**Tab 進場就把游標放上去**。
      // 上面那段註解說「儲存格選取框 IS the visual focus indicator」—— 但那只在使用者
      // **已經選過一格之後**才成立。實測 Tab 落在這個根節點時,根節點自己不畫(outline-none)、
      // 表內也沒有任何東西被指示:**看得到焦點在表格上的線索是零**(WCAG 2.4.7)。
      // 這跟 TreeView 的 Tab 進場缺口是同一個病 —— 容器拿到焦點,但游標還沒初始化。
      // 判準同樣用瀏覽器自己的 `:focus-visible`:滑鼠點進來不初始化(那時使用者自己會點格子),
      // 鍵盤進來才給一個起點。
      //
      // 2026-09-26:**格游標框只在焦點在格線區裡時才畫**(`gridHasFocus`;AI 依 (b) 推導 —— (b)「只留一個焦點框」為 AI 建議、09-26 user 未另提 → AI 判讀照建議做,方向來自 user 原話「一個藍色focus ring 就已經夠顯眼了」)。
      // 焦點從根節點 Tab 到表頭控件、或離開表格時,框收起但**游標位置保留**(`selectedCellId` 不清),
      // Tab / Shift+Tab 回到根節點時原格重現 —— 修前那一刻是「表頭控件的焦點框 + 格游標框」兩個一模一樣的藍框。
      // 對齊資料表格派:格上的框只在格(或格內)有焦點時畫 —— AG Grid `.ag-cell-focus…:focus-within`
      // (https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L281-L291)、
      // MUI X `& .cell:focus`
      // (https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L266-L269)、
      // W3C APG `[role="gridcell"]:focus`
      // (https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/examples/css/dataGrids.css#L72-L78)。
      // 區間底色不受影響:它是選取,不是焦點。
      onFocus={spreadsheetMode ? (e) => {
        pointerFocusGuard.onFocus(e)
        setGridHasFocus(isGridFocusTarget(e.currentTarget, e.target))
        if (e.target !== e.currentTarget) {
          // **格游標跟著鍵盤焦點走**(2026-10-21,r1b NEW-1):在格裡的控件上按 Tab,焦點會走到別一格的控件(連結 → 鉛筆 → 下一列的勾選框),
          // 格游標若留在原格,畫面上就是兩格各一個藍色指示(原格的格游標框 + 新格控件的框),而且之後 Esc 回格導覽會跳到新格。
          // W3C APG grid「Editing and Navigating Inside a Cell」:"Tab: moves focus to the next widget in the grid" —— 焦點可以走,
          // 但 grid 的「目前格」要跟著它(同頁 "Only one of the focusable elements contained by the grid is included in the page tab sequence"
          // 的單一 Tab 停靠點是 future tier,data-table.spec.md 鍵盤段)。只認鍵盤來的焦點(`:focus-visible`):滑鼠點格裡的控件由
          // 格的點擊規則處理(Shift+點延伸區間要保住起點,不能在這裡重設)。編輯中不動(編輯器自己的焦點);勾選欄不是格游標走得到的欄,不動。
          const target = e.target as HTMLElement
          const ownerId = target.closest?.('[data-cell-id]')?.getAttribute('data-cell-id')
          if (ownerId && ownerId !== selectedCellId && editingCellId == null && e.currentTarget.contains(target)
            && splitCellId(ownerId)[1] !== SELECT_COL_ID && target.matches(':focus-visible')) {
            moveCellCursor(ownerId)
          }
          return
        }
        if (selectedCellId != null) return
        if (!e.currentTarget.matches(':focus-visible')) return
        const first = e.currentTarget.querySelector<HTMLElement>('[data-cell-id]')
        const id = first?.dataset.cellId
        if (id) { setSelectedCellId(id); setRangeAnchor(id) }
      } : enabled ? (e) => { pointerFocusGuard.onFocus(e); yieldRootToScrollStop(e) } : undefined}
      // 焦點離開格線區(到表頭控件、表外、或瀏覽器視窗失焦)→ 格游標框收起;在格線區內換位置由下一個 onFocus 決定。
      onBlur={spreadsheetMode ? (e) => {
        pointerFocusGuard.onBlur(e)
        if (!isGridFocusTarget(e.currentTarget, e.relatedTarget)) setGridHasFocus(false)
      } : enabled ? pointerFocusGuard.onBlur : undefined}
      {...enterLeaveHandlers}
      {...props}
    >
      {/* ══ BODY(單盒結構,照 AG Grid 37.0.0:一個捲動盒,表頭在盒裡黏頂;列分左 / 中 / 右三個面板,左右各一整塊黏住)══
           捲動盒的 maxHeight = 表身上限 + 表頭高(表頭在盒裡);水平捲軸是盒子下方的代理(AR44 的「H scrollbar 落在可視底部」由它保住)。
           body div 的 min-h-0 讓它在 outer flex column 內可被 flex shrink — 捲動盒的 maxHeight 才能 bind 到實際分配的高度。 */}
      {/* body 用 `min-h-0 min-w-0`(**不**用 flex-1)。
          flex-1 會強制 body 撐滿 outer = 不 hug content。預設 `flex: 0 1 auto` + min-h-0 =
          body intrinsic = content,被 outer maxHeight 約束時可 shrink 到 outer 分配空間。
          填滿高度時這一層也直排、上限寫在這一層,捲動盒在裡面自己縮(見上方「填滿高度(isFillHeight)的上限」)。 */}
      {/* 凍結邊界線畫在**列區外層**,不畫在釘選面板上(2026-09-04 第二次修正)。
          釘選面板自己是 `overflow-hidden`,而 `overflow` 的裁切邊是 **padding box** ——
          面板底部那條等同水平捲軸高的透明 border 在 padding box 之外,線無論怎麼負向延伸都畫不出來
          (前一版用 `bottom: calc(-1 * var(--dt-hscroll-gutter))` 是假宣稱:版面盒延伸了,像素沒有)。
          這一層不裁切也不捲動,高度就是三個面板的 border-box 高,線因此真的頂天立地。
          位置由 `--table-pinned-left-w` / `--table-pinned-right-w` 給,跟面板寬同一個 state,不可能對不齊。 */}
      <div
        ref={bodyRef}
        className={cn(
          // `overflow-clip`:內容的**方形**裁切(原本由根節點的圓角 `overflow-hidden` 裁;理由見本檔 tableFrameVariants)。
          // 用 clip 不用 hidden:不產生捲動盒,聚焦 / scrollIntoView 不會誤捲這一層。
          'relative overflow-clip min-h-0 min-w-0', isFillHeight && 'flex flex-col',
          // **三區都不自己畫底色**(2026-09-06 修 dark mode 捲軸接縫;同日第二次修正)。
          // `--surface` 在 dark 是半透明白 8%。原本只有兩個釘選面板宣告 `bg-surface`、中間捲動區沒有,
          // 於是底部那條捲軸帶在左右是「底 + 8%(面板)+ 8%(軌道)」、中間是「底 + 8%(軌道)」,
          // 亮度差約 60%,接縫肉眼可見(user 2026-09-06 圖二)。
          // **第一版把 `bg-surface` 搬到這一層是錯的** —— root 的 `tableFrameVariants`(本檔 cva 宣告)
          // 本來就宣告了 `bg-surface`,再加一層等於 body 疊兩層、而 header 列群組只有 root 一層,
          // dark mode 下表身比表頭亮(實測 root 與 body 皆 oklch(1 0 0 / .08),header 為 transparent)。
          // 正解:**三區都不畫,讓 root 既有的那一層透上來** —— 三區與 header 因此完全同層,
          // 接縫消失且不產生新的明暗差。**面板不得再各自宣告底色。**
          // 2026-12-14 單盒結構(照 AG Grid 37.0.0)的例外:左右釘選面板是 sticky、中間的列會從它們底下捲過去,所以面板必須不透明
          // (AG 的釘選 lane 同樣有底色,`_general.css#L345-L364`)。`.dtStickyLane` 畫的是「`--dt-underlay` 實底(預設 `--canvas`、浮層裡 `--surface-raised`)
          // + 一層 `--surface` + 中間那層 `bg-surface` 的 `--dt-underlay-tint`(沒有時是 none)」= root 那一層 surface 疊在它底下那些底上的顏色,
          // 不產生明暗差(data-table.css);這一層之外仍不畫。
          // 空表:表身沒有左右釘選區(只有跨全欄的那一格),凍結線只畫在表頭那一段,不從空狀態列畫到底(2026-11-26 C2)
          hasLeft && !isEmpty && 'dtLeftBoundary',
          hasRight && !isEmpty && 'dtRightBoundary',
        )}
        style={{
          ...(hasLeft ? { ['--table-pinned-left-w' as string]: `${leftWidth}px` } : {}),
          ...(hasRight ? { ['--table-pinned-right-w' as string]: `${rightWidth}px` } : {}),
          // 凍結線:右邊那條要讓過整表最右的直捲軸;兩條都停在代理捲軸上緣(捲軸不分段,線不穿過它)
          ['--table-vscroll-w' as string]: `${vScrollbarSpacer}px`,
          ['--table-hscroll-h' as string]: `${proxyInFlowH}px`,
        }}
      >
        <div
          ref={centerBodyRef}
          // **表身唯一的捲動盒**(單盒結構,照 AG Grid 37.0.0 `.ag-grid-viewport`:`overflow:auto`、原生捲軸藏起來,
          // https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L93-L117)。
          // 直 / 橫都由瀏覽器原生捲這個盒子(合成器捲整盒,表頭黏頂、釘選 lane sticky,零錯位、不靠 JS 同步);使用者看得到的捲軸是兩條代理(下方)。
          // `data-datatable-hscroll` 保留原名:量具與閘一直用它找「表身的捲動盒」(scrollTop / scrollLeft 的語意不變)。
          data-datatable-hscroll
          data-scrolls-y={hasVOverflow ? '' : undefined}
          /**
           * 捲動決策的**可觀測出口**(2026-09-11;預設不掛,`window.__DT_DEBUG_SHELL = true` 才出現):此刻掛幾列、捲得比重畫快了沒。
           * 這些值只活在 ref 裡,外面看不到;閘(overscan-adaptive、fast-scroll)與實機查問題都讀它。
           * 預設關閉:屬性變動會被 `data-table-scroll-cost.mjs` 的 R1 計數,不能無條件掛。
           */
          {...(typeof window !== 'undefined' && (window as unknown as { __DT_DEBUG_SHELL?: boolean }).__DT_DEBUG_SHELL
            ? { 'data-shell-state': shellState(shellRef.current) }
            : {})}
          // 捲動區的 Tab 停點不在這個盒子上(盒子裡依序是表頭與列,停點放盒子上會排在表頭控件之前),見下方 scrollStopRef。
          // Chrome 會自己把「裡面沒有可聚焦元素」的捲動盒排進 Tab 順序(https://developer.chrome.com/blog/keyboard-focusable-scrollers);
          // 這個盒子裡恆有表頭(可聚焦的排序 / 選單 / 欄寬把手)與列,沒有可聚焦元素時另有 scrollStopRef 這一站。
          onFocus={(e) => { revealFocusedCenterCell(e); onBodyFocusIn(e) }}
          onMouseDown={focusScrollStopOnCellPointer}
          // **不設 overscroll-behavior-x**(2026-12-23 拿掉 `contain`,回到 beta.167):Chromium 沿捲動鏈往上找誰來捲,碰到這一軸設了 contain、
          // 手勢又帶一點這一軸的量,就整條鏈斷在這裡 —— 觸控板往下捲頁面時手指微偏一點,表格橫向已經到底,連直向也不傳出去,整頁停住。
          // 要擋「橫滑到底 = 上一頁」的產品在 `html` 設(那裡是鏈的終點,直向照捲)。
          // 直向只在滑鼠停在釘選欄上、而且捲得動時設 `contain`(data-table.css `[data-pinned-pointer][data-scrolls-y]`),中間欄不設。
          // scroll-padding:瀏覽器的焦點捲動(Tab 到被表頭 / 釘選 lane 蓋住的格內控件)要讓過黏頂表頭與兩側 sticky lane。
          // data-covered-edges:同一組數字也告訴浮層「格子躲到那底下 = 看不到」,開著的選單跟著收(lib/overlay-anchor-visibility.ts)。
          data-covered-edges=""
          // 對齊不靠補償:欄寬由 `distributeColumnWidths` 算一次、header 與 body 寫同一個整數。
          className="min-w-0 overflow-auto" // @native-overflow-ok: DataTable 表身捲動盒(scroll-area.spec.md「何時用」DataTable 例外)
          // 高度:表頭在盒裡,所以盒高 = 表身上限 + 表頭高。isFillHeight 不寫在這裡:它在表身外層(bodyRef)裡自己縮;
          // 代理捲軸佔版面時(傳統捲軸)從高度上限扣掉它,整個表格高度與 main 相同。
          style={{
            ...(hasHeightConstraint && !isFillHeight && { maxHeight: `calc(${height} + ${agHeaderH - proxyInFlowH}px)` }),
            // 虛擬捲動時捲動位置由本檔換算(換密度、列高補償),瀏覽器的捲動錨定(CSS overflow-anchor)要關:它會挑盒子裡任何一塊當基準
            // (2026-12-24 挑到墊在列底下的底色),換密度表頭長高 8px 時再推一次,頂端那一列露出的比例就偏 8px。
            // MUI X DataGrid(GridRootStyles.ts `virtualScroller`)同樣關掉。沒有虛擬捲動的表照瀏覽器預設。
            ...(useVirtual && { overflowAnchor: 'none' as const }),
            // 三個寬高寫成自訂屬性:捲動盒的 scroll-padding 與黏在邊上那幾塊的 scroll-margin 讀同一組(data-table.css「黏住的不必讓」)
            ...({
              '--dt-cover-top': `${agHeaderH}px`,
              '--dt-cover-left': `${leftWidth}px`,
              '--dt-cover-right': `${rightWidth + vScrollbarSpacer}px`,
            } as React.CSSProperties),
            ...(editingLane && { [editingLane]: 0 }),
          }}
          onScroll={onCenterBodyScroll}
          onKeyDown={(e) => { onBodyTabKey(e); onScrollerKeyDown(e) }}
        >
          {/* 缺陷 S 的寬度觀測點 —— 0 高、不佔版面、不進無障礙樹。欄間線判準已改吃
              `data-dt-last-col` attribute(缺陷 M),不再依 DOM 位置,放哪裡都不會影響它。 */}
          <div ref={widthSentinelRef} role="presentation" aria-hidden className="h-0 w-full" />
          {/* 可捲內容(AG `.ag-grid-scrollable-area`:直向 flex、min-width / min-height 100%,
              https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L38-L100)。
              寬 = 左 + 中 + 右 + 直捲軸寬(右 lane 讓過直捲軸,見 renderLaneBody)。 */}
          <div className="dtScrollBackdrop relative flex flex-col" style={{ minWidth: '100%', width: colsWidth + vScrollbarSpacer }}>
            {/* 表頭:在捲動盒裡黏頂(AG 把 `.ag-header` 放進 `.ag-grid-pinned-top-rows`,那一區 `position:sticky; top:0; z-index:2`、不透明底:
                https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/gridHeaderComp.ts#L27-L28、
                https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L481-L494)。
                表頭列同樣分三條 lane:左右 sticky、z 3、不透明底(`theming/core/css/_header.css#L10-L38`),中間隨盒子原生橫捲 ——
                表頭與表身同一個捲動位移,沒有表頭自己的捲動盒、沒有 JS 同步。 */}
            <div role="rowgroup" className="flex dtHeaderRowGroup dtHeaderBand" style={{ position: 'sticky', top: 0, zIndex: 2, '--dt-header-cover': `${agHeaderH}px` } as React.CSSProperties}>
              {hasLeft && (
                <div data-datatable-header-panel="left" className={cn(headerPanel, 'dtStickyLane shrink-0 overflow-hidden dtPanelBoundaryRight')} style={{ width: leftWidth || undefined, position: 'sticky', left: 0, zIndex: 3 }}>
                  {renderHeaderRow(leftCols, false)}
                </div>
              )}
              <div ref={centerHeaderRef} data-datatable-header-panel="center" className={headerPanel} style={{ flex: '1 0 auto', minWidth: centerColsWidth + vScrollbarSpacer }}>
                {/* `overflow-x: clip`(2026-10-13,待辦總帳 Q2a):最後一欄的欄寬把手刻意往外凸 3px(resize-handle.tsx HIT_OUTSET),
                    不裁會讓可捲範圍多 3px。用 clip 不用 hidden:clip 不建立捲動容器、不影響垂直方向。 */}
                <div className={cn('overflow-x-clip', headerWraps && 'grid')} style={{ minWidth: centerColsWidth }}>
                  {renderHeaderRow(centerCols, false)}
                </div>
              </div>
              {hasRight && (
                <div
                  ref={rightHeaderRef}
                  data-datatable-header-panel="right"
                  className={cn(headerPanel, 'dtStickyLane shrink-0 overflow-hidden dtPanelBoundaryLeft')}
                  // 有 rowActions 時這裡是量測來源,**不能**寫死寬度(見 rightWidth 的說明);沒有 rowActions 時寫算出來的數字,與表身 lane 同源。
                  // 量測來源的寬 = 自己內容的寬(`max-content`,寫在 inline;有樣式時它是不縮不長的 flex 子項,寬本來就是這個值,畫面不變)。
                  // 單盒結構下它的外層寬 = 左 + 中 + 右,而「右」就是這裡量出來的:不寫的話,樣式還沒到(或沒載入)時它是佔滿外層的區塊,
                  // 量到的是整條外層寬 → 右 = 外層寬 → 外層再變寬,每一幀多一個中間區寬、停不下來(2026-12-17 escape-focus 閘的無樣式 harness 重現;
                  // main 的三容器沒有這條回饋:右面板的外層寬不含它自己)。
                  style={{ width: hasRowActions ? 'max-content' : rightWidth || undefined, position: 'sticky', right: pinnedRight, zIndex: 3 }}
                >
                  {renderHeaderRow(rightCols, true)}
                </div>
              )}
              {hasRight && pinnedRightBacking}
            </div>
            {isEmpty ? (
              // 空表:沒有左右釘選 lane,中間區撐成 L + C + R(捲動範圍與表頭相同);空狀態那一列一格見 renderBodyRows
              <div role="rowgroup">
                <div ref={centerPanelRef} data-datatable-panel="center" className="relative" style={{ minWidth: colsWidth }}>
                  {renderBodyRows(centerCols, true, false)}
                </div>
              </div>
            ) : renderLaneBody()}
            {/* 捲動區的 Tab 停點(單盒結構):放在列之後(DOM),Tab 順序同 main —— 表頭控件 → 列勾選框 → 捲動區。
                停點在捲動盒裡(axe scrollable-region-focusable 要捲動盒裡有可聚焦內容;Chrome 也就不會再自己把捲動盒排進 Tab 順序),
                `sticky bottom-0` + 0 大小:恆在可視範圍內,聚焦時瀏覽器不會為了它捲動。焦點框畫在捲動盒外的 dtScrollStopRing(同 main 中間捲動區的位置)。
                方向鍵 / 翻頁鍵由 onScrollerKeyDown 代為捲動盒。role="rowgroup" + 具名:focusable 的無 role 元素在 role="table" 底下是
                不合法的子節點(axe aria-required-children,2026-07-29 WM beta.95 錨例)。 */}
            {centerTabStop && (
              <div
                ref={scrollStopRef}
                role="rowgroup"
                tabIndex={0}
                aria-label={tableLabels.scrollRegion}
                data-datatable-scroll-stop=""
                // @focus-suppress C — 停點是 0 大小的 sticky 元素,自己畫不出框;框畫在與捲動區同形同大的框圖層 dtScrollStopRing(syncScrollStopRing 在停點 :focus-visible 時才標 data-visible);承擔者:data-table.tsx#SCROLL_STOP_RING_CLASS
                className="sticky bottom-0 h-0 w-0 shrink-0 outline-none"
                style={{ left: leftWidth, marginLeft: leftWidth }}
                onFocus={(e) => { pointerFocusGuard.onFocus(e); syncScrollStopRing(e) }}
                onBlur={(e) => { pointerFocusGuard.onBlur(e); syncScrollStopRing(e) }}
                onKeyDown={(e) => { pointerFocusGuard.onKeyDown(e); syncScrollStopRing(e); if (enabled) skipRootOnShiftTab(e); onScrollerKeyDown(e) }}
              />
            )}
          </div>
        </div>
        {/* 水平捲軸 = 原生代理捲動元素(AG Grid 37.0.0 `.ag-body-horizontal-scroll`,aria-hidden:
            https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/fakeHScrollComp.ts#L11-L20)。
            寬 = 整表寬扣掉直捲軸,跨過左右釘選區、不分段;內層寬 = 三區欄寬總和(捲動盒的內容另外多一段直捲軸寬,這條自己已經窄掉那一段,
            再加一次就會多捲一個直捲軸寬、滑塊到不了最右),所以可捲範圍與捲動盒相同。拖曳、點軌道、外觀都是瀏覽器原生的。
            `aria-hidden` + `tabIndex={-1}`:鍵盤捲動走捲動區的 Tab 停點與格游標,這條只給指標用。
            傳統捲軸(厚度 > 0)排在表身下方佔版面;overlay 捲軸(厚度 0,macOS 預設)疊在表身底部 16px(AG `INVISIBLE_SCROLLBAR_SIZE = 16`),
            平常看不見也不接指標,正在橫捲、滑鼠停在上面或正被拖時才接(syncOverlayProxy,AG `.ag-apple-scrollbar`)。 */}
        {hasHOverflow && (
          <div
            ref={hProxyBind}
            aria-hidden
            tabIndex={-1}
            data-datatable-hscroll-proxy=""
            {...overlayProxyProps('x')}
            onPointerDown={onOverlayProxyPointerDown('x')}
            className={cn('shrink-0 overflow-x-scroll overflow-y-hidden', hScrollThickness === 0 && 'absolute bottom-0 left-0 z-2')} // @native-overflow-ok: DataTable 原生橫向代理捲軸,scroll-area.spec.md「何時用」DataTable 例外
            style={{ width: `calc(100% - ${vScrollbarSpacer}px)`, height: hScrollThickness === 0 ? OVERLAY_HSCROLL_PX : hScrollThickness }}
            onScroll={onHProxyScroll}
            onMouseDown={onProxyMouseDown}
          >
            <div style={{ width: colsWidth, height: 1 }} />
          </div>
        )}
        {hasHOverflow && <ScrollbarFilm axis="x" box={centerBodyRef} />}
        {/* 直 / 橫捲軸交會處(右下角那一小塊)= 一個空的原生捲動元素:兩軸都 `overflow: scroll`、大小正好是兩條捲軸的厚度,
            所以整塊就是瀏覽器自己畫的交會方塊 —— 顏色與軌道同一個主人(跟著 `color-scheme`),不另外上色
            (`../ScrollArea/scroll-area.spec.md`「邊界案例」;閘 scripts/gates/browser/data-table-scrollbar-color.mjs S2「交會方塊與軌道同色」)。
            單盒結構把捲軸搬到兩條代理之後,這一塊原本露出表格底色(實測淺色 255 對軌道 250、深色 29 對 43;2026-12-17 補上)。
            只在兩條佔版面的捲軸都出現時才有;不進無障礙樹、沒有內容所以捲不動也不是 Tab 停點。停在上面滾要捲整張表(原生的交會處也是),滾輪轉給捲動盒。 */}
        {hasHOverflow && hScrollThickness > 0 && vScrollbarSpacer > 0 && (
          <div
            aria-hidden
            ref={cornerBind}
            data-datatable-scroll-corner=""
            className="absolute bottom-0 right-0 overflow-scroll" // @native-overflow-ok: DataTable 原生捲軸交會方塊(空的原生捲動元素,只為了讓瀏覽器畫交會處),scroll-area.spec.md「何時用」DataTable 例外
            style={{ width: vScrollbarSpacer, height: hScrollThickness }}
          />
        )}
        {/* 直捲軸 = 原生代理捲動元素(AG Grid 37.0.0 `.ag-body-vertical-scroll`:疊在最右、z 2、aria-hidden;從表頭下緣開始 ——
            上面那一段是 `.ag-body-vertical-scroll-start-spacer`,有右釘選欄時底色同表頭;ag-grid-community@37.0.0 dist/package/main.esm.mjs
            核心樣式 `.ag-body-vertical-scroll{flex-direction:column;pointer-events:none;position:absolute;top:0;z-index:2}`)。
            內層高 = 捲動盒內容高 − 表頭高,所以可捲範圍與捲動盒相同。overlay 捲軸時同橫向那條(平常看不見、捲動中或被拖時才接指標)。 */}
        {hasVOverflow && (
          <div aria-hidden className="pointer-events-none absolute right-0 top-0 z-2 flex flex-col" style={{ width: hScrollThickness || OVERLAY_HSCROLL_PX, bottom: proxyInFlowH }}>
            {/* 表頭那一段(AG start-spacer):傳統捲軸時是一塊不透明的表頭底色(data-table.css `[data-datatable-vscroll-start]`,
                底下是表頭本身,半透明的 HEADER_PANEL 會疊成兩層、比表頭深)。只管畫;擋住底下那一條表頭、接指標的是下方 `data-datatable-vscroll-start-hit` */}
            <div data-datatable-vscroll-start={hScrollThickness > 0 ? '' : undefined} className="shrink-0" style={{ height: agHeaderH }} />
            <div
              ref={vProxyBind}
              tabIndex={-1}
              data-datatable-vscroll-proxy=""
              {...overlayProxyProps('y')}
              className="pointer-events-auto min-h-0 flex-1 overflow-y-scroll overflow-x-hidden" // @native-overflow-ok: DataTable 原生直向代理捲軸,scroll-area.spec.md「何時用」DataTable 例外
              onScroll={onVProxyScroll}
              onMouseDown={onProxyMouseDown}
              onPointerDown={onOverlayProxyPointerDown('y')}
            >
              <div ref={vProxyContentRef} style={{ width: 1 }} />
            </div>
            <ScrollbarFilm axis="y" box={centerBodyRef} />
          </div>
        )}
        {/* 捲動區的焦點框:位置同 main 的中間捲動區(表頭下緣到底、含佔版面的橫向代理捲軸,左右讓過釘選區);
            只在捲動區停點 :focus-visible 時出現(syncScrollStopRing 標 data-visible;data-table.css `.dtScrollStopRing`)。不接指標、不進無障礙樹。 */}
        {centerTabStop && (
          <div ref={scrollStopRingRef} aria-hidden className={SCROLL_STOP_RING_CLASS} style={{ top: agHeaderH, left: leftWidth, right: hasRight ? rightWidth + vScrollbarSpacer : 0 }} />
        )}
        {/* 捲軸厚度探針:隱形、不佔版面、不接指標;吃跟代理同一組捲軸樣式(data-table.css),量這台機器的傳統捲軸厚度 */}
        <div ref={hScrollProbeRef} aria-hidden className="dtScrollbarProbe" />
      </div>
      {/* 看得見的外框那一圈:四條細邊(data-table.css `.dtFrameEdge`) */}
      {(['top', 'right', 'bottom', 'left'] as const).map((edge) => <div key={edge} aria-hidden data-edge={edge} className="dtFrameEdge rounded-[inherit]" />)}
      {/* 直捲軸頂端那一塊接指標的一片(透明,位置大小同那一塊):擋住底下被蓋住的表頭,滾輪轉給捲動盒。
          疊在外框那一圈(z 4)之上、自己一個合成層(2026-12-23):由那一塊自己接時,螢幕倍率 0.9 / 1.1 / 1.33 / 1.5 會被瀏覽器併進當時蓋滿整張表、
          不接指標的外框那一圈(2026-12-29 起是四條細邊),判不出要捲哪一個盒,每次開始捲都要等主執行緒(同列首把手,`RowDragHandle`)。
          有畫東西的那幾塊不能自成一層,也不能被它從中間隔開:分數倍率時會落到不同的裝置像素,畫面就變了,所以放在最上面。
          → data-table-scroll-performance.spec.md「捲動開始不回主執行緒」 */}
      {hasVOverflow && hScrollThickness > 0 && (
        <div ref={vStartBind} aria-hidden data-datatable-vscroll-start-hit="" className="absolute right-0 top-0 z-[5]" style={{ width: hScrollThickness, height: agHeaderH, willChange: 'transform' }} />
      )}
      {/* 鍵盤停在可編輯的格、可排序的表頭上,字放不下就出全文(BL-1366)。表頭要等焦點到了、⌄ 出現讓字變窄之後才量,所以跟格子用同一個。
          試算表模式停的是整張表、不是格,格上不出 */}
      <FocusedTextTip within={tableRef} stops="[data-cell-id],[role=columnheader]>[role=button]" />
      {/* Slice D Step 1B(2026-05-10):Interaction Layer singleton(`governance/planning/datatable-spreadsheet-rfc.md`)。
          預設關(實驗中的功能,experimentalSpreadsheetOverlay【AI 推導 2026-11-16:讀行為推出來的理由,原文只寫了相容】)。Enable 後 hover/editor/selected/range 由 layer 統一畫,
          per Contract 8 「one geometry owner, two paint owners」。
          Step 1C-fix(2026-05-10):wire Contract 15 hover predicate 過濾 readonly /
          boolean cells(per RFC + user 拍板 USER #15:checkbox / url 格不上滑過底色(轉述);url 那一半 2026-10-13 由 user 拍板乙推翻,
          待辦總帳 Q3f)。現況(url 格):2026-11-06 起格裡鉛筆以外點了開連結(有連結時);2026-11-10 起可編輯的格滑過出淺框
          (含有連結的),predicate 改名 `cellShowsEditableHover`、只看能不能編輯 —— 見 data-table.spec.md
          「Navigate-valued cell 通用類別」第 1 條。
          Step 4(2026-05-10):wire spreadsheetMode select / range cells。 */}
      <DataTableInteractionLayer
        enabled={experimentalSpreadsheetOverlay || spreadsheetMode}
        containerRef={tableRef}
        // Slice D Step 3 wire(2026-05-10):pass editingCellId so layer renders
        // ActiveEditorHost rect at active cell。Composite cell-id format:
        // `${rowId}:${colId}` matches data-cell-id attribute(per Step 1B)。
        // Note:editingCellId 內部用 `__` separator,需轉 `:`。
        activeEditorCellId={editingCellId ? editingCellId.replace('__', ':') : null}
        // 2026-05-10 bug fix(user 圖1):dashed scaffold rect 改 gate 給
        // experimentalActiveEditorController 而非 experimentalSpreadsheetOverlay,
        // 避免 hover overlay 開啟時 cell 進 edit mode → dashed leak 出來跟 hover solid 並存。
        activeEditorEnabled={experimentalActiveEditorController}
        // Slice D Step 5(D.3 portal Field,2026-05-10):real portal Field render callback。
        // Layer 在 ActiveEditorHost(z 3 float rect)render `<Cell mode="edit" />` 同 registry。
        // Cell wrapper 保持 mode="view"(SSOT preserved per codex Q6.2)。
        activeEditorRender={experimentalActiveEditorController ? (cellId) => {
          const [rowId, colId] = splitCellId(cellId)
          const colDef = table.getAllLeafColumns().find((c) => c.id === colId)
          // any-allow: free-form column meta bag
          const meta = (colDef?.columnDef as any)?.meta as Record<string, any> | undefined
          if (!meta?.type) return null
          const colType = meta.type as ColumnType
          const Cell = resolveCellComponent(colType)
          const row = table.getRowModel().rowsById[rowId]
          if (!row) return null
          const cellEditable = isCellEditable(meta, row.original)
          // Phase 7 virtualizer unmount preserve draft:使用者改過的字留在 editingDraft,另外交給編輯器(`draft`);
          // `value` 一律是這一列此刻的值,編輯器才分得出改了沒(BL-1275)
          // 原值照欄定義取(`row.getValue`,與就地編輯那條路的 `cell.getValue()` 同源):2026-12-04 量到修前拿欄 id 當資料鍵
          //(`row.original[colId]`),欄 id 跟 accessorKey 不同的欄(夾具 t_date → accessorKey 'date')浮層編輯器一打開是空值(BL-168 (6) 驗證時發現)。
          const value = row.getValue(colId)
          // Per codex Q6.2 invariant test:nested popovers register inside editor;
          // outside-click excludes them(future ActiveEditorController 接管 lifecycle scope)。
          // 當前 MVP:reuse cell-registry Cell mode="edit" + bound onCommit/onCancel。
          //
          // Phase B2 completion(2026-05-10 per codex Q-B2):Tab → commit + next editable + auto-edit。
          //   wrap Cell in div with onKeyDownCapture intercept Tab/Shift+Tab(capture mode 先抓
          //   不被 Field 內部 keydown 攔)。direction:Tab=next / Shift+Tab=prev。
          //   findNext skip readonly / boolean(non-editable click types per Contract 15;url 2026-10-13 起是點格即編輯的格)。
          // Phase B3(2026-05-10 per codex Q-B3):IME composition guard。中文輸入法組字期間
          //   compositionstart event fire,組字結束後 compositionend fire。期間 keydown 的
          //   Enter / Tab / Esc 不該觸發 commit/exit/next 行為(因 user 還在組字)。
          const handleEditTab = (e: React.KeyboardEvent) => {
            // IME guard:組字中 ignore Tab(per codex Q-B3 verdict 在 controller 層,
            // 此處 portal wrapper 是最近 controller 等價層;Field 內部 input 自帶 isComposing 但
            // wrapper-level Tab handler 必須也 guard,避免 onKeyDownCapture 早於 Field input)
            // 2026-05-16 Round 5 audit Dim 27 fix:`keyCode` deprecated but still in KeyboardEvent type — no cast needed
            if (isImeComposing(e)) return // 判準唯一住所 lib/ime-composition.ts
            if (e.key !== 'Tab') return
            e.preventDefault()
            e.stopPropagation()
            const [allRows, allCols] = cursorGrid(table)
            const curRowIdx = allRows.indexOf(rowId), curColIdx = allCols.indexOf(colId), step = e.shiftKey ? -1 : 1
            if (curRowIdx < 0 || curColIdx < 0) return
            // Step row-by-row,each step check editable + non-boolean(url 2026-10-13 起跟其他可編輯格一樣,待辦總帳 Q3f)
            // 照閱讀順序一格一格找,到頭到尾就停、不繞回去
            for (let at = curRowIdx * allCols.length + curColIdx + step; at >= 0 && at < allRows.length * allCols.length; at += step) {
              const nextRowId = allRows[Math.floor(at / allCols.length)], nextColId = allCols[at % allCols.length]
              if (!cellOpensEditor(nextRowId, nextColId)) continue
              // 找到 next editable cell → commit current + start next edit
              // 2026-07-05 D4 fix:原本只 setEditingCellId —(a)同 type 相鄰 cell React 同位
              // 重用 input DOM,blur 不 fire → onBlur commit 不觸發,剛打的 draft 整段遺失;
              // (b)editingDraft 不清 → 下一格 portal value 顯示上一格草稿(甚至把上一格 draft
              // commit 進錯的 cell)。Fix:有 draft 先 commit 當前 cell(commitCell 內已清 draft),
              // 再換格;spreadsheet selection 對齊 edit-entry canonical 清空(commitCell 的
              // selection restore 對 Tab 換格不適用 — 下一格馬上進 edit)。
              if (editingDraft !== undefined) commitCell(rowId, colId, editingDraft)
              enterCellEdit(nextRowId, nextColId)
              return
            }
          }
          // 跟內容長的列(BL-168 (6) / BL-054,2026-12-04):浮層編輯器照就地編輯那一格的同一套結構 —— 外層帶 `group/cell` 與這一列的
          // `data-row-mode`(Field 的 row-mode 規則靠它把編輯框的第一行對到第一行盒)、內層同格子的對齊包裝(換行欄才是多行輸入)。
          // 修前寫死單行、整列置中:多行列偏 31.5–37px、單行列的日期 / 時間 / 下拉 −1px。量法 = data-table-invariants I1-4 浮層組。
          // 外層也帶格子的字級(fieldDisplayTextClass):第一行盒的高 --table-first-line 在這一層用這個字級算(data-table.css),2026-12-04 量到修前浮層不是格子、
          // 讀到初始值 0 → 標籤類編輯框(多選 / 標籤下拉 / 多人)的標籤上移 11.5–13px、畫到列頂外面。
          return (
            // 2026-07-05 D4 fix:key={cellId} 強制 per-cell remount — 相鄰同型欄位 Tab 過去時
            // uncontrolled Input / NumberCell localValue 原封不動(上一格的字跑到下一格)。
            // 對齊 cell-registry「mode-keyed remount canonical」(per-cell edit session 是不同 mount cycle)。
            <div key={cellId} onKeyDownCapture={handleEditTab} onKeyDown={(e) => leaveOverlayEditorOnF2(e, () => cancelCellEdit(rowId, colId))} className={cn('group/cell flex', fieldDisplayTextClass(size))} data-row-mode="auto" style={{ width: '100%', height: '100%' }}>
              <span className={cn('flex-1 min-w-0 flex self-stretch', rowVerticalAlign(row) === 'middle' ? 'items-center' : 'items-start')}>
              <PickMemoryContext.Provider value={picksOfCell(cellPicks, cellId)}>
              <Cell
                value={value}
                meta={meta}
                mode="edit"
                size={size}
                isEditable={cellEditable}
                onCommit={(next) => commitCell(rowId, colId, next)}
                onCommitLive={(next) => onCellCommit?.(rowId, colId, next)}
                onCancel={() => cancelCellEdit(rowId, colId)}  // 2026-07-05 D4:cancel 還原 selection(Contract 11)
                draft={editingDraft}
                onDraft={setEditingDraft}  // Phase 7:每 keystroke 寫 draft → preserve across virtualizer unmount
                ariaLabel={cellAccessibleName(colDef!, row.original)}  // 浮層編輯器同一個名字(meta.ariaLabel > 欄標題;2026-10-13 Q3d J、2026-11-29 H9,兩條路同源)
                row={row.original}  // select 欄依列可選項(meta.getRowOptions),與 MemoCellSlot 那條路同源
              />
              </PickMemoryContext.Provider>
              </span>
            </div>
          )
        } : undefined}
        // Slice D Step 4 spreadsheet semantics(2026-05-10;2026-07-14 對齊清理):
        //   selectedCellId(click 1)= solid border SelectionRing z 2
        //   range(Shift+click rectangle from anchor↔focus)= cell-bg fill via
        //     CSS `[data-range-cell]`(per Issue 1 codex verdict;layer 不畫 range 視覺,
        //     RangeOuterRing / rangeCellIds prop 已 retire)
        // 2026-09-26:格游標框只在焦點在格線區裡時畫(`gridHasFocus`);收起時位置仍在 selectedCellId,回來原格重現
        selectedCellId={spreadsheetMode && gridHasFocus ? selectedCellId : null}
        cellShowsEditableHover={(cellId) => {
          // 與格上的 `cellShowsEditableHover` 同一條規則:滑過外框 = 這格可以編輯(2026-11-10 user「…這樣不是跟輸入框一致？」)
          // 2026-05-10 codex review red light fix(per dual-track verify):
          //   1. cellId parse 用 lastIndexOf(':')(row id 可含 colon)
          //   2. 沒寫 type 的欄、勾選框(boolean)不出
          //   3. row-level editable(row) function 支援(per isCellEditable canonical)
          const [rowId, colId] = splitCellId(cellId)
          // 網址與可開啟的文字欄同樣可編輯就出,有沒有可開的目標都一樣(2026-11-10、2026-11-29)
          return cellOpensEditor(rowId, colId)
        }}
      />
    </div>
  )

  // ── L4 Row drag DnD wrapper ───────────────────────────────────────────────
  // Sensors:Pointer(8px activation distance,避免 cell click 誤觸 drag)+ Keyboard(a11y)
  // v15.0 Path B:無 SortableContext — 每 row 各自 useDraggable / useDroppable;
  // 同 parent level 限制由自訂 collisionDetection 過濾 cross-parent target 成立(cross-parent over → 不畫落點線;不另設 invalid 視覺,見 data-table.spec.md「Row drag」段把手不表示不能放那一條)。
  // DragEnd:active.id / over.id → 算 position(active vs over 視覺位置),呼叫 onRowReorder。
  // hooks 必呼叫(rules-of-hooks)— 即使 enableRowDrag=false 也走 useSensors;wrap 才條件化。
  // **codex P1 fix(2026-05-07 v15.13)**:KeyboardSensor 不傳 `coordinateGetter`,用
  // dnd-kit 預設 25px 箭頭 stepping。`sortableKeyboardCoordinates` 是 `@dnd-kit/sortable`
  // preset,需 `<SortableContext>` 才正確 resolve 下一個 sortable target — 但 v15.0
  // path B 已 explicit 砍 SortableContext 改用 useDraggable+useDroppable(見檔頭 import 註解),
  // 此 getter 在無 context 下 keyboard nav 無法 reliable resolve target → keyboard
  // drag/reorder regression。Default getter(arrow-key Δ25px)在 useDraggable 場景是
  // dnd-kit canonical(`@dnd-kit/core/src/sensors/keyboard/defaults.ts` 預設行為)。
  // 2026-09-07:補上自訂 `coordinateGetter`。上面那段說明排除的是 **@dnd-kit/sortable 的
  // preset**(它需要 SortableContext),不是「不能有自訂 getter」——這裡就是缺掉的那塊。
  // 沒有它的話,dnd-kit 預設每按一次箭頭只移 25px,而欄寬 100–240px,實測「把一欄往右移一格」
  // 要按 **11 次**(2026-09-07 真瀏覽器)。有了它就是一次一格。
  // 落點合法性交給 getter 的 predicate:型別要相同(列不能跳到欄),鎖定欄本來就沒註冊成
  // droppable,所以「左邊只剩鎖定欄」自然就是不動,不需要另外寫規則。欄另外只在自己那一區(columnZoneOf)。
  // 分組時欄只在自己那一組裡換位、一組當成一塊跟旁邊的換(data-table-column-group.tsx columnUnits);沒有分組 = 只看哪一區
  const columnScopeOf = React.useCallback(
    (id: string) => groupUnits()?.get(id)?.scope ?? columnZoneOf(id),
    [groupUnits, columnZoneOf],
  )
  const keyboardCoordinateGetter = React.useMemo(
    () => createStepToNeighborCoordinateGetter((targetId, activeId, ctx) => {
      const type = (id: string) => ctx.droppableContainers.get(id)?.data?.current?.type
      return type(targetId) === type(activeId) && (type(targetId) !== 'column' || columnScopeOf(targetId) === columnScopeOf(activeId))
    }),
    [columnScopeOf],
  )
  // 2026-09-08 捲動卡頓的最上游根因(fiber 歸因實測,dnd-kit 6.3.1 源碼對照):`useSensor(Sensor, options)` 是
  // `useMemo(..., [sensor, options])`,options 若是 render 內的物件字面值就每次換新 → `useSensors` 換新 →
  // DndContext 的 activators(`useCombineActivators` deps [sensors, ...])換新 → 每列 `useDraggable().listeners`
  // 換新 → 每列 ctxValue 換新 → 27 個舊列每步整列重繪。options 必須身分穩定。
  const dndSensorOptions = React.useMemo(
    () => ({
      pointer: { activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX } },
      // 捲動直接到位:平滑捲還沒停就再按,是從半路算下一格,連按會少移
      keyboard: { coordinateGetter: keyboardCoordinateGetter, scrollBehavior: 'auto' as const },
    }),
    [keyboardCoordinateGetter],
  )
  const dndSensors = useSensors(
    useSensor(PointerSensor, dndSensorOptions.pointer),
    useSensor(KeyboardSensor, dndSensorOptions.keyboard),
  )

  // **列拖曳的落點**:落點 = 指標底下、畫面上真的看得到的那一列;那一列是被拖的那一列、不是同一層的列,
  // 或指標底下根本不是這張表的列 → 沒有落點(不畫落點線、放開不重排)。不讀 dnd-kit 量到的任何矩形。
  // 【AI 推導,工程修正(2026-12-02,0.1.0-beta.158,BL-177);user 沒有逐字談過這個做法】
  // 目的沿用前兩版、不變:
  //   - v14.8(2026-05-06):不在列上放開就不重排 —— 原本的 closestCenter 永遠回最近的列,放在任何位置都重排
  //     (user 報:拉動就強制 reorder 不能 snap back(轉述))。
  //   - v15.8:拉起後沒離開自己那一列就放開也不重排(user:PRD-004 拉起儘管同位置放開後一定 reorder(轉述);
  //     轉述:沒動就不該 reorder)。
  // **為什麼不讀 dnd-kit 的矩形**(@dnd-kit/core 6.3.1 `dist/core.esm.js`):預設量法 `getTransformAgnosticClientRect`
  // (:646-650;draggable 與 droppable 都用它,`defaultMeasuringConfiguration` :2478-2490)呼叫
  // `getClientRect(element, { ignoreTransform: true })`,把元素自己的 transform 扣掉(同檔 `getClientRect` 的 ignoreTransform 那一支)。虛擬捲動的列位置當時是
  // `transform: translateY(起點)`(2026-12-14 起改寫行內 `top`;本段留作「落點不讀 dnd-kit 矩形」的出處)→ dnd-kit 手上每一列的矩形都疊在內容最頂那一列的位置,只有高度是對的;
  // 這份矩形跟著捲動位移補正(`class Rect` :970-1004),捲在最頂時剛好落在畫面上第一列那一帶。舊寫法三處讀它,四種錯法:
  //   ① 指標 y 在 `active.rect.current.initial`(= 拖影的矩形,:2948、:3303-3306)的上下範圍內 = 原位 →
  //     不捲動時第一列那一帶永遠被當成原位,拖不上第一列;
  //   ② `pointerWithin` 優先 → 捲回最頂、指標在第一列時每一列的(錯)矩形都中,落到畫面外的列;
  //   ③ 都沒中就 `rectIntersection`(比拖影)→ 指標在表頭上、拖影碰到那一帶就中一列,放開照樣重排;
  //   ④ 中間那段「比畫面上的列」只比 getBoundingClientRect、不看有沒有被裁掉 → 視窗外預先掛上的列(矩形在表格外面)
  //     也算中,在表格底下放開照樣重排。
  // 改法:問瀏覽器指標底下由上往下是哪些元素(`elementsFromPoint`;Calendar 的 cellAtPoint 同一招),略過拖影,
  // 最上面那個元素所屬、屬於這張表的列就是落點。每次都看當下畫面、不存任何位置,所以拖曳中列被重排或改高度
  // (虛擬捲動新掛上的列)都不會過期;被別的東西蓋住的列不算。
  // 不改 DndContext 的 `measuring`(換成不扣 transform 的量法):那份矩形是「量的當下」的位置,列高一重量、位置一變就過期。
  // 沒有指標座標時(列目前沒有鍵盤拖曳路徑,見 data-table.spec.md「列重排的鍵盤與單指標路徑」)照舊用同一層的 `rectIntersection`。
  // 閘:scripts/gates/browser/data-table-invariants.mjs G1–G7。詳 packages/design-system/ds-canonical/references/drag-canonical.md「Collision canonical」。
  // 拖影的複製品(DragOverlay 裡那一層);落點判定靠它認出 dnd-kit 包在外面的定位層
  const dragGhostRef = React.useRef<HTMLDivElement | null>(null)
  // 樹狀搬移(onRowMove;2026-12-04 BL-084):落點列照上面同一套找,只把「同一層」那道過濾換成「指標在那一列的哪一段 + 判斷回呼」
  // (rowDropOnRow;判斷 / 子孫 / 原位都在 ./lib/row-move.ts),算好的位置放進 collision 的 data.position,拖曳中與放下時讀它。
  // 這支回呼身分要穩定(DndContext 的 collisionDetection),最新的樹 / 判斷 / 展開狀態經 ref 讀(同 drag-announcements.ts argsRef)。
  const treeDropRef = React.useRef<TreeDropContext>({ treeMove: false, rowTree, judgeRowMove, expandedWithChildren: () => false })
  // eslint-disable-next-line repo/no-ref-write-in-render -- 拖曳容器在同一遍重畫裡就會叫落點判定,要拿到這一遍的樹(2026-12-27 新增)
  treeDropRef.current = {
    treeMove, rowTree, judgeRowMove,
    expandedWithChildren: (id) => {
      const r = table.getRowModel().rowsById[id]
      return !!r && r.getIsExpanded() && r.subRows.length > 0
    },
  }
  // 拖到邊緣時的自動捲動:這張表自己的捲動盒由表格捲(理由在 ../../lib/drag-auto-scroll.ts),外層照 dnd-kit。只建一次:給 DndContext 的設定身分要固定
  const [dragScroll] = React.useState(() => {
    const own = createDragAutoScroll(() => centerBodyRef.current && { box: centerBodyRef.current, headerHeight: centerHeaderRef.current?.offsetHeight ?? 0 })
    return { ...own, options: { layoutShiftCompensation: false, canScroll: own.canScroll } }
  })
  React.useEffect(() => dragScroll.stop, [dragScroll, enableRowDrag, enableColumnReorder])
  const rowDropCollisionDetection: CollisionDetection = React.useCallback((args) => {
    // 「被擋」只記指標底下有這張表的列、但那裡不能放的情形(BL-257 (c));每次判定先清 ——
    // 原位、表頭、表格外、還沒註冊的列、沒有指標座標 = 沒有落點,不算被擋
    rejectedDropRef.current = null
    const activeId = String(args.active.id)
    const activeParent = parentMap.get(activeId)
    const cursor = args.pointerCoordinates
    if (!cursor) {
      // 沒有指標座標:只留同一層的列(不含被拖的那一列),比拖影的矩形(範圍與改寫前相同)
      return rectIntersection({ ...args, droppableContainers: args.droppableContainers.filter(({ id }) =>
        String(id) !== activeId && activeParent !== undefined && parentMap.get(String(id)) === activeParent) })
    }
    const table = tableRef.current
    if (!table) return []
    // 拖影 = 複製品 + dnd-kit 包在外面的定位層(`position: fixed`、沒有 pointer-events: none):從複製品往上、還不包含這張表的
    // 祖先都是它,一律略過。不改成讓它 pointer-events: none 不擋 —— 那樣游標會改由底下的元素決定(經過連結、輸入框會變)。
    const ghost = dragGhostRef.current
    const isGhost = (el: Element) => !!ghost && (ghost.contains(el) || (el.contains(ghost) && !el.contains(table)))
    const hits = table.ownerDocument.elementsFromPoint(cursor.x, cursor.y)
    const topmost = hits.find((el) => !isGhost(el))
    // 只從最上層命中開始。表頭、表格外或蓋在表上的浮層沒有這張表的列，不能穿過它找下一層。
    const ownRow = (el: Element) => ownClosest(table, el, '[data-sortable-row-id]')
    if (!topmost) return []
    let row = ownRow(topmost)
    if (!row) return []
    // 兩列的交界落在小數像素時，瀏覽器可能同時回傳兩列。只在真的命中不同列時，
    // 用當下含 transform 的列框分辨上緣含、下緣不含。不讀 dnd-kit 的矩形，也不掃整張表。
    for (let i = hits.indexOf(topmost) + 1; i < hits.length; i++) {
      const el = hits[i]
      if (row.contains(el) || el.contains(row) || isGhost(el)) continue
      const other = ownRow(el)
      if (!other) break
      if (other.dataset.sortableRowId === row.dataset.sortableRowId) continue
      const first = row.getBoundingClientRect()
      if (cursor.y >= first.top && cursor.y < first.bottom) break
      const second = other.getBoundingClientRect()
      if (cursor.y >= second.top && cursor.y < second.bottom) row = other
      else return []
      break
    }
    const rowId = row.dataset.sortableRowId
    if (!rowId || rowId === activeId) return [] // 被拖的那一列(還在原位)→ 不重排
    // 還沒註冊成 droppable(剛掛上的列、被停用的列)→ 這一格先當沒有落點
    const cont = args.droppableContainers.find((c) => String(c.id) === rowId)
    if (!cont) return []
    const tree = treeDropRef.current
    if (tree.treeMove) {
      const position = rowDropOnRow(row, cursor.y, activeId, rowId, tree)
      if (position === 'rejected') rejectedDropRef.current = rowId
      return position && position !== 'rejected' ? [{ id: cont.id, data: { droppableContainer: cont, value: 0, position } }] : []
    }
    const rowParent = parentMap.get(rowId)
    if (rowParent === undefined) return []
    if (rowParent !== activeParent) { rejectedDropRef.current = rowId; return [] } // 不同層不能放
    return [{ id: cont.id, data: { droppableContainer: cont, value: 0 } }]
  }, [parentMap])

  // 2026-05-06 v10 DragOverlay canonical:drag start 時 snapshot source row outerHTML(strip
  // absolute / transform / opacity / data-* + reset width to natural width)→ render in
  // DragOverlay(經 `lib/drag-overlay-portal.tsx` portal 到 body,BL-023)。Source row scroll out-of-viewport unmount 也不影響(canvas 視覺已 detach)。
  // 移除 windowed sticky range extractor — 不再需要 mount-pin source row,DragOverlay decoupled。
  // dnd-kit 文件:「If your useDraggable items are within a virtualized list,
  // you will absolutely want to use a drag overlay, since the original drag source can unmount
  // while dragging as the virtualized container is scrolled.」(issue 1674 / docs/api-documentation/draggable/drag-overlay)
  const [dragOverlay, setDragOverlay] = React.useState<ReturnType<typeof reconstructFullRowGhost>>(null)
  // 拖著時在視窗上聽滾輪、轉給捲動盒;沒在拖就不聽。用指標拖時影子的左上角一直貼著指標,滾就是滾這張表,不看事件落在哪個元素:
  // 指標或影子落在半個像素時,瀏覽器會判成停在影子旁邊,滾輪就捲到底下的東西(2026-12-23)。用鍵盤拖時影子不跟著指標,只有停在影子上才轉。
  const dragging = dragOverlay != null
  const pointerDragRef = React.useRef(false)
  React.useEffect(() => {
    if (!dragging) return
    // 接指標的是 dnd-kit 包在影子外面的定位層(掛在 body)
    const onWheel = (e: WheelEvent) => { if (pointerDragRef.current || dragGhostRef.current?.parentElement?.contains(e.target as Node)) forwardWheel(e, null) || scrollFromOwner(e, centerBodyRef.current) }
    return listen(window, 'wheel', onWheel, { passive: false, capture: true })
  }, [dragging, forwardWheel])
  // 拖列與拖欄共用同一份拖影狀態;拖的是哪一種,看 active.data.current.type。
  // 這三支要用 useCallback:DndContext 的 props 換一個身分,它就整個重跑,捲動每一步都走一遍整張表(閘:data-table-scroll-cost.mjs R7)
  const handleDragStart = React.useCallback((e: { activatorEvent: Event; active: { id: string | number; data: { current?: { type?: 'row' | 'column'; columnId?: string } } } }) => {
    const id = String(e.active.id)
    const type = e.active.data.current?.type ?? 'row'
    dragScroll.stop()
    pointerDragRef.current = 'clientX' in e.activatorEvent // 鍵盤事件沒有座標(同 lib/drag-visual.ts snapToCursorModifier 的判法)
    // Safari 與 macOS 的 Firefox 點按鈕不移焦點:焦點留在對話框上,拖曳中按 Esc 就關掉對話框(Esc 看焦點在哪一層)→ 交給把手。Chromium 按下時已經移了,不動
    const grip = (e.activatorEvent.target as Element | null)?.closest<HTMLElement>('[data-row-drag-handle]')
    if (grip && grip !== document.activeElement) handFocusTo(grip, NO_SCROLL)
    missedHoverRef.current = false
    rejectedDropRef.current = null // 上一趟取消(Esc)時沒經 handleDragEnd 清掉的那一筆
    // 新的一趟(列或欄都算:播報區是同一個):上一趟還沒出來的寫回結果不念(BL-296)
    rowWriteTrips.begin()
    // v15.3:drag 啟動清掉非 source row 的 data-hovered(避免其他 row 殘留 hover bg + drag button)。
    // **保留 source row 的 hover** — source 維持 active 視覺。
    const keep = type === 'row'
      ? markedRef.current.filter((el) => el.isConnected && el.dataset.sortableRowId === id)
      : []
    for (const el of markedRef.current) if (!keep.includes(el)) delete el.dataset.hovered
    markedRef.current = keep
    // 清完讓 ref 與 DOM 一致:「ref 說 A、DOM 標著 B」正是兩列同時亮的病根(2026-09-16),
    // 所以每個會動標記的地方都要收尾。以實際還留著標記的那一列為準(拖曳列可能本來就沒被 hover)。
    const stillMarked = keep[0]?.dataset.rowIndex
    hoveredRowIdRef.current = rowIdAt(stillMarked)
    if (type === 'column') {
      columnDragRelease.dragStarted()
      // Column drag:snapshot header cell visual,strip transform/inline-styles
      const colId = e.active.data.current?.columnId ?? id
      // 查詢限定在本表格內:同頁兩張表若欄位 id 相同,全域查詢會克到**另一張表**的 header
      // (寬度與排序箭頭狀態都是別張表的)。同一個 bug 在「自動調整寬度」與 collision detection
      // 都已改用 tableRef,這一處 2026-09-03 才補上 —— 現有 story 就有三組同 id 的雙表。
      const headerScope: ParentNode = tableRef.current ?? document
      const headerEl = headerScope.querySelector<HTMLElement>(`[role="columnheader"][data-column-id="${colId}"]`)
      if (headerEl) {
        const clone = headerEl.cloneNode(true) as HTMLElement
        Object.assign(clone.style, { position: 'static', transform: 'none', transition: 'none', opacity: '1', width: `${headerEl.offsetWidth}px` })
        clone.style.zIndex = ''
        // Strip resize handle clone(避免重複疊在 overlay 上);群組標題的橫線也拿掉(會貼著影子的下框,變成兩條線)
        clone.querySelectorAll('[role="separator"][aria-orientation="vertical"],[data-dt-group-line]').forEach(n => n.remove())
        setDragOverlay({ html: clone.outerHTML, width: headerEl.offsetWidth })
      }
    } else {
      setActiveDragId(id)
      // **v15.4 SSOT**:reconstructFullRowGhost 跨 pinned 區域(left/center/right)
      // 重組完整 row ghost,確保 cursor 在 ghost 內部維持與 mousedown 時相對位置一致
      // (對齊 user directive:ghost 跟 cursor 維持固定相對位置(轉述))
      setDragOverlay(reconstructFullRowGhost(id, tableRef.current))
    }
  }, [columnDragRelease, rowWriteTrips, dragScroll, rowIdAt])

  // SSOT helper `reconstructFullRowGhost` 已搬到 `lib/drag-visual.ts`
  // —— TreeView / DataTable row / DataTable column drag 三處 consumer 共享同一 invariant。

  // 樹狀搬移(onRowMove;2026-12-04 BL-084)的落點 → { 目標列, 位置 }(拖曳中畫線與放下共用一份):
  // 指標拖曳 = 落點判定算好、跟著 collision 帶來的位置(rowDropCollisionDetection);鍵盤拖曳沒有指標座標,落點判定只留同一層的列 →
  // 同一層的前 / 後(同下方只能同一層重排的算法),照樣問判斷回呼。
  const resolveTreeRowDrop = React.useCallback((sourceId: string, targetId: string, collisions: Parameters<typeof treeDropFromCollisions>[0]): { id: string; position: DataTableRowMovePosition } | null => {
    const fromPointer = treeDropFromCollisions(collisions)
    if (fromPointer) return fromPointer.id === targetId ? fromPointer : null
    const siblings = rowTree.childrenOf.get(rowTree.parentOf.get(sourceId) ?? ROW_TREE_ROOT) ?? []
    const position = sideOfDrop(siblings, sourceId, targetId)
    return position && judgeRowMove(sourceId, targetId, position) ? { id: targetId, position } : null
  }, [rowTree, judgeRowMove])

  // 可以跟 `sourceId` 換位的每一塊,照畫面由左到右:沒有分組 = 全部可以換位的欄(別區的由落點判定擋);有分組 = 同一組(或同樣在最外層)的
  // 順序照畫面(columnsOnScreen),不照宣告順序或欄序:照欄序時,「前一個已經整欄拖過的那一欄」會算到夾在中間的凍結欄 —— 欄只在自己那一區換位(ds-canonical/references/drag-canonical.md「欄的落點」)。
  // 事件來了才算,不記住:欄的順序、凍結、藏起來哪幾欄都會變,記住的那一份漏跟過兩次(2026-05-06 v14.10、2026-07-06 D3)
  const columnIdsOnScreen = React.useCallback(() => columnsOnScreen(table).map((c) => c.id).filter((id) => !isSystemColumn(id)), [table])
  const columnOrderAround = React.useCallback((sourceId: string): string[] =>
    groupUnits()?.movable(sourceId) ?? columnIdsOnScreen().filter((id) => !(table.getColumn(id)?.columnDef.meta as { locked?: boolean } | undefined)?.locked),
  [groupUnits, columnIdsOnScreen, table])

  const handleDragOver = React.useCallback((e: { active: { id: string | number; data?: { current?: { type?: 'row' | 'column' } } }; over: { id: string | number } | null; collisions?: Parameters<typeof treeDropFromCollisions>[0] }) => {
    const { active, over } = e
    if (!active) return
    if (!over || active.id === over.id) { setDropIndicator(null); return }
    const sourceId = String(active.id), targetId = String(over.id)
    if (active.data?.current?.type === 'column') {
      // over = 放開會換到的那一欄(dndCollisionDetection 判好的;不會換時沒有 over),與 handleDragEnd 讀同一個
      setDropIndicatorIfChanged({ id: targetId, side: columnDropSide(columnOrderAround(sourceId), sourceId, targetId), type: 'column' })
    } else {
      // 只能同一層重排的表用 allRowIds 算位置(跨上層的 collisionDetection 已過濾)
      const side = treeMove ? resolveTreeRowDrop(sourceId, targetId, e.collisions)?.position : sideOfDrop(allRowIds, sourceId, targetId)
      setDropIndicatorIfChanged(side ? { id: targetId, side, type: 'row' } : null)
    }
  }, [allRowIds, setDropIndicatorIfChanged, treeMove, resolveTreeRowDrop, columnOrderAround])

  // 樹狀搬移:指標在同一列裡換段(上 / 中 / 下)時 over 不變、onDragOver 不會再觸發 → 每次移動都照落點判定重畫
  // (值沒變時 setDropIndicatorIfChanged 回傳原物件,不重畫)。只能同一層重排的表不掛這支。
  const handleDragMove = React.useCallback((e: DragMoveEvent) => {
    if ((e.active.data.current as { type?: 'row' | 'column' } | undefined)?.type === 'column') return
    handleDragOver(e)
  }, [handleDragOver])

  // 拖曳收尾,放下與取消同一份
  const resetDrag = React.useCallback(() => {
    dragScroll.stop()
    rejectedDropRef.current = null // Esc 取消 ≠ 放下被擋(BL-257 (c):onRowDropRejected 只在放開時)
    setActiveDragId(null)
    setDragOverlay(null)
    setDropIndicator(null)
  }, [dragScroll])

  // reorderOutcomeRef / drag(dnd-kit 播報 SSOT)宣告在 activeDragId 旁(2026-10-01 搬,見該處註解)

  // 拖曳播報念的名稱與位置(2026-12-01,BL-085;研究 158 D2 甲:名稱 + 位置,沒有名稱只念種類 + 位置,永不念內部 id):
  // - 欄:欄名 = `resolveColumnName`(`meta.headerName` → 字串欄標題);兩個都沒有 = 沒有名字(不像 ⌄ 的讀屏名那樣退回欄 id)。
  //   位置 = 看得見的資料欄(不含選取 / 拖曳 / 列操作系統欄)裡第幾欄。放下後被拖的欄落在目標欄原本的位置(往右放在它之後、往左放在它之前,兩種都是)。
  // - 列:名字 = `type: 'title'` 欄(可開啟的文字欄,data-table.spec.md 命名表:「It names each page」)這一列的值【AI 推導 2026-12-01】;
  //   表格沒有 title 欄 = 沒有名字、只念位置(不另開參數)。位置 = 同一層(同一個父列)第幾列;放下後落在目標列原本的位置(同上)。
  const describeDragItem = React.useCallback((item: DragItemRef): DragItemInfo & { count: number } => {
    const id = String(item.id)
    if (item.data?.current?.type === 'column') {
      const units = groupUnits()
      if (units) return units.describe(id)
      const ids = columnIdsOnScreen()
      const column = table.getColumn(id)
      const index = ids.indexOf(id)
      return { name: column ? resolveColumnName(column.columnDef.header, column.columnDef.meta, '') || undefined : undefined, position: index + 1 || undefined, count: ids.length }
    }
    const siblings = allRowIds.filter((rowId) => parentMap.get(rowId) === parentMap.get(id))
    const index = siblings.indexOf(id)
    // 列名與選單 / 對話框同一份(rowNameOf:getRowName → title 欄;BL-257 (d))
    return { name: rowNameOf(id), position: index + 1 || undefined, count: siblings.length }
  }, [table, allRowIds, parentMap, rowNameOf, groupUnits, columnIdsOnScreen])

  const handleDragEnd = React.useCallback((e: DragEndEvent) => {
    reorderOutcomeRef.current = null
    const { active, over } = e
    const type = (active.data.current as { type?: 'row' | 'column' } | undefined)?.type ?? 'row'
    // 放開那一刻指標底下那一列不能放(rowDropCollisionDetection 最後一次記的;BL-257 (c))
    const rejectedTargetId = rejectedDropRef.current
    resetDrag()
    if (!over && type === 'row' && rejectedTargetId != null) onRowDropRejected?.(String(active.id), rejectedTargetId)
    if (!over || active.id === over.id) return
    const sourceId = String(active.id)
    const targetId = String(over.id)
    // 寫回 → 放下的播報(BL-257 (b)):同步就知道結果 → 交給 dnd-kit 的放下播報(沒寫進去 = 未變更順序);
    // Promise → 放下那一刻不念('pending'),結果出來再念 —— 這一趟(handleDragStart 開的那一號)還是最新、表格還在才念(BL-296)
    const afterRowWrite = (result: RowWriteResult, outcome: DragOutcome | null): DragOutcome | null | 'pending' => {
      const sync = settleRowWrite(result, rowWriteSettled(rowWriteTrips.current(), outcome))
      return sync === 'pending' ? 'pending' : sync ? outcome : null
    }

    const landed = { ...describeDragItem(over), name: describeDragItem(active).name }
    if (type === 'column') {
      reorderOutcomeRef.current = { ...landed, kind: 'column' }
      const units = groupUnits()
      const side = columnDropSide(columnOrderAround(sourceId), sourceId, targetId)
      const moved = units?.get(sourceId)?.leaves ?? [sourceId]
      const around = units?.get(targetId)?.leaves ?? [targetId]
      // 整份欄順序(含藏起來的欄):把搬的那幾欄拿出來,接到目標那一塊的前面 / 後面
      const all = table.getAllLeafColumns().map((c) => c.id).filter((id) => !isSystemColumn(id))
      const order = all.filter((id) => !moved.includes(id))
      const at = order.map((id) => around.includes(id))
      order.splice(side === 'before' ? at.indexOf(true) : at.lastIndexOf(true) + 1, 0, ...all.filter((id) => moved.includes(id)))
      onColumnReorder?.(units?.get(sourceId)?.columnId ?? sourceId, units?.get(targetId)?.columnId ?? targetId, side, order)
      return
    }

    // 樹狀搬移(onRowMove):位置同拖曳中畫的那一條(resolveTreeRowDrop),播報帶新上層(rowMoveOutcome)
    if (treeMove) {
      const drop = resolveTreeRowDrop(sourceId, targetId, e.collisions)
      if (!drop) return
      reorderOutcomeRef.current = afterRowWrite(onRowMove?.(sourceId, drop.id, drop.position), rowMoveOutcome(sourceId, drop.id, drop.position))
      return
    }

    // Row reorder(原邏輯)
    const position = parentMap.get(sourceId) === parentMap.get(targetId) && sideOfDrop(allRowIds, sourceId, targetId)
    if (!position) return
    // 同一層第 newIdx + 1 列(往下放在目標之後、往上放在它之前,都落在目標原本的位置);名字見 describeDragItem
    reorderOutcomeRef.current = afterRowWrite(onRowReorder?.(sourceId, targetId, position), { ...landed, kind: 'row' })
  }, [allRowIds, parentMap, onRowReorder, onColumnReorder, groupUnits, table, columnOrderAround, describeDragItem, treeMove, resolveTreeRowDrop, rowMoveOutcome, onRowMove, onRowDropRejected, rowWriteSettled, rowWriteTrips, resetDrag])

  // 2026-05-06 v11:column reorder collision detection — drag column 時 droppable filter
  // 只保留 column id(避免 over 觸發 row);drag row 走 rowDropCollisionDetection。
  // v14.8:換 pointerWithin + rectIntersection composite(對齊 dnd-kit official canonical)
  // 解 user 報:ghost 出來但 indicator 沒 / 不能 reorder(轉述)snap-back 同類問題。
  const dndCollisionDetection: CollisionDetection = React.useCallback((args) => {
    const activeData = args.active.data.current as { type?: 'row' | 'column' } | undefined
    dragScroll.follow(args.pointerCoordinates, activeData?.type === 'column')
    if (activeData?.type === 'column') {
      const sourceId = String(args.active.id)
      const columns = args.droppableContainers.filter(c => (c.data.current as { type?: 'row' | 'column' } | undefined)?.type === 'column')
      const units = groupUnits()
      const inZone = columns.filter(c => String(c.id) !== sourceId && columnScopeOf(String(c.id)) === columnScopeOf(sourceId))
      // 凍結欄蓋在捲動的欄上面:兩個都命中時,指標其實在凍結欄上
      const pointerCoordinates = units?.onNames(args.pointerCoordinates, args.droppableRects) ?? args.pointerCoordinates
      const under = pointerWithin({ ...args, pointerCoordinates, droppableContainers: columns })
      const top = under.find((h) => (units?.get(String(h.id))?.zone ?? columnZoneOf(String(h.id))) !== 'center') ?? under[0]
      // 分組:指標下的欄換算成跟被拖的那一塊同一層的(拖沒分組的欄經過一組的子欄 → 那一組)
      const topId = top && (units?.lift(String(top.id), sourceId) ?? String(top.id))
      if (topId === sourceId) return [] // 指標還在自己的欄頭上
      const pointer = inZone.find(c => c.id === topId)
      // 鍵盤(沒有指標)一次一格,拖影的中心就對在下一格的中心(createStepToNeighborCoordinateGetter)→ 認中心最近的那一欄。
      // 比誰被拖影蓋到最多的話,搬很寬的欄時會蓋滿好幾欄、選到旁邊最寬的那一欄,按一下就不會動(BL-1048)
      const hit = pointer ?? (args.pointerCoordinates ? rectIntersection : closestCenter)({ ...args, droppableContainers: inZone })[0]
      const overRect = hit && args.droppableRects.get(hit.id)
      if (!overRect) return []
      // 回傳的 = 放開會換到的那一欄,不會換 = 沒有落點;落點線、播報、放開都讀它(./lib/column-drop.ts)
      const targetId = resolveColumnDropTarget({
        order: columnOrderAround(sourceId), sourceId, overId: String(hit.id), overRect,
        pointerX: pointer ? args.pointerCoordinates!.x : null, ghostRect: args.collisionRect,
      })
      return targetId === null ? [] : [{ id: targetId }]
    }
    return rowDropCollisionDetection(args)
  }, [rowDropCollisionDetection, columnZoneOf, columnScopeOf, columnOrderAround, groupUnits, dragScroll])

  // ── L5 分頁列(2026-07-06,詳 data-table.spec.md「L5:分頁」段)────────────────
  // 間距 tight = layoutSpace spec 規則 3「跨範疇 functional 交互」;頁碼靠右
  // (左側空也靠右);「共 N 筆」數源 = filter 後全集
  // getPrePaginationRowModel(≠ selection all-mode 的 server-side 全集數 M — consumer 自持,語意不同)。
  // 2026-07-06 user 拍板:「Pagination 元件本身提供完整功能(showTotal / 每頁筆數)= SSOT,
  // Table 按一致定義套用」—— 分頁列的資訊/選單/「資訊左、操作右」layout 全部 own 在
  // <Pagination> 完整形態;DataTable 只轉發 config + own TanStack state(controlled 消費:
  // page/pageSize 狀態在本層、定義在 Pagination)。
  const totalRowCount = paginationEnabled ? table.getPrePaginatedRowModel().rows.length : 0
  // 載入中還沒有資料列(loadingBody)時不畫:筆數還不知道,與空表同(BL-723)
  const { showTotal, pageSizeOptions, labels: pagerLabels, prevAriaLabel, nextAriaLabel } = paginationOpts ?? {}
  const paginationBar = showsPaginationBar ? (
    // 無條件 justify-end(2026-07-07 C16:原 paginationHasExtras 判斷式 = 平行重複 Pagination
    // 內部 hasExtras 拼寫,未來加 extra 必 drift)——完整形態 Pagination 自帶 w-full
    // justify-between,justify-end 對其為 no-op;純頁碼形態靠右 = 拍板 #6。
    // isFillHeight 時 composedContent 那一層是直排、帶著上限,表格先縮,這一列照自己的高(2026-12-26;原 C12 的專用 ref 已不需要)。
    // 邊緣標記 control-row(2026-11-29 BL-081;2026-12-03 BL-082):分頁列是這張表自己的控件列 —— 放在會給上下內距的容器最後時,
    // 容器底 = tight(與上方工具列對稱;user 定甲,data-table.spec.md「分頁列(bar)規則」),不論後面接不接 footer(layoutSpace.css)。
    <div ref={bindBar} className="flex justify-end" data-layout-region="control-row">
      <Pagination
        total={totalRowCount}
        page={currentPage}
        onPageChange={setCurrentPage}
        pageSize={pageSizeState}
        onPageSizeChange={(next) => {
          setPickedPageSize(next)
          paginationOpts?.onPageSizeChange?.(next)
        }}
        {...{ showTotal, pageSizeOptions, labels: pagerLabels, prevAriaLabel, nextAriaLabel }}
      />
    </div>
  ) : null
  // isFillHeight 並用:外層接管高度(h-full min-h-0),tableContent 的 maxHeight cap 在內層照常生效
  // 有分頁的表一直留著這一層,不看分頁列此刻在不在(沒有資料、載入中時不畫):時有時無的話,資料晚到、篩到 0 筆那一刻整張表連根節點一起重掛,
  // 焦點掉了,盯著根節點的那幾支也還盯著舊的(BL-1347)。
  // 分頁列不在時(`data-dt-solo`)這一層沒有盒子,外層排版看到的就是表格自己;產品的 class 也寫在這一層,外層寫給子元素的規則才有同一個東西可以比先後,
  // 算出來的結果由表格拿去用(data-table.css `[data-dt-solo]`;BL-1370)。style 只帶變數(class 可能用到),其他的寫在表格上本來就最優先;
  // 前面那幾個 = 表格預設的(tableFrameVariants),少帶一個,表格就少一樣(閘 W-paged-outside 逐一比每個算好的樣式);不帶 `flex`(這一層不能有盒子)與底色
  //(class 與算出來的底色都有人往上讀,拿來推「表格底下是什麼底色」:data-table.css `--dt-underlay`、lib/use-table-underlay.ts)
  const composedContent = paginationEnabled ? (
    <div {...(paginationBar
      ? { 'data-dt-paged': isFillHeight ? '' : undefined, className: cn('flex min-w-0 flex-col gap-[var(--layout-space-tight)]', isFillHeight && 'h-full min-h-0', fillsFieldControl && 'w-full') }
      : { 'data-dt-solo': '', className: cn('relative isolate flex-col rounded-md min-w-0 min-h-0', bordered === false ? 'overflow-hidden' : 'border', fillsFieldControl && 'w-full', className), style: { background: 'none', ...Object.fromEntries(Object.entries(style ?? {}).filter(([name]) => name.startsWith('--'))) } })}>
      {tableContent}
      {paginationBar}
    </div>
  ) : tableContent

  let given: React.ReactNode
  const wrapWithDnd = (content: React.ReactNode): React.ReactNode => {
    // 格子裡的字(切換、編輯{欄名})經 context 交給格子(cell-registry.tsx DataTableCellLabels;BL-087)
    // 列的搬移項(rowActions 裡的 DataTableRowMoveItems / DS 自動補的 ⋯)經 context 讀這張表的判斷與寫回(BL-084 + BL-029)
    const node = (
      <DataTableCellLayoutContext.Provider value={cellLayout}>
        <DataTableRowMoveControllerContext.Provider value={rowMoveController}>
          <DataTableCellLabelsContext.Provider value={tableLabels}>
            <DataTableRowActionsRenderContext.Provider value={rowActions as ((row: never) => React.ReactNode) | undefined}><FieldInnerLayerProvider table>{content}</FieldInnerLayerProvider></DataTableRowActionsRenderContext.Provider>
          </DataTableCellLabelsContext.Provider>
        </DataTableRowMoveControllerContext.Provider>
      </DataTableCellLayoutContext.Provider>
    )
    if (!enableRowDrag && !enableColumnReorder) return node
    // 內容(每次重畫都換)與拖曳容器(捲動時不重跑)分開,理由見 DndContentCtx
    const dndContent = (
      <>
        {/* 浮層宿主:零尺寸、絕對定位(不佔版面),**排在表格外框之前**;把手 / 探針 / dnd-kit 讀屏節點都 portal 進來。不加 aria-hidden:
            dnd-kit 的 LiveRegion 在裡面,藏起來就整趟拖曳無聲。 */}
        <div ref={overlayHostBind} data-dt-overlay-host="" style={{ position: 'absolute', width: 0, height: 0 }} />
        {/* v15.0 Path B:無 SortableContext(useDraggable + useDroppable 各自獨立,不需 sort context)。
            無 auto-shift visual reorder — source 留原位,indicator 顯 drop preview。 */}
        <DataTableOverlayHostCtx.Provider value={overlayHost}>{node}</DataTableOverlayHostCtx.Provider>
        {/* 拖曳播報的 polite 區域(sr-only;lib/drag-announcements.ts useDragAccessibility)—— 沒渲染 = 整趟拖曳無聲 */}
        {drag.liveRegion}
        {/* 列選單「移到…」的對話框(樹狀模式;portal 出去,不佔版面) */}
        {treeMove && (
          <DataTableRowMoveDialog
            sourceId={moveDialogRowId}
            onClose={() => setMoveDialogRowId(null)}
            tree={rowTree}
            orderedIds={allRowIds}
            nameOf={rowNameOf}
            unnamed={(id) => tableLabels.moveRowUnnamed(allRowIds.indexOf(id) + 1)}
            canDrop={judgeRowMove}
            onMove={commitRowMove}
            labels={tableLabels}
          />
        )}
        {/* 拖影經 `lib/drag-overlay-portal.tsx` portal 到 body(2026-12-20,BL-023;修前就地渲染,表格在 Dialog 裡時拖影被對話框裁掉、
            在 Dialog / Sheet / FileViewer / Popover / AI agent 浮層裡被那一層封頂),外層帶這張表所在那一區的主題與密度;層級 `999` 收在那一支
            (tokens/elevation/elevation.spec.md「疊放順序」第 10 列)。row 跟 column 都用同一個 overlay state(dragOverlay),
            onDragStart 依 type 截不同 source DOM 寫入 state。 */}
        <DragOverlayPortal dropAnimation={null}>
          {dragOverlay ? (<>
            <DragGhostExit onExit={syncMissedHover} />
            <div
              // 列的落點判定(rowDropCollisionDetection)靠這個節點認出拖影、略過它;不加任何屬性或樣式,長相不變
              ref={dragGhostRef}
              // 2026-09-07 C5:overlay 是**純視覺** ghost,內容是 source 的 outerHTML 完整複製 ——
              // 連 `role="row"` / `role="columnheader"` / `aria-*` / id 一起複製。不藏起來的話,
              // 拖曳中無障礙樹會多出一整列或一個欄位(實測:7 欄的表格查得到 8 個 columnheader),
              // 螢幕閱讀器會把它當成真的多一欄。
              // 藏在**這一層**而不是逐一 strip clone 的屬性:一個地方涵蓋列 ghost、欄位 ghost
              // 與未來任何 ghost,不會有人新增一種 ghost 時忘了 strip。
              // 拖曳的口語回饋由 `lib/drag-announcements.ts` 的 live region 負責,不靠這份複製品。
              aria-hidden
              // 標準列高(BL-159):影子在表格根元素外,讀不到根元素上的 `--table-standard-row`。外殼**一律**帶 data-table-size
              // (內距式子 data-table.css `[data-table-size]`、第一行盒 `--table-first-line` 都掛在這個屬性上)→ 影子列高 = 被拖那一列;
              // 傳了 x 的表另帶同一個值(行內樣式),沒傳 = 該檔 token(`[data-table-size]` 規則自己宣告)。
              // 2026-12-04 BL-170:修前只有傳了 x 的表帶,沒傳 x 的自動行高表影子吃 `:root` 的 md 內距、第一行盒 0px
              // (sm 影子 41 對被拖那列 33、lg 41 對 49;驗證者 2026-12-01 實量)。
              data-table-size={size}
              style={{
                width: dragOverlay.width,
                ...standardRowStyle,
              }}
              className={cn(dragGhostClass, 'pointer-events-none') /* 拖影外殼只住 lib/drag-visual.ts(值同修前這裡寫的那一串,另多一個沒有樣式的記號 lifted-item) */}
              dangerouslySetInnerHTML={{ __html: dragOverlay.html }}
            />
          </>) : null}
        </DragOverlayPortal>
      </>
    )
    dndBox.content = dndContent
    // 現在掛著的那個 DndContentSlot 這一遍自己會重畫,才不用靠 context 換值叫它
    const [slot, n] = rowsTick, [drawnSlot, drawnN] = dndBox.rowsTick
    const held = slot && slot === dndBox.tick && (slot !== drawnSlot || n !== drawnN)
    return (
      <DndContentCtx.Provider value={given = held ? dndBox.given : dndContent}>
        <DndContext
          sensors={dndSensors}
          // 量測策略用 dnd-kit 預設 `WhileDragging`(2026-09-08 撤回 v15.8 的 `Always`):
          // `Always` 讓 dnd-kit 在**沒有拖曳**時也於每次 droppable 集合變動(虛擬捲動每步都有列
          // 掛載/卸載)重量全部 droppable —— 實測 roadmap story 每捲一步 41 次 getBoundingClientRect。
          // v15.8 想用它解「虛擬列的矩形不對」,但 `Always` 只改**多常量**,不改**怎麼量**:dnd-kit 預設量法扣掉列自己的
          // transform(`getTransformAgnosticClientRect`,@dnd-kit/core 6.3.1 core.esm.js:646-650),虛擬列的位置正是 transform,
          // 量幾次都疊在內容最頂那一列。所以列的落點根本不讀 dnd-kit 的矩形,改問瀏覽器指標底下是哪一列
          // (`rowDropCollisionDetection` 註解,2026-12-02 BL-177),量測策略與列的落點無關;
          // 量法(`measuring`)也維持預設,不換成不扣 transform 的量法(見同一段註解)。閘:`scripts/gates/browser/data-table-scroll-cost.mjs`。
          collisionDetection={dndCollisionDetection}
          // 自動捲動照 dnd-kit 預設,只改兩件:這張表自己的捲動盒由表格捲(../../lib/drag-auto-scroll.ts);關掉「版面位移補償」(`layoutShiftCompensation`,@dnd-kit/core 6.3.1 core.esm.js `useLayoutShiftScrollCompensation`
          // :2778-2840):它在「被拖的那個節點出現」時比對當下位置與拖起時的位置,差多少就把最近的捲動容器 `scrollBy` 多少,而且每次節點從沒有變成有都重來一次。
          // 虛擬捲動的表,被拖的列捲出預掛範圍就卸載、再捲回範圍內又掛上 —— 那一刻它把整個表身拉回「那一列回到拖起時的畫面位置」:
          // 2026-12-17 實測(60 列自動行高、從最底拖起、往上捲 900px):列一重新掛上就 `scrollBy(+1012)` 回到最底(閘 I53 (e) 因此量不到新掛上的列)。
          // 拖起那一刻本來就沒有位移要補(拖影是 DragOverlay,來源列留在原位、高度不變),關掉只少了這個回拉。閘:data-table-invariants.mjs I53「拖曳中捲動的位置沒有被拉回去」。
          autoScroll={dragScroll.options}
          // **v15.11 Ghost-cursor SSOT 復活**:
          // - `snapToCursorModifier`(drag-visual.ts):ghost top-left 永遠對齊 cursor 位置,
          //   保證「ghost 跟 cursor 維持初始 mousedown 時的相對位置」(M17 SSOT idea)。
          //   v15.7 → v15.8 撤回原因是 `rectIntersection` collision 用 transform 後的
          //   active.rect 找不到 over → 拖不動。列的落點現在只問瀏覽器指標底下是哪一列
          //   (`rowDropCollisionDetection`,不讀 active.rect),modifier 偏移 transform 不影響
          //   列的落點,可安全再用。
          // - 三 drag scenario(row / column / TreeView)現在都 ghost-跟-cursor 對齊,
          //   user directive:ghost-cursor SSOT(轉述)一致。
          modifiers={DND_MODIFIERS}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragMove={treeMove ? handleDragMove : undefined}
          onDragCancel={resetDrag}
          onDragEnd={handleDragEnd}
          // 繁中播報 + 誠實回報結果(C1/B2 修,2026-09-07)。
          // 先前四個 DndContext 全都沒傳 accessibility(全 DS grep = 0 命中),於是吃 dnd-kit
          // 的英文預設,而且是從它自己的生命週期發的 —— 會在我們根本沒重排時播「已放到 X」。
          // dnd-kit 的讀屏節點(HiddenText + LiveRegion)portal 進表格外框之前的浮層宿主,不接在外框後面(DataTableOverlayHostCtx 註解)
          accessibility={drag.accessibility}
        >
          {dndBox.slot}
        </DndContext>
      </DndContentCtx.Provider>
    )
  }

  // 這一遍的列都畫好了:先把虛擬化器換回畫面上那一份,提交時才換上這一遍的(上方 `place` 的說明)。
  // 換回去要連「該掛哪些列」一起(`getVirtualItems`),不然之後每捲一下都多重畫一次,轉場一直被打斷、換不上去
  if (changed) {
    pass.draft = place()
    switchTo(shown!)
  }

  // 從表頭改排序後的播報區(polite;句子由 lib/sort-cycle.ts `sortChangeAnnouncement` 產生,寫入點在表頭的 `applyHeaderSorting`)。
  // **放在表格根節點之前、當兄弟**:根節點是 role=table / grid,裡面只准 row / rowgroup —— 播報區放進去 axe aria-required-children 會紅
  // (2026-11-03 實測:role=status 與無 role 的 aria-live div 都被判「children which are not allowed」)。放在**前面**而不是後面(拖曳播報區在後面):
  // Tailwind v4 的 `space-y-*` / `divide-y-*` 選的是 `:not(:last-child)`,放後面會讓表格不再是最後一個子元素、多出下方間距;
  // sr-only 是 absolute,不佔 flex / grid 的位置也不吃 gap。
  // 三個播報區(排序、格子錯誤的單格與多格)收在**同一個**隱藏外框:表格前面恆只多一個節點。使用端用相鄰選取器(`圖說 + .sr-only + *`)調間距時,
  // 多一個同層節點就對不上、整張表位移(2026-12-23 逐狀態對照量到:展示頁圖說離表格 4 → 12)。閘:data-table-invariants.mjs I62。
  const liveRegions = (
    <div className="sr-only">
      <div role="status" aria-live="polite" aria-atomic="true" data-sort-live-region="">{sortAnnouncement}</div>
      {cellErrorLiveRegions}
    </div>
  )
  const body = wrapWithDnd(composedContent)
  React.useInsertionEffect(() => { Object.assign(dndBox, { given, rowsTick }) })
  return (
    <>
      {liveRegions}
      {enabled && mode === 'single' ? (
        <RadioGroupPrimitive.Root
          value={selection.mode === 'include' ? (selection.ids[0] ?? '') : ''}
          onValueChange={(v) => v && setSelection({ mode: 'include', ids: [v] })}
          onKeyDown={trackArrowPress}
          // 不是 Tab 停點(BL-366):這一層包整張表,Radix 給它 tabIndex 0、聚焦時轉給圓鈕 → 表頭控件正向走不到、Shift+Tab 出不了表格。
          // 子元素的 prop 蓋掉 Radix RovingFocusGroup 給的 tabIndex(Slot 合併時子元素優先);圓鈕自己的停點見 `radioTabStopId`。
          tabIndex={-1}
        >
          {body}
        </RadioGroupPrimitive.Root>
      ) : body}
    </>
  )
}

// 放進 Field 時是整塊控件(多列、任意高度,field.spec.md「Control area:Inline vs Block」表早已列 inline DataTable,2026-12-01 前程式沒宣告;BL-123):
// Field 依這個宣告走區塊佈局(不給 min-h、不把表格當單行控件置中);寬由表格自己撐滿(DataTableInner 的 fillsFieldControl)。同 RadioGroup / CheckboxGroup 的寫法。
export const DataTable = /* @__PURE__ */ withStatics({ fieldLayout: 'block' }, /* @__PURE__ */ named('DataTable', /* @__PURE__ */ React.forwardRef(DataTableInner))) as <TData extends RowData>(
  props: DataTableProps<TData> & { ref?: React.ForwardedRef<HTMLDivElement> }
) => React.ReactElement
// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const dataTableMeta = {
  component: 'DataTable',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — 全檔無 Tailwind 按壓 utility(rg `active:` 僅命中 dnd-kit `e.active` 物件),
  // 無按壓專屬視覺態;row action / drag handle 的按壓屬內嵌 Button meta(2026-07-07 對抗稽核補修)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-muted', 'bg-neutral-hover', 'bg-surface'],
    fg: ['text-fg-muted', 'text-fg-secondary', 'text-foreground'],
    ring: ['focus-ring-inset', '--ring'],
  },
} as const

export { dataTableVariants }
