# agent-panel.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/AgentPanel/agent-panel.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 三個動畫值收回元件、`--agent-panel-width` 退役的經過

規則留在 `agent-panel.spec.md`「動畫的值」。

**為什麼收回元件**:三顆原本叫 `--motion-easing-swell` / `--motion-easing-settle` / `--motion-duration-shimmer`、住共用的 `tokens/motion/motion.css`,但只有本家族在用 —— 前兩顆甚至沒有任何讀者(標誌的 SVG 動畫是 SMIL,讀不到 CSS 變數,實際生效的一直是 `SWELL` / `SETTLE` 字串),第三顆唯一讀者是微光那一行。照 `packages/design-system/src/tokens/token-system.spec.md` 第 0 題「只有一個元件在用、又不切換的值不開全系統的名字」收回,值都不變(稽核 P07 / P10)。微光週期 2s 靠名字開頭 `--motion-duration-` 算動畫時長那一組的組員,是「一組」寬讀法的漏洞;規格改採窄讀法(同一用途的級距才算組員)。【AI 推導 2026-11-15:窄讀法是 AI 的選擇,user 沒有回覆稽核 P10 那一題】

`--agent-panel-width`(2026-09-02 立)**2026-10-15 退役**:執行期從來沒有任何讀取者(元件一直用 JS 常數 400),同一個值兩個住所(M17;r1b 複驗 F8)——
與 2026-09-21 退役 `-min` / `-max` 同一個理由;寬度一律經 `widthRange` / `width` / `defaultWidth` 設定。

## 「代理面板以外的訊息預覽」那一列的由來(第六輪決策卡 E4)

規則留在 `agent-panel.spec.md`「何時不用」。

最後一列(2026-11-26 立)的由來:第六輪決策卡 E4 問 DS 要不要提供代理面板以外用的公開訊息氣泡(題目與甲 / 乙 / 丙三個選項由 AI 撰寫,AI 推薦丙:不提供、在本表補一列),user 沒有選選項,回覆(逐字)「這些東西是消費者自己要定義的東西吧？」。這是問句,把它讀成丙是【AI 推導 2026-11-26】,user 有不同意見就改這一列;「簡訊預覽要呈現的是收件人手機上的樣子」同樣是 AI 依一般用途推導,沒讀產品程式。

## 面板形態、遮罩與 `onClose` 的裁示演變

規則留在 `agent-panel.spec.md`「1. AgentPanel(容器)」。

- 寬 = 這種內容類型的寬度設定(預設初始 400,`AGENT_PANEL_WIDTH_DEFAULT`)、全高;面=`bg-surface`;左緣分隔線**只有一個 owner**:可拖時由
  ResizeHandle 的 1px line 擁有(idle divider / hover border-hover / 拖曳中 primary;DataTable 欄間同款),
  `resizable=false` 才由容器畫 `border-l border-divider`(app-shell aside 前例)。兩者並存 = 2px 粗線
  (2026-09-02 user 抓到「ai agent的為何特別粗」;第二輪雙層 -3px 偏移已由單一元件收斂)。

