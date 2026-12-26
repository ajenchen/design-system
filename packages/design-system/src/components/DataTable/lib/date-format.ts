// @internal — 日期欄「怎麼寫」只在這裡組:格子的檢視、編輯共用 dateCellFormat(data-table.spec.md「含時間的日期格」),
// 篩選面板的值用 dateFilterFormat(filter-operators.spec.md「值的日期寫法」)。
import { DATE_RANGE_DEFAULT_DATE_OPTIONS, TIME_FIELDS } from '@/design-system/components/DatePicker/range-format'

const DATE_FIELDS = ['dateStyle', 'weekday', 'era', 'year', 'month', 'day'] as const

const hasDate = (options: Intl.DateTimeFormatOptions) => DATE_FIELDS.some((field) => options[field])

/** 含時間的欄只寫了時、分 → 補上預設的日期;`timeStyle` 不能跟年月日混用(Intl 會丟錯),補 `dateStyle` */
function withDate(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  if (hasDate(options)) return options
  return options.timeStyle ? { dateStyle: 'short', ...options } : { ...DATE_RANGE_DEFAULT_DATE_OPTIONS, ...options }
}

type DateFormatMeta = { includeTime?: boolean; formatOptions?: Intl.DateTimeFormatOptions; locale?: string }

/** 日期格交給 DatePicker 的寫法;檢視與編輯同一份 */
export function dateCellFormat(meta?: DateFormatMeta) {
  const showTime = meta?.includeTime === true
  const formatOptions = meta?.formatOptions
  return { showTime, formatOptions: showTime && formatOptions ? withDate(formatOptions) : formatOptions, locale: meta?.locale }
}

/** 篩選值交給 DatePicker 的寫法:跟格子同一份;只比日期的欄拿掉時、分(選的是整天,寫出來會是「上午12:00」) */
export function dateFilterFormat(meta?: DateFormatMeta) {
  const format = dateCellFormat(meta)
  if (format.showTime || !format.formatOptions) return format
  const dateOnly: Intl.DateTimeFormatOptions = Object.fromEntries(Object.entries(format.formatOptions).filter(([field]) => !(TIME_FIELDS as readonly string[]).includes(field)))
  return { ...format, formatOptions: hasDate(dateOnly) ? dateOnly : undefined }
}
