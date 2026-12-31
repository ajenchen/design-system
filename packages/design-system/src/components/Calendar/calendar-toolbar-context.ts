// @internal — Calendar 工具列零件讀的那一份(BL-137;calendar-parts.spec.md「工具列」)與 `views` 的展開。只給 calendar.tsx、
// ./calendar-toolbar.tsx、./calendar-toolbar-overflow.tsx 與 ./calendar-props.tsx(型別)用,不從 index 匯出(公開的型別 CalendarView / CalendarViewOption 由 calendar.tsx 轉出口)。
import * as React from 'react'
import { useOverflowCollapse } from '@/design-system/hooks/use-overflow-items'
import { useLatest } from '@/design-system/hooks/effects'

/** 五種檢視(calendar.spec.md「五種檢視」【C5】;年 = calendar-views.spec.md「年檢視」) */
export type CalendarView = 'month' | 'week' | 'day' | 'year' | 'agenda'

/**
 * 工具列的操作零件各自不縮。規則 = action-bar.spec.md 第七節「搜尋框 / 標題」:標題是列裡唯一可壓縮的項目、操作群 `shrink-0`;
 * 行事曆的零件是工具列容器的直屬子項(收合 hook 要求),沒有包一層操作群,所以每一顆各自不縮。
 * Button 零件(下拉鈕、新事件、末端「…」)由 Button 自己保證不被擠(button.spec.md「橫排裡不被擠」,BL-243;起因 2026-12-04 user 抓到「新事件」被擠扁),
 * 要另外帶這個 class 的是**非 Button** 的零件:導覽區 `<nav>`、檢視切換的 SegmentedControl(三顆 Button 上也帶著,與 Button 自帶的重複、畫面不變)。
 * 閘 scripts/gates/browser/calendar-toolbar-parts-invariant.mjs NW10(每顆零件寬 = 不受擠時的寬、內容不超出)。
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
export interface CalendarToolbarContextValue extends CalendarToolbarCollapseValue {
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
  /** 檢視切換此刻畫成下拉鈕(hook 的 `menuIndices`;寬回來就變回分段) */
  viewSwitchAsMenu: boolean
  /** 下拉鈕的讀屏名稱 = `labels.viewSwitchMenu(目前檢視名)`(按鈕上看得到的字在名稱的開頭) */
  viewSwitchMenuName: string
  /** 標題下限(px;Calendar 的 `titleMinWidth`) */
  titleMinWidth: number
  /** 末端「…」的讀屏名稱(`labels.toolbarMore`) */
  moreLabel: string
  /** 收進「…」的項目裡有套用中的:它的名稱(`labels.toolbarMoreApplied`) */
  moreAppliedLabel: (label: string, applied: string[]) => string
}

/**
 * 工具列收合(calendar.spec.md「工具列」窄寬那條;action-bar.spec.md 第七節):工具列容器是 `useOverflowCollapse` 的容器,
 * 檢視切換、「新事件」與產品包了 `CalendarToolbarItem` 的項目把自己註冊給它(標題不註冊:它是列裡唯一可壓縮的項目,hook 以它的下限計);
 * 末端「…」只有一顆:產品放了 `CalendarOverflowMenu` 就是那一顆(有固定項目 = 常駐),沒放 = Calendar 自己接上的那一顆(只有收了東西才出現)。
 * 由 `useCalendarToolbarCollapse` 建(calendar.tsx 呼叫),併進 `CalendarToolbarContextValue` 給零件讀。
 */
export interface CalendarToolbarCollapseValue {
  /** 檢視切換註冊(`priority` = 零件的 prop,不傳 0;menuFallback:那一階換成下拉鈕、永遠不進「…」;`menuWidthOf` = 下拉鈕換成最寬那一項時多寬;`menuKey` = 有哪幾項,變了就當場重量) */
  registerViewSwitch: (priority: number, menuWidthOf: (el: HTMLElement) => number, menuKey: string) => (el: HTMLElement | null) => void
  /** 「新事件」註冊(`priority` 不傳 1) */
  registerCreate: (priority: number) => (el: HTMLElement | null) => void
  /** 產品項目註冊(`CalendarToolbarItem` 的外框;索引由 `allocateToolbarItemIndex` 配) */
  registerToolbarItem: (index: number, priority: number) => (el: HTMLElement | null) => void
  /** 產品項目在 hook 裡的索引:從 2 起,依第一次畫出來的先後配(同 priority 時,hook 先收索引大的) */
  allocateToolbarItemIndex: () => number
  /** 此刻收進「…」的項目索引(hook 的 `overflowIndices`) */
  collapsedIndices: readonly number[]
  /** 收起時在「…」裡顯示的東西與它在工具列上的元素(選單照工具列上的先後列) */
  toolbarItems: CalendarToolbarItemRegistry
  /** 「…」觸發鈕的 ref:`product` = 產品的 `CalendarOverflowMenu`、`fallback` = Calendar 自己接上的;同時只有一顆註冊給 hook */
  overflowTriggerRef: (owner: 'product' | 'fallback', pinned: boolean) => (el: HTMLElement | null) => void
  /** 產品的 `CalendarOverflowMenu` 掛上時呼叫(回傳卸下時要叫的):掛著時 Calendar 不接自己的那一顆 */
  claimOverflow: () => () => void
}

