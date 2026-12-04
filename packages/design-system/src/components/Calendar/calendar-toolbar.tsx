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
 *   CalendarTitle        期間標題(text-body-lg font-medium、截斷才出完整提示、層級 titleAs;flex-1 + 下限 titleMinWidth —— 它把後面的零件推到右邊、列裡唯一可壓縮)
 *   CalendarViewSwitch   檢視切換(寬 = SegmentedControl sm、窄 = 寫著目前檢視的下拉鈕;只開一種檢視時不畫 —— 停用的項目也算一種,BL-096)
 *   CalendarCreateButton 新事件(primary sm + Plus;按了呼叫 Calendar 的 onCreateEvent;頁面明示 hideCreate 時不畫;最窄時收進工具列末端的「…」)
 * 窄寬(2026-12-04 D14 / BL-183 延伸;calendar.spec.md「工具列」窄寬那條):工具列容器是 useOverflowCollapse 的容器(calendar.tsx),
 * 標題縮到下限 → 檢視切換換成下拉鈕 → 「新事件」收進末端「…」(calendar-toolbar-overflow.tsx,@internal)→ 仍放不下 = 工具列帶 data-overflowing、交給產品。
 * 預設排法(不傳 `toolbar`)= calendar.tsx 的 `CalendarDefaultToolbarContent`(不匯出):左〔‹〕〔今天〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕
 * (action-bar.spec.md:109 標題在左、按鈕靠右;:121 primary 在業務層最右)—— 與拆零件前同一份 DOM(閘 scripts/calendar-toolbar-parts-invariant.mjs)。
 * 產品傳 `toolbar` 就整列換成產品組的內容(放在同一個工具列容器裡:一列 sm、子項 gap-2、貼邊時左右 loose —— 容器與間距照舊由 Calendar 給,不另訂排法)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button(text sm iconOnly / tertiary sm / primary sm;下拉鈕 tertiary sm + endIcon ChevronDown), SegmentedControl(sm;disabled + disabledReason),
 *   DropdownMenu(RadioGroup / RadioItem;disabledReason), TruncatedText]
 * - patterns: [action-bar(排法:action-bar.spec.md:109 / :121;窄寬:第七節「搜尋框 / 標題」與「列裡有單選分段時」)]
 * - hooks: [useOverflowCollapse(menuFallback / menuIndices;註冊在 calendar.tsx)]
 * - tokens: [--layout-space-loose(標題與右邊零件之間)、--spacing(工具列欄距 gap-2 的單位)]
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
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'

// 零件讀的那一份(期間、檢視、字串、「新事件」)與 `views` 的展開住 ./calendar-toolbar-context.ts(@internal,不從 index 匯出)
import { TOOLBAR_ITEM_NO_SHRINK, useCalendarToolbar, type CalendarView } from './calendar-toolbar-context'

/**
 * 導覽區:把上一段 / 今天 / 下一段包成 `<nav aria-label>`(calendar.spec.md「A11y 預設」第一條)。名稱跟著檢視換
 * (月 = `navAriaLabel`、週 / 日 / 議程 = `labels.viewNav`),由 Calendar 給。子項間距 gap-2(按鈕群 8px)。
 */
