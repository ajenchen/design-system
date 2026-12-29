<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; canonical source URLs in frontmatter benchmark list. -->

# Element Anatomy 設計原則(4-Family Model Taxonomy)

本檔把列、pill、欄位這些**元件層級的結構**分成 4 個 family。每個元件規格的第一段**必須寫明 Layout Family**(1 / 2 / 3 / 4,或「不進 family:self-contained / composite」)。

**為什麼住在這個資料夾**:分類跨 pattern 與元件,照 `packages/design-system/src/README.md`「本層級(`packages/design-system/src/` 根)只收 `README.md`」住在最相關的主題資料夾 —— Family 1、2 的程式(`item-anatomy.tsx`)就在隔壁。

**anatomy 與 layout 分兩個字**:anatomy = 元件層級的結構;layout = 頁面層級的版面。一個字只指一個層級。

---

## 4 個可繼承的 Layout Family

| Family | 用途 | 結構 | Sizes baseline | SSOT |
|--------|------|------|----------------|------|
| **1. Menu item anatomy** | Menu 容器內的掃視單列(scanning mode)| `[icon / avatar] [content: label 單行 + desc 選用] [small suffix]`, tight density, leading-compact(icon / 頭像尺寸只住 item-anatomy:icon = `ICON_SIZE`、頭像 =「Avatar 尺寸選擇」) | **sm / md / lg** | `patterns/element-anatomy/item-anatomy.spec.md`「Family 1: Menu item」章節 |
| **2. List item anatomy** | 頁面、對話框裡的單列(字是快速找或閱讀,看說明那一行)| `[icon / avatar] [content: label + multi-line desc OK] [suffix action/button/counter]`(尺寸同上一列,只住 item-anatomy) | **sm / md / lg** | `patterns/element-anatomy/item-anatomy.spec.md`「Family 2: List item」章節 |
| **3. Pill anatomy** | 單行互動 pill(action trigger / data indicator)| `[startIcon?] [<span px-1>label</span>] [suffix badge/endIcon/dismiss]`, single-line, whitespace-nowrap | **sm / md / lg + 可選 xs** | `components/Button/button.spec.md`「Pill Layout」章節 |
| **4. Field control anatomy** | 可編輯資料輸入(單行為主,Textarea 多行 variant) | `fieldWrapperStyles + [startIcon?] [<editable content>] [endAction?]`, **視覺對齊 Family 1** | **sm / md / lg** | `components/Field/field-controls.spec.md` |

---

## 尺寸 baseline 與合法偏離

每個元件**必須**做齊所屬 family 的尺寸。要偏離 → 在元件規格寫明理由;沒有理由就是設計錯誤,改程式或補理由。

| 偏離類型 | 範例 | 合理理由 |
|---------|------|---------|
| **單一固定 size** | Chip (`h-field-sm`) / Notice / Alert / Toast | 我們的做法:這類元件不需要選密度 |
| **Alias** | Tag lg=md=24px | 補齊尺寸名:使用端傳 lg 不會壞,看起來一樣 |
| **Mode 取代 Size** | FileItem(`compact` / `rich`) | 變的是**結構**、不是密度,用 size 會誤導 |
| **額外 xs**(Family 3 only) | Button / SegmentedControl xs | 只有圖示的工具鈕(固定 24,不跟欄位配對) |

---

## Family 3 兩個 sub-profile(重要)

同結構、不同 role、不同 padding / typography:

| Sub-profile | 成員 | Padding | Typography | 游標(`cursor`) | 為什麼 |
|-------------|------|---------|-----------|--------|------|
| **Action trigger** | Button / SegmentedControl / Chip | 較鬆(xs=`px-2`, sm+=`px-3`) | 對應 size 的 font-medium | pointer | 需命中區 + 視覺重量搶點擊焦點 |
| **Data indicator** | Tag | 較緊(`px-1` 所有 size) | font-normal(sm 例外 `font-medium`,詳 `tag.spec.md` 尺寸表) | text | Passive 讀取,不搶焦點 |

---

## Size Pairing 規則(跨 Family)

**跨 family 放在一起時,用同名的尺寸**:

