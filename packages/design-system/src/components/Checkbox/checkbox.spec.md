---
component: Checkbox
family: self-contained
variants: {}
sizes:
  sm:
    when: "form field-height 28 / compact chrome / dialog / panel context"
  md:
    when: "default general UI"
  lg:
    when: "prominent CTA / stakeholder-facing surface;不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)"
traits:
  - hasSizes
  - hasInteractiveStates
  - isSelectionMulti
benchmark:
  - Radix Checkbox primitive: github.com/radix-ui/primitives/tree/main/packages/react/checkbox
  - Ant Design Checkbox: github.com/ant-design/ant-design/tree/master/components/checkbox
  - MUI Checkbox: github.com/mui/material-ui/tree/master/packages/mui-material/src/Checkbox
  - Polaris Checkbox: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Checkbox
---


# Checkbox 設計原則

(Radio 共用本規格,詳見 `../RadioGroup/radio-group.spec.md`;本文件通用於兩者視覺與行為,名稱保留 Checkbox 為主體)

## 定位

Checkbox 和 Radio 是**選擇控件**:長相共用一套,差別只有形狀和語意。一件事的是 / 否用 Checkbox 時,值隨送出才生效(與 Switch 的根本差異,見「與 Switch 的分界」);從一組裡挑一個或挑幾個、合起來是一個值時,點了立刻套用也用它們【AI 推導】(「該用哪一個」第 2、3 題)。

勾選框 / 單選 / 開關共用的尺寸、標籤、停用、唯讀、錯誤 → `../SelectionControl/selection-item.spec.md`「三個元件共用」。本檔寫三件事:**該用哪一個**、Checkbox 與 Radio 的色彩、群組排版。

**Layout Family**：非上述 family — self-contained primitive（獨立視覺，無 slot 結構）。

