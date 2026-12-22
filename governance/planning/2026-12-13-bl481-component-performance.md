<!-- Authority/status: governance/planning/registry.json -->
# 對話框以外的元件效能:全掃盤點、長清單修正與對標(BL-481 第二輪,2026-12-13)

> 本檔是 BL-481 第二輪稽核的報告原文(交付物)。量法沿用第一輪 `governance/planning/2026-12-13-bl481-dialog-open-close-performance.md`:headless trace、Event Timing 處理時間(processingEnd − processingStart)、同一個建置同一個 origin(M32(h)),**不是每幀時間**(headless rAF 釘在 16.7ms,M32(g))。量測工具與原始輸出存在交接資料夾 `tmp/work-2026-11-25-backup/notes/b163/component-perf/`(一次性量測,不是閘)。

- 範圍:`packages/design-system/src/` 全部元件與 patterns,**除了** DataTable 整個目錄(另一位實作者正在重做捲動結構)與 Dialog(第一輪已做)。
- 依據:`packages/design-system/ds-canonical/skills/performance-audit/SKILL.md` Phase 0(全掃再判)→ Phase 1–2(render / memo)→ F。Phase 3(bundle)沒做:已有 `npm run check:bundle-size` 閘。
- 程式版本:分支 `pkg/b163-perf`,基底 `pkg/b163` e39736fe。實裝版本:React 18.3.1、cmdk 1.1.1、`@radix-ui/react-tooltip` 1.4.4、`@radix-ui/react-popper` 1.4.3、`@radix-ui/react-slot` 1.5.3、`@radix-ui/react-dropdown-menu` 2.2.4、`@radix-ui/react-menu` 2.2.4、`@radix-ui/react-popover` 1.3.4;Chrome for Testing headless(`scripts/lib/launch-browser.mjs`,`--single-process`)。
- 改了一支元件程式:`components/Tooltip/tooltip.tsx`(長清單打開,見「修正:壓住的截斷提示少掛元件」);畫面、DOM 屬性與讀屏樹修前修後相同。第二輪規格核對抓到 7f4219c2 那一版有兩種停不下來的重繪(傳 `style` 給 `TooltipTrigger`;StrictMode 下從壓住直接變 `open={true}`),已修(見「第二輪規格核對必修 1、2」);修前修後對照加進這兩種情況(各自一般模式與 StrictMode)後仍全部相同,並擴 `scripts/gates/browser/overlay-placement-invariant.mjs` 的 T 列在 CI 守住。

---

## 結論

