# tree-view.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/TreeView/tree-view.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## `selectable={false}` 的命名出處

規則留在 `tree-view.spec.md`「步驟導覽樹」。

- `selectable={false}` 的命名(預設 true,關掉 = 這一列不能被選):Ant Design TreeNode「selectable | Set whether the treeNode can be selected | boolean | true」([index.en-US.md#L104](https://github.com/ant-design/ant-design/blob/2d2d49cb6378b6b41c40cd331f63139017ced6e0/components/tree/index.en-US.md#L104))、PrimeReact TreeNode「Whether the node is selectable when selection mode is enabled.」([treenode.d.ts#L59-L61](https://github.com/primefaces/primereact/blob/5cd9b145ce7d8b498e745002624ba958f307897e/components/lib/treenode/treenode.d.ts#L59-L61));同一個概念 UI5 叫 `unselectable`([#L132](https://github.com/UI5/webcomponents/blob/57be0294dd4b7aada63dd4b57ef95b852bdfcbff/packages/fiori/src/SideNavigationSelectableItemBase.ts#L132))。DS 內 `DataTable` 的 `selectable` 是整張表開不開選取(表層級),同一個字同一個意思(能不能被選),只是層級不同。

## 點大步驟的文字:世界級逐條出處

規則留在 `tree-view.spec.md`「點大步驟的文字」。

- 世界級的同一套:有自己頁面的分類「When already on the category's page, we collapse it」、從別處點過去「we always expand」—— Docusaurus([Category/index.tsx#L241-L262](https://github.com/facebook/docusaurus/blob/021ee05058b2df769306dd717246bd5967f4845a/packages/docusaurus-theme-classic/src/theme/DocSidebarItem/Category/index.tsx#L241-L262));VS Code 左側活動列:面板沒開 → 點了打開,已開著 → 點了收起側欄([paneCompositeBar.ts#L813-L826](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L813-L826))。沒有自己頁面的大步驟「去第一個子步驟」(A2)是 user 的決定,不是照抄某一家:UI5 的同類父項點了只開合([#L134](https://github.com/UI5/webcomponents/blob/57be0294dd4b7aada63dd4b57ef95b852bdfcbff/packages/fiori/src/SideNavigationSelectableItemBase.ts#L134))。

## 連點保護:世界級逐條出處與 500 毫秒的推導

規則留在 `tree-view.spec.md`「連點保護」。

**為什麼要**:D 讓同一列的第二下意思跟第一下不同 —— 從別處雙擊沒有自己頁面的大步驟,第一下「到第一個子步驟並展開」、第二下就變成「已在裡面 → 收起」(右邊已換頁,樹上卻收著);在原地雙擊會「收起又打開」,閃一下。user 2026-10-07 的條件是「若世界級設計有擋就擋」,世界級有擋(下兩條);2026-10-21 確認頁 F5 問 TreeView 步驟樹「同一列 500ms 內連點只算一下」要不要留,user 回「好，照你建議」= 甲(留):
- 微軟 VS Code 活動列(就是「沒開就打開、開著就收起」的 D):同一顆圖示 300 毫秒內的第二下不理,原始碼註解「prevent accident trigger on a doubleclick (to help nervous people)」([paneCompositeBar.ts#L767](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L767)、[#L801-L806](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L801-L806))。
- 微軟 Windows 設計指引:「If an object doesn't support double clicks but users are likely to assume it does, interpret a "double click" as one single click.」並且「Use the system double-click speed to distinguish between single and double clicks.」([inter-mouse.md#L242-L246](https://github.com/MicrosoftDocs/win32/blob/e103fa4e8810bd8d42c4777e17081e24dbe62dbd/desktop-src/uxguide/inter-mouse.md#L242-L246))。微軟 Raymond Chen:「Because many users double-click everything.」;XP 開始鈕「ignores the second click. Otherwise, when people double-click the Start button, the first click would open the Start menu and the second click would dismiss it!」([The Old New Thing, 2004-10-15](https://devblogs.microsoft.com/oldnewthing/20041015-00/?p=37553))。
兩個條件缺一不可:WebKit(iPhone / iPad 上的每一個瀏覽器)手指**點一下**回報「第 1 下」(WebKit [WebPage.h#L1169](https://github.com/WebKit/WebKit/blob/b4363b9b36946b63017de1b6d8b8e924dbf23e56/Source/WebKit/WebProcess/WebPage/WebPage.h#L1169) `int clickCount = 1`、[WebPageCocoa.mm#L3290-L3296](https://github.com/WebKit/WebKit/blob/b4363b9b36946b63017de1b6d8b8e924dbf23e56/Source/WebKit/WebProcess/WebPage/Cocoa/WebPageCocoa.mm#L3290-L3296) 不傳次數、[EventHandler.cpp#L2168](https://github.com/WebKit/WebKit/blob/b4363b9b36946b63017de1b6d8b8e924dbf23e56/Source/WebCore/page/EventHandler.cpp#L2168) 直接取用);手指**快點兩下**時,只有頁面在那一點(或整個視窗)有在聽雙擊(`dblclick`)才會送出「第 2 下」(`handleDoubleTapForDoubleClickAtPoint` 送出次數 2 的按下與放開,[WebPageCocoa.mm#L3832-L3893](https://github.com/WebKit/WebKit/blob/b4363b9b36946b63017de1b6d8b8e924dbf23e56/Source/WebKit/WebProcess/WebPage/Cocoa/WebPageCocoa.mm#L3832-L3893);「有沒有在聽」= 從點到的元素往上找掛了 `dblclick` 的祖先,[LocalFrame.cpp#L1942-L1967](https://github.com/WebKit/WebKit/blob/b4363b9b36946b63017de1b6d8b8e924dbf23e56/Source/WebCore/page/LocalFrame.cpp#L1942-L1967);單點那條路只有自動化輸入、而且頁面有聽雙擊時才給 2,[WebPageCocoa.mm#L3530-L3541](https://github.com/WebKit/WebKit/blob/b4363b9b36946b63017de1b6d8b8e924dbf23e56/Source/WebKit/WebProcess/WebPage/Cocoa/WebPageCocoa.mm#L3530-L3541))。React 18 在根節點聽所有事件、雙擊也在內([DOMEventProperties.js#L130](https://github.com/facebook/react/blob/f1338f8080abd1386454a10bbf93d67bfe37ce85/packages/react-dom/src/events/DOMEventProperties.js#L130)、[DOMPluginEventSystem.js#L386-L398](https://github.com/facebook/react/blob/f1338f8080abd1386454a10bbf93d67bfe37ce85/packages/react-dom/src/events/DOMPluginEventSystem.js#L386-L398),v18.3.1),所以 React 頁面裡快點兩下**可能**回報 2,但那條路還有別的條件,**沒有在實機上量過**。結論:次數有時有、有時沒有,靠不住,只看次數等於沒擋 —— 所以要有時間判斷,跟 VS Code 一樣;只看時間又會忽略使用者調慢的雙擊速度。500 = Windows 預設雙擊時間(「the default double-click time of 500 milliseconds」,[nf-winuser-setdoubleclicktime.md#L62](https://github.com/MicrosoftDocs/sdk-api/blob/c12073e417d5780fe796278ada21b90cef1b0568/sdk-api-src/content/winuser/nf-winuser-setdoubleclicktime.md#L62))= Chromium 判斷連點的時間(`kDoubleClickTimeMs = 500`,[event_constants.h#L115](https://github.com/chromium/chromium/blob/147.0.7727.15/ui/events/event_constants.h#L115))—— 也就是系統眼中的「雙擊」;VS Code 的 300 比它短,間隔 300〜500 毫秒的雙擊系統仍算雙擊、300 會漏(AI 推導)。時間從**上一下**量起、每一下都更新:連續快點幾下都算同一串,跟系統數「第幾下」的方式一樣(Chromium 每一下都跟上一下比,[event.cc#L463-L488](https://github.com/chromium/chromium/blob/147.0.7727.15/ui/events/event.cc#L463-L488));VS Code 是從最後一次「有作用」的那一下量起(`lastRun` 只在沒被擋時更新,[#L803-L806](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L803-L806)),連續快點、總長超過它的時間窗時後面那一下會再動作,本 DS 不會。
**照實記下的殘留**(不是 bug,是這道保護的邊界):
- 兩下隔得比 500 毫秒久、而且系統沒把它算成雙擊 → 當成兩個動作:從別處「到那裡」之後再「收起」,或原地「收起」之後再「打開」。VS Code 也一樣:隔得比它的時間窗久的第二下照常動作([#L803](https://github.com/microsoft/vscode/blob/3dabe9b5512f025eb64934ce456f4867ec6a11c9/src/vs/workbench/browser/parts/paneCompositeBar.ts#L803))。
- 500 毫秒內**真的想**再點一次的人,第二下沒反應;要再等一下或改點展開箭頭 / 按 `←` `→`。VS Code 也接受這個代價。
- 展開箭頭不受保護:雙擊箭頭 = 開合兩次(箭頭本來就是「每點一下切一次」,W3C 與各家樹相同)。

## 步驟結果:逐項決定來源

規則留在 `tree-view.spec.md`「步驟結果」。

- 決定來源:列尾、只畫成功 / 失敗、沒做完不畫、圖示顏色沿用 FileItem、沒有自己頁面的大步驟收起畫彙總而展開不畫 —— user 2026-10-06 第 4 點「4. 照你建議，但我覺得下述非常奇怪：…」(「但」之後是對「有內容的大步驟」那一句的異議,由 10-07 第 2 點收斂成本段最後一句;原話全文見待辦總帳 T4);彙總 = user 2026-10-01 提的 AND(「我覺得收起來之後大步驟的狀態顯示是所有子步驟的and 運算結果就夠了吧？仔細研究世界級的設計，看到底要怎樣，確認我說是否正確」),再加上「還沒有結果」那一種(沒給的永遠不會被算成成功);有自己頁面的大步驟只畫自己、展開收起不變 —— user 2026-10-07「2. 我覺得是這樣…」(全文見上方「兩種大步驟」)。

## 灰底代顯與「有自己頁面的大步驟不代顯」的世界級逐條出處

規則留在 `tree-view.spec.md`「步驟結果」。

- 世界級的同一做法(收起的父項替藏起來的目前項亮起,父項沒有自己的頁):Primer NavList `active={!isOpen && containsCurrentItem}`([NavList.tsx#L273](https://github.com/primer/react/blob/c4189aa896eaf53b7ce41a71150df10d757732f1/packages/react/src/NavList/NavList.tsx#L273))、Carbon SideNavMenu `hasActiveDescendant(children) && !isExpanded`([SideNavMenu.tsx#L102](https://github.com/carbon-design-system/carbon/blob/35ba5d638be2075bd4b65805a29fe6a7ad490491/packages/react/src/components/UIShell/SideNavMenu.tsx#L102))、Fluent Nav `selected = selectedCategoryValue === value && !open` 且 `aria-current`([useNavCategoryItem.tsx#L90-L92](https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-nav/library/src/components/NavCategoryItem/useNavCategoryItem.tsx#L90-L92))。(Carbon TreeView 的同類指引講的是**有自己頁面**的父項,見下方「已知代價」。)
- **有自己頁面的大步驟不代顯,與下面兩家不同 —— 但世界級沒有共識**(2026-10-07 複審查到這兩家;同日再查 12 套,行為照 user 10-06 / 10-07 的決定,沒有改):
  - Carbon TreeView:父項(branch node)可以被選 ——「To select a branch node the user can click anywhere on the node excluding the caret icon bounding box.」([usage.mdx#L280-L283](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/tree-view/usage.mdx#L280-L283)),也就是`tree-view.spec.md`說的「有自己頁面」;同一頁又寫「If the branch node of a selected child node is collapsed, the parent node should inherit the selected state so the user does not lose the context of what is selected, even if it is out of view.」([#L240-L242](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/tree-view/usage.mdx#L240-L242))—— 收起時代顯。
  - Docusaurus 側欄:有自己頁面(`href`)的分類,只要目前那一頁在它底下就標成 active(`isActive(item.href, activePath) || containsActiveSidebarItem(item.items, activePath)`,[docsUtils.tsx#L164-L180](https://github.com/facebook/docusaurus/blob/021ee05058b2df769306dd717246bd5967f4845a/packages/docusaurus-plugin-content-docs/src/client/docsUtils.tsx#L164-L180);套用在分類連結上 `'menu__link--active': isActive`,[Category/index.tsx#L199](https://github.com/facebook/docusaurus/blob/021ee05058b2df769306dd717246bd5967f4845a/packages/docusaurus-theme-classic/src/theme/DocSidebarItem/Category/index.tsx#L199)、[#L283](https://github.com/facebook/docusaurus/blob/021ee05058b2df769306dd717246bd5967f4845a/packages/docusaurus-theme-classic/src/theme/DocSidebarItem/Category/index.tsx#L283))—— 收起、展開都標。
  - 反例(父項同樣有自己的頁,收起後只有目前那一列帶標示、父項不接手):Primer TreeView `aria-current={isCurrentItem ? 'true' : undefined}` 只看自己([TreeView.tsx#L393](https://github.com/primer/react/blob/da3be09cc9b28cd95e9117db0a422ab08a7e37b2/packages/react/src/TreeView/TreeView.tsx#L393));Ant Design Tree(rc-tree)`selected: selectedKeys.indexOf(key) !== -1` 只看自己的 key([treeUtil.ts#L396](https://github.com/react-component/tree/blob/b31625a1c219c980056d473fe189dfa4334c2712/src/utils/treeUtil.ts#L396))。同日共查 12 套「父項有自己的頁」的實作:依實作只有 Docusaurus 與 VitePress 兩個文件站框架會標,而且用比目前那一頁弱的樣式;上面 Carbon 那句只寫在規範、它的元件沒有做;其餘多數不標,另一套不讓這種父項收起(逐套出處與行號記在待辦總帳 T3)。所以「不代顯」是世界級做法之一,不構成違背;`tree-view.spec.md`「不代顯」來自 user 2026-10-06「2. 我覺得每種做法都有缺點，不如此情境收起後不代顯」與 10-07「2. 我覺得是這樣,確保不違背世界級的設計…」。

## 鍵盤導覽:2026-09-26 統一三格的經過與逐格出處

規則留在 `tree-view.spec.md`「鍵盤導覽」。

**2026-09-26 統一成側欄做法的三格**(批次細節 X4 / X6 / X7,待辦總帳〇節「09-26 同意清單回覆」,user 逐字:「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」):按鈕上 `Home` / `End` 原本不處理 → 換到第一 / 最後一列(X4);選單鈕上 `↓` 原本讓給按鈕開選單 → 換下一列(X6;同 `packages/design-system/src/components/Sidebar/sidebar.spec.md`「方向鍵整串歸清單」);按鈕上 `Shift+Tab` 原本先落回這一列、要按兩下 → 一下離開(X7,這一格原本就違反 B9「Tab 一下離開」)。
**決定來源**:總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` B9,user 原話「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」(附條件同意;條件經研究查證成立,同帳 A1)。與選單的同一套說法:Tab 換到下一區、方向鍵在區塊裡移動。
**一手依據**(路線本身;以下各格的細節 = AI 依這些來源對齊,不是 user 逐格裁示):
- 滑過才出現的東西用方向鍵走到、整組只佔一站:W3C grid [grid-pattern.html#L158](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L158)、[keyboard-interface-practice.html#L264](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L264)
- 樹狀表格的 `→`(收著先展開、展開後進列)、最右一格 `→` 不動、第一格 `←` 回列:[treegrid-pattern.html#L66-L80](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treegrid/treegrid-pattern.html#L66-L80)
- Adobe 正式版樹預設「方向鍵進列」:[s2 TreeView.mdx#L391](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/dev/s2-docs/pages/s2/TreeView.mdx#L391);它的樹是 `treegrid`:[useTree.ts#L57](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tree/useTree.ts#L57);`→` 進列裡的按鈕、`↓` 換列、Tab 直接離開:[GridList.test.js#L1118-L1129](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/GridList.test.js#L1118-L1129)
- **AI 推導**(研究沒有明文要求的兩格):`←` 在收著 / 葉節點上回上一層 —— 樹的語意,Adobe 同([useGridListItem.ts#L501-L519](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/gridlist/useGridListItem.ts#L501-L519));W3C 樹狀表格原文在這兩種列上是「不動」(#L78),本 DS 沿用樹的行為;按鈕上 `↑` / `↓` 換列 —— Adobe 方向鍵模式([useGridListItem.ts#L298-L309](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/gridlist/useGridListItem.ts#L298-L309))。2026-09-26 前還有第三格「選單鈕的 `↓` 讓給按鈕」(對照微軟 Fluent 樹的例外 [useTreeItem.tsx#L201](https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-tree/library/src/components/TreeItem/useTreeItem.tsx#L201)),已依 X6 統一成側欄做法(換下一列),理由是同一個 DS 裡「列上有小按鈕的一串」只有一張按鍵表。
- 判定與執行 = `packages/design-system/src/lib/roving-list-keyboard.ts`(2026-09-26 由本元件的 `tree-keyboard-route.ts` 與 Sidebar / FileUpload / Command 四份合一),本元件只讀樹自己的狀態(哪一列、展開與否、上一層)與重排。判定表 `scripts/tests/test-roving-list-keyboard.mjs`(全宿主)+ `scripts/tests/test-tree-keyboard-route.mjs`(樹專屬格,含舊路線對照組);瀏覽器量測 `scripts/gates/browser/tree-view-keyboard-route-invariant.mjs`(R3 = X7、R4 = X4)。鍵盤處理掛在捕獲階段(同 Sidebar),所以選單鈕自己的 `↓` 搶不到。

## 列上按鈕:每列一致與出現寫法的修正經過(2026-09-25 / 12-06 / 12-10)

規則留在 `tree-view.spec.md`「Hover-only Inline Actions」。

**Uniform 規則**:同一棵樹每一列滑過出現的操作都一樣(停用列例外、狀態型按鈕常駐;判準與出處只住 `packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」第一段,2026-12-06 BL-272 起取代原本的「同類型 node 一致」)。樹這邊的落地:
- **1 個 shortcut**(如 ＋ 新增子頁):每一列都有才放在列上,只有某些 type 能用 → 收進 ⋯(2026-12-06 前是「只支援的 type 有,但同 type 統一」,資料夾有 ＋、檔案沒有 = 同一棵樹滑過有的列多一顆)
**宣告式 API**(對齊 `inline-action.spec.md` + `SidebarMenuButton.inlineActions`):`inlineActions: InlineActionConfig[]` + `actionsReveal: false | "hover"`(預設 `"hover"`,鍵盤 focus-visible 也顯)。內部用 `<ItemInlineAction>` helper 渲染,consumer **不可手刻 button JSX**(canonical 在 `item-anatomy.tsx`,共用 size 查表 / Tooltip / hover bg / aria)。Hover-reveal 用 `ItemSuffix hoverReveal hoverGroup="tree-item"`(`item-anatomy.tsx`:收起 = `hover-reveal-collapsed` 寬 0 不佔位,`group-hover/tree-item` 與 `group-has-[:focus-visible]/tree-item`(焦點在列上的按鈕)時掛 `hover-reveal-expanded` 回到內容寬 + 不透明)+ 列本身拿到鍵盤焦點時另掛 `group-focus-visible/tree-item:hover-reveal-expanded`(2026-09-25 列改為真焦點後補,總帳 B9;`tree-view.tsx` 動作格)。只掛 `opacity-100` 會是一顆寬 0 的透明鈕(2026-12-10 BL-379 L-15 更正,修前本句寫 `opacity-100`)。不用 `group-focus-within`(滑鼠點過會永久顯示)。鍵盤怎麼走到這些按鈕見「鍵盤導覽」。

## 拖曳視覺與結構安全的修正經過

規則留在 `tree-view.spec.md`「Drag and Drop」。

**視覺**(2026-05-06 v14.5 SSOT 抽 `lib/drag-visual.ts`):被拖 node 原位 `opacity-disabled`(45%)半透明殘影 / before-after drop indicator 為 2px primary 細線(`bg-primary` `h-0.5`,left 跟 indent 深度)/ inside drop target `bg-drop-target` 全行背景 / DragOverlay ghost = icon + label,外殼(不透明底色、邊框、圓角、浮層陰影)只住 `lib/drag-visual.ts` 的 `dragGhostClass`,`tree-view.spec.md`不重述值(跟 surface 拉開的視覺距離靠 shadow 不靠 opacity;半透明只用在上述原位殘影)。2026-12-11 前這裡寫「不透明 `bg-surface`」、程式另寫 `rounded-lg`:深色主題的 `bg-surface` 是 8% 白,不是不透明;拖影不是浮層外殼,圓角照 `packages/design-system/src/tokens/radius/radius.spec.md`「四檔」的「其餘」4px(BL-380 H-03 / L-03)。**TreeView 是 DS 內最早 codified 的 drag canonical**,DataTable row drag + column reorder 都 inherit 此 pattern via `drag-visual.ts` SSOT module。視覺校驗見 story `DragAndDrop`。
**結構安全(2026-07-14 修)**:`handleDragOver` / `handleDragEnd` 有 descendant guard(`isInSubtree`)——drop target 落在被拖 node 自己的子樹內時視同無效目標(原實作只擋 `over.id === active.id` 未擋 descendants,會發出 `targetId ∈ source 子樹` 的非法事件;consumer 按 remove→insert 實作時整個子樹會靜默消失)。鍵盤重排路徑共用同一 guard。

## 鍵盤重排播報句的修前寫法

規則留在 `tree-view.spec.md`「鍵盤重排(2026-07-14 v1)」。

- **SR 播報**:TreeView 自有 sr-only `role="status"` polite live region(消費 `packages/design-system/src/components/Command/command.tsx` `CommandEmptyStatus` 先例;單一節點覆寫式更新,快速連按只播最新)。文案 zh-TW 預設(「已將『X』移到『Y』之後,第 n 項,共 m 項」/「已移動項目『X』到『Y』底下,第 n 項,共 m 項」/「已在最上方」等)。**換了上層(移入、移出、指標拖進或拖出資料夾)一律念同一句** `packages/design-system/src/lib/drag-announcements.ts` `movedToParent`「已移動項目『X』到『Y』底下 / 到最上層,第 n 項,共 m 項」,與 DataTable 樹狀搬移同一句、不分指標或鍵盤(2026-12-06 BL-250 乙,user「可以，TreeView 和 drag-announcements 的 BL-250 照乙進 160」;修前移入念「已將『X』移入『Y』」、移出念「已將『X』移出到『Y』之後,第 n 層」、指標拖進資料夾念「已移動項目『X』到『Y』」;同類做法 dnd-kit 樹狀範例巢狀放下念「was dropped under {上層}」https://github.com/clauderic/dnd-kit/blob/master/stories/3%20-%20Examples/Tree/SortableTree.tsx),`reorderAnnouncements` prop per-key 覆寫,沒給的鍵看 I18nProvider `tree-view.<鍵>`(2026-12-01 起,BL-087),含 `instructions` sr-only 操作說明(tree 容器 `aria-describedby` 指向,僅 `draggable` 渲染)。那一列沒有任何字時不念 id、改念「項目」(研究 158 D2 甲「永不念 id」【AI 推導 2026-12-01】)。播報為 optimistic(事件發出即播,假設 consumer 依約 reorder);移入原本收合的 folder 時序數不可知,播報省略序數。

## 搬移不走「Move → 對話框」的逐條出處

規則留在 `tree-view.spec.md`「點得到的替代路徑」。

- **為什麼不是「Move → 對話框」**:Atlassian 的拖放設計準則對樹寫的是 ⋯ 裡放一個 Move、開對話框選位置(「However, for tree items, you add a `"move"` item to the more menu dropdown, and that `"move"` item should trigger a Modal.」,https://github.com/atlassian/pragmatic-drag-and-drop/blob/d5913ed39fcfddf52c3d6f5a7c61acd0900a9d82/packages/documentation/constellation/08-design-guidelines/index.mdx );Primer 的拖放無障礙準則也建議以對話框完成搬移(「Suggested ways include keyboard-specific dragging, click-and-drag, and dialogs to complete moving item(s).」,https://primer.style/accessibility/patterns/drag-and-drop )。四項 = 上一點 user 原話的「樹選乙」;「移到…」對話框是甲,原話「甲可列進暫緩的待辦」。理由:TreeView 只認得畫出來的列(收起的子樹不掛載,`tree-view.tsx` registry),對話框要列出整棵樹的上層候選得先新增資料 API;四項與鍵盤重排一一對應,現有資料就做得到。代價照實記:跨很多層搬要點很多下。

## 單一 Tab 停靠點:2026-09-25 撤回原句

規則留在 `tree-view.spec.md`「A11y 預設」。

2026-09-25 撤回原句「按鈕是各自獨立的 tab stop(對齊 GitHub / VS Code 檔案樹『row action 可 Tab』慣例)」:查證後 GitHub 的樹列按鈕根本不讓 Tab 到([TreeView.tsx#L843-L875](https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/TreeView/TreeView.tsx#L843-L875)),VS Code 只有**目前那一列**的按鈕走得到([listWidget.ts#L609-L659](https://github.com/microsoft/vscode/blob/d2dacb76b2f5c1cafcf24dc3c1906e6f4f47918e/src/vs/base/browser/ui/list/listWidget.ts#L609-L659)),那句「對齊」不成立;舊做法在「工程團隊樹」要按 5 下 Tab 才出得去,而且走過的全是別列的按鈕(總帳 B9 / C3)。
