---
component: Steps
family: 2
variants: {}
sizes:
  sm:
    px: 8
    when: "Sidebar / 緊湊 onboarding;indicator 8px dot(外面 24px 是排版盒,不是命中區),無內部 icon。對齊 INDICATOR_SIZE.sm + INDICATOR_ICON_SIZE.sm=0(steps.tsx#INDICATOR_SIZE、steps.tsx#INDICATOR_ICON_SIZE)"
    world-class: ["Ant Design Steps small", "MUI Stepper compact"]
  md:
    px: 24
    when: "預設 — 主流程 wizard / checkout / 註冊;indicator 24px circle,內部 icon 16px(對齊 uiSize Icon Tier sm/md)"
    world-class: ["Ant Design Steps default", "MUI Stepper default"]
  lg:
    px: 32
    when: "Marketing / 重要 onboarding;indicator 32px circle,內部 icon 20px(對齊 uiSize Icon Tier lg)"
    world-class: ["Material 3 large step indicator"]
traits:
  - hasSizes
  - hasInteractiveStates
  - isStructural
benchmark:
  - Ant Design Steps: github.com/ant-design/ant-design/tree/master/components/steps
  - MUI Stepper: github.com/mui/material-ui/tree/master/packages/mui-material/src/Stepper
---

# Steps 設計原則

**流程進度指示器**:把多步驟任務的「現在走到哪、完成了哪些、還剩哪些」視覺化為一條有序的 indicator + label 序列。

**「目前那一步」的定義**(2026-09-30):一條流程裡使用者**現在所在的位置**,只由導覽(點已完成 / 可到達的步)或系統進度(parent 推進 `value`)設定,不是「讀者自己開合、正在讀哪一段」。非 linear 模式點某一步把 `value` 移過去仍是導覽,只是不塗 filled 藍(`steps-state-visuals.spec.md`「為什麼非 linear 的 current 不渲染 filled 藍」)。沒有這個位置的編號說明就不是 Steps(見「何時不用」第二張表)。

**實作基礎**：本 DS 自建的組合元件——Icon / number indicator + Text 有序序列，由 parent 統一推導進度與 focus state。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 2（List item layout）** 消費者。結構繼承其「List item layout」章節的 **scanning-mode** 規格——跟 MenuItem / TreeItem 同 scanning-family：label `text-body`、description 縮 `text-caption`（sm/md）+ `leading-compact`（非 reading-mode 的 body + default leading），consume `--item-gap-label-desc-scanning` token。Steps 有明文例外：indicator inline 對齊 label 第一行（不走 24px 閾值）。

搬走的經過原文 → `governance/archive/2026-12-23-spec-moved/steps.md`。

> 命名選 `Steps`(複數)而非 `Stepper`——`stepper` 在 web 也常指 HTML `<input type="number">` 的數值增減控件，`Steps` 更精確地表達「一組有序步驟」，避免 API 語意衝突。

---

## 何時用

- **多步驟表單 / 精靈流程**:註冊流程、訂單結帳、設定引導(step 1 → 2 → 3)
- **訂單 / 任務進度**:物流追蹤(已下單 → 揀貨 → 出貨 → 送達)、審批流程
- **入職 / onboarding 進度**:教學性流程,明確告知使用者「還剩幾步」
- **CI / build 的 pipeline 狀態**:有序步驟且每步有明確完成 / 進行中 / 失敗狀態
- **步驟數量有限且已知**(3–7 個最佳;超過 7 個考慮改為 section + progress bar)

**判斷準則**:有**順序**、有**離散進度狀態**、步驟數量**有限且已知**,而且有一個由導覽或系統進度設定的**「目前那一步」** → Steps;否則用其他元件。

## 何時不用

Steps 只解決「有順序、有進度、步數有限且明確」的場景。在 Tabs、SegmentedControl、Steps 之間選,照 `../Tabs/tabs.spec.md`「Tabs 與 SegmentedControl 的分界」的順序問;其他情境:

| 場景 | 改用 | 原因 |
|------|------|------|
| 切平行內容 / 回上層 | `Tabs` / `Breadcrumb` | Tabs 平行切換、Breadcrumb 表達位置,Steps 表達進度 |
| 選一個值 | `RadioGroup` / `SegmentedControl` / `Select` | Steps 不是選擇器,是進度指示 |
| 時間軸歷史事件 | `Timeline`(未來獨立元件)| Steps 表達「任務進度」,Timeline 表達「時序紀錄」,語意不同 |
| 分段表單佈局(不需進度感)| Form layout pattern + heading | 純分段不等於有進度順序 |
| 無限 / 動態步數 | ProgressBar + 步驟計數文字 | Steps 需步數有限且已知 |
| 巢狀步驟(步驟底下還有子步驟)| `TreeView` 步驟導覽樹(user 2026-10-01 原話:「巢狀清單一律由tree view，因為treeview才支援巢狀」;用法見 `../TreeView/tree-view.spec.md`「步驟導覽樹」「步驟結果」)| Steps 沒有巢狀 API;巢狀步驟一樣有「目前那一步」,所以列在這張表、不在下一張。點大步驟會發生什麼、收起時怎麼代顯,寫在 TreeView 規格那兩段(user 2026-10-06 → 10-07 給的契約,待辦總帳 T1–T5) |

