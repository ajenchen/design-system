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

底層使用 `<div>` + ARIA role，不用語義 `<table>`——虛擬捲動需要絕對定位 row，且未來 frozen column 需要獨立 scroll 區域，`<table>` 的佈局模型兩者都不支援。

**預設不是試算表**——預設模式不做公式計算、不做跨 cell 選取(定位是「資料展示 + row 操作」,不是試算表)。但提供 **opt-in `spreadsheetMode` prop**:啟用後支援方向鍵跨 cell 導覽 + cell editing(見「A11y 預設」Keyboard 行為段),給確實需要試算表式編輯的 productivity 場景。預設關閉以保持單純。(2026-06-01 user 拍板(轉述):原規格句(不是試算表)與已 ship 的 opt-in 矛盾,改「預設不是 + 可 opt-in」對齊 code、保留功能)

**Layout Family**：非上述 family — composite / multi-section（多區塊組合，自 own layout）。

**檔案結構**:檔案拆分架構(12 file split matrix)與工程決策史屬 code home — 詳 `data-table.tsx` 檔頭 docblock(2026-06-11 遷移,Level 4;spec 只管設計語言)。

---

## 何時用

- **結構化資料列表**：專案列表、使用者管理、訂單清單、商品管理、報表檢視
- **需要排序 / 篩選 / 分頁的資料**：100+ 筆需要探索、搜尋、縮小範圍
- **需要多欄位對齊掃視的資料**：財務報表（數字右對齊縱向比較）、日期時間序列
- **需要 inline 編輯 cell** 的資料（editable table mode）
- **簡單展示也用 DataTable**（最少 config）——不維護第二個靜態 Table 元件

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 唯讀的 key-value 展示（profile 屬性列表）| `DescriptionList` | DataTable 是多 row 集合，DescriptionList 是單一實體的屬性 |
| 深層階層結構（部門 / 資料夾 tree）| `TreeView` | DataTable 支援淺層 nested-rows（L4 展開子列），但深層多階縮排 + 大量節點的 folder/dept tree 語意仍屬 TreeView |
| 卡片式瀏覽（圖文並列）| 自訂 grid / list | Table 是密集 row，不適合大圖 |
| 只有 2-3 筆且不需互動 | 直接 `<dl>` 或自訂 layout | DataTable 的 overhead 對小資料集過度工程 |
| 試算表（公式 / cell-level 計算）| 超出範圍，用專門試算表 library | DataTable 的 `spreadsheetMode` 支援跨 cell 選取 / Shift 矩形範圍 / 方向鍵導覽 / cell 編輯,但不做公式或 cell-level 計算 |
| 需要複雜群組 header + 合併 cell | 自訂或 TanStack 原始 API | DataTable 對 header group 的抽象層有限 |

---

## 層級架構(每一層建立在前一層之上,可獨立啟用)

| 層級 | 能力 | 狀態 |
|------|------|------|
| **L1 基礎結構** | 骨架、尺寸、border、色彩、高度模式、行高模式 | ✅ 完成(本文件 L1 段)|
| **L2 選取** | row selection、checkbox、單/多選、bulk action 整合 | ✅ 完成(本文件 L2 段)|
| **L3 欄位互動** | 排序(本文件 L3)、resize、reorder、pin、顯示隱藏 | ✅ 完成(sort + resize + reorder + pin + visibility 全 props 支援:`enableColumnResize` / `enableColumnReorder` / `columnVisibility` / `pinnedLeftColumns` / `pinnedRightColumns`,見 `data-table.tsx` `DataTableProps` 宣告)|
| **L4 資料操作 + Cell 能力** | 進階篩選(本文件 L4 Filter)、inline edit、nested rows、row drag(本文件 L4 段)| ✅ Filter / Inline edit / Nested rows / Row drag v3 完成(+ virtualization fix) |
| **L5 進階** | **分頁(本文件 L5 段)**、分組、搜尋、tree data v2 enhancements、export CSV/XLSX | ✅ 分頁完成(2026-07-06);其餘待 v2 |

---

## L1：基礎結構

### 一、Table Size

DataTable 有三種尺寸（`sm`、`md`、`lg`），透過 `size` prop 控制。**Size 不等於 density。** Size 是這張表格的結構決策（需要多緊湊），density 是全域的使用者偏好。同一頁可以有不同 size 的表格，density 全頁一致。

**列高 token**(DataTable 自己的值):宣告住 `data-table.css`(預設 / 寬鬆密度覆寫 / 鎖回標準密度三段同檔;2026-11-11 從 `tokens/uiSize/uiSize.css` 搬來,值不變),Tailwind 寫法 `h-table-row-sm` / `h-table-row-md` / `h-table-row-lg`(轉接名同檔)。寬鬆密度三檔統一 +0.5rem(+8px)。產品可不可以讀:本規格只在「Inline create row」那一段點名(列高 3 顆 + 儲存格左右內距,讀來對齊、不可覆寫);其餘表格的值產品不讀(分類表 `../../tokens/token-registry.json`;user 2026-11-10 token 第 4 題甲)。

**儲存格滑過外框色 `--table-cell-hover-outline-color`**(DataTable 自己的值,沒有預設宣告):可編輯儲存格的滑過外框由 Field 畫(`../Field/field-wrapper.tsx` `nakedCellEditableDisplayHover`,讀 `var(--table-cell-hover-outline-color, var(--border-hover))`;沒設 = 一般的滑過深框)。只有一種情況表格會設它:`experimentalSpreadsheetOverlay` 開著時,儲存格本身設成 `transparent`,把滑過框交給試算表模式的覆蓋層畫(`data-table.tsx`;2026-05-10 Slice D「one geometry owner, two paint owners」)。拿掉表格這顆值就沒有意義 → 表格的值,產品不讀不寫。2026-11-15 前叫 `--cell-hover-outline-color`、說明寫在 `../Field/field.spec.md`:名字開頭對不到任何主人、規格又不在主人那裡(`../../tokens/token-system.spec.md` 規則 1),改名並把說明搬來這裡,值與行為不變(稽核 P16)。

| Token | md density | lg density |
|-------|-----------|-----------|
| `--table-row-sm` | 2rem (32px) | 2.5rem (40px) |
| `--table-row-md` | 2.5rem (40px) | 3rem (48px) |
| `--table-row-lg` | 3rem (48px) | 3.5rem (56px) |

水平 padding 固定 `--table-cell-px`,不隨 size 或 density 變化;值與「form / cell 同一條 12 的內容溝槽」的理由住 `../../tokens/uiSize/uiSize.spec.md`「Field Horizontal Padding」的「與 `--table-cell-px` 的關係」那段,本檔不重述。**內容線 = 表頭字**(2026-11-25):格裡第一個看得見的東西(字、Tag、頭像、勾選框)在格子左緣往內 `--table-cell-px`,與表頭字同一條線(表頭一律靠左,見「七、Column Type」「對齊只作用在儲存格內容」那句);靠右的欄(數字、金額)是右緣往內 `--table-cell-px`;靜止、滑過、編輯中都在這條線上、不跳。格裡的欄位控件(Field 無框款)怎麼讓出自己的框寬 → `../Field/field-controls.spec.md`「軸二 variant」那句。閘 `scripts/reading-context-invariant.mjs` G7。垂直方向由行高模式決定(見第四節)。

**Cell / header 字級隨 size,對齊 Field family。** 三種 size 的 cell 與 header 預設字級**必與同 size 的 Field 一致**:`sm`/`md` → `text-body`(14px)、`lg` → `text-body-lg`(16px),SSOT = `fieldDisplayTextClass()`(`field-wrapper.tsx`)。`lg` 行高放大時字級同步放大,避免「字小、行高大」失衡。**機制**:typed cell 由各自 Field 控件吃 `size` 自動套用(cell-registry 各 cell view mode 必傳 `size`,**禁漏傳**否則 fallback md 卡 14px);header 與非-Field 內容(consumer 自訂 cell)由 cell wrapper / header `cn(fieldDisplayTextClass(size))` 套用。`1lh`-based cell-py 公式(見第四節)隨字級自動吸收,row 高不變。

### 二、高度模式(有高度約束 vs 無高度約束,決定可用的功能組合)

**參數名 = `maxHeight`**(2026-11-15 起;舊名 `height` 已移除、不留舊名 —— 0.x 相容政策,`ds-canonical/references/props-naming.md`「相容政策」)。表格**永遠跟著資料長高**,這個參數只決定**上限** —— 2026-11-15 前它叫 `height`,
名字跟行為不一致(audit-r7 VERIFY 推翻 INV-08:`'100%'` 不是撐滿、`'400px'` 不是高度,兩者都是上限)。【AI 推導 2026-11-15:user 原話與決策頁第四題都沒有點名 DataTable;是 AI 把 user 2026-11-11 回覆的「尺寸:甲」(甲 = 決策頁選項原文,AI 擬、user 選:「……高度同理;上下限叫 minWidth / maxWidth;……」)套到這個參數,加上 audit-r7「它其實是上限」的盤點】
改成 `maxHeight`。上限套在哪:固定長度(`maxHeight={300}`)管**表身**(資料列捲動區),表頭另計(2026-11-15 實量「容器高度」範例 50 筆 → 整張表 342 = 表頭 40 + 表身 300 + 上下外框 2);`"100%"` 管**整張表**(父層格子),表身拿扣掉表頭後的剩餘。舊寫法升版對照(同一條程式路徑、畫面相同):`height="auto"` → `maxHeight="none"`、`height="400px"` → `maxHeight={400}`(數字 = px;CSS 長度字串照收)、`height="100%"` → `maxHeight="100%"`。
不改成 `height="fill"`:`fill` 在全 DS 是「永遠撐滿」(Dialog `height="fill"`),表格的 `100%` 是「依內容、上限是格子」,用同一個字會造成同名不同義(audit-r7 VERIFY)。

- **有高度約束**(固定 `maxHeight={400}` 等具體 px/rem,或 `maxHeight="100%"` 由父 flex 提供約束——都走相同 cap 行為,無 dead surface):資料少→outer 內容高度;資料多→撐到上限後內部 scroll(虛擬捲動啟用,header 固定)。**填滿高度量的是 outer 真正拿到的格子**(2026-09-29,待辦總帳 OE3):父層**內容盒**(扣 padding / border)減掉同一個流向裡的剛性兄弟(工具列、分頁列;`flex-grow > 0` 的兄弟不扣)與 gap;表頭與每個兄弟都在觀察名單上(表頭變高、分頁列後出現都會重算)。同一個父層放兩張填滿高度的表格不支援(各給自己的格子)。閘 `scripts/data-table-invariants.mjs` I37。填滿高度的表格根節點帶 `data-dt-fill-height`(量具認「高度跟著格子走」用;`scripts/data-table-scrollbar-visibility.mjs` E「格子縮 1–3px 不得裁切」只量帶這個標記的表 —— 固定 px 高度比格子大時被裁,是格子給得不夠,不在這條保證內)。
- **無高度約束**(`maxHeight="none"`):內容決定高度,table 框只包住內容;適合少量資料、預覽、嵌入式表格。犧牲:無虛擬捲動(全部渲染)、header 隨頁面捲走、水平捲軸在 table 最底部——這些不是 bug,是模式的取捨
- **虛擬捲動什麼時候啟用**(2026-10-21 補明文,r1b DT-09):三個條件同時成立 —— 有高度約束、沒開分頁(兩者互斥,見「L5:分頁」)、目前的列數**超過 30**(`data-table.tsx` `VIRTUAL_THRESHOLD`)。30 筆以內一律直接渲染:小資料虛擬化沒有效益,還會在第一幀出現「0 列 → N 列」的跳動(同常數旁的註解)。**要不要傳上限**:資料會超過 30 筆、或筆數會隨使用者資料成長,而且表格要待在有限的高度裡 → 傳固定 `maxHeight` 或 `maxHeight="100%"`;只有幾筆、表格就該跟著頁面一起捲 → `maxHeight="none"`。這個數字只住在這一句與 `VIRTUAL_THRESHOLD`;設計原則「虛擬捲動時機」與範例說明引同一個數字(閘 `scripts/data-table-tree-view-doc-invariant.mjs` P2)。2026-10-21 前規格沒有數字,教學頁的四個門檻數字彼此矛盾、也都不是程式的門檻
- **編輯中不會被捲走**(2026-11-16,A25;2026-11-05 審查 D2 首次記錄,缺陷登記 `./data-table-known-defects.spec.md` X):編輯中的那一列永遠留在虛擬範圍裡(`data-table.tsx` `editingRowIndexes` → rangeExtractor;找編輯列用格鍵的反函式精確比 `lib/editing-rows.ts` `editingRowIndexesOf`,不用前綴代理,判定表 `scripts/test-data-table-editing-rows.mjs`),捲出視窗只是看不到,捲回來編輯框、焦點與草稿都還在 —— 修前列被卸載,一般 inlineEdit 打到一半的內容沒提交也沒提示就丟了、覆蓋層編輯器焦點掉到 body。閘 `scripts/data-table-invariants.mjs` I39。
- **虛擬捲動的列高估計 = 表身實際生效的列高 token**【AI 推導 2026-11-14;工程不變式,user 沒有逐字講過;出處 = 稽核 R7-03、第四批審查第 7 條】:沒有傳 `estimateRowHeight` 時,還沒畫出來的列一律用表身讀到的 `--table-row-{size}` 估,不用寫死的數字。表格所在那一區的密度在掛載之後才改變 —— 祖先只寫 `data-ui-size`、或才加上 `data-density`(解析順序見 `../../tokens/density/density.spec.md`「同一個元素帶兩種屬性」)、或整頁密度切換 —— 估計值跟著更新。為什麼:估計值與實際列高差一點,每一列進場都要重算全部列的位置並補償捲動位置(`data-table.tsx`「estimate 預設 size-aware 對齊 token」那一段的註解)。閘 `scripts/data-table-row-estimate-density-invariant.mjs`(「大量資料」那則掛載後、區塊只寫 `data-ui-size`、掛載後才在中間層加 `data-density`、整頁密度切換四格,捲動總高 = 列數 × 畫出來的列高;從頂端量;另有一格「捲到中段才換密度」,見下句)。**捲到中段才換密度**【AI 推導 2026-11-17,user 沒有提過;A7 研究實量到的產品缺陷】:估計值一變就清一次虛擬捲動的量測快取、全部列照新列高重排,並把捲動位置換算回原本在視窗頂端的那一列(新起點 + 原本露出的比例 × 新列高)—— 畫面上留著的仍是同一批列、捲動總高 = 列數 × 新列高。修前(2026-11-14 實量)總高只更新一部分(一萬列 440,080,應 480,000),捲軸長度偏約 8%、往回捲時逐列補正,原因是虛擬捲動的位置快取只從「量到尺寸有變的最小列號」往後重算、估計函式換了不算。

### 三、三區域架構（AG Grid 模式:left / center / right 三個 row container,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L56-L58）

Table 分三層:
- **Header**(固定頂部,結構性地在 scroll 容器外、body 上方——不用 CSS sticky,永遠固定在頂部):含 left / center / right 三區,center 區與 body center 的水平捲動 JS 同步 scrollLeft(center-header 跟隨 center-body 捲動位置,同步機制見「捲軸」段 + `data-table.tsx`)。**2026-11-16 註記**:Q2b(表頭與表身放進同一個捲動盒 + 表頭黏頂 + 代理捲軸,修掉表頭晚表身一格與缺陷 O)是 AI 的決定、不是 user 拍板(2026-10-13 AI 告訴 user 這題「不需要你決定」;user 那天的「照你建議做到完美並自行驗證到完美」回的是表格連結格甲 / 乙)。11-06 第一次、11-16 在 PR #172 重做(f25257d8)兩次都在 CI 捲動閘受阻:11-16 那次 dpr1 / dpr2 兩支感知閘在每秒 4500px 慣性捲動 5 次量測全部整窗跳轉作廢(兩容器結構同一關綠),釘選欄追蹤 checkerboard 與 main 同為 0;CDP 追蹤歸因成本在主執行緒以外(viz 約 1.28×)。user 2026-11-17 在決策頁 r10 第 1 題選先不上(https://claude.ai/artifact/3oF2DyBps73ujPDkzD88CQ),原話「先不上啊，之前不是說表格更新有很多任務要一起規劃？包括所有我們有用的套件都要更新並重新對標最新版的 ag grid 然後把整個架構更新包括捲動的機制與設計，反正要全部對標才符合我們之前定義的修改標準吧？因為這樣有問題才有東西可以查證啊，我記得上述這些本來就有記載吧？所以現在還不是時機吧？等你把所有該做的任務都做完再說吧？」;Q2b 併入 A101 一次到位升級,本條照舊。
  **底色與下分隔線分屬兩個宿主**(2026-09-04 定案,兩者的約束不同):
  - **底色**畫在三個 header panel 上(`HEADER_PANEL = 'bg-muted'`),row 不畫 —— `--muted` 半透明,**只准疊一層**,疊兩層會出現深淺差;讓給垂直捲軸的那條 strip 因為在 center panel 內,所以自動同色。
  - **下分隔線**畫在**表頭列群組**(`.dtHeaderRowGroup::after`)上,一條橫貫整表。三個理由缺一不可:
    (a) 用 `border-b` 會讓 panel 從 40 變 41(body row 的線含在 `rowHeight` 的 border-box 內,而 panel 沒指定高度),表頭比每一列高 1px;
    (b) **不能畫在 header panel 上**:center header panel 是**捲動容器**,而絕對定位的子元素屬於捲動溢位內容,會跟著內容位移 —— 實測捲到底(`scrollLeft` = 382)時線的左緣跑到 x = −265,右側 382px 完全沒有線,缺口寬度恆等於 `scrollLeft`。列群組不捲動也不裁切,線因此天生橫貫整表(含 strip),也不會有分段接縫;
    (c) 順帶消掉一個一個元素只有一個 `::after` 的碰撞:左右 header panel 同時掛凍結邊界線 `.dtPanelBoundaryRight/Left::after`,若下分隔線也用 `::after`,兩條規則會合併成 `left:0 right:0 top:0 bottom:0 width:1px height:1px` = 角落一個 1×1 的點,**兩條線同時消失**(2026-09-04 user 回報「為何pin住的欄位header最右邊的分隔線消失了？」與表頭下方分隔線沒延伸到底(轉述)的共同根因,由 7a8a2c3a 引入、同日修正)。
  機械閘 `I13` 因此必須**取像素**且必須**涵蓋捲動後的狀態**:第一版 I13 比的是 `getComputedStyle(::after).height` 與 border-box 高,兩個真 bug 都從這個盲點溜過去(見不變條件 (8))。
- **Body viewport**:含 left / center / right 三區;center-body 是唯一的水平 scroll container、也是垂直 scroll container(`overflow-y-auto`),left / right body 不自行捲動(`overflow-hidden`;`scrollTop` 由 center 的 `onScroll` 同步兩側,而任何非 center 區被瀏覽器自己捲動(焦點捲動等)都先導回 center、再由 center 校準三區 —— **雙向收斂、真相源仍只有 center**,見缺陷 C;AR44:V scroll 移進 region 自身,讓水平捲軸落在可視視窗底部,不必捲到內容底才看到)
- **Left / Right 區**:寬度 = 該區欄寬總和,**算出來的不是量出來的**(見不變條件 (9)),不吃水平捲動;frozen 邊界線是 **1px 偽元素**(`width:1px background:var(--divider)`,不佔 box model、不被 Windows 懸浮捲軸蓋 — 2026-05-12 自 `border-divider` 改制的理由保留),分兩段畫、**宿主不同**:表頭段在 header panel 上(`.dtPanelBoundaryRight/Left::after`,panel 高就是 40,`bottom:0` 即到底);列區段在**列區外層**上(`.dtLeftBoundary::before` / `.dtRightBoundary::after`,位置由 `--table-pinned-left-w` / `--table-pinned-right-w` 給,與面板寬同一個數字)。**列區段不能畫在釘選面板上**:面板自己是 `overflow:hidden`,而 `overflow` 的裁切邊是 **padding box**,面板底部那條等同水平捲軸高的透明 border 在它外面 —— 線無論怎麼負向延伸都畫不出來(2026-09-04 一度用 `bottom: calc(-1 * var(--dt-hscroll-gutter))`,版面盒延伸了、像素沒有,是假宣稱)。外層不裁切也不捲動,兩段相接即為視覺整欄高度、頂天立地。**畫線機制統一鐵律(2026-08-20 user 拍板)**:全表 1px 線(欄間短線 / 凍結邊界 / 外框)一律「元素/border」機制,**禁用陰影畫線** — 非整數縮放與 Retina 下瀏覽器對陰影與背景色盒的柵格化取整不同,會讓同規格的線出現 1 vs 2 實體像素的粗細分家(2026-08-20 user 報修錨例);**Center 區**:flex-1,水平 overflow 自行處理

完整 class / overflow 規則見 `data-table.tsx`。

**固定行高確保跨 region 對齊。** 所有 row 用 `h-table-row-{size}`，三個 region 的 row 精確同高。

**Header/body region 寬度同步。** left 與沒有 `rowActions` 的 right 面板:寬度由 Σ 解析欄寬算出,header 與 body 面板寫同一個數字(不變條件 (9));只有 `hasRowActions` 的右面板例外 —— header 面板寬由內容決定(columns + actions),body 面板量測 header 同步(登記的殘留,見六之二之零)。機制見 `data-table.tsx`。(2026-09-05 更正:原句「body region 量測 header 寬度同步」是全面量測年代的敘述,與第六節「算出來的不是量出來的」矛盾。)

### 四、行高模式