| 配對 | 為什麼 |
|---------|------|
| Button、Tag 的 sm / md / lg ↔ 欄位的同名尺寸 | 高度與字級對得上 |
| Button xs | 例外:不跟欄位配對,只給工具列的小鈕 |
| Family 4 ↔ Family 1 | 欄位與它打開的選項看起來是連續的(下方「允許的跨 Family 視覺對齊」) |

---

## Consumers 快速查

誰屬於哪一個 family 以各規格 frontmatter 的 `family:` 為準;這裡只列代表與例外:

| Family | Canonical | Consumers |
|--------|-----------|-----------|
| 1 Menu item | `MenuItem`(`components/Menu`) | `DropdownMenuItem` 與 `ContextMenu` 的項目(重用 MenuItem)、`SelectMenu` 內部、`TreeItem`、`SidebarMenuButton`、`SortableListItem` |
| 2 List item | (無單一 canonical) | `FileItem`、`SelectionItem`(RadioGroup / CheckboxGroup 裡的選項列)、`Notice` → `Alert` / `Toast`(語意不是清單、排法照列)、`StepItem`(例外:節點圓圈對第一行) |
| 3 Pill | `Button` | `SplitButton`、`SegmentedControlItem`、`Chip`、`Tag`(data indicator sub-profile) |
| 4 Field control | `Input`(field-controls SSOT) | `NumberInput`、`LinkInput`、`Select`、`Combobox`、`PeoplePicker`、`DatePicker`、`TimePicker`、`Textarea`(multi-line variant) |

---

## 不進 Family Model 的元件

**屬不屬於 Family 1–4,以元件自己 spec frontmatter 的 `family:` 為準**(`scripts/gates/static/audit-layout-family-frontmatter.mjs` 認的就是它)。下面各類講「不進 family 的元件」共同要守什麼;名字只舉代表,沒列到的照 frontmatter 與下方「判斷新 composite 時的流程」歸類。frontmatter 是 1–4、外殼是浮層或頁面的(括號註明的那幾個):列照所屬 family,外殼照對應那一類。

### Self-contained primitive(獨立視覺 atom,無 slot 結構)

例:Switch / Checkbox / RadioGroup 的圓圈 / Avatar / Badge / CircularProgress / ProgressBar / Skeleton / Separator / OverflowIndicator / FileUpload。各自獨立的樣子,規格直接寫自己的結構。

### Overlay-composite(浮層 composite,消費 overlay-surface pattern)

例:Dialog / Sheet / Popover / Tooltip / HoverCard / Coachmark / Command / SelectMenu(DropdownMenu 的浮層外殼也照本段,元件本身是 Family 1)

**共同約束**:
- **有標題列 / 內文 / 頁尾的浮層**(Dialog / Sheet / Popover;Coachmark 經 `PopoverHeader`)用 `patterns/overlay-surface/` 的 `SurfaceHeader` / `SurfaceBody` / `SurfaceFooter`(內距的正本;名單見 `overlay-surface.spec.md`「Consumers」)。**選單形的浮層**(Command / SelectMenu / DropdownMenu)用 `floatingLayerClass` + `py-2`。Tooltip 只有純文字、HoverCard 的內容由使用端排,沒有這兩套外殼
- elevation 走 `--elevation-200`+ 的 overlay layer
- 開關走 `open` + `onOpenChange`;哪些面板才用 `onClose`,見 `packages/design-system/ds-canonical/references/props-naming.md`「關閉 / 移除類 callback canonical」
- 部分 overlay 有 modal vs non-modal 分流(Dialog / Sheet modal;Popover / HoverCard non-modal)
- 在 dark-mode context(如 FileViewer chrome)中需支援 `data-theme="dark"` 子樹

### Page-composite(頁面內 composite,無 overlay 性質)

例:Tabs / Accordion / DataTable / Calendar / Carousel / Breadcrumb / ProfileCard / FileViewer(Sidebar 的頁面外殼也照本段,元件本身是 Family 1;FileItem 是 Family 2)

**共同約束**:
- 消費多個 row primitive 或 self-contained primitive
- 不走 overlay-surface(沒有 elevation / dismiss)
- 佈局 token 用 `--layout-space-*`(chrome / section)
- 各自 own 內部 layout SSOT(例:DataTable 的 header row、Calendar 的 grid、Carousel 的 track + arrow)

