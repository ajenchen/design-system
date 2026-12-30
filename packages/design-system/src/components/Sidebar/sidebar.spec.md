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
    when: "緊湊空間:用 md 真的放不下時;對齊 field-height-sm。對話框裡的左導覽跟主側欄同一個尺寸,用預設 md(Dialog body 屬 md 檔,見 patterns/overlay-surface/overlay-chrome-sizing.spec.md「Size canonical」)"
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

> **Foundational SSOT rationale**(2026-04-24 approved):
> Sidebar 有獨立 `sidebarMenuButtonVariants` cva(列高與字級跟 MenuItem 同消費 `ROW_PADDING_BY_SIZE`,改一處全同步;hover 色彩等其餘 class 各自寫,改動時兩邊一起看)+ 20+ Sidebar-specific features SSOT(Chrome header/footer 高度 / Collapsible / Icon 模式 / SidebarTrigger 位置 / 放不下時 / 持久化 / 快捷鍵 / Group 收合 / Single selection / Inline actions / Keyboard shortcuts),scope > 單一 MenuItem consumer。Full cva consume 提案經二次評估 declined(2026-04-24,詳 `governance/planning/row-primitive-consolidation.md.rejected.20260424.md`)— ROW_PADDING_BY_SIZE token SSOT 已是 practical best。

## 定位

**應用程式的主導覽外殼**——頁面固定的側邊導覽容器，支援展開 / 收合、放得下並排 / 放不下暫藏或左側浮層(在 AppShell 裡照 `../AppShell/app-shell.spec.md`「版面規則」)、扁平選單與階層樹兩種內容。

