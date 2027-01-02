/**
 * DataTableColumnVisibilityPanel — Issue 3 primitive(2026-05-10)。
 *
 * 從 WithBulkActions story L868+(149 lines)+ RoadmapAllInOne(L1796+,53 lines)抽出 SSOT
 * primitive。Roadmap demo 跟 WithBulkActions 都用此 panel 開啟「欄位顯示」popover。
 *
 * **固定零件**(恆渲染,不靠傳不傳某個參數決定 —— M23(f);data-table.spec.md L4「欄位顯示面板的固定零件」,2026-11-15):
 *   - 標題列:「恢復預設」(RotateCcw)+ ×
 *   - 搜尋(跨欄位 label match;沒有符合的欄 → 清單位置一列「沒有符合的欄位」)—— 2026-11-15 前要另外傳 `searchable` 才有;`searchable` 已移除
 *   - 可拖曳排序的欄位列 + Eye / EyeOff 切換;Locked 欄位(`lockedIds`)顯 Lock icon,不可 toggle / 不可 drag
 *     —— 2026-11-15 前要傳 `columnOrder` + `onColumnOrderChange` 才有拖曳;兩個現在必填(順序怎麼存只有產品能做,沒有內建 fallback)
 *   - 有分組的欄(`columns` 裡再放 `columns`)照組排:組名一列、組裡的欄縮進去;眼睛一次收整組,把手搬整組,組裡的欄只在自己那一組裡換位置(BL-1580)
 *   - 底部 bidirectional bulk toggle(全可見 → 全部隱藏 / 任一隱藏 → 顯示全部);按下後 polite 播報結果(2026-11-21)
 * 「恢復預設」:還原這個面板改得動的全部 —— 顯示 / 隱藏回到 `defaultVisibility`、順序回到 `defaultColumnOrder`(沒傳 = `columns`
 *   定義順序、鎖定欄排最前);兩個預設至少傳一個、目前與它不同才出現,都不傳就沒有 —— 同排序 / 篩選面板
 *   (data-table.spec.md L4「Header 恢復預設 / 清除全部」;2026-11-15 前是 `resettable` 開關 + 有隱藏欄才出現、按下 = 全部顯示;
 *   連順序一起還原是【AI 推導 2026-11-15】,起因 user 同日成品頁留言(問句))
 *
 * **Why 抽 primitive**(per Issue 3 Rule-of-3):RoadmapAllInOne + WithBulkActions + 未來 product
 * UI 至少 3 處消費同 panel。重複 hand-craft → 設計語言 drift(已抓到:Roadmap 版無 search /
 * 無 drag / 無 reset,WithBulkActions 版有,語意不一致)。Primitive 把所有 feature 集中;2026-11-15 起零件也不再讓
 * consumer opt-in —— opt-in 正是範例漏掉搜尋 / 拖曳的同一種漂移。user 同日問句(逐字):
 * 「“是我寫範例時漏接了”為何可以漏接？這幾個面板不都是有很多地方是固定設計的「元件」嗎」

 *
 */

import * as React from 'react'
import { Eye, EyeOff, Search, RotateCcw } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { PopoverHeader, PopoverBody, PopoverFooter, PopoverTitle } from '@/design-system/components/Popover/popover'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { SortableList, SortableListItem, type SortableListMove } from '@/design-system/components/SortableList/sortable-list'
import { cn } from '@/lib/utils'
import { leafColumnDefs } from './lib/column-meta'
import { usePanelBulkAction } from './lib/panel-bulk-action'
import { panelWidthStyle, useWarnBelowPanelFloor, type DataTablePanelWidthProps, type PanelWidthFloor } from './lib/panel-width'

/**
 * 欄位顯示面板的下限(【AI 推導 2026-11-15】由列的組成推出,同排序 / 篩選面板):左右內距 2×16 + 把手位 16 + 間距 2×8
 * + 欄名至少 10rem(160,同篩選面板的欄位下拉:同一份欄名)+ 眼睛鈕 24 = 248px → 15.5rem。預設(撐滿外層 w-72 = 288)不受影響。
 */
