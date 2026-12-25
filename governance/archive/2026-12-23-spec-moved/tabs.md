# tabs.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Tabs/tabs.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## Root 為什麼是可收縮的 flex container

規則留在 `tabs.spec.md`「內部結構」。

**Root 是可收縮的 flex container(2026-09-12)**:`Tabs` Root 帶
`flex min-h-0 data-[orientation=horizontal]:flex-col data-[orientation=vertical]:flex-row`。
原本是裸 Radix Root(`display: block` + `min-height: auto`),在**高度受限的 flex column 容器**裡會斷鏈:
Dialog / Sheet 的契約是 header/footer `shrink-0` + Body `flex-1 min-h-0` → 空間不夠時 body 內捲
(`dialog.spec.md`「內容溢出走 body 捲動」)。只要中間夾一層不能收縮的 wrapper,那層就把整包內容
原樣頂出容器 —— 2026-09-12 user 截圖的「dialog body 內容超出容器」正是這個(204px 的 dialog 裡 Tabs Root 撐到 271px)。
Root 自己成為可收縮的 flex column 之後,這條鏈在任何容器裡都自然接上,consumer 不需要記得加 class。
**不受限的容器裡幾何完全不變**:`flex: 0 1 auto` 的 basis 仍是內容高度,已逐 story 比對 23 支含 Tabs 的
`root` / `tablist` / `tabpanel` 邊界框,Δ=0。

## inlineAction 為什麼移到 tablist 外、滑過與點擊範圍的修法

規則留在 `tabs.spec.md`「內部結構」。