**實作基礎**：基於 Radix Collapsible + Radix Slot（shadcn Sidebar 模式改寫:Slot 見 [sidebar.tsx#L7](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L7)、可收合群組用 Collapsible 見 [sidebar.mdx#L342-L353](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/components/radix/sidebar.mdx#L342-L353)）+ 橋接 DS token。

**Layout Family**：本元件是 `patterns/element-anatomy/item-anatomy.spec.md` 所擁有的 **Family 1（Menu item layout）** 消費者。結構繼承其「Menu item layout」章節的 scanning-mode 規格。

**不是**：NavigationMenu（水平導覽）、Tabs（同層切換）、Command Palette（跨頁搜尋）、Sheet / Drawer（暫時性面板）。Sidebar 是**持續存在**的主骨架。

---

## 何時用

- **多頁 app 的主導覽**：左側 workspace + channel / project 清單(目的地多、要常駐可見)
- **需要在所有頁面持續存在的導覽**：文件網站的章節跳轉
- **workspace 切換 + 功能分組並存**：頂部 workspace switcher + 下方常用功能 + 底部 settings
- **需要展開 / 收合但不消失**：放不下時收成細列（icon bar），放得下展開完整 label

主側欄旁邊再放一個側欄：DS 不定義，見「路徑 A」。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 頁面頂部水平導覽（單頁品牌、行銷站、電商）| 自訂 Nav / NavigationMenu | Sidebar 專於垂直結構、持續存在 |
| 同一個對象底下的平行內容（總覽 / 成員 / 設定）| `Tabs` | 換的是同一個對象的內容;換到別的主功能才是 Sidebar(只有兩個以下主功能的,見最後一列)|
| 暫時性的側邊面板（看完就關的 detail pane；與主區並用 → `AppShellAside`）| `Sheet` | Sheet 可以被關閉消失，Sidebar 持續存在 |
| 跨頁搜尋 / 快速跳轉 | `Command`（Cmd+K palette）| Sidebar 是持久清單，Command 是即時查詢 |
| 少於 3 個頂層項目的 app | 頂部 tab bar（`size="lg"` 的 Tabs，`../Tabs/tabs.spec.md`「何時不用」）或直接頁面 | Sidebar 的視覺成本對小 app 過高 |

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
          ├─ SidebarMenu           扁平選單（永遠只有 1 層）
          │    SidebarMenuItem
          │      SidebarMenuButton   ← icon 模式下 consumer 應確保每個 item 有 icon（否則 collapsed rail 出現空槽；非元件強制）
          │      SidebarMenuBadge    ← 右側 badge
          │      SidebarMenuAction   ← 列尾動作（預設一直顯示，`showOnHover` 才滑過出現）
          │
          └─ TreeView              階層樹（會長出子層的 user data、任意深度）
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

**個別覆寫**（少見）：若某個 button 特別需要不同 size，可在 `SidebarMenuButton` 傳 `size` prop 覆寫 context 值。這一列的列高、字級、圖示、頭像與列尾動作一起換。

**Row geometry 對齊 item-layout**：sm/md/lg 三個 size 的 row height / text size / icon size 跟 `TreeView` / `MenuItem` 完全一致——跨元件視覺無縫。

**Row size 跟 density 的差別**：
- **Size variant**（sm/md/lg）是 **consumer 的風格選擇**，決定 sidebar 整體 row 大小
- **Density**（md/lg）是**全域 UI 設定**,影響所有 `--field-height-*` tokens 的實際值
- 兩者**獨立**:size="md" 在 density="md" 下是 32px row、在 density="lg" 下自動變 36px row。收成細列時兩者各管一半:細列寬 = 2 × `--layout-space-loose`(跟 density)+ 這個 size 畫出來的圖示寬(sm / md 16、lg 20),四格數字見下方「尺寸規範」
- 標頭的高度只跟 density 變、不跟 `size` 變(見「Chrome header / footer 高度」)

**SidebarFooter 屬「列式 footer」**:`border-t` + `py-2` + **左右內距 0**(左右留白由列自己帶),高度隨內容、不是固定高。判準住 `../../patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」:底部內容要**鋪滿容器兩側**用這個,底部放**按鈕**則用 `SurfaceFooter`。

**SidebarFooter user 區必單行**:名字單行截斷。它就是一列 `SidebarMenuButton`,字級與粗細跟那一列走(預設 14,`size="lg"` 才 16:`../../tokens/uiSize/uiSize.spec.md`「Icon 尺寸 Tier」的字體欄;粗細:`../../patterns/element-anatomy/item-anatomy.spec.md`「Row primitives 必須共用的規格」),不另外寫【AI 推導】。footer user 行 = **帳號入口**,點開**帳號選單(`DropdownMenu`)**;選單裡放什麼由產品決定,照選單(`../DropdownMenu/dropdown-menu.spec.md`)與 `../../patterns/element-anatomy/item-anatomy.spec.md` 的規則組【user 2026-12-29:「選單不用客製化，就是維持原本的選單 pattern 就好」「要混合就由產品自己決定」】。**自己的 avatar 不掛 ProfileCard hoverCard**(`../AppShell/app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」的「入口開什麼」段)。shadcn nav-user 的「name + email `text-xs` 兩行」([nav-user.tsx#L58-L59](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/nav-user.tsx#L58-L59))是 demo 慣例,本 DS 不採;registry antiPattern `sidebar-footer-two-line` 機械攔。

**SidebarHeader brand 必單行**:Avatar 24 + 名稱單行,**無副標 slot** —— 固定高度的標頭長不高;plan / org 等第二行資訊歸 workspace switcher 的選單列(要看時點開才看)。shadcn TeamSwitcher demo 的兩行([team-switcher.tsx#L51-L52](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/team-switcher.tsx#L51-L52))是 demo 慣例,本 DS 不採;registry antiPattern `sidebar-header-subtitle-second-line` 機械攔。

---

## 內容形態選擇（核心設計決策）

Sidebar 有兩種內容形態，可以混用：

| 形態 | 元件 | 深度 | Icon 模式 |
|------|------|------|----------|
| **扁平導覽** | `SidebarMenu` | **永遠 1 層** | ✅ 顯示 icon(hover tooltip 為 opt-in,需 per-button 傳 `tooltip` prop) |
| **階層樹** | `TreeView` | 任意 | ❌ 整區隱藏(產品加 class,見「規則 3」) |

### 判斷規則

> **確定永遠只有 1 層 → SidebarMenu；有子層、或說不準會不會長出子層 → TreeView。**【AI 推導,依下方「『Projects > A / B』這類」的 user 問句,BL-876】

- 設計時就列得完的目的地（收件匣、看板、設定）→ SidebarMenu
- 捷徑清單（收藏、釘選、最近看過）→ SidebarMenu：只是指到別處的一層捷徑，使用者能增減、系統自動排都一樣【AI 推導】
- 使用者自己新增的清單 → 看的是會不會長出子層，不是能不能新增【AI 推導,同一句原話】：
  - 會、或說不準（專案、資料夾、頁面、客戶名單）→ **一律 TreeView**，不論現在幾筆、看起來平不平（下方「Projects > A / B」）
  - 產品定死永遠只有一層（例：聊天頻道，底下不會再有頻道）→ SidebarMenu

### 為什麼只有 1 層

**sidebar 主選單不用語意階層**(主選單是少數固定目的地,扁平才一眼掃得完、icon 模式也才收得起來)。凡有階層都是 TreeView（user data）或 SidebarGroup（純視覺分段）。Notion 的 sidebar 有巢狀,但那是**頁面(user data)的樹**、不是選單階層:"you can nest pages inside other pages with no limit" / "You can open up each toggle in your sidebar to reveal pages nested inside other pages"(https://www.notion.com/help/navigate-with-the-sidebar)—— 正是「階層 = TreeView(user data)」的例子,不是反例。shadcn 的 `SidebarMenuSub` 是 demo 便利 API([sidebar.tsx#L640](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L640))，本 design system 完全不 export，避免誤用。

### 「Projects > A / B」這類

會長出子層的 user data **一律 TreeView**——即使現在只有 3 個 project，未來會長。判準是「永遠只有一層嗎」:說不準就用 TreeView(user 2026-12-23「你要確定真的永遠只有一層才可以用一般選單吧？通常資料夾你確定永遠只會有一層不會變成樹嗎？」,BL-876)。

### Settings 這類有子頁的頁面

三條正確路徑，**全部不用 SidebarMenuSub**：

#### 路徑 A：Sidebar 放一顆入口，子頁用 Tabs（預設）

Sidebar 只放一顆 `Settings`，點進去是完整頁面，子頁在**頁面裡用 `Tabs`** 切換。子頁再多都屬於「設定」這一個目的地，不佔 sidebar 位置。

**DS 不定義「主側欄旁邊再放一個側欄」**:產品要自己這樣組,自己要有合理的理由(user 2026-12-24 逐字「和sidebar一起放在同一個頁面變成有兩個 sidebar不是ds有建議過的使用方式，消費者要自己組要自己有合理的理由，ds不負責定義這塊吧？」)。分類放在左邊的寫法只用在對話框裡(`../../patterns/overlay-surface/overlay-surface.spec.md`「左導覽 + 右內容」)。

#### 路徑 B：SidebarGroup 扁平化

子頁等重要、都需一鍵直達時，用 SidebarGroupLabel 當純視覺分段標題，**子項全部是獨立頂層 SidebarMenuItem**（各自有 icon、各自在 icon 模式顯示）。

僅在子項確實高頻使用時才用，少見。

#### 路徑 C：User menu modal

Settings 不在 sidebar，從 footer 的 avatar / user menu 觸發 modal 或快捷鍵（`Cmd+,`）。適合低頻的個人偏好(見下方「A 和 C 並用」)。

#### A 和 C 並用

大型產品通常**同時有 A 和 C**，依設定性質分流：

- **路徑 A**：整個工作區共用的設定（workspace settings、成員、整合）—— sidebar 有入口，點進去是完整頁面，子頁用 Tabs
- **路徑 C**：個人偏好（theme、language、keyboard shortcuts、personal notifications）—— 從 user menu 叫出 modal（分類放對話框的左導覽，見「路徑 A」），不佔 sidebar

判斷：**需要協作、會分享連結給別人看的設定 → A**；**只影響自己、低頻的偏好 → C**。

**只管一個東西的設定**（一個專案、一個資料夾）兩條都不走：從那個東西上打開，兩三頁放得下 → 對話框放分頁（`../Dialog/dialog.stories.tsx#WithTabsInHeader`「標頭內含分頁:專案設定」）；頁數變多、要貼網址給別人看 → 改成那個東西自己的設定頁【AI 推導;起因 user 2026-12-24 逐字「而且有這種功能就會有member list才對啊，所以反而是下面對話框的資訊架構比較合理吧？」】。

### 混用

兩者都有 → SidebarMenu + TreeView 分區：上方 SidebarGroup 放扁平主導覽，下方 SidebarGroup 放 user data 的樹。icon 模式下，扁平區顯示 icon（hover tooltip 需 per-button 傳 `tooltip` prop），樹整段隱藏（「規則 3」）。

---

## Variant（視覺形態）

目前只有一種：**`sidebar`**（貼齊 viewport 邊緣、與主內容共用邊界）。

**已移除 / 未實作的 variant**：
- **`floating`**（脫離邊緣的浮動面板）：**刻意不做**。沒有可靠的「收合後預覽」互動（hover flyout 要滑鼠沿窄路徑移過去、稍偏就收起,觸控與鍵盤也用不到），單純換個圓角陰影的 floating 跟 `sidebar` 在功能上無差，徒增維護成本。如果未來需要卡片感，改用 `inset`
- **`inset`**（主內容浮起卡片）：規劃中，未實作

### 底色(`backgroundColor`)

產品要讓側欄換成自己的底色(例:平台規範所有 app 的側欄跟平台頂部列同一色、主內容區維持白底)→ 在 `Sidebar` 傳 `backgroundColor`(任何 CSS 顏色值;產品自己的 CSS 變數寫成 `"var(--acme-nav-bg)"`)。DS 不定義可選的顏色清單 —— user 2026-11-29 原話(逐字):「側欄要能調底色的部分，我們不就是讓他們有辦法自己調就好了嗎？我們要定義什麼？」
- **預設**:省略 = `--surface`,亮 / 深色都不變。
- **套在**版面上那一份(展開、細列、收合過渡中、`collapsible="none"`);**Menu 浮層不吃**,一律是遮蓋型浮層的不透明 `--surface-raised`(`../AppShell/app-shell.spec.md`「版面規則」§9「底色」;產品給的值不保證不透明)。
- **不變的**:選單列的滑過 / 選中底色(半透明疊色 `--neutral-hover` / `--neutral-selected`)、字色、圖示色。
- **產品負責**:深色模式的值(傳會跟著亮 / 暗切換的值,例:自己的 CSS 變數或 `light-dark()`),以及換成深色或彩色底時字的對比(DS 字色以 `--surface` 為底設計,底色變深可能低於 WCAG 1.4.3 的 4.5:1)。
- **不要**用後代選擇器改 DS 內部標記換底色(`[&_[data-sidebar=sidebar]]:bg-[…]`),內部結構改版時會靜默失效。
- **為什麼是參數、不開放 CSS 變數給產品寫**【AI 推導 2026-11-29】:user 只決定「讓產品自己調」,沒決定用哪一種;既有規則「產品要『設定』元件的值,走元件參數,不覆寫 token」(user 2026-11-10 token 第 4 題「4甲」)與「產品不寫任何 token」(`../../tokens/token-system.spec.md`「誰可以讀」)排除了開放 `--sidebar-bg`。名字不取 `surface`(Field / FileItem 已用作「情境」)、不取 `background`(CSS 的 `background` 還收漸層與圖片);同一個詞的先例:Flutter `Drawer.backgroundColor`([來源](https://github.com/flutter/flutter/blob/3.24.0/packages/flutter/lib/src/material/drawer.dart#L144-L149))。其他家怎麼開放底色 → `governance/archive/2026-12-23-spec-moved/sidebar.md`。
- 閘 `scripts/gates/browser/app-shell-layout-invariant.mjs` S29(傳了)與 S23 `flowBg`(沒傳)。

---

## Chrome header / footer 高度：density-responsive shared token

`SidebarHeader` 的高度 = `var(--chrome-header-height)`(md density `3rem` 48px、lg density `3.5rem` 56px),跟主內容的 page header 用**同一個 token**,所以兩條底線對齊。**只跟 density 變**:不隨內容變(頁尾才隨內容,見「Size」段),也不隨 item 的 `size` 變(下方)。

> **跨家族 SSOT pointer**:本元件 SidebarHeader 屬 **Chrome header(Fixed-h)家族**;border / padding / dismiss size / tabsSlot(tabs 經 tabsSlot 進 header 時 border auto-suppress + tabs size 對應 + flush stack)的跨家族視覺契約 SSOT 詳 `patterns/header-canonical/header-canonical.spec.md`。本節只寫高度。

### 為什麼是這個設計（不是 h-12 寫死 或 py-3 純 padding）

標頭裡的按鈕本身跟著 density 長高(`--field-height-sm`):寫死 48px,寬鬆密度下上下留白會被擠掉;只給上下內距 `py-3`,每個標頭的高度隨內容不同、對不齊。專屬 token 兩者都顧到:

| Density | Header | Button sm | 上下 padding |
|---|---|---|---|
| md | 48px | 28px | 10px |
| lg | 56px | 32px | 12px |

Modal header 不走這個:它可能多一行小標 / 說明,固定高度會切掉,所以用上下內距(`patterns/header-canonical/header-canonical.spec.md`「定位」)。

### 不隨 item size variant 變

`SidebarMenuButton` 的 `size="sm/md/lg"` 是 **row 層級的選擇**，跟標頭高度無關;只有收成細列時,標頭的水平位置跟細列寬走、細列寬隨 `size` 變(見「尺寸規範」)。

### Chrome 內容的約束

放在 SidebarHeader（固定高度 `--chrome-header-height`）裡的元件必須能容納在這個高度內：

- Avatar: raw `<Avatar size={24}>`,兩種密度、各種 row size 都是 24（chrome header 不是 row context → 不該用 `<ItemAvatar>`）。sidebar 收合對齊公式消費 `--chrome-header-avatar-size`。詳 `header-canonical.spec.md`「4.5 Chrome header avatar SSOT」。
- Button(與其他有欄位高度的控件):永遠 `size="sm"`,不混用不同高度(`patterns/header-canonical/header-canonical.spec.md`「4. Dismiss icon button(close X)」;AI 推導,BL-269)
- 單排 title 文字 + icon button

**不要**放超出高度的內容（多行 title、大按鈕等）——如果需要，代表誤用 header，改用獨立的 `SidebarContent` 區塊。

### Chrome 內的 text element:統一 typography

標頭裡的文字(workspace 名稱、頁面標題)**一律使用 `text-body-lg font-medium`**:16px 保留可讀性,medium 足以標示結構、不壓過頁面內容。側欄底部的使用者名字不算,它是選單列(見「Size」段的「SidebarFooter user 區必單行」)。

**原則:chrome 元素是 sibling,不用 size/weight 製造假階層** —— 它們是並排的結構槽位,不同 size 看起來像「A 是 B 的副標題」,不同 weight 像「哪個比較重要」。「當前位置」由 sidebar active item(`bg-neutral-selected`)負責,不靠 page title 的字重搶戲。

---

## Collapsible（收合模式）

| Mode | 說明 | 適合 |
|------|------|------|
| **`offcanvas`**（預設，不傳就是它） | 整個 sidebar 滑出畫面 | 內容優先、低頻導覽；`icon` 的前提有一項不成立時也用它【AI 推導】 |
| **`icon`** | 收合為 icon-only 細列，頂層 icon 仍可見可點 | 扁平導覽、高頻跨頁切換。**前提：所有 SidebarMenuItem 必須有 icon + 可導覽** |
| **`none`** | 不可收合 | 超簡單應用或 sidebar 是頁面核心（file explorer）。**不能用在 AppShell 的 Menu 位置**（`../AppShell/app-shell.spec.md`「版面規則」§12） |

**收起後的寬(單獨使用與在 AppShell 裡同一條)**:`offcanvas` 收起 = 0、`icon` 收起 = `--sidebar-width-icon`、展開 = `--sidebar-width`(在 AppShell 裡 = AppShell 給的寬)。寬度只由 `sidebar.tsx` 一個判斷式算出,裡面內容的版面寬、「寬 0 時裡面的選單項 `inert` + `aria-hidden`」(下方「放不下時」)都從同一個值導出:
- **收成細列(含收合過渡)**:內容層鎖在細列寬(`SidebarContent` 的 ScrollArea 開 `fillX`;Radix 預設的 `display: table` 內容層會被比細列寬的子元素撐開,例如 `SidebarMenuSkeleton`、`SidebarInput`),列鈕右內距歸零(細列上沒有列尾動作要讓)—— 細列裡放什麼,列鈕都不比看得到的寬,所以 Tooltip 離列鈕 8px(`../../tokens/elevation/elevation.spec.md`「浮層間距」)、鍵盤焦點框四邊完整。
- **細列的捲軸**:內容比視窗高時,指標在細列上(含用滾輪捲動)照 ScrollArea 通則浮出直捲軸;只用鍵盤捲動時不出捲軸、聚焦項自己捲進視野(2026-10-21 user 回 E3:「ds規定本來就應該盡量讓使用者在各種情況下都能看完完整內容吧？如果不出現捲軸要如何看完完整內容？？？」)。軌道不接指標、只有滑塊接,列鈕被捲軸蓋到的那段照樣點得到、會變色、會開 Tooltip(2026-10-28 user 選「只在側欄細列讓軌道不接收滑鼠」;展開時與其他捲動區照 ScrollArea 通則)。
- **展開(含展開過渡)與 `offcanvas` 收掉**:內容保持展開寬、由外框裁出,字不重排、不跑省略號。
- **不得**用 `group-data-[collapsible=…]:w-…` 寫在帶 `group` 的那個元素自己身上 —— Tailwind 的 `group-data-*` 編譯成後代選擇器,比不到 group 本身,寬度靜默不變。
- 機械閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs`。

---

## Icon 模式的行為規則

### 規則 1：icon rail 上的每顆 icon 必須可導覽

絕對不可有「點了沒反應」或「點了只是展開選單」的 icon。icon 列是收合狀態下唯一的導覽介面。好幾顆圖示長得一樣時(例:「最近看過」的 5 份文件),每一筆都傳 `tooltip`,滑過或聚焦才分得出是哪一筆【AI 推導】。

### 規則 2：純分組 header 不可用 SidebarMenuItem

只是用來分組下方 children（沒有自己的頁面）的項目，**必須用 SidebarGroup + SidebarGroupLabel**。`SidebarGroupLabel` 在 icon 模式自動隱藏，子 items 照常顯示:不論使用者把那一組收起或展開,收起的紀錄不動,側欄展開後仍是收起的。`SidebarMenuItem` 則會變成死 icon。

**標題太長 → 截成一行,滑過看全文**,可收合與不可收合同一種。不可收合的標題裡放了圖示、徽章或按鈕時不截,照列距並排(`ml-auto` 靠右照常);要加操作優先用 `SidebarGroupAction`。【AI 推導:`../../patterns/element-anatomy/item-anatomy.spec.md`「單行截斷 → tooltip(截斷才顯;2026-07-28)」】標題仍要盡量短:觸控裝置沒有滑過。

### 規則 3：TreeView 在 icon 模式整個隱藏

不做 icon 化、不做 flyout、不做 popover。Tree 無法壓縮成單排 icon，所以 icon 模式下整段隱藏 —— **側欄自己做**,產品不用加 class。

- 那一組除了樹沒有別的帶圖示的列(例:只有樹、樹加一列「查看更多」)→ 連標題、分隔線、留白一起收,不留空位;還有別的帶圖示的列 → 只藏樹,那幾列照規則 2 留著。
- 群組收起或展開都一樣。Menu 浮層裡的、`offcanvas` 的、不在側欄裡的樹不受影響。
- **焦點停在會被藏起來的東西上時收成細列**(樹、標題的鈕、列尾動作):交給細列上還看得到的列 —— 同一列 → 下一列 → 上一列,一列都沒有就側欄開關,不掉到頁面【AI 推導:`../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」】。

### 規則 4：重新看階層資料的唯一路徑 = 展開 sidebar

不提供「點 icon 順便展開」的副作用——行為不可預測，熟練使用者要收合兩次。逃生艙由應用層搭配 Command Palette（Cmd+K）提供，不是 Sidebar 的責任。

---

## SidebarTrigger 位置(兩種 canonical pattern)

**核心判準**(唯一):**trigger 必須在 sidebar 任何 state(offcanvas 收掉 / icon / expanded)下都保持可見** → 放在 sidebar 外、最上層那一列標頭的最左。違反這條 = dead state(offcanvas 收掉就再也打不開)。

兩種 pattern 就是 AppShell 的兩種版面(選哪種 → `../AppShell/app-shell.spec.md`「Layout mode」):

| | Pattern A(`primary-sidebar`) | Pattern B(`primary-header`) |
|---|---|---|
| 版面 | Sidebar 從畫面頂部延伸到底部,主內容區自帶 header(page title bar) | 頂部 bar 跨整個畫面寬度,Sidebar 在它**下方** |
| **Trigger 位置** | 主內容 header 的最左(在 page title 之前) | top bar 的最左(top bar 永遠存在,收掉 sidebar 後仍在) |

**禁止**:

- ❌ Trigger 放在 sidebar **內部**(SidebarHeader 內)——offcanvas 收掉就消失,dead state
- ❌ 放在 header **最右**——違反 F-pattern 閱讀動線
- ❌ 使用浮動按鈕 / FAB——mobile app pattern,跟桌面 sidebar 語意不合
- ❌ 同一 app 內混用兩種 pattern——使用者肌肉記憶失效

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

**另一組放 `TreeView` 時,選單列與樹各自維持自己的幾何,不保證左右對齊**(BL-616;【AI 推導 2026-12-17】):選單列照固定槽(md 實量:圖示 x=20、名字 x=48),樹照自己的縮排(箭頭 x=16、圖示 x=40、名字 x=64),不為對齊改任何一邊。因為 `uniformPrefix` 只解**選單** label 齊左掃視,而樹的名字本來就跟著層級往右縮(`../TreeView/tree-view.spec.md`「Indent」)、語意屬於另一組(「不是這個 use case 就不要開」第一條);收成細列時樹整段隱藏(「規則 3」),沒有對齊的問題。

詳細實作機制(啟用後 `SidebarProvider` wrapper 的 CSS `:has()` 偵測選單列同時有 icon 與 avatar 前綴才套固定槽、沒混用完全 no-op;`<ItemIcon>` / `<ItemAvatar>` 自動標記 `data-prefix-type`、`getUniformPrefixSlotStyle()` 算槽寬、CSS variable cascade)見 `item-anatomy.spec.md` 的「Uniform prefix slot」節(含「機制細節」)。

---

## SidebarMenuButton variant

| Variant | 視覺 | 語意 | Single selection | 典型用法 |
|---|---|---|---|---|
| **`default`**(預設) | `text-fg-secondary`, `font-medium`, active → `bg-neutral-selected` | 導覽目的地(nav item) | ✅ 參與,接 `id` prop | Dashboard / Inbox / Settings / 收藏、釘選的捷徑 |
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

**建議**一個側欄只用**一種**數量徽章:同一個意思(例:都是未讀數)、同一個 level(`../Badge/badge.spec.md`「選 level 的流程」),而且只放在有這個數量要告訴使用者的列,不是每列都放。未讀數、議題數、通知數各放一種,讀者分不出哪個要先處理。來源:user 2026-12-23(逐字)「真實設計不會有人在sidebar放那麼多種類的badge好嗎？？？？？」;「同一個意思、同一個 level」是把「種類」講清楚【AI 推導】。產品有自己的理由可以不同(例:只有「等我簽核」用高等級、其他用低等級),檢查不擋;同日 user 對簽核側欄兩種等級的回覆(逐字):「ds做的是建議的樣貌，但不阻止消費者合理的客製化」。DS 自己的範例照建議做。範例:展示「完整佈局」。

---

## Single selection（整個 sidebar 同時只有一個 active item）

**規則(UX 語意)**:不論 MainNav / TreeView / Favorites / 任何 group,**同一時間只有一個 item 被選中**——sidebar 的核心語意是「當下在哪頁」,多個 active 就失去意義。

**結構性保證(範圍 = `SidebarMenuButton`)**:`SidebarProvider` 內建 single-selection state,`SidebarMenuButton` 接 `id` prop 自動從 context 讀 `isActive`、自動在 `onClick` 呼叫 `setActiveId`。**此結構保證僅涵蓋 `SidebarMenuButton`**:`TreeView` 用自己獨立的 `selectedIds` state、不接 `SidebarContext`,**沒有元件層級的 cross-family auto-deselect**——跨 TreeView 的單選需 consumer 用同一份 `activeId` state 手動橋接(SidebarMenu 與 TreeView 都讀寫同一個 state,見展示「完整佈局」)。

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

**為什麼結構性強制**:選取狀態內建在 Provider、按鈕接 `id` 就自動接好,consumer **無法**寫出「看起來能點、點了卻永遠不會選中」的啞 item;沒傳 id 就沒有選取能力,一眼看得出來。選單觸發鈕(`DropdownMenuTrigger asChild`)包在列外面時會自己塞一個 DOM id,那個不算:打開帳號選單,「目前頁」不動,也不發 `onActiveChange`【AI 推導】。

**禁止**:

- ❌ SidebarMenuButton 不傳 `id`(除非確定這個 item 不參與 selection——極罕見,例如純按鈕 action)
- ❌ 手動維護每個 group 獨立的 activeId(違反 single-selection,會出現兩個 active)
- ❌ 同時用 `id`(自動)和 `isActive`(手動覆寫),除非 consumer 有明確的 override 理由(例如 router 尚未更新的 optimistic highlight)

**Router integration**:production 用法通常是 controlled mode——從 URL 算 `activeId`,`onActiveChange` 呼叫 router.push。uncontrolled mode 主要是 demo / Storybook 用。

### 選中項的字 = 那一頁標頭的字

**規則**:側欄選中項的字 = 那一頁頁面標頭(`PageHeader` / ChromeHeader 的標題)的字,**同字**。兩邊讀同一份資料(例:story 範例的 `MAIN_NAV` 的 `label`,標頭用 `navLabel(activeId)`),不各寫一次。**詳細頁除外**【AI 推導 2026-11-15】:打開某一筆資料的詳細頁時,側欄亮的是上一層(例:側欄亮「Active sprint」)、標頭是那筆資料的名字(例:「ENG-1042」),兩邊本來就不同字;回上一層的路由麵包屑接手,末位 = 標頭(`../Breadcrumb/breadcrumb.spec.md`「Title-breadcrumb-end 同步 canonical」)。

**出處**:user 2026-11-11 回第三批成品頁「主區標題」那題(甲 改標頭與側欄的字,讓標頭說得出下面那張表 / 乙 把標題放回去)的原話是問句:「第二題要確保sidebar menu item 的文案跟標頭是一樣的吧？」—— user 沒有逐字說「甲」。**AI 讀法**:走甲,而且兩邊是同一份文字;乙與 user 同日在 Insights 頁的留言相反(逐字 → `../AppShell/app-shell.spec.md`「Main slot」),不走。「一樣」照字面 = 同字;沒有寫「側欄可以用縮短的字」(user 沒有這樣說)。

**和主區的關係**:標頭的字說不出主區那塊內容時改標頭,側欄跟著同一份字,不把區段標題放回主區(`../AppShell/app-shell.spec.md`「Main slot」)。

**世界級對照**:同字 —— Windows App 的 NavigationView 標頭「Its purpose is to hold the page title of the selected navigation category.」,官方範例直接拿選中項的內容當標頭(<https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview>「Header」段);GOV.UK「Consider using the title of the page the link goes to as your link text.」(<https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/add-links/>)。允許縮短 —— USWDS 側欄導覽「Keep the navigation links short. They can be shorter derivatives of page titles themselves.」(<https://designsystem.digital.gov/components/side-navigation/>),本 DS 不採(user 說的是「一樣」)。

**閘**:`scripts/gates/browser/sidebar-label-matches-header-invariant.mjs`(同一個 `SidebarProvider` 裡的選中項與頁面標頭比字;標頭裡的麵包屑前面某一層 = 側欄選中項、末位 = 標頭 → 當詳細頁跳過【AI 推導 2026-11-15】)。

---

## SidebarGroup 收合（`collapsible` prop）

`<SidebarGroup collapsible>` 把整個 group 升級成可點擊收合。內部用 Radix Collapsible 實作,**三件事自動發生**:

1. `SidebarGroupLabel` 本身仍是純裝飾 header(`div` `role="presentation"`),**只有尾端的 chevron** 是 trigger（`Collapsible.Trigger asChild` 包住 `ItemInlineActionButton`，帶 hover bg / `cursor-pointer`）——刻意不把整個 label 升格為 button，理由見下方 rationale
2. Label 尾端自動渲染 `ChevronDown` icon(accordion 慣例),open 時旋轉 180°,時長與曲線和 TreeView / Accordion 箭頭同一份(`tokens/motion/motion.spec.md`「展開箭頭跟它打開的東西同步」);群組內容本身沒有高度動畫。角度看**這顆觸發鈕自己**的 `data-state`(`[[data-state=open]>&]`),不看祖先 —— 側欄放在本身 `data-state="open"` 的 Sheet 裡時,看祖先會讓收合的群組箭頭也朝上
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

**`value` 必填、非受控的展開狀態住在 `SidebarProvider`**:AppShell 的 Menu 浮層開著時同一份內容畫兩份(下方「放不下時」),狀態若住在各自的元件裡,在浮層裡展開的群組回到並排時又是收起的。受控(`open` + `onOpenChange`)時以 consumer 的值為準;不在 `SidebarProvider` 裡時退回元件自己記。

**為什麼 prop 放在 `SidebarGroup` 而非 `SidebarGroupLabel`**:收合同時影響標題尾端的箭頭鈕與內容兩塊;放在標題上,內容不知道自己該不該能收合。

---

## Inline actions（SidebarMenuButton suffix slot）

`<SidebarMenuButton inlineActions={[...]}>` 支援 suffix 放置 inline action button,搭配 `actionsReveal="hover"` 做 TreeView 風格的 hover-reveal。

**宣告式 API**,完全對齊 `patterns/element-anatomy/inline-action.spec.md`(Inline Action SSOT):

```tsx
<SidebarMenuButton
  startIcon={Star}
  actionsReveal="hover"
  inlineActions={[
    { icon: MoreVertical, label: '更多', onClick: handleMore },
    { icon: X,              label: '移除收藏', onClick: handleRemove },
  ]}
>
  結帳流程改版
</SidebarMenuButton>
```

**Consumer 不需要**:

- 指定 icon 尺寸(host 從 row size 查 `ICON_SIZE`)
- 寫 hover background span 的絕對定位 JSX(`ItemInlineAction` 內部封裝)
- 處理 Tooltip / `aria-label` / `cursor-pointer`(宣告式 config 自動帶)
- 計算列要讓出的右內距:動作與字的最小距離 = 列的右內距(`../../patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」);`SidebarMenuAction`、`SidebarMenuBadge`(寬隨數字變)同一條,範例:展示「完整佈局」

**規格**(完全繼承 `inline-action.spec.md`):

| 項目 | 值 |
|---|---|
| Icon 尺寸 | `ICON_SIZE[size]`(16/16/20) |
| Hover bg 尺寸 | icon + 2(18/18/22) |
| Hover bg 圓角 | `rounded-md`(全尺寸一致) |
| Icon 顏色 | `fg-muted` → `fg-secondary` on hover/active |
| 多個 action 間距 | `gap-2`(8px) |
| 出現時機 | 預設永遠顯示;`actionsReveal="hover"` → 滑過這一列、或鍵盤焦點在這一列(列或它的動作鈕)時才出現,**瞬間出現、不淡入**(`../../tokens/motion/motion.spec.md`「hover 回饋不做過渡」;user:「確定這樣才是一致設計語言就做」);**沒出現不佔位**:列鈕只在出現時讓出右內距,收起時字用滿整列(BL-221,`../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」) |
| 同列還有 `SidebarMenuBadge` | 滑過才出現的動作跟徽章互換,常駐的動作跟徽章並排;`inlineActions` / `inlineActionsSlot` / `SidebarMenuAction` 同一條。這是預設,由產品決定。怎麼換、誰左誰右、間距、要兩個同時看得到怎麼寫:`../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」的「側欄列的徽章與動作」 |
| Icon 模式 | 整個 suffix 隱藏 |
| Host disabled 時 | 不渲染(遵守宿主 disabled 規則) |

**為什麼動作鈕是列外面的同層兄弟、而不是放在列裡面**:`SidebarMenuButton` 的列本體就是原生 `<button>`(列裡只有文字與圖示,沒有必須唸出來的狀態、也沒有可聚焦的子元素;`../../patterns/element-anatomy/item-anatomy.spec.md`「整列可點時,誰當那顆控件」),`<button>` 裡不准有可互動的後代,所以動作鈕在列外面、列再用 `paddingRight` 讓開。

**指標在動作鈕上時(巢狀 hover)**(`inlineActions` / `inlineActionsSlot` / `SidebarMenuAction` 皆同):
- 列**保留**自己的 hover,動作鈕**再亮**自己那一層(懸停底色 + 圖示升一階);當前項照舊釘住選中色。依據 user 2026-09-25 在『滑到可點卡片內的按鈕上時』一題選的『卡片保留、按鈕再亮一層 (Recommended)』(題目與選項都是 AI 寫的;套到側欄列是 AI 推導)。
- 兩顆動作鈕之間的空隙也算在內(指到空隙,列照樣亮)—— **空隙點下去也歸列**(user:「這些看起來幾乎都是bug」;`../../../ds-canonical/references/hit-area-canonical.md`「看到亮起來卻點不到」):動作鈕的容器本身不接指標,只有裡面可以按的東西接。
- **`SidebarMenuAction` 必須排在 `SidebarMenuButton` 後面**(樣式靠「後面兄弟被指著」的選擇器;內建 suffix 自動如此)。
- `showOnHover` 動作鈕放在當前項旁時靜止是 `foreground`,滑過 / 按下**維持** `foreground`:已在色階頂端,不往回降(`inline-action.spec.md`「Icon 色彩」)。
- 閘 `scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs` S9。

**在動作鈕上按右鍵**(`inlineActions` / `inlineActionsSlot`):列包了右鍵選單時,開的是列的右鍵選單,同按在列上(規則住 `../ContextMenu/context-menu.spec.md`「結構」)【AI 推導】。`SidebarMenuAction` 是另外放的零件,要一起包到就把 `ContextMenuTrigger` 合在 `SidebarMenuItem` 上。

### 鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點(2026-09-25)

依據:待辦總帳 B9(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`),user 選乙,逐字:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」(附條件;查證成立記在同一列)。判定與執行 = `../../lib/roving-list-keyboard.ts`(與 TreeView / FileUpload / Command 共用;判定表 `scripts/tests/test-roving-list-keyboard.mjs`),本元件只提供「誰是列、誰是動作鈕」。

| 焦點在 | 按鍵 | 結果 |
|---|---|---|
| 這一串外面 | `Tab` / `Shift+Tab` 進來 | 落在上次離開時那一項;沒停過 → 當前頁(`aria-current="page"`)那一項;都沒有 → 第一個可用項 |
| 列 | `↑` `↓` / `Home` `End` | 上 / 下一項、第一 / 最後一項;不繞回,跳過 `disabled` 與看不見的列 |
| 列 | `→` | 進這一列自己的第一顆動作鈕(`inlineActions` / `inlineActionsSlot` / `SidebarMenuAction`);沒有動作鈕就不動 |
| 動作鈕 | `→` / `←` | 同列下一顆 / 上一顆;最後一顆按 `→` 停住,第一顆按 `←` 回到列 |
| 動作鈕 | `↑` `↓` / `Home` `End` | 直接換到上 / 下一項(第一 / 最後一項)的列 |
| 列或動作鈕 | `Tab` / `Shift+Tab` | 一下離開這一串;別項與本項的動作鈕都不在 Tab 路上 |

- **只在滑過時出現的動作鈕**(`actionsReveal="hover"`、`showOnHover`):鍵盤焦點在這一列(列或它的動作鈕)時照樣顯示。滑鼠點擊與滑過的行為不變。
- **方向鍵整串歸清單**(AI 推導,user 未逐字確認):列或動作鈕本身也是選單觸發鈕(帳號列 `DropdownMenuTrigger asChild`、`inlineActionsSlot`)時,`↓` 照樣是換項、不開選單;開選單用 `Enter` / `Space`。「列上有小按鈕的一串」全部宿主同一個做法(同意清單 user 逐字「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」)。
- **捲動區不是停靠點**:`SidebarContent` 的 ScrollArea 傳 `viewportTabIndex={-1}`(`../ScrollArea/scroll-area.spec.md`「A11y 預設」鍵盤捲動條)。
- **列由產品刪除時焦點去哪**:`SidebarMenu` 不內建刪除;產品照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」—— **下一列 → 上一列 → 退路** —— 在更新資料**之前**呼叫 `focusAfterCollectionRemoval(這一串 SidebarMenu, { removed: 那一列裡的元素, fallback, selector })`;從列上 ⋯ 選單 / 確認框刪除也在那一下呼叫(同一節第 6 條)。
  - `selector` 指到列:產品在每個 `SidebarMenuButton` 掛自己的記號,例 `data-favorite-row` → `'[data-favorite-row]'`(這一串的停靠點是列,所以落點是列、不是動作鈕)。
  - `fallback` = 這一組的動作鈕(`SidebarGroupAction`)。沒有動作鈕的群組(例:收藏,都是從那個東西上加的),或刪掉最後一列後整組照「邊界案例 › Empty」不再渲染時,交給側欄裡一直在的那一項(展示「完整佈局」清空收藏後到「收件匣」)【AI 推導】。
  - 沒有「→ 先展開收著的父項」:SidebarMenu 只有 1 層,這一步只屬於 `TreeView`。
- **ARIA 角色不變**:維持 `ul` / `li` / `button` + `aria-current`,只加 roving tabindex(不宣告 grid / tree,所以不用 `aria-selected`)。Fluent 側欄也是在 `role="navigation"` 裡掛方向鍵群組:https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-nav/library/src/components/NavDrawer/useNavDrawer.ts#L39 、https://github.com/microsoft/fluentui/blob/d27922755bebae866d9ffe86b7da44c27ec801ee/packages/react-components/react-nav/library/src/components/NavDrawerBody/useNavDrawerBody.ts#L22-L27 。
- **世界級**:Adobe 清單用方向鍵進列、按 Tab 整串離開 https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/GridList.test.js#L1122-L1129 ;GitHub 與 IBM Carbon 的側欄是每項一站(https://primer.style/product/components/nav-list/accessibility/ 、https://carbondesignsystem.com/components/UI-shell-left-panel/accessibility/)—— 不是唯一做法。其餘依據住 `../../../ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」。閘 = `scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs`。

### 行內動作的命中區 = 懸停底色(2026-09-24 兩次修正;標題 2026-09-27 從「= 可視形狀」改正 —— 行內動作平時只看得到圖示,判準是懸停回饋形狀,`ds-canonical/references/hit-area-canonical.md`「為什麼不寫成『命中區 = 可視形狀』」)

`SidebarGroupAction` / `SidebarMenuAction` **委派 `ItemInlineActionButton`**(`patterns/element-anatomy/item-anatomy.tsx`):尺寸與顏色照 `patterns/element-anatomy/inline-action.spec.md` 的尺寸表,命中區照 `ds-canonical/references/hit-area-canonical.md`,本檔不重述數值。

- **命中區 = 懸停底色,外面沒有任何隱形帶。** 想放大命中區,就把**可視形狀**一起放大(讓底色真的變大)。
- **垂直位置由宿主那一列決定**:`SidebarGroupAction` 住 `SidebarGroupLabel` 的列尾槽(`ItemSuffix`,`../../patterns/element-anatomy/row-suffix.spec.md`「列後面的東西:三個位置」的列尾)。同一個群組同時可收合又有群組動作時:群組動作在左、收合箭頭在最右(每個可收合群組的箭頭維持同一欄),Tab 順序 = 畫面由左到右(2026-10-27 AI 推導;user 未裁示,BL-967)。
- **API 破壞性變更**:`SidebarMenuAction` / `SidebarGroupAction` 從 children 改成 `icon` prop(`icon={MoreVertical}`),並移除 `asChild`;**刻意不留 children 後備**。當選單或浮層的觸發鈕時從外面包:`<DropdownMenuTrigger asChild><SidebarMenuAction icon={MoreVertical} aria-label="…" /></DropdownMenuTrigger>`(`PopoverTrigger` 同);開著時自動維持滑過的底色(`../../patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」)。
- **為什麼可以小於 24**:`../../tokens/uiSize/uiSize.spec.md`「元件高度地板」的 24px 只管**可獨立存在**的互動元件,元件內部的行內動作由上面那張尺寸表定;觸控尺寸建議不是依據(`../../../ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。

**何時用**:
- ✅ Favorites / Bookmarks 類 user data item 的 hover-reveal 「⋯」/「×」
- ❌ 使用者建立的專案、資料夾:用 `TreeView`(「判斷規則」),動作放 `TreeItem` 的 `inlineActions`
- ❌ 主導覽 item(應該聚焦導覽意圖,不放行為按鈕)
- ❌ 收合選單的觸發器(用 `<SidebarGroup collapsible>` label trigger,不要塞在 suffix)

#### 修正一:拿掉只在窄視窗生效的隱形外擴帶

2026-09-24 拿掉先前只在 `<md` 視窗生效、每邊 8px 的隱形帶:它**越出宿主**、**蓋住別的可點目標**(下方那一列的列鈕),也讓同一顆鈕在窄視窗偷偷變大。

#### 修正二:它們本來就不該是手刻的

原本是手刻的、寫死 16 圖示裝在 20 盒裡,不在 `inline-action.spec.md` 尺寸表的兩種組合內 → 改為委派(M23、M30),懸停底色 20 → 18。**user 核准(2026-09-25,逐字)**:「「側欄按鈕從 20 改成 18」這按照我們的ds設計規則改的，可以通過」;連帶的「圖示與底色貼齊右緣」與「按下時多一層較深的底色」**視為一併核准是 AI 推導**。查證經過與實測 → `governance/archive/2026-12-23-spec-moved/sidebar.md`。

---

## 放不下時(AppShell 的 Menu)

放在 AppShell 裡時,Menu 何時並排、何時暫藏、何時變左側浮層,全部照 `../AppShell/app-shell.spec.md`「版面規則」(用各區最小寬現算,**沒有 768 斷點**;2026-10-14 user 規格)。本元件負責各形態的長相:
- **並排**:展開的 Menu 佔版面(有細列時取代細列的位置),右緣 `ResizeHandle` 可拖寬;寬度照「版面規則」§1、§7。API:`<Sidebar contentType widthRange={{ min, initial, max }} defaultWidth? onWidthCommit?>`(只在 AppShell 裡有作用;Menu 最大寬產品必給,沒給時開發階段警告、最大 = 初始)。`viewportInsetTop` 只對單獨使用的 Sidebar 有作用。
- **暫藏 / 關閉**:有細列(`collapsible="icon"`)就只剩細列,再窄也不消失、細列上的圖示照常可換頁;沒細列就什麼都不剩。`data-state` / `data-collapsible` 與 `useSidebar().state` 跟**畫面**走(暫藏時開關紀錄 `open` 是 true、畫面是收起)。要知道整個 Menu 此刻的顯示方式讀 `useAppShell().display.menu`;要知道**呼叫的這一份**畫在哪裡,讀 `useSidebarSurface()`(下方「同一份內容、畫兩份」)。
- **左側浮層**:以 Sheet 承載(z-50),從版面左緣、視窗頂端開始,蓋住細列;寬度照紀錄(與並排共用),可拖,右側至少留 `--layout-space-viewport-inset`;點外部或 Esc **收回暫藏**、開關紀錄仍是開(「版面規則」§3、§9)。浮層開啟狀態**不持久化**。
  - 底色沿用 Sheet 的遮蓋型 `--surface-raised`,**不覆寫成 `bg-surface`**(深色模式半透明,底下內容透出)。
  - 無障礙名稱 = 只給讀屏器的 `SheetTitle`「選單」,**不包 `SheetHeader`**(它內建「關閉」×,藏起來仍在 Tab 順序,浮層第一個 Tab 會停在看不見的鈕上)。
  - `primary-header` 時它**蓋住 global top bar** → consumer 在浮層頂排補品牌 / 帳號(`../AppShell/app-shell.spec.md`「WorkspaceBrand 放置 SSOT」與「帳號入口(Account entry)放置 SSOT」的浮層精修)。
  - AppShell 放在比視窗小、帶 transform 的容器裡時,浮層經 `<AppShell portalContainer>` 傳送進那個容器。
- **同一份內容、畫兩份**:浮層開著時,Sidebar 的 children 同時畫在版面上的細列(被浮層蓋住,版面不跳)與浮層裡。
  - **兩份共用的**:選取(`activeId`)、可收合群組的展開(`SidebarGroup` `value`)都住在 `SidebarProvider`。**consumer 放進 Menu 的其他有狀態元件必須受控**(狀態放在 Menu 外,例:TreeView 的 `expandedIds` + `onExpandedChange`、搜尋框的 `value`),否則兩份各記各的 —— 浮層裡展開的樹節點,回到並排時又是收起的。
  - **只該出現在其中一份的東西,讀這一份自己的 `useSidebarSurface()`**(`"flow"` 版面上 / `"overlay"` 浮層裡;單獨使用、`collapsible="none"` 一律 `"flow"`)—— 例:浮層頂排補回的品牌與帳號。讀整個 Menu 的 `useAppShell().display.menu` 會讓兩份同時成立,細列那一份也長出標頭。
  - **被蓋住的那一份不畫浮層**(2026-12-22):放進 Menu 的 Dialog、Sheet、FileViewer、Popover、選單、Tooltip 等只會打開一份;Menu 浮層收回時(例:視窗拉寬、放寬成並排)還開著的,換成版面上那一份接著畫,欄位裡還沒交給 `value` 的字不保留。實作 = DS 每個畫到頁面最外層的浮層都經 `../../lib/overlay-portal.tsx`(閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` L-*)。產品直接拿第三方套件做、會畫到頁面最外層的浮層不經這一層 → 寫在 `<Sidebar>` 外。
- **寬 0 時沒有分隔線**:容器的分隔線(左側 `border-r`、右側 `border-l`)只在這一欄看得到寬(展開 / 細列)而且右緣沒有拖寬把手時畫(可拖時線由把手畫,一條線一個 owner)(BL-103;閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` offcanvas 收起 border 0 / 細列 ≥ 1)。
- **寬 0 時不可操作**:沒有細列(`collapsible="offcanvas"`)的 Menu 收掉(關閉、暫藏,或浮層開著時版面上那一份;單獨使用時同一條)時,裡面的選單項設 `inert` + `aria-hidden`,不留在 Tab 順序與無障礙樹(WCAG 2.4.3 / 2.4.7)。有細列時細列看得到,照常可操作。
- `collapsible="none"` 不能用在 AppShell 的 Menu 位置(「版面規則」§12)。不在 AppShell 裡單獨使用時,Sidebar 一律並排(AI 建議,user 以 D:10 核准;user 規格只管 AppShell)。

---

## 持久化與快捷鍵

- **Cookie**：`sidebar_state`, 7 天。SSR 環境下 `SidebarProvider` 必須接 `defaultOpen` 從 server cookie 傳入以避免 hydration flash
- **快捷鍵**：`Cmd+B` / `Ctrl+B` 切換收合,已內建,不要發明新鍵（VS Code [layoutActions.ts#L288-L309](https://github.com/microsoft/vscode/blob/ccf7045f40625e4ed0080da9c65dc342f7cfa132/src/vs/workbench/browser/actions/layoutActions.ts#L288-L309)、shadcn [sidebar.tsx#L33-L101](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L33-L101) 同一組鍵）。由 `SidebarProvider` 的 `window` keydown 接,切換並 `preventDefault`(`Cmd+B` 在 Safari 是 favorites)。**目前無 opt-out prop**。
- **快捷鍵不衝突**:三種情況不攔 —— (1) `defaultPrevented`:app 層 editor 已處理同一組鍵;(2) IME 組字中(判準全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing`);(3) 焦點在可編輯區(`<input>` / `<textarea>` / `contentEditable`):這組鍵在那裡常是粗體,編輯語意優先(本 DS 自己的理由,shadcn 沒有這一道)。
- **只有可收合的側欄接 ⌘B、寫 cookie**(BL-002、C13):快捷鍵與 cookie 記的都是「收合狀態」,沒有這個狀態就 **不攔** `Cmd+B` / `Ctrl+B`(讓給同頁其他側欄或瀏覽器)、開關**不寫** `sidebar_state`(寫了會蓋掉同頁可收合那一份的紀錄)。兩種 Provider 屬於這一類:`collapsible="none"`(上方 Mode 表「不可收合」),與**沒有任何 `<Sidebar>` 登記的 Provider**(只給列 context:對話框的左導覽、行事曆的左欄;寫法住 `../../patterns/overlay-surface/overlay-surface.spec.md`「左導覽 + 右內容」)。
- **modal 浮層開著時,背景頁的側欄不接 ⌘B**:modal 的 Dialog / Sheet 開著時,浮層以外整頁對使用者不可操作,在浮層裡按的 ⌘B 不得切到背景頁的側欄、不得寫 cookie。例外:浮層就是這個側欄自己的 Menu 浮層(`../AppShell/app-shell.spec.md`「版面規則」§9,在浮層裡按 ⌘B 收回它)。判斷只有一支 `../AppShell/modal-background.ts`(AppShell 的 ⌘. 共用):被標 `aria-hidden` / `inert`,或頁面上有開著的對話框 —— 不能只看 `aria-hidden`,頁面有 `aria-live` 區(AI agent 對話區)時 Radix 會保留它的祖先不標。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` K-cmdb-*。

---

## 尺寸規範

側欄寬度的預設值(宣告住 `sidebar.css`,分類見 `../../tokens/token-registry.json`)。**放在 AppShell 裡時,寬度由 Sidebar 的 `widthRange` 設定(`initial` = 預設寬;`defaultWidth` 是產品自存的使用者寬度紀錄,不是預設寬);單獨使用沒有寬度參數。token 只是產品沒設時的預設值,產品不讀不寫**(`../../tokens/token-system.spec.md`「誰可以讀」)。來源:user 2026-11-10 對「產品要自己設的值(例如側欄寬):每家都是做成元件參數」回「想補充一下，我也覺得這種方向才是對的吧？？？」(問句,逐字);同日決策頁正式選 token 第 4 題「4甲」(要設定的值只走元件參數)。用 rem:跟隨 root font-size;不從 layoutSpace / uiSize 推導:側欄寬是容器維度,耦合會讓它跟間距連動。

| Token | 預設值 | 用途 |
|-------|--------|------|
| `--sidebar-width` | `15rem` (240px) | 產品沒設時 Menu 的初始寬 |
| `--sidebar-width-icon` | `calc(2 * var(--layout-space-loose, 1rem) + var(--sidebar-rail-icon-slot, 1rem))` | icon 模式寬度(細列寬):**標準密度 × sm / md = 2×16+16 = 48、標準密度 × lg = 2×16+20 = 52、寬鬆密度 × sm / md = 2×24+16 = 64、寬鬆密度 × lg = 2×24+20 = 68** |

**`--sidebar-width`**:user 2026-05-21 原話(commit `e58576a6`):「--sidebar-width: 15rem = 240px,然後--sidebar-width-min就先設成240px吧,讓drag resize有一個最小寬度,aside應該也要一起參照」。產品沒設時 Menu 與 Right panel 的最小寬也是 240,住 `../AppShell/app-shell.tsx` 的常數 `PANEL_WIDTH_MIN_DEFAULT`;產品設的最小 / 初始 / 最大為準,DS 不再硬夾(`../AppShell/app-shell.spec.md`「版面規則」§1)。浮層與並排共用同一份寬度紀錄,沒有浮層專用寬。

**`--sidebar-width-icon`** = 2 × loose + **這個 Sidebar 畫出來的圖示寬**(`ICON_SIZE[size]`:sm / md 16、lg 20),所以隨密度與 `size` 各自變:
- **保證**:圖示中心 x = loose + icon/2,展開 / 收合一致。只適用於圖示列、沒開 `uniformPrefix` 混用;頭像列與混用列收合時移到細列中線,中心不同(`../../patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-icon-size` / `--item-avatar-size`」)。
- **換了密度的區塊裡也照區塊的密度算**:寬鬆密度頁面裡鎖回標準密度的區塊 = 48、標準密度頁面裡局部放大的區塊 = 64(size sm / md)。公式住 `sidebar.css`「衍生值」段,在每個換密度的元素與 `SidebarProvider` 外層(`data-sidebar="wrapper"`)上重算。
- 閘:`scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` R8(量「展開 / 收合圖示中心一致」與四格數字;R8d 直接讀上表「標準 / 寬鬆密度 × … = …」這四個數字,改這句的寫法要同步那支閘的讀法)、`scripts/tests/test-density-subtree-token-parity.mjs`。

**2026-11-13 兩顆退場**(AI 的工程修正,依 `../../tokens/token-system.spec.md` 第 0 題;經過 → `governance/archive/2026-12-23-spec-moved/sidebar.md`):

- **圖示欄不再是 token**:`SidebarProvider` 外層設的元件內變數 `--sidebar-rail-icon-slot`,只有 Sidebar 自己讀,不登記分類表、產品不讀不寫。舊名 `--sidebar-menu-icon-size` 已不存在。
- **最小寬收回 AppShell 常數**:當時的 `--sidebar-width-min` 只有 AppShell 在讀、固定 240、不隨密度變 → `PANEL_WIDTH_MIN_DEFAULT`。

---

## 禁止事項

- ❌ **使用 SidebarMenuSub / 讓 SidebarMenu 超過 1 層**——用 TreeView，或頁面裡的 `Tabs`（「路徑 A」）
- ❌ **Hover flyout / popover 顯示 tree 或 sub-items**——cascading menu 要滑鼠沿窄路徑移過去、稍偏就收起,觸控與鍵盤都用不到;要看子項就用 TreeView 展開或進頁面
- ❌ **純分組 header 用 SidebarMenuItem**——icon 模式變死 icon，用 SidebarGroup
- ❌ **點 icon 順便展開 sidebar**（expandOnClick 副作用）——行為不可預測
- ❌ **把會長出子層、或說不準的 user data 塞 SidebarMenu**——即使現在只有 3 項；收藏、釘選這類捷徑與永遠只有一層的清單不算(「判斷規則」)
- ❌ **在 Sidebar 內放路由邏輯**——路由是 consumer 的事，用 `asChild` 包自家 Link / router
- ❌ **硬寫寬度到子元件**——子元件應完全自適應 Sidebar 寬度
- ❌ **AppShell 的 Menu 用 `collapsible="none"`**——AppShell 的面板皆可開關(`../AppShell/app-shell.spec.md`「版面規則」§12)

---

## 與其他元件的關係

- **TreeView**：放在 SidebarContent 內；icon 模式的隱藏見「規則 3」；`context="sidebar"` 讓 TreeView 使用 sidebar padding token
- **Command（Cmd+K）**：icon 模式下深層頁面跳轉的逃生艙
- **Tabs**：Settings 等頁面切換子頁（「路徑 A」）
- **DropdownMenu**：SidebarHeader 的 workspace switcher、SidebarFooter 的 user menu
- **Avatar**：SidebarFooter 顯示當前使用者

---

## StateBehavior(Sidebar 層級特有)

選單列的 default / hover / selected / disabled **色彩**完全共用 item-anatomy(`patterns/element-anatomy/item-anatomy.spec.md`);列本體沒有按下色(同 MenuItem / TreeItem,`--neutral-active` 只給行內動作鈕)。Sidebar 自己的狀態只有容器層級:三種 `collapsible`、開關、細列、cookie 還原(見各段)。

---

## A11y 預設

- **Landmark**:`<Sidebar>` 目前渲染 `<div>`(三種 collapsible 分支皆然),**不自帶** `<nav>` 元素或 `role="navigation"`、`aria-label`。consumer 若要 page-level navigation landmark,需自行在 `<SidebarContent>` 裡、導覽群組外包 `<nav aria-label>`(在 AppShell 裡要包在這裡,Menu 浮層那一份才也在地標內;依據與範例 → `../AppShell/app-shell.spec.md`「A11y landmark」sidebar 列;單獨使用時包住 `<Sidebar>` 亦可)。**`SidebarHeader` 一律 `role="none"`**,不當 banner(2026-12-12 BL-382 M-01;`../../patterns/header-canonical/header-canonical.spec.md`「7. Element contract」)。
- **當前項**:`SidebarMenuButton` 帶 `id` + 命中 `activeId` 時自動加 `data-active="true"`(選取底色 `bg-neutral-selected`)與 **`aria-current="page"`**。用 current 不用 selected:側欄要表達的是「你現在在這一頁」,角色是 `ul` / `li` / `button`、沒有宣告 grid / tree;W3C APG Disclosure Navigation 範例([disclosureMenu.js#L218-L222](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/disclosure/examples/js/disclosureMenu.js#L218-L222))、GitHub repo 導覽(github.com 實際 DOM 2026-11-05 讀回)、Primer TreeView(值是 `'true'`,[TreeView.tsx#L393](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/TreeView/TreeView.tsx#L393))都用它標當前項。`variant="meta"` 永不參與 selection。
- **選中 × 互動疊加**(owner = `item-anatomy.spec.md` 同名格):滑鼠 hover 當前項**釘住不變**;鍵盤焦點停在任何項目都**畫框**(`focus-visible:focus-ring-inset`,內描邊;當前項 = 框疊在選中底色上),焦點**不改底色**(規則與 user 原話 → `../../../ds-canonical/references/focus-canonical.md` 規則二)。
- **Collapsed accessible name**:icon 模式 label 以 `sr-only` 視覺隱藏(非 display:none),SidebarMenuButton 對 SR 保留 accessible name(WCAG 4.1.2);Tooltip 僅 hover 提示、不供名;badge / inline actions 仍 display:none(補充資訊,供名責任在 label)。
- **名稱含看得到的字**:列自己寫 `aria-label` 時,以畫面上的字開頭,再接用途;帳號列是 `aria-label="Alan Chen,帳號與設定"`。只寫用途會蓋掉人名,用語音控制念「Alan Chen」就點不到(WCAG 2.5.3)。
- **Tooltip 只給細列**:`SidebarMenuButton` 的 `tooltip` 只在**版面上那一份收成細列**時會開;展開的 Menu(並排或浮層)看得到字,Tooltip `open={false}`(元素樹不換、只切 `open`:`../../patterns/element-anatomy/truncated-text.spec.md`)。不得用 `TooltipContent hidden` 藏:藏起來的提示仍會開、吃掉第一下 Esc、`aria-describedby` 念兩次。
- **Menu 浮層 focus trap**:以 Sheet 承載,自帶 focus trap + Esc(= 收回暫藏)。開啟時焦點落在浮層殼上,**殼不畫焦點框**(`ds-canonical/references/focus-canonical.md`「問題一之二」E 類;AI 推導),選單項各自畫框。關閉後焦點還給開啟它的東西(SidebarTrigger,或按快捷鍵當下聚焦的元素;它已卸載就不搶),還法全 DS 一支 `../../lib/overlay-focus-return.ts` `returnFocusToOpener`。
- **開關鈕 `aria-expanded`** 跟畫面(展開的 Menu 看得到 = true,暫藏 / 關閉 = false)並以 `aria-controls` 指向 Menu(`../AppShell/app-shell.spec.md`「版面規則」§10)。
- **Provider cardinality**:一頁只掛一個帶 `<Sidebar>`(會收合)的 Provider(多個時誰接 ⌘B 沒有仲裁,不支援);沒有 `<Sidebar>`、只給列 context 的 Provider 不算(見「持久化與快捷鍵」)。
- **Collapsible group**:`<SidebarGroup collapsible>` 的**尾端 chevron button**(`Collapsible.Trigger asChild` 包 `ItemInlineActionButton`)帶 `aria-expanded` + `aria-controls` 指向 GroupContent id,SR 可朗讀展開狀態(label 本身維持 `role="presentation"`,不承載 aria-expanded)。
- **Sticky header / footer focus order**:Tab 順序按 DOM 順序 — Header → Content → Footer,開關鈕也照這個順序:Pattern B 的緊接在跳過連結之後,Pattern A 的在整個側欄之後(要快速到達用 ⌘B 或跳過連結)。Content 的捲動區本身不是停靠點;每一串 `SidebarMenu` 各佔一站、串內用方向鍵(見「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點」);群組收合鈕、`SidebarGroupAction`、`TreeView` 各自一站。
- **不使用 `SidebarMenuSub`**:避免 nested menu aria-tree 複雜度,階層交給 TreeView(`role="treegrid"`,`aria-level` 住在列上;2026-09-25 由 `role="tree"` 改,待辦總帳 B9,見 `../TreeView/tree-view.spec.md`「ARIA」)。

---

## 邊界案例

- **Disabled item**:SidebarMenuButton `disabled` prop 走 native button disabled(`text-fg-disabled` + 不觸發 onClick + 不可聚焦,`↑` `↓` / `Home` `End` 自動跳過、不會成為這一串的 Tab 停靠點);正停在那一列(或它的行內動作)時被停用 → 焦點留在那一列,`↑` `↓` 從它往兩邊走,離開後才照上面(`../../../ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」)。其餘時候**不自動設 `aria-disabled`**——cva 另備 `aria-disabled:` 樣式,consumer 自傳 `aria-disabled`(如 asChild 非 button host)時同樣式生效。
- **第一次掛上不滑開**(2026-12-01,BL-145):展開 / 收合的寬度過渡(`transition-[width] 200ms`)只給掛上之後的寬度改變(按開關、⌘B、版面切換);第一次定寬那幾格不過渡 —— 載入時不讓 shell 改形,同下一條。閘 `scripts/gates/static/app-shell-first-mount-width-invariant.mjs`。
- **Loading(nav data-fetch)**:async nav tree fetch 時 consumer 應在對應 group 內渲 3–5 條 `SidebarMenuSkeleton`(列高跟著側欄尺寸)而非 Empty + spinner — Sidebar 是持續存在的 chrome 不是 panel，skeleton 能保留導覽列的空間與節奏，不讓內容載入時整個 shell 改形。
- **Empty(no nav items)**:罕見場景(用戶無權限 / 全空 workspace)。若整個 group 無 item,consumer 應 conditional 不渲該 group(不渲空 group label);若整個 sidebar 無 item,可能該 hide sidebar(走 layout context 不渲)。不渲空白 sidebar。
- **Dark mode / density**:Sidebar 為 chrome surface,走 chrome-header token 自動 adapt;density 預設 lock 跟隨 app density chrome token,不獨立 own。
- **Collapsed mode(icon-only)**:label / inline actions suffix 隱藏,只留 icon;collapsed 導覽 button 建議都傳 `tooltip`(沒傳就沒有 hover 提示)。TreeView 見「Icon 模式的行為規則」規則 3、4。

---

## 相關

- `../TreeView/tree-view.spec.md` — 階層樹元件（user data、任意深度）
- `../DropdownMenu/dropdown-menu.spec.md` — Header / Footer 常用的下拉選單
- `../Tabs/tabs.spec.md` — 頁面裡切換子頁，不塞 sidebar
- `../Menu/menu-item.spec.md` — SidebarMenuButton 的 item-layout 共用規則
- `../Command/command.spec.md` — Command palette，icon 模式下的跳轉逃生艙
- `../Sheet/sheet.spec.md` — Sheet，暫時性側邊面板的替代（Menu 浮層的承載，詳「A11y 預設」）
- `../AppShell/app-shell.spec.md` — 「版面規則」：Menu 何時並排 / 暫藏 / 浮層、可拉上限、細列、寬度紀錄

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-panel.spec.md`
- `app-shell.spec.md`
- `breadcrumb.spec.md`
- `columns.spec.md`
- `density.spec.md`
- `header-canonical.spec.md`
- `overlay-surface.spec.md`
- `scroll-area.spec.md`
- `sheet.spec.md`
- `tree-view.spec.md`
- `uiSize.spec.md`
