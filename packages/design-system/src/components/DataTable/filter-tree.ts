/**
 * filter-tree.ts — FilterTree types + helpers + evaluator
 *
 * 抽自 data-table-filter-panel.tsx 為了 file-size budget(panel 拆分)。
 * 純資料結構 + pure functions,無 UI dep。
 *
 * 詳:./filter-operators.spec.md
 */

import {
  startOfDay, endOfDay,
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  addDays, addWeeks, addMonths, subDays,
} from 'date-fns'
import { OPERATOR_REGISTRY, type OperatorSpec } from './filter-operators'
import { resolveWeekStartsOn, type WeekStartsOn } from '@/design-system/lib/date-locale'
import type { ColumnType } from './column-types'
import { columnValueReader, getColumnId, getTableColumnId, type ColumnIdSource, type ColumnValueSource } from './lib/column-meta'
import { dateSortKey } from './lib/column-sorting'

/**
 * 把 relative key 轉成 [start, end] 時間區間(local time,inclusive)。
 * 對齊 Notion / ClickUp idiom — 以「今天」為錨點計算。
 * 週的三個 key 依 `weekStartsOn` 切(condition 帶的這一欄的值;沒帶 = DS 預設語系 zh-TW 的 CLDR = 週日)。
 * 2026-11-24 前這三個 key 寫死週一,跟同一欄的日期選擇器(週日起)不一致 —— user 決策「跟語系的 CLDR (Recommended)」。
 */
function relativeKeyToRange(key: string, now: Date = new Date(), weekStartsOn: WeekStartsOn = resolveWeekStartsOn()): [number, number] | null {
  const today = startOfDay(now)
  const week = { weekStartsOn }
  switch (key) {
    case 'today':        return [today.getTime(), endOfDay(now).getTime()]
    case 'yesterday':    return [startOfDay(subDays(now, 1)).getTime(), endOfDay(subDays(now, 1)).getTime()]
    case 'tomorrow':     return [startOfDay(addDays(now, 1)).getTime(), endOfDay(addDays(now, 1)).getTime()]
    case 'this_week':    return [startOfWeek(now, week).getTime(), endOfWeek(now, week).getTime()]
    case 'last_week':    return [startOfWeek(addWeeks(now, -1), week).getTime(), endOfWeek(addWeeks(now, -1), week).getTime()]
    case 'next_week':    return [startOfWeek(addWeeks(now, 1), week).getTime(), endOfWeek(addWeeks(now, 1), week).getTime()]
    case 'this_month':   return [startOfMonth(now).getTime(), endOfMonth(now).getTime()]
    case 'last_month':   return [startOfMonth(addMonths(now, -1)).getTime(), endOfMonth(addMonths(now, -1)).getTime()]
    case 'next_month':   return [startOfMonth(addMonths(now, 1)).getTime(), endOfMonth(addMonths(now, 1)).getTime()]
    case 'past_7_days':  return [startOfDay(subDays(now, 7)).getTime(), endOfDay(now).getTime()]
    case 'past_30_days': return [startOfDay(subDays(now, 30)).getTime(), endOfDay(now).getTime()]
    case 'next_7_days':  return [startOfDay(now).getTime(), endOfDay(addDays(now, 7)).getTime()]
    case 'next_30_days': return [startOfDay(now).getTime(), endOfDay(addDays(now, 30)).getTime()]
    default: return null
  }
}

// ── Types ────────────────────────────────────────────────────────────────

export type Conjunction = 'and' | 'or'

