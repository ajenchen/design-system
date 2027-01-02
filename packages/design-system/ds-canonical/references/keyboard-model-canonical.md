# Keyboard Model Canonical(一串東西該怎麼用鍵盤走)

跨元件 SSOT:**一串並排的東西,使用者是用 Tab 一個一個走,還是 Tab 一次進去、再用方向鍵在裡面走**;浮層開著時 `Tab` / `Esc` 做什麼;浮層關掉、按鈕停用、項目被刪之後焦點去哪。

| 你要決定的事 | 看哪一段 |
|---|---|
| 這一串佔一站還是每項一站、要不要寫成樹 | 「先講結論」→「五條判準」→「套到本 DS」 |
| 列上有 ⋯ / × / ＋ 的清單:方向鍵、`Tab`、`Esc` | 「列上有小按鈕的一串」 |
| 一整排操作按鈕 | 「工具列:整條一站 + ← →」 |
| 按著 `Alt`、`Ctrl`、`⌘` 的方向鍵要不要接 | 「帶修飾鍵的組合」 |
| 選單 / 下拉 / 面板開著時按 `Tab`、`Enter`、空白鍵 | 「彈出框開著時按 `Tab`」「不能打字的選項清單」 |
| 這一下 `Esc` 關誰 | 「`Esc` 一次只關最內層」「焦點所在的控件自己那一層也算一層」 |
| 浮層關掉之後焦點去哪 | 「關了之後焦點去哪」 |
| 按鈕按完自己停用;停用但要說明原因 | 「按了之後自己變停用」「一串裡停用、但說明原因的項目」 |
| 刪掉一項之後焦點去哪 | 「鍵盤移除接力」 |
| 表格 / 月曆的格:焦點放哪、`Enter` / `F2` 做什麼 | 「焦點放在格上還是格裡的控件上」 |
| 寫 `role="grid"`、`"listbox"` 這類角色要補什麼 | 「鐵律」 |

## Authority boundary

本檔定跨元件的規則,不列各元件的完整按鍵表。下列各有住處:

- 各元件的按鍵表與它自己的例外:各元件 `spec.md` 的「A11y 預設」。
- 焦點框長什麼樣、畫在哪:`focus-canonical.md`。命中區多大:`hit-area-canonical.md`。拖曳:`drag-canonical.md`。
- 列裡誰當那顆控件:`patterns/element-anatomy/item-anatomy.spec.md`「整列可點時,誰當那顆控件」。做新的列元件先走那一節的三層判斷;第二層問的是「先講結論」的第 1 種理由;「五條判準」只判其中「是不是樹」。
- 欄位類浮層**打開時**焦點落在哪、開著點欄位關不關:`../../src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。

## 先講結論:兩種模型並存是世界級的常態,不是不一致

**`Tab` 換到下一區,方向鍵在區裡移動,`Esc` 往回退一步**(這句是 AI 的歸納,不是哪一家的原文)。預設每個東西各自一站;收成「一站 + 方向鍵」要有理由,本 DS 只有兩種:

1. **它是一個 composite 小工具** —— 樹、選單、選項清單、試算表模式的表格(一般表格不算)、單選組、`Tabs`、工具列…(「五條判準」「套到本 DS」「工具列」)。
2. **一串項目的列上帶小按鈕**(⋯ / ＋)—— 每一項、每一顆按鈕都各佔一站的話,鍵盤使用者會被困在清單裡。**只限四種元件**:`SidebarMenu`、`TreeView`、`FileUpload` 的檔案清單、`Command` 清單(「列上有小按鈕的一串」的「適用範圍」);別的清單就算列上有按鈕,也不能直接照收。

兩種都不是的一排東西(頁面導覽連結、頁碼列 `Pagination`、對話框底部的按鈕)每個各自一站。拿不準使用者認不認得時,可以兩種都支援:每顆照舊一站,同時也吃方向鍵(WinUI `ContentDialog`:「While arrow keys can be used to navigate between buttons, each button is also a tab stop.」,<https://learn.microsoft.com/en-us/windows/apps/develop/input/keyboard-interactions>)。

**快捷鍵寫在那個東西上(選單項用 `shortcut`)最容易被發現,只寫在說明頁不夠**【AI 依 APG 類比】:「The primary means of making functions and their shortcuts discoverable is by making the target elements focusable and revealing key assignments on the element itself.」(<https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/>)。

兩種並存時按鍵不同,是因為一段是 N 個元件、另一段是 1 個元件。但收成一站要同時成立兩件事,少一個就不收:

- **使用者已經認得這個 pattern**。自己發明的群組不收。WinUI:「Assign single tab stop to familiar UI patterns」(<https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-interactions>)。
- **那套鍵盤完整實作**(「鐵律」)。`DataTable` 試算表模式的按鍵還沒做完(`data-table.spec.md`「A11y 預設」),不是先例。APG:「All this is only possible if the tree implements the GUI keyboard conventions as described in the Tree View Pattern.」(<https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/>)。

依據:

- W3C APG:「A primary keyboard navigation convention common across all platforms is that the tab and shift + tab keys move focus from one UI component to another while other keys, primarily the arrow keys, move focus inside of components that include multiple focusable elements.」(<https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/>)
- VS Code:「To avoid having too many tab stops, workbench toolbars and tab lists each have only one. Once a toolbar or a tab list has focus, you can use the arrow keys to navigate within them.」(<https://github.com/microsoft/vscode-docs/blob/f54680b98bd1c3da7227cf0fa837b3c4c90f5075/docs/configure/accessibility/accessibility.md#L129>)。它的側邊區同一個畫面就有三段:活動列一站 + 方向鍵(<https://github.com/microsoft/vscode/blob/c94d3d7ed24463a41ab03d629b4ee76f6cd901f2/src/vs/workbench/browser/parts/compositeBar.ts#L308>)、區段標題每條一站(<https://github.com/microsoft/vscode/blob/c94d3d7ed24463a41ab03d629b4ee76f6cd901f2/src/vs/base/browser/ui/splitview/paneview.ts#L260-L262>)、檔案樹一站 + 方向鍵(<https://github.com/microsoft/vscode/blob/c94d3d7ed24463a41ab03d629b4ee76f6cd901f2/src/vs/base/browser/ui/list/listWidget.ts#L2081>)。
- WCAG 3.2.3 的一致要求只管跨頁(「within a set of web pages」),沒有要求同一頁內鍵盤模型一致。

**還沒做**:區段層級的導覽鍵(F6 那一類,一鍵跳出整個側欄)—— 要不要做是產品層決策,不在本檔決定(待辦 BL-009)。

## 判準

WAI-ARIA 只管後件:宣告了 `tree` / `listbox` / `menu`…,就要是單一停靠點、由容器管焦點(§4.3.1)。**什麼時候該宣告成樹,規範沒有寫。** 下面五條是從 APG、Primer、Apple、Carbon 的原文歸納的:引文是真的,組成一張表是 AI 做的,不要寫成「規範規定」。

四件事**不是**判準:

- **是不是連結**:APG 導覽樹範例的 `treeitem` 就寫在 `<a href>` 上,整棵照樣只有一個停靠點(<https://www.w3.org/WAI/ARIA/apg/patterns/treeview/examples/treeview-navigation/>)。連結決定按下去發生什麼、瀏覽器附送什麼(複製網址、開新分頁),不決定焦點怎麼移動。
- **有沒有「目前在哪一個」的狀態**:純連結的側欄本來就有 `aria-current`。
- **在不在側邊欄**:側邊欄是版面,不是語意;同一塊側邊欄可以分段、各取各的角色。`navigation` 是 landmark、`tree` 是 widget,可以嵌套(GitHub 用 `<nav>` 包 `<ul role="tree">`)。Primer 說 Tree view 與 Nav list 都「often used in the sidebar of a split page layout」(<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/ui-patterns/navigation.mdx#L127>);它不建議的是拿樹當**全站**主導覽(<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/components/tree-view.mdx#L280>),以及為了突破四層上限把 NavList 換成樹(<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/components/nav-list.mdx#L142-L144>)。
- **項目多少**:APG 的「>7 root nodes」是「樹要不要加打字前導」的門檻,不是「該不該用樹」的門檻。項目多只多出設計要求:樹加打字前導與搜尋,清單加分組與分隔線。

### 五條判準(同時滿足才是樹)

| # | 判準 | 一手依據 |
|---|---|---|
| 1 | **節點是被選取並被施加動作的對象**,不只是目的地(改名 / 搬移 / 刪除 / 多選批次)| ARIA `tree` 的 superclass 就是 `select`;W3C APG 逐字 "select any number of files **for an action, such as copy or move**";Primer "navigate through, **select, and take action on** one or more items" |
| 2 | **確實需要 tree 那一整套鍵盤模型**(打字前導、Home/End、任意深度 ArrowLeft 回父節點、多選)| APG Navigation Treeview 的 Caution 逐字:"**few sites need the additional keyboard functionality required to support the ARIA `tree` role**";不需要 → 用 **disclosure pattern** |
| 3 | **深度說不出上界** | Primer NavList "**Up to 4 levels of nesting are supported**";Apple HIG "**no more than two levels of hierarchy in a sidebar**";Carbon「只有一層 → 用 accordion」。對照:Notion "nest pages inside other pages **with no limit**" |
| 4 | **內容由使用者產生,且可以就地被改動**(改名 / 拖曳重排 / 新增 / 刪除)| Apple HIG Outline views "**let people reorder, add, and remove rows**";VS Code Explorer 開了 `dnd` 與 `isEditable`;Notion 拖曳巢狀 + hover `+` 建子頁 + `•••` 刪除 |
| 5 | **啟動節點不保證換 URL** | Primer 逐字:NavList "Activating a nav list item **should change the URL**" vs TreeView "**may or may not** change the URL" |

**反過來,某一段該是導覽清單**:啟動一定換 URL、深度有界,每一筆只是指到別處的目的地或捷徑(收藏、釘選這類使用者能增減的也算)。別家的導覽清單容許 2–4 層、用 disclosure 收合;本 DS 的側欄只收永遠 1 層的,有子層就用 `TreeView`(`sidebar.spec.md`「判斷規則」)。

對照:Notion 的 Search / Home / Inbox 是導覽清單,Teamspaces / Private 的頁面階層是樹;GitHub 的 Code / Issues / PRs 是導覽清單,code view 的檔案階層是樹。分界是上面五條一起看,不是只看誰產生、能不能改動:使用者自己新增、但永遠只有一層的(例:聊天頻道)仍是導覽清單。

### `aria-current` 與 `aria-selected` 是兩件事,而且可以同時出現

- `aria-current="page"` = **你現在人在這一頁**(已經發生的事實)。
- `aria-selected` = **這個控件裡目前被挑中的那一項**(按 `Enter` 會去的地方 / 鍵盤游標所在)。

`aria-selected` 已經是同一個意思時,不要拿 `aria-current` 代替它(<https://www.w3.org/TR/wai-aria-1.2/#aria-current>)。同一個 `treeitem` 兩個並列的實例:Primer TreeView(<https://github.com/primer/react/blob/67945828439898ace865bd5f7417c562033bcbc2/packages/react/src/TreeView/TreeView.tsx#L393-L394>)。

## 套到本 DS

| 元件 | 為什麼 | 模型 |
|---|---|---|
| `SidebarMenu` / `SidebarMenuButton` | 五條沒有同時成立:永遠只有一層、按了一定換頁(收藏、釘選這類捷徑使用者能增減,也一樣)→ **語意是導覽清單,不是樹**;收成一站的理由是**列上有小按鈕** | 一個 `SidebarMenu` 一站;按鍵見「列上有小按鈕的一串」 |
| `TreeView` | 五條全中;列上也有小按鈕 | 樹狀表格(`role="treegrid"`),整棵一站(列上的 roving tabindex,容器不可聚焦);按鍵同上 |
| `FileUpload` 內的 FileItem 清單 | 不是階層,也不是 composite 小工具;列上有小按鈕 | 一串一站;按鍵同上 |
| `SelectMenu` / `DropdownMenu` / `TimePicker` 的欄 | 不是樹(五條只中 1、2、5);收成一站是因為它是選單 / 選項清單,每一項是它的值 | **容器單一停靠點 + 方向鍵 / `aria-activedescendant`** |
| `DataTable` 試算表模式(`spreadsheetMode`,`role="grid"`,有子列時 `role="treegrid"`) | 不是樹(五條只中 1、2);收成一站是因為它是格陣,每一格是它的值 | **容器單一停靠點 + 方向鍵**。一般表格是 `role="table"`,不套本列;可以編輯的格(看 `meta.editable`,不看 `inlineEdit`)每格一站,連結格與開關格由格裡的控件停(`data-table.spec.md`「A11y 預設」) |
| `Calendar` 的格、`RadioGroup`、`SegmentedControl`、`Tabs` | 使用者認得的 pattern(格陣、單選組、分頁籤) | 一站 + 方向鍵,按鍵表住各自的規格 |
| `Toolbar`、`BulkActionBar`、`Calendar` 的工具列 | 工具列 | 整條一站 + `←` `→`(「工具列」) |
| `Pagination`、頁面導覽連結、對話框底部的按鈕 | 兩種理由都沒有 | 每顆一站 |

側欄放哪一種照 `sidebar.spec.md`「判斷規則」:確定永遠只有 1 層 → `SidebarMenu`;有子層、或說不準會不會長出子層 → `TreeView`。兩種都有 → 分成兩區(同檔「混用」)。

**方向鍵走到頭:小組繞回,長清單停住**【AI 推導,照現在的程式寫】:

- **繞回**(在最後一個再按就回到第一個):`Tabs`、`RadioGroup`、`SegmentedControl`、`ChipGroup`、`Accordion` 的標題。通常只有幾個,繞回省按鍵。
- **停住**:`SidebarMenu`、`TreeView`、`FileUpload` 的檔案清單、`Command` 與用它做的下拉選單、`DropdownMenu` / `ContextMenu`、`TimePicker` 的時間欄、工具列。項目可能很多,繞回會迷路;要到另一頭按 `Home` / `End`。
- 例外:工具列裡的單選分段,`↑` `↓` 在那一組裡換選項時會繞回(「工具列:整條一站 + ← →」)。

## 列上有小按鈕的一串:一串一站 + 方向鍵(2026-09-25 user 拍板「路線乙」)

**user 原話(逐字,附條件同意)**:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」
(待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` B9)。條件由 AI 查證成立;乙**不是唯一做法**(反例見「一手依據」)。

