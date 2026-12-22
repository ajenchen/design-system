---
component: DropdownMenu
family: 1
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isOverlay
benchmark:
  - Radix DropdownMenu primitive: github.com/radix-ui/primitives/tree/main/packages/react/dropdown-menu
  - Ant Design Dropdown: github.com/ant-design/ant-design/tree/master/components/dropdown
  - Polaris ActionList: github.com/Shopify/polaris/tree/main/polaris-react/src/components/ActionList
---

# DropdownMenu 設計原則

## 定位

DropdownMenu 是按鈕觸發的**動作選單**——使用者從中選擇一個動作並立即執行。
基於 Radix DropdownMenu（shadcn 包裝,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/dropdown-menu.tsx#L6），item 佈局消費 MenuItem primitive。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Menu item layout」章節的 scanning-mode 規格。

### 與 SelectMenu 的區別

SelectMenu 是**選值**(選完後值留在 field 裡),DropdownMenu 是**執行**(選完後觸發動作,選單關閉)。按鈕彈出的清單用哪一個,判準只住 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」(勾了就生效、只有選單項 → DropdownMenu;另外要搜尋框或底部按鈕 → SelectMenu 型清單),本檔不另立第二套。2026-12-12 前這裡另寫一句判斷標準「選完之後,畫面上是否需要保留選中狀態?」需要 → SelectMenu,與該段打架:分享名單的角色選擇器選完後觸發鈕顯示目前的角色,照該段仍是 DropdownMenu 的 RadioItem(`../../patterns/element-anatomy/item-anatomy.spec.md`「消費元件預設」頁面列表「列尾改權限」那一列;BL-451 user 2026-12-12「三題可以都照你建議」定甲 = 維持選單),依 BL-454(7) 改成指向。

心智模型:SelectMenu 的選單是 **field 的延伸**(使用者在「編輯欄位裡的值」,trigger 持續顯示當前值);DropdownMenu 的選單是**動作清單**(執行一次性動作後選單消失,畫面不留痕)。CheckboxItem / RadioItem 雖涉「選擇」,屬即時生效設定非選值(見「Item 類型」)。

**按鈕彈出的清單用 DropdownMenu、SelectMenu 還是面板**(含「＋ 新增…」「管理…」只能是最後的選單項、選單裡不放 `Button` / 輸入框、群組標題何時加):判準只住 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」,本檔不重述。

---

## 何時用

- **次要動作集合**：卡片右上角 `⋮` 三點選單（複製、刪除、分享、匯出）
- **工具列的溢出動作**：Toolbar 放不下的次要操作集中在 more menu
- **即時生效的設定 toggle**：顯示 / 隱藏欄位、排序方式、主題切換
- **需要分群或子選單的動作清單**：export as PDF / CSV / JSON 這類多層結構

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 選值（選項留在 field 裡）| `Select` / `SelectMenu` | 值要留在欄位裡;按鈕彈出的清單用哪一個照 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」(本檔「與 SelectMenu 的區別」) |
| 主要 CTA（儲存、送出）| `Button` | 主要動作應該直接可見，不該隱藏在選單裡 |
| 切換平行視圖 | `Tabs` / `SegmentedControl` | view 切換應該持續可見，不是 one-shot |
| 少於 3 個動作 | 直接放 Button | 2 個動作用 menu 是多餘的藏匿 |
| 複雜表單 / 多步驟流程 | `Dialog` / `Sheet` | menu item 是單次點擊動作，不承載流程 |

---

## 結構

```
DropdownMenu                    ← Radix Root，管理開關狀態
  DropdownMenuTrigger           ← 觸發按鈕（通常是 Button）
  DropdownMenuContent           ← 浮層容器，提供 size context
    DropdownMenuGroup           ← 邏輯群組容器（自動分隔相鄰 Group，見下）
      DropdownMenuItem          ← 基本動作項目
      DropdownMenuCheckboxItem  ← 布林切換項目:勾選外觀(一組裡挑幾個,如顯示/隱藏欄位)/ indicator="switch" 開關外觀(單獨一個設定,如全寬顯示)
    DropdownMenuRadioGroup      ← 單選群組容器
      DropdownMenuRadioItem     ← 單選項目（如排序方式）
    DropdownMenuSub             ← 子選單容器
      DropdownMenuSubTrigger    ← 子選單觸發項目（自動附加 ChevronRight）
      DropdownMenuSubContent    ← 子選單浮層
    DropdownMenuLabel           ← 群組標題（不可互動）
    DropdownMenuSeparator       ← 明確分隔線（consumer 手動放置）
```

**快捷鍵提示 API(只有一條)**：`<DropdownMenuItem shortcut="⌘C">` prop —— 渲染進 MenuItem `endContent` 正規後綴 slot(跟 endIcon 同槽,gap / 對齊一致,靠右對齊列尾;`badge` 在它左邊的第一行行尾、間距同為 8;字體 `text-caption` + `tracking-shortcut` + `fg-muted`,與 CommandShortcut 一致)。它只畫提示:DS 不綁鍵、不輸出 `aria-keyshortcuts`;顯示了哪個組合鍵,產品就要自己綁那個組合鍵,觸發跟這一項 `onSelect` 相同的動作,而且選單關著也要能用。

