/**
 * @internal — Calendar 月檢視的事件版面:資料語意、長條判定、車道、切段、「+N」計數、格內排序的唯一實作(純函式)。
 *
 * 不進任何出口(元件資料夾的 index 只轉出口 .tsx;root barrel 不收元件資料夾的 .ts),只給 Calendar 自己讀。
 * 格陣、「+N」清單、詳情都消費這一份,不得各算一份(meta-patterns M37:同一個 k、同一個排序、同一份旗標)。
 *
 * ── 消費的 SSOT ──
 * - spec refs: calendar.spec.md「資料語意」「跨日長條」「格內排序」「每格筆數與「+N」」、Cell 規則「隱藏週末」、「禁止事項」(不重造 date math)
 * - date math: date-fns(addDays / addHours / isBefore / startOfDay / subMilliseconds / differenceInCalendarDays / format)—— 逐日一律日曆日,不寫固定毫秒;
 *   詳情開始 / 結束兩欄與全天切換寫回事件的時刻一律是牆上時間字串("YYYY-MM-DDTHH:mm"),不拿毫秒加減
 * - i18n: Intl.Collator(標題排序,依 locale memo)
 * - 慣例: 開發期警告一律經 DS 開發提醒出口(`lib/dev-warnings.ts` 的 `process.env.NODE_ENV !== 'production'` + `dsDevWarn(代號, '[元件名] …')`;2026-12-11 BL-429)
 *
 * ── 輸入用結構型別 ──
 * 只讀 `CalendarLayoutEvent` 那四個欄位,不 import calendar.tsx(免循環 import);Calendar 的 `CalendarEvent` 天生符合,
 * 泛型 `E` 把原物件原樣帶回去(畫事件列、開詳情要用整筆)。
 *
 * ── 時區 ──
 * 一律以瀏覽器本地時間分日。第一段不開 `timeZone`【AI 推導】:只改時間字、不改分格會出現「時間寫 7/14 晚上、畫在 7/15 那格」,
 * 依 calendar.spec.md「四種檢視」那條「未實作的能力不預佔 API」等第二段一起定;本檔也不預留轉換參數。
 *
 * ── 判定表 ──
 * scripts/tests/test-calendar-layout.mjs(每條規則一格以上的判定表 + `--selftest` 每條規則一個突變,各自必紅)。
 */
import { addDays, addHours, differenceInCalendarDays, format, isBefore, startOfDay, subMilliseconds } from 'date-fns'
import { rangeConnectorSpan, type DateRangePart } from '../DatePicker/range-format'
import { dsDevWarn } from '../../lib/dev-warnings'

// ── 型別 ─────────────────────────────────────────────────────────────────────────────

/** 版面只讀這四個欄位。`end` 一律不含(calendar.spec.md「資料語意」;RFC 5545 §3.6.1 DTEND non-inclusive)。 */
export interface CalendarLayoutEvent {
  readonly title: string
  readonly start: string | Date
  readonly end: string | Date
  readonly allDay?: boolean
}

/** 'bar' = 長條(全天,或有時段且滿 24 小時,可橫跨多格);'timed' = 只畫在開始那天(有時段、未滿 24 小時,含過夜)。 */
export type CalendarEventKind = 'bar' | 'timed'

/**
 * 正規化後的一筆事件:每筆只解析一次,格陣、「+N」清單、詳情共用(`normalizeEvents` 產生)。
 * 時間戳(`*Ms`)只拿來比大小(calendar.spec.md「禁止事項」允許 hot path 用原生 timestamp 比較);天數一律 `differenceInCalendarDays`。
 */
export interface NormalizedCalendarEvent<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  /** 原物件(原樣帶回) */
  readonly event: E
  /** 開始那一刻 */
  readonly start: Date
  /** 結束那一刻(不含)。`start` 晚於 `end` 的異常資料已正規化成 `end = start`(零長度)。 */
  readonly end: Date
  /** 推斷後的全天:有寫 `allDay` 照寫的;沒寫時兩端都是「只有日期」的字串才算全天,Date 物件不推斷 */
  readonly allDay: boolean
  readonly kind: CalendarEventKind
  /** 畫在哪一天起(本地午夜) */
  readonly firstDay: Date
  /** 畫到哪一天(含,本地午夜)。'timed' = firstDay;零長度 = firstDay */
  readonly lastDay: Date
  readonly firstDayMs: number
  readonly lastDayMs: number
  /** firstDay 到 lastDay 的日曆天數(≥ 1)—— 格內排序「長的在上」量的就是它 */
  readonly dayCount: number
}

/**
 * 一段事件(格陣裡畫出來的一塊,或「+N」清單裡的一列)的延續資訊;`renderEventTile` 的第二個參數(calendar.spec.md「A11y 預設」)。
 * 五個欄位的定義【AI 推導】(規格只列了名字):
 *
 * | 欄位 | 為真的意思 | 給誰用 |
 * |---|---|---|
 * | `isStart` | 這一段含事件**真正的第一天** | 開頭那端圓角;為假 = 斷開端,一律直角(Q3(定)) |
 * | `isEnd` | 這一段含事件**真正的最後一天** | 結尾那端圓角;為假 = 斷開端,一律直角 |
 * | `continuesBefore` | 事件在**可見範圍之前**就開始了(格陣 = 看得見的第一天之前;清單 = 這一天之前) | 畫「延續自畫面外」(calendar.spec.md「跨日長條」換週切段那條) |
 * | `continuesAfter` | 事件在**可見範圍之後**才結束 | 畫「延續到畫面外」 |
 * | `isSegmentRepeat` | 這不是事件在畫面上畫出來的第一段(閱讀順序:週由上而下、同週由左而右) → 標題是重複的 | 標題照畫(「第二段起重複標題」);自訂內容要分辨時用 |
 *
 * 關係:`continuesBefore` 為真時 `isStart` 必為假(`continuesAfter` / `isEnd` 同理);反過來不成立 ——
 * `isStart` 為假而 `continuesBefore` 為假 = 真起點在畫面上別處:上一週列、同一列被「+N」切掉的那幾格、或被藏起來的日子。
 * 斷開端(直角)看的是 `isStart` / `isEnd`,不看 `continuesBefore` / `continuesAfter`(後者只是斷開的一種)。
 * 被「+N」切開後剩下的片段一樣畫標題、`isSegmentRepeat` 為真【AI 推導:只剩色塊沒有標題的片段讀不出是哪件事】;
 * 「+N」清單裡每筆只出現一次,`isSegmentRepeat` 恆為假。
 */
