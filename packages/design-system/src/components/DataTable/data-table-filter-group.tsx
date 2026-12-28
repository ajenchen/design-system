// @internal — DS-internal 單元(filter row / nested-group renderer + 共用 column/operator
// helpers;GroupBlock 為 nested-group renderer,FilterRow / ConjunctionLabel 為其 row 構件、
// flat mode 共用。只被 data-table-filter-panel.tsx 消費);不隨 index.ts re-export 進 npm public surface。
// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - FieldControlGroup:field + op + value 「邊框相接」 接合(field-control-group.spec.md;
//   FilterValuePicker 為 direct child,className forward 不開 wrapper div — 2026-05-04 #2 fix)
// - Button(variant="text" iconOnly)row meta trash / Select(size="sm")conjunction・field・op
//   (data-table.spec.md「四、UI canonical」:trash = form-control row text Button;A6 conjunction)
// - 欄位 / 條件 / 值三格的寬:元件自己的值,只住下面「三格的寬」那幾個常數(只有 FilterRow 在用、不隨密度切換 → 不開 token,
//   token-system.spec.md 判斷流程第 0 題;2026-11-11 token「3全收」從 uiSize.css 收回)
// - Operator SSOT:./filter-operators.ts OPERATOR_REGISTRY(禁 hardcode op 字串)
// - Group container 灰底 bg-muted:color.spec.md L651-654 靜態低重要 surface semantic(2026-05-09 Q3 A)
// 設計規則:./filter-operators.spec.md + ./data-table.spec.md「進階篩選」段

import * as React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { canStartColumnFilter } from './lib/column-meta'
import type { dateFilterFormat } from './lib/date-format'
import { focusAfterPanelRowRemoval, usePanelRemovalRelay } from './lib/panel-row-removal'
import { FieldControlGroup } from '@/design-system/components/FieldControlGroup/field-control-group'
import type { ColumnType } from './column-types'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'
import {
  OPERATOR_REGISTRY,
  DEFAULT_OPERATOR,
  getOperatorSpec,
  getValueShape,
  type ValueShape,
} from './filter-operators'
import { datePrecisionOf, type Conjunction, type FilterCondition, type FilterGroup } from './filter-tree'
import { FilterValuePicker } from './data-table-filter-value-picker'
import type { ResolvedDataTableFilterPanelLabels } from './data-table-filter-labels'

// ── Shared internal types + operator helpers(panel orchestration 也消費)────

export interface FilterColumn {
  /** 面板交出來的欄名(條件的 `field`) */
  id: string
  /** 表格自己認的欄 id(欄頭選單帶進來的、產品照表格組的條件):巢狀路徑沒給 `id` 時跟 `id` 不同 */
  tableId?: string
  label: string
  type: ColumnType
  /** 這一欄關掉了篩選(`lib/column-menu.ts` `columnAllowsFilter`):不能新選,存下來的條件照樣顯示 */
  closed?: boolean
  options?: Array<{ value: string; label: string }>
  /** People pool for person/multiPerson filter picker(對齊 cell-registry meta.people SSOT)*/
  people?: Array<{ name: string; avatarUrl?: string; description?: string }>
  includeTime?: boolean
  /** date 欄的一週從哪天開始(已解析:`meta.weekStartsOn` ?? 由 `meta.locale` 推;panel 的 extractColumns 算一次) */
  weekStartsOn?: WeekStartsOn
  /** date 欄的日期寫法、語言、含不含時間(`lib/date-format.ts`;panel 的 extractColumns 算一次) */
  dateFormat?: (value: unknown) => ReturnType<typeof dateFilterFormat>
}

// 運算子的字:labels.operatorLabels[op](依 op 覆寫,最優先)→ I18nProvider / 預設解析後的 operatorText[labelKey](data-table-filter-labels.ts)
function getOperatorOptions(
  type: ColumnType | undefined,
  labels: Pick<ResolvedDataTableFilterPanelLabels, 'operatorLabels' | 'operatorText'>,
): SelectOption[] {
  const registry = type && OPERATOR_REGISTRY[type] ? OPERATOR_REGISTRY[type] : OPERATOR_REGISTRY.string
  return registry.map((op) => ({ value: op.op, label: labels.operatorLabels[op.op] ?? labels.operatorText[op.labelKey] }))
}

export function getDefaultOperator(type?: ColumnType): string {
  return (type && DEFAULT_OPERATOR[type]) || DEFAULT_OPERATOR.string
}

