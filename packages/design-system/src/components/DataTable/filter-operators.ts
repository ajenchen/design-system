/**
 * filter-operators.ts — Advanced Filter Operator Registry SSOT
 *
 * Single source of truth for all filter operator definitions.
 * 51 ops × 9 columnTypes × 12 ValueShapes.
 *
 * **禁止**:component 內 hardcode op 字串。一律走 `OPERATOR_REGISTRY[columnType]`。
 *
 * 設計路線:ClickUp baseline + 合理擴充(string +2, url 獨立 +4, date +2)。
 * 詳細 spec:`./filter-operators.spec.md`
 */

import type { ColumnType } from './column-types'

// ── ValueShape ───────────────────────────────────────────────────────────

/**
 * Filter value 該用什麼 picker — panel 只認 ValueShape,不認 op。
 * 新增 op 只需 map 到既有 shape。
 */
export type ValueShape =
  | 'none'              // is_set / is_not_set / is_true / is_false 純 predicate
  | 'text'              // <Input>
  | 'number'            // <NumberInput>
  | 'date_single'       // <DatePicker> single date
  | 'date_range'        // <DatePickerRange> Ant-style split-input
  | 'date_relative'     // <Select> 預設選項(today/yesterday/this_week/...)
  | 'datetime_single'   // <DatePicker showTime>(includeTime=true)
  | 'datetime_range'    // <DatePickerRange showTime>(includeTime=true)
  | 'select_single'     // <Select>(預留,目前無 op 採用)
  | 'select_multi'      // <SelectMenu multiple>(select.is 也走這)
  | 'person_single'     // <PeoplePicker>(預留)
  | 'person_multi'      // <PeoplePicker multiple>(person.is 也走這)

// ── 運算子的字(預設中文;I18nProvider `data-table-filter-panel.<鍵>` 可換)──────────────
// 一個鍵 = 一個**不同語意**的運算子字(2026-12-01,BL-087):同一個 op 在不同欄型別意思不同時分開 ——
//   文字 / 網址的 `is` / `is_not` 是「字完全相同」(`operatorTextIs`「等於」/ `operatorTextIsNot`「不等於」),
//   單選 / 人員的 `is` / `is_not` 是「就是選的那幾個之一 / 都不是」(`operatorIs`「是」/ `operatorIsNot`「不是」),
//   日期的 `is` 是「同一天」(`operatorDateIs`「是」;2026-12-01 BL-128 從 `operatorIs` 拆出:中文同字,英文照 AG Grid 是 `=` vs `is any of`);
//   人員欄的 `is_set` / `is_not_set` 是「有沒有指派」(`operatorIsAssigned` / `operatorIsNotAssigned`),其餘欄是「有沒有值」(`operatorIsSet` / `operatorIsNotSet`);
//   數字的 `equals` / `not_equals`(`operatorEquals` / `operatorNotEquals`)與文字的 `is` 中文同字,但是另一個 op、另一種比較,各一個鍵。
// 顯示時:面板 `labels.operatorLabels[op]`(依 op 覆寫,最優先)→ I18nProvider 的這一鍵 → 這裡的預設(data-table-filter-labels.ts)。
// 英文(lib/i18n/en-us.ts)整套逐字取自 AG Grid advancedFilter(覆蓋表 lib/i18n/en-us-filter-operators.json;BL-128,user 2026-12-01 定),
// AG Grid 沒有的兩個鍵(has_all_of、相對日期)由 DS 照同一種小寫片語自補、表裡逐個標明(日期不晚於 / 不早於用 AG Grid 原字 <= / >=);2026-12-01 前的 `labelEn` 沒有出處、已刪。

