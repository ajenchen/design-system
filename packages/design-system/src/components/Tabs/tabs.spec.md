---
component: Tabs
family: composite
variants: {}
sizes:
  sm:
    when: "★ cva default — 所有 header 內 tabs(overlay / chrome header / Dialog / Sidebar / dense toolbar)"
  md:
    when: "future tier — 目前無 recommended use case,新 consumer 須先諮詢 DS owner"
  lg:
    when: "獨立 tabs 直接取代 chrome header — page-level workspace 主導覽(tab 高度 = chrome-header-height)"
traits:
  - hasSizes
  - hasInteractiveStates
  - isStructural
benchmark:
  - Radix Tabs primitive: github.com/radix-ui/primitives/tree/main/packages/react/tabs
  - Ant Design Tabs: github.com/ant-design/ant-design/tree/master/components/tabs
  - Carbon Tabs: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Tabs
  - Polaris Tabs: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Tabs
---

# Tabs 設計原則

## 定位

Tabs 用於在**同一個上下文底下切換平行的視圖**——每個 tab 對應一塊獨立內容區，同時只顯示一塊。
基於 shadcn/ui Tabs（Radix Tabs），橋接設計系統 token([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tabs.tsx#L6))。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **頁面內切換** 同上下文的平行視圖：專案的「總覽 / 成員 / 設定」
- **Dialog 內切換** 複雜設定：「一般 / 進階 / 整合」
- **Sidebar 面板內切換** 次分類：團隊、頻道、標籤
- 每塊 content 可以有自己的 header / toolbar / layout（container 規模的切換）

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 換到**別的對象或別的主功能** | `Sidebar` / navigation | 看是不是同一個對象：同一個客戶、工作區底下的平行內容用 Tabs，各分頁有沒有自己的網址不影響（user 2026-12-22「10-018照你建議」） |
| 只有兩個狀態的開關 | `Switch` / `Button pressed` | 兩態用 toggle 直接，不需要 tab 視覺 |
| 規模較小的局部內容變體切換 | `SegmentedControl` | compact control 更適合，見下「Tabs 與 SegmentedControl 的分界」 |

---

## Tabs 與 SegmentedControl 的分界

兩者都能「切換下方顯示的內容」，**「切 view vs 切 value」是過度簡化**——SegmentedControl 切表單欄位 / chart 維度 / list 排序都正當。三角度判斷（任何一個明確傾向就選）：

1. **規模**：Tabs 切一整塊 container（含自己的 header / toolbar / 多 section,子頁規模);SegmentedControl 切局部變體(單一 chart 維度 / list 排序 / form 條件欄位,單 control 承載量)
2. **角色**：Tabs 是 **container 結構元件**(跨父容器寬度、頂部 underline、與 header border 對齊,section 導覽 anchor);SegmentedControl 是 **control 元件**(pill 尺寸、可塞 toolbar / Field / form row、與 Button / Input 並排)
3. **生命週期**：Tabs 切換不進表單狀態(頂多 URL hash);SegmentedControl 值常綁 form state / URL param / 持久化

**Fallback**:跟 Input / Button / Checkbox 並排不違和 → SegmentedControl;必須佔一整行作 section header → Tabs。

### 常見灰色地帶

| 情境 | 選擇 | 理由 |
|------|------|------|
| 付款方式（信用卡 / 銀行轉帳 / 現金）+ 下方跟著變欄位 | **SegmentedControl** | 它是 form field，值會送出，視覺上跟其他 form field 並排 |
| 行事曆 Day / Week / Month 視圖切換 | **SegmentedControl** | Toolbar 尺度，跟日期 picker 並排，選值可綁 URL |
| 電商後台「訂單 / 顧客 / 產品」 | **Tabs** | 每個 view 有自己的 toolbar、filters、table，規模完全獨立 |
| Dashboard「本週 / 本月 / 本季」切換 KPI | **SegmentedControl** | 切的是 chart 的時間維度，不是結構 |
| Dialog 內「一般 / 進階」設定 | **Tabs** | 每個 view 是一整組表單，Tabs 是 dialog 內容的結構切分 |
| Filter bar「全部 / 進行中 / 已完成」 | **SegmentedControl** | Toolbar 尺度、值會進 URL param、跟其他 filter 並排 |

---

## 內部結構

**Root 是可收縮的 flex container(2026-09-12)**:`Tabs` Root 帶
`flex min-h-0 data-[orientation=horizontal]:flex-col data-[orientation=vertical]:flex-row`。
原本是裸 Radix Root(`display: block` + `min-height: auto`),在**高度受限的 flex column 容器**裡會斷鏈:
Dialog / Sheet 的契約是 header/footer `shrink-0` + Body `flex-1 min-h-0` → 空間不夠時 body 內捲
(`dialog.spec.md`「內容溢出走 body 捲動」)。只要中間夾一層不能收縮的 wrapper,那層就把整包內容
原樣頂出容器 —— 2026-09-12 user 截圖的「dialog body 內容超出容器」正是這個(204px 的 dialog 裡 Tabs Root 撐到 271px)。
Root 自己成為可收縮的 flex column 之後,這條鏈在任何容器裡都自然接上,consumer 不需要記得加 class。
**不受限的容器裡幾何完全不變**:`flex: 0 1 auto` 的 basis 仍是內容高度,已逐 story 比對 23 支含 Tabs 的
`root` / `tablist` / `tabpanel` 邊界框,Δ=0。

```
TabsList ─┬─ [role=tablist] ─┬─ TabsTrigger  [startIcon?] [label] [suffix?: badge? + endIcon?]
          │                  ├─ TabsTrigger  ...
          │                  └─ TabsTrigger  ...
          ├─ [endContent?]   ← 尾端插槽(tablist 之外;見「尾端插槽」)
          └─ [⌄?]            ← overflow="menu" 放不下時(tablist 之外)
TabsContent ← 對應被選中的 trigger
```

**Trigger ↔ panel IDREF 鐵律**:composition 必須為每個 `TabsTrigger value="x"` 提供同 value 的 `<TabsContent value="x">`;該 trigger 成為 active 時,Radix 的 `aria-controls` 必解析到已掛載 panel。Inactive panel 的同時掛載生命週期由 Radix 管理,本 DS 不另要求 `forceMount`。即使某個反例 story 刻意展示「不該用 Tabs」的產品語意,也不得省略 panel 而讓 active trigger 產生懸空 IDREF。內容為空時仍渲 `TabsContent` + `<Empty>`,不以缺 DOM panel 表達空值。

**單個 Trigger 內部**：`[startIcon 16/20px] ─gap-2─ [label] ─gap-2─ [suffix span(gap-1): badge? endIcon?]`——slot 間 **gap-2**（8px）對標 **item-layout pattern** 橫向 inline 變體；suffix 內 **gap-1**（4px）對標 **Button** suffix wrapper（`button.tsx` 的 `<span className="inline-flex items-center gap-1">`）
- `startIcon` 描述 tab 的內容性質（人像 icon 配「成員」、齒輪 icon 配「設定」）
- `badge` 傳達該 tab 底下的計數：內容總數（「成員 12」）用 `low`（預設），會堆積的待辦（「待審 3」）升 `high`；等級照 `../Badge/badge.spec.md`「選 level 的流程」，同一組 Tabs 可以兩種並存
- `endIcon` **純視覺 indicator only**（方向 / 狀態 — ChevronDown 暗示「展開後看到子內容」、Pin / Star 狀態徽記）。是箭頭(Chevron 四向)時照 Button 的下拉箭頭縮成 10px / lg 12px、線粗同主圖示(`../Button/button.spec.md`「下拉箭頭的尺寸」,BL-043);Pin / Star 維持主圖示尺寸【AI 推導】。**不拼 click 行為** — 點到 endIcon 跟點到 tab body 同效果（切 tab）
- `inlineAction`（2026-05-21 加）拆分 click target：點到 inlineAction 走它自己的 handler 不切 tab；典型如「『更多 ▾』tab 後綴點開 overflow dropdown 不切 tab」。**DOM 結構(2026-07-18 決策1 axe 正規修)**:inlineAction **portal 到 `TabsList` 的 overlay 層(`role=tablist` 之外的 sibling div)**,以 trigger 的量測座標(viewport-relative,涵蓋 none/scroll/menu)定位在 trigger 右緣預留的 paddingRight 區。**為什麼不放 tablist 內**:`role=tablist` 只能擁有 `role=tab`(ARIA required-children);inlineAction(`button[aria-haspopup]`)DOM-在 tablist 內會觸發 axe critical,故 portal 出去。trigger 本身仍在 tablist 內(底層 primitive 的 roving focus 要求 trigger 為 List React 子代)。兩次 axe 修正的演進 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。**代價(da3 決策清單第 1 題 AI 建議時已寫明「移出去後用鍵盤 Tab 的順序會變」,記為 user 接受、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)**:鍵盤 Tab 序 = 全部 tab 之後才到 action(action 現為 overlay 內獨立 tab stop)。click 天然分流(action portal 出 trigger 子樹,不冒泡)。

  **可視 viewport 契約(2026-08-02 regression fix)**:實際 viewport = overlay 與 trigger 所有 overflow-clipping ancestors 的交集。trigger 完全不相交時不 render action；部分相交時僅在 canonical trailing action slot 完整可見才 render。**禁 clamp** action 到 viewport 內，否則會侵入 label/suffix 並破壞 canonical 8px content→action gap。consumer `style` 可合併其他 key，但不可覆寫該 padding reservation。

  **指標在 inlineAction 上時(巢狀 hover,2026-09-25)**:tab **保留**自己的 hover 字色(`foreground`),action **再亮**自己那一層;停用的 tab 仍是 `fg-disabled`。依據是 user 在 AI 出的 D3-2a 那一題(『滑鼠滑到可點卡片(如檔案卡)裡的按鈕上時,卡片本身的滑過狀態?』)選了 AI 列的選項『卡片保留、按鈕再亮一層 (Recommended)』(2026-09-25;取代 AI 先前草擬、未進 repo 的全 DS 模型「只亮最裡層」;套到 Tabs 是 AI 依此推導)。action 被 portal 到 tablist 外,CSS 對應不到是哪個 trigger,所以由 action 外層 span 的**原生** `mouseenter` / `mouseleave`(依 DOM 樹判定,與 `:hover` 同進同出、不分指標種類 —— 觸控點一下也標,點到別處才撤,同 `hover:` 在所有裝置生效,BL-006 2026-12-04;之前用 pointerenter / pointerleave 並略過觸控)在 trigger 上標 `data-action-hover`,trigger 的 `data-[action-hover]:text-foreground` 讀它。

  **action 外層只有 action 本身接指標(2026-09-26,待辦總帳 N53②)**:portal 出去的外層 span 與 trigger 同高(垂直置中 action 用),但 action 只有 icon 高 —— 預設 sm(32px 高的 tab、16px 的 action)時 span 上下各多出 8px。先前那兩塊接指標:指到時分頁字變深(上一段的巢狀滑過標記),點下去卻不切分頁,正是 `../../../ds-canonical/references/hit-area-canonical.md` 要防的「看到亮起來卻點不到」。現在外層 span `pointer-events-none`、只有它的直接子元素(action)`pointer-events-auto`:上下兩塊落回底下的 trigger —— 那裡本來就是 trigger 右緣預留的 paddingRight 區(上方 `inlineAction` 條),點了切分頁、滑過由 trigger 自己的 `hover:` 變色,顏色與先前相同,只有游標與點擊結果改變。巢狀滑過不受影響:原生 `mouseenter` / `mouseleave`(上一段)依 DOM 樹送到祖先,指標進出 action 時外層 span 照樣收得到。

  **⚠️ ARIA required-children 鐵律(泛化,防同類 regression)**:任何 composite widget 容器(`role=tablist` / `listbox` / `menu` / `radiogroup` / `tree`)只能擁有其 required child role;要在容器「格子」旁塞獨立互動 element(action / dropdown trigger)時,**必 portal 出容器 DOM 子樹 + 量測定位**(aria-owns 不可行:axe required-children 計 DOM-owned 子代,不因 aria-owns 排除)。對齊 WAI-ARIA 規範各 composite role 的「Allowed Accessibility Child Roles」(舊版稱 Required Owned Elements;例:`tablist` 只允許 `tab`)([來源](https://github.com/w3c/aria/blob/f894ef467d1b68b5879fd7b92d362e233843e7c8/index.html#L1177-L1182)、[來源](https://github.com/w3c/aria/blob/f894ef467d1b68b5879fd7b92d362e233843e7c8/index.html#L10496-L10497))。

### 對標對象與故意的偏離

Tabs trigger = **item-layout 橫向變體 + Button 高度系統**。對標 item-layout 的:slot gap-2 / startIcon-label-suffix 三格固定 / suffix 可組合容器。對標 Button 的:固定高度 token(`--tab-height-*`)/ icon size 查表 / suffix wrapper gap-1。

三處刻意偏離 item-layout:
- **固定高度** `h-[var(--tab-height-N) N∈{sm,md,lg}]` + `items-center`(非 `h-[1lh]`)— Tabs 是 Button 樣的固定容器,非內容撐高 row
- **無 `<ItemIcon>` / `<ItemLabel>` helper**,直接吃 `LucideIcon` prop + 裸 `<span>` label — slot 固定三格,無複雜 prefix mixing
- **label 不包 `<span>` padding wrapper**(對比 Button 設計) — selected underline 必須 fit content,label 有橫向 padding 會讓 underline 多 8px 鬆散。2026-11-27 起 trigger 本身左右各有一個焦點框的位置(見「寬度行為」→「焦點框不壓字」),底線兩端各縮同一個寬度,仍貼字寬 —— 這一條的用意不變

**漂移歸屬**:row primitive 漂移以 `item-anatomy.spec.md` 為主;inline 高度 / icon size / suffix 結構漂移以 `button.tsx` 為主。

---

## Variant

**Tabs 目前只有一種視覺**：底線標示型（underline indicator）。

選中 trigger 底部有 2px 的 `bg-primary` 底線（2026-07-06 拍板：持續選中站 base），未選 trigger 僅文字色變化。未來若需要「填色型」或「pill 型」tabs，應先評估是否真的是 Tabs 的語意（通常是 SegmentedControl 或 Button group 的偽裝）再考慮擴充。

---

## Size

Tabs 有三種尺寸,**高度由 `--tab-height-*` token 控制**,隨 `data-density` 自動縮放。這三顆是 Tabs 自己的值,宣告住 `components/Tabs/tabs.css`(sm / md:預設 / 寬鬆密度覆寫 / 鎖回標準密度三段同檔;2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來,值不變。lg:同檔「衍生值」段一行 `var(--chrome-header-height)`,2026-11-15 起,值不變 —— 見下方「Token alignment」)。元件程式直接讀 `var(--tab-height-*)`;沒有 Tailwind 轉接名(`h-tab-*` 2026-11-15 刪除:分頁高產品不讀,轉接名卻會隨對外彙總檔發給產品 —— 刪掉是收回不該開的口;規則住 `tokens/token-system.spec.md`「擺放」)。產品不讀不覆寫(分類表 `tokens/token-registry.json`;user 2026-11-10 token 第 4 題甲)。

| Size | md density | lg density | 字體 | 何時用 | 世界級對照 |
|------|-----------|-----------|------|--------|-----------|
| `sm` ★ cva default(2026-05-17 從 md 改 sm)| 32 | 40 | `text-body` (14) | **預設 use case**:所有 header 內 tabs(overlay header / chrome header / Dialog / Sidebar / dense toolbar)| Ant Design verbatim:「**small size could be used in Modal**」(`ant.design/components/tabs`)|
| `md` | 40 | 48 | `text-body` (14) | **Future tier — 目前無 recommended use case**;新 consumer 必先諮詢 DS owner | 保留這一檔、不作新用例預設(user 2026-11-17 留言「我認為要保留，md有可能會用在主內容區內吧？」:保留是定案,主內容區是問句、未定成用途;出處見 `../../patterns/header-canonical/header-canonical.spec.md` Rule W5) |
| `lg` | 48 | 56 | `text-body-lg` (16) | **獨立 tabs 直接取代 chrome header 用**(tab 高度 = `--chrome-header-height` 像素相等,48/56)— page-level workspace 主導覽 | Ant verbatim:「**Large size tabs are usually used in page header**」(`ant.design/components/tabs`)|

**Token alignment + size 階梯 rationale SSOT**:`--tab-height-lg` (48/56) = `--chrome-header-height` (48/56) 像素相等(2026-11-15 起直接寫成 `var(--chrome-header-height)`,一個住處)+ md future tier + sm default 遷移 — **完整 cross-family canonical 詳** `patterns/header-canonical/header-canonical.spec.md` W3/W5/W6(per Rule-of-3 SSOT 集中此處,本元件 spec.md 不重複論述,只列上表 size table)。

### 為什麼 Tabs 不複用 `--field-height-*`

Tabs 是 navigation container，不是 form control。field-height 的 scale（24–36）是為 input / button 設計；套在 tabs 上高度 < 32px 時，底線距 baseline < 8px，低於本 DS navigation breathing 最小值，因此使用獨立的 `--tab-height-*` 階梯。

### 為什麼獨立於 `--table-row-*`

目前 `--tab-height-*` 的數值（32/40/48，lg density 40/48/56）**碰巧與 `--table-row-*` 相同**，但兩者**語意獨立**——tab 是 navigation container，table row 是 tabular data container，未來任何一方需要調整都不應牽動另一方。Token 獨立宣告，不 alias。

---

## Overflow 模式

Tabs 支援三種 overflow 策略，透過 `TabsList` 的 `overflow` prop 選擇：

| Mode | 行為 | 何時用 |
|---|---|---|
| `none` ★default | 不處理，triggers 溢出父容器 | Tabs 數量可控、一定塞得下 |
| `scroll` | 單行橫向滾動 + 邊緣 fade mask 指示 | 動態 tabs 但不希望中斷視覺順序 |
| `menu` | scroll + ⌄ quick-jump dropdown（列全部 tab，點選跳轉），所有 triggers 一直可見 | 工具列 tabs、需要快速跳轉到任一 tab |

### scroll 模式

外層 overflow-x scroll(scrollbar 隱藏)+ 邊緣 mask-image gradient 依滾動位置動態 fade(不可滾無 mask / 可右→右 fade / 可左→左 fade / 雙向→兩側)。`useScrollEdges()` hook 追蹤狀態。**Mask 不用 gradient overlay**:mask 淡化內容本身 alpha,自動融合任何背景(dark / card / surface);overlay 需寫死背景色會漂移。

**Scroll arrow buttons**(`atStart/atEnd === false` 時顯示 `<ChevronLeft/Right>`,點擊捲 80% 容器寬,smooth scroll):三輸入方式都要顧——鍵盤(底層 primitive 方向鍵;選中的 tab 由「選到就露出來」置中) / trackpad(兩指橫滑) / 滑鼠滾輪(需 `Shift+wheel`,不易發現,因此**必須補 arrow buttons**)。Arrow 容器 `pointer-events-none` + 內層 Button `pointer-events-auto`,不阻擋下方 trigger hit test。

**選到就露出來**(scroll / menu 兩模式同一條):點 tab(含半露的那一個)、方向鍵(自動啟用 = 選中改變)、⌄ 選單選取、容器尺寸改變 → 選中的 tab **置中**,兩端到底時夾住(對齊 B;契約、根因與 user 原話見 `horizontal-overflow.spec.md`「選到就露出來」;本段 2026-11-11 前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

### menu 模式

menu = **scroll 模式 + 額外的 ⌄ quick-jump navigator**(show-all navigator pattern)。全部 TabsTrigger 一直可見、留在底層 `overflow-x-auto` 捲動容器內(**不套 `invisible`、不隱藏溢出**)。右側 `OverflowMenuTriggerButton`(`ChevronDown` ⌄ icon)在有溢出空間時(`canScroll`)出現,點開 DropdownMenu **列出全部 tab**(非只溢出者);當前選中的 tab 用 DropdownMenuItem 的 `selected` 標記(`bg-neutral-selected`,跟 SelectMenu 單選同一套視覺)。點 menu item 經 Tabs context `onValueChange` 觸發切換(底層 primitive 自然更新 `data-state`);選中一改,「選到就露出來」把該 tab 捲到視圖中央(與直接點、方向鍵同一條,不是選單專屬)。底層仍是真實捲動容器(非 `overflow-hidden`)的理由:置中靠捲動容器的 `scrollLeft`,trackpad 兩指橫滑也需要真實 scroll 容器;捲軸用 CSS 隱藏。

**a11y**:全部 trigger 一直在 DOM 且可見(保留 roving tabindex);鍵盤使用者可用方向鍵導覽全部 tab,或 Tab 到 ⌄ 用 dropdown 快速跳轉,兩路徑並存。

### ⌄ 面板內容(`renderOverflowMenu`,2026-11-29)

⌄ 打開的東西預設是上面那份分頁清單(DS 畫)。產品要換成自己的面板(例:可排序的檢視清單 + 底部「新增檢視」)時傳 `renderOverflowMenu`:點 ⌄ 改開一個 Popover(`PopoverContent width="hug"`、`align="end"`,寬度由面板內容決定,同 DataTable 工具面板的殼;殼的選法、`select` 不自動關面板、面板讀屏名稱 = ⌄ 的讀屏名稱,這幾點是【AI 推導】),內容 = 這個函式的回傳。函式拿到 `{ items, value, select, close }`:`items` 是全部分頁(value / 名稱 / 停用,順序同畫面)、`select(value)` 與直接點分頁同一條(選中一改,「選到就露出來」置中;不關面板)、`close()` 關面板、焦點回 ⌄。面板的讀屏名稱 = ⌄ 的讀屏名稱。不用 DropdownMenu 裝產品內容:選單(`role=menu`)裡只能放選單項,產品面板常有拖曳把手、建立列這類不是選單項的東西。依據:user 2026-11-29 核准「「1 可以、2 乙」」(1 含「⌄ 面板內容可由產品換」);需求出處是下游產品的檢視面板設計(2026-11-28 回報:面板列出全部檢視、可拖曳排序、底部「新增檢視」)。2026-11-29 這一版只開接口;0.1.0-beta.160 起 DS 有可排序清單元件 `SortableList`(`../SortableList/sortable-list.spec.md`,待辦 BL-078):展示「專案檢視分頁」的面板用它組(照 DataTable「欄位顯示」面板的形狀:標題列 + `SortableList`(只有它捲動;列可點、目前的檢視標選中)+ 固定在底部的「新增檢視」),與兩個表格面板同一個元件;不傳 `renderOverflowMenu` 時 ⌄ 的行為與樣式不變。

### 讀屏名稱(`labels`,2026-11-29)

⌄ 與左右箭頭的讀屏名稱可換:`TabsList labels` → I18nProvider `tabs.scrollLeft` / `tabs.scrollRight` → 預設「向左捲動」/「向右捲動」;⌄ 的 `overflowMenu(count)` 帶數字,是函式,同一條路(I18nProvider `tabs.overflowMenu`,2026-12-01 起收函式;預設「頁籤選單(共 N 個)」)。取值順序同 `../../lib/i18n/README.md`「Fallback chain」;ChipGroup 同一份形狀(`../Chip/chip.spec.md`)。閘:`scripts/tools/i18n-labels-override-invariant.mjs`(TB 段)。

### 跨元件共用

`useScrollEdges`(及 `OverflowScrollArrow` / `OverflowMenuTriggerButton` / `useRevealSelected`)在 `patterns/horizontal-overflow/horizontal-overflow.tsx`(re-export 自 `hooks/use-overflow-items.ts`),`ChipGroup` 的 `layout="scroll" | "menu"` 消費同一組 primitive,確保 Tabs / Chip overflow 行為一致。注意 Tabs / Chip 的 menu 模式都是 show-all navigator(用 `useScrollEdges` 偵測捲動邊界),**不用** `useOverflowIndices`(那是「動態算溢出 index」用,menu 永遠顯示全部所以不需要)。

---

## 尾端插槽(`endContent`,2026-11-29)

**定位**:分頁列尾端、緊接最後一個分頁的位置,給**跟這組分頁本身有關**的動作 —— 典型是「+」新增一個分頁(專案的自建檢視)。內容由產品給,DS 管位置、幾何與溢出狀態;跟分頁無關的動作放 header 的 actions,不放這裡。none / scroll / menu 三種模式都能用。

**幾何 = ⌄**:user 2026-11-29 原話「我的想像是 add 其實是一個緊接在 最後一個 tab item後的動作，這個add與最後一個tabs的距離和尺寸和至少的右邊距，其實都跟下拉箭頭一樣，基本上可以想像就像是下拉箭頭在 tabs還沒溢出前就出現的那個位置」,核准「「1 可以、2 乙」」。⌄ 與尾端插槽用同一個外框常數(`tabs-trailing.tsx` `TABS_TRAILING_CONTROL_CLASS`),所以下表每一列兩者相同:

| 項目 | 值 |
|---|---|
| 位置 | 捲動區(none 模式 = tablist)之後;放得下時緊接最後一個分頁。放不下時:scroll / menu 模式留在右端、分頁在它左邊捲;none 模式不處理溢出,插槽跟著分頁一起超出外框(要留在右端請用 scroll / menu) |
| 與捲動區的距離 | 與最後一個分頁的字相距 `--layout-space-loose`(md 16 / lg 24,同分頁之間的字距)。menu 模式那一份 loose 放在捲動內容尾端、捲動區撐到鈕的左緣(下方「header 注入的內距加在哪一層」後一段,2026-12-17 BL-632);scroll / none 模式鈕離捲動區(none = tablist)一份 loose。在 ChromeHeader / SurfaceHeader `tabsSlot` 裡同樣是這個值:header 的內距加在分頁列外層、不夾在中間(`header-canonical.spec.md` W2;2026-11-29 前加在 TabsList 內,夾在中間成兩份),⌄ 也一樣 |
| 尺寸 | 建議 `Button variant="text" size="sm" iconOnly`(⌄ 那一顆;內容是產品的,DS 不強制) |
| 最少右留白 | 右邊不另加留白;scroll / menu 放不下、留在右端時右緣 = 分頁列的內容邊(同 ⌄):獨立使用 = 父容器的內距邊;在 header `tabsSlot` 裡 = header 邊往內 `--layout-space-loose`(md 16 / lg 24),不貼 header 邊 |
| 垂直 | 讓出最底那 1px 分隔線列,與分頁文字同一條中線(同 ⌄) |
| 分隔線 | 延伸到它底下、右端達邊緣(「TabsList 容器寬度」);有尾端插槽時三種模式的灰線都由 `TabsOverflowBaseline` 畫,TabsList border 只留透明列給選中底線 |

**溢出狀態**:`endContent` 寫成函式時拿到 `{ overflowing }` —— scroll / menu = 捲動區可捲(左右箭頭 / ⌄ 出現的同一個條件),none = 分頁列(含插槽)超出 TabsList 的寬。放不下時要不要收起由產品決定,**DS 不寫死互斥**;DS 範例照下游產品的設計(放得下「+」、放不下只剩 ⌄,⌄ 面板底部另有新增入口)。兩顆同時出現時順序 **[尾端插槽][⌄]**(user 同一則:「add 其實就是跟下拉箭頭類似樣式的操作然後按照規則擺在下拉箭頭左側」)。回傳 null 就整個不畫(外框的左邊留白不會單獨留著)。

**收放不跳動**【AI 推導】:收起時換上的 ⌄ 與它同寬,捲動區可用寬不變,不會在放得下 / 放不下之間來回;內容比 ⌄ 寬的插槽收放會在臨界寬度來回跳,所以建議同一個樣式。none 模式沒有 ⌄ 接手,收放必然來回跳 —— 要收放請用 menu 模式。

**DOM 與鍵盤**:在 `role=tablist` 之外(上方「ARIA required-children 鐵律」);Tab 順序 = 分頁(一個停留點)→ 尾端插槽 → ⌄。

**世界級對照**(新增鈕都緊接分頁、在分頁清單之外或溢出時另放;溢出時「更多」與新增鈕的先後兩家都是新增在後,本 DS 依 user 上句放在 ⌄ 左邊):
- Ant(rc-tabs):新增鈕緊接最後一個分頁;有溢出時這一顆藏起來(`visibility: hasDropdown ? 'hidden' : null`),改畫在「更多」之後([來源](https://github.com/react-component/tabs/blob/822d74dd7c706777b1dcd47eacdf1f1be555e57e/src/TabNavList/index.tsx#L646-L656)、[來源](https://github.com/react-component/tabs/blob/822d74dd7c706777b1dcd47eacdf1f1be555e57e/src/TabNavList/OperationNode.tsx#L236-L238))
- Polaris:`canCreateNewView`「Whether to show the add new view Tab.」,新增鈕畫在分頁清單 `<ul>` 之外、緊接它後面([來源](https://github.com/Shopify/polaris/blob/26a9f07e47e832d8b0b3b02b525f57c9263940b6/polaris-react/src/components/Tabs/Tabs.tsx#L46-L47)、[來源](https://github.com/Shopify/polaris/blob/26a9f07e47e832d8b0b3b02b525f57c9263940b6/polaris-react/src/components/Tabs/Tabs.tsx#L598-L602))
- Carbon:「Keep the trigger close enough to the new tab to associate the add action with the new tab item.」([來源](https://carbondesignsystem.com/components/tabs/usage/))

**閘**:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W4(展示「尾端插槽幾何(量測用)」:與 ⌄ 同距離 / 尺寸 / 右留白、灰線延伸、overflowing 與實際幾何一致、[插槽][⌄] 順序,標準與寬鬆密度)。

---

## 拖曳排序(`enableReorder` + `onReorder`,2026-12-01)

**定位**:使用者自己建的分頁(專案的自建檢視)要能直接在分頁列上拖曳排序。**選填開關、預設不開**:不傳 `enableReorder` = 不能拖,畫面與行為跟沒有這個功能時一樣(DOM 一個節點都不多)。依據:user 2026-11-29 在 DS session 對「分頁列可以直接拖曳排序,做成選填開關、預設關,產品不開就跟現在一樣」回「這題可以」(BL-061;需求出處是下游產品轉述擁有者原話「可拖拉順序應該是一會有一個開關可以由消費者決定是否開啟,預設不開」)。

**順序由產品持有**:放下且順序真的變了才呼叫 `onReorder(values)`,收到全部分頁的新順序(TabsTrigger 的 `value`);產品照它改 children 的順序才生效。⌄ 面板(預設清單或 `renderOverflowMenu`)讀的是同一份 children,所以跟著變 —— 面板裡另有拖曳排序時兩邊改同一份順序(展示「專案檢視分頁」)。開了開關就必填 `onReorder`(型別層擋;沒有內建行為的回呼不能省,meta-patterns M23(f))。

**互動**(共用規則 = `../../../ds-canonical/references/drag-canonical.md`;接線 = 小型可排序清單那一套 `lib/drag-sortable-list.ts`,水平):

| 項目 | 做法 |
|---|---|
| 拖哪裡 | 整個分頁(沒有把手;同 TreeView 整列可拖、游標照舊手形)。按下就選中(Radix 在按下時切分頁),移動 8px(`DRAG_ACTIVATION_DISTANCE_PX`)才算開始拖曳 —— 點一下照舊只切分頁 |
| 放下位置提示 | 其他分頁即時讓出位置(`horizontalListSortingStrategy`),被拖的分頁跟著指標、半透明(`dragSourceStyle`);同 DataTable 工具面板的可排序清單 |
| 鍵盤 | 焦點在分頁上按 **Ctrl+Shift+Page Up** 往左移一格、**Ctrl+Shift+Page Down** 往右移一格,每按一下立即生效(反向鍵即 undo;到頭不動),焦點與選中留在被搬的分頁。兩種 `activationMode` 同一組鍵;Enter / 空白鍵照舊是分頁的啟用鍵(APG 分頁「Space or Enter: Activates the tab if it was not activated automatically on focus.」,[tabs-pattern.html](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/tabs/tabs-pattern.html#L82)),不被拖曳吃掉 —— 所以不用 dnd-kit 的抓取模式(它的啟動鍵就是 Enter / 空白鍵),同 TreeView 改走自建鍵盤分支(`drag-canonical.md`「情境 → 鍵位」分頁列,2026-12-01 規格核對後改;修前手動啟用模式按 Enter / 空白鍵啟用不了分頁) |
| 讀屏 | 每個可拖的分頁多一段操作說明「按 Ctrl+Shift+Page Up 把分頁往左移,按 Ctrl+Shift+Page Down 往右移。」(`aria-describedby`,字經 I18nProvider `drag-announcements.tabListInstructions`;分頁的 `role="tab"` 與 roving tabindex 不動 —— dnd-kit 的 `role="button"` / `aria-roledescription` 不掛);每次移動念「已移動分頁『名稱』,第 n 項,共 m 項」,指標拖起念「已提起分頁『名稱』,拖到要放的位置後放開,按 Esc 取消」(分頁列沒有鍵盤抓取模式,不教方向鍵 / 空白鍵 / Enter;`drag-announcements.pickedUpPointer`),經過別的分頁念「移到『名稱』之前 / 之後」,永不念 `value`(`lib/drag-announcements.ts`,種類 `'tab'`、`sortable`、`keyboard: 'tab-list'`) |
| Esc | 指標拖曳中只取消拖曳(外層 Dialog / Popover 不關;`useDragAccessibility().escapeLayer`) |
| 停用的分頁 | 不能拖、沒有操作說明;其他分頁可以排到它前後 |
| 溢出(scroll / menu) | 指標拖到捲動區邊緣,捲動區自己捲(dnd-kit `DndContext` 內建 `autoScroll`:指標進到捲動容器邊緣 20% 就捲);鍵盤移動後被搬的分頁捲到看得見 |
| `inlineAction` | 跟著分頁移動(位移一變就重算位置) |

**邊緣捲動的世界級對照**(M26;一致做法 = 拖到可捲容器的邊緣附近就自動捲,越近越快;DS 不另寫,用 dnd-kit 內建):dnd-kit `const defaultThreshold = {`、`x: 0.2,`(容器寬 20%,[來源](https://github.com/clauderic/dnd-kit/blob/master/packages/core/src/utilities/scroll/getScrollDirectionAndSpeed.ts));React Aria `const AUTOSCROLL_AREA_SIZE = 20;`(邊緣 20px,[來源](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/dnd/useAutoScroll.ts));Atlassian Pragmatic drag and drop「Elements that are registered for auto scrolling will be scrolled as a user drags close to the edges of the element.」([來源](https://atlassian.design/components/pragmatic-drag-and-drop/optional-packages/auto-scroll/about))。分頁列的拖曳本身:Ant Design 的可拖曳分頁範例同樣是 dnd-kit `horizontalListSortingStrategy` + 指標移動門檻(`activationConstraint: { distance: 10 }`),但只有指標、沒有鍵盤([來源](https://github.com/ant-design/ant-design/blob/master/components/tabs/demo/custom-tab-bar-node.tsx));本 DS 依 drag-canonical.md invariant 6 補鍵盤。

**鍵盤鍵位的世界級對照**(M26,一手原文三家一致 = Ctrl+Shift+Page Up / Page Down 把目前的分頁往左 / 往右移一格):Chrome 說明頁「Move tabs right or left: Ctrl + Shift + PgUp or Ctrl + Shift + PgDn」(Windows & Linux 與 Mac 兩節同一句,[support.google.com](https://support.google.com/chrome/answer/157179));Firefox `case event.DOM_VK_PAGE_UP:` … `if (ctrlShift) { return ShortcutUtils.MOVE_TAB_BACKWARD; }`、PAGE_DOWN → `MOVE_TAB_FORWARD`([ShortcutUtils.sys.mjs](https://github.com/mozilla/gecko-dev/blob/master/toolkit/modules/ShortcutUtils.sys.mjs#L359-L374));VS Code「Move Editor Left ⌘K ⇧⌘← (Windows, Linux Ctrl+Shift+PageUp)」/「Move Editor Right … Ctrl+Shift+PageDown」([Default keyboard shortcuts](https://code.visualstudio.com/docs/reference/default-keybindings))。macOS 上 VS Code 另用 ⌘K 和弦,Chrome 與 Firefox 仍是同一組 —— 本 DS 只收 Ctrl+Shift+Page Up / Page Down【AI 推導 2026-12-01】。焦點在頁面裡的分頁上時,頁面先收到這一下、`preventDefault` 後瀏覽器自己的「移動分頁」不動【AI 推導;Firefox `_handleKeyDownEvent` 開頭「Skip this only if something has explicitly cancelled it.」,[tabbrowser.js](https://github.com/mozilla/gecko-dev/blob/master/browser/components/tabbrowser/content/tabbrowser.js#L6903-L6911)】。

**命名**(AGENTS.md「命名與語言一致性」三重 test;【AI 推導 2026-12-01】):(1) DS 既有詞彙 = DataTable 的開關 `enableColumnReorder` / `enableRowDrag` 與回呼 `onColumnReorder` / `onRowReorder`(`../DataTable/data-table.tsx`);分頁列只有一種東西可排,所以不帶名詞 → `enableReorder` / `onReorder`。(2) 外部同名:React Aria 拖放選項 `onReorder?: (e: DroppableCollectionReorderEvent) => void;`([dnd.d.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@react-types/shared/src/dnd.d.ts#L232))、Motion `Reorder.Group` 的 `onReorder: (newOrder: V[], moved: V) => void`(收到整份新順序,同本 DS;[Group.tsx](https://github.com/motiondivision/motion/blob/main/packages/framer-motion/src/components/Reorder/Group.tsx#L61));開關前綴 `enable*` 同 AG Grid `enableAdvancedFilter?: boolean;`([gridOptions.ts](https://github.com/ag-grid/ag-grid/blob/latest/packages/ag-grid-community/src/entities/gridOptions.ts#L813))。(3) 全 DS(範例以外)`enableReorder` / `onReorder` 只有這裡;Tabs 展示「專案檢視分頁」⌄ 面板範例的 `onReorder` 同義(收到整份新順序)。

**閘**:`scripts/gates/browser/tabs-reorder-invariant.mjs`(展示「分頁拖曳排序(量測用)」:指標 / 點一下 / Esc / 鍵盤移動鍵 / Enter 與空白鍵照舊啟用 / 播報 / 邊緣捲動 / 停用 / 手動啟用 / 不傳開關的對照;`--selftest` 判定表)。

---

## 寬度行為

**Trigger 寬度永遠由內容決定（hug content）**——Tabs 沒有 `width="fill"` / 等分模式。(內容兩側各加一個焦點框的位置,見下方「焦點框不壓字」;不改變「跟著內容」這件事。)

Tabs 是 **navigation anchor**，不是 compact control：
- 它在視覺階層上是 section header 等級，用「文字流」的節奏左對齊排列，trigger 間以 `--layout-space-loose` 分隔，接近閱讀動線
- 「各 segment 同寬」是本 DS SegmentedControl 的身份特徵，Tabs 沒有這層視覺契約
- 需要 compact 的等寬互斥切換器 → 用 `SegmentedControl`；需要 section-level 的視圖導覽 → 用 Tabs

**Triggers 之間 gap**：**字與字的距離**使用 `--layout-space-loose`（md density 16px / lg density 24px），與其他「pattern 層級的鬆散留白」共用同一 token。Tabs 的 gap 不是裝飾性空白，而是告訴使用者「每個 tab 是獨立的視圖入口」的視覺分隔。(2026-11-27 起 trigger 左右各有一個焦點框的位置,TabsList 的 `gap` 本身寫成 `--layout-space-loose` 減兩份焦點框位置,字與字的距離不變;見下節。)

### 滑鼠點分頁不畫焦點框(2026-12-01,BL-106)

焦點框只在鍵盤聚焦時畫(`../../../ds-canonical/references/focus-canonical.md`「鍵盤游標只由鍵盤移動;滑鼠只上色」)。產品端照依賴範圍裝到的 Radix Tabs 1.2.1 在 mousedown 自己 `focus()` 分頁(程式聚焦),Chromium 判 `:focus-visible` → 滑鼠點一下就畫框(workspace 2026-11-30 回報)。分頁掛 `lib/pointer-focus-guard.ts` 的 `pointerFocusGuard`,焦點框寫 `focus-visible:not-data-pointer-focus:focus-ring-inset`:按著指標時落下的焦點不畫;鍵盤 Tab / 方向鍵照畫。閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs`(模擬 1.2.1 的按下行為)。

### 焦點框不壓字(2026-11-27)

**問題**:tab 的焦點框往內畫(`focus-ring-inset`:2px 線、往內退 2px;理由見「狀態」表 focus-visible 列),而 trigger 原本左右零內距 —— 鍵盤聚焦時框壓在字上。焦點框規則只量框**外面**有沒有空間(`../../../ds-canonical/references/focus-canonical.md`「問題二」),沒有量框**裡面**離字多遠;2026-09-09 由往外改往內時沒有一起補內距。

**尺寸**(全部由一個值推出 —— 焦點框的位置 = 框寬 2px + `--stack-gap` 2px = 4px;`tabs.tsx` `TABS_FOCUS_ROOM_PX`):

| 項目 | 值 | 結果 |
|---|---|---|
| trigger 左右內距 | 各 4px | 框內緣離字 / 圖示 / 徽章 **2px** |
| TabsList `gap` | `--layout-space-loose` − 2 × 4px(md 8 / lg 16) | 字與字仍相距 `--layout-space-loose` |
| 第一個 / 最後一個 trigger | 各往外借 4px(負外距) | 第一個字仍對齊下方內容左緣(「TabsList 容器寬度」段) |
| 選中底線 | 兩端各縮 4px | 仍貼字寬(「對標對象與故意的偏離」第三點) |
| 溢出模式(scroll / menu)的捲動容器 | 左右各外推 4px、內距推回(menu 模式左邊另見下方「溢出模式的捲動區撐到邊」);scroll 模式遮罩與「選到就露出來」的預留寬 = 箭頭實際寬(跟著密度)+ 4 | 第一個 trigger 借出去的 4px 不被捲動容器切掉;箭頭位置不變,淡出從箭頭內緣開始 |
| `inlineAction` | action 右緣 = trigger 右緣 − 4px(預留寬 = action + 8px + 4px) | 字到 action 仍是 8px,框不壓 action |

**借出去的 4px 在元件盒子外**:第一個 trigger 往左借的 4px 落在 TabsList 左邊(往左的溢出不會產生捲動);溢出模式的捲動容器左右都外推 4px —— 放進**右側沒有內距的捲動容器**時,右邊這 4px 會讓那個容器多 4px 可捲寬度。DS 內放 Tabs 的容器(ChromeHeader `tabsSlot`、Dialog / Sheet / Popover 的 body)都有內距或裁切,不受影響;產品自己的捲動容器請留內距。借出 / 外推的 4px 仍接指標:每個 trigger 的滑過 / 點擊範圍左右各比字多 4px(第一個 trigger 伸到 TabsList 左邊 4px)。在 TabsList 外單獨套用公開出口 `tabsTriggerVariants` 時沒有這個值(CSS 讀它一律帶後備值 0),畫面與補之前相同、選中底線照常,但框也照舊壓字。【AI 推導,2026-11-27】

**結果**:平常畫面(未聚焦)字、徽章、底線、action 的位置與長度跟補之前**一個像素都不變**;只有鍵盤聚焦時框往外退 2px、離字 2px。焦點框本身(粗細、顏色、往內 2px、圓角)一個字不改,改的是 Tabs 自己的尺寸 —— 框放不下時由元件改自己的尺寸、不另外發明框的畫法【AI 讀法,出自 E13 研究卡(交接資料夾 `notes/decisions/round7-followup.json` e13 answer 第三段),不是 focus-canonical.md 原文】;最接近的原文是 `focus-canonical.md`「那是設計問題不是幾何問題,單獨處理」(「不需要為它開分支的兩件事」,講元素太小畫不了內描邊)。

**為什麼框內緣要離字至少 2px**:WCAG 2.4.7 / 2.4.11 / 2.4.13 都沒有「框不能壓到元件自己的字」這一條,依據是 DS 自己的判準 —— user 2026-09-23 在日期格焦點框 C / D 兩案之間選 D 的理由:「我會想要選D,因為 c的白線幾乎要切到文字了，你覺得呢？」(`focus-canonical.md`「這條規則的來源總帳(M36)」逐字);D 案每邊淨空 2px(`focus-canonical.md`「填色元素上的內描邊」)。2px 這個縫與全域往外框的縫同一個 token `--stack-gap`(`tokens/uiSize/uiSize.css`)。同一種做法(內距 + 底線貼字寬 + 整排借回)Atlassian 也這樣做:分頁左右 8px 內距、選中底線兩端各縮 8px、整排往左借 8px,原文「._rmpau2gc [role=tab]{padding-inline-start:var(--ds-space-100,8px)」「._1jjcu2gc [role=tab][aria-selected=true]:after{inset-inline-start:var(--ds-space-100,8px)」「._ahbqx0bf{margin-inline-start:var(--ds-space-negative-100,-8px)」([來源](https://cdn.jsdelivr.net/npm/@atlaskit/tabs@21.3.1/dist/esm/components/tab-list.compiled.css))。本 DS 取 4px 而不是 8px:只補到框不壓字所需的最小寬度(框 2 + 縫 2)—— 往外借的寬度、溢出模式捲動容器外推的範圍、滑過 / 點擊範圍多出的寬度都跟著最小(取 8px 時這三樣都是兩倍,零位移照樣做得到)。【AI 推導】

**來源**:user 2026-11-26 在畫面確認卡 E13 選了「A:零位移補內距(推薦)」(結構化選擇,沒有附意見);4px 的拆法、借位、溢出模式的外推與 `inlineAction` 退位是 AI 推導(依上段兩個 DS 先例與 Combobox 單行標籤列「負外距撐大、等量內距推回」的既有做法 `combobox.tsx` `tagRowFocusRoomClass`)。**閘**:`scripts/gates/browser/focus-indicator-invariants.mjs` F7(框內緣到字 ≥ `--stack-gap`、溢出捲動模式第一個 tab 的框不被切、平常畫面字 / 底線 / action 位置不變;對照組 `--selftest-focus-room` 拿掉內距必紅)。

**TabsList 容器寬度(2026-06-12 commit `4812e57d` 記為 user 拍板、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導;解當時規格寫跨滿、程式是 `w-fit` 的不一致)**:**跨滿父容器**(none 模式 `w-full`;scroll/menu 模式 inner list `min-w-full` 保留溢出成長)——底線連成整條、右端達內容區邊緣,與「跨父容器寬度、與 header border 對齊」的角色定義一致(對齊 Ant nav `left:0;right:0` 底線 / Primer UnderlineNav;shadcn 預設是 pill 式,另有 `line` 變體但 TabsList 仍是 `w-fit` 不跨滿,不適用)。Trigger 本身仍 hug content(上段不變)。**左右邊距 ownership**:TabsList **不自加水平 padding**——邊距由容器的 `--layout-space-loose` gutter 提供(standalone = 父容器 padding;經 header tabsSlot = header 注入,W2 lockstep),故 tab 左緣永遠對齊兄弟內容左緣([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L417-L431)、[來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L14)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/tabs.tsx#L28-L33))。

**header 注入的內距加在哪一層**(2026-11-29;【AI 推導】user 的原話是問句(見 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段 Header Canonical W2 v1–v5 歷史錨的 v5 列),做法 = 讓 header 裡的分頁列與獨立使用同一套幾何):Tabs 在要吃內距的那一層標 `data-tabs-inset`(`tabs.tsx` `TABS_INSET_ATTR`)—— none 模式(沒有尾端插槽)是 TabsList 本身(灰線是它的 border、要跨滿);scroll / menu 模式與有尾端插槽時是**分頁列最外層**,內距落在捲動區、⌄、尾端插槽、左右箭頭**外面**,灰線(`TabsOverflowBaseline`,貼 padding box)照樣跨滿到 header 邊。結果與獨立使用同一套幾何:⌄ / 尾端插槽 / 右箭頭右緣離 header 邊一份 loose、捲動區撐到邊(下一段)、最後一個字到 ⌄ = 一份 loose(修前一律注入在 TabsList 的樣子 = 同一段 W2 歷史錨的 v4 列;本處原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出(標準與寬鬆密度;對照組把內距搬回 TabsList 必紅)。

**溢出模式的捲動區撐到邊、兩端內距放進捲動內容**(2026-12-17 BL-632;通用規則 `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」):menu 模式的捲動區左邊撐到容器邊(在 header 裡 = header 邊;同一層另拿到 `--tab-inset`,捲動容器用負外距推回去、等量內距放進捲動內容,`tabs.tsx` `TABS_MENU_SCROLLER_ROOM_CLASS`)、右邊撐到 ⌄ / 尾端插槽的左緣(最後一個字到鈕那一份 loose 放在 tablist 尾端,`TABS_LIST_END_BEFORE_TRAILING`;鈕的外框左邊只留焦點框位置,`tabs-trailing.tsx` `TABS_TRAILING_AFTER_SCROLLER_CLASS`)。字的位置不變:捲回開頭第一個字離 header 邊一份 loose、捲到底最後一個字到 ⌄ 一份 loose;變的是被切的那一端 —— 分頁一路到 header 邊 / ⌄ 才被切,不再停在離邊一段距離處(修前 md 左右各 12、lg 各 20 —— 捲動容器外推的焦點框位置 4 扣掉),所以放不下、停在開頭時,右端的淡出也從離 ⌄ 12px(md)處移到 ⌄ 左緣。遮罩兩端的全透明段只留捲動容器推到容器外的那一段:起始端 = 焦點框位置 − `--tab-inset`(不小於 0;單獨使用 4px、header 裡 0)、尾端 0(`tabs.tsx` `TABS_MENU_MASK_RESERVE_START`;「選到就露出來」傳同一個值)—— 2026-12-17 同族修正前兩端都照焦點框位置留 4px,分頁在 header 邊內 / ⌄ 左邊 4px 處就已全透明(閘 `scripts/gates/browser/board-scroll-edge-invariant.mjs` E 段)。scroll 模式不推:左右箭頭蓋在捲動區兩端,箭頭就是邊界、捲動內容在箭頭底下淡出(同下列 MUI / Carbon 捲動區停在箭頭邊)。不貼邊的放法(分頁列單獨放在有內距的容器裡;TabsList 不自加水平內距、灰線停在容器內距那一條,見上方「TabsList 容器寬度」)邊界是灰線兩端,不是容器框線:捲動區撐到灰線端點、字在灰線端點淡出,容器內距在灰線外面不算放錯層(2026-12-18 BL-651,user 選維持原狀,原話在 `governance/backlog/items.json` BL-651 的 evidence)。⌄ / 尾端插槽 / 箭頭照 header 內容列離邊一份 loose,不動。世界級對照(2026-12-17 讀主分支原始碼):有兩端內距的實作一律放在捲動區**裡面** —— Material 3 Compose `ScrollableTabRow` 的 edgePadding 是 "padding between the starting and ending edge of the scrollable tab row"(https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/TabRow.kt#L241-L243 ;`horizontalScroll` 掛在含內距的 Layout 上,L575-L595)、Flutter `TabBar` 的 padding "allowing the padding to scroll with the tab bar, rather than enclosing it"(https://github.com/flutter/flutter/blob/master/packages/flutter/lib/src/material/tabs.dart#L1127-L1132)、Android `TabLayout` 本身是 HorizontalScrollView、內距設在被捲的分頁條上 "If we're scrollable, or fixed at start, inset using padding"(https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/tabs/TabLayout.java#L2085-L2090);沒有兩端內距的實作捲動區直接到邊、有箭頭時停在箭頭邊 —— MUI Scroller `overflowX: 'auto'` 無 padding、箭頭是兄弟元素(https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tabs/Tabs.js#L117-L147)、Carbon `.cds--tab--list` `overflow-x: auto` 無 padding(https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/tabs/_tabs.scss#L70-L81)、Ant Design「更多」選單在捲動區外面、捲動區停在它邊上(https://github.com/ant-design/ant-design/blob/master/components/tabs/style/index.ts#L970-L1000);沒有一家把內距放在捲動區外。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出「撐到頁首邊 / 撐到 ⌄」與 W4 menu 格(對照組 G 捲動區退回修前必紅)。

**溢出模式(scroll / menu)的灰線畫在遮罩外(2026-11-17)**:溢出時 TabsList 在帶淡出遮罩(mask-image)的捲動容器裡,遮罩淡化的是整個內容 —— 灰線若是 TabsList 的 border,會跟著內容一起淡掉(scroll 模式右箭頭底下沒有線;menu 模式捲動區右端淡掉後才接上 ⌄ 的線,中間斷一格),「連成整條、右端達內容區邊緣」就不成立。所以溢出模式的灰線由捲動容器**外**那一層畫一條(橫跨淡出區、箭頭與 ⌄ 底下,一處 owner,`tabs.tsx` `TabsOverflowBaseline`);TabsList 的 border 只留 1px 透明列給選中底線疊合(見下節),不同時畫灰色 —— `--divider` 是半透明(9% 黑),兩條疊起來沒淡出的地方會變深。none 模式沒有遮罩,灰線仍是 TabsList 的 border。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W1-連續(沿 header 全寬逐點量分隔線那一列的像素,不能是背景色)。

**TabsContent 與 TabsList 間距(2026-06-12 同一 commit 記為 user 拍板、查無原話 —— 2026-12-06 knowledge-prune 改標 AI 推導)**:`--layout-space-tight`(md 12px,density 連動),**內建於 TabsContent**(`mt-[var(--layout-space-tight)]`,className 可覆寫;full-height 佈局用 `mt-0`)。依 `layoutSpace.spec`「親疏 3 級」第一級(同 bundle,元件 spec own)+ 規則 3「直接功能依賴 = tight」精神;**不**取 Ant 的固定 16px(M23 自家 token 優先)。內容本身的排版歸 item-anatomy / 各內容元件管,本條只管 list↔content gap([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L1133))。**DS 自己擺空狀態的兩處,面板裡只有一個沒傳 `placement` 的 Empty 時不給上外距**(2026-12-12,BL-392;`tabs.tsx` TabsContent 的兩個 `…:has-[>[data-empty]:not([data-empty-placement]):only-child]:mt-0`):AppShell 主內容區直接放的分頁面板、右側面板主體裡的分頁面板(兩處 Empty 都靠上、上下各 2 × bottom);分頁列 → 空狀態那一段只由 Empty 給(`../Empty/empty.spec.md`「垂直定位」),同 `layoutSpace.spec`規則 4「同一段距離只由一層給」【AI 推導】。其他地方(自己寫的卡片裡等,DS 判不出有沒有框)與有傳 `placement` 的照舊給上外距。

> ⚠️ **此預設只在 TabsContent 緊接 tab bar 當直接 sibling 時成立**(standalone 頁面 tabs、ChromeHeader-as-sibling)。當 `tabsSlot` composition 把 tab bar 抬進 chrome header、TabsContent 留在 `DialogBody`/`SheetBody`/`SurfaceBody`(chrome scroll body,已自帶 `pt-/py-[var(--layout-space-tight)]`)內時,body 已擁有 header→content gap,TabsContent 的預設 `mt-tight` 會**雙重疊加**(md 24 / lg 32)。此時 TabsContent **必 `className="mt-0"`** 把 ownership 轉移給 body — 詳見下方「出現在 Dialog」段。一軸單一 spacing owner,per `item-anatomy.spec.md`「垂直 padding 歸屬」段。Hook `check_tabs_content_chrome_body_double_gap.sh` 機械強制。

---

## Underline 與 TabsList border 的視覺關係

TabsList 底部有 1px gray border（`border-divider`，neutral-4），selected trigger 有 2px primary 底線。**這兩條線視覺上必須是同一條**——selected 底線從 TabsList 的 gray border 位置「長出來」，不得出現雙線。

**原則**：selected 底線必須覆蓋並延伸 TabsList 的 gray border，避免疊線。實作手法（pseudo-element 定位）見 `.tsx`。

**溢出模式同一條原則、灰線換人畫**(2026-11-17):scroll / menu 模式的灰線由捲動容器外那一條畫(理由見「TabsList 容器寬度」段),TabsList 的 border 只剩 1px 透明列 —— 選中底線照樣疊在這一列上、從灰線的位置長出來,而且繪製順序在灰線之後,2px 主色不會被灰線蓋掉下半。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W1-選中底線(選中 tab 正中,分隔線那一列與上一列必須同色)。

**色 token = `--divider`(neutral-4)而非 `--border`(neutral-5)**(2026-05-18 改 per user verbatim「我認為應該把 tabs 的下底線統一改成是 divider 色吧?」+「做」approval):跟 Dialog / Sheet / Popover / Sidebar header `border-b border-divider` 同色——chrome separator 一致,tabs 進 header(tabsSlot)時 underline = chrome separator,色不同會視覺斷裂;selected trigger 2px primary indicator overlay 1px divider 對比仍清楚;對齊 `color.spec.md`「T-junction connectivity 原則」(tabs underline 跟 header separator T 字交接)。在 Dialog / Sidebar header 內特別重要——header 的 `border-b` 和 Tabs 的 `border-b` 必須感知為同一條水平線。

---

## 出現在 Dialog / Sidebar / 任何 header

Tabs 常與容器 header 的底邊 border 合併——**視覺上只有一條線**,不是 header border + tabs border 疊兩條。

**做法**:Tabs 的 `TabsList` 底部 border 與 header 的 `border-b` 實際上是**同一條線**(設計上重疊、實作上不重複渲染)。**Header 退讓**(移除自己 `border-b`),**Tabs 接管**(自身 `border-b border-divider` per `TABS_LIST_BASE`,2026-05-18 fd843c25 統一 chrome separator 色)。三種 overflow mode 的 TabsList 一律跨滿父容器(none 模式 `w-full`;scroll / menu 模式 inner list `min-w-full` 保留溢出成長,見「寬度行為」段;`TABS_LIST_BASE` + `overflow-y-hidden` 阻 y auto-promote,2026-05-19 c359c711 border owner 升 list 內部;2026-11-17 起溢出模式的灰色由捲動容器外那一條畫、TabsList border 只留透明列,見「TabsList 容器寬度」段 —— 「Tabs 接管、header 退讓」不變,只是 Tabs 內部換一個元素畫);chrome header 內的 W2 px-loose inset 由 `ChromeHeader` tabsSlot wrapper 以 `[&_[data-tabs-inset]]:px-[var(--layout-space-loose)]` 注入(attribute contract:Tabs 在要吃內距的那一層自標 `data-tabs-inset` —— none 模式是 TabsList、溢出模式與有尾端插槽時是捲動區外的分頁列,見「TabsList 容器寬度」段;2026-11-29 v5,v4 起注入在 `data-slot="tabs-list"`;全寬 paint 由 TabsList 自帶 w-full / min-w-full 與 `TabsOverflowBaseline`,wrapper 不注入寬度,見 `header-canonical.spec.md` W2)。

**世界級對照**:GitHub Primer、Ant Tabs 與 Mantine Tabs 都讓 tabs family 擁有自身 separator；Material UI 的替代模式由 parent 擁有 separator。此 DS 採前者，因為 separator 與 active indicator 是同一個 TabsList 狀態邊界；`ChromeHeader` 因此在含 Tabs 時讓出該邊界，避免雙 owner。外部對照只作輔證，內部 authority 見 `header-canonical.spec.md` W1([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L417-L431)、[來源](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components/Tabs/Tabs.module.css#L161-L171)、[來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/tabs/demos/basic/BasicTabs.tsx#L46)、[來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L14))。

**Auto-suppress 機制**:header primitive 的 `tabsSlot` prop —— 給了就自動移除 header 自身 `border-b`,改由 TabsList 畫線,免 consumer 手動忘記(分隔線只能有一個 owner,見上段);Tabs 不得寫進 header 的 children(原 `withTabs` 布林 2026-11-16 移除)。完整 cross-header canonical 詳 `patterns/header-canonical/header-canonical.spec.md` W1。

Size 建議:overlay / chrome header 內用 `sm`(32/40)— 對應 close X 也是 sm,視覺一致;**獨立取代 chrome header** 的 page-level workspace tabs 用 `lg`(48/56,= chrome-header-height)。

**間距 ownership**:tabsSlot 模式下 `TabsContent` 放 `DialogBody`/`SheetBody`/`SurfaceBody`(自帶 `pt-/py-tight`)內時**必 `className="mt-0"`** — body 已擁有 header→content gap,TabsContent 預設 `mt-tight` 會雙重(md 24 / lg 32,2026-07-01 user 抓)。詳「TabsContent 與 TabsList 間距」段;hook `check_tabs_content_chrome_body_double_gap.sh` 強制。

---

## 狀態

DS 詞彙 **selected**（持續選中）；Radix DOM attr 為 `data-state="active"`（primitive 命名，不改寫）。

| State | 視覺 |
|---|---|
| selected | `text-foreground` + `font-medium` + 底部 2px `bg-primary` 底線（semantic.css 選中規則；2026-07-06 原記拍板持續選中站 base(查無原話 —— 2026-12-19 改標 AI 推導,BL-269)，Ant inkBarColor = colorPrimary 同款）([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L1132)) |
| 未選 | `text-fg-secondary` + `font-medium`（與 selected 同 weight，差異僅文字色 + 有無底線，非 weight）、無底線；hover 時文字色轉 `text-foreground`,**瞬間**切換、不過渡(`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色,待辦總帳 L9)。選中切換時的底線換色(`after:transition-colors`)是「選中移動」,不是滑過,保留過渡 |
| disabled | `text-fg-disabled`；無 hover 色變化、無底線；`cursor-not-allowed`；不接受鍵盤 focus |
| focus-visible | 內描邊 `focus-visible:focus-ring-inset`(tab 高 = 分頁列高,上下淨空 0 → 往內;`focus-canonical.md`「問題二」);框內緣離字 2px(trigger 左右各一個焦點框的位置,見「寬度行為」→「焦點框不壓字」,2026-11-27);鍵盤導覽(左右箭頭)由 Radix 原生處理 |

---

## Badge 與 loading 的邊界

- **Badge 在 tab 上**傳達「這個 view 底下有多少」（內容總數或待處理，等級見上方 `badge` 那一條），未選中時仍應顯示（否則使用者不知道該切過去）
- Tab **沒有 loading 狀態**——載入的是 content 區，不是 tab 本身
- Disabled tab **不應**同時有 badge（語意矛盾：「有待處理但你不能看」）

### 補充邊界案例

- **Empty(no tabs)**:0 個分頁不畫 —— consumer 條件性不渲 `<Tabs>`,不渲空 TabsList;只剩一個分頁的規則見「禁止事項」第一條(固定分頁組至少兩個;有尾端新增入口的至少一個,2026-11-29)。
- **Empty content panel**:tab 切到沒內容的 view 時,content panel 應渲 `<Empty>` 引導 user(對齊 empty 元件的 page-empty pattern)— 由 consumer 決定,Tabs primitive 不獨立處理。
- **Disabled tab 鍵盤行為**:Radix Tabs 自動 skip disabled tab(`←/→` 不停留),focus 跳到下一個可用 tab。
- **極長 label**:trigger `whitespace-nowrap` 不換行、不 truncate(hug content);整列放不下屬 TabsList 溢出問題,走「Overflow 模式」(scroll / menu),非單 trigger 截斷。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。scroll edge / arrow 的 LTR 實作細節不另立 owner。
- **Dark mode / density**:走 chrome-header / Field 對應 token 自動 adapt;`size` × `variant` matrix 已在 anatomy 完整呈現,density 由 size prop 表達不獨立 own 維度。

---

## 禁止事項

- ❌ **固定分頁組至少兩個;有尾端新增入口的分頁組至少一個;0 個不畫**(2026-11-29 改寫)——固定的分頁組只剩一個 tab 沒有切換語意,應直接顯示內容;分頁是使用者自己建的、尾端有「+」(`endContent`)時可以只剩一個:「+」還在,看得出這裡能再建(下游產品「至少要有一個檢視,剩最後一個時不能刪」)。依據:user 2026-11-29 核准「「1 可以、2 乙」」(1 含「有尾端插槽時可只剩一個分頁」);Carbon 原文「There are always at least two tabs in non-dismissible tab groups and at least one in dismissible tab groups.」([來源](https://carbondesignsystem.com/components/tabs/usage/))
- ❌ 不得用 Tabs 做表單單選（選 view ≠ 選 value）——改用 SegmentedControl
- ❌ 不得用 Tabs 換到別的對象或別的主功能——改用 navigation（判準見「何時不用」）
- ❌ Trigger `startIcon` 不得超過一個
- ❌ **同一組 Tabs 內 `startIcon` 全有或全無**(2026-05-18 加;user 抓到截圖裡同一組 tabs 圖示混用)——禁止「總覽無 icon / 成員 + 通知 + 設定 有 icon」這種視覺重心散亂的混用。Scope **限縮 `startIcon`** — `endIcon`(badge / chevron-down 等狀態 indicator)可獨立判斷,因屬狀態 affordance 非語意 label icon
- ❌ `endIcon` 不得放動詞性 icon（Download、Trash2）——tab 是視圖切換，不是觸發動作
- ❌ Dialog / Sidebar header 內不得同時有 header `border-b` 和 TabsList `border-b`——會出現雙線
- ❌ 不得把 trigger 改成等分 / 撐滿——等寬互斥切換是 SegmentedControl 的身份特徵，Tabs 是 navigation anchor，兩者不同層級。需要等寬改用 SegmentedControl
- ❌ Trigger 不得使用 `border-b-2` 實作 selected underline——會與 TabsList 的 `border-b` 形成上下雙線;selected underline 必須與 TabsList border 同層渲染(見 `tabs.tsx`)
- ❌ 不得自行改寫 Radix Tabs 的 `role` / `aria-*` 屬性

---

## Anatomy story 結構

Tabs anatomy 採 DS 標準結構 + 元件特有矩陣:

- `Overview` —— 預設視覺概覽
- `Inspector`(`元件檢閱器`)—— 互動式 prop 試玩(`size` × `overflow` × `value` 即時切換),對齊全部同類元件「單組合即時試玩 prop」的 DS 慣例
- 標準 `SizeMatrix` / `ColorMatrix` / `StateBehavior`(selected / hover / disabled)—— 結構性對照,呈現 underline / selected border 與 TabsList border 的視覺關係(見「Underline 與 TabsList border 的視覺關係」段),單組合 Inspector 無法並列呈現
- 元件特有 `OverflowMatrix`(scroll / menu / fade 三模式)—— 「tabs 放不下時怎麼處理」是設計決策題,需三方案 side-by-side 同時比較,Inspector 單組合無法呈現
- `SpacingTokens` —— 間距 token 對照
- `Accessibility`(`無障礙`)—— Radix tabs a11y 預設摘要 + Keyboard 行為對照(詳「A11y 預設」段)

---

## 相關

- SegmentedControl（`segmented-control.spec.md`）——切 value 的 radio 群組
- Button `pressed`（`button.spec.md`）——單一按鈕的 on/off toggle
- item-layout pattern（`item-anatomy.spec.md`）——gap-2 slot 間距的來源
- Accordion（`../Accordion/accordion.spec.md`）——多段獨立收合（非互斥切換）

## A11y 預設

**ARIA / Pattern**:繼承 Radix `tabs` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/tabs#accessibility)。

**Keyboard 行為**:

- Tab — 進入 TabList
- ←/→ — 切 tab
- Home/End — 第一 / 最後 tab
- Enter / Space — activate
- 開了拖曳排序(`enableReorder`)時:Ctrl+Shift+Page Up / Page Down — 把焦點所在的分頁往左 / 往右移一格(上面幾個鍵不變;見「拖曳排序」)

**Focus**:Tabs 為內嵌導覽,不困住焦點(無 focus trap);Radix `tabs` primitive 以 roving tabindex 管理 tab 之間的鍵盤移動(整組 tabs 為單一 tab stop)。選中 tab 與 TabsContent 各有 focus-visible 焦點框(tab 內描邊 `focus-ring-inset`,TabsContent 走全域外描邊;幾何見 `focus-canonical.md`「框怎麼畫」;2026-09-09 兩處訂正的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**驗證**:Tabs 元件**自身結構** axe 0 critical(nested-interactive + aria-required-children 皆已修,2026-07-18 實測 `.claude/logs/a11y-audit.json`);逐一 activate 每個 trigger 後,其 `aria-controls` 必解析到同 value 的已掛載 `TabsContent` panel;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。
**非-Tabs-結構例外**:story 內 demo 內容的 color-contrast / DataTable 巢狀(appshell story)非 Tabs 元件 own,屬各自 owner;trigger ↔ panel 的 IDREF 完整性則是 Tabs composition contract,不得列為外部例外。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `accordion.spec.md`
- `button.spec.md`
- `carousel.spec.md`
- `context-menu.spec.md`
- `data-table.spec.md`
- `empty.spec.md`
- `header-canonical.spec.md`
- `horizontal-overflow.spec.md`
- `row-suffix.spec.md`
- `segmented-control.spec.md`
- `sidebar.spec.md`
- `sortable-list.spec.md`
- `steps.spec.md`