**`DropdownMenuShortcut` 已移除(2026-11-15)**:它是相容 shadcn 的 child(shadcn 的 `DropdownMenuShortcut` = `ml-auto` span,source:https://ui.shadcn.com/docs/components/dropdown-menu),在本 DS 的 MenuItem 裡進的是 label `<span>`(非 flex row)、`ml-auto` 不生效 —— 只會 inline 附加在 label 尾、不靠右,跟 prop 位置不等價。2026-11-15 前保留它的唯一理由是它已在 npm 發布、拿掉算破壞性變更;0.x 不做向後相容(user 2026-11-15 原話「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分」;政策 `../../../ds-canonical/references/props-naming.md`「相容政策」),所以拿掉。升版對照:`<DropdownMenuItem>新增<DropdownMenuShortcut>⌘N</DropdownMenuShortcut></DropdownMenuItem>` → `<DropdownMenuItem shortcut="⌘N">新增</DropdownMenuItem>`。

### DropdownMenuGroup 的自動分隔

`DropdownMenuGroup` 對齊 `MenuGroup` 的 group separation 設計語言——相鄰的 Group 自動透過 `border-divider` 分隔，**consumer 不需要自己加 `DropdownMenuSeparator`**。

**設計語言**（跨 Menu-like 元件統一，SSOT 見 `../../patterns/element-anatomy/item-anatomy.spec.md`「Group auto-separation」）：
- 每個 group 上下各 **8px padding**
- 相鄰 group 之間用 **border-divider** 分隔
- 兩個 group 之間視覺 gap = 8（上一 bottom）+ 8（下一 top）= **16px + border**

**MenuGroup vs DropdownMenuGroup CSS 實作對照**（視覺結果 100% 等價，差別只是 padding 住在哪層）：

| | MenuGroup | DropdownMenuGroup |
|---|---|---|
| CSS | `py-2 [&+&]:border-t [&+&]:border-divider` | `[&+&]:mt-2 [&+&]:pt-2 [&+&]:border-t [&+&]:border-divider` |
| 邊界 padding 來源 | 每個 Group 自己的 py-2（Command.List 無 py） | Content 捲動區內層的 py-2(`dropdown-menu.tsx` ScrollArea 裡那層 div,跟著內容捲;Group 不套 py-2 避免 double） |
| Group 間 gap | 8 + 8 = 16 + border | 0 + 8 + 8 = 16 + border |

**為什麼不直接套 `py-2`**：`DropdownMenuContent` 的捲動區內層已有 `py-2` 提供 Content 邊界 padding(放在 ScrollArea 裡、跟著內容捲,`../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)（純視覺呼吸空間；Radix roving focus 依 collection refs + `element.focus()`，不讀 CSS padding，移除 py-2 不影響鍵盤導覽 / focus offset）。若 Group 再套 `py-2` 會 double padding。改用 `mt-2 pt-2` 只加在第二個 Group 起，視覺等價但不 double。

兩種分隔機制的選擇：
- **用 `DropdownMenuGroup` 包裝同類 items** → 自動分隔（零手動，跟 MenuGroup 理念一致）
- **用 `DropdownMenuSeparator` 明確插入** → 明確控制分隔位置（如群組內部的子分組、破壞性動作前的強調分隔）

### 上下固定、中間一段捲動(BL-632)

情境:選單上面幾項(例:目前所在的 space)與下面幾項(例:「＋ 新增 space」「管理 space」)固定不動,中間那串清單(全部 space)很長、要自己捲。用既有的 `ScrollArea` + `DropdownMenuSeparator` 組,不另做元件:

```tsx
<DropdownMenuContent>
  <DropdownMenuItem>…固定在上面的項目</DropdownMenuItem>
  <DropdownMenuSeparator className="mb-0" />
  <ScrollArea className="max-h-[…]" viewportTabIndex={null}>
    <div className="py-2">{spaces.map((space) => <DropdownMenuItem key={space.id}>{space.name}</DropdownMenuItem>)}</div>
  </ScrollArea>
  <DropdownMenuSeparator className="mt-0" />
  <DropdownMenuItem>＋ 新增 space</DropdownMenuItem>
</DropdownMenuContent>
```

- **捲動區直接貼兩條分隔線**:分隔線自帶上下 `my-2`,朝捲動區那一側的外距拿掉(上面那條 `mb-0`、下面那條 `mt-0`),那 8px 改由捲動內容的 `py-2` 給 —— 捲在最頂時第一項離上面的分隔線 8px、捲到最底時最後一項離下面的分隔線 8px(跟一般分隔一樣),清單放不下時被切的那一端切在分隔線上(`../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)。直接把 ScrollArea 夾在兩條預設分隔線中間 = 8px 落在捲動區外,清單捲到一半時在離分隔線 8px 處被切(workspace Docs 切換 space 選單的回報)。
- **`viewportTabIndex={null}`**:選單是 `role="menu"`,鍵盤與焦點歸選單項,捲動區不當停點(同選單本體;`../ScrollArea/scroll-area.spec.md`「A11y 預設」)。
- **只讓中間那段捲**:`max-h` 由產品給,要讓整份選單放得進選單本身的高度上限(「浮層規格」);放不進時選單本體也會捲,變成兩層捲動(`../ScrollArea/scroll-area.spec.md`「禁止事項」不巢狀)。
- **清單長到要打字找**:改用由按鈕觸發的 SelectMenu 型清單(內建搜尋與捲動清單),不在 DropdownMenu 裡自己加搜尋框(判準 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」)。

### 長選單只畫看得到的列(`virtualScroll`)

`DropdownMenuContent` 與 `DropdownMenuSubContent` 都收 `virtualScroll`,預設 `false`。選單上千項、開得慢時才開;什麼時候開、開了之後不變的與要付的代價(頁內搜尋找不到沒畫的列)、為什麼是選用,全住 `../SelectMenu/select-menu.spec.md`「長清單只畫看得到的列(`virtualScroll`)」。

- 直接放在選單、`DropdownMenuGroup` 或 `DropdownMenuRadioGroup` 裡的列才會分段;群組標題與分隔線永遠都畫。
- 上一節「中間一段捲動」是另一種排法:那一段包在自己的 `ScrollArea` 裡,不會分段。

---

## Item 類型

| 類型 | 用途 | 選中行為 |
|---|---|---|
| **Item** | 執行一次性動作（複製、刪除、開啟連結） | 執行後關閉選單 |
| **CheckboxItem** | 切換一個布林:預設勾選外觀 = 從一組裡挑幾個(顯示/隱藏欄位);`indicator="switch"` 開關外觀 = 單獨一個即時生效的設定(全寬顯示)。選哪個外觀的判準只住 `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」 | 整列點了就切換，選單保持開啟(兩種外觀同一套行為) |
| **RadioItem** | 從互斥選項中選一（排序方式） | 選中後選單保持開啟 |
| **SubTrigger** | 展開下一層選單 | 不執行動作，展開子選單 |
| **Label** | 群組標題，提供語義分類 | 不可互動 |
| **Separator** | 視覺分隔，劃分邏輯群組 | 不可互動 |

CheckboxItem 和 RadioItem 雖然涉及「選擇」，但它們控制的是**即時生效的設定**（toggle），不是「選一個值填回 field」。

**勾選框染色(`checkboxColor`,2026-12-05)**:勾選外觀的 CheckboxItem 收 `checkboxColor`(12 色相之一),型別與畫法取自 MenuItem 的同名欄位(`dropdown-menu.tsx` 以 `Pick<MenuItemProps, 'checkboxColor'>` 取得,與 CommandItem、SelectMenu 選項同一個欄位;`../Menu/menu-item.spec.md`「選中指示器」),原樣交給勾選框的類別色。**只給「勾選框同時是顏色圖例」用**:行事曆來源收進工具列「⋯」後,子選單裡放與工具列上同一份選項,每一列的勾選框照樣是來源色(`../Calendar/calendar-parts.spec.md`「工具列」窄寬那條「子選單裡放同一份選項」);一般多選不染色(`../Checkbox/checkbox.spec.md`「類別色」)。開關外觀(`indicator="switch"`)沒有勾選框可染,型別不收。範例「勾選框當顏色圖例:行事曆來源收進更多操作」。

---

## Item 佈局

遵循 item-layout 設計原則：

```
[prefix]  [label]  [suffix]
```

- prefix：由 `DropdownMenuItem` 的 `startIcon` / `avatar` / `startContent` 三選一傳入(`startIcon` 可帶 `startIconClassName` 染色;SubTrigger / CheckboxItem / RadioItem 收 `startIcon` / `startIconClassName` / `startContent`,型別直接取自 MenuItem —— `dropdown-menu.tsx` `DropdownMenuPrefixProps`,2026-11-26 workspace F 組 F4-2 前四種 item 只收 `startIcon`)，經 MenuItem 內部的 prefix 對齊容器（消費 item-anatomy 的 `itemPrefixAlignVariants`，`h-[1lh]` 對齊第一行 label）渲染。icon 跟 label 同色（foreground）
- label：文字內容，`flex-1`
- suffix：走 item prop（`shortcut` / `endIcon` → MenuItem `endContent` 正規 slot，真正靠右對齊列尾;見「快捷鍵提示 API」段）;`badge` 是第一行行尾的東西(未讀數要上下比較),跟 `tag` 同一個位置、排在它右邊(0.1.0-beta.168 起;`../../patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」)。小前綴的列它和列尾都在第一行,畫面與之前組進 `endContent` 時相同。指示型 icon 用 `fg-muted`

padding 公式：`py = (field-height - 1lh) / 2`，單行時總高度等於同 size 的 Button / Input。

---

## Suffix 模式

| Pattern | 內部 gap | 內容 | 用途 |
|---|---|---|---|
| **獨立後綴** | `gap-2` (8px) | `[badge?] [endIcon?]` | 狀態指示（未讀數）、導覽提示（ExternalLink）。`badge` 是第一行行尾、`endIcon` 是列尾(0.1.0-beta.168,BL-370):小前綴的列兩者都在第一行、畫面同一組;大頭像 + 說明的列 `badge` 留在第一行行尾 |
| **子選單指示** | `gap-1` (4px) | `[value?] [badge?] [ChevronRight]` | 展開下一層，value 顯示目前狀態（如 "深色"） |

兩種後綴整組與 label 的最小距離 = 列的右內距(裸選單 12),不是上表的內部 gap —— owner `../../patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」(2026-11-29;開關外觀的列尾開關、快捷鍵同一條)。

SubTrigger 的 ChevronRight 由元件自動渲染，不需手動加。子選單指示中的 value 和 badge 是可選的——讓使用者不用展開就能看到下一層的目前狀態。

---

## 浮層規格

所有 elevation-200 浮層共用同一套視覺規格：

| 屬性 | Token |
|---|---|
| 背景 | `bg-surface-raised` |
| 陰影 | `--elevation-200` |
| 圓角 | `rounded-lg` (8px) |
| 邊框 | `border border-border` |
| 間距 | 觸發距離與碰撞邊距只住 `../../tokens/elevation/elevation.spec.md`「浮層間距（sideOffset）」(值、出處、例外),本表不重述 |
| Align | 跟隨 trigger 位置,規則住 `../../tokens/elevation/elevation.spec.md`「擺放」第 2 條(左右兩側都放不下:第 3 條,子選單也照) |
| 最小寬度 | `max(180px, 觸發元件寬度)`——窄 trigger 時吃 180px 地板；`minWidth` prop **只能把下限往上拉**:有效下限 = `max(180px, 觸發元件寬度, minWidth)`,傳得比預設小照預設畫(2026-11-17 A95;規則住 `../../../ds-canonical/references/props-naming.md`「尺寸參數」第 8 條,跟表格三個工具面板同一套;之前是整個取代預設)。程式只有一個值:`dropdown-menu.tsx` 的 `DROPDOWN_MENU_MIN_WIDTH_PX`(主選單、子選單共用)。**決定紀錄(動作選單的 180)**:【AI 推導 2026-12-11,BL-380 L-21】180 查不到當初的決定紀錄(本 repo 最早出現在搬進 workspace 的 b7b34721,之前的歷史不在本 repo);本次值不動、不重新量。保留理由:動作選單常只有兩三個短動詞項目(「重新命名 / 刪除」),觸發點又常是 ⋯ 這種小鈕,沒有地板時選單會窄到跟觸發鈕差不多、列內的圖示 + 字 + 快捷鍵擠在一起。**跟選擇選單(SelectMenu 240)分開記、不共用常數**:兩者裝的東西不同(這裡是動作;SelectMenu 是挑值,常帶搜尋框與說明),改一個不該帶動另一個 —— SelectMenu 那一筆住 `../SelectMenu/select-menu.spec.md`「視覺 vs 語意」 |

SubContent 使用相同規格，包括 sideOffset,以及高度上限與捲動(2026-11-24 起:夾到觸發點那一側的可用高、超過就在選單內捲動;之前子選單沒有上限,比可用高還高時超出視窗被切掉、捲不到。公式與常數 → `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)。