/** 運算子的字,每個鍵一種語意(欄型別寫在各鍵後面) */
export interface FilterOperatorLabels {
  /** contains —— 文字 / 網址 */
  operatorContains: string
  /** does_not_contain —— 文字 / 網址 */
  operatorDoesNotContain: string
  /** is —— 文字 / 網址(字完全相同) */
  operatorTextIs: string
  /** is_not —— 文字 / 網址 */
  operatorTextIsNot: string
  /** starts_with —— 網址 */
  operatorStartsWith: string
  /** ends_with —— 網址 */
  operatorEndsWith: string
  /** is_set —— 有值(文字 / 網址 / 數字 / 日期 / 單選 / 多選) */
  operatorIsSet: string
  /** is_not_set —— 沒有值(同上) */
  operatorIsNotSet: string
  /** equals —— 數字 / 金額 */
  operatorEquals: string
  /** not_equals —— 數字 / 金額 */
  operatorNotEquals: string
  /** gt —— 數字 / 金額 */
  operatorGt: string
  /** gte —— 數字 / 金額 */
  operatorGte: string
  /** lt —— 數字 / 金額 */
  operatorLt: string
  /** lte —— 數字 / 金額 */
  operatorLte: string
  /** is —— 單選 / 人員(就是選的那幾個之一) */
  operatorIs: string
  /** is —— 日期(同一天) */
  operatorDateIs: string
  /** is_not —— 單選 / 人員 */
  operatorIsNot: string
  /** is_before —— 日期 */
  operatorIsBefore: string
  /** is_after —— 日期 */
  operatorIsAfter: string
  /** is_on_or_before —— 日期 */
  operatorIsOnOrBefore: string
  /** is_on_or_after —— 日期 */
  operatorIsOnOrAfter: string
  /** is_between —— 日期 */
  operatorIsBetween: string
  /** is_relative —— 日期(相對日期) */
  operatorIsRelative: string
  /** has_any_of —— 多選 / 多人員 */
  operatorHasAnyOf: string
  /** has_all_of —— 多選 / 多人員 */
  operatorHasAllOf: string
  /** has_none_of —— 多選 / 多人員 */
  operatorHasNoneOf: string
  /** is_set —— 人員 / 多人員(有指派) */
  operatorIsAssigned: string
  /** is_not_set —— 人員 / 多人員(沒指派) */
  operatorIsNotAssigned: string
  /** is_true —— 是非 */
  operatorIsTrue: string
  /** is_false —— 是非 */
  operatorIsFalse: string
}

/** 運算子的預設中文(與 2026-12-01 前 registry 寫死的字逐字相同;registry 的 `label` 從這裡取,不寫第二份) */
// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經面板 `labels.operatorLabels` 或 I18nProvider `data-table-filter-panel.operator*` 換字
export const FILTER_OPERATOR_DEFAULT_LABELS: FilterOperatorLabels = {
  operatorContains: '包含',
  operatorDoesNotContain: '不包含',
  operatorTextIs: '等於',
  operatorTextIsNot: '不等於',
  operatorStartsWith: '開頭為',
  operatorEndsWith: '結尾為',
  operatorIsSet: '已設定',
  operatorIsNotSet: '未設定',
  operatorEquals: '等於',
  operatorNotEquals: '不等於',
  operatorGt: '大於',
  operatorGte: '大於等於',
  operatorLt: '小於',
  operatorLte: '小於等於',
  operatorIs: '是',
  operatorDateIs: '是',
  operatorIsNot: '不是',
  operatorIsBefore: '早於',
  operatorIsAfter: '晚於',
  operatorIsOnOrBefore: '不晚於',
  operatorIsOnOrAfter: '不早於',
  operatorIsBetween: '介於',
  operatorIsRelative: '相對',
  operatorHasAnyOf: '含其中之一',
  operatorHasAllOf: '全部包含',
  operatorHasNoneOf: '不含其中任一',
  operatorIsAssigned: '已指派',
  operatorIsNotAssigned: '未指派',
  operatorIsTrue: '是',
  operatorIsFalse: '否',
}

export type FilterOperatorLabelKey = keyof FilterOperatorLabels

// ── OperatorSpec ────────────────────────────────────────────────────────

