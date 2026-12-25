# description-list.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/DescriptionList/description-list.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 標籤與值的對齊:五個既有正本與三家對照

規則留在 `description-list.spec.md`「標籤與值的對齊(horizontal;2026-12-16)」。

**依據**(五個既有正本;本段只把錨高換成文字行):

- `packages/design-system/src/components/Field/field.spec.md`「Control area:Inline vs Block」:「**核心原則:無論哪一種,「control 第一行內容的中線」都錨在 `field-height/2`**」—— Field 有欄位框,錨線是欄位高的一半;DescriptionList 沒有欄位框,錨線就是文字行本身(1lh 的一半)。
- `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「名字後面與行尾限 24px 高;列尾可以比 24 高」:「它們是一行高的盒子(24 的鈕溢出、不撐高那一行)」;實作是 `item-anatomy.tsx` 的 `LINE_SLOT_BOX`(`h-[1lh]` + `items-center`)。
- PersonDisplay 的頭像:`packages/design-system/src/components/PeoplePicker/person-display.tsx` 把頭像包在 `ItemPrefix`(item-anatomy 的一行高盒子,同檔「Prefix 垂直對齊」:「所有 row primitives 的 outer flex 用 **`items-start`**」),頭像置中在第一行、上下外凸。
- 原則正本(含兩個例外、程式兩層寫法)= `packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」;本節的錨線 = 值的第一行(`1lh`)。
- Field 的第一排錨點規則:`packages/design-system/src/components/Field/field.spec.md`「**B. Block control**」「多行群組無整體中線,錨點 = 第一個 item 第一行中線在 `field-height/2`」;Tag 那一條在 `packages/design-system/src/components/Field/field-wrapper.tsx` `fieldTagInsetY`:「第一行 tag 的 y 因此恆等於單行時的 y,切換 wrap 不位移」—— 單排、換行是同一條規則,不分兩種寫法(DataTable 格內的 Tag 列 `nakedCellTagAreaInsetView` 也是這條,錨高是格子的第一行)。
2. 值以頭像開頭:值自己的元件已經把頭像包成一行高的盒子(上面第三條),本元件不另外處理。`MultiPersonDisplay`(頭像疊)的根是行內盒:沒有字的行內盒照基線放,頭像的底會坐在字的基線上、那一行多出字母下伸那一截(修前實測比純文字列高 6.5px = 下伸 5 + 頭像溢出格子 1.5),所以它自己靠行頂(`packages/design-system/src/components/PeoplePicker/person-display.tsx` 根元素 `align-top`,同 LinkInput 連結的寫法;父層是 flex / grid 時不起作用),一行高的頭像疊剛好佔滿第一行、不撐高。
   - 頭像直接放(`Avatar` 本身當值,沒包在一行高盒子裡)、評分星列直接放(`Rating` 本身當值):兩者都是沒有字的行內盒,外框自己靠行頂(`packages/design-system/src/components/Avatar/avatar.spec.md`「放進一行字裡」、`packages/design-system/src/components/Rating/rating.spec.md`「Size」),本元件再照第 3 點同一條式子上下各收 (1lh − 盒高)/2 —— 置中在值的第一行、列高等於純文字列,任何直徑 / 星高都收:比一行矮的結果為正、比一行高的為負,都不撐高那一行(`description-list.tsx` `VALUE_AVATAR_LINE`、`VALUE_RATING_LINE`)。盒高讀元件自己寫在外框上的值:頭像 `--avatar-size`(直徑;`size` 是任意數字,本元件不列直徑)、星列 `--rating-star-size`(星高)。修前(0.1.0-beta.168 BL-642 / BL-609 實量):24 的頭像照基線放,列比純文字列高 8px、頭像中線比標籤那一行低 1.5px;只收 20 / 24 時,預設 32 的頭像列高多 11px、中線低 5.5px,40 的多 19px、低 9.5px;星高 24 的評分星列列高多 3px、中線低 1.5px。只認元件自己的標記:頭像的 `data-avatar-size`、星列的 `data-rating-stars`(唯讀精簡版有字、照字的基線放,不帶);只在 horizontal 的值裡生效。
**不用 `items-baseline` 的理由**:flex 容器沒有子項參與基線對齊時,取第一個子項的基線;第一個子項裡沒有字(頭像、圖示),基線就以它的盒底合成。`PersonDisplay`(頭像 + 名字)當值時,列的基線變成頭像底,標籤被拉到比人名低 6.5px(2026-12-16 實測,下游回報「約 6px」)。

