<!-- Authority/status: governance/planning/registry.json -->
# BL-011 研究報告:AG Grid 與 TanStack 最新版、單一標竿、架構要對齊到哪一層

> **協調者核對(2026-12-13,0.1.0-beta.163)**:本檔是 BL-011 研究子代理的報告原文,搬進 repo 留存(原檔在會被清的 `/private/tmp`)。協調者以 curl 重讀一手來源核對了下列各點:npm 版本與發佈日(`ag-grid-community` latest 37.0.0 / 2026-12-09;`@tanstack/react-table` 9.3.1;`@tanstack/react-virtual` 3.14.34;`@tanstack/virtual-core` 3.20.0)、`rowContainerComp.tsx` L72-L97 與 `utils.tsx` 的 `agFlushSync`、`rowContainerCtrl.ts` L272-L280 的 `useFlushSync: afterScroll`、`gridBodyScrollFeature.ts` L320-L338、`cellComp.tsx` L524 `memo(CellComp)`、`_general.css` L345-L364、`pinnedColumnService.ts` L18 / L36-L79 / L190-L235(L76 `setColsPinned(columnsToRemove, null)` = 永久解凍)、升級文件 36 L92、community-vs-enterprise L88、cell-selection 頁首 `enterprise: true`、TanStack overview L54-L68。**更正一處**:「Space 改成放開才觸發」在 `upgrading-to-ag-grid-37` 的 **L117**(原文 L116 是下拉選單的焦點與滑過分開),本檔 §3.1 與 §8.2 已改。

- 日期:2026-12-13。研究員(子代理)。只讀 `/private/tmp/claude-501/ds163`(main = `c1b41412`),沒改 repo 任何檔、沒 commit、沒跑瀏覽器。
- 取資料的方式:npm registry 直接取 JSON(`npm view` 在沙箱被 TLS 擋,錯誤 `failed to copy trust settings of system certificate`,改用 curl);AG Grid 原始碼與文件取自 GitHub tag `release-37.0.0`,另外對照 `release-36.0.0`、`release-35.3.1`、`v33.3.2`;TanStack Table 文件取自 tag `@tanstack/react-table@9.3.1`;TanStack Virtual 取 npm 原始碼包;Chromium 取 googlesource。
- 標記:**【原文】**= 一手出處講的;**【推論】**= 我從原文推出來,原文沒這樣講;**【查不到】**= 旁邊列出試過的來源。
- 引用格式:為了不大段轉貼外部文件,外部內容大多用中文轉述 + 檔案路徑 + 行號;只有少數關鍵句保留英文短引文。
- 治理 hook 這一輪每次都回 `provider hook adapter blocked: event/group payload mismatch`,等於沒檢查,不能當成通過。

