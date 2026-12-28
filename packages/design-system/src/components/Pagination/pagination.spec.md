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

- **骨架**照 shadcn/ui:`nav >(操作群 div)> ul > li` + 當前頁 `aria-current="page"`(shadcn 是 `nav > ul > li > a`,[pagination.tsx#L11-L53](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L11-L53);操作群 div 是本 DS 加的)。
- **頁碼是 DS `Button`,不是 `<a href>`**:本 DS 服務 app 產品。要跟網址同步時,由產品在 `onPageChange` 接 router,不把按鈕換成連結。
- **給 `total`(總筆數)+ `pageSize`**,總頁數由元件推導(同 Ant:`total`「Total number of data items」,[index.en-US.md#L65](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L65))。
- `page` / `pageSize` 傳值 = 由產品控制,不傳 = 元件自己記。

**本元件是分頁的完整功能 SSOT**(原記 user 拍板〔UD-J18〕,查無原話,2026-12-19 改標 AI 推導,BL-269):頁碼、總筆數資訊(`showTotal`)、每頁筆數選單(`pageSizeOptions`)都在這裡,DataTable 等只轉發設定,不自拼分頁列。同樣內建的:Ant([index.en-US.md#L59-L61](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L59-L61))/ Carbon([Pagination.tsx#L150](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Pagination/Pagination.tsx#L150))/ MUI TablePagination([TablePagination.js#L140-L141](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L140-L141))。

**Layout Family**:非 4-family — self-contained composite(nav 橫排 control row);個別按鈕消費 Family 3(Button Pill)。

**樣式派系**(原記 user 拍板〔UD-J17〕,查無原話,2026-12-19 改標 AI 推導,BL-269):只有一種導覽模式 —— 數字頁碼列(上下頁箭頭 + 數字 + 省略號),同時看得到目前位置、鄰近頁與頭尾。只有上下頁、或用選單選頁是另一種導覽模式,任何寬度都不切換過去。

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
- **vs `<DataTable pagination>`**:DataTable 內建分頁,自己切資料、用本元件畫分頁列(同 Ant Table([table/index.en-US.md#L138](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L138)、Atlassian DynamicTable 的 `rowsPerPage`([@atlaskit/dynamic-table@19.3.8 types.d.ts](https://unpkg.com/@atlaskit/dynamic-table@19.3.8/dist/types/types.d.ts),相依 `@atlaskit/pagination`))。表格場景一律走內建;standalone Pagination 留給非 DataTable 的列表 / 搜尋結果頁。
- **vs 虛擬滾動**:兩者是互斥的大資料策略(TanStack 官方定位為 alternative strategies)——分頁 = 使用者主動換頁、每頁固定筆數;虛擬滾動 = 連續滾動、只渲染可視列。同一份資料不可同時用兩者。
- **vs `Button secondary`(語意分界)**:當前頁「視覺上」= secondary 一比一(直接消費),但**語意兩條線**——secondary 是「次要動作」(action emphasis),當前頁是「持續選中」(selection state,由 `aria-current="page"` 承載)。在一般 UI 不得反過來拿 secondary 冒充「選中」表達(選中語意元件走 Chip / SegmentedControl / Pagination);此處是 selection 元件消費 action variant 當視覺 host,方向合法。

---

## 內部結構與摺疊規則

```
◀ 上一頁   1   …   4  [5]  6   …   12   下一頁 ▶
```

- **格位配置**:頭尾各留 `boundary` 頁、當前頁左右各留 `sibling` 頁,其餘收成省略號。兩個都是內部常數、不開參數(v1;有多個使用處要不同值時再開),放不下時照「窄容器階梯」減:

| 「窄容器階梯」的階 | `boundary` | `sibling` | 最多幾格(含兩顆省略號) |
|---|---|---|---|
| 0、1 | 1 | 1 | **7** |
| 2、3 | 1 | 0 | **5** |
| 4 | 0 | 0 | **3**(加上兩顆箭頭 = 上一頁 · … · 現在頁 · … · 下一頁) |

- **連點只算一下**:換頁後頁碼換一組,滑鼠底下可能已經是別頁;連點的第二下以後落在別頁上 → 不換,所以雙擊 7 就是第 7 頁。上一頁、下一頁是同一顆,連點照舊一下換一頁。理由與出處同 `../TimePicker/time-picker.spec.md`「連點只算一下」【AI 推導】。
- **Ellipsis 非互動**:純指示符號(`MoreHorizontal` icon + `aria-hidden`),不可點,快速跳頁留給未來的 `showQuickJumper`。
  - 同樣不可點的:MUI / shadcn(MUI 省略格是 `div`,[PaginationItem.js#L64](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/PaginationItem/PaginationItem.js#L64)、[#L388-L395](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/PaginationItem/PaginationItem.js#L388-L395);shadcn 是 `aria-hidden` 的 `span`,[pagination.tsx#L104-L116](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L104-L116))。
  - 沒有照 Ant:它的省略格可以點、一次跳 5 頁(rc-pagination 預設把省略格渲染成 `jump-prev` / `jump-next`:hover 顯 «/»、click 跳 5 頁,`https://github.com/react-component/pagination`)。
  - Breadcrumb 的省略號可以點,因為它打開的是被收起來的那幾層選單,不是跳頁。
- **上下頁按鈕**:iconOnly(`ChevronLeft` / `ChevronRight`),在第一頁 / 最後一頁時 `disabled`。
- 摺疊的演算法與兩顆省略號的 React key 住 `pagination.tsx` 檔內註解。

## 視覺

- **全部按鈕 = Button variant 純組裝,零視覺客製**:上下頁 = `text` iconOnly、未選數字 = `text`、**當前頁 = `secondary`**——secondary 的 rest(primary 描邊+染字+不染底)/ hover(升 hover 階)/ active(深一階)與 `semantic.css`「選中狀態」canonical 完全同拼寫,直接消費不手寫平行副本(M17/M23)。唯一的 className = 等寬幾何(min-width 方形節奏對齊 Ant:minWidth = height = item-size,[pagination/style/index.ts#L484-L485](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L484-L485);屬 bundled family 合法)。
- **語意與視覺分工**:「選中」語意由 `aria-current="page"` 承載;Button secondary 僅為視覺 host(action 元件本身無選中語意,見近親分界)。與 Chip / SegmentedControl 選中同一套 token 語言(它們非 Button、自建 element 鏡射同拼寫);同時正是 Ant 當前頁做法(`colorPrimary` 描邊+字+不染底、hover `colorPrimaryHover`)。
- **間距兩層**:頁碼列內部(數字鈕之間)屬 bundled family(`tokens/layoutSpace/layoutSpace.spec.md` 已明文「Pagination 內部」元件自管),元件固定;完整形態的「資訊 ↔ 操作群」與「頁碼 ↔ 每頁選單」群組間距消費 `--layout-space-tight`(density-aware,與 DataTable 表格→分頁列同 token)。

## 完整形態(showTotal / pageSizeOptions)

**Layout =「資訊左、操作右」**(對齊 Ant 源碼結構:total 文字是最左元素、size changer 是最右元素,[rc-pagination Pagination.tsx#L629-L652](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L629-L652)——資訊「你在哪」與操作「換頁/換每頁筆數」分離):

```
第 1–20 筆，共 85 筆                    ◀ [1] 2 3 4 5 ▶  [20 筆/頁 ▾]
```

- `showTotal`(opt-in):左側 range 格式「第 x–y 筆，共 N 筆」(數字加千分位,頁碼按鈕不加:`../../lib/i18n/README.md`「帶參數的句子 = 函式」)——Ant「1-20 of 85 items」([demo/total.tsx#L15](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/demo/total.tsx#L15),Ant 本身無預設格式、這是官方範例)/ MUI「1–5 of 13」(預設 [TablePagination.js#L140-L141](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L140-L141))/ Carbon「1–10 of 128 items」(預設 [Pagination.tsx#L223](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/react/src/components/Pagination/Pagination.tsx#L223))三家共識,非單純總數。
- `pageSizeOptions`(opt-in):頁碼右側顯示「N 筆/頁」選單，並消費既有 `Select size="sm"`。變更每頁筆數時自動回第 1 頁(元件自己做;`page` 由產品控制時經 `onPageChange(1)` 告訴產品)，避免換大 pageSize 後停在超界頁而出現 clamp 歧義。
  - **每頁筆數選單依內容寬**(2026-12-20 BL-751):寬度軸 = `width="hug"`(`../Field/field-controls.spec.md`「寬度軸」),觸發鈕寬 = 目前那一項的字 + 箭頭 + 內距,經下方「換字」換成英 / 德 / 日等較長的字也不截斷、不出省略號;修前寫死 112px(`w-28`),長字被省略號吃掉。
  - 三家的每頁筆數選單都不給固定寬:Ant `width: 'auto'`([pagination/style/index.ts#L545-L547](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L545-L547))/ Carbon `inline-size: auto` + `min-inline-size: auto`([_pagination.scss#L87-L93](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L87-L93))/ MUI TablePagination 的選單只給內距與外距、沒有寬([TablePagination.js#L86-L109](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L86-L109))。
  - 選單變寬,「窄容器階梯」就照實際寬提早收。閘 `scripts/gates/browser/pagination-narrow-ladder-invariant.mjs` P6。
- 兩者皆未開 = 純頁碼 inline 形態(consumer layout 決定對齊;表格情境靠右由 DataTable 處理)。
- **換字**:`labels?: Partial<PaginationLabels>`,只給要換的鍵、其餘用 DS 預設。DataTable 的 `pagination` 設定原樣轉發(`../DataTable/data-table.spec.md`「L5:分頁」)。
  - `range(start, end, total)` = 左側的筆數資訊,預設「第 x–y 筆，共 N 筆」;`pageSizeOption(size)` = 選單每一項與觸發鈕上的字,預設「N 筆/頁」。
  - 兩個都是**函式**:句子裡有數字、各語言語序不同(同 `../Coachmark/coachmark.spec.md` 的 `labels.step(current, total)`)。
  - 取值順序 `labels` → I18nProvider `pagination.range` / `pagination.pageSizeOption` → 預設(`lib/i18n/README.md`「Fallback chain」);字表給錯型別 = 不採用、用預設。
  - 閘 `scripts/tools/i18n-labels-override-invariant.mjs`(P / DT 列)。

---

## 窄容器階梯(RWD,2026-09-04)

**量的是容器不是視窗。** 視窗 1440px、分頁列被側欄擠在 300px 裡,照 300px 收;反過來視窗窄、容器放得下就不收。

- 放得下 → 完整形態;放不下 → 照下表從階 1 開始一次砍一樣,砍到放得下為止;容器變寬就照順序放回來。
- **跟別的東西排在一起、或寬跟著內容走時一樣收**(跟標題同一排、靠右、置中、直排、外層依內容寬;完整與只有頁碼都一樣):收起來之後照樣跟外層要完整形態那麼寬【AI 推導】。不這樣,收了就少要一點寬,外層拉寬時它不會跟著變寬,就放不回來;收得起來的標籤列已經是同一個做法(`lib/hug-room.ts` 檔頭)。所以外層依內容寬時,收起來的外層會比頁碼寬。只有頁碼時,多出來的空白照它原本站的位置放:靠右的照樣靠右、置中的照樣置中。
- **同一排誰先讓**照 `../../patterns/action-bar/action-bar.spec.md`「自己會收的一排」那一列:兩邊一起縮時,分頁列收到最窄就停,剩下的由標題讓。旁邊的東西之後才變(多一顆鈕、標題換長短、間距變大)也一樣【AI 推導】。
- **每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄 —— 2026-09-04 user 原話(逐字)「pagination rwd確實要保持固定的瀏覽模式」。因此不照 Carbon(窄時藏掉頁碼、只留筆數範圍與 ◀▶,[_pagination.scss#L60-L72](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L60-L72))、也不照 Ant `simple`(數字換成 `n / N`,rc-pagination [#L423-L424](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L423-L424))。

| 階 | 砍掉什麼 | 性質 |
|---|---|---|
| 0 | — | 完整形態 |
| 1 | 「N 筆/頁」選單 | **設定**,不是導覽 |
| 2 | 格位 7 → 5(`sibling` 1 → 0) | **同一模式,視窗變小** |
| 3 | 「第 x–y 筆，共 N 筆」 | opt-in **資訊** |
| 4 | **頭尾頁碼**(`boundary` 1 → 0;剩 上一頁 · … · 現在頁 · … · 下一頁) | **同一模式,再省一次**(2026-09-10 user 拍板「我覺得可以砍頭砍尾」)|
| 再窄 | — | 沒有下一階,也**不捲** —— 見下方「為什麼不捲」 |

- **資訊文字永遠不超過一行**(user 原話(逐字)「反正我希望rwd可以讓 資訊文字幾乎完全不會超過一行」〔UD-H21〕;「幾乎完全不會」寫成「永遠」是 AI 收成硬規則):在它需要換行之前就先砍別的,最後是整段拿掉,不會有半行。
- **為什麼不捲**(也不折行;2026-09-10 改,原本最後一階整條可捲):
  - 用不到:砍完頭尾剩 5 顆(兩顆箭頭 + 3 格)× 28px + 4 × 間距 4px = **156px**,DS 最窄的容器是側欄面板下限 240px(`../AppShell/app-shell.tsx` `PANEL_WIDTH_MIN_DEFAULT`),扣內距約 208px。
  - 有害:`overflow-x-auto` 會讓另一軸也裁切,焦點框、陰影、浮層被切上下。
  - 沒有人這樣做:掃過 16 家,沒有一家讓數字頁碼列橫向捲,主流解是收合頁碼;Carbon 還明文寫 `overflow: initial`([#L39](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L39))。
  - `<ScrollArea orientation="horizontal">` 也不用:它的左右箭頭跟上下頁箭頭長得一樣,分不清是捲動還是翻頁。
- **門檻不寫死**:各階需要多寬是當場量的(各段實際寬 + 間距),所以總筆數變六位數、頁數變四位數、換成較長的語言都照樣對。
- **記下的寬什麼時候重量**:各階量到的寬只記最大值、不會變小。翻頁一律不重量 —— 每一頁的寬本來就差一點,重量會讓分頁列在兩階之間跳、下一頁鈕在指標底下移走。內容換了才清掉重量:`total`、`pageSize`、換字、開關資訊文字或每頁筆數選單。外層換了密度也清掉重量:先前的寬是照舊密度量的,留著的話換回標準密度會少一階;外層只是把密度寫回同一個值,不清、不換階。只有間距換了(斷點、產品的 class)也清掉重量(BL-1316)。整塊藏著(例:切到別的分頁)時不量、不換階,切回來就是原本那一階。所以頁碼變短(例:篩選後頁數從四位數變兩位數)會放回放得下的那一階。
- **焦點停在被收掉的那一顆上**(每頁筆數選單、頭尾或鄰近頁碼;縮窄容器、換成寬鬆密度都會收):焦點交給原順序裡還在的下一顆,沒有才上一顆,不掉到 `body`(BL-1331;規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」)。還在的那幾顆焦點留在原處;放回來時不搬焦點。
- **產品從外面換頁(或筆數變少),握著焦點的頁碼不見了**:焦點交給目前頁那一顆,不掉到 `body`(BL-1352)。整排頁碼都換過,旁邊那一顆不是使用者原本要去的,所以不走上一條的「下一顆 → 上一顆」【AI 推導】;先例:MUI 的分頁在焦點掉到 `body` 時還給 `[aria-current="page"]`([Pagination.js#L143-L150](https://github.com/mui/material-ui/blob/e9e46749dc031d9938411bb12adbfc1054f20672/packages/mui-material/src/Pagination/Pagination.js#L143-L150))。使用者自己點頁碼、上一頁、下一頁:焦點留在按的那一顆。焦點不在分頁列裡就不搶。
- **為什麼用 `ResizeObserver`、不用 CSS container query**:第 2 階要改格位數,本來就得在程式裡做;兩套機制守同一條階梯會不同步。[Carbon 用 container query](https://github.com/carbon-design-system/carbon/blob/f577d3573ab87b97fb774a3482402ffed375aa1b/packages/styles/scss/components/pagination/_pagination.scss#L44-L45),量的對象一樣是容器;Ant 的 `responsive` 量的是視窗([Pagination.tsx#L99-L120](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/Pagination.tsx#L99-L120)),不照。
- **「隨容器寬自動減格位」是我們自己的組合**,沒有現成一家在做:[MUI `usePagination`](https://github.com/mui/material-ui/blob/e9e46749dc031d9938411bb12adbfc1054f20672/packages/mui-material/src/usePagination/usePagination.js#L7-L18)(`boundaryCount` / `siblingCount`)與 [Primer](https://github.com/primer/react/blob/31c717c3901f0940af23c40e0c54de9f54f9036c/packages/react/src/Pagination/Pagination.tsx#L128-L130)(`marginPageCount` / `surroundingPageCount`)有同樣兩個旋鈕,但交給開發者手填。
- **閘** `scripts/gates/browser/pagination-narrow-ladder-invariant.mjs`(`npm run test:pagination-invariants`),逐條判準住檔頭;P6 守「每頁筆數選單依內容寬」、P7 守「先 0 筆、資料到了才出現」、P8–P11 與 P13 守「記下的寬什麼時候重量」、P14 守「焦點停在被收掉的那一顆上」、P15 守「整塊藏著」、P16 守「從外面換頁」、P23 守「跟別的東西排在一起」。改階梯前的做法與掃描紀錄 → `governance/archive/2026-12-23-spec-moved/pagination.md`。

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

本元件無 loading 態——換頁中的資料 loading 由列表 / DataTable 層表達(skeleton / CircularProgress),頁碼列維持可互動。無資料(`total <= 0`)即不渲染,空狀態由 `Empty` 表達。

**單獨使用時,整條不見那一刻焦點在裡面 → 由產品放**【AI 推導,BL-1358】(0 筆,或產品載入時把它拿掉):元件不知道它服務的是哪一份清單、換上來的是什麼,所以不搬;產品把焦點放到那份清單,或空狀態的主要動作。規則 = `../../../ds-canonical/references/keyboard-model-canonical.md`「跟這一塊整段換成別的內容 → 由產品放」。`DataTable` 內建的分頁列由表格接(`../DataTable/data-table.spec.md`「分頁列(bar)規則」)。別家沒有接的先例:rc-pagination([Pagination.tsx](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx))與 Primer([Pagination.tsx](https://github.com/primer/react/blob/31c717c3901f0940af23c40e0c54de9f54f9036c/packages/react/src/Pagination/Pagination.tsx))沒有任何焦點處理;MUI([Pagination.js](https://github.com/mui/material-ui/blob/e9e46749dc031d9938411bb12adbfc1054f20672/packages/mui-material/src/Pagination/Pagination.js))只在分頁列還在時還給目前頁。

---

## 與 DataTable 的關係

分頁列本體(頁碼、showTotal、每頁筆數選單、資訊左操作右 layout)**SSOT 在本元件**;DataTable 只做:轉發 config(`pagination` prop → 本元件 props)、own TanStack state(controlled 消費)、表格→分頁列 tight 間距、純頁碼形態靠右、與虛擬滾動互斥——這些表格側規則 → `../DataTable/data-table.spec.md`「L5:分頁」段。

## 禁止事項

- ❌ **手刻當前頁選中樣式**——必消費選中 canonical(semantic.css SSOT);選中態不得用 primary-hover(那是瞬時 hover 專用階)
- ❌ **把按鈕換成 `<a href>`**——URL 同步由 consumer 在 `onPageChange` 接 router;連結型會破壞 controlled 契約與 Button 消費
- ❌ **與虛擬滾動並用、在 DataTable 下方自行手排**(見「近親分界」vs `<DataTable pagination>`、vs 虛擬滾動兩條)
- ❌ **把 ellipsis 做成可點按鈕**(快速跳頁需求走未來 `showQuickJumper` 類擴充,不是 ellipsis)
- ❌ **用 Pagination 做檢視切換 / 流程推進**(見何時不用)

## A11y 預設

**ARIA / Pattern**:WAI-ARIA 無專門 pagination pattern,公認做法(shadcn / MUI / Atlassian 一致)= landmark + current 標記(shadcn [pagination.tsx#L13-L14](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L13-L14)、[#L53](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx#L53);MUI [Pagination.js#L157-L158](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/Pagination/Pagination.js#L157-L158)、[usePagination.js#L127](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/usePagination/usePagination.js#L127);Atlassian [@atlaskit/pagination@17.3.4 pagination.js](https://unpkg.com/@atlaskit/pagination@17.3.4/dist/esm/pagination.js) L106、L121-L122):

- root `<nav aria-label="分頁">`(landmark;預設中文 —— user 2026-10-21 17:24「預設語言是中文」〔UD-U1021-20〕;經 I18nProvider `pagination.label` 或 consumer 傳 `aria-label` 覆寫,同 `lib/i18n/README.md`「Fallback chain」)
- 當前頁按鈕 `aria-current="page"`(**不用** `aria-pressed`——pressed 是可取消的 toggle 語意,當前頁不可「取消」)
- ellipsis `aria-hidden`(純視覺指示)
- 上下頁 iconOnly 按鈕帶 `aria-label`(預設「上一頁」/「下一頁」,`prevAriaLabel` / `nextAriaLabel` props 或 I18nProvider `pagination.previous` / `pagination.next` 可覆寫)
- 每頁筆數選單的讀屏名稱預設「每頁筆數」(I18nProvider `pagination.pageSize` 可覆寫);選項的字由 `labels.pageSizeOption` 給(見「完整形態」的換字條)

**鍵盤**:每一顆按鈕各自一站(Tab 逐顆走),Enter / 空白鍵觸發,全部是原生按鈕的行為,本元件不加自己的按鍵處理。

- **不做「整條一站 + 方向鍵」**:頁碼是導覽地標裡的一群獨立按鈕,不是一個複合控件。shadcn([pagination.tsx](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/registry/new-york-v4/ui/pagination.tsx))、MUI([Pagination.js](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/Pagination/Pagination.js) / [PaginationItem.js](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/PaginationItem/PaginationItem.js) / [usePagination.js](https://github.com/mui/material-ui/blob/34d78acfd16dfe3426c0b2c7d9f94b7fb930f5f8/packages/mui-material/src/usePagination/usePagination.js))、Ant([rc-pagination #L260-L276](https://github.com/react-component/pagination/blob/f71d381edfabb6047ff5f1f3d8a82651f1377fcd/src/Pagination.tsx#L260-L276),各格自己處理 Enter / 空白鍵)都沒有。

**驗證**:純鍵盤可完成翻頁與跳頁。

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
