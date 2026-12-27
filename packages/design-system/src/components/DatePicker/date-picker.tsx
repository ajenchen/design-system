// code-quality-allow: file-size — foundational composite(DatePicker single + Range + showTime + format/ISO helpers + TimePickerSidePanel sub-components),拆 sub-file 會 (a) 增 cross-file context binding 複雜度 (b) M21 過度抽象(每 helper 1 consumer)。等 inline filter UI 真接入第 2 consumer 再拆。
/**
 * ── 消費的 SSOT ──(本段只列日期時間的文字寫法;其餘見各 import 旁的註解)
 * - 日期 / 時間的預設寫法、合併顯示、打字解析的上下午: `./range-format.ts`(DATE-TIME(定)2026-11-26:日期一律補零、時間 12 / 24 跟語系;
 *   date-picker.spec.md「格式化」「區間檢視合併(formatRange)」「Typed input」)
 * - showTime 面板的 12 / 24 小時(上下午欄、時欄 12 / 01…11、面板標題)與空白提示字: `./range-format.ts` `resolveTimePanelFormat` /
 *   `formatPanelTime` / `timePlaceholder`(TIME-12H-PANEL(定)2026-11-26,與欄位裡的字同一份判斷);面板寬
 *   `../TimePicker/time-columns.tsx` `timeColumnsWidthClass`(date-picker.spec.md「showTime」)
 * - 預設語系與週起始日: `../../lib/date-locale.ts`
 * - Range 作用端(RANGE-END(定)2026-11-27;date-picker.spec.md「Active-end 機制」視覺指示,見 RANGE_END_BOX 註解):
 *   盒子 = 欄位裡 Tag 的四邊等距矩形(`../Field/field-wrapper.tsx` `fieldTagInsetX` 同一個式子;高 = `--tag-height-*`;圓角同 Tag `rounded-md`);
 *   面板開著那一端鋪 `--primary-subtle`(欄位錯誤時 `--error-subtle`,顏色跟外框走);面板關著時鍵盤停在那一顆 = `focus-ring-inset`
 *   (`styles/base.css`;focus-canonical.md 規則二 + 「框怎麼畫」);高對比模式(forced-colors)淺藍底換系統色 `Highlight` / `HighlightText`
 */
import * as React from 'react'
import { escapeLayerProps, isEscapeForControl, isEscapeTakenElsewhere } from '@/design-system/lib/overlay-escape'
import { useCompositeFieldBlur, useOwnTreeEvents, fieldOpenProps } from '@/design-system/lib/composite-field-focus'
import { Calendar as CalendarIcon, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth } from '@/design-system/components/Field/field-types'
import { readonlyTabStopProps, readonlyFieldAria, fieldWrapperStyles, fieldWidthVariant, fieldWidthStyle, bareInputStyles, nakedCellRowModeAlign, fieldDisplayTextClass, focusFieldInputFromChrome } from '@/design-system/components/Field/field-wrapper'
import { FieldClearButton } from '@/design-system/components/Field/field-clear-button'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Popover, PopoverTrigger, PopoverAnchor, PopoverContent } from '@/design-system/components/Popover/popover'
import { FieldMenuAlignScope } from '@/design-system/lib/overlay-placement'
import { OVERLAY_PREFERRED_PLACEMENT } from '@/design-system/tokens/elevation/overlay-geometry'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { useFieldFocusTruncated, useTruncated } from '@/design-system/hooks/use-truncated'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { DateGrid, EMPHASIS_FOCUS_RING_CLASSNAME, RANGE_PREVIEW_ARMED_CLASSNAME, RANGE_PREVIEW_CLASSNAMES, RANGE_TRACK_CLASSNAMES } from '@/design-system/components/DateGrid/date-grid'
import { computeRangePreview, rangePreviewModifiers } from './range-preview'
// 合併顯示 + 日期 / 時間的預設寫法 + 打字解析的上下午(DATE-TIME(定)2026-11-26:日期一律補零、時間 12 / 24 跟語系;date-picker.spec.md「格式化」)
import { formatDateRange, formatDateRangeEndpoint, DATE_RANGE_DEFAULT_DATE_OPTIONS, resolveDateRangeFormatOptions, parseTimeText, resolveTimePanelFormat, formatPanelTime, timePlaceholder, type TimePanelFormat } from './range-format'
// 產品給的日期段寫法(`DateFormatOptions.format`,BL-095):帶時間的值把日期段換成它寫的字,其餘照 Intl 跟語系(date-picker.spec.md「格式化」)
import { dateSegmentSlotOptions, formatWithDateSegment } from './range-format'
import { Button } from '@/design-system/components/Button/button'
import { SurfaceFooter } from '@/design-system/patterns/overlay-surface/overlay-surface'
import { useFieldContext, useFieldControlIdentity, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid, useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { NowButton } from '@/design-system/components/TimePicker/now-button'
import {
  TimeColumns,
  isoToTimeParts,
  nowTimeParts,
  timePartsToString,
  timeColumnsWidthClass,
  type TimeParts,
  type TimeStep,
} from '@/design-system/components/TimePicker/time-columns'
import { useLatePick } from '@/design-system/components/TimePicker/use-late-pick'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'
import { afterFocusLands } from '@/design-system/lib/focus-landing'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { DEFAULT_DATE_LOCALE, resolveWeekStartsOn, type WeekStartsOn } from '@/design-system/lib/date-locale'
import { FIELD_TRIGGER_OWN_CLICK, fieldClickToggles, keepFocusOnPointerPress, pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { POINTER_FOCUS_ATTR, pointerFocusGuard } from '@/design-system/lib/pointer-focus-guard'
import { resolveI18nLabels, useI18n, type I18nTranslate } from '@/design-system/lib/i18n/i18n-context'

// ── Format ──────────────────────────────────────────────────────────────────

export interface DateFormatOptions {
  /**
   * Intl.DateTimeFormat options(預設 { year: 'numeric', month: '2-digit', day: '2-digit' };`showTime` 時再補時、分 ——
   * 12 / 24 小時跟語系,zh-TW「2026/07/05 下午2:30」)。自己寫了時間欄位(例 `hourCycle: 'h23'`)就照它;規則見 date-picker.spec.md「格式化」。
   */
  formatOptions?: Intl.DateTimeFormatOptions
  /**
   * 語系(BCP 47,預設 'zh-TW' = `DEFAULT_DATE_LOCALE`)。傳了 `formatOptions` / `locale` 才走 `Intl.DateTimeFormat`;
   * 日曆面一週從哪天開始也由它推(沒傳 `weekStartsOn` 時,語系 → CLDR,`lib/date-locale.ts`)。
   */
  locale?: string
  /**
   * 日期段的寫法(函式):收到那一天的 `Date`,回日期段的字 —— 給語系沒有的寫法用,例英文介面、平台規定日期一律 `2026/07/15`:
   * 傳一支回「年 / 兩位數月 / 兩位數日」的函式,配 `locale="en-US"`(範例:Calendar 設計規格「元件檢閱器」切 eventDateFormat)。
   * **只寫日期段**:`showTime` 的時間段、日期與時間之間的字(en-US「, 」)、`DatePicker.Range` 合併顯示的區間連接字(en-US「 – 」)仍照 `locale` 交給 Intl,
   * 與沒給時同一套(不會因為借別的語系的日期寫法,連接字跟著變成「至」—— BL-095);給了它,`formatOptions` 只剩時間欄位有作用。
   * 可打字時(`typeable`)打進去的字照既有解析(`YYYY-MM-DD` / `YYYY/MM/DD` / 瀏覽器解析),不拿這支函式反解;它寫出來的字沒改就失焦 = 值不變。
   * 不傳 = 現行寫法(`formatOptions` + `locale`,完全不變)。規則與世界級出處:date-picker.spec.md「格式化」日期段寫法(函式)。
   */
  format?: (date: Date) => string
}

/**
 * Default format:**YYYY/MM/DD**(year-first ISO-like)。
 * 棄 `en-US` `MM/DD/YYYY`(month-first 美式)— 美式順序在 international DS 反直覺
 * (跟 ISO date 視覺對不上,跟 sort 順序也對不上)。
 * Consumer 想自訂可傳 `formatOptions` + `locale`。
 */
// 2026-07-06 D3 perf:formatOptions/locale 顯式傳入時走 Intl.DateTimeFormat(貴 constructor)。
// DataTable date 欄轉發此 config → 每 cell × 每次表格 re-render 重建。module-level cache 重用實例
// (無狀態可安全重用),key = locale|JSON.stringify(options)。行為 Δ=0。
const dtfCache = new Map<string, Intl.DateTimeFormat>()
function getDateTimeFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = locale + '|' + JSON.stringify(options)
  let fmt = dtfCache.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options)
    dtfCache.set(key, fmt)
  }
  return fmt
}

function formatDate(
  value: string | number | Date,
  options: DateFormatOptions = {},
): string {
  // TZ-safe:date-only / datetime ISO string 走 isoToDate(local-time 語意,new Date(y,m-1,d))
  // 而非 new Date('YYYY-MM-DD')(ECMAScript 以 UTC 解析 → 負時區 off-by-one,如 LA 顯前一天)。
  // 非 ISO string(RFC 'Mar 12 2025' 等)fallback new Date();number timestamp 直接 new Date()。
  const date =
    value instanceof Date
      ? value
      : typeof value === 'string'
        ? (isoToDate(value) ?? new Date(value))
        : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  // 產品給了日期段寫法(函式,BL-095)→ 只有日期的值整段就是日期段,照它寫
  if (options.format) return options.format(date)
  // 若 consumer 顯式傳 formatOptions / locale → 走 Intl.DateTimeFormat
  if (options.formatOptions || options.locale) {
    return getDateTimeFormatter(options.locale ?? DEFAULT_DATE_LOCALE, options.formatOptions ?? DATE_RANGE_DEFAULT_DATE_OPTIONS).format(date)
  }
  // 預設:YYYY/MM/DD(直接組,locale-independent + 視覺穩定;與預設語系 zh-TW 走 Intl 兩位數年月日的輸出字面相同)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}/${m}/${d}`
}

/**
 * 顯示用:date 或 datetime,根據 showTime / showSeconds 切換。
 * 帶時間時日期段與時間段一次交給 Intl,選項與合併顯示同一支(range-format.ts `resolveDateRangeFormatOptions`):
 * 日期兩位數月日、時間 12 / 24 跟語系(zh-TW「2026/07/05 下午2:30」、en-US「07/05/2026, 2:30 PM」、en-GB「05/07/2026, 14:30」);
 * `formatOptions` 寫了時間欄位就照它。DATE-TIME(定)2026-11-26;改前時間一律接 24 小時 `HH:MM`(不看語系也不看 formatOptions)。
 */
function formatDateOrDateTime(
  iso: string | null | undefined,
  showTime: boolean,
  showSeconds: boolean,
  options: DateFormatOptions = {},
): string {
  if (!iso) return ''
  if (!showTime || !isoToTimeParts(iso)) return formatDate(iso, options)
  const date = isoToDate(iso)
  if (!date || Number.isNaN(date.getTime())) return formatDate(iso, options)
  // 給了日期段寫法(BL-095):日期段換成它寫的字,時間段與兩段之間的字照 Intl 跟語系(range-format.ts「產品給的日期段寫法」)
  if (options.format) {
    const slotted = dateSegmentSlotOptions(resolveDateRangeFormatOptions(true, showSeconds, options.formatOptions))
    return formatWithDateSegment(getDateTimeFormatter(options.locale ?? DEFAULT_DATE_LOCALE, slotted), date, options.format)
  }
  return getDateTimeFormatter(
    options.locale ?? DEFAULT_DATE_LOCALE,
    resolveDateRangeFormatOptions(true, showSeconds, options.formatOptions),
  ).format(date)
}

// ── ISO <-> Date conversion ─────────────────────────────────────────────────
// date-only:'YYYY-MM-DD'(local-time 語意,不帶時區)
// datetime  :'YYYY-MM-DDTHH:MM:SS'(同 local-time 語意)

function isoToDate(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined
  const datePart = iso.slice(0, 10)
  const [y, m, d] = datePart.split('-').map(Number)
  if (!y || !m || !d) return undefined
  const date = new Date(y, m - 1, d)
  const time = isoToTimeParts(iso)
  if (time) {
    date.setHours(time.hours, time.minutes, time.seconds)
  }
  return date
}

/** 同一天、同一個時刻的兩種寫法(有沒有寫秒)算同一個(TimePicker/use-late-pick.ts) */
const isoKey = (iso: string | null) => String(isoToDate(iso)?.getTime() ?? '')
const rangeKey = (range: [string | null, string | null]) => range.map(isoKey).join('/')

/**
 * Issue 10 typed input parser(2026-05-10):接 user 自由輸入字串,parse 出 ISO date(YYYY-MM-DD)
 * 或 ISO datetime(YYYY-MM-DDTHH:MM[:SS])。
 *
 * 支援 format:
 *   - `YYYY-MM-DD` / `YYYY/MM/DD` / `YYYY.MM.DD`(ISO + 慣例 separator,明確 parse branch)
 *   - `YYYY-MM-DD HH:MM[:SS]` / `YYYY-MM-DDTHH:MM[:SS]`(datetime,showTime 才接)
 *   - 時間段也認這個語系的上下午(`YYYY/MM/DD 下午2:30`、`2026/07/05 2:30 PM`):顯示跟語系之後輸入框裡就是這種寫法,
 *     解析交給 range-format.ts `parseTimeText`(上下午的字從 Intl formatToParts 反推,不寫死;DATE-TIME(定)2026-11-26)
 *   - native `Date.parse()` fallback(handle 'Mar 12 2025' 等英文 RFC;US `MM/DD/YYYY` 亦由此判讀,ambiguous):
 *     年、月、日三段要齊(`typedFallbackDate`),三段之間用哪種分隔都收;缺一段的字(「7/15」「5」「2026/05」)瀏覽器會自己補,一律不合法
 *   ⚠️ 不支援 EU `DD/MM/YYYY`:無專屬 parser branch;native Date.parse 把 slash 日期當 US MM/DD,
 *      `31/12/2026`(月 > 12)直接 Invalid。v1 known-gap,需 EU 請走 formatOptions/locale 或另加 parser branch。
 *
 * Return:`{ iso, valid }`。Invalid → `valid=false` + `iso=null`,UI 顯 aria-invalid。
 * Partial input(打到一半)→ valid=false 但不顯 error UI(consumer 用 onBlur / Enter 才檢驗)。
 *
 */
const TYPED_MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const TYPED_WEEKDAY = '(?:(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?[\\s,./-]+)?'
/** 時間寫在日期前面(「14:30 2026/07/05」) */
const TYPED_LEADING_TIME = '(?:\\d{1,2}(?::\\d{2}){1,2}(?:\\s*[ap]m)?\\s+)?'
const TYPED_DAY = '(\\d{1,2})'
const TYPED_YEAR = '(\\d{4}|\\d{2})'
/** 兩個數字之間一定要有分隔(空白、逗號、點、斜線、橫線、兩位數年前面的「'」,可以混用);英文月份旁邊可以省 */
const TYPED_GAP = "[\\s,./'-]+"
const TYPED_LOOSE_GAP = "[\\s,./'-]*"
/** 三段的先後,不逐一列寫法;前面可以有時間或星期,後面可以有一個點(「2026. 07. 15.」)、再接時間(對不對由瀏覽器讀) */
const TYPED_FALLBACK_PATTERNS = ([
  [TYPED_DAY + TYPED_GAP + TYPED_DAY + TYPED_GAP + TYPED_YEAR, 'mdy'],
  [`(\\d{4})${TYPED_GAP}${TYPED_DAY}${TYPED_GAP}${TYPED_DAY}`, 'ymd'],
  [TYPED_MONTH + TYPED_LOOSE_GAP + TYPED_DAY + TYPED_GAP + TYPED_YEAR, 'mdy'],
  [TYPED_DAY + TYPED_LOOSE_GAP + TYPED_MONTH + TYPED_LOOSE_GAP + TYPED_YEAR, 'dmy'],
  [`(\\d{4})${TYPED_LOOSE_GAP}${TYPED_MONTH}${TYPED_LOOSE_GAP}${TYPED_DAY}`, 'ymd'],
] as const).map(([source, order]) => [new RegExp(`^${TYPED_LEADING_TIME}${TYPED_WEEKDAY}${source}(?=\\.?(?:$|[\\s,]))`, 'i'), order] as const)
const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * 瀏覽器寬鬆解析的守門:字裡年、月、日三段齊,而且瀏覽器讀回的正是打的那一天 —— 否則 null。
 * 沒有它,缺年的字變 2001 年、「02/30/2026」進位成 3/2、帶時區的字在別的時區差一天,都不會標錯。
 */
function typedFallbackDate(text: string): Date | null {
  if (/:[6-9]\d/.test(text)) return null // 分、秒越界:「May 20 2026 10:75」瀏覽器會讀成 10:00
  for (const [pattern, order] of TYPED_FALLBACK_PATTERNS) {
    const match = text.match(pattern)
    if (!match) continue
    const part = (key: 'y' | 'm' | 'd') => match[order.indexOf(key) + 1]
    const monthText = part('m').toLowerCase()
    const month = /^\d/.test(monthText) ? Number(monthText) - 1 : MONTH_KEYS.indexOf(monthText.slice(0, 3))
    const parsed = new Date(text)
    if (isNaN(parsed.getTime()) || parsed.getMonth() !== month || parsed.getDate() !== Number(part('d'))) return null
    if (parsed.getFullYear() % 10 ** part('y').length !== Number(part('y'))) return null
    return parsed
  }
  return null
}

