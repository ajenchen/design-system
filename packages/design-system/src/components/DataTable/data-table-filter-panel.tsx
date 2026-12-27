// same-row-mixed-allow: header chrome corner buttons(close)跟 row inline actions(trash)不在同 row
import * as React from 'react'
import { Plus, X as XIcon, RotateCcw } from 'lucide-react'
import type { ColumnDef, RowData } from '@tanstack/react-table'
import type { DataTableFeatures } from './lib/table-features'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { SurfaceHeader, COMPACT_HEADER_SLOT } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { useRevealSelected } from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'
import { PopoverTitle, PopoverClose, PopoverBody } from '@/design-system/components/Popover/popover'
import { resolveWeekStartsOn } from '@/design-system/lib/date-locale'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import type { ColumnType } from './column-types'
import { columnAllowsFilter } from './lib/column-menu'
import { getColumnId, getColumnLabel, getColumnMeta, getTableColumnId } from './lib/column-meta'
import { dateFilterFormat } from './lib/date-format'
import {
  canPickColumn,
  columnOfField,
  FilterRow,
  GroupBlock,
  filterRowLayout,
  getDefaultOperator,
  weekStartsOnOf,
  type FilterColumn,
} from './data-table-filter-group'
import {
  createEmptyFilterTree,
  isFilterTreeActive,
  isFilterTreeEqual,
  evaluateTree,
  datePrecisionOf,
  type Conjunction,
  type FilterCondition,
  type FilterGroup,
  type FilterTree,
  type FilterTreeFlat,
  type FilterTreeNested,
} from './filter-tree'
import {
  DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS,
  resolveDataTableFilterPanelLabels,
  type DataTableFilterPanelLabels,
} from './data-table-filter-labels'
import { focusAfterPanelRowRemoval, focusAfterPanelGroupRemoval } from './lib/panel-row-removal'
import { usePanelBulkAction } from './lib/panel-bulk-action'
import { panelRowMinWidth, panelWidthStyle, useWarnBelowPanelFloor, type DataTablePanelWidthProps, type PanelWidthFloor } from './lib/panel-width'

// Re-export public API from filter-tree(篩選樹的公開函式從篩選面板這支出口)
export {
  createEmptyFilterTree,
  isFilterTreeActive,
  evaluateTree,
}
export type { Conjunction, FilterCondition, FilterGroup, FilterTree, FilterTreeFlat, FilterTreeNested }
export { DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS }
export type { DataTableFilterPanelLabels }

/**
 * DataTableFilterPanel — 進階篩選 panel
 *
 * 加括號的布林條件式(parenthesized boolean expression builder)。
 *
 * 兩種 mode 由 consumer 拍板:
 * - `flat`:root 下只能裝 condition,無 group
 * - `nested`:root 下裝 1+ group(灰底框),每個 group 內裝 1+ condition,**剛好 1 層**
 *
 * Source-of-truth:
 * - Operator definitions:`./filter-operators.ts` `OPERATOR_REGISTRY`(SSOT,禁 hardcode op 字串)
 * - Filter state:**FilterTree**(本檔自管;搭配 TanStack `globalFilter` 求值)
 * - Row / nested-group renderer:`./data-table-filter-group.tsx`;value picker:
 *   `./data-table-filter-value-picker.tsx`(皆 @internal — 2026-07-14 file-size 拆檔,
 *   本檔只留 orchestration:columns 抽取 / FilterTree mutators / panel chrome)
 *
 * 詳:`./filter-operators.spec.md`
 */

// ── Internal — id seed ──────────────────────────────────────────────────

let _idSeed = 0
const newId = () => `f${++_idSeed}-${Date.now().toString(36)}`

// ── Helpers — column extraction + condition factories ──────────────────
// (FilterColumn type + operator helpers 住 ./data-table-filter-group.tsx)