2026-10-14 前的「容器 ≥ 960 才並排、上限 `min(640, ⌊容器 × 3/8⌋)`、面板 ≤ 舞台 3/5、≤ 視窗 50%」整套被 user 2026-10-14 規格取代(`packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§12);當時的原話留在 v14 來源總帳:2026-09-07「50% 基準由視窗改舞台」、2026-09-09「我覺得 960px 作為 agent 蓋板的斷點應該可以」。匯出常數 `AGENT_PANEL_SIDE_BY_SIDE_MIN_CONTAINER` 隨之退場。

浮層時抑制的是**宿主**(共用 `lib/overlay-coexistence.ts` 的 `inertOutside`:保留節點以外設 `inert`、頁面上不屬於任何控件的播報區 `[aria-live]`(Toast 區、DS 播報)照常保留,body portal 的浮層也被抑制;2026-10-07 前用 `aria-hidden` 套件的 `suppressOthers`,與 Radix 共用一份計數而在兩個對話框同時關閉時留下 `inert`,見該檔說明);宿主之外仍要可用的節點
(瀏覽器 chrome:網址列、上一頁 / 下一頁、重新整理)由消費端以 `persistentElements` 傳入,與 Dialog 同一份契約
(2026-09-09 user 抓到範例變成滿版時上方模擬的網址列完全點不了 —— 模擬瀏覽器的工具列不是宿主)。並排態不抑制任何東西。

「留一道邊 + 遮罩」是 2026-09-16 user 裁示(逐字見 v14「來源總帳(2026-09-16)」):「讓 agent panel 最左邊與視窗左邊維持一定的邊距(該邊距應該同滿版
modal 距離視窗的最小邊距,應該是 48px?),且此時該 agent panel 底下會有滿版的遮罩,若點擊到該遮罩不會有任何反應故點擊遮罩不會關閉 agent panel,
其單純只是用來讓使用者知道 agent panel 底下還有東西」。三個值全部借既有 SSOT、不新造:
- **另一側留白** = Dialog 的 `--layout-space-viewport-inset`(`packages/design-system/src/components/Dialog/dialog.spec.md`「Viewport Inset」是 owner);2026-10-14 起語意是「浮層另一側至少留 48px」(user U:55),寬度不再是「版面寬 − 48」撐滿,而是照紀錄(「版面規則」§9);
- **遮罩點擊行為改動(2026-09-17 user 裁示)**:原裁示(2026-09-16,逐字保留在上方)是「若點擊到該遮罩不會有任何反應故點擊遮罩
  不會關閉 agent panel」;2026-09-17 user 改裁示為**點擊遮罩關閉面板**(原話逐字見 `governance/planning/2026-09-06-agent-principles-v14.md`「來源總帳(2026-09-17)」)。**後者取代前者**,舊句不刪(M36:兩條裁示都是 user 的,
  保留才看得出演變)。改動理由與 DS 既有語言一致 —— `packages/design-system/src/components/Dialog/dialog.spec.md`「A11y 預設」的 Overlay click 那一條、
  「洞外點下去是外部點擊 → 關閉(modal 語意)」,先前的「點了不關」反而是那條線上的例外。
  **並存 modal 時只關面板、modal 留著**(2026-09-17 user 在 a / b 兩案中選 a):遮罩在面板的保留集合裡,並存 modal 的
  外部點擊守衛看到目標**按下當時**落在保留區子樹內就不關(遮罩與入口鈕點了就卸載,觸控在 click 時才判 —— 守衛用按下當時的傳遞路徑,`packages/design-system/src/components/Dialog/dialog.spec.md`「框外事件的守衛」),所以並存邏輯一行未動;面板收掉後 modal 自然完整露出。**遮罩分兩段時(宿主那段 portal 出去蓋 App Bar)同一條**:保留遮罩就連宿主那段一起保留,滑鼠與觸控點 App Bar 上的遮罩都只關面板(`lib/overlay-coexistence.ts` `withMaskHostSegments` / `logicalPath`;閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS9)。**在 AppShell 裡**:AppShell 把整個 `agent` 槽位(AgentPanelDock:面板、遮罩、入口鈕)包成並存 modal 的常駐節點,與並存定位框一起由 `useAppShell().coexistence` 交出(`packages/design-system/src/components/AppShell/app-shell.spec.md`「Dialog / Sheet / Popover 互動」)。
  **API**:`AgentPanel` 新增 `onClose`(命名依據 `ds-canonical/references/props-naming.md`「關閉 overlay session」,
  與 Dialog / Sheet / Popover 同名同義);面板不自己關 `open`,只發通知(同 `onModeChange` 的分工)。
  `onClose` **必填**(2026-09-18 修正):第一版寫成可選、理由是「向後相容」,結果沒傳的那些照舊點了不關,
  而全庫最像產品的那則範例(URL 註冊表示意)剛好沒傳 —— user 在預覽站上點遮罩「根本沒有任何反應」。
  面板自己關不了(`open` 住在 `AgentPanelDock`)= 沒有內建 fallback,依 §2「固定 anatomy 恆渲染」與
  M23(f)「無內建行為的 callback 一律必填 prop(型別層擋)」必為必填。鍵盤路徑:浮層時 Esc 也關閉面板(2026-10-14,見「Esc 與關閉語意」)。
- **遮罩** = `lib/overlay-coexistence.ts` 的 `CoexistenceMask`,與並存 Dialog 同一支元件、同一顆 `--overlay`、同樣替 `persistentElements` 挖洞;
  **層級自成一列 `z-[42]`**:在並存 modal(`z-40`)之上、面板(`z-[45]`)之下,**蓋住面板以外的一切 —— 含並存 modal 與 AppShell 外的 App Bar**
  (整張表 → `packages/design-system/src/tokens/elevation/elevation.spec.md`「疊放順序」第 5 列)。出處:user 2026-09-16「且此時該 agent panel 底下會有滿版的遮罩」(上方);
  2026-12-03 user 對「AI agent 變成浮層時,它的遮罩要不要連並存 modal 也一起蓋住?」(建議案 = 蓋住,點遮罩仍只關面板、modal 留著,並排不變)
  答「照你建議，目前應該只有螢幕太小的情況會收到影響，對嗎？」(BL-218;只在 AI agent 放不下、變浮層而且開著並存 modal 時畫面不同)。
  它是面板根節點的**兄弟**(面板 `z-[45]` 自成疊放脈絡,遮罩放進去就只在面板裡比),
  **接住**留白處的指標:**點它會關閉面板**(2026-09-17 裁示,見上方「形態」表),但不會穿到底下去關掉並存的 modal 或碰到宿主
  (2026-09-16 user 第二次回報:第一版遮罩 `pointer-events:none`,點擊穿過去打到 modal 的外部點擊偵測、把 modal 關掉;修法 = 遮罩在面板的保留集合裡、
  modal 的外部點擊守衛把常駐殼子樹裡的目標視為不關,Dialog 遮罩算洞時「遮罩不是洞」);面板的關閉有四條路(× / 入口鈕 / 浮層時點遮罩 / 浮層時 Esc,見「Esc 與關閉語意」);

「像 Sheet」只到外觀:面板**不是** Sheet、也不用 `SheetOverlay`(Sheet 遮罩是 `z-50`,跟一般 modal 同層 —— 層級表第 7 列,AI agent 浮層與它的遮罩在第 5、6 列,疊在它上面的一般確認框要照樣能操作;且面板永不進 Radix 的 DismissableLayer 疊,見負向鐵律)。
世界級對照:各家**預設**都是點遮罩即關 —— Material Components Web dialog 的 `scrimClickAction` 預設 `close`
(<https://github.com/material-components/material-components-web/blob/master/packages/mdc-dialog/README.md>)、
Ant Design Drawer 的 `maskClosable` 預設 `true`(<https://github.com/ant-design/ant-design/blob/master/components/drawer/index.en-US.md>)、
Radix Dialog 外點即關(要不關才寫 `onPointerDownOutside` + `preventDefault`,
<https://github.com/radix-ui/website/blob/main/data/primitives/docs/components/dialog.mdx>)。
**2026-09-17 之後本元件與各家預設一致**;2026-09-16 到 09-17 之間的「點了不關」才是那條線上的例外(三家都提供關掉此行為的開關,所以那一版也不是憑空發明)。

## 浮層時從代理導向 Main 的依據與對照全文

規則留在 `agent-panel.spec.md`「1. AgentPanel(容器)」。

**浮層時從代理導向 Main → 代理收成入口鈕(2026-09-09 user 推翻 AI 推導;2026-10-14 保留)**:浮層時「內容與 agent 同時運作」
(v14 原文)不可能成立;user 原話「開啟agent點內部連結當然要有優先呈現該連結內容啊，怎麼可能讓agent還霸道佔位？」。
所以代理內任何導向 Main 的動作 —— 內部連結、有網址的 modal、沒有網址的確認框按「確認前往」—— 都讓代理收成入口鈕、
Main 顯示目標;對話、草稿、閱讀位置全部保留(下方「關閉不等於卸載」);並排態不變,代理維持開啟。
點入口鈕重開 → 浮層再蓋回 Main,Main 上並存中的 modal 在它後方暫不可操作、按 × 又顯露。
2026-10-14 user 規格 U:12 寫「唯一會連帶關閉其他面板的情況」是要求 Right panel;這條收的是代理自己、不是「其他面板」—— AI 建議保留,
user 以「其他app shell 我沒意見的部分…就照你建議做」核准(D:23;`packages/design-system/src/components/AppShell/app-shell.spec.md`「版面規則」§4)。

目標是 modal 時由 Dialog 開啟時自己聚焦。瀏覽器 chrome 的上一頁 / 下一頁不是「代理內的動作」,不收合
(2026-10-14 依據改寫、結論不變:HTML Standard 的 close request 例子是「桌機的 Esc」與「Android 等行動平台的返回鍵」,
<https://html.spec.whatwg.org/multipage/interaction.html#close-requests>;桌機上一頁不在其中、只做歷史導航。
浮層時的 Esc 關閉走 keydown(`useEscapeRegion`),不用 CloseWatcher —— 用了會讓 Android 返回鍵也一起收掉代理。原依據「Esc 永遠不關面板」已隨 2026-10-14 失效;
2026-09-29 待辦總帳 OD3,完整對照在 `governance/planning/2026-09-06-agent-principles-v14.md` 來源總帳)。

對照(同一條「模態抽屜選定目的地即讓位、常駐抽屜維持」):
[Material navigation drawer:modal 供手機、選定項目即 `drawerLayout.close()`;standard 供平板 / 桌機、可與內容同時互動](https://github.com/material-components/material-components-android/blob/master/docs/components/NavigationDrawer.md)、
[Material side sheet:standard 與主區域共存並可同時互動;modal 阻擋其餘畫面](https://github.com/material-components/material-components-android/blob/master/docs/components/SideSheet.md)、
[Angular Material sidenav:`over` 浮在內容上並加背幕 / `side` 與內容並排並縮內容寬](https://github.com/angular/components/blob/main/src/material/sidenav/sidenav.md)、
[Android supporting pane:compact 寬度把輔助內容放主內容下方或 bottom sheet,medium / expanded 才並排](https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts)。

**量的是 AppShell 的版面寬,不是視窗**(「版面規則」§1:ResizeObserver 量 AppShell 根節點看得到的寬,不量 window、不含水平捲出去的部分 ——
側欄收合、分頁切換都不會發 window resize)。排法的判定表 = `scripts/tests/test-app-shell-layout-model.mjs`;
瀏覽器閘 `scripts/gates/browser/app-shell-layout-invariant.mjs` 驗真頁面逐步等於模型,並守遮罩、層級(40 < 45 < 50)、把手外側命中與浮層時宿主不可操作。

**Toast 不為面板讓位**:並排或浮層,Toast 都以整個視窗為準、落在套件預設角落,可能疊在面板上 —— 刻意如此,不是 bug
(user 2026-10-13 22:14 選甲:「確保符合世界級的設計和我們一致的設計語言就甲」;題目、規則與理由只住 `packages/design-system/src/components/Toast/toast.spec.md`「落點」)。面板不向 Toast 登記或提供任何幾何。

## 標題 16 與 14 的取捨、標題觸發的三輪覆核

規則留在 `agent-panel.spec.md`「2. AgentPanelHeader(標題列)」。

**標題群 ↔ 動作群間距 = `--layout-space-loose`**(2026-09-02 user 拍板「我覺得聊天標題的右邊chevron 至少與其右方按鈕距離loose space token」):
ChromeHeader 根層預設 `gap-2` 在長標題截斷時會讓 chevron 貼到 28px 圖示鈕(8px)、被讀成同一群;本面板以
className 覆寫根層 gap 為 loose,其餘 ChromeHeader 消費者(Sidebar / AppShell / FileViewer;Dialog 的標頭是 SurfaceHeader,不在這一家)不受影響。
**不取 14**(2026-09-02 user 問「我覺得 ai agent 的 overlay header 的字體大小可以客製化選用14px那個，你看到底要用哪一個比較好」→ 判定維持 16):14 是 non-modal 浮層(Popover / Coachmark /
Tooltip)的專屬檔(`popover.spec.md` Modal / Non-modal 字級表),AgentPanel 是與 AppShell aside 同級的常駐面板,
改 14 = 與相鄰 aside 標題不同級,且標誌 24 / 箭頭 20 是照 16 字配的 tier(縮字後箭頭偏大);垂直置中不受影響。

- **標題+chevron 是同一顆觸發**(原生 button,幾何逐字沿用品牌區前例:`gap-2`、標題
  `text-body-lg font-medium` 單行截斷(消費 `<TruncatedText>`:截斷時才顯 tooltip 補全,
  owner `tooltip.spec.md`「何時用」截斷文字那一條 / 引擎 `truncated-text.spec.md`;禁手刻 truncate span)、零 padding、無懸停底;focus-visible ring 同 AgentThinking
  標題列):點標題或 chevron 都開歷史浮層;chevron 只是指示,**與 Select 觸發器 chevron 逐字同款**:
  色 `text-fg-muted`(neutral-7,`packages/design-system/src/components/Field/field-controls.spec.md` icon 純指示方向)、線粗同全域 1.75、
  尺寸走「字級↔icon tier」= 標題 text-body-lg 對應 `ICON_SIZE.lg` 20(select.tsx lg 同款)、
  開啟時 `rotate-180`(select.tsx / AgentThinking 同款;旋轉跟歷史浮層同一份時長與曲線 = `overlayIndicatorMotion`,見`agent-panel.spec.md`「動畫總表」);第二輪覆核:禁用 Button 殼——會多出
  左 9 / 右 5 內距與 28 高懸停底,破壞品牌區間距;第三輪:16 改 20 是 tier 對齊,非新值。

- **固定 anatomy 恆渲染**:標題觸發、新對話 +、關閉 × 不因缺 callback 而消失——
  `onNewConversation`/`onClose` 為必填 prop;歷史相關 callback 可省略但列仍顯示
  (2026-09-02 根因:以 callback 有無決定渲染 → 各 story 面板長相不一)。

## 訊息區上內距改成 `tight` 又改回 `loose` 的經過

規則留在 `agent-panel.spec.md`「3. AgentConversation(訊息卷軸區)」。

- ScrollArea(跨 OS 一致捲軸;Dialog body 同法)包 `flex-1`;內距 16(--layout-space-loose;標準密度 16 / 寬鬆密度 24),上與左右同值、下見下一條 —— 第一則是我方氣泡時,它有底色、外框完整 → 照規則 2 表 bounded 那一列,標頭 → 它 = `loose`、上與左右對稱(這一段只管頂部;底部見下一條,恆 48、不看最後一則是誰 —— 不套規則 4 表 bounded → `loose` 那一列【AI 推導 2026-11-14】)(`packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md`「元件角色」那段與規則 2 表;依據 user 2026-11-14 在 A5 成品頁的留言 ①,逐字住那一段);代理先開口(第一則是沒有底色的代理文字)時也是同一個值 —— 對話區只有一個上內距值,不知道第一則是誰;`agent-panel.spec.md`不另訂,照該檔規則 2「適用範圍與量法三點」(1)「容器只有一個上內距、標頭底下第一個東西隨內容換的」那一句(那一句是【AI 推導 2026-11-14】;`scripts/gates/browser/header-first-gap-invariant.mjs` 那一格登記成例外 `loose`)。【更正 2026-11-14】2026-11-13(A5)把上內距改成 `tight`(12 / 16);留言 ① 說原本比較美觀(陳述)、並問這個理由是否成立(問句),AI 評估同意,已改回 2026-09-02 隨`agent-panel.spec.md`入庫的 16 / 24;**輪距 40**(我方↔代理)=

## 代理回覆的內文 —— 三家逐行對照與判讀

規則留在 `agent-panel.spec.md`「4. AgentMessage(訊息)」。

- **代理回覆的內文 —— 世界級對照**(2026-11-26 讀原檔逐行對照;數字換成 px,字級寫在第一欄):

  | | 段距 | 清單縮排 | 項目之間 | 首尾 | 項目符號 | 引用 |
  |---|---|---|---|---|---|---|
  | GitHub(Primer `.markdown-body`,字 16)| 16(`margin-bottom: var(--base-size-16)`,[markdown-body.scss#L66-L76](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/markdown-body.scss#L66-L76))| 2em([lists.scss#L6-L9](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/lists.scss#L6-L9))| 0.25em = 4([lists.scss#L78-L81](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/lists.scss#L78-L81))| 第一個上 0、最後一個下 0([markdown-body.scss#L28-L34](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/markdown-body.scss#L28-L34))| 瀏覽器預設(圓點 / 數字)| 左線 0.25em、左右內距 1em、次要字色、不斜體([markdown-body.scss#L87-L92](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/markdown-body.scss#L87-L92))|
  | Tailwind Typography `prose-sm`(字 14)| 16([styles.js#L35-L38](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L35-L38))| 22([styles.js#L117-L126](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L117-L126))| 上下各 4,相鄰重疊成 4([styles.js#L127-L130](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L127-L130))| 第一個上 0、最後一個下 0([styles.js#L226-L231](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L226-L231))| `ol` 數字、`ul` 圓點([styles.js#L1437-L1439](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L1437-L1439)、[#L1467-L1469](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L1467-L1469))| 左線 0.25rem、斜體、字重 500、字色用它自己的引用色 `--tw-prose-quotes`([styles.js#L1485-L1490](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L1485-L1490))|
  | Vercel AI Elements `MessageResponse`(Streamdown,字 14)| 16(`space-y-4`,[index.tsx#L1313-L1315](https://github.com/vercel/streamdown/blob/0433b9c40cee034620fcdfacd3b8ebafcb07c0da/packages/streamdown/index.tsx#L1313-L1315))| 標記放在行內(`list-inside`)、巢狀 `ps-6`([components.tsx#L268-L269](https://github.com/vercel/streamdown/blob/0433b9c40cee034620fcdfacd3b8ebafcb07c0da/packages/streamdown/lib/components.tsx#L268-L269))| 上下各 4 = 8(`py-1`,[components.tsx#L250](https://github.com/vercel/streamdown/blob/0433b9c40cee034620fcdfacd3b8ebafcb07c0da/packages/streamdown/lib/components.tsx#L250))| `[&>*:first-child]:mt-0 [&>*:last-child]:mb-0`([message.tsx#L326-L333](https://github.com/vercel/ai-elements/blob/ca8be600bfd01b3131f9bf6134b51602a71f4374/packages/elements/src/message.tsx#L326-L333))| 圓點 / 數字([components.tsx#L214-L215](https://github.com/vercel/streamdown/blob/0433b9c40cee034620fcdfacd3b8ebafcb07c0da/packages/streamdown/lib/components.tsx#L214-L215))| 左線 4px、`ps-4`、次要字色、斜體([components.tsx#L647-L652](https://github.com/vercel/streamdown/blob/0433b9c40cee034620fcdfacd3b8ebafcb07c0da/packages/streamdown/lib/components.tsx#L647-L652))|

  判讀【AI 推導 2026-11-26】:段距三家都是 16 左右(約 1em),標準密度 12 / 寬鬆密度 16 落在同一帶;原本範例寫死的 8(豁免標記註明「規格沒寫這個值」)只有三家的一半,不採。首尾不留外距三家一致;項目之間 4 與其中兩家相同;`ul` 圓點、`ol` 數字三家一致。清單縮排 20 照 DS 既有值,介於三家之間(行內 0 ~ 2em)、與 22 相近。引用三家都是「左線 + 縮排」,只差線粗與字色(兩家用次要字色、一家用自己的引用色);線粗與字色照 DS 同家族的思考塊(`packages/design-system/ds-canonical/rules/meta-patterns.md` M23:DS 已有的優先於外部)。斜體不採:兩家用、一家不用,而中文字型沒有真正的斜體,瀏覽器只會把字形歪斜。

## 思考塊箭頭改成 accordion 慣例的原話與核准查證(BL-269)

規則留在 `agent-panel.spec.md`「5. AgentThinking(思考塊)」。

- Chevron=accordion 慣例(Suffix 位、rotate-180、減少動態下不轉);旋轉跟下方思考內容同一份時長與曲線 —— `disclosureIndicatorMotion`(owner = `tokens/motion/motion.spec.md「展開箭頭跟它打開的東西同步」`);色=`text-fg-muted`
  恆定(同 Select/Combobox 觸發器 chevron:select.tsx `text-fg-muted`),**不吃微光、不隨懸停變色**
  (Accordion 亦僅 chevron 靜色;改成 accordion 慣例是 user 2026-09-02 原話(逐字)「我覺得“思考 chevron“還是改為accordion的慣例確保一致好了」,對話紀錄 b1e3fe19 第 50965 行;顏色與不吃微光那半,最接近的一句是 user 同日問句「若你這樣說,那是否shimmer 動畫要延伸到 chevron?仔細研究查查,若不應該延伸,其預設顏色也應該跟 select 內最右邊的那個chevron是相同color?」(第 55337 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269)。

## 訊息工具列瞬間出現、個別停用的由來

規則留在 `agent-panel.spec.md`「6. AgentToolbar(訊息工具列)」。

- 高 24;代理**最後一則**常駐(由 AgentConversation 判定,在流內佔位);其他訊息懸停 / 鍵盤聚焦(`has-[:focus-visible]`,滑鼠點過不常駐)時**瞬間出現**(滑過造成的變化一律不做過渡,`tokens/motion/motion.spec.md`;hover 底色瞬間 = user 2026-09-10「第三題改成全部瞬間」,延伸到所有滑過造成的變化 = 2026-09-26 待辦總帳 L9 那一題 user 答「確定這樣才是一致設計語言就做」),
  絕對定位於輪距內、不推擠版面。

- **個別停用(2026-12-04,BL-185;下游回報「讚 / 倒讚 … 不能單獨停用或加提示」)**:`actionStates={{ like: { disabled, disabledReason } }}`(鍵 `copy` / `like` / `dislike`,欄位照 Button)。給原因 = Tab 停得到、按了不做事、Tooltip 名稱一行 + 原因一行、讀屏念原因;沒原因照舊原生停用。鈕照舊恆渲染(固定 anatomy)。規則 `packages/design-system/ds-canonical/references/keyboard-model-canonical.md`「單獨的按鈕與 assist chip」。附件 chip 同一套:`AgentAttachment.disabled` / `disabledReason`(例:檔案已被刪除)。

## 輸入盒附件分工的核准查證、組字判準與焦點修正前後

規則留在 `agent-panel.spec.md`「7. AgentPromptInput(複合輸入盒)」。

- 附件列=**Tag md 恆帶 ×**(`onRemoveAttachment` 必填;相互間距 4、距內緣 4);單列不換行,
  超寬=`packages/design-system/src/components/OverflowIndicator/overflow-tag-list.tsx` `OverflowTagList`(+N,浮層列出被藏 Tag)—— 與 Combobox 多選的 Tag 列同一份量測
  (規則 `packages/design-system/src/components/Combobox/combobox.spec.md`「單行溢出」:「+N」寬量真的、全部放得下就不留「+N」的位)。
  分工:輸入中 Tag(可 dismiss)、送出後 Chip assist 視覺(2026-09-01 原記拍板之本家族分工;最接近的是 user 問句「Bubble 內的附件是chip component你應該有認出來吧？」(2026-09-01,對話紀錄 b1e3fe19 第 49667 行)與「prompt input的附件tag都應該要有x吧?」(2026-09-02,第 55233 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269;送出後用 Chip 這一半有 user 2026-09-02 原話「我就是要用chip在此」,登記簿 UD-I08)。
- 鍵盤:`Enter` 送出、`Shift+Enter` 換行;**輸入法組字中的 `Enter` 是選字,不送出**(判準全 DS 一支 `packages/design-system/src/lib/ime-composition.ts` `isImeComposing`;2026-09-30 前只看 `isComposing`,Safari 用注音按 Enter 選字的那一顆 `isComposing` 已是 false、只剩 `keyCode` 229,訊息會被直接送出)。

實心正方=**12/24 grid 自繪**(8px @ icon 16;= Material Symbols `stop` 480/960 比例,
https://fonts.google.com/icons?icon.query=stop;lucide Square 填滿為 20/24 = 13.3px,較
ArrowUp/Plus 線稿(14/24)視覺偏重,2026-09-02 user 抓「太巨大」後改自繪)。

- **焦點**(2026-10-01,待辦總帳 OE30):textarea 握著焦點時用滑鼠按附件 ×、+、送出、停止、「+N」卡裡的 × —— 焦點與正在打的字都留在輸入盒,click 照常
  (同一個複合輸入控件的零件;判準全 DS 一支 `packages/design-system/src/lib/pointer-press.ts` `keepFocusOnPointerPress`,外框與 +N 卡各掛一次,同 Combobox 觸發欄位;
  修前 Chrome 在 mousedown 把焦點交給那顆 ×、移除後掉到 body,接著打的字不見)。鍵盤移除(焦點在 × 上按 Enter / 空白)照 `packages/design-system/src/components/Combobox/combobox.spec.md`
  「Tag 操作 › 個別移除」的接力:下一顆 × → 前一顆 → textarea;+N 卡裡的 × → 直接回 textarea(`packages/design-system/src/lib/collection-removal-focus.ts`,三份收成一支)。

## 歷史浮層的寬度、錨點量測與鍵盤細節原文

規則留在 `agent-panel.spec.md`「附:歷史浮層」。

- **寬度 = Popover canonical `w-72`(288)**,不另訂(2026-09-02 user 問「此外 session list 的寬度要訂多少比較合理？」:沿用 DS 既有 rich-popover 寬度;
  面板最窄 360 時自標題左緣起仍有 312 可容)。
- **與觸發點距 = `OVERLAY_SIDE_OFFSET` 8**(`tokens/elevation/overlay-geometry.ts`;實測 popper wrapper
  translateY = 觸發鈕底 + 8;量測時分頁必在前景,背景分頁會凍在 slide-in 起點量到 0.5)。

- 可搜尋單選選單:SelectMenu 同源 primitives 之 DS 內部組合(Popover+Command+MenuItem;
  SelectMenu 資料驅動 API 放不下列級行內動作與進度圖示替換,故同源組裝——metrics 全同:
  容器 p-0/rounded-lg/elevation-200/minWidth 240、搜尋列 40、列 32/px-12/gap-8、組標 py-2)。
- 錨=標題觸發下緣+8(OVERLAY_SIDE_OFFSET);列=CommandItem `p-0 rounded-none` 包 MenuItem
  (select-menu.tsx 同源:選中列 `bg-neutral-selected`;標題單行截斷 `labelMaxLines={1}`,SelectMenu 列同款;
  後綴=MenuItem endContent slot 內 ItemSuffix hoverReveal + ItemInlineAction 16/18、gap 8、距列右緣 12,
  逐項對齊 inline-action.spec.md);組標=CommandGroup `heading`(MenuItem header,
  今天/昨天/更早)+ CommandSeparator;無結果=`CommandEmpty` 的一列訊息(`packages/design-system/src/components/Empty/empty.spec.md`「何時不用」);搜尋列 `h-8 py-0`(列高 40 守 SelectMenu)。
- 懸停/聚焦浮出「改名/刪除」(ItemSuffix `hoverReveal` + ItemInlineAction 16/18,**瞬間出現、不淡入** —— 2026-09-26 待辦總帳 L9「全部瞬間」延伸到滑過才出現的按鈕,規則住 ItemSuffix);**鍵盤(2026-09-25 待辦總帳 B9 路線乙,user 逐字「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」;規則住 `ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」)**:改名/刪除**不在 Tab 路上**;搜尋框 ↑↓ 移反白,插入點在字尾時 `→` 進反白列的「改名」、再 `→`「刪除」(停住),`←` 退一顆、第一顆 `←` 回搜尋框;鈕上 ↑↓ / Home / End = 回搜尋框並移反白;鈕上 Tab / Shift+Tab 一下離開這一串(浮層照舊在面板裡繞圈);鍵盤反白的那一列浮出改名/刪除,焦點進到鈕上時反白列的框讓給那顆鈕(一個項目一個指示器)——「插入點在字尾」條件(搜尋框的 `→` 仍要能移插入點)與「鍵盤反白列浮出」是 AI 推導;Esc 不規定(照舊關浮層)。
  **Enter / Space 在行內動作上 = 啟動該動作**,不是選列——cmdk 的 Enter=選列由 Command 根統一擋掉(`packages/design-system/src/components/Command/command.spec.md`「A11y」);思考中列首圖示原地換 **CircularProgress 16**,等寬等高不動版面。
