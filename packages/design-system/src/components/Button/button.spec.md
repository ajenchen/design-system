---
# Story Auto-Compile 結構化 canonical(見 governance/planning/story-auto-compile.md Phase 2)
# Keys 必跟 button.tsx buttonMeta + cva buttonVariants 對齊(compile-time 驗)。
component: Button
family: 3  # Pill Layout
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
variants:
  primary:
    when: "主要 action / CTA。**必 explicit `variant=\"primary\"`,不靠預設**(2026-06-06 起預設改低 emphasis)"
    world-class: ["Polaris Button primary", "Material Filled Button", "Atlassian Primary"]  # ([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.tsx#L48)、[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/button/filled-button.ts#L26-L27)、[來源](https://unpkg.com/@atlaskit/button@25.7.0/dist/es2019/utils/button-appearances.js))
  secondary:
    when: "陪襯 primary 的次要 action"
    # 2026-09-18 更正:本 variant 是**透明底 + 主色框 + 主色字**,不是填色鈕。
    # 舊寫的兩個對照都對不上(一個是有底色無框的填色鈕、一個是中性框),詳下方「世界級對照(per-variant)」。
    world-class: ["Carbon Tertiary Button", "Ant ghost primary Button", "Bootstrap .btn-outline-primary"]  # ([來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/button/_button.scss#L159-L167)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/style/variant.ts#L313-L315)、[來源](https://github.com/twbs/bootstrap/blob/6e1f75f420f68e1d52733b8e407fc7c3766c9dba/scss/mixins/_buttons.scss#L39-L47))
  tertiary:    # ★ labeled cva default(2026-06-06 從 primary 改 — 對齊世界級「預設低 emphasis、按重要程度升」)
    when: "**labeled 按鈕預設** / 第三級 action(tool-like / icon-heavy)。中性外框、清楚可點性,再按重要程度升 primary"
    world-class: ["Material Outlined Button", "Ant Button default", "Polaris secondary"]  # ([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L145-L152)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L134-L141)、[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/button/outlined-button.ts#L25)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L125))
  text:    # ★ iconOnly cva default(2026-06-06 加)
    when: "文字樣式 — low emphasis / toolbar embedded。**iconOnly 按鈕預設**(對齊 action-bar「純動作工具→text」+ Material 3「icon-only = no fill」)"
    world-class: ["Ant Button type=text", "Material Text Button", "Material 3 icon-only no-fill"]
  link:
    when: "外觀像連結。依擺的位置分三種樣子:跟其他按鈕排一組 = 不加 / 句子裡 = `inline` / 內容裡自己一行 = `standalone`;依點了做什麼選元素:做動作 = 原生 button、換頁 = `asChild` 包 `<a href>`(見「連結的三種樣子」)"
    world-class: ["Polaris Link", "Ant Button type=link"]  # ([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L35)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L129))
sizes:
  xs: { when: "row-embedded inline(FileItem rich action / DataTable row action)" }
  sm: { when: "form field-height 28 / compact chrome" }
  md: { when: "default general UI" }   # ★ cva default
  lg: { when: "prominent CTA / stakeholder-facing surface" }
禁止事項:
  - rule: "iconOnly 必傳 aria-label"
    reason: "a11y 硬性要求 — 無 label 盲人讀不到"
    反例: "<Button iconOnly startIcon={X} />"
  - rule: "不自加 embedded=true / dense 類維度"
    reason: "Embedded 情境走 L2 host slot(如 Input.endAction)不擴 Button"
    反例: "Button 加 embedded=true 繞過 L2 分層"
  - rule: "dismiss 走 dismiss prop 不用 destructive"
    reason: "Dismiss 是功能弱化 fg-muted,非破壞性"
    反例: "<Button iconOnly variant=destructive startIcon={X} />"
related:
  近親: [SegmentedControl, SplitButton]
  SSOT-anchor: "button.spec.md → Pill Layout(Family 3 SSOT)"
benchmark:
  - Ant Design Button: github.com/ant-design/ant-design/tree/master/components/button
  - MUI Button: github.com/mui/material-ui/tree/master/packages/mui-material/src/Button
  - Carbon Button: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Button
---