function parseDateInput(input: string, opts: { allowTime: boolean; locale: string }): { iso: string | null; valid: boolean } {
  const trimmed = input.trim()
  if (trimmed === '') return { iso: null, valid: true }  // empty = no value, OK
  // 1. ISO date YYYY-MM-DD or with separators / . /(可選時間段:24 小時 HH:MM[:SS],或這個語系的上下午 + 時:分)
  const isoDateMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s]\s*(.+))?$/)
  if (isoDateMatch) {
    const [, y, m, d, timeText] = isoDateMatch
    // 時間段:越界(25:99、下午13:00)或認不得的字 → 不合法(JS Date 會把越界的時分默默進位,不能交給它判)
    const time = timeText === undefined ? null : parseTimeText(timeText, opts.locale, getDateTimeFormatter)
    if (timeText !== undefined && time === null) return { iso: null, valid: false }
    const date = new Date(Number(y), Number(m) - 1, Number(d))
    if (isNaN(date.getTime()) || date.getMonth() !== Number(m) - 1) return { iso: null, valid: false }
    // 日期加時間的欄位只打日期 = 時間 00:00,跟面板只選日期一樣(date-picker.spec.md「時間」value 格式)
    if (opts.allowTime) return { iso: combineDateAndTime(date, time ?? MIDNIGHT), valid: true }
    return { iso: dateToIso(date), valid: true }
  }
  // 2. US / EU locale MM/DD/YYYY or DD/MM/YYYY — ambiguous;v1 fallback Date.parse 並接受結果
  // 3. native Date.parse fallback(RFC-style 'Mar 12 2025')
  const parsed = typedFallbackDate(trimmed)
  if (parsed) {
    const datePart = dateToIso(parsed)
    if (opts.allowTime) {
      const h2 = String(parsed.getHours()).padStart(2, '0')
      const m2 = String(parsed.getMinutes()).padStart(2, '0')
      const s2 = String(parsed.getSeconds()).padStart(2, '0')
      return { iso: `${datePart}T${h2}:${m2}:${s2}`, valid: true }
    }
    return { iso: datePart, valid: true }
  }
  return { iso: null, valid: false }
}

function dateToIso(date: Date | undefined): string {
  if (!date) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const MIDNIGHT: TimeParts = { hours: 0, minutes: 0, seconds: 0 }

function combineDateAndTime(date: Date, time: TimeParts): string {
  const datePart = dateToIso(date)
  const hh = String(time.hours).padStart(2, '0')
  const mi = String(time.minutes).padStart(2, '0')
  const ss = String(time.seconds).padStart(2, '0')
  return `${datePart}T${hh}:${mi}:${ss}`
}

/** 「此刻」:對齊步進、沒有秒欄時秒 = 0(同 TimePicker,time-columns.tsx nowTimeParts)—— 否則時間欄沒有一格選中 */
function nowIsoDateTime(steps: Parameters<typeof nowTimeParts>[1]): string {
  const now = new Date()
  return combineDateAndTime(now, nowTimeParts(now, steps))
}

// 面板打開時焦點進日期格:已選 > 今天 > 第一個可選(react-day-picker 只給那一天 tabIndex 0)。由 Popover 的打開事件決定,不用日曆的 autoFocus ——
// 它在面板的焦點圈選排上之前就搶焦點,放在 Dialog / Sheet 裡會被外層的焦點鎖拉回欄位,再落到「上一個月」(2026-12-25)。同 TimePicker 的寫法。
function focusDayOnOpen(e: Event) {
  const day = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[role="grid"] [data-day] button[tabindex="0"]')
  if (!day) return
  e.preventDefault()
  day.focus({ preventScroll: true })
}

function addDays(date: Date, n: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + n)
  return next
}

// ── TimePickerSidePanel ────────────────────────────────────────────────
//
// DatePicker showTime / Range showTime 共用的右側時間 panel(canonical 2026-05-03 v8)。
//
// ── Caption row alignment canonical(永遠跟 calendar 年月對齊)──
// 結構必須符合 DateGrid month_caption 同樣的「上內距 var(--field-px) + h-field-xs + mb-3」規格(date-grid.spec.md「Caption row alignment canonical」),讓 title
// 跟 calendar 月份標題(如「2026年4月」)字 baseline 在同一 Y 座標(垂直對齊)。
// Y 座標推導:
//   - panel root 的上內距**讀跟 DateGrid 根一樣的運算式**,所以「對齊」是綁定的、不是靠人記得同步
//   - h-field-xs = 24px header,title 純 flex items-center justify-center → 真正水平+垂直置中
//   - mb-3 = 12px gap 對齊 DateGrid month_caption mb-3
//   → title text center Y = 12 + 12 = 24px(from CalendarTimeContainer top)
//   → calendar caption text center Y = 12(月曆上內距 var(--field-px))+ 12(caption row half)= 24px ✓ 同一 Y
// 2026-09-18:原本兩邊各寫死 「p-3」 / `pt-3`(都是字面 12),靠這行 ⚠️ 註解提醒人「改一邊要記得改另一邊」。
// DateGrid 每張月曆的**上下**內距讀 `var(--field-px)`(左右才讀 `--item-px`,2026-12-05 拆開),這裡跟著讀同一個運算式 ——
// 兩邊綁在同一個來源,不再有「其中一邊忘了跟」的空間(先前那種靠註解的雙鎖是紙老虎)。
// 下方 `mb-3`(caption → 星期列的 12px)兩邊仍是字面值,但它不受根內距影響,維持原樣。
//
// ── Header divider canonical(無 border-b)──
// Header 下方無 divider,對齊 DateGrid month_caption(無 border-b,只 mb-3 gap)。
// 兩 panel
// 同層級 caption 視覺對稱,引入 divider 會破對稱。
//
// ── Bottom padding canonical(0)──
// Root 只帶上內距(pt-[var(--field-px)])、不帶下內距:bottom = 0,讓 columns 連續延伸到 SurfaceFooter border-t。
// time list 視覺感「continuous scroll」延伸到 footer
// divider,bottom padding 12px 反而讓 list 看起來「截斷」。
// 此處與 DateGrid 每張月曆的下內距(var(--field-px))有意 asymmetric:Calendar cells 不該撞 footer divider
// (cells 是離散 grid),time list 是 scroll list 撞 divider 反而合理。

interface TimePickerSidePanelProps {
  value?: TimeParts
  onChange: (next: TimeParts) => void
  showSeconds?: boolean
  minuteStep?: TimeStep
  secondStep?: TimeStep
  /**
   * 面板的時間寫法(`range-format.ts` `resolveTimePanelFormat`,與欄位裡的字同一份判斷)。必填:單日與 Range 兩處呼叫端都得算好傳進來,
   * 不傳 = 面板與欄位各說各的 12 / 24(M23(f):沒有內建 fallback 的就必填)
   */
  panelFormat: TimePanelFormat
}

function TimePickerSidePanel({
  value,
  onChange,
  showSeconds = false,
  minuteStep = 1,
  secondStep = 1,
  panelFormat,
  className,
}: TimePickerSidePanelProps & { className?: string }) {
  // Dynamic header text — 顯示當前選擇的時間(對齊 user Q4)。
  // 12 小時語系:標題與欄位同一份時間寫法(zh-TW「下午2:30」)、面板多一欄上下午 —— TIME-12H-PANEL(定)2026-11-26;
  // 24 小時語系照舊 HH:MM(`formatPanelTime` 回 null)。空值的「--:--」不變【AI 推導】
  const headerText = value
    ? (formatPanelTime(value, panelFormat, getDateTimeFormatter) ?? timePartsToString(value, showSeconds))
    : (showSeconds ? '--:--:--' : '--:--')

  return (
    <div className={cn('flex flex-col h-full pt-[var(--field-px)]', className)}>
      {/* Header 純結構:h-field-xs (24px) + flex 水平+垂直置中 + mb-3 (12px gap) */}
      <div className="h-field-xs flex items-center justify-center mb-3">
        <span className="text-body font-medium tabular-nums">{headerText}</span>
      </div>
      {/* Columns:flex-1 填滿剩餘 height,無 horizontal padding(填滿容器寬度)。窄畫面排在月曆下面時沒有月曆高可填,
          改用 TimePicker 面板同一個高 216;欄寬跟著填滿面板 */}
      <div className="flex-1 min-h-0 flex max-sm:flex-none max-sm:h-[216px]">
        <TimeColumns
          className="max-sm:w-full"
          value={value}
          onChange={onChange}
          showSeconds={showSeconds}
          minuteStep={minuteStep}
          secondStep={secondStep}
          clock={panelFormat.clock}
        />
      </div>
    </div>
  )
}

/**
 * showTime panel container — 包 DateGrid + TimePicker side panel,DateGrid 主導 row 高度,
 * TimePicker absolute 撐滿同高,不影響 layout。Spacer div 留 layout 寬度給 absolute panel。
 * 寬度讀 TimeColumns 同一支 `timeColumnsWidthClass`(欄數 × 約 80px;12 小時制多上下午一欄),佔位與面板不會一寬一窄。
 * 視窗窄於 640(`sm`)放不下並排:時間欄改排到月曆下面、與月曆同寬,跟兩張月曆改上下排同一個斷點(date-picker.spec.md「行為」)。
 */
interface CalendarTimeContainerProps {
  showTime: boolean
  showSeconds: boolean
  /** 面板的時間寫法(與 `TimePickerSidePanel` 同一份);決定有沒有上下午欄 = 面板多寬 */
  panelFormat: TimePanelFormat
  calendar: React.ReactNode
  timePanel?: React.ReactNode
}

function CalendarTimeContainer({ showTime, showSeconds, panelFormat, calendar, timePanel }: CalendarTimeContainerProps) {
  if (!showTime) return <>{calendar}</>
  const panelWidth = timeColumnsWidthClass(showSeconds, panelFormat.clock)
  return (
    <div className="relative">
      <div className="flex flex-row">
        {calendar}
        {/* Spacer 佔 layout 寬度給 absolute TimePicker;border-l 在這層,不在 absolute 層
            (避免 stacking + border 雙繪) */}
        <div className={cn('shrink-0 border-l border-divider max-sm:hidden', panelWidth)} />
      </div>
      {/* TimePicker absolute 撐滿 DateGrid 高度(top-0 bottom-0),right-0 對齊 spacer;窄畫面回到一般排版、排在月曆下面,分隔線換到上緣 */}
      <div className={cn('absolute top-0 right-0 bottom-0 max-sm:static max-sm:w-full max-sm:border-t max-sm:border-divider', panelWidth)}>
        {timePanel}
      </div>
    </div>
  )
}

// ── DatePicker(single)──────────────────────────────────────────────────

export interface DatePickerProps
  extends DateFormatOptions,
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'value' | 'onChange' | 'placeholder' | 'defaultValue'
    > {
  mode?: FieldMode
  /** 表單欄位名稱(`useFormValidation` 規則 8 以它定位、聚焦;掛在可聚焦的那一個:可打字時是 `<input>`,否則是觸發欄位)。 */
  name?: string
  /** Field chrome variant. Default = context.variant ?? 'default'. Per-prop override. */
  variant?: FieldVariant
  /** 寬度軸 — `fill` 填滿容器(default)/ `hug` 依內容收縮(value 寬 + slot 寬 + gap + 內 padding)/ 數字 = 固定寬(px,
   *  窄容器裡不超出容器);chrome 與互動不變。SSOT → field-controls.spec.md「寬度軸(width: fill / hug)」。 */
  width?: FieldWidth
  error?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** ISO date(YYYY-MM-DD)或 ISO datetime(YYYY-MM-DDTHH:MM:SS,當 showTime=true) */
  value?: string | null
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  /** 允許清空已選值 */
  clearable?: boolean
  /** 啟用時間欄位(時 / 分 [/ 秒]) — value 變 ISO datetime */
  showTime?: boolean
  /** showTime 時是否顯示秒 */
  showSeconds?: boolean
  /** showTime 分鐘步進(會議常用 15) */
  minuteStep?: TimeStep
  /** showTime 秒鐘步進 */
  secondStep?: TimeStep
  /**
   * 日曆面一週從哪天開始(0 = 週日 … 6 = 週六)。沒傳 = 由 `locale` 推(語系 → CLDR;預設 zh-TW = 週日)。
   * 產品有「一週從週一開始」這類使用者偏好時,app 層把同一個值傳給每一個日期元件(不在個別元件寫死數字);規則與出處 → date-picker.spec.md「週起始日」。
   */
  weekStartsOn?: WeekStartsOn
  /**
   * 是否需 OK 確認才提交,預設 showTime=true 時為 true
   * — datetime picker user 習慣編完才 commit,避免 calendar 點到就關。
   */
  needConfirm?: boolean
  /**
   * View 態是否渲 Calendar icon + Field naked wrapper(D-path opt-in,2026-05-08)
   * — DataTable cell view↔edit 像素級對齊用。預設 false(檢視態只畫值:裸 span,不畫欄位外框 / 圖示;
   *   理由:檢視態只顯示值,跟表格 2026-07-08 A 案同一方向,見 field-controls.spec.md「LinkInput / PeoplePicker 預設 view 路徑不包 wrapper」)。
   * 設 true 時 view 走 fieldWrapperStyles(naked variant)+ ItemSuffix CalendarIcon,
   * 與 edit 同 DOM 結構,消除 Layer-B padding mismatch。
   */
  showDisplayEndIcon?: boolean
  /** Initial open state(uncontrolled)— DataTable cell-as-input 1-step open canonical */
  defaultOpen?: boolean
  /** open state 變更 callback。DataTable cell-as-input 用:open=false → cell exit edit */
  onOpenChange?: (open: boolean) => void
  /**
   * Issue 10 typed input(2026-05-10):trigger 內渲 real `<input>` 接 user 鍵盤輸入,
   * 同時保持 Calendar icon trigger 開啟 calendar 選擇。
   *
   * 預設 false — trigger 是 `<div role="combobox">` + `<span>` 文字,要直接打字的欄位才開(理由:開不開由消費者依情境決定,
   * 預設可打字不是所有情境都比較方便 —— user 2026-11-17 選甲維持,原話見 date-picker.spec.md「Typed input」)。
   *
   * Behavior(opt-in `typeable=true`):
   *   - `<input>` 取代 `<span>` displayValue,user 可直接打字
   *   - Partial input(打到一半,如 "2025-")allow,**不**即時驗證
   *   - `Enter` / `Blur` → `parseDateInput` 解析 → 合法 commit `onChange`;不合法 set
   *     aria-invalid + keep draft visible(user 可繼續修)
   *   - `Esc` → reset draft 回 committed value
   *   - IME 組字中不觸發驗證:鍵盤那一側(Enter / Esc / ↓)走全 DS 一支 `lib/ime-composition.ts` `isImeComposing`,
   *     失焦那一側(不是鍵盤事件)仍靠 onCompositionStart/End 的 ref(2026-09-30)
   *   - Calendar pick → 同步 input draft + commit(走原 path)
   *   - **點欄位任何地方都開日曆,焦點留在輸入框可繼續打字**(2026-09-07;Ant 官方文件 https://ant.design/components/date-picker
   *     「By clicking the input box, you can select a date from a popup calendar」+ inputReadOnly:false)
   *   - **鍵盤 ArrowDown / Alt+ArrowDown 開啟時焦點進日曆** —— W3C APG date-picker combobox(https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/)逐字
   *     「opened by activating the choose date button or by moving keyboard focus to the combobox and
   *     pressing Down Arrow or Alt + Down Arrow」;焦點不進去就走不了日期格,那條不能為了打字犧牲
   *
   * **v1 limits**:
   *   - format detection ISO YYYY-MM-DD / YYYY/MM/DD / Date.parse fallback(`parseDateInput`)
   *   - US `MM/DD/YYYY` vs EU `DD/MM/YYYY` ambiguous → fallback native parser
   *   - 未支援 locale-aware format prop(v2 加 `dateFormat?: string`)
   *
   */
  typeable?: boolean
  /**
   * 不可選的日期(2026-11-26,產品 canary 回報 C33):回 `true` 的那天在日曆上畫成不可選(樣子與行為照 date-grid.spec.md「Disabled day」:
   * 灰底圓圈 + 淺灰字、點不動、鍵盤跳過),可打字時打進一個不可選的日期 = 跟解析失敗同一條路(`aria-invalid`、保留草稿讓使用者修)。
   * 後端給一份不可選日期清單時,在這支函式裡查那份清單(date-picker.spec.md「不可選日期」)。不傳 = 每天都可選。
   */
  disabledDate?: (date: Date) => boolean
  /**
   * 面板上的字(Partial 傳入、與 DS 預設合併;寫法同 Calendar / Pagination 的 `labels`):面板的讀屏名稱 `panelLabel` / `rangePanelLabel`,
   * 與面板左下那顆鈕在今天不可選時停用,滑過 / 聚焦顯示的原因 `nowDisabledReason`(date-picker.spec.md「不可選日期」);
   * 面板底的鈕 `today` / `now` / `confirm`、清除鈕的讀屏名稱 `clear` / `clearRange`。每個鍵也讀 I18nProvider `date-picker.<鍵>`(這裡的值 → I18nProvider → 預設)。
   */
  labels?: Partial<DatePickerLabels>
}

/**
 * DatePicker 面板與欄位上的字(全部可覆寫)。每個鍵照 lib/i18n/README.md「Fallback chain」:`labels` prop → I18nProvider `date-picker.<鍵>` → DS 預設中文。
 * 單日與 Range 共用這一份(各自用到的鍵不同)。
 */