export interface CalendarEventSegment {
  readonly isStart: boolean
  readonly isEnd: boolean
  readonly continuesBefore: boolean
  readonly continuesAfter: boolean
  readonly isSegmentRepeat: boolean
}

/** 格陣裡畫出來的一塊。DOM 放在 `startCol` 那一格,寬度橫跨 `span` 個看得見的日子(calendar.spec.md「跨日長條」實作備註)。 */
export interface CalendarLayoutPiece<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  readonly entry: NormalizedCalendarEvent<E>
  /** 第幾條車道(0 起)= 事件區第幾列;同一事件在同一週的每一塊車道相同 */
  readonly lane: number
  /** 從這一週第幾個看得見的日子開始(0 起) */
  readonly startCol: number
  /** 橫跨幾個看得見的日子(≥ 1) */
  readonly span: number
  readonly segment: CalendarEventSegment
}

export interface CalendarLayoutCell<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  readonly day: Date
  /** m = 這一格最高佔用的車道 + 1(沒有事件 = 0)。看車道、不看筆數(總帳更正 #7) */
  readonly rowsNeeded: number
  /** N:大於 0 時第 `maxRows` 列(車道 maxRows − 1)換成「+N」;0 = 不出現「+N」(含剛好放滿) */
  readonly moreCount: number
  /** 畫在這一格上的塊(含從左邊橫跨過來的長條),依車道由上而下 —— 格內鍵盤順序與「指標底下那一格」用 */
  readonly pieces: readonly CalendarLayoutPiece<E>[]
}

export interface CalendarWeekLayout<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  /** 這一週看得見的日子(本地午夜,輸入原樣的順序) */
  readonly days: readonly Date[]
  /** 這一週畫出來的塊,依 startCol、再依車道 */
  readonly pieces: readonly CalendarLayoutPiece<E>[]
  readonly cells: readonly CalendarLayoutCell<E>[]
}

export interface CalendarMonthLayout<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  readonly weeks: readonly CalendarWeekLayout<E>[]
  /** 實際用的 k(≥ 1;`Infinity` = 不限) */
  readonly maxRows: number
}

/** 「+N」清單的一列:這一天的一筆事件,與以「這一天」為範圍算的延續資訊 */
export interface CalendarDayListEntry<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  readonly entry: NormalizedCalendarEvent<E>
  readonly segment: CalendarEventSegment
}

// ── 解析(calendar.spec.md「資料語意」時區那條:三種字串格式分開解析)──────────────────────────

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/

/** 「只有日期」的字串("YYYY-MM-DD")。Date 物件一律不是(它本身就是某一刻,看不出寫的人有沒有寫時刻)。 */
export function isDateOnlyString(value: string | Date): value is string {
  return typeof value === 'string' && DATE_ONLY.test(value)
}

/**
 * 事件的 start / end → Date。
 * - "YYYY-MM-DD"(只有日期)= 不帶時區的那一天 → 本地午夜(不走 `new Date(str)`:原生把它當 UTC 午夜,西半球會掉到前一天)
 * - "YYYY-MM-DDTHH:mm[:ss[.SSS]]"(不帶 offset)= 本地時間 → 用本地欄位建構(不交給各家引擎猜)
 * - 其他(帶 offset 或 `Z` 的絕對時間)→ `new Date(str)`;解析不了 = Invalid Date(`normalizeEvents` 會跳過並警告)
 * - Date 物件 → 複製一份(不讓版面改到 consumer 的物件)
 */
export function parseEventDate(value: string | Date): Date {
  if (value instanceof Date) return new Date(value.getTime())
  const dateOnly = DATE_ONLY.exec(value)
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  const local = LOCAL_DATE_TIME.exec(value)
  if (local) {
    const [, y, mo, d, h, mi, s, ms] = local
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? 0), Number((ms ?? '0').padEnd(3, '0')))
  }
  return new Date(value)
}

// ── 長條判定(Q7(定))──────────────────────────────────────────────────────────────────

/**
 * 標全天(一天或多天)→ 長條;有時段且**滿 24 小時** → 長條;未滿 24 小時(含過夜、午夜結束)→ 只畫在開始那天【Q7(定)】。
 * 「滿 24 小時」量實際經過的時間(`addHours` 加的是 24 個真實小時):日光節約那天的 00:00 → 隔天 00:00 只有 23 小時,不算長條;
 * 不可改成「加一個日曆日」(那是 24 ± 1 小時)。
 */
export function classifyEvent(start: Date, end: Date, allDay: boolean): CalendarEventKind {
  if (allDay) return 'bar'
  return !isBefore(end, addHours(start, 24)) ? 'bar' : 'timed'
}

// ── 正規化 ─────────────────────────────────────────────────────────────────────────────

/**
 * 每筆事件解析一次;異常資料照 calendar.spec.md「資料語意」處理並在開發期警告:
 * - `start` 晚於 `end` → 當成開始那一刻的零長度事件,畫在開始那天
 * - 全天事件 `end` 與 `start` 是同一刻(多半還在用「含」的資料)→ 警告;當零長度、畫在開始那天【AI 推導:比照上一條】
 * - start / end 解析不了 → 這筆不畫【AI 推導:沒有日子可放】
 *
 * 涵蓋的日子 = 與 [start, end) 有交集的每一天(end 不含,所以 22:00 → 隔天 00:00 只碰到開始那天);零長度 = 開始那天。
 * 'timed' 不論涵蓋幾天都只畫在開始那天。回傳順序 = 輸入順序(排序交給 `createEventComparator`)。
 */
export function normalizeEvents<E extends CalendarLayoutEvent>(events: readonly E[]): NormalizedCalendarEvent<E>[] {
  const out: NormalizedCalendarEvent<E>[] = []
  for (const event of events) {
    const start = parseEventDate(event.start)
    let end = parseEventDate(event.end)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      if (process.env.NODE_ENV !== 'production') {
        dsDevWarn('calendar/event-date-unparseable', `[Calendar] 事件「${event.title}」的 start / end 解析不了(收 "YYYY-MM-DD"、"YYYY-MM-DDTHH:mm"、帶 offset 或 Z 的時間、Date),這一筆不畫。`)
      }
      continue
    }
    const allDay = event.allDay ?? (isDateOnlyString(event.start) && isDateOnlyString(event.end))
    if (isBefore(end, start)) {
      if (process.env.NODE_ENV !== 'production') {
        dsDevWarn('calendar/event-start-after-end', `[Calendar] 事件「${event.title}」的 start 晚於 end,先當成開始那一刻的零長度事件、畫在開始那天。`)
      }
      end = start
    } else if (allDay && end.getTime() === start.getTime()) {
      if (process.env.NODE_ENV !== 'production') {
        dsDevWarn('calendar/all-day-end-not-exclusive', `[Calendar] 全天事件「${event.title}」的 end 與 start 相同:end 一律不含(RFC 5545),一天的全天事件 end 要寫隔天(例 start "2026-07-20"、end "2026-07-21")。先當成零長度、畫在開始那天。`)
      }
    }
    const kind = classifyEvent(start, end, allDay)
    const firstDay = startOfDay(start)
    const lastDay = kind === 'timed' || end.getTime() === start.getTime() ? firstDay : startOfDay(subMilliseconds(end, 1))
    out.push({
      event, start, end, allDay, kind, firstDay, lastDay,
      firstDayMs: firstDay.getTime(),
      lastDayMs: lastDay.getTime(),
      dayCount: differenceInCalendarDays(lastDay, firstDay) + 1,
    })
  }
  return out
}