- 改名=Dialog(`height="hug"` 隨內容、`width="sm"`(只有一件事 = 一個改名輸入框,`packages/design-system/src/components/Dialog/dialog.spec.md`「寬度檔位」);Field「名稱」+Input 預填全選、`required`;
  **驗證走 `useFormValidation`**(2026-10-01,待辦總帳 N70;`packages/design-system/src/components/Field/form-validation.spec.md` 更新類):沒改停用、改了亮、還原再停;焦點在欄位裡不報錯(規則 1)、
  清空後直接按「取消」那一下不會被長出來的錯誤推走(規則 2 延後);**空白時「儲存」停用**(`packages/design-system/src/components/Field/form-validation.spec.md`「Submit Button 狀態」第三列:
  需要填的欄位只有名稱、唯一擋住的是空白 → hook 的 `soleRequiredField: 'title'` 算,與更新類的「沒改停用」並用;2026-11-17 起);Enter=儲存(空白時報 FieldError「名稱不可空白」、焦點留在欄位);**Esc 分兩層**:改過名稱第一下 Esc 回復、第二下才關
  (`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」),沒改直接關);
  刪除=Dialog 危險樣式(`primary + danger`,同 hug / `width="sm"`:一句確認)。
  **刪當前對話契約**(consumer 實作,spec 定義):切到最近一則;全空→空狀態(NewConversation)。
- 選定→切換對話、標題同步、浮層關閉;Dialog 關閉後焦點:浮層仍開 → 回觸發它的行內動作(改名/刪除),浮層已關 → 回標題觸發(開啟時 `captureFocusOrigin` 記下行內動作鈕、關閉時 `returnFocusToOpener` 還,找不到就走標題觸發這條 fallback)。

## 設計規格層不做檢閱器的舊理由(後來補了檢閱器,這段已不成立)

規則留在 `agent-panel.spec.md`「附:anatomy 分層 rationale(整段退場)」。

設計規格層提供 Overview / 尺寸對照表 / 色彩對照表 / 狀態行為 / 無障礙五節。**Inspector 判 N/A** 並寫在這裡(而不是只寫在
story 檔頭):本家族沒有可切換的視覺 variant/size prop —— 面板寬是連續值(拖拉/鍵盤即所見)、標誌狀態已由展示層
「標誌三態」與「思考起步與減速停止」承載、入口鈕形態由位置決定而非 prop,即時預覽面板會退化成一個沒有旋鈕的空殼。
其餘五節齊備,尺寸與色彩皆標 token 來源。

## 面板關閉改成不卸載的實測經過

規則留在 `agent-panel.spec.md`「關閉不等於卸載」。

**面板關閉時仍然渲染,只是 `display:none`。** 視覺上仍與入口鈕互斥(關著只看得到入口鈕),
但捲到哪、展開了哪些、面板內部的狀態全部留著 —— 這是 E 條「閱讀位置保存」與 F 條
「初始化為關閉」能成立的前提(原本 `if (open) return children`,關一次全部歸零,
初始關閉之後第一次打開必然是全新的面板,「回到原本在看的地方」根本無從談起)。

三個實作上的必要細節,少一個就不成立:

1. **外面包一層 `display: contents`**:面板通常是 flex/grid 的直接子項,憑空多一層盒子會改版面。
   `display: contents` 讓那層從盒子樹消失,實測子項寬度與沒有 wrapper 時逐像素相同。
   用 wrapper 而不是把 `hidden` 交給 render prop —— 交出去就會有人忘記套。
2. **`display:none` 而不是 `visibility:hidden`**:後者保狀態但**仍佔版面**。
3. **捲動位置要自己補回去**:實測祖先被 `display:none` 之後瀏覽器會把捲動位置歸零,
   而且 ResizeObserver 會以 0×0 觸發一次 —— 那一刻量到的數字全是 0,
   拿去更新「使用者剛剛在哪」會被洗成「貼在底部」。所以 `AgentConversation` 的
   自動捲動兩個 handler 都先擋掉「沒有版面」的情況,並記住最後一次看得見時的位置,
   回來時補上。**沒有版面時量到的數字不代表任何事,不能拿來做決定。**

## Esc 依形態分開的依據、決定來源與焦點逐家對照全文

規則留在 `agent-panel.spec.md`「Esc 與關閉語意」。

依據:[Microsoft 平台鍵盤指引](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-interactions)逐字「The Esc key lets a user cancel transient UI (along with any ongoing actions in that UI).」「The Esc key only affects transient UI, it does not close, or back navigate through, app UI.」—— 並排 = app UI、浮層 = transient UI。同一個面板依形態切換 Esc 行為是通則:HTML `<dialog>` 以 `show()` 開的不被 Esc 關、以 `showModal()` 開的會(<https://html.spec.whatwg.org/multipage/interactive-elements.html#attr-dialog-closedby>);Fluent `OverlayDrawer` 底層是 Dialog、收到 Escape 就關,`InlineDrawer` 不處理(<https://github.com/microsoft/fluentui/blob/bde1e01ca1d4628ba0b6f0b24532a20cb97e5169/packages/react-components/react-drawer/library/src/components/OverlayDrawer/useOverlayDrawer.tsx#L37>);Material modal side sheet 返回鍵內建關閉、standard 要 App 自己接(<https://github.com/material-components/material-components-android/blob/60ff09436d5d477a4b9d02940f31eb01e1250620/docs/components/SideSheet.md#L380-L392>)。
**決定來源**:user 2026-10-14 問句「AI agent 若變為浮層的情況難道點擊esc不用關閉？」(U:83);AI 建議浮層時關、並排不變,user 以「其他app shell 我沒意見的部分…就照你建議做」核准(D:22;`governance/planning/2026-10-14-app-shell-layout-user-spec.md`)。2026-09-07 到 10-14 的「Esc 永遠不關它」是 AI 在「並排時 Esc 歸誰」題目下推出、沒限定形態的條文,user 2026-09-16 以「照你建議開工」採納 AI 的「其餘不動」(含 Esc;v14 來源總帳 09-07 / 09-16 兩列,後者標「AI 建議、user 採納」)—— 「浮層時 Esc 不關」那一格 user 從沒單獨決定過,10-14 依上句核准改成依形態分開。

| 任一 | 焦點在決策卡裡(2026-11-15;**先於上面兩列「裡面沒有任何浮層」**—— 卡片自己算一層) | **取消決策卡**(= 卡片的 ×:不送答案,`packages/design-system/src/components/AgentPanel/agent-decision-card.spec.md`「關閉」條);焦點回對話輸入框,面板不動。來源:AI 依 user 2026-11-11 問句「我覺得我們的x其實才是取消和esc之類的吧？」落地【AI 推導 2026-11-15】,不在上方「決定來源」那次核准裡 | 照上列(焦點已在輸入框) |

**焦點**(WCAG 2.4.3):**開啟時焦點進面板**(同 Dialog / Sheet;落在輸入盒),並排與浮層、鍵盤與指標同一條 —— 入口鈕在面板開著時卸載,不搬的話焦點掉到 body。並排只認**從關到開**那一次:掛上時就開著(例:頁面載入)、或版面讓它重新露出來,不搶焦點;藏著時被打開、之後才露出來的也不搶(露出來那一刻使用者可能已經在做別的事)。依據:並排打開就把焦點搬進去 —— [VS Code 聊天面板](https://github.com/microsoft/vscode/blob/1c91914aed890a383db08033967cda600038c34a/src/vs/workbench/contrib/chat/browser/actions/chatActions.ts#L589)「chatWidget.focusInput();」(同樣落在輸入盒)、[EUI 推開式側欄](https://github.com/elastic/eui/blob/c7619e027f78a9745271226cd85e73e0af360c06/packages/eui/src/components/flyout/flyout.component.tsx#L1330-L1344)「if (isFirstRun || isFocusStranded) flyoutEl.focus();」、[Cloudscape 側欄](https://github.com/cloudscape-design/components/blob/e564e9e0d7bb0306b5fea2091571c9b576a29029/src/app-layout/utils/use-focus-control.ts#L158-L206)「refs.slider.current?.focus();」(後兩家落在側欄本身或它的第一顆控件)。藏著時打開、之後露出來不搶 —— EUI 同一段「if (isInBackgroundedSessionRef.current) return;」,回到前景也不補搬;Cloudscape 每次打開只搬一次,搬完「shouldFocus.current = false;」;[CopilotKit](https://github.com/CopilotKit/CopilotKit/blob/e90f955786dc4445dd7c4dc4f79f30b4bcf20e5b/packages/react-core/src/v2/components/chat/CopilotChatInput.tsx#L286-L295) 只在「config?.isModalOpen && !previousModalStateRef.current」從關到開那一次搬。[W3C APG](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) 要求畫面上一定有看得到的焦點。【掛上時就開著不搶:AI 推導 —— 各家不一致:Cloudscape 沒有人要求就不搬;CopilotKit 開了自動聚焦時,掛上就開著也搬;EUI 掛上就等於打開,分不出這一種】**用鍵盤**關閉(浮層時 Esc、焦點在 × 上按 Enter / 空白鍵)後焦點回入口鈕 —— 入口鈕在面板開著時卸載、關閉時重掛,要還給新掛上的那一顆(`AgentPanelDock`);用指標關閉(點 ×、點遮罩)不搬焦點:被程式聚焦的入口鈕會自己彈出提示,點完 × 冒出一個提示不是使用者要的(2026-10-14 實作時量到,機械閘 `scripts/gates/browser/overlay-detached-anchor-invariant.mjs` A)。因版面被連帶關閉(「版面規則」§4)時焦點回 Main(同檔 §10)。

**機制只有一個判定點**(2026-10-01):原本 `agent-panel.tsx` 自己掛一支 window 捕獲監聽(Radix 在 document 捕獲階段收 Esc、只送給疊最上層而不看焦點在哪一區;
window 結構上一定早於它)。「這一下 Esc 該不該關浮層」全 DS 收成 `packages/design-system/src/lib/overlay-escape.ts` 一支:面板的分區判定 = `useEscapeRegion(rootRef)`(行為逐條保留,
含 Tooltip 特例;留住的那一下記成「已交給控件」,面板裡改過的欄位才讀得到這一下是給它的),浮層守門 = `withOverlayEscape`(「焦點所在的控件自己那一層也算一層」,
`ds-canonical/references/keyboard-model-canonical.md`)。
