---
component: ContextMenu
family: 1
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isOverlay
benchmark:
  - Radix ContextMenu primitive: github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx
  - shadcn ContextMenu: github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/context-menu.tsx
  - Ant Design Dropdown trigger contextMenu: github.com/ant-design/ant-design/blob/cc3be0d7677e19addfa0a5b50557160b35275adb/components/dropdown/dropdown.tsx
  - Fluent Menu openOnContext: github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx
  - MUI Menu context menu demo: github.com/mui/material-ui/blob/e6780ad2aca4dffb311ada5f04ad071d255b4723/docs/data/material/components/menus/demos/context/ContextMenu.tsx
---

# ContextMenu 設計原則

## 定位

ContextMenu 是**在一塊內容上按右鍵打開的動作選單**:檔案列、表格列、分頁鈕這類「本身另有主要用途」的東西,把跟它有關的次要動作(重新命名、複製連結、刪除)收在右鍵裡。觸控長按、鍵盤 `Shift+F10` / 選單鍵是同一個選單的等價打開方式。

**Layout Family**:本元件是 `../../patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1(Menu item layout)** 消費者 —— 選單裡的項目**就是** DropdownMenu 的項目(`DropdownMenuItem` / `DropdownMenuCheckboxItem` / `DropdownMenuRadioGroup` + `DropdownMenuRadioItem` / `DropdownMenuSub` 三件 / `DropdownMenuLabel` / `DropdownMenuSeparator` / `DropdownMenuGroup`),外觀、尺寸、狀態、停用原因、鍵盤全照 `../DropdownMenu/dropdown-menu.spec.md`,本元件不另寫一份。

**實作基礎**:DS `DropdownMenu`(受控)+ 放在指標位置的透明錨點(當 `DropdownMenuTrigger`)+ `DropdownMenuContent`。**不另裝** `@radix-ui/react-context-menu`:它的項目零件跟 DropdownMenu 的不通用(兩個套件各自建一份選單 context),要用就得把 DS 的五種項目、停用原因、`Tab` / 子選單 `Esc` 的改寫再做一份(meta-patterns M23:DS 既有 canonical 優先,不另做一套選單外觀)。打開的手勢照 Radix ContextMenuTrigger:右鍵擋掉瀏覽器選單、開在指標位置,觸控 / 筆按住 700ms 算長按,巢狀的觸發區只開最內層(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L109-L207>)。

**為什麼做成元件**(user 2026-11-29 逐字:「我們要做的是通用元件」,整段原話記在待辦 BL-077 的證據;據此的判準「世界級普遍有 → 做進元件」【AI 推導】):右鍵選單在世界級是一個獨立零件或選單的一種打開方式 —— Radix 與 shadcn 有 `ContextMenu`(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>、<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/context-menu.tsx>);Ant Design 是 `Dropdown` 的 `trigger={['contextMenu']}`,而且這時自動對齊指標位置(`const alignPoint = !!triggerActions?.includes('contextMenu');`,<https://github.com/ant-design/ant-design/blob/cc3be0d7677e19addfa0a5b50557160b35275adb/components/dropdown/dropdown.tsx#L252>);Fluent 是 `Menu` 的 `openOnContext`(<https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx#L98>);MUI 用同一個 `Menu` 加 `anchorReference="anchorPosition"` 開在指標位置(<https://github.com/mui/material-ui/blob/e6780ad2aca4dffb311ada5f04ad071d255b4723/docs/data/material/components/menus/demos/context/ContextMenu.tsx#L58-L61>)。2026-12-01 之前 DS 沒有它,唯一的先例是 AgentPanel 入口鈕自組的受控 DropdownMenu + 透明錨點,下游(workspace 分頁右鍵「編輯 / 刪除」)因此做不了(待辦 BL-077)。

**命名**(`../../../ds-canonical/references/naming-conventions.md` 三重測試)【AI 推導】:(1) 對齊既有詞彙:零件名照 DropdownMenu 那一套的形狀 —— `ContextMenu` / `ContextMenuTrigger` / `ContextMenuContent` 對 `DropdownMenu` / `DropdownMenuTrigger` / `DropdownMenuContent`;項目不另取 `ContextMenuItem` 這類別名,直接用 `DropdownMenu*` 項目(同一個元件不取兩個名字);(2) 世界級用這個詞:Radix 與 shadcn 的 `ContextMenu` / `ContextMenuTrigger` / `ContextMenuContent`(<https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/context-menu.tsx>、<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>),Ant Design 的觸發值也叫 `contextMenu`(<https://github.com/ant-design/ant-design/blob/cc3be0d7677e19addfa0a5b50557160b35275adb/components/dropdown/dropdown.tsx#L252>);(3) 不撞名:DS 裡 `ContextMenu` 先前只出現在「未來的 ContextMenu」註解,沒有別的意思。

### 與 DropdownMenu 的分界

| | DropdownMenu | ContextMenu |
|---|---|---|
| 觸發點 | 一顆看得到的鈕(`⋯` / 「更多」),**它的主要用途就是開選單** | 一塊**另有主要用途**的內容(檔案列、表格列、分頁鈕),右鍵 / 長按 / 選單鍵才開 |
| 開在哪裡 | 觸發鈕下方 | 指標位置(鍵盤打開時:焦點元素左下) |
| 項目、外觀、鍵盤 | — | 同 DropdownMenu |

依據:Microsoft「If the host element is a button or some other command element whose primary role is to present additional commands, use a menu. If the host element is some other type of element that has another primary purpose (such as presenting text or an image), use a context menu.」(<https://learn.microsoft.com/en-us/windows/apps/design/controls/menus-and-context-menus>)。

---

## 何時用

- **檔案 / 附件清單**:右鍵一個檔案 →「重新命名 / 複製連結 / 下載 / 刪除」
- **表格列**:右鍵一列訂單 →「檢視詳情 / 複製訂單編號 / 封存」
- **分頁 / 檢視切換鈕**:右鍵一個檢視分頁 →「重新命名 / 刪除檢視」(分頁的左鍵用途是切換,動作收在右鍵)
- **畫布上的物件**:右鍵一張看板卡片 →「移到… / 複製連結 / 封存」

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 動作**只**放在右鍵裡 | 同樣的動作另放一個看得到的入口(列上 `⋯` 的 DropdownMenu、工具列按鈕),右鍵當捷徑 | 右鍵選單平常看不到;Apple「Always make context menu items available in the main interface, too.」(<https://developer.apple.com/design/human-interface-guidelines/context-menus.md>) |
| 觸發點是一顆專門開選單的鈕 | `DropdownMenu` | 見上方「與 DropdownMenu 的分界」 |
| 選值(選完值留在欄位裡) | `Select` / `SelectMenu` | 同 DropdownMenu「何時不用」 |
| 很少用、進階的動作 | 放在頁面的「更多」選單或設定頁 | Apple「A context menu isn't for providing advanced or rarely used items」(<https://developer.apple.com/design/human-interface-guidelines/context-menus.md>) |
| 頁面上一般文字、輸入框 | 不接 —— 留給瀏覽器自己的右鍵選單(複製、貼上、拼字) | 擋掉瀏覽器選單會拿走使用者習慣的功能 |

---

## 結構

```
ContextMenu                 ← 開關狀態 + 這一次的錨點(右鍵位置 / 焦點元素)
  ContextMenuTrigger        ← 觸發區:收右鍵、長按、Shift+F10 / 選單鍵(asChild = 合到檔案列 / 表格 / 分頁鈕上)
  ContextMenuContent        ← 浮層 = DropdownMenuContent(size / minWidth / maxHeight / virtualScroll 同它)
    DropdownMenuItem …      ← 項目一律用 DropdownMenu 的零件(Group / Label / Separator / CheckboxItem / RadioGroup / Sub 同)