export interface DatePickerLabels {
  /** 單日面板(彈出的 dialog)的讀屏名稱。預設「日期選擇」(與 0.1.0-beta.153 寫死的字相同) */
  panelLabel: string
  /** DatePicker.Range 面板的讀屏名稱。預設「日期區間選擇」(與 0.1.0-beta.153 寫死的字相同) */
  rangePanelLabel: string
  /** 面板左下那顆鈕(「今天」/「此刻」)停用時的原因(今天被 `disabledDate` 排除;區間另含順序不合)。預設「今天不可選」【AI 推導,隨 0.1.0-beta.154 審核圖給 user 看】 */
  nowDisabledReason: string
  /** 只選日期時,面板左下那顆鈕的字。預設「今天」。沒給這個鍵、只給了 `now` 時用 `now` */
  today: string
  /** 帶時間時,面板左下那顆鈕的字。預設「此刻」(同 TimePicker `time-picker.now`) */
  now: string
  /** 面板底「確定」鈕的字(需不需要確認都是這顆)。預設「確定」(同上;同 TimePicker `time-picker.confirm`) */
  confirm: string
  /** 單日欄位清除鈕(×)的讀屏名稱。預設「清除日期」(同上;同 TimePicker `time-picker.clear`「清除時間」) */
  clear: string
  /** DatePicker.Range 清除鈕(×)的讀屏名稱。預設「清除日期區間」(同上) */
  clearRange: string
  /**
   * DatePicker.Range 開始端的預設提示字(沒傳 `placeholder` 時;也是開始端那顆鈕的讀屏名稱)。預設「開始日期」(2026-12-01 起;之前寫死英文 `Start date`)。
   * `showTime` 時改用 `rangeStartDateTimePlaceholder`。
   */
  rangeStartPlaceholder: string
  /** DatePicker.Range 結束端的預設提示字(同上)。預設「結束日期」 */
  rangeEndPlaceholder: string
  /** DatePicker.Range 帶時間時開始端的預設提示字(同上)。預設「開始日期」(與不帶時間相同,見預設字物件的依據) */
  rangeStartDateTimePlaceholder: string
  /** DatePicker.Range 帶時間時結束端的預設提示字(同上)。預設「結束日期」 */
  rangeEndDateTimePlaceholder: string
  /**
   * DatePicker.Range 端點鈕有值時的讀屏名稱:端點名(上面那組提示字,或消費端的 `placeholder`)+ 已選的值(鈕上看得到的那串字)。
   * 預設「{端點名}，{值}」(同 DS 其他讀屏句,例 DateGrid `todayPrefix`「今天，」)。沒值時名稱 = 端點名。
   * 2026-12-01 修(date-picker.spec.md「A11y 預設」):修前一律是端點名,`aria-label` 蓋掉鈕上的日期,讀屏念不到已選的值。
   */
  rangeEndpointValue: (endpoint: string, value: string) => string
}

// i18n-allow: DS 預設文案(中文;lib/i18n/README.md「Fallback chain」3)—— consumer 經 `labels` 或 I18nProvider `date-picker.*` 換字
const DEFAULT_DATE_PICKER_LABELS: DatePickerLabels = {
  panelLabel: '日期選擇',
  rangePanelLabel: '日期區間選擇',
  nowDisabledReason: '今天不可選',
  today: '今天',
  now: '此刻',
  confirm: '確定',
  clear: '清除日期',
  clearRange: '清除日期區間',
  // 兩端的預設提示字(2026-12-01 BL-128,user 決策頁採協調者依證據收斂的判定【AI 推導,證據收斂】;之前寫死英文 Start date / End date,
  // 中文畫面讀屏念成「Start date,2026/05/04」):Ant zh_TW `rangePlaceholder: ['開始日期', '結束日期']`
  //(https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/locale/zh_TW.ts#L14 ),Ant `getRangePlaceholder`
  // 在 picker='date'(含 showTime)一律落到 `locale.lang.rangePlaceholder`、沒有另一組日期時間字(components/date-picker/util.ts);
  // MUI X Date Pickers zhTW `startDate: '開始日期'`、`endDate: '結束日期'`(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-date-pickers/src/locales/zhTW.ts#L26-L28 )。
  // 帶時間那組因此同字。英文字表照舊 Start date / End date(lib/i18n/en-us.ts)。
  rangeStartPlaceholder: '開始日期',
  rangeEndPlaceholder: '結束日期',
  rangeStartDateTimePlaceholder: '開始日期',
  rangeEndDateTimePlaceholder: '結束日期',
  rangeEndpointValue: (endpoint, value) => `${endpoint}，${value}`,
}

/**
 * 單日與 Range 共用的取字:逐鍵 `labels` prop → I18nProvider `date-picker.*` → 預設。`today` 多一層:產品只給了 `now`(prop 或字表)就用它的
 * —— 這顆鈕在 0.1.0-beta.168 前不分有沒有時間都讀 `now`,已經換過字的產品不會冒出沒翻的「今天」(date-picker.spec.md 底部 footer 那條)。
 */
function resolveDatePickerLabels(t: I18nTranslate, own?: Partial<DatePickerLabels>): DatePickerLabels {
  const labels = resolveI18nLabels(t, 'date-picker', DEFAULT_DATE_PICKER_LABELS, own)
  const today = own?.today ?? own?.now ?? t('date-picker', 'today', t('date-picker', 'now', DEFAULT_DATE_PICKER_LABELS.today))
  return { ...labels, today }
}