export interface OperatorSpec {
  /** Internal key, snake_case, immutable for FilterTree serialization */
  op: string
  /** 預設中文(= `FILTER_OPERATOR_DEFAULT_LABELS[labelKey]`;畫面上的字由面板解析,見上方「運算子的字」) */
  label: string
  /** 這個運算子字的鍵(I18nProvider `data-table-filter-panel.<labelKey>`) */
  labelKey: FilterOperatorLabelKey
  /**
   * Value picker shape.
   * date_* shapes auto-promote to datetime_* when includeTime=true(via `getValueShape`).
   */
  valueShape: ValueShape
}

/** 一條運算子:預設中文從 FILTER_OPERATOR_DEFAULT_LABELS 取(不另寫字面) */
const spec = (op: string, labelKey: FilterOperatorLabelKey, valueShape: ValueShape): OperatorSpec =>
  ({ op, label: FILTER_OPERATOR_DEFAULT_LABELS[labelKey], labelKey, valueShape })

// ── Date Relative Options(13 個,含分組)───────────────────────────────
// 群組順序 + 排列對齊 Linear / Notion / ClickUp 共識:Past → Current → Future
// 群內排列:由遠到近(Past:30 → 7 → 月 → 週 → 昨;Future:明 → 週 → 月 → 7 → 30)
//          中間語義 anchor today/this 排於 Current
// 字:預設中文住 DATE_RELATIVE_DEFAULT_LABELS(I18nProvider `data-table-filter-panel.relativeDate*` 可換;面板的
// `labels.relativeDateGroupLabels` / `relativeDateOptionLabels` 依值覆寫,最優先)。

/** 相對日期群組與選項的字 */
export interface DateRelativeLabels {
  relativeDateGroupPast: string
  relativeDateGroupCurrent: string
  relativeDateGroupFuture: string
  relativeDatePast30Days: string
  relativeDatePast7Days: string
  relativeDateLastMonth: string
  relativeDateLastWeek: string
  relativeDateYesterday: string
  relativeDateToday: string
  relativeDateThisWeek: string
  relativeDateThisMonth: string
  relativeDateTomorrow: string
  relativeDateNextWeek: string
  relativeDateNextMonth: string
  relativeDateNext7Days: string
  relativeDateNext30Days: string
}

/** 相對日期的預設中文(與 2026-12-01 前寫死的字逐字相同) */
// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經面板 `labels.relativeDate*Labels` 或 I18nProvider 換字
export const DATE_RELATIVE_DEFAULT_LABELS: DateRelativeLabels = {
  relativeDateGroupPast: '過去',
  relativeDateGroupCurrent: '目前',
  relativeDateGroupFuture: '未來',
  relativeDatePast30Days: '過去 30 天',
  relativeDatePast7Days: '過去 7 天',
  relativeDateLastMonth: '上月',
  relativeDateLastWeek: '上週',
  relativeDateYesterday: '昨天',
  relativeDateToday: '今天',
  relativeDateThisWeek: '本週',
  relativeDateThisMonth: '本月',
  relativeDateTomorrow: '明天',
  relativeDateNextWeek: '下週',
  relativeDateNextMonth: '下月',
  relativeDateNext7Days: '未來 7 天',
  relativeDateNext30Days: '未來 30 天',
}

const L = DATE_RELATIVE_DEFAULT_LABELS

export const DATE_RELATIVE_GROUPS = [
  { key: 'past',    labelKey: 'relativeDateGroupPast',    label: L.relativeDateGroupPast },
  { key: 'current', labelKey: 'relativeDateGroupCurrent', label: L.relativeDateGroupCurrent },
  { key: 'future',  labelKey: 'relativeDateGroupFuture',  label: L.relativeDateGroupFuture },
] as const