function extractColumns<TData extends RowData>(columns: ColumnDef<DataTableFeatures, TData, any>[]): FilterColumn[] {
  const out: FilterColumn[] = []
  for (const col of columns) {
    const id = getColumnId(col)
    if (!id || id === '__select__') continue
    const meta = getColumnMeta(col)
    const type: ColumnType | undefined = meta?.type
    if (!type) continue
    out.push({
      id,
      tableId: getTableColumnId(col),
      label: getColumnLabel(col, id),
      type,
      closed: !columnAllowsFilter(col), // 關掉篩選的欄與時間欄照收(存下來的條件要看得到欄名與值),能不能新選看 canPickColumn
      options: meta?.options,
      people: meta?.people,
      includeTime: meta?.includeTime,
      // 「本週 / 上週 / 下週」的週起始日:這一欄有寫就用,沒寫由這一欄的語系推(語系 → CLDR;都沒寫 = zh-TW = 週日)
      weekStartsOn: type === 'date' ? resolveWeekStartsOn(meta?.locale, meta?.weekStartsOn) : undefined,
      dateFormat: type === 'date' ? (value) => dateFilterFormat(meta, value) : undefined,
    })
  }
  return out
}

const newCondition = (firstCol: FilterColumn | undefined): FilterCondition => ({
  kind: 'cond',
  id: newId(),
  field: firstCol?.id ?? '',
  op: firstCol ? getDefaultOperator(firstCol.type) : '',
  value: '',
  datePrecision: datePrecisionOf(firstCol),
  weekStartsOn: weekStartsOnOf(firstCol),
})

// **G fix(2026-05-04)**:initial-mount 用 — field 不預選,user 自選後 op/value 才 enable
//   Disabled state(field='')→ op + value 在 FilterRow 內走 `disabled={!hasField}` 自動連動
const newEmptyCondition = (): FilterCondition => ({
  kind: 'cond',
  id: newId(),
  field: '',
  op: '',
  value: '',
})

const newGroup = (firstCol: FilterColumn | undefined): FilterGroup => ({
  kind: 'group',
  id: newId(),
  conjunction: 'or',                                // group 內 default OR(對齊 ref 圖)
  children: [newCondition(firstCol)],
})

const newEmptyGroup = (): FilterGroup => ({
  kind: 'group',
  id: newId(),
  conjunction: 'or',
  children: [newEmptyCondition()],
})

const countFilterConditions = (tree: FilterTree): number =>
  tree.mode === 'flat'
    ? tree.children.length
    : tree.children.reduce((total, group) => total + group.children.length, 0)

const normalizeMaxConditions = (maxConditions: number | undefined): number => {
  if (maxConditions === undefined || maxConditions === Number.POSITIVE_INFINITY) return Number.POSITIVE_INFINITY
  if (!Number.isFinite(maxConditions)) return 0
  return Math.max(0, Math.floor(maxConditions))
}

// ── 寬度(2026-11-15,lib/panel-width.ts)────────────────────────────────

/**
 * 巢狀模式比平面多的群組外框寬(= 預設 760 − 640;外層連接詞 + 間距 + 群組框內距約 104,取同預設的 120)。
 * 產品傳的 `width` 是平面寬,巢狀自動加這一段(research-r5 選項 B 的子選項「甲」,AI 傾向、user「處理方式照你建議」)。
 */
const FILTER_NESTED_EXTRA_PX = 120
/**
 * 篩選面板的下限(【AI 推導 2026-11-15】由列的組成推出):連接詞最寬 5rem(80)+ 間距 8 + 三格 + 間距 8 + 垃圾桶 28 + 左右內距 2×16。
 * 取 35rem(560)時三格至少有 404:欄位 106、條件 116(`data-table-filter-group.tsx`「三格的寬」),值剩 184 以上,夠最窄的 7.5rem(120)。
 */
const FILTER_PANEL_FLOOR_FLAT: PanelWidthFloor = { rem: 35 }
const FILTER_PANEL_FLOOR_NESTED: PanelWidthFloor = { rem: 35, px: FILTER_NESTED_EXTRA_PX }

// ── Component Props ─────────────────────────────────────────────────────

