/**
 * @internal — DatePicker 的日期時間文字:Range 檢視模式 `formatRange` 的合併判定、帶時間時的預設寫法、打字解析認上下午 —— 純函式,
 * 供判定表逐格驗(scripts/tests/test-date-range-format.mjs)。不進 barrel / subpath(元件資料夾的 index 只轉出口 .tsx;consumer 用不到它,
 * 只有 DatePicker、TimePicker、Calendar 內部與測試消費)。
 *
 * ── 消費的 SSOT ──
 * - spec: date-picker.spec.md「區間檢視合併(formatRange)」(規則、判定表、世界級出處)、「格式化」;time-picker.spec.md「顯示格式化」;
 *   calendar.spec.md「資料語意」時間顯示
 * - 標準: ECMA-402 `Intl.DateTimeFormat.prototype.formatRange`(§11.5.8 PartitionDateTimeRangePattern:從 Era 往下逐欄比起訖,格式沒顯示的
 *   較粗欄位也比,比到沒有區間樣式的欄位才停;比過的欄位全部相同才只輸出一個值,否則以第一個(最大的)不同欄位選區間樣式,共用的欄位只寫一次。
 *   例:只寫時分的格式比 7/15 10:00 與 7/16 10:00,顯示的欄位一樣,但「日」不同 → 不合併)—— 合併規則全交給它,本檔不自己判斷「同一天」。
 *   「起訖在輸出精度下相同 → 只輸出一個值」是 MDN 的白話說法,不是規格原文。本檔呼叫的是同一段區間拆成一段一段的 `formatRangeToParts`
 * - 日期與時間的預設寫法: user 2026-11-26 決策卡 DATE-TIME(定)—— 點選「時間跟語系(12 / 24)、日期一律補零,兩者都能單獨覆寫」,
 *   同卡留言「補零這件事應該可以不用給覆寫？一律都補零？」(問句;協調者依此回覆「日期一律補零、不另給補零開關」)。
 *   日期 = 數字年月日、兩位數月日(`DATE_RANGE_DEFAULT_DATE_OPTIONS`);時間 = 時(不補)+ 兩位數分,12 / 24 小時不指定、交給語系
 *   (`DEFAULT_TIME_FORMAT_OPTIONS`;CLDR timeData:TW、US 12 小時,GB 24 小時;MDN hour12「the default is locale dependent」
 *   https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat)。
 *   覆寫用既有參數:DatePicker / TimePicker 的 `formatOptions`、Calendar 的 `eventTimeFormat`(寫了時間欄位就照它)。
 *   ICU 在區間裡會把要求兩位數的月日寫成一位數(zh-TW「2026/7/15至2026/7/17」),本檔照請求的 `'2-digit'` 把那幾段補回零再接起來
 *   (`padRangeDateParts`),不改其他字
 * - 下拉時間面板的 12 / 24 小時: user 2026-11-26 第三輪決策卡 TIME-12H-PANEL(定)—— 點選「A:12 小時語系時,面板加一欄「上午 / 下午」,
 *   時欄改成 1–12;面板標題和空白提示字也用 12 小時」,對話內確認「可以,照 A 做」;24 小時語系不變。12 / 24 與欄位裡的字同一份判斷
 *   (`resolveTimePanelFormat`:欄位寫法交給 Intl、讀回 hourCycle);MUI TimePicker `ampm` 預設 = `adapter.is12HourCycleInCurrentLocale()`
 *   (https://mui.com/x/api/date-pickers/time-picker/);rc-picker TimePanelBody 12 小時制才畫上下午欄、排在最後
 *   (https://github.com/react-component/picker/blob/master/src/PickerPanel/TimePanel/TimePanelBody/index.tsx)
 * - 語系預設與 formatter 快取: 由呼叫端傳入(`lib/date-locale.ts` `DEFAULT_DATE_LOCALE`、同一檔的 `getDateTimeFormatter`);
 *   本檔不 import 任何模組,Node 可直接讀、判定表不必經過 React
 * - 產品給的日期段寫法(函式,`DateFormatOptions.format`;BL-095 2026-12-01): 下方「產品給的日期段寫法」段 —— 只換日期段,
 *   時間段、日期與時間之間的字、區間連接字照 Intl 跟語系(date-picker.spec.md「格式化」日期段寫法函式)
 *
 * 要保證的性質(逐字):**兩端都有值時輸出一段文字 —— 同一天自動合併、跨日寫兩端;同一頁的日期樣式一致(合併的列與退回兩段的列都算);
 * 合併不了的情況一律回 `null`,呼叫端照兩段版面顯示,每一端用 `formatDateRangeEndpoint`(與合併同一套寫法)。
 * 沒傳寫法時日期一律兩位數月日、時間的 12 / 24 跟語系;打字解析認得該語系寫出來的上下午;下拉面板的 12 / 24 與欄位裡的字同一份判斷,
 * 面板選出的時刻寫成欄位的字、再打回去,是同一個時刻。給了日期段寫法(函式)時,每一處的日期段都是它寫的字,其餘的字與沒給時同一套(跟語系)。**
 */

/** 呼叫端注入的 formatter 工廠(date-picker.tsx 傳它的快取;測試傳 `new Intl.DateTimeFormat`) */
export type DateRangeFormatterFactory = (locale: string, options: Intl.DateTimeFormatOptions) => Intl.DateTimeFormat

