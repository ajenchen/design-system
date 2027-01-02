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

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Family 1: Menu item anatomy」章節的 scanning-mode 規格。

### 與 SelectMenu 的區別

SelectMenu 的值留在欄位裡:使用者在「編輯欄位裡的值」,觸發欄位一直顯示目前的值。DropdownMenu 的每一項是一個動作,或一個馬上生效的設定;選單不是欄位的一部分。

按鈕彈出的清單用 DropdownMenu、SelectMenu 還是面板(含「＋ 新增…」「管理…」只能是最後的選單項、選單裡不放 `Button` / 輸入框、群組標題何時加),判準只住 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」(勾了就生效、只有選單項 → DropdownMenu;另外要搜尋框或底部按鈕 → SelectMenu 型清單),本檔不另立第二套。Select / Combobox / PeoplePicker / DropdownMenu / ContextMenu 之間怎麼選 → `../Select/select.spec.md`「何時不用」。

**「選完後畫面要不要留著選中狀態」分不出這兩個**:分享名單的角色選擇器選完後,觸發鈕顯示目前的角色,照上面的判準仍是 DropdownMenu 的 RadioItem(`../../patterns/element-anatomy/item-anatomy.spec.md`「消費元件預設」頁面列表「列尾改權限」那一列;BL-451 user 2026-12-12「三題可以都照你建議」定甲 = 維持選單)。

---

## 何時用

- **次要動作集合**：卡片右上角 `⋮` 三點選單（複製、刪除、分享、匯出）
- **工具列的溢出動作**：Toolbar 放不下的次要操作集中在 more menu
- **即時生效的設定 toggle**：顯示 / 隱藏欄位、排序方式、主題切換
- **需要分群或子選單的動作清單**：export as PDF / CSV / JSON 這類多層結構

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 選值（值留在欄位裡）| `Select` / `Combobox` / `PeoplePicker` | 值要留在欄位裡(本檔「與 SelectMenu 的區別」);三個之間怎麼選見 `../Select/select.spec.md`「何時不用」 |
| 主要 CTA（儲存、送出）| `Button` | 主要動作應該直接可見，不該隱藏在選單裡 |
| 切換平行視圖 | `Tabs` / `SegmentedControl` | view 切換應該持續可見，不是 one-shot |
| 頁面 / 區塊操作區裡少於 3 個動作 | 直接放 Button | 2 個動作用 menu 是多餘的藏匿。例外:放不下按鈕的窄處(列尾、分頁鈕、卡片角)與要收起的破壞性操作,兩項也用 `⋯` |
| 複雜表單 / 多步驟流程 | 照 `../Dialog/dialog.spec.md`「對話框、側板、浮層、引導:用哪一個」 | menu item 是單次點擊動作，不承載流程 |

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

**快捷鍵提示 API(只有一條)**：`<DropdownMenuItem shortcut="⌘C">`。

- 位置:渲染進 MenuItem 的 `endContent`,跟 `endIcon` 同一格、靠右對齊列尾;`badge` 在它左邊、間距同為 8。字體 `text-caption` + `tracking-shortcut` + `fg-muted`,與 CommandShortcut 一致。
- 它只畫提示:DS 不綁鍵、不輸出 `aria-keyshortcuts`。顯示了哪個組合鍵,產品就要自己綁那個組合鍵,觸發跟這一項 `onSelect` 相同的動作,而且選單關著也要能用。
- 讀屏:提示的字算在選單項的名稱裡,報讀軟體讀到這一項時會一起讀(例:「複製 ⌘C」;`CommandItem` 的 `shortcut` 也一樣)。不要對它加 `aria-hidden`,也不另外輸出 `aria-keyshortcuts`,免得讀兩次(user 2026-12-22 對「報讀軟體唸到那一項時，也會唸出快捷鍵。畫面不變。」回「照你建議」;實測名稱本來就有快捷鍵。不另外輸出這一半【AI 推導】)。

### DropdownMenuGroup 的自動分隔

相鄰的 `DropdownMenuGroup` 自動有線與留白,**consumer 不需要自己加 `DropdownMenuSeparator`**。數值、跟 `MenuGroup` 兩種寫法的對照、為什麼 Group 不再加 `py-2`,只住 `../../patterns/element-anatomy/item-anatomy.spec.md`「Group auto-separation」。

