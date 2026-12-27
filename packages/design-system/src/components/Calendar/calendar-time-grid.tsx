// @internal — Calendar 內部的週 / 日時間格(calendar-views.spec.md「週 / 日檢視」;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 calendar.tsx 用。
import * as React from 'react'
import { flushSync } from 'react-dom'
import { addDays, format } from 'date-fns'
import { cn } from '@/lib/utils'
import { useOncePer } from '@/design-system/hooks/use-once-per'
import { isEscapeForControl } from '@/design-system/lib/overlay-escape'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { isLaidOut } from '@/design-system/lib/when-laid-out'
import type { CategoricalColor } from '@/design-system/tokens/categorical-color'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import {
  CALENDAR_ALL_DAY_MAX_ROWS,
  CALENDAR_DEFAULT_SCROLL_TIME,
  CALENDAR_NARROW_COLUMN_MAX_PX,
  CALENDAR_PX_PER_MINUTE,
  CALENDAR_SLOT_HEIGHT_PX,
  CALENDAR_SLOT_MINUTES,
  CALENDAR_SLOTS_PER_DAY,
  CALENDAR_TIME_EVENT_MIN_MINUTES,
  calendarFontOf,
  calendarMoreBlockWidth,
  calendarPastMidnightPx,
  calendarTextRuler,
  calendarTitleOnlyMaxPx,
  calendarTimeBlockBox,
} from './calendar-geometry'
import {
  CALENDAR_DAY_MINUTES,
  layoutDay,
  layoutMonth,
  layoutTimeDay,
  parseEventDate,
  type CalendarEventSegment,
  type CalendarLayoutPiece,
  type NormalizedCalendarEvent,
} from './calendar-layout'
import { CalendarMoreList } from './calendar-more-list'
import { MonthEventPiece, type EventPieceMode } from './calendar-event-piece'
import { CALENDAR_OWN_CLICK, calendarSlotKey, cellAtPoint, nearestShownDay, closeOtherMoreList } from './calendar-grid-helpers'
import { DATE_BOX_LAYOUT } from './calendar-month-grid'
import type { CalendarEvent, CalendarLabels } from './calendar-props'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - components: [ScrollArea(時間格捲動區), Skeleton(載入中), Popover(「+N」清單,經 ./calendar-more-list.tsx)]
 * - tokens: --tag-height-md(全天列列高), --divider(格線), --info(今天 / 現在時間線), --fg-secondary(星期列與時間欄的字),
 *   --calendar-gap / --calendar-text-inset / --calendar-time-inset-x / --calendar-now-line-w(calendar-geometry.ts 元件內變數)
 * - 幾何: ./calendar-geometry.ts(格高 29、每分鐘幾 px、全天列上限、「+N」方塊寬、方塊上緣與高 calendarTimeBlockBox、24:00 底下多留 calendarPastMidnightPx)
 * - 版面: ./calendar-layout.ts layoutTimeDay(每一天一欄)/ layoutMonth(全天列)/ layoutDay(「+N」清單)
 * - spec refs: calendar-views.spec.md「週 / 日檢視」「時間欄」「星期列」「事件方塊」「重疊與「+N」」「現在時間線」「鍵盤」;
 *   keyboard-model-canonical.md「進格用什麼鍵」
 */

// ── 週 / 日時間格(calendar-views.spec.md「週 / 日檢視」)────────────────────────────────────────────────────────────
// 格陣 = 星期列 + 全天列(兩列都在捲動區外,同月格星期列不跟著捲)+ 時間格(48 格半小時,在 ScrollArea 裡捲)。三塊各是一個 CSS grid,
// 欄 = 時間欄(max-content)+ 每一天一欄;三塊的時間欄都放同一份不可見的最寬字(TimeColumnSizer),欄寬因此對齊:
// 欄寬 = 8 + 最寬刻度字 + 8 + 格線 1(8 = 格子內距 4 + 字的內距 4,同月格事件文字的兩層內距;calendar-views.spec.md「時間欄」,
// 2026-11-29 前是左右各 4 —— 「照週數欄同一套」視覺上不成立:週數字在 24 框裡置中,離格線約 7.3)。
// 事件方塊的 DOM 放在開始那一格、絕對定位畫過後面幾格(同月格長條「DOM 在第一格」)。

/** 時間格的一列:'head' = 星期列(日期鈕)、'allday' = 全天列、數字 = 第幾格(半小時,0–47) */
type TimeRow = 'head' | 'allday' | number
const parseTimeRow = (value: string): TimeRow => (value === 'head' || value === 'allday' ? value : Number(value))
/** 日檢視 / 不隱藏週末:每一天都看得見 */
export const alwaysShown = () => true