export interface DateRangeTextInput {
  /** 起點(DatePicker 的 `isoToDate` 結果;undefined = 沒值或解析不了) */
  start: Date | undefined
  /** 終點(含;DatePicker.Range 的結束日本來就是「含」,本檔不做全天換算) */
  end: Date | undefined
  /** 起點的 ISO 字串有沒有時間部分 */
  startHasTime: boolean
  /** 終點的 ISO 字串有沒有時間部分 */
  endHasTime: boolean
  showTime: boolean
  showSeconds: boolean
  /** consumer 的日期寫法;沒傳 = `DATE_RANGE_DEFAULT_DATE_OPTIONS` */
  formatOptions?: Intl.DateTimeFormatOptions
  /** 產品給的日期段寫法(`DateFormatOptions.format`);給了 = 日期段整段由它寫,`formatOptions` 只剩時間欄位有作用 */
  format?: DateSegmentFormat
  /** BCP 47;呼叫端已把「沒傳」換成 `DEFAULT_DATE_LOCALE` */
  locale: string
  getFormatter?: DateRangeFormatterFactory
}

/**
 * 日期的預設寫法:數字年月日、**兩位數月日**(`2026/07/15`)—— DATE-TIME(定)2026-11-26「日期一律補零」,不另給補零開關。
 * 與 DatePicker 兩段顯示的預設 `YYYY/MM/DD`(date-picker.tsx `formatDate`)同一組;Calendar 詳情時間欄的日期段也讀這一個。
 * ICU 在只有日期的跨日區間(與帶秒的區間)會丟掉補零 → `formatDateRange` 用 `padRangeDateParts` 補回,同一頁不會一列 07、一列 7。
 * (2026-11-25 版是「不補零」,理由是繞過 ICU 丟零【AI 推導】;已由 user 2026-11-26 的決定取代。)
 */
