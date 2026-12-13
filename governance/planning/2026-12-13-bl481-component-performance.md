<!-- Authority/status: governance/planning/registry.json -->
# 對話框以外的元件效能:全掃盤點與長清單對標(BL-481 第二輪,2026-12-13)

> 本檔是 BL-481 第二輪稽核的報告原文(交付物)。量法沿用第一輪 `governance/planning/2026-12-13-bl481-dialog-open-close-performance.md`:headless trace、Event Timing 處理時間(processingEnd − processingStart)、同一個建置同一個 origin(M32(h)),**不是每幀時間**(headless rAF 釘在 16.7ms,M32(g))。量測工具與原始輸出存在交接資料夾 `tmp/wip-2026-11-25-backup/notes/b163/component-perf/`(一次性量測,不是閘)。

- 範圍:`packages/design-system/src/` 全部元件與 patterns,**除了** DataTable 整個目錄(另一位實作者正在重做捲動結構)與 Dialog(第一輪已做)。
- 依據:`packages/design-system/ds-canonical/skills/performance-audit/SKILL.md` Phase 0(全掃再判)→ Phase 1–2(render / memo)→ F。Phase 3(bundle)沒做:已有 `npm run check:bundle-size` 閘。
- 程式版本:分支 `pkg/b163-perf`,基底 `pkg/b163` e39736fe。實裝版本:React 18.3.1、cmdk 1.1.1、`@radix-ui/react-tooltip` 1.4.4、`@radix-ui/react-popper` 1.4.3、`@radix-ui/react-slot` 1.5.3、`@radix-ui/react-dropdown-menu` 2.2.4、`@radix-ui/react-popover` 1.3.4;Chrome for Testing headless(`scripts/lib/launch-browser.mjs`,`--single-process`)。
- 這一輪**沒有改任何元件程式**,理由見「修或不修」。

---

## 結論

1. **全掃(不抽樣)**:Storybook 1154 個 story(85 個標題群,DataTable / Dialog 以外全部)逐一載入、靜置後錄 0.7 秒閒置 trace。0 個載入失敗、0 個沒渲染。閒置時還在主執行緒逐幀重畫的只有 **AgentPanel**(招喚 / 思考狀態的品牌動態,SMIL + 微光字);其餘元件閒置時主執行緒 0 次重畫。Chart 的重畫是 recharts 掛載動畫,靜置 3.5 秒後歸零。
2. **使用者最感受得到的代價 = 長清單打開**:300 個選項的 Select(可搜尋)與 DropdownMenu,點擊處理中位數 DS 76.5–82.8ms、同項數的裸 cmdk + Radix Popover 24.2ms、裸 Radix DropdownMenu 29.2ms(數字見下表)。消融證實其中約四成來自**每一列標題外面那一層截斷提示(Tooltip)**:拿掉後 DropdownMenu 76.5 → 47.1ms、Select 82.8 → 48.0ms。
3. 那層提示是規格定的:`patterns/element-anatomy/truncated-text.spec.md:40-42`「`open` 控制而非條件 wrap(canonical)」—— 永遠包、靠 `open` 壓住,理由是條件包會讓 span 重掛、量測綁到舊節點(Breadcrumb 2026-05-11 的 bug)。Ant Design 的同一件事也是「啟用省略就一律包、用 disabled 壓住」(見對標表),所以**做法本身是世界級同款,不是缺陷**;能改的是「同一棵樹、每一層更輕」,或長清單虛擬化,兩者都是工程改動、畫面不變,但都超出本輪預算(見「建議的待辦」)。
4. 其餘靜態掃到的 hot path(Tabs 行內動作的捲動監聽、浮層錨點可見度判定、截斷偵測的每列計時器)量到的都在 10ms 以下或未量到代價,依 skill Non-goals 不列為缺口,只記在盤點表。
5. 會改到看得見樣子的效能做法(側欄收合改用 transform、進度條改用 transform)本輪**沒有量到代價**,不提出改動,也不交 user 決定(沒有證據就不開題,M36)。

---

## 量法與對照組

### A. 全 story 閒置掃描(`sweep.mjs`)

- 每個 story:`iframe.html?id=…&viewMode=story` 載入 → 等 `#storybook-root *` → 靜置 0.8 秒 → 錄 0.7 秒 trace(`devtools.timeline`、`blink.animations`)。
- 記:主執行緒 Paint / Layout / UpdateLayoutTree 次數、RunTask 總時長、trace `Animation` 事件的 `compositeFailed`、`document.getAnimations()` 中無限循環且在跑的動畫、SVG SMIL 元素數。
- 三個分片平行跑,建置 = 本分支 `npm run build:lib`(exit 0)後 `storybook build`(exit 0)。
- **對照組(量具會分辨)**:CircularProgress 的 `animate-spin`、Skeleton 的 `animate-pulse` 都是無限動畫、只動 transform / opacity → 閒置 0.7 秒 Paint **0 次**;AgentPanel 的 SMIL 與 background-position 微光 → Paint **84–210 次**。同一支量具兩邊分得開。
- 已知限制:`compositeFailed` 只在動畫開始時記;閒置前就開始的無限動畫靠 Paint 次數判斷。

