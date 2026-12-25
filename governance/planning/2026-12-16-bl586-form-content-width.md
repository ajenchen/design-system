<!-- Authority/status: governance/planning/registry.json -->
# 表單內容放在 body 的最大寬度與對齊:決策材料(BL-586,2026-12-16)

> 本檔是 0.1.0-beta.168 comp 包替 BL-586 準備的決策頁材料(user-decision、scope product-ui-ux-decision)。**本包不改程式與規格**,等 user 拍板後由協調者再派。user 原話(逐字,出處 `governance/backlog/items.json` BL-586 `source[1]`,前兩句是問句 = 傾向、未拍板):「我覺得表單內容若有設定最大寬度應該要置中但要確保距離左右兩邊邊距至少loose？」「至於最大寬度則是消費者可以自行決定？」。

## 一句話

現在 DS 對「表單放在 body 裡要多寬、怎麼對齊」**沒有規則**:浮層裡的表單跟著浮層寬填滿;頁面主區、側欄、寬側板裡沒有任何寫法,範例各寫各的 `max-w-*` 而且全部靠左。要 user 決定三件事:(1) 有最大寬時置中還是靠左;(2) 最大寬誰給;(3) 掛在哪一層。

---

## 一、DS 現況(檔:行,2026-12-16 本分支讀)

| 位置 | 規格 / 程式寫了什麼 | 檔:行 |
|---|---|---|
| Dialog | 寬度檔位 = 最大寬:實際寬 = min(檔位或數字, 所在區塊寬 − 2 × 48),窄了往內縮、四邊至少 48;md 480 是「多欄位表單」的預設 | `packages/design-system/src/components/Dialog/dialog.spec.md:163`、`:7` |
| Sheet | `width` 數字(px),不傳 = `w-3/4 sm:max-w-md`;範例另用 `className="sm:max-w-lg"` 加寬 | `packages/design-system/src/components/Sheet/sheet.spec.md:129`、`packages/design-system/src/components/Sheet/sheet.stories.tsx:62` |
| 浮層 body(SurfaceBody) | 只定左右 `--layout-space-loose`,表單寬 = body 寬 | `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md:52` |
| AppShell Main | 只有最小寬,填滿並排面板沒用到的空間;沒有內容最大寬 | `packages/design-system/src/components/AppShell/app-shell.spec.md:226` |
| AppShell Aside body | 不帶留白,由內容自己負責(表單才需要 padding) | `packages/design-system/src/components/AppShell/app-shell.spec.md:77` |
| FieldGroup | 只定欄位間距 loose 與水平排版的 label 欄寬,沒有寬度 | `packages/design-system/src/components/Field/field-group.spec.md:26`、`:42-46` |
| 欄位本身 | 寬度軸 `fill`(預設,表單直欄)/ `hug` / 數字 | `packages/design-system/src/components/Field/field-controls.spec.md:203-209` |
| 範例 | 表單外層寬度各寫各的:`max-w-sm` / `md` / `xl` / `2xl` / `3xl`、`max-w-[640px]`,全部靠左;浮層裡的表單(Dialog / Sheet)都不設寬、填滿 body | `packages/design-system/src/components/Field/field.stories.tsx:43`、`:179`、`:296`、`:326`;`packages/design-system/src/components/FieldControlGroup/field-control-group.principles.stories.tsx:28`;`packages/design-system/src/components/Dialog/dialog.principles.stories.tsx:75-87`;`packages/design-system/src/components/Tabs/tabs.stories.tsx:165` |
| 置中先例 | 全 DS 的 `mx-auto` 只有 FileViewer 縮圖列一處 | `packages/design-system/src/components/FileViewer/file-viewer.tsx:652` |
| loose 的值 | md 16px、lg 24px | `packages/design-system/src/tokens/layoutSpace/layoutSpace.css:4`、`:38` |

上一輪沒查到的兩處(被寫入前檢查擋下)這次補查:Sheet / Dialog 範例裡的表單全部填滿 body、不設最大寬(上表);產品範本(`template/ds-product-template`)沒有任何表單頁,docs 也沒有寬度說明(`grep 表單|max-w|最大寬` 0 筆)。