// Trigger uses `<div role="combobox" tabIndex={...}>` instead of `<button>` —
// 對齊 Combobox / Select / TimePicker 同 pattern,避免 ItemInlineAction(內部 button)
// 構成 nested-interactive(axe serious)。Radix PopoverTrigger 只 compose onClick(非
// native button → 無 Enter/Space→click),Enter/Space 開 popover 由本檔自建 onKeyDown 補
// (對齊 select.tsx desktop trigger canonical);typeable 模式交由內層 <input> 自管鍵盤。
// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const DatePicker = React.forwardRef<HTMLDivElement, DatePickerProps>(
  (
    {
      mode,
      variant: variantProp,
      width,
      error: errorProp = false,
      size: sizeProp,
      value,
      onChange,
      placeholder,
      className,
      disabled: disabledProp,
      clearable = false,
      formatOptions,
      locale,
      format,
      showTime = false,
      showSeconds = false,
      minuteStep = 1,
      secondStep = 1,
      needConfirm: needConfirmProp,
      weekStartsOn,
      showDisplayEndIcon = false,
      defaultOpen = false,
      onOpenChange,
      typeable = false,
      disabledDate,
      labels: labelsOverride,
      id: idProp,
      name,
      onBlur: onBlurProp,
      onKeyDown: onKeyDownProp,
      'aria-label': ariaLabelProp,
      'aria-labelledby': ariaLabelledByProp,
      'aria-describedby': ariaDescribedByProp,
      'aria-errormessage': ariaErrorMessageProp,
      ...props
    },
    ref,
  ) => {
    const fieldCtx = useFieldContext()
    const size = useResolvedFieldSize(sizeProp)  // B 組 cascade fix:<Field size>/cell surface-size 對 DatePicker 生效
    const error = useResolvedFieldInvalid(errorProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode;修 <Field mode="view"> 漏 cascade
    const resolvedMode = useResolvedFieldMode({ mode, disabled: useResolvedFieldDisabled(disabledProp) })
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const { id: controlId, labelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel: ariaLabelProp, ariaLabelledBy: ariaLabelledByProp }, resolvedMode !== 'view')
    const emptyDisplay = useFieldEmptyDisplay()
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    const isEditable = resolvedMode === 'edit'
    // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
    const needConfirm = needConfirmProp ?? showTime  // datetime 預設需確認
    // 日曆面週起始日:有傳 weekStartsOn 就用,沒傳由 locale 推(語系 → CLDR;lib/date-locale.ts,date-picker.spec.md「週起始日」)
    const resolvedWeekStartsOn = React.useMemo(() => resolveWeekStartsOn(locale, weekStartsOn), [locale, weekStartsOn])
    // 換字管道(I18nProvider `date-picker.*`):hook 在 view / readonly 的 early return 之前取,面板的字在下方解析(labels)
    const { t } = useI18n()
    const [open, setOpenState] = React.useState(defaultOpen)
    const setOpen = React.useCallback((next: boolean) => { setOpenState(next); onOpenChange?.(next) }, [onOpenChange])
    // Radix Popover 的預設 contentId 在 content 未掛載時仍會留在 trigger。
    // DatePicker 改用穩定 ID，且只在 dialog 已掛載(open)時輸出 aria-controls，
    // 避免 closed state 的懸空 IDREF；typeable 模式則把關聯放到真正的 combobox input。
    const popupId = React.useId()
    const [draft, setDraft] = React.useState<string | null>(value ?? null)
    // 不需確認:選了就送出,產品還沒存完時面板接著最後選的那個改(TimePicker/use-late-pick.ts);欄位上的字照舊讀 value
    const [picked, notePick] = useLatePick(value ?? null, open, isoKey)
    // showTime 面板的時間寫法:欄位寫法(resolveDateRangeFormatOptions,與欄位裡的字同一支)交給 Intl 讀回 12 / 24(TIME-12H-PANEL(定)2026-11-26)
    const timePanelFormat = React.useMemo(
      () => resolveTimePanelFormat(locale ?? DEFAULT_DATE_LOCALE, resolveDateRangeFormatOptions(true, showSeconds, formatOptions), showSeconds, getDateTimeFormatter),
      [locale, formatOptions, showSeconds],
    )
    // 空白提示字的時間段跟面板同一份 12 / 24:24 小時照舊「YYYY/MM/DD HH:MM」,12 小時 zh-TW「YYYY/MM/DD 上午/下午HH:MM」【AI 推導】
    // (時間段沿用改前不寫秒的寫法)
    const resolvedPlaceholder = placeholder ?? (showTime ? `YYYY/MM/DD ${timePlaceholder(timePanelFormat, false, getDateTimeFormatter)}` : 'YYYY/MM/DD')
    // a11y:role="combobox" 必須有 accessible name(aria-label / labelledby / fieldCtx label)
    const accessibleName = ariaLabelProp ?? (labelledBy ? undefined : resolvedPlaceholder)

    // Sync draft from value:closed 期間恆跟隨 + open false→true 同步(避免 popover 開啟期間
    // value 改變 clobber user 的編輯)。
    // 2026-07-14 audit Dim 26(V4 state shadow):needConfirm trigger 讀 draft,原「只在 false→true
    // 同步」使 controlled value 於關閉期間更新後,trigger 仍顯示舊值直到再次開啟 —— 改為
    // 只要 open=false 就同步(與 range picker 分支 L83x 同款 canonical)。
    const lastOpenRef = React.useRef(open)
    React.useEffect(() => {
      if (!open || !lastOpenRef.current) setDraft(value ?? null)
      lastOpenRef.current = open
    }, [open, value])

    // Display value canonical(2026-05-02 fix):
    //   needConfirm=true(showTime 預設)→ trigger 讀 draft,user 點 calendar 看到 input 即時更新
    //   needConfirm=false → trigger 讀 value(committed,符合非確認流程)
    const displayValue = needConfirm ? draft : (value ?? null)
    // 面板(月曆選中的那天、時間欄)照這個值畫,下一次選也接著它改
    const panelValue = needConfirm ? draft : picked
    const panelDate = React.useMemo(() => isoToDate(panelValue), [panelValue])
    // 還沒選日、今天又不可選時先選的時間:記著等選日,不拿今天湊成一個不可選的值(date-picker.spec.md「不可選日期」)
    const [pendingTime, setPendingTime] = React.useState<TimeParts | null>(null)
    React.useEffect(() => { if (!open) setPendingTime(null) }, [open])
    // 不需確認時開著面板不更新 draft,讀 draft 會拿不到剛選的那天、把時間寫到今天
    const panelTime = isoToTimeParts(panelValue) ?? pendingTime ?? { hours: 0, minutes: 0, seconds: 0 }
    const displayCommitted = formatDateOrDateTime(value, showTime, showSeconds, { formatOptions, locale, format })
    const displayLive = formatDateOrDateTime(displayValue, showTime, showSeconds, { formatOptions, locale, format })

    // Issue 10 typed input(2026-05-10):draft string + invalid flag + IME composition guard。
    const [inputDraft, setInputDraft] = React.useState<string>(displayLive)
    const [inputInvalid, setInputInvalid] = React.useState(false)
    // 框裡此刻的字、元件自己最後寫進去的字:兩個一樣 = 使用者沒改過字(handleInputCommit 的判準)。用 ref 不用 state:onChange 裡把焦點
    // 移到下一格時,失焦會在重畫之前就進來,讀 state 會拿到舊的字、同一次輸入送兩次
    // held = 使用者正在打字時到的新值還沒寫進框裡,等離開欄位、Enter 或 Esc 再對
    const typedText = React.useRef({ now: displayLive, written: displayLive, held: false })
    const writeInput = React.useCallback((text: string) => {
      typedText.current = { now: text, written: text, held: false }
      setInputDraft(text)
      setInputInvalid(false)
    }, [])
    // 只給 onBlur 用:組字中失焦不提交半截(失焦不是鍵盤事件,isImeComposing 判不了;鍵盤那一側走 isImeComposing)
    const composingRef = React.useRef(false)
    // 一鍵清空 × 有值、或可打字時框裡有字(含打到一半、還不是日期的字)就出現(2026-12-09 dptype;
    // 規則與 user 原話住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」)
    // 離開輸入框的那一下可能把框清空(刪光、只剩空白),× 跟著收;焦點正好要去 × 時就掉到 body,對話框裡焦點鎖也會搶走焦點。
    // 所以先撐住,等焦點落定:停在 × 上就留到離開,不在就收(焦點不隨卸載掉到 body,field-wrapper.tsx keepFieldFocusBeforeUnmount 同一條)
    const [clearHeld, setClearHeld] = React.useState(false)
    const showClear = clearable && (!!(needConfirm ? draft : value) || (typeable && inputDraft !== '') || clearHeld) && isEditable
    const releaseClear = (next: EventTarget | null) => afterFocusLands(next, () => {
      const clear = typedInputRef.current?.closest('[data-field-mode]')?.querySelector('[data-field-clear]')
      setClearHeld(!!clear?.contains(document.activeElement))
    })
    // 可打字時,浮層打開的那一下焦點去哪(規則同上一份 spec 的「打開時焦點去哪」;date-picker.spec.md「可輸入模式的開啟行為」指回去):
    // 指標打開(點輸入框、日曆圖示、欄位空白)→ 焦點留在輸入框,日曆不拿焦點;鍵盤 ↓ / Alt+↓ 打開 → 焦點進日期格(W3C APG date-picker combobox,https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-datepicker/
    // 「focus moves into the dialog」,鍵盤使用者要能走日期格)。不可打字時一律進日期格(照舊)。
    // 2026-12-09 前:旗標掛在 <input> 的 pointerdown,日曆一律 autoFocus、指標打開時下一幀再把焦點搶回輸入框 ——
    // 第一次就點圖示 / 內距時旗標沒設,焦點留在日期格(⑤ bug);搶回之前輸入框先失焦一次。現在指標打開時
    // 擋掉 Popover 的開啟落點(onOpenAutoFocus),焦點從頭到尾不離開輸入框;其餘由 focusDayOnOpen 進日期格。初值 true:defaultOpen 不是指標打開的。
    const [openFocusInGrid, setOpenFocusInGrid] = React.useState(true)
    const typedInputRef = React.useRef<HTMLInputElement | null>(null)
    // 外面的值變了 → 框裡跟著換。使用者正在框裡改字(焦點在、字跟元件上次寫的不同)時先不換,不然打到一半的字被晚到的值蓋掉;
    // 打錯後已經離開的不算正在改,照換(同 LinkInput use-link-draft-sync.ts)
    const lastDisplayLiveRef = React.useRef(displayLive)
    // 打字送出、產品還沒收下的日期:值還是空的時按 ×,也要送一次清除,不然產品晚一點存完,剛清掉的日期又回來(2026-12-25)
    const unsettledRef = React.useRef<string | null>(null)
    React.useEffect(() => { unsettledRef.current = null }, [value])
    React.useEffect(() => {
      if (lastDisplayLiveRef.current === displayLive) return
      lastDisplayLiveRef.current = displayLive
      const { now, written } = typedText.current
      const typing = now !== written && typedInputRef.current !== null && typedInputRef.current === document.activeElement
      if (typing) typedText.current.held = true
      else writeInput(displayLive)
    }, [displayLive, writeInput])
    const handleInputCommit = React.useCallback(() => {
      const raw = typedText.current.now
      // 字沒改 = 值不變,不解析也不送 onChange(任何寫法都一樣):框裡的字是照語系寫的、不一定解析得回去(en-GB「05/07/2026」會被讀成 5 月 7 日),
      // 日期加時間按「確定」前框裡是面板的草稿,離開欄位也不能替使用者提交。給了日期段寫法(BL-095)時同一條
      // (打過的字照既有解析,不拿函式反解 —— 同 rc-picker「// Only support string type」只拿字串格式解析,
      // https://github.com/react-component/picker/blob/354232c5162cae797517a29202cb1ee718ed1a55/src/PickerInput/Selector/hooks/useInputProps.ts#L105-L119 ;
      // date-picker.spec.md「格式化」日期段寫法)
      // 比的是元件自己最後寫進框裡的字,不是目前值的寫法:提交後框裡馬上換成新值的寫法,產品存完才換值(或不收)時目前值還是舊的 ——
      // 拿目前值比,離開欄位會把自己寫的字當成使用者打的、多送一次讀錯的日期(2026-12-24)
      const { written, held } = typedText.current
      // 打字時有新值先等著:字改回原本的、或打成新值的寫法 = 沒有要改,框裡換成新值
      if (held && (raw === written || raw === displayLive)) { writeInput(displayLive); return }
      if (raw === written) { setInputInvalid(false); return }
      // 產品還沒換值,使用者又把字改回目前值的寫法(或清空)= 要目前這個值:直接送它,不解析
      const { iso, valid } = raw === displayLive
        ? { iso: displayValue || null, valid: true }
        : parseDateInput(raw, { allowTime: showTime, locale: locale ?? DEFAULT_DATE_LOCALE })
      if (!valid) { setInputInvalid(true); return }
      // 打進不可選的日期 = 跟解析失敗同一條路(aria-invalid + 保留草稿;date-picker.spec.md「不可選日期」)
      if (iso !== null && disabledDate && raw !== displayLive) {
        const typedDate = isoToDate(iso)
        if (typedDate && disabledDate(typedDate)) { setInputInvalid(true); return }
      }
      // 框裡換成這個值的顯示寫法:重打同一天(或只剩空白)時值沒變、上方的同步不會跑,字會停在打的樣子。先寫框、再送值
      writeInput(formatDateOrDateTime(iso, showTime, showSeconds, { formatOptions, locale, format }))
      unsettledRef.current = iso
      notePick(iso)
      if (iso === null) {
        // empty input = clear value
        onChange?.('')
        setDraft(null)
      } else {
        onChange?.(iso)
        setDraft(iso)
      }
    }, [onChange, showTime, showSeconds, formatOptions, format, locale, disabledDate, displayLive, displayValue, writeInput, notePick])

    // 截斷 tooltip(tooltip.spec.md:30 截斷 → 顯完整內容,僅實際截斷時):非 typeable edit
    // trigger 的值 span(bareInputStyles + truncate)是截斷元素;trigger = 整個 field wrapper
    // (interactive host,hover 直達)、量測內層值 span — useTruncated 自組 pattern
    // (truncated-text.spec.md「兩層架構(對齊世界級聯集)」:trigger ≠ 量測元素時只用 hook 自組;範本 inline-edit.tsx `singleLinePlainView`)。
    // typeable 走 <input>(可捲動編輯,無截斷補救需求);popover 開啟時靜默(open 是 hover 之外的 reveal 路徑)。
    // ⚠️ hook 必在下方 view / readonly early return 之前(React #310 hook-count 鐵律,同 select.tsx 教訓)。
    const { ref: triggerTruncationRef, isTruncated: triggerTruncated } = useTruncated<HTMLSpanElement>({
      deps: [!typeable && displayValue ? displayLive : ''],
    })
    const triggerTooltipActive = !typeable && !!displayValue && triggerTruncated && !open
    // 觸發欄位(可打字時 = 包著輸入框的那一圈欄位)+ 它的日曆浮層 = 同一個欄位(lib/composite-field-focus.ts,待辦總帳 N83):
    // 焦點搬進日曆不算離開;從欄位離開、從日曆直接離開(開著點空白處 / 點下一格)都算,consumer 的 onBlur 只跑一次(2026-10-21 r1b fields F1:
    // 修前只掛在觸發欄位,從日曆直接離開時收不到 blur)。兩邊都掛:觸發欄位經 PopoverTrigger、日曆經 PopoverContent。hook 必在下方 early return 之前
    const fieldTriggerRef = React.useRef<HTMLButtonElement>(null) // 型別跟 PopoverTrigger(Radix Trigger 的 ref 型別);asChild 時拿到的是欄位的 div(同 select-menu-keyboard.ts triggerRef)
    const fieldFocus = useCompositeFieldBlur<React.FocusEvent<HTMLDivElement>>({
      onBlur: onBlurProp, popupId, triggerRef: fieldTriggerRef,
    })
    // 欄位自己的零件(清除 ×)上的按下不算「按在外面」(2026-12-09 dptype;同 SelectMenu onInteractOutside,判準 lib/composite-field-focus.ts useOwnTreeEvents
    // 以元件樹認):× 隨清空卸載,Radix 到 click 才判點外面時找不到它、會當成外面而關 —— 修前日曆「按 × 會關」就是這樣來的,不是規則。
    // 現在由 × 自己照規則收起(單日清完一律收起,見下方 onClear),Radix 不再多關一次(consumer 的 onOpenChange 不收到兩次 false)
    const ownTree = useOwnTreeEvents()

    // mode='view'(Phase B2 2026-05-05):純內容輸出 — 對齊原 DatePickerDisplay sub-component(retired)。
    //   Default(showDisplayEndIcon=false):無 Field wrapper / 無 Calendar icon —— 裸 span(理由:檢視態只顯示值,見 prop docblock)。
    //   Opt-in(showDisplayEndIcon=true,2026-05-08 D-path):Field naked wrapper + ItemSuffix Calendar,
    //   與 edit 同結構消除 cell view↔edit 像素偏移(Layer-B padding mismatch)。
    if (resolvedMode === 'view') {
      if (!showDisplayEndIcon) {
        // 2026-05-14 I2 fix(spec contract (e) view typography canonical):bare span 套
        // `fieldDisplayTextClass(size)`(sm/md→text-body,lg→text-body-lg)— 對齊 Field family 統一。
        if (!value) return <span className={cn(fieldDisplayTextClass(size), fieldEmptyColorClass(resolvedMode), className)}>{emptyDisplay}</span>
        // 截斷必附 tooltip(tooltip.spec.md:30)— 改消費 truncated-text primitive(同 input.tsx 純顯示那一段)
        return <TruncatedText className={cn(fieldDisplayTextClass(size), className)}>{displayCommitted}</TruncatedText>
      }
      return (
        <div
          ref={ref}
          {...(props as React.HTMLAttributes<HTMLDivElement>)}
          className={cn(fieldWrapperStyles({ mode: 'view', variant, width: fieldWidthVariant(width), size }), className)}
          style={fieldWidthStyle(width, props.style)}
          data-field-mode="view"
        >
          {/* 截斷必附 tooltip(tooltip.spec.md:30;data-table.spec.md「十一、Cell 單行截斷原則」view 態元件自管 truncation) */}
          <TruncatedText className={cn(bareInputStyles, 'flex-1 min-w-0', !value && fieldEmptyColorClass(resolvedMode))}>
            {value ? displayCommitted : emptyDisplay}
          </TruncatedText>
          <ItemSuffix className="pointer-events-none">
            <CalendarIcon size={iconSize} className="text-fg-muted" aria-hidden />
          </ItemSuffix>
        </div>
      )
    }

    // readonly / disabled(唯讀 = 可 Tab、不可開,field-controls.spec.md「Focus 行為」readonly 那段)
    if (!isEditable) {
      return (
        <TruncatedText className={cn('flex-1', resolvedMode === 'disabled' && 'text-fg-disabled')} host={(text) => (
        <div
          ref={ref}
          className={cn(fieldWrapperStyles({ mode: resolvedMode, variant: variant, width: fieldWidthVariant(width), size }), className)}
          data-field-mode={resolvedMode}
          aria-disabled={resolvedMode === 'disabled' ? true : undefined}
          {...readonlyTabStopProps(resolvedMode, 'combobox', { ariaLabel: accessibleName, labelledBy, id: controlId, aria: readonlyFieldAria(fieldCtx, { describedBy: ariaDescribedByProp, errorMessage: ariaErrorMessageProp, error }) })}
          {...(props as React.HTMLAttributes<HTMLDivElement>)}
          style={fieldWidthStyle(width, props.style)}
        >
          {/* 截斷必附 tooltip(tooltip.spec.md:30)— readonly/disabled 無編輯入口,tooltip 是唯一補救路徑(同 Range readonly 分支同型) */}
          {text}
          {/* 2026-06-26 類型身份 indicator:edit 顯示 / readonly 不顯示(純值、不可開) / disabled 保留(fg-disabled,對齊原生 <select disabled>);
              naked cell 依 showDisplayEndIcon=isEditable(維持 2026-05-10 cell canonical「非可編欄不顯」)*/}
          {(variant === 'naked' ? showDisplayEndIcon : resolvedMode === 'disabled') && (
            <ItemSuffix className="pointer-events-none">
              <CalendarIcon size={iconSize} className={resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted'} aria-hidden />
            </ItemSuffix>
          )}
        </div>
        )}>
          {value
            ? displayCommitted
            : <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>
          }
        </TruncatedText>
      )
    }

    const triggerText = displayValue
      ? displayLive
      : <span className="text-fg-muted">{resolvedPlaceholder}</span>

    // 面板送出的值也要換掉框裡打的字(產品沒收下的、打錯的):值沒變時上方的同步不會跑。先寫框、再送值,同 handleInputCommit;
    // 框裡本來就是目前的值時不寫,由值帶著走(產品不收,框裡就不變)
    const replaceTyped = (next: string | null) => {
      if (typedText.current.now !== displayLive) writeInput(formatDateOrDateTime(next, showTime, showSeconds, { formatOptions, locale, format }))
    }
    const commitDraft = (next: string | null) => {
      replaceTyped(next)
      if (needConfirm) setDraft(next)
      else { notePick(next); onChange?.(next ?? '') }
    }
    const handleConfirm = () => { replaceTyped(draft); onChange?.(draft ?? ''); setOpen(false) }
    const handleNow = () => {
      const now = showTime ? nowIsoDateTime({ minuteStep, secondStep, showSeconds }) : dateToIso(new Date())
      commitDraft(now)
    }
    // 面板左下那顆鈕:今天不可選(disabledDate)時停用(帶時間的「此刻」= user 2026-11-28 定案,BL-027;只選日期的「今天」是同一顆鈕、同一個停用規則
    // —— tooltip.spec.md「觸發點是停用的控件」,修前會把不可選的今天寫進值)
    const todayUnavailable = Boolean(disabledDate?.(new Date()))
    // 面板與欄位上的字:labels prop → I18nProvider `date-picker.*` → 預設(hook 在上方 early return 之前取 t,這裡只解析)
    const labels = resolveDatePickerLabels(t, labelsOverride)

    // 觸發欄位的點擊(規則住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」;preventDefault = Radix 不跑自己的開關):
    // 按在一鍵清空 × 或它的提示(畫在 body)上不開關浮層(× 不擋冒泡 —— BL-214,擋了別的浮層「點外面關閉」會失效 —— 由這裡略過);
    // 開著時點欄位(輸入框、日曆圖示、空白):可打字 = 只開不關,不可打字 = 切換(判準 lib/pointer-press.ts fieldClickToggles,SelectMenu 同一支;2026-12-09 dptype)。
    // 可打字時指標打開 → 日曆不拿焦點(上方 openFocusInGrid)
    const handleFieldClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!pressLandedInDom(e) || pressLandedOnInner(e, FIELD_TRIGGER_OWN_CLICK)) { e.preventDefault(); return }
      if (open && !fieldClickToggles({ typeable: !!typeable, closesOnPick: true, hasTypedText: inputDraft !== '' })) { e.preventDefault(); return }
      if (!open && typeable) setOpenFocusInGrid(false)
    }
    // 可打字時按在欄位上(日曆圖示、空白、清除 ×)焦點不離開輸入框(2026-12-09 dptype):輸入框握著焦點 → 擋預設
    // (lib/pointer-press.ts keepFocusOnPointerPress,Select / Combobox 觸發欄位同一支);還沒聚焦 → 點外框 = 點輸入處
    // (Field/field-wrapper.tsx focusFieldInputFromChrome,Input 同一支;按鈕照它自己的行為)。修前按圖示 / 空白時輸入框先失焦 ——
    // 打到一半的字被當成提交、標成格式錯 —— 焦點再被下一幀搶回。consumer 的 onMouseDown 先跑(同下方 onKeyDown 的順序)
    const handleFieldMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
      props.onMouseDown?.(e)
      if (!typeable) return
      if (!keepFocusOnPointerPress(e, e.currentTarget, typedInputRef.current)) focusFieldInputFromChrome(e)
    }

    return (
      <Popover open={open} onOpenChange={setOpen}>
        {/* 截斷 tooltip:恆 wrap(truncated-text.spec.md always-wrap),未截斷或 popover 開啟時
            open={false} 靜默。TooltipTrigger 放最內側(緊貼 div):PopoverTrigger 注入的
            data-state 在 TooltipTrigger 內以 triggerProps 後 spread 勝出;反序會被 tooltip 的 data-state 蓋掉。
            (外框「開著 = 聚焦的框」不靠 data-state,認欄位自己的 `data-field-open`,見下方外框上的 fieldOpenProps。) */}
        <Tooltip open={triggerTooltipActive ? undefined : false}>
          <PopoverTrigger asChild type={undefined} ref={fieldTriggerRef} {...fieldFocus.trigger} {...ownTree.capture} onClick={handleFieldClick}>
            <TooltipTrigger asChild>
              <div
                ref={ref}
                // a11y(2026-07-14 dim-10 修):typeable 模式 combobox 語意(name / state / 鍵盤)
                // 集中在內層 <input>;外層 div 移除 role / tabIndex
                // / aria-*,否則形成「關掉鍵盤 handler 的假 combobox tab stop」+ 內層 input 變成
                // 第二個未命名 tab stop(雙重焦點站)。非 typeable 維持原 div-as-combobox canonical。
                id={typeable ? undefined : controlId}
                role={typeable ? undefined : 'combobox'}
                tabIndex={typeable ? undefined : 0}
                aria-label={typeable ? undefined : accessibleName}
                aria-labelledby={typeable ? undefined : labelledBy}
                aria-invalid={typeable ? undefined : (error || undefined)}
                aria-required={typeable ? undefined : (fieldCtx?.required || undefined)}
                aria-describedby={typeable ? undefined : (ariaDescribedByProp ?? fieldCtx?.descriptionId)}
                aria-errormessage={typeable ? undefined : (ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined))}
                aria-haspopup={typeable ? undefined : 'dialog'}
                aria-expanded={typeable ? undefined : open}
                aria-controls={typeable || !open ? undefined : popupId}
                data-field-mode="edit"
                // 打錯格式 / 打進不可選的日子:外框跟著紅,不只讀屏知道(date-picker.spec.md「邊界案例」Invalid date input)
                data-error={error || inputInvalid ? '' : undefined}
                className={cn(
                  fieldWrapperStyles({ mode: 'edit', variant: variant, width: fieldWidthVariant(width), size, error: error || inputInvalid }),
                  // 全域焦點框關不關由 fieldWrapperStyles 決定,這裡不另寫(同 combobox.tsx)
                  'text-left cursor-pointer',
                  className,
                )}
                // consumer 的 data-* / id 等先 spread;元件自己的 handler 列在後面、在 handler 內先呼叫 consumer 的
                // (2026-10-01 前 `{...props}` 在後 → `useFormValidation` getInputProps 帶來的 onKeyDown 整支蓋掉元件的,鍵盤打不開日曆)
                {...props}
                style={fieldWidthStyle(width, props.style)}
                // 表單欄位名稱掛在可聚焦的那一個(規則 8 以 name 定位、聚焦):不可打字時是這個觸發欄位(tabIndex 0)
                // 轉型:div 的型別沒有 name(規則 8 = form-validation.spec.md;68d7860d 加,2026-10-14 複查)
                {...(!typeable && name ? ({ name } as unknown as React.HTMLAttributes<HTMLDivElement>) : null)}
                // 「自己的浮層開著」的記號(外框維持聚焦的樣子):外框自己掛、寫在 `{...props}` 之後(lib/composite-field-focus.ts 檔頭「誰掛記號」)
                {...fieldOpenProps(open)}
                onMouseDown={handleFieldMouseDown}
                // Radix PopoverTrigger 只 compose onClick(onOpenToggle),`<div>` trigger 無
                // native Enter/Space→click → 自建 onKeyDown 開 popover(對齊 select.tsx desktop
                // trigger canonical:Enter / Space / ↓ → 開;Esc → 關)。typeable 模式不攔 — 內層
                // <input> 自有 Enter/Esc 語意(commit / reset draft);點欄位任何地方都開(見上方 handleFieldClick),
                // 避免 div 層 keydown 與 input 衝突。
                onKeyDown={typeable ? undefined : (e) => {
                  // consumer 先跑(getInputProps 的 Esc 回復:只在這一下歸它時,lib/overlay-escape.ts),擋了預設就不走元件的
                  onKeyDownProp?.(e)
                  if (e.defaultPrevented) return
                  // 事件來自欄位裡的按鈕(「清除日期」)時照按鈕自己的行為走 —— 否則下面的 preventDefault 取消按鈕的啟動、
                  // 反而打開日曆,鍵盤永遠清不掉(2026-09-30 實測 Enter / 空白都是;Select / Combobox / TimePicker 2026-07-14 已修同一條,本檔漏了)
                  if (e.target !== e.currentTarget && (e.target as HTMLElement).closest?.('button')) return
                  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) }
                  if (e.key === 'Escape') setOpen(false)
                }}
              >
                {typeable ? (
                  // Issue 10 typed input(2026-05-10):real `<input>` 接 user 鍵盤打字。
                  // 2026-09-07 訂正:原本這裡寫「Click 在 input 上不 propagate…Calendar icon 點才開
                  // popover」—— **對 Ant 而言是反的**。
                  // Ant Design 官方文件(https://ant.design/components/date-picker)逐字:「By clicking the input box, you can select a date from a
                  // popup calendar」,且 `inputReadOnly` 預設 false(可同時打字)。
                  // 現行:點欄位任何地方都開(開著不關)、焦點留在輸入框(見上方 handleFieldClick / openFocusInGrid)。
                  // a11y(2026-07-14 dim-10 修):input 持完整 combobox 語意(id/name/state);
                  // 外層 div 已讓位(見上方 role/tabIndex 註解);ArrowDown
                  // 開 popover 補鍵盤開啟路徑(原僅 icon click 可開,鍵盤 user 無入口)。
                  <input
                    ref={typedInputRef}
                    type="text"
                    id={controlId}
                    name={name}
                    role="combobox"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={open ? popupId : undefined}
                    aria-label={accessibleName}
                    aria-labelledby={labelledBy}
                    aria-required={fieldCtx?.required || undefined}
                    aria-describedby={ariaDescribedByProp ?? fieldCtx?.descriptionId}
                    // 自己驗出的格式錯沒有文字(說明由外層 Field 給,date-picker.spec.md「驗證時機」):Field 沒標錯就沒有錯誤那一行,不指過去
                    aria-errormessage={ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined)}
                    className={cn(bareInputStyles, 'truncate', !inputDraft && 'placeholder:text-fg-muted')}
                    value={inputDraft}
                    placeholder={resolvedPlaceholder}
                    aria-invalid={inputInvalid || error || undefined}
                    onChange={(e) => { typedText.current.now = e.target.value; setInputDraft(e.target.value); setInputInvalid(false) }}
                    onCompositionStart={() => { composingRef.current = true }}
                    onCompositionEnd={() => { composingRef.current = false }}
                    // Esc 層(keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」):草稿 ≠ 顯示值、或格式錯時,這一下 Esc 歸輸入框還原草稿;
                    // 放在 Dialog 裡第一下只還原草稿、不關對話框。日曆開著時日曆才是最內層(它在這個欄位外面,守門不留)→ 只關日曆、草稿不動
                    {...escapeLayerProps(inputDraft !== displayLive || inputInvalid)}
                    onKeyDown={(e) => {
                      // 輸入法選字的 Enter / Esc / ↓ 不提交、不還原、不開日曆(判準 lib/ime-composition.ts,全 DS 一支;2026-09-30 前這裡
                      // 只看 compositionstart/end 的 ref —— Safari 注音按 Enter 選字時 compositionend 先到,那一下 Enter 被當成提交)
                      if (isImeComposing(e)) return
                      // 自己的草稿是同一個 `<input>` 上更內層的那一層:Esc 先歸它(consumer 那一層 —— 表單的回復 —— 下一下才輪到);
                      // 這一下已被 Radix 用來關日曆就不還原(一下只少一層;2026-10-01 前同一下又關日曆又還原草稿)。
                      // 草稿乾淨時只「看」這一下還在不在、不認領(isEscapeTakenElsewhere):要不要處理是 consumer 的事 —— 在這裡認領了,
                      // consumer 若沒處理,浮層守門的「沒人認領就照常關」也被擋掉(lib/overlay-escape.ts 檔頭「宣告 ≠ 處理」)
                      if (e.key === 'Escape') {
                        if (inputDraft !== displayLive || inputInvalid) {
                          if (!isEscapeForControl(e)) return
                          writeInput(displayLive); e.preventDefault(); return
                        }
                        if (isEscapeTakenElsewhere(e)) return
                      }
                      // 其餘鍵 consumer 先跑、擋了預設就不走元件的(2026-10-01 前 `{...props}` 在外層 div,consumer 的 onKeyDown 到不了輸入框)
                      onKeyDownProp?.(e)
                      if (e.defaultPrevented) return
                      if (e.key === 'Enter') { e.preventDefault(); handleInputCommit() }
                      // 鍵盤 ↓ 打開 = 焦點進日期格(上方 openFocusInGrid)
                      if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpenFocusInGrid(true); setOpen(true) }
                    }}
                    // 失焦提交草稿;consumer 的 onBlur 由外層欄位的 PopoverTrigger 轉(輸入框 + 日曆浮層 = 同一個欄位,見上方 fieldFocus),排在提交之後
                    onBlur={(e) => {
                      if (composingRef.current) return
                      if (showClear) { setClearHeld(true); releaseClear(e.relatedTarget) }
                      handleInputCommit()
                    }}
                    // 2026-09-07(user 問點下去為何不是直接開日曆同時可以打字):原本這裡 `stopPropagation` 把點擊吞掉,只有點到圖示那一小塊才會開。
                    // Ant Design 官方文件(https://ant.design/components/date-picker)逐字:「By clicking the input box, you can select a date from a popup calendar」,而且 `inputReadOnly`
                    // 預設 false(可同時打字)。現在點輸入框 = 點欄位(上方 handleFieldClick),這裡不另掛指標事件
                  />
                ) : (
                  // ref = 截斷量測點(值 span 是截斷元素;tooltip trigger 在外層 host div,見 triggerTruncationRef 註解)
                  <span ref={triggerTruncationRef} className={cn(bareInputStyles, 'truncate', !displayValue && 'text-fg-muted')}>
                    {triggerText}
                  </span>
                )}
                {showClear && (
                  <FieldClearButton
                    size={size ?? 'md'}
                    label={labels.clear}
                    // 按鈕隨清空卸載:焦點在它身上先交回欄位(可打字 → 輸入框;否則觸發欄位),不掉到 body
                    //(Field 共用的 × ../Field/field-clear-button.tsx,交接 = field-wrapper.tsx keepFieldFocusBeforeUnmount)
                    focusOwner={(button) => typedInputRef.current ?? button.closest<HTMLElement>('[role="combobox"]')}
                    onBlur={typeable ? (e) => releaseClear(e.relatedTarget) : undefined}
                    // Clear = 立刻 commit + 同步 draft(對齊 user 體感)
                    // 不走 needConfirm「等確定」語義 — X 在 trigger 上是 standard clear affordance,
                    // 應立刻清空。dual-state 必同步:value('') + draft(null),否則 popover 開
                    // 著時 displayValue=draft 仍顯示舊值(displayValue = needConfirm ? draft : value)。
                    // 2026-12-09 dptype(規則與 user 原話住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」):
                    // 連輸入框裡打的字一起清(修前靠「值變了 → 同步輸入框」,值本來就空時打的字清不掉);沒有值、只清打的字時不送 onChange;
                    // 單日 / 日期加時間清完一律收起(修前是 × 隨清空卸載、Radix 誤判成點外面才關,不是規則)
                    onClear={() => {
                      if (value || unsettledRef.current) onChange?.('')
                      unsettledRef.current = null
                      setDraft(null)
                      writeInput('')
                      if (open) setOpen(false)
                    }}
                  />
                )}
                <ItemSuffix className="pointer-events-none">
                  <CalendarIcon size={iconSize} className="text-fg-muted" aria-hidden />
                </ItemSuffix>
              </div>
            </TooltipTrigger>
          </PopoverTrigger>
          <TooltipContent>{triggerTooltipActive ? displayLive : null}</TooltipContent>
        </Tooltip>
        {/* 欄位類選單:日曆比欄位寬、欄位在容器右三分之一 → 右緣對齊欄位(lib/overlay-placement.ts;elevation.spec.md「擺放」第 2 條) */}
        <FieldMenuAlignScope>
        <PopoverContent
          id={popupId}
          {...fieldFocus.popup}
          className="w-auto p-0"
          align={OVERLAY_PREFERRED_PLACEMENT.fieldMenu.align}
          aria-label={labels.panelLabel}
          // 可打字時觸發點(外層 div)不可聚焦,Radix 關閉時還給它 = 什麼都沒還 → 鍵盤開日曆(焦點進日曆)再按 Esc 收起,焦點掉到 body
          //(2026-10-01 實測;Range 同型早已自接,見下方 RangeDatePicker)。改還給輸入框 —— 全 DS 一支 lib/overlay-focus-return.ts:
          // 鍵盤收起 / 在日曆裡挑日期 → 回輸入框(指標挑的不畫鍵盤框);點外面收起不搶;焦點已被別處接走不搶。不可打字時觸發欄位本身可聚焦,照 Radix 原樣
          // 關掉的那一下補量欄位的 blur(fieldFocus.popupClosed):排在還焦點之後
          onCloseAutoFocus={(e) => { if (typeable) returnFocusToOpener(e, typedInputRef.current, { noTrigger: true }); fieldFocus.popupClosed() }}
          // 可打字 + 指標打開:擋掉 Popover 預設的開啟落點(日曆第一個可聚焦的東西),焦點留在輸入框(上方 openFocusInGrid)
          onOpenAutoFocus={typeable && !openFocusInGrid ? (e) => e.preventDefault() : focusDayOnOpen}
          // 按在欄位自己的零件上(清除 ×)不算外面(上方 ownTree)
          onInteractOutside={(e) => { if (ownTree.owns(e.detail.originalEvent)) e.preventDefault() }}
        >
          {/* a11y(2026-07-14 dim-10 修):Radix PopoverContent 自帶 role="dialog"(popover.tsx#PopoverContent)
              — 內層 div 原本重複 role="dialog" 形成雙層 nested unnamed dialog,改為純 layout div,
              accessible name 收斂到外層 PopoverContent aria-label(單一 dialog 層)。
              2026-05-06 v9.1:`flex flex-col flex-1 min-h-0` 完成 M25 chain — viewport
              壓縮時 dialog 縮 + 內 calendar/footer 排序;原無 chain 致 calendar 末行被
              overflow-hidden 切掉、footer 推出 popover(user 回報位置改變就壞掉的根因)。 */}
          <div className="flex flex-col flex-1 min-h-0">
            {/* Calendar 區包 ScrollArea(2026-08-12 自 raw overflow-y-auto 遷移,跨 OS 一致 overlay 捲軸;M25 chain 由 flex-1 min-h-0 照傳):viewport 壓縮時 calendar 內滾。
                footer 永遠 in-view(SurfaceFooter shrink-0)。 */}
            <ScrollArea className="flex-1 min-h-0">
              <CalendarTimeContainer
                showTime={showTime}
                showSeconds={showSeconds}
                panelFormat={timePanelFormat}
                calendar={
                  <DateGrid
                    mode="single"
                    // 月份標題與星期列的字跟本元件的語系(沒傳 = DateGrid 的預設 DEFAULT_DATE_LOCALE zh-TW;spec「預設語系 zh-TW」)
                    locale={locale}
                    weekStartsOn={resolvedWeekStartsOn}
                    selected={panelDate}
                    // 不可選日期(C33):轉給 DateGrid 的 disabled(react-day-picker matcher;date-grid.spec.md「Disabled day」)
                    disabled={disabledDate}
                    // 再選已選日 = 選這一天(BL-041):react-day-picker 單選模式沒傳 required 時,點已選的那天送 undefined
                    // (lib「取消選取」,useSingle.js);DS 的清空只走清除鈕(spec「Clearable」),所以改用第二個參數 triggerDate
                    // —— 它恆為被點 / 按 Enter 的那天。不改傳 required:那會在 DayPicker 根多掛 data-required,這裡不必動 DOM。
                    onSelect={(selectedDate, triggerDate) => {
                      const date = selectedDate ?? triggerDate
                      if (disabledDate?.(date)) return  // 防護:不可選的那天 RDP 已不派送點擊,雙保險(同 Range 的 isOutOfRangeOrder)
                      if (showTime) {
                        commitDraft(combineDateAndTime(date, panelTime))
                      } else {
                        commitDraft(dateToIso(date))
                        if (!needConfirm) setOpen(false)
                      }
                    }}
                    defaultMonth={panelDate ?? undefined}
                  />
                }
                timePanel={
                  <TimePickerSidePanel
                    value={panelTime}
                    onChange={(time) => {
                      if (!panelDate && todayUnavailable) { setPendingTime(time); return }
                      commitDraft(combineDateAndTime(panelDate ?? new Date(), time))
                    }}
                    showSeconds={showSeconds}
                    minuteStep={minuteStep}
                    secondStep={secondStep}
                    panelFormat={timePanelFormat}
                  />
                }
              />
            </ScrollArea>
            {(showTime || needConfirm) && (
              // Footer:消費 SurfaceFooter SSOT(border-t + py-tight;不再 hand-coded p-2 / Separator / ml-auto wrapper 三層垃圾)。
              // 左右內距**覆寫**成 `px-[var(--item-px,var(--field-px))]` = DateGrid 每張月曆左右內距同一個運算式(下一行 className),
              // footer 按鈕因此跟第一欄日期格對齊。判準與數值不在這裡重述:date-picker.spec.md 底部 footer 那條
              //(「左右內距覆寫成 12px」)、date-grid.spec.md「Spacing canonical」、overlay-surface.spec.md「要對齊誰」。
              // 左邊那顆加 mr-auto 把後面 button 推右;有時間寫「此刻」,只選日期寫「今天」。
              // 2026-07-05 D4:gate 由 `showTime` 改 `(showTime || needConfirm)` 對齊 Range(本檔 `DatePickerRange` 的 footer 同一條 gate)—
              // date-only `needConfirm` 時 onSelect 只寫 draft 且不關 popover,footer「確定」是唯一
              // commit 路徑,原 gate 漏渲 footer = draft 永遠無法 commit 的死路。
              <SurfaceFooter className="px-[var(--item-px,var(--field-px))]">
                <NowButton unavailable={todayUnavailable} label={showTime ? labels.now : labels.today} reason={labels.nowDisabledReason} onNow={handleNow} />
                {/* 不需確認時值已經邊選邊送,這顆只收起面板 —— 還是「選好了」,樣子與字跟 TimePicker 的「確定」同一條(date-picker.spec.md「行為」footer 那條) */}
                <Button variant="primary" size="sm" onClick={needConfirm ? handleConfirm : () => setOpen(false)} disabled={needConfirm && !draft}>{labels.confirm}</Button>
              </SurfaceFooter>
            )}
          </div>
        </PopoverContent>
        </FieldMenuAlignScope>
      </Popover>
    )
  }
)
DatePicker.displayName = 'DatePicker'

