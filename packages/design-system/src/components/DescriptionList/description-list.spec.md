---
component: DescriptionList
family: composite
variants: {}
sizes: {}
traits:
  - isStructural
benchmark:
  - Ant Design Descriptions: github.com/ant-design/ant-design/tree/master/components/descriptions
  - Polaris DescriptionList: github.com/Shopify/polaris/tree/main/polaris-react/src/components/DescriptionList
  - GOV.UK Summary list: github.com/alphagov/govuk-frontend/tree/main/packages/govuk-frontend/src/govuk/components/summary-list
---


# DescriptionList 設計原則

唯讀 label + value 展示元件，用於呈現結構化的屬性資訊。HTML 語義固定為 `dl` + `dt` + `dd`，讓屬性名稱與值保有原生 definition-list 關係。

## 定位

- **是**：唯讀資訊展示（profile card 的欄位、detail panel 的屬性列表）
- **不是**：表單輸入——需要編輯的 label + value 用 Field 系統（Input / Select 等）

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **Profile / detail panel 的屬性列表**：使用者資料（Email / Phone / Role / Created at）
- **ProfileCard 的 info fields**：HoverCard 內的次要資訊展示
- **固定資訊展示**：產品規格、訂單明細、設定值（唯讀）
- **HTML 語義為 `dl` + `dt` + `dd`**：對 screen reader 明確表達「屬性-值」關係
- **只有一組 label + value 也可以用**(例:卡片底部只有一列「最後更新」)【AI 推導 2026-11-26,FIELD-VIEW 隨題小建議,user 點選「甲」時一併採用;2026-11-26 前這裡列在「何時不用」(「單組殺雞用牛刀」)】:一組照樣需要「屬性-值」語意、標籤次要色與空值「-」,手刻一組 label + value 等於在別處重做這三件事;`<dl>` 只放一組 `<dt>` / `<dd>` 是合法的 HTML。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 需要編輯的 label + value | `Field` 系統（`Input` / `Select` / `DatePicker` 等）| DescriptionList 是唯讀，編輯用 Field |
| 同一塊裡有就地編輯的值,其中幾個不能改(權限不足或永遠不能改) | 同一組 Field 裡的 `InlineEdit editable={false}`(`../InlineEdit/inline-edit.spec.md`「editable 閘」) | 不把不能改的值拆出去另放一塊;同一塊的值位置與字色一致,權限一換版面不跳(user 2026-12-08) |
| 整組按「編輯」才變表單的區塊(平常的樣子) | Field 層純顯示 `<Field mode="view">`(`../Field/field.spec.md`「閱讀情境」的「不變與邊界」) | 按下「編輯」後同一組欄位原地變成表單,平常與編輯中是同一組 Field;user 2026-11-25 FIELD-VIEW 點選「甲：欄位純顯示 (Recommended)」 |
| Table 式資料展示（多 row 相同結構）| `DataTable` | DescriptionList 是單實體屬性，Table 是多筆同結構 |
| 需要 cell 編輯的表格 | `DataTable` + inline edit | DescriptionList 無 cell 編輯 |

## 結構

- `DescriptionList`：外層 `dl`，vertical 模式為 CSS grid、horizontal 模式為 flex column
- `DescriptionItem`：一組 `dt`（label）+ `dd`（value），透過 context 知道當前 orientation 自動切 layout

## Orientation(2026-04-20 新增)

| orientation | Layout | 典型情境 | 世界級對照 |
|-----------|--------|---------|-----------|
| `vertical`(預設)| label 在上 / value 在下 | ProfileCard detail、sidebar 長 value(地址、bio) | 窄欄放不下左右兩欄時,上下堆疊讓長 value 有整行寬度可換行(Polaris DescriptionList 在 sm 以下也是上下堆疊,sm 以上才改左右、term 佔 25%)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DescriptionList/DescriptionList.module.css#L1-L22)、[來源](https://unpkg.com/@atlaskit/description-list/package.json)) |
| `horizontal` | label 左 / value 右對齊 | **file info panel / 訂單詳情 / settings summary**(短 value 的 metadata 列) | label 欄形成可掃描軸，value 保留較寬內容區 |