export interface FilterCondition {
  kind: 'cond'
  /** 唯一 row id(stable across renders) */
  id: string
  /** 對應 column id;空字串 = 尚未選 field(operator/value picker disabled) */
  field: string
  /** OperatorSpec.op key — 對齊 OPERATOR_REGISTRY */
  op: string
  /** 依 ValueShape 解讀的值 */
  value: unknown
  /** Date 欄位比對精度(2026-07-04 Q6 拍板,兌現 spec「includeTime」雙精度契約):
   *  panel 建 condition 時依 column meta 寫入 — includeTime=true → 'ms',否則 'day'
   *  (AG Grid midnight-truncate / MUI X setHours(0,0,0,0) 共識;避 Airtable 邊界漏抓地雷)。
   *  非 date 欄位 / 舊 tree 無此欄 → undefined。只有日期欄才有的運算(is_before 家族、is_between)沒帶 = 'day';
   *  `is` / `is_not` 每一種欄型都用,沒帶就看不出是不是日期欄:`evaluateTree` 有收到 `columns` 就照那一欄補,沒有就照字串比。 */
  datePrecision?: 'day' | 'ms'
  /** Date 欄位「本週 / 上週 / 下週」的週起始日(0 = 週日;2026-11-24):panel 建 condition 時依 column meta 寫入 ——
   *  `meta.weekStartsOn` ?? 由 `meta.locale` 推(語系 → CLDR,`lib/date-locale.ts`)。沒有此欄(非 date 欄 / 舊 tree / consumer 自建)
   *  → DS 預設語系 zh-TW 的 CLDR = 週日。寫入點與 datePrecision 同一組。 */
  weekStartsOn?: WeekStartsOn
}

export interface FilterGroup {
  kind: 'group'
  id: string
  /** group 內 children 共用的 join(全 AND 或全 OR;不允許混) */
  conjunction: Conjunction
  /** ⚠️ 型別鎖死:children 只能 condition,不可再 nested group(1-level cap) */
  children: FilterCondition[]
}

export type FilterTreeFlat = {
  mode: 'flat'
  conjunction: Conjunction
  children: FilterCondition[]
}

export type FilterTreeNested = {
  mode: 'nested'
  conjunction: Conjunction
  children: FilterGroup[]
}

export type FilterTree = FilterTreeFlat | FilterTreeNested

// ── Helpers — public API ────────────────────────────────────────────────

/** Empty FilterTree — consumer 用來 init useState */
export function createEmptyFilterTree(mode: 'flat'): FilterTreeFlat
export function createEmptyFilterTree(mode: 'nested'): FilterTreeNested
export function createEmptyFilterTree(mode: 'flat' | 'nested'): FilterTree {
  if (mode === 'flat') return { mode: 'flat', conjunction: 'and', children: [] }
  return { mode: 'nested', conjunction: 'and', children: [] }
}

/** 是否有任何 active filter — DataTable trigger button checked state 用 */
export function isFilterTreeActive(tree: FilterTree): boolean {
  if (tree.mode === 'flat') {
    return tree.children.some((c) => isConditionComplete(c))
  }
  return tree.children.some((g) => g.children.some((c) => isConditionComplete(c)))
}

/**
 * 空值(格的值與條件的值同一個判法):null / undefined / 空字串 / 空陣列。
 * 多選與多人清空後的值是 `[]`,跟從沒填過一樣是空(filter-operators.spec.md 第 8 節;排序同一條,data-table.spec.md「七、Column Type」空值句)。
 */
function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
}

/** 數字格的值;空白格 = NaN(跟任何數字比都不成立,同日期欄 `toDateMs`)。直接 `Number(null)` / `Number('')` 會得到 0,空白格就被當成 0 */
function toCellNumber(value: unknown): number {
  return isEmptyValue(value) || (typeof value === 'string' && value.trim() === '') ? NaN : Number(value)
}

/** Condition 是否「已填齊」可參與 filter 求值 */
function isConditionComplete(c: FilterCondition): boolean {
  if (!c.field || !c.op) return false
  const spec = getOperatorSpecLoose(c.op)
  if (!spec) return false
  if (spec.valueShape === 'none') return true
  return !isEmptyValue(c.value)
}

/** loose lookup — 我們不知 columnType,試所有 type。
 *  D3 perf(2026-07-06):module-level Map cache — OPERATOR_REGISTRY 是 module 常數,
 *  同一 op key 查詢結果永不變;原每 call 線性掃全 registry,而 evaluateTree 熱路徑
 *  per-row 呼叫時(10k rows × N conditions)放大成數十萬次比較,cache 後 O(1)。 */