### 有編號,但沒有「目前那一步」(2026-09-30;來源見「內容跟著目前那一步」的「來源」)

| 場景 | 改用 | 原因 |
|------|------|------|
| 說明 / 教學類的編號步驟(安裝指南、長篇旅程指南這類讀者自己讀、自己開合的內容)| `Accordion`(`../Accordion/accordion.spec.md`「何時用」已列「使用教學」;要不要收合、單開或多開看它自己的「定位」與「type：single vs multiple」的判斷法;編號寫進 trigger 文字,anatomy 固定見「邊界狀態」的「固定 anatomy」)| 讀者自己決定看哪一段,沒有進度、也不會有「目前那一步」;Accordion 沒有進度語意,正好 |
| 設定清單(帳號開通、工作區初始化的待辦:每一項獨立、可以跳著做、每項帶一顆動作鈕;沒有巢狀)| 清單列(閱讀式)部件自己組:DS 還沒有單一的清單列元件,照 `../../patterns/element-anatomy/item-anatomy.spec.md`「判斷流程(content 類型 → primitive 選擇)」的「一筆資料一列,頁面上、overlay body 內」那一列,用它列的部件(`ItemIcon` / `ItemLabel` / `ItemSuffix` 等)照 Family 2 組 | 不是一條有順序的流程,Steps 的 linear / 目前那一步都套不上。本列只指出用哪一組部件,狀態放哪、圖示、按鈕大小這些畫面規則**不先訂**,等第一個真的要做這個畫面的產品出現再照正常流程定(待辦總帳 T9;user 2026-10-07「4.確保符合我們一致的設計語言且不違背世界級的設計就照你建議」—— 照的是 AI 第八輪的建議「只寫『用清單列(閱讀式)部件自己組』,不另外訂狀態、圖示、按鈕的畫面規則」)|

---

## 與 `item-layout` 的關係

Steps 是 `patterns/element-anatomy/item-anatomy.spec.md` 的 row primitive **consumer**,跟 MenuItem / TreeItem / SidebarMenuButton / DropdownMenuItem 屬於同一家族。每個 `StepItem` 結構上等同 row item:

| Row primitive 角色 | StepItem 對應 |
|---|---|
| Prefix | `StepIndicator`(圓形 + 數字 / icon)|
| Label | `StepLabel` |
| Description | `StepDescription`(永遠可選)|
| Suffix | —(Steps 沒有列尾動作;header 不是開合鈕,所以也沒有 chevron —— 見「內容跟著目前那一步」)|
| Content | `StepContent`(垂直模式特有,只在目前那一步渲染)|

### 從 item-layout **繼承**的規則(不重複定義)

- **字體 tier**:label `text-body` (sm/md) / `text-body-lg` (lg);description `text-caption` (sm/md) / `text-body` (lg)。跟 MenuItem / TreeItem 同一套。
- **字重**:`font-medium`(含 label,不隨 focus 變)
- **預設文字色**:`text-fg-secondary`;`value` 指向的 step(focused)為 `text-foreground`
- **Icon tier**:`INDICATOR_ICON_SIZE = { sm: 0, md: 16, lg: 20 }`(sm 為純圓點無內部 icon,見 size table)
- **Description 永遠可選**,任何 size 都不強制
- **Indicator 欄寬**:sm 24px(8px 圓點放在排版盒裡)、md 24px、lg 32px(`steps.tsx` `INDICATOR_BOX_WIDTH`)

---

## ⚠️ 對 item-layout 的明文例外:Indicator 永遠 inline 對齊 label 第一行

**Steps 所有 size 的 indicator 一律 inline 對齊 label 第一行,不管 indicator 尺寸,也不管有無 description。** 這是刻意打破 `item-anatomy.spec.md` 24px 閾值規則的特例,不是疏漏。

- **原規則**:prefix ≤ 24px 對齊 label 第一行;> 24px 且有 description,對齊 label + description 文字塊中心。
- **為什麼打破**:`size="lg"` 的 indicator 是 32px,照原規則,同一組裡有 description 的步會比沒有的低一截,連接線穿不過同一條軸。MenuItem / SidebarMenuButton 是「一堆選項的列表」,每列獨立,可以各自平衡重量;Steps 是「一條有連接關係的進度路徑」,indicator 那一欄(列)的節奏**優先於**單列的視覺平衡。

### 對齊公式

indicator 容器(垂直 / 水平)一律用 `patterns/element-anatomy` 的 `<ItemPrefix>`(一行高格子 `line-slot shrink-0` 的 SSOT),不手刻 wrapper(M17);圓的中心 = label 第一行中線,description 從第二行往下,有沒有它都不影響圓的位置。

