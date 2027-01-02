---
component: DataTable
family: composite
variants: {}
sizes: {}
traits:
  - isStructural
foundational_ssot: true  # 2026-05-18 codify:行數預算列在 foundational SSOT 那一檔,數值以 `check_file_size_budget.sh` 的 case 表為準。DataTable 涵蓋 L1-L4 完整 grid taxonomy(structure / selection / sort+filter / inline-edit + drag + nested),為 DS 最複雜 composite + 跨家族 anchor(行對齊 item-anatomy / 浮層對齊 overlay-surface / state 對齊 field-controls)。
benchmark:
  - Ant Design Table: github.com/ant-design/ant-design/tree/master/components/table
  - MUI X DataGrid: github.com/mui/mui-x/tree/master/packages/x-data-grid
  - Polaris IndexTable: github.com/Shopify/polaris/tree/main/polaris-react/src/components/IndexTable
  - Carbon DataTable: github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/DataTable
---

# DataTable 設計原則

## 定位

DataTable 是基於 TanStack Table 的資料表格元件，提供排序、篩選、選取、欄位操作、虛擬捲動等完整能力。TanStack Table 負責邏輯，DataTable 負責視覺與互動。

底層使用 `<div>` + ARIA role，不用語義 `<table>`——虛擬捲動需要絕對定位 row，且凍結欄是同一個捲動盒裡黏住的面板，`<table>` 的佈局模型兩者都不支援。

**預設不是試算表**——預設模式不做公式計算、不做跨 cell 選取(定位是「資料展示 + row 操作」,不是試算表)。但提供 **opt-in `spreadsheetMode` prop**:啟用後支援方向鍵跨 cell 導覽 + cell editing(見「A11y 預設」Keyboard 行為段),給確實需要試算表式編輯的 productivity 場景。預設關閉以保持單純。(2026-06-01 user 拍板(轉述):原規格句(不是試算表)與已 ship 的 opt-in 矛盾,改「預設不是 + 可 opt-in」對齊 code、保留功能)

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