---

## Size

在 `DropdownMenuContent` 設定 `size`（預設 `md`）。選單列和子選單透過共用的 `RowSizeProvider` 沿用這個尺寸。

| Size | Label | Icon | Checkbox 控件 | 開關控件(`indicator="switch"`,列尾) |
|---|---|---|---|---|
| sm | `text-body leading-compact` (14px, 1.3) | 16px | 16px | 20×40 |
| md | `text-body leading-compact` (14px, 1.3) | 16px | 16px | 20×40 |
| lg | `text-body-lg leading-compact` (16px, 1.3) | 20px | 20px | 24×48 |

RadioItem 不渲染 radio 控件——選中以 `bg-neutral-selected` 背景高亮(見 `../Menu/menu-item.spec.md`「選中指示器」),故控件尺寸欄僅適用 CheckboxItem。開關尺寸 = 同 size 的 Switch(`../Switch/switch.spec.md`),在列尾 `h-[1lh]` 對齊第一行字(`../../patterns/element-anatomy/item-anatomy.spec.md`「互動 control 在 suffix」);停用時整列照 MenuItem(字 `text-fg-disabled`、列尾 `opacity-disabled`,開關不再另外降一次)。

DropdownMenu 是掃描模式——使用者快速瀏覽選項，所有尺寸使用 `leading-compact`。

