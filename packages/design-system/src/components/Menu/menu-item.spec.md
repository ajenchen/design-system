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

MenuItem 是所有選單類元件共用的**一列的長相**:前綴對齊、字級、間距、狀態。SelectMenu、DropdownMenu、ContextMenu、Command 都消費它。按鍵、焦點、開關由外層選單(DropdownMenu / ContextMenu 走 Radix,SelectMenu / Command 走 cmdk)管,本元件不管。

面板多寬多高、搜尋、空與載入、鍵盤、手機 → `../SelectMenu/select-menu.spec.md`「做新的選單類元件,照這張表找答案」。外部對照連結與逐次沿革 → `governance/archive/2026-12-23-spec-moved/menu-item.md`。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Family 1: Menu item anatomy」章節的 scanning-mode 規格。

## 結構

```
前綴                                              內容                                          後綴
[checkbox?] [startIcon? | avatar? | startContent?]  [label  labelEndContent?          tag?]       [endContent? | switchIndicator?]
                                                  [description?  descriptionLineEndContent?]
```

- **Prefix**：checkbox（多選，由父層注入）+ startIcon 或 avatar 或 startContent（三者互斥）
- **Content**：label + 可選 description
- **Suffix**：四個位置見「後綴的位置與對齊」;`switchIndicator`(2026-11-27)= 列尾開關外觀的狀態指示,與 `checkbox` 擇一,交 `Switch/switch-track.tsx` 的 `SwitchIndicatorTrack`(開或關由它帶),純畫面(aria-hidden + inert,停用時整塊 `opacity-disabled` 一次);只由 `DropdownMenuCheckboxItem indicator="switch"` 用,何時用 → `../Checkbox/checkbox.spec.md`「選單裡」

**`startContent`**:`startIcon` / `avatar` 表達不了的自訂前綴(類型徽章 = 彩底方塊 + 圖案、狀態組合點等)。住在同一個前綴對齊容器裡,佔位與排列邏輯跟 startIcon 一模一樣(間距、24px 對齊);使用端只負責把節點做成 `ICON_SIZE[size]`(sm / md = 16px、lg = 20px)。放頭像用 `avatar`。

- 停用時容器套 `opacity-disabled`。**與 `avatar` 不變暗的分界**:Avatar 有自己變暗的一套,只在停用的 Field 裡觸發(avatar.spec.md「Disabled」段),選單不是 Field 所以不觸發;`startContent` 是任意節點,沒有東西會替它變暗。
- **公開入口**(MenuItem 本身是內部元件):`SelectMenuOption.startContent`(Select / Combobox 的選項資料,`../SelectMenu/select-menu.spec.md`「Option schema 增項紀錄」)、DropdownMenu 四種 item(Item / SubTrigger / CheckboxItem / RadioItem)、`CommandItem`。
- 類型方塊每種 size 的邊長、圖案大小、圓角、筆畫待 C5 定案。

prefix icon 跟 label 同色（foreground），不是 fg-muted：它是 label 的視覺延伸（item-anatomy.spec.md 的 Icon 色彩原則）。

## Prefix 對齊——24px 閾值

所有 prefix 元素（checkbox、icon、avatar）共享同一個對齊容器。容器高度決定對齊行為：

| prefix 最大高度 | 容器高度(原則) | 對齊目標 |
|---|---|---|
| ≤ 24px | 一行 label 高(inline) | 第一行 label 的垂直中心 |
| > 24px | label + gap + 一行 description 的文字塊高(block) | 文字塊的垂直中心 |

公式與判準的唯一住處 = `../../patterns/element-anatomy/item-anatomy.spec.md`「24px 閾值對齊規則」,由 `item-anatomy.tsx` `itemPrefixAlignVariants` 封裝,本元件只消費、不自建對齊。

- **無 description 時 prefix 上限 24px**:沒有文字塊可對齊,強制 inline(例外:同一份選單有「頭像 + 說明」的列時全部用大頭像,見「同一份選單只用一種頭像」)。
- 多行文字超過參考高度時,前綴不跟著下移(外層 `items-start`)。
- 24px 圓裡的圖示是 16px;再小的容器,裡面的圖示會低於可讀的下限 12px。

## startIcon vs avatar vs startContent(怎麼選)

