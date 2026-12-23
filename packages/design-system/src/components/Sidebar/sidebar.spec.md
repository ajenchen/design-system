---
component: Sidebar
family: 1
variants:
  default:
    when: "標準導覽 row — 參與 single-selection,fg-secondary → hover foreground / active neutral-selected"
    world-class: ["VS Code Activity Bar primary item(https://github.com/microsoft/vscode-docs/blob/7b97a834f5fd6d0a616fa64e3f6dd379367dd68f/api/ux-guidelines/activity-bar.md#L12)"]
  meta:
    when: "Section 底部命令 row(「Show more」「載入更多」「+ 新增專案」);font-normal + fg-muted,不參與 selection"
sizes:
  sm:
    px: 28
    when: "頁面內次導覽(整頁設定頁的分類)/ 緊湊空間;對齊 field-height-sm。對話框裡的分類導覽用預設 md(Dialog body 屬 md 檔,見 patterns/overlay-surface/overlay-chrome-sizing.spec.md「Size canonical」)"
  md:
    px: 32
    when: "預設 — 應用程式主導覽 row;對齊 TreeView / MenuItem 同 size 視覺無縫"
  lg:
    px: 36
    when: "重要主導覽(horizontal headroom 大)、icon-prominent workspace switcher"
traits:
  - hasVariants
  - hasSizes
  - hasInteractiveStates
  - isStructural
benchmark:
  - Ant Design Layout (Sider): github.com/ant-design/ant-design/tree/master/components/layout
  - MUI Drawer: github.com/mui/material-ui/tree/master/packages/mui-material/src/Drawer
  - Polaris Navigation: github.com/Shopify/polaris/tree/main/polaris-react/src/components/Navigation
---

# Sidebar 設計原則

> **Foundational SSOT rationale**(2026-04-24 approved,cap 800):
> Sidebar 有獨立 `sidebarMenuButtonVariants` cva(對齊 MenuItem 但獨立實作,同步風險見 `ds-canonical/references/item-anatomy-recipe.md`)+ 20+ Sidebar-specific features SSOT(Chrome header/footer 高度 / Collapsible / Icon 模式 / SidebarTrigger 位置 / 放不下時 / 持久化 / 快捷鍵 / Group 收合 / Single selection / Inline actions / Keyboard shortcuts),scope > 單一 MenuItem consumer。Full cva consume 提案經二次評估 declined(2026-04-24,詳 `governance/planning/row-primitive-consolidation.md.rejected.20260424.md`)— ROW_PADDING_BY_SIZE token SSOT 已是 practical best。

## 定位

**應用程式的主導覽外殼**——頁面固定的側邊導覽容器，支援展開 / 收合、放得下並排 / 放不下暫藏或左側浮層(在 AppShell 裡照 `../AppShell/app-shell.spec.md`「版面規則」)、扁平選單與階層樹兩種內容。