const VISIBILITY_PANEL_FLOOR: PanelWidthFloor = { rem: 15.5 }

/**
 * 欄位顯示面板上的字 —— 2026-11-26 起產品可經面板的 `labels` 換字(E9;之前全部寫死,產品換不了語言);2026-12-01 起也讀
 * I18nProvider `data-table-column-visibility-panel.<鍵>`(BL-087;取值 `labels` prop → I18nProvider → 預設,`useI18nLabels`)。
 * 形狀照排序面板(`lib/sort-cycle.ts` `DataTableSortManagerLabels`)與篩選面板:介面 + 預設值,面板收 `labels?: Partial<…>`、
 * 預設值與型別由本檔出口、進 root barrel。鍵名沿用兩個面板同義的那幾個(`title` / `resetToDefault` / `resetToDefaultDone` / `dragToReorder`),
 * 面板自己才有的照同一個造字法(`searchPlaceholder` / `searchAriaLabel` 同篩選面板 `peopleSearchPlaceholder` / `peopleSearchAriaLabel`)。
 * 預設值 = 開放之前寫死在面板裡的字,一字未改。
 * 不在這裡:欄位名稱(consumer 的 `columns`);標題列 × 的讀屏名稱(PopoverHeader 內建,經 I18nProvider 的 `popover.close`);
 * 拖曳把手的讀屏操作說明與拖曳時的播報句(全 DS 共用的 `../../lib/drag-announcements.ts`,經 I18nProvider `drag-announcements` 換 —— 同排序面板)。
 */
export interface DataTableColumnVisibilityPanelLabels {
  /** 標題列的標題 */
  title: string
  /** 搜尋框的 placeholder */
  searchPlaceholder: string
  /** 搜尋框的 aria-label */
  searchAriaLabel: string
  /** 搜尋不到欄位時,清單位置那一列的字(讀屏也念這一句) */
  emptyText: string
  /** 標題列「恢復預設」圖示鈕的 aria-label */
  resetToDefault: string
  /** 「恢復預設」按下後的 polite 播報 */
  resetToDefaultDone: string
  /** 底部切換鈕:有任一欄隱藏時的字(按下 = 全部顯示) */
  showAll: string
  /** 「顯示全部」按下後的 polite 播報 */
  showAllDone: string
  /** 底部切換鈕:全部可見時的字(按下 = 全部隱藏) */
  hideAll: string
  /** 「全部隱藏」按下後的 polite 播報 */
  hideAllDone: string
  /** 每一列:拖曳把手的 aria-label,元件在後面接欄名(「拖曳重排 單價」);下面四句一樣 */
  dragToReorder: string
  /** 每一列:眼睛鈕的 aria-label(這一欄目前顯示 → 按下隱藏) */
  hideColumn: string
  /** 每一列:眼睛鈕的 aria-label(這一欄目前隱藏 → 按下顯示) */
  showColumn: string
  /** 組名那一列:眼睛鈕的 aria-label(整組都顯示 → 按下整組隱藏) */
  hideGroup: string
  /** 組名那一列:眼睛鈕的 aria-label(組裡有欄隱藏 → 按下整組顯示) */
  showGroup: string
}

// code-quality-allow: dead-export — public i18n defaults(同排序面板 DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS)。
// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` / I18nProvider 覆寫
export const DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS: DataTableColumnVisibilityPanelLabels = {
  title: '欄位顯示',
  searchPlaceholder: '搜尋欄位…',
  searchAriaLabel: '搜尋欄位',
  emptyText: '沒有符合的欄位',
  resetToDefault: '恢復預設',
  resetToDefaultDone: '已恢復預設欄位顯示',
  showAll: '顯示全部',
  showAllDone: '已顯示全部欄位',
  hideAll: '全部隱藏',
  hideAllDone: '已隱藏全部欄位',
  dragToReorder: '拖曳重排',
  hideColumn: '隱藏此欄',
  showColumn: '顯示此欄',
  hideGroup: '隱藏這一組',
  showGroup: '顯示這一組',
}