### B. 長清單 harness(`harness/main.tsx` + `measure-list.mjs`)

- Vite 建置,別名同 repo 根目錄 `vite.config.ts`,原始碼指向本分支;靜態站 `127.0.0.1`,每次 run 重開瀏覽器,N=5 取中位數,CPU 1 倍。
- 情境:300 個倉庫選項(「台北1 號倉 — 冷藏區」這類真實字串)。
  - `select`:DS `Select searchable`(= SelectMenu → Popover + cmdk + MenuItem);對照 `base` = 裸 Radix Popover + cmdk,列只有一個 `truncate` span。
  - `menu`:DS `DropdownMenu` 300 個 `DropdownMenuItem`;對照 `base` = 裸 Radix DropdownMenu,列只有一個 `truncate` span。
  - 流程:點觸發 → 等 300 列出現 + 0.5 秒 →(select 再打「高」篩成 30 列)→ Esc。
- 消融 `abl-notooltip`:只把 `item-anatomy.tsx` ItemContent 標題那一層 `<Tooltip><TooltipTrigger asChild>` 拿掉、span 與 `useTruncated` 照留(複本放在 repo 外,經 vite 別名替換;repo 檔案沒動)。

---

## 全掃盤點表

「代價」= 使用者感受得到的那一種。「修 / 不修」的依據:skill Non-goals(10ms 以下不報)、本輪原則(只改效能做法、不改看得到的樣子)。

| 元件 | 問題 | 使用者感受得到的代價 | 修或不修(依據) |
|---|---|---|---|
| **Select / Combobox / SelectMenu / Command / DropdownMenu / ContextMenu / Menu**(共用 MenuItem + ItemContent) | 每一列標題都包一層截斷提示(DS Tooltip → Radix Tooltip Root + Popper + Trigger + Portal);300 列打開時一次掛上 | 長清單打開的點擊延遲:300 列 DS 76.5–82.8ms 對裸底層 24.2–29.2ms;其中提示那層 29–35ms(消融) | **本輪不修**:規格定的「永遠包」(`truncated-text.spec.md:40-42`)不能改成條件包;同一棵樹變輕或虛擬化是較大的工程改動,列「建議的待辦」1、2 |
| Select / Combobox(cmdk 篩選) | 打字篩選 | 300 → 30 列:處理 13.8ms(裸 cmdk 4.3ms) | 不修(差 < 10ms) |
| 浮層錨點可見度 `lib/overlay-anchor-visibility.ts:132-152` | 內容掛上的 ref 當下 `judge()` 讀 `getBoundingClientRect` / `clientWidth`,強制一次版面 | 300 列 Select 打開:`judge` 3 次共 7.1ms | 不修(< 10ms) |
| `hooks/use-truncated.ts:95-98` | 每個實例在 paint 後各排一個 rAF 與 `setTimeout(100)` 再量一次 | 300 列:FireAnimationFrame 305 次 2.4ms、TimerFire 301 次 1.9ms、`check` 600 次 2.3ms | 不修(< 10ms) |
| Tabs 行內動作 `components/Tabs/tabs.tsx:781-810` | window 捕獲階段的 scroll / resize 每次都 `setActionPos(新物件)`,有行內動作的分頁每次捲動重繪一次 | 未量到(只有帶 `inlineAction` 的分頁才掛) | 不修(未量到 ≥ 10ms;記追蹤) |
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

## 長清單:量測數字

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
- **剖析**(`trace-breakdown.mjs` 存下的 `trace-ds-select.json`,DS select 300,一次打開 + 打字):click 的 EventDispatch 66.9ms;匿名 FunctionCall(React 同步重繪)23 次共 58.1ms;樣式重算 34 次 13.4ms + Layout 17 次 5.9ms = 19.3ms,不是主因;CPU profile 裡 `getBoundingClientRect` 自身 11–13ms,在 `judge` / `anchorOf` 底下。主因是**每一列掛的元件數**(消融拿掉提示層就少約三成五到四成)。
- 重繪次數:用 DevTools hook 數 commit 裡帶 PerformedWork 旗標的元件,掛上之後幾次 commit 的計數**不可靠**(React 沒碰到的子樹保留舊旗標),所以本檔不引用重繪次數;改直接量 Radix Tooltip 的 `setTrigger` 呼叫次數(複本加計數器):300 列打開 300 次、0 次傳 null —— 沒有 ref 反覆掛卸。

---

## 對標表(長清單 / 每列截斷提示)