**實作基礎**：Checkbox 基於 Radix Checkbox、Radio 基於 Radix RadioGroup（皆 shadcn 包裝 + 橋接 DS token;shadcn [checkbox.tsx#L6](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/checkbox.tsx#L6)、[radio-group.tsx#L6](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/radio-group.tsx#L6) 各自 import Radix 原件）。

| | Checkbox | Radio |
|---|---|---|
| 形狀 | `rounded-md`（方） | `rounded-full`（圓） |
| 指示器 | Check icon | Filled dot |
| 語意 | 獨立 toggle（多選） | 互斥選擇（單選，必須在 RadioGroup 內） |

---

## 該用哪一個(勾選框 / 單選 / 開關 / 標籤片)

這一題的唯一住所。從上往下問,第一個「是」就是答案:

| 問 | 是 → 用 |
|---|---|
| 1. 按下去是做一件事(送出、新增、打開),不是存一個值? | `Button`;一次給好幾個可點的建議 → assist `Chip`(`../Chip/chip.spec.md`「一排 assist chip(訊息附件以外)」)。只是切換畫面的樣子,或工具列上單獨一顆的篩選(例:收合側欄、只看未完成)→ `Button pressed`(`../Button/button.spec.md`「pressed（toggle）」) |
| 2. 好幾個裡只能挑一個?(開 / 關 / 自動這種三態也算) | 先看放不放得下:超過 5 個或空間不夠 → `Select`,就算要讀說明也是(說明放進選項的第二行)【AI 推導】。2–5 個:要讀說明、價格或互相比較才選得下去 → `RadioGroup`;只有短名稱、選了換下方欄位或檢視 → `SegmentedControl`。一排標籤裡挑一個、再點一次可以取消 → `Chip`(`type="single"`) |
| 3. 從一組裡挑幾個,挑出來合起來是一個值(權限、標籤、顯示哪幾欄;點了立刻生效的也算)?一列各管一件事的偏好不算,見表後「例外」【AI 推導】 | 表單裡(設定頁上直接攤開、點了就生效的一組也照這裡):2–5 個固定的、放得下全部 → `CheckboxGroup`;超過 5 個、放不下,或選項之後會一直增加 → `Combobox`;法律、權限類(要讀完才勾的)不論幾個都用 `CheckboxGroup`(先後順序與理由住 `../Combobox/combobox.spec.md`「與 Checkbox stack 的分界」)。按鈕彈出的面板、按「套用」才生效 → 清單列(「選單裡」(c));篩選列、工具列上的一排標籤 → `Chip`;有上下層的(例:資料夾、底下還有子部門的部門)→ `TreeView` |
| 4. 一件事的是 / 否,隨送出才生效,或是「我同意…」? | `Checkbox` |
| 5. 一件事的是 / 否,切了立刻生效? | `Switch` |

**例外**:選單裡、表格格子裡點了一律立刻生效,第 4、5 題分不出來 → 照「選單裡」「表格格子裡」。設定頁上一列管一件事、切了立刻生效的偏好(電子郵件通知、推播通知),排在一起看起來像一組,仍跳過第 3 題、照第 5 題一列一個開關(`../Switch/switch.spec.md`「設定列 vs 水平 Field」)【AI 推導】。

## 何時用 Checkbox

- **挑幾個**:通知類型(按儲存才套用)、權限授予
- **單一同意**:服務條款、隱私政策、訂閱行銷訊息
- **隨表單送出的是 / 否欄位**:編輯表單裡的 is_public
- **半選**:階層式表格的「全選」反映部分子項已選

## 何時用 Radio

見 `../RadioGroup/radio-group.spec.md`「何時用」。Radio 與 Select 怎麼分 → `../Select/select.spec.md`「與 RadioGroup 的分界」(唯一住所)。

## 何時不用（Checkbox / Radio 皆不適合）

照「該用哪一個」:立刻生效的開關 → `Switch`;選項 6 個以上或空間不夠 → `Select` / `Combobox`(全部攤開會佔滿頁面;要讀完才勾的法律、權限類不看個數,照用勾選框);階層 → `TreeView`;只切換畫面樣子、工具列上單獨一顆的篩選 → `Button pressed`。

---

## 與 Switch 的分界

兩者都是布林 on/off(本節是這一題的唯一住所,Switch 規格指回這裡)。只比一件事的是 / 否(「該用哪一個」第 4、5 題);從一組裡挑的先照第 2、3 題。判斷不看形狀,看三個角度,**任何一個明確傾向哪邊就選哪邊**:

| 角度 | Checkbox | Switch |
|---|---|---|
| 1. 套用時機(優先看) | 隨送出才套用:勾了、按「儲存」才生效,中途可反悔 | 立刻套用:切了就生效(呼叫 API / 改 URL / 觸發副作用),沒有「取消」 |
| 2. 心智模型 | 選擇、同意:「我選這個項目」「我同意這個條件」,像書面表單 | 開啟、關閉:「這個功能我要開」,像牆上的電燈開關 |
| 3. 可逆的感覺 | 勾了不代表生效,「尚未確定」 | 切換即結果,「現在是這樣」 |

- **旁邊有沒有送出鈕只是線索,不是判準**:值先暫存、之後一起儲存的,畫面上沒有送出鈕也用 Checkbox。
- **同一個欄位會隨畫面換答案**:is_public 在編輯表單裡(送出才生效)→ Checkbox;在管理列表上切了就套用 → Switch。
- **同意條款一律 Checkbox**:「我同意服務條款」是勾選送出才成立的書面行為。

### 選單裡(DropdownMenu 的布林項目,2026-11-27)

**一句話:選單裡的布林項目,這一項本身是一個功能 / 設定的開關 → 開關外觀;這一項是一組同類東西裡的一員、使用者在挑「要哪幾個」→ 勾選外觀。** 兩種都用 `DropdownMenuCheckboxItem`(整列點了就切換、立刻生效、選單不關、整列 `role="menuitemcheckbox"` + `aria-checked`),只差指示器的外觀(參數 `indicator`)。

選單沒有送出鈕,第 1 角度「套用時機」在這裡分不出來,所以只看第 2 角度「心智模型」【AI 推導】。拿不準時的檢驗:把這一項單獨搬到設定頁,它會是「一列開關」(→ 開關),還是「一組勾選清單裡的一個勾」(→ 勾選)?

| 情境 | 用 | 理由 |
|------|-------|------|
| (a) 單獨一個即時生效的設定,跟一般動作並列:聊天室選單「全寬顯示」、任務列表 ⋮「隱藏已完成和已取消」 | 開關外觀(user 定);寫法 `indicator="switch"`、開關畫在列尾【AI 推導】 | 字是功能名,心裡想的是「開 / 關它」 |
| (b) 從一組裡挑幾個:顯示哪幾欄、篩選哪幾個狀態、多選的 Chip 溢出選單 | 預設 `indicator="checkbox"`(前綴勾選框) | 字是成員名,心裡想的是「選這幾個」 |
| (c) 勾了還要按「套用」才生效 | 不放選單 → 面板(`Popover`):一份可勾的清單走清單列(`Command`)、底部「取消 / 套用」(判準 `../Popover/popover.spec.md`「按鈕彈出的清單:選單、選單型清單、面板」);只有表單裡的欄位(跟別的欄位一起隨送出生效)才用 `Checkbox` | 選單項點了就生效,裝不下這個流程 |
| (d) 互斥選一個 | `DropdownMenuRadioItem`(讀屏念得出選中哪一項),預設選完就關:檢視、段落樣式、分裂按鈕的樣式、語言、新做的狀態選單、成員權限。只有兩種留著,每一項明寫 `onSelect={(e) => e.preventDefault()}`:一個選單裡有好幾組要一起調(寬與高);要連著換來看效果、可能再改(列密度、排序方式、變更類型)。既有的切分頁、單選的 Chip 溢出選單、設定狀態用 `DropdownMenuItem` + `selected`,一樣選完就關【AI 推導】 | 不是布林,不用勾選框(`../../patterns/element-anatomy/item-anatomy.spec.md` 規則 B「選擇語意必須對應指示器視覺」)。預設為什麼是關 = `../DropdownMenu/dropdown-menu.spec.md`「Item 類型」。留著的例子:DropdownMenu 展示「子選單」的「列密度」 |

- 不要把 `<Switch>` / `<Checkbox>` 放進 `DropdownMenuItem`(`../DropdownMenu/dropdown-menu.spec.md`「禁止事項」;產品 repo 由寫入檢查擋)。
- DataTable 欄位顯示面板長相跟選單一樣,但不用 `DropdownMenu` 做:它是浮層裡可拖曳排序的清單,顯示 / 隱藏是列上的眼睛圖示鈕(`../DataTable/data-table.spec.md`「欄位顯示面板的固定零件」)。

**來源**:(a) 是 user 2026-11-27 定的(逐字):「基本上可以照你建議，確保整個ds在相關的地方沒有衝突且任何情境都能合理解釋且不違背世界級的設計，就照你建議做」;參數名、開關畫在列尾、只看第 2 角度、(b)(c)(d) 與上面的檢驗是【AI 推導】。

**世界級兩派都有**:(a) 用開關 = Fluent `MenuItemSwitch`(https://github.com/microsoft/fluentui/blob/b9b6302a1b00e739e18c799cd1e74a62cd2a7ea7/packages/react-components/react-menu/stories/src/Menu/MenuSwitchItem.stories.tsx#L30-L32 )與 Jira(選項見 https://jira.atlassian.com/browse/JRACLOUD-97958 ;畫成開關是 user 2026-11-27 看到的,逐字:「Jira 的選單就有在選項放 switch 也是在 hide done work items 那個選項裡」);用勾號或改字 = Apple HIG(https://developer.apple.com/design/human-interface-guidelines/menus#Toggled-items )。(b) 用勾選框 = MUI X 現行欄位面板(https://github.com/mui/mui-x/blob/acf1c383cc9547ba210598cbc7db1672c01ac667/packages/x-data-grid/src/components/columnsManagement/GridColumnsManagement.tsx#L304 ;v6 用的是開關)、AG Grid 欄位工具面板(https://github.com/ag-grid/ag-grid/blob/9a24add90b3f6327bc67ffb49a99479d007ea71a/packages/ag-grid-enterprise/src/columnToolPanel/toolPanelColumnComp.ts#L92 )。逐句引文 → `governance/archive/2026-12-23-spec-moved/checkbox.md`。

### 表格格子裡(DataTable 的布林欄,2026-11-27)

**一句話:表格的布林欄由消費端決定可編輯時畫勾選框還是開關(`meta.control`),預設勾選框;唯讀格兩種都畫 ✓ / ✗。**

- **選哪一種**【AI 推導】:兩種點了都立刻送出,第 1 角度分不出來,看第 2 角度 —— 這一欄是「這一列的某個功能要不要開」(在建立頁顯示、啟用、上架)→ 開關;是「這一列的一項資料屬性」(有庫存、已付款、已完成)→ 勾選。
- **點擊範圍 = 整格**,兩種控件同一套;不適合整格時用自訂格自己放公開的 `<Checkbox>` / `<Switch>`,點擊範圍 = 控件本身(user 2026-11-30 維持,BL-104)。一般 / 試算表模式各點幾下、滑過、唯讀 → `../DataTable/data-table.spec.md`「格的主要動作:整格是點擊範圍」;寫法 → 同檔「七、Column Type」的「布林欄的控件」。
- **不搬「選單裡」那張表**:選單是動作清單、表格格子是資料,換一類東西就要自己的依據。

**來源**:user 2026-11-27(逐字)「我們本來的需求就是想要可以讓消費者決定表格的布林欄位」「開關可以照你建議，反正確保符合我們一致的設計語言且不違背世界級的設計且符合我們設計需求即可吧？」;用欄的選項而不是新欄型別、判準句、唯讀格同一組 ✓ / ✗ 是 AI 建議、user 採用。

**世界級**:布林是資料型別、控件只是它的顯示 —— AG Grid(https://www.ag-grid.com/javascript-data-grid/cell-data-types/ )、MUI X(檢視 ✓ / ✗、編輯勾選框,https://github.com/mui/mui-x/blob/acf1c383cc9547ba210598cbc7db1672c01ac667/packages/x-data-grid/src/colDef/gridBooleanColDef.tsx#L33-L40 );Carbon 的開關可以放進表格列,但只給點了立刻發生的二元動作(https://carbondesignsystem.com/components/toggle/usage/ )。逐句引文與反例 → `governance/archive/2026-12-23-spec-moved/checkbox.md`。

---

## 尺寸

方框 sm / md / lg = 16 / 16 / 20,框裡的勾與橫槓 = 12 / 12 / 16。沒寫 `size` 時跟著 `<Field>`,選項群組裡的每一個也是。規則與理由 → `../SelectionControl/selection-item.spec.md`「三個元件共用」的「尺寸」。

### 為什麼不完全對齊 `--field-height-*`

- **現況**:方框 16 / 16 / 20,欄位是 28 / 32 / 36。
- **Rationale**:方框是**選擇指示器**,不是裝內容的容器,要明顯比容器小,才讀得成「選項前有個小方框」。列高由選項列的上下內距對到欄位高(`../SelectionControl/selection-item.spec.md`「Padding 公式」);可點範圍歸那一列,不歸方框。

---

## Label 對齊

文字用 `label` / `description` 參數,元件自己包 `SelectionItem`,使用端不手刻;前面要圖示或頭像用 `icon` / `avatar`(二選一,RadioGroupItem 同)。方框、圖示、頭像對哪一行 → `../SelectionControl/selection-item.spec.md`「結構」;放進 `<Field>` 時文字顯不顯示 → 同檔「標籤」。

---

## Clamp 政策(Label / Description 行數)

標籤與說明一律完整顯示、不截行。理由、跟選單項的差別 → `../SelectionControl/selection-item.spec.md`「Clamp 政策」。

### 改截行

公開的 `<Checkbox>` / `<RadioGroupItem>` 沒有改截行的參數。

### 為什麼不像 MenuItem 強制截斷?

選單項是短的選項名稱,看不完可以重開選單;這裡承載條款與聲明,截掉就是讓人同意沒看到的內容。

---

## 狀態

### Checkbox 各狀態的顏色

| 狀態 | 邊框 | 底色 | 指示器 |
|------|------|------|--------|
| unchecked | border | surface | 無 |
| checked | primary | primary | on-emphasis check |
| indeterminate | primary | primary | on-emphasis minus |
| hover unchecked | border-hover | surface | 無 |
| hover checked | primary-hover | primary-hover | on-emphasis check |
| hover indeterminate | primary-hover | primary-hover | on-emphasis minus |
| readonly × hover(任一勾選狀態,含指標停在 label 上) | 同該狀態靜止值 | 同該狀態靜止值 | 同該狀態靜止值 |
| disabled unchecked | transparent | bg-disabled | 無 |
| disabled checked | transparent | bg-disabled | fg-disabled check |
| disabled indeterminate | transparent | bg-disabled | fg-disabled minus |

(token 名對齊 `checkbox-box.tsx`(靜止、停用、唯讀滑過時的底)與 `checkbox.tsx`(滑過、唯讀滑過時的框線)的 class 真值;表內一律 semantic token,不寫視覺色名。唯讀滑過為什麼要另外釘回靜止值 → `../SelectionControl/selection-item.spec.md`「唯讀」。)

### 類別色

`color`(BL-127)**只給「勾選框同時是顏色圖例」用**:行事曆的來源清單 —— 勾 = 顯示這個來源的事件,勾選框的顏色 = 那個來源的事件顏色(做法 → `../Calendar/calendar-parts.spec.md`「來源」;user 原話 → `../Calendar/calendar-decision-ledger.spec.md` SOURCE-TOGGLE 列)。它是「從一組裡挑幾個、點了立刻生效」,與「選單裡」(b) 同一題,所以是勾選外觀。一般表單的勾選不染色:類別色是分類用的裝飾色,不是狀態色(`../../tokens/categorical-color.ts` 檔頭「categorical 與 semantic 分離」)。

傳法:常駐側欄的 `CalendarEventSourceItem` 內部傳 `color`;選單列(浮層清單、收進「⋯」的子選單)經 MenuItem / CommandItem / DropdownMenuCheckboxItem 的 `checkboxColor`。

| 狀態 | 邊框 | 底色 | 指示器 |
|------|------|------|--------|
| unchecked | 該色相 step-6 | surface | 無 |
| checked / indeterminate | 該色相 step-6 | 該色相 step-6 | 勾號 / 橫槓:類別色實心底的前景(白 / 深分桶,與 Tag 實心款同一張表 `CAT_SOLID_TOKENS`) |
| hover(未勾 / 已勾) | 該色相 semantic hover | surface / 該色相 semantic hover | 同上 |
| readonly × hover | 同該狀態靜止值 | 同該狀態靜止值 | 同上 |
| disabled(任一勾選狀態) | 照上表 disabled 列,**不染色**(M24 state > emphasis) | 同左 | 同左 |

- **值全取自 `../../tokens/categorical-color.ts`,不新增色**:step-6 與它上面的前景 = `CAT_SOLID_TOKENS`、滑過 = `CAT_INTERACT` 的 semantic hover(深色模式方向已算好,同 Tag solid 的滑過)。只有 12 色相,沒有 `neutral`。
- **勾號 / 半選橫槓的顏色照 `categorical-color.ts`「實心底字色原則」**(與 Tag 實心款同一張表):那條原則管 step-6 實心底上的一切前景(字、圖示、勾號、移除 ×),**不另立勾號專用的表、不以 WCAG 1.4.11 的 3:1 為由改色**;原則要改只有 user 主動提(原話與已定案紀錄:`../../tokens/color/color.spec.md`「已定案(禁再問):類別色實心底的前景以綠色為基準」)。機械:`scripts/gates/static/categorical-color-invariants.mjs` I4「勾號接線」格。
- **框與底對白底**(淺色模式):未勾的框線 12 色相都不低於一般勾選框的框線;已勾的底有五個淺色相(yellow / lime / amber / green / orange)對白底不到 3:1,勾了沒有由勾號分辨【AI 推導】。
- 世界級:MUI X Event Calendar 來源樹的勾選框不分狀態都染成來源色 `color: 'var(--event-main)'`(<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/resources-tree/ResourcesTree.tsx>);Google 日曆在左側清單逐本勾選顯示「uncheck the calendar you want to hide」(<https://support.google.com/calendar/answer/37100?hl=en>)、每一本有自己的顏色「Pick the color for your calendar」(<https://support.google.com/calendar/answer/37095?hl=en>)。
- 實作:三個元件內變數(`--checkbox-accent` / `--checkbox-accent-fg` / `--checkbox-accent-hover`)掛在勾選框上,class 只寫一份(靜止 `checkbox-box.tsx` `COLORED_CHECKBOX_CLASS`、滑過與唯讀 `checkbox.tsx`),不為 12 色相各寫一套。命名同 Tag / Avatar / CalendarEvent 的 `color`(類別色相)。

### Indeterminate（半選）

`checked="indeterminate"` = 部分子項被選中:底色同已勾,圖示換成橫槓。例:SelectMenu 的「全選」。

- 由父層算好、明確傳入(`checked` 或 `defaultChecked` 都可以);Checkbox 不會自己進入半選。
- 半選可以互動;不要用停用 + 已勾混搭來表達「部分子項已選」。
- 狀態之間的顏色走 `transition-colors` 150ms;勾與橫槓直接換,沒有動畫。

### Radio

| 狀態 | 邊框 | 底色 | 指示器 |
|------|------|------|--------|
| unchecked | border | surface | 無 |
| checked | primary | surface | primary dot |
| hover unchecked | border-hover | surface | 無 |
| hover checked | primary-hover | surface | primary-hover dot |
| readonly × hover(含指標停在 label 上) | 同該狀態靜止值 | surface | 同該狀態靜止值 |
| disabled unchecked | transparent | bg-disabled | 無 |
| disabled checked | transparent | bg-disabled | fg-disabled dot |

---

## Controlled / Uncontrolled API(M26)

繼承 Radix `CheckboxPrimitive.Root` triplet:`checked` / `defaultChecked` / `onCheckedChange`(Radix forward 不改名)。Form 用 `name` + `value`(native form contract)。3 模式:

- **Uncontrolled**:只傳 `defaultChecked`,適合表單原生送出。
- **Controlled**:傳 `checked` + `onCheckedChange`,適合要即時聯動其他欄位。
- **Read-only**:傳 `readOnly`,不是省略 `onCheckedChange`。長相與行為 → `../SelectionControl/selection-item.spec.md`「唯讀」。

### `mode` prop(Field mode,正交於 size)

`mode?: 'edit' | 'view' | 'readonly' | 'disabled'`(沒寫時跟著 Field,都沒有就是 `'edit'`)。四種的共同規則 → `../Field/field-controls.spec.md`「Mode — 表單三態」;Checkbox 的樣子:
- `edit`:可勾選。
- `view`:只畫值 —— 勾 / 叉 / 橫槓圖示,`text-foreground`,不可互動、沒有外框;DataTable 布林格不編輯時共用。**CheckboxGroup 的選項連名稱一起畫**:排法同唯讀那一列,方框換成圖示,沒勾的也列 —— 欄位標籤是整組的名字,只剩圖示看不出是哪一項【AI 推導】。圖示唯一住所 = `../SelectionControl/boolean-value.tsx`。叉用中性色、不用紅:「否」是值,不是錯誤(MUI X DataGrid [GridRootStyles.ts#L702-L707](https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L702-L707)、React-admin [BooleanField.tsx#L34-L35](https://github.com/marmelab/react-admin/blob/v5.10.0/packages/ra-ui-materialui/src/field/BooleanField.tsx#L34-L35))。
- `readonly`:放在 Field 裡而且沒有自己的標籤 → 灰框 + 勾 / 叉 / 橫槓【AI 推導,BL-269】;單獨用或自帶標籤 → 正常色、鎖互動(`../SelectionControl/selection-item.spec.md`「唯讀」)。
- **部分勾選(`checked="indeterminate"`)在 `view` 與 Field 內的 `readonly` 畫橫槓**,跟可以改時同一個符號,讀屏念「部分勾選」(`boolean-value.mixed`);畫成叉會被讀成「全部沒勾」。依據:三家唯讀時的部分勾選都照畫橫槓 —— [Carbon](https://carbondesignsystem.com/components/checkbox/usage/)「Unselected, selected and indeterminate checkboxes across focus, disabled, read-only, error, and warning states.」;[Spectrum 2](https://github.com/adobe/react-spectrum/blob/881262e6fd6c425207965b4f2d5d30388049db94/packages/@react-spectrum/s2/src/Checkbox.tsx#L247-L249)「renderProps.isIndeterminate && ( <DashIcon」,不看唯讀;[Vuetify](https://github.com/vuetifyjs/vuetify/blob/eeb745cbfe9430a6456e522764e2cb412d89e7ae/packages/vuetify/src/components/VSelectionControl/VSelectionControl.tsx#L108-L112)「props.indeterminate ? props.indeterminateIcon」,同樣不看唯讀。`view` 沿用唯讀那一種符號
- `disabled`:與 `disabled` 參數等效(變灰、不可聚焦)。DataTable 格子沒有停用態。

### 表單驗證接線(useFormValidation v1 邊界)

Checkbox 的值走 `onCheckedChange`,接 `useFormValidation`(`../Field/form-validation.spec.md`)時用 **`setFieldValue` 自接、不經 `getInputProps`**。代價是沒有自動的離開時驗證與邊改邊清錯(該 spec「v1 邊界」):值變更後自己再驗一次,或隨送出全驗。錯誤怎麼呈現 → `../SelectionControl/selection-item.spec.md`「錯誤與載入」。

---

## 群組模式(CheckboxGroup)

**`<CheckboxGroup>`** 只管排版與群組語意,不持有選取狀態(沒有 `value` / `defaultValue` / `onValueChange`):每個 `<Checkbox>` 各管自己的 `checked` / `onCheckedChange`。

### Canonical 鐵律:零外部 gap

**垂直 CheckboxGroup item 之間沒有外部 gap**。間距全由每一項自己的上下內距生成(`../SelectionControl/selection-item.spec.md`「Padding 公式」):單行高 = 欄位高,相鄰兩項之間自然有兩份內距,切換密度時一起縮放。外層再加 `gap-y-*` / `space-y-*` / margin 就變成兩層留白,**禁止**。

### CheckboxGroupContext(隔離 fieldCtx)

Checkbox 靠它知道自己在不在群組裡:
- `insideGroup && insideField` → 保留 label:每個 Checkbox 是群組裡的一個選項。
- `insideField && !insideGroup` → 不畫自己的 label,由 FieldLabel 接管;同時掛「沒有框的值」記號(`fieldFramelessValueProps`),閱讀情境標籤在左時往右內縮到框內字線(`../Field/field.spec.md`「閱讀情境」,唯一住所)。CheckboxGroup 的選項不掛。
- 每個 Checkbox 的 `id` 各自用 `useId` 生成,不共用 `fieldCtx.id`(共用的話點哪一個都只切換第一個)。

### Orientation

| 值 | Layout | 典型場景 |
|---|---|---|
| `vertical`(預設) | `grid max-w-[max(100%,8rem)] grid-cols-[100%]`(無 gap,靠 SelectionItem py;長網址在框裡折行,表單欄位裡也一樣;跟長文字並排時不會被擠到比最長的字還窄) | 篩選條件、偏好設定、權限組 |
| `horizontal` | `flex flex-wrap gap-4` | 短 label 並排(Email / Push / SMS) |

橫排要 `gap-4`:選項的上下內距不會擴散到左右。

本表同時管 `CheckboxGroup` 與 `RadioGroup` 的 `orientation`,字串都由 `../SelectionControl/selection-item.tsx` 的 `selectionGroupLayoutClass` 提供。

### Field 整合

`<CheckboxGroup>` 有 `fieldLayout: 'block'` 屬性(跟 RadioGroup 一致),在 `<Field orientation="horizontal">` 內 control area 自動切 `items-start`;第一行對齊由本元件自帶的上下內距負責,Field 不另加(`../Field/field.spec.md`「如何宣告 block primitive」)。

### 用法範例

```tsx
<Field orientation="horizontal">
  <FieldLabel>通知方式</FieldLabel>
  <CheckboxGroup orientation="horizontal">
    <Checkbox label="Email" />
    <Checkbox label="Push" />
    <Checkbox label="SMS" />
  </CheckboxGroup>
</Field>
```

（垂直 group / defaultChecked 等更多場景 → `checkbox.stories.tsx`）

---

## 禁止事項

- ❌ Radio 單獨使用 —— 必須在 RadioGroup 內
- ❌ 手刻外部 `<label>` 排版 —— 用 `label` 參數
- ❌ 垂直 CheckboxGroup 加 `gap-y-*` / `space-y-*`(「Canonical 鐵律:零外部 gap」)
- ❌ 多選一用 Checkbox、即時套用的開關用 Checkbox、同意條款用 Switch(「該用哪一個」)

---

## 相關

- `../SelectionControl/selection-item.spec.md` — 勾選框 / 單選 / 開關共用的尺寸、標籤、停用、唯讀、錯誤,以及選項列的排版
- `../RadioGroup/radio-group.spec.md` — Radio 的群組容器
- `../Switch/switch.spec.md` — 即時套用的布林開關
- `../Select/select.spec.md` — 單選下拉;Radio vs Select 的分界在那裡
- `../Combobox/combobox.spec.md` — 多選下拉;Checkbox stack vs Combobox 的對照在那裡
- `../Field/field-controls.spec.md` — Field Control 共用規則
- `../Field/form-validation.spec.md` — 表單驗證引擎

## A11y 預設

**ARIA / Pattern**:繼承 Radix `checkbox` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/checkbox#accessibility)。

**Field 內**:說明、錯誤、必填自動接(`../Field/field.spec.md`「驗證與 aria 屬性」;閘 `scripts/gates/static/field-label-binding-invariant.mjs` 保證(六)):

- 單一 Checkbox:`aria-describedby`、`aria-invalid`、`aria-errormessage`、`aria-required`,唯讀灰框同樣接。
- CheckboxGroup:群組帶名稱、說明與 `aria-invalid`;`aria-errormessage` 由每個方框各自帶(`role="group"` 不在它的適用角色)。必填不接:`group` 不支援 `aria-required`,每格各帶會變成「每一項都要勾」。
- 唯讀灰框的半選輸出 `aria-checked="mixed"`。
- `view` 的名稱 = 欄位標籤 + 是 / 否 / 部分勾選,例「已同意條款 是」;自帶 `aria-label` 時照自帶的。CheckboxGroup 的選項 = 選項名稱 + 是 / 否 / 部分勾選,例「電子郵件 是」。

**唯讀**:輸出 `aria-readonly`,Field 內的灰框與單獨用的都一樣。

**Focus**:
- **可以改時**:焦點框 = `styles/base.css` 的全域 `:focus-visible` 外描邊(往外);`checkbox.tsx` 不寫任何焦點 class。握著焦點時被停用,照瀏覽器原生行為失去焦點,本元件不接手。
- **Field 內的唯讀灰框**(`<div role="checkbox" tabIndex={0}>`):跟可編輯欄位同一種 —— 鍵盤聚焦時 1px 透明邊框轉主色,滑鼠點不變(`../Field/field-controls.spec.md`「Focus 行為」readonly 段;長相照 user 2026-09-10 的原話,全文在 `../Field/field-wrapper.tsx` 檔頭)。
- **單獨用的唯讀**:`tabIndex={-1}`,Tab 停不到。

框怎麼畫 → `ds-canonical/references/focus-canonical.md`「框怎麼畫」。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-parts.spec.md`
- `combobox.spec.md`
- `data-table.spec.md`
- `field-control-group.spec.md`
- `menu-item.spec.md`
- `radio-group.spec.md`
- `select.spec.md`
- `selection-item.spec.md`
- `switch.spec.md`
