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
    # 本 variant 是**主色框 + 主色字,底是 `--surface`**,不是填色鈕(`button.tsx` secondary)。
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


> **Foundational SSOT rationale**(2026-04-25 approved;行數上限 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> Family 3 (Pill Layout) SSOT owner。SegmentedControlItem / Chip / Tag 繼承 Pill 結構;Dismiss canonical(X icon 色處理)cascade 到全 DS inline actions;Button sm/md/lg 與 Field sm/md/lg size pairing 是系統級 invariant。scope 本質 > 單一元件。

# Button 設計原則

## 定位

Button 是最基礎的互動元件，用於觸發操作或導覽。
基於 shadcn/ui Button，橋接設計系統 token，支援 uiSize 自動縮放([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/button.tsx#L7-L18))。

**Layout Family**：依 `patterns/element-anatomy/element-anatomy.spec.md` 的 4-Family taxonomy,本元件是 **Family 3（Pill Layout）的 SSOT 擁有者 + action trigger sub-profile canonical**。SegmentedControlItem / Chip / Tag 繼承本元件的 Pill Layout 結構。

## 何時用

點下去會做一件事 —— 改變資料、推進流程、開出下一層、切換自己的功能 —— 就用 Button。只是換頁、切分頁、多選一,或根本不能點的,看下表。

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

`xs` 是給 **編輯器工具列與列內操作（表格列、檔案列、卡片裡的 ⋯ / 刪除）的 icon-only 小按鈕**（逐處見 `../../patterns/element-anatomy/inline-action.spec.md`「Real case 表」）。固定 **24px**，不隨 density 縮放、不配對 Field。

有字的小按鈕用 `sm`（28px）——程式允許 xs 帶短 label（12px），但那不是它的用途。SegmentedControl 的 xs 遵循相同約束（見 `segmented-control.spec.md`）。

### Sub-profile 2: Data indicator（canonical: Tag）

Members: **Tag**。

| Size | 外距 | 字體 | 字重 | 圖示 | Gap |
|------|------|------|------|------|-----|
| `sm` | `px-1`（4px） | `text-caption`（12px） | `font-medium` | 16px | 隱性（靠 label `px-1`） |
| `md` | `px-1`（4px） | `text-body`（14px） | `font-normal` | 16px | 隱性（靠 label `px-1`） |
| `lg` | `px-1`（4px） | `text-body`（14px） | `font-normal` | 16px | 隱性（靠 label `px-1`） |

**特徵**：padding 較緊（全部 `px-1`）、md / lg 用 font-normal（indicator passive 語意；sm 字小,用 font-medium）、`cursor: text`——**因為是 data indicator 不是 action，視覺是配角不搶焦點**。

### Action vs Indicator 為什麼不統一

Tag md 和 Button xs 同樣 24px，長相卻不同：Tag 是 `px-1` / 14px / font-normal / cursor-text，Button 是 `px-2` / 12px / font-medium / cursor-pointer。**差別跟 role 走，跟 size 無關**——寫新的 Family 3 元件先確認它是動作還是標示：

- **padding 跟著 role**、字重也跟著 role：action 要大命中區與視覺重量來吸引點擊；indicator 是配角，要緊湊、低視覺權重
- **字級跟著配對的對象**：Tag md 配 Field md，用 14px；Button xs 不配 Field，是 compact toolbar 的獨立小按鈕，用 12px

### Size Pairing 規則

Button、Tag 的 sm / md / lg 配同名尺寸的欄位;Button xs 不配對,只給工具列的小鈕(配對規則住 `../../patterns/element-anatomy/element-anatomy.spec.md`「Size Pairing 規則(跨 Family)」)。在 `<Field>` 裡沒傳 `size` 自動跟 Field,都沒有 = md。

## Variant — 視覺強調等級

Variant 控制**視覺強調等級**（visual weight），不決定語意意圖（危險與否由下方「danger prop」疊加）。

**選法**:先看它是不是這一區最重要的那個動作(`primary`),再看它是不是跟負面選項並列的正面那個(`secondary`);都不是就用 `tertiary`,只有位置本身已經說明可以點時才降成 `text`。**不傳 `variant`**:有字的鈕 = `tertiary`,只有圖示的鈕 = `text`;`primary` 一定要明寫。

| Variant | 何時使用 |
|---------|----------|
| `primary` | 這個畫面或操作區**最重要的單一主要動作**，每個操作區最多一個。清單裡每一項都有的同一個動作不算,用 `tertiary` |
| `secondary` | 正面與負面選項**並存**時，代表正面那個（例：儲存草稿 vs 放棄） |
| `tertiary` | **最常用**的非主要按鈕；取消、關閉、一般輔助操作都用這個,包括表單、對話框與卡片上的 CTA。代表「做完了」的那一顆不算,見下方「離開、做完、往前」 |
| `text` | 低視覺權重；適合不需要特別強調的輔助動作,例如工具列裡純圖示的工具鈕 |
| `link` | 外觀像連結。依擺的位置選樣子、依點了做什麼選元素,完整規則見下方「連結的三種樣子」;工具列不用(`../../patterns/action-bar/action-bar.spec.md`「三、Variant 與排序」) |

**離開、做完、往前:看那一顆在做什麼,不看它寫什麼字**(user 2026-12-24 提出,查證後成立)

- 只是離開 = `tertiary`:取消、關掉一個只看不做的浮層
- 代表「做完了」= `primary`:流程最後一步的「完成」「Done」「知道了」
- 一步一步做的浮層,底部每一步往前的那一顆 = `primary`
- 字要讓人看得出是哪一種:關閉、Close 只給離開用;最後一步有具體動作就寫那個動作(例:「送出」),只是做完了寫「完成」「Done」「知道了」【AI 推導 2026-12-24】

同向(2026-12-24 讀):Carbon [Progress modal](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/modal/usage.mdx#L538-L540)「**Next** as a primary button. In the last step of the sequence, the **Next** button label should change to reflect the final action.」;PatternFly [Wizard 做完後那一頁](https://github.com/patternfly/patternfly-org/blob/86410c362f2174b4c09eec33c1843c78c3283595/packages/documentation-site/patternfly-docs/content/components/wizard/wizard.md#L188)「If there's no destination, or the result is already on the current page, make the primary action **Close**.」,字是關閉、做的是做完了;Apple HIG [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)「The Cancel (or Close) button dismisses a sheet without saving any changes.」「The Done button dismisses a sheet after completing a task or explicitly saving changes.」,[Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)「Use the `.prominent` style for key actions such as Done or Submit.」;Material [Filled button](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/button.md#L299-L301)「should be used for important, final actions that complete a flow」,只有「Next」不同:它用低一級的 [tonal](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/docs/components/button.md#L329-L332),本 DS 沒有這一級。

用字(2026-12-24 讀):Carbon [Modal 變體表](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/modal/usage.mdx#L124)「completion buttons, such as **Complete** or **Done**」;Atlassian [導覽卡](https://atlassian.design/components/spotlight/usage)的主要按鈕「For tours: start with “Next” and conclude the flow with “Done”」;Apple HIG [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) 上面那兩句,Close 是沒存就離開,Done 是做完。不同:PatternFly [Wizard](https://github.com/patternfly/patternfly-org/blob/86410c362f2174b4c09eec33c1843c78c3283595/packages/documentation-site/patternfly-docs/content/components/wizard/wizard.md#L188) 與微軟 [Win32 精靈](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards)做完後寫 Close,後者的原文是「Use Close for Follow-Up and Completion pages.」。本 DS 分開寫:同一個「關閉」又是離開又是做完,讀的人分不出來。

`tertiary` 與 `text` 差的不是重要程度,是「可以點」由誰說明:`tertiary` 靠自己的框,`text` 靠所在的位置。工具列裡怎麼選,判準表在 `../../patterns/action-bar/action-bar.spec.md`「三之一、tertiary vs text 的選擇」:工具列本身暗示可點,純圖示的工具鈕、整排都無框的帶字鈕用 `text`;同一排已有帶框的帶字鈕時,帶字鈕跟著 `tertiary`(BL-191)。

**tertiary 滑過時字與框轉主色**(`--primary-hover`),不走 Chip / SegmentedControl / Field 的中性 `--border-hover`:它是動作鈕,跟 `secondary` 同一條「輪廓鈕滑過轉主色」;另外三個是選項容器與輸入欄位。Ant 的預設鈕也是這樣([token.ts](https://github.com/ant-design/ant-design/blob/master/components/button/style/token.ts) `defaultHoverColor: token.colorPrimaryHover`)。【AI 推導,未逐題經 user 拍板】

**世界級對照(per-variant)**:
- `primary` ≈ Material `Filled` / Polaris `Primary` / Ant `type="primary"` / Carbon `Primary`([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L124-L126)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Button/Button.tsx#L15-L16)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.tsx#L48)、[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/button/filled-button.ts#L26-L27))
- `secondary` ≈ Carbon `Tertiary` / Ant `ghost`(`color="primary" variant="outlined"`)/ Bootstrap `.btn-outline-primary`([來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/button/_button.scss#L159-L167)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/style/variant.ts#L313-L315)、[來源](https://github.com/twbs/bootstrap/blob/6e1f75f420f68e1d52733b8e407fc7c3766c9dba/scss/mixins/_buttons.scss#L39-L47))
  —— **主色框 + 主色字,底是 `--surface`**(`bg-surface text-primary border-primary`,`button.tsx`)。不是 Material Filled Tonal、也不是 Carbon Secondary:那兩個是沒有框的填色鈕([來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/tokens/_md-comp-filled-tonal-button.scss)、[來源](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/button/_button.scss#L143-L151))
- `tertiary` ≈ Material `Outlined` / Ant `type="default"` / Polaris `secondary`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L134-L141)、[來源](https://github.com/material-components/material-web/blob/d872455c4be56022da2095349b30ef46e0b55bc3/button/outlined-button.ts#L25)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L125));不是 Polaris `tertiary` —— 那個沒有框也沒有底,對的是本元件的 `text`
- `text` ≈ Material `Text` / Polaris `tertiary` / Ant `type="text"` / Atlassian `subtle`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L154-L155)、[來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L145-L152)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L130)、[來源](https://unpkg.com/@atlaskit/button@25.7.0/dist/types/old-button/types.d.ts))
- `link` ≈ Polaris `Plain+removeUnderline=false` / Ant `type="link"`([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L160)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/button/Button.tsx#L129))

### 連結的三種樣子(按鈕型 / 句中 / 獨立文字)

**依擺的位置選樣子,依點了做什麼選元素**(2026-12-11,BL-432)。三種的分法是 user 2026-12-11 說的:「所以意思是連結型按鈕會分兩種，一種跟按鈕尺寸長得一樣另一種跟純文字連結幾乎長得一樣只差在不會有底線」「此外也會有純文字連結」;「底線看位置、元素看功能」是 AI 的建議,user 同日採納:「確保符合我們一致的設計語言且不違背世界級的設計就照你建議確保SSOT確保沒有漂移」。

| 樣子 | 擺的位置(何時用) | 長相 | 寫法 |
|---|---|---|---|
| ① 按鈕型連結 | 內容區裡跟其他按鈕排成一組:表單底部、卡片底部、空狀態的按鈕組。工具列不用 | 跟同尺寸按鈕同高、有左右內距、沒有底線 | `<Button variant="link">` |
| ② 句中連結 | 句子裡、前後有字(例:擴選提示列「已選取本頁全部 50 個。點此選取全部 5,370 個項目」) | 沒有高度、內距、最小寬與框;字型、字級、字重、行高跟著句子;平常就有底線 | `<Button variant="link" inline>` |
| ③ 獨立文字連結 | 內容裡自己一行:內文下方的「查看全部」「顯示更多」、區塊標題列右側的「查看全部」 | 同 ②,只差**沒有底線**;字的左緣就是盒的左緣,跟上下的內文同一條邊 | `<Button variant="link" standalone>` |

三種滑過都只換字色,底線不增不減(user 2026-12-11「但是點擊不是另開新頁且hover不得出現底線之類的？」;同 `tokens/color/color.spec.md`「連結 hover = 換色」)。`inline` / `standalone` 只配 `variant="link"`、兩者擇一(都傳時照 `inline` 畫、開發期 `console.warn`)。**DS 不替你判斷**是哪一種 —— 寫的人依位置明寫。

**選元素**:點了做動作(開對話框、展開、選取)→ 原生 `<button type="button">`(預設);換頁 / 開網址 → 同一個樣子加 `asChild` 包 `<a href>`(例:`<Button variant="link" standalone asChild><a href="/approvals/history">查看全部</a></Button>`),外觀與三種一致、底層是真連結(讀屏念「連結」,可在新分頁開、可複製網址)。站外網址開新分頁與讀屏預告照 `../LinkInput/link-input.spec.md`「新分頁預告」。

**② ③ 共同的部分**(都沒有盒子;① 是一般按鈕,不受這一段限制):

- 不收 `size` / `startIcon` / `endIcon` / `badge` / `overlayBadge` / `iconOnly` / `dismiss` / `loading` / `pressed` / `width`(傳了會被忽略,開發期 `console.warn` 列出是哪幾個);`disabled` + `disabledReason` 照常
- **任何容器都是字的盒**(`w-fit text-start`):放進會撐開子項的容器(`flex flex-col`、`grid`)時,盒寬仍是字寬、字從左緣起排(閘:三種容器裡字左緣與內文、盒寬與字寬各差 ≤ 1px);命中區 = 字的盒(`ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 1 條)
- 連結字要短:那段字不會在中間換行,放不下時整段移到下一行(瀏覽器把原生 `<button>` 的 `inline` 也當 inline-block 排)
- 焦點框往內畫(`focus-visible:focus-ring-inset`):字的上下貼著行的邊,往外的框會被裁掉(`ds-canonical/references/focus-canonical.md`「框怎麼畫」)

**底線只看位置**,不拿來分站內站外、也不分動作與換頁:② 在句子裡,只靠顏色跟前後文區分不合格([W3C F73](https://www.w3.org/WAI/WCAG22/Techniques/failures/F73);[G183](https://www.w3.org/WAI/WCAG22/Techniques/general/G183) 要對周圍文字至少 3:1 才放行,2026-12-11 實測 `text-primary` 只有 2.92:1),所以平常就有;① ③ 不在句子裡,不加。【AI 推導 2026-12-11,BL-411,不是 user 拍板】

**擺錯位置時的開發提醒**(四種都算寫錯,不可認領;分類是 AI 推導,經 user「就照你建議」採納,(d) 是 AI 決定):

| 擺錯 | 怎麼認 | 改用 |
|---|---|---|
| (a) 按鈕型連結單獨放在內容裡 | 同一行沒有其他按鈕、也沒有字,且字左緣比同容器上一個區塊的字左緣多縮的量 = 它自己的左留白(容差 1px;靠右擺的量右緣;整寬或置中的不報) | ③ |
| (b) ③ 放進句子 | 同一行前後有非空白文字 | ② |
| (c) ② 自己一行 | 同一行前後沒有文字 | ③ |
| (d) 按鈕型連結放進句子 | 同一行前後有非空白文字(有字就判這一列,不判 (a)) | ② |

「同一行」= 跟連結在同一個行內排版;flex / grid 的子項不算(區塊標題列右側的「查看全部」不算放進句子)。只在開發模式、掛載後量一次,不改排版。代號只登記在 `lib/dev-warnings.ts` 的 `DS_DEV_WARNINGS`,判斷式是 `link-placement.ts` 的 `judgeLinkPlacement`,量在 `link-placement-measure.ts`;閘 `scripts/gates/browser/button-variant-invariant.mjs` R6、R9。

**世界級對照**(2026-12-10、12-11 讀):

| 系統 | 說法 | 跟本 DS 比 |
|---|---|---|
| [Carbon](https://carbondesignsystem.com/components/link/usage/) | Standalone「Used on their own or directly following content and do not use underlines.」;Inline「Used within a sentence or paragraph and is styled with an underline.」 | ② ③ 的分法相同;Carbon 的獨立連結滑過、聚焦、按住會出底線,本 DS 不出 |
| [Atlassian](https://atlassian.design/components/link/usage) | 「Links are for navigation and URL changes, while buttons are for on-page actions such as form submissions or opening modals.」 | 選元素相同;本 DS 的動作只借連結的外觀 |
| [GOV.UK](https://design-system.service.gov.uk/styles/links/) | 拿掉底線「Only do this if the context tells the user that the text is a link, even without the underline.」 | ③ 自己一行、緊跟在內容後面,AI 依 Carbon 的 Standalone 定義判定為符合 |
| [Primer](https://primer.style/product/components/link/) | `inline`「Set to true for links adjacent to text, underlining them for clear visibility and improved accessibility.」 | 同 ②,參數名也相同 |
| [MUI](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/links/links.md#L46)、[Polaris](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Link/Link.tsx#L58-L82) | 「If a link doesn't have a meaningful href, it should be rendered using a `<button>` element」;沒傳 `url` 時渲染 `<button type="button">` | 沒有網址就用原生 button,相同 |

**命名**:`standalone` 同 [Carbon](https://carbondesignsystem.com/components/link/usage/) 的 Standalone 與 React Spectrum S2 的 [`isStandalone`](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Link.tsx)(本 DS 的布林參數不加 `is`,同 `iconOnly` / `loading`)。

## danger prop — 語意意圖

`danger` 是 boolean prop，疊加在 variant 上，將顏色改為紅色。
**視覺強調等級（variant）與語意意圖（danger）分開表達，互相獨立。**

| 組合 | 使用場景 |
|------|----------|
| `primary` + `danger` | **立即且不可逆**——點下去就執行，**後面**沒有下一層確認（例：確認對話框的最後一顆） |
| 一般樣式，不加 `danger` | **還會再跳確認的預設**：紅色留給確認框最後那一顆 |
| `secondary` + `danger` | 還會再跳確認，而且產品想在按下去之前就提醒 |
| `text` + `danger` | 同上，用在工具列的刪除圖示這類低強調的位置 |

**還會再跳確認的,黑字或紅字由產品決定**:DS 預設黑字,不限制改成紅字(user 2026-12-23 逐字「會再跳確認的預設黑字類型按鈕，不限制消費者自行改為紅字類型按鈕？」)。三種建議留在預設:批次操作列(`../BulkActionBar/bulk-action-bar.spec.md`「Slot」)、清單與表格列尾的刪除圖示(每一列都有一顆,加了整欄都紅)、救得回來的刪除(例:移到垃圾桶;紅色留給救不回來的那一下)【AI 推導】。每一筆都有一顆的刪除(列尾、卡片角落)按下去當下就生效的,先跳確認框(`../../patterns/element-anatomy/row-suffix.spec.md`「列尾移除:要不要先確認」),鈕就照預設,不會整頁都是 `primary` + `danger`【卡片角落是 AI 推導】。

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

## Size（各檔用在哪）

尺寸有四種。沒傳 `size` 時,在 `<Field>` 裡跟 Field,其餘 = `md`。高度隨密度縮放（`data-density`,或只調控件大小的 `data-ui-size`,見 `../../tokens/density/density.spec.md`）,`xs` 除外。
icon-only 不是獨立尺寸——加上 `iconOnly` prop 讓任何尺寸變正方形。

| Size | 何時使用 |
|------|----------|
| `xs` | 列內操作（表格列、檔案列、卡片裡的 ⋯ / 刪除）、編輯器工具列的圖示鈕。固定尺寸，不隨 density 縮放 |
| `sm` | 一般工具列 |
| `md` | **預設**。表單、對話框 |
| `lg` | 頁面主要 CTA(DS 自己的畫面目前都用 `md`);頁首與浮層標題列裡的鈕不論輕重一律 `sm`(`../../patterns/header-canonical/header-canonical.spec.md`「4. Dismiss icon button(close X)」) |

## Icon

所有 icon 來自 `lucide-react`，禁止使用其他來源。

**兩個 icon prop 的語意不同：**

| Prop | 語意 |
|------|------|
| `startIcon` | **描述這個按鈕做什麼**——是 label 的圖示說明（Plus、Save、Download、Trash2） |
| `endIcon` | **指示按鈕會開啟下一層**——告訴使用者點了還有更多（ChevronDown、ChevronRight）。**只在有字的鈕上**:只有圖示、會開選單的鈕(含 ⋯ 與群組收合 ∨)不畫箭頭(user 2026-11-28「工具列箭頭照你建議」,核准甲:有字的選單鈕才畫、只有圖示的不畫;BL-043) |

`endIcon` 不應放動詞性圖示（如 Download、Trash2），否則使用者會誤以為右側有獨立的第二個操作。按下去不開下一層(直接執行)的鈕不放箭頭(例:ProfileCard 語音通話直接撥出,BL-044)。

**下拉箭頭的尺寸**:盒比主圖示小,線粗跟旁邊主圖示的實畫線粗相同、不隨盒變細,顏色跟字同色(不調淡 —— item-anatomy.spec.md「Icon 色彩原則」的 `fg-muted` 只管選單列與欄位)。

| 尺寸 | 主圖示 | 箭頭盒 | 線粗 |
|---|---|---|---|
| xs / sm / md | 16 | **10px** | 1.17px |
| lg | 20 | **12px** | 1.46px |

盒的大小:user 2026-11-28「箭頭尺寸那題確認過可以符合我們ds一致的設計語言且不違背世界級的設計就照你建議」,核准 C(BL-043)。線粗:user 2026-12-06「箭頭跟旁邊主圖示同粗就沒問題」,定案乙(BL-270)。數值只住 `tokens/uiSize/icon-size.ts` 的 `DISCLOSURE_INDICATOR_SIZE` / `DISCLOSURE_INDICATOR_STROKE_PX`;Chip(固定 sm → 10)、TabsTrigger(endIcon 是箭頭時)、SplitButton 的箭頭鈕同一套。

**`asChild` 時**只把外觀套到你的子元件:`startIcon` / `endIcon` / `badge` / `overlayBadge` 與載入的轉圈都不會出現。要圖示就自己放進子元件,大小照同尺寸的主圖示(16 / lg 20);子元件裡直接寫的字會自動補 label 兩側的 4px。

### 溢出選單

溢出的位置、類型、判斷規則，見 `action-bar.spec.md`。

### iconOnly 的邊界

`iconOnly` 嚴格定義為「只有一個 icon，正方形」:寬由高推出、零內距、icon 置中,跟同尺寸文字鈕同高;不可與 `endIcon` 或 `badge` 並用。為什麼是零內距、各家對照 → `tokens/uiSize/uiSize.spec.md`「Icon-only 元件的 padding canonical」。

- **名稱與 tooltip**:必傳 `aria-label`。畫面上沒有字的鈕(`iconOnly`,或任何只帶 `aria-label` 的)自動用同一個值出 tooltip,不需要自己包 `<Tooltip>`;例外是 `asChild`(Radix Slot 只收一個子元件),要自己包。
- **只有圖示、會開選單**:只放圖示,**不畫下拉箭頭**(出處見上方 `endIcon` 列)。會開選單由觸發點的 `aria-haspopup` / `aria-expanded` 告訴讀屏。傳了 `endIcon` 卻沒有字 → dev 警告。
- **icon + overlay 角標**:**只適用 `iconOnly` Button**,寫 `<Button iconOnly overlayBadge={<Badge .../>} />`,元件把角標對著 icon 定位。**禁止**自己用 `relative` + `absolute` 疊一顆 Badge —— 會對到按鈕外框的角,離 icon 太遠。
- **有 label 的 Button 禁止用 overlay Badge**(按鈕被字撐寬,角標會跑到右邊緣):要說「這個 action 有 N 個待辦」用 `badge`,跟字並列在右。哪些元件能掛角標見 `badge.spec.md`「Overlay 適用元件 canonical」。

## 狀態

### Dark mode

由 semantic token(`--primary` / `--error` / `--foreground` 等)自動切換,無自訂 dark palette。詳見 `../../tokens/color/color.spec.md`。

### disabled

**何時用**:動作現在不能做,或要防止重複送出、重複點擊。`disabled` 本身**不代表**正在載入;要說明載入中,用 `loading`(它自己就擋住點擊)。

| 情況 | 做法 | Tab | 長相 |
|---|---|---|---|
| 沒給原因 | 原生 `disabled` | 跳過 | 停用(下一段) |
| 給了原因(`disabledReason`,配 `disabled`;2026-12-04,BL-185) | 不轉原生 `disabled`,改 `aria-disabled` + 擋掉觸發;滑過或聚焦出 Tooltip 說原因(沒有字的鈕:名稱一行、原因一行),讀屏固定念原因(`aria-describedby`)。`asChild` 不適用 | 停得到 | 下方「狀態疊加」表 `aria-disabled` 列 |
| **握著焦點的那一刻被停用**(2026-10-01) | 不轉原生 `disabled`,改 `aria-disabled` + `data-disabled-focusable` + 擋掉觸發;焦點留在原鈕,離開後才回原生 disabled | 離開後跳過 | 與原生停用相同 |

停用的長相:互動色與狀態色完全移除,統一回到 neutral,避免「可用但弱化」的誤導;`danger` 的紅也消失,`pressed` 的底色由停用色取代(`aria-pressed` 保留)。跟欄位接成一排時多一圈框,次要、三級留著平常的底 → `../FieldControlGroup/field-control-group.spec.md`「停用的那一格」。

後兩列的規則、根因與各家出處住 `ds-canonical/references/keyboard-model-canonical.md`:給了原因看「一串裡停用、但說明原因的項目」的「單獨的按鈕與 assist chip」,握著焦點看「按了之後自己變停用:焦點留在原處」。後者 user 2026-10-21 回:「照你建議，但是這裡我看不懂你在講什麼，但你之前丟給我的deploy preview，我認為看起來沒有大礙」。

### loading

顯示 `CircularProgress`(indeterminate),設定 `aria-busy`,**可聚焦的停用**:`aria-disabled` + `data-disabled-focusable`、擋掉 click 與表單隱含送出、焦點留著、Tab 走得到(規則與出處同上方握著焦點那一列)。長相與原生停用相同 —— 靜止、滑過、按住都是灰底、禁止符號游標 —— **不是**下方「狀態疊加」表 `aria-disabled` 列那一套(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-look);跟 `disabled` 並存時也一樣,轉圈照畫。

- **CircularProgress 永遠在左側(`startIcon` 位置)**:有 `startIcon` 就換掉它,沒有就加在文字左邊
- `endIcon` 在 loading 時維持顯示(ChevronDown 照畫;這時點了不開選單)
- **`badge` 不應出現在 loading 或 disabled 狀態**:它說「有 N 件待處理」,這時使用者卻處理不了。元件不會自動隱藏,由產品在進入這兩個狀態前拿掉

### pressed（toggle）

`pressed` 只描述「這個按鈕自己的功能是否開啟」,再點一次就關掉;多選一不用它(見「何時不用」)。設定時自動寫入 `aria-pressed` + `data-state`。**僅 `secondary` / `tertiary` / `text` 有視覺；primary / link 無效果**。

| `pressedTone` | 視覺 | 情境 |
|---|---|---|
| `'emphasis'` ★ | 淡藍底 / primary 字 | toolbar 的功能切換鈕、篩選、面板開關(按下去改變畫面狀態、需要一眼看出「開著」的鈕)|
| `'neutral'` | 灰底 / foreground 字;已按下 `neutral-selected` → 滑過 `-selected-hover` → 按住 `-selected-active`(2→3→4 階,user 2026-09-25 選『甲：保留，維持 2→3→4 (Recommended)』,選項由 AI 提供) | 需要比預設藍底低一級的強調時 |

- **`neutral` 不用於導覽 / 目前頁**(本格是全家族唯一 owner):再點不會取消的是「選中列」,走列元件(`MenuItem` / `SidebarMenuButton`),選中列滑過釘住 —— 見 `patterns/element-anatomy/item-anatomy.spec.md`「選中 × 互動疊加」
- `secondary` × `neutral` 的已按下是**疊一層、不換底**(`bg-interaction-selected` 家族;`color.spec.md`「Hover 換色配對總則」第 2 列):secondary 的底是 `--surface`,深色時跟 `--neutral-selected` 都是白 8%,換底會跟未按下一模一樣
- `pressed` 是按下後一直維持的狀態,`:active` 只是按下去那一刻的回饋;已按下的鈕再按時,兩者都有(見 `color.spec.md` 的「active vs selected」)

```tsx
<Button variant="text" iconOnly pressed={isPinned} startIcon={Pin} aria-label="釘選" />              {/* emphasis default */}
<Button variant="tertiary" pressed={filterOn} startIcon={Filter}>只看未完成</Button>                  {/* emphasis */}
<Button variant="text" pressed={showGrid} pressedTone="neutral" startIcon={Grid3x3}>顯示格線</Button> {/* neutral:再點一次關掉 */}
```

各狀態的靜態畫面:`button.anatomy.stories.tsx`「狀態行為」的「灰色已按下切換鈕」與「狀態疊加」。

### 狀態疊加(開啟中 / pressed / aria-disabled)

原則:**開啟中 = 自己的 hover**(`patterns/element-anatomy/inline-action.spec.md`「互動狀態」表 overlay 開啟列:同 host hover);**停用不給互動回饋**(hover / active 釘在靜止)。

| 疊加 | 視覺 |
|---|---|
| 浮層觸發鈕開啟中(`data-state=open`) | 維持該按鈕自己的 hover:secondary / tertiary 字與框 `primary-hover`;text 底 `neutral-hover`;**primary 底 `primary-hover`;link 字 `primary-hover`**;danger 用自己的 `error-hover`(primary+danger 底、secondary+danger 字與框、text+danger 字)。每個 variant 都給,沒有例外:「浮層是它打開的」對每個 variant 意思都一樣([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L79-L84)) |
| pressed × hover / active | emphasis:底色與框**釘住**,只有字換 `primary-hover` / `-active`;neutral:底換 `neutral-selected-hover` / `-active`,字與框釘住 |
| pressed × 開啟中 | = pressed × hover(Radix 把 `data-state` 改寫成 `open`,由 `aria-pressed` 分支承擔,不套 variant 的開啟樣式) |
| `aria-disabled` | 靜止樣式 + `opacity-disabled`;hover / active **釘在靜止**(pressed 則釘在按下的靜止)。與原生 `disabled` 同樣不給回饋,差別在 Tab 停得到、聚焦也出 Tooltip、讀屏念原因(兩者都保留指標事件 —— `button.tsx` 基底 class 旁 2026-09-29 那段註解;`disabledReason` 的停用鈕就是這一列,見「disabled」段)。**例外**:忙碌 / 握著焦點時被停用的可聚焦停用(`data-disabled-focusable`)走原生停用的長相,不走這一列(見「loading」段) |

### Dismiss 視覺類(X close only)

**Dismiss 語意嚴格 = 「關閉 surface / 忽略訊息」— 只屬 X(close)icon**。Trash / Delete / Remove / Clear **不是 dismiss**(見 inline-action.spec.md「Dismiss canonical — X close only」)。

`dismiss` 的規則分四處:**語意**在這一段,**長相**在「`dismiss` prop 規則」,**什麼時候傳**在「觸發條件」,**不能怎麼用**在「dismiss 的禁止事項」。

#### `dismiss` prop 規則(X close 專用)

| 屬性 | 規則 | 為什麼 |
|------|------|--------|
| `variant` | **強制 `text`**(由 `dismiss` prop 內部 override)| 其他 variant chrome 太強,搶 dismiss 弱化語意 |
| Icon 色 default | **`fg-muted`**(override Button text variant 預設 `foreground`) | 對齊 Inline Action dismiss 弱化,cross-implementation 一致 |
| Icon 色 hover | `fg-secondary` | 對齊 Inline Action 的一階 hover |
| `iconOnly` | **強制 true** | dismiss 必 icon-only,帶 label 違反「可忽略」本質 |

#### 觸發條件(Button 限定)

點了是關閉 surface / 忽略訊息 → 傳 `<Button dismiss />`。只有明寫才生效:Button 沒有 `onClose` / `onDismiss` prop,不依 callback 自動觸發。下面三種**不該用 dismiss**:

- `onRemove` — collection 層面移除 item(用一般 Button / Inline Action)
- 清空欄位的值 — 欄位開 `clearable`,× 由欄位自己畫(Inline Action)
- `onDelete` — destructive remove(用一般 primitive,icon 選 Trash 自帶破壞性語意)

#### 典型 case

- Dialog / Sheet / Popover / Alert / Toast / Coachmark **chrome corner close X** → `<Button iconOnly dismiss />`(action group region;corner 左側可並排 refresh / share,中間的分隔線用 `<ButtonDivider />`)
- BulkActionBar 最左的 ✕(清除選取 = 整條列收起)→ `<Button iconOnly dismiss size="md" />`(`../BulkActionBar/bulk-action-bar.spec.md`「Slot」)
- FileItem / DataTable **row delete(Trash icon)**→ 一律 Button xs,**不套 dismiss**
- Tag dismiss X / Input clear X → Inline Action(host chrome padding 內,不是 Button)

用 Button 還是 Inline Action,完整判準見 `patterns/element-anatomy/inline-action.spec.md`「Predicate:Inline Action vs Button iconOnly」。

#### `data-unbounded` attribute(2026-04-22 v5 canonical)

`variant="text"` 或 `dismiss` 的 Button 自動帶 **`data-unbounded="true"`** = 沒有看得見的框的按鈕。`SurfaceHeader` 靠它把這種鈕的排版高度縮回標題那一行,標頭才不會被按鈕撐高;鈕本身的大小與命中區不變。`SurfaceFooter` 不套。公式與各密度的數字住 `patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」,標頭怎麼選見 `../../patterns/header-canonical/header-canonical.spec.md`「Chrome header 選型 canonical」。

**Consumer 無需手動加**:Button 自動設。自刻不是 Button 的無框控件(罕見)才手動加。**反面的記號**(0.1.0-beta.160,BL-082 C2 / C3):`primary` / `secondary` / `tertiary` 自動帶 class `framed-control`(`text` / `link` 沒有框、不帶)= 看得見框的控件,沒有樣式 —— 貼內容的小容器那一邊直接碰到它時,容器自己給 `loose`;規則與誰帶記號只住 `../../tokens/layoutSpace/layoutSpace.spec.md`「元件角色」的「看得見框的控件的記號」段。

#### 在 Field 純顯示裡當控件(2026-11-26)

Button 在 `<Field>` 裡、沒有框(`text` / `link`)且不是只有圖示時另掛 `data-field-frameless-action`(與 `data-unbounded` 分開:那個只管垂直縮位、不含 `link`)。`<Field mode="view">` 時沒有框的按鈕收掉左右內距、左右框寬與最小寬,字 / 圖示齊標籤左緣;有框的按鈕不動(框本來就齊左)。規則、出處(user C9「可見元素的邊界要看起來對齊」)與閘只住 `../Field/field.spec.md`「閱讀情境」的「檢視態的按鈕」,本檔不重述。

### dismiss 的禁止事項

- ❌ Trash / Delete / Clear(清空欄位值)套 `dismiss` prop — 語意誤用;destructive/clear 本身有明確語意,弱化會混淆
- ❌ Dismiss Button 帶 label(「關閉」/ Close)— 雙重 affordance 違反本質
- ❌ Dismiss Button 用 `variant="primary/secondary/tertiary"` — `dismiss` prop 內部強制 text,傳其他 variant 無效
- ❌ X close 用 Inline Action 在 chrome corner — corner 屬 action group region(多 action 排列 + `<ButtonDivider />`),必 Button

## 按鈕排列

排序、分隔線、溢出規則的 single source of truth 在 `action-bar.spec.md`。

### 垂直排列

所有按鈕撐滿容器寬度（`width="fill"`;直排的 `<ButtonGroup orientation="vertical">` 自動套用,按鈕上明寫的 `width` 勝過群組）。**最希望被點擊的按鈕放最上方**——視覺動線由上往下。

**寬度參數**(2026-11-15,user 2026-11-11 決策頁「尺寸:甲」):`width` = `'hug'`(預設,跟內容)/ `'fill'`(撐滿父容器);舊名 `fullWidth` 已移除。Button 不收數字寬 —— 按鈕寬度交給內容或版面【AI 推導 2026-11-15:user 原話沒有點名 Button】(全 DS 規則 `ds-canonical/references/props-naming.md`「尺寸參數」)。

### 橫排裡不被擠(2026-12-04,BL-243)

**`width="hug"`(預設)的 Button 放進橫排的 flex 列,不會被擠得比自己的內容窄**:元件自帶 `shrink-0`,寬 = 內容(字、圖示、角標、下拉箭頭)與該尺寸最小寬(sm 56 / md 64 / lg 80)兩者取大。只有圖示的鈕(`iconOnly` / `dismiss`)與 `asChild` 同樣適用。

- **放在 Button 本身,不要在各列補 `shrink-0`**:最小寬是明寫的 `min-width`,會取代瀏覽器「不小於自己內容」的下限(<https://www.w3.org/TR/css-flexbox-1/#min-size-auto>),列一擠字就跑出按鈕;各列自己補,下一個新列還會再犯。shadcn/ui([來源](https://github.com/shadcn-ui/ui/blob/9c96bbc1bbcc076aa14f7cf55af1da479220f8bf/apps/v4/registry/new-york-v4/ui/button.tsx#L7))、Radix Themes([來源](https://github.com/radix-ui/themes/blob/1faff10ac26ae17f09944d418c6949b93fc6b566/packages/radix-ui-themes/src/components/_internal/base-button.css#L5))、Primer([來源](https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/Button/ButtonBase.module.css#L4))也放在按鈕本身。
- **`width="fill"` 不加**:撐滿的按鈕在橫排裡靠收縮跟鄰居分寬(兩顆各一半),加了每顆都要 100%,整列會爆出去。
- **空間不夠時按鈕怎麼讓位**:不靠被擠 —— 照 `../../patterns/action-bar/action-bar.spec.md`「末端溢出」先收成只剩圖示、再收進「…」;可壓縮的是搜尋框 / 標題、並排的下拉這類項目,先縮到各自的下限,按鈕才收(同檔「搜尋框 / 標題」)。
- consumer 在 `className` 明寫 `shrink` / `flex-1` / `flex-auto` 會蓋過,等於自己接手「被擠時字怎麼辦」;DS 的元件與範例沒有這種寫法。
- **閘**:`scripts/gates/browser/overlay-footer-gutter-invariant.mjs`「hug 按鈕不被擠」格。

## 禁止事項

- ❌ 同一操作區不得超過一個 `primary`——超過一個時使用者無法判斷主次
- ❌ 卡片清單的重複 CTA 不得用 `primary`——頁面充斥填滿按鈕會稀釋 primary 的信號強度，改用 `tertiary`
- ❌ `primary` + `danger` 按下去之後不得再跳確認——它本身就是最後一步
- ❌ icon-only 不得省略 `aria-label`——tooltip 由元件自動產生，但 `aria-label` 是必要輸入
- ❌ 不得引用 `lucide-react` 以外的 icon;`startIcon` 不得放超過一個
- ❌ 連結樣子擺錯位置:按鈕型連結嵌入段落文字(高度與內距會撐高那一行)或單獨放在內容裡、`standalone` 放進句子、`inline` 自己一行 —— 判準見「連結的三種樣子」
- ❌ 沒有 `variant="destructive"` / `variant="ghost"`(shadcn 的名字,[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/button.tsx#L12-L18)):危險操作用 `danger`(搭 primary / secondary / text),低強調用 `variant="text"`
- ❌ `danger` 僅支援 `primary`、`secondary`、`text`——`tertiary` + danger 無對應 compoundVariant,會靜默渲染成一般 tertiary（灰、無紅色 danger 視覺,並非等同 secondary),`link` + danger 同樣沒有對應的 compoundVariant
- ❌ `pressed` 不得用於多選一——工具列尺度的視圖切換用 Segmented Control,頁面層級的檢視分頁用 Tabs(見「何時不用」)
- ❌ `pressed` 不得套用於 `primary` / `link`——主要操作不應 toggle;`link` 沒有按下的外觀
- ❌ `iconOnly` 不可與 `endIcon` 或 `badge` 並用——會破壞正方形結構

## 空值 / 驗證

N/A(action trigger,無資料層)。

## 相關

- `../SplitButton/split-button.spec.md` — 一鍵主動作 + 同一件事的其他做法
- `../Badge/badge.spec.md` — Button 內 badge slot 計數標記
- `../../patterns/action-bar/action-bar.spec.md` — 按鈕排列 / gap-2 分組規則 SSOT
- `../Tabs/tabs.spec.md` — tab 與 `pressed` button group 的分界
- 本檔修訂沿革(tertiary 對照的更正提醒、各條「YYYY-MM-DD 前是…」的舊做法與兩則訂正)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/button.md`

## A11y 預設

**ARIA / Pattern**:預設渲染原生 `<button>`,自動繼承瀏覽器原生按鈕語意(button role / Enter / Space 觸發 / Tab 聚焦),無需額外 ARIA。`asChild` 時改用 Radix `Slot` 把 props 合併到 consumer child element(Slot 為純 prop-merger,a11y 仍由該 child 自負)。icon-only 模式傳入 `aria-label` 描述用途;**僅在非 `asChild` 時**自動包 Tooltip(`asChild` 因 Radix Slot 單 child 限制不包,consumer 需自管 child 的 `aria-label` 與 Tooltip)。`pressed` 定義時自動寫 `aria-pressed` + `data-state`。

**Focus**:鍵盤聚焦時(`focus-visible`)顯示全域外描邊焦點框(`styles/base.css` 的全域規則,元件不另寫 ring;例外:句中與獨立連結往內畫,見「連結的三種樣子」;幾何規則見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」);滑鼠點擊不觸發。Button 為單一互動元件,**不含** focus trap / focus restoration(那是 Dialog / 浮層的概念)。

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
- `field-control-group.spec.md`
- `file-upload.spec.md`
- `header-canonical.spec.md`
- `item-anatomy.spec.md`
- `overlay-chrome-sizing.spec.md`
- `pagination.spec.md`
- `segmented-control.spec.md`
- `select-menu.spec.md`
- `split-button.spec.md`
- `tabs.spec.md`
- `tag.spec.md`
- `tooltip.spec.md`
- `uiSize.spec.md`