1. **全掃(不抽樣)**:Storybook 1154 個 story(85 個標題群,DataTable / Dialog 以外全部)逐一載入、靜置後錄 0.7 秒閒置 trace。0 個載入失敗、0 個沒渲染。閒置時還在主執行緒逐幀重畫的只有 **AgentPanel**(招喚 / 思考狀態的品牌動態,SMIL + 微光字);其餘元件閒置時主執行緒 0 次重畫。Chart 的重畫是 recharts 掛載動畫,靜置 3.5 秒後歸零。
2. **使用者最感受得到的代價 = 長清單打開**:300 個選項的 Select(可搜尋)與 DropdownMenu,修前點擊處理中位數 76–83ms,同項數的裸 cmdk + Radix Popover 24.2ms、裸 Radix DropdownMenu 29.2ms。消融證實其中約四成來自**每一列標題外面那一層截斷提示(Tooltip)**。
3. 那層提示是規格定的:`patterns/element-anatomy/truncated-text.spec.md:40-42`「`open` 控制而非條件 wrap(canonical)」—— 永遠包、靠 `open` 壓住。Ant Design 的同一件事也是「啟用省略就一律包、用 disabled 壓住」([`components/typography/Base/EllipsisTooltip.tsx`](https://raw.githubusercontent.com/ant-design/ant-design/master/components/typography/Base/EllipsisTooltip.tsx) 第 21–26 行:沒有 title 或沒開省略才直接回傳 children,否則一律包 `<Tooltip {...tooltipProps} disabled={!isEllipsis || disabled}>`,沒截斷時也包著、只是停用),做法本身是同款;改的是「壓住時少掛元件」。
4. **修正後**(同一台機器、交錯量測 15 輪中位數):DropdownMenu 76.0 → **52.3ms**(拿掉提示層 46.2)、Select 75.7 → **57.6ms**(拿掉提示層 47.7)。DropdownMenu 落在目標(≤ 52.1ms)邊上,Select 沒有達到目標(≤ 53.0ms):剩下的差距是每列一直要掛著的 Radix Tooltip Root(它是觸發點的祖先,換掉就會讓 span 重掛,違反上述規格)。細節與剩下的唯一做法見「修正」一節。
5. **Tabs 行內動作捲動**:量到了,每次捲動事件主執行緒處理最多 1.13ms(CPU 4 倍),整幀主執行緒最多約 3.7ms —— 在 10ms 以下,不修。
6. **長清單虛擬化**:1000 / 3000 列(CPU 4 倍)DS 打開 0.5 / 1.4–1.5 秒,裸底層 0.17–0.26 / 0.46–0.69 秒;虛擬化會改到鍵盤 Home / End、讀屏的項目總數與位置、瀏覽器頁內搜尋 → **屬 user 決定**(數字與選項見「長清單虛擬化」一節)。
7. 會改到看得見樣子的效能做法(側欄收合改用 transform、進度條改用 transform)本輪**沒有量到代價**,不提出改動,也不交 user 決定(沒有證據就不開題,M36)。

---

## 量法與對照組

### A. 全 story 閒置掃描(`sweep.mjs`)

- 每個 story:`iframe.html?id=…&viewMode=story` 載入 → 等 `#storybook-root *` → 靜置 0.8 秒 → 錄 0.7 秒 trace(`devtools.timeline`、`blink.animations`)。
- 記:主執行緒 Paint / Layout / UpdateLayoutTree 次數、RunTask 總時長、trace `Animation` 事件的 `compositeFailed`、`document.getAnimations()` 中無限循環且在跑的動畫、SVG SMIL 元素數。
- 三個分片平行跑,建置 = 本分支 `npm run build:lib`(exit 0)後 `storybook build`(exit 0)。
- **對照組(量具會分辨)**:CircularProgress 的 `animate-spin`、Skeleton 的 `animate-pulse` 都是無限動畫、只動 transform / opacity → 閒置 0.7 秒 Paint **0 次**;AgentPanel 的 SMIL 與 background-position 微光 → Paint **84–210 次**。同一支量具兩邊分得開。
- 已知限制:`compositeFailed` 只在動畫開始時記;閒置前就開始的無限動畫靠 Paint 次數判斷。

### B. 長清單 harness(`harness/main.tsx` + `measure-list.mjs` / `interleave.mjs`)

- Vite 建置,別名同 repo 根目錄 `vite.config.ts`,原始碼指向本分支;靜態站 `127.0.0.1`,每次 run 重開瀏覽器。
- 情境:300 個倉庫選項(「台北1 號倉 — 冷藏區」這類真實字串)。
  - `select`:DS `Select searchable`(= SelectMenu → Popover + cmdk + MenuItem);對照 `base` = 裸 Radix Popover + cmdk,列只有一個 `truncate` span。
  - `menu`:DS `DropdownMenu` 300 個 `DropdownMenuItem`;對照 `base` = 裸 Radix DropdownMenu,列只有一個 `truncate` span。
  - 流程:點觸發 → 等 300 列出現 + 0.5 秒 →(select 再打「高」篩成 30 列)→ Esc。
- 消融 `abl-notooltip`:只把 `item-anatomy.tsx` ItemContent 標題那一層 `<Tooltip><TooltipTrigger asChild>` 拿掉、span 與 `useTruncated` 照留(複本放在 repo 外,經 vite 別名替換;repo 檔案沒動)。
- 修正前後比較用 `interleave.mjs`:修前 / 修後 / 消融三個建置**每一輪輪流各跑一次**(ABAB),取中位數 —— 這台機器負載會變(load average 3–60),交錯跑才不會把負載變化算成程式差異。

---

## 全掃盤點表

「代價」= 使用者感受得到的那一種。「修 / 不修」的依據:skill Non-goals(10ms 以下不報)、本輪原則(只改效能做法、不改看得到的樣子)。

| 元件 | 問題 | 使用者感受得到的代價 | 修或不修(依據) |
|---|---|---|---|
| **Select / Combobox / SelectMenu / Command / DropdownMenu / ContextMenu / Menu**(共用 MenuItem + ItemContent),以及所有用截斷提示的地方(TruncatedText、Tag、Chip、DatePicker、Calendar 事件塊、Sidebar 收合列、DataTable 字串格與表頭) | 每一列標題都包一層截斷提示;修前壓住時也掛 Radix Trigger(PopperAnchor + 兩層 Slot,掛上時各 setState 一次)與 TooltipContent(Portal + Presence + DS 擺放 / 密度 / 錨點可見度 hook) | 300 列打開:修前 76–83ms、拿掉提示層 46–48ms | **修**(`components/Tooltip/tooltip.tsx`,見「修正」):修後 DropdownMenu 52.3ms、Select 57.6ms |
| Select / Combobox(cmdk 篩選) | 打字篩選 | 300 → 30 列:修後處理 10.5ms(修前 12.5、裸 cmdk 4.3) | 不修(差 < 10ms) |
| 浮層錨點可見度 `lib/overlay-anchor-visibility.ts:132-152` | 內容掛上的 ref 當下 `judge()` 讀 `getBoundingClientRect` / `clientWidth`,強制一次版面 | 300 列 Select 打開:`judge` 3 次共 7.1ms | 不修(< 10ms) |
| `hooks/use-truncated.ts:95-98` | 每個實例在 paint 後各排一個 rAF 與 `setTimeout(100)` 再量一次 | 300 列:FireAnimationFrame 305 次 2.4ms、TimerFire 301 次 1.9ms、`check` 600 次 2.3ms | 不修(< 10ms) |
| Tabs 行內動作 `components/Tabs/tabs.tsx:781-810` | window 捕獲階段的 scroll / resize 每次都 `setActionPos(新物件)` | 量到:長頁面捲動,每次捲動事件處理最多 1.13ms、整幀主執行緒最多約 3.7ms(CPU 4 倍,見「Tabs 行內動作捲動」) | 不修(< 10ms) |
| AgentPanel(`agent-panel-logo.tsx` SMIL、`agent-panel.css:11-36` 微光) | 招喚 / 思考狀態的品牌動態跑在主執行緒:SMIL 每幀改屬性、微光動 `background-position`(不能交給合成器) | 閒置 1 秒(task-assistant 範例):主執行緒 RunTask 共 90.4ms(約 1.5ms / 幀),其中 Paint 180 次 13.0ms、樣式 120 次 11.3ms、Layout 60 次 4.9ms;前 16 名沒有 JS 函式呼叫或 rAF 回呼 | 不修(每幀約 1.5ms,遠低於 16.7ms 一幀;動態是 user 定稿的品牌動態,改成合成器做法會改樣子)。範例本身就在招喚狀態(`agent-panel.stories.tsx:777` 初值 `'attract'`) |
| Chart | recharts 掛載動畫在主執行緒(靜置 0.8 秒時仍在動) | 只在掛載時;靜置 3.5 秒後 Paint 0 | 不修(不是常駐成本) |
| Select「首次打開載入中」 | 載入中轉圈 | 靜置後 0.7 秒樣式重算 42 次、主執行緒 16ms,Paint 0 | 不修(轉圈本身交給合成器) |
| Sidebar `components/Sidebar/sidebar.tsx:620`、`:896` | 收合 / 展開過渡 `width`、`padding` 200ms,主區每幀重排 | 本輪沒有在重頁面量 | 不修、不開題(沒有證據;改成 transform 會改內容移動的樣子,量到才交 user) |
| ProgressBar `components/ProgressBar/progress-bar.tsx:103-104` | 指示條 `transition-all` + `width` | 值變時 300ms 小元素重排 | 不修(元素小、只在值變時;改 transform 在小百分比時右端圓角形狀會變) |
| Carousel `components/Carousel/carousel.tsx:431` | 目前那顆點的寬度過渡 | 6px 小元素 150ms | 不修(代價可忽略,motion.spec.md 定的過渡) |
| Switch / Checkbox / RadioGroup / Slider `transition-all` / `transition-shadow` | 小控制項過渡 | 單一小元素 | 不修(代價可忽略) |
| `hooks/use-input-modality.ts:150-156` | document 捕獲階段 pointermove | 只記一個旗標 | 不修(檔內已改成惰性掛) |
| Avatar / Accordion / Notice / Command / TreeView 的 MutationObserver | 各自盯單一屬性或子樹 | 只在對應屬性變時 | 不修(未量到代價) |
| 其餘:Alert、AccountMenu、AppShell、AspectRatio、Badge、Breadcrumb、BulkActionBar、Button、Calendar、Chip、CircularProgress、Coachmark、DateGrid、DatePicker、DescriptionList、Empty、Field、FieldControlGroup、FileItem、FileUpload、FileViewer、HoverCard、InfoTooltip、InlineEdit、Input、LinkInput、NumberInput、OverflowIndicator、Pagination、PeoplePicker、Popover、ProfileCard、Rating、ScrollArea、SegmentedControl、SelectionControl、Separator、Sheet、Skeleton、SortableList、Steps、Tag、Textarea、TimePicker、Toast、Tooltip,以及 patterns(Action Bar、Item Anatomy、Header Anatomy、Horizontal Overflow、Overlay Surface、Resize Handle)與 tokens 範例 | 全掃閒置 0 次主執行緒重畫、沒有 compositeFailed;浮層進出場第一輪已修 | 無 | 無發現 |

---

## 長清單:修前量測數字

300 列,N=5 中位數,CPU 1 倍,headless。「點擊處理」= Event Timing 的 pointerdown / pointerup / click 中最長的處理時間;「主執行緒總忙碌」= 點擊到 Esc 關閉之間 RunTask 總和。

| 變體 | 點擊處理 ms | 篩選「高」處理 ms | 關閉 Esc 處理 ms | 主執行緒總忙碌 ms | 最長 task ms |
|---|---|---|---|---|---|
| DS Select(可搜尋)| 82.8 | 13.8 | <16* | 423.9 | 87.9 |
| DS Select,拿掉標題提示層(消融)| 48.0 | <16* | <16* | 262.5 | 52.8 |
| 裸 Radix Popover + cmdk | 24.2 | <16*(處理 4.3) | <16* | 115.6 | 30.0 |
| DS DropdownMenu | 76.5 | — | 41.6 | 356.2 | 81.5 |
| DS DropdownMenu,拿掉標題提示層(消融)| 47.1 | — | 27.9 | 257.8 | 51.2 |
| 裸 Radix DropdownMenu | 29.2 | — | 24.8 | 156.2 | 34.3 |

\* Event Timing 的觀察門檻是 16ms;沒有記錄 = 這次沒觀察到 ≥ 16ms 的事件,不是 0(M37 第八種形狀)。原始五次值:DS DropdownMenu 76.5 / 78.1 / 73.8 / 71.1 / 81.6;消融 50.2 / 50.8 / 47.1 / 46.0 / 45.4;裸 29.2 / 28.5 / 46.3 / 28.8 / 29.6(`final-list.txt`)。

- **對照組(量具會紅)**:同一支量具在裸底層量到 24.2–29.2ms、在 DS 量到 76.5–82.8ms,拿掉提示層落在中間(47.1–48.0ms) —— 量具分得出三種情況,不是只量到雜訊。
- **剖析**(`trace-breakdown.mjs` 存下的 `trace-ds-select.json`,DS select 300,一次打開 + 打字):click 的 EventDispatch 66.9ms;匿名 FunctionCall(React 同步重繪)23 次共 58.1ms;樣式重算 34 次 13.4ms + Layout 17 次 5.9ms = 19.3ms,不是主因;CPU profile 裡 `getBoundingClientRect` 自身 11–13ms,在 `judge` / `anchorOf` 底下。主因是**每一列掛的元件數**。
- 重繪次數:用 DevTools hook 數 commit 裡帶 PerformedWork 旗標的元件,掛上之後幾次 commit 的計數**不可靠**(React 沒碰到的子樹保留舊旗標),所以本檔不引用重繪次數;改直接量 Radix Tooltip 的 `setTrigger` 呼叫次數(複本加計數器):300 列打開 300 次、0 次傳 null —— 沒有 ref 反覆掛卸。

---

## 修正:壓住的截斷提示少掛元件(`components/Tooltip/tooltip.tsx`)

### 做法

- 「從一開始就壓住」= `open === false` 而且沒有 `onOpenChange`(同檔既有的 `TooltipSuppressedContext` 定義;沒有人能因為這次互動把它打開)。這種提示**先不掛** Radix Trigger 與 TooltipContent;第一次不再壓住(例:字變成被截斷)起兩樣都掛上、之後一直掛著,之後的開關與關閉動畫跟修前走同一條路。
- 包著字的 span 一直由 `TooltipTrigger` 裡**同一個** `TriggerElement` 畫(位置與元件型別從不改變 → span 永不重掛,`truncated-text.spec.md:40-42` 要守的就是這件事)。Radix Trigger 改掛在 span 的**旁邊**(`TriggerBridge`,不畫任何 DOM),它算出的 props 與 ref 原樣轉給同一個 span。
- 壓住時 span 拿到的跟修前 Radix 在壓住時交給它的一樣:`data-state="closed"`、consumer 的屬性與 `aria-describedby`、consumer 與本元件的 handler,以及一個空的 `onClick`(修前 Radix 一定交 onClick,React 因此在元素上掛 onclick,Chromium 的讀屏樹把它當成可點的節點;少了它讀屏樹每列會少一個節點 —— 第一版漏了,被下面的讀屏樹比對抓到後補上)。
- 壓住時不呼叫 `hideFromRadixOpen` / `treatTouchAsHover`:沒有 Radix 讀那一次,改掉的 `defaultPrevented` 會被往上冒泡的下一個 handler(例:選單項的滑過)讀到。
- Radix Tooltip Root 照舊一直掛(它是 TooltipTrigger / TooltipContent 的祖先,換掉就會讓 span 重掛)。
- `TooltipContent` 帶 `forceMount`:本元件的 Portal 沒帶 forceMount,關著時修前本來就不掛內容;修前修後實測相同(`force-parity.mjs`:內容 0 個、觸發點屬性相同、畫面 0 像素差)。

### 第二輪規格核對必修 1、2:兩種停不下來的重繪(2026-12-13 修)

7f4219c2 那一版的轉接(`TriggerBridge` 每次重繪都在 layout effect 把 Radix 給的 props 交給 `TooltipTrigger`,判成不同才 `setRelayed`)有兩種情況停不下來:React 報「Maximum update depth exceeded」、整棵樹卸掉、觸發點消失。修前(e39736fe)兩種都正常。兩種都是「轉接沒變就不更新」這條沒守住,症狀在不同層:

| | 情境 | 根因(M12 三問:要守的、症狀在哪一層、修在哪一層) | 修法(`tooltip.tsx`) |
|---|---|---|---|
| 必修 1 | 傳 `style` 給 `TooltipTrigger`(一般模式與 StrictMode 都會) | 要守的:同一組 props 轉接一次就停。症狀在比對:7f4219c2 用 `Object.is` 逐鍵比,而 Radix Trigger 外層的 `PopperAnchor` 以 Slot 合併 props,每次重繪都產生新的 style 物件(`@radix-ui/react-slot` 1.5.3 `dist/index.mjs:96-97`,`{ ...slotPropValue, ...childPropValue }`)→ 永遠判成變了 → 重繪 → 再轉接。修在比對的判準本身 | `sameRelayValue`:跟 React 更新 DOM 同一個判法 —— 一層的純物件(style)逐鍵比,其餘比身分 |
| 必修 2 | StrictMode 下從壓住(`open={false}`、沒有 `onOpenChange`)直接變 `open={true}`(`tooltip.spec.md`「受控開關」的受控用法) | 插 log 追到 React 的更新佇列:壓住解除後 Radix Trigger 與 `TriggerBridge` 才掛上;StrictMode 為新掛上的元件重跑 layout effect 是在 passive effect 階段做的(`react-dom` 18.3.1 `cjs/react-dom.development.js:27095` `commitDoubleInvokeEffectsInDEV(root.current, true)`,在 `flushPassiveEffectsImpl` 裡;那一段的更新優先序降成 Default,`:27016`)。重跑那一次轉接送出的更新,優先序比之後 layout effect 送出的(同步)低 → 同步的那幾次重繪都**跳過**它,並把排在它後面的更新留在佇列、每次從舊的 base 重放(`updateReducer`,`:15748` 起的 `isSubsetOfLanes` 分支)。7f4219c2 的轉接用 updater 函式(`prev => 相同 ? prev : { attrs, handlerKeys }`),每次重放都從舊值算起、回傳**新物件** → state 又變 → 重繪 → `TriggerBridge` 再轉接 → 又一個同步更新 → 停不下來(log 實測:同一批更新每次重繪都從 `data-radix-popper-side=undefined` 重放,到 React 上限都不收斂)。症狀在 React 佇列層;根在「沒變就不更新」寫在會被重放的 updater 裡 | 送出前判:跟**上一次送出的值**(`lastRelayed` ref)比,不同才 `setRelayed(值)`,不用 updater。交值的更新不論重放幾次結果都是同一個物件,state 身分收斂 |

- 因果對照(探針,不進 repo):只把 StrictMode 重跑那一次的送出拿掉、其餘照 7f4219c2 → 迴圈消失、0 個例外;照 7f4219c2 原樣 → 3 個例外。證明是那一次低優先序更新造成的重放,不是別的轉接。
- 修前修後對照:用核對者的探針(10 個情境 × 一般模式 / StrictMode = 20 組,比觸發點屬性、提示文字、提示位置與大小、焦點、ref、例外與事件紀錄;commit 數不比),修前(e39736fe)對修後(本次)**20 組全部相同**;同一支探針對 7f4219c2 → 五組不同,都是例外 + 樹卸掉:`style`(一開始就活的觸發點傳 style)與 `style-supp`(壓住後變活的觸發點傳 style)各兩種模式(= 必修 1)、`prog` 的 StrictMode(= 必修 2);其餘 15 組相同。原始輸出在交接資料夾 `component-perf/out/probe-e39736fe-vs-fix-all.txt`、`probe-e39736fe-vs-7f4219c2-all.txt`。
- CI 防線(擴既有、不新建工具):`scripts/gates/browser/overlay-placement-invariant.mjs` 加 T 列 —— 它本來就把 DS 原始碼打包進空白頁、量 Tooltip。另打包一支 **React 開發版**的小 harness(StrictMode 的 effect 重跑只在開發版;只在本閘用 `depEnv` 把 react / react-dom / scheduler 換成開發版,共用的 `ds-source-harness.mjs` 不動),一般模式與 StrictMode 各掛一次:`T-trigger-style`(必修 1;掛的是一開始就活的觸發點,壓住後變活的那一種走同一段比對、同一個根因,由探針 `style-supp` 比過)、`T-suppressed-open`(必修 2)、對照列 `C-trigger-strict-dev`(StrictMode 那一掛的掛載 effect 跑 2 次 —— 證明真的是開發版,否則必修 2 那列的綠燈是零證據)。`--selftest` 加兩個根因突變:`tooltip-relay-style-identity`(比對改回比身分)只紅 `T-trigger-style`、`tooltip-relay-updater-replay`(改回 updater)只紅 `T-suppressed-open`。兩面對照:`--root=` 指到 7f4219c2 的樹 → `T-trigger-style`、`T-suppressed-open` 兩列紅、其餘 29 列綠(必修 2 只在 StrictMode 那一掛紅、一般模式那一掛綠,與探針一致);現行原始碼 31 列全綠;e39736fe(BL-481 之前)的樹 31 列全綠;`--selftest` 15 個根因突變各自剛好紅該紅的列、契約 28 條全被覆蓋、exit 0(本機 2 分 15 秒,機器負載高;T 列等提示出現的上限用全閘既有的 `WAIT_CAP_MS`,不另設門檻 ——第一版另寫了 3 秒的常數,被 `gate-reachability-invariant.mjs` 抓到「新增沒有出處的門檻」,改掉後該閘 exit 0)。輸出在交接資料夾 `component-perf/out/overlay-placement-T-*.txt`。

### 量測(修前 / 修後 / 拿掉提示層,同一台機器交錯量測)

| 情境 | 修前 | 修後 | 拿掉提示層(消融) | 修後 − 消融 | 目標 |
|---|---|---|---|---|---|
| 300 列 DropdownMenu 點擊處理(15 輪中位數,負載 3–14) | 76.0ms | **52.3ms** | 46.2ms | +6.1ms | ≤ 52.1ms(消融 47.1 + 5) |
| 同上,只取負載低的前 11 輪 | 76.0 附近 | 51.8ms | 46.1ms | +5.7ms | 同上 |
| 300 列 Select 點擊處理(15 輪中位數) | 75.7ms | **57.6ms** | 47.7ms | +9.9ms | ≤ 53.0ms(消融 48.0 + 5) |
| 同上,只取負載低的前 11 輪 | — | 53.9ms | 46.6ms | +7.3ms | 同上 |
| 300 列 DropdownMenu 關閉 Esc 處理 | 44.2ms | 34.3ms | 32.4ms | +1.9ms | — |
| 300 列 Select 篩選「高」處理 | 12.5ms | 10.5ms | <16* | — | — |
| 300 列 DropdownMenu,負載重(load 約 60)5 輪 | 115.8ms | 83.2ms | 73.3ms | +9.9ms | — |
| 300 列 Select,負載重 5 輪 | 116.3ms | 87.1ms | 74.7ms | +12.4ms | — |
| 最後一版程式(預設值兩層都寫)再量 15 輪,只取機器安靜那一群† DropdownMenu | 71.5ms | 52.7ms | 45.7ms | +7.0ms | 同上 |
| 同上 Select | 70.4ms | 52.3ms | 46.5ms | +5.8ms | 同上 |
| 必修 1、2 修好後,同量法再量 15 輪 × 兩趟(負載 7–11)‡ DropdownMenu | 100.1 / 93.5ms | 72.1 / 65.8ms | 64.9 / 57.9ms | +7.2 / +7.9ms | — |
| 同上 Select | 101.1 / 100.7ms | 77.0 / 74.5ms | 62.5 / 62.9ms | +14.5 / +11.6ms | — |
| 全部截斷(列寬強制 110px)10 輪,必修 1、2 修好後:DropdownMenu 打開 / Esc 關閉 | 92.4 / 50.3ms | 68.0 / 51.7ms | — | — | — |
| 同上 Select 打開 / Esc 關閉 | 96.1 / 59.0ms | 64.7 / 62.5ms | — | — | — |

† 這一輪機器有兩種狀態:三個建置都會整批慢約 18ms(修前 70 ↔ 88、消融 45 ↔ 63),跟建置無關,所以整體中位數不能拿來比(DropdownMenu 修後 53.4、Select 52.7、消融 61.9 / 51.5)。表中每個建置只取離自己最低值 10ms 以內的那幾輪(6–10 輪)再取中位數;原始逐輪數字在交接資料夾 `component-perf/out/interleave-fixG-15.txt`、`interleave-fixG-9.txt`。最後一版的修前修後 DOM、讀屏樹、提示出現時機與位置也重比過一次,結果相同。

‡ 兩趟都遇到機器負載高(1 分鐘負載 7–11):三個建置整批變慢,修前 93–101ms(安靜時 70–76),絕對值不能跟上面幾列比、也不能拿來對目標。看比例:提示層剩下的成本 =(修後 − 消融)÷(修前 − 消融),DropdownMenu 兩趟 20% / 22%、Select 38% / 31%,與必修 1、2 修之前(第一列:DropdownMenu 6.1 ÷ 29.8 = 20%、Select 9.9 ÷ 28.0 = 35%)同一水準。程式面:必修 1、2 改的是轉接(`sameRelayValue`、`lastRelayed`),轉接只在提示活著(Radix Trigger 掛上)時才跑;長清單打開時沒截斷的列都是壓住的、不掛 `TriggerBridge`,打開這條路執行的程式沒有變。全部截斷那兩列:打開變快(每列不再先掛再判),Esc 關閉 DropdownMenu +1.4ms、Select +3.5ms(全部截斷時每一列的提示都是活的,關閉時多卸 Radix Trigger 與內容);核對者先前 5 輪量到 Select +12ms 沒有重現。原始逐輪數字:`component-perf/out/interleave-fixH-15-loaded.txt`、`interleave-fixH-15-loaded-2.txt`、`narrow110-origE-fixG-fixH-10.txt`(origE = 修前建置、fixG = 7f4219c2、fixH = 本次;fixG 那一欄同一輪:DropdownMenu 67.1 / 52.8ms、Select 71.7 / 64.4ms)。

- **對照組**:「修前」就是拿掉修正的同一份程式(`harness/dist`,分支修正前的建置),同一輪交錯量到 76.0 / 75.7ms,跟本輪最早的修前數字(76.5 / 82.8ms)同一水準 —— 量具在修正拿掉時會回到修前的數字。
- **結果**:提示層的成本(修前 − 消融)DropdownMenu 少掉約八成(29.8 → 6.1ms)、Select 少掉約六成五到七成五(28.0 → 7.3–9.9ms)。DropdownMenu 落在目標邊上(52.3 對 52.1),**Select 沒有穩定達到目標**(53.9–57.6 對 53.0;最後一版在機器安靜時量到 52.3,絕對值在 53.0 之內,但比同一輪的消融多 5.8ms,超過「消融 + 5」的允許量)。
- **剩下的差距是什麼**:每列一直要掛著的 Radix Tooltip Root(`useControllableState`、Popper Root、兩個 useState、useId、一個 effect)與本元件根的 Provider。Select 剩得比 DropdownMenu 多,是因為 cmdk 在打開時會讓每一列多重繪幾次,每次都經過這幾層。
- **試過、沒用、已撤回**:把本元件根的四個 context 併成一個(每列少三層 Provider)—— 交錯量測 9 輪 68.4 → 67.4ms,在雜訊內,撤回不留。
- **要再往下只剩一條路**:Radix Root 也改成「壓住時不掛」。它是 span 的祖先,要做到 span 不重掛,就得把 Radix Root 搬到 span 的旁邊,再把 consumer 寫在 `<Tooltip>` 裡的 `TooltipContent`(含它的 children)轉到 Root 底下去畫。代價:consumer 在 `<Tooltip>` 與 `TooltipContent` 之間包的 context(主題、密度、表單)內容會讀不到,這是對外行為改變,規模與風險都超出這一包,沒有做。

### 修前修後相同的證據(`parity.mjs`、`frames.mjs`、`force-parity.mjs`)

| 檢查 | 怎麼量 | 結果 |
|---|---|---|
| 每列 DOM 屬性 | 60 列 `[role=menuitem]` / `[role=option]` 的 outerHTML(只把 Radix 產生的 id 正規化) | DropdownMenu 60 列、Select 60 列:0 列不同 |
| 讀屏樹 | CDP `Accessibility.getFullAXTree`(非 ignored 節點的 role / name / 屬性) | DropdownMenu 433 個節點、Select 439 個節點:0 個不同(只有網址列的 port 不同)。第一版少了 60 個 generic 節點 → 補空 onClick 後相同 |
| 打開畫面 | 選單打開、靜置後整頁截圖逐像素(threshold 0) | 0 像素差(寬 110px 全部截斷、寬 400px 全部沒截斷,兩個情境) |
| 截斷時滑過出提示(Select) | 滑過第一個被截斷的標題,量多久出現 `role=tooltip` | 修前 517ms、修後 519ms(最後一版再量一次 513 / 509ms;輪詢間隔 16ms);提示文字相同;提示開著時整頁截圖 0 像素差(位置與外觀相同);開著時 span 屬性(`data-state=delayed-open aria-describedby=…`)相同 |
| 截斷時滑過(DropdownMenu) | 同上 | 修前修後都不出提示(選單列內層 `pointer-events-none`,指標到不了 span;兩邊相同) |
| 進場逐幀 | 動畫播放速度設 0,把進場動畫拉到 0 / 25 / 50 / 75 / 100 / 150 / 200ms 各截一張 | 7 張全部 0 像素差 |
| 出場逐幀 | 同上 | 7 張中 6 張 0;75ms 那張 1005 像素差,位置在清單右緣 x 303–309、y 66–212 —— 是清單捲軸(50ms 時兩邊都是灰 217、100ms 時兩邊都是白 255,75ms 修前已白、修後還灰),滑鼠離開後捲軸消失的時刻差不到 25ms,不在提示上。出場時 CDP 沒抓到動畫(兩邊都 0 個),截圖是真實時間 |
| 沒截斷不出提示 | 寬 400px(全部沒截斷)滑過第一列 1.5 秒;同時比每列 DOM、讀屏樹、整頁像素 | 兩個情境修前修後都沒有 `role=tooltip`、span 屬性 `data-state=closed` 相同;DOM 0 列不同、讀屏樹(253 / 259 個節點)0 個不同、0 像素差 |
| 鍵盤移動經過截斷的列 | 截斷(寬 110px)後用 ArrowDown 移 3 列,每列等 1.2 秒 | 兩個情境修前修後都不出提示,焦點落在同一列、選單位置相同 |
| forceMount | 壓住的提示內容帶 forceMount | 修前修後都不掛內容,0 像素差 |
| 必修 1、2 的情境與其餘受控用法(第二輪規格核對後加) | 核對者的探針:傳 `style`(一開始就活的 / 壓住後變活的)、壓住後直接變 `open={true}`、晚到的 `onOpenChange`、ref、壓住時鍵盤進出、讀屏描述、點擊、非受控、壓住後補 handler 共 10 個情境 × 一般模式 / StrictMode,比觸發點屬性、提示文字、提示位置與大小、焦點、ref、例外與事件紀錄(commit 數不比) | 修前(e39736fe)對修後 20 組全部相同。7f4219c2 有 5 組不同(傳 `style` 的兩個情境 × 兩種模式、壓住後直接變 `open={true}` 的 StrictMode:都是例外 + 樹卸掉),本次已修 |

- 型別:`npm run build:lib` exit 0。
- 預設值:`TooltipContent` 的六個預設值(side / align / sideOffset / avoidCollisions / collisionPadding / hideWhenDetached)兩層都寫、讀同一組 overlay-geometry 常數 —— 對外的 `TooltipContent` 給 `public-surface-invariant.mjs` 讀(第一版只寫在內層,被它抓到「預設不見了」6 筆),交給 Radix Content 的 `TooltipContentImpl` 給 `overlay-placement-ssot-invariant.mjs` P1 驗(第二版只寫在外層,被它抓到 4 筆「讀到沒有預設值的參數」);現在兩支閘與 `--selftest` 都綠,`build:lib` exit 0。
- 本機檢查兩項非程式紅:① `release-notes-coverage` 指 tooltip.tsx 漏登記 —— 帳本那條還在草稿(共用檔只交草稿),在套了草稿的複本上重跑為 0;② `Dogfood prepublish` 的 `npm pack` 在沙箱裡讀寫 `~/.npm/_cacache` 被擋(EPERM),改用可寫的暫存快取重跑 exit 0。
- 本機檢查照 `ci-steps-for-changes.mjs --run` 在最後一個 commit 跑(收據放在草稿 `localChecks`):非瀏覽器步驟全跑;瀏覽器步驟只跑腳本改到的那支(`overlay-placement-invariant.mjs --selftest`),其餘照 work-process.md 由 CI 判。7f4219c2 那一版另用當時建的 Storybook 手動跑過 `npm run test:open-close-motion`(含 N0 與 Tooltip 進退場):現況綠、對照組會紅;必修 1、2 只改轉接(提示活著才跑),這支沒有重建 Storybook 再跑,由 CI 判。必修 1、2 修好後另手動跑:`overlay-placement-invariant.mjs` 現行 / `--root` 7f4219c2 / `--root` e39736fe / `--selftest`(結果見「第二輪規格核對必修 1、2」)、`public-surface-invariant.mjs` 與 `overlay-placement-ssot-invariant.mjs` exit 0、`npm run build:lib` exit 0。

### 影響範圍

`tooltip.tsx` 是所有提示的共用元件。行為改變只在「從一開始就壓住」的提示上,而那些提示畫面上本來就沒有內容。用到這條路的:`patterns/element-anatomy/truncated-text.tsx:52`、`item-anatomy.tsx:452 / :676 / :686`、`components/Chip/chip.tsx:163`、`components/Calendar/calendar-event-piece.tsx:353 / :396`、`components/DatePicker/date-picker.tsx:823 / :1555 / :1586`、`components/Sidebar/sidebar.tsx:1945`,以及 DataTable 每一個字串 / 數字格與表頭(`components/DataTable/data-table.tsx:4296`、`:5400` 走 `TruncatedText`)。

---

## Tabs 行內動作捲動(`components/Tabs/tabs.tsx:781-810`)

- 量法(`tabs-scroll.mjs`):Storybook 範例底下墊高 6000px,每幀捲 50px、捲 60 次;CDP Tracing 記主執行緒 RunTask、scroll 事件派送(EventDispatch)、FunctionCall;CPU 4 倍;每個範例 3 次取中位數。
- 對照組:同一支量具跑「沒有行內動作」的範例。

| 範例 | 行內動作數 | 60 次捲動主執行緒 RunTask | scroll 派送合計 | 單次 scroll 派送最長 | FunctionCall |
|---|---|---|---|---|---|
| Tabs「帶後綴」 | 1 | 223.4ms | 16.9ms | 1.02ms(3 次最多 1.13) | 72.5ms |
| Tabs「預設」(對照,沒有行內動作) | 0 | 84.7ms | 6.7ms | 0.60ms | 11.6ms |
| ContextMenu「檢視分頁」 | 3 | 119.6ms | 7.7ms | 0.90ms | 41.0ms |

- 量具分得出有沒有行內動作(scroll 派送 16.9 對 6.7ms、FunctionCall 72.5 對 11.6ms)。
- 最壞情況把整幀主執行緒都算給行內動作:223.4ms / 60 幀 ≈ 3.7ms / 幀;單次 scroll 事件處理最長 1.13ms。都在 10ms 以下 → **不修**。
- 已知限制:這次 trace 在選定的主執行緒上沒有記到 Layout 事件(0),所以用 RunTask 整幀總和當上限,不單獨引用版面時間。

---

## 長清單虛擬化(只研究,不改程式)

### 量測(修正後的程式,CPU 4 倍,N=3 中位數,負載 3–4)

| 情境 | DS 打開點擊處理 | 裸底層打開 | DS 篩選「高」 | 裸底層篩選 | DS 關閉 Esc | 裸底層關閉 |
|---|---|---|---|---|---|---|
| DropdownMenu 1000 列 | 500.1ms | 258.8ms | — | — | 405.5ms | 106.0ms |
| DropdownMenu 3000 列 | 1379.4ms | 692.2ms | — | — | 1205.8ms | 285.8ms |
| Select 1000 列 | 494.9ms | 170.1ms | 143.6ms | 39.5ms | 49.1ms | 23.9ms |
| Select 3000 列 | 1472.8ms | 460.6ms | 977.2ms | 137.6ms | <16* | 63.8ms |

- 裸底層(Radix DropdownMenu、cmdk)在 3000 列 CPU 4 倍也要 0.46–0.69 秒:就算 DS 每列跟裸底層一樣輕,這個列數的打開仍超過 100ms,只有不把全部列放進 DOM(虛擬化)才會降下來。cmdk README 自己寫的上限也在這裡:「Good performance up to 2,000-3,000 items」。

### 四家的預設與門檻(一手來源)

| 系統 | 預設 | 門檻 / 介面 | 出處 |
|---|---|---|---|
| Ant Design Select | **預設開**:`virtual` 預設 `true`(「Disable virtual scroll when set to false」),`listHeight` 預設 256 | 沒有列數門檻,一律虛擬 | [select/index.en-US.md](https://raw.githubusercontent.com/ant-design/ant-design/master/components/select/index.en-US.md)(API 表 `virtual`、`listHeight` 列) |
| MUI Autocomplete | 不虛擬化 | 文件示範「Search within 10,000 randomly generated options」,用 react-window 自己接 | [autocomplete.md「Virtualization」](https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/autocomplete/autocomplete.md) |
| React Aria | 不虛擬化 | 選用:把 ListBox / GridList / Table 包進 `<Virtualizer>`,「only rendering visible items to the DOM」 | [react-aria.adobe.com/Virtualizer](https://react-aria.adobe.com/Virtualizer) |
| cmdk | 不虛擬化 | 「Virtualization? No. Good performance up to 2,000-3,000 items」 | [cmdk README](https://raw.githubusercontent.com/pacocoursey/cmdk/main/README.md) |

### 虛擬化會改到的行為

| 行為 | 現在(全部列在 DOM) | 虛擬化之後 | 出處 |
|---|---|---|---|
| 鍵盤 Home / End(Select / Command) | cmdk 用 `querySelectorAll('[cmdk-item=""]:not([aria-disabled="true"])')` 找第一 / 最後一個,全部列都在 → 跳到真正的第一 / 最後一列 | 只找得到已畫出來的列;要跳到真正的頭尾得自己接虛擬清單的捲動 | [cmdk src/index.tsx](https://raw.githubusercontent.com/pacocoursey/cmdk/main/cmdk/src/index.tsx)(`case 'Home'` → `updateSelectedToIndex(0)`、`getValidItems()`) |
| 鍵盤 Home / End(DropdownMenu) | Radix Menu 從已掛上的項目集合找頭尾 | 同上,只到已畫出來的列 | 本 repo 安裝的 `@radix-ui/react-menu` 2.2.4 `dist/index.mjs:354-358`(`FIRST_LAST_KEYS`、`getItems()`) |
| 讀屏的「第幾項、共幾項」 | 瀏覽器從 DOM 算;WAI-ARIA 1.2:`aria-setsize` / `aria-posinset`「Not required if all elements in the set are present in the DOM」 | 每列要自己標 `aria-setsize` / `aria-posinset`,不然讀屏念的是「共 20 項」而不是「共 3000 項」 | [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/) |
| 瀏覽器頁內搜尋(⌘F) | 找得到清單裡任何一列的字 | 找不到沒畫出來的列 | —(虛擬化的定義:只畫看得見的列) |

### 判定

三項行為都會變 → **屬 user 決定**(scope product-ui-ux-decision,AGENTS.md#canonical-decision-authority)。要決定的是:

- 要不要虛擬化,以及「預設開」(Ant)或「超過 N 列才開」或「consumer 自己開」(MUI / React Aria / cmdk)。
- 數字依據:300 列修正後 52–58ms(CPU 1 倍);1000 列 CPU 4 倍 0.5 秒、3000 列 1.4–1.5 秒;裸底層 3000 列 CPU 4 倍也要 0.46–0.69 秒。
- 若要虛擬化,Home / End 要接虛擬清單、每列要補 `aria-setsize` / `aria-posinset`,頁內搜尋找不到沒畫出來的列是無法補的取捨。

### 做成之後:開與不開的實測時間(2026-12-22,BL-505)

user 選的是「使用端自己開」:Select / Combobox / DropdownMenu 收 `virtualScroll`,預設不開(`packages/design-system/src/components/SelectMenu/select-menu.spec.md`「長清單只畫看得到的列(`virtualScroll`)」)。

量法:DS 原始碼直接打包(`scripts/lib/ds-source-harness.mjs`,React 正式版),同一頁只差 `virtualScroll` 開或不開,交錯跑 3 輪取中位數;CPU 降速 4 倍;數字 = 那一下操作的事件處理時間(Event Timing `processingEnd − processingStart` 相加)。
量的時候機器同時有別的工作,1 分鐘負載 8–17(上面那張研究表是 3–4),所以**只能同列比開與不開,不能跟上面那張表比絕對值**。

| 情境 | DOM 裡的列(不開 / 開) | 打開(不開 / 開) | 篩選「高」(不開 / 開) | Esc 關閉(不開 / 開) |
|---|---|---|---|---|
| DropdownMenu 1000 列 | 1000 / 36 | 2468.7 / 528.4ms | — | 1374.3 / 130.3ms |
| DropdownMenu 3000 列 | 3000 / 37 | 5005.2 / 438.8ms | — | 3761.1 / 175.8ms |
| Select 1000 列 | 1000 / 23 | 2190.6 / 409.3ms | 609.4 / 157.8ms | 497.4 / 187.7ms |
| Select 3000 列 | 3000 / 24 | 4521.7 / 348.1ms | 2551.8 / 105.4ms | 1231.2 / 84.6ms |
| Combobox 1000 列 | 1000 / 23 | 2024.3 / 475.0ms | 1118.7 / 178.4ms | 734.3 / 171.2ms |
| Combobox 3000 列 | 3000 / 24 | 5818.0 / 582.0ms | 2787.3 / 309.7ms | 2290.5 / 185.4ms |

- 開了之後打開的時間不再隨列數變長(1000 與 3000 列同一級),不開則隨列數等比變長。
- 同一趟用鍵盤走過 End / Home / ↑ / 打字跳到 / 滾輪 / 直接改捲動位置,開與不開停在同一列、看得到的範圍沒有空白。頁內搜尋找不到沒畫出來的列仍是取捨,寫在規格裡。

### 合回點 CI 讀回:鍵盤焦點的提示是空的(2026-12-15 修)

0.1.0-beta.165 合回點 CI(PR #195 head 26897a96,run 49411655405)唯一的紅:`scripts/gates/browser/action-bar-toolbar-invariant.mjs` F2 —— 工具列第 0 顆「匯出」450px 握著鍵盤焦點、縮到 449px 收成只剩圖示,焦點還在它身上,提示卻是空的(應念「匯出」)。main 17543fe9 同一格綠。

| M12 三問 | 答 |
|---|---|
| 要守的(root invariant) | 提示活著的觸發點,從它出現在 DOM 的那一個 commit 起,身上就要帶著 Radix 的事件 handler —— 任何送到它身上的事件(含那一個 commit 裡同步送來的焦點)都要到得了 Radix。 |
| 症狀在哪一層 | 看到的是工具列(F2),成因在 Tooltip 觸發點的轉接層。0b7e37f6 讓**所有**觸發點都經 `TriggerBridge` 轉接:Radix 的 props 在 TriggerBridge 的 layout effect 才交回、下一次重繪才接到 span 上;span 掛上的那一個 commit 裡,span 身上只有「壓住時」那一組 handler、沒有 Radix 的 `onFocus`。收成只剩圖示時 Button 換成包 Tooltip 的新元素,`hooks/use-overflow-items.ts` 在新元素的 ref 掛上當下 `el.focus()`(ref 在 layout 階段接上,早於排在它後面的 TriggerBridge 的 layout effect)→ 這一次 focus 送到 span 時 Radix 收不到,`context.onOpen()` 沒被呼叫。不是「只有指標會觸發掛載」:Button 的提示沒有壓住、Radix 觸發點有掛,只是 handler 晚一次重繪才到;滑過是在轉接收斂之後才發生,所以照常開。 |
| 修在哪一層 | 根層:改「轉接什麼時候用」。掛上時提示就活著(沒壓住,或壓住後放開過)的觸發點,照修前由 Radix 以 asChild 直接包在 span 外面,第一個 commit 就帶著 handler(`mountedLive`,掛上時決定一次、整個生命週期不換,換了 span 會重掛);轉接只留給掛上時壓住的觸發點 —— 長清單的截斷提示就是這一種,減重照舊。不在 use-overflow-items 延後聚焦、也不在 Button 補 handler(那是表面)。 |

- 兩面證據(都是同一個工作樹、只差 `tooltip.tsx`):
  - `npm run test:action-bar-toolbar-scan`:83af2bcb 版 exit 1(F2 紅,合回點 CI 與本機各一次,記在 BL-481 evidence)→ 本次修後 exit 0(F2「第 0 顆『匯出』:450px 握焦點 → 449px 焦點在 0(字「」、Tooltip「匯出」)」)。
  - `scripts/gates/browser/overlay-placement-invariant.mjs` 新增 **T-focus-on-mount**(擴既有閘的 T 列,不另開閘):照 use-overflow-items 的時點,舊元素卸下時握著焦點、新元素的 ref 掛上當下還焦點,一般模式與 StrictMode 各一掛;程式聚焦不是 `:focus-visible` 算儀器失效。`--root=` 指到 83af2bcb 的樹 → 只有 T-focus-on-mount 紅(兩掛都是「焦點在觸發點上、提示沒開、沒有例外」,與 F2 同一個症狀),其餘 30 列綠;修後全綠。
  - T-trigger-style 另加「掛上時壓住、放開後才掛 Radix」那一型(修後掛上時就活著的觸發點不走轉接,63770f61 的 style 比對只在這一型跑得到);`--selftest` 加突變 `tooltip-live-at-mount-relayed`(把 `mountedLive` 釘成 false = 83af2bcb 的寫法)→ 只紅 T-focus-on-mount。`--selftest` 全跑 exit 0:16 個突變各自剛好紅該紅的列、契約 29 條全被覆蓋、對照列全程綠;63770f61 的兩個突變照樣紅 —— `tooltip-relay-style-identity` 紅在「壓住後放開」那一型(一般模式與 StrictMode 都「Maximum update depth exceeded」、觸發點消失),`tooltip-relay-updater-replay` 紅在 T-suppressed-open 的 StrictMode 那一掛。原始輸出:交接資料夾 `component-perf/out/overlay-placement-T-focus-83af2bcb.txt`、`overlay-placement-selftest-165fix.txt`、`action-bar-toolbar-scan-165fix.txt`。
- 已知剩下的(AI 推導、未另量):掛上時壓住的觸發點**放開的那一個 commit** 裡,span 身上仍是壓住時那一組 handler;那一刻同步送到 span 的事件 Radix 收不到。截斷提示放開是量到字被截斷之後的另一次更新,span 早已掛著、那一個 commit 不會有新的聚焦,所以沒有看得到的情境;要是之後出現,同一個 T 列加一型即可抓到。

#### 修後重量(同量法:長清單 harness + `interleave.mjs`,15 輪交錯,CPU 1 倍,2026-12-15 負載 1.1–2.4)

四個建置每一輪輪流各跑一次,只差 `tooltip.tsx`(其餘原始碼都是本次工作樹):**main** = main 17543fe9 的 tooltip.tsx(BL-481 之前)、**83af2bcb** = 合回點那一版(轉接給所有觸發點)、**本次** = 修鍵盤焦點之後、**消融** = 本次再拿掉 item-anatomy 標題那一層提示。這一輪機器同樣整批忽快忽慢約 18–20ms(四個建置都一樣),照上一節 † 的取法,每個建置只取離自己最低值 10ms 以內的輪次(6–9 輪)取中位數;15 輪整體中位數一併列出。原始逐輪數字:交接資料夾 `component-perf/out/interleave-165fix-15.txt`。

| 300 列點擊處理 | main | 83af2bcb | **本次** | 消融 | 本次 − 消融 | 提示層剩下的成本(本次 − 消融)÷(main − 消融) |
|---|---|---|---|---|---|---|
| DropdownMenu(安靜那一群) | 70.6ms | 50.6ms | **51.6ms** | 45.5ms | +6.1ms | 24%(83af2bcb 20%) |
| DropdownMenu(15 輪整體) | 89.1ms | 67.4ms | 55.3ms | 46.3ms | — | — |
| Select(安靜那一群) | 68.7ms | 52.0ms | **52.4ms** | 45.7ms | +6.7ms | 29%(83af2bcb 27%) |
| Select(15 輪整體) | 85.8ms | 68.7ms | 63.7ms | 62.4ms | — | — |

- 長清單的改善還在:對 main,DropdownMenu 70.6 → 51.6ms、Select 68.7 → 52.4ms;本次與 83af2bcb 相差 1.0 / 0.4ms,在這台機器的輪間差之內。程式面也是這樣:長清單打開時沒截斷的列都是掛上時壓住的,走的仍是轉接那一條,本次沒改到它;改的只有「掛上時就活著」的觸發點(回到 main 的寫法)。
- 對照組:main 那一份量到 70.6 / 68.7ms,與上一節修前(70.4–76.0ms)同一水準;消融 45.5 / 45.7ms,與上一節(45.7–47.7ms)同一水準 —— 量具這一輪分得開。
- 篩選「高」與 Esc 關閉(整體中位數):Select 篩選 main 28.3 / 83af2bcb 23.8 / 本次 23.6ms,DropdownMenu Esc 67.9 / 61.5 / 60.6ms,本次與 83af2bcb 相同水準。

---

## 修或不修

- **修**:長清單打開的截斷提示層(`components/Tooltip/tooltip.tsx`),畫面不變、DOM 與讀屏樹不變。DropdownMenu 落在目標邊上,Select 沒有達標,剩的差距與唯一的下一步見「修正」一節。
- **修**(第二輪規格核對必修 1、2):7f4219c2 轉接停不下來的兩種情況,見「第二輪規格核對必修 1、2」。
- **修**(0.1.0-beta.165 合回點 CI 讀回):掛上那一刻收到鍵盤焦點的觸發點提示是空的(action-bar-toolbar F2),見「合回點 CI 讀回:鍵盤焦點的提示是空的」。
- **不修**(第二輪規格核對非必修 2):全部截斷時 Select 的 Esc 關閉稍慢。必修 1、2 修好後同一輪重量 10 輪:修前 59.0 → 修後 62.5ms(+3.5ms;DropdownMenu 50.3 → 51.7ms),核對者 5 輪量到的 +12ms 沒有重現;全部截斷時每一列的提示都變成活的、關閉時多卸 Radix Trigger 與內容,這是修正的預期代價,在 10ms 以下 → 依 skill Non-goals 不修。
- **不修**:其餘項目都在 10ms 以下或沒有量到代價(含 Tabs 行內動作捲動,量到最多 1.13ms / 事件),依 skill Non-goals 不修。
- **交 user 決定**:長清單虛擬化(見上一節)。
- **不修**(2026-12-16,0.1.0-beta.168 判定):「Radix Tooltip Root 也改成壓住時不掛」(下方建議的待辦第 2 項)。兩個理由:(1) 能拿到的上限 = 整層提示拿掉的消融,0.1.0-beta.165 同量法 15 輪交錯(安靜那一群)300 列 Select 修後 52.4 對消融 45.7ms、DropdownMenu 51.6 對 45.5ms,差 6.7 / 6.1ms,在 skill Non-goals 的 10ms 以下(CPU 4 倍沒量;判定不靠這個數字,見 (2));(2) 唯一的做法要把 consumer 寫在 `<Tooltip>` 裡的 `TooltipContent` 轉到別處畫,consumer 包在兩者之間的 context 會讀不到 —— 是對外行為改變,違反 BL-481 source[2]「同時不改壞任何既有好的東西」;React 不能在不重掛的前提下把子樹搬到新的祖先底下,沒有不改壞的路。`tooltip.tsx` 自 0.1.0-beta.165 的修正之後沒有改過(現行 HEAD 仍含 `mountedLive` / `lastRelayed` / `sameRelayValue`)。

---

## 建議的待辦

1. **長清單虛擬化**(user 決定,見「長清單虛擬化」的判定)。
2. ~~**Radix Tooltip Root 也改成壓住時不掛**~~(2026-12-16 判定不修,見「修或不修」)(P2E,工程):把 Root 搬到 span 旁邊、`TooltipContent` 轉到 Root 底下畫。要先解決「consumer 包在 `<Tooltip>` 與 `TooltipContent` 之間的 context 讀不到」這個對外行為改變;預期把 Select 300 列再降 7–10ms。
3. **真瀏覽器每幀時間**:與第一輪同一項(BL-481 既有證據),長清單打開與 AgentPanel 動態一併量。

---

## 被擋與沒做的

- 寫檔守門擋下在 repo 內直接改 `item-anatomy.tsx` 做消融(判成 UI/UX 改動);改成把複本放在 repo 外、經 harness 的 vite 別名替換,repo 檔案沒動。
- 寫檔守門(`check_substantive_edit_approval_preflight`)擋下用指令把 DS 原始碼複製到 repo 外做原型(`cp -R … perf-out/proto`,判定 `EXACT_UI_UX_TARGET_BINDING_MISSING`);依設計,指令寫到 `packages/design-system/src/` 形狀的路徑一律擋。沒有繞,改用編輯工具直接改 `tooltip.tsx`,守門放行。修前的對照建置改用 `git show` 取出的 `tooltip.tsx` 放在 repo 外、經 vite 別名替換。
- 修必修 1、2 時,同一個寫檔守門擋下用指令把修好的 `tooltip.tsx` 複製到 repo 外的探針資料夾(判成改 DS 原始碼);沒有繞,探針改成直接打包 repo 裡那支檔(不複製、不改),7f4219c2 與 e39736fe 兩版照舊用 `git show` 取出放在 repo 外。
- 沒做:真瀏覽器每幀時間 / INP(同第一輪,儀器限制);側欄收合在重頁面的量測;bundle(Phase 3)。