export interface DataTableFilterPanelProps<TData extends RowData> extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'>, DataTablePanelWidthProps {
  // 2026-07-18 決策17:移除獨立 `mode` prop(單一真相源 = `value.mode` discriminant)——
  //   舊設計 mode + value.mode 兩來源型別允許矛盾(mode='nested' 配 flat value → CTA 錯文案 + 死操作);
  //   無外部消費者傳 mode(grep 0),全由 value.mode 推導。
  /** 可被 filter 的 columns */
  columns: ColumnDef<DataTableFeatures, TData, any>[]
  /** 當前 FilterTree(controlled) */
  value: FilterTree
  /** state 變更 callback */
  onChange: (next: FilterTree) => void
  /**
   * 產品存的預設篩選(管理員設的預設、使用者存過的檢視)。
   * 當 `value` ≠ `defaultValue`(deep equal)→ 標題列出現「恢復預設」,按下回到 defaultValue;不傳 = 不出現。
   * 排序面板同一條(`defaultSorting`,data-table.spec.md L4「Header 恢復預設 / 清除全部」)。
   */
  defaultValue?: FilterTree
  /** 「加篩選」那一排最右要不要提供「清除全部」(預設 `true`)。提供時有條件列才出現,按下清掉全部條件。 */
  clearable?: boolean
  /** Cell ⌄ menu「Filter by this」帶入的 column id(自動 add 一條 condition) */
  prefilledColumnId?: string
  onPrefillConsumed?: () => void
  /**
   * Condition leaf 上限(flat children 或 nested 所有 group.children 的總和)。
   * 預設不限。到上限後所有 add 路徑與 prefill 都 fail closed；controlled value
   * 已超過上限時保留原資料、不裁切，只停用後續新增。
   */
  maxConditions?: number
  /** Panel chrome/operator/value-picker labels. Nested maps are deep-merged with defaults. */
  labels?: Partial<DataTableFilterPanelLabels>
  /** × 按下時的通知(選填)。× 恆渲染、關閉由 PopoverClose 內建 —— 面板必須放在 `<Popover>` 裡 */
  onClose?: () => void
  className?: string
}

// ── Main Component ──────────────────────────────────────────────────────

/** 每一列的控件都算一項,沒有「選中」 */
const REVEAL_FOCUSED = { itemSelector: 'button,input,[tabindex]' } as const