export function CalendarNavigation({ children }: { children: React.ReactNode }) {
  const { navName } = useCalendarToolbar('CalendarNavigation')
  // gap-2 = 按鈕群 8px(utility-registry canonical_micro_geometry;calendar-geometry-invariant 只在 <nav> 上放行)
  // shrink-0:操作不被擠(action-bar.spec.md 第七節「搜尋框 / 標題」:標題是列裡唯一可壓縮的項目;零件是工具列的直屬子項,各自不縮 —— 見 TOOLBAR_ITEM_NO_SHRINK)
  return (
    <nav className={`flex items-center gap-2 ${TOOLBAR_ITEM_NO_SHRINK}`} aria-label={navName}>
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
 * 標題列規則(action-bar.spec.md 第七節「搜尋框 / 標題」,2026-12-04 BL-183 延伸到行事曆):它是工具列裡**唯一可壓縮**的項目 ——
 * 明確下限 = Calendar 的 `titleMinWidth`(預設 160,D13)、沒有上限;與右邊的零件之間 = loose(工具列欄距 gap-2 + 這裡補 loose − gap-2,
 * 同 stories-helpers/scene/title-row.ts TITLE_ROW_TITLE_GAP 的算式),在右邊零件前一個 loose 才截斷。
 * 收合時 hook 以下限計(不註冊、不撐開):按鈕在第幾階只看工具列寬,月(標題短)與跨月週(標題長)同寬時同一階。
 */
export function CalendarTitle() {
  const { title, titleAs: TitleTag, titleMinWidth } = useCalendarToolbar('CalendarTitle')
  return (
    <TitleTag
      data-calendar-title=""
      className="text-body-lg font-medium text-foreground flex-1 truncate me-[calc(var(--layout-space-loose)_-_var(--spacing)_*_2)]"
      style={{ minInlineSize: titleMinWidth }}
    >
      {/* display="block":標題元素是 block container */}
      <TruncatedText display="block">{title}</TruncatedText>
    </TitleTag>
  )
}

/**
 * 檢視切換:寬 = SegmentedControl `sm`(segmented-control.spec.md:47「Filter / toolbar 的分段切換:…日 / 週 / 月」;切的是內容、不是整塊容器,所以不是 Tabs,同檔 :57)。
 * 項目順序 = `views` 的順序;只開一種檢視時不畫 —— 看 `views` 有幾項(停用的也算),不看回呼有沒有傳(M23(f))。
 * 停用的項目照畫、不能切;有原因的方向鍵停得到、出原因(BL-096)。不內建單字母快捷鍵。
 * 窄 = 下拉鈕(D14 乙,user 2026-12-04「d14 選乙」):標題縮到下限、工具列還放不下時的**第一階**換成一顆寫著目前檢視的
 * `Button tertiary sm` + 向下箭頭,點開 `DropdownMenu` 單選(RadioItem;停用項照帶原因;選了之後選單保持開啟 = dropdown-menu.spec.md「Item 類型」RadioItem 列);
 * 寬回來就變回分段。分段控制不收進「…」(segmented-control.spec.md「規模限制」不支援 overflow)—— 換不換由工具列的 `useOverflowCollapse`
 * 依寬度決定(`menuFallback`,calendar.tsx 註冊),這裡只照 `viewSwitchAsMenu` 畫。
 * 下拉鈕的寬 = 最寬那一項的字寬(各項疊在同一格、只顯示目前那一項)【AI 推導】:換檢視時按鈕不變寬窄,工具列在第幾階只看工具列寬、不看目前選哪一個。
 * 世界級:Primer「For narrow spaces, use icons only or replace the control with an ActionMenu.」、`variant` 的 `'dropdown'` 畫
 * `<ActionMenu.Button>{getChildText(selectedChild)}</ActionMenu.Button>`(https://primer.style/product/components/segmented-control/guidelines/ ;
 * https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/SegmentedControl/SegmentedControl.tsx#L159-L172);Spectrum「the selected item is displayed inside the menu button when collapsed」
 * (https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html)。讀屏名稱照 Primer 的「目前值, 控件名」順序(`labels.viewSwitchMenu`)。
 */
export function CalendarViewSwitch() {
  const { view, viewOptions, viewNames, viewSwitchName, viewSwitchMenuName, onViewChange, registerViewSwitch, viewSwitchAsMenu } = useCalendarToolbar('CalendarViewSwitch')
  if (viewOptions.length <= 1) return null
  if (viewSwitchAsMenu) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={registerViewSwitch} variant="tertiary" size="sm" endIcon={ChevronDown} aria-label={viewSwitchMenuName} data-calendar-view-menu="" className={TOOLBAR_ITEM_NO_SHRINK}>
            {/* 各項的字疊在同一格(看不見、讀屏略過),按鈕寬 = 最寬那一項;只顯示目前那一項 */}
            <span className="inline-grid">
              {viewOptions.map((item) => (
                <span key={item.view} aria-hidden className={item.view === view ? 'col-start-1 row-start-1' : 'invisible col-start-1 row-start-1'}>
                  {viewNames[item.view]}
                </span>
              ))}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label={viewSwitchName}>
          <DropdownMenuRadioGroup value={view} onValueChange={(next) => onViewChange(next as CalendarView)}>
            {viewOptions.map((item) => (
              <DropdownMenuRadioItem key={item.view} value={item.view} disabled={item.disabled} disabledReason={item.disabledReason}>
                {viewNames[item.view]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <SegmentedControl ref={registerViewSwitch} size="sm" className={TOOLBAR_ITEM_NO_SHRINK} aria-label={viewSwitchName} value={view} onValueChange={(next) => onViewChange(next as CalendarView)}>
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
  const { createLabel, create, registerCreate } = useCalendarToolbar('CalendarCreateButton')
  if (create === 'hidden') {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[Calendar] 傳了 hideCreate(新增入口由頁面提供)又在 toolbar 裡放 <CalendarCreateButton>:這一顆不畫。')
    }
    return null
  }
  // 窄寬(action-bar.spec.md 第七節第 3 條「主按鈕最後保留 label」):它是工具列的主按鈕 —— 保留字、不收成圖示,
  // 檢視切換換成下拉鈕之後仍放不下才收進工具列末端的「…」(calendar.tsx 註冊:priority 最高、不給 iconOnlyFallback)
  return (
    <Button ref={registerCreate} variant="primary" size="sm" startIcon={Plus} onClick={create.onClick} className={TOOLBAR_ITEM_NO_SHRINK}>
      {createLabel}
    </Button>
  )
}