Table 層級的模式切換，不是 column 層級:同一張表的列高只有一套規則,不會一欄自動長高、另一欄固定。(AG Grid 的固定列高 `rowHeight` 在表格層級,但自動列高 `autoHeight` 是逐欄設定,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/colDef.ts#L603-L608 —— 本 DS 刻意不跟。)**怎麼選**【AI 推導:由下面兩條推得,2026-11-27】:有任何一格要完整顯示超過一行(描述、備註,或自訂儲存格裡上下兩行的內容,例:頭像 + 名字 + email)→ `rowHeight="hug"`;全部單行 → 不寫(固定行高)。選了就照那一條的對齊,不另設:固定 = 垂直置中;自動 = 頂部對齊,單行的格與多行格的第一行同高(兩者上內距相同)。不另開「自動行高時整列置中」【AI 判讀:問句方向】—— 152 決策頁第 10 題 user(問句)「我們的 table很明確就是分兩種吧？消費者看到底是要固定高的還是動態高的table row,然後就自動依循對應的ds設計原則就好？若是的話只要確保從決策到進入這兩條路都是通的且合乎規範就好吧？」(交接資料夾 `notes/decisions/decide152-db/answers/latest.json` q11)。

- **固定行高（預設，適合大多數場景）**：所有 row 同高、內容垂直置中——文字、tag、badge、avatar 等不同高度的元件都自然居中，不需處理對齊；文字一律截斷不換行（column 的 `wrap: true` 被忽略）
- **自動行高（適合描述、備註等需完整顯示的欄位）**：row 高度由最高的 cell 決定;**第一行規則:同一列每一格的第一行,中線都在「列頂 + 標準列高 ÷ 2」,多出來的高度一律往下長 —— 由格子保證、不由內容保證**(下方「第一行盒」;單行列高 = 標準列高,另加下方登記的 1px 分隔線殘差);`wrap: true` 的欄位可換行撐高 row。固定行高的列不受這條影響(整格置中本來就落在同一條線);固定表裡有錯誤訊息的列在程式裡是自動列(`data-table.tsx` `effectiveAutoRow`),照這條

**參數**:`<DataTable rowHeight="hug">` = 自動行高;不寫 = 固定行高。寫法跟 `width="hug"` 同一套(`../../../ds-canonical/references/props-naming.md`「尺寸參數」:高度同理,`autoHeight` 這類名字不准用)。2026-11-17 前叫 `autoRowHeight`(布林),已移除、不留舊名 —— 改名紀錄在變更帳本 `0.1.0-beta.149` 的 `DataTableProps.autoRowHeight`(帶 `fix`,`qijenchen-ds-codemod upgrade` 自動改)。依據:決策頁 r10 第 5 題甲(AI 擬、AI 建議;選項原文「例如 rowHeight="hug"；不寫 = 固定列高」),user 2026-11-17 對這題沒有留言,同日回「我把我有意見的部分都留言了，沒意見的部分照你建議」= 採甲;不留舊名依 user 2026-11-15 原話(逐字):「我認為還是 beta 的狀況下都不要再顧及所有向後相容的部分，確保ds可以如期運作並乾淨才是重點，反正你發版的時候會有release note,大家自己看release note去更新就好了 看我上述說的是否合理，若合理看有哪些地方要調整才能永遠達到我要求的工作流程」(props-naming.md「相容政策」)。

**垂直內距公式（SSOT，`data-table.css`）**:

```
--table-cell-py = (var(--table-row-{size}) - 1lh) / 2 - 1px
```

`- 1px` **不是微調,是公式的前提**:view 態的內容載體(Field / Textarea 的 `view × naked`)自帶一圈 1px 透明上下框,那是 read↔edit 零跳的幾何佔位(`field-controls.spec.md`;世界級同做法:Bootstrap `.form-control-plaintext`(`border: solid transparent; border-width: $input-border-width 0;`,https://github.com/twbs/bootstrap/blob/v5.3.8/scss/forms/_form-control.scss#L120-L129)、Atlassian inline-edit read-view(透明框,https://cdn.jsdelivr.net/npm/@atlaskit/inline-edit@16.4.5/dist/es2019/internal/read-view.compiled.css)),所以實際內容高是 **1lh + 2px** 而不是 1lh。固定行高把這 2px 吸收掉(高度被 `h-table-row-*` 釘死 + `overflow-hidden`),**自動行高是由內容反推高度,2px 會直接進總高**。Field 家族的 `--field-control-py-*`(`tokens/uiSize/uiSize.css`)為了同一個理由本來就帶 `- 1px`,兩式現在同型。**這個前提只對載體成立**(文字 / 數字 / 金額 / 可編輯網址 / 多行文字);其餘內容(下拉 / 日期 / 時間 / 人員 / 多人 / 勾選框 / 開關 / 唯讀網址 / 標籤、自訂格、選取格、展開箭頭、列操作鈕)高度各不相同,所以**第一行盒由格子給**(2026-11-28 BL-045):自動行高且不在編輯的格,內層包裝不撐滿整列、最小高 = `--table-first-line`(一行字 + 2 × `--field-border-width` = 編輯框的第一行;`data-table.css` 註冊成長度、每一格用自己的字級算好)、比它矮的置中、比它高的多行內容從盒頂開始(載體剛好等高,位置不變);選取格的勾選框 / 單選鈕與列操作鈕放進「第一行槽」(高 = 盒高,24px 鈕上下等量溢出、不把列撐高;兩格補資料格同一份字級);巢狀展開箭頭的槽同一個盒;DS 的 Tag 區(單選標籤 / 多選 / 多人)檢視與編輯都只佔一行(`../Field/field-controls.spec.md`「Tag 自己的 y」格內那一條)。進入編輯時編輯框的第一行就是同一個盒 → 第一行位移 0、列高不變。**不用「補上下內距」**:那會讓沒放進槽的 24px 自訂內容比最小高 + 置中更糟(md 列 42 → 44)。世界級同一條:AG Grid 原始碼註解「use line height rather than flex align to centre single line text within a default height row, because if the row is made larger than the default height then we want all additional space to go at the bottom」「cell widgets like checkboxes don't respond to line-height, so set their height to vertically centre them」(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L64-L71 、#L138)。

**固定行高不受此項影響有代數理由**:置中盒的位置 = `(H − c) / 2`,與 padding 無關;改公式只會讓 header cell 的盒子從 40 縮到 38(row 仍 40、內容仍置中),而欄寬把手的 1px 線因為 inset 也是 `--table-cell-py`,兩邊同縮、線長不變(實測 21 → 21)。

**機械閘**:`scripts/data-table-invariants.mjs` I7 驗固定行高 == token、**I14 驗自動行高單行 == token,且每一格第一行中線 = 標準列高 ÷ 2**(±0.5;13 種註冊格唯讀 + 可編輯、自訂格、`DataTableCellContent`、選取、展開箭頭、列操作、釘選、空的多行文字格、錯誤列、多列 Tag、寬鬆密度,逐 sm/md/lg;夾具 = test-only「第一行對齊夾具」)、**I1–I4** 另驗自動行高進入編輯第一行位移 ≤ 0.5、列高不變。2026-09-04 之前只有 I7,所以這 2px 靜默存在。

> **已知殘差(刻意不修)**:修正後單行自動 row = token + 1(那 1px 是列的下分隔線,在 border-box 之外),固定 row = token(分隔線含在 border-box 內)。這是「分隔線在不在高度預算裡」的結構性差異,不是同一個 bug;要抹平得寫成 `- 1.5px`,公式會失去可讀性,而且同一張表內所有 row 同模式所以看不出來。

### 五、Header vs Body 的視覺區隔

**兩種垂直分隔線：**

| 類型 | 範圍 | 適用 |
|------|------|------|
| Header 分隔線 | 僅 header 區域（上下留 padding） | 一般非 frozen 欄位之間 |
| Frozen 邊界線 | **整欄高度**(表頭頂端到表格底緣,**貫穿水平捲軸帶**) | frozen column 與 scrollable area 的交界。2026-09-04 起列區段畫在不裁切的列區外層上,所以有水平捲軸時線也一路畫到 border-box 底,不再停在捲軸帶上緣。與 v33.3.2 一致(它特地讓 `.ag-body-horizontal-scroll` 的 spacer 也帶 border 讓線貫穿);先前「只到列區底」的寫法連同其 DS-自有 rationale 一併作廢。|

一般 column 只在 header 有短線——body 的欄位邊界由 header 引導，不需額外視覺噪音。但 frozen column 的邊界是結構性的分隔（固定區域 vs 捲動區域），需要全高度的線來明確標示。Row actions 欄本質上是 frozen right column，左邊界也使用 full-height 分隔線。

#### 三種垂直分隔線的**畫法歸屬**,以及選取欄為何會漏掉(2026-09-24 root cause)

上表原本只列兩種。**實際有三種**,而且三種各由**不同元件**負責畫 —— 這就是選取欄漏線的根因:

| 種類 | 幾何 | 誰畫的 | 什麼情況下不會被畫 |
|---|---|---|---|
| **表頭欄間短線** | 一個行高(`1lh`),垂直置中 | 畫在 **`ResizeHandle` 那個區塊**裡(`showLine` + `lineInsetStart/End="var(--table-cell-py)"`)。進入條件是 `if (!showDivider && !isResizable) return null` —— **只要該畫線就會渲染,與可不可調寬無關** | **選取欄有自己的 early-return 分支,到不了這一段**—— 它是 `headerCellEl` 裡**唯一**這樣的欄。拖拉欄與列動作欄走一般分支,所以有線 |
| **凍結邊界線** | 整欄高度,貫穿水平捲軸帶 | `dtPanelBoundaryLeft/Right` 畫在面板上 | 非面板邊界的欄 |
| **列身欄間線**(僅 inline edit / spreadsheet 模式)| 整格高度 | cell 自己的 `.dtCellGrid` | 選取欄的 render 分支在套上這個 class **之前就 early-return** |

⛔ **這一段的第一版寫錯過,同日更正**:原本寫「系統欄不可調寬 → 不渲染 `ResizeHandle` → 永遠沒線」。**不可調寬不是原因** —— 實測 `with-bulk-actions` 那則故事 `enableColumnResize` 預設 `false`、全部欄位都不可調寬,卻有 5 條表頭線。**兩件事同時成立 ≠ 前者導致後者**;真正的因是 early-return。

**Root cause 一句話:規範用「這是哪一種邊界」定義線,程式碼卻用「這裡剛好渲染了哪個元件」畫線。**
兩者在多數欄位上碰巧一致,所以看起來沒事;**一旦某一欄不渲染那個元件,線就靜默消失,而且沒有任何訊號**。
這是 M37「用一個當時剛好成立的觀察量代替要保證的性質」的標準形狀:
要保證的是「這是一個欄邊界」,實際判的是「這裡有沒有 `ResizeHandle`」。

**歷史怎麼走到這一步**:選取欄原本有自己的 ad-hoc 規則
(`[data-column-id="__select__"]:not(:last-child)` 加 border-right),2026-05-12 退役,
註解寫的理由是「走 inlineEdit canonical」—— 但那句話從來沒有被驗證過:
`dtCellGrid` 碰不到選取欄的 render 分支,`ResizeHandle` 也不會在系統欄渲染。
**退役一條規則時說「改由某某接手」,卻沒有當場驗證某某真的作用得到那個對象** —— 同一族的判準見
`ds-canonical/skills/design-system-audit/references/historical-bugs.md`。

**2026-09-24 補線時我自己又踩了同一族三次**(全部由 user 抓到,留檔警惕):
1. 直接把列身的 `.dtCellGrid`(整格高)套到表頭 → 表頭出現 30px 全高線、隔壁是 21px 短線。
   **一般非 frozen 欄的線不是整高,整高只屬於 frozen 邊界** —— 上表第一行就寫著,我沒讀就照抄隔壁。
2. 給表頭加 `self-stretch` → 表頭格變 39、隔壁 38。**其他表頭格是內容高 + 列的 `align-items:center` 置中**,
   把一般欄撐滿等於把它當成 frozen 在畫。
3. 線的內縮寫成 `top/bottom: var(--table-cell-py)` → 得到 16px,隔壁 21px。
   因為那個 calc 含 `1lh`,而選取欄沒帶表頭字級 class,繼承到根字級(16/24)算出 7,隔壁是 14/21 算出 8.5。
   **正解是直接寫 `height: 1lh` + 垂直置中**,不依賴格子自己的高度與字級推導。

**判準(寫任何一條線之前)**:先答「這是哪一種邊界」,再去看**那一種**的幾何與畫法,
**不要看隔壁那一格怎麼寫就照抄** —— 隔壁可能是另一種邊界,或是靠某個這一欄不會渲染的元件在畫。

**Header 文字弱化。** Header 是結構標籤，不是資訊本體。字體與 body 相同但使用次要文字色，搭配 muted 背景拉出層級，讓視覺重心留在 body 的資料上。

### 六、外框規則

**邊框標記「這裡有使用者看不到的內容」。** 沒有邊框時，使用者無法判斷內容是否有溢出。加框的條件（滿足任一即加）：**垂直捲動**（有高度約束，內容超出容器）／**水平溢出**（欄位總寬超過容器）／**有 frozen column**（固定欄與捲動區域的分界線需要外框歸屬）／**全表 inline edit**（可編輯容器需要邊界提示）。

不加框時，最後一行保留底線自然收尾。加框時最後一行底線去掉，避免與外框 double border。**Prop**：`bordered`（boolean，預設 `true`）。多數場景（有高度約束的虛擬捲動 / frozen column / inline edit 表）都應保持預設；只在**資料量極少、無溢出、嵌在 Card / Section 內已有外框**的展示型場景傳 `bordered={false}` 讓最外層視覺收尾。

### 六之二、Column 寬度 API + 不變條件(2026-05-06 v14.3)

**Column 數量不是品質判準。** 單欄 DataTable 是有效用法（例如只需選取名稱的清單、窄容器中的唯一核心屬性）；`columns` 的數量由業務 schema 決定，不得用「至少兩欄」類 hook 把單欄當成 minimal mock。品質應檢查欄位語意、真實資料與容器布局，不是欄位數。

**命名**:`meta.width` / `meta.minWidth` / `meta.maxWidth`(px)。**不用 TanStack `size`** — DS 內 `size` 既定為 `'sm'|'md'|'lg'` density(49+ 處),避 namespace 衝突。內部 pre-process copy 到 TanStack root,resize feature 正常;同一欄同時寫了 root `size` / `minSize` / `maxSize` 與 meta 時 **meta 一律勝出**(2026-11-16 起;之前是 root 勝出,理由只有相容,已移除 —— `../../../ds-canonical/references/props-naming.md`「相容政策」)。No-resize default:`width` = reserve(cell ≥ width,flex 可 grow,不可 shrink)。`enableColumnResize=true`:`width` = 初始,`minWidth` = 拖拉下限(default 80)。**不變條件(invariants,L2 test + hook 守)**:(1) cell width = column width(跟 padding/state/mode 無關)(2) view↔edit cell width 0 delta (3) view↔edit cell height 0 delta(textarea `field-sizing:content`)(4) Field 填滿 cell 高度(1px 容差於 cell.border-r)(5) No-resize column ≥ meta.width。(6) **欄寬只算一次,header 與 body 寫同一個整數**(橫軸)。這是 AG Grid v33(= 我們對照的那一代,header 同樣是獨立 viewport 靠 JS 同步)的模型(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L428-L431、https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts#L129-L135):欄寬算進 `AgColumn.actualWidth`,`headerCellCtrl` 與 `cellPositionFeature` 各自把**同一個整數**寫成 `style.width`。舊作法把分配交給 CSS flex(`flex: 1 1 baseSize`),由瀏覽器在 header 與 body **兩個容器各跑一次**;只要可用寬度差一點(垂直捲軸 15px、border、取整),`flex-grow: 1` 就把差額**平均攤到每一欄並逐欄累積**(實測 7 欄:0 / 2.1 / 4.3 / 6.4 / 8.6 / 10.7 / 12.9,增量恰為 15/7;4 欄增量恰為 15/4)。現作法:`distributeColumnWidths(bases, maxes, available)` 算一次,`available` **一律取 body 的內容寬**(較窄的那個),取整用**前綴和游標**(`round(累積理想 − 累積已配)`,同 AG Grid `columnFlexService`)讓誤差被下一欄吸收、上限 ±0.5px 不累積,餘數補給最後一欄;撞到 `maxSize` 的欄先凍結再重分配。header 比 body 多出來的寬度變成**尾端空白**,由 panel 的表頭底色蓋住 —— 對應 AG Grid `CenterWidthFeature` 的 `addSpacer`;header 內層 wrapper 的 `minWidth` 因此要 `+ vScrollbarSpacer`,否則捲到最右端 header 會少一個捲軸寬而落後(實測未補時 hMax 382 vs bMax 397)。反方向也要守:**header 內層 wrapper 帶 `overflow-x: clip`**,header 的可捲範圍只算內層盒、不算凸出去的東西 —— 最後一欄的欄寬把手刻意往外凸 3px(`../../patterns/resize-handle/resize-handle.tsx` `HIT_OUTSET`),沒裁時 header 多能捲 3px,在沒有讓位帶的表(捲軸不佔版面的機器、或沒有垂直捲軸的表)上指標停在表頭捲到最右,表頭就停在多出來的 3px、每欄錯 3px(2026-10-13 user 回報,待辦總帳 Q2a;根因與修法 → `data-table-known-defects.spec.md` V)。裁在內層盒 = 裁在捲動容器的邊界(內層盒寬 = max(面板寬, Σ欄寬 + spacer)),`../../patterns/resize-handle/resize-handle.spec.md`「面板 / 捲動容器的邊界把它裁掉是預期例外」。保險:center 被夾住、沒發 scroll 事件時,`onSecondaryScroll` 當場把次要區拉回 center 的位置。**原本的 `padding-inline-end` 補償已於 2026-09-03 移除**——它是 flex 模型下「讓兩次計算的輸入相等」的權宜,欄寬改成算一次後不再需要。拖拉欄寬模式(`enableColumnResize`)本來就兩邊同源(同一個 `getSize()`),不進這條路。**三個區都適用**(2026-09-03 補):v33 的 `HeaderCellCtrl.setupWidth` 與 `CellPositionFeature.onWidthChanged` 不分區,釘選欄只是不參與 flex 分配、不是不走「算一次」;釘選欄的解析寬 = `round(getSize())`。**機械閘**:`scripts/test-distribute-column-widths.mjs`(純函式單測 17 條,含 story 走不到的「撞上限凍結 → 重分配」分支)+ `scripts/data-table-invariants.mjs` 的 I11 / I11b(center,含模擬捲軸佔位)與 **I11c(三區各自斷言 header 寬 === cell 寬、左緣重合)**。演算法本體抽成獨立純模組 `column-widths.ts`,才能單測。

(7) **pinned 與 center 的可視列高必須一致**(縱軸,同一根因的孿生)。center body 自己有 `overflow-x:auto`,水平捲軸吃掉它 15px 高;pinned 區沒有捲軸 → pinned 比 center 多露出一條列(實測 300 vs 285),無高度限制時則是表格底緣出現 15px 階差。作法:補等高的**透明 `border-bottom`** 給 left / right body panel。**必須是 border 不是 padding**:`overflow` 的裁切邊是 **padding box**,padding 只會讓 `clientHeight` 不變、列直接畫進 padding 區(實測 padding 版本 `clientHeight` 仍 300,列從 y=784 畫到 799);border 在 padding box 外面,`clientHeight` 因此真的少 15(300 → 285),列才會被裁掉。透明 border 之下 panel 底色照樣畫(`background-clip` 預設 border-box)—— **前提是 panel 自己要宣告底色**,2026-09-04 起兩個釘選面板都帶 `bg-surface`(缺陷 R);同日起這條讓位帶上還疊一條 `overflow-x: scroll` 的裝飾帶,讓水平捲軸的凹槽在釘選區底下連續(缺陷 Q)。

(8) **守兩軸不變條件的機械閘必須取像素、且涵蓋捲動後的狀態**(M32;2026-09-04 兩個真 bug 的教訓,2026-09-05 補進清單 —— 第六節與缺陷 P 早就引用本條,但清單先前只列到 (7)):`getComputedStyle(::after).height` 或版面盒數字會被「版面盒延伸了、像素沒畫」(缺陷 P 的第一次嘗試)與「線隨 `scrollLeft` 位移」(第六節 (b))騙成假綠,所以 I13 取像素、並在 `scrollLeft` = max 時再量一次;同理 I11b / I12 在 gutter = 0 的 CI 上用 15px 透明邊框造出與真捲軸同值的量測,而不是只驗自然狀態。

(9) **釘選面板寬 = 該區解析寬總和,算出來的不是量出來的**(橫軸;2026-09-04 `f3fe9f2e`,2026-09-05 補進清單):left 面板與沒有 `rowActions` 的 right 面板都由 `panelWidth`(Σ `resolvedWidths`)算出,header 面板與 body 面板寫同一個數字,不再「量 header `offsetWidth` → state → 灌給 body」(首幀 0 與取整殘差一併消失)。對照 v33.3.2 [`pinnedColumnService.ts#L166-L192`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/pinnedColumns/pinnedColumnService.ts#L166-L192) `setupHeaderPinnedWidth`:寫進表頭釘選容器的是 `checkContainerWidths` 由 `visibleCols.getColsLeftWidth()` / `getDisplayedColumnsRightWidth()` 算出的 `leftWidth` / `rightWidth`([`#L40-L54`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/pinnedColumns/pinnedColumnService.ts#L40-L54)),不是量出來的。**唯一殘留**:`hasRowActions` 時右面板寬仍量 header(rowActions 是 consumer 任意 JSX、無宣告寬;見六之二之零「評估後不改」與缺陷 A / E)。**閘的邊界**(2026-09-05 稽核):I11c 斷言的是結果(三區 header 寬 === cell 寬、左緣重合),不鎖機制 —— 釘選欄若退回 `flex: 1 1 base` 而兩面板仍同寬,I11c 照樣綠;沒有斷言檢查釘選 cell 帶 `flex: 0 0 w` 或 cell 寬 === `round(getSize())`,登記為閘缺口。

**兩軸的量測**都由「每次 render 後」與 ResizeObserver 兩個來源驅動:列數變(分頁/篩選/展開)走前者(這類變化不一定改變被觀察元素的 box size,ResizeObserver 未必送通知),容器尺寸變(視窗/面板拖曳)走後者;**兩軸的補償都不碰 center body 自己的尺寸**(橫軸加在 header 內層 wrapper 的內容寬、縱軸加在 pinned panel 的 border-bottom),所以不形成量測迴圈。(**2026-09-03 更正**:此處原寫「padding 只加在 header 與 pinned 區」—— 兩處 padding 補償都已移除,橫軸改內容寬、縱軸改透明 border,舊敘述已失效。)整數量測刻意用 `offsetWidth/clientWidth`(同一座標系),**不可**改用 `getBoundingClientRect()`—— 縮放時它與 `clientWidth` 不同座標系會算錯;非整數縮放下的殘差實測 ≤ 0.33px(次像素,不可見)。**同一個理由適用於每一個「量出來、寫回 CSS 長度」的地方**(2026-10-13,待辦總帳 Q2c):`getBoundingClientRect()` 量的是畫面上的大小,祖先有 `transform: scale()`(Dialog / Popover 的 `zoom-in-95` 進場動畫、Storybook 工具列縮放)時是縮放後的值 ——右側操作欄寬(`hasRowActions` 時量 header)用 `offsetWidth`、多區自動行高與填滿高度用版面盒的 computed `height`(要小數時;`data-table.tsx` `layoutBoxHeight`)。修前實測 scale 0.8:操作欄 header 48 / body 38、填滿上限 690 → 552、三區列高 66 / 83 / 66;機械閘 `scripts/data-table-header-scroll-sync.mjs` T1–T3(scale 0.8 / 1.25 祖先下與不縮放時相等)。

**表頭底色只准疊一層(2026-09-03 user 抓到視覺落差)**:`--muted` 是**半透明**(light `oklch(0 0 0 / 4%)`、dark `oklch(1 0 0 / 8%)`),所以「底色畫在 header row、讓出的 strip 補在 panel」會在重疊處疊成兩層 —— strip 只有一層,在淺色比欄位區淺一階、深色反過來偏暗。**底色與下分隔線一律畫在三個 header panel 上(`HEADER_PANEL`),row 不畫**,strip 因此天生同色、兩個主題都一致。**同一個原則的世界級對照**:v33 的底色由 `.ag-header`(`width:100%` + `--ag-header-background-color`)畫一次(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_header.css#L1-L8),header cell 是 `position:absolute` 不會延伸到加寬處,所以加寬出來的空白天生就是 header 底色 —— **沒有第二層**,和我們「由橫跨 strip 的容器畫唯一一層、row/cell 不重畫」是同一招。(**2026-09-03 撤回**:先前這裡寫「AG Grid 的 `.ag-header-row::after` 是把 filler 放進 row 裡的一格」—— v33.3.2 原始碼裡 `.ag-header-row::after` 在 pinned / 捲軸這條路徑上沒有這個角色,該句無第一手證據支持,依 M22 撤回。MUI X 的 `GridScrollbarFillerCell` 確實是 row 內一格(底色 `headerBackground`,https://cdn.jsdelivr.net/npm/@mui/x-data-grid@8.29.5/components/containers/GridRootStyles.js),是另一種做法,不作為本條背書。)我們選 panel 而非 row-cell 的理由是 DS 自己的:row 內加格會改變彈性欄寬的項目集合與水平捲動範圍。

**對照基準的版本政策(2026-09-04 登記)**:我們逐條對照的是 **AG Grid v33.3.2**(2025-06-04,npm registry `time`:https://registry.npmjs.org/ag-grid-community),而
`ag-grid-community` 現行 `latest` 是 **36.1.0**(2026-08-05)—— **我們落後三個大版本,而且 v33 不是 LTS**
(npm 上唯一的 LTS tag 是 `v32-lts`)。這件事先前 repo 裡沒有任何一處寫下來,先補記免得被讀成「對齊現行 AG Grid」。

- **架構斷點精確落在 36.0.0**,v34 / v35 與 v33 是同一套(捲動類名計數:`ag-body-viewport` 在 33/34/35 各 16/16/17,
  在 36.1.0 是 **0**;`ag-grid-viewport` 反過來 0/0/0 → **9**)。
- **v36 換掉的正是我們現在採用的這套模型**,官方理由逐字([升級文件](https://raw.githubusercontent.com/ag-grid/ag-grid/release-36.0.0/documentation/ag-grid-docs/src/content/docs/upgrading-to-ag-grid-36/index.mdoc) L92):
  > The grid now uses a single container to permit both vertical and horizontal scrolling natively in the browser.
  > Previously the header, body and pinned columns were placed in separate containers with **scrolling synchronised
  > using JavaScript, which led to visible lag** on more complex grids or slower computers.

  **我們現在做的就是那件事**(`data-table.tsx` 的 scrollLeft/scrollTop 同步)。這是「我們的架構選擇有上限」的
  第一手證據,登記在此,不因為結論是「暫不改」就藏起來。
- 同檔 L215:v36 把 `ag-scroller-corner` / `ag-horizontal-left-spacer` / `ag-horizontal-right-spacer` **整組刪掉**,
  理由是「there is one large scrollable region」—— 也就是**我們的缺陷 P/Q/R 那一族在 v36 結構上不存在**。
- **但缺陷 O 不必等 v36**:v33 的垂直捲軸就是 `.ag-body` 的 in-flow 兄弟,結構上已落在整表最右緣。
  不要把 O 的定價綁在 v36 上,那會讓後人高估修 O 的門檻。
- **為什麼不換基準**:v33 回答的是「這個架構的細節我們做對了嗎」,v36 回答的是「這個架構本身選對了嗎」。
  v36 的 DOM 已經沒有可以跟我們逐條對上的東西(它沒有 header viewport 這個概念),換過去不是推翻對照,
  是讓對照**變成不可比** —— 而不可比很容易被讀成「上游沒這個問題所以我們的缺陷不存在」。兩個問題不該同一個基準兼差。
- **我們從未安裝過 ag-grid**(7 個 `package.json` grep `ag-grid` = 0 命中,`node_modules/ag-grid*` 不存在)——
  **純紙上對照:讀原始碼,零執行、零 runtime 量測**。對「欄寬只算一次」這類**演算法**宣稱,讀原始碼是夠的;
  對「捲動手感 / 捲軸外觀 / a11y」這類**行為**宣稱,讀原始碼驗不出來(上面撤回的三條正是踩在這條線上)。
  要實測時用 CDN UMD(`https://cdn.jsdelivr.net/npm/ag-grid-community@<v>/dist/ag-grid-community.js`,兩版都取得到)
  搭一次性 harness,**不進 `package.json`** —— 釘一個停更非 LTS 的套件進 lockfile 與供應鏈面,代價比收益大。

**世界級對照**(2026-09-03 讀 **v33.3.2** 第一手 `.ts` / `.css` 原始碼;**同日更正**:先前這段把 v33 與 v36 混成一份對照,並據此推出一個錯的工程結論,已撤回):

- **結構性免疫來自「寬度單一來源」,不是來自「單一捲動容器」。** v33 的 header **就是獨立 viewport**(`.ag-header-viewport`,由 `GridBodyScrollFeature.setScrollLeftForAllContainersExceptCurrent` 同步 `scrollLeft` —— 跟我們一樣),而欄寬同時只算一次存進 `AgColumn.actualWidth`(唯一寫入口 `setActualWidth`,進門先夾 min 再夾 max),`HeaderCellCtrl.setupWidth` 與 `CellPositionFeature.onWidthChanged` 各自訂閱同一個 `widthChanged`、各自讀同一個 `getActualWidth()` 寫成 inline px;`.ag-cell` 是 `position:absolute` + inline px,**兩邊都沒有任何 `flex-grow`**。`ColumnFlexService.refreshFlexedColumns` 的原始碼註解自陳是 CSS Flexbox「Resolve Flexible Lengths」的 JS 直譯(只支援 grow、不支援 flex-basis)。
- **假捲軸 v33 就有**(`fakeVScrollComp.ts` / `fakeHScrollComp.ts` / `abstractFakeScrollComp.ts` 都在 v33.3.2 的目錄樹裡);**v36** 追加的是「header 併進 body 同一個 scroller」,它解的是**捲動同步與捲軸視覺落點**,不是欄寬分歧。所以先前寫的「要拿到結構性免疫得先改成單一捲動容器,那是另一個量級的改動、不在本次範圍」是**錯的定價**,已撤回 —— 我們現在的「算一次 + 兩邊寫同一個整數」就是 v33 的模型本身,而且 v33 對**三個區**都這麼做,我們也已於同日補上釘選區(缺陷 B)。
- **同型前例**(隱藏原生捲軸 + header 尾端補等寬):**MUI X DataGrid** 的 `GridScrollbarFillerCell`(`minWidth: 'calc(var(--DataGrid-hasScrollY) * var(--DataGrid-scrollbarSize))'`,https://cdn.jsdelivr.net/npm/@mui/x-data-grid@8.29.5/components/containers/GridRootStyles.js)。
- **仍存在的架構差異**(不是缺陷,是已知取捨):v33 的水平捲軸是 `.ag-root` 層的一條假捲軸、垂直捲軸是 `.ag-body` 的 in-flow 兄弟元素 → 捲軸落在整表最右緣、三區共用同一個 `.ag-body-viewport`,所以「pinned 多露一列」在它那邊結構上不可能;我們用原生捲軸 + 兩軸量測補償達到同一個不變條件。**2026-09-04 撤回**:此處原本寫「換到的是慣性捲動、平台一致的捲軸外觀與零額外 a11y 風險」—— 三條逐條查證都不成立(v33 的 `.ag-body-viewport` 本身就是原生 `overflow-y:auto` + `-webkit-overflow-scrolling:touch`;它的可見捲軸是**代理元素上的原生捲軸**,不是自繪;代理捲軸帶 `aria-hidden`),依 M22 撤回。**真正換到的**只有一件可證的事:不必自己實作代理捲軸元件 —— v33 為此付 `fakeHScrollComp.ts` 174 行 + `fakeVScrollComp.ts` 80 行 + `abstractFakeScrollComp.ts` 110 行 = 364 行,外加 `gridBodyScrollFeature.ts` 776 行的同步(水平 6 個 partner)。代價見缺陷表 O / P / Q。

**機械閘** = `scripts/data-table-invariants.mjs` I11 / I11b(橫軸)+ I12(縱軸)+ `scripts/data-table-header-scroll-sync.mjs`(兩種捲軸幾何下從表頭捲到底,逐影格量)。**CI 的捲軸幾何(2026-10-13 更正)**:`data-table-invariants.mjs` 自 2026-09-05 起啟動時拿掉 Playwright 預設的 `--hide-scrollbars`,CI 跑的是佔版面的 15px classic 捲軸,不是 overlay(本句原寫「CI 的 headless Chromium 是 overlay 捲軸(gutter = 0)」,已過期);I11b / I12 仍各用一條 15px 透明邊框造出與真捲軸同值的量測(`clientWidth` 不含 border、`offsetWidth` 含),讓補償分支在任何環境都被走到。捲軸**不佔**版面的幾何(觸控板 Mac)改由 `data-table-header-scroll-sync.mjs` 的 overlay lane(Playwright 預設啟動)量 —— 只量一種幾何的閘,另一種幾何的缺陷結構上抓不到(Q2a 就是這樣漏的)。對應 `scripts/data-table-invariants.mjs`(script 內 I1-I3 label 字串仍用 `display↔edit` — 2026-07-16 FieldMode display→view 更名前的歷史命名,語意同 view↔edit)。改 `columnSizeStyle` / 切 layout 必跑 invariant test 才 commit。

### 預掛緩衝(overscan)與捲動效能 → `data-table-scroll-performance.spec.md`(2026-09-27 抽出,獨立 SSOT)

「預掛緩衝(overscan)— 隨機器能力自適應」、「六之三、Runtime perf budget canonical」、捲動的結構不變條件、零空白不變條件、快速捲動的列殼、捲動中不量沒人看的東西、每列成本、出殼判準、同一時間最多一列 hover、指標底下那一列永遠有 hover 反應 —— 整段住在 `./data-table-scroll-performance.spec.md`;本檔只留這個指標。

### 六之二之零 / 六之二之一、捲軸專項稽核與兩容器架構已知缺陷清單 → `data-table-known-defects.spec.md`(2026-09-27 抽出,獨立 SSOT)

2026-09-05 捲軸專項稽核的四條「看起來有做、其實沒作用」(α / β / γ / δ)、機械閘 I17 / I18 / I19、評估後不改的三條,與 2026-09-03 對抗式稽核的兩容器缺陷清單(A–U;含 T / I 兩列「登記待補」)整段住在 `./data-table-known-defects.spec.md`;本檔內凡寫「見缺陷 X」「見六之二之零」都指那份清單。

### 七、Column Type

**Column type 是資料行為的預設合約。** 指定 type 自動獲得對齊 / 渲染 / 排序 / 篩選行為,可在 column 層級覆寫。

**對齊只作用在儲存格內容,表頭一律靠左**(2026-09-04 user 拍板:「header 的規格就是要一致,只有內容會置右」)。表頭是結構標籤,一整列標題對齊同一條左緣才掃得順;數值右對齊的目的是讓位數在**資料之間**縱向比較,而標題不是資料、不參與那個比較。**世界級對照(2026-09-05 讀第一手後更正;原句宣稱 Polaris IndexTable 標題列維持靠左、並說另外三個產品同樣靠左,無 cite 且與原始碼相反,已撤回)**:Polaris 與 AG Grid v33 都是**數值欄表頭與儲存格同向靠右** —— Polaris IndexTable 的 heading 有 [`alignment?: 'start' | 'center' | 'end'`(IndexTable.tsx#L47-L53)](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/IndexTable/IndexTable.tsx#L47-L53),官方指南寫「[Numeric cells and titles should be right aligned](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/tables/index-table.mdx#L173)」,Polaris DataTable 的 [`columnContentTypes: 'numeric'` 整欄靠右(DataTable.tsx#L31、#L47)](https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/DataTable/DataTable.tsx#L31);AG Grid v33.3.2 的 `numericColumn` 同時給 [`headerClass: 'ag-right-aligned-header'` + `cellClass: 'ag-right-aligned-cell'`(defaultColumnTypes.ts#L3-L11)](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/defaultColumnTypes.ts#L3-L11)。**本 DS 刻意偏離**這兩家:authority 是 user 2026-09-04 的拍板(上引原話),DS 自有理由如前(標題是結構標籤、不參與位數比較)。其他三個常被拿來比的資料表產品沒有可驗證的第一手原始碼,不列為對照。**機械閘** = `scripts/data-table-invariants.mjs` I10:量所有型別欄位的**標題左緣**必須落在同一條線(彼此差 ≤1.5px),同時量右對齊欄的**儲存格內容右緣**確實貼齊 cell 右內緣 —— 兩件事分開驗,任何一邊回頭去跟另一邊對齊就會紅。

> **來源總帳(2026-09-04)**:2026-09-03 我曾把表頭一起推到右邊,並在此處寫成「Header 對齊永遠跟該欄 body cell 一致」——那句是**我自己推導的,不是 user 拍板**,且該次改動未經同意。已於 2026-09-04 撤回,本段為現行 SSOT。歷史事實一併記錄:`f8cec708`(2026-04-29,commit 主旨是 sort 重做)在標題與外層之間插入 `flex-1` 的排序點擊區,使外層的 `justify-end` 失去可分配空間,標題被推回最左 —— 在那之前標題文字實際上是靠右的(`text-right` 套在外層、內層 `TruncateCell` 為 `flex-1`)。也就是說「靠左」是那次副作用之後的狀態,而 user 要的正是這個狀態;現在由本段明文定為規格,不再依賴副作用。

select/multiSelect 的 `meta.options` 消費 Select 的完整 `SelectOption` schema(M30 wrapper-extends-primitive;含 icon / iconClassName / startContent / description —— iconClassName 在 2026-11-26 前被 Select 的轉換丟掉,這一句當時不成立;現經 `toSelectMenuOption` 逐鍵轉發),`meta.selectedItemRenderer` 轉發 Select 同名 API 供 status 類彩色 cell(2026-07-08 補——原 `{value,label}` 窄型別 = 假 SSOT,WM 被迫手刻 bare trigger 實證)。

**日期格的不可選日期(`meta.disabledDate`,date 欄;2026-12-01,BL-142)**:`disabledDate(date, row)` 回 `true` 的日子在這一格的編輯器日曆上不能選(例:截止日不可早於這一列的開始日 → `(date, row) => date < 開始日`);整欄同一條限制就不讀第二個參數。名字與第一個參數照 DatePicker 的 `disabledDate`,多傳的第二個參數是這一列(同 `editable` / `ariaLabel` 依列決定的寫法);不可選日子的長相與行為沿用 `../DatePicker/date-picker.spec.md`「不可選日期」(不能點、鍵盤跳過,無新外觀)。只影響編輯器的日曆 —— 格子顯示、篩選、排序不變;產品送出時照舊自己驗(打字的日期另由 DatePicker 照同一條規則判錯)。修前日期格的編輯器只轉 value / showTime / weekStartsOn,依列限制只能送出時擋(下游 workspace 回報)。實作 `./cell-registry.tsx` DateCell;閘 `scripts/data-table-invariants.mjs` I46(test-only 範例「日期格的不可選日期:截止日不早於開始日」)。

**依列可選項(`meta.getRowOptions`,select 欄;2026-11-26)**:同一欄每一列能選的值可以不同(例:工單狀態流轉,完成的單不能回到未開始)。`getRowOptions(row)` 回傳這一列的 `SelectOption[]`,只換**編輯器的選單**;格子顯示文字、篩選的值清單、排序的選項順序仍讀整欄 `meta.options`,所以 `options` 必須放完整清單(篩選與排序沒有「哪一列」可問)。實作 `./lib/row-select-options.ts`,cell-registry.tsx `SelectCell` 編輯態消費。

1. **預設只列可選的**:回傳這一列能切過去的值,不能選的不列 —— user 2026-11-26 第五輪決策卡 C4 點選「B:只列可選的」。Jira 也是這樣:沒有流轉線的狀態不出現在流轉選單裡(Atlassian 知識庫,問題「Next Status is unavailable to transition under the Transition drop-down」、原因「There is no outward transition to a particular status」,[KB](https://support.atlassian.com/jira/kb/next-status-is-unavailable-to-transition-under-the-transition-drop-down/))。
2. **要列出但停用**:回傳項目帶 `disabled`,照 Select 既有的停用呈現(`../Select/select.spec.md`「disabled 選項」:不可點、鍵盤導覽跳過),不另開參數。DS 預設建議仍是第 1 條。
3. **目前的值不在回傳清單裡**:編輯器從整欄 `options` 補回那一項,插在整欄順序裡它的位置,顯示為已選(觸發欄位是它的文字、選單裡它打勾);選它 = 值不變,不會被清掉。依據是 Select 既有規則「value 不在 options 也要顯示原值、不沉默丟失」(`../Select/select.tsx` `selectedLabel` 註解)—— 編輯器是新掛的 Select,沒看過整欄清單,不補回就只剩原始值(例 `done`)。整欄也沒有這個值 → 交給 Select 的原值顯示。【AI 推導 2026-11-26:補回而不是只在觸發欄位顯示,是為了讓選單裡的已選打勾照 Select 單選既有樣子】
4. 只有 `type: 'select'` 讀這個欄位;不傳 = 每一列都用整欄 `options`(現況)。鍵盤 / 讀屏照既有 select 欄(編輯器就是同一顆 Select,只換選項)。

**布林欄的控件(`meta.control`,boolean 欄;2026-11-27 決策頁第 9 題,user 採乙;參數名【AI 推導】)**:`'checkbox'`(預設)| `'switch'`,由消費端依每一欄決定。資料型別仍是 `boolean` —— 排序(上方排序表 boolean 列)、篩選運算子、試算表按鍵、讀屏名字全部共用,不另開欄型別;只換**可編輯格**畫的控件,唯讀格兩種都畫 ✓ / ✗(沿用 `editable`,檢視導向 / 編輯導向不另開參數)。開關格跟勾選格同一套:整格都是切換的點擊範圍(點控件一下就切換並送出;點空白處一般模式一下、試算表模式第一下選格再點一下 —— 下方「格的主要動作:整格是點擊範圍」)、Enter / F2 把焦點放進控件;開關尺寸 sm / md = 20×40、lg = 24×48。選哪一種的判準住 `../Checkbox/checkbox.spec.md`「表格格子裡」。實作 `./cell-registry.tsx` `BooleanCell`;範例 DataTable 展示「布林欄:開關與勾選」。

API 形狀對照:MUI X `singleSelect` 的 `valueOptions` 可以是函式,參數的 `row` 是選填(「The row model of the row that the current cell belongs to.」,[gridValueOptionsParams.ts#L15-L18](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/models/params/gridValueOptionsParams.ts#L15-L18)),也就是整欄清單與每列清單共用同一個入口;AG Grid 用 `colDef.cellEditorParams` 函式依列給編輯器選項(「The `colDef.cellEditorParams` function allows dynamic props independently of the Editor selection.」,範例是 City 欄依 Country 欄給不同城市,[Cell Editors](https://www.ag-grid.com/react-data-grid/cell-editors/))。本 DS 把整欄清單(`options`,顯示 / 篩選 / 排序的依據)與這一列的清單(`getRowOptions`)分成兩個欄位,依列行為用「列 → 值」的函式表達,與 `editable: boolean | (row) => boolean` 同一個做法;命名照 DataTable 既有 `getRowId` / `getRowAriaLabel`(列 → 值的函式叫 `getRow…`)。範例:「專案排程全功能整合」的狀態欄。閘:`scripts/data-table-invariants.mjs` I40(判定表 + 突變對照組、呼叫端、瀏覽器量狀態欄的編輯選單與篩選值清單)。

**各欄型照什麼排序**(2026-11-05,待辦 3f;實作 `./lib/column-sorting.ts`,data-table.tsx 欄位前處理對每個有 `meta.type`、沒自帶 `sortingFn` 的欄掛上)。修前這一型的比法從沒實作,全部落到 TanStack v8.21.3 的自動判斷 `getAutoSortingFn`([RowSorting.ts#L308-L334](https://github.com/TanStack/table/blob/v8.21.3/packages/table-core/src/features/RowSorting.ts#L308-L334)):它取 `flatRows.slice(10)`(**跳過**前 10 列),值是物件就落到 `basic`(兩個不同物件恆回 -1)—— 人員 / 多人欄排出來是亂的,字串欄 ≤ 10 列分大小寫、> 10 列不分。

| 欄型 | 照什麼排 | 依據 |
|---|---|---|
| string / url / title / time | 文字;不分大小寫、數字段照數值(「第 2 版」在「第 10 版」前、9:30 在 10:00 前)| TanStack 內建 `alphanumeric` = 自動判斷看得到字串時本來會選的那支([sortingFns.ts#L5-L10](https://github.com/TanStack/table/blob/v8.21.3/packages/table-core/src/sortingFns.ts#L5-L10)),只是不再隨列數變 |
| number / currency / boolean | 數值;false 在 true 前;空值(`null` / 空字串)最小 | 非空值同修前(自動判斷給的 `basic`);空值先挑出來當最小 —— `basic` 對 `null` 與數字互比恆回 -1,不先挑出來空值會夾在負數與正數之間、結果隨原始順序變 |
| date | 時間先後(Date / ISO 字串 / 毫秒數都認;空值最小)| 同一欄可能混用字串與 Date,照時間比才不受格式影響 |
| person | **名字**,比法同文字欄 | 人員值只有名字可當識別(`string \| { name, avatarUrl?, description? }`),格上顯示的也是名字;Airtable 官方:「Single user fields can be used as a sort field. In this case, the user's name will be used to sort.」([Sort list](https://support.airtable.com/docs/airtable-automation-action-sort-list));AG Grid v33 物件型欄照顯示文字比([dataTypeService.ts#L499-L512](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/columns/dataTypeService.ts#L499-L512)) |
| multiPerson | 照格上由左到右的順序逐人比名字;前面都相同時人少的在前;沒有人最小 | **AI 推導**:單人規則的延伸 + AG Grid 物件型「照顯示內容比」;多人格只畫頭像,順序就是畫面上的順序 |
| select / multiSelect | **選項順序**(欄的 `meta.options` 陣列順序 = 下拉選單裡的順序;例:未開始 → 進行中 → 受阻 → 完成 → 取消);multiSelect 照格上順序逐項比,前面都相同時項目少的在前;不在選項裡的值排在所有選項之後、彼此照原始值文字比;沒給 `options` 照原始值。修前照程式值(受阻 → 取消 → 完成 → 進行中 → 未開始),使用者看不出規則 | **AI 依規格推導、不是 user 拍板**:DS 欄型對齊 Notion / Airtable(`column-types.ts` 的 `type` 欄註解),兩家一手出處都照選項順序;選項順序 consumer 控制得了。Airtable 照選項順序(「Single and multiple select fields are sorted according to the order of the options in the field's customization menu」,[Sorting records](https://support.airtable.com/articles/8716174546-sorting-records-in-airtable-views))、Notion 照選項順序(「For Select and Multi-select properties, you get to define what sorting order means.」,[Views, filters & sorts](https://www.notion.com/help/views-filters-and-sorts));表格元件庫 MUI X v7 `singleSelect` 照原始值([gridSingleSelectColDef.tsx#L22](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/colDef/gridSingleSelectColDef.tsx#L22) `sortComparator: gridStringOrNumberComparator`),不採:原始值使用者看不到 |

空值:`undefined` 由 TanStack `sortUndefined`(預設 1,升冪排最後)先處理;`null`、空字串、空陣列在各型比法裡當最小(與修前文字欄一致)。consumer 自己寫的 `sortingFn` 照 consumer 的。閘:判定表 `scripts/test-data-table-column-sorting.mjs`(真的用 TanStack 排、≤ 10 列與 > 10 列同序、呼叫端有掛)+ 瀏覽器 `scripts/data-table-column-sorting-invariant.mjs`(專案排程 500 列捲過一遍逐列比;含狀態欄照選項順序)。

### 八、Row 狀態

- **不使用斑馬紋**——hover 狀態已足夠區分行，斑馬紋疊加會產生多種背景色組合，增加視覺雜訊
- **選取狀態僅由 row 內的 selection control（`multi`→Checkbox / `single`→Radio）呈現，不另加 selected-row 底色**——避免「勾選框 + row 底色」雙重冗餘指示（2026-05-31 user 決策：有 checkbox 就只用 checkbox 呈現狀態）；hover 用 neutral-hover，與 selection 正交（純表示「正在看的」）。`spreadsheetMode` 的區間格被滑過時維持原色(滑過色只畫在該列的非區間格上),規則見「試算表模式」段。**指標在列或表頭裡的小按鈕上時(巢狀滑過)**:規則與 user 原話只住在 `../../tokens/color/color.spec.md`「Hover 換色配對總則」巢狀滑過段 —— 宿主保留自己的 hover,按鈕自己的滑過色疊在上面(沿同一把灰階往上一階):列上的動作鈕 / 巢狀展開鈕 / portal 出去的**列拖曳把手**時整列維持 `data-hovered` 底色;表頭 ⌄ 欄位選單上時排序區維持 `foreground` 字色(排序箭頭跟著),指到欄寬把手則不算。套到表格是 AI 推導,與 2026-09-04 user 回報「hover chevron 後table row的hover底色消失是bug吧？」被當 bug 修掉同方向。列把手帶**專用**的 `data-hover-row-index` 讓 hover 代理認得它屬於哪一列(不重用 `data-row-index`,那個屬性的其他讀者只該找到列本身);⌄ 外層帶 `data-col-menu` 供排序區的兄弟選擇器認。

### 九、Row Actions

每列最右側可配置操作(編輯、刪除、複製等)。位於 right-pinned region(全高 1px `var(--divider)` 分隔線,機制見「三區域架構」frozen 邊界),不參與水平捲動,**常駐顯示**(對齊 dense data ops 派)。

**Canonical**:Row actions 一律 `Button iconOnly variant="text" size="xs"`(固定 24px),不隨 row tier 放大,**不套 `dismiss` prop**(Trash/Delete = `onRemove` 語意,不是 dismiss)。**Why 固定 24**:row actions 是「dense utility affordance」(輔助 ≠ 資料本體),固定 24 讓資料 cell 為視覺重心;放大會違反「data 本體 / action 輔助」階層。對照 `patterns/element-anatomy/inline-action.spec.md` Real case 表「DataTable row dedicated action column」row。

Action measure 固定不隨 row tier 放大；row tier 只調整資料內容與 padding，utility affordance 維持同一視覺權重。

**收納邏輯(consumer 自建)**:`rowActions` 是 raw callback `(row)=>ReactNode`,DataTable 原樣渲染回傳內容,**不代管計數 / 不自動 MoreVertical 收納**。建議 consumer 自行實作:1-2 個 → icon buttons 並排(全 size="xs";自動行高時 DataTable 把它們放進第一行槽 —— 24px 鈕在第一行盒置中、不把列撐高,第四節「第一行盒」);3+ → 前 1-2 個 inline + MoreVertical dropdown(全 size="xs";dropdown 包含所有操作,確保鍵盤可存取全部)。**Header/body 寬度同步**(DataTable 代管):header 渲染同一 `rowActions` 輸出但設為 invisible 佔位,確保 header 和 body 的 right region 同寬。**每列操作數量可以不一樣**(某些列回 `null`、某些列多一顆):佔位把**目前畫出來的每一列**(沒有虛擬捲動 = 這一頁;有 = 虛擬範圍裡的列)的輸出疊在同一格,操作欄寬 = 最寬那一列(2026-11-27,workspace H 組 H8 回報的 bug:修前只畫第一列那一份,第一列沒有操作或比較少時其他列的按鈕被裁掉);**空表 = 一顆 xs 圖示鈕的寬**(本段 Canonical 的操作鈕尺寸;2026-12-01,BL-143:修前空表 0,第一列出現時操作欄從 0 長出來、其他欄跟著跳寬,產品只能用 CSS 改 DS 內部 class 補 24px —— 那段 CSS 可以拿掉;閘 I43「空表新增第一筆」)。虛擬捲動時操作欄寬跟著範圍裡最寬的那一列走,捲動中沿用捲動前的範圍、停下後(約 250ms)才換,捲動的每一幀不多畫一份操作鈕【AI 推導:捲到操作較多的段落時右區會變寬;捲動途中新進的列若操作較多,停下前可能短暫被裁】。機械閘 `scripts/data-table-invariants.mjs` I43。

**刪除一列後焦點去哪**(2026-11-29,下游工作區 H15 的收件人表格;內建 = 待辦 BL-062):焦點所在的那一列被產品從資料裡拿掉時(`rowActions` 的刪除鈕、⋯ 選單的「刪除」、確認框的「刪除」都算),DataTable **內建**接力:下一列同一個控件(同一欄或操作格、格裡同一個位置)→ 上一列同一個控件 → 表格本身,絕不落到 body;只算看得見的控件(上段那一份 invisible 佔位不在列裡)。只有這一列的資料真的不在了才算(捲出虛擬範圍、換頁、篩掉不算);產品不必在 onClick 呼叫。清空時要回表格上方的搜尋 / 新增欄位 → 產品照舊在更新資料之前呼叫公開做法 `focusAfterCollectionRemoval(表格容器, { removed: event.currentTarget, fallback: 搜尋 / 新增欄位 })`(已經這樣呼叫的照樣能用,內建讓路、不重複搬)。實作 `./data-table-removal-focus.ts`(順序判斷與公開做法同一支);規則、參數與一手出處 → `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」(唯一住所)。

### 九之二、Cell action primitive 分類(2026-04-29 codified)

SSOT → `patterns/element-anatomy/inline-action.spec.md`「Real case 表」+ Predicate。**核心**:視覺一體用 Inline Action,視覺分離(獨立 column / toolbar)用 Button。

| 位置 | Primitive |
|------|-----------|
| Header cell internal(sort / ⌄ menu / filter funnel / pin)| `ItemInlineActionButton` `size="md"`，讓 action 與 header label 共用同一 item anatomy |
| **Header ⌄ 欄位選單的項目**(2026-11-27,workspace H42) | **兩組、依序**:排序(升冪 / 降冪 / 取消排序,出不出見下一列)、這一欄的其他動作(依此欄篩選…(有 `onColumnFilterTrigger`)/ 隱藏欄位(`column.getCanHide()`,含 `tableOptions.enableHiding`)/ 自動調整寬度(`enableColumnResize`,系統欄除外))。**沒有任何項目的欄不畫 ⌄**:連外層都不畫,滑過 / 聚焦時也不給排序區 ↔ ⌄ 的 8px;**分隔線只畫在兩組之間**,只有一組時不畫(`../DropdownMenu/dropdown-menu.spec.md`「Item 類型」:Separator =「視覺分隔，劃分邏輯群組」)。修前(0.1.0-beta.151)⌄ 一律畫、分隔線固定畫在排序項後面 → 關掉欄位隱藏時不可排序的欄點開是只有上下內距的空選單、可排序的欄底部多一條沒有下文的線(workspace H42 回報)。**整張表關掉**:`enableColumnMenu={false}`(預設 true;MUI X Data Grid 同義的整表開關 `disableColumnMenu`「If `true`, the column menu is disabled.」https://mui.com/x/api/data-grid/data-grid/ ,AG Grid 是逐欄 `suppressHeaderMenuButton`「Set to `true` if no menu button should be shown for this column header.」https://www.ag-grid.com/react-data-grid/column-menu/ ;名字照本元件既有的 `enableMultiSort` / `enableColumnResize` 開關寫法)= 每一欄都不畫 ⌄,同樣不留 8px;排序區照常可點、Enter / Space / Shift 照舊(見「Keyboard 行為」Tab 那一條)。點表頭只在升冪 ↔ 降冪之間切(`lib/sort-cycle.ts` `nextSorting` 的 `activate`,兩態是 user 2026-11-11 定的,見「Multi-sort header」列),所以關掉之後**取消排序**要另給:排序面板 `DataTableSortManager`(每一列的刪除鈕、「清除全部」;`data-table-sort-manager.tsx` `onSortingChange`),或產品自己改受控的 `tableOptions.state.sorting`(DataTable 會把 `tableOptions.onSortingChange` 一起呼叫)。(workspace 2026-11-27 追加:產品表頭一律不要 ⌄;協調者判定為工程 AUTO:產品可選的參數、DS 預設不變。)「沒有項目不畫 ⌄」的依據 = workspace H42 回報的空選單缺陷(協調者判 bug、工程 AUTO:沒有項目就沒有選單可開);【AI 推導 2026-11-27:「分隔線只在兩組之間」依上面引的分隔線定義推導】;逐欄關掉 ⌄ 沒有做,整張表關掉見上一句 `enableColumnMenu`。**字**:選單六項、⌄ 的讀屏名(`columnMenu(欄名)`,預設「{欄名} 欄位選單」)、欄寬把手的讀屏名(`columnResizeHandle(欄名)`,預設「調整 {欄名} 欄寬」;2026-12-01 起,BL-150)與排序的順位描述 / 播報句都在 `DataTableLabels`(`labels` prop;沒給時看 I18nProvider `data-table`,帶參數的句子是函式、同一條路(2026-12-01 起,BL-086);欄位顯示 / 排序兩個面板的 `labels` 同一條路,I18nProvider 鍵在 `data-table-column-visibility-panel` / `data-table-sort-manager`),預設值 = 修前寫死的字;{欄名} 見「A11y 預設」欄的名字。2026-12-01(BL-087)起主體其餘的字也在 `DataTableLabels`:列勾選框沒傳 `getRowAriaLabel` 時的 `selectRow`「選取此列」、樹狀列展開鈕 `expandRow` / `collapseRow`「展開 / 收合」、預設空狀態 `emptyState`「沒有資料」(`emptyState` 參數仍優先)、捲動區名稱 `scrollRegion`「表格內容,可捲動」、格子裡的 `toggleCell`「切換」/ `editCell(欄名)`「編輯{欄名}」、播報句之間的 `announcementSeparator`「,」;拖曳播報走全 DS 共用的 `../../lib/drag-announcements.ts`(I18nProvider `drag-announcements`)。判定 `lib/column-menu.ts` `columnMenuGroups`(判定表 `scripts/test-data-table-sort-cycle.mjs` 判定表 7);畫面 `scripts/data-table-multi-sort-invariant.mjs` C 段 |
| **Multi-sort header(≥2 columns sorted)** | **每個被排序的欄顯示「箭頭 + 順位數字」,只有一欄排序時只有箭頭**(2026-10-30 user 規格:「有被排序的 column 才會秀出‘箭頭+數字’,數字最多 9+,」「數字字體與column標頭字體一樣但顏色與箭頭一樣,」「若只有單一 sort沒有多重sort則不顯示數字,」)。**長相**:數字在箭頭右側、間距 2px —— **2px = user 視覺偏好 + AI 合理性查證通過**:user「數字在箭頭右邊且距離箭頭 2px?我不確定距離2px好還是距離4px,目前比較偏向2px,」「不用給我看2px和4px的差異,我自己早就看過了,我認為視覺上2px比較好看,主要是不確定合理性」;查證 = 箭頭與數字在同一個元件裡,間距由本列自管(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3 表「同範疇 / bundled → 元件 spec own」),2px 比 label ↔ 指示的 8px 更近、數字跟箭頭成組不跟 label 成組,依同檔規則 3「gap 只看親疏不看 role」的親疏原理(接近律)類推,不跟既有規則衝突;字級 / 行高 / 字重 = 表頭字、顏色 = 箭頭(兩者繼承排序區的 currentColor,見下一列);1–9 照寫,第 10 個以後一律「9+」、不限欄數(user「4. 不要限制欄數,超過一律9+」;寫法同 `../Badge/badge.tsx` 的 `max`);箭頭與數字同進同出、佔原本單一箭頭的位置,寬高由「箭頭 + 數字」決定。**label ↔ 指示 8px(`gap-2`)**:指示是緊跟在 label 之後的後綴(不是推到列最右端的那種),緊跟在字後面的元素與字的間距全 DS 都是 8px(`../Tabs/tabs.spec.md`「單個 Trigger 內部」label ─gap-2─ suffix、`../Button/button.spec.md` icon ↔ label 實際視覺間距 8px、`../../patterns/element-anatomy/item-anatomy.spec.md`「列的右端後綴與內容的最小距離」的「不變」一條;推到列最右端的後綴才改讀列的右內距,2026-11-29);2026-11-12 前是 4px(`gap-1`),那是 2026-05-22 搬遷時帶進來的值、沒有規格或決策依據 —— **user 2026-11-12 確認**(AI 先對齊既有規則改成 8px 送預覽,user 看過後逐字:「“表頭間距改 8px 的確認。”這個沒問題」;同一天稍早那句「data table header 的'箭頭+數字'距離前面的文字應該8px?」是問句,不算核准);指示(沒排序時是 label)↔ ⌄ 欄位選單 8px 起跳(`../../patterns/element-anatomy/inline-action.spec.md`「間距:`gap-2`(8px)」,欄寬夠時更寬)。**點擊(2026-11-11 user R16 定案,取代下方來源總帳裡 2026-10-30 的三態循環與「一般點擊清掉其他欄」)**:循環**兩態** —— 點已排序的欄只在升冪 ↔ 降冪之間切,點表頭永遠不會變成沒排序;取消只走明確的 UI(⌄ 欄位選單「取消排序」、排序面板)(user 決策頁答覆逐字「循環:兩態」);**第一下一律升冪、不分欄型**(見下方「第一下」,R16 沒有改)。**已排序的欄**:一般點擊 = Shift+點擊 = 只翻這一欄的方向,其他欄的排序保留、順位不變(user「r16,我認為在標頭有排序的狀況下直接點擊和shift+點擊應該會發生一樣的事情？換言之，shitf+click只是多加多重排序的快捷？」);**沒排序的欄**:一般點擊 = 取代全部(只剩這一欄、升冪),Shift+點擊 = 加到多重排序最後、升冪(user「且 asana在沒有排序的欄位上進行排序就是會直接清空其他欄位，這跟我們直接在標頭進行點擊的行為類似，然後跟shift+點擊當然不一樣，shift+點擊本來就是定位給多重排序用的啊」);Shift+點擊已排序的欄順位不動(AI 推導,依本 DS 排序面板改方向的結果;世界級不一致 —— AG Grid 移到最後、MUI X v7 原地替換 [`useGridSorting.ts#L78-L95`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/hooks/features/sorting/useGridSorting.ts#L78-L95) `upsertSortModel`);鍵盤 Enter / Space = 一般點擊、Shift+Enter / Shift+Space = Shift+點擊(見「Keyboard 行為」)。**世界級**:兩態 = Apple HIG [Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)「If people click the heading of a column that’s already sorted, re-sort the data in the opposite direction.」、DevExtreme 25.1.3 [`m_columns_controller.ts#L961-L1011`](https://github.com/DevExpress/DevExtreme/blob/25.1.3/packages/devextreme/js/__internal/grids/grid_core/columns_controller/m_columns_controller.ts#L961-L1011) `changeSortOrder` 已排序的欄 `column.sortOrder === 'desc' ? 'asc' : 'desc'`(多欄排序資料格線裡唯一預設兩態的一家);多欄排序資料格線多數預設三態(AG Grid v33 [`sortService.ts#L13`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/sort/sortService.ts#L13) `DEFAULT_SORTING_ORDER = ['asc', 'desc', null]`、MUI X v7 [`dataGridPropsDefaultValues.ts#L60`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/constants/dataGridPropsDefaultValues.ts#L60) `sortingOrder: ['asc', 'desc', null]`),所以兩態是 user 選的、不是世界級共識(研究時已告知)。已排序的欄點了只翻這一欄、點不在排序裡的欄取代全部 = Salesforce Lightning list view 多欄排序([Salesforce Admins 2024-10-14](https://admin.salesforce.com/blog/2024/list-view-multi-column-sort-winter-25-be-release-ready)「If multi-column sorting is applied and you click on a column header that's included in the sort order, the list re-sorts in the opposite direction for the column selected. Clicking on a column outside the sorted columns will clear the multi-column sorting and sort only by the selected column.」);一般操作取代、Shift 疊加 = Power Apps / Dynamics 365 [`grid-filters.md`](https://github.com/MicrosoftDocs/powerapps-docs/blob/main/powerapps-docs/user/grid-filters.md)「By default, selecting to sort by a column replaces any existing sorting criteria on the grid.」「Multi-column sorting can be accomplished by holding the Shift key when you select a sort on a different column.」;Asana Team 2023-01-31 [公告](https://forum.asana.com/t/new-multi-sort-multi-filter-and-reverse-sort-on-list-and-board-views/312740)「Reverse sort: If a column is sorted, clicking a column header inverts the sort」「Sort from column header: when clicking a column header in the List view to apply a sort, it will automatically clear any existing sorts and sort by the column header instead.」(其他欄是否保留原文沒寫)。**第一下(AI 推導,依 DS 既有文件)**:修前非字串欄第一下降冪,來自 TanStack v8.21.3 `getAutoSortDir`(`RowSorting.ts` 看第一列的值是不是字串:字串 → 升冪,其他一律降冪 —— 數字 / 金額 / 勾選 / 人員 / 多人 / 多選欄、值是 Date 物件的欄,以及第一列剛好空值的欄都降冪,同一欄會隨資料變),從沒寫進任何 DS 文件;DS 文件一直寫的是 asc → desc → none(`data-table.anatomy.stories.tsx` 說明頁 2026-04-18 起「點擊 header 切換 asc / desc / none 三態」、2026-04-29 f8cec708「Tri-state 保留(asc → desc → none)」、`data-table.tsx` 表頭註解同句),與 user 2026-10-30 給的循環一致(第一下升冪);user 說「按照目前的邏輯」時接著講的是「清空所有排序並以目前所點擊的column作為排序依據」,沒有講方向。2026-11-11 改兩態後第一下仍是升冪。世界級在這點不一致,所以不拿它當依據:AG Grid v33 [`sortService.ts#L13`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/sort/sortService.ts#L13)、MUI X v7 [`dataGridPropsDefaultValues.ts#L60`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/constants/dataGridPropsDefaultValues.ts#L60)、Polaris v13 DataTable [`DataTable.tsx#L978`](https://github.com/Shopify/polaris/blob/%40shopify/polaris%4013.9.5/polaris-react/src/components/DataTable/DataTable.tsx#L978) 升冪先;Polaris v13 IndexTable [`IndexTable.tsx#L149`](https://github.com/Shopify/polaris/blob/%40shopify/polaris%4013.9.5/polaris-react/src/components/IndexTable/IndexTable.tsx#L149) 預設降冪。**⌄ 欄位選單(2026-11-11 user R16 定案,取代 2026-11-10 AI 推導的「升冪 / 降冪清掉其他欄、取消排序清掉全部」)**:「取消排序」這一欄在排序裡就顯示(多重排序也顯示),按了**只拿掉這一欄**,其他欄保留、後面的順位往前補;已排序的欄選另一個方向 → **只翻這一欄**,其他欄與順位不動(同一般點擊已排序的欄);沒排序的欄選升冪 / 降冪 → **取代全部**(同一般點擊沒排序的欄)(user 2026-11-10 留言逐字「r16的部分，難道欄位選單內的'取消排序'不是只單獨取消該欄位的排序？且當選項只剩升冪或降冪時，點下該選項也只是調整該欄位的升降而已並不會清空其他欄位的排序吧？只有當選項有升冪與降冪時，才真的點下去之後會清空所有欄位的排序只留當前的欄位的排序？欄位的選單的互動大概是這樣，你認為是否合理？」;2026-11-11 定案逐字「關於r16的部分，我後來的說法是在多重排序下，有排序的欄位也都有取消排序，為前提，其實整個概念跟 asana有很多類似的地方，當然也有一些不一樣，但我覺得還可以接受」)。有多重排序就有排序面板,不替「沒有面板」另做體驗(user 同日原話「此外，有多重排序就要有排序面板才好用吧？所以不用特別考量沒有面板的情境的體驗吧？」)。世界級:只拿掉這一欄、已排序的欄只翻這一欄 = DevExtreme 25.1.3 `sorting.mode: 'multiple'` 的欄位右鍵選單([`m_columns_controller.ts#L961-L1011`](https://github.com/DevExpress/DevExtreme/blob/25.1.3/packages/devextreme/js/__internal/grids/grid_core/columns_controller/m_columns_controller.ts#L961-L1011):`needResetSorting = sortingMode === 'single' || !sortOrder`,選單傳 `'asc'` / `'desc'` / `'none'` 時不清其他欄,`'none'` 只清這一欄的 `sortIndex` / `sortOrder`);沒排序的欄從欄選單排序 = 取代全部 = monday.com [How to sort columns and items](https://support.monday.com/hc/en-us/articles/360001381699-How-to-sort-columns-and-items)「Note: If you click "Sort column" rather than "Add subsort", you will replace all previous sorts instead of adding a subsort.」、Power Apps 同上 `grid-filters.md`(欄頭下拉選單選排序即取代);DevExtreme multiple 模式選單在沒排序的欄選方向會保留其他欄,與本 DS 不同。AG Grid v33 選單「Clear Sort」清掉全部([`menuItemMapper.ts#L413-L419`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-enterprise/src/menu/menuItemMapper.ts#L413-L419) `setSortForColumn(column, null, false)`)、MUI X v7 Unsort 清掉全部([`useGridSorting.ts#L193-L195`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/hooks/features/sorting/useGridSorting.ts#L193-L195) `sortModel = []`)—— 這是修前(2026-11-10)的依據,R16 改走 user 模型。**兩項只列這一欄目前不是的那個方向**:這一欄升冪 → 不列「升冪排序」、降冪 → 不列「降冪排序」、沒排序 → 兩項都列,多重排序時看的也是這一欄自己的方向(選了沒有變化的項目不列;user 2026-11-10 PR #172 決策頁留言(問句,逐字)「應該要把當前的排序的選項拿掉吧？因為選了沒意義啊」,AI 查證世界級一致後照做 —— AG Grid [`columnMenuFactory.ts#L137-L160`](https://github.com/ag-grid/ag-grid/blob/0d8a65afa5ffceeac0afb0610940300bb1cc4eb8/packages/ag-grid-enterprise/src/menu/columnMenuFactory.ts#L137-L160) `if (!(isAscending && isDefaultSort)) result.push('sortAscending')`、`if (!(isDescending && isDefaultSort)) result.push('sortDescending')`,MUI X [`GridColumnMenuSortItem.tsx#L56-L73`](https://github.com/mui/mui-x/blob/fb409313b3a5f97c613b1698f5e0752176447993/packages/x-data-grid/src/components/menu/columnMenu/menuItems/GridColumnMenuSortItem.tsx#L56-L73) `sortDirection !== 'asc'` / `sortDirection !== 'desc'` 才渲染該項;判定 `lib/sort-cycle.ts` `columnMenuShowsSortDirection`);「取消排序」出不出 = 這一欄在不在排序裡(`columnMenuShowsCancelSort`;AG Grid v33 欄位選單這一欄有排序就出「Clear Sort」[`columnMenuFactory.ts#L123-L133`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-enterprise/src/menu/columnMenuFactory.ts#L123-L133)、MUI X v7 [`GridColumnMenuSortItem.tsx#L29-L39`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/menu/columnMenu/menuItems/GridColumnMenuSortItem.tsx#L29-L39) 這一欄有排序就出「Unsort」);K7 多重排序時藏它的理由(見本列來源總帳)已消失。**鍵盤**:⌄ 收起時是寬 0 + 透明,不是 `display:none`,一直在 Tab 順序裡 —— 排序區按 Tab 下一站就是這一欄的 ⌄,聚焦時展開;兩態之後點擊循環裡沒有取消,鍵盤使用者走 ⌄ →「取消排序」。**觸控:不另外處理,跟桌機同一套** —— user 2026-09-26 對「只有滑過才出現的小按鈕在手機上:A 不能滑過的裝置就常駐(AI 推)/ B 完全照桌機」已決「先維持」、不客製(題目、原話與處理住 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` 的 L11 那一列;未來方向記在同檔 backlog:全面讓手機也有滑過、行為與桌機一致)。後果:沒有滑過能力的裝置上 ⌄ 出不來,取消排序走排序面板;沒有排序面板的表在觸控上取消不了排序。2026-11-12 AI 曾加過「`@media (hover: none)` 時 ⌄ 恆顯示」(`c78b35e1`,做的正是當時沒被選的 A),2026-11-14 收回;防再犯的靜態檢查 `scripts/test-hover-revealed-affordances.mjs`(PR 檢查 verify-static 那一組):DS 非 story 原始碼不得出現「不能滑過的裝置」的媒體條件(`(hover: none)` / `(any-hover: none)` / 同一條件的否定寫法,大小寫不分;註解裡提到不算)【AI 推導:要不要立這條是主線 2026-11-14 定的,寫法與範圍是 AI 訂的,依據是本句的 09-26 已決事項;規則管的是全 DS,不只表格】。桌機維持現況:已排序欄的 ⌄ 仍是滑過才出現,沒有排序面板的表也不另外退回三態 —— **user 2026-11-12 拍板**,逐字:「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」;第四批成品頁「排序取消」題的建議選項是「甲：維持現況」(另兩個選項:「乙：正在排序的欄，⌄ 一直顯示」、「丙：沒有排序面板的表格，改回點三下循環（升 → 降 → 沒排序）」)。**消費端升級注意(WM)**:WM `WorkItemTable` 預設 `dueDate` 降冪排序、拖曳前提示「Please disable sorting to reorder tasks」、程式碼(`apps/`)沒有用 `DataTableSortManager`(WM 文件 `docs/work-blueprint/ds-cheatsheets.md` 以「⚠️ CRITICAL: the toolbar companion panels」開頭的那一條(2026-11-15 查時在第 185 行)提到它,英文原句寫它「NOT importable in the product」—— 已過期,DS 現行 root barrel 有出口)—— 升級後點表頭不會再回到「沒排序」,要照提示關掉排序得走該欄 ⌄ →「取消排序」(桌機滑過表頭、鍵盤 Tab 到 ⌄;觸控上 ⌄ 出不來,要有排序面板才取消得了 —— 見本列「觸控」)。**讀屏**:每個被排序的欄都帶 `aria-sort`,順位走排序區的 `aria-describedby`(「排序順位 N」,畫面上的數字 aria-hidden);從表頭或 ⌄ 選單改排序後 polite 播報一句 =「這一欄發生了什麼」+「結果」:「已依 狀態 降冪排序,共 3 欄排序:1 標題 升冪,2 狀態 降冪,3 優先級 升冪」「已取消 狀態 的排序,共 2 欄排序:1 標題 升冪,2 優先級 升冪」「已取消 負責人 的排序,目前沒有排序」「已依 負責人 降冪排序,其他欄的排序已清除」(**【AI 推導 2026-11-15】整組播報句 —— 句型「這一欄發生了什麼 + 結果」與上面每一句例句 —— 都是 AI 寫的,user 沒有逐字定過**;其中「其他欄的排序已清除」(一般點擊 / 選單把其他欄換掉時)與「目前依 X 升冪排序」「目前沒有排序」(拿掉後只剩一欄 / 零欄時)是後來補的三句,字串 `announceOthersCleared` / `announceRemaining` / `announceNone`。來源紀錄:第四批成品頁把其中兩句(「其他欄的排序已清除」「目前沒有排序」)列在「AI 先做了、請確認」那一節,user 2026-11-12 回覆逐字「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」—— 那句沒有逐句談到這些播報,不算 user 採納,整組仍是【AI 推導 2026-11-15】,不是 user 對這一項逐字拍板);多重排序時照順位全唸,讓使用者聽得到其他欄還在(見「A11y 預設」aria-sort 段的 Adrian Roselli 做法)。字串住 `lib/sort-cycle.ts`,兩份:**表頭** `DATA_TABLE_SORT_DEFAULT_LABELS`(選單項、順位描述、播報句同一份;形狀同 `data-table-filter-labels.ts`;2026-11-27 起(workspace H42)這一份整份併進 DataTable 的 `labels` prop(`DataTableLabels extends DataTableSortLabels`,鍵名不變;取值與表頭選單其他字見「九之二」表頭選單那一列;欄位顯示 / 排序兩個面板各自的 `labels` 2026-12-01 起也讀 I18nProvider `data-table-column-visibility-panel` / `data-table-sort-manager`,BL-087);**排序面板** `DataTableSortManager` 的 `DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS`,2026-11-15 起產品可經面板的 `labels?: Partial<DataTableSortManagerLabels>` 換字(A11;形狀照抄篩選面板 `labels`:只給要換的鍵、其餘淺合併預設值,預設值與型別由 `data-table-sort-manager.tsx` 出口、進 root barrel;涵蓋標題、「恢復預設 / 清除全部」與兩句播報、×、「加排序」、欄位 / 方向兩個下拉與刪除鈕 / 拖曳把手的讀屏名稱、方向下拉的升冪 / 降冪;預設值 = 開放前寫死在面板裡的字,一字未改;「升冪 / 降冪」兩份共用同一個值;欄位名稱照舊來自 `columns` 的 header;拖曳把手的讀屏操作說明(「按空白鍵或 Enter 提起…」)與拖曳中的播報句住全 DS 共用的 `../../lib/drag-announcements.ts`,經 I18nProvider `drag-announcements` 換(欄位顯示面板、TreeView、表格列拖曳同一份;2026-12-01,BL-085);**消費端升級注意(WM)**:新增的公開 API,不傳 = 跟以前一樣,WM 程式碼(`apps/`)沒有用 `DataTableSortManager`,不用改;WM 文件那份過期的小抄見本列上方「消費端升級注意」)。世界級:數字只在 ≥2 欄排序時出現 = AG Grid v33 [`sortIndicatorComp.ts#L157-L181`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/sort/sortIndicatorComp.ts#L157-L181)(`showIndex = indexThisCol >= 0 && moreThanOneColSorting`)與 MUI X [`gridSortingSelector.ts#L64-L76`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/hooks/features/sorting/gridSortingSelector.ts#L64-L76)(`sortIndex: sortModel.length > 1 ? index + 1 : undefined`);Shift 加入多重排序 = AG Grid [`sortService.ts#L17-L65`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/sort/sortService.ts#L17-L65);AG Grid 的數字在箭頭**左側**、Shift+點擊排序中的欄會把它移到最後(同檔 `updateSortIndex`),本 DS 數字位置依 user 規格、順位依排序面板。判定唯一住所 `lib/sort-cycle.ts` `nextSorting`(表頭點擊、Enter / Space、Shift 版、⌄ 選單三項全部呼叫這一支);閘 `scripts/test-data-table-sort-cycle.mjs`(判定表,含多重排序第 1 / 中間 / 最後一欄、序列、播報、呼叫端只用一支)+ `scripts/data-table-multi-sort-invariant.mjs`(真點擊 / 鍵盤、⌄ 選單、⌄ 在 Tab 順序裡、桌機靜止時 ⌄ 收起(含已排序的欄)、數字、9+、sm / md / lg 長相、多重排序狀態下 axe、佔位、播報、與排序面板雙向同步)。**來源總帳**:2026-05-04 K7(AI 訂)在多重排序時藏起箭頭與「取消排序」,理由「沒有順位編號的箭頭是片段資訊」—— 有了順位數字理由消失,2026-11-03 箭頭恢復、改寫成本列;2026-11-03 點擊規則 = user 2026-10-30「依序為'把此column加入sort並 first->last', 'last->first', '清除排序'」「然後不加shift的click則按照目前的邏輯,只要直接點了就會清空所有排序並以目前所點擊的column作為排序依據」「2. a」「3. 對」(三態、一般點擊清掉其他欄);2026-11-10「取消排序」多重排序時也顯示、按了清掉全部(AI 依 AG Grid / MUI X 推導);同日「升冪 / 降冪排序」改成只列這一欄目前不是的那個方向(修前兩項永遠都列;出處見本列 ⌄ 欄位選單句);**2026-11-11 user R16 定案改寫點擊與選單**(兩態;已排序的欄一般點擊 = Shift+點擊;「取消排序」只拿掉這一欄;已排序的欄選方向只翻這一欄),上列 2026-10-30 的三態與「清空所有排序」兩句、2026-11-10 的「清掉全部」都被取代 |
| **Sort arrow 顏色(2026-08-18 user 拍板)** | **繼承點擊區文字色,與 label 完全連動**:靜止 = header 的 `text-fg-secondary`,hover 隨 `hover:text-foreground` 與 label 同升;**禁**釘 `text-fg-muted`、**禁** primary。分家判準:`fg-muted` 家 = 永遠在場的裝飾/affordance 標記(Select trigger chevron / DatePicker 日曆 / SelectMenu 搜尋 / Accordion chevron);sort arrow = **套用後才出現的狀態資訊**(方向即資訊),歸行內圖示 canonical 預設 secondary 階(`item-anatomy.tsx` ItemIcon emphasis 預設)。世界級:Carbon 全狀態 `$icon-primary` 與 label 同階([carbon `_data-table-sort.scss`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/data-table/sort/_data-table-sort.scss))/ Polaris 繼承 `--p-color-text-secondary` 與 label 連動([polaris `IndexTable.module.css`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/IndexTable.module.css));Ant 的 active=`colorPrimary` 派(`'&.active': { color: token.colorPrimary }`,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/style/sorter.ts#L93-L94;唯一一家)不採 — 與 DS「chrome 低調、狀態不喧嘩」語言衝突 |
| Body cell internal(view endAction / clear / edit indicator)| Field family endAction(自動繼承)。**View 態零恆顯型別 icon(2026-07-08 A 案)**:editable affordance = hover outline(SSOT → field.spec.md L4/L6,`nakedCellEditableDisplayHover`);boolean = live Checkbox(`meta.control: 'switch'` 時 live Switch;勾選框那一半AG Grid 同);url = 格裡 Pencil 以外是連結(滑過整格出網址底線 + 手形;2026-11-06 user「照①乙②b」),能編輯的格另出 hover outline、不能編輯的不出(outline = 可以編輯,2026-11-10;下方 navigate-valued 第 1 條),另有滑過格 / 鍵盤聚焦時出現的 Pencil(Button text xs iconOnly,24、無框;由 LinkInput 的 `viewEditAction` 自己畫,表格只給出現時機 —— owner `../../patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」)當滑鼠唯一、也是鍵盤的編輯入口(非型別 indicator)。**cell 空值 = 全空白**(2026-07-08 B 案,SSOT → field-controls.spec.md「null / undefined 值」surface 分流表) |
| Row dedicated action column | Button `xs iconOnly` 24px(見「九、Row Actions」) |
| Toolbar | Button(action-bar 共識) |

❌ Header cell 塞 `<Button size="sm" iconOnly>`(權重不一體)/ Body cell 手刻 `<button>` 繞過 Field endAction / Row action column 用 Inline Action(需 chrome affordance)。

### 十、與 Toolbar 的關係

DataTable 不內建 toolbar。Toolbar 是外部用 action-bar pattern 組合的，保持職責分離。篩選、排序、分組走統一入口（toolbar 按鈕），不做在表頭的 per-column filter。這些按鈕的 variant 規則見 `action-bar.spec.md`。表格上方的標題、搜尋列 / 工具列與表格之間的距離(與工具列的尺寸)→ `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 3「標題塊」。**標準零件與預設排法**(2026-12-01 盤點,BL-137;行事曆同一個邏輯 `../Calendar/calendar-parts.spec.md`「工具列」;user 原話在 `governance/backlog/items.json` BL-137):搜尋 = `Input size="sm" startIcon={Search}`(寬度規則 `../../patterns/action-bar/action-bar.spec.md`「搜尋框」)、篩選 = `text sm` 圖示鈕(`pressed` = 有條件)+ `DataTableFilterPanel`、排序 = 同上 + `DataTableSortManager`、欄位顯示 = 同上 + `DataTableColumnVisibilityPanel`;預設排法 = 左搜尋、右操作群(篩選 / 排序 / 欄位顯示 → 主按鈕 → 溢出,`action-bar.spec.md` 第二、三節),DS 範例共用 `../../stories-helpers/scene/data-toolbar.tsx`(只給範例,值不建 token —— `action-bar.spec.md`「搜尋框」值住哪裡)。產品照這組零件增刪改。

### 十之一、放進 Field(表格當欄位的控件)

表單裡一張子表(例:「新增任務」的子任務、設定頁「依專案設定」)用 `<Field><FieldLabel/>…<DataTable/></Field>`,表格上方的標籤就是它的名字。DataTable 自我宣告為**整塊控件**(檔尾 `fieldLayout = 'block'`,`../Field/field.spec.md`「Control area:Inline vs Block」表的 inline DataTable 那一格),在 Field 裡**寬 = 控件列寬**、與上下的輸入框同寬,欄寬再照「六之二」長滿;產品不用寫 `w-full`。consumer 的 `className` 照樣蓋得過(要窄就寫寬度)。不在 Field 裡不受影響。2026-12-01 前沒有宣告:Field 的控件列是 flex,表格縮成欄寬總和(例:Dialog 展示「開著換寬度」的 lg 對話框內容寬 606px = 640 − 左右框線 1×2 − 左右 loose 16×2,子任務表只有 426px;2026-12-01 實測),要產品自己補 `w-full`(BL-123)。閘 `scripts/data-table-in-field-width-invariant.mjs`。

### 十一之一、Cell 垂直對齊 + icon canonical

兩種行高模式,格子都把一行字高以內的內容放在第一行(固定 = 整格置中;自動 = 第一行盒,第四節),所以字、圖示 + 字、勾選框這類 consumer render 直接 inline-flex + gap-2。**比一行字高的東西(24px 頭像 / Tag / xs 鈕)或上下兩行的內容(頭像 + 名字 + email)用公開寫法 `DataTableCellContent`**(2026-11-28 BL-045):內容自帶跟 Field 檢視載體一樣的上下透明框(一條 `--field-border-width`),第一行字落在格子的第一行線上、換成兩行時第一行(含圖片)不動、多的往下長;比一行字高的東西放進 `ItemPrefix`(`h-[1lh]` 槽,`../../patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」)—— 佔一行字的高、置中、不把列撐高;排版同 item-anatomy 的列(`flex items-start gap-2`)。不包它直接放 24px 的東西:md 列被撐高 1px、第一行偏 0.5px(格子只保證不比這更差)。命名(三重測試):DS 既有 `DataTable*` 出口前綴與表格內部 `renderCellContent` 同義;外部「cell content」= 格子的內容包裝:Ant Design 底層 rc-table `${cellPrefixCls}-content`(https://github.com/react-component/table/blob/master/src/Cell/index.tsx )、MUI X `longTextCellContent`(https://github.com/mui/mui-x/blob/v9.18.0/packages/x-data-grid/src/constants/gridClasses.ts );DS 內沒有同字不同義。Icon size:sm/md→16 / lg→20(對齊 Field family,禁 14/18/24 自由挑)。`renderCellContent` 對 `React.isValidElement(content)` true / `isKnownCompound`(select/multiSelect/person/multiPerson/url/date/time/boolean)bypass `TruncatedText`(`../../patterns/element-anatomy/truncated-text.tsx`;2026-07-19 前是檔內的 TruncateCell,已移除);primitive 才走 truncate + hover tooltip。❌ consumer wrapper 加 `leading-none` / `h-full` / `align-middle` 治標 — 根因常在 TruncatedText 包覆。

### 十一、Cell 單行截斷原則

固定行高下 cell 單行,空間不足:純文字 `text-overflow: ellipsis`;Tag 文字內部 truncate(Tag bg 跟縮);multiSelect 動態 `+N`;Person avatar 不縮 name truncate;Link truncate。每個 view 態元件自管 truncation,Cell `overflow-hidden` 僅 safety net。截斷必顯 `...`(禁硬裁無 ellipsis)。截斷 hover 顯 tooltip。自動行高(`rowHeight="hug"`)的 wrap 欄不適用(可換行撐 row 高)。**使用端自訂 cell**:回傳 JSX 又沒設 `meta.type` 的欄,DataTable 不替它截斷(上一節「bypass」;回傳 JSX = 使用端自己排版),要截斷就三選一 —— 設 `meta.type`(交給該型別的 view 態元件)、用 root 匯出的 `useTruncated` hook 自組截斷 + 提示,或經子路徑 `@qijenchen/design-system/patterns/element-anatomy` 匯入 `TruncatedText`(internal,包裝並自行確認後使用,`../../../ds-canonical/rules/ui-development.md`「Internal primitive」)。

### 十二、可推導值用 `calc()` 表達(不硬寫結果)— 上游動,下游自動跟著算

行高與 cell 垂直內距的公式住在**第四節**(`--table-cell-py`),不在這裡重述——同一個公式只准有一個住所。列高 token 本身在 `tokens/uiSize`。

### 十三、狀態處理職責邊界

DataTable 只管「column + data」;Loading / Error / Disabled-整表由 consumer 外層處理。Empty 自動渲 `Empty`。Dark mode / density 走 token。**Loading**(無資料 → 外層 `Skeleton × N rows`;有資料 refresh → 容器疊 `<CircularProgress/>` 24px center + table `opacity-disabled` reuse,**禁**:內建 loading prop / Empty 套 loading / 自定義 opacity)。Skeleton 表示尚無 row shape，refresh overlay 則保留目前資料與 table geometry。

---

## 捲軸(pinned header / column + scroll canonical)

3-panel(left-pinned / center-scroll / right-pinned),center body 用 **native `overflow-x-auto`**(非 ScrollArea),header 透過 JS `onScroll` 同步 scrollLeft。**不用 `<ScrollArea>` 的理由**:Radix viewport nested div 會 break scrollLeft 同步;pinned column 需「左右獨立 scroll + 中央共享 scroll state」,單一 viewport 不適配。

**Tech debt**:macOS auto-hide vs Windows/Linux 常駐 scrollbar,cross-OS 視覺寬度差異。**consumer 不得以 `::-webkit-scrollbar` override**(2026-09-05 撤回原「consumer 可 override」建議):裸 `::-webkit-scrollbar` 會把 overlay 捲軸強制變成佔版面的 classic 捲軸,正是缺陷 H 選用標準屬性 `scrollbar-width: thin` + `scrollbar-color` 的理由;捲軸顏色只由語意色 `--scrollbar-thumb` / `--scrollbar-track` 決定;產品不寫這兩顆(`../../tokens/token-system.spec.md`「誰可以讀」主題甲),要換色由設計系統改值。ScrollArea 重構列 post-v1。**機械閘**(2026-09-08):`scripts/data-table-scrollbar-visibility.mjs` 在任何機器上重現 Windows 幾何(拿掉 headless 的 `--hide-scrollbars` + 根規則造 17px / 11px 傳統捲軸、DPR 1–1.5、另跑原生 CSS 組),對每支 DataTable story 驗「捲動區完整在裁切框內、捲軸外側一半的像素真的是捲軸、slot 縮 1–3px 後不溢出」;`scripts/data-table-scroll-cost.mjs` 量每捲一步的強制排版次數。**未結**:user 在 Windows 回報兩軸捲軸各有一半看不到(轉述)(2026-09-08),Mac 模擬重現不了,已修的是填滿高度時漏扣外框邊框的 2px(自 2026-04-30 起),完整歸因待 Windows 截圖與環境資料(Chrome/Edge 版本、OS 縮放、瀏覽器縮放、哪支 story)。

---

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
// (無 totalCount prop — 全集筆數 M 由 consumer 自持;2026-07-13 D1 拍板移除 DS 內零消費 no-op prop)
selectable?: boolean | 'single' | 'multi'  // default false(不啟用);true 等同 'multi';single 永遠 include
isRowSelectable?: (row: TData) => boolean
preserveSelectionOnFilter?: boolean   // default false
```

對齊 `useControllableState` idiom(Field / Switch / Checkbox 已用)+ MUI X DataGrid v8 `rowSelectionModel { type:'include'|'exclude', ids }`(https://cdn.jsdelivr.net/npm/@mui/x-data-grid@8.29.5/models/gridRowSelectionModel.d.ts)/ AG Grid `selectAll + toggledNodes`(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/interfaces/selectionState.ts#L1-L5)反向選取共識。**計數(consumer)**:`mode==='all' ? M − excluded.length : ids.length`(M = consumer 自持的全集筆數,DataTable 不收 totalCount prop)。**受控值進出同形**:`selection` 只收 `DataTableSelection`,跟 `onSelectionChange` 送出的是同一型 —— consumer 把收到的值原樣存進 state、原樣傳回來(同 `useControllableState` idiom,value 與 onChange 同型)。值要存在 state(或 `useMemo`)裡傳,**不要每次 render 現做** `{ mode: 'include', ids }`:物件身分每次變,依賴 selection 的列快取每次失效(2026-09-08 捲動卡頓根因之一就是這個)。原本另收 `string[]` 簡寫(自動轉成 `{ mode:'include' }`),寫下的理由只有相容,2026-11-16 移除(`../../../ds-canonical/references/props-naming.md`「相容政策」;登記變更帳本 `../../../ds-changes.json`)。

### 二、Checkbox column

- **位置**:最左,自動 left-pin(不論 consumer pin 哪些 cols);垂直:固定行高整格置中,自動行高放在**第一行**(第四節第一行規則;多行列不再對整列置中,2026-11-28 BL-045)
- **寬度**:固定 40px(system col;不可 resize、不可隱藏)
- **顯示時機**:**always visible**；selection affordance 不依賴 pointer hover，鍵盤使用者直接 Tab 得到、滑鼠使用者不必先滑過才知道這列可以勾〔UD-C27〕
- **Header tri-state**:none / indeterminate / all,使用既有 Checkbox `indeterminate` prop

### 三、全選邏輯(2-step pattern + 反向選取 inverted)

全選採兩階段，並以 inverted model 表示大型資料集：

1. Header checkbox click(none → all)→ 選**目前可見** rows(filter 後 visible-only)= `{ mode:'include', ids:[…visible] }`
2. 全頁可見已選 → BulkActionBar hint:「已選取本頁 N 個。**點此選取全部 M 個**」
3. 點 hint → consumer `setSelection({ mode:'all', excluded:[] })` 擴 dataset 全選,hint 改:「已選取全部 M 個。**清除選取項目**」
4. **反向選取(inverted)**:all 模式下取消勾選某幾筆 → 加進 `excluded`(`選取 = 全集 − excluded`);再勾回 → 移出 `excluded`。對 10k 筆只載 50 筆**不需列舉其餘 ID**,任意 toggle 順序封閉、O(1)。count = `M − excluded.length`(M = consumer 自持全集筆數),hint 顯示「已選取全部 M 個(排除 K 個)」。

不**一鍵**直接擴 dataset(避免誤觸大量資料,必先 2-step);擴選後的反向扣除由 inverted 模型自動處理。

### 四、互動

- click checkbox → toggle 該 row
- **shift-click checkbox** → 從 anchor row 到當前 row 區間選(內部 track anchor)
- header checkbox click → toggle 全可見
- **整 cell 區可點擊**(canonical):選取格的 padding 任何位置(不只視覺 checkbox 本體)點擊都觸發 toggle / select,表頭全選格同理(世界級分兩派:整列可點 / 只有勾選框;DS 取整格、列不可點,兩派都不完全相同 —— 依據是 user 2026-09-24 的反問;各家出處與 user 2026-11-30 維持整格的原話見下方「格的主要動作:整格是點擊範圍」的範圍與出口段,BL-104)。Disabled row 不觸發。**表頭全選格只在 `mode="multi"` 可點**:`single` 模式沒有「全選」這回事(RadioGroup 一次只能選一列),表頭選取格與「可選的列為 0」時一樣停用(`data-table.tsx` `isHeaderDisabled = selectableVisibleIds.length === 0 || mode !== 'multi'`;2026-09-27 補寫,此前只在程式裡)。實作:select cell 容器 div 的 `onClick` 委派到 `toggleRow` / `setSelection`,內部 checkbox / radio 用 `stopPropagation` 避免重複觸發。**試算表模式也一樣**(2026-11-27;user 原話第 1 則片段「但其實試算表類型最前面若有checkbox其實也不會有選取態，應該是點了就toggle比較直覺，其也沒必要被選取？」,全文與總原則見「Inline Edit」段下方「格的主要動作:整格是點擊範圍」):點選取格(勾選框或空白處)一下就切換這一列,不先選格,格游標不動 —— 選取欄不是格游標的停靠點。閘 `scripts/data-table-invariants.mjs` I44(範例「布林欄:試算表模式」)。
  - **分歧(照實寫,2026-11-27 查一手原始碼)**:AG Grid 開格選取時,點選取格的勾選框一下就切換、不改區間,但會聚焦那一格(註解逐字 "if we are clicking on a checkbox, we need to make sure the cell wrapping that checkbox is focused but we don't want to change the range selection",https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L184-L188 );點空白處 = 聚焦並把區間設成那一格(同檔 #L190-L199)、**不切換** —— 勾選只掛在勾選框的 input 上(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/selection/checkboxSelectionComponent.ts#L88-L98 )。所以下面「現行理由」那條說的 AG Grid「空白處不是死區」是「會聚焦」,不是「會切換」(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L190-L199 )。MUI X Premium 把勾選欄排除在格選取外(`if (field === GRID_CHECKBOX_SELECTION_COL_DEF.field) { return false; }`,https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid-premium/src/hooks/features/cellSelection/useGridCellSelection.ts#L211-L215 ),列點擊也略過勾選欄(https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/hooks/features/rowSelection/useGridRowSelection.ts#L764-L767 )。兩家點勾選框本身都一下就切換、不先選格(與本 DS 同);空白處兩家都不切換(本 DS 切換,是 2026-09-29 起的本條既有規則,試算表模式沿用)。
  - **理由已於 2026-09-24 換掉。** 舊理由寫的是「擴大 hit target 且不要求精準瞄準」—— 那是觸控論述,而 user 2026-09-24 裁示本 DS 以滑鼠指標的精度為前提,不拿觸控尺寸建議當依據。同日我一度依據另一條規則把 `onClick` 拿掉,**也是錯的,當天改回來**。
  - **現行理由是世界級一手對照**:AG Grid 的選取格整格都是點擊目標、空白處不是死區 —— 連點在勾選框上,AG Grid 也會聚焦外層那一格(原始碼註解逐字 "we need to make sure the cell wrapping that checkbox is focused",https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L184-L185)。其他三家資料表元件本輪未重讀一手來源,不列入背書。
  - **「命中區 = 懸停回饋形狀」那條規則不適用於表格的格**:三家是「hover 畫在列、點擊目標卻是格」,形狀本來就不一致。那條規則的成立範圍是**控件層**(按鈕、行內動作),owner 與撤回紀錄見 `ds-canonical/references/hit-area-canonical.md`「適用範圍」節。
  - **也不依「有沒有畫垂直格線」分流**:查無一手依據。真正切的那一刀是 `cellSelection` 這類 feature flag —— AG Grid 的 `columnBorder` 預設是透明色,同一份 DOM、同一份 JS,只差上不上色。
  - **選取欄在格線模式下有自己的欄間線**(user 2026-09-24 拍板補回來)。它曾有過專用規則,2026-05-12 退役時說好「走 inlineEdit canonical」,但 tsx 的選取欄分支在套上 `dtCellGrid` 之前就 early-return —— 舊線拿掉、新線沒接到,**兩頭落空**。實測全表 325 個格有格線、選取格是唯一沒有的那一個,勾選框與第一個資料欄視覺上併成同一個盒。現在列身與表頭都套 `dtCellGrid`,本區最後一欄仍不畫(`data-dt-last-col`,凍結邊界線 / 外框接管)。**這條跟可點範圍無關** —— 上一條已明記「有格線 → 整格可點」查無一手依據;補線是視覺 bug 修復,兩件事不綁在一起。

### 五、Disabled rows

- prop:`isRowSelectable?: (row) => boolean`
- 視覺:**僅 checkbox disabled + 灰**;**row 其他 cell 內容正常 render**——不可選取不代表該 row 的資料失去資訊價值
- 全選跳過 disabled rows

### 六、Selection × filter / sort 互動

- **`include` 模式**:filter 套用 → filtered-out 的 selected rows 預設清掉，避免使用者對目前看不見的列執行批次操作
- **`all`(反向)模式**:語意 = 「全部**符合當前 filter**的列 − excluded」→ filter 變動時 selection set 隨 filter **自然重算**(M 跟著變),`excluded` 保留不清(被 filter 掉的 excluded 列無害,回到該 filter 時仍排除);**不**套用上面的 include-mode 清除。consumer 計數用更新後的全集筆數 M(consumer 自持)。
- **opt-in `preserveSelectionOnFilter={true}`**(僅 include 模式)→ 給 productivity scope(使用者篩選後仍要對先前選的列做批次操作),保留 hidden selected,BulkActionBar 顯示「{visible} selected ({hidden} hidden by filter)」
- sort 套用 → selection 全保留(sort 不影響可見性,兩 mode 同)

### 七、BulkActionBar 整合(inline composition canonical)

`BulkActionBar` 是獨立 primitive(`../BulkActionBar/`),不內建。Consumer flex-column 容器 inline composition,**toolbar 永遠保留**，讓 filter / sort / search 在 selection 期間仍可用。Hint banner 用 `<Alert variant="neutral" placement="fixed">` + ReactNode title(資訊性 hint 非 info hue,canonical 見 `data-table.stories.tsx` WithBulkActions)。4 layout use case 詳 `../BulkActionBar/bulk-action-bar.spec.md`。

### 八、a11y 預設

- 每個 row checkbox 必有 `aria-label`:consumer 提供 `getRowAriaLabel?: (row) => string`,fallback `'選取此列'`
- header checkbox 的讀屏名 = `labels.selectAllVisibleRows`(預設「全選可見列」;2026-11-27 起經 `DataTableLabels`,之前寫死)
- 鍵盤:`Space` toggle / `Shift+Space` 擴 range / `Cmd/Ctrl+A` 選全可見 / `Esc` clear
- Selection 變更可選 `aria-live="polite"` 通知(consumer-implemented)
- **Multi mode 用 Checkbox / Single mode 用 Radio**，兩者在同一 row density 使用 sm。Single mode 內部 wrap `RadioGroupPrimitive.Root` 提供 context,header checkbox 抑制(single 無「全選」概念)。

### 九、L2 禁止事項

- ❌ 不用 hover-show checkbox(always visible canonical)
- ❌ 不在 disabled row 整 row 灰底,只 disable checkbox
- ❌ 不直接 row click 選取(預防誤觸,只 checkbox / 鍵盤)。例外:`selectable="single"` 可 opt-in
- ❌ 不一鍵擴 dataset 全選(必先「選本頁 + hint 點擊擴 dataset」2-step)
- ❌ Filter 後 hidden selected 不主動清除 hint 不顯示(必告知 user)

---

## L4:Advanced Filter(進階篩選 panel)

DataTable toolbar 的「篩選」按鈕展開 `<DataTableFilterPanel>` — flat 或 1-level nested boolean expression builder。實作 sub-file `data-table-filter-panel.tsx`(同 SortManager 對齊 sub-file pattern,**不另開 5-file**:spec / stories 都消費本檔)。結構 authority 是本節型別與 user 提供的 2026-05-02 reference image；外部產品名稱不作規則證據。

### 一、Mode

- `mode="flat"`:root children 只裝 condition(無 group)
- `mode="nested"`:root children 是 group,group 內 children 是 condition,**型別鎖死 1-level**

```ts
type FilterCondition = { kind: 'cond'; id: string; field: string; op: string; value: unknown }
type FilterGroup     = { kind: 'group'; id: string; conjunction: 'and'|'or'; children: FilterCondition[] }
type FilterTreeFlat   = { mode: 'flat';   conjunction: 'and'|'or'; children: FilterCondition[] }
type FilterTreeNested = { mode: 'nested'; conjunction: 'and'|'or'; children: FilterGroup[] }
```

`FilterGroup['children']` 只能 `FilterCondition[]` — TypeScript 編譯就拒 over-nest,不靠 runtime check。

Panel 額外公開兩個正交控制:

```ts
interface DataTableFilterPanelProps<TData> {
  maxConditions?: number
  labels?: Partial<DataTableFilterPanelLabels>
}
```

- **`maxConditions`**:計算 condition leaf 總數。flat = `tree.children.length`;nested = 所有 `group.children.length` 加總。未傳 = unlimited;有限值先 `floor` 並 clamp 至 ≥ 0,非有限非法值(NaN / -Infinity)fail closed 為 0。到 cap 後 initial-mount auto row、flat add、nested group 內 add、root add group、cell prefill 五條路徑全部拒絕;prefill 即使被拒仍呼叫 `onPrefillConsumed`，避免同一 request 重試迴圈。Controlled `value` 已超 cap 時**不裁資料**，只停用後續新增。
- **`labels`**:跟 `DATA_TABLE_FILTER_PANEL_DEFAULT_LABELS` shallow + nested maps deep merge。涵蓋 panel chrome、where / and / or(中文預設「當 / 且 / 或」)、欄位/operator/value placeholder 與 accessible name、刪除/新增/移除、multi-select 子 picker 的 trigger / empty 文案、PeoplePicker 的 trigger / search / empty 文案，以及 operator / relative-date group / option label maps。Panel dispatch 必須把這些子 picker 文案完整下傳，不能漏回 Combobox / PeoplePicker 的獨立 zh-TW defaults。Operator 未 override 的 key 回退 `OPERATOR_REGISTRY[].label`，registry 仍是預設文字 SSOT。**經 I18nProvider 換(2026-12-01,BL-087)**:每個字照 `../../lib/i18n/README.md`「Fallback chain」= `labels` → I18nProvider `data-table-filter-panel.<鍵>` → 預設中文;chrome 的鍵名 = 介面鍵名(where / and / or 照樣經鍵);運算子一個語意一個鍵(`operator*`,例文字的 `is`「等於」= `operatorTextIs`、單選 / 人員的 `is` = `operatorIs`、日期的 `is` = `operatorDateIs`、人員的 `is_set`「已指派」= `operatorIsAssigned`;全表 `filter-operators.ts` `FILTER_OPERATOR_DEFAULT_LABELS`,registry 每條以 `labelKey` 指向它),相對日期同法(`relativeDate*`);`operatorLabels` / `relativeDate*Labels`(依 op / 值)仍最優先。**型別變動(2026-11-11,05655fdf;v0.1.0-beta.148 之後的版本才有)**:`DataTableFilterPanelLabels` 多三個**必填**鍵 `resetToDefaultDone`(「已恢復預設篩選條件」)/ `clearAll`(「清除全部」)/ `clearAllDone`(「已清除全部篩選條件」),跟著「清除全部」與兩句播報一起加(見下方「Header 恢復預設 / 清除全部」);**消費端升級注意**:經 `labels` 只給部分鍵的不受影響(沒給的三句用預設中文 —— 已經換成別的語言的產品要補這三個鍵);自己寫一整份 `DataTableFilterPanelLabels`(型別標成完整介面、不是 `Partial`)的會缺這三個鍵而編譯失敗;WM 的篩選面板沒有傳 `labels`、全庫沒有引用這個型別,不用改。排序面板的同一種 `labels` 見本檔「Multi-sort header」列的字串那一句。

### 二、求值策略

採 TanStack `globalFilter` + 自訂 `globalFilterFn(row, _, tree) => evaluateTree(tree, row.original)`,**棄 `columnFilters`**(N 條同 column 不能 OR)。`evaluateTree` SSOT 在 `filter-tree.ts`。**比對精度(2026-07-04 Q6 實作)**:panel 建 condition 時把 `meta.includeTime` 固化為 `condition.datePrecision`('ms' / 'day';`evaluateTree` 簽名不變)— date ops 預設 day 級(本地 `startOfDay` 截斷,同 MUI X:date 欄把篩選值與格值都截到當天 0 點,https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/colDef/gridDateOperators.ts#L6-L46;AG Grid 預設比較子只把篩選值放在當天 0 點、格值原樣比較,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/filter/provided/date/dateFilter.ts#L305-L317;`is` 同步走日期比對非字串),`includeTime=true` 才 ms 全精度(避免日界線上的時間被截掉後誤判)。**週起始日(2026-11-24)**:同一個寫入點也把這一欄的「一週從哪天開始」固化為 `condition.weekStartsOn`(`meta.weekStartsOn` ?? 由 `meta.locale` 推,語系 → CLDR;規則住 `../DateGrid/date-grid.spec.md`「週起始日」),「本週 / 上週 / 下週」照它切 —— 沒傳 `locale` 的欄 = 預設語系 zh-TW = 週日起;之前寫死週一。同一欄的日期格編輯器與篩選值的日期選擇器用同一個值,區間邊界細節見 `filter-operators.spec.md`「8. 邊界案例」。

### 三、Operator × ValueShape SSOT

`filter-operators.ts` 的 `OPERATOR_REGISTRY: Record<ColumnType, OperatorSpec[]>` 是唯一 truth。Panel 完全 data-driven:field 選 → load op set → 選 op → 由 `valueShape` dispatch picker(`data-table-filter-value-picker.tsx`,@internal;2026-07-14 file-size 拆檔自 panel)。`is_set` / `is_not_set` / `is_true` / `is_false`(`ValueShape='none'`)不渲 picker。

`ValueShape` 是 DataTable 篩選編輯器的封閉內部命名空間；其中 `text` 只表示以 `<Input>` 編輯篩選值，與 Button 等元件各自命名空間中的同名視覺 variant 無關，不可跨 namespace 合併或推導語意。

ValueShape ↔ DS picker 對照(canonical 2026-05-02):

| Shape | Picker | 備註 |
|------|--------|------|
| `text` | `<Input>` | |
| `number` | `<NumberInput>` | |
| `date_single` | `<DatePicker>` | |
| `date_range` | `<DatePickerRange>` | Ant-style split-input(起訖兩個 input,https://github.com/react-component/picker/blob/9ecb0508645e1c0d9f3181263eecafdd1e262f6b/src/PickerInput/Selector/RangeSelector.tsx#L257-L274)|
| `date_relative` | `<Select groups>` 13 option × 3 group | 過去 / 目前 / 未來三個時間方向群組 |
| `datetime_single` | `<DatePicker showTime>` | `meta.includeTime=true` 時 promote |
| `datetime_range` | `<DatePickerRange showTime>` | 同上 |
| `select_multi` | `<Combobox>` | |
| `person_multi` | `<PeoplePicker>` 多選 | 2026-05-07 升級為真 picker,吃 `column.meta.people` |

### 四、UI canonical

- 第 1 row conjunction 是靜態 `where` label(中文預設「當」、And / Or 下拉與唯讀標籤「且 / 或」,英文字表 Where / And / Or;2026-12-01 BL-128 前中文預設夾英文。「當」= user 決策頁定,「且 / 或」= MUI X zhTW `filterPanelOperatorAnd` / `Or`(<https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/locales/zhTW.ts#L143-L144>)【AI 推導,證據收斂】),字對齊下方 Field value 起點 = 同一欄 And/Or 下拉框內的字線(左內距 `--field-bleed` = 框寬 + `--field-px` = 13;第 3 條起的唯讀 And / Or 同一顆標籤)。2026-11-25 前寫 `px-[var(--field-px)]`「= 12px」,漏了下拉的框寬:實量標籤字 12、下拉的字 13(淺色標準 / 寬鬆密度、深色標準密度三組都是);閘 `scripts/reading-context-invariant.mjs` G7「篩選面板字線」
- field 未選 → operator + value picker disabled;同 group 共用 conjunction(第 2 條 row 是唯一可改的 And/Or Select,改動連動整 group;第 3 條起唯讀顯示當前 conjunction — A6 canonical)
- **巢狀群組的間距**(`mode="nested"`;2026-11-13 補寫;第一點 2026-11-14 兩度改值(A70 改 loose、A72 改回 tight),最後的畫面 = A70 之前,另兩點的數值都是既有程式的值;歸到哪一條規則是【AI 推導】;下面三點由 `scripts/data-table-filter-group-spacing-invariant.mjs` 機械檢查,標準 / 寬鬆密度量像素):
  - 面板標題列 → 標題列底下第一個東西 = SurfaceBody 的上內距 = **`--layout-space-tight`**(標準密度 12 / 寬鬆密度 16),平鋪、巢狀、群組清光三種都一樣:條件列 / 群組是一串同樣的條目(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2 表「一串同樣的條目」:頂 = 筆與筆之間的距離 = 第三點的 `tight`;群組框有底色也照這一列、不照 bounded);只剩「加入篩選器」那一排按鈕 = element → `tight`,同值。型別上巢狀模式的根層只放群組(`filter-tree.ts` 的 `FilterTreeNested`),條件列在前就是平鋪模式。**最後一排(「加入篩選器」那一排按鈕)→ 面板底 = SurfaceBody 的下內距 = 與上內距同值**(同檔規則 4 表第 4 列:element → 容器底,面板不擋頁面、高度貼著內容 = 與頂部同值);最後一筆 → 那一排也是 `tight` —— 每一筆上下的空間一樣。只由 body 這一層給,群組框不加外距(同檔規則 4「同一段距離只由一層給」)。依據:2026-11-14 下午 user 在對話裡說篩選條件第一個距頂應該對齊條件之間的距離(逐字見 layoutSpace 規則 2 表下那一段;問句,AI 評估同意)。【更正 2026-11-14】A70(a3f7c7fd)照同檔「元件角色」那段留言 ① 的原則把群組框當 bounded region,群組在前時上下改成 `loose`(16 / 24),那一句拿掉、改回 `tight`;A70 之前(A5)的理由「群組是並列的 element」也不再用。
  - 群組框(`bg-muted` 圓角框,`data-table-filter-group.tsx` 的 `GroupBlock`):四邊內距 8、框內列距 8(條件 ↔ 條件、最後一條 → 「加入巢狀篩選」)—— 框裡四段(框頂到第一條、條件之間、最後一條到「加入巢狀篩選」、那一排到框底)都是 8,上下一樣【AI 推導 2026-11-14:對應 user 那句「不管是巢狀和非巢狀都是類似的概念？」;8 是元件內部固定值,不屬 layoutSpace 規則 2「一串同樣的條目」那一列(那一列要求筆距是版面間距)】;框外左邊 Where / And / Or 標籤的上內距 8,跟框的上內距同值,所以標籤外框的頂跟框內第一條條件的頂齊平【AI 推導 2026-11-13:這是量到的現況,原始碼沒寫為什麼是 8;排法是頂對齊,不是垂直置中】。標籤本身佔一條條件列的高(`h-field-sm`,= 條件列欄位與第二個群組 And / Or 下拉的 `size="sm"` 高),字在裡面垂直置中 → **標籤字的中線 = 框內第一條條件的中線**【AI 推導 2026-11-18】:同一個標籤(`ConjunctionLabel`)在平鋪的條件列裡本來就跟那一列垂直置中(`FilterRow` 的 `items-center`;框內第一條條件前面的 Where 也是),這裡照最相近的同一個用法;做法同 `../../patterns/element-anatomy/item-anatomy.spec.md`「Prefix 垂直對齊」—— 前綴包在跟它要對齊的那一行同高的容器裡置中,不讓它頂對齊一個比它高的東西。2026-11-18 前文字標籤只有一行字高(21),字的中線比第一條條件高 3.5 / 5.5px(標準 / 寬鬆密度,38649f5a 的建置實量);下拉那一格同高,本來就對齊。由同一支閘的 M 段量(字量 Range 包住的行框,下拉量欄位外框)。這幾個 8 是元件內部固定值,不跟密度(`layoutSpace.spec.md`「該用 token(縮放)vs 刻意固定」表右欄「元件自身刻意固定」)。
  - 群組 ↔ 群組 = SurfaceBody 的塊距 `--layout-space-tight`(`../../patterns/element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」公式 1:有底色、有圓角的獨立框之間必留間距)。
- **空狀態(兩態,G fix 2026-05-04 v2)**:initial mount 且 value 空且 `maxConditions` 尚有容量 → auto-add 1 條空 condition row(field 未選 → operator / value 自動 disabled;讓 user 直接看到 row shape,不必先點 CTA;useRef gate 只 mount 一次);`maxConditions=0` 不 auto-add。user 手動刪光 → 只顯 inline `+ 加篩選` CTA、不 re-add，尊重已明確執行的清空意圖
- **CTA 位置**:緊貼最後一條 row(**廢 SurfaceFooter**),條件與「加入」屬同一語境;root-level「加篩選 / 加入篩選器」用 `tertiary`(輕量但有邊界,符合 root-CTA 重量),group 內「加入巢狀篩選」才用 `text`(更輕,inline 於 group 內)
- **Trash / 刪除**:row 是 form-control row → text Button(non Inline Action,違 item-anatomy canonical)
- **And/Or Select**:不再需要縮選單高度(2026-09-08 起選單 0 筆走與選項等高的訊息列、無最小高度,舊 `minRows` 已退役);**`where`(「當」)的字線**見本段第一點(左內距 `--field-bleed`)
- **Header 恢復預設 / 清除全部**(篩選面板與排序面板 `DataTableSortManager` 同一條;2026-11-11。欄位顯示面板 `DataTableColumnVisibilityPanel` 的「恢復預設」2026-11-15 併入同一條,它沒有「清除全部」):兩顆按鈕是兩件事、兩個位置。「恢復預設」= 回到**產品存的那一份**(篩選 `defaultValue` / 排序 `defaultSorting` / 欄位顯示 `defaultVisibility` + `defaultColumnOrder` —— 命名一律 `default` + 受控 prop 名;使用者存的檢視、管理員設的預設都住在 consumer 端),標題列右側按鈕位、`RotateCcw` 圖示鈕、aria-label「恢復預設」,`value` 與預設不同(deep equal)才出現,不傳預設 = 不出現(欄位顯示的「一樣」= 面板列出的每一欄顯示 / 隱藏都相同,含鎖定欄,順序也相同(【AI 推導 2026-11-15】);沒寫 = 顯示,`{}` 與 `{ a: true }` 一樣 —— 同 MUI X v7 [`utils.ts#L8`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/columnsManagement/utils.ts#L8)「`true` and not having a key are the same」);「清除全部」= 清掉全部條件(篩選回到 `createEmptyFilterTree(mode)`、排序回到 `[]`),「加篩選 / 加排序」那一排**靠最右**(左右兩端對齊,右緣貼 SurfaceBody 內距右緣)、`tertiary` variant `sm`(**user 2026-11-12 拍板**,逐字:「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」;與同一排左邊的「加篩選 / 加排序」同一種鈕,`../Button/button.spec.md`「Variant」表;2026-11-12 前是 `text`;不加 danger —— 沒有確認步驟也可逐條加回),由 `clearable`(預設 `true`)決定要不要提供,提供時**有條件列才出現**(篩選:`children.length > 0`,含初次掛載自動加的那一列空條件;排序:`sorting.length > 0`)—— 「自動加的那一列空條件也算」是 **user 2026-11-12 拍板**:第四批成品頁「清除全部」題的建議選項「維持,有任何一列就出現」(另一個選項是「至少有一列填好了才出現」),採用依據同上一句原話。兩顆的出現條件都是「按下去會改變東西」,**不以 callback 有無當渲染閘**(M23(f))。文案沿用 DS 既有字串:「恢復預設」= 篩選面板、排序面板(2026-11-15 起)與欄位顯示面板(2026-11-26 起,E9;之前字串寫在元件裡)的 `labels.resetToDefault`,「清除全部」= Combobox 一鍵清空。user 原話(逐字):「但我覺得排序面板可以多提供一個開關是用來決定是否顯示 clear 所有 sort的按鈕 該按鈕應該放在 add sort 那排然後直接靠在最右邊？」;更正(逐字):「有可能消費端的排序是可以被儲存的，而重置與清除所有就是完全不同的意思，所以本來就要有兩個入口吧？這兩者本來就不同，且是否有重置本來就是消費端產品決定吧？因為儲存的排序是做在消費端，你確定一下是否如此」(AI 查證:對)。**【AI 推導】**:`clearable` 預設開(多重排序 / 多條件下一鍵清除是常用動作,user 原話是「多提供一個開關」);沒有東西可清時**隱藏**而非停用 —— DS 既有一致(Combobox / Select「清除全部」有值才出現、本列「恢復預設」與預設不同才出現;2026-11-15 前這裡還列了「欄位顯示面板『恢復預設』有隱藏欄才出現」,那顆已改成本列的「與預設不同才出現」),世界級兩家同、一家不同:MUI X v7 篩選面板「Remove all」與「Add filter」同一列、`justifyContent: 'space-between'` 推到最右,`!disableRemoveAllButton && validFilters.length > 0` 才渲染([`GridFilterPanel.tsx#L289`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/panel/filterPanel/GridFilterPanel.tsx#L289)、[`GridPanelFooter.tsx#L27-L29`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/panel/GridPanelFooter.tsx#L27-L29),開關 `disableRemoveAllButton` [`#L60`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/panel/filterPanel/GridFilterPanel.tsx#L60));Polaris v13 Filters「Clear all」排在加篩選鈕之後、`appliedFilters?.length` 才渲染([`FiltersBar.tsx#L248`](https://github.com/Shopify/polaris/blob/%40shopify/polaris%4013.9.5/polaris-react/src/components/Filters/components/FiltersBar/FiltersBar.tsx#L248)、[`#L281-L282`](https://github.com/Shopify/polaris/blob/%40shopify/polaris%4013.9.5/polaris-react/src/components/Filters/components/FiltersBar/FiltersBar.tsx#L281-L282));反例 Ant Design 5 表格篩選下拉的 Reset 是停用([`FilterDropdown.tsx#L496-L512`](https://github.com/ant-design/ant-design/blob/5.24.0/components/table/hooks/useFilter/FilterDropdown.tsx#L496-L512) `disabled={getResetDisabled()}`),而且它用一顆鈕 + `filterResetToDefaultFilteredValue` 開關在「回預設」與「清空」之間二選一 —— 本 DS 拆成兩顆。**按下後(【AI 推導】)**:兩顆都會隨自己的動作消失,握著焦點時焦點交給同一個面板的「加篩選 / 加排序」(停用時給 ×),不掉到 `body`(`ds-canonical/references/keyboard-model-canonical.md`「按了之後自己變停用」節所列各 spec 的「焦點不可因 DOM unmount 掉到 body」;兩個動作之後的下一步都是重新加條件);欄位顯示面板沒有加條件鈕,照同一個順位直接給標題列的 ×(【AI 推導 2026-11-15】);面板內恆渲染一個 polite 區域播報結果(「已恢復預設篩選條件」「已清除全部篩選條件」「已恢復預設排序」「已清除全部排序」「已恢復預設欄位顯示」;篩選、排序(2026-11-15 起)與欄位顯示(2026-11-26 起,`labels.resetToDefaultDone`)都經 `labels`;欄位顯示那一句的預設 = 「已恢復預設」+ 面板標題,【AI 推導 2026-11-15】),使用者再改任何一處就清空,下一次才唸得出來。實作 `lib/panel-bulk-action.tsx`(三個面板共用一支);閘 `scripts/data-table-panel-reset-clear-invariant.mjs`。**2026-11-11 前**:排序面板的「重置」以 `onReset` 有無 + `sorting.length > 0` 當渲染閘(M23(f) 違反)、aria-label「重置」,DS 範例接成 `setSorting([])` = 其實是清全部 —— 兩義混成一顆;公開 API `onReset` 移除、不留棄用別名(別名會把「callback 當渲染閘」與「重置 = 清空」兩個錯一起留下;WM 0 處使用;型別層保留 `Omit<…, 'onReset'>`,舊寫法會編譯失敗而不是默默變成 div 的表單 reset 事件)。**2026-11-15 前(欄位顯示面板)**:「恢復預設」要另外開 `resettable` 才有、有隱藏欄就出現、按下 `onVisibilityChange({})` = 全部顯示 —— 產品預設就隱藏某幾欄時,這顆其實是「顯示全部」(與底部「顯示全部」重複),三個面板同一個詞兩種意思,按下後焦點也掉到 `body`;公開 API `resettable` 移除、不留別名(理由同上一句 `onReset`;它不是 div 的屬性,舊寫法型別層直接報錯;WM 0 處傳 `resettable`)。依據:照本列 user 2026-11-11 那句更正(重置與清除是兩件事、有沒有重置由消費端決定)機械落地,第四批成品頁列在「下一批直接做(照已經定的規則推得出來)」,user 2026-11-12 回覆逐字「第四批成品的問題都照你建議，但清除全部的按鈕用TERTIARY」——【AI 推導 2026-11-15】,不是 user 對這一項逐字拍板。世界級:MUI X v7 欄位管理面板的 Reset 同樣是回到之前那一份、不是全部顯示,一樣時停用([`GridColumnsManagement.tsx#L316-L319`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/columnsManagement/GridColumnsManagement.tsx#L316-L319) `setColumnVisibilityModel(initialColumnVisibilityModel)` / `disabled={isResetDisabled}`);它的「之前」是面板打開那一刻的狀態([`#L86-L88`](https://github.com/mui/mui-x/blob/v7.29.0/packages/x-data-grid/src/components/columnsManagement/GridColumnsManagement.tsx#L86-L88) `useLazyRef`),本 DS 是產品給的那一份、一樣時隱藏(同本列)。「恢復預設」還原這個面板改得動的全部 —— 顯示 / 隱藏 + 順序(**【AI 推導 2026-11-15】**;起因 user 2026-11-15 成品頁 B12 選項乙的留言,是問句,逐字:「我們的面板元件本身就包含可以 drag 拖拉順序的功能，所以預設本來就應該還原排序才合理吧？至於到底要不要多一個開關可以讓消費者選擇不還原排序，這部分我不確定，你自己研究評估，看到底根據我們的情境與元件特性怎樣比較世界級」):順序也比、也還原(拖曳是固定零件,見下一列;2026-11-15 前沒接順序 = 只比顯示)—— 預設順序 = 可選的 `defaultColumnOrder`(面板沒列的 id 略過、沒寫到的欄照 `columns` 順序接後面),沒傳 = `columns` 定義順序、鎖定欄排最前;還原只換面板那幾欄的位置,面板沒列的 id(例:選取欄)留原位。沒傳 `defaultVisibility` = 預設全部顯示;兩個預設都不傳 = 不出現。**不加**「不還原順序」開關:MUI X v7 欄位管理面板只管顯示、Reset 只還原顯示(上一句 `#L316-L319`),AG Grid [`resetColumnState`](https://www.ag-grid.com/javascript-data-grid/column-state/)「Resets the column state to match the current column definitions」—— 兩家都是「重置 = 還原這個介面改得動的東西」、沒有保留順序的選項;第三家 Material React Table v3.2.1 的顯示 / 隱藏欄位選單另有一顆只還原順序的「Reset order」([`MRT_ShowHideColumnsMenu.tsx#L127-L138`](https://github.com/KevinVandy/material-react-table/blob/v3.2.1/packages/material-react-table/src/components/menus/MRT_ShowHideColumnsMenu.tsx#L127-L138) `table.setColumnOrder(getDefaultColumnOrderIds(table.options, true))` / `disabled={!hasColumnOrderChanged}`,字 [`en.ts#L69`](https://github.com/KevinVandy/material-react-table/blob/v3.2.1/packages/material-react-table/src/locales/en.ts#L69) `resetOrder: 'Reset order'`),顯示 / 隱藏另由同一排的「Hide all」「Show all」管(同檔 `#L119-L126`、`#L147-L154`)—— 不採(【AI 推導 2026-11-15】):本 DS 的「恢復預設」= 回到產品存的那一份預設,跟排序 / 篩選面板同一條,不按項目拆成幾顆還原鈕;「顯示全部」已另有一顆(底部);沒有情境就不開參數,不為「之後可能有人用」先開(2026-11-15 前這裡的理由是「加了再拿掉會壞人」—— 0.x 相容政策下那不是理由,`../../../ds-canonical/references/props-naming.md`「相容政策」)。× 恆渲染,關閉走 PopoverClose、`onClose` 只是通知 —— 面板必須放在 `<Popover>` 裡(M23(f);2026-11-10 前沒傳 `onClose` 就沒有 ×)
- **欄位顯示面板的固定零件**(`DataTableColumnVisibilityPanel`;2026-11-15,照 M23(f) 落地,【AI 推導 2026-11-15】):標題列(恢復預設 / ×;恢復預設的出現條件見上一列)、搜尋、可拖曳排序的欄位列(鎖定欄除外)、底部顯示全部 / 全部隱藏 —— 恆渲染,不以傳不傳某個參數當功能閘:`columnOrder` + `onColumnOrderChange` 必填(順序怎麼存只有產品能做,沒有內建 fallback;`columnOrder` 沒寫到的面板欄照 `columns` 接在後面、`[]` = 照 `columns` —— 從 `[]` 開始也拖得動),`searchable` 已移除(2026-11-15,0.x 不留舊名),`lockedIds` 選填(哪幾欄鎖是資料);2026-11-15 前搜尋要傳 `searchable`、拖曳要傳順序才有,DS 範例因此漏接。user 原話(問句,逐字):「“是我寫範例時漏接了”為何可以漏接？這幾個面板不都是有很多地方是固定設計的「元件」嗎」。閘 `scripts/data-table-panel-reset-clear-invariant.mjs`。底部「顯示全部 / 全部隱藏」按下後,同一個 polite 區域唸結果「已顯示全部欄位」/「已隱藏全部欄位」(2026-11-21 起;之前無聲):這顆按下去不消失、只把字換成相反的動作,焦點留在它身上,讀屏不一定唸出聚焦中按鈕換了的名字。走上一列的 `lib/panel-bulk-action.tsx`,只改顯示 / 隱藏、不碰順序;使用者再改任何一處就清空(【AI 推導 2026-11-21】,同上一列「按下後」)。**面板上的字**(2026-11-26 起,E9;之前全部寫死、產品換不了):經 `labels?: Partial<DataTableColumnVisibilityPanelLabels>` 換 —— 形狀與用法同排序面板的 `labels`(只給要換的鍵、其餘淺合併 `DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS`,預設值與型別由 `data-table-column-visibility-panel.tsx` 出口、進 root barrel);鍵 = 標題 `title`、搜尋框 `searchPlaceholder` / `searchAriaLabel`、恢復預設 `resetToDefault` 與播報 `resetToDefaultDone`、底部切換鈕 `showAll` / `hideAll` 與兩句播報 `showAllDone` / `hideAllDone`、每一列拖曳把手 `dragToReorder` 與眼睛鈕 `hideColumn` / `showColumn`(鍵名沿用排序 / 篩選面板同義的那幾個);預設值 = 開放前寫死的字,一字未改。不在 `labels` 裡:欄名(`columns` 的 label)、標題列 × 的讀屏名稱(PopoverHeader 內建,見 `../Popover/popover.spec.md`「A11y 預設」)、拖曳把手的讀屏操作說明與拖曳中的播報句(全 DS 共用的 `../../lib/drag-announcements.ts`,同排序面板,經 I18nProvider `drag-announcements` 換)。面板的 `labels` 沒給的鍵看 I18nProvider `data-table-column-visibility-panel`(2026-12-01 起,BL-087)。閘同上(`scripts/data-table-panel-reset-clear-invariant.mjs` (5b):每個鍵一格,不傳 = 預設值)
- **工具面板的寬度**(三個面板 `DataTableSortManager` / `DataTableFilterPanel` / `DataTableColumnVisibilityPanel`;2026-11-15):產品改寬走 **`width` / `minWidth` / `maxWidth`**(數字 = px,共用 `lib/panel-width.ts`),不走 className(className 仍可蓋預設寬,但不是正式管道,也不帶下限)。user 原話(逐字):「此外，所有data table的工具面板應該都要具備可以被消費者調整寬度的能力對吧？處理方式照你建議，但好奇我們ds width通常是用在哪？這邊不得用的原因為何」—— 「照你建議」= research-r5 選項 B(有型別的寬度參數 + 視窗夾限 + 下限);名字照同日「尺寸:甲」(`../../../ds-canonical/references/props-naming.md`「尺寸參數」)。規則:
  - **預設寬不變**:排序 30rem、篩選 640 / 巢狀 760、欄位顯示撐滿外層 `PopoverContent`(DS 範例與 WM 給 `w-72` = 18rem)。
  - **視窗夾限恆在**:寬、上限、下限都夾在 `min(…, 100vw − 2rem)`(`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_VIEWPORT_MAX_WIDTH`,值沿用篩選面板 2026-05-04 起的寫法)—— 375px 寬時三個面板與 × 都在畫面內。2026-11-15 前排序面板沒有夾限:375px 寬時浮層 482、右緣到 490,標題列的 × 跑出畫面(research-r5 實測)。
  - **下限**(【AI 推導 2026-11-15】,算法 = research-r5 選項 B 第 4 點「從列的組成推出來」;各元件常數旁有算式):排序 25rem、篩選 35rem(巢狀 + 120px)、欄位顯示 15.5rem。`width` 比下限窄 → 照下限畫(開發模式 `console.warn`);`minWidth` 只能把下限往上拉;`maxWidth` 壓不過下限(CSS `min-width` 勝 `max-width`);視窗比下限窄時視窗夾限優先(這時篩選列裡固定寬的欄位 / 條件下拉會在面板內捲動 —— 手機寬篩選列本身的排法是另一項既有缺陷,research-r5 建議另開)。
  - **篩選面板巢狀**:`width` 是平面寬,巢狀自動 + 120px(= 預設 760 − 640;research-r5 子選項「甲」,AI 傾向、user「照你建議」);`minWidth` / `maxWidth` 是整個面板的邊界,不加差額。
  - **欄位顯示面板**:傳了 `width`,外層 `PopoverContent` 要用 `width="hug"`(同排序 / 篩選面板;否則被外層的 18rem 裁掉)。
  - **與 DropdownMenu / SelectMenu 的 `minWidth` 同一套**(2026-11-17 A95 起):三處都是「只能把元件自己的下限往上拉」,規則住 `../../../ds-canonical/references/props-naming.md`「尺寸參數」第 8 條。(之前那兩個是取代預設下限、可以更窄。)
  世界級(有自己畫面板的那一類都給有型別的數字參數):AG Grid Side Bar 工具面板 `width` / `minWidth`(預設 100)/ `maxWidth`([`iSideBar.ts#L24-L42`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/interfaces/iSideBar.ts#L24-L42))、Advanced Filter Builder `minWidth`(預設 500,[`iAdvancedFilterBuilderParams.ts#L1-L30`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/interfaces/iAdvancedFilterBuilderParams.ts#L1-L30))。閘 `scripts/data-table-panel-reset-clear-invariant.mjs` (6)(量面板根元素寬、375px 在視窗內、下限寬裡沒有元素凸出;對照組 = 「寬度參數不作用 / 沒有下限 / 沒有視窗夾限 / 預設寬被改」等 13 個突變各自剛好紅該紅的列)。
- **Relative date 群組**:`DATE_RELATIVE_GROUPS` Past / Current / Future,走 `<Select groups>`
- **Labels / i18n**:所有 panel-owned 可見文字與 accessible name 經 `labels`；operator 與 relative-date maps 是 nested partial override。Column header / option label 仍由 consumer 的 `ColumnDef` 提供，不由 panel 翻譯。
- **Readable secondary copy**:`where`(「當」)/ 第 3 列起 conjunction 與 field placeholder 用 `fg-secondary`，在 `surface` / nested `muted` 背景維持 WCAG AA 正文對比；不可退回只適合弱化 icon / 非正文 metadata 的 `fg-muted`。
- **Condition cap**:任何 add CTA 到 cap 時保留於原位置但 disabled；group creation 本身帶 1 個 condition，故消耗 1 容量。刪除後立即恢復新增。
- Trigger button checked(`aria-pressed`):`value` 有 ≥ 1 active condition → on(語意:資料被篩,獨立於 refresh)

### 五、Filterable column 判定

| 條件 | 是否出現 |
|------|---------|
| Display column(無 `accessorKey`)| ❌ 慣例排除 — 判定實際只看 `meta.type`(display column 不設 type 即不出現;非 TanStack 機械限制,設了 type 仍會列入)|
| Accessor + 有 `meta.type` | ✅ 預設 |
| Accessor + `meta.filterable: false` | ❌ opt-out |
| Accessor + 無 `meta.type` | ❌ 無 type 無法決定 op set |

**Composite column**(兩 field 合一欄):資料 atomic + render composite:篩選、排序只對單一欄位成立,合成欄只負責顯示。要 filter 細顆粒 → 拆 atomic column,不在 panel 另設 composite-filter 機制。

### 六、L4 禁止事項

- ❌ 同 group 混 AND / OR(boolean ambiguity)
- ❌ 動態切換 `mode`(會丟 group 結構,mount 後鎖死)
- ❌ 1+ 層 nest(型別禁;UI 不提供 add-group-inside-group button)
- ❌ Drag handle reorder filter(filter 順序不改變 boolean expression 的求值結果，提供 reorder 只會產生虛假 affordance)
- ❌ Composite column 直接 filter(拆 atomic column)
- ❌ 自開 5-file 結構(spec / stories 合進本 spec + `data-table.stories.tsx`,對齊 SortManager sub-file pattern)

---

## L4 Inline Edit / Nested rows / Row drag(2026-05-04)

### Inline create row(表格底部「+ 新增」列)— 只定義 idle 態(2026-07-08 WM 戰役 codify,user 拍板)

**點擊後的編輯內容 consumer 自組**(常被客製,不 canonical 化、不加 DS API):TanStack headless 無此 feature(https://tanstack.com/table/v8/docs/guide/custom-features)、AG Grid 無內建(官方 blog 教 pinned row DIY:https://blog.ag-grid.com/add-new-rows-using-a-pinned-row-at-the-top-of-the-grid/)。**可定義的只有尚未點擊的 idle 列**,幾何全消費既有 token(零新值):

**主人規格點名・產品可讀**(讀來對齊、不可覆寫):`--table-row-sm` / `--table-row-md` / `--table-row-lg`(列高 3 顆)、`--table-cell-px`(儲存格左右內距)。產品自組的「+ 新增」列讀這 4 顆,才會跟上方資料列同高、同一條左緣。表格其他的值(`--table-cell-py`、`--table-cell-hover-outline-color` 等)產品不讀。依據:user 2026-11-10 token 第 4 題「4甲」(拿來對齊的值要主人規格點名才可讀,第一批只有這 4 顆);本段標題「user 拍板」那一條(2026-07-08)登記簿查無逐字原話,4甲 是目前可引的依據。分類表 `../../tokens/token-registry.json` 該列 `product: "read"` 與本段一致,閘 `scripts/token-creation-invariant.mjs` C7 比對兩邊。

- **高度** = `h-table-row-{size}`(與 data row 精確同高 — 上方「三 region row 精確同高」延伸到此列)
- **左 padding** = `--table-cell-px`,「+ icon + 文字」對齊**第一資料欄**內容起點(啟 selection / drag 系統欄時同樣對齊第一資料欄,新增列的文字才會跟上方資料同一條左緣)
- **Typography** = cell 同字級(`fieldDisplayTextClass(size)`)+ `text-fg-muted`(placeholder 語感);Plus icon 同 `fg-muted`
- **Hover** = 整列 `neutral-hover` + cursor-pointer,**整列可點**(hit-target 對齊 L2「整 cell 區可點擊」)
- **點擊 → inline**(不強制開 dialog;欄位複雜的 create 另走 Dialog 可並存);建議行為(非契約):Enter 提交後保持編輯態連續新增(連續建立多筆時不必每次重新點開)、Esc 還原 idle 列
- **拒絕**:全寬 dashed 按鈕(表單語境 idiom,dashed 不在 DS 視覺語言);idle 列是 row 形(跟資料列同一個形狀,讀起來是「下一列」而不是另一個控件)

### Inline Edit — per-column opt-in

`columnDef.meta.editable: boolean | (row) => boolean`(`true` / fn-true 才開)。Commit:blur or Enter → `onCellCommit(rowId, colId, value)`;Cancel:Esc。例外:`rowHeight="hug"` 表的 string cell,edit 是 `Textarea` — Enter 換行、`Cmd/Ctrl+Enter` commit(blur 同 commit)。

| ColumnType | Trigger | Edit mode |
|--|--|--|
| string | click cell | `<Input>` autoFocus |
| number / currency | click cell | `<NumberInput>` |
| date | click cell | `<DatePicker>` |
| select / multiSelect | click cell | `<Select>` / `<Combobox>`(select 欄有 `meta.getRowOptions` 時選單只列這一列可選的值,見「七、Column Type」依列可選項) |
| person / multiPerson | click cell | `<PeoplePicker variant="naked">`(選人 picker) |
| **boolean** | **整格切換**:一般模式點格裡任何地方一下就切換並送出;試算表模式點控件本身一下、點空白處第一下選格、已選的格再點一下(下方「格的主要動作:整格是點擊範圍」,2026-11-27) | `<Checkbox>` 無 mode 切換;`meta.control: 'switch'` 時 `<Switch>`(見「七、Column Type」布林欄的控件) |
| **url** | **滑過格 / 鍵盤聚焦時出現的 Pencil**(格裡其他地方開連結;空值 / 不是網址時 click cell)(Button text xs iconOnly,由 LinkInput 自己畫;見下方 navigate-valued 第 3 條)| `<Input>` —— 不是 LinkInput:LinkInput 進編輯時預設先顯示成連結,格子需要直接打字(第 4 條的 documented 例外)。格裡 Pencil 以外開連結 — 屬下方「navigate-valued cell 通用類別」第 1 條 |
| **title**(可開啟的文字欄,2026-11-29) | **同 url**:滑過格 / 鍵盤聚焦時出現的 Pencil(格裡其他地方呼叫 `meta.onRowOpen(row)` 開這一筆的詳情,有 `meta.getRowHref` 時是真連結;兩個都沒有或沒有字時 click cell) | 同 string(`<Input>`;自動行高時 `<Textarea>`)—— 值就是一段文字。屬下方「navigate-valued cell 通用類別」,規則見該段「可開啟的文字欄」 |

**「click cell」只認落在格子 DOM 裡的點擊**(2026-11-26,workspace F 組 F1 回報的 bug 修正,AI 推導的工程修):格裡頭像的名片、多人格的「+N」浮出清單畫在 portal(body),上面的點擊照元件樹冒上來,不算點這一格 —— 點名片的「傳訊息 / 語音通話 / 查看更多」或名片空白處,格子不進編輯,名片照常動作。規則與 React 原文同 `../SelectMenu/select-menu.spec.md`「觸發欄位的開關只認按在觸發欄位 DOM 裡的 click」;判準全 DS 共用 `../../lib/pointer-press.ts` `pressLandedInDom`(`data-table.tsx` `onEditableCellClick` / `onSpreadsheetCellClick`)。修前點名片任何地方,檢視態的 PeoplePicker 換成編輯態、名片跟著卸載、選人清單打開。機械閘 `scripts/data-table-invariants.mjs` I42。

### 格的主要動作:整格是點擊範圍(2026-11-27)

**總原則**:格裡有一個「點了就做」的主要動作時,**整格都是它的點擊範圍**,滑過整格就有回饋(控件自己的滑過樣式 + 手形)。**點在控件本身**(勾選框 / 開關 / 連結)= 任何模式一下就執行;**點在格裡空白處** = 一般模式一下就執行,試算表模式(`spreadsheetMode`)第一下選格、已選的格再點一下執行(格已選中,之後每點一下都執行);**沒有主要動作的格**(唯讀的布林格、不能編輯又沒有連結可開的網址格)沒有延伸區、沒有手形 —— 一般模式點了沒有反應,試算表模式只照「點任何格」移格游標(點格即編輯的格另照上表 Trigger 欄);**試算表模式的選取欄(列勾選)一下就切換、不先選格**,格游標不動(「L2 Selection」整 cell 區可點那條)。主要動作看格的內容、不看能不能編輯:唯讀網址格照樣開連結(下方第 1 條),唯讀布林格的值不能改,所以沒有。**兩個實例**:網址格(開連結,下方「Navigate-valued cell 通用類別」第 1 條)、布林格(切換值並送出,上表 boolean 列);之後新的「點了做主要動作」的格照這句,只在上表登記它的主要動作是什麼。

**做法(一個機制)**:控件自己的 `::before` 鋪滿格(格本來就 `relative`)—— 點格 = 點控件(中鍵 / 右鍵 / 讀屏都是控件本身的行為),滑過格 = 滑過控件(`../../../ds-canonical/references/hit-area-canonical.md`「懸停回饋 ≡ 命中區」,格裡的控件那一欄)。網址格 = LinkInput `linkHitAreaFromHost`、布林格 = `./cell-registry.tsx` `BOOLEAN_CELL_STRETCH`(標記 `data-bool-stretch`);試算表沒選中的格帶 `data-dt-select-first`,`./data-table.css` 收起延伸區(只剩控件本身),選中後鋪滿。閘:`scripts/data-table-invariants.mjs` I33(試算表再點切換)/ I44(一般模式整格切換與滑過、試算表點控件 / 空白處、選取欄)、`scripts/data-table-link-cell-invariant.mjs` L10(網址格)。範例:DataTable 展示「布林欄:開關與勾選」「布林欄:試算表模式」。

**來源**:user 2026-11-27 原話(逐字,DS 對話,四則都是問句):第 1 則「可是 checkbox點整格會勾選欸？是否行為不一致？」「我在猜是否會區分為試算表類型表格與非試算表類型表格？」「所有都是正中布林編輯元件時會直接作用，但是若是試算表類型，像air table 點了格子第一下且非正中布林編輯元件就只代表選取該格，再點一次同樣地方才會toggle 布林編輯元件，再點一次一樣也會toggle因為格子已經被選取；若是非試算表類型則是點了整個格子都會直接toggle布林編輯元件，這樣就跟其最前方的 checkbox邏輯一致。但其實試算表類型最前面若有checkbox其實也不會有選取態，應該是點了就toggle比較直覺，其也沒必要被選取？這樣說是否合理？」(原訊息分三段);第 2 則「你問的兩點其實我都有看過範例啊，第一點就是 airtable,第二點就是clickup,notion都是類似」「而且其實 link input 在定義的時候有提到」「因為通常大家在該格常用的是開啟連結」「所以點擊空白的地方可以視為這個格子的快捷」「而此快捷就是開啟連結,」「是否有這樣說過？」「這說法跟我提的做法邏輯很類似吧？」「是否合理？」(原訊息分八行);第 3 則「然後不管試算表與否，點擊布林編輯器都要能直接運作，」「不管有沒有選取格吧？這是本來就有的定義，對吧」「否則看起來會很像壞掉沒反應」(原訊息分三行);第 4 則「但反正邏輯就是布林編輯元件所在的整格都可以 toggle,」「但到底要點一次還是點兩次本來就是按照試算表與否去區分而已」「我上面這樣說對嗎？」(原訊息分兩段)。AI 查證後判為合理、照提法實作;**總原則這一句的寫法【AI 推導,依第 4 則整理】**,「沒有主要動作的格」「主要動作看內容不看能不能編輯」兩句【AI 推導,對齊下方第 1 條既有規則】。**取代**:2026-09-26「試算表模式 boolean 再點一次:沒有可進的編輯,游標留在原格」(下方「試算表模式」表「點任何格」列)與 2026-11-27 線 S 寫的「點格裡空白處只移格游標」—— 依 2026-11-27 user 原話的提法(問句,AI 查證後採用)取代。

**範圍與出口(user 2026-11-30 已決,BL-104)**:布林格維持整格是點擊範圍,不依有沒有欄間線分流。user 原話(逐字):「我覺得就維持現狀，實際上 Airtable和notion就是跟我們一樣，我之前說過了 然後目前現狀我覺得可以接受，反正消費者若判斷情境不適合整格可以點擊那就使用自定義格並自行塞入元件」。(原話提到的 Airtable,一手文件只寫點勾選框 —— 「Hover your mouse over your preferred cell and click the checkbox to select or unselect.」https://support.airtable.com/docs/checkbox-field ;維持整格的依據是 user 的決定,不是這份文件。)所以:(1) **情境不適合整格時,用自訂格自己放公開的控件**(欄定義的 `cell` 渲染 `<Checkbox>` / `<Switch>`,不設 `meta.type: 'boolean'`;點擊範圍 = 控件本身,控件的讀屏名照「A11y 預設」格內控件的名字,依列命名);(2) **單一欄可編輯只要 `meta.editable`,不必開 `inlineEdit`** —— 布林格能不能切換只看 `meta.editable`,`inlineEdit` 只決定畫不畫欄間線(上方「何時加欄間線」與「Don't」那條)。世界級照實記(2026-11-30 一手查證,各家名稱與原始碼 / 文件出處逐條寫在下一段「依據」與其中的「分歧」):可編輯的布林**資料格**,查到的一手文件都寫只有控件切換,整格派沒有找到一手文件(下一段「分歧」);**選取欄**分兩派(整列可點 / 只有勾選框),DS 的「整格、列不可點」兩派都不完全相同;沒有一家依格線分流。

**依據**:DS 內部先例 —— 網址格「格裡鉛筆以外點了開連結」(下方第 1 條,user 2026-11-06「照①乙②b」;2026-11-10 原話「…然後同時在非筆的地方都是會開啟最常用的功能（開啟連結）？這樣做有什麼問題？這樣不是跟輸入框一致？」)與試算表「有連結的 url 格再點一次 = 開連結」(下方「試算表模式」表「點任何格」列),是同一套「點格空白 = 這格的主要動作」;布林格是它的第二個實例,不是跨類別外推。產品行為:user 實際觀察(第 2 則原話點名的三款產品,標「user 實際觀察」;AI 沒找到寫明這個行為的一手文件 —— Airtable 的文件只寫「Hover your mouse over your preferred cell and click the checkbox to select or unselect.」https://support.airtable.com/docs/checkbox-field ,沒寫空白處)。**分歧(照實寫)**:AG Grid 的勾選格渲染器只在勾選框本身掛點擊、空白處不切換,格有焦點時按空白鍵才切換(`this.addManagedListeners(inputEl, { click: …` 與格上 `keydown` 的 `KeyCode.SPACE`,https://github.com/ag-grid/ag-grid/blob/9a24add90b3f6327bc67ffb49a99479d007ea71a/packages/ag-grid-community/src/rendering/cellRenderers/checkboxCellRenderer.ts#L59-L87 );Google 試算表文件只寫鍵盤「Tip: To toggle a checkbox in a focused cell, press Spacebar.」(https://support.google.com/docs/answer/1632199 )。本 DS 試算表模式焦點在格上按空白鍵仍不切換(下方鍵盤段「焦點在**格**上時 Space 沒有規定,不加」,不在本次範圍)。

### Navigate-valued cell 通用類別(2026-07-08 記為 user 拍板 codify,來源不明:登記簿查無原話 —— 原 url 專屬條文升級;2026-10-13 第 1–3 條改寫)

**定義**:凡「值裡有導航 / 開啟目標」的型別(url、title(可開啟的文字欄,見本段末);未來 parent / email / file / relation 同類),一律繼承四條 — 新型別只在上表登記一行,其餘全繼承,禁逐型別重刻(表格裡「是不是這一類」「這一格此刻有沒有可開的目標」「這一格畫不畫『值 + 鉛筆』外殼」只問 `./lib/navigate-valued.ts` 三支 `isNavigateValuedType` / `cellHasOpenTarget` / `cellDrawsNavigateShell`,`./data-table.tsx` 不寫 `colType === 'url'` / `'title'`【AI 推導;0.1.0-beta.155 規格核對後改寫:原句只列兩支,表格的截斷與 Tab 停靠卻另寫 `colType === 'url'` 答第三題 —— 網址格沒有連結也畫外殼,title 沒有目標就不畫,第三題不是第二題】):

**來源(2026-10-13;第 1 條 2026-11-06 起由 user「照①乙②b」改寫)**:user 原話「照你建議做到完美並自行驗證到完美」,回覆 AI 同日的建議乙(原文:「**乙:** 跟其他可編輯格一樣進入編輯,只有點網址文字才開連結;這和你 9/26 給 LinkInput 定的規則是同一句話。」;待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` Q3f)。
**撤回**:本段 2026-07-14(`9b7234bd`)由 AI 寫入的「排除 click-to-edit 與 hover outline」與「Atlaskit 分流為次選已評估不採」—— 07-08 A 案(`governance/planning/cell-indicator-ssot-rfc.md:262-268`)有記錄,但沒有 user 同意那一句的原文;那條排除的前提是「點格就是點到連結」,而那正是連結撐滿整格(`../LinkInput/link-input.tsx` 2026-10-13 前的 `block`)造成的樣子。

1. **點的規則**(上方「格的主要動作:整格是點擊範圍」的第一個實例,總原則住那裡;2026-11-06 原地改寫,依據 user 2026-11-06 原話「照①乙②b」,回覆決策頁 n8;能不能編輯都一樣):**格裡鉛筆以外點了開連結**,滑過整格出網址底線 + 手形(滑過有變化的範圍 = 點擊範圍,`../../../ds-canonical/references/hit-area-canonical.md`「懸停回饋 ≡ 命中區」)。所以**有連結的網址格不是「點格即編輯」的格**:點格不進編輯,能編輯的格鉛筆 = 滑鼠唯一的編輯入口(第 3 條)。**滑過的淺框跟著「能不能編輯」走,不跟「點了做什麼」走**(2026-11-10 原地改寫,依據 user 2026-11-10 原話「表格跟輸入框難道不應該是類似的邏輯嗎？hover連結表格難道不應該出現更深顏色的框嗎？然後同時在非筆的地方都是會開啟最常用的功能（開啟連結）？這樣做有什麼問題？這樣不是跟輸入框一致？」):**能編輯**的網址格滑過出淺框(`../Field/field.spec.md` L4;淺框 = 「這格可以編輯」,與 LinkInput 編輯模式連結狀態「外框滑過變深、框裡點了開連結」一致)+ 網址底線 + 手形,鉛筆以外點了照樣開連結;**不能編輯**的網址格不出淺框(同唯讀 LinkInput)。點擊結果由格的內容決定(有連結 = 開連結),淺框只說「可以編輯」。演進:11-06 – 11-10 有連結的網址格一律不出淺框(當時把淺框當成「點了會進編輯」)。實作 = 延伸連結:`cell-registry.tsx` UrlCell 傳 `linkHitAreaFromHost`,連結自己的 `::before` 鋪滿整格(格本來就 `relative`;`../LinkInput/link-input.spec.md`「Link 狀態」),鉛筆畫在它上面;`data-table.tsx` 用 LinkInput 的 `isLinkInputValueLinkable`(與畫不畫連結同一支判斷)把有連結的網址格排出點格即編輯;淺框另由 `cellShowsEditableHover`(格上與試算表浮層同一條,只看能不能編輯)決定。**試算表模式第一下仍只選格**(不然沒辦法只選這一格去複製 / 框選):沒選中的網址格帶 `data-dt-select-first`(與布林格同一個標記,上方「格的主要動作:整格是點擊範圍」),`data-table.css` 收起延伸區(只剩網址文字是連結),選中後再點才整格開(能編輯的格也是開連結、不進編輯)。**沒有連結可開時**(空值 / 不是網址):可編輯的格照其他可編輯格(滑過淺框、點格進編輯,試算表再點一次進編輯;按著拖過字再放開是選字,不算點一下),不能編輯的格沒有反應【AI 推導,同一條 user 原則:框裡沒有連結時,最常用的就是填網址】。範例:「就地編輯」「就地編輯 + 試算表浮層」的網址欄,PRD-004(供應商網址由採購部維護)不能編輯。演進:10-13 – 11-06 能編輯的格是「只有點網址文字開連結、其他地方進編輯」(上方來源段,待辦總帳 Q3f 乙)
2. **鍵盤**:一般模式下格本身**不是** Tab 停靠點(其他可編輯格是),鍵盤走格裡的連結(Enter 開)與 Pencil(進編輯)—— 同 LinkInput「外框本身不是 tab stop,鍵盤走 Pencil」(`../LinkInput/link-input.spec.md` A11y 段)。試算表模式格游標停在這格時 Enter / F2 = 焦點進到格裡的連結(不是進編輯),Tab 到 Pencil,F2 / Esc 回格導覽(下方鍵盤段)
3. **Pencil = Button `iconOnly` `variant="text"` `size="xs"`(24、無框)**,由 LinkInput 自己畫(`viewEditAction`:naked × view 外殼裡的 `ItemSuffix`,網址 → 鈕吃外殼 `gap-2`,以後加複製同一個槽、多顆 `gap-2`);表格只管出現時機(`revealGroup: 'cell'`)與按下去做什麼(`onRequestEdit`)。owner `../../patterns/element-anatomy/inline-action.spec.md` 實例表「DataTable body cell internal — 檢視態滑過才出現的動作」(user 2026-10-28「Q4用乙'」,本檔 :271 同句)。**出現時機不變**:滑過格或鍵盤聚焦時才出現(`ItemSuffix hoverReveal hoverGroup="cell"` = `opacity-0 group-hover/cell:opacity-100 group-has-[:focus-visible]/cell:opacity-100`,與列尾行內按鈕同一份;瞬間出現不淡入。2026-10-21 前這裡自抄一份、寫的是 `group-focus-within/cell`,滑鼠點過連結後鉛筆一直亮著,r1b DT-06),點下去鈕自己 `stopPropagation`(不讓格的點擊規則再處理一次)+ 呼叫 `onRequestEdit`。演進:2026-10-13 前是 Button `xs iconOnly tertiary`(24px 有框;出自 05ad90c3 2026-05-04,沒有寫理由)→ 2026-10-13 改成行內小按鈕 `ItemInlineAction`(16、無框)→ 2026-10-28 user 選乙'(24 無框;理由見 inline-action 實例表該列)。世界級:Atlaskit inline-edit 讀取態「If a link is clicked in the read view, default action should be taken」,點其他地方 `onEditRequested()`(`../LinkInput/link-input.spec.md` :63 已附一手原始碼);Salesforce 記錄詳情 `<a>` 只包住值的文字、編輯是另一顆鉛筆鈕(https://github.com/salesforce-ux/design-system/blob/cb91709d48074a8422a968fecda298a8bc715749/ui/components/form-element/record-detail/index.jsx#L64-L96)
4. **edit 觸發後 = 一般 field 行為契約**:Pencil 只負責「進入 edit」一步;進入後 autoFocus 進輸入、Esc 取消、Enter/blur commit、驗證時機、focus 樣式全部回歸 field-controls edit-mode canonical,與其他型別 cell edit 零特例。若 edit 態控件與 form 場景不同(url 用 plain `<Input>` 非 LinkInput — LinkInput edit 預設顯 link 態,cell 需直接輸入),**必在上表該行寫明 documented 例外 + rationale**,禁只留 code 註解

**可開啟的文字欄(`type: 'title'` + `meta.onRowOpen(row)` / `meta.getRowHref(row)`;user 2026-11-27 定案,2026-11-29 實作;消費者依情境選用)**:值是一段文字、點了開該筆詳情的欄(例:任務標題)= **與網址欄同一套** —— 點文字開詳情(點擊範圍同第 1 條:格裡鉛筆以外,滑過整格就是滑過它)、能編輯時滑過出現鉛筆、點鉛筆才編輯,第 1–4 條全繼承;**因詳情是內部連結,標題靜止為 foreground 字色(`text-foreground`)、滑過才換連結色**(`text-primary`,`../../tokens/color/color.spec.md`「文字連結」那一列)。**這是消費者依情境選用的欄型別(opt-in)**:沒選用的標題欄維持一般文字欄(string),可否編輯照既有 `meta.editable`;DS 不把它設成標題欄的預設。已在上方 Inline Edit 表登記一行。
  - **怎麼開:網址 + 回呼**(2026-11-29 改寫;user 2026-11-29 深夜原話「為何不能另開新分頁？我覺得要可以吧？然後這個 title 型別的欄位的定義確保足夠通用齁？有確認就可以」,問句、協調者轉述,對照 H7「就是要跟網址欄同一套」—— 網址欄是真連結、中鍵可開新分頁):`meta.getRowHref(row)` 給這一筆的網址(站內路徑或 https;不是網址的值 = 沒有,同 LinkInput 判斷畫不畫連結那一支)→ 格裡畫**真連結** `<a href>`、同一分頁(詳情是站內的;網址欄外連才 `target="_blank"`),中鍵 / Cmd·Ctrl+點 / 右鍵「在新分頁開啟」照瀏覽器;同時有 `meta.onRowOpen(row)` 時**一般左鍵**(沒按 Cmd / Ctrl / Shift / Alt)擋下預設導覽、改呼叫它(側板 / 對話框 / 站內導覽由產品做;修飾鍵條件同 React Aria `shouldClientNavigate`(https://github.com/adobe/react-spectrum/blob/aadf9e27c03df966bc8caa4ae1d8f06d894b2aa2/packages/react-aria/src/utils/openLink.tsx#L92-L103 )—— 它另要求同源、target 是 `_self`、沒有 download,本元件不看來源,因為 `onRowOpen` 是產品明給的);只有網址 = 左鍵照連結導覽;**只有回呼 = 按鈕**(讀屏「{標題} 按鈕」)—— 沒有網址,瀏覽器無從另開分頁,要能另開就給 `getRowHref`。讀屏照實:有網址 = 連結、只有回呼 = 按鈕(APG「A link widget provides an interactive reference to a resource.」https://www.w3.org/WAI/ARIA/apg/patterns/link/ ;「A button is a widget that enables users to trigger an action or event」https://www.w3.org/WAI/ARIA/apg/patterns/button/ )。世界級同一做法:Polaris IndexTable 主連結是 `<a href>`(`data-primary-link`),整列點擊轉給它、Cmd / Ctrl+點 `window.open(primaryLinkElement.current.href, '_blank')`,另有回呼 `onNavigation`(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris-react/src/components/IndexTable/components/Row/Row.tsx#L164-L183 );React Aria Table「Use the `href` prop on a `<Row>` to create a link.」,修飾鍵照原生開新分頁(https://github.com/adobe/react-spectrum/blob/aadf9e27c03df966bc8caa4ae1d8f06d894b2aa2/packages/dev/s2-docs/pages/react-aria/Table.mdx#L399-L437 )。
  - **通用性**(consumer-feedback-triage Step 2,2026-11-29 補):(a)「主欄 / 標題欄點了開這一筆」世界級普遍有 —— Notion title 屬性「It names each page in the data source.」(https://developers.notion.com/reference/property-object ),表格「In tables, hover over your first column and click the OPEN button that appears.」(https://www.notion.com/help/intro-to-databases );Airtable primary field「It represents a description of each record in the table」(https://support.airtable.com/articles/3542748232-using-formulas-in-airtable-s-primary-field );Polaris IndexTable「Use when clicking the row should navigate merchants to another page, like the row item's detail page.」(https://github.com/Shopify/polaris/blob/3f7954ae42fabf26d63cee68c23ceebfd7ef0972/polaris.shopify.com/content/components/tables/index-table.mdx#L78 );monday.com「The name column stores the title of an item and is always the first column on a board.」(https://developer.monday.com/api-reference/docs/item-name )。(b) 既有寫法組不出來:`url` 欄是外連、字一律連結色、沒有回呼;自訂 cell 要自己重做鉛筆、延伸點擊範圍與鍵盤。→ 做進元件(外觀與互動 user 2026-11-27 H7 已定);怎麼開(回呼)與網址都由產品給,欄型不綁任何產品的詳情頁【AI 推導】。
  - **沒有可開的目標**(`meta.onRowOpen` 與這一列的網址都沒有,或這一格沒有字)= 跟文字欄一模一樣(可編輯時點格進編輯、是 Tab 停靠點,按著拖過字再放開怎麼算、截斷、試算表的標記也同文字格);「有沒有目標」只住 `./lib/navigate-valued.ts` `cellHasOpenTarget`(格子畫什麼與表格分「點格即編輯」同一支),「畫不畫外殼」(Tab 停靠、拖過字不算點格、值不包截斷、試算表「第一下只選格」標記與格內模式那一層)只住 `cellDrawsNavigateShell`【AI 推導:「一模一樣」逐項對到程式;0.1.0-beta.155 前這種格拖過字照網址格不進編輯、試算表也帶網址格的標記】。
  - **畫法**:同一個 LinkInput 外殼與鉛筆(`../LinkInput/link-input.tsx` 內部參數 `viewOpenAction`,值換成「開詳情」的連結(有網址)或按鈕,盒子、延伸點擊範圍 `data-link-stretch`、截斷提示與網址連結同一套);滑過的底線與手形同網址連結【AI 推導:「同一套」只有字色不同】。值一行截斷(同網址格;`meta.wrap` 不作用)【AI 推導】。鉛筆讀屏名「編輯{這一格的名字}」(網址格是「編輯連結」)。
  - **鍵盤**:一般模式格本身不是 Tab 停靠點,鍵盤走格裡的連結(Enter;有回呼時 = 呼叫回呼)或按鈕(Enter / Space)與鉛筆(同第 2 條);試算表模式 Enter / F2 把焦點放進連結 / 按鈕,Tab 到鉛筆,F2 / Esc 回格導覽;沒有可開目標的格照文字格進編輯。排序、篩選與文字欄同一組(上方排序表、`./filter-operators.ts`)。
  - 範例:DataTable 展示「可開啟的文字欄」(營運任務清單,點標題開詳情對話框)。閘:`scripts/data-table-link-cell-invariant.mjs` L12(靜止主文字色、滑過連結色、整格點擊呼叫 `onRowOpen` 不進編輯、鉛筆進編輯、一般模式 Tab 不停在格上、試算表第一下只選格、沒有 `onRowOpen` 的格點格進編輯;有網址 = 連結、一般左鍵呼叫 `onRowOpen`、Cmd / Ctrl+點與中鍵開新分頁、只有回呼 = 按鈕)。
  - 來源:user 2026-11-27 回覆 H 批決策卡 H7,原話「就是要跟網址欄同一套，只是因為詳情都是內部連結，所以標題預設是foreground顏色,hover才會變成link的顏色」;同日補充原話「第二點那個其實可能是根據消費者的情境才這樣做的吧？不見得所有產品的標題欄位都是希望可以被編輯或是被點擊欸」(問句;判讀為「選用、不設成預設」是 AI 判讀)。連結色對到 `text-primary` 是照 color.spec.md 既有用途表【AI 推導】。

### 試算表模式(`spreadsheetMode`):點格、焦點框、區間色(2026-09-26)

**來源**:user 2026-09-26 同意三條改法(待辦總帳 `governance/planning/2026-09-25-interaction-and-hover-remediation.md` X35 / L7)。三條都只作用在 `spreadsheetMode`;預設模式與勾選列模式不變。

| 情境 | 規則 | 依據 |
|---|---|---|
| **點任何格** | 格游標(藍框)移到被點的那一格 —— **唯讀格、開關格與連結格的空白處都一樣**。Shift+點 = 從起點延伸區間(藍框留在起點);再點一次已選的格 = 進編輯,**只限**「點格即編輯」的格,唯讀格沒有可進的編輯,游標留在原格;**可編輯的布林格再點一次 = 切換值並送出**(之後每點一下都切換;上方「格的主要動作:整格是點擊範圍」,2026-11-27 —— 取代 09-26 的「boolean 再點一次:沒有可進的編輯,游標留在原格」,**依 2026-11-27 user 原話的提法(問句,AI 查證後採用)取代**,原話見該段);有連結的 url 格再點一次 = 開連結、不進編輯(格裡鉛筆以外都是連結,上方 navigate-valued 第 1 條,2026-11-06 user「照①乙②b」),沒有連結的可編輯 url 格再點一次進編輯。格內自己處理點擊的控件照舊:勾選框 / 開關本身一下就切換值(格沒選中也一樣,commit 後游標本來就回到該格)、連結開連結(游標也移過來)、鉛筆鈕進編輯。選取欄(列勾選)不在本列:點了一下就切換、不先選格,格游標不動(「L2 Selection」整 cell 區可點那條)。「點格」只認落在格子 DOM 裡的點擊:格裡頭像的名片、「+N」浮出清單畫在 portal,上面的點擊照元件樹冒上來,不算點這一格(格游標不搬到那一格、不進編輯;上方「Inline Edit」段)。**滑過樣式**:淺框提示給可以編輯的格(含有連結的 url 格,2026-11-10,上方第 1 條;沒選中時第一下照樣只選格),手形游標給點格即編輯的格;有連結的 url 格選中後滑過出網址底線 + 手形(同上方第 1 條);可編輯的布林格選中後滑過整格,勾選框 / 開關出自己的滑過色 + 手形(同一個延伸區) | W3C APG grid 原文「In a grid, every cell contains a focusable element or is itself focusable, regardless of whether the cell content is editable or interactive.」([grid-pattern.html#L74](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/grid-pattern.html#L74));AG Grid 36.2.0 按下即 `focusCell`,不看能不能編輯([cellMouseListenerFeature.ts#L183-L196](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/rendering/cell/cellMouseListenerFeature.ts#L183-L196));MUI X 9.14.0 放開時 `setCellFocus`([useGridFocus.ts#L390-L427](https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/hooks/features/focus/useGridFocus.ts#L390-L427));Handsontable 唯讀格「still allow navigation and copying of data」([read-only cells](https://handsontable.com/docs/javascript-data-grid/read-only-cells/))。DS 內部:方向鍵本來就走得到唯讀格(可走的欄只排除勾選欄),修前「滑鼠點不到、鍵盤走得到」自相矛盾 |
| **根節點與格游標只畫一個框** | 有格游標時,焦點框 = 那一格的 DS 焦點框(`focus-ring-inset`,2px `--ring` 往內),表格根節點**不畫**;此刻沒有格游標(例:按 Esc 清掉之後)才由根節點畫同一種內描邊。勾選列模式沒有格游標,仍由根節點畫。滑鼠點格與鍵盤移動看到的是同一個框;焦點離開格線區時格游標框收起(見表下第一條) | `ds-canonical/references/focus-canonical.md` A 類把「DataTable 根」列為「框畫在被指到的那一項上、容器抑制瀏覽器預設外框」,「框怎麼畫」只准三種幾何(原本的 1px `--primary` 是第四種,而且與根節點 2px 框同時出現 = 兩個焦點指示)。世界級(R21 實測)都只在格上畫、容器不畫:AG Grid「cells use a border only to indicate focus」([_general.css#L409-L420](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_general.css#L409-L420))、MUI X 根 `outline: 'none'`([GridRootStyles.ts#L184](https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L184))、APG `[role="gridcell"]:focus` 點線框([dataGrids.css#L72-L78](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/examples/css/dataGrids.css#L72-L78))。**框的粗細不是世界級共識**(AG Grid 1px `border: 1px solid`([_grid-layout.css#L281-L291](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L281-L291))、APG 3px 點線(同上 dataGrids.css))—— 2px 取自 DS 自己的焦點框幾何 |
| **區間格 × 列被滑過** | 區間格(`--primary-subtle`)在它那一列被滑過時**維持原色,淺深一致**;同一列的非區間格照常變 `--neutral-hover`,顏色與沒有區間的列相同。做法:含區間格的列被滑過時,滑過色不畫在列上、改畫在該列的非區間格上(`data-table.css`)。修前淺色不變(`--primary-subtle` 不透明)、深色 #1C304A → #243851(alpha 公式讓列的滑過色透上來) | 不新增 token(`../../tokens/README.md`「找不到現有 family 可鏡射 → 先質疑是否真需要」)、彩色底不疊層(`../../tokens/color/color.spec.md`「疊層只用在「底」」)、DS 內 `--primary-subtle` 被滑過從不換底(按下的 Button 只換字色)。世界級**兩派都有,不是共識**:MUI X 同列別格被滑過時選中格不變([GridRootStyles.ts#L142-L151](https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L142-L151)),AG Grid 讓列滑過透進區間([_grid-layout.css#L375-L392](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L375-L392))。本段依上面三條 DS 既有規則選前者 |

- **焦點離開格線區時格游標框收起**(2026-09-26,**AI 依 (b) 推導 —— (b)「只留一個焦點框」為 AI 建議、09-26 user 未另提 → AI 判讀照建議做,方向來自 user 原話「一個藍色focus ring 就已經夠顯眼了」**):格游標框只在焦點在格線區裡時畫 —— 表格根節點、某一格裡(含格內控件,例:勾選框;但控件自己畫焦點框時格游標框收起,見下一條)、或浮層編輯器。焦點用鍵盤離開格線區(Tab 到表頭控件(排序區、⌄ 欄位選單)或 Tab 出表格)時,框收起、**游標位置保留**,Tab / Shift+Tab 回到表格時原格重現;區間底色不受影響(選取不是焦點)。滑鼠按在**本表**以外(頁面空白、同一頁的另一張表、裝著本表的外層表格)時游標與區間一起清掉【待確認】(**出處:程式既有行為,2026-05-12 起只寫在 `data-table.tsx` 點外清除;程式註解引的 user 原話查無原文 —— AI 判讀:2026-11-03 把這條只在程式裡的行為寫進規格,並以它劃開「鍵盤離開保留 / 滑鼠按外面清掉」**;同日起只認本表的外框 —— 修前把「任何一張表的外框」都當成本表,同一頁兩張試算表時點另一張表的格,本表的區間與游標都留著)。否則那一刻是「表頭控件的焦點框 + 格游標框」兩個一模一樣的藍框。對齊資料表格派:格上的框只在格(或格內)有焦點時畫 —— AG Grid `.ag-cell-focus…:focus-within`([_grid-layout.css#L281-L291](https://github.com/ag-grid/ag-grid/blob/0fee5b7b1e839ae23fe860e404042448f3c1375d/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L281-L291))、MUI X `& .cell:focus`([GridRootStyles.ts#L266-L269](https://github.com/mui/mui-x/blob/c83b3dd6996f6913947b1be3e5d47655153ced60/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L266-L269))、W3C APG `[role="gridcell"]:focus`([dataGrids.css#L72-L78](https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/grid/examples/css/dataGrids.css#L72-L78))。試算表產品作用格常駐的做法未查證,不採。
- **格裡的控件自己畫焦點框時,格游標框不畫;格游標跟著鍵盤焦點走**(2026-10-21,r1b DT-03 / NEW-1):Enter / F2 把焦點放進連結格 / 開關格裡的連結、鉛筆、勾選框之後,那個控件自己有 DS 焦點框,格游標框收起 —— 否則同一格是同心兩個藍框(`../../../ds-canonical/references/focus-canonical.md`「一個項目只有一個指示器」;user 原話「一個藍色 focus ring 就已經夠顯眼了」,同檔來源總帳)。判準是瀏覽器**真的替那個控件畫框**(`:focus-visible`):滑鼠點勾選框時控件不畫框,格游標框照留,仍只有一個。在格裡的控件上按 Tab,焦點可能走到別一格的控件(連結 → 鉛筆 → 下一列的勾選框),**格游標跟著移到那一格**(只認鍵盤來的焦點;滑鼠點格裡的控件照「點任何格」那一列;編輯中、勾選欄不動),之後 F2 / Esc 回格導覽就停在焦點所在的那一格,不會一格有框、另一格有游標。W3C APG grid 原文 "Tab: Moves focus to the next widget in the grid"(焦點可以走,目前格跟著它)。修前:格游標框與控件框同時出現;Tab 出格後格游標留在原格、Esc 才跳過去。實作:`data-table.css` 的 `:has([role='gridcell'] :focus-visible)` 規則 + `data-table.tsx` 根節點 `onFocus`。整張表只留一個 Tab 停靠點(APG 的 roving tabindex)仍是 future tier(下方「Focus」)
- **Esc 行為不變**:未編輯時 Esc 清掉格游標與區間;焦點留在表格上,焦點框改由根節點畫(上表第二列)。**格游標 / 列選取是焦點所在控件自己的一層**(2026-10-01;表格根掛 `data-escape-layer="self"`):表格放在 Dialog / Sheet 裡第一下 Esc 只清游標、不關浮層,第二下才關;格編輯中由編輯器那一層先收(`../Field/field-edit-keys.ts`);**拖曳中**(鍵盤 Space 提起 / 指標拖曳)Esc 只取消拖曳,格游標與浮層都不動(`../../lib/drag-announcements.ts` `useDragAccessibility.escapeLayer`;排序面板 / 欄位面板同一條)。**宣告的條件 = 游標格此刻畫得出來**:游標所在的列被篩掉 / 換頁 / 刪掉、或游標所在的**欄被隱藏**,游標就清掉、這一層跟著消失(2026-10-07 補欄的那一半:修前欄被隱藏時根節點仍宣告這一層,鍵盤卻處理不到這一下 Esc,放在 Dialog 裡關不掉對話框)。規則與出處 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」〔UD-U1021-28〕。
- **機械閘**:`scripts/data-table-invariants.mjs` I31(區間格兩主題釘住)/ I32(根節點與格游標框不同時出現、格游標 = DS 焦點框、Esc 後由根節點接手、Tab 到表頭控件時只剩那個控件的框、Shift+Tab 回來原格重現)/ I33(點唯讀格、開關格空白、連結格空白都移動格游標,且開關值不變、不開連結;連結格的落點取在**網址文字畫出的範圍以外**,2026-10-13 前的挑點法挑不到「看起來空白、其實還在連結盒裡」那一段)/ I42(名片 portal 上的點擊不算點格:一般模式點名片三顆鈕與空白不進編輯、試算表模式不把格游標搬到頭像那一格;對照列點同一格內距必須進編輯)。連結格的點擊區(網址文字 / 文字右邊空白 / 內距 / Pencil × 一般 / 試算表)、鍵盤進出格、編輯結束焦點、編輯器名字、焦點框四邊真的畫出來(連結 / 可拖的欄頭,截圖比對,L8)、格內控件與格游標框只出現一個 + 格游標跟著 Tab 走(L9) → `scripts/data-table-link-cell-invariant.mjs`。滑鼠按在本表以外清掉游標與區間(另一張表、外層表格、頁面空白;Shift+點本表照常延伸)→ `scripts/data-table-click-outside-invariant.mjs`。

### Nested rows — forward TanStack

```tsx
tableOptions={{ getSubRows, getRowCanExpand, state: { expanded }, onExpandedChange }}
```
- Indent:`depth × var(--tree-indent-{sm,md,lg})` token SSOT(`tokens/uiSize/uiSize.css`,跨 TreeView)
- Chevron:注入 first non-`__select__` content cell,rotate-90 展/收;旋轉吃原地展開那一檔 `disclosureIndicatorMotion`(`--motion-duration-disclosure` 200ms、`ease-out`,與 TreeView 箭頭同一份;2026-10-13 起,原本 150ms;owner = `tokens/motion/motion.spec.md「展開箭頭跟它打開的東西同步」`)
- Click 分權:chevron stopPropagation 不 fire select
- Leaf placeholder:同層 sibling 有 expandable 時 leaf 也佔位
- a11y:`aria-expanded` 套在展開 chevron `<button>`(非 row);`aria-level` 尚未實作(row depth 目前僅以 `--tree-indent-*` 縮排視覺呈現)
- Visual interaction regression:`NestedRowsExpanderHoverState` 的 play 標記實際 chevron button；`visual-assertions.json` interaction 再由 Playwright 真 pointer hover 並 fail-closed 驗證唯一 target / trusted pointer hit，禁止只 dispatch synthetic hover event 假綠。
- Selection cascade:default OFF;`selectionCascade` opt-in 待 v2

### Drag visual SSOT(2026-05-06 v14.5)

Row drag + column reorder + TreeView 共用 `lib/drag-visual.ts`:source `opacity-disabled` 半透(沿用既有 disabled 透明度 token 表示「這列正在被搬走」,不另開 token)+ DragOverlay ghost(`bg-surface-raised` + `shadow-[var(--elevation-200)]`,**不 dim**)+ 2px primary drop indicator(row 水平 / column 垂直,皆 `bg-primary` `h-0.5` 或 `w-0.5`)。Column 用 pseudo variant(`cloneElement` 不能加 child);row 用 absolute div(2026-05-06 v14.6)。

### Row drag(v3 已 ship)

`enableRowDrag?: boolean` + `onRowReorder?: (sourceId, targetId, 'before' | 'after')`。Library:@dnd-kit/core(v15.0 Path B 用 `useDraggable` + `useDroppable`,不用 `@dnd-kit/sortable`)。**必填 `getRowId`**(否則 dnd 用 row.index reorder 後錯位)。

- **Handle**:Button tertiary iconOnly xs(GripVertical)24px chip,**只有底色被覆寫成不透明的 `bg-surface-raised`,其餘一律照 Button 平常的 initial / hover / active 走**(border / shadow 已 retire,2026-05-12 per user「我有叫你加 elevation 嗎」;2026-09-06 user 重申「其initial,hover,active狀態都是只改底色為bg-surface-raised,其餘不變,然後壓著那顆鈕的時候狀態應該是active吧？」)。**dnd-kit 的 `aria-pressed` 必須在傳進 Button 前濾掉** —— 它拖曳中恆送 `true`(core.esm.js:3436),而 Button 把該屬性解讀成 toggle 按下(button.tsx:196),會讓這顆非 toggle 的把手在拖曳中變成藍底藍字無框,fixed-position 浮層貼 row 左緣、不佔 column 空間(位置 JS 計算,實作見 `data-table.tsx`);**hover-reveal** 由 JS 控 visibility / opacity(row 或 handle hover 顯示)。**拖曳進行中三個把手全部不顯示**(2026-09-06 user 提案 + 實測收斂):把手存在的唯一理由是「表格列看不出來能拖」這個可發現性問題;拖曳一旦開始理由即消失,回到 `lib/drag-visual.ts` 的 SSOT ——來源半透明 + 落點線,畫面上無把手,與 TreeView(`../TreeView/tree-view.tsx` `TreeViewProps.draggable` 的 JSDoc「整列可拖(無 grip handle…)」)一致。拖影本就不含把手(clone `[role="row"]`,把手是 portal 出去的 fixed 浮層),隱藏後來源與拖影才對稱。**列已無鍵盤拖曳路徑**(2026-09-06 `c5d3b4c1` 拆除,詳本檔「列重排的鍵盤與單指標路徑」段):把手不再接收 dnd-kit 的 `onKeyDown`,`tabIndex` 恆為 -1、不進 tab 順序。故本條所述的隱藏只影響指標拖曳;先前此處以「拖曳中的即時回饋是落點線 + dnd-kit live region」為由,描述的是已被拆除的鍵盤路徑,已更正。(聚焦不顯示把手為**既有 a11y 缺陷**,另案)。Tertiary chip 非 ItemInlineAction 因透明背景撞 table border([來源](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/colDef.ts#L620-L628))。**位置換算到 fixed 浮層實際的定位基準**(2026-11-26,workspace F 組 F3 回報的 bug 修正,換算是 AI 推導的工程修、位置規範本身不變):把手是 `position: fixed`,表格祖先帶 transform / translate / filter / contain 之類的屬性時(含 DS Dialog 置中的 `-translate-x/y-1/2`、AppShell `portalContainer` 舞台),fixed 的基準換成那個祖先的 padding box;量到的視窗座標經 `../../lib/fixed-layer-origin.ts` 換算(量跟把手放在同一個 portal 目標的常駐零尺寸探針反推原點與縮放,不列舉屬性;不量把手本身 —— 把手自己的位移會被當成基準扣掉),把手仍置中在表格外框左緣、列中心。修前多偏出那個祖先的原點(實測 +256 / +30;workspace 回報 Dialog 內 +141 / +49)。試算表模式的互動圖層(格游標框、滑過框、浮層編輯器,`data-table-interaction-layer.tsx`)同一個換算。讀屏名與停用提示經 `labels`(`DataTableLabels`)可換字。
- **捲動與可視帶**(2026-09-10 取代 2026-09-09 的「裁切與所屬列相同」;user 原話「這樣的效果看起來好醜,drag button會直接被裁掉…jira在捲動table的時候會把drag button藏起來直到滑鼠再次滑到其他table row」):
  - **捲動即藏、真實移動才顯**:任何捲動(body、釘選面板、頁面、resize)一發生,正在畫的把手(hover 中或淡出中)**立即**隱藏(不淡出、不跟列走),直到指標座標真的改變才依 hover 重新顯示(150ms 淡入照舊)。Chromium 捲動後用同一座標補發的 mouseover / mousemove 不算移動(否則把手會在 user 沒有意圖下換列,舊把手半裁地掛在表頭線下淡出 = 殘影)。實作:`data-table.tsx` `rowDragScrollLatch`(模組層一份、document 上一個座標 listener、只有渲染過把手的實例訂閱)。
  - **整顆放得進 body 可視帶才顯示**:可視帶 = 所屬 body 面板的 client box(不含水平捲軸;傳統 17px 捲軸下把手不得坐在捲軌上)。24px 把手置中於列中心,上下任一邊超出可視帶就不顯示(部分露出的列沒有把手,捲進一點就有);把手永遠不出現在 body 可視帶之外。不再用 `clip-path` 把 chip 切成殘片。
  - **AI 推導的取捨**(非 user 拍板):部分露出的列暫無指標把手 —— 與 AG Grid(把手是欄定義 `rowDrag` 畫在列內儲存格、隨列被裁,該狀態下同樣看不到或只剩碎片,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/colDef.ts#L620-L628)一致;捲動中隱藏把手另有 user 實機觀察(官方文件未載)。位置不變(跨左邊框的浮層 chip,清單家族),不改成列內專用欄。鍵盤 / focus-visible 不受閂鎖影響(把手目前 tabIndex -1、聚焦不顯示,既有 a11y 缺陷另案)。
  閘:`scripts/data-table-handle-clip-invariant.mjs`(P0 整列可見 → 顯示且無 clip;P1 列半滑進表頭底下 → 指標未動不顯示、指標動了仍不顯示、移到完整列才顯示;P2 整列滑出 → 不顯示;P3 傳統捲軸幾何下把手底不越過 client 底;P0x 把手中心 x = 表格外框左緣;P4 / P4b 祖先帶 `transform: translateZ(0)` / `translate` 屬性、P5 真的 DS Dialog 裡(test-only「列拖曳把手(對話框內)」)→ 把手中心 = 表格左框、列中心 ±1px;`--selftest` 強制 opacity 1 必紅)、`scripts/data-table-invariants.mjs` I32 步驟 6(祖先帶 translateZ(0) 時格游標框 = 那一格)、`scripts/data-table-handle-position.mjs`(指標不動的捲動:第一個 scroll 事件後零把手;`--hover=follow` 指標有動:可見把手貼原列中心 ±1px,`--selftest` 注入 20px 偏移必拒)。保留 fixed portal、Button 與拖曳語意。
- **Sort × Drag 互斥**:sort.length>0 → handle disabled+Tooltip。**Top-level only**(`row.depth>0` 不顯 handle)。**Position**:active vs over 視覺位置 → `'after'`/`'before'` 對齊 `arrayMove`。**Consumer-managed mutation**:`onRowReorder(sourceId, targetId, position)`,DS 不持 row order，因為資料排序與 persistence authority 都在 consumer。
- **層級與並存**(2026-12-01,BL-099):把手是 `position: fixed`、portal 到表格旁的浮層宿主,層級 = `../../tokens/elevation/elevation.spec.md`「疊放順序」第 2 列(`z-20`):在表格內容之上、在並存遮罩(第 3 列)與並存本體之下;表格放在 Dialog / Sheet / AgentPanel 浮層裡時跟著那一層。表格進入 inert 的樹(並存對話框 / AI agent 浮層打開,`lib/overlay-coexistence.ts` `inertOutside`)時把手收起 —— 觸控點列後沒有 pointerleave、列的滑過狀態留著,不收就是一顆點不到的按鈕。修前寫死 `z-index: 50`,workspace 觸控點列後開並存對話框,把手畫在對話框上面。閘:`scripts/data-table-handle-layer-invariant.mjs`(中心點命中:在表格內容之上 / 在 `z-30` 遮罩之下;觸控點列後設 inert → 收起;`--selftest` 把手改回 50 必紅)。觸控上把手何時出現不另定,跟著 BL-006。
- **Virtualization 整合**(v3 2026-05-05):enableRowDrag 自動把 overscan 拉到 `Math.max(overscan, 5)` + drag 期 freeze `measureElement` + `modifiers={[snapToCursorModifier]}`(ghost top-left 對齊 cursor,不鎖軸)。**3-panel mirror sync**:primary 永遠 = center region(v15.4 撤銷「left 優先」— multi-instance same-id 是 dnd-kit anti-pattern,且 pinned column 是「鎖定欄」語意非 drag 起點),只有 center 掛 `useDraggable`;mirror region(left / right pinned)只掛 `useDroppable`,drag 期以 `useDndContext` 同步 source 半透視覺(Path B source 留原位,無 row transform);handle 只 render primary(center)避雙觸發。**Cross-parent drop 禁止**(已知 limit):nested 只同 top-level 重排,collisionDetection 過濾。**把手不表示「不能放」**(2026-09-06 user 逐字「本來就不需要invalid吧,我們不是就已經有引導的落點線了嗎？」):訊號在目標端 —— 不能放時就不出落點線、不出 `bg-drop-target`,起點不變色。與 `lib/drag-visual.ts`(拖曳視覺 SSOT,無 invalid 態)及另兩個消費者(TreeView / 欄位重排,同樣無 invalid 態)一致;外部對照:[Atlassian Pragmatic DnD 設計準則](https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/documentation/constellation/08-design-guidelines/index.mdx)「A background color change to communicate that dropping is possible should only be applied when a user can perform a drop operation.」、[MDN 拖放規範](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/Drag_operations)(游標為主要回饋,被拖元素不變外觀)、[React Aria](https://github.com/adobe/react-spectrum/blob/main/packages/dev/s2-docs/pages/react-aria/blog/drag-and-drop.mdx)(未定義 invalid 視覺)三家皆同。

---

## L5:分頁(Pagination,2026-07-06)

**共用模式(user 拍板)**:`Pagination` 獨立公開元件是頁碼視覺 SSOT(`../Pagination/pagination.spec.md`,細節不在此重述);DataTable 加 `pagination` prop 內建消費它——內部接 TanStack `getPaginationRowModel()`,表格下方 render 分頁列。對齊 Ant Table(消費 Pagination,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L138)/ Atlassian DynamicTable(`rowsPerPage`,https://cdn.jsdelivr.net/npm/@atlaskit/dynamic-table@19.3.8/dist/types/types.d.ts)內建派;shadcn data-table 教學同款「分頁 render 在 DataTable 元件 JSX 內」(https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/components/radix/data-table.mdx#L441-L466)。

**API**:`pagination?: boolean | DataTablePaginationOptions`——`{ pageSize?(**uncontrolled 初始值**,預設 20;之後變更由使用者操作選單驅動、經 onPageSizeChange 回報,動態改此欄位不生效——controlled 需求列 v2。注意與 Pagination 元件的 pageSize prop 語意不同:那是 controlled)、pageSizeOptions?(傳了才渲染「每頁 N 筆」Select sm)、showTotal?(傳 true 才渲染 range 資訊,= Ant showTotal opt-in 邏輯,Ant 是函式、預設不顯示:https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/index.en-US.md#L61)、page? / defaultPage? / onPageChange?(1-based dual-mode)、onPageSizeChange? }`。v1 = **client-side only**(全量 data 進來由 TanStack 切頁);server-side(`manualPagination` + 外部 total)列 v2。

**分頁列(bar)規則**:
- **bar 本體 SSOT 在 `<Pagination>` 完整形態**(2026-07-06 user 拍板:Pagination 元件提供完整功能、Table 按一致定義套用(轉述)):showTotal range 資訊、「N 筆/頁」選單、「資訊左、操作右」layout 全在 `../Pagination/pagination.spec.md`「完整形態」段——DataTable **只轉發 config + own TanStack state**(controlled 消費),不自拼分頁列
- **間距**:表格 → 分頁列 = `--layout-space-tight`(layoutSpace spec 規則 3「跨範疇 functional 交互」;Ant Table 分頁列上下 `margin` token,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/style/pagination.ts#L8-L13 / shadcn `py-4`,https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/apps/v4/content/docs/components/radix/data-table.mdx#L465,同量級)。**分頁列 → 容器底**:表格帶分頁列放在會給上下內距的容器(Dialog / Sheet / Popover 主體等 `data-layout-body`)最後、容器後面接 footer → 分頁列下方 = `tight`(與上方工具列 → 表格對稱;表格不撐滿也一樣)—— user 2026-11-29 定甲,逐字「可以照你建議，但我還是很好奇」(協調者轉達,交接資料夾 `notes/S155-status.md` 11-29 晚那一列;「甲」= AI 建議的 tight)。實作:分頁列自己標邊緣標記 `data-layout-region="control-row"`(有框區塊自己的控件列),容器自判住 `../../tokens/layoutSpace/layoutSpace.css`;後面沒有 footer(整頁尺度)目前仍照一般元素(`bottom` 48);user 2026-11-29 晚選不開例外、照整理後的原則(協調者讀成同樣 `tight`,同上交接資料夾),改值由 BL-082 落地。閘 `scripts/layout-body-edges-invariant.mjs`(--selftest φ)
- **分頁列的字**(2026-11-26 起,E10;之前不轉發,表格裡的分頁列換不了字):`DataTablePaginationOptions` 的 `labels?: Partial<PaginationLabels>`(range 資訊與「N 筆/頁」兩段帶數字的字)、`prevAriaLabel?` / `nextAriaLabel?` 原樣轉發 `<Pagination>` 的同名參數;取值順序與預設照 `../Pagination/pagination.spec.md`「完整形態」與「A11y 預設」,不傳 = 畫面不變。閘 `scripts/i18n-labels-override-invariant.mjs`(DT 列)
- **對齊**:純頁碼形態**靠右**(shadcn `justify-end` / Ant Table 預設 `bottomEnd`;原列的另兩家沒附一手來源,2026-11-16 撤回);完整形態由 Pagination 自帶 w-full justify-between
- **`total` 數源** = `getPrePaginationRowModel().rows.length`(filter 後全集)——**不是** selection all-mode 的 server-side 全集數 M(那由 consumer 自持,語意不同)
- filter / data 縮小時自動 clamp 當前頁;`isEmpty` 時分頁列整條不渲染(Empty 已渲染)

**與虛擬滾動互斥**:啟用分頁 → `useVirtual` 強制關閉——TanStack 官方定位兩者為互斥替代策略(分頁 = 每頁固定筆數主動換頁;虛擬滾動 = 連續滾動只渲可視列)。分頁時無虛擬化保護,建議 `pageSize ≤ 100`。

**高度上限預設連動**:未顯式傳 `maxHeight` 時,啟用分頁預設 **`'none'` 沒有上限、自然高度**(hug 當前頁)——頁碼是分頁的唯一導覽通道,再疊 body 內捲動 = 雙重導覽(一頁 20 筆只露 10 筆);對齊 Ant Table 無預設高度罩、`scroll.y` 顯式選配慣例(`scroll` / `y` 預設皆為 `-`,https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L143、#L306)。未分頁維持既有 `400`(px)預設;**顯式傳 maxHeight 一律尊重**(分頁 + 頁內捲動可並用)。

**Selection 交互**:header checkbox「全選」= 當頁可見列(page-scoped,rows 即當頁);跨頁已選 ids 翻頁不清除;BulkActionBar 2-step「已選本頁 N → 選全部 M」語意與分頁天然契合(見 L2 段)。`aria-rowcount` = 全集筆數 + 1(非當頁,ARIA 規範)。

**禁止**:❌ 分頁 + 期待虛擬滾動同時生效;❌ 繞過 prop 在表格下方自行手排 standalone `<Pagination>`(間距/對齊/互斥全部走本段 canonical)。

---

## Overlay + cell error SSOT(Phase 9)

**Overlay**:viewport `position:fixed inset:0` layer。`getCellRect()` 從 `getBoundingClientRect()` 取 float coords no rounding。Paint:hover ring 1px `--border-hover` `outline outline-offset:-1px` in-place;selected ring(格游標)= DS 焦點框 `focus-ring-inset`(2px `--ring` 往內,只掛 class 不寫值,2026-09-26 起;見「試算表模式」段)(range outer ring 已 2026-05-10 retire — range 視覺只剩 cell-bg `--primary-subtle` `[data-range-cell]`,bg 已足以標示範圍、外框冗餘);active editor host portal opaque `<div>` z 3(cell 保持 view 態)。**Viewport clip**(Issue 6):body panel 加 `data-datatable-panel="left|center|right"`;`getCellGeometry()` return cell+panel rect;`<ClipMask>` panel rect `overflow:hidden`,內部 `toRelRect()` 轉 mask-relative(hover/selected ring 按 panel clip,不畫出 pin boundary)。Active editor host **不 clip**，因為 editor 必能越過 cell paint layer 接收互動。

**Cell errors**(Issue 9):`cellErrors?: Record<string, string|string[]>` prop key `${rowId}:${colId}`。Cell view 態渲 error 14px `text-error` 下方 gap-1;array→`<ul><li>`;single→`<span>`。`aria-describedby` + `aria-invalid` + `<span role="alert">`。`overflow:visible` 當有 error(搭 `rowHeight="hug"`)。**Per-row state SSOT** cell-render wrapper(`items-X` 等)必 consume `effectiveAutoRowForCell`,禁整張表的 `autoRowHeight`(`data-table.tsx` 內部布林 = `rowHeight === 'hug'`;audit `audit-data-table-row-mode-ssot.mjs` 強制)。**Edit-clears-own-cell** 自動清視覺,consumer onCellCommit validate 後回填。**a11y caveat**:≥ 5 同時 `role="alert"` 第一次 paint AT 噪音 → consumer 可考 `role="status"` fallback，避免初次 paint 同時打斷多次。

---

## 禁止事項

- ❌ 不使用斑馬紋——hover 已足夠區分行，斑馬紋增加狀態組合的視覺複雜度
- ❌ 無隱藏內容、無 frozen column、非 inline edit 的表格不加外框
- ❌ 非 inlineEdit table 的 body cell 之間不加垂直分隔線——靠 header 建立的欄位邊界引導即可。inlineEdit table 的 body cells **4 邊均有 1px divider**，因為每個 cell 都是可進入的獨立 editing surface
- ❌ Toolbar 不內建在 DataTable 裡——toolbar 是外部組合，職責分離
- ❌ 截斷文字不無條件顯示 tooltip——只有實際被截斷時才顯示
- ❌ Tag 不可被外層 overflow-hidden 裁掉邊框——Tag 自身 shrink + 內部文字 truncate
- ❌ 數字欄位不靠左對齊——靠右才能縱向比較
- ❌ 不在 column 層級混用對齊策略——行高模式是 table 層級切換
- ❌ 無高度約束時不要期待 header 固定或虛擬捲動——這是模式的取捨

---

## Anatomy 結構例外

DataTable 是 composite multi-section 元件,**不套 SizeMatrix / StateBehavior**(由 `RowHeightMatrix` / `ColorMatrix` 對應)而採「按區塊 + 按 feature」拆:`Overview` / `Inspector`(props 即時檢閱)/ `ColumnTypes` / `RowHeightMatrix`(對應 row-height tier 而非 component size)/ `AlignmentRule` / `Features` / `ColorMatrix`(row 多 state 集中)/ `EmptyState`(消費 Empty primitive)/ `BorderedProp` / `Accessibility`。理由:單一 Inspector 無法呈現「資料 schema → column type 對應」這類跨 prop 決策,Inspector 之外仍按 feature 拆。

---

## 相關

- `../../patterns/action-bar/action-bar.spec.md` — toolbar 的排列、variant、溢出規則
- `../Button/button.spec.md` — row actions 按鈕規則
- `../DescriptionList/description-list.spec.md` — 唯讀屬性列表（非多 row 場景）
- `../TreeView/tree-view.spec.md` — 階層結構的對應元件
- `../../tokens/uiSize/uiSize.spec.md` — `--field-height-*` token(列高 `--table-row-*` 是本元件的值,見「一、Table Size」)
- `../../tokens/color/color.spec.md` — 語義色彩
- `../../tokens/elevation/elevation.spec.md` — drag ghost 陰影(`--elevation-200`;固定欄分界為 1px divider,無陰影)
- `../Field/field-controls.spec.md` — cell editable 時的 Field Control 共用規則

## A11y 預設

**ARIA / Pattern**:DataTable 是 composite tabular widget,**對齊 W3C ARIA Authoring Practices Guide `grid` pattern**(https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L23)(非 `radio-group`——之前 boilerplate 從 RadioGroup spec 誤抄;DataTable 是 multi-row / multi-column composite,not single-choice selection group,a11y semantics 完全不同(grid vs radio-group)<!-- @benchmark-verified: 2026-05-18 D1 rewrite -->):

- Root 套 `role="table"`(currently)或 `role="grid"`(future tier,when cell editing 普及)— 詳 [WAI-ARIA APG: grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) + [MDN grid role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/grid_role)
- Center body 捲動層套 `role="rowgroup"`:唯讀模式該層帶 `tabIndex=0` + `aria-label`(scrollable-region-focusable),**focusable 的無 role 中間層會被 axe aria-required-children 判為 table 的不合法 owned child**(2026-07-29 WM beta.95 錨例;與 Tabs 2026-07-18 決策1 同型)。rowgroup = 合法 table 子代 + 可具名([WAI-ARIA 1.2 §5.2.8.4 Name from author](https://www.w3.org/TR/wai-aria-1.2/#namecalculation))。空表:Empty 塊包成跨全欄的一列一格(`role="row"` > `role="cell"`,grid 時 `gridcell`;`aria-colspan` = 可見欄數)放在同一個 rowgroup 裡 —— Empty 的 Action 槽放按鈕(`../Empty/empty.spec.md`「Action」)時按鈕才在合法的格裡,否則一樣被判 aria-required-children(2026-10-28 錨例)。**跨全欄是畫面上也跨**(2026-11-26 修正,產品 canary 回報 C2;修前只在中間區畫這一格):有釘選欄時,空表的表身**不畫**左右釘選面板,凍結線只在表頭那一段、不從空狀態列畫到底;中間捲動區撐成「左釘選 + 中間 + 右釘選」欄寬總和,捲動範圍與表頭中間區相同;Empty 對**可見寬**置中(內層 sticky 貼左、寬 = 捲動區可見寬),左右釘選寬不同、欄寬總和比容器寬、橫向捲到任何位置都在畫面中央。空表只有欄寬總和比可見寬寬時會橫向捲動(捲它才看得到右邊的表頭)→ 那時照唯讀模式帶 `tabIndex=0` + 名稱,捲不動才省(修前寫「空表無 overflow 故省」,欄寬總和大時不成立)。機械閘 `scripts/data-table-invariants.mjs` I41(量 Empty 中心與可見寬中心差、表身凍結線與釘選面板個數、捲到最右仍置中、可捲時有 tab stop)。**表頭中間區不是捲動區**(2026-11-30,BL-102;workspace 0.1.0-beta.155 回報):`overflow:hidden`(axe 只把 overflow auto / scroll 當捲動區),全欄不排序、`enableColumnMenu={false}`、沒開欄寬拖拉時表頭裡沒有可聚焦內容,也不再被判 scrollable-region-focusable;水平位置照舊由 center body 同步,指標停在表頭上的橫向滾輪 / Shift+滾輪 / 觸控橫滑由 `data-table.tsx` `makeBindWheelForward(…, 'x')` 轉給 center body,垂直滾輪照舊冒泡給頁面,畫面不變(修前 2026-09-03 起是橫向 auto + 隱藏捲軸)。對照:AG Grid v33 表頭 viewport 是 overflow-x auto + 隱藏捲軸(https://unpkg.com/ag-grid-community@33.3.2/styles/ag-grid.css 第 1447–1456 行),同一個盒子 `role="presentation"` + `tabindex="-1"`(https://unpkg.com/ag-grid-community@33.3.2/dist/package/main.esm.mjs `headerRowContainerComp.ts` CenterElement);MUI X v8 沒有表頭自己的捲動盒,表頭在唯一捲動容器裡黏頂(https://unpkg.com/@mui/x-data-grid@8.5.0/esm/components/virtualization/GridVirtualScroller.js `TopContainer`)。我們表頭與表身分開捲(第 102 行 Q2b 註記),取「不是捲動區 + 轉發」【AI 推導,行為不變的修正】。閘 `scripts/data-table-header-scroll-sync.mjs` A1–A3(test-only「表頭沒有可聚焦內容:量測頁」;`--selftest` 改回 auto / 攔下轉發必紅)
- Column headers:以 `<div role="columnheader">` 顯式標記(本元件用 div + ARIA role,非語義 `<table>` — 見定位段;不渲染 `<th>` / `scope`)
- Row headers:目前無對應(平面 row,無 row header 語意;未渲染 `role="rowheader"`)
- **欄的名字(2026-12-01,BL-150;下游 workspace 回報)**:表頭 ⌄ 欄位選單(「{欄名} 欄位選單」)、欄寬把手(「調整 {欄名} 欄寬」)、排序播報、格內控件沒給 `meta.ariaLabel` 時的名字,以及篩選 / 排序面板列出的欄名,念的都是同一個欄名 = `meta.headerName` → 字串的 `header` → 欄 id(`lib/column-meta.ts` `resolveColumnName`;`data-table.tsx` `columnAccessibleName` 與面板的 `getColumnLabel` 都只呼叫它)。欄標題是函式 / 元素(圖示、徽章、自訂排版)時 DS 拿不到字,修前直接念欄 id(例「role-rl-admin 欄位選單」),對讀屏使用者沒有意義;給 `headerName` 就念它,沒給才退回欄 id。`header` 管表頭格畫什麼、`headerName` 管這一欄叫什麼 —— 世界級同樣分開:MUI X `headerName`「The title displayed in the column header cell.」(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/models/colDef/gridColDef.ts#L88-L91 )、`renderHeader`「Override the component rendered in the column header cell.」(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/models/colDef/gridColDef.ts#L238-L244 ),自訂表頭時 ⌄ 的讀屏名仍取 `colDef.headerName ?? colDef.field`(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/components/columnHeaders/ColumnHeaderMenuIcon.tsx#L49-L62 );AG Grid `headerName`「The name to render in the column header.」(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/entities/colDef.ts#L33-L34 ),自訂表頭元件收到的 `displayName`「The name to display for the column.」(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/interfaces/iHeader.ts#L10-L14 )由 `colDef.headerName` 算出(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/columns/columnNameService.ts#L88-L89 )。兩個都給時念 `headerName`【AI 推導:給了就是產品明確要的名字;MUI X 的欄名 = `headerName ?? field`(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/components/columnHeaders/ColumnHeaderMenuIcon.tsx#L49 ),AG Grid 的欄名 = `headerValueGetter` → `headerName` → field(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/columns/columnNameService.ts#L70-L91 )】。拖曳播報也念這個欄名,但沒有名字時不退回欄 id、只念位置(2026-12-01,BL-085;見下方「拖曳播報」)。閘:`scripts/i18n-labels-override-invariant.mjs` HN 組(⌄ / 欄寬把手 / 格內控件念 `headerName`、沒給退回欄 id、`columnResizeHandle` 經 I18nProvider 換字、排序播報的欄名取自 `columnAccessibleName`(播報要互動後才發,靜態比對);突變各剛好紅自己的格)
- **格內控件的名字(2026-11-29,工作區 H9)**:格裡的勾選框 / 開關與各型編輯器以 `meta.ariaLabel` 為名 —— 字串 = 整欄同一個、`(row) => string` = 每一列各自的名字、沒給 = 欄名(上一條;修前唯一的來源;`data-table.tsx` `cellAccessibleName`,兩條畫格子的路同一支)。工作區原文:「select / boolean 格只念欄名(例:12 個勾選框都叫「Visible on create page」)」。**選「欄定義依列給名字」、不選「用列標題自動組名」**【AI 推導】:(1) 一般模式 Tab 直接走到格裡的控件,讀屏念的是控件自己的名字,表頭與列不會被念出來,所以名字本身要能分辨是哪一列;(2) 自動組名要先指定哪一欄是列標題、再決定「列標題 + 欄名」的語序與標點,這是各語言的句型,DS 沒有一句通用的;產品手上有這一列的識別(標題、編號),由它組最準;(3) 寫法同本元件既有的「值或列 → 值的函式」(`editable`、`getRowAriaLabel`)。`ariaLabel` 是 DOM 自己的屬性名(`Element.ariaLabel`,https://developer.mozilla.org/en-US/docs/Web/API/Element/ariaLabel )。**唯讀布林格**(✓ / ✗)不用它:那是值、不是控件,讀屏念值的字 —— 預設「是 / 否」,換語言經 I18nProvider `boolean-value.true` / `.false`(`../SelectionControl/boolean-value.tsx` `useBooleanValueLabel`,Checkbox / Switch 檢視態共用;修前兩個元件各寫死中文)。範例:DataTable 展示「布林欄:開關與勾選」(兩欄都依客戶命名)。閘:`scripts/i18n-labels-override-invariant.mjs` DR / BV 兩組(依列、整欄字串、沒給 = 欄標題、唯讀布林走 I18nProvider;突變對照組各剛好紅自己的格)
- Sortable column:`aria-sort="none" | "ascending" | "descending"` on 該 column header `<div role="columnheader">`。多重排序時**每個**被排序的欄都帶自己的方向(WAI-ARIA 1.2 [aria-sort](https://www.w3.org/TR/wai-aria-1.2/#aria-sort) 寫「SHOULD apply aria-sort to only one header at a time」,但 ARIA 工作小組 2025-05-29 深入討論的廣泛共識(與會的 Adrian Roselli 2025-05-30 整理在 [w3c/aria#283](https://github.com/w3c/aria/issues/283#issuecomment-2922899029) 的「Broad agreement」,不是正式決議)是「ARIA does not forbid sorting on multiple columns」;AG Grid v33 [`headerCellCtrl.ts#L550-L560`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L550-L560) 同樣每欄都設),ARIA 沒有表達順位的屬性 → 順位走排序區的 `aria-describedby`(「排序順位 N」)+ 從表頭改排序後的 polite 播報(做法近似 [Adrian Roselli 的多欄排序實驗](https://adrianroselli.com/2021/06/multi-column-sortable-table-experiment.html):順位寫在描述、畫面上的數字 aria-hidden、改排序時用 live region 唸出其他已排序的欄;不同處是他把 `aria-describedby` 掛在 `<th>` 上、本 DS 掛在排序按鈕上。他同文也記下限制:NVDA 看得到動態描述但不唸、VoiceOver iOS 忽略描述 —— 所以順位不只靠描述,改排序時另有播報);規則與句型住「Multi-sort header」列
- 欄寬把手(`enableColumnResize`):`role="separator"`(`../../patterns/resize-handle/resize-handle.spec.md`),名稱「調整 {欄名} 欄寬」(欄名見上方「欄的名字」,同「{欄名} 欄位選單」那一支 `columnAccessibleName`;字經 `labels.columnResizeHandle` / I18nProvider `data-table.columnResizeHandle` 可換,2026-12-01 前寫死),`aria-controls` 指向自己那一欄的 columnheader(欄頭帶 `id`,前綴是表格自己的 `useId()`)—— 一排把手讀得出各自調哪一欄(WCAG 2.4.6;[APG Window Splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/) 以 `aria-controls` 指向被調整的窗格)。2026-10-20 前每顆都叫「調整欄寬」、沒有 `aria-controls`(r1b 複核 D2)。閘:`scripts/data-table-pinned-resize-invariant.mjs` R5
- Selection state(若啟用 selection mode):視覺**僅由 `__select__` 欄的 selection control(`multi`→Checkbox / `single`→Radio)呈現,不套 selected-row 底色**;control 自帶 `aria-checked` 傳達狀態(row 本身目前**未**套 `aria-selected`,`grid` root 亦未套 `aria-multiselectable` — 留待 `role="grid"` future tier)
- 字 cell hover overlay action:overlay 為 absolute/fixed paint layer(`DataTableInteractionLayer`),trigger 目前**未**套 `aria-haspopup` / `aria-controls`(留待 future tier)

**列重排的鍵盤與單指標路徑(2026-09-06 登記缺口)**:
- **列**的鍵盤拖曳已於 2026-09-06 拆除 —— 實測 Space 會啟動、按方向鍵後落點線消失、放下順序不變,
  屬「看似支援實則不能完成」。根因:`DndContext` 單一 sensors 由欄／列共用,而 dnd-kit 鍵盤座標
  自 activator 矩形起算;列的 activator 是貼表格左緣的 fixed 把手,不在任何列矩形內,
  `pointerWithin + rectIntersection` 因此永遠解不出 `over`。把手不再 spread `onKeyDown` 且 `tabIndex=-1`。
- **欄位**的鍵盤重排**可用且保留**(同手法實測:Category 由第 3 欄移至第 5 欄);
  其 activator 是 header cell,落在其他 header 矩形內,故 `over` 解得出。**`KeyboardSensor` 不得移除。**
- **待補(backlog)**:(a) [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
  要求拖曳功能須有「單指標、不需拖曳」的替代路徑,規範自身舉的例子即清單重排的「上移／下移」控制項;
  DataTable 與 TreeView 目前皆無此路徑。落地形式已定(該列 `rowActions` overflow 選單多兩個項目,
  樣式沿用既有 menu,無新 token),僅 API 歸屬(DS 於 `enableRowDrag` 時自動注入 vs consumer 自加)待定(BL-029)。
  (b) 是否採用 TreeView 的 `Cmd/Ctrl+Shift+方向鍵`(`tree-view.spec.md:453-456`)作為加速器,研究中。
- **拖曳播報(已有,不是待補)**:列與欄位拖曳的螢幕閱讀器播報走全 DS 共用的 `../../lib/drag-announcements.ts` `useDragAccessibility`
  (`role="status"` + `aria-live="polite"` 的 sr-only 區域;`data-table.tsx` 渲染 `drag.liveRegion`,TreeView 同一支,
  句型沿用 TreeView 的 `DEFAULT_REORDER_ANNOUNCEMENTS`),dnd-kit 自己那份英文 assertive 區域永遠是空字串。
  **念名稱 + 位置,永不念內部 id**(2026-12-01,BL-085;規則住 `../../../ds-canonical/references/drag-canonical.md` invariant 9):
  欄 = 欄名(上方「欄的名字」那一支,但**沒有** `headerName` 也不是字串標題時不退回欄 id,只念位置)、位置 = 看得見的資料欄裡第幾欄;
  列 = `type: 'title'` 欄這一列的值【AI 推導 2026-12-01:可開啟的文字欄就是這一列的名字,見命名表 `type: 'title'`】,表格沒有 title 欄就只念位置、
  位置 = 同一層第幾列。字經 I18nProvider `drag-announcements` 換(`kindRow` / `kindColumn`、`pickedUp` / `moved` … 句子是函式鍵)。
  2026-10-21 前這裡的待補清單還把「列拖曳的播報」列成缺口(c),說它用的是 dnd-kit 預設的英文 —— 表格接上共用播報之後就不成立(main 也已渲染這個區域),
  而且同一句引的 TreeView 行號早已指到別處(r1b DT-04)。

**Keyboard 行為**(目前實作 — `tableKeyboardHandler`):
- ↑↓←→:cell-to-cell navigation **僅 `spreadsheetMode` opt-in 時生效**;selection 尚未建立時按方向鍵自動選取第一個 visible cell(鍵盤可直接進入 spreadsheet 導覽,無需滑鼠 click —— 不然鍵盤使用者進了表格卻沒有任何一格可以出發,2026-07-05 D4 補);預設模式方向鍵無作用
- Shift+↑↓←→(2026-09-29,待辦總帳 N46;WCAG 2.1.1「Shift+點擊做得到的,鍵盤也要做得到」):從格游標(起點)往那個方向**擴大 / 縮小區間**——起點與藍框不動(同 Shift+點擊:起點永遠是 `selectedCellId`),動的是終點;第二下起從上一次的終點繼續;放開 Shift 再按方向鍵 = 一般移動、區間重設為單格。一手:AG Grid "Focusing a cell and then holding down ⇧ Shift and using the arrow keys will create a range starting from the focused cell."(<https://www.ag-grid.com/javascript-data-grid/cell-selection/>);MUI X "Use the arrow keys to focus on a cell, then hold Shift and navigate to another cell—if Shift is released and pressed again then the selection will restart from the last focused cell."(<https://mui.com/x/react-data-grid/cell-selection/>;本 DS 重設回**起點**而非「上一次的終點」,對齊本檔既有 Shift+點擊 canonical)。2026-09-29 前方向鍵一律重設起點、Shift 被忽略
- Enter / F2:spreadsheet 模式下進 cell editing(cell 可編輯、且不是連結格 / 開關格時);**連結格與開關格 = 焦點進到格裡的控件**(2026-10-13,待辦總帳 Q3c;owner `ds-canonical/references/keyboard-model-canonical.md`「進格用什麼鍵 › 規則」那一段(F2 恆為進到格裡的控件,再按一次回到格導覽)與 W3C APG 原文 Enter / F2「If the cell contains one or more widgets, places focus on the first widget.」,[grid pattern「Editing and Navigating Inside a Cell」](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)):連結格落在連結(Enter 開連結)、Tab 到 Pencil(Enter 進編輯);開關格落在勾選框(Space 切換是勾選框自己的行為 —— 焦點在**格**上時 Space 沒有規定,不加);再按 F2 或 Esc 回到格導覽、格游標停在那一格(Esc 在 Dialog / Sheet 裡先回格導覽,不關浮層 —— 格內模式是焦點所在控件自己的一層,登記在 `ds-canonical/references/keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」表;閘 `scripts/escape-and-focus-contract-invariant.mjs` E-datatable-cell-widget:第一下回格導覽、第二下清格游標、第三下才關浮層)。修前本句寫「非 boolean/url 時」,與下一條「F2 恆為進格」矛盾,按了沒反應;**Enter 確認後維持原格不下移**(2026-07-05 user 拍板;10 家實查:試算表系 7 家下移、AG Grid 預設維持原格 — 採 AG Grid 派,數據 → `.claude/logs/deep-audit-2026-07-03/enter-commit-navigation-benchmark.json`;未來連續輸入需求可重議 opt-in);**edit 退出(commit / Esc)後 selection 還原至該 cell、焦點還給 table root**(editor unmount 後焦點掉到 body 才收回,不搶 user 點擊的新焦點 — 對齊 spreadsheet RFC Contract 11 + AG Grid,2026-07-05 D4 補);**一般模式(非 spreadsheet)編輯結束後焦點回到打開編輯的那個東西**(2026-10-13,待辦總帳 Q3d I):連結格回 Pencil(同 `../LinkInput/link-input.spec.md`「驗證」3、4 焦點給鉛筆)、其他格回那一格(可編輯格本來就是 Tab 停靠點);只在結算當下焦點還在編輯器裡(鍵盤 Enter / Esc / F2、在浮層清單裡選值)才接手,失焦結算(點了別處、Tab 走了)不搶 —— 修前焦點掉到 `<body>`(`ds-canonical/references/keyboard-model-canonical.md`「焦點不可因 DOM unmount 掉到 body」)。**兩種模式的「焦點掉了」都含浮層外框接住的那種**(2026-11-27,workspace H 組 H16):表格放在 DS Dialog / Sheet 裡時,編輯器卸載後 Radix 會先把焦點搬到對話框外框(不是 body),修前只認 body → 在浮層裡永遠不接手、焦點停在外框;判準一律 `../../lib/overlay-focus-return.ts` `isFocusLost`(null、body、已卸載、或落在包著表格的外殼上),閘 `scripts/escape-and-focus-contract-invariant.mjs` F-datatable-edit-in-dialog;**格內編輯器的 accessible name = 欄標題**(2026-10-13,待辦總帳 Q3d J;10 個型別全部、兩條畫格子的路都接上,`cell-registry.tsx` `CellComponentProps.ariaLabel`;2026-11-29 起欄定義給了 `meta.ariaLabel` 就用它,可依列 —— 見「A11y 預設」格內控件的名字);**編輯中再按 `F2` = 結算、回到格導覽**(2026-09-29,待辦總帳 N46;跨元件規則 `ds-canonical/references/keyboard-model-canonical.md`「進格用什麼鍵 › 規則」那一段(F2 恆為進到格裡的控件,再按一次回到格導覽),APG Grid 逐字 "A subsequent press of F2 restores grid navigation functions.";值留著 = commit,因為 APG 只把「還原」寫在 Escape 那一條,本元件的 Esc 已是取消編輯;只有文字型編輯器(string / number / url)吃這個鍵,浮層型(date / select / person)的出口仍是選值或點外面;實作 = `../Field/field-edit-keys.ts` `commitOnF2`,`cell-registry.tsx` makeKeyHandler 傳 true)
  - **兩個鍵都給的理由是跨元件規則**(owner → `ds-canonical/references/keyboard-model-canonical.md`「進格用什麼鍵」):**`F2` 恆為進格;`Enter` 在該格的主要動作沒有佔走它時,也是進格**。本元件的檢視態儲存格沒有主要動作,所以兩個都給;`Calendar` 日期鈕的 `Enter` 被「在這一天新增」(`onDateClick`)佔走,所以只給 `F2`。新元件照這條判,不要再逐案挑鍵。
- Enter / F2(一般模式,`inlineEdit` 的可編輯格):**格本身是 Tab 停靠點**(`data-table.tsx` 的 `cellIsTabStop`;連結格與開關格除外 —— 連結格的鍵盤入口是格裡的連結與鉛筆,見上方「Navigate-valued cell 通用類別」第 2 條;開關格是格裡的勾選框自己停靠),焦點在格上按 Enter / F2 進編輯;Enter 存檔、Esc 取消後焦點回到那一格(上一條「一般模式(非 spreadsheet)編輯結束後焦點回到打開編輯的那個東西」)。行為 2026-07-14 起就有(dim-10 修;WCAG 2.1.1 鍵盤可操作),2026-10-21 前本段沒寫成一條,只散在上一條與第 2 條的括號裡,DataTable 設計規格「無障礙與鍵盤」寫了這條規則、指回本段卻找不到(r1b NEW-2 複驗)。閘 `scripts/data-table-link-cell-invariant.mjs` L4(Tab 停靠、Enter / F2 進編輯、Esc 後焦點回格;唯讀格不停靠為對照列)
- Cmd/Ctrl+A:`mode="multi"` selection 時選全可見列(扣 disabled)
- Esc:取消 editing(spreadsheet)/ 未在編輯時清格游標與區間(spreadsheet;焦點框改由表格根節點畫)/ 清 selection(selection mode);**IME 組字中的 Enter / Esc 不觸發 commit / cancel**(cell editor 帶組字 guard,2026-07-05 D4 補 — 中文選字 Enter 不誤提交半截組字;判準全 DS 一支 `../../lib/ime-composition.ts` `isImeComposing`,2026-09-30 收成一支)
- Tab:進入表格後操作排序與勾選(表頭排序區 Enter / Space = 點擊、**Shift+Enter / Shift+Space = Shift+點擊**,WCAG 2.1.1「Shift+點擊做得到的,鍵盤也要做得到」同上方 Shift+方向鍵那一條;AG Grid v33 表頭 [`headerCellCtrl.ts#L256-L262`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L256-L262) Enter 依 `e.shiftKey` 決定是否多重排序);排序區的下一站是同一欄的 ⌄ 欄位選單(這一欄有選單時;沒有項目的欄與 `enableColumnMenu={false}` 的表沒有這一站,見「九之二」表頭選單那一列;收起時寬 0 但仍在 Tab 順序裡、聚焦時展開;排序兩態之後「取消排序」只在這裡與排序面板,見「Multi-sort header」列);一般模式下可編輯的格也是停靠點(連結格、開關格除外,見上方 Enter / F2 一般模式那一條);試算表模式在格裡的控件上按 Tab = 走到下一個控件(可能在下一格、下一列),格游標跟著移過去(見「試算表模式」段);portal edit(`experimentalActiveEditorController`)中 Tab / Shift+Tab = commit 當前 draft + 移至下一個 editable cell 進 edit(2026-07-05 D4 補 commit — 原本換格丟 draft)

> APG grid full keyboard model(Home/End、Ctrl+Home/End、PageUp/PageDown、roving cell action;https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L104-L113)為 `role="grid"` future tier 目標,**尚未實作**。**已實作的一段(2026-10-13)**:格裡裝控件的格(連結格、開關格)Enter / F2 進到格裡的控件、F2 / Esc 回格導覽(APG "Editing and Navigating Inside a Cell",https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L312-L342)—— 閘 `scripts/data-table-link-cell-invariant.mjs`。

**Focus**:table root `tabIndex=0` **僅在 selection enabled 或 `spreadsheetMode` 時**(否則 `undefined` = 不可 focus);cell 目前無 roving `tabindex=-1` 機制。**根節點與格游標框不同時出現**(2026-09-26):`spreadsheetMode` 有格游標時畫在那一格(`focus-ring-inset`,只在焦點在格線區裡時畫;Tab 到表頭控件時收起、位置保留),根節點不畫;沒有格游標(Esc 之後)與勾選列模式由根節點畫 `focus-visible:focus-ring-inset`(規則與依據見「試算表模式」段)。互動元素(勾選框 / 排序 header / 展開鈕 / row action / 連結格的連結與鉛筆)各自 focusable + focus-visible ring(`outline: 2px solid var(--ring)`),**四邊都要畫得出來**(2026-10-21,r1b DT-01 / DT-02〔UD-U1021-28〕;`../../../ds-canonical/references/focus-canonical.md`「問題二」):連結往外 —— 包著它的截斷 wrapper 不是正當障礙,修 wrapper 不改內描邊(`../LinkInput/link-input.tsx` `LINK_HOST_CLASS`,修前只剩右邊一條 2px);**可拖的欄頭**(`enableColumnReorder`,欄頭本身是 Tab 停靠點、Space 提起重排)撐滿表頭列、左右貼鄰欄,四周淨空 0 → 往內 `focus-visible:focus-ring-inset`(修前上下被表頭面板裁掉、最後一欄連右邊也沒有);排序區(欄頭裡的 role=button)四周 7–12px,往外。**Shift+點擊之後不畫框**(2026-11-05,待辦 3f G-16):排序區、列勾選框、表格根節點(點選取格空白處焦點落在這裡)是 DS 裡僅有的「修飾鍵+點擊」控件,按著 Shift 點也是滑鼠點,掛 `../../lib/pointer-focus-guard.ts`,畫框條件寫 `:focus-visible:not([data-pointer-focus])`(規則與一手來源(瀏覽器實作與無障礙函式庫原始碼)見 `focus-canonical.md`「什麼時候畫(真焦點)」);2026-05-12 user 抓到的「按 shift 那麼容易會在 table 外圈出現一層藍色邊框」(轉述,`data-table.tsx` 根節點 className 註解)是同一件事。閘 `scripts/modifier-click-focus-invariant.mjs`。APG grid roving-tabindex focus model 為 future tier 目標,尚未實作 → 見 [WAI APG keyboard model](https://www.w3.org/WAI/ARIA/apg/patterns/grid/#keyboardinteraction)。

**程式指定焦點格:`apiRef.current.focusCell(rowId, columnId)`**(2026-11-29,工作區 H12;工作區原文:「DataTable 沒有公開的「聚焦某一格」API,產品只能靠 data-cell-id 查 DOM。」)。用途:搜尋後跳到那一格、存檔失敗後跳到第一個錯的格、新增一列後把焦點放到它的標題格。**跟上面的焦點規則同一套,不另存一份狀態**:試算表模式 = 格游標移到那一格(同點一下那一格,區間重設成單格;焦點在表格根節點、格游標框畫在那一格,之後方向鍵從那一格走);一般模式 = 焦點放到那一格的 Tab 停靠點(可編輯、點格即編輯的格),沒有就放到格裡第一個控件(連結、鉛筆、勾選框、開詳情按鈕,同試算表 Enter / F2 的那一份 `CELL_WIDGET_SELECTOR`)。**限制**:(1) 看不到的那一格先捲進畫面 —— 虛擬捲動時先請虛擬化器捲到那一列、等它掛上再放焦點(逐幀等,上限 30 幀;捲動只動中間捲動區,同「游標格捲進可視範圍」那一支 `scrollCellIntoView`);(2) 列被篩掉、在別頁、欄被隱藏或是系統欄(選取 / 拖曳 / 列操作)→ 回 `false`、什麼都不做,要先換頁或清篩選;(3) 一般模式下唯讀的一般值格沒有焦點停靠點,只會捲到那一格、焦點不動(要能聚焦任何一格用 `spreadsheetMode`);(4) 不進編輯(要編輯再按 Enter / F2,同鍵盤)。`ref` 照舊是根節點 DOM;命令式方法另走 `apiRef`(名字照 MUI X DataGrid `apiRef`,https://mui.com/x/react-data-grid/api-object/ )。範例:DataTable 展示「程式指定焦點格」(500 列盤點表、試算表模式,輸入 SKU 跳到價格格)。閘:`scripts/data-table-invariants.mjs` I45(呼叫前那一列沒掛上、呼叫後捲進畫面 + 格游標 / 焦點 + ↓ 從那一格走、找不到回 false;一般模式焦點落在格上、不進編輯)。

**H7 / H9 / H12 / BL-150 新公開名的命名三重 test(0.1.0-beta.155 規格核對後補,BL-150 兩列 2026-12-01;AGENTS.md「命名與語言一致性」;取捨【AI 推導】)**:(1) 對齊 DS 既有詞彙 (2) ≥ 2 家世界級用同一個詞(一手出處)(3) 同字串在 DS 別處沒有別的意思。

| 名字 | (1) DS 既有詞彙 | (2) 世界級 | (3) DS 別處 | 結論 |
|---|---|---|---|---|
| `type: 'title'` | 欄型名說這一欄的值是什麼;DS 的 title 一律指「標題字」(DialogTitle、Alert title) | Notion 屬性型別 `title`:「It names each page in the data source.」(https://developers.notion.com/reference/property-object );SharePoint 清單 Title 欄:「the Title column is a main column that is used to open, edit and work with the items」(Microsoft Q&A 回答,不是產品文件,證據較弱:https://learn.microsoft.com/en-us/answers/questions/5155832/colum-title-in-sharepoint-lists-what-is-the-purpos );Airtable 叫 primary field(https://support.airtable.com/articles/3542748232-using-formulas-in-airtable-s-primary-field )、monday.com 叫 name column(https://developer.monday.com/api-reference/docs/item-name ) | ColumnType 裡沒有別的 title(HTML `title` 屬性不在這個命名空間) | 保留;欄型名列入給 user 看的 AI 推導項 |
| `meta.onRowOpen`(原 `onOpen`) | DS 公開的 `onOpen…` 有兩種:浮層自己的開關(`onOpenChange`),與「開一個目的地」(AccountMenu `onOpenSettings`,`../AccountMenu/account-menu.tsx:67`);DataTable 事件一律寫 `on<對象><事件>`(`onRowReorder`、`onCellCommit`、`onColumnResize`) | MUI `onOpen` =「Callback fired when the component requests to be opened.」(Select,https://github.com/mui/material-ui/blob/595a6eb64f2c629d0bfaaad43aca86862e963d7c/docs/translations/api-docs/select/select.json#L65 ;Autocomplete、Tooltip 同義)—— 元件自己的彈層,同字不同義;開一列:React Aria `onRowAction`「Handler that is called when a user performs an action on the row.」(https://github.com/adobe/react-spectrum/blob/1abc52dd5ad238143f168912963ff3ad932547a4/packages/react-aria-components/src/Table.tsx#L611-L612 ,範例 `onAction={() => alert('Opening Games')}`)、MUI X `onRowClick`(https://github.com/mui/mui-x/blob/6c364aa6d282be7457016f77884a5c189f0e02f1/docs/translations/api-docs/data-grid/data-grid/data-grid.json#L519 ) | `onRowAction` 會撞本元件的 `rowActions`(列操作),所以不用;`onRowOpen` DS 別處沒有 | 改名 `onRowOpen`(M23 (c));LinkInput 內部 `viewOpenAction.onOpen` 同理改 `onClick`(同 `viewEditAction.onClick`) |
| `meta.getRowHref`(2026-11-29 深夜加) | 本元件欄定義「依列取值」已叫 `getRowOptions(row)`、表格參數 `getRowId` / `getRowAriaLabel`;DS 連結網址叫 `href`(Breadcrumb `href`,LinkInput 畫成 `<a href>`) | 列的連結:React Aria「Use the `href` prop on a `<Row>` to create a link.」(https://github.com/adobe/react-spectrum/blob/aadf9e27c03df966bc8caa4ae1d8f06d894b2aa2/packages/dev/s2-docs/pages/react-aria/Table.mdx#L399-L437 );依列取值:MUI X「return `"auto"` on the function passed to the `getRowHeight` prop」(https://mui.com/x/react-data-grid/row-height/ ) | DS 別處沒有 | 新增 |
| `meta.ariaLabel` | DS 已有 `ariaLabel` 參數(Select、Combobox、BulkActionBar)與本元件 `getRowAriaLabel` | Fluent UI Button `ariaLabel`:「The aria label of the button for the benefit of screen readers.」(https://github.com/microsoft/fluentui/blob/2040560d6b6805333e5d4d512e916ed49b208f72/packages/react/src/components/Button/Button.types.ts#L121-L124 );DOM `Element.ariaLabel`(上方「格內控件的名字」);Carbon `TableSelectRow` 的 `ariaLabel` 已標 deprecated、改收 `aria-label`(https://github.com/carbon-design-system/carbon/blob/4c2a5622e18ba209282ca0d70c23b1b34be8dc8e/packages/react/src/components/DataTable/TableSelectRow.tsx#L18-L29 ),那是 JSX 屬性;欄定義是 JS 物件,照 DOM 屬性名 | 都指讀屏名稱 | 保留 |
| I18nProvider `boolean-value` 的 `true` / `false` | componentKey = 元件 / 模組名 kebab-case(`app-shell`、`link-input`);`boolean-value` = Checkbox / Switch 共用的 `../SelectionControl/boolean-value.tsx` | AG Grid 語系鍵 `true: 'True',` `false: 'False',`(https://github.com/ag-grid/ag-grid/blob/0bfa458d832add005365c62732d613f6dd34b544/community-modules/locale/src/en-US.ts#L868-L869 );MUI X `booleanCellTrueLabel: 'yes',` `booleanCellFalseLabel: 'no',`(https://github.com/mui/mui-x/blob/6c364aa6d282be7457016f77884a5c189f0e02f1/packages/x-data-grid/src/constants/localeTextConstants.ts#L252-L254 ) | 沒有別的 componentKey 叫 boolean-value | 保留 |
| `apiRef` / `DataTableApi` | 命令式 ref 參數 DS 已有 FileUpload `openRef`(0.1.0-beta.154),`apiRef` 不是第一個;`ref` 照舊 = 根節點 DOM;型別名同 `DataTableLabels` | MUI X `apiRef`:「The ref object that allows Data Grid manipulation.」(https://github.com/mui/mui-x/blob/6c364aa6d282be7457016f77884a5c189f0e02f1/docs/translations/api-docs/data-grid/data-grid/data-grid.json#L4-L6 );AG Grid:「The api of the grid can be accessed via a ref passed to the `AgGridReact` component.」(https://github.com/ag-grid/ag-grid/blob/0bfa458d832add005365c62732d613f6dd34b544/documentation/ag-grid-docs/src/content/docs/grid-interface/_api-react.mdoc#L2-L22 );兩家型別都叫 `GridApi` | 沒有 | 保留 |
| `focusCell` | 動詞在前、做一件事(DOM `element.focus()`、`openRef.current()` = 開) | 兩家都是 focus + cell 兩個字、寫成「設定焦點」且不捲動:MUI X `setCellFocus`「Sets the focus to the cell at the given `id` and `field`.」(https://github.com/mui/mui-x/blob/6c364aa6d282be7457016f77884a5c189f0e02f1/packages/x-data-grid/src/models/api/gridFocusApi.ts#L6-L11 ,捲動另叫 `scrollToIndexes`);AG Grid `setFocusedCell`「Sets the focus to the specified cell.」(https://github.com/ag-grid/ag-grid/blob/0bfa458d832add005365c62732d613f6dd34b544/packages/ag-grid-community/src/api/gridApi.ts#L361-L366 ,文件範例先 `ensureIndexVisible`);字面 `focusCell` 只有 AG Grid 內部 `CellCtrl.focusCell` | 沒有 | 保留:本方法「捲過去 + 放焦點 + 搬格游標」是一個動作;借 `set…Focus` 反而讓熟那兩家的人以為要自己先捲 |
| `meta.headerName` | 消費端寫的欄標題本來就是 TanStack `header`(顯示用,可為函式 / 元素),`headerName` = 那個表頭的名字字串;欄位顯示面板的欄名叫 `label`(`DataTableColumnVisibilityPanel` `columns[].label`),但 ColumnMeta 裡 label 一族已各有所指(`linkLabel` = 連結顯示字、`ariaLabel` = 格內控件的名字、`options[].label` = 選項字),再加一個 `label` 會同字不同義 | MUI X `headerName`「The title displayed in the column header cell.」(https://github.com/mui/mui-x/blob/v9.18.1/packages/x-data-grid/src/models/colDef/gridColDef.ts#L88-L91 );AG Grid `headerName`「The name to render in the column header.」(https://github.com/ag-grid/ag-grid/blob/release-36.3.0/packages/ag-grid-community/src/entities/colDef.ts#L33-L34 );TanStack `meta` 由使用者自訂、沒有官方鍵名(「The meta data to be associated with the column.」https://tanstack.com/table/v8/docs/api/core/column-def ) | DS 別處沒有 `headerName` | 新增 |
| `labels.columnResizeHandle` | `DataTableLabels` 裡元素的名字用名詞(`columnMenu` = ⌄、`rowDragHandle` = 列拖曳把手),選單項用動詞(`hideColumn`、`filterByColumn`);把手元件本身叫 `ResizeHandle`(`../../patterns/resize-handle/`),Sidebar 同一顆把手的字叫 `sidebar.resizeHandle` | TanStack 欄寬範例的把手元件 `<ColumnResizeHandle`(https://tanstack.com/table/v8/docs/guide/column-sizing 「Column Resize APIs」);Fluent UI v9 `TableResizeHandle`(https://github.com/microsoft/fluentui/blob/8382188946052f341180ac87c0ad8884322b00c8/packages/react-components/react-table/library/src/components/TableResizeHandle/TableResizeHandle.tsx#L11-L14 )。不取 `resizeColumn`:React Spectrum 的 `resizeColumn` 是欄選單項「Resize column」(https://github.com/adobe/react-spectrum/blob/41437456ac83aa4ede752cc1496057da79a765c5/packages/@adobe/react-spectrum/src/table/TableViewBase.tsx#L1052 ),把手的讀屏名另叫 `columnResizer`(https://github.com/adobe/react-spectrum/blob/41437456ac83aa4ede752cc1496057da79a765c5/packages/@adobe/react-spectrum/src/table/Resizer.tsx#L68 ) | DataTable 別處沒有 | 新增 |

**驗證**:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `bulk-action-bar.spec.md`
- `calendar-views.spec.md`
- `calendar.spec.md`
- `carousel.spec.md`
- `checkbox.spec.md`
- `circular-progress.spec.md`
- `context-menu.spec.md`
- `data-table-known-defects.spec.md`
- `data-table-scroll-performance.spec.md`
- `description-list.spec.md`
- `field-controls.spec.md`
- `field.spec.md`
- `filter-operators.spec.md`
- `layoutSpace.spec.md`
- `link-input.spec.md`
- `opacity.spec.md`
- `pagination.spec.md`
- `scroll-area.spec.md`
- `tree-view.spec.md`
- `uiSize.spec.md`
