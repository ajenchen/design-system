# DataTable 標頭分組、標頭標題換行與欄位顯示面板照組列(獨立 SSOT)

> **本檔管三件事**:幾欄共用一個標題、欄名放不下時換行、表格有分組時「欄位顯示」面板怎麼列。其他標頭規則(排序、⌄ 選單、欄寬、短線)與面板的固定零件住 `./data-table.spec.md`。閘 `scripts/gates/browser/data-table-column-group.mjs`。
>
> **Layout Family**:同 `data-table.spec.md`(composite / multi-section);本檔不另立 family(sub-spec,Dim 16 豁免)。

### 標頭分組(`dataTableColumnGroup`,0.1.0-beta.170)

幾欄歸在同一個標題底下,欄名才不用每一欄都重複寫(本季的目標 / 實際 / 達成率、上季的目標 / 實際 / 達成率)。範例:DataTable 展示「標頭分組」。

**何時用**:同一組欄名出現兩次以上,或一群欄要靠上面那一句才看得懂。**何時不用**:只有一組、每個欄名自己就講得清楚 → 不分組;要把一格橫跨好幾欄或好幾列 → 不支援合併儲存格。**建議只分一層**【AI 推導】:可以巢狀,但每多一層,資料就往下推一列。

**寫法**:`columns={[customer, dataTableColumnGroup<Row>({ id: 'thisQuarter', header: '本季', columns: [target, actual, rate] })]}`。手寫的 `{ header, columns }` 不收(型別擋):分組要的程式掛在這支函式建出來的定義上,沒用到的產品不會打包進去,表格也走原本的路。