- **同類的項目** → 用 `DropdownMenuGroup` 包起來,分隔線自動出現。
- **群組內部還要再分**(子分組、破壞性動作前的強調分隔)→ 手動放 `DropdownMenuSeparator`。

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
| **Item** | 執行一次性動作（複製、刪除、開啟連結）;既有的切分頁、單選的 Chip 溢出選單、設定狀態加 `selected` 標出目前這一項;新做的互斥單選照 `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」(d) | 執行後關閉選單 |
| **CheckboxItem** | 切換一個布林:預設勾選外觀 = 從一組裡挑幾個(顯示/隱藏欄位);`indicator="switch"` 開關外觀 = 單獨一個即時生效的設定(全寬顯示)。選哪個外觀的判準只住 `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」 | 整列點了就切換，選單保持開啟(兩種外觀同一套行為) |
| **RadioItem** | 從互斥選項中選一,讀屏念得出選中哪一項（檢視、段落樣式、排序方式） | 選完就關，焦點回觸發鈕(出處見下)。屬於 `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」(d) 那兩種才留著:每一項明寫 `onSelect={(e) => e.preventDefault()}`【AI 推導】 |
| **SubTrigger** | 展開下一層選單 | 不執行動作，展開子選單 |
| **Label** | 群組標題，提供語義分類 | 不可互動 |
| **Separator** | 視覺分隔，劃分邏輯群組 | 不可互動 |

CheckboxItem 和 RadioItem 雖然涉及「選擇」，但它們控制的是**即時生效的設定**（toggle），不是「選一個值填回 field」。互斥單選用哪一種、選完關不關,判準住 `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」(d)。

**單選項的預設為什麼是「選完就關」**(2026-12-30):2026-05-22 本檔寫的就是「選中後關閉選單」,同一天的程式卻照勾選項的寫法擋掉關閉;2026-06-05 一次文件對齊程式,把這一格改成「保持開啟」,沒有人拍板過。之後選完該關的地方要逐一傳 `onSelect`,漏一處就要按兩次才打開。改回原本的規格:預設關,要留著的才明寫。用滑鼠、`Enter`、空白鍵選都一樣關,跟本 DS 其他單選一致(`../SelectMenu/select-menu.spec.md`「單選 vs 多選」與「A11y 預設」的 `Space`;DatePicker 選日;分頁與單選 Chip 的溢出選單)。user 2026-12-30 對「預設改成選完就收」同意(逐字)「確保符合我們ds一致的設計語言且不違背世界級的設計就可以」。