// ── 格內排序(calendar.spec.md「格內排序」)──────────────────────────────────────────────────

const collators = new Map<string, Intl.Collator>()

/** 標題排序用的 Collator,依 locale 只建一次(建構子貴,排序時每次比較都會用到)。 */
export function getTitleCollator(locale: string): Intl.Collator {
  let collator = collators.get(locale)
  if (collator === undefined) {
    collator = new Intl.Collator(locale)
    collators.set(locale, collator)
  }
  return collator
}

/**
 * 同一天由上而下:(1) 開始日期早的在上;(2) 同一天開始的,長的在上(跨日長條因此在上);(3) 全天在有時段之前;
 * (4) 依開始時間;(5) 最後依標題(`locale` 的 Collator)。都一樣時維持輸入順序(Array#sort 穩定)。
 * 車道分配與「+N」清單用同一支【AI 推導】。
 */
export function createEventComparator(locale: string) {
  const collator = getTitleCollator(locale)
  return (a: NormalizedCalendarEvent, b: NormalizedCalendarEvent): number =>
    a.firstDayMs - b.firstDayMs ||
    b.dayCount - a.dayCount ||
    Number(b.allDay) - Number(a.allDay) ||
    a.start.getTime() - b.start.getTime() ||
    collator.compare(a.event.title, b.event.title)
}

// ── 月格版面 ───────────────────────────────────────────────────────────────────────────

interface Placement<E extends CalendarLayoutEvent> {
  readonly entry: NormalizedCalendarEvent<E>
  readonly lane: number
  /** 這一週涵蓋的第一個 / 最後一個看得見的欄(含) */
  readonly from: number
  readonly to: number
}

/** 最低的空車道:這條車道在 from…to 每一欄都還空著(calendar.spec.md「跨日長條」車道分配那條) */
function lowestFreeLane(occupied: boolean[][], from: number, to: number): number {
  for (let lane = 0; ; lane++) {
    const row = occupied[lane]
    if (row === undefined) return lane
    let free = true
    for (let col = from; col <= to; col++) {
      if (row[col]) {
        free = false
        break
      }
    }
    if (free) return lane
  }
}

/**
 * 一週的車道分配:依格內排序逐筆放進「它涵蓋的每一天都還空著」的最低車道,同一事件在這一週只有一條車道。
 * 只看得見的日子算數:只落在被藏日子(隱藏週末)的事件不佔車道、不畫(calendar.spec.md Cell 規則「隱藏週末」)。
 */
function placeWeek<E extends CalendarLayoutEvent>(dayMs: readonly number[], sorted: readonly NormalizedCalendarEvent<E>[]): Placement<E>[] {
  const occupied: boolean[][] = []
  const placements: Placement<E>[] = []
  const weekFirst = dayMs[0]
  const weekLast = dayMs[dayMs.length - 1]
  for (const entry of sorted) {
    if (entry.lastDayMs < weekFirst || entry.firstDayMs > weekLast) continue
    let from = 0
    while (from < dayMs.length && dayMs[from] < entry.firstDayMs) from++
    let to = dayMs.length - 1
    while (to >= 0 && dayMs[to] > entry.lastDayMs) to--
    if (from > to) continue
    const lane = lowestFreeLane(occupied, from, to)
    const row = (occupied[lane] ??= [])
    for (let col = from; col <= to; col++) row[col] = true
    placements.push({ entry, lane, from, to })
  }
  return placements
}

/**
 * 月格版面。
 * - `weeks`:每一週列**看得見的日子**(隱藏週末時已濾掉),依日期排序 —— 與格陣畫的同一份清單,不在這裡另判一次哪天被藏。
 *   相鄰兩欄差超過一天 = 中間有被藏的日子:長條在那裡切段(週五收、週一起,兩端直角)。
 * - `maxRows`:k = 一格放得下幾列(calendar.spec.md「每格筆數與「+N」」的算式由 Calendar 量格高後算好傳進來,本檔不量格高);
 *   小於 1 或 NaN 一律當 1,`Infinity` = 不限(全部畫)。
 * - `events`:`normalizeEvents` 的結果(格陣與「+N」清單共用同一份)。
 *
 * 每一格 m = 最高佔用車道 + 1:m ≤ k 全畫;m > k → 車道 0…k−2 照畫、第 k 列換「+N」、N = 這一格車道 ≥ k−1 的筆數
 *(那一列在這一格本來空著時 N = 1,有事件時 N ≥ 2)。同一條長條在放得下的格照畫、在溢出那格被「+N」取代(逐格切),
 * 被切開的那一端是斷開端。
 */
