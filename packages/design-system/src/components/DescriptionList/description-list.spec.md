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
- **只有一組 label + value 也可以用**(例:卡片底部只有一列「最後更新」;AI 推導,2026-11-26 user 點選「甲」時一併採用):一組照樣需要「屬性-值」語意、標籤次要色與空值「-」,手刻等於在別處重做這三件事;`<dl>` 只放一組 `<dt>` / `<dd>` 是合法的 HTML。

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

每個 item 下方加 `border-b border-divider`,rows 之間有視覺格線。**何時開**:檔案資訊 / 設定這類逐列查的 → 開;其餘 ≥ 4 列或標籤長短差很多 → 開;否則不開。

```tsx
// 短 metadata 列,無需 divider
<DescriptionList orientation="horizontal">
  <DescriptionItem label="建立">2026-04-20</DescriptionItem>
  <DescriptionItem label="修改">2026-04-20</DescriptionItem>
</DescriptionList>

// 檔案資訊 — 逐列查 → divided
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

**規則**:horizontal 的一列裡,標籤第一行與值第一行內容的中線在同一條錨線上 —— 錨線 = 文字一行(1lh)的中線,值以什麼開頭都一樣(字、人員的頭像、多人頭像、Tag、一組 Tag)。值是字時兩邊同一條基線,字級不同(例:總計用 `text-h4`)也照基線;值以頭像 / Tag 開頭時,頭像 / Tag 置中在值的第一行,不把標籤往下拉,也不撐高那一行。

**依據**:原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」。本節只把錨高從 Field 的欄位高換成文字行(DescriptionList 沒有欄位框);Tag 換行時對第一排,也照 `../Field/field.spec.md`「**B. Block control**」的第一排錨點規則。

**做法(住 `description-list.tsx`)**:

1. 標籤與值都以字開頭(Tag 裡的字也算):列用 `items-baseline`,值放大或縮小都在同一條基線。其中一邊的第一個東西是圖示、圖片或頭像(帶圖示 / 頭像的 Tag 也算):列用 `items-start` —— dt 與 dd 同字級同行高(上一段「兩者行高均為 1.5」),兩邊第一行從同一個頂開始(`description-list.tsx` `ROW_ALIGN`)。
2. 值以頭像開頭:`PersonDisplay` 自己已經把頭像包成一行高的盒子(item-anatomy `ItemPrefix`),本元件不另外處理。`MultiPersonDisplay`(頭像疊)的根是沒有字的行內盒,照基線放會多出字母下伸那一截,所以它自己靠行頂(`../PeoplePicker/person-display.tsx` 根元素 `align-top`)。
   - 頭像直接放(`Avatar` 本身當值)、評分星列直接放(`Rating` 本身當值):兩者的外框自己靠行頂(`../Avatar/avatar.spec.md`「放進一行字裡」、`../Rating/rating.spec.md`「Size」),本元件再照第 3 點同一條式子上下各收 (1lh − 盒高)/2 —— 置中在值的第一行、列高等於純文字列,任何直徑 / 星高都收:比一行矮的結果為正、比一行高的為負,都不撐高那一行(`description-list.tsx` `VALUE_AVATAR_LINE`、`VALUE_RATING_LINE`)。盒高讀元件自己寫在外框上的值:頭像 `--avatar-size`(直徑;`size` 是任意數字,本元件不列直徑)、星列 `--rating-star-size`(星高)。只認元件自己的標記:頭像的 `data-avatar-size`、星列的 `data-rating-stars`(唯讀精簡版有字、照字的基線放,不帶);只在 horizontal 的值裡生效。
3. 值是 Tag(一個,或一組):字開頭的 Tag 坐在字的基線上,標籤、Tag 裡的字、旁邊的字同一條線;帶圖示 / 頭像的 Tag 靠行頂。比一行高的 Tag(md / lg)上下各收 (1lh − Tag 高)/2:第一排中線落在那一行的中線上、其後往下長;只有一排時結果就是置中、列高等於純文字列,換行時群組上緣外凸、下緣同樣收回。Tag 比一行高,結果為負,所以收的是外距(`description-list.tsx` `VALUE_TAG_LINE`)。
   - 一個 Tag = dd 底下直接放的 Tag(行內盒);一組 = dd 底下直接裝 Tag 的容器(consumer 寫的 `flex flex-wrap justify-end gap-1`:值靠右,換行後每一排也靠右;DS 沒有 TagGroup 元件),收在容器上,排與排之間照 `../Tag/tag.spec.md`「圓角與間距」:「Tag 與 Tag 之間：`gap-1`（4px）」,換行後仍是 4px。不收在每個 Tag 身上 —— 那樣換行後上下排只剩 1px,違反 Tag 的 4px。
   - 收的量照 md:值是 text-body,`../Tag/tag.spec.md`「尺寸」md 那一列;sm 比一行矮,不收。Tag 元件本身與 consumer API 不變;只認 Tag 自己的標記 `data-tag-root`、`data-tag-text`,sm 認它的字級;只在 horizontal 的值裡生效,vertical、DataTable、item 列裡的 Tag 不受影響。

**圖開頭的列不用 `items-baseline` 的理由**:第一個子項裡沒有字(頭像、圖示)時,flex 容器的基線以它的盒底合成;`PersonDisplay`(有照片的頭像 + 名字)當值時,標籤會被拉到比人名低 6.5px(2026-12-16 實測)。Ant Design Descriptions([來源](https://github.com/ant-design/ant-design/blob/5cb766ba5f5f35b564eac7506be4e63ff8dac573/components/descriptions/style/index.ts#L214-L228))、Polaris DescriptionList([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DescriptionList/DescriptionList.module.css#L6-L10))、GOV.UK Summary list([來源](https://github.com/alphagov/govuk-frontend/blob/06ed254b9fb22a71b5e11343f4c15251040c74ce/packages/govuk-frontend/src/govuk/components/summary-list/_mixin.scss#L53-L67))也都讓標籤與值從列頂開始,沒有一家用基線對齊整列。反過來,兩邊都是字時不從頂開始:大字的行高跟著變高,標籤會比它高(`text-body-lg` 2px、`text-h4` 4px、`text-h3` 8px,2026-12-24 實測)。

**疊加組合(M5)**:divided(開 / 關)只在列的上下加同一段內距與底線,dt / dd 一起位移,不改下表任何一格;換行只發生在值(`break-all`),標籤對值的**第一行**。

| 值的開頭 | 例 | 值一行 | 值兩行以上 |
|---|---|---|---|
| 字(任何字級) | 日期、檔名、描述、放大的總計 | 同一條基線(0px) | 標籤對第一行,第二行往下長 |
| 頭像(包在一行高盒子裡,item-anatomy `ItemPrefix`) | `PersonDisplay`(頭像 + 名字)、`MultiPersonDisplay`(頭像疊) | 頭像置中在第一行,名字與標籤同一條基線(0px),列高 = 純文字列 | 同左,頭像留在第一行 |
| 頭像 / 評分星列直接放(任何直徑、星高) | 只放一個 `Avatar`(負責人只顯示頭像)、只放一個 `Rating`(滿意度) | 置中在第一行(0px),列高 = 純文字列 | 不換行(一個頭像 / 一列星) |
| Tag md / lg(一個或一組) | 狀態、優先級、標籤 | 第一排中線對標籤那一行(0px),列高 = 純文字列 | 一組換行:排距 4px,只有第一排對標籤;群組下緣收回,不壓到下一列 |
| Tag sm(一個或一組) | 跟別處一樣用小標籤的狀態 | 字對字(0px),列高比純文字列多不到 1px | 同左,只有第一排對標籤 |

**邊界**:

- 帶圖示 / 頭像的 Tag sm 從頂開始,標籤比 Tag 的字低不到 2px;值的 Tag 照 tag.spec 用 md 就是 0px。
- 照上面第 3 點收的只有兩種:Tag 是 dd 的直接子項(一個;夾在一段文字裡也算),或 dd 底下直接裝 Tag 的區塊容器(一組,`div` / `flex`)。行內的 `<span>` 包 Tag、或再多包一層,那一行照一般文字行被 Tag 撐高 3px,Tag 帶圖示時第一排再比標籤低 1.5px。
- 放大的字前面有圖示時照頂對齊,標籤比字高(`text-h4` 4px);圖示放字後面就照基線。產品自己包的元件裡,字要有自己的元素(`<span>`)才認得出字在前面。
- 幾個 Tag 直接並排在 dd 裡(沒有 `gap-1` 容器)而換行:每個 Tag 各自收,上下排之間沒有 4px —— 照 tag.spec 用 `gap-1` 容器。

**量測**:瀏覽器閘 `scripts/gates/browser/description-item-first-line-invariant.mjs` 量展示頁「工單詳情」每一格(另插放大的總計、圖示加字、小的 Tag、直接放的頭像 20 / 32 / 40 與評分星列 sm / md),divided 開與關各一次:標籤與值第一行的字基線差 ≤ 0.5px;Tag 裡的字與旁邊的字基線差 ≤ 0.5px;頭像 / 星列與標籤第一行的中線差、頭像 / 星列 / 單排 Tag 的列高與純文字列差,也都 ≤ 0.5px;換行的一組 Tag 排距與 4px 差 ≤ 0.5px,最後一排下緣不超過自己這一列的下緣。

## 間距

### Vertical orientation

- **label → value**(同 item 內):`--item-gap-label-desc-reading` token(2px)——極小間距,視覺上 label 與 value 緊密配對
  - 2px 量到值第一行畫出來的東西的頂:字是行框的頂,頭像 / Tag 是它自己的盒頂。
- **值以比一行高的頭像開頭**:`PersonDisplay` / `MultiPersonDisplay` 的頭像在一行高的格子裡,md / lg 頭像 24px 比一行字(21px)高,上下各溢出 1.5px。上面那一截不得吃掉標籤 → 值的 2px:那一項往下推上溢出量 (24px − 1lh)/2(`description-list.tsx` `VALUE_PREFIX_TOP`)—— 頭像頂到標籤行框仍是 2px,值那一行仍是一行字高、不撐高,下面那一截落在 item 之間的間距裡。
  - 直接放進 dd 的 Tag 與頭像是行框裡的行內盒:頭像、帶圖示的 Tag 靠行頂(`description-list.tsx` `VALUE_INLINE_TOP`),字開頭的 Tag 照基線、後面接的字同一條線;兩種都頂在 2px,值那一格的高 = 它本身的高(Tag、頭像都是 24px),底下不多出照基線放時字母下伸那一截。Tag sm 比一行矮,照基線會再低不到 2px。不像水平那樣上下收:上面那一截會吃掉標籤 → 值的 2px。
  - 只認值的第一個子項,而且它的第一個子項就是一行高格子、格子裡是 24px 頭像(sm 頭像 20px 不溢出)。外面再包一層的照一般排法,頭像頂離標籤行框只剩 0.5px。
  - 量測:瀏覽器閘 `scripts/gates/browser/description-item-first-line-invariant.mjs` 量 test-only 範例「費用申請單」每一格,另插一格直接放進 dd 的頭像:標籤行框底到值第一行的頂與 2px 差 ≤ 0.5px;值以頭像開頭的兩格(人員、多人頭像疊),值那一行(值的第一個子項,不含往下推的那一截)的高與一行字差 ≤ 0.5px;值是 Tag 或頭像的格,dd 底比值裡頭像 / Tag 的底多出的那一截 ≤ 0.5px。
- **items 之間垂直 gap**:`gap-y-[var(--layout-space-tight)]`——density-aware,跟隨系統密度設定
- **columns 之間水平 gap**:`gap-x-4`(16px)

### Horizontal orientation(divided=false)

- **items 之間垂直 gap**:`mb-[var(--layout-space-tight)]` per item(last:mb-0)——density-aware,等同 vertical 的 items gap
- label ↔ value 水平距離:`justify-between` + `gap-4`(最小 16px,content 之間拉開)

### Horizontal orientation(divided=true)

- 每個 item `py-[var(--layout-space-tight)]`(density-aware,形成 cell-like row 高度);**最後一個 item 不帶下內距**(`last:pb-0`,同不分隔模式的 `last:mb-0`),底部由容器給 —— 最後一列沒有底線,下方就是容器底,同一段距離只由一層給(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 核心句)。第一個 item 的上內距不動(FileViewer「檔案資訊」標題 → 第一列 = 列 → 列靠它)
- 每個 item 底部 `border-b border-divider`,`last:border-b-0`——row 之間視覺格線,key 長度不一時易於對齊掃描
- 何時開見「divided(horizontal 專用)」

## Props

### `orientation`:vertical / horizontal

見上「Orientation」段。

### `divided`:horizontal 專用 row divider

見上「divided」段。

### `cols`:grid 欄數(vertical 才生效)

| 值 | 用途 |
|---|---|
| `1`(預設)| 垂直堆疊,適合窄容器(sidebar detail),或一筆就要整行寬的長內容(ProfileCard 的狀態訊息)|
| `2` | 兩欄並排,適合中等寬度;每一筆都短時窄容器也可以(ProfileCard 的資訊欄位)|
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

與 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題區 → 內容」同一個答案:區段標題就是這份清單的名字,那個位置只可能放這一份清單 = 第 2 題 → tight。同一份 DescriptionList 放在表單精靈的某一步時,先問的第 1 題是精靈那種版型 → 照整個精靈的 `loose`,不是本段。

**Heading typography 建議**:`text-h6 font-medium text-foreground`(語義標題用 h3 + text-h6 —— 14px,與 item label 同大,字重是唯一的強調;`../../tokens/typography/typography.spec.md`「同尺寸但不同角色的選法」14px 列),不放大 / 換色。

DL 沒有 heading prop:需要分組時由 consumer 自包,並遵守上方 gap 規則。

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
- ❌ 不要在同一資料卡內混用 Field 和 DescriptionList——同一 section 的 label / value 語意必須一致,否則 screen reader 會讀出混淆的 term/description 對話。永遠唯讀的整塊用 DL,會進入編輯的整塊用 Field(見「何時不用」)
- ❌ 不要用 DescriptionList 展示多筆同結構資料(使用者清單、訂單清單)——DL 是單實體屬性列表,多筆用 `DataTable`
- ❌ 不要在 `<dt>` / `<dd>` 內嵌互動元件(Button / Input)——DL 是 `<dl>` 唯讀語意,塞互動會破壞 SR 敘事流;需要互動改用 Field 或 action row
- ❌ 不要覆寫 label / value typography token(例改 `<dt>` 成 `text-heading-sm`)——DL 層級靠色彩區分不靠 size,改 size 會破壞「屬性-值」對應感

---

## 無障礙

- **語意 HTML**:外層 `<dl>`,每組內 `<dt>` 為 term、`<dd>` 為 description——screen reader 會讀成「term X, description Y」對話,明確表達屬性-值關係
- **DT / DD 配對**:每個 `<dt>` 必須有對應的 `<dd>`(不可孤立),否則 SR 敘事會中斷;元件內建一組 `DescriptionItem` 強制配對,不分開暴露 `<dt>` / `<dd>` primitive
- **空值呈現**:value 空(`children` 沒傳、`null` / `undefined` / `false`、空字串或只有空白)時**元件自動顯示**半形 hyphen `-`,consumer 不用自己傳;`0` 與其他 ReactNode 照原樣畫。色同 value `text-foreground`(「-」是不可編輯供檢視的值,非 placeholder 提示)。
  - 符號與顏色照 DS-wide 空值規則(user 2026-07-08 / 07-09 拍板,原話見 `../Field/field-controls.spec.md`「null / undefined 值」〔UD-J35〕〔UD-J02〕),符號取 `../Field/field-wrapper.tsx` 的 `EMPTY_DISPLAY`。**不經** `useFieldEmptyDisplay()`:那支在可編輯表格格子裡回空白,DescriptionList 放進格子開出來的浮層(人員格 → 名片)時 context 會穿過 Portal,就會畫成空白。
  - **「是 / 否」由產品寫成字**(例:「已開啟」/「未開啟」):直接給 `false` 會顯示成「-」,跟沒填一樣;直接給 `true`,那一格是空的(React 不畫 `true`)【AI 推導】。
  - 由元件顯示、不由消費端傳:各自傳會漏傳或改用別的字(AI 推導,2026-11-26 user 點選「甲」時一併採用)。
  - **a11y known follow-up**:裸 `-` SR 敘事弱(半形連字號多被 SR 略過),宜補 `<span className="sr-only">無資料</span>` 或 `aria-label`。
- **多欄 `cols > 1`**:視覺為 grid 欄位,但 DOM 順序為 item 順序——SR 仍依 DOM 敘事(term1 → desc1 → term2 → desc2),不依視覺欄位;設計時確保 DOM 順序符合語意分組
- **長值換行**:horizontal 模式的 value(`<dd>`)以 `break-all min-w-0` 處理,讓 URL / ID 等無空白長字串能斷行,避免撐破單列;vertical 模式 value 佔滿整欄寬,自然流文字依字詞換行(不強制單行 truncate,長內容保留可讀完整性)。若 vertical 模式需展示無空白長字串(連續英數 token),由 consumer 自行於該 value 加 `break-all`
- **列表識別**:預設 `<dl>` 有部分瀏覽器 SR 不視為 list,若需明確 list 語意,DL 根容器可搭配 `role="list"` + `<div role="listitem">`(目前預設不加,保留標準 `<dl>` 語意,consumer 可自行加 role 覆蓋)

---

## 為何無 ColorMatrix / SizeMatrix

DescriptionList 是**唯讀 label / value 資料呈現**(非互動 / 非 variant 驅動):

- **無 ColorMatrix**:固定 semantic token(label `text-fg-secondary` / value `text-foreground`),無自己的色彩變體(DL 是資訊展示,非狀態載體)。
- **無 SizeMatrix**:無 size prop——垂直間距隨 `layout-space` token 感知 density,typography 固定。

實際 4 個 anatomy story:`Overview`(anatomy + typography + 間距)、`Inspector`(切 `cols` / `orientation` / `divided`)、`StateBehavior`(空值 `-` / 數字 0 / 長文字換行;拿元件當值看展示「工單詳情」)、`Accessibility`。

---

## 邊界案例

- **Disabled(action cell)**:本身無 disabled state。**dd 內互動內容 canonical(2026-07-04 Q9 拍板)**:操作型互動(Button / Input)**禁止**(見「禁止事項」— 需要動作 → Field read-only / inline-edit / action row / 卡片 header action);展示 / 導覽型 ReactNode(Tag / Badge / **Link**)**允許**,Link 自行 own disabled,DL 不干預。對齊 Polaris / Ant(動作放 `extra`「The action area of the description list」,不放 dd)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DescriptionList/DescriptionList.tsx#L10-L12)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/descriptions/index.en-US.md?plain=1#L90))。
- **Loading**:DL 非 async surface,無 loading prop。若 page-level data 載入中,consumer 應在 DL 外層用 `<Skeleton>`(每組 dt/dd 對應一條 skeleton line)取代;DL 本體不渲染 loading state。
- **Empty**:no items → consumer 應 conditional 渲 `<Empty>` 取代 DL,不渲空 `<dl>`(SR 會讀「empty list」造成混淆);單一值空 → 見「無障礙」段「空值呈現」。
- **長 label / 長值**:horizontal 模式 label(`dt`)`shrink-0` 不收縮、不截斷,由 value 斷行吸收擠壓;vertical 模式兩者佔滿欄寬自然換行。無空白長字串(URL / ID)詳「無障礙」段「長值換行」。
- **Dark mode**:走 semantic token 自動 adapt。

---

## 相關

- `../Field/field.spec.md` — 表單輸入（需要編輯的對應元件）
- `../DataTable/data-table.spec.md` — 多筆同結構資料（table 對應）
- `../ProfileCard/profile-card.spec.md` — ProfileCard info fields 的消費者
- `../../tokens/layoutSpace/layoutSpace.spec.md` — 垂直 gap 的 density 感知 token
- 對齊的既有正本、三家對照、修前量測逐字住 `governance/archive/2026-12-23-spec-moved/description-list.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
- `field.spec.md`
- `layoutSpace.spec.md`
- `profile-card.spec.md`