**長相**:
- 群組標題在上、欄名在下,一層一列、一列一行高【一層一列、一行高是 AI 推導】。**沒有分組的欄,欄名在最下面欄名那一列,上面留空** —— 上排全是群組名、下排全是能排序的欄名(user 2026-12-31 決策頁,逐字:「確認符合我們一致的設計語言且不違背世界級的設計就照你建議」)。
- **每一組的左右都是上、下各一段短線**,不連成一條;兩邊都是上面留空的欄,上排不畫。依據:user 2026-12-31 在成品頁看過三種畫法的圖,選建議的那一種(「每一組左右都有上下兩段」),逐字:「確保符合我們一致的設計語言且不違背世界級的設計就照你建議」。跟其他欄之間的短線同一種畫法;MUI 的表格也是每一組左右都有上下兩段(2026-12-31 用同一份資料跑 9.20.0;它的群組標題格與欄名格共用同一支分隔線:https://github.com/mui/mui-x/blob/v9.20.0/packages/x-data-grid/src/components/columnHeaders/GridGenericColumnHeaderItem.tsx#L130 )。最左、最右邊緣照欄名那一列:外框或釘選的整條線接著,不另外畫。
- 第一版不能把整組收起來(user 2026-12-31 決策頁,逐字:「照你建議」;問的是「第一版要不要能收合整組」,建議先不做)。
- 成品頁上畫出來、寫出來的長相與操作整頁定案(AI 先推導,他看過整頁後同意):user 2026-12-31 在成品頁答「照你建議」(問的是「這一頁照現在的樣子收,可以嗎?」,建議可以);排序下拉寫「本季 目標」另答「那照你建議」。頁上沒有的(組名眼睛先補齊、搜尋、鎖定欄、鍵盤、讀屏),除了各句標了來源的,都是【AI 推導】。
- 標題底下一條橫線標出它管到哪幾欄:`--divider`,左右各內縮一個格子內距,相鄰兩組的線不相連【AI 推導】。標題靠左、字級與字色同欄名【AI 推導】。

**操作**【AI 推導;除了另外標的,都照標竿】:

| 情況 | 結果 |
|---|---|
| 點群組標題 | 沒有反應:排序、篩選、⌄ 選單都在欄名那一列 |
| 拖欄名 | 只在自己那一組裡換位置;沒有分組的欄經過一組時,整組當一塊,落在它前面或後面(標竿預設可以拖出去把一組拆成兩段,這裡採它的 `marryChildren`:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/columnMove/columnMoveUtils.ts#L109 )。只看指標的左右位置,停在標題那一列或欄名那一列都一樣,所以沿著標題那一列拖,也落得到上面留空的欄旁邊(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/columnMove/columnDrag/moveColumnFeature.ts#L140 ) |
| 拖群組標題 | 整組一起搬,底下的欄名一起變淡;落點線從標題連到欄名。組裡有鎖定欄(`meta.locked`)時整組拖不動 |
| 拉群組右邊的線 | 底下的欄照按下那一刻的寬度比例一起變,碰到自己的 `minWidth` / `maxWidth` 就停在那裡、其餘的補(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/columnResize/groupResizeFeature.ts );鍵盤同欄寬把手,連按時比例從第一下算 |
| 拉上面留空那一格右邊的線 | 跟拉它下面那條一樣:只調那一欄的寬【AI 推導】。鍵盤與讀屏只有下面那一顆把手,不念兩次 |
| 橫捲 | 標題留在看得到的左緣,直到那一組捲完(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/cells/columnGroup/groupStickyLabelFeature.ts ) |
| 釘選把一組切開 | 每一段各寫一次標題(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/column-groups/index.mdoc#L68 ) |
| 藏掉一組裡的幾欄 | 標題跟著變窄;整組都藏就不見;一組都不剩,標頭回到一行高(標竿預設留著那一列空的,這裡採它的 `hidePaddedHeaderRows`:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/column-groups/index.mdoc#L197 ) |
| 標題太長 | 一行、「…」,滑過看全文(同本表其他欄名;跟標竿不同:它沒有另外設 `headerTooltip` 就不出提示,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/colDef.ts#L60 );要完整顯示給那一組 `meta.headerWrap` |

**欄的名字**:組裡的欄叫「群組名 欄名」(「本季 目標」),⌄ 選單、欄寬把手、排序與拖曳播報、排序 / 篩選面板、讀屏都用這個名字;畫面上的欄名不變。讀屏:群組標題是帶 `aria-colspan` 的 `columnheader`,自成一列;資料列的 `aria-rowindex` 從標頭列數之後開始數。

**欄順序**:`onColumnReorder` 的第 4 個參數 `order` 是換好之後的整份欄順序,直接寫回 `columnOrder`;釘選區裡的先後由 `pinnedLeftColumns` / `pinnedRightColumns` 決定,有釘選欄時那兩份也要跟著換;拖整組時 `sourceId` / `targetId` 是群組的 `id`;拖沒有分組的欄越過一組時,`targetId` 也是那一組的 `id`。欄順序由產品自己排時,同一組的欄要排在一起,排散了那一組會變成好幾段;「欄位顯示」面板拖不散(下一節)。

### 欄位顯示面板照組列

表格有標頭分組時,`DataTableColumnVisibilityPanel` 的 `columns` 照標頭那一份組起來:組那一筆給 `{ id, label, columns: [...] }`,欄名照標頭寫(「目標」),不自己加組名。沒有分組的面板照舊一欄一列,排法與拖法不變。

依據:user 2026-12-31 在成品頁對「其他情況」整張表(面板一欄一列是其中一列)的條件,逐字:「確認對標的ag grid 也這麼做就沒問題」;AG Grid 不是這樣做 —— 它的欄位面板照組列(「Lists every column available to the grid, grouped by column group」,https://github.com/ag-grid/ag-grid/blob/release-37.0.0/documentation/ag-grid-docs/src/content/docs/tool-panel-columns/index.mdoc#L20 ),所以照它改【這一步是 AI 推導】。

| 情況 | 結果 |
|---|---|
| 清單 | 組名一列,組裡的欄縮進去一層(24px,同 TreeView 的縮排:把手 16 + 間距 8),不能收合【AI 推導】 |
| 組名那一列的眼睛 | 組裡還有欄看得到 = 睜眼。整組都顯示時按下 = 整組隱藏;有欄隱藏時按下 = 先整組顯示(同 AG Grid 的欄位面板:半選時按一下補成全選,再按才全部取消,2026-12-31 實際操作;按下先補成全選 https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-enterprise/src/columnToolPanel/toolPanelColumnGroupComp.ts#L337-L340 ,並一次套到整組 https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-enterprise/src/columnToolPanel/toolPanelColumnGroupComp.ts#L373-L381 )。鎖定欄不動 |
| 拖組名那一列 | 整組一起搬,組裡調過的先後不變【AI 推導】。組裡有鎖定欄時整組不能拖(畫鎖頭),沒鎖的欄照樣在組裡換位(同 AG Grid:底下任一欄不能搬,整組就不能搬, https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/cells/columnGroup/headerGroupCellCtrl.ts#L616 );組名維持正文色(`../SortableList/sortable-list.spec.md`「結構」鎖定的列) |
| 拖組裡的欄 | 只在自己那一組裡換位置,拖不出去(同表頭) |
| 搜尋 | 比對「組名 欄名」:打「本季」列出整組,打「目標」列出兩組各自的「目標」,都帶著組名那一列 |
| 讀屏 | 組裡的欄念「本季 目標」與它在那一組第幾列(搜尋時 = 結果裡第幾列);那一組的清單是帶組名的 `group` |

「排序」「篩選」面板的欄位下拉一次只選一欄,維持一行「本季 目標」,不列成樹。

### 標頭標題換行(`meta.headerWrap`,0.1.0-beta.170)

欄名放不下時預設一行、「…」,滑過看全文。**少了後半句會被讀錯的欄名**(「達成率（含已簽約未入帳）」)才逐欄打開 `meta.headerWrap`:字完整顯示,標頭跟著最高的那一格長。能改短的先改短,不整張表都開。範例:DataTable 展示「標題換行」。

- 對齊照 `data-table.spec.md`「四、行高模式」的第一行規則:每個欄名、排序箭頭、⌄、全選框都在第一行,多出來的高往下長;短線跟著格子變長,上下照樣留內距。
- 標頭變高時,每一欄的排序區都跟著長到底,欄名下面那一截也按得到,沒換行的欄也一樣;滑過變色與鍵盤焦點框是同一塊(標竿的整個標題格都按得到:https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/headerRendering/cells/column/headerCellMouseListenerFeature.ts )【AI 推導】。
- 欄拉寬到放得下,標頭自己變矮;左右釘選區一起變。
- 滑過這一欄,⌄ 浮在字上、字不重新折行,標頭和整張表都不動(`../../patterns/element-anatomy/row-suffix.spec.md`「格內滑過才出現的鈕:浮在字上、被蓋住的字淡出」);已排序時替 ⌄ 留它自己那一格,箭頭才不會被蓋住【AI 推導】。點下去排序的那一次,欄名讓出箭頭與 ⌄ 的位置(md:箭頭 24 + ⌄ 32),欄太窄就多折幾行、整張表往下移一次。**欄寬要留到排序後行數不變**【AI 推導 2027-01-01】:標竿也會多折,同一個欄名 140 寬由 2 行變 4 行、170 寬都是 2 行(AG Grid 37.0.0 實測,跟這裡一樣;它的欄名與圖示同一列、欄名縮窄: https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/theming/core/css/_header.css#L167-L202 )。
- 逐欄打開,同標竿的 `wrapHeaderText`(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/colDef.ts#L134 );標竿要另外開 `autoHeaderHeight` 標頭才會長高,這裡開了就會長【AI 推導】。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table.spec.md`