export function layoutMonth<E extends CalendarLayoutEvent>(options: {
  weeks: readonly (readonly Date[])[]
  events: readonly NormalizedCalendarEvent<E>[]
  maxRows: number
  locale: string
}): CalendarMonthLayout<E> {
  const k = Number.isNaN(options.maxRows) ? 1 : Math.max(1, Math.floor(options.maxRows))
  const sorted = [...options.events].sort(createEventComparator(options.locale))
  // 可見範圍 = 第一個看得見的日子 … 最後一個看得見的日子(continuesBefore / continuesAfter 的界線)
  const visible = options.weeks.flat()
  const rangeFirstMs = visible.length > 0 ? startOfDay(visible[0]).getTime() : 0
  const rangeLastMs = visible.length > 0 ? startOfDay(visible[visible.length - 1]).getTime() : 0
  const drawnBefore = new Set<NormalizedCalendarEvent<E>>()

  // 輸出的週與輸入一一對應(空的週照樣回一筆空版面,索引不錯位)
  const layouts = options.weeks.map((week): CalendarWeekLayout<E> => {
    if (week.length === 0) return { days: [], pieces: [], cells: [] }
    const days = week.map((day) => startOfDay(day))
    const dayMs = days.map((day) => day.getTime())
    // 與左邊那一欄是不是相連的日子(中間沒有被藏的日子)
    const joinsPrevious = days.map((day, col) => col > 0 && differenceInCalendarDays(day, days[col - 1]) === 1)
    const placements = placeWeek(dayMs, sorted)

    const rowsNeeded = days.map(() => 0)
    for (const p of placements) {
      for (let col = p.from; col <= p.to; col++) rowsNeeded[col] = Math.max(rowsNeeded[col], p.lane + 1)
    }
    const isDrawn = (col: number, lane: number) => rowsNeeded[col] <= k || lane <= k - 2

    const pieces: CalendarLayoutPiece<E>[] = []
    const emit = (p: Placement<E>, a: number, b: number) => {
      const isSegmentRepeat = drawnBefore.has(p.entry)
      drawnBefore.add(p.entry)
      pieces.push({
        entry: p.entry,
        lane: p.lane,
        startCol: a,
        span: b - a + 1,
        segment: {
          isStart: dayMs[a] === p.entry.firstDayMs,
          isEnd: dayMs[b] === p.entry.lastDayMs,
          continuesBefore: p.entry.firstDayMs < rangeFirstMs,
          continuesAfter: p.entry.lastDayMs > rangeLastMs,
          isSegmentRepeat,
        },
      })
    }
    for (const p of placements) {
      let runStart = -1
      for (let col = p.from; col <= p.to; col++) {
        if (!isDrawn(col, p.lane)) {
          if (runStart !== -1) emit(p, runStart, col - 1)
          runStart = -1
          continue
        }
        if (runStart !== -1 && !joinsPrevious[col]) {
          emit(p, runStart, col - 1)
          runStart = -1
        }
        if (runStart === -1) runStart = col
      }
      if (runStart !== -1) emit(p, runStart, p.to)
    }
    pieces.sort((x, y) => x.startCol - y.startCol || x.lane - y.lane)

    const cells = days.map((day, col): CalendarLayoutCell<E> => ({
      day,
      rowsNeeded: rowsNeeded[col],
      moreCount: rowsNeeded[col] > k ? placements.filter((p) => p.from <= col && col <= p.to && p.lane >= k - 1).length : 0,
      pieces: pieces.filter((piece) => piece.startCol <= col && col < piece.startCol + piece.span).sort((x, y) => x.lane - y.lane),
    }))
    return { days, pieces, cells }
  })
  return { weeks: layouts, maxRows: k }
}

// ── 週 / 日時間格的一天(calendar-views.spec.md「重疊與「+N」」【OVERLAP(定)、MORE-BLOCK(定)】)────────────────────────
// 塞法照 FullCalendar `eventMaxStack`(研究 9.3 原始碼逐行):每一天各自算 → 排序 → 依序放進最左邊空著的一道(只相接不算重疊)→
// 一組(連鎖重疊)要的道數放不下時讓出一道貼最右放「+N」、道號 ≥ 上限的整筆收起 → 收起的依重疊連鎖併組、一組一個「+N」。
// 上限依欄寬算(不照 FullCalendar 寫死的數字):放得下的道數 = ⌊(欄寬 − 讓出的那一道) ÷ 一道最窄⌋,至少 1。
// 讓出的那一道寬 = 「+N」的內容寬(由 Calendar 量字寬後以 `moreWidth(N)` 交進來;本檔不量字),同一組裡取最寬那一顆。
// 只收「有時段、未滿 24 小時」的事件('timed');長條('bar')在全天列。過夜事件分兩天畫,各天只算那一天的部分。
// 分鐘一律是牆上時間(那一刻的時、分),不是離午夜的實際分鐘數 —— 日光節約那天 03:00 仍畫在 3 點那一格(同格子的刻度)。

/** 一天的分鐘數(牆上時間;刻度 0–24 時) */
export const CALENDAR_DAY_MINUTES = 24 * 60

/** 時間格裡畫出來的一塊(某一筆事件在這一天的那一段) */
export interface CalendarTimePiece<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  readonly entry: NormalizedCalendarEvent<E>
  /**
   * 這一天裡的開始 / 結束(牆上分鐘;結束至少 = 開始 + 最短畫的長度)。開始 0–1439;結束可以超過 1440:
   * 23:30 之後開始的短事件撐到最短長度時畫過 24:00 那條線,不壓回 24:00【MIDNIGHT-EXTEND(定)】(時間格在底下多留那一段,calendar-time-grid.tsx)。
   */
  readonly startMinute: number
  readonly endMinute: number
  /** 第幾道(0 起,最左 = 0) */
  readonly lane: number
  /** 這一組平分成幾道(看得見的道數) */
  readonly lanes: number
  /** 這一組讓出給「+N」的寬(px;0 = 全部放得下、沒有讓) */
  readonly reserve: number
  readonly segment: CalendarEventSegment
}

/** 一個「+N」:一組被收起來的事件(只相接的不併) */
export interface CalendarTimeMore<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  /** 被收起的事件,順序同塞法的排序 */
  readonly entries: readonly NormalizedCalendarEvent<E>[]
  /** 這一組的時間聯集(牆上分鐘) */
  readonly startMinute: number
  readonly endMinute: number
  /** 這一組所在那一群讓出的寬(px)= 「+N」那一道的寬 */
  readonly reserve: number
}

export interface CalendarTimeDayLayout<E extends CalendarLayoutEvent = CalendarLayoutEvent> {
  readonly pieces: readonly CalendarTimePiece<E>[]
  readonly more: readonly CalendarTimeMore<E>[]
}

const wallMinute = (date: Date) => date.getHours() * 60 + date.getMinutes()

/**
 * 一天一欄的版面。`columnWidth` = 這一欄放事件的寬(px;還沒量到 = `Infinity`,全部並排);`minLaneWidth` = 一道最窄(60,
 * calendar-geometry.ts `CALENDAR_NARROW_COLUMN_MAX_PX`);`moreWidth(n)` = 寫「+n」的那一道要多寬(px,含左右縫);
 * `minMinutes` = 最短畫多長(零長度的截止時刻也看得到一條;撐出來的結束可以過 24:00,不壓回【MIDNIGHT-EXTEND(定)】);`rangeFirstDay` / `rangeLastDay` = 這一段看得見的第一天 / 最後一天(延續旗標的界線)。
 */