const opSpecLooseCache = new Map<string, OperatorSpec | null>()
function getOperatorSpecLoose(op: string): OperatorSpec | null {
  const cached = opSpecLooseCache.get(op)
  if (cached !== undefined) return cached
  let found: OperatorSpec | null = null
  for (const list of Object.values(OPERATOR_REGISTRY)) {
    const hit = list.find((o) => o.op === op)
    if (hit) { found = hit; break }
  }
  opSpecLooseCache.set(op, found)
  return found
}

// ── Deep-equal compare(refresh icon 顯示判定用) ─────────────────────────

/** Compare two FilterTrees structurally — 忽略內部 row id(refresh-detect 不該被內部 id 干擾)*/
export function isFilterTreeEqual(a: FilterTree, b: FilterTree): boolean {
  if (a.mode !== b.mode || a.conjunction !== b.conjunction) return false
  if (a.children.length !== b.children.length) return false
  if (a.mode === 'flat' && b.mode === 'flat') {
    return a.children.every((c, i) => isConditionEqual(c, b.children[i]))
  }
  if (a.mode === 'nested' && b.mode === 'nested') {
    return a.children.every((g, i) => isGroupEqual(g, b.children[i]))
  }
  return false
}

function isGroupEqual(a: FilterGroup, b: FilterGroup): boolean {
  if (a.conjunction !== b.conjunction) return false
  if (a.children.length !== b.children.length) return false
  return a.children.every((c, i) => isConditionEqual(c, b.children[i]))
}

function isConditionEqual(a: FilterCondition, b: FilterCondition): boolean {
  if (a.field !== b.field || a.op !== b.op) return false
  return JSON.stringify(a.value) === JSON.stringify(b.value)
}

// ── Tree Evaluation(globalFilter approach)──────────────────────────────

// ── D3 perf(2026-07-06):per-condition compile-once cache ────────────────
// TanStack globalFilterFn 逐 row 呼叫 evaluateTree,原實作每 row 重做「跨全 rows 不變」
// 的常數工作:isConditionComplete(operator registry 掃描)、dateMs(filterValue) 重 parse、
// filterValue 重 toLowerCase、is_relative 重算時間區間 — 10k rows × N conditions 全額放大。
// Fix:以 condition 物件為 key 的 WeakMap 快取 filterValue 側預解析結果,row loop 只轉
// cellValue 側。Panel 更新走 immutable `{ ...c, ...patch }`(新物件 = 新 cache entry),
// 舊 entry 隨舊 condition 物件 GC — cache 無失效問題。
interface PreparedCondition {
  /** isConditionComplete 結果(registry 掃描一次,取代原 per-row filter 掃描) */
  complete: boolean
  /** filterValue 側是否 Person(物件或含 Person 的陣列) */
  filterIsPerson: boolean
  /** person 比對 ops 的 filter 側 id array(cellValue 是 Person 時也走 person path,故照 op 準備) */
  filterPersonIds: string[] | null
  /** 文字 ops 用:String(filterValue).toLowerCase() */
  filterTextLower: string | null
  /** is / is_not 陣列(多值 OR 語意)逐元素轉小寫 */
  filterTextLowerArr: string[] | null
  /** 單值 date ops(is_before 家族;is / is_not 的日期比對)— datePrecision 已套 */
  filterDateMs: number | null
  /** is_between 兩端(空端 = ±Infinity,語意同原 inline 邏輯) */
  filterDateStart: number | null
  filterDateEnd: number | null
  /** is_relative:快取區間 + 計算當日 stamp(跨日自動重算 — 所有 relative 區間都是
   *  calendar day 的純函數,同日內恆定,見 localDayKey) */
  relRange: [number, number] | null
  relDayKey: number
}

const PERSON_CAPABLE_OPS = new Set(['is', 'is_not', 'has_any_of', 'has_all_of', 'has_none_of'])
const DATE_SINGLE_OPS = new Set(['is_before', 'is_after', 'is_on_or_before', 'is_on_or_after'])
const TEXT_OPS = new Set(['contains', 'does_not_contain', 'starts_with', 'ends_with', 'is', 'is_not'])