### Pure-wrapper(純行為 wrapper,無自己視覺)

CheckboxGroup / RadioGroup / FieldGroup

**共同約束**:
- 自己**無視覺 chrome**(無 bg / border / radius)——只渲染排版容器(CheckboxGroup 是 `group`;RadioGroup 可編輯時是 `radiogroup`,唯讀與純顯示是 `group`;FieldGroup 不帶角色)+ 提供 context(`CheckboxGroupContext` 等)給 descendant 同步 state;視覺由 descendant(Checkbox / RadioGroupItem / SelectionItem)承載
- RadioGroup 註記:兼任 Field 家族「承載欄位值的互動控件」(見 `field-controls.spec.md`「哪些元件吃 `<Field disabled>` cascade」),有 display / empty mode 內容渲染,其 anatomy story 因此含 ColorMatrix / SizeMatrix
- spec 應明文「本元件無自有視覺 chrome」;純 wrapper 的 anatomy story 最小集 = `Overview` + `Inspector`

---

### 判斷新 composite 時的流程

寫新 composite spec 時先自問:
1. 這是浮層(elevation / Portal / dismiss session)嗎? → **Overlay-composite**
2. 這是頁面內多區塊 layout 嗎? → **Page-composite**
3. 這本身無視覺、只是 context / state wrapper 嗎? → **Pure-wrapper**

三題全否 → 應該是 Family 1/2/3/4 或 Self-contained primitive,而不是 composite;前四種都裝不進時,照下方「新元件判斷流程」第 4 題。

---

## 允許的跨 Family 視覺對齊

欄位(Family 4)的高度、字體、圖示大小跟選單的列(Family 1)對齊,但兩邊**各自有自己的正本**:對齊的是畫面,不是繼承結構。

---

## 第一行中線(跨 Family 對齊原則;本節是這條原則的唯一正本)

**原則**:一列(一格、一個標題列)裡跟字並排的東西 —— 圖示、頭像、勾選框、開關、Tag、×、操作鈕、連接線 —— 中線放在那一列**第一行字的中線**;比那一行高的上下等量溢出,**不撐高那一行**;字換成多行時它們留在第一行,多出來的高度往下長。
出處:這條原本在 9 份規格各寫一次(下表「錨線」各列的住處);0.1.0-beta.168 收成本節(BL-599,user 2026-12-16「確保整個ds有一致的設計語言且ssot且寫法乾淨簡潔合理有邏輯好管理」)。各元件規格只留指向本節與自己的錨線值,不重述原則。

**錨線**(「那一行」有多高;值住各家族自己的規格):

| 家族 | 錨線 | 住處 |
|---|---|---|
| 清單列(Family 1 / 2)的前綴、列尾、名字後面 / 行尾 | 一行字(`1lh`);前綴或列尾比 24px 高、又有說明見例外 1 | `item-anatomy.spec.md`「Prefix 垂直對齊」「24px 閾值對齊規則」、`row-suffix.spec.md`「列後面的東西:三個位置」 |
| 欄位(Family 4):標籤 ↔ 控件、Switch 開關、欄位內 Tag | 控件高 `--field-height-*` / 標籤第一行 | `../../components/Field/field.spec.md`「A. Inline control」「B. Block control」、`../../components/Switch/switch.spec.md`、`../../components/Field/field-controls.spec.md` |
| 表格 | 第一行盒 `--table-first-line`(一行字 + 上下框寬);內容高度可預期的表見例外 2 | `../../components/DataTable/data-table.spec.md`「四、行高模式」 |
| 浮層標題列的 × / 返回 / 操作區 | 標題一行 `--surface-chrome-slot-h` | `../overlay-surface/overlay-surface.spec.md`「SurfaceHeader」 |
| Steps 指示點、水平連接線 | 步驟名第一行(`1lh`) | `../../components/Steps/steps.spec.md`「Indicator 永遠 inline 對齊 label 第一行」「Connector 幾何」 |
| 手風琴標題的箭頭 | 標題第一行(`1lh`) | `../../components/Accordion/accordion.tsx`(列尾格子 `ItemSuffix` 靠頂) |
| DescriptionList 值裡的頭像、Tag | 值的第一行(`1lh`) | `../../components/DescriptionList/description-list.spec.md`「標籤與值的對齊」 |
| Calendar 左欄第一列 ↔ 右邊工具列 | 工具列那一列 | `../../components/Calendar/calendar-parts.spec.md`「頂部對齊」 |