**實作基礎**：基於 Radix Collapsible + Radix Slot（shadcn Sidebar 模式改寫:Slot 見 [sidebar.tsx#L7](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L7)、可收合群組用 Collapsible 見 [sidebar.mdx#L342-L353](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/components/radix/sidebar.mdx#L342-L353)）+ 橋接 DS token。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Menu item layout」章節的 scanning-mode 規格。

**不是**：NavigationMenu（水平導覽）、Tabs（同層切換）、Command Palette（跨頁搜尋）、Sheet / Drawer（暫時性面板）。Sidebar 是**持續存在**的主骨架。

---

## 何時用

- **多頁 app 的主導覽**：左側 workspace + channel / project 清單(目的地多、要常駐可見)
- **需要在所有頁面持續存在的次導覽**：settings 頁的分類、文件的章節跳轉
- **workspace 切換 + 功能分組並存**：頂部 workspace switcher + 下方常用功能 + 底部 settings
- **需要展開 / 收合但不消失**：放不下時收成細列（icon bar），放得下展開完整 label

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 頁面頂部水平導覽（單頁品牌、行銷站、電商）| 自訂 Nav / NavigationMenu | Sidebar 專於垂直結構、持續存在 |
| 同層切換內容（總覽 / 成員 / 設定）| `Tabs` | Tabs 切換的是平行視圖，不是跨頁導覽 |
| 暫時性的側邊面板（看完就關的 detail pane；與主區並用 → `AppShellAside`）| `Sheet` | Sheet 可以被關閉消失，Sidebar 持續存在 |
| 跨頁搜尋 / 快速跳轉 | `Command`（Cmd+K palette）| Sidebar 是持久清單，Command 是即時查詢 |
| 少於 3 個頂層項目的 app | 頂部 tab bar 或直接頁面 | Sidebar 的視覺成本對小 app 過高 |

---

## 結構

```
SidebarProvider              ← 全域 context（open 狀態、cookie、快捷鍵）
  Sidebar                    ← 主容器（collapsible + side + viewportInsetTop）
    SidebarHeader            ← 頂部：logo、workspace switcher
    SidebarContent           ← 中間可捲動區
      SidebarGroup           ← 分組容器（可多個，純視覺分段）
        SidebarGroupLabel    ← 分組標題（icon 模式自動隱藏;SidebarGroupAction 渲染進它的列尾槽,與收合箭頭同槽）
        SidebarGroupContent  ← 放以下其中一種：
          │
          ├─ SidebarMenu           扁平選單（1 層、有限可列舉）
          │    SidebarMenuItem
          │      SidebarMenuButton   ← icon 模式下 consumer 應確保每個 item 有 icon（否則 collapsed rail 出現空槽；非元件強制）
          │      SidebarMenuBadge    ← 右側 badge
          │      SidebarMenuAction   ← hover 浮出的 action
          │
          └─ TreeView              階層樹（user data、任意深度）
    SidebarFooter            ← 底部：user menu、settings 觸發器
  SidebarTrigger             ← 展開 / 收合按鈕（放 sidebar 外，詳「SidebarTrigger 位置」段）
```

**不使用 shadcn 原版的 `SidebarMenuSub` / `SidebarMenuSubItem`**([sidebar.tsx#L640-L669](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L640-L669))——見下方內容形態規則。

---

## Size（sm / md / lg）— 透過 SidebarProvider 一次設定

如同在 `DropdownMenuContent` 統一設定選單列尺寸，側欄只需在 `SidebarProvider` 設定一次 `size`（預設 `"md"`）。`SidebarMenuButton`、`SidebarGroupLabel` 和 `SidebarMenuSkeleton` 未指定 `size` 時，都會繼承這個設定。

```tsx
<SidebarProvider size="lg">
  <Sidebar>
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {/* 這裡所有 button 自動繼承 size="lg",不用一個一個傳 */}
            <SidebarMenuItem>
              <SidebarMenuButton startIcon={Inbox}>Inbox</SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</SidebarProvider>
```

**個別覆寫**（少見）：若某個 button 特別需要不同 size，可在 `SidebarMenuButton` 傳 `size` prop 覆寫 context 值。

**Row geometry 對齊 item-layout**：sm/md/lg 三個 size 的 row height / text size / icon size 跟 `TreeView` / `MenuItem` 完全一致——跨元件視覺無縫。

**Row size 跟 density 的差別**：
- **Size variant**（sm/md/lg）是 **consumer 的風格選擇**，決定 sidebar 整體 row 大小
- **Density**（md/lg）是**全域 UI 設定**,影響所有 `--field-height-*` tokens 的實際值
- 兩者**獨立**:size="md" 在 density="md" 下是 32px row、在 density="lg" 下自動變 36px row。收成細列時兩者各管一半:細列寬 = 2 × `--layout-space-loose`(跟 density)+ 這個 size 畫出來的圖示寬(sm / md 16、lg 20),四格數字見下方「尺寸規範」

**Chrome header 的高度不跟 size 變**：`SidebarHeader` 固定用 `var(--chrome-header-height)`,高度只跟 **density** 連動,不跟 `size` prop 變——因為 header 是結構槽位,不是 row(收成細列時標頭的水平位置跟細列寬走,細列寬隨 `size` 變,見下方「尺寸規範」;2026-11-13 AI 補的限定)。**SidebarFooter 修正(2026-06-12 doc-to-code)**:footer 實作自 2026-04-14 起為 content-based(`flex flex-col py-2`,sidebar.tsx SidebarFooter,行為同 SidebarGroup),**非** fixed-h——單行高度由下方內容紀律保證,非結構鎖。

**SidebarFooter 屬「列式 footer」(2026-09-17 codify)**:配方(`border-t` + `py-2` + **左右內距 0**)與判準的 owner 在
`../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」—— 底部內容需要**鋪滿容器兩側**時用這個配方,
左右 gutter 由列自己帶;底部放**按鈕**則用 `SurfaceFooter`。同配方的另一個住所是 `components/Menu/menu-item.tsx` 的 `MenuFooter`。
**本元件實作正確、不需更動**,此段只是把它掛進共同的判準 owner,避免兩處各自演化。

**SidebarFooter user 區必單行(2026-06-12 明文,fork drift 防線;2026-07-30 帳號選單修正)**:名字單行(`text-body-lg` truncate)。footer user 行 = **帳號入口**,點開**帳號選單(`DropdownMenu`)**;職稱/email/員工編號等身份資訊歸帳號選單頂部 `DropdownMenuLabel` 第二行(`text-caption`)。**自己的 avatar 不掛 ProfileCard hoverCard**(ProfileCard 是看「別人」的人員卡;rule owner = `../AppShell/app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」的「入口開什麼」段,本處不重述)。(UserFooter canonical,sidebar.stories.tsx)。shadcn nav-user 的「name + email `text-xs` 兩行」([nav-user.tsx#L58-L59](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/nav-user.tsx#L58-L59))是 demo 慣例非本 DS canonical(`text-xs` 同時違反下方 chrome typography 一律 `text-body-lg` 條);registry antiPattern `sidebar-footer-two-line` 機械攔。

**SidebarHeader brand 必單行(2026-06-12 明文,fork drift anchor)**:Avatar 24 + 名稱單行,**無副標 slot**——Fixed-h chrome 結構上不可成長;plan/org 等第二行資訊歸 workspace switcher dropdown row(要看時點開才看,平常不佔 chrome 高度)。shadcn TeamSwitcher demo 的「Acme Inc + Enterprise」兩行([team-switcher.tsx#L51-L52](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/team-switcher.tsx#L51-L52))是 demo 慣例非本 DS canonical(fork repo AI 曾以訓練先驗在 spec 沉默處回填此副標)。Registry antiPattern `sidebar-header-subtitle-second-line` 機械攔(flex-col 直接子層簽名)。

---

## 內容形態選擇（核心設計決策）

Sidebar 有兩種正交的內容形態，consumer 嚴格擇一或混用：

| 形態 | 元件 | 深度 | 數量 | Icon 模式 |
|------|------|------|------|----------|
| **扁平導覽** | `SidebarMenu` | **嚴格 1 層** | **有限可列舉** | ✅ 顯示 icon(hover tooltip 為 opt-in,需 per-button 傳 `tooltip` prop) |
| **階層樹** | `TreeView` | 任意 | 任意 | ❌ 整區隱藏(產品加 class,見「規則 3」) |

### 判斷規則

> **SidebarMenu 只接受「1 層 + designer 能在設計時列舉所有項目」**。
> 任何不符合的情況——深度 > 1、數量不可列舉、使用者可 runtime 新增——一律 TreeView。

### 為什麼只有 1 層

**sidebar 主選單不用語意階層**(主選單是少數固定目的地,扁平才一眼掃得完、icon 模式也才收得起來)。凡有階層都是 TreeView（user data）或 SidebarGroup（純視覺分段）。Notion 的 sidebar 有巢狀,但那是**頁面(user data)的樹**、不是選單階層:Notion 說明頁逐字 "you can nest pages inside other pages with no limit" / "You can open up each toggle in your sidebar to reveal pages nested inside other pages"(https://www.notion.com/help/navigate-with-the-sidebar)—— 正是「階層 = TreeView(user data)」那一邊的例子,不是反例(2026-09-29 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。shadcn 的 `SidebarMenuSub` 是 demo 便利 API([sidebar.tsx#L640](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L640))，本 design system 完全不 export，避免誤用。

### 「Projects > A / B」這類

User-generated data **一律 TreeView**，不論數量——即使現在只有 3 個 project，未來會長。判準是「永遠只有一層嗎」:說不準就用 TreeView(user 2026-12-23「你要確定真的永遠只有一層才可以用一般選單吧？通常資料夾你確定永遠只會有一層不會變成樹嗎？」,BL-876)。收藏、釘選這類捷徑清單永遠只有一層,用 SidebarMenu。唯一例外是 designer 在設計時就固定死的 5 個 module 後台，這種情境極少。

### Settings 這類有子頁的頁面

三條正確路徑，**全部不用 SidebarMenuSub**：

#### 路徑 A：In-page secondary nav（推薦，最世界級）

Sidebar 只放一顆 `Settings`，點進去後在 **Settings 頁面內部**用左側 rail 或 Tabs 呈現子頁。子頁屬於 Settings 頁面的內部狀態，不佔 sidebar 位置。

適用:設定子頁很多,但都屬於「設定」這一個目的地(進去後用左 rail 或 Tabs 切子頁)。**左 rail(頁內子頁選單)的長相 = 沿用 Sidebar 列樣式**(2026-11-26 定):選單裡每一列跟 Sidebar 的選單列(`SidebarMenuButton`)同一套長相 —— 同樣的列高、圖示與文字排法、滑過與目前所在頁的樣子,不另做一套。依據:user 2026-11-26 第五輪決策卡 C15 留言(逐字,含問句)「我不確定你程式上想要怎麼做比較 ssot,但視覺上肯定是要 ssot 的吧？類似概念或是操作應該都會跟 sidebar 長得很像？」。**程式給法(2026-12-01,BL-002;AI 定 —— 原話把程式做法交給 AI)= 直接消費 Sidebar 的選單零件,不另開元件**:外層 `<nav aria-label="<這組子頁的名字>">`(寬 `w-[var(--sidebar-width)]`、與內容之間的線由這一欄畫 `border-r border-divider`;欄裡另放固有寬、不能縮的內容時,寬是「至少」—— `min-w-[var(--sidebar-width)]`、由那個內容撐開,例:行事曆左欄的導覽小月曆,`../Calendar/calendar-parts.spec.md`「導覽小月曆」放哪、多寬【2026-12-04 AI 推導,依 `../DateGrid/date-grid.spec.md`「邊界案例」Density 條「容器(Popover / parent)以內容寬呈現」】)+ `SidebarProvider`(只給列要的 context:目前子頁 `activeId` / `onActiveChange`、列尺寸 `size`;它外層預設 `min-h-svh` 是給 app 外殼的,頁內寫 `className="min-h-0"`)+ `SidebarGroup` / `SidebarGroupContent` / `SidebarMenu` / `SidebarMenuItem` / `SidebarMenuButton id`,子頁多到放不下時包 `ScrollArea`(`viewportTabIndex={-1}`,捲動區不當 Tab 停靠點);**不放 `<Sidebar>` 外框**(外框是版面上的 Menu,在 AppShell 裡會登記成 Menu、接收合與 ⌘B)。列高、圖示文字排法、滑過與目前所在頁、方向鍵移動全部跟 Sidebar 同一份程式,沒有第二份可以漂;沒有 `<Sidebar>` 的 Provider 不接 ⌘B、不寫 `sidebar_state`(下方「持久化與快捷鍵」)。不開新元件的理由(M23 / mindset #2「優先消費既有」):列的長相與鍵盤本來就住在 `SidebarMenuButton`,多包一層新名字只多一份要跟著改的 API;DS 內已有 3 處這樣寫(`../Dialog/dialog.stories.tsx`「超大檔位:兩欄個人設定」的 `SettingsSectionNav`、`../ScrollArea/scroll-area.stories.tsx`、`../ScrollArea/scroll-area.principles.stories.tsx`);`../Calendar/calendar.stories.tsx` 的左欄用同一套選單零件,但它不是子頁選單,外層是一般容器、不套 `<nav>`。同一個列元件既當側欄也當頁內子頁選單 = GitHub Primer NavList 的做法:「NavList renders a vertical list of navigation links.」「It is typically used as a sidebar that changes what is rendered in the main content area.」(<https://primer.style/product/components/nav-list/>)。範例:本檔 stories「頁內子頁選單」與上述 Dialog 那則。

#### 路徑 B：SidebarGroup 扁平化

子頁等重要、都需一鍵直達時，用 SidebarGroupLabel 當純視覺分段標題，**子項全部是獨立頂層 SidebarMenuItem**（各自有 icon、各自在 icon 模式顯示）。

僅在子項確實高頻使用時才用，少見。

#### 路徑 C：User menu modal

Settings 不在 sidebar，從 footer 的 avatar / user menu 觸發 modal 或快捷鍵（`Cmd+,`）。適合低頻操作。

適用:主題、語言、快捷鍵這類個人偏好(見下方「A 和 C 並用」)。

#### A 和 C 並用

大型產品通常**同時有 A 和 C**，依設定性質分流：

- **路徑 A**：功能性設定（workspace settings、project settings、team members、integrations）—— sidebar 有入口，點進去是完整頁面 + 內部 secondary nav
- **路徑 C**：個人偏好（theme、language、keyboard shortcuts、personal notifications）—— 從 user menu 叫出 modal，不佔 sidebar

判斷：**需要協作、會分享連結給別人看的設定 → A**；**只影響自己、低頻的偏好 → C**。

### 混用

常見版型：上方 SidebarGroup 放扁平主導覽（SidebarMenu），下方 SidebarGroup 放 user data（TreeView）。icon 模式下，扁平區顯示 icon（hover tooltip 需 per-button 傳 `tooltip` prop），TreeView 整段隱藏。

---

## Variant（視覺形態）

目前只有一種：**`sidebar`**（貼齊 viewport 邊緣、與主內容共用邊界）。

**已移除 / 未實作的 variant**：
- **`floating`**（脫離邊緣的浮動面板）：**刻意不做**。沒有可靠的「收合後預覽」互動（hover flyout 要滑鼠沿窄路徑移過去、稍偏就收起,觸控與鍵盤也用不到），單純換個圓角陰影的 floating 跟 `sidebar` 在功能上無差，徒增維護成本。如果未來需要卡片感，改用 `inset`
- **`inset`**（主內容浮起卡片）：規劃中，未實作

### 底色(`backgroundColor`)
- **用途與規則**:產品要讓側欄換成自己的底色(例:平台規範所有 app 的側欄跟平台頂部列同一色、主內容區維持白底)時,在 `Sidebar` 傳 `backgroundColor`(任何 CSS 顏色值;產品自己的 CSS 變數寫成 `"var(--acme-nav-bg)"`);DS 不定義可選的顏色清單 —— user 2026-11-29 原話(逐字):「側欄要能調底色的部分，我們不就是讓他們有辦法自己調就好了嗎？我們要定義什麼？」**預設**:省略 = `--surface`(沒傳就不寫 inline 底色,沿用 `bg-surface`),畫面與深色模式都不變。**套在**版面上那一份(展開、細列、收合過渡中、`collapsible="none"`);**Menu 浮層不吃**,一律是遮蓋型浮層的不透明 `--surface-raised`(`../AppShell/app-shell.spec.md`「版面規則」§9「底色」;產品給的值不保證不透明)。**不變的**:選單列的滑過 / 選中底色是半透明疊色(`--neutral-hover` / `--neutral-selected` 是黑或白的透明度階),字色與圖示色不變。**產品負責**:深色模式的值(傳會跟著亮 / 暗切換的值,例:產品自己的 CSS 變數或 CSS `light-dark()`;DS 不替產品的值換主題),以及換成深色或彩色底時字的對比(DS 字色以 `--surface` 為底設計,底色變深可能低於 WCAG 1.4.3 的 4.5:1)。**不要**用後代選擇器改 DS 內部標記換底色(`[&_[data-sidebar=sidebar]]:bg-[…]`),內部結構改版時會靜默失效。
- **為什麼是參數、不開放 CSS 變數給產品寫**:【AI 推導 2026-11-29】user 原話只決定「讓產品自己調」,沒有決定用參數還是變數;既有規則「產品要『設定』元件的值,走元件參數,不覆寫 token」(user 2026-11-10 token 第 4 題「4甲」)與「產品不寫任何 token」(主題甲;兩條都在 `../../tokens/token-system.spec.md`「誰可以讀」)—— 開放 `--sidebar-bg` 讓產品寫,兩條同時不成立(分類表 `--sidebar-` 那一列 `product: no`,`scripts/gates/static/token-creation-invariant.mjs` C7 擋產品寫任何登記的名字),所以照 4甲 用參數。參數只在 Sidebar 自己的元素上寫 inline 底色,不開全系統的名字(同檔第 0 題:沒有第二個元件讀它、它本身不隨密度或主題切換)。參數名 `backgroundColor`(命名三重檢驗):DS 現有參數沒有同字不同義(`surface` 已被 Field / FileItem 用作「情境」列舉,不取);同一個詞:Flutter Material `Drawer.backgroundColor`「Sets the color of the [Material] that holds all of the [Drawer]'s contents.」([來源](https://github.com/flutter/flutter/blob/3.24.0/packages/flutter/lib/src/material/drawer.dart#L144-L149))、Compose Material `ModalDrawer` 的 `drawerBackgroundColor`([來源](https://github.com/androidx/androidx/blob/eea249910d72f513977beffbe4b103aa942b20c5/compose/material/material/src/commonMain/kotlin/androidx/compose/material/Drawer.kt#L460));只收顏色,所以不叫 `background`(CSS `background` 還收漸層與圖片)。機械閘 `scripts/gates/browser/app-shell-layout-invariant.mjs` S29(傳了 → 版面上那一份亮 / 暗 = 那個值,Menu 浮層深色仍 = `--surface-raised`、alpha = 1)與 S23 `flowBg`(沒傳 → 亮 / 暗 = 同主題的 `--surface`);`--selftest` 三種頁面破壞各自讓它紅。
- **世界級對照**(可以調的 6 家分兩派,本 DS 走參數派):參數 / 樣式插槽 —— Material 3 Compose `PermanentDrawerSheet` 的 `drawerContainerColor`「the color used for the background of this drawer」([來源](https://github.com/androidx/androidx/blob/eea249910d72f513977beffbe4b103aa942b20c5/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/NavigationDrawer.kt#L807));MUI Drawer `slotProps.paper`([來源](https://unpkg.com/@mui/material@7.3.5/Drawer/Drawer.js) 第 393 行);Fluent UI v9 NavDrawer 的 `className` 與自訂樣式 hook `useNavDrawerStyles_unstable`([來源](https://unpkg.com/@fluentui/react-nav@9.4.11/lib/components/NavDrawer/NavDrawer.js) 第 13–14 行)。主題變數 / token —— shadcn/ui「We use the following CSS variables to theme the sidebar.」,`--sidebar` 由 `bg-sidebar` 讀([文件](https://github.com/shadcn-ui/ui/blob/0e5b2e62/apps/v4/content/docs/components/radix/sidebar.mdx#L513)、[元件](https://github.com/shadcn-ui/ui/blob/0e5b2e62/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L173);它的手機抽屜第 190 行也讀 `bg-sidebar`,本 DS 的 Menu 浮層刻意不跟);Carbon UI shell 側欄 `background-color: $background;`,跟著所在主題區換([來源](https://unpkg.com/@carbon/styles@1.120.0/scss/components/ui-shell/side-nav/_side-nav.scss) 第 35 行);Ant Design Layout 元件 token `siderBg`([來源](https://unpkg.com/antd@6.7.2/es/layout/style/index.js) 第 98 行)。不可以調 —— Polaris `Navigation` 的參數只有 `location` / `children` / `contextControl` / `onDismiss` / `ariaLabelledBy` / `logoSuffix`,沒有底色或 `className`([來源](https://unpkg.com/@shopify/polaris@13.9.5/build/ts/src/components/Navigation/Navigation.d.ts))。

---

## Chrome header / footer 高度：density-responsive shared token

`SidebarHeader` 的高度 = `var(--chrome-header-height)`，**不是寫死**，也不隨內容變(頁尾才隨內容,見上方)。

> **跨家族 SSOT pointer**:本元件 SidebarHeader 屬 **Chrome header(Fixed-h)家族**;border / padding / dismiss size / tabsSlot(tabs 經 tabsSlot 進 header 時 border auto-suppress + tabs size 對應 + flush stack)的跨家族視覺契約 SSOT 詳 `patterns/header-canonical/header-canonical.spec.md`。本節只寫高度。

這個 token：

- md density: `3rem`（48px）
- lg density: `3.5rem`（56px）
- **跨元件共享**：sidebar header、主內容 page header 都用同一個 token
- **隨 density 同步變**

### 為什麼是這個設計（不是 h-12 寫死 或 py-3 純 padding）

| 方案 | 外部對齊 | 內部 padding 比例 | 世界級？ |
|---|---|---|---|
| A. 寫死 `h-12`（48px） | ✅ 跨元件同高 | ❌ lg density 下 button 撐高,chrome 固定 → padding 被擠壓到不足,比例破壞 | ❌ 破功 |
| B. 純 padding `py-3` | ❌ 不同 header 因 content 高度不同，無法對齊 | ✅ 內部 padding 固定 | ❌ 對齊破功 |
| C. **Density-responsive token**（本方案） | ✅ 跨元件同高（共享 token） | ✅ token 隨 density 放大，padding 比例維持 | ✅ |

**關鍵洞察**：chrome 的 content（button、icon）本身就是 density-responsive 的（綁 `--field-height-*`），chrome 容器如果不跟著 density 變，必然會擠壓。所以 chrome **必須跟 density 連動**，但**透過專屬 token，不直接綁 item size**。

### 比例驗證

| Density | Header | Button sm | 上下 padding |
|---|---|---|---|
| md | 48px | 28px | 10px |
| lg | 56px | 32px | 12px |

比例維持一致，跨 density 視覺一致。標頭裡的按鈕永遠 `sm`(見下方「Chrome 內容的約束」);高度數字讀 `tokens/uiSize/uiSize.css` 兩種密度的 `--chrome-header-height` 與 `--field-height-sm`(2026-12-09 前本表用 md 鈕算,跟正本不符,稽核 M-17)。

### 不隨 item size variant 變

`SidebarMenuButton` 的 `size="sm/md/lg"` 是 **row 層級的選擇**（consumer 決定內容列的尺寸），跟 chrome 的高度無關。Header 的高度只跟 **density**（全域設定）綁定(收成細列時標頭的水平位置跟細列寬走、細列寬隨 `size` 變,見「尺寸規範」)。

### Chrome 內容的約束

放在 SidebarHeader（固定高度 `--chrome-header-height`）裡的元件必須能容納在這個高度內：

- Avatar: `size={24}` —— **chrome header avatar canonical（density-fixed / row-size-fixed）**。consumer 用 **raw `<Avatar size={24}>`**（chrome header 不是 row context → 不該用 `<ItemAvatar>`）。對應 CSS local token `--chrome-header-avatar-size: 1.5rem`（`header-canonical.css`），sidebar 收合對齊公式消費此 token。詳 `header-canonical.spec.md`「4.5 Chrome header avatar SSOT」段 + `../../patterns/header-canonical/header-canonical.spec.md`「Chrome header 不是 row context」段。
- Button(與其他有欄位高度的控件):永遠 `size="sm"`,不混用不同高度 —— 正本 `patterns/header-canonical/header-canonical.spec.md`「4. Dismiss icon button(close X)」的「永遠 size="sm"」(2026-06-12 原記 user 拍板〔UD-J06〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;SidebarTrigger 本身就是 sm,`sidebar.tsx` `SidebarTrigger`)
- 單排 title 文字 + icon button

**不要**放超出高度的內容（多行 title、大按鈕等）——如果需要，代表誤用 header，改用獨立的 `SidebarContent` 區塊。

### 跟 Modal header 的差別

Modal header(A 家族,`SurfaceHeader`)用 **padding-based**(`py-[var(--layout-space-tight)]` + content;只有一列時實際高度仍對齊 `--chrome-header-height`),因為浮層標題區可能附小標 / 說明,固定高度會切掉。兩家族的寫法與理由只住 `patterns/header-canonical/header-canonical.spec.md`「定位」(2026-12-09 前本段寫 `py-3`、「不需要外部對齊」,跟正本不符,稽核 M-17)。兩種規則都是世界級，各自適用：

- **Chrome**（sidebar / page header）：共享固定高度 token，density-responsive → 保證跨元件對齊
- **Ephemeral**（modal / dialog）：padding-based → 保證內容適應性

### Chrome 內的 text element:統一 typography

所有住在 chrome header / footer 裡的 text element(workspace brand、page title、user name)**一律使用 `text-body-lg font-medium`**。

**原則:chrome 元素是 sibling,不用 size/weight 製造假階層**
- 不同 size → 會造成假階層,好像「A 是 B 的副標題」;chrome elements 實際上是並排的結構槽位,沒有從屬關係
- 不同 weight → 會造成「哪個比較重要」的語意混淆
- **「當前位置」的訊號由 sidebar active item(`bg-neutral-selected`)負責**,不靠 page title 的字重搶戲

### Chrome typography 選擇

本 DS 選 **`text-body-lg font-medium` 統一**：16px 保留 chrome 中的可讀性，medium 足以標示結構但不會壓過頁面內容。workspace brand、page title 與 user name 共用同 size / weight，層級改由 slot 位置與 active state 表達，不在固定高度的 chrome 裡製造假主從。

---

## Collapsible（收合模式）

| Mode | 說明 | 適合 |
|------|------|------|
| **`offcanvas`** | 整個 sidebar 滑出畫面 | 內容優先、低頻導覽 |
| **`icon`** | 收合為 icon-only 細列，頂層 icon 仍可見可點 | 扁平導覽、高頻跨頁切換。**前提：所有 SidebarMenuItem 必須有 icon + 可導覽** |
| **`none`** | 不可收合 | 超簡單應用或 sidebar 是頁面核心（file explorer）。**不能用在 AppShell 的 Menu 位置**（`../AppShell/app-shell.spec.md`「版面規則」§12） |

**收起後的寬(單獨使用與在 AppShell 裡同一條)**:`offcanvas` 收起 = 0、`icon` 收起 = `--sidebar-width-icon`、展開 = `--sidebar-width`(在 AppShell 裡 = AppShell 給的寬)。寬度只由 `sidebar.tsx` 一個判斷式算出,裡面內容的版面寬也從同一個判斷式導出:收成細列(含收合過渡)時 = 細列寬,捲動區的內容層也鎖在這個寬(`SidebarContent` 的 ScrollArea 開 `fillX`;Radix 預設的 `display: table` 內容層會被任何比細列寬的子元素撐開,例如 `SidebarMenuSkeleton`、`SidebarInput`)、列鈕右內距歸零(有列尾動作的列預留的右內距,細列時已沒有東西要讓)—— 細列裡放什麼,列鈕的版面都不比看得到的寬,所以 Tooltip 離列鈕 8px(`../../tokens/elevation/elevation.spec.md`「浮層間距」)、鍵盤焦點框四邊完整。內容比視窗高時,指標在細列上(含用滾輪捲動)照 ScrollArea 通則浮出直捲軸,只用鍵盤捲動時不出捲軸、聚焦項自己捲進視野(2026-10-21 user 回 E3:「ds規定本來就應該盡量讓使用者在各種情況下都能看完完整內容吧？如果不出現捲軸要如何看完完整內容？？？」);細列捲軸的軌道不接指標、只有滑塊接,列鈕被捲軸蓋到的那段照樣點得到、會變色、會開 Tooltip(2026-10-28 user 選「只在側欄細列讓軌道不接收滑鼠」;展開時與其他捲動區照 ScrollArea 通則);展開(含展開過渡)與 `offcanvas` 收掉時內容保持展開寬、由外框裁出,字不重排、不跑省略號。「寬 0 時裡面的選單項 `inert` + `aria-hidden`」也從同一個值導出(見下方「放不下時」)。**不得**用 `group-data-[collapsible=…]:w-…` 寫在帶 `group` 的那個元素自己身上 —— Tailwind 的 `group-data-*` 編譯成後代選擇器,比不到 group 本身,寬度靜默不變(2026-10-14 實例 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。機械閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs`(真按開關量收起後外框寬與選單可點、細列列鈕不比看得到的寬(含細列裡放骨架列 / 搜尋框、列鈕預留列尾動作的右內距)、Tooltip 間距、焦點框四邊、細列捲軸與軌道不接指標;靜態掃全 DS 沒有 `group` 自己用 `group-*` 變體)。

---

## Icon 模式的行為規則

### 規則 1：icon rail 上的每顆 icon 必須可導覽

絕對不可有「點了沒反應」或「點了只是展開選單」的 icon。icon 列是收合狀態下唯一的導覽介面。

### 規則 2：純分組 header 不可用 SidebarMenuItem

只是用來分組下方 children（沒有自己的頁面）的項目，**必須用 SidebarGroup + SidebarGroupLabel**。`SidebarGroupLabel` 在 icon 模式自動隱藏，子 items 照常顯示；`SidebarMenuItem` 則會變成死 icon。

**標題太長 → 截成一行,滑過看全文**,可收合與不可收合同一種。【AI 推導:`../../patterns/element-anatomy/item-anatomy.spec.md`「單行截斷 → tooltip(截斷才顯;2026-07-28)」】標題仍要盡量短:觸控裝置沒有滑過。

### 規則 3：TreeView 在 icon 模式整個隱藏

不做 icon 化、不做 flyout、不做 popover。Tree 無法壓縮成單排 icon，所以 icon 模式下整段隱藏 —— **由產品做**:外層 `SidebarGroup` 加 `className="group-data-[collapsible=icon]:hidden"`,不加就照畫。

### 規則 4：重新看階層資料的唯一路徑 = 展開 sidebar

不提供「點 icon 順便展開」的副作用——行為不可預測，熟練使用者要收合兩次。逃生艙由應用層搭配 Command Palette（Cmd+K）提供，不是 Sidebar 的責任。

---

## SidebarTrigger 位置(兩種 canonical pattern)

**核心判準**(唯一):**trigger 必須在 sidebar 任何 state(offcanvas 收掉 / icon / expanded)下都保持可見**。違反這條 = dead state(offcanvas 收掉就再也打不開)。

兩種 canonical pattern,都符合判準,選哪種看 app shell 的整體 layout:

### Pattern A:Full-height sidebar + 主內容 header

- Sidebar 從畫面頂部一路延伸到底部
- 主內容區自帶 header(page title bar)
- **Trigger 位置**:主內容 header 的最左(在 page title 之前)
- **適用**:sidebar 就是主導覽、每頁自己有標題列的工具型產品

### Pattern B:Global top app bar + sidebar drawer

- 頂部 bar 跨整個畫面寬度(包含 sidebar 跟 main content 的水平範圍)
- Sidebar 在 top bar **下方**,只佔頁面剩餘高度
- **Trigger 位置**:top bar 的最左(視覺位置在 sidebar 上方對齊,實際屬於 top bar 的一部分;top bar 永遠存在,所以 offcanvas 收掉 sidebar 後 trigger 仍然在)
- **適用**:全站共用頂部列(搜尋、帳號、產品切換)的產品 / 多數企業 dashboard

### 判斷:trigger 在哪 = top bar 在哪

```
Pattern A(無 global top bar):
┌────────┬─────────────────┐
│        │ ☰  Page Title   │  ← trigger 在主內容 header 最左
│Sidebar │                 │
│        │  (content)      │
└────────┴─────────────────┘

Pattern B(有 global top bar):
┌──────────────────────────┐
│ ☰  Logo  Search    Nav   │  ← trigger 在 global top bar 最左
├────────┬─────────────────┤
│        │                 │
│Sidebar │  (content)      │
│        │                 │
└────────┴─────────────────┘
```

**搭配鍵盤快捷**:`⌘B` / `Ctrl+B` 是 industry-standard,已內建,不該改。

**禁止**:

- ❌ Trigger 放在 sidebar **內部** sidebar 元件之內(SidebarHeader 內)——offcanvas 收掉就消失,dead state
- ❌ 放在 header **最右**——違反 F-pattern 閱讀動線
- ❌ 使用浮動按鈕 / FAB——mobile app pattern,跟桌面 sidebar 語意不合
- ❌ 同一 app 內混用兩種 pattern——使用者肌肉記憶失效

**判斷你的 app 該用哪個**:

- 有 global top bar(logo / search / 全域 nav 在頂部)→ **Pattern B**,trigger 在 top bar 最左
- 沒有 global top bar(每個頁面自己 header)→ **Pattern A**,trigger 在主內容 header 最左
- 介於兩者之間 → 看主導需求,但 **不要混用**

---

## Sidebar 全域 prefix 對齊(`uniformPrefix`,預設關閉)

`<SidebarProvider>` 預設 `uniformPrefix={false}`——大宗情境(全 icon 主導覽 / 全 avatar user 列表 / 純 TreeView)各自獨立節奏即可,**不需要這個 prop**。

### 什麼時候 opt-in `uniformPrefix={true}`

**唯一明確的場景:sidebar 內有大量 brand logo 和一般 icon 混用,使用者期待 label 齊左**。

具體 use case:

- **integrations 清單**:主導覽是 lucide icon(Home / Inbox / Team,16px),底下接著一串 integrations(各外部服務的 24px brand logo)。兩種 prefix 都是「導覽目的地」,語意等價,只是 visual hint 不同——使用者期待 label 齊左掃視
- **App launcher / workspace switcher**:每個 workspace 有自己的 brand logo,夾雜系統性的 icon-based 項目
- **CMS / connected apps**:每個來源(外部文件服務)有自己的 logo,跟 icon-based 的「我的草稿」「最近開啟」等並列

**不是這個 use case 就不要開**:

- ❌ 全 icon 主導覽 + 全 avatar 的 user footer → 語意不同層級,應該分 SidebarGroup,不該強迫對齊
- ❌ 純美感「我覺得對齊比較整齊」沒有真實混用情境 → 預設行為已經對(全 icon 自然就齊左)
- ❌ 偶爾一兩個 avatar 混在 icon 群裡 → 通常代表設計分組沒做好,先檢查語意,別用 `uniformPrefix` 補

### API

```tsx
// 預設:大宗情境,不需要這個 prop
<SidebarProvider>
  <Sidebar>...</Sidebar>
</SidebarProvider>

// Opt-in:有 brand logo + icon 混用的 integration sidebar
<SidebarProvider uniformPrefix>
  <Sidebar>
    <SidebarContent>
      <SidebarGroup>
        <SidebarMenu>
          {/* 主導覽:icon prefix */}
          <SidebarMenuButton id="home"  startIcon={Home}>Home</SidebarMenuButton>
          <SidebarMenuButton id="inbox" startIcon={Inbox}>Inbox</SidebarMenuButton>

          {/* Integrations:brand logo prefix(同 menu,語意等價)*/}
          <SidebarMenuButton id="github" asChild>
            <button>
              <ItemAvatar shape="square" alt="GitHub" src="/logos/github.svg" />
              <ItemLabel>GitHub</ItemLabel>
            </button>
          </SidebarMenuButton>
          <SidebarMenuButton id="slack" asChild>
            <button>
              <ItemAvatar shape="square" alt="Slack" src="/logos/slack.svg" />
              <ItemLabel>Slack</ItemLabel>
            </button>
          </SidebarMenuButton>
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</SidebarProvider>
```

`uniformPrefix` 開啟後:`Home` / `Inbox` 的 16px icon 在 24px 槽內 `justify-center`,兩個 integration 項目的 24px logo 填滿槽——四個 label x 完全對齊。

### 為什麼預設關閉(不是 always-on auto)

CSS `:has()` 不混用時零成本,理論上 always-on 也沒事。我們刻意預設關閉的理由是 **API 立場**:

1. **Explicit > implicit**:CSS auto-detect 是「藏在背後的魔法」。預設關閉表示「sidebar 的排版行為從你寫的 prop 一眼看出」,沒有隱含規則
2. **強迫 consumer 想清楚 use case**:打 `uniformPrefix` 一個字代表「我有意要做混用對齊」,reviewer / 未來維護者讀到這個 prop 就知道為什麼

### 沒有 per-menu override

`SidebarMenu` 不接 `uniformPrefix`。曾經設計過(三層級組合),但零真實 caller。如果未來需要「全域對齊但這個 menu 不對齊」這種精細控制,那時候會有具體 use case 推導出正確 API,而不是現在猜想。

### 範圍與同一個 sidebar 裡的 TreeView

**範圍 = sidebar 自己的導覽列(`SidebarMenuButton`)**:偵測只看選單列裡的前綴,固定槽也只套在選單列上;放在同一個 sidebar 裡的 `TreeView` 照自己的列幾何(`../TreeView/tree-view.spec.md`「Indent」:箭頭→圖示、圖示→名字都是 gap-2),主內容區(側欄以外、同在 `SidebarProvider` 底下的區域)也不受影響(BL-616)。

**另一組放 `TreeView` 時,選單列與樹各自維持自己的幾何,不保證左右對齊**:開了 `uniformPrefix` 的側欄若另一個 `SidebarGroup` 放 `TreeView`,選單列照固定槽(md 實量:圖示 x=20、名字 x=48),樹照自己的縮排(箭頭 x=16、圖示 x=40、名字 x=64),兩者不對齊、也不為此改任何一邊(BL-616;【AI 推導 2026-12-17】以下由本規格推得,不是另訂):① `uniformPrefix` 要解的是展開時 logo 與圖示大量混用、使用者期待**選單** label 齊左掃視(上方「什麼時候 opt-in」);樹的名字本來就跟著層級往右縮(`../TreeView/tree-view.spec.md`「Indent」`paddingLeft = depth × indentStep`),不在同一條線上。② 收合成 icon 模式時 `TreeView` 整段隱藏(「規則 3：TreeView 在 icon 模式整個隱藏」),細列上沒有樹與選單對齊的問題;收合前後圖示中心不動只管同一列在展開與收合之間(「尺寸規範」`--sidebar-width-icon` 那一列),不管跨元件。③ 樹是使用者資料、放在自己那一組(「混用」),語意不同層級應該分 `SidebarGroup`、不強迫對齊(「不是這個 use case 就不要開」第一條)。

詳細實作機制(啟用後 `SidebarProvider` wrapper 的 CSS `:has()` 偵測選單列同時有 icon 與 avatar 前綴才套固定槽、沒混用完全 no-op;`<ItemIcon>` / `<ItemAvatar>` 自動標記 `data-prefix-type`、`getUniformPrefixSlotStyle()` 算槽寬、CSS variable cascade)見 `item-anatomy.spec.md` 的「Uniform prefix slot」節(含「機制細節」)。

---

## SidebarMenuButton variant

| Variant | 視覺 | 語意 | Single selection | 典型用法 |
|---|---|---|---|---|
| **`default`**(預設) | `text-fg-secondary`, `font-medium`, active → `bg-neutral-selected` | 導覽目的地(nav item) | ✅ 參與,接 `id` prop | Dashboard / Inbox / Settings / user data item |
| **`meta`** | `text-fg-muted`, `font-normal`, **永不 active** | 命令 row(非導覽) | ❌ 不參與,不傳 `id`(傳了也會被忽略) | 「查看更多」/「載入更多」/「+ 新增專案」/「Show all」 |

**為什麼需要 meta variant**:section 底部的「查看更多」如果用 default variant,會有三個問題:

1. 視覺重量跟真正的 nav item 相同 → 使用者誤以為是另一個資料項
2. 會被選中變 active → 搶走真正 nav item 的 selection 焦點
3. consumer 得手動覆寫 `className="text-fg-muted"`、手動不傳 id → 每個 consumer 都有可能漏

variant=meta 把這三件事做成結構性保證:樣式自動退、selection 自動跳過、型別層不需要特判。

**API**:

```tsx
<SidebarMenuButton
  variant="meta"
  startIcon={ChevronDown}
  onClick={loadMore}
>
  查看更多 (12)
</SidebarMenuButton>
```

**命令 row 語意**:meta item 固定放在 section 底部，以 muted 視覺表明它會展開更多資料，而不是另一個可被選中的導覽項目。

**禁止**:

- ❌ meta variant 傳 `id`——語意矛盾,meta 不該參與 selection
- ❌ default variant 手動 `className="text-fg-muted"` 模擬 meta 效果——改用 `variant="meta"`,結構對齊
- ❌ meta variant 放在 section 中間——meta 只屬於 section **底部**,位置本身是「這是尾巴」的訊號

---

## 側欄的數量徽章

**建議**一個側欄只用**一種**數量徽章:同一個意思(例:都是未讀數)、同一個 level(`../Badge/badge.spec.md`「選 level 的流程」),而且只放在有這個數量要告訴使用者的列,不是每列都放。未讀數、議題數、通知數各放一種,讀者分不出哪個要先處理。來源:user 2026-12-23(逐字)「真實設計不會有人在sidebar放那麼多種類的badge好嗎？？？？？」;「同一個意思、同一個 level」是把「種類」講清楚【AI 推導】。產品有自己的理由可以不同(例:只有「等我簽核」用高等級、其他用低等級),檢查不擋;同日 user 對簽核側欄兩種等級的回覆(逐字):「ds做的是建議的樣貌，但不阻止消費者合理的客製化」。DS 自己的範例照建議做。範例:展示「收件匣未讀數」。

---

## Single selection（整個 sidebar 同時只有一個 active item）

**規則(UX 語意)**:不論 MainNav / TreeView / Favorites / 任何 group,**同一時間只有一個 item 被選中**——sidebar 的核心語意是「當下在哪頁」,多個 active 就失去意義。

**結構性保證(範圍 = `SidebarMenuButton`)**:`SidebarProvider` 內建 single-selection state,`SidebarMenuButton` 接 `id` prop 自動從 context 讀 `isActive`、自動在 `onClick` 呼叫 `setActiveId`。**此結構保證僅涵蓋 `SidebarMenuButton`**:`TreeView` 用自己獨立的 `selectedIds` state、不接 `SidebarContext`,**沒有元件層級的 cross-family auto-deselect**——跨 TreeView 的單選需 consumer 用同一份 `activeId` state 手動橋接(SidebarMenu 與 TreeView 都讀寫同一個 state,見展示『混合內容』story)。

```tsx
// Controlled(router-driven,typical production 用法)
<SidebarProvider activeId={currentPath} onActiveChange={router.push}>
  <SidebarMenuButton id="/dashboard" startIcon={LayoutDashboard}>Dashboard</SidebarMenuButton>
  <SidebarMenuButton id="/inbox"     startIcon={Inbox}>Inbox</SidebarMenuButton>
</SidebarProvider>

// Uncontrolled(demo / simple app)
<SidebarProvider defaultActiveId="dashboard">
  <SidebarMenuButton id="dashboard" ...>Dashboard</SidebarMenuButton>
</SidebarProvider>
```

**為什麼結構性強制**:過去曾寫出「忘記接 isActive / onClick 的啞 item」(stories 展示 inline action 時發生)— 外觀提供可點擊 affordance 但事件未連 state,產生誤導性互動(click 後永遠不進 active)。把 selection state 內建到 Provider、讓 button 接 `id` 就自動 wire,consumer **無法**寫出啞 item——沒傳 id 就失去 selection 能力,一眼看得出來。

**禁止**:

- ❌ SidebarMenuButton 不傳 `id`(除非確定這個 item 不參與 selection——極罕見,例如純按鈕 action)
- ❌ 手動維護每個 group 獨立的 activeId(違反 single-selection,會出現兩個 active)
- ❌ 同時用 `id`(自動)和 `isActive`(手動覆寫),除非 consumer 有明確的 override 理由(例如 router 尚未更新的 optimistic highlight)

**Router integration**:production 用法通常是 controlled mode——從 URL 算 `activeId`,`onActiveChange` 呼叫 router.push。uncontrolled mode 主要是 demo / Storybook 用。

### 選中項的字 = 那一頁標頭的字

**規則**:側欄選中項的字 = 那一頁頁面標頭(`PageHeader` / ChromeHeader 的標題)的字,**同字**。兩邊讀同一份資料(例:story 範例的 `MAIN_NAV` 的 `label`,標頭用 `navLabel(activeId)`),不各寫一次。**詳細頁除外**【AI 推導 2026-11-15】:打開某一筆資料的詳細頁時,側欄亮的是上一層(例:側欄亮「Active sprint」)、標頭是那筆資料的名字(例:「ENG-1042」),兩邊本來就不同字;回上一層的路由麵包屑接手,末位 = 標頭(`../Breadcrumb/breadcrumb.spec.md`「Title-breadcrumb-end 同步 canonical」)。

**出處**:user 2026-11-11 回第三批成品頁「主區標題」那題(甲 改標頭與側欄的字,讓標頭說得出下面那張表 / 乙 把標題放回去)的原話是問句:「第二題要確保sidebar menu item 的文案跟標頭是一樣的吧？」—— user 沒有逐字說「甲」。**AI 讀法**:走甲,而且側欄項目的字跟標頭是同一份文字;乙與 user 同日在 Insights 圖的留言「此外我覺得其實大部分的情境根本不用在主內容區又放上標題和描述，因為通常的情境是標頭的標題就可以完整表示這個頁面要幹嘛了吧」相反,不走。「一樣」照字面 = 同字;沒有寫「側欄可以用縮短的字」(user 沒有這樣說)。

**和主區的關係**:主區只有一塊內容、不放區段標題時(`../AppShell/app-shell.spec.md`「Main 內塞什麼」),標頭的字要說得出那塊內容;說不出時改標頭,側欄跟著同一份字,不把區段標題放回去。

**世界級對照**:Windows App 的 NavigationView 說標頭「Its purpose is to hold the page title of the selected navigation category.」,官方範例程式直接拿選中項的內容當標頭:`NavView.Header = ((NavigationViewItem)NavView.SelectedItem)?.Content?.ToString();`(<https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview>「Header」段與導覽範例)。GOV.UK 寫內文連結:「Consider using the title of the page the link goes to as your link text.」(<https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/add-links/>)。不同的做法:USWDS 側欄導覽「Keep the navigation links short. They can be shorter derivatives of page titles themselves.」(<https://designsystem.digital.gov/components/side-navigation/>)—— 允許縮短,本 DS 不採(user 說的是「一樣」)。

**閘**:`scripts/gates/browser/sidebar-label-matches-header-invariant.mjs` —— 範例裡每一則有側欄的 story,進頁時與點過側欄每一個看得到的項目之後,只要同一個 `SidebarProvider` 裡同時有選中項與頁面標頭,就比兩邊的字。詳細頁的判法【AI 推導 2026-11-15】:標頭裡有麵包屑,麵包屑前面某一層的字 = 側欄選中項的字,而且末位 = 標頭的字 → 跳過;沒有這樣的麵包屑就當同一層比。

---

## SidebarGroup 收合（`collapsible` prop）

`<SidebarGroup collapsible>` 把整個 group 升級成可點擊收合。內部用 Radix Collapsible 實作,**三件事自動發生**:

1. `SidebarGroupLabel` 本身仍是純裝飾 header(`div` `role="presentation"`),**只有尾端的 chevron** 是 trigger（`Collapsible.Trigger asChild` 包住 `ItemInlineActionButton`，帶 hover bg / `cursor-pointer`）——刻意不把整個 label 升格為 button，理由見下方 rationale
2. Label 尾端自動渲染 `ChevronDown` icon(accordion 慣例),open 時旋轉 180°;旋轉吃原地展開那一檔 `disclosureIndicatorMotion`(`--motion-duration-disclosure` 200ms、`--motion-easing-standard` 兩頭緩曲線(2026-12-01 BL-083 起,改前 `ease-out`),與 TreeView / Accordion 箭頭同一份;群組內容本身沒有高度動畫)。角度看**這顆觸發鈕自己**的 `data-state`(`[[data-state=open]>&]`),不看祖先 —— 側欄放在本身 `data-state="open"` 的 Sheet 裡時,看祖先會讓收合的群組箭頭也朝上(時長 owner = `tokens/motion/motion.spec.md「展開箭頭跟它打開的東西同步」`;2026-10-13 修正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)
3. `SidebarGroupContent` 被 `Collapsible.Content` 包起來,data-state 可驅動動畫

Consumer 只要加 `collapsible` 與群組識別 `value`(必填):

```tsx
<SidebarGroup collapsible value="projects" defaultOpen={false}>
  <SidebarGroupLabel>Projects</SidebarGroupLabel>
  <SidebarGroupContent><TreeView>...</TreeView></SidebarGroupContent>
</SidebarGroup>
```

**何時用**:
- ✅ 長清單需要讓使用者暫時收起(Projects / Favorites 等次要 section)
- ✅ Group 內容可選(使用者可能根本沒加任何 project)
- ❌ 主導覽 group(永遠要看見)
- ❌ 只有 1-2 個 item 的 group(收合徒增互動成本)

**`value` 必填、非受控的展開狀態住在 `SidebarProvider`**(2026-10-14 審查抓到):AppShell 的 Menu 浮層開著時,同一份 Sidebar 內容畫兩份 —— 版面上的細列(被浮層蓋住)與浮層裡的展開版(下方「放不下時」)。狀態若住在各自的元件裡,在浮層裡展開「專案」、收回、視窗放寬回並排時,版面上那一份仍是收起的,重開浮層也會重置。所以群組以 `value` 為鍵把展開狀態存在 Provider,兩份讀同一個值;受控(`open` + `onOpenChange`)時以 consumer 的值為準。`value` 型別層必填(沒有內建的替代識別;同 Radix `Accordion.Item` 的 `value` 必填),不在 `SidebarProvider` 裡時退回元件自己記。

**為什麼 prop 放在 `SidebarGroup` 而非 `SidebarGroupLabel`**:「是否可收合」是結構層決定,影響 label 尾端 chevron button(是否為 `Collapsible.Trigger`)+ content(是否被 `Collapsible.Content` 包)兩個 primitive(label 本身維持 `role="presentation"` div,不升格為 button)。放在 label 上會讓 content 不知道該不該被 `Collapsible.Content` 包,形成 prop drilling。group 層用 React context 傳遞是標準做法。

---

## Inline actions（SidebarMenuButton suffix slot）

`<SidebarMenuButton inlineActions={[...]}>` 支援 suffix 放置 inline action button,搭配 `actionsReveal="hover"` 做 TreeView 風格的 hover-reveal。

**宣告式 API**,完全對齊 `patterns/element-anatomy/inline-action.spec.md`(Inline Action SSOT):

```tsx
<SidebarMenuButton
  startIcon={Folder}
  actionsReveal="hover"
  inlineActions={[
    { icon: MoreVertical, label: '更多', onClick: handleMore },
    { icon: Plus,           label: '新增', onClick: handleAdd },
  ]}
>
  專案 Alpha
</SidebarMenuButton>
```

**Consumer 不需要**:

- 指定 icon 尺寸(host 從 row size 查 `ICON_SIZE`)
- 寫 hover background span 的絕對定位 JSX(`ItemInlineAction` 內部封裝)
- 處理 Tooltip / `aria-label` / `cursor-pointer`(宣告式 config 自動帶)
- 計算 button 的 `paddingRight`(host 用 `N×icon + (N-1)×gap + loose + loose` 公式自動算:最後一段 = 動作與字的最小距離 = 列的右內距,`../../patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」,2026-11-29 起;之前是 gap。`SidebarMenuAction` 同一條:列鈕讓出 `loose + 動作寬 + loose`,修前是固定 `pr-8`,寬鬆密度下字會跑到動作底下;`SidebarMenuBadge` 也同一條,徽章寬隨數字變、由徽章量自己寫到列上,2026-12-03 BL-067,範例「收件匣未讀數」)

**規格**(完全繼承 `inline-action.spec.md`):

| 項目 | 值 |
|---|---|
| Icon 尺寸 | `ICON_SIZE[size]`(16/16/20) |
| Hover bg 尺寸 | icon + 2(18/18/22) |
| Hover bg 圓角 | `rounded-md`(全尺寸一致) |
| Icon 顏色 | `fg-muted` → `fg-secondary` on hover/active |
| 多個 action 間距 | `gap-2`(8px) |
| 出現時機 | 預設永遠顯示;`actionsReveal="hover"` → 滑過這一列、或鍵盤焦點在這一列(列或它的動作鈕)時才出現,**瞬間出現、不淡入**(2026-09-26 待辦總帳 L9「全部瞬間」延伸到滑過才出現的按鈕,user:「確定這樣才是一致設計語言就做」;SSOT = `../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」)。容器消費 `ItemSuffix` 的 `hoverReveal`(`../../patterns/element-anatomy/item-anatomy.tsx`),出現規則只住那一份;**沒出現不佔位**:列鈕只在出現時讓出右內距,收起時字用滿整列(2026-12-03 user,BL-221,`../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」) |
| Icon 模式 | 整個 suffix 隱藏 |
| Host disabled 時 | 不渲染(遵守宿主 disabled 規則) |

**為什麼動作鈕是絕對定位的同層兄弟、而不是放在列裡面**:因為 `SidebarMenuButton` 的列本體就是原生 `<button>`,列內只有文字與圖示;依 `../../patterns/element-anatomy/item-anatomy.spec.md`「整列可點時,誰當那顆控件」表,這是**第一類**(預設),而 `<button>` 的 content model 明文不准有 interactive content 後代,動作鈕只能出到列外面、列再用 `paddingRight` 讓開。FileItem 的列裡有進度條與狀態鈕,走**第二類**(列不互動 + 透明覆蓋控件)。判準與規範逐字出處在該表,本檔不重述。

**指標在動作鈕上時(巢狀 hover,2026-09-25)**:列**保留**自己的 hover(`neutral-hover` 底 + `foreground` 字),動作鈕**再亮**自己那一層(懸停底色 + 圖示升一階),`inlineActions` / `inlineActionsSlot` 與 `SidebarMenuAction` 皆同;當前項照舊釘住選中色,兩顆動作鈕之間的空隙也算在內 —— **空隙點下去也歸列**(2026-09-26,待辦總帳 N53 ①,user:「這些看起來幾乎都是bug」;修法依 R20「讓亮著的地方點得到」):動作鈕的容器本身不接指標,只有裡面可以按的東西接,空隙與插槽裡不能按的裝飾都穿到底下的列鈕(列鈕的 `paddingRight` 本來就讓出這一段),滑過時亮、點下去導覽、游標是手形。依據 `../../../ds-canonical/references/hit-area-canonical.md`「看到亮起來卻點不到」。閘 = `scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs` S9(空隙命中列、點後成為當前頁;對照點在按鈕懸停底色內命中按鈕)。依據是 user 在『滑到可點卡片內的按鈕上時』一題選的『卡片保留、按鈕再亮一層 (Recommended)』(題目與選項都是 AI 寫的;2026-09-25;取代 AI 先前草擬、未進 repo 的全 DS 模型「只亮最裡層」)。套到側欄列是 AI 依此推導,user 沒有逐元件確認。因動作鈕是上段所說的同層兄弟,實作靠「後面兄弟被指著」的選擇器,**`SidebarMenuAction` 必須排在 `SidebarMenuButton` 後面**(內建 suffix 自動如此;`showOnHover` 的選中字色本來就要求這個順序)。`showOnHover` 動作鈕放在當前項旁時靜止是 `foreground`,滑過 / 按下**維持** `foreground` —— 它已在 `fg-muted → fg-secondary → foreground` 階梯頂端,不往回降(`inline-action.spec.md`「Icon 色彩」)。

### 鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點(2026-09-25)

依據:待辦總帳 B9(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`),user 選乙,逐字:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」(附條件;查證成立記在同一列)。取代先前 `ds-canonical/references/keyboard-model-canonical.md` 對 SidebarMenu 的「每項一個 Tab 停靠點,無方向鍵」。本表的判定與執行 = `../../lib/roving-list-keyboard.ts`(2026-09-26 與 TreeView / FileUpload / Command 四份合一,同帳〇節「按鍵規則合併」;判定表 `scripts/tests/test-roving-list-keyboard.mjs`),本元件只提供「誰是列、誰是動作鈕」。

| 焦點在 | 按鍵 | 結果 |
|---|---|---|
| 這一串外面 | `Tab` / `Shift+Tab` 進來 | 落在上次離開時那一項;沒停過 → 當前頁(`aria-current="page"`)那一項;都沒有 → 第一個可用項 |
| 列 | `↑` `↓` / `Home` `End` | 上 / 下一項、第一 / 最後一項;不繞回,跳過 `disabled` 與看不見的列 |
| 列 | `→` | 進這一列自己的第一顆動作鈕(`inlineActions` / `inlineActionsSlot` / `SidebarMenuAction`);沒有動作鈕就不動 |
| 動作鈕 | `→` / `←` | 同列下一顆 / 上一顆;最後一顆按 `→` 停住,第一顆按 `←` 回到列 |
| 動作鈕 | `↑` `↓` / `Home` `End` | 直接換到上 / 下一項(第一 / 最後一項)的列 |
| 列或動作鈕 | `Tab` / `Shift+Tab` | 一下離開這一串;別項與本項的動作鈕都不在 Tab 路上 |

- **只在滑過時出現的動作鈕**(`actionsReveal="hover"`、`showOnHover`):鍵盤焦點在這一列(列或它的動作鈕)時照樣顯示。滑鼠點擊與滑過的行為不變。
- **方向鍵整串歸清單**(AI 推導,user 未逐字確認):列本身若也是選單觸發鈕(帳號列 `DropdownMenuTrigger asChild`),或動作鈕是選單觸發鈕(`inlineActionsSlot`),`↓` 照樣是換項、不開選單;開選單用 `Enter` / `Space`。2026-09-26 起這是「列上有小按鈕的一串」全部宿主的做法(批次細節 X6「統一成側欄做法」,同意清單 user 逐字「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」)。
- **捲動區不是停靠點**:`SidebarContent` 的 ScrollArea 傳 `viewportTabIndex={-1}`(`../ScrollArea/scroll-area.spec.md`「A11y 預設」鍵盤捲動條)。「混合內容」範例離開整個側欄要按的 Tab 由 19 下變 6 下(2026-09-25 scratch 探針實測,verify 階段以正式建置重量)。
- **列由產品刪除時焦點去哪**(2026-11-29,下游工作區 11-27 回報 H19):`SidebarMenu` 不內建刪除;產品拿掉一列時照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」—— 焦點在那一列(或它的動作鈕)上 → **下一列 → 上一列 → 退路**,用同一個公開做法 `focusAfterCollectionRemoval(這一串 SidebarMenu, { removed: 那一列裡的元素, fallback, selector })`,在更新資料之前呼叫;`selector` 指到列(產品在每個 `SidebarMenuButton` 掛自己的記號,例 `data-project-row` → `'[data-project-row]'`;這一串的停靠點是列,所以落點是列、不是動作鈕)。退路 `fallback` = 這一組的動作鈕(`SidebarGroupAction`,例「新增專案」);刪掉最後一列後整組照「邊界案例 › Empty」不再渲染時,改交給側欄裡一直在的控件(例:`SidebarHeader` 的新增鈕)【AI 推導】。從列上 ⋯ 選單 / 確認框刪除也在那一下呼叫:焦點在浮層裡時這一支以「浮層關閉後要回去的那一顆」(列上的 ⋯)為準、交給浮層關閉那一步接力,不會掉到 body(同一節第 6 條,2026-11-29 BL-064)。**沒有「→ 先展開收著的父項」**:SidebarMenu 嚴格 1 層、不 export `SidebarMenuSub`(見「內容形態選擇」),這一步只屬於 `TreeView`。一鍵跳出整個側欄(F6)另談(B9)。
- **ARIA 角色不變**:維持 `ul` / `li` / `button` + `aria-current`,只加 roving tabindex(不宣告 grid / tree,所以不用 `aria-selected`)。微軟側欄的做法是在 `role="navigation"` 的抽屜 https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-nav/library/src/components/NavDrawer/useNavDrawer.ts#L39 裡掛方向鍵群組 https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-nav/library/src/components/NavDrawerBody/useNavDrawerBody.ts#L22-L27 。
- 世界級一手(釘版):Adobe 清單預設用方向鍵進列、按 Tab 整串離開 https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/GridList.test.js#L1122-L1129 ;W3C「滑過才出現的元素可用方向鍵摸到」https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L158 ;回來落在上次那一項 https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L270-L277 ;沒停過落在當前頁 https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treeview/examples/treeview-navigation.html#L344 。
- 誠實附註:GitHub 與 IBM Carbon 的側欄是每項一站(https://primer.style/product/components/nav-list/accessibility/ 、https://carbondesignsystem.com/components/UI-shell-left-panel/accessibility/),乙不是唯一做法,但不違背世界級。閘 = `scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs`(真按鍵;`--selftest` 對照組)。

### 行內動作的命中區 = 懸停底色(2026-09-24 兩次修正;標題 2026-09-27 從「= 可視形狀」改正 —— 行內動作平時只看得到圖示,判準是懸停回饋形狀,`ds-canonical/references/hit-area-canonical.md`「為什麼不寫成『命中區 = 可視形狀』」)

`SidebarGroupAction` / `SidebarMenuAction` **委派 `ItemInlineActionButton`**(`patterns/element-anatomy/item-anatomy.tsx`),所以它們的尺寸(按鈕盒 / 懸停底色)由那顆 primitive 的常數決定,本檔不重述數值 —— owner 是`patterns/element-anatomy/inline-action.spec.md` 的尺寸表,跨元件規則是`ds-canonical/references/hit-area-canonical.md`;垂直位置不歸 primitive,由宿主那一列決定 —— `SidebarGroupAction` 住 `SidebarGroupLabel` 的列尾槽(`ItemSuffix`,`../../patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」的列尾:跟前綴同一條線,群組標題這一列沒有說明 → 對第一行)。同一個群組同時可收合又有群組動作時,兩顆並排在這個槽裡:群組動作在左、收合箭頭在最右(每個可收合群組的箭頭維持同一欄),Tab 順序 = 畫面由左到右(2026-10-27 AI 推導;目前沒有消費端這樣組合,user 未裁示)。

實測(1280×900,`展示 — 側邊欄動作懸停狀態`):按鈕盒 **16×16**、懸停底色 **18×18**、圖示 **16×16**;懸停底色邊緣**內** 1px 的四面探針全部打到 `menu-action` 自己,邊緣**外** 2px 的四面分別打到`menu-button` / `menu-label`(列鈕與列文字)。**命中區 = 懸停底色,外面沒有任何隱形帶。**

#### 修正一:拿掉只在窄視窗生效的隱形外擴帶

2026-09-24 拿掉先前只在 `<md` 視窗生效、每邊 8px 的隱形帶(`after:absolute after:-inset-2 after:md:hidden`):它同時**越出宿主**、**蓋住別的可點目標**(自己那一列與緊貼在下方那一列的列鈕),同一個形狀在 `../AgentPanel/agent-panel-fab.spec.md`「遮擋與貼邊」段的「不外推」條記過;拿掉之後兩個斷點的命中區才一致,不再「同一顆鈕在窄視窗偷偷變大」。量測對照組(viewport 400px、兩列間距 0.00px,把那圈帶原樣用 CSS 打回去)與逐面命中表逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

#### 修正二:它們本來就不該是手刻的

這兩顆原是從 shadcn 改寫進來的手刻品(shadcn 原版 [sidebar.tsx#L429](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L429)),寫死 `aspect-square w-5` + `[&>svg]:size-4` = **16 圖示裝在 20 盒裡**,`inline-action.spec.md` 尺寸表的兩種組合(16 圖示配 18 底色、20 圖示配 22 底色)都不是;同一個元件裡的收合箭頭與 `inlineActions` 早已走 canonical。依 M23(DS 既有 canonical 優先於外部)與 M30(wrapper 必須繼承 primitive,不得平行宣告)改為委派。查證經過(誕生 commit、2026-10-27 的更正、兩套幾何並存的證據)逐字住同一段。

**API 破壞性變更**:`SidebarMenuAction` / `SidebarGroupAction` 從 children 改成 `icon` prop(`icon={MoreVertical}`),並移除 `asChild`。當選單或浮層的觸發鈕時從外面包:`<DropdownMenuTrigger asChild><SidebarMenuAction icon={MoreVertical} aria-label="…" /></DropdownMenuTrigger>`(`PopoverTrigger` 同);開著時自動維持滑過的底色,不用另外寫(`../../patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」)。**刻意不留 children 後備** —— M23(f):「『向後相容』不是把新裁示變成可選的理由」。消費端(`work-management` 的 `AppSidebar.tsx`)在升版 PR 裡一併改。

**user 核准(2026-09-25,逐字)**:「「側欄按鈕從 20 改成 18」這按照我們的ds設計規則改的，可以通過」。核准的對象是「委派 `ItemInlineActionButton`、懸停底色 20 → 18」這一項可見改動。同一顆 primitive 連帶的兩個結果—— 圖示與底色貼齊右緣後約右移 2px(`SidebarGroupAction` 另貼上緣約上移 2px —— 2026-10-27 查明貼上緣本身就是錯位,修前 md 圖示中線比標題文字高 8px,已改住標題列列尾槽)、按下時多一層較深的底色(`item-anatomy.tsx` `ItemInlineActionButton` 的 `group-active/action:bg-neutral-active`)—— 屬於「按照 ds 設計規則」的同一個來源,**視為一併核准是 AI 推導**,不是 user 逐字。

**依據不是觸控尺寸建議。** 尺寸以滑鼠指標的精度為前提,觸控門檻類的外部準則本 DS 不採納為尺寸依據(user 2026-09-24 原話與已知準則清單 → `../../../ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」,本段不重述);本節每一個數字都不是從那裡推出來的。

**為什麼可以小於 24**:`../../tokens/uiSize/uiSize.spec.md`「元件高度地板」的 24px 只管**可獨立存在**的互動元件,同一段明文把「元件內部的 Inline Action」交給宿主元件的 spec 定義 —— 現在那份定義是`patterns/element-anatomy/inline-action.spec.md`的尺寸表。

**之後要改這裡的判準**:想放大命中區,就把**可視形狀**一起放大(讓底色真的變大),不要再長一圈看不見的帶。

**Canonical 實作**:`ItemInlineAction` + `ItemSuffix`(`item-anatomy.tsx`)。尺寸與顏色照 `inline-action.spec.md`。

**何時用**:
- ✅ Favorites / Bookmarks 類 user data item 的 hover-reveal 「⋯」/「×」
- ✅ Project item 的 quick action(rename / delete)
- ❌ 主導覽 item(應該聚焦導覽意圖,不放行為按鈕)
- ❌ 收合選單的觸發器(用 `<SidebarGroup collapsible>` label trigger,不要塞在 suffix)

---

## 放不下時(AppShell 的 Menu)

放在 AppShell 裡時,Menu 何時並排、何時暫藏、何時變左側浮層,全部照 `../AppShell/app-shell.spec.md`「版面規則」(用各區最小寬現算,**沒有 768 斷點**;2026-10-14 user 規格)。本元件負責各形態的長相:
- **並排**:展開的 Menu 佔版面(有細列時取代細列的位置),右緣 `ResizeHandle` 可拖寬(user 規格 U:4);寬度 = 內容類型的最小 / 初始 / 最大與寬度紀錄(「版面規則」§1、§7)。API:`<Sidebar contentType widthRange={{ min, initial, max }} defaultWidth? onWidthCommit?>`(只在 AppShell 裡有作用;Menu 最大寬產品必給,沒給時開發階段警告、最大 = 初始)。在 AppShell 裡 Menu 是版面列的一員(正常排版,不再 `position: fixed`;`viewportInsetTop` 只對單獨使用的 Sidebar 有作用)。
- **暫藏 / 關閉**:有細列(`collapsible="icon"`)就只剩細列,再窄也不消失、細列上的圖示照常可換頁;沒細列就什麼都不剩。`data-state` / `data-collapsible` 與 `useSidebar().state` 跟**畫面**走(暫藏時開關紀錄 `open` 是 true、畫面是收起);`useSidebar()` 2026-10-14 起不再有 `isMobile` / `openMobile` / `setOpenMobile` / `mobileOpenerRef`(破壞性)—— 要知道整個 Menu 此刻的顯示方式讀 `useAppShell().display.menu`;要知道**呼叫的這一份**畫在浮層裡還是版面上,讀 `useSidebarSurface()`(下方「同一份內容、畫兩份」)。
- **左側浮層**:以 Sheet 承載(z-50),從版面左緣開始、蓋住細列;寬度照紀錄(與並排共用),可拖,右側至少留 `--layout-space-viewport-inset`;點外部或 Esc **收回暫藏**、開關紀錄仍是開(「版面規則」§3、§9;拖過浮層把手之後點外部照樣收回 —— 把手預設不擋 pointerdown,`../../patterns/resize-handle/resize-handle.spec.md` API)。底色沿用 Sheet 的遮蓋型 `--surface-raised`,**不覆寫成 `bg-surface`**(深色模式半透明,底下內容透出;「版面規則」§9「底色」)。無障礙名稱 = 只給讀屏器的 `SheetTitle`「選單」,**不包 `SheetHeader`**(它內建「關閉」×,藏起來仍在 Tab 順序 —— 浮層第一個 Tab 會停在看不見的鈕上;2026-10-15 r1b 複驗 N2 / N4)。AppShell 放在比視窗小、帶 transform 的容器裡時,浮層經 `<AppShell portalContainer>` 傳送進那個容器(「版面規則」API)。
- **同一份內容、畫兩份**:浮層開著時,Sidebar 的 children 同時畫在版面上的細列(被浮層蓋住)與浮層裡(細列在浮層開著時保留,版面不跳;依據與出處見 `../AppShell/app-shell.spec.md`「版面規則」§6 末條)。DS 自己的有狀態部分兩份共用:選取(`activeId`)、可收合群組的展開(`SidebarGroup` `value`,上方「SidebarGroup 收合」)都住在 `SidebarProvider`。**只該出現在其中一份的東西,讀這一份自己的 `useSidebarSurface()`**(`"flow"` 版面上 / `"overlay"` 浮層裡;單獨使用、`collapsible="none"` 一律 `"flow"`)—— 例:`primary-header` 浮層頂排補回的品牌與帳號只在浮層那一份;讀整個 Menu 的 `useAppShell().display.menu` 會讓兩份同時成立,細列那一份也長出標頭、圖示下跳(2026-10-15 r1b 複驗 F4)。細列圖示的 Tooltip 同理只給版面上那一份(見「A11y 預設」)。**consumer 放進 Menu 的其他有狀態元件必須受控**(狀態放在 Menu 外,例:TreeView 的 `expandedIds` + `onExpandedChange`、搜尋框的 `value`),否則兩份各記各的 —— 浮層裡展開的樹節點,回到並排時又是收起的。**被蓋住的那一份不畫浮層**(2026-12-22):放進 Menu 的 Dialog、Sheet、FileViewer、Popover、選單、Tooltip 等,開關狀態照上一句放在 Menu 外也只會打開一份;Menu 浮層收回時(例:手機轉橫向、放寬成並排)還開著的,換成版面上那一份接著畫,欄位裡還沒交給 `value` 的字不保留。實作 = DS 每個畫到頁面最外層的浮層都經 `../../lib/overlay-portal.tsx`(修前兩份同時打開、互相標成 `aria-hidden`:字打不進去、`Esc` 後焦點掉到頁面、Popover 一打開就關;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` L-*)。產品直接拿第三方套件做、會畫到頁面最外層的浮層不經這一層 → 寫在 `<Sidebar>` 外。
- **寬 0 時沒有分隔線**:容器的分隔線(左側 `border-r`、右側 `border-l`)只在這一欄看得到寬(展開 / 細列)而且右緣沒有拖寬把手時畫(可拖時線由把手畫,一條線一個 owner);`offcanvas` 收掉寬 0 = 沒有欄,也沒有線(2026-12-01,BL-103:修前條件借「可不可拖寬」當代理,收掉時 0 寬容器仍畫 1px,iPad 上與 AppShell 外左側 App Bar 的線並排看起來特別粗;`sidebar.tsx` `drawsEdgeLine`;閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` offcanvas 收起 border 0 / 細列 ≥ 1)。
- **寬 0 時不可操作**:沒有細列(`collapsible="offcanvas"`)的 Menu 收掉(關閉、暫藏,或浮層開著時版面上那一份)時寬 0,裡面的選單項設 `inert` + `aria-hidden`,不留在 Tab 順序與無障礙樹(WCAG 2.4.3 / 2.4.7;2026-10-14 審查抓到 Tab 落在寬 0 的選單項)。有細列時細列看得到,照常可操作。單獨使用的 offcanvas Sidebar 收起時同一條(寬 0 與 inert 由同一個值導出,見上方「Collapsible」)。浮層開啟狀態**不持久化**。垂直方向沿用 2026-10-14 前的窄版 Sheet:從視窗頂端起,`primary-header` 時**蓋住 global top bar** → consumer 在浮層頂排補品牌 / 帳號(**只在浮層那一份**:讀 `useSidebarSurface()` + `useAppShell().layout`;rule owner = `../AppShell/app-shell.spec.md`「WorkspaceBrand 放置 SSOT」與「帳號入口(Account entry)放置 SSOT」的浮層精修子句,本處不重述)。
- `collapsible="none"` 不能用在 AppShell 的 Menu 位置(「版面規則」§12)。不在 AppShell 裡單獨使用時,Sidebar 一律並排(AI 建議,在 user 以 D:10 核准的 D:30 清單(新增項 N14);user 規格只管 AppShell)。

---

## 持久化與快捷鍵

- **Cookie**：`sidebar_state`, 7 天。SSR 環境下 `SidebarProvider` 必須接 `defaultOpen` 從 server cookie 傳入以避免 hydration flash
- **快捷鍵**：`Cmd+B` / `Ctrl+B` 切換收合（VS Code、shadcn 一致，不要發明新鍵:VS Code [layoutActions.ts#L288-L309](https://github.com/microsoft/vscode/blob/ccf7045f40625e4ed0080da9c65dc342f7cfa132/src/vs/workbench/browser/actions/layoutActions.ts#L288-L309)、shadcn [sidebar.tsx#L33-L101](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L33-L101)）
- **只有可收合的側欄接 ⌘B、寫 cookie**(2026-11-26 修正,產品 canary 回報 C13;本段兩條是既有規則的落實,不是新規則):快捷鍵與 cookie 記的都是「收合狀態」,`collapsible="none"`(上方 Mode 表「不可收合」)沒有這個狀態 → 它的 Provider **不攔** `Cmd+B` / `Ctrl+B`(不 `preventDefault`,讓給同頁其他側欄或瀏覽器)、開關**不寫** `sidebar_state`(修前照寫,會蓋掉同頁可收合那一份的紀錄)。實作:`<Sidebar>` 把 `collapsible` 登記回 Provider(`sidebar.tsx` `SidebarInternals.setCollapsible`)。**沒有任何 `<Sidebar>` 登記的 Provider 同一條**(2026-12-01,BL-002):只拿來給頁內子頁選單的列 context(上方「路徑 A」的程式給法),沒有收合狀態 → 不攔 ⌘B、不寫 cookie(修前照攔照寫:頁內子頁選單放在 modal 對話框裡時,在裡面按 ⌘B 寫掉 app 側欄的收合紀錄;閘同一支 K-cmdb-rowonly / K-cmdb-rowonly-cookie)
- **modal 浮層開著時,背景頁的側欄不接 ⌘B**:modal 的 Dialog / Sheet 開著時,浮層以外整頁對使用者不可操作,在浮層裡按的 ⌘B 不得切到背景頁的側欄、不得寫 cookie(修前頁面的 Provider 比浮層裡的先註冊監聽,實際被切的是背景那一份)。例外:浮層就是這個側欄自己的 Menu 浮層(`../AppShell/app-shell.spec.md`「版面規則」§9,在浮層裡按 ⌘B 收回它)。判斷只有一支 `../AppShell/modal-background.ts`(AppShell 的 ⌘. 共用):被標 `aria-hidden` / `inert`,或頁面上有開著的對話框 —— 不能只看 `aria-hidden`,頁面有 `aria-live` 區(AI agent 對話區)時 Radix 會保留它的祖先不標。機械閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` K-cmdb-modal / K-cmdb-live / K-cmdb-none-cookie(與 Esc 分層同一類:按鍵歸焦點所在那一層;真按 ⌘B 量背景側欄狀態、cookie 有沒有寫、`defaultPrevented`,三處修正各有拿掉必紅的突變,CTRL-cmdb 證明量具看得到)

---

## 尺寸規範

元件 scope 的 design token(側欄的值;宣告住 `sidebar.css`,2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來、名字與值不變,由對外彙總檔 `styles/tokens.css` 匯入;分類見 `../../tokens/token-registry.json`)。**放在 AppShell 裡時,寬度由 Sidebar 的 `widthRange` 設定(`initial` = 預設寬;`defaultWidth` 是產品自存的使用者寬度紀錄,不是預設寬);單獨使用沒有寬度參數。token 只是產品沒設時的預設值,產品不寫**(產品也不讀這幾顆;產品不寫的直接依據是下面的 4甲,主題甲的範圍讀法見 `../../tokens/token-system.spec.md`「誰可以讀」AI 推導 ①)。來源:user 2026-11-10 對「產品要自己設的值(例如側欄寬):每家都是做成元件參數」回「想補充一下，我也覺得這種方向才是對的吧？？？」(問句,逐字);同日決策頁正式選 token 第 4 題「4甲」(要設定的值只走元件參數,側欄 4 顆不開放產品覆寫 —— 「4 顆」是當天的數量;本句兩次改寫前的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**2026-11-13 起現行剩 2 顆**(AI 的工程修正;`--sidebar-width`、`--sidebar-width-icon`):最小寬 `--sidebar-width-min` 收回 AppShell 的常數、圖示欄 `--sidebar-menu-icon-size` 退場改成元件內變數,兩顆的去處與理由見表下「2026-11-13 兩顆退場」:

| Token | 預設值 | 用途 |
|-------|--------|------|
| `--sidebar-width` | `15rem` (240px) | 產品沒設時 Menu 的初始寬。產品沒設時 Menu 與 Right panel 的最小寬也是 240,住 `../AppShell/app-shell.tsx` 的常數 `PANEL_WIDTH_MIN_DEFAULT`(2026-11-13 前是 token `--sidebar-width-min`)。user 2026-05-21 原話(commit `e58576a6`):「--sidebar-width: 15rem = 240px,然後--sidebar-width-min就先設成240px吧,讓drag resize有一個最小寬度,aside應該也要一起參照」。2026-10-14 起產品設的最小 / 初始 / 最大為準,DS 不再硬夾(`../AppShell/app-shell.spec.md`「版面規則」§1)|
| `--sidebar-width-icon` | `calc(2 * var(--layout-space-loose, 1rem) + var(--sidebar-rail-icon-slot, 1rem))`(第二項 = 圖示欄,元件內變數,見表下) | icon 模式寬度(2026-05-21 v3 撤回 `3rem` hardcode,改 geometry formula 保證 icon center x = loose + icon/2 在展開/收合一致,跟 chrome-header-height 解耦;這條保證適用於圖示列、沒開 `uniformPrefix` 混用 —— 頭像列與開了 `uniformPrefix` 的圖示 / 頭像混用列收合時移到細列中線,展開與收合的中心不同,見 `../../patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-icon-size` / `--item-avatar-size`」;AI 2026-11-13 補的範圍,同日實量相符(混用列 28 → 24、頭像列 28 → 24))。**圖示欄 = 這個 Sidebar 畫出來的圖示寬**(`ICON_SIZE[size]`:sm / md 16、lg 20),所以細列寬隨密度(loose,看版面間距那一軸)與 `size`(圖示)各自變:**標準密度 × sm / md = 2×16+16 = 48、標準密度 × lg = 2×16+20 = 52、寬鬆密度 × sm / md = 2×24+16 = 64、寬鬆密度 × lg = 2×24+20 = 68**。換了密度的區塊裡也照區塊的密度算:寬鬆密度頁面裡鎖回標準密度的區塊 = 48、標準密度頁面裡局部放大的區塊 = 64(size sm / md)。公式住 `sidebar.css`「衍生值」段,在每個換密度的元素與 `SidebarProvider` 外層(`data-sidebar="wrapper"`)上重算(2026-11-11 前只寫在 `:root`,區塊裡會沿用整頁的值。閘 `scripts/tests/test-density-subtree-token-parity.mjs`)。「展開 / 收合圖示中心一致」與上面四格數字由 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 的 R8 在真頁面上量(真按開關;兩種密度 × size md / lg、區塊密度、AppShell 共十二格;其中 R8d 直接讀本列「標準 / 寬鬆密度 × … = …」這四個數字,改這句的寫法要同步那支閘的讀法)|

**2026-11-13 兩顆退場**(AI 照本節的幾何保證與 `../../tokens/token-system.spec.md` 第 0 題做的工程修正,user 沒有決定過這個改法(只問過一句,原話見 `../../tokens/token-system.spec.md`「搬家與收回的紀錄」)):

- **圖示欄不再是 token**(圖示欄曾跟著密度變、畫出來的圖示卻跟著 `size` 變,收合前後各跳 2px 的經過與 commit 出處 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。圖示欄由 `SidebarProvider` 外層設成元件內變數 `--sidebar-rail-icon-slot`(= `ICON_SIZE[size]`),公式在外層重算,`SidebarProvider` 以外用備用值 `1rem`。它**不是 token**:不在 `:root` 宣告、不登記分類表,產品不讀不寫(只有 Sidebar 自己讀、又不隨密度或主題切換的值不開全系統的名字)。舊名 `--sidebar-menu-icon-size` 已不存在。
- **最小寬收回 AppShell 常數**。當時的 `--sidebar-width-min` 只有 AppShell 在讀、固定 240、不隨密度變、產品不讀 → 改成 `../AppShell/app-shell.tsx` 的 `PANEL_WIDTH_MIN_DEFAULT`(同一個 240,畫面零差異);Menu 與 Right panel 仍讀同一個值。

**用 rem**：跟隨 root font-size，支援 accessibility 等比例縮放。**不用 layoutSpace / uiSize 推導**：sidebar width 是容器維度，不是間距或元件內高度，語意不同；耦合會讓寬度跟間距連動。**15rem** = 240,user 2026-05-21 定的「--sidebar-width: 15rem = 240px」(全文見上表 `--sidebar-width` 那列,commit `e58576a6`);浮層與並排共用同一份寬度紀錄,沒有浮層專用寬(2026-10-14 前的 `--sidebar-width-mobile` 18rem 隨 768 抽屜退場)。`--sidebar-width-icon` 用 geometry formula(2026-05-21 v3)`calc(2*loose + 畫出來的圖示寬)` 保證 collapse/expand icon center x 一致。

---

## 禁止事項

- ❌ **使用 SidebarMenuSub / 讓 SidebarMenu 超過 1 層**——用 TreeView 或 in-page secondary nav
- ❌ **Hover flyout / popover 顯示 tree 或 sub-items**——cascading menu 要滑鼠沿窄路徑移過去、稍偏就收起,觸控與鍵盤都用不到;要看子項就用 TreeView 展開或進頁面
- ❌ **純分組 header 用 SidebarMenuItem**——icon 模式變死 icon，用 SidebarGroup
- ❌ **點 icon 順便展開 sidebar**（expandOnClick 副作用）——行為不可預測
- ❌ **把 user data 塞 SidebarMenu**——即使只有 3 項，只要使用者可新增就是 tree
- ❌ **在 Sidebar 內放路由邏輯**——路由是 consumer 的事，用 `asChild` 包自家 Link / router
- ❌ **硬寫寬度到子元件**——子元件應完全自適應 Sidebar 寬度
- ❌ **AppShell 的 Menu 用 `collapsible="none"`**——AppShell 的面板皆可開關(`../AppShell/app-shell.spec.md`「版面規則」§12)

---

## 與其他元件的關係

- **TreeView**：放在 SidebarContent 內；icon 模式的隱藏見「規則 3」；`context="sidebar"` 讓 TreeView 使用 sidebar padding token
- **Command（Cmd+K）**：icon 模式下深層頁面跳轉的逃生艙
- **Tabs**：Settings 等頁面的 in-page secondary nav
- **DropdownMenu**：SidebarHeader 的 workspace switcher、SidebarFooter 的 user menu
- **Avatar**：SidebarFooter 顯示當前使用者

---

## 判斷決策樹

```
Variant：目前僅 sidebar（floating 刻意不做 / inset 規劃中未實作，見「Variant」段）

Collapsible：內容優先低頻導覽 → offcanvas；扁平高頻切換 → icon；超簡單 → none（AppShell 的 Menu 不可）

內容：
├─ designer 1 層固定導覽       → SidebarMenu
├─ user data / 階層 / 可新增   → TreeView
├─ 兩者都有                     → SidebarMenu + TreeView 分區
└─ Settings 等有子頁的頁面      → in-page secondary nav（不塞 sidebar）
```

---

## StateBehavior(Sidebar 層級特有)

Item-level default / hover / selected / disabled **色彩**完全共用 item-anatomy row primitive(`patterns/element-anatomy/item-anatomy.spec.md`),由 `ColorMatrix` 用 4 個 state 的完整 token 對照表承載(state-driven 色彩表)。SidebarMenuButton(獨立 cva)無 `:active` press state——對齊 MenuItem / TreeItem 同族 row-button,`--neutral-active` 僅由 inline-action 子按鈕消費(item-anatomy.tsx group-active/action),menu button 本體不套用。Sidebar 的 `StateBehavior` story 則展示 **container 層級的結構狀態切換**:三種 `collapsible` 模式(offcanvas / icon / none)、Cmd+B / SidebarTrigger toggle、icon mode 下 label 隱藏 + Tooltip 代償、跨 session cookie 還原——這些是 shell 層級特有的行為,不存在於 row item primitive。

---

## A11y 預設

- **Landmark**:`<Sidebar>` 目前渲染 `<div>`(三種 collapsible 分支皆然),**不自帶** `<nav>` 元素或 `role="navigation"`、`aria-label`。consumer 若要 page-level navigation landmark,需自行在 `<SidebarContent>` 裡、導覽群組外包 `<nav aria-label>`(在 AppShell 裡要包在這裡,Menu 浮層那一份才也在地標內;依據與範例 → `../AppShell/app-shell.spec.md`「A11y landmark」sidebar 列;單獨使用時包住 `<Sidebar>` 亦可)。**`SidebarHeader` 一律 `role="none"`**,不當 banner(2026-12-12 BL-382 M-01;`../../patterns/header-canonical/header-canonical.spec.md`「7. Element contract」)。
- **Active item**:`SidebarMenuButton` 帶 `id` + 命中 `activeId` 時自動加 `data-active="true"`,呈現選取底色（`bg-neutral-selected`)。**選中 × 互動疊加(2026-08-11,owner = `item-anatomy.spec.md` 同名格)**:滑鼠 hover 當前項**釘住不變**(先前無規則、靠編譯順序,現為顯式 class);鍵盤焦點停在任何項目都**畫框**(`focus-visible:focus-ring-inset`,2px 內描邊,選單鈕撐滿側欄寬 → 內描邊;當前項 = 框疊在選中底色上),焦點**不改底色**(底色只屬於 hover 與 `data-active`)—— owner = `ds-canonical/references/focus-canonical.md` 規則二,user 2026-09-09 拍板(逐字:「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」,`../../../ds-canonical/references/focus-canonical.md` 來源總帳同一則;2026-09-07 只補當前項的那版 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**當前項同時設 `aria-current="page"`**(2026-09-24 補)—— 先前只有純樣式的 `data-active`,螢幕閱讀器讀不到「你現在人在這一頁」。三份一手來源都用 `aria-current` 標當前項:W3C APG Disclosure Navigation 範例(`'page'`,[disclosureMenu.js#L218-L222](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/disclosure/examples/js/disclosureMenu.js#L218-L222))、GitHub repo 導覽(`"page"`,github.com 實際 DOM 2026-11-05 讀回)、Primer TreeView(值是 `'true'` 不是 `'page'`,[TreeView.tsx#L393](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/TreeView/TreeView.tsx#L393))。它與 `aria-selected` 是兩件事(WAI-ARIA 1.2 `aria-current` 的 Note 明文說可並存):current = 你現在人在這一頁;selected = 這個控件裡被挑中的那一項。側欄導覽要表達的是「你現在在這一頁」,而且 ARIA 角色維持 `ul` / `li` / `button`、沒有宣告 grid / tree 這類 composite 角色,所以用 current 不用 selected —— 2026-09-25 起一串只佔一個 Tab 停靠點、方向鍵在裡面走(見「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點」),這條不變。**純 SR 語意,零視覺變化。**`variant="meta"` 永不參與 selection（`data-active` 永遠 false）。
- **快捷鍵不衝突**:`Cmd+B` / `Ctrl+B` 與 shadcn/ui Sidebar 同一組鍵(`SIDEBAR_KEYBOARD_SHORTCUT = "b"`,<https://github.com/shadcn-ui/ui/blob/a9c1da49ec4eab488dc99c69ae20a7ffaa4897d4/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L33>;判斷 `key === "b" && (metaKey || ctrlKey)` 後 `preventDefault` + toggle,<https://github.com/shadcn-ui/ui/blob/a9c1da49ec4eab488dc99c69ae20a7ffaa4897d4/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L95-L109>),VS Code「Toggle Primary Side Bar Visibility」也是 `CtrlCmd+B`(<https://github.com/microsoft/vscode/blob/4d72ba07ae257c404a23781b2ee2275ada05017c/src/vs/workbench/browser/actions/layoutActions.ts#L307-L310>)。DS 內建在 `SidebarProvider` 的 `window` keydown handler,同樣 `preventDefault` + toggle,避免穿透到瀏覽器(`Cmd+B` 在 Safari 是 favorites)。**三道 guard(2026-07-05 D4 修)**:(1) `defaultPrevented`——app 層 editor 已處理同快捷鍵時不 double-fire;(2) IME 組字中不攔(判準全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing`:`isComposing` 或 `keyCode === 229`,2026-09-30 補後者);(3) 可編輯 target——`<input>` / `<textarea>` / `contentEditable` 內按 `Cmd/Ctrl+B` 不 toggle。第 (3) 道是本 DS 自己的理由,不是抄來的:可編輯區裡這組鍵常是粗體等編輯指令,編輯語意優先(上面 shadcn 那段 handler 沒有這一道,任何地方都 toggle)。**目前無 opt-out prop**(無 `disableShortcut`)。
- **Collapsed accessible name(2026-07-05 D4 修)**:icon 模式 label 以 `sr-only` 視覺隱藏(非 display:none),SidebarMenuButton 對 SR 保留 accessible name(WCAG 4.1.2);Tooltip 僅 hover 提示、不供名;badge / inline actions 仍 display:none(補充資訊,供名責任在 label)。
- **Tooltip 只給細列**:`SidebarMenuButton` 的 `tooltip` 只在**版面上那一份收成細列**時會開;展開的 Menu(並排或浮層)看得到字,Tooltip `open={false}`(元素樹不換、只切 `open`,全 DS 同一條:`../../patterns/element-anatomy/truncated-text.spec.md`)。不得用 `TooltipContent hidden` 藏:藏起來的提示仍會開、吃掉第一下 Esc、`aria-describedby` 念兩次(修前實測 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。
- **Menu 浮層 focus trap**:AppShell 判定 Menu 為浮層時以 Sheet 承載,Radix Dialog 自帶 focus trap + Esc dismiss(詳 sheet.spec.md;Esc / 點外部 = 收回暫藏)。開啟時焦點落點照 Sheet 預設(沒有 body 標記 → 落在浮層殼上),**殼不畫焦點框**(`ds-canonical/references/focus-canonical.md`「問題一之二」E 類,與 FileViewer 殼同一種;AI 推導,2026-10-14),選單項各自畫框。**開關鈕 `aria-expanded`** 跟畫面(展開的 Menu 看得到 = true,暫藏 / 關閉 = false)並以 `aria-controls` 指向 Menu(`../AppShell/app-shell.spec.md`「版面規則」§10)。**關閉焦點還原**:浮層 Sheet 無顯式 `<SheetTrigger>`，SidebarTrigger 會直接傳入自身作為 opener；快捷鍵路徑則在叫出浮層前記錄當下聚焦元素。Sheet 關閉時透過 `onCloseAutoFocus` 還原仍連線的 opener；若 opener 已卸載則不強搶焦。還法全 DS 一支 `../../lib/overlay-focus-return.ts` `returnFocusToOpener`(沒有觸發點 + modal;指標關閉不畫鍵盤框、焦點已被別處接走不搶;2026-09-30 自本元件自建那份收成共用)。
- **Provider cardinality**:一頁只掛一個帶 `<Sidebar>`(會收合)的 Provider;頁內子頁選單的 Provider 不算(見「Settings 這類有子頁的頁面」)。多個會收合的 Provider 的 local trigger 仍各自隔離，但 document-level Cmd/Ctrl+B shortcut 沒有 active-provider arbitration，不屬支援拓撲。
- **Collapsible group**:`<SidebarGroup collapsible>` 的**尾端 chevron button**(`Collapsible.Trigger asChild` 包 `ItemInlineActionButton`)帶 `aria-expanded` + `aria-controls` 指向 GroupContent id,SR 可朗讀展開狀態(label 本身維持 `role="presentation"`,不承載 aria-expanded)。
- **Sticky header / footer focus order**:Tab 順序按 DOM 順序 — Header → Content → Footer,開關鈕也照這個順序:Pattern B 的緊接在跳過連結之後,Pattern A 的在整個側欄之後(要快速到達用 ⌘B 或跳過連結)。Content 的捲動區本身不是停靠點;每一串 `SidebarMenu` 各佔一站、串內用方向鍵(見「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點」);群組收合鈕、`SidebarGroupAction`、`TreeView` 各自一站。
- **不使用 `SidebarMenuSub`**:避免 nested menu aria-tree 複雜度,階層交給 TreeView(`role="treegrid"`,`aria-level` 住在列上;2026-09-25 由 `role="tree"` 改,待辦總帳 B9,見 `../TreeView/tree-view.spec.md`「ARIA」)。

---

## 邊界案例

- **Disabled item**:SidebarMenuButton `disabled` prop 走 native button disabled(`text-fg-disabled` + 不觸發 onClick + 不可聚焦,`↑` `↓` / `Home` `End` 自動跳過、不會成為這一串的 Tab 停靠點);**不自動設 `aria-disabled`**——cva 另備 `aria-disabled:` 樣式,consumer 自傳 `aria-disabled`(如 asChild 非 button host)時同樣式生效。
- **第一次掛上不滑開**(2026-12-01,BL-145):展開 / 收合的寬度過渡(`transition-[width] 200ms`)只給掛上之後的寬度改變(按開關、⌘B、版面切換);第一次定寬那幾格不過渡 —— 掛上後第一個畫面畫完才掛過渡(`sidebar.tsx` 的 `Sidebar`:狀態 widthMotionArmed 在掛上後兩個畫面才設為 true)。修前 AppShell 在掛上時量版面、登記面板,寬度的「改變前樣式」被定在細列 48,主側欄佈局一載入 Menu 就從 48 滑到 240(約 90ms;workspace 平台殼為此掛載後 300ms 才開轉場,現在可以拿掉)。同下一條「持續存在的 chrome」:載入時不讓 shell 改形。閘 `scripts/gates/static/app-shell-first-mount-width-invariant.mjs`(第一次掛上寬度序列沒有中間值;按開關仍有過渡)。
- **Loading(nav data-fetch)**:async nav tree fetch 時 consumer 應在對應 group 內渲 3–5 條 `SidebarMenuSkeleton`(列高跟著側欄尺寸)而非 Empty + spinner — Sidebar 是持續存在的 chrome 不是 panel，skeleton 能保留導覽列的空間與節奏，不讓內容載入時整個 shell 改形。
- **Empty(no nav items)**:罕見場景(用戶無權限 / 全空 workspace)。若整個 group 無 item,consumer 應 conditional 不渲該 group(不渲空 group label);若整個 sidebar 無 item,可能該 hide sidebar(走 layout context 不渲)。不渲空白 sidebar。
- **Dark mode / density**:Sidebar 為 chrome surface,走 chrome-header token 自動 adapt;density 預設 lock 跟隨 app density chrome token,不獨立 own。
- **Collapsed mode(icon-only)**:label / inline actions suffix 隱藏,只留 icon(hover tooltip 為 opt-in — 未傳 `tooltip` prop 的 collapsed button 無 hover 提示,collapsed 導覽 button 建議都傳 `tooltip`);TreeView 整區隱藏,重新看階層資料的唯一路徑 = 展開 sidebar(完整規則見「Icon 模式的行為規則」段)。

---

## 相關

- `../TreeView/tree-view.spec.md` — 階層樹元件（user data、任意深度）
- `../DropdownMenu/dropdown-menu.spec.md` — Header / Footer 常用的下拉選單
- `../Tabs/tabs.spec.md` — in-page secondary nav（不塞 sidebar 的子頁切換）
- `../Menu/menu-item.spec.md` — SidebarMenuButton 的 item-layout 共用規則
- `../Command/command.spec.md` — Command palette，icon 模式下的跳轉逃生艙
- `../Sheet/sheet.spec.md` — Sheet，暫時性側邊面板的替代（Menu 浮層的承載，詳「A11y 預設」）
- `../AppShell/app-shell.spec.md` — 「版面規則」：Menu 何時並排 / 暫藏 / 浮層、可拉上限、細列、寬度紀錄

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `account-menu.spec.md`
- `agent-panel.spec.md`
- `app-shell.spec.md`
- `breadcrumb.spec.md`
- `calendar-parts.spec.md`
- `columns.spec.md`
- `density.spec.md`
- `header-canonical.spec.md`
- `overlay-surface.spec.md`
- `scroll-area.spec.md`
- `sheet.spec.md`
- `tree-view.spec.md`
- `uiSize.spec.md`