const preparedCache = new WeakMap<FilterCondition, PreparedCondition>()

function prepareCondition(c: FilterCondition): PreparedCondition {
  const hit = preparedCache.get(c)
  if (hit) return hit
  const fv = c.value
  const isBetweenPair = c.op === 'is_between' && Array.isArray(fv) && fv.length === 2
  const prepared: PreparedCondition = {
    complete: isConditionComplete(c),
    filterIsPerson: isPersonObject(fv) || (Array.isArray(fv) && fv.some(isPersonObject)),
    filterPersonIds: PERSON_CAPABLE_OPS.has(c.op)
      ? (Array.isArray(fv) ? fv.map(personId) : [personId(fv)])
      : null,
    filterTextLower: TEXT_OPS.has(c.op) ? String(fv).toLowerCase() : null,
    filterTextLowerArr:
      (c.op === 'is' || c.op === 'is_not') && Array.isArray(fv) ? fv.map((v) => String(v).toLowerCase()) : null,
    filterDateMs:
      DATE_SINGLE_OPS.has(c.op) || ((c.op === 'is' || c.op === 'is_not') && (c.datePrecision !== undefined || fv instanceof Date))
        ? toDateMs(fv, c.datePrecision)
        : null,
    filterDateStart: isBetweenPair ? (fv[0] ? toDateMs(fv[0], c.datePrecision) : -Infinity) : null,
    filterDateEnd: isBetweenPair ? (fv[1] ? toDateMs(fv[1], c.datePrecision) : Infinity) : null,
    relRange: null,
    relDayKey: 0,
  }
  preparedCache.set(c, prepared)
  return prepared
}

/** 交給 DataTable / 篩選面板的同一份欄定義。只寫這裡讀的欄位,所以每一種列型別的欄陣列都收 */
export type FilterTreeColumns = ReadonlyArray<ColumnIdSource & ColumnValueSource & {
  meta?: { type?: ColumnType; includeTime?: boolean; locale?: string; weekStartsOn?: WeekStartsOn }
}>

/** 日期欄寫進條件的比對精度;其他欄型 = undefined。'time' 欄暫不寫(值非完整日期,truncate 語意不成立;見 filter-operators.spec v3 time 註)。 */
export const datePrecisionOf = (col: { type?: ColumnType; includeTime?: boolean } | undefined): 'day' | 'ms' | undefined =>
  col?.type === 'date' ? (col.includeTime ? 'ms' : 'day') : undefined

/** 格值是求值讀不懂的物件(清單裡有一個也算)。讀得懂的:文字、數字、日期;人員欄另外讀有 `name` 的物件 */
const isUnreadable = (value: unknown, personal: boolean): boolean => Array.isArray(value)
  ? value.some((v) => isUnreadable(v, personal))
  : value !== null && typeof value === 'object' && !(value instanceof Date) && !(personal && 'name' in value)

/**
 * 這一欄在一列裡的值怎麼拿(filter-operators.spec.md「8. 邊界案例」);跟欄同鍵的不需要 = undefined。
 * 資料裡有同名的鍵就拿它(看「有沒有這個鍵」,不看值空不空);沒有、或那個鍵放的是整個物件 → 照那一欄自己的取值方式。
 */
function readerFor(col: FilterTreeColumns[number] | undefined, field: string): ((row: unknown) => unknown) | undefined {
  if (!col || (String(col.accessorKey) === field && !field.includes('.'))) return undefined // 同鍵的欄(最常見)一格都不多做
  const read = columnValueReader(col)
  if (!read) return undefined
  const type = col.meta?.type
  const personal = !type || type === 'person' || type === 'multiPerson'
  const numeric = type === 'number' || type === 'currency' || type === 'date'
  return (row) => {
    if (row == null) return undefined
    const own = (row as Record<string, unknown>)[field]
    if (field in Object(row) && !isUnreadable(own, personal)) return own
    const value = read(row)
    // 不是數字欄卻拿到數字,而物件有 name 可讀:那個數字是排序用的名次 → 照舊讀物件;沒有 name 的物件讀不出東西,數字就是值
    return own != null && !isUnreadable(own, true) && typeof value === 'number' && !numeric ? own : value
  }
}

