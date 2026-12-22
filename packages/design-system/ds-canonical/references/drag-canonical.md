# Drag & Drop Canonical

**Status:** active；2026-08-01 依現行 code/spec 重驗。舊的 stale-prune 標記、未落地
Path 比較與已修 bug 過程已由本次 knowledge-prune 收斂；歷史仍可由 Git 追溯。

## Authority boundary

- 元件行為與 API：各元件 `*.spec.md` + production code。
- 跨元件視覺與純函式：`packages/design-system/src/lib/drag-visual.ts`。
- 本檔：解釋共同 invariant、現行能力差異與 future-reserved 邊界；不得覆寫 spec/code。

TreeView、DataTable row 與 DataTable column 都使用 `@dnd-kit/core` 的
`useDraggable` + `useDroppable` + `DragOverlay`，但合法 target 與 position 是各元件業務語意，
不能為表面一致硬抽成同一 collision function。

## 現行能力矩陣

| 能力 | TreeView | DataTable row | DataTable column |
|---|---|---|---|
| Drag source | 整列；8px | row handle：最上層的列;`enableSubRowDrag` 開了子列也有(2026-12-04 BL-084);8px | header handle；8px |
| Position | before / after / inside | before / after;樹狀模式(傳 `onRowMove`)另有 inside(上 25% / 中 50% / 下 25%,不能放進去時上下各半;展開且有子列的目標沒有 after) | before / after |
| Target scope | 合法 tree node；排除 self/descendant/disabled | 只傳 `onRowReorder`:same-parent sibling;樹狀模式:排除 self / descendant / 原位,其餘問產品的 `canDropRow` | visible、non-system、non-locked column |
| Collision | 指標底下、看得見的那一列(`elementsFromPoint` 略過拖影);不在任何一列上才用 rectIntersection,而且那一列要看得見(BL-178,同 invariant 5) + 元件算位置 | 指標底下、畫面上看得到的那一列(`elementsFromPoint` 略過拖影,不讀 dnd-kit 矩形;無指標座標才 rectIntersection)【AI 推導,工程修正,2026-12-02】;樹狀模式的段落量那一列自己的框 | pointerWithin → rectIntersection fallback |
| No-op / cancel | 無合法 target 不 commit | 仍在 source 列、相鄰 noop、cross-parent(只傳 `onRowReorder`)、判斷回呼不允許、自己的子孫、表頭上、表格外(含被裁掉的預掛列)、gap 都不 commit | noop + 未跨 target midpoint 不 commit |
| Keyboard | 列上真焦點(roving tabindex,2026-09-25 起)的自建 Cmd/Ctrl+Shift+方向鍵 reorder | 無鍵盤拖曳(2026-09-06 拆除,見下);替代 = 列 ⋯ 選單「上移 / 下移 / 移到…」(2026-12-04 BL-084 + BL-029) | dnd-kit KeyboardSensor(實測可用)|
| Indicator | row line + inside highlight | row line;樹狀模式 inside = 整列 `dropIndicatorInside` | column pseudo line |
| Overlay | node ghost | reconstructed full-row ghost | header ghost |

補充：DataTable 的 column visibility panel、sort manager 等小型內部 sortable list 仍可使用
`useSortable` + `closestCenter`。它們不是 DataTable canvas row/column drag，沒有「離開 target 應取消」
的相同語意，因此不構成 SSOT drift。這一類清單的感測器（指標 `DRAG_ACTIVATION_DISTANCE_PX` + 鍵盤）與每一列的
把手接線（useSortable → 位移 / 來源半透 → `forwardDragActivatorAttributes` + listeners）住
`packages/design-system/src/lib/drag-sortable-list.ts`（`useSortableListSensors` / `useSortableListItem`，root 出口）；
兩個表格面板與 Tabs 展示「專案檢視分頁」⌄ 面板的範例同一份（2026-11-29，第三份出現時收成一份，invariant 7）。
**0.1.0-beta.160 起清單本身也收成公開元件 `SortableList` / `SortableListItem`**（`components/SortableList/sortable-list.spec.md`，待辦 BL-078）：
`DndContext` + `SortableContext` + `useDragAccessibility`（播報與 `Esc` 層）都在元件裡，三處改成消費它；選單列樣式的列用 `SortableListItem`，
排序面板那種「欄位下拉 + 方向下拉 + 刪除」的自訂列照樣用 `useSortableListItem` 接把手、放在 `SortableList` 裡。產品不再自己組 dnd-kit。
**分頁列直接拖曳排序**(TabsList `enableReorder`,2026-12-01 BL-061;`components/Tabs/tabs-reorder.tsx`)是這一類的水平版:同一組指標感測器與每一項的接線,
`horizontalListSortingStrategy`;**鍵盤不用抓取模式**(`useSortableListSensors({ keyboard: false })`):分頁的 Enter / 空白鍵是啟用鍵,改走下方 invariant 7
「情境 → 鍵位」表的「分頁列」列(Ctrl+Shift+Page Up / Page Down 每按即移)。被拖的是分頁本身(沒有把手),只取指標 listener 與操作說明、
不掛 dnd-kit 的 `role` / `tabIndex`(分頁的 `role="tab"` 與 roving tabindex 不動)。規則住 `components/Tabs/tabs.spec.md`「拖曳排序」,閘 `scripts/gates/browser/tabs-reorder-invariant.mjs`。

