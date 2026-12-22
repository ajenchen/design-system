---
component: SortableList
family: 1
variants: {}
sizes: {}
# sizes: {} —— 列固定 md(MenuItem md:列高同 md 欄位);三處消費者都是 md,沒有第二個尺寸的需求(YAGNI)
traits:
  - hasInteractiveStates
benchmark:
  - React Aria useDragAndDrop + GridList onReorder: react-aria.adobe.com/dnd
  - dnd-kit Sortable preset: dndkit.com/presets/sortable
  - Atlassian Pragmatic drag and drop accessibility guidelines: atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines
---

# SortableList 設計原則

## 定位

**Layout Family**:1(Menu item anatomy,scanning)—— 每一列是選單列(`MenuItem` md,`../../patterns/element-anatomy/item-anatomy.spec.md`「Family 1」);清單本身是浮層 body 裡的 List-as-region(`../../patterns/overlay-surface/overlay-surface.spec.md`)。

面板裡一條直的、可以拖曳排序的短清單。使用者對它做的事是**排順序**,有時還會**挑其中一列**(切到那個檢視)或**對某一列做一件小事**(顯示 / 隱藏)。
兩個出口:

- `SortableList`:清單本身 —— 誰能拖、拖完的新順序、讀屏念什麼、拖曳中 `Esc` 只取消拖曳。
- `SortableListItem`:選單列樣式的一列 `[把手][圖示?][名稱][後綴?]`。後綴可以不要、可以標選中、可以點整列。