export const DATE_RELATIVE_OPTIONS = [
  // Past
  { value: 'past_30_days',  labelKey: 'relativeDatePast30Days', label: L.relativeDatePast30Days, group: 'past' },
  { value: 'past_7_days',   labelKey: 'relativeDatePast7Days',  label: L.relativeDatePast7Days,  group: 'past' },
  { value: 'last_month',    labelKey: 'relativeDateLastMonth',  label: L.relativeDateLastMonth,  group: 'past' },
  { value: 'last_week',     labelKey: 'relativeDateLastWeek',   label: L.relativeDateLastWeek,   group: 'past' },
  { value: 'yesterday',     labelKey: 'relativeDateYesterday',  label: L.relativeDateYesterday,  group: 'past' },
  // Current
  { value: 'today',         labelKey: 'relativeDateToday',      label: L.relativeDateToday,      group: 'current' },
  { value: 'this_week',     labelKey: 'relativeDateThisWeek',   label: L.relativeDateThisWeek,   group: 'current' },
  { value: 'this_month',    labelKey: 'relativeDateThisMonth',  label: L.relativeDateThisMonth,  group: 'current' },
  // Future
  { value: 'tomorrow',      labelKey: 'relativeDateTomorrow',   label: L.relativeDateTomorrow,   group: 'future' },
  { value: 'next_week',     labelKey: 'relativeDateNextWeek',   label: L.relativeDateNextWeek,   group: 'future' },
  { value: 'next_month',    labelKey: 'relativeDateNextMonth',  label: L.relativeDateNextMonth,  group: 'future' },
  { value: 'next_7_days',   labelKey: 'relativeDateNext7Days',  label: L.relativeDateNext7Days,  group: 'future' },
  { value: 'next_30_days',  labelKey: 'relativeDateNext30Days', label: L.relativeDateNext30Days, group: 'future' },
] as const

// ── Per-columnType op definitions ───────────────────────────────────────

const STRING_OPS: OperatorSpec[] = [
  spec('contains',         'operatorContains',       'text'),
  spec('does_not_contain', 'operatorDoesNotContain', 'text'),
  spec('is',               'operatorTextIs',         'text'),
  spec('is_not',           'operatorTextIsNot',      'text'),
  spec('is_set',           'operatorIsSet',          'none'),
  spec('is_not_set',       'operatorIsNotSet',       'none'),
]

const URL_OPS: OperatorSpec[] = [
  spec('contains',         'operatorContains',       'text'),
  spec('does_not_contain', 'operatorDoesNotContain', 'text'),
  spec('is',               'operatorTextIs',         'text'),
  spec('is_not',           'operatorTextIsNot',      'text'),
  spec('starts_with',      'operatorStartsWith',     'text'),
  spec('ends_with',        'operatorEndsWith',       'text'),
  spec('is_set',           'operatorIsSet',          'none'),
  spec('is_not_set',       'operatorIsNotSet',       'none'),
]

const NUMBER_OPS: OperatorSpec[] = [
  spec('equals',           'operatorEquals',         'number'),
  spec('not_equals',       'operatorNotEquals',      'number'),
  spec('gt',               'operatorGt',             'number'),
  spec('gte',              'operatorGte',            'number'),
  spec('lt',               'operatorLt',             'number'),
  spec('lte',              'operatorLte',            'number'),
  spec('is_set',           'operatorIsSet',          'none'),
  spec('is_not_set',       'operatorIsNotSet',       'none'),
]

const DATE_OPS: OperatorSpec[] = [
  spec('is',               'operatorDateIs',         'date_single'),
  spec('is_before',        'operatorIsBefore',       'date_single'),
  spec('is_after',         'operatorIsAfter',        'date_single'),
  spec('is_on_or_before',  'operatorIsOnOrBefore',   'date_single'),
  spec('is_on_or_after',   'operatorIsOnOrAfter',    'date_single'),
  spec('is_between',       'operatorIsBetween',      'date_range'),
  spec('is_relative',      'operatorIsRelative',     'date_relative'),
  spec('is_set',           'operatorIsSet',          'none'),
  spec('is_not_set',       'operatorIsNotSet',       'none'),
]

const SELECT_OPS: OperatorSpec[] = [
  spec('is',               'operatorIs',             'select_multi'),
  spec('is_not',           'operatorIsNot',          'select_multi'),
  spec('is_set',           'operatorIsSet',          'none'),
  spec('is_not_set',       'operatorIsNotSet',       'none'),
]

const MULTI_SELECT_OPS: OperatorSpec[] = [
  spec('has_any_of',       'operatorHasAnyOf',       'select_multi'),
  spec('has_all_of',       'operatorHasAllOf',       'select_multi'),
  spec('has_none_of',      'operatorHasNoneOf',      'select_multi'),
  spec('is_set',           'operatorIsSet',          'none'),
  spec('is_not_set',       'operatorIsNotSet',       'none'),
]