// 條件沒帶的日期欄位照欄定義補好、值怎麼拿也先查好;同一個條件 × 同一份 columns 只查一次(逐列求值)
interface ColumnFilled { columns: FilterTreeColumns; filled: FilterCondition; read?: (row: unknown) => unknown }
const columnFilledCache = new WeakMap<FilterCondition, ColumnFilled>()
function withColumn(c: FilterCondition, columns: FilterTreeColumns): ColumnFilled {
  const hit = columnFilledCache.get(c)
  if (hit?.columns === columns) return hit
  // 面板交出來的欄名(`owner.name`)優先;表格自己的 id(`owner_name`)也認
  const col = columns.find((col) => getColumnId(col) === c.field) ?? columns.find((col) => getTableColumnId(col) === c.field)
  const meta = col?.meta
  const filled = meta?.type === 'date'
    ? { ...c, datePrecision: c.datePrecision ?? datePrecisionOf(meta), weekStartsOn: c.weekStartsOn ?? resolveWeekStartsOn(meta.locale, meta.weekStartsOn) }
    : c
  const entry = { columns, filled, read: readerFor(col, c.field) }
  columnFilledCache.set(c, entry)
  return entry
}

/**
 * 整棵 FilterTree 對 row 求 boolean。
 * 配合 DataTable 的 `tableOptions.globalFilterFn`(TanStack v9;篩選列模型已註冊在 `./lib/table-features.ts`,不再傳 `getFilteredRowModel`):
 *
 *   const tree = useState<FilterTree>(createEmptyFilterTree('flat'))
 *   <DataTable tableOptions={{
 *     state: { globalFilter: isFilterTreeActive(tree) ? tree : undefined },
 *     onGlobalFilterChange: setTree,
 *     globalFilterFn: (row, _, t: FilterTree) => evaluateTree(t, row.original, columns),
 *   }} />
 *
 * `columns` = 交給 DataTable 與篩選面板的同一份欄定義。面板建的條件自己帶了 `datePrecision` / `weekStartsOn`,不傳也對;
 * 產品自己組的、以前存的條件沒帶時,照那一欄補(日期欄的「等於 / 不等於」才會照當天比)。不傳又沒帶 = 照字串比。
 * 資料裡沒有跟欄同名的鍵(`accessorFn`、另給 `id`、巢狀路徑 `'owner.name'`)、或那個鍵放的是整個物件時,也要靠它才拿得到值;不傳 = 這些欄怎麼篩都 0 筆。
 *
 * 沒有生效條件時交 `undefined`、不交空的樹:表格引擎看到有值,每次資料變動都把每一列過一遍篩選(2026-12-19;送出一格編輯同機少 1–3ms)。
 */
// any-allow: row-generic — TanStack row.original 是 generic,filter eval 跨 type 必走 any
export function evaluateTree(tree: FilterTree, row: any, columns?: FilterTreeColumns): boolean {
  if (tree.children.length === 0) return true

  if (tree.mode === 'flat') {
    // null = 無 complete condition → pass-through(語意同原 completed.length === 0 分支)
    return evaluateConditionsJoined(tree.children, tree.conjunction, row, columns) ?? true
  }

  // nested — group 沒任何 complete condition 的視為 pass-through(不參與 conjunction),
  // 語意同原 meaningful filter
  let sawMeaningful = false
  for (const g of tree.children) {
    const r = evaluateConditionsJoined(g.children, g.conjunction, row, columns)
    if (r === null) continue
    sawMeaningful = true
    if (tree.conjunction === 'and') {
      if (!r) return false
    } else if (r) {
      return true
    }
  }
  if (!sawMeaningful) return true
  return tree.conjunction === 'and'
}

/** 一組 conditions 依 conjunction 求 boolean;null = 組內無 complete condition(pass-through)。
 *  D3 perf:prepared.complete 取代原 per-row `children.filter(isConditionComplete)`
 *  (registry 掃描 + filter/map 兩個中間陣列 alloc);and/or 短路 — 條件是 pure predicate
 *  無副作用,求值順序 / 省略不影響結果。 */
