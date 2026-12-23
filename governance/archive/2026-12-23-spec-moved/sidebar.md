# sidebar.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Sidebar/sidebar.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 側欄標頭 / 頁尾單行與頁尾高度的更正

規則留在 `sidebar.spec.md`「Size（sm / md / lg）— 透過 SidebarProvider 一次設定」。

**Chrome header 的高度不跟 size 變**：`SidebarHeader` 固定用 `var(--chrome-header-height)`,高度只跟 **density** 連動,不跟 `size` prop 變——因為 header 是結構槽位,不是 row(收成細列時標頭的水平位置跟細列寬走,細列寬隨 `size` 變,見下方「尺寸規範」;2026-11-13 AI 補的限定)。**SidebarFooter 修正(2026-06-12 doc-to-code)**:footer 實作自 2026-04-14 起為 content-based(`flex flex-col py-2`,sidebar.tsx SidebarFooter,行為同 SidebarGroup),**非** fixed-h——單行高度由下方內容紀律保證,非結構鎖。

**SidebarFooter 屬「列式 footer」(2026-09-17 codify)**:配方(`border-t` + `py-2` + **左右內距 0**)與判準的 owner 在

`packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「底部區域:按鈕列 vs 列式」—— 底部內容需要**鋪滿容器兩側**時用這個配方,

左右 gutter 由列自己帶;底部放**按鈕**則用 `SurfaceFooter`。同配方的另一個住所是 `components/Menu/menu-item.tsx` 的 `MenuFooter`。

**本元件實作正確、不需更動**,此段只是把它掛進共同的判準 owner,避免兩處各自演化。

**SidebarHeader brand 必單行(2026-06-12 明文,fork drift anchor)**:Avatar 24 + 名稱單行,**無副標 slot**——Fixed-h chrome 結構上不可成長;plan/org 等第二行資訊歸 workspace switcher dropdown row(要看時點開才看,平常不佔 chrome 高度)。shadcn TeamSwitcher demo 的「Acme Inc + Enterprise」兩行([team-switcher.tsx#L51-L52](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/blocks/sidebar-07/components/team-switcher.tsx#L51-L52))是 demo 慣例非本 DS canonical(fork repo AI 曾以訓練先驗在 spec 沉默處回填此副標)。Registry antiPattern `sidebar-header-subtitle-second-line` 機械攔(flex-col 直接子層簽名)。

## 側欄底色參數的命名與世界級對照

規則留在 `sidebar.spec.md`「底色(`backgroundColor`)」。

參數名 `backgroundColor`(命名三重檢驗):DS 現有參數沒有同字不同義(`surface` 已被 Field / FileItem 用作「情境」列舉,不取);同一個詞:Flutter Material `Drawer.backgroundColor`「Sets the color of the [Material] that holds all of the [Drawer]'s contents.」([來源](https://github.com/flutter/flutter/blob/3.24.0/packages/flutter/lib/src/material/drawer.dart#L144-L149))、Compose Material `ModalDrawer` 的 `drawerBackgroundColor`([來源](https://github.com/androidx/androidx/blob/eea249910d72f513977beffbe4b103aa942b20c5/compose/material/material/src/commonMain/kotlin/androidx/compose/material/Drawer.kt#L460));只收顏色,所以不叫 `background`(CSS `background` 還收漸層與圖片)。

- **世界級對照**(可以調的 6 家分兩派,本 DS 走參數派):參數 / 樣式插槽 —— Material 3 Compose `PermanentDrawerSheet` 的 `drawerContainerColor`「the color used for the background of this drawer」([來源](https://github.com/androidx/androidx/blob/eea249910d72f513977beffbe4b103aa942b20c5/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/NavigationDrawer.kt#L807));MUI Drawer `slotProps.paper`([來源](https://unpkg.com/@mui/material@7.3.5/Drawer/Drawer.js) 第 393 行);Fluent UI v9 NavDrawer 的 `className` 與自訂樣式 hook `useNavDrawerStyles_unstable`([來源](https://unpkg.com/@fluentui/react-nav@9.4.11/lib/components/NavDrawer/NavDrawer.js) 第 13–14 行)。主題變數 / token —— shadcn/ui「We use the following CSS variables to theme the sidebar.」,`--sidebar` 由 `bg-sidebar` 讀([文件](https://github.com/shadcn-ui/ui/blob/0e5b2e62/apps/v4/content/docs/components/radix/sidebar.mdx#L513)、[元件](https://github.com/shadcn-ui/ui/blob/0e5b2e62/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L173);它的手機抽屜第 190 行也讀 `bg-sidebar`,本 DS 的 Menu 浮層刻意不跟);Carbon UI shell 側欄 `background-color: $background;`,跟著所在主題區換([來源](https://unpkg.com/@carbon/styles@1.120.0/scss/components/ui-shell/side-nav/_side-nav.scss) 第 35 行);Ant Design Layout 元件 token `siderBg`([來源](https://unpkg.com/antd@6.7.2/es/layout/style/index.js) 第 98 行)。不可以調 —— Polaris `Navigation` 的參數只有 `location` / `children` / `contextControl` / `onDismiss` / `ariaLabelledBy` / `logoSuffix`,沒有底色或 `className`([來源](https://unpkg.com/@shopify/polaris@13.9.5/build/ts/src/components/Navigation/Navigation.d.ts))。

## 標頭高度三個方案的比較

規則留在 `sidebar.spec.md`「為什麼是這個設計（不是 h-12 寫死 或 py-3 純 padding）」。

| 方案 | 外部對齊 | 內部 padding 比例 | 世界級？ |
|---|---|---|---|
| A. 寫死 `h-12`（48px） | ✅ 跨元件同高 | ❌ lg density 下 button 撐高,chrome 固定 → padding 被擠壓到不足,比例破壞 | ❌ 破功 |
| B. 純 padding `py-3` | ❌ 不同 header 因 content 高度不同，無法對齊 | ✅ 內部 padding 固定 | ❌ 對齊破功 |
| C. **Density-responsive token**（本方案） | ✅ 跨元件同高（共享 token） | ✅ token 隨 density 放大，padding 比例維持 | ✅ |

**關鍵洞察**：chrome 的 content（button、icon）本身就是 density-responsive 的（綁 `--field-height-*`），chrome 容器如果不跟著 density 變，必然會擠壓。所以 chrome **必須跟 density 連動**，但**透過專屬 token，不直接綁 item size**。

比例維持一致，跨 density 視覺一致。標頭裡的按鈕永遠 `sm`(見下方「Chrome 內容的約束」);高度數字讀 `tokens/uiSize/uiSize.css` 兩種密度的 `--chrome-header-height` 與 `--field-height-sm`(2026-12-09 前本表用 md 鈕算,跟正本不符,稽核 M-17)。

Modal header(A 家族,`SurfaceHeader`)用 **padding-based**(`py-[var(--layout-space-tight)]` + content;只有一列時實際高度仍對齊 `--chrome-header-height`),因為浮層標題區可能附小標 / 說明,固定高度會切掉。兩家族的寫法與理由只住 `patterns/header-canonical/header-canonical.spec.md`「定位」(2026-12-09 前本段寫 `py-3`、「不需要外部對齊」,跟正本不符,稽核 M-17)。兩種規則都是世界級，各自適用：

## 行內動作:讓位寬度、按鈕上滑過、委派共用元件的經過

規則留在 `sidebar.spec.md`「Inline actions（SidebarMenuButton suffix slot）」。

- 計算 button 的 `paddingRight`(host 用 `N×icon + (N-1)×gap + loose + loose` 公式自動算:最後一段 = 動作與字的最小距離 = 列的右內距,`packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md`「列的右端後綴與內容的最小距離」,2026-11-29 起;之前是 gap。`SidebarMenuAction` 同一條:列鈕讓出 `loose + 動作寬 + loose`,修前是固定 `pr-8`,寬鬆密度下字會跑到動作底下;`SidebarMenuBadge` 也同一條,徽章寬隨數字變、由徽章量自己寫到列上,2026-12-03 BL-067,範例「收件匣未讀數」)

| 出現時機 | 預設永遠顯示;`actionsReveal="hover"` → 滑過這一列、或鍵盤焦點在這一列(列或它的動作鈕)時才出現,**瞬間出現、不淡入**(2026-09-26 待辦總帳 L9「全部瞬間」延伸到滑過才出現的按鈕,user:「確定這樣才是一致設計語言就做」;SSOT = `packages/design-system/src/tokens/motion/motion.spec.md`「hover 回饋不做過渡」)。容器消費 `ItemSuffix` 的 `hoverReveal`(`packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx`),出現規則只住那一份;**沒出現不佔位**:列鈕只在出現時讓出右內距,收起時字用滿整列(2026-12-03 user,BL-221,`packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」) |