**出處縮寫**(後文的「路徑#L行」都接在這些前綴後面):

| 縮寫 | 前綴 |
|---|---|
| AGS | `https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/` |
| AGR | `https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-react/src/reactUi/` |
| AGD | `https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/`(後接 `<頁>/index.mdoc#L行`) |
| TST | `https://raw.githubusercontent.com/TanStack/table/@tanstack/react-table@9.3.1/docs/` |
| NPM | `https://registry.npmjs.org/<套件名>`(`time` 與 `dist-tags` 欄位) |

---

## 0. 結論

1. **最新版**:AG Grid 是 **37.0.0**(2026-12-09)。spec `data-table.spec.md:215` 寫的「latest 36.1.0」已經過時;我們的對照基準 v33.3.2 落後 **4 個大版**。TanStack Table **9.3.1**(9.0.0 在 2026-08-04 發佈,是穩定版)。TanStack Virtual 是 react-virtual **3.14.34** / virtual-core **3.20.0**(2026-12-10)。dnd-kit 舊線 6.3.1 / 10.0.0 / 3.2.2 仍是舊線最新;新線 `@dnd-kit/react` **0.5.4**(2026-12-12)還在 0.x。
2. **單一標竿選 AG Grid**,範圍是整張表的行為 + 渲染架構。TanStack Table 自己寫明它不是現成的表格元件:不給 markup,也不內建虛擬化。它沒有架構可以照著跑,只能當我們底下的邏輯引擎。user 的判斷在「該選誰當標竿」這點**成立**。
3. **「我們現在就是照 AG Grid 做」只部分成立**。spec 目前是「AG Grid 為主、多家組合」:反向選取照 MUI X(`data-table.spec.md:382`)、凍結欄自動解凍照 Notion(`:113`)、進階篩選以 user 給的參考圖為準(`:454`)。而且逐條對照的版本停在 v33,那是 v36 已經換掉的舊架構(`:214-222`)。所以今天的 DataTable 還不是「單一標竿」。
4. **授權邊界**:我們有 7 項需求在 AG Grid 屬於 Enterprise:格區間選取、進階篩選、巢狀列(Tree Data)、巢狀列拖曳、欄選單、欄位顯示面板、值清單篩選(Set Filter)。這 7 項只能照文件描述的行為做,不能讀或抄 Enterprise 的程式碼。對這 7 項來說,「出問題翻原始碼對照」做不到,只能對照文件和官方範例的行為。
5. **36.0.0 是架構斷點,已用原始碼證明**:35.3.1 還是 `ag-body-viewport` 加左、中、右分開的 row container;36.0.0 換成單一 `.ag-grid-viewport` 捲動盒,**每一列**裡面分三條 lane,左右釘選 lane 各自設 `position: sticky`。v37 再加三項:列永遠撐滿全寬、格子拿掉透明 1px 邊、焦點框改成疊在格子上方。
6. **釘選區是「同一個捲動盒裡的 sticky」,但 sticky 的單位是每一列的釘選 lane,不是整區一塊高面板**。WIP 報告說「這是 sticky 架構本身的成本(AG Grid v36 同法)」不精確:WIP 做的是整區高面板(左 140×20160),AG Grid 是每一列一小塊。兩者的合成層結構不同。成本是變好還是變差,讀程式碼判斷不了,必須先對齊到「每列 lane」再量,並且量一次 AG Grid 37 本身當外部參照。
7. **參數能不能直接搬,要看三層有沒有對齊**:結構層(DOM)、排程層(捲動事件 → rAF → 提交 → 分幀)、每格成本層。目前三層都不同,只有少數和成本無關的常數能直接搬。最關鍵的發現是 AG Grid React 的管線:捲動事件只記位置 → rAF 合併 → 在 rAF 裡算範圍,用 `flushSync` 同步提交列清單 → 新格的次要工作排進 60ms 預算的分幀佇列。我們 2026-09-10 試過的 `useFlushSync: false` 不等於 AG Grid 的做法(它把提交移到這一幀之外),所以那次翻盤不代表「AG Grid 的排程不適用」,而是代表排程層沒對齊。
8. **照著跑會改到 user 已定案的行為,必須交給 user 決定**(依 `rules/work-process.md` 第 1 點,不得自行接受):(a) 凍結欄自動解凍(BL-005,Notion 式)和 AG Grid 有四處不同;(b) v37 的 Space 改成放開才觸發、Ctrl+Space 加選;(c) v37 列永遠撐滿全寬;(d) 多欄排序的序號移到排序圖示之後。

---

## 1. 最新版(Q1)

| 套件 | repo 宣告 / 實裝 | 最新 | 發佈日 | 出處 |
|---|---|---|---|---|
| `ag-grid-community` / `ag-grid-react` | 從未安裝(spec `:222` 起的版本政策段) | **37.0.0**;另有 `v32-lts` 32.3.9 | 2026-12-09 | NPM `ag-grid-community`、`ag-grid-react` |
| (中間各版) | — | 33.3.2 = 2025-06-04;34.0.0 = 2025-06-25;35.0.0 = 2025-12-10;36.0.0 = 2026-06-24;36.1.0 = 08-05;36.2.0 = 09-16;36.3.0 = 11-04 | | NPM `time` |
| `@tanstack/react-table` / `table-core` | `^8.21.3` / 8.21.3 | **9.3.1**(相依 `@tanstack/react-store ^0.11.2`;peer react >=18) | 2026-10-12;9.0.0 = 2026-08-04 | NPM |
| `@tanstack/react-virtual` | `^3.13.23` / **3.14.32** | **3.14.34**(peer react 16.8–19) | 2026-12-10 | NPM |
| `@tanstack/virtual-core` | 3.19.17(間接) | **3.20.0** | 2026-12-10 | NPM;更新內容見 `https://github.com/TanStack/virtual/blob/main/packages/virtual-core/CHANGELOG.md` |
| `@dnd-kit/core` / `sortable` / `utilities` | 6.3.1 / 10.0.0 / 3.2.2 | 同左,就是舊線最新 | 2024-12-05 / 2024-12-04 / 2023-11-06 | NPM |
| `@dnd-kit/react` / `dom` / `abstract` | 未用 | **0.5.4**(另有 0.6.0-beta) | 2026-12-12 | NPM;GitHub release `@dnd-kit/react@0.5.4` 標 `prerelease=false` |

TanStack v9 有沒有穩定:有。9.0.0 從 2026-08-04 起就是 `latest`,遷移文件把 v9 寫成正式大版;它的改變是 ESM-only、新增必填的 `features` 選項、釘選從 left/right 改名為 start/end、sizing 和 resizing 拆成兩個 feature,還新增了 cellSelectionFeature(TST `framework/react/guide/migrating.md` L5-62、L543-606)。

dnd-kit 兩條線的狀態【原文】:repo 預設分支 `main` 的 README 套件表只列新架構的 abstract / collision / dom / geometry / helpers / react / solid / state / svelte / vue,沒有 core 或 sortable(`https://github.com/clauderic/dnd-kit/blob/main/README.md` 「Packages」表)。舊線住在 `master` 分支(`https://github.com/clauderic/dnd-kit/tree/master/packages`:accessibility / core / modifiers / sortable / utilities),2026-12-12 仍有合併,但 npm 上 `@dnd-kit/core` 最後一次發佈是 2024-12-05。

**判斷**:「所有套件最新」對 TanStack 兩包成立而且應該做。對 dnd-kit,舊線已經是最新;換到 `@dnd-kit/react` 不是升版,而是換一個 API 完全不同、還沒 1.0 的套件。【推論】建議不換,理由寫進 spec。AG Grid 的列拖曳也不是靠 dnd-kit,行為照它的文件做就好,底層用哪個拖曳套件是實作細節。

---

## 2. 我們所有表格的需求,逐條對照(Q2)

需求清單取自 `data-table.spec.md` 的各段標題和 `DataTableProps`。AG Grid 一欄填的是 release-37.0.0 的文件頁名稱(AGD `<頁>/index.mdoc`)。授權一欄看該頁頁首有沒有 `enterprise: true`。

| # | 我們的需求(spec 出處) | AG Grid 37 對應的文件行為 | 授權 | TanStack v9 給的 |
|---|---|---|---|---|
| 1 | 三種尺寸 / 密度(`:68`) | `theming-compactness` | Community | 無(markup 自己做) |
| 2 | 有 / 無高度約束(`:88`) | `grid-size`:`domLayout='autoHeight'`(L102) | Community | 無 |
| 3 | 左右凍結 + 中間捲動(`:101`) | `column-pinning` | Community | 釘選 state + API;畫法自選「拆表」或「sticky」(TST `framework/react/guide/column-pinning.md` L35) |
| 4 | 凍結欄太寬時自動解凍(BL-005,`:113`) | `column-pinning` L34:限制在「grid − 50px」,太寬自動解凍 | Community | 無 |
| 5 | 固定列高 / 換行自動列高(`:121`) | `row-height`、`wrapText`(L105) | Community | 無(由 Virtual 的 measureElement 量) |
| 6 | 欄寬 API、拖曳調寬(`:198`、`enableColumnResize`) | `column-sizing` | Community | `columnSizingFeature` + `columnResizingFeature` |
| 7 | 欄重排(`enableColumnReorder`) | `column-moving` | Community | column ordering |
| 8 | 欄位顯示 / 隱藏面板(`data-table-column-visibility-panel.tsx`) | `tool-panel-columns` | **Enterprise**(面板;只用 API 隱藏欄是 Community) | column visibility |
| 9 | 虛擬捲動(`VIRTUAL_THRESHOLD` 30,`data-table.tsx:2476`) | `dom-virtualisation` | Community | **不內建**(TST `framework/react/guide/virtualization.md` L24) |
| 10 | 欄型(`:257`) | `cell-data-types`、cell renderer | Community | 無 |
| 11 | 排序 + 多欄排序(`enableMultiSort`) | `row-sorting` | Community | sorting |
| 12 | 排序管理面板(`data-table-sort-manager.tsx`) | 沒有對應頁。Enterprise 的 `toolbar` 頁內建項目只列 quick filter / find / 選單 | — | 無 |
| 13 | 列狀態:hover / 選取 / 停用(`:293`) | `row-styles`、`row-selection` | Community | 無 |
| 14 | 列尾常駐操作(`:298`) | 沒有專頁;做法是釘在右側的欄 + cell renderer | Community | 無 |
| 15 | 勾選列:單選 / 多選 / 兩段式全選 / 不可選的列 / 篩選後保留(`:360`) | `row-selection`、`row-selection-single-row`、`row-selection-multi-row` | Community | row selection(v9 加了 Shift 範圍選) |
| 16 | 反向選取 inverted(`:364`) | 【查不到】client-side 的 include / exclude 模型(查過 row-selection、row-selection-multi-row 兩頁);spec 自己寫明是照 MUI X(`:382`) | — | 無 |
| 17 | 欄位篩選:文字 / 數字 / 日期條件 | `filter-text` / `filter-number` / `filter-date`、`floating-filters` | Community | column filtering |
| 18 | 值清單篩選(`data-table-filter-value-picker.tsx`) | `filter-set` | **Enterprise** | faceting(取唯一值) |
| 19 | 進階篩選:AND/OR 群組(`:452`) | `filter-advanced` | **Enterprise** | 只有 column / global filtering,沒有樹狀運算式 |
| 20 | 欄選單(`enableColumnMenu`) | `column-menu`(L9:Community 沒有選單) | **Enterprise** | 無 |
| 21 | 行內編輯 per-column + commit + 錯誤(`:571`、`:697`) | `cell-editing`、`cell-editing-validation` | Community | 無 |
| 22 | 表格底部「+ 新增」列(`:558`) | 【查不到】專頁(查過 docs 目錄的 new / add / insert / create 類頁名);最接近的是 `data-update-transactions` 的 API | Community(API) | 無 |
| 23 | 試算表模式:格游標、Enter / F2、方向鍵(`:621`、`:736`) | `keyboard-navigation` | Community | v9 `cellSelectionFeature` |
| 24 | 試算表模式:Shift 延伸區間、區間色(`:627`) | `cell-selection` | **Enterprise** | v9 `cellSelectionFeature`(拖曳、Shift 延伸、多個區間;TST migrating.md L38-41) |
| 25 | 巢狀列:getSubRows + 展開箭頭 + 縮排(`:636`) | `tree-data` | **Enterprise** | expanding + getSubRows |
| 26 | 平面列拖曳排序(`:654`) | `row-dragging-managed` | Community | 無(我們用 dnd-kit) |
| 27 | 巢狀列拖曳 / 移到別的父層(`enableSubRowDrag`、`onRowMove`、`data-table-row-move-dialog.tsx`) | `tree-data-row-dragging` | **Enterprise** | 無 |
| 28 | 分頁,與虛擬捲動互斥(`:673`) | `row-pagination` | Community | pagination |
| 29 | 空狀態 / 載入(`emptyState`) | `overlays`(37 已把它標成 legacy 頁) | Community | 無 |
| 30 | A11y:role=grid、aria-sort、鍵盤(`:736`) | `accessibility`(L37 grid / treegrid pattern)、`keyboard-navigation` | Community | 無 |

**判斷**

- AG Grid 對 30 項裡的 **27 項**有文件化的行為;3 項(#12 排序管理面板、#16 反向選取、#22 底部新增列)是我們自己的設計,AG Grid 沒有對應。TanStack 對其中約 13 項給的是 state 和 API,**架構面是 0 項**:它把自己定位成 headless,寫明「NOT a pre-built table component」(TST `overview.md` L60),markup 全部交給使用者(L56、L68),虛擬化也要自己接(virtualization.md L24-30)。
- 所以能當「整張表單一標竿」的只有 AG Grid。user 說的「按照我們目前所有表格的需求可能是 ag grid」**成立**。
- user 說的「標竿訂好之後直接照著跑,出問題有參照可以解決」:對 23 項 Community **成立**(MIT,可以讀原始碼;AGD `community-vs-enterprise` L88)。對 7 項 Enterprise **只部分成立**:有行為規格可以對照,但沒有可讀的實作可以對照。
- user 說的「我們現在效仿 ag grid 也是同樣原因吧?我們表格就是按照這種方式」**只部分成立**。spec 中 AG Grid 是最大宗出處(名稱與連結合計約 225 處),但 MUI X 也有約 88 處(`grep -o "MUI X\|mui-x\|@mui/x-data-grid"`),另外還有 Notion、Airtable、Polaris、Carbon 等。而且對照版本是 v33。
- 跟 AG Grid 不同、已由 user 定案的地方:BL-005 的解凍規則(見 §4.4 第 B6 列)。

---

## 3. v33.3.2 → 37.0.0 差異(Q3)

### 3.1 各版跟我們有關的變更

| 版本 | 跟我們有關的變更 | 出處 |
|---|---|---|
| 34.0.0 | 沒有 breaking change | AGD `upgrading-to-ag-grid-34` L24 |
| 35.0.0 | 欄與列的插入指示線 1px → 3px;managed 拖曳在排序 / 篩選時,把手顯示為停用而不是隱藏;`suppressAutoSize` 套用到所有自動調寬方式 | AGD `upgrading-to-ag-grid-35` L62-63、L75、L42 |
| **36.0.0** | **單一捲動容器**(下節);overlay 改成 viewport 的兄弟元素;預設不再套 `content-visibility:auto`;新相依 `ag-stack`;類名對照表 | AGD `upgrading-to-ag-grid-36` L92、L74、L78、L38、L132-221 |
| 36.1 / 36.2 / 36.3 | 沒有架構性的 breaking change | AGD `upgrading-to-ag-grid-36-1/-2/-3` |
| **37.0.0** | 列永遠撐滿全寬,列分隔線改畫在 `.ag-row`,中央 lane 長到填滿兩側釘選欄之間;格子不再有透明 1px 邊,焦點框和範圍框疊在格子上方,不推動內容;Space 改成放開才觸發;Ctrl+Space 加選 / 移除;多欄排序序號移到排序圖示之後;行內編輯器的文字對齊格內容;React 最低 17、TypeScript 最低 5.9.3;legacy themes 與 legacy filter 標為 deprecated | AGD `upgrading-to-ag-grid-37` L183-185、L191、L116、L81、L195、L204、L32、L46、L329、L338 |

### 3.2 36.0.0 架構斷點的原始碼證據

- **35.3.1 的 body 樣板**:`gridBodyComp.ts` 裡的類名依序是 `ag-floating-top`、`ag-body`、`ag-body-viewport`、`ag-sticky-top`、`ag-sticky-bottom`、`ag-floating-bottom`(`https://github.com/ag-grid/ag-grid/blob/release-35.3.1/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts`)。這和 v33.3.2 一樣,`ag-body-viewport` 裡放的是 left / center / right / fullWidth 四個 row container(`https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L50-L60`)。
- **36.0.0 的 body 樣板**換成 `ag-grid-viewport`、`ag-grid-scrollable-area`、`ag-grid-pinned-top-rows`、`ag-extra-rows-container`、`ag-grid-scrolling-rows`、`ag-grid-pinned-bottom-rows`(`https://github.com/ag-grid/ag-grid/blob/release-36.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts`)。
- **列元件**:35.3.1 的 `rendering/row/rowComp.ts` 只有 165 行,沒有 lane 類名;36.0.0 是 393 行,出現 `ag-grid-pinned-left-cells` 和 `ag-grid-scrolling-cells`(`https://github.com/ag-grid/ag-grid/blob/release-36.0.0/packages/ag-grid-community/src/rendering/row/rowComp.ts`)。
- **CSS**:36.0.0 的 `_general.css` L314-316 把左右釘選 lane 設成 `position: sticky`(`https://github.com/ag-grid/ag-grid/blob/release-36.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L314-L316`)。
- **官方理由**(AGD `upgrading-to-ag-grid-36` L92):原文 "The grid now uses a single container to permit both vertical and horizontal scrolling"。同一行接著說,以前表頭、表身、釘選欄分在不同容器、用 JavaScript 同步捲動,會造成肉眼可見的延遲;現在 9 個以上的舊容器換成 1 個。L213-219 也因為「只剩一個大捲動區」移除了 scroller-corner 和 spacers。

### 3.3 v37 的結構(全部是【原文】,出自原始碼)

- **唯一捲動盒**:`.ag-root` > `.ag-grid-viewport`(eGridViewport)> `.ag-grid-scrollable-area`(role=rowgroup)> [`.ag-grid-pinned-top-rows`、`.ag-grid-scrolling-rows`、`.ag-grid-pinned-bottom-rows`](AGS `gridBodyComp/gridBodyComp.ts#L38-L100`)。viewport 設 `overflow:auto`,原生捲軸藏起來(`scrollbar-width:none`、`::-webkit-scrollbar{display:none}`,AGS `theming/core/css/_general.css#L93-L117`)。釘選欄超出可視寬時 `overflow-x:hidden`(同檔 L110-111)。
- **代理捲軸還在**:`ag-body-horizontal-scroll` / `ag-body-vertical-scroll`,都是 `aria-hidden="true"`(AGS `gridBodyComp/fakeHScrollComp.ts#L11-L12`、`fakeVScrollComp.ts`);捲動同步在 `gridBodyComp/gridBodyScrollFeature.ts`(781 行)。
- **表頭**:`.ag-header` prepend 進 `.ag-grid-pinned-top-rows`(AGS `gridBodyComp/gridBodyComp.ts#L193`、`headerRendering/gridHeaderComp.ts#L27-L28`)。那一區是 `position:sticky; top:0`(`_general.css#L481-L494`)。表頭列同樣分三條 lane,釘選 lane 用不透明底(`theming/core/css/_header.css#L10-L38`)。
- **每一列**:`div role=row`,裡面依序是 `ag-grid-pinned-left-cells`、`ag-grid-scrolling-cells`、`ag-grid-pinned-right-cells`。中央 lane 永遠存在,釘選 lane 需要時才掛(AGS `rendering/row/rowComp.ts#L18-L34`、`#L94-L108`)。列用絕對定位 + transform(`_general.css#L389-L391`),所以每一列各自是一個 stacking context(同檔 L12-15 的註解)。
- **層級表**:同檔 L1-27。中央 lane 在 z 0,釘選 lane 在 z 3,拖曳中的列在 z 5;`.ag-grid-scrolling-container` 設 `isolation:isolate`(L134-142),讓捲動中的列不會蓋過表頭與上下釘選帶。

### 3.4 釘選左右區:同一個捲動盒裡的 sticky,還是獨立容器?

**答:同一個捲動盒裡的 sticky,而且是每一列各自的 lane 在 sticky。**【原文】`_general.css#L345-L364`:兩條釘選 lane 都設 `position: sticky; z-index: 3; flex: 0 0 auto`,left / right 吃 `--ag-internal-pinned-*-sticky-offset`。檔頭 L4-6 的註解說每條 lane 都是 stacking context,釘選 lane 是透過 position: sticky 做到的。v37 的列撐滿全寬,中央 lane 長到填滿兩側釘選之間(AGD `upgrading-to-ag-grid-37` L183-185),釘選 lane 的底是不透明的(AGS `theming/core/css/_grid-layout.css#L121-L137`)。

和我們的對照:

- **main**:三個獨立容器,左右 `overflow-hidden`,用 JS 同步 `scrollTop`(`data-table.spec.md:112`)。這是 v33 的模型。
- **WIP 分支**:同一個捲動盒,但左右表身是整區一塊 sticky 面板(WIP 報告 §5 第 0 項:「左釘選表身 140×20160、右釘選表身 48×20160」)。這**不是** v36 / v37 的做法。

---

## 4. 照著跑、參數直接搬:架構要對齊到哪一層(Q4)

### 4.1 三層

| 層 | 內容 | 不對齊會怎樣 |
|---|---|---|
| **結構層(DOM)** | 一個捲動盒;每列 1 個 row 元素 + 三條 lane;釘選 lane 每列各自 sticky;表頭在 sticky 頂帶;列絕對定位 + transform | 合成層的數量、大小、要光柵的面積都不同(Q6) |
| **排程層** | 捲動事件做什麼、什麼時候提交 React、新列的次要工作什麼時候做、每幀預算多少 | `rowBuffer`、`debounce`、60ms 預算這類「時間型」參數的意義不同 |
| **每格成本層** | 一格從資料到畫面要做多少事(值格式化在不在 React 外面、有沒有 renderer、能不能延後) | 同樣的 buffer 列數,換算成時間完全不同 |

### 4.2 AG Grid 37 React 從捲動到畫面的管線(原始碼逐步)

1. **捲動事件只記位置**:`onVScroll` 先同步代理捲軸,再 `animationFrameSvc.setScrollTop(scrollTop)` + `schedule()`,這一步不重畫(AGS `gridBodyComp/gridBodyScrollFeature.ts#L320-L338`)。只有設了 `suppressAnimationFrame` 才當場 `scrollGridIfNeeded(true)`(同段 else 分支)。
2. **rAF 合併**:`onFrame` 呼叫 `runFrameTasks(60)`(AGS `misc/animationFrameService.ts#L45-L57`)。迴圈每一圈先 `scrollGridIfNeeded()`,有做事就重新判斷;否則依序做 p1 → p2 → f1 佇列,佇列依捲動方向排序,做到 60ms 用完為止(同檔 L136-195;排序 L108-129)。
3. **算範圍**:`redraw({ afterScroll: true })`(AGS `rendering/rowRenderer.ts#L1341`)→ `workOutFirstAndLastRowsToRender`,buffer 像素 = `rowBuffer × 預設列高`(L1679-1683),一般版面最多渲染 500 列(L1754-1766)。依 rowNode id 回收 RowCtrl,不做跨列的 DOM pool(L1493-1517)。
4. **提交 React**:`dispatchDisplayedRowsChanged(afterScroll)`(L1519-1531)→ `rowContainerCtrl.onDisplayedRowsChanged` 傳 `useFlushSync: afterScroll`(AGS `gridBodyComp/rowContainer/rowContainerCtrl.ts#L272-L280`)→ React 端只在新舊清單都非空時 `flushSync`(AGR `rows/rowContainerComp.tsx#L72-L97`;`utils.tsx#L79-L85`)。所以列清單是**在 rAF 裡、同步提交**。
5. **新列的次要工作延後**:捲動後新建的列 `useAnimationFrameForCreate = afterScroll && …active`(AGS `rendering/rowRenderer.ts#L1891`)。hover 監聽排進 p2(AGS `rendering/row/rowCtrl.ts#L377-L387`)。vanilla 的 cell renderer 第一次渲染也走 task(AGS `rendering/cell/cellComp.ts#L405-L432`)。
6. **慢的格可以延後**:`cellRendererParams.deferRender` 會先放 skeleton,準備好後用 `startTransition` 換上真內容(AGR `cells/cellComp.tsx#L338-L353`;文件 AGD `scrolling-performance` L29)。
7. **列和格本身是 React 元件**:`memo(RowComp)`、`memo(CellComp)`(AGR `rows/rowComp.tsx#L627-L630`、`cells/cellComp.tsx#L524`)。

**對 spec 的修正**:`data-table-scroll-performance.spec.md:161` 寫「AG Grid 能走 rAF 是因為它的儲存格是輕量 DOM」。對 ag-grid-react 來說這句不精確:它的格也是 React 元件。真正的差別是第 1、2、4 步的排程(一幀最多一次同步提交,而且在 rAF 裡),再加上第 5、6 步把重工作延後。【推論】那次 `useFlushSync: false` 實驗是讓 React 自己決定提交時機,提交被推到這一幀之後,於是空白幀變多(2 → 7.5)。這和 AG Grid 的「rAF 內 flushSync」是兩件事,實驗結果不能拿來否定 AG Grid 的排程。

### 4.3 我們現在的對應

- 捲動事件:react-virtual 在捲動中 `notify(isScrolling)` → `flushSync(rerender)`,**在捲動事件裡同步提交**,一幀可能好幾次(`node_modules/@tanstack/virtual-core/src/index.ts:1074`、`node_modules/@tanstack/react-virtual/src/index.tsx:216-217`,實裝 3.19.17 / 3.14.32;最新版 3.14.34 的同一段在 `src/index.tsx` L216-217,預設 `useFlushSync = true` 在 L80)。
- buffer:`overscan` 預設 5,會自適應,上限是 `AG_GRID_ROW_BUFFER = 10`(`data-table.tsx:2039`、`:2854`、`:2972`)。固定 10 已被實測推翻(`data-table-scroll-performance.spec.md:36-42`)。
- 停止捲動判定:`isScrollingResetDelay: 250`(`data-table.tsx:3176`);AG Grid 是 `SCROLL_END_TIMEOUT = 150`(AGS `gridBodyComp/gridBodyScrollFeature.ts#L34`);TanStack 預設也是 150(virtual-core 3.20.0 `src/index.ts` L896)。
- 每列成本:真實 Chrome 6.4–7.8ms(`data-table-scroll-performance.spec.md:176-188`)。
- 沒有欄虛擬化(`data-table.tsx` 沒有 `horizontal: true` 的 virtualizer)。

### 4.4 參數清單

**A. 現在就能直接搬**(和每格成本、排程無關的幾何或安全常數)

| # | 參數 | AG Grid 值與出處 | 備註 |
|---|---|---|---|
| A1 | 最多同時渲染列數 | 一般版面 500(AGS `rendering/rowRenderer.ts#L1754-L1766`;AGD `dom-virtualisation` L33) | 只是「沒設高度時別把瀏覽器拖垮」的保險。只套在有高度約束的模式;無高度約束模式要另判,AG Grid 的 autoHeight 版面不套 |
| A2 | 代理捲軸 `aria-hidden` | AGS `gridBodyComp/fakeHScrollComp.ts#L12` | 和成本無關 |
| A3 | 版面規則:列撐滿全寬、焦點框疊在格上不推內容 | AGD `upgrading-to-ag-grid-37` L183、L191 | 參數本身可以搬,但會改到畫面,先交 user(§0 第 8 點) |

**B. 要先對齊架構才能搬**(寫明要對齊到哪一層)

| # | 參數 | AG Grid 值與出處 | 我們現況 | 要先對齊的層 |
|---|---|---|---|---|
| B1 | `rowBuffer` 10(以像素計 = 10 × 預設列高) | AGS `entities/gridOptions.ts#L1047-L1049`;`rowRenderer.ts#L1679-L1683`;AGD `dom-virtualisation` L21 | 自適應 5–10 | 排程層 + 每格成本層。AG Grid 的 10 列是建立在「rAF 內提交 + 新格工作分幀」上。每列 6–8ms 時,固定 10 已被實測推翻 |
| B2 | 每幀預算 60ms、依捲動方向排序 | AGS `misc/animationFrameService.ts#L49`、`#L108-L129` | 無 | 排程層:要先有「新列次要工作的佇列」 |
| B3 | `suppressAnimationFrame` 預設 false(文件不建議開) | AGS `entities/gridOptions.ts#L2046` | 等於一直走「捲動事件內提交」 | 排程層:捲動事件不提交,改在 rAF 同步提交 |
| B4 | `deferRender` skeleton + startTransition | AGR `cells/cellComp.tsx#L338-L353` | 有骨架帶,但列殼已停用(`data-table-scroll-performance.spec.md:83-105`) | 每格成本層:要先能逐欄宣告「慢格」。畫面上的 skeleton 屬於 user 看得到的行為 |
| B5 | 欄虛擬化,兩側各 200px buffer | AGS `columns/columnViewportService.ts#L150-L152`;AGD `dom-virtualisation` L42;預設開(`gridOptions.ts#L1462`) | 沒有欄虛擬化 | 結構層:要先是「每列三 lane」,中央 lane 才能只放可見欄 |
| B6 | 釘選區上限 `MIN_CENTER_VIEWPORT_WIDTH = 50`,太寬就自動解凍 | AGS `pinnedColumns/pinnedColumnService.ts#L18`、`#L36-L79`、`#L190-L235`;AGD `column-pinning` L34 | BL-005:100px、只解凍左側、從最靠中間的那欄開始、寬度回來就恢復(`data-table.spec.md:113`) | **行為衝突,要 user 決定**。AG Grid 是左右交替、右側先、左側從最外面那欄開始,而且是永久解凍:直接寫回 `column.pinned = null`,不會自動恢復。我們的門檻值是 user 2026-12-04 授權「照你建議」後由 AI 量 Notion 定的(`:113`),機制來自 user 2026-11-27「跟notion 一樣的設計啊」(WIP 報告 §2 JSON) |
| B7 | 停止捲動判定 150ms | AGS `gridBodyComp/gridBodyScrollFeature.ts#L34`、`#L366-L381` | 250ms(`data-table.tsx:3172-3176`:為了少觸發 rich cell 樹重新 cascade) | 每格成本層:250 是在補償我們每格的成本 |
| B8 | 不設虛擬化門檻:一般版面永遠虛擬化 | `rowRenderer.ts#L1686-L1752` 沒有列數門檻 | `VIRTUAL_THRESHOLD = 30` | 結構層 + 每格成本層(門檻存在的理由要先查清楚,本次沒查) |
| B9 | `debounceVerticalScrollbar`(預設 false,100ms) | `gridOptions.ts#L2024`;`gridBodyScrollFeature.ts#L32`、`#L155-L163` | 無 | 排程層 |

**C. 根本不能搬**

| # | 項目 | 原因 |
|---|---|---|
| C1 | Enterprise 7 項的程式碼(格區間、Advanced Filter、Tree Data、Tree 拖曳、欄選單、欄位面板、Set Filter) | 商業授權(AGD `community-vs-enterprise` L88);依任務限制只照文件行為做 |
| C2 | 主題參數(Theming API 的顏色、間距、圓角、動畫時間) | 視覺必須吃 DS token,和 AG Grid 主題系統是兩套 |
| C3 | AG Grid 自己的 row model 參數(`rowModelType`、transactions、async batching) | 我們的資料邏輯在 TanStack,這層不是同一套 |
| C4 | `animateRows` 的動畫時間 | 動畫時間的 SSOT 是 DS motion token |

---

## 5. 授權邊界(Q5)

頁首有 `enterprise: true` 的頁(release-37.0.0,AGD `<頁>/index.mdoc` 第 3 行):cell-selection、cell-selection-fill-handle、cell-selection-handle、clipboard、column-menu、context-menu、filter-advanced、filter-multi、filter-set、grouping、grouping-row-dragging、tree-data、tree-data-row-dragging、master-detail、side-bar、status-bar、toolbar、tool-panel-columns、cell-editing-batch、excel-export、pdf-export、formulas、calculated-columns、aggregation、row-numbers、provided-cell-editors-rich-select。

和我們相關的 Community 頁(頁首沒標):row-dragging(含 managed / unmanaged / to-grid / customisation)、cell-editing、cell-editing-full-row、cell-editing-validation、column-pinning、column-sizing、column-moving、row-sorting、row-pinning、row-selection(含 single / multi)、keyboard-navigation、accessibility、dom-virtualisation、row-pagination、undo-redo-edits、floating-filters、filter-text / date / number、filter-quick、column-groups、row-height、tooltips、localisation、column-headers、row-styles、csv-export、cell-text-selection、grid-size、data-update-transactions。

注意:頁首沒標 enterprise 的頁,裡面個別段落仍可能提到 Enterprise 的東西(例:`column-pinning` L45 講到 Enterprise 的欄選單)。授權條款原文見 AGD `community-vs-enterprise` L88:Community 是 MIT,Enterprise 需要商業 EULA。

---

## 6. 釘選欄 checkerboard(Q6,只做原始碼與文件分析)

**WIP 的診斷**(WIP 報告 §5 第 0 項,`tmp/wip-2026-11-25-backup/notes/b160/reports/datatable-impl.md`):main 11 個合成層;分支 23 個,多了左釘選表身 140×20160、右釘選表身 48×20160、表頭列群組 1868×40(三個都是 StickyPosition)、表頭左右兩小塊、代理捲軸;內容層變成 1868×20200。checkerboard 是 main 的 2.61 倍(檢查紀錄 pinned 那列:分支 66/47/45、main 18/20/15)。WIP 的結論是「這是 sticky 架構本身的成本(AG Grid v36 同法)」。

**Chromium 為什麼會把 sticky 升成合成層**【原文】:只要 sticky 元素的位移會隨捲動改變(`HasScrollDependentOffset()`),就加上 `CompositingReason::kStickyPosition`(`https://chromium.googlesource.com/chromium/src/+/refs/heads/main/third_party/blink/renderer/core/paint/compositing/compositing_reason_finder.cc#330`,L325-334)。所以 WIP 和 AG Grid 的釘選區都會被升成合成層。差別在**升的是什麼**。

**對照**

| | WIP 分支 | AG Grid 37 |
|---|---|---|
| sticky 的單位 | 整區表身一塊(左 140×20160、右 48×20160) | 每一列的釘選 lane(AGS `rendering/row/rowComp.ts#L94-L108`;`_general.css#L345-L364`) |
| 數量 | 左右各 1 個高層 + 表頭 | 約 2 ×(已掛的列數)個小層 + 表頭 lane;已掛列數 = 可視 + 上下各 `rowBuffer` 10 列,上限 500(§4.2 第 3 步) |
| 每層大小 | 全表高 | 一列高 × 釘選寬 |
| 垂直捲動時要光柵的東西 | 高層進入可視範圍的新圖塊(合成器執行緒) | 已存在的列只是位移;新列要先由主執行緒建 DOM 才有層 |
| 列的 stacking context | — | 每列自己一個(transform,`_general.css` L12-15) |

**判斷**

- 【原文可證】兩者結構不同。WIP 說的「AG Grid v36 同法」只對了一半:同樣用 sticky,但 sticky 的單位不同。
- 【推論】成本結構也會不同:WIP 每次快速捲動,要光柵三塊高層的新圖塊;AG Grid 是很多個小層,光柵量以「已掛的列」為上限。跟不上時的表現也不同:WIP 是合成器的 checkerboard;AG Grid 比較可能是「列還沒建出來」的空白。兩者可能被同一支閘用不同方式計數。
- 【推論】AG Grid 的代價可能在別處:合成層數變成上百個,每幀的層樹與屬性樹更新成本變高。Chromium 會不會把這些小層合併,我**查不到**一手出處(只讀了 `compositing_reason_finder.cc`;layerization 的 `PaintArtifactCompositor` 沒讀)。
- **結論**:成本「會不同」可以確定;「會變好還是變壞」讀程式碼判斷不了。下一步建議兩件事一起做:(1) 先做一個每列三 lane 的原型,用同一支閘 `data-table-fast-scroll.mjs --mode=pinned` 量;(2) 用同一個手勢量 AG Grid 37 Community 本身當外部參照(WIP 方向 (c),但版本改成 37.0.0)。兩邊必須同網域(M32(h);`reference_perf_validation_same_host.md`)。

---

## 7. 建議寫進 `data-table.spec.md` 的標竿段(草稿)

> 以下是草稿,協調者寫入前要做三件事:核對每句 user 原話是否逐字;今天(2026-12-13)那句原話目前只出現在派工單,要先登記進 BL-011 sources;確認段落位置(建議取代 `:214-245` 的版本政策段,並更新 `:101` 的標題出處)。

### 標竿:AG Grid 37.0.0(單一標竿;升 AG Grid 大版時本段整段重讀)

**為什麼只認一家**:表格的行為和架構只對照一家,直接照著做。以後出問題,翻它的文件和原始碼就有答案可以對照;如果東拼西湊,出了問題沒有人知道該照誰修。依據是 user 的原話:

- 2026-11-17:「…包括所有我們有用的套件都要更新並重新對標最新版的 ag grid 然後把整個架構更新包括捲動的機制與設計，反正要全部對標才符合我們之前定義的修改標準吧？因為這樣有問題才有東西可以查證啊…」(`governance/backlog/items.json:612`)
- 2026-11-28:「table 框架更新並對齊最新版 ag grid」(`governance/backlog/items.json:617`)
- 2026-12-13:「可以照這個順序然後順便開始表格的那個待辦（升級研究），確保對齊最新版本ag grid 的框架並把所有套件都更新的那個待辦…」(`governance/backlog/items.json:622`)
- 2026-12-13(派工單轉述,待登記):「「研究 AG Grid 和 TanStack 最新版，決定以誰為標竿。」你可以研究，但我認為按照我們目前所有表格的需求可能是 ag grid,你仔細研究查證，然後標竿訂好之後就是直接照著跑，這樣以後遇到問題才有辦理有參照可以解決，否則拼裝車的話沒人知道該怎麼修，我們現在效仿 ag grid 也是同樣原因吧？我們表格就是按照這種方式也是因為這種原因吧？」
- 同一個原則在其他題目上出現過(原話講的是別的題目,拿來支持本段是 AI 外推,只作旁證):篩選運算子「…直接參考，不同運算子的文案請勿分不同的設計系統去參考，如此才能確保整個運算子的設計語言和語言是一致的,如果分散去參考反而會不一致…」(`governance/backlog/items.json:3828`);懸而未決題「…確保不要再那邊給我拼裝車」(`governance/planning/2026-09-25-interaction-and-hover-remediation.md:137`)。

**標竿的範圍**

1. **行為與渲染架構**只對照 AG Grid Community 37.0.0。Community 是 MIT 授權,原始碼可以讀(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/community-vs-enterprise/index.mdoc#L88)。
2. **Enterprise 的行為**(格區間選取、Advanced Filter、Tree Data、Tree Data 拖曳、欄選單、Columns Tool Panel、Set Filter)只照文件描述做,不讀、不抄它的程式碼。每一項的文件頁首都標了 enterprise(例:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/cell-selection/index.mdoc#L3)。
3. **TanStack Table 9.3.1 是邏輯層,不是標竿**。它自述是 headless,不是現成的表格元件,markup 由使用者自己負責(https://raw.githubusercontent.com/TanStack/table/@tanstack/react-table@9.3.1/docs/overview.md L56-L68);虛擬化也不內建,要另接 TanStack Virtual(https://raw.githubusercontent.com/TanStack/table/@tanstack/react-table@9.3.1/docs/framework/react/guide/virtualization.md L24)。TanStack 負責「算什麼」,AG Grid 決定「怎麼畫、怎麼排程、怎麼互動」。
4. **架構對齊到 v36 起的單一捲動盒**:一個 `overflow:auto` 的 viewport,原生捲軸藏起來,另有 `aria-hidden` 的代理捲軸(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L93-L117);每列一個 row 元素,裡面三條 lane,左右釘選 lane 每列各自 `position: sticky`(同檔 #L345-L364;https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/row/rowComp.ts#L94-L108);表頭在 sticky 頂帶裡(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/gridHeaderComp.ts#L27-L28)。官方換架構的理由是分開容器、用 JS 同步捲動會產生可見的延遲(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-36/index.mdoc#L92)。
5. **捲動排程對齊 AG Grid React**:捲動事件只記位置(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L320-L338);rAF 內以 60ms 預算處理(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/misc/animationFrameService.ts#L136-L195);列清單在 rAF 內同步提交(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-react/src/reactUi/rows/rowContainerComp.tsx#L72-L97)。
6. **參數照搬的規則**:只有在它依賴的那一層已經對齊之後,參數才能照搬;還沒對齊的參數要寫明卡在哪一層(本 spec「參數對照表」)。
7. **標竿以外的自有設計**要逐條登記理由:反向選取(MUI X 模型,本 spec「L2 一」)、底部新增列(本 spec「Inline create row」)、排序管理面板。
8. **和標竿不同的地方**一律登記在「與標竿的差異」表,每列附 user 原話(檔:行)或工程證據;沒登記的差異 = bug。已知一列:凍結欄自動解凍(BL-005,Notion 式 100px、可恢復)和 AG Grid 不同。AG Grid 是 grid − 50px、左右交替、永久解凍(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/pinnedColumns/pinnedColumnService.ts#L190-L235)。
9. **版本政策**:對照的版本 = 實際讀過的 exact tag(目前是 `release-37.0.0`)。升 AG Grid 大版時,先讀該版的 upgrading 文件(例:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-37/index.mdoc),再更新本段。

---

## 8. BL-011 實作要做什麼

### 8.1 要改的架構點(依相依順序)

1. **套件**(WIP 第 1 步的 v9 遷移可以沿用,但要改成以下版號):`@tanstack/react-table ^9.3.1`(table-core 9.3.1、react-store ^0.11.2);`@tanstack/react-virtual ^3.14.34`(virtual-core 3.20.0);dnd-kit 維持 6.3.1 / 10.0.0 / 3.2.2,不換新線(理由見 §1)。AG Grid **不進** DS 的相依,只在量測用的拋棄式頁面裝 `ag-grid-community` / `ag-grid-react` 37.0.0(MIT)。
2. **結構層**:改成 v37 的 DOM。單一捲動盒 + 代理捲軸;表頭在 sticky 頂帶;**每列一個 row 元素,裡面三條 lane,左右釘選 lane 每列各自 sticky**(取代 main 的三容器同步,也取代 WIP 的整區 sticky 面板);列用絕對定位 + transform。
3. **排程層**:捲動事件不提交;rAF 合併後,在 rAF 內同步提交;新列的次要工作進有預算、依方向排序的佇列。【推論,要先做 3 行 POC(M2)】react-virtual 的 `useFlushSync` 只能開或關,做不到「rAF 內 flushSync」。可能要直接用 virtual-core 的 `Virtualizer`,自己寫 React 綁定(和 ag-grid-react 自己綁定同一個思路)。
4. **每格成本層**:值的格式化移到 React 外面(純函式,依欄型);格元件依(值、欄、列狀態)memo;純文字欄型不走 renderer(AGD `scrolling-performance` 的 Avoid Cell Renderers 一節);慢的欄型可以宣告 deferRender(畫面會出現 skeleton,屬於 user 看得到的行為,要先確認)。
5. **欄虛擬化**:結構層對齊後再加,兩側各 200px。
6. **閘與 spec**:三區段(`data-table.spec.md:101-116`)、版本政策段(`:214-245`)、`data-table-scroll-performance.spec.md:161` 的說法都要重寫。綁在三容器 DOM 上的閘(例:I13 依賴「center header panel 是捲動容器」,`:113` 附近)要全部改目標。

### 8.2 要搬的參數

- **馬上**:A1 500 列上限(只套有高度約束的模式)、A2 代理捲軸 aria-hidden。
- **結構層對齊後**:B5 欄虛擬化 200px、B8 拿掉虛擬化門檻(要先查門檻存在的理由)。
- **排程層對齊後**:B2 60ms 預算 + 方向排序、B3 不在捲動事件提交、B9 debounce 選項。
- **每格成本層對齊後**:B1 固定 rowBuffer 10、B4 deferRender、B7 150ms 停止判定。每一項都要用 `data-table-scroll-performance.spec.md` 的同一套閘重新量過才能定案。
- **交 user**:B6 解凍規則、A3 列全寬與焦點框疊放,以及 v37 的鍵盤變更(Space 放開才觸發、Ctrl+Space,AGD `upgrading-to-ag-grid-37` L79-81、L116)、多欄排序序號位置(L195)。

### 8.3 風險

1. **釘選欄效能方向未知**(Q6):每列 sticky lane 會產生上百個小合成層。先做原型量,並同網域量 AG Grid 37 當參照,再決定。閘的 1.5× 上限不能放寬來配合。
2. **Enterprise 7 項沒有原始碼可以對照**:只能靠文件、官方範例,加上我們自己的閘當參照。
3. **會改到 user 已定案的畫面**:B6、A3、鍵盤、排序序號。依 work-process 第 1 點,這些要停下來回報,不得自行接受。
4. **TanStack Virtual 3.14 → 3.20 的行為變更**,可能讓我們針對 3.13.23 寫的補償失效或重複:3.15.0 預設在往回捲時跳過尺寸調整,並加了 iOS 的延後處理;3.19.18 列高剛好等於估計值時也會記錄;3.20.0 #1437 修正離開可視範圍時變高的列(virtual-core CHANGELOG 3.15.0 / 3.19.18 / 3.20.0)。對應的程式碼註解在 `data-table.tsx:754`、`:2655`、`:2702`、`:3203`,每處都要重驗。另外 `package.json` 寫 `^3.13.23`,但實裝已經是 3.14.32,spec 和註解引的版號都過時了。
5. **TanStack v9 是 ESM-only,而且會改公開型別**:WIP 報告 §2 的 JSON 列了 12 筆 narrowed 型別。要登記發版說明(`props-naming.md`「相容政策」)。
6. **WIP 分支的 commit**(`2ef204f17` / `20c64174e`)不在這個 clone 裡,只在 b160 工作區。第 1 步(v9 遷移)可以拿來用;第 2 步(整區 sticky)要依本報告重做成每列 lane。

---

## 附錄 A:查不到 / 沒查的

- client-side 反向選取(include / exclude)在 AG Grid Community 的對應:查過 `row-selection`、`row-selection-multi-row`,沒找到。
- 底部新增列的專頁:查過 docs 目錄裡名稱含 new / add / insert / create 的頁,沒找到。
- Chromium 會不會把很多 sticky 小層合併:只讀了 `compositing_reason_finder.cc`,沒讀 `PaintArtifactCompositor`。
- `dndkit.com` 被沙箱網路擋(proxy 403),dnd-kit 的狀態改用 GitHub README、分支和 release 判斷。
- `VIRTUAL_THRESHOLD = 30` 存在的理由:本次沒查。

## 附錄 B:本次讀過的一手檔(都在 $TMPDIR,沒進 repo)

- AG Grid 37.0.0:`gridBodyComp/gridBodyComp.ts`、`gridBodyComp/gridBodyScrollFeature.ts`、`gridBodyComp/fake{H,V}ScrollComp.ts`、`gridBodyComp/rowContainer/rowContainerCtrl.ts`、`rendering/rowRenderer.ts`、`rendering/row/rowComp.ts`、`rendering/row/rowCtrl.ts`、`rendering/cell/cellComp.ts`、`misc/animationFrameService.ts`、`columns/columnViewportService.ts`、`pinnedColumns/pinnedColumnService.ts`、`entities/gridOptions.ts`、`theming/core/css/{_general,_grid-layout,_header}.css`;ag-grid-react `reactUi/{utils.tsx, rows/rowContainerComp.tsx, rows/rowComp.tsx, cells/cellComp.tsx}`;文件約 70 頁(含 upgrading 34 / 35 / 36 / 36-1 / 36-2 / 36-3 / 37)。
- AG Grid 36.0.0 / 35.3.1:`gridBodyComp.ts`、`rowComp.ts`、`_general.css`(36.0.0)。v33.3.2:`gridBodyComp.ts`。
- TanStack Table 9.3.1:`overview.md`、`framework/react/guide/{column-pinning,virtualization,migrating,column-sizing}.md`。
- TanStack Virtual:react-virtual 3.14.34 與 virtual-core 3.20.0 的 npm 原始碼包;virtual-core CHANGELOG(main 分支)。
- dnd-kit:README(main 與 master)、branches API、releases API。
- Chromium:`compositing_reason_finder.cc`(googlesource main)。