// any-allow: row-generic
function evaluateConditionsJoined(children: FilterCondition[], conjunction: Conjunction, row: any, columns?: FilterTreeColumns): boolean | null {
  let sawComplete = false
  for (const child of children) {
    const known = columns && withColumn(child, columns)
    const c = known ? known.filled : child
    const prepared = prepareCondition(c)
    if (!prepared.complete) continue
    sawComplete = true
    const matched = evaluateCondition(c, prepared, row, known?.read)
    if (conjunction === 'and') {
      if (!matched) return false
    } else if (matched) {
      return true
    }
  }
  if (!sawComplete) return null
  return conjunction === 'and'
}

// any-allow: row-generic
function evaluateCondition(cond: FilterCondition, prepared: PreparedCondition, row: any, read?: (row: unknown) => unknown): boolean {
  if (!cond.field || !cond.op) return true
  const cellValue = read ? read(row) : row?.[cond.field]
  return matchOperator(cond.op, cellValue, cond.value, cond.datePrecision, prepared, cond.weekStartsOn)
}

// PersonValue identity helper(2026-05-07):
// person/multiPerson cell value 是 `{ name, avatarUrl?, description? }` 物件 — 比對時用 `name`
// 當 stable id(PeoplePicker SSOT 沒有 id field,name 是唯一身分標識)。對齊 Notion / Linear /
// Asana 的 person filter 比對 idiom(都用 name/email 當 id)。
function personId(v: unknown): string {
  if (v && typeof v === 'object' && 'name' in v) return String((v as { name: unknown }).name ?? '')
  return String(v ?? '')
}
function isPersonObject(v: unknown): v is { name: string } {
  return !!v && typeof v === 'object' && 'name' in v
}

// 值怎麼讀 = `dateSortKey`(跟排序同一支)。
// Q6(2026-07-04):date 比對精度 helper — 'ms' 全精度;其餘(含 undefined)day 級
// (本地時區 startOfDay 截斷,對齊 AG Grid / MUI X date 欄 midnight 慣例)。
// D3 perf(2026-07-06):自 matchOperator 內 closure 提升 top-level — prepareCondition
// (filterValue 側,每 condition 一次)與 matchOperator(cellValue 側,每 row)共用同一實作。
function toDateMs(v: unknown, datePrecision?: 'day' | 'ms'): number {
  const ms = dateSortKey(v instanceof Date || typeof v === 'number' ? v : String(v))
  return Number.isNaN(ms) || datePrecision === 'ms' ? ms : startOfDay(ms).getTime()
}

/** `is` / `is_not` 這一次照不照日期比:條件帶了 datePrecision(日期欄),或任一邊本身就是 Date。
 *  長得像日期的字串不算 —— 文字欄也會放 ISO 字串(版本時間、檔名),那裡同一天不同時刻是兩個不同的字。 */
function isDateComparison(cellValue: unknown, filterValue: unknown, datePrecision?: 'day' | 'ms'): boolean {
  return datePrecision !== undefined || cellValue instanceof Date || filterValue instanceof Date
}

/** 本地日曆日 stamp(yyyymmdd)— is_relative 快取跨日失效判定(每 row 1 個 Date alloc,
 *  取代原 relativeKeyToRange 每 row 4-10 個 Date alloc + 區間重算) */
function localDayKey(d: Date): number {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}

