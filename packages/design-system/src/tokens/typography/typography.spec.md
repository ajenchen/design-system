<!-- @benchmark-cited: D5 retrofit 2026-05-18 — verified 0 world-class DS claim in body; blanket retract removed. -->

# Typography 設計原則

Typography 定義字體尺寸與行高的 token 系統，確保全系統文字層級一致。

## 設計原則

Typography 由三個獨立維度組成，分開疊加：

<!-- typography-allow-weight:start -->
| 維度 | 控制方式 | 說明 |
|------|---------|------|
| font-size | `text-{role}` utility | token 決定，不可繞過 |
| line-height | 烤進 token，需要時覆蓋 | heading / supplementary → 1.3；body → 1.5 |
| font-weight | `font-normal` / `font-medium` / `font-bold` | 使用端疊加，不寫死在 token |
<!-- typography-allow-weight:end -->

**line-height 的選擇基於「是否適合多行閱讀」：**
- `1.5`：適合連續閱讀的段落（14px / 16px）
- `1.3`：標題、短文字、單行截斷、不需要閱讀行距
- 12px 以下不適合作為連續閱讀內文，一律 1.3

**font-weight 等同 `<strong>` 的疊加邏輯：**
- 不加 = 400，一般文字
- `font-medium` = 500，行內中等強調
- `font-bold` = 700，強調（等同 `<strong>`）。**以上三階是元件、產品範例與說明頁的全部字重**;`font-semibold`(600)不用。說明頁標題的 600(user 2026-10-07、10-27)2026-12-22 被「一律全部換成文件樣式，確保樣式SSOT」取代 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」。閘 `scripts/gates/static/owner-claims-invariant.mjs` C4(元件、pattern、token 原始碼與 story 都判)


## Token 表

允許清單的來源:本表、上方「設計原則」表的字重、下方「line-height 覆蓋」與「既定 role」兩段框起來的 utility(閘 `scripts/gates/static/token-allowlist-invariant.mjs` 驗 `../utility-registry.json` 的 `typography.allow` 逐字相等,並驗 Tailwind 預設的 `text-*` / `font-*` / `leading-*` / `tracking-*` 名字全部被擋)。選字級照「用途」欄,不照 Tailwind 名字對應。

<!-- typography-allow-size:start -->
| Utility        | font-size | line-height | 用途 |
|----------------|-----------|-------------|------|
| `text-h1`      | 48px      | 1.3         | 頁面主標題 |
| `text-h2`      | 32px      | 1.3         | 區塊標題 |
| `text-h3`      | 24px      | 1.3         | 子區塊標題 |
| `text-h4`      | 20px      | 1.3         | 小節標題 |
| `text-h5`      | 16px      | 1.3         | 內容裡的 16px 標題 |
| `text-h6`      | 14px      | 1.3         | 最小層級標題 |
| `text-body-lg` | 16px      | 1.5         | 16px 為主版面的段落內文 |
| `text-body`    | 14px      | 1.5         | ★ 主要內文基準 |
| `text-caption` | 12px      | 1.3         | 圖表附註、標籤文字、元件內次要說明 |
| `text-footnote`| 10px      | 1.3         | 法律文字、來源標注（極少用）|
<!-- typography-allow-size:end -->

> **10px a11y 用途限制**（2026-07-17）：`text-footnote` 僅限**非必要的附帶資訊**（法律細字、來源標注）——正式元件目前只有 FileViewer 膠卷縮圖的副檔名字樣（`file-viewer.tsx`，2026-12-05 grep）；另有兩處登記過的例外不走 `text-footnote`、直接寫 `text-[10px]`:數字徽章（`../../components/Badge/badge.spec.md`「字體例外」）與小尺寸「+N」圓（`../../components/OverflowIndicator/overflow-indicator.spec.md`「尺寸」）；說明頁的標籤與附註用 `text-caption`（下方「文件樣式」），不用 10px。**使用者需理解才能操作的資訊禁止只靠 10px**；任何 ≤12px 用途上線前須驗 200% 放大（WCAG 1.4.4）不裁切。視覺標題 ≠ 語義標題（一律用 `h1–h6`，WCAG 1.3.1）。

