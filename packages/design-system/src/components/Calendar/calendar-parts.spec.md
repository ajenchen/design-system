# Calendar 由產品組的零件:工具列、來源、檢視先開一種(calendar 的分節)

> **本檔是 Calendar「產品自己組」的那幾塊的規格**(2026-12-01 新開,0.1.0-beta.158:`calendar.spec.md` 扣掉自動維護段已近 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500,同 `./calendar-views.spec.md` 的分法)。工具列的長相與共用規則(一列 sm、在框外、間距、標題字樣)住 `./calendar.spec.md`「工具列」,週 / 日 / 議程的 API 住 `./calendar-views.spec.md`「API」;本檔只寫「DS 給零件、產品來組」多出來的。本檔內文沒寫檔名的節名指 `./calendar.spec.md` 的節。
>
> **Layout Family**:同 `calendar.spec.md`(非 4-Family,屬 page-composite);來源清單的一列屬 Family 2(List item,scanning)的 SelectionItem variant(`../../patterns/element-anatomy/item-anatomy.spec.md`「SelectionItem variant」)。
>
> 標記:【AI 推導】= 由既有規範或研究推出,user 可推翻;user 原話逐字收在 `./calendar-decision-ledger.spec.md`(TOOLBAR-PARTS / SOURCE-TOGGLE / CREATE-ENTRY 列;待辦 BL-137 / BL-127)。研究正本:交接資料夾 `notes/decisions/research-112-calendar-sources-2026-12-01.md`(來源)、`notes/decisions/research-158-decisions-interaction-2026-12-01.md`(BL-096)。

## 工具列:標準零件 + 一組預設排法(BL-137)

user 2026-12-01(逐字):「我覺得應該是要跟表格一樣可以組，然後 ds 不用定排法吧？反正行事曆和表格本來就已經有一套工具列的預設長相，目前這長相就已經是建議的樣子了吧」(句尾問句語氣照錄);「這句我覺得沒問題：「DS 提供各自的標準零件和一組預設排法。行事曆的零件是上一段、今天、下一段、期間標題、檢視切換、新事件；表格是搜尋、篩選、排序、欄位顯示。」」。

| 零件 | 長相(與拆零件前同一份) | 讀的值(全由 Calendar 本體給,零件不另讀字串) |
|---|---|---|
| `CalendarNavigation` | `<nav aria-label>` 包住下面三顆,鈕距 8 | 名稱 = 月 `navAriaLabel`、週 / 日 / 議程 `labels.viewNav` |
| `CalendarPrevButton` / `CalendarNextButton` | `Button text sm` 圖示鈕 ‹ / › | 跳幅與名稱照 `./calendar-views.spec.md`「工具列」‹ › |
| `CalendarTodayButton` | `Button tertiary sm`「今天」 | `todayLabel` |
| `CalendarTitle` | 期間標題 `text-body-lg font-medium`、截斷才出提示、層級 `titleAs`;**撐開中間**(後面的零件因此靠右)、列裡唯一可壓縮,下限 `titleMinWidth`(預設 128),與右邊零件之間 loose(`./calendar.spec.md`「工具列」標題條) | 月 / 週 / 日 / 議程各自的標題;`titleMinWidth` |
| `CalendarViewSwitch` | 寬 = `SegmentedControl sm`;工具列放不下時 = 寫著目前檢視的下拉鈕(`Button tertiary sm` + `ChevronDown`,`DropdownMenu` 單選;`./calendar.spec.md`「工具列」窄寬那條),寬回來變回分段、永遠不進「…」;`views` 只有一項時不畫(停用的也算一項,見下方「檢視先開一種」)。選填 `priority`(換成下拉鈕的先後,預設 0;見下方「窄寬時誰先收」) | `views` / `view` / `labels.viewSwitch` / `labels.viewSwitchMenu` |
| `CalendarCreateButton` | `Button primary sm` + Plus「新事件」;最窄時收進工具列末端的「…」(保留字、不收成圖示)。選填 `priority`(預設 1) | 按了呼叫 `onCreateEvent`;明示 `hideCreate` 時不畫 |
| `CalendarToolbarItem` | 包住產品自己的一顆按鈕(或包著它的 `DropdownMenu`)、外面一層不加間距的 `<div>`;放不下時整顆收起,改在「…」裡顯示 `menuItem`。`priority` 必填、`menuItem` 必填;**沒包的產品按鈕永遠不收** | 不讀字串(按鈕與選單項都由產品畫) |
| `CalendarOverflowMenu` | 末端「…」(`Button text sm` 圖示鈕 `MoreVertical`),放在 `toolbar` 最後;children = 產品固定放在裡面的項目 —— 給了就常駐,選單 = 固定項目 → 分隔線 → 收起的項目;沒給 = 只有收了東西才出現 | 讀屏名稱 `labels.toolbarMore` |