**指標在動作鈕上時(巢狀 hover,2026-09-25)**:列**保留**自己的 hover(`neutral-hover` 底 + `foreground` 字),動作鈕**再亮**自己那一層(懸停底色 + 圖示升一階),`inlineActions` / `inlineActionsSlot` 與 `SidebarMenuAction` 皆同;當前項照舊釘住選中色,兩顆動作鈕之間的空隙也算在內 —— **空隙點下去也歸列**(2026-09-26,待辦總帳 N53 ①,user:「這些看起來幾乎都是bug」;修法依 R20「讓亮著的地方點得到」):動作鈕的容器本身不接指標,只有裡面可以按的東西接,空隙與插槽裡不能按的裝飾都穿到底下的列鈕(列鈕的 `paddingRight` 本來就讓出這一段),滑過時亮、點下去導覽、游標是手形。依據 `packages/design-system/ds-canonical/references/hit-area-canonical.md`「看到亮起來卻點不到」。閘 = `scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs` S9(空隙命中列、點後成為當前頁;對照點在按鈕懸停底色內命中按鈕)。依據是 user 在『滑到可點卡片內的按鈕上時』一題選的『卡片保留、按鈕再亮一層 (Recommended)』(題目與選項都是 AI 寫的;2026-09-25;取代 AI 先前草擬、未進 repo 的全 DS 模型「只亮最裡層」)。套到側欄列是 AI 依此推導,user 沒有逐元件確認。因動作鈕是上段所說的同層兄弟,實作靠「後面兄弟被指著」的選擇器,**`SidebarMenuAction` 必須排在 `SidebarMenuButton` 後面**(內建 suffix 自動如此;`showOnHover` 的選中字色本來就要求這個順序)。`showOnHover` 動作鈕放在當前項旁時靜止是 `foreground`,滑過 / 按下**維持** `foreground` —— 它已在 `fg-muted → fg-secondary → foreground` 階梯頂端,不往回降(`inline-action.spec.md`「Icon 色彩」)。