export const DATE_RANGE_DEFAULT_DATE_OPTIONS: Readonly<Intl.DateTimeFormatOptions> = Object.freeze({
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/**
 * 時間的預設寫法:時(不補零)+ 兩位數分,**不指定 12 / 24 小時** —— 交給語系(DATE-TIME(定)「時間跟語系(12 / 24)」):
 * zh-TW「下午2:30」、en-US「2:30 PM」、en-GB「14:30」。DatePicker 帶時間的顯示與合併顯示、TimePicker 的顯示、Calendar 月格的開始時間
 * 都讀這一個(與 Calendar 先前的預設 `{ hour: 'numeric', minute: '2-digit' }` 同值;FullCalendar eventTimeFormat 的預設也是這兩欄,
 * https://fullcalendar.io/docs/eventTimeFormat)。要固定 24 小時:呼叫端傳寫了時間欄位的 `formatOptions` / `eventTimeFormat`(例 `hourCycle: 'h23'`)。
 */
export const DEFAULT_TIME_FORMAT_OPTIONS: Readonly<Intl.DateTimeFormatOptions> = Object.freeze({
  hour: 'numeric',
  minute: '2-digit',
})

/** 預設時間寫法;帶秒(DatePicker / TimePicker 的 `showSeconds`)時補兩位數秒 */
export function resolveTimeFormatOptions(showSeconds: boolean): Intl.DateTimeFormatOptions {
  return { ...DEFAULT_TIME_FORMAT_OPTIONS, ...(showSeconds ? { second: '2-digit' as const } : {}) }
}

export const TIME_FIELDS = ['hour', 'minute', 'second', 'fractionalSecondDigits', 'dayPeriod', 'timeStyle'] as const

/**
 * 實際交給 Intl 的選項(合併顯示、退回兩段的每一端、DatePicker 帶時間的顯示共用這一支)。日期段 = consumer 的 `formatOptions`(沒傳用預設);
 * 要寫時間而日期段沒有任何時間欄位時補上:用 `dateStyle` 的補 `timeStyle`(Intl 不准 dateStyle 與 hour 混用),其餘補預設時間寫法
 * (`resolveTimeFormatOptions`:12 / 24 跟語系,有秒再補秒)。consumer 自己寫了時間欄位 → 照它,不補。
 */
export function resolveDateRangeFormatOptions(
  withTime: boolean,
  showSeconds: boolean,
  formatOptions?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormatOptions {
  const dateOptions: Intl.DateTimeFormatOptions = { ...(formatOptions ?? DATE_RANGE_DEFAULT_DATE_OPTIONS) }
  if (!withTime) return dateOptions
  if (TIME_FIELDS.some((field) => field in dateOptions)) return dateOptions
  if ('dateStyle' in dateOptions) return { ...dateOptions, timeStyle: showSeconds ? 'medium' : 'short' }
  return { ...dateOptions, ...resolveTimeFormatOptions(showSeconds) }
}

/** ICU 在區間裡可能丟掉補零的日期欄位(年本來就是 4 位數;時分秒照語系,不在「日期一律補零」的範圍) */
const PADDED_DATE_FIELDS = ['month', 'day'] as const

/** `formatRangeToParts` 的一段(`source` = startRange / endRange / shared) */
export interface DateRangePart {
  type: string
  value: string
  source?: string
}

/**
 * 把區間各段裡被 ICU 丟掉的日期補零補回:選項要求 `'2-digit'` 的月 / 日,值是一位數(ASCII 0–9)時前面補 0;其他段原樣(回新陣列,不改傳入的段)。
 * 只補請求了兩位數的欄位 —— consumer 傳 `month: 'numeric'` 照它、文字月份不是數字也不動。單獨 `format` 本來就照 `'2-digit'` 寫,不經過這裡。
 */
export function padRangeDateParts(parts: ReadonlyArray<DateRangePart>, options: Intl.DateTimeFormatOptions): DateRangePart[] {
  const padded = new Set<string>(PADDED_DATE_FIELDS.filter((field) => options[field] === '2-digit'))
  return parts.map((part) => (padded.has(part.type) && /^[0-9]$/.test(part.value) ? { ...part, value: `0${part.value}` } : part))
}

/**
 * 區間裡的上下午字換成單一時刻的那一個字:同一個 21:00,`format` 寫「下午9:00」,`formatRange` 卻寫「晚上9:00至10:00」
 *(凌晨、清晨、中午同樣)。同一頁兩種說法,而且時間面板的欄是「上午 / 下午」(TIME-12H-PANEL(定))→ 以單一時刻為準。
 * 兩端共用一個字時,兩端單獨寫的字相同才換;不同就留 `formatRange` 自己挑的字 —— 產品傳 `dayPeriod: 'long'` 時 12:00 是「noon」、
 * 13:30 是「in the afternoon」,拿其中一端的字代表整段會寫成「12:00 – 1:30 noon」。
 * 字全部來自執行環境的 CLDR,不寫死任何語言;預設寫法下 `format` 與 `formatRange` 本來就同字的語系,換完一字不變
 *(38 個語系逐一比,只有 zh-TW / zh-HK / zh-MO 會變;scripts/tests/test-date-range-format.mjs)。
 */
export function matchRangeDayPeriods(parts: ReadonlyArray<DateRangePart>, formatter: Intl.DateTimeFormat, start: Date, end: Date): DateRangePart[] {
  const single = (date: Date) => formatter.formatToParts(date).find((one) => one.type === 'dayPeriod')?.value
  return parts.map((part) => {
    if (part.type !== 'dayPeriod') return part
    // 屬於某一端的段,兩個都是那一端;共用的段才真的在比兩端
    const first = single(part.source === 'endRange' ? end : start)
    const last = single(part.source === 'startRange' ? start : end)
    return first !== undefined && first === last ? { ...part, value: first } : part
  })
}

const defaultFactory: DateRangeFormatterFactory = (locale, options) => new Intl.DateTimeFormat(locale, options)

/** `formatRangeToParts` 是 ES2021 才進標準的方法;本套件 tsconfig 的 lib 是 ES2020,型別上沒有它,執行環境也要另外判斷有沒有 */
type RangeCapableFormatter = Intl.DateTimeFormat & {
  formatRangeToParts?: (startDate: Date, endDate: Date) => DateRangePart[]
}

/**
 * 合併後的一段文字;回 `null` = 不合併(呼叫端退回兩段版面,每一端用下方 `formatDateRangeEndpoint`)。不合併的情況(每一條都明寫,不靠 try/catch 兜 —— 判定表才量得到每一條):
 * - 只有一端有值,或任一端解析不了(Invalid Date;formatRange 對它丟 RangeError)
 * - 起點晚於終點:值本身有問題,照兩段讓人看到兩端(舊版引擎的 formatRange 對它丟 RangeError,新版照順序寫,兩種都不採)
 * - `showTime` 但一端有時間、一端沒有(合併會吃掉其中一端的時間)
 * - 執行環境沒有 `formatRangeToParts`(舊瀏覽器;與 `formatRange` 同一版 ES2021 進標準)
 * 起訖完全相同只輸出一個值、同一天合併、跨日寫兩端 —— 都是 `formatRange` 本身的行為(MDN:「If the start and end dates are
 * equivalent at the precision of the output, the output will only contain a single date.」;`formatRangeToParts` 是同一段字拆開)。
 * 本檔只把被丟掉的日期補零補回(`padRangeDateParts`)。
 * 語系代碼不合法時與兩段顯示一樣由 Intl 丟 RangeError(不在這裡吞掉,兩條路行為相同)。
 */
export function formatDateRange(input: DateRangeTextInput): string | null {
  const { start, end, startHasTime, endHasTime, showTime, showSeconds, formatOptions, locale } = input
  if (!start || !end) return null
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null
  if (start.getTime() > end.getTime()) return null
  if (showTime && startHasTime !== endHasTime) return null
  const withTime = showTime && startHasTime && endHasTime
  const resolved = resolveDateRangeFormatOptions(withTime, showSeconds, formatOptions)
  // 給了日期段寫法:日期欄位只佔位置(以「日」判斷同一天),那一段的字由函式寫(下方「產品給的日期段寫法」)
  const options = input.format ? dateSegmentSlotOptions(resolved) : resolved
  const formatter: RangeCapableFormatter = (input.getFormatter ?? defaultFactory)(locale, options)
  if (typeof formatter.formatRangeToParts !== 'function') return null
  if (input.format) return formatRangeWithDateSegment(formatter, start, end, input.format)
  return matchRangeDayPeriods(padRangeDateParts(formatter.formatRangeToParts(start, end), options), formatter, start, end).map((part) => part.value).join('')
}

/** 退回兩段時一端的輸入:沒值或解析不了的那一端傳 undefined */
export interface DateRangeEndpointInput extends Pick<DateRangeTextInput, 'showTime' | 'showSeconds' | 'formatOptions' | 'format' | 'locale' | 'getFormatter'> {
  date: Date | undefined
  /** 這一端的 ISO 字串有沒有時間部分 */
  hasTime: boolean
}

/**
 * 開了 `formatRange`、但合併不了而退回兩段時,一端的文字【AI 推導 2026-11-25】:用合併顯示的同一套選項(`resolveDateRangeFormatOptions`)
 * 單獨 `format` —— 合併的列與退回兩段的列同一套日期與時間寫法(2026-11-26 起兩者都是兩位數月日、時間跟語系)。
 * 時間照這一端自己:`showTime` 且這一端帶時間才寫(與兩段顯示相同,只有一端帶時間時另一端只寫日期)。
 * 回 `null` = 這一端沒值或解析不了,呼叫端照原樣(與不開相同)。
 */
export function formatDateRangeEndpoint(input: DateRangeEndpointInput): string | null {
  const { date, hasTime, showTime, showSeconds, formatOptions, locale } = input
  if (!date || Number.isNaN(date.getTime())) return null
  const endpointOptions = resolveDateRangeFormatOptions(showTime && hasTime, showSeconds, formatOptions)
  if (input.format) return formatWithDateSegment((input.getFormatter ?? defaultFactory)(locale, dateSegmentSlotOptions(endpointOptions)), date, input.format)
  return (input.getFormatter ?? defaultFactory)(locale, endpointOptions).format(date)
}

// ── 產品給的日期段寫法(函式)(BL-095,2026-12-01)──────────────────────────────────────────────
// 英文介面要「2026/07/15」這種沒有任何語系預設是它的寫法時(en-ZA 變日在前、借 zh-TW 會連區間連接字一起變成「至」),
// 產品給一支函式寫**日期段**;時間段、日期與時間之間的字(en-US「, 」)、區間的連接字(en-US「 – 」、zh-TW「至」)照 Intl 跟 `locale` ——
// 與沒給函式時同一套,本檔不另寫任何連接字字面。DatePicker 單日 / Range 與 Calendar `eventDateFormat` 共用(型別 `DateFormatOptions.format`)。
// 出處:Ant DatePicker `format` 收函式 `type GenericFn = (value: Dayjs) => string;`(https://github.com/ant-design/ant-design/blob/6.7.2/components/date-picker/index.en-US.md#L280-L290);
// FullCalendar 的格式函式「This function will receive a date instance and must return a string.」(https://fullcalendar.io/docs/date-formatting)。

/** 產品給的日期段寫法:收到那一端的日期,回日期段的字(年月日 / 星期;不含時間) */
export type DateSegmentFormat = (date: Date) => string

/** Intl 段落裡屬於日期段的欄位(年 / 月 / 日 / 星期 / 紀元;其他曆法的年 relatedYear / yearName) */
const DATE_SEGMENT_PARTS: ReadonlySet<string> = new Set(['era', 'year', 'relatedYear', 'yearName', 'month', 'day', 'weekday'])
/** 選項裡管日期段的欄位(給了函式時一律換掉) */
const DATE_SEGMENT_OPTION_KEYS: ReadonlySet<string> = new Set(['era', 'year', 'month', 'day', 'weekday', 'dateStyle'])

/**
 * 給了日期段寫法時交給 Intl 的選項:日期欄位換成 DS 預設那一組(`DATE_RANGE_DEFAULT_DATE_OPTIONS`)—— 只用來佔住日期段的位置,
 * 並讓區間「同一天才合併」以「日」判斷(consumer 的日期欄位只寫到月也照日判斷;那一段的字整段由函式寫)。時間欄位與 12 / 24 照原樣;
 * 用了 `timeStyle` 的,日期段改佔 `dateStyle: 'short'`(Intl 不准 timeStyle 與年月日欄位混寫)。
 */
export function dateSegmentSlotOptions(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  const rest: Intl.DateTimeFormatOptions = Object.fromEntries(Object.entries(options).filter(([key]) => !DATE_SEGMENT_OPTION_KEYS.has(key)))
  return rest.timeStyle !== undefined ? { ...rest, dateStyle: 'short' } : { ...rest, ...DATE_RANGE_DEFAULT_DATE_OPTIONS }
}

/**
 * 一串 Intl 段落裡,日期段整段換成函式寫的字:同一來源(startRange / endRange / shared)連續的日期欄位,
 * 連同夾在它們中間的字面字(「/」「年」「, 」)算一段,換成 `write(那一段的來源)`;時間欄位、上下午、日期與時間之間的字、
 * 區間連接字照 Intl 原樣。
 */
function replaceDateSegments(parts: ReadonlyArray<DateRangePart>, write: (source: string | undefined) => string): string {
  let text = ''
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (!DATE_SEGMENT_PARTS.has(part.type)) {
      text += part.value
      continue
    }
    // 往後吃同一來源的日期欄位;字面字先跳過、後面還接得到日期欄位才算進這一段(日期段最後面的字面字照原樣留著)
    let last = i
    for (let j = i + 1; j < parts.length && parts[j].source === part.source; j++) {
      if (DATE_SEGMENT_PARTS.has(parts[j].type)) last = j
      else if (parts[j].type !== 'literal') break
    }
    text += write(part.source)
    i = last
  }
  return text
}

/** 一個值:Intl 排好的字(選項先經 `dateSegmentSlotOptions`),日期段換成 `format(date)` */
export function formatWithDateSegment(formatter: Intl.DateTimeFormat, date: Date, format: DateSegmentFormat): string {
  return replaceDateSegments(formatter.formatToParts(date), () => format(date))
}

/**
 * 一段區間,日期段換成 `format` 寫的字(選項先經 `dateSegmentSlotOptions`)。回 `null` = 執行環境沒有 `formatRangeToParts`,
 * 或段落沒標起訖來源 —— 呼叫端照它自己的退路(DatePicker 退回兩段、Calendar 兩端各寫一次)。
 * - 日期段全部是兩端共用(同一天;Intl 只寫一次日期)→ 那一段寫 `format(start)`,時間的區間照 Intl(en-US「2026/07/15, 10:30 – 11:30」);
 * - 日期段分屬兩端(跨日;Intl 可能把年這類欄位共用、只寫一次,例 en-US 文字月份「July 8 – 9, 2026」)→ 兩端各自整段寫
 *   (`formatWithDateSegment`),中間接 Intl 這個語系的區間連接字(最後一個起點段落與第一個終點段落之間的字;en-US「 – 」、zh-TW「至」)。
 */
export function formatRangeWithDateSegment(formatter: Intl.DateTimeFormat, start: Date, end: Date, format: DateSegmentFormat): string | null {
  const capable: RangeCapableFormatter = formatter
  if (typeof capable.formatRangeToParts !== 'function') return null
  const parts = matchRangeDayPeriods(capable.formatRangeToParts(start, end), formatter, start, end)
  if (!parts.some((part) => DATE_SEGMENT_PARTS.has(part.type) && part.source !== 'shared')) return replaceDateSegments(parts, () => format(start))
  const connector = rangeConnectorSpan(parts)
  if (connector === null) return null
  return `${formatWithDateSegment(formatter, start, format)}${connector.text}${formatWithDateSegment(formatter, end, format)}`
}

/**
 * Intl 區間段落裡的區間連接字:最後一個起點段落與第一個終點段落之間的字(en-US「 – 」、zh-TW「至」、ja-JP「～」),
 * 連同它在段落裡的位置(`from` / `to` = 夾住它的那兩個段落的索引)。標不出起訖 = `null`。
 * 字全部來自執行環境的 CLDR,呼叫端不寫死任何語言的連接字(Calendar 月份區間標題也用這一支,calendar-layout.ts `calendarMonthRangeText`)。
 */
export function rangeConnectorSpan(parts: ReadonlyArray<DateRangePart>): { text: string; from: number; to: number } | null {
  let lastStart = -1
  parts.forEach((part, index) => { if (part.source === 'startRange') lastStart = index })
  const firstEnd = parts.findIndex((part) => part.source === 'endRange')
  if (lastStart < 0 || firstEnd <= lastStart) return null
  return { text: parts.slice(lastStart + 1, firstEnd).map((part) => part.value).join(''), from: lastStart, to: firstEnd }
}

/** 一天中的時刻(與 TimePicker/time-columns.tsx `TimeParts` 同形狀;本檔不 import,所以另寫一份型別) */
export interface TimeOfDay {
  hours: number
  minutes: number
  seconds: number
}

/** 時間文字:前或後可帶一段非數字(上下午的字),中間是 時:分(:秒) */
const TIME_TEXT = /^(\D*?)\s*(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s*(\D*)$/

/**
 * 這個語系 12 小時制寫出來的「上下午字 + 時」→ 24 小時的時:0–23 點逐一交給 Intl(`hourCycle: 'h12'`)寫一次,從 `formatToParts`
 * 讀回 dayPeriod 與 hour 兩段。上下午的字全部來自執行環境的 CLDR,本檔不寫死任何語言的字(zh-TW 上午 / 下午、en-US AM / PM、en-GB am / pm)。
 */
function dayPeriodHours(locale: string, getFormatter: DateRangeFormatterFactory): Map<string, number> {
  const formatter = getFormatter(locale, { hour: 'numeric', hourCycle: 'h12' })
  const table = new Map<string, number>()
  for (let hour = 0; hour < 24; hour++) {
    const parts = formatter.formatToParts(new Date(2000, 0, 1, hour))
    const period = parts.find((part) => part.type === 'dayPeriod')?.value
    const shown = Number(parts.find((part) => part.type === 'hour')?.value)
    if (period && Number.isInteger(shown)) table.set(`${period.toLocaleLowerCase(locale)}|${shown}`, hour)
  }
  return table
}

/** 任何語系都收的上下午字:英文 AM / PM */
const ANY_LOCALE_PERIODS = 'en-US'

/**
 * 打字解析的時間段(DatePicker `typeable` 的輸入框:顯示跟語系之後,框裡是「下午2:30」「2:30 PM」這種寫法)【AI 推導 2026-11-26】:
 * - 沒有上下午的字 → 24 小時(0–23),與改前相同(「14:30」照舊打得進去);
 * - 有上下午的字 → 只認這個語系 12 小時制寫得出來的字、與英文的 AM / PM(大小寫不分;en-CA 自己寫「p.m.」,打「2:30 pm」一樣要收),時必須是那個字底下真的會出現的值(「下午13:00」不收);
 * - 分、秒 0–59;認不得的字、前後都有字 → `null`(呼叫端標 aria-invalid)。
 */
export function parseTimeText(text: string, locale: string, getFormatter: DateRangeFormatterFactory = defaultFactory): TimeOfDay | null {
  const match = text.trim().match(TIME_TEXT)
  if (!match) return null
  const [, before, hourText, minuteText, secondText, after] = match
  const markers = [before.trim(), after.trim()].filter(Boolean)
  if (markers.length > 1) return null
  const minutes = Number(minuteText)
  const seconds = Number(secondText ?? 0)
  if (minutes > 59 || seconds > 59) return null
  const shownHour = Number(hourText)
  if (markers.length === 0) return shownHour <= 23 ? { hours: shownHour, minutes, seconds } : null
  const key = `${markers[0].toLocaleLowerCase(locale)}|${shownHour}`
  const hours = dayPeriodHours(locale, getFormatter).get(key) ?? dayPeriodHours(ANY_LOCALE_PERIODS, getFormatter).get(key)
  return hours === undefined ? null : { hours, minutes, seconds }
}

// ── 打字的日期照語系讀(BL-1435)──────────────────────────────────────────────────────────────────

/** 這個語系的數字日期,日寫在月前面(en-GB「05/07/2026」是 7 月 5 日) */
export function isDayFirst(formatter: Intl.DateTimeFormat): boolean {
  const order = formatter.formatToParts(0).map((part) => part.type)
  return order.indexOf('day') < order.indexOf('month')
}

/**
 * 只打月和日時,日是不是寫在月前面 —— 跟框裡看到的同一個先後:欄位自己只寫月和日(`own` = 產品的 `formatOptions`)→ 照它;年寫在最後的 → 照完整日期
 *(mt-MT 框裡是「01/07/2026」,只寫月日的格式卻是「07-01」);年寫在最前的看不出來 → 照這個語系只寫月日的寫法(sv-SE「2026-07-01」,只寫月日是「1/7」= 7 月 1 日)。
 */
export function isDayFirstNoYear(locale: string, own?: Intl.DateTimeFormatOptions, getFormatter: DateRangeFormatterFactory = defaultFactory): boolean {
  const full = getFormatter(locale, DATE_RANGE_DEFAULT_DATE_OPTIONS)
  if (own?.day && !own.year) return isDayFirst(getFormatter(locale, own))
  return isDayFirst(full.formatToParts(0)[0].type === 'year' ? getFormatter(locale, { month: '2-digit', day: '2-digit' }) : full)
}

/**
 * 這個語系的月份字(長、短寫)換成英文前三個字母,交給瀏覽器讀才不會認錯:它只看前三個字母,fi「marraskuuta」(11 月)會變成 3 月。
 * 月份帶數字的(zh「7月」)、不是西曆的、年寫在前面的(hu:兩位數的「26. máj. 20.」分不出哪個是年)不換。
 */
export function monthWordsToEnglish(text: string, locale: string, getFormatter: DateRangeFormatterFactory = defaultFactory): string {
  const english = new Map<string, string>()
  for (const month of ['long', 'short'] as const) {
    const formatter = getFormatter(locale, { year: 'numeric', month, day: 'numeric' })
    const order = formatter.formatToParts(0).map(({ type }) => type)
    if (formatter.resolvedOptions().calendar !== 'gregory' || order.indexOf('year') < order.indexOf('day')) return text
    ENGLISH_MONTHS.forEach((key, i) => {
      const name = formatter.formatToParts(new Date(2026, i, 15)).find(({ type }) => type === 'month')?.value.toLowerCase().replace(/\.$/, '') ?? ''
      if (/^[\p{L}\p{M}]+$/u.test(name)) english.set(name, key)
    })
  }
  return text.replace(/[\p{L}\p{M}]+/gu, (word) => english.get(word.toLowerCase()) ?? word)
}
const ENGLISH_MONTHS: readonly string[] = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** 打的月份(數字、「7月」、英文月份字)是第幾個月;不是月份 = 0 */
export const typedMonth = (text: string): number => parseInt(text) || ENGLISH_MONTHS.indexOf(text.slice(0, 3).toLowerCase()) + 1

/** 只有兩段字(數字或月份字,數字後面可以帶「月」「日」),再來沒有字、或只接時間 */
const TYPED_NO_YEAR = /^(\d+(?!\d)月?|\p{L}+)[\s,./'-]*(\d+(?!\d)|\p{L}+)[日\s,.-]*(?=$|\D*\d+:)/u

/**
 * 只打月和日 → 補**今年**(`year` = 改補那一年),排成「年/月/日 時間」;其他的字原樣。哪一段是月:寫成字的、帶「月」的那一段,兩個都是數字就照語系的先後。
 * 只排順序、不驗:沒有那個月、那一天(2/30、平年的 2/29)由讀的人標錯。
 * 出處:Excel「first attempts to resolve the entry as a Day/Month entry in the current year」
 * https://learn.microsoft.com/en-us/troubleshoot/microsoft-365-apps/excel/two-digit-year-numbers ;
 * 其他家與要求打年的見 date-picker.spec.md「認得哪些寫法」
 */
export function withThisYear(text: string, dayFirst: boolean, year?: string): string {
  return text.replace(TYPED_NO_YEAR, (_, month: string, day: string) => {
    if (!+day || (dayFirst && +month)) [month, day] = [day, month]
    return `${year || new Date().getFullYear()}/${typedMonth(month)}/${day} `
  })
}

/** 數字前面緊接著這個語系的「月」字(vi「tháng 1」「thg 1」):那個數字就是月,不看日月順序。字從月份名稱去掉數字取得;沒打聲調(「thang」)、多打句點(「thg.」)也算 */
export function endsWithMonthWord(text: string, locale: string, getFormatter: DateRangeFormatterFactory = defaultFactory): boolean {
  const bare = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\.$/, '')
  return (['long', 'short'] as const).some((month) => {
    const word = /^(\D+)\d+$/.exec(getFormatter(locale, { month, day: 'numeric' }).formatToParts(0).find(({ type }) => type === 'month')?.value ?? '')?.[1]
    return !!word && bare(text).endsWith(bare(word))
  })
}

const SHOWN_NUMBERS: ReadonlySet<string> = new Set(['year', 'month', 'day', 'hour', 'minute', 'second'])
/** 只找前後 300 年:欄位寫佛曆 2569、打的卻是西元 2026 時,寧可標錯,不存成五百多年前(佛曆 2026 = 西元 1483) */
const SHOWN_DAYS_AROUND = 300 * 366

/**
 * 把這支格式寫出來的字讀回那一天(連時間段):先定出年,再在那一年裡找「哪一天寫出來就是這串字」。日月誰在前、月份寫成字、星期、上下午、
 * 「14.30」、佛曆年、阿拉伯數字都由 Intl 決定,不逐語系列規則。打的字空白多寡、大小寫、補不補零不計。
 * 兩位數的年跟瀏覽器同一條(00–49 = 20xx、50–99 = 19xx)。不是它寫的字、沒有那一天(02/30)、好幾天寫出來都一樣(月份只寫 J)→ null。
 */
export function parseShownDate(text: string, formatter: Intl.DateTimeFormat): Date | null {
  const { locale, numberingSystem, calendar } = formatter.resolvedOptions()
  const digits = Array.from(new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false }).format(9876543210)).reverse()
  const plain = (shown: string) => shown
    .replace(/\p{Nd}/gu, (digit) => (digits.includes(digit) ? String(digits.indexOf(digit)) : digit))
    .replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').replace(/(^|\D)0+(?=\d)/g, '$1').trim().toLowerCase()
  const now = new Date()
  const dayAt = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12)
  const parts = formatter.formatToParts(dayAt(0))
  const order = parts.filter(({ type, value }) => SHOWN_NUMBERS.has(type) && /\d/.test(plain(value))).map(({ type }) => type)
  const wanted = plain(text)
  // 有些語系的星期帶數字(vi「Th 2」),不算在年月日裡
  const weekdays = parts.some(({ type }) => type === 'weekday')
    ? Array.from({ length: 7 }, (_, i) => plain(formatter.formatToParts(dayAt(i)).find(({ type }) => type === 'weekday')?.value ?? '')).filter((name) => /\d/.test(name))
    : []
  const typed = weekdays.reduce((rest, name) => rest.replace(name, ''), wanted).match(/\d+/g) ?? []
  if (typed.length !== order.length || !order.includes('year') || !order.includes('day') || !parts.some(({ type }) => type === 'month')) return null
  const numberOf = (type: Intl.DateTimeFormatPartTypes) => (order.includes(type) ? Number(typed[order.indexOf(type)]) : 0)
  const year = numberOf('year')
  const yearOf = (date: Date, by = formatter) => Number(/\d+/.exec(plain(by.formatToParts(date).find(({ type }) => type === 'year')?.value ?? ''))?.[0])
  const shownYear = yearOf(now)
  // 年只寫兩位數 = 跟同一種曆法寫全的年不一樣。直接比字,不拿一百年後的日子比:換年那天(西曆 12/31、波斯曆 3/20)會差一年
  const twoDigits = shownYear !== yearOf(now, new Intl.DateTimeFormat(locale, { calendar, numberingSystem, year: 'numeric' }))
  let around = 0
  if (twoDigits) {
    let years = ((year - shownYear) % 100 + 100) % 100
    if (now.getFullYear() + years > 2049) years -= 100
    around = Math.round(years * 365.25)
  }
  // 每次照差幾年移過去,差距很快歸零(一年不是 365 天、新年不在 1/1 的曆法多移幾次);兩位數的年只在前後 50 年內找最近的。
  // 差距沒變小就停:移過頭換了年號(令和 → 平成),要找的那一年就在旁邊,下面那一圈找得到
  for (let last = Infinity; Math.abs(around) <= SHOWN_DAYS_AROUND;) {
    const off = year - yearOf(dayAt(around)), gap = twoDigits ? ((off + 150) % 100) - 50 : off
    if (!gap || Math.abs(gap) >= last) break
    last = Math.abs(gap)
    around += gap * 365
  }
  if (Math.abs(around) > SHOWN_DAYS_AROUND) return null
  const hour = numberOf('hour')
  // 12 小時制的時對到上午、下午兩個時刻,寫出來一樣的才是
  for (const hours of new Set([hour, hour % 12, (hour % 12) + 12])) {
    const found: Date[] = []
    for (let offset = around - 390; offset <= around + 390; offset++) {
      const date = dayAt(offset)
      date.setHours(hours, numberOf('minute'), numberOf('second'), 0)
      if (plain(formatter.format(date)) === wanted) found.push(date)
    }
    if (found.length > 0) return found.length === 1 ? found[0] : null
  }
  return null
}