export function layoutTimeDay<E extends CalendarLayoutEvent>(options: {
  day: Date
  events: readonly NormalizedCalendarEvent<E>[]
  locale: string
  columnWidth: number
  minLaneWidth: number
  moreWidth: (count: number) => number
  minMinutes: number
  rangeFirstDay: Date
  rangeLastDay: Date
}): CalendarTimeDayLayout<E> {
  const dayStart = startOfDay(options.day)
  const nextDay = addDays(dayStart, 1)
  const rangeStart = startOfDay(options.rangeFirstDay)
  const rangeEnd = addDays(startOfDay(options.rangeLastDay), 1)
  const collator = getTitleCollator(options.locale)

  // 這一天裡的每一段(只收 'timed';零長度的只在開始那天)
  type Seg = { entry: NormalizedCalendarEvent<E>; start: number; end: number; lane: number; segment: CalendarEventSegment }
  const segs: Seg[] = []
  for (const entry of options.events) {
    if (entry.kind !== 'timed') continue
    const zero = entry.end.getTime() === entry.start.getTime()
    const inDay = zero
      ? !isBefore(entry.start, dayStart) && isBefore(entry.start, nextDay)
      : isBefore(entry.start, nextDay) && isBefore(dayStart, entry.end)
    if (!inDay) continue
    const startsHere = !isBefore(entry.start, dayStart)
    const endsHere = !isBefore(nextDay, entry.end)
    const start = startsHere ? wallMinute(entry.start) : 0
    const rawEnd = endsHere && !zero && entry.end.getTime() !== nextDay.getTime() ? wallMinute(entry.end) : zero ? start : CALENDAR_DAY_MINUTES
    // 撐到最短長度後不壓回 24:00【MIDNIGHT-EXTEND(定)】:23:30 之後開始的照樣一整行字,畫過 24:00 那條線(2026-12-09 前壓回 24:00、字被裁掉)
    const end = Math.max(rawEnd, start + options.minMinutes)
    segs.push({
      entry, start, end, lane: 0,
      segment: {
        isStart: startsHere,
        isEnd: endsHere,
        continuesBefore: isBefore(entry.start, rangeStart),
        continuesAfter: isBefore(rangeEnd, entry.end),
        isSegmentRepeat: !startsHere && !isBefore(entry.start, rangeStart),
      },
    })
  }
  // 排序 = FullCalendar `eventOrder: 'start,-duration,allDay,title'`(同月格「格內排序」:開始早的在前 → 長的在前 → 標題)
  segs.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start) || collator.compare(a.entry.event.title, b.entry.event.title))

  // 最左邊空著的一道:那一道每一筆都不跟它重疊(只相接不算:a 結束 = b 開始不碰)
  const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && b.start < a.end
  const laneEnds: Seg[][] = []
  for (const seg of segs) {
    let lane = 0
    while (laneEnds[lane]?.some((other) => overlaps(other, seg))) lane++
    ;(laneEnds[lane] ??= []).push(seg)
    seg.lane = lane
  }

  // 連鎖重疊成一組(依開始時間掃:開始早於這一組目前的結束 = 同一組;只相接 = 新的一組)
  const clusters: Seg[][] = []
  let clusterEnd = -1
  for (const seg of segs) {
    if (clusters.length > 0 && seg.start < clusterEnd) clusters[clusters.length - 1].push(seg)
    else clusters.push([seg])
    clusterEnd = Math.max(seg.start < clusterEnd ? clusterEnd : 0, seg.end)
  }

  /** 被收起的依重疊連鎖併組(只相接不併) */
  const groupHidden = (hidden: Seg[]) => {
    const groups: Seg[][] = []
    let end = -1
    for (const seg of hidden) {
      if (groups.length > 0 && seg.start < end) groups[groups.length - 1].push(seg)
      else groups.push([seg])
      end = Math.max(groups[groups.length - 1].length > 1 ? end : 0, seg.end)
    }
    return groups
  }
  const fits = (width: number) => Math.max(1, Math.floor(width / options.minLaneWidth))

  const pieces: CalendarTimePiece<E>[] = []
  const more: CalendarTimeMore<E>[] = []
  for (const cluster of clusters) {
    const need = Math.max(...cluster.map((seg) => seg.lane)) + 1
    if (!(Number.isFinite(options.columnWidth)) || need <= fits(options.columnWidth)) {
      for (const seg of cluster) pieces.push({ entry: seg.entry, startMinute: seg.start, endMinute: seg.end, lane: seg.lane, lanes: need, reserve: 0, segment: seg.segment })
      continue
    }
    // 讓出的那一道寬 = 「+N」的內容寬;先用這一組最多可能收起的筆數估,算出上限後再用實際的「+N」重算,上限變大就再收一次(至多三輪,寬只會變窄)
    let reserve = options.moreWidth(cluster.length - 1)
    let cap = fits(options.columnWidth - reserve)
    let groups = groupHidden(cluster.filter((seg) => seg.lane >= cap))
    for (let round = 0; round < 3; round++) {
      const actual = Math.max(...groups.map((group) => options.moreWidth(group.length)))
      const nextCap = fits(options.columnWidth - actual)
      reserve = actual
      if (nextCap <= cap) break
      cap = Math.min(nextCap, need)
      groups = groupHidden(cluster.filter((seg) => seg.lane >= cap))
      if (groups.length === 0) { reserve = 0; break }
    }
    const lanes = Math.min(cap, need)
    for (const seg of cluster) {
      if (seg.lane < cap) pieces.push({ entry: seg.entry, startMinute: seg.start, endMinute: seg.end, lane: seg.lane, lanes, reserve, segment: seg.segment })
    }
    for (const group of groups) {
      more.push({
        entries: group.map((seg) => seg.entry),
        startMinute: Math.min(...group.map((seg) => seg.start)),
        endMinute: Math.max(...group.map((seg) => seg.end)),
        reserve,
      })
    }
  }
  return { pieces, more }
}

// ── 「+N」清單(一天)────────────────────────────────────────────────────────────────────

/**
 * 這一天的全部事件(含格內已畫出來的),順序同格內排序;延續資訊以「這一天」為範圍算兩端
 *(這一天之前 / 之後還有 = 斷開端,一律直角;calendar.spec.md「「+N」清單浮層」內容那段)。
 */
