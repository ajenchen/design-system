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

搬走的經過原文 → `governance/archive/2026-12-23-spec-moved/tabs.md`。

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

**主功能(例:電商後台的訂單 / 顧客 / 產品)放哪,看產品有沒有側欄**【AI 推導】:有側欄 → 主功能放側欄,Tabs 只切側欄選中那一項底下的內容;沒有側欄、只有這一排當主導覽 → `size="lg"` 的 Tabs(見「Size」)。產品要不要有側欄:主功能 3 個以上就用側欄(`../Sidebar/sidebar.spec.md`「何時不用」)。

---

## Tabs 與 SegmentedControl 的分界

「該用 Tabs、SegmentedControl 還是 Steps」只寫在這一段,另外兩份規格指過來。依序問【AI 推導】:

1. **有固定的先後順序、又有「目前做到哪一步」嗎?** 有 → `Steps`(`../Steps/steps.spec.md`「何時用」)。沒有就往下。
2. **換的是同一個對象的內容嗎?** 換到別的對象或別的主功能 → 導覽,三個都不用;例外是沒有側欄的產品(上面「何時不用」)。
3. **換的是一整塊,還是一個控件管得到的局部?** 一整塊(自己有標題、工具列、好幾個區段)→ `Tabs`;局部 → `SegmentedControl`。

第 3 題看下表,任何一列明確傾向哪邊就選哪邊。不要用「切 view vs 切 value」判,那**是過度簡化**——SegmentedControl 切表單欄位 / chart 維度 / list 排序都正當,下方內容一樣會變:

| 看什麼 | `Tabs` | `SegmentedControl` |
|---|---|---|
| 規模 | 一整塊 container,子頁規模 | 單一 chart 維度 / list 排序 / form 條件欄位 |
| 角色 | **container 結構元件**:跨滿父容器、底線與 header border 對齊,是 section 的導覽 | **control 元件**:pill 尺寸,可塞 toolbar / Field / form row |
| 選的值 | 不進表單狀態(頂多是網址) | 常綁 form state / URL param / 持久化 |

還是分不出:跟 Input / Button / Checkbox 並排不違和 → SegmentedControl;必須佔一整行作 section header → Tabs。

### 常見灰色地帶

| 情境 | 選擇 | 理由 |
|------|------|------|
| 付款方式（信用卡 / 銀行轉帳 / 現金）+ 下方跟著變欄位 | **SegmentedControl** | 下方內容雖然會變,但它是 form field,值會送出 |
| Dashboard「本週 / 本月 / 本季」切換 KPI | **SegmentedControl** | 切的是 chart 的時間維度,不是結構;行事曆 Day / Week / Month、篩選列「全部 / 進行中 / 已完成」同理 |
| Dialog 內「一般 / 進階」設定 | **Tabs** | 每個 view 是一整組表單 |
| 電商後台只有「訂單 / 顧客」兩個主功能 | 沒有側欄 → **Tabs** `size="lg"`;有側欄 → **側欄** | 這兩個是主功能,不是同一個對象的平行內容(上面「何時不用」) |

---

## 內部結構

**Root 是可收縮的 flex container**(2026-09-12):`Tabs` Root 帶 `flex min-h-0`,分頁列在上、內容在下(直式還沒做,收到 `orientation="vertical"` 也當橫的:畫面、讀屏說的方向、方向鍵都跟橫的一樣【AI 推導 2026-12-28】)。Dialog / Sheet 這種高度受限的容器靠「header/footer `shrink-0` + Body `flex-1 min-h-0`」讓 body 內捲(`dialog.spec.md`「內容溢出走 body 捲動」),中間只要夾一層不能收縮的 wrapper,內容就會整包頂出容器;Root 自己可收縮,consumer 不必加 class。不受限的容器裡幾何不變(basis 仍是內容高度)。

**跟別的東西排在一起**(跟標題同一排、靠右、置中、直排靠一側、格線):`scroll` / `menu` 整組照分到的寬排、不凸出外層,放不下就捲動或收進選單;`none`(預設)不會捲,整組維持全部分頁的寬,放不下照「Overflow 模式」不處理 —— 會跟別的東西同一排、可能放不下時用 `scroll` 或 `menu`。底下的內容比較寬時(例:寬表),整組最窄照內容:要它跟著縮,會捲的兩種在 `Tabs` 寫 `min-w-0 max-w-full`,寬的內容自己捲;`none` 不要這樣寫,分頁會蓋到旁邊。同一排誰先讓照 `../../patterns/action-bar/action-bar.spec.md`「七、空間不足時的降級」:旁邊寫 `flex-1` 加下限的(標題、搜尋框)先縮到下限,分頁才讓;依內容寬的跟分頁照比例一起讓。要分頁填滿剩下的寬,`Tabs` 寫 `flex-1`、旁邊的標題就不要也撐開;兩邊都撐開會平分這一排,分頁會提早要捲【AI 推導 2026-12-27】。閘 `scripts/gates/browser/overflow-reveal-selected-invariant.mjs`(`beside` 組)。

```
TabsList ─┬─ [role=tablist] ─┬─ TabsTrigger  [startIcon?] [label] [suffix?: badge? + endIcon?]
          │                  ├─ TabsTrigger  ...
          │                  └─ TabsTrigger  ...
          ├─ [endContent?]   ← 尾端插槽(tablist 之外;見「尾端插槽」)
          └─ [⌄?]            ← overflow="menu" 放不下時(tablist 之外)
TabsContent ← 對應被選中的 trigger
```

**Trigger ↔ panel IDREF 鐵律**:每個 `TabsTrigger value="x"` 都要有同 value 的 `<TabsContent value="x">` —— trigger 成為 active 時,Radix 的 `aria-controls` 必解析到已掛載的 panel(未選中的 panel 何時掛載由 Radix 管,不另要求 `forceMount`)。內容為空也要渲 `TabsContent` + `<Empty>`;刻意展示「不該用 Tabs」的反例 story 也一樣。

**單個 Trigger 內部**：`[startIcon 16/20px] ─gap-2─ [label] ─gap-2─ [suffix span(gap-1): badge? endIcon?]`——slot 間 **gap-2**（8px）對標 **item-layout pattern** 橫向 inline 變體；suffix 內 **gap-1**（4px）對標 **Button** suffix wrapper（`button.tsx` 的 `<span className="inline-flex items-center gap-1">`）
- `startIcon` 描述 tab 的內容性質（人像 icon 配「成員」、齒輪 icon 配「設定」）
- `badge` 傳達該 tab 底下的計數：內容總數（「成員 12」）用 `low`（預設），會堆積的待辦（「待審 3」）升 `high`；等級照 `../Badge/badge.spec.md`「選 level 的流程」，同一組 Tabs 可以兩種並存
- `endIcon` **純視覺 indicator only**（方向 / 狀態 — ChevronDown 暗示「展開後看到子內容」、Pin / Star 狀態徽記）。是箭頭(Chevron 四向)時照 Button 的下拉箭頭縮成 10px / lg 12px、線粗同主圖示(`../Button/button.spec.md`「下拉箭頭的尺寸」,BL-043);Pin / Star 維持主圖示尺寸【AI 推導】。**不拼 click 行為** — 點到 endIcon 跟點到 tab body 同效果（切 tab）
- `inlineAction`（2026-05-21 加）拆分 click target：點到 inlineAction 走它自己的 handler 不切 tab；典型如「『更多 ▾』tab 後綴點開 overflow dropdown 不切 tab」

`inlineAction` 的規則:

