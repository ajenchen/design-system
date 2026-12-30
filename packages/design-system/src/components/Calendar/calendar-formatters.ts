// @internal — Calendar 的日期 / 時間格式化器(Intl.DateTimeFormat 依 locale 各 memo 一次)與區間字;BL-018 由 calendar.tsx 拆出,內容逐字搬移;不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 Calendar 資料夾裡的檔用。
// 詳情開始 / 結束兩欄的日期段 = DatePicker 的預設日期寫法(兩位數月日);月格時間的預設 = DS 日期元件共用的時間寫法(12 / 24 跟語系)——
// 同一份常數,不在 Calendar 另寫一份(DATE-TIME(定)2026-11-26;calendar.spec.md「資料語意」時間顯示、「事件詳情浮層」開始 / 結束兩欄)
import * as React from 'react'
import { isSameDay, subMilliseconds } from 'date-fns'
import { DATE_RANGE_DEFAULT_DATE_OPTIONS, DEFAULT_TIME_FORMAT_OPTIONS, formatRangeWithDateSegment, formatWithDateSegment, matchRangeDayPeriods, rangeConnectorSpan, type DateRangePart } from '@/design-system/components/DatePicker/range-format'
import type { DateFormatOptions } from '@/design-system/components/DatePicker/date-picker'

/**
 * 事件開始時間的預設格式 = DS 日期元件共用的時間寫法(DatePicker/range-format.ts;12 / 24 跟語系,DATE-TIME(定)2026-11-26;
 * calendar.spec.md「資料語意」時間顯示;zh-TW「上午10:00」)。`eventTimeFormat` 傳了就整份取代。
 */
const DEFAULT_EVENT_TIME_FORMAT: Readonly<Intl.DateTimeFormatOptions> = DEFAULT_TIME_FORMAT_OPTIONS

/**
 * `eventDateFormat.formatOptions` 的日期段:只留日期欄位(年 / 月 / 日 / 星期 / 紀元,或 `dateStyle`)【AI 推導】——
 * 時間段一律照 `eventTimeFormat`(產品給 DatePicker 的 formatOptions 常帶時分,原樣傳進來也不會讓全天事件多出 00:00),
 * 時區欄位不收(格子、「今天」與時間字一律瀏覽器時區,calendar.spec.md「資料語意」時區)。寫了 `dateStyle` 只留它(Intl 不准與年月日混寫)。
 */
const DATE_SEGMENT_FIELDS = ['era', 'year', 'month', 'day', 'weekday'] as const
function pickDateSegment(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  if (options.dateStyle) return { dateStyle: options.dateStyle }
  const picked: Intl.DateTimeFormatOptions = {}
  for (const field of DATE_SEGMENT_FIELDS) if (options[field] !== undefined) Object.assign(picked, { [field]: options[field] })
  return picked
}

/**
 * 區間字(週 / 議程標題、時間格方塊與議程的時間區間;calendar-views.spec.md「工具列」標題、「事件方塊」內容、「議程」事件列):
 * `Intl.DateTimeFormat#formatRangeToParts` 是 ES2021,本套件 tsconfig 的 lib 是 ES2020 —— 型別上沒有它、執行環境也另外判斷(同 DatePicker/range-format.ts
 * 的 RangeCapableFormatter 寫法);沒有時寫兩端。上下午的字跟單一時刻同一個(短事件「下午11:00」、一小時的「下午9:00至10:00」;`matchRangeDayPeriods`)。
 */
export function formatRangeText(formatter: Intl.DateTimeFormat, start: Date, end: Date, dateFormat?: (date: Date) => string): string {
  // 給了日期段寫法(`eventDateFormat.format`,BL-095):日期段換成它寫的字,其餘照 Intl(formatter 的選項已先經 dateSegmentSlotOptions);退路同下方兩端各寫一次
  if (dateFormat) return formatRangeWithDateSegment(formatter, start, end, dateFormat) ?? `${formatWithDateSegment(formatter, start, dateFormat)} – ${formatWithDateSegment(formatter, end, dateFormat)}`
  const capable = formatter as Intl.DateTimeFormat & { formatRangeToParts?: (startDate: Date, endDate: Date) => DateRangePart[] }
  if (typeof capable.formatRangeToParts !== 'function') return `${formatter.format(start)} – ${formatter.format(end)}`
  return matchRangeDayPeriods(capable.formatRangeToParts(start, end), formatter, start, end).map((part) => part.value).join('')
}