### 規則

| 鍵 | 焦點在項目上 | 焦點在這一項的小按鈕上 |
|---|---|---|
| `↑` `↓` | 上一項 / 下一項;到頭尾停住,不繞回 | 回到上一項 / 下一項(焦點落在項目上);**會開選單的小按鈕也一樣**,開選單用 `Enter` / 空白鍵 |
| `Home` / `End` | 第一項 / 最後一項 | 同左(焦點落在項目上) |
| `→` | 樹裡收著的資料夾 → 先展開;否則 → 進這一項的第一顆小按鈕(沒有按鈕就不動) | 下一顆小按鈕;最後一顆停住 |
| `←` | 樹:照樹的規則(展開的先收合、否則回父節點);平面清單:不動 | 上一顆;已在第一顆 → 回項目 |
| `Tab` / `Shift+Tab` | **一下就離開這一串**(往下 / 往上一站) | 同左(焦點先回項目、再由瀏覽器往外走一站) |
| `Enter` / 空白鍵 | 這一項自己的動作 | 那顆按鈕自己的動作 |
| 修飾鍵組合(`Cmd` / `Ctrl` / `Alt` 加別的鍵) | 不處理,留給瀏覽器與輔助科技;只有樹的鍵盤重排 `Cmd/Ctrl+Shift+方向鍵` 例外,焦點在列上才有(`components/TreeView/tree-view.spec.md`「鍵盤重排」) | 不處理,留給瀏覽器、輔助科技與按鈕自己(例:`Alt+↓`) |
| `Esc` | 不是離開這一串的鍵(查到的每一家都不是) | **本檔不規定**(未拍板) |

小按鈕那一欄的 `↑` `↓` / `Home` / `End` 與「不繞回」是 AI 推導(依 Adobe 方向鍵模式與 Fluent List),user 2026-09-26 整批同意。