// ── 下拉時間面板的 12 / 24 小時(TIME-12H-PANEL(定)2026-11-26)────────────────────────────────────
// user 第三輪決策卡點選「A:12 小時語系時,面板加一欄「上午 / 下午」,時欄改成 1–12;面板標題和空白提示字也用 12 小時」,
// 對話內兩次點「可以,照 A 做」;24 小時語系不變。判斷 12 / 24 與欄位裡的字同一份(欄位的寫法交給 Intl 後讀 resolvedOptions().hourCycle),
// 上下午的字取自 Intl formatToParts 的 dayPeriod,不寫死任何語言。
// 出處:MUI TimePicker `ampm` 預設 = `adapter.is12HourCycleInCurrentLocale()`(https://mui.com/x/api/date-pickers/time-picker/);
// rc-picker TimePanelBody `use12Hours` → `showMeridiem` 才畫上下午欄、時欄只列這半天的時,上下午欄排在最後、字取 9 點 / 15 點的寫法
// (https://github.com/react-component/picker/blob/master/src/PickerPanel/TimePanel/TimePanelBody/index.tsx)。

/** 12 小時制面板要的資訊;24 小時制 = null(面板照舊 0–23 一欄) */
export interface TwelveHourClock {
  /** h12 = 時欄寫 12、1–11(zh-TW / en-US);h11 = 0–11(Intl 允許的另一種 12 小時制,例 ja-JP 傳 hour12: true) */
  hourCycle: 'h11' | 'h12'
  /** [上午, 下午] 的字 = 這個語系 Intl formatToParts 的 dayPeriod(zh-TW 上午 / 下午、en-US AM / PM、en-GB 傳 h12 時 am / pm) */
  periodLabels: readonly [string, string]
}

