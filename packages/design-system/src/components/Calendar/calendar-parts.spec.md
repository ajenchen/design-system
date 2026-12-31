# Calendar 由產品組的零件:工具列、來源、檢視先開一種(calendar 的分節)

> **本檔是 Calendar「產品自己組」的那幾塊的規格**:只寫「DS 給零件、產品來組」多出來的。工具列的長相與共用規則(一列 sm、在框外、間距、標題字樣)住 `./calendar.spec.md`「工具列」,週 / 日 / 年 / 議程的 API 住 `./calendar-views.spec.md`「API」。本檔內文沒寫檔名的節名指 `./calendar.spec.md` 的節。
>
> **Layout Family**:同 `calendar.spec.md`(非 4-Family,屬 page-composite);來源清單的一列屬 Family 2(List item,scanning)的 SelectionItem variant(`../../patterns/element-anatomy/item-anatomy.spec.md`「SelectionItem variant」)。
>
> 標記:【AI 推導】= 由既有規範或研究推出,user 可推翻;user 原話逐字收在 `./calendar-decision-ledger.spec.md`(TOOLBAR-PARTS / SOURCE-TOGGLE / CREATE-ENTRY 列;待辦 BL-137 / BL-127)。下文的「研究」= 2026-12-01 的兩份行事曆研究(來源清單、BL-096 互動),不在本庫。

## 工具列:標準零件 + 一組預設排法(BL-137)

DS 給各自的標準零件和一組預設排法;預設排法不合用,產品就拿零件自己組【TOOLBAR-PARTS(定),user 2026-12-01 原話見 `./calendar-decision-ledger.spec.md`】。

| 零件 | 長相(與拆零件前同一份) | 讀的值(全由 Calendar 本體給,零件不另讀字串) |
|---|---|---|
| `CalendarNavigation` | `<nav aria-label>` 包住下面三顆,鈕距 8 | 名稱 = 月 `navAriaLabel`、週 / 日 / 年 / 議程 `labels.viewNav` |
| `CalendarPrevButton` / `CalendarNextButton` | `Button text sm` 圖示鈕 ‹ / › | 跳幅與名稱照 `./calendar-views.spec.md`「工具列」‹ › |
| `CalendarTodayButton` | `Button tertiary sm`「今天」 | `todayLabel` |
| `CalendarTitle` | 期間標題 `text-body-lg font-medium`、截斷才出提示、層級 `titleAs`;**撐開中間**(後面的零件因此靠右)、列裡唯一可壓縮,下限 `titleMinWidth`(預設 128),與右邊零件之間 loose(`./calendar.spec.md`「工具列」標題條) | 月 / 週 / 日 / 年 / 議程各自的標題;`titleMinWidth` |
| `CalendarViewSwitch` | 寬 = `SegmentedControl sm`;工具列放不下時 = 寫著目前檢視的下拉鈕(`Button tertiary sm` + `ChevronDown`,`DropdownMenu` 單選;`./calendar.spec.md`「工具列」窄寬那條),寬回來變回分段、永遠不進「…」;`views` 只有一項時不畫(停用的也算一項,見下方「檢視先開一種」)。選填 `priority`(換成下拉鈕的先後,預設 0;見下方「窄寬時誰先收」) | `views` / `view` / `labels.viewSwitch` / `labels.viewSwitchMenu` |
| `CalendarCreateButton` | `Button primary sm` + Plus「新事件」;最窄時收進工具列末端的「…」(保留字、不收成圖示)。選填 `priority`(預設 1) | 按了呼叫 `onCreateEvent`;明示 `hideCreate` 時不畫 |
| `CalendarToolbarItem` | 包住產品自己的一顆按鈕(或包著它的 `DropdownMenu`)、外面一層不加間距的 `<div>`;放不下時整顆收起,改在「…」裡顯示 `menuItem`。`priority` 必填、`menuItem` 必填;有東西套用著時給 `applied`(那一項的名字),收起後「…」才看得出來(`../../patterns/action-bar/action-bar.spec.md` 第七節「收起來的項目有套用中的條件」);**沒包的產品按鈕永遠不收** | 不讀字串(按鈕與選單項都由產品畫) |
| `CalendarOverflowMenu` | 末端「…」(`Button text sm` 圖示鈕 `MoreVertical`),放在 `toolbar` 最後;children = 產品固定放在裡面的項目 —— 給了就常駐,選單 = 固定項目 → 分隔線 → 收起的項目;沒給 = 只有收了東西才出現 | 讀屏名稱 `labels.toolbarMore`;收起的項目有套用中時 `labels.toolbarMoreApplied` |

