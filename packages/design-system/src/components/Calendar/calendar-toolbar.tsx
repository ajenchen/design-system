/**
 * Calendar 工具列的標準零件(BL-137,0.1.0-beta.158;規則 calendar.spec.md「工具列」)
 *
 * 行事曆工具列跟表格一樣由產品自己組:DS 提供標準零件 + 一組預設排法(= 2026-12-01 前的長相,不另訂排法)。
 * user 2026-12-01(逐字,governance/backlog/items.json BL-137 source):「我覺得應該是要跟表格一樣可以組，然後 ds 不用定排法吧？
 * 反正行事曆和表格本來就已經有一套工具列的預設長相，目前這長相就已經是建議的樣子了吧」;
 * 「這句我覺得沒問題：「DS 提供各自的標準零件和一組預設排法。行事曆的零件是上一段、今天、下一段、期間標題、檢視切換、新事件；表格是搜尋、篩選、排序、欄位顯示。」」
 *
 * ── 零件(六個 + 包住導覽鈕的 nav)──
 *   CalendarNavigation   導覽區 <nav aria-label>(「A11y 預設」第一條:今天 / ‹ / › 包在 nav landmark 裡;名稱照舊 navAriaLabel / labels.viewNav)
 *   CalendarPrevButton   上一段 ‹(text sm 圖示鈕;名稱照舊 prevAriaLabel / labels.weekPrev …)
 *   CalendarTodayButton  今天(tertiary sm;字照舊 todayLabel)
 *   CalendarNextButton   下一段 ›
 *   CalendarTitle        期間標題(text-body-lg font-medium、截斷才出完整提示、層級 titleAs;flex-1 + 下限 titleMinWidth —— 它把後面的零件推到右邊、列裡唯一可壓縮)
 *   CalendarViewSwitch   檢視切換(寬 = SegmentedControl sm、窄 = 寫著目前檢視的下拉鈕;只開一種檢視時不畫 —— 停用的項目也算一種,BL-096)
 *   CalendarCreateButton 新事件(primary sm + Plus;按了呼叫 Calendar 的 onCreateEvent;頁面明示 hideCreate 時不畫;最窄時收進工具列末端的「…」)
 * 窄寬(2026-12-04 D14 / BL-183 延伸;calendar.spec.md「工具列」窄寬那條):工具列容器是 useOverflowCollapse 的容器(calendar.tsx),
 * 標題縮到下限 → 檢視切換換成下拉鈕 → 「新事件」收進末端「…」(calendar-toolbar-overflow.tsx,@internal)→ 仍放不下 = 工具列帶 data-overflowing、交給產品。
 * 誰先收由產品定(2026-12-05 第 12 項;calendar-parts.spec.md「工具列」「窄寬時誰先收」):
 *   CalendarViewSwitch / CalendarCreateButton 的 priority(預設 0 / 1)、CalendarToolbarItem 包住產品自己的按鈕一起收(priority 必填、收起時在「…」顯示 menuItem)、
 *   CalendarOverflowMenu 末端「…」(產品固定項目 + 收起的項目;放了它 Calendar 不接自己的,一列只有一顆)。
 * 預設排法(不傳 `toolbar`)= calendar.tsx 的 `CalendarDefaultToolbarContent`(不匯出):左〔今天〕〔‹〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕
 * (action-bar.spec.md「對齊方向的決定」標題在左、按鈕靠右;「全局排序」primary 在業務層最右)—— 與拆零件前同一份 DOM(閘 scripts/gates/browser/calendar-toolbar-parts-invariant.mjs)。
 * 產品傳 `toolbar` 就整列換成產品組的內容(放在同一個工具列容器裡:一列 sm、子項 gap-2、貼邊時左右 loose —— 容器與間距照舊由 Calendar 給,不另訂排法)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button(text sm iconOnly / tertiary sm / primary sm;下拉鈕 tertiary sm + endIcon ChevronDown), SegmentedControl(sm;disabled + disabledReason),
 *   DropdownMenu(RadioGroup / RadioItem;disabledReason), TruncatedText]
 * - patterns: [action-bar(排法:action-bar.spec.md「對齊方向的決定」「全局排序」;窄寬:第七節「搜尋框 / 標題」與「列裡有單選分段時」)]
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
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, PlainDropdownMenuContent as DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'

// 零件讀的那一份(期間、檢視、字串、「新事件」)與 `views` 的展開住 ./calendar-toolbar-context.ts(@internal,不從 index 匯出)
import {
  DEFAULT_CREATE_PRIORITY,
  DEFAULT_VIEW_SWITCH_PRIORITY,
  TOOLBAR_ITEM_NO_SHRINK,
  useCalendarToolbar,
} from './calendar-toolbar-context'
// 末端「…」的實作(產品放的與 Calendar 自己接上的同一份;@internal)
import { CalendarToolbarOverflowMenu } from './calendar-toolbar-overflow'
import { calendarFontOf, calendarTextRuler } from './calendar-geometry'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { layoutBorderBox } from '@/design-system/lib/layout-box'

/**
 * 導覽區:把今天 / 上一段 / 下一段包成 `<nav aria-label>`(calendar.spec.md「A11y 預設」第一條)。名稱跟著檢視換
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
 * 期間標題:月 =「2026年7月」、週 / 議程 = 年月(跨月 = 月份區間)、日 = 年月日不寫星期【TITLE-MONTH(定)】。字樣 `text-body-lg font-medium`(header-canonical.spec.md「5. Title typography」),
 * 層級由 Calendar 的 `titleAs` 給;截斷才出完整文字提示(tooltip.spec.md「截斷文字」)。它撐開中間(flex-1),後面的零件因此靠右。
 * 標題列規則(action-bar.spec.md 第七節「搜尋框 / 標題」,2026-12-04 BL-183 延伸到行事曆):它是工具列裡**唯一可壓縮**的項目 ——
 * 明確下限 = Calendar 的 `titleMinWidth`(預設 128,D13)、沒有上限;與右邊的零件之間 = loose(工具列欄距 gap-2 + 這裡補 loose − gap-2,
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
 * `Button tertiary sm` + 向下箭頭,點開 `DropdownMenu` 單選(RadioItem;停用項照帶原因;選完就關 = action-bar.spec.md「列裡有單選分段時」);
 * 寬回來就變回分段。分段控制不收進「…」(segmented-control.spec.md「規模限制」不支援 overflow)—— 換不換由工具列的 `useOverflowCollapse`
 * 依寬度決定(`menuFallback`,calendar.tsx 註冊),這裡只照 `viewSwitchAsMenu` 畫。
 * 下拉鈕就是一顆普通的 Button:只放目前那一項的字,寬跟著字走。工具列在第幾階仍只看工具列寬、不看目前選哪一個:
 * 判斷時以最寬那一項留位(`menuWidthOf`),目前那一項比較窄時多出來的由標題吃掉 —— 不然同一個寬度下換一次檢視,「新事件」就跟著收起或跑出來【AI 推導】。
 * 寬跟著字走的對照(2026-12-30 實量):Google Calendar 同一頁換檢視,Week 104 / Month 110 / Schedule 129(https://calendar.google.com/calendar/embed?src=en.usa%23holiday%40group.v.calendar.google.com ,換 mode=WEEK / MONTH / AGENDA);
 * Primer 下拉版 Raw 99 / Blame 111 / Preview 123(https://primer.style/react/storybook/?path=/story/components-segmentedcontrol-features--variant-narrow-action-menu)。
 * 世界級:Primer「For narrow spaces, use icons only or replace the control with an ActionMenu.」、`variant` 的 `'dropdown'` 畫
 * `<ActionMenu.Button>{getChildText(selectedChild)}</ActionMenu.Button>`(https://primer.style/product/components/segmented-control/guidelines/ ;
 * https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/SegmentedControl/SegmentedControl.tsx#L159-L172);Spectrum「the selected item is displayed inside the menu button when collapsed」
 * (https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html)。讀屏名稱照 Primer 的「目前值, 控件名」順序(`labels.viewSwitchMenu`)。
 */