// Q6(2026-07-04):date 欄位把比對精度寫進 condition(`./filter-tree.ts` datePrecisionOf:includeTime=true → ms,否則 day)。
// 2026-11-24(user 決策「跟語系的 CLDR (Recommended)」):date 欄把「一週從哪天開始」也寫進 condition,
// 「本週 / 上週 / 下週」照這一欄的語系算(filter-tree.ts relativeKeyToRange)。寫入點與 datePrecision 同一組(四處)。
export const weekStartsOnOf = (col: FilterColumn | undefined): WeekStartsOn | undefined =>
  col?.type === 'date' ? col.weekStartsOn : undefined

// ── 三格的寬(data-table.spec.md「四、UI canonical」)──────────────────────

/**
 * 整個面板只有兩種排法,由 `filterRowLayout` 一處決定,每一列都用同一種 → 上下對齊。
 *
 * 平常:「且 / 或」80、欄位 160、條件 120,值拿剩下的。
 * 有任何一條的值是兩個日期(「介於」):平常那種寬放不下兩個日期,整個面板換成下面這一種 —— 「且 / 或」縮到剛好,值先拿夠,條件拿到 121,還有剩的都給欄位;不夠時欄位先讓、再讓條件,最後才縮值。五個數:
 *   值   = 兩端各 82(2020–2030 最寬的一天)+ 箭頭、月曆圖示、內距與框 82(日期區間欄位的三段間距各 8)
 *   條件 = 英文「is between」71 + 左右內距、箭頭與框 50(多選的預設條件「含其中之一」70 也放得下);最窄 = 英文「is none of」66 + 50(中文四個字 56 也放得下)
 *   欄位 = 最寬 160;最窄 = 四個中文字 56 + 50
 * 中文:面板 640 → 135 / 121 / 246(寬鬆密度 131 / 121 / 246),巢狀 760 → 160 / 121 / 253,最窄 560 與手機寬 → 106 / 116 / 200。
 * 英文「And」比「且」寬 13:640 → 122 / 121 / 246(寬鬆密度 118 / 121 / 246)。
 * 寫成 rem:使用者把瀏覽器字級調大時跟著變寬。
 */