interface ColumnVisibilityPanelColumn {
  /** Column id(stable identifier;對齊 DataTable column.id / accessorKey)*/
  id: string
  /** Column header label(human-readable)*/
  label: string
  /**
   * 這一組裡的欄(標頭分組 `dataTableColumnGroup` 的那一組)。給了它,這一筆就是組名那一列:`id` / `label` 是組的,
   * 顯示 / 隱藏與順序照舊只記組裡每一欄的 id。欄名照標頭寫(「目標」),不必自己加組名。
   */
  columns?: ColumnVisibilityPanelColumn[]
}

export interface DataTableColumnVisibilityPanelProps extends React.HTMLAttributes<HTMLDivElement>, DataTablePanelWidthProps {
  /** 全部可 toggle 欄位(consumer 已過濾掉 system cols 如 __select__)*/
  columns: ColumnVisibilityPanelColumn[]
  /** 受控 visibility map(`true` / undefined = visible / `false` = hidden)*/
  visibility: Record<string, boolean>
  /** Visibility 變更 callback */
  onVisibilityChange: (next: Record<string, boolean>) => void
  /**
   * 受控欄位順序(完整的,可含面板沒列的 id,例:選取欄;寫法同 TanStack `columnOrder`)。它沒寫到的面板欄照 `columns` 順序接在後面,
   * `[]` = 照 `columns` 順序(同 TanStack:columnOrder 沒列的欄排在後面)。順序也算進「恢復預設」。
   * 必填:拖曳排序是這個面板的固定零件(data-table.spec.md L4「欄位顯示面板的固定零件」;2026-11-15 前選填,不傳就沒有拖曳)。
   */
  columnOrder: string[]
  /**
   * 順序變更 callback(拖曳、「恢復預設」都經它;只換面板列出的那幾欄的位置,面板沒列的 id —— 例:選取欄 —— 留在原位)。
   * 必填:順序要怎麼存(跟表格共用一份 state、存進使用者的檢視)只有產品能做,元件沒有內建 fallback(M23(f))。
   */
  onColumnOrderChange: (next: string[]) => void
  /** Locked column ids(顯 Lock icon,不可 toggle / 不可 drag;哪幾欄鎖是資料,不傳 = 沒有鎖定欄)*/
  lockedIds?: string[]
  // 搜尋框是固定零件、恆顯示(data-table.spec.md L4「欄位顯示面板的固定零件」;M23(f))。2026-11-15 前要另外傳 `searchable` 才有;
  // 那個參數已移除、不留別名(0.x 相容政策,props-naming.md「相容政策」)—— 舊寫法 `searchable` 不是 div 的屬性,型別層直接報錯。
  /**
   * 產品設定的預設可見欄(例:專案管理員設的預設欄位、使用者存過的檢視;寫法同 `visibility`)。目前與預設不同時,
   * 標題列出現「恢復預設」,按下回到這一份(連順序一起回到 `defaultColumnOrder`);一樣時不出現。
   * 只傳 `defaultColumnOrder`、不傳這個 = 預設全部顯示;兩個都不傳 = 這個產品沒有預設 → 不出現「恢復預設」。
   * 「一樣」= 面板列出的每一欄顯示 / 隱藏都相同(沒寫 = 顯示,`{}` 與 `{ a: true }` 一樣),順序也相同。
   * 同排序面板 `defaultSorting`、篩選面板 `defaultValue`(data-table.spec.md L4「Header 恢復預設 / 清除全部」)。
   * 2026-11-15 取代 `resettable`(另外開才有、有隱藏欄就出現、按下 = 全部顯示 —— 不是產品的預設);不留別名,
   * 舊寫法 `resettable` 不是 div 的屬性,型別層直接報錯(M23(f):讓型別把每個 consumer 逼出來改)。
   */
  defaultVisibility?: Record<string, boolean>
  /**
   * 產品設定的預設欄位順序(寫法同 `columnOrder`)。目前的順序與它不同 → 出現「恢復預設」,按下順序回到這一份。
   * 面板沒列的 id 略過、它沒寫到的欄照 `columns` 順序接在後面。
   * 不傳 = `columns` 的定義順序(鎖定欄排最前;有分組時在自己那一層排最前),也就是回到欄位定義。
   * 不另設「不還原順序」開關(data-table.spec.md L4,【AI 推導 2026-11-15】)。
   */
  defaultColumnOrder?: string[]
  /**
   * 面板上的字(只給要換的鍵,其餘看 I18nProvider `data-table-column-visibility-panel`,再沒有就用 `DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS`;同排序面板 / 篩選面板的 `labels`,
   * 2026-11-26 前全部寫死)。欄位名稱來自 `columns` 的 label,不在這裡。
   */
  labels?: Partial<DataTableColumnVisibilityPanelLabels>
  // Issue 3 post-codex audit(2026-05-10):`onClose` prop retired — Radix `PopoverClose asChild`
  // 已自帶 popover dismiss,沒 concrete consumer 需 callback。Future 若需要再加。
}

