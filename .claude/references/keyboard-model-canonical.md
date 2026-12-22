# Keyboard Model Canonical(一串東西該怎麼用鍵盤走)

跨元件 SSOT:**一串並排的東西,使用者是用 Tab 一個一個走,還是 Tab 一次進去、再用方向鍵在裡面走。**

起因是 user 2026-09-24 的追問:「這個也要追根究底不一樣的合理理由吧?世界級的設計是怎樣?真的需要不同的鍵盤操作?
為何一個是按 tab 上下移動一個是按上下?這樣鍵盤的操作方式是否不一致?同一套世界級的設計系統會這樣不一致嗎?」

## Authority boundary

本檔擁有**「這一串該用哪一種鍵盤模型」的判準**,以及該判準的一手出處;
2026-09-25 起也是**「彈出框開著時按 `Tab` / `Esc` 做什麼、關了之後焦點去哪」的單一住所**(「彈出框開著時的 Tab 與 Esc」一節;`focus-canonical.md` 只放指標)。
它不擁有:焦點框長什麼樣、畫在哪(owner = `focus-canonical.md`)、命中區多大(owner = `hit-area-canonical.md`)、
各元件的實際按鍵表(owner = 各元件 `spec.md` 的「A11y 預設」段)、
列裡誰當那顆控件(owner = `patterns/element-anatomy/item-anatomy.spec.md`「整列可點時,誰當那顆控件」)。

**兩份文件合起來是一條完整的鎖**:建新列元件時走該節的**四題判定程序**,
而那個程序的**第 1 題就是本檔的五條判準**(這一串是 N 個獨立的東西,還是 1 個控件的內部)。
先前兩份文件各自正確卻沒接起來,2026-09-24 補上。
與 `focus-canonical.md` / `hit-area-canonical.md` / `drag-canonical.md` 同層級、同形狀(一個能力、一份跨元件契約)。

## 先講結論:兩種模型並存是世界級的常態,不是不一致

同一個側邊欄裡同時出現兩種鍵盤模型,**不是漂移,是業界標準做法**,而且可以在原始碼層驗:

