// @internal — Calendar 事件詳情浮層的狀態(開的是哪一筆、錨在哪、焦點歸還、就地編輯的提交;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 calendar.tsx 用。
// 外殼與欄位在 ./calendar-event-detail.tsx;規格 calendar.spec.md「事件詳情浮層」。
import * as React from 'react'
import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import { removalRelayTarget, renewedRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'
import { calendarSlotKey, calendarTabStop } from './calendar-grid-helpers'
import {
  detailRangeOf,
  toggleAllDayPatch,
  type CalendarRememberedTimes,
  type NormalizedCalendarEvent,
} from './calendar-layout'
import {
  createDetailAnchor,
  type CalendarEventDetail,
  type CalendarEventDetailEntry,
  type CalendarEventPatch,
} from './calendar-event-detail'
import type { CalendarEvent } from './calendar-props'
import { attrValue } from '@/design-system/lib/attr-value'

/** 議程裡的列;「+N」清單的列在 Portal 裡,不在格子區底下 */
const AGENDA_ROW = 'button[data-calendar-list-row]'

const agendaRowsIn = (grid: HTMLElement | null) => Array.from(grid?.querySelectorAll<HTMLElement>(AGENDA_ROW) ?? [])

/** 開的那一刻的議程列、它排第幾、看的是哪一段日期:關閉時那一列已卸載,DOM 裡找不到它原本的位置 */
export const agendaRowsAt = (grid: HTMLElement | null, opener: HTMLElement, period: string) => {
  const rows = agendaRowsIn(grid)
  return { rows, index: rows.indexOf(opener), period }
}

/** 議程那一列不在了 → 下一列 → 上一列;原本的一列都不剩:同一段日期 = 事件整份換了編號 → 新的裡面同一個位置,換了日期 → 沒有落點(由呼叫端決定) */
export const agendaSpot = (grid: HTMLElement | null, { rows, index, period }: ReturnType<typeof agendaRowsAt>, now: string) =>
  removalRelayTarget(rows, index, null) ?? (period === now ? renewedRelayTarget(agendaRowsIn(grid), index) : null)

/** 事件此刻在格子區裡可點的那一段 / 那一列 */
export const eventPieceIn = (grid: HTMLElement | null, eventId: string) =>
  grid?.querySelector<HTMLElement>(`:is([data-calendar-tile], ${AGENDA_ROW})[data-calendar-event-id="${attrValue(eventId)}"]`) ?? null

/** 詳情目標裡跟著「被點的那一個元素」走的部分:錨點、議程第幾列、在清單還是格陣(打開時與那個元素換新時各組一次) */
const openerPart = (grid: HTMLElement | null, opener: HTMLElement, list: HTMLElement | null, period: string) =>
  ({ opener, anchor: createDetailAnchor(opener, list), agendaRows: agendaRowsAt(grid, opener, period), host: list ? 'list' as const : 'grid' as const })

/** 議程那一列不在了:下一列 → 上一列 → 議程本身(清空時;平常不可聚焦,只在這一下補 tabindex、離開就拿掉,同 DataTable 清空) */
function agendaRelay(grid: HTMLElement | null, at: ReturnType<typeof agendaRowsAt>, period: string): HTMLElement | null {
  if (!grid || at.index < 0) return null
  const target = agendaSpot(grid, at, period) ?? grid
  if (target === grid) {
    grid.tabIndex = -1
    grid.addEventListener('blur', () => grid.removeAttribute('tabindex'), { once: true })
  }
  return target
}

/** 打開詳情的那一段原本在時間格的哪一格(= Esc 出格會回的那一格);「+N」清單 = 那一組「+N」開始的那一格 */
export function originSlotOf(anchor: HTMLElement, list: HTMLElement | null, entrySlot: string | null): string | null {
  if (list) {
    const [iso, time] = (list.getAttribute('data-calendar-more-list') ?? '').split('T')
    const [hours, minutes] = (time ?? '').split(':').map(Number)
    return calendarSlotKey(iso, time === undefined ? undefined : hours * 60 + minutes)
  }
  // 「+N」本身沒有 covers,它那一天在 more / more-day
  const covers = ['covers', 'more-day', 'more'].map((name) => anchor.getAttribute(`data-calendar-${name}`)).find((value) => value !== null)?.split(' ')
  if (!covers) return null
  if (entrySlot !== null && covers.includes(entrySlot.split('|')[0])) return entrySlot
  const start = anchor.dataset.calendarStart
  return calendarSlotKey(covers[0], start === undefined ? undefined : Number(start))
}

/**
 * 詳情浮層的狀態與處理(Calendar 本體呼叫一次)。回傳的 `openDetail` 是 Calendar 本體 eventModeOf 交給可點事件的那一支
 *(開不開內建詳情只問 calendar-layout.ts calendarEventOpensDetail,在本體判斷)。
 */
export function useCalendarEventDetail({
  normalizedEvents,
  eventDetail,
  isEditable,
  moreListDay,
  monthLayout,
  period,
  gridRef,
  entryDayRef,
  entrySlotRef,
  dayStopByIso,
}: {
  normalizedEvents: readonly NormalizedCalendarEvent<CalendarEvent>[]
  eventDetail: CalendarEventDetail<CalendarEvent> | undefined
  /** 這一筆此刻能不能改(唯讀的事件 / 來源 + 產品的 isEditable) */
  isEditable: (event: CalendarEvent) => boolean
  /** 「+N」清單開在哪一天(清單那一列換掉時跟過去) */
  moreListDay: string | null
  /** 事件版面(只當相依:週、量到的 k、語系變了,方塊重排或收進「+N」) */
  monthLayout: unknown
  /** 議程此刻看的是哪一段日期 */
  period: string
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  /** 進格那一天(./calendar-month-keyboard.ts):從格陣開時焦點的後備日 */
  entryDayRef: React.MutableRefObject<string | null>
  /** 週 / 日檢視進格那一格(./calendar-time-grid.tsx) */
  entrySlotRef: React.MutableRefObject<string | null>
  dayStopByIso: (iso: string) => HTMLElement | null
}) {
  // ── 事件詳情浮層(calendar.spec.md「事件詳情浮層」;外殼與欄位 ./calendar-event-detail.tsx)──────────────────────────────
  // 只記「開的是哪一筆、錨在哪、從哪裡開」;事件本身一律依 id 從當下的 events 取最新那一筆(元件不存事件,calendar.spec.md「禁止事項」第 2 條)。
  //   anchor = 交給 PopoverAnchor 的虛擬錨點(換錨點 = 換物件,Radix 才重算);opener = 打開它的那一段 / 那一列(焦點歸還、維持滑過色);
  //   originIso = 打開時是哪一天(打開它的元素與事件新位置都不在時,焦點回這一天的停靠點);host = 從格陣或「+N」清單開的。
  //   originSlot / agendaRows = 週 / 日、議程檢視的同一個後備:那一格的停靠點 / 接力用的列。
  type DetailTarget = { eventId: string; originIso: string | null; originSlot: string | null } & ReturnType<typeof openerPart>
  const [detailTarget, setDetailTarget] = React.useState<DetailTarget | null>(null)
  // 關閉的那一刻 detailTarget 已是 null,焦點歸還與卸載時的提交(InlineEdit 卸載仍在編輯 = 提交)讀這一份最後的目標
  const lastDetailTargetRef = React.useRef<DetailTarget | null>(null)
  React.useInsertionEffect(() => { if (detailTarget) lastDetailTargetRef.current = detailTarget })
  // 切成全天前記下的時間(UI 記憶,不是事件資料;期限 = Calendar 存活期間【AI 推導】;calendar-layout.ts CalendarRememberedTimes)
  const rememberedTimesRef = React.useRef(new Map<string, CalendarRememberedTimes>())
  // 「從最新那一筆算」:就地編輯的提交可能晚一拍(blur 的 rAF、點外面的 setTimeout、卸載),讀 ref 不讀 render 當下的閉包
  const latestNormalizedRef = useLatest(normalizedEvents)
  const latestEditableRef = useLatest(isEditable)
  const latestOfDetail = () => {
    const target = lastDetailTargetRef.current
    return target ? latestNormalizedRef.current.find((entry) => entry.event.id === target.eventId) ?? null : null
  }

  // 點事件(滑鼠點與格內導覽的 Enter / Space 同一條,MonthEventPieceShell 交出被點的元素):
  //   本檔只給錨點,開向不在這裡算 —— 詳情一律照 DS 子選單擺法先開右側、放不下由碰撞翻左(calendar.spec.md「事件詳情浮層」位置
  //   【DT-DIRECTION(定)】,calendar-event-detail.tsx;2026-11-26 前這裡依「那一天在星期的哪一半」朝格陣中央開,已撤);
  //   格陣裡 = 錨在被點的那一段;originIso(焦點後備)= 進格那一天(滑鼠按下的那一天 / F2 進來的那一天),不在這一段裡取第一天;
  //   清單裡 = 左右取清單外框、上下取那一列(水平貼著清單外緣、垂直對齊那一列),錨點元素 = 那一列(lib/overlay-nesting.ts 才認得「從清單開出來的」,清單不關)。
  const openDetail = (event: CalendarEvent, { anchor }: { anchor: HTMLElement }) => {
    const list = anchor.closest<HTMLElement>('[data-calendar-more-list]')
    const covers = anchor.getAttribute('data-calendar-covers')?.split(' ') ?? []
    const entry = entryDayRef.current
    const iso = list ? list.getAttribute('data-calendar-more-list') : (entry !== null && covers.includes(entry) ? entry : covers[0] ?? null)
    setDetailTarget({ eventId: event.id, originIso: iso, originSlot: originSlotOf(anchor, list, entrySlotRef.current), ...openerPart(gridRef.current, anchor, list, period) })
  }
  const detailNormalized = detailTarget ? normalizedEvents.find((entry) => entry.event.id === detailTarget.eventId) ?? null : null
  // 時間欄的值依 start / end 字面 memo:同一筆沒改就是同一個陣列(InlineEdit 以參照比對草稿有沒有變,每次新陣列會被當成改過)
  const detailRangeKey = detailNormalized ? detailRangeOf(detailNormalized).join('|') : null
  // 陣列只隨字面變(events 換了別筆、父層重畫都不換陣列;編輯中換陣列會讓沒改的草稿被當成改過)
  const detailRange = React.useMemo(() => (detailRangeKey === null ? null : (detailRangeKey.split('|') as [string, string])), [detailRangeKey])
  const detailEntry = React.useMemo<CalendarEventDetailEntry<CalendarEvent> | null>(
    () => (detailNormalized && detailRange ? { event: detailNormalized.event, allDay: detailNormalized.allDay, range: detailRange } : null),
    [detailNormalized, detailRange],
  )
  // 事件不在了(產品刪掉 / 換了 id)→ 關掉;打開它的那一段被換掉(改了日期、換週、清單那一列卸載)→ 新位置在畫面上就跟過去(換一個新錨點),
  // 不在就留在原位(錨點回上一次量到的矩形,calendar-event-detail.tsx createDetailAnchor)
  // 依賴 = 會讓那一段 / 那一列換掉或消失的每一個來源:目標本身、這一筆的最新資料(events 換了)、清單開在哪一天(清單那一列)、
  // 事件版面(週、量到的 k、語系變了,方塊重排或收進「+N」)。其他重畫不會換掉 DOM,不必重查(2026-11-26 前無依賴 = 每次重畫都跑)。
  useLayoutEffect(() => {
    if (!detailTarget) return
    if (!detailNormalized) { setDetailTarget(null); return }
    if (detailTarget.opener.isConnected) return
    const id = attrValue(detailTarget.eventId)
    const inList = detailTarget.host === 'list' && moreListDay !== null
      ? document.querySelector<HTMLElement>(`[data-calendar-more-list="${moreListDay}"] [data-calendar-event-id="${id}"]`)
      : null
    const next = inList ?? eventPieceIn(gridRef.current, detailTarget.eventId)
    if (next) {
      setDetailTarget({ ...detailTarget, ...openerPart(gridRef.current, next, next.closest<HTMLElement>('[data-calendar-more-list]'), period) })
    }
  }, [detailTarget, detailNormalized, moreListDay, monthLayout, period, gridRef])
  const closeDetail = () => setDetailTarget(null)
  // 詳情開著時按下另一筆(或同一筆)事件 = 換成那一筆:照升版前的時序,**按下那一刻先關、click 再由 openDetail 打開**(BL-233 升版回歸,新項待編號)。
  //   為什麼要自己關:@radix-ui/react-popover 1.3 起點外關閉延到 click 才判(dismissable-layer 1.2 deferPointerDownOutside),
  //   事件的 onClick 先把詳情換成那一筆、延後的「點外面」再把它關掉 → 詳情直接消失。鎖檔的 popover 1.1.15 在按下那一刻就關、click 再開,
  //   結果是換成那一筆;收起動畫中被重新打開由 lib/overlay-focus-return.ts useExitStartFocusReturn 重跑開啟落點 → 焦點進新詳情第一欄。
  //   calendar.spec.md 沒寫「詳情開著時點另一個事件」,行為以升版前實測為準(2026-12-07 radix 包,舊鎖檔建置 5d21f997 與新鎖檔建置逐格對照)。
  //   延後的那一下由 isSwitchPress 認出來(同一個 pointerdown 物件)、詳情的 onPointerDownOutside 擋掉,不關剛打開的那一筆。
  // 只有點了開內建詳情的事件掛這一支(calendar.tsx eventModeOf);交給 onEventClick 的照 Radix(click 先跑、之後關詳情,結果同升版前)。
  const switchPressRef = React.useRef<PointerEvent | null>(null)
  const pressDetailOpener = (press: PointerEvent) => {
    if (!detailTarget) return
    switchPressRef.current = press
    setDetailTarget(null)
  }
  const isSwitchPress = (press: Event) => press === switchPressRef.current
  // 焦點歸還(calendar.spec.md「事件詳情浮層」Esc / 點外面):回打開它的那一列 / 那一段;它不在了 → 事件新位置的方塊,再不在 → 原日期的停靠點,那一天也不在畫面上(開著時從外面換月)→ 新畫面的停靠點。
  // 週 / 日的停靠點是半小時一格 / 全天格(data-calendar-slot);議程沒有日期停靠點,照清單的移除接力:下一列 → 上一列 → 清單本身
  //(keyboard-model-canonical.md「鍵盤移除接力」)。
  // 指標在外面關的不搶焦點(returnFocusToOpener 的非 modal 規則)。
  const handleDetailCloseAutoFocus = (e: Event) => {
    const target = lastDetailTargetRef.current
    if (!target) return
    returnFocusToOpener(e, target.opener, {
      noTrigger: true,
      fallback: () =>
        eventPieceIn(gridRef.current, target.eventId)
        ?? (target.originSlot ? gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${target.originSlot}"]`) : null)
        ?? (target.originIso ? dayStopByIso(target.originIso) : null)
        ?? calendarTabStop(gridRef.current)
        ?? agendaRelay(gridRef.current, target.agendaRows, period),
    })
  }
  const handleDetailChange = (patch: CalendarEventPatch) => {
    const latest = latestOfDetail()
    // 編輯中變成不能改:「標題」「空的說明」整欄拿掉,就地編輯照卸載提交 → 這裡不送(../InlineEdit/inline-edit.spec.md「退出 edit 態」)
    if (latest && eventDetail && latestEditableRef.current(latest.event)) eventDetail.onEventChange(latest.event, patch)
  }
  const handleToggleAllDay = (nextAllDay: boolean) => {
    const latest = latestOfDetail()
    if (!latest || !eventDetail || latest.allDay === nextAllDay) return
    const id = latest.event.id
    const { patch, remember } = toggleAllDayPatch(latest, nextAllDay, rememberedTimesRef.current.get(id))
    if (remember) rememberedTimesRef.current.set(id, remember)
    else if (!nextAllDay) rememberedTimesRef.current.delete(id)
    eventDetail.onEventChange(latest.event, patch)
  }
  const isDetailOpener = (el: HTMLElement) => lastDetailTargetRef.current?.opener === el
  const detailOpenIn = (host: 'grid' | 'list', id: string) => detailTarget !== null && detailTarget.host === host && detailTarget.eventId === id

  return { openDetail, pressDetailOpener, isSwitchPress, closeDetail, detailTarget, detailEntry, handleDetailCloseAutoFocus, handleDetailChange, handleToggleAllDay, detailOpenIn, isDetailOpener }
}
