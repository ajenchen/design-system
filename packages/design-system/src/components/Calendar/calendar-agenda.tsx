// @internal — Calendar 內部的議程檢視(calendar-views.spec.md「議程」;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 calendar.tsx 用。
import * as React from 'react'
import { format, startOfDay } from 'date-fns'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { ROW_TEXT_PADDING } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { layoutDay, type CalendarLayoutPiece, type NormalizedCalendarEvent } from './calendar-layout'
import { eventListItem, type EventListText, type EventLook } from './calendar-event-piece'
import type { useCalendarFormatters } from './calendar-formatters'
import { calendarFrameClass } from './calendar-geometry'
import { DATE_BOX_LAYOUT } from './calendar-month-grid'
import type { CalendarEvent, CalendarLabels } from './calendar-props'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - components: [ScrollArea(議程捲動區), Skeleton(載入中)]
 * - tokens: --layout-space-loose(格子四周、日期 → 事件、天與天), --divider(天與天的底線、貼邊時的頂線), --info + --on-emphasis(今天的日期框),
 *   --fg-secondary(「沒有事件」、星期), --item-gap-label-desc-reading(日期 → 星期,同事件列標題 → 第二行), --calendar-gap(calendar-geometry.ts 元件內變數)
 * - 列的上下留白: item-anatomy.tsx ROW_TEXT_PADDING.reading.md(日期欄與事件列同一份 → 日期對標題、星期對第二行)
 * - 版面: ./calendar-layout.ts layoutDay(同「+N」清單的排序與斷開端)
 * - spec refs: calendar-views.spec.md「議程」【AGENDA(定)】、data-table.spec.md「二、高度模式」(高度跟著內容長,M23(d) 最接近的同類)
 */

// ── 議程(calendar-views.spec.md「議程」【AGENDA(定)】)────────────────────────────────────────────────────────────
// 丙:日期放左邊一欄、同一天只寫一次;間距全部 --layout-space-loose(格子四周、日期 → 事件、天與天 = loose + 1px + loose),日期與事件之間沒有直線。
// 一個 CSS grid(欄 = max-content 日期 + 事件)+ 每一天一個 subgrid 列:各天的日期欄對齊同一條線、寬 = 這一段最寬的日期框。
// 事件列 = 「+N」清單同一個宿主(MonthEventPiece 清單宿主:可點是原生 <button>、各一個 Tab 停靠點,D18),內容兩行(標題 / 時間 · 第幾天 · 地點)。

interface AgendaViewProps {
  /** 詳情浮層找事件的列、關閉時還焦點都從這裡找(./calendar-detail-state.ts) */
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  days: readonly Date[]
  events: readonly NormalizedCalendarEvent<CalendarEvent>[]
  locale: string
  labels: CalendarLabels
  listName: string
  /** 有外框(不貼邊):框跟著內容長(calendar-views.spec.md「議程」捲動);貼邊 = false */
  framed: boolean
  loading: boolean
  todayMs: number
  formatters: Pick<ReturnType<typeof useCalendarFormatters>['formatters'], 'weekdayShort' | 'monthDay' | 'listTitle'>
  rowText: (entry: CalendarLayoutPiece<CalendarEvent>['entry'], day: Date) => EventListText
  look: EventLook
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
}

/** 議程載入中畫幾格骨架(日期欄 + 一筆事件的兩行:標題、時間地點)【AI 推導】 */
const AGENDA_LOADING_DAYS = 3

/** 沒有框的內容區:撐滿,頂端一條線(貼邊的議程、年檢視;calendar-views.spec.md「議程」框的高度與捲動、「年檢視」框與捲動) */
export const TOP_LINE_CLASSNAME = 'flex flex-col min-h-0 overflow-hidden flex-1 border-t border-divider'