/** 面板要用的時間寫法:標題的字、12 / 24 小時、提示字都從這一份推 */
export interface TimePanelFormat {
  locale: string
  /** 欄位寫法裡的時間欄位(日期欄位拿掉);欄位寫法沒有時間欄位時 = 預設時間寫法(`resolveTimeFormatOptions`)加上它寫的 12 / 24 */
  timeOptions: Intl.DateTimeFormatOptions
  clock: TwelveHourClock | null
}

/** 欄位寫法裡跟時間有關的欄位(時區不在第一段的範圍,見檔頭「不開時區」) */
const TIME_OPTION_KEYS: ReadonlySet<string> = new Set(['hour', 'minute', 'second', 'fractionalSecondDigits', 'dayPeriod', 'timeStyle', 'hourCycle', 'hour12'])

/** Intl 回報的 12 小時制(h11 / h12);h23 / h24 = 24 小時制 */
const TWELVE_HOUR_CYCLES: ReadonlyArray<TwelveHourClock['hourCycle']> = ['h11', 'h12']

/** 上下午的字取哪一個時刻的寫法:與 rc-picker 同取上午 9 點、下午 3 點(半天中段,不碰午夜 / 中午) */
const PERIOD_SAMPLE_HOURS = [9, 15] as const

/**
 * 面板的時間寫法 —— 欄位寫法(TimePicker:`formatOptions ?? resolveTimeFormatOptions(showSeconds)`;DatePicker:
 * `resolveDateRangeFormatOptions(true, showSeconds, formatOptions)`)交給 Intl,讀回它真的用的 hourCycle:h11 / h12 = 12 小時制。
 * consumer 在 `formatOptions` 寫了 `hourCycle` / `hour12` 就照它(Intl 本身的規則),沒寫就跟語系。
 */
