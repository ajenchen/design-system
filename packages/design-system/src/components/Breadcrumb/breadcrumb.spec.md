---
component: Breadcrumb
family: composite
variants: {}
sizes:
  sm:
    when: "Dialog / panel / drawer 內;text-body(14)+ icon 16,標題照容器自己的(Dialog / Sheet 16,header-canonical.spec.md「5. Title typography」)。對齊 BREADCRUMB_TEXT_CLASS.sm + BREADCRUMB_ICON_SIZE.sm(breadcrumb.tsx)"
    world-class: ["Ant Design Breadcrumb"]
  md:
    when: "預設 — 頁首裡(標題 16,同上)或內容區大標題上方(配 text-h3(24));text-body(14)+ icon 16"
    world-class: ["Ant Design Breadcrumb default", "MUI Breadcrumbs", "Polaris Breadcrumbs"]
  lg:
    when: "Detail page hero / landing;text-body-lg(16)+ icon 20,建議配 text-h2(32)title"
    world-class: ["Carbon Breadcrumb", "Material 3 breadcrumb"]
traits:
  - hasInteractiveStates
  - hasSizes
  - isStructural
benchmark:
  - Ant Design Breadcrumb: github.com/ant-design/ant-design/tree/master/components/breadcrumb
  - MUI Breadcrumbs: github.com/mui/material-ui/tree/master/packages/mui-material/src/Breadcrumbs
  - Polaris Breadcrumbs: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Breadcrumbs
  - Carbon Breadcrumb: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Breadcrumb
---


# Breadcrumb 設計原則

## 定位

Breadcrumb 顯示「當前頁面在資訊階層中的位置」，同時提供快速回到上層的路徑導覽。
基於 shadcn/ui Breadcrumb 結構（https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/breadcrumb.tsx#L4-L40;原生 nav / ol / li 語意 + Tailwind；`asChild` 多型渲染用 Radix Slot，truncate Tooltip 與 collapse DropdownMenu 消費 DS 內部 Radix-based 元件），橋接設計系統 token。

**Breadcrumb 是「你在哪裡」的指示器，不是「你可以去哪裡」的選單**——反映當前路徑，不是全部可能路徑。

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

---

## 何時用

- **頁面深度 ≥ 3 層**的資訊階層導覽（專案 / 子專案 / 任務，組織 / 團隊 / 成員 / 設定）
- **檔案管理器類 UI**（folder 路徑）
- **電商多層分類**（Home / Electronics / Phones / iPhone 15）

### 和頁面標題怎麼放

**預設:頁首放麵包屑,末位就是頁名,主區不再放大標題**(`../AppShell/app-shell.spec.md`「主區只有一塊內容時,不在主區重複放標題與說明」)。要再放一個大標題也可以,不禁止;字級搭配與「兩處同字」見「Title-breadcrumb-end 同步 canonical」。沒有頁首的獨立頁,麵包屑在內容頂端、下面接標題。user 2026-12-22:「10-008預設乙，但消費者想要再補上大標題也不限制吧？」

## 何時不用

下表是**預設建議**(沒有特別理由時這樣做),不是禁令;產品可依情境調整(user 2026-12-01 原話「然後認為不該限制的就不要禁止」,全文見待辦總帳 `governance/backlog/items.json` BL-160)。

| 場景 | 改用 | 原因 |
|------|------|------|
| 頁面結構只有 1–2 層(含只有一層的頁) | 標題 + 返回鈕(對話框欄裡 = `DialogPaneHeader onBack`,`../Dialog/dialog.spec.md`「欄內標頭」) | 層數少時 Breadcrumb 的導覽價值低 |
| 切換**平行** view（非階層）| `Tabs` | Breadcrumb 表達的是 parent-child 關係 |
| 主導覽 | `Sidebar` / top nav | Breadcrumb 反映當前位置，不是全局導覽 |

## 近親元件分界

| vs | 差異軸 | 何時用 Breadcrumb |
|---|---|---|
| **Tabs** | Tabs 平行視圖切換;Breadcrumb 階層位置 indicator | 表達「我在 A → B → C 的 C」 |
| **Steps** | Steps 是順序流程進度;Breadcrumb 是樹狀階層位置 | 非進度,而是 nested resource path |
| **Sidebar nav** | Sidebar 是全局導覽 chrome;Breadcrumb 是 content header 內 inline path | 局部位置 anchor,不取代全局 nav |
| **Link / page header** | Link 是單一導覽動作;Breadcrumb 是 parent-chain 完整路徑 | 路徑 ≥ 3 層需要可逐層回上 |