/**
 * 「恢復預設」管的那一份 = 這個面板讓人改得動的全部:顯示 / 隱藏 + 順序(面板列出的那幾欄由上到下)。
 * 【AI 推導 2026-11-15】data-table.spec.md L4。
 */
interface PanelResetState {
  visibility: Record<string, boolean>
  order: readonly string[]
}

/** 顯示 / 隱藏每一欄都一樣(沒寫 = 顯示,同 `visibility` 的讀法;含鎖定欄 —— 按下去會改到它就算不一樣),順序也一樣 */
const isSameState = (ids: readonly string[], a: PanelResetState, b: PanelResetState) =>
  ids.every((id, i) => (a.visibility[id] !== false) === (b.visibility[id] !== false) && a.order[i] === b.order[i])

/** 前面那一份(去重)+ 它沒寫到的照 `ids` 順序接在後面 —— 同 TanStack(columnOrder 沒列的欄排在後面),`[]` = 照 `ids`,所以從 `[]` 開始也拖得動 */
const mergeOrder = (first: readonly string[], ids: readonly string[]) => [...new Set([...first, ...ids])]

const leafIds = (column: ColumnVisibilityPanelColumn) => leafColumnDefs([column]).map((c) => c.id)

/** 定義順序,每一層鎖定的排最前(整組都鎖才算這一組鎖定) */
const lockedFirst = (level: readonly ColumnVisibilityPanelColumn[], locked: ReadonlySet<string>): string[] => {
  const isLocked = (column: ColumnVisibilityPanelColumn) => leafIds(column).every((id) => locked.has(id))
  return [...level.filter(isLocked), ...level.filter((c) => !isLocked(c))].flatMap((c) => (c.columns ? lockedFirst(c.columns, locked) : [c.id]))
}