const FIELD_MAX = '10rem' // 160
const FIELD_MIN = '6.625rem' // 106
const OPERATOR_MAX = '7.5625rem' // 121
const OPERATOR_MIN = '7.25rem' // 116
const VALUE_FIT = '15.375rem' // 246
// 相鄰兩格共用一道框線(FieldControlGroup 往左疊 1px):三格的寬加起來比整排多 2px,第二格的軌道比畫出來的窄 1px
const FIELD_TRACK = `clamp(${FIELD_MIN}, 100% - ${OPERATOR_MAX} - ${VALUE_FIT} + 2px, ${FIELD_MAX})`
const OPERATOR_TRACK = `calc(clamp(${OPERATOR_MIN}, 100% - ${FIELD_MIN} - ${VALUE_FIT} + 2px, ${OPERATOR_MAX}) - 1px)`
type FilterRowMode = 'flat' | 'nested'
interface FilterRowLayout {
  /** 「且 / 或」那一欄;fit = 照字寬 */
  conjunction: React.CSSProperties
  fit: boolean
  tracks: string
  /** 沒有值的條件(「已設定」等):條件補滿,欄位照樣跟別列對齊 */
  tracksNoValue: string
  /** 視窗比面板下限窄時(`NARROW`)換成這一組;沒有 = 寬不變,列停在下限時的寬(lib/panel-width.ts `panelRowMinWidth`) */
  narrow?: { tracks: string; tracksNoValue: string }
}
// 平常那種排法在下限時,值剩 126:更窄就照「介於」同一套讓法 —— 「且 / 或」縮到剛好、欄位讓到 106、條件讓到 116,值留 126,再不夠才左右捲
const PLAIN_OPERATOR_MAX = '7.5rem' // 120
const PLAIN_VALUE_FIT = '7.875rem' // 126
const PLAIN_FIELD_NARROW = `clamp(${FIELD_MIN}, 100% - ${PLAIN_OPERATOR_MAX} - ${PLAIN_VALUE_FIT} + 2px, ${FIELD_MAX})`
const PLAIN_OPERATOR_NARROW = `calc(clamp(${OPERATOR_MIN}, 100% - ${FIELD_MIN} - ${PLAIN_VALUE_FIT} + 2px, ${PLAIN_OPERATOR_MAX}) - 1px)`
const PLAIN_LAYOUT: FilterRowLayout = {
  conjunction: { width: '5rem', alignContent: 'center' },
  fit: false,
  tracks: `${FIELD_MAX} calc(${PLAIN_OPERATOR_MAX} - 1px) minmax(0, 1fr)`,
  tracksNoValue: `${FIELD_MAX} minmax(0, 1fr)`,
  narrow: { tracks: `${PLAIN_FIELD_NARROW} ${PLAIN_OPERATOR_NARROW} minmax(0, 1fr)`, tracksNoValue: `${PLAIN_FIELD_NARROW} minmax(0, 1fr)` },
}
/** 視窗比面板下限窄 = 下限 + 左右各 1rem(巢狀的下限多 120px = 7.5rem)。三格最少 346 = 106 + 116 + 126 − 共用框線 2 */
const NARROW = {
  flat: {
    conjunction: 'max-[37rem]:!w-auto max-[37rem]:max-w-20',
    fit: 'hidden max-[37rem]:block',
    text: 'max-[37rem]:w-0 max-[37rem]:whitespace-nowrap',
    cells: 'max-[37rem]:w-0 max-[37rem]:min-w-[21.625rem] max-[37rem]:grid-cols-[var(--filter-tracks-narrow)]',
  },
  nested: {
    conjunction: 'max-[44.5rem]:!w-auto max-[44.5rem]:max-w-20',
    fit: 'hidden max-[44.5rem]:block',
    text: 'max-[44.5rem]:w-0 max-[44.5rem]:whitespace-nowrap',
    cells: 'max-[44.5rem]:w-0 max-[44.5rem]:min-w-[21.625rem] max-[44.5rem]:grid-cols-[var(--filter-tracks-narrow)]',
  },
} as const
const RANGE_LAYOUT: FilterRowLayout = {
  conjunction: { maxWidth: '5rem', alignContent: 'center' },
  fit: true,
  tracks: `${FIELD_TRACK} ${OPERATOR_TRACK} minmax(0, 1fr)`,
  tracksNoValue: `${FIELD_TRACK} minmax(0, 1fr)`,
}
const valueShapeOf = (condition: FilterCondition, column: FilterColumn | undefined): ValueShape | null => {
  const opSpec = column ? getOperatorSpec(column.type, condition.op) : null
  return column && opSpec ? getValueShape(opSpec, column.type, column.includeTime) : null
}
/** 條件指的是哪一欄:面板交出來的欄名優先,表格自己的 id 也認(同 `filter-tree.ts` 求值) */
export const columnOfField = (columns: FilterColumn[], field: string): FilterColumn | undefined =>
  columns.find((c) => c.id === field) ?? columns.find((c) => c.tableId === field)
/** 這個面板(平鋪 = 全部條件、巢狀 = 所有群組的條件)用哪一種排法 */
export const filterRowLayout = (conditions: FilterCondition[], columns: FilterColumn[]): FilterRowLayout =>
  conditions.some((c) => /^date(time)?_range$/.test(valueShapeOf(c, columnOfField(columns, c.field)) ?? '')) ? RANGE_LAYOUT : PLAIN_LAYOUT
/** 格子自帶 w-full(= 軌道寬,往左疊 1px 後右邊會空 1px);改成 auto 才會撐滿軌道 */
const CELL = '!w-auto !min-w-0'

// ── ConjunctionLabel ───────────────────────────────────────────────────

