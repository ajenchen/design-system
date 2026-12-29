---
component: AgentPanel
family: self-contained
variants: {}
sizes: {}
# variants / sizes 皆空 —— 家族沒有視覺 variant / size 軸(本檔「邊界案例 scope」hasVariants=false / hasSizes=false)
traits:
  - hasInteractiveStates
  - isStructural
---

# AgentPanel 家族(智慧代理面板)

> 來源:提案規格 v4(2026-09-01 核心互動全數定案 + 2026-09-02 各單項拍板;設計稿「Task-Desktop」
> 智慧代理頁 30:306094 六畫面 + 54:174061 附件,間距皆節點實測)。本檔是面板本體的正本;決策卡 / 標誌 / 入口鈕見 `agent-decision-card.spec.md` / `agent-panel-logo.spec.md` / `agent-panel-fab.spec.md`。
> 先讀 `governance/planning/2026-09-06-agent-principles-v14.md`;2026-08-11 舊規格不得引用。

## 定位

- 產品右側智慧代理面板:一個家族資料夾、9 個元件 + 2 個附屬資產(AgentLogo / AgentFab),
  同 Sidebar 前例(單一 `agent-panel.tsx` 家族檔;標誌與 FAB 因 SVG 幾何量體獨立成
  `agent-panel-logo.tsx` / `agent-panel-fab.tsx`)。
- **實作基礎**:組合式——消費 ChromeHeader(header-canonical)、overlay-surface(SurfaceHeader/
  Footer)、Popover surface 配方、SelectMenu 同源 primitives(Popover+Command+MenuItem)、
  Radix Collapsible(經 disclosureMotion)、RadioGroup、Chip(assist 分支)、Tag、
  OverflowIndicator、CircularProgress、Dialog、Empty、Button 家族。無自建 primitive;
  唯一自建=AgentLogo/AgentFab 的品牌 SVG 資產(無既有 primitive 可對應)。
- **Layout Family**:self-contained 容器家族(面板=容器;各子元件按其節聲明消費對應 anatomy)。
- **版面**:右欄(可調寬)+ chrome header + 卷軸訊息區 + 底部複合輸入(定案出處:上方提案規格 v4 六畫面)。

## 動畫的值(本家族自己的值;2026-09-02 立時是 3 個共用 token,2026-11-15 收回元件)