- **放在 tablist 外**:portal 到 `TabsList` 的 overlay 層(`role=tablist` 之外的 sibling),照 trigger 的量測座標定位在 trigger 右緣預留的 paddingRight 區(none / scroll / menu 都一樣);分頁被推開就跟著走(別的分頁變寬、增減、換順序,或間距跟著密度換,BL-1307);原因是下面的 ARIA 鐵律。代價:鍵盤 Tab 序 = 全部 tab 之後才到 action【AI 推導】。
- **看得到整顆才畫**:可視範圍 = overlay 與分頁列自己的捲動容器(scroll / menu 模式)的交集。更外層的容器(頁面主內容區的捲動等)不算:action 就畫在它們裡面,由瀏覽器連分頁一起裁切 —— 分頁露出一半,action 也露出一半,露出來的部分點得到【AI 推導】(BL-1319;原本連外層一起算,外層捲 1px 就整顆消失,分頁列從視窗外露出來也不會回來)。在分頁列自己的捲動容器裡,trigger 完全不相交時不 render action；部分相交時僅在 canonical trailing action slot 完整可見才 render。**禁 clamp** action 到 viewport 內，否則會侵入 label/suffix 並破壞 8px content→action gap。consumer `style` 可合併其他 key,不可覆寫那段 padding 預留。
- **指標在 `inlineAction` 上時,分頁保留自己的 hover 字色(`foreground`)、action 再亮自己那一層**;停用的分頁仍是 `fg-disabled`。依據:user 2026-09-25 對可點卡片裡的按鈕選『卡片保留、按鈕再亮一層 (Recommended)』,套到 Tabs 是【AI 推導】。
- **分頁包了右鍵選單時,在 action 上按右鍵也開分頁的右鍵選單**,位置同按在分頁上(規則住 `../ContextMenu/context-menu.spec.md`「結構」)【AI 推導】。
- **只有 action 本身接指標**:action 只有 icon 高、外層 span 與 trigger 同高,span `pointer-events-none`、action `pointer-events-auto`。上下多出的兩塊落回 trigger,點了切分頁,不會「看到亮起來卻點不到」(`../../../ds-canonical/references/hit-area-canonical.md`)。