- **預設排法 = 拆零件前的長相,不另訂排法**:不傳 `toolbar` 時 Calendar 畫 左〔今天〕〔‹〕〔›〕(`./calendar.spec.md`「工具列」排法)+ 標題,右〔檢視切換〕〔+ 新事件〕(`../../patterns/action-bar/action-bar.spec.md`「二、標準結構」「對齊方向的決定」標題在左、按鈕靠右;同檔「業務操作」「全局排序」primary 在業務層最右)。
- **產品自己組 = 傳 `toolbar`**:整列換成產品組的內容,容器照舊由 Calendar 給(一列 sm、子項 `gap-2`、對齊格子區兩緣、貼邊時左右 loose,見「工具列」「外殼」)—— 產品只決定放哪些零件、加哪些自己的按鈕(篩選、⋮、來源…)、拿掉哪些。範例 `calendar.stories.tsx`「工具列由產品自己組:任務篩選與更多」。
  - 加進來的按鈕照 `../../patterns/action-bar/action-bar.spec.md` 選 variant 與排序(「可配置資料操作」表、「脈絡暗示可點」表、「Variant 選擇 narrow scope」表)。例:只有圖示的篩選 = `text` + `pressed`;帶字的「來源 ▾」(開下拉選單的鈕)= `tertiary`、不帶 `pressed`【AI 建議,user 2026-12-02 採納:「按鈕問題照你建議」,BL-191】 —— 同一排已有帶框的「今天」,帶字鈕跟著帶框、純圖示鈕維持 `text`(該檔「三之一」推論「同一排的帶字鈕不混框」);全域溢出放最右。