// 內部 fn — generic + ref 轉發。export 走 cast(對齊 DataTable 同 pattern)
function DataTableFilterPanelInner<TData extends RowData>({
  columns,
  value,
  onChange,
  defaultValue,
  clearable = true,
  prefilledColumnId,
  onPrefillConsumed,
  maxConditions,
  labels: labelsOverride,
  onClose,
  width,
  minWidth,
  maxWidth,
  className,
  style,
  ...props
}: DataTableFilterPanelProps<TData>, ref: React.ForwardedRef<HTMLDivElement>): React.ReactElement {
  const widthFloor = value.mode === 'nested' ? FILTER_PANEL_FLOOR_NESTED : FILTER_PANEL_FLOOR_FLAT
  useWarnBelowPanelFloor('DataTableFilterPanel', width == null ? undefined : width + (value.mode === 'nested' ? FILTER_NESTED_EXTRA_PX : 0), widthFloor)
  // 整批動作(恢復預設 / 清除全部)按下後:焦點交給「加篩選」(停用時給 ×)、polite 播報結果(lib/panel-bulk-action.tsx)
  const addRef = React.useRef<HTMLButtonElement>(null)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  // 窄視窗時每一列要左右捲:鍵盤停到只露一截的控件,瀏覽器不會自己捲(BL-927)
  useRevealSelected(bodyRef, REVEAL_FOCUSED)
  const dismissRef = React.useRef<HTMLButtonElement>(null)
  const bulk = usePanelBulkAction({
    value,
    isEqual: isFilterTreeEqual,
    onChange,
    focusTargets: () => [addRef.current, dismissRef.current],
  })
  // 出現條件 = 按下去會改變東西(資料驅動,不看 callback 有無;M23(f))
  const showReset = defaultValue !== undefined && !isFilterTreeEqual(value, defaultValue)
  const showClearAll = clearable && value.children.length > 0
  const filterableColumns = React.useMemo(() => extractColumns(columns), [columns])
  // 面板的字:labels prop → I18nProvider `data-table-filter-panel.*` → 預設;運算子與相對日期的字一起解析(data-table-filter-labels.ts)
  const { t } = useI18n()
  const labels = React.useMemo(
    () => resolveDataTableFilterPanelLabels(t, labelsOverride),
    [t, labelsOverride],
  )
  const conditionCount = countFilterConditions(value)
  const normalizedMaxConditions = normalizeMaxConditions(maxConditions)
  const canAddCondition = conditionCount < normalizedMaxConditions
  // K13 後 firstCol 不再被 add* 消費(改用 newEmpty*),這裡只留 prefill effect 用(已直接讀 prefilledColumnId)。

  // **G fix(2026-05-04 v2)**:initial-mount 預設 1 empty row(field 未選 → op+value 自動 disabled)
  //   useRef gate → 只 mount 一次;user 後續手動刪光 → 不 re-add → 維持:全清 = empty CTA only(轉述)UX
  //   Two states clearly separated:
  //     (a) Initial mount with empty value → auto-add 1 empty row(讓 user 看到 row shape,不必先點 CTA)
  //     (b) User explicitly deletes all → empty CTA only(無 row,respect user intent)
  // 這一段與下面 prefill 都是 layout effect(2026-12-23):補的那一列要在畫面第一次出現、Popover 給打開焦點之前就在,焦點才落在第一列的
  // 「篩選欄位」(popover.spec.md「A11y 預設」開啟焦點)。用 useEffect 時列晚一輪才畫,第一次打開焦點落在「加篩選」,關掉再開才對。
  // 兩段要同一種:只改這一段的話,補的空白列會先拿到焦點、再被帶入的那一列換掉。
  const initialMountDoneRef = React.useRef(false)
  React.useLayoutEffect(() => {
    if (initialMountDoneRef.current) return
    initialMountDoneRef.current = true
    if (!filterableColumns.some((c) => canPickColumn(c))) return
    if (value.children.length > 0) return
    if (!canAddCondition) return
    if (value.mode === 'flat') {
      onChange({ ...value, children: [newEmptyCondition()] } as FilterTreeFlat)
    } else {
      onChange({ ...value, children: [newEmptyGroup()] } as FilterTreeNested)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterableColumns.length])

  // 同一次帶入只處理一次:開發模式(StrictMode)會把 effect 重跑一遍,沒有這道閘就多送一次 onChange / onPrefillConsumed
  const handledPrefillRef = React.useRef<string | undefined>(undefined)
  // Prefill from cell ⌄ menu「Filter by this」
  React.useLayoutEffect(() => {
    if (handledPrefillRef.current === prefilledColumnId) return
    handledPrefillRef.current = prefilledColumnId
    if (!prefilledColumnId) return
    const colInfo = columnOfField(filterableColumns, prefilledColumnId)
    if (colInfo && canPickColumn(colInfo) && canAddCondition) {
      const cond: FilterCondition = {
        kind: 'cond',
        id: newId(),
        field: colInfo.id,
        op: getDefaultOperator(colInfo.type),
        value: '',
        // 2026-07-14 deep-audit fix:補 datePrecision(原漏 → datetime(includeTime=true)欄
        // prefill 掉到 undefined=day 精度忽略 ms;對齊初始 add / changeField 路徑的 datePrecisionOf)
        datePrecision: datePrecisionOf(colInfo),
        weekStartsOn: weekStartsOnOf(colInfo),
      }
      if (value.mode === 'flat') {
        onChange({ ...value, children: [...value.children, cond] })
      } else {
        // nested mode:add 到第 1 個 group(若無則新建)
        if (value.children.length === 0) {
          onChange({ ...value, children: [{ ...newGroup(colInfo), children: [cond] }] })
        } else {
          const updatedGroups = value.children.map((g, i) =>
            i === 0 ? { ...g, children: [...g.children, cond] } : g
          )
          onChange({ ...value, children: updatedGroups })
        }
      }
    }
    onPrefillConsumed?.()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefilledColumnId])

  // ── flat-mode mutators ──
  const flatTree = value.mode === 'flat' ? value : null
  const updateFlatCondition = (id: string, patch: Partial<FilterCondition>) => {
    if (!flatTree) return
    onChange({
      ...flatTree,
      children: flatTree.children.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })
  }
  const removeFlatCondition = (id: string) => {
    if (!flatTree) return
    onChange({ ...flatTree, children: flatTree.children.filter((c) => c.id !== id) })
  }
  const addFlatCondition = () => {
    if (!flatTree || !canAddCondition) return
    // K13 fix(2026-05-04):加篩選 → empty row(field 未選 → op+value disabled)
    //   不 auto-select;跟 initial mount 同一條
    onChange({ ...flatTree, children: [...flatTree.children, newEmptyCondition()] })
  }
  const setFlatConjunction = (conj: Conjunction) => {
    if (!flatTree) return
    onChange({ ...flatTree, conjunction: conj })
  }

  // ── nested-mode mutators ──
  const nestedTree = value.mode === 'nested' ? value : null
  // 整個面板一種寬:有任何一條是兩個日期(「介於」)就全部換排法(data-table-filter-group.tsx「三格的寬」)
  const rowLayout = filterRowLayout(value.mode === 'flat' ? value.children : value.children.flatMap((g) => g.children), filterableColumns)
  // 平常的排法窄的時候自己讓寬,不必停在下限的列寬(data-table-filter-group.tsx `NARROW`)
  const rowMinWidth = rowLayout.narrow ? '0px' : panelRowMinWidth(widthFloor)
  const updateGroup = (groupId: string, patch: Partial<FilterGroup>) => {
    if (!nestedTree) return
    onChange({
      ...nestedTree,
      children: nestedTree.children.map((g) => (g.id === groupId ? { ...g, ...patch } : g)),
    })
  }
  const updateGroupCondition = (groupId: string, condId: string, patch: Partial<FilterCondition>) => {
    if (!nestedTree) return
    onChange({
      ...nestedTree,
      children: nestedTree.children.map((g) =>
        g.id === groupId
          ? { ...g, children: g.children.map((c) => (c.id === condId ? { ...c, ...patch } : c)) }
          : g
      ),
    })
  }
  const removeGroupCondition = (groupId: string, condId: string) => {
    if (!nestedTree) return
    onChange({
      ...nestedTree,
      children: nestedTree.children.map((g) =>
        g.id === groupId ? { ...g, children: g.children.filter((c) => c.id !== condId) } : g
      ),
    })
  }
  // K13 fix(2026-05-04):同 addFlatCondition,巢狀內加條件也 empty row
  const addConditionToGroup = (groupId: string) => {
    if (!nestedTree || !canAddCondition) return
    onChange({
      ...nestedTree,
      children: nestedTree.children.map((g) =>
        g.id === groupId ? { ...g, children: [...g.children, newEmptyCondition()] } : g
      ),
    })
  }
  const removeGroup = (groupId: string) => {
    if (!nestedTree) return
    onChange({ ...nestedTree, children: nestedTree.children.filter((g) => g.id !== groupId) })
  }
  const addGroup = () => {
    if (!nestedTree || !canAddCondition) return
    // K13:加群組也用 empty group
    onChange({ ...nestedTree, children: [...nestedTree.children, newEmptyGroup()] })
  }
  const setRootConjunction = (conj: Conjunction) => {
    if (!nestedTree) return
    onChange({ ...nestedTree, conjunction: conj })
  }

  return (
    // 寬度策略:desktop 平鋪 640px、巢狀 760px;mobile 縮到 viewport 內留 32px 邊(避溢出 popover 切右半)。
    // 對齊 Notion / Airtable 的 advanced filter 在 mobile 走 full-width 邊處理。
    // **#8 fix(2026-05-04)**:popover width by mode(由 cell min-w 與 group nested chrome 反推)
    //   flat:連接詞最寬 80 + gap-2(8) + 三格至少 484(怎麼分 → data-table-filter-group.tsx「三格的寬」) + gap-2(8) + trash(28) + 2×loose padding(32) = 640px
    //   nested:再加 group p-2 (16) + outer ConjunctionLabel (80) + outer gap (8) → ~740 → 760px
    //   對齊 Airtable / Notion / Linear filter row 視覺密度 @benchmark-unverified(non-OSS)
    // **K11 fix(2026-05-04)**:viewport-aware scroll chain invariant
    //   parent PopoverContent 是 flex flex-col + max-h + overflow-hidden,
    //   panel root 必 forward `flex flex-col h-full` 才能讓 SurfaceBody flex-1 min-h-0 overflow-y-auto 生效
    //   無此 forward → 中間 wrapper 斷鏈 → body 不 scroll(ProfileCard 因為自身設 max-h flex-col 才繞過)
    //   詳 overlay-surface.spec.md「Viewport-aware scroll chain invariant」段
    // K11 v2 fix(2026-05-04):flex item 預設 min-h:auto 讓 content 撐 height,h-full 失效。
    // 必加 `min-h-0` 才能讓 panel 在 PopoverContent max-h cap 下正確 shrink + body scroll。
    // 產品要改寬走 `width` / `minWidth` / `maxWidth`(lib/panel-width.ts;2026-11-15):`width` 是平面寬、巢狀自動 + 120px,
    // 下限 35rem(巢狀 + 120px)、視窗夾限恆在(同下面預設 class 的 calc(100vw-2rem),OVERLAY_VIEWPORT_MAX_WIDTH 一份)。
    <div
      ref={ref}
      className={cn(
        'flex flex-col h-full min-h-0',
        value.mode === 'nested'
          ? 'w-[min(760px,calc(100vw-2rem))]'
          : 'w-[min(640px,calc(100vw-2rem))]',
        className,
      )}
      style={{ ...panelWidthStyle({ width, minWidth, maxWidth }, widthFloor, value.mode === 'nested' ? `${FILTER_NESTED_EXTRA_PX}px` : undefined), ...style }}
      {...props}
    >
      {/* Popover 派輕量 chrome — slot 走 COMPACT_HEADER_SLOT(=21,衍生自 PopoverTitle text-body line-box),header 自然 ~45px */}
      {/* 右側「恢復預設 │ ×」走 SurfaceHeader 的右側按鈕位(分隔線由 SurfaceHeader 放,overlay-surface.spec.md「SurfaceHeader」右側按鈕位)。
          × 恆渲染(data-table.spec.md L4「Header 恢復預設 / 清除全部」;M23(f) 禁以 callback 有無當渲染閘),關閉由 PopoverClose 內建,
          onClose 只是通知 —— 所以面板必須放在 Popover 裡(2026-11-10 前沒傳 onClose 就沒有 ×,n7 第七節 3)。 */}
      <SurfaceHeader
        className={COMPACT_HEADER_SLOT}
        actions={showReset ? <Button variant="text" size="sm" iconOnly startIcon={RotateCcw} aria-label={labels.resetToDefault} onClick={(e) => { if (defaultValue) bulk.run(e, defaultValue, labels.resetToDefaultDone) }} /> : undefined}
        dismiss={<PopoverClose asChild><Button ref={dismissRef} data-dismiss iconOnly dismiss size="sm" startIcon={XIcon} aria-label={labels.close} onClick={onClose} /></PopoverClose>}
      >
        <PopoverTitle>{labels.title}</PopoverTitle>
      </SurfaceHeader>

      {/* Body — flat / nested 條件;空條件 → 直接顯 + 加篩選 CTA
          (無條件時不需要 Empty 元件大區塊,單顆 CTA 引導即可。SurfaceFooter 整層拔除,
          + Add filter / + 加篩選器 inline 緊貼最後一條 row,讓 user 感受到「條件」與「加入」屬同一語境)。上下內距 = SurfaceBody 預設的 tight,平鋪 / 巢狀 / 群組清光都一樣:條件列與群組是一串(縫 = 下面的塊距 tight)→ 頂 = 預設 tight、不比縫窄(layoutSpace.spec.md 總原則 ③ 第 3 條;群組框有底色也照一串);只剩「加入篩選器」那一排 = 一筆 → tight;底與頂同值。只由 body 這一層給,群組框不加外距。data-table.spec.md L4「巢狀群組的間距」;【更正 2026-11-14】A70 曾在群組在前時改成 loose(py),user 同日下午問篩選條件第一個距頂是不是應該對齊條件之間的距離(問句;layoutSpace.spec.md 規則 2「一串同樣的條目」有原話),AI 評估同意,改回*/}
      {/* 用 PopoverBody(= SurfaceBody + data-popover-body,長相不變;2026-12-10 BL-386):打開時焦點落在 body 第一個控件(第一列的欄位下拉;
          沒有條件 = 「加入篩選器」),popover.spec.md「A11y 預設」開啟焦點 —— 修前用裸 SurfaceBody,有「恢復預設」時落在標題列那顆 */}
      <PopoverBody ref={bodyRef} className="flex flex-col gap-[var(--layout-space-tight)]">
        {flatTree && flatTree.children.map((cond, idx) => (
          <FilterRow
            key={cond.id}
            index={idx}
            condition={cond}
            conjunction={flatTree.conjunction}
            filterableColumns={filterableColumns}
            onChangeConjunction={setFlatConjunction}
            onChangeField={(v) => {
              const newCol = filterableColumns.find((c) => c.id === v)
              updateFlatCondition(cond.id, { field: v, op: getDefaultOperator(newCol?.type), value: '', datePrecision: datePrecisionOf(newCol), weekStartsOn: weekStartsOnOf(newCol) })
            }}
            onChangeOp={(v) => updateFlatCondition(cond.id, { op: v, value: '' })}
            onChangeValue={(v) => updateFlatCondition(cond.id, { value: v })}
            onRemove={(trigger) => { focusAfterPanelRowRemoval(bodyRef.current, trigger, addRef.current); removeFlatCondition(cond.id) }}
            minWidth={rowMinWidth}
            layout={rowLayout}
            mode="flat"
            labels={labels}
          />
        ))}

        {nestedTree && nestedTree.children.map((group, gIdx) => (
          <GroupBlock
            key={group.id}
            index={gIdx}
            group={group}
            rootConjunction={nestedTree.conjunction}
            filterableColumns={filterableColumns}
            onChangeRootConjunction={setRootConjunction}
            onChangeGroupConjunction={(c) => updateGroup(group.id, { conjunction: c })}
            onChangeCondition={(condId, patch) => updateGroupCondition(group.id, condId, patch)}
            onRemoveCondition={(condId) => removeGroupCondition(group.id, condId)}
            onAddCondition={() => addConditionToGroup(group.id)}
            onRemoveGroup={(trigger) => { focusAfterPanelGroupRemoval(bodyRef.current, trigger, addRef.current); removeGroup(group.id) }}
            canAddCondition={canAddCondition}
            minWidth={rowMinWidth}
            layout={rowLayout}
            labels={labels}
          />
        ))}

        {/* Inline CTA(2026-05-04 A1)— root-level「加篩選」用 tertiary(視覺輕量但有邊界,
            符合 root-CTA 視覺重量);nested 內「加入巢狀篩選」走 text variant(更輕,在 group 內 inline)
            不放 SurfaceFooter:條件與「加入」屬同一語義群,中間插 footer 切斷敘事。
            同一排最右「清除全部」(2026-11-11,同排序面板):tertiary variant(user 2026-11-12 「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」);沒有條件列時不出現(初次掛載自動加的那一列空條件也算一列 —— 同一句原話採用的建議選項「有任何一列就出現」);按下 = 回到空的篩選(保留 flat / nested,mode 掛載後鎖死) */}
        <div className="flex flex-wrap items-center justify-end gap-2" data-panel-add-row="">{/* 放不下時按鈕換到下一行:同 overlay-surface.spec.md「SurfaceFooter」 */}
          <Button
            ref={addRef}
            variant="tertiary" size="sm" className="mr-auto" startIcon={Plus}
            onClick={value.mode === 'flat' ? addFlatCondition : addGroup}
            disabled={!canAddCondition}
          >
            {value.mode === 'nested' ? labels.addGroup : labels.addFilter}
          </Button>
          {showClearAll ? (
            <Button variant="tertiary" size="sm" onClick={(e) => bulk.run(e, value.mode === 'flat' ? createEmptyFilterTree('flat') : createEmptyFilterTree('nested'), labels.clearAllDone)}>{labels.clearAll}</Button>
          ) : null}
        </div>
        {bulk.liveRegion}
      </PopoverBody>
    </div>
  )
}

// Generic + ref forward 套 cast 的 idiom — 對齊 DataTable(同檔家)。
// React.forwardRef 對 generic component 會丟掉 type param,改 cast 成 generic-preserving signature。
export const DataTableFilterPanel = React.forwardRef(DataTableFilterPanelInner) as <TData extends RowData>(
  props: DataTableFilterPanelProps<TData> & { ref?: React.ForwardedRef<HTMLDivElement> }
) => React.ReactElement
;(DataTableFilterPanel as { displayName?: string }).displayName = 'DataTableFilterPanel'
