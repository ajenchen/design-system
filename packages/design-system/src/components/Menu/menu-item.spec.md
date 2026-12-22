---
component: MenuItem
family: 1
variants: {}
sizes:
  sm: {}
  md: {}
  lg: {}
traits:
  - hasInteractiveStates
  - isInternal
benchmark:
  - Radix Menu primitive: github.com/radix-ui/primitives/tree/main/packages/react/menu
  - Ant Design Menu: github.com/ant-design/ant-design/tree/master/components/menu
  - Polaris ActionList: github.com/Shopify/polaris/tree/main/polaris-react/src/components/ActionList
---

# MenuItem 設計原則

## 定位

MenuItem 是所有 menu 類元件的**共用視覺佈局層**——處理 prefix 對齊、尺寸、狀態。SelectMenu、DropdownMenu、ContextMenu 等都消費它。它只負責 layout（padding、gap、prefix alignment、typography），互動行為由各 menu 的 Radix primitive 外層控制。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Family 1: Menu item anatomy」章節的 scanning-mode 規格。

---

## 結構

```
prefix                                      content               suffix
[checkbox?] [icon? | avatar? | content?]  [label + description?]  [tag?]
```

- **Prefix**：checkbox（多選，由父層注入）+ startIcon 或 avatar 或 startContent（三者互斥）
- **Content**：label + 可選 description
- **Suffix**：四個位置見「後綴的位置與對齊」;`switchIndicator`(2026-11-27)= 列尾開關外觀的狀態指示,與 `checkbox` 擇一、值讀 `checked`,純畫面(aria-hidden + inert,停用時整塊 `opacity-disabled` 一次);只由 `DropdownMenuCheckboxItem indicator="switch"` 用,何時用 → `../Checkbox/checkbox.spec.md`「選單裡」

**`startContent`（2026-07-10 加，WM TypeIcon 彩色徽章需求）**：LucideIcon / Avatar 表達不了的自訂 leading 視覺（類型徽章 = 彩底方塊 + glyph、status 組合點等）。**渲染在同一個 prefix 對齊容器內——佔位與排列邏輯跟 startIcon 一模一樣**（gap / 24px 閾值對齊 / shrink 全繼承 `itemPrefixAlignVariants` SSOT，零平行 layout），consumer 唯一責任是節點尺寸對齊 `ICON_SIZE[size]`（sm/md=16px、lg=20px）。與 `endContent` 對稱（同為自訂 ReactNode slot）。disabled 時容器套 `opacity-disabled`（對齊 `tag` / `endContent` 自訂節點同款處理;**與 `avatar` 不變暗的分界**:Avatar 有自己的 self-dim 體系〔`fieldCtx.disabled` 觸發,同一顆 `opacity-disabled` token,avatar.spec.md「Disabled」段〕,MenuItem 非 Field context 故不觸發;startContent 是任意 consumer 節點、無任何 DS context 可自 dim → 容器套 opacity 是唯一可靠機制。放頭像請用 `avatar` prop 非 startContent）。**公開入口**(MenuItem 本身是內部元件):`SelectMenuOption.startContent`(Select / Combobox 的選項資料,`../SelectMenu/select-menu.spec.md`「Option schema 增項紀錄」)、DropdownMenu 四種 item(Item / SubTrigger / CheckboxItem / RadioItem 的 `startContent`)、`CommandItem` 的 `startContent`。類型方塊每種 size 的邊長、圖案大小、圓角、筆畫待 C5 定案。

prefix icon 跟 label 同色（foreground），不是 fg-muted——Prefix icon 是 label 的視覺延伸。詳見 item-anatomy.spec.md 的 Icon 色彩原則。

---

## Prefix 對齊——24px 閾值

所有 prefix 元素（checkbox、icon、avatar）共享同一個對齊容器。容器高度決定對齊行為：

| prefix 最大高度 | 容器高度(原則) | 對齊目標 |
|---|---|---|
| ≤ 24px | 一行 label 高(inline) | 第一行 label 的垂直中心 |
| > 24px | label + gap + 一行 description 的文字塊高(block) | 文字塊的垂直中心 |

**SSOT**:對齊公式(CSS calc 細節)封裝於 `patterns/element-anatomy/item-anatomy.tsx` 的 `itemPrefixAlignVariants`(2026-04-23 重構),spec 不重述公式。MenuItem 消費此 primitive,不自建對齊邏輯;改 gap token(`--item-gap-label-desc-scanning[-lg]`;bare token 已不存在,4 變體見 `layoutSpace.css`)或 font-size token 一處 → MenuItem 自動同步。