**對照(參考,不是依據)**:三家都讓標籤與值從列頂開始,沒有一家用基線對齊整列;第三家的 Tag 自己用上下負 margin(`margin-top: -2px`、`margin-bottom: -3px`)不撐高容器([來源](https://github.com/alphagov/govuk-frontend/blob/06ed254b9fb22a71b5e11343f4c15251040c74ce/packages/govuk-frontend/src/govuk/components/tag/_mixin.scss#L55-L62)),與上面第 3 點同一個收法(本 DS 收在群組、不收在 Tag)。

| 系統 | 標籤與值怎麼排 | 一手來源 |
|---|---|---|
| Ant Design Descriptions | 一組 label / content 的容器 `display: 'flex'`,沒寫 `alignItems`(預設 stretch,兩個子項都從頂開始);外層格 `verticalAlign: 'top'` | [來源](https://github.com/ant-design/ant-design/blob/5cb766ba5f5f35b564eac7506be4e63ff8dac573/components/descriptions/style/index.ts#L214-L228) |
| Polaris DescriptionList | sm 以上 `display: flex; flex-wrap: wrap; align-items: flex-start;` | [來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DescriptionList/DescriptionList.module.css#L6-L10) |
| GOV.UK Summary list | key / value / actions 都 `display: table-cell` + `vertical-align: top`;原始碼註解寫明理由是讓 Tag 這類多行行內盒不讓同列其他格的基線位移(「don't cause the text baseline to shift」) | [來源](https://github.com/alphagov/govuk-frontend/blob/06ed254b9fb22a71b5e11343f4c15251040c74ce/packages/govuk-frontend/src/govuk/components/summary-list/_mixin.scss#L53-L67) |
- 收的量照 Tag md 算;值裡放 Tag sm(20px,字級 caption)中線會比標籤那一行高:一組裡 2px、單一個 4.7px(單一個的 1lh 取 Tag 自己的 caption 行高;2026-12-16 實測)。值的 Tag 照 tag.spec 用 md。
- 照上面第 3 點收的只有兩種:Tag 是 dd 的直接子項(一個;夾在一段文字裡也算),或 dd 底下直接裝 Tag 的區塊容器(一組,`div` / `flex`)。行內的 `<span>` 包 Tag、或再多包一層,那一行照一般文字行被 Tag 撐高 3px、第一排比標籤低 1.5px(2026-12-16 實測:直接放、夾在字裡、`div` 包一層都是列高差 0 / 中線差 0;`span` 包一層、`span` 或 `div` 包兩層都是 +3px / 1.5px)。
- 幾個 Tag 直接並排在 dd 裡(沒有 `gap-1` 容器)而換行:每個 Tag 各自收,上下排之間沒有 4px —— 照 tag.spec 用 `gap-1` 容器。

**量測**:瀏覽器閘 `scripts/gates/browser/description-item-first-line-invariant.mjs` 量展示頁「工單詳情」每一格(純文字 / 兩行描述 / 人員 / 多人頭像 / 直接放的頭像 / 帶圖示 Tag / 不帶圖示 Tag / 同一排兩個 Tag / 換成多排的一組 Tag),另插直接放的頭像 20 / 32 / 40 與評分星列 sm / md(取自 Avatar、Rating 自己的尺寸對照頁的真元件,量具自己插、不改範例),divided 開與關各一次:標籤與值第一行的字基線差 ≤ 0.5px,值以頭像或星列開頭時它的中線與標籤第一行中線差也 ≤ 0.5px;值以頭像或星列開頭的列(人員、多人頭像、直接放的頭像與星列)與只有一排 Tag 的列,列高與純文字列差 ≤ 0.5px;換行的一組 Tag 排距與 4px 差 ≤ 0.5px,最後一排下緣不超過自己這一列的下緣。

## 直式的值靠行頂:修前量測

規則留在 `description-list.spec.md`「Vertical orientation」。

  - 直接放進 dd 的 Tag 與頭像是行框裡的行內盒,靠行頂(`description-list.tsx` `VALUE_INLINE_TOP`):頂在 2px,值那一格的高 = 它本身的高(Tag、頭像都是 24px),底下不多出照基線放時字母下伸那一截(修前帶圖示 Tag 25px、頭像 29px)。不像水平那樣上下收(vertical 不套 `VALUE_TAG_LINE`):上面那一截會吃掉標籤 → 值的 2px。一組 Tag 的容器是區塊盒,不在行框裡。

## 只有一組也可以用、空值由元件自動顯示的經過

規則留在 `description-list.spec.md`「無障礙」。

- **只有一組 label + value 也可以用**(例:卡片底部只有一列「最後更新」)【AI 推導 2026-11-26,FIELD-VIEW 隨題小建議,user 點選「甲」時一併採用;2026-11-26 前這裡列在「何時不用」(「單組殺雞用牛刀」)】:一組照樣需要「屬性-值」語意、標籤次要色與空值「-」,手刻一組 label + value 等於在別處重做這三件事;`<dl>` 只放一組 `<dt>` / `<dd>` 是合法的 HTML。
- **空值呈現**:value 空(`children` 沒傳、`null` / `undefined` / `false`、空字串或只有空白)時**元件自動顯示**半形 hyphen `-`(對齊 Field `EMPTY_DISPLAY` DS-wide 空值符號,2026-07-08 user 拍板,原話見 `packages/design-system/src/components/Field/field-controls.spec.md`「null / undefined 值」〔UD-J35〕;符號取 `packages/design-system/src/components/Field/field-wrapper.tsx` 的 `EMPTY_DISPLAY`,不另寫一份;**不經** `packages/design-system/src/components/Field/field-context.ts` `useFieldEmptyDisplay()` —— 那支是 Field 控件的分流,在可編輯表格格子裡回空白,DescriptionList 放進格子開出來的浮層(人員格 → 名片)時 context 會穿過 Portal,經它取就會畫成空白),consumer 不用自己傳 `-`;`0` 與其他 ReactNode 照原樣畫。色同 value `text-foreground`(「-」是不可編輯供檢視的值,非 placeholder 提示,2026-07-09 user 拍板,原話見 `packages/design-system/src/components/Field/field-controls.spec.md`「null / undefined 值」〔UD-J02〕)。【AI 推導 2026-11-26,FIELD-VIEW 隨題小建議,user 點選「甲」時一併採用;2026-11-26 前是 consumer 自行傳入 `<span className="text-foreground">-</span>`,元件不 normalize —— 不同 consumer 會漏傳或改用別的字,例 `packages/design-system/src/components/FileViewer/file-viewer.tsx` 的檔案類型欄自己寫 `|| '-'`,已改成交給元件】**a11y known follow-up**:裸 `-` SR 敘事弱(半形連字號多被 SR 略過),宜補 `<span className="sr-only">無資料</span>` 或 `aria-label`,比空 `<dd>` 更明確