**例外只有兩個**:
1. **清單列有說明、而且前綴或列尾裝的東西比 24px 高**(大頭像、縮圖、欄位高的下拉、28 的角色鈕):前綴(與同一列的列尾、選項列的控件)對「名字 + 間距 + 說明」整塊的中線 —— `item-anatomy.spec.md`「24px 閾值對齊規則」(公式與「Avatar 尺寸選擇」)。前綴比兩行字還高時反過來:字對前綴置中,前綴不包一行字高的框(同檔「前綴比兩行字高:字對前綴置中」)。
2. **表格內容高度可以預期**(不寫 `verticalAlign`:沒有可編輯欄、也沒有換行欄;寫 `"middle"`:產品宣告列高不因內容而變,可編輯的表除外):整列置中 —— `data-table.spec.md`「垂直對齊 `verticalAlign`」;單行時兩者逐像素相同(閘 I51)。

**不在本條範圍**:夾在一句話裡、不放進格子(`line-slot`)的轉圈 —— 它是行內文字的一部分,對的是小寫字母高的中線(`vertical-align: middle`),`../../components/CircularProgress/circular-progress.spec.md`「視覺與幾何鐵律」的 `align-middle`。放進一列的前綴 / 列尾格子裡時照本條。

**程式寫法兩層**:

- **底層兩份,只住 `styles/base.css`**(底層只開設計上真的存在的量,不准有只一處用的開關):
  - `line-slot` —— 一行高格子:高 = 錨線,裡面的東西置中,比錨線高的溢出。唯一設定 = 錨線高:`line-slot`(一行字)/ `line-slot-[<高>]`。能包一層格子就用它。
  - `line-bleed-[<子層高>]` —— 往外溢出一半:上下外距各 (錨線 − 子層高) ÷ 2。設定 = 子層高與錨線:不帶 = 一行字、`/[<錨線>]` = 指定。只在沒有格子可包時用(後代選擇器、會換成多排的 Tag 列、要自動高度的操作區);已經在格子裡的不要再加。
- **上層 = 各家族的具名預設,住各自的元件檔,只組合底層與該家族的量**:

| 預設 | 組成 | 住處 |
|---|---|---|
| `ItemPrefix` / `ItemSuffix` / `itemPrefixAlignVariants` | `line-slot` + 清單統一寬度 `--item-prefix-slot` / 列尾跟前綴同一條線 / 例外 1 的文字塊高 | `item-anatomy.tsx` |
| `FIRST_LINE_SLOT` | `line-slot-[var(--table-first-line)]` | `../../components/DataTable/data-table.tsx` |
| `nakedCellTagAreaInsetView` / `Edit` | `line-bleed-[--tag-height-*]/[第一行盒(編輯扣框寬)]` | `../../components/Field/field-wrapper.tsx` |
| `CHROME_UNBOUNDED_SLOT` / `ACTIONS_GROUP_SLOT` | `line-bleed-[var(--field-height-sm)]/[var(--surface-chrome-slot-h)]` | `../overlay-surface/overlay-surface.css` |
| `VALUE_TAG_LINE` | `line-bleed-[var(--tag-height-md)]`(錨線一行字) | `../../components/DescriptionList/description-list.tsx` |

- **呼叫處直接用底層、自己加版面小事**(撐滿寬、不縮、間距不是底層設定):Switch 開關格 `line-slot shrink-0`(欄位控件裡只對第一行的只有它;Checkbox / Radio 經 SelectionItem 跟前綴同一條線,不另開欄位控件預設)、Steps 水平連接線 `line-slot flex-1`、名字後面 / 行尾的小盒 `LINE_SLOT_BOX`(`line-slot shrink-0 gap-2`)。
- **同一條規則的內距版**:欄位內 Tag 的 `fieldTagInsetY`(錨線比 Tag 高、結果為正,寫成 padding)跟 `fieldTagInsetX` 成對,不併進溢出那一份。
- **量測**:各家族既有閘量中線(`row-suffix-first-line-invariant`、`data-table-invariants` I14、`overlay-header-title-area-invariant` / `overlay-header-actions-invariant`、`description-item-first-line-invariant`、`tag-field-vertical-inset`);底層展開值 = 換寫法前的式子、tailwind-merge 登記由 `scripts/tests/test-line-anchor-utilities.mjs` 守。

