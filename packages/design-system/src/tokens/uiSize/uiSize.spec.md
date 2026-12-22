<!-- @benchmark-cited: D5 retrofit 2026-05-18 — body claims marked per-claim @benchmark-unverified inline; canonical source URLs in frontmatter benchmark list. -->

# UiSize 設計原則

> **Foundational SSOT rationale**(2026-04-25 approved;行數上限與當年「cap 800」的來歷 → `ds-canonical/references/spec-rules.md`「Foundational SSOT rationale 與行數上限」):
> 尺寸 token SSOT。定義 field-height family `md` default / chrome-header 選型 decision tree(fixed-h vs padding-based + 8 家對照)/ icon-only padding-free canonical。Button / Input / Select / Checkbox / Slider / Tabs 等皆消費,scope 本質 > 單一 token 檔。

元件高度的語義 token，rem 單位。透過 `data-density`（或 `data-ui-size`）切換。

## Field Height

Button、Input、Checkbox/Radio SelectionItem 等互動元件。

| Token | md density | lg density |
|-------|-----------|-----------|
| `--field-height-xs` | 1.5rem (24px) | 1.5rem (24px) — 固定 |
| `--field-height-sm` | 1.75rem (28px) | 2rem (32px) |
| `--field-height-md` | 2rem (32px) | 2.25rem (36px) |
| `--field-height-lg` | 2.25rem (36px) | 2.5rem (40px) |

清單型浮層的捲動上限**不是 token**:2026-11-11 user 拍板 token 第 3 題「3全收」,收回成 Command 自己的值
(只有 CommandList 在讀,仍不是 CSS 變數):值住 `../elevation/overlay-geometry.ts` 的 TS 常數 `OVERLAY_LIST_MAX_HEIGHT`(2026-11-24 起),
理由住 `../../components/Command/command.spec.md`「清單捲動上限(半列原則)」。

### Field-height family 清單與共享 default（SSOT）

**消費 `--field-height-*` token 的元件組成「field-height family」。這個 family 必須共享同一個 default size = `md`——違反即設計 bug。**

#### Family 成員

| 元件 | size prop | Default | 預設 token |
|------|-----------|---------|-----------|
| `Button` | xs / sm / md / lg | **`md`** | `--field-height-md` |
| `Input` | sm / md / lg | **`md`** | `--field-height-md` |
| `NumberInput` | sm / md / lg | **`md`** | `--field-height-md` |
| `DatePicker` | sm / md / lg | **`md`** | `--field-height-md` |
| `Select` | sm / md / lg | **`md`** | `--field-height-md` |
| `Combobox` | sm / md / lg | **`md`** | `--field-height-md` |
| `LinkInput` | sm / md / lg | **`md`** | `--field-height-md` |
| `Textarea` | sm / md / lg | **`md`** | `--field-height-md` |
| `Switch` | sm / md / lg | **`md`** | `--field-height-md` |
| `Slider` | sm / md / lg | **`md`** | `--field-height-md`（只控容器外高，thumb/track 不變） |
| `SegmentedControl` | xs / sm / md / lg | **`md`** | `--field-height-md` |
| `Checkbox` | sm / md / lg | **`md`** | `--field-height-md`（控件 16/20px 對應） |
| `RadioGroup` | sm / md / lg | **`md`** | `--field-height-md`（控件 16/20px 對應） |
| `Rating` | sm / md / lg | **`md`** | `--field-height-md`(Field 槽;控件 20/24px 對應,元件本身不消費容器:可以點的星 20/24/24 = 元件高、唯讀精簡版 21/21/24;列高由 Field 控件槽 `min-h-field-*` 供給,同 Checkbox / Switch。星走 identity scale 非 icon tier — 偏離 rationale 詳 `rating.spec.md`「為什麼不完全對齊 `--field-height-*`」+「為什麼不完全對齊 icon tier」+ 本檔「跨 regime pointer index」carve-out row;xs 於 2026-09-27 退役) |
| `TimePicker` | sm / md / lg | **`md`** | `--field-height-md`(時間選擇,對齊 DatePicker 家族) |
| `Tag` | sm / md / lg | **`md`** | 自帶尺寸，透過 Field size 配對 |

#### 單一尺寸消費者（不在 default-md 規則內）

| 元件 | 固定 size | 理由 |
|------|----------|------|
| `Chip` | 固定 `h-field-sm`（28/32px） | Material 3 / Atlassian / Polaris 共識：filter chips 使用單一高度。不暴露 size prop | <!-- @benchmark-unverified -->

#### 偏離 field-height family 的 rationale 格式(canonical)

任何元件的 size prop **偏離 field-height 對齊**(例:Checkbox 控件 sm/md 都是 16px、Rating 控件非 field-height、Switch 的 thumb 不跟 field-height 成比例等)或 **偏離 default md**(例:Chip 固定 sm),**必須在自己 spec.md 的「尺寸」章節下寫一個子標題固定格式**:

```markdown
### 為什麼不完全對齊 `--field-height-*`(或:為什麼不 default md)

- **現況**:{sm/md/lg 實際數值或 token,e.g. sm=16px / md=16px / lg=20px(Checkbox)}
- **Rationale**:{一句話說明偏離理由,指向世界級或 token spec 或 UX 約束}
- **世界級對照**:{至少一個同樣這樣做的世界級 DS,附版本固定的一手來源網址;找不到就改寫成 DS 自己的理由}
```

**必須同時滿足**:
1. 子標題必含「為什麼」三字(而非被動「尺寸不同」這類寫法),這樣 audit 可以 mechanical grep 「`### 為什麼不完全對齊`」或「`### 為什麼不 default md`」
2. 三個欄位(現況 / Rationale / 世界級對照)**都要填**,缺一不可——特別是「世界級對照」不能省,mindset #1 要求對標
3. 位置:必須在 spec 的「尺寸」主章節之下(不是埋在「何時不用」或「禁止事項」等其他章節)