// code-quality-allow: long-function — 13-operator switch dispatch table,table-driven 重構會把 op-specific guards 拆出反增 indirection
function matchOperator(op: string, cellValue: unknown, filterValue: unknown, datePrecision?: 'day' | 'ms', prepared?: PreparedCondition, weekStartsOn?: WeekStartsOn): boolean {
  // 不需 value 的 op
  switch (op) {
    case 'is_set':     return !isEmptyValue(cellValue)
    case 'is_not_set': return isEmptyValue(cellValue)
    case 'is_true':    return cellValue === true
    case 'is_false':   return cellValue === false
  }

  // 需 value 但 value 空 → 視為 incomplete,pass-through
  if (isEmptyValue(filterValue)) return true

  // Person-aware specialization(person_single / person_multi)— 物件透過 name 比對。
  // 偵測:cellValue 或 filterValue 任一是 Person object(或包 Person 的陣列)→ 走 personId path。
  // D3 perf:filterValue 側偵測 + id array 消費 prepared 快取(cellValue 側必然 per-row)。
  const cellIsPerson = isPersonObject(cellValue) || (Array.isArray(cellValue) && cellValue.some(isPersonObject))
  const filterIsPerson = prepared
    ? prepared.filterIsPerson
    : isPersonObject(filterValue) || (Array.isArray(filterValue) && filterValue.some(isPersonObject))
  if (cellIsPerson || filterIsPerson) {
    const cellIds = Array.isArray(cellValue) ? cellValue.map(personId) : [personId(cellValue)]
    const filterIds = prepared?.filterPersonIds ?? (Array.isArray(filterValue) ? filterValue.map(personId) : [personId(filterValue)])
    switch (op) {
      case 'is':         return cellIds.length === 1 && filterIds.length >= 1 && filterIds.includes(cellIds[0])
      case 'is_not':     return !(cellIds.length === 1 && filterIds.length >= 1 && filterIds.includes(cellIds[0]))
      case 'has_any_of': return cellIds.some((c) => filterIds.includes(c))
      case 'has_all_of': return filterIds.every((f) => cellIds.includes(f))
      case 'has_none_of':return !cellIds.some((c) => filterIds.includes(c))
      default:           return true
    }
  }

  // (date 精度 helper 已提升為 top-level `toDateMs`;文字 ops 的 filterValue 「轉小寫」 消費
  //  prepared 快取,快取裡沒有該欄位時 inline 算 — D3 perf)

  switch (op) {
    case 'contains':         return String(cellValue ?? '').toLowerCase().includes(prepared?.filterTextLower ?? String(filterValue).toLowerCase())
    case 'does_not_contain': return !String(cellValue ?? '').toLowerCase().includes(prepared?.filterTextLower ?? String(filterValue).toLowerCase())
    // 2026-05-12 Round 6 fix(user 抓 Roadmap 進階篩選「全部」結果空)— impl-vs-spec drift。
    // Per `filter-operators.spec.md` L116「is 直接接受多值,不另設 is_any_of」+ L103-116
    // select(is/is_not + select_multi ValueShape OR 語意)+ L31-32(select.is / person.is 都走
    // select_multi / person_multi ValueShape)。原 impl 只做 single-value 比對,filterValue 是
    // array(全選 options)→ String(array)= "v1,v2" → 永遠 != single cellValue → 結果空。
    // Fix:加 array handling,走 OR 語意:any → match;is_not → every-not-match。
    case 'is':
      // Q6:date 欄位走日期比對非字串 — 「2026-06-01」與「2026-06-01 14:30」
      // 在 day 精度下相等(原字串小寫相等連同日不同格式都漏)
      if (isDateComparison(cellValue, filterValue, datePrecision)) {
        const a = toDateMs(cellValue, datePrecision)
        const b = prepared?.filterDateMs ?? toDateMs(filterValue, datePrecision)
        return !Number.isNaN(a) && a === b
      }
      if (Array.isArray(filterValue)) {
        const cellLower = String(cellValue ?? '').toLowerCase()
        const filterLowers = prepared?.filterTextLowerArr ?? filterValue.map((v) => String(v).toLowerCase())
        return filterLowers.some((v) => cellLower === v)
      }
      return String(cellValue ?? '').toLowerCase() === (prepared?.filterTextLower ?? String(filterValue).toLowerCase())
    case 'is_not':
      if (isDateComparison(cellValue, filterValue, datePrecision)) {
        const a = toDateMs(cellValue, datePrecision)
        const b = prepared?.filterDateMs ?? toDateMs(filterValue, datePrecision)
        return Number.isNaN(a) || a !== b
      }
      if (Array.isArray(filterValue)) {
        const cellLower = String(cellValue ?? '').toLowerCase()
        const filterLowers = prepared?.filterTextLowerArr ?? filterValue.map((v) => String(v).toLowerCase())
        return filterLowers.every((v) => cellLower !== v)
      }
      return String(cellValue ?? '').toLowerCase() !== (prepared?.filterTextLower ?? String(filterValue).toLowerCase())
    case 'starts_with':      return String(cellValue ?? '').toLowerCase().startsWith(prepared?.filterTextLower ?? String(filterValue).toLowerCase())
    case 'ends_with':        return String(cellValue ?? '').toLowerCase().endsWith(prepared?.filterTextLower ?? String(filterValue).toLowerCase())

    case 'equals':     return toCellNumber(cellValue) === Number(filterValue)
    case 'not_equals': return toCellNumber(cellValue) !== Number(filterValue)
    case 'gt':         return toCellNumber(cellValue) > Number(filterValue)
    case 'gte':        return toCellNumber(cellValue) >= Number(filterValue)
    case 'lt':         return toCellNumber(cellValue) < Number(filterValue)
    case 'lte':        return toCellNumber(cellValue) <= Number(filterValue)

    case 'is_before':       return toDateMs(cellValue, datePrecision) < (prepared?.filterDateMs ?? toDateMs(filterValue, datePrecision))
    case 'is_after':        return toDateMs(cellValue, datePrecision) > (prepared?.filterDateMs ?? toDateMs(filterValue, datePrecision))
    case 'is_on_or_before': return toDateMs(cellValue, datePrecision) <= (prepared?.filterDateMs ?? toDateMs(filterValue, datePrecision))
    case 'is_on_or_after':  return toDateMs(cellValue, datePrecision) >= (prepared?.filterDateMs ?? toDateMs(filterValue, datePrecision))
    case 'is_between': {
      if (!Array.isArray(filterValue) || filterValue.length !== 2) return true
      const cv = toDateMs(cellValue, datePrecision)
      const start = prepared?.filterDateStart ?? (filterValue[0] ? toDateMs(filterValue[0], datePrecision) : -Infinity)
      const end = prepared?.filterDateEnd ?? (filterValue[1] ? toDateMs(filterValue[1], datePrecision) : Infinity)
      return cv >= start && cv <= end
    }
    case 'is_relative': {
      // Phase D 完整實作 — relative key → time range → in-range test
      // D3 perf:relativeKeyToRange 所有輸出都是 calendar day 的純函數(today / this_week /
      // past_7_days… 全是日界),同日內恆定 → 以 localDayKey 判跨日,同日重用快取區間
      // (原每 row 重算 4-10 個 Date alloc)。
      let range: [number, number] | null
      if (prepared) {
        const now = new Date()
        const dayKey = localDayKey(now)
        if (prepared.relDayKey !== dayKey) {
          prepared.relRange = relativeKeyToRange(String(filterValue), now, weekStartsOn)
          prepared.relDayKey = dayKey
        }
        range = prepared.relRange
      } else {
        range = relativeKeyToRange(String(filterValue), new Date(), weekStartsOn)
      }
      if (!range) return true  // unknown key,pass-through
      const cv = toDateMs(cellValue, 'ms')
      if (Number.isNaN(cv)) return false  // invalid cellValue → 不命中
      const [start, end] = range
      return cv >= start && cv <= end
    }

    case 'has_any_of': {
      if (!Array.isArray(filterValue)) return true
      if (Array.isArray(cellValue)) return cellValue.some((c) => filterValue.includes(c))
      return filterValue.includes(cellValue)
    }
    case 'has_all_of': {
      if (!Array.isArray(filterValue)) return true
      if (Array.isArray(cellValue)) return filterValue.every((v) => cellValue.includes(v))
      return false
    }
    case 'has_none_of': {
      if (!Array.isArray(filterValue)) return true
      if (Array.isArray(cellValue)) return !cellValue.some((c) => filterValue.includes(c))
      return !filterValue.includes(cellValue)
    }

    default: return true
  }
}