// ── DatePickerRange ─────────────────────────────────────────────────────────
//
// Canonical 2026-05-02 v4:
//
// **showTime Range**:
//   - **1 calendar + 1 time panel**(等同 single DateTimePicker layout)
//   - 沒 range track 視覺(計算上跟 single 一樣)
//   - footer **無「此刻」按鈕**
//   - Click flow:click input → open popup for activeEnd → 編 → 點「確定」commit activeEnd
//     → if start: switch activeEnd='end' + popup 維持 open;if end: close popup
//   - Cell disable:
//     activeEnd='end' + start 已選 → date < start disabled
//     activeEnd='start' + end 已選 → date > end disabled
//
// **date-only Range**:
//   - **2 calendars 並列**(showTime=false 時)
//   - Full range track 視覺(start / middle / end)
//   - 同樣用 mode='single' + 手動 modifiers(不走 RDP mode='range' 的配對點擊與 auto-swap)
//
// **Trigger**:2 input button,每一顆是一個「作用端盒子」(見下方 RANGE_END_BOX)

// 起訖兩顆按鈕裡的文字:長日期照樣「…」截斷(截斷提示 useTruncated 量 scrollWidth > clientWidth)。
// 文字段不撐滿按鈕(按鈕是 flex、文字段沒有 flex-1):量截斷用的是文字段本身。
const RANGE_END_TEXT_CLASS = 'min-w-0 truncate'

// 有框的三種(編輯、唯讀、停用)起訖怎麼排(date-picker.spec.md「結構」):
//   · 三段間距(開始的字 → 箭頭 → 結束的字 → 後面的圖示)都 = 8,就是欄位裡字與圖示共用的 `gap-2`(field-wrapper.tsx),外框自己帶,這裡不另寫(2026-12-26);
//   · 起訖兩格等寬(1fr);欄寬依內容時,1fr 照比較寬的那一段算,兩段都完整(2026-12-26 前是彈性排列:欄寬 = 兩段相加,再平分,較寬的那段被截);
//     外層太窄時兩格一起縮、字自己截斷(minmax 下限 0)。後面的圖示幾個就幾格,沒有就不佔位。
// 純文字的檢視沒有框也沒有圖示,箭頭兩邊也是 8。
const RANGE_ROW_CLASS = 'inline-grid grid-flow-col grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'