---

## 二、世界級對照(一手來源,2026-12-16 讀)

| 系統 | 頁面 / 內容區有最大寬嗎 | 有最大寬時的對齊 | 最大寬誰給 | 浮層 / 側板裡的表單 |
|---|---|---|---|---|
| Polaris | `Page` 預設有最大寬;`narrowWidth`「Decreases the maximum layout width. Intended for single-column layouts」= 662px;`fullWidth` 拿掉 | **置中**(`margin: 0 auto`),窄螢幕起左右 24px(`padding: 0 var(--p-space-600)`) | DS 給兩檔 + 全寬 | — |
| Primer(GitHub) | `PageLayout.Content` 的 `width`「The maximum width of the content region」:full(預設)/ medium 768 / large 1012 / xlarge 1280 | **置中**(`margin-right: auto; margin-left: auto`),內距另由 `padding` 給 | DS 給檔位 | — |
| GOV.UK Design System | 頁面容器預設最大 1020px(「The default maximum page width is 1020px, but you can make it wider if your content requires it.」) | 容器**置中**,窄螢幕左右留 gutter、寬到放得下時改 auto 置中;容器裡主內容放「two-thirds」欄(靠左) | DS 預設,可用 mixin 參數改 | — |
| Atlassian | 「The width of a form typically follows the width of where it lives, for example in a modal or page.」 | 跟著所在容器 | 不另給;欄位長度 75 / 150 / 250 / 350 / 500px 依內容 | 跟著容器 |
| Carbon | 頁面上的表單「use the responsive grid to drive layout decisions」;沒有表單最大寬的說法 | 跟格線走(頁面表單按鈕靠左) | 不另給 | 「Dialogs and side panel forms will revert to a box model」,按鈕列撐滿容器 |

