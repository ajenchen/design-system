// @internal — Calendar 工具列零件讀的那一份(BL-137;calendar-parts.spec.md「工具列」)與 `views` 的展開。只給 calendar.tsx、
// ./calendar-toolbar.tsx 與 ./calendar-props.tsx(型別)用,不從 index 匯出(公開的型別 CalendarView / CalendarViewOption 由 calendar.tsx 轉出口)。
import * as React from 'react'

/** 四種檢視(calendar.spec.md「四種檢視」【C5】) */
export type CalendarView = 'month' | 'week' | 'day' | 'agenda'

/**
 * 工具列的操作零件各自不縮。規則 = action-bar.spec.md 第七節「搜尋框 / 標題」:標題是列裡唯一可壓縮的項目、操作群 `shrink-0`;
 * 行事曆的零件是工具列容器的直屬子項(收合 hook 要求),沒有包一層操作群,所以每一顆各自不縮。
 * Button 零件(下拉鈕、新事件、末端「…」)由 Button 自己保證不被擠(button.spec.md「橫排裡不被擠」,BL-243;起因 2026-12-04 user 抓到「新事件」被擠扁),
 * 要另外帶這個 class 的是**非 Button** 的零件:導覽區 `<nav>`、檢視切換的 SegmentedControl(三顆 Button 上也帶著,與 Button 自帶的重複、畫面不變)。
 * 閘 scripts/calendar-toolbar-parts-invariant.mjs NW10(每顆零件寬 = 不受擠時的寬、內容不超出)。
 */
export const TOOLBAR_ITEM_NO_SHRINK = 'shrink-0'

/**
 * `views` 的一項:檢視名,或帶停用與原因的寫法(BL-096,2026-12-01)。停用的項目照畫在檢視切換裡、不能切過去;
 * 給了 `disabledReason` 的方向鍵停得到、滑過與聚焦出原因、讀屏念得到(規則 segmented-control.spec.md「狀態 › disabled」)。
 * 參數名沿用 SegmentedControlItem / DropdownMenuItem 的 `disabled` + `disabledReason`。
 */
export type CalendarViewOption = CalendarView | { view: CalendarView; disabled?: boolean; disabledReason?: string }

/** 展開後的一項(Calendar 本體與檢視切換讀同一份) */
export interface ResolvedCalendarViewOption {
  view: CalendarView
  disabled: boolean
  disabledReason: string | undefined
}

/** `views` 展開成同一個形狀;沒傳 / 空陣列由呼叫端先換成預設 */
export function resolveCalendarViewOptions(views: readonly CalendarViewOption[]): ResolvedCalendarViewOption[] {
  return views.map((item) =>
    typeof item === 'string'
      ? { view: item, disabled: false, disabledReason: undefined }
      : { view: item.view, disabled: item.disabled === true, disabledReason: item.disabled === true ? item.disabledReason : undefined },
  )
}

/** 工具列零件讀的那一份(Calendar 本體算好、放在工具列容器上;字串全由本體給,零件不另讀 I18nProvider) */
export interface CalendarToolbarContextValue {
  navName: string
  prevName: string
  nextName: string
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  todayLabel: string
  createLabel: string
  /** 「新事件」:Calendar 的 `onCreateEvent`,或頁面明示 `hideCreate` 時 `'hidden'`(看明示的旗標,不看回呼有沒有傳 —— M23(f)) */
  create: { onClick: () => void } | 'hidden'
  title: string
  titleAs: 'h1' | 'h2' | 'h3'
  view: CalendarView
  viewOptions: readonly ResolvedCalendarViewOption[]
  viewNames: Record<CalendarView, string>
  viewSwitchName: string
  onViewChange: (view: CalendarView) => void
  /**
   * 工具列收合(calendar.spec.md「工具列」窄寬那條;action-bar.spec.md 第七節):工具列容器是 `useOverflowCollapse` 的容器,
   * 檢視切換與「新事件」把自己註冊給它(標題不註冊:它是列裡唯一可壓縮的項目,hook 以它的下限計)。
   */
  registerViewSwitch: (el: HTMLElement | null) => void
  registerCreate: (el: HTMLElement | null) => void
  /** 檢視切換此刻畫成下拉鈕(hook 的 `menuIndices`;寬回來就變回分段) */
  viewSwitchAsMenu: boolean
  /** 下拉鈕的讀屏名稱 = `labels.viewSwitchMenu(目前檢視名)`(按鈕上看得到的字在名稱的開頭) */
  viewSwitchMenuName: string
  /** 標題下限(px;Calendar 的 `titleMinWidth`) */
  titleMinWidth: number
}

const CalendarToolbarContext = React.createContext<CalendarToolbarContextValue | null>(null)

/** Calendar 本體用:把工具列零件要讀的值放在工具列容器上 */
export const CalendarToolbarProvider = CalendarToolbarContext.Provider

/** 零件讀 context;不在 `<Calendar toolbar>` 裡 = 程式錯誤,直接丟 */
export function useCalendarToolbar(part: string): CalendarToolbarContextValue {
  const ctx = React.useContext(CalendarToolbarContext)
  if (!ctx) throw new Error(`[Calendar] <${part}> 只能放在 <Calendar toolbar={…}> 裡(它讀的是那一個行事曆的期間、檢視與字串)。`)
  return ctx
}