function ConjunctionLabel({
  index, conjunction, onChange, layout, mode, labels,
}: {
  layout: FilterRowLayout
  mode: FilterRowMode
  index: number
  conjunction: Conjunction
  onChange: (c: Conjunction) => void
  labels: ResolvedDataTableFilterPanelLabels
}) {
  // index === 0:首 row 顯示靜態「Where」label
  // index === 1:**唯一可改**的 AND/OR Select(連動整 group conjunction)
  // index ≥ 2:被連動的 row,read-only 顯示當前 conjunction 文字(同 Where 視覺,A6 canonical)
  //   對齊 Airtable / Notion / Linear 共識 @benchmark-unverified(non-OSS)
  //   左內距 --field-bleed(框寬 + --field-px = 13):字落在同一欄 index 1 那顆 And/Or 下拉框內的字線上(data-table.spec.md「四、UI canonical」
  //   第一點「對齊下方 Field value 起點」)。2026-11-25 前寫 px-[var(--field-px)],字在 12、下拉的字在 13(框寬那 1px 沒算;Q13 原註「對齊 Field 內部
  //   padding 12px」漏了框)。右內距照舊 --field-px。閘 scripts/gates/browser/reading-context-invariant.mjs G7「篩選面板字線」
  //   h-field-sm + 垂直置中(2026-11-18):文字標籤佔一條條件列的高(條件列的欄位與 index 1 的 Select 都是 size="sm",同一顆 token),
  //   字在裡面垂直置中 → 字的中線 = 旁邊那一條條件的中線。平鋪列(FilterRow 的 items-center)本來就這樣;巢狀的群組標籤
  //   (GroupBlock 包層 pt-2,頂對齊)以前只有一行字高,字的中線比框內第一條條件高 3.5 / 5.5px(標準 / 寬鬆密度,38649f5a 實量)。
  //   規則與依據住 data-table.spec.md「巢狀群組的間距」;閘 data-table-filter-group-spacing-invariant.mjs 的 M 段
  // data-panel-conjunction = 給閘定位這一欄用(同 data-panel-add-row 的寫法),不影響畫面
  // 有「介於」時,這一欄的寬 = And / Or 兩個字裡比較寬的那個 + 下拉的內距、框、箭頭(箭頭 16 + 縫 8 = 1.5rem),最寬 5rem:中文 64、英文 77,省下的寬給右邊三格。
  //   看不見的那一格(fit)每一列都一樣,所以各列同寬,換 And / Or、加減條件都不變。字用 CSS 畫,不進 DOM 文字(讀屏、測試找字只看到真的那一個)
  const narrow = layout.narrow && NARROW[mode]
  const fit = (chrome: string) => (layout.fit || narrow) && (
    <span aria-hidden className={cn('invisible h-0 whitespace-pre text-body before:content-[attr(data-fit)]', narrow && narrow.fit)} data-fit={`${labels.and}\n${labels.or}`} style={{ paddingInlineEnd: `calc(${chrome})` }} />
  )
  // 純文字那兩種不參與撐寬、不折行:產品把「當」換成比「且 / 或」寬的字時,第一列照樣跟下面對齊,字往右伸進間距
  const text = (value: string) => (layout.fit ? <span className="w-0 whitespace-nowrap">{value}</span> : narrow ? <span className={narrow.text}>{value}</span> : value)
  const TEXT_LABEL = cn('shrink-0 h-field-sm grid text-body text-fg-secondary pl-[var(--field-bleed)] pr-[var(--field-px)]', narrow && narrow.conjunction)
  if (index === 0) {
    return <div className={TEXT_LABEL} style={layout.conjunction} data-panel-conjunction="">{fit('1.5rem + 1px')}{text(labels.where)}</div>
  }
  if (index >= 2) {
    const label = conjunction === 'and' ? labels.and : labels.or
    return <div className={TEXT_LABEL} style={layout.conjunction} data-panel-conjunction="">{fit('1.5rem + 1px')}{text(label)}</div>
  }
  // index === 1:可切換的 AND/OR Select
  return (
    <ConjunctionBox className={cn('shrink-0 grid', narrow && narrow.conjunction)} style={layout.conjunction}>
      {fit('1.5rem + 2 * var(--field-bleed)')}
      <Select
        size="sm"
        options={[
          { value: 'and', label: labels.and },
          { value: 'or', label: labels.or },
        ]}
        value={conjunction}
        onChange={(v) => onChange(v as Conjunction)}
        aria-label={labels.conjunctionAriaLabel}
      />
    </ConjunctionBox>
  )
}

function ConjunctionBox(props: React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null)
  usePanelRemovalRelay(ref)
  return <div ref={ref} {...props} data-panel-conjunction="" />
}

// 只有時間的欄還沒有自己的條件,套日期的條件一定 0 筆 → 不能新選(filter-operators.spec.md「2026-05-02 v3 datetime 拍板」第 13 項)。
// 關掉篩選的欄(closed)也不能新選。例外:存下來的條件本來就用了它 → 那一列照樣看得到欄名,才知道要改或刪哪一條
export const canPickColumn = (col: FilterColumn, usedField?: string): boolean => (!col.closed && canStartColumnFilter(col)) || col.id === usedField

// ── FilterRow(flat 用 + group 內共用) ──────────────────────────────