- **預設排法 = 拆零件前的長相,不另訂排法**:不傳 `toolbar` 時 Calendar 畫 左〔今天〕〔‹〕〔›〕(2026-12-10 起「今天」在 ‹ 左邊,見 `./calendar.spec.md`「工具列」排法)+ 標題,右〔檢視切換〕〔+ 新事件〕(`../../patterns/action-bar/action-bar.spec.md`「二、標準結構」「對齊方向的決定」標題在左、按鈕靠右;同檔「業務操作」「全局排序」primary 在業務層最右)。
- **產品自己組 = 傳 `toolbar`**:整列換成產品組的內容,容器照舊由 Calendar 給(一列 sm、子項 `gap-2`、對齊格子區兩緣、貼邊時左右 loose,見「工具列」「外殼」)—— 產品只決定放哪些零件、加哪些自己的按鈕(篩選、⋮、來源…)、拿掉哪些;加進來的按鈕照 `../../patterns/action-bar/action-bar.spec.md` 選 variant 與排序(可配置資料操作的 variant 見該檔「可配置資料操作」表、「脈絡暗示可點」表與「Variant 選擇 narrow scope」表;範例裡只有圖示的篩選 = `text` + `pressed`;帶字的「來源 ▾」(開下拉選單的鈕)= `tertiary`(Button 預設)、不帶 `pressed` —— AI 建議、user 2026-12-02 採納,逐字「按鈕問題照你建議」(BL-191;經過見 BL-198);通用規則 = 該檔「三之一」推論「同一排的帶字鈕不混框」(同一排已有帶框的「今天」→ 帶字鈕跟著帶框,純圖示鈕維持 `text`;2026-12-03 BL-191);全域溢出放最右)。範例 `calendar.stories.tsx`「工具列由產品自己組:任務篩選與更多」(下游 BL-094 的工具列插槽需求)。
- **鍵盤 = 工具列的**(2026-12-19 BL-633):工具列容器是 `role="toolbar"`(名稱 `labels.toolbar`,預設「行事曆工具列」),按鍵見 `./calendar.spec.md`「A11y 預設」—— 產品放進來的按鈕、`CalendarToolbarItem` 包的按鈕一樣自動接上,不必另寫。別放自己用 `←` `→` 的控件(搜尋框放工具列外面)。規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」;閘 `scripts/gates/browser/calendar-toolbar-parts-invariant.mjs` TB 段。
- **「新事件」照舊二擇一**:`onCreateEvent` 或 `hideCreate`(「日期格與事件方塊:可點或唯讀」【維持 U1】)。產品要「新增 ▾」選單(先選活動 / 任務)時明示 `hideCreate`、在自己組的工具列放開選單的按鈕;DS 給的是最通用的單一入口 —— user 2026-12-01(逐字,BL-127):「其實我覺得兩種情況應該都有可能發生，取決於產品，但這個其實也跟上面提出此類工具列要能夠客製化是息息相關的，若可以客製化，我們就是提供一個一組最通用的工具按鈕 然後消費者可以自行增刪改」。範例「多個來源:會議、任務與公司活動」。
- **末端「…」一列只有一顆**(2026-12-05 第 12 項,AI 建議、user 採納,原話「都照你建議，讓消費者自訂順序不會做很久的話也可以這次做一做，畢竟你這些修改也要時間」(交接資料夾 `notes/b160/decisions-morning.md`「2026-12-05 上午」第 12 項);BL-244):產品在 `toolbar` 最後放了 `CalendarOverflowMenu` 就是那一顆,Calendar 不再接自己的;沒放 = Calendar 在內容之後接上(預設排法同一顆),只有收了東西才出現。產品的固定項目(匯出、設定…)放進 `CalendarOverflowMenu` 的 children,不另畫自己的「更多」—— 否則窄寬時會有兩顆(`../../patterns/action-bar/action-bar.spec.md` 第六節「末端溢出」:一個溢出按鈕,在操作列絕對末端)。實作 `./calendar-toolbar-overflow.tsx`(產品的與 Calendar 接上的同一份)。
- **窄寬時誰先收由產品定(2026-12-05 第 12 項,同上原話)**:收合順序照各零件的 `priority`(數字越大越晚收,同 `../../hooks/use-overflow-items.ts` `useOverflowCollapse`;檢視切換、「新事件」與產品包了 `CalendarToolbarItem` 的項目排在同一列)。不傳時檢視切換 0、「新事件」1(= 之前寫死的值,畫面不變);檢視切換那一階照舊是換成下拉鈕、永遠不進「…」(`../../patterns/action-bar/action-bar.spec.md` 第七節「列裡有單選分段時」)。**數字直接比、不另設硬規則**:誰先收由消費端決定(同檔第七節「量法」段:「依消費端給的 `priority`(數字越大越晚收)…誰先收、誰當群組代表由消費端決定」);DS 預設讓主按鈕「新事件」最晚收(它的預設值高於其他零件的預設)=「主按鈕最後保留 label」(同檔第七節「末端溢出的操作列」第 3 條)—— 要讓主按鈕最後收,產品項的 `priority` 給得比它小;產品要改順序就自己給數字(協調者依這兩行定,2026-12-05)。收起的項目在「…」裡照它們在工具列上的先後,接在固定項目之後、中間一條分隔線(同檔第六節「選單內用 section divider 表達功能分群」;`action-bar.stories.tsx` 段落群常駐選單同一種排法)【AI 推導】。`menuItem`:一般按鈕給 `DropdownMenuItem`;會開選單的按鈕(篩選)給 `DropdownMenuSub`,子選單裡放同一份選項 —— 勾選框是顏色圖例的(來源)用 `DropdownMenuCheckboxItem` 的 `checkboxColor`,顏色與工具列上那份相同(`../DropdownMenu/dropdown-menu.spec.md`「Item 類型」勾選框染色,2026-12-05)。範例「工具列由產品自己組:任務篩選與更多」。世界級:Fluent UI `OverflowItem` `priority`「A higher priority means the item overflows later.」(<https://raw.githubusercontent.com/microsoft/fluentui/aab8a8e024f5737d9de74b96777f6b5f7d0213bb/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts>);Android `orderInCategory`「The order of importance of the item within a group.」(<https://developer.android.com/guide/topics/resources/menu-resource>);Carbon 頁首操作每一項同時給按鈕 `body` 與選單項 `menuItem`(<https://raw.githubusercontent.com/carbon-design-system/carbon/86071e15ded0f81d21bb26d59de13da1e663098c/packages/react/src/components/PageHeader/PageHeaderContentPageActions.tsx>)。
- **零件只能放在 `<Calendar toolbar>` 裡**(讀的是那一個行事曆的期間、檢視與字串),放在外面開發期直接報錯。
- 世界級:FullCalendar 工具列由產品排「An object can be supplied with properties `start/center/end` or `left/center/right`.」,內建按鈕名 title / prev / next / today / 檢視名(<https://fullcalendar.io/docs/headerToolbar>);React Big Calendar 整條工具列可換成產品的元件 `toolbar: MyToolbar,`,工具列收 `view` / `views` / `label` / `onNavigate` / `onView`(<https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js>、<https://github.com/jquense/react-big-calendar/blob/master/src/Toolbar.js>);表格那一邊 MUI X Data Grid「You can use the Toolbar and various other Data Grid components when you need to customize the toolbar.」(<https://mui.com/x/react-data-grid/components/toolbar/>)。
- 命名三重測試【AI 推導】(三題都過才採用):

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `toolbar` | AgentMessage `toolbar`(那一列工具列的內容,同義) | React Big Calendar `components.toolbar`;FullCalendar `headerToolbar`(上列網址) | 無 |
  | `CalendarPrevButton` / `CalendarNextButton` / `CalendarTodayButton` | 本元件 `prevAriaLabel` / `nextAriaLabel` / `todayLabel`;DS 子零件 = 元件名 + 部位(`PopoverTitle`) | FullCalendar 按鈕名 `prev` / `next` / `today`(上列網址) | 無 |
  | `CalendarTitle` | 本元件 `titleAs`(工具列標題);`PopoverTitle` / `DialogTitle` 同義 | FullCalendar `title`「text containing the current month/week/day」(上列網址) | 無(事件標題是 `CalendarEvent.title` 欄位,不是元件) |
  | `CalendarViewSwitch` | 本元件 `labels.viewSwitch` | FullCalendar 檢視名按鈕「button that will switch the calendar to any of the available views」(上列網址) | 無 |
  | `CalendarCreateButton` / `CalendarNavigation` | 本元件 `createLabel` / `onCreateEvent`、`navAriaLabel` | — (DS 內部部位名,② 以 DS 既有寫法為準) | 無 |
  | `priority`(2026-12-05) | `../../hooks/use-overflow-items.ts` `registerItem(index, { priority })`、`../../patterns/action-bar/action-bar.spec.md` 第七節「量法」段 | Fluent UI `OverflowItem` `priority`(<https://raw.githubusercontent.com/microsoft/fluentui/aab8a8e024f5737d9de74b96777f6b5f7d0213bb/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts>);Android `orderInCategory`(<https://developer.android.com/guide/topics/resources/menu-resource>;同概念、名字不同) | 只在示範資料裡當工單欄位(不是元件 prop) |
  | `CalendarToolbarItem` / `menuItem`(2026-12-05) | hook 的 `registerItem`;零件前綴 `Calendar…` | Fluent UI `OverflowItem`(<https://raw.githubusercontent.com/microsoft/fluentui/aab8a8e024f5737d9de74b96777f6b5f7d0213bb/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts>);Carbon 頁首操作 `menuItem`(<https://raw.githubusercontent.com/carbon-design-system/carbon/86071e15ded0f81d21bb26d59de13da1e663098c/packages/react/src/components/PageHeader/PageHeaderContentPageActions.tsx>) | DS 裡沒有 `menuItem` prop |
  | `CalendarOverflowMenu`(2026-12-05) | Tabs `TabsOverflowMenu`(`../Tabs/tabs.tsx`) | — (② 以 DS 既有寫法為準) | 取代內部的 `CalendarToolbarOverflow`,沒有別義 |

- 機械:`scripts/gates/browser/calendar-toolbar-parts-invariant.mjs`(TP1 預設排法 = 拆零件前的形狀、TP2 照文件用零件組的 = 不傳 `toolbar` 逐字同 DOM 同位置、TP3 間距 8 / 對齊格子區兩緣 / 高 = sm;PO1 範例「工具列由產品自己組」收的先後 = 檢視切換 → 篩選 → 新增、一列只有一顆「…」、「…」選單 = 固定項目 → 分隔線 → 收起的項目;PR1 篩選的 priority 換成 2 時先後跟著變;`--selftest` 改一處預設排法、收起的產品項留在列上、「…」少了收起的項目必紅)。

## 來源(BL-112 / BL-127)

來源 = 事件從哪裡來(某一本行事曆、專案任務、公司活動)。**DS 只做零件,產品決定要不要放面板、放哪、要哪些操作** —— user 2026-12-01(逐字,BL-137):「Q4照你建議」(Q4 建議 = DS 做來源零件(資料模型、清單一列、新增入口、顯示 / 隱藏參數),產品決定要不要放面板、放哪、要哪些操作)。

| 零件 | 是什麼 |
|---|---|
| 資料模型 | `CalendarEventSource { id, name, color?, readOnly? }`;事件以 `CalendarEvent.eventSourceId` 指向其中一筆;Calendar 收 `eventSources` |
| 顯示 / 隱藏參數 | Calendar 的 `eventSourceVisibility`(受控,`{ [id]: false }` = 藏,沒寫 = 顯示 —— 同 DataTable 欄位顯示 `columnVisibility` 的形狀);產品存成使用者偏好,清單與月曆讀同一份 |
| 清單一列(常駐側欄) | `CalendarEventSourceItem`:〔勾選框(染成來源色)〕〔名稱〕……〔操作位 `actions`,例 ⋯ 改名 / 改色 / 移除〕;點名稱也切換;列自帶左右 loose 與 md 掃描列的上下內距;停用照 Checkbox 停用。**只放非浮層的清單**(常駐側欄、設定頁) |
| 清單一列(浮層) | 浮層的 body 是一份可選清單 → 走選單列,不用裸勾選框自組(`../../patterns/overlay-surface/overlay-surface.spec.md`「浮層的 body 是一份可選清單」,2026-09-17 user 拍板;最近的同目的寫法 `../../stories-helpers/scene/status-filter-popover.tsx` 的 Command + CommandItem 勾選):`<CommandItem checkbox checkboxColor={來源色} checked>`,勾選指示染成來源色(MenuItem 的 `checkboxColor`,原樣交給 Checkbox `color`)。**浮層清單不放「⋯」**:列是 listbox 的選項,選項裡不能再有按鈕;改名、改色、移除放常駐側欄或產品的管理頁。範例「多個來源:會議、任務與公司活動」的「來源」浮層長得像選單:沒有標題列(浮層以 `aria-label` 取名,`../Popover/popover.spec.md`「A11y 預設」naked popover)、`width="hug"` + `minWidth={240}`(= SelectMenu 預設下限,`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」)—— user 2026-12-02 逐字「行事曆來源的選單，不要有 header 吧？直接用像是 select menu 那種 ssot,且最小寬度大概 240px左右看怎樣合適」(BL-198;240 這個值【AI 推導】照 SelectMenu);選單底部的「新增來源」開新增對話框(見下方「新增來源的對話框」) |
| 新增入口 | **浮層選單** = 選單底部的 `CalendarAddEventSourceButton`:`Button tertiary sm` + Plus「新增來源」(面板裡「加一筆」的既有寫法,同 DataTable 排序面板「加排序」);`onClick` 必填(M23(f))。**常駐側欄** = 群組標題列尾的＋:`SidebarGroupAction`(`icon={Plus}`,讀屏名稱「新增來源」),同側欄其他群組「加一個」的寫法(`../Sidebar/sidebar.spec.md`);按下去先出選單挑現成的(下一列)。**兩個入口開同一個對話框**(同一個元件,不各做一份),新來源排在清單最後、預設勾選【SOURCE-ADD-ENTRY(定)】 |
| 側欄＋的選單 | `SelectMenu` 單選,由上到下:**搜尋框** →「建議」小標與建議的來源 → 底部 `CalendarAddEventSourceButton`(開對話框)【SOURCE-ADD-MENU(定)】。每一項 = 色票 + 名稱,**沒有勾選框**;色票同「選顏色的選單」(`../Select/select.spec.md`)。**點一個就加進側欄並收起**,焦點回＋;**已經在側欄的不列**(建議與搜尋結果都濾掉)。資料分兩種,空的時候顯示的句子照 `../SelectMenu/select-menu.spec.md`「Empty state」:**產品接了搜尋**(找得到建議以外的)→ `filterOption={false}` + `suggestions`,建議都加過了 =「輸入關鍵字搜尋」、搜尋沒結果 =「沒有選項」;**只有建議清單** → 本機過濾、選項歸在「建議」一組(`groups`),都加過了與搜尋沒結果都是「沒有選項」。給哪幾個建議、搜尋查哪裡由產品定。工具列的「來源」選單管顯示 / 隱藏,維持勾選框,不換成這一種 |
| 新增來源的對話框 | 兩個欄位:**名稱**(`Input`,必填,按「新增」才驗證)、**顏色**(`Select`,選項與欄位上都是色票 + 名稱,`../Select/select.spec.md`「選顏色的選單」;12 色相,預設第一個還沒被用掉的;色票 = 這個來源的色條、勾選框那一階);底部「取消」「新增」;打開時焦點在名稱【SOURCE-ADD-FORM(定)】。加進來之後都報一次 Toast「已新增「名稱」」,從＋的選單挑的也一樣【AI 推導】。DS 不內建這個對話框,範例「多個來源:會議、任務與公司活動」「側欄:導覽小月曆與來源」共用同一份寫法 |

- **機制(DS 定)**【AI 推導,研究第四節】:顏色 = 事件自己指定的(含類別帶來的 `color`)> 來源的 > blue;色條永遠代表來源 —— 色條 = 來源色(沒有來源 → 事件的顏色),屬於某個來源的事件在有底色的長相也畫(幾何見 `./calendar.spec.md`「色條的幾何」),設了類別換的是底色(`./calendar.spec.md`「事件的兩種長相」前綴列【CLICKUP-BAR(定)】,user 2026-12-01 原話見 `./calendar-decision-ledger.spec.md`);來源 `readOnly` = 它的事件同單筆唯讀(不是按鈕、點了什麼都不發生);藏起來的來源,它的事件不畫(格陣、「+N」、週 / 日 / 議程同一份);類別(`categoryId`)與來源並存、不互相取代。三條判斷只住 `./calendar-layout.ts`(`eventsWithVisibleSources` / `calendarEventColor` / `calendarEventIsReadOnly`;色條 = `calendarEventBar`),判定表 `scripts/tests/test-calendar-layout.mjs` S1–S4、S6。
- **給產品的提醒:建立事件時不要把來源色抄進 `event.color`**。`event.color` 是「這一筆自己指定的顏色」、優先於來源;抄進去之後,使用者把來源改色時這一筆不會跟著變。事件只記 `eventSourceId`,顏色交給來源。
- **來源色只有 12 色相、沒有 `neutral`**【AI 推導】:`neutral` 的意思是「不屬於任何類別」(「事件的兩種長相」neutral 那條),來源本身就是一種分類;來源沒傳色 = blue(與事件的最後一道相同)。
- **顯示 / 隱藏開關 = 勾選框染成來源色**(勾選框同時是顏色圖例)—— user 2026-12-01(逐字,BL-127):「這題應該是選甲，但還是要確保元件可以設計得ssot且符合我們一致的設計語言且不違背世界級的設計」。做法:消費既有 `Checkbox` 的類別色 `color`(規則住 `../Checkbox/checkbox.spec.md`「類別色」),不另做一顆;色值全取自 `../../tokens/categorical-color.ts`。世界級:MUI X Event Calendar 來源樹的勾選框不分狀態都染成來源色 `color: 'var(--event-main)'`(<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/resources-tree/ResourcesTree.tsx>);Google 日曆在左側清單取消勾選就藏起那一本「uncheck the calendar you want to hide」(<https://support.google.com/calendar/answer/37100?hl=en>)、改色「Pick the color for your calendar」(<https://support.google.com/calendar/answer/37095?hl=en>);Apple 行事曆「Changing a calendar’s color changes the color of all of its events.」(<https://support.apple.com/guide/calendar/icl1030/mac>)。
- **產品定**:有哪幾種來源、資料從哪來、誰能動;清單放工具列浮層或常駐側欄(研究 T1,user 交給產品);⋯ 裡有哪些操作(改色、改名、從清單移除 / 取消訂閱、刪除)與權限;「新增來源」對話框在名稱、顏色之外還要不要別的欄位(例:要接外部行事曆網址、專案任務的產品自己加);顏色與顯示與否的存法。
- **依來源分流「點了開什麼」不另開 API**:`shouldOpenDetail={(e) => e.eventSourceId !== 'tasks'}` + `onEventClick`(「日期格與事件方塊:可點或唯讀」依事件分流)。**依來源建立**留在產品的建立流程(先選種類、再選存到哪一本;唯讀來源不列進「存到哪一本」)。
- **不做**:詳情浮層內建「來源 / 行事曆」欄、讓產品選「依什麼上色」的參數 —— 2026-12-01 user 核准的方案一起撤回(`./calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」);來源改靠色條看出來(色條永遠代表來源,`./calendar.spec.md`「色條永遠代表來源」【CLICKUP-BAR(定)】)。
- 命名三重測試【AI 推導】:

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventSources` / `CalendarEventSource` / `eventSourceId` | 本元件 `event*` 前綴;`*Id` 指向清單裡一筆(`categoryId`) | FullCalendar `eventSources`(<https://fullcalendar.io/docs/eventSources>) | 不用 `sourceId`:DS 拖曳回呼的 `sourceId` 是「被拖的那一項」(`../TreeView/tree-view.tsx` `onDragEnd`);不用 `resource`(「四種檢視」不做的資源檢視) |
  | `eventSourceVisibility` | DataTable `columnVisibility`、欄位顯示面板 `visibility`(同形狀、同「沒寫 = 顯示」) | MUI X `visibleResources`(<https://mui.com/x/react-scheduler/event-calendar/resources/>) | 無 |
  | `CalendarEventSourceItem`(`visible` / `onVisibleChange` / `actions`) | DS 清單列 = `*Item`;受控 `X` / `onXChange`(`open` / `onOpenChange`);`actions` = 詳情 `eventDetail.actions` 的操作位 | — (② 以 DS 既有寫法為準) | 無 |
  | `CalendarAddEventSourceButton` | 本元件 `CalendarCreateButton` 同造字;字經 I18nProvider `calendar.addEventSource` | — | 無 |
  | `checkboxColor`(MenuItem / CommandItem) | MenuItem 既有 `checkbox` + Checkbox 的 `color`,部位前綴寫法同 MenuItem `startIconClassName` | 勾選框的顏色參數叫 `color`:MUI Checkbox `color`(<https://mui.com/material-ui/api/checkbox/>)、Mantine Checkbox `color`(<https://mantine.dev/core/checkbox/>) | 無(DS 原始碼沒有別的 `checkboxColor`) |

## 檢視先開一種(BL-096)

下游 Tasks 行事曆先只做好月檢視,日 / 週擺出來、停用並說明原因。`views` 的一項可寫成 `{ view, disabled, disabledReason }`(參數名沿用 SegmentedControlItem / DropdownMenuItem 的 `disabled` + `disabledReason`):

- 停用的項目照畫在檢視切換裡、不能切過去;有原因的方向鍵停得到、滑過與聚焦出 Tooltip(上方)、讀屏念得到原因 —— 規則住 `../SegmentedControl/segmented-control.spec.md`「狀態 › disabled」。
- 「只開一種檢視時不畫切換」(「工具列」檢視切換條)**數的是全部的項目、含停用的**:月 + 停用的日 / 週 = 3 項,照畫【AI 推導,研究 BL-096 第 9 條】。
- `defaultView` 的預設見 `./calendar-views.spec.md`「API」預設檢視;`view` / `defaultView` 指到停用的項目 → 開發期警告、畫同一條規則的預設檢視(停用項不得是目前的值,同 SegmentedControl 契約)。停用的項目一樣照「日 → 週 → 月、議程最後」排(同檔「API」`views` 的順序)。週檢視星期列的日期鈕只在日檢視沒停用時才是按鈕。
- 範例「檢視先開一種:週 / 日即將推出」;機械 `scripts/gates/browser/disabled-reason-invariant.mjs` CAL-*。

## 導覽小月曆(BL-182)

行事曆頁側欄的小月曆 `CalendarDateNavigator`:點某一天 → 主行事曆換到含那天的期間、檢視種類不變;‹ › 只翻小月曆自己。user 2026-12-02 三題(逐字收在 `governance/backlog/items.json` BL-182 `source`):Q1 甲 只標一天、Q2 不標有事件的日子、Q3 放產品自己的左欄;user 2026-12-02「mini calendar如何跟 date picker的選單 SSOT」。研究正本 `governance/planning/2026-12-02-mini-calendar-research.md`。

| 部位 | 規則 |
|---|---|
| 格子 | = `DateGrid` `mode="single"`,DatePicker 選單同一張(`../DateGrid/date-grid.spec.md`):格子長相、今天、鄰月日子、鍵盤(方向鍵移焦點、Enter / 空白鍵 = 點那天)、讀屏、月份標題與星期列的語系全照它,零件不另寫字串、間距或顏色;唯一的例外是左右內距 = `loose`(見「放哪、多寬」) |
| 標哪一天 | 只標 `referenceDate`(DateGrid 的選中長相);不標整段期間、不標有事件的日子 |
| 點一天 | 呼叫 `onReferenceDateChange(那天)`(必填,M23(f));產品交給 `<Calendar referenceDate>`。再點已選的那天照樣交出去(同 DatePicker 單日「再選已選日」BL-041) |
| 顯示哪個月 | 零件自己的狀態:‹ › 只翻它;`referenceDate` 換到別的月時跟著換(主行事曆按了 ‹ › / 今天、或在小月曆點了鄰月的日子) |
| 語系 / 週起始日 / 今天 | `locale` / `weekStartsOn` / `today` 與 `<Calendar>` 同名同義,產品傳同一份;讀屏名稱 `aria-label`,不傳 = I18nProvider `calendar.dateNavigator` →「日期導覽」 |
| 放哪、多寬 | 放 Calendar 產品自己的左欄(user 2026-12-02 Q3),範例「側欄:導覽小月曆與來源」(左欄小月曆在上、來源清單在下)。**欄寬至少 `--sidebar-width`(240),由小月曆撐開**:零件的自然寬 = DateGrid 單月 inline 的寬,實量標準密度 252、寬鬆密度 296,欄 = 這個寬 + 右側分隔線 1(253 / 297),格子維持 28×28 / 32×32 正圓、欄與小月曆都沒有橫向溢出(2026-12-05 兩種密度實量)。**左右內距 = `loose`**(零件把 DateGrid 列的水平內距 `--item-px` 換成 `--layout-space-loose`,寫法同 `../Command/command.tsx` `gutter="surface"`;上下不動):小月曆不是掛在欄位上的浮層,DateGrid 預設的 12(`../DateGrid/date-grid.spec.md`「Spacing canonical」:為了跟 trigger 欄位的字同一條線)在這裡沒有對象;改成 `loose` 後年月、格子與同一欄的分組標題、來源清單列(`CalendarEventSourceItem` 列自帶左右 `loose`)同一條左右邊(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1「任何內容左右 padding 最終 = `loose`」)【AI 推導;user 2026-12-05 採納,原話「都照你建議」(交接資料夾 `notes/b160/decisions-morning.md`「2026-12-05 上午」第 6 項);修前 12、來源清單 16 / 24,同一欄差 4 / 12】。依據:`../DateGrid/date-grid.spec.md`「Spacing canonical」「day cell 固定」、同檔「邊界案例」Density 條「容器(Popover / parent)以內容寬呈現」,與 BL-182 研究 `governance/planning/2026-12-02-mini-calendar-research.md:72`「在不縮格子的前提下解」;欄寫死 240 時每格被擠成 27.28 寬(圓變橢圓),寬鬆密度就算拿掉內距也要 248,只改內距收不了。欄裡的來源清單寫 `w-0 min-w-full`(不撐寬欄、再撐滿欄寬),長名稱照列的規則截斷。左欄的寫法照 `../Sidebar/sidebar.spec.md` 路徑 A 的程式給法(`SidebarProvider` + 選單零件、不放 `<Sidebar>` 外框),但這一欄不是頁內子頁選單,外層是一般容器 `<div>`、不套 `<nav>`;同檔「禁止事項」「子元件應完全自適應 Sidebar 寬度」管的是 `<Sidebar>` 的子元件,這一欄不是 `<Sidebar>` |
| 頂部對齊(左欄與行事曆並排時) | **左欄的第一列與右邊工具列同一條中線;第一列是小月曆就對齊它的年月列**(兩種密度都成立)【RAIL-ALIGN(定);做法與數字 AI 推導】。同一條原則的正本 = `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」。左欄貼齊頁首底(主區上方不給內距,左欄的分隔線從頁首底線開始 —— 版面切分的線兩側零 gap、貼齊版面,`../../patterns/action-bar/action-bar.spec.md`「分隔線幾何」);左欄上方內距 = 工具列中線 − 年月列中線 = (`--layout-space-tight` + `--field-height-sm` / 2)−(小月曆上方內距 `--field-px` + `--field-height-xs` / 2;左右內距換成 `loose` 不影響這一段):標準密度 12 + 14 − 12 − 12 = **2**、寬鬆密度 16 + 16 − 12 − 12 = **8**。式子全用 token 寫(密度切換自動跟);工具列那一段照 `./calendar.spec.md`「外殼」四周距離(頁首底下第一個東西是工具列 → `tight`)與「工具列」(一列 `sm`)。依據是 DS 自己的設計語言「並排兩塊的頂列中線在同一條線上」:`../DateGrid/date-grid.spec.md`「Caption row alignment canonical」(DateGrid 年月列與時間欄標頭同一條中線)、`../Field/field.spec.md`「多個 Field 並排時…『控件第一行中線』都落在同一條線上」。外部沒有並排可抄:Google 日曆的小月曆在左側抽屜、檢視切換在最上面的橫幅(<https://support.google.com/calendar/answer/6101541?hl=en>),MUI X Scheduler 先畫 `HeaderToolbar`、小月曆在它下面的側欄(<https://github.com/mui/mui-x/blob/b0f636ad9f90d8ba4f4e9f3f1d15478db538e1f9/packages/x-scheduler/src/event-calendar/EventCalendarRoot.tsx#L208-L227>)。範例「側欄:導覽小月曆與來源」;閘 `scripts/gates/browser/calendar-side-column-align-invariant.mjs`(兩種密度量年月列中線 = 工具列中線、左欄直線頂 = 頁首底) |

- 世界級:Google 日曆「Use the small calendar in the top left corner to select a date.」(<https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop>);MUI X Scheduler MiniCalendar 點日 `store.goToDate`、只標主檢視那一天、‹ › 只翻自己(<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/mini-calendar/MiniCalendar.tsx>);Outlook 網頁版「Use the calendar in the folder pane on the left to go from one date to another.」(<https://support.microsoft.com/en-us/outlook/calendar-in-outlook-web-app>)。
- 不是 `<Calendar mini>` 參數(Calendar 是自建事件格,小月曆是 DayPicker 格,一個參數切兩套 DOM,過不了 M21 第 1 題),也不公開 DateGrid 讓產品自己組(DateGrid 是 internal,`../DateGrid/date-grid.spec.md`「定位」)【AI 推導,研究 4-3】。
- 命名三重測試【AI 推導】:

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `CalendarDateNavigator` | Calendar 子零件 = 元件名 + 部位(`CalendarTitle`、`CalendarEventSourceItem`);`CalendarNavigation`(今天 ‹ ›)同樣是「把主行事曆帶到別的日期」,同義 | Outlook「Date Navigator」(<https://support.microsoft.com/en-US/outlook/calendar/turn-on-or-off-week-numbers-in-month-view-and-the-date-navigator-for-outlook>);Cron「mini month navigator」(<https://www.cron.com/changelog>) | 不用 `Mini*`:DS 原始碼裡 `Mini*` 只在 Sidebar 指收合細列 |
  | `referenceDate` / `onReferenceDateChange` / `locale` / `weekStartsOn` / `today` | `<Calendar>` 同名參數(同一份值傳兩處) | — (DS 內部參數名,② 以既有 Calendar 參數為準) | 無 |

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-decision-ledger.spec.md`
- `calendar.spec.md`
- `checkbox.spec.md`
- `sidebar.spec.md`