export function resolveTimePanelFormat(
  locale: string,
  fieldOptions: Intl.DateTimeFormatOptions,
  showSeconds: boolean,
  getFormatter: DateRangeFormatterFactory = defaultFactory,
): TimePanelFormat {
  // 用欄位名比對字串、不拿它索引選項型別(本套件 lib 是 ES2020,型別上沒有 fractionalSecondDigits;同 :92 `field in options` 的寫法)
  const picked: Intl.DateTimeFormatOptions = Object.fromEntries(
    Object.entries(fieldOptions).filter(([key, value]) => TIME_OPTION_KEYS.has(key) && value !== undefined),
  )
  const timeOptions = 'hour' in picked || 'timeStyle' in picked ? picked : { ...resolveTimeFormatOptions(showSeconds), ...picked }
  // resolvedOptions().hourCycle 在 ES2020 的型別上沒有(ES2021 才補),執行環境一直都有 → 以 `in` 讀出、再對 12 小時制清單收窄
  const resolved = getFormatter(locale, timeOptions).resolvedOptions()
  const reported: unknown = 'hourCycle' in resolved ? resolved.hourCycle : undefined
  const hourCycle = TWELVE_HOUR_CYCLES.find((cycle) => cycle === reported)
  if (!hourCycle) return { locale, timeOptions, clock: null }
  const sample = getFormatter(locale, { hour: 'numeric', hourCycle })
  const [am, pm] = PERIOD_SAMPLE_HOURS.map((hour) => sample.formatToParts(new Date(2000, 0, 1, hour)).find((part) => part.type === 'dayPeriod')?.value)
  if (!am || !pm) return { locale, timeOptions, clock: null }
  return { locale, timeOptions, clock: { hourCycle, periodLabels: [am, pm] } }
}