**實作基礎**:自建,組 `@dnd-kit/core` `DndContext` + `@dnd-kit/sortable` `SortableContext`(`verticalListSortingStrategy`)與 DS 既有的 `lib/drag-sortable-list.ts`(感測器、每一列的把手接線)、`lib/drag-announcements.ts`(播報、`Esc` 層)、`MenuItem`(列)。
自建的理由:Radix 沒有可排序清單;dnd-kit 只給零件,`SortableContext` 與 `useSortable` 是分開的兩件 —— 原文 "The sortable preset exposes two main concepts: `SortableContext` and the `useSortable` hook"([dnd-kit Sortable](https://dndkit.com/presets/sortable))。產品直接用 dnd-kit 時要自己裝、版本範圍要跟 DS 一致才會共用同一份(兩份時拖曳靜默失效);本元件把它包在裡面,產品不必 import `@dnd-kit`。

**來由**:DS 內同一個形狀已經三處(Rule-of-3,待辦 BL-078):DataTable 欄位顯示面板(`../DataTable/data-table-column-visibility-panel.tsx`)、DataTable 排序面板(`../DataTable/data-table-sort-manager.tsx`)、Tabs 展示「專案檢視分頁」的 ⌄ 面板(`../Tabs/tabs.stories.tsx`)。下游要的四件事 —— 眼睛可以不要、有選中列、點列觸發、底部可以放建立列 —— 欄位顯示面板做不到(眼睛是它的固定零件,`../DataTable/data-table.spec.md` L4「欄位顯示面板的固定零件」),三處各自組又會各自漂移。

## 為什麼是新元件,不是既有元件加參數(meta-patterns M18 / M21 prop variant test)

| 問題 | 結論 | 依據 |
|---|---|---|
| (1) 既有元件加參數做得到嗎? | **做不到** | `MenuItem` 是單列(internal),沒有「一份順序、拖完交回新順序、讀屏念第幾項」這一層;`DataTableColumnVisibilityPanel` 的搜尋框 / 眼睛 / 底部全部顯示是它的固定零件,讓眼睛變選填 = 違反它自己的固定零件規則(M23(f));`TreeView` 會排序,但它是樹(`treegrid`,一棵樹一站 + 方向鍵),面板裡的平面短清單不是樹(`../../../ds-canonical/references/keyboard-model-canonical.md` 判準表);`DropdownMenu` 是 `role=menu`,只能放選單項,放不進拖曳把手(`../Tabs/tabs.spec.md`「⌄ 面板內容」已寫明不用它裝產品面板)。 |
| (2) 世界級是分開的元件,還是既有元件的參數? | **兩種都有,要誠實列**:React Aria 是參數 —— "Drag and drop is implemented using the `useDragAndDrop` hook. The result of this function is passed into components that support drag and drop"([React Aria dnd](https://react-aria.adobe.com/dnd)),接在既有的清單元件 `GridList` 上;dnd-kit 是分開的零件(上方「實作基礎」引文,[dnd-kit Sortable](https://dndkit.com/presets/sortable))。 | React Aria 能用參數,是因為它本來就有公開的一般清單元件可以接;本 DS 沒有公開的平面清單元件(Family 2 明文不另做單一 `<ListItem>`,`../../patterns/element-anatomy/item-anatomy.spec.md`「判斷流程」;Family 1 的 `MenuItem` 是 internal)—— 沒有可以接參數的那個「既有」。 |
| (3) 值的結構 / 契約真的不同嗎? | **不同** | 本元件持有的契約是「一份順序(`items: string[]`)+ 拖完的新順序(`onReorder`)」,上面任何一個候選都沒有這份契約。 |

**結論:新元件**。日後 DS 若出現公開的一般清單元件(GridList 那一類),本元件應該收成它的一個參數(同 React Aria 把 `useDragAndDrop` 接在既有清單元件上的做法,[React Aria dnd](https://react-aria.adobe.com/dnd)),不並存兩份。

## 命名(AGENTS.md「命名與語言一致性」三重 test)

| 出口 | (1) 對齊 DS 既有詞彙 | (2) ≥ 2 家世界級用同一個詞 | (3) 同字串在 DS 別處沒有別的意思 |
|---|---|---|---|
| `SortableList` | `../../../ds-canonical/references/drag-canonical.md`「小型可排序清單」;0.1.0-beta.154 起公開的接線就叫 `useSortableListSensors` / `useSortableListItem`(`../../lib/drag-sortable-list.ts`) | dnd-kit 的「sortable」preset(`SortableContext`,[dnd-kit Sortable](https://dndkit.com/presets/sortable));SortableJS "Sortable is a JavaScript library for reorderable drag-and-drop lists."([README](https://github.com/SortableJS/Sortable/blob/master/README.md)) | 全 DS 只有上述兩支 hook 與本元件 —— 同一件事的兩層(hook 是本元件用的接線) |
| `SortableListItem` | `Item` = item-anatomy 的「列」(`MenuItem` / `ItemIcon` 同一個構詞) | 同上 | drag-canonical.md 2026-11-29 把 hook 回傳型別從 `SortableListItem` 改成 `UseSortableListItemResult`,理由正是「讀起來像一個列元件」—— 現在它就是那個列元件,名字回到它該在的地方 |
| `onReorder` | `TabsList onReorder`(`../Tabs/tabs.spec.md`「拖曳排序」)同一個名字、同一個意思(收到新順序) | React Aria "Handler that is called when items are reordered within the collection."([React Aria dnd](https://react-aria.adobe.com/dnd)) | DS 內 `onReorder` 都是「收到新順序」;DataTable 的列重排是 `onRowReorder`(不同簽名,另一個名字) |
| `escapeLayerElement`(2026-12-04 規格核對後加) | `escapeLayer` = 拖曳中那一層 `Esc` 宣告(`../../lib/drag-announcements.ts` `useDragAccessibility().escapeLayer`、`../../lib/overlay-escape.ts` `escapeLayerProps`);「被標記 / 被特別對待的元素」用 `Element(s)` 結尾,同 Dialog 的 `persistentElements`(`../Dialog/dialog.tsx`)。值是元素本身(`HTMLElement \| null`,呼叫端用 state 接 ref),同 `useDragAccessibility` 的 `container` 的傳法 | Ariakit Portal `portalElement`:"An HTML element or a memoized callback function that returns an HTML element to be used as the portal element."([Ariakit Portal](https://ariakit.org/reference/portal));focus-trap-react `containerElements`:"If specified, these elements will be used as the boundaries for the focus-trap, instead of the child."([focus-trap-react](https://github.com/focus-trap/focus-trap-react))—— 兩家都是「用途 + Element(s)」、值是元素本身 | DS 別處沒有 `escapeLayerElement`。沒取 `container` / `escapeLayerContainer`:DS 的 `container`(`useDragAccessibility`)、`portalContainer` / `maskContainer`(Dialog、AppShell)都是「東西渲染進去的宿主」,這裡沒有東西渲染進面板根,只是把它標成一層 —— 同字不同義 |

`SortableListMove`(`onReorder` 第二個參數:搬了哪一列、越過哪一列、從第幾個到第幾個)、`itemKind`(讀屏種類字,值同 `useDragAccessibility` 的 `kind`)、`getItemName`(讀屏念的名稱)、`dragHandleLabel` / `selectLabel`(兩顆控件的讀屏名稱)都是本元件自己的參數名,DS 內沒有同字不同義的用法(2026-12-04 全 DS grep)。`gutter` 沿用 Command 的既有參數名與 `'surface'` 值(同義:清單放在有標題列的浮層內文裡);沒取 `layout`,因為 ChipGroup / AppShell 的 `layout` 是別的意思(第 (3) 題)。

## 何時用

- 浮層面板裡,讓使用者排一份短清單的順序:檢視分頁的順序、看板狀態欄的順序、表格欄位的順序與顯示、多欄排序條件的先後。
- 同一列還要「點了切過去」(目前的那一列標選中)或「旁邊一顆小動作」(顯示 / 隱藏)。

## 何時不用

- 表格的列、表頭的欄直接拖 → DataTable 自己的列 / 欄重排(`../DataTable/data-table.spec.md`;落點語意不同,`../../../ds-canonical/references/drag-canonical.md`「現行能力矩陣」)。
- 有階層、要拖進資料夾 → `TreeView`。
- 分頁列上直接拖分頁 → `TabsList enableReorder`(`../Tabs/tabs.spec.md`「拖曳排序」)。
- 只是一份可以點的選項、不需要排順序 → `DropdownMenu` / `SelectMenu`。
- 項目很多(上百)要捲動虛擬化 → 不在本元件範圍(短清單;DataTable 的虛擬捲動另有一套落點規則,drag-canonical.md invariant 5)。

## 近親分界

| 近親 | 差別 |
|---|---|
| `DataTableColumnVisibilityPanel` | 它是本元件的一個消費者:搜尋框、眼睛、全部顯示 / 隱藏、恢復預設都是它自己的固定零件;要「眼睛可以不要」的產品清單用本元件。 |
| `TreeView` | 樹:一棵一站 + 方向鍵、可拖進資料夾;本元件是平面短清單,每一列的控件各自一站(見「A11y 預設」)。 |
| `TabsList enableReorder` | 水平、被拖的是分頁本身(沒有把手),鍵盤是 Ctrl+Shift+Page Up / Page Down;本元件垂直、有把手、鍵盤是把手的抓取模式。兩者共用同一套感測器與接線(`lib/drag-sortable-list.ts`)。 |
| `MenuItem` | 本元件的列就是 `MenuItem`(role="presentation");`MenuItem` 自己不會排序。 |

## 結構

```
SortableList(div;gutter="surface" = List-as-region 選單列清單,"none" = 版面交給 className)
├─ 讀屏 polite 區域(sr-only,不佔版面)
└─ 列 × N
   ├─ SortableListItem:[鍵盤控件(只在可點的列,看不見)][把手 | 鎖頭][圖示?][名稱][後綴?]
   └─ 或自訂列:用 `useSortableListItem(id)` 接把手(例:排序面板的「欄位下拉 + 方向下拉 + 刪除」欄位列)
```

- **列的長相全部來自 `MenuItem` md**:列高、上下內距、字級、滑過與選中底色、後綴與名稱的最小距離(= 本列右內距,`../../patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」)。本元件不另寫列的樣式,只有名稱的截斷方式不同(見下「名稱」)。
- **清單外框**(`gutter="surface"`,預設)= List-as-region(`../../patterns/overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」判定條件:清單外框自帶 `py-2`、標 `data-layout-region="unbounded"`、列自帶 `px-loose`):上下 8px 是 DS 選單清單的固定內距(MenuGroup / DropdownMenuContent 同值);左右內距 = `--layout-space-loose`,`SortableList` 在自己身上設 `--item-px`(MenuItem 的客製點,「在清單容器設一次」),前緣對齊面板標題。這一塊原本由產品在清單外自己包(Dialog / Sheet 的註解寫法),三處同形狀後收進元件,產品不再寫死間距。`gutter="none"` 不給任何版面,給自訂列用(排序面板)。
- **名稱**單行截斷:不換行,放不下時尾端「…」,截斷了才在滑過時顯示全文(`../../patterns/element-anatomy/truncated-text.spec.md`「單行文字可能溢出容器 → 溢出時 `text-ellipsis` 截斷」;名稱用 `ItemLabel`,同改用前的欄位顯示面板)。不用 MenuItem 預設的 `line-clamp-1`:它遇到中間沒有斷點的名稱(例:`customer_acquisition_cost` 這種欄位 id)會硬裁、沒有「…」。
- **把手** = `ItemInlineActionButton` md + `GripVertical`,游標只有 grab(`../../lib/drag-visual.ts` `dragHandleCursorClass`;該檔記為 2026-05-07 v15.7 user directive「只 cursor-grab,不變 grabbing」,原話不在 repo,以該檔記載為準)。
- **圖示**(`startIcon`)代表內容 → 與名稱同色;把手是操作 → `fg-muted`(item-anatomy.spec.md「Icon 色彩原則」)。
- **鎖定的列**(`locked`):把手位換成 16px 鎖頭圖示(`fg-muted`)、不能拖、別列排不到它的位置;名稱在不能點的列用停用色,可點的列(例:固定在第一個的檢視,點了照樣切過去)維持正文色 —— 字色說的是能不能用,不能搬由鎖頭說(user 2026-12-22 對「甲:可點的鎖定列名稱用正文色,只把把手換成鎖頭」回「07-019甲」);它不放進 `items`。後綴照常畫,停用與否由後綴自己決定(例:欄位顯示面板鎖定欄的眼睛是停用的)。

## 參數

### `SortableList`

| 參數 | 必填 | 說明 |
|---|---|---|
| `items` | ✓ | 可以拖的列 id,由上到下。鎖定的列不放進來。 |
| `onReorder(next, move)` | ✓ | 放下且順序真的變了才呼叫。`next` = 搬完的 `items`;`move` = `{ id, overId, from, to }`。順序由產品持有,沒有內建的存法(M23(f))。清單只是完整順序的一部分時(例:欄位顯示面板有搜尋過濾、有面板沒列的選取欄),用 `move.id` / `move.overId` 在完整順序上搬。 |
| `getItemName(id)` | ✓ | 讀屏念的名稱;回 `undefined` 只念種類與位置。永不念內部 id(drag-canonical.md invariant 9)。 |
| `itemKind` | ✓ | 讀屏念的種類字:`'column'` / `'sort'` / `'item'` …,或產品自己的 `{ text: '檢視' }`(原樣念)。 |
| `announceOrder` | | 讀屏念「第 n 項,共 m 項」用的順序,預設 = `items`。清單只列出完整順序的一部分時傳完整的那一份。 |
| `gutter` | | `'surface'`(預設)= 浮層內文裡的選單列清單(List-as-region,見「結構」);`'none'` = 不給版面,自訂列由 `className` 排(排序面板:`flex flex-col gap-[var(--layout-space-tight)]`)。同 Command `gutter` 的 `'surface'` 一詞(`../Command/command.tsx`:清單放在有標題列的 Dialog / Popover 內文裡)。 |
| `escapeLayerElement` | | 拖曳中按 `Esc` 只取消拖曳的範圍(不傳 = 清單本身)。清單放在還有別的可聚焦控件的面板裡(搜尋框、「加排序」、底部「新增」)時傳面板根元素(呼叫端用 state 接 ref,同 `useDragAccessibility` 的 `container`);理由見「鍵盤」表 `Esc` 列。 |
| `className` / 其他 div 屬性 | | 照常傳到根節點。 |

### `SortableListItem`

| 參數 | 必填 | 說明 |
|---|---|---|
| `id` | ✓ | 同 `items` 裡的值(鎖定的列不在 `items` 裡)。 |
| `children` | ✓ | 名稱。 |
| `dragHandleLabel` | ✓ | 把手的讀屏名稱。一排同名分不出哪一列時帶名稱(`拖曳重排「清單」`)。 |
| `startIcon` | | 名稱前的圖示(LucideIcon)。 |
| `endContent` | | 列的右端後綴(例:眼睛鈕)。不傳 = 沒有後綴 —— **眼睛不是必帶的**。列自帶 hover 群組 `group/menu-item`(同 Sidebar 列 / AgentPanel 列),所以後綴用 `ItemSuffix hoverReveal`(預設群組 `menu-item`)就會滑過 / 鍵盤聚焦才出現、沒出現不佔位(BL-256)。 |
| `locked` | | 鎖定(見「結構」)。 |
| `onSelect` + `selectLabel` | 兩個一起 | 點整列 = 這一列的主要動作(例:切到這個檢視)。給了 `onSelect` 就必須給 `selectLabel`(型別層擋)。不給 = 這一列不能點。 |
| `selected` | | 選中(例:目前的檢視)。只有可點的列能標(型別層擋)。 |

**可點 / 不能點是兩種列,不是漏接**:可點的列有滑過底色與手指游標;不能點的列(只有把手與後綴)沒有 —— 同 `MenuItem`「點了會不會有反應」(`../Menu/menu-item.tsx` `interactive`;user D17 逐字問句「如果row不能被點擊就不會有hover底色吧？」)。這一條跟 meta-patterns M23(f)「禁以 callback 有無當渲染閘」不衝突:M23(f) 管的是規格列為固定零件的東西;本元件的固定零件是把手與名稱(恆渲染),「這一列能不能點」是兩種列的區別,由 `onSelect` + `selectLabel` 一起宣告(型別二擇一,同 Calendar `onCreateEvent` / `hideCreate` 的寫法)。

## 行為

- **拖曳**:按住把手移動 8px 才算開始(只是點一下不會變成拖曳,`DRAG_ACTIVATION_DISTANCE_PX`);其他列即時讓出位置;被拖的列跟著指標、原位半透明(`--opacity-disabled`)。放在原位 = 不呼叫 `onReorder`。
- **點把手**:不觸發列的動作(把手在可點的列裡時也一樣,含拖完放開那一下)。
- **點整列**(可點的列):呼叫 `onSelect`。點後綴裡的按鈕、連結、開關、輸入框只做那個控件的事,⋯ 選單裡的選項也一樣 —— 由列略過落在它們上面的點擊(`../../lib/pointer-press.ts`,同 `FileItem`),產品的按鈕不必、也不要自己擋冒泡(item-anatomy.spec.md「suffix 可以塞什麼」Inline Action 列)。
- **選中**:選中底色;滑鼠移到選中列上底色釘住不變(item-anatomy.spec.md「選中 × 互動疊加」)。
- **焦點框**:可點的列,鍵盤控件聚焦時框畫在整列上(內描邊);把手、後綴按鈕各畫自己的框。

## A11y 預設

| 對象 | 角色 / 屬性 |
|---|---|
| 列 | `role="presentation"`(外層不是 listbox / menu;列不宣告 option) |
| 把手 | dnd-kit 給的 `role="button"` + `aria-roledescription="sortable"` + 操作說明(`aria-describedby`);拖曳中不加 `aria-pressed`(`forwardDragActivatorAttributes`) |
| 可點的列的鍵盤控件 | 原生 `<button>`(看不見),`aria-label` = `selectLabel`,選中時 `aria-current="true"` |
| 播報 | `role="status"` `aria-live="polite"`:提起 / 移過(「移到『X』之前 / 之後」)/ 放下(「已移動…『名稱』,第 n 項,共 m 項」)/ 取消;字經 I18nProvider `drag-announcements` |

**鍵盤**:

| 鍵 | 焦點在 | 動作 |
|---|---|---|
| `Tab` / `Shift+Tab` | — | 每一列依序:鍵盤控件(可點的列)→ 把手 → 後綴按鈕 |
| `Enter` / 空白鍵 | 鍵盤控件 | `onSelect` |
| 空白鍵 / `Enter` | 把手 | 提起(抓取模式)→ `↑` `↓` 按一下移一格(要捲動才到得了的也是;跳過鎖定的列)→ 空白鍵 / `Enter` 放下;`Esc` 取消(drag-canonical.md invariant 7「小型可排序清單的把手」列) |
| `Esc` | 拖曳中(鍵盤或指標) | 只取消拖曳,外層 Popover / Dialog 不關(drag-canonical.md invariant 8)。`SortableList` 拖曳中掛 `Esc` 層:預設掛在清單上;傳 `escapeLayerElement` 就掛在那個元素(面板根)上。浮層守門是從**焦點**往上找這一層(`lib/overlay-escape.ts`),而指標拖曳時焦點可能還在面板裡清單外的控件上(Safari / macOS Firefox 點按鈕不移焦點),所以面板還有別的可聚焦控件時一律傳面板根(DataTable 兩個面板、Tabs 範例都這樣) |

Tab 停靠點是每一列各自的控件(不是「一串一站 + 方向鍵」):`keyboard-model-canonical.md`「列上有小按鈕的一串」的適用範圍只列了側欄、樹、FileUpload 檔案清單等,並明文「其他元件都不在本條」;要套到本元件是新的設計主張,不在本元件決定。

**拖曳的替代方式**:鍵盤抓取模式就是不用拖的路徑(WCAG 2.5.7 的單指標替代另由產品決定要不要加「移到最前」之類的選單項)。Atlassian 的建議是 "Always provide alternatives to dragging",做法之一是 "add inline menu items for each available outcome (eg \"move to top\")"([Atlassian 無障礙指引](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines));本元件目前提供鍵盤那一條,選單項那一條由產品在後綴自行加(例:`endContent` 放一顆 ⋯)。

## 組成面板

本元件只是清單;面板的殼用 Popover 的零件(`../Popover/popover.spec.md`、`../../patterns/overlay-surface/overlay-surface.spec.md`):

- 標題列 → `PopoverHeader` + `PopoverTitle`。
- 面板根 → 傳給 `SortableList` 的 `escapeLayerElement`(呼叫端用 state 接 ref):拖曳中焦點可能還在標題列 ×、搜尋框或底部「新增」上,`Esc` 只取消拖曳的範圍要蓋住整個面板(見「鍵盤」表 `Esc` 列)。
- 清單 → `PopoverBody className="!px-0 !py-0"`(List-as-region:body 撤內距)裡放 `SortableList`;清單外框的上下內距、unbounded 標記與列的左右內距由 `SortableList` 預設的 `gutter="surface"` 給,產品不另寫;放不下時只有它捲動。
- **底部的「新增」**(例:「新增檢視」)→ `PopoverFooter` 放 `Button variant="tertiary" size="sm" startIcon={Plus}`,固定在底部、不跟著捲。形狀依據是 Tabs「⌄ 面板內容」已定的檢視面板(標題列 + 清單(只有它捲動)+ 固定在底部的「新增檢視」,`../Tabs/tabs.spec.md`);按鈕用 `tertiary` 照 DS 面板「加一筆」的寫法(篩選面板「加篩選」、排序面板「加排序」,`../DataTable/data-table.spec.md`「CTA 位置」)。本元件不提供「清單最後一列就是建立列」(選單列樣式的建立列)。Tabs 展示「專案檢視分頁」照這個組。

## 空值

`items` 是空陣列、沒有列 → 清單不畫任何列(只剩不佔版面的讀屏區域)。要不要顯示「還沒有任何…」由面板決定(排序面板的做法:沒有條件時不畫清單,只留「加排序」)。

## 禁止事項

- ❌ 在本元件外再包一層 `DndContext` / `SortableContext`,或自己 import `@dnd-kit` 組同一種清單 —— 用本元件。
- ❌ 自刻列(`<div className="flex …"><GripVertical/>…`)—— 選單列樣式用 `SortableListItem`;欄位列等自訂列用 `useSortableListItem` 接把手,把手照樣是 `ItemInlineActionButton` + `GripVertical`。
- ❌ 把鎖定的列放進 `items`(會變成可以排到它的位置上)。
- ❌ 拿內部 id 當 `getItemName` 的回傳(讀屏會念 id)。
- ❌ 在把手上加 `active:cursor-grabbing`(把手只有 grab 游標,drag-visual.ts)。
- ❌ 不能點的列標 `selected`(型別層擋;選中是「點了換到這一列」的結果)。
- ❌ 用 `SortableListItem` 的清單在外面自己包 `py-2` / 標 `data-layout-region` / 設 `--item-px` —— 預設 `gutter="surface"` 已給;自己的版面只在 `gutter="none"`(自訂列)時寫。

## 相關

- `../../../ds-canonical/references/drag-canonical.md`(小型可排序清單、invariant 7 / 8 / 9)
- `../../lib/drag-sortable-list.ts`(感測器與把手接線)、`../../lib/drag-announcements.ts`(播報、`Esc` 層)
- `../../patterns/element-anatomy/item-anatomy.spec.md`(Family 1、整列可點時誰當那顆控件、選中 × 互動疊加)
- `../Menu/menu-item.spec.md`(列的樣式)
- 消費者:`../DataTable/data-table.spec.md` L4(欄位顯示面板 / 排序面板)、`../Tabs/tabs.spec.md`「⌄ 面板內容」

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