各家(讀發佈的原始碼):
- **選完就關**:[Radix 2.3.1](https://unpkg.com/@radix-ui/react-menu@2.3.1/dist/index.mjs)(沒擋就關)、[Carbon 1.123.0](https://unpkg.com/@carbon/react@1.123.0/es/components/Menu/MenuItem.js)(單選項與一般項目同一條,`requestCloseRoot`)、[Primer 38.50.0](https://unpkg.com/@primer/react@38.50.0/dist/ActionList/Item.js)(`Enter`、空白鍵也關)、[Fluent 9.25.10](https://unpkg.com/@fluentui/react-menu@9.25.10/lib-commonjs/components/MenuItem/useMenuItemBase.cjs)(`persistOnItemClick` 預設 false)、[React Aria 3.54.0](https://unpkg.com/react-aria@3.54.0/dist/private/menu/useMenuItem.mjs)(滑鼠與 `Enter` 關,空白鍵不關)。
- **留著**:[Atlassian 22.2.16](https://unpkg.com/@atlaskit/dropdown-menu@22.2.16/dist/es2019/internal/components/menu-wrapper.js)、[Base UI 1.10.0](https://unpkg.com/@base-ui/react@1.10.0/menu/radio-item/MenuRadioItem.d.ts)(`closeOnClick` 預設 false)、[Ariakit 0.4.26](https://unpkg.com/@ariakit/react-core@0.4.26/esm/menu/menu-item-radio.d.ts)(`hideOnClick` 預設 false)。
- **[WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)**:`Enter` 選了就關;空白鍵另有一條「選用」(Optional)的做法是選了不關。本 DS 沒採用那條選用的:空白鍵在本 DS 不可打字的單選清單等於 `Enter`【AI 推導】。

**選單項是連結(`asChild`)**:`<DropdownMenuItem asChild><a href="/settings">設定</a></DropdownMenuItem>`,選單項就是包進來的那個元素(連結、router Link、按鈕)。列高、留白、整列寬與停用時按了不做事都跟一般項目一樣,不論那個元素原本怎麼排字。裝不下這一列的元素(自己畫字、不收 `children`,或沒有接 `ref` 的元件)照一般項目畫、放在字的位置,點這一列或按 `Enter` 時替使用者按它。

**勾選框染色(`checkboxColor`)**:勾選外觀的 CheckboxItem 收 `checkboxColor`(12 色相之一),與 CommandItem、SelectMenu 選項同一個參數(owner `../Menu/menu-item.spec.md`「選中指示器」)。**只給「勾選框同時是顏色圖例」用**:行事曆來源收進工具列「⋯」後,子選單裡放與工具列上同一份選項,每一列的勾選框照樣是來源色(`../Calendar/calendar-parts.spec.md`「工具列」窄寬那條「子選單裡放同一份選項」);一般多選不染色(`../Checkbox/checkbox.spec.md`「類別色」)。開關外觀(`indicator="switch"`)沒有勾選框可染,型別不收。範例:`../Calendar/calendar.stories.tsx`「多個來源:會議、任務與公司活動」(打開工具列的「來源」,勾選框就是來源色)。

---

## Item 佈局

遵循 item-layout 設計原則：

```
[prefix]  [label]  [suffix]
```

- prefix：`DropdownMenuItem` 的 `startIcon` / `avatar` / `startContent` 三選一(`startIcon` 可帶 `startIconClassName` 染色;SubTrigger / CheckboxItem / RadioItem 收 `startIcon` / `startIconClassName` / `startContent`)，`h-[1lh]` 對齊第一行 label（item-anatomy 的 `itemPrefixAlignVariants`）。icon 跟 label 同色（foreground）
- label：文字內容，`flex-1`
- suffix：走 item prop（`shortcut` / `endIcon` → MenuItem `endContent` 正規 slot，真正靠右對齊列尾;見「快捷鍵提示 API」段）;`badge` 右邊只有它時在列尾;同一列還有 `tag` 時,有說明就放第二行行尾、沒有說明就排在 `tag` 右邊;第二行行尾已經放了別的東西時在第一行行尾(`../../patterns/element-anatomy/row-suffix.spec.md`「一翻兩瞪眼:這樣東西放哪」第 3 題)。小前綴的列兩個位置都在第一行,畫面相同。指示型 icon 用 `fg-muted`

padding 公式：`py = (field-height - 1lh) / 2`，單行時總高度等於同 size 的 Button / Input。

---

## Suffix 模式

| Pattern | 內部 gap | 內容 | 用途 |
|---|---|---|---|
| **獨立後綴** | `gap-2` (8px) | `[badge?] [endIcon?]` | 狀態指示（未讀數）、導覽提示（ExternalLink）。兩者都在列尾:小前綴的列在第一行,大頭像 + 說明的列對兩行字中間。同一列還有 `tag` 時,`badge` 有說明放第二行行尾、沒有說明排在 `tag` 右邊 |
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
| 最小寬度 | 主選單 `max(180px, 觸發元件寬度, minWidth)`:窄觸發元件吃 180px 地板;`minWidth` prop **只能把下限往上拉**,傳得比預設小照預設畫(規則住 `../../../ds-canonical/references/props-naming.md`「尺寸參數」第 8 條,跟表格三個工具面板同一套)。子選單只有 180px 地板 |
| 最大寬度 | 視窗寬 − 2rem(`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`,與 SelectMenu 同一個),主選單與子選單都照,沒有參數。字比這還長就在列內截斷,滑過看得到全文(`../../patterns/element-anatomy/item-anatomy.spec.md`「單行截斷 → tooltip」)。跟下限衝突時下限優先(CSS `min-width` 勝過 `max-width`)。閘 `scripts/gates/browser/overlay-height-cap-invariant.mjs` W 列 |

SubContent 使用相同規格，包括 sideOffset,以及最大寬度、高度上限與捲動(夾到觸發點那一側的可用高、超過就在選單內捲動;公式與常數 → `../../tokens/elevation/elevation.spec.md`「浮層高度上限」)。只有最小寬不同:子選單不看上一層那一項有多寬;`minWidth` / `maxHeight` 也只有 `DropdownMenuContent` 收。

**開著時變矮**(縮小視窗、手機鍵盤升起):目前那一項變矮前看得到,變矮後也看得到;自己把它捲走的不拉回來。用鍵盤走時滑鼠停在選單上也一樣:清單自己捲了、滑鼠底下換了一列,反白還是同一項,滑鼠真的移到別列才換。子選單開著時,上一層的目前那一項 = 開它的那一項(位置要有依據)。主選單、子選單、右鍵選單都一樣。【AI 推導 2026-12-27,BL-1450:鍵盤焦點停在看不到的地方,按 `Enter` 會選到看不見的項目】

**滑鼠停著不動、子選單自己變寬變窄,不算移開**:子選單開在左側、滑鼠停在開它的那一項上,子選單的內容載入完、換了一批項目 → 子選單照樣開著,反白的還是開它的那一項。滑鼠真的移開、或用滾輪把那一項捲走,才照平常收起。【AI 推導 2026-12-28,BL-1450:使用者沒有動,他打開的東西不該自己關掉】

**滑鼠只是經過,子選單不留著**:子選單剛冒出來的那一刻滑鼠就移到別項、或移出選單 → 子選單關掉,跟晚一點才移開一樣【AI 推導】。

**動作選單為什麼是 180、不跟 SelectMenu 一樣 240**【AI 推導 2026-12-11,BL-380 L-21】:動作選單常只有兩三個短動詞項目(「重新命名 / 刪除」),觸發點又常是 ⋯ 這種小鈕,沒有地板時選單會窄到跟觸發鈕差不多、列內的圖示 + 字 + 快捷鍵擠在一起;SelectMenu 裝的是值,常帶搜尋框與說明(它那一筆住 `../SelectMenu/select-menu.spec.md`「視覺 vs 語意」)。兩者裝的東西不同,所以分開記、不共用常數,改一個不帶動另一個。180 當初的決定紀錄查不到,值不動。程式只有一個值:`dropdown-menu.tsx` 的 `DROPDOWN_MENU_MIN_WIDTH_PX`(主選單、子選單共用)。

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

由 Radix DropdownMenu 提供;**`Tab` / `Shift+Tab` 與子選單裡的 `Escape` 兩處由本元件改寫**(來歷見下一節):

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

user 附條件同意的三句原話、逐家出處,與「Radix 按 `Tab` 不動、子選單按 `Esc` 關整棵,為什麼本元件改寫它」,都住 `../../../ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」。Tab 那一題 user 可在預覽否決。

`Tab` 的「下一站」怎麼算(實作 `dropdown-menu-keyboard.ts`;從觸發點算下一站與 SelectMenu 共用 `../../lib/focus-after-trigger.ts`):

- **開啟者是誰**:一般是觸發鈕。觸發點是透明錨點時,是「宣告 `aria-controls` 指向本選單的可聚焦元素」;右鍵選單(`../ContextMenu/context-menu.spec.md`)由 ContextMenu 在打開時直接告訴本元件(`MenuOpenerOverrideContext`)。
- **觸發點本身不在 Tab 路上**(例:樹 / 側欄列上 `tabIndex=-1` 的選單鈕):以它在文件裡的位置為起點往下 / 往上走 —— 從列上選單鈕打開的選單按 `Tab`,會直接離開那一整串。
- **哪些算一站**:照瀏覽器自己按 `Tab` 的規則。沒寫 `tabindex` 的可編輯區(`contenteditable`,例:富文字編輯器)與沒有 `summary` 的 `details` 雖然回報 `tabIndex` -1,仍算一站;寫了 `tabindex="-1"` 的不算。

---

## 破壞性動作

刪除等不可逆動作的 **prefix icon 和 label 都使用 `text-error`**——prefix icon 是 label 的視覺延伸，與 label 同色。做法:`<DropdownMenuItem className="text-error">`(沒有 `danger` 參數)。可以復原的動作(登出、封存)不用紅字,只分到自己的一組;移到垃圾桶救得回來,也照這一條,紅色留給救不回來的那一下(例:在垃圾桶裡永久刪除)【AI 推導】。「可以復原」= 過後自己還救得回原狀(再按一次、重新登入、從封存或垃圾桶還原);要別人重新同意的不算(例:從分享名單移除一個人,之後得重新邀請)→ 紅字。Toast 上那幾秒的「復原」也不算,錯過就救不回來,照樣紅字【AI 推導,照現有範例與檢查】。選單項只看這一題;按鈕另外看後面有沒有確認框(`../Button/button.spec.md`「danger prop — 語意意圖」),同一個動作兩邊可以不同色【AI 推導】。Suffix shortcut 維持 `fg-muted`。

---

## 禁止事項

- ❌ 不要用 DropdownMenu 做選值——「選一個值填回 field」用 `Select` / `Combobox` / `PeoplePicker`
- ❌ 不要在 item 內放獨立互動元素（如 Button、Switch）——item 本身就是互動單位;要列尾開關的樣子用 `<DropdownMenuCheckboxItem indicator="switch">`(整列是唯一的互動單位,開關只是畫面;2026-11-27 起)
- ❌ disabled item 不可有 hover 效果
- ❌ Label 不可被點擊或取得焦點
- ❌ 不要手動在 SubTrigger 內加 ChevronRight——元件自動渲染
- ❌ 不要把快捷鍵寫成 children 裡的 `<span>`(舊的 `<DropdownMenuShortcut>` 子元素寫法,2026-11-15 已移除)—— 它會接在 label 尾、不靠右;一律用 `shortcut` prop

---

## StateBehavior(DropdownMenu 層級特有)

列的 default / hover / focused / selected / disabled **色彩**由 MenuItem 擁有(`patterns/element-anatomy/item-anatomy.spec.md`「選擇 / 狀態視覺規則」),對照看本元件設計規格的 `ColorMatrix`:放一般、勾選與危險項目(其他選單連到這裡查),以及列尾、群組標題與浮層的顏色。

**反白(Radix `data-highlighted`)是選單裡唯一的游標**,長相看是誰搬來的(owner `../../../ds-canonical/references/focus-canonical.md` 規則一「兩類元件」+ 規則二;跟選中疊在一起時的 owner = `item-anatomy.spec.md`「選中 × 互動疊加」格):

| 反白是誰搬來的 | 沒選中的列 | 選中的列 |
|---|---|---|
| 滑鼠 | 底色 `bg-neutral-hover` | `bg-neutral-selected` 釘住不變 |
| 鍵盤 | 畫框 `focus-ring-inset`(內描邊,列撐滿選單寬),不上底色 | 同一個框疊在選中底色上 |

- **選中底色用在互斥單選**:RadioItem 選中、Item 傳 `selected`,兩者同一套。
- **CheckboxItem 勾選不套列底色** —— 勾選由內層勾選框(開關外觀 = 列尾開關)表達,反白時同沒選中的列。
- 接法:項目上沒有 `hover:` 樣式,`radixCursorClass` 依來歷(`hooks/use-input-modality.ts` `useCursorMover`)給底色或框。不用瀏覽器的 `:focus-visible` 判,因為 Radix 滑過就用程式聚焦、各瀏覽器對它的判定不一。

`StateBehavior` story 展示**浮層層級特有的動態行為**:開 / 關動畫(Radix `data-state` 驅動)、子選單展開 / 收起、CheckboxItem 切換(多選不關選單)—— 這些是 item primitive 沒有的維度。

---

## 邊界案例

- **Disabled trigger**:由 trigger Button 的 `disabled` prop 控,該 Button 自動繼承 disabled token(M24 state precedence);click trigger 不開 menu。
- **Disabled item**:`<DropdownMenuItem disabled>`(Radix 內建支援),視覺繼承 MenuItem SSOT(`text-fg-disabled` + `aria-disabled=true` + 鍵盤導覽 skip + 不觸發 onSelect)。
- **停用項的原因(`disabledReason`,BL-003)**:停用要說明為什麼不能按(user 2026-11-28「若是變成 disable 狀態按照我們ds的一致設計語言本來就建議要有說明吧？」),原因不寫在選項裡(user 2026-11-28「我指的是原因可能不適合出現在選項內」)→ `Item` / `CheckboxItem` / `RadioItem` 傳 `disabled` + `disabledReason="…"`。沒有原因的停用項照上一條(跳過、指標穿透)。
  - 有原因的停用項:**鍵盤停得到、不能執行** —— 方向鍵 / Home / End / 打字跳轉都會停;Enter / 空白 / 點擊不選、選單不關、勾選與單選值不變(W3C 選單「Disabled menu items are focusable but cannot be activated」<https://github.com/w3c/aria-practices/blob/f14b2490a6728cda85fd7feafbd148b3c3eaf038/content/patterns/menubar/menu-and-menubar-pattern.html#L158>;跨元件的規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「一串裡停用、但說明原因的項目:停得到」)。
  - **收得到滑過**:禁止符號游標、不畫滑過底色,鍵盤游標的框照畫。
  - **Tooltip 出在選項右側**(撞視窗邊翻左;不蓋其他選項 —— user 2026-11-28「盡量不要蓋住其他選項」)。時機沿用 DS Tooltip:滑過 0.5 秒、掃描窗口內立即換;滑鼠移過帶來的聚焦算滑過;方向鍵停到立即出現;第一下 `Esc` 只收 Tooltip、選單留著。長原因最寬 280px、換行不截斷。觸控照 `../Tooltip/tooltip.spec.md`「觸控」(按住才算停在上面,點一下不出)。
  - **讀屏固定念原因**:`aria-describedby` 指向隱藏的同一段文字,不靠 Tooltip 開著。
  - **有子選單的項目不停用** —— 停用的是子選單裡的項目,`DropdownMenuSubTrigger` 型別不收 `disabled`。
  - consumer 自己傳的 `onClick` / `onFocus` / `aria-describedby` 照留(接在 DS 的前面 / 合併 id)。
  - Command / SelectMenu 同一套,做法差異(焦點留在搜尋框、cmdk 寫死跳過停用項)住 `../Command/command.spec.md`「邊界案例」Disabled item。機械 `scripts/gates/browser/disabled-reason-invariant.mjs` MENU-*。
- **打開選單的那一下放開,不選項目、選單留著**:選單在觸發鈕按下時就打開;寬選單四側都放不下時會蓋住觸發鈕,放開就落在某一項上。按住拖到某一項再放開照樣選那一項。判準同右鍵選單(`../ContextMenu/context-menu.spec.md`「邊界案例」打開選單的那一下放開),同一支程式。【AI 判斷 2026-12-27】
- **Loading(子選單或項目還在抓)**:DropdownMenu 沒有 loading 參數,consumer 二選一:在 `<DropdownMenuSub>` 裡條件性渲一列 `<DropdownMenuItem disabled>`(轉圈 + 「載入中…」),或抓資料前先停用整個觸發鈕。整份清單換成載入列的做法屬 SelectMenu。
- **Empty(沒有項目)**:consumer 渲一列 `<DropdownMenuItem disabled>` 寫「無可用動作」,不渲空選單。
- **Dark mode / density**:走 MenuItem + Popover SSOT 自動 adapt;density 不鎖、跟觸發點那一區(2026-11-11 user「浮層密度:跟按鈕」;鎖 md 會讓項目高對不上 lg 的觸發點;經 Portal 掛到 body 仍讀得到區塊的密度 —— `lib/overlay-density.tsx`),SSOT 見 `tokens/density/density.spec.md`。
- **大量 item(> 100)**:先重想資訊架構(選值場景改用 SelectMenu 系 + searchable);確定要上千項時開 `virtualScroll`(見「長選單只畫看得到的列」)。
- **才剛打開就被捲走 → 收起,不是藏**(2027-01-02,BL-1629):還在快捲就用滑鼠、觸控或筆按列上的「⋯」,按下去時那一列還在,畫面一更新就捲走了。這一份還沒給人看過,留著只會把焦點放在看不到的地方,再按 `Esc` 整張表跳回那一列。所以按觸發鈕打開後 12 個影格內(60Hz 螢幕約 0.2 秒、120Hz 約 0.1 秒;`../../lib/watch-shift.ts` `STILL_FRAMES`),外面一捲、觸發鈕跟著看不到就收起,焦點還給觸發鈕、畫面不動。
  - 其餘照 `../Popover/popover.spec.md`「錨點只露一小條」只是藏起來、按 `Esc` 捲回那一列(BL-1234):用鍵盤打開的(焦點還給觸發鈕會把那一列捲回來,等於跟正在捲的人搶畫面)、看過一陣子才捲走的、由程式打開的、沒有在捲、觸發鈕還在頁面上只是看不到的(例:暫時不畫);整顆被拿掉的照 `../../../ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」收起。
  - **Popover 與用它做的(Select、Combobox、PeoplePicker、DatePicker、TimePicker)照同一條,同一支程式**(`../../lib/overlay-focus-return.ts` `closeIfSweptAway`)。只有按的就是它的錨點才算:按在錨點裡,或按在包著錨點的那一個表格格子裡(點下去才換成欄位,按到的字已經不在,看的是那一格)。按別的東西打開的都不算,照舊只藏:選單項、按了就消失的鈕、開導覽的鈕(導覽卡)、晚一點才由程式打開的;產品設 `hideWhenDetached={false}` 的也不收。表格試算表模式裡浮在格子上的編輯框也該照這一條,還沒做到:清單仍可能開著卻看不到(待修,BL-1658)。跟選單差一點:不分是捲走還是被版面推走,整個看不到就收;沒有寬度(重新載入時先不畫、自己縮起來)的不算。【AI 推導:使用者看過圖同意的是選單那一條,這裡是同一個情況(2027-01-02「有bug就修一修」)】
  - 對照 AG Grid 37.0.0(<https://unpkg.com/ag-grid-community@37.0.0/dist/package/main.esm.mjs>):格裡的選項清單在表身一捲就收起,不管開了多久(50157–50165 行,`suppressScrollWhenPopupsAreOpen` 沒開時);收起編輯器把焦點還給格、不捲動(13939 行)。我們多一個「才剛打開」的條件,跟它不同:看過之後才捲走的只藏起來(BL-1234)。【AI 推導:還沒看過就收起、只管指標按觸發鈕打開的;12 個影格是沿用「算停下」的同一個數,沒有比過別的值】
  - 機械閘 `scripts/gates/browser/data-table-row-under-pointer-invariant.mjs`;晚一點才由程式打開的不收 = `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-scroll-away。

---

## 觸控(2026-12-20,BL-006;真機手感待 user 看預覽)

手機 / 觸控走跟滑鼠同一條路,不另寫觸控規則(user 2026-09-26 原話「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」;同 `../Tooltip/tooltip.spec.md`、`../HoverCard/hover-card.spec.md` 的「觸控」)。

| 手指 | 等於滑鼠 |
|---|---|
| 移過項目 | 移過那一項(反白、聚焦) |
| 在子選單觸發項上移動、停留超過 Radix 的計時 | 移過觸發項(反白、聚焦)、計時到就打開子選單 |
| 離開項目 | 離開(反白取消) |
| 點一下 | 選取;點子選單項 = 打開子選單 |

上表是讀 Radix Menu 原始碼推得的【AI 推導】。真機手感由 user 看預覽驗收(BL-006),照這三種手勢驗【AI 推論,沒讀過 W3C Pointer Events 原文】:按下時指標可能被按下的那一顆抓住,手指移到別顆時移動事件仍送給原來那顆,所以反白不一定跟著換;選單可以捲動時手指一動,瀏覽器可能當成捲動、取消這次指標;手指按住完全不動就沒有移動事件,開子選單的計時不會起。

實作 `./dropdown-menu.tsx` 的 `touchAsHover` / `touchAsHoverTwice`(接 `../../lib/touch-hover.ts`;右鍵選單用本元件的零件,一起涵蓋)。子選單觸發項的一顆事件 Radix 會判兩次是不是滑鼠(開子選單計時一層、反白聚焦一層),所以補兩次;只補一次 = 只開子選單、不反白。Radix 升版後判斷的地方或次數變了,由 `scripts/tests/test-hover-revealed-affordances.mjs` 第 (4) 條擋。

---

## 相關

- `../Menu/menu-item.spec.md` — 共用的 MenuItem primitive（prefix 對齊、尺寸、狀態）
- `../SelectMenu/select-menu.spec.md` — 選值（選完留在 field 裡）的對應元件
- `../Button/button.spec.md` — 通常作為 DropdownMenuTrigger
- `../Dialog/dialog.spec.md` — 複雜流程時的改用選擇
- `../ContextMenu/context-menu.spec.md` — 右鍵 / 長按 / 選單鍵打開、開在指標位置的同一套選單(項目用本元件的零件)
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/dropdown-menu.md`

## A11y 預設

**ARIA / Pattern**:繼承 Radix `dropdown-menu` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/dropdown-menu#accessibility)。

**Keyboard 行為**:

選單關著:`Tab` 到觸發鈕,`Enter` / `Space` / `↓` 打開;開著的按鍵見「鍵盤操作」。

**Focus**:

- **預設非 modal**:焦點不鎖在選單裡,開著時點外面的第一下同時收起選單、也點到那個目標。理由:選單是浮層,不是對話框(user 2026-09-10「為何該選單打開後點擊其他 tab 沒有反應?要再點第二下才有反應…這個是 popover 類型的互動的東西不是 dialog 類型的互動的東西欸」,`governance/planning/2026-09-06-focus-and-drag-remediation.md` AD80)。要擋住背景互動的情境才傳 `modal`。
- **打開時焦點落在哪,看怎麼打開的**:鍵盤(`Enter` / `Space` / `↓`)→ 第一項;指標(點觸發鈕)→ 選單本身、不反白任何一項,方向鍵按下去才從第一項開始。理由:反白是這裡唯一的游標,指標打開就反白第一項 = 畫出一個使用者沒移動過的游標。依據:W3C APG 選單鈕只規定鍵盤那一半「Enter: opens the menu and places focus on the first menu item.」(<https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/>,2026-12-10 讀);Radix 同一個做法,「only focus first item when using keyboard」「when opening, explicitly focus the content area only」(<https://github.com/radix-ui/primitives/blob/main/packages/react/menu/src/menu.tsx>,2026-12-10 讀)。
- **開著時少了一項**:焦點停著的那一項被拿掉 → 下一項,沒有就上一項,一項都沒有就停在選單本身。用樣式藏起來的一樣;變成停用的還停在那一項,沒有說明原因的也一樣,`↑` / `↓` 從那裡往上、往下找(傳了 `loop` 才繞回另一頭)。子選單、右鍵選單、工具列的「⋯」同一套(規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」)。閘:`scripts/gates/browser/dropdown-menu-keyboard-invariant.mjs` RM。 選單開著時外層重畫過也一樣(產品把 `onOpenChange` 當場寫成函式很常見)【AI 推導】。
- **關閉後焦點去哪**:見「鍵盤操作」。還的時機 = 關閉的那一刻,不等收起動畫;每次打開都是全新的一份內容,收起中又被打開也照上一條(規則住 `../../../ds-canonical/references/keyboard-model-canonical.md`「什麼時候還」)。
- **反白長什麼樣子**:見「StateBehavior」。
- **觸發鈕的框**:走全域 `:focus-visible` 外描邊(`styles/base.css`),`asChild` 時由子元件畫。**滑鼠收起不畫框**:點觸發鈕收起、滑鼠點選項收起 → 焦點照樣回觸發鈕,但不畫鍵盤焦點框;`Esc` / 鍵盤選項收起照畫(BL-444;`../../lib/pointer-focus-guard.ts` `pointerFocusGuard`、`../../lib/overlay-focus-return.ts` `returnFocusToOpener`)。
- 閘:`scripts/gates/browser/context-menu-invariant.mjs` O / P / K(打開的落點)、OX(收起中立刻按)、`scripts/gates/browser/pointer-focus-ring-inventory.mjs`(滑鼠收起不畫框)。

**ARIA composite scroll wrapper**:`DropdownMenuContent` 的 viewport-aware body 仍消費 `ScrollArea`,但 viewport 傳 `viewportTabIndex={null}` 完全省略 generic wrapper 的 `tabindex`。`role="menu"` 內的 focus owner 是 Radix roving-focus `menuitem*` family；額外 `div[tabindex]` 會破壞 required-children 結構。群組 Label 是正常可讀文字,使用 `fg-secondary`(非低對比的 `fg-muted`)。

**Modal trigger focus**:modal menu 開啟時,Root 會把 Trigger 暫時設為 `tabIndex=-1`,與 Radix 對 app subtree 的 `aria-hidden` 同步；關閉後恢復 consumer 原 tab order。此規則由 DropdownMenu SSOT 統一負責,consumer 不各自追蹤 open state。`modal={false}` 不套用此調整。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `account-menu.spec.md`
- `action-bar.spec.md`
- `app-shell.spec.md`
- `command.spec.md`
- `context-menu.spec.md`
- `file-viewer.spec.md`
- `menu-item.spec.md`
- `popover.spec.md`
- `segmented-control.spec.md`
- `sheet.spec.md`
- `sidebar.spec.md`
- `split-button.spec.md`
- `tree-view.spec.md`