Breadcrumb 是 page header 內的階層定位提示，不取代承載全域與跨區導覽的 sidebar。

---

## 內部結構

```
<nav aria-label="麵包屑">
  <ol>
    <li>  BreadcrumbItem
      <a> BreadcrumbLink   ← clickable, 可回到上層
    </li>
    <li role="presentation" aria-hidden="true"> BreadcrumbSeparator (ChevronRight)
    </li>
    ...
    <li>
      <span role="link" aria-disabled="true" aria-current="page"> BreadcrumbPage  ← 當前頁面, 不可點
    </li>
  </ol>
</nav>
```

### 元件家族

| 元件 | 語意 | HTML |
|---|---|---|
| `Breadcrumb` | 整個 nav 容器 | `<nav aria-label="麵包屑">`(讀屏名稱:`aria-label` prop → I18nProvider `breadcrumb.navigation` → 預設「麵包屑」)|
| `BreadcrumbList` | items 清單 | `<ol>` flex row |
| `BreadcrumbItem` | 單一項目容器 | `<li>` |
| `BreadcrumbLink` | 可點擊路徑項（非當前）| `<a>` 或 Slot（支援 `asChild` 給 router Link）；沒有 `href` = `<span>`（「邊界案例」）|
| `BreadcrumbPage` | 當前頁面（非 clickable）| `<span role="link" aria-disabled="true" aria-current="page">` |
| `BreadcrumbSeparator` | 項目間分隔 | `<li role="presentation">` + `ChevronRight` icon |
| `BreadcrumbEllipsis` | 省略中間路徑的 `⋯`（可點擊展開折疊路徑）| `<button type="button" aria-label="顯示折疊路徑">` + `MoreHorizontal`（消費 `ItemInlineActionButton` primitive，作為 DropdownMenuTrigger）|

---

## 視覺 Token

| Slot | Token | 原因 |
|---|---|---|
| 基底字體 | sm / md `text-body` (14px);lg `text-body-lg` (16px) | navigation 尺度的標準 |
| 間距（items 之間，含 separator）| `gap-1` (4px) | 緊湊節奏，符合 breadcrumb 密集流動感（`breadcrumb.tsx` BreadcrumbList `<ol>`）|
| **`BreadcrumbLink`（可點擊）預設** | `text-fg-secondary` | neutral-8, 提示「可互動但非焦點」 |
| **`BreadcrumbLink` hover** | **`text-primary-hover`** | 藍字,**瞬間切換不做過渡**(owner = `tokens/motion/motion.spec.md`「hover 回饋不做過渡」,2026-09-26 由底色延伸到字色),明確回饋「點這個會有動作」 |
| **`BreadcrumbPage`（當前）** | `text-foreground`（不加粗）| neutral-9 深色區分於 fg-secondary 的 links，但**不加粗**——加粗會讓 breadcrumb 最右端視覺過重，破壞「你從哪來 → 你在這」的流動感 |
| **`BreadcrumbSeparator`** | `text-fg-muted` + `ChevronRight`,尺寸消費 `BREADCRUMB_ICON_SIZE`(`breadcrumb.tsx` SSOT,對齊 `uiSize.spec.md` Icon Size Tier)| 視覺降噪,separator 不搶焦點 |
| **`BreadcrumbEllipsis`** | `text-fg-muted` + `MoreHorizontal`,消費 `ItemInlineActionButton` 固定 `size="md"`(不隨 BreadcrumbList size 變化)| 尺寸 SSOT 在 `inline-action.spec.md` 尺寸表;固定 md 的理由詳 `breadcrumb.tsx` |
| **`BreadcrumbLink` / `BreadcrumbPage` `startIcon`** | `<Icon size={BREADCRUMB_ICON_SIZE[size]} aria-hidden />` | 首項可放 Home icon,讓使用者一眼認出根層級。Consumer 只傳 `LucideIcon`,DS 統一管 size 消費 BREADCRUMB_ICON_SIZE SSOT — 對齊 `uiSize.spec.md` Icon Size Tier,**禁 consumer 傳 size prop**(避免寫死 drift)。`asChild`(router Link)一樣用它:DS 把圖示畫進連結元素、排在字前面;不要把圖示放進連結的字裡(截斷層是一整塊,svg 會自成一行)|

## 對齊既有設計語言