**現有已遵循此格式的元件**:Chip(本檔上表已寫)/ Checkbox / RadioGroup / Switch / Textarea / Rating(2026-04-21 批次補齊,三欄格式;Rating 2026-09-27 改寫為「為什麼不完全對齊 `--field-height-*`」)。Slider 的理由是 `slider.spec.md`「一種視覺,多種容器尺寸」段的散文,沒有用這個子標題(2026-09-27 核對)。
**需補齊 rationale 段的元件**:(無 — Phase 2 已全部補齊)。未來新增偏離 field-height 的元件 → 必須按本格式寫(三欄格式為本 spec 約定,非機械 enforce;`/design-system-audit` 僅經 audit-prompts 通用 rationale-grep + Rule B density flag 間接把關)。

**audit hook 未來擴展**:若 cva `defaultVariants.size` 不是 `md`,或 `size` variants 的數值不命中 `--field-height-*`,hook 可要求 spec.md 必有符合格式的 rationale 段,否則 block merge(列為 post-Phase-2 可考慮加上的 mechanical gate)。

#### 為什麼必須共享 default

Consumer 寫 Form 或 Toolbar 時並排多個 field-height 元件：

```tsx
<Button>送出</Button>
<Input />
<Select options={...} />
<SegmentedControl>...</SegmentedControl>
```

**所有元件不傳 size 時就自動對齊**——這是 consumer 的核心體驗。若 SegmentedControl 預設 sm 而 Button 預設 md，consumer 放著不管就會高度不一致，每個 consumer 都要記得手動傳 size，破壞「默認對齊」的承諾。

#### 硬規則

- **新增 field-height 消費者** → 必須 default `md`
- **修改既有 `defaultVariants.size`** → 必須同步更新本表 + 元件 spec.md + tsx docblock + anatomy story 的 default 標記
- **`defaultVariants.size` 跟 spec 聲稱不一致 = 設計 bug**，優先修 code 或 spec 使其對齊本表

#### 歷史錯誤

避免方式：改 cva `defaultVariants` 前先讀本表，確認新值仍符合 family 約束（2026-04-18 SegmentedControl 三方不一致的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段）。

## Field Horizontal Padding

Form-context field 控件的左右水平內距。**固定 12px,不隨 size / density 變化**——縱向才是 density 節奏;橫向是內容溝槽常數,對齊 field-height family 全控件。

| Token | 值 | 說明 |
|-------|-----|------|
| `--field-px` | 0.75rem (12px) | form-context field 左右內距 SSOT;固定不隨 size / density |

**Tag 盒高**:標籤高 `--tag-height-*` 是 Tag 自己的值(元件的值),2026-11-11 搬到 `components/Tag/tag.css`(user 2026-11-10 token「2甲」第二批;名字與值都沒變)。每一檔的值、讀者與程式對照常數 → `components/Tag/tag.spec.md`「尺寸」(沒有 Tailwind 轉接名,`h-tag-*` 2026-12-06 刪除);分類與住處 → `tokens/token-registry.json`。本檔不再重述。

**消費者**:`Input` / `NumberInput` / `Select` / `Combobox` / `DatePicker` / `TimePicker` / `LinkInput` / `Textarea`(經 `fieldWrapperStyles` cva `px-[var(--field-px)]`)+ `PeoplePicker`(form-context inject `!px-[var(--field-px)]`)+ tag 模式右緣 re-assert(`paddingRight: var(--field-px)`,Select / Combobox readonly + edit)。

**與 `--table-cell-px` 的關係**:同 `-px` 命名慣例。`--table-cell-px`(DataTable-scoped)預設 `var(--field-px)`(form / cell 同 12px content gutter SSOT),但仍是獨立 named token、可被 DataTable 單獨 override(per `components/Field/field-controls.spec.md` contract (c) scoped 決策)。格子裡看得見的內容(含格內欄位編輯中的字)也落在這條線上 = 表頭字(2026-11-25;`../../components/DataTable/data-table.spec.md`「一、Table Size」)。