/** 這個時(0–23)在上午(0)還是下午(1) */
export function periodOfHour(hours: number): 0 | 1 {
  return hours >= 12 ? 1 : 0
}

/** 12 小時制時欄:這個時所在的半天的 12 個時(值仍是 0–23,由小到大:上午 0–11 / 下午 12–23) */
export function clockHourValues(hours: number): number[] {
  const base = periodOfHour(hours) * 12
  return Array.from({ length: 12 }, (_, i) => base + i)
}

/** 時欄上寫的數字:h12 → 12、1–11(0 點與 12 點都寫 12);h11 → 0–11 */
export function clockHourLabel(hours: number, hourCycle: TwelveHourClock['hourCycle']): number {
  const onDial = hours % 12
  return hourCycle === 'h12' && onDial === 0 ? 12 : onDial
}

/** 切上下午:時留在鐘面同一格(下午 2 點 ↔ 上午 2 點) */
export function hourWithPeriod(hours: number, period: 0 | 1): number {
  return (hours % 12) + period * 12
}

const timeOfDayDate = (time: TimeOfDay) => new Date(2000, 0, 1, time.hours, time.minutes, time.seconds)

/** 12 小時制面板標題的字(與欄位同一份時間寫法,zh-TW「下午2:30」);24 小時制回 null,呼叫端照舊寫 HH:MM */
export function formatPanelTime(time: TimeOfDay, panel: TimePanelFormat, getFormatter: DateRangeFormatterFactory = defaultFactory): string | null {
  if (!panel.clock) return null
  return getFormatter(panel.locale, panel.timeOptions).format(timeOfDayDate(time))
}