/**
 * @internal 事件的時間區間字:formatRange + eventTimeFormat;零長度只寫一個時刻。
 * 算過的記住:區間字是整個週檢視最花時間的一項,量完欄寬重畫、每分鐘更新現在線時,問的都是同一批起訖。換了 `formatter`(語系、時制)要另外拿一支。
 */
export function timeRangeTextOf(formatter: Intl.DateTimeFormat): (start: Date, end: Date) => string {
  const known = new Map<string, string>()
  return (start, end) => {
    const key = `${start.getTime()}|${end.getTime()}`
    const text = known.get(key) ?? (end.getTime() === start.getTime() ? formatter.format(start) : formatRangeText(formatter, start, end))
    known.set(key, text)
    return text
  }
}

/**
 * @internal 時間格方塊第二行、「+N」名稱裡的時段:一律只寫時刻(「下午10:00至上午1:00」),跟同一天的同一種寫法 —— 起訖不在同一天時
 * 直接 formatRange 會兩端都寫完整日期,一欄放不下,幾點結束就看不到;哪一天看那一欄,完整日期在讀屏名稱裡(calendar-views.spec.md「過夜事件」)。
 * 過夜的一定不滿 24 小時,結束的時刻比開始早:把兩個時刻放在同一天、由早到晚交給 Intl 排,再把兩端對調 —— 兩端的字、連接字與外圍的字都是這個語系自己的
 * (ja「22時00分～1時00分」、de「22:00–01:00 Uhr」)。Intl 只寫一次上下午(兩端同為下午)時不對調,兩端各寫一次。`eventTimeFormat` 自己帶日期欄位時照原樣。
 */
export function timeOnlyRangeTextOf(formatter: Intl.DateTimeFormat, rangeText: (start: Date, end: Date) => string): (start: Date, end: Date) => string {
  const capable = formatter as Intl.DateTimeFormat & { formatRangeToParts?: (startDate: Date, endDate: Date) => DateRangePart[] }
  const hasDate = formatter.formatToParts(new Date(2026, 0, 1)).some((part) => /^(?:era|year|relatedYear|yearName|month|day|weekday)$/.test(part.type))
  const partsOf = (from: Date, to: Date) => (typeof capable.formatRangeToParts === 'function' ? matchRangeDayPeriods(capable.formatRangeToParts(from, to), formatter, from, to) : [])
  // 兩端時刻一樣(「+N」整天那一格 0:00–24:00)時 Intl 只寫一個時刻、沒有連接字,借上午到下午那一段的
  const joiner = rangeConnectorSpan(partsOf(new Date(2026, 0, 1, 9), new Date(2026, 0, 1, 15)))?.text ?? ' – '
  const clockOf = (date: Date) => new Date(2026, 0, 1, date.getHours(), date.getMinutes(), date.getSeconds())
  return (start, end) => {
    if (isSameDay(start, end) || hasDate) return rangeText(start, end)
    const early = clockOf(end), late = clockOf(start)
    const parts = partsOf(early, late)
    const connector = rangeConnectorSpan(parts)
    if (!connector || parts.some((part) => part.type === 'dayPeriod' && part.source === 'shared')) return `${formatter.format(start)}${connector?.text ?? joiner}${formatter.format(end)}`
    const textOf = (from: number, to?: number) => parts.slice(from, to).map((part) => part.value).join('')
    const first = parts.findIndex((part) => part.source === 'startRange')
    const last = parts.reduce((found, part, index) => (part.source === 'endRange' ? index : found), 0)
    return textOf(0, first) + textOf(connector.to, last + 1) + connector.text + textOf(first, connector.from + 1) + textOf(last + 1)
  }
}

/**
 * @internal 議程第二行的時間:同一天結束(含剛好 24:00)寫兩個時刻;跨過午夜的,結束那一端帶月日(「22:00 – 1月3日 02:00」)——
 * 直接 formatRange 會把兩端都寫成含年份的完整日期,這一列的日期左欄已經有了【AI 推導】。
 */