---

## Size

| Size | Indicator 直徑 | 內部 icon | 內部數字字體 | Label 字體 | Description 字體 |
|---|---|---|---|---|---|
| `sm` | 8px dot(排版盒 24px)| 純圓點,不放數字/icon | — | `text-body` (14px) | `text-caption` (12px) |
| `md` | 24px circle | 16px | `text-body` (14px) | `text-body` (14px) | `text-caption` (12px) |
| `lg` | 32px circle | 20px | `text-body-lg` (16px) | `text-body-lg` (16px) | `text-body` (14px) |

### 為什麼 indicator 內數字字體跟 label 同級(不是小一號)

數字**本身就是 step 的 label**(「第 2 步」),跟側邊的 `StepLabel` 同一個資訊層級,所以用同一個字體 tier。之前寫小一號(md=12, lg=14)是錯的——讓數字變得像配角,但它實際上是「這個 step 是第幾步」的主要識別符。

### Size 的何時用 / 不用

**`sm`(小點)**
- ✅ 用在 sidebar 內 nested 流程、緊湊空間、次要進度指示
- ❌ 步驟需要 icon 或要使用者明確數到「第幾步」時不用(sm 沒有數字/icon,辨識度不足)
- 圓點 8px 放在 24×24 的**排版盒**裡,所以 sm 的 indicator 欄與 md 同寬;這個盒不是命中區(見「指示點不是命中目標」)

**`md`(預設)**
- ✅ 絕大多數場景:checkout、註冊、設定精靈
- ✅ 主畫面主流程、對話框內流程

**`lg`**
- ✅ 重要主流程,使用者需要清楚感受到「現在在做什麼」(onboarding、KYC 驗證、重要申請表單)
- ❌ 容器寬度 < 480px(垂直模式)時,lg 太霸佔空間 → 降到 md

### Size 對齊 Avatar tier 的依據

`md=24px` 對應 `AVATAR_SIZE.inline.md`;`lg=32px` 對應 `AVATAR_SIZE.block.sm/md`(32px)。`lg` 的 32px 選這個值是跟 Avatar 預設一致——但**對齊模式不跟 Avatar 的 block mode 一樣**(見上方例外)。

---

## State(Content state,跟 Focus 正交)→ `steps-state-visuals.spec.md`(2026-09-27 抽出,獨立 SSOT)

狀態表、sm 的 state 視覺、自動推導順序(`computeState`)、焦點外環、Label 色彩優先序、Connector 路徑色都住 `./steps-state-visuals.spec.md`。下一小節講的是命中區、不是狀態,留在這裡。

### 指示點不是命中目標 —— 命中區 = 整列 header(2026-09-24 逐案裁定)

**可點的是整列 header,不是那顆點。** 圓點掛在 `aria-hidden` 的裝飾 `<span>` 上(`steps.tsx#SmIndicator`),帶 `role="button"` / `tabIndex` / `onClick` / `onKeyDown` 的是 `StepItemHeader`(`steps.tsx#StepItemHeader`);指標落在圓點上,收到事件的一樣是那一列。

**所以這裡沒有任何外擴**,沒有「視覺小、命中大」這回事:命中區就是 header 自己的盒,沒有 `-inset` / `hitSlop` / 透明 border,不必到 `../../../ds-canonical/references/hit-area-canonical.md` 找例外理由。header 沒有懸停底色,照該契約「懸停回饋的形狀 ≡ 命中區」的退化條款,判準是可視形狀本身(那一列的內容)。

**sm 的 8px 圓點外面那個 24×24 的盒是排版欄寬,不是命中區**:它讓 sm 與 md 的 indicator 欄同為 24px、同一列表內各步的 label 起點對齊。常數叫 `SM_INDICATOR_BOX`,不叫 `SM_HIT_AREA`(2026-09-24 正名):舊名會讓人以為「視覺 8 / 命中 24」是刻意的外擴。

---

## Linear vs Non-linear

| Mode | 點擊規則 |
|---|---|
| `linear=true`(預設) | 可點:`completed` / `current` / `error` / `reachable`(下一個未完成)。**不可點**:`upcoming`(尚未解鎖)。 |
| `linear=false` | 所有非 `disabled` 的 step 都可點。適合有先後順序、有「目前那一步」,但每一步可以各自儲存、跳著填的流程(例:建立廣告活動)。 |
| `readOnly`(純追蹤,跟上面兩種並用)| 每一步都不可點,只顯示進度(物流追蹤、文件裡的進度示意);狀態視覺照上兩列推導,不變。沒傳 `onValueChange` 不等於純追蹤,要用這個開關明說(user 2026-10-21 F7「好，照你建議」)。 |

兩種模式共同的例外:**`value` 指到的那一步不可點** —— 見下方「內容跟著目前那一步」的「目前那一步可不可以點」。