export function layoutDay<E extends CalendarLayoutEvent>(options: {
  day: Date
  events: readonly NormalizedCalendarEvent<E>[]
  locale: string
}): CalendarDayListEntry<E>[] {
  const dayMs = startOfDay(options.day).getTime()
  return options.events
    .filter((entry) => entry.firstDayMs <= dayMs && dayMs <= entry.lastDayMs)
    .sort(createEventComparator(options.locale))
    .map((entry) => ({
      entry,
      segment: {
        isStart: entry.firstDayMs === dayMs,
        isEnd: entry.lastDayMs === dayMs,
        continuesBefore: entry.firstDayMs < dayMs,
        continuesAfter: entry.lastDayMs > dayMs,
        isSegmentRepeat: false,
      },
    }))
}

// ── 詳情浮層的開始 / 結束兩欄與「全天」切換(calendar.spec.md「事件詳情浮層」內文欄位「開始 / 結束」「全天」、切換全天【Q16(定)】)──────────────
// 詳情的開始、結束各是一個 DatePicker(2026-12-08 BL-353 前是一個 DatePicker.Range;值 = 本地、不帶 offset 的字串;全天時只有日期、結束日「含」);事件的 end 一律「不含」,
// 進出在這裡換算一天(calendar.tsx 不另算)。寫回事件的值一律是本地牆上時間字串:"YYYY-MM-DD"(全天)/ "YYYY-MM-DDTHH:mm"(有時段),
// 與 CalendarEvent.start / end 收的格式同一套(parseEventDate);原值帶 offset 的,改過之後變成本地時間字串【AI 推導】。

/** 詳情開始 / 結束兩欄的值:[開始, 結束](全天 = 只有日期、結束日含;有時段 = 本地時刻) */
export type CalendarDetailRange = [string, string]

/** 開始 / 結束兩欄、全天切換寫回事件的欄位(詳情交給 `onEventChange` 的 patch 裡時間那一部分) */
export interface CalendarTimePatch {
  start: string
  end: string
  allDay: boolean
}

/**
 * 切成全天之前記下的時間 —— **UI 記憶,不是事件資料**(calendar.spec.md「禁止事項」第 2 條:事件資料不存在元件裡;這份只用來切回時還原,
 * 期限 = Calendar 存活期間【AI 推導】)。`endDayOffset` = 結束那一天離開始那一天幾個日曆日(過夜 = 1)。
 */
export interface CalendarRememberedTimes {
  startTime: string
  endTime: string
  endDayOffset: number
}

/** 原本就是全天的事件切成有時段:開始日 09:00 起、長度一小時【Q16(定);一小時為 AI 推導】—— 牆上時間,不是加毫秒 */
export const CALENDAR_DEFAULT_START_HOUR = 9
export const CALENDAR_DEFAULT_DURATION_HOURS = 1

const dayString = (date: Date) => format(date, 'yyyy-MM-dd')
const minuteString = (date: Date) => format(date, "yyyy-MM-dd'T'HH:mm")
const hourString = (hour: number) => `${String(hour).padStart(2, '0')}:00`

type DetailTimeSource = Pick<NormalizedCalendarEvent, 'allDay' | 'start' | 'end' | 'firstDay' | 'lastDay'>

/** 一筆正規化後的事件 → 詳情開始 / 結束兩欄的值(全天:畫出來的第一天 – 最後一天〔含〕;有時段:開始 – 結束那一刻) */
export function detailRangeOf(entry: DetailTimeSource): CalendarDetailRange {
  return entry.allDay ? [dayString(entry.firstDay), dayString(entry.lastDay)] : [minuteString(entry.start), minuteString(entry.end)]
}

/** 詳情開始 / 結束兩欄改完的值 → 寫回事件的時間欄位(全天:結束日含 → end 不含,加一個日曆日) */
export function rangeToTimePatch(range: CalendarDetailRange, allDay: boolean): CalendarTimePatch {
  if (!allDay) return { start: range[0], end: range[1], allDay: false }
  const lastDay = parseEventDate(range[1].slice(0, 10))
  return { start: range[0].slice(0, 10), end: dayString(addDays(lastDay, 1)), allDay: true }
}

// ── 詳情的「開始」「結束」兩欄(2026-12-08 BL-353;calendar.spec.md「事件詳情浮層」內文欄位「開始 / 結束」)──────────────
// 起訖拆成兩欄後,每一欄各自提交一端(2026-12-08 前是一個 DatePicker.Range 兩端一起選)。另一端怎麼跟:
// - 改開始 = 整筆移過去、長度不變(結束跟著移)—— user 2026-12-12 定案(calendar-decision-ledger.spec.md DT-START-SHIFT(定)):
//   只限行事曆事件(長度是事件本身的一部分,改開始 = 改期);一般日期區間(DatePicker.Range)兩端各自獨立、另一端不動,不外推;
// - 改結束 = 只改結束【AI 推導】;早於開始 = 回 null(不交回;詳情用它判斷「留在編輯中、結束欄標錯」,calendar-event-detail.tsx;結束欄的日曆另把開始日之前畫成不可選)。
// 長度用牆上時間算(日曆日 + 一天裡的分鐘),不用毫秒差 —— 日光節約那天也是原本的幾點到幾點(本檔「逐日計算一律用日曆日」)。

const minutesOfDay = (date: Date) => date.getHours() * 60 + date.getMinutes()
const MINUTES_PER_DAY = 24 * 60

/** 詳情「開始」欄改完 → 寫回的時間欄位:整筆移到新的開始、長度不變(全天:天數不變;有時段:牆上時間的長度不變) */
export function startChangePatch(range: CalendarDetailRange, allDay: boolean, nextStart: string): CalendarTimePatch {
  if (allDay) {
    const first = parseEventDate(range[0].slice(0, 10))
    const last = parseEventDate(range[1].slice(0, 10))
    const day = parseEventDate(nextStart.slice(0, 10))
    return rangeToTimePatch([dayString(day), dayString(addDays(day, differenceInCalendarDays(last, first)))], true)
  }
  const start = parseEventDate(range[0])
  const end = parseEventDate(range[1])
  const nextStartAt = parseEventDate(nextStart)
  const length = differenceInCalendarDays(end, start) * MINUTES_PER_DAY + minutesOfDay(end) - minutesOfDay(start)
  const total = minutesOfDay(nextStartAt) + length
  const endDay = addDays(parseEventDate(dayString(nextStartAt)), Math.floor(total / MINUTES_PER_DAY))
  const endMinutes = ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const hh = String(Math.floor(endMinutes / 60)).padStart(2, '0')
  const mm = String(endMinutes % 60).padStart(2, '0')
  return { start: minuteString(nextStartAt), end: `${dayString(endDay)}T${hh}:${mm}`, allDay: false }
}