export const DataTableColumnVisibilityPanel = React.forwardRef<HTMLDivElement, DataTableColumnVisibilityPanelProps>(({
  columns,
  visibility,
  onVisibilityChange,
  columnOrder,
  onColumnOrderChange,
  lockedIds = [],
  defaultVisibility,
  defaultColumnOrder,
  labels: labelsOverride,
  width,
  minWidth,
  maxWidth,
  className,
  style,
  ...props
}, ref) => {
  useWarnBelowPanelFloor('DataTableColumnVisibilityPanel', width, VISIBILITY_PANEL_FLOOR)
  // labels prop → I18nProvider `data-table-column-visibility-panel` → 預設(lib/i18n/README.md「Fallback chain」;2026-12-01 起,BL-087)
  const labels = useI18nLabels('data-table-column-visibility-panel', DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS, labelsOverride)
  const [search, setSearch] = React.useState('')
  const columnIds = React.useMemo(() => columns.flatMap(leafIds), [columns])
  const columnIdSet = React.useMemo(() => new Set(columnIds), [columnIds])
  const lockedSet = React.useMemo(() => new Set(lockedIds), [lockedIds])

  // 完整順序(含面板沒列的 id;consumer 沒寫到的面板欄照 columns 接後面)與面板列出的那幾欄由上到下
  const fullOrder = React.useMemo(() => mergeOrder(columnOrder, columnIds), [columnOrder, columnIds])
  const orderedIds = React.useMemo(() => fullOrder.filter((id) => columnIdSet.has(id)), [fullOrder, columnIdSet])

  // 「恢復預設」= 還原這個面板讓人改得動的全部:顯示 / 隱藏 + 順序(拖曳是固定零件,順序恆算)。【AI 推導 2026-11-15】data-table.spec.md L4
  // 產品給了 `defaultColumnOrder` 就照它(面板沒列的 id 略過);沒給 = `columns` 的定義順序,鎖定欄在自己那一層排最前(回到欄位定義;組裡的欄不離開自己那一組)
  const defaultOrder = React.useMemo(() => mergeOrder((defaultColumnOrder ?? lockedFirst(columns, lockedSet)).filter((id) => columnIdSet.has(id)), columnIds), [columns, columnIds, columnIdSet, lockedSet, defaultColumnOrder])
  const current: PanelResetState = { visibility, order: orderedIds }
  // 沒傳 defaultVisibility = 預設全部顯示(沿用「沒寫 = 顯示」)
  const defaults: PanelResetState = { visibility: defaultVisibility ?? {}, order: defaultOrder }
  // 「恢復預設」按下後:焦點交給標題列的 ×、polite 播報結果(lib/panel-bulk-action.tsx,三個面板共用)。
  // 焦點順位照 lib 既有的「加條件鈕 → ×」:這個面板沒有加條件鈕,所以直接給 ×(PopoverHeader 內建、恆渲染)。【AI 推導 2026-11-15】
  const headerRef = React.useRef<HTMLDivElement>(null)
  const bulk = usePanelBulkAction<PanelResetState>({
    value: current,
    isEqual: (a, b) => isSameState(columnIds, a, b),
    onChange: (next) => {
      onVisibilityChange(next.visibility)
      // 面板那幾欄的位置依序換上新順序,面板沒列的 id(例:選取欄)留在原位
      const queue = [...next.order]
      onColumnOrderChange(fullOrder.map((id) => (columnIdSet.has(id) ? queue.shift()! : id)))
    },
    focusTargets: () => [headerRef.current?.querySelector<HTMLElement>('button[data-dismiss]')],
  })
  // 出現條件 = 產品給了預設(顯示或順序至少一份)+ 按下去會改變東西(資料驅動,不另開開關;同排序 / 篩選面板 —— M23(f))
  const hasDefault = defaultVisibility !== undefined || defaultColumnOrder !== undefined
  const showReset = hasDefault && !isSameState(columnIds, current, defaults)

  const togglableIds = columnIds.filter((id) => !lockedSet.has(id))
  const allVisible = togglableIds.every((id) => visibility[id] !== false)

  // 按下後播報結果(同一個 polite 區域;2026-11-21 前無聲):這顆按下去不消失、只把字換成相反的動作,焦點留在它身上,
  // 讀屏不一定唸出聚焦中按鈕換了的名字 → 使用者聽不出欄位已全部顯示 / 隱藏。只改顯示 / 隱藏、不碰順序
  //(第 4 個參數只交出顯示那一半;交給 bulk 的 onChange 會連帶呼叫 onColumnOrderChange)。【AI 推導 2026-11-21】data-table.spec.md L4
  const handleBulkToggle = (e: React.MouseEvent<HTMLElement>) => {
    const next: Record<string, boolean> = {}
    if (allVisible) togglableIds.forEach((id) => { next[id] = false })
    bulk.run(e, { visibility: next, order: orderedIds }, allVisible ? labels.hideAllDone : labels.showAllDone, (n) => onVisibilityChange(n.visibility))
  }

  // 拖曳接線(感測器 / 把手 / 來源半透)、播報(念欄名 + 它在完整順序裡第幾欄,BL-085)與拖曳中的 Esc 層:
  // 2026-12-04 起收在公開的 `SortableList`(components/SortableList/sortable-list.tsx;排序面板、Tabs 範例同一份,BL-078)。
  // 歷史(原本住這裡):2026-09-07 C1/B2 先前沒傳 accessibility → 吃 dnd-kit 英文預設;C4 先前沒傳 sensors → 零位移就啟動拖曳。
  // 在完整順序上搬(consumer 從 `[]` 開始、或 columnOrder 沒寫到某幾欄也拖得動;面板沒列的 id —— 例:選取欄 —— 照樣算位置)。
  // 一組的欄照現在的先後整塊搬(組裡調過的順序不變),越過一組也是越過整塊;欄順序由產品排散的那一組,搬一次就收攏。鎖定列不在 SortableList 的 items 裡、拖不動也排不到
  const move = (ids: string[], to: string[]) => {
    const from = fullOrder.filter((id) => ids.includes(id))
    const next = fullOrder.filter((id) => !ids.includes(id))
    const spots = to.map((id) => next.indexOf(id))
    next.splice(fullOrder.indexOf(from[0]) < Math.min(...to.map((id) => fullOrder.indexOf(id))) ? Math.max(...spots) + 1 : Math.min(...spots), 0, ...from)
    onColumnOrderChange(next)
  }

  /** 這一欄(或這一組裡有一欄)符合搜尋字;`prefix` = 上面各層的組名 */
  const matches = (column: ColumnVisibilityPanelColumn, prefix: string): boolean => column.columns
    ? column.columns.some((c) => matches(c, `${prefix}${column.label} `))
    : (prefix + column.label).toLowerCase().includes(search.trim().toLowerCase())
  // 沒有符合的欄 = 選單沒有結果:一列訊息(data-table.spec.md「欄位顯示面板的固定零件」;長相 = menu-item.spec.md「Message row」)
  const noMatch = !columns.some((c) => matches(c, ''))

  /** 一層的列;有分組時組裡的欄是縮進去的另一份清單,所以只能在自己那一組裡排。`group` = 上面各層的組名(搜尋與播報念「本季 目標」) */
  const renderList = (level: readonly ColumnVisibilityPanelColumn[], group = ''): React.ReactElement => {
    // 一組排在它最前面那一欄的位置(欄順序由產品排散時也只列一次)
    const place = (column: ColumnVisibilityPanelColumn) => fullOrder.findIndex((id) => leafIds(column).includes(id))
    const isLocked = (column: ColumnVisibilityPanelColumn) => leafIds(column).some((id) => lockedSet.has(id))
    const find = (id: string) => level.find((c) => c.id === id)
    const rows = level.filter((c) => matches(c, group)).sort((a, b) => place(a) - place(b))
    return (
      <SortableList
        items={rows.filter((c) => !isLocked(c)).map((c) => c.id)}
        onReorder={(_next: string[], { id, overId }: SortableListMove) => move(leafIds(find(id)!), leafIds(find(overId)!))}
        getItemName={(id) => group + (find(id)?.label ?? '')}
        itemKind="column"
        // 沒有分組:念它在完整順序裡第幾欄(含面板沒列的選取欄);有分組:念它在自己那一層第幾列
        announceOrder={columns.some((c) => c.columns) ? rows.map((c) => c.id) : fullOrder}
        {...(group && { gutter: 'none', role: 'group', 'aria-label': group.trim(), className: 'pl-6' })}
      >
        {/* 清單留著、只換內容:焦點在列上時那一欄被拿掉,焦點才有清單本身可以去;上下留白也是清單給的(= MenuGroup 的 py-2) */}
        {noMatch && <MenuItem message size="md">{labels.emptyText}</MenuItem>}
        {rows.map((column) => {
          const { id, label, columns: children } = column
          const ids = leafIds(column)
          const free = ids.filter((leaf) => !lockedSet.has(leaf))
          const shown = (leaf: string) => visibility[leaf] !== false
          const visible = free.every(shown)
          return (
            <SortableListItem
              key={id}
              id={id}
              locked={isLocked(column)}
              // 後面接欄名(含組名):每一列都念同一句就分不出是哪一欄。產品換的字也一樣接
              dragHandleLabel={`${labels.dragToReorder} ${group}${label}`}
              // 列的右端後綴(顯示 / 隱藏):與欄名的最小距離 = 本列右內距 loose(2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」)
              endContent={
                <ItemInlineActionButton
                  // 組裡還有欄看得到 = 這一組還在表上,畫睜眼;有欄藏著時按下先把整組補齊,再按才整組收(data-table-header.spec.md「欄位顯示面板照組列」)
                  icon={ids.some(shown) ? Eye : EyeOff}
                  size="md"
                  aria-label={`${children ? (visible ? labels.hideGroup : labels.showGroup) : visible ? labels.hideColumn : labels.showColumn} ${group}${label}`}
                  disabled={!free.length}
                  onClick={() => onVisibilityChange({ ...visibility, ...Object.fromEntries(free.map((leaf) => [leaf, !visible])) })}
                />
              }
              nested={children && renderList(children, `${group}${label} `)}
            >
              {label}
            </SortableListItem>
          )
        })}
      </SortableList>
    )
  }

  // 2026-07-18 決策16 錯誤史(明記以免再犯):原本這個 panel 是 Fragment + fixed `ScrollArea 「max-h-72」`,
  //   與 sibling FilterPanel/SortManager(root-div + viewport-aware SurfaceBody)不一致。我給過**兩個都錯**
  //   的辯護理由 —— (1)「PopoverHeader 用 -mx 負邊距、包 root 會破壞」= 錯(SurfaceHeader 用正 px-loose+border-b,
  //   無 -mx);(2)「sibling 自刻 header 不用 primitive」= 錯(三 panel 皆消費 SurfaceHeader/PopoverHeader primitive)。
  //   真正差異只是 body/scroll 策略。multi-agent SSOT consistency 稽核定案:**是 drift,該統一**(fixed 288px cap
  //   在高螢幕多欄下劣於 sibling 的 viewport-adaptive;且是唯一不能當 template 複製的 panel)。故下方已改成 canonical shape。
  return (
    // 決策16 定案(2026-07-18,SSOT consistency 稽核後):對齊 sibling FilterPanel/SortManager 的
    //   overlay-surface canonical shape —— root `<div flex flex-col h-full min-h-0>`(M25 viewport-aware
    //   scroll chain)+ viewport-adaptive `PopoverBody`(取代原 fixed `ScrollArea 「max-h-72」`)。三個
    //   DataTable state-panel 收斂成同一形狀,body 隨視窗高度自適應(高螢幕多欄不再硬卡 288px)。
    //   預設寬仍由 consumer 的 `<PopoverContent w-72>` 提供(panel root w-full 撐滿,畫面不變);產品要指定寬走 `width`
    //   (外層 PopoverContent 改 `width="hug"`,同排序 / 篩選面板)+ `minWidth` / `maxWidth`,下限 15.5rem、視窗夾限恆在(lib/panel-width.ts;2026-11-15)。
    <div
      ref={ref}
      className={cn('flex flex-col h-full min-h-0 w-full', className)}
      style={{ ...panelWidthStyle({ width, minWidth, maxWidth }, VISIBILITY_PANEL_FLOOR), ...style }}
      {...props}
    >
      {/* 右側「恢復預設 │ ×」走 PopoverHeader 的右側按鈕位(× 與分隔線由 SurfaceHeader 放,兩側各 12;overlay-surface.spec.md「SurfaceHeader」右側按鈕位)。
          2026-11-10 前自刻在 children(hideClose + 外層 gap-1)→ 分隔線兩側只有 8。
          「恢復預設」= 目前(顯示 / 隱藏 + 順序)≠ 產品給的預設才出現,按下回到那一份(2026-11-15 前:resettable 開關 + 有隱藏欄才出現、按下 = 全部顯示)。 */}
      <PopoverHeader
        ref={headerRef}
        actions={showReset ? (
          <Button
            variant="text" size="sm" iconOnly startIcon={RotateCcw}
            aria-label={labels.resetToDefault}
            onClick={(e) => bulk.run(e, defaults, labels.resetToDefaultDone)}
          />
        ) : undefined}
      >
        <PopoverTitle>{labels.title}</PopoverTitle>
      </PopoverHeader>
      {/* 搜尋框:固定零件、恆顯示(2026-11-15 前要傳 searchable 才有 —— M23(f);data-table.spec.md L4「欄位顯示面板的固定零件」)。
          `data-popover-body`(2026-12-10,BL-386):搜尋框釘在清單上方、不跟清單捲,所以不在 PopoverBody 裡;標上這一區也是 body,
          打開時焦點才落在它(popover.spec.md「A11y 預設」開啟焦點:body 第一個表單控件),修前落在清單第一列的拖曳把手、跳過一直在的搜尋框。
          size = sm:浮層內文的控件照 overlay-chrome-sizing.spec.md「Size canonical」表 Popover 列(body sm,與本面板底部同一檔);
          這一區不在 PopoverBody 裡,PopoverBody 給的區域預設碰不到它,所以明寫(2026-12-18 前明寫 md,高 32 / 寬鬆 36) */}
      <div className="shrink-0 px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)]" data-popover-body="">
        <Input
          size="sm"
          placeholder={labels.searchPlaceholder}
          aria-label={labels.searchAriaLabel}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          startIcon={Search}
        />
      </div>
      {/* viewport-adaptive body(List-as-region idiom:PopoverBody !px-0 !py-0 撤 chrome padding,
          內層 py-2 給垂直呼吸、row 自帶 px-loose 水平 padding)。取代原 fixed ScrollArea 「max-h-72」。
          拖曳排序:固定零件、恆可用(鎖定欄除外;2026-11-15 前要傳 columnOrder + onColumnOrderChange 才有)。
          每一列的前綴是 16px 的拖曳把手或 16px 的鎖頭圖示,兩種前綴同寬、字起點同一條線(2026-12-04 前另設 --item-prefix-slot = 16px
          給私有 VisibilityRow 的 ItemPrefix;改用 SortableListItem 後前綴不經 ItemPrefix,不再需要)。 */}
      {/* 清單外框標 data-layout-region="unbounded"(自帶上下內距的清單,layoutSpace.spec.md 規則 4 表第 3 列):2026-11-27 起後面接 footer 的一般元素
          收尾 = 48,這一塊是清單、不是一般元素,底照舊 0。依據是規格:layoutSpace.spec.md 規則 4 表 unbounded 列「0(list 自帶 py 撐)」、
          overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列」。user 2026-11-27 對這個面板問的是問句(逐字):
          「…他不應該變吧？那種浮層內選項的layout 我們不是有定義過了嗎？」—— AI 查證:上兩條就是那個定義。只是標記,畫面不變。 */}
      <PopoverBody className="!px-0 !py-0">
        {/* 可拖曳排序的欄位列 = 公開的 SortableList + SortableListItem(2026-12-04,BL-078;之前是本檔私有的 VisibilityRow,長相與行為不變)。
            清單外框的 py-2 + data-layout-region="unbounded" + 列的 px-loose 由 SortableList 預設的 gutter="surface" 給(List-as-region)。 */}
        {renderList(columns)}
      </PopoverBody>
      <PopoverFooter className="justify-start">
        <Button variant="tertiary" size="sm" onClick={handleBulkToggle}>
          {allVisible ? labels.hideAll : labels.showAll}
        </Button>
      </PopoverFooter>
      {/* 恆渲染的 polite 區域(sr-only = 不佔版面):「恢復預設」與底部「顯示全部 / 全部隱藏」的結果播報 */}
      {bulk.liveRegion}
      {/* 訊息列讀屏聽不到(presentation),同一句由這裡念;跟整批動作分開,才不會互相蓋掉 */}
      <div role="status" aria-live="polite" className="sr-only" data-panel-empty-status="">{noMatch && labels.emptyText}</div>
    </div>
  )
})
DataTableColumnVisibilityPanel.displayName = 'DataTableColumnVisibilityPanel'
// 每一列 = SortableListItem(2026-12-04 起;之前是本檔私有的 VisibilityRow:鎖定欄 → 鎖頭圖示、不可拖、欄名停用色;
// 眼睛鈕包在列的右端後綴裡,與欄名的最小距離 = 本列右內距 loose —— 兩件都由 SortableListItem / MenuItem 照同一條規則畫)。