**檔案結構**:檔案拆分架構(12 file split matrix)與工程決策史屬 code home — 詳 `data-table.tsx` 檔頭 docblock(2026-06-11 遷移,Level 4;spec 只管設計語言)。**本檔文字的修訂沿革**逐字住 `governance/archive/2026-12-23-spec-moved/data-table.md` 與 `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

## 標竿:AG Grid Community 37.0.0(單一標竿,2026-12-13;https://github.com/ag-grid/ag-grid/tree/release-37.0.0)

**為什麼只認一家**:表格的框架結構、捲動機制、排程與效能技術只對照 AG Grid 一家、照著做(看得見的 UI/UX 以 DS 規格為準,見下方「範圍」第 1 條);出了問題翻它的文件與原始碼就有東西可以對照,東拼西湊的話沒人知道該照誰修(https://github.com/ag-grid/ag-grid/tree/release-37.0.0)。依據是 user 2026-12-13 的原話(`governance/backlog/items.json` BL-011 `source[6]`):「…標竿訂好之後就是直接照著跑，這樣以後遇到問題才有辦理有參照可以解決，否則拼裝車的話沒人知道該怎麼修，我們現在效仿 ag grid 也是同樣原因吧？…」。查證(2026-12-13 讀一手來源;逐條表與出處 → `governance/planning/2026-12-13-bl011-ag-grid-benchmark-research.md` §2):本檔需求表列的 30 項裡,AG Grid 37.0.0 對 27 項有文件化的行為;原話後半「我們現在效仿 ag grid 也是同樣原因吧？」只部分成立 —— 反向選取、凍結欄解凍等是照別家做的,所以和標竿不同的地方一律登記在下方差異表。

**範圍**(2026-12-13 依 user 追問改寫;原話 `governance/backlog/items.json` BL-011 `source[7]`,節錄:「…如果我們定義的SSOT UI/UX合情合理就確保不要改壞但框架效能技術等可以對標標竿？此外，我們研究結果到底要對標什麼？然後唯一我現在乍想覺得可以改善的 UI/UX 就是表格的捲軸應該至少要不比 ag grid 的體驗退步才對？…」):
1. **分工**:**看得見的 UI/UX**(版面、互動時機、視覺)以本 DS 的規格為準 —— 合理的不改(meta-patterns M23「DS 內既有 canonical 優先於外部 benchmark」);**框架結構、捲動機制、排程與效能技術**照 AG Grid Community 37.0.0;DS 規格沒定義的行為才拿 AG Grid 當參照,參照後補進本檔。唯一指名要改善的 UI/UX 是捲軸:捲動體驗至少不比 AG Grid 37 差(BL-011 第 2 步:表頭、釘選、表身同一個捲動盒,捲軸在整表最右 / 最下、不分段)。AG Grid Community 是 MIT 授權,原始碼可讀(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/community-vs-enterprise/index.mdoc#L88)。
2. **Enterprise 的行為**(格區間選取、進階篩選、巢狀列、巢狀列拖曳、欄選單、欄位顯示面板、值清單篩選)只照文件描述做,不讀、不抄它的程式碼;這 7 項出了問題只能對照文件與官方範例的行為(文件頁首標 `enterprise: true`,例:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/cell-selection/index.mdoc#L3)。
3. **視覺**一律吃設計系統 token;AG Grid 的主題參數(顏色、間距、圓角、動畫時間)不搬。
4. **TanStack Table 9.3.7 是邏輯層,不是標竿**:它算排序、篩選、選取這些狀態;畫面怎麼產生、怎麼排程照 AG Grid(https://github.com/ag-grid/ag-grid/tree/release-37.0.0),看得見的互動時機照本 DS 規格(第 1 條)。**套件版本**(2026-12-13 BL-011 第 1 步;2026-12-16、2026-12-24 依 npm registry 讀回再升):`@tanstack/react-table` ^9.3.7、`@tanstack/react-virtual` ^3.15.4(virtual-core 3.22.2)。**消費端跟著改的型別**(BL-543):產品自己 `package.json` 直接相依 `@tanstack/react-table` 的要在同一大版 ^9.3.1(兩個大版並存時 `ColumnDef` 等型別接不上;`qijenchen-ds-codemod upgrade` 會改這個範圍);自己的泛型把列型別傳給 `DataTableColumnDef` / `ColumnDef` / `ColumnMeta` 時要約束成 9 版的 `RowData`(`Record<string, any> | Array<any>`,`@tanstack/table-core@9.3.1` tag 的 commit:https://github.com/TanStack/table/blob/95c4768496c07b45b1e65d8e33c3291ac66eae9b/packages/table-core/src/types/type-utils.ts#L5 ;例 `type Meta<Row extends RowData> = NonNullable<DataTableColumnDef<Row>['meta']>`);對 `@tanstack/react-table` 做宣告合併的 `ColumnMeta` 型別參數照 9 版原宣告逐字寫 `<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData>`(https://github.com/TanStack/table/blob/95c4768496c07b45b1e65d8e33c3291ac66eae9b/packages/table-core/src/types/ColumnDef.ts#L22-L26 ;DS 自己的寫法在 `column-types.ts`)。dnd-kit 留在舊線 `@dnd-kit/core` 6.3.1 / `sortable` 10.0.0 / `utilities` 3.2.2 —— 這三版就是舊線的最新版;新線 `@dnd-kit/react`(0.5.4)不是升版,是 API 完全不同、還沒到 1.0 的另一個套件(預設分支的套件表只列新架構,舊線住 `master` 分支:https://github.com/clauderic/dnd-kit/blob/main/README.md 「Packages」表、https://github.com/clauderic/dnd-kit/tree/master/packages);AG Grid 的列拖曳也不靠 dnd-kit,底層用哪個拖曳套件是實作細節,行為照它的文件。
5. **參數照搬的前提**:參數只有在它依賴的那一層(結構 / 排程 / 每格成本)對齊之後才能照搬,逐項表 → `data-table-scroll-performance.spec.md`「照搬 AG Grid 參數的前提」。
6. **版本**:對照的是實際讀過的 exact tag(現在是 `release-37.0.0`,2026-12-09 發佈,https://registry.npmjs.org/ag-grid-community 的 `time`)。升 AG Grid 大版時,先讀該版的升級文件再改本段。AG Grid 不進任何 `package.json`;要實測就在一次性頁面裝,不進 lockfile。

**現況**:捲動盒、黏頂表頭、代理捲軸照 37.0.0(2026-12-14 起,BL-011)—— 表頭與表身在同一個原生捲動盒裡;釘選是每一側一整塊黏住的面板(2026-12-18 起,BL-673),不照 37.0.0 的每列各自黏(本檔「三、三區域架構」,差異登記在下表「捲動機制」(5))。37.0.0 的結構是單一捲動盒,每列一個 row 元素,裡面分左 / 中 / 右三條 lane,左右釘選 lane 每列各自 `position: sticky`(出處見下表「捲動機制」)。看得見的 UI / UX 照 main(Tab 順序、捲軸長相、零錯位)。各條引的 v33.3.2 只是那一條的出處,不是標竿(六之二「對照基準的版本政策」)。

**與標竿的差異**(沒登記的差異 = bug;每列附出處。2026-12-13 起前五列經同網域實測(BL-483 evidence[2]),「自有設計」一列是查 37.0.0 文件目錄判的;2026-12-19 加的「欄虛擬化」「列虛擬化的最低列數」兩列是讀 37.0.0 原始碼與官方文件判的,沒有實測):

| 項目 | AG Grid 37.0.0 | 我們 | 狀態 |
|---|---|---|---|
| 凍結欄太寬自動解凍 | 中間至少留 50px;右側先、左右交替,左側從最外面那欄開始;解凍寫回 `pinned = null`,寬度回來不恢復(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/pinnedColumns/pinnedColumnService.ts#L18、`#L36-L79`、`#L190-L235`) | 可捲區 < 100px 只解凍左側、從最靠中間那欄開始、寬度回來同門檻恢復(本檔「Left / Right 區」,依據 BL-005 `source[1]` 原話「凍結欄 rwd 不就是之前從下游傳回來的待辦嗎？跟notion 一樣的設計啊？你是否遺漏了？」,Notion 規則 https://www.notion.com/help/views-filters-and-sorts#freeze-column) | **自有設計(依 DS 規格)**:看得見的互動,照 user 定過的 Notion 式,不跟(BL-483) |
| 欄總寬小於表格寬 | 欄寬不變,列照樣撐滿,最後一欄右邊留空(2026-12-13 同網域實測:沒開欄寬調整、外框 1368px,欄寬 100 / 280 … 不變;量法與原始數字記在 `governance/backlog/items.json` BL-483 `evidence[2]`) | 多出的寬度分給各欄、撐滿(開了欄寬調整的表不分配,那時右邊留空;釘選欄自己不分配,中間的欄照分;本檔「六之二」`distributeColumnWidths`,`column-widths.ts`;單測 `scripts/tests/test-distribute-column-widths.mjs`) | **自有設計(依 DS 規格)**(BL-483) |
| 列與焦點框的版面 | 列永遠撐滿全寬;格子沒有透明 1px 邊,焦點框疊在格上、不推內容(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-37/index.mdoc#L183-L185、#L191) | 相同:列撐滿全寬(欄總寬 870 < 內寬 1022 時列寬 1022)、焦點框疊在格上,聚焦前後文字座標不變;框的樣式吃 DS token(2px `--ring`,AG Grid 1px)= 視覺照 DS,不算差異 | **已對齊**(BL-483 實測) |
| 鍵盤選取 | Space 放開才觸發(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-37/index.mdoc#L117);Ctrl+Space 加選 / 移除(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-37/index.mdoc#L80-L81);焦點在勾選格上時 Space 與 Ctrl+Space 同義(BL-483 實測) | Space / Shift+Space 放開才切換(2026-12-13 BL-483 改,本檔「L2 Selection」八、a11y 預設);不另設 Ctrl+Space:勾選框上的 Space 本身就是加選 / 移除 | Space 時機**已對齊**;Ctrl+Space **自有設計(依 DS 規格)**(BL-483) |
| 多欄排序序號 | 放在排序圖示之後(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-37/index.mdoc#L195) | 相同:箭頭在前、順位數字在後(`data-table.tsx` `SortIcon` 之後接 `data-sort-priority`) | **已對齊**(BL-483 實測) |
| 捲動機制 | 單一捲動盒、每列一個 row 元素,表頭在盒裡黏頂;水平捲軸是表身下方一整條原生捲動元素 `ag-body-horizontal-scroll-viewport`(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/fakeHScrollComp.ts#L9-L22),overlay 捲軸時保留 16px(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/abstractFakeScrollComp.ts#L19);直捲軸從表頭下方開始(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/fakeVScrollComp.ts);停止捲動判定 150ms(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L34) | 相同(2026-12-14 起,BL-011):表頭與表身同一個原生捲動盒、表頭黏頂;水平捲軸是表身下方一整條原生代理、overlay 時 16px;直捲軸是代理、在整表最右、從表頭下方開始;停止捲動判定 150ms。不同的五處是下面 (1)–(5):都不改捲動盒,每一處都有同機兩面量測(數字 → `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md`;更早的在上方「檔案結構」指的修訂沿革) | 捲動盒**已對齊**,(1)–(5) 是**技術差異**;跟標竿還差哪幾項、根因與停止條件 → `data-table-scroll-performance.spec.md`「標竿與目標」 |
| 捲動機制 (1) 列位置 | 預設寫 `translateY`;`suppressRowTransform` 時寫 `top`(`main.esm.mjs` 第 39043–39052、41101 行) | 寫行內 `top` | **技術差異**:中央區最長連續空白較短 |
| 捲動機制 (2) 停點的焦點框 | 沒查它怎麼畫 | 捲動盒裡那個 Tab 停點(「A11y 預設」Focus)的框由 JS 寫 `data-visible`,不用 CSS `:has()`(它每次捲動都重算整表樣式) | **技術差異** |
| 捲動機制 (3) 緩衝 | 上下各 10 列(`rowBuffer` 預設 10,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/gridOptions.ts#L1047-L1049),一開始就掛 | 捲動中的上限同樣是上下各 10 列;停住、還沒捲過的內容只掛預設 5 列,第一次捲動停下才補到 10(`data-table-scroll-performance.spec.md`「預掛緩衝」現況);捲得比重畫快時,捲動方向那一側只掛 2 列、反向不掛;平常捲動中,反向那一側只留已經掛著的、不新掛(`data-table.tsx` `SCROLL_OUTRUN_ROW_BUFFER`、`laneRangeExtractor`) | **技術差異**:捲得比重畫快時,掛出去的列落地前就被捲過去,多掛只讓每一次重畫更長(證據檔 4-17、4-21) |
| 捲動機制 (4) 排程 | 捲動事件只記位置,同一個畫面更新的 rAF 才提交;新列的次要工作另進 60ms 預算、依捲動方向排序的佇列;慢的格子可以宣告 `deferRender` 先放骨架;程式自己捲到某一列時,寫完位置當場重畫(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L651-L652) | 在捲動事件裡同步畫完(虛擬化器的 `onChange` 裡 `flushSync`,同 react-virtual 預設的 `useFlushSync: true`);沒有這個佇列,也不採用 `deferRender` | **技術差異**:`deferRender` 空白更長、還多出灰列;出處與加 / 不加的量測 → `data-table-scroll-performance.spec.md`「照搬 AG Grid 參數的前提」 |
| 捲動機制 (5) 釘選的黏法 | 每列的左右 lane 各自 `position: sticky`,讀屏的瀏覽順序是逐列(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/row/rowComp.ts#L94-L108、https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L345-L364) | 每一側一整塊黏住的面板(2026-12-18,BL-673;結構見本檔「三、三區域架構」),讀屏的瀏覽順序因此也是每一側一整塊(「A11y 預設」Focus) | **技術差異**:每列各自黏住時每列左右各一個合成圖層,合成器先捲、那一列還沒畫好就露出底(證據檔 4-3、4-4)。A / B 的取捨 user 2026-12-18 選了 B(BL-507),原話「選b」。**還看得見的**:很快地捲動時,新列還沒畫好的那一張畫面,釘選欄跟表身一起露出底(釘選欄上滾輪整趟 5 張、每次約 17ms) |
| 指標停在表頭上斜著滾 | 只直向捲,不帶橫捲(指標停在表身上時斜向才橫捲;2026-12-14 同機實測 `wheel(200,300)`:直捲 300、橫向不動) | 直橫一起捲(同一個動作:直捲 300、橫捲 200) | **刻意的差異**【AI 推導】:表頭在同一個原生捲動盒裡,滾輪由瀏覽器原生捲,停在表頭上跟停在表身上一樣,不另外攔 |
| 指標停在捲軸上滾另一個方向 | 捲軸在捲動盒外獨立一條,各自的方向捲得動,另一個方向表格不捲:水平捲軸上往下滾,捲的是外層頁面(2026-12-25 同機實測,真的滑鼠滾輪 10 格,1 與 1.5 倍各 5 趟:表格 0px、頁面 1,200px);直捲軸上左右滾,都不動(同日實測 4 格) | 各自的方向相同;另一個方向轉給表格,捲到底才輪到頁面(「捲軸」節「代理捲軸要有的原生行為」) | **自有設計**【AI 推導】:0.1.0-beta.167 的原生捲軸就這樣捲,照留;user 2026-12-25 說明沒有要求過這件 |
| 欄虛擬化 | 中間區只掛可視範圍左右各 200px 內的欄;設了自動列高(`autoHeight`)的欄不在此限、一律掛著 —— 列高要靠它們在 DOM 裡才量得到(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/columns/columnViewportService.ts#L142-L153;官方文件 https://www.ag-grid.com/javascript-data-grid/dom-virtualisation/ 與 https://www.ag-grid.com/javascript-data-grid/row-height/ 的 Auto Row Height 警語) | 不做欄虛擬化,每一欄都掛著:每一列的高度由這一列所有格的內容決定(本檔「三區等高」之後的「模型」那一段,BL-159:每一列的高 = 取大者(標準列高 x, 內容 + 上下內距)),也就是每一欄都相當於 AG 的自動列高欄 —— 照 AG 自己的規則這些欄也是一律掛著。要做得先有「這一欄不會撐高列」的宣告,那是新的公開 API | **技術差異**(與 AG 對自動列高欄的處理相同;很多欄的寬表橫向捲動與初次掛載沒有量,BL-011 的回寫有記)【AI 推導 2026-12-19】 |
| 列虛擬化的最低列數 | 沒有門檻:可視範圍前後各多掛 10 列,其餘不掛(https://www.ag-grid.com/javascript-data-grid/dom-virtualisation/) | 30 列以內整張掛(本檔「二、高度模式」的「虛擬捲動什麼時候啟用」):捲過、補滿之後前後各 10 列的緩衝下,可視 10 列以上的表 30 列就全部掛著,虛擬化省不到列,還多第一幀「0 列 → N 列」的跳動 | **技術差異**(可視不到 10 列的矮表最多多掛「10 − 可視列數」列)【AI 推導 2026-12-19】 |
| 自有設計 | 37.0.0 文件查無對應頁(查過 row-selection、row-selection-multi-row 與文件目錄裡名稱含 new / add / insert / create 的頁) | 反向選取(本檔 L2「一、State 模式」)、底部新增列(本檔「Inline create row」)、排序管理面板(`data-table-sort-manager.tsx`) | 自有,理由見各段 |

## 何時用

- **結構化資料列表**：專案列表、使用者管理、訂單清單、商品管理、報表檢視
- **需要排序 / 篩選 / 分頁的資料**：100+ 筆需要探索、搜尋、縮小範圍
- **需要多欄位對齊掃視的資料**：財務報表（數字右對齊縱向比較）、日期時間序列
- **需要 inline 編輯 cell** 的資料（editable table mode）
- **簡單展示也用 DataTable**（最少 config;有共同欄位要比較,只有幾列也用）——不維護第二個靜態 Table 元件

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 唯讀的 key-value 展示（profile 屬性列表）| `DescriptionList` | DataTable 是多 row 集合，DescriptionList 是單一實體的屬性 |
| 深層階層結構（部門 / 資料夾 tree）| `TreeView` | DataTable 支援淺層 nested-rows（L4 展開子列），但深層多階縮排 + 大量節點的 folder/dept tree 語意仍屬 TreeView |
| 卡片式瀏覽（圖文並列）| 自訂 grid / list | Table 是密集 row，不適合大圖 |
| 只有 2-3 筆、不需互動,也不用跨列比較同一欄 | 直接 `<dl>` 或自訂 layout | DataTable 的 overhead 對小資料集過度工程 |
| 試算表（公式 / cell-level 計算）| 超出範圍，用專門試算表 library | DataTable 的 `spreadsheetMode` 支援跨 cell 選取 / Shift 矩形範圍 / 方向鍵導覽 / cell 編輯,但不做公式或 cell-level 計算 |
| 一格橫跨好幾欄或好幾列(合併儲存格) | 自訂或 TanStack 原始 API | DataTable 不合併儲存格;幾欄共用一個標題用 `data-table-header.spec.md`「標頭分組」 |

## 層級架構(每一層建立在前一層之上,可獨立啟用)

| 層級 | 能力 | 狀態 |
|------|------|------|
| **L1 基礎結構** | 骨架、尺寸、border、色彩、高度模式、行高模式 | ✅ 完成(本文件 L1 段)|
| **L2 選取** | row selection、checkbox、單/多選、bulk action 整合 | ✅ 完成(本文件 L2 段)|
| **L3 欄位互動** | 排序(本文件「七、Column Type」的「各欄型照什麼排序」表與「九之二」表 Multi-sort header 列)、resize、reorder、pin、顯示隱藏 | ✅ 完成(sort + resize + reorder + pin + visibility 全 props 支援:`enableColumnResize` / `enableColumnReorder`(`meta.locked` 的欄與系統欄不可拖;指標拖過一欄的一半才換到它的另一邊,落點線畫在哪裡放開就換到哪裡 —— 逐條見 `../../../ds-canonical/references/drag-canonical.md`「欄的落點」)/ `columnVisibility` / `pinnedLeftColumns` / `pinnedRightColumns`,見 `data-table.tsx` `DataTableProps` 宣告)|
| **L4 資料操作 + Cell 能力** | 進階篩選(本文件 L4 Filter)、inline edit、nested rows、row drag(本文件 L4 段)| ✅ Filter / Inline edit / Nested rows / Row drag v3 完成(+ virtualization fix) |
| **L5 進階** | **分頁(本文件 L5 段)**、分組、搜尋、tree data v2 enhancements、export CSV/XLSX | ✅ 分頁完成(2026-07-06);其餘待 v2 |

## L1：基礎結構

### 一、Table Size

DataTable 有三種尺寸（`sm`、`md`、`lg`），透過 `size` prop 控制。**Size 不等於 density。** Size 是這張表格的結構決策（需要多緊湊），density 是全域的使用者偏好。同一頁可以有不同 size 的表格，density 全頁一致。

**列高 token**(DataTable 自己的值):宣告住 `data-table.css`(預設 / 寬鬆密度覆寫 / 鎖回標準密度三段同檔),Tailwind 寫法 `h-table-row-sm` / `h-table-row-md` / `h-table-row-lg`(轉接名同檔)。寬鬆密度三檔統一 +0.5rem(+8px)。產品可不可以讀:本規格只在「Inline create row」那一段點名(列高 3 顆 + 儲存格左右內距,讀來對齊、不可覆寫);其餘表格的值產品不讀(分類表 `../../tokens/token-registry.json`;user 2026-11-10 token 第 4 題甲)。

**儲存格滑過外框色 `--table-cell-hover-outline-color`**(DataTable 自己的值,沒有預設宣告;2026-11-15 前叫 `--cell-hover-outline-color`):可編輯儲存格的滑過外框由 Field 畫(`../Field/field-wrapper.tsx` `nakedCellEditableDisplayHover`,讀 `var(--table-cell-hover-outline-color, var(--border-hover))`;沒設 = 一般的滑過深框)。只有一種情況表格會設它:`experimentalSpreadsheetOverlay` 開著時,儲存格本身設成 `transparent`,把滑過框交給試算表模式的覆蓋層畫(`data-table.tsx`)。拿掉表格這顆值就沒有意義 → 表格的值,產品不讀不寫。

| Token | md density | lg density |
|-------|-----------|-----------|
| `--table-row-sm` | 2rem (32px) | 2.5rem (40px) |
| `--table-row-md` | 2.5rem (40px) | 3rem (48px) |
| `--table-row-lg` | 3rem (48px) | 3.5rem (56px) |

**最矮一檔怎麼來的**:`--table-row-sm` = 塞得下一個 sm 輸入框(`--field-height-sm`,標準 28 / 寬鬆 32,`../../tokens/uiSize/uiSize.css`)還留上下各 2 / 4 的間距(32 = 28 + 2 × 2;40 = 32 + 2 × 4)。出處:user 2026-12-01 逐字「…有寫吧？就是至少裡面塞下一個 sm input還會有上下間距？有寫吧？」(在這之前本規格只有數值、沒寫理由)。標準列高 `standardRowHeight` 的下限就是這一檔(第四節「模型」)。

水平 padding 固定 `--table-cell-px`,不隨 size 或 density 變化;值與「form / cell 同一條 12 的內容溝槽」的理由住 `../../tokens/uiSize/uiSize.spec.md`「Field Horizontal Padding」的「與 `--table-cell-px` 的關係」那段,本檔不重述。**內容線 = 表頭字**(2026-11-25):格裡第一個看得見的東西(字、Tag、頭像、勾選框)在格子左緣往內 `--table-cell-px`,與表頭字同一條線(表頭一律靠左,見「七、Column Type」「對齊只作用在儲存格內容」那句);靠右的欄(數字、金額)是右緣往內 `--table-cell-px`;靜止、滑過、編輯中都在這條線上、不跳。格裡的欄位控件(Field 無框款)怎麼讓出自己的框寬 → `../Field/field-controls.spec.md`「Field 框架地圖」的「軸一 `mode`(4)× 軸二 `variant`(2)」那句。閘 `scripts/gates/browser/reading-context-invariant.mjs` G7。垂直方向由行高模式決定(見第四節)。

**Cell / header 字級隨 size,對齊 Field family。** 三種 size 的 cell 與 header 預設字級**必與同 size 的 Field 一致**:`sm`/`md` → `text-body`(14px)、`lg` → `text-body-lg`(16px),SSOT = `fieldDisplayTextClass()`(`field-wrapper.tsx`)。`lg` 行高放大時字級同步放大,避免「字小、行高大」失衡。**機制**:typed cell 由各自 Field 控件吃 `size` 自動套用(cell-registry 各 cell view mode 必傳 `size`,**禁漏傳**否則 fallback md 卡 14px);header 與非-Field 內容(consumer 自訂 cell)由 cell wrapper / header `cn(fieldDisplayTextClass(size))` 套用;自訂 cell 裡沒寫 `size` 的欄位控件與評分也跟表格的 `size`(sm 表 = sm、lg 表 = lg,寫了照寫的;順序 → `../Field/field-controls.spec.md`「Field context cascade」表 size 列),從自訂 cell 打開的浮層不跟。`1lh`-based cell-py 公式(見第四節)隨字級自動吸收,row 高不變。

### 二、高度模式(有高度約束 vs 無高度約束,決定可用的功能組合)

**參數名 = `maxHeight`**(2026-11-15 起【AI 推導】;舊名 `height` 已移除、不留舊名 —— 0.x 相容政策,`ds-canonical/references/props-naming.md`「相容政策」)。表格**永遠跟著資料長高**,這個參數只決定**上限**:固定長度(`maxHeight={300}`,數字 = px,CSS 長度字串照收)管**表身**(資料列捲動區),表頭另計(實量 50 筆 → 整張表 342 = 表頭 40 + 表身 300 + 上下外框 2);`"100%"` 管**整張表**(父層格子),表身拿扣掉表頭後的剩餘;`"none"` = 沒有上限。**不傳**:沒開分頁 = `400`,開了分頁 = `"none"`(理由見「L5:分頁」;明寫的值一律尊重)。不叫 `height`:`'100%'` 不是撐滿、`'400px'` 不是高度,兩者都是上限;也不收 `"fill"`:`fill` 在全 DS 是「永遠撐滿」(Dialog `height="fill"`),同一個字會造成同名不同義。

- **有高度約束**(固定 `maxHeight={400}` 等具體 px/rem,或 `maxHeight="100%"` 由父 flex 提供約束——都走相同 cap 行為,無 dead surface):資料少→outer 內容高度;資料多→撐到上限後內部 scroll(虛擬捲動啟用,header 固定)。**填滿高度填的是 outer 真正拿到的格子**(2026-09-29,待辦總帳 OE3)。父層是直排 flex 時由 CSS 分:表格先縮,工具列沒寫 shrink-0 也不被壓扁,父層只有 max-height 也行;其他父層用量的:父層**內容盒**(扣 padding / border),一般區塊再減掉同一個流向裡的兄弟(工具列;橫排、格線排的兄弟不在同一條線上,不扣);有分頁列時塞進父層的是表格加分頁列那一整塊。產品把表格寫成 `absolute`、`fixed` 時,照樣讓開分頁列與工具列的高;自己給了高(`inset-0`)就填滿。父層的高是表格撐出來的(只有 max-height、只有 `min-h-0`)也照它最多能長到多高,列變多、外面放大都長得回來。父層會一直跟著長時(對話框、側板、頁面內容區:內容至少撐滿、多了就捲),格子是外面那個捲動盒看得到的高,扣掉裡面表格以外的東西 —— 資料先到、晚到都停在那裡自己捲,表頭黏著,只畫看得到的列;載入中的骨架照預設列數,不先撐滿。以外的東西再多,也至少留看得到的一半高給表格自己捲,外面再捲一點看得到底;外面沒有會捲的盒(整頁一起捲)就跟著資料長【AI 推導】。父層、往上每一層與每個兄弟大小變了都會重算。載入途中表格與捲動盒每一格都等於父層當時給的高,不一階一階長、不先超出再縮(使用者 2026-05-21 回報(轉述));之後外框變高、變矮(拖面板、拉視窗)同一格畫面就跟上。同一個父層放兩張填滿高度的表格不支援(各給自己的格子)。閘 `scripts/gates/browser/data-table-invariants.mjs` I37;填滿高度的表格根節點帶 `data-dt-fill-height`,「格子縮 1–3px 不得裁切」只保證帶這個標記的表(固定 px 高度比格子大時被裁,是格子給得不夠)。
- **無高度約束**(`maxHeight="none"`):內容決定高度,table 框只包住內容;適合少量資料、預覽、嵌入式表格。犧牲:無虛擬捲動(全部渲染)、header 隨頁面捲走、水平捲軸在 table 最底部——這些不是 bug,是模式的取捨
- **表格拿到的高度比內容矮**(父層高度不夠,或產品給了 `height` / `max-height`)【AI 推導 2026-12-24,回到 0.1.0-beta.167 的樣子】:內容裁在外框裡,不畫到外框外、不蓋住下面的東西。要在裡面捲就傳 `maxHeight`。閘 `scripts/gates/browser/data-table-invariants.mjs` I64。
- **虛擬捲動什麼時候啟用**(2026-10-21 補明文,r1b DT-09):三個條件同時成立 —— 有高度約束、沒開分頁(兩者互斥,見「L5:分頁」)、目前的列數**超過 30**(`data-table.tsx` `VIRTUAL_THRESHOLD`)。30 筆以內一律直接渲染:小資料虛擬化沒有效益,還會在第一幀出現「0 列 → N 列」的跳動。**執行中開、關虛擬捲動不重掛列**:正在編輯的字、焦點都留著(2026-12-26)。**要不要傳上限**:資料會超過 30 筆、或筆數會隨使用者資料成長,而且表格要待在有限的高度裡 → 傳固定 `maxHeight` 或 `maxHeight="100%"`;只有幾筆、表格就該跟著頁面一起捲 → `maxHeight="none"`。這個數字只住在這一句與 `VIRTUAL_THRESHOLD`;test-only「虛擬捲動時機」與範例說明引同一個數字(閘 `scripts/gates/static/data-table-tree-view-doc-invariant.mjs` P2)
- **編輯中不會被捲走**(2026-11-16,A25;缺陷登記 `./data-table-known-defects.spec.md` X):編輯中的那一列永遠留在虛擬範圍裡(`data-table.tsx` `editingRowIndexes` → rangeExtractor;找編輯列用格鍵的反函式精確比 `lib/editing-rows.ts` `editingRowIndexesOf`,不用前綴代理,判定表 `scripts/tests/test-data-table-editing-rows.mjs`),捲出視窗只是看不到,捲回來編輯框、焦點與草稿都還在。閘 `scripts/gates/browser/data-table-invariants.mjs` I39。
- **握著焦點的那一列也不會被捲走**(2026-12-26,BL-1234):焦點在列裡的控件、格,或在那一列開出來的選單、`Popover` 裡時,那一列留在虛擬範圍裡;拆掉它,焦點就掉到頁面最外層,鍵盤使用者要從頭 Tab。捲動不搬焦點、不改捲動位置;產品把焦點移走了,那一列就照常拆。格子裡再放一張表、焦點停在裡面那張時,留的是外層裝著它的那一列(BL-1529)。資料重抓、前面插了列,照列 id 認得同一列;那一列在畫面外被拿掉時,焦點照「刪除一列後焦點去哪」接到別列,畫面不捲(使用者正在看別處)。世界級同一條:AG Grid 36.3.0 `doNotUnVirtualiseRow`(有焦點或編輯中的列不拆,<https://unpkg.com/ag-grid-community@36.3.0/dist/package/main.esm.mjs>)、MUI X DataGrid 9.18.0 `focusedVirtualCell`(<https://unpkg.com/@mui/x-data-grid@9.18.0/hooks/core/useGridVirtualizer.mjs>)、React Aria `usePersistedKeys`(<https://unpkg.com/react-aria-components@1.13.0/src/Collection.tsx>)。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-scroll-away;格子裡再放表由 `scripts/gates/browser/data-table-click-outside-invariant.mjs` H-again-nested 守。
- **虛擬捲動的列高估計 = 表身實際生效的列高 token**【AI 推導 2026-11-14,工程不變式】:沒有傳 `estimateRowHeight` 時,還沒畫出來的列一律用表身讀到的 `--table-row-{size}` 估,不用寫死的數字。表格所在那一區的密度在掛載之後才改變 —— 祖先只寫 `data-ui-size`、或才加上 `data-density`(解析順序見 `../../tokens/density/density.spec.md`「同一個元素帶兩種屬性」)、或整頁密度切換 —— 估計值跟著更新;估計值與實際列高差一點,每一列進場都要重算全部列的位置並補償捲動位置。
- **捲到中段才換密度,視窗頂端仍是同一列、露出的比例不變**【AI 推導 2026-11-17】:估計值一變就清量測快取、已掛上的列量回真實高度(`data-table.tsx` `measureKeepingMountedRows`,閘 I53),捲動位置換算回原本在視窗頂端的那一列,再在表身補發一次 scroll 事件。順序不能換:頂端那一列在偵測到密度改變的那一刻就記(那時量測與捲動位置都還沒被動過),換算完立刻補發;晚一步,虛擬化器手上還是舊的捲動位置,列高補償會算錯、把換算蓋掉。虛擬捲動的表身關掉瀏覽器的捲動錨定(`overflow-anchor: none`):捲動位置只由表格換算,兩邊都調會多推一次(表頭隨密度長高多少就偏多少)。固定列高、跟內容長、有釘選欄的表都成立;密度直接改在 DOM 上(`../../tokens/density/density.spec.md`「動態切換」)或跟表格同一次由 React 重畫改,也都成立。不在保證內:同一個任務裡先程式捲動、再用 React 改密度(回到程式捲動之前那一列);「捲動總高 = 列數 × 新列高」只對固定列高成立(跟內容長的表每一列高度不同)。閘 `scripts/gates/browser/data-table-row-estimate-density-invariant.mjs`(頂端列號相同、列內位置差 ≤ 2px、相鄰列不重疊)。

### 三、三區域架構（2026-12-14 BL-011 起照 AG Grid 37.0.0:一個捲動盒、表頭在盒裡黏頂;2026-12-18 BL-673 起釘選是左 / 右各一整塊黏住的面板,不是 37.0.0 的每列各自黏;之前的三個 row container 照 v33.3.2,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L56-L58）

**表頭與表身在同一個原生捲動盒裡**(`[data-datatable-hscroll]`,`overflow: auto`,原生捲軸藏起來 = AG `.ag-grid-viewport`,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_general.css#L93-L117;2026-12-14 起,BL-011):直 / 橫兩軸都由瀏覽器捲這一個盒子,表頭、左右釘選面板、中間同一幀位移,**沒有任何 JS 同步捲動,釘選欄與中間、表頭與表身都不可能錯位**。捲軸是兩條原生代理捲動元素(直捲軸在整表最右、從表頭下方開始;橫捲軸在表身下方一整條、跨過左右釘選區不分段),代理只是手把:它的 scroll 事件寫回捲動盒,捲動盒的 scroll 事件寫回代理(`data-table.tsx` `applyScrollX` / `onCenterBodyScroll` / `onVProxyScroll`,同 AG `gridBodyScrollFeature.ts` 的雙向寫入,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L320-L338)。完整 class / overflow 規則見 `data-table.tsx`。Table 分三層:
- **Header**(在捲動盒裡 `position: sticky; top: 0`、z 2;AG 同樣把表頭掛進同一盒:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/gridHeaderComp.ts#L27-L28):含 left / center / right 三區,左右兩區 `position: sticky` 黏左 / 黏右(右區讓過直捲軸寬),中間區跟著捲動盒原生橫捲 —— 表頭沒有自己的捲動位移,不可能與表身錯開。直捲軸從表頭下緣開始;它上面那一格(高 = 表頭高、寬 = 直捲軸寬)底色同表頭。**看得見的結果**:指標停在表頭上的直向滾輪捲的是表身(表身已捲到頭才傳給頁面),斜向滾輪也會帶著橫捲(AG 37 指標在表頭上時斜向不帶橫捲)。
  **底色與下分隔線分屬兩個宿主**(2026-09-04 定案,兩者的約束不同):
  - **底色**畫在三個 header panel 上(`HEADER_PANEL = 'bg-muted'`),row 不畫 —— `--muted` 半透明,**只准疊一層**,疊兩層會出現深淺差。表頭黏頂、列從它底下捲過去,所以表頭列群組另墊一層不透明底(`.dtHeaderBand` = 實底 `--dt-underlay` + 一層 `--surface`,`data-table.css`),左右表頭區與直捲軸上那一格(`[data-datatable-vscroll-start]`)會蓋住中間區,自己再墊同樣的底 + 一層 `--muted`:疊出來仍是「實底 + surface + 一層 muted」,與中間區同色。實底 = 表格底下最近一層不透明底:預設 `--canvas`,遮蓋型浮層(`bg-surface-raised`:Dialog / Sheet / Popover)裡是 `--surface-raised`(由那一層宣告、往下繼承)。表格與不透明底之間隔著一層 `bg-surface`(卡片、ScrollArea 外框;dark 的 `--surface` 是半透明白)時,實底上補疊那一層(`--dt-underlay-tint`,同樣由那一層宣告、往下繼承,最近的一層勝,不透明底歸零;表格根節點自己的 `bg-surface` 不算)。放在別的底色裡(灰底 `bg-muted`、卡片包卡片、產品自訂底色),表身、表頭與釘選欄同樣要是「容器的顏色上疊一層 surface」:上面那幾條推不出來時由 `lib/use-table-underlay.ts` 算好、覆蓋在根節點。容器底色後來才變(換主題、換 class 或 style、狀態屬性)也跟著變,有漸變的一路跟到走完;墊的一律是不透明純色,捲動照樣交給合成器。容器的底是漸層或圖片時沒有單一顏色,由產品在容器上宣告 `--dt-underlay: <不透明色>`,沒宣告就照上面幾條。**已知限制**:容器的底色只靠選擇器(`:hover`、`:has()`)或媒體查詢改變、又沒有漸變時不會重看(AG 的 sticky lane 同樣是實底,`_general.css#L345-L364`)。容器用關鍵影格動畫(`@keyframes`)變底色時,表格停在動畫一開始的顏色,走完也不重看;改用漸變,或在同一組關鍵影格裡把 `--dt-underlay` 一起改成同樣的顏色(只在容器宣告一個固定色沒有用);深色主題、容器底色在漸變的那段時間,每一格都重算整張表的樣式,大表會一格一格跳,走完就恢復。
  - **下分隔線**畫在**表頭列群組**(`.dtHeaderRowGroup::after`)上,一條橫貫整表。不用 `border-b`:panel 沒指定高度,會從 40 變 41、比每一列高 1px(body row 的線含在 `rowHeight` 的 border-box 內)。不畫在 header panel 上:左右 header panel 的 `::after` 已經是凍結邊界線(`.dtPanelBoundaryRight/Left::after`),兩條規則會合併成角落一個 1×1 的點,**兩條線同時消失**;畫在會橫捲的面板上,線還會跟著內容移走。機械閘 `I13` 因此必須**取像素**且必須**涵蓋捲動後的狀態**(見不變條件 (8))。
- **Body viewport**:捲動盒裡表頭之後是列容器(`[data-datatable-rows]`,`isolation: isolate`,捲動中的列不蓋過黏頂表頭),裡面依序是左 / 中 / 右**三個面板**(`[data-datatable-panel]`):左右面板**各自一整塊** `position: sticky`(左 0、右 = 直捲軸寬)、z 3、不透明底(`.dtStickyLane`,底色見上方「底色」;這兩塊跟列區一樣高、快捲時不斷有新的部分要畫,所以實底上面那幾層用鋪滿整個盒子的內陰影實心填、不用同色漸層 —— 顏色相同,每塊磚的光柵成本差十幾倍,數字見 `data-table.css` 與 BL-011 證據「4-14」,主閘 I28);右面板(表頭、表身兩塊)的右緣跟捲動盒的裁切之間不露出底下捲過去的內容:`right` 往外挪 1/32px,讓右緣落在半個裝置像素時跟裁切往同一個方向取整(瀏覽器的版面座標以 1/64 個裝置像素為單位,1/32px 到縮小 50% 都還有一格);不改可捲範圍。面板外側不另外畫底:那一層要整塊不透明,裡面的字才留得住彩色字邊。中面板 `flex: 1 0 auto`、z 0,寬多留直捲軸寬(右面板讓過直捲軸後,最後一欄捲到底仍完整露出)。釘選區不加 `contain`:每列各自一條 lane 時試過,最長連續空白反而較長(225ms 對不加的 175ms)。每個面板裡**直接是這一區的列元素**(`role="row"`;虛擬捲動時自己絕對定位 + 行內 `top`),外面不另包一層【AI 推導 2026-12-28:量到每列多包一層,200 列、左右都釘的表一打開就多 600 個元素;AG Grid 也是列自己定位】;列在文件裡的順序是每一側一整塊(左面板全部的列、中面板、右面板),同一列的三段帶同一個 `aria-rowindex`;量列高只掛中面板那一份,同一列三區等高靠量到的高度寫回(下方「三區等高」)。未掛載區的骨架帶(本 DS 的既有行為,AG 沒有)每個面板各畫自己那一區。跟 AG 不同的兩處(釘選的黏法、`top` 對 `translateY`)與出處 → 「與標竿的差異」捲動機制 (1)(5)。
- **兩條捲軸都是捲動盒外的原生代理**:**水平捲軸**是捲動盒下方一整條(`[data-datatable-hscroll-proxy]`,寬 = 表身寬 − 直捲軸寬,`aria-hidden`):傳統捲軸時排在表身下方佔版面(高 = 量到的捲軸厚度),overlay 捲軸(厚度 0)時疊在表身底部 16px。**直捲軸**(`[data-datatable-vscroll-proxy]`)疊在整表最右、從表頭下緣開始。overlay 時兩條代理**只在正在捲動(停止後 150 + 400ms,AG `SCROLL_END_TIMEOUT` / `SCROLLING_CSS_HIDE_DELAY`)、正被拖曳、或指標停在已經出現的捲軸上時接指標**,其餘時間指標穿透到底下的列(表身底部、最右一欄照常點得到)。滾輪 / 觸控:停在表身、表頭、釘選欄上由瀏覽器原生捲這一個盒子,元件不監聽;停在盒子外面的零件上由元件轉給它,捲到底就輪到頁面(見「捲軸」的「代理捲軸要有的原生行為」表)。鍵盤:Tab 停點不是捲動盒本身,是盒裡表頭與列之後的一個停點(`[data-datatable-scroll-stop]`,見「A11y 預設」Focus);它有焦點時 ↑ / ↓ / ← / → / PageUp / PageDown / Home / End / 空白鍵由元件代為捲動盒(步距同瀏覽器原生的量級),焦點框畫在表身可視範圍(`.dtScrollStopRing`)。
- **兩條代理捲軸與捲動盒互相跟上,但不把使用者剛捲的寫回去**(2026-12-22):scroll 事件晚一拍才到,到的時候另一邊可能已經又往前了,所以不拿「兩邊現在的值不同」當作使用者動了這一邊。每次替那一邊寫位置都記住寫完讀回的值,事件到時停在那個值 = 自己寫的,不傳回去;不在那個值才帶動另一邊。直向、橫向、兩個方向同一條規則。**例外**【AI 判斷 2026-12-28】:按著直捲軸時捲動盒不帶動它,放開才對一次(「捲軸」節「拖直捲軸,表裡有換行的列」那一列)。
- **上面的列多了、少了,看得到的列停在原處**【AI 推導 2026-12-27】:列多了或少了幾筆時(增刪、篩選、展開收合),看得到的列裡、還在的第一列照列 id 找回來,停在畫面上原來的高度,捲動位置跟著移;虛擬捲動、釘選、換行都一樣,列數剛好跨過虛擬捲動門檻(30 列)、換成或換回虛擬捲動的那一次也一樣,轉場(`startTransition`)換資料、還沒換上之前重畫被打斷、列長高、使用者繼續捲,也一樣(不虛擬的表本來就是瀏覽器這樣留)。整張表藏著時(分頁籤切走、React 19 `Activity`)多了、少了、上面的字變長,或切走跟換資料是同一次更新,再打開也一樣;打開或換資料的同一刻產品自己捲到別處(例:捲回最上面、停在剛新增的那一列)就照產品的;藏著時欄寬變過、打開當下又往上捲進還沒畫過的列除外(`./data-table-known-defects.spec.md`「還在的缺陷」)。同一刻是平滑捲(`behavior: 'smooth'`)也一樣捲得到:留在原處時不寫 `scrollTop`(一寫,瀏覽器就取消平滑捲),改借瀏覽器的捲動錨定挪捲動盒(`lib/keep-place.ts` `scrollWithContent`);瀏覽器沒有捲動錨定時照舊寫,平滑捲會停在原處,請在換完資料之後(effect 裡)才捲。剛停下、表格正要補列的那一刻產品直接捲走,也照產品的(0.1.0-beta.169 會捲回原處),只有往上捲進還沒畫過的列會多走一段。換資料跟捲動擠在同一張畫面裡時,剛量到的列高記在那一列自己身上,上下列不疊、不留空。往上平滑捲的路上補位置用同一個 `scrollWithContent`【AI 推導 2026-12-31】。跟換資料同一刻的平滑捲有兩種到不了,換完再捲就到:捲到最底會停在換資料之前的底;新增一列、同一刻捲到某一列(`scrollIntoView`)會差一列。不換資料、換完再捲也會遇到的(往下的長距離、往上到某一列、剛停下那一刻、各家瀏覽器),只列在 `./data-table-known-defects.spec.md`「還在的缺陷」。看得到的列全沒了就不移;捲在最上面時也不移,新的一列看得到。換位(含把上面的列搬到最後)、排序、整份換掉時不追著原本那一列跑。四家預設都不補:AG Grid 36.3.0(<https://unpkg.com/ag-grid-community@36.3.0/dist/package/main.esm.mjs> `redrawAfterModelUpdate`)、MUI X 9.18.0(<https://unpkg.com/@mui/x-data-grid@9.18.0/components/containers/GridRootStyles.mjs> `overflowAnchor: 'none'`)、react-virtuoso 4.18.28(要產品給 `firstItemIndex`)、TanStack Virtual 3.22.2(要自己開 `anchorTo`);這裡補是為了跟同一張表不虛擬時一樣。產品的 `getRowId` 要給穩定的 id,用第幾列當 id 就認不出是哪一列(`data-table.tsx` `useKeepPlace`)。
- **藏起來再打開,捲動位置停在原處**(2026-12-24):整張表藏著時(分頁籤或收合區塊切走、產品設 `display: none`)寬高都量到 0,那不是真的 0 —— 不量、不夾,列高沿用藏之前的;再出現時才重量,重量前後看得到的列停在原處(虛擬捲動、每一列由不同區撐高的表也一樣,2026-12-27)。剛捲完就藏起來也一樣:再出現時照當下的位置畫列,不停在灰色佔位(2026-12-25)。再出現的第一格就是對的樣子(藏著時換了內容、寬度、密度也一樣:會換行的列、釘選欄的列高在第一格就是停下後的高,之後看得到的列不再移動,2026-12-28),不先露出灰色佔位或縮窄的表頭(2026-12-26)。
- **代理捲軸用起來要跟長在捲動盒上的原生捲軸一樣**:見「捲軸」節的對照表。**中間 lane 自成堆疊層、直捲軸那一條自己墊實底**:三區同在一個捲動盒,沒有各自的裁切,橫捲時中間區是從左右釘選 lane 與直捲軸底下過去的 —— 中間區裡再高的層級(編輯格)都留在 lane 裡,直捲軸不靠瀏覽器的軌道顏色遮住底下(Safari 的軌道是透明的、Firefox 的是半透明)【AI 推導 2026-12-23:使用者回報「選中或是focus的cell若是被壓在釘選欄位下方，會變成直接露出來」「action欄右側…在水平捲動時會露出底層的內容」,beta.167 三區各自裁切、沒有這兩件】。
- **Left / Right 區**:寬度 = 該區欄寬總和,**算出來的不是量出來的**(見不變條件 (9)),不吃水平捲動;**凍結欄 RWD(自動解凍,2026-12-04 BL-005)**:可捲動區寬 = 表格框寬(根元素內容寬 = 左區 + 中間捲動區含垂直捲軸 + 右區)− 左凍結區寬 − 右區寬,< **100px**(`lib/pinned-fit.ts` `UNFREEZE_MIN_SCROLL_AREA_PX`)→ 從最靠捲動區(最右邊)的左凍結欄開始逐欄解凍,直到 ≥ 100 或產品設的左凍結欄全解(選取欄永遠留);寬度回來在同一門檻恢復(無遲滯);`pinnedLeftColumns` 本身不變,只影響這一刻的畫法。**換區時焦點留在同一顆**(BL-1337;自動解凍與恢復、產品改 `pinnedLeftColumns` / `pinnedRightColumns` 都算):換區 = 那一欄整格重新掛上,握著焦點的標題鈕、欄位選單、調欄寬把手、格子裡的控件,換完接回同一欄同一列的同一顆,不掉到 `body`(規則 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」第 4 條);欄位選單開著時換區,選單收起、焦點回打開它的那一顆。**正在編輯的格子在要換區的欄裡 → 先不換區,編輯結束(存下、取消、換到下一格)再換;用滑鼠點別的地方結束的,等那一下按完再換**(BL-1346;自動解凍、恢復、產品改凍結欄都算;`lib/use-held-while-editing.ts`):換區會重新掛上編輯器,打到一半的字會丟、之後存下的也會是錯的(同「編輯中不會被捲走」)。**只動左凍結欄**:右區(`pinnedRightColumns` 與「九、Row Actions」常駐的列操作)不自動解凍、寬度照算進佔用,左凍結全解後仍 < 100 就照常捲 —— 門檻與解凍順序取自 Notion 表格檢視實測,Notion 的凍結只有左側(「freeze one column, which will cause it to stay visible on the left side」,https://www.notion.com/help/views-filters-and-sorts#freeze-column),不外推到右區;user 2026-12-04「反正至少要留有合適的可捲動區否則解凍」「反正這個值你研究完成之後就照你建議」。欄寬用算出來的,框寬由 ResizeObserver 量。閘 I55;範例:DataTable 展示「空間不足時解除釘選」。
- **凍結邊界線**是 **1px 偽元素**(`width:1px background:var(--divider)`,不佔 box model、不被 Windows 懸浮捲軸蓋),分兩段畫、**宿主不同**,相接即為整欄高度:表頭段在 header panel 上(`.dtPanelBoundaryRight/Left::after`);列區段在**列區外層**上(`.dtLeftBoundary::before` / `.dtRightBoundary::after`,位置由 `--table-pinned-left-w` / `--table-pinned-right-w` 給,與面板寬同一個數字;下端停在水平捲軸上緣 `--table-hscroll-h`、不穿過捲軸,右線再讓過直捲軸寬 `--table-vscroll-w`)。列區段不畫在釘選面板上。
- **畫線機制統一鐵律(2026-08-20 user 拍板)**:全表 1px 線(欄間短線 / 凍結邊界 / 外框)一律「元素/border」機制,**禁用陰影畫線** — 非整數縮放與 Retina 下瀏覽器對陰影與背景色盒的柵格化取整不同,會讓同規格的線出現 1 vs 2 實體像素的粗細分家。
- **Center 區**:列容器裡 `flex: 1 0 auto` 的中面板(`[data-datatable-panel="center"]`),寬 = 中間欄寬總和 + 直捲軸寬(放得下時撐滿可視寬);它不是捲動容器,跟著捲動盒原生橫捲,被左右黏住的面板蓋住的部分由面板的不透明底遮掉

- **三區等高。** 全部單行的列三區都 = 標準列高 `--table-standard-row`(第四節),不另量;最矮高寫在列上、不靠格子撐,所以每一欄都釘住、中間一欄都沒有時,中間那一區的列也一樣高【AI 推導 2026-12-28】(閘 `data-table-click-outside-invariant.mjs` Q-all-pinned);表裡有可能長高的內容(換行欄、自訂格、傳了 `cellErrors`)時才量(`data-table.tsx` `rowsMayGrow`)。**量的那一條**【AI 推導 2026-12-02,BL-176】:同一列三區量到的高取最大值寫成行內 min-height —— 不變式:**行內 min-height 永遠等於此刻三區不帶行內 min-height 的自然高度的最大值;任何會改變列自然高度的輸入,都必須觸發全量重量**(`data-table.tsx` `syncSharedRowHeights(true)` 那條的依賴:資料、欄寬(拖拉的與分配後的)、`size`、密度、`standardRowHeight`、`cellErrors` 內容、`getRowHasExtraContent` 此刻宣告的列、欄顯示 / 隱藏、釘選;密度由表格唯一一支盯 `data-density` / `data-ui-size` 的觀察者送訊號,估計值重讀共用同一個訊號)。**字型載入**不經 render,另聽 `document.fonts` 的 `loadingdone`:每次有字型載完就全量重量一次,卸載時移除,不輪詢;掛載時已載完的字型不多量一次。**打開時只量一趟**【AI 推導 2026-12-28】(閘 `data-table-click-outside-invariant.mjs` H-open-once)。**格子內容自己改高**(格子裡展開明細、圖片晚載入、多行輸入框打字)也不經 render:列容器變高時先比各區的底齊不齊,不齊才重量;長高過的列另看格子內容的盒,變矮就重量讓列縮回(盒換成別的元素也接著看);同一個畫面影格最多一次,加列、刪列不多量(`lib/row-height-watch.ts`,2026-12-24);資料晚到、清空再回來、列數過虛擬捲動門檻也照看,因為看的那一支跟列容器同進退(2026-12-26)。虛擬捲動的表看掛著的列:列比寫回的 min-height 高才重量,捲動中只量新掛上的列;自己長高的列捲走再捲回來重新量,其他高列接著看、不重量(2026-12-27)。**正在編輯的那一列**進編輯、打字、離開(按 `Esc`、沒改)時資料沒換,只重量那一列,編輯時撐高的列縮回(2026-12-27)。**全部重量時捲動位置不動**【AI 判斷 2026-12-27】:量的那一刻先把列容器撐在原來的高,量完放掉 —— 不撐的話三區各自變矮,捲在最底的表換一份資料就被往上夾一段(實測 526 → 355)。閘 I15、`data-table-click-outside-invariant.mjs`(H、Q)。
- **Header/body region 寬度同步。** left 與沒有 `rowActions` 的 right 面板:寬度由 Σ 解析欄寬算出,header 與 body 面板寫同一個數字(不變條件 (9));只有 `hasRowActions` 的右面板例外 —— header 面板寬由內容決定(columns + actions),body 面板量測 header 同步(登記的殘留,見六之二之零)。機制見 `data-table.tsx`。

### 四、行高模式

**模型**(user 2026-12-01 定「以讓單行到多行都能符合原本規範的那個算式，就只是單純把 x 換掉而已」,BL-159):每一列的高 = 取大者(**標準列高 x**, 內容 + 由 x 推出的上下內距)。x = 一行內容的列有多高 —— 不寫 = `size` × 密度那一檔(`--table-row-{size}`);`standardRowHeight` 可以填數字(px,標準密度的值;寬鬆密度跟三檔一樣 +8:選項由 AI 擬,user 2026-12-01 回「表格兩小題要選的，照你建議」)。列的 1px 下分隔線含在 x 裡(下方「分隔線含在列高裡」)。只有這一套,不另設「固定、超出截斷」的列高;每欄預設一行、指定才換行;自訂格的高 = 內容高 + 同一組上下內距(不另訂控件專用的小間距)。
- **第一行在看得到的區域置中**(2026-12-12,BL-447【AI 建議、user 採納】):看得到的區域 = 列高扣掉這一列的下分隔線;一行內容的列,第一行在這一塊正中、上下內距相等 =(x − 一行字高 − 2 × 框寬 − 分隔線)÷ 2,第一行中線 = 列頂 +(x − 分隔線)÷ 2;表頭與資料列同一句,公式只有一條(下方「垂直內距公式」),單行到多行都照這一條算。依據:協調者問「表格內容要以看得到的區域(甲,建議)還是連線在內的整個框(乙,維持現狀)為準置中」,user 2026-12-12 逐字「照你建議，並確保所有待辦都有處理完，把該做或是現在可以做的待辦做一做準備發版」。
- **下限**:x 不小於當下密度最矮的一檔 `--table-row-sm`(標準 32 / 寬鬆 40),三種尺寸共用 —— user 2026-12-01 逐字「標準列高最矮不小於目前的最小的標準列高，應該是32？理由應該跟目前最小標準列高的定義原因一樣」;理由見「一、Table Size」的「最矮一檔怎麼來的」。【AI 推導】生效值(寬鬆密度先 +8)比下限小就夾到下限、開發時警告;虛擬捲動估計值一起跟著 x;要矮的表建議直接用 `size="sm"` 或 `"md"`(lg 的表調到 32 時,16px 的字上下只剩 2.5px)。
- **表頭高 = 尺寸 × 密度那一檔(`--table-row-{size}`),不跟 `standardRowHeight`;想讓整張表(含表頭)變矮用 `size="sm"`**(2026-12-10,0.1.0-beta.162【AI 建議、user 採納】):三區(左凍結 / 中 / 右)的表頭同高,拖曳欄位的影子是表頭格、跟表頭同一檔;資料列、拖曳列的影子、虛擬捲動估計值、產品自組的「+ 新增」列照舊跟 x。表頭的下分隔線不佔盒模型,表頭列底部留同一條線寬(`--table-row-divider-width`),表頭格在留下來的那一塊置中(表頭格自己不扣線寬,上下內距 = 該檔的(列高 − 第一行盒)÷ 2)。依據:user 2026-12-10 逐字「自動行高*自訂標準列高:影片素材庫那個範例,我看起來之後,我覺得 table header 的 padding似乎不用跟著 table body row走,否則變得好高,你看怎樣比較好」,協調者建議這一句後 user 逐字「確定你的建議合理且符合我們一致的設計語言且不違背世界級的設計就照你建議」。世界級:MUI X 表頭與列高是兩個參數(`columnHeaderHeight` / `rowHeight`,https://mui.com/x/api/data-grid/data-grid),AG Grid 同樣分開(`headerHeight` / `rowHeight`,https://www.ag-grid.com/javascript-data-grid/grid-options/)。閘 I50。
- **x 只作用在傳它的那張表,不改整套級距**【AI 推導,回 user 2026-12-01 的問題,原話在待辦正本 BL-159】:md 表傳 36 → 這張 36(寬鬆 44),其他沒傳的 sm / md / lg 表照舊 32 / 40 / 48;每張表一種尺寸,自訂某一檔 = 在那張表傳數字;要整個產品的 md 表都 36,產品包一個自己的表格元件、預設帶入 `standardRowHeight={36}` —— DS 不提供改全站級距(`../../tokens/token-system.spec.md`「產品要「設定」元件的值,走元件參數,不覆寫 token」)。
- **為什麼不另設固定、超出截斷的列高**(T1a 甲、T1b 甲,決策頁 https://claude.ai/artifact/HGGTHm7xfuqpERkY2Ytceo 第四版):user 2026-12-01 逐字「…若真的要提供固定行高難道不是可以真的被任意設定數值才合理嗎？然後其實調整高度的需求比較常發生在消費者想要調整標準列高（稱之為 x）的情境吧？…就只是單純把 x 換掉而已」與「表格兩小題要選的，照你建議」。世界級同一模型:AG Grid 的 `rowHeight` 在跟內容長時就是下限(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/row/rowAutoHeightService.ts#L40-L68),MUI X 的 `rowHeight` 是標準密度的值、乘密度係數(https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/hooks/features/dimensions/useGridDimensions.ts#L435-L442)。

**跟頁首的置中基準不同,看裡面裝什麼**(0.1.0-beta.168 BL-657【AI 推導,依實量】):列裡裝一行字加純圖示鈕(列尾操作一律純圖示)→ 看得到的區域置中;頁首裝控制項、帶字的鈕跟圖示鈕並排 → 含線的整框置中(`../../patterns/header-canonical/header-canonical.spec.md`「3. Vertical rhythm」)。實量(2026-12-22 展示「列操作」三列 × 兩種密度,墨水中線):格裡的字跟純圖示鈕在兩種基準下都差 0.5px,換成含線整框沒有比較齊;帶字的鈕跟純圖示鈕在看得到的區域差 1px、含線整框差 0,這就是頁首不用本條的原因。

**垂直對齊 `verticalAlign`**(每一張表)。兩步:先看欄,決定整張表;再看列,決定那一列 —— 只有這兩層,不在欄的層級各自決定。DS 永遠不量內容來決定對齊(開發時實量只用來提醒);三態決議只住 `lib/vertical-align.ts` 的 `resolveVerticalAlign`(下表括號裡「怎麼算可編輯、怎麼算換行」是【AI 推導】):

| 這張表的欄 | 不寫 = 自動 | `"top"` | `"middle"` = 產品宣告「列高不因內容而變」 |
|---|---|---|---|
| 有任一可編輯欄(看 `meta.editable`,依列判斷的函式也算、整欄當可編輯;`spreadsheetMode` 本身就算;不看 `inlineEdit` 那個視覺參數) | 靠上 | 靠上 | 退回靠上 + **開發時提醒**(寫錯:可編輯的表一律靠上) |
| 沒有可編輯欄、有任一換行欄(只看 `meta.wrap`;沒標的文字欄 / 可開啟文字欄單行截斷,不算;`meta.maxLines` 不算 —— 只有上限不保證列高不變) | 靠上(有換行欄就當列高會因內容而變) | 靠上 | 照做置中(BL-428);開發時實量,真的有列比別列高才提醒 |
| 兩種都沒有 | **整列置中** | 靠上(例:縮圖很高的表) | 整列置中 |

- **置中** = 內容格、選取勾選框 / 單選鈕、列尾操作、展開箭頭一起對到列中線(拖曳把手本來就在列中心,見「Row drag」);**靠上** = 第一行規則(下方「有比一行高的內容的列」)。自動退回靠上**不提醒**(設計好的退路)。**列高跟對齊無關**:同一張表三種寫法每一列一樣高(第一行盒 / 第一行槽照樣套,只把它們對到列中線),全部單行的表三者逐像素相同。
- **給消費者的一句判斷**:「不管資料怎麼變,每一列都一樣高嗎?是 → 可以寫 middle;不是 → DS 建議不寫或寫 top;仍要置中 → 寫 middle 並認領提醒。可編輯的表一律靠上(寫 middle 是甲類寫錯,不能認領)。」有換行欄時,「一樣高」= 換行欄最多撐出的高 ≤ 每一列都有的另一格的高;寫法例:範例「費用報銷（換行後仍置中）」(事由最多兩行、申請人格每一列三行)。列很高(大縮圖)建議靠上,不高(兩行的成員表、小縮圖)可以置中,DS 不訂高度門檻 —— user 2026-12-01 逐字「縮圖不開置中的原因取決於縮圖可能會非常高 若每個 row 非常高的時候其實把內容靠上會比較容易閱讀 視覺引導線也比較清楚明確 但若縮圖很小，其實也是可以跟內容垂直置中，如果不影響閱讀的話」。
- 【AI 歸納】**會長高的範圍決定對齊的單位**(0.1.0-beta.160 BL-168 (8)(9);0.1.0-beta.162 BL-428 起以「列高會不會因內容而變」為準):整欄都可能讓列高變(可編輯欄;換行欄在不寫的表)→ 整張表照第一行規則,只看欄定義與明寫的值(明寫 `"middle"` 的換行欄 = 產品宣告列高不變,照做置中);只有某些列在某些時候會長高 → 只有那一列照第一行規則(內容齊頂、多的往下長;勾選框、列尾操作、展開箭頭在第一行槽,拖曳把手照「Row drag」在列中心),其他列照整張表的對齊、完全不動 —— 那一列 = 此刻有 `cellErrors`,或產品用 `getRowHasExtraContent(row)` 宣告此刻有額外內容(產品自己在格子裡、只在某些條件或時間才出現的內容,例:「邀請已寄出,等待接受」;提示長怎樣由產品決定,DS 只提供紅字錯誤訊息);靠上的表兩者都沒作用。每一格、列尾操作、浮層編輯器的對齊只讀 `resolveRowVerticalAlign`(同檔)。
- **四個邊角**【AI 推導】:① 自訂格裡放會換行的文字卻沒標 `wrap: true` → 被當成可預期而置中;那一欄標 `wrap: true`,或整張表寫 `"top"`。② 明寫 `"middle"` 的表有換行欄、列高其實會變 → 照做置中,正式網站上那幾列同列其他格的字會往下漂(user 選甲時寫明的代價),只在開發時提醒。③ 可開啟的文字欄只給 `getRowHref`、有的列回不出網址(又沒給 `onRowOpen`)→ 那幾格照文字格畫,欄標了 `wrap: true` 才換行。④ 產品自己在某一列長出內容卻沒宣告 `getRowHasExtraContent` → 置中的表裡那一列照置中長高、同列其他格往下漂;那一列宣告,或整張表寫 `"top"`。
- **開發時提醒**(經 `../../lib/dev-warnings.ts` 的出口 `dsDevWarn` 印、每張表每則一次、逐一指名那幾列與欄,不改對齊):置中的表裡沒宣告、沒錯誤的列,**比此刻置中列裡最矮的一列高**(> 0.5px,只扣次像素;沒有「差一點可以」的容許值),而且撐高它的那一格第一行真的錯開(中線離第一行盒中線超過 1px)→ 撐高的是換行欄報 `datatable/middle-row-height-varies`,其他欄報 `datatable/undeclared-extra-content`。三個做法擇一:整張表寫 `"top"`、那一列宣告 `getRowHasExtraContent`、產品決定承擔就保留置中並認領。**不報**:每一列都有的(成員表 32 的角色下拉、每一列都手寫兩行)、只有部分列放單一控件而中線沒錯開的、DS 自己負責置中的兩行格(`DataTableCellContent` 的 `description`)、只有一列置中比不出來的 —— 誤報比沉默更貴。完整判準與量哪些表、哪些格 → `lib/vertical-align.ts` `undeclaredExtraContentRows` / `readMiddleRowCells`。
- **提醒分兩類**:甲類寫錯(misuse)—— 寫的值沒作用、被退回或被夾 → 不能認領,只能改掉那個寫法;本元件:可編輯的表寫 `"middle"`、`maxHeight` 不是有效長度、`standardRowHeight` 夾到下限、手寫的巢狀欄定義、浮層寬度低於下限。乙類選擇的代價(tradeoff)—— 寫法合法、有後果 → 可在消費端認領;本元件:上一條那兩則。代號 → 類別的登記表只住出口 `../../lib/dev-warnings.ts` 的 `DS_DEV_WARNINGS`;認領檔怎麼寫、測試怎麼判紅綠、哪些畫面測不到 → `../../lib/README.md`「dev-warnings.ts:開發提醒的出口與認領」。
- **依據**(user 原話逐字):不寫 = 能置中就置中、被擋才靠上,是協調者提的,user 2026-12-01 回(節錄)「我覺得表格的小調整方向大致沒問題，…」;可預期才置中「…若完全可以預期，此時才建議有能夠垂直置中內容的彈性…」;可編輯靠上「然後此情況其實都是靠上,但一行的時候看起來內容像是垂直置中」;換行靠上「內容最多的行數是否可以預期，像是 wrap content 的那種就無法預期,」「若會無法預期則建議用自動行高跟著現行ds規則隨著內容長」(以上 2026-12-01);明寫置中就照做(2026-12-11 選甲,同一句也確認「明寫置中 = 豁免、DS 照做並提醒、認領後測試不紅」,BL-429)「確認這個符合我們ds一致的設計語言與建議且跟符合我們整個列高相關原則定義且一氣呵成且合理且有邏輯且沒有衝突且各種情境都有一翻兩瞪眼的建議且確保SSOT且確保沒有漂移且依然讓消費者有足夠的空間決定是否要垂直置中內容，就照你建議，…」;錯誤逐列(2026-12-04)「總之錯誤訊息的對齊要回到逐列，然後你要確保不會改壞既有已經做好的東西，且不會有衝突，整個邏輯脈絡乾淨清晰最ssot 且不會有漂移」;產品逐列宣告(2026-12-04)「消費者端自訂的可能某些條件或時間才會在 cell 出現的，應該也要可以讓他們用同樣的邏輯和原則處理？？」,協調者問要不要一起做,user「1. 要」。
- **世界級兩派都有,但都照產品明寫的對齊**:預設置中 —— HTML 標準(https://html.spec.whatwg.org/multipage/rendering.html#tables-2)、Carbon(https://github.com/carbon-design-system/carbon/blob/087c138fbb1788d5dd54359f932eb542ee39accc/packages/styles/scss/components/data-table/_data-table.scss#L185-L189);預設靠上 —— Polaris(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DataTable/DataTable.tsx#L70-L73)、Bootstrap(https://getbootstrap.com/docs/5.3/content/tables/);有換行才靠上 —— Carbon `experimentalAutoAlign`(https://github.com/carbon-design-system/carbon/blob/087c138fbb1788d5dd54359f932eb542ee39accc/packages/react/src/components/DataTable/Table.tsx#L241-L244)。命名:`verticalAlign` 同 Polaris 與 CSS,值用 CSS 的 `top` / `middle`(DS Chart 圖例的 `verticalAlign` 同一組值),不寫 = 自動、不另加第三個值;`standardRowHeight` 為什麼不叫 `minRowHeight` → `../../../ds-canonical/references/props-naming.md`「尺寸參數」表。
- **想矮一點**:三種寫法 —— 格裡放小一號的控件、表格 `size="sm"`、或把 `standardRowHeight` 調小(第三種只改資料列,表頭不變;連表頭一起矮用 `size="sm"`)。**比一行高的內容(縮圖、兩行字)不用設列高**:列照上面的公式自然長(那一列 = 內容 + 同一組上下內距 + 分隔線);`standardRowHeight` 只在產品要每一列(連只有一行字的列)都更高時才傳。範例「自訂標準列高:影片素材庫」示範的就是這件事:傳 48(md 那一檔 40),每一列多 8px、縮圖上下的空白也跟著變多(列高 71 → 79 = 縮圖 54 + 上下各 12 + 分隔線 1);範例說明只講自訂列高、不說明縮圖照公式長高 —— user 2026-12-12 逐字「我選「2. 改這個範例來示範自訂列高，例如傳 56:每一列都變高，縮圖上下的空白也變多。」因為本來自然的東西應該就不用特別說明」。傳 48 而不是這句舉例的 56,是照 user 後來的兩句:2026-12-12「每列多4即可」、2026-12-13「這樣的話，那個縮圖的範例的列高想再客製化+4」(40 + 4 + 4)。例(有分隔線的列):md 不寫 x、格裡 32 的下拉 → 8 + 32 + 8 + 1 = 49;x = 32 → 4 + 32 + 4 + 1 = 41。
- **可編輯的表**不建議在自訂格放有框的輸入元件(每一格本身就是輸入框)—— user(在 workspace 對話的原話)逐字「可編輯表格應該是不建議在自定義 cell 內放入 input 那種又還有一個邊框的輸入元件 因為使用者已經預設每一個格子都是輸入框了」。
- **產品自組的同高列**(「+ 新增」列,L4「Inline create row」):`style={{ height: dataTableStandardRowHeight(size, standardRowHeight) }}`,跟表格傳同一組值(沒傳 x = `var(--table-row-{size})`)。表格把生效的 x 放在元件內變數 `--table-standard-row`:每張表的根元素都宣告(`data-table.css` `[data-table-size]`,沒傳 = `--table-row-{size}`),傳了由根元素行內樣式蓋 —— 放在另一張表格子裡的表格因此不繼承外層的 x;根元素外的拖曳影子外殼一律帶 `data-table-size`、傳了 x 時另外帶同一個值。它不是 token(`../../tokens/token-system.spec.md` 開頭分類段與「命名」:只在主人自己的元素上設值、只有主人自己讀),表格外讀不到,產品不讀它。
- **全部單行的列**：列高 = 標準列高 x;沒有擋因的表內容整列置中(上方「垂直對齊」)——文字、tag、badge、avatar 等不同高度的元件都落在列中線;沒標 `wrap: true` 的欄一律截斷不換行。
- **有比一行高的內容的列**(換行欄、兩行的自訂格、比一行高的控件、錯誤訊息)：row 高 = 取大者(x, 最高的 cell);**第一行規則:同一列每一格的第一行,中線都在標準列高看得到的區域中線「列頂 +(標準列高 − 分隔線)÷ 2」,多出來的高度一律往下長 —— 由格子保證、不由內容保證**(下方「第一行盒」;單行列高 = 標準列高,分隔線含在裡面,見下方「分隔線含在列高裡」)。第一行規則的錨線 = 第一行盒 `--table-first-line`;原則正本(含兩個例外、程式兩層寫法)= `../../patterns/element-anatomy/element-anatomy.spec.md`「第一行中線」,上方整列置中是它的例外 2。**換不換行逐欄決定**(BL-168 (2);user 原話「每個欄位的 wrap content 屬性是獨立的」):欄定義寫了 `meta.wrap: true` 的欄才換行撐高 row,其餘(含文字欄、沒有開啟目標的可開啟文字欄)單行截斷。這是靠上時的畫法;整列置中時盒照樣套、只對到列中線。置中的表裡,此刻有錯、或產品宣告有額外內容的那一列也照這條靠上(上方「會長高的範圍決定對齊的單位」)。閘 `scripts/gates/static/audit-data-table-row-mode-ssot.mjs` 守每一格讀自己那一列的對齊、程式裡沒有第二種行高模式。
- **參數**:列高只有 `standardRowHeight`、對齊只有 `verticalAlign`,沒有行高模式參數。0.1.0-beta.160 合成一套(BL-168)前的舊名 `autoRowHeight` / `rowHeight="hug"` 已移除、不留舊名(`../../../ds-canonical/references/props-naming.md`「相容政策」);升版對照在變更帳本 `../../../ds-changes.json` 的 `DataTableProps.autoRowHeight`、`DataTableProps.rowHeight`、`DataTable.wrap-per-column`(`qijenchen-ds-codemod upgrade` 會改)。

**垂直內距公式（SSOT，`data-table.css`）**:

```
--table-cell-py = (H − 第一行盒 − 分隔線) ÷ 2        上下內距都讀它;只宣告一次(格子層)
  H        = --table-row-height:資料列 = x(--table-standard-row);表頭 = 該尺寸那一檔(--table-header-row)
  第一行盒  = --table-first-line = 1lh + 2 × --field-border-width
  分隔線    = --table-row-divider:帶 data-row-divider 的列 = 線寬 --table-row-divider-width(1px),其餘 0
```

旗標 `data-row-divider` 同時畫那一列的下分隔線、讓格子扣線寬 —— 畫了線就一定扣、扣了就一定有線;真的列、試算表浮層的編輯框宿主(帶它所在那一列的旗標)都由 `lib/row-divider.ts` 同一支寫,列上不另寫 `border-b`(閘:`scripts/gates/static/audit-data-table-row-mode-ssot.mjs` 第三段)。

第一行盒裡的 **2 × 框寬不是微調,是公式的前提**:view 態的內容載體(Field / Textarea 的 `view × naked`)自帶一圈 1px 透明上下框,那是 read↔edit 零跳的幾何佔位(`field-controls.spec.md`;世界級同做法:Bootstrap `.form-control-plaintext`(`border: solid transparent`,https://github.com/twbs/bootstrap/blob/v5.3.8/scss/forms/_form-control.scss#L120-L129)、Atlassian inline-edit read-view(透明框,https://cdn.jsdelivr.net/npm/@atlaskit/inline-edit@16.4.5/dist/es2019/internal/read-view.compiled.css)),所以實際內容高是 **1lh + 2px** 而不是 1lh;列高由內容反推,這 2px 會直接進總高,公式要先扣掉。Field 家族的 `--field-control-py-*`(`tokens/uiSize/uiSize.css`)為了同一個理由也扣上下框寬。**這個前提只對載體成立**(文字 / 數字 / 金額 / 網址(可編輯與唯讀)/ 可開啟詳情的文字(標題欄)/ 多行文字 / `DataTableCellContent`;框只有一份 `nakedCellViewBorderY`(`../Field/field-wrapper.tsx`),唯讀網址與可開啟的文字走 LinkInput 不包外殼那一支,表格裡一樣帶這兩條框 —— 0.1.0-beta.168 BL-755 起;修前那一支只畫裸的字,換行的標題兩行時第一行比同列別格高 1px。**置中的列**沒有第一行要對,換行的可開啟標題在那裡不帶(`data-table.css` `data-link-wrap`),換成兩行的那一列才不會白白高 2px);其餘內容(下拉 / 日期 / 時間 / 人員 / 多人 / 勾選框 / 開關 / 標籤、自訂格、選取格、展開箭頭、列操作鈕)高度各不相同,所以**第一行盒由格子給**(2026-11-28 BL-045):不在編輯的格,內層包裝不撐滿整列、最小高 = `--table-first-line`(一行字 + 2 × `--field-border-width` = 編輯框的第一行;`data-table.css` 註冊成長度、每一格用自己的字級算好)、比它矮的置中、比它高的多行內容從盒頂開始(載體剛好等高,位置不變);選取格的勾選框 / 單選鈕與列操作鈕放進「第一行槽」(高 = 盒高,24px 鈕上下等量溢出、不把列撐高;兩格補資料格同一份字級);巢狀展開箭頭的槽同一個盒;DS 的 Tag 區(單選標籤 / 多選 / 多人)檢視與編輯都只佔一行(`../Field/field-controls.spec.md`「Tag 自己的 y」格內那一條)。進入編輯時編輯框的第一行就是同一個盒 → 第一行位移 0、列高不變。**不用「補上下內距」**:那會讓沒放進槽的 24px 自訂內容比最小高 + 置中更糟(md 列 42 → 44)。AG Grid 同一條:多出來的高度一律往下長、勾選框這類小控件垂直置中(原始碼註解,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L64-L71 、#L138)。整列置中的盒(表頭、沒有擋因的列)不受內距影響:盒的位置 = (H − c) / 2,與 padding 無關。

**機械閘**(`scripts/gates/browser/data-table-invariants.mjs`;夾具、容差與兩面對照寫在閘裡):I7 全單行的表每一列 == token;I14 每一列框高 = 取大者(x, 內容 + 上內距 + 下內距 + 分隔線)、每一格上內距 = 下內距、每一格第一行中線 = 看得到的區域中線 (x − 分隔線)÷ 2(13 種註冊格唯讀 + 可編輯、自訂格與選取 / 展開 / 列操作等格,逐 sm / md / lg 與寬鬆密度);I1–I4 進入編輯第一行位移 ≤ 0.1、列高不變(含試算表浮層編輯器);I50 標準列高(單行列高 = x、寬鬆密度 x + 8、表頭 = 同尺寸沒傳 x 的表頭、虛擬捲動估計值 = x、小於下限夾到 `--table-row-sm`、格子裡的表格各用自己的 x、拖曳影子的列高);I51 整列置中(各格、選取、列操作、展開箭頭的中線 = 看得到的區域中線,三種寫法逐列等高);I52 擋下的表退回第一行規則、三態決議與逐列對齊的判定表、開發時提醒該報與不該報的對照。

> **分隔線含在列高裡(2026-12-04 BL-168 (1),0.1.0-beta.160)**:單行列 = x,多行列 = 內容 + 上下內距 + 分隔線,1px 下分隔線都含在裡面。列沒有指定高度,由格子的上下內距各扣半條線寬(上方公式的「分隔線」;`data-table.css`「格子的上下內距」段)—— 第一行在看得到的區域置中(「模型」段)。所以產品照 `--table-row-{size}` / `dataTableStandardRowHeight` 自組的「+ 新增」列、虛擬捲動估計值都跟資料列一樣高(閘 I50 的「虛擬捲動估計值」與「產品自組的列」兩組)。

### 五、Header vs Body 的視覺區隔

一般 column 只在 header 有短線——body 的欄位邊界由 header 引導，不需額外視覺噪音。但 frozen column 的邊界是結構性的分隔（固定區域 vs 捲動區域），需要全高度的線來明確標示。Row actions 欄本質上是 frozen right column，左邊界也使用 full-height 分隔線。

#### 三種垂直分隔線的**畫法歸屬**,以及選取欄為何會漏掉(2026-09-24 root cause)

三種線各由**不同元件**負責畫 —— 這就是選取欄漏線的根因:

| 類型 | 範圍 | 適用 | 誰畫的 | 什麼情況下不會被畫 |
|---|---|---|---|---|
| Header 分隔線 | 僅 header 區域（上下留 padding） | 一般非 frozen 欄位之間 | 一個行高(`1lh`)、垂直置中(標題換行時跟著格子變長 → `data-table-header.spec.md`「標頭標題換行」),畫在 **`ResizeHandle` 那個區塊**裡(`showLine` + `lineInsetStart/End="var(--table-cell-py)"`)。進入條件是 `if (!showDivider && !isResizable) return null` —— **只要該畫線就會渲染,與可不可調寬無關** | 沒有(選取欄自己套同一條線) |
| Frozen 邊界線 | **整欄高度**(表頭頂端到水平捲軸上緣) | frozen column 與 scrollable area 的交界(列操作欄的左邊界也是) | 表頭段畫在表頭面板、列區段畫在列區外層 | 非面板邊界的欄 |
| 列身欄間線 | 整格高度 | 只有 inline edit / spreadsheet 模式的列身 | cell 自己的 `.dtCellGrid` | 沒有(選取欄自己套同一條線) |

**Root cause 一句話:規範用「這是哪一種邊界」定義線,程式碼卻用「這裡剛好渲染了哪個元件」畫線。** 某一欄不渲染那個元件(`ResizeHandle`)時,線就靜默消失,沒有任何訊號 —— 這是 M37「用一個當時剛好成立的觀察量代替要保證的性質」的標準形狀。同族教訓:**退役一條規則時說「改由某某接手」,卻沒有當場驗證某某真的作用得到那個對象**。經過逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「M37 第十種形狀」段的「2026-09-24 一條 1px 的欄間線」條與「規格搬出的經過原文」段。

**選取欄這類不渲染 `ResizeHandle` 的表頭格,短線的畫法**(一般欄的短線由 `ResizeHandle` 畫,見上表):不套列身的 `.dtCellGrid`(整高只屬於 frozen 邊界,一般非 frozen 欄的線不是整高);表頭格維持內容高 + 列的 `align-items:center` 置中,不加 `self-stretch`(把一般欄撐滿等於把它當成 frozen 在畫);線直接寫 `height: 1lh` + 垂直置中(格子被換行的標題撐高時改照內縮算,跟隔壁一起變長),不照抄一般欄的上下內縮 `var(--table-cell-py)`:這一格裡是 16px 的勾選框、不是一行字,照抄會比隔壁欄的線短。格子要帶表頭的字級(`fieldDisplayTextClass(size)`),`1lh` 才跟隔壁一樣高。

**判準(寫任何一條線之前)**:先答「這是哪一種邊界」,再去看**那一種**的幾何與畫法,**不要看隔壁那一格怎麼寫就照抄** —— 隔壁可能是另一種邊界,或是靠某個這一欄不會渲染的元件在畫。

**Header 文字弱化。** Header 是結構標籤，不是資訊本體(標頭分組、欄名換行 → `data-table-header.spec.md`)。字體與 body 相同但使用次要文字色，搭配 muted 背景拉出層級，讓視覺重心留在 body 的資料上。

### 六、外框規則

**邊框標記「這裡有使用者看不到的內容」。** 沒有邊框時，使用者無法判斷內容是否有溢出。最需要框的情況：**垂直捲動**（有高度約束，內容超出容器）／**水平溢出**（欄位總寬超過容器）／**有 frozen column**（固定欄與捲動區域的分界線需要外框歸屬）／**全表 inline edit**（可編輯容器需要邊界提示）。

不加框時，最後一行保留底線自然收尾。加框時最後一行底線去掉(載入中的骨架也是)，避免與外框 double border。**Prop**：`bordered`（boolean，預設 `true`）。多數場景（有高度約束的虛擬捲動 / frozen column / inline edit 表）都應保持預設；只在**資料量極少、無溢出、嵌在 Card / Section 內已有外框**的展示型場景傳 `bordered={false}` 讓最外層視覺收尾。

**表格裡的層級不跟外面比**【AI 推導 2026-12-24】:根節點自成一層(`isolation: isolate`),表頭、釘選欄、外框線的層級只在表格裡比;產品疊在表格上的工具列、遮罩寫 `z-index: 1` 就蓋得住。拖曳預覽、選單、提示、列拖曳把手掛在頁面最外層,不受影響。閘 `scripts/gates/browser/data-table-invariants.mjs` I65。

**產品自己改外框或底色**【AI 推導 2026-12-24,回到 0.1.0-beta.167 的樣子】:`className` / `style` 改框寬、框線、框色、圓角、底色都有作用,跟著斷點、滑過、聚焦、`data-*` 屬性換的也算,外面那一層滑過才換底色時表格也跟;底色連釘選欄與黏頂表頭一起換。代價:改了外框的表,捲動開始會多等一次主執行緒(`./data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」)。做不到:底色是漸層或圖片、跟著別的元素的狀態換的(`group-hover:`、`peer-*`)。閘 `scripts/gates/browser/data-table-invariants.mjs` I66。**`dataTableVariants` 是給產品套在自己的盒子上的**:底、圓角、裁切、`--divider` 外框,不含版面;表格本體用另一份,不公開。閘 `scripts/gates/browser/data-table-scrollbar-color.mjs` S15。

**表格裡面的結構不是介面**【AI 推導 2026-12-25】:根節點底下有幾層、直接子元素是誰會跟著版本變,間距與內距寫在表格外面那一層。寫在 DataTable 上沒有作用或結果不同的:`space-y-*`、`flex` + `gap-*`、`divide-y`、`grid`、`[&>*]:p-*`、`overflow-visible`(0.1.0-beta.168 起表頭與表身在同一個捲動框裡,不再是根節點的兩個直接子元素);`before:` / `after:` 畫的底、線、淡出與 `[&>div]:bg-*`(表頭與表身自己墊實底會蓋住,`::after` 是表格畫外框用的)。要加底線、淡出或漸層底,畫在外面那一層;`p-*` 照舊有作用,內距算在 `maxHeight` 裡。

### 六之二、Column 寬度 API + 不變條件(2026-05-06 v14.3)

**Column 數量不是品質判準。** 單欄 DataTable 是有效用法（例如只需選取名稱的清單、窄容器中的唯一核心屬性）；`columns` 的數量由業務 schema 決定，不得用「至少兩欄」類 hook 把單欄當成 minimal mock。品質應檢查欄位語意、真實資料與容器布局，不是欄位數。

**命名**:`meta.width` / `meta.minWidth` / `meta.maxWidth`(px)。**不用 TanStack `size`** — DS 內 `size` 既定為 `'sm'|'md'|'lg'` density(49+ 處),避 namespace 衝突。DS 把 meta 複製進 TanStack 的 root 欄位;同一欄兩邊都寫時 **meta 一律勝出**(`../../../ds-canonical/references/props-naming.md`「相容政策」)。**預設(不能拖欄寬)**:`width` = 基準寬,多出來的寬度平均分給各欄(不照基準寬的比例),放不下就橫捲、不縮。**`enableColumnResize=true`**:`width` = 初始寬,`minWidth` = 拖拉下限(default 80)。

**不變條件(invariants,L2 test + hook 守)**:(1) cell width = column width(跟 padding/state/mode 無關)(2) view↔edit cell width 0 delta (3) view↔edit cell height 0 delta(textarea `field-sizing:content`)(4) Field 填滿 cell 高度(1px 容差於 cell.border-r)(5) No-resize column ≥ meta.width。
- (6) **欄寬只算一次,header 與 body 寫同一個整數**(橫軸)。`distributeColumnWidths(bases, maxes, available)`(純模組 `column-widths.ts`)算出每一欄的整數寬,表頭格與資料格寫同一個數字。不交給 CSS `flex` 讓兩邊各算一次:兩邊的可用寬度只要差一點(直捲軸、框線、取整),差額就平均攤到每一欄、逐欄累積。對齊靠的是寬度只有一個來源,不是靠兩邊在同一個捲動盒 —— AG Grid v33 的表頭是另一個 viewport,也是算一次、兩邊寫同一個整數([`headerCellCtrl.ts#L428-L431`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L428-L431)、[`cellPositionFeature.ts#L129-L135`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts#L129-L135))。
  - **可以分的寬** = 捲動盒的內容寬 − 左右釘選區(勾選欄、操作欄都在裡面)− 佔版面的直捲軸,**每次重畫照現在的值算,不另外量**:執行中多出、拿掉一塊(勾選欄、操作欄、釘選欄),或開、關列拖曳與分頁(整張表重新掛上)之後,欄寬與橫捲都跟一開始就那樣的表一樣(閘 I69)。列拖曳把手是浮層,不佔欄寬。
  - **取整**用前綴和游標(`round(累積理想 − 累積已配)`,同 AG Grid `columnFlexService`)讓誤差被下一欄吸收、上限 ±0.5px 不累積,餘數補給最後一欄;撞到 `maxSize` 的欄先凍結再重分配。
  - **不參與分配的**:釘選欄(寬 = `round(getSize())`)與拖拉欄寬模式(`enableColumnResize`)的每一欄;兩邊一樣讀同一個數字。
  - **中間區尾端多留一條直捲軸寬**(`vScrollbarSpacer`):右釘選區要讓過直捲軸,不留的話捲到最右時最後一欄會被蓋住。表頭內層盒帶 `overflow-x: clip`:最後一欄的欄寬把手往外凸 3px(`../../patterns/resize-handle/resize-handle.tsx` `HIT_OUTSET`),不裁就多出 3px 可以捲(`data-table-known-defects.spec.md` V;`../../patterns/resize-handle/resize-handle.spec.md`「面板 / 捲動容器的邊界把它裁掉是預期例外」)。
- (7) **pinned 與 center 的可視列高必須一致**:三區在同一個捲動盒裡、橫捲軸是盒外的代理(「三、三區域架構」),不用替釘選區補高。
- (8) **守兩軸不變條件的機械閘必須取像素、且涵蓋捲動後的狀態**(M32;2026-09-04 兩個真 bug):版面盒的數字會假綠 —— 版面盒延伸了、像素沒畫(缺陷 P 的第一次嘗試),或線隨 `scrollLeft` 位移(「三、三區域架構」下分隔線)。所以 I13 取像素、`scrollLeft` = max 時再量一次;I11b、I12 自己造出 15px 捲軸佔位,有佔位的情況在任何機器上都驗得到。
- (9) **釘選面板寬 = 該區解析寬總和,算出來的不是量出來的**(橫軸):表頭面板與表身面板都寫 `panelWidth`(Σ `resolvedWidths`);量表頭再灌給表身,首幀會是 0、還有取整殘差(同 AG Grid v33.3.2 [`setupHeaderPinnedWidth`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/pinnedColumns/pinnedColumnService.ts#L166-L192))。**唯一例外**:有 `rowActions` 的右面板寬量表頭 —— 產品給的 JSX 沒有宣告寬(六之二之零「評估後不改」與缺陷 A / E)。
- **兩軸的量測**:捲軸佔位寬在掛載、有資料 ↔ 空表切換、被觀察的盒子變尺寸(ResizeObserver 看內容盒與外框)時量,不在每次 render 量(每次都強制排版)。整數量測刻意用 `offsetWidth/clientWidth`(同一座標系),**不可**改用 `getBoundingClientRect()`—— 縮放時它與 `clientWidth` 不同座標系會算錯;非整數縮放下的殘差實測 ≤ 0.33px(看不到)。**同一個理由適用於每一個「量出來、寫回 CSS 長度」的地方**:祖先有 `transform: scale()`(Dialog / Popover 進場動畫、Storybook 縮放)時它給的是縮放後的值 → 右側操作欄寬用 `offsetWidth`,要小數的高度(多區自動行高、填滿高度)用版面盒的 computed `height`(`data-table.tsx` `layoutBoxHeight`)。閘 `scripts/gates/browser/data-table-header-scroll-sync.mjs` T1–T3(scale 0.8 / 1.25)。
- **表頭底色只准疊一層**(2026-09-03 user 抓到):畫在三個表頭面板上、列不畫 —— `--muted` 半透明,疊兩層就變色;疊法住「三、三區域架構」。不在列裡多塞一格補底色(MUI X `GridScrollbarFillerCell` 的做法,https://cdn.jsdelivr.net/npm/@mui/x-data-grid@8.29.5/components/containers/GridRootStyles.js ):多一格會改變彈性欄寬的項目集合與水平捲動範圍。
- **對照基準的版本政策**:現行標竿 = 本檔「標竿:AG Grid Community 37.0.0」;各條引的 v33.3.2 是 2026-09-04 到 2026-12-13 逐條讀原始碼的那一版,只當那一條的出處。讀原始碼只驗得了演算法(例:欄寬只算一次);捲動手感、捲軸外觀、a11y 這類行為要實測過才寫成對照,怎麼實測見「標竿」段「範圍」第 6 條。
- **機械閘**:`scripts/tests/test-distribute-column-widths.mjs`(純函式,含「撞上限凍結 → 重分配」)+ `scripts/gates/browser/data-table-invariants.mjs` I1–I5 對 (1)–(5)(訊息仍寫 `display↔edit`,意思同 view↔edit)、I11 / I11b / I11c 對 (6)(表頭寬 = 格寬、左緣重合、三區各自驗)、I12 對 (7)、I13 對 (8) + `scripts/gates/browser/data-table-header-scroll-sync.mjs`(從表頭捲到底逐影格量,捲軸佔版面與不佔版面兩種幾何都跑 —— 只量一種,另一種的缺陷抓不到)。改 `columnSizeStyle` 或切換版面配置,跑完這些才 commit。

### 預掛緩衝(overscan)與捲動效能 → `data-table-scroll-performance.spec.md`(2026-09-27 抽出,獨立 SSOT)

「預掛緩衝(overscan)— 固定 10 列」、「六之三、Runtime perf budget canonical」、捲動的結構不變條件、零空白不變條件、捲動中不量沒人看的東西、每列成本、同一時間最多一列 hover、指標底下那一列永遠有 hover 反應 —— 整段住在 `./data-table-scroll-performance.spec.md`;本檔只留這個指標。

### 六之二之零 / 六之二之一、捲軸專項稽核與兩容器架構已知缺陷清單 → `data-table-known-defects.spec.md`(2026-09-27 抽出,獨立 SSOT)

缺陷現在的狀態(還在的、接受的取捨、A–X 與 α–δ 現在怎樣)只住 `./data-table-known-defects.spec.md`;本檔內凡寫「見缺陷 X」「見六之二之零」都指那份清單。

### 七、Column Type

**Column type 是資料行為的預設合約。** 指定 type 自動獲得對齊 / 渲染 / 排序 / 篩選行為,可在 column 層級覆寫。

- **對齊只作用在儲存格內容,表頭一律靠左**(2026-09-04 user 拍板:「header 的規格就是要一致,只有內容會置右」):一整列標題對齊同一條左緣才掃得順;數值靠右是為了讓位數在資料之間縱向比,標題不參與那個比較。這一點刻意跟 Polaris(「[Numeric cells and titles should be right aligned](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/tables/index-table.mdx#L173)」)、AG Grid v33 [`numericColumn`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/defaultColumnTypes.ts#L3-L11) 不同:它們的數值欄表頭跟著靠右。閘 `scripts/gates/browser/data-table-invariants.mjs` I10(標題左緣同一條線、差 ≤1.5px;右對齊欄的內容右緣貼齊;分開驗)。
- select/multiSelect 的 `meta.options` 消費 Select 的完整 `SelectOption` schema(M30 wrapper-extends-primitive;含 icon / iconClassName / startContent / description,`toSelectMenuOption` 逐鍵轉發),`meta.selectedItemRenderer` 轉發 Select 同名 API 供 status 類彩色 cell。不收窄成 `{value,label}`:收窄了產品只能自己手刻觸發欄位。
- **日期格的不可選日期(`meta.disabledDate`,date 欄;2026-12-01,BL-142)**:`disabledDate(date, row)` 回 `true` 的日子在這一格的編輯器日曆上不能選(例:截止日不可早於這一列的開始日 → `(date, row) => date < 開始日`);整欄同一條限制就不讀第二個參數。名字與第一個參數照 DatePicker 的 `disabledDate`,多傳的第二個參數是這一列(同 `editable` / `ariaLabel` 依列決定的寫法);不可選日子的長相與行為沿用 `../DatePicker/date-picker.spec.md`「不可選日期」(不能點、鍵盤跳過,無新外觀)。只影響編輯器的日曆 —— 格子顯示、篩選、排序不變;產品送出時照舊自己驗(打字的日期另由 DatePicker 照同一條規則判錯)。實作 `./cell-registry.tsx` DateCell;閘 `scripts/gates/browser/data-table-invariants.mjs` I46(test-only 範例「日期格的不可選日期:截止日不早於開始日」)。
- **含時間的日期格(`meta.includeTime`,date 欄)**:檢視跟編輯同一種寫法,都是日期加時間。沒設 `formatOptions` → 預設日期加跟著語系的時間;只設了日期 → 後面接時間;只設了時、分 → 前面補預設日期,不會只剩時間。值沒有時間部分就只寫日期,不寫成 00:00;真的是午夜(`…T00:00:00`)照樣寫出時間。字放不下照這一格原本的截字與提示,欄寬不變。組法只有一份:`lib/date-format.ts` `dateCellFormat`;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` E-table-cell-format。
- **依列可選項(`meta.getRowOptions`,select 欄;2026-11-26)**:同一欄每一列能選的值可以不同(例:工單狀態流轉,完成的單不能回到未開始)。`getRowOptions(row)` 回傳這一列的 `SelectOption[]`,只換**編輯器的選單**;格子顯示文字、篩選的值清單、排序的選項順序仍讀整欄 `meta.options`,所以 `options` 必須放完整清單(篩選與排序沒有「哪一列」可問)。實作 `./lib/row-select-options.ts`,cell-registry.tsx `SelectCell` 編輯態消費。範例:「專案排程全功能整合」的狀態欄;閘 `scripts/gates/browser/data-table-invariants.mjs` I40。
  1. **預設只列可選的**:回傳這一列能切過去的值,不能選的不列 —— user 2026-11-26 第五輪決策卡 C4 點選「B:只列可選的」。Jira 也是這樣:沒有流轉線的狀態不出現在流轉選單裡([KB](https://support.atlassian.com/jira/kb/next-status-is-unavailable-to-transition-under-the-transition-drop-down/))。
  2. **要列出但停用**:回傳項目帶 `disabled`,照 Select 既有的停用呈現(`../Select/select.spec.md`「disabled 選項」),不另開參數。DS 預設建議仍是第 1 條。
  3. **目前的值不在回傳清單裡**:編輯器從整欄 `options` 補回那一項,插在整欄順序裡它的位置,顯示為已選(觸發欄位是它的文字、選單裡它打勾);選它 = 值不變,不會被清掉。依據是 Select 既有規則「value 不在 options 也要顯示原值、不沉默丟失」(`../Select/select.tsx` `selectedLabel` 註解)—— 編輯器是新掛的 Select,沒看過整欄清單,不補回就只剩原始值(例 `done`)。整欄也沒有這個值 → 交給 Select 的原值顯示。【AI 推導 2026-11-26:補回而不是只在觸發欄位顯示,是為了讓選單裡的已選打勾照 Select 單選既有樣子】
  4. 只有 `type: 'select'` 讀這個欄位;不傳 = 每一列都用整欄 `options`。鍵盤 / 讀屏照既有 select 欄(編輯器就是同一顆 Select,只換選項)。
  5. 整欄清單與這一列的清單分成兩個欄位、依列的用「列 → 值」的函式,跟 `editable: boolean | (row) => boolean` 同一個做法;名字照 DataTable 既有 `getRowId` / `getRowAriaLabel`。別家共用一個入口:MUI X [`valueOptions`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/models/params/gridValueOptionsParams.ts#L15-L18) 可以是函式、AG Grid [`cellEditorParams`](https://www.ag-grid.com/react-data-grid/cell-editors/) 依列給選項。
- **布林欄的控件(`meta.control`,boolean 欄;2026-11-27 決策頁第 9 題,user 採乙;參數名【AI 推導】)**:`'checkbox'`(預設)| `'switch'`,由消費端依每一欄決定。資料型別仍是 `boolean` —— 排序(下方「各欄型照什麼排序」表 boolean 列)、篩選運算子、試算表按鍵、讀屏名字全部共用,不另開欄型別;只換**可編輯格**畫的控件,唯讀格兩種都畫 ✓ / ✗(沿用 `editable`,檢視導向 / 編輯導向不另開參數)。開關格跟勾選格同一套:整格都是切換的點擊範圍(點控件一下就切換並送出;點空白處一般模式一下、試算表模式第一下選格再點一下 —— 下方「格的主要動作:整格是點擊範圍」)、Enter / F2 把焦點放進控件;開關尺寸 sm / md = 20×40、lg = 24×48。選哪一種的判準住 `../Checkbox/checkbox.spec.md`「表格格子裡」。實作 `./cell-registry.tsx` `BooleanCell`;範例 DataTable 展示「開關與勾選框」。

**各欄型照什麼排序**:實作 `./lib/column-sorting.ts`,data-table.tsx 欄位前處理對每個有 `meta.type`、沒自帶 `sortFn`(TanStack v8 名 `sortingFn`)的欄掛上;自帶 `sortFn` 的照產品的。沒寫 `meta.type` 的欄走 TanStack v9.3.1 的自動判斷(看前 10 列):字串不分大小寫;值是物件就落到 `basic`(兩個不同物件恆回 -1,排出來是亂的),所以值是物件的欄要寫 `meta.type`(`Date` 不用);不屬於任何欄型的物件自帶 `sortFn`。

| 欄型 | 照什麼排 | 依據 |
|---|---|---|
| string / url / title / time | 文字;不分大小寫、數字段照數值(「第 2 版」在「第 10 版」前、9:30 在 10:00 前)| TanStack 內建 `alphanumeric`([sortingFns.ts#L5-L10](https://github.com/TanStack/table/blob/v8.21.3/packages/table-core/src/sortingFns.ts#L5-L10)),不隨列數變 |
| number / currency / boolean | 數值;false 在 true 前;空值(`null` / 空字串)最小 | 非空值照 TanStack `basic`;空值先挑出來當最小 —— `basic` 對 `null` 與數字互比恆回 -1,不先挑,空值會夾在負數與正數之間、結果隨原始順序變 |
| date | 時間先後(Date / ISO 字串 / 毫秒數都認;空值最小)| 同一欄可能混用字串與 Date,照時間比才不受格式影響 |
| person | **名字**,比法同文字欄 | 人員值只有名字可當識別(`string \| { name, avatarUrl?, description? }`),格上顯示的也是名字;Airtable 官方:「Single user fields can be used as a sort field. In this case, the user's name will be used to sort.」([Sort list](https://support.airtable.com/docs/airtable-automation-action-sort-list));AG Grid v33 物件型欄照顯示文字比([dataTypeService.ts#L499-L512](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/columns/dataTypeService.ts#L499-L512)) |
| multiPerson | 照格上由左到右的順序逐人比名字;前面都相同時人少的在前;沒有人最小 | **AI 推導**:單人規則的延伸 + AG Grid 物件型「照顯示內容比」;多人格只畫頭像,順序就是畫面上的順序 |
| select / multiSelect | **選項順序**(欄的 `meta.options` 陣列順序 = 下拉選單裡的順序;例:未開始 → 進行中 → 受阻 → 完成 → 取消);multiSelect 照格上順序逐項比,前面都相同時項目少的在前;不在選項裡的值排在所有選項之後、彼此照原始值文字比;沒給 `options` 照原始值 | **AI 依規格推導、不是 user 拍板**:DS 欄型對齊 Notion / Airtable(`column-types.ts` 的 `type` 欄註解),兩家都照選項順序([Airtable](https://support.airtable.com/articles/8716174546-sorting-records-in-airtable-views)、[Notion](https://www.notion.com/help/views-filters-and-sorts)),順序產品控制得了;不照原始值(MUI X v7 `singleSelect` 的[做法](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/colDef/gridSingleSelectColDef.tsx#L22)):使用者看不到原始值,看不出規則 |

- **空值**:`undefined` 由 TanStack `sortUndefined`(預設 1,升冪排最後)先處理;`null`、空字串、空陣列在各型比法裡當最小。
- **給資料時**:改到的列給新物件;自訂格要用別列或整張表的資料(合計、排名),從 cell 拿到的 `table` 讀,資料換了這一格會跟著更新(`data-table-scroll-performance.spec.md`)。
- 閘:判定表 `scripts/tests/test-data-table-column-sorting.mjs`(真的用 TanStack 排、≤ 10 列與 > 10 列同序、呼叫端有掛)+ 瀏覽器 `scripts/gates/browser/data-table-column-sorting-invariant.mjs`(專案排程 500 列捲過一遍逐列比;含狀態欄照選項順序)。

### 八、Row 狀態

- **不使用斑馬紋**——hover 狀態已足夠區分行，斑馬紋疊加會產生多種背景色組合，增加視覺雜訊
- **選取狀態僅由 row 內的 selection control（`multi`→Checkbox / `single`→Radio）呈現，不另加 selected-row 底色**:「勾選框 + row 底色」是重複的指示(2026-05-31 user 決策：有 checkbox 就只用 checkbox 呈現狀態)。hover 用 neutral-hover,只表示「正在看的」,跟選取無關。`spreadsheetMode` 的區間格被滑過時維持原色(滑過色只畫在該列的非區間格上),規則見「試算表模式」段。
- **指標在列或表頭裡的小按鈕上(巢狀滑過)**:宿主保留自己的滑過色,按鈕自己的疊在上面;規則與 user 原話只住 `../../tokens/color/color.spec.md`「Hover 換色配對總則」巢狀滑過段。套到表格【AI 推導;與 2026-09-04 user 回報「hover chevron 後table row的hover底色消失是bug吧？」同方向】:指到列上的動作鈕 / 巢狀展開鈕 / portal 出去的**列拖曳把手**,整列維持 `data-hovered` 底色;指到表頭 ⌄,排序區維持 `foreground` 字色(排序箭頭跟著);指到欄寬把手不算。把手帶專用的 `data-hover-row-index`(不重用 `data-row-index`,那個屬性的其他讀者只該找到列本身),⌄ 外層帶 `data-col-menu`。

### 九、Row Actions

每列最右側可配置操作(編輯、刪除、複製等)。位於 right-pinned region(全高 1px `var(--divider)` 分隔線,機制見「三區域架構」frozen 邊界),不參與水平捲動,**常駐顯示**(對齊 dense data ops 派)。

- **Canonical**:Row actions 一律 `Button iconOnly variant="text" size="xs"`(固定 24px),不隨 row tier 放大(row tier 只調資料內容與 padding),**不套 `dismiss` prop**(Trash/Delete = `onRemove` 語意,不是 dismiss)。**Why 固定 24**:row actions 是「dense utility affordance」(輔助 ≠ 資料本體),固定 24 讓資料 cell 為視覺重心;放大會違反「data 本體 / action 輔助」階層。對照 `patterns/element-anatomy/inline-action.spec.md` Real case 表「DataTable row dedicated action column」row。
- **收納由產品自己做**:`rowActions` 是 raw callback `(row)=>ReactNode`,DataTable 原樣畫回傳內容,**不代管計數 / 不自動 MoreVertical 收納**(唯一例外:開了列拖曳、有寫回回呼又沒傳 `rowActions` 時,DS 補一顆只放搬移項的 ⋯,見 Row drag「點得到的替代路徑」;有 `rowActions` 時搬移項由產品放 `DataTableRowMoveItems`)。建議:1–2 個 → 圖示鈕並排;3 個以上 → 前 1–2 個並排 + MoreVertical 選單,選單裡放**所有**操作(鍵盤才拿得到全部)。全部 `size="xs"`;DataTable 把它們放進第一行槽,不把列撐高(第四節「第一行盒」)。
- **傳穩定的函式**:函式換身分時每列的操作格各重跑一次、列的其他格不動(2026-12-17)。大表建議傳穩定的參照(`useCallback`),勾一列 / 編一格時連操作格都不重跑。
- **操作欄寬 = 畫出來的列裡最寬的那一列**(DataTable 代管,每列操作數量可以不一樣):表頭把目前畫出來的每一列(沒有虛擬捲動 = 這一頁;有 = 虛擬範圍裡的列)的 `rowActions` 輸出疊在同一格、invisible 佔位,表頭與表身的右區就同寬。**空表 = 一顆 xs 圖示鈕的寬**,第一列出現時其他欄不跳。虛擬捲動時,捲動中沿用捲動前的範圍、停下後(安靜滿 150ms,`data-table-scroll-performance.spec.md`)才換,捲動的每一幀不多畫一份操作鈕【AI 推導:捲到操作較多的段落時右區會變寬;捲動途中新進的列若操作較多,停下前可能短暫被裁】。閘 `scripts/gates/browser/data-table-invariants.mjs` I43。
- **刪除一列後焦點去哪**(2026-11-29;內建 = 待辦 BL-062):焦點所在的那一列被產品從資料裡拿掉時(`rowActions` 的刪除鈕、⋯ 選單的「刪除」、確認框的「刪除」都算),DataTable **內建**接力:下一列同一個控件(同一欄或操作格、格裡同一個位置)→ 上一列同一個控件 → 表格本身,絕不落到 body;只算看得見的控件(上一條的 invisible 佔位不算)。只有這一列的資料真的不在了才算(捲出虛擬範圍、換頁、篩掉不算);產品不必在 onClick 呼叫。**上層被收起也接**【AI 判斷 2026-12-28】:焦點在子列時,產品從外面把上層收起、或那一列被移到收著的列底下 → 收起的那一列的同一個控件,它沒有那一顆就給它的展開鈕,好幾層一起收就是最外面那一層(跟 `TreeView` 收合分支同一個落點)。清空時要回表格上方的搜尋 / 新增欄位 → 產品在更新資料之前呼叫公開做法 `focusAfterCollectionRemoval(表格容器, { removed: event.currentTarget, fallback: 搜尋 / 新增欄位 })`(內建讓路、不重複搬)。實作 `./data-table-removal-focus.ts`(順序判斷與公開做法同一支);規則、參數與一手出處 → `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」(唯一住所)。

### 九之二、Cell action primitive 分類(2026-04-29 codified)

SSOT → `patterns/element-anatomy/inline-action.spec.md`「Real case 表」+ Predicate。**核心**:視覺一體用 Inline Action,視覺分離(獨立 column / toolbar)用 Button。

| 位置 | Primitive |
|------|-----------|
| Header cell internal(排序 / ⌄ 欄位選單)| `ItemInlineActionButton` `size="md"`，讓 action 與 header label 共用同一 item anatomy |
| **Header ⌄ 欄位選單的項目** | 兩組:排序、這一欄的其他動作;沒有項目就不畫 ⌄。出現條件、怎麼關掉、字見表後「表頭 ⌄ 欄位選單」 |
| **Multi-sort header(≥2 columns sorted)** | 排序區裡的指示(箭頭 + 順位數字),不是另一顆按鈕。長相、點擊、選單、播報、字見表後「Multi-sort header」 |
| **Sort arrow 顏色**【AI 推導,BL-269】 | **繼承點擊區文字色,與 label 完全連動**:靜止 = header 的 `text-fg-secondary`,滑過隨 `hover:text-foreground` 與 label 同升;**禁**釘 `text-fg-muted`、**禁** primary。分家判準:永遠在場的裝飾 / 提示(Select 觸發箭頭、DatePicker 日曆、SelectMenu 搜尋、Accordion 箭頭)用 `fg-muted`;排序箭頭是**套用後才出現的狀態資訊**(方向即資訊),照行內圖示預設的 secondary 階(`item-anatomy.tsx` ItemIcon emphasis 預設)。同 [Carbon](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/data-table/sort/_data-table-sort.scss)、[Polaris](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/IndexTable.module.css) 與 label 同階;不採 [Ant](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/style/sorter.ts#L93-L94) 的 `colorPrimary`:跟 DS「chrome 低調、狀態不喧嘩」衝突 |
| Body cell internal(view endAction / clear / edit indicator)| Field family endAction(自動繼承)。**View 態零恆顯型別 icon(2026-07-08 A 案)**:editable affordance = hover outline(SSOT → field.spec.md L4/L6,`nakedCellEditableDisplayHover`);boolean = live Checkbox(`meta.control: 'switch'` 時 live Switch;勾選框那一半 AG Grid 同,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L184-L185 );url = 格裡 Pencil 以外是連結(滑過整格出網址底線 + 手形;2026-11-06 user「照①乙②b」),能編輯的格另出 hover outline、不能編輯的不出(outline = 可以編輯,2026-11-10;下方 navigate-valued 第 1 條),另有滑過格 / 鍵盤聚焦時出現的 Pencil(Button text xs iconOnly,24、無框;由 LinkInput 的 `viewEditAction` 自己畫,表格只給出現時機 —— owner `../../patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」)當滑鼠唯一、也是鍵盤的編輯入口(非型別 indicator)。**cell 空值 = 全空白**(2026-07-08 B 案,SSOT → field-controls.spec.md「null / undefined 值」surface 分流表) |
| Row dedicated action column | Button `xs iconOnly` 24px(見「九、Row Actions」) |
| Toolbar | Button(action-bar 共識) |

❌ Header cell 塞 `<Button size="sm" iconOnly>`(權重不一體)/ Body cell 手刻 `<button>` 繞過 Field endAction / Row action column 用 Inline Action(需 chrome affordance)。

**表頭 ⌄ 欄位選單**(判定 `lib/column-menu.ts` `columnMenuGroups`;閘 `scripts/tests/test-data-table-sort-cycle.mjs` 判定表 7、`scripts/gates/browser/data-table-multi-sort-invariant.mjs` C 段):
- **兩組、依序**:排序(升冪 / 降冪 / 取消排序,出不出見下一塊「⌄ 的排序項」);這一欄的其他動作 = 依此欄篩選…(有 `onColumnFilterTrigger`,而且這一欄沒關掉篩選、不是只有時間的欄(面板裡選不到,`lib/column-meta.ts` `canStartColumnFilter`))/ 隱藏欄位(`column.getCanHide()`,含 `tableOptions.enableHiding`)/ 自動調整寬度(`enableColumnResize`,系統欄與關掉調整寬度的欄除外;量表頭與已掛上的格,上下限照欄定義,最寬到可視寬;圖示 = `MoveHorizontal` 左右箭頭,跟選單裡「全寬顯示」同一個;不用 `ArrowUpDown`,它在表格裡只代表排序(`../../patterns/action-bar/action-bar.spec.md`「可配置資料操作」);AG Grid 37 這一項沒有圖示(<https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-enterprise/src/menu/menuItemMapper.ts#L250>)【AI 推導】)。
- **逐欄關掉的能力,選單就不列那一項**:`enableSorting` / `enableHiding` / `enableColumnFilter`(或 `meta.filterable`)/ `enableResizing`(或 `meta.resizable`)寫 `false`;篩選面板不列這一欄、欄寬把手也收起(同一支 `columnAllowsFilter` / `columnAllowsResize`)。存下來的條件用到這一欄時,那一列照樣顯示欄名與值。收起的只有把手,欄間那條線照樣在(`../../patterns/resize-handle/resize-handle.spec.md`)。 不能篩選的欄不列篩選,別家同樣:[MUI X `GridColumnMenuFilterItem.js`](https://unpkg.com/@mui/x-data-grid@9.20.0/components/menu/columnMenu/menuItems/GridColumnMenuFilterItem.js) 遇「`rootProps.disableColumnFilter || !colDef.filterable`」就不畫;Material React Table [`MRT_ColumnActionMenu.tsx`](https://unpkg.com/material-react-table@3.2.1/src/components/menus/MRT_ColumnActionMenu.tsx)「`enableColumnFilters && column.getCanFilter()`」才放;[AG Grid](https://www.ag-grid.com/javascript-data-grid/column-menu/)「Not included in the default items when … a filter is not enabled」。
- **沒有任何項目的欄不畫 ⌄**(沒有項目就沒有選單可開):外層也不畫,滑過 / 聚焦時不留排序區 ↔ ⌄ 的 8px。**分隔線只畫在兩組之間**,只有一組時不畫【AI 推導:`../DropdownMenu/dropdown-menu.spec.md`「Item 類型」的 Separator =「視覺分隔，劃分邏輯群組」】。
- **整張表關掉**:`enableColumnMenu={false}`(預設 true;同 MUI X 的 [`disableColumnMenu`](https://mui.com/x/api/data-grid/data-grid/))= 每一欄都不畫 ⌄、不留 8px;排序區照常可點、鍵盤照舊。點表頭不會變成沒排序,所以產品要另給**取消排序**的地方:排序面板 `DataTableSortManager`,或自己改受控的 `tableOptions.state.sorting`(DataTable 會一起呼叫 `tableOptions.onSortingChange`)。只關某一欄的 ⌄ 沒有做。
- **字**都在 `DataTableLabels`(`labels` prop;沒給時看 I18nProvider `data-table`;帶參數的是函式;{欄名} 見「A11y 預設」欄的名字):選單六項、排序的順位描述與播報句、`columnMenu(欄名)`「{欄名} 欄位選單」、`columnResizeHandle(欄名)`「調整 {欄名} 欄寬」、`selectRow`「選取此列」(列勾選框沒傳 `getRowAriaLabel` 時)、`expandRow` / `collapseRow`「展開 / 收合」、`rowLevel(層)`「第 {層} 層」(樹狀表第 2 層以下,只給讀屏)、`emptyState`「沒有資料」(`emptyState` 參數優先)、`scrollRegion`「表格內容，可捲動」、`toggleCell`「切換」、`editCell(欄名)`「編輯{欄名}」、`announcementSeparator`「，」。不在這裡的:欄位顯示 / 排序兩個面板各自的 `labels`(I18nProvider `data-table-column-visibility-panel` / `data-table-sort-manager`)、拖曳播報(全 DS 共用 `../../lib/drag-announcements.ts`,I18nProvider `drag-announcements`)。

**Multi-sort header**(判定唯一住所 `lib/sort-cycle.ts` `nextSorting`(表頭點擊、Enter / Space、Shift 版、⌄ 選單三項全部呼叫這一支);閘 `scripts/tests/test-data-table-sort-cycle.mjs` + `scripts/gates/browser/data-table-multi-sort-invariant.mjs`):
- **長相**:**每個被排序的欄顯示「箭頭 + 順位數字」,只有一欄排序時只有箭頭**(升冪朝上 `ArrowUp`、降冪朝下 `ArrowDown`)(user 2026-10-30「有被排序的 column 才會秀出‘箭頭+數字’,數字最多 9+,」「數字字體與column標頭字體一樣但顏色與箭頭一樣,」「若只有單一 sort沒有多重sort則不顯示數字,」)。兩者同進同出;數字的字級 / 行高 / 字重 = 表頭字、顏色 = 箭頭;1–9 照寫,第 10 個以後一律「9+」、不限欄數(user「4. 不要限制欄數,超過一律9+」)。
- **間距**:數字在箭頭右側 2px —— 兩者成一組,要比離 label 近(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「gap 只看親疏不看 role」;user「不用給我看2px和4px的差異,我自己早就看過了,我認為視覺上2px比較好看,主要是不確定合理性」)。label ↔ 指示 8px(`gap-2`):緊跟在字後面的後綴全 DS 都是 8px(user 2026-11-12「“表頭間距改 8px 的確認。”這個沒問題」)。指示(沒排序時是 label)↔ ⌄ 8px 起跳,欄寬夠時更寬(`../../patterns/element-anatomy/inline-action.spec.md`「多個 Inline Action 並排」)。
- **點表頭**(user 2026-11-11 定案):循環**兩態** —— 點已排序的欄只在升冪 ↔ 降冪之間切,點表頭永遠不會變成沒排序(user「循環:兩態」);取消只走 ⌄「取消排序」或排序面板。第一下一律升冪、不分欄型【AI 推導:DS 文件一直寫升冪先;交給 TanStack 會看第一列的值猜,同一欄隨資料變】。Enter / Space = 一般點擊,Shift+Enter / Shift+Space = Shift+點擊。兩態是 user 選的,不是共識:[Apple HIG](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)、[DevExtreme](https://github.com/DevExpress/DevExtreme/blob/25.1.3/packages/devextreme/js/__internal/grids/grid_core/columns_controller/m_columns_controller.ts#L961-L1011) 兩態,[AG Grid](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/sort/sortService.ts#L13)、[MUI X](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/constants/dataGridPropsDefaultValues.ts#L60) 預設三態。
  - **已排序的欄**:一般點擊 = Shift+點擊 = 只翻這一欄的方向,其他欄的排序保留、順位不變【AI 推導:依排序面板改方向的結果;AG Grid 是移到最後】(user「r16,我認為在標頭有排序的狀況下直接點擊和shift+點擊應該會發生一樣的事情？換言之，shitf+click只是多加多重排序的快捷？」)。
  - **沒排序的欄**:一般點擊 = 取代全部(只剩這一欄、升冪),Shift+點擊 = 加到多重排序最後、升冪(user「且 asana在沒有排序的欄位上進行排序就是會直接清空其他欄位，這跟我們直接在標頭進行點擊的行為類似，然後跟shift+點擊當然不一樣，shift+點擊本來就是定位給多重排序用的啊」)。
- **⌄ 的排序項**(user 2026-11-11 定案):方向只列這一欄目前不是的那個,沒排序就兩個都列,多重排序時看的也是這一欄自己的方向(user 2026-11-10 問句「應該要把當前的排序的選項拿掉吧？因為選了沒意義啊」,AI 查證別家一致後照做);選了方向:已排序的欄只翻這一欄,其他欄與順位不動;沒排序的欄取代全部,只剩這一欄、照選的方向。「取消排序」在這一欄有排序時出現(多重排序也是),按了**只拿掉這一欄**,其他欄保留、後面的順位往前補(user「r16的部分，難道欄位選單內的'取消排序'不是只單獨取消該欄位的排序？且當選項只剩升冪或降冪時，點下該選項也只是調整該欄位的升降而已並不會清空其他欄位的排序吧？只有當選項有升冪與降冪時，才真的點下去之後會清空所有欄位的排序只留當前的欄位的排序？欄位的選單的互動大概是這樣，你認為是否合理？」「關於r16的部分，我後來的說法是在多重排序下，有排序的欄位也都有取消排序，為前提，其實整個概念跟 asana有很多類似的地方，當然也有一些不一樣，但我覺得還可以接受」)。
- **⌄ 什麼時候看得到**:桌機維持現況:已排序欄的 ⌄ 仍是滑過才出現(user 2026-11-12「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」;那一題的建議是「甲：維持現況」)。收起時寬 0(標題會換行的欄,已排序時例外,替它留一格 → `data-table-header.spec.md`「標頭標題換行」)、仍在 Tab 順序裡,排序區的下一站就是它,聚焦時展開(`../../patterns/element-anatomy/row-suffix.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」)。沒有排序面板的表也不另外退回三態(user「此外，有多重排序就要有排序面板才好用吧？所以不用特別考量沒有面板的情境的體驗吧？」)。
- **觸控跟桌機同一套**(user 2026-09-26「先維持」「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」):點一下表頭 = 照點擊規則排序並露出 ⌄,⌄ 留到點了別處才收。DS 非 story 原始碼不得出現「不能滑過的裝置」的媒體條件(`(hover: none)` / `(any-hover: none)` / 同一條件的否定寫法,大小寫不分;註解裡提到不算)【AI 推導:寫法與範圍;管全 DS】;閘 `scripts/tests/test-hover-revealed-affordances.mjs`。
- **讀屏**:每個被排序的欄都帶 `aria-sort`;順位走排序區的 `aria-describedby`(「排序順位 N」照實唸、不封頂,畫面上的數字 aria-hidden)。從表頭或 ⌄ 改排序後 polite 播報「這一欄發生了什麼 + 結果」,多重排序時照順位全唸、讓人聽得到其他欄還在(「A11y 預設」aria-sort 段)【AI 推導 2026-11-15:句型與例句,user 沒有逐字定過】:「已依 狀態 降冪排序，共 3 欄排序：1 標題 升冪，2 狀態 降冪，3 優先級 升冪」「已取消 狀態 的排序，共 2 欄排序：1 標題 升冪，2 優先級 升冪」「已取消 負責人 的排序，目前沒有排序」「已依 負責人 降冪排序，其他欄的排序已清除」;拿掉後只剩一欄 =「目前依 X 升冪排序」。
- **字**住 `lib/sort-cycle.ts`,兩份:**表頭** `DATA_TABLE_SORT_DEFAULT_LABELS`(選單項、順位描述、播報句;併在 `DataTableLabels`,見上一塊「字」);**排序面板** `DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS`,經面板的 `labels?: Partial<DataTableSortManagerLabels>` 換(只給要換的鍵;預設值與型別都有 root 出口;涵蓋標題、「恢復預設 / 清除全部」與兩句播報、×、「加排序」、欄位 / 方向兩個下拉與刪除鈕 / 拖曳把手的讀屏名稱(後兩個後面接欄名,見本檔 L4「面板上的字」)、方向下拉的升冪 / 降冪)。「升冪 / 降冪」兩份共用同一個值;欄位名稱照「欄的名字」那一條(有 `meta.headerName` 先念它,沒有才用字串的 `header`)。

### 十、與 Toolbar 的關係

DataTable 不內建 toolbar。Toolbar 是外部用 action-bar pattern 組合的，保持職責分離。篩選、排序、分組走統一入口（toolbar 按鈕），不做在表頭的 per-column filter。這些按鈕的 variant 規則見 `action-bar.spec.md`。表格上方的標題、搜尋列 / 工具列與表格之間的距離(與工具列的尺寸)→ `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」。**標準零件與預設排法**(2026-12-01 盤點,BL-137;行事曆同一個邏輯 `../Calendar/calendar-parts.spec.md`「工具列」;user 原話在 `governance/backlog/items.json` BL-137):搜尋 = `Input size="sm" startIcon={Search}`(寬度規則 `../../patterns/action-bar/action-bar.spec.md`「搜尋框」)、篩選 = `text sm` 圖示鈕(`pressed` = 有條件)+ `DataTableFilterPanel`、排序 = 同上 + `DataTableSortManager`、欄位顯示 = 同上 + `DataTableColumnVisibilityPanel`;預設排法 = 左搜尋、右操作群(篩選 / 排序 / 欄位顯示 → 主按鈕 → 溢出,`action-bar.spec.md` 第二、三節),DS 範例共用 `../../stories-helpers/scene/data-toolbar.tsx`(只給範例,值不建 token —— `action-bar.spec.md`「搜尋框」值住哪裡)。產品照這組零件增刪改。

### 十之一、放進 Field(表格當欄位的控件)

表單裡一張子表(例:「新增任務」的子任務、設定頁「依專案設定」)用 `<Field><FieldLabel/>…<DataTable/></Field>`,表格上方的標籤就是它的名字。DataTable 自我宣告為**整塊控件**(`data-table.tsx` 宣告處的 `fieldLayout: 'block'`,`../Field/field.spec.md`「Control area:Inline vs Block」表的 inline DataTable 那一格),在 Field 裡**寬 = 控件列寬**、與上下的輸入框同寬,欄寬再照「六之二」長滿;產品不用寫 `w-full`。consumer 的 `className` 照樣蓋得過(要窄就寫寬度)。不在 Field 裡不受影響。閘 `scripts/gates/browser/data-table-in-field-width-invariant.mjs`。

### 十一之一、Cell 垂直對齊 + icon canonical

格子把一行字高以內的內容放在第一行(整列置中的列 = 置中;靠上的列 = 第一行盒,第四節)。產品自己排的格先看內容多高:
- **一行字高以內**(字、圖示 + 字、勾選框)→ 直接 `inline-flex items-center gap-2`。圖示 sm / md → 16、lg → 20(對齊 Field family,禁 14/18/24 自由挑)。
- **比一行字高的東西(24px 頭像 / Tag / xs 鈕)或上下兩行** → 包公開寫法 `DataTableCellContent`:上下自帶一條 `--field-border-width` 的透明框(跟 Field 檢視載體一樣),第一行字落在格子的第一行線上;換成兩行時第一行(含圖片)不動、多的往下長。比一行字高的東西再放進 `ItemPrefix`(`h-[1lh]` 槽,`../../patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」),不把列撐高;不包就直接放 24px 的東西,md 列會被撐高 1px、第一行偏 0.5px。
- **頭像 + 兩行字(名字 + email)用 `avatar`(`AvatarData`)+ `description`,頭像大小跟整張表的對齊**(【AI 提案「甲」、user 採納】2026-12-04「甲可以，確保所有這次範疇的表格修正一氣呵成且ssot且在設計上合理有邏輯沒有衝突且沒有漂移」):整列置中的表 = `AVATAR_SIZE.block`、對齊兩行字整塊的中心;靠上的表 = `AVATAR_SIZE.inline`、對齊第一行;出錯 / 宣告額外內容而逐列靠上的列不換大小;只有一行字恆為 inline。兩組尺寸與門檻住 `../../patterns/element-anatomy/item-anatomy.spec.md`「24px 閾值對齊規則」「Avatar 尺寸選擇」;格裡的 `ItemAvatar` / `ItemIcon` 照這張表的尺寸查表。
- **名字 + 說明兩行字 = item-anatomy 的 `ItemContent` 快速找**(`mode="scanning"`):字級、顏色、單行截斷、間距都照 `../../patterns/element-anatomy/item-anatomy.spec.md`「兩種閱讀模式」快速找那一欄(說明的顏色:user 2026-12-04「cell內的說明文字的顏色有符合 ssot 嗎？…應該都是 secondary」)。表格只有兩處不同:(a) **名字行高 = 表格這一列的第一行行高**;(b) **寬鬆尺寸(lg)的表說明仍 12px**,不跟快速找的 16 → 14【AI 推導:依 user 原話「只改顏色，字維持 12px」的字面】。**列高**:名字與說明之間 = `--item-gap-label-desc-scanning`(2px),算進兩行字的列高。**名字粗細**(照 item-anatomy「名字粗細」):這一列代表那個人 / 那個檔案(成員表的成員、影片庫的影片)→ 第一行包 `font-medium`;人只是這一列的某個屬性(議題清單的指派人)→ 一般。
- **產品自己寫兩行字**用 `description`,不寫死字色、格裡也不另放 `ItemContent`(下方 S5 會擋);會換行的提示 `description` 做不到(它單行截斷;例:範例「匯入名單（有提示的列靠上對齊）」的角色格)→ 手寫 `mt-[var(--item-gap-label-desc-scanning)] text-caption text-fg-secondary`。閘 `scripts/gates/browser/reading-context-invariant.mjs` G10、S5,`scripts/gates/static/item-content-leading-coherence.mjs` (B),`scripts/gates/browser/data-table-invariants.mjs` I57(DS 範例用這個寫法要登記;手寫的頭像 + 兩行字擋下)。
- **自訂格包不包截斷,看 cell 回傳什麼**(看回傳值,不看 TanStack `flexRender` 的結果,它把任何函式都包成元素):回傳字串 / 數字(含只寫 accessor、沒寫 cell 的欄)→ 截斷 + 滑過出提示;回傳元素,或 `isKnownCompound`(select/multiSelect/person/multiPerson/url/date/time/boolean,以及畫連結外殼或有前置節點的 title)→ 不包 `TruncatedText`。❌ 在 wrapper 加 `leading-none` / `h-full` / `align-middle` 治標:根因常在被 `TruncatedText` 包住。

### 十一、Cell 單行截斷原則

沒標 `wrap: true` 的 cell 單行,空間不足:純文字 `text-overflow: ellipsis`;Tag 文字內部 truncate(Tag bg 跟縮);multiSelect 動態 `+N`;Person avatar 不縮 name truncate;Link truncate。每個 view 態元件自管 truncation,Cell `overflow-hidden` 僅 safety net。截斷必顯 `...`(禁硬裁無 ellipsis;閘 `scripts/gates/browser/data-table-invariants.mjs` I54:12 種內建格鎖在最窄欄寬 `MIN_COLUMN_WIDTH`,逐格量單行、省略號、不硬裁不溢出,2026-12-04 BL-203)。截斷 hover 顯 tooltip。**內建的文字、數字格只有一層截斷提示**(字由格子裡的純顯示元件自己截斷、自己出提示,儲存格這一層只給同一個盒子,不再包一層;閘 `scripts/gates/browser/data-table-scroll-cost.mjs` S6)。`wrap: true` 的欄不適用(可換行撐 row 高)。**使用端自訂 cell**:沒設 `meta.type` 的欄,cell 回傳字串 / 數字 = 純文字,DataTable 照上面單行截斷 + 截斷才出提示(閘 I63:cell 寫成函式、回傳字串 / 數字的欄在較寬的字型下單行 + 省略號、滑過出完整值,BL-512);回傳 JSX 的,DataTable 不替它截斷(上一節「自訂格包不包截斷」),要截斷就三選一 —— 設 `meta.type`(交給該型別的 view 態元件)、用 root 匯出的 `useTruncated` hook 自組截斷 + 提示,或從 `@qijenchen/design-system` 匯入 `TruncatedText`。用法和例外見 [TruncatedText 公開與用法](../../patterns/element-anatomy/truncated-text.spec.md)。

**換行欄的長字**:標了 `wrap: true` 的欄,有空白的字在空白處換行;沒有空白的長字(網址、訂單編號)放不下時在字中斷行、撐高那一列,不切掉。自訂格直接回傳字、一般元素,或 `DataTableCellContent` 裡只有一段字都一樣,產品不用另寫斷行。一段字 = 直接寫的字,或裡面只有字的原生元素(`<a>`、`<span>`);旁邊的圖示、標籤直接放 `ItemPrefix`,包在產品自己的元件或 Fragment 裡就認不出來。並排兩段以上的字、或認不出來的寫法,短字不在字中斷開,放長字的那一段由使用端加 `min-w-0`。閘 `scripts/gates/browser/data-table-invariants.mjs` I56。

### 十二、可推導值用 `calc()` 表達(不硬寫結果)— 上游動,下游自動跟著算

行高與 cell 垂直內距的公式住在**第四節**(`--table-cell-py`),不在這裡重述——同一個公式只准有一個住所。列高 token 本身在 `data-table.css`(第一節「Table Size」)。

### 十三、狀態處理職責邊界

DataTable 管「column + data」與「還沒有資料列時的載入中」;Error / Disabled-整表由 consumer 外層處理。Empty 自動渲 `Empty`。Dark mode / density 走 token。
- **還沒有資料 → 傳 `loading`**(BL-723;user 2026-12-19「不是ds做不然是誰做？本來不就應該確保SSOT不漂移嗎」—— 產品在外層畫骨架拿不到欄位定義,載入完表頭會跳):表頭照 columns 照常畫(勾選欄、操作欄、釘選、欄寬與載入完相同,載入前後每一欄的位置不變;資料多到長出佔版面的直捲軸時照常讓出捲軸寬,同任何一張表長出捲軸)、表身畫骨架(未掛載區那一套圖案,但每一列的色條一樣長、不錯開,`data-table.tsx` `unmountedSkeletonStyle`,照 `Skeleton` 脈動;每一欄的色條照該欄的對齊,與資料到了之後的內容同一側 —— 置右的金額欄色條也置右,同 MUI X [`GridSkeletonLoadingOverlay`](https://raw.githubusercontent.com/mui/mui-x/master/packages/x-data-grid/src/components/GridSkeletonLoadingOverlay.tsx))、不出 Empty、不畫分頁列(筆數還不知道)、表格根節點 `aria-busy`、骨架 `aria-hidden`(`../Skeleton/skeleton.spec.md`「A11y 預設」)。
- 骨架高度 = 有分頁:每頁筆數那麼多列(有高度上限時不超過上限)/ 有高度上限:剛好填滿 / 都沒有:10 列(同 [Fluent UI](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react/src/components/DetailsList/ShimmeredDetailsList.base.tsx)、[AG Grid 37](https://www.ag-grid.com/react-data-grid/loading-rows/))。**禁**:外層自畫表格骨架(含塞假資料列、每格放 `Skeleton`)/ Empty 套 loading / 自定義 opacity。骨架每一列的高 = 標準列高。**列固定比它高的表(名字加說明兩行、縮圖)要傳 `estimateRowHeight` = 資料到了之後的列高**;沒傳的話資料一到每一列都變高,表格下面的內容會往下跳【AI 推導 2026-12-24:參數與行為本來就有,補寫什麼時候要傳】。
- **有資料、重新整理** → `loading` 不改畫面,容器疊 `<CircularProgress/>` 24px center + table `opacity-disabled` reuse:目前的資料與版面都留著;骨架只用在還不知道列長什麼樣的時候。

## 捲軸(pinned header / column + scroll canonical)

表頭與表身的三個面板(left-pinned / center / right-pinned)都在同一個 **native `overflow: auto`** 捲動盒裡(非 ScrollArea);直 / 橫捲軸是兩條原生代理捲動元素,直的在整表最右、從表頭下緣開始,橫的在表身下方一整條、跨過左右釘選區不分段;header 與表身在同一個捲動盒裡,scrollLeft 只有一個,不需要同步(照 AG Grid 37.0.0 [`gridBodyComp.ts#L38-L100`](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L38-L100),結構見「三、三區域架構」)。**不用 `<ScrollArea>`**:它的拇指是自繪 DOM,拖曳、鍵盤、外觀不由瀏覽器處理;本表的捲軸是瀏覽器原生捲動元素當代理,這些都是瀏覽器的。

**代理捲軸要有的原生行為**(2026-12-23;使用者在試玩頁回報「為何我在你的成品頁使用會一直有捲不動的問題？包括水平捲軸和垂直捲軸？」。代理是捲動盒的兄弟、各只捲一軸,瀏覽器不會自己補上這些;閘 `scripts/gates/browser/data-table-header-scroll-sync.mjs` B 段逐條量):

| 做什麼 | 結果 |
|---|---|
| 指標停在捲軸上滾**另一個方向**(含斜著滾、Shift+滾輪);停在其他掛在捲動盒外面的零件(列首把手、拖曳中的影子、兩條捲軸的交會方塊)上往任何方向滾 | 整張表照樣捲,距離與停在表身上相同;這個方向沒得捲(已經到底,或表格沒有自己的捲軸)就輪到外面那一層:對話框內容或頁面。用指標拖著時,指標在表格外面也一樣。把手一捲就藏起來,停手後指標沒動再滾也照捲。對話框裡的表格按 Shift+滾輪也橫捲,不管指標在釘選欄、表頭或一般格。捲軸上滾另一個方向這一項不是使用者要求的,是 0.1.0-beta.167 原生捲軸就有的行為,照留【AI 推導】 |
| 滑鼠停在釘選欄上,捲到底(頂)再往同方向滾 | 外面的頁面不動,往回滾表格馬上動。停在中間欄,到底照舊輪到頁面。只管滾輪,而且只在表格直向捲得動、指標是滑鼠或觸控板時這樣:沒得捲的表格,停在哪裡滾都是整頁在捲;用手指滑,到底輪到頁面 |
| 焦點在捲動區停點上,捲到底(頂、最左、最右)再按同方向的鍵 | 外面的頁面接著捲,跟焦點在瀏覽器原生捲動區上一樣;還沒到邊緣時只捲表格 |
| 按一下捲軸(拖、點軌道) | 焦點交給捲動區停點,之後 ↓ / → / PageDown 捲整張表;不畫焦點框;試算表模式沒有這個停點,焦點留在原來的格 |
| 拖直捲軸、橫捲軸 | **頁面忙的時候,滑鼠超過捲軸的一端才放開**(直:user 2026-12-31「可以，data-table.tsx 照 BL-1503 改，整理也一起做」;橫:2027-01-01,BL-1598,user 2027-01-01 在選擇題選「三個檔都照改（建議）」):停在那一端(往下 = 最後一列,往上 = 第一列,往右 = 最後一欄,往左 = 第一欄)。瀏覽器一張畫面只處理一次滑鼠移動,放開時不補([scrollbar_controller.cc](https://chromium.googlesource.com/chromium/src/+/afc0fb7bb8f9321769a0a3534028bc02ae9c4d83/cc/input/scrollbar_controller.cc#330)),所以放開那一刻自己看滑鼠到哪。只補兩端:還在捲軸範圍裡放開、按在箭頭或軌道上、右鍵、往旁邊拉遠,都照瀏覽器的;拖直的時,按著時載入了更多列也不補,留在原位,新的列就在下面(橫的不看列數:多了列,最右、最左還是同一欄【AI 推導】)。AG Grid 37 的捲軸只聽捲動、放開時不處理([abstractFakeScrollComp.ts](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/abstractFakeScrollComp.ts#L116-L118))。閘 `scripts/gates/browser/data-table-scrollbar-follows.mjs` |
| 拖直捲軸,表裡有換行的列(畫出來才知道多高)【AI 判斷 2026-12-28】 | 拖到軌道最底,一次就看得到最後一列;拖到最頂 = 第一列。按著時拇指不往回縮:它剩下的路對到表剩下的內容。按一下軌道、箭頭照原本的距離,不跳過列。**取捨:放開後拇指移一次,移到真正的位置,表身不動**。不這樣做,列畫出來變高、拇指就在滑鼠底下往回縮,拖到底要 2–5 次才到(0.1.0-beta.167 也是)。同類都沒有解:AG Grid 37 寫明拇指不會跟著滑鼠、「不可能避免」([row-height「Lazy Height Calculation」](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/row-height/index.mdoc?plain=1#L151-L163));MUI X 9 寫明捲動時拇指大小會變([row-height「Dynamic row height」](https://github.com/mui/mui-x/blob/v9.18.0/docs/data/data-grid/row-height/row-height.md?plain=1#L51-L53));Chromium 的原生捲軸在拖到一半總高變了時,內容不跳、拇指落後([scrollbar_controller.cc](https://chromium.googlesource.com/chromium/src/+/afc0fb7bb8f9321769a0a3534028bc02ae9c4d83/cc/input/scrollbar_controller.cc#361))。閘 `scripts/gates/browser/data-table-click-outside-invariant.mjs` Q-bar-bottom |
| 自動隱藏的捲軸(macOS 觸控板、手指操作的裝置)出現後 | 指標停在上面就不收,移開才收;用手指時捲軸只是指示、不接手指,從邊緣滑照樣捲內容 |
| 觸控板往下捲頁面、手指微偏,指標在橫向已經到底的表格上 | 頁面照捲。所以捲動盒與代理捲軸都**不設** `overscroll-behavior-x`:Chromium 裡手勢只要帶一點那一軸的量,整條捲動鏈就斷在那裡。要擋「橫滑到底 = 上一頁」的產品設在 `html`(鏈的終點,直向照捲) |
| 在唯讀格的字上按住拖、雙擊 | 選得到字、可以複製;放開滑鼠才把焦點交給捲動區停點,之後方向鍵捲整張表 |
| Tab 進表頭、Tab 到釘選欄裡的控件 | 捲動位置不動(它們黏在邊上、本來就看得到);中間表頭的控件被遮到一段時只橫捲到完整露出 |
| 點釘選欄的格子進編輯、在裡面打字 | 橫向捲動位置不動(左右兩側都是)。中間欄能打字的格(文字、數字、人員),被遮到一段時整格橫捲出來 |

- **捲動與浮層**:捲動一開始就收起開著的人員名片,捲動中不打開(名片會移到指標底下把滾輪接走)。開著的選單:它的格子整個捲到釘選欄或表頭底下,選單跟著藏起來,捲回來再出現(同一組 `scroll-padding`,`lib/overlay-anchor-visibility.ts`)。還在快捲就點列上的「⋯」,或下拉、人員、日期、時間那一格,那一列接著捲走:選單、清單直接收起,表格停在原處(哪些打開方式算,見 `../DropdownMenu/dropdown-menu.spec.md`「邊界案例」)。
- **產品不寫 `::-webkit-scrollbar`**:寫了,不佔版面的捲軸會變成佔版面的(缺陷 H 只用標準屬性的理由)。也不寫 `--scrollbar-thumb`(`../../tokens/token-system.spec.md`「誰可以讀」主題甲):捲軸顏色在所有瀏覽器都由 `color-scheme` 決定(`../ScrollArea/scroll-area.spec.md`),要換色由設計系統改值。捲軸佔不佔版面照作業系統(macOS 自動隱藏、Windows / Linux 常駐),各系統的寬度差異記為技術債(tech debt)。
- **機械閘**:`scripts/gates/browser/data-table-scrollbar-visibility.mjs` 在任何機器上重現 Windows 幾何(17px / 11px 傳統捲軸、DPR 1–1.5、另跑原生 CSS 組),對每支 DataTable story 驗「捲動區完整在裁切框內、捲軸外側一半的像素真的是捲軸、slot 縮 1–3px 後不溢出」;`scripts/gates/browser/data-table-scroll-cost.mjs` 量每捲一步的強制排版次數。2026-09-08 使用者在 Windows 回報兩條捲軸各有一半看不到(轉述):那時的寫法(細捲軸加自訂色)已經不在,原因沒有證實。2026-12-28 查到有些遠端瀏覽器上外框線壓在捲軸最外側,AG Grid 37(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_root.css#L6-L19 )也一樣,不改(`data-table-known-defects.spec.md`「捲軸最外側」)。

## L2:選取(Selection)

DataTable 的 row selection layer。提供 controlled/uncontrolled state + 視覺 + 鍵盤,搭配獨立 `BulkActionBar` primitive 完成批次 workflow。State contract 跟既有 Field/Switch/Checkbox controllable 慣例一致，不另開 imperative grid-ref mutation path。

### 一、State 模式(discriminated union,2026-06-22 支援反向選取 inverted)

```ts
// 選取模型:include(列舉)/ all(反向,全集 − excluded)
type DataTableSelection =
  | { mode: 'include'; ids: string[] }     // 只選 ids 列(預設)
  | { mode: 'all'; excluded: string[] }    // 全資料集(filter 後)選取,扣掉 excluded

selection?: DataTableSelection         // controlled;跟 onSelectionChange 送出的同一型(進出同形)
defaultSelection?: DataTableSelection  // uncontrolled
onSelectionChange?: (next: DataTableSelection) => void  // 一律 emit union
// 沒有 totalCount prop:可選的總數 M 由 consumer 自持(DS 內沒有任何地方用它【AI 推導】)
selectable?: boolean | 'single' | 'multi'  // default false(不啟用);true 等同 'multi';single 永遠 include
showSelectAll?: boolean                // default true;多選才有作用:false = 收掉表頭全選勾選框與 Cmd/Ctrl+A(見下方三、全選邏輯末段)
isRowSelectable?: (row: TData) => boolean
preserveSelectionOnFilter?: boolean   // default false
```

對齊 `useControllable` idiom(Field / Switch / Checkbox 已用)+ MUI X DataGrid v8 `rowSelectionModel { type:'include'|'exclude', ids }`(https://cdn.jsdelivr.net/npm/@mui/x-data-grid@8.29.5/models/gridRowSelectionModel.d.ts)/ AG Grid `selectAll + toggledNodes`(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/interfaces/selectionState.ts#L1-L5)反向選取共識。**計數(consumer)**:`mode==='all' ? M − excluded.length : ids.length`(M = consumer 自持的**可選總數**,見「五、Disabled rows」)。**受控值進出同形**:`selection` 只收 `DataTableSelection`,consumer 把 `onSelectionChange` 送出的值原樣存進 state、原樣傳回來。值要存在 state(或 `useMemo`)裡傳,**不要每次 render 現做** `{ mode: 'include', ids }`:物件身分每次變,依賴 selection 的列快取每次失效、捲動會卡(列快取見 `./data-table-scroll-performance.spec.md`)。

### 二、Checkbox column

- **位置**:最左,自動 left-pin(不論 consumer pin 哪些 cols);垂直:整列置中的列(第四節「垂直對齊」)跟列中線,其餘放在**第一行**(第四節第一行規則;多行列不再對整列置中,2026-11-28 BL-045)
- **寬度**:固定 40px(system col;不可 resize、不可隱藏)
- **顯示時機**:**always visible**；selection affordance 不依賴 pointer hover，鍵盤使用者直接 Tab 得到、滑鼠使用者不必先滑過才知道這列可以勾〔UD-C27〕
- **Header tri-state**:none / indeterminate / all,使用既有 Checkbox `indeterminate` prop

### 三、全選邏輯(2-step pattern + 反向選取 inverted)

全選採兩階段，並以 inverted model 表示大型資料集：

1. Header checkbox click(none → all)→ 選**目前可見** rows(filter 後 visible-only)= `{ mode:'include', ids:[…visible] }`
2. 全頁可見已選 → BulkActionBar 上方出現擴選提示列(文案與寫法只住 `../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列(唯一住處)」)
3. 點提示列句中的連結 → consumer `setSelection({ mode:'all', excluded:[] })` 擴 dataset 全選,提示列換成擴完那一句(同一住處)
4. **反向選取(inverted)**:all 模式下取消勾選某幾筆 → 加進 `excluded`(`選取 = 全集 − excluded`);再勾回 → 移出 `excluded`。對 10k 筆只載 50 筆**不需列舉其餘 ID**,任意 toggle 順序封閉、O(1)。count = `M − excluded.length`(M = 可選總數,同上),提示寫法見 `../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列」。

不**一鍵**直接擴 dataset(避免誤觸大量資料,必先 2-step);擴選後的反向扣除由 inverted 模型自動處理。

**產品規則不准一鍵全選時:`showSelectAll={false}`**(2026-12-11,BL-408)。表頭全選勾選框與 `Cmd/Ctrl+A` 是**同一個動作**(都選全可見列、扣 disabled),一起收:表頭選取格同單選模式 —— 不畫勾選框、點了不動(四、互動);`Cmd/Ctrl+A` 不攔、交還瀏覽器(八、a11y)。逐列勾選、Shift 區間選、`Esc` 清除照舊;上面 1–4 步的 hint 由產品自己放(七),全選收掉時產品自己不放。預設 true;單選模式本來就沒有全選、傳了沒作用。例:`data-table.stories.tsx`「多選但不給全選」(`showSelectAll={category !== 'all'}`)。名字與別家的同一個開關見「A11y 預設」段後的命名表。閘 `scripts/gates/browser/data-table-invariants.mjs` I59(對照組:同一張表選了類別之後全選回來)。

### 四、互動

- **shift-click checkbox** → 從 anchor row 到當前 row 區間選(內部 track anchor)
- **整 cell 區可點擊**(canonical):選取格的 padding 任何位置(不只視覺 checkbox 本體)點擊都觸發 toggle / select,表頭全選格同理;❌ 不直接點列選取(預防誤觸,只有選取格與鍵盤)。依據 = user 2026-09-24 的反問(四家對照見 `../../../ds-canonical/references/hit-area-canonical.md`「適用範圍:這條規則管控件,不管表格的格」)。閘 `scripts/gates/browser/data-table-invariants.mjs` I34。
  - **不觸發的**:disabled row;沒有全選時的表頭選取格 —— `single` 模式一次只能選一列、沒有「全選」這回事,多選但產品收掉全選(三、全選邏輯末段,2026-12-11 BL-408)也一樣,表頭選取格與「可選的列為 0」時一樣停用、不畫勾選框(不畫只限沒有全選時;「可選的列為 0」時勾選框照畫、只是停用)。
  - **點在 checkbox / radio 本身**由它自己切換,格子略過、不再切一次(`data-table.tsx` `SELECT_CELL_OWN_CLICK`);兩者都不擋冒泡 —— 擋了,別的浮層「點外面關閉」會失效(BL-214)。
  - **試算表模式也一樣**:點選取格(勾選框或空白處)一下就切換這一列,不先選格,格游標不動 —— 選取欄不是格游標的停靠點(user 2026-11-27 原話片段,逐字:「但其實試算表類型最前面若有checkbox其實也不會有選取態，應該是點了就toggle比較直覺，其也沒必要被選取？」;總原則見「格的主要動作:整格是點擊範圍」)。閘同檔 I44(test-only 範例「開關與勾選框（試算表模式）」)。
  - **跟別家的差別**:點勾選框本身,AG Grid 與 MUI X 也是一下就切換;點空白處兩家都不切換([AG Grid](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L184-L199) 只聚焦那一格,[MUI X Premium](https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid-premium/src/hooks/features/cellSelection/useGridCellSelection.ts#L211-L215) 把勾選欄排除在格選取外),本 DS 切換。
  - **不拿來當依據的三件**:觸控尺寸建議,與「命中區 = 懸停回饋形狀」(只管按鈕、行內動作這一層控件)—— 兩條都住 `../../../ds-canonical/references/hit-area-canonical.md`;以及「這張表有沒有畫垂直格線」(查無一手依據)。
  - **選取欄的欄間線跟其他欄同一套**(user 2026-09-24,原話(逐字)「你他媽那個 checkbox的垂直格線的畫法根本沒有按照我們的規範畫啊？我們他媽什麼時候這樣畫了？你用其他欄位的畫法沒辦推敲出來到底該怎麼畫嗎？」):格線模式的列身套 `dtCellGrid`,表頭用表頭短線 `dtHeaderColDivider`,本區最後一欄都不畫(`data-dt-last-col`,凍結邊界線 / 外框接管);規則住「三種垂直分隔線的**畫法歸屬**」。

### 五、Disabled rows

- prop:`isRowSelectable?: (row) => boolean`;全選跳過 disabled rows。**擴到全部(`mode:'all'`)也跳過**:勾選框不勾,也不算進總數(user 2026-12-27)。它們不會列進 `excluded`(表格只看得到載入的那幾筆),所以提示列與計數的 M 由產品給**可選的總數**,執行批次時產品用同一個條件把它們扣掉。不知道可選的有幾筆時不寫數字(寫法見 `../BulkActionBar/bulk-action-bar.spec.md`「Extend dataset pattern」)。表格拿不到總數,開發時不會提醒給錯【AI 推導】
- 視覺:**僅 checkbox disabled + 灰**;**row 其他 cell 內容正常 render**——不可選取不代表該 row 的資料失去資訊價值

### 六、Selection × filter / sort 互動

- **`include` 模式**:filter 套用 → filtered-out 的 selected rows 預設清掉，避免使用者對目前看不見的列執行批次操作。**只有被篩掉(或資料裡沒有了)才清**:收合父列、換頁也會讓列離開畫面,但那不是篩選,選取照留【AI 推導 2026-12-22:tree-view.spec.md「展開/收合」把展開與選取當成兩件獨立的事】
- **`all`(反向)模式**:語意 = 「全部**符合當前 filter**的列 − excluded」→ filter 變動時 selection set 隨 filter **自然重算**(M 跟著變),`excluded` 保留不清(被 filter 掉的 excluded 列無害,回到該 filter 時仍排除);**不**套用上面的 include-mode 清除。consumer 計數用更新後的可選總數 M(consumer 自持)。
- **opt-in `preserveSelectionOnFilter={true}`**(僅 include 模式)→ 給 productivity scope(使用者篩選後仍要對先前選的列做批次操作),保留 hidden selected;BulkActionBar 的 count 顯示選取總數(`selection.ids.length`,篩選後看不到的已選列也算,例:已選 5 列、篩選後看得到其中 3 列 → 「已選 5 項」),不另標被篩選隱藏幾個(`../BulkActionBar/bulk-action-bar.spec.md`「結構」Slot 的 count 區;那串字 0.1.0-beta.162 拿掉,依據在同檔「API」)
- sort 套用 → selection 全保留(sort 不影響可見性,兩 mode 同)
- **沒有變就不通知**【AI 推導 2026-12-28】:第一次畫出來、換資料後選的還是那幾列、已經全選再按 Ctrl+A,都不呼叫 `onSelectionChange`。`onColumnResize` 同一條:一次調整只呼叫一次,寬沒變(到了上限再按 `End`、已經剛好的寬再選「自動調整寬度」)不呼叫。閘 `scripts/gates/browser/no-change-no-notify-invariant.mjs` once-*

### 七、BulkActionBar 整合(inline composition canonical)

`BulkActionBar` 是獨立 primitive(`../BulkActionBar/`),不內建。Consumer flex-column 容器 inline composition,**toolbar 永遠保留**，讓 filter / sort / search 在 selection 期間仍可用。擴選提示列(本頁全選後提示擴到整個資料集)的寫法只住 `../BulkActionBar/bulk-action-bar.spec.md`「擴選提示列」,本檔不重述。4 layout use case 詳 `../BulkActionBar/bulk-action-bar.spec.md`。

### 八、a11y 預設

- 每個 row checkbox 必有 `aria-label`:consumer 提供 `getRowAriaLabel?: (row) => string`,沒給就用 `labels.selectRow`(`DataTableLabels`,預設「選取此列」)
- header checkbox 的讀屏名 = `labels.selectAllVisibleRows`(`DataTableLabels`,預設「全選可見列」)
- 鍵盤:`Space` toggle / `Shift+Space` 擴 range —— 兩者都是**放開才切換**、按住不放不切換,對齊 DS 自己的 `Checkbox` / `Switch`(原生按鈕放開才補 click;AG Grid 37.0.0 也是放開才觸發,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-37/index.mdoc#L117);不另設 `Ctrl+Space`:`Space` 本身就是加選 / 移除;閘 `scripts/gates/browser/data-table-invariants.mjs` I60 / `Cmd/Ctrl+A` 選全可見(跟表頭全選同一個動作:單選與 `showSelectAll={false}` 時不攔)/ `Esc` clear
- Selection 變更可選 `aria-live="polite"` 通知(consumer-implemented)
- **Multi mode 用 Checkbox / Single mode 用 Radio**,兩者同一個尺寸:表格 `size="lg"` 用 lg、其餘用 md(`data-table.tsx` 選取格的 `checkboxSize`)。Single mode 內部 wrap `RadioGroupPrimitive.Root` 提供 context(它的根**不是** Tab 停點),header checkbox 抑制(single 無「全選」概念)。
- **單選的 Tab 停點**(2026-12-10,BL-366):整組圓鈕只佔一個停點 = 選中的那一列;沒有選中、或選中的那一列沒畫出來(虛擬捲動)/ 不可選 → 畫出來、可選的第一列(「畫出來」含畫面外預先掛著的緩衝列);方向鍵移動並選取(Radix RadioGroup),放開得再快也選到(同 `../RadioGroup/radio-group.spec.md`「A11y 預設」)。對齊 W3C APG 單選群組(<https://www.w3.org/WAI/ARIA/apg/patterns/radio/>)「If a radio button is checked, focus is set on the checked button.」「If none of the radio buttons are checked, focus is set on the first radio button in the group.」。所以 Tab 依序 = 根節點 → 表頭控件 → 圓鈕 → 中間捲動區(捲得動時),Shift+Tab 反向走出表格。閘 `scripts/gates/browser/data-table-header-scroll-sync.mjs` A5(單選 / 多選 × 表頭有 / 沒有控件:正向走得到表頭每一個控件、反向走得出表格)。

## L4:Advanced Filter(進階篩選 panel)

DataTable toolbar 的「篩選」按鈕展開 `<DataTableFilterPanel>` — flat 或 1-level nested boolean expression builder。實作 sub-file `data-table-filter-panel.tsx`(同 SortManager 對齊 sub-file pattern,**不另開 5-file**:spec / stories 都消費本檔)。結構 authority 是本節型別與 user 提供的 2026-05-02 reference image；外部產品名稱不作規則證據。

### 一、Mode

- `mode="flat"`:root children 只裝 condition(無 group)
- `mode="nested"`:root children 是 group,group 內 children 是 condition,**型別鎖死 1-level**。`mode` 是 `value`(`FilterTree`)的欄位、由產品給,面板裡沒有讓使用者切換的鈕

```ts
type FilterCondition = { kind: 'cond'; id: string; field: string; op: string; value: unknown }
type FilterGroup     = { kind: 'group'; id: string; conjunction: 'and'|'or'; children: FilterCondition[] }
type FilterTreeFlat   = { mode: 'flat';   conjunction: 'and'|'or'; children: FilterCondition[] }
type FilterTreeNested = { mode: 'nested'; conjunction: 'and'|'or'; children: FilterGroup[] }
```

`FilterGroup['children']` 只能 `FilterCondition[]` — TypeScript 編譯就拒 over-nest,不靠 runtime check;UI 也不提供 add-group-inside-group button。

Panel 額外公開兩個正交控制(`DataTableFilterPanelProps`):`maxConditions?: number`、`labels?: Partial<DataTableFilterPanelLabels>`。

- **`maxConditions`**:計算 condition leaf 總數。flat = `tree.children.length`;nested = 所有 `group.children.length` 加總。未傳 = unlimited;有限值先 `floor` 並 clamp 至 ≥ 0,非有限非法值(NaN / -Infinity)fail closed 為 0。到 cap 後 initial-mount auto row、flat add、nested group 內 add、root add group、cell prefill 五條路徑全部拒絕,add CTA 保留於原位置但 disabled(group creation 本身帶 1 個 condition，故消耗 1 容量),刪除後立即恢復新增;prefill 即使被拒仍呼叫 `onPrefillConsumed`，避免同一 request 重試迴圈。Controlled `value` 已超 cap 時**不裁資料**，只停用後續新增。
- **`labels`**:跟 `DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS` shallow + nested maps deep merge(只給要換的鍵)。所有 panel-owned 可見文字與 accessible name 都經它:panel chrome、where / and / or(中文預設「當 / 且 / 或」)、欄位/operator/value placeholder 與 accessible name、刪除/新增/移除、multi-select 子 picker 的 trigger / empty 文案、PeoplePicker 的 trigger / search / empty 文案，以及 operator / relative-date group / option label maps。Panel dispatch 必須把這些子 picker 文案完整下傳，不能漏回 Combobox / PeoplePicker 的獨立 zh-TW defaults。Column header / option label 由 consumer 的 `ColumnDef` 提供，不由 panel 翻譯。每個字的來源 = `labels` → I18nProvider `data-table-filter-panel.<鍵>`(chrome 的鍵名 = 介面鍵名)→ 預設中文(`../../lib/i18n/README.md`「Fallback chain」);運算子與相對日期的鍵名、預設字與優先序住 `filter-operators.spec.md`「9. 換字與英文用字」。排序面板的同一種 `labels` 見本檔「Multi-sort header」列的字串那一句。

### 二、求值策略

採 TanStack `globalFilter` + 自訂 `globalFilterFn(row, _, tree) => evaluateTree(tree, row.original, columns)`(`columns` = 交給表格的同一份欄定義;為什麼要傳見 `./filter-operators.spec.md`「條件沒帶日期欄位時」與「8. 邊界案例」),**棄 `columnFilters`**(N 條同 column 不能 OR)。`evaluateTree` SSOT 在 `filter-tree.ts`。沒有生效條件時 `state.globalFilter` 交 `undefined`(`isFilterTreeActive(tree) ? tree : undefined`)、不交空的樹 —— 引擎看到有值,每次資料變動都把每一列過一遍篩選。日期條件的**比對精度**(`condition.datePrecision`,由 `meta.includeTime` 決定)與**週起始日**(`condition.weekStartsOn`)在 panel 建 condition 時就寫進條件裡,`evaluateTree` 照條件裡的值算,條件沒帶時才照傳進來的 `columns` 補;規則與預設住 `filter-operators.spec.md`「`date` / `datetime`」與「8. 邊界案例」。

### 三、Operator × ValueShape SSOT

`filter-operators.ts` 的 `OPERATOR_REGISTRY: Record<ColumnType, OperatorSpec[]>` 是唯一 truth。Panel 完全 data-driven:field 選 → load op set → 選 op → 由 `valueShape` dispatch picker(`data-table-filter-value-picker.tsx`,@internal;2026-07-14 file-size 拆檔自 panel)。`is_set` / `is_not_set` / `is_true` / `is_false`(`ValueShape='none'`)不渲 picker。

`ValueShape` 是 DataTable 篩選編輯器的封閉內部命名空間；其中 `text` 只表示以 `<Input>` 編輯篩選值，與 Button 等元件各自命名空間中的同名視覺 variant 無關，不可跨 namespace 合併或推導語意。

種類對到哪個輸入元件:`filter-operators.spec.md` 第 1 節。

### 四、UI canonical

- 第 1 row conjunction 是靜態 `where` label(中文預設「當」、And / Or 下拉與唯讀標籤「且 / 或」,英文字表 Where / And / Or;「當」= user 決策頁定,「且 / 或」= MUI X zhTW `filterPanelOperatorAnd` / `Or`(<https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/locales/zhTW.ts#L143-L144>)【AI 推導,證據收斂】),字對齊下方 Field value 起點 = 同一欄 And/Or 下拉框內的字線(左內距 `--field-bleed` = 框寬 + `--field-px` = 13;只用 `--field-px` 會漏掉下拉的框寬、差 1px;第 3 條起的唯讀 And / Or 同一顆標籤)。閘 `scripts/gates/browser/reading-context-invariant.mjs` G7「篩選面板字線」
- field 未選 → operator + value picker disabled;同 group 共用 conjunction(第 2 條 row 是唯一可改的 And/Or Select,改動連動整 group;第 3 條起唯讀顯示當前 conjunction — A6 canonical);預設根層 And、新加的群組 Or(`filter-tree.ts` `createEmptyFilterTree`、`data-table-filter-panel.tsx` `newGroup`)。**欄位、條件、值三格怎麼分寬**(使用者 2026-12-26:「更妥善的分配運算元、運算子等輸入框的寬度」,看過前後圖後說收;數字【AI 推導】):整個面板只有兩種排法。**沒有「介於」(值是兩個日期)時**:「且 / 或」80、欄位 160、條件 120,值拿剩下的。**有任何一條是「介於」時,整個面板一起換**(平常的寬放不下兩個日期):先讓「且 / 或」那一欄剛好放得下字(照當下語言兩個字裡寬的那個,中文 64、英文 77;每一列一樣寬),省下的給三格。值先拿放得下兩個日期的 246(「介於」的兩個日期都要看得完整;日期區間欄位的三段間距各 8),條件拿到 121(英文「is between」、多選的預設條件「含其中之一」,最少 116),還有剩的都給欄位、最寬 160;不夠時欄位先讓到 106(四個字),再讓條件,最後才縮值。每一條用同一組寬,上下對齊;換條件時整個面板只變一次,焦點留在條件那一格;「已設定」這種沒有值的,條件補滿。有「介於」時,中文的欄位 / 條件 / 值 = 面板 640:135 / 121 / 246(寬鬆密度 131 / 121 / 246);巢狀 760:160 / 121 / 253;最窄 560 與更窄的視窗:106 / 116 / 200(兩個日期、「含其中之一」放不下)。放不下的字(含時間的「介於」、七個字以上的欄位名;寬鬆密度六個字起)滑過看完整的。數字只住 `data-table-filter-group.tsx`「三格的寬」,閘同下面「工具面板的寬度」那支 (6)。同一組寬、值最寬的先例:Baserow([`filters.scss#L234-L239`](https://github.com/baserow/baserow/blob/1c5d857c367a880bfefa004b84a700bbddfd4763/web-frontend/modules/core/assets/scss/components/filters.scss#L234-L239))、NocoDB([`ColumnFilter.vue#L1712-L1733`](https://github.com/nocodb/nocodb/blob/bc2b98061d8add91b8d50e64b807368bce6c6857/packages/nc-gui/components/smartsheet/toolbar/ColumnFilter.vue#L1712-L1733))
- **巢狀群組的間距**(`mode="nested"`;歸到哪一條規則是【AI 推導】;下面三點由 `scripts/gates/browser/data-table-filter-group-spacing-invariant.mjs` 機械檢查,標準 / 寬鬆密度量像素):
  - 面板標題列 → 標題列底下第一個東西 = SurfaceBody 的上內距 = **`--layout-space-tight`**(標準密度 12 / 寬鬆密度 16),平鋪、巢狀、群組清光三種都一樣:條件列 / 群組是一串(`../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ③ 第 3 條:上下照預設 `tight`、不比縫窄;群組框有底色也照一串、不算一整塊)。**最後一排(「加入篩選器」那一排按鈕)→ 面板底 = SurfaceBody 的下內距 = 與上內距同值**(同檔規則 4 表第 4 列:element → 容器底);最後一筆 → 那一排也是 `tight` —— 每一筆上下的空間一樣。只由 body 這一層給,群組框不加外距(同檔規則 4「同一段距離只由一層給」)。依據:2026-11-14 下午 user 在對話裡說篩選條件第一個距頂應該對齊條件之間的距離(逐字見 layoutSpace 規則 2「一串同樣的條目」;問句,AI 評估同意)。
  - 群組框(`bg-muted` 圓角框,`data-table-filter-group.tsx` 的 `GroupBlock`):四邊內距 8、框內列距 8(條件 ↔ 條件、最後一條 → 「加入巢狀篩選」)—— 框裡四段(框頂到第一條、條件之間、最後一條到「加入巢狀篩選」、那一排到框底)都是 8,上下一樣【AI 推導 2026-11-14:對應 user 那句「不管是巢狀和非巢狀都是類似的概念？」;框裡的條件也是一串,縫 8 = 本元件定的值(同檔總原則 ③ 第 3 條「縫」元件規格優先)】。框外左邊的 Where / And / Or 標籤:上內距也是 8、佔一條條件列的高(`h-field-sm`)、字在裡面垂直置中 → **標籤字的中線 = 框內第一條條件的中線**【AI 推導 2026-11-18】,跟平鋪的條件列同一個排法(`../../patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」);由同一支閘的 M 段量。這幾個 8 是元件內部固定值,不跟密度(`layoutSpace.spec.md`「該用 token(縮放)vs 刻意固定」表右欄「元件自身刻意固定」)。
  - 群組 ↔ 群組 = SurfaceBody 的塊距 `--layout-space-tight`(`../../patterns/element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」公式 1:有底色、有圓角的獨立框之間必留間距)。
- **空狀態(兩態,G fix 2026-05-04 v2)**:initial mount 且 value 空且 `maxConditions` 尚有容量 → auto-add 1 條空 condition row(field 未選 → operator / value 自動 disabled;讓 user 直接看到 row shape,不必先點 CTA;useRef gate 只 mount 一次);`maxConditions=0` 不 auto-add。這一列在面板第一次畫出來時就在,打開的焦點落在它的「篩選欄位」(`../Popover/popover.spec.md`「A11y 預設」開啟焦點);由欄選單帶入欄位時補的就是帶入的那一條,只送一次 `onChange`【AI 推導 2026-12-23;使用者 2026-12-23 授權照建議】。user 手動刪光 → 只顯 inline `+ 加篩選` CTA、不 re-add，尊重已明確執行的清空意圖
- **CTA 位置**:緊貼最後一條 row(**廢 SurfaceFooter**),條件與「加入」屬同一語境;root-level「加篩選 / 加入篩選器」用 `tertiary`(輕量但有邊界,符合 root-CTA 重量),group 內「加入巢狀篩選」才用 `text`(更輕,inline 於 group 內)
- **Trash / 刪除**:row 是 form-control row → text Button(non Inline Action,違 item-anatomy canonical)。**鍵盤刪掉一條後焦點**(篩選面板、排序面板同一條;順序的 owner = `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」):下一條的刪除鈕 → 上一條的 → 刪光 =「加篩選 / 加排序」;巢狀只在同一個群組裡接,群組刪光 = 那個群組的「加入巢狀篩選」;移除空群組 = 下一個群組(→ 上一個)的第一顆刪除鈕 →「加入篩選器」。篩選值的標籤 × 不是落點。不是使用者自己刪的(套用存好的檢視、產品改了條件)也照這個順序,但焦點原本在欄位上就落在那一條的欄位,不落在刪除鈕(使用者沒有要刪,再按一下會刪錯)
- **Header 恢復預設 / 清除全部**(篩選面板、排序面板 `DataTableSortManager`、欄位顯示面板 `DataTableColumnVisibilityPanel` 同一條;欄位顯示面板沒有「清除全部」):兩顆按鈕是兩件事、兩個位置。「恢復預設」= 回到**產品存的那一份**(篩選 `defaultValue` / 排序 `defaultSorting` / 欄位顯示 `defaultVisibility` + `defaultColumnOrder` —— 命名一律 `default` + 受控 prop 名;使用者存的檢視、管理員設的預設都住在 consumer 端);「清除全部」= 清掉全部條件(篩選回到 `createEmptyFilterTree(mode)`、排序回到 `[]`),「加篩選 / 加排序」那一排**靠最右**(左右兩端對齊,右緣貼 SurfaceBody 內距右緣)。拆成兩顆的依據 = user 2026-11-11 原話(逐字):「有可能消費端的排序是可以被儲存的，而重置與清除所有就是完全不同的意思，所以本來就要有兩個入口吧？這兩者本來就不同，且是否有重置本來就是消費端產品決定吧？因為儲存的排序是做在消費端，你確定一下是否如此」(AI 查證:對;這句談的是排序,篩選與欄位顯示面板併入同一條 =【AI 推導 2026-11-15】)。
  - **恢復預設**:標題列右側按鈕位、`RotateCcw` 圖示鈕、aria-label = `labels.resetToDefault`(「恢復預設」);`value` 與預設不同(deep equal)才出現,不傳預設 = 不出現。
  - **清除全部**:字 = `labels.clearAll`,`tertiary` variant `sm`(**user 2026-11-12 拍板**,逐字:「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」;與同一排左邊的「加篩選 / 加排序」同一種鈕;不加 danger —— 沒有確認步驟也可逐條加回)。要不要提供由 `clearable` 決定,預設 `true`(【AI 推導】一鍵清除是多條件下的常用動作;起因 user 2026-11-11 原話(逐字)「但我覺得排序面板可以多提供一個開關是用來決定是否顯示 clear 所有 sort的按鈕 該按鈕應該放在 add sort 那排然後直接靠在最右邊？」)。提供時**有條件列才出現**(篩選 `children.length > 0`;排序 `sorting.length > 0`),初次掛載自動加的那一列空條件也算(user 2026-11-12 照建議選「維持,有任何一列就出現」)。
  - **出現條件 = 按下去會改變東西**,**不以 callback 有無當渲染閘**(M23(f));沒東西可做時**隱藏**而非停用【AI 推導】:同欄位的清除 ×(`../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二);[MUI X v7](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/panel/filterPanel/GridFilterPanel.tsx#L289)、[Polaris v13](https://github.com/Shopify/polaris/blob/%40shopify/polaris%4013.9.5/polaris-react/src/components/Filters/components/FiltersBar/FiltersBar.tsx#L281-L282) 的一鍵清除也是有條件才渲染,[Ant Design 5](https://github.com/ant-design/ant-design/blob/5.24.0/components/table/hooks/useFilter/FilterDropdown.tsx#L496-L512) 是停用。
  - **按下後**【AI 推導】:兩顆都會隨自己的動作消失,握著焦點時焦點交給同一個面板的「加篩選 / 加排序」(停用時給 ×;欄位顯示面板沒有加條件鈕,直接給 ×),不掉到 `body`;面板內恆渲染一個 polite 區域播報結果(「已恢復預設篩選條件」「已清除全部篩選條件」「已恢復預設排序」「已清除全部排序」「已恢復預設欄位顯示」,都經 `labels`),使用者再改任何一處就清空,下一次才唸得出來。實作 `lib/panel-bulk-action.tsx`(三個面板共用一支)。
  - **欄位顯示面板的「恢復預設」還原這個面板改得動的全部 = 顯示 / 隱藏 + 順序**(【AI 推導 2026-11-15】;起因 user 2026-11-15 問句,逐字:「我們的面板元件本身就包含可以 drag 拖拉順序的功能，所以預設本來就應該還原排序才合理吧？至於到底要不要多一個開關可以讓消費者選擇不還原排序，這部分我不確定，你自己研究評估，看到底根據我們的情境與元件特性怎樣比較世界級」)。**不加**「不還原順序」開關、也不按項目拆成幾顆:「恢復預設」在三個面板都是回到產品存的那一份,「顯示全部」另有一顆(底部)。
  - **欄位顯示面板的預設與「一樣」怎麼算**:預設顯示 = `defaultVisibility`,沒傳 = 全部顯示;預設順序 = `defaultColumnOrder`(面板沒列的 id 略過、沒寫到的欄照 `columns` 順序接後面),沒傳 = `columns` 定義順序、鎖定欄排最前(有分組時在自己那一層排最前,組裡的欄不離開自己那一組【AI 推導】);兩個都不傳 = 按鈕不出現。「一樣」= 面板列出的每一欄(含鎖定欄)顯示 / 隱藏與順序都相同,沒寫 = 顯示(`{}` 與 `{ a: true }` 一樣)【AI 推導 2026-11-15】。還原只換面板那幾欄的位置,面板沒列的 id(例:選取欄)留原位。
  - **× 恆渲染**,關閉走 PopoverClose、`onClose` 只是通知 —— 面板必須放在 `<Popover>` 裡(M23(f))。閘 `scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs`。
- **欄位顯示面板的固定零件**(`DataTableColumnVisibilityPanel`;照 M23(f),【AI 推導 2026-11-15】;起因 user 問句,逐字:「“是我寫範例時漏接了”為何可以漏接？這幾個面板不都是有很多地方是固定設計的「元件」嗎」):標題列(恢復預設 / ×)、搜尋、可拖曳排序的欄位列(鎖定欄除外;有標頭分組時照組列 → `data-table-header.spec.md`「欄位顯示面板照組列」;清單 = `SortableList` + `SortableListItem`,`../SortableList/sortable-list.spec.md`)、底部顯示全部 / 全部隱藏 —— 恆渲染,不以傳不傳某個參數當功能閘(恢復預設的出現條件見上一列)。搜尋不到欄位時,清單位置放一列「沒有符合的欄位」,讀屏念同一句,搜尋框與底部按鈕照舊(寫法照選單沒有結果 → `../SelectMenu/select-menu.spec.md`「Empty state」;這句字是【AI 推導】)。比對時去掉頭尾空白、不分大小寫,同選單的搜尋。閘 `scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs`。
  - **順序與鎖定**:`columnOrder` + `onColumnOrderChange` 必填(順序怎麼存只有產品能做,沒有內建 fallback);`columnOrder` 沒寫到的面板欄照 `columns` 接在後面,`[]` = 照 `columns` —— 從 `[]` 開始也拖得動。每一列不加「更多」鈕,也不加上移 / 下移的選單(user 2026-12-23,看過三種做法的圖:加鈕那張「我不要改成這樣，這樣太亂了」,最後「選甲」,甲 = 維持只用拖曳與鍵盤拖曳)。`lockedIds` 選填(哪幾欄鎖是資料),只管這個面板;欄名的 ⌄ 選單列不列「隱藏欄位」照欄定義的 `enableHiding`,兩處都不讓人收起就兩個都給(範例:展示「標頭分組」的「客戶」)。
  - **底部「顯示全部 / 全部隱藏」**只改顯示 / 隱藏、不碰順序;鎖定欄恆顯示(產品把鎖定欄設成隱藏時,按下去會變成顯示);按下後同一個 polite 區域唸「已顯示全部欄位」/「已隱藏全部欄位」,使用者再改任何一處就清空(【AI 推導 2026-11-21】:這顆按下去不消失、只把字換成相反的動作,焦點留在它身上,讀屏不一定唸出聚焦中按鈕換了的名字)。
  - **面板上的字**經 `labels?: Partial<DataTableColumnVisibilityPanelLabels>` 換,用法同排序面板(只給要換的鍵、其餘淺合併 `DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS`;沒給的鍵看 I18nProvider `data-table-column-visibility-panel`)。鍵 = `title`、`searchPlaceholder` / `searchAriaLabel`、`resetToDefault` / `resetToDefaultDone`、`showAll` / `hideAll` / `showAllDone` / `hideAllDone`、每一列的 `dragToReorder` 與 `hideColumn` / `showColumn`、組名那一列的 `hideGroup` / `showGroup`、搜尋不到時的 `emptyText`。**每一列的字後面接欄名**(「拖曳重排 單價」「隱藏此欄 單價」;組裡的欄連組名,「隱藏此欄 本季 目標」),排序面板的把手、刪除鈕與篩選面板的刪除鈕同一條:一排同名,讀屏聽不出是哪一列(`../SortableList/sortable-list.spec.md` `dragHandleLabel`「一排同名分不出哪一列時帶名稱」)。名字由元件接,鍵照舊是字串;**自訂的字(`labels` 或 I18nProvider)後面也會接欄名**,所以自訂的字只寫動作、不寫欄名,不然會念兩次;篩選條件還沒選欄位時不接。刪除鈕滑過的提示跟名字是同一句(`../Button/button.spec.md`「名稱與 tooltip」),也帶欄名。接欄名這一整條是【AI 推導】。不在 `labels` 裡的三種:欄名(`columns` 的 label)、× 的讀屏名稱(`../Popover/popover.spec.md`「A11y 預設」)、拖曳把手的讀屏操作說明與播報句(全 DS 共用的 `../../lib/drag-announcements.ts`,經 I18nProvider `drag-announcements` 換)。閘同上 (5b)。
- **工具面板的寬度**(三個面板 `DataTableSortManager` / `DataTableFilterPanel` / `DataTableColumnVisibilityPanel`;2026-11-15):產品改寬走 **`width` / `minWidth` / `maxWidth`**(數字 = px,共用 `lib/panel-width.ts`),不走 className(className 仍可蓋預設寬,但不是正式管道,也不帶下限)。user 2026-11-11 原話、參數名與「`minWidth` 只能把元件自己的下限往上拉」(DropdownMenu / SelectMenu 同一套)住 `../../../ds-canonical/references/props-naming.md`「尺寸參數」。規則:
  - **預設寬**:排序 30rem、篩選 640 / 巢狀 760、欄位顯示撐滿外層 `PopoverContent`(DS 範例給 `w-72` = 18rem)。
  - **視窗夾限恆在**:寬、上限、下限都夾在 `min(…, 100vw − 2rem)`(`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`)—— 桌機把視窗縮窄時三個面板與 × 都在畫面內。
  - **下限**(【AI 推導 2026-11-15】從列的組成推出來,各元件常數旁有算式):排序 25rem、篩選 35rem(巢狀 + 120px)、欄位顯示 15.5rem。`width` 比下限窄 → 照下限畫(開發模式 `console.warn`);`maxWidth` 壓不過下限(CSS `min-width` 勝 `max-width`);視窗比下限窄時(桌機把視窗縮窄;不為手機另做)視窗夾限優先(這時篩選面板照上面「欄位、條件、值三格怎麼分寬」同一套順序讓:「且 / 或」先縮到剛好放得下字,欄位再讓到 106,條件再讓到 116,值留在下限時的 126,還不夠才左右捲,**捲的只有條件那幾列(平鋪、巢狀都是);標題列與「加篩選 / 清除全部」那一排固定不動,照面板寬對齊**(user 2026-12-29 指定);這時鍵盤停到的控件會捲進來、連同焦點框看得完整,滑鼠點不會讓整排左右跳【AI 推導 2026-12-27】;有「介於」時每一列停在下限時的列寬)。
  - **篩選面板巢狀**:`width` 是平面寬,巢狀自動 + 120px(= 預設 760 − 640);`minWidth` / `maxWidth` 是整個面板的邊界,不加差額。
  - **欄位顯示面板**:傳了 `width`,外層 `PopoverContent` 要用 `width="hug"`(同排序 / 篩選面板;否則被外層的 18rem 裁掉)。
  給有型別的數字參數,同 AG Grid 工具面板的 `width` / `minWidth` / `maxWidth`([`iSideBar.ts#L24-L42`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/interfaces/iSideBar.ts#L24-L42))。閘 `scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs` (6)(量面板根元素寬、375px 在視窗內、下限寬裡沒有元素凸出)。
- **Relative date 群組**:`DATE_RELATIVE_GROUPS` Past / Current / Future,走 `<Select groups>`
- **Readable secondary copy**:`where`(「當」)/ 第 3 列起 conjunction 與 field placeholder 用 `fg-secondary`，在 `surface` / nested `muted` 背景維持 WCAG AA 正文對比；不可退回只適合弱化 icon / 非正文 metadata 的 `fg-muted`。
- Trigger button checked(`aria-pressed`):`value` 有 ≥ 1 active condition → on(語意:資料被篩,獨立於 refresh)

### 五、Filterable column 判定

| 條件 | 是否出現 |
|------|---------|
| Display column(無 `accessorKey`)| ❌ 慣例排除 — 判定實際只看 `meta.type`(display column 不設 type 即不出現;非 TanStack 機械限制,設了 type 仍會列入)|
| Accessor + 有 `meta.type` | ✅ 預設 |
| Accessor + `meta.filterable: false`(或 `enableColumnFilter: false`)| ❌ opt-out,⌄ 選單的「依此欄篩選」一起收起 |
| Accessor + 無 `meta.type` | ❌ 無 type 無法決定 op set |

**Composite column**(兩 field 合一欄):資料 atomic + render composite:篩選、排序只對單一欄位成立,合成欄只負責顯示。要 filter 細顆粒 → 拆 atomic column,不在 panel 另設 composite-filter 機制。

### 六、L4 禁止事項

- ❌ 同 group 混 AND / OR(boolean ambiguity);❌ 動態切換 `mode`(會丟 group 結構,mount 後鎖死)
- ❌ Drag handle reorder filter(filter 順序不改變 boolean expression 的求值結果，提供 reorder 只會產生虛假 affordance)

## L4 Inline Edit / Nested rows / Row drag(2026-05-04)

### Inline create row(表格底部「+ 新增」列)— 只定義 idle 態(2026-07-08 WM 戰役 codify,原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)

**點擊後的編輯內容 consumer 自組**(常被客製,不 canonical 化、不加 DS API):TanStack headless 無此 feature(https://tanstack.com/table/v8/docs/guide/custom-features)、AG Grid 無內建(官方 blog 教 pinned row DIY:https://blog.ag-grid.com/add-new-rows-using-a-pinned-row-at-the-top-of-the-grid/)。**可定義的只有尚未點擊的 idle 列**,幾何全消費既有 token(零新值):
- **高度** = 這張表的標準列高 `dataTableStandardRowHeight(size, standardRowHeight)`(與 data row 精確同高 — 上方「三區等高」延伸到此列;沒傳 x = `--table-row-{size}`,第四節「產品自組的同高列」)
- **左 padding** = `--table-cell-px`,「+ icon + 文字」對齊**第一資料欄**內容起點(啟 selection / drag 系統欄時同樣對齊第一資料欄,新增列的文字才會跟上方資料同一條左緣)
- **Typography** = cell 同字級(`fieldDisplayTextClass(size)`)+ `text-fg-muted`(placeholder 語感);Plus icon 同 `fg-muted`
- **Hover** = 整列 `neutral-hover` + cursor-pointer,**整列可點**(hit-target 對齊 L2「整 cell 區可點擊」)
- **點擊 → inline**(不強制開 dialog;欄位複雜的 create 另走 Dialog 可並存);建議行為(非契約):Enter 提交後保持編輯態連續新增(連續建立多筆時不必每次重新點開)、Esc 還原 idle 列
- **拒絕**:全寬 dashed 按鈕(表單語境 idiom,dashed 不在 DS 視覺語言);idle 列是 row 形(跟資料列同一個形狀,讀起來是「下一列」而不是另一個控件)
- **主人規格點名・產品可讀**(讀來對齊、不可覆寫):`--table-row-sm` / `--table-row-md` / `--table-row-lg`(列高 3 顆)、`--table-cell-px`(儲存格左右內距)。產品自組的「+ 新增」列讀這 4 顆,才會跟上方資料列同高、同一條左緣。表格其他的值(`--table-cell-py`、`--table-cell-hover-outline-color` 等)產品不讀。依據:user 2026-11-10 token 第 4 題「4甲」(拿來對齊的值要主人規格點名才可讀,第一批只有這 4 顆)。分類表 `../../tokens/token-registry.json` 該列 `product: "read"` 與本段一致,閘 `scripts/gates/static/token-creation-invariant.mjs` C7 比對兩邊。

### Inline Edit — per-column opt-in

`columnDef.meta.editable: boolean | (row) => boolean`(`true` / fn-true 才開)。怎麼送出與結束看編輯器:
- **單行輸入**:Enter 或 blur = 結束編輯,有改才送出(`onCellCommit(rowId, colId, value)`),Esc = 取消。**換行欄**(標了 `meta.wrap: true` 的 string / title 欄,編輯器是 `Textarea`):Enter 換行、`Cmd/Ctrl+Enter` 或 blur 結束編輯、有改才送出,Esc = 取消。進編輯時游標在字的最後,換行欄跟單行一樣;用鍵盤進編輯、看不到那一行就捲出來,用滑鼠點進來的不捲,打字才捲到游標【AI 推導 2026-12-28】(`../InlineEdit/inline-edit.spec.md`「A11y 預設」進 edit 同一條)。
- **編輯中開、關分頁 / 列拖曳 / 欄位重排 → 先照舊的畫,編輯結束再換**(2026-12-26,`lib/use-held-while-editing.ts`):這三種會讓整張表重新掛上,當場換打到一半的字就不見、存成錯的值。沒有在編輯時當場換;換完鍵盤焦點留在同一筆的同一顆,在分頁列上的也留在同一顆(那一頁不在了 → 目前頁);那一筆在別頁、那一顆跟著收掉(關掉分頁、拖曳把手)才退到表格。
- **正在編輯的那一列或那一欄不在表格裡了 = 取消編輯**【AI 推導 2026-12-28】(產品刪掉、篩掉、換頁、藏欄;捲出畫面不算):打到一半的字不送出,方向鍵、`Ctrl/Cmd+A` 馬上能用;那一列之後回來,編輯框不自己打開、不搶焦點。焦點去哪照下方「編輯結束後焦點」。閘 `scripts/gates/browser/data-table-click-outside-invariant.mjs` E-row-gone-ends-edit、E-column-gone、E-gone-to-sheet。
- **編輯到一半,那一格變成不能改 = 當場取消編輯**【AI 判斷 2026-12-28】(那一列鎖住、整欄或整張表變唯讀;看 `meta.editable`,每次資料或欄換了就重看):跟按 `Esc` 一樣,打到一半的字放棄、不替人送出,開著的名單或月曆收起,焦點照下方「編輯結束後焦點」。已經送出的(多選每勾一下、時間每選一欄)留著,所以存檔中不要把連續勾選的那一格設成不能改,名單會跟著收掉。能改了也不自己打開。同閘 E-locked-drops-draft-*。
- **沒有改就離開**(打字的格:文字、換行、網址、可開啟的文字、數字、金額)【AI 推導 2026-12-26】:照樣離開編輯、還原選取,只是不呼叫 `onCellCommit`。改了又改回來也算沒有改。編輯中外面換了這一格的值怎麼辦 → `../InlineEdit/inline-edit.spec.md`「編輯中外面換了值」。
- **浮層型**(date / select / multiSelect / person / multiPerson / 時間):值在選的那一下已經送出,浮層收起 = 結束編輯(`./cell-registry.tsx` `dismissOnClose`:`onOpenChange(false)` → `onCancel`)。只選一次的(date / select / person)選了就收起,日期加時間(`meta.includeTime`)例外:按「確定」才送出並收起;要選好幾下的(multiSelect / multiPerson 連續勾選、時間的時與分)選了繼續編輯,浮層收起才結束。時間每選一欄就呼叫一次 `onCellCommit`(`../TimePicker/time-picker.spec.md`「驗證時機」),按「確定」「此刻」、點外面、`Esc`、`F2` 結束【AI 推導 2026-12-26】。DS 內建的這幾種不開 `clearable`;產品自己的 `renderEdit` 開了時,按 × 清完會收起的(單一值:date / select / person / 時間)= 結束編輯,跟選了一個值一樣;清完不收的(multiSelect / multiPerson)= 繼續編輯。哪些清完收起 → `../Field/field-interaction.spec.md`「點欄位開關浮層、清除 ×、打開時焦點去哪」二。
- **「click cell」只認落在格子 DOM 裡的點擊**(2026-11-26【AI 推導,工程修正】):格裡頭像的名片、多人格的「+N」浮出清單畫在 portal(body),上面的點擊照元件樹冒上來,不算點這一格 —— 不進編輯、試算表模式不搬格游標,名片照常動作。判準全 DS 共用 `../../lib/pointer-press.ts` `pressLandedInDom`(同 `../SelectMenu/select-menu.spec.md`「觸發欄位的開關只認按在觸發欄位 DOM 裡的 click」)。閘 `scripts/gates/browser/data-table-invariants.mjs` I42。

| ColumnType | Trigger | Edit mode |
|--|--|--|
| string | click cell | `<Input>` autoFocus |
| number / currency | click cell | `<NumberInput>` |
| date / time | click cell | `<DatePicker>` / `<TimePicker>` |
| select / multiSelect | click cell | `<Select>` / `<Combobox>`(select 欄有 `meta.getRowOptions` 時選單只列這一列可選的值,見「七、Column Type」依列可選項) |
| person / multiPerson | click cell | `<PeoplePicker variant="naked">`(選人 picker) |
| **boolean** | **整格切換並送出**;試算表模式點格裡空白處第一下只選格(下方「格的主要動作:整格是點擊範圍」) | `<Checkbox>` 無 mode 切換;`meta.control: 'switch'` 時 `<Switch>`(見「七、Column Type」布林欄的控件) |
| **url** | **滑過格 / 鍵盤聚焦時出現的 Pencil**(格裡其他地方開連結;空值 / 不是網址時 click cell;下方「Navigate-valued cell 通用類別」第 1、3 條) | `<Input>` —— 不是 LinkInput:LinkInput 進編輯時預設先顯示成連結,格子需要直接打字(第 4 條要求寫明的例外) |
| **title**(可開啟的文字欄,2026-11-29) | **同 url**(格裡其他地方開這一筆的詳情;沒有可開的目標時 click cell) | 同 string(`<Input>`;換行欄 `<Textarea>`);規則見下方「Navigate-valued cell 通用類別」的「可開啟的文字欄」 |

### 格的主要動作:整格是點擊範圍(2026-11-27)

**總原則**:格裡有一個「點了就做」的主要動作(網址格 = 開連結、布林格 = 切換值並送出)時,**整格都是它的點擊範圍**,滑過整格就有回饋(控件自己的滑過樣式 + 手形)。主要動作看格的內容、不看能不能編輯:唯讀網址格照樣開連結(下方第 1 條),唯讀布林格的值不能改,所以沒有。之後新的「點了做主要動作」的格照下面四條,只在上方 Inline Edit 表登記它的主要動作是什麼。
- **控件本身**(勾選框 / 開關 / 連結):任何模式一下就執行。
- **格裡空白處**:一般模式一下就執行;試算表模式(`spreadsheetMode`)第一下選格、已選的格再點一下執行(格已選中,之後每點一下都執行)。
- **沒有主要動作的格**(唯讀的布林格、不能編輯又沒有連結可開的網址格):沒有延伸區、沒有手形,點了沒有反應(試算表模式照「點任何格」只移格游標)【AI 推導】。點格即編輯的格另照上表 Trigger 欄。
- **選取欄(列勾選)**:一下就切換、不先選格,試算表的格游標也不動(「L2 Selection」整 cell 區可點那條)。
- **做法(一個機制)**:控件自己的 `::before` 鋪滿格(格本來就 `relative`)—— 點格 = 點控件(中鍵 / 右鍵 / 讀屏都是控件本身的行為),滑過格 = 滑過控件(`../../../ds-canonical/references/hit-area-canonical.md`「控件的懸停回饋形狀 ≡ 命中區」,格裡的控件那一欄)。網址格 = LinkInput `linkHitAreaFromHost`、布林格 = `./cell-registry.tsx` `BOOLEAN_CELL_STRETCH`(標記 `data-bool-stretch`);試算表沒選中的格帶 `data-dt-select-first`,`./data-table.css` 收起延伸區(只剩控件本身),選中後鋪滿。閘:`scripts/gates/browser/data-table-invariants.mjs` I33(試算表再點切換)/ I44(一般模式整格切換與滑過、試算表點控件 / 空白處、選取欄)、`scripts/gates/browser/data-table-link-cell-invariant.mjs` L10(網址格)。範例:DataTable 展示「開關與勾選框」、試算表模式看「就地編輯 + 試算表浮層」。
- **來源**:user 2026-11-27 原話(逐字,都是問句):「然後不管試算表與否，點擊布林編輯器都要能直接運作，」「不管有沒有選取格吧？這是本來就有的定義，對吧」「否則看起來會很像壞掉沒反應」;「但反正邏輯就是布林編輯元件所在的整格都可以 toggle,」「但到底要點一次還是點兩次本來就是按照試算表與否去區分而已」「我上面這樣說對嗎？」。AI 查證後判為合理、照提法實作;總原則的寫法與「主要動作看內容、不看能不能編輯」【AI 推導】。
- **範圍與出口(user 2026-11-30 已決,BL-104)**:布林格維持整格是點擊範圍,不依有沒有欄間線分流。user 原話(逐字):「我覺得就維持現狀，實際上 Airtable和notion就是跟我們一樣，我之前說過了 然後目前現狀我覺得可以接受，反正消費者若判斷情境不適合整格可以點擊那就使用自定義格並自行塞入元件」。所以:(1) **情境不適合整格時,用自訂格自己放公開的控件**(欄定義的 `cell` 渲染 `<Checkbox>` / `<Switch>`,不設 `meta.type: 'boolean'`;點擊範圍 = 控件本身,控件的讀屏名照「A11y 預設」格內控件的名字,依列命名);(2) **單一欄可編輯只要 `meta.editable`,不必開 `inlineEdit`** —— 布林格能不能切換只看 `meta.editable`,`inlineEdit` 只決定畫不畫欄間線(見「Header vs Body 的視覺區隔」)。
- **依據**:DS 內部同一套「點格空白 = 這格的主要動作」本來就有(網址格,下方第 1 條);產品行為是 user 實際觀察到的,沒有一手文件寫明。**分歧(照實寫)**:查到的一手文件都只寫控件會切換,沒有一家依格線分流 —— Airtable「Hover your mouse over your preferred cell and click the checkbox to select or unselect.」(https://support.airtable.com/docs/checkbox-field );AG Grid 只在勾選框本身掛點擊,格有焦點時按空白鍵才切換(https://github.com/ag-grid/ag-grid/blob/9a24add90b3f6327bc67ffb49a99479d007ea71a/packages/ag-grid-community/src/rendering/cellRenderers/checkboxCellRenderer.ts#L59-L87 );Google 試算表「Tip: To toggle a checkbox in a focused cell, press Spacebar.」(https://support.google.com/docs/answer/1632199 )。本 DS 試算表模式焦點在格上按空白鍵不切換(下方鍵盤段「焦點在**格**上時 Space 沒有規定,不加」)。

### Navigate-valued cell 通用類別(2026-07-08 記為 user 拍板 codify,來源不明:登記簿查無原話 —— 原 url 專屬條文升級;2026-10-13 第 1–3 條改寫)

**定義**:凡「值裡有導航 / 開啟目標」的型別(url、title(可開啟的文字欄,見本段末);未來 parent / email / file / relation 同類;LinkInput 只收網址,信箱不會變成它的連結,所以 email 型要自己畫連結,並在下面那三支登記「這一格有沒有可開的目標」),一律繼承下面四條 —— 新型別只在上表登記一行,禁逐型別重刻。表格裡的判斷只問 `./lib/navigate-valued.ts` 三支,`./data-table.tsx` 不寫 `colType === 'url'` / `'title'`【AI 推導】:`isNavigateValuedType`(是不是這一類)、`cellHasOpenTarget`(這一格此刻有沒有可開的目標)、`cellDrawsNavigateShell`(畫不畫「值 + 鉛筆」外殼)。後兩題答案不同:網址格沒有連結也畫外殼,title 沒有目標就不畫。
1. **點的規則**(上方「格的主要動作:整格是點擊範圍」的第一個實例;依據 user 2026-11-06 原話「照①乙②b」,回覆決策頁 n8;能不能編輯都一樣):**格裡鉛筆以外點了開連結**,滑過整格出網址底線 + 手形(滑過有變化的範圍 = 點擊範圍,`../../../ds-canonical/references/hit-area-canonical.md`「控件的懸停回饋形狀 ≡ 命中區」)。所以**有連結的網址格不是「點格即編輯」的格**:點格不進編輯,能編輯的格鉛筆 = 滑鼠唯一的編輯入口(第 3 條)。
   - **滑過的淺框跟著「能不能編輯」走,不跟「點了做什麼」走**:淺框 = 「這格可以編輯」(`../Field/field.spec.md` L4;user 2026-11-10 原話見 `../LinkInput/link-input.spec.md`「Link 狀態」)—— 能編輯的格出淺框,同時有網址底線 + 手形、鉛筆以外點了照樣開連結;不能編輯的格不出(同唯讀 LinkInput)。
   - **試算表模式第一下仍只選格**(不然沒辦法只選這一格去複製 / 框選):沒選中時只有網址文字是連結,選中後再點才整格開(能編輯的格也是開連結、不進編輯)。**沒有連結可開時**(空值 / 不是網址):可編輯的格照其他可編輯格(滑過淺框、點格進編輯,試算表再點一次進編輯;按著拖過字再放開是選字,不算點一下),不能編輯的格沒有反應【AI 推導,同一條 user 原則:框裡沒有連結時,最常用的就是填網址】。
   - 實作:`cell-registry.tsx` UrlCell 傳 `linkHitAreaFromHost`(延伸連結,`../LinkInput/link-input.spec.md`「Link 狀態」),`data-table.tsx` 用 LinkInput 的 `isLinkInputValueLinkable`(與畫不畫連結同一支判斷)把有連結的格排出點格即編輯。範例:「就地編輯」「就地編輯 + 試算表浮層」的網址欄,PRD-004(供應商網址由採購部維護)不能編輯。
2. **鍵盤**:一般模式下格本身**不是** Tab 停靠點(其他可編輯格是),鍵盤走格裡的連結(Enter 開)與 Pencil(進編輯)—— 同 LinkInput「外框本身不是 tab stop,鍵盤走 Pencil」(`../LinkInput/link-input.spec.md` A11y 段)。試算表模式格游標停在這格時 Enter / F2 = 焦點進到格裡的連結(不是進編輯),Tab 到 Pencil,F2 / Esc 回格導覽(下方鍵盤段)
3. **Pencil = Button `iconOnly` `variant="text"` `size="xs"`(24、無框)**,由 LinkInput 自己畫(`viewEditAction`),表格只管出現時機(`revealGroup: 'cell'`)與按下去做什麼(`onRequestEdit`);owner `../../patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」。**出現時機**:滑過格或鍵盤聚焦時才出現(`ItemSuffix hoverReveal hoverGroup="cell"`,瞬間出現不淡入),浮在字上、不讓位,被蓋住的字淡出,一格最多兩顆 —— `../../patterns/element-anatomy/row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」。鈕不擋冒泡(擋了別的浮層「點外面關閉」會失效,BL-214),格的點擊規則認鈕上的 `data-link-edit` 略過(`CELL_OWN_CLICK`)。演進:2026-10-13 前是 Button `xs iconOnly tertiary`(24px 有框;出自 05ad90c3 2026-05-04,沒有寫理由)→ 2026-10-13 改成行內小按鈕 `ItemInlineAction`(16、無框)→ 2026-10-28 user 選乙'(原話「Q4用乙'」,24 無框;理由見 inline-action 實例表該列)。世界級對照 → `../LinkInput/link-input.spec.md`「Link 狀態」。
4. **edit 觸發後 = 一般 field 行為契約**:Pencil 只負責「進入 edit」一步;進入後 autoFocus 進輸入、Esc 取消、Enter/blur commit、驗證時機、focus 樣式全部回歸 field-controls edit-mode canonical,與其他型別 cell edit 零特例。編輯器與表單裡的控件不同時(例:url 用 plain `<Input>`、不用 LinkInput),**必在上表該行寫明例外與理由**,禁只留 code 註解。

**可開啟的文字欄(`type: 'title'` + `meta.onRowOpen(row)` / `meta.getRowHref(row)`;user 2026-11-27 定案(原話(逐字)「就是要跟網址欄同一套，只是因為詳情都是內部連結，所以標題預設是foreground顏色,hover才會變成link的顏色」),2026-11-29 實作)**:值是一段文字、點了開該筆詳情的欄(例:任務標題)= **與網址欄同一套**,第 1–4 條全繼承;**因詳情是內部連結,標題靜止為 foreground 字色(`text-foreground`)、滑過才換 hover 藍**(`text-primary-hover`,`../../tokens/color/color.spec.md`「連結 hover = 換色」;user 2026-12-23「這種連結類型滑上去不是應該全部都是 hover藍嗎？為何會漂移？？？root cause??」,BL-882)。**這是消費者依情境選用的欄型別(opt-in),DS 不設成標題欄的預設**(同日補充原話「第二點那個其實可能是根據消費者的情境才這樣做的吧？不見得所有產品的標題欄位都是希望可以被編輯或是被點擊欸」,問句、AI 判讀):沒選用的標題欄維持一般文字欄(string),可否編輯照既有 `meta.editable`。
  - **怎麼開**看給了哪一支(user 2026-11-29 深夜原話「為何不能另開新分頁？我覺得要可以吧？然後這個 title 型別的欄位的定義確保足夠通用齁？有確認就可以」,問句、協調者轉述)。詳情是站內的,所以開在同一分頁(網址欄外連才 `target="_blank"`):
    - **有 `meta.getRowHref(row)`**(站內路徑或 https;不是網址的值 = 沒有,同 LinkInput 判斷畫不畫連結那一支)= 真連結 `<a href>`,中鍵 / Cmd·Ctrl+點 / 右鍵「在新分頁開啟」照瀏覽器。同時有 `meta.onRowOpen(row)` 時,**一般左鍵**(沒按 Cmd / Ctrl / Shift / Alt)擋下預設導覽、改呼叫它(側板 / 對話框 / 站內導覽由產品做);沒有時左鍵照連結導覽。
    - **只有 `onRowOpen`** = 按鈕(讀屏「{標題} 按鈕」)。沒有網址,瀏覽器無從另開分頁;要能另開就給 `getRowHref`。
    - **這一列兩個目標都沒有,或這一格沒有字** = 跟文字欄一模一樣(可編輯時點格進編輯、是 Tab 停靠點;拖過字再放開、截斷、試算表的標記也同文字格)【AI 推導】。
    - **為什麼做成欄型別**:`url` 欄是外連、字一律連結色、沒有回呼;自訂 cell 要自己重做鉛筆、延伸點擊範圍與鍵盤。怎麼開與網址都由產品給,欄型不綁任何產品的詳情頁【AI 推導】。世界級同一做法:Polaris IndexTable 主連結是 `<a href>`、另有回呼 `onNavigation`(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/IndexTable/components/Row/Row.tsx#L164-L183 );修飾鍵條件同 React Aria `shouldClientNavigate`(https://github.com/adobe/react-spectrum/blob/aadf9e27c03df966bc8caa4ae1d8f06d894b2aa2/packages/react-aria/src/utils/openLink.tsx#L92-L103 )。
  - **畫法**:同一個 LinkInput 外殼與鉛筆(`../LinkInput/link-input.tsx` 內部參數 `viewOpenAction`;延伸點擊範圍、截斷提示與網址連結同一套),只是滑過**不畫底線**,跟網址連結分得開(user 2026-12-05 問「標題滑過時不加底線，這種欄位主要用在內部連結，所以會跟link input在視覺上有所區分吧？」,回覆「對,會有區分」並請其確認,user 回「1. 可以」;BL-259)。鉛筆讀屏名「編輯{這一格的名字}」(網址格是「編輯連結」)。
  - **換不換行由使用端決定**:預設一行截斷(同網址格),欄定義寫 `meta.wrap: true` 才換行(可開啟 / 不可開啟的格都一樣,`meta.maxLines` 截行數;網址欄不動)。有換行欄的表沒寫 `verticalAlign` 時照第一行規則靠上(上方「四、行高模式」;明寫 `"middle"` 照做置中,BL-428),換行格的鉛筆在第一行、編輯用多行框。user 原話(逐字):「d12, 我的意思是消費者要可以決定標題欄到底要換行還是不要吧？」「第二題我講錯了，標題欄位預設不換行，所以沒問題」(2026-12-04)。
  - **前置節點**(`meta.getRowStartContent(row)`,BL-201;回傳 null = 這一列沒有):標題字前面的節點(例:工作項的類型圖示),`ItemPrefix` + 間距 8 + 字,對第一行、不縮,尺寸 `ICON_SIZE[size]`(`../../patterns/element-anatomy/item-anatomy.spec.md`)。排法照 `../LinkInput/link-input.spec.md`「值的前綴圖示」;要不要畫只問 `./lib/navigate-valued.ts` `cellStartContent`;節點裡放什麼(類型方塊的規格)不在本條(待辦 BL-010)。標題欄另有:
    - **有可開的目標時畫在連結 / 按鈕裡面**(點它 = 開、滑過它 = 滑過連結);沒有目標時畫在文字格(Input / Textarea 的 `startContent`)的前置槽,點格照文字格。**只在顯示狀態畫**,編輯時不畫、字從原本節點的位置起(user 原話:「為何編輯時還會有前置圖示？？？？？」)。**顏色靠 CSS 繼承、不另設開關**:currentColor 的單色圖示跟著字色(靜止主文字色、滑過連結色),自帶顏色的圖 / 徽章照原樣(user 問「d11,如果圖示本身是有填上實色的才變？否則就是維持原本圖片的樣子？」,協調者提案即本句,user 回「2.預設換行，其他沒錯」)。
    - **讀屏名字** = 看得到的標題 + 節點的替代文字(`aria-labelledby` 依序串字、節點):節點有意義(例:類型是錯誤、任務)時自帶 `role="img"` + `aria-label`,念成「標題 錯誤」;純裝飾的 `aria-hidden`,只念標題。理由:有意義的非文字內容要有替代文字(WCAG 1.1.1,https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html ),名字以看得到的字開頭(WCAG 2.5.3,https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html )【AI 推導】。
  - **鍵盤**同第 2 條(連結的 Enter 有回呼時 = 呼叫回呼;按鈕 Enter / Space 都收),沒有可開目標的格照文字格進編輯。排序、篩選與文字欄同一組(上方排序表、`./filter-operators.ts`)。範例:DataTable 展示「可開啟的文字欄」、test-only「標題欄:字前的類型圖示」。閘:`scripts/gates/browser/data-table-link-cell-invariant.mjs` L12(怎麼開、字色、鉛筆、Tab、試算表第一下只選格、沒有目標的格)、L13(前置節點);打字狀態不畫的同族靜態閘 `scripts/tools/link-input-url-display-invariant.mjs`。

### 試算表模式(`spreadsheetMode`):點格、焦點框、區間色(2026-09-26)

| 情境 | 規則 | 依據 |
|---|---|---|
| **點任何格** | 格游標(藍框)移到被點的那一格 —— **唯讀格、開關格與連結格的空白處都一樣**,別格的選單、日期浮層開著時也是點一下就到(「點格」只認落在格子 DOM 裡的點擊,同上方「Inline Edit」段)。Shift+點 = 從起點延伸區間(藍框留在起點)。兩次點擊之間的文字不反白。選取欄(列勾選)不在本列:點了一下就切換、不先選格 | W3C APG grid 原文「In a grid, every cell contains a focusable element or is itself focusable, regardless of whether the cell content is editable or interactive.」([grid-pattern.html#L74](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L74));方向鍵本來就走得到唯讀格,滑鼠也要點得到 |
| **再點一次已選的格** | 點格即編輯的格 = 進編輯;有連結的 url 格 / 有可開目標的 title 格 = 開、不進編輯;可編輯的布林格 = 切換值並送出(之後每點一下都切換);唯讀格沒有可進的編輯,游標留在原格。**控件本身不必先選格**:勾選框 / 開關一下就切換、連結一下就開、鉛筆一下就進編輯,格游標也跟著移到那一格 | 上方「格的主要動作:整格是點擊範圍」與「Navigate-valued cell 通用類別」第 1 條 |
| **滑過樣式** | 淺框給可以編輯的格(含有連結的格;布林格除外,由控件自己表達,`../Field/field.spec.md` L4),手形給點格即編輯的格。有連結的 url 格、可編輯的布林格要**選中後**滑過整格才出自己的滑過樣式(網址底線 / 控件滑過色)+ 手形;沒選中時只有控件本身會 | 同上兩段(沒選中時延伸區收起) |
| **根節點與格游標只畫一個框** | 有格游標時,焦點框 = 那一格的 DS 焦點框(`focus-ring-inset`,2px `--ring` 往內),表格根節點**不畫**;此刻沒有格游標(例:按 Esc 清掉之後、勾選列模式)才由根節點畫同一種內描邊。滑鼠點格與鍵盤移動看到的是同一個框 | `ds-canonical/references/focus-canonical.md` A 類「DataTable 根」(框畫在被指到的那一項上、容器不畫)。AG Grid 同樣只在格上畫「cells use a border only to indicate focus」([_general.css#L409-L420](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_general.css#L409-L420))。框的粗細各家不同(AG Grid 1px、APG 3px 點線),2px 取自 DS 自己的焦點框幾何 |
| **區間格 × 列被滑過** | 區間格(`--primary-subtle`)在它那一列被滑過時**維持原色,淺深一致**;同一列的非區間格照常變 `--neutral-hover`,顏色與沒有區間的列相同。做法:含區間格的列被滑過時,滑過色不畫在列上、改畫在該列的非區間格上(`data-table.css`) | DS 既有三條:不新增 token(`../../tokens/token-system.spec.md`「判斷流程」)、彩色底不疊層(`../../tokens/color/color.spec.md`「疊層只用在「底」」)、`--primary-subtle` 被滑過從不換底。世界級**兩派都有,不是共識**:MUI X 選中格不變([GridRootStyles.ts#L142-L151](https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L142-L151)),AG Grid 讓列滑過透進區間([_grid-layout.css#L375-L392](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L375-L392)) |

- **焦點離開格線區時格游標框收起**,游標位置保留(2026-09-26【AI 推導】,方向來自 user 原話「一個藍色focus ring 就已經夠顯眼了」):格游標框只在焦點在格線區裡時畫 —— 表格根節點、某一格裡、或浮層編輯器。用鍵盤離開(Tab 到表頭控件或 Tab 出表格)時框收起,Tab / Shift+Tab 回來時原格重現;區間底色不受影響(選取不是焦點)。**滑鼠按在本表以外**(頁面空白、同一頁的另一張表、裝著本表的外層表格)時,游標與區間一起清掉(user 2026-12-23,看過「取消 / 留著」兩種的圖:「照你建議甲」,甲 = 取消)。AG Grid 同樣只在格(或格內)有焦點時畫框([_grid-layout.css#L281-L291](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L281-L291));試算表產品作用格常駐的做法未查證,不採。
- **格裡的控件自己畫焦點框時,格游標框不畫;格游標跟著鍵盤焦點走**(2026-10-21):Enter / F2 把焦點放進格裡的連結、鉛筆、勾選框之後,那個控件自己有 DS 焦點框,格游標框收起(`../../../ds-canonical/references/focus-canonical.md`「一個項目只有一個指示器」)。判準是瀏覽器**真的替那個控件畫框**(`:focus-visible`):滑鼠點勾選框時控件不畫框,格游標框照留,仍只有一個。按 Tab 走到別一格的控件時,**格游標跟著移到那一格**(只認鍵盤來的焦點;編輯中、勾選欄不動),之後 F2 / Esc 回格導覽就停在那一格 —— W3C APG grid 原文 "Tab: Moves focus to the next widget in the grid"(https://www.w3.org/WAI/ARIA/apg/patterns/grid/ )。實作:圖層根節點上的標記(`data-table-interaction-layer.tsx` `useCellControlFocusMark`)+ `data-table.css`;不寫成掛在表格根節點的 `:has()`(整張表重算樣式,`data-table-scroll-performance.spec.md` 六之三)。整張表只留一個 Tab 停靠點(APG 的 roving tabindex)仍是 future tier(下方「Focus」)。
- **Esc**:未編輯時清掉格游標與區間;焦點留在表格上,焦點框改由根節點畫。表格放在 Dialog / Sheet 裡時,格游標、列選取、格內模式、格編輯、拖曳各算一層:一下只收一層、浮層不關(格游標與列選取只認焦點在表格根節點上;焦點在勾選框或捲動區時,`Esc` 先關對話框,見「A11y 預設」),規則與各層的宣告處住 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」〔UD-U1021-28〕。**格游標這一層的宣告條件 = 游標格此刻畫得出來**:游標所在的列被篩掉 / 換頁 / 刪掉、或游標所在的**欄被隱藏**,游標就清掉、這一層跟著消失。
- **機械閘**:`scripts/gates/browser/data-table-invariants.mjs` I31(區間格)、I32(只畫一個框、焦點離開與回來)、I33(點任何格、再點一次)、I42(portal 上的點擊);`scripts/gates/browser/data-table-link-cell-invariant.mjs`(連結格的點擊區、鍵盤進出、L8 焦點框四邊、L9 格內控件與格游標框);`scripts/gates/browser/data-table-click-outside-invariant.mjs`(按在本表以外)。
- **來源**:user 2026-09-26 同意三條改法(原話「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」,待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` X35 / L7)。三條都只作用在 `spreadsheetMode`;預設模式與勾選列模式不變。

### Nested rows — forward TanStack

- 接法:`tableOptions={{ getSubRows, getRowCanExpand, state: { expanded }, onExpandedChange }}`
- Indent:`depth × var(--tree-indent-{sm,md,lg})` token SSOT(`tokens/uiSize/uiSize.css`,跨 TreeView)。Leaf placeholder:同層 sibling 有 expandable 時 leaf 也佔位
- Chevron:注入 first non-`__select__` content cell,rotate-90 展/收;旋轉吃原地展開那一檔 `disclosureIndicatorMotion`(與 TreeView 箭頭同一份;owner = `../../tokens/motion/motion.spec.md`「展開箭頭跟它打開的東西同步」)
- Click 分權:點 chevron 只展開 / 收合,所在的格(點格即編輯 / 試算表格游標)略過它(`data-table.tsx` `CELL_OWN_CLICK`);chevron 不擋冒泡,擋了別的浮層「點外面關閉」會失效(BL-214)。勾選父列不會連動子列(沒有這個選項)。chevron 疊在同一格的延伸點擊範圍之上(BL-258):第一欄是標題格、網址格或布林格時,延伸區鋪滿整格(上方「格的主要動作:整格是點擊範圍」),chevron 帶 `z-1`(`../../tokens/elevation/elevation.spec.md`「疊放順序」第 1 列)才點得到。**只把 chevron 疊上來、不縮延伸區**:縮排空白、字、字右邊的空白照樣開詳情;試算表模式選中的格同樣。閘 `scripts/gates/browser/data-table-link-cell-invariant.mjs` L14;範例 DataTable 展示「樹狀表 + 可開啟的標題欄:量測頁」(test-only)
- a11y:`aria-expanded` 套在展開 chevron `<button>`。**第幾層讀屏聽得到**【AI 推導 2026-12-27】(只靠縮排違反 WCAG 1.3.1,https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html ):
  - 一般樹狀表(根節點是 `table`):`table` 的列不准帶 `aria-level`(WAI-ARIA 1.2 `row`:「authors MUST NOT apply aria-expanded, aria-posinset, aria-setsize, and aria-level to a row that descends from a table or grid」,https://www.w3.org/TR/wai-aria-1.2/#row )→ 第 2 層以下的第一個內容格開頭放一個沒有字的圖(`role="img"` + 名字「第 2 層」,`labels.rowLevel`)。最上層不念,每列都念太吵。不放隱藏的字:複製、頁內搜尋會把它一起帶走;那個圖也不能被選取(`select-none`),帶格式的複製才不會帶到它。鍵盤、畫面不變
  - 試算表模式的樹狀表:根節點是 `treegrid`,列帶 `aria-level`(最上層 = 1),能展開的列另帶 `aria-expanded`;左右釘選面板裡同一列的每一段都帶。那裡本來就有方向鍵,不另外放圖
  - 一般樹狀表不宣稱 `treegrid`:它要求每一列、每一格都接得到焦點與方向鍵(https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/),跟著方向鍵一起做才行
- Visual interaction regression:`NestedRowsExpanderHoverState` 的 play 標記實際 chevron button；`visual-assertions.json` interaction 再由 Playwright 真 pointer hover 並 fail-closed 驗證唯一 target / trusted pointer hit，禁止只 dispatch synthetic hover event 假綠。

### Drag visual SSOT(2026-05-06 v14.5)

Row drag + column reorder + TreeView 共用 `lib/drag-visual.ts`:source `opacity-disabled` 半透(沿用既有 disabled 透明度 token 表示「這列正在被搬走」,不另開 token)+ DragOverlay ghost(外殼 = `lib/drag-visual.ts` 的 `dragGhostClass`,三處拖影同一串,值不在本檔重述;**不 dim**)+ 2px primary drop indicator(row 水平 / column 垂直,皆 `bg-primary` `h-0.5` 或 `w-0.5`)。Column 用 pseudo variant(`cloneElement` 不能加 child);row 用 absolute div(2026-05-06 v14.6)。

### Row drag(v3 已 ship)

公開參數(型別與逐項說明住 `data-table.tsx` 的參數註解):`enableRowDrag` 開列拖曳,放開後寫回 `onRowReorder(sourceId, targetId, 'before' | 'after')`(前後由被拖的列與目標列的視覺位置算,對齊 `arrayMove`);DS 不持 row order，因為資料排序與 persistence authority 都在 consumer。巢狀資料另有 `enableSubRowDrag`(子列也有把手)、`onRowMove(sourceId, targetId, 'before' | 'after' | 'inside')`(傳了 = 樹狀模式)、`canDropRow(sourceId, targetId, position)`(判斷回呼),見「樹狀搬移」;`getRowCanDrag(row)`、`getRowDragDisabledReason(row)`、`getRowName(row)`、`onRowDropRejected(sourceId, targetId)` 與寫回回呼的回傳值見「產品自己的規則」;`rowMoveActions` 見「點得到的替代路徑」。Library:@dnd-kit/core(v15.0 Path B 用 `useDraggable` + `useDroppable`,不用 `@dnd-kit/sortable`)。**必填 `getRowId`**(否則 dnd 用 row.index reorder 後錯位)。
- **Handle**:Button tertiary iconOnly xs(GripVertical)24px chip,**只有底色被覆寫成不透明的 `bg-surface-raised`,其餘一律照 Button 平常的 initial / hover / active 走**,不另加邊框或陰影(2026-05-12 user「我有叫你加 elevation 嗎」;2026-09-06 user 重申「其initial,hover,active狀態都是只改底色為bg-surface-raised,其餘不變,然後壓著那顆鈕的時候狀態應該是active吧？」)。不用 ItemInlineAction,因為它透明底、會跟表格框線疊在一起。dnd-kit 拖曳中恆送的 `aria-pressed` 必須在傳進 Button 前濾掉,否則 Button 把它當成 toggle 按下、變成藍底藍字。預設只有最上層的列有把手(`row.depth>0` 不顯 handle),`enableSubRowDrag` 開了子列也有(它只決定把手,子列本來就各自是落點)。讀屏名與停用提示經 `labels`(`DataTableLabels`)可換字。
  - **位置**:`position: fixed` 的浮層,置中在表格外框左緣、列中心,不佔欄寬。表格祖先帶 transform / translate / filter / contain 之類的屬性時(含 DS Dialog 的進場動畫、AppShell `portalContainer` 舞台),fixed 的基準會換成那個祖先,座標一律經 `../../lib/fixed-layer-origin.ts` 換算(量同一個 portal 目標裡的零尺寸探針、不量把手本身);試算表互動圖層(格游標框、滑過框、浮層編輯器)同一個換算。**有釘選欄時**,一列在左 / 中 / 右三區各畫一份,把手與拖曳(`useDraggable`、`useDroppable`)只掛在中間區那一份;釘選區不掛 dnd-kit(同 id 的 droppable 註冊兩份會蓋掉中間區那份,拖到頂邊就不會往上捲【AI 推導,工程修正】;閘 G2),只由父層同步來源半透明,它的列照樣能當落點。**旁邊的內容把表格推走時,把手跟著那一列**(指標沒動、也沒有捲動,例:表格上方多了一行提示)【AI 推導 2026-12-26】:只在把手畫著的時候看(`../../lib/watch-shift.ts`),捲動中與拖曳中把手藏著,不看。
  - **只在滑過時出現,鍵盤焦點不帶出**(滑過列或把手都算;2026-12-05 依 user 授權回到原本版本,逐字:「如果你查完還是覺得很矛盾，也可以直接按照最原本的版本，變回把手蓋在焦點框上，因為儘管你的建議在滑鼠hover時也會出現把手」):把手不在 Tab 順序(`tabIndex` 恆為 -1)、沒有鍵盤拖曳,鍵盤搬列走列尾 ⋯「上移 / 下移」(下方「點得到的替代路徑」)。DS 其他滑過才出現的元素聚焦時會出現,是因為它們自己可聚焦、可操作;把手不能,所以聚焦不顯示不是無障礙缺陷。滑過 + 鍵盤焦點在第一格控件(展開鈕 / 勾選框)時,把手蓋住那個焦點框的左緣 3px,user 接受(同上原話)。
  - **拖曳進行中所有把手都不顯示**(2026-09-06 user 提案):把手只為了讓人看得出「列能拖」,開始拖就不需要了,畫面回到 `lib/drag-visual.ts` 的來源半透明 + 落點線,與 TreeView 一致。
- **捲動與可視帶**(2026-09-10 user 原話「這樣的效果看起來好醜,drag button會直接被裁掉…jira在捲動table的時候會把drag button藏起來直到滑鼠再次滑到其他table row」)。閘:`scripts/gates/browser/data-table-handle-clip-invariant.mjs`(可視帶、位置換算)、`scripts/gates/browser/data-table-handle-position.mjs`(捲動即藏、不偏移)、`scripts/gates/browser/data-table-invariants.mjs` I32 步驟 6(互動圖層的換算)與 T10(鍵盤焦點不帶出)。
  - **捲動即藏、真實移動才顯**:任何捲動(body、釘選面板、頁面、resize)一發生,正在畫的把手**立即**隱藏(不跟列走),直到指標座標真的改變才依 hover 重新顯示(瞬間,不淡入)。瀏覽器捲動後用同一座標補發的滑鼠事件不算移動(否則把手會在 user 沒有意圖下換列)。實作:`data-table.tsx` `rowDragScrollLatch`。
  - **整顆放得進 body 可視帶才顯示**:可視帶 = 表身捲動盒的 client box 扣掉盒裡黏頂的表頭(不含水平捲軸;傳統 17px 捲軸下把手不得坐在捲軌上、也不得疊在表頭上)。24px 把手置中於列中心,上下任一邊超出可視帶就不顯示(部分露出的列沒有把手,捲進一點就有);把手永遠不出現在 body 可視帶之外。不用 `clip-path` 把把手切成殘片。**取捨**【AI 推導,非 user 拍板】:部分露出的列暫無指標把手,與 AG Grid 一致(把手畫在列內儲存格、隨列被裁,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/colDef.ts#L620-L628 );不改成列內專用欄。
- **Sort × Drag 互斥**:sort.length>0 → handle disabled+Tooltip。**產品說這一列不能搬**(`getRowCanDrag` 回 false;BL-316)同一種畫法:把手照樣滑過出現、停用(`aria-disabled`、半透明、不能拖起)、滑上去 Tooltip 說原因,讀屏名念同一句;原因 = `getRowDragDisabledReason(row)`(只問不能搬的列),不傳或回空字串 = `labels.rowDragDisabledReason`(預設「這一列無法移動」)。兩者同時成立時念這一列的原因(清除排序也不會讓它能搬)。
- **層級與並存**(BL-099):把手 portal 到表格旁的浮層宿主,層級 = `../../tokens/elevation/elevation.spec.md`「疊放順序」第 2 列(`z-20`):在表格內容之上、在並存遮罩(第 3 列)與並存本體之下;表格放在 Dialog / Sheet / AgentPanel 浮層裡時跟著那一層。**表格進入被浮層擋住的樹時把手收起** —— 觸控點列後沒有 pointerleave、列的滑過狀態留著,不收就是一顆點不到的按鈕。擋住有兩種寫法、兩種都認(`lib/overlay-coexistence.ts` 檔頭):並存浮層設原生 `inert`,一般模態對話框設 `aria-hidden="true"`【AI 推導,工程修正】。觸控上把手何時出現不另定,跟著 BL-006。閘:`scripts/gates/browser/data-table-handle-layer-invariant.mjs`、`scripts/gates/browser/data-table-invariants.mjs` T8。
- **Virtualization 整合**:預掛列數見 `data-table-scroll-performance.spec.md`;拖曳中照常量新掛上的列(只有被拖的那一列不量;2026-12-02 BL-175 撤掉 v3 的「drag 期 freeze `measureElement`」—— commit 7958dc63 原文「to stop transform vs measurement competition」,防的是當時 `useSortable` 套在每一列的 transform,v10 / v15 起列上沒有那個 transform,留著只讓拖曳中才捲進來的列照估計值排、高的列互相壓;【AI 推導,工程修正】;閘 I53)+ **拖曳中表身捲到哪裡就停在哪裡**(2026-12-17,【AI 推導,工程修正】:`DndContext` 的 `autoScroll` 關掉 dnd-kit 的版面位移補償 `layoutShiftCompensation` —— 它每次「被拖的節點出現」都把最近的捲動容器捲回那個節點拖起時的畫面位置,虛擬捲動下被拖的列捲出預掛範圍再回到範圍內就會把整個表身拉回去;拖影是 DragOverlay、來源列留在原位,拖起那一刻本來就沒有位移要補;自動捲動見下一條;閘 I53「捲動的位置沒有被拉回去」)+ `modifiers={[snapToCursorModifier]}`(ghost top-left 對齊 cursor,不鎖軸)。
- **拖到邊緣時自動捲動**(2026-12-25):指標進到邊緣 20% 以內開始捲,越靠邊越快,越過邊緣更快。上下從表頭下緣量起,黏住的表頭不算在範圍裡;拖著列停在表頭上照樣往上捲。拖欄只捲左右,列不動。外層頁面要捲時先捲外層。門檻、速度照 dnd-kit(`../../lib/drag-auto-scroll.ts`)。閘:`data-table-click-outside-invariant.mjs`(D)。
- **把手不表示「不能放」**(2026-09-06 user 逐字「本來就不需要invalid吧,我們不是就已經有引導的落點線了嗎？」):訊號在目標端 —— 不能放時就不出落點線、不出 `bg-drop-target`,起點不變色(`lib/drag-visual.ts` 沒有 invalid 態,TreeView / 欄位重排同樣)。Atlassian Pragmatic DnD 設計準則同向:「A background color change to communicate that dropping is possible should only be applied when a user can perform a drop operation.」(https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/documentation/constellation/08-design-guidelines/index.mdx )。
- **列拖曳的落點**(BL-177【AI 推導,工程修正】):列拖曳時,落點 = 指標底下、畫面上真的看得到的那一列;那一列是被拖的那一列、不是同一層的列,或指標底下根本不是這張表的列(表頭、表格外、蓋在表上的浮層)→ 沒有落點(不畫落點線、放開不重排)。要跨上層 / 放進某列底下傳 `onRowMove`(下一條)。實作問瀏覽器指標底下由上往下是哪些元素(`elementsFromPoint`),略過拖影(`DragOverlay` 的複製品與 dnd-kit 包在外面的定位層),取最上面那個元素所屬、屬於這張表的列(格子裡的表格也開了列拖曳時往上找到外層自己的列)。列界在小數像素時,瀏覽器可能同時命中兩列。先保留最上層的遮擋判斷,只有命中這張表的不同列時,才用兩列當下含 transform 的外框確認指標的縱座標在哪一列(含上緣、不含下緣)。**不讀 dnd-kit 量到的任何矩形**(定這條時列靠 transform 定位,它手上的列矩形全疊在最頂那一列;2026-12-14 起列改用 `top`,做法不變:那份矩形是量的當下的位置,列高一重量、位置一變就過期。`measuring` 維持預設 → `../../../ds-canonical/references/drag-canonical.md`「共同 invariant」第 5 條),沒有指標座標時才比同一層列的矩形;before / after 照舊只比列號。閘:`scripts/gates/browser/data-table-invariants.mjs` G1–G7(第一列、自動捲回頂、表頭、表格外、原位放開、一般落點、自動捲動後落點 = 指標底下那一列、列界前半像素與恰好在列界;原始碼規則式五個對照組)+ I53「拖曳中往下捲 / 往上捲:落點線所在的列 = 指標底下那一列」兩條(跟內容長、虛擬捲動的第一行夾具,拖曳中才捲進來的列量過之後指標底下恰好一列、落點線就在那一列;2026-12-02 第六輪)+ `scripts/tests/gates/browser/test-data-table-invariants.mjs` ㉕(注入範圍含第一行夾具)。
- **樹狀搬移**(BL-084;下游回報子任務要能拖到另一個任務底下;API 形狀【AI 推導】):傳 `onRowMove` = 樹狀模式,指標拖曳與列 ⋯ 選單都只呼叫它、不再呼叫 `onRowReorder`(那支維持 before / after)。落點列照上一條,只把「同一層」那道過濾換成下面的判斷;放在哪裡看指標在那一列的哪一段(`../TreeView/tree-view.tsx` `handleDragOver` 同一套):
  - **放得進去的列**:上 25% = 之前、中 50% = 放進去(`'inside'` = 成為它的最後一個子列)、下 25% = 之後。**放不進去的列**:上半 = 之前、下半 = 之後。
  - **展開著、底下有子列的列沒有「之後」**:那條落點線會畫在它與第一個子列之間、看起來像放進去(Atlassian 官方樹狀範例「// Don't allow 'reorder-after' on expanded items」,https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/documentation/examples/pieces/tree/tree-item.tsx )。所以放得進去時,下 25% 也算放進去;放不進去時,下半沒有落點。收合的列照一般算(有「之後」);拖著停在上面不會自動展開(TreeView 停 500ms 會),要放進去停在中間那一段。
  - **誰擋**:DS 只擋結構 —— 目標是來源自己或它的子孫(循環)、搬完位置不變(原位)。其餘問 `canDropRow(sourceId, targetId, position)`,不傳 = 結構合法就可以。擋下的位置不畫落點、放開不搬。**畫面**:放進去 = 整列 `dropIndicatorInside`(`../../lib/drag-visual.ts`,TreeView 同一支),之前 / 之後 = 原本的落點線。
  - 指標停在左 / 右釘選欄的格上 = 同一列,虛擬捲動到中段也照同一條。分段、子孫、原位、選單的「第幾個」換算住 `./lib/row-move.ts`(純函式,拖曳與選單共用)。閘 `scripts/gates/browser/data-table-invariants.mjs` TP(判定表)、T1–T4、T9。
- **產品自己的規則**(BL-257;做法【AI 推導】,名字的三重 test 見 `../../../ds-canonical/references/props-naming.md`「逐列函式」「列的搬移」):
  - (a) **這一列不能搬**:`getRowCanDrag(row)` 回 false → 把手與原因照上方「Sort × Drag 互斥」;**⋯ 選單的搬移項照列、每一項停用、帶同一句原因**(停用項照 `../DropdownMenu/dropdown-menu.spec.md`「停用項的原因」),這個原因先於排序中 / 已在最前 / 最後(那些換個時候就能搬,這一列換什麼時候都不能)。它照樣是別的列的落點。依據:user 2026-12-07 回 BL-316「可以照你建議，但是b其實也是可以在選單出現移動的選項同時 disable並在hover選原因吧？所以沒啥代價？」(前半句 = 核准推薦的 B:停用把手、帶原因;後半是問句,由協調者以既有規範回答,不升格成 user 拍板);手機點一下看原因 = 全 DS 共同,併 BL-006。
  - (b) **沒寫進去**:`onRowMove` / `onRowReorder` 回 `false`、Promise 解成 `false` 或被拒絕 → 播報念「未變更順序」、不念「已移動」。回 Promise 時結果出來才念,而且只念最新一趟:結果出來時表格已卸載、或使用者已經開始下一趟就不念,免得蓋掉此刻該聽到的播報(BL-296;`./lib/row-move.ts` `createRowWriteTrips`)。被拒絕的 Promise 照樣往外拋;畫面跟著產品的資料走。
  - (c) **放開被擋**:指標放開在這張表的列上、那裡不能放(判斷回呼不允許、自己的子孫、展開著的列下半又不能放進去;只傳 `onRowReorder` 時 = 別層的列)→ 呼叫 `onRowDropRejected(sourceId, targetId)`,讓產品說明原因。原位、表頭、表格外、按 Esc 取消不呼叫。
  - (d) **列名**:`getRowName(row)`,用在拖曳播報、選單搬移的播報與「移到…」;不傳 = `type: 'title'` 欄的值,都沒有 =「第 n 列」。閘 T11–T14(test-only「任務與子任務 × 搬移:產品規則(量測頁)」)。
- **點得到的替代路徑**(BL-084 + BL-029;WCAG 2.2 2.5.7 要拖曳有單指標、不需拖曳的替代,https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html ):每一列的 ⋯ 選單有「上移 / 下移」(同一層前一列之前 / 後一列之後),樹狀模式另有「移到…」。不把把手變成選單鈕【AI 決定】:把手只在滑過出現、不在 Tab 順序,鍵盤與觸控都到不了;Atlassian 設計準則也是「If the item already has a more actions (…) menu, put the move actions inside of the menu.」(網址同「把手不表示「不能放」」)。
  - **誰放 ⋯**:列沒有 `rowActions` → **DS 自動補一顆 ⋯**(「九、Row Actions」canonical 的 `Button text xs iconOnly` MoreVertical,讀屏名 `labels.rowMoreActions`),裡面只有搬移項。有 `rowActions` → 產品在自己的 ⋯ `DropdownMenuContent` 裡放公開元件 `DataTableRowMoveItems`(自己知道是哪一列);沒放 = 沒有替代路徑(DS 範例由閘 T0 擋)。
  - **放哪幾項、什麼順序** = `rowMoveActions`(BL-257 (e);自動補的 ⋯ 與 `DataTableRowMoveItems` 都照它):預設 `['up', 'down', 'move-to']`(「移到…」只在樹狀模式,只傳 `onRowReorder` 時略過);`[]` 或略過後一項不剩 = 都不放、DS 也不補 ⋯。只管選單,把手與指標拖曳照舊。**DS 不強制**,拿掉後這張表的點得到的替代路徑由產品自己負責【AI 依 `../TreeView/tree-view.spec.md`「消費端調整預設」推導,不是 user 對 DataTable 的決定】。**停用一律帶原因**(`disabledReason`):已在最前 / 最後、排序中、判斷回呼不允許、沒有可放的上層;`getRowCanDrag` 回 false 的列見「產品自己的規則」(a)。
  - **「移到…」對話框**【長相 AI 推導】:DS Dialog `height="hug"`,`DialogBody` 兩個 Field 一欄疊(同 `../Dialog/dialog.stories.tsx`「表單」),標題「移動「列名」」。「上層」= 可搜尋的 Select,只列判斷回呼允許放在它底下任一位置的上層:第一項「沒有上層」(= 最上層),其餘是列(排除自己與子孫,說明行 = 那一列自己的上層);預設目前的上層(不在清單裡時 = 清單第一項)。「位置」= Select:那個上層底下每個允許的位置(「X」之前 … 最後),預設最後。按鈕「取消 / 移動」,沒改變時「移動」停用。沒有列名時標題寫「移動列」、位置寫「第 n 個」、上層選項寫「第 n 列」(`labels.moveRowUnnamed`,n = 資料順序)。**換成 `onRowMove` 的三個參數**:前面還有列 → 那一列之前;最後 → 上層是列就 `inside`、最上層就最後一列之後(`./lib/row-move.ts` `rowMoveSlot`)。
  - **播報**:搬完念「已移動列『名』到『上層』底下，第 n 項，共 m 項」(換了上層才念上層;`../../lib/drag-announcements.ts` `movedToParent`),沒寫進去念「未變更順序」。閘 T0、T5–T7、T15。

## L5:分頁(Pagination,2026-07-06)

- **共用模式(原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:頁碼視覺的主人是獨立公開元件 `Pagination`(`../Pagination/pagination.spec.md`);DataTable 加 `pagination` prop 內建消費它 —— 內部接 TanStack 分頁列模型(v9 `createPaginatedRowModel()`,v8 名 `getPaginationRowModel()`),在表格下方畫分頁列。同 Ant Table(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L138 )與 Atlassian DynamicTable(`rowsPerPage`,https://cdn.jsdelivr.net/npm/@atlaskit/dynamic-table@19.3.8/dist/types/types.d.ts )的內建做法。
- **API**:`pagination?: boolean | DataTablePaginationOptions`。v1 = **client-side only**(全量 data 進來由 TanStack 切頁);server-side(`manualPagination` + 外部 total)列 v2。
  - `pageSize?`:**uncontrolled 初始值**,預設 20,取打開分頁那一刻的(執行中才打開也算;使用者選過的筆數,關掉分頁再打開照樣留著);之後由使用者操作「N 筆/頁」選單驅動、經 `onPageSizeChange` 回報,動態改這個欄位不生效(Pagination 元件的 `pageSize` 是 controlled,語意不同;controlled 需求列 v2)。依據:Ant Table 的 `pagination` 從 `false` 變成 `{ pageSize: 5 }` 當場就是 5 筆,寫 `defaultPageSize` 時,使用者改過的筆數關掉再打開也留著(實測 6.7.5,https://cdn.jsdelivr.net/npm/antd@6.7.5/es/table/hooks/usePagination.js );MUI X(https://cdn.jsdelivr.net/npm/@mui/x-data-grid@9.20.0/hooks/features/pagination/useGridPaginationModel.mjs )與 TanStack(https://cdn.jsdelivr.net/npm/@tanstack/table-core@9.3.7/dist/features/row-pagination/rowPaginationFeature.js )的筆數也跟開不開分頁分開存,開關不會重設
  - `pageSizeOptions?`:傳了才渲染「N 筆/頁」選單(Select sm);`showTotal?`:傳 true 才渲染 range 資訊(同 Ant 預設不顯示,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L61 )
  - `page?` / `defaultPage?` / `onPageChange?`:1-based,受控與非受控都可以;`defaultPage` 跟 `pageSize` 同一個時機取,使用者翻過的頁也留著
- **與虛擬滾動互斥**:啟用分頁 → `useVirtual` 強制關閉,兩者是互相替代的做法(分頁 = 每頁固定筆數主動換頁;虛擬滾動 = 連續滾動只渲可視列)。分頁時無虛擬化保護,建議 `pageSize ≤ 100`。
- **高度上限預設連動**:未顯式傳 `maxHeight` 時,啟用分頁預設 **`'none'` 沒有上限、自然高度**(hug 當前頁)——頁碼是分頁的唯一導覽通道,再疊 body 內捲動 = 雙重導覽(一頁 20 筆只露 10 筆);對齊 Ant Table 無預設高度罩、`scroll.y` 顯式選配慣例(`scroll` / `y` 預設皆為 `-`,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L143、#L306)。未分頁維持既有 `400`(px)預設;**顯式傳 maxHeight 一律尊重**(分頁 + 頁內捲動可並用)。
- **Selection 交互**:header checkbox「全選」= 當頁可見列(page-scoped,rows 即當頁);跨頁已選 ids 翻頁不清除;BulkActionBar 2-step「已選本頁 N → 選全部 M」語意與分頁天然契合(見 L2 段)。`aria-rowcount` = 全集筆數 + 標頭列數(沒有分組 = 1;非當頁,ARIA 規範),空表再 + 1(空狀態佔一列)。
- **分頁列(bar)規則**:
  - **bar 本體 SSOT 在 `<Pagination>` 完整形態**(2026-07-06 原記 user 拍板〔UD-J18〕,查無原話 —— 2026-12-19 改標 AI 推導,BL-269):range 資訊、「N 筆/頁」選單、「資訊左、操作右」都住 `../Pagination/pagination.spec.md`「完整形態」段 —— DataTable **只轉發 config + own TanStack state**(controlled 消費),不自拼分頁列。**禁止**:❌ 繞過 prop 在表格下方自行手排 standalone `<Pagination>`(間距/對齊/互斥全部走本段 canonical)。
  - **間距**:表格 → 分頁列、分頁列 → 容器底(Dialog / Sheet / Popover 主體等 `data-layout-body`)都是 `--layout-space-tight`;後面接不接 footer、表格撐不撐滿都一樣,不開例外(前者 = `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「跨範疇 functional 交互」;後者 = 同檔總原則「④ 收尾」的「表格區」;user 原話住同檔 ③、④ 的出處)。實作:分頁列自己標邊緣標記 `data-layout-region="control-row"`(有框區塊自己的控件列),容器自判住 `../../tokens/layoutSpace/layoutSpace.css`。閘 `scripts/gates/browser/layout-body-edges-invariant.mjs`(--selftest φ)。**上下外距寫在外層,不要寫在表格上**【AI 推導 2026-12-26】:表格與分頁列外面有一層包著,寫在表格上的 `mb-*` 有資料時落在表格與分頁列之間,沒資料、載入中時落在表格下方,資料一到下方的距離就變。外層替每個子元素寫下外距(`[&>*]:mb-4`)、表格又寫 `mb-6` 時,沒資料的下方是兩個裡大的那個,多 8px。
  - **分頁列的字**:`DataTablePaginationOptions` 的 `labels?: Partial<PaginationLabels>`(range 資訊與「N 筆/頁」兩段帶數字的字)、`prevAriaLabel?` / `nextAriaLabel?` 原樣轉發 `<Pagination>` 的同名參數;取值順序與預設照 `../Pagination/pagination.spec.md`「完整形態」與「A11y 預設」,不傳 = 畫面不變。閘 `scripts/tools/i18n-labels-override-invariant.mjs`(DT 列)
  - **對齊**:純頁碼形態**靠右**(shadcn `justify-end`,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/components/radix/data-table.mdx#L465 / Ant Table 預設 `bottomEnd`);完整形態由 Pagination 自帶 w-full justify-between
  - **`total` 數源** = `getPrePaginatedRowModel().rows.length`(filter 後全集)——**不是** selection all-mode 的 server-side 全集數 M(那由 consumer 自持,語意不同)。filter / data 縮小、目前這一頁不在了 → 同一次就畫還有資料的最後一頁,再用 `onPageChange` 告訴產品一次;不先畫一次空表,分頁列不重掛,焦點在分頁列上的留在原來那一顆(閘 F-table-page-back);暫時一筆都沒有(載入中、篩到 0 筆)不算,頁碼留著;`isEmpty` 時分頁列整條不渲染(Empty 已渲染),第一次載入、還沒有資料列時也不渲染(筆數還不知道);分頁列出現、收掉時表格不重掛,外面排的間距也不變(2026-12-26);收掉那一刻焦點在分頁列裡(或在「N 筆/頁」打開的清單裡)→ 交給表格本身,不掉到 `body`(BL-1358;`./data-table-removal-focus.ts`,閘 F-table-pager-gone),焦點在別處不搶

## Overlay + cell error SSOT(Phase 9)

**Overlay**:hover 框、格游標與編輯器畫在一層 viewport `position:fixed inset:0` 的 layer 上,不佔格子的版面;位置 = `getBoundingClientRect()` 的 float coords,no rounding。框畫著時,格子被旁邊的內容推走或欄寬改變,框跟著那一格(`../../lib/watch-shift.ts`)【AI 推導 2026-12-26】。由下往上:hover ring 1px `--border-hover`(`outline outline-offset:-1px`)→ selected ring(格游標)= DS 焦點框 `focus-ring-inset`(2px `--ring` 往內,只掛 class 不寫值;見「試算表模式」段)→ active editor host(opaque `<div>` z 3,cell 保持 view 態)。區間只用 cell-bg `--primary-subtle`(`[data-range-cell]`)標示、不畫外框:底色已足以標示範圍。**Viewport clip**:hover / selected ring 按所在的 body panel(`data-datatable-panel="left|center|right"`)裁切,不畫出 pin boundary(`getCellGeometry()` + `<ClipMask>`);active editor host **不 clip**，因為 editor 必能越過 cell paint layer 接收互動。

**Cell errors**:`cellErrors?: Record<string, string|string[]>` prop key `${rowId}:${colId}`。Cell view 態渲 error 14px `text-error-text` 下方 gap-1,格帶 `aria-describedby` + `aria-invalid`(走到那一格就聽得到內容);single→`<span>`,array→`<ul><li>`(DS 清單既有值:圓點在外、左縮排 20、項目之間 4,一則換行時第二行接在文字底下 —— `../AgentPanel/agent-panel.spec.md`「代理回覆的內文」清單列【AI 推導】)。**顏色**:跟表單欄位的錯誤訊息同一個(`text-error-text`,`../Field/field.tsx` `FieldError`)—— 使用者 2026-12-24「要一致啊，這是漂移吧？按照我們token原則不是都應該用比較深的那個嗎？？？？？」;有色文字怎麼選見 `../../tokens/color/color.spec.md`「文字色 Step 原則」。**錯誤訊息一律靠左**(單則、多則都一樣,不跟欄位的對齊走):理由同第四節「對齊只作用在儲存格內容,表頭一律靠左」—— 靠右只為了讓位數在資料之間縱向比較,錯誤訊息不是資料(user 2026-12-05 問「錯誤訊息是否應該一律置左不分欄位置右與否？如同header標題一樣？」,對建議案回「A可以」)。DS 只提供紅字錯誤訊息(user 2026-12-04 逐字「我覺得ds不用提供這麼多種範例，當前的紅字訊息就足夠了，其他通常都是消費者自定」)。**Edit-clears-own-cell** 自動清視覺,consumer onCellCommit validate 後回填。**出錯那一刻怎麼唸**(DS 內建,產品不用換 `role`):由表格前面兩個恆掛著的播報區唸,格裡的訊息自己不掛 `alert`(是 `role="note"`:訊息已由 `aria-describedby` 念,不再算進格的名稱)。一次只有一格出錯(含改過的那一格再出錯)→ `aria-live="assertive"` 那一區馬上唸那一則訊息;一次出現兩格以上(匯入預覽、整張表一起驗證)→ 只唸一句「N 格有錯」(`labels.cellErrorCount`,N = 此刻有錯的格數),不一格一格打斷。出錯的列在畫面外、還沒畫出來也照樣唸;捲到那一列、捲走再捲回來都不再唸。訊息的 `id` 帶這張表自己的前綴,同頁兩張表不會指到別張的。依據:AG Grid 把新出現的錯誤合併後送進一個不打斷的播報區([`validationAnnouncements.ts#L206`](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/edit/utils/validationAnnouncements.ts#L206))。閘 `scripts/gates/browser/data-table-invariants.mjs` I62。
- **有 error 的列怎麼長**:照列高算法往下長、把訊息完整包進去(列高只有一套,錯誤列不另設逐列行高)。對齊逐列(第四節「垂直對齊」):單行列出錯時同列其他格不動、只有那列往下長;置中的表裡多行列出錯時,同列其他單行格移到第一行一次,之後錯誤訊息再長它們也不再動。

## 禁止事項

- ❌ 非 inlineEdit table 的 body cell 之間不加垂直分隔線——靠 header 建立的欄位邊界引導即可。inlineEdit table 的 body cells **4 邊均有 1px divider**，因為每個 cell 都是可進入的獨立 editing surface
- ❌ Tag 不可被外層 overflow-hidden 裁掉邊框——Tag 自身 shrink + 內部文字 truncate

## Anatomy 結構例外

DataTable 是 composite multi-section 元件,**不套 SizeMatrix / StateBehavior**(由 `RowHeightMatrix` / `ColorMatrix` 對應)而採「按區塊 + 按 feature」拆:`Overview` / `Inspector`(props 即時檢閱)/ `ColumnTypes` / `RowHeightMatrix`(對應 row-height tier 而非 component size)/ `ColorMatrix`(row 多 state 集中)/ `Accessibility`。理由:單一 Inspector 無法呈現「資料 schema → column type 對應」這類跨 prop 決策,Inspector 之外仍按 feature 拆。

## 相關

- `../../patterns/action-bar/action-bar.spec.md` — toolbar 的排列、variant、溢出規則
- `../Button/button.spec.md` — row actions 按鈕規則
- `../DescriptionList/description-list.spec.md` — 唯讀屬性列表（非多 row 場景）;`../TreeView/tree-view.spec.md` — 階層結構的對應元件
- `../../tokens/uiSize/uiSize.spec.md` — `--field-height-*` token(列高 `--table-row-*` 是本元件的值,見「一、Table Size」)
- `../../tokens/color/color.spec.md` — 語義色彩
- `../../tokens/elevation/elevation.spec.md` — drag ghost 陰影(`--elevation-200`;固定欄分界為 1px divider,無陰影)
- `../Field/field-controls.spec.md` — cell editable 時的 Field Control 共用規則

## A11y 預設

**ARIA / Pattern**:DataTable 是 composite tabular widget,**對齊 W3C ARIA Authoring Practices Guide `grid` pattern**(https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L23)<!-- @benchmark-verified: 2026-05-18 D1 rewrite -->:
- Root 套 `role="table"`;**`spreadsheetMode` 時套 `role="grid"`,有子列(`getSubRows`)時是 `role="treegrid"`**(儲存格 `gridcell`)—— 那個模式由容器管鍵盤導覽、方向鍵移格游標,宣稱 `table` 會讓讀屏的瀏覽模式把方向鍵攔走;其他模式沒有方向鍵的格導覽,不宣稱 grid。詳 [WAI-ARIA APG: grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) + [MDN grid role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/grid_role)
- Center body 捲動層套 `role="rowgroup"`(合法 table 子代 + 可具名,[WAI-ARIA 1.2 §5.2.8.4 Name from author](https://www.w3.org/TR/wai-aria-1.2/#namecalculation)):**真的捲得動、且不是 `spreadsheetMode`** 時,捲動盒裡最後那個停點帶 `tabIndex=0` + `aria-label`(條件與理由見下方「Focus」段);**focusable 的無 role 中間層會被 axe aria-required-children 判為 table 的不合法 owned child**,所以這一層不能沒有 role。
- **空表**:Empty 塊包成跨全欄的一列一格(`role="row"` > `role="cell"`,grid 時 `gridcell`;`aria-colspan` = 可見欄數)放在同一個 rowgroup 裡 —— Empty 的 Action 槽放按鈕(`../Empty/empty.spec.md`「Action」)時按鈕才在合法的格裡。**跨全欄是畫面上也跨**:有釘選欄時,空表的表身**不畫**左右釘選面板,凍結線只在表頭那一段;中間捲動區撐成「左釘選 + 中間 + 右釘選」欄寬總和,捲動範圍與表頭中間區相同;Empty 對**可見寬**置中(內層 sticky 貼左、寬 = 捲動區可見寬),左右釘選寬不同、橫向捲到任何位置都在畫面中央。空表只有欄寬總和比可見寬寬時會橫向捲動(捲它才看得到右邊的表頭),停點照上一條同一個判準。閘 `scripts/gates/browser/data-table-invariants.mjs` I41(量 Empty 中心與可見寬中心差、表身凍結線與釘選面板個數、捲到最右仍置中、可捲時有 tab stop)。表頭上的滾輪與橫滑見「三、三區域架構」,閘 `scripts/gates/browser/data-table-header-scroll-sync.mjs`
- Column headers:以 `<div role="columnheader">` 顯式標記(本元件用 div + ARIA role,非語義 `<table>` — 見定位段;不渲染 `<th>` / `scope`)。Row headers 目前無對應(平面 row,無 row header 語意;未渲染 `role="rowheader"`)
- **欄的名字(2026-12-01,BL-150)**:表頭 ⌄ 欄位選單(「{欄名} 欄位選單」)、欄寬把手(「調整 {欄名} 欄寬」)、排序播報、格內控件沒給 `meta.ariaLabel` 時的名字,以及篩選 / 排序面板列出的欄名,念的都是同一個欄名 = `meta.headerName` → 字串的 `header` → 欄 id(唯一的實作 `lib/column-meta.ts` `resolveColumnName`)。標頭有分組時前面加群組名,由 `dataTableColumnGroup` 寫進 `headerName`;欄標題是函式又沒給 `headerName` 時讀不到字,不加(→ `data-table-header.spec.md`「標頭分組」)。`header` 管表頭格畫什麼、`headerName` 管這一欄叫什麼:欄標題是函式 / 元素(圖示、徽章、自訂排版)時 DS 拿不到字,要給 `headerName`,不然會念欄 id(例「role-rl-admin 欄位選單」),對讀屏使用者沒有意義。兩個都給時念 `headerName`【AI 推導:給了就是產品明確要的名字;MUI X `headerName ?? field`(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/components/columnHeaders/ColumnHeaderMenuIcon.tsx#L49 )、AG Grid `headerValueGetter` → `headerName` → field(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/columns/columnNameService.ts#L70-L91 )同樣先看它】。**例外**:拖曳播報也念這個欄名,但沒有名字時不退回欄 id、只念種類 + 位置(BL-085;`./data-table-known-defects.spec.md`「列重排的鍵盤與單指標路徑」)。閘:`scripts/tools/i18n-labels-override-invariant.mjs` HN 組(⌄ / 欄寬把手 / 格內控件念 `headerName`、沒給退回欄 id、`columnResizeHandle` 經 I18nProvider 換字、排序播報的欄名取自 `columnAccessibleName`)
- **格內控件的名字(2026-11-29,工作區 H9)**:格裡的勾選框 / 開關與各型編輯器以 `meta.ariaLabel` 為名 —— 字串 = 整欄同一個、`(row) => string` = 每一列各自的名字、沒給 = 欄名(上一條)。**每一列都有控件的欄要依列給名字**:一般模式 Tab 直接走到格裡的控件,讀屏念的是控件自己的名字,表頭與列不會被念出來,所以名字本身要能分辨是哪一列(工作區原文:「select / boolean 格只念欄名(例:12 個勾選框都叫「Visible on create page」)」)。DS **不用列標題自動組名**【AI 推導】:哪一欄是列標題、「列標題 + 欄名」的語序與標點,是各語言的句型,DS 沒有一句通用的;產品手上有這一列的識別(標題、編號),由它組最準。**唯讀布林格**(✓ / ✗)不用它:那是值、不是控件,讀屏念值的字 —— 預設「是 / 否」,換語言經 I18nProvider `boolean-value.true` / `.false`(`../SelectionControl/boolean-value.tsx` `useBooleanValueLabel`,Checkbox / Switch 檢視態共用)。範例:DataTable 展示「開關與勾選框」(兩欄都依客戶命名)。閘:`scripts/tools/i18n-labels-override-invariant.mjs` DR / BV 兩組(依列、整欄字串、沒給 = 欄標題、唯讀布林走 I18nProvider)
- Sortable column:`aria-sort="none" | "ascending" | "descending"` on 該 column header `<div role="columnheader">`。多重排序時**每個**被排序的欄都帶自己的方向:WAI-ARIA 1.2 [aria-sort](https://www.w3.org/TR/wai-aria-1.2/#aria-sort) 寫「SHOULD apply aria-sort to only one header at a time」,但 ARIA 工作小組 2025-05-29 討論的廣泛共識(整理在 [w3c/aria#283](https://github.com/w3c/aria/issues/283#issuecomment-2922899029),不是正式決議)是「ARIA does not forbid sorting on multiple columns」;AG Grid v33 [`headerCellCtrl.ts#L550-L560`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L550-L560) 同樣每欄都設。ARIA 沒有表達順位的屬性 → 順位走排序區的 `aria-describedby`(「排序順位 N」)+ 從表頭改排序後的 polite 播報;兩個都要,因為 NVDA 看得到動態描述但不唸、VoiceOver iOS 忽略描述([Adrian Roselli 的多欄排序實驗](https://adrianroselli.com/2021/06/multi-column-sortable-table-experiment.html));規則與句型住「Multi-sort header」列
- 欄寬把手(`enableColumnResize`):`role="separator"`(`../../patterns/resize-handle/resize-handle.spec.md`),名稱「調整 {欄名} 欄寬」(欄名見上方「欄的名字」;字經 `labels.columnResizeHandle` / I18nProvider `data-table.columnResizeHandle` 可換),`aria-controls` 指向自己那一欄的 columnheader(欄頭帶 `id`,前綴是表格自己的 `useId()`)—— 一排把手讀得出各自調哪一欄(WCAG 2.4.6;[APG Window Splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/) 以 `aria-controls` 指向被調整的窗格)。閘:`scripts/gates/browser/data-table-pinned-resize-invariant.mjs` R5
- Selection state(若啟用 selection mode):視覺**僅由 `__select__` 欄的 selection control(`multi`→Checkbox / `single`→Radio)呈現,不套 selected-row 底色**;control 自帶 `aria-checked` 傳達狀態(row 本身目前**未**套 `aria-selected`;`spreadsheetMode` 的 `grid` root 亦未套 `aria-multiselectable` —— 選取狀態只由選取欄的控件傳達,尚未做列層的 grid 選取語意)
- 字 cell hover overlay action:overlay 為 absolute/fixed paint layer(`DataTableInteractionLayer`),trigger 目前**未**套 `aria-haspopup` / `aria-controls`(留待 future tier)

**列重排的鍵盤與單指標路徑(2026-09-06 登記缺口)**:列的鍵盤拖曳已拆除、欄位的鍵盤重排保留(`KeyboardSensor` 不得移除)、WCAG 2.5.7 單指標替代路徑已補(見上方 Row drag「點得到的替代路徑」)、拖曳播報已有 —— 全文住 `./data-table-known-defects.spec.md`「列重排的鍵盤與單指標路徑」。

**Keyboard 行為**(目前實作 — `tableKeyboardHandler`):
- ↑↓←→:cell-to-cell navigation **僅 `spreadsheetMode` opt-in 時生效**;左右、區間與編輯中的 `Tab` 都照畫面上的欄走(左凍結 → 中間 → 右凍結),不照欄序 —— 凍結的欄在欄序裡夾在中間時,照欄序會跳過幾欄;selection 尚未建立時按方向鍵自動選取第一個 visible cell(不然鍵盤使用者進了表格卻沒有任何一格可以出發);預設模式方向鍵無作用(根節點上;焦點在捲動區停點時捲動表身,見下方「Focus」段)
- Shift+↑↓←→(WCAG 2.1.1「Shift+點擊做得到的,鍵盤也要做得到」):從格游標(起點)往那個方向**擴大 / 縮小區間**——起點與藍框不動(同 Shift+點擊:起點永遠是 `selectedCellId`),動的是終點;第二下起從上一次的終點繼續;放開 Shift 再按方向鍵 = 一般移動、區間重設為單格。同 [AG Grid](https://www.ag-grid.com/javascript-data-grid/cell-selection/);[MUI X](https://mui.com/x/react-data-grid/cell-selection/) 放開 Shift 再按是從「上一次的終點」重新開始,本 DS 重設回**起點**,跟 Shift+點擊一致。**走到畫面外的終點捲進畫面**(2027-01-02【AI 推導,工程修正】):左右鍵只捲欄、上下鍵只捲列,凍結的欄本來就看得到、不捲;往回縮看的也是終點、不是起點;Shift+點不捲(點得到就看得到)。同 AG Grid 37.0.0([cellKeyboardListenerFeature.ts#L77-L94](https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/cell/cellKeyboardListenerFeature.ts#L77-L94));閘 `scripts/gates/browser/data-table-invariants.mjs` I45。
- Enter / F2(`spreadsheetMode`):進 cell editing(cell 可編輯、且不是連結格 / 開關格時);那一格在畫面外(範圍擴遠了、自己捲走了)→ 先捲回來再進(2027-01-02【AI 推導,工程修正】);**連結格與開關格 = 焦點進到格裡的控件**(W3C APG「If the cell contains one or more widgets, places focus on the first widget.」,[grid pattern「Editing and Navigating Inside a Cell」](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)):連結格落在連結(Enter 開連結)、Tab 到 Pencil(Enter 進編輯);開關格落在勾選框(Space 切換是勾選框自己的行為 —— 焦點在**格**上時 Space 沒有規定,不加);再按 F2 或 Esc 回到格導覽、格游標停在那一格。Esc 在 Dialog / Sheet 裡先回格導覽、不關浮層;焦點在其他格的大頭貼、自訂的按鈕上也一樣,不分內容種類(`ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」表;閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` E-datatable-cell-widget)。兩個鍵都給,照跨元件規則:**`F2` 恆為進格;`Enter` 在該格的主要動作沒有佔走它時,也是進格**(owner → 同檔「進格用什麼鍵」),本元件的檢視態儲存格沒有主要動作。
- 編輯中的 Enter / F2:**Enter 確認後維持原格不下移**【AI 推導】(AG Grid 預設同;試算表系多半下移,未來連續輸入需求可重議 opt-in)。**再按 `F2` = 結算、回到格導覽**:值留著,因為 APG 只把「還原」寫在 Escape 那一條。打字的格由編輯器結算(`../Field/field-edit-keys.ts` `commitOnF2`),沒有改就不送;浮層型(date / select / multiSelect / person / multiPerson / 時間)的值在選的那一下已經送出,`F2` = 收起,跟 Escape 同一條收尾;日期加時間的格(`meta.includeTime`)要按「確定」才送,選了還沒確定就按 `F2` = 不送,跟 Escape、點外面一樣【AI 推導 2026-12-26】(`../../../ds-canonical/references/keyboard-model-canonical.md`「本 DS 的兩個消費者」)。
- **編輯結束後焦點**:`spreadsheetMode` = 格游標回到那一格、焦點還給 table root;一般模式 = 回到打開編輯的那個東西 —— 連結格回 Pencil(同 `../LinkInput/link-input.spec.md`「驗證」3、4 焦點給鉛筆)、其他格回那一格。格裡自己能停的東西(人員欄的大頭貼)不搶這一站。**那一格跟著變了,焦點照樣留在那一格**【AI 推導 2026-12-28】:出現或拿掉錯誤訊息 → 同一顆(鉛筆、勾選框);變成不能改(送出就變、停在格上時才變、編輯到一半變)→ 那一格自己,畫得出焦點框,離開後就不再是停靠點(同閘 E-error-keeps-focus、E-locked-keeps-focus,`scripts/gates/browser/data-table-click-outside-invariant.mjs`)。**產品每次重畫都給新的欄位定義**(寫在元件裡、沒有固定住)→ 格子整格重新掛上,焦點仍在同一列、同一欄、同一個位置的那一顆;它打開的對話框關掉,焦點還給現在的那一顆,打開時它的字換了也一樣;標題列上的鈕同理【AI 推導 2026-12-28】(同閘 E-renewed-opener)。不改成不重新掛上:格子函式裡可以用 hook,換一支函式就得重新掛,不然 hook 會錯位。**那一欄藏起來、或拿掉了**【AI 推導 2026-12-28】(不只編輯中:停在格上、格裡的按鈕或選單、表頭與欄位選單都一樣)→ 接到同一列的下一欄,沒有才上一欄,順序同 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」:格停在那一格本身、畫得出焦點框,不停在格裡的按鈕(正在打字的人接著按 `Enter` 會按下去);表頭停在那一欄的第一個控件。`spreadsheetMode` 的格、編輯器浮在格子上、或這一列沒有別的欄了 → 表格本身。從格裡打開的對話框還開著 → 焦點留在對話框,關掉才照「關了之後焦點去哪」(同檢查 E-column-gone、E-gone-to-sheet、E-dialog-column-gone)。只在結算當下焦點還在編輯器裡(鍵盤 Enter / Esc / F2、在浮層清單裡選值)才接手,失焦結算(點了別處、Tab 走了)不搶;「焦點掉了」含 Dialog / Sheet 外框接住的那種,判準一律 `../../lib/overlay-focus-return.ts` `isFocusLost`(null、body、已卸載、或落在包著表格的外殼上)。閘 `scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-datatable-edit-in-dialog
- Enter / F2(一般模式的可編輯格;可不可以編輯看 `meta.editable`,不看 `inlineEdit`):**格本身是 Tab 停靠點**(`data-table.tsx` 的 `cellIsTabStop`;連結格與開關格除外 —— 連結格的鍵盤入口是格裡的連結與鉛筆,見上方「Navigate-valued cell 通用類別」第 2 條;開關格是格裡的勾選框自己停靠),焦點在格上按 Enter / F2 進編輯,結束後焦點見上一條。閘 `scripts/gates/browser/data-table-link-cell-invariant.mjs` L4(Tab 停靠、Enter / F2 進編輯、Esc 後焦點回格;唯讀格不停靠為對照列)
- Cmd/Ctrl+A:`mode="multi"` selection 時選全可見列(扣 disabled),試算表有格游標時也一樣;產品收掉全選(`showSelectAll={false}`,L2 三、全選邏輯末段)時不攔,交還瀏覽器
- Esc:取消 editing(spreadsheet)/ 未在編輯時清格游標與區間(spreadsheet;焦點框改由表格根節點畫)/ 清 selection(selection mode);**IME 組字中的 Enter / Esc 不觸發 commit / cancel**(中文選字 Enter 不誤提交半截組字;判準全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing`)
- Tab:進入表格後走到排序區、勾選框,一般模式下還有可編輯的格(連結格、開關格除外,見上方 Enter / F2 一般模式那一條),整體先後見下方「Focus」段。排序區的下一站是同一欄的 ⌄ 欄位選單(這一欄有選單時;沒有項目的欄與 `enableColumnMenu={false}` 的表沒有這一站,見「九之二」表頭選單那一列;收起時寬 0 但仍在 Tab 順序裡、聚焦時展開;排序兩態之後「取消排序」只在這裡與排序面板,見「Multi-sort header」列)。表頭排序區 Enter / Space = 點擊、**Shift+Enter / Shift+Space = Shift+點擊**(同上方 Shift+方向鍵那一條;AG Grid v33 [`headerCellCtrl.ts#L256-L262`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L256-L262) 同)。試算表模式在格裡的控件上按 Tab = 走到下一個控件(可能在下一格、下一列),格游標跟著移過去(見「試算表模式」段)。portal edit(`experimentalActiveEditorController`)中 Tab / Shift+Tab = commit 當前 draft + 移至下一個 editable cell 進 edit

> APG grid full keyboard model(Home/End、Ctrl+Home/End、PageUp/PageDown、roving cell action;https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L104-L113)**尚未實作**;已實作的是 `spreadsheetMode` 的方向鍵格游標,與格裡裝控件的格(連結格、開關格)Enter / F2 進到格裡的控件、F2 / Esc 回格導覽(APG "Editing and Navigating Inside a Cell",https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L312-L342)—— 閘 `scripts/gates/browser/data-table-link-cell-invariant.mjs`。

**Focus**:table root `tabIndex=0` **僅在 selection enabled 或 `spreadsheetMode` 時**(否則 `undefined` = 不可 focus);cell 目前無 roving `tabindex=-1` 機制(APG grid roving-tabindex focus model 尚未實作 → 見 [WAI APG keyboard model](https://www.w3.org/WAI/ARIA/apg/patterns/grid/#keyboardinteraction))。
- **中間捲動區是 Tab 停點的條件 = 真的捲得動(任一軸捲動距離 > 1px,同 `../ScrollArea/scroll-area.spec.md`「鍵盤捲動」)且這張表沒有走遍每一格的鍵盤導覽**(2026-12-08,BL-360;user 原話:「ds datatable開了勾選之後,不再把捲動區設為可以用tab到達,實際上鍵盤還是看得到被遮住的欄位,tab到表頭十表格會自動捲過去,請問這樣是合理的嗎還是是bug?」):只有 `spreadsheetMode` 的方向鍵走得到每一格(游標格自動捲進畫面)→ 不給;勾選模式照給 —— 勾選欄釘在左區、不在捲動區裡,根節點方向鍵無作用(單選的圓鈕上方向鍵會改選取),不給的話,表頭沒有可聚焦控件時右邊被遮住的欄、單選時下面的列,鍵盤都到不了;捲不動的表不給。聚焦後方向鍵 / PageUp/Down / Home/End / 空白鍵捲動表身、不改選取,步距同瀏覽器原生的量級(2026-12-14 起停點不是捲動盒本身,這幾個鍵由元件代為捲動盒,← / → 經 `applyScrollX`,見「三、三區域架構」Body viewport「鍵盤」)。焦點在列裡的按鈕、勾選框時,這些鍵是瀏覽器自己捲,虛擬捲動的表例外有兩個:按住 PageUp / PageDown,重複鍵由元件直接捲一頁(按一次照舊由瀏覽器滑;2026-12-30,理由見 `data-table-scroll-performance.spec.md`「快滾時分批補列」);往最上面的 Home、Ctrl+Home、⌘↑ 與往最底的 End、Ctrl+End、⌘↓ 由元件直接捲到、不跑動畫,焦點在捲動區也走同一條。瀏覽器自己捲有三種到不了:(1) 按完翻頁鍵、動畫剛跑完而頁面還在換列時,接著按的 End、Home 會被瀏覽器丟掉(2027-01-02,BL-1614【AI 推導,工程修正】;沒有任何元件的純捲動區也會,頁面不忙就不會。在這之前只有列高不一的表由元件捲);(2) 翻頁的動畫跑到一半就按,瀏覽器會把還沒走完的距離加在新的位置上、停在半路 → 先停掉那段動畫,再守住目標 0.3 秒(`focusCell` 什麼時候也守,見下方「程式指定焦點格」限制 (1));守著的時候使用者又按鍵、轉滾輪、按下指標,馬上放手,停在他動了之後的地方,焦點與格游標照樣捲到看得到(2027-01-02【AI 推導,工程修正】)。停掉動畫靠的是 Chromium 現在的行為(捲動盒的 `overflow` 換一下再換回來):哪天 Chromium 改了會退成只守位置,一樣到位、途中多閃幾張,`Q-edge-mid-page` 會先紅;(3) 列高不一時動畫會停在半路(原因見 `./data-table-known-defects.spec.md`「還在的缺陷」;往下還要等最後那幾列量到真高,到真的底才停)。焦點在列裡、列數少不虛擬的表照舊由瀏覽器滑。捲到底才載入下一批的表,按一次 End 停在按的當下那一批的最後一列,不會一批接一批載。輸入框、選單與格裡自己還捲得動的盒子,Home、End 照舊是它們自己的(2026-12-28【AI 推導,工程修正】;閘 `scripts/gates/browser/data-table-click-outside-invariant.mjs` `Q-home-top`、`Q-end-bottom`、`Q-edge-after-page`、`Q-edge-mid-page`)。**焦點在這張表上、沒有別的東西要用這個鍵,捲動鍵捲的就是這張表**(2026-12-28【AI 判斷】):點釘選欄的格跟點中間的格一樣,焦點交給捲動區;焦點在表格最外層時(可勾選的表點釘選格或 Tab 到、試算表模式),End、Home、Ctrl+End、Ctrl+Home、PageUp、PageDown、空白鍵也捲這張表,已經到底(頂)或整張放得下才輪到外面的頁面。方向鍵不在內。可勾選的表點釘選格,焦點留在最外層、不搬到捲動區:表放在對話框裡時,按 Esc 先清勾選、對話框不關(`Q-root-esc`)。試算表模式只捲、不移格游標:W3C 的資料 grid 把這幾個鍵定成移格(End = 這一列最後一格,Ctrl+End = 最後一列最後一格,PageDown = 往下幾列;https://www.w3.org/WAI/ARIA/apg/patterns/grid/ ),我們目前只有方向鍵移格,補不補這幾個另外決定;還沒補之前,按了捲這張表,好過捲走整個頁面(同檔 `Q-root-scroll`)。閘 `scripts/gates/browser/data-table-header-scroll-sync.mjs` A5(多選 / 單選 × 表頭有 / 沒有可聚焦控件 × 表身限高)。
- **停點的位置與 Tab 順序**(本段的「main」= 改成單一捲動盒之前的版本):2026-12-14 起(照 AG 37 結構)捲動區的 Tab 停點是捲動盒裡、表頭與所有列之後的一個停點(`[data-datatable-scroll-stop]`;捲動盒本身不是停點),三類的先後同 main:表頭控件 → 列勾選框 → 捲動區;勾選欄在黏住的左面板,聚焦它只會直向捲、不會橫向捲,所以勾選模式照樣給停點。**格內控件的 Tab 順序同 main**:DOM 是每一側一整塊(2026-12-18 BL-673 起:左面板各列 → 中面板各列 → 右面板各列;2026-12-14 到那之前是每列一個列元素、逐列穿插),停點在所有列之後;捲動盒裡按 Tab / Shift+Tab 時元件照 main 的順序找下一站 —— 表頭控件 → 左面板各列 → 捲動區停點 → 中面板各列 → 右面板各列;空表格的空狀態、格子裡再放的一張表都照它在 DOM 的位置排在停點之後,每一站剛好到一次(2026-12-24;閘 I32 步驟 11),到頭由瀏覽器從捲動盒 DOM 的同一頭往外走(`data-table.tsx` `onBodyTabKey`;閘 I60「按下 Space 後焦點離開」那條的前提就是從列勾選框按 Tab 落在另一顆列勾選框,不是就判儀器失效)。讀屏的瀏覽順序照 DOM:每一側一整塊(左面板全部的列、中面板、右面板;2026-12-18 BL-673 起,與改成單一捲動盒之前的三容器相同),同一列的三段帶同一個 `aria-rowindex`;AG 37 是逐列,差異登記在「與標竿的差異」捲動機制 (5)。
- **從表外按 Tab / Shift+Tab 進來的第一站也同 main**(2026-12-17,【AI 推導,工程修正】):瀏覽器落在捲動盒 DOM 的第一站 / 最後一站,與 main 的那一站不同時元件轉過去 —— 往前進來,表頭與左 lane 都沒有控件的表第一站是捲動區(不是第一列中間的控件;表身不因此橫捲);往回進來,第一站是右 / 中 lane 最後一個控件(不是排在 DOM 最後的捲動區停點)。方向以「這一下按的是不是 Tab、有沒有 Shift」判(`data-table.tsx` `onBodyFocusIn`;從 body 進來沒有前一個焦點、對話框把 Tab 繞回頭尾時前一個焦點的位置與方向相反,所以不看前一個焦點在表的前面還後面);從瀏覽器網址列或 iframe 外按 Tab 進來時頁面收不到那一下按鍵,照瀏覽器的落點。閘 I32 步驟 8。
- **根節點與捲動區不成連續兩站**【AI 推導】:兩者之間沒有別的停點時(沒有可選的列、表頭沒有可聚焦控件)從表外 Tab 進到根節點即把焦點交給捲動區、在捲動區按 Shift+Tab 跳過根節點 —— 同一張表不讓鍵盤多停一站(APG grid「Only one of the focusable elements contained by the grid is included in the page tab sequence」,https://www.w3.org/WAI/ARIA/apg/patterns/grid/ );Cmd/Ctrl+A、Esc 在捲動區上照樣生效,只是放在對話框裡時 Esc 先關對話框(根節點的 Esc 層只認焦點在根節點本身,焦點在勾選框上時同一條)。
- **焦點框畫在哪**:根節點與格游標框不同時出現 —— `spreadsheetMode` 有格游標時畫在那一格(`focus-ring-inset`,只在焦點在格線區裡時畫;Tab 到表頭控件時收起、位置保留),沒有格游標(Esc 之後)與勾選列模式由根節點畫 `focus-visible:focus-ring-inset`(規則與依據見「試算表模式」段)。互動元素(勾選框 / 排序 header / 展開鈕 / row action / 連結格的連結與鉛筆)各自 focusable + 焦點框,**四邊都要畫得出來**(`../../../ds-canonical/references/focus-canonical.md`「問題二」):預設往外,包著連結的截斷 wrapper 不是正當障礙、修 wrapper 不改內描邊(`../LinkInput/link-input.tsx` `LINK_HOST_CLASS`);只有**可拖的欄頭**(`enableColumnReorder`,欄頭本身是 Tab 停靠點、Space 提起重排)撐滿表頭列、四周淨空 0 → 往內 `focus-visible:focus-ring-inset`。**用滑鼠點的不畫框**:Shift+點擊排序區、列勾選框、選取格空白處(焦點落在根節點)之後不畫(`../../lib/pointer-focus-guard.ts`;規則見 `focus-canonical.md`「什麼時候畫(真焦點)」,閘 `scripts/gates/browser/modifier-click-focus-invariant.mjs`);**滑鼠點唯讀格交給捲動區的焦點不畫框,之後真的按了鍵才畫**(同 main 滑鼠點出來的焦點;停點是程式聚焦,掛 `data-pointer-focus`,`lib/pointer-focus-guard.ts`;閘 I32 步驟 7)。

**中央欄的焦點與點擊**：鍵盤移到被釘選欄遮住的控件時，要捲動到看得見該格。滑鼠或觸控按下已露出的部分，從按下到點擊完成都要維持原本的點擊位置，避免控件移開而漏掉點擊。

**程式指定焦點格:`apiRef.current.focusCell(rowId, columnId)`**(2026-11-29,工作區 H12;工作區原文:「DataTable 沒有公開的「聚焦某一格」API,產品只能靠 data-cell-id 查 DOM。」)。用途:搜尋後跳到那一格、存檔失敗後跳到第一個錯的格、新增一列後把焦點放到它的標題格。**跟上面的焦點規則同一套,不另存一份狀態**:試算表模式 = 同點一下那一格(格游標移過去、區間重設成單格,之後方向鍵從那一格走);一般模式 = 焦點放到那一格的 Tab 停靠點(可編輯、點格即編輯的格),沒有就放到格裡第一個控件(連結、鉛筆、勾選框、開詳情按鈕,同試算表 Enter / F2 的那一份 `CELL_WIDGET_SELECTOR`)。**限制**:(1) 看不到的那一格先捲進畫面,虛擬捲動時等那一列掛上再放焦點(逐幀等,上限 30 幀;捲動只動中間捲動區)。橫向也先捲到那一欄,不等那一列掛上;同一格再叫一次,捲走了也會捲回來(2027-01-02【AI 推導,工程修正】;釘選欄不捲;試算表的方向鍵走同一支;AG Grid 37.0.0 也把捲到列與捲到欄分開做,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/navigation/navigationService.ts#L924-L941)。一般模式下,表身還在滑(0.3 秒內上下動過,或剛按了翻頁、頭尾鍵)時叫的,焦點放好後再守住那一格 0.3 秒,這段時間產品把那一格捲到看不到,會被捲回來;沒在滑、或試算表模式就不守,產品之後寫的留得住(2027-01-02【AI 推導,工程修正】;閘 `scripts/gates/browser/data-table-click-outside-invariant.mjs` `Q-edge-mid-page`);(2) 列被篩掉、在別頁、欄被隱藏或是系統欄(選取 / 拖曳 / 列操作)→ 回 `false`、什麼都不做,要先換頁或清篩選;(3) 一般模式下唯讀的一般值格沒有焦點停靠點,只會捲到那一格、焦點不動(要能聚焦任何一格用 `spreadsheetMode`);(4) 不進編輯(要編輯再按 Enter / F2,同鍵盤)。`ref` 照舊是根節點 DOM。範例:DataTable 展示「搜尋商品並跳到單價」(500 列盤點表、試算表模式)。閘:`scripts/gates/browser/data-table-invariants.mjs` I45。

**H7 / H9 / H12 / BL-150 新公開名的命名三重 test**(取捨【AI 推導】):(1) 對齊 DS 既有詞彙 (2) ≥ 2 家世界級用同一個詞(一手出處)(3) 同字串在 DS 別處沒有別的意思。下表只留依據與沒取的名字。

| 名字 | 依據 | 沒取的名字與理由 |
|---|---|---|
| `type: 'title'` | DS 的 title 一律指「標題字」(DialogTitle、Alert title);Notion 屬性型別 `title`「It names each page in the data source.」(https://developers.notion.com/reference/property-object );SharePoint 清單的 Title 欄「the Title column is a main column that is used to open, edit and work with the items」(Microsoft 問答的回答、不是產品文件,證據較弱:https://learn.microsoft.com/en-us/answers/questions/5155832/colum-title-in-sharepoint-lists-what-is-the-purpos ) | `primary`(Airtable 叫 primary field,https://support.airtable.com/articles/3542748232-using-formulas-in-airtable-s-primary-field )、`name`(monday.com 叫 name column,https://developer.monday.com/api-reference/docs/item-name ):照 (1) 用 DS 自己的詞 |
| `meta.onRowOpen` | DataTable 事件一律寫 `on<對象><事件>`(`onRowReorder`、`onCellCommit`、`onColumnResize`) | `onOpen`:MUI 的 `onOpen` 是元件自己的彈層要開(https://github.com/mui/material-ui/blob/595a6eb64f2c629d0bfaaad43aca86862e963d7c/docs/translations/api-docs/select/select.json#L65 ),同字不同義;`onRowAction`(React Aria,https://github.com/adobe/react-spectrum/blob/1abc52dd5ad238143f168912963ff3ad932547a4/packages/react-aria-components/src/Table.tsx#L611-L612 ):會撞本元件的 `rowActions`(列操作) |
| `focusCell` | 動詞在前、做一件事(同 DOM `element.focus()`);「捲過去 + 放焦點 + 搬格游標」是一個動作 | `setCellFocus`(MUI X,https://github.com/mui/mui-x/blob/6c364aa6d282be7457016f77884a5c189f0e02f1/packages/x-data-grid/src/models/api/gridFocusApi.ts#L6-L11 )、`setFocusedCell`(AG Grid,https://github.com/ag-grid/ag-grid/blob/0bfa458d832add005365c62732d613f6dd34b544/packages/ag-grid-community/src/api/gridApi.ts#L361-L366 ):那兩個都不捲動,熟那兩家的人會以為要自己先捲 |
| `meta.headerName` | = TanStack `header`(可為函式 / 元素)那個表頭的名字字串;MUI X(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/models/colDef/gridColDef.ts#L88-L91 )、AG Grid(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/entities/colDef.ts#L33-L34 )同名 | `label`:ColumnMeta 裡 label 一族已各有所指(`linkLabel` = 連結顯示字、`ariaLabel` = 格內控件的名字、`options[].label` = 選項字) |
| `dataTableColumnGroup`、`meta.headerWrap` | 群組 = TanStack 與 MUI X 的 column group(https://mui.com/x/react-data-grid/column-groups/ ),前綴同 `createDataTableColumnHelper`;`wrap` = 資料格換行 `meta.wrap` 同一個字,`header` 前綴同 `meta.headerName` | `children`(AG Grid 的群組欄定義,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/colDef.ts#L150-L152 ):React 裡是內容插槽;`wrapHeaderText`(AG Grid):DS 的標頭類欄位一律 `header…` 開頭 |
| `labels.columnResizeHandle` | `DataTableLabels` 裡元素的名字用名詞(`columnMenu`、`rowDragHandle`)、選單項用動詞(`hideColumn`、`filterByColumn`);把手元件叫 `ResizeHandle`(`../../patterns/resize-handle/`);TanStack `<ColumnResizeHandle`(https://tanstack.com/table/v8/docs/guide/column-sizing )、Fluent UI v9 `TableResizeHandle`(https://github.com/microsoft/fluentui/blob/8382188946052f341180ac87c0ad8884322b00c8/packages/react-components/react-table/library/src/components/TableResizeHandle/TableResizeHandle.tsx#L11-L14 ) | `resizeColumn`:在 React Spectrum 是欄選單項「Resize column」(https://github.com/adobe/react-spectrum/blob/41437456ac83aa4ede752cc1496057da79a765c5/packages/@adobe/react-spectrum/src/table/TableViewBase.tsx#L1052 ) |
| `showSelectAll` | 照抄 SelectMenu `showSelectAll`(`../SelectMenu/select-menu.spec.md`「API 命名紀錄」)—— 同一個概念同一個字;PrimeReact DataTable(https://github.com/primefaces/primereact/blob/2e8d7ab65e0a4ada086584350986bac849f08f9e/components/lib/datatable/datatable.d.ts#L1501-L1504 )、Primer SelectPanel(https://github.com/primer/react/blob/657b86cfa4bce61eff6298df759de5f4a627f5b6/packages/react/src/SelectPanel/SelectPanel.tsx#L176-L181 )同名 | `hideSelectAll`(Ant Design Table,https://github.com/ant-design/ant-design/blob/73c2238e55f35ca33ab4f585edc75624acf70253/components/table/index.en-US.md#L289 ):DS 已有同義的 `showSelectAll`;`enableSelectAll`(`material-react-table`,https://github.com/KevinVandy/material-react-table/blob/60080592eaefd57f53abec383f449fa7d59168a0/apps/material-react-table-docs/pages/docs/guides/row-selection.mdx#L188 ):`enable*`(`enableColumnMenu` / `enableMultiSort`)開關的是整個功能,這裡多選照舊、只收全選 |
| `meta.getRowHref`、`meta.ariaLabel`、`apiRef` / `DataTableApi`、I18nProvider `boolean-value` | 依列取值一律 `getRow…`(`getRowOptions(row)`、`getRowId`)、連結網址叫 `href`;`ariaLabel` 是 DOM 自己的屬性名(https://developer.mozilla.org/en-US/docs/Web/API/Element/ariaLabel );`apiRef` 同 MUI X(https://mui.com/x/react-data-grid/api-object/ );componentKey = 模組名 kebab-case | 沒有另外的候選 |

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `bulk-action-bar.spec.md`
- `calendar-views.spec.md`
- `carousel.spec.md`
- `checkbox.spec.md`
- `circular-progress.spec.md`
- `context-menu.spec.md`
- `data-table-header.spec.md`
- `data-table-known-defects.spec.md`
- `data-table-scroll-performance.spec.md`
- `description-list.spec.md`
- `element-anatomy.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `filter-operators.spec.md`
- `header-canonical.spec.md`
- `horizontal-overflow.spec.md`
- `inline-edit.spec.md`
- `link-input.spec.md`
- `menu-item.spec.md`
- `pagination.spec.md`
- `scroll-area.spec.md`
- `sortable-list.spec.md`
- `tree-view.spec.md`
- `truncated-text.spec.md`
- `uiSize.spec.md`