export function FilterRow({
  index, condition, conjunction, filterableColumns,
  onChangeConjunction, onChangeField, onChangeOp, onChangeValue, onRemove, groupRemovalTarget, minWidth, layout, mode, labels,
}: {
  index: number
  layout: FilterRowLayout
  mode: FilterRowMode
  condition: FilterCondition
  conjunction: Conjunction
  filterableColumns: FilterColumn[]
  onChangeConjunction: (c: Conjunction) => void
  onChangeField: (v: string) => void
  onChangeOp: (v: string) => void
  onChangeValue: (v: unknown) => void
  /** 收按下的垃圾桶:焦點接力要以它為基準(lib/panel-row-removal.ts),呼叫端在更新 state 之前用 */
  onRemove: (trigger: HTMLElement) => void
  /** 群組裡的第一條:移除別的群組之後,焦點落在它的垃圾桶(每個群組一個落點) */
  groupRemovalTarget?: boolean
  /** 這一列的最窄寬(lib/panel-width.ts panelRowMinWidth);群組裡的列不傳,由群組撐開 */
  minWidth?: string
  labels: ResolvedDataTableFilterPanelLabels
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  usePanelRemovalRelay(ref)
  const colInfo = columnOfField(filterableColumns, condition.field)
  const field = colInfo?.id ?? condition.field
  const fieldOptions = React.useMemo(
    () => filterableColumns.filter((c) => canPickColumn(c, field)).map((c): SelectOption => ({ value: c.id, label: c.label })),
    [filterableColumns, field],
  )
  const operatorOptions = getOperatorOptions(colInfo?.type, labels)
  const hasField = !!condition.field
  const valueShape = valueShapeOf(condition, colInfo)
  // op 'is_set' / 'is_not_set' 等 shape='none' → 無 value cell,op 自動補滿剩餘寬
  // 注意:valueShape=null(初始無 field 選)時仍 render value cell(disabled placeholder)— 只 'none' 才 fold
  const hasValueCell = valueShape !== 'none'

  // FieldControlGroup 接合 field + op + value 視覺(2026-05-04 E refactor + 多輪 fix):
  //   - border collapse 取代 3 顆獨立 Select 並排
  //   - ConjunctionLabel + Trash 在 group 外層(meta actions,不屬 control 一體)
  //   - **#5 fix**:row 內水平 gap = `gap-2` (8px),layoutSpace 規則 5 緊密相關
  //   - **#2 fix**:FilterValuePicker 直接是 FieldControlGroup direct child(無 wrapper div),CSS variants 命中正確
  return (
    <div ref={ref} className="flex items-center gap-2" style={{ minWidth }}>
      <ConjunctionLabel index={index} conjunction={conjunction} onChange={onChangeConjunction} layout={layout} mode={mode} labels={labels} />
      <FieldControlGroup width="fill" className={cn('flex-1 min-w-0 grid grid-cols-[var(--filter-tracks)]', layout.narrow && NARROW[mode].cells)}
        style={{ ['--filter-tracks' as string]: layout[hasValueCell ? 'tracks' : 'tracksNoValue'], ['--filter-tracks-narrow' as string]: layout.narrow?.[hasValueCell ? 'tracks' : 'tracksNoValue'] }}>
        <Select
          className={cn(CELL, '[&_.text-fg-muted:not(svg)]:!text-fg-secondary')}
          size="sm"
          options={fieldOptions}
          value={field}
          onChange={onChangeField}
          placeholder={labels.fieldPlaceholder}
          aria-label={labels.fieldAriaLabel}
        />
        <Select
          className={CELL}
          size="sm"
          options={operatorOptions}
          value={condition.op}
          onChange={onChangeOp}
          disabled={!hasField}
          placeholder={labels.operatorPlaceholder}
          aria-label={labels.operatorAriaLabel}
        />
        {hasValueCell && (
          <FilterValuePicker
            shape={valueShape}
            value={condition.value}
            onChange={onChangeValue}
            colInfo={colInfo}
            disabled={!hasField}
            ariaLabel={labels.filterValueAriaLabel(colInfo?.label)}
            labels={labels}
            className={CELL}
          />
        )}
      </FieldControlGroup>
      {/* Trash 用 text Button — filter row 是 form-control row,Field 同高對齊(28 md)。
          after = 右邊留給焦點框(外擴 2 + 線寬 2;從按鈕自己的框線內算起):窄視窗左右捲到底時框也畫得完(BL-927) */}
      <Button className="relative after:pointer-events-none after:absolute after:inset-y-0 after:-right-1.5 after:w-1" variant="text" size="sm" iconOnly startIcon={Trash2} aria-label={labels.deleteCondition} data-panel-row-remove="" data-panel-group-removal-target={groupRemovalTarget ? '' : undefined} onClick={(e) => onRemove(e.currentTarget)} />
    </div>
  )
}

// ── GroupBlock(nested 用) ────────────────────────────────────────────

export function GroupBlock({
  index, group, rootConjunction, filterableColumns,
  onChangeRootConjunction, onChangeGroupConjunction,
  onChangeCondition, onRemoveCondition, onAddCondition, onRemoveGroup,
  canAddCondition, minWidth, layout, labels,
}: {
  index: number
  group: FilterGroup
  rootConjunction: Conjunction
  filterableColumns: FilterColumn[]
  onChangeRootConjunction: (c: Conjunction) => void
  onChangeGroupConjunction: (c: Conjunction) => void
  onChangeCondition: (condId: string, patch: Partial<FilterCondition>) => void
  onRemoveCondition: (condId: string) => void
  onAddCondition: () => void
  /** 收按下的「移除空群組」,用途同 FilterRow 的 onRemove */
  onRemoveGroup: (trigger: HTMLElement) => void
  canAddCondition: boolean
  layout: FilterRowLayout
  /** 群組連同左邊連接詞的最窄寬(lib/panel-width.ts panelRowMinWidth) */
  minWidth?: string
  labels: ResolvedDataTableFilterPanelLabels
}) {
  // 群組刪光條件時焦點的退路 =「加入巢狀篩選」
  const groupRef = React.useRef<HTMLDivElement>(null)
  const addRef = React.useRef<HTMLButtonElement>(null)
  const ref = React.useRef<HTMLDivElement>(null)
  usePanelRemovalRelay(ref)
  return (
    <div ref={ref} className="flex items-start gap-2" style={{ minWidth }}>
      <div className="pt-2">
        <ConjunctionLabel index={index} conjunction={rootConjunction} onChange={onChangeRootConjunction} layout={layout} mode="nested" labels={labels} />
      </div>
      {/* Group container 灰底 — `bg-muted`(`--muted` neutral-2,user 2026-05-09 拍板 Q3 A)。對齊 color.spec.md「Static Subtle Background」的 bg-muted(靜態、不能互動的面)。data-panel-filter-group = 給閘定位這個框用(同 data-panel-add-row 的寫法),不影響畫面;框的間距規格在 data-table.spec.md L4「巢狀群組的間距」 */}
      <div ref={groupRef} className={cn('flex-1 min-w-0 rounded-md bg-muted p-2 flex flex-col gap-2', layout.narrow && 'max-[44.5rem]:min-w-min')} data-panel-filter-group="">
        {group.children.map((cond, cIdx) => (
          <FilterRow
            key={cond.id}
            index={cIdx}
            condition={cond}
            conjunction={group.conjunction}
            filterableColumns={filterableColumns}
            onChangeConjunction={onChangeGroupConjunction}
            onChangeField={(v) => {
              const newCol = filterableColumns.find((c) => c.id === v)
              onChangeCondition(cond.id, { field: v, op: getDefaultOperator(newCol?.type), value: '', datePrecision: datePrecisionOf(newCol), weekStartsOn: weekStartsOnOf(newCol) })
            }}
            onChangeOp={(v) => onChangeCondition(cond.id, { op: v, value: '' })}
            onChangeValue={(v) => onChangeCondition(cond.id, { value: v })}
            onRemove={(trigger) => { focusAfterPanelRowRemoval(groupRef.current, trigger, addRef.current); onRemoveCondition(cond.id) }}
            groupRemovalTarget={cIdx === 0}
            layout={layout}
            mode="nested"
            labels={labels}
          />
        ))}
        {/* Q9 — text variant 對齊 inline 派 + 視覺輕量 */}
        <div className="flex items-center justify-between">
          <Button ref={addRef} variant="text" size="sm" startIcon={Plus} onClick={onAddCondition} disabled={!canAddCondition}>
            {labels.addNestedFilter}
          </Button>
          {group.children.length === 0 && (
            <Button variant="text" size="sm" startIcon={Trash2} danger data-panel-group-removal-target="" onClick={(e) => onRemoveGroup(e.currentTarget)}>
              {labels.removeEmptyGroup}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