**一句話判準:看內容「是什麼」,不是看喜好** —— 線性圖示 → `startIcon`;人/實體頭像 → `avatar`;其他任何自訂視覺 → `startContent`。每槽綁不同的自動行為,型別即理由:

| | `startIcon` | `avatar` | `startContent` |
|---|---|---|---|
| 型別 | `LucideIcon` | `AvatarData` | `ReactNode` |
| 角色 | **描述**性質（形容詞） | **代表**身份（名詞） | 圖示/頭像表達不了的視覺(類型徽章、狀態組合點、色票 —— `../Select/select.spec.md`「選顏色的選單」;在線狀態點用 `PresenceDot`,外框自帶圖示格大小 —— `../Avatar/avatar.spec.md`「PresenceDot(公開零件)」) |
| 尺寸 | 16/20px（**元件自動控**） | 由 description 決定(**元件自動推導**):沒有說明 → 小頭像;有說明 → 大頭像,而且同一份選單只用一種(下方「avatar 尺寸推導」) | consumer 自理,對齊 `ICON_SIZE[size]` |
| disabled | 自動 `fg-disabled` 換色 | 不變暗（自有 fieldCtx self-dim 體系） | 容器自動 `opacity-disabled` |
| 對齊 | 永遠 inline（≤ 24px） | 無 desc → inline；有 desc → block | inline(同 startIcon 容器) |

