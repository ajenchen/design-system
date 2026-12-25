// @internal — Calendar 內部的議程檢視(calendar-views.spec.md「議程」;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 calendar.tsx 用。
import * as React from 'react'
import { format, startOfDay } from 'date-fns'
import { cn } from '@/lib/utils'
import type { CategoricalColor } from '@/design-system/tokens/categorical-color'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { useScrollGround } from '@/design-system/components/ScrollArea/use-scroll-ground'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { layoutDay, type CalendarEventSegment, type CalendarLayoutPiece, type NormalizedCalendarEvent } from './calendar-layout'
import { MonthEventPiece, type EventPieceMode } from './calendar-event-piece'
import { DATE_BOX_LAYOUT } from './calendar-month-grid'
import type { CalendarEvent, CalendarLabels } from './calendar-props'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - components: [ScrollArea(議程捲動區), Skeleton(載入中)]
 * - tokens: --layout-space-loose(格子四周、日期 → 事件、天與天), --divider(天與天的底線), --info + --on-emphasis(今天的日期框),
 *   --fg-secondary(「沒有事件」), --calendar-gap / --calendar-text-inset(calendar-geometry.ts 元件內變數)
 * - 版面: ./calendar-layout.ts layoutDay(同「+N」清單的排序與斷開端)
 * - spec refs: calendar-views.spec.md「議程」【AGENDA(定)】、data-table.spec.md「二、高度模式」(高度跟著內容長,M23(d) 最接近的同類)
 */

// ── 議程(calendar-views.spec.md「議程」【AGENDA(定)】)────────────────────────────────────────────────────────────
// 丙:日期放左邊一欄、同一天只寫一次;間距全部 --layout-space-loose(格子四周、日期 → 事件、天與天 = loose + 1px + loose),日期與事件之間沒有直線。
// 一個 CSS grid(欄 = max-content 日期 + 事件)+ 每一天一個 subgrid 列:各天的日期欄對齊同一條線、寬 = 這一段最寬的日期框。
// 事件列 = 「+N」清單同一種列(MonthEventPiece 清單宿主:可點是原生 <button>、各一個 Tab 停靠點,D18)。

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
  dayTitle: Intl.DateTimeFormat
  rowText: (entry: CalendarLayoutPiece<CalendarEvent>['entry']) => { time: string; name: string }
  eventModeOf: (event: CalendarEvent) => EventPieceMode
  eventColorOf: (event: CalendarEvent) => CategoricalColor
  barOf: (event: CalendarEvent) => { color: CategoricalColor; onFill: boolean }
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
}

/** 議程載入中畫幾格骨架(日期框 + 一列)【AI 推導】 */
const AGENDA_LOADING_DAYS = 3

export function AgendaView({ gridRef, days, events, locale, labels, listName, framed, loading, todayMs, dayTitle, rowText, eventModeOf, eventColorOf, barOf, renderEventTile, detailOpenIn }: AgendaViewProps) {
  const ground = useScrollGround()
  // 只列有事件的日子(D16);跨日事件在涵蓋的每一天各列一次(calendar-layout.ts layoutDay:順序同格內排序、這一天之前 / 之後還有的那一端直角)
  const dayRows = React.useMemo(
    () => (loading ? days.slice(0, AGENDA_LOADING_DAYS).map((day) => ({ day, rows: [] })) : days.map((day) => ({ day, rows: layoutDay({ day, events, locale }) })).filter((d) => d.rows.length > 0)),
    [days, events, locale, loading],
  )
  // 高度(calendar-views.spec.md「議程」捲動):有框時框跟著內容長 —— 收在最後一天底下(「沒有事件」只包那一列),放不下才停在容器高、框裡捲
  //(同 DataTable「表格永遠跟著資料長高,這個參數只決定上限」,data-table.spec.md「二、高度模式」;M23(d) 最接近的同類)。
  // 做法:框與捲動區都不撐(flex 0 1 auto = 內容高)、可以縮(min-h-0)—— 內容比根節點剩下的高還高時,框被縮到剩下的高、捲動區跟著縮、裡面捲。
  // 貼邊(沒有框)照舊撐滿(flex-1),最後一天畫底線收尾。月 / 週 / 日不在此列:格子平分高度,本來就撐滿。
  return (
    <div
      ref={gridRef}
      className={cn('flex flex-col min-h-0 bg-surface overflow-hidden', framed ? 'rounded-md border border-divider corner-notch:overflow-visible' : 'flex-1')}
      data-layout-region={framed ? 'bounded' : 'unbounded'}
      data-corner-frame={framed ? '' : undefined}
      data-calendar-view="agenda"
    >
      <ScrollArea fillX viewportTabIndex={null} ref={ground} className={cn('min-h-0', !framed && 'flex-1')}>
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
                  {/* 日期框 = 月格日期框(24、全圓、左右 8 對稱、今天實心底);寫法同「+N」清單標題;不可點(D19) */}
                  <span
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(DATE_BOX_LAYOUT, 'rounded-full px-[var(--calendar-text-inset)] text-body font-medium whitespace-nowrap', isToday && 'bg-info text-on-emphasis')}
                  >
                    {dayTitle.format(day)}
                  </span>
                  <div role="list" className="flex flex-col gap-[var(--calendar-gap)] min-w-0">
                    {loading ? (
                      <div role="listitem"><Skeleton aria-hidden className="h-[var(--tag-height-md)] w-full" /></div>
                    ) : rows.map(({ entry, segment }) => {
                      const { time, name } = rowText(entry)
                      return (
                        <div key={entry.event.id} role="listitem">
                          <MonthEventPiece entry={entry} segment={segment} grid={null} color={eventColorOf(entry.event)} bar={barOf(entry.event)} time={time} name={name}
                            mode={eventModeOf(entry.event)} renderEventTile={renderEventTile} detailOpen={detailOpenIn('grid', entry.event.id)} />
                        </div>
                      )
                    })}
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
