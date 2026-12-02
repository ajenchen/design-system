/**
 * Calendar 工具列的標準零件(BL-137,0.1.0-beta.158;規則 calendar.spec.md「工具列」)
 *
 * 行事曆工具列跟表格一樣由產品自己組:DS 提供標準零件 + 一組預設排法(= 2026-12-01 前的長相,不另訂排法)。
 * user 2026-12-01(逐字,governance/backlog/items.json BL-137 source):「我覺得應該是要跟表格一樣可以組，然後 ds 不用定排法吧？
 * 反正行事曆和表格本來就已經有一套工具列的預設長相，目前這長相就已經是建議的樣子了吧」;
 * 「這句我覺得沒問題：「DS 提供各自的標準零件和一組預設排法。行事曆的零件是上一段、今天、下一段、期間標題、檢視切換、新事件；表格是搜尋、篩選、排序、欄位顯示。」」
 *
 * ── 零件(六個 + 包住導覽鈕的 nav)──
 *   CalendarNavigation   導覽區 <nav aria-label>(「A11y 預設」第一條:‹ / 今天 / › 包在 nav landmark 裡;名稱照舊 navAriaLabel / labels.viewNav)
 *   CalendarPrevButton   上一段 ‹(text sm 圖示鈕;名稱照舊 prevAriaLabel / labels.weekPrev …)
 *   CalendarTodayButton  今天(tertiary sm;字照舊 todayLabel)
 *   CalendarNextButton   下一段 ›
 *   CalendarTitle        期間標題(text-body-lg font-medium、截斷才出完整提示、層級 titleAs;flex-1 —— 它把後面的零件推到右邊)
 *   CalendarViewSwitch   檢視切換(SegmentedControl sm;只開一種檢視時不畫 —— 停用的項目也算一種,BL-096)
 *   CalendarCreateButton 新事件(primary sm + Plus;按了呼叫 Calendar 的 onCreateEvent;頁面明示 hideCreate 時不畫)
 * 預設排法(不傳 `toolbar`)= calendar.tsx 的 `CalendarDefaultToolbarContent`(不匯出):左〔‹〕〔今天〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕
 * (action-bar.spec.md:109 標題在左、按鈕靠右;:121 primary 在業務層最右)—— 與拆零件前同一份 DOM(閘 scripts/calendar-toolbar-parts-invariant.mjs)。
 * 產品傳 `toolbar` 就整列換成產品組的內容(放在同一個工具列容器裡:一列 sm、子項 gap-2、貼邊時左右 loose —— 容器與間距照舊由 Calendar 給,不另訂排法)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button(text sm iconOnly / tertiary sm / primary sm), SegmentedControl(sm;disabled + disabledReason), TruncatedText]
 * - patterns: [action-bar(排法:action-bar.spec.md:109 / :121)]
 * - 字串:全部由 Calendar 本體算好放進 context(prevAriaLabel / nextAriaLabel / navAriaLabel / todayLabel / createLabel / labels.*),
 *   零件不另讀 I18nProvider、不另寫預設字 —— 字串只有一個住處(calendar.tsx)。
 *
 * 世界級:行事曆工具列由產品組 —— FullCalendar headerToolbar「An object can be supplied with properties `start/center/end` or `left/center/right`.」,
 * 內建按鈕名 title / prev / next / today / 檢視名(https://fullcalendar.io/docs/headerToolbar);React Big Calendar `components={{ toolbar: MyToolbar }}`,
 * 工具列收 view / views / label / onNavigate / onView(https://github.com/jquense/react-big-calendar/blob/master/src/Toolbar.js)。
 * 表格工具列由零件組 —— MUI X Data Grid「You can use the Toolbar and various other Data Grid components when you need to customize the toolbar.」
 * (https://mui.com/x/react-data-grid/components/toolbar/)。
 */
import * as React from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'

// 零件讀的那一份(期間、檢視、字串、「新事件」)與 `views` 的展開住 ./calendar-toolbar-context.ts(@internal,不從 index 匯出)
import { useCalendarToolbar, type CalendarView } from './calendar-toolbar-context'

/**
 * 導覽區:把上一段 / 今天 / 下一段包成 `<nav aria-label>`(calendar.spec.md「A11y 預設」第一條)。名稱跟著檢視換
 * (月 = `navAriaLabel`、週 / 日 / 議程 = `labels.viewNav`),由 Calendar 給。子項間距 gap-2(按鈕群 8px)。
 */