來源:
- Polaris:[Page.tsx](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/Page.tsx#L14-L17)(`fullWidth` / `narrowWidth` 與說明)、[Page.module.css#L19-L26](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Page/Page.module.css#L19-L26)、[page-layout.css#L1-L12](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/postcss-mixins/page-layout.css#L1-L12)(`margin: 0 auto`、左右 padding)、[global.css#L18](https://github.com/Shopify/polaris-react-archive/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/AppProvider/global.css#L18)(`--pg-layout-width-primary-max: 662px`)。
- Primer:[PageLayout.tsx#L459-L468](https://github.com/primer/react/blob/5e0e7037ac67b59cf8e629f14e5caf81b0bb7c6c/packages/react/src/PageLayout/PageLayout.tsx#L459-L468)(`width` 說明與預設 full)、[PageLayout.module.css#L395-L418](https://github.com/primer/react/blob/5e0e7037ac67b59cf8e629f14e5caf81b0bb7c6c/packages/react/src/PageLayout/PageLayout.module.css#L395-L418)(`margin-right/left: auto` 與四檔)。
- GOV.UK:[_width-container.scss#L23-L70](https://github.com/alphagov/govuk-frontend/blob/a773f71a11a943dc92c8dd9b0b09ec377239e49c/packages/govuk-frontend/src/govuk/helpers/_width-container.scss#L23-L70)(最大寬、窄螢幕 gutter、寬了置中);版面指南 <https://design-system.service.gov.uk/styles/layout/>(「For most types of page, we recommend using either a ‘two-thirds’ or a ‘two-thirds and one-third’ layout.」)。
- Atlassian:<https://atlassian.design/components/form/usage>(表單寬跟著所在容器、欄位長度)。
- Carbon:<https://carbondesignsystem.com/patterns/forms-pattern/>(頁面表單跟格線、對話框與側板表單 box model)。

**讀法**:「有最大寬」這件事,三家(Polaris、Primer、GOV.UK)都放在**頁面 / 內容區那一層**,不是放在表單元件上;三家的那一層都是**置中 + 窄了留左右邊距**,跟 DS 自己的 Dialog 先例同一個形狀。浮層與側板裡的表單,Atlassian 與 Carbon 都是跟著容器寬(= DS 現況)。沒有任何一家在表單元件上提供「最大寬 + 置中」。

---

## 三、要 user 決定的題目與選項

### 題 1:body 裡的表單有設最大寬時,怎麼對齊?

以頁面主區寬 1200px(lg 密度,loose = 24)、表單最大寬 640px 為例:

| 選項 | 長相 | 依據 |
|---|---|---|
| **甲 置中 + 左右至少 loose**(user 傾向) | 左右各空 280px;主區窄到 688px 以下時表單跟著縮,兩側固定留 24px | Polaris / Primer / GOV.UK 的內容區;DS Dialog「最大寬 + 四邊至少 48」`dialog.spec.md:163` |
| 乙 靠起始邊 + 左右至少 loose | 表單貼左(左空 24px),右邊空 536px;窄了一樣縮、兩側 24px | GOV.UK 容器內的 two-thirds 欄、Carbon 頁面表單跟格線;DS 現有範例全是這樣(但都是無意識的) |
| 丙 不設最大寬,填滿 body | 欄位撐到 1152px 寬,欄位長短靠各欄位的 `width`(fill / hug / 數字)表達 | Atlassian「follows the width of where it lives」;DS 浮層現況 |

AI 建議:**甲**,只用在「body 比表單寬很多」的地方(頁面主區、寬側欄、寬側板);浮層(Dialog / Sheet / Popover)維持丙 —— 浮層的寬本身就是表單寬,Dialog / Sheet 已有 `width`。理由:三家有最大寬的系統都是置中;跟 DS Dialog 的形狀一致(一個規則兩處用);乙在寬螢幕上右邊會空一大塊、與主區其他置中內容不齊。

### 題 2:最大寬誰給?

| 選項 | 說明 | 依據 |
|---|---|---|
| **A 只有消費端給數字**(user 傾向) | 不傳 = 沒有最大寬(= 現況、畫面不變);傳數字(px)= 最大寬 | DS 尺寸參數「數字 = 固定寬 / 最大寬」的既有寫法(`field-controls.spec.md:203-209`、Dialog `width` 數字) |
| B DS 另給檔位 + 數字 | 例:沿用 Dialog 的 sm 400 / md 480 / lg 640 / xl 960 | Primer 四檔、Polaris 一檔窄寬 |
| C DS 給預設值 | 不傳也有最大寬 | GOV.UK 1020、Polaris Page 預設 |

AI 建議:**A**。不傳 = 現況(G14 不改壞既有畫面);檔位沒有已知需求(G16「沒有明確需求不需要做這種客製化」),有人要再加。C 會改到所有現有頁面,不建議。

### 題 3:掛在哪一層?

| 選項 | 說明 |
|---|---|
| **一 內容區那一層**(例:AppShell 主區 / 側欄 body 的一個屬性,或一個只管「最大寬 + 置中 + 左右 loose」的排版容器) | 三家都放在頁面 / 內容區;不只表單,說明文字、設定頁都能用 |
| 二 FieldGroup 加屬性 | 只管表單;但會讓「表單元件決定版面」,與三家不同,也跟 FieldGroup 現在只管欄位之間的事(`field-group.spec.md:26`)不同 |

AI 建議:**一**。具體名稱與 API 在 user 選定後照 `ds-canonical/references/props-naming.md`「尺寸參數」與 `naming-conventions.md` 三重 test 定,並補量測閘(最大寬、置中、兩側 ≥ loose、窄了往內縮,四格各量一次,改壞必紅)。

---

## 四、定案後的工作(協調者再派,本包不做)

1. 照選定的選項改規格(AppShell / overlay-surface / field-group 對應段,同一個做法只住一處)。
2. 範例收成同一個做法:把各寫各的 `max-w-*` 分成兩種 —— 展示單一欄位的窄框(不是 body 版面,不動)與 body 裡的表單(改用定案的做法)。
3. 量測閘:真建置量最大寬、置中、兩側 ≥ loose、窄視窗往內縮;對照組(拿掉置中)必紅。
