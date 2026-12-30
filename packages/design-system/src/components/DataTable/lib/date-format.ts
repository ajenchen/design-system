// @internal — 日期欄「怎麼寫」只在這裡組:格子的檢視、編輯共用 dateCellFormat(data-table.spec.md「含時間的日期格」),
// 篩選面板的值用 dateFilterFormat(filter-operators.spec.md「值的日期寫法」)。
import { DATE_RANGE_DEFAULT_DATE_OPTIONS, TIME_FIELDS } from '@/design-system/components/DatePicker/range-format'

const DATE_FIELDS = ['dateStyle', 'weekday', 'era', 'year', 'month', 'day'] as const

const hasDate = (options: Intl.DateTimeFormatOptions) => DATE_FIELDS.some((field) => options[field])

const withoutTime = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions =>
  Object.fromEntries(Object.entries(options).filter(([field]) => !(TIME_FIELDS as readonly string[]).includes(field)))

/** 值(篩選的「介於」是兩個)只有日期、沒有時間部分;空的不算 */
const isDateOnly = (value: unknown) => {
  const texts = [value].flat().filter(Boolean)
  return texts.length > 0 && texts.every((text) => typeof text === 'string' && !text.includes(':'))
}

/**
 * 含時間的欄只寫了時、分 → 補上預設的日期;`timeStyle` 不能跟年月日混用(Intl 會丟錯),補 `dateStyle`。
 * 值只有日期 → 時、分拿掉,只寫日期(不寫成 00:00);`hour12` 留著,展開的時間面板照樣是 24 小時制。
 */
function withDate(options: Intl.DateTimeFormatOptions, value: unknown): Intl.DateTimeFormatOptions {
  if (isDateOnly(value)) {
    const dateOnly = withoutTime(options)
    return hasDate(dateOnly) ? dateOnly : { ...DATE_RANGE_DEFAULT_DATE_OPTIONS, ...dateOnly }
  }
  if (hasDate(options)) return options
  return options.timeStyle ? { dateStyle: 'short', ...options } : { ...DATE_RANGE_DEFAULT_DATE_OPTIONS, ...options }
}

type DateFormatMeta = { includeTime?: boolean; formatOptions?: Intl.DateTimeFormatOptions; locale?: string }

/** 日期格交給 DatePicker 的寫法;檢視與編輯同一份 */
export function dateCellFormat(meta: DateFormatMeta | undefined, value: unknown) {
  const showTime = meta?.includeTime === true
  const formatOptions = meta?.formatOptions
  return { showTime, formatOptions: showTime && formatOptions ? withDate(formatOptions, value) : formatOptions, locale: meta?.locale }
}

/** 篩選值交給 DatePicker 的寫法:跟格子同一份;只比日期的欄拿掉時、分(選的是整天,寫出來會是「上午12:00」) */
export function dateFilterFormat(meta: DateFormatMeta | undefined, value: unknown) {
  const format = dateCellFormat(meta, value)
  if (format.showTime || !format.formatOptions) return format
  const dateOnly = withoutTime(format.formatOptions)
  return { ...format, formatOptions: hasDate(dateOnly) ? dateOnly : undefined }
}