- **鍵盤 = 工具列的**(2026-12-19 BL-633):工具列容器是 `role="toolbar"`(名稱 `labels.toolbar`,預設「行事曆工具列」),按鍵見 `./calendar.spec.md`「A11y 預設」—— 產品放進來的按鈕、`CalendarToolbarItem` 包的按鈕一樣自動接上,不必另寫。放了自己要用 ← → 的控件(例:搜尋框)時,整條改成 `group`、每顆一站;能不放就不放。哪些算、哪些不算與其他規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」;閘 `scripts/gates/browser/calendar-toolbar-parts-invariant.mjs` TB 段。
- **「新事件」照舊二擇一**:`onCreateEvent` 或 `hideCreate`(「日期格與事件方塊:可點或唯讀」【維持 U1】)。DS 給的是最通用的單一入口;產品要「新增 ▾」選單(先選活動 / 任務)時明示 `hideCreate`、在自己組的工具列放開選單的按鈕【CREATE-ENTRY(定),原話見總帳】。範例「多個來源:會議、任務與公司活動」。
- **末端「…」一列只有一顆**【AI 建議,user 2026-12-05 採納】:產品在 `toolbar` 最後放了 `CalendarOverflowMenu` 就是那一顆,Calendar 不再接自己的;沒放 = Calendar 在內容之後接上(預設排法同一顆),只有收了東西才出現。產品的固定項目(匯出、設定…)放進 `CalendarOverflowMenu` 的 children,不另畫自己的「更多」—— 否則窄寬時會有兩顆(`../../patterns/action-bar/action-bar.spec.md` 第六節「末端溢出」:一個溢出按鈕,在操作列絕對末端)。實作 `./calendar-toolbar-overflow.tsx`(產品的與 Calendar 接上的同一份)。
- **窄寬時誰先收由產品定**【AI 建議,user 2026-12-05 採納】:收合順序照各零件的 `priority`,**數字越大越晚收**、直接比、不另設硬規則(`../../hooks/use-overflow-items.ts` `useOverflowCollapse`;`../../patterns/action-bar/action-bar.spec.md` 第七節「量法」)。檢視切換、「新事件」與產品包了 `CalendarToolbarItem` 的項目排在同一列比。
  - 不傳時檢視切換 0、「新事件」1:主按鈕最後收(同檔第七節「末端溢出的操作列」第 3 條「主按鈕最後保留 label」)。要維持主按鈕最後收,產品項的 `priority` 給得比 1 小;數字相同時,換成下拉鈕的先於收進「…」的;都收進「…」的,產品項先收、再來「新事件」(`../../hooks/use-overflow-items.ts` `orderCollapseSteps`)。
  - 檢視切換那一階是換成下拉鈕、永遠不進「…」(同檔第七節「列裡有單選分段時」)。
  - 收起的項目在「…」裡照它們在工具列上的先後,接在固定項目之後、中間一條分隔線(同檔第六節「選單內用 section divider 表達功能分群」)【AI 推導】。
  - `menuItem` 給什麼:一般按鈕 → `DropdownMenuItem`;會開選單的按鈕(篩選)→ `DropdownMenuSub`,子選單裡放同一份選項;勾選框是顏色圖例的(來源)→ `DropdownMenuCheckboxItem` 的 `checkboxColor`,顏色與工具列上那份相同(`../DropdownMenu/dropdown-menu.spec.md`「Item 類型」)。
  - 範例「工具列由產品自己組:任務篩選與更多」。世界級:Fluent UI `OverflowItem` `priority`「A higher priority means the item overflows later.」(<https://raw.githubusercontent.com/microsoft/fluentui/aab8a8e024f5737d9de74b96777f6b5f7d0213bb/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts>);Android `orderInCategory`「The order of importance of the item within a group.」(<https://developer.android.com/guide/topics/resources/menu-resource>);Carbon 頁首操作每一項同時給按鈕 `body` 與選單項 `menuItem`(<https://raw.githubusercontent.com/carbon-design-system/carbon/86071e15ded0f81d21bb26d59de13da1e663098c/packages/react/src/components/PageHeader/PageHeaderContentPageActions.tsx>)。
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

來源 = 事件從哪裡來(某一本行事曆、專案任務、公司活動)。**DS 只做零件(資料模型、清單一列、新增入口、顯示 / 隱藏參數),產品決定要不要放面板、放哪、要哪些操作**【TOOLBAR-PARTS(定),原話見總帳】。

| 零件 | 是什麼 |
|---|---|
| 資料模型 | `CalendarEventSource { id, name, color?, readOnly? }`;事件以 `CalendarEvent.eventSourceId` 指向其中一筆;Calendar 收 `eventSources` |
| 顯示 / 隱藏參數 | Calendar 的 `eventSourceVisibility`(受控,`{ [id]: false }` = 藏,沒寫 = 顯示 —— 同 DataTable 欄位顯示 `columnVisibility` 的形狀);產品存成使用者偏好,清單與月曆讀同一份 |
| 清單一列(常駐側欄) | `CalendarEventSourceItem`:〔勾選框(染成來源色)〕〔名稱〕……〔操作位 `actions`,例 ⋯ 改名 / 改色 / 移除〕;點名稱也切換;列自帶左右 loose 與 md 掃描列的上下內距;停用照 Checkbox 停用。**只放非浮層的清單**(常駐側欄、設定頁) |
| 清單一列(浮層) | `SelectMenu` 的選項,帶 `checkboxColor` = 來源色(原樣交給 Checkbox `color`,勾選指示染成來源色);用法見表下「浮層清單」 |
| 新增入口 | **浮層選單** = 選單底部的 `CalendarAddEventSourceButton`:`Button tertiary sm` + Plus「新增來源」(面板裡「加一筆」的既有寫法,同 DataTable 排序面板「加排序」);`onClick` 必填(M23(f))。**常駐側欄** = 群組標題列尾的＋:`SidebarGroupAction`(`icon={Plus}`,讀屏名稱「新增來源」),同側欄其他群組「加一個」的寫法(`../Sidebar/sidebar.spec.md`);按下去先出選單挑現成的(下一列)。**兩個入口開同一個對話框**(同一個元件,不各做一份),新來源排在清單最後、預設勾選【SOURCE-ADD-ENTRY(定)】 |
| 側欄＋的選單 | `SelectMenu` 單選,由上到下:**搜尋框** →「建議」小標與建議的來源 → 底部 `CalendarAddEventSourceButton`(開對話框)【SOURCE-ADD-MENU(定)】;選了之後與空的時候見表下「＋選單的細節」 |
| 新增來源的對話框 | 兩個欄位:**名稱**(`Input`,必填;需要填的只有它,空白時「新增」停用,`../Field/form-validation.spec.md`「Submit Button 狀態」第三列)、**顏色**(`Select`,選項與欄位上都是色票 + 名稱,`../Select/select.spec.md`「選顏色的選單」;12 色相,預設第一個還沒被用掉的;色票 = 這個來源的色條、勾選框那一階);底部「取消」「新增」;打開時焦點在名稱【SOURCE-ADD-FORM(定)】。加進來之後都報一次 Toast「已新增「名稱」」,從＋的選單挑的也一樣【AI 推導】。DS 不內建這個對話框,範例「多個來源:會議、任務與公司活動」「側欄:導覽小月曆與來源」共用同一份寫法 |

- **浮層清單**(按鈕觸發、勾了就生效、底部要放「新增來源」):用 `SelectMenu`(`multiple`、`showSelectAll={false}`、`footer`;`../SelectMenu/select-menu.spec.md`「何時用」),不用裸勾選框自組。範例「多個來源:會議、任務與公司活動」。
  - 長得像選單:沒有標題列(浮層以 `aria-label` 取名,`../Popover/popover.spec.md`「A11y 預設」naked popover)、寬度用 SelectMenu 預設(下限 240,`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」;240 這個值【AI 推導】)—— user 2026-12-02 逐字「行事曆來源的選單，不要有 header 吧？直接用像是 select menu 那種 ssot,且最小寬度大概 240px左右看怎樣合適」。
  - **不放「⋯」**:列是 listbox 的選項,選項裡不能再有按鈕;改名、改色、移除放常駐側欄或產品的管理頁。
- **＋選單的細節**:每一項 = 色票 + 名稱,**沒有勾選框**(工具列的「來源」選單管顯示 / 隱藏,才用勾選框);色票同「選顏色的選單」(`../Select/select.spec.md`)。**點一個就加進側欄並收起**,焦點回＋;**已經在側欄的不列**(建議與搜尋結果都濾掉)。給哪幾個建議、搜尋查哪裡由產品定。空的時候顯示的句子照 `../SelectMenu/select-menu.spec.md`「Empty state」:

  | 資料 | 怎麼接 | 建議都加過了 | 搜尋沒結果 |
  |---|---|---|---|
  | 產品接了搜尋(找得到建議以外的) | `filterOption={false}` + `suggestions` | 「輸入關鍵字搜尋」 | 「沒有選項」 |
  | 只有建議清單 | 本機過濾、選項歸在「建議」一組(`groups`) | 「沒有選項」 | 「沒有選項」 |
- **機制(DS 定)**【AI 推導,研究第四節】:
  - 事件的顏色 = 事件自己指定的(含類別帶來的 `color`)> 來源的 > blue。色條 = 來源色(沒有來源 → 事件的顏色),設了類別換的是底色(`./calendar.spec.md`「事件的兩種長相」色條永遠代表來源【CLICKUP-BAR(定)】)。
  - 來源 `readOnly` = 它的事件同單筆唯讀(照樣點得開,詳情只能看);藏起來的來源,它的事件不畫(格陣、「+N」、週 / 日 / 年 / 議程同一份);類別(`categoryId`)與來源並存、不互相取代。
  - 判斷只住 `./calendar-layout.ts`(`eventsWithVisibleSources` / `calendarEventColor` / `calendarEventIsReadOnly` / `calendarEventBar`),判定表 `scripts/tests/test-calendar-layout.mjs` S1–S4、S6。
- **給產品的提醒:建立事件時不要把來源色抄進 `event.color`**。`event.color` 是「這一筆自己指定的顏色」、優先於來源;抄進去之後,使用者把來源改色時這一筆不會跟著變。事件只記 `eventSourceId`,顏色交給來源。
- **來源色只有 12 色相、沒有 `neutral`**【AI 推導】:`neutral` 的意思是「不屬於任何類別」(「事件的兩種長相」neutral 那條),來源本身就是一種分類;來源沒傳色 = blue(與事件的最後一道相同)。
- **顯示 / 隱藏開關 = 勾選框染成來源色**(勾選框同時是顏色圖例)【SOURCE-TOGGLE(定)】:消費既有 `Checkbox` 的類別色 `color`,不另做一顆(user 原話見 `./calendar-decision-ledger.spec.md` SOURCE-TOGGLE(定) 列;規則與世界級對照見 `../Checkbox/checkbox.spec.md`「類別色」);色值全取自 `../../tokens/categorical-color.ts`。來源改色,它的事件跟著變:Apple 行事曆「Changing a calendar’s color changes the color of all of its events.」(<https://support.apple.com/guide/calendar/icl1030/mac>)。
- **產品定**:有哪幾種來源、資料從哪來、誰能動;清單放工具列浮層或常駐側欄(研究 T1,user 交給產品);⋯ 裡有哪些操作(改色、改名、從清單移除 / 取消訂閱、刪除)與權限;「新增來源」對話框在名稱、顏色之外還要不要別的欄位(例:要接外部行事曆網址、專案任務的產品自己加);顏色與顯示與否的存法。
- **依來源分流「點了開什麼」不另開 API**:`shouldOpenDetail={(e) => e.eventSourceId !== 'tasks'}` + `onEventClick`(「日期格與事件方塊:可點或唯讀」依事件分流)。**依來源建立**留在產品的建立流程(先選種類、再選存到哪一本;唯讀來源不列進「存到哪一本」)。
- **不做**:詳情浮層內建「來源 / 行事曆」欄、讓產品選「依什麼上色」的參數 —— 2026-12-01 user 核准的方案一起撤回(`./calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」);來源改靠色條看出來(色條永遠代表來源,`./calendar.spec.md`「色條永遠代表來源」【CLICKUP-BAR(定)】)。
- 命名三重測試【AI 推導】:

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventSources` / `CalendarEventSource` / `eventSourceId` | 本元件 `event*` 前綴;`*Id` 指向清單裡一筆(`categoryId`) | FullCalendar `eventSources`(<https://fullcalendar.io/docs/eventSources>) | 不用 `sourceId`:DS 拖曳回呼的 `sourceId` 是「被拖的那一項」(`../TreeView/tree-view.tsx` `onDragEnd`);不用 `resource`(「五種檢視」不做的資源檢視) |
  | `eventSourceVisibility` | DataTable `columnVisibility`、欄位顯示面板 `visibility`(同形狀、同「沒寫 = 顯示」) | MUI X `visibleResources`(<https://mui.com/x/react-scheduler/event-calendar/resources/>) | 無 |
  | `CalendarEventSourceItem`(`visible` / `onVisibleChange` / `actions`) | DS 清單列 = `*Item`;受控 `X` / `onXChange`(`open` / `onOpenChange`);`actions` = 詳情 `eventDetail.actions` 的操作位 | — (② 以 DS 既有寫法為準) | 無 |
  | `CalendarAddEventSourceButton` | 本元件 `CalendarCreateButton` 同造字;字經 I18nProvider `calendar.addEventSource` | — | 無 |
  | `checkboxColor`(MenuItem / CommandItem) | MenuItem 既有 `checkbox` + Checkbox 的 `color`,部位前綴寫法同 MenuItem `startIconClassName` | 勾選框的顏色參數叫 `color`:MUI Checkbox `color`(<https://mui.com/material-ui/api/checkbox/>)、Mantine Checkbox `color`(<https://mantine.dev/core/checkbox/>) | 無(DS 原始碼沒有別的 `checkboxColor`) |

## 檢視先開一種(BL-096)

下游 Tasks 行事曆先只做好月檢視,日 / 週擺出來、停用並說明原因。`views` 的一項可寫成 `{ view, disabled, disabledReason }`(參數名沿用 SegmentedControlItem / DropdownMenuItem 的 `disabled` + `disabledReason`):

- 停用的項目照畫在檢視切換裡、不能切過去;有原因的方向鍵停得到、滑過與聚焦出 Tooltip(上方)、讀屏念得到原因 —— 規則住 `../SegmentedControl/segmented-control.spec.md`「狀態 › disabled」。
- 「只開一種檢視時不畫切換」(「工具列」檢視切換條)**數的是全部的項目、含停用的**:月 + 停用的日 / 週 = 3 項,照畫【AI 推導,研究 BL-096 第 9 條】。
- `defaultView` 的預設見 `./calendar-views.spec.md`「API」預設檢視;`view` / `defaultView` 指到停用的項目 → 開發期警告、畫同一條規則的預設檢視(停用項不得是目前的值,同 SegmentedControl 契約)。停用的項目一樣照「日 → 週 → 月 → 年、議程最後」排(同檔「API」`views` 的順序)。週檢視星期列的日期鈕只在日檢視沒停用時才是按鈕。
- 範例:展示「團隊行事曆:切換日、週、月、議程」的控制項「週檢視還沒開放」;機械 `scripts/gates/browser/disabled-reason-invariant.mjs` CAL-*。

## 導覽小月曆(BL-182)

行事曆頁側欄的小月曆 `CalendarDateNavigator`:點某一天 → 主行事曆換到含那天的期間、檢視種類不變;‹ › 只翻小月曆自己。user 2026-12-02 三題(逐字收在 `governance/backlog/items.json` BL-182 `source`):Q1 甲 只選中一天、Q2 不標有事件的日子(**2026-12-30 改成要標**,BL-1515,見下方「標記有事件的日子」)、Q3 放產品自己的左欄;user 2026-12-02「mini calendar如何跟 date picker的選單 SSOT」。研究正本 `governance/planning/2026-12-02-mini-calendar-research.md`。

| 部位 | 規則 |
|---|---|
| 格子 | = `DateGrid` `mode="single"`,DatePicker 選單同一張(`../DateGrid/date-grid.spec.md`):格子長相、今天、鄰月日子、鍵盤(方向鍵移焦點、Enter / 空白鍵 = 點那天)、讀屏、月份標題與星期列的語系全照它,零件不另寫字串、間距或顏色;唯一的例外是左右內距 = `loose`(見「放哪、多寬」) |
| 選中哪一天 | 只有 `referenceDate`(DateGrid 的選中長相);不標整段期間 |
| 標記有事件的日子 | 傳 `events` 時,有事件的日子在數字正上方一顆 3px 的點(位置、大小、顏色的決定與原話見 `./calendar-decision-ledger.spec.md`【DAY-MARK(定)】);不傳就不標。哪幾天算、什麼顏色、讀屏怎麼念見表下 |
| 點一天 | 呼叫 `onReferenceDateChange(那天)`(必填,M23(f));產品交給 `<Calendar referenceDate>`。再點已選的那天照樣交出去(這是「前往那天」,不是選值) |
| 顯示哪個月 | 零件自己的狀態:‹ › 只翻它;`referenceDate` 換到別的月時跟著換(主行事曆按了 ‹ › / 今天、或在小月曆點了鄰月的日子)。使用者翻月時呼叫選填的 `onMonthChange(那個月 1 號)`;跟著 `referenceDate` 換的不呼叫 |
| 語系 / 週起始日 / 今天 | `locale` / `weekStartsOn` / `today` 與 `<Calendar>` 同名同義,產品傳同一份;讀屏名稱 `aria-label`,不傳 = I18nProvider `calendar.dateNavigator` →「日期導覽」 |
| 放哪、多寬 | 放 Calendar 產品自己的左欄(user 2026-12-02 Q3),小月曆在上、來源清單在下;**欄寬由小月曆撐開、至少 `--sidebar-width`(240)**;**左右內距 = `loose`**;**整欄的底 = `bg-surface`**,跟頁首、側欄同色(它就是側欄,`../../tokens/color/color.spec.md`「卡片、側欄、表格」),右邊貼邊的行事曆沒有自己的底(`./calendar.spec.md`「外殼」)。理由與寫法見表下 |
| 頂部對齊(左欄與行事曆並排時) | **左欄的第一列與右邊工具列同一條中線;第一列是小月曆就對齊它的年月列**(兩種密度都成立)【RAIL-ALIGN(定);做法與數字 AI 推導】。算式見表下 |

- **標記有事件的日子**(【DAY-MARK(定)】,BL-1515;取代 2026-12-02 Q2):
  - **長相**:一天最多一顆,不管幾個事件、哪個來源。顏色、畫法與量到的距離住 `../DateGrid/date-grid.spec.md`「標記點」。
  - **哪幾天算**:`events` 與 `eventSourceVisibility` 傳 `<Calendar>` 那一份。日子跟主行事曆的格子同一個算法(`calendar-layout.ts` `normalizeEvents`:全天與滿 24 小時的跨日事件每一天都算,不滿 24 小時的只算開始那天);來源在清單裡取消勾選,它的事件就不算(`eventsWithVisibleSources`)。
  - **讀屏**:念的句子 = 月檢視日期格的同一句(`calendar.day`,「2026年7月15日 星期三，1 個事件」),今天與已選取照 DateGrid 前後接上【AI 推導】(只跟 I18nProvider 的 `calendar.day` 走;`<Calendar labels>` 換的字不會帶過來)。
  - **還沒載入的月份**:小月曆翻得到主行事曆沒載入的月份,那裡沒有點只代表產品還沒給事件,不代表那個月沒有事件。這是「傳事件、不傳日期清單」的代價:產品要有那個月的事件資料;只載入目前期間的產品接 `onMonthChange`,收到通知就載那個月。
  - **為什麼傳事件、不傳日期清單**(決定與原話見 `./calendar-decision-ledger.spec.md`【DAY-MARK(定)】):哪幾天有點由零件從同一份事件算,一定跟主行事曆一致;讀屏也念得出有幾個。有配主行事曆的四家同樣由零件自己從事件算:DayPilot Navigator `events.list`「accepts the same object format as」主行事曆的 `events.list`(<https://api.daypilot.org/daypilot-navigator-events-list/>);DHTMLX Scheduler 小月曆 `mark_events` 預設 `true`(<https://docs.dhtmlx.com/scheduler/api/config/minicalendar/>);Bryntum `CalendarDatePicker` `showEvents` 讀 `eventStore`,預設不顯示、要開(<https://bryntum.com/docs/api/Calendar/widget/CalendarDatePicker>);DevExpress WinForms `DateNavigator` `BoldAppointmentDates` 預設 `true`(<https://docs.devexpress.com/WindowsForms/DevExpress.XtraScheduler.DateNavigator.BoldAppointmentDates>)。由產品自己標的:Kendo UI 的教學(<https://www.telerik.com/kendo-jquery-ui/documentation/knowledge-base/scheduler-custom-calendar>);沒有主行事曆可對的單獨日期元件也有傳日期的:MUI X 的示範把 `highlightedDays` 傳給自訂的日期格(<https://github.com/mui/mui-x/blob/v8.0.0/docs/data/date-pickers/date-calendar/DateCalendarServerRequest.tsx>);Fluent UI `getMarkedDays` 回傳日期清單(<https://github.com/microsoft/fluentui/blob/@fluentui/react_v8.120.0/packages/react/src/components/CalendarDayGrid/CalendarDayGrid.types.ts>)。
  - **日期選擇器不標**:它用同一張格子,但不傳標記,畫面不變。
- **欄寬**:零件的自然寬 = DateGrid 單月 inline 的寬,實量標準密度 252、寬鬆密度 296,欄 = 這個寬 + 右側分隔線 1(253 / 297)。不縮格子(28×28 / 32×32 正圓):欄寫死 240 時每格被擠成 27.28 寬、圓變橢圓(`../DateGrid/date-grid.spec.md`「Spacing canonical」「day cell 固定」、「邊界案例」Density 條「容器(Popover / parent)以內容寬呈現」)。欄裡的來源清單寫 `w-0 min-w-full`(不撐寬欄、再撐滿欄寬),長名稱照列的規則截斷。
- **左右內距 `loose`**(零件把 DateGrid 列的水平內距 `--item-px` 換成 `--layout-space-loose`,寫法同 `../Command/command.tsx` `gutter="surface"`;上下不動):DateGrid 預設的 12 是為了跟 trigger 欄位的字同一條線(同檔「Spacing canonical」),小月曆不掛在欄位上;換成 `loose` 後,年月、格子與同一欄的分組標題、來源清單列同一條左右邊(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 1「讓內容對齊 `loose`，同一側只給一次」)【AI 推導,user 2026-12-05 採納】。
- **頂部對齊怎麼算**:左欄貼齊頁首底(主區上方不給內距,左欄的分隔線從頁首底線開始,`../../patterns/action-bar/action-bar.spec.md`「分隔線幾何」),左欄上方內距 = 工具列中線 − 第一列自己的中線。第一列是小月曆 = (`--layout-space-tight` + `--field-height-sm` / 2)−(小月曆上方內距 `--field-px` + `--field-height-xs` / 2):標準密度 12 + 14 − 12 − 12 = **2**、寬鬆密度 16 + 16 − 12 − 12 = **8**。式子全用 token 寫(密度切換自動跟);工具列中線照 `./calendar.spec.md`「外殼」四周距離(上 `tight`)與「工具列」(一列 `sm`)。
  - 同一條原則的正本 = `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」;「並排兩塊的頂列中線在同一條線上」的 DS 先例:`../DateGrid/date-grid.spec.md`「Caption row alignment canonical」、`../Field/field.spec.md`「Control area:Inline vs Block」。外部沒有並排可抄:Google 日曆的小月曆在左側抽屜、檢視切換在最上面的橫幅(<https://support.google.com/calendar/answer/6101541?hl=en>),MUI X Scheduler 先畫 `HeaderToolbar`、小月曆在它下面的側欄(<https://github.com/mui/mui-x/blob/b0f636ad9f90d8ba4f4e9f3f1d15478db538e1f9/packages/x-scheduler/src/event-calendar/EventCalendarRoot.tsx#L208-L227>)。
  - 範例「側欄:導覽小月曆與來源」;閘 `scripts/gates/browser/calendar-side-column-align-invariant.mjs`(兩種密度量年月列中線 = 工具列中線、左欄直線頂 = 頁首底;SC7 量標記點)。
- **左欄的寫法**:照 `../../patterns/overlay-surface/overlay-surface.spec.md`「左導覽 + 右內容」的程式寫法(`SidebarProvider` + 選單零件、不放 `<Sidebar>` 外框)。它不是拿來切頁的 → 外層是一般容器 `<div>`、不套 `<nav>`;它也不是 `<Sidebar>`,`../Sidebar/sidebar.spec.md`「禁止事項」「子元件應完全自適應 Sidebar 寬度」不管這一欄。
- 世界級:Google 日曆「Use the small calendar in the top left corner to select a date.」(<https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop>);MUI X Scheduler MiniCalendar 點日 `store.goToDate`、只標主檢視那一天、‹ › 只翻自己(<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/mini-calendar/MiniCalendar.tsx>);Outlook 網頁版「Use the calendar in the folder pane on the left to go from one date to another.」(<https://support.microsoft.com/en-us/outlook/calendar-in-outlook-web-app>)。
- 不是 `<Calendar mini>` 參數(Calendar 是自建事件格,小月曆是 DayPicker 格,一個參數切兩套 DOM,過不了 M21 第 1 題),也不公開 DateGrid 讓產品自己組(DateGrid 是 internal,`../DateGrid/date-grid.spec.md`「定位」)【AI 推導,研究 4-3】。
- 命名三重測試【AI 推導】:

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `CalendarDateNavigator` | Calendar 子零件 = 元件名 + 部位(`CalendarTitle`、`CalendarEventSourceItem`);`CalendarNavigation`(今天 ‹ ›)同樣是「把主行事曆帶到別的日期」,同義 | Outlook「Date Navigator」(<https://support.microsoft.com/en-US/outlook/calendar/turn-on-or-off-week-numbers-in-month-view-and-the-date-navigator-for-outlook>);Cron「mini month navigator」(<https://www.cron.com/changelog>) | 不用 `Mini*`:DS 原始碼裡 `Mini*` 只在 Sidebar 指收合細列 |
  | `referenceDate` / `onReferenceDateChange` / `locale` / `weekStartsOn` / `today` | `<Calendar>` 同名參數(同一份值傳兩處) | — (DS 內部參數名,② 以既有 Calendar 參數為準) | 無 |
  | `events` / `eventSourceVisibility` | `<Calendar>` 同名參數(同一份值傳兩處) | FullCalendar `events`(<https://fullcalendar.io/docs/events-array>);`eventSourceVisibility` 見「來源」 | 無 |
  | `onMonthChange` | DS 的 `on<什麼>Change`;`DateGrid` 收同名參數 | react-day-picker `onMonthChange`(<https://daypicker.dev/docs/navigation>) | 無:主行事曆換日期是 `onReferenceDateChange` |

本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/calendar-parts.md`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-decision-ledger.spec.md`
- `calendar.spec.md`
- `date-picker.spec.md`
- `overlay-surface.spec.md`
