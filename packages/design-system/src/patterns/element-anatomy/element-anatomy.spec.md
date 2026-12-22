<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; canonical source URLs in frontmatter benchmark list. -->

# Element Anatomy 設計原則(4-Family Model Taxonomy)

本檔是 design system 中 **element-level 結構分類系統**的頂層 governance doc——跨 pattern / cross-component。每個元件 spec 第一段**必須聲明 Layout Family**(1/2/3/4 或「非 family,self-contained / composite」)。

**為什麼住 `patterns/element-anatomy/` 而非 DS 根目錄**:taxonomy 橫跨 patterns + components 兩個家:
- Family 1+2(row 結構)→ runtime primitive 在同 folder `item-anatomy.{spec.md, tsx, stories.tsx}`
- Family 3(pill 結構)→ SSOT pointer 到 `components/Button/button.spec.md`
- Family 4(field control 結構)→ SSOT pointer 到 `components/Field/field-controls.spec.md`

Taxonomy 跟 F1+F2 runtime primitive **co-locate 在同 folder** 是 `packages/design-system/src/README.md`「本層級(`packages/design-system/src/` 根)只收 `README.md`」段的 home governance 決策:**「即使跨 pattern 的 taxonomy(如 4-Family Model)也住在最相關的 pattern topic 資料夾內,folder = topic home,不需要頂層 flat 檔案」**。co-location 讓新 element 查 taxonomy 時,runtime primitive 就在隔壁,查閱效率最高。

**與「layout」命名分家**:「anatomy」= element-level 結構分類;「layout」= page-level 版面(未來頁面設計原則的家)—— 同一個字只指一個層級,element 規則與 page 規則才不會住進同一個家。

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

每個 Family 有明文 baseline sizes。消費元件**必須**實作 baseline,除非有合理理由偏離——偏離必須在元件 spec 明文記錄。

| 偏離類型 | 範例 | 合理理由 |
|---------|------|---------|
| **單一固定 size** | Chip (`h-field-sm`) / Notice / Alert / Toast | 世界級共識(Material 3 filter chips / Material Banner):此類元件不需密度選擇 | <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->
| **Alias** | Tag lg=md=24px | 子元件補齊(discrete tier):consumer 傳 size 不 break,視覺等同 |
| **Mode 取代 Size** | FileItem(`compact` / `rich`) | **結構變體**非密度變體——用 size 會誤導 |
| **額外 xs**(Family 3 only) | Button / SegmentedControl xs | icon-only toolbar utility(24px 固定 不配對 Field) |

違反但無理由 = 設計 bug,必須改 code 或補 spec 理由。

---

## Family 3 兩個 sub-profile(重要)

同結構、不同 role、不同 padding / typography:

| Sub-profile | 成員 | Padding | Typography | 游標(`cursor`) | 為什麼 |
|-------------|------|---------|-----------|--------|------|
| **Action trigger** | Button / SegmentedControl / Chip | 較鬆(xs=`px-2`, sm+=`px-3`) | 對應 size 的 font-medium | pointer | 需命中區 + 視覺重量搶點擊焦點 |
| **Data indicator** | Tag | 較緊(`px-1` 所有 size) | font-normal(sm 例外 `font-medium`,詳 `tag.spec.md` 尺寸表) | text | Passive 讀取,不搶焦點 |

---

## Size Pairing 規則(跨 Family)

| Pairing | 意義 |
|---------|------|
| Tag md ↔ Field md / Tag sm ↔ Field sm | Tag 的 size 對應同名 Field size,視覺對齊 form 內字級 |
| Button sm/md/lg ↔ Field sm/md/lg | Button 配對 Field 時 size 同名 |
| Button xs = 獨立 utility | 不配對 Field,用於 toolbar compact button |
| Family 4 視覺對齊 Family 1 | 讓 Select trigger + dropdown options 視覺連續 |

---

## Consumers 快速查