**為什麼三槽而不是一個 ReactNode 口**:合成一口會失去前兩槽的自動行為,每個 consumer 都得自己記尺寸、處理 disabled、接 hoverCard。MUI List 同樣把圖示與頭像分成兩個元件([`ListItemIcon`](https://mui.com/material-ui/api/list-item-icon/)、[`ListItemAvatar`](https://mui.com/material-ui/api/list-item-avatar/))。

### avatar 尺寸推導

尺寸只住 `../../patterns/element-anatomy/item-anatomy.spec.md`「Avatar 尺寸選擇」(小頭像那一列;大頭像照 `readingMode` 查 —— 預設快速找那一列,說明是要讀完的句子時傳 `readingMode="reading"` 查閱讀那一列,字級、行高、上下留白一起換;判準見同檔「兩種閱讀模式」),本檔不另寫數字。DropdownMenu 的 Item / CheckboxItem / RadioItem 與 CommandItem 收同一個 `readingMode` 轉給本元件。

- **同一份選單只用一種頭像**:任一列有頭像 + 說明 → 整份選單每一列的頭像都用大的(子選單是另一份,自己判);沒有說明的那幾列跟著頭像長高(列高 = 欄位高與頭像取大的,同一條上下留白公式),名字對頭像中間。混著用,每一列文字的起點會左右錯開(user 2026-12-10「建議不要混著用吧？？文字左邊起點對不起來不就會變得亂七八糟？」)。DropdownMenu / Command 的內容層內建 `RowAvatarScope`,MenuItem 自己登記,consumer 不用寫;單獨用 MenuItem(沒有這兩個容器)時逐列判斷。

## Size

單行高度對齊 field-height token，與 Button、Input 等互動元件等高。

| Size | 高度 | Label | Description | Icon | Checkbox |
|---|---|---|---|---|---|
| sm | `h-field-sm` | `text-body leading-compact` | `text-caption` | 16px | 16px (sm) |
| md | `h-field-md` | `text-body leading-compact` | `text-caption` | 16px | 16px (md) |
| lg | `h-field-lg` | `text-body-lg leading-compact` | `text-body leading-compact` | 20px | 20px (lg) |

上表是預設的快速找;傳 `readingMode="reading"` 時換成閱讀的字級、行高、上下留白(見「avatar 尺寸推導」)。

快速找一律 `leading-compact`(1.3):選項是短文字,不需要閱讀行距。說明比名字降一級(14 → 12px;lg 16 → 14px)。

## 後綴的位置與對齊(`tag` / `endContent` / 開關)

規則只住 `../../patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」;MenuItem 的參數對到的位置(2026-12-09 前本段叫「Suffix 對齊(實作限制)」):

| 參數 | 位置 | 對齊 |
|---|---|---|
| `labelEndContent` | 名字後面 | 名字那一行;緊接名字,名字太長時名字先截斷 |
| `tag` | 第一行行尾 | 第一行 |
| `descriptionLineEndContent` | 第二行行尾(要有 `description`) | 說明的第一行 |
| `endContent`、`switchIndicator` | 列尾 | 跟前綴同一條線:一般的列(圖示 / 小頭像 / 沒有說明)= 第一行;大頭像 + 說明 = 頭像那條線 |

- **狀態、數量、時間這類文字放 `tag`(或第二行行尾),不放 `endContent`**:列尾給操作、箭頭、快捷鍵用,不替文字定字級,放錯會跟名字一樣大、一樣黑。用 Badge 畫的未讀數不是文字,位置照 `../../patterns/element-anatomy/row-suffix.spec.md`「這樣東西放哪」第 3 題。例外是打開下一層的列:目前的值跟箭頭一組放列尾(「主題　深色 ›」,`DropdownMenuSubTrigger` `value`)。
- 同一組選項右邊放同一種東西(整組是標籤、整組是快捷鍵,或整組是值加箭頭),不混用;要放不同種就用分隔線分成兩組(user 2026-12-22 看範例後指出「同類型項目的選單一下右邊放tag一下放按鈕，根本沒有規律」)。
- **有沒有第二行也一樣**:先定好這份選單每一列的骨架(前面放什麼、有沒有第二行、右邊放什麼),再整份照同一種做;行尾的字級跟著有沒有第二行走、badge 的位置跟著同列有沒有別的行尾走,骨架一致就不會忽大忽小、高低不一(user 2026-12-22,逐字,問句:「消費者會評估到底這個選單的骨架該長怎樣？定義好之後就會一律套用類似的邏輯吧？」)。
- 大頭像 + 說明的列同時有 `tag` 與 `endContent` / 開關時,後者排在第一行行尾、`tag` 的右邊,這一列不放列尾(同上規格「這樣東西放哪」第 1 題),不會出現兩種高度。`endContent` 只裝一顆滑過才出現的 `<ItemSuffix hoverReveal>` 除外(下一條的成組切換)。
- 名字後面、第二行行尾(0.1.0-beta.168,BL-370):同名轉給 `ItemContent`。有第二行行尾的列,`tag`(與照第 1 題排在它右邊的操作)也由 `ItemContent` 排,兩個行尾右緣對成一直線;大頭像 + 說明的列這時不放列尾,`endContent` / 開關排在第一行行尾最右邊(不論有沒有 `tag`)。名字設成可換行(`labelMaxLines="none"`)的列不放名字後面,改放 `tag`。停用的列這兩個位置跟後綴同一套(見「狀態」disabled)。「滑過時用列尾取代行尾」的成組切換(0.1.0-beta.168):有 `tag` 或第二行行尾、`endContent` 只裝一顆 `<ItemSuffix hoverReveal>` 時(不論前綴),`tag` 進內容欄的行尾、那一顆直接當列尾,收起時不佔位;大頭像 + 說明的列它跟頭像那條線、出現時行尾藏起、收起時回來,小前綴的列並存;不另傳參數(同上規格「怎麼寫」)。
- `tag` 的純文字(字串 / 數字)弱化色、字級同這一列的說明(快速找 12、閱讀 14、大尺寸 14),沒有說明的列跟名字一樣大;傳入元素時字級照同一級往下繼承,元素自帶字級 / 顏色時照它自己,圖示不改顏色(直接傳的圖示照名字的顏色);沒寫顏色的元素跟著弱化色;停用的列照停用字色。子選單觸發項的目前的值(`DropdownMenuSubTrigger` `value`)在列尾,照舊跟名字一樣大。規則住 `../../patterns/element-anatomy/row-suffix.spec.md`「怎麼寫」的行尾字級那一條(0.1.0-beta.168 BL-754)。
- 後綴放 ≤ 24px 高的東西(Tag、箭頭、Badge、計數、快捷鍵、開關)。`endContent` 裡有 > 24px 的控制(欄位高的下拉、28 的角色鈕)時,有說明的列對兩行中間、沒有說明的列對第一行(同上規格「列尾對哪裡」)。縮圖、疊起來的 badge、多行字不塞進 `endContent`:那種列多半是頁面上的列,以 slot 零件組(item-anatomy.spec.md 判斷流程「頁面上、overlay body 內」那一支)。

## Clamp 政策(Label / Description 行數)

名字與說明都**預設 1 行**(`labelMaxLines`、`descMaxLines` = `1`),放不下就截斷。選單的設計目的是「**快速掃視多個選項挑一個**」,一份常有 5–20 個選項:說明不截斷會把那一列撐高,眼睛每列都要重新校準。

所以整份選單只有**兩種列高**:

- 沒有說明 → `field-height`(單行 label;跟著大頭像時 = 欄位高與頭像取大的)
- 有說明 → `field-height` + 2px + 一行說明的高度

**單一列要改**:有理由時(例:設定選單要顯示 2 行說明)傳 `descMaxLines={2}`;要完整不截傳 `"none"`。不能傳 `undefined`:等於沒傳,會回到 `1`。

## 狀態

| 狀態 | 背景 | 文字 | 觸發方式 |
|---|---|---|---|
| default | transparent | foreground | — |
| hover | `--neutral-hover` | foreground | 滑鼠 hover —— 只有點了會有反應的列(自己是選項、有 `onClick`,或巢在 DropdownMenu / cmdk 裡由外層畫);靜態預覽(`role="presentation"`、沒有 `onClick`)不變色、不出手指游標(稽核 M040;同 `../FileItem/file-item.spec.md`「滑過」) |
| selected（單選） | `--neutral-selected` | foreground | bg 高亮（不用 ✓ 勾號，避免影響 prefix 對齊） |
| **selected × hover（疊加）** | `--neutral-selected`（**selected 勝,釘住不變**） | foreground | 底色是唯一的選中指示,滑過不得洗掉;owner = `item-anatomy.spec.md`「選中 × 互動疊加」格 |
| **鍵盤焦點／游標（未選中）** | transparent（**不上底色**）+ **畫框**（`focus-ring-inset`,2px 內描邊） | foreground | owner = `ds-canonical/references/focus-canonical.md` 規則二。**user 2026-09-09**「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」(登記簿 D11)。滑過 × 游標:本節點拿真焦點時底色 + 框都在;巢在 CommandItem／DropdownMenu 裡時依反白來歷二擇一(滑鼠搬的 = 底色、鍵盤搬的 = 框),owner = focus-canonical 規則一「兩類元件」 |
| **selected × 鍵盤焦點（疊加）** | `--neutral-selected` + **畫框**（框疊在選中底色上,`focus-ring-inset` 2px 內描邊） | foreground | 同上 owner。**2026-09-07 user 在 A5 選了畫框**(原話「A5畫框」):底色已被選中佔走,再深一階等於把兩個意義塞進同一個通道 |
| selected（多選） | transparent | foreground | checkbox 勾選 |
| disabled | transparent | `--fg-disabled` | disabled prop |

### 選中指示器

| 模式 | 選中指示器 |
|---|---|
| 單選 | `bg-neutral-selected` 背景高亮 |
| 多選 | Checkbox 勾選 |

單選和 DropdownMenu RadioItem 統一用底色。不用 ✓ 勾號:勾號佔前綴,會影響群組內對齊。

多選的勾選框**同時是顏色圖例**時(浮層裡的行事曆來源清單:勾 = 顯示這個來源的事件)傳 `checkboxColor`(12 色相之一),長相與對比規則住 `../Checkbox/checkbox.spec.md`「類別色」,用法 `../Calendar/calendar-parts.spec.md`「來源」;一般多選不染色。CommandItem 與 DropdownMenuCheckboxItem 原樣轉傳。

停用時每一段怎麼變淡(每一段只變淡一次,不又換色又降透明):

| 這一段 | 停用時 |
|---|---|
| 名字、說明、`startIcon` | 換 `fg-disabled` |
| `checkbox` | 用它自己的停用樣式(非 `fg-disabled`)|
| 行尾、列尾裡的文字與圖示 | 一樣換 `fg-disabled`,跟名字同一個灰 |
| 行尾、列尾裡自帶顏色的元件(標籤、徽章、開關),與 `startContent` | 沒有字色可換,整塊套 `opacity-disabled` |
| `avatar` | 不變暗(Avatar 只在停用的 Field 裡才自己變暗)|

### 浮層關閉行為

| 模式 | 選了之後 | 原因 |
|---|---|---|
| 單選(SelectMenu / Select) | **關閉浮層** | 選完就結束 |
| 多選 | **不關閉** | 需要繼續勾選 |
| DropdownMenu CheckboxItem | **不關閉** | 即時生效的設定,可接著勾 |
| DropdownMenu RadioItem | **關閉**;屬於 `../Checkbox/checkbox.spec.md`「與 Switch 的分界」的「選單裡」(d) 那兩種才明寫留著【AI 推導】 | 選完就結束 |
| DropdownMenu 一般 Item | **關閉** | 執行動作後結束 |

## Group

群組由 `MenuGroup` 包裹,上下內距 `py-2`(8px),沒有額外 margin。相鄰群組由 `[&+&]:border-t border-divider` 自動分隔(`item-anatomy.spec.md`「Group auto-separation」)。

### Group Header

`header` prop 讓 item 變為群組標題：
- `font-medium` (500)
- `text-fg-muted` (neutral-7);DropdownMenu / ContextMenu 的 `DropdownMenuLabel` 用 `fg-secondary`(`../DropdownMenu/dropdown-menu.spec.md`「A11y 預設」)
- 不可選、不可 hover
- 尺寸與一般 item 相同

### Message row(訊息列,2026-09-08 AI 建議、user 採納:原話(逐字)「沒有結果的高度可以跟只有一列選項的時候一樣，我沒意見」「那就照empty 的文字」,登記簿 UD-H11 / UD-H12)

`message` prop(`menu-item.tsx` 的 `message` 分支)讓 item 變為選單裡「不是選項」的提示列——沒有結果 / 沒有選項 / 載入中:
- **用途**:搜尋無結果、打開就沒選項、清單為空時的載入中。owner:`../SelectMenu/select-menu.spec.md`「Empty state」「Loading」
- **樣式,與 header 的差異**:同樣 `text-fg-muted`、與一般 item **完全相同的列幾何**(列高 = `--field-height-{size}`);差別是**一般字重**(medium 是群組標題的辨識訊號)、內容**水平置中**、可帶**前綴槽**(`startContent` / `startIcon`,節點尺寸 `ICON_SIZE[size]`,例如載入列的 `CircularProgress`)
- **必住 `MenuGroup`**(或同樣自帶 `py-2` 的 `SortableList`):訊息列不自帶邊界留白,由外框的 `py-2` 提供(`item-anatomy.spec.md`「Group auto-separation」)——md 一列訊息 = 8 + 32 + 8 = 48px,與 1 筆選項等高;沒有任何最小高度
- **非互動**:不可選、不可 hover、不進 cmdk / Radix 導覽(`role="presentation"` + `pointer-events-none`);SR 播報由外層 live region 或載入列自帶的 `role="status"` 負責(`../Command/command.spec.md`「邊界案例」Loading / Empty)。句子裡可按的字只有一種:選單的「選項載入失敗，請重試」(`../SelectMenu/select-menu-load-error.spec.md`)
- **消費者**:`CommandEmpty`(字串 children 自動包成訊息列)/ `CommandLoading`(前綴轉圈 + 文字,`role="status"`);SelectMenu、AgentPanel 歷史清單、CommandDialog 都經這兩個。DataTable「欄位顯示」面板不是 Command 清單,搜尋不到欄位的那一列放在它自己的清單裡,上下留白一樣是 8(`../DataTable/data-table.spec.md`「欄位顯示面板的固定零件」)
- **禁**:不放裝飾圖示(前綴槽只放狀態指示,如轉圈)、不用 `Empty` 元件(Empty 是頁面 / 區塊層級空狀態)、不手刻 `items-center justify-center` / 最小高度(hook `check_pattern_invariants.sh` C.7)

## Footer（列式）

`MenuFooter` = 固定在底部的**列式** footer(`border-t` + `py-2`,**左右內距 0**,gutter 由列自己的 `--item-px` 帶)。選單底部放什麼就用什麼,判準與配方的 owner = `../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」:

| 底部放的是 | 用 |
|---|---|
| 永遠置底、整條可點且滑過底色鋪滿兩側的列(例:帳號入口)| `MenuFooter` |
| 按鈕(例:多選的「全選」)| `SurfaceFooter`,覆寫成 `px-[var(--item-px,var(--field-px))]`:選單沒有 header,footer 的左緣要對齊的是列(同檔「要對齊誰」)|

目前 DS 內沒有元件用 `MenuFooter`:「全選」已依 user 選的 A 案(登記簿 UD-H15,原話見 `../../patterns/overlay-surface/overlay-surface.spec.md`「選取類浮層的 footer 內容順序」)改成按鈕,見 `../SelectMenu/select-menu.spec.md`「架構」。同一份配方的另一個住所是 `components/Sidebar/sidebar.tsx` 的 `SidebarFooter`,改配方兩邊一起改。

## 禁止事項

- ❌ `startIcon` / `avatar` / `startContent` 三者不可同時使用（同一 prefix 位置）
- ❌ 無 `description` 時不可使用 > 24px 的 avatar(例外見「同一份選單只用一種頭像」)
- ❌ disabled item 不可有 hover 效果
- ❌ disabled item 內的子元件不可保持 enabled 外觀(例外:`avatar` 維持原樣;每一段怎麼變淡見「選中指示器」)
- ❌ header / message item 不可被選中
- ❌ DropdownMenu / ContextMenu 的項目與勾選清單的列,不放獨立互動元素(如 Button)——列本身就是互動單位。可以在 `endContent` 放操作鈕的只有:Command 裡沒有勾選框的清單(鍵盤與讀屏由 Command 根做好,`../Command/command.spec.md`「A11y 預設」),與把 MenuItem 當可點列用的元件(`SortableList`)

## 何時用 / 何時不用

**MenuItem 是 internal primitive**:不進 root barrel front-door、不裸用,一般透過 `SelectMenu` / `DropdownMenu` 等外層選單元件消費(`ds-canonical/rules/ui-development.md`「Root barrel front-door 排除」,internal ≠ 禁用)。

| 場景 | 正確做法 |
|------|---------|
| 建立操作選單（複製 / 刪除 / 分享）| 用 `DropdownMenu` + `DropdownMenuItem` |
| 建立選值下拉（選項 + 搜尋）| 用 `SelectMenu` |
| 建立右鍵選單 | 用 `ContextMenu`,項目用 `DropdownMenuItem` 等零件(`../ContextMenu/context-menu.spec.md`) |
| 把 `<MenuItem>` 當選單項、卻不放在選單外層裡 | ❌ **禁止**:會失去 menu 外層的 Radix 無障礙 / 鍵盤 / 焦點管理 |

不算「當選單項」、可以直接用的兩種:

- **產品自己的可點列**(導覽列、面板裡的檢視列):經子路徑包成自己的元件後可用,語意照該列實際角色(例:`../Tabs/tabs.stories.tsx`「專案檢視分頁」⌄ 面板的檢視列;消費端檢查 `check_consumer_app_invariants.sh` 對手刻可點列本來就要求包 `<MenuItem>`)。
- **本元件與 Avatar / Separator / item-anatomy 自身 stories 的靜態預覽**:不得假裝成選單 —— 容器用 `role="group"`、每個 MenuItem 傳 `role="presentation"`;不掛 `role="listbox"`,那個容器沒有選取、方向鍵、焦點管理(`ds-canonical/references/keyboard-model-canonical.md`「鐵律」)。

### 消費者

- `../DropdownMenu/dropdown-menu.tsx`(右鍵選單 `../ContextMenu/context-menu.tsx` 用它的項目零件)
- `../Command/command.tsx`:CommandItem、群組標題(`header`)、CommandEmpty 與 CommandLoading 訊息列(`message`);`../SelectMenu/select-menu.tsx` 的選項經它
- `../AgentPanel/agent-panel.tsx` 的對話歷史列、`../SortableList/sortable-list.tsx` 的可拖列

### 近親分界

| | MenuItem(Family 1) | SelectionItem | List item(Family 2) |
|---|---|---|---|
| 場景 | 浮層選單 row,掃視挑一個 | form 內 Checkbox / Radio 的 label 佈局 | 內容列表 row,閱讀 |
| Clamp 預設 | label / desc 各 1 行 | `'none'` 完整閱讀(理由見 `../SelectionControl/selection-item.spec.md`「Clamp 政策」) | 依元件(如 FileItem) |
| SSOT | `item-anatomy.spec.md`「Family 1: Menu item anatomy」 | `../SelectionControl/selection-item.spec.md` | `item-anatomy.spec.md`「List item layout」 |

## 為何無獨立 StateBehavior story

狀態色(default / hover / selected / disabled)用「單選 / 多選 × 狀態」的矩陣看比時序互動清楚,已在 `ColorMatrix` 完整覆蓋;MenuItem 沒有展開 / 收合那種時序可以另外呈現,selected / disabled 的切換 `Inspector` 已有。保留 `Overview`、`Inspector`、`ColorMatrix`、`SizeMatrix`、`Accessibility`。

## 邊界案例

- **Disabled**:長相見「狀態」與「選中指示器」;`aria-disabled="true"`(巢在外層節點裡時由外層宣告,見「A11y 預設」)、Enter / click 不觸發 onSelect、鍵盤導覽跳過。**例外**:DropdownMenu / Command / SelectMenu 帶 `disabledReason` 的停用項鍵盤停得到、滑過出原因 Tooltip(`../DropdownMenu/dropdown-menu.spec.md`「停用項的原因」,BL-003)。
- **Loading**:MenuItem 沒有 loading prop;選項載入中由外層在清單裡改畫一列載入訊息列(`../SelectMenu/select-menu.spec.md`「Loading」;DropdownMenu 沒有訊息列,照 `../DropdownMenu/dropdown-menu.spec.md`「邊界案例」)。
- **只有名字**:`label` 必傳;沒有前綴或沒有後綴時,那一側不留位置。
- **Density**:`size`(sm / md / lg)由外層選單傳(預設 md);列高跟著 `--field-height-*` 隨密度變,MenuItem 自己不存密度。深淺色由 semantic token 自動換。

## 相關

- `../../patterns/element-anatomy/item-anatomy.spec.md` — MenuItem 的 row primitive 繼承規則（prefix / label / suffix 對齊）
- `../Avatar/avatar.spec.md` — Prefix 的 Avatar 尺寸
- `../Checkbox/checkbox.spec.md` — CheckboxItem 的視覺規則（DropdownMenu 使用）
- `../SelectMenu/select-menu.spec.md` — 主要消費者之一
- `../DropdownMenu/dropdown-menu.spec.md` — 另一個主要消費者
- 本檔修訂沿革(鍵盤游標改畫框前的底色寫法與撤回、selected × 鍵盤焦點的 2026-08-11 舊勘誤、右鍵選單與 `<MenuItem>` 直用兩列的舊寫法、預覽容器 `listbox` 訂正、公開入口)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## A11y 預設

**角色**:直接用時渲染 `role="option"` + `aria-selected` / `aria-disabled`;巢在 Radix / cmdk 的互動節點裡時傳 `role="presentation"`,MenuItem 同步不掛這兩個屬性(由外層節點宣告),只留 `data-selected` / `data-disabled` 供樣式。傳其他角色(例:`role="menuitemcheckbox"`)時只掛 `aria-disabled`,不掛 `aria-selected`:有沒有打勾由使用端傳那個角色自己的屬性(`aria-checked`)。

**鍵盤**:本元件不接任何按鍵,由外層選單管:SelectMenu 的按鍵表 `../SelectMenu/select-menu.spec.md`「A11y 預設」,DropdownMenu 照 Radix(`../DropdownMenu/dropdown-menu.spec.md`「A11y 預設」)。

**Focus**:鍵盤游標一律**畫框**、不上底色(見「狀態」表「鍵盤焦點／游標」列)。cva base 為 `focus-visible:focus-ring-inset`(列撐滿容器 → 內描邊),只有 consumer 給本節點真焦點時才會出現;巢在 CommandItem / DropdownMenu 裡時由外層畫在游標列上(`hooks/use-input-modality.ts` `useCursorMover`)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `command.spec.md`
- `context-menu.spec.md`
- `dropdown-menu.spec.md`
- `select-menu.spec.md`
- `sidebar.spec.md`
- `sortable-list.spec.md`
