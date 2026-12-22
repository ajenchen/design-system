---
component: Tag
family: 3
# categorical 色相(裝飾性分類,非語意狀態)。每個 variant 1:1 對 `--color-{hue}-*` primitive,零 offset。
# 語意(成功 / 錯誤 / 警告)由消費端內容與上下文決定,**不**由色名綁定 semantic token(見「禁止」段)。
# 對齊 Ant Tag「preset 原始色相名」categorical 模型 + Atlassian「categorical 色 vs semantic 色分離」。
variants:
  neutral:
    when: "通用分類、草稿、無特定語義"  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
    world-class: ["Atlassian Tag standard", "Ant Tag default"]
  blue:
    when: "categorical 色相（--color-blue-*）— 分類 / 標記，常用於資訊類"
    world-class: ["Ant Tag color=blue"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  green:
    when: "categorical 色相（--color-green-*）— 分類 / 標記，常用於完成 / 正向類"
    world-class: ["Ant Tag color=green"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  deep-orange:
    when: "categorical 色相（--color-deep-orange-*，hue 38）— 暖橙紅分類"
    world-class: ["Ant Tag color=volcano"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  yellow:
    when: "categorical 色相（--color-yellow-*，淺底深字）— 分類 / 標記，常用於注意類"
    world-class: ["Ant Tag color=gold"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  red:
    when: "categorical 色相（--color-red-*，品牌紅家族 hue 25；≠ 語意 --error，與 deep-orange 無關）"
    world-class: ["Ant Tag color=red"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  orange:
    when: "categorical 色相（--color-orange-*）— 分類 / 標記"
    world-class: ["Ant Tag color=orange"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  amber:
    when: "categorical 色相（--color-amber-*，淺底深字）— 琥珀分類"
    world-class: ["Ant Tag color=gold"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  lime:
    when: "categorical 色相（--color-lime-*）— 黃綠分類"
    world-class: ["Ant Tag color=lime"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  turquoise:
    when: "categorical 色相（--color-turquoise-*）— 產品線 / 團隊區別標記"
    world-class: ["Ant Tag color=cyan"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  indigo:
    when: "categorical 色相（--color-indigo-*）— 產品線 / 團隊區別標記"
    world-class: ["Ant Tag color=geekblue"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  purple:
    when: "categorical 色相（--color-purple-*）— 產品線 / 團隊區別標記"
    world-class: ["Ant Tag color=purple"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
  magenta:
    when: "categorical 色相（--color-magenta-*）— 產品線 / 團隊區別標記"
    world-class: ["Ant Tag color=magenta"]  # ([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tag/demo/colorful.md)、[來源](https://atlassian.design/components/tag/examples))
sizes:
  sm:
    when: "form field-height 28 / compact chrome / dialog / panel context"
  md:
    when: "default general UI"
  lg:
    when: "放在 field lg 裡(與 md 同值);不以觸控當理由(hit-area-canonical「本 DS 不採納觸控尺寸建議」)"
traits:
  - hasVariants
  - hasSizes
benchmark:
  - Ant Design Tag: github.com/ant-design/ant-design/tree/master/components/tag
  - MUI Chip: github.com/mui/material-ui/tree/master/packages/mui-material/src/Chip
  - Carbon Tag: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Tag
---

# Tag 設計原則

## 定位

Tag 是 inline label，用於分類標籤、狀態標記、多選已選值。不是 overlay 通知圓點（那是 Badge / Notification indicator）。

**實作基礎**：純視覺 atom——styled div + 可選 dismiss button，無 external primitive base。

**Layout Family**：本元件是 `components/Button/button.spec.md`「Pill Layout」所擁有的 **Family 3（Pill Layout）data indicator sub-profile** 消費者；Tag 是 indicator variant（見下「與 Button 的差異」）。

## 與 Button 的差異（Family 3 indicator variant）

同 Family 結構 `[startIcon?] [<span px-1>label</span>] [suffix dismiss]`,但以下值不同——因為 role 是 **data indicator 非 action trigger**：

| 項目 | Button（action trigger） | Tag（data indicator） | 為什麼 |
|------|-------------------------|--------------------|-------|
| 外距 | `xs=px-2`, `sm+=px-3` | 全部 `px-1` | indicator 緊湊 passive,不搶焦點 |
| 字重 | `font-medium` | md/lg `font-normal`、sm `font-medium` | indicator 不強調（sm 例外見下方尺寸表）|
| 游標(`cursor`) | `pointer` | `text` | indicator 非 action（dismiss button 內部仍 pointer）|
| 字體 pairing | Button xs 是 standalone utility（text-caption 12px） | Tag md pair Field md（text-body 14px） | size 對應 Field, Tag 出現在 Field 內需視覺連續 |

**不該把 Tag 改成 Button 樣式來「統一」**——兩者在本 DS 分屬 action trigger 與 data indicator，padding 與 typography 必須各自服務其資訊層級。

---

## 何時用

- **分類標籤**：產品類別（Electronics / Food / Furniture）、文章 tag（React / Design / Tutorial）
- **狀態標記**：訂單狀態（In stock / Shipped / Delivered）——意思由文字說，`color` 只輔助掃視
- **多選已選值**：Combobox / searchable 選擇後顯示的 tag 陣列
- **user-generated label**：使用者自己建立的標籤（例:專案裡自訂的分類標籤）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 通知計數 / 狀態紅點 | `Badge` | Badge 較小、適合 overlay、主要傳達數量或「有新東西」 |
| 互動式 filter（可點擊切換）| `Chip` | Tag 是純顯示，Chip 是可點擊控件 |
| Person 顯示（name + avatar）| `ProfileCard` / `Avatar + Text` | Tag 是單行 inline label，不承載人員資訊 |
| 可搜尋的多選入口 | `Combobox`（內部會渲染 Tag 陣列）| Combobox 才是選擇器，Tag 是選擇後的結果 |

---

## Color

以色名命名，**色名即色相，語義由消費端內容與上下文決定**（categorical 色，非 semantic 狀態）。Prop 命名 `color`，直接表達 categorical hue。**12 色相 1:1 對 color token 的 categorical 色相**（`--color-{hue}-*`），與 Avatar / Calendar event 共用同一組 SSOT（`tokens/categorical-color.ts`），名實一致零 offset。

| Color | categorical 色相 |
|---------|----------|
| `neutral`（預設） | 通用分類、草稿、無特定語義（`--secondary` 底） |
| `blue` | `--color-blue-*` |
| `green` | `--color-green-*` |
| `deep-orange` | `--color-deep-orange-*`（hue 38） |
| `yellow` | `--color-yellow-*`（淺底深字） |
| `red` | `--color-red-*`（品牌紅家族 hue 25） |
| `orange` | `--color-orange-*` |
| `amber` | `--color-amber-*`（淺底深字） |
| `lime` | `--color-lime-*` |
| `turquoise` | `--color-turquoise-*` |
| `indigo` | `--color-indigo-*` |
| `purple` | `--color-purple-*` |
| `magenta` | `--color-magenta-*` |

所有有色 variant 直接使用 primitive token（`--color-blue-*` 等），不使用 semantic token（`--primary`、`--error`）。Tag 的「blue」代表藍色本身，不代表「主要操作」語義；`red` = 品牌紅 hue 25，與語意 `--error`（= `--color-deep-orange-6`，hue 38）**完全無關**——`red` / `deep-orange` / `--error` 是各自獨立的色相 / 語意 token，**無映射關係**（修正前的 offset 原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段）。

### 文字色

所有有色 variant 文字一律 primitive step-7（`--color-{hue}-7`）——小面積色塊文字需高對比才可讀，primitives 相對色階公式在 dark mode 自動把 step-7 解析為高對比方向。neutral variant 用 `text-foreground`（不適用此規則）。見 `color.spec.md`「文字色 Step 原則」。

---

## Solid 模式

`solid` boolean prop，預設 false。開啟後使用 step-6 全色背景 + on-emphasis 配對前景（yellow / amber / lime 用深字，詳下「Solid 文字色規則」），適合需要更強視覺權重的場景（狀態標記、重點標籤）。

### Subtle vs Solid 選用準則(2026-06-11 原記 user 拍板補,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;M8 benchmark)

| 場景 | 用 | 理由 |
|---|---|---|
| 被動分類 / 屬性標示(列表標籤、檔案類型、多 Tag 並排掃視)| **subtle**(預設)| 大量並排時低視覺噪音;對齊 Ant Tag filled 預設(淡底)、Atlassian Lozenge default(非 bold)|
| 高訊號狀態(當前工作流狀態、需立即辨識的單一重點、選取/啟用態區分)| **solid** | 一眼鎖定;對齊 Ant Tag solid「更濃郁視覺」([ant.design/components/tag](https://ant.design/components/tag))、Atlassian Lozenge `isBold` 強調態([atlassian.design/components/lozenge](https://atlassian.design/components/lozenge),search-only confidence)、Carbon selectable tag 必 high-contrast 區分 selected([carbondesignsystem.com/components/tag/usage](https://carbondesignsystem.com/components/tag/usage/),search-only confidence)|

**經驗法則**:一個視圖內 solid Tag 應是少數(≤1 類);整排都 solid = 全部都重點 = 沒有重點。

### Subtle vs Solid 色彩對照

| Variant | Subtle 背景 | Subtle 文字 | Solid 背景 | Solid 文字 |
|---|---|---|---|---|
| neutral | `--secondary`（neutral-3） | `--foreground` | `--color-neutral-9` | `--inverse-fg` |
| blue | `--color-blue-1` | `--color-blue-7` | `--color-blue-6` | `--on-emphasis`（白） |
| green | `--color-green-1` | `--color-green-7` | `--color-green-6` | `--on-emphasis`（白,基準） |
| deep-orange | `--color-deep-orange-1` | `--color-deep-orange-7` | `--color-deep-orange-6` | `--on-emphasis`（白） |
| yellow | `--color-yellow-1` | `--color-yellow-7` | `--color-yellow-6` | **`--on-emphasis-dark`（深）** |
| red | `--color-red-1` | `--color-red-7` | `--color-red-6` | `--on-emphasis`（白） |
| orange | `--color-orange-1` | `--color-orange-7` | `--color-orange-6` | `--on-emphasis`（白） |
| amber | `--color-amber-1` | `--color-amber-7` | `--color-amber-6` | **`--on-emphasis-dark`（深）** |
| lime | `--color-lime-1` | `--color-lime-7` | `--color-lime-6` | **`--on-emphasis-dark`（深）** |
| turquoise | `--color-turquoise-1` | `--color-turquoise-7` | `--color-turquoise-6` | `--on-emphasis`（白） |
| indigo | `--color-indigo-1` | `--color-indigo-7` | `--color-indigo-6` | `--on-emphasis`（白） |
| purple | `--color-purple-1` | `--color-purple-7` | `--color-purple-6` | `--on-emphasis`（白） |
| magenta | `--color-magenta-1` | `--color-magenta-7` | `--color-magenta-6` | `--on-emphasis`（白） |

**Solid 文字色規則**：照 `../../tokens/color/color.spec.md`「實心底字色原則」（白字對比不低於綠色 → `--on-emphasis` 白；低於 → `--on-emphasis-dark` 深;目前深字只有 **yellow / amber / lime**）。原則、原話、逐色實測、深字桶門檻與換桶規則都住那裡，本元件不重述；逐色實測表與沿革的程式住所 = `tokens/categorical-color.ts`「實心底字色原則」（`CAT_SOLID` / `CAT_SOLID_TOKENS`）。上表 solid 文字欄由 `categorical-color-invariants.mjs` I4 逐列核對，門檻每次由 primitives 現算。

### Dismiss 行為（Inline Action 客製）

Dismiss 是 Inline Action，icon 色**依宿主是否有色彩分兩支**(判斷法 SSOT → `inline-action.spec.md`「Icon 色彩」)：

| 模式 | Icon 色 | Hover 背景 | Active 背景 |
|---|---|---|---|
| **neutral subtle**(預設) | `fg-muted` → hover `fg-secondary`(中性宿主走 inline-action 預設分支,**不** override primitive;2026-07-30 原記 user 拍板〔UD-J08〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269) | `--neutral-hover` | `--neutral-active` |
| 有色 subtle(categorical step-1 淺底) | 繼承 Tag 文字色 | `--neutral-hover` | `--neutral-active` |
| solid（有色） | 繼承 Tag 文字色 | `--{hue}-hover`（如 `--blue-hover`） | `--{hue}-active` |
| solid neutral | `--inverse-fg` | `--inverse-neutral-hover` | `--inverse-neutral-active` |

**Solid dismiss 採 solid color shade change**——跟 Button 等互動元件同視覺語言（hover 換較亮 step、active 換較暗 step），維持整個設計系統的互動一致性。這是我們選擇 Atlassian-style semantic state token 流派的具體體現（非 Material 3 的 state layer overlay）([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/ripple.md#L30-L36)、[來源](https://atlassian.design/foundations/tokens/design-tokens))。

#### 為什麼 Tag 同時用 primitive（靜態色）和 semantic（互動色）

**有意的職責分離**，非 code smell：靜態色（subtle bg、text、solid bg）住 **primitive**——primitives 公式已自動處理 dark mode 翻轉（step-1 alpha、step-7 對比方向）；互動色（hover、active）住 **semantic `--{hue}-hover/active`**——「hover 永遠較亮、active 永遠較暗」(實心底;淡底的滑過走 primitive step-1 → step-2,見 `../../tokens/color/color.spec.md`「Hover 換色配對總則」現有配對一覽)的 mode swap 必須住 semantic 層。Tailwind 同款分離（`bg-blue-500` 靜態 vs `hover:bg-blue-600 dark:hover:bg-blue-400` 互動），差別在我們把 mode swap 封裝進 token，consumer 不需自寫 dark variant。詳細流派討論見 `color.spec.md`「架構流派定位」。

#### `--{hue}-hover/active` 的定位

Semantic 互動 token，從互動色 (`--primary-hover`) 延伸到所有作為 bg 的色相。**刻意只有 hover/active 兩個 token**——base/subtle/text 用 primitive，沒有 `--blue` base 或 `--blue-subtle`，避免重新引入完整 categorical 層。**Neutral 例外**：neutral solid bg = `--color-neutral-9`，dark mode 反轉（近黑 → 近白）bg 本身跨 mode 變色，不能用針對「bg 不變」飽和色的 `--{hue}-hover/active`，改用 `--inverse-neutral-hover` / `--inverse-neutral-active`（內部處理 mode 鏡射 swap）。

Inline Action 的其他規則（尺寸、hover 背景 pattern）不變。

---

## 尺寸

三種尺寸（子元件補齊原則），不隨 density 變化。尺寸在元件內定義，不引用 field-height token——Tag 和 Button 尺寸是獨立的設計決策。

| Size | 高度 | 字體 | 字重 | Tag px | Text px | 配對 field |
|------|------|------|------|----------|---------|-----------|
| sm | 20px | text-caption (12px) | font-medium | 4px | 4px | field sm |
| md（預設） | 24px | text-body (14px) | font-normal | 4px | 4px | field md |
| lg | 24px | text-body (14px) | font-normal | 4px | 4px | field lg（與 md 同值，子元件補齊原則） |

**Tag 內 icon 統一 16px**，不分 Tag 尺寸。

**盒高的 token(唯一住所)**：`--tag-height-sm` = 1.25rem(20px)、`--tag-height-md` = 1.5rem(24px)、`--tag-height-lg` = 1.5rem(24px，md alias)，住本資料夾 `tag.css`(2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來，user 2026-11-10 token「2甲」第二批；名字與值不變，產品經對外彙總檔 `styles/tokens.css` 拿到)。沒有 Tailwind 轉接名(`h-tag-*` 2026-12-06 刪除,0.1.0-beta.161,BL-266:分類表 `product: no` 的值不開,規則住 `../../tokens/token-system.spec.md`「擺放」),讀者都直接讀 token。讀者：本元件 cva、`Field/field-wrapper.tsx` 的 `fieldTagInsetX` / `fieldTagInsetY`(下方「圓角與間距」的四邊等距公式)、`DatePicker.Range` 作用端盒子的高(`../DatePicker/date-picker.spec.md`「Active-end 機制」)、`DescriptionList` horizontal 值裡的 Tag(一個或一組)上下各收 (1lh − Tag md 盒高)/2,不撐高那一行(`../DescriptionList/description-list.tsx` `VALUE_TAG_LINE`,`../DescriptionList/description-list.spec.md`「標籤與值的對齊」做法第 3 點)、`Calendar`(事件列、日期框、「+N」列、星期列內容盒的高 = Tag md 盒高,`h-[var(--tag-height-md)]` / `min-w-[var(--tag-height-md)]`;JS 側 `calendar-geometry.ts` 的列高常數與 `TAG_HEIGHT_PX.md` 同值、由 `scripts/gates/static/calendar-geometry-invariant.mjs` 鎖住(不 import,免得整個 Tag 模組進 Calendar 的包),`../Calendar/calendar.spec.md`「間距」)。程式對照常數 `tag.tsx` `TAG_HEIGHT_PX`(兩邊相等由 `scripts/tools/token-twin-invariant.mjs` 靜態鎖住；畫出來的高度由 `scripts/gates/browser/tag-field-vertical-inset.mjs` I7 量)。分類與誰可以讀 → `tokens/token-registry.json`「--tag-height-」那一列。只准這一個住所(M17;2026-09-15 收斂前的散落經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**寬度上限 `--tag-max-inline-size`**(Tag 的值,沒有預設宣告):Tag 的 `max-width` 讀它 —— 預設 `min(var(--tag-max-inline-size, 10rem), 10rem)`(上限 160px,裝 Tag 的那一列量到更窄時取更小的);`unbounded` 時 `var(--tag-max-inline-size, 100%)`(`tag.tsx`)。寫它的是**裝 Tag 的那一列**:`../OverflowIndicator/overflow-tag-list.tsx` 量出這一列扣掉「+N」與欄位內搜尋框之後的可用寬,寫成 px(為什麼不用百分比見 `tag.tsx` 那段註解);Combobox 換行加欄位內搜尋時寫 `100%`(`../Combobox/combobox.tsx`)。拿掉 Tag 這個值就沒有意義 → Tag 的值;產品不讀不寫。2026-11-15 前叫 `--combobox-tag-area-inline-size`:名字掛 Combobox,實際讀它、決定它意思的是 Tag,寫它的主要是共用的標籤列;規格也沒有寫它 —— 依 `../../tokens/token-system.spec.md` 規則 1 改名、補進本段,值與行為不變(稽核 P17)。【AI 推導 2026-11-15:主人選 Tag 是照判斷流程第 2 題(拿掉誰它就沒意義)判的;同一份稽核的 B4 建議過主人是標籤列,兩條都在稽核裡,選了只改名、不動寫入端 API 的這一條】

## 內部結構

```
[tag-px] [icon? | avatar?] [text-px TEXT text-px] [dismiss?] [tag-px]
```

- tag-px：外層呼吸空間
- text-px：文字自身 padding（固定 4px），同時作為與 icon/avatar 和 dismiss 的間距
- 不用 gap——text padding 自然拉開
- icon 顏色繼承文字色;× 的顏色看上方每種樣式的表

### Props

| Prop | 類型 | 說明 |
|------|------|------|
| `icon` | `LucideIcon` | 左側 icon，Tag 統一 16px。與 avatar 互斥 |
| `avatar` | `ReactNode` | 左側 avatar。與 icon 互斥 |
| `onRemove` | `() => void` | 可移除——Tag 自動渲染 remove 按鈕並控制尺寸與互動樣式(從集合移除 item) |
| `removeAriaLabel` | `string` | remove 按鈕 aria-label 的目標名(對齊 FileUpload `removeAriaLabel` 同場景 + `<動作>AriaLabel` 命名慣例)。**children 為非字串 ReactNode 時必傳**,否則 SR 只讀得出泛稱「移除」、辨識不出移除哪個 Tag;children 為字串時預設取 children |
| ~~`dismissLabel`~~ | — | **已移除**(2026-07-17 改名 `removeAriaLabel`,2026-11-15 拿掉舊名;dismiss 保留給 Alert/Notice/Toast「通知被忽略」)。升版對照:`dismissLabel="…"` → `removeAriaLabel="…"` |
| `solid` | `boolean` | 深底配對前景模式（12 色相用 step-6 背景：yellow/amber/lime 用深字，其餘色相白字；neutral 用 `--color-neutral-9` 背景 + `--inverse-fg` 文字），預設 false |
| `unbounded` | `boolean` | 預設 false = 寬度 cap 160px;true = 寬度交給 parent constrain（cell-as-input narrow cell 場景），詳「邊界案例」 |

## 圓角與間距

- 圓角：統一 `rounded-md`（4px）
- Tag 與 Tag 之間：`gap-1`（4px）。產品程式寫入當下由 `check_layout_space_magic_numbers.sh` 認得這一種排法（直屬內容全是 Tag 的橫排，`src/tokens/utility-registry.json` 的 `canonical_micro_geometry.tag_row`）；同樣的 class 包別的內容照擋
- Field 內包含 Tag 時，Field 的 padding 改為 **`(field-height − 2px 邊框 − tag-height) / 2`**（sm 3 / md 3 / lg 5），確保 tag **四邊等距**。公式單一來源 = `Field/field-wrapper.tsx` `fieldTagInsetX` / `fieldTagInsetY`（Combobox 三條路徑與 Select tag 模式共用）。**必扣邊框**：padding 在邊框內側量，而垂直置中發生在內高裡(2026-09-15 修前的像素實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。閘：`scripts/gates/browser/tag-field-vertical-inset.mjs` I4（左隙 = 上隙 ±0.5px，含對照組）。

---

## Dismiss（Inline Action）

傳入 `onRemove` callback 時，Tag 自動渲染 remove 按鈕，消費端不需自行建構或知道 inline action 尺寸規格。尺寸 / 互動規則 SSOT 見 `../../patterns/element-anatomy/inline-action.spec.md`（含 neutral host vs colored host 兩支規則；**Tag 有色 / solid variant 屬 colored host**——dismiss icon 繼承 Tag 文字色；**neutral subtle Tag 屬 neutral host**——走預設 `fg-muted` → hover `fg-secondary`，2026-07-30 修正）；每 variant 的 icon 色 + hover 背景見上「Dismiss 行為（Inline Action 客製）」段。

| Tag size | Icon | Hover 背景 | 上下呼吸空間 |
|---|---|---|---|
| sm (20px) | 16px | 18px | 1px |
| md/lg (24px) | 16px | 18px | 3px |

---

## 邊界案例

- **極長文字**:預設寬度 cap 160px(`max-w-40` 等效),超出時文字 truncate ellipsis + **自動包 Tooltip 顯示全文**(Canvas measureText 偵測截斷);`unbounded=true` 時 cap 改由 parent 注入寬度 constrain。
- **Dark mode**:subtle 底(step-1 alpha 公式)/ step-7 文字自動高對比,solid 對比由 `categorical-color-invariants.mjs` I4 機械驗——皆 primitives 層處理,Tag 不 own dark token(見 `color.spec.md`)。
- **Disabled / Loading**:Tag 為純顯示 indicator,無此二 state(見「為何無 StateBehavior」);需互動 state → `Chip`。

---

## 禁止事項

- ❌ Tag 尺寸不引用 field-height token——兩者獨立
- ❌ 不用 gap 處理 icon/dismiss 間距——text padding 已拉開
- ❌ 不用 Tag 做 overlay 通知圓點——那是不同元件（Badge）
- ❌ 不用 color 名稱傳達語義（例：不靠 `red` = 錯誤）——color 是顏色，語義由消費端的內容和上下文決定
- ❌ 不用 prefix/suffix 傳入 remove 按鈕——用 `onRemove` callback，Tag 內部控制渲染

---

## 為何無 StateBehavior

Tag 是**純顯示 indicator**(Family 3 indicator variant,見「與 Button 的差異」段),無 hover / focus / active / selected / disabled 互動狀態——要互動語意改用 `Chip`。僅有的「行為」是 remove(`onRemove` callback,Tag 不管 remove 動畫),close icon 的 hover 屬 Inline Action pattern(`inline-action.spec.md` SSOT),非 Tag 自有。對應 anatomy story:`Overview` + `Inspector` + `ColorMatrix`(solid/subtle)+ `SizeMatrix`,無 StateBehavior。

---

## A11y 預設

Tag 是**純視覺 indicator**(非互動 control,互動版本是 Chip),預設 ARIA 行為:

- **靜態 Tag**(無 `onRemove`):render 為 `<div data-tag-root>`(無 role、`inline-flex`,SR 等價於無語意 generic container,視覺上為 inline-level 跟隨 inline flow)。若 Tag 表達狀態語意(「進行中」「已逾期」),consumer 應在父 region 用 `aria-label` 或視覺 prefix(icon)讓 SR 理解 context
- **Removable Tag**(`onRemove` 存在):inline X close 走 `<ItemInlineActionButton icon={X} size="md" aria-label="移除 {name}" />`(item-anatomy SSOT 的原生 `<button>`,非 `Button` 元件)— 對齊 inline-action canonical(`patterns/element-anatomy/inline-action.spec.md`)。**名稱來源**:`removeAriaLabel` prop 優先,否則取字串 children;**若 children 是非字串 ReactNode(如 avatar + 排版節點)且未傳 `removeAriaLabel`,aria-label 會退化成泛稱「移除」**——多個 Tag 並排時 SR 無法區分移除哪一個,故非字串 children 必傳 `removeAriaLabel`。句型「移除 {name}」/「移除」可經 I18nProvider `tag.remove`(函式,`(name?) => string`,沒有名稱時參數是 undefined)換
- **Keyboard**:靜態 Tag 不取得 focus(無互動);**例外:截斷時條件性 `tabIndex=0`**(2026-07-06 拍板)——全文 tooltip 需鍵盤可達,APG Tooltip pattern 原文「popup 在元素收到鍵盤焦點或 hover 時顯示」= trigger 可 focus 是 W3C 官方前提;Radix Tooltip focus-open 自動生效,未截斷不入 tab 序。dismissible 的 X 走原生 button 鍵盤(Tab → focus → Enter/Space → dismiss)([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/tooltip/tooltip-pattern.html#L27))
- **Color-only 語意警告**:Tag 用色相區分狀態時必有文字 label 或 prefix icon(色盲 user 友好);對齊 WCAG 1.4.1「不僅靠顏色傳達」
- **驗證**:Storybook a11y addon panel 0 critical violation。**對比照實寫**(2026-12-11 BL-033 改;改前寫「WCAG AA contrast ≥ 4.5:1(text)/ 3:1(icon)」,有色 Tag 沒有全部做到):字 4.5:1 / 圖示 3:1 是目標,下面兩處先從寬、不拿 AA 門檻當改色理由 ——(1) **淡底(subtle)的 step-7 前景**(字;圖示與移除 × 不另設色、跟字同色):yellow / lime / amber / green / orange 未達 AA,user 2026-09-29 確認維持 step-7,實測數字與原話住 `../../tokens/color/color.spec.md`「文字色 Step 原則」的「例外：step-6 滿版底色上的字不用 step-7…」那段,本檔不抄;(2) **實心底(solid)的字與移除 ×**:照同檔「已定案(禁再問):類別色實心底的前景以綠色為基準」。這幾格 axe 量到的 color-contrast 記在 `infra/governance/baseline/a11y-baseline.json` 當已知帳。先從寬的依據(user 原話,逐字):「我認為就只是針對某些地方的對比度的檢查可以先從寬 而不是叫你完全耍廢忽視真的是問題的問題欸」(`governance/memory/feedback_propose_discipline.md` Sub-rule 9 更正 2;錨例即有色 Tag 淡底字)—— 從寬 = 仍記帳追蹤,不是不管

## 相關

- `../Badge/badge.spec.md` — 通知計數 / 狀態紅點（overlay 場景）
- `../Chip/chip.spec.md` — 可互動 filter（Tag 的互動版本）
- `../Combobox/combobox.spec.md` — 多選場景會渲染 Tag 陣列
- `../ProfileCard/profile-card.spec.md` — 人員資訊顯示

## 截斷量測不加快取

Tag 用 Canvas `measureText` 判截斷(flex 內 `scrollWidth` 不可靠)。一次量測做三件事:`getComputedStyle`(逼出樣式重算)、`measureText`、讀 `clientWidth`(逼出版面)。

**禁在 measure 內加快取**(實作與理由住 `tag.tsx` `useTruncated` 的 `measure` 註解,本節只留結論):每次呼叫要組兩個字串當鍵(其中一個含 Tag 的 Tailwind class,數百字元)再各查一次 Map,組字串加雜湊比它想省的那兩個瀏覽器呼叫還貴(2026-09-14 同機交錯 CPU 剖析實測退回)。要再嘗試必先重跑同一組對照剖析,拿到比 main 低的數字才可回來。動機與剖析數字 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `avatar.spec.md`
- `badge.spec.md`
- `calendar.spec.md`
- `color.spec.md`
- `inline-action.spec.md`
- `layoutSpace.spec.md`
- `overflow-indicator.spec.md`
- `uiSize.spec.md`
