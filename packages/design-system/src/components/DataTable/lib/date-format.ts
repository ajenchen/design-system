// @internal — 日期欄「怎麼寫」只在這裡組:格子的檢視、編輯共用 dateCellFormat(data-table.spec.md「含時間的日期格」)。
import { DATE_RANGE_DEFAULT_DATE_OPTIONS } from '@/design-system/components/DatePicker/range-format'

const DATE_FIELDS = ['dateStyle', 'weekday', 'era', 'year', 'month', 'day'] as const

/** 含時間的欄只寫了時、分 → 補上預設的日期;`timeStyle` 不能跟年月日混用(Intl 會丟錯),補 `dateStyle` */
function withDate(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  if (DATE_FIELDS.some((field) => options[field])) return options
  return options.timeStyle ? { dateStyle: 'short', ...options } : { ...DATE_RANGE_DEFAULT_DATE_OPTIONS, ...options }
}

/** 日期格交給 DatePicker 的寫法;檢視與編輯同一份 */
export function dateCellFormat(meta?: { includeTime?: boolean; formatOptions?: Intl.DateTimeFormatOptions; locale?: string }) {
  const showTime = meta?.includeTime === true
  const formatOptions = meta?.formatOptions
  return { showTime, formatOptions: showTime && formatOptions ? withDate(formatOptions) : formatOptions, locale: meta?.locale }
}