// 作用端盒子(RANGE-END(定)2026-11-27;date-picker.spec.md「Active-end 機制」視覺指示;2026-11-26 RANGE-FOCUS-BAR 那條線由它取代):
//   · 幾何 = 欄位裡 Tag 的四邊等距矩形:高 = `--tag-height-*`(欄位 items-center → 上下離框 = 內縮),離框 / 離箭頭 / 離右側圖示的距離 = 內縮
//     `--range-end-inset` = (欄位高 − 2 × 框寬 − Tag 高) / 2(field-wrapper.tsx `fieldTagInsetX` 同一個式子:小 3 / 中 3 / 大 5);圓角同 Tag(`rounded-md`)。
//     離箭頭、離右側圖示那兩側從看得到的線量,不從圖示的方框量(線左右各空一截,照方框量的話眼睛看到的比離框遠,字也會貼到底色的邊;2026-12-26)。
//     做法:字到隔壁多遠,盒子就往外撐「那段距離 − 內縮」、再用同量內距把字推回原位。離框那一側是欄位內距,其餘是外框的元素間距(`gap-2`;
//     CSS 讀不到外框的 gap,這裡寫同一個算式,對不上時下方那支閘會紅)。
//   · 面板開著那一端(`data-active-end`)= 狀態 → 鋪 `--primary-subtle`(focus-canonical.md「底色只有兩個主人:滑鼠 hover 與『選中』」);
//     欄位錯誤時換 `--error-subtle`(作用端指示的顏色跟外框走,同 2026-11-26 線色 = 框色的原則)【AI 推導】。
//   · 面板關著、鍵盤停在那一顆 = 規則二畫框:`focus-visible:not-data-pointer-focus:focus-ring-inset`(淨空 = 內縮 < 4 → 往內;一個元件一種畫法,大尺寸 5 也往內);
//     滑鼠點外框空白處時外框程式聚焦的那一顆帶 data-pointer-focus,不畫(base.css「用 focus-ring-inset 的元素」那一句;BL-301 —— 只掛守衛、這裡沒排除標記,框照畫)。
//     欄位外框照 field-wrapper.tsx `focus-within:!border-primary` 一起轉主色(框中框,同 Combobox 裡 Tag 的 × 被 Tab 到的長相)。
//   · 高對比模式(forced-colors):背景色會被強制換成底色(W3C css-color-adjust-1),淺藍底改用系統色 `Highlight` 鋪底、`HighlightText` 字
//     (規則在 `styles/base.css` 最後一段,認「開著」`aria-expanded`;React Spectrum 同做法 https://unpkg.com/@react-spectrum/datepicker@3.14.1/src/styles.css L185-190);
//     焦點框是 outline,該模式照畫。
//   閘:scripts/gates/browser/datepicker-range-active-underline-invariant.mjs(像素量:盒子幾何、底色、焦點框、外框、無線、錯誤態、高對比)。
// 內縮量掛在外框上(兩顆共用);盒高 = Tag 高
const RANGE_END_INSET = {
  sm: '[--range-end-inset:calc((var(--field-height-sm)_-_2_*_var(--field-border-width)_-_var(--tag-height-sm))_/_2)]',
  md: '[--range-end-inset:calc((var(--field-height-md)_-_2_*_var(--field-border-width)_-_var(--tag-height-md))_/_2)]',
  lg: '[--range-end-inset:calc((var(--field-height-lg)_-_2_*_var(--field-border-width)_-_var(--tag-height-lg))_/_2)]',
} as const
const RANGE_END_HEIGHT = { sm: 'h-[var(--tag-height-sm)]', md: 'h-[var(--tag-height-md)]', lg: 'h-[var(--tag-height-lg)]' } as const
const RANGE_END_BOX = 'rounded-md focus-visible:not-data-pointer-focus:focus-ring-inset'
const RANGE_END_BOX_PAD = {
  start: '-ms-[calc(var(--field-px)_-_var(--range-end-inset))] ps-[calc(var(--field-px)_-_var(--range-end-inset))] -me-[calc(var(--spacing)_*_2_-_var(--range-end-inset)_+_var(--range-arrow-blank))] pe-[calc(var(--spacing)_*_2_-_var(--range-end-inset)_+_var(--range-arrow-blank))]',
  end: '-ms-[calc(var(--spacing)_*_2_-_var(--range-end-inset)_+_var(--range-arrow-blank))] ps-[calc(var(--spacing)_*_2_-_var(--range-end-inset)_+_var(--range-arrow-blank))] -me-[calc(var(--spacing)_*_2_-_var(--range-end-inset)_+_var(--range-suffix-blank))] pe-[calc(var(--spacing)_*_2_-_var(--range-end-inset)_+_var(--range-suffix-blank))]',
} as const
/** 箭頭圖示(lucide ArrowRight)的線畫在 24 格的第 5 到 19 格,左右各空 5 格:盒子離箭頭多遠要從看得到的線量 */
const RANGE_ARROW_BLANK = 5 / 24
/** 右側:日曆圖示的線左邊空 3 格。清除鈕也照這個數,不照 × 自己的 6 格 —— 那樣會壓到它滑過的底色(圖示外面還有 1px);× 出現或消失時盒子也不動 */
const RANGE_SUFFIX_BLANK = 3 / 24