export function CalendarNavigation({ children }: { children: React.ReactNode }) {
  const { navName } = useCalendarToolbar('CalendarNavigation')
  // gap-2 = 按鈕群 8px(utility-registry canonical_micro_geometry;calendar-geometry-invariant 只在 <nav> 上放行)
  return (
    <nav className="flex items-center gap-2" aria-label={navName}>
      {children}
    </nav>
  )
}

/** 上一段 ‹:月 −1 個月、週 −1 週、日 −1 天、議程 −agendaDayCount 天(calendar-views.spec.md「工具列」‹ ›) */
export function CalendarPrevButton() {
  const { prevName, onPrev } = useCalendarToolbar('CalendarPrevButton')
  return <Button variant="text" size="sm" iconOnly startIcon={ChevronLeft} aria-label={prevName} onClick={onPrev} />
}

/** 今天:跳到含今天的那一段,鍵盤停靠點落在今天(calendar.spec.md「工具列」‹ › 與「今天」) */
export function CalendarTodayButton() {
  const { todayLabel, onToday } = useCalendarToolbar('CalendarTodayButton')
  return (
    <Button variant="tertiary" size="sm" onClick={onToday}>
      {todayLabel}
    </Button>
  )
}

/** 下一段 › */
export function CalendarNextButton() {
  const { nextName, onNext } = useCalendarToolbar('CalendarNextButton')
  return <Button variant="text" size="sm" iconOnly startIcon={ChevronRight} aria-label={nextName} onClick={onNext} />
}

/**
 * 期間標題:月 =「2026年7月」、週 / 議程 = 年月(跨月 = 月份區間)、日 = 年月日不寫星期【TITLE-MONTH(定)】。字樣 `text-body-lg font-medium`(header-canonical.spec.md:100),
 * 層級由 Calendar 的 `titleAs` 給;截斷才出完整文字提示(tooltip.spec.md「截斷文字」)。它撐開中間(flex-1),後面的零件因此靠右。
 */
export function CalendarTitle() {
  const { title, titleAs: TitleTag } = useCalendarToolbar('CalendarTitle')
  return (
    <TitleTag className="text-body-lg font-medium text-foreground flex-1 min-w-0 truncate">
      {/* display="block":標題元素是 block container */}
      <TruncatedText display="block">{title}</TruncatedText>
    </TitleTag>
  )
}

/**
 * 檢視切換:SegmentedControl `sm`(segmented-control.spec.md:47「Filter / toolbar 的分段切換:…日 / 週 / 月」;切的是內容、不是整塊容器,所以不是 Tabs,同檔 :57)。
 * 項目順序 = `views` 的順序;只開一種檢視時不畫 —— 看 `views` 有幾項(停用的也算),不看回呼有沒有傳(M23(f))。
 * 停用的項目照畫、不能切;有原因的方向鍵停得到、出原因(BL-096)。窄寬時不換成下拉、不內建單字母快捷鍵。
 */
export function CalendarViewSwitch() {
  const { view, viewOptions, viewNames, viewSwitchName, onViewChange } = useCalendarToolbar('CalendarViewSwitch')
  if (viewOptions.length <= 1) return null
  return (
    <SegmentedControl size="sm" aria-label={viewSwitchName} value={view} onValueChange={(next) => onViewChange(next as CalendarView)}>
      {viewOptions.map((item) => (
        <SegmentedControlItem key={item.view} value={item.view} disabled={item.disabled} disabledReason={item.disabledReason}>
          {viewNames[item.view]}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

/**
 * 新事件:全域新增入口(primary sm + Plus;字照舊 `createLabel`),按了呼叫 Calendar 的 `onCreateEvent`(必填或明示 `hideCreate` 二擇一,
 * 型別層逼出來 —— 元件沒有內建的新增行為,M23(f))。頁面明示 `hideCreate`(新增入口由頁面 / 產品提供)時這一顆不畫。
 * 產品要「新增 ▾」選單(先選種類:活動 / 任務…)就明示 `hideCreate`、在自己組的工具列裡放開選單的按鈕
 * (BL-127:user 2026-12-01「若可以客製化，我們就是提供一個一組最通用的工具按鈕 然後消費者可以自行增刪改」)。
 */
export function CalendarCreateButton() {
  const { createLabel, create } = useCalendarToolbar('CalendarCreateButton')
  if (create === 'hidden') {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[Calendar] 傳了 hideCreate(新增入口由頁面提供)又在 toolbar 裡放 <CalendarCreateButton>:這一顆不畫。')
    }
    return null
  }
  return (
    <Button variant="primary" size="sm" startIcon={Plus} onClick={create.onClick}>
      {createLabel}
    </Button>
  )
}
