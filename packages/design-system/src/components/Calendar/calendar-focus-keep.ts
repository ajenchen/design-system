// @internal — Calendar 格子區的焦點:握著焦點的那一格不見了,交給新畫面的停靠點(BL-1354);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 calendar.tsx 用。
// 規格:calendar.spec.md「A11y 預設」焦點那條;順序同 DateGrid(../DateGrid/date-grid.spec.md「顯示的月份被換掉時,焦點不掉出月曆」)。
import * as React from 'react'
import { focusableContainer, removalRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { handFocusTo, isFocusLost } from '@/design-system/lib/overlay-focus-return'
import { agendaRowsAt, eventPieceIn, originSlotOf } from './calendar-detail-state'
import { calendarTabStop } from './calendar-grid-helpers'

/**
 * 產品從外面換月 / 換週 / 換日 / 換檢視,或把握著焦點的事件拿掉:React 卸載那一格,焦點掉到 body(瀏覽器不會自己接)。
 * 記住格子區裡握著焦點的是誰,它被拿掉、焦點又真的掉了才接手;焦點在別處(含格子區開出來的浮層)不搶。
 * 看 DOM 而不看 render:週 / 日的方塊由時間格自己的 state 重排,Calendar 本體不一定重畫(同 Radix FocusScope 的做法)。
 */
export function useCalendarFocusKeep({
  view,
  gridRef,
  entryDayRef,
  entrySlotRef,
  dayStopByIso,
}: {
  /** 換檢視 = 整塊格子區換一個元素,要重新掛 */
  view: string
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  entryDayRef: React.MutableRefObject<string | null>
  entrySlotRef: React.MutableRefObject<string | null>
  dayStopByIso: (iso: string) => HTMLElement | null
}) {
  const heldRef = React.useRef<{ el: HTMLElement; agendaRows: ReturnType<typeof agendaRowsAt> } | null>(null)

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
      ?? removalRelayTarget(agendaRows.rows, agendaRows.index, grid.querySelector<HTMLElement>('button[data-calendar-list-row]'))
      ?? focusableContainer(grid)
  }
  const landingRef = React.useRef(landing)
  landingRef.current = landing

  React.useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const keep = () => {
      const held = heldRef.current
      if (!held || held.el.isConnected) return
      heldRef.current = null
      if (isFocusLost(document.activeElement, grid)) handFocusTo(landingRef.current(grid, held), { preventScroll: true })
    }
    keep()
    const observer = new MutationObserver(keep)
    observer.observe(grid, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [view, gridRef])

  return {
    onFocusCapture: (e: React.FocusEvent<HTMLElement>) => {
      const grid = gridRef.current
      heldRef.current = grid?.contains(e.target) ? { el: e.target, agendaRows: agendaRowsAt(grid, e.target) } : null
    },
    // 切到別的視窗也會收到 blur,那時 activeElement 還是它,焦點沒有離開
    onBlurCapture: (e: React.FocusEvent<HTMLElement>) => { if (document.activeElement !== e.target) heldRef.current = null },
  }
}
