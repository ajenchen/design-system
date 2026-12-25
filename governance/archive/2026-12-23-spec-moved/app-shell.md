# app-shell.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/AppShell/app-shell.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 容器參數與 2026-10 新增參數的由來、`coexistence` 的命名

規則留在 `app-shell.spec.md`「API skeleton」。

`mainMinWidth`、`contentType`、`widthRange`、`agent` slot、`requestAside`、`navigateFromAgent` 是 2026-10-14 為落地「版面規則」新增的 API(AI 建議的形狀,工程決定)。`portalContainer`(2026-10-15,工程決定;r1b 複驗 F10):AppShell 的正常用法是撐滿視窗,這時省略、Menu 浮層照 Sheet 預設傳送到 body;AppShell 放在比視窗小、帶 transform 的容器裡(story 的模擬瀏覽器畫布、嵌入式預覽)時傳那個容器,Menu 浮層與遮罩以它為準、不跑出容器 —— AI agent 浮層本來就以 AppShell 根節點定位(§9)。與 `DialogContent` / `SheetContent` 的 `portalContainer` 同名同義(`packages/design-system/src/components/Dialog/dialog.spec.md`)。`coexistence`(2026-11-29,工程決定;下游 workspace 回報):**並存的宿主**(並存 modal 的遮罩要蓋的範圍,下方「Dialog / Sheet / Popover 互動」並存 modal)與 **Menu 浮層容器**(`portalContainer`)分開指定 —— 預設兩者同一個;平台 App Bar 在 AppShell **左側**時 Menu 浮層要從 AppShell 的左緣開始(§9),`portalContainer` 只能傳 App Bar 右邊那一塊,宿主卻是含 App Bar 的整頁,就傳 `coexistence={{ maskContainer: 整頁的根 }}`(`null` = document.body),`useAppShell().coexistence.maskContainer` 回的就是它;不傳 = 0.1.0-beta.154 起的行為不變(宿主 = `portalContainer`,沒傳 = document.body)。命名三重 test(`packages/design-system/ds-canonical/references/naming-conventions.md`):(1) 對齊既有詞 —— 外層 `coexistence` = `useAppShell().coexistence` 與 `lib/overlay-coexistence.ts` 的詞,鍵 `maskContainer` = `DialogContent` / `FileViewer` / `useAppShell().coexistence` 的同名參數、同一個意思(並存遮罩要蓋的宿主),傳進來什麼、hook 就回什麼;(2) 世界級 —— DOM 節點參數叫 container:MUI Modal `container`「An HTML element or function that returns one. The `container` will have the portal children appended to it.」(<https://mui.com/material-ui/api/modal/>)、Radix `Dialog.Portal` `container`(型別 `HTMLElement`、預設 `document.body`,<https://www.radix-ui.com/primitives/docs/components/dialog>);AppShell 的區塊設定用物件傳:Mantine「The `AppShell` component accepts `header`, `footer`, `navbar`, and `aside` props to configure the corresponding sections.」「`navbar` and `aside` configuration objects type:」(<https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/apps/mantine.dev/src/pages/core/app-shell.mdx#L74>、[#L96](https://github.com/mantinedev/mantine/blob/82fb128c43f9927c1370a2732cd5aa9e6663ca11/apps/mantine.dev/src/pages/core/app-shell.mdx#L96));(3) 同字不同義 —— 攤平成 `maskContainer` 會被讀成 Menu 浮層(Sheet)遮罩的容器、`portalContainer` 已是 Menu 浮層的目的地,所以包在 `coexistence` 下、只收 `maskContainer` 一個鍵(定位框由 AppShell 自己算,不收)。

命名:攤平會與 AppShell 自己的 `portalContainer` prop(Menu 浮層的目的地)同字不同義,所以包在 `coexistence` 下(`lib/overlay-coexistence.ts`、`CoexistenceMask` 既有用詞;外部 DS 沒有這個概念)

## 右側面板標題下限的推導、右側操作為什麼不收合

規則留在 `app-shell.spec.md`「API skeleton」。

**標題下限(`titleMinWidth`,選填;2026-12-19,BL-710 第三輪)**:標題與右側操作的間距與「先讓標題縮到下限」照 `packages/design-system/src/patterns/action-bar/action-bar.spec.md`「搜尋框 / 標題」;下限照同段下限列「DS 元件裡的標題列把下限開成參數」開成參數(同 Calendar `titleMinWidth`)。**預設由面板最窄寬推導**【AI 推導】:`min(160, widthRange.min − 2 × loose(標頭左右內距)− loose(標題到操作)− 右側整組的寬(操作 + 分隔線 + ×,執行時量版面盒))`,算到負值時 CSS 夾成 0,所以不小於 0。右側整組 + 3 × loose ≤ widthRange.min 時,面板在 widthRange 裡任一寬,右側整組都不被擠出面板、× 右邊留標頭內距 loose;面板夠寬時仍是 160。超過這個前提時下限算到 0、標題整個看不到,超過多少就擠出多少:超出不到 loose 時擠進右內距,超出更多時 × 會被擠出面板、點不到;面板開寬時標題與 × 照常 —— 這是 `packages/design-system/src/patterns/action-bar/action-bar.spec.md`「空間連下限都放不下」那一列,交消費端(少放操作、把低頻的收進自己的「更多 ⋮」、或加大最窄寬;同 BL-235 的判定)。例(標準密度 md,loose 16):DS 預設 widthRange(最窄 240)+ 三顆 `size="sm"` 圖示操作(右側整組 153)→ 39;只有 ×(28)→ 160。寬鬆密度 lg(loose 24)同樣最窄 240:三顆(169)超過前提 → 0,× 擠進右內距 1px;兩顆(129)→ 39;只有 ×(32)→ 136。右側操作**不收合**:DS 的標頭容器不自己收合(`packages/design-system/src/patterns/header-canonical/header-canonical.spec.md`「ChromeHeader 仍只負責 slot 排版、不自己收合」;SheetHeader / DialogHeader 的 `actions` 是同一格,BL-427 能力等價),只有圖示的工具本來就不收(action-bar.spec.md 末端溢出「工具操作已是 icon-only，維持不變」;把收合外推到這類工具是新的設計主張,BL-235;0.1.0-beta.168 BL-633 做預設會收合的 `Toolbar` 時三個容器一起看過、維持不收 —— `Toolbar` 管的是操作列(搜尋框旁、ChromeHeader 標題列的 children,`packages/design-system/src/patterns/action-bar/action-bar.spec.md` 七「預設接口」),不是這一格:這一格 `shrink-0`,放進去也量不到變窄)—— 按鈕多到放不下時,產品把低頻的收進自己的「更多 ⋮」(上句舉例就有)。產品自訂 `titleMinWidth` 時自己保證「下限 + loose + 右側整組 + 2 × loose ≤ 面板最窄寬」(實作 `app-shell-aside-header.tsx` asideTitleFloor)。

## Aside 底部區與開關控制的理由

規則留在 `app-shell.spec.md`「API skeleton」。

同檔「兩欄 dialog 組合 canonical」第 3 條「欄底 footer(如 comment composer)釘在所屬欄內」與 Dialog 兩欄留言框(`DialogFooter` = SurfaceFooter)是同一件事。AppShellAside 只給結構(`shrink-0`、在捲動區之外),chrome 由放進來的 SurfaceFooter 帶,不另畫一份(M17)。捲動陰影全 DS 沒有先例,不做。與下方「**Footer**:不 expose slot」不衝突:那一條講整頁的 footer,這一區是右側面板自己的底部(M8 子規則:不跨類別外推)。

**Aside 開關控制(刻意單向;2026-07-17 原記 user 拍板,查無原話 —— 2026-12-22 改標 AI 推導,BL-269)**:`asideOpen` / `onAsideOpenChange` 提供完整 **controlled** 路徑;uncontrolled fallback 初值**刻意固定關閉**(`useState(false)`),**不提供 `defaultAsideOpen`**。理由:側邊詳情面板實務上幾乎一定由 app 的 route / 選取狀態驅動,初值固定關閉是合理預設,額外加 `defaultAsideOpen` 偏 YAGNI。對齊 Dim 26 dual-mode canonical 的「刻意單一模式 → 補 rationale」例外機制。未來真有 uncontrolled 初值需求再加(additive,不破壞)。

## 品牌補進 Menu 浮層頂排的推導

規則留在 `app-shell.spec.md`「WorkspaceBrand 放置 SSOT」。

**浮層精修(2026-06-18 立,2026-10-14 改條件)**:「只能出現一次」= **同一時間一次**。`primary-header` 的 Menu 浮層(Sheet,z-50)從視窗頂端起、**蓋住 globalHeader**(「版面規則」§9)→ 品牌看不到、浮層變孤兒 → 此時在浮層內補 `<SidebarHeader><WorkspaceBrand/>`(globalHeader 既被蓋住,仍「同一時間一次」,非重複),用**同一組 primitive**(style SSOT,與 primary-sidebar 外觀一致,非手刻對齊)。觸發條件 = **這一份 Menu 內容畫在浮層裡**(consumer 在 Sidebar 的 children 裡讀 `useSidebarSurface() === 'overlay'`,`packages/design-system/src/components/Sidebar/sidebar.spec.md`「同一份內容、畫兩份」):浮層開著時 children 畫兩份,被浮層蓋住的細列那一份**不補**(細列保留、版面不跳)。觸發條件的核准出處見「版面規則」§9 位置那一條(D:30 清單 #23)。Reference:`_demo-helpers.tsx` `AcmeSidebarHeader`。**禁止**:primary-header 同時 globalHeader + SidebarHeader 放 brand(那才是真重複)。

## 帳號入口的機械強制與版面選法的舊寫法

規則留在 `app-shell.spec.md`「帳號入口(Account entry)放置 SSOT」。

**Rule:帳號入口只能出現一次**(視覺 SSOT,同 WorkspaceBrand)。`primary-header` mode 同時放(globalHeader 右 + sidebar footer)= 視覺冗餘 + 入口混淆 → **禁止**;`primary-header` 的 sidebar **不放** user footer(與上方「globalHeader 存在 → sidebar 不重複 chrome 角色」同源邏輯)。

**機械強制(2026-07-30 codify per WM F9 layer 3「無機械攔」)**:consumer 層 `packages/design-system/ds-canonical/hooks/check_consumer_code_quality.sh`(GOV-CONSUMER-QUALITY-001,fork corpus 隨附)兩段互補 — (a) 既有 primary-header 段:檔內宣告 `layout="primary-header"` + `<SidebarFooter>` → BLOCK;(b) 帳號入口 duplicate 段:mode 字面不在檔內時,SidebarHeader block 帳號選單簽名(AccountMenu / DropdownMenuTrigger+Avatar+account 語彙)與 SidebarFooter user 區同檔並存 → BLOCK(escape `@account-entry-allow: <rationale>`)。story 層 early-warn = `story-baseline-registry.json#sidebar-handbuilt-account-trigger`。跨檔組合(layout 宣告與 sidebar 分檔)機械不可及 → 歸 `/product-ui-audit` judgment。

**浮層精修(帳號入口,同上條件)**:Menu 浮層若蓋住 globalHeader(桌面帳號入口也在 globalHeader 右)→ **帳號入口鏡像桌面位置搬進浮層頂排右**:`<SidebarHeader>` 內放 `<WorkspaceBrand/>`(左)+ `flex-1` + `<AccountMenu/>`(右)= 把整條 globalHeader 原封搬進浮層頂排(SidebarHeader 即 ChromeHeader 基底,與 GlobalHeader 同 primitive → 帳號 avatar 24px + 右緣距 `--layout-space-loose` 由 construction 保證,**非手刻對齊**);**不在浮層底放 `<SidebarFooter>`**(primary-header 帳號家在 header 區,footer 是 primary-sidebar 慣例)。對齊 Material modal navigation drawer「account switcher 放 drawer header 區,footer 區放 settings/support 次要項」(<https://m3.material.io/components/navigation-drawer>)。觸發條件同上(這一份畫在浮層裡,`useSidebarSurface() === 'overlay'`)。Reference:`_demo-helpers.tsx` `AcmeSidebarHeader`。

**真正的 distinguishing factor = Header scope(local toolbar vs global bar)**:

- **Local toolbar 派**(當前頁 anchor / breadcrumb / page-level actions / filter / 該頁 specific 操作)→ `primary-sidebar`
- **Global bar 派**(account avatar / workspace switcher / notifications / 跨頁 search / 跨頁導覽)→ `primary-header`

**常見誤解:「multi-workspace 就必須 primary-header 派」** — workspace 多寡跟 layout 派別無相關性:workspace 切換放 sidebar 頂或 globalHeader 左都有位置(見「WorkspaceBrand 放置 SSOT」)。選 mode = 表態「Header 是 local 還是 global」,**不是**「workspace 是 single 還是 multi」。

## 240 的住處與細列寬少算 4px 的推導

規則留在 `app-shell.spec.md`「6. Menu 細列(消費者選用)」。

- 產品沒設時的 DS 預設(沿用既有值,AI 建議):AI agent 360 / 400 / 640(`AGENT_PANEL_WIDTH_MIN / DEFAULT / MAX`)、Right panel 240 / 320 / 640(最小 = `app-shell.tsx` 的常數 `PANEL_WIDTH_MIN_DEFAULT`,與 Menu 同一個;初始 / 最大 = `app-shell.tsx` `ASIDE_WIDTH_DEFAULT / MAX`)、Menu 最小 240 / 初始 240(`PANEL_WIDTH_MIN_DEFAULT` / `--sidebar-width`,出處見 `packages/design-system/src/components/Sidebar/sidebar.spec.md`「尺寸規範」);Menu 最大 DS 沒有既有值 → 產品必給。最小寬不隨密度變、產品不讀不寫;2026-12-19 起多了第二個讀者 Columns(每塊下限,`packages/design-system/src/components/Columns/columns.spec.md`),兩者要一起變,值只住 `packages/design-system/src/lib/content-block-width.ts` 一處(BL-724)。`packages/design-system/src/tokens/token-system.spec.md` 第 0 題 (a) 成立,所以要一個全系統看得到的名字;兩個讀者都在 JS、沒有 CSS 讀者,名字就是 src/lib 這一個 TS 常數,不另開 CSS custom property(開了 = CSS 與 JS 兩個住所,先例 `packages/design-system/src/tokens/uiSize/uiSize.css` AgentPanel 面板寬段、`packages/design-system/src/components/Sidebar/sidebar.spec.md`「最小寬收回 AppShell 常數」)【AI 推導 2026-12-19】。
- 細列寬來自 token 公式 `--sidebar-width-icon`(標準密度 48 / 寬鬆密度 64;側欄 `size="lg"` 時各多 4 = 52 / 68,`packages/design-system/src/components/Sidebar/sidebar.spec.md`「尺寸規範」),不能拖、不是面板;程式量實際寬,不寫死 48。側欄的 size 是在 `SidebarProvider` 那一層算進細列寬的,所以 **`SidebarProvider` 要包在 `<AppShell>` 外面**(本元件每一則範例都是這樣包;`<Sidebar>` 與標頭的開關鈕都要讀它的 context,實務上也只能這樣包)—— 包在裡面的話 AppShell 量不到 size 那一份,`size="lg"` 時版面會少算 4px(AI 由程式推導,2026-11-13;同日實量:`size="lg"` 時 `SidebarProvider` 外面讀到的細列寬是 48 / 64、裡面是 52 / 68)。「AppShell 自己量到的細列寬 = 側欄收合後的實際寬」由 `scripts/gates/browser/sidebar-standalone-collapse-invariant.mjs` 的 R8c 在「狀態行為」那一則上量(兩種密度 × size md / lg)。有細列時暫藏與關閉長得一樣(都只剩細列),差別只在放得下時暫藏的會自己回來(U:26)、關閉的不會(U:11)。

## 兩個浮層的位置與「誰在上面」兩種說法的對帳

規則留在 `app-shell.spec.md`「9. 浮層(Menu 左側浮層、AI agent 右側浮層)」。

- 位置(規格沒寫,沿用 DS 既有):AI agent 浮層貼右、上下貼齊 AppShell 根節點(沿用 2026-10-14 前「上下右貼齊容器」,容器 = 根節點;`primary-header` 時也蓋住 globalHeader),入口鈕的家在根節點右下(AI 推導)。Menu 浮層從版面左緣開始、蓋住細列(DS 的細列就是收起來的 Menu,圖示中心不跳;浮層與被蓋住的細列畫的是同一份 Menu 內容,兩份共用選取與群組展開狀態 —— `packages/design-system/src/components/Sidebar/sidebar.spec.md`「同一份內容、畫兩份」,機械閘 `scripts/gates/browser/app-shell-layout-invariant.mjs` S20);垂直方向沿用 Sidebar 現行的 Sheet 抽屜 —— 從視窗頂端起,`primary-header` 時**蓋住 globalHeader**,品牌與帳號照上方兩條「浮層精修」鏡像進浮層頂排(user 以 D:10 核准的 D:30 舊設計清單 #23 / #111:觸發條件改成「Menu 是浮層」,規則內容不變)。開關(Pattern A 在 Main 頁首最左、Pattern B 在 globalHeader 最左)會被 Menu 浮層蓋住 —— 收回用 Esc、點浮層外或 ⌘B。
- **浮層可以同時存在多個**,沒有「同時只能一個」(user U:81 問句;AI 建議,D:27 核准;DS 本來就允許疊,`packages/design-system/src/components/Dialog/dialog.spec.md` 確認框可疊在 Dialog 上)。誰在上面照 `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」:AI agent 浮層第 6 列、Menu 浮層(Sheet)第 7 列;同一列時後掛上的在上。D:27 括號「後開的在上」是 AI 整理時對層級表的簡述(AI 原提案是「照 DS 現有層級」,D:30 清單保留項 K3 寫明 Menu 浮層 z-50 蓋在 AI agent 浮層上):AppShell 裡兩者並存時,AI agent 一定先開著(並排或浮層),Menu 浮層後叫出(AI agent 浮層讓底下不能點、只剩 ⌘B;Menu 浮層是 modal Sheet,開著時點不到 AI agent 入口鈕,AI agent 也沒有快捷鍵),所以後開的 Menu 浮層在上,兩種說法結果相同;若產品在 Menu 浮層開著時用程式打開 AI agent,照層級表 Menu 浮層仍在上(AI 推導)。

## 並存 modal 兩個範圍的推導與舊的 z-index 寫法

規則留在 `app-shell.spec.md`「Dialog / Sheet / Popover 互動」。

- **並存 modal**(有網址、與 AI agent 並存;`packages/design-system/src/components/Dialog/dialog.spec.md`「並存」;2026-11-28)—— 遮罩與本體**分開定位**,兩個範圍出處不同:(1) **遮罩範圍 = 整個宿主**(既有規格推得:`packages/design-system/src/components/Dialog/dialog.spec.md`「並存」段「由來」「它對宿主其餘部分仍然是 modal」、同段「遮罩」那條:`fixed inset-0` 的遮罩,在每個常駐節點的位置挖洞;…洞外點下去是「外部點擊」→ 關閉(modal 語意)。「宿主要被遮,只有保留節點挖洞」只在 `packages/design-system/src/components/Dialog/dialog.tsx` DialogContent 裡 `DialogPortal` 開頭的程式註解,不是規格原文;宿主 = 整頁,含 AppShell 外的平台 App Bar —— 下游擁有者原話「要蓋過 app bar」是消費者需求證據):遮罩蓋 `coexistence.maskContainer`(並存的宿主;App Bar 在 AppShell 左側時用上方 `coexistence` prop 指定)、只替常駐節點(AI agent 面板 / 浮層遮罩 / 入口鈕)挖洞,點遮罩(含 App Bar)= 外部點擊 → 關。遮罩分兩段畫(2026-11-29 起;`packages/design-system/src/components/Dialog/dialog.spec.md`「並存」`maskContainer`):定位框裡那段跟本體同一個疊放脈絡、在本體之下;定位框以外的宿主由宿主那一層的另一段蓋 —— 所以 Menu 浮層容器帶 transform(自成疊放脈絡)時本體仍在遮罩之上,AI agent 浮層、Menu 浮層、Toast、Tooltip 與本體的上下照舊【AI 推導,閘 AS 段「左側 App Bar」量】。(2) **置中範圍 = 並存定位框**【AI 推導:由 v14 條 B「寬螢幕讓具資格的內容與 agent 並列可操作」(`governance/planning/2026-09-06-agent-principles-v14.md`)與 AgentPanel 示範的「舞台 = 宿主區(容器 − 面板)」推出;上線前先給 user 看預覽】:本體傳到 `coexistence.portalContainer` = AppShell 根節點看得到的範圍扣掉**並排中**的 AI agent 欄寬(浮層 / 暫藏 / 關閉 = 全寬);定位框住在水平捲動容器外、釘在看得到的範圍(殼水平捲時不跑)、帶 transform(`fixed` 本體以它為準:在框裡置中、寬高上限以框計)、框本身不接指標;`z-40` = 層級表第 4 列並存 modal(框自成疊放脈絡,本體在並存遮罩 `z-30` 之上、AI agent 浮層的遮罩 `z-[42]` 與面板 `z-[45]` 之下,與傳送到 body 時的先後相同;BL-218,原話見「版面規則」§9「遮罩與關閉」那一條)。示範:展示「並存對話框」兩則;閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS 段
- Z-index:AppShell shell root **不設 z-index**(`app-shell.tsx` root `<div>` 走正常 flow / stacking context,z-* 只有 SkipToMain `focus:z-50` 與上一條的並存定位框 `z-40`);AppShell 自己的浮層(Menu 浮層、AI agent 浮層)上下照「版面規則」§9;其餘 overlay 走既有 **`z-50` Tailwind utility**(`sheet.tsx` SheetOverlay / SheetContent `z-50` SSOT canonical,**不發明 `--z-overlay` token** — repo 內無此 token,Sheet 直接 `z-50`)

## 原生元素插槽與面板標頭限制的措辭沿革

規則留在 `app-shell.spec.md`「Consumer 紀律」。

- ❌ 禁:`sidebar={<div>...</div>}`(應傳 `<Sidebar>` primitive,確保視覺 SSOT。raw-element slot 簽名(`sidebar={<div>}` / `header={<header>}` 等)由 `check_consumer_app_invariants.sh` Pattern 9 機械攔(P0,2026-06-12 加);TS 型別層仍收 ReactNode 不強制 — React 型別強制易被 wrapper 包一層繞過,世界級 shell 元件皆收 ReactNode;wrapper 包一層繞過的殘餘 case 靠 story 示範 + audit 把關。2026-06-10 措辭「必」→「應」對齊 code 真實;原記為 user 拍板 2a,原話已查不到 —— 來源不明)
- ❌ 禁:AppShellAside 標頭自己加第二行說明 / 小標、或把分頁 / 按鈕塞進 `title`(`title: string` 結構鎖;說明文字歸 aside body)。分頁走 `tabsSlot`、右側操作走 `actions`(2026-12-11 BL-427 起;原本「不准第二行 / actions」是 2026-06-12 AI 立的 fork-drift 防線,user 2026-12-11 定了容器能力等價,見上方「Aside 標頭」)