export interface DatePickerRangeProps
  extends DateFormatOptions,
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'value' | 'onChange' | 'placeholder' | 'defaultValue'
    > {
  mode?: FieldMode
  /** Field chrome variant. Default = context.variant ?? 'default'. Per-prop override. */
  variant?: FieldVariant
  /** 寬度軸 — `fill` 填滿容器(default)/ `hug` 依內容收縮(value 寬 + slot 寬 + gap + 內 padding)/ 數字 = 固定寬(px,
   *  窄容器裡不超出容器);chrome 與互動不變。SSOT → field-controls.spec.md「寬度軸(width: fill / hug)」。 */
  width?: FieldWidth
  error?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** 區間值:[start ISO, end ISO]。任一 null 代表尚未選。 */
  value?: [string | null, string | null] | null
  onChange?: (value: [string | null, string | null]) => void
  /** Placeholder:[start placeholder, end placeholder] */
  placeholder?: [string, string]
  className?: string
  disabled?: boolean
  clearable?: boolean
  /** 啟用時間欄位 — value 兩端皆變 ISO datetime */
  showTime?: boolean
  showSeconds?: boolean
  minuteStep?: TimeStep
  secondStep?: TimeStep
  needConfirm?: boolean
  /**
   * 掛上時面板就開著(非受控初始值,同單日 DatePicker 的 `defaultOpen`;作用端從開始端起)。給就地編輯用:
   * 點一下進編輯就是控件的輸入處 —— 日曆開好、焦點在日曆裡,不必再點一次(date-picker.spec.md「Open-pair rationale」)。
   */
  defaultOpen?: boolean
  /** 日曆面一週從哪天開始(0 = 週日 … 6 = 週六);沒傳 = 由 `locale` 推。同單日 DatePicker 的 `weekStartsOn`。 */
  weekStartsOn?: WeekStartsOn
  /**
   * 檢視模式(`mode="view"`)把區間寫成一段文字,用標準 `Intl.DateTimeFormat.prototype.formatRange`:同一天自動合併
   * (`2026/07/15 上午10:00至11:00`)、跨日寫兩端(`2026/07/15至2026/07/17`)、起訖相同只寫一個值。預設 `false` = 起 → 終兩段各自格式化。
   * 日期一律兩位數月日(ICU 在區間丟掉的零補回)、時間 12 / 24 跟語系(DATE-TIME(定)2026-11-26)。
   * 只管 view;edit / readonly / disabled 仍是兩段(兩端各是一個欄位值)。只有一端有值等合併不了時照兩段版面,每一端的日期寫法與合併時相同。
   * 結束日照舊是「含」,不做全天換算。日期寫法與判定表 → date-picker.spec.md「區間檢視合併(formatRange)」。
   */
  formatRange?: boolean
  /** 不可選的日期(同單日 DatePicker 的 `disabledDate`,2026-11-26 C33):起訖兩端都不能落在回 `true` 的那天;
   *  與「順序不合」(選結束日時早於開始日)任一成立就不可選。 */
  disabledDate?: (date: Date) => boolean
  /** 面板上的字(同單日 DatePicker 的 `labels`;Range 用到面板讀屏名稱 `rangePanelLabel`、「今天」鈕 `today` 與它停用時的原因 `nowDisabledReason`)。 */
  labels?: Partial<DatePickerLabels>
}

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const DatePickerRange = /* @__PURE__ */ React.forwardRef<HTMLDivElement, DatePickerRangeProps>(
  (
    {
      mode,
      variant: variantProp,
      width,
      error: errorProp = false,
      size: sizeProp,
      value,
      onChange,
      placeholder,
      className,
      disabled: disabledProp,
      clearable = false,
      formatOptions,
      locale,
      format,
      showTime = false,
      showSeconds = false,
      minuteStep = 1,
      secondStep = 1,
      needConfirm: needConfirmProp,
      defaultOpen = false,
      weekStartsOn,
      formatRange = false,
      disabledDate,
      labels: labelsOverride,
      id: idProp,
      'aria-describedby': ariaDescribedByProp,
      'aria-errormessage': ariaErrorMessageProp,
      onBlur: onBlurProp,
      ...props
    },
    ref,
  ) => {
    const fieldCtx = useFieldContext()
    const size = useResolvedFieldSize(sizeProp)  // B 組 cascade fix:<Field size>/cell surface-size 對 DatePicker 生效
    const error = useResolvedFieldInvalid(errorProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode;修 <Field mode="view"> 漏 cascade
    const resolvedMode = useResolvedFieldMode({ mode, disabled: useResolvedFieldDisabled(disabledProp) })
    // 起訖兩顆鈕 + 日曆浮層 = 同一個欄位,consumer 的 onBlur 一次離開只跑一次(同單日版 fieldFocus;lib/composite-field-focus.ts)
    const popupId = React.useId()
    const fieldFrameRef = React.useRef<HTMLDivElement>(null)
    const fieldFocus = useCompositeFieldBlur<React.FocusEvent<HTMLDivElement>>({ onBlur: onBlurProp, popupId, triggerRef: fieldFrameRef })
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const { id: controlId, labelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] }, resolvedMode !== 'view')
    const emptyDisplay = useFieldEmptyDisplay()
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    const isEditable = resolvedMode === 'edit'
    // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
    const needConfirm = needConfirmProp ?? showTime
    // 日曆面週起始日:同單日 DatePicker(date-picker.spec.md「週起始日」)
    const resolvedWeekStartsOn = React.useMemo(() => resolveWeekStartsOn(locale, weekStartsOn), [locale, weekStartsOn])
    // 面板上的字:同單日 DatePicker(面板讀屏名稱 rangePanelLabel、「今天」停用原因 nowDisabledReason、面板底的鈕、清除鈕 clearRange、
    // 兩端的預設提示字 range*Placeholder;labels prop → I18nProvider `date-picker.*` → 預設)
    const { t } = useI18n()
    const labels = React.useMemo(() => resolveDatePickerLabels(t, labelsOverride), [t, labelsOverride])
    // 兩端的提示字(也是兩顆端點鈕的讀屏名稱):consumer 的 placeholder 最優先;沒傳 = labels / I18nProvider 的那一組(預設「開始日期 / 結束日期」)
    const resolvedPlaceholder: [string, string] = placeholder ?? (
      showTime ? [labels.rangeStartDateTimePlaceholder, labels.rangeEndDateTimePlaceholder] : [labels.rangeStartPlaceholder, labels.rangeEndPlaceholder]
    )
    // showTime 面板的時間寫法:同單日 DatePicker(TIME-12H-PANEL(定)2026-11-26;與欄位裡的字同一份判斷)
    const timePanelFormat = React.useMemo(
      () => resolveTimePanelFormat(locale ?? DEFAULT_DATE_LOCALE, resolveDateRangeFormatOptions(true, showSeconds, formatOptions), showSeconds, getDateTimeFormatter),
      [locale, formatOptions, showSeconds],
    )

    const [open, setOpen] = React.useState(defaultOpen)
    const [draft, setDraft] = React.useState<[string | null, string | null]>(value ?? [null, null])
    // 不需確認時面板照這個值畫、接著它改(同單日;TimePicker/use-late-pick.ts);兩顆端點鈕上的字照舊讀 value
    const [picked, notePick] = useLatePick<[string | null, string | null]>(value ?? [null, null], open, rangeKey)
    const [activeEnd, setActiveEnd] = React.useState<'start' | 'end'>('start')

    // 2026-07-05 D4 focus 回復:Range 只用 PopoverAnchor(start/end button 自行 onClick 開啟),
    // Radix triggerRef 恆 null → 內建 onCloseAutoFocus 的 triggerRef.focus() no-op 後又
    // preventDefault 掉 FocusScope fallback → Esc/確定/選完自動關閉後焦點掉到 document.body
    // (WCAG 2.4.3)。改由 PopoverContent 的 onCloseAutoFocus 回焦 active 端 button;outside-click 關閉
    // 依 Radix non-modal 慣例不搶焦 —— 判斷住全 DS 一支 lib/overlay-focus-return.ts(2026-09-30 前本檔自己記 hasInteractedOutside)。
    const startBtnRef = React.useRef<HTMLButtonElement>(null)
    const endBtnRef = React.useRef<HTMLButtonElement>(null)
    // 欄位自己的零件(清除 ×)上的按下不算「按在外面」(2026-12-09 dptype;同單日、SelectMenu,判準 lib/composite-field-focus.ts useOwnTreeEvents):
    // × 隨清空卸載,DOM 判斷找不到它;區間清完由 × 自己收起(下方 handleClearRange),Radix 不再多關一次
    const rangeTree = useOwnTreeEvents()

    // Draft sync canonical(2026-07-14 dim-26 V4 修,升級 2026-05-02 v3):
    // - open=false(關閉期間):controlled value 變更**必**同步 draft — needConfirm 顯示層讀
    //   draft(startIso/endIso),不同步會讓 trigger 持續顯示 stale 舊區間(外部 controlled
    //   update 被凍結)。關閉期間無編輯進行,直接鏡射無 clobber 風險。
    // - open=true(開啟期間):只在 false→true 轉換時 seed 一次;開啟中 value reference 變更
    //   不覆寫,保護 user 尚未確認的 draft 編輯(原 v3 canonical 保留)。
    const lastOpenRef = React.useRef(open)
    React.useEffect(() => {
      if (!open || !lastOpenRef.current) setDraft(value ?? [null, null])
      lastOpenRef.current = open
    }, [open, value])

    const startIso = (needConfirm ? draft[0] : value?.[0]) ?? null
    const endIso = (needConfirm ? draft[1] : value?.[1]) ?? null
    const startDate = React.useMemo(() => isoToDate(startIso), [startIso])
    const endDate = React.useMemo(() => isoToDate(endIso), [endIso])
    const hasValue = !!(value?.[0] || value?.[1])
    const showClear = clearable && hasValue && isEditable

    const startText = startIso
      ? formatDateOrDateTime(startIso, showTime, showSeconds, { formatOptions, locale, format })
      : resolvedPlaceholder[0]
    const endText = endIso
      ? formatDateOrDateTime(endIso, showTime, showSeconds, { formatOptions, locale, format })
      : resolvedPlaceholder[1]
    // 端點鈕的讀屏名稱(date-picker.spec.md「A11y 預設」;2026-12-01 修):有值 = 端點名 + 鈕上看得到的那串值(labels.rangeEndpointValue),
    // 沒值 = 端點名。`aria-label` 會蓋掉鈕的內容(accname 2D 先於 2F),修前一律只給端點名 → 讀屏念不到已選的日期
    const startAriaLabel = startIso ? labels.rangeEndpointValue(resolvedPlaceholder[0], startText) : resolvedPlaceholder[0]
    const endAriaLabel = endIso ? labels.rangeEndpointValue(resolvedPlaceholder[1], endText) : resolvedPlaceholder[1]
    // 兩顆端點鈕念得到欄位的說明,出錯時再加錯誤訊息(date-picker.spec.md「A11y 預設」)。button 不准用 aria-errormessage / aria-required
    // (WAI-ARIA 1.2),所以錯誤接在 aria-describedby(同 file-upload.tsx 的觸發鈕),必填靠標籤的 `*`(field.spec.md「驗證與 aria 屬性」)
    const endDescribedBy = [ariaDescribedByProp ?? fieldCtx?.descriptionId, error && (ariaErrorMessageProp ?? fieldCtx?.errorId)].filter(Boolean).join(' ') || undefined

    // 截斷 tooltip(tooltip.spec.md:30 截斷 → 顯完整內容,僅實際截斷時):Range 兩端 edit
    // trigger button 各自截斷、各自量測顯示 — trigger = button 本體(interactive host,hover
    // 直達)、量測內層文字 span,useTruncated 自組 pattern(truncated-text.spec.md「trigger 需
    // 自控」指定解;範本 inline-edit.tsx `singleLinePlainView`)。popover 開啟時靜默;hook 必在 view / readonly
    // early return 之前(React #310 hook-count 鐵律,同 select.tsx 教訓)。
    const { ref: startTruncationRef, isTruncated: startTruncated } = useTruncated<HTMLSpanElement>({
      deps: [startIso ? startText : ''],
    })
    const { ref: endTruncationRef, isTruncated: endTruncated } = useTruncated<HTMLSpanElement>({
      deps: [endIso ? endText : ''],
    })
    // 唯讀:欄位是一個停點、裡面兩段字 → 鍵盤停在欄位上由欄位出整段,滑過照舊各段自己出(同 select.tsx 的 rendered)
    const readonlyText = useFieldFocusTruncated<HTMLDivElement>(true, [startText, endText])
    const readonlyRef = useComposedRefs<HTMLDivElement>(readonlyText.ref, ref)
    const startTooltipActive = !!startIso && startTruncated && !open
    const endTooltipActive = !!endIso && endTruncated && !open

    const panelRange = needConfirm ? draft : picked
    const [panelStart, panelEnd] = panelRange
    const panelStartDate = React.useMemo(() => isoToDate(panelStart), [panelStart])
    const panelEndDate = React.useMemo(() => isoToDate(panelEnd), [panelEnd])
    const activeIso = activeEnd === 'start' ? panelStart : panelEnd
    const activeDate = activeEnd === 'start' ? panelStartDate : panelEndDate
    // 作用端還沒選日、今天又不可選(含順序不合)時先選的時間:記著等選日(同單日 pendingTime);換一端 / 收起就忘掉
    const [pendingTime, setPendingTime] = React.useState<TimeParts | null>(null)
    React.useEffect(() => { setPendingTime(null) }, [open, activeEnd])
    const activeTime = isoToTimeParts(activeIso) ?? pendingTime ?? { hours: 0, minutes: 0, seconds: 0 }

    // Range visual modifiers(自管,不靠 RDP mode='range'):
    //   rangeStart:start 那天 → 圓底白字
    //   rangeEnd:end 那天 → 圓底白字
    //   rangeMiddle:start+1 ~ 「end-1」 之間的所有天 → 灰底矩形 track
    const rangeModifiers = React.useMemo(() => {
      const mods: Record<string, Date | { from: Date; to: Date } | undefined> = {}
      if (panelStartDate) mods.rangeStart = panelStartDate
      if (panelEndDate) mods.rangeEnd = panelEndDate
      if (panelStartDate && panelEndDate) {
        const middleStart = addDays(panelStartDate, 1)
        const middleEnd = addDays(panelEndDate, -1)
        if (middleEnd >= middleStart) {
          mods.rangeMiddle = { from: middleStart, to: middleEnd }
        }
      }
      return mods
    }, [panelStartDate, panelEndDate])

    // ── 區間預覽(2026-09-23 user 拍板;規則表與原話見 date-picker.spec.md「區間預覽」)──
    // 停留日只有一個,**最後一個輸入贏**:滑鼠移進某格 → 它;鍵盤把看得見的焦點移到某格 → 它。
    // 清除只由同一種來源做(滑鼠離開只清滑鼠設的、blur 只清鍵盤設的):點某一天時 mousedown 會先把前一個焦點格 blur 掉,
    // 若 blur 也能清掉滑鼠剛設的停留日,框會在指標還停在格子上時消失。滑鼠離開格子時不是消失、而是退回仍帶著鍵盤焦點的那一天。
    // 第一版是「滑鼠恆優先」的兩個變數 —— 滑鼠停著不動、用方向鍵移焦點時框不跟著走(user 2026-09-23:
    // 「滑鼠和鍵盤沒有搶走彼此的焦點」)。
    // 焦點只在「看得見的焦點」時算(:focus-visible):浮層開啟時 autoFocus 是程式搬焦點,滑鼠使用者不會先看到整段框;
    // 鍵盤使用者用方向鍵移動時 :focus-visible 為真,框跟著焦點走(Q6)。
    // 判定本身是純函式(range-preview.ts),這裡只接線;showTime 一樣預覽(Q7),track 是否顯示另管。
    type PreviewAnchor = { day: Date; source: 'pointer' | 'keyboard' }
    const [previewAnchor, setPreviewAnchor] = React.useState<PreviewAnchor | null>(null)
    // 目前帶著看得見的鍵盤焦點的那一天:滑鼠離開格子時框退回這裡
    const keyboardDayRef = React.useRef<Date | null>(null)
    React.useEffect(() => {
      if (!open) { setPreviewAnchor(null); keyboardDayRef.current = null }
    }, [open])
    const previewFor = React.useCallback(
      (anchor: Date | null) => computeRangePreview({ activeEnd, start: panelStartDate, end: panelEndDate, anchor }),
      [activeEnd, panelStartDate, panelEndDate],
    )
    const previewModifiers = React.useMemo(
      () => ({
        // 上膛:這一天停留會有框 → 停留前就靜態壓掉它的單格 hover 圈(理由見 DateGrid RANGE_PREVIEW_ARMED_CLASSNAME)
        previewArmed: (day: Date) => previewFor(day) !== null,
        ...rangePreviewModifiers(previewFor(previewAnchor?.day ?? null)),
      }),
      [previewFor, previewAnchor],
    )

    const commitRange = (next: [string | null, string | null]) => {
      if (needConfirm) setDraft(next)
      else { notePick(next); onChange?.(next) }
    }
    const setActive = (iso: string | null) => {
      const nextDraft = activeEnd === 'start'
        ? ([iso, panelRange[1]] as [string | null, string | null])
        : ([panelRange[0], iso] as [string | null, string | null])
      commitRange(nextDraft)
    }
    /**
     * Click「確定」canonical(2026-05-02 v4,序列流程):
     *   showTime Range:
     *     - activeEnd='start' → commit start to draft + switch activeEnd='end' + popup 維持 open
     *     - activeEnd='end'   → commit final draft to value + close popup
     *   date-only Range + needConfirm(有 footer):「確定」→ commit final draft to value + close popup
     */
    const handleConfirm = () => {
      if (showTime && activeEnd === 'start' && draft[0]) {
        // Start 已填 → switch to end,popup 維持 open
        setActiveEnd('end')
      } else {
        // End 也填好(or non-showTime needConfirm)→ final commit + close
        onChange?.(draft)
        setOpen(false)
      }
    }
    const handleNow = () => {
      setActive(showTime ? nowIsoDateTime({ minuteStep, secondStep, showSeconds }) : dateToIso(new Date()))
    }
    // 按鈕隨清空卸載:焦點在它身上先交給起始日那顆鈕,不掉到 body(Field 共用的 × ../Field/field-clear-button.tsx 先交接再呼叫這支)。
    // Clear = 立刻 commit + 同步 draft(對齊 single mode + user 體感)
    // dual-state 同步,否則 popover 開著時 displayValue=draft 仍顯示舊 [start, end]
    // 清完一律收起(2026-12-09 dptype;單一值欄位 = 單選、單日、日期加時間、時間、區間都收,規則住 Field/field-interaction.spec.md「點欄位開關浮層、清除 ×、打開時焦點去哪」)
    const handleClearRange = () => {
      onChange?.([null, null])
      setDraft([null, null])
      if (open) setOpen(false)
    }
    const openWithActive = (which: 'start' | 'end') => {
      setActiveEnd(which)
      setOpen(true)
    }
    /**
     * Cell disable:
     *   activeEnd='end' + start 已選 → date < start 被 disable(同日 OK)
     *   activeEnd='start' + end 已選 → date > end 被 disable(同日 OK)
     * 防 user 點下違反順序的日期(start > end / end < start)。
     */
    const isOutOfRangeOrder = React.useCallback((date: Date): boolean => {
      // ⚠️ 必先 clone(new Date(...)),否則 setHours 會 mutate useMemo'd date 物件
      if (activeEnd === 'end' && panelStartDate) {
        const startMidnight = new Date(panelStartDate.getTime())
        startMidnight.setHours(0, 0, 0, 0)
        return date.getTime() < startMidnight.getTime()
      }
      if (activeEnd === 'start' && panelEndDate) {
        const endEndOfDay = new Date(panelEndDate.getTime())
        endEndOfDay.setHours(23, 59, 59, 999)
        return date.getTime() > endEndOfDay.getTime()
      }
      return false
    }, [activeEnd, panelStartDate, panelEndDate])
    // 這一格能不能選 = 順序合 + 不在產品給的不可選日期裡(C33;任一成立就不可選,同一條 DateGrid disabled 管線)
    const isDayDisabled = React.useCallback(
      (date: Date): boolean => isOutOfRangeOrder(date) || Boolean(disabledDate?.(date)),
      [isOutOfRangeOrder, disabledDate],
    )

    // mode='view'(Phase B2 2026-05-05):純內容輸出 — 無 Field wrapper / 無 Calendar icon。
    if (resolvedMode === 'view') {
      const hasAny = !!(startIso || endIso)
      if (!hasAny) return <span className={cn(fieldEmptyColorClass(resolvedMode), className)}>{emptyDisplay}</span>
      // formatRange(選填,預設關):兩端都有值 → 一段文字(Intl formatRange:同一天合併、跨日寫兩端、起訖相同只寫一個值)。
      // 合併不了(一端空 / 解析不了 / 起點晚於終點 / showTime 但只有一端帶時間 / 環境沒有 formatRange)回 null → 照下方兩段版面,
      // 每一端仍用合併的同一套寫法(兩位數月日、時間跟語系;同一頁不會一列 07、一列 7)。
      // 判定住 range-format.ts(判定表 scripts/tests/test-date-range-format.mjs),規則 date-picker.spec.md「區間檢視合併(formatRange)」
      const rangeTextOptions = {
        showTime,
        showSeconds,
        formatOptions,
        format,
        locale: locale ?? DEFAULT_DATE_LOCALE,
        getFormatter: getDateTimeFormatter,
      }
      const mergedText = formatRange
        ? formatDateRange({
            start: startDate,
            end: endDate,
            startHasTime: !!isoToTimeParts(startIso),
            endHasTime: !!isoToTimeParts(endIso),
            ...rangeTextOptions,
          })
        : null
      if (mergedText !== null) {
        return (
          <span className={cn('inline-flex max-w-full items-center min-w-0', nakedCellRowModeAlign, className)}>
            {/* 截斷必附 tooltip(tooltip.spec.md:30)— 合併後只有一段,一個 TruncatedText。外層 max-w-full:inline-flex 的寬跟內容,不設上限時窄容器裡整段溢出、不截斷 */}
            <TruncatedText>{mergedText}</TruncatedText>
          </span>
        )
      }
      // 一端的文字:開了 formatRange → 合併的同一套寫法;沒開,或這一端解析不了(回 null)→ 照原本的兩段寫法
      const viewEndpointText = (iso: string, date: Date | undefined) =>
        (formatRange ? formatDateRangeEndpoint({ date, hasTime: !!isoToTimeParts(iso), ...rangeTextOptions }) : null)
        ?? formatDateOrDateTime(iso, showTime, showSeconds, { formatOptions, locale, format })
      return (
        <span className={cn('inline-flex max-w-full items-center min-w-0', nakedCellRowModeAlign, className)}>
          {/* 截斷必附 tooltip(tooltip.spec.md:30)— start / end 各自獨立截斷、各自量測 */}
          <TruncatedText className={cn(!startIso && fieldEmptyColorClass(resolvedMode))}>
            {startIso ? viewEndpointText(startIso, startDate) : emptyDisplay}
          </TruncatedText>
          <ArrowRight size={iconSize} className="shrink-0 text-fg-muted mx-2" aria-hidden />
          <TruncatedText className={cn(!endIso && fieldEmptyColorClass(resolvedMode))}>
            {endIso ? viewEndpointText(endIso, endDate) : emptyDisplay}
          </TruncatedText>
        </span>
      )
    }

    // readonly / disabled view — plain wrapper,no popover(唯讀 = 可 Tab、不可開,field-controls.spec.md「Focus 行為」readonly 那段)
    if (!isEditable) {
      return (
        <Tooltip open={readonlyText.isTruncated ? undefined : false}>
        <TooltipTrigger asChild>
        <div
          ref={readonlyRef}
          className={cn(fieldWrapperStyles({ mode: resolvedMode, variant: variant, width: fieldWidthVariant(width), size }), (startIso || endIso) && RANGE_ROW_CLASS, className)}
          data-field-mode={resolvedMode}
          aria-disabled={resolvedMode === 'disabled' ? true : undefined}
          {...readonlyTabStopProps(resolvedMode, 'combobox', { ariaLabel: props['aria-label'], labelledBy, id: controlId, aria: readonlyFieldAria(fieldCtx, { describedBy: ariaDescribedByProp, errorMessage: ariaErrorMessageProp, error }) })}
          {...readonlyText.focusProps}
          {...props}
          style={fieldWidthStyle(width, props.style)}
        >
          {/* 截斷必附 tooltip(tooltip.spec.md:30)— readonly/disabled 無編輯入口,tooltip 是唯一補救路徑 */}
          {/* 兩端都空 = 這一欄沒有值 → 只畫一個空值符號(field-controls.spec.md「null / undefined 值」,同單日版);只空一端照兩段畫,空的那端也是「-」 */}
          {!startIso && !endIso ? (
            <TruncatedText className={cn('flex-1', resolvedMode === 'disabled' && 'text-fg-disabled')}>
              <span className={fieldEmptyColorClass(resolvedMode)}>{emptyDisplay}</span>
            </TruncatedText>
          ) : (
            <>
              <TruncatedText className={cn('flex-1', !startIso && fieldEmptyColorClass(resolvedMode), resolvedMode === 'disabled' && 'text-fg-disabled')}>
                {startIso ? formatDateOrDateTime(startIso, showTime, showSeconds, { formatOptions, locale, format }) : emptyDisplay}
              </TruncatedText>
              <ArrowRight size={iconSize} className={cn('shrink-0', resolvedMode === 'disabled' ? 'text-fg-disabled' : 'text-fg-muted')} aria-hidden />
              <TruncatedText className={cn('flex-1', !endIso && fieldEmptyColorClass(resolvedMode), resolvedMode === 'disabled' && 'text-fg-disabled')}>
                {endIso ? formatDateOrDateTime(endIso, showTime, showSeconds, { formatOptions, locale, format }) : emptyDisplay}
              </TruncatedText>
            </>
          )}
          {/* 2026-06-26 類型身份 indicator:readonly 不顯示 / disabled 保留(fg-disabled)— 對齊單一 DatePicker(本檔 `DatePicker` 的同一段「類型身份 indicator」)+ SSOT;Range 無 naked-cell 變體故 gate = resolvedMode==='disabled' */}
          {resolvedMode === 'disabled' && (
            <ItemSuffix className="pointer-events-none">
              <CalendarIcon size={iconSize} className="text-fg-disabled" aria-hidden />
            </ItemSuffix>
          )}
        </div>
        </TooltipTrigger>
        <TooltipContent>
          <span className="inline-flex items-center gap-2">{startIso ? startText : emptyDisplay}<ArrowRight size={ICON_SIZE.sm} className="shrink-0" aria-hidden />{endIso ? endText : emptyDisplay}</span>
        </TooltipContent>
        </Tooltip>
      )
    }

    return (
      <Popover open={open} onOpenChange={setOpen}>
        {/* 元件樹記號(rangeTree)掛在 Anchor 上:Slot 與外框自己的 handler 組合,不蓋掉 consumer 經 {...props} 傳的 */}
        <PopoverAnchor asChild ref={fieldFrameRef} {...fieldFocus.trigger} {...rangeTree.capture}>
          <div
            ref={ref}
            id={controlId}
            // 外框不收焦點:它是帶欄位名稱的群組,說明與錯誤接在真正收焦點的兩顆端點鈕上(下方 endDescribedBy)
            // (沒有名字時不多一個沒名字的群組,同 people-picker.tsx 的唯讀外框)
            role={props['aria-label'] || labelledBy ? 'group' : undefined}
            aria-labelledby={labelledBy}
            aria-invalid={error || undefined}
            data-field-mode="edit"
            data-error={error ? '' : undefined}
            className={cn(
              fieldWrapperStyles({ mode: 'edit', width: fieldWidthVariant(width), size, error }),
              // 外框本身就是點擊目標(下方 onMouseDown),點了會開面板 → 手形(hit-area-canonical.md 一-3);
              // 2026-09-27 前寫 `cursor-text`,但起訖是兩顆按鈕、不能打字,文字游標是錯的
              'cursor-pointer',
              // 作用端盒子的內縮量(見 RANGE_END_BOX 註解;欄位裡 Tag 的四邊等距)
              RANGE_END_INSET[size ?? 'md'],
              RANGE_ROW_CLASS,
              className,
            )}
            // 外框的內距與 1px 邊框底下沒有按鈕:指到那裡外框會亮(hover:border-border-hover),2026-09-27 前點下去
            // 什麼都不發生 = 「亮著卻點不到」(hit-area-canonical.md 一-1)。同家族 Select / Combobox / TimePicker /
            // PeoplePicker 的外框本身就是點擊目標(field-wrapper.tsx「點外框 = 點輸入處」註解),這裡補齊:
            // 點在外框裡、不是任何控件上 → 開離指標最近的那一段(起訖兩顆鈕中線為界)。規則與出處住 date-picker.spec.md「結構」段。
            // 點在兩端的全文提示、× 的提示上(畫在 body、照元件樹冒上來)不算點外框。
            // 用 mousedown + preventDefault 而非 click:click 之前焦點會先落到外框、再跳到按鈕,閃一下(同 field-wrapper.tsx 的理由)。
            onMouseDown={(e) => {
              if (e.button !== 0 || !pressLandedInDom(e)) return
              const target = e.target as HTMLElement
              if (target.closest('button, a, input, [role="button"]')) return
              const s = startBtnRef.current?.getBoundingClientRect()
              const en = endBtnRef.current?.getBoundingClientRect()
              const mid = s && en ? (s.right + en.left) / 2 : Number.POSITIVE_INFINITY
              const which = e.clientX <= mid ? 'start' : 'end'
              e.preventDefault()
              // 這是指標按著的那一下程式聚焦那一端 = 滑鼠點,不畫鍵盤焦點框(focus-canonical.md「什麼時候畫」第三個差異;BL-301:
              // 先用過鍵盤時 Chromium 把這次程式聚焦判成 :focus-visible)。那一顆已經聚焦時不會再有 focus 事件,所以先標再聚焦;
              // 沒聚焦的那一顆聚焦時由它自己的 pointerFocusGuard.onFocus 照「指標按著」再標一次,之後真的按鍵 / 失焦由同一支拿掉
              const endBtn = (which === 'start' ? startBtnRef : endBtnRef).current
              endBtn?.setAttribute(POINTER_FOCUS_ATTR, '')
              endBtn?.focus()
              openWithActive(which)
            }}
            {...props}
            style={{ '--range-arrow-blank': `${iconSize * RANGE_ARROW_BLANK}px`, '--range-suffix-blank': `${iconSize * RANGE_SUFFIX_BLANK}px`, ...fieldWidthStyle(width, props.style) } as React.CSSProperties}
            // 「自己的浮層開著」的記號(外框維持聚焦的樣子):外框自己掛、寫在 `{...props}` 之後(lib/composite-field-focus.ts 檔頭「誰掛記號」)
            {...fieldOpenProps(open)}
          >
            {/* 兩端截斷 tooltip:恆 wrap、未截斷 open={false} 靜默(truncated-text.spec.md
                always-wrap);TooltipTrigger asChild 只合併 handler / data-state 到 button,
                零多餘 DOM → wrapper flex 佈局不變。內層 span = 量測點(見 startTruncationRef 註解)。 */}
            <Tooltip open={startTooltipActive ? undefined : false}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  ref={startBtnRef}
                  onClick={() => openWithActive('start')}
                  // 指標按著時落下的焦點不畫框、真的按鍵才畫(外框空白處按下時程式聚焦這一顆,見上方外框 onMouseDown;BL-301)
                  onPointerDown={pointerFocusGuard.onPointerDown}
                  onFocus={pointerFocusGuard.onFocus}
                  onKeyDown={pointerFocusGuard.onKeyDown}
                  onBlur={pointerFocusGuard.onBlur}
                  data-active-end={open && activeEnd === 'start' ? 'true' : undefined}
                  aria-label={startAriaLabel}
                  aria-describedby={endDescribedBy}
                  aria-haspopup="dialog"
                  aria-expanded={open && activeEnd === 'start'}
                  data-range-end="start"
                  className={cn(
                    bareInputStyles,
                    // 作用端盒子(RANGE_END_BOX):Tag 內縮矩形、面板開著鋪淺藍底、鍵盤停在這一顆畫往內焦點框;字的位置不變
                    'flex items-center text-left cursor-pointer',
                    RANGE_END_HEIGHT[size ?? 'md'], RANGE_END_BOX, RANGE_END_BOX_PAD.start,
                    error ? 'data-[active-end=true]:bg-error-subtle' : 'data-[active-end=true]:bg-primary-subtle',
                    !startIso && 'text-fg-muted',
                  )}
                >
                  <span ref={startTruncationRef} className={RANGE_END_TEXT_CLASS}>{startText}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{startTooltipActive ? startText : null}</TooltipContent>
            </Tooltip>
            <ArrowRight size={iconSize} className="shrink-0 text-fg-muted" aria-hidden />
            <Tooltip open={endTooltipActive ? undefined : false}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  ref={endBtnRef}
                  onClick={() => openWithActive('end')}
                  // 同起始端那顆(BL-301)
                  onPointerDown={pointerFocusGuard.onPointerDown}
                  onFocus={pointerFocusGuard.onFocus}
                  onKeyDown={pointerFocusGuard.onKeyDown}
                  onBlur={pointerFocusGuard.onBlur}
                  data-active-end={open && activeEnd === 'end' ? 'true' : undefined}
                  aria-label={endAriaLabel}
                  aria-describedby={endDescribedBy}
                  aria-haspopup="dialog"
                  aria-expanded={open && activeEnd === 'end'}
                  data-range-end="end"
                  className={cn(
                    bareInputStyles,
                    // 作用端盒子:同起始端那顆(靠箭頭那側撐到箭頭 + 內縮、右側撐到右側圖示 − 內縮)
                    'flex items-center text-left cursor-pointer',
                    RANGE_END_HEIGHT[size ?? 'md'], RANGE_END_BOX, RANGE_END_BOX_PAD.end,
                    error ? 'data-[active-end=true]:bg-error-subtle' : 'data-[active-end=true]:bg-primary-subtle',
                    !endIso && 'text-fg-muted',
                  )}
                >
                  <span ref={endTruncationRef} className={RANGE_END_TEXT_CLASS}>{endText}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{endTooltipActive ? endText : null}</TooltipContent>
            </Tooltip>
            {showClear && (
              <FieldClearButton
                size={size ?? 'md'}
                label={labels.clearRange}
                focusOwner={() => startBtnRef.current}
                onClear={handleClearRange}
              />
            )}
            <ItemSuffix className="pointer-events-none">
              <CalendarIcon size={iconSize} className="text-fg-muted" aria-hidden />
            </ItemSuffix>
          </div>
        </PopoverAnchor>
        {/* 欄位類選單:日曆比欄位寬、欄位在容器右三分之一 → 右緣對齊欄位(lib/overlay-placement.ts;elevation.spec.md「擺放」第 2 條) */}
        <FieldMenuAlignScope>
        <PopoverContent
          id={popupId}
          {...fieldFocus.popup}
          className="w-auto p-0"
          align={OVERLAY_PREFERRED_PLACEMENT.fieldMenu.align}
          aria-label={labels.rangePanelLabel}
          onOpenAutoFocus={focusDayOnOpen}
          // 2026-07-05 D4 focus 回復(機制詳 startBtnRef 上方註解):Esc / 確定 / 選完自動關 → 回焦 active 端 button
          // (Anchor-only 時 Radix 內建的 triggerRef.focus() 恆 null no-op);
          // 點外面收起不搶。還法全 DS 一支(lib/overlay-focus-return.ts:沒有觸發點 + 非 modal;2026-09-30 前這裡自己記 hasInteractedOutside)
          // 關掉的那一下補量欄位的 blur(fieldFocus.popupClosed):排在還焦點之後(同單日版)
          onCloseAutoFocus={(e) => { returnFocusToOpener(e, (activeEnd === 'start' ? startBtnRef : endBtnRef).current, { noTrigger: true }); fieldFocus.popupClosed() }}
          // 開著時按在欄位裡(起訖兩顆鈕、外框空白處)= 換作用端,不是點外面:面板不關(date-picker.spec.md「Active-end 機制」
          // 「點 end input → activeEnd='end' + 開 popover」、「結構」點外框開最近的那一段)。Radix popover 1.3 起點外關閉延到 click 才判
          // (@radix-ui/react-dismissable-layer 1.2 `deferPointerDownOutside`):鈕的 onClick 先換作用端(面板本來就開著),接著延後的
          // 「點外面」把面板關掉 = 換端變成關面板(0.1.0-beta.161 CI layout-body-edges 儀器失效;1.1.15 按下當下先關、click 再開回來,
          // 結果是開著)。清除鈕(×)也不是點外面(2026-12-09 dptype):清完由它自己收起(handleClearRange),修前是這裡放行、讓 Radix 當成點外面關;
          // 它隨清空卸載、DOM 上找不到,所以另以元件樹認(rangeTree)。
          onPointerDownOutside={(e) => {
            const original = e.detail.originalEvent
            const target = original.target
            const frame = startBtnRef.current?.closest('[data-field-mode]')
            if (rangeTree.owns(original) || (target instanceof Element && frame?.contains(target))) e.preventDefault()
          }}
        >
          {/* a11y(2026-07-14 dim-10 修):accessible name 收斂到外層 PopoverContent(Radix 自帶
              role="dialog")— 原內層第二個 role="dialog" 移除,避免 nested dialog 且外層 dialog 無名。
              2026-05-06 v9.1 M25 chain — 同 single DatePicker 修法,viewport 壓縮 calendar 內滾 + footer 永遠 in-view */}
          <div className="flex flex-col flex-1 min-h-0">
            <ScrollArea className="flex-1 min-h-0">
            <CalendarTimeContainer
              showTime={showTime}
              showSeconds={showSeconds}
              panelFormat={timePanelFormat}
              calendar={
                <DateGrid
                  // 月份標題與星期列的字跟本元件的語系(同單日那一支)
                  locale={locale}
                  weekStartsOn={resolvedWeekStartsOn}
                  // mode='single' + manual modifiers(canonical 2026-05-02 v3):
                  // 不用 RDP 內建 mode='range'(它的 click 配對邏輯跟我們的 activeEnd 衝突,
                  // 造成「點一次沒反應 / 要點兩次」bug)。改自管 modifiers 控視覺。
                  // showTime Range:rangeModifiers 為空(不顯示 range track)
                  mode="single"
                  selected={activeDate}
                  // 再選作用端已選的那天 = 選這一天並照常前進 / 關閉(BL-041,同單日:lib 送 undefined 時改用 triggerDate)
                  onSelect={(selectedDate, triggerDate) => {
                    const date = selectedDate ?? triggerDate
                    if (isDayDisabled(date)) return  // 防護:disable 邏輯內 click 已被 RDP 擋,但雙保險
                    const nextIso = showTime
                      ? combineDateAndTime(date, activeTime)
                      : dateToIso(date)
                    const nextDraft: [string | null, string | null] = activeEnd === 'start'
                      ? [nextIso, panelRange[1]]
                      : [panelRange[0], nextIso]
                    commitRange(nextDraft)
                    // Auto-advance / close logic:
                    if (!showTime) {
                      // date-only Range:選完 start 自動切 end;兩端皆填 + 不需確認 → 關閉
                      if (activeEnd === 'start') {
                        setActiveEnd('end')
                        if (!needConfirm && nextDraft[0] && nextDraft[1]) setOpen(false)
                      } else if (!needConfirm && nextDraft[0] && nextDraft[1]) {
                        setOpen(false)
                      }
                    }
                    // showTime Range:不 auto-advance,讓 user 編 time 後手動按確定 commit
                    // (確定 button 切 activeEnd)
                  }}
                  // showTime Range:不渲 range track(整個 popup 等同 single
                  // DateTimePicker,沒 range 視覺概念);date-only Range 才顯示。
                  // 停留預覽框不分 showTime(user 2026-09-23 答 Q7:用同一套規則)。
                  modifiers={{ ...(showTime ? {} : rangeModifiers), ...previewModifiers }}
                  modifiersClassNames={{
                    // ── Range visual canonical(2026-05-03 v8 stadium pattern)──
                    // v5 修「白色破圖」用 pseudo 蓋全 cell 矩形,但新副作用:button 圓比矩形小,
                    // 4 corner triangle 區域 grey 凸出圓外(user 2026-05-03 抓到「凸出去」)。
                    // v8:
                    // rangeStart pseudo 加 `rounded-l-full` → pseudo 變「左半圓 + 右矩形」stadium
                    // 左半圓 EXACTLY OVERLAY button 圓的左半弧(同 center 同 radius 14)→ 無縫
                    // 右側矩形 bridge 2px to middle → 跟 middle pseudo 連續
                    // Cell 的 top-left + bottom-left corner triangle:pseudo 不蓋 + button 不蓋 →
                    // popover white 顯露(乾淨 breathing)
                    rangeStart: cn(
                      // 2026-08-11 修偏移:「!bg-primary」 連 hover 也壓死 → 端點 hover 零回饋,違反
                      // date-grid.spec.md「選中日 hover 底色升階」(端點可再點
                      // 重選範圍 = 可取消家族,依 user 原則該有回饋)。補顯式 hover 升階(同 !important,
                      // hover 變體更特定故 hover 時勝出;不畫滑過的圈照舊,date-grid.spec.md「組合狀態(state stacking order)」)。
                      '[&>button]:!bg-primary [&>button]:hover:!bg-primary-hover [&>button]:!text-on-emphasis day-no-hover-ring',
                      // 藍底上的鍵盤焦點 = 1px 白線退 3px(同 DateGrid selected;端點不掛 RDP selected,要自己帶)
                      EMPHASIS_FOCUS_RING_CLASSNAME,
                      // track 的 stadium class 只住在 DateGrid(2026-09-23 收斂;先前這裡各抄一份 = 假 SSOT)
                      RANGE_TRACK_CLASSNAMES.start,
                    ),
                    rangeEnd: cn(
                      // 2026-08-11:同 rangeStart — 補 hover 升階(date-grid.spec.md「組合狀態(state stacking order)」),鏡像。
                      '[&>button]:!bg-primary [&>button]:hover:!bg-primary-hover [&>button]:!text-on-emphasis day-no-hover-ring',
                      EMPHASIS_FOCUS_RING_CLASSNAME,
                      RANGE_TRACK_CLASSNAMES.end,
                    ),
                    rangeMiddle: cn(
                      RANGE_TRACK_CLASSNAMES.middle,
                      // 2026-09-23 拿掉 「!text-foreground」:它是 2026-04-21 為了壓過 RDP range 模式中段自帶的 selected 白字而加,
                      // 2026-05-03 改成 mode="single" 自管區間時原封抄來 —— 這條路徑的中段不掛 selected,!important 沒有任務,
                      // 卻讓鄰月淡字永遠輸給它(全 repo 從沒定義過 outside × range;兩月時鄰月現已不渲染)。字色回到 day_button 預設。
                      '[&>button]:!bg-transparent',
                    ),
                    // ── 停留預覽框(2026-09-23 user 拍板)── 四種格由 range-preview.ts 算出,畫法住在 DateGrid
                    previewArmed: RANGE_PREVIEW_ARMED_CLASSNAME,
                    previewSingle: RANGE_PREVIEW_CLASSNAMES.single,
                    previewStart: RANGE_PREVIEW_CLASSNAMES.start,
                    previewMiddle: RANGE_PREVIEW_CLASSNAMES.middle,
                    previewEnd: RANGE_PREVIEW_CLASSNAMES.end,
                  }}
                  // 停留來源:滑鼠與看得見的鍵盤焦點,最後一個輸入贏;各自只清自己設的(理由見上方 previewAnchor 註解)
                  onDayMouseEnter={(day) => setPreviewAnchor({ day, source: 'pointer' })}
                  onDayMouseLeave={() => setPreviewAnchor((prev) => {
                    if (prev?.source !== 'pointer') return prev
                    return keyboardDayRef.current ? { day: keyboardDayRef.current, source: 'keyboard' } : null
                  })}
                  onDayFocus={(day, _modifiers, event) => {
                    if (!event.currentTarget.matches(':focus-visible')) return
                    keyboardDayRef.current = day
                    setPreviewAnchor({ day, source: 'keyboard' })
                  }}
                  onDayBlur={() => {
                    keyboardDayRef.current = null
                    setPreviewAnchor((prev) => (prev?.source === 'keyboard' ? null : prev))
                  }}
                  // Cell disable:防 user 點下違反順序的日期 + 產品給的不可選日期(C33)
                  disabled={isDayDisabled}
                  // showTime → 1 cal;date-only → 2 cal
                  numberOfMonths={showTime ? 1 : 2}
                  defaultMonth={activeDate ?? panelStartDate ?? panelEndDate ?? undefined}
                />
              }
              timePanel={
                <TimePickerSidePanel
                  value={activeTime}
                  onChange={(time) => {
                    if (!activeDate && isDayDisabled(new Date())) { setPendingTime(time); return }
                    setActive(combineDateAndTime(activeDate ?? new Date(), time))
                  }}
                  showSeconds={showSeconds}
                  minuteStep={minuteStep}
                  secondStep={secondStep}
                  panelFormat={timePanelFormat}
                />
              }
            />
            </ScrollArea>
            {(showTime || needConfirm) && (
            // Footer 消費 SurfaceFooter SSOT(border-t + py-tight);左右內距覆寫成跟單日 footer 同一個運算式(下一行 className),
            // 理由見單日 DatePicker 的 footer 註解(date-picker.spec.md 底部 footer 那條、overlay-surface.spec.md「要對齊誰」)。
            // showTime Range 無「此刻」→ 只有 確定 走 justify-end。
            // date-only Range needConfirm:左 今天(mr-auto)+ 右 確定。
            <SurfaceFooter className="px-[var(--item-px,var(--field-px))]">
              {!showTime && (
                // 今天不可選時停用,同單日那一顆;區間的「不可選」與日期格同一支判斷(順序不合也算,否則寫出起晚於迄)
                <NowButton unavailable={isDayDisabled(new Date())} label={labels.today} reason={labels.nowDisabledReason} onNow={handleNow} />
              )}
              <Button
                variant="primary"
                size="sm"
                // 不需確認時只收起面板,同單日那一顆
                onClick={needConfirm ? handleConfirm : () => setOpen(false)}
                // showTime Range serial flow:start mode 只需 start filled;end mode 兩端皆 filled
                disabled={needConfirm && (
                  showTime
                    ? (activeEnd === 'start' ? !draft[0] : !draft[0] || !draft[1])
                    : !draft[0] || !draft[1]
                )}
              >
                {labels.confirm}
              </Button>
            </SurfaceFooter>
          )}
          </div>
        </PopoverContent>
        </FieldMenuAlignScope>
      </Popover>
    )
  },
)
DatePickerRange.displayName = 'DatePickerRange'

// Attach Range as namespace:consumer 用 <DatePicker.Range ...>
// 走 Object.assign 確保 TS 型別帶上 Range 屬性,而非只做 runtime 附掛
// 標「沒有副作用」:只用單日的入口(下面 SingleDatePicker)打包時才丟得掉整支區間選擇器
const DatePickerWithRange = /* @__PURE__ */ Object.assign(DatePicker, { Range: DatePickerRange })
/** @internal 只選單日的 DS 元件(DataTable 的日期欄、Calendar 的活動內容)用:跟 `DatePicker` 是同一支元件,只是不從這個名字帶到 `.Range`(BL-1365)。 */
export const SingleDatePicker = DatePicker

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const datePickerMeta = {
  component: 'DatePicker',
  family: 4,
  variants: {

  },
  sizes: {

  },
  // 'selected' = range 帶持續選中(before:bg-neutral-selected,本檔自有);'active' 移除 — 全檔無按壓
  // 視覺(data-active-end 是定位 attr 非按壓 token;2026-07-07 詞彙統一 DS-wide 交叉掃補修)。
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-neutral-selected'],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: [],
  },
} as const

export {
  DatePickerWithRange as DatePicker,
  DatePickerRange,
  formatDate,
}