```

- **一個 ContextMenu 一個觸發區**。一長串列各自要選單時,每一列一個 ContextMenu;或整張表一個 ContextMenu,在 `ContextMenuTrigger` 的 `onContextMenu` / `onKeyDown` 記下是哪一列(範例「表格列右鍵」)。
- **同一份項目另放一個看得到的入口**(見「禁止事項」第一條):列尾 `⋯`(`MoreVertical`)開的 DropdownMenu、表格 `rowActions`、分頁 `inlineAction`,項目寫成一個元件、兩個選單共用 —— 鍵盤停得到那顆 `⋯` 就能完成同樣的動作(三則範例都這樣寫)。
- **沒有 `open` / `defaultOpen`**:右鍵選單一定是使用者在某個位置打開的(同 Radix ContextMenu 的 Root 參數,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>);要知道開關用 `onOpenChange`。
- `ContextMenuContent` 不收 `side` / `align` / `sideOffset` / `alignOffset`:開在哪裡由下一節決定,產品只選對齊什麼(`ContextMenuTrigger` 的 `anchor`)。

## 開在哪裡

先看觸發區的大小,選 `ContextMenuTrigger` 的 `anchor`:

| 觸發區 | `anchor` | 為什麼 |
|---|---|---|
| 大片的內容:檔案列、表格列、卡片 | `pointer`(預設) | 對齊整列的話,選單會離滑鼠很遠 |
| 一顆小東西:按鈕、分頁 | `trigger` | 位置跟左鍵開的 `DropdownMenu` 一樣,不隨點在哪個像素跳動,也不蓋住被點的那一顆 |

**來源**:user 2026-12-23 看浮動鈕的右鍵選單改前改後的圖時留言(逐字)「但也是可以跟 tab item 一樣定義點擊右鍵的話選單可以跟點擊左鍵是相同的長法吧？」。大片的內容照舊開在指標旁【AI 推導,已回覆 user】。外部:macOS 的 Dock 是一顆顆圖示,右鍵選單從圖示長出來(<https://developer.apple.com/design/human-interface-guidelines/dock-menus.md>:「A stylized representation of a menu extending from an icon in the Dock.」);Radix 與 Fluent 的右鍵選單一律跟著指標,沒有這個選項(Radix 出處見下表,Fluent `setContextTarget` <https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx#L173-L174>)。

**`anchor="trigger"`**:右鍵、長按、`Shift+F10` 都開在同一個位置 —— 觸發區下方(下面放不下開上方),間距同一般浮層(`OVERLAY_SIDE_OFFSET`);左緣對齊,觸發區在容器右三分之一時改右緣對齊(`../../tokens/elevation/elevation.spec.md`「擺放」第 2 條,由 DS 量了判)。

**`anchor="pointer"`**:

| 怎麼打開 | 錨點 | 選單位置 |
|---|---|---|
| 右鍵 / 觸控長按 | 指標那一個點 | 選單左上角在指標右邊 2px、上緣對齊指標;右邊放不下翻到左邊,左右都放不下照 `../../tokens/elevation/elevation.spec.md`「擺放」第 3 條,下面放不下往上推進視窗(Radix ContextMenu 預設 `side="right"` `sideOffset={2}` `align="start"`,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L254-L256>;常數 `tokens/elevation/overlay-geometry.ts` `OVERLAY_POINTER_OFFSET`) |
| `Shift+F10` / 選單鍵 | 焦點元素的起始邊 | 焦點元素左下方,間距同一般浮層(`OVERLAY_SIDE_OFFSET`;MDN:「the context menu is displayed at the bottom left of the focused element」,<https://developer.mozilla.org/en-US/docs/Web/API/Element/contextmenu_event>) |

- 選單開著時在觸發區別處再按右鍵:先收起,再打開(`pointer` 時在新的位置)。
- 寬度、高度上限、捲動、密度(跟觸發區那一區)、深淺色全照 DropdownMenu。

## 怎麼收起

同 DropdownMenu「鍵盤操作」與「A11y 預設」(`Esc` 只關最內層、`Tab` 收起全部並往下走、選了項目收起、點外面收起);多一條:

- **在選單外面捲動(滾輪、手指拖)= 收起**。錨點是固定在視窗上的一個點,內容捲走之後選單會指著別的東西 —— DS 的錨定浮層在錨點不在畫面上時藏起來、不指著別處(`OVERLAY_HIDE_WHEN_DETACHED`,`../Popover/popover.spec.md`「錨點不在畫面上」、`../Tooltip/tooltip.spec.md`「邊界狀態」「錨點失去版面」),點錨點量不到「捲走」,改成收起。Fluent 的右鍵選單同一條(「only close on scroll for context」,<https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx#L375-L376>)。選單自己裡面捲動不算;`modal` 時背景本來就捲不動,不適用。【AI 推導 2026-12-01:非 modal 的右鍵選單只查到 Fluent 這一家的一手做法;Radix ContextMenu 預設 `modal = true`(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L51>),modal 選單開著時背景不能捲(`ScrollLockWrapper = disableOutsideScroll ? RemoveScroll : React.Fragment`,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/menu/src/menu.tsx#L441>),不會遇到這一題】
- 長按打開後手指沒放開就移動到「開始拖曳」的距離(`lib/drag-visual.ts` `DRAG_ACTIVATION_DISTANCE_PX`)= 收起(長按變成拖曳);還沒到長按時間就移動到這個距離 = 不開。

---

## 禁止事項

- ❌ 動作**只**放在右鍵裡 —— 觸控、鍵盤、不知道有右鍵的人都找不到;同一組動作另有看得到的入口(見「何時不用」第一列)
- ❌ 在 `ContextMenuContent` 裡放手刻的列或自己的選單外觀 —— 項目一律用 `DropdownMenu*` 零件
- ❌ 自己再組「受控 DropdownMenu + 透明錨點 + `onContextMenu`」—— 2026-12-01 前的做法,用本元件
- ❌ 把觸發區包在一般文字段落、輸入框上 —— 會拿走瀏覽器的複製 / 貼上選單
- ❌ 巢狀兩層觸發區卻期待外層也開 —— 只開最內層(同 Radix,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L186-L189>)

---

## 邊界案例

- **停用**:`<ContextMenuTrigger disabled>` 右鍵 / 長按 / 選單鍵都不開,瀏覽器自己的右鍵選單照常出現;觸發區帶 `data-context-menu-disabled`。
- **暫時不能用的項目 = 停用並說明原因**(`disabled` + `disabledReason`),不藏起來:照 DropdownMenu「邊界案例」停用項的原因(`../DropdownMenu/dropdown-menu.spec.md`,user 2026-11-28「若是變成 disable 狀態按照我們ds的一致設計語言本來就建議要有說明吧？」)。Apple 對右鍵選單的建議相反(「Hide unavailable menu items, don't dim them.」,<https://developer.apple.com/design/human-interface-guidelines/context-menus.md>),與 DS 既有規則衝突時 DS 優先(meta-patterns M23)。載入中 / 沒有可用動作同 DropdownMenu「邊界案例」。
- **觸發區的狀態**:開著時觸發區帶 `data-context-menu-state="open"`(關著 `closed`),要讓被右鍵的那一列在選單開著時顯示「目前這一列」由產品自己決定要不要上樣式。**觸發區不寫 `data-state` / `data-disabled`**:合到分頁鈕、切換鈕這類自帶狀態的元件上時,那個元件的選中 / 停用記號照舊(0.1.0-beta.158 規格核對前寫了這兩個,分頁的選中記號被蓋成 `closed`、底線消失);同一個思路見 `../../lib/toggle-under-tooltip.tsx`(Tooltip 的狀態改掛 `data-tooltip-state`)。
- **長按之後放開手指**:那一下 click 不算點擊(不開檔、不切分頁);下一次按下才恢復。
- **打開選單的那一下放開,不選項目**:macOS / Linux 的右鍵在按下時就打開選單、觸控長按打開時手指還在 —— 放開時如果落在選單的項目上,而且離按下的點不到「開始拖曳」的距離(`lib/drag-visual.ts` `DRAG_ACTIVATION_DISTANCE_PX`),那只是放開,**不選項目、選單留著**;用滑鼠按住拖過這個距離到某一項再放開 = 選那一項(按住拖選;觸控長按打開後手指移動照上一條「長按打開後手指沒放開就移動…= 收起」,不是拖選)。不能靠「選單開在指標旁邊、不會蓋到指標」:選單進場時從起始邊滑進來 8px、靠視窗邊時又被往回推,剛打開的幾個影格項目就在指標底下。Radix 的選單項目對「不是在它身上按下」的放開會補一個 click(<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/menu/src/menu.tsx#L704-L709>),本元件在這一下放開時 `preventDefault` 讓它不補(`context-menu.tsx` `ignoreOpeningRelease`);放開、取消或下一次按下就不再攔(Windows 右鍵在放開後才打開,下一次按下就是新的一下)。【AI 推導 2026-12-07:由上一條「長按之後放開手指」、「開在哪裡」與 DS「拖曳 vs 點擊以放開點離按下點的距離判」推出。這不是照搬升版前的行為:0.1.0-beta.160 按右鍵立刻放開選單留著,但按住 30–60ms 再放開一樣會落在項目上並執行(升版前就有的隱患);0.1.0-beta.161 的依賴升版後,離視窗底 40px 處連按下立刻放開也落在「刪除」上並執行(BL-233 同族回歸)。本條兩種一併擋掉】
- **鍵盤打開的位置**:焦點元素很寬(整列可聚焦)時開在那一列的左下,不是滑鼠所在的地方。
- **選了項目之後那一列被刪掉**:焦點接力照 `../../lib/collection-removal-focus.ts` / DataTable 的列接力(選單關閉時,開啟者不在了 → 還給接力落點),跟從 `⋯` 選單刪除同一條路。
- **從選單項開對話框**(重新命名):對話框關閉後焦點回到右鍵當下的那個開啟者(`../../lib/overlay-focus-return.ts` 把透明錨點換成開啟者)。
- **Loading / Empty / Dark mode / density**:照 DropdownMenu;density 跟觸發區那一區(觸發區登記成這個選單的錨點區,`../../lib/overlay-density.tsx`)。

---

## 相關

- `../DropdownMenu/dropdown-menu.spec.md` — 項目、外觀、鍵盤、停用原因的唯一住處
- `../Menu/menu-item.spec.md` — 項目的版面(MenuItem)
- `../Tabs/tabs.spec.md` — 分頁鈕本身的 `inlineAction`(看得到的入口)
- `../DataTable/data-table.spec.md` — 表格列的 `⋯` 動作欄(看得到的入口)
- `../../../ds-canonical/references/keyboard-model-canonical.md` — 彈出框開著時的 `Tab` 與 `Esc`

## A11y 預設

**ARIA**:選單 = DropdownMenu 的 `role="menu"` + 各種 `menuitem*`(Radix)。觸發區本身不加 ARIA(同 Radix ContextMenuTrigger,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L155-L163>);透明錨點 `aria-hidden`、指標穿透、不在 Tab 路上。觸發點是一顆本身就開選單的鈕時(AgentPanel 入口鈕),由那顆鈕自己寫 `aria-haspopup` / `aria-expanded` / `aria-controls`(`onOpenChange` 拿開關、`ContextMenuContent` 的 `id`)。

**Keyboard**:

- `Shift+F10` / 選單鍵(`ContextMenu`)—— 焦點在觸發區裡時打開,選單開在焦點元素左下、第一項取得焦點
- `↑` `↓` / `Home` `End` / 首字 / `Enter` `Space` / `→` `←` —— 同 DropdownMenu
- `Esc` —— 只關最內層;關掉主選單時焦點回開啟者(右鍵 / 選單鍵當下的那個可聚焦元素)
- `Tab` / `Shift+Tab` —— 收起全部層,焦點從開啟者往下 / 往上走一站;右鍵點在不能聚焦的地方時,從被點的元素在文件裡的位置算

**Focus**:預設非 modal(同 DropdownMenu 的理由)。開啟時焦點進選單(鍵盤打開 → 第一項;指標打開 → 選單本身,不反白任何一項);關閉:`Esc` / 選了項目 → 回開啟者,點外面 → 留在點的地方,`Tab` → 下一站,在外面捲動 → 回開啟者但不把頁面捲回去。規則住 `../../lib/overlay-focus-return.ts`「沒有觸發點 + 非 modal」;還的時機與收起動畫中的 `inert` 同 DropdownMenu(`../DropdownMenu/dropdown-menu.spec.md`「A11y 預設」Focus,BL-415)。開啟者 = 右鍵點到的那個可聚焦元素(分頁鈕、列上的鈕;Radix Tabs 這類按下右鍵不會自己聚焦的也算),點到的地方不能聚焦(例:`FileItem` 整列可點、列本身不能聚焦)時取當下握著焦點的元素;兩者都沒有 = 沒有開啟者,`Esc` 後焦點不搬(停在右鍵前的地方)。

**觸控**:長按 700ms 打開;iOS 不出系統的連結 / 圖片選單(觸發區 `-webkit-touch-callout: none`,同 Radix,<https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L162>);Android 自己派的 `contextmenu` 也算長按。

**驗證**:`scripts/gates/browser/context-menu-invariant.mjs`(右鍵位置、Shift+F10、Esc 還焦點、Tab 下一站、外面捲動收起、長按與之後的 click、產品在 onContextMenu 裡取消;--selftest 判定表、--control 錨點釘回 (0,0) 必紅)。`disabled` 的觸發區沒有範例、沒有閘量。axe 由 CI 判。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel-fab.spec.md`
- `dropdown-menu.spec.md`
- `menu-item.spec.md`