interface TimeGridViewProps {
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  /** 進格那一格的鍵(Esc / F2 回這裡;詳情關閉時事件已不在也回這裡,./calendar-detail-state.ts);滑鼠按在方塊上 = 指標底下那一格 */
  entrySlotRef: React.MutableRefObject<string | null>
  view: 'week' | 'day'
  /** 這一段看得見的日子(週檢視隱藏週末時已拿掉) */
  days: readonly Date[]
  /** 今天 00:00 */
  todayMs: number
  /** 現在這一刻(現在時間線) */
  nowMs: number
  events: readonly NormalizedCalendarEvent<CalendarEvent>[]
  locale: string
  labels: CalendarLabels
  gridName: string
  /** 格子區有外框(不貼邊);貼邊 = false(calendar.spec.md「外殼」) */
  framed: boolean
  loading: boolean
  /** 點空白 / Enter 新增;null = readOnlyDates(時段與全天列不能點,D13) */
  onDateActivate: ((date: Date, allDay: boolean) => void) | null
  /** 星期列日期鈕 → 日檢視;null = 不是按鈕 */
  onGoToDay: ((date: Date) => void) | null
  /** 鍵盤走出這一段 → 換段(referenceDate 換成那一天) */
  onNavigate: (date: Date) => void
  isShown: (date: Date) => boolean
  /** 「今天」鈕每按一次換一個號碼:停靠點回到預設 */
  focusResetKey: number
  scrollTime: string
  eventTimeFormat: Intl.DateTimeFormatOptions
  timeFormat: Intl.DateTimeFormat
  timeRangeText: (start: Date, end: Date) => string
  formatters: { weekdayShort: Intl.DateTimeFormat; weekdayNarrow: Intl.DateTimeFormat; monthDay: Intl.DateTimeFormat; fullDate: Intl.DateTimeFormat; listTitle: Intl.DateTimeFormat }
  /** 全天列長條的時間字與讀屏名稱(Calendar 本體的 eventText,同月格;`columnWidth`、`titleOnlyMax` = 這裡量到的欄寬與門檻,放不放得下時間同一支判斷) */
  barText: (entry: CalendarLayoutPiece<CalendarEvent>['entry'], segment: CalendarEventSegment, columns: number | null, columnWidth?: number | null, titleOnlyMax?: number) => { time: string | null; name: string }
  moreLabel: (count: number) => string
  /** 「+N」清單開在哪(Calendar 本體同一個狀態;全天列 = 那一天 yyyy-MM-dd,時間格 = 「yyyy-MM-ddTHH:mm」那一組的開始) */
  moreListKey: string | null
  /** 收更新函式(按下「+N」時 ./calendar-grid-helpers.ts closeOtherMoreList 先關別一份) */
  onMoreListKeyChange: React.Dispatch<React.SetStateAction<string | null>>
  moreListMaxHeight?: number | string
  eventModeOf: (event: CalendarEvent) => EventPieceMode
  /** 這一筆畫出來的顏色(事件自己的 > 來源的 > blue;Calendar 本體的 eventColorOf 一支判斷) */
  eventColorOf: (event: CalendarEvent) => CategoricalColor
  /** 色條的顏色與有底色的長相畫不畫(Calendar 本體的 barOf 一支判斷,CLICKUP-BAR) */
  barOf: (event: CalendarEvent) => { color: CategoricalColor; onFill: boolean }
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
}

/** 不可見的最寬字:三塊的時間欄各放一份(高 0),max-content 欄寬因此相同 */
function TimeColumnSizer({ texts }: { texts: readonly string[] }) {
  return (
    <span aria-hidden className="flex flex-col h-0 overflow-hidden invisible">
      {texts.map((text) => <span key={text} className="whitespace-nowrap">{text}</span>)}
    </span>
  )
}