export function AgendaView({ gridRef, days, events, locale, labels, listName, framed, loading, todayMs, formatters, rowText, look, detailOpenIn }: AgendaViewProps) {
  // 只列有事件的日子(D16);跨日事件在涵蓋的每一天各列一次(calendar-layout.ts layoutDay:順序同格內排序、這一天之前 / 之後還有的那一端直角)
  const dayRows = React.useMemo(
    () => (loading ? days.slice(0, AGENDA_LOADING_DAYS).map((day) => ({ day, rows: [] })) : days.map((day) => ({ day, rows: layoutDay({ day, events, locale }) })).filter((d) => d.rows.length > 0)),
    [days, events, locale, loading],
  )
  // 高度(calendar-views.spec.md「議程」捲動):有框時框跟著內容長 —— 收在最後一天底下(「沒有事件」只包那一列),放不下才停在容器高、框裡捲
  //(同 DataTable「表格永遠跟著資料長高,這個參數只決定上限」,data-table.spec.md「二、高度模式」;M23(d) 最接近的同類)。
  // 做法:框與捲動區都不撐(flex 0 1 auto = 內容高)、可以縮(min-h-0)—— 內容比根節點剩下的高還高時,框被縮到剩下的高、捲動區跟著縮、裡面捲。
  // 貼邊(沒有框)照舊撐滿(flex-1),頂端一條線、最後一天畫底線收尾;頂線畫在捲動區外面這一層,捲動時留在原位。月 / 週 / 日不在此列:格子平分高度,本來就撐滿。
  return (
    <div
      ref={gridRef}
      // 有框 = 框跟著內容長(高度見上);貼邊 = 撐滿,頂端一條線
      className={cn(framed ? 'flex flex-col min-h-0 overflow-hidden' : TOP_LINE_CLASSNAME, calendarFrameClass(framed))}
      data-layout-region={framed ? 'bounded' : 'unbounded'}
      data-calendar-view="agenda"
    >
      <ScrollArea fillX viewportTabIndex={null} className={cn('min-h-0', !framed && 'flex-1')}>
        {dayRows.length === 0 ? (
          // 整段沒有事件【Q11(定)】
          <p className="p-[var(--layout-space-loose)] text-body text-fg-secondary">{labels.agendaEmpty}</p>
        ) : (
          <div role="list" aria-label={listName} aria-busy={loading || undefined} className="grid" style={{ gridTemplateColumns: 'max-content minmax(0, 1fr)' }}>
            {dayRows.map(({ day, rows }) => {
              const iso = format(day, 'yyyy-MM-dd')
              const isToday = startOfDay(day).getTime() === todayMs
              return (
                <div
                  key={iso}
                  role="listitem"
                  data-calendar-agenda-day={iso}
                  className={cn(
                    'grid grid-cols-subgrid col-span-2 items-start gap-x-[var(--layout-space-loose)] p-[var(--layout-space-loose)] border-b border-divider',
                    framed && 'last:border-b-0',
                  )}
                >
                  {/* 日期欄兩行、水平置中:日期(月格日期框,今天實心圓)在上、星期在下;行高、間隔、上下留白同右邊的事件列 → 日期對標題、星期對第二行。
                      日期框 24 比一行 21 高,放在一行高的盒裡置中,不撐高那一行。每一天都寫月份;今天的底左右各多出 8,用等量的負外距抵掉,不佔欄寬。讀屏念完整的「7月15日 週三」;不可點(D19) */}
                  <div
                    aria-current={isToday ? 'date' : undefined}
                    data-calendar-agenda-date=""
                    className={cn('relative flex flex-col items-center gap-[var(--item-gap-label-desc-reading)]', ROW_TEXT_PADDING.reading.md)}
                  >
                    <span className="sr-only">{formatters.listTitle.format(day)}</span>
                    <span aria-hidden className="flex items-center h-[1lh]">
                      <span className={cn(DATE_BOX_LAYOUT, 'font-medium', isToday && 'rounded-full bg-info text-on-emphasis px-[var(--calendar-text-inset)] -mx-[var(--calendar-text-inset)]')}>
                        {formatters.monthDay.format(day)}
                      </span>
                    </span>
                    <span aria-hidden className="flex items-center h-[1lh] text-fg-secondary"><span className="text-caption">{formatters.weekdayShort.format(day)}</span></span>
                  </div>
                  <div role="list" className="flex flex-col gap-[var(--calendar-gap)] min-w-0">
                    {loading ? (
                      // 兩條骨架 = 標題 + 時間地點,各佔一行(1lh)置中、從事件列的字那條線開始;上下留白與行距同事件列 → 載入完不跳(skeleton.principles.stories.tsx「使用指引」同一種畫法)
                      <div role="listitem" className={cn('flex flex-col gap-[var(--item-gap-label-desc-reading)] ps-[calc(var(--calendar-accent-inset)+var(--calendar-accent-w)+var(--calendar-text-inset))] pe-[var(--calendar-text-inset)]', ROW_TEXT_PADDING.reading.md)}>
                        <div className="flex items-center h-[1lh]"><Skeleton aria-hidden className="h-[var(--calendar-skeleton-title-h)] w-[var(--calendar-skeleton-title-w)] max-w-full" /></div>
                        <div className="flex items-center h-[1lh]"><Skeleton aria-hidden className="h-[var(--calendar-skeleton-detail-h)] w-[var(--calendar-skeleton-detail-w)] max-w-full" /></div>
                      </div>
                    ) : rows.map(({ entry, segment }) => eventListItem(entry, segment, rowText(entry, day), detailOpenIn('grid', entry.event.id), look))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