| Family | Canonical | Consumers |
|--------|-----------|-----------|
| 1 Menu item | `MenuItem`(`components/Menu`) | `TreeItem`, `SidebarMenuButton`, `DropdownMenuItem`(重用 MenuItem), `SelectMenu` 內部, `SortableListItem` |
| 2 List item | (無單一 canonical) | `StepItem`(例外:indicator 對齊), `FileItem`(icon 作邊界), `Notice` → `Alert/Toast`(視覺一致非語意), `SelectionItem`(RadioGroup / CheckboxGroup 裡的選項列;group 容器本身不進 Family,見下方 Pure-wrapper) |
| 3 Pill | `Button` | `SegmentedControlItem`, `Chip`, `Tag`(data indicator sub-profile) |
| 4 Field control | `Input`(field-controls SSOT) | `NumberInput`, `DatePicker`, `Select`, `Combobox`, `LinkInput`, `PeoplePicker`, `Textarea`(multi-line variant) |

---

## 不進 Family Model 的元件

不能舉一反三的不分類。**Composite 類再細分三子類**,因為三類的設計約束不同。

**屬不屬於 Family 1–4,以元件自己 spec frontmatter 的 `family:` 為準**(`scripts/gates/static/audit-layout-family-frontmatter.mjs` 認的就是它);下面各類只收 frontmatter 不是 1–4 的元件、分子類講共同約束。frontmatter 是 1–4、外殼是浮層或頁面的(括號註明的那幾個),列照所屬 Family,外殼照對應那一類的共同約束。

### Self-contained primitive(獨立視覺 atom,無 slot 結構)

Switch / Checkbox / Radio / Avatar / Badge / CircularProgress / ProgressBar / Skeleton / Separator / OverflowIndicator / FileUpload

各自獨立視覺,spec 直接描述自己結構。

### Overlay-composite(浮層 composite,消費 overlay-surface pattern)

Dialog / Sheet / Popover / Tooltip / HoverCard / Coachmark / Command / SelectMenu(DropdownMenu 的浮層外殼也照本段,元件本身是 Family 1)

**共同約束**:
- 結構化 chrome 浮層(Dialog / Sheet / Popover;Coachmark 經 `PopoverHeader`)消費 `patterns/overlay-surface/` 的 `SurfaceHeader` / `SurfaceBody` / `SurfaceFooter`(padding SSOT;實際 consumer 名單見 `overlay-surface.spec.md`「Consumers」)。menu 形浮層(Command / SelectMenu / DropdownMenu)走自有 menu surface canonical(`floatingLayerClass` + `py-2`);Tooltip(純文字 surface)與 HoverCard(behavior primitive,內容由 consumer 排)不消費 Surface*(2026-05-18 M18 anchor)
- elevation 走 `--elevation-200`+ 的 overlay layer
- dismiss 走 `onClose`(語意:關閉 overlay session,見 `packages/design-system/ds-canonical/references/props-naming.md`「關閉 / 移除類 callback canonical」)
- 部分 overlay 有 modal vs non-modal 分流(Dialog / Sheet modal;Popover / HoverCard non-modal)
- 在 dark-mode context(如 FileViewer chrome)中需支援 `data-theme="dark"` 子樹

### Page-composite(頁面內 composite,無 overlay 性質)

Tabs / Accordion / DataTable / Calendar / Carousel / Breadcrumb / ProfileCard / FileViewer(Sidebar 的頁面外殼也照本段,元件本身是 Family 1;FileItem 是 Family 2)

**共同約束**:
- 消費多個 row primitive 或 self-contained primitive
- 不走 overlay-surface(沒有 elevation / dismiss)
- 佈局 token 用 `--layout-space-*`(chrome / section)
- 各自 own 內部 layout SSOT(例:DataTable 的 header row、Calendar 的 grid、Carousel 的 track + arrow)

### Pure-wrapper(純行為 wrapper,無自己視覺)

CheckboxGroup / RadioGroup / FieldGroup(若建)

**共同約束**:
- 自己**無視覺 chrome**(無 bg / border / radius)——僅渲染 `role="group"` layout 容器 + 提供 context(`CheckboxGroupContext` 等)給 descendant 同步 state;視覺由 descendant(Checkbox / RadioGroupItem / SelectionItem)承載
- RadioGroup 註記:兼任 Field 家族「承載欄位值的互動控件」(見 `field-controls.spec.md`「哪些元件吃 `<Field disabled>` cascade」),有 display / empty mode 內容渲染,其 anatomy story 因此含 ColorMatrix / SizeMatrix
- spec 應明文「本元件無自有視覺 chrome」;純 wrapper 的 anatomy story 最小集 = `Overview` + `Inspector`

---

### 判斷新 composite 時的流程