| 系統 | 長清單 | 截斷提示怎麼掛 | 出處 |
|---|---|---|---|
| **Ant Design** | Select 預設虛擬捲動:`virtual` 預設 `true`(「Disable virtual scroll when set to false」),`listHeight` 預設 256 | Typography 省略提示:沒開省略(`!enableEllipsis`)或沒有提示字時**直接回 children**;開了就一律包 `<Tooltip disabled={!isEllipsis || disabled}>`,用 disabled 壓住 —— 與 DS「永遠包、`open` 壓住」同一種做法 | [select/index.en-US.md](https://raw.githubusercontent.com/ant-design/ant-design/master/components/select/index.en-US.md)(API 表 `virtual`、`listHeight` 列);[typography/Base/EllipsisTooltip.tsx](https://raw.githubusercontent.com/ant-design/ant-design/master/components/typography/Base/EllipsisTooltip.tsx) |
| **MUI Material UI** | Autocomplete 預設不虛擬化;文件示範「Search within 10,000 randomly generated options」,用 react-window 自己接 | 不自動掛截斷提示 | [autocomplete.md「Virtualization」](https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/autocomplete/autocomplete.md) |
| **React Aria**(Adobe) | 虛擬化是選用:把 ListBox / GridList / Table 包進 `<Virtualizer>`,「only rendering visible items to the DOM」 | 不自動掛截斷提示 | [react-aria.adobe.com/Virtualizer](https://react-aria.adobe.com/Virtualizer) |
| **cmdk**(DS Command / SelectMenu 的底層) | 不虛擬化:「Virtualization? No. Good performance up to 2,000-3,000 items」,要虛擬化自己接 | 無 | [cmdk README](https://raw.githubusercontent.com/pacocoursey/cmdk/main/README.md) |

**對標小結**(觀察,不是結論):四家裡只有 Ant Design 預設虛擬化,其餘三家都是「預設全渲染、要大量選項時自己接虛擬化」;DS 現在和多數同款。DS 比裸 cmdk 重的部分主要是每列的截斷提示,而 Ant Design 在同一個功能上也是一律包一層提示元件。所以本輪判定:**不是做法錯,是每層的元件數多**,改善方向是讓同一棵樹變輕,不是改成條件包。

---

## 修或不修

本輪 0 項程式改動:

- 唯一超過 10ms 門檻、使用者感受得到的是長清單打開(DS 比裸底層多 47–59ms / 300 列)。
- 它的兩個改法都不改畫面,但都不是小修:
  - (a) 讓「被壓住的提示」在同一棵樹裡少掛元件:要動 `components/Tooltip/tooltip.tsx` 與 `hooks/use-truncated.ts` 的分工,並守住 `truncated-text.spec.md:40-42`(span 不能重掛)、`tooltip.spec.md`「A11y 預設」與 `scripts/tools/open-close-motion-invariant.mjs` N0。
  - (b) 長清單虛擬化:Ant Design 預設、MUI / React Aria / cmdk 選用(見對標表);牽涉 cmdk 篩選、鍵盤 Home / End、讀屏的 `aria-setsize`、瀏覽器頁內搜尋。
- 兩者都要完整的兩面量測、像素比對與既有瀏覽器閘,超出本輪 3 小時預算,列「建議的待辦」。
- 其餘項目都在 10ms 以下、或沒有量到代價,依 skill Non-goals 不修。

---

## 建議的待辦

全部 P2E(工程修實作,畫面不變)。

1. **截斷提示「壓住時」變輕(同一棵樹)**
   - 目標:300 列 DropdownMenu 點擊處理 ≤ 消融值 + 5ms(本輪消融 47.1ms = 拿掉提示層,見上表)。
   - 守:`truncated-text.spec.md:40-42`(永遠包、span 不重掛)、`tooltip.spec.md`「A11y 預設」、open-close-motion-invariant N0、截斷時提示照常出現(hover 0.5 秒、Tab 聚焦)。
   - 驗:同一支 harness 兩面量測 + 提示開啟 / 關閉逐幀像素比對 + 既有瀏覽器閘。
2. **長清單虛擬化(選用或門檻)**
   - 先決:對標四家的介面(Ant `virtual`、MUI react-window、React Aria `<Virtualizer>`、cmdk 自接),定 DS 要「預設開」還是「超過 N 列才開」—— 若會改鍵盤或讀屏行為,屬 user 決定(scope product-ui-ux-decision,AGENTS.md#canonical-decision-authority);只改渲染、行為不變則屬工程。
3. **Tabs 行內動作捲動監聽**:先量(有 `inlineAction` 的分頁在長頁面捲動時每事件的重繪成本),≥ 10ms 才修(`setActionPos` 值沒變不 setState)。
4. **真瀏覽器每幀時間**:與第一輪同一項(BL-481 既有證據),長清單打開與 AgentPanel 動態一併量。

---

## 被擋與沒做的

- 寫檔守門擋下在 repo 內直接改 `item-anatomy.tsx` 做消融(判成 UI/UX 改動);改成把複本放在 repo 外、經 harness 的 vite 別名替換,repo 檔案沒動。
- 沒做:真瀏覽器每幀時間 / INP(同第一輪,儀器限制);側欄收合在重頁面的量測;Tabs 行內動作的捲動量測;bundle(Phase 3)。