export interface CalendarViewSwitchProps {
  /**
   * 窄寬時換成下拉鈕的先後:數字越大越晚換(同 `useOverflowCollapse` 的 `priority`;與「新事件」、`CalendarToolbarItem` 排在同一列)。
   * 不傳 = 0(= 2026-12-05 前的寫死值,畫面不變)。只決定先後 —— 這一顆只會換成下拉鈕,**永遠不進「…」**(action-bar.spec.md 第七節「列裡有單選分段時」)。
   */
  priority?: number
}

export function CalendarViewSwitch({ priority = DEFAULT_VIEW_SWITCH_PRIORITY }: CalendarViewSwitchProps = {}) {
  const { view, viewOptions, viewNames, viewSwitchName, viewSwitchMenuName, onViewChange, registerViewSwitch: register, viewSwitchAsMenu } = useCalendarToolbar('CalendarViewSwitch')
  // 名字串成一條當依賴:檢視增減、換語言時換一個函式,工具列才會重新登記、重量
  const names = viewOptions.map((item) => viewNames[item.view]).join('\n')
  const menuWidthOf = React.useCallback((el: HTMLElement) => {
    const ruler = calendarTextRuler(calendarFontOf(el))
    // canvas 不看字距:讀者把字距調大時自己加
    const spacing = parseFloat(getComputedStyle(el).letterSpacing) || 0
    const width = (text: string) => ruler(text) + spacing * [...text].length
    // 量字與排版差不到 0.05px:往上取整,每一種檢視算出來才是同一個數
    return Math.ceil(layoutBorderBox(el).width - width(el.textContent ?? '') + Math.max(...names.split('\n').map(width)) - 0.05)
  }, [names])
  const registerViewSwitch = register(priority, menuWidthOf)
  const onValueChange = onViewChange as (next: string) => void
  if (viewOptions.length <= 1) return null
  if (viewSwitchAsMenu) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={registerViewSwitch} variant="tertiary" size="sm" endIcon={ChevronDown} aria-label={viewSwitchMenuName} data-calendar-view-menu="" className={TOOLBAR_ITEM_NO_SHRINK}>
            {viewNames[view]}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label={viewSwitchName}>
          <DropdownMenuRadioGroup value={view} onValueChange={onValueChange}>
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
    <SegmentedControl ref={registerViewSwitch} size="sm" className={TOOLBAR_ITEM_NO_SHRINK} aria-label={viewSwitchName} value={view} onValueChange={onValueChange}>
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
export interface CalendarCreateButtonProps {
  /**
   * 窄寬時收進「…」的先後:數字越大越晚收(同 `useOverflowCollapse` 的 `priority`)。不傳 = 1(= 2026-12-05 前的寫死值,畫面不變)。
   * 它是工具列的主按鈕:預設值高於其他零件的預設(檢視切換 0),所以預設排法裡它最晚收 =「主按鈕最後保留 label」
   *(action-bar.spec.md 第七節「末端溢出的操作列」第 3 條)。數字直接比、不另設硬規則:誰先收由消費端決定(同檔「量法」段「誰先收、誰當群組代表由消費端決定」)。
   */
  priority?: number
}

export function CalendarCreateButton({ priority = DEFAULT_CREATE_PRIORITY }: CalendarCreateButtonProps = {}) {
  const { createLabel, create, registerCreate: register } = useCalendarToolbar('CalendarCreateButton')
  const registerCreate = register(priority)
  if (create === 'hidden') {
    if (process.env.NODE_ENV !== 'production') {
      dsDevWarn('calendar/create-button-hidden', '[Calendar] 傳了 hideCreate(新增入口由頁面提供)又在 toolbar 裡放 <CalendarCreateButton>:這一顆不畫。')
    }
    return null
  }
  // 窄寬(action-bar.spec.md 第七節第 3 條「主按鈕最後保留 label」):它是工具列的主按鈕 —— 保留字、不收成圖示,
  // 檢視切換換成下拉鈕之後仍放不下才收進工具列末端的「…」(不給 iconOnlyFallback;預設 priority 1 = 預設排法裡最晚收的)
  return (
    <Button ref={registerCreate} variant="primary" size="sm" startIcon={Plus} onClick={create.onClick} className={TOOLBAR_ITEM_NO_SHRINK}>
      {createLabel}
    </Button>
  )
}

export interface CalendarToolbarItemProps {
  /**
   * 窄寬時收進「…」的先後:數字越大越晚收(同 `useOverflowCollapse` 的 `priority`;與檢視切換 0、「新事件」1 排在同一列)。
   * 必填:不給的話會跟內建的值並列,誰先收說不清。要讓主按鈕「新事件」最後收(action-bar.spec.md 第七節「末端溢出的操作列」第 3 條
   * 「主按鈕最後保留 label」),給得比它小(它預設 1);產品要改順序就自己給數字(同檔「量法」段:誰先收由消費端決定)。
   */
  priority: number
  /**
   * 收起時在工具列末端「…」裡顯示的東西,照它在工具列上的位置排在固定項目之後。一般按鈕給 `DropdownMenuItem`(帶同一個圖示與字);
   * 會開選單的按鈕(例:篩選)給 `DropdownMenuSub`(子選單裡放同一份選項)。
   */
  menuItem: React.ReactNode
  /** 這一項現在有東西套用著(例:篩選有條件)時給它的名字,沒套用就不給:收進「…」後,「…」跟著變成按下的樣子、名稱說出是哪幾項(同 `ToolbarItem` 的 `applied`) */
  applied?: string
  /** 工具列上的那一顆(產品自己的按鈕,或包著它的 `DropdownMenu`) */
  children: React.ReactNode
}

/**
 * 產品自己的項目參與工具列收合(2026-12-05 第 12 項;calendar-parts.spec.md「工具列」):包起來的那一顆放不下時整顆收起、改在末端「…」裡顯示 `menuItem`;
 * **沒包的產品按鈕永遠不收**(與 2026-12-05 前一樣)。收的先後照 `priority`,與檢視切換、「新事件」同一列排(useOverflowCollapse)。
 * 外面多一層 `<div>`:hook 要量得到寬、收起時寫 `hidden` 的元素(包著 `DropdownMenu` 的按鈕時,DropdownMenu 本身不畫 DOM、拿不到 ref)【AI 推導】;
 * 只有收合用,不加間距(間距照舊由工具列 gap-2 給)、不縮(hook 也會寫 flex-shrink 0)。
 * 世界級:Fluent UI `OverflowItem` 的 `priority`「A higher priority means the item overflows later.」
 * (https://raw.githubusercontent.com/microsoft/fluentui/aab8a8e024f5737d9de74b96777f6b5f7d0213bb/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts);
 * Carbon `PageHeaderContentPageActionItem` 每一項同時給按鈕 `body` 與選單項 `menuItem`
 * (https://raw.githubusercontent.com/carbon-design-system/carbon/86071e15ded0f81d21bb26d59de13da1e663098c/packages/react/src/components/PageHeader/PageHeaderContentPageActions.tsx)。
 */
export function CalendarToolbarItem({ priority, menuItem, applied, children }: CalendarToolbarItemProps) {
  const { allocateToolbarItemIndex, registerToolbarItem, toolbarItems } = useCalendarToolbar('CalendarToolbarItem')
  const [index] = React.useState(allocateToolbarItemIndex)
  const register = registerToolbarItem(index, priority)
  const elRef = React.useRef<HTMLDivElement | null>(null)
  const ref = React.useCallback((el: HTMLDivElement | null) => {
    elRef.current = el
    register(el)
  }, [register])
  // 每次畫完把最新的 menuItem 交給「…」(選單開著時通知它重畫:例 篩選打勾,子選單裡的勾跟著變);卸下時拿掉
  useLayoutEffect(() => {
    toolbarItems.entries.set(index, { el: elRef.current, menuItem, applied })
    for (const notify of toolbarItems.listeners) notify()
    return () => { toolbarItems.entries.delete(index) }
  })
  return (
    <div ref={ref} data-calendar-toolbar-item="" className={`flex ${TOOLBAR_ITEM_NO_SHRINK}`}>
      {children}
    </div>
  )
}

export interface CalendarOverflowMenuProps {
  /**
   * 產品固定放在「…」裡的項目(`DropdownMenuItem` / `DropdownMenuSub`…,例:匯出、行事曆設定)。給了 = 「…」**常駐**,
   * 收起的項目(「新事件」、`CalendarToolbarItem`)接在後面、中間一條分隔線;不給 = 只有收了東西才出現(同沒放這一顆時 Calendar 自己接上的)。
   */
  children?: React.ReactNode
}

/**
 * 工具列末端的「…」(2026-12-05 第 12 項;action-bar.spec.md 第六節「末端溢出」:一個溢出按鈕,在操作列絕對末端)。放在 `toolbar` 的最後。
 * 一列只有一顆:放了這一顆,Calendar 就不接自己的那一顆 —— 產品不必再畫自己的「更多」,窄寬也不會出現兩顆(BL-244)。
 * 有固定項目時常駐 = hook `registerTrigger(group, { pinned: true })`(action-bar.spec.md「群組溢出」節「永久的」溢出)。
 * 圖示 `MoreVertical`、讀屏名稱 `labels.toolbarMore`,由 Calendar 給(ui-development.md「Icon canonical」Overflow)。
 * 命名:同 Tabs 的 `TabsOverflowMenu`(tabs.tsx)。
 */
export function CalendarOverflowMenu({ children }: CalendarOverflowMenuProps) {
  return <CalendarToolbarOverflowMenu owner="product">{children}</CalendarToolbarOverflowMenu>
}