---

## 鍵盤操作

由 Radix DropdownMenu 提供;**`Tab` / `Shift+Tab` 與子選單裡的 `Escape` 兩處由本元件改寫**(2026-09-25,來歷見下一節):

| 按鍵 | 行為 |
|---|---|
| `↑` `↓` | 移動焦點 |
| `Home` / `End` | 跳到第一／最後一個 item（`PageUp` / `PageDown` 同） |
| 首字 typeahead | 打字元自動跳到 **label 符合**的 item(`virtualScroll` 時沒畫出來的也找得到)——children 為字串時元件自動 forward `textValue`,description / badge / shortcut 不進比對;複雜 children(非純字串)由 consumer 顯式給 `textValue` |
| `Enter` / `Space` | 執行目前焦點的動作 |
| `Tab` / `Shift+Tab` | **收起全部層(含子選單),焦點從開啟選單的那顆鈕往下 / 往上走一站** —— 效果等於在觸發鈕上按 `Tab` / `Shift+Tab`。選單內容掛在頁面最末端,所以下一站一律從觸發鈕算,不從選單項算。觸發鈕在對話框或面板裡時,照那個框的規則在框內繞圈;頁面上已經沒有下一站時,焦點留在觸發鈕 |
| `Escape` | **只關焦點所在的那一層**:在主選單 → 關選單、焦點回觸發鈕;在子選單 → 只關這一層、焦點回上一層打開它的那一項(與 `←` 同效果)。**每按一次少一層** |
| `→` | 展開子選單 |
| `←` | 收合子選單，焦點回到 SubTrigger |