**Why 固定不隨 density**:density 本質是縱向密度(一屏幾列);橫向管可讀性(字離格線距離),目的不同不綁 —— 本 DS 刻意縱橫分離(Ant Table 換尺寸時縱橫內距一起縮,本 DS 不跟)+ 全 DS field 控件 12px 常數。M17「SSOT 必可傳播」:**form-context field 控件**散落的 `px-3` / inline `0.75rem` 收斂進此 token([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/style/index.ts#L457-L462))。

**收斂範圍**(2026-09-17 修正;舊句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段):此 token 是 **content gutter** 概念的源頭,
由三個脈絡各自以 named token 取用,彼此可獨立 override:

| 脈絡 | Token | 定義處 |
|---|---|---|
| form field | `--field-px`(本 token) | 本檔 |
| DataTable cell | `--table-cell-px: var(--field-px)` | `components/DataTable/data-table.css` |
| row / menu item | `--item-px: var(--field-px)` | `patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-px`」 |

選單列吃同一條 gutter 的理由:欄位的值與其選單的選項落在同一條線上(欄位值 = trigger 左緣 + 1px 邊框 + 12px;
選單列 = popover 左緣 + 1px 邊框 + 12px,而 popover 預設貼齊 trigger 左緣)。
2026-09-17 前選單列漏收的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

**不在此 gutter 概念內**:Button / Chip / SegmentedControl 的水平內距**跟著 role 走**
(`components/Button/button.spec.md`「padding 跟著 role」),建本 token 的 commit 已明文排除 Chip
(「pill 內距 ≠ field 內距,不同概念」);它們只共用 `--field-height-*`,不共用水平內距。

## Field 外框寬與框內字線(2026-11-25)

| Token | 值 | 說明 |
|-------|-----|------|
| `--field-border-width` | 1px | 欄位外框寬,不隨 size / density。欄位家族的框**直接讀它畫**(`../../components/Field/field-wrapper.tsx` `fieldWrapperStyles`、Textarea、InlineEdit 靜止外框),所以它是「框有多寬」的原因,不是旁邊另抄的一份數字 |
| `--field-bleed` | `calc(var(--field-border-width) + var(--field-px))` = 13px | **框內字線**:欄位框外緣到框裡第一個字的距離。同一個距離三種用法 —— 標籤在上時,就地編輯的框往左右各外伸這麼多,字落在標籤左緣(`../../components/InlineEdit/inline-edit.spec.md`「對齊盒」;可編輯標題列的讓位同一顆,`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「可編輯標題的標題列」);標籤在左的閱讀情境裡,沒有框的值(開關、單一勾選框)往右內縮這麼多,落在同一欄框內的字線上(`../../components/Field/field.spec.md`「閱讀情境」);DataTable 篩選面板的 Where / 唯讀 And / Or 文字標籤左內距也是它,字落在同一欄 And/Or 下拉框內的字線上(`../../components/DataTable/data-table.spec.md`「四、UI canonical」第一點) |

**替框寬補位的算式都讀 `--field-border-width`**,不寫死 1px / 2px:本檔 `--field-control-py-*`、`--field-bleed`;`fieldTagInsetX` / `fieldTagInsetY`、`fieldViewGeometry` 的高度下限(`field-wrapper.tsx`);DataTable `--table-cell-py`(`components/DataTable/data-table.css`);Textarea 行數上限;InlineEdit 命中區與 LinkInput 延伸區多蓋的一圈;併排欄位組的重疊(`FieldControlGroup`)。欄位家族的框不准寫裸 `border` 這類寫死寬度的樣式,閘 `scripts/gates/browser/reading-context-invariant.mjs` 靜態段(B1 / B2)與瀏覽器段 G9(畫出來的框寬 = 這顆、`--field-bleed` 公式、標題讓位解出來 = `--field-bleed`)。**分類**:兩顆都是共用刻度(Field 家族各元件、DataTable、浮層標題列都讀;第二個讀者見上表),`--field-bleed` 由公式組成,住 `uiSize.css`「衍生值」段在每個換密度的元素上重算。**產品不讀**(`../token-registry.json` `product: no`):它們是欄位內部的幾何,產品要對齊用 `--field-px` / `--field-height-*` 與元件本身(下方「產品對齊用」的 12 顆不變)。

## Stack Gap(2026-09-27 抽 token,M17;同日抽的頭像重疊量 2026-11-15 起說明住 Avatar 規格)

| Token | 值 | 用法 |
|-------|-----|------|
| `--stack-gap` | 2px | 「疊在一起的兩樣東西」之間的縫,全 DS 同一個值:全域焦點框往外畫的間隙(`styles/base.css` `:focus-visible` outline-offset)、頭像堆疊 / 狀態圓點 / 計數徽章 / 移除 × 的挖空縫(`avatar.tsx`)、上傳列進度條與焦點框之間的縫(`file-item.tsx`)、步驟條外圈與圓之間的縫(`steps.tsx`)。抽 token 前是 6 處字面值 |

**分類**:`--stack-gap` 是共用刻度(不屬於任何一個元件,所以不帶元件名)。頭像重疊量是頭像的值(選人元件讀它是為了把頭像疊起來,沒有頭像就沒有重疊量),值、用法、住處都在 `../../components/Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」段(2026-11-15 從本表搬去,稽核 P15;分類表該列 `spec` 同日改指那份)。要不要開 token 的門檻只住 `../token-system.spec.md` 判斷流程第 0 題,本檔不重述。**JS 雙生**:遮罩與 outline 內距要用數字算,所以各有一份 JS 常數(`tokens/uiSize/stack-gap.ts` `STACK_GAP_PX`、`avatar.tsx` `AVATAR_STACK_OVERLAP_PX`),由 `scripts/tools/token-twin-invariant.mjs` 機械鎖住兩邊相等(只改一邊 CI 會紅)。**設計理由**(縫為何 2px、為何挖空不畫外圈)只住 `components/Avatar/avatar.spec.md`「頭像堆疊(疊在一起時)」段,本檔不重述。

## Field Control Vertical Padding 與 Tree Indent(2026-11-11 補進規格)

兩組都開放產品讀來對齊(見下方「產品對齊用」);補進規格前的狀態 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

| Token | 值 | 用法 |
|-------|-----|------|
| `--field-control-py-sm` / `--field-control-py-md` / `--field-control-py-lg` | `calc((var(--field-height-*) - 1lh) / 2 - var(--field-border-width))` | 讓「只有一行的多行盒」跟同 size 單行 Input 等高的上下內距。`1lh` 在使用端解析成那個元素自己的行高,減一個 `--field-border-width` 補 border-box 裡上下各一條框。跟著 `--field-height-*` 隨密度變;公式住 `uiSize.css`「衍生值」段,在每個換密度的元素上重算(閘 `scripts/tests/test-density-subtree-token-parity.mjs`)。讀者:Textarea 編輯態、多行 view(`Field/field-wrapper.tsx`;兩者相等 = InlineEdit 多行零跳,閘 `scripts/gates/static/inline-edit-view-geometry-invariant.mjs`)、AgentPanel 輸入盒 |
| `--tree-indent-sm` / `--tree-indent-md` / `--tree-indent-lg` | 1.5rem(24px)/ 1.5rem(24px)/ 1.75rem(28px) | 每一層巢狀往右縮的量 = 展開箭頭 + 箭頭與文字的間距(16 + 8 / 20 + 8)。級距跟元件 `size` 走、不隨密度變。讀者:DataTable 巢狀列縮排(`data-table.tsx`);TreeView 用同值的程式常數 `tree-view.tsx` `INDENT_STEP`,由 `scripts/tools/token-twin-invariant.mjs` 鎖住兩邊相等 |

## 產品對齊用(讀來對齊、不可覆寫)

本檔的共用刻度 —— 控制項高度 `--field-height-*`(4 顆)、上下內距 `--field-control-py-*`(3 顆)、左右內距 `--field-px`、堆疊間距 `--stack-gap`、樹狀縮排 `--tree-indent-*`(3 顆),共 12 顆,加上外框標頭高 `--chrome-header-height`(見下方「Chrome Header Height」)—— 產品可以**讀**來讓自己排的東西跟 DS 元件對齊:同高、文字起點在同一條線、跟著同一份密度切換。產品**不覆寫**(要換尺寸用元件的 `size` 參數),也**不拿來自己刻輸入框**(要輸入框就用 `Input` / `Select`)。依據:user 2026-11-10 token 第 5 題「5甲」。誰可以讀,唯一一份資料是 `../token-registry.json` 各列 `product`;原本寄住本檔的 14 顆元件的值 2026-11-11 已全部搬到主人資料夾,不在這 12 顆裡(標籤高、頭像重疊量產品不讀;表格列高產品可讀與否看 `components/DataTable/data-table.spec.md` 與分類表那一列)。

範例(產品的權限條件面板:自己排的條件文字「這個角色是」接在 DS `Select` 旁邊;讀 `--field-height-sm` 當最小高度、內容垂直置中,才會跟 `size="sm"` 的選單同高,換密度兩邊一起變):

```tsx
<span className="flex min-h-[var(--field-height-sm)] items-center text-body">這個角色是</span>
<Select size="sm" … />
```

自己排的文字要跟輸入框裡的文字起點對齊時,同理讀 `--field-px` 當左右內距。

展示頁:Storybook `Design System/Tokens/UiSize`「產品對齊用的共用尺寸」(標準與寬鬆密度並排,量得到兩邊同高)。

## Table Row

表格列高 `--table-row-*` 是 DataTable 自己的值(元件的值),2026-11-11 搬到 `components/DataTable/data-table.css`(user 2026-11-10 token「2甲」第四批;名字與每一檔密度的值都沒變)。每一檔的值、Tailwind `h-table-row-*` 寫法、產品可讀來對齊的範圍 → `components/DataTable/data-table.spec.md`「一、Table Size」;分類與住處 → `tokens/token-registry.json`。本檔不再重述。

---

## 元件尺寸對應系統

**`field-height-lg` 是尺寸切換點。** xs/sm/md 用同一組內部尺寸，lg 切換到較大的一組。

| | xs / sm / md | **lg** |
|---|---|---|
| **Field 高度** | 24 / 28 / 32px | **36px** |
| **Icon 尺寸** | 16px | **20px** |
| **Checkbox / Radio** | sm/md (16px) | **lg (20px)** |
| **字體** | text-body (14px) | **text-body-lg (16px)** |

### 子元件補齊原則

當子元件被父元件透過 size prop 消費時，子元件必須補齊父元件的所有 size 選項，即使值重複。消費端直接透傳 size，不做 mapping。

已套用此原則的元件：Checkbox（sm=md=16px）、Radio（sm=md=16px）、Tag（lg=md=24px）。

### 元件高度地板

**field-height-xs（24px）是獨立互動元件的最小高度。** 任何可獨立存在的互動元件（Button、Input 等）不得使用比 field-height-xs 更小的高度。若空間不足以容納 24px，應重新檢視容器佈局，而非縮小元件。

比 24px 更小的互動區域只存在於元件內部的 Inline Action（如 Tag dismiss、Field endAction），由宿主元件的 spec 定義規格。

**地板管的是自帶盒子的獨立元件(Button / Input / Chip 這類 pill 或框),不是「嵌在一列中的小控件」**:Checkbox(16 / 20)、Radio、Switch(20 / 24)、Rating 的星(20 / 24)本身只有內容高,列高由宿主供給(Field 控件槽 `min-h-field-* + items-center`、SelectionItem 的 py 公式、表格格子、列),它們不消費 field-height 容器、也不為了湊 24 把命中盒撐大(`hit-area-canonical.md`「命中區 = 可視形狀」;2026-09-27 Rating 改回小控件模型的經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

### Icon 尺寸 Tier

系統有兩個 icon tier，由元件引用的 field-height token 決定：

| 元件引用 | Icon | 控件（Checkbox/Radio） | 字體 |
|---|---|---|---|
| `field-height-xs / sm / md` | 16px | 16px（內部 icon 12px） | text-body |
| `field-height-lg` | 20px | 20px（內部 icon 16px） | text-body-lg |

這是離散的兩組配對，不存在中間值，不需要公式推導。判斷依據是元件自身的 size prop 對應到哪個 field-height token，與全域 density 設定無關（density 只負責等比放大 field-height 的 px 值）。

**Stroke icon 尺寸的下限是 12px**（出現在 Checkbox 等指示器容器內部）。Filled indicator（如 Radio 的實心圓點）不受此限制——實心形狀在任何尺寸都清晰可辨。

### 跨 regime pointer index(2026-05-18 codify per user audit「確保 SSOT 不偏移」)

本 Icon Size Tier 段是 DS-wide icon size SSOT 的**主索引**。下列 8 個 carve-out 是別律 owner:

| Carve-out owner | File | Rule | Rationale cite |
|---|---|---|---|
| Rating star(可以點的評分;唯讀精簡版走 icon tier) | `components/Rating/rating.spec.md`「為什麼不完全對齊 icon tier」 | Identity scale `{sm:20, md:24, lg:24}` 不走 icon tier | Ant 20(`starSize = controlHeight × 0.625`)/ MUI 24(medium),出處在 owner 段 |
| Avatar 內 icon | `components/Avatar/avatar.spec.md`「內部元素比例」 | `round_even(size × 0.6)` formula | Material / Apple HIG |
| Empty illustration | `components/Empty/empty.tsx`(LucideIcon 分支包 `<Avatar size={48}>`) | Avatar 48 wrap → icon 28(Avatar formula derived)| Empty-state canonical |
| FileViewer thumb | `components/FileViewer/file-viewer.tsx#Filmstrip`(`THUMB_SIZE` 與 `FileText size={20}`) | thumb 64 → icon 20(file-type indicator hardcode 無公式)| Thumbnail UI 慣例 |
| CircularProgress | `components/CircularProgress/circular-progress.tsx:85` | `strokeWidth = max(2, round(size/10))` stroke ring 厚度非 icon | Geometric scaling |
| Steps indicator icon | `components/Steps/steps.tsx#INDICATOR_ICON_SIZE` | `INDICATOR_ICON_SIZE {sm:0, md:16, lg:20}`(sm 因圓圈 8px 太小)| Indicator-internal |
| Slider thumb/track | `components/Slider/slider.spec.md`「視覺規格(單一組,不隨 size 變)」 | thumb 16 / track 4px 固定不隨 size 變(視覺 single tier)| Material 3 / iOS / Ant / Radix 固定 thumb | <!-- @benchmark-unverified -->
| Checkbox/Switch check | `components/Checkbox/checkbox-box.tsx#checkIconSize` + `components/Switch/switch.tsx#switchMeta`(`sizes.*.iconSize`) | `{sm:12, md:12, lg:16}` form-control internal + stroke 下限 12 | iOS HIG / Material 3 / Polaris | <!-- @benchmark-unverified -->

**程式化 SSOT**:`tokens/uiSize/icon-size.ts#ICON_SIZE` `ICON_SIZE = {sm:16, md:16, lg:20}` 是本 tier 的 type-safe const;`patterns/element-anatomy/item-anatomy.tsx` re-export 同一個 binding 給 row primitive。**Form control 從 `tokens/uiSize/icon-size.ts` import**(避 components→patterns 反向 dependency);token 層執行期不 import patterns / components(0.1.0-beta.161 前宣告住 item-anatomy,icon-size.ts 頂層一讀它,只用 Button 的下游打包就連帶打進整個 item-anatomy)。

**新加 carve-out 流程**:必同時(1)在 owner spec 內部宣告 + cite(2)補本表 row。Audit dim 30 cross-doc consistency 抓 drift。

### Tag ↔ Field 配對

Tag 有自己的尺寸定義（見 `tag.spec.md`），與 Field 的配對透過 size 直接對應：

| Field size | Tag size | Tag 高度 | Tag padding (四邊等距;SSOT `Field/field-wrapper.tsx` `fieldTagInsetX/Y`) |
|---|---|---|---|
| sm | sm | 20px(`--tag-height-sm`) | (field-height-sm − 2px − tag-height-sm) / 2 = 3px |
| md | md | 24px(`--tag-height-md`) | (field-height-md − 2px − tag-height-md) / 2 = 3px |
| lg | lg | 24px(`--tag-height-lg`) | (field-height-lg − 2px − tag-height-lg) / 2 = 5px |

公式扣 2px 邊框(2026-09-15 像素實測修正,詳 `components/Tag/tag.spec.md`「圓角與間距」):padding 量在邊框內側,不扣會四邊差 1px。

---

## Tab Height

分頁高 `--tab-height-*` 是 Tabs 自己的值(元件的值),2026-11-11 搬到 `components/Tabs/tabs.css`(user 2026-11-10 token「2甲」第一批;名字與每一檔密度的值都沒變)。每一檔的值、為什麼獨立於 `--field-height-*` 與 `--table-row-*`、lg 為什麼寫成 `var(--chrome-header-height)` → `components/Tabs/tabs.spec.md`「Size」;分類與住處 → `tokens/token-registry.json`。本檔不再重述。

## Chrome Header Height

應用程式 chrome 區域(Sidebar header、app top bar、主內容 page header)共用的高度語義。Authority 定義在 DS package `packages/design-system/src/tokens/uiSize/uiSize.css`，確保 package consumer 不需重複宣告。這是跨佈局層級 token；本節擁有其語意與 consumer 清單，source 擁有確切宣告。

**Cross-family canonical SSOT pointer**:chrome + overlay 兩 header 家族的完整視覺契約(border / padding / tabsSlot lockstep / size 對應 / Token equality enforcement)詳 `patterns/header-canonical/header-canonical.spec.md`。本節僅 codify token 本身定義 + consumer 清單。

| Token | md | lg | 消費者 |
|-------|----|----|--------|
| `--chrome-header-height` | 48px | 56px | 讀這個變數的:Sidebar header、主內容 page header、app top bar、**Chrome family ChromeHeader primitive**(`patterns/header-canonical/chrome-header.tsx`,Sidebar / FileViewer Toolbar+InfoPanel 消費)。**不讀、只是等值**:Dialog / Sheet header(SurfaceHeader padding-based 公式自然閉合 48/56,無 min-h 強鎖)。**不等值**:Popover / Coachmark header 45(版面間距鎖 md,`../density/density.spec.md`「Tier alignment」)、Sidebar footer 隨內容(`../../components/Sidebar/sidebar.spec.md`「Chrome header / footer 高度」)。2026-12-11 前本列把 Popover / Coachmark 與 Sidebar footer 也列成這個高度(BL-380 M-13)|

### Canonical 意圖(AR47,2026-04-21)

**任何跨整個 app 的 chrome 區域(Sidebar header、全域 top bar、主內容 page header)都用同一個 token,不自訂高度**(Sidebar footer 隨內容,見上表)。

| ❌ 反例 | ✓ canonical |
|---------|-------------|
| `<header className="h-16">`(64px 硬寫) | `<header className="h-[var(--chrome-header-height)]">` |
| Sidebar 48、top bar 56、page header 64(跨元件不一致) | 全部 `--chrome-header-height`(md=48 / lg=56),density 自動聯動 |

**產品可讀(對齊用)、不可覆寫**:DS 沒有「頁首」元件,產品的頁首是自己排的,照上表右欄讀這顆才會跟側欄頂部同高;產品不改它的值。分類表該列 `product: "read"`。來源:本段 2026-04-21 的 canonical 本來就給了產品寫法;2026-11-10 token 決策頁(AI 寫給 user 的題目)第 5 題附註寫明「照本段登記成產品可讀、要改成不給讀說一聲即可」,user 當天的回覆沒有提到標頭高 —— 視為未推翻(AI 推導,不是 user 拍板)。

**跟哪一軸切換(照現行程式記錄,不是新規定)**:外框標頭高跟**控制項大小這一軸**走 —— 切換它的是 `data-ui-size`,以及兩軸便捷開關 `data-density`(同一個元素同時帶 `data-ui-size` 時只看 `data-ui-size`);**版面間距那一軸 `data-layout-space` 不切換它**(`uiSize.css` 寬鬆密度段與鎖回標準密度段的選擇器)。lg 分頁高 `--tab-height-lg` 寫成 `var(--chrome-header-height)`(`components/Tabs/tabs.css`「衍生值」段),所以跟著同一軸。浮層標頭(`patterns/overlay-surface` 的 SurfaceHeader)不讀這顆,高度 = 最高的子元素 + 上下各一個 `--layout-space-tight`(`overlay-surface.tsx` 檔頭「Padding-based sizing」),上下內距跟**版面間距那一軸**走 —— 兩軸同檔時兩者相等(48 / 56),兩軸不同檔時不相等。兩種標頭各照各的軸算,住處 = `../density/density.spec.md`「標頭高各跟哪一軸」(稽核 R7-09 第 (2) 點),本段不重述。【AI 推導 2026-11-15:照現行程式行為寫下,user 沒有決定過哪一軸;2026-12-06 與 density.spec.md 對齊,原本這裡寫「還沒有人定過」與該段矛盾,BL-266】

### 為什麼 48 跟 56 是「同一個 token 不同密度」不是不一致

**讀者常見誤解**:「Sidebar header 48px 但 XXX 56px → 沒共用?」
**正解**:48 / 56 都是**同一個 `--chrome-header-height` token**,只是 **density mode 不同**:
- 在 `<html data-density="md">`(預設)下 token resolve 到 48px
- 在 `<html data-density="lg">` 下 token resolve 到 56px
- 切換 density 時**整個 app 所有 chrome 高度同步變化**,不會有「Sidebar 48 但 top bar 56」的狀況
- 若同時看到 48 與 56,**兩個消費者必須在不同 density context 下渲染**(例如 app 主區 md、某個工具區 lg) — 這是刻意的 density context 切換,不是 bug

**驗證法**:在 DevTools 看兩個「似乎不一致」的 header,它們祖先 `html[data-density]` 值是否相同?
- 相同 → 真有 bug,硬寫了數字繞過 token
- 不同 → 其中一個元件在 density-override 情境,行為正確

**為什麼 48 不 56 / 64**:
- Material App Bar 56dp(mobile)/ 64dp(desktop);Airbnb 主站 header 80px;Shopify 64px <!-- @benchmark-unverified -->
- 本 DS 選 **48px @ md / 56px @ lg** 取「密集工具型產品」的下限(Linear / Figma / Notion 主 chrome 40-52px),給主內容區留更多 vertical space
- 跟 Button-lg + Field-lg 高度(40 / 36)拉出視覺 hierarchy — chrome 高於任何 row control,但不壓迫內容

### Chrome header 選型 canonical(2026-04-22 v5 整合,**DS-wide SSOT entry point**)

**本節是 DS-wide chrome header 設計選型的入口**。任何新 chrome surface(modal / toolbar / sidebar / banner)的 header 實作都從這裡開始判斷。

---

#### Decision tree(必走)

```
┌─────────────────────────────────────────────────────────────┐
│ Q: 這個 chrome header 會不會附小標 / 說明?              │
│    (標題本身單行截斷)                                      │
└──────────────┬──────────────────────────────────────────────┘
               │
      ┌────────┴────────┐
      │                 │
      ▼                 ▼
    不會               會 / 可能有
      │                 │
      ▼                 ▼
 【Fixed-height】     【Padding-based】
  剛性宣告 chrome    彈性宣告 chrome
  不會 grow          會隨內容 grow
      │                 │
      ▼                 ▼
  h-[var(--chrome-      overlay family:
   header-height)]     用 SurfaceHeader(見下)
  + items-center       非 overlay:
                       py-[var(--layout-space-tight)]
                       + data-unbounded slot trick
```

---

#### 2 種 pattern 對照

| Pattern | CSS | 語義宣告 | 適用場景 |
|---------|-----|---------|---------|
| **Fixed-height**(剛性)| `h-[var(--chrome-header-height)]` + `items-center` | 「content 永遠單行固定結構,不會 grow」 | Sidebar / FileViewer toolbar / FileViewer InfoPanel / app top bar / page header |
| **Padding-based**(彈性)| `py-[var(--layout-space-tight)]` + unbounded slot trick | 「content 可以 grow — 小標 / 說明」 | Dialog / Sheet / Popover / Coachmark header + footer |

**兩個 pattern 在單行 content 下視覺等效(Dialog / Sheet 是 48/56;Popover / Coachmark 版面間距鎖 md,是 45,`../density/density.spec.md`「Tier alignment」),但語義不同 — 選錯違反元件設計意圖**。

---

#### 世界級對照(8 家 DS 同一 split pattern)

| DS | Fixed-height 實例 | Padding-based 實例 |
|----|-------------------|-------------------|
| Material M3 | AppBar 56/64 dp | Dialog min-height + padding | <!-- @benchmark-unverified -->
| Polaris | TopBar 56px | Modal padding-based |
| Atlassian | global nav / top bar | Modal padding |
| Carbon(IBM)| UIShell 48px | Modal |
| Ant Design | Layout.Header | Modal(支援 subtitle prop)|
| Apple HIG | NavigationBar(compact)| Alert padding + NavBar large title grow |
| GitHub Primer | PageHeader | Dialog padding |
| VS Code / Figma | Activity Bar / toolbar | — |

**結論**:我方 "fixed / padding split" 是 8/8 世界級共通 pattern。

---

#### 本 DS 當前分類

- **Fixed-h**:Sidebar header / FileViewer toolbar + InfoPanel header / app top bar(grep verify;Sidebar footer 隨內容,不屬此類)
- **Padding-based**(via SurfaceHeader/Footer):Dialog / Sheet / Popover / Coachmark header + footer
- **獨立 banner family**(不屬 chrome canonical):Notice / Alert / Toast(`px-4 py-3` fixed)

**一致性原則**:同元件不切換 pattern(FileViewer toolbar 永遠 fixed / Dialog 永遠 padding-based)。

---

#### Overlay family 的 padding-based 實作

Overlay family 套 v5 `data-unbounded` slot trick(Button unbounded → SurfaceHeader 套負 my calc → 視覺 / a11y / 幾何同時對齊 chrome-header-height)。**完整細節**:`patterns/overlay-surface/overlay-chrome-sizing.spec.md`「Chrome dismiss size canonical」。

---

#### 選錯的後果(驗證 decision tree 的重要性)

- **Fixed-height 套到能 grow 的 chrome**(e.g. 把 Dialog 改 fixed-h 48):DialogDescription 被剪切 → 違反 modal 作為完整決策 context 的職責
- **Padding-based 套到剛性 chrome**(e.g. 把 Sidebar header 改 padding-based):高度會變成內容驅動，違反 sidebar 的固定 chrome contract
- **overlay 用 xs dismiss(size 而非 layout-slot trick)**:按鈕本身被縮到 24,**與 overlay chrome 的比例不協調**(chrome 的 dismiss 是 `sm` = 28)。**問題在比例,不在 a11y** —— 24 正好等於本檔「元件高度地板」段訂的最小值,沒有低於任何我們採用的門檻(2026-09-24 更正前的舊句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段);我們做的是 web component,尺寸以滑鼠指標的精度為前提(user 2026-09-24 裁示,原話(逐字)「此外我們在做的是web component ，你他媽不要一直拿觸控裝置的設計原則來規範吧？滑鼠的指標是可以比手指頭精細很多的欸」,對話紀錄 b1e3fe19 第 195769 行〔UD-J47〕),不以觸控尺寸建議作依據。v5 trick 同時保視覺 + 幾何:layout 只佔 24,視覺與命中仍是 `sm` 的 28

---

#### 新元件 chrome 建立 checklist

建新 surface with chrome header 前必過:
1. ☐ 跑 decision tree:header 會 grow 嗎?(會不會附小標 / 說明?)
2. ☐ 選 pattern:fixed-h OR padding-based
3. ☐ 若 fixed-h:用 `h-[var(--chrome-header-height)]` + items-center,不自訂高度
4. ☐ 若 padding-based + overlay family:直接用 SurfaceHeader / SurfaceFooter primitive(繼承 v5 trick)
5. ☐ 若 padding-based + 非 overlay(少見):自行 `py-tight`,操作鈕往外溢出一半用底層寫法 `line-bleed-[<子層高>]/[<錨線>]`(能包一層格子就用 `line-slot`;`../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」),不手寫 `my-[calc(...)]`,並在 spec 記錄 rationale
6. ☐ Dismiss button:overlay 用 `<Button dismiss size="sm" data-dismiss />`(native sm,trick 自動套);notification banner 用 `<Button dismiss size="xs" />`(family 特化)

**SSOT 入口**(本節即入口):`tokens/uiSize/uiSize.spec.md`「Chrome header 選型 canonical」
- Density lg 模式下 56px 對齊 Material 桌面 app bar 的舒適呼吸 <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->

---

## Chrome 左右 inline padding

→ SSOT `tokens/layoutSpace/layoutSpace.spec.md`「規則 6:Chrome 水平左右 padding(規則 1 specialization)」(統一 `--layout-space-loose`,M8 8 家世界級對照 + 禁止事項)。

---

## Inline Action

詳見 `patterns/element-anatomy/inline-action.spec.md`(獨立 SSOT,2026-04-24 自 item-anatomy 抽出)。

---

## Icon-only 元件的 padding canonical(2026-04-25 重訂)

**Idiom**:`aspect-square + p-0 + flex justify-center items-center`(正方形、零內距,寬由高推出、icon 置中)([來源](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/Button/Button.module.css#L276-L279))。
**禁用**:padding-formula `(field-height - icon)/2` 派(magic numbers + 易漏扣 border)。

### Canonical 配方

```tsx
const ICON_ONLY_BASE = 'aspect-square p-0 min-w-0 gap-0'

// render
className={cn(
  baseVariants({ size }),    // 已含 h-field-X + flex items-center justify-center
  iconOnly && ICON_ONLY_BASE,
)}
```

`aspect-square` 鎖 width=height(從 `h-field-X` 來)。`p-0` override base 的 `px-3`。SVG flex-center 自動視覺置中。**0 magic number / 0 公式 / 0 border-deduction** — 任何 size / icon 都自然正方形。

**邊界(非 1:1 viewBox icon / RTL)**:容器寬恆等高、`p-0` 四邊對稱,flex 置中對任意 icon viewBox 比例與 RTL 方向皆不變形,無需特例。

### 為什麼選 padding-free 派(2026-04-25 從 padding-formula 派切換)

**舊 padding-formula 派的問題**:
- `(field-height - icon)/2` 沒扣 `border 2px` → SVG 被 flex `min-w-0` 擠成 width<intrinsic 的不對稱(2026-04-25 user 在 Safari mobile 從 DS Devmode 抓到 14×16 bug)
- 4 個 size 各自 hard-code icon-size magic number(16/20)與 border 2px → M17 SSOT violation
- 公式須在每 host 重複(Button + SegmentedControl + 任何新 host)→ Rule-of-3 風險

**Padding-free 派的優勢**:
- `aspect-square` 從 `h-field-X` 計算 width,無 magic number
- `p-0` + flex-center → SVG 自動置中,無公式
- Border 厚度由 `border-box` 自然吸收(width 不被影響)
- 對齊 **Polaris / Atlassian** 的 iconOnly idiom(2/4 家世界級派,另 2 家 Material/Ant 用 padding-based 屬不同設計取捨) <!-- @benchmark-unverified: see frontmatter benchmark list for canonical DS source URL -->

### 各 size 的 icon-size

| Size | Icon size | 備註 |
|------|-----------|------|
| xs | 16px | 統一規則(2026-05-18 retire 過去 SegmentedControl xs=14 例外);對齊本檔「Icon 尺寸 Tier」段 |
| sm | 16px | |
| md | 16px | |
| lg | 20px | lg 切換到大 icon tier |

icon-size 仍由 host(JS 常數 `ICON_SIZE` 或元件自管)透過 Lucide `size={iconSize}` prop 控,不走 CSS。

### 適用元件

目前已套用 padding-free idiom:**Button**、**SegmentedControl**。任何新增 iconOnly 互動元件必須使用 `ICON_ONLY_BASE` 配方,**禁用** padding-formula。

### 反例(常見 anti-pattern)

```tsx
// ❌ 禁:magic-number padding 公式(舊 idiom,易漏扣 border)
const ICON_ONLY_PX = {
  sm: 'px-[calc((var(--field-height-sm)-16px)/2)]',  // 沒扣 border 2px → SVG 14×16
  md: 'px-[calc((var(--field-height-md)-16px-2px)/2)]', // 即使扣了 still magic number
}

// ✅ 對:padding-free
const ICON_ONLY_BASE = 'aspect-square p-0 min-w-0 gap-0'
```

---

## 何時不用(反 pattern 總覽)

散在各節的 ❌ 規則總索引(細節以 owner 段落為準):

| ❌ 場景 | 正解 | Owner 段落 |
|---|---|---|
| 互動元件高度 < 24px | 重新檢視容器佈局,不縮元件 | 「元件高度地板」 |
| chrome 區域硬寫高度(`h-16` 等) | `h-[var(--chrome-header-height)]` | 「Canonical 意圖(AR47)」 |
| iconOnly 用 padding 公式 | `ICON_ONLY_BASE` padding-free | 「Icon-only 元件的 padding canonical」 |
| Tabs 高度借用 field-height / table-row | `--tab-height-*`(概念獨立) | 「Tab Height」 |
| 新 field-height 消費者 default ≠ md | default `md`;偏離必寫 rationale | 「硬規則」+「偏離 rationale 格式」 |

---

## Tailwind Bridge

透過 `@theme inline` 橋接到 Tailwind spacing(元件的值的轉接名跟著本尊住主人的樣式檔,例:`h-table-row-*` 在 `components/DataTable/data-table.css`)。本檔共用刻度有轉接名的是 `h-field-*` 與 `h-tree-indent-*`(產品可讀,整組開)。哪些值開轉接名的規則住 `tokens/token-system.spec.md`「擺放」;分頁高 `h-tab-*` 2026-11-15 刪除(分頁高是 Tabs 自己的值、產品不讀,轉接名不該對外開,見 `components/Tabs/tabs.spec.md`「Size」),標籤高 `h-tag-*` 2026-12-06 刪除(同理,見 `components/Tag/tag.spec.md`「尺寸」):

```tsx
<div className="h-field-md" />       /* = var(--field-height-md) */
```

## 模式切換

初始狀態在 `index.html` 設定 `<html data-density="md">`;動態切換 `document.documentElement.setAttribute('data-density', 'lg')`。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `app-shell.spec.md`
- `breadcrumb.spec.md`
- `button.spec.md`
- `dialog.spec.md`
- `field-controls.spec.md`
- `header-canonical.spec.md`
- `info-tooltip.spec.md`
- `overlay-chrome-sizing.spec.md`
- `popover.spec.md`
- `segmented-control.spec.md`
- `selection-item.spec.md`
- `slider.spec.md`
- `token-system.spec.md`