**判斷法**:
- value 預期長(多字、可能換行)→ vertical(讓 value 佔滿寬)
- value 短(檔名、日期、大小、類型)+ 強調 label↔value 對應 → horizontal

### divided(horizontal 專用)

每個 item 下方加 `border-b border-divider`,rows 之間有視覺格線。**長列表 / key 長度不一**時建議開;短列表(< 4 rows)或單一相似長度 keys 不需要。

```tsx
// 短 metadata 列,無需 divider
<DescriptionList orientation="horizontal">
  <DescriptionItem label="建立">2026-04-20</DescriptionItem>
  <DescriptionItem label="修改">2026-04-20</DescriptionItem>
</DescriptionList>

// 檔案資訊 — 多 row + key 長度不一 → divided 對齊格線
<DescriptionList orientation="horizontal" divided>
  <DescriptionItem label="檔名">Q1 財報分析.xlsx</DescriptionItem>
  <DescriptionItem label="類型">application/vnd.xlsx</DescriptionItem>
  <DescriptionItem label="大小">1.2 MB</DescriptionItem>
</DescriptionList>
```

## Typography（閱讀模式）

層級靠色彩區分，不靠字體大小。Token 為 SSOT（具體 px / 色值由各 token spec 定義，本 spec 不硬寫）：

- **label (dt)**：`text-body` + `text-fg-secondary`(與 DataTable 表頭、閱讀情境的 FieldLabel 同色;同色清單住 `../../tokens/color/color.spec.md` `text-fg-secondary` 用途列)
- **value (dd)**：`text-body` + `text-foreground`
- 兩者行高均為 1.5（閱讀模式）

## 標籤與值的對齊(horizontal;2026-12-16)

**規則**:horizontal 的一列裡,標籤第一行與值第一行內容的中線在同一條錨線上 —— 錨線 = 文字一行(1lh)的中線,值以什麼開頭都一樣(字、人員的頭像、多人頭像、Tag、一組 Tag)。值是字時兩邊同一條基線;值以頭像 / Tag 開頭時,頭像 / Tag 置中在值的第一行,不把標籤往下拉,也不撐高那一行。

**依據**(三個既有正本;本段只把錨高換成文字行):

- `../Field/field.spec.md`「Control area:Inline vs Block」:「**核心原則:無論哪一種,「control 第一行內容的中線」都錨在 `field-height/2`**」—— Field 有欄位框,錨線是欄位高的一半;DescriptionList 沒有欄位框,錨線就是文字行本身(1lh 的一半)。
- `../../patterns/element-anatomy/item-anatomy.spec.md`「名字後面與行尾限 24px 高;列尾可以比 24 高」:「它們是一行高的盒子(24 的鈕溢出、不撐高那一行)」;實作是 `item-anatomy.tsx` 的 `LINE_SLOT_BOX`(`h-[1lh]` + `items-center`)。
- PersonDisplay 的頭像:`../PeoplePicker/person-display.tsx` 把頭像包在 `ItemPrefix`(item-anatomy 的一行高盒子,同檔「Prefix 垂直對齊」:「所有 row primitives 的 outer flex 用 **`items-start`**」),頭像置中在第一行、上下外凸。
- 原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」;本節的錨線 = 值的第一行(`1lh`)。
- Field 的第一排錨點規則:`../Field/field.spec.md`「**B. Block control**」「多行群組無整體中線,錨點 = 第一個 item 第一行中線在 `field-height/2`」;Tag 那一條在 `../Field/field-wrapper.tsx` `fieldTagInsetY`:「第一行 tag 的 y 因此恆等於單行時的 y,切換 wrap 不位移」—— 單排、換行是同一條規則,不分兩種寫法(DataTable 格內的 Tag 列 `nakedCellTagAreaInsetView` 也是這條,錨高是格子的第一行)。

**做法(住 `description-list.tsx`)**:

1. 列用 `items-start`:dt 與 dd 同字級同行高(上一段「兩者行高均為 1.5」),兩邊第一行從同一個頂開始,值是字就同一條基線。
2. 值以頭像開頭:值自己的元件已經把頭像包成一行高的盒子(上面第三條),本元件不另外處理。`MultiPersonDisplay`(頭像疊)的根是行內盒:沒有字的行內盒照基線放,頭像的底會坐在字的基線上、那一行多出字母下伸那一截(修前實測比純文字列高 6.5px = 下伸 5 + 頭像溢出格子 1.5),所以它自己靠行頂(`../PeoplePicker/person-display.tsx` 根元素 `align-top`,同 LinkInput 連結的寫法;父層是 flex / grid 時不起作用),一行高的頭像疊剛好佔滿第一行、不撐高。
   - 頭像直接放(`Avatar` 本身當值,沒包在一行高盒子裡)、評分星列直接放(`Rating` 本身當值):兩者都是沒有字的行內盒,外框自己靠行頂(`../Avatar/avatar.spec.md`「放進一行字裡」、`../Rating/rating.spec.md`「Size」),本元件再照第 3 點同一條式子上下各收 (1lh − 盒高)/2 —— 置中在值的第一行、列高等於純文字列,任何直徑 / 星高都收:比一行矮的結果為正、比一行高的為負,都不撐高那一行(`description-list.tsx` `VALUE_AVATAR_LINE`、`VALUE_RATING_LINE`)。盒高讀元件自己寫在外框上的值:頭像 `--avatar-size`(直徑;`size` 是任意數字,本元件不列直徑)、星列 `--rating-star-size`(星高)。修前(0.1.0-beta.168 BL-642 / BL-609 實量):24 的頭像照基線放,列比純文字列高 8px、頭像中線比標籤那一行低 1.5px;只收 20 / 24 時,預設 32 的頭像列高多 11px、中線低 5.5px,40 的多 19px、低 9.5px;星高 24 的評分星列列高多 3px、中線低 1.5px。只認元件自己的標記:頭像的 `data-avatar-size`、星列的 `data-rating-stars`(唯讀精簡版有字、照字的基線放,不帶);只在 horizontal 的值裡生效。
3. 值是 Tag(一個,或一組):照上面第四條的第一排錨點規則,錨高換成文字一行(本元件沒有欄位框,不減框)—— Tag 靠行頂、上下各收 (1lh − Tag 高)/2:第一排中線落在那一行的中線上、其後往下長;只有一排時結果就是置中、列高等於純文字列,換行時群組上緣外凸、下緣同樣收回。Tag 比一行高,結果為負,所以收的是外距(`description-list.tsx` `VALUE_TAG_LINE`)。字的值套同一條式子得 0(錨高 = 一行字高),就是第 1 點。
   - 一個 Tag = dd 底下直接放的 Tag(行內盒,靠行頂 = Field 的 `items-start`);一組 = dd 底下直接裝 Tag 的容器(consumer 寫的 `flex flex-wrap gap-1`;DS 沒有 TagGroup 元件),收在容器上,排與排之間照 `../Tag/tag.spec.md`「圓角與間距」:「Tag 與 Tag 之間：`gap-1`（4px）」,換行後仍是 4px。不收在每個 Tag 身上 —— 那樣換行後上下排只剩 1px,違反 Tag 的 4px。
   - Tag 高取 md:值是 text-body,`../Tag/tag.spec.md`「Tag md pair Field md(text-body 14px)」。Tag 元件本身與 consumer API 不變;只認 Tag 自己的標記 `data-tag-root`;只在 horizontal 的值裡生效,vertical、DataTable、item 列裡的 Tag 不受影響。

**不用 `items-baseline` 的理由**:flex 容器沒有子項參與基線對齊時,取第一個子項的基線;第一個子項裡沒有字(頭像、圖示),基線就以它的盒底合成。`PersonDisplay`(頭像 + 名字)當值時,列的基線變成頭像底,標籤被拉到比人名低 6.5px(2026-12-16 實測,下游回報「約 6px」)。