**h5（16px）vs body-lg（16px）/ h6（14px）vs body（14px）**：同尺寸配對的統一判別法——line-height 區分角色（標題 1.3 / 段落 1.5），使用端再疊 font-weight / color 強化標題層級，需有意識地選擇（詳「同尺寸但不同角色的選法」）。


## 文件樣式(2026-12-22)

說明文字(標題、段落、清單、連結、行內程式碼、表格、圖說)的樣子。DS 的自動「文件」頁與展示、設計原則、設計規格三種單頁共用同一份;範例裡的元件與產品畫面照各自的規格,不套這一份。

**正本只有一份** `../../stories-helpers/document.css`:數值寫在那裡,由 token 推出;本段只寫角色與對應。別的 CSS、共用小工具與範例頁都只套它的樣式名(`document-*`),不自己寫字級、粗細、顏色與上下距。

| 角色 | 字級 / 粗細 | 上方距離 |
|---|---|---|
| 標題 1(頁名) | `text-h2` / `font-bold` | 內文字級 × 2.5 |
| 標題 2 | `text-h3` / `font-bold` | 內文字級 × 2 |
| 標題 3 | `text-h4` / `font-medium` | 內文字級 × 1.5 |
| 標題 4 | `text-h5` / `font-medium` | 內文字級 × 1.25 |
| 段落、清單 | `text-body-lg`,`text-foreground` | 12 |
| 表格 | `text-body`,列高 = `--table-row-md` | 同段落 |
| 行內程式碼 | `text-body`(標題裡跟標題同大,表格裡 `text-caption`) | — |
| 圖說、附註 | `text-caption`,`text-fg-muted` | 離它說的東西 4 |
| 標籤(短註、token 名與值) | `text-caption`,`text-fg-secondary`(跟表頭同一個字色) | 離它說的東西 4 |
| 小標(列名、面板標題、圖例的名稱) | 同標籤,`font-medium` | 同標籤 |