| 值 | 用途 | 現在住哪 | 出處 |
|---|---|---|---|
| cubic-bezier(0.4,0.14,0.3,1) | 循環「起」(標誌吸氣) | `agent-panel-logo.tsx` 的 `SWELL` | Carbon expressive 參考([來源](https://github.com/carbon-design-system/carbon-website/blob/5e9cd1da43c32d3d3b991dc947b427f674da61a8/src/pages/elements/motion/overview.mdx#L171-L172)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/utils/shimmer.mdx#L83)) |
| cubic-bezier(0.2,0,0.38,0.9) | 循環「收」(標誌呼氣) | `agent-panel-logo.tsx` 的 `SETTLE` | Carbon productive 參考 |
| 2s | 思考中文字微光一輪 | `agent-panel.css` `.agent-shimmer` | shadcn shimmer 逐字(2026-09-02 實開頁複核) |

**為什麼收回元件**:只有本家族在用(標誌的 SVG 動畫是 SMIL,讀不到 CSS 變數)→ 值住元件,不開全系統的名字(`../../tokens/token-system.spec.md` 第 0 題)。

面板寬**沒有 CSS token**:預設 360 / 400 / 640 只住 `agent-panel.tsx` `AGENT_PANEL_WIDTH_MIN / DEFAULT / MAX`(與 `../AppShell/app-shell.spec.md`「版面規則」§1 同一份;400 = 稿全六畫面 rightSider 實測)。`--agent-panel-width`(2026-09-02 立)已退役、沒有替代:寬度一律經 `widthRange` / `width` / `defaultWidth` 設定。

標誌 / FAB 環的漸層停駐色 = **品牌資產常數**(oklch 內嵌,色相落於 DS 藍 252-268 / 紫家族),不隨主題(`tokens/color/color.spec.md`「品牌」段):

- 藍 → 紫(2026-09-02 user 拍板,由藍 → 土耳其藍改),再依「所有顏色都要根據我們的設計語言」**逐階取自自家 primitives.css light 色階**:藍緞帶 blue-3→7、紫緞帶 purple-3→7、紫底面陰影 purple-8、藍提亮 blue-2、招喚波 blue-5→indigo-5→purple-5、FAB 環 / 光圈 blue-4 / purple-4。色相固定 258 / 294,兩緞帶明度各跨 .37 保留原稿立體感,尾端停在 -7 使 dark `--surface-raised` 上仍可辨。
- 資產內嵌 light 數值而非 var(),每個常數行尾 `// = --color-xxx-N`,由 `scripts/gates/static/agent-logo-brand-scale-invariant.mjs` 機械比對(容差 .01);FAB 環 / 光圈只 import `AGENT_BRAND`。
- SMIL keySplines 無法消費 CSS var:`agent-panel-logo.tsx` 的 `EXIT` 是共用 token `--motion-easing-exit` 的逐字鏡像(檔頭註記;改 token 必同步),`SWELL` / `SETTLE` 是上表本家族自己的值。

## 何時用

- 產品頁右側需要常駐可開合的智慧代理對話(任務助理、資料問答、批次操作代理)。
- 代理需要人類拍板時(AgentDecisionCard)、需要回顧歷史對話時(歷史浮層)。
- 頁面需要一顆全域入口喚起代理(AgentFab,含有新訊招喚)。

## 何時不用

| 情境 | 改用 | 原因 |
|---|---|---|
| 單次確認/破壞性確認 | Dialog | 阻擋語意屬 modal,非代理協作卡 |
| 靜態說明/導覽提示 | Coachmark / Tooltip | 無對話回合 |
| 全螢幕沉浸式對話產品 | 產品自建頁面 | 面板定位=側欄輔助,非主畫面 |
| 一般表單輸入 | Field 家族 | AgentPromptInput 是代理複合輸入盒,非通用欄位 |
| 代理面板以外的訊息預覽(例:簡訊預覽,呈現收件人手機上的樣子) | 產品用 DS token 自己組;DS 不提供通用訊息氣泡 | AgentMessage 是代理家族的訊息,帶代理語意,我方氣泡一掛上就淡入、從下方往上滑(「4. AgentMessage」);拿去做非代理畫面會把兩者一起帶進去 |

最後一列的由來:user 2026-11-26 對「DS 要不要提供代理面板以外用的公開訊息氣泡」(選項由 AI 撰寫,推薦不提供)回覆(逐字)「這些東西是消費者自己要定義的東西吧？」。這是問句,讀成「不提供」是【AI 推導 2026-11-26】,user 有不同意見就改這一列;例子裡「呈現收件人手機上的樣子」也是 AI 依一般用途推的,沒讀產品程式。

## 元件規格

### 1. AgentPanel(容器)

- **寬** = 這種內容類型的設定(`contentType` + `widthRange={{ min, initial, max }}`),預設最小 / 初始 / 最大 = 360 / 400 / 640(預設初始 400,`AGENT_PANEL_WIDTH_DEFAULT`);可拉範圍、寬度紀錄與實際顯示寬的規則只住 `../AppShell/app-shell.spec.md`「版面規則」§5、§7、§9。
- 全高;面 = `bg-surface`(浮層的底見下方形態表)。左緣分隔線**只有一個 owner**:可拖時是 ResizeHandle 的 1px line(idle divider / hover border-hover / 拖曳中 primary,同 DataTable 欄間),`resizable=false` 才由容器畫 `border-l border-divider`(同 app-shell aside)。兩者並存會疊成 2px 粗線(2026-09-02 user 抓到「ai agent的為何特別粗」)。
- Anatomy:`[AgentPanelHeader][AgentConversation flex-1][AgentPromptInput]`;
  AgentDecisionCard 出現時絕對定位貼底覆蓋輸入區。
- 開啟=淡入+自右滑入 `--motion-duration-surface`(模態面板級);減動作停。關閉直接收起,沒有退場動畫。
- **可調寬**(`resizable`,預設開):左緣 `<ResizeHandle direction="horizontal" position="start">`(`patterns/resize-handle`:熱區 7、線 1,與 DataTable 欄寬把手同一顆);**並排與浮層都可拖**(user 2026-10-14 規格 U:4、U:55)。
  - 受控 `width` + `onWidthChange`(拖曳中每格都發,受控端才有即時回饋)/ `onWidthCommit`(一次調整結束發一次:拖曳放開且有位移、鍵盤每按一下;只點一下不發;要落地儲存接這個);或非受控 `defaultWidth`。
  - **無雙擊重設**(2026-09-02 user 拍板;原話(逐字)「第四題,我認為最小寬度設360px,不用做雙擊」,對話紀錄 b1e3fe19 第 55337 行)。
  - 鍵盤:把手為 `role="separator"`(`aria-orientation="vertical"` + valuemin/max/now),←/→ 每步 16、Home=最窄、End=最寬(箭頭往哪、邊緣就往哪);聚焦外框同 DataTable 欄寬把手;減動作不影響(無動畫)。
- A11y:`role="complementary"` + `aria-label="智慧代理"`。
- **形態:並排 / 浮層(2026-10-14 起由 AppShell 決定)**

  放得下就並排、放不下變右側浮層,每次用各區最小寬現算,**沒有固定門檻**;量的是 AppShell 的版面寬,不是視窗(`../AppShell/app-shell.spec.md`「版面規則」§1)。本檔只寫兩種形態各自長什麼樣:

  | 形態 | 長相與行為 |
  |---|---|
  | **並排** | flex 兄弟,佔版面、自然把 Main 推窄;可拖,上限 = AppShell 給的可拉上限;不抑制任何東西 |
  | **浮層** | `absolute` 貼右、上下貼齊,不佔並排空間、不改變底下的版面(user U:53);可拖,寬 = 寬度紀錄夾在「版面規則」§9 的範圍(最小 ~ min(最大, 版面寬 − 48)),**左側至少留 `--layout-space-viewport-inset`(48px)**(user U:55;同 `../Dialog/dialog.spec.md`「Viewport Inset」);底色 `--surface-raised` + 陰影 `--elevation-200`(遮蓋型浮層必不透明,與 Sheet 同一組);底下鋪遮罩、點它關閉面板(見下方「遮罩」)|

  形態以 `data-agent-panel-mode` 標在根節點,並由 `onModeChange` 回報給消費端。閘 `scripts/gates/browser/app-shell-layout-invariant.mjs`(遮罩、層級 40 < 45 < 50、把手外側命中、浮層時宿主不可操作)。
  **不在 AppShell 裡單獨使用時**:AgentPanel 只算自己 —— 用同一支 `../AppShell/layout-model.ts`(`computeStandaloneAgentLayout`)、只排 AI agent 這一區(放得下就並排、放不下變浮層,沒有固定門檻);AI 建議,在 user 以 D:10 核准的 D:30 清單(新增項 N14)。宿主那一側的最小寬由 `hostMinWidth` 傳入(省略 = 0 = 只要放得下面板自己的最小寬就並排;工程決定);在 AppShell 裡不用這個 prop。

  **浮層時抑制的是宿主**(`lib/overlay-coexistence.ts` 的 `inertOutside`:保留節點以外設 `inert`,body portal 的浮層也被抑制;頁面上不屬於任何控件的播報區 `[aria-live]`(Toast 區、DS 播報)照常保留)。宿主之外仍要可用的節點(瀏覽器 chrome:網址列、上一頁 / 下一頁、重新整理)由消費端以 `persistentElements` 傳入,與 Dialog 同一份契約。
  **疊在浮層上面的不是宿主**(AI 推導,2026-10-14):變成浮層那一刻**已經開著**、層級比面板高的層(一般確認框、AppShell 的 Menu 浮層;`../../tokens/elevation/elevation.spec.md`「疊放順序」第 7 列)也留在保留集合裡,照樣可點、可聚焦;並存 modal(第 4 列)在面板與遮罩底下、被抑制。判定 = `agent-panel.tsx` `openLayersAbove`(開著的 `role="dialog"` / `alertdialog`、不在面板裡、層級高於面板);遮罩挖洞仍只看面板 + 遮罩 + `persistentElements`(上面那些層本來就畫在遮罩上方)。之後才開的層(例:面板裡開的改名對話框)照樣可用;開著時頁面換了一塊(換頁、上面多一條橫幅),新的那一塊跟著被抑制(`../Dialog/dialog.spec.md`「並存」)。

  - **遮罩** = `lib/overlay-coexistence.ts` 的 `CoexistenceMask`(與並存 Dialog 同一支、同一顆 `--overlay`、同樣替 `persistentElements` 挖洞),**點它關閉面板**(2026-09-17 user 裁示),與 `../Dialog/dialog.spec.md`「A11y 預設」的 Overlay click 同一個語意。按下時焦點到面板外框,不掉到頁面:沒關的(右鍵)接著按 Esc 仍關得掉(閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` O-mask-agent)。
    由來:user 2026-09-16(逐字)「讓 agent panel 最左邊與視窗左邊維持一定的邊距(該邊距應該同滿版 modal 距離視窗的最小邊距,應該是 48px?),且此時該 agent panel 底下會有滿版的遮罩,若點擊到該遮罩不會有任何反應故點擊遮罩不會關閉 agent panel,其單純只是用來讓使用者知道 agent panel 底下還有東西」;其中「點擊遮罩不會關閉」那半句 2026-09-17 由 user 改成點擊關閉(原話逐字見 `governance/planning/2026-09-06-agent-principles-v14.md`「來源總帳(2026-09-17)」)。各家預設也是點遮罩就關:[MDC dialog](https://github.com/material-components/material-components-web/blob/master/packages/mdc-dialog/README.md) `scrimClickAction` 預設 `close`、[Ant Design Drawer](https://github.com/ant-design/ant-design/blob/master/components/drawer/index.en-US.md) `maskClosable` 預設 `true`。
  - **遮罩的層級** `z-[42]`:並存 modal(`z-40`)之上、面板(`z-[45]`)之下,**蓋住面板以外的一切 —— 含並存 modal 與 AppShell 外的 App Bar**;整張表與 user 2026-12-03 的決定住 `../../tokens/elevation/elevation.spec.md`「疊放順序」第 5 列。它是面板根節點的**兄弟**(面板 `z-[45]` 自成疊放脈絡,放進去就只在面板裡比)。
  - **遮罩的範圍**:在 AppShell 裡 = **並存的宿主**(`../AppShell/app-shell.spec.md`「API skeleton」`coexistence.maskContainer`,與並存 Dialog / FileViewer 同一份值,不另開參數)—— 平台 App Bar 在 AppShell 外(左側)時一起蓋住、點它同樣關閉面板;遮罩分兩段(AppShell 根節點那段 + 宿主其餘部分那段,`CoexistenceMask` 的 `maskContainer`),保留遮罩就連宿主那段一起保留,滑鼠與觸控點 App Bar 上的遮罩都只關面板(`withMaskHostSegments` / `logicalPath`)。單獨使用(不在 AppShell 裡)只蓋宿主。閘 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS6、AS9。
  - **遮罩淡入**與面板同相(見「動畫總表」),偏好減少動態時不淡入。
  - **並存 modal 時只關面板、modal 留著**(2026-09-17 user 在 a / b 兩案中選 a):遮罩**接住**留白處的指標,點擊不會穿到底下關掉 modal 或碰到宿主;modal 的外部點擊守衛看到目標**按下當時**落在面板的保留集合(含遮罩)就不關(`../Dialog/dialog.spec.md`「框外事件的守衛」),面板收掉後 modal 完整露出。**在 AppShell 裡**:AppShell 把整個 `agent` 槽位(AgentPanelDock:面板、遮罩、入口鈕)包成並存 modal 的常駐節點,與並存定位框一起由 `useAppShell().coexistence` 交出(`../AppShell/app-shell.spec.md`「Dialog / Sheet / Popover 互動」)。
  - **`onClose` 必填**(命名依 `ds-canonical/references/props-naming.md`「關閉 overlay session」):面板只發通知、不自己關 `open`(`open` 住在 `AgentPanelDock`)= 沒有內建 fallback,依 §2「固定 anatomy 恆渲染」與 M23(f)「無內建行為的 callback 一律必填 prop(型別層擋)」必填。寫成可選時,沒傳的地方點遮罩靜靜不關。

  **浮層時從代理導向 Main → 代理收成入口鈕**:浮層蓋住 Main,所以代理內任何導向 Main 的動作 —— 內部連結、有網址的 modal、沒有網址的確認框按「確認前往」—— 都讓代理收成入口鈕、Main 顯示目標;對話、草稿、閱讀位置全部保留(下方「關閉不等於卸載」)。並排態不變,代理維持開啟。點入口鈕重開 → 浮層再蓋回 Main,Main 上並存中的 modal 在它後方暫不可操作、按 × 又顯露。
  由來:user 2026-09-09「開啟agent點內部連結當然要有優先呈現該連結內容啊，怎麼可能讓agent還霸道佔位？」;2026-10-14 規格 U:12「唯一會連帶關閉其他面板的情況」說的是要求 Right panel,這條收的是代理自己,AI 建議保留、user 以「其他app shell 我沒意見的部分…就照你建議做」核准(D:23;`../AppShell/app-shell.spec.md`「版面規則」§4)。同一條的先例:[Material navigation drawer](https://github.com/material-components/material-components-android/blob/master/docs/components/NavigationDrawer.md) 的 modal 版選定項目即 `drawerLayout.close()`,standard 版可與內容同時互動。
  **實作契約**:面板**不知道連結**,收合是消費端在自己的內部導航裡做的。**在 AppShell 裡**:同一個事件裡呼叫 `useAppShell().navigateFromAgent()`(浮層 → 收起、焦點回 Main;並排 → 不動;「版面規則」§4 末條)。**單獨使用時**:用 `onModeChange` 記住形態,「浮層且代理開著 → `onOpenChange(false)`」;目標是頁面時把焦點交給 Main(`<main tabIndex={-1}>`,AppShell skip-to-main 同款),目標是 modal 時由 Dialog 開啟時自己聚焦。
  瀏覽器 chrome 的上一頁 / 下一頁不是「代理內的動作」,不收合。浮層時的 Esc 走 keydown(`useEscapeRegion`)、不用 CloseWatcher —— 用了會讓 Android 返回鍵也一起收掉代理(HTML Standard 的 close request 例子含「Android 等行動平台的返回鍵」,<https://html.spec.whatwg.org/multipage/interaction.html#close-requests>)。
  示範 `agent-panel.stories.tsx` UrlRegistryDemo;閘 `scripts/gates/browser/agent-url-registry-demo-invariant.mjs` S9。

  **Toast 不為面板讓位**:並排或浮層,Toast 都以整個視窗為準、落在套件預設角落,可能疊在面板上 —— 刻意如此,不是 bug(user 的決定與理由只住 `../Toast/toast.spec.md`「落點」)。面板不向 Toast 登記或提供任何幾何。

### 2. AgentPanelHeader(標題列)

- chrome header 家族:消費 `<ChromeHeader>`(固定高 `--chrome-header-height`:md 48 / lg 56 隨 density);標題=chrome typography `text-body-lg font-medium`(16;`header-canonical.spec.md`「Title typography」)。
- **標題群 ↔ 動作群間距 = `--layout-space-loose`**(2026-09-02 user 拍板「我覺得聊天標題的右邊chevron 至少與其右方按鈕距離loose space token」):ChromeHeader 根層預設 `gap-2` 在長標題截斷時會讓 chevron 貼到 28px 圖示鈕(8px)、被讀成同一群;本面板以 className 覆寫根層 gap,其餘 ChromeHeader 消費者(Sidebar / AppShell / FileViewer)不受影響。
- **標題維持 16、不取 14**(2026-09-02 user 問「我覺得 ai agent 的 overlay header 的字體大小可以客製化選用14px那個，你看到底要用哪一個比較好」→ 判定維持 16):14 是 non-modal 浮層(Popover / Coachmark / Tooltip)的專屬檔(`popover.spec.md` Modal / Non-modal 字級表);面板是與 AppShell aside 同級的常駐面板,改 14 會與相鄰 aside 標題不同級,標誌 24 / 箭頭 20 也是照 16 字配的。
- Anatomy:`[AgentLogo 24][gap-2][標題+chevron 複合觸發]…[新對話 +][ButtonDivider][關閉 ×]`。
  - 標誌+標題=側欄品牌區前例(gap-2 + 24 標誌);標誌隨代理狀態動畫(思考=think 態)。
  - **標題+chevron 是同一顆觸發**(原生 button,`gap-2`、零 padding、無懸停底;focus-visible ring 同 AgentThinking 標題列):點標題或 chevron 都開歷史浮層。標題 `text-body-lg font-medium` 單行截斷,截斷時才出提示補全;提示的觸發點是這顆鈕(鍵盤停上來也看得到全文),量的是裡面的字(`tooltip.spec.md`「何時用」截斷文字那一條、`truncated-text.spec.md`「兩層架構(對齊世界級聯集)」);歷史浮層開著時不出。禁用 Button 殼 —— 會多出左 9 / 右 5 內距與 28 高懸停底,破壞品牌區間距。
  - chevron 只是指示,與 Select 觸發器同款:色 `text-fg-muted`(`../Field/field-controls.spec.md` icon 純指示方向)、線粗同全域 1.75、尺寸走「字級↔icon tier」= `ICON_SIZE.lg` 20(對應標題 text-body-lg)、開啟時 `rotate-180`(與歷史浮層同一份時長與曲線 = `overlayIndicatorMotion`,見「動畫總表」)。
  - 關閉=`<Button dismiss size="sm">`(header 專屬 sm);新對話=Button text sm iconOnly。
  - **固定 anatomy 恆渲染**:標題觸發、新對話 +、關閉 × 不因缺 callback 而消失 —— 以 callback 有無決定渲染,同一個面板在不同頁就長得不一樣:`onNewConversation`/`onClose` 為必填 prop;歷史相關 callback 可省略但列仍顯示。
  - **新對話停用**:`conversationEmpty`(目前對話尚無已送出訊息)→ + 鈕 `disabled`,避免堆疊空對話(目前這則還是空的,再開一則不會多出任何可回看的內容)。
  - ButtonDivider 置於自動高度 actions cluster(gap-2)內(action-bar 規則 3 誤觸保護;直接放固定高 chrome header 會退化為容器高)。
- A11y:每鈕 `aria-label`;標題觸發 `aria-haspopup="dialog"` + `aria-expanded`;改名 / 刪除對話框關閉後的焦點見「附:歷史浮層」。

### 3. AgentConversation(訊息卷軸區)

- ScrollArea(跨 OS 一致捲軸;Dialog body 同法)包 `flex-1`;內距上與左右 = `--layout-space-loose`(標準密度 16 / 寬鬆密度 24)、下見「底部內距」。對話區只有一個上內距值,不看第一則是誰:第一則是我方氣泡(有底色、外框完整)→ 規則 2 表 bounded 那一列;代理先開口也是同一個值(規則 2「適用範圍與量法三點」(1))。規則、user 2026-11-14 的留言 ① 與【AI 推導 2026-11-14】都住 `../../tokens/layoutSpace/layoutSpace.spec.md`「元件角色」與規則 2;`scripts/gates/browser/header-first-gap-invariant.mjs` 把這一格登記成例外 `loose`。
- **輪距 40**(我方↔代理)=8+24(工具列 xs 高)+8,懸停工具列絕對定位於輪距內,出現不推擠。
- **底部內距 = `--layout-space-bottom` 48**:捲到最底時,最後內容(常駐工具列)→ 輸入盒至少 48(user 2026-09-02 23:14「當聊天內容捲到最底時,那個工具列距離prompt input 應該至少要留 bottom (layout space token, 48px)的距離吧？」)。恆 48,不看最後一則是誰、不套規則 4 表 bounded → `loose` 那一列【AI 推導 2026-11-14:user 原話只講常駐工具列在最後的情況】,所以對話區**不**宣告 `data-layout-body`;`scripts/gates/browser/layout-body-edges-invariant.mjs` 以例外 `agent-conversation-end-48` 登記這一格(`scripts/data/layout-body-edges-exceptions.json`)。
- **用 Fragment 包起來的訊息逐則算**:最後一則照樣是最後一則(`lib/flatten-children.ts`)。
- **常駐判定 = 本元件**:直接子 `AgentMessage` 中最後一則 `role="agent"` 的工具列常駐(在流內佔位),
  其餘懸停/鍵盤聚焦時瞬間出現(絕對定位,零推擠);consumer 不設 `pinned`(SSOT,各 agent 一致)。
- **自動捲到最新**:掛載時、內容變高時(新訊息、同一則回覆串流變長)、對話區變矮時(輸入框長成多行、面板或視窗變矮)都捲到底;使用者往上捲離底部 > 40px 時不搶捲(往上捲 = 正在讀舊訊息,不把人拉走),還在往上捲的時候也不貼底(慢慢捲、按 ↑ 都離得開);由本元件實作,consumer 不自接。
  **自己送出一則就捲到最新**,正在讀舊訊息時也一樣【AI 建議,user 2026-12-28 同意】:送出就表示不再讀舊的,不捲的話看不到剛送的和回覆。只認自己送出;代理的訊息、回覆變長、補載更早的訊息照舊不搶捲。同款:[assistant-ui](https://www.assistant-ui.com/docs/primitives/thread)(`scrollToBottomOnRunStart` 預設開)、[MUI X Chat](https://mui.com/x/react-chat/behavior/scrolling/)(送出後一律捲到底)、[Stream Chat](https://getstream.io/chat/docs/sdk/react/component-reference/message-list/virtualizedmessagelist/)(往上捲著時自己送出也會捲到那一則)。
  **換到另一段對話 = 跟剛打開一樣,停在最新**:判準是上次畫出來的訊息一則都沒留下,所以每則訊息的 `key` 用訊息自己的 id,不用順序(用順序的話,換了對話看不出來,補載更早的訊息還會被當成自己送出)。不然會停在上一段對話捲到的高度,跟這一段無關【AI 推導 2026-12-28:掛載時就捲到底,換對話對使用者來說是同一件事】。
- A11y:`role="log"` + `aria-live="polite"`。

### 4. AgentMessage(訊息)

- 我方:氣泡 `bg-secondary`、`rounded-md`、內距 8/12、max-width 85%、靠右;
  進場=淡入+從下方 8px 往上滑到定位、0.15s。代理:無氣泡、全寬、text-body;內文連結由代理層樣式提供(`text-primary` / hover `text-primary-hover` + 底線,長文閱讀需要底線可掃描),**不是** Button link variant。
- 附件列(氣泡內文字上方):**`<Chip variant="assist">`**(按鈕語意;位置距氣泡緣左 12 / 上 8、與文字距 8;**chip 相互垂直/水平間距 4** = 與 Combobox 內 Tag 區一致,不是 ChipGroup filter 的 gap-2 —— 2026-09-02 user 拍板,原話(逐字)「我認為bubble內的附件chip之間的垂直與水平間距可以改成4px」「跟 combobox 內的 tag 的間距一致」(原文兩行),對話紀錄 b1e3fe19 第 54454 行)。A11y:`aria-label="附件：{檔名}"`。
- **長內容不撐破**(2026-12-01,BL-146;下游 workspace 回報):氣泡與代理回覆內文 `break-words`(長網址 / 長字串在最寬處斷行,同 InlineEdit 多行 view);附件長檔名照 Chip 的「長標籤」:chip 最寬 = 附件列(= 氣泡內寬)、標籤截斷、截斷了才用 Tooltip 補全(`../Chip/chip.spec.md`「長標籤」)。閘 `scripts/gates/browser/agent-message-overflow-invariant.mjs`(test-only 範例「長網址與長檔名:泡泡不撐破」)。
- **我方的字照原樣**(BL-1450)【AI 推導 2026-12-27】:換行、空行、行首縮排、連續空格都照輸入盒裡打的顯示(`whitespace-pre-wrap`,同 Textarea / InlineEdit 多行 view),選取複製出來也帶換行。打字、貼上、載回來的舊訊息同一條;代理那一側是排好版的內文,不套。頭尾的空白與空行氣泡不另外收:要不要收由產品送出時決定。三家都保留換行、氣泡都不收頭尾:Ant Design X([pre-wrap](https://unpkg.com/@ant-design/x@2.10.0/es/bubble/style/bubble.js)、[送出原字串](https://unpkg.com/@ant-design/x@2.10.0/es/sender/Sender.js))、CopilotKit([pre-wrap](https://unpkg.com/@copilotkit/react-ui@1.93.2/src/css/messages.css))、assistant-ui([pre-line,連續空格會併](https://unpkg.com/@assistant-ui/react@0.16.0/src/primitives/message/MessageParts.tsx)、[只拿去頭尾後的字判斷是不是空的,送出仍是原字串](https://unpkg.com/@assistant-ui/core@0.3.47/src/runtime/base/base-composer-runtime-core.ts));取 pre-wrap 是因為貼上的清單與程式碼靠縮排辨認。閘同上一條(K 段)。
- **代理回覆的內文**(2026-11-26 立):產品把回覆直接放成**不加 class** 的 `p` / `ul` / `ol` / `blockquote`(markdown 轉出來的樣子),當代理那一則的**直接子節點**;間距、項目符號、引用線由代理那一側給,產品不自己加。外面多包一層 `div` 時只有段距會消失,項目符號與引用線還在(見下方「範圍」)。由來:user 2026-11-26 第六輪決策卡 E1 選「A:AgentMessage 代理那一側自帶內文樣式,產品直接放不加 class 的 p / ul / ol / blockquot」(回覆紀錄只存到這裡;選項文字由 AI 撰寫),附意見(逐字)「要確認樣式符合 ds 一致的設計語言且不違背世界級的設計」。下表的值是 AI 依這句意見查 DS 既有值與世界級對照後定的【AI 推導 2026-11-26】,對照與判讀見下一條。

  | 項目 | 值 | 消費的 SSOT |
  |---|---|---|
  | 段距(直接子節點之間:段落、清單、引用,也含思考塊、決策回執)| `--layout-space-tight`(標準密度 12 / 寬鬆密度 16)| `../../tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」的 tight。對話是產品畫面,跟著密度走;說明頁的塊距是固定 12(`../../tokens/typography/typography.spec.md`「文件樣式」),標準密度時兩邊同值|
  | 首尾 | 第一個子節點上面、最後一個下面不留外距 | 同一段距離只由一層給(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 核心句);訊息之間的距離是「3. AgentConversation」的輪距 |
  | 清單 | `ul` 實心圓點、`ol` 數字;左縮排 20、項目之間 4;巢狀清單照同一組 | 與說明頁的清單同值(`../../stories-helpers/document.css` 的 `document-list`:縮排 20、項目之間 4)|
  | 引用 | 左線 1px `border-divider`、線到字 12、字色 `text-fg-secondary`、不斜體;引用裡有好幾段時段距同上 | 同家族思考塊內文那條線(本檔「5. AgentThinking」Anatomy:`border-l border-divider` + 左縮排 12;完成步驟 `text-fg-secondary`)|
  | 連結 | 見本節第一條 | — |

  範圍:清單與引用只套**不帶 class** 的(DS 元件內部的清單都帶 class,不會被加上項目符號);段距只看直接子節點 —— 內文外面再包一層 `div` 就不生效,不要包。我方氣泡不套這組(使用者打的字照原樣顯示)。機械:`scripts/gates/browser/agent-panel-reopen-state.mjs` 的 P 系列(量「回覆內文」範例,`--selftest` 拿掉這組樣式 / 套到我方氣泡 / 首段加外距 / 段距改回 8 / 不分有沒有 class 套到所有清單都必須紅)。
- **為什麼是這些值**【AI 推導 2026-11-26】:GitHub Primer `.markdown-body`([段距](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/markdown-body.scss#L66-L76)、[首尾](https://github.com/primer/css/blob/36b09a05b75b46fd39364a52d1ad8995840c411a/src/markdown/markdown-body.scss#L28-L34))、Tailwind Typography `prose-sm`([段距](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L35-L38)、[首尾](https://github.com/tailwindlabs/tailwindcss-typography/blob/e3714a3fe55551ce9d51eec4721183ed6b1d5cd1/src/styles.js#L226-L231))、Vercel AI Elements([段距](https://github.com/vercel/streamdown/blob/0433b9c40cee034620fcdfacd3b8ebafcb07c0da/packages/streamdown/index.tsx#L1313-L1315)、[首尾](https://github.com/vercel/ai-elements/blob/ca8be600bfd01b3131f9bf6134b51602a71f4374/packages/elements/src/message.tsx#L326-L333))三家的段距都約 1em(16 左右),標準密度 12 / 寬鬆密度 16 落在同一帶,8 只有一半、不採;首尾不留外距、`ul` 圓點 / `ol` 數字三家一致。清單縮排 20、引用的線粗與字色照 DS 既有值(`../../../ds-canonical/rules/meta-patterns.md` M23:DS 已有的優先於外部)。引用不用斜體:中文字型沒有真正的斜體,瀏覽器只會把字形歪斜。

### 5. AgentThinking(思考塊)

- Anatomy:`[標題+chevron][內文:border-l border-divider + 左縮排 12 + 上距 8 之步驟串流]`。
- 標題狀態換字:進行中「思考中」/完成「思考過程」;AI 回覆中自動展開、回覆完自動收合。
- 標題的字可換(2026-11-26 起,E11;之前寫死):`labels?: Partial<AgentThinkingLabels>` —— `titleThinking`(進行中)/ `titleDone`(完成);
  取值順序 = `labels` → I18nProvider 的 `agent-panel` 那一組(AgentPanel 家族共用的 componentKey;鍵名同上)→ DS 預設「思考中 / 思考過程」(`../../lib/i18n/README.md`「Fallback chain」)。
  同家族的 AgentDecisionCard 同一套三層(`./agent-decision-card.spec.md`「字」條);閘 `scripts/tools/i18n-labels-override-invariant.mjs`(T 列)。
- Chevron=accordion 慣例(Suffix 位、rotate-180、減少動態下不轉;user 2026-09-02 原話(逐字)「我覺得“思考 chevron“還是改為accordion的慣例確保一致好了」,對話紀錄 b1e3fe19 第 50965 行);旋轉跟下方思考內容同一份時長與曲線 —— `disclosureIndicatorMotion`(owner = `tokens/motion/motion.spec.md「展開箭頭跟它打開的東西同步」`);色=`text-fg-muted` 恆定(同 Select/Combobox 觸發器 chevron),**不吃微光、不隨懸停變色** —— 這半是 AI 推導(BL-269),最接近的一句是 user 同日問句「若你這樣說,那是否shimmer 動畫要延伸到 chevron?仔細研究查查,若不應該延伸,其預設顏色也應該跟 select 內最右邊的那個chevron是相同color?」(第 55337 行)。
- 微光:**僅文字**(標題字+正在寫入的最新一行);shadcn shimmer 參數(帶寬 3ch+40px、斜 20°([來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/utils/shimmer.mdx#L93)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/utils/shimmer.mdx#L109)、[來源](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/utils/shimmer.mdx#L29))、
  一輪 2s linear,值住 `agent-panel.css`);色階=基 fg-muted、亮帶 neutral-6(同一條中性階梯);
  reduced-motion 自停。**完成步驟靜態、色 `text-fg-secondary`**(次要層級,非 muted)。
- 開合=Radix Collapsible + `disclosureMotion`(`tokens/motion/disclosure-motion.ts`,與 TreeView / Accordion 同一份);收起後保持高度 0 直到卸載;減少動態不播。
- A11y:標題=button + `aria-expanded`;內文不另設 aria-live(容器已是 live region)。回覆完自動收合時焦點還在步驟的連結上 → 標題(同 `../Accordion/accordion.spec.md`「A11y 預設」)。

### 6. AgentToolbar(訊息工具列)

- 高 24;代理**最後一則**常駐(由 AgentConversation 判定,在流內佔位);其他訊息懸停 / 鍵盤聚焦(`has-[:focus-visible]`,滑鼠點過不常駐)時**瞬間出現**(`tokens/motion/motion.spec.md`「hover 回饋不做過渡」),絕對定位於輪距內、不推擠版面。
- `[複製][ButtonDivider][讚][倒讚]`=Button text xs + Tooltip;各鈕 aria-label。產品要多一顆(例:「更多」⋯)當 `children` 傳,接在三顆後面;它開的選單開著時,指標離開訊息工具列也不收(BL-173)。
- **個別停用(BL-185)**:`actionStates={{ like: { disabled, disabledReason } }}`(鍵 `copy` / `like` / `dislike`,欄位照 Button)。給原因 = Tab 停得到、按了不做事、Tooltip 名稱一行 + 原因一行、讀屏念原因;沒原因照舊原生停用。鈕照舊恆渲染(固定 anatomy)。規則 `../../../ds-canonical/references/keyboard-model-canonical.md`「單獨的按鈕與 assist chip」。附件 chip 同一套:`AgentAttachment.disabled` / `disabledReason`(例:檔案已被刪除)。
- **文案可換語系**:三顆鈕的名稱(iconOnly 的提示也由它產生)接 DS i18n opt-in —— key 為 `agent-panel.copy` / `agent-panel.like` / `agent-panel.dislike`,沒包 `I18nProvider` 或沒給這三個 key 時照舊顯示「複製 / 讚 / 倒讚」(`../../lib/i18n/README.md`「Fallback chain」)。面板其他字串(標題列、歷史浮層、改名 / 刪除對話框、輸入盒、附件 chip、寬度把手、入口鈕)同樣經 I18nProvider `agent-panel.<鍵>` 換(入口鈕 `labels` 的鍵加前綴 `fab`,同決策卡 `decision*`;鍵清單 `../../lib/i18n/README.md`)。範例:設計規格「元件總覽」的 I18nProvider 那一列。

### 7. AgentPromptInput(複合輸入盒)

- Anatomy:`[附件列?][值(多行)][工具列:+ … 送出/停止]`;外框 = **Textarea edit×default 同一組字串**
  (`components/Field/field-wrapper.tsx` 的 `fieldChromeVariants({ mode: 'edit', variant: 'default' })`:border-border、
  hover 一階 border-hover、focus-within 主色;radius 4 —— 單行欄位 / Textarea / 本輸入盒三種宿主同一份)。
  禁自刻(2026-09-02 user 問「此外為何 prompt input的互動跟 text area 不一樣？」→ 收斂為單一住所)。
- 內距=欄位家族:上 `--field-control-py-md`、左右 `--field-px`、text-body;
  單行連上下框線 = 32 等高鐵律(字那一段自己 30)。總高驗算(標準密度):1+28(附件列)+30+40(工具列)+1=100;沒有附件 72。打的字變多就跟著長高,最高 160(`max-h-40`),再多在框內捲。
- 附件列=**Tag md 恆帶 ×**(`onRemoveAttachment` 必填;相互間距 4、距內緣 4;恆帶 × 是【AI 推導,BL-269】,最接近的是 user 2026-09-02 問句「prompt input的附件tag都應該要有x吧?」,對話紀錄 b1e3fe19 第 55233 行);單列不換行,
  超寬=`../OverflowIndicator/overflow-tag-list.tsx` `OverflowTagList`(+N,浮層列出被藏 Tag)—— 與 Combobox 多選的 Tag 列同一份量測(規則 `../Combobox/combobox.spec.md`「單行溢出」)。
  分工:輸入中 Tag(可 dismiss)、送出後 Chip assist —— 送出後用 Chip 有 user 2026-09-02 原話「我就是要用chip在此」(登記簿 UD-I08);輸入中用 Tag 是 AI 推導(BL-269)。
- 鍵盤:`Enter` 送出、`Shift+Enter` 換行;**輸入法組字中的 `Enter` 是選字,不送出**(判準全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing`,不能只看 `isComposing`:Safari 用注音按 Enter 選字的那一顆 `isComposing` 已是 false、只剩 `keyCode` 229)。
- 工具列高 40、鈕 xs、內距 8;`+`(`onAddAttachment` 必填)恆渲染;送出=Button primary xs;
  **送出↔停止**:代理進行中同鈕同位換實心正方,0.15s 淡切;停止態 `aria-label="停止生成"`。
  **按「送出」不會順手停掉回覆**:同位換鈕,所以同一次連點的後面幾下(照系統算的連點次數)、在鈕上按住 Enter 的重複都會落在「停止」上 —— 這些還是在按「送出」,不算停止;重新按一次才停【AI 推導 2026-12-28】。反過來也一樣:按「停止」時框裡有草稿,同一次連點、按住 Enter 都不會把草稿送出去;重新按一次才送【AI 推導 2026-12-28】。
  實心正方=**12/24 grid 自繪**(8px @ icon 16;= Material Symbols `stop` 480/960 比例,https://fonts.google.com/icons?icon.query=stop):lucide Square 填滿為 20/24 = 13.3px,較 ArrowUp/Plus 線稿(14/24)視覺偏重,2026-09-02 user 抓「太巨大」。
- textarea `aria-label="訊息"`。
- **焦點**(OE30):textarea 握著焦點時用滑鼠按附件 ×、+、送出、停止、「+N」卡裡的 × —— 焦點與正在打的字都留在輸入盒,click 照常(判準全 DS 一支 `../../lib/pointer-press.ts` `keepFocusOnPointerPress`,外框與 +N 卡各掛一次,同 Combobox 觸發欄位)。不這樣做,Chrome 在按下時就把焦點交給那顆 ×、移除後掉到 body,接著打的字不見。鍵盤移除(焦點在 × 上按 Enter / 空白)照 `../Combobox/combobox.spec.md`「Tag 操作 › 個別移除」的接力:下一顆 × → 前一顆 → textarea;+N 卡裡的 × → 直接回 textarea,產品先問再刪也一樣(按「取消」→ 停在「+N」,同一條;`../../lib/collection-removal-focus.ts`)。

### 8. AgentDecisionCard(決策卡)→ `agent-decision-card.spec.md`(2026-09-27 抽出,獨立 SSOT)

決策卡的外觀(繼承 Popover surface 配方 + SurfaceFooter)/ 選項卡與滑過 / 步進與取消(× / Esc = 取消、不送答案)/ 產題守則 14 條 / 接 AI 的產品端,整段住在 `./agent-decision-card.spec.md`;本檔只留這個指標。

### 9. AgentDecisionSummary(決策回執)

- 決策完成後在對話流中的靜態回執:`border-border rounded-md`;問題=fg-secondary、
  答案=foreground。無互動。只用在**送出**;決策卡**取消**時沒有答案可列,對話只記一行取消(`./agent-decision-card.spec.md`「接 AI 的產品端」第 3 點;
  test-only 範例「決策回執」兩種都畫,2026-11-15)。

### 附:歷史浮層(消費現成,不新增公開元件)

- 可搜尋單選選單:SelectMenu 同源 primitives 之 DS 內部組合(Popover+Command+MenuItem;SelectMenu 資料驅動 API 放不下列級行內動作與進度圖示替換),metrics 同 SelectMenu:容器 p-0/rounded-lg/elevation-200、搜尋列幾何照 CommandInput 不覆寫、列 32/px-12/gap-8、組標 py-2。
- **寬度 = Popover canonical `w-72`(288)**,不另訂(2026-09-02 user 問「此外 session list 的寬度要訂多少比較合理？」:沿用 DS 既有 rich-popover 寬度;面板最窄 360 時自標題左緣起仍有 312 可容)。
- 錨=標題觸發下緣,距離 `OVERLAY_SIDE_OFFSET` 8(`tokens/elevation/overlay-geometry.ts`)。
- 列=CommandItem 包 MenuItem(select-menu.tsx 同源:選中列 `bg-neutral-selected`、標題單行截斷 `labelMaxLines={1}`);後綴=MenuItem endContent slot 內 ItemSuffix hoverReveal + ItemInlineAction 16/18、gap 8、距列右緣 12(inline-action.spec.md);組標=CommandGroup `heading`(今天/昨天/更早),群組間的分隔線由 CommandGroup 自己畫、不手插(`../Command/command.spec.md`「分隔線」);無結果=`CommandEmpty` 的一列訊息(`../Empty/empty.spec.md`「何時不用」)。思考中:列首圖示原地換 **CircularProgress 16**,等寬等高不動版面。
- 懸停/聚焦浮出「改名/刪除」,**瞬間出現、不淡入**(規則住 ItemSuffix)。**鍵盤照 `../Command/command.spec.md`「A11y」的按鍵表與 `ds-canonical/references/keyboard-model-canonical.md`「列上有小按鈕的一串」**:這兩顆不在 Tab 路上,`→` 進反白列的「改名」、再 `→`「刪除」;**Enter / Space 在行內動作上 = 啟動該動作**,不是選列;鍵盤反白的那一列也浮出這兩顆(AI 推導);Esc 照舊關浮層。
- 改名=Dialog(`height="hug"` 隨內容、`width="sm"`(只有一件事 = 一個改名輸入框,`../Dialog/dialog.spec.md`「寬度檔位」);Field「名稱」+Input 預填全選、`required`;驗證照 `../Field/form-validation.spec.md` 更新類(沒改停用、改了亮、還原再停)並用「Submit Button 狀態」第三列(唯一要填的是名稱 → **空白時「儲存」停用**,hook 的 `soleRequiredField`);Enter=儲存(空白時報 FieldError「名稱不可空白」、焦點留在欄位);**Esc 分兩層**:改過名稱第一下 Esc 回復、第二下才關,沒改直接關(`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。
  刪除=Dialog 危險樣式(`primary + danger`,同 hug / `width="sm"`:一句確認)。
  **刪當前對話契約**(consumer 實作,spec 定義):切到最近一則;全空→空狀態(NewConversation)。
- 選定→切換對話、標題同步、浮層關閉。改名 / 刪除對話框關閉後的焦點:還給開啟它的行內動作鈕;那一列已隨歷史浮層收起 → 回標題觸發(全 DS 一支 `../../lib/overlay-focus-return.ts`)。
- 所有 callback(`onSelectConversation` / `onRenameConversation` / `onDeleteConversation`)可省略,列與動作仍渲染(固定 anatomy 律)。

### 附:空狀態

- 問候區圖示位=`<AgentLogo state="attract" size={48}>`(招喚態邀請開始);其餘照既有 Empty 元件(icon slot)。
- 位置:放在 Anatomy 中間那一格(沒有訊息時取代 AgentConversation),**在標頭與輸入框之間的可用範圍正中**(標頭底 → 空狀態頂 = 空狀態底 → 輸入框頂);放不下時從頂開始、可捲動。寫法 = 這一格的捲動區裡放 `<Empty placement="framed">`,置中由 Empty 自己擺、不另包一層(`../Empty/empty.spec.md`「垂直定位」:有框 → 垂直置中;面板有標題列與邊線,算有框【AI 推導 2026-11-13】)。
- 上下不給內距:垂直置中的狀態不套規則 2 / 4 的上下距離(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2「適用範圍與量法三點」(3),依據 user 2026-11-14 的留言 ②,逐字住那一點)。左右留 `--layout-space-loose`【AI 推導 2026-11-14】:平常字到面板左右邊都是 86、看不出差別,只在面板很窄、說明很長時擋住字貼邊(`../Empty/empty.spec.md`「文字不限寬」)。
- DS 元件本身沒有空狀態容器,這一格住在範例輔助檔 `stories-helpers/scene/agent-demo.tsx` 的 `DemoConversation`;由 `scripts/gates/browser/header-first-gap-invariant.mjs`(置中格:上下兩段相等)與 `scripts/gates/browser/header-content-sides-invariant.mjs`(左右 = loose)機械檢查。

## AgentLogo(標誌;附屬資產)→ `agent-panel-logo.spec.md`(2026-09-27 抽出,獨立 SSOT)

造型 / 三態(still / attract / think)/ 呼吸包絡 / 思考轉速與轉心 / 負空間形變 / 轉場與減動作,整段住在 `./agent-panel-logo.spec.md`(對應 `agent-panel-logo.tsx`);本檔只留這個指標。

## AgentFab(浮動開關鈕;附屬資產)→ `agent-panel-fab.spec.md`(2026-09-27 抽出,獨立 SSOT)

入口鈕的尺寸 / 環 / 動畫 / 標誌狀態跟隨 / 放置與互斥(`AgentPanelDock`)/ 遮擋與貼邊(`AgentFabDock`:命中區 = 可視形狀、家與貼邊兩種位置、右緣帶、拖曳 ≠ 點擊判準、等價路徑、區域 → 落點表),整段住在 `./agent-panel-fab.spec.md`(對應 `agent-panel-fab.tsx`);本檔只留這個指標。

## 動畫總表

| 場景 | 動畫 | 級距 |
|---|---|---|
| 面板開啟(關閉沒有退場動畫) | 淡入+自右滑入 | `--motion-duration-surface` 250ms |
| 浮層遮罩(AI agent 為浮層時)| 淡入,與面板同相 | `--motion-duration-surface` 250ms;減動作停 |
| 我方氣泡/決策卡 進場 | 淡入 + 從下方 8px 往上滑到定位(值由元件的 tw-animate-css 幾何 class 帶) | `--motion-duration-overlay` 150ms |
| 送出↔停止 切換 | 淡入,不位移 | `--motion-duration-overlay` 150ms |
| 非最後一則的工具列(懸停/聚焦才出現) | 瞬間出現(滑過造成的變化不做過渡) | 0 |
| 思考塊開合 | Radix Collapsible + disclosureMotion | `--motion-duration-disclosure` 200ms standard |
| 歷史浮層 | 照選單元件 | — |
| 歷史 chevron | 旋轉,與歷史浮層一起開始、一起停(`overlayIndicatorMotion`) | `--motion-duration-overlay` 150ms;打開 enter、收起 exit 曲線 |
| 標誌的呼吸 / 旋轉 / 洞形變 / 吸氣微亮 / 減速停止 | 見 `agent-panel-logo.spec.md` | 同左 |
| 標誌狀態切換 | 新狀態淡入 | `--motion-duration-overlay` 150ms |
| 入口鈕吸邊 / 放回 | top / inset 位移 | `--motion-duration-surface` 250ms + enter |
| 思考 chevron | 旋轉,與思考內容一起開始、一起停(`disclosureIndicatorMotion`) | `--motion-duration-disclosure` 200ms standard |
| 輸入框邊框(滑過、聚焦) | 瞬間(同 Field 家族;滑過造成的變化不做過渡,`tokens/motion/motion.spec.md`「hover 回饋不做過渡」) | 0 |
| 減動作 | 互動觸發必可停;常駐 loop 全停、淡入停 | 見 AgentLogo 節 |

**進場只在打開、變成浮層(遮罩)、新訊息進來時播**:外層把整塊藏起來再切回來(分頁、收合的區塊),面板、遮罩、標誌、訊息都直接在定位,不重播;使用者關掉再打開照樣滑入。別家也是進場過了就不再算進場中:[Base UI](https://unpkg.com/@base-ui/react@1.10.0/internals/useTransitionStatus.js)、[Headless UI](https://unpkg.com/@headlessui/react@2.2.10/dist/hooks/use-transition.js)。【AI 推導】

## 關閉不等於卸載(2026-09-07 G2)

**`AgentPanelDock` 裡的面板關閉時仍然渲染,只是 `display:none`。** 視覺上仍與入口鈕互斥(關著只看得到入口鈕),但捲到哪、展開了哪些、面板內部的狀態全部留著 —— 這是 E 條「閱讀位置保存」與 F 條「初始化為關閉」能成立的前提。不用 Dock、直接給 `<AgentPanel open={false}>` 則整個不渲染、狀態不留。

三個實作上的必要細節,少一個就不成立:

1. **外面包一層 `display: contents`**:面板通常是 flex/grid 的直接子項,憑空多一層盒子會改版面;`contents` 讓那層從盒子樹消失。不把 `hidden` 交給 render prop —— 交出去就會有人忘記套。
2. **`display:none` 而不是 `visibility:hidden`**:後者保狀態但**仍佔版面**。
3. **捲動位置由 `AgentConversation` 補回去**:祖先被 `display:none` 之後瀏覽器會把捲動位置歸零,而且 ResizeObserver 會以 0×0 觸發一次。自動捲動的兩個 handler 先擋掉「沒有版面」的情況,記住最後一次看得見時的位置,回來時補上。**沒有版面時量到的數字不代表任何事,不能拿來做決定。**

機械閘:`scripts/gates/browser/agent-panel-reopen-state.mjs`。

**從瀏覽器 back/forward cache 還原時**(F 條最後半句「原分頁離開宿主後返回」)元件不會重新掛載,`defaultOpen=false` 不會再跑;`AgentPanelDock` 聽 `pageshow`(`persisted` 才算)自己關回去,「新對話」由宿主聽同一個事件重設(示範 `UrlRegistryDemo`;閘 `scripts/gates/browser/agent-url-registry-demo-invariant.mjs` S14,persisted:false 必不動)。

## Esc 與關閉語意(2026-09-07 訂;2026-10-14 依形態分開)

**一句話**:Esc 只關「暫時性的東西」,而且只關**焦點所在那一區裡最內層**的那一個。**並排**的面板是常駐 app UI,Esc 永遠不關它;**浮層**的面板蓋在宿主上、讓宿主不能操作、點遮罩就關 —— 它本身就是一層暫時性的東西,裡面沒有更內層時 Esc 關閉它(= 按 ×)。

依據:[Microsoft 平台鍵盤指引](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-interactions)逐字「The Esc key lets a user cancel transient UI (along with any ongoing actions in that UI).」「The Esc key only affects transient UI, it does not close, or back navigate through, app UI.」—— 並排 = app UI、浮層 = transient UI。同一個面板依形態切換 Esc 是通則:HTML `<dialog>` 以 `show()` 開的不被 Esc 關、以 `showModal()` 開的會(<https://html.spec.whatwg.org/multipage/interactive-elements.html#attr-dialog-closedby>)。
**決定來源**:user 2026-10-14 問句「AI agent 若變為浮層的情況難道點擊esc不用關閉？」(U:83);AI 建議浮層時關、並排不變,user 以「其他app shell 我沒意見的部分…就照你建議做」核准(D:22;`governance/planning/2026-10-14-app-shell-layout-user-spec.md`)。

| 形態 | 焦點與狀態 | 第一下 Esc | 第二下 |
|---|---|---|---|
| 並排 | 在面板內,裡面開著選單 / 歷史浮層 / Tooltip / 確認框 | 只關那一層,焦點回開它的那一個 | 什麼都不關 |
| 並排 | 在面板內,裡面沒有任何浮層 | **什麼都不關** | — |
| 浮層 | 在面板內,裡面開著選單 / 歷史浮層 / Tooltip / 確認框 | 只關那一層 | **關閉面板** |
| 浮層 | 在面板內,裡面沒有任何浮層 | **關閉面板**(= ×:開關紀錄變關;對話、草稿、閱讀位置保留,見「關閉不等於卸載」;決策卡關掉 ≠ 回答,重開時還在);焦點回入口鈕 | — |
| 浮層 | 底下壓著有網址的 modal、焦點在面板 | 關閉面板,modal 留著(與點遮罩的 a 案同一個結果) | 交給露出來的 modal |
| 浮層 | 輸入法組字中 | 只取消組字,什麼都不關(`../../lib/ime-composition.ts`) | 照上列 |
| 任一 | 焦點在決策卡裡(**先於上面兩列「裡面沒有任何浮層」**—— 卡片自己算一層) | **取消決策卡**(= 卡片的 ×:不送答案;規則與由來見 `./agent-decision-card.spec.md`「關閉」條);焦點回對話輸入框,面板不動。【AI 推導 2026-11-15,不在上方「決定來源」那次核准裡】 | 照上列(焦點已在輸入框) |
| 任一 | 焦點在面板裡改過、還沒存的欄位 | 欄位自己那一層先(`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」;宣告了卻沒認領的那一下照常往下關,不困住使用者) | 照上列 |
| 任一 | 焦點在面板外(Menu / Main / Dialog)且那裡開著浮層 | 關該區自己的浮層,不跨區碰面板(作用域封閉在焦點所在區) | — |

**焦點**(WCAG 2.4.3):

- **開啟時焦點進面板**(同 Dialog / Sheet;落在輸入盒),並排與浮層、鍵盤與指標同一條 —— 入口鈕在面板開著時卸載,不搬的話焦點掉到 body([W3C APG](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) 要求畫面上一定有看得到的焦點)。**一載入就是浮層也一樣**:主畫面與底下壓著的對話框都不能操作,焦點留在那裡會掉到 body;疊在面板上面的對話框照舊握著焦點。
- 並排只認**從關到開**那一次:掛上時就開著(例:頁面載入)、或版面讓它重新露出來,不搶焦點;藏著時被打開、之後才露出來的也不搶(露出來那一刻使用者可能已經在做別的事)。先例:[CopilotKit](https://github.com/CopilotKit/CopilotKit/blob/e90f955786dc4445dd7c4dc4f79f30b4bcf20e5b/packages/react-core/src/v2/components/chat/CopilotChatInput.tsx#L286-L295) 只在從關到開那一次搬、[EUI](https://github.com/elastic/eui/blob/c7619e027f78a9745271226cd85e73e0af360c06/packages/eui/src/components/flyout/flyout.component.tsx#L1330-L1344) 回到前景不補搬。【掛上時就開著不搶:AI 推導,各家不一致】
- **已開著、因版面變窄由並排變成浮層 → 焦點也進面板**(同開啟時,落在輸入盒):主畫面這一刻才被蓋住、不能操作,留在那裡的焦點會掉到 body。焦點在沒被蓋住的地方(疊在上面的對話框、下拉選單)不搬;那一層關掉時,開它的那一顆已經被蓋住、接不住 → 這時才進面板。之後關掉浮層(鍵盤或指標)→ 焦點還給主畫面原本那一顆,它不在了照下面兩條;由浮層變回並排不搬、也不再記著。【AI 推導:`ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 `body`」的同一個後果;[EUI](https://github.com/elastic/eui/blob/f771bb22acff1cd37247979ec68f557ebf0b6a20/packages/eui/src/components/flyout/flyout.component.tsx#L1346-L1372) 由推擠變回蓋住時同第一次開啟、把焦點帶進去,變回推擠不搶;[MUI](https://github.com/mui/material-ui/blob/aa71dfeb7895988236e493b8cc24b9dbe0ce9aed/packages/mui-material/src/Unstable_TrapFocus/FocusTrap.tsx#L166-L224) 蓋住主畫面的抽屜一掛上就帶進焦點、收掉還回去;[Vaadin](https://github.com/vaadin/web-components/blob/b0f60ab9d8176d473ee5f8729aee0565ea2c60d0/packages/app-layout/src/vaadin-app-layout-mixin.js#L356-L373) 改成先收起抽屜,也不讓主畫面在焦點還在時被蓋住】
- **產品程式打開並排面板、焦點正在頁面的文字欄位裡 → 不搶**,接著打的字留在原欄位。使用者自己打開的(入口鈕、快捷鍵,含從欄位裡按快捷鍵)照上面移到輸入盒;浮層一律移,底下的欄位已經不能用。【AI 推導:焦點仍在看得到的欄位上,不搬也符合 WCAG 2.4.3】
- **關閉後焦點回入口鈕**(×、遮罩、浮層時 Esc;滑鼠、手指、鍵盤都一樣)—— 還給關閉時重新掛上的那一顆(`AgentPanelDock`)。用滑鼠、手指關的,入口鈕不畫鍵盤框、不跳提示,同其他浮層(`../../lib/overlay-focus-return.ts` `giveBack`;閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` O-agent-close)。【AI 推導,2026-12-29 使用者看過前後對照後同意】程式派的點擊(還沒有任何一次使用者輸入)不搬;從面板導向主內容、產品還沒收起面板時:點遮罩,焦點照舊給主內容(AppShell 已經不等了,例:這段時間版面變寬過 → 回入口鈕);按 × 或 Esc 是明確要關面板(例:產品問「要離開嗎」,使用者留下來了),那次導向不算數,回入口鈕。用鍵盤收起、底下露出還開著的對話框時,入口鈕不跳提示,下一下 Esc 直接關那個對話框(上表;閘 O-agent-close-modal)。【AI 推導】
- 因版面被連帶關閉(「版面規則」§4)時焦點回 Main(同檔 §10)。

**機制只有一個判定點**:「這一下 Esc 該不該關浮層」全 DS 一支 `../../lib/overlay-escape.ts` —— 面板的分區判定 = `useEscapeRegion(rootRef)`(含 Tooltip 特例;留住的那一下記成「已交給控件」,面板裡改過的欄位才讀得到這一下是給它的),浮層守門 = `withOverlayEscape`(「焦點所在的控件自己那一層也算一層」,`ds-canonical/references/keyboard-model-canonical.md`)。面板不自己另掛 Esc 監聽。

**關閉路徑**:header 的 `×`、FAB 的切換、**浮層時點面板外的遮罩**(2026-09-17 user 裁示)、**浮層時 Esc**(2026-10-14,上表)。另有兩種由版面引起的收起:浮層時從代理導向 Main(上方「形態」後段)、使用者要求 Right panel 而放不下時的連帶關閉(`../AppShell/app-shell.spec.md`「版面規則」§4)。浮層的 Esc 加在同一個判定點 `useEscapeRegion`,**不**進 Radix 的關閉疊(下節負向鐵律不變)。

### 負向鐵律:AgentPanel 永不進入 Radix 的 DismissableLayer 疊

這是本家族**唯一的單向門** —— 一旦哪天有人把面板包進 `DismissableLayer`(或任何自帶 dismiss 的 Radix primitive:`Popover.Content` / `DropdownMenu.Content` / `Dialog.Content` / `HoverCard.Content`),上表會同時失效,而且**是靜默失效**:

- `dismissable-layer.tsx:59-61` 把 Esc 只送給疊最上層、不看焦點在哪一區 → 面板一旦入疊,並排時也會在「它剛好是最上層」時被 Esc 關掉(和上表並排列直接相反),浮層時的「焦點所在區、先關內層」也被「只看最上層」取代;
- 入疊還連帶吃到 `disableOutsidePointerEvents`(外點關閉)與焦點 trap,面板會從常駐 app UI 變成暫時性浮層。
- 浮層時的遮罩是面板自家渲染的 `CoexistenceMask`(點擊 = 關閉面板,不是 Radix 的 dismiss 語意),**不是** Radix Overlay;「像 Sheet」只到外觀,不得改用 Sheet / SheetContent 承載面板。

因為靜默,所以配一支機械閘:`scripts/gates/static/agent-panel-dismissable-layer-invariant.mjs`。

## 禁止事項

- ❌ 手刻 chrome header / 浮層殼 / row 結構(必消費 ChromeHeader / overlay-surface /
  MenuItem 家族)。
- ❌ AgentDecisionCard 加外點關閉(卡片不是浮層,點對話區是在讀不是取消;Esc 2026-11-15 起 = 取消,見 `./agent-decision-card.spec.md`「關閉」條)。
- ❌ 標誌動畫另立第三種本體語言(蓄勢=招喚態同款;「變淡」已於 2026-09-02 收斂棄用)。
- ❌ 附件在氣泡內用 Tag 或 FileItem(送出後=Chip assist 視覺;輸入中才是 Tag)。
- ❌ 思考塊微光套到已完成步驟(僅標題+最新一行)。
- ❌ 寫死面板寬(`style={{ width }}` / 寬度 class):寬度一律經 `widthRange` / `width` / `defaultWidth`,實際顯示寬與範圍由「版面規則」§5、§7、§9 算。
- ❌ 讓 AgentPanel 進入 Radix 的 DismissableLayer 疊(見上節負向鐵律;機械閘
  `scripts/gates/static/agent-panel-dismissable-layer-invariant.mjs`)。
- ❌ 並排時用 Esc 關閉面板本身(只有浮層時 Esc 才關,見「Esc 與關閉語意」)。
- ❌ 用 Sheet / SheetContent 承載浮層(進 DismissableLayer 疊;遮罩 `z-50` 跟一般 modal 同層,疊在它上面的一般確認框就不能操作)。
- ❌ 手刻 `bg-overlay` 遮罩(浮層遮罩 = `CoexistenceMask`;機械閘 `scripts/gates/browser/app-shell-layout-invariant.mjs`)。
- ❌ 把 `onClose` 寫成可選、或以「有沒有傳 `onClose`」決定遮罩點了關不關(機械閘 `scripts/gates/static/agent-panel-fixed-anatomy-invariant.mjs`)。

## 邊界案例 scope

- `hasVariants=false`:家族各元件無視覺 variant 軸(結構分支如 Chip assist 屬 Chip 元件)。
- `hasSizes=false`:面板寬/列高/鈕尺寸全由消費的 primitive/token 決定,無獨立 size 軸。
- Field 家族空值/驗證照 `../Field/form-validation.spec.md`「Submit Button 狀態」:AgentPromptInput 只有一個要填的欄位(第三列)—— 空白時送出鈕不可按,剛送出而變空的那一刻送出鈕握著焦點 → 不轉原生 disabled、焦點留在原鈕(`../Button/button.tsx` 可聚焦的停用);改名 Dialog 見「附:歷史浮層」。

## Loading / 無障礙預設

- 代理回覆中:列首 CircularProgress 16(歷史列)、送出鈕變停止、AgentThinking 展開+微光。
- 全家族鍵盤:chevron/工具列/決策卡各自獨立焦點站;focus-visible 藍框;
  radiogroup/menu 原生方向鍵。
- 螢幕閱讀:面板 complementary、對話 log/polite、決策卡 group、停止態改名 aria-label。

## 相關

- `components/AppShell/app-shell.spec.md`「版面規則」(形態、可拉上限、寬度紀錄、連帶關閉的唯一住所)
- `components/Sidebar/sidebar.spec.md`(家族資料夾前例)/ `patterns/header-canonical`
  / `patterns/overlay-surface` / `components/Chip/chip.spec.md`(assist 分支)
  / `components/Tag` / `components/OverflowIndicator` / `components/CircularProgress`
  / `components/Empty` / `components/RadioGroup` / `components/Dialog`
  / `tokens/motion/motion.css` / `tokens/uiSize/uiSize.css`。
- 本檔修訂沿革(各條「YYYY-MM-DD 前是…」的舊做法、已退場的閘與 token 名、兩則更正)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段
- 搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/agent-panel.md`

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `agent-decision-card.spec.md`
- `agent-panel-fab.spec.md`
- `agent-panel-logo.spec.md`
- `app-shell.spec.md`
- `data-table.spec.md`
- `empty.spec.md`
- `layoutSpace.spec.md`
- `toast.spec.md`