export function TimeGridView({
  gridRef, entrySlotRef: entryRef, view, days, todayMs, nowMs, events, locale, labels, gridName, framed, loading, onDateActivate, onGoToDay, onNavigate,
  isShown, focusResetKey, scrollTime, eventTimeFormat, timeFormat, timeRangeText, formatters, barText, moreLabel,
  moreListKey, onMoreListKeyChange, moreListMaxHeight, eventModeOf, eventColorOf, barOf, renderEventTile, detailOpenIn,
}: TimeGridViewProps) {
  const isoOf = (date: Date) => format(date, 'yyyy-MM-dd')
  const isos = days.map(isoOf)
  const todayIso = format(todayMs, 'yyyy-MM-dd')
  // 一開始捲到 / 預設停靠的那一格(scrollTime "HH:mm";讀不懂就 07:00)
  const scrollSlot = React.useMemo(() => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(scrollTime) ?? /^(\d{1,2}):(\d{2})$/.exec(CALENDAR_DEFAULT_SCROLL_TIME)
    const minutes = match ? Number(match[1]) * 60 + Number(match[2]) : 0
    return Math.min(CALENDAR_SLOTS_PER_DAY - 1, Math.max(0, Math.floor(minutes / CALENDAR_SLOT_MINUTES)))
  }, [scrollTime])
  const gridTemplateColumns = `max-content repeat(${days.length}, minmax(0, 1fr))`

  // 時間欄刻度:整點、Intl { hour: 'numeric' }(zh-TW「上午9時」);eventTimeFormat 指定的 12 / 24 一起套用(D8)【AI 推導】
  const hourFormat = React.useMemo(() => {
    const options: Intl.DateTimeFormatOptions = { hour: 'numeric' }
    if (eventTimeFormat.hour12 !== undefined) options.hour12 = eventTimeFormat.hour12
    if (eventTimeFormat.hourCycle !== undefined) options.hourCycle = eventTimeFormat.hourCycle
    return new Intl.DateTimeFormat(locale, options)
  }, [locale, eventTimeFormat.hour12, eventTimeFormat.hourCycle])
  const hourLabels = React.useMemo(() => Array.from({ length: 24 }, (_, hour) => hourFormat.format(new Date(2026, 0, 1, hour))), [hourFormat])
  // 最寬字只算看得見的刻度字:0 時不寫字【HOUR-LABEL-ON-LINE(定)】
  const sizerTexts = React.useMemo(() => [...new Set([...hourLabels.slice(1), labels.allDay])], [hourLabels, labels.allDay])
  const slotStart = (day: Date, slot: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(slot / 2), (slot % 2) * CALENDAR_SLOT_MINUTES)

  // ── 量欄寬(並排上限依欄寬算,calendar-views.spec.md「重疊與「+N」」)與字型(「+N」寬 = 內容寬)──
  const bodyRef = React.useRef<HTMLDivElement | null>(null)
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const [column, setColumn] = React.useState<{ inner: number; outer: number } | null>(null)
  const [font, setFont] = React.useState<string | null>(null)
  React.useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const measure = () => {
      const cell = body.querySelector<HTMLElement>('[role="gridcell"]')
      if (!cell) return
      const style = getComputedStyle(cell)
      const outer = layoutBorderBox(cell).width
      if (outer === 0) return // 整塊藏著:留著原本的(同 calendar-month-measure.ts)
      const inner = outer - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth)
      setColumn((prev) => (prev?.inner === inner && prev.outer === outer ? prev : { inner, outer }))
      setFont(calendarFontOf(cell)) // canvas 量字用同一個字型
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => flushSync(measure))
    observer.observe(body)
    return () => observer.disconnect()
  }, [days.length])
  const narrow = column !== null && column.outer <= CALENDAR_NARROW_COLUMN_MAX_PX
  const titleOnlyMaxPx = React.useMemo(() => calendarTitleOnlyMaxPx(font, timeFormat), [font, timeFormat])
  const moreWidth = React.useMemo(() => {
    const width = calendarTextRuler(font)
    return (count: number) => calendarMoreBlockWidth(width(moreLabel(count)))
  }, [font, moreLabel])

  // ── 版面:每一天一欄各自算(calendar-layout.ts layoutTimeDay);全天列 = 月格長條同一支(layoutMonth,上限 3 列)──
  const rangeFirst = days[0]
  const rangeLast = days[days.length - 1]
  const dayLayouts = React.useMemo(
    () => days.map((day) => layoutTimeDay({
      day, events, locale,
      columnWidth: column ? column.inner : Infinity,
      minLaneWidth: CALENDAR_NARROW_COLUMN_MAX_PX,
      moreWidth,
      minMinutes: CALENDAR_TIME_EVENT_MIN_MINUTES,
      rangeFirstDay: rangeFirst,
      rangeLastDay: rangeLast,
    })),
    [days, events, locale, column, moreWidth, rangeFirst, rangeLast],
  )
  // 24:00 底下多留多高【MIDNIGHT-EXTEND(定)】:23:30 之後開始的短事件撐到 30 分、畫過 24:00(layoutTimeDay 不壓回)——
  // 看得見的日子裡最晚那一塊超出多少就留多少(算式住 calendar-geometry.ts calendarPastMidnightPx;載入中不畫方塊 = 0)。
  // 有超出時 24:00 那條線照畫(最後一格的底線,有外框也畫),外框不再是那一條(calendarTimeBlockBox 的最後一個參數)。
  const pastMidnightPx = React.useMemo(
    () => (loading ? 0 : calendarPastMidnightPx(dayLayouts.flatMap((layout) => [...layout.pieces, ...layout.more].map((block) => block.endMinute)))),
    [dayLayouts, loading],
  )
  const barEvents = React.useMemo(() => events.filter((entry) => entry.kind === 'bar'), [events])
  const allDayLayout = React.useMemo(
    () => layoutMonth({ weeks: [days], events: barEvents, maxRows: CALENDAR_ALL_DAY_MAX_ROWS, locale }).weeks[0],
    [days, barEvents, locale],
  )

  // ── 一開始捲到 scrollTime(每次切進週 / 日)──
  const isNewView = useOncePer()
  React.useLayoutEffect(() => {
    const viewport = scrollRef.current?.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]')
    if (!viewport) return
    // 藏著(`display: none`)時捲不動 → 先不算捲過,等它有版面的那一格、畫出來之前再捲
    const toStart = () => { if (isLaidOut(viewport) && isNewView(view)) viewport.scrollTop = scrollSlot * CALENDAR_SLOT_HEIGHT_PX }
    toStart()
    if (typeof ResizeObserver === 'undefined') return
    const shown = new ResizeObserver(toStart)
    shown.observe(viewport)
    return () => shown.disconnect()
    // 只在切檢視時捲;換週 / 換天、整塊藏起再打開都保留位置(使用者正在看的時段)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只看 view(2026-11-29 新增;calendar-views.spec.md「週 / 日檢視」一開始捲到 scrollTime)
  }, [view, isNewView])

  // ── 鍵盤停靠點(roving tabindex;calendar-views.spec.md「鍵盤」【VIEW-KB(定)】)──
  const rows: TimeRow[] = React.useMemo(
    () => [...(onGoToDay ? (['head'] as const) : []), 'allday', ...Array.from({ length: CALENDAR_SLOTS_PER_DAY }, (_, i) => i)],
    [onGoToDay],
  )
  const [focusState, setFocusState] = React.useState<{ iso: string; row: TimeRow } | null>(null)
  const isNewReset = useOncePer()
  React.useEffect(() => { if (isNewReset(focusResetKey)) setFocusState(null) }, [focusResetKey, isNewReset])
  const focus = focusState && isos.includes(focusState.iso) && rows.includes(focusState.row)
    ? focusState
    : { iso: isos.includes(todayIso) ? todayIso : isos[0], row: scrollSlot as TimeRow }
  const focusKey = `${focus.iso}|${focus.row}`
  const pendingFocus = React.useRef<string | null>(null)
  React.useLayoutEffect(() => {
    const key = pendingFocus.current
    if (key === null) return
    pendingFocus.current = null
    gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${key}"]`)?.focus()
  })
  const moveTo = (iso: string, row: TimeRow) => {
    setFocusState({ iso, row })
    pendingFocus.current = `${iso}|${row}`
    if (!isos.includes(iso)) onNavigate(parseEventDate(iso))
  }
  /** 某一格的格內 widget:時段 = 這一天時間格的方塊與「+N」(由上而下、由左而右);全天 = 那一天的長條與「+N」(同月格) */
  const widgetsOf = (iso: string, row: TimeRow): HTMLElement[] => {
    const grid = gridRef.current
    if (!grid || row === 'head') return []
    if (row === 'allday') {
      const tiles = Array.from(grid.querySelectorAll<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"]:not([data-calendar-start])`))
        .sort((a, b) => Number(a.dataset.calendarLane) - Number(b.dataset.calendarLane))
      const more = grid.querySelector<HTMLElement>(`[data-calendar-more="${iso}"]`)
      return more ? [...tiles, more] : tiles
    }
    return Array.from(grid.querySelectorAll<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"][data-calendar-start], [data-calendar-more-day="${iso}"]`))
      .sort((a, b) => Number(a.dataset.calendarStart) - Number(b.dataset.calendarStart) || Number(a.dataset.calendarLane) - Number(b.dataset.calendarLane))
  }
  const enterCell = (iso: string, row: TimeRow) => {
    const widgets = widgetsOf(iso, row)
    if (widgets.length === 0) return false
    let target = widgets[0]
    if (typeof row === 'number') {
      const from = row * CALENDAR_SLOT_MINUTES
      const to = from + CALENDAR_SLOT_MINUTES
      target = widgets.find((w) => Number(w.dataset.calendarStart) < to && Number(w.dataset.calendarEnd) > from)
        ?? widgets.find((w) => Number(w.dataset.calendarStart) >= from)
        ?? widgets[widgets.length - 1]
    }
    entryRef.current = `${iso}|${row}`
    target.focus()
    return true
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    if (!target || hasModifier(event)) return
    // ── 格內模式(焦點在方塊或「+N」上;同月格格內模式)──
    const widget = target.closest<HTMLElement>('[data-calendar-tile], [data-calendar-more], [data-calendar-more-day]')
    if (widget) {
      const entry = entryRef.current ?? (() => {
        const iso = widget.getAttribute('data-calendar-covers')?.split(' ')[0] ?? widget.getAttribute('data-calendar-more-day') ?? widget.getAttribute('data-calendar-more')
        const start = widget.dataset.calendarStart
        return iso ? calendarSlotKey(iso, start === undefined ? undefined : Number(start)) : null
      })()
      if (entry === null) return
      const [iso, rowText] = entry.split('|')
      const widgets = widgetsOf(iso, parseTimeRow(rowText))
      const index = widgets.indexOf(widget)
      const exit = () => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${entry}"]`) ?? null
      let next: HTMLElement | null | undefined
      switch (event.key) {
        case 'Escape':
          if (!isEscapeForControl(event)) return
          next = exit()
          entryRef.current = null
          break
        case 'F2':
          next = exit()
          entryRef.current = null
          break
        case 'ArrowDown':
        case 'ArrowRight':
          next = widgets[Math.min(index + 1, widgets.length - 1)]
          break
        case 'ArrowUp':
        case 'ArrowLeft':
          next = widgets[Math.max(index - 1, 0)]
          break
        default:
          return
      }
      event.preventDefault()
      event.stopPropagation()
      next?.focus()
      return
    }
    // ── 格導覽(焦點在日期鈕 / 全天格 / 時段格)──
    const key = target.getAttribute('data-calendar-slot')
    if (key === null) return
    const [iso, rowText] = key.split('|')
    const row = parseTimeRow(rowText)
    const day = parseEventDate(iso)
    const rowIndex = rows.indexOf(row)
    const stepDay = (step: 1 | -1, count = 1) => isoOf(nearestShownDay(addDays(day, step * count), step, isShown))
    switch (event.key) {
      case 'F2':
        if (enterCell(iso, row)) { event.preventDefault(); event.stopPropagation() }
        return
      case 'Enter':
      case ' ':
        // 日期鈕:交給原生按鈕(Enter / Space → 點擊 → 切到日檢視)
        if (row === 'head') return
        event.preventDefault()
        event.stopPropagation()
        if (onDateActivate) {
          onDateActivate(row === 'allday' ? day : slotStart(day, row), row === 'allday')
        } else if (event.key === 'Enter') {
          // readOnlyDates:格沒有主要動作 → Enter 也是進格(keyboard-model-canonical.md「進格用什麼鍵」)
          enterCell(iso, row)
        }
        return
      case 'ArrowUp':
        moveTo(iso, rows[Math.max(0, rowIndex - 1)])
        break
      case 'ArrowDown':
        moveTo(iso, rows[Math.min(rows.length - 1, rowIndex + 1)])
        break
      case 'ArrowLeft':
        moveTo(stepDay(-1), row)
        break
      case 'ArrowRight':
        moveTo(stepDay(1), row)
        break
      case 'Home':
        moveTo(isos[0], row)
        break
      case 'End':
        moveTo(isos[isos.length - 1], row)
        break
      case 'PageUp':
        moveTo(stepDay(-1, view === 'week' ? 7 : 1), row)
        break
      case 'PageDown':
        moveTo(stepDay(1, view === 'week' ? 7 : 1), row)
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
  }
  // 滑鼠按在方塊上 = 從指標底下那一格進格(Esc 回那一格;同月格「滑鼠進格那一天」)
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const grid = gridRef.current
    if (!grid || !(event.target instanceof Element) || !event.target.closest('[data-calendar-tile]')) return
    entryRef.current = cellAtPoint(grid, event.clientX, event.clientY)?.getAttribute('data-calendar-slot') ?? null
  }
  // 格的鍵盤停靠點屬性(同一組給日期鈕 / 全天格 / 時段格)
  const stopProps = (iso: string, row: TimeRow) => ({
    'data-calendar-slot': `${iso}|${row}`,
    tabIndex: focusKey === `${iso}|${row}` ? 0 : -1,
    onFocus: () => setFocusState({ iso, row }),
  })
  // 點格內空白 = 在那裡新增,也把停靠點帶過來(同月格);浮層裡的點擊經元件樹冒泡上來不算(pressLandedInDom);
  // 點到事件方塊 / 長條 / 「+N」由它們自己處理,格子略過(CALENDAR_OWN_CLICK;不靠它們擋冒泡,BL-214 (B))
  const activateFrom = (e: React.MouseEvent<HTMLElement>, iso: string, row: TimeRow, date: Date, allDay: boolean) => {
    if (!onDateActivate || !pressLandedInDom(e) || pressLandedOnInner(e, CALENDAR_OWN_CLICK)) return
    e.currentTarget.focus({ preventScroll: true })
    setFocusState({ iso, row })
    onDateActivate(date, allDay)
  }
  // 現在的牆上分鐘(同格子的刻度;日光節約那天也畫在時鐘上的那個時刻)
  const now = new Date(nowMs)
  const nowMinute = now.getHours() * 60 + now.getMinutes()

  return (
    <div
      ref={gridRef}
      className={cn('flex flex-col flex-1 min-h-0 bg-surface overflow-hidden', framed && 'rounded-md border border-divider')}
      data-layout-region={framed ? 'bounded' : 'unbounded'}
      data-calendar-view={view}
      role="grid"
      aria-label={gridName}
      aria-busy={loading || undefined}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
    >
      {/* 星期列(D5):字樣同月 —— 不畫底色、字 text-fg-secondary(星期與日期都是;今天的實心底照舊 text-on-emphasis)、字重 500、
          不畫直線、底線保留【WEEKDAY-HEAD-PLAIN(定)】(calendar-views.spec.md「星期列」);每欄 =「星期 + 日期框」整組水平置中
          (同月格星期列置中 C10)。週檢視有開日檢視時日期框是按鈕(D19)。
          直線拿掉的寫法 = 格線改透明、寬照舊 1(`border-transparent`):這一列的每一格(含左上角)內容框與下方全天列 / 時間格同寬,
          置中與欄寬都不因拿線移動半格 —— 左上角那格是 max-content 欄,少 1 會讓整列欄線與下方錯開 1【AI 推導】。
          時間欄三格(這一格、全天列、時間格)左右內距一律 --calendar-text-inset 8 = 格子內距 4 + 字的內距 4(同月格事件文字的兩層內距),
          三格各放同一份不可見的最寬字 → max-content 欄寬相同、欄線對齊(calendar-views.spec.md「時間欄」) */}
      <div role="row" className="grid shrink-0 border-b border-divider text-body text-fg-secondary" style={{ gridTemplateColumns }}>
        <div aria-hidden className="px-[var(--calendar-text-inset)] border-r border-transparent"><TimeColumnSizer texts={sizerTexts} /></div>
        {days.map((day, col) => {
          const iso = isos[col]
          const isToday = iso === todayIso
          const fullDate = formatters.fullDate.format(day)
          const label = day.getDate() === 1 && !narrow ? formatters.monthDay.format(day) : String(day.getDate())
          const boxClass = cn(
            DATE_BOX_LAYOUT,
            'rounded-full text-body font-medium',
            (isToday || (day.getDate() === 1 && !narrow)) && 'px-[var(--calendar-text-inset)]',
            isToday && 'bg-info text-on-emphasis',
          )
          return (
            <div
              key={iso}
              role="columnheader"
              aria-label={`${isToday ? labels.todayPrefix : ''}${fullDate}`}
              className="flex items-center justify-center gap-[var(--calendar-gap)] min-w-0 p-[var(--calendar-gap)] overflow-hidden border-r border-transparent last:border-r-0"
            >
              <span aria-hidden className="font-medium whitespace-nowrap">
                {narrow ? formatters.weekdayNarrow.format(day) : formatters.weekdayShort.format(day)}
              </span>
              {onGoToDay ? (
                <button
                  type="button"
                  {...stopProps(iso, 'head')}
                  aria-label={labels.goToDay(fullDate)}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => onGoToDay(day)}
                  className={cn(boxClass, 'cursor-pointer')}
                >
                  {label}
                </button>
              ) : (
                <span aria-hidden className={boxClass}>{label}</span>
              )}
            </div>
          )
        })}
      </div>

      {/* 全天列(D6):同月格長條、車道、上限 3 列(放不下第 3 列換「+N」);在捲動區外、不捲(D23) */}
      <div role="row" className="grid shrink-0 border-b border-divider text-body" style={{ gridTemplateColumns }}>
        <div role="rowheader" className="flex flex-col items-end px-[var(--calendar-text-inset)] py-[var(--calendar-gap)] border-r border-divider text-body font-normal text-fg-secondary">
          <span className="flex items-center h-[var(--tag-height-md)] whitespace-nowrap">{labels.allDay}</span>
          <TimeColumnSizer texts={sizerTexts} />
        </div>
        {days.map((day, col) => {
          const iso = isos[col]
          const cell = allDayLayout.cells[col]
          const ownPieces = allDayLayout.pieces.filter((piece) => piece.startCol === col)
          const rowsShown = Math.max(1, cell.moreCount > 0 ? CALENDAR_ALL_DAY_MAX_ROWS : cell.rowsNeeded)
          const fullDate = `${iso === todayIso ? labels.todayPrefix : ''}${formatters.fullDate.format(day)}`
          return (
            <div
              key={iso}
              role="gridcell"
              {...stopProps(iso, 'allday')}
              onClick={(e) => activateFrom(e, iso, 'allday', day, true)}
              className={cn(
                'flex flex-col min-w-0 p-[var(--calendar-gap)] overflow-x-visible overflow-y-clip border-r border-divider last:border-r-0 focus-visible:focus-ring-inset',
                onDateActivate && 'cursor-pointer',
              )}
            >
              <span className="sr-only">{labels.allDayCell(fullDate, loading ? 0 : cell.pieces.length + cell.moreCount)}</span>
              <div
                className="grid gap-y-[var(--calendar-gap)] shrink-0"
                style={{ gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: `repeat(${rowsShown}, var(--tag-height-md))` }}
              >
                {loading ? <Skeleton aria-hidden className="h-[var(--tag-height-md)] w-full" /> : <>
                  {ownPieces.map((piece) => {
                    const { time, name } = barText(piece.entry, piece.segment, piece.span, column?.outer ?? null, titleOnlyMaxPx)
                    return (
                      <MonthEventPiece
                        key={`${piece.entry.event.id}@${piece.startCol}`}
                        entry={piece.entry}
                        segment={piece.segment}
                        grid={{
                          lane: piece.lane,
                          covers: Array.from({ length: piece.span }, (_, i) => isos[piece.startCol + i]).join(' '),
                          span: piece.span,
                          endsAtLastColumn: piece.startCol + piece.span === days.length,
                        }}
                        color={eventColorOf(piece.entry.event)} bar={barOf(piece.entry.event)}
                        time={time}
                        name={name}
                        mode={eventModeOf(piece.entry.event)}
                        renderEventTile={renderEventTile}
                        detailOpen={detailOpenIn('grid', piece.entry.event.id)}
                      />
                    )
                  })}
                  {(cell.moreCount > 0 || moreListKey === iso) && (
                    <CalendarMoreList
                      day={iso}
                      open={moreListKey === iso}
                      onOpenChange={(next) => onMoreListKeyChange(next ? iso : null)}
                      onTriggerPress={() => onMoreListKeyChange(closeOtherMoreList(iso))}
                      trigger={cell.moreCount > 0 ? { text: moreLabel(cell.moreCount), name: labels.more(fullDate, cell.moreCount), gridRow: CALENDAR_ALL_DAY_MAX_ROWS } : null}
                      title={formatters.listTitle.format(day)}
                      closeLabel={labels.moreListClose}
                      cellWidth={column ? column.outer : null}
                      maxHeight={moreListMaxHeight}
                      fallbackFocus={() => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${iso}|allday"]`) ?? null}
                      renderRows={() => layoutDay({ day, events: barEvents, locale }).map(({ entry, segment }) => {
                        const { time, name } = barText(entry, segment, null)
                        return (
                          <div key={entry.event.id} role="listitem">
                            <MonthEventPiece entry={entry} segment={segment} grid={null} color={eventColorOf(entry.event)} bar={barOf(entry.event)} time={time} name={name}
                              mode={eventModeOf(entry.event)} renderEventTile={renderEventTile} detailOpen={detailOpenIn('list', entry.event.id)} />
                          </div>
                        )
                      })}
                    />
                  )}
                </>}
              </div>
            </div>
          )
        })}
      </div>

      {/* 時間格:48 格半小時、格高 29 = 2 + 事件列 24 + 2 + 格線 1(一小時 58)【SLOT-29(定)】;整點實線、半點同色虛線(研究 Q6 乙)【AI 推導】;只有這一塊捲(D23);
          有方塊畫過 24:00 時底下多留那一段(pastMidnightPx)、24:00 線照畫【MIDNIGHT-EXTEND(定)】 */}
      <ScrollArea ref={scrollRef} fillX viewportTabIndex={null} className="flex-1 min-h-0">
        <div
          ref={bodyRef}
          className="grid text-body"
          style={{ gridTemplateColumns, gridTemplateRows: `repeat(${CALENDAR_SLOTS_PER_DAY}, ${CALENDAR_SLOT_HEIGHT_PX}px)`, paddingBottom: pastMidnightPx }}
        >
          {Array.from({ length: CALENDAR_SLOTS_PER_DAY }, (_, slot) => {
            const hourLine = slot % 2 === 1
            const lastRow = slot === CALENDAR_SLOTS_PER_DAY - 1
            return (
              <div key={slot} role="row" style={{ display: 'contents' }}>
                {/* 時間欄:刻度只寫整點、靠右、左右各 8(格子內距 4 + 字的內距 4)、不截斷;讀屏名稱 = 這一格的開始時刻。
                    字的中心壓在整點線上【HOUR-LABEL-ON-LINE(定)】:整點線 = 上一格的底線(畫在那一格底部裡面),24 高的框往上移半個框、再往上半條線;
                    0 時不寫字(那條線就是捲動區頂,字會被切掉一半) */}
                <div
                  role="rowheader"
                  aria-label={timeFormat.format(slotStart(days[0] ?? new Date(todayMs), slot))}
                  className="flex flex-col items-end px-[var(--calendar-text-inset)] border-r border-divider text-body font-normal text-fg-secondary"
                >
                  {slot % 2 === 0 && slot > 0 && (
                    <span aria-hidden className="relative top-[calc(var(--calendar-grid-line)/-2)] flex items-center h-[var(--tag-height-md)] -translate-y-1/2 whitespace-nowrap">{hourLabels[slot / 2]}</span>
                  )}
                  {slot === 0 && <TimeColumnSizer texts={sizerTexts} />}
                </div>
                {days.map((day, col) => {
                  const iso = isos[col]
                  const from = slot * CALENDAR_SLOT_MINUTES
                  const layout = dayLayouts[col]
                  const pieces = loading ? [] : layout.pieces.filter((piece) => piece.startMinute >= from && piece.startMinute < from + CALENDAR_SLOT_MINUTES)
                  const mores = loading ? [] : layout.more.filter((m) => m.startMinute >= from && m.startMinute < from + CALENDAR_SLOT_MINUTES)
                  const isToday = iso === todayIso
                  const date = slotStart(day, slot)
                  // 一塊的上緣與高:四邊各離線 2【SLOT-29(定)】(calendar-views.spec.md「事件方塊」位置;算式只住 calendar-geometry.ts calendarTimeBlockBox)
                  const box = (start: number, end: number) => calendarTimeBlockBox(start, end, from, framed && pastMidnightPx === 0)
                  return (
                    <div
                      key={iso}
                      role="gridcell"
                      {...stopProps(iso, slot)}
                      onClick={(e) => activateFrom(e, iso, slot, date, false)}
                      className={cn(
                        'relative min-w-0 border-b border-r border-divider last:border-r-0 focus-visible:focus-ring-inset',
                        !hourLine && '[border-bottom-style:dashed]',
                        framed && lastRow && pastMidnightPx === 0 && 'border-b-0',
                        onDateActivate && 'cursor-pointer',
                      )}
                    >
                      <span className="sr-only">{labels.slot(`${isToday ? labels.todayPrefix : ''}${formatters.fullDate.format(day)}`, timeFormat.format(date))}</span>
                      {pieces.map((piece) => {
                        const rangeText = timeRangeText(piece.entry.start, piece.entry.end)
                        const minutes = piece.endMinute - piece.startMinute
                        const area = `(100% - ${piece.reserve}px)`
                        return (
                          <MonthEventPiece
                            key={piece.entry.event.id}
                            entry={piece.entry}
                            segment={piece.segment}
                            grid={null}
                            block={{
                              placement: {
                                kind: 'time',
                                lane: piece.lane,
                                covers: iso,
                                startMinute: piece.startMinute,
                                endMinute: piece.endMinute,
                                style: {
                                  ...box(piece.startMinute, piece.endMinute),
                                  left: `calc(${area} * ${piece.lane / piece.lanes} + var(--calendar-time-inset-x))`,
                                  width: `calc(${area} / ${piece.lanes} - 2 * var(--calendar-time-inset-x))`,
                                },
                              },
                              // 每一塊至少一行【SHORT-30(定)】:不到 30 分的已在版面撐成 30 分(CALENDAR_TIME_EVENT_MIN_MINUTES)
                              lines: minutes >= 2 * CALENDAR_SLOT_MINUTES ? 2 : 1,
                              startText: timeFormat.format(piece.entry.start),
                              rangeText,
                            }}
                            color={eventColorOf(piece.entry.event)} bar={barOf(piece.entry.event)}
                            time={null}
                            name={labels.event(piece.entry.event.title, rangeText, false)}
                            mode={eventModeOf(piece.entry.event)}
                            renderEventTile={renderEventTile}
                            detailOpen={detailOpenIn('grid', piece.entry.event.id)}
                          />
                        )
                      })}
                      {mores.map((more) => {
                        const startDate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, more.startMinute)
                        // 名稱寫這一天裡的時段:畫過 24:00 的那一段(撐到最短長度)寫到 24:00 為止,不寫成隔天的時刻
                        const endDate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, Math.min(more.endMinute, CALENDAR_DAY_MINUTES))
                        // 清單開在哪一組:那一天 + 那一組的開始時刻(同一天兩組「+N」各自一個)
                        const key = `${iso}T${format(startDate, 'HH:mm')}`
                        return (
                          <CalendarMoreList
                            key={key}
                            day={key}
                            open={moreListKey === key}
                            onOpenChange={(next) => onMoreListKeyChange(next ? key : null)}
                            onTriggerPress={() => onMoreListKeyChange(closeOtherMoreList(key))}
                            trigger={{
                              text: moreLabel(more.entries.length),
                              name: labels.more(`${formatters.fullDate.format(day)} ${timeRangeText(startDate, endDate)}`, more.entries.length),
                              block: {
                                day: iso,
                                startMinute: more.startMinute,
                                endMinute: more.endMinute,
                                style: {
                                  ...box(more.startMinute, more.endMinute),
                                  left: `calc(100% - ${more.reserve}px + var(--calendar-time-inset-x))`,
                                  width: `calc(${more.reserve}px - 2 * var(--calendar-time-inset-x))`,
                                },
                              },
                            }}
                            title={formatters.listTitle.format(day)}
                            closeLabel={labels.moreListClose}
                            cellWidth={column ? column.outer : null}
                            maxHeight={moreListMaxHeight}
                            fallbackFocus={() => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${iso}|${slot}"]`) ?? null}
                            renderRows={() => more.entries.map((entry) => {
                              const rangeText = timeRangeText(entry.start, entry.end)
                              return (
                                <div key={entry.event.id} role="listitem">
                                  <MonthEventPiece entry={entry} segment={{ isStart: true, isEnd: true, continuesBefore: false, continuesAfter: false, isSegmentRepeat: false }}
                                    grid={null} color={eventColorOf(entry.event)} bar={barOf(entry.event)} time={timeFormat.format(entry.start)}
                                    name={labels.event(entry.event.title, rangeText, false)} mode={eventModeOf(entry.event)}
                                    renderEventTile={renderEventTile} detailOpen={detailOpenIn('list', entry.event.id)} />
                                </div>
                              )
                            })}
                          />
                        )
                      })}
                      {/* 現在時間線(D9):今天那一欄、現在的時刻;--info、粗 2;不擋點擊 */}
                      {isToday && nowMinute >= from && nowMinute < from + CALENDAR_SLOT_MINUTES && (
                        <div
                          aria-hidden
                          data-calendar-now=""
                          className="absolute inset-x-0 z-2 h-[var(--calendar-now-line-w)] -translate-y-1/2 bg-info pointer-events-none"
                          style={{ top: (nowMinute - from) * CALENDAR_PX_PER_MINUTE }}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}