---

## Field Composition(不在 family 但相關)

欄位容器怎麼包「控件 + 標籤 + 說明」住 `components/Field/field.spec.md`:那是組合,不是元件層級的結構,不列入 4 個 family。

---

## 新元件判斷流程

1. **垂直列表裡的一列?** → 選單容器裡是 Family 1、頁面與對話框裡是 Family 2(分界看容器;字是快速找還是閱讀另看說明那一行,`item-anatomy.spec.md`「兩種閱讀模式」)
2. **單行、可以按或拿來讀的 pill?** → Family 3(action trigger 或 data indicator)
3. **單行、可以編輯的資料?** → Family 4(必須視覺對齊 Family 1)
4. **都不是?** → 先照上方「判斷新 composite 時的流程」看是不是 composite;也不是 → **停下來討論**:是 Self-contained primitive,還是要新增一種 family。結論寫進規格的「定位」段(為什麼不是前四種)

---

## 視覺容器 breathing invariant(DS-wide canonical · 2026-04-22)

**規則**(rule · 必遵守):

> 任何**平常就看得到邊界的容器**(`bg-*` / `border` / `shadow-*` 任一),**必有 inner padding**,不讓裡面的東西(卡片、pill、列、文字)碰到邊。例外:列有整列底色時,左右內距由列自己帶、容器左右給 0(`../overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」)。

**由父容器給,不由子元件給**:邊界是父容器決定的;子元件不知道自己會住在哪裡,一律 `w-full`,自己加 margin 或寬度上限會破壞自適應。

**給多少**(建議值,可以偏離,但不能沒有):

| 容器 | 建議 inner padding |
|------------|------------------|
| Dialog / Sheet / Popover / 卡片的內文 | `--layout-space-loose`(16/24)、`--layout-space-tight`(12/16);`SurfaceBody` 已經給好 |
| 側邊(Sidebar / Drawer 的區塊) | `--layout-space-tight` 到 `--layout-space-loose`,看深度 |
| Pill | Badge / Tag `px-1`;Chip 照上方「Family 3 兩個 sub-profile」的 Action trigger(`px-3`) |
| 欄位外框 | `--field-px`(12)|

自己做有邊界的 div → 照上表,或就近取 `--layout-space-*`。

**反例**:`<div className="bg-surface-raised rounded-lg">{FileItem 卡片}</div>` 沒有 padding,卡片的圓角貼著外框的圓角、看起來卡在一起;`<SheetBody className="p-0">` 再塞卡片也一樣。這是我們的做法,理由就是上面這個畫面。

**檢查**:DS 自己的 `Surface*` 與欄位外框已經給好 padding;使用端自己做的容器沒有寫入時的檢查,靠 design-system-audit dim 22「視覺容器 inner breathing」批次掃。

- `overlay-surface.spec.md`「M11 state walk hover 檢查」第 3 條(內容在滑過底色裡也要有呼吸)是本規則用在滑過狀態的例子,不是另一條規則
- `ds-canonical/references/ui-dev-rules.md`「Padding source 分層規則」管 padding **用什麼寫**(token / Tailwind / calc);本規則管 **有沒有**

---

## 相關

- `patterns/element-anatomy/item-anatomy.spec.md` — Family 1+2 row anatomy deep SSOT + runtime primitive(`<MenuItem>` canonical + `<ItemIcon>` / `<ItemAvatar>` / `<ItemLabel>` / `<ItemSuffix>` / `<ItemInlineAction>` slot components)
- `components/Button/button.spec.md` — Family 3 Pill anatomy SSOT
- `components/Field/field-controls.spec.md` — Family 4 Field control anatomy SSOT
- `AGENTS.md` `# 4-Family Layout Model` — 每 session signal 的 owner 導航
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/element-anatomy.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `button.spec.md`
- `calendar.spec.md`
- `data-table.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `overlay-surface.spec.md`
- `time-picker.spec.md`