寫新 composite spec 時先自問:
1. 這是浮層(elevation / Portal / dismiss session)嗎? → **Overlay-composite**
2. 這是頁面內多區塊 layout 嗎? → **Page-composite**
3. 這本身無視覺、只是 context / state wrapper 嗎? → **Pure-wrapper**

三題全否 → 應該是 Family 1/2/3/4 或 Self-contained primitive,而不是 composite。

---

## 允許的跨 Family 視覺對齊

Family 4 的 Input / Select 視覺對齊 Family 1 的 menu-item(高度、字體、icon size)——但兩個 family **各自 own SSOT**。這是「視覺對齊」非「結構繼承」。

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
| DescriptionList 值裡的頭像、Tag | 值的第一行(`1lh`) | `../../components/DescriptionList/description-list.spec.md`「標籤與值的對齊」 |
| Calendar 左欄第一列 ↔ 右邊工具列 | 工具列那一列 | `../../components/Calendar/calendar-parts.spec.md`「頂部對齊」 |

**例外只有兩個**:
1. **清單列有說明、而且前綴或列尾裝的東西比 24px 高**(大頭像、縮圖、欄位高的下拉、28 的角色鈕):前綴(與同一列的列尾、選項列的控件)對「名字 + 間距 + 說明」整塊的中線 —— `item-anatomy.spec.md`「24px 閾值對齊規則」(公式與「Avatar 尺寸選擇」)。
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
| `CHROME_UNBOUNDED_SLOT` / `ACTIONS_GROUP_SLOT` | `line-bleed-[var(--field-height-sm)]/[var(--surface-chrome-slot-h)]` | `../overlay-surface/overlay-surface.tsx` |
| `VALUE_TAG_LINE` | `line-bleed-[var(--tag-height-md)]`(錨線一行字) | `../../components/DescriptionList/description-list.tsx` |

- **呼叫處直接用底層、自己加版面小事**(撐滿寬、不縮、間距不是底層設定):Switch 開關格 `line-slot shrink-0`(欄位控件裡只對第一行的只有它;Checkbox / Radio 經 SelectionItem 跟前綴同一條線,不另開欄位控件預設)、Steps 水平連接線 `line-slot flex-1`、名字後面 / 行尾的小盒 `LINE_SLOT_BOX`(`line-slot shrink-0 gap-2`)。
- **同一條規則的內距版**:欄位內 Tag 的 `fieldTagInsetY`(錨線比 Tag 高、結果為正,寫成 padding)跟 `fieldTagInsetX` 成對,不併進溢出那一份。
- **量測**:各家族既有閘量中線(`row-suffix-first-line-invariant`、`data-table-invariants` I14、`overlay-header-title-area-invariant` / `overlay-header-actions-invariant`、`description-item-first-line-invariant`、`tag-field-vertical-inset`);底層展開值 = 換寫法前的式子、tailwind-merge 登記由 `scripts/tests/test-line-anchor-utilities.mjs` 守。

---

## Field Composition(不在 family 但相關)

`components/Field/field.spec.md` 描述 **form field composition pattern**——Field 容器如何包 Family 4 control + label + help。不同 scope 的 pattern(composition 非 element anatomy),不列入 4-Family。

---

## 新元件判斷流程

1. **垂直列表裡?** → Family 1(menu 容器)/ Family 2(頁面)——分界看容器;字是快速找還是閱讀另看說明那一行(`item-anatomy.spec.md`「兩種閱讀模式」)
2. **單行可點擊 / 可讀的 pill?** → Family 3(action trigger or data indicator)
3. **單行可編輯資料?** → Family 4(必須視覺對齊 Family 1)
4. **都不是?** → **停下討論**——新 family 還是 self-contained

`AGENTS.md` `# 4-Family Layout Model` 留每 session 導航；本檔 own 完整 taxonomy + 判斷流程 + Family 3 sub-profile + size pairing + consumers + exclusions。

---

## 視覺容器 breathing invariant(DS-wide canonical · 2026-04-22)

**規則**(rule · 必遵守):