- **色彩三階層**（fg-secondary → foreground / primary-hover → fg-muted）跟 MenuItem / Tabs trigger / SegmentedControl 的三階層結構一致：**次要 → 主要（或 hover 強調） → 弱化**
- **`primary-hover` 在 Breadcrumb 的用法是「互動時文字變藍」**——屬於全系統「瞬時互動高亮」色彩語言（連結 hover 換色 canonical 同族，`primary-hover` = 瞬時態專用階）。注意與「持續選中」分軌：選中規則（Tabs underline / Chip / SegmentedControl selected）自 2026-07-06 起(原記拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)用 primary **base**（semantic.css「選中狀態」段 SSOT）——瞬時弱、持續強
- **分隔 icon 用 `ChevronRight`**（不用 `/` 字元）對齊 Button `endIcon` 的「方向指示」icon 選擇

---

## 互動狀態

### `BreadcrumbLink`
- **Default**：`text-fg-secondary`
- **Hover**：`text-primary-hover`（原記「使用者要求的核心互動」,查無原話 —— 2026-12-19 改標 AI 推導,BL-269）
- **Active/Click**：瀏覽器原生 `:active` 反饋，不特別覆寫
- **Focus-visible**：全域 `:focus-visible` 外描邊（往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」；元件不寫任何 class，對齊全系統 focus 規則）
- **Disabled**：通常 breadcrumb link 不會 disabled（如果需要，consumer 自己處理為 `BreadcrumbPage` 樣式）

### `BreadcrumbPage`
- 無互動狀態，只是 text。`aria-current="page"` 給螢幕閱讀器

### `BreadcrumbSeparator`
- 無互動。`aria-hidden`（語意分隔由 `<ol>` / `<li>` 結構承擔）

---

## Single-line + Overflow / 長路徑處理(2026-05-10 升級)

**Single-line canonical**:BreadcrumbList 預設 `flex-nowrap`,**不 wrap 到下一行**。路徑過長走中段折疊,非 multi-line wrap；如此保留單一由左至右的 ancestry scan path。

路徑超過 4 項(`maxItems`)就**折疊中段**:

```
首頁 › ⋯ › 權限設定
```

**自動折疊**:用 `items` 或手寫子項都一樣 —— `maxItems`(**default 4**,user-tuned)+ `itemsBeforeCollapse`(default 1)+ `itemsAfterCollapse`(default 1)。折疊保留 root 與目前位置兩端，中段點 ⋯ 展開。要自己控制折哪幾項時才手放 `<BreadcrumbEllipsis>`,外包 `<DropdownMenuTrigger asChild>`。