- `inlineAction`（2026-05-21 加）拆分 click target：點到 inlineAction 走它自己的 handler 不切 tab；典型如「『更多 ▾』tab 後綴點開 overflow dropdown 不切 tab」。**DOM 結構(2026-07-18 決策1 axe 正規修)**:inlineAction **portal 到 `TabsList` 的 overlay 層(`role=tablist` 之外的 sibling div)**,以 trigger 的量測座標(viewport-relative,涵蓋 none/scroll/menu)定位在 trigger 右緣預留的 paddingRight 區。**為什麼不放 tablist 內**:`role=tablist` 只能擁有 `role=tab`(ARIA required-children);inlineAction(`button[aria-haspopup]`)DOM-在 tablist 內會觸發 axe critical,故 portal 出去。trigger 本身仍在 tablist 內(底層 primitive 的 roving focus 要求 trigger 為 List React 子代)。兩次 axe 修正的演進 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。**代價(da3 決策清單第 1 題 AI 建議時已寫明「移出去後用鍵盤 Tab 的順序會變」,記為 user 接受、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)**:鍵盤 Tab 序 = 全部 tab 之後才到 action(action 現為 overlay 內獨立 tab stop)。click 天然分流(action portal 出 trigger 子樹,不冒泡)。

  **可視 viewport 契約(2026-08-02 regression fix)**:實際 viewport = overlay 與 trigger 所有 overflow-clipping ancestors 的交集。trigger 完全不相交時不 render action；部分相交時僅在 canonical trailing action slot 完整可見才 render。**禁 clamp** action 到 viewport 內，否則會侵入 label/suffix 並破壞 canonical 8px content→action gap。consumer `style` 可合併其他 key，但不可覆寫該 padding reservation。

  **指標在 inlineAction 上時(巢狀 hover,2026-09-25)**:tab **保留**自己的 hover 字色(`foreground`),action **再亮**自己那一層;停用的 tab 仍是 `fg-disabled`。依據是 user 在 AI 出的 D3-2a 那一題(『滑鼠滑到可點卡片(如檔案卡)裡的按鈕上時,卡片本身的滑過狀態?』)選了 AI 列的選項『卡片保留、按鈕再亮一層 (Recommended)』(2026-09-25;取代 AI 先前草擬、未進 repo 的全 DS 模型「只亮最裡層」;套到 Tabs 是 AI 依此推導)。action 被 portal 到 tablist 外,CSS 對應不到是哪個 trigger,所以由 action 外層 span 的**原生** `mouseenter` / `mouseleave`(依 DOM 樹判定,與 `:hover` 同進同出、不分指標種類 —— 觸控點一下也標,點到別處才撤,同 `hover:` 在所有裝置生效,BL-006 2026-12-04;之前用 pointerenter / pointerleave 並略過觸控)在 trigger 上標 `data-action-hover`,trigger 的 `data-[action-hover]:text-foreground` 讀它。

  **action 外層只有 action 本身接指標(2026-09-26,待辦總帳 N53②)**:portal 出去的外層 span 與 trigger 同高(垂直置中 action 用),但 action 只有 icon 高 —— 預設 sm(32px 高的 tab、16px 的 action)時 span 上下各多出 8px。先前那兩塊接指標:指到時分頁字變深(上一段的巢狀滑過標記),點下去卻不切分頁,正是 `packages/design-system/ds-canonical/references/hit-area-canonical.md` 要防的「看到亮起來卻點不到」。現在外層 span `pointer-events-none`、只有它的直接子元素(action)`pointer-events-auto`:上下兩塊落回底下的 trigger —— 那裡本來就是 trigger 右緣預留的 paddingRight 區(上方 `inlineAction` 條),點了切分頁、滑過由 trigger 自己的 `hover:` 變色,顏色與先前相同,只有游標與點擊結果改變。巢狀滑過不受影響:原生 `mouseenter` / `mouseleave`(上一段)依 DOM 樹送到祖先,指標進出 action 時外層 span 照樣收得到。

  **⚠️ ARIA required-children 鐵律(泛化,防同類 regression)**:任何 composite widget 容器(`role=tablist` / `listbox` / `menu` / `radiogroup` / `tree`)只能擁有其 required child role;要在容器「格子」旁塞獨立互動 element(action / dropdown trigger)時,**必 portal 出容器 DOM 子樹 + 量測定位**(aria-owns 不可行:axe required-children 計 DOM-owned 子代,不因 aria-owns 排除)。對齊 WAI-ARIA 規範各 composite role 的「Allowed Accessibility Child Roles」(舊版稱 Required Owned Elements;例:`tablist` 只允許 `tab`)([來源](https://github.com/w3c/aria/blob/f894ef467d1b68b5879fd7b92d362e233843e7c8/index.html#L1177-L1182)、[來源](https://github.com/w3c/aria/blob/f894ef467d1b68b5879fd7b92d362e233843e7c8/index.html#L10496-L10497))。

## ⌄ 面板可由產品換的來源與範例

規則留在 `tabs.spec.md`「Overflow 模式」。

⌄ 打開的東西預設是上面那份分頁清單(DS 畫)。產品要換成自己的面板(例:可排序的檢視清單 + 底部「新增檢視」)時傳 `renderOverflowMenu`:點 ⌄ 改開一個 Popover(`PopoverContent width="hug"`、`align="end"`,寬度由面板內容決定,同 DataTable 工具面板的殼;殼的選法、`select` 不自動關面板、面板讀屏名稱 = ⌄ 的讀屏名稱,這幾點是【AI 推導】),內容 = 這個函式的回傳。函式拿到 `{ items, value, select, close }`:`items` 是全部分頁(value / 名稱 / 停用,順序同畫面)、`select(value)` 與直接點分頁同一條(選中一改,「選到就露出來」置中;不關面板)、`close()` 關面板、焦點回 ⌄。面板的讀屏名稱 = ⌄ 的讀屏名稱。不用 DropdownMenu 裝產品內容:選單(`role=menu`)裡只能放選單項,產品面板常有拖曳把手、建立列這類不是選單項的東西。依據:user 2026-11-29 核准「「1 可以、2 乙」」(1 含「⌄ 面板內容可由產品換」);需求出處是下游產品的檢視面板設計(2026-11-28 回報:面板列出全部檢視、可拖曳排序、底部「新增檢視」)。2026-11-29 這一版只開接口;0.1.0-beta.160 起 DS 有可排序清單元件 `SortableList`(`packages/design-system/src/components/SortableList/sortable-list.spec.md`,待辦 BL-078):展示「專案檢視分頁」的面板用它組(照 DataTable「欄位顯示」面板的形狀:標題列 + `SortableList`(只有它捲動;列可點、目前的檢視標選中)+ 固定在底部的「新增檢視」),與兩個表格面板同一個元件;不傳 `renderOverflowMenu` 時 ⌄ 的行為與樣式不變。

## 新增鈕放哪裡的對照

規則留在 `tabs.spec.md`「尾端插槽(`endContent`,2026-11-29)」。

**世界級對照**(新增鈕都緊接分頁、在分頁清單之外或溢出時另放;溢出時「更多」與新增鈕的先後兩家都是新增在後,本 DS 依 user 上句放在 ⌄ 左邊):
- Ant(rc-tabs):新增鈕緊接最後一個分頁;有溢出時這一顆藏起來(`visibility: hasDropdown ? 'hidden' : null`),改畫在「更多」之後([來源](https://github.com/react-component/tabs/blob/822d74dd7c706777b1dcd47eacdf1f1be555e57e/src/TabNavList/index.tsx#L646-L656)、[來源](https://github.com/react-component/tabs/blob/822d74dd7c706777b1dcd47eacdf1f1be555e57e/src/TabNavList/OperationNode.tsx#L236-L238))
- Polaris:`canCreateNewView`「Whether to show the add new view Tab.」,新增鈕畫在分頁清單 `<ul>` 之外、緊接它後面([來源](https://github.com/Shopify/polaris/blob/26a9f07e47e832d8b0b3b02b525f57c9263940b6/polaris-react/src/components/Tabs/Tabs.tsx#L46-L47)、[來源](https://github.com/Shopify/polaris/blob/26a9f07e47e832d8b0b3b02b525f57c9263940b6/polaris-react/src/components/Tabs/Tabs.tsx#L598-L602))
- Carbon:「Keep the trigger close enough to the new tab to associate the add action with the new tab item.」([來源](https://carbondesignsystem.com/components/tabs/usage/))

## 拖到邊緣自動捲的對照

規則留在 `tabs.spec.md`「拖曳排序(`enableReorder` + `onReorder`,2026-12-01)」。

**邊緣捲動的世界級對照**(M26;一致做法 = 拖到可捲容器的邊緣附近就自動捲,越近越快;DS 不另寫,用 dnd-kit 內建):dnd-kit `const defaultThreshold = {`、`x: 0.2,`(容器寬 20%,[來源](https://github.com/clauderic/dnd-kit/blob/master/packages/core/src/utilities/scroll/getScrollDirectionAndSpeed.ts));React Aria `const AUTOSCROLL_AREA_SIZE = 20;`(邊緣 20px,[來源](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/dnd/useAutoScroll.ts));Atlassian Pragmatic drag and drop「Elements that are registered for auto scrolling will be scrolled as a user drags close to the edges of the element.」([來源](https://atlassian.design/components/pragmatic-drag-and-drop/optional-packages/auto-scroll/about))。分頁列的拖曳本身:Ant Design 的可拖曳分頁範例同樣是 dnd-kit `horizontalListSortingStrategy` + 指標移動門檻(`activationConstraint: { distance: 10 }`),但只有指標、沒有鍵盤([來源](https://github.com/ant-design/ant-design/blob/master/components/tabs/demo/custom-tab-bar-node.tsx));本 DS 依 drag-canonical.md invariant 6 補鍵盤。

## 移動分頁的鍵位對照

規則留在 `tabs.spec.md`「拖曳排序(`enableReorder` + `onReorder`,2026-12-01)」。

**鍵盤鍵位的世界級對照**(M26,一手原文三家一致 = Ctrl+Shift+Page Up / Page Down 把目前的分頁往左 / 往右移一格):Chrome 說明頁「Move tabs right or left: Ctrl + Shift + PgUp or Ctrl + Shift + PgDn」(Windows & Linux 與 Mac 兩節同一句,[support.google.com](https://support.google.com/chrome/answer/157179));Firefox `case event.DOM_VK_PAGE_UP:` … `if (ctrlShift) { return ShortcutUtils.MOVE_TAB_BACKWARD; }`、PAGE_DOWN → `MOVE_TAB_FORWARD`([ShortcutUtils.sys.mjs](https://github.com/mozilla/gecko-dev/blob/master/toolkit/modules/ShortcutUtils.sys.mjs#L359-L374));VS Code「Move Editor Left ⌘K ⇧⌘← (Windows, Linux Ctrl+Shift+PageUp)」/「Move Editor Right … Ctrl+Shift+PageDown」([Default keyboard shortcuts](https://code.visualstudio.com/docs/reference/default-keybindings))。macOS 上 VS Code 另用 ⌘K 和弦,Chrome 與 Firefox 仍是同一組 —— 本 DS 只收 Ctrl+Shift+Page Up / Page Down【AI 推導 2026-12-01】。焦點在頁面裡的分頁上時,頁面先收到這一下、`preventDefault` 後瀏覽器自己的「移動分頁」不動【AI 推導;Firefox `_handleKeyDownEvent` 開頭「Skip this only if something has explicitly cancelled it.」,[tabbrowser.js](https://github.com/mozilla/gecko-dev/blob/master/browser/components/tabbrowser/content/tabbrowser.js#L6903-L6911)】。

## enableReorder / onReorder 的命名依據

規則留在 `tabs.spec.md`「拖曳排序(`enableReorder` + `onReorder`,2026-12-01)」。

**命名**(AGENTS.md「命名與語言一致性」三重 test;【AI 推導 2026-12-01】):(1) DS 既有詞彙 = DataTable 的開關 `enableColumnReorder` / `enableRowDrag` 與回呼 `onColumnReorder` / `onRowReorder`(`packages/design-system/src/components/DataTable/data-table.tsx`);分頁列只有一種東西可排,所以不帶名詞 → `enableReorder` / `onReorder`。(2) 外部同名:React Aria 拖放選項 `onReorder?: (e: DroppableCollectionReorderEvent) => void;`([dnd.d.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@react-types/shared/src/dnd.d.ts#L232))、Motion `Reorder.Group` 的 `onReorder: (newOrder: V[], moved: V) => void`(收到整份新順序,同本 DS;[Group.tsx](https://github.com/motiondivision/motion/blob/main/packages/framer-motion/src/components/Reorder/Group.tsx#L61));開關前綴 `enable*` 同 AG Grid `enableAdvancedFilter?: boolean;`([gridOptions.ts](https://github.com/ag-grid/ag-grid/blob/latest/packages/ag-grid-community/src/entities/gridOptions.ts#L813))。(3) 全 DS(範例以外)`enableReorder` / `onReorder` 只有這裡;Tabs 展示「專案檢視分頁」⌄ 面板範例的 `onReorder` 同義(收到整份新順序)。

## 焦點框位置往外借的 4px

規則留在 `tabs.spec.md`「寬度行為」。

**借出去的 4px 在元件盒子外**:第一個 trigger 往左借的 4px 落在 TabsList 左邊(往左的溢出不會產生捲動);溢出模式的捲動容器左右都外推 4px —— 放進**右側沒有內距的捲動容器**時,右邊這 4px 會讓那個容器多 4px 可捲寬度。DS 內放 Tabs 的容器(ChromeHeader `tabsSlot`、Dialog / Sheet / Popover 的 body)都有內距或裁切,不受影響;產品自己的捲動容器請留內距。借出 / 外推的 4px 仍接指標:每個 trigger 的滑過 / 點擊範圍左右各比字多 4px(第一個 trigger 伸到 TabsList 左邊 4px)。在 TabsList 外單獨套用公開出口 `tabsTriggerVariants` 時沒有這個值(CSS 讀它一律帶後備值 0),畫面與補之前相同、選中底線照常,但框也照舊壓字。【AI 推導,2026-11-27】

## 焦點框離字 2px 的依據與對照

規則留在 `tabs.spec.md`「寬度行為」。

**為什麼框內緣要離字至少 2px**:WCAG 2.4.7 / 2.4.11 / 2.4.13 都沒有「框不能壓到元件自己的字」這一條,依據是 DS 自己的判準 —— user 2026-09-23 在日期格焦點框 C / D 兩案之間選 D 的理由:「我會想要選D,因為 c的白線幾乎要切到文字了，你覺得呢？」(`focus-canonical.md`「這條規則的來源總帳(M36)」逐字);D 案每邊淨空 2px(`focus-canonical.md`「填色元素上的內描邊」)。2px 這個縫與全域往外框的縫同一個 token `--stack-gap`(`tokens/uiSize/uiSize.css`)。同一種做法(內距 + 底線貼字寬 + 整排借回)Atlassian 也這樣做:分頁左右 8px 內距、選中底線兩端各縮 8px、整排往左借 8px,原文「._rmpau2gc [role=tab]{padding-inline-start:var(--ds-space-100,8px)」「._1jjcu2gc [role=tab][aria-selected=true]:after{inset-inline-start:var(--ds-space-100,8px)」「._ahbqx0bf{margin-inline-start:var(--ds-space-negative-100,-8px)」([來源](https://cdn.jsdelivr.net/npm/@atlaskit/tabs@21.3.1/dist/esm/components/tab-list.compiled.css))。本 DS 取 4px 而不是 8px:只補到框不壓字所需的最小寬度(框 2 + 縫 2)—— 往外借的寬度、溢出模式捲動容器外推的範圍、滑過 / 點擊範圍多出的寬度都跟著最小(取 8px 時這三樣都是兩倍,零位移照樣做得到)。【AI 推導】

## TabsList 跨滿父容器的來源與對照

規則留在 `tabs.spec.md`「寬度行為」。

**TabsList 容器寬度(2026-06-12 commit `4812e57d` 記為 user 拍板、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導;解當時規格寫跨滿、程式是 `w-fit` 的不一致)**:**跨滿父容器**(none 模式 `w-full`;scroll/menu 模式 inner list `min-w-full` 保留溢出成長)——底線連成整條、右端達內容區邊緣,與「跨父容器寬度、與 header border 對齊」的角色定義一致(對齊 Ant nav `left:0;right:0` 底線 / Primer UnderlineNav;shadcn 預設是 pill 式,另有 `line` 變體但 TabsList 仍是 `w-fit` 不跨滿,不適用)。Trigger 本身仍 hug content(上段不變)。**左右邊距 ownership**:TabsList **不自加水平 padding**——邊距由容器的 `--layout-space-loose` gutter 提供(standalone = 父容器 padding;經 header tabsSlot = header 注入,W2 lockstep),故 tab 左緣永遠對齊兄弟內容左緣([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L417-L431)、[來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L14)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tabs.tsx#L28-L33))。

## header 注入的內距加在哪一層的經過

規則留在 `tabs.spec.md`「寬度行為」。

**header 注入的內距加在哪一層**(2026-11-29;【AI 推導】user 的原話是問句(見 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段 Header Canonical W2 v1–v5 歷史錨的 v5 列),做法 = 讓 header 裡的分頁列與獨立使用同一套幾何):Tabs 在要吃內距的那一層標 `data-tabs-inset`(`tabs.tsx` `TABS_INSET_ATTR`)—— none 模式(沒有尾端插槽)是 TabsList 本身(灰線是它的 border、要跨滿);scroll / menu 模式與有尾端插槽時是**分頁列最外層**,內距落在捲動區、⌄、尾端插槽、左右箭頭**外面**,灰線(`TabsOverflowBaseline`,貼 padding box)照樣跨滿到 header 邊。結果與獨立使用同一套幾何:⌄ / 尾端插槽 / 右箭頭右緣離 header 邊一份 loose、捲動區撐到邊(下一段)、最後一個字到 ⌄ = 一份 loose(修前一律注入在 TabsList 的樣子 = 同一段 W2 歷史錨的 v4 列;本處原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出(標準與寬鬆密度;對照組把內距搬回 TabsList 必紅)。

## 溢出模式的捲動區撐到邊:修前量測與六家對照

規則留在 `tabs.spec.md`「寬度行為」。

**溢出模式的捲動區撐到邊、兩端內距放進捲動內容**(2026-12-17 BL-632;通用規則 `packages/design-system/src/components/ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」):menu 模式的捲動區左邊撐到容器邊(在 header 裡 = header 邊;同一層另拿到 `--tab-inset`,捲動容器用負外距推回去、等量內距放進捲動內容,`tabs.tsx` `TABS_MENU_SCROLLER_ROOM_CLASS`)、右邊撐到 ⌄ / 尾端插槽的左緣(最後一個字到鈕那一份 loose 放在 tablist 尾端,`TABS_LIST_END_BEFORE_TRAILING`;鈕的外框左邊只留焦點框位置,`tabs-trailing.tsx` `TABS_TRAILING_AFTER_SCROLLER_CLASS`)。字的位置不變:捲回開頭第一個字離 header 邊一份 loose、捲到底最後一個字到 ⌄ 一份 loose;變的是被切的那一端 —— 分頁一路到 header 邊 / ⌄ 才被切,不再停在離邊一段距離處(修前 md 左右各 12、lg 各 20 —— 捲動容器外推的焦點框位置 4 扣掉),所以放不下、停在開頭時,右端的淡出也從離 ⌄ 12px(md)處移到 ⌄ 左緣。遮罩兩端的全透明段只留捲動容器推到容器外的那一段:起始端 = 焦點框位置 − `--tab-inset`(不小於 0;單獨使用 4px、header 裡 0)、尾端 0(`tabs.tsx` `TABS_MENU_MASK_RESERVE_START`;「選到就露出來」傳同一個值)—— 2026-12-17 同族修正前兩端都照焦點框位置留 4px,分頁在 header 邊內 / ⌄ 左邊 4px 處就已全透明(閘 `scripts/gates/browser/board-scroll-edge-invariant.mjs` E 段)。scroll 模式不推:左右箭頭蓋在捲動區兩端,箭頭就是邊界、捲動內容在箭頭底下淡出(同下列 MUI / Carbon 捲動區停在箭頭邊)。不貼邊的放法(分頁列單獨放在有內距的容器裡;TabsList 不自加水平內距、灰線停在容器內距那一條,見上方「TabsList 容器寬度」)邊界是灰線兩端,不是容器框線:捲動區撐到灰線端點、字在灰線端點淡出,容器內距在灰線外面不算放錯層(2026-12-18 BL-651,user 選維持原狀,原話在 `governance/backlog/items.json` BL-651 的 evidence)。⌄ / 尾端插槽 / 箭頭照 header 內容列離邊一份 loose,不動。世界級對照(2026-12-17 讀主分支原始碼):有兩端內距的實作一律放在捲動區**裡面** —— Material 3 Compose `ScrollableTabRow` 的 edgePadding 是 "padding between the starting and ending edge of the scrollable tab row"(https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/TabRow.kt#L241-L243 ;`horizontalScroll` 掛在含內距的 Layout 上,L575-L595)、Flutter `TabBar` 的 padding "allowing the padding to scroll with the tab bar, rather than enclosing it"(https://github.com/flutter/flutter/blob/master/packages/flutter/lib/src/material/tabs.dart#L1127-L1132)、Android `TabLayout` 本身是 HorizontalScrollView、內距設在被捲的分頁條上 "If we're scrollable, or fixed at start, inset using padding"(https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/tabs/TabLayout.java#L2085-L2090);沒有兩端內距的實作捲動區直接到邊、有箭頭時停在箭頭邊 —— MUI Scroller `overflowX: 'auto'` 無 padding、箭頭是兄弟元素(https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tabs/Tabs.js#L117-L147)、Carbon `.cds--tab--list` `overflow-x: auto` 無 padding(https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/tabs/_tabs.scss#L70-L81)、Ant Design「更多」選單在捲動區外面、捲動區停在它邊上(https://github.com/ant-design/ant-design/blob/master/components/tabs/style/index.ts#L970-L1000);沒有一家把內距放在捲動區外。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出「撐到頁首邊 / 撐到 ⌄」與 W4 menu 格(對照組 G 捲動區退回修前必紅)。

## TabsContent 上間距的來源

規則留在 `tabs.spec.md`「寬度行為」。

**TabsContent 與 TabsList 間距(2026-06-12 同一 commit 記為 user 拍板、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)**:`--layout-space-tight`(md 12px,density 連動),**內建於 TabsContent**(`mt-[var(--layout-space-tight)]`,className 可覆寫;full-height 佈局用 `mt-0`)。依 `layoutSpace.spec`「親疏 3 級」第一級(同 bundle,元件 spec own)+ 規則 3「直接功能依賴 = tight」精神;**不**取 Ant 的固定 16px(M23 自家 token 優先)。內容本身的排版歸 item-anatomy / 各內容元件管,本條只管 list↔content gap([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L1133))。**DS 自己擺空狀態的兩處,面板裡只有一個沒傳 `placement` 的 Empty 時不給上外距**(2026-12-12,BL-392;`tabs.tsx` TabsContent 的兩個 `…:has-[>[data-empty]:not([data-empty-placement]):only-child]:mt-0`):AppShell 主內容區直接放的分頁面板、右側面板主體裡的分頁面板(兩處 Empty 都靠上、上下各 2 × bottom);分頁列 → 空狀態那一段只由 Empty 給(`packages/design-system/src/components/Empty/empty.spec.md`「垂直定位」),同 `layoutSpace.spec`規則 4「同一段距離只由一層給」【AI 推導】。其他地方(自己寫的卡片裡等,DS 判不出有沒有框)與有傳 `placement` 的照舊給上外距。

> ⚠️ **此預設只在 TabsContent 緊接 tab bar 當直接 sibling 時成立**(standalone 頁面 tabs、ChromeHeader-as-sibling)。當 `tabsSlot` composition 把 tab bar 抬進 chrome header、TabsContent 留在 `DialogBody`/`SheetBody`/`SurfaceBody`(chrome scroll body,已自帶 `pt-/py-[var(--layout-space-tight)]`)內時,body 已擁有 header→content gap,TabsContent 的預設 `mt-tight` 會**雙重疊加**(md 24 / lg 32)。此時 TabsContent **必 `className="mt-0"`** 把 ownership 轉移給 body — 詳見下方「出現在 Dialog」段。一軸單一 spacing owner,per `item-anatomy.spec.md`「垂直 padding 歸屬」段。Hook `check_tabs_content_chrome_body_double_gap.sh` 機械強制。