/** 提示字的時間記號(與 24 小時的 `HH:MM` 同一套大寫記號) */
const PLACEHOLDER_TOKENS: Partial<Record<string, string>> = { hour: 'HH', minute: 'MM', second: 'SS' }

/**
 * 空白提示字的時間段【AI 推導 2026-11-26】:24 小時制照舊 `HH:MM` / `HH:MM:SS`;12 小時制照這個語系預設時間寫法的段落順序,
 * 時分秒換成 HH / MM / SS、上下午段換成兩個字並列 —— zh-TW「上午/下午HH:MM」、en-US「HH:MM AM/PM」。
 * V8 的 format() 把 ICU 在上下午前的 U+202F 換成一般空白(欄位裡看到的是一般空白),formatToParts 沒換 → 這裡同樣換成一般空白。
 */
export function timePlaceholder(panel: TimePanelFormat, showSeconds: boolean, getFormatter: DateRangeFormatterFactory = defaultFactory): string {
  if (!panel.clock) return showSeconds ? 'HH:MM:SS' : 'HH:MM'
  const { clock } = panel
  const parts = getFormatter(panel.locale, { ...resolveTimeFormatOptions(showSeconds), hourCycle: clock.hourCycle }).formatToParts(timeOfDayDate({ hours: PERIOD_SAMPLE_HOURS[0], minutes: 0, seconds: 0 }))
  return parts
    .map((part) => (part.type === 'dayPeriod' ? clock.periodLabels.join('/') : (PLACEHOLDER_TOKENS[part.type] ?? part.value.replace(/ /g, ' '))))
    .join('')
}