const PERSON_OPS: OperatorSpec[] = [
  spec('is',               'operatorIs',             'person_multi'),
  spec('is_not',           'operatorIsNot',          'person_multi'),
  spec('is_set',           'operatorIsAssigned',     'none'),
  spec('is_not_set',       'operatorIsNotAssigned',  'none'),
]

const MULTI_PERSON_OPS: OperatorSpec[] = [
  spec('has_any_of',       'operatorHasAnyOf',       'person_multi'),
  spec('has_all_of',       'operatorHasAllOf',       'person_multi'),
  spec('has_none_of',      'operatorHasNoneOf',      'person_multi'),
  spec('is_set',           'operatorIsAssigned',     'none'),
  spec('is_not_set',       'operatorIsNotAssigned',  'none'),
]

const BOOLEAN_OPS: OperatorSpec[] = [
  spec('is_true',          'operatorIsTrue',         'none'),
  spec('is_false',         'operatorIsFalse',        'none'),
]

/**
 * SSOT canonical — 全部 51 ops, 9 columnTypes 對照表.
 *
 * **禁止繞過**:component 內勿 hardcode op 字串(M17 Rule-of-3 + Phase 5 Q3=c TypeScript-enforce 派)。
 * `currency` 共用 `number` op set,渲染依 `column.meta.precision/prefix` 格式化。
 */
export const OPERATOR_REGISTRY: Record<ColumnType, OperatorSpec[]> = {
  string:      STRING_OPS,
  url:         URL_OPS,
  // title(可開啟的文字欄,2026-11-29):值就是一段文字,篩選與文字欄同一組(開詳情是格的行為,不是資料型別的差別)
  title:       STRING_OPS,
  number:      NUMBER_OPS,
  currency:    NUMBER_OPS,
  date:        DATE_OPS,
  // Phase C(2026-05-05):time column 暫先 reuse DATE_OPS shape — advanced filter `time_*`
  // ValueShape 整合留 Phase D+。consumer 走基本 cell render(無 advanced filter)不影響。
  time:        DATE_OPS,
  select:      SELECT_OPS,
  multiSelect: MULTI_SELECT_OPS,
  person:      PERSON_OPS,
  multiPerson: MULTI_PERSON_OPS,
  boolean:     BOOLEAN_OPS,
}

/** Default operator per columnType — 開新 condition 時的 op preset */
export const DEFAULT_OPERATOR: Record<ColumnType, string> = {
  string:      'contains',
  url:         'contains',
  title:       'contains',
  number:      'equals',
  currency:    'equals',
  date:        'is',
  time:        'is',
  select:      'is',
  multiSelect: 'has_any_of',
  person:      'is',
  multiPerson: 'has_any_of',
  boolean:     'is_true',
}

// ── Helpers ─────────────────────────────────────────────────────────────

/**
 * Resolve ValueShape for a given op + columnType + includeTime flag.
 *
 * `date_single` / `date_range` shapes auto-promote to `datetime_single` /
 * `datetime_range` when columnType=`date` && includeTime=true. All other
 * shapes pass-through unchanged.
 *
 * `date_relative` stays as-is(relative 本質 day-level,e.g. `today` =
 * 從今天 00:00 到 23:59:59,跟 includeTime 無關)。
 */
export function getValueShape(
  op: OperatorSpec,
  columnType: ColumnType,
  includeTime?: boolean,
): ValueShape {
  if (columnType === 'date' && includeTime) {
    if (op.valueShape === 'date_single') return 'datetime_single'
    if (op.valueShape === 'date_range') return 'datetime_range'
  }
  return op.valueShape
}

/** Get OperatorSpec by columnType + op key. Returns null if not found. */
export function getOperatorSpec(columnType: ColumnType, op: string): OperatorSpec | null {
  return OPERATOR_REGISTRY[columnType]?.find((o) => o.op === op) ?? null
}
