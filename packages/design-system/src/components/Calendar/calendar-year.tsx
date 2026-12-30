// @internal — Calendar 內部的年檢視(calendar-views.spec.md「年檢視」);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 calendar.tsx 用。
// @story-baseline: packages/design-system/src/components/Calendar/calendar.stories.tsx#TeamYearView
import * as React from 'react'
import { CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { useOncePer } from '@/design-system/hooks/use-once-per'
import { Button } from '@/design-system/components/Button/button'
import { DATE_GRID_CLASSNAMES, DATE_GRID_COMPONENTS, DateGrid, EMPHASIS_FOCUS_RING_CLASSNAME, dateGridHeaderClassNames } from '@/design-system/components/DateGrid/date-grid'
import { markedDays } from '@/design-system/components/DateGrid/marked-days'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'
import { TOP_LINE_CLASSNAME } from './calendar-agenda'
import { eventListItem, type EventListText, type EventLook } from './calendar-event-piece'
import type { useCalendarFormatters } from './calendar-formatters'
import { calendarTabStop, closeOtherMoreList } from './calendar-grid-helpers'
import { calendarYearColumns, countEventsOnDay, layoutDay, type CalendarEventSegment, type CalendarLayoutPiece, type NormalizedCalendarEvent } from './calendar-layout'
import { CalendarMoreList, moreListProps } from './calendar-more-list'
import type { CalendarEvent, CalendarLabels } from './calendar-props'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - components: [DateGrid(每一張月曆:格子大小、鍵盤、讀屏、星期列;標頭與四周內距直接用它的 class), ScrollArea(捲動區,捲軸不佔寬度),
 *   Button(月份名稱 text xs、清單標題列的日曆圖示 text sm), Skeleton(載入中的清單列)]
 * - 有事件的點: DateGrid/marked-days.ts(同導覽小月曆:位置、顏色、讀屏的字同一個回傳值);哪些事件算哪幾天 calendar-layout.ts countEventsOnDay
 * - 點開的清單: ./calendar-more-list.tsx(月檢視「+N」同一份)
 * - tokens: --layout-space-loose(左右間距的最小值), --field-px(月曆自己的上下 12,兩排之間 = 12 + 12), --info + --on-emphasis(今天,同月格日期框),
 *   --primary-hover(打開的那一天,同滑過的圈)
 * - 一列幾張: ./calendar-layout.ts calendarYearColumns
 */

/** 日期鈕打開清單:讀屏念得到會開什麼、開著沒(同「+N」)。模組層元件,理由見 DATE_GRID_COMPONENTS */
function YearDayButton(props: React.ComponentProps<typeof DATE_GRID_COMPONENTS.DayButton>) {
  return <DATE_GRID_COMPONENTS.DayButton {...props} aria-haspopup="dialog" aria-expanded={Boolean(props.modifiers.opened)} />
}

/** 每張月曆都一樣的參數。標頭由本檔畫(月份名稱是按鈕),月曆自己的標頭與內距收掉;今天 = 月格的實心圓,滑過 / 打開的圈往外讓一條縫,在實心底上看得出來 */
const MONTH_GRID = {
  hideNavigation: true,
  showOutsideDays: false,
  components: { ...DATE_GRID_COMPONENTS, DayButton: YearDayButton },
  classNames: {
    month: '',
    month_caption: 'hidden',
    today: cn('[&>button]:bg-info [&>button]:text-on-emphasis [&>button]:hover:bg-info [&>button]:before:!text-on-emphasis [&>button]:ring-offset-[length:var(--calendar-day-ring)] [&>button]:ring-offset-canvas', EMPHASIS_FOCUS_RING_CLASSNAME),
  },
}
const OPENED_CLASSNAME = '[&>button]:ring-[length:var(--calendar-day-ring)] [&>button]:ring-primary-hover'

/** 月份名稱的字對齊第一欄的左緣(同 DateGrid 標頭):抵掉按鈕自己的邊框 1、內距 8、字的內距 4 */
const MONTH_NAME_FLUSH_CLASSNAME = '-ms-[calc(var(--calendar-grid-line)+var(--calendar-text-inset)+var(--calendar-gap))]'

const isoOf = (el: EventTarget) => (el as Element).closest?.('td[data-day]')?.getAttribute('data-day') ?? null

/** 看不到(或只看到一部分)才捲,而且只捲行事曆自己的捲動區,不動外層頁面 */
function revealInScroll(el: Element | null) {
  const viewport = el?.closest('[data-radix-scroll-area-viewport]')
  if (!el || !viewport) return
  const box = el.getBoundingClientRect(), seen = viewport.getBoundingClientRect()
  if (box.top < seen.top || box.bottom > seen.bottom) viewport.scrollTop += box.top - seen.top
}

interface YearViewProps {
  /** 焦點歸還、換年後的停靠點都從這裡找 */
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  loading: boolean
  labels: CalendarLabels
  locale: string
  weekStartsOn: WeekStartsOn
  /** 畫它那一年;切進來時捲到它那個月 */
  referenceDate: Date
  /** 工具列標題(「2026年」) */
  title: string
  today: Date
  formatters: Pick<ReturnType<typeof useCalendarFormatters>['formatters'], 'monthTitle' | 'monthName' | 'fullDate' | 'listTitle'>
  events: readonly NormalizedCalendarEvent<CalendarEvent>[]
  eventText: (entry: CalendarLayoutPiece<CalendarEvent>['entry'], segment: CalendarEventSegment) => EventListText
  look: EventLook
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
  moreListKey: string | null
  onMoreListKeyChange: React.Dispatch<React.SetStateAction<string | null>>
  moreListMaxHeight?: number | string
  /** null = 沒開月檢視,月份名稱是文字 */
  onGoToMonth: ((month: Date) => void) | null
  /** null = 沒開日檢視:清單不畫日曆圖示、點兩下不切;清單由外面關 */
  onGoToDay: ((day: Date) => void) | null
  /** 按了「今天」就換一個:停靠點回到今天、那個月捲進畫面 */
  focusResetKey: number
}

export function YearView(props: YearViewProps) {
  const { gridRef, loading, labels, locale, weekStartsOn, referenceDate, title, today, formatters, events, moreListKey, onMoreListKeyChange: openList, onGoToMonth, onGoToDay, focusResetKey } = props
  const year = referenceDate.getFullYear()
  const monthsRef = React.useRef<HTMLDivElement | null>(null)
  const dayRef = React.useRef<HTMLElement | null>(null)
  const [columns, setColumns] = React.useState(0) // 0 = 還沒有版面可量
  // 一列幾張:月曆的寬與間距的最小值都量畫出來的(跟密度走),不寫死寬度門檻
  useLayoutEffect(() => {
    const months = monthsRef.current!
    const first = months.firstElementChild as HTMLElement
    const measure = () => { if (first.offsetWidth) setColumns(calendarYearColumns(months.clientWidth, first.offsetWidth, parseFloat(getComputedStyle(months).columnGap))) }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(months)
    observer.observe(first)
    return () => observer.disconnect()
  }, [focusResetKey])
  // 切進年檢視、按「今天」:目前那個月捲進畫面(矮到裝不下一張時,至少看得到今天)。量好一列幾張才捲;按 ‹ › 不捲
  const isNewReset = useOncePer()
  useLayoutEffect(() => {
    if (!columns || !isNewReset(focusResetKey)) return
    const shown = monthsRef.current!.children[referenceDate.getMonth()]
    revealInScroll(shown)
    revealInScroll(shown.querySelector('[data-today]'))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- referenceDate 只在切進來與按「今天」那一刻讀,換年保留捲動位置(2026-12-30 新增;calendar-views.spec.md「年檢視」捲到哪裡)
  }, [columns, focusResetKey, isNewReset])
  const marks = React.useMemo(() => {
    const counts = new Map<number, number>()
    return markedDays((date, fullDate) => {
      if (loading) return
      const day = date.getTime()
      const count = counts.get(day) ?? countEventsOnDay(events, day)
      counts.set(day, count)
      return count ? labels.day(fullDate, count) : undefined
    })
  }, [events, labels, loading])
  // 清單關著也留著最後打開的那一份:收起動畫與焦點歸還都由它做完
  const listDay = React.useRef<string | null>(null)
  // eslint-disable-next-line repo/no-ref-write-in-render -- 只有重畫自己讀;那一遍被丟掉,頂多留著一份關著的清單(2026-12-30 新增)
  if (moreListKey?.startsWith(`${year}-`)) listDay.current = moreListKey
  const opened = listDay.current && new Date(`${listDay.current}T00:00`)
  // 十二張一樣的參數
  const grid: React.ComponentProps<typeof DateGrid> = {
    ...MONTH_GRID,
    locale,
    weekStartsOn,
    today,
    dayName: marks.dayName,
    modifiers: { ...marks.modifiers, opened: (moreListKey !== null && opened) || false },
    modifiersClassNames: { ...marks.modifiersClassNames, opened: OPENED_CLASSNAME },
    onDayClick: (date, _, e) => {
      // 點兩下的第二下(detail = 連點第幾下;鍵盤是 0)→ 日檢視。第一下照樣立刻開清單,不等
      if (e.detail === 2 && onGoToDay) return onGoToDay(date)
      const iso = isoOf(e.currentTarget)
      dayRef.current = e.currentTarget as HTMLElement
      openList((current) => (current === iso ? null : iso))
    },
  }
  const renderMonth = (_: unknown, index: number) => {
    const month = new Date(year, index, 1)
    const name = formatters.monthName.format(month)
    return (
      <div key={`${index}|${focusResetKey}`} data-calendar-year-month="" className={DATE_GRID_CLASSNAMES.month}>
        <div className={dateGridHeaderClassNames(true).month_caption}>
          {onGoToMonth
            ? <Button variant="text" size="xs" className={cn(DATE_GRID_CLASSNAMES.caption_label, MONTH_NAME_FLUSH_CLASSNAME)} aria-label={labels.goToMonth(formatters.monthTitle.format(month))} onClick={() => onGoToMonth(month)}>{name}</Button>
            : <span className={DATE_GRID_CLASSNAMES.caption_label}>{name}</span>}
        </div>
        <DateGrid {...grid} month={month} startMonth={month} endMonth={month} />
      </div>
    )
  }
  const renderRows = (day: Date) => {
    if (loading) return <div role="listitem"><Skeleton aria-hidden className="h-[var(--tag-height-md)] w-full" /></div>
    const rows = layoutDay({ day, events, locale })
    return rows.length
      ? rows.map(({ entry, segment }) => eventListItem(entry, segment, props.eventText(entry, segment), props.detailOpenIn('list', entry.event.id), props.look))
      : <div role="listitem" className="text-body text-fg-secondary">{labels.agendaEmpty}</div>
  }
  return (
    <div
      ref={gridRef}
      role="group"
      aria-label={labels.year(title)}
      aria-busy={loading || undefined}
      // 貼不貼邊都沒有框、內容捲到容器底邊,也就沒有自己的底(calendar.spec.md「外殼」【FRAME-FLUSH(定)】年檢視除外、【FLUSH-SURFACE(定)】)
      className={TOP_LINE_CLASSNAME}
      data-layout-region="unbounded"
      data-calendar-view="year"
    >
      <ScrollArea fillX viewportTabIndex={null} className="min-h-0 flex-1">
        {/* 剩下的寬平均分在兩側與月之間;每一段先各佔 loose,所以最小就是 loose。月曆自己的左右內距收成 0 */}
        <div
          ref={monthsRef}
          className="grid items-start justify-evenly gap-x-[var(--layout-space-loose)] px-[var(--layout-space-loose)] [--item-px:0]"
          style={{ gridTemplateColumns: `repeat(${columns || 1}, max-content)` }}
          // 按下別的日子:先關開著的那一份,click 再開(同「+N」)
          onPointerDown={(e) => { const iso = isoOf(e.target); if (iso && e.button === 0) openList(closeOtherMoreList(iso)) }}
        >
          {Array.from({ length: 12 }, renderMonth)}
        </div>
      </ScrollArea>
      {listDay.current && opened && (
        <CalendarMoreList
          key={listDay.current}
          day={listDay.current}
          {...moreListProps(props, null)}
          trigger={null}
          dayRef={dayRef}
          title={formatters.listTitle.format(opened)}
          headerActions={onGoToDay && <Button variant="text" size="sm" iconOnly startIcon={CalendarDays} aria-label={labels.goToDay(formatters.fullDate.format(opened))} onClick={() => onGoToDay(opened)} />}
          // 換到別的檢視、那一天不在了 → 新畫面的停靠點
          fallbackFocus={() => (dayRef.current?.isConnected ? dayRef.current : calendarTabStop(gridRef.current))}
          renderRows={() => renderRows(opened)}
        />
      )}
    </div>
  )
}