- **別項的小按鈕一律不在 Tab 路上**(`tabIndex=-1` 或不渲染);**鍵盤走到的那顆按鈕必須看得見**(滑過才出現的按鈕,焦點進來時要顯示 —— AI 推導,依 Fluent / VS Code 的樹)。
- **從外面 Tab 回來,落在上次停的那一項**;沒停過 → 目前這一頁那一項(有 `aria-current` 時;樹是選中的那一列)或第一項
  (W3C 通則 <https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L270-L277>;導覽樹範例 "when tabbing into the tree, focus always lands on the item representing the current page." <https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treeview/examples/treeview-navigation.html#L344-L345>)。
- 宿主在**捕獲階段**接鍵,所以項目裡選單鈕自己的 `↓` 搶不到;項目裡的輸入框保留自己的方向鍵與打字(只有下一條的 `→` 例外),`Tab` 仍一下離開。
- **輸入框後面還有東西時**(列尾不建議放輸入框;已經有的照這條):插入點已在字尾、沒有選取、不在輸入法組字中,按 `→` 走到後面那一個,其他時候 `→` 歸輸入框【AI 推導:同 `Command` 搜尋框】。哪些情況不算,住 `src/lib/roving-list-keyboard.ts` 的 `releasesArrowRight`。
- **實作只有一份**:按鍵判定 + 落點 + Tab 停靠點 + 真焦點宿主的執行 = `src/lib/roving-list-keyboard.ts`;各宿主只讀自己的 DOM(誰是項目、項目裡有哪些東西)。判定表 `scripts/tests/test-roving-list-keyboard.mjs`。

### 適用範圍 —— 只有這些

- `SidebarMenu`(每個 `SidebarMenu` 是一串);側欄的捲動區不另外佔一站(`components/ScrollArea/scroll-area.spec.md`「鍵盤捲動」段的 `viewportTabIndex={-1}`)。
- `TreeView`。
- `FileUpload` 的檔案清單,任何一列有按鈕時(移除鈕,或產品用 `fileActions` 放的下載、預覽);列上沒有東西可按的唯讀清單不收。
- `Command` 清單裡列上的操作(AgentPanel 對話紀錄的改名 / 刪除、多選清單裡人員的頭像):停靠點是搜尋框(沒有搜尋框時清單自己一站),列上的東西不在 Tab 路上、用 `→` 進。搜尋框要留住自己的 `←` `→`,所以進出的時機另有一張表,住 `components/Command/command.spec.md`「A11y 預設」。
- **其他元件都不在本條**。把「一串一站 + `→` 進按鈕」套到別類東西(資料表格的列、分頁、Chip 列、月曆事件…)
  是一個新的設計主張(meta-patterns M8「跨類別外推本身就是新主張」),要重新查證、由 user 拍板,不得以「同一條規則」直接搬過去。工具列另有一節。

### 一手依據

- W3C 通則:"the tab sequence should include only one focusable element of a composite UI component."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L264>)
- W3C grid(列上有滑過才出現的按鈕):"If elements in a list like this were in the tab sequence, keyboard users are effectively trapped in the list. If any elements in the group also have associated elements that appear on hover, the `grid` pattern is also useful for providing keyboard access to those contextual elements"(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L157-L158>)
- Adobe(樹 / 清單的預設就是乙):"By default, TreeView uses arrow key navigation to move focus into rows."(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/dev/s2-docs/pages/s2/TreeView.mdx#L391-L392>);測試:`→` 進列內按鈕、`↓` 換列、`Tab` 整串離開(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/GridList.test.js#L1090-L1130>)。
- Fluent List:"`Right arrow` enters the first focusable element inside the current list item"、"`Tab` goes to the next focusable item after the List"(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-list/stories/src/List/ListDescription.md#L66-L75>)。
- Downshift(輸入框前面有已選項目時,插入點在字首、沒有選取、沒按修飾鍵才放出方向鍵):"and cursor is either not at the start or is currently highlighting text." 就不放(<https://github.com/downshift-js/downshift/blob/v9.0.8/src/hooks/useMultipleSelection/utils.js#L66-L83>)。
- **反例**:IBM Carbon 側欄 "All items can be reached by Tab"(<https://carbondesignsystem.com/components/UI-shell-left-panel/accessibility/>);GitHub、Atlassian 的側欄也是每項一站。

### `TreeView` 改用樹狀表格(treegrid)身分

W3C 只在樹狀表格定義了「列上的按鈕」,一般的「樹」沒有;Adobe 的樹也是這個身分(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tree/useTree.ts#L57>)。
後果:在**已展開**的資料夾上按 `→`,是走進這一列的小按鈕,不是跳到第一個子項(第一個子項用 `↓` 到得了;<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treegrid/treegrid-pattern.html#L66-L69>)。
完整按鍵表住 `components/TreeView/tree-view.spec.md`。讀螢幕軟體會念成「樹狀表格」—— 未用讀屏實測。

## 工具列:整條一站 + ← →(2026-12-19;BL-633)

**user 原話(逐字,附條件同意;BL-633 source[8])**:「「工具列要不要一律整條只停一次 Tab，再用方向鍵切換。」這個確保符合我們一致ds設計與言且不違背世界級的設計就照你建議」。條件由 AI 查證成立。

### 規則

適用:宣告 `role="toolbar"` 的一列操作 —— `Toolbar`(`../../src/patterns/action-bar/toolbar.tsx`)、`BulkActionBar`、`Calendar` 的工具列。**一般並排的按鈕不是工具列**(對話框底部的取消 / 確定、表單送出列),照舊每顆一站。會收合的操作列用 `Toolbar`(`action-bar.spec.md`「預設接口」);其他沒宣告的一排按鈕照預設各自一站。

| 鍵 | 行為 |
|---|---|
| `Tab` / `Shift+Tab` | 進來停一顆(上次停的那一顆;沒停過 → 第一顆走得到的),再按一下就離開整條 |
| `→` / `←` | 下一顆 / 上一顆;到頭尾停住,**不繞回**(APG 把繞回列為可選;選不繞回是為了跟「列上有小按鈕的一串」一致【AI 推導】) |
| `Home` / `End` | 第一顆 / 最後一顆 |
| `↑` `↓`、`Enter`、空白鍵 | 工具列不處理(按鈕自己的 `Enter` / 空白鍵、選單鈕的 `↓` 照它自己) |
| 修飾鍵組合 | 工具列不處理(留給應用程式的快捷鍵) |

- **控件 = 工具列裡此刻走得到的元素**(沒有原生停用、不在 inert / aria-hidden 裡、畫得出來;被收合藏起的不算)。給了原因的停用停得到(「一串裡停用、但說明原因的項目」)。
- **至少 3 顆才是工具列**:少於 3 顆(例:批次操作列只有「清除」與一個動作)= `role="group"`、每顆一站、不接方向鍵。
- **裡面有自己要用 `←` `→` 的控件(打字的輸入框、滑桿、單選鈕、頁籤、膠囊群組、清單…)= 不當工具列**:跟少於 3 顆同一個做法(`role="group"`、每顆一站、不接方向鍵),後來才出現或收掉時跟著切換。點開來選的(下拉、不能打字的日期與時間選擇器)不算,← → 走得過去。能不放就不放:搜尋框放工具列外面(`action-bar.spec.md` 第七節「搜尋框 / 標題」),其餘按鈕才能整條一站。
  程式看原生的單選鈕與滑桿,以及元素的角色:`radiogroup` / `toolbar`(Radix ToggleGroup 多選的根元素就是 `role="toolbar"`)/ `tablist` / `listbox` / `menubar` / `grid` / `tree` / `treegrid` / `slider` / `spinbutton`;單選分段除外(下一條)。
- **單選分段(`SegmentedControl`)放在工具列裡**(例:行事曆的檢視切換):分段的每一項是工具列的控件 —— `←` `→` / `Home` / `End` 照工具列走(分段最後一項按 `→` 到組外下一顆)、
  `↑` `↓` 在同一組裡移、到頭繞回,只移焦點、選取照舊是 `Enter` / 空白鍵;整條仍只有一個 Tab 停點。照 APG 工具列範例裡的 radio group,這跟要不要換成下拉鈕(`menuFallback`)無關,那件事照舊只看寬度【AI 推導】。
  整條變成 `role="group"` 時,分段照它自己的鍵盤(`../../src/components/SegmentedControl/segmented-control.spec.md`「Keyboard 行為」)。選了某一項讓整條換身分(別的按鈕停用、多出輸入框),焦點留在那一項。
- **實作只有一份**:判定 `resolveToolbarKey` 與落點 / 執行器在 `../../src/lib/roving-list-keyboard.ts`(同上一節);宿主 `useToolbarKeyboard` 在 `../../src/lib/toolbar-keyboard.ts`、告訴分段宿主此刻身分的 `ToolbarRadiosContext` 在 `../../src/lib/toolbar-radios-context.ts`。只處理 DOM 上真的在工具列裡的目標(React 事件會穿過 portal 冒上來,選單裡按的鍵不算);從工具列打開的浮層裡的分段照它自己的鍵盤。判定表 `scripts/tests/test-roving-list-keyboard.mjs`「工具列」段。
- **宣告了就要有**:`role="toolbar"` 也受「鐵律」管;產品端由 `scripts/audit-consumer-a11y.mjs` 量。

### 一手依據

- W3C APG Toolbar(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>):「Tab and Shift + Tab: Move focus into and out of the toolbar.」、「If the toolbar has previously contained focus, focus is optionally set on the control that last had focus.」、
  「Use toolbar as a grouping element only if the group contains 3 or more controls.」、「Avoid including controls whose operation requires the pair of arrow keys used for toolbar navigation.」、
  「If unavoidable, include only one such control and make it the last element in the toolbar.」
- W3C APG 工具列範例(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/>)的 radio group:「because Left Arrow and Right Arrow are needed by the parent toolbar, they are not captured by the radio group.」;每一項都是工具列的一項(<https://github.com/w3c/aria-practices/blob/main/content/patterns/toolbar/examples/js/FormatToolbarItem.js>,未釘 commit)。Radix 的切換鈕組同一做法(<https://github.com/radix-ui/primitives/blob/main/packages/react/toolbar/src/toolbar.tsx>,未釘 commit)。
- 一站 + 方向鍵的同類:Fluent(<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-toolbar/library/src/components/Toolbar/useToolbar.ts>,未釘 commit)、Radix(<https://www.radix-ui.com/primitives/docs/components/toolbar>)、VS Code(「先講結論」)。**差異**:Fluent 與 Radix 預設繞回,DS 不繞回。

## 帶修飾鍵的組合

自己接方向鍵、`Home`、`End`、`PageUp`、`PageDown` 的元件,按著 `Alt`、`Ctrl`、`⌘` 時一律不處理:值與焦點不動、不擋瀏覽器的預設、照樣往外傳。那些組合是瀏覽器(`Alt+←` 回上一頁)、輔助科技與產品快捷鍵的。【AI 判斷 2026-12-27:清單與工具列本來就這樣,推到每一個自己接這些鍵的元件】

- **`Shift` 不在此列**:日期格的 `Shift+PageUp` 是上一年、試算表模式的 `Shift+方向鍵` 是擴大區間。
- **五個例外**,那裡的組合鍵有自己的意思:樹的鍵盤重排 `Cmd/Ctrl+Shift+方向鍵`、分頁列的鍵盤重排 `Ctrl+Shift+Page Up` / `Page Down`(鍵位表住 `drag-canonical.md`「情境 → 鍵位」)、收著的下拉欄位與選單鈕用 `Alt+↓` 打開(`Ctrl`、`⌘` 加 `↓` 照樣不處理)、`Command` 清單(按鍵整組由 cmdk 定,例:`⌘↓` 到最後一項、`Alt+↓` 換一組;它不接左右鍵。欄位開著、字打在欄位裡時,轉給清單的 `↑` `↓` 不在這個例外裡,照樣不處理)、表格的 `Ctrl+Home` / `Ctrl+End`、`⌘↑` / `⌘↓`(表格代替瀏覽器捲到最上面、最下面;`data-table.spec.md`「A11y 預設」)。
- **實作只有一份**:`src/lib/modifier-keys.ts`。`hasModifier` 給自己寫的按鍵處理,`isOpenKey` 給收著的欄位;`skipModified` 給按鍵由 Radix 接的元件(滑桿、手風琴、下拉選單)。

依據:

- W3C APG 列出特別要避開的瀏覽器快捷鍵,歷史(上一頁、下一頁)在裡面:「Pay special attention to avoiding conflicts with shortcuts to:」…「Bookmark and history functions」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L678-L693>)。
- Radix 的方向鍵導覽:「if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;」(<https://unpkg.com/@radix-ui/react-roving-focus@1.2.6/dist/index.mjs>)。
- APG 下拉欄位的 `Alt+↓`:「Alt + Down Arrow (Optional): If the popup is available but not displayed, displays the popup without moving focus.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L152>)。
- MUI Tabs:「Check if a modifier key (Alt, Shift, Ctrl, Meta) is pressed」就不處理(<https://github.com/mui/material-ui/blob/v7.3.4/packages/mui-material/src/Tabs/Tabs.js#L816-L820>)。

閘:`scripts/gates/browser/modifier-keys-invariant.mjs`(`npm run test:modifier-keys`),每個元件一列。

## 彈出框開著時的 Tab 與 Esc(2026-09-25 user 拍板;跨元件單一住所)

**user 原話(逐字,附條件同意)**:選單 Tab:「你確定這個符合我們一致的設計語言且不違背世界級的設計就這樣做」;
子選單 Esc:「你確定這符合我們一致的設計語言且不違背世界級的設計就這樣做」;
追問:「看最後是怎樣定義，選單類應該要一致吧？這樣才符合世界級的設計？」
(待辦總帳 B10 / B11)。條件由 AI 查證成立;單選下拉一併收起,是 AI 為了滿足「選單類要一致」而做的延伸。

### 彈出框開著時按 `Tab`

彈出來的是**選單,或只能選一個的選項清單** → `Tab` 收起並離開;彈出來的是**一個有好幾個東西要填、要按的小面板**(多選下拉也算;搜尋框在欄位內的那種除外)→ `Tab` 在裡面輪流。

| 類 | 本 DS 的例子 | 開著按 `Tab` / `Shift+Tab` |
|---|---|---|
| **選單** | `DropdownMenu`(含子選單,以及用它做的帳號選單、麵包屑、分頁溢出、Chip 溢出、表格欄位選單、檔案檢視器縮放)、右鍵選單 `ContextMenu` | **收起全部層**,焦點從**觸發鈕**往下 / 往上走一站 |
| **單選下拉**(能不能打字搜尋都一樣) | `Select`、`SelectMenu` 單選、`PeoplePicker` 單選 | **選定反白的那一項**、收起、從觸發欄位往下 / 往上走一站(沒有反白、或反白在建立列時只收起,`SelectMenu/select-menu.spec.md`「A11y 預設」) |
| **面板** | 多選下拉(`searchIn='menu'`,預設;搜尋框在浮層內、或關掉搜尋,都一樣)、`DatePicker`、`TimePicker`、`DataTable` 的篩選 / 欄位 / 排序面板、AgentPanel 對話紀錄浮層 | **在面板裡輪流**;離開面板靠 `Esc` 或點外面 |
| 多選下拉,搜尋框在欄位內(`searchIn='trigger'`;關掉搜尋也一樣,焦點留在欄位) | `Combobox`、`PeoplePicker` 多選 | 照頁面順序走、浮層收起(`Combobox/combobox.spec.md`「A11y 預設」) |

- **下一站一律從觸發點算**:彈出內容掛在頁面最末端(Portal),從選單項往下走會掉到頁尾。觸發點在對話框 / 面板裡時,照那個框的規則在框內繞圈;頁面上已經沒有下一站時,焦點留在觸發點。觸發點自己不在 Tab 路上時(例:側欄列上的 ⋯),從它在頁面裡的位置往下找。實作只有一份:`src/lib/focus-after-trigger.ts`。
- 依據 —— 選單:W3C(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/menubar/menu-and-menubar-pattern.html#L82>)、Fluent(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-menu/library/src/components/Menu/Menu.cy.tsx#L579>)、Primer(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/hooks/useMenuKeyboardNavigation.ts#L29-L30>);單選下拉:W3C 不能打字的範例(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-select-only.html#L188-L199>)與可打字的範例(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/js/combobox-autocomplete.js#L388-L395>)、Fluent(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-combobox/library/src/utils/useTriggerSlot.ts#L198-L200>);面板:W3C dialog(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L28-L31>)與選日期範例(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/examples/datepicker-dialog.html#L244-L252>)。
- **世界級在這題不一致**:按 `Tab` 不動 / 焦點鎖在選單裡的有 Radix(本 DS 底層,<https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L570-L572>)、React Aria(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/Menu.test.tsx#L1842-L1877>)、VS Code(<https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/base/browser/ui/menu/menu.ts#L132-L139>)。本 DS 選 W3C 這一派,因為它跟「Tab 換區、方向鍵在區裡走」同一句話(AI 推導)。

### 不能打字的選項清單:`Enter` 與空白鍵都是選這一項(2026-09-26 user 同意)

| 清單 | `Enter` | 空白鍵 |
|---|---|---|
| 單選、不能打字(`Select` 不可搜尋、`SelectMenu` 單選) | 選定反白的那一項、收起、焦點回觸發欄位 | 同 `Enter` |
| 多選、不能打字(`Combobox` 不開搜尋) | 勾選或取消反白的那一項,清單**留著不收** | 同 `Enter` |
| 可打字搜尋(`Select` 可搜尋、`PeoplePicker`、`Combobox`) | 選反白的那一項(多選 = 勾選或取消) | 打進搜尋框的一個字 |

- 來源:單選那一列 user 2026-09-26「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」;多選那一列 user 2026-12-22「06-011看怎樣符合我們一致的ds設計語言且不違背世界級的設計就照你建議」。各元件的按鍵表住 `SelectMenu` / `Select` 規格「A11y 預設」。
- 依據:W3C 單選下拉範例 `Space` 與 `Enter` 兩列同文(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-select-only.html#L177-L186>)、Fluent(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-combobox/library/src/utils/dropdownKeyActions.ts#L55-L57>);可打字的範例沒有 `Space` 列(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-autocomplete-list.html#L295-L300>)。

### `Esc` 一次只關最內層(全 DS 規則)

**一次 `Esc` 只關焦點所在的那一個暫時性浮層**:子選單 → 只關這一層、焦點回上一層打開它的那一項(與 `←` 同效果);
浮層疊浮層(檢視器裡的選單、篩選面板裡的下拉、對話框上的確認框)→ 一層一層關。**每按一次少一層。**
`Esc` 不是用來離開常駐區塊(側欄、樹、清單)的鍵。

- **浮層形態的 AI agent 面板算一層**(裡面沒有更內層時 `Esc` 關閉它),並排形態不算、永不被 `Esc` 關(`components/AgentPanel/agent-panel.spec.md`「Esc 與關閉語意」);面板裡的決策卡也算一層,先於關面板(`components/AgentPanel/agent-decision-card.spec.md`「關閉」)。
- **不算一層的**有三種:正在收起的(這一下交給下一層,不等收起動畫播完)、按下之後才打開的(不會一打開就被這一下關掉)、不收 `Esc` 的(產品自己寫的;固定在角落的導覽卡片,焦點在卡片裡時才收)。開在元件樹外的浮層照樣算一層。
- 機制:Radix DismissableLayer 只有最上層收 `Esc`,每一層重繪時才重判。剛打開那一刻還沒重繪,上下兩層都以為自己是最上層,所以 `Esc` 一到,`lib/overlay-escape.ts` 先請各層重判,再交給最上層。正在收起的那一層還沒卸下的那一段,以及不用 DismissableLayer 的 AgentPanel(`useEscapeRegion`),都由 `lib/overlay-escape.ts` 判定。收起途中按的那一下重派給下一層,控件與頁面自己的處理照樣只收到一次。例外:掛在 `window`、`document` 捕捉階段的監聽,收起途中按的那一下會收到兩次(快速連按兩下共三次),重派的那一次 `event.isTrusted` 是 `false`。
- 依據:W3C "Escape: Close the menu that contains focus and return focus to the element or context, e.g., menu button or parent `menuitem`, from which the menu was opened."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/menubar/menu-and-menubar-pattern.html#L153>)。
  同派:Adobe(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/menu/useSubmenuTrigger.ts#L161-L171>)、Fluent(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-menu/library/src/components/Menu/Menu.cy.tsx#L952-L964>)、Primer(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/ActionMenu/ActionMenu.test.tsx#L626-L649>)、VS Code(<https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/base/browser/ui/menu/menu.ts#L953-L957>)、Windows(<https://github.com/microsoft/microsoft-ui-xaml/blob/258a2e9b0852b69c98162e6daf9906ec8fe5161a/dxaml/xcp/dxaml/lib/MenuFlyoutPresenter_Partial.cpp#L232-L235>)、Chrome(<https://github.com/chromium/chromium/blob/c53fe9e04b2856967d1f2f716b99b0911251e521/ui/views/controls/menu/menu_controller.cc#L2155-L2167>)、Firefox(<https://github.com/mozilla-firefox/firefox/blob/0a5c5bffebd796cedba281419efd2f8f3cc7c85d/layout/xul/nsXULPopupManager.cpp#L2642-L2648>)。例外:Radix 的子選單 `Esc` 關整棵(<https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L1262-L1266>),`DropdownMenu` 已改寫。

### 關了之後焦點去哪

| 怎麼關的 | 焦點 |
|---|---|
| `Esc` | 回打開它的那一個(按鈕;子選單 → 上一層那一項) |
| 選了一項(一般動作) | 回打開它的那一個 |
| 點外面 | 非 modal(選單、下拉、`Popover`)→ **留在點的地方**,不搶回來;焦點還在這一層裡就跟著收(點的那一顆不拿焦點,或通知、導覽卡、提示、批次操作列收掉時先把焦點還進來)→ 回打開這一層的那一個(`lib/overlay-focus-return.ts` `keepsFocusOnPress`);modal(對話框、側板)按遮罩收起 → 回打開它的那一個;AI agent 面板(並排、浮層)用什麼關都回入口鈕(`components/AgentPanel/agent-panel.spec.md`「Esc 與關閉語意」) |
| `Tab` / `Shift+Tab` | 打開它的那一個的下一站 / 上一站 |

**什麼時候還:關閉的那一刻,不等收起動畫**。焦點停在裡面的欄位時,那個欄位收到一次 `onBlur`;要求減少動態、不是 modal、產品自己接焦點時都一樣(AI 推導)。不是 modal 的對話框、側板,以及並存(`persistentElements`)的檔案檢視器,等內容拿掉時才還,在那之前焦點留在裡面;一關就離開的話,這時按 `Shift+Tab` 會停在頁面別處(AI 推導,BL-1473)。淡出中的內容 `inert`;使用者在淡出期間已經把焦點帶走就不搶回(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/Overlay.tsx#L38-L41>、<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L950-L952>)。

「打開它的那一個」不在、或不是一顆按鈕時:

| 情形 | 還給誰 |
|---|---|
| 沒有觸發點(快捷鍵、普通按鈕、錨點、受控 `open`) | 開啟那一刻握著焦點的元素。`DialogContent` / `SheetContent` / `PopoverContent` / `FileViewer` 預設就做。焦點不在任何一個停點上,而剛用指標按過的按鈕、連結、勾選框、`<summary>` 沒有拿到焦點、還在畫面上 → 就是那一顆:Safari 按按鈕不給焦點 |
| 開啟者住在一個會跟著關掉的選單 / 浮層裡(列上 ⋯ 選單項開了對話框) | 那個選單的觸發鈕;那一層還開著(`Popover` 裡的「刪除」開了確認框,按取消)就照上一列,回裡面那一顆;浮層的名字(`aria-labelledby`)指到的標題只是名字,不是觸發鈕 |
| 開啟者跟著被移除的那一項走了(⋯ 選單的「刪除」、確認框的「刪除」) | 「鍵盤移除接力」第 6 條算好的落點 |
| 開啟者停用了(它自己、或產品把它所在的整塊設成 `inert`)、或不見了,又沒有移除接力可接(從確認框清空後「清空」自己停用 —— 忙碌中、給了原因、或焦點沒離開過那顆按鈕的都不算,見「按了之後自己變停用」;按下去就跟著自己那一塊消失;自己做的清單刪一列、沒呼叫 `focusAfterCollectionRemoval`) | 它原來位置的下一站(同按 `Tab`;同一個位置又畫回來的就是它),沒有才上一站;連排在它前面的那一個也一起不見、認不出位置 → 還在的那一塊裡第一站;只在它原來那一層裡找(在對話框 / `Popover` 裡的不跑到底下的頁面),關閉鈕 ×、通知、「跳到主要內容」不算。跟著自己那一層一起消失的(`Alert`、`BulkActionBar` 裡的;對話框裡的按鈕關掉自己、同一下打開另一個)→ 焦點進那一層之前的那一顆,它也不在了就再往前一層找 |
| 選單、`Popover` 還開著,打開它的那顆鈕自己不見,或連同那一份一起不見 | 收起來,照上一列到它原來位置的下一站。那一列已經捲到看不到才拿掉的(虛擬列表)不搬:資料還在,使用者正在看別處。換成另一顆同樣的鈕、暫時藏起來重新載入(只有鈕、或整塊)= 還在,不收。`hideWhenDetached={false}` 的不判、不收(AI 判斷 2026-12-28) |
| 用滑鼠、觸控或筆點開的選單、`Popover`、下拉、日期、時間才剛打開,那顆鈕或那一格就被捲到看不到(還在快捲就點) | 收起來,回那一顆(表格裡是那一格)、畫面不動(`components/DropdownMenu/dropdown-menu.spec.md`「邊界案例」)。用鍵盤打開的、看過一陣子才捲走的、導覽卡只是藏起來(`components/Popover/popover.spec.md`「錨點只露一小條」) |
| 換到另一頁(開啟者連頁面外殼一起不見,認不出原來的位置) | 不搬,由新頁面放;沒放就跟剛打開一頁一樣,`Tab` 從頭走。外殼留著、只換主內容(`main` 或它裡面)的照上一列 |
| 從疊在上面的確認框、或浮層裡的選單,把外層一起關掉 | **外層的開啟者**,同直接按外層 × 關(確認框自己的還焦點要先 `preventDefault()`;細節 `components/Dialog/dialog.spec.md`「Focus return」)。只有從外層裡面開出來的才算;從別處開的(頁面上的 ⋯ 選單把旁邊開著的說明一起關掉)照上一張表,回那個選單自己的觸發鈕;那一層的產品擋掉了、也沒送去別處,才回說明的開啟者 |
| 觸發點是不可聚焦的外層(可打字的 `DatePicker`) | 裡面的輸入框 |
| 滑過才開的卡片(`HoverCard`):用滑鼠按過裡面的按鈕之後收起 | 打開它的那一顆(卡片不自己再打開);它停不住焦點 → 往外第一個停得住的(對話框裡 = 對話框本身,同 Radix 焦點被拿掉時的做法);它連同卡片一起不見了 → 它原來位置的下一站,同上面「不見了」那一列。鍵盤停在 trigger 上看卡片時 trigger 不見了,同樣接到下一站;虛擬列表把那一列捲走才拿掉的不搬(AI 推導) |
| 不是浮層、但自己會消失的區塊(`BulkActionBar`、`Alert`:按 ×、或裡面的動作讓它不見) | 焦點進來之前的那一顆;它停用了、或不見了 → 它原來位置的下一站,同上面那一列;跟這一塊整段換成別的內容 → 由產品放。在對話框 / `Popover` 裡,而一打開焦點就落在它上面、或整段換掉 → 那個浮層裡第一個接得住的控件。進來之前焦點不在任何一顆上(頁面一打開就選好,第一下就用滑鼠按)→ `BulkActionBar` 當成從它服務的清單進來:`DataTable` 是表格本身、`TreeView` 是選中的第一列(收在資料夾裡沒畫出來 → 樹的 `Tab` 停靠點)、產品自己組的清單是最近、勾起來的那一顆勾選框,那一項被移除就照「鍵盤移除接力」;本列消失後它還勾著 = 旁邊的篩選,不是這份清單的 → 不搬;`Alert` 不搬 |
| consumer 要送去別處 | 在 `onCloseAutoFocus` 先 `preventDefault()` 再自己 focus |

- 指標收起不畫鍵盤框(還焦點時帶 `focusVisible: false`);「鍵盤移除接力」把焦點交給落點時也一樣:滑鼠移除、搬走的不畫,鍵盤的要畫(同一支 `handFocusTo`)。滑鼠收起還焦點不捲動畫面:要還的那一列已經捲出去,清單停在使用者正在看的地方(`TreeView` 的列平常拿到焦點會自己捲進來,這時不捲);鍵盤收起讓瀏覽器照常把開啟者捲進來(焦點不可被遮住,`lib/overlay-focus-return.ts` 檔頭同一條)。
- 實作只有一份:`packages/design-system/src/lib/overlay-focus-return.ts`(`returnFocusToOpener`、`useExitStartFocusReturn`、`useTriggerlessFocusReturn`、`persistentOpenerOf`);Radix 有自己的觸發點時由 Radix 還。
- 依據:`Esc` 那一列是 W3C 原文(上節 `#L153`),其餘三列與上表是 AI 推導;W3C dialog:開啟者不在了就給「another element that provides logical work flow」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L96-L101>);React Aria 同樣替已不在 DOM 的節點找替代:往外最近、還在的那一層裡的第一個(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L1060-L1071>);Radix 與 MUI 兩種都沒處理、焦點會掉(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/focus-scope/src/focus-scope.tsx>、<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Unstable_TrapFocus/FocusTrap.tsx>)。給「下一站」、停用也算,是 AI 照「鍵盤移除接力」的順序推導。按了沒拿到焦點的那一顆也算開啟者,是 AI 推導:Safari 刻意不給,見 MDN(<https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#clicking_and_focus>);同一個做法 = Headless UI 記最近按過、聚焦過的那幾顆,還給還在的第一個(<https://github.com/tailwindlabs/headlessui/blob/eea57cf46fd6767ed1059012f7073b88eb159fba/packages/%40headlessui-react/src/utils/active-element-history.ts>)。
- 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs`、`scripts/gates/browser/context-menu-invariant.mjs`。

### 焦點所在的控件自己那一層也算一層(2026-10-01;AI 推導,待辦總帳 N68)

「`Esc` 一次只關最內層」說的最內層,**包含焦點所在控件自己的暫時狀態**。控件還有東西可撤銷時,這一下 `Esc` 由控件撤銷,浮層不關;控件乾淨後,下一下才輪到浮層。反過來,控件自己的彈出層(清單 / 日曆)開著時,彈出層才是最內層:這一下只關彈出層,控件**不得**同時回復。每按一次只少一層。

| 控件還有什麼可撤銷 | 第一下 `Esc` | 宣告處(`data-escape-layer`;沒寫值 = `subtree`:焦點在那個元素或它裡面都算) |
|---|---|---|
| 欄位改過:值不等於打開表單時的值(更新表單存檔成功後,比的是剛存的值;接 `useFormValidation` 的欄位) | 回復欄位,浮層不關 | `Field/use-form-validation.ts` getInputProps,改過才掛 |
| 就地編輯中(InlineEdit / DataTable 格編輯器) | 取消編輯 | `Field/field-edit-keys.ts` editSettleKeyProps |
| InlineEdit 自訂編輯控件編輯中(`renderEdit` = Select / DatePicker / Combobox …) | 取消編輯、焦點回檢視鈕;控件自己宣告的更內層(可打字 DatePicker 的草稿)先給它 | `InlineEdit/inline-edit.tsx` 編輯容器。控件不接 `autoFocus` 時,由 InlineEdit 把焦點交給容器裡第一個可 Tab 到的元素 —— 焦點不在容器裡,這一層收不到 |
| LinkInput 正在編輯、或有打了還沒存的字 | 取消編輯 / 丟棄草稿,焦點給鉛筆 | `LinkInput/link-input.tsx`(比 consumer 自己接的 `onKeyDown` 更內層) |
| DatePicker 可打字欄位的草稿 ≠ 顯示值(或格式錯) | 還原草稿 | `DatePicker/date-picker.tsx` 可打字輸入框 |
| FileViewer 的說明改過、還沒存 | 回到存著的那一份,焦點留在說明欄 | `FileViewer/file-viewer.tsx` InfoPanel 說明欄 |
| FileViewer 的縮放比例打了、還沒按 `Enter` | 回到目前的比例,焦點留在輸入框 | `FileViewer/file-viewer.tsx` ZoomInput |
| DataTable 有格游標 / 列選取 | 清游標 / 清選取(焦點留在表格上) | `DataTable/data-table.tsx` 表格根,`self`(焦點就在根上才算) |
| DataTable 試算表模式,焦點在格裡的東西上(連結、勾選框、大頭貼、自訂的按鈕;不分內容種類) | 回格導覽、格游標停在原格;那個東西自己還有一層(打了還沒存的日期)就先收它的 | `DataTable/data-table.tsx` 每一格 |
| Calendar,焦點在格裡的事件方塊或「+N」 | 出格,回**進格那一天**的日期停靠點(週 / 日檢視 = 進格那一格;`Calendar/calendar.spec.md`「A11y 預設」) | `Calendar/calendar-event-piece.tsx`、`Calendar/calendar-more-list.tsx` |
| **拖曳中**(鍵盤提起、指標拖曳、拖欄寬與面板寬、拖 AI 入口鈕) | 只取消拖曳,浮層與容器自己的 `Esc` 都不動;不看焦點在哪 | `lib/overlay-escape.ts` holdEscapeForDrag(`drag-canonical.md` invariant 8) |

Calendar 的「+N」清單與事件詳情是 Radix 的浮層,照「一次只關最內層」。由內往外四層:欄位的日曆 / 時間浮層 → 欄位的編輯中 → 事件詳情 → 「+N」清單;每一層關掉後焦點回哪,住 `Calendar/calendar.spec.md`「事件詳情浮層」Esc。

- **不算一層**(自己的彈出層關著時按 `Esc` 直接關外層):清單與指令面板的搜尋框;NumberInput(只是把顯示收回已提交的數值)、Select / Combobox / DatePicker / TimePicker 的觸發欄位,**中了上表任一列的除外**(例:接了 `useFormValidation` 而且改過)。
- **沒有表單引擎的 `<Input>` 沒有「原值」可回復,`Esc` 直接關浮層**(AI 推導)。DS 自己的對話框 / 側板表單範例都接 `useFormValidation`;只示範版面的範例與 `test-only` 夾具刻意維持純輸入框。
- **怎麼接**(全 DS 只有一個判定點,`packages/design-system/src/lib/overlay-escape.ts`):浮層的 `onEscapeKeyDown` 經 `withOverlayEscape`;控件在有東西可撤銷時宣告 `data-escape-layer`,`Esc` handler 在真的要撤銷東西之前問 `isEscapeForControl`(只想知道有沒有別人要處理、自己不動作的,用 `isEscapeTakenElsewhere`);拖曳用 `claimEscape` 獨占;輸入法組字中的 `Esc` 不關浮層。
  **宣告 ≠ 處理**:宣告了卻沒有控件認領時,守門把同一個 `Esc` 重新派一次、照常關這一層,不得變成鍵盤陷阱(WCAG 2.1.2;AI 推導)。判定放在浮層那一側,是因為 Radix 在 document **捕獲**階段收 `Esc`(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/use-escape-keydown/src/use-escape-keydown.tsx#L19>),永遠早於控件的 React handler。
- 依據:W3C dialog(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L73>)、grid(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L341-L344>)、combobox(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L133-L136>);React Aria SearchField(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/searchfield/useSearchField.ts#L80-L89>)與 ComboBox(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/combobox/useComboBox.ts#L236-L243>)、MUI Autocomplete(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1072-L1089>)、Primer(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/hooks/useOnEscapePress.ts#L7-L15>)—— 同一條規則,各家機制不同。離開就存的欄位(FileViewer 的說明)也一樣:Atlassian Inline edit 點旁邊會存、`Esc` 取消(<https://atlassian.design/components/inline-edit/usage>)。**反例**:Jira Server 7.11 起就地編輯時按 `Esc` 沒有反應(<https://jira.atlassian.com/browse/JRASERVER-41814>)。
- 閘:`scripts/gates/browser/form-validation-contract-invariant.mjs`、`scripts/gates/browser/escape-and-focus-contract-invariant.mjs`(每個宣告的控件放進 Dialog,必須在剛好「層數 + 1」下關閉、焦點不落 body)。

## 按了之後自己變停用:焦點留在原處(2026-10-01;AI 推導,待辦總帳 N69)

**規則**:按鈕因為自己的動作而變成停用(頁碼到頭、縮放到極限、輪播到端點、加條件到上限、新對話、送出後輸入盒變空、送出中、更新表單存檔後),**焦點留在那顆按鈕上,不掉到 `<body>`**。

**別人把它停用也一樣**(權限變了、名額滿了)【AI 推導】:停在一串裡的某一項,它被停用 —— 單選、分段、膠囊、側欄的列、摺疊標題 —— 焦點留在那一項,↑ ↓ ← → 照樣從它往兩邊走;離開後才換回原生停用、照舊跳過。停在側欄某一列的行內動作上、那一列被停用(動作收走)→ 焦點到那一列。整組一起停用、與單獨的欄位(勾選框、開關、輸入框、下拉、滑桿……)不接手,照瀏覽器原生失去焦點(`../../src/components/Checkbox/checkbox.spec.md`「Focus」)。

**怎麼分**:只管焦點**一直在那顆按鈕上**的時候。中間開過浮層的(「清空」先開確認框,確定後「清空」停用),關掉後焦點還給誰,看它此刻是不是**原生停用**:是(沒給原因、停用時焦點不在它上面)→ 接不住,交給它的下一站,照「關了之後焦點去哪」表裡「開啟者停用了、或不見了」那一列;不是(忙碌中,或給了 `disabledReason`)→ 照舊還給它自己。

| 情況 | 做法 |
|---|---|
| 忙碌(`loading`) | 一律不轉原生 `disabled`,Tab 走得到 |
| 沒給 `disabledReason`,`disabled` 在握有焦點的那一刻變 true | 不轉原生 `disabled`;焦點離開後才換回原生,之後 Tab 跳過 |
| 沒給 `disabledReason`,沒有焦點時被停用 | 照舊原生 `disabled`,Tab 跳過 |
| 給了 `disabledReason` | 不管有沒有焦點都不轉原生,Tab 一直停得到(「一串裡停用、但說明原因的項目」);停用時外面多一層提示、整顆重新掛上,握著的焦點接回來 |

- 前兩種改 `aria-disabled="true"` + `data-disabled-focusable` 並擋掉觸發(click 先 `preventDefault` + `stopPropagation`;`Enter` / 空白鍵合成的、表單隱含送出派來的 click 同一條)。全 DS 一處 = `lib/focusable-disabled.ts` `useFocusableDisabled`:Button、`ItemInlineActionButton`、`FieldLabelAction`、`RadioGroupItem`、`SegmentedControlItem`、Chip、`SidebarMenuButton`、`AccordionTrigger`、DropdownMenu 的項目都用它。
- **前兩種的長相與原生停用完全相同**,滑過 / 按住也一樣;給了 `disabledReason` 的長相見下一節。做法住 `styles/base.css` 的 `disabled:` 變體與 `button.tsx` `withoutAriaDisabledLook`。
- 浮層開啟時的自動聚焦不落在忙碌鈕上。更新表單存檔後的比對基準住 `form-validation.spec.md`「Submit Button 狀態」。
- **根因**:WHATWG「focus fixup rule」—— 握有焦點的元素被原生停用,焦點被重設到 `<body>`(<https://github.com/whatwg/html/blob/92f248013013096b5a780afffd8377fb9a6eba87/source#L123634-L123645>);隱含送出是派一個 click 給預設按鈕(<https://github.com/whatwg/html/blob/92f248013013096b5a780afffd8377fb9a6eba87/source#L64546-L64552>),所以在 click 上擋得住。
- 依據:忙碌中保留焦點 —— React Aria(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/src/Button.tsx#L89-L93>)、Primer(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/Button/ButtonBase.tsx#L93-L127>)、Ant(<https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/button/Button.tsx#L293-L299>);可聚焦的停用 —— APG(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L394-L396>)、Material Web(<https://github.com/material-components/material-web/blob/a6b2d2640b336e5d9fc73133a317e9173827ba95/button/internal/button.ts#L39-L48>)、Fluent(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-button/library/src/components/Button/Button.types.ts#L34-L41>)、Ariakit(<https://github.com/ariakit/ariakit/blob/c87988effdff42edf4934ded906aa32ee3c04b66/packages/ariakit-react-components/src/focusable/focusable.tsx#L607-L627>)。**反例**:MUI 忙碌時用原生停用(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Button/Button.js#L595>)。「只在握著焦點時才改」是 AI 的綜合,不是哪一家的原文。
- 閘:`scripts/gates/browser/form-validation-contract-invariant.mjs`、`scripts/gates/browser/escape-and-focus-contract-invariant.mjs`(F-pagination、F-look)、`scripts/gates/browser/disabled-reason-invariant.mjs`(held-*)。

## 一串裡停用、但說明原因的項目:停得到(2026-12-01;BL-096 / BL-003 收尾)

單獨一顆按鈕也照這一節(下面第一點)。

**規則**:選單項、分段控制 / 工具列這類一串用方向鍵走的項目,**停用時給了原因(`disabledReason`)就停得到、按了不做事;沒給原因照舊跳過**。停到時立刻出 Tooltip 說原因,滑過照 Tooltip 的延遲;`Esc` 第一下只收提示;讀屏固定念原因(`aria-disabled` + 常駐 `aria-describedby`)。各自的做法住元件規格:選單 `../../src/components/DropdownMenu/dropdown-menu.spec.md`「停用項的原因」、分段控制 `../../src/components/SegmentedControl/segmented-control.spec.md`「狀態 › disabled」。

- **單獨的按鈕與 assist chip(2026-12-04,BL-185)**:Button 與 Chip(assist)的 `disabled` 配 `disabledReason` 照同一條規則(擋法同上一節)。長相各照元件規格(Button 走「狀態疊加」表 `aria-disabled` 列,Chip 走原生停用的長相)。包在現成零件裡、使用端碰不到的鈕(AgentToolbar、AgentMessage 的附件、ProfileCard),由那個零件開 `actionStates` 或資料欄位,讓使用端把停用與原因傳進去。
- **不在範圍**:Tabs 的停用分頁照舊跳過;Chip filter 目前沒有產品要帶原因(哪天要帶,兩者都照本節);Button `asChild` 不適用(子元素由 consumer 給)。
- 依據:APG「in circumstances where discoverability of a function is crucial, it may be helpful if disabled controls are focusable」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>);單顆按鈕的同類見上一節「可聚焦的停用」。「給了原因 = 這個功能要讓人發現」是 AI 推導。
- 閘:`scripts/gates/browser/disabled-reason-invariant.mjs`。

## 鍵盤移除接力

**清單裡的一項被移除後,焦點交給誰**(跨元件單一住所)。實作只有一份 `src/lib/collection-removal-focus.ts`,由 root 出口,產品自組的清單用同一份。

### 規則

1. **只在焦點會跟著被移除的東西一起消失時才動**:焦點在被移除的那一項裡(那顆 ×、那一列),或在清單容器裡。焦點在別處(上方輸入框握著焦點、Safari 點按鈕不給焦點、已被別處接走)→ 不搶。不是使用者自己按的(別人刪了它、它變成不能移除而 × 不見)也照這幾條。按了 × 而那一項還在(產品先問、按了「取消」,或不讓刪)→ 焦點留在原本那顆 ×;那顆 × 在「+N」卡裡、卡片已經收掉 → 停在打開卡片的那顆「+N」,那一項這時已經放回那一列 → 它自己的 ×【AI 推導】。
2. **順序:下一項 → 上一項 → 退路**(清單清空時的落點,公開做法的 `fallback`;各元件規格裡叫 owner / 擁有者,同一個東西)**→ 沒有退路時清單容器本身**(容器要接得住焦點,見下方參數表;`DataTable`、`TreeView` 由元件自己讓它接得住)。「下一項」以**被移除的那一項**為基準,不是以焦點所在為基準(焦點在列上、點的是那一列的 × 時,照樣接到下一列)。
3. **落點只算接得住焦點的**:看得見(有盒子、`visibility` 是 visible)、沒有停用。
4. **焦點不可因 DOM unmount 掉到 `body`**:React 更新後下一個 frame 再看一次 —— 焦點掉到 body 或停在已卸載的節點上(剛聚焦的那一顆被重掛)→ 照同一條順序補上;焦點已被別處接走 → 不管。產品把整份清單重新給一次、每一項都換了編號(原本的一項都不剩)→ 接到新清單裡排在同一個位置的那一項,沒有就前一項;新清單也沒有接得住的才用退路【AI 推導】。
5. **落點的種類跟著這一串的 Tab 停靠點走**【AI 推導】:× 各自在 Tab 路上的清單(列尾 ×、Tag ×)→ 下一項的 ×;一串只佔一站、焦點停在列上的清單(側欄、TreeView)→ 下一列。**例外:`FileUpload` 的檔案清單**也是一串一站,按 × 移除時落點是下一列的 ×(不在 Tab 路上,但程式放得進去;從外面被拿掉的照舊是下一列),這一串的停靠點跟著移到那一列(`FileUpload/file-upload.spec.md`「移除焦點」)。
6. **從這一項開出來的浮層裡移除**(列上 ⋯ 選單的「刪除」、從選單或列上按鈕開的確認框「刪除」):以**浮層關閉後焦點要回去的那一顆**當作焦點所在(沿著每一層浮層的開啟者往回找到清單裡),移除前照第 2、5 條算好落點(⋯ → 下一列的 ⋯),**交給浮層關閉那一步**:開啟者還在 → 還給它;已不在 → 還給算好的落點。晚一點才拿掉(等伺服器回應)也一樣【AI 推導】:浮層先關、焦點先回到那一項,等它真的離開畫面、焦點那時還在它裡面才接;使用者已經走開(到別處、或點了空白)就不搶。浮層還開著時不搶(選單 / 確認框的焦點鎖會拉回去)。浮層沒走關閉、跟那一項同一次更新整份拿掉(產品寫 `{asking && <Dialog open>}`)也落在同一顆【AI 推導】。自己會消失的區塊(`BulkActionBar`、`Alert`)同樣算一層:從它、或從它開的確認框移除,焦點所在 = 進到它之前的那一顆(例:勾選框)。W3C 只說「合理的替代」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L97-L101>),「同一顆在下一列」是 AI 推導。實作:`src/lib/overlay-focus-return.ts` `restingFocusOf` / `replaceRemovedOpener`。

7. **接到焦點不算使用者去選它**【AI 推導】:一聚焦就切換的元件(`Tabs`)不因為接到焦點而切換,也不通知;落點照樣捲進畫面。被刪掉的正是選中的那一項時,換到哪一項由那個元件自己規定,不看焦點(`../../src/components/Tabs/tabs.spec.md`「刪掉分頁」)。

| 宿主 | 落點 | 退路(清單清空時) | 誰做 |
|---|---|---|---|
| Combobox / PeoplePicker 的 Tag ×、FileUpload 檔案列 ×(第 5 條的例外)、AgentPanel 輸入盒附件 × | 下一顆 × | 欄位內搜尋框或欄位本身 / 上傳鈕或拖放區 / textarea | DS 內建 |
| AgentPanel 對話紀錄的一筆 | 面板標題那顆打開對話紀錄的鈕(開刪除確認框時,紀錄的浮層已收起) | 同左 | DS 內建 |
| `DropdownMenu` 開著時,焦點(或滑鼠)停著的那一項(子選單、右鍵選單、工具列與分割按鈕的「⋯」都是同一份):產品這時才拿掉、用樣式藏起來 | 下一項;只是整顆重掛(變成停用、說明原因)→ 還是那一項 | **那一層選單本身**(方向鍵照常從第一項開始);整個子選單不見 → 由上一層從打開它的那一項接 | DS 內建(`../../src/components/DropdownMenu/dropdown-menu-item-removal.ts`),鎖不鎖焦點都一樣 |
| `TreeView` 的列(從列上的 ⋯ 選單、確認框、批次動作列刪除也算) | 下一個可見列(上一列可能是父節點) | **樹本身**;產品在清空後另外畫空狀態的,自己把焦點放到空狀態的主要動作 | DS 內建。列只是搬到別層不算移除;產品也呼叫時內建讓路 |
| `Tabs` 的分頁(從它的 `inlineAction`(⋯ 選單、✕)、右鍵選單、`Delete` 刪除,或晚一點才拿掉)【AI 推導】 | 下一顆分頁(內容跟著換的規則:`../../src/components/Tabs/tabs.spec.md`「刪掉分頁」) | 產品呼叫公開做法帶的 `fallback` | DS 內建(`../../src/components/Tabs/tabs-disabled-fallback.ts`);產品也呼叫時照產品的 |
| 產品自組清單的列尾 ×(成員清單、收件人清單;`../../src/patterns/element-anatomy/item-anatomy.spec.md`「頁面列表（以 slot 零件組）」表的「列尾移除」列) | 下一列的 ×(從 ⋯ 選單 / 確認框移除:下一列的 ⋯) | 清單上方的新增 / 搜尋欄位 | 產品呼叫公開做法 |
| `DataTable` 裡焦點所在的那一列被移除(`rowActions` 的 ×、⋯ 選單、確認框;從批次動作列移除 = 勾選框那一列) | **下一列同一個控件 → 上一列同一個控件**(同一欄或操作格、格裡同一個位置的那一顆;同一列的「編輯」不算) | **表格本身**(從表頭「全選」進到批次動作列再全部移除的也一樣:「全選」停用了、接不住);要回搜尋 / 新增欄位 → 產品自己呼叫公開做法、帶 `fallback` | DS 內建(`../../src/components/DataTable/data-table-removal-focus.ts`)。資料真的不在了才接力,捲出虛擬範圍 / 換頁 / 篩掉不算;產品也呼叫時內建讓路 |
| `DataTable` 樹狀表:焦點在子列,產品從外面把上層收起,或把那一列移到收著的列底下【AI 判斷】 | **收起的那一列**(好幾層一起收 = 最外面那一層)的同一個控件,它沒有那一顆 → 它的展開鈕 | 收起的那一列沒畫出來(捲在畫面外、在別頁)→ **表格本身** | DS 內建(同一支檔)。使用者自己按展開鈕收起時,焦點本來就在那一列 |
| `DataTable` 裡焦點所在的那一欄被藏起或拿掉(格、格裡的按鈕或選單、表頭、欄位選單) | **同一列的下一欄 → 上一欄**(格停在那一格本身,不停在格裡的按鈕;表頭停在那一欄的第一個控件) | **表格本身**(試算表模式的格一律在這裡:鍵盤在表格本身上) | DS 內建(同上一列那一支)。從格裡打開的對話框還開著時不動【AI 推導 2026-12-28】 |
| `DataTable` 的分頁列整條收掉(篩到 0 筆、載入中)時,焦點在分頁列裡 | 表格本身 | 同左 | DS 內建(同一支檔)。產品單獨放的 `Pagination` 由產品放(`../../src/components/Pagination/pagination.spec.md`「Loading / 空值」) |
| 側欄 `SidebarMenu` 的列(由產品刪除) | 下一列 | 見 `../../src/components/Sidebar/sidebar.spec.md`「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點」 | 產品呼叫公開做法,`selector` 指到列 |

### 公開做法:`focusAfterCollectionRemoval`

```tsx
import { focusAfterCollectionRemoval } from '@qijenchen/design-system'

<Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`移除 ${member.name}`} data-collection-remove
  onClick={(event) => {
    focusAfterCollectionRemoval(listRef.current, { removed: event.currentTarget, fallback: inviteInputRef.current })
    removeMember(member.id) // 更新 state 一定在呼叫之後
  }} />
```

| 參數 | 意思 |
|---|---|
| 第一個參數 `container` | 包住所有項的清單容器(`ul`、表格、`SidebarMenu`)。`null` → 不動焦點 |
| `fallback`(必填) | 清單清空時的落點(退路);必填,讓每個呼叫處都回答「清空之後焦點去哪」。傳 `null` → 落在清單容器本身,**只在容器接得住焦點時**(有 `tabindex`);接不住就會掉到 body —— 所以產品自組的清單一律給退路 |
| `removed` | 被移除那一項裡的任何元素(點到的 × 用 `event.currentTarget`,或那一列);它是「下一項」的基準。沒傳 = 此刻握著焦點的那一個落點。從這一項開出來的浮層裡移除時,傳浮層裡按下的那一顆也可以(第 6 條) |
| `selector` | 每一項的接力落點(CSS 選擇器,每一項一個);預設 `COLLECTION_REMOVE_SELECTOR` = `[data-collection-remove]`,所以列尾 × 要掛 `data-collection-remove`。從 ⋯ 選單 / 確認框移除時指到每一列的 ⋯(例 `'[data-row-menu]'`)。`FileItem` 的 `actions` 放不下、× 收進列尾「⋯」時,自動換成那顆「⋯」,不必另外指 |
| 回傳 | 有沒有動焦點;焦點在這一項開出來的浮層裡 → `true` = 已交給浮層關閉那一步 |

- **在移除的事件處理裡、更新 state 之前呼叫**(那時被移除的那一項還在 DOM,位置算得出來)。⋯ 選單的「刪除」在選單項的 `onSelect` 裡、確認框在「刪除」鈕的 `onClick` 裡呼叫;非同步刪除在拿到結果、更新資料的前一刻呼叫。
- **列的 React key 用資料的 id,不用索引**【AI 推導】:用索引當 key 時元素不卸載,焦點會留在「同一個位置、另一筆資料」的 × 上,第 4 條的補救不會出手。
- 依據:下一項 / 上一項 / 欄位 —— React Aria TagGroup(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tag/useTagGroup.ts#L143-L150>);清空後聚焦容器 —— rc-select(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L711-L721>)、React Aria(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/selection/useSelectableCollection.ts#L686>);移除後不管理焦點會掉到 body、要給「the list item following the deleted item」—— APG(<https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/practices/keyboard-interface/keyboard-interface-practice.html#L110-L113>)。
  表格列:APG layout grid 範例(先下一列、沒有則上一列、同一欄,<https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/patterns/grid/examples/js/layoutGrids.js#L202-L209>)、React Stately(<https://unpkg.com/react-stately@3.51.0/dist/private/grid/useGridState.mjs>)、AG Grid(<https://unpkg.com/ag-grid-community@36.3.0/dist/package/main.esm.mjs> `restoreFocusedCell`)、MUI X(<https://unpkg.com/@mui/x-data-grid@9.18.0/hooks/features/focus/useGridFocus.mjs> `handleRowsSet`)—— 都是表格內建。
  選單開著時少了一項:Radix 只有鎖焦點的選單會接,接到選單本身(<https://unpkg.com/@radix-ui/react-focus-scope@1.3.5/dist/index.mjs> `handleMutations`,前面是 `if (!trapped) return`),不鎖的掉到 `body`;React Stately 的清單是往後找、再往前找、跳過停用的(<https://unpkg.com/react-stately@3.51.0/dist/private/list/useListState.mjs> `useFocusedKeyReset`),它的選單回整個選單(<https://unpkg.com/react-stately@3.51.0/dist/private/tree/useTreeState.mjs> `setFocusedKey(null)`)。選單照第 2 條接到下一項,跟這裡其他清單一致【AI 推導】。開啟者已不在:React Aria(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L790-L798>)。
- 範例:Item Anatomy「分享名單:角色選擇器與移除確認」「列後面的三個位置」、DataTable「列操作」。
- 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 `F-remove-*`;選單 `scripts/gates/browser/dropdown-menu-keyboard-invariant.mjs` 的 RM。

### 公開名的命名三重 test(2026-11-29;`./naming-conventions.md` 三題)

公開的名字都過三題:`focusAfterCollectionRemoval`、`COLLECTION_REMOVE_SELECTOR`、`CollectionRemovalFocusOptions`、參數 `fallback` / `removed` / `selector`、記號 `data-collection-remove`。退路叫 `fallback`、不叫 `owner`:查無世界級用 owner 指「清空時的落點」,而且 WAI-ARIA 的「owning element」指 DOM 祖先或 `aria-owns` 的元素,清單上方的輸入框不是。

## 焦點放在格上還是格裡的控件上,以及進格用什麼鍵(跨元件規則,2026-09-24 訂)

### 規則

**先問兩句話**:
**(1) 這一格裡裝的是文字還是一個控件?** 決定焦點放哪。
**(2) 焦點上那個東西被 `Enter` 啟動時做什麼?** 那就是 `Enter` 的意思。

> **焦點放哪**:格裡是文字/圖形 → 焦點放格;格裡是一個不需要方向鍵的控件 → 焦點放那個控件(APG 兩種最優設計)。兩個以上的控件、或那個控件自己要用方向鍵 → 焦點放格【AI 推導】(現行例:`DataTable` 試算表模式的連結格)。
>
> **`F2` 恆為「進到格裡的控件」,再按一次回到格導覽。** 進去落在第一個控件;格裡沒有別的東西可進時不做事(例:月檢視沒有事件的那一天,焦點已經在格裡唯一的日期鈕上)。
> 格裡幾個控件之間怎麼走:`Calendar` 用方向鍵,`DataTable` 用 `Tab`(各照自己的規格)。
> **`Enter` 恆為「啟動焦點上的東西」** —— 焦點在格上時那就等於進格,焦點在控件上時那就是控件自己的動作。格自己有主要動作、格裡又沒有控件在做它時(週 / 日檢視的時段格 = 在這個時刻新增,user 拍板),啟動這一格就是做那個動作,進格只剩 `F2`;由格裡控件做的(連結、「開啟」鈕)不算,`Enter` 照樣是進格。
>
> 出格一律 `Escape`(APG 逐字:"Escape: restores grid navigation."),`F2` 亦可。
>
> **不照「焦點放哪」那句的,目前有這幾處**【AI 推導:照現行程式列】:
> - **試算表模式的開關格**:只有一個勾選框,焦點仍放格 —— 試算表模式整張表只有一個格游標,唯讀格、開關格、連結格都一樣停得到(`DataTable/data-table.spec.md`「試算表模式」)。
> - **月檢視的日期格**:裡面除了日期鈕還有事件方塊,焦點仍放日期鈕 —— 點這一格就等於按它(在這一天新增),跟 APG 日期選擇器把 `Enter` 給日期是同一種;事件方塊用 `F2` 進去。
> - **事件時多時少的格**(月檢視的唯讀日期格、週 / 日檢視的時段格與全天格):剛好只有一筆事件時,焦點仍放格。

依據:APG Grid Pattern(<https://www.w3.org/WAI/ARIA/apg/patterns/grid/>)「Whether to Focus on a Cell Or an Element Inside It」的兩種最優設計 —— "A cell contains one widget whose operation does not require arrow keys and grid navigation keys set focus on that widget."、"A cell contains text or a single graphic and grid navigation keys set focus on the cell."

### 先講:`Enter` 其實是一致的

`Enter` 永遠是「**啟動目前焦點上的那個東西**」,沒有例外;不同的只是焦點放在**格**上還是**格裡那個控件**上(例子看「本 DS 的兩個消費者」)。

### `F2` 為什麼一定要有

焦點在控件上時,`Enter` 被它佔走,要到格裡**其他**的東西(事件方塊)只剩 `F2`。APG 對兩個鍵的進格敘述是同一句,`F2` 多一句 "A subsequent press of F2 restores grid navigation functions."(同上頁「Editing and Navigating Inside a Cell」)。

### 本 DS 的兩個消費者

| 元件 | 焦點在 | `Enter` | `F2` | 出格 |
|---|---|---|---|---|
| `DataTable`(inline edit / spreadsheet)| **格** | 進編輯 | 進編輯 | `Escape`(取消)/ `F2`(存下打的字、收起浮層,回格導覽) |
| `DataTable` 試算表模式,連結格 / 開關格 | **格**(連結格裝連結 + 鉛筆;開關格只有一個勾選框,是例外)| 進格,焦點落到第一個控件;進去之後 `Enter` 是那個控件自己的動作 | 進格(同左)| `Escape` / `F2`(回格導覽、格游標停在原格) |
| `Calendar` 月檢視 | **日期鈕**(例外,見「規則」)| 在這一天新增(`onDateClick`)| 進格,焦點落到這一天的第一個事件方塊(由上而下,含從前幾天橫跨過來的長條;「+N」排在最後)| `Escape` / `F2`,回進格那一天 |
| `Calendar` 月檢視,日期格唯讀(`readOnlyDates`)| **格**(日期數字不是按鈕)| 進格(格沒有主要動作)| 進格 | 同上 |
| `Calendar` 週 / 日檢視(2026-11-28【VIEW-KB(定)】選項甲 = 一個停靠點、方向鍵走得到每個時段,user「照你建議」)| **時段格 / 全天格本身** | 在這個時刻 / 這一天新增 —— 格的主要動作佔走 `Enter`;`readOnlyDates` 時 = 進格 | 進格,焦點落到蓋住這個時段的第一筆(沒有就之後的第一筆;AI 推導)| `Escape` / `F2`,回進格那一格 |

`Calendar` 的完整按鍵表(含隱藏週末時的落點)住 `Calendar/calendar.spec.md`「A11y 預設」與 `Calendar/calendar-views.spec.md`「鍵盤」。**新元件照「規則」判,不要再逐案挑鍵。**

## 鐵律:宣告了 composite 角色,就必須真的實作那套鍵盤

`role="grid"` / `"treegrid"` / `"listbox"` / `"tree"` / `"tablist"` / `"menu"` / `"menubar"` / `"radiogroup"` / `"toolbar"` 一旦寫上去,規範就要求「單一停靠點 + 另一套內部導覽機制」。**只寫角色、不接方向鍵 = 對輔助科技的空頭承諾**,
比不寫角色更糟:螢幕閱讀器會宣告「表格,可用方向鍵瀏覽」,而使用者按下去沒有任何反應。story 容器也一樣,不把這些角色當裝飾寫 —— 消費者會照抄。

判準一句話:**寫 composite 角色之前,先問「方向鍵的處理程式在哪一行」**;答不出行號就不要寫那個角色。

閘:`scripts/gates/static/composite-role-keyboard-invariant.mjs`(required CI,`npm run test:composite-role-keyboard`)掃 `packages/design-system/src` 內每一個 composite 角色宣告,同檔要拿得出 keydown / roving tabindex / `aria-activedescendant` 的證據。真的有第三方接管鍵盤時,在該行或上一行寫 `@composite-role-allow: <理由>`。

## 來源總帳(M36:區分 user 拍板與 AI 推導)

已搬到 `packages/design-system/ds-canonical/references/keyboard-model-sources.md`。只有要查「這條規則是誰定的」、或要改掉一條規則之前才讀;照規則做事不用讀。