### 小型可排序清單的命名（2026-11-29，AGENTS.md「命名與語言一致性」三重 test；【AI 推導】）

| 出口 | (1) 對齊 DS 既有詞彙 | (2) ≥ 2 家世界級用同一個詞 | (3) 同字串在 DS 別處沒有別的意思 |
|---|---|---|---|
| `useSortableListSensors` | 本檔既有說法「小型內部 sortable list」；DS 內本來就叫 dnd-kit 的 `useSensors`（tree-view.tsx、兩個表格面板的 `dndSensors`） | sortable：dnd-kit `export function useSortable({`（[useSortable.ts](https://github.com/clauderic/dnd-kit/blob/master/packages/sortable/src/hooks/useSortable.ts)）、SortableJS「Sortable is a JavaScript library for reorderable drag-and-drop lists.」（[README](https://github.com/SortableJS/Sortable/blob/master/README.md)）；sensor：dnd-kit `useSensors`、Atlassian react-beautiful-dnd「A `sensor` is a [React hook]」（[sensor-api.md](https://github.com/atlassian/react-beautiful-dnd/blob/master/docs/sensors/sensor-api.md)） | 全 DS grep `SortableList` / `useSortableList` 只有本模組與它的三個呼叫端 |
| `useSortableListItem` | 同上；`Item` = item-anatomy 的「列」 | 同上（sortable）；「list item」= 一列 | 同上 |
| `UseSortableListItemResult`（回傳型別；2026-11-29 第一版叫 `SortableListItem`，上 npm 前改名） | DS 既有 hook 回傳型別一律 `Use<Hook>Result`：`UseScrollEdgesResult` / `UseOverflowIndicesResult` / `UseOverflowCollapseResult`（hooks/use-overflow-items.ts，root 出口） | TanStack Query `export type UseQueryResult<`（[types.ts](https://github.com/TanStack/query/blob/main/packages/react-query/src/types.ts)）、MUI `export interface UseAutocompleteReturnValue<`（[useAutocomplete.d.ts](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/useAutocomplete/useAutocomplete.d.ts)）—— 都是「hook 名 + 回傳」 | `SortableListItem` 讀起來像一個「列」元件（同 `ItemIcon` / `MenuItem` 的構詞），會跟 DS 的元件名混淆 → 不過第 (3) 題，所以改名；0.1.0-beta.160 這個名字給了真正的列元件（`components/SortableList/sortable-list.spec.md`「命名」） |

## 共同 invariant

1. **原 source 留位、overlay 跟 cursor**：overlay 不可讓 source DOM 自動位移；
   `snapToCursorModifier` 與 overlay reconstruction 由 `drag-visual.ts` owning。
   **overlay 一律經 `lib/drag-overlay-portal.tsx` `DragOverlayPortal` 掛到 `body`**【AI 推導,工程修正,2026-12-20,BL-023】:
   元件不直接寫 `<DragOverlay>`;外層帶原物那一區的主題與密度兩軸,拖影長相與修前就地渲染時相同。
   修前就地渲染,樹或表格放進 Dialog / Sheet / Popover 時拖影被那一層裁切、壓在 Toast 與 Tooltip 底下。
   層級見 `../../src/tokens/elevation/elevation.spec.md`「疊放順序」第 10 列;閘 `scripts/gates/browser/layer-order-invariant.mjs` S6 / F、
   `scripts/gates/browser/drag-runtime-contract.mjs` C6。
2. **無意圖不得 commit**：沒有合法 target、仍在 source、等價相鄰位置或未跨越 column midpoint
   都是 no-op；禁止「一拉起就必換位置」。
3. **Target 先過語意過濾**：row/column/tree droppable 不可互撞；same-parent、locked、disabled、
   descendant 等限制先過濾，再做幾何 collision。
4. **視覺只消費共享 primitive**：source opacity、row/column indicator、invalid cursor、ghost 重建與
   no-op helper 由 `drag-visual.ts` 提供；元件不可另造平行 class。
5. **目標位置靠 transform 時不用 dnd-kit 的矩形**【AI 推導,工程修正,2026-12-02,BL-177】:dnd-kit 預設量法
   扣掉元素自己的 transform(`@dnd-kit/core` 6.3.1 `core.esm.js:646-650` `getTransformAgnosticClientRect`),
   DataTable 虛擬捲動的列位置正是 `transform: translateY`,它手上每一列的矩形都疊在內容最頂那一列 —— 量幾次都一樣,
   所以列的落點看畫面:指標底下由上往下的元素(`elementsFromPoint`)略過拖影,最上面那個所屬、屬於這張表的列;
   被裁掉、被蓋住、不在這張表的都不算。DndContext 的 `measuring` 維持預設(`WhileDragging`):原本此條寫的
   「DataTable droppable 使用 `MeasuringStrategy.Always`」與程式不符 —— `Always` 2026-09-08 已撤回(`data-table.tsx`
   DndContext 量測策略註解:沒拖曳時每捲一步重量全部 droppable,而且它只改多常量、不改怎麼量)。仍禁止
   document-wide、只看 Y 軸的 target 搜尋(落點只認這張表自己的列)。
> **DataTable 列重排與下方 invariant 6:2026-12-04 起以列 ⋯ 選單滿足**(BL-084 + BL-029;`data-table.spec.md`
> Row drag「點得到的替代路徑」):「上移 / 下移」、樹狀模式另有「移到…」,鍵盤與單指標都完成得了合法操作。
> 下方是 2026-09-06 的登記原文(拆除鍵盤拖曳的經過),modifier+arrow 加速器仍未做、條件照舊:
> **⚠️ DataTable 列重排目前違反下方 invariant 6(2026-09-06 登記)**:列的鍵盤拖曳曾掛 dnd-kit
> `KeyboardSensor`,但實測是假路徑 —— Space 會啟動、按方向鍵後落點線消失、放下順序不變。根因是
> dnd-kit 鍵盤座標自 activator 矩形起算,而列的 activator 是貼表格左緣的 fixed 把手浮層,不在任何
> 列的矩形內,`pointerWithin → rectIntersection` 因此永遠解不出 `over`。已於 `c5d3b4c1` 拆除該假
> 路徑(欄位那條 activator 是 header cell、落在其他 header 矩形內,實測可用,**保留**)。
> 補救路徑登記在 `data-table.spec.md`「列重排的鍵盤與單指標路徑」段:先補 WCAG 2.5.7 要求的
> 「上移／下移」選單項(同時解本 invariant),再議是否加 modifier+arrow 加速器。
> **加速器需要一個「目前在哪一列」的游標,而 DataTable 尚無 roving/virtual focus
> (`data-table.spec.md`「A11y 預設」的 **Focus** 段);勾選狀態不可充當該游標 —— 違反 `tree-view.spec.md:133`
> 「焦點跟選取分離」。**

7. **同一能力跨元件必進 SSOT;SSOT 不夠就以世界級方式擴充 SSOT,不得分岔**
   (2026-09-06 user 逐字:「理想上應該要確保所有有此功能的元件能 SSOT 就要 SSOT,避免偏移,
   若 SSOT 滿足不了需求,那就是擴充 SSOT,但反正也是以世界級的設計擴充」;對應 M17
   「SSOT 必可傳播」+ mindset #2)。
   **現況缺口**:`lib/drag-visual.ts` 只擁有**視覺**(來源半透 / 落點線 / inside 高亮 / 游標)
   與三個共用行為 helper(`snapToCursorModifier` / `isReorderNoop` / `reconstructFullRowGhost`);
   **鍵盤重排的行為契約不在 SSOT 內** —— TreeView 的實作是元件私有的
   (`tree-view.tsx` `planReorder` 的 commit 與播報;鍵位判定已改由 `lib/roving-list-keyboard.ts` `resolveRovingKey` 的 reorder 分支提供)。
   因此 DataTable 若要同一能力,**先擴充 SSOT 再消費,不得各寫一份**。
   SSOT 該擁有:鍵位、每按即 commit 的語意(反向鍵即 undo)、結構化播報契約、
   以及「reorder 分支必排在不分 modifier 攔截 Arrow 的分支之前」這條守衛順序
   (已解:`lib/roving-list-keyboard.ts` `resolveRovingKey` 先判 reorder、再處理不帶修飾鍵的 Arrow)。
   消費端只供給:**目前是哪一個項目(游標)**、它的合法鄰居、commit callback。
   → 依此,DataTable 專屬的未解項只剩「列游標」一件;其餘全部來自 SSOT。
   **SSOT 自己也不得違背世界級設計**(2026-09-06 user:「這個 SSOT 本身也不能違背世界級的設計,對吧」)。
   本案的實際咬合:`Cmd/Ctrl+Shift+方向鍵` 在文件／清單類(Notion / Asana / Todoist / Figma)是
   「直接移動項目」,在表格／試算表類(Excel / Smartsheet / Airtable)卻是「擴選到資料邊界」。
   若 SSOT 直接把 TreeView 的鍵位寫死,等於逼表格消費者去搶 Excel 的鍵 —— **SSOT 自身即違背世界級**。
   故 SSOT 擁有的不是「一組鍵」而是**「情境 → 鍵位」對照表,每個分支各附世界級 cite**;
   消費者只宣告自己屬於哪個情境。這樣表格不是「例外」,而是命中對照表的另一列 —— 仍是 SSOT,不是分岔。

   **「情境 → 鍵位」對照表**(2026-12-01 起成表;判準:啟動鍵若是項目自己的動作鍵,不得用 dnd-kit 抓取模式,改每按即 commit 的自建分支):

   | 情境 | 鍵位 | 語意 | 消費者 | 世界級出處 |
   |---|---|---|---|---|
   | 文件 / 清單類(項目自己的 Enter / 空白鍵 = 選取) | `Cmd/Ctrl+Shift+方向鍵` | 每按即 commit,反向鍵即 undo | TreeView(`tree-view.spec.md`「鍵盤重排」) | Notion / Todoist(cite 住 tree-view.spec.md 該段) |
   | 分頁列(項目自己的 Enter / 空白鍵 = 啟用分頁) | `Ctrl+Shift+Page Up` / `Page Down` | 每按即 commit 往左 / 往右一格,反向鍵即 undo;兩種 `activationMode` 同一組鍵 | Tabs(TabsList `enableReorder`;`../../src/components/Tabs/tabs.spec.md`「拖曳排序」) | Chrome / Firefox / VS Code 一手原文三家一致(cite 住 tabs.spec.md「鍵盤鍵位的世界級對照」) |
   | 小型可排序清單的把手(把手只有拖曳這一件事) | 空白鍵 / Enter 提起、方向鍵移、空白鍵 / Enter 放下、Esc 取消 | 抓取模式(dnd-kit `KeyboardSensor`,`useSortableListSensors()` 預設) | DataTable 欄位顯示面板 / 排序面板、產品同類清單 | dnd-kit KeyboardSensor 預設鍵(invariant 9 的 `defaultKeyboardCodes`) |
   | 表格 / 試算表類 | (未定,`Cmd/Ctrl+Shift+方向鍵` 在這類是擴選,不得直接沿用) | — | DataTable 列(見上方 ⚠️ 段) | Excel / Smartsheet / Airtable(本段上文) |
   | 只有指標拖曳(鍵盤不拖,同一個結果走項目自己的另一條路,例:看板卡片「⋯」選單裡的「移到…」) | 無拖曳鍵(感測器只掛指標) | 鍵盤 / 讀屏使用者經那條路完成同一個結果;拖曳本身只給指標 | 產品看板(`useDragAccessibility({ keyboard: 'none' })`,2026-12-05 下游回報) | Atlassian Pragmatic drag and drop「Draggable entities should have a button that can be used to trigger an inline menu containing outcomes.」(<https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines>) |

   操作說明與提起句的字跟著情境走:`useDragAccessibility({ keyboard })`(`'grab'` 預設 = 抓取模式的 `instructions` / `pickedUp`;
   `'tab-list'` = `tabListInstructions` / `pickedUpPointer`:只有指標拖曳,提起句只念放開放下、Esc 取消,不教抓取模式的鍵;
   `'none'` = `pointerInstructions` / `pickedUpPointer`:只說指標怎麼拖、操作說明不教任何鍵,提起句同 `'tab-list'`)。
   三者的對照只有一份:`lib/drag-announcements.ts` `KEYBOARD_WORDING`;閘 `scripts/gates/browser/drag-announcement-invariant.mjs` 格 `TAB-LIST-*` / `POINTER-ONLY-*` / `GRAB-UNCHANGED`。

6. **Pointer 與鍵盤都要可完成合法操作**：TreeView 使用自建鍵盤分支(Cmd/Ctrl+Shift+方向鍵,每按即 commit)——
   dnd-kit `KeyboardSensor` 是「按住 → 方向鍵搬 → 放開」的抓取模式,啟動鍵 Enter / 空白鍵正是樹的「選取目前列」
   (`tree-view.tsx` 鍵盤重排段註解;2026-09-25 更正:舊理由「因 `aria-activedescendant`」在列改為真焦點後已不成立,待辦總帳 B9)；
   DataTable 無 `SortableContext`，不可誤套 `sortableKeyboardCoordinates`。

8. **拖曳中的 `Esc` 只取消拖曳,不關外層浮層、不動容器自己的 `Esc`**(2026-10-01,AI 推導;跨元件規則住
   `keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」表的「拖曳中」列)。dnd-kit 的 KeyboardSensor 把 `Esc` 當取消鍵、
   PointerSensor 在 document 上聽 `Esc` 取消指標拖曳,**兩者都不看 `defaultPrevented`**,所以拖曳一定會被取消;問題是同一下還會被
   Popover / Dialog 關掉(排序面板 / 欄位面板裡鍵盤搬條件時按 `Esc`,2026-10-01 實測一下少兩層),DataTable 自己的 `Esc`(清格游標)也跟著動。
   每個 `DndContext`(2026-12-01 起含 Tabs 分頁列)一律 spread `lib/drag-announcements.ts` `useDragAccessibility().escapeLayer` 到裝著可拖項目的容器:拖曳中掛上
   `data-escape-layer` 讓浮層守門留住這一下,並在捕獲階段把它標成**獨占**(`lib/overlay-escape.ts` `claimEscape`),容器與其他控件的
   `isEscapeForControl` 都讀到 false。閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` E-drag / E-drag-table。
   **範圍 = 焦點在拖曳中可能停的地方全部**:浮層守門從焦點往上找這一層,指標拖曳時焦點可能還在面板裡清單外的控件上(搜尋框、「加排序」;
   Safari / macOS Firefox 點按鈕不移焦點),所以清單放在面板裡時掛在**面板根**,不是清單上(`SortableList` 的 `escapeLayerElement`;
   2026-12-04 BL-078 一度縮到清單、規格核對抓到後改回)。閘:同一支的 E-drag-pointer(焦點留在清單外的「加排序」、點按鈕不移焦點時指標拖曳;
   突變「Esc 層只掛在清單根」必紅)。

9. **讀屏播報念名稱 + 位置;沒有名稱只念種類 + 位置;永不念內部 id**(2026-12-01,BL-085;研究 158 D2 甲,user 2026-12-01 決策頁
   「決策頁其他的部分照你建議」(協調者轉述),取代 BL-085 原建議「沒給才退回 id」)。四個 `DndContext` 經 `lib/drag-announcements.ts`
   `useDragAccessibility` 的 `describe`(提起 / 移過 / 取消念的名稱與位置)與 `DragOutcome`(放下後的名稱、位置、同層總數)把產品的名字交進來,
   呼叫端傳種類(`'row' | 'column' | 'sort' | 'item' | 'tab'`,產品自己的種類傳 `{ text }`),不傳寫死的字。名稱來源:Tabs 分頁 = TabsTrigger 的字(2026-12-01);DataTable 欄 = 欄名
   (`meta.headerName` → 字串欄標題,不退回 id)、DataTable 列 = `type: 'title'` 欄的值【AI 推導】、排序面板 = 那一條排序的欄名、
   欄位顯示面板 = `columns[].label`、TreeView = 項目 label。句型同 TreeView 鍵盤重排「…,第 n 項,共 m 項」(`tree-view.tsx`
   `DEFAULT_REORDER_ANNOUNCEMENTS`);MUI X 欄重排播報同型「Column ${columnName} moved to position ${formatNumber(position)} of ${formatNumber(total)}.」
   (https://github.com/mui/mui-x/blob/136da894f25ed817b34982ef745fa0a0600483d8/packages/x-data-grid/src/constants/localeTextConstants.ts#L326-L327 )。
   字經 I18nProvider `drag-announcements`(句子是函式鍵,種類字與操作說明也是鍵)。提起句與操作說明講同一組鍵「空白鍵或 Enter」【AI 推導】:
   dnd-kit 6.3.1 `defaultKeyboardCodes` = `start: [Space, Enter]`、`end: [Space, Enter, Tab]`(`@dnd-kit/core` dist/core.esm.js)。
   **移過的那一句**(2026-12-01,BL-171):落點是被拖的那一項自己時不念(可排序清單一提起,dnd-kit 第一則 onDragOver 就是它 —— 修前念「移到『自己』上方」,
   把提起句蓋掉);可排序清單(`useDragAccessibility({ sortable: true })`)依兩者位置念「移到『X』之前 / 之後」(與方向無關,水平的分頁列也對;
   React Aria 中文字表 insertBefore「插入至「{itemText}」之前」/ insertAfter「…之後」,
   https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/dnd/zh-TW.json#L26-L27 ),其他情境念「移到『X』的位置」【AI 推導】;
   修前一律「上方」,水平清單與往下拖都不對。
   **放下到另一個容器**(2026-12-03,BL-184 下游回報「Moved P9-4 to In progress」):`DragOutcome.destination` 給那個容器的名字(看板的欄;
   同一個容器裡重排、或容器沒有名字時不給),放下句念「已移動…『名』到『X』,第 n 項,共 m 項」/
   「Moved row P9-4 to In progress, position n of m」;以落點容器為受詞同 React Aria dropOnItem「放置在「{itemText}」上」/「Drop on {itemText}」
   (https://github.com/adobe/react-spectrum/blob/cdffc68fd13db922ddbf497d94d1c6d83e0bb1c5/packages/react-aria/intl/dnd/zh-TW.json#L21 、
   https://github.com/adobe/react-spectrum/blob/cdffc68fd13db922ddbf497d94d1c6d83e0bb1c5/packages/react-aria/intl/dnd/en-US.json#L25 )【AI 推導】。
   **樹狀表格換了上層**(2026-12-04,BL-084):同一個欄位的另一種寫法 `destination: { parent }` —— `parent: { name }` = 放到那一列底下、
   `parent: null` = 放到最上層(DataTable `onRowMove`,`data-table.tsx` `rowMoveOutcome`;TreeView 指標放下 `tree-view.tsx` `treeDropDestination`);放下句改念 `movedToParent`
   「已移動列『名』到『X』底下 / 到最上層,第 n 項,共 m 項」(句型住 `../../src/components/DataTable/data-table.spec.md` Row drag)。
   **換了上層只有一句,不分元件、不分指標或鍵盤**(2026-12-06 BL-250 乙,user「可以，TreeView 和 drag-announcements 的 BL-250 照乙進 160」):
   TreeView 指標放下與鍵盤移入 / 移出(`Cmd/Ctrl+Shift+→ / ←`、列 ⋯ 的搬移項)都念 `movedToParent`;修前 TreeView 指標念「到『X』」、
   鍵盤念「已將『X』移入『Y』」「已將『X』移出到『Y』之後,第 n 層」,同一件事三種講法。同一層裡重排的句子(之前 / 之後)不變。
   一個欄位兩種寫法、沒有第二個欄位(2026-12-05 合回點 6 收斂:兩包各自加了一套,改成同一個 `destination`;讀屏聽到的字兩邊都沒變)。
   **寫回要等結果**(2026-12-06,BL-257 (b)【AI 推導,工程】):產品的寫回回呼回 Promise 時,呼叫端的 `getOutcome` 回 `'pending'` —— 放下那一刻不念
   (`createDragAnnouncements().onDragEnd` 回 `undefined`,同 `onDragOver` 回 `undefined` = 不念),polite 區域留著前一句;結果出來呼叫端念:
   寫進去了 `announceMoved(outcome)`(與同步放下同一句)、沒寫進去 `announceUnchanged()`(「未變更順序」)。沒寫進去 = 回 `false`、Promise 解成 `false`
   或被拒絕(DataTable `onRowMove` / `onRowReorder`,`../../src/components/DataTable/data-table.spec.md` Row drag「產品自己的規則」)。
   閘:`scripts/gates/browser/drag-announcement-invariant.mjs`(靜態接線 + 打包實跑:英文字表 / 名稱與位置 / 沒名稱 / 不念 id / 落點是自己不念 / 之前之後 / 目的地容器 / 寫回要等結果,突變對照組)。

## Collision canonical

需要「pointer 離開合法 target 就取消」的場景，先用 `pointerWithin`，鍵盤／非 pointer 再以
`rectIntersection` fallback：

```ts
const collisionDetection = (args) => {
  const eligible = filterSemanticTargets(args)
  const pointer = pointerWithin(eligible)
  return pointer.length > 0 ? pointer : rectIntersection(eligible)
}
```

`closestCenter` 適合「始終選最近一項」的緊密 sortable list；不可用於需要 gap/cross-scope
cancel 的 DataTable canvas drag。

**例外:目標的位置靠 transform(虛擬捲動)時不適用 `pointerWithin` 優先**【AI 推導,工程修正,2026-12-02,BL-177】:
`pointerWithin` / `rectIntersection` 比的是 dnd-kit 量到的矩形,而那份矩形扣掉了元素自己的 transform(見 invariant 5),
虛擬捲動的列全疊在最頂那一列 —— 捲回最頂時每一列都「中」、表頭上與表格外放開也會中。DataTable 列因此改看畫面:
`data-table.tsx` `rowDropCollisionDetection`(2026-12-04 前叫 `sameParentCollisionDetection`)有指標座標時只用 `elementsFromPoint`(略過拖影)找落點,
仍在被拖的那一列 / 不同層(樹狀模式改問判斷回呼、擋自己的子孫)/ 不是這張表的列 → 沒有落點;沒有指標座標才退回同一層的 `rectIntersection`。
閘:`scripts/gates/browser/data-table-invariants.mjs` G1–G7。欄位重排(表頭格沒有 transform)照上面的寫法。

## Future-reserved（保留，不是現行承諾）

- 把 position/collision 抽成跨元件 helper；只有出現第三個同語意 consumer 且完整 predicate 相同時才抽。
- 更換 drag library。

DataTable nested row 的 cross-parent / inside reparent 已於 2026-12-04 啟動(0.1.0-beta.160,BL-084):新 API
`onRowMove(sourceId, targetId, 'before' | 'after' | 'inside')` + `canDropRow` + `enableSubRowDrag`,descendant
cycle prevention 與位置換算住 `data-table` 的 `lib/row-move.ts`,inside 視覺消費 `dropIndicatorInside`,鍵盤 / 單指標路徑 =
列 ⋯ 選單;virtualized cases(虛擬捲動中段放進去、指標停在左 / 右釘選欄的格上放開 = 同一列)由 `scripts/gates/browser/data-table-invariants.mjs` T9 量
(對照組 `scripts/tests/gates/browser/test-data-table-invariants.mjs` ㉘ (i)(j));`onRowReorder(sourceId, targetId, 'before' | 'after')` 型別不變、樹狀模式不呼叫它,仍不得被文件誤寫成支援 `inside`。
TreeView 與 DataTable 的分段比例相同,但仍各自一份判斷(TreeView 另有 X 軸縮排層級),依上一條暫不抽。

## Historical closure

- 2026-05 的 DataTable row/column 已從 `useSortable` Path A 遷移到
  `useDraggable` + `useDroppable` Path B；舊比較不再是待決提案。
- accessor-derived column id、強制 reorder、source-scope false target、virtualized stale rect、
  ghost/cursor 偏移與 midpoint 問題均已有 production guard；現況以 code/spec/tests 為準。
- `lib/drag-collision.ts`、`lib/drag-position.ts` 從未成為現行 authority，故不再以打勾清單冒充已落地。

## Sources

- [dnd-kit collision detection algorithms](https://docs.dndkit.com/api-documentation/context-provider/collision-detection-algorithms)
- [dnd-kit drag overlay](https://docs.dndkit.com/api-documentation/draggable/drag-overlay)
- [dnd-kit keyboard sensor](https://docs.dndkit.com/api-documentation/sensors/keyboard)
- [Atlassian Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop)