/** hook 的項目索引:檢視切換 0、「新事件」1、產品的 `CalendarToolbarItem` 從 2 起 */
export const TOOLBAR_VIEW_SWITCH_INDEX = 0
export const TOOLBAR_CREATE_INDEX = 1
const FIRST_TOOLBAR_ITEM_INDEX = 2
/** 不傳 `priority` 時的值(= 2026-12-05 前 calendar.tsx 寫死的,畫面不變):檢視切換 0、「新事件」1 —— 數字越大越晚收 */
export const DEFAULT_VIEW_SWITCH_PRIORITY = 0
export const DEFAULT_CREATE_PRIORITY = 1

/** 一個會收的項目:收起時在「…」裡顯示的東西(「新事件」由選單自己畫,這裡是 null)與它在工具列上的元素 */
export interface CalendarToolbarItemEntry {
  el: HTMLElement | null
  menuItem: React.ReactNode
  /** 套用中時的名字(`CalendarToolbarItem` 的 `applied`) */
  applied?: string
}
export interface CalendarToolbarItemRegistry {
  entries: Map<number, CalendarToolbarItemEntry>
  /** 「…」的選單開著時訂閱:產品項目每次畫完通知它重畫(menuItem 換了,例:篩選打勾,選單裡跟著變) */
  listeners: Set<() => void>
}

type ElementRef = (el: HTMLElement | null) => void

/**
 * 工具列收合的接線(calendar.tsx 呼叫一次):hook 本身 + 零件要的註冊函式。
 * 「…」同時只讓一顆註冊給 hook(`registerTrigger()` 每一組只記一顆):產品的優先,沒有才用 Calendar 自己接上的 —— 兩顆同時掛著的那一刻
 * (產品的剛掛上、Calendar 的還沒拿掉)也不會把產品那一顆的註冊蓋掉或在拿掉時一起清掉。
 */
export function useCalendarToolbarCollapse() {
  const collapse = useOverflowCollapse<HTMLDivElement>({ hiddenByProductOnly: true })
  const latest = useLatest(collapse)
  const [store] = React.useState(() => ({
    toolbarItems: { entries: new Map(), listeners: new Set() } as CalendarToolbarItemRegistry,
    refs: new Map<string, ElementRef>(),
    nextIndex: FIRST_TOOLBAR_ITEM_INDEX,
    product: null as { el: HTMLElement; pinned: boolean } | null,
    fallback: null as HTMLElement | null,
    registered: null as { el: HTMLElement; pinned: boolean } | null,
  }))
  const [claims, setClaims] = React.useState(0)

  const cachedRef = React.useCallback((key: string, make: () => ElementRef) => {
    let ref = store.refs.get(key)
    if (!ref) { ref = make(); store.refs.set(key, ref) }
    return ref
  }, [store])
  /** 把「此刻該註冊的那一顆」交給 hook(換了才換:先退掉舊的、再登記新的) */
  const syncTrigger = React.useCallback(() => {
    const next = store.product ?? (store.fallback ? { el: store.fallback, pinned: false } : null)
    const cur = store.registered
    if (cur?.el === next?.el && cur?.pinned === next?.pinned) return
    if (cur) latest.current.registerTrigger(undefined, { pinned: cur.pinned })(null)
    if (next) latest.current.registerTrigger(undefined, { pinned: next.pinned })(next.el)
    store.registered = next
  }, [store, latest])
  // 不變的函式(產品「…」的 layout effect 依賴它;每次換新會讓它每次重畫都退掉再登記)
  const claimOverflow = React.useCallback(() => {
    setClaims((n) => n + 1)
    return () => setClaims((n) => n - 1)
  }, [])

  const value: CalendarToolbarCollapseValue = {
    registerViewSwitch: (priority, menuWidthOf, menuKey) => collapse.registerItem(TOOLBAR_VIEW_SWITCH_INDEX, { priority, menuFallback: true, menuWidthOf, menuKey }),
    registerCreate: (priority) => {
      const register = collapse.registerItem(TOOLBAR_CREATE_INDEX, { priority })
      return cachedRef(`create\u0000${priority}`, () => (el) => {
        register(el)
        if (el) store.toolbarItems.entries.set(TOOLBAR_CREATE_INDEX, { el, menuItem: null })
        else store.toolbarItems.entries.delete(TOOLBAR_CREATE_INDEX)
      })
    },
    registerToolbarItem: (index, priority) => collapse.registerItem(index, { priority }),
    allocateToolbarItemIndex: () => store.nextIndex++,
    collapsedIndices: collapse.overflowIndices,
    toolbarItems: store.toolbarItems,
    overflowTriggerRef: (owner, pinned) => cachedRef(`more\u0000${owner}\u0000${pinned}`, () => (el) => {
      if (owner === 'product') store.product = el ? { el, pinned } : null
      else store.fallback = el
      syncTrigger()
    }),
    claimOverflow,
  }
  return {
    containerRef: collapse.containerRef,
    overflowsAfterCollapse: collapse.overflowsAfterCollapse,
    viewSwitchAsMenu: collapse.menuIndices.includes(TOOLBAR_VIEW_SWITCH_INDEX),
    /** 產品的 `CalendarOverflowMenu` 掛著(Calendar 不接自己的「…」) */
    productOverflow: claims > 0,
    value,
  }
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