**24px 是物理限制**——16px icon 在 24px 圓內仍可辨識(內部 icon 下限 12px),但在更小的容器中 icon 會低於可讀閾值。

**無 description 時 prefix 上限 24px**——沒有文字塊可對齊,強制 inline(例外:同一份選單有「頭像 + 說明」的列時全部用大頭像,見「同一份選單只用一種頭像」)。

多行文字超過參考高度時，外層 `items-start` 讓 prefix Y 不隨文字下移。

---

## startIcon vs avatar vs startContent(怎麼選)

**一句話判準:看內容「是什麼」,不是看喜好** —— 線性圖示 → `startIcon`;人/實體頭像 → `avatar`;其他任何自訂視覺 → `startContent`。每槽綁不同的自動行為,型別即理由:

| | `startIcon` | `avatar` | `startContent` |
|---|---|---|---|
| 型別 | `LucideIcon` | `AvatarData` | `ReactNode` |
| 角色 | **描述**性質（形容詞） | **代表**身份（名詞） | 圖示/頭像表達不了的視覺(類型徽章、狀態組合點、色票 —— `../Select/select.spec.md`「選顏色的選單」;在線狀態點用 `PresenceDot`,外框自帶圖示格大小 —— `../Avatar/avatar.spec.md`「PresenceDot(公開零件)」) |
| 尺寸 | 16/20px（**元件自動控**） | 由 description 決定(**元件自動推導**):沒有說明 → 小頭像;有說明 → 大頭像,而且同一份選單只用一種(下方「avatar 尺寸推導」) | consumer 自理,對齊 `ICON_SIZE[size]` |
| disabled | 自動 `fg-disabled` 換色 | 不變暗（自有 fieldCtx self-dim 體系） | 容器自動 `opacity-disabled` |
| 對齊 | 永遠 inline（≤ 24px） | 無 desc → inline；有 desc → block | inline(同 startIcon 容器) |