export function agendaTimeTextOf(locale: string, time: Intl.DateTimeFormat, timeOptions: Intl.DateTimeFormatOptions, rangeText: (start: Date, end: Date) => string): (start: Date, end: Date) => string {
  const usesStyle = 'timeStyle' in timeOptions || 'dateStyle' in timeOptions
  const monthDay = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', ...(usesStyle ? {} : timeOptions) })
  return (start, end) => {
    if (isSameDay(start, end)) return rangeText(start, end)
    const endText = isSameDay(start, subMilliseconds(end, 1)) ? time.format(end) : usesStyle ? `${monthDay.format(end)} ${time.format(end)}` : monthDay.format(end)
    return `${time.format(start)} – ${endText}`
  }
}

/** @internal 起訖日期(畫出來的第一天 – 最後一天);同一天就寫一個 */
export function dayRangeText(formatter: Intl.DateTimeFormat, { firstDay, lastDay }: { firstDay: Date; lastDay: Date }): string {
  const first = formatter.format(firstDay), last = formatter.format(lastDay)
  return first === last ? first : `${first} – ${last}`
}

/**
 * Calendar 本體的格式化器(依 locale / eventTimeFormat / eventDateFormat 各 memo 一次;Calendar 本體呼叫一次)。
 * `eventTimeFormatKey` = eventTimeFormat 的內容(JSON),時間格的刻度也拿它當相依。
 */