> 任何**有明確視覺邊界的容器**(permanent `bg-*` / `border` / `shadow-*` 三者任一),**必有 inner padding**,不讓內容物(含 standalone card、pill、row、text 等任何 children)觸容器邊。例外:列有整列底色時,左右內距由列自己帶、容器給 0(`../overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」)。

**責任層**:**父容器(chrome)** — 子元件 `w-full` responsive 不變。

**為什麼責任在父容器**:
- 子元件不知道自己會住在哪個 chrome → 硬綁 max-w / margin 會破壞 responsive
- 父容器知道自己的視覺 policy(bg/border/shadow 都是它的決策)→ 天然 SSOT
- 子元件統一 `w-full` 扣掉父 padding 自動有 breathing

**建議值**(guide · 非 strict):

| Chrome 類型 | 建議 inner padding | 範例 |
|------------|------------------|------|
| 一般 chrome(Dialog / Sheet / Popover / Card body) | `--layout-space-loose`(16/24)/`--layout-space-tight`(12/16) | SurfaceBody 已 own canonical |
| 側邊 chrome(Sidebar / Drawer section) | `--layout-space-tight` 到 `--layout-space-loose` | 視深度 |
| Inline pill(Badge / Chip / Tag) | `px-1` / `px-2` | 對齊元件 size |
| Form field control wrapper | `--field-px`(12;Field family 的內距變數)| fieldWrapperStyles `px-[var(--field-px)]` |

Consumer 自建 chrome-like div 帶 bg/border/shadow 時,參考上表或就近取 `--layout-space-*` token。**具體值允許偏離,但 breathing 本身必存在**。

**世界級對照**(DS-wide 共識): <!-- @benchmark-unverified -->
- Material Design 3:`<mat-card-content>` 16dp / `<mat-dialog-content>` 24dp / Drawer section padding
- Polaris(Shopify):`<Page>` 16-20px / `<Card>` 16-20px / `<Modal>` 20px
- Atlassian:`<Box padding="space.200">` / `<ModalBody>` 24px / Drawer body padding
- Ant Design:`<Modal.Body>` 24px / `<Card.Meta>` inner padding
- Apple HIG:Inset Grouped list group 16pt inset / Card 內容 16pt
- Carbon(IBM):Tile / Modal 內容 16-32px padding

無反例 — 6 家一致在 chrome 層提供 inner padding 當 SSOT。

**反例(破圖)**:
- Consumer 自建 `<div className="bg-surface-raised rounded-lg">{rich FileItem list}</div>` **無 padding** → rich card w-full 貼父 div 邊,card rounded 貼父 rounded 視覺「卡在一起」
- Consumer 自建 `<div className="border rounded-md">{text}</div>` 無 padding → text 貼 border 邊,看似斷字
- Chrome primitive 被 override 拿掉 padding(`<SheetBody className="p-0">`)後塞 card 元件 → 同上

**Enforcement**:
- Chrome primitive(SurfaceHeader / SurfaceBody / SurfaceFooter / Input wrapper / Field wrapper)**已 own canonical padding**,繼續守 SSOT
- Consumer 自建的有視覺邊界 div → 無 write-time hook(`check_container_breathing.sh` 已 retired,檔存 `packages/design-system/ds-canonical/hooks/retired/`)
- 機械檢查走 audit dim 22「視覺容器 inner breathing」(design-system-audit SKILL)batch sweep:「consumer 自建 chrome 是否有 inner padding」

**與既有規則的關係**:
- `overlay-surface.spec.md` 「M11 state walk hover 檢查」第 3 條(content 在 hover bg 內 breathing)= 本規則的**應用層 instance**(hover bg 也算「permanent」在該 state 內),非獨立規則
- `ds-canonical/references/ui-dev-rules.md`「Padding source 分層規則」定 **padding 來源**(token / Tailwind / calc);本規則定 **padding 是否存在**(是 invariant)

---

## 相關

- `patterns/element-anatomy/item-anatomy.spec.md` — Family 1+2 row anatomy deep SSOT + runtime primitive(`<MenuItem>` canonical + `<ItemIcon>` / `<ItemAvatar>` / `<ItemLabel>` / `<ItemSuffix>` / `<ItemInlineAction>` slot components)
- `components/Button/button.spec.md` — Family 3 Pill anatomy SSOT
- `components/Field/field-controls.spec.md` — Family 4 Field control anatomy SSOT
- `AGENTS.md` `# 4-Family Layout Model` — 每 session signal 的 owner 導航

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `button.spec.md`
- `calendar.spec.md`
- `data-table.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `item-anatomy.spec.md`
- `overlay-surface.spec.md`
- `time-picker.spec.md`
