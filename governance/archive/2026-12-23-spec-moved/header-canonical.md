# header-canonical.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/header-canonical/header-canonical.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 欄標題「分開判兩題」的舊判準、適用範圍與外部對照

規則留在 `header-canonical.spec.md`「選哪個 header」。

舊判準只回答 ①,2026-07 那版拿它回答 ② 是去脈絡(舊判準原文與 2026-11-27 查證撤回紀錄 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)【兩題分開的理由(user 2026-11-27 問句逐字與對照)住 `packages/design-system/src/components/Dialog/dialog.spec.md`「欄內標頭(DialogPaneHeader)」的「沒有 ×」】。反例先例:DatePicker TimePickerSidePanel 同層級 caption 不消費 header primitive(date-picker.spec.md「TimePickerSidePanel header **下方無 divider**」那一條)。外部對照:Carbon SidePanel(https://github.com/carbon-design-system/ibm-products/blob/main/packages/ibm-products-styles/src/components/SidePanel/_side-panel.scss)/ Material side sheet(https://github.com/material-components/material-components-android/blob/master/docs/components/SideSheet.md)皆「有 close affordance 才有正式 header + divider」(兩家講的是可關閉的側欄,對應 ①)。**本條管的範圍**:標題只是內容第一行的資料欄 / metadata 欄 —— 原情境是工作項詳情對話框右邊的屬性欄「General info」,標題就是內容第一行(`governance/planning/2026-07-10-dialog-split-body-proposal.md:83`)。設定對話框「左導覽 + 右內容」的右欄(帶動作或分頁時)本來就不在本條範圍:① 右欄不能單獨關掉 → 沒有 ×;② 可以用 `DialogPaneHeader`(與 DialogHeader 同一個 SurfaceHeader;放了就照本 spec;不放時照 `packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md`「左導覽 + 右內容」寫法 (b) 走文字)。依據:user 2026-11-27 回 H 批決策卡 H24a,逐字「確保左邊是 sidebar 右邊有按照 layout space 設計原則即可，若右邊有用到 header也是確保有維持header設計原則即可」【判讀:協調者 2026-11-27 依 H24a 字面:右欄用了標頭就照標頭原則 → 右欄可以用標頭】。

## 標頭頭像兩種密度都 24 的經過

規則留在 `header-canonical.spec.md`「4.5 Chrome header avatar SSOT」。

2026-09-24 更正原文的「button 跟 density 走 touch target 邏輯」—— 本 DS 以滑鼠指標的精度為前提,尺寸不以觸控門檻推導,見 `ds-canonical/references/hit-area-canonical.md`)。

- **出處**:2026-05-21 是 AI 建議、user 採納(本段標題原寫「per user directive」不實,2026-12-09 更正,BL-361)。commit 96995f6d 記的 user 原話(逐字)是方向核可與採納:「我覺得A方向對」(commit 註:ChromeHeader / header-context SSOT lock 方向)、「都照你建議做」(commit 註:從 minimal A 升 local-token 路徑);「不隨密度變」是 AI 提案的內容,當時要修的是寬鬆密度下側欄收合時 logo 偏左 8px。**2026-12-08 user 定兩種密度都維持 24**:user 先問「另外 header的avatar 和logo的尺寸也不隨著density lg有所變化的原因是？好奇這種尺寸的ｈｅａｄｅｒ,世界級的設計大概都會用多大的avatar?」,看過實量(AppShell「主標頭」範例:標頭 48 / 56、切換側欄鈕 28 / 32、品牌圖與帳號頭像 24 / 24)與三家帳號頭像尺寸的對照(24 / 28 / 28,就是下一條那三家;標頭高當時只列了 56 那一家,另兩家的標頭高 2026-12-09 才補查)後,理由照 user 原話(逐字;第一則節錄後半,前半講側欄尺寸):

字級不變屬實:密度只切元件高度 / 內距與版面間距(`packages/design-system/src/tokens/density/density.spec.md` 開頭的表),`packages/design-system/src/tokens/typography/typography.css` 沒有依密度切換的規則【判讀:協調者 2026-12-08:12:06 原句句末是問號,讀為定案(協調者 12:08 回覆「這個決定我已經記下」,user 之後沒有異議);「都維持」= 標準 / 寬鬆兩種密度的品牌圖與帳號頭像都維持 24;user 原句只講到 48px 標頭】。

