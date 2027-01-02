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

**實作基礎**:自建,把 dnd-kit(`DndContext` + `SortableContext`)、DS 既有的感測器與把手接線(`lib/drag-sortable-list.ts`)、播報與 `Esc` 層(`lib/drag-announcements.ts`)、列(`MenuItem`)組在一起。Radix 沒有可排序清單,dnd-kit 只給零件([dnd-kit Sortable](https://dndkit.com/presets/sortable))。用本元件的產品不必 import `@dnd-kit`。本元件做不到、要直接用 dnd-kit 時(看板這類,見 `../../../ds-canonical/references/drag-canonical.md`),自己裝,版本範圍跟 DS 一致:頁面上有兩份時,拖曳會沒有反應。

**現在用它的地方**:DataTable 欄位顯示面板(`../DataTable/data-table-column-visibility-panel.tsx`)、DataTable 排序面板(`../DataTable/data-table-sort-manager.tsx`)、Tabs 展示「專案檢視分頁」的 ⌄ 面板(`../Tabs/tabs.stories.tsx`)。

## 為什麼是新元件,不是既有元件加參數(meta-patterns M18 / M21 prop variant test)

既有的元件都沒有這份契約 ——「一份順序(`items: string[]`)+ 拖完的新順序(`onReorder`)」:

- `MenuItem` 只有單列;`DataTableColumnVisibilityPanel` 的搜尋框、眼睛、全部顯示是它的固定零件,不能改成可以不要;`TreeView` 是樹(一棵一站 + 方向鍵);`DropdownMenu` 是選單,放不進把手。
- React Aria 把拖曳做成參數、接在既有的清單元件上([React Aria dnd](https://react-aria.adobe.com/dnd));本 DS 沒有公開的一般清單元件可以接。**日後有了(GridList 那一類),本元件收成它的一個參數,不並存兩份。**

## 命名(AGENTS.md「命名與語言一致性」三重 test)

命名的查證表 → `governance/archive/2026-12-23-spec-moved/sortable-list.md`。要再加名字時沿用這幾個意思:

| 名字 | 意思 | 別用成 |
|---|---|---|
| `SortableList` / `SortableListItem` | 「小型可排序清單」與它的一列(`../../../ds-canonical/references/drag-canonical.md`) | — |
| `onReorder` | 收到搬完的新順序(同 `TabsList onReorder`) | DataTable 的列重排是 `onRowReorder`,簽名不同 |
| `gutter` | 清單外框的版面,值同 Command(`'surface'` = 放在有標題列的浮層內文裡) | `layout`:ChipGroup / AppShell 的 `layout` 是別的意思 |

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
| `TreeView` | 樹:一棵一站 + 方向鍵、可拖進資料夾;本元件是短清單,建議只帶一層子清單(`nested`),每一列的控件各自一站(見「A11y 預設」)。 |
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
- **清單外框**(`gutter="surface"`,預設)= List-as-region(`../../patterns/overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」判定條件:清單外框自帶 `py-2`、標 `data-layout-region="unbounded"`、列自帶 `px-loose`):上下 8px 是 DS 選單清單的固定內距(MenuGroup / DropdownMenuContent 同值);左右內距 = `--layout-space-loose`,`SortableList` 在自己身上設 `--item-px`(MenuItem 的客製點,「在清單容器設一次」),前緣對齊面板標題。產品不在外面再包一次。`gutter="none"` 不給任何版面,給自訂列(排序面板)與 `nested` 的子清單用。
- **名稱**單行截斷:不換行,放不下時尾端「…」,截斷了才在滑過時顯示全文(`../../patterns/element-anatomy/truncated-text.spec.md` 檔頭「定位」;名稱用 `ItemLabel`,同改用前的欄位顯示面板)。不用 MenuItem 預設的 `line-clamp-1`:它遇到中間沒有斷點的名稱(例:`customer_acquisition_cost` 這種欄位 id)會硬裁、沒有「…」。
- **把手** = `ItemInlineActionButton` md + `GripVertical`,游標只有 grab、按下去也不變(`../../lib/drag-visual.ts` `dragHandleCursorClass`;該檔記為 user directive「只 cursor-grab,不變 grabbing」,原話不在 repo)。
- **圖示**(`startIcon`)代表內容 → 與名稱同色;把手是操作 → `fg-muted`(item-anatomy.spec.md「Icon 色彩原則」)。
- **鎖定的列**(`locked`):把手位換成 16px 鎖頭圖示(`fg-muted`)、不能拖、別列排不到它的位置;名稱在不能點的列用停用色,可點的列(例:固定在第一個的檢視,點了照樣切過去)維持正文色 —— 字色說的是能不能用,不能搬由鎖頭說(user 2026-12-22 對「甲:可點的鎖定列名稱用正文色,只把把手換成鎖頭」回「07-019甲」)。鎖定的列不放進 `items`。底下還有清單的列(`nested`,例:欄位顯示面板的組名)也維持正文色:鎖的只是整組不能搬,組裡的列照樣能用【AI 推導:照同一句理由】。後綴照常畫,停用與否由後綴自己決定(例:欄位顯示面板鎖定欄的眼睛是停用的)。
- **拖曳中的列**:整列跟著移、大小不變;經過比它高或矮的列(例:底下有清單的組名)也不拉長或壓扁【AI 推導】。

## 參數

### `SortableList`

| 參數 | 必填 | 說明 |
|---|---|---|
| `items` | ✓ | 可以拖的列 id,由上到下。鎖定的列不放進來。 |
| `onReorder(next, move)` | ✓ | 放下且順序真的變了才呼叫。`next` = 搬完的 `items`;`move` = `{ id, overId, from, to }`。順序由產品持有,沒有內建的存法(M23(f))。清單只是完整順序的一部分時(例:欄位顯示面板有搜尋過濾、有面板沒列的選取欄),用 `move.id` / `move.overId` 在完整順序上搬。 |
| `getItemName(id)` | ✓ | 讀屏念的名稱;回 `undefined` 只念種類與位置。永不念內部 id(drag-canonical.md invariant 9)。 |
| `itemKind` | ✓ | 讀屏念的種類字:`'column'` / `'sort'` / `'item'` …,或產品自己的 `{ text: '檢視' }`(原樣念)。 |
| `announceOrder` | | 讀屏念「第 n 項，共 m 項」用的順序,預設 = `items`。清單只列出完整順序的一部分時傳完整的那一份。 |
| `gutter` | | `'surface'`(預設)= 浮層內文裡的選單列清單(List-as-region,見「結構」);`'none'` = 不給版面,自訂列由 `className` 排(排序面板:`flex flex-col gap-[var(--layout-space-tight)]`)。同 Command `gutter` 的 `'surface'` 一詞(`../Command/command.tsx`:清單放在有標題列的 Dialog / Popover 內文裡)。 |
| `className` / 其他 div 屬性 | | 照常傳到根節點。 |

升版對照:`escapeLayerElement` 在 0.1.0-beta.168 移除,不用換成別的 —— 拖曳中按 `Esc` 一律只取消拖曳,不看焦點在哪。

### `SortableListItem`

| 參數 | 必填 | 說明 |
|---|---|---|
| `id` | ✓ | 同 `items` 裡的值(鎖定的列不在 `items` 裡)。 |
| `children` | ✓ | 名稱。 |
| `dragHandleLabel` | ✓ | 把手的讀屏名稱(鎖定列型別上也要給,但那裡畫的是鎖頭、念「已鎖定」)。一排同名分不出哪一列時帶名稱(`拖曳重排「清單」`)。 |
| `startIcon` | | 名稱前的圖示(LucideIcon)。 |
| `endContent` | | 列的右端後綴(例:眼睛鈕)。不傳 = 沒有後綴 —— **眼睛不是必帶的**。列自帶 hover 群組 `group/menu-item`(同 Sidebar 列 / AgentPanel 列),所以後綴用 `ItemSuffix hoverReveal`(預設群組 `menu-item`)就會滑過 / 鍵盤聚焦才出現、沒出現不佔位(BL-256)。 |
| `locked` | | 鎖定(見「結構」)。 |
| `nested` | | 這一列底下的子清單(再放一份 `SortableList gutter="none"`,縮排由它的 `className` 給)。拖這一列時子清單跟著走,落點看指標停在哪一列(整塊好幾列高,看中心會要多拖半塊才換位);子清單裡的列只在裡面排,拖不到外面。例:欄位顯示面板的組名列(`../DataTable/data-table-header.spec.md`「欄位顯示面板照組列」)。不是多層的樹 —— 要跨層搬、要展開收合用 `TreeView`。 |
| `onSelect` + `selectLabel` | 兩個一起 | 點整列 = 這一列的主要動作(例:切到這個檢視)。給了 `onSelect` 就必須給 `selectLabel`(型別層擋)。不給 = 這一列不能點。 |
| `selected` | | 選中(例:目前的檢視)。只有可點的列能標(型別層擋)。 |

**可點與不能點是兩種列**(看有沒有給 `onSelect` + `selectLabel`):

| | 可點的列 | 不能點的列 |
|---|---|---|
| 滑過底色、手指游標 | 有 | 沒有 —— 同 `MenuItem`「點了會不會有反應」(`../Menu/menu-item.tsx` `interactive`;user D17 逐字問句「如果row不能被點擊就不會有hover底色吧？」) |
| 可以標 `selected` | 可以 | 不行(型別擋) |
| 鎖定時的名稱顏色 | 正文色 | 停用色;底下還有清單的列(例:組名)維持正文色(見「結構」鎖定的列) |

把手與名稱是固定零件,兩種列都有;「能不能點」是產品宣告的,不是少接一個回呼(meta-patterns M23(f) 不適用)。

## 行為

- **拖曳**:按住把手移動 8px 才算開始(只是點一下不會變成拖曳,`DRAG_ACTIVATION_DISTANCE_PX`);其他列即時讓出位置;被拖的列跟著指標、原位半透明(`--opacity-disabled`)。放在原位 = 不呼叫 `onReorder`。
- **點把手**:不觸發列的動作(把手在可點的列裡時也一樣,含拖完放開那一下)。
- **點整列**(可點的列):呼叫 `onSelect`。點後綴裡的按鈕、連結、開關、輸入框只做那個控件的事,⋯ 選單裡的選項也一樣 —— 由列略過落在它們上面的點擊(`../../lib/pointer-press.ts`,同 `FileItem`),產品的按鈕不必、也不要自己擋冒泡(item-anatomy.spec.md「suffix 可以塞什麼」Inline Action 列)。可打分的評分、滑桿(連軌道)也算控件。
- **選中**:選中底色;滑鼠移到選中列上底色釘住不變(item-anatomy.spec.md「選中 × 互動疊加」)。
- **焦點框**:可點的列,鍵盤控件聚焦時框畫在整列上(內描邊;框由別的元素畫的判準 = `ds-canonical/references/focus-canonical.md`「問題一之二」);把手、後綴按鈕各畫自己的框。
- **焦點所在的那一列從外面拿掉**(別人刪了它、產品換了項目;不是使用者按的):焦點到下一列的第一顆(可點的列 = 鍵盤控件,其他 = 把手),沒有下一列就上一列,整份清空 = 清單本身。順序的 owner = `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」;使用者按列上的「移除」由產品呼叫 `focusAfterCollectionRemoval`。

## A11y 預設

| 對象 | 角色 / 屬性 |
|---|---|
| 列 | `role="presentation"`(外層不是 listbox / menu;列不宣告 option) |
| 鎖定的列的鎖頭 | `role="img"`,名稱「已鎖定」(I18nProvider `sortable-list.locked`):不能搬只有它在說,沒有名稱讀屏就聽不出來([WCAG 1.1.1](https://www.w3.org/TR/WCAG22/#non-text-content));可點的列,鍵盤控件的 `aria-describedby` 指到它 |
| 把手 | dnd-kit 給的 `role="button"` + `aria-roledescription="sortable"` + 操作說明(`aria-describedby`);拖曳中不加 `aria-pressed`(`forwardDragActivatorAttributes`) |
| 可點的列的鍵盤控件 | 原生 `<button>`(看不見),`aria-label` = `selectLabel`,選中時 `aria-current="true"` |
| 播報 | `role="status"` `aria-live="polite"`:提起 / 移過(「移到『X』之前 / 之後」)/ 放下(「已移動…『名稱』，第 n 項，共 m 項」)/ 取消;字經 I18nProvider `drag-announcements` |

**鍵盤**:

| 鍵 | 焦點在 | 動作 |
|---|---|---|
| `Tab` / `Shift+Tab` | — | 每一列依序:鍵盤控件(可點的列)→ 把手 → 後綴按鈕 |
| `Enter` / 空白鍵 | 鍵盤控件 | `onSelect` |
| 空白鍵 / `Enter` | 把手 | 提起(抓取模式)→ `↑` `↓` 按一下移一格(要捲動才到得了的也是;跳過鎖定的列)→ 空白鍵 / `Enter` 放下;`Esc` 取消(drag-canonical.md invariant 7「小型可排序清單的把手」列) |
| `Esc` | 拖曳中(鍵盤或指標) | 只取消拖曳,外層 Popover / Dialog 不關,焦點在清單外也一樣(drag-canonical.md invariant 8) |

**每一列的控件各自一站**,不是「一串一站 + 方向鍵」:那一條(`keyboard-model-canonical.md`「列上有小按鈕的一串」)只適用側欄、樹、FileUpload 檔案清單等,明文「其他元件都不在本條」。

**拖曳的替代方式**:用鍵盤的人走把手的抓取模式。只用滑鼠或手指、但不能拖的人(WCAG 2.5.7)需要「移到最前」之類的選單項,本元件沒有內建,由產品決定、放在後綴(例:`endContent` 放一顆 ⋯)—— Atlassian 同樣建議 "add inline menu items for each available outcome (eg \"move to top\")"([Atlassian 無障礙指引](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines))。

## 組成面板

本元件只是清單;面板的殼用 Popover 的零件(`../Popover/popover.spec.md`、`../../patterns/overlay-surface/overlay-surface.spec.md`):

- 標題列 → `PopoverHeader` + `PopoverTitle`。
- 清單 → `PopoverBody className="!px-0 !py-0"` 裡放 `SortableList`,內距由預設的 `gutter="surface"` 給(見「結構」);放不下時只有它捲動。
- **底部的「新增」**(例:「新增檢視」)→ `PopoverFooter` 放 `Button variant="tertiary" size="sm" startIcon={Plus}`,固定在底部、不跟著捲;不做成清單的最後一列(本元件沒有「建立列」)。形狀照 `../Tabs/tabs.spec.md`「⌄ 面板內容」,按鈕的 variant 與字照 DS 面板「加一筆」的寫法(`../DataTable/data-table.spec.md`「CTA 位置」);位置不照它:篩選面板那顆緊貼最後一條、跟著捲,清單這顆固定在底部。完整範例:Tabs 展示「專案檢視分頁」。

## 空值

`items` 是空陣列、沒有列 → 清單不畫任何列(只剩不佔版面的讀屏區域)。要不要顯示「還沒有任何…」由面板決定(排序面板的做法:沒有條件時不畫清單,只留「加排序」)。

## 載入中

本元件沒有 `loading` 參數【AI 推導】:

- **第一次載入,還沒有列** → 產品在清單的位置放骨架列(版面已經知道、只差資料,`../Skeleton/skeleton.spec.md`「何時用」),`aria-busy` 設在外層容器;到齊了才換成 `SortableList`。樹也是這樣做(`../TreeView/tree-view.spec.md`「Loading 整棵樹」)。不先畫一部分列:順序還不完整時拖了,存下來的順序會漏掉還沒到的。
- **已經有列,在背景更新或存順序** → 清單照常畫、照常能拖,不換回骨架。

## 禁止事項

- ❌ 在本元件外再包一層 `DndContext` / `SortableContext`,或自己 import `@dnd-kit` 組同一種清單 —— 用本元件。
- ❌ 自刻列(`<div className="flex …"><GripVertical/>…`)—— 選單列樣式用 `SortableListItem`;欄位列等自訂列用 `useSortableListItem` 接把手,把手照樣是 `ItemInlineActionButton` + `GripVertical`。
- ❌ 把鎖定的列放進 `items`(會變成可以排到它的位置上)。
- ❌ 拿內部 id 當 `getItemName` 的回傳(讀屏會念 id)。
- ❌ 在把手上加 `active:cursor-grabbing`(見「結構」把手)。
- ❌ 用 `SortableListItem` 的清單在外面自己包 `py-2` / 標 `data-layout-region` / 設 `--item-px` —— 預設 `gutter="surface"` 已給;自己的版面只在 `gutter="none"`(自訂列、`nested` 的子清單)時寫。

## 相關

- `../../../ds-canonical/references/drag-canonical.md`(小型可排序清單、invariant 7 / 8 / 9)
- `../../lib/drag-sortable-list.ts`(感測器與把手接線)、`../../lib/drag-announcements.ts`(播報、`Esc` 層)
- `../../patterns/element-anatomy/item-anatomy.spec.md`(Family 1、整列可點時誰當那顆控件、選中 × 互動疊加)
- `../Menu/menu-item.spec.md`(列的樣式)
- 消費者:`../DataTable/data-table.spec.md` L4(欄位顯示面板 / 排序面板)、`../Tabs/tabs.spec.md`「⌄ 面板內容」

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