> **Foundational SSOT rationale**(2026-04-25 approved;行數上限與當年「cap 800」的來歷 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> Family 3 (Pill Layout) SSOT owner。SegmentedControlItem / Chip / Tag 繼承 Pill 結構;Dismiss canonical(X icon 色處理)cascade 到全 DS inline actions;Button sm/md/lg 與 Field sm/md/lg size pairing 是系統級 invariant。scope 本質 > 單一元件。

# Button 設計原則

## 定位

Button 是最基礎的互動元件，用於觸發操作或導覽。
基於 shadcn/ui Button，橋接設計系統 token，支援 uiSize 自動縮放([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/button.tsx#L7-L18))。

**Layout Family**：依 `patterns/element-anatomy/element-anatomy.spec.md` 的 4-Family taxonomy,本元件是 **Family 3（Pill Layout）的 SSOT 擁有者 + action trigger sub-profile canonical**。SegmentedControlItem / Chip / Tag 繼承本元件的 Pill Layout 結構。

---

## 何時用

- **觸發 primary action / CTA**:Submit form、Save、Publish、Send、Confirm 等改變 system state 的動作
- **次要 navigation in flow**:Wizard 的 Next / Back、Modal 的 Continue、Onboarding 的 Get started
- **Submit form**:`<Button type="submit">` form 結尾的提交鍵
- **Confirm dialog**:Dialog footer 的 Confirm / Cancel pair(action-bar.spec.md SSOT)
- **Toolbar utility**(xs / sm icon-only):text editor / canvas toolbar 的格式化 / 工具切換

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 純 navigation 跨頁(無 state change)| HTML `<a>` / 路由的連結元件;要連結的外觀 → `<Button variant="link" asChild>` 包 `<a href>`(三種樣子都可以,見「連結的三種樣子」) | Button 語義是「觸發動作」,navigation 用 anchor SR 朗讀「link」而非「button」;`asChild` 時底層就是那個 `<a>`,外觀借 Button |
| 句子裡的導覽(換頁 / 開網址)| `<Button variant="link" inline asChild>` 包 `<a href>` | 底層是真連結,外觀同句中連結;句子裡的**動作**(不換頁)不包 `<a>`,見「連結的三種樣子」 |
| Tab-style 同層切換(總覽 / 成員 / 設定)| `Tabs` / `SegmentedControl` | 「多選一」radio 語義,不是動作觸發 |
| Toggle filter / view-mode 多選一,工具列尺度(列表 / 看板 / 時間軸,跟其他控件並排)| `SegmentedControl`;頁面層級、使用者自建的檢視分頁(尾端「+」新增一個檢視)用 `Tabs` | 同上,不是 `pressed` button;分界照 `../Tabs/tabs.spec.md`「Tabs 與 SegmentedControl 的分界」與「尾端插槽」 |
| Status / data indicator(non-action,例「3 件待處理」label)| `Tag` / `Badge` | Indicator passive 語義(font-normal / cursor-text),Button 是 action(font-medium / cursor-pointer) |
| 一鍵主動作,另有兩三種同一件事的其他做法(建立 / 從範本建立)| `SplitButton` | 兩顆併一組、間隔與焦點框已處理 |
| Avatar / icon 純展示(non-clickable)| `Avatar` / 直接放 lucide 圖示 | 無 interactive 語義不應 Button |

---

## Pill Layout（Family 3 SSOT）

**結構**：

```
[startIcon? 16/20px] [label(兩側隱性 4px 呼吸)] [badge? + endIcon?(內部 4px)]
```

- 單行不 wrap
- Label 兩側隱性 4px 呼吸(icon ↔ label / label ↔ suffix 對稱)
- 右側 suffix(badge + endIcon)內部 4px
- `badge` 傳入 Badge 元件（通知計數指示器）。Badge 層級受按鈕底色的 contrast floor 約束,見 `badge.spec.md`「各容器的 contrast floor 對照」

**間距機制(對齊 button.tsx 實作)**:
- Has-label → 外層 `gap-1`(sm/md/lg;xs 為 `gap-0`)+ label 兩側隱性 `px-1` **並用**:label 兩側對稱呼吸由 `px-1` 單一規則產生;icon ↔ label 實際視覺間距 = gap + padding = 8px(xs 為 4px)
- Icon-only(無 label)→ `ICON_ONLY_BASE`(`aspect-square p-0 min-w-0 gap-0`,padding-free 派)條件移除 padding 與 gap,從 `h-field-X` 推 width=height,flex-center 讓 icon 自然置中

### Sub-profile 1: Action trigger（canonical: Button）

Members: **Button, SegmentedControlItem, Chip**。

| Size | 外距 | 字體 | 字重 | 圖示 | Gap |
|------|------|------|------|------|-----|
| `xs` | `px-2`（8px） | `text-caption`（12px） | `font-medium` | 16px | `gap-0` |
| `sm` | `px-3`（12px） | `text-body`（14px） | `font-medium` | 16px | `gap-1` |
| `md` | `px-3`（12px） | `text-body`（14px） | `font-medium` | 16px | `gap-1` |
| `lg` | `px-3`（12px） | `text-body-lg`（16px） | `font-medium` | 20px | `gap-1` |

**特徵**：padding 較鬆（xs=px-2、sm+=px-3）、font-medium 強調視覺重量、`cursor: pointer`——**因為需要命中區 + 視覺重量搶點擊焦點**。

#### xs 的用途：icon-only 的工具列與列內操作

`xs` 是給 **編輯器工具列與列內操作（表格列、檔案列、卡片裡的 ⋯ / 刪除）的 icon-only 小按鈕**（逐處見 `../../patterns/element-anatomy/inline-action.spec.md`「Real case 表」）：
- **24px 固定**（不隨 density 縮放），配合工具列密集排佈
- **主要用法**: icon-only（無 label 或極短 label），text editor / design canvas toolbar 情境
- **不配對 Field**（Field 家族用 sm/md/lg），純 standalone utility
- **Icon-only 時**套用 `ICON_ONLY_BASE`（`aspect-square p-0 min-w-0 gap-0`，padding-free 派），靠 `aspect-square` 從 `h-field-xs` 推 width=height 產生正方形 hit box（詳「iconOnly 的邊界」節）

雖然 code 允許 xs 帶短 label（text-caption 12px），但**主要場景應該是 icon-only**。有 label 的 compact button 建議直接用 `sm`（28px）。

SegmentedControl 的 xs 遵循相同約束（見 `segmented-control.spec.md`）。

### Sub-profile 2: Data indicator（canonical: Tag）

Members: **Tag**。

| Size | 外距 | 字體 | 字重 | 圖示 | Gap |
|------|------|------|------|------|-----|
| `sm` | `px-1`（4px） | `text-caption`（12px） | `font-medium` | 16px | 隱性（靠 label `px-1`） |
| `md` | `px-1`（4px） | `text-body`（14px） | `font-normal` | 16px | 隱性（靠 label `px-1`） |
| `lg` | `px-1`（4px） | `text-body`（14px） | `font-normal` | 16px | 隱性（靠 label `px-1`） |

**特徵**：padding 較緊（全部 `px-1`）、md / lg 用 font-normal（indicator passive 語意；sm 字小,用 font-medium）、`cursor: text`——**因為是 data indicator 不是 action，視覺是配角不搶焦點**。

### Action vs Indicator 為什麼不統一

Tag md 和 Button xs 同 24px，但：
- Tag md `px-1` / text-body 14px / font-normal / cursor-text
- Button xs `px-2` / text-caption 12px / font-medium / cursor-pointer

**不統一的 DS 內部理由**：
- **padding 跟著 role**：action 要大命中區 + 視覺重量；indicator 要緊湊低視覺權重
- **font-weight 跟著 role**：action medium（吸引點擊）；indicator normal（passive 讀取）
- **font-size 跟著 pairing**：Tag md pair Field md（14px field typography）；Button xs 是 standalone utility button（compact toolbar，用 12px）

**跟 size 無關、跟 role 有關**。寫新 Family 3 元件先確認 role profile。

### Size Pairing 規則

| Pairing | 邏輯 |
|---------|------|
| Tag md ↔ Field md, Tag sm ↔ Field sm | Tag 出現在 Field 內（Combobox 已選 tag、DataTable cell）時視覺對齊 Field 字級 |
| Button sm / md / lg ↔ Field sm / md / lg | Button 配對 Field 時同名對應;在 `<Field>` 裡沒傳 `size` 自動跟 Field,都沒有 = md |
| Button xs = 獨立 utility | 不配對 Field,用於 toolbar compact button |

---

## Variant — 視覺強調等級

Variant 控制**視覺強調等級**（visual weight），不決定語意意圖。

| Variant | 何時使用 |
|---------|----------|
| `primary` | 這個畫面或操作區**最重要的單一主要動作**，每個操作區最多一個 |
| `secondary` | 正面與負面選項**並存**時，代表正面那個（例：儲存草稿 vs 放棄） |
| `tertiary` | **最常用**的非主要按鈕；取消、關閉、一般輔助操作都用這個 |
| `text` | 低視覺權重；適合不需要特別強調的輔助動作 |
| `link` | 外觀像連結。**依擺的位置選樣子**:內容區裡跟其他按鈕排成一組(表單底部、卡片底部、空狀態的按鈕組)→ 不加(按鈕型連結,有高度與內距);句子裡、前後有字 → `inline`(句中連結,有底線);內容裡自己一行(內文下方的「查看全部」「顯示更多」、區塊標題列右側的「查看全部」)→ `standalone`(獨立文字連結,沒有底線)。**依點了做什麼選元素**:做動作(開對話框、展開、選取)→ 原生 button(預設);換頁 / 開網址 → `asChild` 包 `<a href>`。工具列不用(`../../patterns/action-bar/action-bar.spec.md`「三、Variant 與排序」)。完整規則見下方「連結的三種樣子」 |

> **`tertiary` 是日常最常用的變體。** 確認/取消配對、表單與對話框的輔助操作、卡片上的 CTA 幾乎都用 tertiary。工具列裡的按鈕照 `../../patterns/action-bar/action-bar.spec.md`「三之一、tertiary vs text 的選擇」:工具列本身暗示可點,純圖示的工具鈕、整排都無框的帶字鈕用 `text`;同一排已有帶框的帶字鈕時,帶字鈕跟著 `tertiary`(BL-191)。

**tertiary 滑過轉藍(字與框 `--primary-hover`,`button.tsx` tertiary 分支)為什麼保留**(2026-09-27 補寫理由;待辦總帳 A4,2026-09-25 R17 篩為保留,**AI 推導、未逐題經 user 拍板**):同類控件 Chip / SegmentedControl / Field 滑過走中性 `--border-hover`,tertiary 卻走主色 —— 因為它是**動作鈕**,不是選項容器或輸入欄位。世界級對照:Ant Design 的預設按鈕(`type="default"`,對應本元件 tertiary)滑過就是字與框轉 `colorPrimaryHover`(一手:[`components/button/style/token.ts`](https://github.com/ant-design/ant-design/blob/master/components/button/style/token.ts) `defaultHoverColor: token.colorPrimaryHover` / `defaultHoverBorderColor: token.colorPrimaryHover`,2026-09-27 讀 master);本 DS 的 `secondary` 也是字與框轉 `primary-hover`(下方「狀態疊加」表),tertiary 與它同一條「輪廓鈕滑過轉主色」語言,改成中性反而讓兩個輪廓鈕分家。Chip / SegmentedControl 只有**選中態**滑過才轉藍(`chip.tsx` `data-[state=on]:hover:text-primary-hover`),那是「選中 × 滑過」規則,與未選中動作鈕的滑過不同題。

**世界級對照(per-variant)**:
- `primary` ≈ Material `Filled` / Polaris `Primary` / Ant `type="primary"` / Carbon `Primary`([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L124-L126)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Button/Button.tsx#L15-L16)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.tsx#L48)、[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/button/filled-button.ts#L26-L27))
- `secondary` ≈ Carbon `Tertiary` / Ant `ghost`(`color="primary" variant="outlined"`)/ Bootstrap `.btn-outline-primary`([來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/button/_button.scss#L159-L167)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/style/variant.ts#L313-L315)、[來源](https://github.com/twbs/bootstrap/blob/6e1f75f420f68e1d52733b8e407fc7c3766c9dba/scss/mixins/_buttons.scss#L39-L47))
  —— **透明底 + 主色框 + 主色字**(本元件實作:`bg-surface text-primary border-primary`,`button.tsx`)。
  <details><summary>為什麼不是 Material Tonal / Polaris Default / Carbon Secondary(2026-09-18 更正)</summary>([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/_md-comp-filled-tonal-button.scss)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/button/_button.scss#L143-L151))

  這三個對照是錯的,**已更正的只有這行文字,視覺與程式一行未動**:
  - Material `Filled Tonal` 是**填色**鈕:它的 token 清單只有 `container-color`(底色)**沒有任何 outline token** (<https://github.com/material-components/material-web/blob/main/tokens/_md-comp-filled-tonal-button.scss>), 而本元件是透明底 + 有框,兩者剛好相反。
  - Carbon `Secondary` 也是填色:`@include button-theme($button-secondary, transparent, $text-on-color, …)` —— 底色實心、邊框透明; 真正對得上的是 Carbon `Tertiary`:`@include button-theme(transparent, $button-tertiary, $button-tertiary, …)` —— **透明底、框與字同一顆主色**,逐項與本元件相同 (<https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/button/_button.scss>)。
  - Ant 的對應是 `ghost`:底 `token.ghostBg`(透明)、字 `token.colorPrimary`;Ant 的 `default` 才是中性框中性字 (`token.defaultColor` / `token.defaultBorderColor` / `token.defaultBg`, <https://github.com/ant-design/ant-design/blob/master/components/button/style/variant.ts>)—— 中性那組是本元件的 `tertiary`,不是 `secondary`。
  - Bootstrap `button-outline-variant` 把 `--bs-btn-color` 與 `--bs-btn-border-color` 都設成同一個變體色(mixin 參數 `$color`)、底維持透明 (<https://github.com/twbs/bootstrap/blob/main/scss/mixins/_buttons.scss>),是最直白的同款。

  **`tertiary` 對的是 Polaris `secondary`,不是 Polaris `tertiary`**:Polaris 的 tertiary 沒有框也沒有底(`.variantTertiary` 不設 box-shadow,沿用 `.Button` 的 `--pc-button-box-shadow: transparent`、`--pc-button-bg: transparent`),本元件 tertiary 是中性框中性字;Polaris 有框的中性鈕是 `secondary`(`--p-shadow-button` + `--p-color-bg-fill`)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L145-L152))。
  </details>
- `tertiary` ≈ Material `Outlined` / Ant `type="default"` / Polaris `secondary`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L134-L141)、[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/button/outlined-button.ts#L25)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L125))
- `text` ≈ Material `Text` / Polaris `tertiary` / Ant `type="text"` / Atlassian `subtle`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L154-L155)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L145-L152)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L130)、[來源](https://unpkg.com/@atlaskit/button@25.7.0/dist/types/old-button/types.d.ts))
- `link` ≈ Polaris `Plain+removeUnderline=false` / Ant `type="link"`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L160)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L129))

### 連結的三種樣子(按鈕型 / 句中 / 獨立文字)

**依擺的位置選樣子,依點了做什麼選元素**(2026-12-11,BL-432)。出處:② 句中連結來自 2026-12-10 BL-411 擴選提示列,user 原話「提示改成灰底加句中連結，然後提示要有前綴 info icon」;三種的分法來自 user 2026-12-11 ——「所以意思是連結型按鈕會分兩種，一種跟按鈕尺寸長得一樣另一種跟純文字連結幾乎長得一樣只差在不會有底線」「此外也會有純文字連結」,同日更早問的「但是點擊不是另開新頁且hover不得出現底線之類的？」;「底線看位置、元素看功能」是協調者據此提的修正版(AI 建議,user 的分法原本隱含「動作無底線、換頁有底線」,與句中一律底線衝突),user 同日採納:「確保符合我們一致的設計語言且不違背世界級的設計就照你建議確保SSOT確保沒有漂移」。

| 樣子 | 擺的位置(何時用) | 長相 | 寫法 |
|---|---|---|---|
| ① 按鈕型連結 | 內容區裡跟其他按鈕排成一組:表單底部、卡片底部、空狀態的按鈕組。工具列不用(`../../patterns/action-bar/action-bar.spec.md`「三、Variant 與排序」) | 跟同尺寸按鈕同高、有左右內距、沒有底線,滑過換字色 | `<Button variant="link">` |
| ② 句中連結 | 句子裡、前後有字(例:擴選提示列「已選取本頁全部 50 個。點此選取全部 5,370 個項目」) | 沒有高度、內距、最小寬與框;字型、字級、字重、行高跟著句子;平常就有底線,滑過只換色 | `<Button variant="link" inline>` |
| ③ 獨立文字連結 | 內容裡自己一行:內文下方的「查看全部」「顯示更多」、區塊標題列右側的「查看全部」 | 與 ② 同一個沒有盒子的外形與字型繼承,只差**沒有底線**:字的左緣就是盒的左緣,跟上下的內文同一條邊(放在任何容器裡盒都是字的寬,見下方「② ③ 共同的部分」);滑過只換字色,底線不出現也不消失 | `<Button variant="link" standalone>` |

**選元素**:點了做動作(開對話框、展開、選取)→ 原生 `<button type="button">`(預設);換頁 / 開網址 → 同一個樣子加 `asChild` 包 `<a href>`(例:`<Button variant="link" standalone asChild><a href="/approvals/history">查看全部</a></Button>`),外觀與三種一致、底層是真連結(讀屏念「連結」,可在新分頁開、可複製網址;同上方「何時不用」表第一列)。站外網址開新分頁與讀屏預告照 `../LinkInput/link-input.spec.md`「新分頁預告」。`inline` / `standalone` 只配 `variant="link"`,兩者擇一(兩個都傳時照 `inline` 畫、開發期 `console.warn`),**DS 不替你判斷**是哪一種 —— 寫的人依位置明寫。

**② ③ 共同的部分**(`button.tsx` 的 `TEXT_LINK_CLASSES`,② 再加底線;底、框、字色與滑過 / 按住 / 停用的顏色同 `link`,三種共用 `LINK_TONE` 一處):沒有盒子,所以不收 `size` / `startIcon` / `endIcon` / `badge` / `overlayBadge` / `iconOnly` / `dismiss` / `loading` / `pressed` / `width`(傳了會被忽略,開發期 `console.warn` 列出是哪幾個)。不加 `asChild` 時 DOM 是原生 `<button type="button">`:Tab 停得到、Enter / 空白觸發、`disabled` + `disabledReason` 照常;焦點框往內畫(`focus-visible:focus-ring-inset`:句中的字上下貼著行的邊,單行標題會把往外的框裁掉,屬 `ds-canonical/references/focus-canonical.md`「框怎麼畫」的「被裁切／貼鄰居」;③ 用同一個框,兩者只差底線)。原生 `<button>` 寫 `display: inline` 時瀏覽器仍以 inline-block 排(2026-12-11 Chromium 實測 computed display = `inline-block`):同基線、不撐高,但連結那段字不會在中間換行,放不下時整段移到下一行 —— 連結字要短。命中區 = 字的盒,滑過換字色,合 `ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 1 條。**任何容器都是字的盒**(`w-fit text-start`):放進會撐開子項的容器(`flex flex-col` 沒寫 `items-start`、`grid`)時,原生 `<button>` 會被撐滿整列、瀏覽器預設的置中讓字離開內文的左緣(2026-12-11 核對實量:480px 容器裡差 212px),所以盒寬固定為字寬、字從左緣起排;兩面對照在 `scripts/gates/browser/button-variant-invariant.mjs --browser`(三種容器裡字左緣與內文、盒寬與字寬各差 ≤ 1px)。

**底線**:② 平常就有底線(`underline`,寫法同 FileItem 錯誤說明裡的「查看紀錄」,`../FileItem/file-item.spec.md`「Description ReactNode 可含 clickable 元素」);滑過只換色、底線不增不減(同 `tokens/color/color.spec.md`「連結 hover = 換色」)。① 與 ③ 不在句子裡,不加。依據:句中連結若只靠顏色跟前後文區分,W3C F73 判為不合格 1.4.1,原文「Link underlines or some other non-color visual distinction are required」(範圍:對看得到顏色的人可辨認時;https://www.w3.org/WAI/WCAG22/Techniques/failures/F73);G183 只在連結「only distinguished from the surrounding static text through the use of a different color」時才放行,條件是連結字對周圍文字至少 3:1(https://www.w3.org/WAI/WCAG22/Techniques/general/G183),而 2026-12-11 實測 `text-primary` 對周圍文字只有 2.92:1。底線只看位置,不拿來分站內站外(見下方「世界級對照」)。這條是 AI 推導(2026-12-11 協調者依上述量測判定,BL-411),不是 user 拍板。

**擺錯位置時的開發提醒**(四種都算「寫錯」,不可認領 —— 分類是 AI 推導,經 user「就照你建議」採納;(d) 是 AI 決定,2026-12-11 依 BL-432【剩餘】(4)「並決定按鈕型連結放進句子要不要提醒改 ②」補上):(a) 按鈕型連結單獨放在內容裡 —— 同一行沒有其他按鈕、也沒有字,且字左緣比同容器上一個區塊的字左緣多縮的量 = 它自己的左留白(容差 1px;靠右擺的量右緣;整寬或置中的不報)→ 提醒改用 ③;(b) ③ 放進句子 —— 同一行前後有非空白文字 → 提醒改用 ②;(c) ② 自己一行 —— 同一行前後沒有文字 → 提醒改用 ③;(d) 按鈕型連結放進句子 —— 同一行前後有非空白文字 → 提醒改用 ②(句子裡的連結一律 ②,上面三列表「句子裡、前後有字」那一列不分樣子;同一行有字時判 (d)、不判 (a))。「同一行」= 跟連結在同一個行內排版:flex / grid 的子項不算(區塊標題列右側的「查看全部」不算放進句子)。四個代號、類別與說明只住 DS 開發提醒出口的登記表(`lib/dev-warnings.ts` 的 `DS_DEV_WARNINGS`:`button/link-button-alone-in-content`、`button/standalone-link-in-sentence`、`button/inline-link-on-own-line`、`button/link-button-in-sentence`),`link-placement.ts` 的 `LinkPlacementCode` 從登記表推出、不另寫一份。判斷式是純函式 `link-placement.ts` 的 `judgeLinkPlacement`(判定表與兩面對照組:`scripts/gates/browser/button-variant-invariant.mjs` R6);量在 `link-placement-measure.ts`:只在開發模式(`process.env.NODE_ENV !== 'production'`,正式建置整段連同 import 被刪)、瀏覽器端、掛載後量一次;只讀 —— 字與盒的位置(`getBoundingClientRect`、`Range`),以及判斷「是不是行內的一段、是不是絕對定位、左右方向、內距與最小寬」要讀的計算樣式(`getComputedStyle`)—— 不寫任何樣式,只為提醒、不拿來改排版。**現況**:已接上(2026-12-11)—— Button 掛載後量一次,擺錯就經唯一出口 `dsDevWarn` 印出;開發模式建置的兩面對照是 `scripts/gates/browser/button-variant-invariant.mjs` R9(`--browser`:審核意見下方的按鈕型連結要報、改成 ③ 不報、跟按鈕排一組不報、句中 ③ 要報、自己一行的 ② 要報、句中按鈕型連結要報;正式建置同一份夾具 0 則、打包裡沒有提醒字句)。

**世界級對照**:連結的樣子看位置 —— Carbon 把連結分成 Standalone「Used on their own or directly following content and do not use underlines.」與 Inline「Used within a sentence or paragraph and is styled with an underline.」(https://carbondesignsystem.com/components/link/usage/ ,2026-12-11 讀;範圍:Carbon 的獨立連結「only have an underline in the hover state, focus state, and active state.」—— 本 DS 的 ③ 滑過不出底線,照 DS 自己的「連結 hover = 換色」與本段開頭的 user 原話,M23);Atlassian 預設有底線「The default link appearance has an underline and color, making it distinguishable from regular text」,動作與導覽分元素「Links are for navigation and URL changes, while buttons are for on-page actions such as form submissions or opening modals.」(https://atlassian.design/components/link/usage ,2026-12-11 讀;範圍:這句講的是元素選擇,本 DS 的動作一律是原生 button、只借連結的外觀);GOV.UK 預設底線「Links are blue and underlined by default.」,拿掉底線只在「Only do this if the context tells the user that the text is a link, even without the underline.」(https://design-system.service.gov.uk/styles/links/ ,2026-12-11 讀;範圍:只在情境本身讓人看得出那段字是連結時 —— ③ 自己一行、緊跟在內容後面算不算,是 AI 依 Carbon Standalone「Used on their own or directly following content」的定義判定為算);Primer Link 的 `inline`「Set to true for links adjacent to text, underlining them for clear visibility and improved accessibility.」(https://primer.style/product/components/link/ ;原始碼 https://github.com/primer/react/blob/main/packages/react/src/Link/Link.tsx#L23-L28,2026-12-10 讀 main)。沒有網址的連結用 `<button>`、放進文字裡 —— MUI 文件「If a link doesn't have a meaningful href, it should be rendered using a `<button>` element」(https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/links/links.md#L46);Polaris Link 沒傳 `url` 時渲染 `<button type="button">`(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L58-L82),放在 Banner 文字裡自動改單色(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L50)。**命名**:`inline` 同 Carbon Link 的 `inline`「Specify whether you want the inline version of this control」(https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Link/Link.tsx#L44-L47)與 Primer Link 的 `inline`(同上);`standalone` 同 Carbon usage 的 Standalone(同上)與 React Spectrum S2 Link 的 `isStandalone`「Whether the link is on its own vs inside a longer string of text.」(https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Link.tsx ,2026-12-11 讀 main;本 DS 的布林參數不加 `is`,同 `inline` / `iconOnly` / `loading`)。用 prop 不另開元件(M18 Sub-rule M21 第 1 題:Button 加 prop 就做得到同一個 DOM)。

---

## danger prop — 語意意圖

`danger` 是 boolean prop，疊加在 variant 上，將顏色改為紅色。
**視覺強調等級（variant）與語意意圖（danger）分開表達，互相獨立。**

| 組合 | 使用場景 |
|------|----------|
| `primary` + `danger` | **立即且不可逆**——點下去就執行，**後面**沒有下一層確認（例：確認對話框的最後一顆） |
| 一般樣式，不加 `danger` | **還會再跳確認的預設**：紅色留給確認框最後那一顆 |
| `secondary` + `danger` | 還會再跳確認，而且產品想在按下去之前就提醒 |
| `text` + `danger` | 同上，用在工具列的刪除圖示這類低強調的位置 |

**還會再跳確認的,黑字或紅字由產品決定**:DS 預設黑字,不限制改成紅字(user 2026-12-23 逐字「會再跳確認的預設黑字類型按鈕，不限制消費者自行改為紅字類型按鈕？」)。兩個位置建議留在預設:批次操作列(`../BulkActionBar/bulk-action-bar.spec.md`「Slot」)、清單與表格列尾的刪除圖示(每一列都有一顆,加了整欄都紅)【AI 推導】。

---

## 常見配對模式

```tsx
// 一般操作區（最常見）
<Button variant="primary">確認</Button>
<Button variant="tertiary">取消</Button>

// 正面 vs 負面選擇
<Button variant="secondary">儲存草稿</Button>
<Button variant="secondary" danger>放棄變更</Button>

// 立即危險操作（確認對話框最後一步，點下去就執行）
<Button variant="primary" danger startIcon={Trash2}>永久刪除</Button>
<Button variant="tertiary">取消</Button>
```

---

## Size（各檔用在哪）

尺寸有四種，高度隨 `data-ui-size` 自動縮放（`xs` 除外）。
icon-only 不是獨立尺寸——加上 `iconOnly` prop 讓任何尺寸變正方形。

| Size | 何時使用 |
|------|----------|
| `xs` | 列內操作（表格列、檔案列、卡片裡的 ⋯ / 刪除）、編輯器工具列的圖示鈕。固定尺寸，不隨 density 縮放 |
| `sm` | 一般工具列 |
| `md` | **預設**。表單、對話框 |
| `lg` | 頁面主要 CTA |

---

## Icon

所有 icon 來自 `lucide-react`，禁止使用其他來源。

**兩個 icon prop 的語意不同：**

| Prop | 語意 |
|------|------|
| `startIcon` | **描述這個按鈕做什麼**——是 label 的圖示說明（Plus、Save、Download、Trash2） |
| `endIcon` | **指示按鈕會開啟下一層**——告訴使用者點了還有更多（ChevronDown、ChevronRight）。**只在有字的鈕上**:只有圖示、會開選單的鈕(含 ⋯ 與群組收合 ∨)不畫箭頭(user 2026-11-28「工具列箭頭照你建議」,核准甲:有字的選單鈕才畫、只有圖示的不畫;待辦 BL-043,研究摘要與出處見 `governance/backlog/items.json` BL-043) |

`endIcon` 不應放動詞性圖示（如 Download、Trash2），否則使用者會誤以為右側有獨立的第二個操作。按下去不開下一層(直接執行)的鈕不放箭頭(例:ProfileCard 語音通話直接撥出,BL-044)。

**下拉箭頭的尺寸**(user 2026-11-28「箭頭尺寸那題確認過可以符合我們ds一致的設計語言且不違背世界級的設計就照你建議」,核准 C;BL-043):箭頭盒 xs / sm / md **10px**、lg **12px**(主圖示 16 / 20 不變,箭頭 ÷ 主圖示 0.625 / 0.6,在研究查證的比例範圍 0.42–0.625 內;研究原文與逐家出處同上列);**線粗 = 旁邊主圖示的實畫線粗**,不隨箭頭盒變細:xs / sm / md 1.17px、lg 1.46px(= 主圖示的線粗 1.75 / 24 × 主圖示 16 / 20 —— 主圖示經 `styles/base.css` `.lucide[stroke-width='2']` 從 Lucide 原廠 2 調細成 1.75、等比縮放;箭頭用 Lucide `absoluteStrokeWidth` 鎖同一個像素值)。出處:user 2026-12-06「箭頭跟旁邊主圖示同粗就沒問題」(定案乙,BL-270;0.1.0-beta.154–160 是 1.33 / 1.67px,當時拿原廠 2 算、漏了 base.css 調細,箭頭比主圖示略粗);顏色跟字同色(不調淡 —— item-anatomy.spec.md「Icon 色彩原則」的 `fg-muted` 只管選單列與欄位)。主圖示、字、內距、間距不動。常數 `tokens/uiSize/icon-size.ts` `DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`;Chip(固定 sm → 10)與 TabsTrigger(endIcon 是箭頭時)同一套。

### 溢出選單

溢出的位置、類型、判斷規則，見 `action-bar.spec.md`。

### iconOnly 的邊界

`iconOnly` 嚴格定義為「只有一個 icon，正方形」，不可與 `endIcon` 或 `badge` 並用。

**Idiom**(2026-04-25 重訂為「正方形、零內距」:寬由 `h-field-X` 推出、icon 置中,不靠內距撐出尺寸,跟同尺寸文字鈕同高)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L276-L279)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L310-L313)):

完整 rationale(包含 2026-04-25 從 padding-formula 派切換的 bug origin)+ 4 家世界級對照 → **SSOT 在 `tokens/uiSize/uiSize.spec.md`「Icon-only 元件的 padding canonical」節**。本 spec 不重複,只 pointer。

**icon-only 按鈕內建自動 tooltip：** 當 `iconOnly` 為 true(或任何畫面上沒有字、帶 `aria-label` 的按鈕)且非 `asChild` 時，Button 自動以 `aria-label` 的值渲染 tooltip（`asChild` 因 Radix Slot 單 child 限制不包 Tooltip，consumer 需自包）。開發者不需要額外包 `<Tooltip>`——tooltip 是元件保證的行為，不是開發者「記得要加」的外部組合。

`aria-label` 是給螢幕閱讀器的，tooltip 是給所有人看的，兩者語意相同，由同一個值驅動。

需要附加元素時有兩種明確 pattern：

**只有圖示、會開選單**——只放圖示:`iconOnly` + `aria-label`,**不畫下拉箭頭**(2026-11-28 起,核准出處與 user 原話見上方 `endIcon` 列)。會開選單由觸發點的 `aria-haspopup` / `aria-expanded` 告訴讀屏;滑過自動 tooltip 顯示名稱。傳了 `endIcon` 卻沒有字 → dev 警告。

**icon + overlay 角標**——**只適用 `iconOnly` Button**。canonical 走 `<Button iconOnly overlayBadge={<Badge .../>} />` prop,內部把 badge 相對於 icon 視覺重心定位(不是 button chrome padding)。**禁止** consumer 手刻 `<div relative><Button/><Badge absolute/></div>`——padding 差距會讓 badge 飄到 chrome 角,離 icon 太遠失去語義連結。

**有 label 的 Button 禁止用 overlay Badge**——label 撐寬後 badge 會跑到按鈕右邊緣,跟 icon 語義脫鉤。若需傳達「這個 action 有 N 個待辦」用 **inline badge**(`<Button badge={<Badge/>}>...</Button>`,badge 跟 label 並列在右),或改 `iconOnly` 後走 overlay。完整規則見 `badge.spec.md`「Overlay 適用元件 canonical」節(明示 overlay 只疊在 iconOnly Button / Avatar / 純 Icon 三類「單一視覺重心」anchor)。

---

## 狀態

### Dark mode

由 semantic token(`--primary` / `--error` / `--foreground` 等)自動切換,無自訂 dark palette。詳見 `../../tokens/color/color.spec.md`。

### disabled

- 防止表單重複送出、避免使用者因延遲而重複點擊
- `disabled` 本身**不代表**正在載入；若需傳達載入中，應同時設定 `loading`。**握著焦點的那一刻被停用 → 不轉原生 `disabled`**(2026-10-01;確認頁 F9 ②『按鈕忙碌 / 被停用時焦點留在原處』;user 2026-10-21 回「照你建議，但是這裡我看不懂你在講什麼，但你之前丟給我的deploy preview，我認為看起來沒有大礙」):改 `aria-disabled` + `data-disabled-focusable`、擋掉觸發、長相與原生停用相同,焦點留在原鈕,焦點離開後才回原生 disabled(Tab 序與今天相同)。規則、根因(HTML focus fixup)、七家出處與機制住 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」,本檔只放指標
- **停用但說明原因**(`disabledReason`,配 `disabled`;2026-12-04,BL-185):不轉原生 `disabled`,改 `aria-disabled` + 擋掉觸發,Tab 停得到;滑過或聚焦出 Tooltip 說原因(沒有字的鈕:名稱一行、原因一行),讀屏固定念原因(`aria-describedby`)。長相 = 下方「狀態疊加」表 `aria-disabled` 列。沒給原因照舊原生停用。規則與出處住 `ds-canonical/references/keyboard-model-canonical.md`「一串裡停用、但說明原因的項目」的「單獨的按鈕與 assist chip」,本檔只放指標;`asChild` 不適用
- disabled 時互動色 / 狀態色完全移除，統一回到 neutral——避免「可用但弱化」的視覺誤導
- danger 在 disabled 時同樣消失，呈現與非 danger 版本相同的外觀
- `pressed` + disabled 並存:**disabled 視覺優先**——pressed 底色被 disabled token 取代(state > emphasis,同 M24 precedence;`aria-pressed` 語意仍保留)
- 常見誤解:「disabled 時 badge 還能傳達待辦數」——badge 不應與 disabled / loading 並存(使用者無法互動,計數成誤導;規則同 loading 段)

### loading

顯示 `CircularProgress`(indeterminate),設定 `aria-busy`,**可聚焦的停用**:`aria-disabled` + `data-disabled-focusable`、擋掉 click 與表單隱含送出、焦點留著、Tab 走得到(2026-10-01,確認頁 F9 ②,user 回覆同上「disabled」段;待辦總帳 N69)。長相與原生停用相同 —— 靜止、滑過、按住都是(灰底、禁止符號游標;`styles/base.css` 把 `disabled:` 變體擴成「原生 :disabled 或 [data-disabled-focusable]」,`button.tsx` 在這個狀態拿掉 `aria-disabled:` 開頭的那一整組 class),**不是**下方「狀態疊加」表 `aria-disabled` 列那套不透明度 + 滑過釘在原本填色的長相(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-look)。規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」。disabled + loading 並存時視覺同樣是 disabled neutral token 為底,spinner 照常渲染(`text-current` 繼承 disabled 文字色)。

**CircularProgress 永遠在左側(`startIcon` 位置)**,方向與行動發起一致:
- 有 `startIcon` → icon 換成 CircularProgress(同位置替換)
- 無 `startIcon` → CircularProgress 加在文字左邊

`endIcon` 在 loading 時維持顯示(如 ChevronDown 指示下拉仍可展開)。

**`badge` 不應出現在 loading 或 disabled 狀態。** Badge 傳達的是「有 N 件待處理」，但按鈕不可互動時使用者無法處理——繼續顯示計數是誤導。業務端應在進入 loading / disabled 前移除 badge。元件不會自動隱藏（避免替業務做判斷），但設計原則上不應出現這個組合。

### pressed（toggle）

`pressed` 設定時 Button 自動寫入 `aria-pressed` + `data-state`，由 `variant × pressedTone` compoundVariants 套樣式。**僅 `secondary` / `tertiary` / `text` 有視覺；primary / link 無效果**。**`secondary` × `neutral` 的已按下是疊層不換底**(2026-09-29,待辦總帳 N7):secondary 的靜止底是 `--surface`(「底」),依 `color.spec.md`「Hover 換色配對總則」第 2 列「底不換、疊一層」用 `bg-interaction-selected` 家族;換底的話深色 `--surface` 與 `--neutral-selected` 都是白 8%,已按下會跟未按下一模一樣(#1E1E1E)。淺色疊層結果與換底相同,階梯仍是 2→3→4。

**`pressedTone`**(v12):

| 值 | 視覺 | 情境（world-class）|
|---|---|---|
| `'emphasis'` ★ | 淡藍底 / primary 字 | toolbar 的功能切換鈕、篩選、面板開關(按下去改變畫面狀態、需要一眼看出「開著」的鈕)|
| `'neutral'` | 灰底 / foreground 字;已按下 `neutral-selected` → 滑過 `-selected-hover` → 按住 `-selected-active`(2→3→4 階,user 2026-09-25 選『甲：保留，維持 2→3→4 (Recommended)』,選項由 AI 提供) | **可取消**的切換鈕(再點一次就關掉),需要比預設藍底低一級的強調時。**不用於導覽 / 目前頁**:再點不會取消的是「選中列」,走列元件(`MenuItem` / `SidebarMenuButton`),選中列滑過釘住 —— owner = `patterns/element-anatomy/item-anatomy.spec.md`「選中 × 互動疊加」(本格是全家族唯一 owner;`tokens/color/color.spec.md` 同寫 `-selected-hover`「可取消切換鈕專屬、列元件禁用」)。|

```tsx
<Button variant="text" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選" />              {/* emphasis default */}
<Button variant="tertiary" pressed={filterOn} startIcon={Filter}>只看未完成</Button>                  {/* emphasis */}
<Button variant="text" pressed={showGrid} pressedTone="neutral" startIcon={Grid3x3}>顯示格線</Button> {/* neutral:再點一次關掉 */}
```

靜態快照(不必真人滑過也看得到各狀態,M15):`button.anatomy.stories.tsx`「狀態行為」的「灰色已按下切換鈕」與「狀態疊加」兩段。

### 狀態疊加(開啟中 / pressed / aria-disabled)

原則:**開啟中 = 自己的 hover**(`patterns/element-anatomy/inline-action.spec.md`「互動狀態」表 overlay 開啟列:同 host hover);**停用不給互動回饋**(hover / active 釘在靜止)。

| 疊加 | 視覺 |
|---|---|
| 浮層觸發鈕開啟中(`data-state=open`) | 維持該按鈕自己的 hover:secondary / tertiary 字與框 `primary-hover`;text 底 `neutral-hover`;**primary 底 `primary-hover`;link 字 `primary-hover`**;danger 用自己的 `error-hover`(primary+danger 底、secondary+danger 字與框、text+danger 字)。2026-09-29(待辦總帳 C13)補 primary / link:「開啟中」這件事對每個 variant 意思都一樣(浮層是它打開的),DS 既已選「給」,就不為單一 variant 開例外,這兩個 variant 只是同一條規則的落地([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L79-L84)) |
| pressed × hover / active | emphasis:底色與框**釘住**,只有字換 `primary-hover` / `-active`;neutral:底換 `neutral-selected-hover` / `-active`,字與框釘住 |
| pressed × 開啟中 | = pressed × hover(Radix 把 `data-state` 改寫成 `open`,由 `aria-pressed` 分支承擔,不套 variant 的開啟樣式) |
| `aria-disabled` | 靜止樣式 + `opacity-disabled`;hover / active **釘在靜止**(pressed 則釘在按下的靜止)。與原生 `disabled` 同樣不給回饋,差別在 Tab 停得到、聚焦也出 Tooltip、讀屏念原因(兩者都保留指標事件 —— `button.tsx` 基底 class 旁 2026-09-29 那段註解;`disabledReason` 的停用鈕就是這一列,見「disabled」段)。**例外**:忙碌 / 握著焦點時被停用的可聚焦停用(`data-disabled-focusable`)走原生停用的長相,不走這一列(見「loading」段) |

### Dismiss 視覺類(X close only)

**Dismiss 語意嚴格 = 「關閉 surface / 忽略訊息」— 只屬 X(close)icon**。Trash / Delete / Remove / Clear **不是 dismiss**(見 inline-action.spec.md「Dismiss canonical — X close only」)。

#### `dismiss` prop 規則(X close 專用)

| 屬性 | 規則 | 為什麼 |
|------|------|--------|
| `variant` | **強制 `text`**(由 `dismiss` prop 內部 override)| 其他 variant chrome 太強,搶 dismiss 弱化語意 |
| Icon 色 default | **`fg-muted`**(override Button text variant 預設 `foreground`) | 對齊 Inline Action dismiss 弱化,cross-implementation 一致 |
| Icon 色 hover | `fg-secondary` | 對齊 Inline Action 的一階 hover |
| `iconOnly` | **強制 true** | dismiss 必 icon-only,帶 label 違反「可忽略」本質 |

#### 觸發條件(Button 限定)

**觸發** `dismiss` prop override:
- `<Button dismiss />` 明示(唯一機械觸發;Button 無 `onClose` / `onDismiss` prop,不依 callback 自動觸發)
- 語意判準:consumer 的點擊語意是 X close(關閉 surface / 忽略訊息)→ 應傳 `dismiss`

**不該用 dismiss**(這些 callback 語意非 dismiss):
- `onRemove` — collection 層面移除 item(用一般 Button / Inline Action)
- `onClear` — 欄位清空 value(用 Inline Action)
- `onDelete` — destructive remove(用一般 primitive,icon 選 Trash 自帶破壞性語意)

#### 典型 case

- Dialog / Sheet / Popover / Alert **chrome corner close X** → `<Button iconOnly dismiss />`(action group region;corner 左側可並排 refresh / share + Separator)
- Toast / Coachmark corner close X → 同上
- BulkActionBar 最左的 ✕(清除選取 = 整條列收起)→ `<Button iconOnly dismiss size="md" />`(`../BulkActionBar/bulk-action-bar.spec.md`「Slot」)
- FileItem / DataTable **row delete(Trash icon)**→ 一律 Button xs,**不套 dismiss**
- Tag dismiss X / Input clear X → Inline Action(host chrome padding 內,不是 Button)

完整 predicate 見 `patterns/element-anatomy/inline-action.spec.md`「Predicate:Inline Action vs Button iconOnly」+「Dismiss canonical — X close only」。

#### `data-unbounded` attribute(2026-04-22 v5 canonical)

Button 自動加 **`data-unbounded="true"`** attribute 當 **`variant === 'text'` OR `dismiss === true`** 任一成立。這是 DS-wide 視覺邊界 marker,讓容器(如 SurfaceHeader)可用 CSS selector 對無視覺邊界 button 套 layout 調整。

**實際應用**:`SurfaceHeader` 內建 CSS rule(SSOT 在 `overlay-surface.tsx` `CHROME_UNBOUNDED_SLOT`,此處僅引述不重述完整公式;`SurfaceFooter` 不套此 rule):
寫法 = `styles/base.css` `line-bleed`:上下外距各 (標題一行 `--surface-chrome-slot-h` − 鈕高 `--field-height-sm`) ÷ 2;右側操作區裡的鈕改由整區縮位(同檔 `ACTIONS_GROUP_SLOT`)。
→ slot 高度由 `--surface-chrome-slot-h` 參數化(default 衍生 `calc(var(--font-body-lg-size)*1.5)`=24;Popover-tier override = `COMPACT_HEADER_SLOT` 衍生 21;皆 title 字級改自動跟)
→ default(md): my=-2px / lg: my=-4px
→ 效果:Button native size 不變(sm 28/32,命中區亦同 —— 命中 ≡ 可視,owner = `ds-canonical/references/hit-area-canonical.md`),**layout 佔位縮到 24**(等效 xs 幾何),header = 24 + 2×tight = 48/56 = `--chrome-header-height` ✓

**詳**:`patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」+ `../../patterns/header-canonical/header-canonical.spec.md`「Chrome header 選型 canonical」。

**Consumer 無需手動加**:Button 自動設。若 consumer 自刻非 Button 的 unbounded control(罕見),可手動加 `data-unbounded="true"` 加入 canonical。**反面的記號**(0.1.0-beta.160,BL-082 C2 / C3):`primary` / `secondary` / `tertiary` 自動帶 class `framed-control`(寫在 `buttonVariants` 畫框的那一組 class 裡;`text` / `link` 沒有框、不帶)= 看得見框的控件,沒有樣式 —— 貼內容的小容器那一邊直接碰到它時,容器自己給 `loose`;規則與誰帶記號只住 `../../tokens/layoutSpace/layoutSpace.spec.md`「元件角色」的「看得見框的控件的記號」段。

#### 在 Field 純顯示裡當控件(2026-11-26)

Button 在 `<Field>` 裡、沒有框(`text` / `link`)且不是只有圖示時另掛 `data-field-frameless-action`(與 `data-unbounded` 分開:那個只管垂直縮位、不含 `link`)。`<Field mode="view">` 時沒有框的按鈕收掉左右內距、左右框寬與最小寬,字 / 圖示齊標籤左緣;有框的按鈕不動(框本來就齊左)。規則、出處(user C9「可見元素的邊界要看起來對齊」)與閘只住 `../Field/field.spec.md`「閱讀情境」的「檢視態的按鈕」,本檔不重述。

### dismiss 的禁止事項

- ❌ Trash / Delete / Clear(清空欄位值)套 `dismiss` prop — 語意誤用;destructive/clear 本身有明確語意,弱化會混淆
- ❌ Dismiss Button 帶 label(「關閉」/ Close)— 雙重 affordance 違反本質
- ❌ Dismiss Button 用 `variant="primary/secondary/tertiary"` — `dismiss` prop 內部強制 text,傳其他 variant 無效
- ❌ X close 用 Inline Action 在 chrome corner — corner 屬 action group region(多 action 排列 + Separator),必 Button

> **多選一（radio group）不要用 `pressed`。** 工具列尺度的視圖切換（清單 / 看板 / 時間軸，三選一）是 radio group 語意，應使用 Segmented Control；頁面層級、使用者自建的檢視分頁用 Tabs（`../Tabs/tabs.spec.md`「Tabs 與 SegmentedControl 的分界」）。`pressed` 只描述「這個按鈕自己的功能是否開啟」。

> **`pressed` 與 `:active` 的差異**——`:active` 是 CSS 瞬間 click 回饋（按下去那一刻），`pressed` 是 ARIA 持續 toggle on 狀態（按下後一直維持）。Button text variant 的 pressed 狀態同時支援 `:active`（再次點擊時的深一階回饋），兩者透過不同 token 表達（見 `color.spec.md` 的「active vs selected」段落）。

---

## 按鈕排列

排序、分隔線、溢出規則的 single source of truth 在 `action-bar.spec.md`。

### 垂直排列

所有按鈕撐滿容器寬度（`width="fill"`;直排的 `<ButtonGroup orientation="vertical">` 自動套用,按鈕上明寫的 `width` 勝過群組）。**最希望被點擊的按鈕放最上方**——視覺動線由上往下。

**寬度參數**(2026-11-15,user 2026-11-11 決策頁「尺寸:甲」):Button 的寬度模式叫 `width`,`'hug'`(預設,跟內容)/ `'fill'`(撐滿父容器);直排的 `<ButtonGroup>` 裡沒傳時自動 `'fill'`。2026-11-15 前叫布林 `fullWidth`(`fullWidth` = `width="fill"`),已移除、不留舊名(0.x 相容政策,`ds-canonical/references/props-naming.md`「相容政策」)。Button 不收數字寬 —— 按鈕寬度交給內容或版面【AI 推導 2026-11-15:哪個元件收哪些值是 AI 依「每個元件能填的值不完全一樣」這條代價決定的,user 原話沒有點名 Button】(全 DS 規則 `ds-canonical/references/props-naming.md`「尺寸參數」)。

### 橫排裡不被擠(2026-12-04,BL-243)

**`width="hug"`(預設)的 Button 放進橫排的 flex 列,不會被擠得比自己的內容窄**:hug 時元件自帶 `shrink-0`(`button.tsx` 的 `sharedClassName`),寬 = 內容(字、圖示、角標、下拉箭頭)與該尺寸最小寬兩者取大。只有圖示的鈕(`iconOnly` / `dismiss`)同樣適用。`asChild` 走同一組 class,一樣不被擠。

- **為什麼放在 Button 本身**:sm / md / lg 的最小寬(`min-w-14` / `min-w-16` / `min-w-20`)是明寫的 `min-width`,它取代了瀏覽器給 flex 項目的「不小於自己內容」自動下限(<https://www.w3.org/TR/css-flexbox-1/#min-size-auto>);沒有 `shrink-0` 時列一擠,按鈕就縮到最小寬、字跑出按鈕外(只有圖示的鈕是 `min-w-0`,能被擠到 0)。2026-12-04 行事曆工具列的「新事件」就是這樣被擠到 56px —— 起因是 user 的問句「你確定圖一下面那個新增事件的按鈕這樣顯示是正確的嗎？root cause?」;修在 Button 是 AI 對既有缺陷的根層判定(BL-243):各列各自補 `shrink-0` 是表層修,下一個新列還會再犯。
- **世界級都把「不被擠」放在按鈕本身**:shadcn/ui button 基底 class 開頭是 `inline-flex shrink-0 items-center justify-center`,圖示尺寸(`size-9` 等)共用同一個基底(<https://github.com/shadcn-ui/ui/blob/9c96bbc1bbcc076aa14f7cf55af1da479220f8bf/apps/v4/registry/new-york-v4/ui/button.tsx#L7>);Radix Themes 所有按鈕共用的 `.rt-BaseButton` 寫 `flex-shrink: 0;`(<https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/_internal/base-button.css#L5>);Primer `.ButtonBase` 寫 `min-width: max-content;`(L4),只有圖示的 `&:where(.IconButton)` 改 `min-width: unset;` 並另寫 `flex-shrink: 0;`(L118、L122)(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L4>、<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L115-L122>)。對照:Ant Design 按鈕基底只寫 `whiteSpace: 'nowrap'`,整個樣式檔沒有 `flexShrink`(<https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/style/index.ts#L37>)—— 本 DS 跟前三家。
- **`width="fill"` 不加**:fill = `w-full`,在橫排裡靠收縮跟鄰居分寬(兩顆 fill 各一半);加了 `shrink-0` 每顆都要 100%,整列爆出去。Primer 的撐滿 `&:where([data-block='block'])` 也只寫 `width: 100%;`,不碰 flex(<https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L224-L225>)。
- **空間不夠時按鈕怎麼讓位**:不靠被擠 —— 照 `../../patterns/action-bar/action-bar.spec.md`「末端溢出」先收成只剩圖示、再收進「…」;列裡可壓縮的是搜尋框 / 標題、並排的下拉這類項目,各寫明確下限、先縮到下限按鈕才收(同檔「搜尋框 / 標題」)。consumer 在 `className` 明寫 `shrink` / `flex-1` / `flex-auto` 仍會蓋過(元件自己的 class 排在 consumer 之前:tailwind-merge 裡 `shrink` 與 `shrink-0` 同一組、後者勝;`flex-1` / `flex-auto` 是另一組,但與 shrink 那組衝突,寫在後面一樣拿掉 `shrink-0`),等於自己接手「被擠時字怎麼辦」;DS 的元件與範例沒有這種寫法。
- **閘**:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs`「hug 按鈕不被擠」格(全 story 掃描:每一顆看得見的 hug Button 內容不超出按鈕;放在橫排 flex 列裡的,把列壓成 1px 寬後寬度仍不變;判準與對照組見該檔檔頭)。

---

## 禁止事項

- ❌ 同一操作區不得超過一個 `primary`——超過一個時使用者無法判斷主次
- ❌ 卡片清單的重複 CTA 不得用 `primary`——頁面充斥填滿按鈕會稀釋 primary 的信號強度，改用 `tertiary`
- ❌ `primary` + `danger` 按下去之後不得再跳確認——它本身就是最後一步
- ❌ icon-only 不得省略 `aria-label`——tooltip 由元件自動產生，但 `aria-label` 是必要輸入
- ❌ 不得引用 `lucide-react` 以外的 icon
- ❌ `startIcon` 不得放超過一個
- ❌ 按鈕型連結(不帶 `inline` / `standalone` 的 `link`)不得嵌入段落文字(高度與內距會撐高那一行、字重與句子不同)——句子裡用 `inline`,換頁時再加 `asChild` 包 `<a href>`
- ❌ `standalone` 不得放進句子(句中連結要有底線)、`inline` 不得自己一行、按鈕型連結不得單獨放在內容裡跟內文錯開 —— 三種擺錯位置的判準與開發提醒見「連結的三種樣子」
- ❌ 沒有 `variant="destructive"` / `variant="ghost"`(shadcn 的名字,[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/button.tsx#L12-L18)):危險操作用 `danger`(搭 primary / secondary / text),低強調用 `variant="text"`。2026-11-15 前這兩個值會在執行期被靜默轉成 primary + danger / text,已移除(0.x 相容政策,`ds-canonical/references/props-naming.md`「相容政策」)
- ❌ `danger` 僅支援 `primary`、`secondary`、`text`——`tertiary` + danger 無對應 compoundVariant,會靜默渲染成一般 tertiary（灰、無紅色 danger 視覺,並非等同 secondary),`link` + danger 同樣沒有對應的 compoundVariant(`link` 的用法見上方 Variant 表與「連結的三種樣子」)
- ❌ `pressed` 不得用於多選一——應使用 Segmented Control
- ❌ `pressed` 不得套用於 `primary` / `link`——主要操作不應 toggle;`link` 沒有按下的外觀(pressed 只在 secondary / tertiary / text 有視覺效果,句中與獨立文字連結不收 pressed,見「連結的三種樣子」)
- ❌ `iconOnly` 不可與 `endIcon` 或 `badge` 並用——會破壞正方形結構

---

## 空值 / 驗證

N/A(action trigger,無資料層)。

---

## 相關

- `../SplitButton/split-button.spec.md` — 一鍵主動作 + 同一件事的其他做法
- `../Badge/badge.spec.md` — Button 內 badge slot 計數標記
- `../../patterns/action-bar/action-bar.spec.md` — 按鈕排列 / gap-2 分組規則 SSOT
- `../Tabs/tabs.spec.md` — tab 與 `pressed` button group 的分界
- 本檔修訂沿革(tertiary 對照的更正提醒、各條「YYYY-MM-DD 前是…」的舊做法與兩則訂正)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## A11y 預設

**ARIA / Pattern**:預設渲染原生 `<button>`,自動繼承瀏覽器原生按鈕語意(button role / Enter / Space 觸發 / Tab 聚焦),無需額外 ARIA。`asChild` 時改用 Radix `Slot` 把 props 合併到 consumer child element(Slot 為純 prop-merger,a11y 仍由該 child 自負)。icon-only 模式傳入 `aria-label` 描述用途;**僅在非 `asChild` 時**自動包 Tooltip(`asChild` 因 Radix Slot 單 child 限制不包,consumer 需自管 child 的 `aria-label` 與 Tooltip)。`pressed` 定義時自動寫 `aria-pressed` + `data-state`。

**Focus**:鍵盤聚焦時(`focus-visible`)顯示全域外描邊焦點框(`styles/base.css` 的 `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`,元件不另寫 ring;例外:句中與獨立連結往內畫,見「連結的三種樣子」;幾何規則見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」);滑鼠點擊不觸發。Button 為單一互動元件,**不含** focus trap / focus restoration(那是 Dialog / 浮層的概念)。

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `alert.spec.md`
- `badge.spec.md`
- `bulk-action-bar.spec.md`
- `calendar.spec.md`
- `chip.spec.md`
- `data-table.spec.md`
- `dropdown-menu.spec.md`
- `element-anatomy.spec.md`
- `file-upload.spec.md`
- `header-canonical.spec.md`
- `inline-action.spec.md`
- `item-anatomy.spec.md`
- `overlay-chrome-sizing.spec.md`
- `pagination.spec.md`
- `segmented-control.spec.md`
- `split-button.spec.md`
- `switch.spec.md`
- `tabs.spec.md`
- `tag.spec.md`
- `tooltip.spec.md`