**⚠️ ARIA required-children 鐵律(所有 composite widget 適用)**:`role=tablist` / `listbox` / `menu` / `radiogroup` / `tree` 只能擁有規定的子角色(例:`tablist` 只允許 `tab`,[來源](https://github.com/w3c/aria/blob/f894ef467d1b68b5879fd7b92d362e233843e7c8/index.html#L1177-L1182)、[來源](https://github.com/w3c/aria/blob/f894ef467d1b68b5879fd7b92d362e233843e7c8/index.html#L10496-L10497))。要在「格子」旁塞獨立互動元素(action / dropdown trigger)時,**必 portal 出容器 DOM 子樹 + 量測定位**;`aria-owns` 不可行(axe 計 DOM-owned 子代)。

### 對標對象與故意的偏離

Tabs trigger = **item-layout 橫向變體 + Button 高度系統**。對標 item-layout 的:slot gap-2 / startIcon-label-suffix 三格固定 / suffix 可組合容器。對標 Button 的:固定高度 token(`--tab-height-*`)/ icon size 查表 / suffix wrapper gap-1。

三處刻意偏離 item-layout:
- **固定高度** `h-[var(--tab-height-N) N∈{sm,md,lg}]` + `items-center`(非 `h-[1lh]`)— Tabs 是 Button 樣的固定容器,非內容撐高 row
- **無 `<ItemIcon>` / `<ItemLabel>` helper**,直接吃 `LucideIcon` prop + 裸 `<span>` label — slot 固定三格,無複雜 prefix mixing
- **label 不包 `<span>` padding wrapper**(對比 Button 設計) — selected underline 必須 fit content,label 有橫向 padding 會讓 underline 多 8px 鬆散。2026-11-27 起 trigger 本身左右各有一個焦點框的位置(見「寬度行為」→「焦點框不壓字」),底線兩端各縮同一個寬度,仍貼字寬 —— 這一條的用意不變

**漂移歸屬**:row primitive 漂移以 `item-anatomy.spec.md` 為主;inline 高度 / icon size / suffix 結構漂移以 `button.tsx` 為主。

---

## 切走再切回,內容留不留

**由產品決定,預設不留**:切走的那一頁會卸掉,切回來從頭開始(捲到最上面、沒存的輸入不見)。要留就在那一個 `TabsContent` 寫 `forceMount` 加 `data-[state=inactive]:hidden`:內容還在、只是藏起來,捲到哪、打到一半的字都在。

**例外:裡面有圖表或滑桿**,藏法改成 `content-visibility: hidden` 加 `visibility: hidden`,並留著原本的寬、不佔位(例:`position: absolute`、左右貼齊,疊在同一個位置)【AI 推導 2026-12-27】。`hidden` 就是 `display: none`,裡面每一個東西的大小會變成 0,切回來要再量一次:圖表從頭長一次、滑桿的握把第一格偏 2px;換成這個寫法,切回來第一格就跟切走前一樣(2026-12-27 在瀏覽器裡逐格量)。web.dev 把單頁 app 切換畫面列為這個寫法的用途(<https://web.dev/articles/content-visibility>),MDN 同樣說它會保留畫面狀態(<https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility>)。

| 留 | 不留(預設) |
|---|---|
| app 的主分頁、長清單、填到一半的表單 | 內容每次都要重抓的 |

適用情境是【AI 推導】。留著的每一頁會一直在背景(照樣重畫、照樣佔記憶體),所以逐頁決定,不要整組都留。

別家的預設分兩邊:

- **不留**:Radix(DS 用的底層;<https://unpkg.com/@radix-ui/react-tabs@1.2.6/dist/index.mjs>,L184)、MUI Lab(<https://unpkg.com/@mui/lab@9.0.0-beta.11/TabPanel/TabPanel.js>,L56)、Base UI(<https://unpkg.com/@base-ui/react@1.10.0/tabs/panel/TabsPanel.d.ts>,L34)
- **留**:Ant(<https://unpkg.com/@rc-component/tabs@2.1.0/es/TabPanelList/index.js>,L47)、Mantine(<https://unpkg.com/@mantine/core@9.9.2/lib/components/Tabs/Tabs.d.ts>,L38)

DS 跟底層一樣:沒說要留就卸掉,不會有看不見的頁一直在背景跑【AI 推導】。

## Variant

**Tabs 目前只有一種視覺**：底線標示型（underline indicator）。

選中 trigger 底部有 2px 的 `bg-primary` 底線（2026-07-06 起：持續選中站 base【AI 推導：原標「拍板」，查無 user 原話】），未選 trigger 僅文字色變化。未來若需要「填色型」或「pill 型」tabs，應先評估是否真的是 Tabs 的語意（通常是 SegmentedControl 或 Button group 的偽裝）再考慮擴充。

---

## Size

Tabs 有三種尺寸,**高度由 `--tab-height-*` token 控制**,隨 `data-density` 縮放。這三顆是 Tabs 自己的值,宣告住 `components/Tabs/tabs.css`(sm / md 各有預設、寬鬆密度覆寫、鎖回標準密度三段;lg 是同檔「衍生值」一行 `var(--chrome-header-height)`)。元件程式直接讀 `var(--tab-height-*)`,沒有 Tailwind 轉接名(`h-tab-*` 2026-11-15 刪除:轉接名會隨對外彙總檔發給產品;規則住 `tokens/token-system.spec.md`「擺放」)。產品不讀不覆寫(分類表 `tokens/token-registry.json`;user 2026-11-10 token 第 4 題甲)。

| Size | md density | lg density | 字體 | 何時用 | 世界級對照 |
|------|-----------|-----------|------|--------|-----------|
| `sm` ★ cva default(2026-05-17 從 md 改 sm)| 32 | 40 | `text-body` (14) | **預設 use case**:所有 header 內 tabs(overlay header / chrome header / Dialog / Sidebar / dense toolbar),以及主內容區裡的 tabs(user 2026-12-22「10-019主內容預設用sm」)| Ant Design verbatim:「**small size could be used in Modal**」(`ant.design/components/tabs`)|
| `md` | 40 | 48 | `text-body` (14) | **Future tier — 目前無 recommended use case**;新 consumer 必先諮詢 DS owner | 保留這一檔、不作新用例預設(user 2026-11-17 留言「我認為要保留，md有可能會用在主內容區內吧？」:保留是定案,主內容區 2026-12-22 定為用 `sm`,不是 `md` 的用途;出處見 `../../patterns/header-canonical/header-canonical.spec.md` Rule W5) |
| `lg` | 48 | 56 | `text-body-lg` (16) | **獨立 tabs 直接取代 chrome header 用**(tab 高度 = `--chrome-header-height` 像素相等,48/56;整列含底線也是這個高)— page-level workspace 主導覽 | Ant verbatim:「**Large size tabs are usually used in page header**」(`ant.design/components/tabs`)|

lg 為什麼等於標頭高、md 為什麼留著不用、預設為什麼是 sm → `patterns/header-canonical/header-canonical.spec.md` W3 / W5 / W6,這裡只列表。

### 為什麼 Tabs 不複用 `--field-height-*`

Tabs 是 navigation container，不是 form control。field-height 的 scale（24–36）是為 input / button 設計；套在 tabs 上高度 < 32px 時，底線距 baseline < 8px，低於本 DS navigation breathing 最小值，因此使用獨立的 `--tab-height-*` 階梯。

### 為什麼獨立於 `--table-row-*`

目前 `--tab-height-*` 的數值（32/40/48，lg density 40/48/56）**碰巧與 `--table-row-*` 相同**，但兩者**語意獨立**——tab 是 navigation container，table row 是 tabular data container，未來任何一方需要調整都不應牽動另一方。Token 獨立宣告，不 alias。

---

## Overflow 模式

由 `TabsList` 的 `overflow` prop 選。該不該捲、`scroll` 還是 `menu`、兩者共用的做法(箭頭 / ⌄、淡出遮罩、三種輸入都要走得到)住 `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「一排東西放不下時怎麼辦」,這裡只寫 Tabs 自己的部分。

| Mode | 行為 | 何時用 |
|---|---|---|
| `none` ★default | 不處理,triggers 溢出父容器 | 分頁數量可控、一定塞得下 |
| `scroll` | 單行橫向捲動 + 兩端淡出 + 左右箭頭 | 分頁數量會變、順著看過去就好,不需要總覽 |
| `menu` | 單行橫向捲動 + 兩端淡出 + ⌄(列出全部分頁,點選跳轉) | 要能快速跳到任一個分頁(例:工具列、使用者自建的檢視) |

### scroll 模式

左右箭頭只在那一端還有內容時出現,點一下捲 80% 容器寬。箭頭蓋在捲動區上,外層 `pointer-events-none`、按鈕 `pointer-events-auto`,不擋下方分頁的點擊。**Mask 不用 gradient overlay**(理由住 horizontal-overflow 同一段)。

**選到就露出來**(scroll / menu 兩模式同一條):點 tab(含半露的那一個)、方向鍵(自動啟用 = 選中改變)、⌄ 選單選取、容器尺寸改變 → 選中的 tab **置中**,兩端到底時夾住(對齊 B;契約、根因與 user 原話見 `horizontal-overflow.spec.md`「選到就露出來」;本段 2026-11-11 前的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

### menu 模式

⌄(`OverflowMenuTriggerButton`)放不下時才出現在右端,點開 DropdownMenu 列出**全部**分頁,目前選中的用 DropdownMenuItem 的 `selected` 標記(`bg-neutral-selected`,同 SelectMenu 單選)。點選單項 = 直接點那個分頁:走同一個 `onValueChange`,選中一改就捲到中間。

### ⌄ 面板內容(`renderOverflowMenu`,2026-11-29)

⌄ 打開的東西預設是上面那份分頁清單(DS 畫)。產品要換成自己的面板(例:可排序的檢視清單 + 底部「新增檢視」)時傳 `renderOverflowMenu`:點 ⌄ 改開一個 Popover(`PopoverContent width="hug"`、`align="end"`,寬度由面板內容決定),內容 = 這個函式的回傳。不傳就照舊。

- 函式拿到 `{ items, value, select, close }`:`items` = 全部分頁(value / 名稱 / 停用,順序同畫面);`select(value)` = 直接點那個分頁,**不關面板**;`close()` 關面板、焦點回 ⌄。
- 面板的讀屏名稱 = ⌄ 的讀屏名稱。
- 不用 DropdownMenu 裝產品內容:選單(`role=menu`)裡只能放選單項,產品面板常有拖曳把手、建立列這類東西。
- 可排序的面板用 `SortableList`(`../SortableList/sortable-list.spec.md`)組,只有清單那段捲、「新增檢視」固定在底部(展示「專案檢視分頁」)。
- 依據:user 2026-11-29 核准「「1 可以、2 乙」」(1 含「⌄ 面板內容可由產品換」);殼的選法、`select` 不自動關面板、面板讀屏名稱是【AI 推導】。

### 讀屏名稱(`labels`,2026-11-29)

⌄ 與左右箭頭的讀屏名稱可換(`TabsList labels`),I18nProvider key = `tabs.*`,⌄ 預設「頁籤選單（共 N 個）」;形狀、取值順序、箭頭預設字見 `../../patterns/horizontal-overflow/horizontal-overflow.spec.md`「元件」的「讀屏名稱換字」。閘:`scripts/tools/i18n-labels-override-invariant.mjs`(TB 段)。

---

## 尾端插槽(`endContent`,2026-11-29)

**定位**:分頁列尾端、緊接最後一個分頁的位置,給**跟這組分頁本身有關**的動作 —— 典型是「+」新增一個分頁(專案的自建檢視)。內容由產品給,DS 管位置、幾何與溢出狀態;跟分頁無關的動作放 header 的 actions,不放這裡。none / scroll / menu 三種模式都能用。

**幾何 = ⌄**:user 2026-11-29 原話「我的想像是 add 其實是一個緊接在 最後一個 tab item後的動作，這個add與最後一個tabs的距離和尺寸和至少的右邊距，其實都跟下拉箭頭一樣，基本上可以想像就像是下拉箭頭在 tabs還沒溢出前就出現的那個位置」,核准「「1 可以、2 乙」」。⌄ 與尾端插槽用同一個外框常數(`tabs-trailing.tsx` `TABS_TRAILING_CONTROL_CLASS`),所以下表每一列兩者相同:

| 項目 | 值 |
|---|---|
| 位置 | 捲動區(none 模式 = tablist)之後;放得下時緊接最後一個分頁。放不下時:scroll / menu 模式留在右端、分頁在它左邊捲;none 模式不處理溢出,插槽跟著分頁一起超出外框(要留在右端請用 scroll / menu) |
| 與捲動區的距離 | 與最後一個分頁的字相距 `--layout-space-loose`(md 16 / lg 24,同分頁之間的字距),在 header `tabsSlot` 裡也一樣(`header-canonical.spec.md` W2)。menu 模式那一份 loose 放在捲動內容尾端、捲動區撐到鈕的左緣(下方「溢出模式的捲動區撐到邊」);scroll / none 模式鈕離捲動區(none = tablist)一份 loose |
| 尺寸 | 建議 `Button variant="text" size="sm" iconOnly`(⌄ 那一顆;內容是產品的,DS 不強制) |
| 最少右留白 | 右邊不另加留白;scroll / menu 放不下、留在右端時右緣 = 分頁列的內容邊(同 ⌄):獨立使用 = 父容器的內距邊;在 header `tabsSlot` 裡 = header 邊往內 `--layout-space-loose`(md 16 / lg 24),不貼 header 邊 |
| 垂直 | 讓出最底那 1px 分隔線列,與分頁文字同一條中線(同 ⌄);`lg` 的分頁蓋在那一列上,所以不讓 |
| 分隔線 | 延伸到它底下、右端達邊緣(「TabsList 容器寬度」);有尾端插槽時三種模式的灰線都由 `TabsOverflowBaseline` 畫,TabsList border 只留透明列給選中底線 |

**溢出狀態**:`endContent` 寫成函式時拿到 `{ overflowing }` —— scroll / menu = 捲動區可捲(左右箭頭 / ⌄ 出現的同一個條件),none = 分頁列(含插槽)超出 TabsList 的寬。三種都照「放得下」的樣子(沒有 ⌄、插槽照畫)判,跟現在畫了什麼無關:同一個寬只有一種結果,收掉插槽不會讓它又變成放得下(BL-1335)。放不下時要不要收起由產品決定,**DS 不寫死互斥**;DS 範例照下游產品的設計(放得下「+」、放不下只剩 ⌄,⌄ 面板底部另有新增入口)。兩顆同時出現時順序 **[尾端插槽][⌄]**(user 同一則:「add 其實就是跟下拉箭頭類似樣式的操作然後按照規則擺在下拉箭頭左側」)。回傳 null 就整個不畫(外框的左邊留白不會單獨留著)。

**收放不跳動**【AI 推導】:收起時換上的 ⌄ 與它同寬,捲動區可用寬不變,不會在放得下 / 放不下之間來回;內容比 ⌄ 寬的插槽收放會在臨界寬度來回跳,所以建議同一個樣式。none 模式沒有 ⌄ 接手,收放必然來回跳 —— 要收放請用 menu 模式。

**DOM 與鍵盤**:在 `role=tablist` 之外(上方「ARIA required-children 鐵律」);Tab 順序 = 分頁(一個停留點)→ 尾端插槽 → ⌄。

**對照**:新增鈕緊接分頁、放在分頁清單之外是通行做法(Polaris [`Tabs.tsx#L598-L602`](https://github.com/Shopify/polaris/blob/26a9f07e47e832d8b0b3b02b525f57c9263940b6/polaris-react/src/components/Tabs/Tabs.tsx#L598-L602);Carbon「Keep the trigger close enough to the new tab to associate the add action with the new tab item.」[來源](https://carbondesignsystem.com/components/tabs/usage/))。溢出時 Ant([rc-tabs `OperationNode.tsx#L236-L238`](https://github.com/react-component/tabs/blob/822d74dd7c706777b1dcd47eacdf1f1be555e57e/src/TabNavList/OperationNode.tsx#L236-L238))與 Polaris 把新增鈕放在「更多」之後,本 DS 依 user 上句放在 ⌄ 左邊。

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
| 鍵盤 | 焦點在分頁上按 **Ctrl+Shift+Page Up** 往左移一格、**Ctrl+Shift+Page Down** 往右移一格,每按一下立即生效(反向鍵即 undo;到頭不動),焦點與選中留在被搬的分頁。兩種 `activationMode` 同一組鍵。Enter / 空白鍵留給分頁的啟用(APG「Space or Enter: Activates the tab if it was not activated automatically on focus.」,[tabs-pattern.html](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/tabs/tabs-pattern.html#L82)),所以不用 dnd-kit 的抓取模式,同 TreeView 走自建鍵盤分支(`drag-canonical.md`「情境 → 鍵位」分頁列) |
| 讀屏 | 每個可拖的分頁多一段操作說明「按 Ctrl+Shift+Page Up 把分頁往左移，按 Ctrl+Shift+Page Down 往右移。」(`aria-describedby`,字經 I18nProvider `drag-announcements.tabListInstructions`;分頁的 `role="tab"` 與 roving tabindex 不動 —— dnd-kit 的 `role="button"` / `aria-roledescription` 不掛);每次移動念「已移動分頁『名稱』，第 n 項，共 m 項」,指標拖起念「已提起分頁『名稱』，拖到要放的位置後放開，按 Esc 取消」(分頁列沒有鍵盤抓取模式,不教方向鍵 / 空白鍵 / Enter;`drag-announcements.pickedUpPointer`),經過別的分頁念「移到『名稱』之前 / 之後」,永不念 `value`(`lib/drag-announcements.ts`,種類 `'tab'`、`sortable`、`keyboard: 'tab-list'`) |
| Esc | 指標拖曳中只取消拖曳(外層 Dialog / Popover 不關;`useDragAccessibility().escapeLayer`) |
| 停用的分頁 | 不能拖、沒有操作說明;其他分頁可以排到它前後 |
| 溢出(scroll / menu) | 指標拖到捲動區邊緣,捲動區自己捲(dnd-kit `DndContext` 內建 `autoScroll`:指標進到捲動容器邊緣 20% 就捲);鍵盤移動後被搬的分頁捲到看得見 |
| `inlineAction` | 跟著分頁移動(位移一變就重算位置) |

**邊緣捲動**:用 dnd-kit 內建的(容器寬 20% 內就捲、越近越快,[來源](https://github.com/clauderic/dnd-kit/blob/master/packages/core/src/utilities/scroll/getScrollDirectionAndSpeed.ts)),不另寫。Ant Design 的可拖曳分頁範例同樣是 dnd-kit,但沒有鍵盤([來源](https://github.com/ant-design/ant-design/blob/master/components/tabs/demo/custom-tab-bar-node.tsx));本 DS 依 drag-canonical.md invariant 6 補鍵盤。

**鍵盤鍵位的世界級對照**(M26):Chrome、Firefox、VS Code 一致用 Ctrl+Shift+Page Up / Page Down 移動目前的分頁(Chrome 說明頁「Move tabs right or left: Ctrl + Shift + PgUp or Ctrl + Shift + PgDn」,[support.google.com](https://support.google.com/chrome/answer/157179);Firefox [ShortcutUtils.sys.mjs](https://github.com/mozilla/gecko-dev/blob/master/toolkit/modules/ShortcutUtils.sys.mjs#L359-L374);VS Code [Default keyboard shortcuts](https://code.visualstudio.com/docs/reference/default-keybindings),macOS 另用 ⌘K 和弦)。macOS 也只收這一組【AI 推導 2026-12-01】。焦點在頁面裡的分頁上時,頁面先收到並 `preventDefault`,瀏覽器自己的「移動分頁」不動【AI 推導】。

**命名**:`enableReorder` / `onReorder` 比照 DataTable 的 `enableRowDrag` / `onRowReorder`;分頁列只有一種東西可排,所以不帶名詞【AI 推導 2026-12-01】。

**閘**:`scripts/gates/browser/tabs-reorder-invariant.mjs`(展示「分頁拖曳排序(量測用)」:指標 / 點一下 / Esc / 鍵盤移動鍵 / Enter 與空白鍵照舊啟用 / 播報 / 邊緣捲動 / 停用 / 手動啟用 / 不傳開關的對照;`--selftest` 判定表)。

---

## 寬度行為

**Trigger 寬度永遠由內容決定（hug content）**——Tabs 沒有 `width="fill"` / 等分模式。Tabs 是 **navigation anchor**，section header 等級，用「文字流」的節奏靠左排列；「各 segment 同寬」是 SegmentedControl 的身份特徵，需要等寬的互斥切換改用它。

**Triggers 之間 gap**：**字與字的距離** = `--layout-space-loose`（md density 16px / lg density 24px），與其他「pattern 層級的鬆散留白」共用同一 token,是「每個 tab 是獨立的視圖入口」的視覺分隔。(TabsList 的 `gap` 本身寫成 `--layout-space-loose` 減兩份焦點框位置,見「焦點框不壓字」。)

### 滑鼠點分頁不畫焦點框(2026-12-01,BL-106)

焦點框只在鍵盤聚焦時畫(`../../../ds-canonical/references/focus-canonical.md`「鍵盤游標只由鍵盤移動;滑鼠只上色」)。產品端照依賴範圍裝到的 Radix Tabs 1.2.1 在 mousedown 自己 `focus()` 分頁(程式聚焦),Chromium 判 `:focus-visible` → 滑鼠點一下就畫框(workspace 2026-11-30 回報)。分頁掛 `lib/pointer-focus-guard.ts` 的 `pointerFocusGuard`,焦點框寫 `focus-visible:not-data-pointer-focus:focus-ring-inset`:按著指標時落下的焦點不畫;鍵盤 Tab / 方向鍵照畫。閘 `scripts/gates/browser/pointer-focus-ring-inventory.mjs`(模擬 1.2.1 的按下行為)。

### 焦點框不壓字(2026-11-27)

**問題**:tab 的焦點框往內畫(`focus-ring-inset`:2px 線、往內退 2px;理由見「狀態」表 focus-visible 列),trigger 左右沒有內距的話,鍵盤聚焦時框會壓在字上。

**尺寸**(全部由一個值推出 —— 焦點框的位置 = 框寬 2px + `--stack-gap` 2px = 4px;`tabs.tsx` `TABS_FOCUS_ROOM_PX`):

| 項目 | 值 | 結果 |
|---|---|---|
| trigger 左右內距 | 各 4px | 框內緣離字 / 圖示 / 徽章 **2px** |
| TabsList `gap` | `--layout-space-loose` − 2 × 4px(md 8 / lg 16) | 字與字仍相距 `--layout-space-loose` |
| 第一個 / 最後一個 trigger | 各往外借 4px(負外距) | 第一個字仍對齊下方內容左緣(「TabsList 容器寬度」段) |
| 選中底線 | 兩端各縮 4px | 仍貼字寬(「對標對象與故意的偏離」第三點) |
| 溢出模式(scroll / menu)的捲動容器 | 左右各外推 4px、內距推回(menu 模式左邊另見下方「溢出模式的捲動區撐到邊」);scroll 模式遮罩與「選到就露出來」的預留寬 = 箭頭實際寬(跟著密度)+ 4 | 第一個 trigger 借出去的 4px 不被捲動容器切掉;箭頭位置不變,淡出從箭頭內緣開始 |
| `inlineAction` | action 右緣 = trigger 右緣 − 4px(預留寬 = action + 8px + 4px) | 字到 action 仍是 8px,框不壓 action |

**借出去的 4px 在元件盒子外**【AI 推導,2026-11-27】:

- 放進**右側沒有內距的捲動容器**時,那個容器會多 4px 可捲寬度。DS 內放 Tabs 的容器都有內距或裁切;產品自己的捲動容器請留內距。
- 這 4px 仍接指標:每個 trigger 的滑過 / 點擊範圍左右各比字多 4px。
- 在 TabsList 外單獨套用公開出口 `tabsTriggerVariants` 時沒有這個值(CSS 後備值 0),選中底線照常,框照舊壓字。

**結果**:平常畫面(未聚焦)字、徽章、底線、action 的位置與長度跟沒有這 4px 時**一個像素都不差**;只有鍵盤聚焦時框離字 2px。框放不下時由元件改自己的尺寸,不另外發明框的畫法【AI 推導】;最接近的原文是 `focus-canonical.md`「那是設計問題不是幾何問題,單獨處理」。

**為什麼框內緣要離字至少 2px**:WCAG 沒有「框不能壓到元件自己的字」這一條,依據是 user 2026-09-23 在日期格焦點框 C / D 兩案之間選 D 的理由:「我會想要選D,因為 c的白線幾乎要切到文字了，你覺得呢？」(`ds-canonical/references/focus-sources.md`「這條規則的來源總帳(M36)」逐字);D 案每邊淨空 2px,與全域焦點框的縫同一個 token `--stack-gap`。Atlassian 的分頁同樣是內距 + 底線貼字寬 + 整排往外借(8px,[來源](https://cdn.jsdelivr.net/npm/@atlaskit/tabs@21.3.1/dist/esm/components/tab-list.compiled.css));本 DS 只取框 2 + 縫 2 = 4px,因為往外借的寬度、捲動容器外推、滑過範圍多出的寬度都跟著它變大。【AI 推導】

**來源**:user 2026-11-26 在畫面確認卡 E13 選了「A:零位移補內距(推薦)」;4px 的拆法、借位、溢出模式的外推與 `inlineAction` 退位是【AI 推導】。**閘**:`scripts/gates/browser/focus-indicator-invariants.mjs` F7(框內緣到字 ≥ `--stack-gap`、溢出模式第一個 tab 的框不被切、平常畫面不變)。

**TabsList 容器寬度**(2026-06-12;【AI 推導】,原記 user 拍板、查無原話):**跨滿父容器**(none 模式 `w-full`;scroll / menu 模式 inner list `min-w-full`,隨溢出內容成長),底線連成整條、右端達內容區邊緣,與 header border 對齊;trigger 本身仍 hug content。**左右邊距由容器給**:TabsList **不自加水平 padding**(standalone = 父容器 padding;經 header tabsSlot = header 注入的 `--layout-space-loose`,W2 lockstep),所以第一個分頁的字永遠對齊兄弟內容左緣。Ant 的 nav 底線、Primer UnderlineNav 同樣跨滿([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L417-L431)、[來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L14))。

**header 注入的內距加在哪一層**(2026-11-29;【AI 推導】):Tabs 在要吃內距的那一層標 `data-tabs-inset`(`tabs.tsx` `TABS_INSET_ATTR`),讓 header 裡的分頁列與獨立使用同一套幾何。

| 模式 | 標在哪一層 | 為什麼 |
|---|---|---|
| none、沒有尾端插槽 | TabsList 本身 | 灰線是它的 border,要跨滿 |
| scroll / menu,或有尾端插槽 | 分頁列最外層 | 內距落在捲動區、⌄、尾端插槽、左右箭頭**外面**;灰線(`TabsOverflowBaseline`)照樣跨滿到 header 邊 |

結果:⌄ / 尾端插槽 / 右箭頭右緣離 header 邊一份 loose,最後一個字到 ⌄ 一份 loose。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出(標準與寬鬆密度)。

**溢出模式的捲動區撐到邊、兩端內距放進捲動內容**(2026-12-17 BL-632;通則 → `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界(留白放進捲動內容)」):捲動中的分頁一路到邊界才被切,留白放在捲動內容兩端、捲到底才露出來。各種放法只差邊界是哪一條:

| 放法 | 左邊界 | 右邊界 |
|---|---|---|
| menu,在 header `tabsSlot` 裡 | header 邊 | ⌄ / 尾端插槽的左緣 |
| menu,單獨放在有內距的容器裡 | 灰線左端;容器內距在灰線外面,不算放錯層(user 2026-12-18 對「BL-651 要定成「維持原狀」嗎?」選維持原狀,紀錄在 `governance/backlog/items.json` BL-651) | 同上 |
| scroll | 左箭頭 | 右箭頭(箭頭蓋在捲動區兩端,內容在箭頭底下淡出) |

- menu 模式的捲動區左邊撐到容器邊(`tabs.tsx` `TABS_MENU_SCROLLER_ROOM_CLASS`;header 的內距經 `--tab-inset` 傳進來)、右邊撐到 ⌄ / 尾端插槽的左緣(`TABS_LIST_END_BEFORE_TRAILING`;`tabs-trailing.tsx` `TABS_TRAILING_AFTER_SCROLLER_CLASS`)。
- 字的位置:捲回開頭時第一個字離 header 邊一份 loose,捲到底時最後一個字到 ⌄ 一份 loose。⌄ / 尾端插槽 / 箭頭照 header 內容列離邊一份 loose。
- 遮罩兩端的全透明段只留捲動容器推到容器外的那一段:起始端 = 焦點框位置 − `--tab-inset`(不小於 0;單獨使用 4px、header 裡 0)、尾端 0(`TABS_MENU_MASK_RESERVE_START`;「選到就露出來」傳同一個值)。
- 對照:有兩端內距的實作都放在捲動區裡面(Material 3 Compose `ScrollableTabRow` 的 edgePadding,[TabRow.kt#L241-L243](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/TabRow.kt#L241-L243)、Flutter `TabBar`「allowing the padding to scroll with the tab bar, rather than enclosing it」,[tabs.dart#L1127-L1132](https://github.com/flutter/flutter/blob/master/packages/flutter/lib/src/material/tabs.dart#L1127-L1132));有箭頭的停在箭頭邊(MUI [Tabs.js#L117-L147](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Tabs/Tabs.js#L117-L147)、Carbon [_tabs.scss#L70-L81](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/tabs/_tabs.scss#L70-L81))。
- 閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W2-溢出「撐到頁首邊 / 撐到 ⌄」與 W4 menu 格、`scripts/gates/browser/board-scroll-edge-invariant.mjs` E 段。

**溢出模式(scroll / menu)的灰線畫在遮罩外**(2026-11-17):淡出遮罩淡化的是捲動容器的整個內容,灰線若是 TabsList 的 border 會跟著淡掉、斷一格。所以由捲動容器**外**那一層畫一條(`tabs.tsx` `TabsOverflowBaseline`,橫跨淡出區、箭頭與 ⌄ 底下);TabsList 的 border 只留 1px 透明列給選中底線疊合,不同時畫灰色(`--divider` 是半透明,兩條疊起來會變深)。none 模式沒有遮罩,灰線仍是 TabsList 的 border。通則住 `horizontal-overflow.spec.md`「典型 scroll 模式組裝」的遮罩註。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W1-連續。

**TabsContent 與 TabsList 間距**(2026-06-12;【AI 推導】,原記 user 拍板、查無原話):同一段距離只由一層給,看 TabsContent 放在哪:

| TabsContent 放在哪 | 上間距 | 誰給 |
|---|---|---|
| 緊接 tab bar 當 sibling(standalone 頁面、ChromeHeader 旁) | `--layout-space-tight`(md 12px,density 連動) | TabsContent 內建(`mt-[var(--layout-space-tight)]`,className 可覆寫;full-height 佈局用 `mt-0`) |
| tab bar 經 `tabsSlot` 進標頭,TabsContent 在 `DialogBody` / `SheetBody` / `SurfaceBody` 裡 | 歸零。此時 TabsContent **必 `className="mt-0"`** 把 ownership 轉移給 body,不然兩份疊加(md 24 / lg 32) | body 自帶的 `pt-/py-[var(--layout-space-tight)]` |
| AppShell 主內容區直接放的分頁面板、右側面板主體裡的分頁面板,而且裡面只有一個沒傳 `placement` 的 Empty | DS 自動歸零(2026-12-12,BL-392) | Empty(`../Empty/empty.spec.md`「垂直定位」)。別的地方、或有傳 `placement` 的照第一列【AI 推導】 |

- 為什麼是 tight:list 與 content 是同一個 bundle、直接功能依賴(`layoutSpace.spec`「親疏 3 級」第一級 + 規則 3),**不**取 Ant 的固定 16px([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L1133))。這條只管 list ↔ content,內容本身的排版歸 item-anatomy。
- 「一軸單一 spacing owner」的通則見 `item-anatomy.spec.md`「垂直 padding 歸屬」;漏寫 `mt-0` 由 hook `check_tabs_content_chrome_body_double_gap.sh` 擋。

---

## Underline 與 TabsList border 的視覺關係

TabsList 底部有 1px gray border(`border-divider`,neutral-4),selected trigger 有 2px primary 底線。**這兩條線視覺上必須是同一條**:selected 底線覆蓋並延伸灰線,從灰線的位置「長出來」,不得出現雙線。實作手法(pseudo-element 定位)見 `.tsx`。

**溢出模式同一條原則、灰線換人畫**(2026-11-17):scroll / menu 模式的灰線由捲動容器外那一條畫(理由見「TabsList 容器寬度」段),選中底線疊在 TabsList 那 1px 透明列上、繪製順序在灰線之後,2px 主色不會被蓋掉下半。閘:`scripts/gates/browser/header-tabs-slot-invariants.mjs` W1-選中底線。

**停用又選中的灰底線上下同色**(2026-12-27【AI 推導】):這條底線是半透明的 `--border`,下半疊在 1px 灰線上會比上半重(深色灰階 99 對 71、淺色 197 對 217;主色不透明,沒有這個問題)。下半 1px 畫淡一點,疊完等於上半 —— 跟 SegmentedControl、FieldControlGroup 共用的那條線同一種做法:只調顏色,不用遮罩、不換成不透明的 `--border-opaque`(在卡片上會比別的框暗)。算法見 `tabs.tsx`;閘:`scripts/gates/browser/agent-message-overflow-invariant.mjs` J 段。

**色 token = `--divider`(neutral-4)而非 `--border`(neutral-5)**(2026-05-18 改 per user verbatim「我認為應該把 tabs 的下底線統一改成是 divider 色吧?」+「做」approval):tabs 進 header 時底線就是 chrome separator,要跟 Dialog / Sheet / Popover / Sidebar header 的 `border-b border-divider` 同色,不同會視覺斷裂(`color.spec.md`「T-junction connectivity 原則」);2px primary 疊在 1px divider 上對比仍清楚。

---

## 出現在 Dialog / Sidebar / 任何 header

Tabs 進 header 只走 `tabsSlot`(不得寫進 header 的 children),**視覺上只有一條線**:**header 退讓**(給了 `tabsSlot` 就自動移除自己的 `border-b`)、**Tabs 接管**(灰線見「TabsList 容器寬度」)。誰擁有這條線、左右內距怎麼注入、各標頭家族配哪一檔 → `patterns/header-canonical/header-canonical.spec.md` W1 / W2 / W3。

- **為什麼由 Tabs 畫**:separator 與 active indicator 是同一個 TabsList 的狀態邊界。GitHub Primer、Ant、Mantine 同做法([來源](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/internal/components/UnderlineTabbedInterface.module.css#L14)、[來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L417-L431)、[來源](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/packages/@mantine/core/src/components/Tabs/Tabs.module.css#L161-L171));Material UI 由 parent 畫,本 DS 不採([來源](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/docs/data/material/components/tabs/demos/basic/BasicTabs.tsx#L46))。
- **Size**:見「Size」表(header 內 `sm`、直接取代 chrome header 用 `lg`)。
- **上間距**:`TabsContent` 放在 body 內時歸零,見「TabsContent 與 TabsList 間距」。

---

## 狀態

DS 詞彙 **selected**（持續選中）；Radix DOM attr 為 `data-state="active"`（primitive 命名，不改寫）。

| State | 視覺 |
|---|---|
| selected | `text-foreground` + `font-medium` + 底部 2px `bg-primary` 底線（semantic.css 選中規則；2026-07-06 原記拍板持續選中站 base(查無原話 —— 2026-12-19 改標 AI 推導,BL-269)，Ant inkBarColor = colorPrimary 同款）([來源](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/tabs/style/index.ts#L1132)) |
| 未選 | `text-fg-secondary` + `font-medium`（與 selected 同 weight，差異僅文字色 + 有無底線，非 weight）、無底線；hover 時文字色轉 `text-foreground`,**瞬間**切換、不過渡(`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色,待辦總帳 L9)。選中切換時的底線換色(`after:transition-colors`)是「選中移動」,不是滑過,保留過渡 |
| disabled | `text-fg-disabled`(選中的那一個也是)；無 hover 色變化；沒選中的無底線,選中的留 2px 灰底線 `bg-border`(只在整排都停用、或產品自己控制時出現,見下面「目前的分頁被停用時」)；`cursor-not-allowed`；不接受鍵盤 focus |
| focus-visible | 內描邊 `focus-visible:not-data-pointer-focus:focus-ring-inset`(tab 高 = 分頁列高,上下淨空 0 → 往內;`focus-canonical.md`「問題二」);框內緣離字 2px(trigger 左右各一個焦點框的位置,見「寬度行為」→「焦點框不壓字」,2026-11-27);鍵盤導覽(左右箭頭)由 Radix 原生處理 |

### 目前的分頁被停用時

例:工作區設定停在「帳單」,身分被改成一般成員。協調者提案三點,使用者 2026-12-25 同意並要求這一版做,原話「在這版改好，並確保所有修正都不會改壞既有原本好的東西且確保是最佳實務」:

1. **還有別的可用 → 自動換到畫面上第一個可用的分頁**,同一格畫面就換好。一開始 `defaultValue` 就停用時,第一次畫就是換好的那一頁。
2. **產品自己控制(傳 `value`)時不替產品換**,只在開發模式提醒一次(`tabs/controlled-value-disabled`)。產品要在停用它的同時改 `value`。產品還沒換的那段時間,停用的那一頁照第 3 點的樣子:字與底線都是灰的,不是藍底線。
3. **整排都停用時留在原本那一頁,字與底線都變灰**。底線留著,才看得出內容是哪一頁的。

細節【AI 推導】:

- **換頁會呼叫 `onValueChange`**,換一次通知一次,產品的網址與紀錄才跟得上。一開始就換的,掛載後通知。
- **被換掉那一頁的內容會卸載**,正在填的東西會消失。內容不能丟的情境請由產品自己控制(傳 `value`),先存或先問再換。
- **焦點**:原本在停用的那個分頁、在它的內容、或在內容打開而跟著收掉的浮層裡 → 移到換到的分頁,讀屏會念它(分頁放在對話框、側板裡也一樣);焦點在別處 → 不搶,也不另外播報。產品自己控制時,產品換了 `value` 才照同一條接;沒換的不動。
- **不會自己換回去**:原本那一頁恢復可用後,停在換到的那一頁。
- **不在範圍**:沒給 `defaultValue` 照舊什麼都沒選;目前的分頁整個被移除,見「A11y 預設」的「刪掉分頁」。
- 分頁包在產品自己的元件裡一樣會換;但一開始就停用時,停用那一頁的內容會先掛載再卸載(畫面看不到,它的 effect 會跑)。

**出處**(各家發佈的 npm 套件原始碼;[W3C APG Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) 沒有寫這個情況):

| 誰 | 一開始就停用 | 選中之後才停用 |
|---|---|---|
| WordPress `TabPanel`([@wordpress/components 45.2.1 原始碼](https://unpkg.com/@wordpress/components@45.2.1/src/tab-panel/index.tsx),註解「Handle the currently selected tab becoming disabled.」那一段) | 換到第一個可用的 | **換到第一個可用的**,會通知產品 |
| Base UI([@base-ui/react 1.10.0 原始碼](https://unpkg.com/@base-ui/react@1.10.0/tabs/root/TabsRoot.mjs)第 143–213 行) | 指定的預設頁停用時刻意留著(註解「An explicit defaultValue can intentionally point at a disabled tab on mount.」);沒指定預設頁時,選第一個可用的 | **換到第一個可用的**,會通知產品;受控時不替產品選 |
| WordPress `Tabs`(同一個套件,較新) | 沒指定預設頁時,選第一個可用的 | 不換。[27.6.0 的原始碼](https://unpkg.com/@wordpress/components@27.6.0/src/tabs/index.tsx)有同一句註解那一段:會換,受控時不替產品選;45.2.1 已拿掉 |
| React Stately 3.52.0 [`useTabListState` 原始碼](https://unpkg.com/react-stately@3.52.0/dist/private/tabs/useTabListState.js) | 沒指定預設頁時,選第一個可用的 | 不換 |
| Ariakit 0.4.19 [`tab-store` 原始碼](https://unpkg.com/@ariakit/core@0.4.19/esm/tab/tab-store.js) | 沒指定預設頁時,選第一個可用的 | 不換 |
| Radix Tabs(本元件的底) | 不處理 | 不換 |

「選中之後才停用就換」查到 WordPress `TabPanel` 與 Base UI([原始碼](https://unpkg.com/@base-ui/react@1.10.0/tabs/root/TabsRoot.mjs))兩家,不是各家一致;指定的預設頁一開始就停用時,Base UI 刻意留著,跟本元件不同。採用的依據是上面那三點。

**同類元件**:

| 哪裡 | 有沒有同樣的問題 |
|---|---|
| ⌄ 面板、尾端插槽、AppShell 右側面板與 Dialog 標頭裡的分頁 | 都是這一個元件,一起修好 |
| 直式分頁 | 還沒做,收到也當橫的(「內部結構」) |
| Calendar 的檢視切換 | 沒有:`view` 停用時 Calendar 自己改畫預設檢視,並提醒 |
| SegmentedControl | 不自動換:它的值會進表單或篩選條件,替使用者改值會送出沒選過的東西。要切整塊畫面用 Tabs |
| AI agent 面板、DataTable | 沒有自己的分頁;產品放進去的是 Tabs |

---

## Badge 與 loading 的邊界

- **Badge 在 tab 上**傳達「這個 view 底下有多少」（內容總數或待處理，等級見上方 `badge` 那一條），未選中時仍應顯示（否則使用者不知道該切過去）
- Tab **沒有 loading 狀態**——載入的是 content 區，不是 tab 本身
- Disabled tab **不應**同時有 badge（語意矛盾：「有待處理但你不能看」）

### 補充邊界案例

- **Empty(no tabs)**:0 個分頁不畫 —— consumer 條件性不渲 `<Tabs>`,不渲空 TabsList;只剩一個分頁的規則見「禁止事項」第一條(固定分頁組至少兩個;有尾端新增入口的至少一個,2026-11-29)。
- **Empty content panel**:tab 切到沒內容的 view 時,content panel 應渲 `<Empty>` 引導 user(對齊 empty 元件的 page-empty pattern)— 由 consumer 決定,Tabs primitive 不獨立處理。
- **Disabled tab 鍵盤行為**:Radix Tabs 自動 skip disabled tab(`←/→` 不停留),focus 跳到下一個可用 tab。
- **極長 label**:trigger `whitespace-nowrap`,不換行、不截斷;整列放不下是 TabsList 的事(「Overflow 模式」),不截單一 trigger。
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。scroll edge / arrow 的 LTR 實作細節不另立 owner。
- **Dark mode / density**:深色由語意色處理;高度跟密度走(`--tab-height-*`,見 Size)。

---

## 禁止事項

- ❌ **固定分頁組至少兩個;有尾端新增入口的分頁組至少一個;0 個不畫**(2026-11-29 改寫)——固定的分頁組只剩一個 tab 沒有切換語意,應直接顯示內容;分頁是使用者自己建的、尾端有「+」(`endContent`)時可以只剩一個:「+」還在,看得出這裡能再建(下游產品「至少要有一個檢視,剩最後一個時不能刪」)。依據:user 2026-11-29 核准「「1 可以、2 乙」」(1 含「有尾端插槽時可只剩一個分頁」);Carbon 原文「There are always at least two tabs in non-dismissible tab groups and at least one in dismissible tab groups.」([來源](https://carbondesignsystem.com/components/tabs/usage/))
- ❌ 不得用 Tabs 做表單單選（值會跟著表單送出）——改用 SegmentedControl（判準見「Tabs 與 SegmentedControl 的分界」）
- ❌ 不得用 Tabs 換到別的對象或別的主功能——改用 navigation（判準與沒有側欄時的例外見「何時不用」）
- ❌ Trigger `startIcon` 不得超過一個
- ❌ **同一組 Tabs 內 `startIcon` 全有或全無**(2026-05-18 加;user 抓到截圖裡同一組 tabs 圖示混用)——禁止「總覽無 icon / 成員 + 通知 + 設定 有 icon」這種視覺重心散亂的混用。Scope **限縮 `startIcon`** — `endIcon`(badge / chevron-down 等狀態 indicator)可獨立判斷,因屬狀態 affordance 非語意 label icon
- ❌ `endIcon` 不得放動詞性 icon（Download、Trash2）——tab 是視圖切換，不是觸發動作
- ❌ 標頭底線與分頁底線不得同時出現(`patterns/header-canonical/header-canonical.spec.md` W1)
- ❌ 不得把 trigger 改成等分 / 撐滿——需要等寬改用 SegmentedControl（理由見「寬度行為」）
- ❌ Trigger 不得使用 `border-b-2` 實作 selected underline——會疊成雙線（見「Underline 與 TabsList border 的視覺關係」）
- ❌ 不得自行改寫 Radix Tabs 的 `role` / `aria-*` 屬性

---

## Anatomy story 結構

Tabs anatomy 採 DS 標準結構:

- `Overview` —— 預設視覺概覽
- `Inspector`(`元件檢閱器`)—— 互動式 prop 試玩(`size` × `overflow` × `value` 即時切換),對齊全部同類元件「單組合即時試玩 prop」的 DS 慣例
- 標準 `SizeMatrix` / `ColorMatrix` / `StateBehavior`(selected / hover / disabled)—— 結構性對照,呈現 underline / selected border 與 TabsList border 的視覺關係(見「Underline 與 TabsList border 的視覺關係」段),單組合 Inspector 無法並列呈現
- 「tabs 放不下時怎麼處理」(選單 / 捲動)在展示 `OverflowMenu` 並排操作,規格頁不另開對照
- 間距 token 對照在 `SizeMatrix` 第二節「三種尺寸共用的間距」
- `Accessibility`(`無障礙`)—— Radix tabs a11y 預設摘要 + Keyboard 行為對照(詳「A11y 預設」段)

---

## 相關

- SegmentedControl（`segmented-control.spec.md`）——局部內容或一個設定值的切換(怎麼分見「Tabs 與 SegmentedControl 的分界」)
- Button `pressed`（`button.spec.md`）——單一按鈕的 on/off toggle
- item-layout pattern（`item-anatomy.spec.md`）——gap-2 slot 間距的來源
- Accordion（`../Accordion/accordion.spec.md`）——多段獨立收合（非互斥切換）

## A11y 預設

**ARIA / Pattern**:繼承 Radix `tabs` primitive a11y 預設(role / aria-* / 鍵盤導覽)。詳 [Radix Accessibility docs](https://www.radix-ui.com/primitives/docs/components/tabs#accessibility)。

**Keyboard 行為**:

- Tab — 進入 TabList
- ←/→ — 切 tab,到頭繞回(Radix `loop` 預設 `true`,本元件沒有改;哪些元件繞回、哪些停住 → `../../../ds-canonical/references/keyboard-model-canonical.md`「套到本 DS」)
- Home/End — 第一 / 最後 tab
- Enter / Space — activate
- 開了拖曳排序(`enableReorder`)時:Ctrl+Shift+Page Up / Page Down — 把焦點所在的分頁往左 / 往右移一格(上面幾個鍵不變;見「拖曳排序」)

**Focus**:Tabs 為內嵌導覽,不困住焦點(無 focus trap);Radix `tabs` primitive 以 roving tabindex 管理 tab 之間的鍵盤移動(整組 tabs 為單一 tab stop)。選中 tab 與 TabsContent 各有 focus-visible 焦點框(tab 內描邊 `focus-ring-inset`,TabsContent 走全域外描邊;幾何見 `focus-canonical.md`「框怎麼畫」;2026-09-09 兩處訂正的舊寫法 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

**浮層關掉還回來的焦點不切換分頁**【AI 推導】:在沒選中的分頁上按右鍵,用 `Esc`、選單項或捲動關掉,或關掉從選單開的對話框,焦點照規則還給那顆分頁(`../ContextMenu/context-menu.spec.md`「A11y 預設」),選中的不變、不發 `onValueChange`。之後從那顆分頁開始,`←` / `→` 照平常切換,`Enter` / 空白鍵選它;`Tab` 離開再回來停在選中的那一顆(滑鼠點過分頁或它開的選單之後也一樣)。刪掉的是**沒選中的**分頁(從選單、「✕」,或關掉選單後按 `Delete`),焦點接到隔壁,選中的一樣不變;刪掉的正是選中的那一顆,照下一段。

**刪掉分頁**【AI 推導】:
- **選中的換到哪**:選中的分頁原本在、後來被拿掉,產品沒有同時改選別的 → 選隔壁(下一顆能用的,沒有就上一顆;整批換成另一組分頁、隔壁也不在了,就選第一顆能用的),不管焦點在哪,手動切換(`activationMode="manual"`)也一樣,內容不會空白。`onValueChange` 通知一次;產品自己控制(傳 `value`)時換不換由產品。拿掉的是沒選中的 → 不換。**產品在自己的 effect 裡才改選別頁**:最後照產品的,但會先通知一次隔壁。要省掉那一次,在拿掉它的同一次更新裡改 `value`。
- **不選的兩種**:當時一顆都不剩(整排清空再填回來,例:重新載入)、選中的那一顆還沒載入。
- **焦點**:分頁被拿掉時焦點在它、它的 `inlineAction`(「⋯」、「✕」)、它的內容,或從這些地方開的浮層裡 → 接到下一顆分頁,沒有下一顆就上一顆(`../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」);在別處 → 不搶。晚一點才拿掉(等伺服器回應)也一樣,產品不用自己叫 `focusAfterCollectionRemoval`;同一刻拿掉而且叫了,就照它的落點。
- **前例**:React Aria([Tabs](https://react-aria.adobe.com/Tabs))的 `useTabListState` 在選中的那一顆從清單裡不見時也自己選別的、不看焦點([@react-stately/tabs 3.8.0 原始碼](https://unpkg.com/@react-stately/tabs@3.8.0/src/useTabListState.ts)第 43–52 行,註解「Ensure a tab is always selected (in case no selected key was specified or if selected item was deleted from collection)」)。不同的兩點:它選第一個能用的,這裡選隔壁(跟焦點接到同一顆);它受控時不替產品選,這裡會通知。

**驗證**:Tabs 元件**自身結構** axe 0 critical(nested-interactive + aria-required-children 皆已修,2026-07-18 實測);逐一 activate 每個 trigger 後,其 `aria-controls` 必解析到同 value 的已掛載 `TabsContent` panel。
**非-Tabs-結構例外**:story 內 demo 內容的 color-contrast / DataTable 巢狀(appshell story)非 Tabs 元件 own,屬各自 owner;trigger ↔ panel 的 IDREF 完整性則是 Tabs composition contract,不得列為外部例外。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `accordion.spec.md`
- `button.spec.md`
- `carousel.spec.md`
- `context-menu.spec.md`
- `header-canonical.spec.md`
- `item-anatomy.spec.md`
- `segmented-control.spec.md`
- `sidebar.spec.md`
- `sortable-list.spec.md`
- `steps.spec.md`