**關閉之後焦點去哪**(全 DS 規則住在 `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」,本表只是本元件的落地):
`Escape` 或選了項目 → 回觸發鈕;點外面 → 留在點的地方(非 modal 預設,Radix `hasInteractedOutsideRef`);`Tab` → 已經走到下一站,不再拉回觸發鈕,也不呼叫 consumer 的 `onCloseAutoFocus`。

### `Tab` 與子選單 `Escape` 的來歷(2026-09-25)

**user 原話(逐字,附條件同意)**:選單 Tab:「你確定這個符合我們一致的設計語言且不違背世界級的設計就這樣做」;子選單 Esc:「你確定這符合我們一致的設計語言且不違背世界級的設計就這樣做」;追問:「看最後是怎樣定義，選單類應該要一致吧？這樣才符合世界級的設計？」。條件(世界級 + DS 一致)的查證是 **AI 研究**(待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` B10 / B11);Tab 那一題 user 可在預覽否決。

- **子選單 `Escape` 只關一層**:W3C「Close the menu that contains focus and return focus to the element or context, e.g., menu button or parent `menuitem`, from which the menu was opened」(https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/menubar/menu-and-menubar-pattern.html#L153 );同派:Adobe React Aria(https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/menu/useSubmenuTrigger.ts#L161-L171 )、Fluent(https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-menu/library/src/components/Menu/Menu.cy.tsx#L952-L964 )、GitHub Primer 測試「closes top menu on escape or left arrow key press」(https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/ActionMenu/ActionMenu.test.tsx#L626-L649 )、VS Code(https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/base/browser/ui/menu/menu.ts#L953-L957 )、Windows 桌面選單(https://github.com/microsoft/microsoft-ui-xaml/blob/258a2e9b0852b69c98162e6daf9906ec8fe5161a/dxaml/xcp/dxaml/lib/MenuFlyoutPresenter_Partial.cpp#L232-L235 )、Chrome(https://github.com/chromium/chromium/blob/c53fe9e04b2856967d1f2f716b99b0911251e521/ui/views/controls/menu/menu_controller.cc#L2155-L2167 )、Firefox「Pressing Escape hides one level of menus only.」(https://github.com/mozilla-firefox/firefox/blob/0a5c5bffebd796cedba281419efd2f8f3cc7c85d/layout/xul/nsXULPopupManager.cpp#L2642-L2648 )。有一手資料的 9 家裡唯一例外是本元件的底層 Radix(子選單 Esc 呼叫 `rootContext.onClose()` 關整棵,https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L1262-L1266 ),本元件改寫它。DS 內部:對話框、側滑面板、AI 面板早已寫明 Esc 只關最上層 / 最內層(`../Dialog/dialog.spec.md`、`../Sheet/sheet.spec.md`、`../AgentPanel/agent-panel.spec.md`),子選單原本是全 DS 唯一例外。
- **`Tab` 收起並往下走**:W3C「When focus is on a `menuitem` in a `menu` or `menubar`, move focus out of the `menu` or `menubar`, and close all menus and submenus.」(https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/menubar/menu-and-menubar-pattern.html#L82 );Fluent 測試「should be able to tab to next element after the root trigger」(https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-menu/library/src/components/Menu/Menu.cy.tsx#L579 );Primer「When Tab or Shift+Tab is pressed, the menu should close and the focus should naturally move to the next item」(https://github.com/primer/react/blob/f2c075a5d4d0b51a279c39effa18226ad909929d/packages/react/src/hooks/useMenuKeyboardNavigation.ts#L29-L30 )。**世界級在這題不一致**:Radix(「menus should not be navigated using tab key so we prevent it」,https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L570-L572 )、Adobe React Aria(測試「contains focus within the menu」,https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/Menu.test.tsx#L1842-L1877 )、VS Code(「Stop tab navigation of menus」,https://github.com/microsoft/vscode/blob/2ec783d855253a817b5787fb48bc6c3d8d31c0c5/src/vs/base/browser/ui/menu/menu.ts#L132-L139 )是「按了不動」那一派。本 DS 採 W3C 這一派,理由是 DS 自己的鍵盤分工「Tab 換區、方向鍵在區裡走、Esc 退一步」(`ds-canonical/references/keyboard-model-canonical.md`)——選單是一個區,Tab 就該離開它(AI 推導,條件查證見待辦總帳 B11)。
- **實作**:`dropdown-menu-keyboard.ts` 的 `handleMenuTab`(`Content` / `SubContent` 的 `onKeyDown`)與子選單的 `closeLevel`(`SubContent` 的 `onEscapeKeyDown`);2026-09-26 從 `dropdown-menu.tsx` 拆出(該檔 879 行超過 800 行上限),`dropdown-menu.tsx` 只留視覺層。「從觸發點算下一站」與 SelectMenu 共用一份 `../../lib/focus-after-trigger.ts`(2026-09-26 兩份合一,待辦總帳〇節「按鍵規則合併」)。觸發點是透明錨點時,以「宣告 `aria-controls` 指向本選單的可聚焦元素」為開啟者;右鍵選單(`../ContextMenu/context-menu.spec.md`)由 ContextMenu 在打開時直接告訴本元件開啟者是誰(`MenuOpenerOverrideContext`)。觸發點本身不在 Tab 路上時(例:樹 / 側欄列上 `tabIndex=-1` 的選單鈕),以它在文件裡的位置為起點往下 / 往上走 —— 從列上選單鈕打開的選單按 `Tab`,會直接離開那一整串。「下一站」照瀏覽器自己按 `Tab` 的規則:沒寫 `tabindex` 的可編輯區(`contenteditable`,例:富文字編輯器)與沒有 `summary` 的 `details` 雖然回報 `tabIndex` -1,仍算一站;寫了 `tabindex="-1"` 的不算(2026-11-27,workspace 第七輪 H39;修前焦點會越過編輯區)。

---

## 破壞性動作

刪除等不可逆動作的 **prefix icon 和 label 都使用 `text-error`**——prefix icon 是 label 的視覺延伸，與 label 同色。Suffix shortcut 維持 `fg-muted`。

---

## 禁止事項

- ❌ 不要用 DropdownMenu 做選值——「選一個值填回 field」用 SelectMenu
- ❌ 不要在 item 內放獨立互動元素（如 Button、Switch）——item 本身就是互動單位;要列尾開關的樣子用 `<DropdownMenuCheckboxItem indicator="switch">`(整列是唯一的互動單位,開關只是畫面;2026-11-27 起)
- ❌ disabled item 不可有 hover 效果
- ❌ Label 不可被點擊或取得焦點
- ❌ 不要手動在 SubTrigger 內加 ChevronRight——元件自動渲染
- ❌ 不要把快捷鍵寫成 children 裡的 `<span>`(舊的 `<DropdownMenuShortcut>` 子元素寫法,2026-11-15 已移除;在本 DS 的 MenuItem 裡會 inline 接在 label 尾、不靠右)—— 一律用 `shortcut` prop

---

## StateBehavior(DropdownMenu 層級特有)

Item-level default / hover / focused / selected / disabled **色彩**由 MenuItem primitive SSOT 擁有(`patterns/element-anatomy/item-anatomy.spec.md`「選擇 / 狀態視覺規則」),在本元件 `ColorMatrix` story 承載並直接引用 MenuItem token。**selected × highlighted 疊加**:owner = `item-anatomy.spec.md`「選中 × 互動疊加」格(2026-08-11 全家族統一)——**滑鼠 hover 釘住 `bg-neutral-selected` 不變;鍵盤模態的反白(highlighted)畫框 `focus-ring-inset`,框疊在選中底色上**(2026-09-07 user 在 A5 選了畫框;2026-09-09 起框由 `radixCursorClass` 統一畫在所有反白列上、不分選中與否);**僅 RadioItem checked 走此 selected-bg 規則**(checked 底色套外層 Radix RadioItem)。CheckboxItem checked **不套 row bg**——checked 由內層 checkbox 控件(開關外觀 = 列尾開關)表達,反白時同一般列(指標模態底色、鍵盤模態框)。DropdownMenu 的 `StateBehavior` story 展示**浮層層級特有的動態行為**:open / close 動畫(Radix `data-state` 驅動)、Submenu 展開 / 收起、CheckboxItem toggle(多選不 close)——這些是 item primitive 沒有的維度。

---

## 邊界案例

- **Disabled trigger**:由 trigger Button 的 `disabled` prop 控,該 Button 自動繼承 disabled token(M24 state precedence);click trigger 不開 menu。
- **Disabled item**:`<DropdownMenuItem disabled>`(Radix 內建支援),視覺繼承 MenuItem SSOT(`text-fg-disabled` + `aria-disabled=true` + 鍵盤導覽 skip + 不觸發 onSelect)。
- **停用項的原因(`disabledReason`,0.1.0-beta.154,待辦 BL-003)**:停用要說明為什麼不能按(user 2026-11-28「若是變成 disable 狀態按照我們ds的一致設計語言本來就建議要有說明吧？」),原因不寫在選項裡(user 2026-11-28「我指的是原因可能不適合出現在選項內」)→ `Item` / `CheckboxItem` / `RadioItem` 傳 `disabled` + `disabledReason="…"`。有原因的停用項:**鍵盤停得到、不能執行**(方向鍵 / Home / End / 打字跳轉都會停;Enter / 空白 / 點擊不選、選單不關、勾選與單選值不變;W3C APG 選單「Disabled menu items are focusable but cannot be activated」<https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/patterns/menubar/menu-and-menubar-pattern.html#L158>)、**收得到滑過**(禁止符號游標、不畫滑過底色,鍵盤游標的框照畫)、**Tooltip 出在選項右側**(撞視窗邊翻左;不蓋其他選項 —— user 2026-11-28「盡量不要蓋住其他選項」),時機沿用 DS Tooltip(滑過 0.5 秒、掃描窗口內立即換;滑鼠移過帶來的聚焦算滑過;方向鍵停到立即出現;第一下 `Esc` 只收 Tooltip、選單留著),**讀屏固定念原因**(`aria-describedby` 指向隱藏的同一段文字,不靠 Tooltip 開著)。長原因沿用 Tooltip 最寬 280px、換行不截斷。沒有原因的停用項照上一條(跳過、指標穿透)。**有子選單的項目不停用**(子選單裡的項目各自停用;0.1.0-beta.158 起 `DropdownMenuSubTrigger` 型別不收 `disabled`)。consumer 自己傳的 `onClick` / `onFocus` / `aria-describedby` 照留(接在 DS 的前面 / 合併 id;0.1.0-beta.158 前被 DS 蓋掉)。手機點一下顯示原因併 BL-006。跨元件的鍵盤規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「一串裡停用、但說明原因的項目:停得到」;機械 `scripts/gates/browser/disabled-reason-invariant.mjs` MENU-*(停得到、Enter 不切換且選單不關、停到出原因、第一下 Esc 只收提示、無障礙樹裡 disabled + 描述)。實作 `dropdown-menu.tsx`「停用原因」段;研究摘要與出處見 `governance/backlog/items.json` BL-003。Command / SelectMenu(cmdk)同一套,做法差異(DOM 焦點留在搜尋框、cmdk 寫死跳過停用項)住 `../Command/command.spec.md`「邊界案例」Disabled item。
- **Loading(async submenu / async items)**:DropdownMenu primitive 不獨立 own loading prop。async submenu 場景應由 consumer 在 `<DropdownMenuSub>` 內條件性渲 `<DropdownMenuItem disabled>` + spinner label(如「載入中...」);或 fetch options 前先 disable 整個 menu trigger。完整 loading body 替換 pattern 屬 SelectMenu scope,不在 DropdownMenu scope。
- **Empty(no items / async fetch result empty)**:consumer 應條件性渲 `<DropdownMenuItem disabled>` 顯示「無可用動作」字樣;不渲空 menu。
- **Dark mode / density**:走 MenuItem + Popover SSOT 自動 adapt;density 不鎖、跟觸發點那一區(2026-11-11 user「浮層密度:跟按鈕」;DropdownMenu item 高度 = field-height-{size} 隨密度變,鎖 md 會釘死 md-scale 對不上 lg 觸發點;經 Portal 掛到 body 仍讀得到區塊的密度 —— `lib/overlay-density.tsx`),SSOT 見 `tokens/density/density.spec.md`。
- **大量 item(> 100)**:建議上游分頁 / 搜尋收斂或考慮 windowing(清單一長,捲動與鍵盤逐項移動都變慢);本元件無虛擬化——action menu 本不該長到這個量級,超過先重想資訊架構(選值場景改用 SelectMenu 系 + searchable)。

---

## 觸控(2026-12-20,BL-006;真機手感待 user 看預覽)

手機 / 觸控走跟滑鼠同一條路,不另寫觸控規則(user 2026-09-26 原話「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」;同 `../Tooltip/tooltip.spec.md`、`../HoverCard/hover-card.spec.md` 的「觸控」)。觸控送到項目上的每一顆指標移動 = 滑鼠移過那一項(反白、聚焦);送到子選單觸發項上 = 滑鼠移過觸發項(反白、聚焦,並起 Radix 的開子選單計時,停超過計時就打開子選單);指標離開項目 = 滑鼠離開(反白取消)。點一下照舊是選取,子選單項點一下照舊打開子選單。子選單觸發項的一顆事件 Radix 會判兩次是不是滑鼠(觸發項自己的開子選單計時一層、項目共用的反白聚焦一層),所以這裡補兩次(`touchAsHoverTwice`),只補一次 = 只開子選單、不反白(2026-12-20 tb2 規格核對 M1)。以上事件對應是讀 Radix Menu 原始碼推得的【AI 推導】。觸控本身的限制【AI 推論,沒讀過 W3C Pointer Events 原文,真機看預覽時照這幾種手勢驗】:觸控按下時指標可能被按下的那一顆抓住,手指移到別顆時移動事件仍送給原來那顆,所以反白不一定會跟著手指換到別顆;選單可以捲動時手指一動,瀏覽器可能把它當成捲動、取消這次指標;手指按住完全不動就沒有移動事件,開子選單的計時不會起。真機手感由 user 看預覽驗收(BL-006)。實作 `./dropdown-menu.tsx` 的 `touchAsHover` / `touchAsHoverTwice`(接 `../../lib/touch-hover.ts`;右鍵選單用本元件的零件,一起涵蓋);依賴升版後 Radix 又多了 / 少了略過觸控的地方、或一顆事件判的次數變了,由 `scripts/tests/test-hover-revealed-affordances.mjs` 第 (4) 條擋。

---

## 相關

- `../Menu/menu-item.spec.md` — 共用的 MenuItem primitive（prefix 對齊、尺寸、狀態）
- `../SelectMenu/select-menu.spec.md` — 選值（選完留在 field 裡）的對應元件
- `../Button/button.spec.md` — 通常作為 DropdownMenuTrigger
- `../Dialog/dialog.spec.md` — 複雜流程時的改用選擇
- `../ContextMenu/context-menu.spec.md` — 右鍵 / 長按 / 選單鍵打開、開在指標位置的同一套選單(項目用本元件的零件)

## A11y 預設

**ARIA / Pattern**:繼承 Radix `dropdown-menu` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/dropdown-menu#accessibility)。

**Keyboard 行為**:

- Tab — 選單關著:把焦點移到觸發鈕(觸發鈕本身是一站)
- Enter / Space / ↓ — 開啟
- ↑/↓ — 導覽 items（Home/End 跳首尾項，PageUp/PageDown 同）
- 首字 typeahead — 打字元自動跳到 label 符合的 item(比對 `textValue`,見「鍵盤操作」表)
- Enter / Space — 選擇目前焦點的選項
- Tab / Shift+Tab — 選單開著:收起全部層,焦點從觸發鈕往下 / 往上走一站(2026-09-25 起,見「鍵盤操作」)
- Esc — 只關焦點所在的那一層(子選單 → 回上一層那一項;主選單 → 回觸發鈕)

**Focus**:預設非 modal —— 焦點不鎖在選單裡(`Tab` 會離開,見上)。開啟時焦點進選單:**鍵盤打開**(`Enter` / `Space` / `↓`)→ 第一項;**指標打開**(點觸發鈕)→ 選單本身、不反白任何一項,方向鍵按下去才從第一項開始(2026-12-10 BL-386 補寫;行為沒改,= Radix 預設,同 `../ContextMenu/context-menu.spec.md`「A11y 預設」)。依據:W3C APG 選單鈕(<https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/>,2026-12-10 讀)只規定鍵盤 ——「Enter: opens the menu and places focus on the first menu item.」,指標打開沒有寫(它的範例程式點擊也落第一項,範例不是規範);Radix Menu 原始碼(<https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx>,2026-12-10 讀)的 `onEntryFocus`「only focus first item when using keyboard」、`onMountAutoFocus`「when opening, explicitly focus the content area only」;本 DS 反白是**唯一的游標**、依來歷分流(下一句),指標打開就反白第一項 = 畫出一個使用者沒移動過的游標。閘:`scripts/gates/browser/context-menu-invariant.mjs` O(DropdownMenu 觸發鈕 ⋯:滑鼠點 → 選單本身、反白 0 項;`Enter` → 第一項)與 P / K(右鍵 / `Shift+F10` 同一組);關閉時 `Esc` / 選了項目 → 回觸發鈕,點外面 → 留在點的地方,`Tab` → 下一站(本元件 `onCloseAutoFocus` 在 Tab 離開時擋掉還觸發鈕)。**還的時機 = 關閉的那一刻**,不等收起動畫:淡出中的選單 `inert`(按鍵、點擊都進不去),每次打開都是全新的一份內容(收起中又被打開也照上面的落點:鍵盤 → 第一項、指標 → 選單本身);規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「什麼時候還」,實作同 Popover(`../../lib/overlay-focus-return.ts` `useExitStartFocusReturn`)。2026-12-11 前 Radix 等收起動畫播完才還,Esc 後立刻按 Enter 會執行剛關掉的選單裡反白的那一項(BL-415);閘 `scripts/gates/browser/context-menu-invariant.mjs` OX(只用鍵盤,收起中立刻按 vs 等卸載後按)。反白(Radix `data-highlighted`)是**唯一的游標**,依**反白來歷**分流:滑鼠搬的 = 底色、鍵盤搬的 = 框(兩種長相、滑鼠停留列的底色與疊加規則 owner = `ds-canonical/references/focus-canonical.md` 規則一「兩類元件」+ 規則二,本段不重述;user 2026-09-09「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11))。本元件的接法:四種項目上都沒有 `hover:` 樣式,`radixCursorClass` 依來歷給反白列 `bg-neutral-hover` 或 `focus-ring-inset`(內描邊,列撐滿選單寬)(Radix Menu 原始碼 `onPointerMove → item.focus()` 就是搶反白 —— https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx)。來歷由 `hooks/use-input-modality.ts` 的 `useCursorMover` + 各項目 `onPointerMoveCapture → markPointerGrab` 判(本元件刻意用 `data-highlighted` + 模態而非瀏覽器 `:focus-visible`,因 Radix 對 hover 做程式化 focus、各瀏覽器 `:focus-visible` 行為不一 — 見 dropdown-menu.tsx docblock「Hover / highlight canonical」)。**Trigger focus 指示**:Trigger 走全域 `:focus-visible` 外描邊(`styles/base.css`,幾何 SSOT = focus-canonical「框怎麼畫」);asChild 場景由子元件(通常 Button)同樣走全域外描邊。**滑鼠收起不畫框**(2026-12-12,BL-444):點觸發鈕收起、滑鼠點選項收起 → 焦點照上面回觸發鈕,但不畫鍵盤焦點框(focus-canonical「鍵盤游標只由鍵盤移動;滑鼠只上色」);`Esc` / 鍵盤選項收起照畫。接法:觸發鈕掛 `../../lib/pointer-focus-guard.ts` `pointerFocusGuard`(選單在指標按下那一下就收起,關閉那一刻的還焦點落在指標按著的時候 = 該檔第三個差異),還焦點走 `../../lib/overlay-focus-return.ts` `returnFocusToOpener` 的「Radix 有觸發點」那一條(指標收起明說 `focusVisible: false`,同 SelectMenu)。修前:BL-415 起點觸發鈕收起會畫框(關閉那一刻的程式聚焦比瀏覽器的滑鼠聚焦早);滑鼠點選項後畫框更早就有。閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs`(PR 閘的選單兩條)。

**ARIA composite scroll wrapper**:`DropdownMenuContent` 的 viewport-aware body 仍消費 `ScrollArea`,但 viewport 傳 `viewportTabIndex={null}` 完全省略 generic wrapper 的 `tabindex`。`role="menu"` 內的 focus owner 是 Radix roving-focus `menuitem*` family；額外 `div[tabindex]` 會破壞 required-children 結構。群組 Label 是正常可讀文字,使用 `fg-secondary`(非低對比的 `fg-muted`)。

**Modal trigger focus**:modal menu 開啟時,Root 會把 Trigger 暫時設為 `tabIndex=-1`,與 Radix 對 app subtree 的 `aria-hidden` 同步；關閉後恢復 consumer 原 tab order。此規則由 DropdownMenu SSOT 統一負責,consumer 不各自追蹤 open state。`modal={false}` 不套用此調整。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `account-menu.spec.md`
- `action-bar.spec.md`
- `calendar-parts.spec.md`
- `command.spec.md`
- `context-menu.spec.md`
- `data-table.spec.md`
- `file-viewer.spec.md`
- `menu-item.spec.md`
- `popover.spec.md`
- `segmented-control.spec.md`
- `select-menu.spec.md`
- `sheet.spec.md`
- `sidebar.spec.md`
- `split-button.spec.md`
- `tree-view.spec.md`