不可點的步都沒有 `role="button"`、不進 Tab 序,但游標與焦點看原因(`steps.tsx` `isLocked` / `isClickable`):

| 為什麼不可點 | 游標 | 能不能持有焦點 |
|---|---|---|
| **鎖住**:`disabled`、linear 的 `upcoming` | 禁止游標 `cursor-not-allowed` | 不能(`outline-none`) |
| **你就在這裡**:`value` 指到的那一步 | 一般箭頭(它沒有被禁止,只是點了不會發生任何事) | 能:保留 `tabIndex=-1`,但不畫焦點框(理由見「目前那一步可不可以點」) |
| **純追蹤**:`readOnly` 的每一步 | 一般箭頭 | 不能 |

### 點擊 completed step 的行為

`linear=true` 下使用者點 completed step:

1. Steps 觸發 `onValueChange(thatStep)`——**僅此而已**
2. **`completedValues` 維持不變**,不自動 mutate
3. 如果應用層驗證使用者改錯某欄位需要 block 後續步驟,應用層自己從 `completedValues` 移除該 step 及其後所有 step(這是 business logic,不是元件責任)

核心是**Steps 從不偷偷改 parent state**:進度(`completedValues` / `errorValues`)全由 parent 持有。`value` 可以 controlled 或 uncontrolled(`defaultValue`),uncontrolled 只在內部記住目前那一步,不碰進度。

---

## 內容跟著目前那一步(垂直模式的 content 區)

**只有 `value` 指向的那一步渲染 `<StepContent>`;`value` 切換時內容跟著切。其他步即使寫了 `<StepContent>` 也不顯示。** 內容區沒有自己的開合狀態:header 不是開合鈕(沒有 chevron、沒有 `aria-expanded`),點它只有一個意思 ——「跳到那一步」。