- **世界級對照**(只比帳號頭像;2026-12-09 逐行讀原始碼核對,BL-361):三家的頭像尺寸都寫死在元件裡、不讀標頭高度。Atlassian 頂列預設 48、全高側欄加上加高開關時 56([top-nav.js](https://unpkg.com/@atlaskit/navigation-system@7.2.1/dist/es2019/ui/page-layout/top-nav/top-nav.js) 第 50–51 行),帳號鈕的頭像 `size: "small"`([profile.js](https://unpkg.com/@atlaskit/navigation-system@7.2.1/dist/es2019/ui/top-nav-items/profile.js) 第 14–18 行)= 24([constants.js](https://unpkg.com/@atlaskit/avatar@25.11.0/dist/es2019/constants.js) 第 1–3 行),兩種高度都是 24;Polaris 13.9.5 頂列 56([global.css#L41](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/AppProvider/global.css#L41)、[TopBar.module.css#L4](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/TopBar/TopBar.module.css#L4)),使用者選單頭像 `size="md"`([UserMenu.tsx#L80-L81](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/TopBar/components/UserMenu/UserMenu.tsx#L80-L81))= 28([Avatar.module.css#L5](https://github.com/Shopify/polaris-react-archive/blob/b0a13b7a5058817c3dcf7346020c9e4a44be8148/polaris-react/src/components/Avatar/Avatar.module.css#L5));Ant Design Pro-layout 7.22.6 標頭沒給高度時 56([style.ts#L17](https://github.com/ant-design/pro-components/blob/9b4b8f281e72d8209d7696923e30d4d4cde97ddc/packages/layout/src/components/GlobalHeader/style.ts#L17)),帳號頭像 `size={28}`([ActionsContent.tsx#L32](https://github.com/ant-design/pro-components/blob/9b4b8f281e72d8209d7696923e30d4d4cde97ddc/packages/layout/src/components/GlobalHeader/ActionsContent.tsx#L32))。本 DS 跟 Atlassian 一樣 24、兩種高度都不變;Polaris 與 Ant Design Pro 在 56 的標頭用 28 —— 對照只說明 24–28 都在世界級範圍內,選 24 依的是上一條 user 的判斷,不是「世界級都用 24」。原文「5 家世界級共識…皆固定 24px」與 Polaris 原始碼不符、其餘幾家沒有出處,已拿掉。

## 舊的 `withTabs` 布林

規則留在 `header-canonical.spec.md`「tabsSlot 連動」。

舊的 `withTabs` 布林 2026-11-16 移除(`packages/design-system/ds-canonical/references/props-naming.md`「相容政策」;登記在變更帳本 `packages/design-system/ds-changes.json`;移除理由原文 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。

## 底線由誰負責、由誰畫

規則留在 `header-canonical.spec.md`「Rule W1:Border ownership = semantic vs paint 拆分」。

**這不是 reject user 直覺**(「border 該由 header 自己畫」)— 而是把「誰負責這條線存在」和「誰實際 paint」拆開。User 直覺 = semantic ownership 正確;DS 實作 = 有 tabsSlot 時 delegate paint 給 TabsList,因為 tabs selected underline 是「從 1px gray border 長出 2px primary」設計 idiom(`tabs.spec.md`「Underline 與 TabsList border 的視覺關係」),paint owner 不在 tabs 會讓 underline 失去 base line。

## `tabsSlot` 內距注入哪一層的來歷

規則留在 `header-canonical.spec.md`「Rule W2」。

  - **選取契約 = `data-tabs-inset` attribute(v5,2026-11-29)**:Tabs 在「要吃容器內距」的那一層自標 `data-tabs-inset`(`tabs.tsx` `TABS_INSET_ATTR`)

wrapper 用 descendant selector,不依賴 DOM 深度(beta.86 overlay 包裹層教訓;v1–v5 歷史錨 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。`role=tablist` 元素仍自標 `data-slot="tabs-list"`(對齊 shadcn v4 tabs.tsx `data-slot` idiom,https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/tabs.tsx;閘與量測讀它),只是不再當注入對象

## `--tab-height-lg` 改成 alias 的經過

規則留在 `header-canonical.spec.md`「Rule W3」。

**Enforcement = CSS alias,一個住處**(2026-11-15 改;稽核 P04 / B6;【AI 推導 2026-11-15】依 `tokens/token-system.spec.md` 規則 2「同一個值只有一個住處」做的工程修正,user 沒有逐字決定過這一改,值逐格不變)

改標頭高,lg 分頁自動跟著,不再有「只改一邊」這回事(2026-05-17 起「兩份字面值 + hook assert」的舊做法與它為何不成立 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)

## 分頁預設 `sm` 的落地紀錄

規則留在 `header-canonical.spec.md`「Rule W6」。

**規則**:Tabs `cva defaultVariants.size = 'sm'` — **已 land**(`tabs.tsx#TabsList` param `size = 'sm'` + `tabs.tsx#tabsTriggerVariants` trigger cva `defaultVariants.size = 'sm'`,inline comment「2026-05-17 從 'md' 改 'sm'」)。

production consumer 主要在 stories;cva default 改 sm 已過 visual baseline diff merge。

## ChromeHeader 的參數為什麼這麼窄,以及拿掉的兩個參數

規則留在 `header-canonical.spec.md`「Layer 3 — Primitive consumption(元件現況)」。

**ChromeHeader API(per M31 codex 比稿 Step 5 — 比 v1 更窄,避免 M21 prop variant 風險)**:

// withTabs 已移除(2026-11-16):見上方「tabsSlot 連動」開頭

// lockDensity 已移除(2026-11-14,AI 建議;user 沒說過要拿掉):理由見下方「不開」段(標準密度頁面差 8px,FileViewer 圖二教訓)

**不開**:`density?: 'md'|'lg'` 自由 prop(M21 違反 — 任意 density 等於 cva-on-pattern,該由 density context 決定)。原本的 `lockDensity="lg"`(fullscreen viewer escape hatch)**已移除(2026-11-14,AI 建議;user 沒說過要拿掉)**——理由:只鎖標題列會跟內容左緣不對齊,要鎖密度就鎖整塊(`density.spec.md` Anti-patterns「把 density/layout-space lock 設在 header primitive」;做法見同檔「Canonical 情境 3 — 局部覆蓋」)。2026-06-15 FileViewer 改為全 surface 繼承 page density 後就沒有 consumer。ChromeHeader 一律跟所在那一塊的密度,標題列元件上不准直接寫 `data-density` / `data-ui-size` / `data-layout-space`(閘 `scripts/gates/browser/overlay-density-lock-invariant.mjs` L3)。`ChromeHeader` 的抽取依據是 Sidebar 與 FileViewer 曾重複擁有同一份 header contract；目前兩者皆直接消費此 primitive，實作位置見 `sidebar.tsx` / `file-viewer.tsx`，歷史 signature 留在 git history 而非 spec。

## `contentRowRef` 的命名與界線

規則留在 `header-canonical.spec.md`「Layer 3 — Primitive consumption(元件現況)」。

**`contentRowRef` —— 給消費端接收合的那一列**(2026-12-06 BL-253,0.1.0-beta.161;工程,下游回報「帶 tabsSlot 時第一列拿不到 ref」):三種模式都指向 children 的直接父層 —— 單列 = header 本身(與 `ref` 同一個元素)、`tabsSlot` = 第一列、`leadingRail` = rail 右邊那一格。標題列要收合按鈕時,預設把 `<Toolbar>`(`packages/design-system/src/patterns/action-bar/toolbar.tsx`,2026-12-19 BL-633:產品只給按鈕、分群與 priority,收合鈕、選單、分隔線、工具列鍵盤由它做)放進 children,它自己量自己的寬,不需要這個 ref;`Toolbar` 包不住、要自己接 hook 時,才把 `useOverflowCollapse` 的 `containerRef` 給它(`packages/design-system/src/patterns/action-bar/action-bar.spec.md` 七「量法」:hook 量容器寬與直接子項);`ref` 在 `tabsSlot` 模式是外層直向的 header,接上去量到的是兩列的外框。ChromeHeader 仍只負責 slot 排版、不自己收合(「只負責 slot 排版」同下方「Action loading / disabled 歸屬」那一句;「不自己收合」是 BL-253 協調者 2026-12-06 判定維持乙(開放第一列 ref)時新加的界線;行事曆工具列那種由元件自己收合的做法住在元件裡,`packages/design-system/src/components/Calendar/calendar-toolbar-context.ts`)。命名三重 test:(1) 列的名字照抄`header-canonical.spec.md`既有詞「header content row」(Rule W2 / W4),ref 參數 `<部位>Ref` 同 DataTable `apiRef`、FileUpload `openRef`;(2) 世界級把內部元素的 ref 開成 `<部位>Ref`:MUI InputBase `inputRef`「Pass a ref to the `input` element.」(<https://cdn.jsdelivr.net/npm/@mui/material@7.3.6/InputBase/InputBase.d.ts> L106–L109)、Mantine ScrollArea `viewportRef`「Assigns viewport element (scrollable container) ref」(<https://cdn.jsdelivr.net/npm/@mantine/core@7.17.8/lib/components/ScrollArea/ScrollArea.d.ts> L24–L25);(3) DS 別處沒有同名參數(`packages/design-system/src/components/FileItem/file-item.tsx` 的內部變數 `contentRow` 也指放內容的那一列、不公開,同字同義)。閘:`scripts/gates/browser/action-bar-toolbar-invariant.mjs`「標題列」段的 tabs 組(對照組:第一列拿不到這個 ref → 列溢出)。

## 標題列那幾支 hook 擋多兇的舊說法

規則留在 `header-canonical.spec.md`「Layer 4」。

(擋多兇只住 hook 檔頭,本處不重述;2026-12-12 前這裡寫「WARN,Phase 3 才升 P0」,hook 2026-06-06 已升,稽核 L-33)

- （以上皆 lib helper,經 `chrome_header_dispatcher.sh` 統一 dispatch;無 standalone `check_*.sh` 檔。各支擋多兇只住各自的 hook 檔頭與 `chrome_header_dispatcher.sh` 檔頭,本處不重述;2026-12-12 前本行寫「前 3 個…exit 2 傳播真 block」、手刻那一支「維持 warn」,與 hook 相反,稽核 L-33）
