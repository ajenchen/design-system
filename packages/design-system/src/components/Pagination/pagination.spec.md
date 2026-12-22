---
component: Pagination
family: composite
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
  - isStructural
benchmark:
  - Ant Design Pagination: github.com/ant-design/ant-design/tree/master/components/pagination
  - MUI Pagination: github.com/mui/material-ui/tree/master/packages/mui-material/src/Pagination
  - Atlassian Pagination: atlassian.design/components/pagination
  - shadcn Pagination: ui.shadcn.com/docs/components/pagination
  - TanStack Table Pagination: tanstack.com/table/latest/docs/guide/pagination
  - Carbon Pagination: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Pagination
  - Polaris Pagination: polaris-react.shopify.com/components/navigation/pagination
---

# Pagination 設計原則

## 定位

Pagination 是「大量資料切成多頁後的位置導覽」——顯示當前頁、允許直接跳到任一頁。

基於 shadcn/ui Pagination 的 DOM 骨架(`nav >(操作群 div)> ul > li` + 當前頁 `aria-current="page"`;shadcn 是 `nav > ul > li > a`,[pagination.tsx#L11-L53](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L11-L53),操作群 div 是本 DS 加的),但**按鈕消費 DS `Button`、事件驅動、資料模型 = `total`(總筆數)+ `pageSize`(Ant Pagination 同款,總頁數內部推導;Ant `total`「Total number of data items」,[index.en-US.md#L65](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L65)),非 shadcn 原生的 `<a href>` 連結型**——本 DS 服務 app 產品場景;需要 URL 同步時由 consumer 在 `onPageChange` 接 router,不是把按鈕換成連結。`page` / `pageSize` 皆 dual-mode(傳值 = controlled,不傳 = uncontrolled)。

**本元件是分頁的完整功能 SSOT**(2026-07-06 原記 user 拍板〔UD-J18〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):頁碼、總筆數資訊(`showTotal`)、每頁筆數選單(`pageSizeOptions`)全部 own 在此——Ant(showTotal / showSizeChanger 內建於 Pagination,[index.en-US.md#L59-L61](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L59-L61))/ Carbon(page-size select 內建,`pageSizes` [Pagination.tsx#L150](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Pagination/Pagination.tsx#L150))/ MUI TablePagination(rows-per-page + range 內建,[TablePagination.js#L140-L141](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L140-L141))同派。DataTable 等 consumer **轉發 config 消費本元件**,不自拼分頁列。

**Layout Family**:非 4-family — self-contained composite(nav 橫排 control row);個別按鈕消費 Family 3(Button Pill)。

**樣式派系**(2026-07-05 原記 user 拍板〔UD-J17〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):本系統採數字頁碼列(上下頁箭頭 + 數字 + ellipsis 摺疊)，使用者可同時看見目前位置、鄰近頁與頭尾邊界。純上下頁或 page Select 是不同導覽模式，不在此元件內並存。

---

## 何時用

- 資料表翻頁(**優先用 `<DataTable pagination>` 內建**,見下方分界)
- server 分批載入的列表頁 / 搜尋結果頁(消費端自行 slice 或 server 端分頁)
- 任何「使用者需要知道總頁數、且可能想直接跳到某頁」的順序瀏覽

## 何時不用

| 情境 | 改用 |
|------|------|
| 無盡瀏覽 feed(activity stream / 通知列表) | 虛擬滾動或 load-more,不是頁碼 |
| 資料表且已用 `<DataTable>` | `<DataTable pagination>` 內建(不要自己在表格下手排 standalone Pagination) |
| 精靈流程「上一步 / 下一步」 | `Steps`(流程進度)+ Button——頁碼是**位置導覽**,不是流程推進 |
| 檢視切換(清單 / 看板 / 時間軸) | 工具列尺度用 `SegmentedControl`(互斥選值);頁面層級、使用者自建的檢視分頁用 `Tabs`(`../Tabs/tabs.spec.md`「Tabs 與 SegmentedControl 的分界」) |
| 資料不足 2 頁且未來也不會成長 | 不放 Pagination(元件本身單頁仍照常渲染;`total <= 0` 才不渲染——見邊界案例) |

## 近親分界

- **vs `SegmentedControl`**:兩者都是「多顆中亮一顆」,但語意不同——SegmentedControl 是**互斥選值**(選項固定 2-5 個、每個選項有語意),Pagination 是**位置導覽**(頁數動態、可摺疊、數字本身無語意)。SegmentedControl 恆有一值且不可空;Pagination 的當前頁是「你在哪」不是「你選了什麼」。
- **vs `<DataTable pagination>`**:DataTable 把 TanStack 分頁列模型(v9 `createPaginatedRowModel`,v8 名 `getPaginationRowModel`)封裝在內部並消費本元件 render 分頁列(Ant Table 消費 Pagination([table/index.en-US.md#L138](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L138))/ Atlassian DynamicTable `rowsPerPage` 同模式([@atlaskit/dynamic-table@19.3.8 types.d.ts](https://unpkg.com/@atlaskit/dynamic-table@19.3.8/dist/types/types.d.ts),相依 `@atlaskit/pagination`))。表格場景一律走內建;standalone Pagination 留給非 DataTable 的列表 / 搜尋結果頁。
- **vs 虛擬滾動**:兩者是互斥的大資料策略(TanStack 官方定位為 alternative strategies)——分頁 = 使用者主動換頁、每頁固定筆數;虛擬滾動 = 連續滾動、只渲染可視列。同一份資料不可同時用兩者。
- **vs `Button secondary`(語意分界)**:當前頁「視覺上」= secondary 一比一(直接消費),但**語意兩條線**——secondary 是「次要動作」(action emphasis),當前頁是「持續選中」(selection state,由 `aria-current="page"` 承載)。在一般 UI 不得反過來拿 secondary 冒充「選中」表達(選中語意元件走 Chip / SegmentedControl / Pagination);此處是 selection 元件消費 action variant 當視覺 host,方向合法。

---

## 內部結構與摺疊規則

```
◀ 上一頁   1   …   4  [5]  6   …   12   下一頁 ▶
```

- **格位配置**:boundary 1 固定;sibling 隨「窄容器階梯」(下節)走 —— 階 0–1 為 1、階 2–3 為 0(兩者都是內部常數,v1 不開 props)。完整形態最大格位 = 首尾各 1 + 當前頁左右各 1 + 當前頁 + 2 顆 ellipsis = **7 格**,超過即摺疊;階 2 起 sibling 0 → **5 格**(2026-09-05 更正經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段)。若未來有多個消費者需要不同視窗，再將 boundary / sibling 設定開為受控 API。
- **Ellipsis 非互動**:純指示符號(`MoreHorizontal` icon + `aria-hidden`),不可點——對齊 MUI / shadcn(非互動 ellipsis:MUI 省略格是 `div`,[PaginationItem.js#L64](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/PaginationItem/PaginationItem.js#L64)、[#L388-L395](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/PaginationItem/PaginationItem.js#L388-L395);shadcn 是 `aria-hidden` 的 `span`,[pagination.tsx#L104-L116](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L104-L116))。**Ant 為可點 jump-5 派**(rc-pagination 預設把省略格渲染成 `jump-prev` / `jump-next`:hover 顯 «/»、click 跳 5 頁,`https://github.com/react-component/pagination`);本 DS 選非互動,快速跳頁留給未來 `showQuickJumper`。Breadcrumb 的可點 ellipsis 是 collapse dropdown 場景,語意不同。
- **上下頁按鈕**:iconOnly(`ChevronLeft` / `ChevronRight`),在第一頁 / 最後一頁時 `disabled`。
- 頁碼格位由內部演算法產生;兩顆省略號各自身分穩定,翻頁時不互相 remount(演算法簽名與 React key 等實作細節由 `pagination.tsx` 檔內註解單一持有,spec 不重述——職責分離)。

## 視覺

- **全部按鈕 = Button variant 純組裝,零視覺客製**(2026-07-06 user 抓出後精煉):上下頁 = `text` iconOnly、未選數字 = `text`、**當前頁 = `secondary`**——secondary 的 rest(primary 描邊+染字+不染底)/ hover(升 hover 階)/ active(深一階)與 `semantic.css`「選中狀態」canonical 完全同拼寫,直接消費不手寫平行副本(M17/M23)。唯一的 className = 等寬幾何(min-width 方形節奏對齊 Ant:minWidth = height = item-size,[pagination/style/index.ts#L484-L485](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L484-L485);屬 bundled family 合法)。
- **語意與視覺分工**:「選中」語意由 `aria-current="page"` 承載;Button secondary 僅為視覺 host(action 元件本身無選中語意,見近親分界)。與 Chip / SegmentedControl 選中同一套 token 語言(它們非 Button、自建 element 鏡射同拼寫);同時正是 Ant 當前頁做法(`colorPrimary` 描邊+字+不染底、hover `colorPrimaryHover`)。
- **間距兩層**:頁碼列內部(數字鈕之間)屬 bundled family(`tokens/layoutSpace/layoutSpace.spec.md` 已明文「Pagination 內部」元件自管),元件固定;完整形態的「資訊 ↔ 操作群」與「頁碼 ↔ 每頁選單」群組間距消費 `--layout-space-tight`(density-aware,與 DataTable 表格→分頁列同 token)。

## 完整形態(showTotal / pageSizeOptions)

**Layout =「資訊左、操作右」**(對齊 Ant 源碼結構:total 文字是最左元素、size changer 是最右元素,[rc-pagination Pagination.tsx#L629-L652](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L629-L652)——資訊「你在哪」與操作「換頁/換每頁筆數」分離):

```
第 1–20 筆,共 85 筆                    ◀ [1] 2 3 4 5 ▶  [20 筆/頁 ▾]
```

- `showTotal`(opt-in):左側 range 格式「第 x–y 筆,共 N 筆」——Ant「1-20 of 85 items」([demo/total.tsx#L15](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/demo/total.tsx#L15),Ant 本身無預設格式、這是官方範例)/ MUI「1–5 of 13」(預設 [TablePagination.js#L140-L141](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L140-L141))/ Carbon「1–10 of 128 items」(預設 [Pagination.tsx#L223](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Pagination/Pagination.tsx#L223))三家共識,非單純總數。
- `pageSizeOptions`(opt-in):頁碼右側顯示「N 筆/頁」選單，並消費既有 `Select size="sm"`。變更每頁筆數時自動回第 1 頁，避免換大 pageSize 後停在超界頁而出現 clamp 歧義。
  - **每頁筆數選單依內容寬**(2026-12-20 BL-751):寬度軸 = `width="hug"`(`../Field/field-controls.spec.md`「寬度軸」),觸發鈕寬 = 目前那一項的字 + 箭頭 + 內距,經下方「換字」換成英 / 德 / 日等較長的字也不截斷、不出省略號;修前寫死 112px(`w-28`),長字被省略號吃掉。三家的每頁筆數選單都不給固定寬:Ant `width: 'auto'`([pagination/style/index.ts#L545-L547](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L545-L547))/ Carbon `inline-size: auto` + `min-inline-size: auto`([_pagination.scss#L87-L93](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L87-L93))/ MUI TablePagination 的選單只給內距與外距、沒有寬([TablePagination.js#L86-L109](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L86-L109))。窄容器階梯照舊量各子元素的實際寬(下方「窄容器階梯」),選單變寬就照實際寬提早收。閘 `scripts/gates/browser/pagination-narrow-ladder-invariant.mjs` P6。
- 兩者皆未開 = 純頁碼 inline 形態(consumer layout 決定對齊;表格情境靠右由 DataTable 處理)。
- **換字**(2026-11-26 起,E10;之前這兩段字寫死、改不了):`labels?: Partial<PaginationLabels>`,只給要換的鍵、其餘用 DS 預設 —— `range(start, end, total)` = 左側 range 資訊(預設「第 x–y 筆,共 N 筆」)、`pageSizeOption(size)` = 選單每一項與觸發鈕上的字(預設「N 筆/頁」)。兩個都是**函式**:句子裡有數字、各語言語序不同(同 `../Coachmark/coachmark.spec.md` 的 `labels.step(current, total)`)。2026-12-01 起(BL-086)也可經 I18nProvider `pagination.range` / `pagination.pageSizeOption` 給函式,取值順序照 `lib/i18n/README.md`「Fallback chain」(`labels` → I18nProvider → 預設;字表給錯型別 = 不採用、用預設)。不傳 = 畫面不變。DataTable 的 `pagination` 設定原樣轉發(`../DataTable/data-table.spec.md`「L5:分頁」)。閘 `scripts/tools/i18n-labels-override-invariant.mjs`(P / DT 列)。

---

## 窄容器階梯(RWD,2026-09-04)

**量的是容器不是視窗。** 表格被側欄擠窄時,視窗可能還有 1440px —— Tailwind 的 `sm:`/`lg:` 與
Ant Pagination 的 `responsive`(`useBreakpoint`,[Pagination.tsx#L99-L120](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/Pagination.tsx#L99-L120);Ant 的 `useBreakpoint` 是 grid 的視窗斷點 hook,L22)量的都是視窗,在那個情境一律判「寬螢幕」不會動。
[Carbon 是唯一用 container query 的一家](https://github.com/carbon-design-system/carbon/blob/f577d3573ab87b97fb774a3482402ffed375aa1b/packages/styles/scss/components/pagination/_pagination.scss#L44-L45)
(`container-type: inline-size` + `@container pagination (max-width: 42rem)`),量測語意對。
我們用 `ResizeObserver` 而不是 CSS container query,因為第 2 階(改格位數)本來就得在 JS 做,
用兩套機制守同一條階梯只會讓它們有機會不同步。

**每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄 —— 這條線是 2026-09-04 user 定的(原話(逐字)「pagination rwd確實要保持固定的瀏覽模式」,對話紀錄 b1e3fe19 第 78369 行,回的是「分頁窄容器策略 —— 上面推導出來的混合方案採不採?」);
Carbon 窄式(容器 < 42rem)藏掉頁碼與每頁筆數選單、只留筆數範圍文字與 ◀▶([_pagination.scss#L60-L72](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L60-L72))、Ant `simple` 把數字換成(rc-pagination [#L423-L424](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L423-L424))
`n / N`,兩者都會在窄寬下切換成本規格「樣式派系」段明文排除的另一種導覽模式,故不採。

| 階 | 砍掉什麼 | 性質 |
|---|---|---|
| 0 | — | 完整形態 |
| 1 | 「N 筆/頁」選單 | **設定**,不是導覽 |
| 2 | 格位 7 → 5(`sibling` 1 → 0) | **同一模式,視窗變小** |
| 3 | 「第 x–y 筆,共 N 筆」 | opt-in **資訊** |
| 4 | **頭尾頁碼**(`boundary` 1 → 0;剩 上一頁 · … · 現在頁 · … · 下一頁) | **同一模式,再省一次**(2026-09-10 user 拍板「我覺得可以砍頭砍尾」)|
| 再窄 | — | 沒有下一階,也**不捲** —— 見下方「為什麼不捲」 |

- **資訊文字永遠不超過一行**(user 要求;原話(逐字)「反正我希望rwd可以讓 資訊文字幾乎完全不會超過一行」,2026-09-04 對話紀錄 b1e3fe19 第 78391 行〔UD-H21〕;原話是「幾乎完全不會」,寫成「永遠」是 AI 收成硬規則):`whitespace-nowrap` + `shrink-0`;階梯在它需要換行之前
  就先砍別的,砍到最後是整段拿掉,不會有半行。沒有這兩個 class 時實測 440px 容器下分頁列高度
  由 28px 爆成 147px(逐字斷行)。
- **門檻不寫死**:總筆數變六位數、頁數變四位數時任何固定 px 都會錯。改成量各階的自然寬
  (子元素寬總和 + gap;子元素都 `shrink-0`、文字 `nowrap`,所以該值與容器寬無關),記進快取後
  挑最高的可容納階;快取只增不減 → 收斂,不會在兩階間來回跳。**副作用(2026-09-05 登記)**:快取記的是各階曾量到的
  最大自然寬,`total` / `totalPages` / `pageSize` 變小之後(頁數從四位數變兩位數)仍用舊的較大值判斷,可能停在比
  實際需要更窄的階,直到重新掛載;要修就在這些 prop 變動時清快取。
- **為什麼不捲**(2026-09-10 改;取代原本的「最後一階整條橫向可捲」):
  - **世界級掃描 16 家、約 20 個分頁原始檔**,`overflow: auto|scroll` 全批只中一條 —— MUI `TablePagination.js:29`,
    而那是**表格頁尾工具列**(root 是 `TableCell`,渲染的是每頁筆數選單 / 筆數文字 / 上下頁鈕,沒有數字頁碼),
    且 `auto` 是避免表格版面被撐破的防守寫法。**沒有任何一家讓數字頁碼列橫向捲動。**
    Carbon 反過來在 `_pagination.scss` 明文寫 `overflow: initial`([#L39](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L39));Ant 全檔唯一 overflow 是 clearfix 那條([pagination/style/index.ts#L686-L692](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L686-L692));
    其餘十一家的分頁原始檔皆 0(2026-09-10 掃描;當時沒逐家留網址,2026-11-16 不再列名)。
    主流解是**收合頁碼**(Carbon PaginationNav 在 `isSm` 砍到 4 顆、Ant `pageBufferSize`)。
  - **我們的數字**:砍完頭尾的最後一階 = 5 格 × 28px + 4 × gap 4px = **156px**;DS 定義的最窄容器是側欄面板下限
    240px(`../AppShell/app-shell.tsx` 的常數 `PANEL_WIDTH_MIN_DEFAULT`;2026-11-13 前是 token `--sidebar-width-min`,同一個 240),扣內距約 208px —— 支援得到的寬度都放得下,不需要捲。
  - **連帶修掉的副作用**:`overflow-x-auto` 常掛時,CSS 規範讓另一軸也算成 auto,於是**每一個寬度**都在裁上下 ——
    焦點框(實測往外的框上下像素 0 / 0)、陰影、浮層一起被切。拿掉之後這三件同時解決,分頁按鈕的焦點框
    因此回到預設的**往外**(`ds-canonical/references/focus-canonical.md`「問題二:畫在外面還是裡面?」「≥ 4px → 往外」)。
  - **原本那條捲動的來歷**(沒有 user 原話核准)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
  - **不消費 `<ScrollArea orientation="horizontal">`**:理由不變(它的 affordance 是 ChevronLeft/Right,跟分頁自己的
    上下頁箭頭長得一模一樣,同一列會分不清「捲動」還是「翻頁」);現在更直接 —— 分頁列根本不捲。
- **格位是既有參數,不是新機制**:`boundary` / `sibling` 本來就是摺疊演算法的入參;
  [MUI `usePagination` 的 `boundaryCount=1` / `siblingCount=1`](https://github.com/mui/material-ui/blob/e9e46749dc031d9938411bb12adbfc1054f20672/packages/mui-material/src/usePagination/usePagination.js#L7-L18)
  與 [Primer 的 `marginPageCount=1` / `surroundingPageCount=2`](https://github.com/primer/react/blob/31c717c3901f0940af23c40e0c54de9f54f9036c/packages/react/src/Pagination/Pagination.tsx#L128-L130)
  都把這兩顆旋鈕開成公開 API,只是交給開發者手填。**「隨容器寬自動轉」沒有現成一家在做,是我們的組合**(M22 誠實標註)。
- **機械閘** = `scripts/gates/browser/pagination-narrow-ladder-invariant.mjs`(`npm run test:pagination-invariants`),
  載入「窄容器階梯」story 的五個固定寬度容器 —— 各自在掛載時由 layout effect 收斂,不依賴
  ResizeObserver(背景分頁不送 RO callback,靠 RO 的驗證在很多環境會空轉)。
  斷言:P1 資訊文字 ≤ 1 行(量 `rect.height / lineHeight`,不是查 class)/ P2 階梯單調不回頭 /
  P3 每一階都還是數字頁碼 / P4 五個容器至少走過 3 個不同的階(否則本閘空轉)/ P5 隔一個 rAF 再量結果相同。

---

## 邊界案例

| 情境 | 行為 |
|------|------|
| `total <= 0` | 不渲染(回傳 null)——沒有資料可導覽 |
| 先 0 筆、資料到了才出現 | 照「窄容器階梯」量容器:出現那一刻開始量,之後容器變窄變寬照樣換階,跟一開始就有資料的相同 |
| 單頁(`total <= pageSize`) | **照常渲染**(單顆當前頁 + disabled 上下頁)——對齊 Ant `hideOnSinglePage` 預設 false([index.en-US.md#L52](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L52))+ MUI(usePagination 沒有單頁隱藏的選項,[usePagination.js#L7-L18](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/usePagination/usePagination.js#L7-L18));保留版面穩定,避免資料量在 1 頁邊界抖動時整條列出現消失 |
| `page` 越界(< 1 或 > 總頁數) | 防禦性 clamp 後渲染(顯示層不炸);糾正責任在 consumer / DataTable(接資料變動時同步 clamp) |
| `pageSize <= 0`(consumer contract violation) | 防禦 clamp 至 1(不渲染垃圾格位、totalPages 不會變 Infinity/NaN) |
| 極大總頁數(500+) | 摺疊規則不變(恆 ≤ 7 格);數字鈕寬度容納 3-4 位數自然撐開 |
| 邊界頁 disabled 時 focus 落點 | 按到頭的那一下,箭頭在握著焦點時變停用 → Button 不轉原生 `disabled`、焦點留在原鈕(`aria-disabled` 可聚焦停用,焦點離開後才回原生 disabled)。不做 focus 轉移。規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用:焦點留在原處」〔UD-U1021-28〕(2026-10-01 改寫經過 → `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段) |

## Loading / 空值

本元件無 loading 態——換頁中的資料 loading 由列表 / DataTable 層表達(skeleton / CircularProgress),頁碼列維持可互動或由 consumer disable。無資料(`total <= 0`)即不渲染,空狀態由 `Empty` 表達。

---

## 與 DataTable 的關係

分頁列本體(頁碼、showTotal、每頁筆數選單、資訊左操作右 layout)**SSOT 在本元件**;DataTable 只做:轉發 config(`pagination` prop → 本元件 props)、own TanStack state(controlled 消費)、表格→分頁列 tight 間距、純頁碼形態靠右、與虛擬滾動互斥——這些表格側規則 → `../DataTable/data-table.spec.md`「L5:分頁」段。

## 禁止事項

- ❌ **手刻當前頁選中樣式**——必消費選中 canonical(semantic.css SSOT);選中態不得用 primary-hover(那是瞬時 hover 專用階)
- ❌ **把按鈕換成 `<a href>`**——URL 同步由 consumer 在 `onPageChange` 接 router;連結型會破壞 controlled 契約與 Button 消費
- ❌ **與虛擬滾動並用**(同一份資料同時分頁 + 虛擬化)
- ❌ **把 ellipsis 做成可點按鈕**(快速跳頁需求走未來 `showQuickJumper` 類擴充,不是 ellipsis)
- ❌ **用 Pagination 做檢視切換 / 流程推進**(見何時不用)
- ❌ **在 DataTable 下方自行手排 standalone Pagination**(走 `<DataTable pagination>` 內建)

## A11y 預設

**ARIA / Pattern**:WAI-ARIA 無專門 pagination pattern,公認做法(shadcn / MUI / Atlassian 一致)= landmark + current 標記(shadcn [pagination.tsx#L13-L14](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L13-L14)、[#L53](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L53);MUI [Pagination.js#L157-L158](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Pagination/Pagination.js#L157-L158)、[usePagination.js#L127](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/usePagination/usePagination.js#L127);Atlassian [@atlaskit/pagination@17.3.4 pagination.js](https://unpkg.com/@atlaskit/pagination@17.3.4/dist/esm/pagination.js) L106、L121-L122):

- root `<nav aria-label="分頁">`(landmark;預設中文 —— user 2026-10-21 17:24「預設語言是中文」〔UD-U1021-20〕;經 I18nProvider `pagination.label` 或 consumer 傳 `aria-label` 覆寫,同 `lib/i18n/README.md`「Fallback chain」)
- 當前頁按鈕 `aria-current="page"`(**不用** `aria-pressed`——pressed 是可取消的 toggle 語意,當前頁不可「取消」)
- ellipsis `aria-hidden`(純視覺指示)
- 上下頁 iconOnly 按鈕帶 `aria-label`(預設「上一頁」/「下一頁」,`prevAriaLabel` / `nextAriaLabel` props 或 I18nProvider `pagination.previous` / `pagination.next` 可覆寫)
- 每頁筆數選單的讀屏名稱預設「每頁筆數」(I18nProvider `pagination.pageSize` 可覆寫);選項的字由 `labels.pageSizeOption` 給(見「完整形態」的換字條)
- I18nProvider 的 `pagination` 那一組現有四個鍵:`label`(landmark)/ `previous` / `next` / `pageSize`;帶數字的兩段(range 資訊、「N 筆/頁」)不在這一組,經 `labels`

**鍵盤**:Tab 逐鈕聚焦(原生 button 序)、Enter / Space 觸發——全部繼承 Button 原生語意,無自訂 key handler;不做 roving tabindex(頁碼是 nav landmark 內的獨立按鈕群,非 composite widget,對齊 shadcn / Ant / MUI:shadcn 與 MUI 分頁檔全無 key handler(shadcn [pagination.tsx](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx)、MUI [Pagination.js](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Pagination/Pagination.js) / [PaginationItem.js](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/PaginationItem/PaginationItem.js) / [usePagination.js](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/usePagination/usePagination.js) 皆無 `onKeyDown`),Ant 只在各格自己處理 Enter / Space([rc-pagination #L260-L276](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L260-L276)),三家都沒有 roving)。

**驗證**:Storybook a11y 面板 0 critical violation;純鍵盤可完成翻頁與跳頁。

**SizeMatrix N/A rationale**:本元件無 size 軸(單一尺寸,按鈕固定 `size="sm"`)——頁碼列是 chrome 級導覽,不隨 Field 密度縮放。本 DS 表格密度由 DataTable size 控制，分頁列保持穩定高度與命中區，不連動。

## 相關

- `../Button/button.spec.md` — 按鈕消費(text variant / iconOnly / disabled)
- `../Chip/chip.spec.md` — 「持續選中」視覺 canonical 同族(描邊+染字、不染底)
- `../SegmentedControl/segmented-control.spec.md` — 近親分界(互斥選值 vs 位置導覽)
- `../DataTable/data-table.spec.md` — 表格內建分頁(L5 段,SSOT)
- `../Steps/steps.spec.md` — 流程進度 vs 位置導覽分界
- `../../tokens/color/semantic.css` — 選中狀態 token SSOT

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
- `horizontal-overflow.spec.md`
- `segmented-control.spec.md`