同向做法:[MUI `StepContent.js#L90-L118`](https://github.com/mui/material-ui/blob/daaa525c3af0bd99329da1f1ab0d2bd64648ea79/packages/mui-material/src/StepContent/StepContent.js#L90-L118) 內容隨 `active` 顯示(它另留的 app 層 `expanded` 本 DS 不提供);Carbon([`ProgressIndicator.tsx#L313-L348`](https://github.com/carbon-design-system/carbon/blob/7e1d5e5492fd70ab8ec901114898c12a374cea98/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L313-L348))、Cloudscape([`wizard-navigation.tsx#L137-L144`](https://github.com/cloudscape-design/components/blob/163e9b6f557905e06fdeced4dfeeedcb7564bbdb/src/wizard/wizard-navigation.tsx#L137-L144))的步也沒有展開狀態。

內容區放「要使用者照抄的值」時,用 `FieldGroup` + `<Field mode="readonly">` 的 `Input` / `Textarea`,不手刻灰底方塊(設計規格「元件總覽」的 DKIM 設定精靈):唯讀有值仍是原生 input / textarea,保留選取 / 複製(`../Field/field-controls.spec.md`「null / undefined 值」段)。長的值給 `autoSize`,全文看得到、不在三行高的框裡捲(user 2026-10-21「Q4 照你建議」)。

### 目前那一步底下的按鈕(2026-10-20)

內容展開在目前那一步底下時,按鈕列**只放往前那一顆**:「下一步」;最後一步用具體動詞(例:「送出」);強調等級照 `../Button/button.spec.md`「Variant — 視覺強調等級」。**不放「上一步」** —— 回頭的路就是正上方已完成的步驟(已完成的步可點,見「Linear vs Non-linear」)。按鈕列沒有標題,照 `../../patterns/action-bar/action-bar.spec.md`「對齊方向的決定」靠左。有欄位的步驟是一張表單:按「下一步」先驗證這一頁,過了才把這一步記成已完成、前往下一步(展示「預設」;驗證時機與焦點照 `../Field/form-validation.spec.md`)。
來源:user 2026-10-20「照你建議」,採 AI 建議 A1 甲(建議原文,逐字,只略去句尾的行號:只放「下一步」;最後一步「送出」。回頭 = 點正上方已完成的步驟)。一頁一步、換一步整頁換掉的流程(左邊常駐步驟樹)不在本段:那種保留上一步、放右半邊置底 footer,見 `../TreeView/tree-view.spec.md`「步驟導覽樹」。

### 目前那一步可不可以點(2026-09-26,待辦總帳 N44;2026-09-30 隨「可同時打開多步」模式退役簡化成一列)

**不可點**:不是按鈕、不進 Tab 序、一般箭頭游標(不是手形、也不是禁止符號)。點它什麼都不會發生 —— `onValueChange` 收到同一個值,內容又只跟著 `value` 走;而本元件的鍵盤規則是「Tab — focus 每個 **clickable** step」,點了不會發生事的東西不是 clickable。

**它仍保留 `tabIndex=-1`**(不進 Tab 序,但能持有焦點):鍵盤使用者按 Enter / Space 跳到某一步時,焦點所在的那一列正好變成「目前那一步」;若它同時變成不可聚焦,瀏覽器會把焦點丟回頁首,下一個 Tab 得從頭來。**這時不畫焦點框**:它不能操作,不能操作就不畫(`../../../ds-canonical/references/focus-canonical.md`「問題一」);停在哪一步,看它自己的外環(`./steps-state-visuals.spec.md`)。

對照:Atlassian([`stage.js#L69-L73`](https://cdn.jsdelivr.net/npm/@atlaskit/progress-tracker@11.4.4/dist/es2019/internal/stage.js))、Carbon([`ProgressIndicator.tsx#L315-L323`](https://github.com/carbon-design-system/carbon/blob/v11.117.0/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L315-L323))、Ant([`steps/style/index.ts#L183-L185`](https://github.com/ant-design/ant-design/blob/6.6.5/components/steps/style/index.ts#L183-L185))都不給目前那一步手形游標;Tab 停不停,Atlassian 不停、Carbon / Ant 仍停,本 DS 取不停(停上去沒有任何事可做)。

### 水平模式無 content

`orientation="horizontal"` 時 `<StepContent>` 一律不渲染。水平空間不夠塞 content 區,強塞會破壞 stepper 的掃視節奏。Consumer 可以共用同一份 JSX 在兩種 orientation 間切換,不會報錯。

### 來源(2026-09-30「可同時打開多步」模式退役;2026-10-01 巢狀步驟改由 TreeView 承接)

- **沒有「可同時打開多步」模式**(`expansion="multiple"` / `defaultExpanded` / controlled `expanded` + `onExpandedChange` 2026-09-30 退役):AI 建議、user 採納,原話「若你覺得Gov.uk學開車七步那種範例不用納入我們的範例就照你建議做」。讀者自己開合的學習步驟是內容頁的導覽,不是進度;兩個模型綁在同一個元件上,header 就同時背著「導覽」與「開合」,讀屏會把導覽念成開合。
- **巢狀步驟由 TreeView 承接**(2026-10-01;user 原話與用法見「何時不用」第一張表)。

---

## Orientation

| Orientation | Indicator 序列 | Connector | Label 位置 | Content 區 |
|---|---|---|---|---|
| `vertical`(預設) | 上 → 下 | 垂直線,穿過 description / content | indicator 右側 | 支援 |
| `horizontal` | 左 → 右 | 水平線 | indicator 右側(同行) | 不支援(忽略) |

**可點範圍 = 整列 header,兩種排列都包含描述**(2026-09-26,待辦總帳 N51):水平版的描述在連接線下方另起一列,仍在 header 裡(第一列 indicator + label + connector,第二列描述、行高 `leading-normal`),一樣點得到。描述的左緣對齊 label,使用者把字級調大調小也一樣(BL-1450)。

### Connector 幾何(2026-09-29,待辦總帳 N52;user 09-26 裁「兩者都是」= 規格沒定義 + bug)

- **線寬 1px,x = 指示欄中心**(垂直)/ y = label 第一行中線(水平)。水平版由一行高格子 `line-slot` 把線放在第一行中線;原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」。
- **圓到線的縫兩端各 8px**,兩端對稱。一手區間:MUI `StepLabel` vertical `padding: '8px 0'`(每側 8;[StepLabel.js#L65-L68](https://github.com/mui/material-ui/blob/e9e46749dc031d9938411bb12adbfc1054f20672/packages/mui-material/src/StepLabel/StepLabel.js#L65-L68))、Ant `marginXXS × 1.5` = 6([steps/style/vertical.ts#L25-L29](https://github.com/ant-design/ant-design/blob/5.27.4/components/steps/style/vertical.ts#L25-L29))、Chakra `--steps-gutter = spacing.3` = 12([recipes/steps.ts#L15](https://github.com/chakra-ui/chakra-ui/blob/5e9b866b65be58c2da1b087758fd2396f50bb001/packages/react/src/theme/recipes/steps.ts#L15));DS 取 8 = 區間正中,與列內 prefix / suffix 的 `gap-2` 同一個數。
- **線最短 = 一個步間距(「線至少一個步間距」),長度不隨說明文字有無變動**。兩個方向是同一條規則,只是步間距本來就不同:**垂直 24**(步與步之間的 `pb-6`,`steps.tsx#CONNECTOR_MIN_VERTICAL_PX`)、**水平 12**(水平版的步間距 `gap-3`:字 → 線、線 → 下一步的圓都是 12,`steps.tsx#CONNECTOR_MIN_HORIZONTAL_PX`)。
- **展開內容的那一步例外**(不是最後一步):底距是 `--layout-space-bottom`(內容的收尾),步驟名到內容是 `--layout-space-loose`(user 2026-10-21 A3「照你建議」= 甲;`../../tokens/layoutSpace/layoutSpace.spec.md`)。
- **為什麼垂直 24**:唯一一手明文地板是 MUI `StepConnector` vertical `minHeight: 24`([StepConnector.js#L90-L96](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/StepConnector/StepConnector.js#L90-L96)),它只寫在垂直那一組。
- **為什麼水平 12 而不是 24 或 8**:外部沒有水平的數字可依(各家空間不夠時線可縮到 0),以 DS 的步間距為準;24 是垂直的地板,不能外推;8 是「縫」,不是線長。來源:user 2026-11-26 在決策卡 E12 另問「可能最小寬度8px?你看怎樣好」,AI 查證後建議 12,user 在畫面確認第一批(2026-11-26/27)E12w 卡選「照 12 做」。
- **線長不是列高的餘數**:非末項垂直 `li` 的最小高度 = 圓 + 兩端縫 + 垂直線地板(sm 48 / md 64 / lg 72;`steps.tsx` `verticalItemMinHeight`),有說明時列自然更高。寫成餘數的話,沒有說明時 md 只剩 2.2px、lg 是 0,指示欄的節奏就跟著說明有無變動。水平線寬度夠時撐滿,只有步驟名放不下(下一節)時才停在 12。
- **閘**:`scripts/gates/browser/steps-connector-geometry-invariant.mjs`(三尺寸無說明的垂直線高 ≥ 24、兩端縫 = 8、水平線 ≥ 12)。

### 水平版步驟名放不下 → 單行截斷,截斷才顯提示;直式折行(2026-11-26,決策卡 E12)

- **水平**:步驟名維持一行;放不下時用「…」截斷,**只有真的被截斷時**滑過才出現完整名稱(tooltip)。寬度夠時畫面完全不變。
- **直式**:維持折行(`StepLabel` 的 `break-words`),不截斷。
- **讓位順序**:寬度不夠時先縮步驟名;連接線停在水平最短寬(上一節的 12,`steps.tsx#CONNECTOR_MIN_HORIZONTAL_PX`;要調只改這一個常數),圓不縮。
- **最後一步**:寬度夠時是自然寬(剩下的寬由前面每一步的連接線吃掉);放不下時和前面每一步一起分寬、步驟名一起截斷(`stepItemVariants` 水平的 `last:max-w-max`)—— 不然最後一步名字一長,前面每一步都被擠成「…」。
- **做法**:`StepLabel` 在水平版直接消費 `TruncatedText`(`../../patterns/element-anatomy/truncated-text.spec.md`;與麵包屑、表格格子、TreeView 步驟導覽樹同一套),不另寫偵測或 tooltip。
- **讀屏與鍵盤**:完整名稱仍在 DOM 裡,header 的可及名稱念全名;鍵盤移到那一步不跳提示(`../../patterns/element-anatomy/item-anatomy.spec.md`「單行截斷 → tooltip」的 Hover-only)。觸控按住超過提示的開啟延遲才出現,點一下不出(`../Tooltip/tooltip.spec.md`「出現時機」的「觸控」段)。
- **依據**:AI 建議、user 採納(2026-11-26 決策卡 E12「照你建議」);DS 通則 `../Tooltip/tooltip.spec.md`「何時用」「截斷文字 → 用 tooltip 顯示完整內容。但只有當文字實際被截斷時才顯示」,Carbon ProgressIndicator 也明文放不下時截斷加提示([usage.mdx#L160-L164](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/components/progress-indicator/usage.mdx#L160-L164))。各家都要求步驟名寫短。
- **閘**:`scripts/gates/browser/steps-connector-geometry-invariant.mjs` 水平三個場景(480 寬截斷不壓圓、960 寬與不截斷時同形、最後一步長名字不把前面擠成「…」)。

**何時用 horizontal**:步驟 ≤ 5、重視「進度條」感、水平空間充足、不需要 per-step content 區。
**何時用 vertical**:步驟 > 5、需要 description 或 content、行動裝置、主流程精靈。

---

## API(parent-controlled)

```tsx
<Steps
  value={string}                               // 當前 focused step(ring 跟這個走)
  defaultValue={string}                        // uncontrolled 初始值
  onValueChange={(value: string) => void}
  completedValues={string[]}                   // 已完成(✓ + 藍底 + 藍 connector)
  errorValues={string[]}                       // 錯誤(✕ + 紅底)
  linear={boolean}                             // 預設 true
  readOnly={boolean}                           // 預設 false;純追蹤,每一步都不可點
  size="sm" | "md" | "lg"                      // 預設 md ★ cva default
  orientation="vertical" | "horizontal"        // 預設 vertical
>
  <StepItem value="info" disabled?={boolean} state?="error">
    <StepLabel>基本資料</StepLabel>
    <StepDescription>填寫姓名與聯絡方式</StepDescription>  {/* 可選 */}
    <StepContent>                                          {/* 可選;只在目前那一步渲染;水平模式忽略 */}
      <p>當前步驟的動作指引、表單欄位或按鈕</p>
    </StepContent>
  </StepItem>
</Steps>
```

### 為什麼使用 parent-controlled

進度集中在 parent,每一步的 state 由 parent props 推導:不會出現「多個 step 同時是 current」「completedValues 跟 item state 互相矛盾」。Steps 自己不改進度(見「點擊 completed step 的行為」),所以「驗證 → 加入 completedValues → 推進 value」由應用層掌控。

### Per-item `state` escape hatch

`<StepItem state="error">` 可單獨覆蓋該 step 的 content state,**僅限於**在 inline JSX 想直接宣告錯誤且不想維護 `errorValues` array 的場景。一般情況不要混用兩種方式——單一來源優於兩個競爭來源。

---

## Do / Don't

- ✅ 垂直 content 放 form 欄位、指引、按鈕等「使用者當前需要互動」的內容
- ❌ 切換沒有進度的平行內容(用 Tabs)、做 selection(用 Radio / SegmentedControl / SelectMenu)
- ❌ 每個 StepItem 手動傳 state(用 parent `completedValues` / `errorValues`)、點 completed step 時自動把它從 completedValues 移除
- ❌ 水平模式塞 `<StepContent>`(會被忽略)、sm 的圓點塞數字或 icon
- ❌ ring 用在非 `value` 的 step,或用 `bg-neutral-selected` 表達目前那一步(那是 selection 語意)

---

## Inspector 與矩陣分工

Steps 要一整條鏈才看得出設計,所以主路徑是並排對照:`Overview`(結構與垂直內容)/ `ColorMatrix`(各狀態色)/ `SizeMatrix`(含指示點與標題對齊)/ `StateBehavior`(進度流轉 / error interrupt);`Inspector`(元件檢閱器)另給單一互動 playground,`linear` 開關前後在這裡切。

## StateBehavior 說明(Steps 層級特有)

每一步的**內容狀態色彩**由 `ColorMatrix` 呈現;`StateBehavior` 呈現**進度流轉行為** —— current → completed 連鎖變化、`errorValues` 中斷流程(`linear` 控制 upcoming step 可否點擊,在 `Inspector` 切)。

---

## 邊界案例

- **Disabled step**:`disabled` step 的長相見 `./steps-state-visuals.spec.md`,點了不換步;`linear` mode 下 upcoming steps 預設不可點(non-clickable:無 `role="button"` / 不進 Tab 順序 / cursor-not-allowed,SR 念 sr-only「未開始」;與 `disabled` prop 不同,**不**設 `aria-disabled` / `data-disabled`)直到前面 completed 解鎖。
- **Loading(async step state fetch)**:Steps primitive 為 sync render,async data fetch 應由 consumer 在外層 Skeleton 取代整個 Steps;Steps 內部不獨立 own loading prop,**也無 per-step loading state**(content state 集合不含 loading)— 單一步驟 async 進行中即 current,進度細節由 consumer 在 `StepContent` 內呈現。
- **Empty(0 steps)**:無任何 `<StepItem>` children 時無進度可呈現;consumer 應條件性不渲 Steps 或渲 `<Empty>` 替代,不渲空 Steps container。
- **條件渲染的步驟**(`{cond && <StepItem>}`):沒畫出來的不佔序號、不算進總數,最後一個畫出來的步驟後面沒有連接線;用 Fragment 包起來的步驟逐一算(同 Tabs、Toolbar 攤平子項)。一個步驟裡的名稱、說明、內容用 Fragment 包起來,跟直接寫一樣。
- **Single step / `value` 指向第一步**:合法初始狀態,第一個 step 渲染 current,後續依推導為 reachable / upcoming。
- **Error state(`errorValues`)**:由元件層級 own — 對應 step indicator 切 error token、label 切 `text-error-text`(見 `steps-state-visuals.spec.md`「Label 色彩」);connector **不**變色,仍按 `steps-state-visuals.spec.md`「Connector 路徑色」規則(前一步 completed 才藍,否則灰);後續 step 仍 upcoming。
- **Dark mode**:走 semantic token + Primary token 自動 adapt。
- **Density**:Step indicator 32px 對齊 `AVATAR_SIZE.block.sm/md`,connector 細線跨 density 不變(進度視覺對 density 不敏感)。

---

## 相關

- `../../patterns/element-anatomy/item-anatomy.spec.md` — Row primitive 繼承規則（字體 / icon tier / 列高）
- `../Tabs/tabs.spec.md` — 平行視圖切換（非進度場景）
- `../Breadcrumb/breadcrumb.spec.md` — 位置路徑（非進度場景）
- `../RadioGroup/radio-group.spec.md` — 選值（非進度場景）
- `../../patterns/element-anatomy/item-anatomy.tsx` — Indicator 32px 尺寸依據（`AVATAR_SIZE.block.sm/md = 32`;`AVATAR_SIZE` 常數住 item-anatomy,非 avatar.tsx — Avatar 本身 size 為任意 number）
- `../../tokens/uiSize/uiSize.spec.md` — `field-height-xs` 地板規則 + Icon 尺寸 Tier
- `../../tokens/color/color.spec.md` — Primary token
- `patterns/element-anatomy/item-anatomy.spec.md`「選擇 / 狀態視覺規則」— Steps 不用 `bg-neutral-selected` 的理由

## A11y 預設

**ARIA / Pattern**:[W3C APG](https://www.w3.org/WAI/ARIA/apg/patterns/) **無**正式 stepper pattern(2026-06-01 M26 source-verified:APG 31 patterns 無 stepper / wizard / progress)。本元件採 **Carbon ProgressIndicator 模型**([`ProgressIndicator.tsx#L313-L348`](https://github.com/carbon-design-system/carbon/blob/7e1d5e5492fd70ab8ec901114898c12a374cea98/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L313-L348),釘在 2026-09-23 的 commit)— root `<ol>` + clickable step `role="button"` + focused step `aria-current="step"`(Cloudscape Wizard 同款:[`wizard-navigation.tsx#L137-L144`](https://github.com/cloudscape-design/components/blob/163e9b6f557905e06fdeced4dfeeedcb7564bbdb/src/wizard/wizard-navigation.tsx#L137-L144))+ indicator `aria-hidden`(純視覺)。

- **root `aria-label`**:consumer 透過 `<Steps aria-label="註冊流程進度">` 提供(透傳到 `<ol>`),命名此流程。對齊 Angular Material「The stepper and each step should be given a meaningful label via `aria-label` or `aria-labelledby`.」([stepper.md#L241](https://github.com/angular/components/blob/5856d87e9ebd802c6e608b9079f220ea9d5b84d1/src/material/stepper/stepper.md#L241))。
- **sr-only 狀態文字**:每個 step header 含 visually-hidden `<span>`「第 N 步，共 M 步，{已完成 / 進行中 / 錯誤 / 未開始}」——indicator 是 `aria-hidden` 純視覺,故 sr-only 是螢幕報讀器**唯一**狀態來源(對齊 Carbon `--assistive-text` 慣例)。字住 `step-status-text.ts`,TreeView 步驟結果的「已完成」「錯誤」讀同一份。換語言經 I18nProvider:句子 `steps.stepPosition`(函式 `(step, total, status) => string`)、狀態字 `steps.statusCompleted` / `statusCurrent` / `statusError` / `statusReachable` / `statusUpcoming`。
- **沒有 `aria-expanded` / `aria-controls`**(2026-09-30 拿掉):header 點了是「跳到那一步」,不是切換一塊內容的顯示,掛上去會讓讀屏把導覽念成開合。目前那一步只由 `li` 的 `aria-current="step"` 說出來([Carbon](https://github.com/carbon-design-system/carbon/blob/7e1d5e5492fd70ab8ec901114898c12a374cea98/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L313-L348)、[Cloudscape](https://github.com/cloudscape-design/components/blob/163e9b6f557905e06fdeced4dfeeedcb7564bbdb/src/wizard/wizard-navigation.tsx#L137-L144) 也都沒有 `aria-expanded`)。
- **StepContent 內的 consumer-owned scroll region**:consumer 在 StepContent 放 `overflow-x-auto` / `overflow-y-auto` 時,真正會捲的那個 wrapper(不是內層 `<pre>`)必須是鍵盤可達的具名區域(`tabIndex={0}` + `role="region"` + `aria-label`)並用 DS 內描邊焦點框(`focus-visible:focus-ring-inset`);由 a11y 閘的 axe 規則 `scrollable-region-focusable` 看守(`scripts/gates/browser/audit-a11y.mjs`)。

**Keyboard 行為**(一步一個 Tab 停點,不是 tablist 的方向鍵走法):

- Tab — focus 每個 clickable step(各自 tab stop);鎖住的步與目前那一步不是 clickable,不停(見「內容跟著目前那一步」的「目前那一步可不可以點」)
- Enter / Space — navigate to step(`role=button` 元素必同時支援)
- **不提供方向鍵 roving**:每步是各自的 tab stop,同 Carbon(每步原生 `<button>`、無方向鍵處理,[ProgressIndicator.tsx#L312](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx#L312))。MUI([Stepper.js#L84-L101](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Stepper/Stepper.js#L84-L101))/ Angular Material([stepper.md#L215-L238](https://github.com/angular/components/blob/5856d87e9ebd802c6e608b9079f220ea9d5b84d1/src/material/stepper/stepper.md#L215-L238))的「tablist + 方向鍵」是另一派,本 DS 不採(那要把 `role=button` 改寫成 `role=tab`)。

**Focus**:可點的 step 的 focus-visible ring 對齊 DS canonical(`outline: 2px solid var(--ring)`);focus management 由元件 own。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `horizontal-overflow.spec.md`
- `pagination.spec.md`
- `progress-bar.spec.md`
- `steps-state-visuals.spec.md`