VS Code 的側邊區在同一個畫面裡就有三種模型並存 ——
活動列是 `ariaRole: 'tablist'`(`src/vs/workbench/browser/parts/compositeBar.ts`,<https://github.com/microsoft/vscode/blob/c94d3d7ed24463a41ab03d629b4ee76f6cd901f2/src/vs/workbench/browser/parts/compositeBar.ts#L308>;釘 2026-09-27 抓到的 main HEAD),item 只有將被聚焦時才拿到 `tabIndex = 0`,
整條是**一個 Tab 停靠點 + 方向鍵**;
檢視區段標題每一條自己 `setAttribute('tabindex','0')` + `role="button"`(`src/vs/base/browser/ui/splitview/paneview.ts`,<https://github.com/microsoft/vscode/blob/c94d3d7ed24463a41ab03d629b4ee76f6cd901f2/src/vs/base/browser/ui/splitview/paneview.ts#L260-L262>;同上釘 commit),
所以**每一條都是獨立 Tab 停靠點**;
區段裡的檔案樹容器 `tabIndex = 0` + `role="tree"` + `aria-activedescendant`(`src/vs/base/browser/ui/list/listWidget.ts`,<https://github.com/microsoft/vscode/blob/c94d3d7ed24463a41ab03d629b4ee76f6cd901f2/src/vs/base/browser/ui/list/listWidget.ts#L2081>;同上釘 commit),
又回到**一個停靠點 + 方向鍵**。

而且 VS Code 官方文件把取捨講得很白(`docs/configure/accessibility/accessibility.md`,<https://github.com/microsoft/vscode-docs/blob/f54680b98bd1c3da7227cf0fa837b3c4c90f5075/docs/configure/accessibility/accessibility.md#L129>;釘 2026-09-27 抓到的 main HEAD,逐字):

> "All elements in the workbench support tab navigation. To avoid having too many tab stops, workbench toolbars and tab lists each have only one. Once a toolbar or a tab list has focus, you can use the arrow keys to navigate within them."

讀出來就是:**預設每個東西都可以 Tab,只有為了避免停靠點太多才把某些東西收成一個。**
所以「收成一個」是需要理由的那一邊。

**本 DS 收成一個的理由只有兩種**(2026-09-25 改寫;原句「『各自一個』才是預設」是支持「側欄每項一站」的推論,已隨 user 拍板的路線乙撤回):

1. **它是一個 composite 小工具** —— 樹、選單、表格、單選組…(下方「五條判準」與「套到本 DS」表)。
2. **一串項目的列上帶小按鈕**(側欄、樹、檔案清單的 ⋯ / ＋)—— 每一項、每一顆按鈕都各佔一站時,W3C 的原話是鍵盤使用者「等於被困在清單裡」:
   "If elements in a list like this were in the tab sequence, keyboard users are effectively trapped in the list. If any elements in the group also have associated elements that appear on hover, the `grid` pattern is also useful for providing keyboard access to those contextual elements"
   (<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L157-L158>)。
   規則見下方「列上有小按鈕的一串」(user 2026-09-25 拍板「路線乙」;側欄「混合內容」範例實測今天要按 19 下才出得去)。

GitHub 同一個 repo 頁面上也是並存:左邊檔案樹是 `role="tree"` 的 roving tabindex 單一停靠點,
同一頁的 repo 導覽(Code / Issues / PRs)是純連結、帶 `aria-current="page"`、每個各自一個停靠點。
**並存本身仍是常態**:沒有列上按鈕、也不是 composite 的一排東西(頁面導覽連結、工具列外的獨立按鈕)照舊各自一站。

## 判準

### ⚠️ 先講規範**沒有**給的東西(這一段比判準本身重要)

WAI-ARIA 只給了**後件**:一旦你宣告 `role="tree"` / `listbox` / `menu` …,
§4.3.1 就是 "Authors MUST manage focus on the following container roles"、
`composite` 就是 "SHOULD ensure that a composite widget exists as a single navigation stop"。

**前件 —— 什麼時候該宣告成 tree —— 規範完全沒有寫公式。**
所以任何「規範規定這種東西要用方向鍵」的說法都是假的。規範規定的是:
**你說它是 tree,它就必須是單一停靠點。**

下面三問是**本檔從三家原文歸納出來的**(APG 的 Caution + GitHub 的量級論證 + Primer 的三前提),
三家沒有任何一家把它們並列寫成一張表。引文都是真的,**組裝成判準是本檔的動作**,
不得寫成「規範規定」。

### ⛔ 「是不是連結」與焦點模型**完全無關**(2026-09-24 撤回錯判準)

我先前寫過兩版判準,兩版都錯,而且都是倒推的:

1. 「有沒有『目前選到哪一個』的狀態」—— 側欄純連結本來就有(`aria-current`),照這條判會把所有導覽誤判成方向鍵。
2. 「右鍵能不能『在新分頁開啟』」—— **這條錯得更徹底。**

user 逐字戳破第 2 條:「你他媽每個節點也有可能有自己的連結啊,你他媽不要再導果為因」。

**一手反證就在 W3C APG 自己的範例裡**(<https://www.w3.org/WAI/ARIA/apg/patterns/treeview/examples/treeview-navigation/>):

```html
<ul class="treeview-navigation" role="tree" aria-label="Mythical University">
  <li role="none">
    <a role="treeitem" href="#home" aria-current="page"><span class="label">Home</span></a>
```

`role="treeitem"` 直接**覆寫在 `<a>` 上**,`<li>` 反而被 `role="none"` 抹掉 ——
也就是說,**連結本身就是 treeitem**。而同一頁的屬性表逐字:

> "The tree element is not focusable because it implements the practice described in Managing Focus Within Components Using a Roving tabindex."
> "Only one `treeitem` in the `tree` has `tabindex="0"`." / "In this implementation `tabindex="0"` is always on the `treeitem` with `aria-current="page"`."

**一串貨真價實的連結,照樣是單一 Tab 停靠點 + 方向鍵。**
連結性決定的是「按下去會發生什麼」與「瀏覽器附送什麼」(複製網址、開新分頁、右鍵選單),
跟「焦點怎麼移動」是兩條正交的軸。

Primer 的 TreeView 也支援 `as="a" href=…`(`packages/react/src/TreeView/TreeView.tsx` 的 polymorphic 分支,<https://github.com/primer/react/blob/67945828439898ace865bd5f7417c562033bcbc2/packages/react/src/TreeView/TreeView.tsx#L132> 是 `useRovingTabIndex` 的呼叫點
+ `TreeView.features.stories.tsx` 的 `AsProp` story,<https://github.com/primer/react/blob/67945828439898ace865bd5f7417c562033bcbc2/packages/react/src/TreeView/TreeView.features.stories.tsx#L1114>;釘 2026-09-27 抓到的 main HEAD),焦點仍走 `useRovingTabIndex`。

### ⛔ 「在不在側邊欄」不是分界(2026-09-24 撤回一次誤讀)

**側邊欄是一塊版面,不是一種語意。** 同一塊側邊欄裡可以有數種語意不同的區段,各取各的角色。

我先前引 Primer 的兩句話,寫得像「側邊欄不能有樹」。**那是誤讀,而且是兩層誤讀:**

1. 原文是 "global sidebar navigation"(**全站主導覽**),我只記住了 "sidebar navigation"(`content/components/tree-view.mdx`,<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/components/tree-view.mdx#L280>;釘 2026-09-27 抓到的 main HEAD)。
2. 原文是 "Do not replace your NavList with a tree view **to support a deeply nested navigation
   structure**"(禁的是「為了突破 4 層上限而換成樹」),我只記住了後半句(`content/components/nav-list.mdx`,<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/components/nav-list.mdx#L142-L144>;同上釘 commit)。

⚠️ **這個形狀 2026-09-24 一天內差點發生三次**(Primer 兩句 + 差點裸引 Carbon 的「As the primary navigation」)。這不是鍵盤專屬的毛病,**通則住在 meta-patterns M22 的「引用『不要拿 X 當 Y』必須帶 Y 的範圍」子款**,本檔不重述判準,只留這三筆實例。

**Primer 同一個 repo 的另一份文件正面寫著相反的話** —— `content/ui-patterns/navigation.mdx`
(<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/ui-patterns/navigation.mdx#L127>、`#L150`;同上釘 commit)
把 Tree view 與 Nav list 並列在同一章,兩者的句子**一模一樣**:

> Tree view:"it's often used to implement a parent-detail navigation pattern.
> **It's often used in the sidebar of a split page layout.**"
> Nav list:"A vertical list of links... **It's often used in the sidebar of a split page layout.**"

`tree-view.mdx` 的 Composition 章再講一次:"A common pattern is to render a tree view in a
**split page layout where the tree view is in the left pane**"(<https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/components/tree-view.mdx#L423>);它列的「好的使用情境」第一條就是
"navigating the file structure of a repo"(同檔 `#L270`)—— 那正是 GitHub code view 的左側 pane。

### 真正的軸:landmark 與 widget 是兩條不互斥的軸

WAI-ARIA 逐字:

> `navigation` — "**A landmark** containing a collection of navigational elements (usually links)…" (Superclass: `landmark`)
> `tree` — "A widget that allows the user to **select** one or more items from a hierarchically organized collection." (Superclass: **`select`** → `composite`)

**一個是 landmark、一個是 widget,所以可以嵌套。** GitHub 就是這樣做的:
`<nav aria-label="File Tree Navigation">` 裡面包 `<ul role="tree" aria-label="Files">`。
「側邊欄能不能有樹」是錯的問法;正確問法是 **「這一段是不是一個階層式的選取小工具」**。

### 五條判準(同時滿足才是樹)

| # | 判準 | 一手依據 |
|---|---|---|
| 1 | **節點是被選取並被施加動作的對象**,不只是目的地(改名 / 搬移 / 刪除 / 多選批次)| ARIA `tree` 的 superclass 就是 `select`;W3C APG 逐字 "select any number of files **for an action, such as copy or move**";Primer "navigate through, **select, and take action on** one or more items" |
| 2 | **確實需要 tree 那一整套鍵盤模型**(打字前導、Home/End、任意深度 ArrowLeft 回父節點、多選)| APG Navigation Treeview 的 Caution 逐字:"**few sites need the additional keyboard functionality required to support the ARIA `tree` role**";不需要 → 用 **disclosure pattern** |
| 3 | **深度說不出上界** | Primer NavList "**Up to 4 levels of nesting are supported**";Apple HIG "**no more than two levels of hierarchy in a sidebar**";Carbon「只有一層 → 用 accordion」。對照:Notion "nest pages inside other pages **with no limit**" |
| 4 | **內容由使用者產生,且可以就地被改動**(改名 / 拖曳重排 / 新增 / 刪除)| Apple HIG Outline views "**let people reorder, add, and remove rows**";VS Code Explorer 開了 `dnd` 與 `isEditable`;Notion 拖曳巢狀 + hover `+` 建子頁 + `•••` 刪除 |
| 5 | **啟動節點不保證換 URL** | Primer 逐字:NavList "Activating a nav list item **should change the URL**" vs TreeView "**may or may not** change the URL" |

**反過來,某一段該是導覽清單**:項目是產品自己定義的**固定目的地**、啟動一定換 URL、
深度有界(2–4 層,用 disclosure 收合)、使用者只能前往不能改動項目本身。

**量級不是判準**(這是本檔先前的第三問,已降級)。查無任何一手來源拿項目數當 tree/nav 的分界;
APG 的 ">7 root nodes" 是「樹**要不要**加打字前導」的門檻,不是「該不該用樹」的門檻。
量級只決定後續設計要求:樹要加打字前導與搜尋,清單要加分組與分隔線。

### 三個實例

| | 導覽清單那一段 | 樹那一段 |
|---|---|---|
| **Notion** | Search / Home / Inbox / Meetings / Library —— 官方稱 "top-level tabs","Each tab has its own icon, contents, and purpose",動詞一律 "Click to …" | Teamspaces / Shared / Private 的頁面階層 —— 無限層、拖曳重排、hover `+` 建子頁、`•••` 刪除 |
| **VS Code** | 活動列 `role="tablist"`;區段標題 `role="button"` + `aria-expanded` | Explorer `role="tree"` + `aria-level`,且開了多選、打字前導、拖曳、就地改名 |
| **GitHub** | repo 導覽 `<nav aria-label="Repository">` 的 UnderlineNav(Code / Issues / PRs)| code view 檔案樹 `<nav aria-label="File Tree Navigation">` 內含 `<ul role="tree">` |

**三個實例都成立同一件事**:上半段是「產品定義的固定目的地」→ 導覽語意;
下半段是「使用者自己長出來、自己能改的階層」→ 樹語意。
**中間那道線是「誰產生這些項目、使用者能不能改動它們」,不是「離側邊欄頂端多遠」。**

### 套到本 DS 的側欄

我們的 `sidebar.spec.md` 決策樹本來就寫對了:
「designer 1 層固定導覽 → SidebarMenu」「user data / 階層 / 可新增 → TreeView」
「兩者都有 → SidebarMenu + TreeView 分區」。**那正是上面五條的機械版本**,
只是先前沒有寫出依據。本節補上依據,決策樹不變。

### `aria-current` 與 `aria-selected` 是兩件事,而且可以同時出現

WAI-ARIA 1.2 `aria-current` 定義裡的 Note 逐字(<https://www.w3.org/TR/wai-aria-1.2/#aria-current>):

> "In some use cases for widgets that support aria-selected, current and selected can have different meanings and can both be used within the same set of elements. For example, aria-current=\"page\" can be used in a navigation tree to indicate which page is currently displayed, while aria-selected=\"true\" indicates which page will be displayed if the user activates the treeitem."

同段另寫:"Authors SHOULD NOT use the aria-current attribute as a substitute for aria-selected in widgets where aria-selected has the same meaning"。

講人話:
- `aria-current="page"` = **你現在人在這一頁**(已經發生的事實)
- `aria-selected` = **這個控件裡目前被挑中的那一項**(你按 Enter 會去的地方 / 鍵盤游標所在)

W3C APG「Focus VS Selection and the Perception of Dual Focus」逐字:
"Focus and selection are quite different. From the keyboard user's perspective, focus is a pointer, like a mouse pointer; it tracks the path of navigation."

Primer TreeView 的原始碼就是照這條寫的:同一個 treeitem 上
`aria-current={isCurrentItem ? 'true' : undefined}` 與 `aria-selected={isFocused ? 'true' : 'false'}` 兩個屬性並列
(<https://github.com/primer/react/blob/67945828439898ace865bd5f7417c562033bcbc2/packages/react/src/TreeView/TreeView.tsx#L393-L394>)。
它的 roving tabindex `focusInStrategy` 第一順位是「Focus the aria-current item if it exists」——
從外面 Tab 進樹時,焦點直接落在「你現在在的那一頁」。W3C APG Navigation Treeview 範例原始碼註記同樣寫著
"Only one treeitem in the tree has tabindex=\"0\"" / "In this implementation tabindex=\"0\" is always on the treeitem with aria-current=\"page\""。

## 套到本 DS

| 元件 | 五條裡命中哪幾條 | 模型 |
|---|---|---|
| `SidebarMenu` / `SidebarMenuButton` | **一條都不命中** —— designer 定義的固定目的地、啟動一定換頁、層數有界、使用者不能改動項目本身 → **語意仍是導覽清單,不是樹** | **一串(一個 `SidebarMenu`)一個 Tab 停靠點** + `↑` `↓` 換項 + `→` 進這一項的小按鈕、`←` 回項目,`Tab` 一下離開這一串(2026-09-25 user 拍板路線乙,理由是「列上有小按鈕」而**不是**五條判準,見下方「列上有小按鈕的一串」;2026-09-24 版為「每項一個 Tab 停靠點,無方向鍵」,已撤回)|
| `TreeView` | **五條全中** —— 節點可選取並施加動作、需要打字前導與任意深度回父節點、深度無上界、使用者自己新增與拖曳重排、啟動不保證換 URL | **樹狀表格(`role="treegrid"`)身分,整棵樹一個 Tab 停靠點(列上的 roving tabindex,容器不可聚焦)+ 方向鍵**;列上的小按鈕用 `→` 進(收著的資料夾先展開)、`Tab` 一下離開(2026-09-25 路線乙,見下方「列上有小按鈕的一串」;2026-09-24 版身分為 `role="tree"`、DOM focus 永遠停在容器(`aria-activedescendant`),別列的隱藏按鈕仍在 Tab 路上 —— 已隨 B9 改掉)|
| `FileUpload` 內的 FileItem 清單 | 不適用(不是階層,也不是 composite 小工具) | **一串一站** + `↑` `↓` 換項 + `→` 進這一項的按鈕,`Tab` 一下離開(路線乙,同上)|
| `SelectMenu` / `DropdownMenu` / `TimePicker` 的欄 | 命中 1、2、5 —— 選單項是該選單的值 | **容器單一停靠點 + 方向鍵 / `aria-activedescendant`** |
| `DataTable` 試算表模式(`spreadsheetMode`,`role="grid"`;一般表格是 `role="table"`、格不可聚焦,不套本列)| 命中 1、2 —— 格是表格的值 | **容器單一停靠點 + 方向鍵** |

**注意這張表沒有「是不是連結」也沒有「在不在側邊欄」那兩列** —— 兩者對結論都零貢獻(見上方兩個 ⛔ 段)。
側欄導覽項是連結,W3C APG Navigation Treeview 的 treeitem 也是連結;側欄可以同時裝這兩種,Notion / VS Code / GitHub 都是。

**兩者在同一個側欄並存完全合規**,`sidebar.spec.md` 的決策樹「兩者都有 → SidebarMenu + TreeView 分區」對齊 VS Code 的三模型並存。

## 列上有小按鈕的一串:一串一站 + 方向鍵(2026-09-25 user 拍板「路線乙」)

**user 原話(逐字,附條件同意)**:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」
(待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` B9)。
條件(世界級 + DS 一致)的查證是 **AI 研究**,結論記在同一列:乙 = Adobe 正式版樹 / 清單的預設、W3C 對「滑過才出現的按鈕」的建議、
微軟側欄 Tab 一下離開;**乙不是唯一做法**(GitHub / IBM / Atlassian 的側欄是每項一站),但不違背世界級。

### 規則

| 鍵 | 焦點在項目上 | 焦點在這一項的小按鈕上 |
|---|---|---|
| `↑` `↓` | 上一項 / 下一項;到頭尾停住,不繞回 | 回到上一項 / 下一項(焦點落在項目上)—— **AI 推導**,依 Adobe 方向鍵模式與 Fluent List(見下);**會開選單的小按鈕也一樣**,開選單用 `Enter` / 空白鍵(樹與側欄原本不一致,統一成側欄做法 —— 待辦總帳〇節 X6) |
| `Home` / `End` | 第一項 / 最後一項 | 同左(焦點落在項目上)—— 三處原本不一致,統一成側欄做法(待辦總帳〇節 X4) |
| `→` | 樹裡收著的資料夾 → 先展開(待辦總帳 B9);否則 → 進這一項的第一顆小按鈕(沒有按鈕就不動) | 下一顆小按鈕 |
| `←` | 樹:照樹的規則(展開的先收合、否則回父節點);平面清單:不動 | 上一顆;已在第一顆 → 回項目 |
| `Tab` / `Shift+Tab` | **一下就離開這一串**(往下 / 往上一站) | 同左 —— 一下就離開這一串(焦點先回項目、再由瀏覽器往外走一站;樹的 `Shift+Tab` 原本要兩下,統一成側欄做法 —— 待辦總帳〇節 X7) |
| `Esc` | 不是離開這一串的鍵(查到的每一家都不是) | **本檔不規定**(未拍板;Fluent List 的做法是回項目:「`Esc` focuses the parent list item」)|

- **別項的小按鈕一律不在 Tab 路上**(`tabIndex=-1` 或不渲染);**鍵盤走到的那顆按鈕必須看得見**(滑過才出現的按鈕,焦點進來時要顯示 —— AI 推導,依 Fluent / VS Code 的樹)。
- **從外面 Tab 回來,落在上次停的那一項**;沒停過 → 目前這一頁那一項(有 `aria-current` 時;樹是選中的那一列)或第一項
  (W3C:"The element that had focus the last time the composite contained focus. Or, if the composite has not yet contained the focus, the first element." <https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L270-L277>;
  導覽樹範例 "when tabbing into the tree, focus always lands on the item representing the current page." <https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treeview/examples/treeview-navigation.html#L344-L345>)。
- **一鍵跳出整個側欄(F6 那一類)另談**,不在本條(見下方「還沒做」)。
- **實作只有一份**:按鍵判定 + 落點 + Tab 停靠點 + 真焦點宿主的執行 = `src/lib/roving-list-keyboard.ts`(2026-09-26 由 `SidebarMenu`、`FileUpload` 檔案清單、`TreeView`、`Command` 四份平行實作合一,待辦總帳〇節「按鍵規則合併」);
  各宿主只讀自己的 DOM(誰是項目、項目裡有哪些東西)。判定表 `scripts/tests/test-roving-list-keyboard.mjs`(含合併前 X4 / X6 / X7 不一致的對照組)。
  宿主一律在**捕獲階段**接鍵,所以項目裡的選單鈕自己的 `↓` 搶不到(上表 X6);項目裡的輸入框保留自己的方向鍵與打字,`Tab` 仍一下離開。

### 適用範圍 —— 只有這些

- `SidebarMenu`(每個 `SidebarMenu` 是一串)與側欄捲動區多出來的那一站(改傳 `viewportTabIndex={-1}`,`components/ScrollArea/scroll-area.spec.md`「鍵盤捲動」段的 `viewportTabIndex={-1}` opt-out)。
- `TreeView`(身分改樹狀表格,見下節)與「樹裡別項的隱藏按鈕也在 Tab 路上」這個既有缺陷。
- `FileUpload` 內的 FileItem 清單。
- 待辦總帳 B9 點名的:AgentPanel 對話紀錄的每一列(改名 / 刪除)、PeoplePicker 多選清單裡每個人的頭像(今天各佔一站)。
- **其他元件都不在本條**。把「一串一站 + → 進按鈕」套到別類東西(資料表格的列、分頁、Chip 列、月曆事件…)
  是一個新的設計主張(meta-patterns M8「跨類別外推本身就是新主張」),要重新查證、由 user 拍板,不得以「同一條規則」直接搬過去。
  **工具列**已另外查證、2026-12-19 定案,規則不是本條這張表(工具列只有一層、沒有「項目裡的小按鈕」),見下方「工具列:整條一站 + ← →」。

### 一手依據

- W3C 通則:"the tab sequence should include only one focusable element of a composite UI component."
  (<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L264>)
- W3C grid:整串只佔一站,滑過才出現的按鈕用方向鍵摸到(上方「先講結論」引文,`grid-pattern.html#L157-L158`)。
- Adobe(正式版樹 / 清單的預設就是乙):"By default, TreeView uses arrow key navigation to move focus into rows. Set `keyboardNavigationBehavior="tab"` to have Tab move focus in and out of a row. Use this when rows contain interactive elements such as text fields…"
  (<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/dev/s2-docs/pages/s2/TreeView.mdx#L391-L392>);
  測試:→ 進列內按鈕、↓ 換列、Tab 整串離開(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/GridList.test.js#L1090-L1130>)。
- Fluent List(微軟):"`Right arrow` enters the first focusable element inside the current list item"、"`Tab` goes to the next focusable item after the List"、"`Esc` focuses the parent list item"
  (<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-list/stories/src/List/ListDescription.md#L66-L75>)。
  微軟自己的側欄(Fluent Nav)實測 Tab 一下就離開(官方線上 Storybook「Components/Nav → Split Nav Items」,2026-09-25 實測,未釘版本)。
- **反例(誠實列出)**:IBM Carbon 側欄 "All items can be reached by Tab"(<https://carbondesignsystem.com/components/UI-shell-left-panel/accessibility/>);GitHub、Atlassian 的側欄也是每項一站。乙不是唯一做法。
- **跟 DS 一致**:月曆日期格、分頁、單選組早已是「一站 + 方向鍵」;選單的新規則(下方「彈出框開著時的 Tab 與 Esc」)是同一句話 ——
  **Tab 換到下一區,方向鍵在區裡移動,Esc 往回退一步**(這句話是 AI 的歸納,不是任何一家的原文)。

### `TreeView` 改用樹狀表格(treegrid)身分

- 理由:W3C 只在樹狀表格定義了「列上的按鈕」,一般的「樹」那一頁 Tab 鍵出現 0 次;Adobe 正式版的樹也是這個身分
  (`gridProps.role = 'treegrid'`,<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tree/useTree.ts#L57>)。
- 樹狀表格的 `→`:"If focus is on a collapsed row, expands the row. If focus is on an expanded row or is on a row that does not have child rows, moves focus to the first cell in the row."
  (<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treegrid/treegrid-pattern.html#L66-L69>)——
  也就是**在已展開的資料夾上按 `→`,走進這一列的小按鈕,不再跳到第一個子項**(第一個子項照樣用 `↓` 到得了)。
  這一點已由 TreeView 的 owner 落地:`components/TreeView/tree-view.spec.md` 鍵盤表 `→` 列(原「→ 到第一個子節點」已改)。
- 鐵律照舊(下方「宣告了 composite 角色,就必須真的實作那套鍵盤」):寫上 `treegrid` 就要實作樹狀表格的鍵盤,
  `scripts/gates/static/composite-role-keyboard-invariant.mjs` 把關。讀螢幕軟體會念成「樹狀表格」—— 未用讀屏實測。

## 工具列:整條一站 + ← →(2026-12-19;BL-633)

**user 原話(逐字,附條件同意;BL-633 source[8])**:「「工具列要不要一律整條只停一次 Tab，再用方向鍵切換。」這個確保符合我們一致ds設計與言且不違背世界級的設計就照你建議」。
條件(一致設計語言 + 不違背世界級)的查證是 **AI 研究**,逐條在下方「一手依據」與「跟 DS 一致」。

### 規則

適用:宣告 `role="toolbar"` 的一列操作 —— DS 的 `Toolbar`(`../../src/patterns/action-bar/toolbar.tsx`,預設會收合的工具列)、
`BulkActionBar`(批次操作列)、`Calendar` 的工具列(`../../src/components/Calendar/calendar.tsx`)。**一般並排的按鈕不是工具列**(對話框底部的取消 / 確定、表單送出列),照舊每顆一站。

| 鍵 | 行為 |
|---|---|
| `Tab` / `Shift+Tab` | 進來停一顆(上次停的那一顆;沒停過 → 第一顆走得到的),再按一下就離開整條 |
| `→` / `←` | 下一顆 / 上一顆;到頭尾停住,**不繞回**(同上方「列上有小按鈕的一串」X2;APG 寫「Optionally, focus movement may wrap」—— 可選) |
| `Home` / `End` | 第一顆 / 最後一顆 |
| `↑` `↓`、`Enter`、空白鍵 | 工具列不處理(水平工具列;按鈕自己的 Enter / 空白鍵、選單鈕的 `↓` 照它自己) |
| 修飾鍵組合 | 工具列不處理(留給應用程式的快捷鍵) |

- **控件 = 工具列裡此刻走得到的元素**(沒有原生停用、不在 inert / aria-hidden 裡、畫得出來;被收合藏起的不算)。給了原因的停用(`aria-disabled`)停得到(本檔「一串裡停用、但說明原因的項目」)。
- **至少 3 顆才是工具列**:少於 3 顆(例:批次操作列只有「清除」與一個動作)= `role="group"`、每顆一站、不接方向鍵。
- **工具列裡不放自己用 ← → 的控件**(文字輸入、分頁列、清單…):搜尋框放工具列外面(`action-bar.spec.md` 第七節「搜尋框 / 標題」)。
  真的避不開:照 APG「If unavoidable, include only one such control and make it the last element in the toolbar.」—— **只放一個、放在最後**。
  它整個算工具列的**一顆**控件:`→` / `End` 到得了它;進去以後方向鍵與 `Home` / `End` 歸它;`Tab` / `Shift+Tab` 從它裡面一下離開整條(它此刻就是工具列的停點,工具列其他控件與它裡面其他項都不在 Tab 路上)。
  巢狀組合元件 = 根元素是 `radiogroup` / `toolbar`(Radix ToggleGroup 多選的根元素就是 `role="toolbar"`)/ `tablist` / `listbox` / `menubar` / `grid` / `tree` / `treegrid` / `slider` / `spinbutton`;交給工具列管的單選分段除外(下一條)。
  2026-12-19 第一版寫「另一個組合元件的方向鍵歸它,`Tab` 仍一下離開」,實作卻把它排除在控件外、在它裡面按 `Tab` 會繞回(規格核對實測的鍵盤陷阱,WCAG 2.1.2),已照實改【AI 推導】。
- **單選分段(`SegmentedControl`)放在工具列裡**(例:行事曆的檢視切換):分段的每一項是工具列的控件 —— `←` `→` / `Home` / `End` 照工具列走(分段最後一項按 `→` 到組外下一顆)、
  `↑` `↓` 在同一組裡移、到頭繞回,只移焦點、選取照舊是 `Enter` / 空白鍵;整條仍只有一個 Tab 停點。照 W3C APG 工具列範例裡的 radio group(下方「一手依據」的 APG 工具列範例那一條),
  不是把分段收成下拉鈕 —— 窄寬時換成下拉鈕(`menuFallback`)照舊只看寬度。工具列宿主用 `ToolbarRadiosContext` 告訴分段「此刻是工具列」
  (`../../src/lib/roving-list-keyboard.ts`;分段收到就關掉自己的 roving、外框標 `data-toolbar-radios`);控件不夠、變成 `role="group"` 時分段照它自己的鍵盤
  (`../../src/components/SegmentedControl/segmented-control.spec.md`「Keyboard 行為」)。2026-12-19 第一版寫成「單選分段在工具列裡收成下拉鈕」—— 與 APG 範例不符,
  也會改掉行事曆寬時的分段(D14 乙「寬回來變回分段」),已更正【AI 推導】。
- **實作只有一份**:判定 `resolveToolbarKey`(`../../src/lib/roving-list-keyboard.ts`,與上方「列上有小按鈕的一串」同一個檔、同一個落點與執行器 `pickRovingTabStop` / `applyRovingAction`)、宿主 `useToolbarKeyboard` 與給單選分段的 `ToolbarRadiosContext`(`../../src/lib/toolbar-keyboard.ts`;用到 React 的放這裡,判定檔不 import React —— Dialog 等元件只 import 判定函式,0.1.0-beta.168 起);宿主在捕獲階段接鍵,只處理 DOM 上真的在工具列裡的目標(React 事件會穿過 portal 冒上來,選單裡按的鍵不算)。判定表 `scripts/tests/test-roving-list-keyboard.mjs`「工具列」段(對照組 = 改前每顆一站)。
- **宣告了就要有**:`role="toolbar"` 列入下方「鐵律」的 composite 角色,閘 `composite-role-keyboard-invariant.mjs`;產品端的量測在 BL-722。

### 一手依據

- W3C APG Toolbar(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>):「Tab and Shift + Tab: Move focus into and out of the toolbar.」、
  「Left Arrow: Moves focus to the previous control. Optionally, focus movement may wrap from the first element to the last element.」、
  「Right Arrow: Moves focus to the next control.」、「Home (Optional): Moves focus to first element.」、「End (Optional): Moves focus to last element.」、
  「If the toolbar has previously contained focus, focus is optionally set on the control that last had focus.」、
  「Use toolbar as a grouping element only if the group contains 3 or more controls.」、
  「Avoid including controls whose operation requires the pair of arrow keys used for toolbar navigation.」
  「If unavoidable, include only one such control and make it the last element in the toolbar.」
  「For example, in a horizontal toolbar, a textbox could be included as the last element.」
- W3C APG 工具列範例(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/>)裡有一組 radio group(文字對齊):
  「because Left Arrow and Right Arrow are needed by the parent toolbar, they are not captured by the radio group.」;radio group 的 Down Arrow
  「Moves focus to the next radio button.」「If the last radio button has focus, focus moves to the first radio button.」;範例程式每一個對齊鈕都是工具列的一項、
  ← → 一律 `setFocusToNext` / `setFocusToPrevious`,↑ ↓ 只在對齊鈕上處理(<https://github.com/w3c/aria-practices/blob/main/content/patterns/toolbar/examples/js/FormatToolbarItem.js>,2026-12-19 讀 main,未釘 commit)。
- 微軟 Fluent UI Toolbar:`role: 'toolbar'` + `useArrowNavigationGroup({ circular: true, axis: 'both' })`
  (<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-toolbar/library/src/components/Toolbar/useToolbar.ts>,2026-12-19 讀 master,未釘 commit)—— 一站 + 方向鍵;它預設繞回(APG 的可選項)。
- Radix Toolbar(<https://www.radix-ui.com/primitives/docs/components/toolbar>)「Keyboard Interactions」表逐列(2026-12-19 讀):
  - `Tab`:「Moves focus to the first item in the group.」
  - `Space`:「Activates/deactivates the item.」
  - `Enter`:「Activates/deactivates the item.」
  - `ArrowDown`:「Moves focus to the next item depending on `orientation`.」
  - `ArrowRight`:「Moves focus to the next item depending on `orientation`.」
  - `ArrowUp`:「Moves focus to the previous item depending on `orientation`.」
  - `ArrowLeft`:「Moves focus to the previous item depending on `orientation`.」
  - `Home`:「Moves focus to the first item.」
  - `End`:「Moves focus to the last item.」
  - 「Accessibility」段:「Uses roving tabindex to manage focus movement among items.」
  - Root 的 `loop`:頁面只列型別 `boolean`、預設 `true`,沒有說明文字(同樣是可選的繞回)。
  - 工具列裡的切換鈕組(原始碼 <https://github.com/radix-ui/primitives/blob/main/packages/react/toolbar/src/toolbar.tsx>,2026-12-19 讀 main,未釘 commit):`ToolbarToggleGroup` 寫 `rovingFocus={false}`,`ToolbarToggleItem` 寫 `<ToolbarButton asChild {...scope}>` —— 組裡每一項都是工具列的 roving 項(同 APG 範例的 radio group)。
- VS Code(本檔開頭已引,`accessibility.md#L129`):「To avoid having too many tab stops, workbench toolbars and tab lists each have only one. Once a toolbar or a tab list has focus, you can use the arrow keys to navigate within them.」
- **反例 / 差異(誠實列出)**:Fluent 與 Radix 預設繞回,DS 不繞回 —— APG 把繞回列為可選,不繞回不違背;選不繞回是為了跟 DS 已經有的一站 + 方向鍵(上方表 X2、月曆日期格、分頁)一致【AI 推導】。

### 跟 DS 一致

- 「一站 + 方向鍵」DS 早已用在月曆日期格、分頁、單選組、側欄 / 樹 / 檔案清單(上方);本節是同一句話落在工具列:**Tab 換到下一區,方向鍵在區裡移動**。
- 落點(上次停的 → 第一個)、頭尾不繞回、停用但給原因停得到,全部沿用本檔既有條文,沒有新訂。

## 彈出框開著時的 Tab 與 Esc(2026-09-25 user 拍板;跨元件單一住所)

`focus-canonical.md` 只管焦點框怎麼畫;**彈出框開著時按 `Tab` / `Esc` 做什麼、關了之後焦點去哪,住在這一節**,其他文件只放指標。欄位類浮層**打開時**焦點落在哪、開著點欄位關不關,不在這一節:住 `../../src/components/Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」。

**user 原話(逐字,附條件同意)**:選單 Tab:「你確定這個符合我們一致的設計語言且不違背世界級的設計就這樣做」;
子選單 Esc:「你確定這符合我們一致的設計語言且不違背世界級的設計就這樣做」;
追問:「看最後是怎樣定義，選單類應該要一致吧？這樣才符合世界級的設計？」
(待辦總帳 B10 / B11)。條件的查證是 AI 研究;單選下拉一併收起是 AI 為了滿足「選單類要一致」這個條件而做的延伸,已在回覆明寫,**user 可在預覽否決**(待辦總帳 B11)。

### 彈出框開著時按 `Tab`

先分兩類 —— W3C 就是這樣分的:彈出來的是**一串選項**,`Tab` 收起並離開;彈出來的是**一個有好幾個東西要填、要按的小面板**,`Tab` 在裡面輪流。

| 類 | 本 DS 的例子 | 開著按 `Tab` / `Shift+Tab` | 一手依據 |
|---|---|---|---|
| **選單** | `DropdownMenu`(含子選單,以及用它的帳號選單、麵包屑、分頁溢出、Chip 溢出、表格欄位選單、檔案檢視器縮放、右鍵選單 `ContextMenu` —— 含 AI 浮鈕的右鍵選單)| **收起全部層**,焦點從**觸發鈕**往下 / 往上走一站 | W3C:"When focus is on a `menuitem` in a `menu` or `menubar`, move focus out of the `menu` or `menubar`, and close all menus and submenus."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/menubar/menu-and-menubar-pattern.html#L82>);Fluent 測試 "should be able to tab to next element after the root trigger"(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-menu/library/src/components/Menu/Menu.cy.tsx#L579>);Primer "When Tab or Shift+Tab is pressed, the menu should close and the focus should naturally move to the next item"(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/hooks/useMenuKeyboardNavigation.ts#L29-L30>)|
| **不能打字搜尋的單選下拉** | `Select`(不可搜尋)、`SelectMenu` 單選 | **選定反白的那一項**、收起、從觸發欄位往下 / 往上走 | W3C 單選下拉範例:"Tab: Sets the value to the content of the focused option in the listbox. / Closes the listbox. / Performs the default action, moving focus to the next focusable element."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-select-only.html#L188-L199>);Fluent:`case 'Tab': !multiselect && activeOption && selectOption(e, activeOption);`(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-combobox/library/src/utils/useTriggerSlot.ts#L198-L200>)|
| **可打字搜尋的單選下拉** | `Select`(可搜尋)、`PeoplePicker` 單選 | **選定反白的那一項**、收起、往下走(`components/Select/select.spec.md`「A11y 預設」) | W3C 可打字下拉範例 `case 'Tab': this.close(true); … this.setValue(this.option.textContent)`(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/js/combobox-autocomplete.js#L388-L395>)|
| **面板** | 多選下拉(搜尋框在浮層內,預設)、`DatePicker`、`TimePicker`、`DataTable` 的篩選 / 欄位 / 排序面板、AgentPanel 對話紀錄浮層 | **在面板裡輪流**(維持現狀);離開面板靠 `Esc` 或點外面。多選下拉的搜尋框在欄位內(`searchIn='trigger'`)時不屬這一列:Tab 照頁面順序走、浮層收起,見 `components/Combobox/combobox.spec.md`「A11y 預設」 | W3C:"Like non-modal dialogs, modal dialogs contain their tab sequence."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L28-L31>);W3C 選日期範例就是對話框、Tab 在裡面輪流(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/examples/datepicker-dialog.html#L244-L252>)|

- **下一站一律從觸發點算**:彈出內容掛在頁面最末端(Portal),從選單項往下走會掉到頁尾。實作只有一份:`src/lib/focus-after-trigger.ts`(`DropdownMenu` 與 `SelectMenu` 共用;2026-09-26 兩份合一,待辦總帳〇節「按鍵規則合併」)。
  觸發點在對話框 / 面板裡時,照那個框的規則在框內繞圈;頁面上已經沒有下一站時,焦點留在觸發點。
- **多選下拉**行為不變,觸發欄位的彈出型別宣告已照實際(面板型 = `aria-haspopup="dialog"`,`searchIn='trigger'` = `listbox`;待辦總帳 B11,見 `components/Combobox/combobox.spec.md` 與 `components/SelectMenu/select-menu.spec.md`「A11y 預設」)。
- **世界級在這題不一致,誠實列出**:「按了不動 / 焦點鎖在選單裡」那一派有 Radix(本 DS 底層,"menus should not be navigated using tab key so we prevent it",<https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L570-L572>)、
  Adobe React Aria(測試 "contains focus within the menu",<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/Menu.test.tsx#L1842-L1877>)、
  VS Code("// Stop tab navigation of menus",<https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/base/browser/ui/menu/menu.ts#L132-L139>)。
  本 DS 選 W3C 這一派,因為它跟本檔「Tab 換區、方向鍵在區裡走」同一句話(AI 推導)。

### 不能打字的選項清單:`Enter` 與空白鍵都是選這一項(2026-09-26 user 同意)

**不能打字的選項清單,`Enter` 與空白鍵都是選這一項** —— 選定反白的那一項、收起、焦點回觸發欄位;兩個鍵同一個結果。

- 多選、不能打字的清單(`Combobox` / `PeoplePicker` 關掉搜尋):兩個鍵一樣是勾選或取消反白的那一項,但清單**留著不收**(user 2026-12-22「06-011看怎樣符合我們一致的ds設計語言且不違背世界級的設計就照你建議」;規則住 `packages/design-system/src/components/SelectMenu/select-menu.spec.md`「A11y 預設」)。
- 選完就收起,適用:上表「不能打字搜尋的單選下拉」那一類(`Select` 不可搜尋、`SelectMenu` 單選)—— 清單裡沒有可以打字的地方,空白鍵沒有別的用途。
- 不適用:可打字搜尋的下拉(`Select` 可搜尋、`PeoplePicker`、`Combobox`)—— 空白鍵是打進搜尋框的一個字,選用 `Enter`。
- 一手依據:W3C 單選下拉範例清單按鍵表的 `Space` 列:"Sets the value to the content of the focused option in the listbox. / Closes the listbox. / Sets visual focus on the combobox."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-select-only.html#L177-L186>,與同表 `Enter` 列 `#L167-L176` 三句逐字相同);
  Fluent:`code === keys.Enter || (!multiselect && code === keys.Space)` → `'CloseSelect'`(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-combobox/library/src/utils/dropdownKeyActions.ts#L55-L57>);
  可打字的那一類:W3C 可打字下拉範例的清單按鍵表沒有 `Space` 列,"Printable Characters: … Types the character in the textbox."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/examples/combobox-autocomplete-list.html#L295-L300>)。
- 來源:這句是 AI 的白話(待辦總帳 L7 第 2 條);user 2026-09-26 同意清單回覆逐字「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。
  各元件的按鍵表(`SelectMenu` / `Select` spec「A11y 預設」)只寫指標回到本節。同一條 L7 的另一句「滑鼠點到哪一格,鍵盤位置就跟到哪一格」**不在本條**:它只管表格的試算表模式(點任何格,格游標都跟過去,含唯讀格、開關格與連結格的空白),住 `components/DataTable/data-table.spec.md`「試算表模式」;2026-09-26 AI 建議、user 在「其餘建議」未另提(AI 判讀),同日 user 對寫入清單選「同意，寫入」。

### `Esc` 一次只關最內層(全 DS 規則)

**一次 `Esc` 只關焦點所在的那一個暫時性浮層**:子選單 → 只關這一層、焦點回上一層打開它的那一項(與 `←` 同效果);
浮層疊浮層(檢視器裡的選單、篩選面板裡的下拉、對話框上的確認框)→ 一層一層關。**每按一次少一層。**
`Esc` 不是用來離開常駐區塊(側欄、樹、清單)的鍵。

- W3C:"Escape: Close the menu that contains focus and return focus to the element or context, e.g., menu button or parent `menuitem`, from which the menu was opened."
  (<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/menubar/menu-and-menubar-pattern.html#L153>)
- 同派(有一手的 9 家裡 8 家):Adobe(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/menu/useSubmenuTrigger.ts#L161-L171>)、
  Fluent(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-menu/library/src/components/Menu/Menu.cy.tsx#L952-L964>)、
  Primer "closes top menu on escape or left arrow key press"(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/ActionMenu/ActionMenu.test.tsx#L626-L649>)、
  VS Code(<https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/base/browser/ui/menu/menu.ts#L953-L957>)、
  Windows 桌面選單(<https://github.com/microsoft/microsoft-ui-xaml/blob/258a2e9b0852b69c98162e6daf9906ec8fe5161a/dxaml/xcp/dxaml/lib/MenuFlyoutPresenter_Partial.cpp#L232-L235>)、
  Chrome(<https://github.com/chromium/chromium/blob/c53fe9e04b2856967d1f2f716b99b0911251e521/ui/views/controls/menu/menu_controller.cc#L2155-L2167>)、
  Firefox "Pressing Escape hides one level of menus only."(<https://github.com/mozilla-firefox/firefox/blob/0a5c5bffebd796cedba281419efd2f8f3cc7c85d/layout/xul/nsXULPopupManager.cpp#L2642-L2648>)。
  唯一例外 Radix(子選單 Esc 關整棵,<https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L1262-L1266>),`DropdownMenu` 已改寫。Mac 與舊式 Windows 程式找不到官方文字。
- DS 內部早已這樣寫:`components/Dialog/dialog.spec.md`(確認框「Esc 只關最上層」)、`components/Sheet/sheet.spec.md`(「關閉由上而下逐層」)、
  `components/AgentPanel/agent-panel.spec.md`(「只關焦點所在那一區裡最內層」;2026-10-14 起**浮層形態的 AI agent 本身算一層** —— 裡面沒有更內層時 Esc 關閉它,並排形態不算、永不被 Esc 關,`components/AppShell/app-shell.spec.md`「版面規則」§10;2026-11-15 起**面板裡的決策卡也算一層** —— 焦點在卡裡時 Esc = 取消決策卡,先於關面板,`components/AgentPanel/agent-decision-card.spec.md`「關閉」條);機制是 Radix DismissableLayer 只有最上層收 Esc;新的一層剛掛上、下面還沒重繪的空檔,由 `lib/overlay-escape.ts` 把這一下交給新的那一層(`DropdownMenu` 由 `dropdown-menu-keyboard.ts` 自己交)(AgentPanel 不進那個疊,走 `lib/overlay-escape.ts` `useEscapeRegion`)。

### 關了之後焦點去哪

| 怎麼關的 | 焦點 |
|---|---|
| `Esc` | 回打開它的那一個(按鈕;子選單 → 上一層那一項) |
| 選了一項(一般動作) | 回打開它的那一個 |
| 點外面 | **留在點的地方**,不搶回來 |
| `Tab` / `Shift+Tab` | 打開它的那一個的下一站 / 上一站 |

**什麼時候還:關閉的那一刻,不等收起動畫**(2026-10-21,r1b fields N1):浮層有收起動畫時,焦點照上表還、但在內容一變成關閉就還,淡出中的內容 `inert`,卸載時不再搬第二次(使用者在淡出期間已經把焦點帶走就不搶回)。修前等動畫播完才還,Esc 後馬上按 Tab 會被吃掉。React Aria 的兩個相關做法:收起動畫期間「focus is allowed to move outside」(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/Overlay.tsx#L38-L41>),卸載還焦點「Only restore focus if we've lost focus to the body」(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L950-L952>)。實作 `packages/design-system/src/lib/overlay-focus-return.ts` `useExitStartFocusReturn`(PopoverContent;DropdownMenuContent 與包著它的 ContextMenuContent 2026-12-11 起,BL-415 —— 修前選單等收起動畫播完才還,Esc 後立刻按 Enter 會執行剛關掉的選單裡反白的那一項;閘 `scripts/gates/browser/context-menu-invariant.mjs` OX)。
**開啟者跟著被移除的那一項走了**(列上 ⋯ 選單的「刪除」、確認框的「刪除」;2026-11-29,待辦 BL-064):不還給已不在文件裡的開啟者,改交給「鍵盤移除接力」第 6 條在移除那一刻算好的落點(下一列同一顆 → 上一列 → 退路 `fallback` / 清單容器);那一項沒有被移除就照上表。
**從疊在上面的確認框關掉整個外層**(2026-12-11,待辦 BL-430):確認框擋掉自己的還焦點(`onCloseAutoFocus` 先 `preventDefault()`)再把外層對話框 / 側板關掉 → 焦點回**外層的開啟者**,同直接按外層 × 關;外層收起那一刻焦點還困在正在收起、已 `inert` 的確認框裡,不算「已被別的東西接走」(`packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener` (a″);細節 `packages/design-system/src/components/Dialog/dialog.spec.md`「Focus return」;閘 F-confirm-close-parent)。**浮層裡的選單選了一項、浮層跟著一起關**(2026-12-22;例:月曆事件詳情標題列「⋯」→「刪除」)同一條:焦點困在正在收起的選單裡,由外面那一層照上表還(閘 F-menu-delete-parent)。
`Esc` 那一列是 W3C 原文(上引 `#L153`);其餘三列是 **AI 研究的歸納**(待辦總帳 A1 列的研究結論;非 modal 選單點外面不搶焦點 = Radix `hasInteractedOutsideRef` 的既有行為)。
既有偏差與修法:AI 浮鈕的右鍵選單原本關閉時一律把焦點搶回浮鈕(點外面也搶),改成只有 `Esc` / 選了項目才回(`AgentPanel/agent-panel-fab.tsx`,待辦總帳 B11)。Dialog / Sheet / FileViewer 原本沒照上方「什麼時候還」:modal 收起期間 hideOthers(aria-hidden)仍掛著,不能直接提早還 —— Esc 後在收起動畫期間按 Tab 被吃掉,焦點等動畫播完才回觸發點(2026-10-21 三者實測;待辦總帳 R1b-FN1b)。已修:`packages/design-system/src/lib/overlay-focus-return.ts` `useExitStartFocusReturn` 加 `modal` 選項 —— 收起那一刻撤掉「這次開啟才加上」的 aria-hidden(開啟前就有的不碰)、先讓淡出中的內容 `inert` 再把焦點還給觸發點;DialogContent / SheetContent 在 Radix modal 時接上(OV-esc-tab),FileViewer 走同一條 modal 路徑(DA-esc-tab);閘 = `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 N-esc-tab-modal(Dialog / Sheet / FileViewer 各一格,突變 `fileviewer-exit-start-off` 等)。
實作:Radix 有自己的觸發點時由 Radix 還;沒有觸發點(快捷鍵 / 普通按鈕 / 錨點 / 受控開啟)的浮層一律交給 `packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener`(全 DS 一支,2026-09-30 由五份收成;modal 按遮罩收起也還、非 modal 點外面不搶,指標收起不畫鍵盤框)。
**2026-10-01 起 `DialogContent` / `SheetContent` 預設就做這件事**(待辦總帳 OE29;同檔 `useTriggerlessFocusReturn`):內容掛上時記下開啟者,關閉時找不到 Radix 觸發點(`aria-controls` 指向這個 content 的元素)就還給它;開啟者住在一個會跟著關掉的選單 / 浮層裡(列上的 ⋯ 選單項開了對話框)→ 改記那個選單的觸發鈕(`persistentOpenerOf`,沿 `aria-labelledby` / `aria-controls` 往上找到頁面上常駐的那一顆)。W3C dialog:"When a dialog closes, focus returns to the element that invoked the dialog unless either: The invoking element no longer exists. Then, focus is set on another element that provides logical work flow."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L96-L101>);React Aria FocusScope 還焦點時同樣對「已不在 DOM 的節點」找替代(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L1060-L1071>)。consumer 要送去別處就在 `onCloseAutoFocus` 先 `preventDefault()` 再自己 focus;修前 consumer 自己的受控對話框一律掉到 body(實測 Dialog 並存夾具、AgentPanel 刪除確認框、DropdownMenu 項目開的對話框)。同一條「沒有觸發點可還」也發生在**可打字的 DatePicker**:它的 Radix 觸發點是不可聚焦的外層 div(焦點站是內層輸入框),鍵盤 `↓` 開日曆再按 `Esc` 收起,焦點掉到 body —— 2026-10-01 起由同一支 `returnFocusToOpener` 還給輸入框(`DatePicker/date-picker.tsx`,AI 推導,同 Range 的既有做法)。

### 焦點所在的控件自己那一層也算一層(2026-10-01;AI 推導,待辦總帳 N68)

上一節的「最內層」**包含焦點所在控件自己的暫時狀態**。控件還有東西可撤銷時,這一下 `Esc` 由控件撤銷,浮層不關;控件乾淨後,下一下才輪到浮層。反過來,控件自己的彈出層(清單 / 日曆)開著時,彈出層才是最內層:這一下只關彈出層,控件**不得**同時回復。清單與指令面板裡的搜尋框不算一層(APG combobox:`Escape` 關 popup)。每按一次只少一層。

| 控件還有什麼可撤銷 | 第一下 `Esc` | 宣告處(`data-escape-layer`) |
|---|---|---|
| 欄位值 ≠ 回復目標(接 `useFormValidation` 的欄位) | 回復欄位(規則 4),浮層不關 | `Field/use-form-validation.ts` getInputProps,改過才掛 |
| 就地編輯中(InlineEdit / DataTable 格編輯器) | 取消編輯 | `Field/field-edit-keys.ts` editSettleKeyProps |
| InlineEdit 自訂編輯控件編輯中(`renderEdit` = Select / DatePicker / Combobox …;2026-11-25,AI 推導) | 取消編輯、焦點回檢視鈕;控件自己的彈出層開著時那一下只關彈出層、草稿不動,控件自己宣告的更內層(可打字 DatePicker 的草稿)先給它 | `InlineEdit/inline-edit.tsx` 編輯容器(只在自訂 `renderEdit` 時;預設控件由上一列的 helper 宣告)。控件不接 `autoFocus`(例:Select 沒有這個參數)時,進編輯由 InlineEdit 把焦點交給容器裡第一個可 Tab 到的元素 —— 焦點不在容器裡,這一層收不到 |
| LinkInput 正在編輯、或有打了還沒存的字 | 取消編輯 / 丟棄草稿,焦點給鉛筆 | `LinkInput/link-input.tsx`(經 `Field/field-edit-keys.ts`;同一個 `<input>` 上比 consumer 自己接的 `onKeyDown` 更內層:先收它,consumer 的 Esc 下一下才輪到。LinkInput 不是 `getInputProps` 的支援對象,連結狀態下表單的回復到不了 —— 待辦總帳 N85) |
| DatePicker 可打字欄位的草稿 ≠ 顯示值(或格式錯) | 還原草稿 | `DatePicker/date-picker.tsx` 可打字輸入框(日曆開著時日曆才是最內層:只關日曆、草稿不動) |
| DataTable 有格游標 / 列選取 | 清游標 / 清選取(焦點留在表格上) | `DataTable/data-table.tsx` 表格根,`self`(焦點就在根上才算) |
| DataTable 試算表模式格內模式(焦點在連結格 / 開關格的連結、鉛筆或勾選框,2026-10-13,待辦總帳 Q3c) | 回格導覽、格游標停在原格,浮層不關 | `DataTable/data-table.tsx` 每個 url / boolean 格(`subtree`;`spreadsheetMode` 且非編輯中) |
| Calendar 月檢視格內模式(焦點在事件方塊,含跨日長條的每一段;或在「+N」—— 2026-11-26 起「+N」是格內 widget,排在這一天的事件之後) | 出格,回**進格那一天**的日期停靠點(從長條的第 X 天進格就回第 X 天,不是長條 DOM 所在的起點那一天;2026-11-25,【AI 推導】,規則在 `Calendar/calendar.spec.md`「A11y 預設」格內那段) | `Calendar/calendar-event-piece.tsx` 每個事件方塊(出格那一天:`Calendar/calendar-month-keyboard.ts`);`Calendar/calendar-more-list.tsx`「+N」 |
| Calendar「+N」清單浮層開著(焦點在清單裡) | 只關清單、焦點回「+N」;格內模式不動(焦點在浮層裡,不是格內那一層 —— 清單的列不宣告 `data-escape-layer`,否則這一下會被當成控件的一層而關不掉清單)。「+N」已不在(清單開著時格子變高、那一格放得下了)→ 焦點回這一天的日期停靠點(2026-11-26,【AI 推導】,`Calendar/calendar.spec.md`「「+N」清單浮層」鍵盤與焦點) | `Calendar/calendar-more-list.tsx`(Radix 這一層;焦點歸還 `onCloseAutoFocus`) |
| Calendar 事件詳情浮層開著(`eventDetail`;從格內事件或從「+N」清單那一列開) | 一次少一層(2026-11-26,`Calendar/calendar.spec.md`「事件詳情浮層」Esc):欄位自己的日曆 / 時間浮層開著 → 只關它、草稿不動;欄位在編輯中 → 取消編輯、焦點回那一欄(InlineEdit 的一層);都沒有 → 關詳情、焦點回打開它的那一列 / 那一段(它不在了 → 事件新位置的方塊,再不在 → 原日期的停靠點);從清單開的,下一下才關清單、焦點回「+N」 | `Calendar/calendar-event-detail.tsx`(Radix 這一層);`Calendar/calendar-detail-state.ts` 焦點歸還(`lib/overlay-focus-return.ts` `returnFocusToOpener`) |
| **拖曳中**(dnd-kit 鍵盤 Space 提起、或指標拖曳中) | 只取消拖曳(dnd-kit 自己做),浮層與容器自己的 `Esc` 都不動 | `lib/drag-announcements.ts` useDragAccessibility.escapeLayer(排序面板 / 欄位面板 / DataTable / TreeView 四個 DndContext;`drag-canonical.md` invariant 8) |

- 不算一層(浮層關著時按 `Esc` 直接關外層):NumberInput(`Esc` 只是把顯示收回已提交的數值,沒有可回復的「原值」)、清單與指令面板的搜尋框、Select / Combobox / DatePicker / TimePicker 的觸發欄位本身(它們的彈出層是 Radix 的一層,開著時由 Radix 關;欄位只問 `isEscapeForControl` 不重複動作)。它們當 InlineEdit 的自訂編輯控件時,那一層是 InlineEdit 的編輯中(上表「InlineEdit 自訂編輯控件」列),不是欄位本身。
- **沒有表單引擎的 `<Input>` 沒有「原值」可回復,`Esc` 直接關浮層**(AI 推導):DS 自己的對話框 / 側板表單範例 —— Dialog「表單」、Sheet「建立新專案」「編輯成員詳情」、AgentPanel 網址註冊表的任務對話框、改名對話框 —— 2026-10-01 一律改接 `useFormValidation`,預覽看到的就是本節的行為;**刻意維持純輸入框的**:結構示範(Dialog「標題列含分頁」「長內容」、Dialog anatomy 的 Inspector / HeightBehavior、Dialog / Sheet 的 principles「使用指引」)與 `test-only` 夾具(Dialog 並存夾具、FileViewer 並存契約、Sheet「開啟狀態」截圖夾具)—— 它們示範的是版面不是表單,改接會把示範的主題換掉;在這些範例裡打了字再按 `Esc`,第一下就連字一起關掉(2026-10-07 依獨立驗證的全掃補齊清單)。
- **機制**(全 DS 只有一個判定點,`packages/design-system/src/lib/overlay-escape.ts`):浮層的 `onEscapeKeyDown` 經 `withOverlayEscape` —— 看見焦點所在控件在**這一層裡面**宣告了 `data-escape-layer` 就 `preventDefault`(Radix 只看 defaultPrevented)並記「已交給控件」,不轉呼叫 consumer;控件的 `Esc` handler 在**要動作的那條路上**問 `isEscapeForControl`(沒人動過、或守門留給它的 → 動作,同時記下「已認領」;Radix 已用掉 → 不動;只想看、自己不動作的用 `isEscapeTakenElsewhere`);拖曳用 `claimEscape` 獨占。**宣告 ≠ 處理**(2026-10-07,AI 推導):標記只是預告,守門留住的這一下派送完若沒有控件認領(consumer 蓋掉 `getInputProps` 的 `onKeyDown` 沒轉呼叫、DataTable 游標的欄被隱藏而 handler 提早 return),守門把同一個 `Esc` 重新派一次、照常關這一層 —— 宣告與處理分開時不得變成鍵盤陷阱(WCAG 2.1.2;修前這兩種寫法按五下 Esc 都關不掉對話框)。為什麼判定必須在浮層那一側:Radix 在 document **捕獲**階段收 `Esc`(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/use-escape-keydown/src/use-escape-keydown.tsx#L19>),永遠早於控件的 React handler;DismissableLayer 呼叫 `onEscapeKeyDown` 後沒被 `preventDefault` 就關(<https://github.com/radix-ui/primitives/blob/d8b1ffadc6fe0bd2486816751953dfadf14b3357/packages/react/dismissable-layer/src/dismissable-layer.tsx#L102-L109>)。AgentPanel 的分區判定(焦點在面板內、面板內沒有浮層 → 什麼都不關)同一個模組(`useEscapeRegion`),不留第二支。
- **世界級**(同一條規則、各家機制不同):W3C APG dialog "Escape: Closes the dialog."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L73>)、grid "Escape: restores grid navigation. If content was being edited, it may also undo edits."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L341-L344>)、combobox "Escape: Dismisses the popup if it is visible. Optionally, if the popup is hidden before Escape is pressed, clears the combobox."(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/combobox/combobox-pattern.html#L133-L136>);React Aria SearchField 空的才放行 `Esc` 給外層 Dialog(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/searchfield/useSearchField.ts#L80-L89>)、ComboBox 有可回復內容時 `state.revert()` 並停止傳播(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/combobox/useComboBox.ts#L236-L243>);MUI Autocomplete 浮層開著時只關浮層並 `stopPropagation`("Avoid the Modal to handle the event.")、關著時才清值(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/useAutocomplete/useAutocomplete.js#L1072-L1089>);Primer 把多個 `Esc` 處理者串成由內而外的鏈,任一個 `preventDefault` 就停(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/hooks/useOnEscapePress.ts#L7-L15>)。
- 修前(2026-10-01 前):表單放在對話框裡按 `Esc` 連對話框一起關,規則 4 等於沒有(WM 16 支表單 13 支在對話框 / 側板);可搜尋的 Select、可打字的 DatePicker 浮層開著按 `Esc`,Radix 關了浮層、同一下冒泡到欄位又回復了值;排序面板裡鍵盤搬條件時按 `Esc`,拖曳取消的同一下面板也關了。閘:`scripts/gates/browser/form-validation-contract-invariant.mjs`(R4-dialog / R4-one-layer)與 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs`(每個宣告的控件放進 Dialog,必須在剛好「層數 + 1」下關閉、焦點不落 body;拖曳列;InlineEdit 自訂編輯控件 = E-inline-edit-custom / F-inline-edit-enter-focus / E-inline-edit-custom-date(可打字 DatePicker:編輯容器「就近的那一層才收」「Radix 已用掉的不取消」各守一段),2026-11-25)。

## 按了之後自己變停用:焦點留在原處(2026-10-01;AI 推導,待辦總帳 N69)

**規則**:按鈕因為自己的動作而變成停用(分頁到頭、縮放到極限、輪播到端點、加條件到上限、新對話、送出後輸入盒變空、送出中、更新表單存檔後),**焦點留在那顆按鈕上,不掉到 `<body>`**。做法在 Button 根層(`components/Button/button.tsx`),判定與擋觸發全 DS 一處 = `lib/focusable-disabled.ts`(2026-12-01 自 Button 抽出;不是 Button 的原生按鈕也消費它:Field 標籤行的 `FieldLabelAction`,「重設」按了值回預設、自己停用):
- **忙碌(`loading`)一律**、以及 **`disabled` 在握有焦點的那一刻變 true** → 不轉成原生 `disabled`,改 `aria-disabled="true"` + `data-disabled-focusable`,擋掉觸發(click 先 `preventDefault` + `stopPropagation`、不呼叫 consumer;Enter / 空白合成的 click 與表單隱含送出派來的 click 同一條),焦點離開後才回原生 disabled(之後 Shift+Tab 回不來,照 APG 慣例 1 離開 Tab 序);沒有焦點時被停用的按鈕維持原生 disabled,Tab 序與過去完全相同。忙碌鈕可以 Tab 走到。
- **長相與原生停用完全相同**(灰底、禁止符號游標,滑過 / 按住也一樣):`styles/base.css` 把 Tailwind 的 `disabled:` 變體擴成「原生 `:disabled` **或** `[data-disabled-focusable]`」,Button 既有那一整組 `disabled:*` class 一個字不改就套得到;`aria-disabled:` 那套「保留原本的填色 + 不透明度 + 滑過 / 按住釘在原本的填色」是 Tooltip 用的「看得見但不能按」長相(button.spec.md「狀態疊加」表),不是忙碌 —— 可聚焦的停用時 Button 在 class 層把 `aria-disabled:` 開頭的整組拿掉(`button.tsx` `withoutAriaDisabledLook`)。兩組選擇器權重相同(`.x[aria-disabled=true]:hover` 與 `.y:is(:disabled,[data-disabled-focusable]):hover` 都是 (0,3,0)),不能靠 CSS 先後決勝(2026-10-07 前只拿掉不透明度,忙碌鈕與存檔後的送出鈕一滑過就變互動色藍底配 25% 黑字;獨立驗證抓到)。Dialog / Sheet / Popover 開啟時的自動聚焦選擇器排除 `[aria-disabled="true"]`,不會落在忙碌鈕上。
- **根因**:WHATWG「focus fixup rule」—— 握有焦點的元素被原生停用時,焦點被重設到 viewport,也就是 `<body>`:"if the focused area of doc is not a focusable area, then run the focusing steps for doc's viewport … It might also happen to an input element when the element gets disabled."(<https://github.com/whatwg/html/blob/92f248013013096b5a780afffd8377fb9a6eba87/source#L123634-L123645>)。隱含送出的規格:預設按鈕 "has activation behavior and is not disabled" 時 "fire a click event at that default button"(<https://github.com/whatwg/html/blob/92f248013013096b5a780afffd8377fb9a6eba87/source#L64546-L64552>)—— 所以 click 的 `preventDefault` 就是擋送出的地方;不採 React Aria 把 `type` 換成 `button` 的做法(依 HTML,表單沒有送出鈕且只有一個會擋隱含送出的欄位時,表單會由自己送出)。
- **世界級**:忙碌中保留焦點 —— React Aria `isPending` "disables press and hover events while retaining focusability, and announces the pending state to screen readers."(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/src/Button.tsx#L89-L93>)、Primer `aria-disabled={loading}` + `onClick={loading ? undefined : onClick}`(<https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/Button/ButtonBase.tsx#L93-L127>)、Ant `if (innerLoading || mergedDisabled) { e.preventDefault(); return; }` 且 `disabled={mergedDisabled}` 不含 loading(<https://github.com/ant-design/ant-design/blob/bde03c864b2e9feb7f86f86d8a4b4451f8aefa6a/components/button/Button.tsx#L293-L299>、`#L474`);GOV.UK "Disabled buttons have poor contrast and can confuse some users, so avoid them if possible."(<https://github.com/alphagov/govuk-design-system/blob/a7d829571ad3b8b66c615cc321f4eb45ac6f9ce2/src/components/button/index.md#L88-L90>)。可聚焦的停用 —— APG "there are some contexts where it is useful for an element to convey a disabled state while remaining focusable … This can be accomplished by applying the state aria-disabled=\"true\""(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L394-L396>;慣例 1 `#L414-L416`、慣例 2 `#L434`)、Material Web soft-disabled "disabled but still focusable"(<https://github.com/material-components/material-web/blob/a6b2d2640b336e5d9fc73133a317e9173827ba95/button/internal/button.ts#L39-L48>)、Fluent `disabledFocusable` "important to keep a consistent tab order for screen reader and keyboard users"(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-button/library/src/components/Button/Button.types.ts#L34-L41>)、Ariakit `accessibleWhenDisabled`(<https://github.com/ariakit/ariakit/blob/c87988effdff42edf4934ded906aa32ee3c04b66/packages/ariakit-react-components/src/focusable/focusable.tsx#L607-L627>)。**反例誠實列出**:MUI `disabled={disabled || loading}`(<https://github.com/mui/material-ui/blob/809a7717b4c050ba3f69b75300689f07c050a16e/packages/mui-material/src/Button/Button.js#L595>)= DS 修前的寫法。「只在握著焦點時才改用可聚焦停用」這個收窄是 AI 對 APG 兩條慣例與 HTML 根因的綜合,不是任何一家的原文。
- **跟 DS 一致**:`combobox.spec.md` / `select.spec.md` / `date-picker.spec.md` / `file-upload.spec.md` / `tree-view.spec.md` / `dialog.spec.md` 各自都寫「焦點不可因 DOM unmount 掉到 `body`」;本節是同一條規則在「按鈕自己變停用」這個形狀上的落地。`pagination.spec.md` 原寫「接受 focus 掉落(對齊 Ant / MUI)」,查無 user 原話、與全 DS 相反,2026-10-01 改寫成指向本節。輪播到底的箭頭:滑鼠按的照舊立刻收起,鍵盤按的留著讓焦點框看得見(`carousel.tsx`)。
- **更新表單**另有一半在 `form-validation.spec.md`「Submit Button 狀態」:送出成功後剛送出的值成為新的比對基準,送出鈕因 pristine 停用、焦點留著(本節),`Escape` 回到已存的值。
- 閘:`scripts/gates/browser/form-validation-contract-invariant.mjs`(R9-busy / R9-saved / R9-leave / R4-saved;分頁那列在 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-pagination,長相那列在同檔 F-look —— 忙碌鈕 8 種 variant / danger 與存檔後的送出鈕,靜止 / 滑過 / 按住 × 淺深兩色逐項比原生停用)。


## 一串裡停用、但說明原因的項目:停得到(2026-12-01;BL-096 / BL-003 收尾)

**規則**:選單項、分段控制 / 工具列這類一串用方向鍵走的項目,**停用時給了原因(`disabledReason`)就停得到、按了不做事;沒給原因照舊跳過**。停到時立刻出 Tooltip 說原因,滑過照 Tooltip 的延遲;`Esc` 第一下只收提示;讀屏固定念原因(`aria-disabled` + 常駐 `aria-describedby`)。這是同一條規則在兩種形狀上的落地,各自的做法住元件規格:選單 `../../src/components/DropdownMenu/dropdown-menu.spec.md`「停用項的原因」(Tooltip 出在側邊)、分段控制 `../../src/components/SegmentedControl/segmented-control.spec.md`「狀態 › disabled」(Tooltip 出在上方)。
- **依據**:APG 鍵盤實務 —— 要讓人發現的停用控件保持可聚焦「This can be accomplished by applying the state aria-disabled="true".」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L394-L396>);APG 工具列「in circumstances where discoverability of a function is crucial, it may be helpful if disabled controls are focusable」(<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>);「給了原因」就是「這個功能要讓人發現」的那種情況【AI 推導,研究在交接資料夾、不在 repo:research-158-decisions-interaction-2026-12-01.md 第二節】。
- **不在範圍**:Tabs 的停用分頁照舊跳過(`../../src/components/Tabs/tabs.spec.md`;目前沒有分頁要帶原因,哪天要帶就照本節)。
- **單獨的按鈕與 assist chip(2026-12-04,BL-185)**:同一條規則落在 Tab 序上的單顆控件 —— Button 與 Chip(assist)的 `disabledReason`(配 `disabled`):給了原因就不轉原生 `disabled`,Tab 停得到、按了不做事(擋法同上一節 `lib/focusable-disabled.ts`)、滑過或聚焦出 Tooltip 說原因(沒有字的鈕名稱一行、原因一行,同分段控制只有圖示的停用項;chip 標籤截斷時完整標籤一行、原因一行)、讀屏固定念原因(`aria-describedby`);沒給原因照舊原生停用、Tab 跳過。長相各照元件規格:Button 走 `../../src/components/Button/button.spec.md`「狀態疊加」表 `aria-disabled` 列(保留指標事件讓 Tooltip 出現的那一套),Chip 沒有那一列、走原生停用的長相(`data-disabled-focusable`)。固定零件裡的鈕由宿主開出 `actionStates` / 資料欄位轉給 Button / Chip:AgentToolbar 的複製 / 讚 / 倒讚、AgentMessage 的附件、ProfileCard 的傳訊息 / 語音通話 / 查看更多(下游回報「讚 / 倒讚、AI 附件標籤、名片的 Chat / 通話 / View more 不能單獨停用或加提示」,交接資料夾、不在 repo:2026-12-01-workspace-06-bl-mapping-request.md 第 7 條)。
  - **依據(單顆按鈕這一類自己的出處,不搭上一段方向鍵那一類的便車)**:Fluent Button `disabledFocusable`「important to keep a consistent tab order for screen reader and keyboard users」(<https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-button/library/src/components/Button/Button.types.ts#L34-L41>)、Material Web button soft-disabled「disabled but still focusable」(<https://github.com/material-components/material-web/blob/a6b2d2640b336e5d9fc73133a317e9173827ba95/button/internal/button.ts#L39-L48>)、Ariakit `accessibleWhenDisabled`(<https://github.com/ariakit/ariakit/blob/c87988effdff42edf4934ded906aa32ee3c04b66/packages/ariakit-react-components/src/focusable/focusable.tsx#L607-L627>)—— 三家都是單顆按鈕 / 可聚焦元素的參數;APG 鍵盤實務同一句(上方「依據」)不限於複合元件。「給了原因才可聚焦」沿用上一段的收窄【AI 推導】。
  - **不在範圍**:Chip filter(ToggleGroup 裡方向鍵走的那一型)目前沒有產品要帶原因,哪天要帶就照本節上一段(分段控制同型);Button `asChild` 不適用(子元素由 consumer 給)。
  - 閘:`scripts/gates/browser/disabled-reason-invariant.mjs` BTN-* / CHIP-*(Tab 停得到 / 沒原因跳過、按了不呼叫 handler、出原因、無障礙樹 disabled + 描述)。
- 閘:`scripts/gates/browser/disabled-reason-invariant.mjs`(SC-* 分段控制、CAL-* 行事曆檢視切換、MENU-* 選單:停得到 / 沒原因跳過、不改值、出原因、Esc、無障礙樹 disabled + 描述;`--selftest` 6 個對照組)。

## 鍵盤移除接力

**清單裡的一項被移除後,焦點交給誰**(跨元件單一住所;2026-11-29 補公開做法)。
同一條規則原本分寫在 `combobox.spec.md`「Tag 操作 › 個別移除」、`file-upload.spec.md`「移除焦點」、`tree-view.spec.md`「列被刪掉時焦點接力」(2026-09-29,待辦總帳 N46),
實作 2026-10-01 收成 `src/lib/collection-removal-focus.ts`(待辦總帳 OE30)。2026-11-29 起這支由 root 出口,產品自組的清單用同一份。
起因是下游工作區 11-27 的兩則回報(逐字):H15「collection-removal-focus 沒有公開 export,產品端只好照規則自己寫一份(某產品 removeFocus.ts)。」;
H19「sidebar.spec.md 沒有規定「刪掉一列之後焦點去哪」,SidebarMenu 也沒實作;TreeView 已經有(848c45ea tree-view.spec.md:302 N46)。」(引文照錄;`848c45ea` 是 DS 補上的回報當時版本 = beta.150,原文沒有,釘版本免得行號被當成現況追)
工作區 2026-11-29 回覆他們那一份用在哪(交接資料夾,不在 repo;摘要):三處都是「列尾 × 直接移除一筆」—— 專案成員清單(`ul` + item-anatomy 零件,`ItemSuffix` 放 xs iconOnly ×,owner = 上方新增欄位)、
兩個收件人表格(DataTable `rowActions` 的 ×,owner = 上方搜尋 / 新增欄位);行為與下表相同,DS 公開後換掉自己那一份。

### 規則

1. **只在焦點會跟著被移除的東西一起消失時才動**:焦點在被移除的那一項裡(那顆 ×、那一列),或在清單容器裡。焦點在別處(上方輸入框握著焦點、Safari 點按鈕不給焦點、已被別處接走)→ 不搶。
2. **順序:下一項 → 上一項 → 退路**(清單清空時的落點,公開做法的 `fallback`;各元件規格與工作區回報裡叫 owner / 擁有者,同一個東西)**→ 沒有退路時清單容器本身**(容器要接得住焦點,見下方參數表)。「下一項」以**被移除的那一項**為基準,不是以焦點所在為基準(焦點在列上、點的是那一列的 × 時,照樣接到下一列)。
3. **落點只算接得住焦點的**:看得見(有盒子、`visibility` 是 visible)、沒有停用。DataTable 表頭量寬用的那一份隱形 `rowActions`、`display: none` 的、停用的都跳過。
4. **焦點不可因 DOM unmount 掉到 `body`**:React 更新後下一個 frame 再看一次 —— 焦點掉到 body 或停在已卸載的節點上(剛聚焦的那一顆被重掛)→ 照同一條順序補上;焦點已被別處接走 → 不管。
5. **落點的種類跟著這一串的 Tab 停靠點走**:× 各自在 Tab 路上的清單(列尾 ×、Tag ×)→ 下一項的 ×;一串只佔一站、焦點停在列上的清單(上方「列上有小按鈕的一串」:側欄、TreeView)→ 下一列。【AI 推導】由 TreeView N46「接力到下一個可見列」與 Combobox「下一顆 ×」兩條既有規則歸納:落點 = 那一串原本的停靠點種類。
6. **從這一項開出來的浮層裡移除**(2026-11-29,待辦 BL-064):列上 ⋯ 選單的「刪除」、從選單或列上按鈕開的確認框「刪除」—— 焦點此刻在浮層裡,浮層關閉時要還的那一顆(⋯ / 刪除鈕)跟著這一項一起被移除。以**浮層關閉後焦點要回去的那一顆**當作焦點所在(沿著每一層浮層的開啟者往回找到清單裡),移除前照第 2、5 條算好落點(⋯ → 下一列的 ⋯),**交給浮層關閉那一步**:開啟者還在 → 照「關了之後焦點去哪」還給它;已不在 → 改還給算好的落點。浮層還開著時不搶(選單 / 確認框的焦點鎖會拉回去)。修前選單與確認框照常還給已移除的那一顆,焦點掉到 body。依據:W3C dialog「The invoking element no longer exists. Then, focus is set on another element that provides logical work flow.」(<https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L97-L101>)與下方 APG keyboard interface 那一段(同段點名「closes a dialog or performs a destructive operation like deleting an item from a list」);【AI 推導】W3C 只說「合理的替代」,落點取「同一顆在下一列」是把第 2、5 條套到浮層的開啟者上。實作:`src/lib/overlay-focus-return.ts` `restingFocusOf` / `replaceRemovedOpener`;DropdownMenu 的關閉(`DropdownMenu/dropdown-menu-keyboard.ts`)與 Dialog / Sheet / Popover / FileViewer 的 `returnFocusToOpener` 都先問它。

| 宿主 | 落點 | 退路(清單清空時) | 誰做 |
|---|---|---|---|
| Combobox / PeoplePicker 的 Tag ×、FileUpload 檔案列 ×、AgentPanel 輸入盒附件 × | 下一顆 × | 欄位內搜尋框或欄位本身 / 上傳鈕或拖放區 / textarea | DS 內建(就是下方那一支) |
| `TreeView` 的列 | 下一個可見列(上一列可能是父節點) | `tree-view.spec.md` 沒有指定(只寫下一列 → 上一列) | DS 內建(列卸載時,`tree-view.tsx`) |
| 產品自組清單的列尾 ×(成員清單、收件人清單;`../../src/patterns/element-anatomy/item-anatomy.spec.md`「頁面列表（以 slot 零件組）」表的「列尾移除」列) | 下一列的 ×(從 ⋯ 選單 / 確認框移除:下一列的 ⋯,第 6 條) | 清單上方的新增 / 搜尋欄位 | 產品呼叫公開做法 |
| **表格列**:DataTable 裡焦點所在的那一列被移除(`rowActions` 的 ×、⋯ 選單、確認框;2026-11-29 協調者補) | **下一列同一個控件 → 上一列同一個控件**(「同一個控件」= 同一欄(或操作格)、格裡同一個位置的那一顆,例:每列的 ×;同一列的「編輯」不算) | **表格本身**(DataTable 不知道產品的搜尋欄位;根沒有 tabindex 時只在這一下補 `tabindex="-1"`、離開時拿掉【AI 推導】);要清空回搜尋 / 新增欄位 → 產品照舊自己呼叫公開做法、帶 `fallback`;絕不落到 body | **DS 內建**(2026-11-29,待辦 BL-062;`../../src/components/DataTable/data-table-removal-focus.ts`,列的節點拆掉前記下每一列的落點、commit 後這一列的資料真的不在了才接力 —— 捲出虛擬範圍 / 換頁 / 篩掉不算);產品不必在 onClick 呼叫,已經呼叫的照樣能用、不重複搬(產品呼叫時焦點已先搬走,或在浮層裡登記了帶 fallback 的接力 → 內建讓路) |
| 側欄 `SidebarMenu` 的列(由產品刪除) | 下一列 | 見 `../../src/components/Sidebar/sidebar.spec.md`「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點」 | 產品呼叫公開做法,`selector` 指到列(SidebarMenu 不內建刪除) |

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
| `fallback`(必填) | 清單清空時的落點(退路)。必填是為了讓每個呼叫處都回答「清空之後焦點去哪」,不靠預設值。傳 `null` → 落在清單容器本身,**只在容器接得住焦點時**(有 `tabindex`:DataTable 開了鍵盤導覽 / 試算表模式的根、`role="grid"` / `"listbox"` 這類);容器接不住就不動焦點、會掉到 body —— 所以產品自組的清單一律給退路 |
| `removed` | 被移除那一項裡的任何元素(點到的 × 用 `event.currentTarget`,或那一列);它是「下一項」的基準。沒傳 = 此刻握著焦點的那一個落點。從這一項開出來的浮層裡移除時傳浮層裡按下的那一顆也可以(會追回開啟浮層、住在這一項裡的那一顆;第 6 條) |
| `selector` | 每一項的接力落點(CSS 選擇器,每一項一個);預設 `COLLECTION_REMOVE_SELECTOR` = `[data-collection-remove]`,所以列尾 × 要掛 `data-collection-remove`(DS 的 Tag ×、FileUpload ×、PeoplePicker 頭像 × 都掛這個)。從 ⋯ 選單 / 確認框移除時指到每一列的 ⋯(例 `'[data-row-menu]'`),落點才是下一列的 ⋯ |
| 回傳 | 有沒有動焦點(焦點不在被移除的那一項、也不在清單裡 → `false`);焦點在這一項開出來的浮層裡 → `true` = 已交給浮層關閉那一步 |

- **在移除的事件處理裡、更新 state 之前呼叫**(那時被移除的那一項還在 DOM,位置算得出來)。⋯ 選單的「刪除」在選單項的 `onSelect` 裡、確認框在「刪除」鈕的 `onClick` 裡呼叫(同一條規則;非同步刪除就在拿到結果、更新資料的前一刻呼叫)。
- **列的 React key 用資料的 id,不用索引**【AI 推導】:用索引當 key 時,移除前面的列會讓後面每一列換內容、元素不換,焦點留在「同一個位置、另一筆資料」的 × 上 —— 元素沒卸載,第 4 條的補救不會出手。
- 一手:React Aria TagGroup 移除後焦點給下一個 / 上一個 Tag、都沒有則回欄位(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tag/useTagGroup.ts#L143-L150>);
  rc-select 清空後聚焦容器(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L711-L721>)。
- **表格列那一列的一手**(2026-11-29 本包逐則讀回原文;【AI 推導】的是把它們收成上表那一列):
  W3C APG keyboard interface「if the user closes a dialog or performs a destructive operation like deleting an item from a list, the active element may be hidden or removed from the DOM. If such events are not managed to set focus on the button that triggered the dialog or on the list item following the deleted item, browsers move focus to the body element」(<https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/practices/keyboard-interface/keyboard-interface-practice.html#L110-L113>);
  APG layout grid 範例(每列有移除鈕:先下一列、沒有則上一列,保持同一欄,<https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/patterns/grid/examples/js/layoutGrids.js#L202-L209>);
  React Stately 3.51.0 useGridState 第 35 行「Reset focused key if that item is deleted from the collection.」、第 50 行「Find the nearest focusable row at or after the deleted position...」、第 55 行「...otherwise the nearest focusable row before it.」(<https://unpkg.com/react-stately@3.51.0/dist/private/grid/useGridState.mjs>;第 67 行保持同一格位置);
  React Aria useSelectableCollection 第 686 行「If the focused key becomes null (e.g. the last item is deleted), focus the whole collection.」(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/selection/useSelectableCollection.ts#L686>)—— 清空落在容器(表格本身)的依據;
  AG Grid 36.3.0 `restoreFocusedCell` → `findPositionToFocus`(main.esm.mjs 第 37010–37022、37044–37062 行:同一列位置(移除後 = 原本的下一列)同一欄 → 往上一列 → 該欄表頭,<https://unpkg.com/ag-grid-community@36.3.0/dist/package/main.esm.mjs>);MUI X DataGrid 9.18.0 `useGridFocus` `handleRowsSet`(第 401–403 行「If the focused cell is in a row which does not exist anymore」,第 419–426 行同索引夾到最後一列、同一欄,<https://unpkg.com/@mui/x-data-grid@9.18.0/hooks/features/focus/useGridFocus.mjs>)—— 三家表格都內建、不要產品呼叫(BL-062 的依據)。
  浮層的開啟者已不在(第 6 條):React Aria FocusScope 卸載還焦點時「Only restore focus if we've lost focus to the body」,沿著外層 scope 找「nodeToRestore … isConnected」的那一個(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L790-L798>);MUI X `GridMenu` 關閉時只 `savedFocusRef.current?.focus?.()`、不看還在不在(<https://unpkg.com/@mui/x-data-grid@9.18.0/components/menu/GridMenu.mjs> 第 54–61 行),列被移除的情形靠上面的 `handleRowsSet`。
- 範例:Item Anatomy「分享名單:角色選擇器與移除確認」(分享對話框裡已加入的人:列尾的角色選擇器 →「移除」→ 確認框按「移除」,焦點接到下一列的角色選擇器 —— `selector` 指到角色選擇器;清空後回上方的邀請欄位)、同頁「列後面的三個位置」第二段(列尾 × → 確認框 → 下一列的 ×);DataTable「列操作」(刪除鈕 / ⋯ →「刪除」都先確認,確認後焦點落在下一列同一顆鈕 —— 內建,範例沒有呼叫公開做法)。
- 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` 的 F-remove-list-mid / F-remove-list-last / F-remove-list-empty / F-remove-list-outside(公開做法在產品自組清單上:中間 → 下一列、最後 → 上一列、清空 → 退路、焦點不在清單裡 → 不動)、
  F-remove-menu / F-remove-confirm(第 6 條:⋯ 選單直接移除、經確認框移除 → 下一列 / 上一列的 ⋯、清空 → 退路)、F-remove-table-next / -prev / -empty(DataTable 內建:下一列 / 上一列的 ×、清空 → 表格本身),
  與既有的 F-remove(FileUpload 以被點的 × 為基準)/ C-composer-keyboard(AgentPanel 輸入盒接力)。

### 公開名的命名三重 test(2026-11-29;`./naming-conventions.md` 三題)

| 名字 | (1) 對齊 DS 既有詞彙 | (2) ≥ 2 家世界級一手(2026-11-29 讀回原文) | (3) DS 別處同字不同義? | 結論 |
|---|---|---|---|---|
| `focusAfterCollectionRemoval` | 「focus + after + 事件」:`src/lib/focus-after-trigger.ts`、移除接力收成一支前的 `focusAfterTagRemoval` / `focusAfterFileRemoval`;「collection 移除」:`src/components/Button/button.tsx` 的 `ButtonProps.dismiss` 註解「Remove → collection 移除」 | after + 事件:AG Grid 36.3.0 `suppressFocusAfterRefresh`「Set to `true` to not set focus back on the grid after a refresh.」(<https://unpkg.com/ag-grid-community@36.3.0/dist/types/src/entities/gridOptions.d.ts> 第 780–783 行);collection:React Aria `Collection`「A generic interface to access a readonly sequential collection of unique keyed items.」(<https://unpkg.com/@react-types/shared@3.37.0/src/collections.d.ts> 第 160–163 行)、Zag `ListCollection`「The items in the collection.」(<https://unpkg.com/@zag-js/collection@1.49.0/dist/list-collection.d.ts> 第 6–9 行);remove:React Aria `onRemove`「Handler that is called when a user deletes a tag.」(<https://unpkg.com/react-aria@3.53.1/dist/types/src/tag/useTagGroup.d.ts> 第 24–25 行)、Zag `remove`「Remove items from the collection」(同上 list-collection.d.ts 第 159–161 行) | 無(collection 在 DS 只當「一串項目」用) | 通過 |
| `COLLECTION_REMOVE_SELECTOR` | `src/lib/roving-list-keyboard.ts#ROVING_CONTROL_SELECTOR`(同為「CSS 選擇器字串」常數) | selector = CSS 選擇器:Carbon `selectorPrimaryFocus`「Specify a CSS selector that matches the DOM element that should be focused when the Modal opens」(<https://unpkg.com/@carbon/react@1.121.0/lib/components/Modal/Modal.d.ts> 第 144–147 行)、Fluent v8 FocusTrapZone `firstFocusableTarget`「Either a full query selector for the first focusable element」(<https://unpkg.com/@fluentui/react@8.125.5/lib/components/FocusTrapZone/FocusTrapZone.types.d.ts> 第 64–67 行) | 無(AG Grid 的 `*Selector` 是回呼,不在 DS 內) | 通過 |
| `CollectionRemovalFocusOptions` | DS 根出口的 `*Options` 型別(`UseFormValidationOptions`、`DataTablePaginationOptions`、`OverflowCollapseItemOptions`、`ToastOptions` …) | focus-trap `export interface Options`(<https://unpkg.com/focus-trap@8.2.6/index.d.ts> 第 39 行)、AG Grid `GridOptions`(上引 gridOptions.d.ts) | 無 | 通過 |
| 參數 `fallback`(**公開前叫 `owner`,改名**) | `src/lib/overlay-focus-return.ts` `ReturnFocusOptions.fallback`「開啟者已不在畫面上時的退路」;本節第 2 條「退路」 | focus-trap `fallbackFocus`(同上 index.d.ts 第 156 行)、Headless UI `initialFocusFallback`(<https://unpkg.com/@headlessui/react@2.2.10/dist/components/focus-trap/focus-trap.d.ts> 第 24 行) | `AvatarFallback`(圖片不在時的替代)—— 同一個「主要的不在時改用它」意思,不衝突 | 通過。`owner` 沒過:(2) 查無世界級用 owner 指「清空時的落點」;(3) WAI-ARIA「An 'owning element' is any DOM ancestor of the element, or any element with an aria-owns attribute which references the ID of the element.」(<https://raw.githubusercontent.com/w3c/aria/a728508dadfd29d3f4af6bcf6d665eafcdc4c472/common/terms.html> 第 145 行)—— 清單上方的輸入框不是清單的 owner,照字面會誤導 → 整條改名(程式、閘、範例、規格、帳本);各元件規格與工作區回報裡的「owner / 擁有者」說的是同一個東西,本節第 2 條已對照 |
| 參數 `removed` | `src/lib/collection-removal-focus.ts` 2026-10-01 起的內部參數(FileUpload 傳 `removed: current`) | 詞根 remove:React Aria `onRemove`(上引)、Ant Design Upload `onRemove`(<https://unpkg.com/antd@6.7.2/es/upload/interface.d.ts> 第 114 行)、Zag `remove`(上引);沒有一家把選項命名成 `removed` | 無 | 通過(詞根;形容「那一項」用過去分詞) |
| 參數 `selector` | DS 內部 `selector: string` 參數(都是 CSS 選擇器)、`ROVING_CONTROL_SELECTOR` | 同 `COLLECTION_REMOVE_SELECTOR` 那一列(Carbon / Fluent 都用 selector 指 CSS 選擇器,寫成帶前綴的名字) | 無 | 通過 |
| 記號 `data-collection-remove` | 2026-10-01 起 Tag ×、FileUpload ×、PeoplePicker 頭像 × 已掛 | Radix `data-radix-collection-item`(`@radix-ui/react-collection` 1.1.7 dist/index.mjs 第 35 行 `ITEM_DATA_ATTR`)+ 上列 remove 兩家 | 無 | 通過 |

## 焦點放在格上還是格裡的控件上,以及進格用什麼鍵(跨元件規則,2026-09-24 訂)

### 先講:`Enter` 其實是一致的

`Enter` 永遠是「**啟動目前焦點上的那個東西**」,這條沒有例外。
看起來不一致的其實是**上一層**:焦點放在**格**上,還是放在**格裡那個控件**上。

**W3C APG Grid Pattern 有一整節在講這件事**,小標題逐字是
"Whether to Focus on a Cell Or an Element Inside It",它列出兩種**最優設計**:

> "A cell contains **one widget whose operation does not require arrow keys** and grid navigation keys set focus on **that widget**."
>
> "A cell contains **text or a single graphic** and grid navigation keys set focus on **the cell**."

**我們的兩個元件剛好各落一邊,而且理由就是規範寫的那個理由:**

| 元件 | 格裡裝什麼 | 依 APG 焦點放哪 | `Enter` 於是等於 |
|---|---|---|---|
| `DataTable` 檢視態儲存格 | **文字**(資料) | **格** | 「進去」—— 因為格被啟動就是進編輯 |
| `Calendar` 月檢視格 | **一個不需要方向鍵操作的控件**(日期鈕) | **那個控件** | 「在這一天新增」(`onDateClick`;本 DS 的月曆沒有「選日期」語意,舊句「選這一天」是抄 APG 日期選擇器的動作,2026-09-27 更正)—— 因為被啟動的是那顆鈕 |

所以 `Enter` 沒有兩套語意,它兩邊都是「啟動焦點上的東西」。

### `F2` 為什麼一定要有

APG 同一份文件的 "Editing and Navigating Inside a Cell" 把 `Enter` 與 `F2` 的進格敘述寫成**同一句**:

> `Enter`:"If the cell contains one or more widgets, places focus on the first widget."
> `F2`:"If the cell contains one or more widgets, places focus on the first widget.
> **A subsequent press of F2 restores grid navigation functions.**"

差別只在 `F2` 多了「再按一次回到格導覽」。

**但焦點在控件上時,`Enter` 已經被那個控件的動作佔走**(月曆的「在這一天新增」`onDateClick`),
於是要抵達格裡**其他**的東西(事件方塊)就只剩 `F2`。這不是我們挑的,是 APG 兩條慣例裡剩下的那條。

### 規則

> **焦點放哪**:格裡是文字/圖形 → 焦點放格;格裡是一個不需要方向鍵的控件 → 焦點放那個控件(APG 兩種最優設計)。
>
> **`F2` 恆為「進到格裡的控件」,再按一次回到格導覽。**
> **`Enter` 恆為「啟動焦點上的東西」** —— 焦點在格上時那就等於進格,焦點在控件上時那就是控件自己的動作。
>
> 出格一律 `Escape`(APG 逐字:"Escape: restores grid navigation."),`F2` 亦可。

### 本 DS 的兩個消費者

| 元件 | 焦點在 | `Enter` | `F2` | 出格 |
|---|---|---|---|---|
| `DataTable`(inline edit / spreadsheet)| **格** | 進編輯 | 進編輯 | `Escape`(取消)/ `F2`(結算;2026-09-29 補上「再按一次回到格導覽」那一半,文字型編輯器) |
| `DataTable` 試算表模式,連結格 / 開關格(2026-10-13)| **格**(格裡裝的是一個以上的控件:連結 + 鉛筆、勾選框)| 進格,焦點落到第一個控件(連結 / 勾選框)—— 格沒有主要動作,同上一列「進格」;進去之後 `Enter` 是那個控件自己的動作 | 進格(同左)| `Escape` / `F2`(回格導覽、格游標停在原格) |
| `Calendar` 月檢視 | **日期鈕**(格裡唯一不需方向鍵的控件)| 在這一天新增(`onDateClick`)| 進格,焦點落到這一天的第一個事件方塊(依車道由上而下,含從前幾天橫跨過來的長條 —— 長條從它涵蓋的每一天都進得到;「+N」排在最後,2026-11-26)| `Escape` / `F2`,回進格那一天(2026-11-25:從長條的第 X 天進格就回第 X 天)|
| `Calendar` 月檢視,日期格唯讀(`readOnlyDates`,2026-09-26)| **格**(日期數字不是按鈕,格裡沒有那一個控件)| 進格(格沒有主要動作)| 進格 | `Escape` / `F2`,同上回進格那一天 |
| `Calendar` 月檢視,隱藏週末(`hideWeekends`,2026-11-25)| 同上兩列(看日期格可點或唯讀)| 同上兩列 | 同上兩列 | `Escape` / `F2` —— 差別只在格導覽的落點:方向鍵 / `Home` / `End` / `PageUp` / `PageDown` 跳過被藏的日子,今天被藏時停靠點落在同一週下一個看得見的日子(這一週後面沒有就前一個)、1 號被藏時落在 1 號之後第一個看得見的日子(規則在 `Calendar/calendar.spec.md`「A11y 預設」鍵盤表,【AI 推導】) |
| `Calendar` 週 / 日檢視(2026-11-28【VIEW-KB(定)】甲,user「照你建議」)| **時段格 / 全天格本身**(格裡沒有那一個控件;星期列的日期鈕是同一個格陣裡的位置)| 時段:在這個時刻新增(`onDateClick(…, { allDay: false })`);全天格:在這天新增全天事件 —— 格的主要動作佔走 `Enter`(同上方「佔走」那條);`readOnlyDates` 時 = 進格 | 進格,焦點落到這一天時間格裡蓋住這個時段的第一筆(沒有就之後的第一筆;全天格同月檢視)| `Escape` / `F2`,回進格那一格(規則在 `Calendar/calendar-views.spec.md`「鍵盤」,落點 AI 推導)|

**新元件照這條判,不要再逐案挑鍵。** 兩句話:
**(1) 這一格裡裝的是文字還是一個控件?** 決定焦點放哪。
**(2) 焦點上那個東西被 `Enter` 啟動時做什麼?** 那就是 `Enter` 的意思。`F2` 永遠是進去。


## 「鍵盤操作可以不一致嗎」—— 可以,但不是免費的(2026-09-24,user 追問到底才查出來的一層)

user 逐字:「所以這代表鍵盤操作可以不一致?世界級的設計也是如此?你為何都要我追問問題的根本?」

先前本檔只答到「世界級也這樣做」(VS Code 三種模型並存、GitHub nav + tree)。
**那是現象,不是回答。** 下面是根。

### 分工本身是跨平台慣例,四家正面論證

W3C APG 逐字:「**A primary keyboard navigation convention common across all platforms** is that
the tab and shift + tab keys move focus from one UI component to another while other keys,
primarily the arrow keys, move focus inside of components that include multiple focusable elements.」
同頁另一句講設計意圖:ARIA design patterns「**borrow user expectations and keyboard conventions
from those platforms** … with the aim of facilitating easy learning and efficient operation」。

Microsoft WinUI:「**Users expect** support for arrow key navigation when there is a group of
similar, related controls in a UI region.」
Apple(WWDC21 Session 10260):「**The tab key navigates between significant areas in an app.
The arrow keys navigate within an area.**」而且 UIKit **自動從階層推導 focus group**,
使用者只要學一次 —— **網頁沒有這個東西**,每個元件作者各自決定。
MDN 把它寫成通則。

**所以「按鍵不同」不是「規則不同」,是那兩段東西在結構上一個是 N 個元件、一個是 1 個元件。**

### 但可預期性有兩個明文前提,少一個就不成立

**前提一:那個群組必須是使用者**已經認得**的 pattern。**
Microsoft WinUI 逐字:「Assign single tab stop to **familiar UI patterns** …
In cases where your layout follows a **well-known UI pattern** for control groups,
assigning a single tab stop to the group can improve navigation efficiency for users.」
它列的例子是 RadioButtons、看起來像單一 ListView 的多個 ListView、磚塊格陣。
**反過來說:你自己發明的群組,不該收成單一停靠點。**

**前提二:你必須**完整**實作那個 pattern。**
APG 逐字:「**All this is only possible if** the tree implements the GUI keyboard conventions
as described in the Tree View Pattern.」
**做半套的 tree 會讓 role 這個訊號說謊,成本比不用 tree 更高** ——
這正是本檔「鐵律:宣告了 composite 角色,就必須真的實作那套鍵盤」那一節的理由來源。

### 三個族群拿到的訊號強度不對稱,而且第三格規範層是空的

APG 有一句同時點名了兩條 discovery 管道(逐字):

> 「**Just as familiar visual styling helps users discover how to expand a tree branch with a mouse**,
> ARIA attributes give the tree the sound and feel of a tree in a desktop application. …
> **Because the screen reader knows the element is a tree, it also has the ability to instruct
> a novice user how to operate it.**」

| 族群 | 訊號 | 依據 |
|---|---|---|
| 螢幕閱讀器使用者 | **role 本身**,而且 AT 能主動教新手怎麼操作 | 上引 APG |
| 滑鼠使用者 | **視覺樣式** | 上引 APG 同一句 |
| **看得見畫面、但只用鍵盤** | **規範層沒有給** | 見下 |

**第三格是真的空的,而且 W3C 自己知道。** APG 有一節就叫
〈Discernible and Predictable Keyboard Focus〉—— 標題就是這個問題 —— 而它的第一行逐字是:

> 「**Work to complete this section is tracked by issue 217.**」

`w3c/aria-practices` issue #217 標題「Finish drafting section "Discernable and Predictable
Keyboard Focus"」,**2016-12-13 開,至今 open**。body 逐字:「The section … is **incomplete**.」
**九年多沒寫完。**

WCAG 也沒補上:SC 3.2.3 Consistent Navigation 的範圍逐字是
「within a **set of web pages**」—— **跨頁,不是同頁**。
**WCAG 沒有任何一條要求同一頁內鍵盤模型一致。**

**注意**:「第三個族群沒有訊號」這句話 APG **沒有說**,是本檔從那一句的句子結構指出它沒被涵蓋
(它同時點名 mouse↔visual、AT↔ARIA,唯獨漏掉中間那一格)。這是本檔的推論,不是原文。

### 明文承認困惑成本的是 DS,不是 W3C

APG 那兩個常被引用的警告框,講的都**不是**「並存讓人搞混」:
Navigation Treeview 的 Caution 講的是 **實作複雜度**(「requires implementation of complex
functionality」),Disclosure Navigation 的 Important 講的是 **AT 期待落空**。
唯一明文講 confusion 的是 Primer:「may cause **confusion or an unusable experience**,
especially if the user cannot see the screen」—— 但它歸因於**誤用**,不是並存。

APG 另有一段雖然字面在講 keyboard shortcuts,論證結構卻直接打到「靠文件去學按鍵」這件事:

> 「**The primary means of making functions and their shortcuts discoverable is by making the
> target elements focusable and revealing key assignments on the element itself.**
> If people who rely on the keyboard have to read documentation to learn which keys are required
> to use an interface, the interface **may technically meet some accessibility standards but in
> practice is only accessible to the small subset of them** who have the knowledge that such
> documentation exists, have the extra time available, and the ability to retain the necessary information.」

**把這段套到方向鍵模型上是本檔做的類比,不是 APG 說的** —— 但它直接否定了「按 `?` 看快捷鍵就夠了」這類緩解。

### 緩解手段(各有一手出處)

| 緩解 | 出處 |
|---|---|
| **模稜兩可時兩種都支援**(既是 tab stop、也吃方向鍵) | Microsoft WinUI 逐字:「Accessibility users rely on well-established keyboard navigation rules, which do not typically use arrow keys… However, users without visual impairments might feel that the behavior is natural.」其 `ContentDialog`「**While arrow keys can be used to navigate between buttons, each button is also a tab stop.**」 |
| 只在 **well-known pattern** 上收單一停靠點 | Microsoft WinUI(前提一) |
| 區段層級導覽鍵(F6 / Focus Next Part) | Microsoft WinUI:「The **F6** key lets a user cycle between panes or important sections」;VS Code docs 同款 |
| 把按鍵**寫在元素本身**而非文件 | APG 上引原則;Primer 的 `KeybindingHint` 元件把快捷鍵寫進 `aria-label`;ARIA 的 `aria-keyshortcuts` |
| 情境式 accessibility help | VS Code 的 Open Accessibility Help —— **但官方清單只含編輯器 / 終端機 / 筆記本 / 聊天,不含側邊欄與檔案樹** |
| 平台層統一 focus group | Apple UIKit 自動推導 —— **網頁無對應物** |

### 套到本 DS 的結論

**我們每一個收成單一停靠點的東西,都是 Microsoft 所說的 well-known pattern**:
`TreeView`(樹 / 樹狀表格)、`SelectMenu` / `DropdownMenu`(選單)、`TimePicker` 的欄(選項清單)、
`DataTable`(表格)、`Calendar` 月檢視(表格)、`RadioGroup`(單選組),
以及 2026-09-25 起的 `SidebarMenu` 與 `FileUpload` 檔案清單(側欄導覽 / 清單:Fluent Nav、Fluent List、Adobe GridList 都是一站 + 方向鍵,見「列上有小按鈕的一串」)。
**沒有一個是自己發明的群組** —— 前提一成立。

前提二由本檔的鐵律與 `scripts/gates/static/composite-role-keyboard-invariant.mjs` 強制:
宣告了 composite 角色就必須真的實作那套鍵盤,否則 CI 紅。

**還沒做、而且證據支持它值得做的一項**:區段層級導覽鍵(F6 那一類)。
Microsoft 與 VS Code 都有,我們沒有。這會是產品層決策,不在本檔自行決定。

## 鐵律:宣告了 composite 角色,就必須真的實作那套鍵盤

`role="grid"` / `role="listbox"` / `role="tree"` / `role="tablist"` / `role="toolbar"`(2026-12-19 加,上方「工具列」)一旦寫上去,
規範就要求「單一停靠點 + 另一套內部導覽機制」。**只寫角色、不接方向鍵 = 對輔助科技的空頭承諾**,
比不寫角色更糟:螢幕閱讀器會宣告「表格,可用方向鍵瀏覽」,而使用者按下去沒有任何反應。

判準一句話:**寫 composite 角色之前,先問「方向鍵的處理程式在哪一行」**;答不出行號就不要寫那個角色。
這是 M37 的形狀之一 —— 用「角色屬性存在」代替「那套互動真的存在」。

**機械強制**:`scripts/gates/static/composite-role-keyboard-invariant.mjs`(required CI,`npm run test:composite-role-keyboard`)——
掃 `packages/design-system/src` 內每一個 composite 角色宣告,要求同檔拿得出 keydown / roving tabindex /
`aria-activedescendant` 的證據,否則紅。真的有第三方接管鍵盤時,在該行或上一行寫
`@composite-role-allow: <理由>`。它的 selftest 有八格雙向對照組,其中四格是**誤抓的對照**
(寫在 JSDoc / `//` 註解 / `<code>` 展示 / 另一個屬性的字串裡的 `role="listbox"` 不得被當成違規)——
這四格是因為閘的第一版真的對真檔誤報了 7 筆才補的。

**而這條鐵律本身是 2026-09-24 跨元件掃出來的**:`Calendar` 宣告 `role="grid"` 卻整檔零 keydown、
每顆日期鈕都是 `tabIndex={0}`(一個月 35 格 = 幾十個 Tab 停靠點);同一輪還有多個 story 容器
把 `role="listbox"` 當裝飾寫 —— 而示範程式碼是消費者會照抄的。兩者都已修。

## 來源總帳(M36:區分 user 拍板與 AI 推導)

| 內容 | 來源 | 性質 |
|---|---|---|
| 追問「兩種鍵盤操作是否不一致 / 世界級會這樣嗎」 | user 2026-09-24 逐字(見本檔開頭) | **user 提出的問題**,不是裁示 |
| 指出「treeview 用在 sidebar 也會有目前選到哪一個的狀態」 | user 2026-09-24 逐字:「我他媽看不懂你講什麼,我們的 treeview 不是有可以用在 sidebar嗎?那不就也是會有目前選到哪一個的狀態?仔細全盤研究查查」 | **user 的反證**,直接推翻了下一列那條 AI 判準 |
| 「有沒有目前選到哪一個的狀態」當分界 | AI 2026-09-24 推導 | **已撤回**,一手反證見上方 ⚠️ 段 |
| 「能不能右鍵『在新分頁開啟』」當分界 | AI 2026-09-24 推導 | **已撤回** —— user 逐字戳破:「你他媽每個節點也有可能有自己的連結啊,你他媽不要再導果為因,仔細研究世界級的設計看到底要怎麼設計」。一手反證:APG Navigation Treeview 的 treeitem 就是 `<a href>` |
| 「Primer 把 global sidebar navigation 列在 tree 不適合的清單裡」被寫成像禁令 | AI 2026-09-24 **誤讀** | **已撤回** —— user 逐字:「Sidebar 就是有可能會用到 treeview 啊,你自己看 notion 不也是嗎?憑什麼禁止?應該基於此去研究到底該怎麼定義吧?」兩層誤讀:(1) 原文是 **global** sidebar navigation(全站主導覽),我只記住 sidebar navigation;(2) 原文是「不要**為了突破四層上限**而把 NavList 換成 tree」,我只記住後半句。**Primer 同一個 repo 的 `ui-patterns/navigation.mdx` 正面寫著 TreeView "It's often used in the sidebar of a split page layout"**,跟 NavList 同一句。這是 M36 那一類:把自己讀出來的範圍當成原文寫的範圍 |
| 五條判準(選取並施加動作 / 鍵盤需求 / 深度無上界 / 使用者產生且可改動 / 不保證換 URL) | 從 ARIA 角色譜系、APG Caution、Primer、Apple HIG、Carbon、Ant 歸納 | **AI 的組裝動作** —— 每一條都有一手引文,但**沒有任何一家把五條寫成一張判定表**。第 4 條的方向性(能改動 → 該用樹)是 AI 加的,Apple 只說「outline view 可以讓人編輯/重排/增刪」 |
| 「量級」當判準 | AI 2026-09-24 推導 | **已降級** —— 查無任何一手來源拿項目數當 tree/nav 分界;APG 的 ">7 root nodes" 是「樹要不要加打字前導」的門檻,不是「該不該用樹」 |
| 「三個族群訊號不對稱」 | 從 APG 那一句的**句子結構**指出(它同時點名 mouse↔visual、AT↔ARIA,唯獨漏掉中間那一格) | **AI 的推論** —— APG 沒有說「所以第三個族群沒有訊號」 |
| 把 APG 講 keyboard shortcuts 的 discoverability 論證套到方向鍵模型上 | 類比 | **AI 的類比** —— 那段的字面主題是 shortcuts。兩者都是「非預設鍵、要先知道才會用」,我認為類比成立,但它是類比不是原文 |
| 「兩個前提」(已認得的 pattern + 完整實作) | 從 Microsoft 的 "familiar UI patterns" 與 APG 的 "only possible if" 歸納 | **AI 的組裝** —— 沒有任何一家把它寫成這兩條 |
| 「Primer 那句 never 的精確範圍」 | 讀 `nav-list.mdx` 緊接兩行的上下文 | **AI 的解讀** —— 原文字面的 never 讀起來更絕對 |
| 「GitHub 的檔案樹節點就是 `<a href>`」 | AI 2026-09-24 對話中的斷言 | **已撤回,無法證實** —— GitHub 2025-01 官方文章逐字寫「Nodes on tree view constructs are tree items, not links」,且把「Supporting links inside a node」列為未來工作。本檔的反證改用 APG 官方範例(那個確實是 `<a href>`) |
| 「兩種模型並存是常態」 | VS Code 原始碼 + 官方 accessibility 文件 + GitHub/Primer 原始碼與文件 | **一手實證** |
| 「『各自一個』才是預設」→ `SidebarMenu`「每項一個 Tab 停靠點,無方向鍵」 | AI 2026-09-24 從 VS Code 那句話推出 | **已撤回(2026-09-25)** —— user 選了路線乙(下一列);VS Code 那句話只支持「收成一個要有理由」,本檔現在寫明理由 |
| 側欄、樹、FileUpload 檔案清單走路線乙(一串一站、`→` 進列上小按鈕、`Tab` 一下離開) | **user 2026-09-25 附條件同意**,逐字:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」;條件查證 = AI 研究(待辦總帳 B9) | user 拍板(附條件,條件已查證成立) |
| 路線乙表格裡「按鈕上 `↑` `↓` 回到上下一項」「鍵盤走到的按鈕要看得見」「頭尾不繞回」「按鈕上 `Home` / `End`」「會開選單的小按鈕 `↓` 也是換項」 | 依 Adobe / Fluent / VS Code 一手;後兩條是三處實作不一致時統一成側欄做法 | **AI 推導**,user 2026-09-26 以同意清單(35 個細節,含 X4 / X6)整批同意;「按鈕上按 `Esc`」刻意不規定(未拍板) |
| 不能打字的選項清單 `Enter` 與空白鍵都是選這一項 | 句子是 AI 的白話(待辦總帳 L7 第 2 條);一手 = W3C 單選下拉範例、Fluent Dropdown | user 2026-09-26 同意(附條件,逐字見該節);L7 另一句「滑鼠點到哪一格,鍵盤位置就跟到哪一格」只管試算表模式,住 `data-table.spec.md`「試算表模式」(2026-09-26 寫入) |
| `TreeView` 改用 `treegrid` 身分 | 待辦總帳 B9「樹改用樹狀表格身分」;理由(W3C 只在樹狀表格定義列上按鈕)是 AI 研究 | 隨路線乙拍板 |
| 選單開著按 `Tab` = 收起全部、從觸發鈕往下走;子選單 `Esc` 只關一層 | **user 2026-09-25 附條件同意**,逐字見「彈出框開著時的 Tab 與 Esc」;條件查證 = AI 研究(待辦總帳 B10 / B11) | user 拍板(附條件,條件已查證成立) |
| 不能打字的單選下拉同樣收起並選定反白項、可打字的補「選定」 | user 追問:「看最後是怎樣定義，選單類應該要一致吧？這樣才符合世界級的設計？」——問句 + 一致性原則;AI 為滿足「選單類一致」而延伸,回覆已明寫 | **AI 延伸,user 可在預覽否決**(待辦總帳 B11) |
| 「Tab 換區、方向鍵在區裡走、Esc 退一步」這句總結 | 從 W3C 通則、Apple WWDC、本檔各節歸納 | **AI 的歸納**,不是任何一家的原文 |
| 關閉後焦點去哪(`Esc` 之外的三列) | 待辦總帳 A1 列的研究結論 | **AI 研究的歸納**;`Esc` 那一列是 W3C 原文 |
| 送出成功一律用 Toast | **user 2026-10-01 逐字**:「以上噎一律處理到完美，然後送出成功跳提示」(待辦總帳 N64) | user 拍板(Toast 的用法、文案句型、每個 story root 掛一個 Toaster 是 AI 依 toast.spec.md 落地) |
| 「焦點所在的控件自己那一層也算一層」(改過的欄位 / 就地編輯 / 格游標 / 格內模式 / LinkInput 草稿 / DatePicker 草稿 / 拖曳中);彈出層開著時只關彈出層不回復;沒有表單引擎的 `<Input>` 沒有層;DS 表單範例改接 hook、結構示範與 test-only 夾具維持純輸入框 | 從 APG dialog / grid / combobox、React Aria SearchField / ComboBox、MUI Autocomplete、Primer useOnEscapePress 歸納(待辦總帳 N68) | **AI 推導**,user 可在預覽否決;「哪些範例維持純輸入框」是 AI 的範圍判斷 |
| LinkInput 的草稿 / 編輯態在同一個 `<input>` 上比 consumer 的 `onKeyDown` 更內層(先收它);鍵盤 Enter / Esc 後焦點給鉛筆;Enter 在網址無效 / 清空時留在輸入框;LinkInput 不在 `getInputProps` 支援清單 | 依 InlineEdit「退出 edit 態(focus 分流)」既有規則 + 2026-10-01 實測(連結狀態不渲 input,表單的 props 到不了) | **AI 推導**(待辦總帳 N68 / N85) |
| 「按了之後自己變停用:焦點留在原處」(忙碌一律、disabled 在握著焦點時才改可聚焦停用;長相同原生停用;Tooltip 用的 aria-disabled 長相不變);更新表單送出成功後剛送出的值成為新基準;分頁 / 輪播 / 面板 / 輸入盒同族一併 | 從 WHATWG focus fixup、APG keyboard-interface 兩條慣例、React Aria / Primer / Ant / Fluent / Material Web / Ariakit 歸納(待辦總帳 N69) | **AI 推導**(「只在握著焦點時才改」的收窄是 AI 的綜合,不是任何一家原文);MUI 是反例 |
| 觸發欄位 + 它的彈出層 = 同一個欄位(開啟時焦點搬進浮層不算 blur) | React Aria useSelect(觸發鈕 blur 在選單開著時 return,<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/select/useSelect.ts#L244-L251>)/ useComboBox(<https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/combobox/useComboBox.ts#L269-L280>)、rc-select `getSelectElements` = 容器 + 彈出層(<https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L570-L573>)(待辦總帳 N83) | **AI 推導**,修的是 2026-10-01 實測到的誤報(必填錯誤在還沒選時就長出來) |
| `DialogContent` / `SheetContent` 預設記開啟者、沒有觸發點就還;開啟者住在選單裡 → 還給選單的觸發鈕 | W3C dialog 關閉後焦點、React Aria FocusScope、Radix 只還 Trigger 的根因(待辦總帳 OE29) | **AI 推導**(DS 層預設行為改變,影響所有 consumer 的受控對話框) |
| AgentPanel 輸入盒:textarea 握著焦點時按附件 × / + / 送出 / 停止焦點不動;鍵盤移除接力 → 下一顆 × → 前一顆 → textarea;移除接力三份收成 `lib/collection-removal-focus.ts` | combobox.spec.md 既有接力規則 + rc-select / MUI 擋 mousedown 的既有出處(待辦總帳 OE30) | **AI 推導**;「+ / 送出 / 停止也算同一個控件的零件」是同根延伸 |
| 「鍵盤移除接力」公開做法的介面(`fallback` 必填 —— 2026-11-29 公開前叫 `owner`,命名三重 test 改名、「公開名的命名三重 test」;`selector`、`removed` 可傳那一項裡的任何元素、落點看 visibility / disabled、傳了 `removed` 就只看它與容器、`fallback` 為 null 時退到接得住焦點的容器);第 5 條「落點跟著停靠點種類」;列 key 用 id;側欄的 fallback;「表格列」那一列(順序由協調者 2026-11-29 確認,一手見該節) | 下游工作區 11-27 回報 H15 / H19(逐字見該節)+ 工作區 11-29 回覆他們那一份的用法;既有規則 = combobox.spec.md / file-upload.spec.md / tree-view.spec.md N46 | **AI 推導**(工程介面;側欄 fallback 是 AI 依 W3C dialog「another element that provides logical work flow」的同一個想法推的,user 沒有逐字定過) |
| 第 6 條「從這一項開出來的浮層裡移除」:以浮層關閉後要回去的那一顆為準、交給浮層關閉那一步,落點取「同一顆在下一列」(待辦 BL-064) | W3C dialog「The invoking element no longer exists」+ APG keyboard interface「deleting an item from a list」(逐字見該節);React Aria FocusScope 找仍在 DOM 的替代 | **AI 推導**(W3C 只說「合理的替代」;「同一顆在下一列」是第 2、5 條的延伸) |
| DataTable 內建「焦點所在的列被移除後接力」,清空落在表格本身(根沒有 tabindex 時補 -1)(待辦 BL-062) | 協調者 2026-11-29 定的表格列順序 + AG Grid / MUI X / react-stately 三家都內建(一手見該節) | **AI 推導**(「表格本身」照待辦 BL-062 的標題;補 tabindex -1 是做法層) |
| 可打字的 DatePicker 收起日曆後焦點回輸入框(鍵盤路線;修前掉到 body) | 2026-10-01 重建這一批時實測(基準樹同樣掉到 body)+ 本節「沒有觸發點時一律還」 | **AI 推導**(同 Range 既有做法,待辦總帳 N86) |
| AgentPanel 改名對話框:打開沒改、清空名稱時「儲存」都停用,有字才可按;空白按 Enter 照舊報「名稱不可空白」、焦點留在欄位(2026-10-01 → 11-17 曾是「空白可按、按了報錯」,已由下欄兩列取代) | form-validation.spec.md「Submit Button 狀態」第二列(更新語意:沒改停用)+ 第三列(需要填的欄位只有一個:空白停用;出處與 user 原話見該列,B13 / B13c) | **規格落地**(兩列並用照 `use-form-validation.ts` 的組合;Enter 沿用既有行為,規格未另訂) |
| 「宣告 ≠ 處理」:守門留住的那一下派送完沒有控件認領 → 重新派、照常關(不困住);可聚焦的停用滑過 / 按住也與原生停用同色;浮層表單送出成功先跳 Toast 再關、建立表單打開時回空白 | 2026-10-07 獨立驗證抓到的三個缺陷(DataTable 欄被隱藏後 Esc 關不掉對話框、consumer 蓋掉 `onKeyDown` 同樣關不掉;忙碌鈕滑過變回原本的填色;浮層表單送出成功沒有提示)+ WCAG 2.1.2 No Keyboard Trap;Toast 那一條的出處同上方「送出成功一律用 Toast」列 | **AI 推導**(待辦總帳 N64 / N68 / N69);Toast 本身是 user 2026-10-01 的裁示,「先跳再關、打開時 reset」是 AI 的落地 |
| 收起動畫不延後焦點歸還(關閉的那一刻就還、淡出中 inert、卸載時不再搬) | 2026-10-21 r1b fields 獨立複驗 N1:T11(2026-10-13)讓 Popover 收起動畫真的會播之後,Esc 後 150ms 內按 Tab 被吃掉;main 沒有收起動畫,這幾格本來是對的 | **工程修正**(回到 main 的焦點結果,只改時機;還給誰沒變) |
| 工具列整條一站 + ← → / Home / End、Tab 一下離開(`Toolbar`、`BulkActionBar`) | **user 2026-12-19 附條件同意**,逐字:「「工具列要不要一律整條只停一次 Tab，再用方向鍵切換。」這個確保符合我們一致ds設計與言且不違背世界級的設計就照你建議」(BL-633 source[8]);條件查證 = AI 研究(本檔「工具列」節) | user 拍板(附條件,條件已查證成立) |
| 工具列頭尾不繞回、少於 3 顆退回 group、工具列裡不放自己用 ← → 的控件(避不開只放一個、放最後、整個算一顆)、↑↓ 不處理(單選分段的 ↑↓ 在組裡繞,見「工具列」節) | 不繞回 = 本檔 X2 既有條文;3 顆 = APG 原文;不放 ← → 控件 = APG 原文;↑↓ = Radix 水平工具列只認 ← → | **AI 推導**(套既有條文與 APG 原文;Fluent / Radix 預設繞回是可選項的另一邊) |

本檔 2026-09-24 版的規範引文皆為逐字,只記檔案路徑(上游 main 會漂移,不記行號);2026-09-25 新增的各節一律釘 commit + 行號。