**對照(參考,不是依據)**:三家都讓標籤與值從列頂開始,沒有一家用基線對齊整列;第三家的 Tag 自己用上下負 margin(`margin-top: -2px`、`margin-bottom: -3px`)不撐高容器([來源](https://github.com/alphagov/govuk-frontend/blob/06ed254b9fb22a71b5e11343f4c15251040c74ce/packages/govuk-frontend/src/govuk/components/tag/_mixin.scss#L55-L62)),與上面第 3 點同一個收法(本 DS 收在群組、不收在 Tag)。

| 系統 | 標籤與值怎麼排 | 一手來源 |
|---|---|---|
| Ant Design Descriptions | 一組 label / content 的容器 `display: 'flex'`,沒寫 `alignItems`(預設 stretch,兩個子項都從頂開始);外層格 `verticalAlign: 'top'` | [來源](https://github.com/ant-design/ant-design/blob/5cb766ba5f5f35b564eac7506be4e63ff8dac573/components/descriptions/style/index.ts#L214-L228) |
| Polaris DescriptionList | sm 以上 `display: flex; flex-wrap: wrap; align-items: flex-start;` | [來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DescriptionList/DescriptionList.module.css#L6-L10) |
| GOV.UK Summary list | key / value / actions 都 `display: table-cell` + `vertical-align: top`;原始碼註解寫明理由是讓 Tag 這類多行行內盒不讓同列其他格的基線位移(「don't cause the text baseline to shift」) | [來源](https://github.com/alphagov/govuk-frontend/blob/06ed254b9fb22a71b5e11343f4c15251040c74ce/packages/govuk-frontend/src/govuk/components/summary-list/_mixin.scss#L53-L67) |

**疊加組合(M5)**:divided(開 / 關)只在列的上下加同一段內距與底線,dt / dd 一起位移,不改下表任何一格;換行只發生在值(`break-all`),標籤對值的**第一行**。

| 值的開頭 | 例 | 值一行 | 值兩行以上 |
|---|---|---|---|
| 字 | 日期、檔名、描述 | 同一條基線(0px) | 標籤對第一行,第二行往下長 |
| 頭像(包在一行高盒子裡,item-anatomy `ItemPrefix`) | `PersonDisplay`(頭像 + 名字)、`MultiPersonDisplay`(頭像疊) | 頭像置中在第一行,名字與標籤同一條基線(0px),列高 = 純文字列 | 同左,頭像留在第一行 |
| 頭像 / 評分星列直接放(任何直徑、星高) | 只放一個 `Avatar`(負責人只顯示頭像)、只放一個 `Rating`(滿意度) | 置中在第一行(0px),列高 = 純文字列 | 不換行(一個頭像 / 一列星) |
| Tag md / lg(一個或一組) | 狀態、優先級、標籤 | 第一排中線對標籤那一行(0px),列高 = 純文字列 | 一組換行:排距 4px,只有第一排對標籤;群組下緣收回,不壓到下一列 |

**邊界**:

- 收的量照 Tag md 算;值裡放 Tag sm(20px,字級 caption)中線會比標籤那一行高:一組裡 2px、單一個 4.7px(單一個的 1lh 取 Tag 自己的 caption 行高;2026-12-16 實測)。值的 Tag 照 tag.spec 用 md。
- 照上面第 3 點收的只有兩種:Tag 是 dd 的直接子項(一個;夾在一段文字裡也算),或 dd 底下直接裝 Tag 的區塊容器(一組,`div` / `flex`)。行內的 `<span>` 包 Tag、或再多包一層,那一行照一般文字行被 Tag 撐高 3px、第一排比標籤低 1.5px(2026-12-16 實測:直接放、夾在字裡、`div` 包一層都是列高差 0 / 中線差 0;`span` 包一層、`span` 或 `div` 包兩層都是 +3px / 1.5px)。
- 幾個 Tag 直接並排在 dd 裡(沒有 `gap-1` 容器)而換行:每個 Tag 各自收,上下排之間沒有 4px —— 照 tag.spec 用 `gap-1` 容器。

**量測**:瀏覽器閘 `scripts/gates/browser/description-item-first-line-invariant.mjs` 量展示頁「工單詳情」每一格(純文字 / 兩行描述 / 人員 / 多人頭像 / 直接放的頭像 / 帶圖示 Tag / 不帶圖示 Tag / 同一排兩個 Tag / 換成多排的一組 Tag),另插直接放的頭像 20 / 32 / 40 與評分星列 sm / md(取自 Avatar、Rating 自己的尺寸對照頁的真元件,量具自己插、不改範例),divided 開與關各一次:標籤與值第一行的字基線差 ≤ 0.5px,值以頭像或星列開頭時它的中線與標籤第一行中線差也 ≤ 0.5px;值以頭像或星列開頭的列(人員、多人頭像、直接放的頭像與星列)與只有一排 Tag 的列,列高與純文字列差 ≤ 0.5px;換行的一組 Tag 排距與 4px 差 ≤ 0.5px,最後一排下緣不超過自己這一列的下緣。
## 間距

### Vertical orientation

- **label → value**(同 item 內):`--item-gap-label-desc-reading` token(2px)——極小間距,視覺上 label 與 value 緊密配對
  - 2px 量到值第一行畫出來的東西的頂:字是行框的頂,頭像 / Tag 是它自己的盒頂。
- **值以比一行高的頭像開頭**:`PersonDisplay` / `MultiPersonDisplay` 把頭像包在一行高的格子裡(`ItemPrefix`),md / lg 頭像 24px 比一行字(21px)高,在格子裡上下各溢出 1.5px(`../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」)。上面那一截不得吃掉標籤 → 值的 2px:值的第一個子項以這種格子開頭時,那一項往下推上溢出量 (24px − 1lh)/2(`description-list.tsx` `VALUE_PREFIX_TOP`)—— 頭像頂到標籤行框仍是 2px,值那一行仍是一行字高、不撐高,下面那一截落在 item 之間的間距裡。
  - 直接放進 dd 的 Tag 與頭像是行框裡的行內盒,靠行頂(`description-list.tsx` `VALUE_INLINE_TOP`):頂在 2px,值那一格的高 = 它本身的高(Tag、頭像都是 24px),底下不多出照基線放時字母下伸那一截(修前帶圖示 Tag 25px、頭像 29px)。不像水平那樣上下收(vertical 不套 `VALUE_TAG_LINE`):上面那一截會吃掉標籤 → 值的 2px。一組 Tag 的容器是區塊盒,不在行框裡。
  - 只認值的第一個子項,而且它的第一個子項就是一行高格子、格子裡是 24px 頭像;sm 頭像 20px 比一行矮、不溢出。外面再包一層的照一般排法(頭像頂離標籤行框只剩 0.5px)。
  - 量測:瀏覽器閘 `scripts/gates/browser/description-item-first-line-invariant.mjs` 量展示頁「費用申請單」每一格(人員 / 多人頭像疊 / 帶圖示 Tag / 不帶圖示 Tag / 純文字 / 兩行描述),另插一格直接放進 dd 的頭像(量具自己插、不改範例):標籤行框底到值第一行的頂與 2px 差 ≤ 0.5px;值以頭像開頭的兩格(人員、多人頭像疊),值那一行(值的第一個子項,不含往下推的那一截)的高與一行字差 ≤ 0.5px;值是 Tag 或頭像的格,dd 底比值裡頭像 / Tag 的底多出的那一截 ≤ 0.5px。
- **items 之間垂直 gap**:`gap-y-[var(--layout-space-tight)]`——density-aware,跟隨系統密度設定
- **columns 之間水平 gap**:`gap-x-4`(16px)

### Horizontal orientation(divided=false)

- **items 之間垂直 gap**:`mb-[var(--layout-space-tight)]` per item(last:mb-0)——density-aware,等同 vertical 的 items gap
- label ↔ value 水平距離:`justify-between` + `gap-4`(最小 16px,content 之間拉開)

### Horizontal orientation(divided=true)

- 每個 item `py-[var(--layout-space-tight)]`(density-aware,形成 cell-like row 高度);**最後一個 item 不帶下內距**(`last:pb-0`,同不分隔模式的 `last:mb-0`),底部由容器給 —— 最後一列沒有底線,下方就是容器底,同一段距離只由一層給(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 核心句)。第一個 item 的上內距不動(FileViewer「檔案資訊」標題 → 第一列 = 列 → 列靠它)
- 每個 item 底部 `border-b border-divider`,`last:border-b-0`——row 之間視覺格線,key 長度不一時易於對齊掃描
- **何時開 divided**:長列表(≥ 4 rows)/ key 長度差異大(短 vs 長 label 並排易顯亂) → divided 可對齊格線;短列表(< 4 rows)且 key 長度相近 → 不需 divided(border 反而噪音)
- **使用判準**:divided 適用需要逐列掃描與明確 row boundary 的 file info / settings 表面；單一短清單不為裝飾而強加 divider

## Props

### `orientation`:vertical / horizontal

見上「Orientation」段。

### `divided`:horizontal 專用 row divider

見上「divided」段。

### `cols`:grid 欄數(vertical 才生效)

| 值 | 用途 |
|---|---|
| `1`(預設)| 垂直堆疊,適合窄容器(ProfileCard、sidebar detail)|
| `2` | 兩欄並排,適合中等寬度(ProfileCard info fields)|
| `3` | 三欄,適合寬容器(detail panel)|

Horizontal 模式永遠單欄(label + value 排列就是橫向,不再有欄概念)。

## Section heading 模式(consumer pattern)

consumer 要在 DL 上方加 section heading(「基本資料」/「團隊資訊」等)時,**heading → first-item 的 gap 必須等於 item → item 的 gap**(都走 `var(--layout-space-tight)` density-aware token):

```tsx
<div>
  <h3 className="text-h6 font-medium mb-[var(--layout-space-tight)]">基本資料</h3>
  <DescriptionList>
    <DescriptionItem label="姓名">Ada Chen</DescriptionItem>
    <DescriptionItem label="Email">ada.chen@example.com</DescriptionItem>
  </DescriptionList>
</div>
```

**為什麼相等**(Gestalt proximity canonical):heading 與下方 items 的關係是「擁有 / 歸屬」—— 相同距離讓視覺上 heading 與 items 形成一個群組。若拉大 gap(例 `mb-4`),heading 看似與 items「分離」,失去歸屬感;若縮小 gap(例 `mb-0`),heading 與 items 黏在一起無呼吸([來源](https://www.nngroup.com/articles/gestalt-proximity/))。

Heading 與第一個 item 的 gap 使用同一 section rhythm，不另開一個只供 heading 的距離 tier；確切 token 由本元件 source 擁有。

與 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題區 → 內容」同一個答案(2026-11-11;2026-11-17 起該規則照順序問三題):區段標題就是這份清單的名字,那個位置只可能放這一份清單 = 第 2 題 → tight;本段的「等於 item 間距」是同一件事從清單內部看的說法,不是另一條規則。同一份 DescriptionList 放在表單精靈的某一步(例:TreeView 展示「步驟引導」的核對資料)時,先問的第 1 題是精靈那種版型 → 照整個精靈的 `loose`,不是本段。

**Heading typography 建議**:`text-h6 font-medium text-foreground`(語義標題用 h3 + text-h6 —— 14px,與 item label 同大,字重是唯一的強調;`../../tokens/typography/typography.spec.md`「同尺寸但不同角色的選法」14px 列),不放大 / 換色。

**常見誤解**:(1)「DL label 視覺像 FieldLabel 就拿來排表單」— `dl` 無 `<label for>` 對 input 的綁定,編輯場景一律 Field(見禁止事項第 1 條);(2)「section heading 是 DL 內建 prop」— heading 是 consumer pattern(DL 無 heading prop),需要分組時 consumer 自包並遵守上方 gap 規則。

---

## vs Field 系統

| | DescriptionList | Field |
|---|---|---|
| 用途 | 唯讀展示 | 表單輸入（含 read-only mode） |
| 語義 | `dl/dt/dd` | `label` + input control |
| 互動 | 無 | 輸入、驗證、提交 |
| 密度感知 | 垂直 gap 跟隨 layout-space | 高度、padding 跟隨 ui-size |

---

## 禁止事項

- ❌ 不要把 DescriptionList 拿來做 Form field label——表單需要編輯的 label + control 對應關係由 `Field`(含 `FieldLabel`)承載;DL 是唯讀 `<dl>` 語意,沒有 `<label for>` 對 input 的綁定
- ❌ 不要在同一資料卡內混用 Field 和 DescriptionList——同一 section 的 label / value 語意必須一致,否則 screen reader 會讀出混淆的 term/description 對話。要編輯用全 Field,要唯讀全 DL
- ❌ 不要用 DescriptionList 展示多筆同結構資料(使用者清單、訂單清單)——DL 是單實體屬性列表,多筆用 `DataTable`
- ❌ 不要在 `<dt>` / `<dd>` 內嵌互動元件(Button / Input)——DL 是 `<dl>` 唯讀語意,塞互動會破壞 SR 敘事流;需要互動改用 Field 或 action row
- ❌ 不要覆寫 label / value typography token(例改 `<dt>` 成 `text-heading-sm`)——DL 層級靠色彩區分不靠 size,改 size 會破壞「屬性-值」對應感

---

## 無障礙

- **語意 HTML**:外層 `<dl>`,每組內 `<dt>` 為 term、`<dd>` 為 description——screen reader 會讀成「term X, description Y」對話,明確表達屬性-值關係
- **DT / DD 配對**:每個 `<dt>` 必須有對應的 `<dd>`(不可孤立),否則 SR 敘事會中斷;元件內建一組 `DescriptionItem` 強制配對,不分開暴露 `<dt>` / `<dd>` primitive
- **空值呈現**:value 空(`children` 沒傳、`null` / `undefined` / `false`、空字串或只有空白)時**元件自動顯示**半形 hyphen `-`(對齊 Field `EMPTY_DISPLAY` DS-wide 空值符號,2026-07-08 user 拍板,原話見 `../Field/field-controls.spec.md`「null / undefined 值」〔UD-J35〕;符號取 `../Field/field-wrapper.tsx` 的 `EMPTY_DISPLAY`,不另寫一份;**不經** `../Field/field-context.ts` `useFieldEmptyDisplay()` —— 那支是 Field 控件的分流,在可編輯表格格子裡回空白,DescriptionList 放進格子開出來的浮層(人員格 → 名片)時 context 會穿過 Portal,經它取就會畫成空白),consumer 不用自己傳 `-`;`0` 與其他 ReactNode 照原樣畫。色同 value `text-foreground`(「-」是不可編輯供檢視的值,非 placeholder 提示,2026-07-09 user 拍板,原話見 `../Field/field-controls.spec.md`「null / undefined 值」〔UD-J02〕)。【AI 推導 2026-11-26,FIELD-VIEW 隨題小建議,user 點選「甲」時一併採用;2026-11-26 前是 consumer 自行傳入 `<span className="text-foreground">-</span>`,元件不 normalize —— 不同 consumer 會漏傳或改用別的字,例 `../FileViewer/file-viewer.tsx` 的檔案類型欄自己寫 `|| '-'`,已改成交給元件】**a11y known follow-up**:裸 `-` SR 敘事弱(半形連字號多被 SR 略過),宜補 `<span className="sr-only">無資料</span>` 或 `aria-label`,比空 `<dd>` 更明確
- **多欄 `cols > 1`**:視覺為 grid 欄位,但 DOM 順序為 item 順序——SR 仍依 DOM 敘事(term1 → desc1 → term2 → desc2),不依視覺欄位;設計時確保 DOM 順序符合語意分組
- **長值換行**:horizontal 模式的 value(`<dd>`)以 `break-all min-w-0` 處理,讓 URL / ID 等無空白長字串能斷行,避免撐破單列;vertical 模式 value 佔滿整欄寬,自然流文字依字詞換行(不強制單行 truncate,長內容保留可讀完整性)。若 vertical 模式需展示無空白長字串(連續英數 token),由 consumer 自行於該 value 加 `break-all`
- **列表識別**:預設 `<dl>` 有部分瀏覽器 SR 不視為 list,若需明確 list 語意,DL 根容器可搭配 `role="list"` + `<div role="listitem">`(目前預設不加,保留標準 `<dl>` 語意,consumer 可自行加 role 覆蓋)

---

## 為何無 ColorMatrix / SizeMatrix

DescriptionList 是**唯讀 label / value 資料呈現**(非互動 / 非 variant 驅動):

- **有 Inspector**:DL 雖唯讀,但有 layout prop 可即時切換——`Inspector` story 暴露 `cols`(1 / 2 / 3)/ `orientation`(vertical / horizontal)/ `divided` 三個 prop 的 Controls,在 Storybook 裡直接切換看結果。`orientation` 與 `divided` 是 `ColsMatrix`(只示範 cols)沒涵蓋的維度。
- **無 ColorMatrix**:DL 固定 semantic token(label `text-fg-secondary` / value `text-foreground`),無自己的色彩變體,dark mode 由 semantic token 自動切換。加 color variant 不符語意(DL 是資訊展示,非狀態載體)。
- **無 SizeMatrix**:DL 無 size prop——垂直間距隨 `layout-space` token 感知 density(見「間距」段),但 label / value typography 走 reading mode 固定 tier,不提供 sm / md / lg 變體。不同 density 由 token 自動處理,非 prop 切換。

對應 anatomy story(實際 5 個,對齊 6-canonical 結構;ColorMatrix / SizeMatrix N/A):`Overview`(anatomy + typography + 間距) + `Inspector`(Controls 即時切 `cols` / `orientation` / `divided`) + `ColsMatrix`(元件特有 1 / 2 / 3 欄對照) + `StateBehavior`(空值 `-` / 長值 / 多行 / ReactNode value) + `Accessibility`(`dl/dt/dd` 語意 + 無互動說明)。

---

## 邊界案例

- **Disabled(action cell)**:DescriptionList 主體為唯讀資料呈現,本身無 disabled state。**dd 內互動內容 canonical(2026-07-04 Q9 拍板,三處立場收斂)**:操作型互動(Button / Input)**禁止**(見「禁止事項」— 需要動作 → Field read-only / inline-edit / action row / 卡片 header action);展示 / 導覽型 ReactNode(Tag / Badge / **Link**)**允許**,Link 自行 own disabled,DL 不干預。對齊 Polaris(`description: React.ReactNode` + 純敘述範例)/ Ant(動作放 `extra`「The action area of the description list」,不放 dd)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DescriptionList/DescriptionList.tsx#L10-L12)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/descriptions/index.en-US.md?plain=1#L90))。
- **Loading**:DL 非 async surface,無 loading prop。若 page-level data 載入中,consumer 應在 DL 外層用 `<Skeleton>`(每組 dt/dd 對應一條 skeleton line)取代;DL 本體不渲染 loading state。
- **Empty(no items / empty value)**:no items → consumer 應 conditional 渲 `<Empty>` 取代 DL,不渲空 `<dl>`(SR 會讀「empty list」造成混淆);individual value 空 → 元件自動顯示半形 `-`(hyphen,對齊 Field `EMPTY_DISPLAY`,2026-07-08 user 拍板〔UD-J35〕;色同 value `text-foreground`,2026-07-09;規則與「空」的範圍住「無障礙」段「空值呈現」)。
- **長 label / 長值**:horizontal 模式 label(`dt`)`shrink-0` 不收縮、不截斷,value(`dd`)`break-all min-w-0` 斷行吸收擠壓;vertical 模式兩者佔滿欄寬自然換行。無空白長字串(URL / ID)詳「無障礙」段「長值換行」。
- **Dark mode**:走 semantic token(`text-fg-secondary` / `text-foreground`)自動 adapt。
- **Density**:垂直 gap 隨 `layout-space` token density-aware(見「間距」段),typography fixed reading mode tier 不變。

---

## 相關

- `../Field/field.spec.md` — 表單輸入（需要編輯的對應元件）
- `../DataTable/data-table.spec.md` — 多筆同結構資料（table 對應）
- `../ProfileCard/profile-card.spec.md` — ProfileCard info fields 的消費者
- `../../tokens/layoutSpace/layoutSpace.spec.md` — 垂直 gap 的 density 感知 token

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
- `field.spec.md`
- `item-anatomy.spec.md`
- `profile-card.spec.md`
