// @internal — DataTableFilterPanel chrome/operator/value-picker labels shared by
// panel orchestration, row/group rendering, and value-picker dispatch.

import { resolveI18nLabels, type I18nTranslate } from '@/design-system/lib/i18n/i18n-context'
import {
  DATE_RELATIVE_DEFAULT_LABELS,
  FILTER_OPERATOR_DEFAULT_LABELS,
  type DATE_RELATIVE_GROUPS,
  type DATE_RELATIVE_OPTIONS,
  type DateRelativeLabels,
  type FilterOperatorLabels,
} from './filter-operators'

type RelativeDateGroupKey = (typeof DATE_RELATIVE_GROUPS)[number]['key']
type RelativeDateValue = (typeof DATE_RELATIVE_OPTIONS)[number]['value']

export interface DataTableFilterPanelLabels {
  title: string
  resetToDefault: string
  /** 「恢復預設」按下後的 polite 播報 */
  resetToDefaultDone: string
  /** 「加篩選」那一排最右的「清除全部」 */
  clearAll: string
  /** 「清除全部」按下後的 polite 播報 */
  clearAllDone: string
  close: string
  where: string
  and: string
  or: string
  conjunctionAriaLabel: string
  fieldPlaceholder: string
  fieldAriaLabel: string
  operatorPlaceholder: string
  operatorAriaLabel: string
  valuePlaceholder: string
  numberPlaceholder: string
  relativeDatePlaceholder: string
  singleSelectPlaceholder: string
  multiSelectPlaceholder: string
  multiSelectEmptyText: string
  peoplePlaceholder: string
  peopleSearchPlaceholder: string
  peopleSearchAriaLabel: string
  peopleEmptyText: string
  filterValueAriaLabel: (columnLabel?: string) => string
  /** 每一列刪除鈕的 aria-label 與提示;選了欄位之後,元件在後面接欄名(「刪除 狀態」) */
  deleteCondition: string
  addFilter: string
  addGroup: string
  addNestedFilter: string
  removeEmptyGroup: string
  /**
   * Operator key → visible label override(依 op,最優先)。沒給的 op 照 I18nProvider `data-table-filter-panel.<運算子鍵>`
   * → registry 預設中文(`filter-operators.ts` `FILTER_OPERATOR_DEFAULT_LABELS`,每條運算子的 `labelKey`)。
   */
  operatorLabels: Partial<Record<string, string>>
  /** Relative-date group/value overrides(依值,最優先);沒給的照 I18nProvider `relativeDate*` → registry 預設。 */
  relativeDateGroupLabels: Partial<Record<RelativeDateGroupKey, string>>
  relativeDateOptionLabels: Partial<Record<RelativeDateValue, string>>
}

/** 三個依鍵覆寫的 map 以外的面板字(I18nProvider `data-table-filter-panel.<鍵>` 換的就是這一份) */
type DataTableFilterPanelChromeLabels = Omit<DataTableFilterPanelLabels, 'operatorLabels' | 'relativeDateGroupLabels' | 'relativeDateOptionLabels'>

// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` 或 I18nProvider `data-table-filter-panel.*` 換字。
// where / and / or 的中文預設「當 / 且 / 或」(2026-12-01 BL-128;修前中文預設夾英文 Where / And / Or,違反 lib/i18n/README.md「Fallback chain」3「DS 預設 = 中文」):
// 「當」= user 2026-12-01 決策頁「where中文用字照你建議」;「且 / 或」= MUI X DataGrid zhTW `filterPanelOperatorAnd: '且'`、`filterPanelOperatorOr: '或'`
//(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/locales/zhTW.ts#L143-L144 ;DS 篩選列與 MUI X 同一種「欄位 / 運算子 / 值」版面)【AI 推導,證據收斂】。
// 英文字表(lib/i18n/en-us.ts)照舊 Where / And / Or。
const DATA_TABLE_FILTER_PANEL_CHROME_LABELS: DataTableFilterPanelChromeLabels = {
  title: '篩選',
  resetToDefault: '恢復預設',
  resetToDefaultDone: '已恢復預設篩選條件',
  clearAll: '清除全部',
  clearAllDone: '已清除全部篩選條件',
  close: '關閉',
  where: '當',
  and: '且',
  or: '或',
  conjunctionAriaLabel: '連接詞 — 同 group 共用',
  fieldPlaceholder: '選擇欄位',
  fieldAriaLabel: '篩選欄位',
  operatorPlaceholder: '運算子',
  operatorAriaLabel: '篩選運算子',
  valuePlaceholder: '輸入值…',
  numberPlaceholder: '輸入數字…',
  relativeDatePlaceholder: '選擇相對日期',
  singleSelectPlaceholder: '選擇值',
  multiSelectPlaceholder: '選擇值…',
  multiSelectEmptyText: '沒有符合的值',
  peoplePlaceholder: '選擇人員',
  peopleSearchPlaceholder: '搜尋人員…',
  peopleSearchAriaLabel: '搜尋篩選人員',
  peopleEmptyText: '沒有符合的人員',
  filterValueAriaLabel: (columnLabel) => columnLabel ? `${columnLabel} 篩選值` : '篩選值',
  deleteCondition: '刪除',
  addFilter: '加篩選',
  addGroup: '加入篩選器',
  addNestedFilter: '加入巢狀篩選',
  removeEmptyGroup: '移除空群組',
}

// code-quality-allow: dead-export — public i18n defaults, re-exported by panel.
export const DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS: DataTableFilterPanelLabels = {
  ...DATA_TABLE_FILTER_PANEL_CHROME_LABELS,
  operatorLabels: {},
  relativeDateGroupLabels: {},
  relativeDateOptionLabels: {},
}

/**
 * 面板內部用的解析結果:`labels` prop 的形狀 + 運算子與相對日期解析後的字(I18nProvider → 預設)。
 * 顯示時:`operatorLabels[op]` → `operatorText[spec.labelKey]`;相對日期同法(`relativeDate*Labels[值]` → `relativeDateText[labelKey]`)。
 */
export interface ResolvedDataTableFilterPanelLabels extends DataTableFilterPanelLabels {
  operatorText: FilterOperatorLabels
  relativeDateText: DateRelativeLabels
}

/**
 * 每個字照 lib/i18n/README.md「Fallback chain」:`labels` prop → I18nProvider `data-table-filter-panel.<鍵>` → DS 預設。
 * 三個依鍵覆寫的 map(operatorLabels / relativeDateGroupLabels / relativeDateOptionLabels)照舊與預設深合併、最優先。
 */
export function resolveDataTableFilterPanelLabels(
  t: I18nTranslate,
  overrides?: Partial<DataTableFilterPanelLabels>,
): ResolvedDataTableFilterPanelLabels {
  const { operatorLabels, relativeDateGroupLabels, relativeDateOptionLabels, ...chrome } = overrides ?? {}
  return {
    ...resolveI18nLabels(t, 'data-table-filter-panel', DATA_TABLE_FILTER_PANEL_CHROME_LABELS, chrome),
    operatorLabels: {
      ...DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS.operatorLabels,
      ...operatorLabels,
    },
    relativeDateGroupLabels: {
      ...DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS.relativeDateGroupLabels,
      ...relativeDateGroupLabels,
    },
    relativeDateOptionLabels: {
      ...DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS.relativeDateOptionLabels,
      ...relativeDateOptionLabels,
    },
    operatorText: resolveI18nLabels(t, 'data-table-filter-panel', FILTER_OPERATOR_DEFAULT_LABELS),
    relativeDateText: resolveI18nLabels(t, 'data-table-filter-panel', DATE_RELATIVE_DEFAULT_LABELS),
  }
}