export function useCalendarFormatters({
  locale,
  eventTimeFormat,
  eventDateFormat,
}: {
  locale: string
  eventTimeFormat: Intl.DateTimeFormatOptions | undefined
  eventDateFormat: DateFormatOptions | undefined
}) {
  // Intl.DateTimeFormat 的建構子貴:每個格式依 locale 各 memo 一次,render 時只呼叫 .format()(cheap)。
  // 2026-11-25 前星期名在 map 裡每一天 new 一個(稽核 D19-j),這裡的註解卻寫「已 memo」—— 已改成真的 memo。
  // 星期:看得見的字用 short(zh-TW「週日」),讀屏名稱用 long(「星期日」,calendar.spec.md「A11y 預設」columnheader 名稱用完整星期名);
  // narrow(「日」)給窄寬度(calendar.spec.md「窄寬度」)。1 號:{ month: 'short', day: 'numeric' }(zh-TW「7月1日」,Q15(定))。
  // 日期停靠點的讀屏名稱:{ dateStyle: 'full' }(zh-TW「2026年7月15日 星期三」,calendar.spec.md「A11y 預設」)。
  const formatters = React.useMemo(
    () => ({
      monthTitle: new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }),
      yearTitle: new Intl.DateTimeFormat(locale, { year: 'numeric' }),
      monthName: new Intl.DateTimeFormat(locale, { month: 'long' }),
      weekdayShort: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      weekdayLong: new Intl.DateTimeFormat(locale, { weekday: 'long' }),
      weekdayNarrow: new Intl.DateTimeFormat(locale, { weekday: 'narrow' }),
      monthDay: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }),
      fullDate: new Intl.DateTimeFormat(locale, { dateStyle: 'full' }),
      // 「+N」清單的標題(calendar.spec.md「「+N」清單浮層」外殼【AI 推導】;zh-TW「7月15日 週三」,月日與星期之間有沒有空白隨 ICU 版本變)
      listTitle: new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', weekday: 'short' }),
      // 日檢視的工具列標題 = 年月日、不寫星期(zh-TW「2026年7月15日」;calendar-views.spec.md「工具列」標題【TITLE-MONTH(定)】)。
      // 週 / 議程的標題用上面的 monthTitle(同月 = 一個月份;跨月 = 月份區間,字樣與單一月份標題一致:calendar-layout.ts calendarMonthRangeText;
      // 寫哪一種:calendarPeriodTitle)
      dayTitle: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }),
    }),
    [locale],
  )
  // 事件的時間與日期(calendar.spec.md「資料語意」時間顯示、「A11y 預設」事件列名稱):同上,依 locale 與 eventTimeFormat 各 memo 一次。
  // eventTimeFormat 常是 consumer 每次 render 新寫的物件字面值 → 以內容(JSON)當相依,內容沒變就不重建 formatter。
  const eventTimeFormatKey = JSON.stringify(eventTimeFormat ?? DEFAULT_EVENT_TIME_FORMAT)
  const eventFormatters = React.useMemo(
    () => ({
      time: new Intl.DateTimeFormat(locale, JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions),
      // 長條讀屏名稱的起訖日期(zh-TW「7月20日」);不用 formatRange:zh-TW 的區間會換成「7/20至7/22」數字樣式、與單日「7月3日」不一致(Node 24 實測)
      date: new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' }),
    }),
    [locale, eventTimeFormatKey],
  )
  // 詳情開始 / 結束兩欄的寫法(DatePicker `formatOptions`;平常與編輯中同一份。2026-12-08 BL-353 前是一個 DatePicker.Range 經 `formatRange` 同一天合併【TIMEFIELD(定),已被起訖拆兩欄取代】):
  //   日期段 = DatePicker 的預設日期寫法(DATE_RANGE_DEFAULT_DATE_OPTIONS,兩位數月日;ICU 在區間丟掉的零由 range-format.ts 補回);
  //   時間段 = 月格同一份 eventTimeFormat(預設 zh-TW「上午10:00」)—— 同一個畫面只有一種寫法(月格、詳情平常、詳情編輯中)。
  //   DATE-TIME(定)2026-11-26:日期一律補零、時間 12 / 24 跟語系(eventTimeFormat 是本元件的覆寫參數)。
  //   eventTimeFormat 用 timeStyle 時不能和年月日欄位混寫(Intl 規定)→ 日期段改 dateStyle short(語系自己的數字日期,不保證補零),
  //   同一套「consumer 寫了就照它」。
  //   日期段可由 eventDateFormat 換(2026-11-29 BL-069,產品回報:英文介面要 2026/11/30;calendar.spec.md「事件詳情浮層」開始 / 結束兩欄):
  //   formatOptions 只取日期欄位(pickDateSegment)、取代 DatePicker 預設;locale 管整串字(一個 Intl 格式化器排日期與時間,formatRange 才能合併同一天)。
  //   反過來的衝突同一條處理【AI 推導】:日期段寫 dateStyle、時間段寫欄位 → 時間段改 timeStyle short(保留 hour12 / hourCycle,Intl 准兩者並用)。
  //   沒傳 eventDateFormat 時三條路徑與 2026-11-29 前逐字相同(dateOptions = DATE_RANGE_DEFAULT_DATE_OPTIONS、語系 = locale)。
  const eventDateFormatKey = JSON.stringify(eventDateFormat?.formatOptions ?? null)
  const detailLocale = eventDateFormat?.locale ?? locale
  const detailReadFormat = React.useMemo(() => {
    const timeFormat = JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions
    const custom = JSON.parse(eventDateFormatKey) as Intl.DateTimeFormatOptions | null
    // 沒寫任何日期欄位(例:只傳了時分)= 日期段照 DatePicker 預設,不讓 Intl 退回它自己的預設寫法
    const picked = custom ? pickDateSegment(custom) : null
    const dateOptions: Intl.DateTimeFormatOptions = picked && Object.keys(picked).length > 0 ? picked : { ...DATE_RANGE_DEFAULT_DATE_OPTIONS }
    const usesStyle = 'timeStyle' in timeFormat || 'dateStyle' in timeFormat
    const dateStyle = dateOptions.dateStyle
    const timed: Intl.DateTimeFormatOptions = usesStyle
      ? { dateStyle: dateStyle ?? 'short', ...timeFormat }
      : dateStyle
        ? { dateStyle, timeStyle: 'short', ...(timeFormat.hour12 !== undefined && { hour12: timeFormat.hour12 }), ...(timeFormat.hourCycle !== undefined && { hourCycle: timeFormat.hourCycle }) }
        : { ...dateOptions, ...timeFormat }
    return { timed, allDay: dateOptions }
  }, [eventTimeFormatKey, eventDateFormatKey])

  return { formatters, eventTimeFormatKey, eventFormatters, detailLocale, detailReadFormat }
}