**為什麼三槽而不是一個 ReactNode 口**:合成一口(Atlassian `iconBefore: ReactNode` 式,https://cdn.jsdelivr.net/npm/@atlaskit/menu@11.0.5/dist/types/types.d.ts)會失去前兩槽的自動行為 —— 每個 consumer 都得自己記尺寸、自己處理 disabled、自己接 hoverCard = 漂移溫床。世界級同構:MUI List 正是三分 —— [`ListItemIcon`](https://mui.com/material-ui/api/list-item-icon/) 與 [`ListItemAvatar`](https://mui.com/material-ui/api/list-item-avatar/) 是**兩個獨立 wrapper 元件**、任意節點則直接放 —— 我們用 props 表達同一套分工。

### avatar 尺寸推導

尺寸只住 `../../patterns/element-anatomy/item-anatomy.spec.md`「Avatar 尺寸選擇」(小頭像那一列;大頭像照 `readingMode` 查 —— 預設快速找那一列,說明是要讀完的句子時傳 `readingMode="reading"` 查閱讀那一列,字級、行高、上下留白一起換;判準見同檔「兩種閱讀模式」),本檔不另寫數字。DropdownMenu 的 Item / CheckboxItem / RadioItem 與 CommandItem 收同一個 `readingMode` 轉給本元件。

- **同一份選單只用一種頭像**:任一列有頭像 + 說明 → 整份選單每一列的頭像都用大的(子選單是另一份,自己判);沒有說明的那幾列跟著頭像長高(列高 = 欄位高與頭像取大的,同一條上下留白公式),名字對頭像中間。混著用,每一列文字的起點會左右錯開(user 2026-12-10「建議不要混著用吧？？文字左邊起點對不起來不就會變得亂七八糟？」)。DropdownMenu / Command 的內容層內建 `RowAvatarScope`,MenuItem 自己登記,consumer 不用寫;單獨用 MenuItem(沒有這兩個容器)時逐列判斷。

---

## Size

單行高度對齊 field-height token，與 Button、Input 等互動元件等高。

| Size | 高度 | Label | Description | Icon | Checkbox |
|---|---|---|---|---|---|
| sm | `h-field-sm` | `text-body leading-compact` | `text-caption` | 16px | 16px (sm) |
| md | `h-field-md` | `text-body leading-compact` | `text-caption` | 16px | 16px (md) |
| lg | `h-field-lg` | `text-body-lg leading-compact` | `text-body leading-compact` | 20px | 20px (lg) |

所有文字使用 `leading-compact` (1.3)——選單選項是短文字，不需要閱讀行距。

description 降一級：sm/md 的 label 14px → description 12px；lg 的 label 16px → description 14px。

---

## 後綴的位置與對齊(`tag` / `endContent` / 開關)

規則只住 `../../patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」;MenuItem 的參數對到的位置:

| 參數 | 位置 | 對齊 |
|---|---|---|
| `labelEndContent` | 名字後面 | 名字那一行;緊接名字,名字太長時名字先截斷 |
| `tag` | 第一行行尾 | 第一行 |
| `descriptionLineEndContent` | 第二行行尾(要有 `description`) | 說明的第一行 |
| `endContent`、`switchIndicator` | 列尾 | 跟前綴同一條線:一般的列(圖示 / 小頭像 / 沒有說明)= 第一行;大頭像 + 說明 = 頭像那條線 |

狀態、數量、時間這類文字放 `tag`(或第二行行尾),不放 `endContent`:列尾給操作、箭頭、快捷鍵用,不替文字定字級,放錯會跟名字一樣大、一樣黑。例外是打開下一層的列:目前的值跟箭頭一組放列尾(「主題　深色 ›」,`DropdownMenuSubTrigger` `value`)。同一組選項右邊放同一種東西(整組是標籤、整組是快捷鍵,或整組是值加箭頭),不混用;要放不同種就用分隔線分成兩組(user 2026-12-22 看範例後指出「同類型項目的選單一下右邊放tag一下放按鈕，根本沒有規律」)。**有沒有第二行也一樣**:先定好這份選單每一列的骨架(前面放什麼、有沒有第二行、右邊放什麼),再整份照同一種做;行尾的字級跟著有沒有第二行走、badge 的位置跟著同列有沒有別的行尾走,骨架一致就不會忽大忽小、高低不一(user 2026-12-22,逐字,問句:「消費者會評估到底這個選單的骨架該長怎樣？定義好之後就會一律套用類似的邏輯吧？」)。

- 大頭像 + 說明的列同時有 `tag` 與 `endContent` / 開關時,後者排在第一行行尾、`tag` 的右邊,這一列不放列尾(同上規格「這樣東西放哪」第 1 題),不會出現兩種高度。`endContent` 只裝一顆滑過才出現的 `<ItemSuffix hoverReveal>` 除外(下一條的成組切換)。
- 名字後面、第二行行尾(0.1.0-beta.168,BL-370):同名轉給 `ItemContent`。有第二行行尾的列,`tag`(與照第 1 題排在它右邊的操作)也由 `ItemContent` 排,兩個行尾右緣對成一直線;大頭像 + 說明的列這時不放列尾,`endContent` / 開關排在第一行行尾最右邊(不論有沒有 `tag`)。名字設成可換行(`labelMaxLines="none"`)的列不放名字後面,改放 `tag`。停用的列這兩個位置跟後綴同一套(見「狀態」disabled)。「滑過時用列尾取代行尾」的成組切換(0.1.0-beta.168):有 `tag` 或第二行行尾、`endContent` 只裝一顆 `<ItemSuffix hoverReveal>` 時(不論前綴),`tag` 進內容欄的行尾、那一顆直接當列尾,收起時不佔位;大頭像 + 說明的列它跟頭像那條線、出現時行尾藏起、收起時回來,小前綴的列並存;不另傳參數(同上規格「怎麼寫」)。
- `tag` 的純文字(字串 / 數字)弱化色、字級同這一列的說明(快速找 12、閱讀 14、大尺寸 14),沒有說明的列跟名字一樣大;傳入元素時字級照同一級往下繼承,元素自帶字級 / 顏色時照它自己,圖示不改顏色(直接傳的圖示照名字的顏色);沒寫顏色的元素跟著弱化色;停用的列照停用字色。子選單觸發項的目前的值(`DropdownMenuSubTrigger` `value`)在列尾,照舊跟名字一樣大。規則住 `../../patterns/element-anatomy/row-suffix.spec.md`「怎麼寫」的行尾字級那一條(0.1.0-beta.168 BL-754)。
- 後綴放的東西 ≤ 24px 高(Tag、箭頭、Badge、計數、快捷鍵、開關)。比 24 高的東西(縮圖、疊起來的 badge、多行字)沒有位置可放:不要塞進 `endContent`;那種列多半是頁面上的列,以 slot 零件組(item-anatomy.spec.md 判斷流程「頁面上、overlay body 內」那一支)。
- 2026-12-09 前本段標題是「Suffix 對齊(實作限制)」,寫「後綴寫死一行高、對第一行」;大頭像 + 說明、右邊只有 `endContent` / 開關的列,列尾由第一行改跟頭像(DS 內沒有這種列的範例,畫面不變);同一列還有 `tag` 的照舊在第一行。

---

## Clamp 政策(Label / Description 行數)

| Prop | 預設 | 理由 |
|---|---|---|
| `labelMaxLines` | `1` | 選項是供快速掃視的短文字，必須在一行內辨識完 |
| `descMaxLines` | `1` | 與 label 對稱，維持掃視節奏；description 是補充說明，不是閱讀內容 |

**為什麼 description 也預設 1 行?**

Menu 的設計目的是「**快速掃視多個選項挑一個**」。垂直空間是寶貴的——選單通常要塞 5–20 個選項。如果 description 沒有 clamp,一個過長的 description 會把 item 撐高,破壞 row rhythm,使用者眼睛要重新校準。

整個選單應該只有「**兩種 row 高度**」:
- 無 description → `field-height`(單行 label;跟著大頭像時 = 欄位高與頭像取大的)
- 有 description → `field-height` + 2px + 一行 desc 高度

不能讓 row 高度變成「label 1 行 + desc 1~N 行」這種不可預測的範圍。

**Per-instance override**:consumer 若有合理理由(例如 settings 選單想顯示 2 行說明),可以顯式 `<MenuItem descMaxLines={2} ...>` 覆寫。要顯示完整不截,傳 `descMaxLines="none"`(不能傳 `undefined`,React props 的 destructure default 在 undefined 時會接管,fallback 到預設 `1`)。

---

## 狀態

| 狀態 | 背景 | 文字 | 觸發方式 |
|---|---|---|---|
| default | transparent | foreground | — |
| hover | `--neutral-hover` | foreground | 滑鼠 hover —— 只有點了會有反應的列(自己是選項、有 `onClick`,或巢在 DropdownMenu / cmdk 裡由外層畫);靜態預覽(`role="presentation"`、沒有 `onClick`)不變色、不出手指游標(稽核 M040;同 `../FileItem/file-item.spec.md`「滑過」) |
| selected（單選） | `--neutral-selected` | foreground | bg 高亮（不用 ✓ 勾號，避免影響 prefix 對齊） |
| **selected × hover（疊加）** | `--neutral-selected`（**selected 勝,釘住不變**） | foreground | owner = `item-anatomy.spec.md`「選中 × 互動疊加」格(2026-08-11 全家族統一)。2026-07-04 Q2:bg 是唯一選中指示器,hover 不得洗掉;code = selected 時關 hover bg(menu-item.tsx)。對齊 Ant Menu `:not(-item-selected)`(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/menu/style/theme.ts#L100-L104)/ VS Code list `:hover:not(.selected)`(https://github.com/microsoft/vscode/blob/37a810122e886264b40e69a0c505b5a92e6f3a18/src/vs/base/browser/ui/list/listWidget.ts#L988-L989)|
| **鍵盤焦點／游標（未選中）** | transparent（**不上底色**）+ **畫框**（`focus-ring-inset`,2px 內描邊） | foreground | owner = `ds-canonical/references/focus-canonical.md` 規則二。**user 2026-09-09**「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11)。hover × 游標:本節點拿真焦點時底色 + 框都在;巢在 CommandItem／DropdownMenu 裡時依反白來歷二擇一(滑鼠搬的 = 底色、鍵盤搬的 = 框)—— owner = focus-canonical 規則一「兩類元件」,本格不重述([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/menu/style/theme.ts#L100-L104)、[來源](https://github.com/microsoft/vscode/blob/37a810122e886264b40e69a0c505b5a92e6f3a18/src/vs/base/browser/ui/list/listWidget.ts#L988-L989)) |
| **selected × 鍵盤焦點（疊加）** | `--neutral-selected` + **畫框**（框疊在選中底色上,`focus-ring-inset` 2px 內描邊） | foreground | 同上 owner。**2026-09-07 user 在 A5 選了畫框**(原話「A5畫框」):底色已被選中佔走,再深一階等於把兩個意義塞進同一個通道;原 `--neutral-selected-focus` 已退役 |
| selected（多選） | transparent | foreground | checkbox 勾選 |
| disabled | transparent | `--fg-disabled` | disabled prop |

### 選中指示器

| 模式 | 選中指示器 |
|---|---|
| 單選 | `bg-neutral-selected` 背景高亮 |
| 多選 | Checkbox 勾選 |

單選和 DropdownMenu RadioItem 統一用 `bg-neutral-selected`。不用 ✓ 勾號——勾號在 prefix 會影響群組內對齊。

多選的勾選框**同時是顏色圖例**時(浮層裡的行事曆來源清單:勾 = 顯示這個來源的事件)傳 `checkboxColor`(12 色相之一,0.1.0-beta.158),原樣交給 Checkbox 的類別色 `color`,長相與對比規則住 `../Checkbox/checkbox.spec.md`「類別色」;一般多選不染色。CommandItem 與 DropdownMenuCheckboxItem(勾選外觀;收進工具列「⋯」的子選單,2026-12-05)原樣轉傳。用法 `../Calendar/calendar-parts.spec.md`「來源」。

disabled 時：文字（label / description）與 `startIcon` 套 `fg-disabled`；`checkbox` 套用自身 `disabled` 樣式（非 `fg-disabled`）；`tag` / `endContent` 等行尾、列尾裡的文字與圖示一樣換 `fg-disabled`(跟名字同一個灰),自帶顏色的元件(標籤、徽章、開關)與 `startContent` 沒有字色可換,整塊套 `opacity-disabled`;每一段只變淡一次,不又換色又降透明（自訂節點自帶配色、不能硬換字色,降透明是唯一通用機制;MUI 佐證:disabled MenuItem 整列 root 直接套 `opacity: disabledOpacity` 連 avatar 都 dim(https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/MenuItem/MenuItem.js#L118-L120) — 我們比它細粒度）；`avatar` 在 MenuItem 內不變暗（Avatar 僅在 disabled Field wrapper context 內自 dim，MenuItem 非 Field wrapper）。

### 浮層關閉行為

| 模式 | 選了之後 | 原因 |
|---|---|---|
| 單選(SelectMenu / Select) | **關閉浮層** | 選完就結束 |
| 多選 | **不關閉** | 需要繼續勾選 |
| DropdownMenu CheckboxItem / RadioItem | **不關閉** | 即時生效的設定,可接著改 |
| DropdownMenu 一般 Item | **關閉** | 執行動作後結束 |

---

## Group

群組由 `MenuGroup` 包裹,`py-2`(8px)上下內距。群組緊鄰群組無額外 margin——相鄰群組由 `[&+&]:border-t border-divider` 自動分隔(上下 py-2 合計 16px 視覺間距;Pattern A,SSOT 見 `item-anatomy.spec.md`「Group auto-separation」)。

### Group Header

`header` prop 讓 item 變為群組標題：
- `font-medium` (500)
- `text-fg-muted` (neutral-7);DropdownMenu / ContextMenu 的 `DropdownMenuLabel` 用 `fg-secondary`(`../DropdownMenu/dropdown-menu.spec.md`「A11y 預設」)
- 不可選、不可 hover
- 尺寸與一般 item 相同

### Message row(訊息列,2026-09-08 AI 建議、user 採納:原話(逐字)「沒有結果的高度可以跟只有一列選項的時候一樣，我沒意見」「那就照empty 的文字」,登記簿 UD-H11 / UD-H12)

`message` prop(`menu-item.tsx` 的 `message` 分支)讓 item 變為選單裡「不是選項」的提示列——沒有結果 / 沒有選項 / 載入中:
- **用途**:搜尋無結果、打開就沒選項、清單為空時的載入中。owner:`../SelectMenu/select-menu.spec.md`「Empty state」「Loading」
- **樣式,與 header 的差異**:同樣 `text-fg-muted`、非互動(`role="presentation"` + `pointer-events-none`)、與一般 item **完全相同的列幾何**(`ROW_PADDING_BY_SIZE`,列高 = `--field-height-{size}`);差別是**一般字重**(medium 是群組標題的辨識訊號)、內容**水平置中**(`items-center justify-center`)、可帶**前綴槽**(`startContent` / `startIcon`,節點尺寸 `ICON_SIZE[size]`,例如載入列的 `CircularProgress`)
- **必住 `MenuGroup`**:訊息列不自帶邊界留白,由群組的 `py-2` 提供(`item-anatomy.spec.md`「Group auto-separation」)——md 一列訊息 = 8 + 32 + 8 = 48px,與 1 筆選項等高;沒有任何最小高度
- **非互動**:不可選、不可 hover、不進 cmdk / Radix 導覽;SR 播報由外層 live region 或載入列自帶的 `role="status"` 負責(`../Command/command.spec.md`「邊界案例」Loading / Empty)
- **消費者**:`CommandEmpty`(字串 children 自動包成訊息列)/ `CommandLoading`(前綴轉圈 + label,`role="status"`),`../Command/command.tsx#CommandEmpty`、`../Command/command.tsx#CommandLoading`;SelectMenu / Select / Combobox / PeoplePicker / AgentPanel 歷史清單 / CommandDialog 經 Command 消費
- **禁**:不放裝飾圖示(前綴槽只放狀態指示,如轉圈)、不用 `Empty` 元件(Empty 是頁面 / 區塊層級空狀態)、不手刻 `items-center justify-center` / 最小高度(hook `check_pattern_invariants.sh` C.7)

---

## Footer（列式）

`MenuFooter` 提供固定底部區域（`border-t` + `py-2`，**左右內距 0**）。

**它屬於「列式 footer」**——判準與配方的 owner 在 `../../patterns/overlay-surface/overlay-surface.spec.md`
「底部區域:按鈕列 vs 列式」：底部內容**需要鋪滿容器兩側**（整條可點、整條有滑過底色）時用它，左右 gutter 由列自己帶
（`--item-px`）；底部放的是**按鈕**時改用 `SurfaceFooter`,而且那顆 `SurfaceFooter` 要覆寫成同一行 `px-[var(--item-px,var(--field-px))]` —— 選單沒有 header,footer 的左緣要對齊的是列(判準 owner:`../../patterns/overlay-surface/overlay-surface.spec.md`「要對齊誰」)。同配方的另一個住所是 `components/Sidebar/sidebar.tsx`
的 `SidebarFooter`（放帳號入口那一列），兩者都正確，要改配方兩邊要一起改。

**2026-09-17 起不再用於「全選」**：SelectMenu 的多選全選已依 user 選 A 案(原話(逐字)「選A,然後不用計數，因為field control 內可以一目了然數目」,登記簿 UD-H15)改成 `SurfaceFooter` + 兩態按鈕
（底部放的是按鈕不是列），見 `../SelectMenu/select-menu.spec.md`。

典型用途：需要永遠置底、且**整條要鋪滿**的常駐列（Sidebar 帳號入口是同配方的代表）。

---

## 禁止事項

- ❌ `startIcon` / `avatar` / `startContent` 三者不可同時使用（同一 prefix 位置）
- ❌ 無 `description` 時不可使用 > 24px 的 avatar(例外見「同一份選單只用一種頭像」)
- ❌ disabled item 不可有 hover 效果
- ❌ disabled item 內的子元件不可保持 enabled 外觀——文字 / `startIcon` 套 `fg-disabled`、`checkbox` 用自身 `disabled` 樣式、行尾、列尾的文字與圖示套 `fg-disabled`、自帶顏色的元件與 `startContent` 套 `opacity-disabled`（`avatar` 在 MenuItem 內維持原樣，因 Avatar 僅在 disabled Field wrapper context 內自 dim）
- ❌ header / message item 不可被選中
- ❌ 不在 item 內放獨立互動元素（如 Button）——item 本身就是互動單位

---

## 何時用 / 何時不用

**MenuItem 是 internal primitive**——不進 root barrel front-door、不裸用；一般透過 `SelectMenu` / `DropdownMenu` 等外層 menu 元件消費；consumer 自建 nav row 等場景可經 per-component subpath 包裝並自行確認後使用（`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」SSOT，internal ≠ 禁用）。

| 場景 | 正確做法 |
|------|---------|
| 建立操作選單（複製 / 刪除 / 分享）| 用 `DropdownMenu` + `DropdownMenuItem`（內部消費 MenuItem）|
| 建立選值下拉（選項 + 搜尋）| 用 `SelectMenu`（內部消費 MenuItem）|
| 建立右鍵選單 | 用 `ContextMenu` + `ContextMenuTrigger` + `ContextMenuContent`,項目用 `DropdownMenuItem` 等零件(`../ContextMenu/context-menu.spec.md`;0.1.0-beta.158 起,BL-077) |
| 把 `<MenuItem>` 當選單項、卻不放在 `DropdownMenu` / `SelectMenu` 等選單外層裡 | ❌ **禁止**——會失去 menu 外層的 Radix 無障礙 / 鍵盤 / 焦點管理。產品自己的**可點列**(導覽列、面板裡的檢視列 —— 不是選單項)不在此限:照本段開頭與 `ui-development.md`「Root barrel front-door 排除」,經子路徑包成自己的元件後可用,語意照該列實際角色(例:`../Tabs/tabs.stories.tsx` 展示「專案檢視分頁」⌄ 面板的檢視列;消費端檢查 `check_consumer_app_invariants.sh` 對手刻可點列本來就要求包 `<MenuItem>`)。另一個例外:本元件與 Avatar / Separator / item-anatomy 的**自身 stories** 靜態視覺預覽;該預覽**不得**假裝成選單——容器用 `role="group"`、每個 MenuItem 傳 `role="presentation"`(不掛 `role="listbox"`:那個容器沒有選取狀態、沒有方向鍵、沒有焦點管理,只為消 axe `aria-required-parent` 而掛 = 對輔助科技的空頭承諾,SSOT `ds-canonical/references/keyboard-model-canonical.md`「鐵律」)。產品把它當選單項用時沒有豁免 |

### 消費者

- `../SelectMenu/select-menu.tsx` — 下拉選單浮層
- `../DropdownMenu/dropdown-menu.tsx` — 操作選單
- `../Command/command.tsx` — CommandItem / CommandGroup 標題(`header`)/ CommandEmpty 與 CommandLoading 訊息列(`message`);指令面板 = `CommandDialog`
- `../ContextMenu/context-menu.tsx` — 右鍵選單(經 DropdownMenu 的項目零件)

### 近親分界

| | MenuItem(Family 1) | SelectionItem | List item(Family 2) |
|---|---|---|---|
| 場景 | 浮層選單 row,掃視挑一個 | form 內 Checkbox / Radio 的 label 佈局 | 內容列表 row,閱讀 |
| Clamp 預設 | label / desc 各 1 行 | `'none'` 完整閱讀(SSOT 對照表見 `../Checkbox/checkbox.spec.md`「為什麼不像 MenuItem 強制截斷?」) | 依元件(如 FileItem) |
| SSOT | `item-anatomy.spec.md`「Family 1: Menu item anatomy」 | `../SelectionControl/selection-item.spec.md` | `item-anatomy.spec.md`「List item layout」 |

### 常見誤解

- 把 `<MenuItem>` 當選單項、卻不放在選單外層裡 → ❌(失去外層選單的無障礙 / 鍵盤 / 焦點管理);產品自己的可點列經子路徑包成自己的元件後可用(見「何時用 / 何時不用」表那一列,BL-079)
- 單選選中要加 ✓ 勾號 → ❌,DS 用 `bg-neutral-selected` 高亮(勾號影響 prefix 對齊,見「選中指示器」)
- suffix 可塞大塊內容 → ❌,後綴只放 ≤24px 高的東西(見「後綴的位置與對齊」)

---

## 為何無獨立 StateBehavior story

MenuItem 的狀態色(default / hover / selected / disabled)是**結構性的**——透過 variant(single / multi)× state 的二維矩陣呈現比時序互動更清楚。已在 `ColorMatrix` 用 TOKEN_MAP 完整矩陣覆蓋(單選 single / 多選 multi 各自的 4 state × bg / text / icon / desc token 對照)。

獨立 StateBehavior story 會複製 ColorMatrix 內容——MenuItem 的 state 本身就是色彩表達,無額外「時序 / 動畫」可獨立呈現(不像 Accordion 有 expand/collapse 行為)。Inspector 已互動式展示 selected / disabled 單一 variant 的切換。

對應 anatomy story:保留 `Overview` + `Inspector` + `ColorMatrix`(含完整狀態色矩陣)+ `SizeMatrix` + `Accessibility`。

---

## 邊界案例

- **Disabled**:`disabled` prop 由 MenuItem primitive own;視覺 `text-fg-disabled`(neutral-6,M24 state>emphasis)、無 hover bg、`aria-disabled="true"`(巢狀 `role="presentation"` 用法時抑制、由外層 primitive 宣告,見「A11y 預設」)、Enter / click 不觸發 onSelect、鍵盤導覽自動 skip(由 consumer SelectMenu / DropdownMenu / cmdk 處理)。已在「狀態」段 codify。**例外**:DropdownMenu / Command / SelectMenu 帶 `disabledReason` 的停用項鍵盤停得到、滑過出原因 Tooltip(`../DropdownMenu/dropdown-menu.spec.md`「停用項的原因」,BL-003)。
- **Loading**:MenuItem 為單一 row primitive 非 async surface,本身不擁有 loading prop。Async option list 的 loading 由 consumer(SelectMenu / Combobox)在清單裡改畫載入訊息列(DropdownMenu 沒有訊息列,照 `../DropdownMenu/dropdown-menu.spec.md`「邊界案例」;`message`;`CommandLoading`,見上方「Message row」與 `../SelectMenu/select-menu.spec.md`「Loading」)。
- **Empty(label-only / icon-only)**:label 為必傳;若無 prefix icon / avatar / checkbox,layout 自動收斂為 `[label] [suffix?]`;若無 suffix(`tag` / `endContent` 等),收斂為純 `[label]`。
- **極長 label / description**:預設各 clamp 1 行 truncate(見「Clamp 政策」),row 高度恆為兩種之一不被撐高。
- **Dark mode**:走 semantic token 自動 adapt。
- **Density**:`size`(sm / md / lg)由外層選單傳(預設 md);列高跟著 `--field-height-*` 隨密度變,MenuItem 自己不存密度。

---

## 相關

- `../../patterns/element-anatomy/item-anatomy.spec.md` — MenuItem 的 row primitive 繼承規則（prefix / label / suffix 對齊）
- `../Avatar/avatar.spec.md` — Prefix 的 Avatar 尺寸
- `../Checkbox/checkbox.spec.md` — CheckboxItem 的視覺規則（DropdownMenu 使用）
- `../SelectMenu/select-menu.spec.md` — 主要消費者之一
- `../DropdownMenu/dropdown-menu.spec.md` — 另一個主要消費者
- 本檔修訂沿革(鍵盤游標改畫框前的底色寫法與撤回、selected × 鍵盤焦點的 2026-08-11 舊勘誤、右鍵選單與 `<MenuItem>` 直用兩列的舊寫法、預覽容器 `listbox` 訂正、公開入口)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## A11y 預設

**ARIA / Pattern**:對齊 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 對應 pattern。直接使用時 MenuItem 預設渲染 `role="option"` + `aria-selected` / `aria-disabled`;consumer 把 MenuItem 巢狀在 Radix / cmdk 互動節點內時傳 `role="presentation"`,MenuItem 同步抑制 `aria-selected` / `aria-disabled`(presentation 節點不得掛 ARIA state;ARIA 單一 owner = 外層 primitive),僅保留 `data-selected` / `data-disabled` 供樣式。

**Keyboard 行為**(由外層選單元件提供,MenuItem 本身不實作任何 key handler,只渲染 row 視覺):

- Tab — focus container
- ↑/↓ — 導覽 items
- Enter — activate
- Esc — 關閉(若在 menu context)

以上鍵盤導覽由外層選單元件(SelectMenu 走 cmdk / DropdownMenu 走 Radix)own;MenuItem 為 internal layout primitive,不重複實作鍵盤行為。

**Focus**:鍵盤游標一律**畫框**、不上底色(owner = `ds-canonical/references/focus-canonical.md` 規則二,user 2026-09-09 拍板〔UD-D11〕,原話見本檔「狀態」表「鍵盤焦點／游標」列):cva base 為 `focus-visible:focus-ring-inset`(列撐滿容器 → 內描邊),只有 consumer 給本節點真焦點時才會 match;巢在 CommandItem / DropdownMenu 裡時,游標由外層依反白來歷(`hooks/use-input-modality.ts` `useCursorMover`;滑鼠搬的 = 底色、鍵盤搬的 = 框,owner = focus-canonical 規則一「兩類元件」)畫在游標列上。focus management 由外層元件 own。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `context-menu.spec.md`
- `data-table.spec.md`
- `dropdown-menu.spec.md`
- `item-anatomy.spec.md`
- `select-menu.spec.md`
- `selection-item.spec.md`
- `sidebar.spec.md`
- `sortable-list.spec.md`
