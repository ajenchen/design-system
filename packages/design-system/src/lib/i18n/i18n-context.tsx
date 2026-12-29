import * as React from 'react'
import { dsDevWarn } from '../dev-warnings'

/**
 * DS i18n Route B — additive I18nProvider + useI18n hook
 *
 * ── 背景 ──
 * Route A(2026-04-24 shipped)= individual prop override(Notice dismissAriaLabel /
 * FileViewer labels / etc)+ `// i18n-allow` marker。
 *
 * Route B(本 module)= opt-in context provider,consumer 傳 labels catalog 一次性
 * 注入全 DS,個別 prop 不需每個 call site 傳。**可選用** — 沒
 * 包 provider 時各元件照 prop 與預設文字(Fallback chain 見下)。
 *
 * ── Fallback chain(每個 label resolution)──
 *   1. Consumer 傳的 prop(e.g. `<Pagination prevAriaLabel="X" />`)
 *   2. Context labels(useI18n().t('pagination', 'previous', default))
 *   3. DS default(CJK `i18n-allow` rationale)
 *
 * ── Usage ──
 *
 * ```tsx
 * // Consumer app root
 * import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
 *
 * const labels = {
 *   dialog: { close: 'Close' },
 *   pagination: { previous: 'Previous page', next: 'Next page' },
 *   // ... 只寫需要換的鍵(可換的鍵見 README「全部可換的鍵」,型別 I18nLabelCatalog)
 * }
 *
 * <I18nProvider labels={labels}>
 *   <App />
 * </I18nProvider>
 * ```
 *
 * ```tsx
 * // DS component internal(opt-in migration)
 * import { useI18n } from '@/design-system/lib/i18n/i18n-context'
 *
 * const { t } = useI18n()
 * <button aria-label={props.prevAriaLabel ?? t('pagination', 'previous', '上一頁')}>
 * ```
 *
 * ── 為什麼 opt-in(不強制)──
 * DS 目前大半 component 都走 prop override,強制 all-or-nothing migration 需要
 * 17 files × multi-location refactor 的協調成本。Route B 讓既有 prop API 繼續
 * 工作,同時開放 context-based i18n 給想統一管理的 consumer。
 *
 * ── 為什麼 hierarchical key(component, label)而非 flat key ──
 * Flat key(e.g. 'pagination.previous')需要命名 convention + grep-based validation;
 * hierarchical object 天然分 namespace + TypeScript 可做 discriminated union。
 */

/**
 * Labels catalog 結構:`{ [componentKey]: { [labelKey]: translatedString } }`
 *
 * Consumer 可透過 module augmentation 擴充 type safety:
 *
 * ```ts
 * declare module '@/design-system/lib/i18n/i18n-context' {
 *   interface I18nLabels {
 *     dialog?: { close?: string }
 *     pagination?: { label?: string; previous?: string; next?: string; pageSize?: string }
 *   }
 * }
 * ```
 */
/**
 * 字表裡一個鍵的值:字串,或帶參數的句子(函式,參數照該元件 `labels` 同名鍵的簽名 —— 例 `calendar.grid: (monthTitle) => …`)。
 * 2026-12-01 前只收字串(BL-086):帶參數的句子只能經每個元件自己的 `labels` prop 換,產品每一處都要傳。
 * 世界級同做法:MUI X `localeText` 的函式項(例 `toolbarFiltersTooltipActive: (count) => …`,
 * https://github.com/mui/mui-x/blob/master/packages/x-data-grid/src/constants/localeTextConstants.ts )。
 * 各鍵的確切型別見 `I18nLabelCatalog`(由原始碼機械產生,`./i18n-label-catalog.ts`)。
 */
// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export type I18nLabelValue = string | ((...args: never[]) => string)

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export interface I18nLabels {
  [componentKey: string]: Record<string, I18nLabelValue | undefined> | undefined
}

const I18nContext = React.createContext<I18nLabels | null>(null)

export interface I18nProviderProps {
  /** Labels catalog。空 object OK(代表用 all defaults)。Partial 覆寫 OK(只填需要翻的)。 */
  labels: I18nLabels
  children: React.ReactNode
}

/**
 * I18nProvider — consumer-optional wrapper 注入 labels catalog。
 *
 * 沒包 → `useI18n().t()` 每次返 fallback(= DS CJK defaults)。
 * 包 → 該 labels 取代對應 DS defaults;未填的 key 仍 fallback。
 *
 * **巢狀會合併**(2026-11-27,workspace H 組 H23):內層 provider 讀外層的 labels,以 componentKey 為單位合併 ——
 * 內層沒寫的 componentKey 照外層;同一個 componentKey 兩層都寫時以內層那一組為準(整組,不逐字合併)。
 * 修前內層整份取代外層,包一層只換某一區字的 provider,
 * 那一區裡其他元件的字就退回 DS 預設中文。閘:`scripts/tools/i18n-labels-override-invariant.mjs` I-nest-* 兩格。
 */
// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export function I18nProvider({ labels, children }: I18nProviderProps) {
  const outer = React.useContext(I18nContext)
  // 依 [外層, labels] memo:兩者都沒變就是同一個 value,不讓 consumer 因為 parent 重畫而跟著重畫
  const value = React.useMemo(() => (outer ? { ...outer, ...labels } : labels), [outer, labels])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export interface I18nHookResult {
  /**
   * Translate:return labels[componentKey]?.[labelKey] ?? fallback。
   *
   * @param componentKey - 元件 namespace(kebab-case,e.g. 'pagination' / 'file-upload')
   * @param labelKey - 該元件內的 label 名(camelCase,e.g. 'previous' / 'close')
   * @param fallback - DS default(無 context / no key 時用)
   */
  t: I18nTranslate
  /** 當前 labels catalog(null = 無 provider)。Debug / advanced use */
  labels: I18nLabels | null
}

/**
 * `t` 的兩種形狀:預設是字串 → 回字串;預設是函式(帶參數的句子)→ 回同一個簽名的函式。
 * 字表裡同一個鍵的值型別跟預設不同(該給函式卻給了字串,或反過來)→ 不採用、回預設(型別錯的字不能畫上去;開發模式警告一次)。
 */
// code-quality-allow: dead-export — public API surface(useI18n().t 的型別,下游自己包 hook 時用)2026-12-01(BL-086)
export interface I18nTranslate {
  (componentKey: string, labelKey: string, fallback: string): string
  <F extends (...args: never[]) => string>(componentKey: string, labelKey: string, fallback: F): F
}

/**
 * useI18n — DS 元件內消費 labels catalog。
 *
 * **Fallback chain**(每 label resolution):
 *   1. Consumer 傳的 prop(call site 最優先)
 *   2. Context `labels[componentKey][labelKey]`
 *   3. DS default(fallback 參數,i18n-allow 的 CJK)
 *
 * 無 I18nProvider 環境:`labels` = null,`t()` 每次直接返 fallback。**不拋 error**
 *(跟 Field context 等 DS 其他 optional context 同 pattern)。
 */
// code-quality-allow: dead-export — public API surface — consumer-exposed for future use(2026-12-01 複查:root 出口,BL-086 改成回 I18nTranslate)
export function useI18n(): I18nHookResult {
  const labels = React.useContext(I18nContext)
  const t = React.useMemo(() => makeTranslate(labels), [labels])
  return { t, labels }
}

const warnedMismatch = new Set<string>()

function makeTranslate(labels: I18nLabels | null): I18nTranslate {
  function t(componentKey: string, labelKey: string, fallback: string): string
  function t<F extends (...args: never[]) => string>(componentKey: string, labelKey: string, fallback: F): F
  function t(componentKey: string, labelKey: string, fallback: I18nLabelValue): I18nLabelValue {
    const value = labels?.[componentKey]?.[labelKey]
    if (value === undefined) return fallback
    if (typeof value !== typeof fallback) {
      if (process.env.NODE_ENV !== 'production') {
        const id = `${componentKey}.${labelKey}`
        if (!warnedMismatch.has(id)) {
          warnedMismatch.add(id)
          dsDevWarn('i18n/label-type-mismatch', `[I18nProvider] ${id} 要的是${typeof fallback === 'function' ? '函式(帶參數的句子)' : '字串'},字表給的是${typeof value === 'function' ? '函式' : '字串'} —— 不採用,用 DS 預設`)
        }
      }
      return fallback
    }
    return value
  }
  return t
}

/**
 * @internal 元件內部用:把一整份預設字物件(`labels` prop 的形狀)逐鍵解析成最終的字 ——
 * 每個鍵各自照「Fallback chain」:`labels` prop → I18nProvider `<componentKey>.<鍵>` → 預設。字串與函式(帶參數的句子)同一條路。
 * `keyPrefix`:同一個 componentKey 底下兩個零件的鍵會撞名時加前綴(I18nProvider 的鍵 = 前綴 + 鍵首字大寫;例 AgentDecisionCard 的 `decisionCancel`)。
 * 鍵清單就是預設字物件的鍵 —— `scripts/gates/static/i18n-label-catalog.mjs` 由這裡機械讀出字表型別與 README 鍵清單。
 */
export function resolveI18nLabels<T extends object>(
  t: I18nTranslate,
  componentKey: string,
  defaults: T,
  overrides?: Partial<T>,
  options?: { keyPrefix?: string },
): T {
  const resolved = { ...defaults }
  const prefix = options?.keyPrefix
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    const i18nKey = prefix ? prefix + key.charAt(0).toUpperCase() + key.slice(1) : key
    const own = overrides?.[key]
    resolved[key] = (own !== undefined ? own : t(componentKey, i18nKey, defaults[key] as unknown as string)) as unknown as T[typeof key] // 2026-12-01(BL-086):預設字物件的值是字串或函式(I18nLabelValue),T 是泛型物件、TS 縮不到逐鍵的值型別;t() 依預設字的型別回同型別的值(型別錯回預設),逐鍵寫回不改形狀
  }
  return resolved
}

/** @internal `resolveI18nLabels` 的 hook 版(依 I18nProvider 字表、預設字物件與 `labels` prop memo)。 */
export function useI18nLabels<T extends object>(
  componentKey: string,
  defaults: T,
  overrides?: Partial<T>,
  options?: { keyPrefix?: string },
): T {
  const { t } = useI18n()
  const prefix = options?.keyPrefix
  return React.useMemo(
    () => resolveI18nLabels(t, componentKey, defaults, overrides, prefix ? { keyPrefix: prefix } : undefined),
    [t, componentKey, defaults, overrides, prefix],
  )
}