/** 詳情「結束」欄改完 → 只改結束(全天:結束日「含」→ end「不含」);早於開始 → null(不交回) */
export function endChangePatch(range: CalendarDetailRange, allDay: boolean, nextEnd: string): CalendarTimePatch | null {
  if (allDay) {
    const first = range[0].slice(0, 10)
    const last = nextEnd.slice(0, 10)
    return last < first ? null : rangeToTimePatch([first, last], true)
  }
  const start = parseEventDate(range[0])
  const end = parseEventDate(nextEnd)
  return end.getTime() < start.getTime() ? null : { start: minuteString(start), end: minuteString(end), allDay: false }
}

/**
 * 切換「全天」【Q16(定)】:
 * - 有時段 → 全天:只留日期(畫出來的第一天 – 最後一天),記住原本的時間(回傳 `remember`,呼叫端存在 Calendar 存活期間的記憶裡);
 * - 全天 → 有時段:有記得 → 開始日 + 記得的時間(結束日 = 開始日 + 記得的日數差);沒有 → 開始日 09:00 起一小時。
 * 呼叫端一律傳**當下最新**的那一筆(就地編輯延一拍的提交不會把剛改的值蓋掉)。
 */
export function toggleAllDayPatch(
  entry: DetailTimeSource,
  nextAllDay: boolean,
  remembered?: CalendarRememberedTimes | null,
): { patch: CalendarTimePatch; remember: CalendarRememberedTimes | null } {
  if (nextAllDay) {
    const remember = entry.allDay
      ? null
      : { startTime: format(entry.start, 'HH:mm'), endTime: format(entry.end, 'HH:mm'), endDayOffset: differenceInCalendarDays(entry.end, entry.start) }
    return { patch: rangeToTimePatch([dayString(entry.firstDay), dayString(entry.lastDay)], true), remember }
  }
  const day = dayString(entry.firstDay)
  if (remembered) {
    const endDay = dayString(addDays(entry.firstDay, remembered.endDayOffset))
    return { patch: { start: `${day}T${remembered.startTime}`, end: `${endDay}T${remembered.endTime}`, allDay: false }, remember: null }
  }
  return {
    patch: {
      start: `${day}T${hourString(CALENDAR_DEFAULT_START_HOUR)}`,
      end: `${day}T${hourString(CALENDAR_DEFAULT_START_HOUR + CALENDAR_DEFAULT_DURATION_HOURS)}`,
      allDay: false,
    },
    remember: null,
  }
}

// ── 點事件的去向(2026-11-29;calendar.spec.md「日期格與事件方塊:可點或唯讀」)──────────────────────────────
// 可點的一筆點了開內建詳情,還是交給產品的 `onEventClick`:有 `eventDetail`、而且 `shouldOpenDetail` 沒有把這一筆排除 → 內建詳情;
// 其餘 → `onEventClick`(型別層保證這時它一定在)。唯讀(`readOnlyEvents` / 單筆 `readOnly`)在呼叫這一支之前就擋掉了(calendar.tsx eventModeOf)。
// 只看明示的參數:`shouldOpenDetail` 不傳 = 全部開內建詳情(M23(f):不看 `onEventClick` 有沒有傳)。判定表:scripts/tests/test-calendar-layout.mjs R1–R5。

/** 開不開內建詳情:hasDetail = 有沒有傳 `eventDetail`;shouldOpenDetail = 依事件分流的那一支(沒傳 = 全部開) */
export function calendarEventOpensDetail<E>(event: E, hasDetail: boolean, shouldOpenDetail: ((event: E) => boolean) | undefined): boolean {
  if (!hasDetail) return false
  return shouldOpenDetail ? shouldOpenDetail(event) : true
}

// ── 事件的來源(2026-12-01,BL-112 / BL-127;calendar-parts.spec.md「來源」)──────────────────────────────────
// 來源 = 事件從哪裡來(某本行事曆、任務、公司活動);事件以 `eventSourceId` 指向 `eventSources` 裡的一筆。DS 只管機制(這三支),
// 有哪些來源、資料從哪來、誰能動由產品定。三支都是純函式,calendar.tsx 只經它們判斷(判定表 scripts/tests/test-calendar-layout.mjs S1–S4)。

/**
 * 顯示 / 隱藏:`visibility[id] === false` 的來源,它的事件不畫;沒有來源、或來源沒寫在 visibility 裡的照畫(沒寫 = 顯示,
 * 同 DataTable 欄位顯示 `columnVisibility` 的「沒寫 = 顯示」)。沒有任何一筆被藏時回傳原陣列(下游 memo 不重算)。
 */
export function eventsWithVisibleSources<E extends { eventSourceId?: string }>(
  events: readonly E[],
  visibility: Readonly<Record<string, boolean>> | undefined,
): readonly E[] {
  if (!visibility) return events
  const shown = events.filter((event) => event.eventSourceId === undefined || visibility[event.eventSourceId] !== false)
  return shown.length === events.length ? events : shown
}

/** 顏色:事件自己指定的(含類別帶來的 `color`;`null` = 沒有,清空類別後就是)> 來源的顏色 > 都沒有(呼叫端再落到預設 blue)。MUI X / FullCalendar 同一個順序。 */
export function calendarEventColor<C>(eventColor: C | null | undefined, source: { color?: C } | undefined): C | undefined {
  return eventColor ?? source?.color
}

/**
 * 色條(BAR)(user 2026-12-01 定 CLICKUP-BAR,BL-161;calendar.spec.md「事件的兩種長相」):色條永遠代表來源 ——
 * - `color`:有所屬來源 → 來源的顏色(來源沒設色 → undefined,呼叫端落到 blue = 來源清單勾選框的預設色;類別色不蓋過它);
 *   沒有所屬來源(產品沒用來源)→ 照舊事件自己的顏色(→ 都沒有 = blue)。
 * - `onFill`:有底色的長相(長條、時間格淡底方塊)要不要在字前面畫這條 —— 只有屬於某個來源時畫;沒有來源照舊不畫(底色就是事件的顏色)。
 *   沒有底色的長相(有時段的透明列)一律畫,顏色照 `color`。
 * 底色另由 `calendarEventColor` 決定(類別色 → 來源色 → blue),兩者分開:有類別時底色與色條不同色系,沒類別時同色系。判定表 scripts/tests/test-calendar-layout.mjs S6。
 */
export function calendarEventBar<C>(eventColor: C | null | undefined, source: { color?: C } | undefined): { color: C | undefined; onFill: boolean } {
  return source ? { color: source.color, onFill: true } : { color: eventColor ?? undefined, onFill: false }
}

