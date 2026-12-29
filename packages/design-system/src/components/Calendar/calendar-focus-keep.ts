// @internal — Calendar 格子區的焦點:握著焦點的那一格不見了,交給新畫面的停靠點(BL-1354);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 calendar.tsx 用。
// 規格:calendar.spec.md「A11y 預設」焦點那條;順序同 DateGrid(../DateGrid/date-grid.spec.md「顯示的月份被換掉時,焦點不掉出月曆」)。
import * as React from 'react'
import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import { focusableContainer } from '@/design-system/lib/collection-removal-focus'
import { isFocusLost, relayRemovedFocus } from '@/design-system/lib/overlay-focus-return'
import { agendaRowsAt, agendaSpot, eventPieceIn, originSlotOf } from './calendar-detail-state'
import { calendarTabStop } from './calendar-grid-helpers'

/**
 * 產品從外面換月 / 換週 / 換日 / 換檢視,或把握著焦點的事件拿掉:React 卸載那一格,焦點掉到 body(瀏覽器不會自己接)。
 * 記住格子區裡握著焦點的是誰,它被拿掉了才動:掉了就接手、在別處不搶只留落點(判斷只有一支,lib/overlay-focus-return.ts `relayRemovedFocus`)。
 * 除了自己重畫,也看 DOM:週 / 日的方塊由時間格自己的 state 重排,Calendar 本體不一定重畫(同 Radix FocusScope 的做法)。
 */
export function useCalendarFocusKeep({
  view,
  period,
  gridRef,
  entryDayRef,
  entrySlotRef,
  dayStopByIso,
  isDetailOpener,
}: {
  /** 換檢視 = 整塊格子區換一個元素,要重新掛 */
  view: string
  /** 議程此刻看的是哪一段日期 */
  period: string
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  entryDayRef: React.MutableRefObject<string | null>
  entrySlotRef: React.MutableRefObject<string | null>
  dayStopByIso: (iso: string) => HTMLElement | null
  /** 內建詳情是從它打開的:關閉時的落點由詳情自己算(./calendar-detail-state.ts),這裡不登記 */
  isDetailOpener: (el: HTMLElement) => boolean
}) {
  /** 格子區裡最後一個握著焦點的;`left` = 焦點已經離開它 */
  const heldRef = React.useRef<{ el: HTMLElement; agendaRows: ReturnType<typeof agendaRowsAt>; left: boolean } | null>(null)

  const landing = (grid: HTMLElement, { el, agendaRows }: NonNullable<typeof heldRef.current>): HTMLElement => {
    const stop = calendarTabStop(grid)
    const slotAt = (key: string) => grid.querySelector<HTMLElement>(`[data-calendar-slot="${key}"]`)
    // 事件 / 「+N」:同一筆還畫著 → 它;不在 → 進格那一格(同詳情關閉時的順序,./calendar-detail-state.ts handleDetailCloseAutoFocus)
    const eventId = el.dataset.calendarEventId
    const slot = el.getAttribute('data-calendar-slot') ?? originSlotOf(el, null, entrySlotRef.current)
    const [iso, row] = slot?.split('|') ?? []
    const covers = el.getAttribute('data-calendar-covers')?.split(' ') ?? []
    const day = entryDayRef.current !== null && covers.includes(entryDayRef.current) ? entryDayRef.current : iso
    // 週 / 日:那一格不在了 → 停靠點那一天的同一列(換週保留捲動位置,跳回 scrollTime 那一列會離開使用者正在看的時段)
    const stopIso = stop?.getAttribute('data-calendar-slot')?.split('|')[0]
    return (eventId ? eventPieceIn(grid, eventId) : null)
      ?? (slot ? slotAt(slot) ?? slotAt(`${stopIso}|${row}`) : null)
      ?? (day ? dayStopByIso(day) : null)
      ?? stop
      ?? agendaSpot(grid, agendaRows, period)
      ?? grid.querySelector<HTMLElement>('button[data-calendar-list-row]')
      ?? focusableContainer(grid)
  }
  const keep = () => {
    const held = heldRef.current, grid = gridRef.current
    if (!held || held.el.isConnected || !grid) return
    heldRef.current = null
    if (isDetailOpener(held.el) && (held.left || !isFocusLost(document.activeElement, grid))) return
    relayRemovedFocus({ element: held.el, layers: [], left: held.left }, grid, () => (gridRef.current ? latest.current.landing(gridRef.current, held) : null), { preventScroll: true })
  }
  const latest = useLatest({ landing, keep })

  // 本體重畫:同一次更新裡就接好。同一刻打開的對話框之後才記開啟者,記到的就是新的那一格
  useLayoutEffect(() => latest.current.keep())
  // 只有時間格自己重排:看 DOM
  useLayoutEffect(() => {
    if (!gridRef.current) return
    const observer = new MutationObserver(() => latest.current.keep())
    observer.observe(gridRef.current, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [view, gridRef, latest])

  return {
    onFocusCapture: (e: React.FocusEvent<HTMLElement>) => {
      const grid = gridRef.current
      if (grid?.contains(e.target)) heldRef.current = { el: e.target, agendaRows: agendaRowsAt(grid, e.target, period), left: false }
    },
    // 切到別的視窗也會收到 blur,那時 activeElement 還是它,焦點沒有離開
    onBlurCapture: (e: React.FocusEvent<HTMLElement>) => { if (heldRef.current && document.activeElement !== e.target) heldRef.current.left = true },
  }
}