實測(1280×900,`展示 — 側邊欄動作懸停狀態`):按鈕盒 **16×16**、懸停底色 **18×18**、圖示 **16×16**;懸停底色邊緣**內** 1px 的四面探針全部打到 `menu-action` 自己,邊緣**外** 2px 的四面分別打到`menu-button` / `menu-label`(列鈕與列文字)。**命中區 = 懸停底色,外面沒有任何隱形帶。**

2026-09-24 拿掉先前只在 `<md` 視窗生效、每邊 8px 的隱形帶(`after:absolute after:-inset-2 after:md:hidden`):它同時**越出宿主**、**蓋住別的可點目標**(自己那一列與緊貼在下方那一列的列鈕),同一個形狀在 `packages/design-system/src/components/AgentPanel/agent-panel-fab.spec.md`「遮擋與貼邊」段的「不外推」條記過;拿掉之後兩個斷點的命中區才一致,不再「同一顆鈕在窄視窗偷偷變大」。量測對照組(viewport 400px、兩列間距 0.00px,把那圈帶原樣用 CSS 打回去)與逐面命中表逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

這兩顆原是從 shadcn 改寫進來的手刻品(shadcn 原版 [sidebar.tsx#L429](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L429)),寫死 `aspect-square w-5` + `[&>svg]:size-4` = **16 圖示裝在 20 盒裡**,`inline-action.spec.md` 尺寸表的兩種組合(16 圖示配 18 底色、20 圖示配 22 底色)都不是;同一個元件裡的收合箭頭與 `inlineActions` 早已走 canonical。依 M23(DS 既有 canonical 優先於外部)與 M30(wrapper 必須繼承 primitive,不得平行宣告)改為委派。查證經過(誕生 commit、2026-10-27 的更正、兩套幾何並存的證據)逐字住同一段。

**API 破壞性變更**:`SidebarMenuAction` / `SidebarGroupAction` 從 children 改成 `icon` prop(`icon={MoreVertical}`),並移除 `asChild`。當選單或浮層的觸發鈕時從外面包:`<DropdownMenuTrigger asChild><SidebarMenuAction icon={MoreVertical} aria-label="…" /></DropdownMenuTrigger>`(`PopoverTrigger` 同);開著時自動維持滑過的底色,不用另外寫(`packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」)。**刻意不留 children 後備** —— M23(f):「『向後相容』不是把新裁示變成可選的理由」。消費端(`work-management` 的 `AppSidebar.tsx`)在升版 PR 裡一併改。

**user 核准(2026-09-25,逐字)**:「「側欄按鈕從 20 改成 18」這按照我們的ds設計規則改的，可以通過」。核准的對象是「委派 `ItemInlineActionButton`、懸停底色 20 → 18」這一項可見改動。同一顆 primitive 連帶的兩個結果—— 圖示與底色貼齊右緣後約右移 2px(`SidebarGroupAction` 另貼上緣約上移 2px —— 2026-10-27 查明貼上緣本身就是錯位,修前 md 圖示中線比標題文字高 8px,已改住標題列列尾槽)、按下時多一層較深的底色(`item-anatomy.tsx` `ItemInlineActionButton` 的 `group-active/action:bg-neutral-active`)—— 屬於「按照 ds 設計規則」的同一個來源,**視為一併核准是 AI 推導**,不是 user 逐字。

**依據不是觸控尺寸建議。** 尺寸以滑鼠指標的精度為前提,觸控門檻類的外部準則本 DS 不採納為尺寸依據(user 2026-09-24 原話與已知準則清單 → `packages/design-system/ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」,本段不重述);本節每一個數字都不是從那裡推出來的。

**為什麼可以小於 24**:`packages/design-system/src/tokens/uiSize/uiSize.spec.md`「元件高度地板」的 24px 只管**可獨立存在**的互動元件,同一段明文把「元件內部的 Inline Action」交給宿主元件的 spec 定義 —— 現在那份定義是`patterns/element-anatomy/inline-action.spec.md`的尺寸表。

## 側欄方向鍵的世界級一手來源與實測

規則留在 `sidebar.spec.md`「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點(2026-09-25)」。

依據:待辦總帳 B9(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`),user 選乙,逐字:「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」(附條件;查證成立記在同一列)。取代先前 `ds-canonical/references/keyboard-model-canonical.md` 對 SidebarMenu 的「每項一個 Tab 停靠點,無方向鍵」。本表的判定與執行 = `packages/design-system/src/lib/roving-list-keyboard.ts`(2026-09-26 與 TreeView / FileUpload / Command 四份合一,同帳〇節「按鍵規則合併」;判定表 `scripts/tests/test-roving-list-keyboard.mjs`),本元件只提供「誰是列、誰是動作鈕」。

- **捲動區不是停靠點**:`SidebarContent` 的 ScrollArea 傳 `viewportTabIndex={-1}`(`packages/design-system/src/components/ScrollArea/scroll-area.spec.md`「A11y 預設」鍵盤捲動條)。「混合內容」範例離開整個側欄要按的 Tab 由 19 下變 6 下(2026-09-25 scratch 探針實測,verify 階段以正式建置重量)。
- **列由產品刪除時焦點去哪**(2026-11-29,下游工作區 11-27 回報 H19):`SidebarMenu` 不內建刪除;產品拿掉一列時照 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」—— 焦點在那一列(或它的動作鈕)上 → **下一列 → 上一列 → 退路**,用同一個公開做法 `focusAfterCollectionRemoval(這一串 SidebarMenu, { removed: 那一列裡的元素, fallback, selector })`,在更新資料之前呼叫;`selector` 指到列(產品在每個 `SidebarMenuButton` 掛自己的記號,例 `data-project-row` → `'[data-project-row]'`;這一串的停靠點是列,所以落點是列、不是動作鈕)。退路 `fallback` = 這一組的動作鈕(`SidebarGroupAction`,例「新增專案」);刪掉最後一列後整組照「邊界案例 › Empty」不再渲染時,改交給側欄裡一直在的控件(例:`SidebarHeader` 的新增鈕)【AI 推導】。從列上 ⋯ 選單 / 確認框刪除也在那一下呼叫:焦點在浮層裡時這一支以「浮層關閉後要回去的那一顆」(列上的 ⋯)為準、交給浮層關閉那一步接力,不會掉到 body(同一節第 6 條,2026-11-29 BL-064)。**沒有「→ 先展開收著的父項」**:SidebarMenu 嚴格 1 層、不 export `SidebarMenuSub`(見「內容形態選擇」),這一步只屬於 `TreeView`。一鍵跳出整個側欄(F6)另談(B9)。
- 世界級一手(釘版):Adobe 清單預設用方向鍵進列、按 Tab 整串離開 https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria-components/test/GridList.test.js#L1122-L1129 ;W3C「滑過才出現的元素可用方向鍵摸到」https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L158 ;回來落在上次那一項 https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/practices/keyboard-interface/keyboard-interface-practice.html#L270-L277 ;沒停過落在當前頁 https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/treeview/examples/treeview-navigation.html#L344 。
- 誠實附註:GitHub 與 IBM Carbon 的側欄是每項一站(https://primer.style/product/components/nav-list/accessibility/ 、https://carbondesignsystem.com/components/UI-shell-left-panel/accessibility/),乙不是唯一做法,但不違背世界級。閘 = `scripts/gates/browser/sidebar-menu-keyboard-invariant.mjs`(真按鍵;`--selftest` 對照組)。

## 放不下時各形態的修前實況與舊欄位

規則留在 `sidebar.spec.md`「放不下時(AppShell 的 Menu)」。

- **暫藏 / 關閉**:有細列(`collapsible="icon"`)就只剩細列,再窄也不消失、細列上的圖示照常可換頁;沒細列就什麼都不剩。`data-state` / `data-collapsible` 與 `useSidebar().state` 跟**畫面**走(暫藏時開關紀錄 `open` 是 true、畫面是收起);`useSidebar()` 2026-10-14 起不再有 `isMobile` / `openMobile` / `setOpenMobile` / `mobileOpenerRef`(破壞性)—— 要知道整個 Menu 此刻的顯示方式讀 `useAppShell().display.menu`;要知道**呼叫的這一份**畫在浮層裡還是版面上,讀 `useSidebarSurface()`(下方「同一份內容、畫兩份」)。
- **左側浮層**:以 Sheet 承載(z-50),從版面左緣開始、蓋住細列;寬度照紀錄(與並排共用),可拖,右側至少留 `--layout-space-viewport-inset`;點外部或 Esc **收回暫藏**、開關紀錄仍是開(「版面規則」§3、§9;拖過浮層把手之後點外部照樣收回 —— 把手預設不擋 pointerdown,`packages/design-system/src/patterns/resize-handle/resize-handle.spec.md` API)。底色沿用 Sheet 的遮蓋型 `--surface-raised`,**不覆寫成 `bg-surface`**(深色模式半透明,底下內容透出;「版面規則」§9「底色」)。無障礙名稱 = 只給讀屏器的 `SheetTitle`「選單」,**不包 `SheetHeader`**(它內建「關閉」×,藏起來仍在 Tab 順序 —— 浮層第一個 Tab 會停在看不見的鈕上;2026-10-15 r1b 複驗 N2 / N4)。AppShell 放在比視窗小、帶 transform 的容器裡時,浮層經 `<AppShell portalContainer>` 傳送進那個容器(「版面規則」API)。
- **同一份內容、畫兩份**:浮層開著時,Sidebar 的 children 同時畫在版面上的細列(被浮層蓋住)與浮層裡(細列在浮層開著時保留,版面不跳;依據與出處見 `packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§6 末條)。DS 自己的有狀態部分兩份共用:選取(`activeId`)、可收合群組的展開(`SidebarGroup` `value`,上方「SidebarGroup 收合」)都住在 `SidebarProvider`。**只該出現在其中一份的東西,讀這一份自己的 `useSidebarSurface()`**(`"flow"` 版面上 / `"overlay"` 浮層裡;單獨使用、`collapsible="none"` 一律 `"flow"`)—— 例:`primary-header` 浮層頂排補回的品牌與帳號只在浮層那一份;讀整個 Menu 的 `useAppShell().display.menu` 會讓兩份同時成立,細列那一份也長出標頭、圖示下跳(2026-10-15 r1b 複驗 F4)。細列圖示的 Tooltip 同理只給版面上那一份(見「A11y 預設」)。**consumer 放進 Menu 的其他有狀態元件必須受控**(狀態放在 Menu 外,例:TreeView 的 `expandedIds` + `onExpandedChange`、搜尋框的 `value`),否則兩份各記各的 —— 浮層裡展開的樹節點,回到並排時又是收起的。**被蓋住的那一份不畫浮層**(2026-12-22):放進 Menu 的 Dialog、Sheet、FileViewer、Popover、選單、Tooltip 等,開關狀態照上一句放在 Menu 外也只會打開一份;Menu 浮層收回時(例:手機轉橫向、放寬成並排)還開著的,換成版面上那一份接著畫,欄位裡還沒交給 `value` 的字不保留。實作 = DS 每個畫到頁面最外層的浮層都經 `packages/design-system/src/lib/overlay-portal.tsx`(修前兩份同時打開、互相標成 `aria-hidden`:字打不進去、`Esc` 後焦點掉到頁面、Popover 一打開就關;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` L-*)。產品直接拿第三方套件做、會畫到頁面最外層的浮層不經這一層 → 寫在 `<Sidebar>` 外。
- **寬 0 時沒有分隔線**:容器的分隔線(左側 `border-r`、右側 `border-l`)只在這一欄看得到寬(展開 / 細列)而且右緣沒有拖寬把手時畫(可拖時線由把手畫,一條線一個 owner);`offcanvas` 收掉寬 0 = 沒有欄,也沒有線(2026-12-01,BL-103:修前條件借「可不可拖寬」當代理,收掉時 0 寬容器仍畫 1px,iPad 上與 AppShell 外左側 App Bar 的線並排看起來特別粗;`sidebar.tsx` `drawsEdgeLine`;閘 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` offcanvas 收起 border 0 / 細列 ≥ 1)。
- **寬 0 時不可操作**:沒有細列(`collapsible="offcanvas"`)的 Menu 收掉(關閉、暫藏,或浮層開著時版面上那一份)時寬 0,裡面的選單項設 `inert` + `aria-hidden`,不留在 Tab 順序與無障礙樹(WCAG 2.4.3 / 2.4.7;2026-10-14 審查抓到 Tab 落在寬 0 的選單項)。有細列時細列看得到,照常可操作。單獨使用的 offcanvas Sidebar 收起時同一條(寬 0 與 inert 由同一個值導出,見上方「Collapsible」)。浮層開啟狀態**不持久化**。垂直方向沿用 2026-10-14 前的窄版 Sheet:從視窗頂端起,`primary-header` 時**蓋住 global top bar** → consumer 在浮層頂排補品牌 / 帳號(**只在浮層那一份**:讀 `useSidebarSurface()` + `useAppShell().layout`;rule owner = `packages/design-system/src/components/AppShell/app-shell.spec.md`「WorkspaceBrand 放置 SSOT」與「帳號入口(Account entry)放置 SSOT」的浮層精修子句,本處不重述)。

## ⌘B 兩次修正與三道不攔的來源

規則留在 `sidebar.spec.md`「持久化與快捷鍵」。

- **只有可收合的側欄接 ⌘B、寫 cookie**(2026-11-26 修正,產品 canary 回報 C13;本段兩條是既有規則的落實,不是新規則):快捷鍵與 cookie 記的都是「收合狀態」,`collapsible="none"`(上方 Mode 表「不可收合」)沒有這個狀態 → 它的 Provider **不攔** `Cmd+B` / `Ctrl+B`(不 `preventDefault`,讓給同頁其他側欄或瀏覽器)、開關**不寫** `sidebar_state`(修前照寫,會蓋掉同頁可收合那一份的紀錄)。實作:`<Sidebar>` 把 `collapsible` 登記回 Provider(`sidebar.tsx` `SidebarInternals.setCollapsible`)。**沒有任何 `<Sidebar>` 登記的 Provider 同一條**(2026-12-01,BL-002):只拿來給頁內子頁選單的列 context(上方「路徑 A」的程式給法),沒有收合狀態 → 不攔 ⌘B、不寫 cookie(修前照攔照寫:頁內子頁選單放在 modal 對話框裡時,在裡面按 ⌘B 寫掉 app 側欄的收合紀錄;閘同一支 K-cmdb-rowonly / K-cmdb-rowonly-cookie)
- **modal 浮層開著時,背景頁的側欄不接 ⌘B**:modal 的 Dialog / Sheet 開著時,浮層以外整頁對使用者不可操作,在浮層裡按的 ⌘B 不得切到背景頁的側欄、不得寫 cookie(修前頁面的 Provider 比浮層裡的先註冊監聽,實際被切的是背景那一份)。例外:浮層就是這個側欄自己的 Menu 浮層(`packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§9,在浮層裡按 ⌘B 收回它)。判斷只有一支 `packages/design-system/src/components/AppShell/modal-background.ts`(AppShell 的 ⌘. 共用):被標 `aria-hidden` / `inert`,或頁面上有開著的對話框 —— 不能只看 `aria-hidden`,頁面有 `aria-live` 區(AI agent 對話區)時 Radix 會保留它的祖先不標。機械閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` K-cmdb-modal / K-cmdb-live / K-cmdb-none-cookie(與 Esc 分層同一類:按鍵歸焦點所在那一層;真按 ⌘B 量背景側欄狀態、cookie 有沒有寫、`defaultPrevented`,三處修正各有拿掉必紅的突變,CTRL-cmdb 證明量具看得到)
- **快捷鍵不衝突**:`Cmd+B` / `Ctrl+B` 與 shadcn/ui Sidebar 同一組鍵(`SIDEBAR_KEYBOARD_SHORTCUT = "b"`,<https://github.com/shadcn-ui/ui/blob/a9c1da49ec4eab488dc99c69ae20a7ffaa4897d4/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L33>;判斷 `key === "b" && (metaKey || ctrlKey)` 後 `preventDefault` + toggle,<https://github.com/shadcn-ui/ui/blob/a9c1da49ec4eab488dc99c69ae20a7ffaa4897d4/apps/v4/registry/new-york-v4/ui/sidebar.tsx#L95-L109>),VS Code「Toggle Primary Side Bar Visibility」也是 `CtrlCmd+B`(<https://github.com/microsoft/vscode/blob/4d72ba07ae257c404a23781b2ee2275ada05017c/src/vs/workbench/browser/actions/layoutActions.ts#L307-L310>)。DS 內建在 `SidebarProvider` 的 `window` keydown handler,同樣 `preventDefault` + toggle,避免穿透到瀏覽器(`Cmd+B` 在 Safari 是 favorites)。**三道 guard(2026-07-05 D4 修)**:(1) `defaultPrevented`——app 層 editor 已處理同快捷鍵時不 double-fire;(2) IME 組字中不攔(判準全 DS 一支 `packages/design-system/src/lib/ime-composition.ts` `isImeComposing`:`isComposing` 或 `keyCode === 229`,2026-09-30 補後者);(3) 可編輯 target——`<input>` / `<textarea>` / `contentEditable` 內按 `Cmd/Ctrl+B` 不 toggle。第 (3) 道是本 DS 自己的理由,不是抄來的:可編輯區裡這組鍵常是粗體等編輯指令,編輯語意優先(上面 shadcn 那段 handler 沒有這一道,任何地方都 toggle)。**目前無 opt-out prop**(無 `disableShortcut`)。

## 側欄寬度 token 的由來與兩顆退場

規則留在 `sidebar.spec.md`「尺寸規範」。

元件 scope 的 design token(側欄的值;宣告住 `sidebar.css`,2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來、名字與值不變,由對外彙總檔 `styles/tokens.css` 匯入;分類見 `packages/design-system/src/tokens/token-registry.json`)。**放在 AppShell 裡時,寬度由 Sidebar 的 `widthRange` 設定(`initial` = 預設寬;`defaultWidth` 是產品自存的使用者寬度紀錄,不是預設寬);單獨使用沒有寬度參數。token 只是產品沒設時的預設值,產品不寫**(產品也不讀這幾顆;產品不寫的直接依據是下面的 4甲,主題甲的範圍讀法見 `packages/design-system/src/tokens/token-system.spec.md`「誰可以讀」AI 推導 ①)。來源:user 2026-11-10 對「產品要自己設的值(例如側欄寬):每家都是做成元件參數」回「想補充一下，我也覺得這種方向才是對的吧？？？」(問句,逐字);同日決策頁正式選 token 第 4 題「4甲」(要設定的值只走元件參數,側欄 4 顆不開放產品覆寫 —— 「4 顆」是當天的數量;本句兩次改寫前的原句 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**2026-11-13 起現行剩 2 顆**(AI 的工程修正;`--sidebar-width`、`--sidebar-width-icon`):最小寬 `--sidebar-width-min` 收回 AppShell 的常數、圖示欄 `--sidebar-menu-icon-size` 退場改成元件內變數,兩顆的去處與理由見表下「2026-11-13 兩顆退場」:

| `--sidebar-width-icon` | `calc(2 * var(--layout-space-loose, 1rem) + var(--sidebar-rail-icon-slot, 1rem))`(第二項 = 圖示欄,元件內變數,見表下) | icon 模式寬度(2026-05-21 v3 撤回 `3rem` hardcode,改 geometry formula 保證 icon center x = loose + icon/2 在展開/收合一致,跟 chrome-header-height 解耦;這條保證適用於圖示列、沒開 `uniformPrefix` 混用 —— 頭像列與開了 `uniformPrefix` 的圖示 / 頭像混用列收合時移到細列中線,展開與收合的中心不同,見 `packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「Token: `--item-icon-size` / `--item-avatar-size`」;AI 2026-11-13 補的範圍,同日實量相符(混用列 28 → 24、頭像列 28 → 24))。**圖示欄 = 這個 Sidebar 畫出來的圖示寬**(`ICON_SIZE[size]`:sm / md 16、lg 20),所以細列寬隨密度(loose,看版面間距那一軸)與 `size`(圖示)各自變:**標準密度 × sm / md = 2×16+16 = 48、標準密度 × lg = 2×16+20 = 52、寬鬆密度 × sm / md = 2×24+16 = 64、寬鬆密度 × lg = 2×24+20 = 68**。換了密度的區塊裡也照區塊的密度算:寬鬆密度頁面裡鎖回標準密度的區塊 = 48、標準密度頁面裡局部放大的區塊 = 64(size sm / md)。公式住 `sidebar.css`「衍生值」段,在每個換密度的元素與 `SidebarProvider` 外層(`data-sidebar="wrapper"`)上重算(2026-11-11 前只寫在 `:root`,區塊裡會沿用整頁的值。閘 `scripts/tests/test-density-subtree-token-parity.mjs`)。「展開 / 收合圖示中心一致」與上面四格數字由 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 的 R8 在真頁面上量(真按開關;兩種密度 × size md / lg、區塊密度、AppShell 共十二格;其中 R8d 直接讀本列「標準 / 寬鬆密度 × … = …」這四個數字,改這句的寫法要同步那支閘的讀法)|

**2026-11-13 兩顆退場**(AI 照本節的幾何保證與 `packages/design-system/src/tokens/token-system.spec.md` 第 0 題做的工程修正,user 沒有決定過這個改法(只問過一句,原話見 `packages/design-system/src/tokens/token-system.spec.md`「搬家與收回的紀錄」)):

- **圖示欄不再是 token**(圖示欄曾跟著密度變、畫出來的圖示卻跟著 `size` 變,收合前後各跳 2px 的經過與 commit 出處 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。圖示欄由 `SidebarProvider` 外層設成元件內變數 `--sidebar-rail-icon-slot`(= `ICON_SIZE[size]`),公式在外層重算,`SidebarProvider` 以外用備用值 `1rem`。它**不是 token**:不在 `:root` 宣告、不登記分類表,產品不讀不寫(只有 Sidebar 自己讀、又不隨密度或主題切換的值不開全系統的名字)。舊名 `--sidebar-menu-icon-size` 已不存在。
- **最小寬收回 AppShell 常數**。當時的 `--sidebar-width-min` 只有 AppShell 在讀、固定 240、不隨密度變、產品不讀 → 改成 `packages/design-system/src/components/AppShell/app-shell.tsx` 的 `PANEL_WIDTH_MIN_DEFAULT`(同一個 240,畫面零差異);Menu 與 Right panel 仍讀同一個值。

**用 rem**：跟隨 root font-size，支援 accessibility 等比例縮放。**不用 layoutSpace / uiSize 推導**：sidebar width 是容器維度，不是間距或元件內高度，語意不同；耦合會讓寬度跟間距連動。**15rem** = 240,user 2026-05-21 定的「--sidebar-width: 15rem = 240px」(全文見上表 `--sidebar-width` 那列,commit `e58576a6`);浮層與並排共用同一份寬度紀錄,沒有浮層專用寬(2026-10-14 前的 `--sidebar-width-mobile` 18rem 隨 768 抽屜退場)。`--sidebar-width-icon` 用 geometry formula(2026-05-21 v3)`calc(2*loose + 畫出來的圖示寬)` 保證 collapse/expand icon center x 一致。

## 群組收合的箭頭時長與展開狀態

規則留在 `sidebar.spec.md`「SidebarGroup 收合（`collapsible` prop）」。

2. Label 尾端自動渲染 `ChevronDown` icon(accordion 慣例),open 時旋轉 180°;旋轉吃原地展開那一檔 `disclosureIndicatorMotion`(`--motion-duration-disclosure` 200ms、`--motion-easing-standard` 兩頭緩曲線(2026-12-01 BL-083 起,改前 `ease-out`),與 TreeView / Accordion 箭頭同一份;群組內容本身沒有高度動畫)。角度看**這顆觸發鈕自己**的 `data-state`(`[[data-state=open]>&]`),不看祖先 —— 側欄放在本身 `data-state="open"` 的 Sheet 裡時,看祖先會讓收合的群組箭頭也朝上(時長 owner = `tokens/motion/motion.spec.md「展開箭頭跟它打開的東西同步」`;2026-10-13 修正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

**`value` 必填、非受控的展開狀態住在 `SidebarProvider`**(2026-10-14 審查抓到):AppShell 的 Menu 浮層開著時,同一份 Sidebar 內容畫兩份 —— 版面上的細列(被浮層蓋住)與浮層裡的展開版(下方「放不下時」)。狀態若住在各自的元件裡,在浮層裡展開「專案」、收回、視窗放寬回並排時,版面上那一份仍是收起的,重開浮層也會重置。所以群組以 `value` 為鍵把展開狀態存在 Provider,兩份讀同一個值;受控(`open` + `onOpenChange`)時以 consumer 的值為準。`value` 型別層必填(沒有內建的替代識別;同 Radix `Accordion.Item` 的 `value` 必填),不在 `SidebarProvider` 裡時退回元件自己記。

## 選中 × 互動疊加與浮層焦點的經過

規則留在 `sidebar.spec.md`「A11y 預設」。

- **Active item**:`SidebarMenuButton` 帶 `id` + 命中 `activeId` 時自動加 `data-active="true"`,呈現選取底色（`bg-neutral-selected`)。**選中 × 互動疊加(2026-08-11,owner = `item-anatomy.spec.md` 同名格)**:滑鼠 hover 當前項**釘住不變**(先前無規則、靠編譯順序,現為顯式 class);鍵盤焦點停在任何項目都**畫框**(`focus-visible:focus-ring-inset`,2px 內描邊,選單鈕撐滿側欄寬 → 內描邊;當前項 = 框疊在選中底色上),焦點**不改底色**(底色只屬於 hover 與 `data-active`)—— owner = `ds-canonical/references/focus-canonical.md` 規則二,user 2026-09-09 拍板(逐字:「甚至我現在覺得都要畫框,但都不需要上底色,這樣反而更乾淨簡單吧？？？」,`packages/design-system/ds-canonical/references/focus-canonical.md` 來源總帳同一則;2026-09-07 只補當前項的那版 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。**當前項同時設 `aria-current="page"`**(2026-09-24 補)—— 先前只有純樣式的 `data-active`,螢幕閱讀器讀不到「你現在人在這一頁」。三份一手來源都用 `aria-current` 標當前項:W3C APG Disclosure Navigation 範例(`'page'`,[disclosureMenu.js#L218-L222](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/disclosure/examples/js/disclosureMenu.js#L218-L222))、GitHub repo 導覽(`"page"`,github.com 實際 DOM 2026-11-05 讀回)、Primer TreeView(值是 `'true'` 不是 `'page'`,[TreeView.tsx#L393](https://github.com/primer/react/blob/62d32c94ac730847a4557441b65a6a48334201a3/packages/react/src/TreeView/TreeView.tsx#L393))。它與 `aria-selected` 是兩件事(WAI-ARIA 1.2 `aria-current` 的 Note 明文說可並存):current = 你現在人在這一頁;selected = 這個控件裡被挑中的那一項。側欄導覽要表達的是「你現在在這一頁」,而且 ARIA 角色維持 `ul` / `li` / `button`、沒有宣告 grid / tree 這類 composite 角色,所以用 current 不用 selected —— 2026-09-25 起一串只佔一個 Tab 停靠點、方向鍵在裡面走(見「鍵盤:一串 `SidebarMenu` = 一個 Tab 停靠點」),這條不變。**純 SR 語意,零視覺變化。**`variant="meta"` 永不參與 selection（`data-active` 永遠 false）。
- **Menu 浮層 focus trap**:AppShell 判定 Menu 為浮層時以 Sheet 承載,Radix Dialog 自帶 focus trap + Esc dismiss(詳 sheet.spec.md;Esc / 點外部 = 收回暫藏)。開啟時焦點落點照 Sheet 預設(沒有 body 標記 → 落在浮層殼上),**殼不畫焦點框**(`ds-canonical/references/focus-canonical.md`「問題一之二」E 類,與 FileViewer 殼同一種;AI 推導,2026-10-14),選單項各自畫框。**開關鈕 `aria-expanded`** 跟畫面(展開的 Menu 看得到 = true,暫藏 / 關閉 = false)並以 `aria-controls` 指向 Menu(`packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§10)。**關閉焦點還原**:浮層 Sheet 無顯式 `<SheetTrigger>`，SidebarTrigger 會直接傳入自身作為 opener；快捷鍵路徑則在叫出浮層前記錄當下聚焦元素。Sheet 關閉時透過 `onCloseAutoFocus` 還原仍連線的 opener；若 opener 已卸載則不強搶焦。還法全 DS 一支 `packages/design-system/src/lib/overlay-focus-return.ts` `returnFocusToOpener`(沒有觸發點 + modal;指標關閉不畫鍵盤框、焦點已被別處接走不搶;2026-09-30 自本元件自建那份收成共用)。

## 第一次掛上不滑開的修前實測

規則留在 `sidebar.spec.md`「邊界案例」。

- **第一次掛上不滑開**(2026-12-01,BL-145):展開 / 收合的寬度過渡(`transition-[width] 200ms`)只給掛上之後的寬度改變(按開關、⌘B、版面切換);第一次定寬那幾格不過渡 —— 掛上後第一個畫面畫完才掛過渡(`sidebar.tsx` 的 `Sidebar`:狀態 widthMotionArmed 在掛上後兩個畫面才設為 true)。修前 AppShell 在掛上時量版面、登記面板,寬度的「改變前樣式」被定在細列 48,主側欄佈局一載入 Menu 就從 48 滑到 240(約 90ms;workspace 平台殼為此掛載後 300ms 才開轉場,現在可以拿掉)。同下一條「持續存在的 chrome」:載入時不讓 shell 改形。閘 `scripts/gates/static/app-shell-first-mount-width-invariant.mjs`(第一次掛上寬度序列沒有中間值;按開關仍有過渡)。