/** 週 / 日 / 議程的工具列標題要寫什麼(`calendarPeriodTitle` 的回傳;字由呼叫端用 locale 的 Intl 排) */
export type CalendarPeriodTitle =
  | { kind: 'day'; date: Date }
  | { kind: 'month'; date: Date }
  | { kind: 'monthRange'; start: Date; end: Date }

/**
 * 週 / 日 / 議程的工具列標題(user 2026-12-02 定 TITLE-MONTH;calendar-views.spec.md「工具列」標題):
 * 日 = 那一天的年月日(不寫星期,欄頭已有);週 / 議程 = 這一段的年月(日期在欄頭 / 每一天的標題上)——
 * 第一天與最後一天同年同月 → 一個月份;跨兩個月(含跨年)→ 月份區間(呼叫端用 Intl formatRange,寫法照語系 ICU)。
 * 月檢視不走這裡(照舊年月)。`days` 空(隱藏週末後一天都不剩)= referenceDate 那個月。判定表 scripts/tests/test-calendar-layout.mjs S7。
 */
export function calendarPeriodTitle(view: 'week' | 'day' | 'agenda', days: readonly Date[], referenceDate: Date): CalendarPeriodTitle {
  if (view === 'day') return { kind: 'day', date: referenceDate }
  if (days.length === 0) return { kind: 'month', date: referenceDate }
  const start = days[0], end = days[days.length - 1]
  return start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()
    ? { kind: 'month', date: start }
    : { kind: 'monthRange', start, end }
}

/**
 * 月份區間標題的字(週 / 議程跨月;`formatter` = 月份標題那一支 `{ year: 'numeric', month: 'long' }`)。
 * 字樣規則【AI 推導,依前例:calendar-formatters.ts 長條讀屏日期「不用 formatRange:zh-TW 的區間會換成數字樣式、與單日不一致」、
 * `../DatePicker/range-format.ts` `formatRangeWithDateSegment`「日期段分屬兩端 → 兩端各自整段寫,中間接 Intl 這個語系的區間連接字」】:
 * 區間的字樣要與單一月份標題一致 ——
 * - Intl formatRange 排出來的每一段(年 / 月與字面字,區間連接字除外)都與該端單一月份標題的同一段相同 → 照 formatRange(en-US「July – August 2026」);
 * - 有任何一段不同(zh-TW / ja-JP 的區間換成數字式「2026/7至2026/8」)→ 兩端各用單一月份標題整段寫,中間接 Intl 這個語系的區間連接字
 *   (`rangeConnectorSpan`,不寫死「至」「–」):zh-TW「2026年7月至2026年8月」、ja-JP「2026年7月～2026年8月」。
 * 同一個月(沒有起訖之分)= 照 formatRange(就是單一月份標題)。執行環境沒有 formatRangeToParts → 兩端各寫、中間「 – 」(同 calendar-formatters.ts formatRangeText 的退路)。
 * 判定表 scripts/tests/test-calendar-layout.mjs S8(zh-TW / en-US / ja-JP × 同月 / 跨月 / 跨年)。
 */
export function calendarMonthRangeText(formatter: Intl.DateTimeFormat, start: Date, end: Date): string {
  const capable = formatter as Intl.DateTimeFormat & { formatRangeToParts?: (startDate: Date, endDate: Date) => DateRangePart[] }
  if (typeof capable.formatRangeToParts !== 'function') return `${formatter.format(start)} – ${formatter.format(end)}`
  const parts = capable.formatRangeToParts(start, end)
  const connector = rangeConnectorSpan(parts)
  if (connector === null) return parts.map((part) => part.value).join('')
  const startParts = formatter.formatToParts(start), endParts = formatter.formatToParts(end)
  const literals = new Set([...startParts, ...endParts].filter((part) => part.type === 'literal').map((part) => part.value))
  const sameStyle = parts.every((part, index) => {
    if (index > connector.from && index < connector.to) return true
    if (part.type === 'literal') return literals.has(part.value)
    const valueIn = (side: Intl.DateTimeFormatPart[]) => side.find((p) => p.type === part.type)?.value
    if (part.source === 'startRange') return valueIn(startParts) === part.value
    if (part.source === 'endRange') return valueIn(endParts) === part.value
    return valueIn(startParts) === part.value || valueIn(endParts) === part.value
  })
  return sameStyle ? parts.map((part) => part.value).join('') : `${formatter.format(start)}${connector.text}${formatter.format(end)}`
}

/** 唯讀:整個月曆唯讀(`readOnlyEvents`)、這一筆唯讀,或它的來源整本唯讀(訂閱來的、沒有編輯權限的) */
export function calendarEventIsReadOnly(
  event: { readOnly?: boolean },
  source: { readOnly?: boolean } | undefined,
  readOnlyEvents: boolean | undefined,
): boolean {
  return readOnlyEvents === true || event.readOnly === true || source?.readOnly === true
}

// ── 檢視的順序與預設(calendar-views.spec.md「API」views;BL-435,user 2026-12-11 採乙 + 「預設開月、沒有月才開第一個」)──

/** 檢視依時間跨度由小到大(日 → 週 → 月),議程放最後;views 的順序照這個先後(停用的項目一樣算) */
export const CALENDAR_VIEW_ORDER = ['day', 'week', 'month', 'agenda'] as const

/**
 * views 的順序對不對(產品照陣列決定畫的順序,DS 不自動排序;排錯 → 開發提醒,寫錯類):
 * 後一項排在前一項之前(照 CALENDAR_VIEW_ORDER)就是排錯,回該怎麼排;排對 → null。同一種寫兩次不在這條規則裡。
 */
export function calendarViewsOrderProblem(views: readonly string[]): { expected: string[] } | null {
  const rank = (view: string) => CALENDAR_VIEW_ORDER.indexOf(view as (typeof CALENDAR_VIEW_ORDER)[number])
  for (let i = 1; i < views.length; i++) {
    if (rank(views[i]) < rank(views[i - 1])) return { expected: [...views].sort((a, b) => rank(a) - rank(b)) }
  }
  return null
}

/**
 * 沒寫 defaultView 也沒受控 view 時開哪一個,也是 view 指到停用 / 不在 views 裡的項目時改畫的那一個:
 * views 裡有月、而且月沒停用 → 月;否則第一個沒停用的;全部停用(違反契約)→ 第一項,不讓畫面空掉。
 */
export function calendarDefaultView<V extends string>(options: readonly { view: V; disabled: boolean }[]): V | undefined {
  return options.find((item) => item.view === 'month' && !item.disabled)?.view ?? options.find((item) => !item.disabled)?.view ?? options[0]?.view
}