**收進 ⋯ 的那一層,做的事跟展開時一樣**(2026-12-27):`BreadcrumbLink`(或 `asChild` 的連結元素)收到的事件與屬性整包帶進選單項 —— `onClick`、`target`、`preventDefault`、按著 Ctrl / ⌘ 開新分頁都照舊,選單跟著收起;產品自己包一層的連結(`<BreadcrumbItem><ProjectCrumb /></BreadcrumbItem>`)、外面多一層標籤的(`<span><BreadcrumbLink … /></span>`)也一樣,由選單項按裡面那一顆,滑鼠與 Enter 都是。只有麵包屑自己的樣子(`className`)不帶。展開時點不了的層(沒有 `href` 也沒有 `onClick`)在選單裡跟其他層長得一樣,點了只收起選單,跟展開時一樣不另外畫(「邊界案例」中段項無 `href`)。
- 同 Primer:選單項拿 `Breadcrumbs.Item` 的全部屬性([Breadcrumbs.js](https://cdn.jsdelivr.net/npm/@primer/react@38.50.0/dist/Breadcrumbs/Breadcrumbs.js))。Atlassian 逐一抄 `href`、`target`、`onClick` 三樣([ellipsis-popup.js](https://cdn.jsdelivr.net/npm/@atlaskit/breadcrumbs@17.8.6/dist/es2019/components/internal/ellipsis-popup.js)),其他的會漏,不跟。兩家都沒有點不了的層的專門畫法。
- 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` S-breadcrumb-collapsed

```tsx
<BreadcrumbList
  items={[
    { label: '組織', href: '/org' },
    { label: '產品團隊', href: '/team' },
    { label: '成員管理', href: '/members' },
    { label: '權限', href: '/permissions' },
    { label: '編輯角色' },  // 末位 → 自動 BreadcrumbPage(給了 href 也不會變成連結)
  ]}
  // maxItems={4}              // default
  // itemsBeforeCollapse={1}   // default
  // itemsAfterCollapse={1}    // default
/>
```

**Per-item width canonical(Phase B)— flex-shrink hierarchy**:

| Role(`data-bc-role`)| `flex-shrink` | 行為 |
|---|---|---|
| `root`(首位)| **3** | 縮最積極(root context 可弱化)|
| `middle`(中段)| **2** | 次積極 |
| `current`(末位 / BreadcrumbPage)| **1** | 最後縮(a11y current page anchor)|
| `ellipsis`(BreadcrumbEllipsis 包裝)| **0** | 永遠完整顯示 ⋯ |
| `BreadcrumbSeparator` | **0** | 永遠完整(否則 path 視覺斷裂)|

**Compositional 手動 ellipsis 注意**:compositional path 按位置自動分派 role(first=root / last=current / 其餘=middle,`breadcrumb.tsx` `cloneWithRole` 尊重顯式 role),手動 `<BreadcrumbItem><BreadcrumbEllipsis/></BreadcrumbItem>` 需顯式傳 `role="ellipsis"` 才拿到 shrink:0(否則按位置拿 middle / shrink:2);declarative `items` 與自動收合路徑由元件自動標 `role="ellipsis"`。

**為何 flex-shrink hierarchy 不用 fixed max-width**:容器寬或項目少時各項照自然寬,**不浪費剩餘空間**;容器窄時照上表的先後縮(`root` 也會截斷,不是 `shrink-0`)。每項最窄 24px(1.5rem),放不下的字截斷 + Tooltip 補完整文字。

**跟別的東西排在一起**(跟標題同一排、靠右、置中、直排靠一側):整條照分到的寬截斷、不凸出外層(每一層都縮到 24px 還放不下時除外)。同一排誰先讓照 `../../patterns/action-bar/action-bar.spec.md`「七、空間不足時的降級」:旁邊寫 `flex-1` 加下限的(標題、搜尋框)先縮到下限,麵包屑才截;依內容寬的跟麵包屑照比例一起讓。要麵包屑填滿剩下的寬,`Breadcrumb` 寫 `flex-1`、旁邊的標題就不要也撐開【AI 推導 2026-12-27】。閘 `scripts/gates/browser/overflow-reveal-selected-invariant.mjs`(`beside` 組)。

**Truncate-on-overflow + tooltip canonical**(消費 Tooltip「資訊補救」canonical,見 `tooltip.principles.stories.tsx`):
- 每 BreadcrumbLink / BreadcrumbPage 內部 wrap `<TruncatedText>`(`../../patterns/element-anatomy/truncated-text.spec.md`)— 與 DataTable 格、Tag 的截斷同一個 primitive(偵測機制詳 `breadcrumb.tsx`)
- 一項裡並排兩塊以上、其中有標籤時(例:`<span>#12</span><span>北區</span>`)不自動包:它們是連結的直接子元素,中間 8px(`gap-2`)由連結給;要截斷就在連結裡自己放 `<TruncatedText>`。`items` 寫法照舊包。
- 只在實際 truncate 時才顯 Tooltip — 沒被截斷不顯
- 點提示不算點連結(`href` 與 `asChild` 同一條):不換頁、不觸發它的 `onClick`

世界級對照:
- **Material UI**:`maxItems=8` declarative auto-collapse(`maxItems = 8`,https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Breadcrumbs/Breadcrumbs.js#L90;no per-item width rule)
- **Atlassian**:中段 ⋯ + dropdown(@atlaskit/breadcrumbs 17.8.6 新版在 `platform_dst_breadcrumbs-refresh` 旗標下,⋯ 用 `DropdownMenu`,https://cdn.jsdelivr.net/npm/@atlaskit/breadcrumbs@17.8.6/dist/es2019/components/internal/ellipsis-popup.js)
- Per-item width(flex-shrink hierarchy)無世界級 source 可考(**unverified**)— 本 DS 自有設計,依據詳上方「為何 flex-shrink hierarchy 不用 fixed max-width」

## Title-breadcrumb-end 同步 canonical(2026-05-10 新增)

主區要不要放大標題見「何時用」的「和頁面標題怎麼放」;放了就照這裡。

**Breadcrumb 末位 `<BreadcrumbPage>` 文字 = page title `<h2>` / `<h3>` / `<h4>` 內容**。兩處必共享同一頁面 identity，禁止同頁出現兩個互相矛盾的名稱。

具體 pairing(per BreadcrumbList size):
- `size="sm"` + 末位 `<BreadcrumbPage>X</BreadcrumbPage>` + `<h4>X</h4>` 同字
- `size="md"`(default)+ 末位 `<BreadcrumbPage>X</BreadcrumbPage>` + `<h3>X</h3>` 同字
- `size="lg"` + 末位 `<BreadcrumbPage>X</BreadcrumbPage>` + `<h2>X</h2>` 同字

**為何同字重複**:breadcrumb 末位是 a11y 階層 navigation 階梯末端(`aria-current="page"`);title h2/h3/h4 是同字**視覺大字 emphasis**。兩者各司其職:小字 breadcrumb 提供路徑 context,大字 title 提供 page identity。同 SSOT 兩 view。

**禁止**:breadcrumb 末位用 `BreadcrumbLink`(parent path)、只靠 title 顯示目前頁 —— 末位就不等於 title 內容,也違反「禁止事項」的「最後一項不可是 `BreadcrumbLink`」。

**同族**:側欄選中項 ↔ 頁面標頭也是同字,規則與例外住 `../Sidebar/sidebar.spec.md`「選中項的字 = 那一頁標頭的字」,本段不重述。

---

## 邊界案例

- **空值**:`items={[]}` 渲染空容器、空 label 渲染空節點(元件皆不 guard)— 沒有項目時 consumer 應條件性不渲染
- **組合寫法的 Fragment 與條件渲染**:`BreadcrumbItem` 可以用 Fragment 包(`map` 出「項目 + 分隔」成對的寫法),也可以條件渲染;DS 攤平後只認 `BreadcrumbItem`,分隔照自己的規則重排(`../../lib/flatten-children.ts`)
- **中段項無 `href`**:declarative mode 僅末位自動轉 `BreadcrumbPage`;中段項無 `href` 仍渲染 `BreadcrumbLink`,輸出 `<span>`(長相不變,不可 focus / 不可導覽;2026-12-22 起,產品端回報;組合寫法 `<BreadcrumbLink>` 不給 `href` 同)。只給 `onClick` 鍵盤到不了 —— 要能點就給 `href`,或用 `asChild` 放自己的 router Link
  - 為什麼不輸出沒有 `href` 的 `<a>`:它聚焦不了,DOM 的 `tabIndex` 卻讀到 0。對話框的焦點鎖(Radix FocusScope)用 `tabIndex >= 0` 找第一個與最後一個可 Tab 的元素([react-focus-scope 1.1.7 index.mjs](https://cdn.jsdelivr.net/npm/@radix-ui/react-focus-scope@1.1.7/dist/index.mjs) `getTabbableCandidates`),把它當成第一個 → 走到最後一欄按 Tab 要繞回它、放不上去,焦點停住
  - 報讀不變:沒有 `href` 的 `<a>` 本來就不是連結(HTML 規格:「If the a element has no href attribute, then the element represents a placeholder for where a link might otherwise have been placed」,<https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-a-element>),報讀只念文字,與 `<span>` 相同;不加 `role="link"`(那是當前頁 `BreadcrumbPage` 的語意)
  - 世界級同:有 `href` 才輸出連結,否則 `<span>` / 純文字 —— Ant Design([useItemRender.js](https://cdn.jsdelivr.net/npm/antd@6.6.6/es/breadcrumb/useItemRender.js))、React Aria Components([Link.tsx](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/src/Link.tsx#L102))、Carbon([BreadcrumbItem.tsx](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Breadcrumb/BreadcrumbItem.tsx#L96-L106));Fluent UI v8 只給 `onClick` 也算連結([Breadcrumb.base.js](https://cdn.jsdelivr.net/npm/@fluentui/react@8.125.11/lib/components/Breadcrumb/Breadcrumb.base.js)),本 DS 不跟
  - 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-breadcrumb-no-href
- **Loading / Error**:本元件無 loading / error state — 純 sync 展示元件;async 路徑載入時 consumer 以 Skeleton 取代整條(對齊 Steps 同類處理),路徑解析失敗的降級由 consumer own
- **多語言長字串**:truncate 為 CSS 字元級裁切,不分語言(中英同規則),完整文字由 Tooltip 補(見 truncate canonical)
- **RTL**:不支援；全域 LTR-only compatibility contract 見 `packages/design-system/README.md#compatibility-matrix`。separator / hierarchy 不在本檔另立支援決策。

---

## 禁止事項

- ❌ **不用 `/` 字元作分隔**——用 `ChevronRight` icon。`/` 是文字字元，跟文字對齊不穩、顏色綁 text、screen reader 會讀出「斜線」
- ❌ **最後一項不可是 `BreadcrumbLink`**——最後一項代表當前頁，無處可點。必須用 `BreadcrumbPage`
- ❌ **Breadcrumb 不做頁面切換動作的「back 按鈕」**——back 的語意是「上一步瀏覽歷史」不是「上一層階層」，兩者目的地可能不同（從搜尋結果直接進深層頁時，back 回搜尋結果＝歷史，breadcrumb 上一層回 parent＝階層）。Back 用 Button 或瀏覽器原生
- ❌ **不得在 Breadcrumb 裡嵌入複雜互動元素**（dropdown、search、avatar picker）——使用者對 breadcrumb 的心智模型是「每個節點都是回上層的連結」，混入查詢 / 選擇功能會打斷路徑掃讀，breadcrumb 就變成 nav bar（`BreadcrumbEllipsis` 展開折疊路徑的選單屬路徑導覽本身、是本 spec 既定 canonical，非此禁令範圍——禁令指 consumer 自嵌的業務 dropdown / search）
- ❌ **不得覆寫 `BreadcrumbLink` 的 hover 色彩**——`primary-hover` 是全系統的「互動高亮」canonical，覆寫破壞語言一致性
- ❌ **不得把 Breadcrumb 拿來當 sidebar 或 top nav 替代**——breadcrumb 只顯示當前路徑，不展示 sibling 選項
---

## anatomy story 結構

互動 `Inspector`(切 `size` / `showHomeIcon` / `pathLength` / `maxItems` / collapse 設定,即時看路徑深度 × 折疊行為)搭配 `SizeMatrix` / `ColorMatrix` 結構矩陣,完整覆蓋 collapse 策略 × size × 當前頁狀態的決策維度。

ColorMatrix 已建:展示 BreadcrumbLink / Page / Separator / Ellipsis 四種節點的 default / hover / focus 色彩矩陣,採 fg-muted → fg-secondary → foreground 的 DS 內部資訊階層。

---

## 相關

- `Tabs` — 切換平行 view 的導覽（不同層級的 problem，breadcrumb 是階層內，Tabs 是同層切換）
- `Button variant="link"` — 一般文字連結按鈕
- `Sidebar` — 主導覽（breadcrumb 用來補 sidebar 之外的「當前位置」資訊）
- 本檔修訂沿革(2026-11-16 撤回的五家對照)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段

## A11y 預設

**ARIA / Pattern**:結構為原生 HTML(nav + ol + li + a/span),a11y 來自原生 HTML 語意(`asChild` 用 Radix Slot 只合併 prop、不管理焦點 / ARIA / 鍵盤;truncate Tooltip 與 collapse DropdownMenu 各自帶自身 a11y)— 外層 `<nav aria-label="麵包屑">`(可經 `aria-label` 或 I18nProvider 換字)、當前頁 `<span role="link" aria-disabled="true" aria-current="page">`、分隔符 `aria-hidden`(不進無障礙樹)。對齊 [WAI-ARIA Breadcrumb pattern](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/)。

**為何當前頁加 `role="link" aria-disabled="true"`**:標成連結家族,螢幕閱讀器才把整條 breadcrumb 念成同一個連結序列;`aria-disabled="true"` 再告知不可操作。寫法同 shadcn/ui 的 `BreadcrumbPage`(https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/breadcrumb.tsx#L52-L58);WAI-ARIA APG 也允許 current 用 link + `aria-current`(https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/breadcrumb/breadcrumb-pattern.html#L46-L47)。

**Keyboard 行為**:

- Tab — 逐個 link 導覽
- Enter — navigate

**Focus**:聚焦時顯示焦點框;`BreadcrumbLink` 與 `BreadcrumbEllipsis` 按鈕（消費 `ItemInlineActionButton`）都吃全域 `:focus-visible` 外描邊（往外,幾何見 `ds-canonical/references/focus-canonical.md`「框怎麼畫」；元件不寫任何 class，對齊全系統 focus-visible canonical，見上方「互動狀態」段）。連結逐個依序成為 tab stop,不攔截焦點(無 focus trap — breadcrumb 是序列式導覽,trap 反而是無障礙 bug)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `app-shell.spec.md`
- `steps.spec.md`