- **標題的樣子跟著真正的級數走**(標籤 `h1`–`h4` 與樣式名由同一個數字決定,`stories-helpers/examples/section-heading.tsx`)。單頁最外層 = 標題 2,不分段落、規則或小標;段落底下的規則與小標 = 標題 3。嵌進自動文件頁時,範例名稱是標題 2,頁內各往下一級 —— 不同級、不倒掛。
- **標題下方不另外留**:底下第一塊用它自己的上方距離,不看底下有幾塊。
- **字色由樣式給**:說明與標籤不另外配 `text-fg-muted` / `text-fg-disabled`;要更淡的一句附註用圖說。
- **一行最寬 760**(`--document-measure`,正本裡唯一沒有對應 token 的長度);表格至少這麼寬,欄位多時可以寬到整個內容區。手機寬時表格照內容要的寬排,放不下在框裡捲;型別與 token 名不換行,最後一欄的說明至少 160【AI 推導】。
- **距離不跟密度變**:換密度看的是範例裡的元件,說明文字不動。
- **來源**:user 2026-12-22 看完對照圖後逐字「一律全部換成文件樣式，確保樣式SSOT」。數值照 Workspace 的文件版內容樣式。這則取代 2026-10-07、10-27、11-11、11-12 對說明頁標題與間距的決定(原話 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。「不跟密度變」「表格可以比 760 寬」「附註用圖說的樣子」「標籤用表頭的字色」(`../color/color.spec.md`「文字 / Icon 層級」的結構標籤)是【AI 推導 2026-12-22】。
- **閘**:`scripts/gates/static/tutorial-page-invariant.mjs` R14(出現第二份定義、小工具或自動文件頁自己寫值 → 紅);`scripts/gates/static/story-layer-drift-invariant.mjs` (f)(範例頁自己寫說明文字的樣式、或替說明與標籤另外配淡色 → 紅,既有的只准減少;範例裡產品畫面自己的字標 `@story-product-text: 理由`)。


## 整頁預設字級(2026-11-24)

**整頁預設字級 = `text-body`**:`../../styles/base.css` 的 `body` 規則寫 `font-size: var(--font-body-size)` 與 `line-height: 1.5` —— 字級 token 與行高都跟上表 `text-body` 那一列相同(`typography.css` 的 `@utility text-body`)。**唯一住處就是那條規則**:DS 的元件外殼與浮層不另設「這一區的預設字級」,repo 裡其他 CSS 也不在 `html` / `body` 上設字級。

- **誰吃到它**:沒自己設字級的文字 —— 浮層內文(浮層經 Portal 掛在 `body` 底下,外殼不另設,`../../patterns/overlay-surface/overlay-surface.spec.md`「SurfaceBody」)、範例或產品頁裡沒帶 `text-*` 的段落與清單、沒帶 `text-*` 的 `h1`–`h6`(Tailwind preflight 把標題設成 `font-size: inherit`)、原生表單控制項(preflight 設 `font: inherit`)。
- **自己設了 `text-*` 的文字不受影響**:字級 token 是 px(`typography.css` 的 `:root`),不跟著整頁預設、也不跟著瀏覽器的預設字級變。
- **行高**:Tailwind preflight 在 `html` 也設了 `line-height: 1.5`(無單位,子元素依自己的字級重算),與這裡同值;`body` 照寫一次,讓整頁預設不依賴 preflight。
- **產品要別的字級**:在那個元素上用元件參數或 `text-*` className(照上方 Token 表的用途選);不覆寫 `--font-body-size`(`../token-system.spec.md`「產品不寫任何 token」、「產品要『設定』元件的值,走元件參數,不覆寫 token」)。
- **2026-11-24 前**沒設整頁字級時的實測經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
- **依據**:user 2026-11-24 追問(逐字)「那是否直接改全域預設字體比較乾淨且符合世界級的設計？此外這個預設會是我們的字體token 嗎？然後，如果消費者要改寫就自己再去針對元件改？」,選 AI 擬的選項「照全域做 (Recommended)」,並說「確定是世界級的設計就照你建議」。行高照寫、浮層外殼不另設這兩點【AI 推導 2026-11-24】。
- **閘**:`scripts/gates/browser/global-body-font-invariant.mjs`(`npm run test:global-body-font`,CI 必跑;`--selftest` 對照組):靜態比對 `base.css` 的 `body` 字級必須是 `var(--font-body-size)`、行高必須等於 `@utility text-body` 的行高;瀏覽器開 Popover / Dialog / Sheet 的浮層 story,經 Portal 掛出去、繼承整頁預設的內文必須是 14px,外殼與 Body 不另設字級(body 暫改 20px 做 A/B,跟著變的才是繼承來的)。

**世界級對照**(兩派;本 DS 採第一派):
- 整頁預設寫在 `body`、浮層內文繼承:MUI CssBaseline「Set the `theme.typography.body1` style on the `<body>` element.」([來源](https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/css-baseline/css-baseline.md)),Dialog 內文繼承它,要固定字級的 `DialogContentText` 自己指定 `variant="body1"`([來源](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/DialogContentText/DialogContentText.js));Primer CSS 的 body 寫 `font-size: var(--body-font-size, $body-font-size)`、`$body-font-size: 14px !default`([來源](https://raw.githubusercontent.com/primer/css/main/src/base/base.scss)),Primer React Dialog 的 `.Body` 不設字級([來源](https://raw.githubusercontent.com/primer/react/main/packages/react/src/Dialog/Dialog.module.css));Salesforce Lightning(SLDS)在 body 設 `font-size: 0.8125rem`,`.slds-modal__content` 不設、繼承 body([來源](https://cdn.jsdelivr.net/npm/@salesforce-ux/design-system@2.264.3/assets/styles/salesforce-lightning-design-system.css))。
- 另一派(浮層元件根自己設字級):Ant Design 的 `.ant-modal-body` 寫 `fontSize: token.fontSize`([來源](https://raw.githubusercontent.com/ant-design/ant-design/master/components/modal/style/index.ts));Atlassian `modal-body` 宣告 `font: var(--ds-font-body)`([來源](https://cdn.jsdelivr.net/npm/@atlaskit/modal-dialog@17.3.0/dist/cjs/modal-body.compiled.css));Carbon 的 `.cds--modal-content` 套 `type-style('body-01')`([來源](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/modal/_modal.scss)),它的 body 只設字重與字體、不設字級([來源](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/type/scss/_reset.scss));Fluent 的 `DialogContent` 展開 `typographyStyles.body1`([來源](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-dialog/library/src/components/DialogContent/useDialogContentStyles.styles.ts))。
- 取捨【AI 推導 2026-11-24】:第一派一處設定,浮層、範例與產品頁裡沒設字級的文字全部一致;代價是要固定字級的元件得自己設 —— 本 DS 元件本來就各自帶 `text-*`(上方「設計原則」表:font-size 由 token 決定),所以改變的只有原本沒設字級的文字。


## line-height 覆蓋（僅 14/16px body 可覆蓋）

**Token canonical**：除 `text-body`（14px）/ `text-body-lg`（16px）外，**所有 size 行高皆固定**：
- `text-h1`–`text-h6`：全部 lh 1.3 固定（標題不需多行閱讀行距）
- `text-caption`（12px）/ `text-footnote`（10px）：全部 lh 1.3 固定（小字不適合 1.5）
- `text-body` / `text-body-lg`：**唯二**可覆蓋（預設 lh 1.5 閱讀段落，可 `leading-compact` 覆蓋為 1.3）

兩種合理覆蓋情境(只限 `text-body` / `text-body-lg`)。第一種是**單行固定高度容器**（Button / Tabs trigger / Chip / MenuItem row / SelectMenu / TreeView / DropdownMenu / Combobox input），避免 1lh > chrome height 造成垂直偏移。第二種是快速找的清單列(可換行),行高照 `patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」：

```tsx
{/* ✅ Button 文字（單行 28/32/36px chrome height）*/}
<button className="h-field-sm text-body leading-compact">確認</button>
```

單行保證由容器自身承擔（Button / SegmentedControl item 等套 `whitespace-nowrap`）——除了快速找的清單列,`leading-compact` 不處理 2 行以上的 label；多行截斷是 `line-clamp-*` + 預設行高的職責（見下方反 pattern）。

可用的 override utility(只有這兩個;Tailwind 預設的 `leading-tight` / `snug` / `relaxed` / `loose` 與數字行高一律擋):
<!-- typography-allow-leading:start -->
- `leading-compact`：1.3（自訂，只給 `text-body` / `text-body-lg`）
- `leading-normal`：1.5（Tailwind 內建，正式 DS 元件**不需**主動覆蓋成 1.5，因為 `text-body` / `text-body-lg` 預設就是 1.5）
<!-- typography-allow-leading:end -->

### 反 pattern（禁用）

```tsx
{/* ❌ 用 leading-compact + line-clamp 「截斷副標」
       line-clamp 自己處理截斷，不需要動 line-height；該選對的 token */}
<p className="text-body leading-compact line-clamp-2">副標說明</p>

{/* ❌ 用 h5/h6 + leading-normal「當段落」
       h5/h6 是標題語義，不該當段落；同 size 該換 body-lg / body */}
<p className="text-h5 leading-normal">較小的說明段落</p>
```

### 同尺寸但不同角色的選法（用 token 自然區分，不靠 leading 覆寫）

| 尺寸 | 段落（閱讀） | 標題（掃視 + bold） |
|---|---|---|
| 16px | `text-body-lg`（lh 1.5） | `text-h5`（lh 1.3，加 `font-medium`） |
| 14px | `text-body`（lh 1.5） | `text-h6`（lh 1.3，加 `font-medium`） |

這張表只給內容裡的標題。**元件外殼的標題(頁首、對話框、側板、浮出卡片、空狀態)不查這張表**:16 = `text-body-lg font-medium`、14 = `text-body font-medium`,哪一種用哪個 → `../../patterns/header-canonical/header-canonical.spec.md`「5. Title typography」。

**結論**：90% 情境用 token 預設就對；覆寫只有兩種:body/body-lg 進單行固定高度容器、快速找的清單列,都套 `leading-compact`。


## 組合範例

```tsx
{/* 頁面標題 */}
<h1 className="text-h1">專案總覽</h1>

{/* 區塊標題加重 */}
<h2 className="text-h2 font-medium">執行進度</h2>

{/* 主要內文 */}
<p className="text-body">一般說明段落，預設 400 weight。</p>

{/* 行內強調 */}
<p className="text-body">
  此操作將<span className="font-medium">永久刪除</span>該筆資料。
</p>

{/* 截斷副標 */}
<p className="text-body line-clamp-2 text-fg-secondary">
  這是一段較長的副標說明，超過兩行會被截斷顯示。
</p>

{/* 欄位說明一律用 FieldDescription(字級見 field.spec.md) */}
```


## 禁止事項

```tsx
// ❌ 不要用 Tailwind 原始 text-sm / text-lg / text-base
<p className="text-sm">內文</p>

// ❌ 不要硬寫 font-size 或 line-height
<p style={{ fontSize: '14px' }}>內文</p>

// ❌ 不要用 12px 做連續閱讀段落
<p className="text-caption">這是一整段很長的說明文字...</p>

// ❌ 不要把 font-weight 寫死在外層容器（應在需要的元素上疊加）
<section className="text-body font-medium">...</section>

// ❌ 不要用 Tailwind 原始 tracking-* utility(letter-spacing 必 role-specific)
<kbd className="tracking-widest">⌘K</kbd>
```


## Letter-spacing(role-specific only)

**哲學**:`letter-spacing` 跟 font-size / line-height 同層 — utility scale(`tracking-tight..widest`)是 raw scale 非 semantic role,每 consumer 自挑值 = 跨元件不一致。本 DS 採 **single semantic value per role**,每個需要 letter-spacing 變化的 role 必先 codify token。

### 既定 role

<!-- typography-allow-tracking:start -->
| Token | 值 | Tailwind utility | Role |
|---|---|---|---|
| `--tracking-shortcut` | `0.1em` | `tracking-shortcut` | 鍵盤快捷鍵 hint(`⌘K` / `Ctrl+S` 等),Command/CommandShortcut + DropdownMenuItem `shortcut` 後綴 + 同類 kbd 顯示 consumed via `text-caption` 或 `text-footnote` |
<!-- typography-allow-tracking:end -->

### 新增 role 流程

先照 `../token-system.spec.md`「新增 / 搬家 / 退場時要做的事」登記分類表,再:

1. typography.css `:root` 加 `--tracking-<role>: <value>;`
2. typography.css 加 `@utility tracking-<role> { letter-spacing: var(--tracking-<role>); }`
3. utility-registry.json `typography.allow` 加 `tracking-<role>`
4. 本 spec.md 加 row 到上表 + 對應 role 對齊世界級 cite(M22)
5. Consumer code 用新 utility

**對齊**:Material 3「letter-spacing per type role」(每個 type role 各有 `*-tracking`)/ Tailwind「wider tracking for uppercase + labels」([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-typescale.scss#L40-L57))。


## 世界級對照

對齊 M8(binary strict rule 必 ≥3 家世界級對照),「禁 Tailwind `text-sm`/`text-base` raw utility」+「禁硬寫 fontSize」是本 spec 的 binary strict rule,以下為支撐 rationale。

本 DS 字級:base 14px(= `text-body`,也是整頁預設字級,住 `styles/base.css` 的 `body`,見上方「整頁預設字級」)、10 個 utility 內;line-height 二元(scanning 1.3 / reading 1.5);字重三階(normal / medium / bold)—— 各自理由見下方三段。

## 設計哲學

四個關鍵決策,各自有世界級先例支撐:

**(1) Body base = 14px(對齊 Material / Carbon / Ant 三家共識)**
三家的預設內文都是 14px:Material 3 `$body-medium-size: 0.875rem`([來源](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/latest/sass/_md-sys-typescale.scss));Carbon `body-01` 的字級是 `rem(scale02)`([來源](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/type/src/styles.ts)),`export const scale02 = 14;`([來源](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/type/src/scale.ts));Ant Design seed token `fontSize` 預設 14,其他字級由它派生([來源](https://raw.githubusercontent.com/ant-design/ant-design/master/components/theme/interface/seeds.ts))。base 14px 在程式裡就是 `text-body`,也是整頁預設(上方「整頁預設字級」)。

14px 適合 productivity 工具:一屏要放規格、表格、Dashboard 等密集資訊;16px 是 reading-first 的選擇(長文閱讀、行動裝置)。本 DS 場景是 dense workspace,14px 同時讓 information density 高、又仍是舒適的內文大小。捨棄 16 base 的代價是「行動裝置可讀性」,但 DS 主場景是 desktop。

**(2) 二元 line-height(1.5 / 1.3)— 對齊 Carbon「productive vs supplementary」哲學** <!-- @benchmark-unverified -->

ratio ladder(行高隨字級連續變化)雖精細,但 consumer 心智負擔重(每 size 對應不同 lh,需查表)。二元規則「連續閱讀 1.5 / 掃描 1.3」讓 reader 一眼判斷「是要連續閱讀還是 scanning」即可選對 — 對應本 DS 的 scanning(MenuItem / FileItem)vs reading(Empty / Field description)二分法。

捨棄連續 ratio 的代價是「極大字級 lh 過鬆」(48px h1 仍 1.3),實測無此問題(本 DS 無 60+ display 級字)。

**(3) h5/h6 與 body-lg/body 同 size(16/14)— 靠 lh + weight 區分,不開新 size tier**

Material 3 用 15 個 type role(display / headline / title / body / label 各分 large / medium / small)—— size scale 一大是 DS 維護負擔(每加 1 tier 就要全 component grep 評估)([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/versions/v0_192/_md-sys-typescale.scss))。

本 DS 採二元覆寫(同 16px 用 lh 1.3 = h5 標題 / lh 1.5 = body-lg 段落),靠 line-height + font-weight + color 區分角色,維持 token table 在 10 個 utility 內。代價是「使用端需有意識選 h5 vs body-lg」,但對應「同尺寸但不同角色的選法」判別法明寫「需有意識地選擇」。

**(4) Font weight 3 階(400/500/700)— 對齊 Carbon / Polaris 共識** <!-- @benchmark-unverified -->

Tailwind / Apple SF 的 9 階 weight scale(Apple:「SF Pro features nine weights」,<https://developer.apple.com/fonts/>)涵蓋 marketing / 印刷需求,但 productivity DS 的場景幾乎只用 normal / medium / bold 三階(Polaris 也只開 regular 450 / medium 550 / semibold 650 / bold 700 四階)。捨棄 100-300 hairline + 800-900 black 的代價是「行銷 hero text 表現力」,DS 不收 marketing 場景,接受([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-tokens/src/themes/base/font.ts#L108-L118))。

## 跨元件參考

行高在 row 類元件中的應用（scanning vs reading 模式）詳見 `patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」節。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `empty.spec.md`
- `layoutSpace.spec.md`
- `popover.spec.md`
