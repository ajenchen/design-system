# DataTable 捲動效能設計原則(虛擬捲動 / 預掛緩衝 / 列殼 / 捲動中的 hover;獨立 SSOT)
> **現行規則**:上下各預掛固定 10 列(「預掛緩衝」現況段;`overscan` 傳小於 10 沒有作用)、捲動零空白、同時只有一列有滑過底色(「指標底下那一列永遠有 hover 反應」)、快速捲動時新列先畫輕量版、捲動開始就收起人員名片。自適應緩衝與列殼已停用,下面標了停用的段落是紀錄。

> **本 spec 是 DataTable 捲動效能的獨立 SSOT**(2026-09-27 從 `data-table.spec.md` 抽出「預掛緩衝(overscan)— 隨機器能力自適應」與「六之三、Runtime perf budget canonical」兩段,避免單一 spec 超過 800 行硬上限(1016 行,待辦總帳 N19 / OE9);內容零改動,只加本檔頭與檔尾指標)。三區域架構 / 六之二 Column 寬度 API + 不變條件 / 捲軸 canonical 仍住 `./data-table.spec.md`,缺陷登記住 `./data-table-known-defects.spec.md`;程式碼對應 `data-table.tsx`(虛擬化、`decideShell`(列殼,2026-09-16 起停用,見「快速捲動的列殼」段首)、`syncHoverUnderPointer`、`setHoveredRow`、`rowDragScrollLatch`);機械閘 `scripts/gates/browser/data-table-fast-scroll.mjs` / `data-table-scroll-cost.mjs` / `data-table-scroll-perception.mjs` / `data-table-overscan-adaptive-invariant.mjs` / `data-table-row-cache-deps-invariant.mjs` / `data-table-hover-exclusivity-invariant.mjs` / `data-table-row-under-pointer-invariant.mjs` / `runtime-perf-datatable.mjs`。
>
> **Layout Family**:同 `data-table.spec.md`(composite / multi-section);本檔不另立 family(sub-spec,Dim 16 豁免)。

### 預掛緩衝(overscan)— 隨機器能力自適應(2026-09-12)

**現況(2026-12-14 起,BL-011;結構照 AG Grid 37.0.0,見 `data-table.spec.md`「三、三區域架構」)**:緩衝改成固定 AG `rowBuffer` 10(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/entities/gridOptions.ts#L1047-L1049),不低於 consumer 的 overscan;停住時上下對稱(同 AG);**捲動中,捲動方向那一側也是 10 列**(2026-12-20 起,BL-709 ③,與 AG 相同;2026-12-17 到 2026-12-20 這一側掛 20 列,改回的兩面量測見 `data-table.spec.md`「與標竿的差異」捲動機制 (3);兩次重畫之間視窗移動超過「可視高度 + 捲動方向緩衝的高度」時反向那一側不掛,見下方「捲得比重畫快時不多掛」;連反面一起縮成 4 列的版本沒有效果)。本段以下的自適應公式與「兩個被推翻的版本」是兩容器結構時代的紀錄。新結構上的兩面量測見 `data-table.spec.md`「與標竿的差異」捲動機制;4× 節流沒有在新結構上重量(固定 10 在兩容器結構 4× 下較差,見下方被推翻的版本 1),列為未驗。

**停住、還沒捲過的內容只掛 consumer 的 overscan(預設 5),開始捲的第一次重畫就把兩側補到 10**(2026-12-22):每側 10 列是給捲動用的,而首次渲染、排序、篩選換掉整批列時,多掛的每一列都要當場畫與排版。捲過之後停住也留著 10,掛著的列換掉一半以上(排序、篩選、換頁)才從預設重新算;送出一格編輯、刪一列不算。**黏頂表頭蓋住的那幾列算進下方的緩衝**:虛擬化器的可視高含表頭那一段,範圍裡最下面的「表頭高 ÷ 列高」列其實在可視窗下緣之外,本來就是緩衝。守法 = `scripts/gates/browser/data-table-scroll-cost.mjs` S4(數列數,與機器快慢無關)。【AI 推導 2026-12-22,依同機實測】

以下為自適應時代的原文 —— TanStack Virtual 的 `defaultRangeExtractor` 只渲染 `[startIndex − overscan, endIndex + overscan]`
(`@tanstack/virtual-core/dist/esm/index.js:7-14`),範圍外的列一 commit 就卸載,
**沒有任何「保留舊列直到新列就緒」的機制**。緩衝原本固定 5 列 × 40px = 200px,
而**一次普通滾輪就是 1000px** —— 結構上差 5 倍,所以快速捲動必然露出背景。

**世界級對照**:AG Grid 的 `rowBuffer` 預設**每側 10 列**,文件逐字寫明理由 ——
「By default the grid will render 10 rows before the first visible row and 10 rows after the last visible
row… This is to act as a buffer as **on some slower machines and browsers, a blank space can be seen as
the user scrolls**」(https://www.ag-grid.com/javascript-data-grid/dom-virtualisation/)。
AG Grid 是用兩倍於我們原值的緩衝把空白壓到看不見 —— 但**壓小不等於消除**,緩衝再大都追不上任意快的手勢。

> **2026-09-12 撤回**:這裡原本把「業界最好的實作也只能把空白壓小」
> 當成本 DS 的天花板。那是錯的定位 —— user 2026-09-12 原話:「你知道 main 只是低標嗎?理想上 data table
> 整體互動和體驗越順暢越好」、「我認為任何情境『理想』上都不應該看到空白,但也不應該為了達成此目的而讓
> 體驗和互動卡頓」。**目的地是零空白**,見下方「零空白不變條件」。緩衝與列殼都只是逼近手段,不是終點。

**我們的做法**:**預測**「把緩衝加上去之後,一次全量 commit 會不會變成長工」,而不是只看每列成本。

一次全量 commit 要畫 `視窗列數 + 2 × overscan` 列(緩衝在上下各一側),成本 = 列數 × `costPerRow` + 固定成本。
要求它留在 **Long Tasks API 的 50ms 界線**內 —— 跨過去瀏覽器就把那一段算成長工,而長工正是 user 感受到的卡頓:

```
overscan = clamp(⌊(50 − fixedCost − 視窗列數 × costPerRow) ÷ (2 × costPerRow)⌋, consumer overscan, 10)
```

我們比 AG Grid(固定緩衝 `rowBuffer`,預設 10,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/gridOptions.ts#L836-L841)多的就是 `costPerRow` / `fixedCost` 這兩個實測值,所以緩衝可以按機器付得起的量給。

**兩個被推翻的版本(都留著,免得再走一次)**:

1. **固定 10**(直接照抄 AG Grid `rowBuffer` 預設值,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/gridOptions.ts#L836-L841):4× 節流下最長連續空白從 451ms 惡化到 **566ms**、面積 516 → 972 ——
   慢機器每次 commit 要掛的列變多。
2. **事後守衛**(`commitCost > 50ms 就不擴`):**不行,因為它是反應式的** —— `commitCost` 要先被量到變長
   才會觸發,而那幾次變長的 commit 正是它該避免的。同機 3× 節流下 `--ref=main` 判定長工 374ms >
   main 289×1.25;把自適應整個關掉則是 345 ≤ 379 全過。預測式才不會震盪。

**實測**(6000px/s 手勢,1400×800):

| CPU 節流 | 預測餘裕 | 緩衝 | 空白幀 | 最長連續空白 |
|---|---|---|---|---|
| 1×(一般機器) | +21.8ms | **10** | 30 → **5–9** | 67ms → **17–33ms** |
| 2× 以上 | 負值 | **5**(下限) | 與改前相同 | 與改前相同 |

也就是說:**只有真的有餘裕的機器才擴緩衝**;慢機器行為與改前一致(落回下限 5)。當時寫「由列殼機制接手」;列殼 2026-09-16 起停用(見下方「快速捲動的列殼」段首「現況」),現在接手的是「零空白不變條件」的骨架帶。

**量測紀律**:3× 節流的長工在同一份程式碼上跑出 **220ms 與 404ms**(雜訊主導), 所以這條不可用本機單跑判定,要看 CI 的同窗交錯 `--ref=main` 比值。

**機械閘** `scripts/gates/browser/data-table-overscan-adaptive-invariant.mjs`(刻意做成**機器無關** —— 絕對門檻只是在量跑閘的那台機器):
A1 緩衝不低於 consumer 的 overscan / A2 不超過 AG Grid 的 10(`rowBuffer` 預設,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/gridOptions.ts#L836-L841) / A3 能力越強緩衝不得更小(抓公式方向反了)/
A4 有餘裕時機制必須真的動(沒餘裕的機器明白標為不適用,不假裝驗過)。2026-12-14 起(上方「現況」)A4 與重算公式的 A5 退場,改成 A5「緩衝 = max(consumer overscan, 10)」,快慢兩台都驗。 對照組把回報值改成 0 與 99 → A1/A2 必紅。

### 六之三、Runtime perf budget canonical(2026-05-14 codex+Layer A)

`scripts/tools/runtime-perf-datatable.mjs`(Playwright,cooldown 60-90s)+ 60fps 16.67ms canonical(web.dev / MDN long-task >50ms)。**4 test cases**:

| Case | Story | Avg / p95 / long-task | 目標(沒有自動檢查) |
|---|---|---|---|
| A Plain virt | `VirtualScroll` | ≤16.67/≤33/0 | hard |
| B Rich budget | `RoadmapPerfBudget`(500×13 rich+inline-edit,fixed 600px;2026-05-17 整併誤 retire → 2026-06-12 R2 重建,gate 恢復可跑) | ≤50/≤80/≤1 | hard |
| C Row drag | `RowDragWithVirtualization` | ≤33/≤50/longest<100 | soft(DnD thermal) |
| D Edit isolation | `<Profiler>` TBD | skip ≥ visible−active | hard |

**2026-06-12 重建後實測**(static build,3 runs/case):1x CPU — A 16.56/16.8/0、B 24.0/33.4/0、C 16.67/16.8/0 全過 gate;script 預設 4x throttle 在有背景負載機器上全 case 一致 ~2.3x 超標(含未動過的對照組 A)→ 本表門檻實證對應 1x/閒置條件,4x 門檻是否重校 = user 決策(本表數字不動)。

**Anti-pattern**:`RoadmapAllInOne`(全 features stack)當時 ≈117ms 不達 B(2026-09-08 重量 17.7ms,見下段;以下建議依舊數字,尚未重定)。Consumer:13+ cols rich-cell → 拆 detail drawer / column visibility 預設 hide,不該期 60fps + 全 feature stack。Cite + Phase 1/2 history → `cell-registry.tsx` perf-fix JSDoc(`buildCellWithSurface` 上方)+ commits log。

**捲動的結構不變條件(2026-09-08,fiber 歸因實測後 codify)**:虛擬捲動每一步**只准新掛載的列與它自己的副作用執行**,步前就存在的列與表頭不得有任何元件 render。修前 `RoadmapAllInOne` 每步舊列 2754 + 表頭 593 個元件重繪;修後舊列 ≈2(Avatar 圖片載入失敗的 fallback state,沙箱擋外網)、表頭 0。同一支 canonical 儀器(上表,1x CPU)前後:RoadmapAllInOne 平均每幀 57.3 → 17.7ms、p95 66.7 → 33.3、最長任務 87 → 0;VirtualScroll 39.5 → 16.5;RoadmapPerfBudget 21.3 → 16.7;RowDrag 19.9 → 16.6。三個根因與對應的守法(Codex R7 對抗審查校正後):
- **dnd-kit sensor options 必須身分穩定**:`useSensor(Sensor, options)` 是 `useMemo(…, [sensor, options])`,options 寫成 render 內的字面值就每次換新 → `useSensors` → DndContext activators → 每列 `useDraggable().listeners` → 每列 ctxValue → render-prop `children(ctxValue)` 重產整列。守法 = `dndSensorOptions` useMemo + Provider 內 `useMemo(() => children(ctxValue), [children, ctxValue])`。(useDraggable / useDroppable 整個消費 InternalContext、無 selector;列掛卸造成的 droppable 集合換身分是 PublicContext 那條鏈,列層不得訂閱它。)
- **用指標拖欄寬時,別的列不重畫**(2026-12-22):欄寬是列元素快取的全表依賴,每動一步重畫整張表掛著的列。所以拖曳期間列照開始拖那一刻的欄寬快取,被拖那一欄的格寬由 layout effect 直接寫到掛著的格(量列高之前;拖曳中捲動新掛上的列也寫到),放開才整張重畫一次;表頭只重畫被拖那一格(把手的 `aria-valuenow` 要跟上)。AG Grid 37 也只對那一欄的格寫 `width`(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts)。鍵盤調整與自動調整寬度一次一步,照舊重畫。用 CSS 變數寫欄寬試過不採用:變數一改,整個表身的樣式都要重算。
- **從畫面量回來的值沒變就不呼叫 setState**(2026-12-22,`lib/use-measured-state.ts`):`set((prev) => 同值就回 prev)` 仍會讓整個元件函式空跑一次才發現沒變(https://react.dev/reference/react/useState#setstate)。
- **送出一格編輯時,表頭不重畫**(2026-12-22):可選列的 id 清單是表頭快取的依賴,資料陣列一換它就換身分,內容多半沒變;內容沒變就沿用上一個陣列。
- **每一列自成一個堆疊層**(`isolation: isolate`;2026-12-22):瀏覽器重畫時,沒變的列整段沿用上次畫好的結果,只重走變了的那一列;沒有它,勾選框變色這種過場的每個影格都要重走整條 lane。編輯中的列不設,編輯格才疊得過相鄰的列。
- **列與表頭都是「元素快取」**:`rowElCacheRef`(per row)與 `headerElCacheRef`(per region)在 deps 全等時回同一個元素,React 在該 fiber 直接 bailout。快取的正確性完全取決於 `epochDeps` / `headerEpochDeps` 有沒有列全:漏一個 = 舊列拿到過期資料(I2 抓到漏 `resolvedWidths` → 顯示↔編輯寬差 0.59px)。守法 = `scripts/gates/static/data-table-row-cache-deps-invariant.mjs` 用 TypeScript 語法樹(scope 堆疊 + 最近宣告解析 + 排除型別位置)列出 `renderRowFresh` / `renderHeaderRowFresh` 的全部外層自由變數,每個必須在 deps 或白名單(附理由),`--selftest` = 拿掉 `resolvedWidths` 必紅 + 四個假陰性合成 fixture。**它只證明 lexical free variables**:經 `ref.current` / `table.store.state`(v8 `table.getState()`) / `table.options` 讀到的可變值要靠 deps 明列對應 state 與 props(`tableStateForEpoch.*`、`tableOptions`、各 `enable*`),自訂 header / cell renderer 讀 table 其他狀態不在保證內;useCallback 本體的 stale capture 是 exhaustive-deps lint 的職責。**列元素快取的鍵不是列物件(2026-12-18,BL-677)**:資料陣列一換,表格引擎重建全部列物件,所以「是不是同一列」直接比內容 —— 列資料的身分(`row.original`,命中時再比第一層欄位值)、列在樹裡的位置與子孫(`lib/row-cache-key.ts` `rowStructureSignature`:序位、層級、父列 id、子樹)、同層有沒有可展開的列、可不可以展開與有沒有展開。沿用舊元素時它閉包裡是上一輪的列物件,所以列的渲染函式在列物件與格物件上能讀哪些成員由同一支閘逐一列管(`ROW_MEMBER_READS` / `CELL_MEMBER_READS`:只准讀「每列依賴保證與新列物件相同」或「經 `row.table` 即時查」的成員;多讀一個、把列物件交給沒列管的函式、另取別名 → 紅),白名單上「每列只讀自己」的讀法另逐字對照傳進去的是那一列(那一格)自己的 id(`OWN_ID_READS`;BL-678)。
- **controlled 值不得每 render 正規化成新物件**:當時是 `normalizeSelection(selectionProp)` 改 useMemo,否則 `selection` 身分每步變、一切依賴它的 memo 每步失效。2026-11-16 `string[]` 簡寫移除後 DataTable 直接用 consumer 傳進來的物件、不再正規化;同一條規則改成 consumer 端的:受控 `selection` 存 state 或 `useMemo`,不要每次 render 現做(`data-table.spec.md`「L2 選取」)。**單列操作只重畫那一列(2026-12-17,BL-011)**:勾一列、點一格進編輯、試算表移格游標 / 拉範圍,只有答案變了的那幾列重算(500 列範例勾一列:真的重算的列元素 93 → 3;時間隨機器起伏,逐份建置的數字在證據檔)。做法:這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴;產品每次重畫現做的 props 不再換掉整張表 —— `tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)、`pinnedLeftColumns` / `pinnedRightColumns` 內容相同就沿用、`onCellCommit` 事件當下才讀、`rowActions` 換身分只讓每列的操作格重跑(傳穩定的參照連這一格都不重跑)、產品的逐列函式(`isRowSelectable` / `getRowAriaLabel` / `getRowHasExtraContent` / `getRowCanDrag` / `getRowDragDisabledReason`)比每一列的答案、不比函式身分(2026-12-19:傳行內函式不再讓整張表掛著的列全部重算;範例「不可選取的列」勾一列,真的重算的列元素 12 → 2)。其餘物件型 props(`columns`、`cellErrors`…)仍比身分。**送出一格編輯只重算那一列(2026-12-18,BL-677)**:資料陣列換了、列物件全部重建,資料沒換身分而且位置沒變的列照樣沿用(500 列範例送出一格:真的重算的列元素 93 → 3;時間在證據檔第四節)。產品端的條件:改到的列給新物件、沒改到的列沿用原物件(每列都換新物件 = 每列都重算,結果正確、只是沒省到);就地改第一層欄位再傳新陣列照樣重畫,更深一層(欄位裡的物件 / 陣列)就地改比不到;樹狀資料改一個子列時它每一層上層列都要換新物件(那幾列跟著重畫,同層沒改到的兄弟列不重畫);自訂格讀別列的資料(父列、兄弟列)時別列變了這一列不重畫 —— 把那份資料放進這一列的資料,或讓 `columns` 換身分。新增 / 刪除一列時位置變了的列(它後面的每一列)仍重算:序位在鍵裡(`aria-rowindex` 與欄的 `accessorFn(row, index)` 都讀它)。序位不退出鍵(2026-12-19 判定,這一版不做;是已知取捨,不是已經到標竿):純表格頁(同一份 500 列、8 欄加勾選欄、左右釘選,沒有對話框與提示訊息;規格核對時另一位代理在第二輪交件版上量的)不降速在中間插入一列,整個操作 17.6ms、最長一件 16.3ms(重算 84 個列元素),加在最後一列 7.1 / 6.8ms(重算 0 個)—— 序位這一塊約 10ms、是這個操作的一半以上,但整個操作在一個影格內,小於「達標判定」的解析度;AG Grid 37 同一操作預設(開著列動畫)30.3 / 8.2ms、關掉列動畫 5.0–6.8 / 4.7–5.6ms(量的是規格核對者用 AG Grid Community 37.0.0 —— https://github.com/ag-grid/ag-grid/tree/release-37.0.0 —— 自建的同內容對照頁,不是 AG 官網的頁面;量法與逐頁數字 → BL-011 證據「4-12」)。**降速 4 倍(慢機器)沒到標竿**:最長一件 67.9ms 對 AG Grid 37 的 35.4ms,差兩個影格。不做的理由:自訂格可以經 `row.index` 讀序位、表格偵測不到,退出之後那種格會顯示舊序號,要安全退出得先加新的公開宣告(屬決策);另外在含對話框與提示訊息的範例上,把序位拿出鍵的實驗建置只省 6–7ms(新增一列 92.0 → 84.9ms、刪除一列 77.3 → 71.2ms,那個範例的時間多半在對話框與提示訊息)。逐格數字與量法在證據檔 4-12 (c)。**鍵盤捲一列只動換進來的那一列(2026-12-17,BL-011)**:試算表模式用方向鍵把格游標移出可視範圍(每按一下捲一列)時,按下之前就掛著的列不增刪節點、單次樣式重算不涵蓋整張表(60 列的試算表範例按 4 下,起點是這一包上一個提交 `12fc00ae1`:舊列節點增刪 472 → 0 筆、單次樣式重算最多 1682 → 55 個元素;現行版 `a7e2d2b10` 是 284 筆、1084 個)。做法:捲動中的輕量版只給捲動中才掛上的列,畫過完整版的列不降回去(`data-table.tsx` `RowScrollGate`),一次重畫只換進一兩列的慢速捲動(鍵盤捲一列、慢慢滾)新列直接畫完整版、不先畫輕量版停捲再補(2026-12-18,BL-679;`SLOW_SCROLL_MAX_ENTERING_ROWS`,換進三列以上照舊先畫輕量版),只有開始捲動那一刻名片開著的那一列照舊換成輕量版(名片立刻收起;留著的話表格一捲,名片就跟著頭像移到指標底下、把之後的滾輪接走),捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著;格游標框的收起由圖層根節點上的標記決定,不用掛在表格根節點的 `:has()`(`data-table-interaction-layer.tsx` `useCellControlFocusMark`)。量測與根因 → `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 第三節。

**機械閘** = `scripts/gates/browser/data-table-scroll-cost.mjs`:**S4 停住時掛幾列、拖欄寬重畫幾次:首次渲染與排序後停住,可視窗下方多掛的列 ≤ 6;左釘選欄與中段欄各拖寬 12 步,拖曳中重算的列元素 0、表格元件函式每步 1 次(拖釘選欄 2 次:中段可用寬也變)、掛著的每一格每一步都和欄頭同寬;停住時每一列都自成堆疊層;送出一格編輯時表頭重畫的元件 0(2026-12-22)**、R0 每步真的重算的列 ≤ 換列數 + 2、R1 屬性變動、R2 節點增減、R3 commits ≤ 8(固定版本回歸預算:1 次虛擬捲動 + 5 次新列掛載副作用鏈,全在新列;Radix Tooltip / Checkbox 的 ref-state 可 batching,ref → 量測有先後依賴不能併)、**R4 單步內舊列裡被碰到的元件 fiber(含 bailout)最大值 ≤ 12(實測 0;舊列 = 步前就存在且不是最近 2 步內掛載的列,新列的掛載副作用鏈會跨到下一步的量測窗)、R5 表頭 ≤ 4(實測 0)**(fiber 歸因,React DevTools 同法;PerformedWork 會漏算「執行了但 bailout」所以另計 touched;逐步最大值不是平均;計數器丟例外即紅)、**R6 單列操作只重畫那一列:真的用滑鼠勾一列、點一格進編輯、送出一格編輯(最上層、沒有子列的列;2026-12-18,BL-677),真的重算的列元素各 ≤ 3(一列的左 / 中 / 右三段;量到 0、沒進編輯或格裡的字沒變 = 儀器失效);試算表範例另量三步(2026-12-18,BL-678)—— 方向鍵在畫面內移格游標、Shift+方向鍵拉範圍、Shift+點格,每一步真的重算的列元素 ≤ 答案變了的列數 × 段數(答案 = 這一列哪幾格在範圍裡、格游標在不在這一列,步前步後各從畫面讀一次),畫面要到那一步該有的樣子(游標到下一列 / 範圍蓋到該蓋的格)而且不得帶出捲動;同一趟跑對照組:拿掉「格層級狀態」那一項每列依賴後再拉一次範圍,同一套判定必須紅(列不重畫、範圍底色停在舊的樣子)**、**S1 鍵盤捲一列只動換進來的那一列:試算表範例用方向鍵把格游標移出可視範圍按 4 下,按下之前就掛著的列節點增刪 0 筆、單次樣式重算 ≤ 300 個元素、新換進來的列掛上之後它裡面的節點增刪 0 筆(= 直接畫完整版,沒有先畫輕量版停捲再換;2026-12-19)(同一趟跑三個對照組:表格根節點加回 `:has()` 規則必須超標、捲動時在舊列裡加減一個節點必須數得到、把「慢速捲動新列直接畫完整版」關掉必須數得到新列裡的增刪;捲動盒沒動或沒看到新節點 = 儀器失效)**、**S2 名片開著時開始捲動只換那一列:滑到頭像等名片打開後用滾輪捲,名片 1000ms 內收起而且那一列換成輕量版、收起後滾輪照常捲動表格、別列的頭像節點不換(名片沒打開或捲動盒沒動 = 儀器失效)**、**S3 名片正要開時慢慢捲,捲動期間名片不打開:滑到頭像後立刻用滾輪連續慢捲 1500ms(每 25ms 一小步、來回 1px,淨往下慢慢移,指標一直在同一個頭像上),捲動期間名片不打開、緊接著再滾兩格表格多捲 150px 以上(名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過,那一趟不算、重量;連 3 趟都這樣、滑到時指標底下不是有名片的頭像、慢捲結束時指標已經不在頭像上或慢捲的捲動不到 10 次 = 儀器失效)**、1px 步進 gBCR;`--selftest` = 預算歸零必紅 + 正向對照組(點全選 → 表頭與舊列都必須量到 render)。已知邊界:R4 主要量連續捲動;開始 / 停止捲動那一下由 S1 量(鍵盤捲一列),滾輪停捲時捲動中才掛上的列補完整版(Avatar / PersonDisplay 的 scroll-defer)不在 R4 內。

**零空白不變條件(2026-09-12;user 2026-09-12 原話(逐字)「我認為任何情境「理想」上都不應該看到空白，但也不應該為了達成此目的而讓體驗和互動卡頓」(登記簿 UD-H10);「確認,改 data-table.tsx」是轉述,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:**送出的任何一幀,中央捲動區都不得有任何一帶是空的** —— 而且**不得為了達成它而讓幀距或長工變差**。兩條必須同時成立,單獨任一條都可以被作弊繞過(只要零空白 → 整片蓋死;只要不卡 → 維持空白)。

為什麼緩衝與列殼都不夠:捲動跑在**合成執行緒**上,跟主執行緒刻意隔離(Chromium RenderingNG:「Separating the main and compositor threads is critically important for performance isolation of animation and scrolling from main thread work.」<https://developer.chrome.com/docs/chromium/renderingng-architecture>)。主執行緒被長工佔住時,合成器照樣每 16ms 送一幀,React 不可能在那段期間把列放到新位置 —— **任何需要主執行緒的機制都輸掉這場競速**。實測 CPU×1、6000px 手勢:手勢 663ms 中長工 4 個合計 324ms,送出 38 幀有 **27 幀整片空白、17/17 帶全空、最長連續 410ms**,而列殼只出現 1 幀(舊判準 `cannotDrawViewport` 問的是「這台機器畫得完一個視窗嗎」= **能力**,快機器恆為 false)。

**已知殘留(2026-09-12 實測定位,非未解)**:上述覆蓋在 **DOM／幾何層恆真**,但**合成器層有例外** —— 捲動前緣新露出的圖磚偶爾在該幀送出時尚未完成光柵化,合成器就畫成圖層底色(白)。證據:把骨架底改塗單一實色後,絕大多數「空白帶」量到 **100% 該色**(幾何與繪製都對),少數幀同一區域是 **100% 白**,還有 **75% / 81% 部分覆蓋**的中間態 —— 那正是圖磚逐塊補上的簽名。發生率本機約每 6 趟 1 次、1–2 帶、16–18ms,CI 三趟皆 0。**繪製成本不是槓桿**(連純色實填也會發生),所以不是把漸層改便宜就能消除;剩下的槓桿是圖層／圖磚提示,但 6 對 6 的 A/B 沒有檢定力(對照組同樣 0/6),要宣稱修好需遠更大的樣本。 **2026-12-19 更正(BL-011)**:「繪製成本不是槓桿」只對一半 —— 處理器被別的程式搶走時任何畫法都會缺圖(純色、AG Grid 的示範頁都量到;示範頁是本 repo 用 AG Grid Community 37.0.0 —— https://github.com/ag-grid/ag-grid/tree/release-37.0.0 —— 自建的 `pin500`,500 列、左右釘選,不是 AG 官網的頁面),沒被搶時缺的是每塊磚畫得慢的那幾層。逐塊量(256×256 一塊的光柵處理器時間):骨架底的漸層約 1.2ms、列區釘選面板的同色漸層約 2ms;換成 SVG 虛線(約 0.12ms)與鋪滿的內陰影(約 0.15ms)之後,連續手勢降速 8 倍、沒被搶的趟,整段光柵 401–520ms → 34–42ms(兩輪同機交錯),有缺圖的合成幀 0 張。不降速時還沒到 AG 示範頁的 0 張,卡在主執行緒(下方「標竿與目標」最後一列)。量法與每一組只換畫法的兩面實驗 → BL-011 證據「4-14」。

**做法**:已掛載的列必然是連續一段 `[first.start, last.end]`;這一段以外的整個虛擬高度,在同一次 render 裡鋪成兩塊**骨架底**(`[data-row-shell-band]`,bar = `--muted`、列底線 = `--divider`,幾何抄列殼的 `h-3 w-3/5` / 系統欄 `h-4 w-4`)。覆蓋 = 上帶 ∪ 已掛載段 ∪ 下帶 = 整個捲動區,在 **DOM／幾何層恆真且與時序無關**(合成器層的例外見上);成本是每次 render 兩個帶(每帶一個 `<svg>`:一條列底線 + 每欄一條線,節點數「欄數 + 4」,有置右 / 置中欄時各多一個群組、不隨高度增加),之後純由合成器搬運,因此不可能造成卡頓。不鋪真 DOM,是因為未掛載區可達數十萬 px,鋪真列是無上限的主執行緒工作。圖案的畫法(2026-12-19 起,BL-011):每欄一條直的虛線(線寬 = 色條寬、實段 = 色條高)+ 一條列底線(實段 1px);2026-12-19 以前用 CSS `repeating` 漸層畫同一份圖案,換掉是因為每塊磚的光柵成本(見上方更正)。畫面:1 倍解析度逐像素相同,1.5 / 2 倍解析度下色條右緣差 1 個裝置像素(漸層比「理論位置四捨五入」多畫 1 個,虛線落在四捨五入的位置)。限制:列底線的線寬必須等於帶寬(寫成固定大值時,很高的列區每塊磚比漸層還貴);一帶只能有一個 `<svg>`、線自己不帶 `transform` —— 色條位置裡隨格內距 token 變的那一段收成每種對齊一個群組位移(資料欄靠左 / 置右 / 置中各一組、系統欄一組;靠左與系統欄兩組恆畫,置右 / 置中只在有那種欄時畫),每條線各帶一個 transform 或每欄一個 `<svg>` 時畫面相同,但大步距捲動每隔幾步整帶重畫、重畫的磚數兩倍多(量的是 2026-12-19 只有兩組的版本;依對齊拆組後線數不變、多的只是位移固定的群組,重畫的磚數沒有重量);實段是直角,畫不出 `Skeleton` 的 `rounded-md` 圓角(12px bar 在 9000px/s 下看不出來);只在 Chromium 量過,Firefox 與 Safari 沒量到。數字與量法 → `data-table.tsx` `unmountedSkeletonStyle` 上方檔頭與 BL-011 證據「4-14」;主閘 S1 守「不用漸層 / 底圖畫、色條與列底線是虛線的實段、列底線線寬 = 帶寬、一帶一個 `<svg>` 且線不帶 transform、每根色條的位置與寬對得上欄」。

**機械閘**:`scripts/gates/browser/data-table-fast-scroll.mjs --assert-max-blank-frames=0`(**絕對**判準,判每趟最大值不判中位數 —— 空白幀是缺陷不是雜訊);對偶的「不得變卡」仍由同檔 `--ref=main` 的相對閘擋。

**快速捲動的列殼(2026-09-09 codify;Codex R8 解法 (b))**

> **現況(2026-12-11 照現行程式重寫,BL-263):列殼機制已停用,任何機器、任何速度都不出殼。**
> `data-table.tsx` `SHELL_ENGAGE_DISABLED = true`(0.1.0-beta.132,`a7b2be94`,2026-09-16 起)→ `cannotDrawViewport` 恆為 false →
> 緊急跳轉(`ahead`)與幀預算(`budgeted`)永不成立、`budgetRows` 恆為不限、前掛殼 `aheadRows` 恆為 0、預排隊不跑;`decideShell` 只會讓「上一輪是殼」的列繼續當殼,而那個集合從空開始、永遠是空的。
> 「捲動時不要看到空白」改由上方「零空白不變條件」的骨架帶(`[data-row-shell-band]`)負責:它在幾何上恆蓋住未掛載區、由合成執行緒貼圖,不需要主執行緒趕上捲動;列殼相反,要主執行緒先畫出殼,在慢機器上一路輸。
> 停用依據逐字住該常數上方註解(dpr2 + CPU×6,同一台機器交錯三組):列殼開「空白 0/1/2 幀,同時 61-67 列灰殼,停捲後 518-681ms 才補完(有一次沒補完)」、列殼關「空白 0/0/1 幀,灰殼 0 列,補齊 0ms,長工最長還比 main 短」。
> 程式碼留著供回退(該註解寫「保留程式碼一個版本供回退,下一輪連同 aheadRows / budgetRows / prevShells 一併清除」,到 0.1.0-beta.162 還沒清)。
> **還在作用的**只有:預掛緩衝自適應(上方;每列成本 `costPerRow` / 固定成本 `fixedCost` 的學習仍每次 commit 更新,列殼停用後只供回退)、`scrollTop` 讀 DOM 現值(判「還在捲」,緩衝只在捲動中重算)、指標底下那一列的 hover 同步(下方「指標底下那一列永遠有 hover 反應」第 2 點)。
> 下面到「每列成本」之前是機制作用期間(2026-09-09 → 09-16)的設計與量測紀錄,不是現行行為;CI 仍跑的兩條相關斷言 `--assert-max-shell-frames=0`、`--assert-max-fill-ms=1000` 在停用後恆為 0 幀 / 0ms(見下一段「2026-12-11 重量」)。
> **2026-12-11 重量**(本機 `node scripts/gates/browser/data-table-fast-scroll.mjs --mode=gesture --gesture-speed=6000`;量的當下 load average 47–72,機器被別的工作佔滿,所以只拿「殼」兩欄下結論):
> 列殼幀數與停捲後補齊時間在四組條件全是 0 —— 1400×800 不節流 3 趟殼 0/0/0 幀、補齊 0/0/0ms;1400×400(CI `--assert-max-shell-frames=0` 那組)2 趟 0/0;CPU×4 3 趟 0/0/0、CPU×6 + dpr2 3 趟 0/0/0。後兩組閘自己判「一個視窗要 692ms / 910ms > 60ms,畫不動」—— 列殼還在作用的話這兩組會出殼,實測沒有 = 停用確實生效。
> 同一時段每趟空白幀 0–21 幀(CI 的目的地斷言是 0);同一跑交錯量起點 5e708177 的建置(另一個工作樹在該 commit 後 3 分鐘建的,推定同版)是 17/9/11 幀、這一版 8/18/0 幀,兩邊分不開 → 是機器當時的負載,不是程式差異;零空白不變條件照舊以 CI 判定。

上面的不變條件管的是「主執行緒做了多少事」,但使用者看到的是合成器送出的幀 ——
真實呈現幀量測(`scripts/gates/browser/data-table-fast-scroll.mjs --mode=gesture`,CDP screencast + 合成手勢)抓到 **main 與分支都有**的白:滾輪一甩
(每秒 6,000–12,000px)時,每側只預掛 5 列 = 200px 緩衝,而把整窗 27 列有錢的儲存格重畫一次要 100ms 以上,合成器一幀就把視窗推到
還沒掛任何列的區域,連續 17 幀(約 280ms)中央整片白、左右釘選面板停在舊位置。修法對齊 AG Grid `cellRendererParams.deferRender`(https://www.ag-grid.com/javascript-data-grid/component-cell-renderer/)
(捲動中先顯示 skeleton cell,停捲後補 renderer)與 MUI X server-side lazy loading 的 skeleton rows(「adds skeleton rows to match the total row count」,https://mui.com/x/react-data-grid/server-side-data/lazy-loading/):
- **判準(自適應機器畫列能力,2026-09-10)**:只看**捲動造成的 commit**(初次載入、換頁、靜止時資料變動照舊全畫)。
  跟得上的機器完全走原路:一般速度直接畫真列、零骨架。「跟不上」看真正的症狀 —— 兩次畫圖之間視窗移動的距離超過預掛緩衝
  (overscan 列 × 列高;只拿 scrollTop 真的變了的畫圖當樣本;這一次的位移 > 2 倍緩衝(≈ 一個視窗)就立刻進入、平滑值 < 0.5 才退出),不看畫圖成本(CI 機器每次畫圖都超過 20ms 卻在 4,500px/s 跟得上,用成本判會
  在一般速度出殼)。量到跟不上才啟用兩件事:
  (1) **幀預算**:每次 render 先算「這一幀畫得完幾列真列」=(12ms − 每次 commit 固定成本)÷ 量到的每列成本(都指數平滑、夾範圍);
  要新畫的列(新進視窗的、上次是殼的)依**可見優先、再依索引**排隊,排進預算的畫真內容,排不進的先畫**列殼**(`[data-row-shell]`,
  `aria-busy`;同高、同分隔線、同欄寬),下一幀再補;沒有新列進窗的 commit(scrollTop 沒變、還在 isScrolling 尾巴)與停捲後預算放寬到
  4 幀,停捲後可見殼一律當次全升級(固定成本很貴,一次多補幾列才補得快;但尾巴不能放到 8 幀 —— 讀到舊 scrollTop 時一次畫太多會讓視窗跑出前掛殼)。
  (2) **前掛殼**:一次 commit 的時間內視窗會移動「速度 × commit 時間」這麼遠,這段距離的列先掛殼在**捲動方向**前面等著(最多 48 列;
  只掛前方,不用對稱 overscan 浪費一半在視窗後面),
  否則畫好的列落地時視窗早已捲過去、整片白。「跟不上」的判定有遲滯(見上),退出後殼還沒補完時用 4 幀預算
  分幾次補、前掛不歸零(否則便宜的預算 commit 與一次全畫的長 commit 會來回震盪);停捲後(scrollTop 不再變、且虛擬化器 250ms 內沒有
  scroll 事件)可見的殼一律當次全升級,
  預算只節制視窗外 —— 只比 scrollTop 不夠,長 commit 之後下一次 render 讀到的 scrollTop 常常還沒更新。**緊急跳轉**看「上一次 render 開始到
  這一次 render 開始」的位移(含上一次 commit 自己花掉的時間)跨過整個可視窗 → 新列一律先殼、殼 overscan 擴到半個視窗;不看
  commit 結束後的位移(慢機器每次 commit 一結束下一次 render 就開始,中間位移很小,連續慢 commit 永遠觸發不了)。不用兩次 render 的瞬時速度決定
  可見列要不要殼(快機器的正常短捲會被誤判)、也不用固定跳距(慢機器 commit 頻繁、位移不到一個 viewport 而永不觸發,CI 曾整片白 1 秒)。
  保留中的真列、拖曳中、編輯中與選取格所在列不退回骨架;升級後仍同步三區列高。
- **兩個閘同時守**:`scripts/gates/browser/data-table-fast-scroll.mjs`(極速 6,000px/s 白區 ≤ 400ms、補齊 ≤ 1,000ms,CI 的 ubuntu runner 不節流就是慢機器 —— R17 判準在它上面整片白 1.3s、v8 降到 64 / 103ms;
  CPU 節流 2× / 4× / 6× 只當本機重現與壓力工具,不當 CI 閘:CDP 節流在 2 vCPU 的共享 runner 上不是線性的,同一 job 不節流 64ms、4× 卻 1,769ms,
  本機 4× 是 167ms,數字不能跨機器搬;2× 是「跟不上」旗標最容易震盪的中速帶,本機必跑)與下方一般速度的呈現閘(零骨架;內容延遲 p95 ≤ 兩幀(門檻 = max(34ms, 2 × 該機器截圖幀距的中位數))且單列最長 ≤ 3 倍門檻,CI 只在 dpr1 斷言延遲 —— dpr2 在共享 runner 是 raster 成本決定(幀距正常卻 p95 72),回歸對照改用本機 CPU 節流跑 main vs 分支(2× 節流 main p95 83 vs 分支 0);不用「最長 ≤ 34」,~100 列出現一次 3 幀停頓是機器雜訊;單一 scroll 事件跳過整個視窗 = 機器停頓造成的整窗跳轉,那一跑作廢重跑最多 3 次)。列快取閘 `data-table-scroll-cost.mjs` R0
  (「重算的列 ≤ 換進的列 + 2」)只在不節流下斷言:慢機器模式下殼 → 真列的升級本來就是同一列畫兩次(先殼後真),4× 節流實測 11.8 vs 10.8,
  這是設計上的兩段式畫法,不是舊列被重算。
- **一般捲動的呈現閘** = `scripts/gates/browser/data-table-scroll-perception.mjs`:PNG 同幀解碼列身分與骨架狀態,量首次進窗至真內容的取樣延遲、骨架幀比例與面積時間。
  1,500/3,000/4,500px/s 的減速與連續短捲均納入對照;`--sabotage=on --assert=on` 故意延後內容,必須拒絕。
- **機械閘** = `scripts/gates/browser/data-table-fast-scroll.mjs --mode=gesture`:量合成器實際送出的每一幀(不是 DOM、不是預估),中央區每 40px 帶完全
  沒有墨跡 = 空白帶;閘 = 最長連續空白 ms 與停捲後殼補齊 ms。儀器自帶對照組(`--selftest`):500 列不虛擬化的靜態頁同手勢必須 0 空白
  (高速位移本身不會被誤判成白)、每個 scroll 事件忙等 120ms 必須量到 ≥ 3 幀空白(該紅會紅)。
- **修後實測(2026-09-09,headless 軟體光柵,各 3 跑中位數;儀器 PNG 幀 + 骨架色可見 + 分隔線不算內容)**:12,000px/s 最長連續空白 556 → 31ms、空白幀 30 → 4;
  6,000px/s 502 → 18ms、56 → 3 幀;3,000px/s 兩邊都 0、殼 0 幀(正常速度完全不出殼;初次載入 / 換頁也不出殼 —— 只有「上次 commit 是殼」的列吃補齊配額)。殼的 Skeleton 不做脈動動畫(幾百格透明度動畫讓光柵每幀重畫,消融實測空白幀 42 → 20);
  合成器超前時 overscan 擴到半個視窗(每側上限 24 列)。CI 閘:6,000px/s 最長連續空白 ≤ 400ms、停手後殼 ≤ 1000ms 補齊(同句跑 main 紅 550–700ms)。

**捲動中不量沒人看的東西(2026-09-10 codify)**:這一輪處理「在捲動中量了、但畫面上沒人看得到」的幾何讀取。
新儀器:攔截 `scrollTop` / `clientHeight` / `offsetWidth` / `getBoundingClientRect` 等的 getter,按呼叫點統計一次手勢的讀取次數
(全功能整合範例、40 步滾輪)。**11,095 → 10,163**。
- **列拖曳把手在閂上期間延後量測**:捲動時把手一定是隱藏的(`rowDragScrollLatch`),但 hover 代理會不停把 `data-hovered`
  換到指標底下的新列,每換一次就量一次位置(243 次 `getBoundingClientRect` + 81 次 `clientHeight`),全算在隱藏的東西上。
  改成延後到閂鎖放開再補量 —— **延後不是跳過**:跳過會留下「指標停在同一列不動、放開後沒有任何事件重新量 → 把手回不來」的洞。
- **標籤溢出只量一次**(`Combobox`,1,080 → 540):細節見 `combobox.spec.md`「單行溢出」。
- **`clientHeight` 只在權威更新點讀**(掛載 + ResizeObserver),render 與 layout effect 讀快取。
  **`scrollTop` 反過來必須讀 DOM 現值**:下面「機器跟不跟得上」的判準用它算位移,而長 commit 期間捲動事件送不進來,
  讀快取等於永遠看到舊位置、永遠判成跟得上,慢機器的殼列安全網就不會啟動。(列殼停用後,這個值仍用來判「還在捲」—— 預掛緩衝只在捲動中重算。)

**同一輪量到、但沒有採用的三條(2026-09-10,三容器結構)與當時的根因**:捲動事件不同步重畫、共用量測排程器、捲動中一律方向預掛。原文搬到 `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 1-1(2026-12-17,本檔超過行數上限)。第 1、3 條在 2026-12-14 單一捲動盒結構上重量後已採用,現行結論見下方 2026-12-13 那一段的「排程」列與上方「預掛緩衝」現況;第 2 條 2026-12-17 在單一捲動盒上重量一次,沒有差別(同檔 2-4)。仲裁一律看畫面,「捲動事件耗時」是歸因指標。

**每列成本(2026-09-11;user 在自己的機器上回報「非常卡頓」後,在真實瀏覽器量出來的)**

**量測方式的更正**:先前所有效能結論都來自無頭瀏覽器,而它量到的每列成本是 1–2ms;**user 的真實 Chrome 上是 10–20ms**,
兩者差一個數量級,所有以無頭數字推導的判準因此全部失準。現在的做法是:沙箱起本機靜態站(`127.0.0.1`),
用**真實瀏覽器 + 真實滾輪事件**做 A/B;殼列的決策狀態掛成 `data-shell-state`(`window.__DT_DEBUG_SHELL = true` 才出現),
可直接讀出 `slow / budgeted / ahead / behind / commitCost / costPerRow / budgetRows`,不必再從程式碼推測。

**已落地:把每列內容量測的重複工作拿掉**(細節見各元件 spec)——
`Tag` 的截斷量測加字型 / 文字寬度兩層快取;`PeoplePicker` 頭像串的元素查詢改快取。
CPU 剖析(5× 節流)顯示這兩處原本是每列成本的第二、三大項(169–232ms 與 139.7ms,後者修後 48.7ms)。
**實測**:user 的真實 Chrome 上每列成本 **13.7 → 6.4–7.8ms**;本機 5× 節流、6,000px/s、4 次交錯對照,
最長連續空白 576 → **350ms**、空白幀 50.5 → **45.5**、停捲補齊 537 → **470ms**、主執行緒最長任務 154 → **133ms**, 每一項都更好。

**同一輪試過、被實測擋下而撤回的五項、方法論、剩下的成本(2026-09-11)**:原文搬到 `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 1-2(2026-12-17)。留在這裡的結論:5× 節流的空白量測跑間變異極大,判定一律用同一跑之內的交錯對照、至少 4 次;commit 後那個 layout effect 讀 `scrollTop` 逼出的是整張表固有的版面成本,不是多餘的讀取。

**出殼的判準(2026-09-11;列殼已停用,判準不再作用)**:原文搬到同檔 1-3。`SHELL_ENGAGE_VIEWPORT_MS`(60)與 `SHELL_FRAME_BUDGET_MS`(12)留在程式裡供回退,兩個常數各自的用途與量測逐字住 `data-table.tsx` 該常數上方註解;斷言 `--assert-max-shell-frames=0`(畫得動的機器不准出殼)照舊在 CI。

**同一時間最多一列 hover(2026-09-16;user:「捲動之後很容易會出現一個畫面同時有兩筆 row 呈現 hover 的狀態」)**

不變式有兩半:**(a) 亮著的那一列是指標底下那一列**(下一段)、**(b) 同一時間最多一列亮**。(b) 以前沒有任何一行程式負責 ——
它只是「`mouseover` 加 / `mouseout` 減成對出現」的副作用,而捲動會把這一對拆散:捲動中瀏覽器不會每幀重算指標在哪一列
(命中點落後畫面 1–4 列),`syncHoverUnderPointer` 先把標記移到新列;瀏覽器遲來的 `mouseout` 帶著**舊**索引去刪一個早就被清掉的索引
(空轉),剛才那一列就成了孤兒;接著遲來的 `mouseover` 只加不清 → 兩列同時亮。而且不會自己好:補正的快速略過條件只看
「指標底下那列有沒有被標」,孤兒出現後永遠成立(實測等 10 秒、滑到別列、把指標移出表格都不會好,只有那列被虛擬捲動回收才消失)。

**修法(根因層)**:標記只有**一個寫入者** `setHoveredRow(idx)` —— 標新列的同一個動作把其餘所有列清掉;`mouseout` 依
**接下來該亮哪一列**(`relatedTarget` 所在列,沒有就是 null)來清,**不依瀏覽器記得的舊索引**;補正的略過條件加上
「被標記的**全部**都是這一列」;拖曳啟動的清除收尾時也把 ref 對回 DOM(ref 說 A、DOM 標著 B 正是病根)。
連帶修掉「指標從列上移進浮層(下拉選單 / tooltip)時什麼都不清」。
機械閘:`scripts/gates/browser/data-table-hover-exclusivity-invariant.mjs` —— **手勢必須是合成器驅動的平滑捲動**
(CDP `Input.synthesizeScrollGesture`);滾輪的離散事件製造不出那段落差,修前的 build 在它底下是綠的 = 假綠。

**指標底下那一列永遠有 hover 反應(2026-09-11;user:「游標明明到了,table row 的反應卻要等好一陣子」)**

這條跟「捲動快不快」是兩件事,先前每一輪都只在量捲動,所以一直沒抓到。根因有兩層,都用
`scripts/gates/browser/data-table-row-under-pointer-invariant.mjs`(含會紅的對照組)實測過:

1. **殼列沒有 hover 可供性**。殼列帶 `data-row-index`,所以 hover 代理**會**把 `data-hovered` 標上去 ——
   但它的 class 裡沒有 `data-[hovered]:bg-neutral-hover`,標了也什麼都不顯示。指標停著不動、底下那列
   在捲動中被套殼,看到的就是整列毫無反應。4× 節流實測:殼存活 505ms,期間 6 幀完全沒有 hover 反應。
   **修法**:殼列補上跟真列同一條 hover 底色。殼是「內容還在路上」,不是「這裡沒有列」;
   把手與動作鈕仍不畫(那兩個要有真資料才有意義)。skeleton 列仍是可 hover 表面:列殼先到、內容後補時,滑過的回饋不該因為還沒載入就消失。
2. **捲動中瀏覽器不重新派送 hover**。整段合成手勢期間,指標底下那一列**一次 `mouseover` 都沒有收到**,
   `data-hovered` 還留在早就捲出視窗的舊列上。CSS `:hover` 沒有這個問題(瀏覽器每幀自己算),
   一般表格的列 hover 直接走 CSS `:hover`;本表為了跨三個捲動區同步同一「邏輯列」才用 `data-hovered` 代理,
   代價就是得自己補上瀏覽器免費提供的那一半。**修法**:`syncHoverUnderPointer` 在每次捲動 commit 之後,
   用最後已知的指標座標做一次 `elementFromPoint`,把 `data-hovered` 對到真正在指標底下的那一列。
   這個 effect 本來就已經讀過 `scrollTop`(版面算過了),所以不多逼出一次版面計算。
   **一定要連 DOM 節點一起比,不能只比 row id** —— 殼列升級成真列時換了節點,新節點身上沒有 `data-hovered`,
   只比 id 會直接 return,留下「真列在指標底下卻沒底色」的一幀空窗(實測就是 1 幀)。

同時,`decideShell` 與預排隊都把**指標底下那一列**加進「不套殼」的例外(原本只有拖曳中 / 編輯中 / 選取格所在列)。
不變式是同一條:**有使用者互動在上面的列不套殼**。成本:每幀最多多畫一列。

**驗證**:`data-table-row-under-pointer-invariant.mjs` —— 指標放到中央後完全不動,跑 6,000px/s 手勢,
逐幀用 `elementFromPoint` 取指標底下那一列。修前 6 幀沒有 hover 反應(最後一次在 935ms),修後 **0/140 幀**。
對照組把殼列那條 hover class 拿掉 → 必須量到沒反應(證明閘在該紅時會紅)。2026-12-11 註:列殼停用後量不到殼列,閘現行的 `--selftest` 改成注入 CSS 把 `[data-hovered]` 的底色改透明 → 必須紅(`scripts/gates/browser/data-table-row-under-pointer-invariant.mjs` 檔頭);第 1 點的殼列 hover 底色仍在程式裡、目前不會被畫到。

### 照搬 AG Grid 參數的前提(2026-12-13,BL-011;https://github.com/ag-grid/ag-grid/tree/release-37.0.0)【AI 推導 2026-12-13,依該 tag 原始碼】

標竿見 `data-table.spec.md`「標竿:AG Grid Community 37.0.0」。一個參數能不能照搬,看它依賴的那一層有沒有對齊;三層都對齊,兩邊每一格的成本結構才相同(逐項出處 → `governance/planning/2026-12-13-bl011-ag-grid-benchmark-research.md` §4;AG Grid 原始碼 https://github.com/ag-grid/ag-grid/tree/release-37.0.0/packages):

| 層 | AG Grid 37 | 我們(2026-12-13) |
|---|---|---|
| 結構 | 單一捲動盒;每列一個 row 元素、三條 lane,釘選 lane 每列各自 sticky;列絕對定位 + transform | 2026-12-14 起(BL-011)捲動盒相同:表頭與表身同一個原生捲動盒、表頭黏頂。釘選的黏法不同(2026-12-18,BL-673):左 / 中 / 右各一個面板,左右面板一整塊黏住(每側一個合成圖層),不是每列各自黏;每個面板裡每列一個絕對定位的外層。列位置寫 `top`(37.0.0 的 `suppressRowTransform` 那條路,不是預設的 transform)。兩項的理由與兩面量測見 `data-table.spec.md`「與標竿的差異」「捲動機制」。**捲動盒已對齊;釘選的黏法與列位置是登記的差異** |
| 排程 | 捲動事件只記位置 → rAF 合併 → rAF 內算範圍、`flushSync` 提交列清單 → 新列的次要工作進 60ms 預算、依捲動方向排序的佇列(`misc/animationFrameService.ts#L45-L57`) | 2026-12-14 起捲動事件不提交(`useFlushSync: false`,重畫交給 React 排程);沒有 60ms 預算與方向排序的佇列。修前 react-virtual 在捲動事件裡 `flushSync`,一幀可能好幾次 |
| 每格成本 | 慢格可宣告 `deferRender`:先放骨架,再用 `startTransition` 換上(`ag-grid-react/src/reactUi/cells/cellComp.tsx#L338-L353`) | 每列 6.4–7.8ms(本檔「實測」) |

- **現在就能搬**:一般版面最多渲染 500 列(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/rendering/rowRenderer.ts#L1754-L1766;只套有高度約束的模式)、代理捲軸 `aria-hidden`。
- **結構對齊後**:欄虛擬化,兩側各 200px(`columns/columnViewportService.ts#L150-L152`);`VIRTUAL_THRESHOLD` 要不要拿掉,先查它存在的理由。
- **排程對齊後**:60ms 預算 + 方向排序、捲動事件不提交。
- **每格成本對齊後**:固定 `rowBuffer` 10、`deferRender`、停止捲動判定 150ms(`gridBodyComp/gridBodyScrollFeature.ts#L34`)。每一項都要用本檔同一套閘重量才能定案 —— 固定 10 列被本檔「預掛緩衝」實測推翻過一次,原因正是前兩層沒對齊。2026-12-14 結構對齊後,固定 10 與 150ms 先上(重算公式在新結構上兩面量測反而較差,見上方「預掛緩衝」現況)。排程與 `deferRender` 同日各量一次加 / 不加(規格核對 B-9;CI 參數 `data-table-fast-scroll.mjs --mode=pinned --runs=3 --tick-ms=64 --trace`,同機交錯,每輪 n=3 中位數,負載 4–12;數字原文登記在待辦 BL-011 evidence):
  - **排程**(捲動事件不提交 = `useFlushSync: false`)**採用**,兩輪都改善:中央最長連續空白 117 / 111 → 30 / 24ms(main 24 / 19)、checkerboard 250 / 122 → 64 / 94 次(main 18 / 18)、長工合計 1683 / 1448 → 1275 / 1064ms(main 1561 / 950)、推進幀距 40 / 37 → 32 / 34ms。checkerboard 仍是 main 的 3.6–5.2 倍(閘照舊紅)。60ms 預算與方向排序的佇列沒做(React 排程沒有這兩個接口)。
  - **`deferRender`**(DS 的對應物 = 列殼:先畫輕量殼、停捲後補內容;`data-table.tsx` `SHELL_ENGAGE_DISABLED`)**不採用**:同一輪 中央最長連續空白 151ms(不加 117)、checkerboard 171 次(不加 250)、長工合計 1556ms(不加 1683)、殼幀 5 幀(最多 30 列灰殼、停捲後最慢 117ms 補齊)—— 空白更長、還多出灰殼,checkerboard 的減少抵不過。
- **不搬**:Enterprise 的程式碼、主題參數、AG Grid 自己的 row model 參數(資料邏輯在 TanStack)、動畫時間(吃 motion token)。

### 比值閘的 A/A 修正子與雜訊底(2026-11-16,A28)【AI 推導 2026-11-16】

**為什麼**:快速捲動閘(`scripts/gates/browser/data-table-fast-scroll.mjs`)對參考建置的比值門檻 1.25,底下的跑間雜訊從來沒有在**同一個 job** 裡量過。零執行期改動也紅的實例都是事後才知道:74ac03eb mouse 長工合計 1.32×(3 對 3 完全分開,52ec0b6a commit message)、8dc9faa7 gesture 幀距 1.80×(Q2b 已退回的那一跑)、1ef86547 釘選區 1.38×。

**機制**(閘 + `scripts/lib/fast-scroll-gate-policy.mjs` 的 `aaNoise` / `combineWithAA` / `roundOrderOf`):有 `--ref` 時自動多量一份 `<ref>~aa` —— 同一個目錄、獨立的靜態伺服器與凍結快照;三份建置輪轉(第 i 輪從第 i mod 3 份開始,兩份時與舊的 ABBA 逐位元相同)。**R1d 的判定式不動**(同一個 `refRatioDecision`、同一份 `RATIO_CHECKS`、同樣的趟數、同樣的灰區加量輪數),A/A 只當修正子 —— 但**最終判定不是零代價**:A/A 不乾淨時要求兩份參考都紅,換到的是另一個工作點(同碼誤紅少、真回歸漏抓也多,見下方「代價」表;2026-11-16 覆核二 SF-R4);每一跑都算、都印(log 的「A/A 欄」)、都寫進 `--json`,不受「零執行期差異就跳過」影響 —— 零差異的 PR 正好是最乾淨的 A/A 樣本。

| branch 的 R1d 判定(對 ref) | A/A(`a = |ln(m(ref~aa) / m(ref))|`) | 最終 |
|---|---|---|
| pass / within-noise / needs-more | 任何 | 照 R1d(A/A 照印);加量只由這裡的 needs-more 觸發 |
| fail-cap 且這一項不放寬(中央區最長連續空白超過 1.5×,`capBasis = no-noise-allowance`) | 任何 | fail —— 空白超過上限不看分布,A/A 是分布的量測,也不看(空白另有白幀張數地板:分支要比兩份參考裡較多的那份多出 2 張以上連續白幀,見「中央區最長連續空白:比值 + 白幀張數地板」節) |
| fail-* | 乾淨:`a < ½·ln 1.25`(A/A 比值 0.894–1.118)且兩個方向都不判 fail | fail |
| fail-* | 不乾淨 | 分支對 `ref~aa` 也跑同一個 `refRatioDecision`:**兩份參考都判 fail → fail**;有一份沒判 fail → `aa-noisy`(不指控,照印兩個比值 / p / 每趟數字 / A/A;**是終判,不加量**) |
| fail-* | A/A 那份一趟可用的都沒有,或兩份參考的捲動機制不同(見規則 G-P) | 照 R1d,並印「A/A 量不到」(沒量到不當乾淨,也不當放行理由) |

**加量輪只量 branch 與 ref**(`extraRoundPlan`;A/A 那份只用首輪),有沒有 A/A 加量輪數都一樣。經過(2026-11-16 審查 MF1 / MF2 / MF4 改掉第一版三處:不乾淨時取絕對值會被標籤互換翻轉、A/A 把空白也降成不紅、`aa-noisy` 能加量而吃掉共用預算;反例原樣列進判定表)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。

`½` 沿用 2026-10-07 g9 草稿的 `AA_NOISE_SHARE`。判定表與突變測試(拿掉 A/A、偏差改帶號、不取中位數、½ 改 1、只對 ref 比、不放寬那一項也放寬、`aa-noisy` 改回能加量、加量輪三份都重跑,每一個都讓判定表紅)在 `scripts/tests/lib/test-fast-scroll-gate-policy.mjs`。

**雜訊底怎麼量(只收 CI)**:只收 2026-11-16 新量具之後的 job(之前的逐趟數字量具不同 —— pinned 用頁內合成事件 —— 不能混)。每個 job 每一種跑法,`ref` 與 `ref~aa` 各 3 趟 = 6 趟同一份程式碼(零執行期差異的那一跑 branch 也同碼 = 9 趟);每個 job 內做置換(6 趟取 3 對 3 的 20 種有序分法)得中位數比的虛無分布,各 job 等權合併取 q95;另外直接數「A/A 這一對被 `refRatioDecision` 判 fail 的比例」= 實測誤紅率。本機不收:headless 的 rAF 釘在 16.7ms,幀距類數字在本機無效(meta-patterns M32(g))。

**「11-06 那一次 pinned 幀距 1.26× 是否在雜訊內」三值判定**(pinned 幀距,新量具,K = 已收 job 數):K < 5 → 雜訊底未量,不下結論;K ≥ 5 且 1.26 ≤ q95 → 在雜訊內;K ≥ 5 且以 job 為單位 bootstrap(2,000 次)的 q95 上界 < 1.26 → 超出雜訊;其他 → 未定,累積到 K = 10 再判。限制:1.26 的分子是原生捲動、分母是元件轉發(見下方規則 G-P),A/A 只量得到轉發那條路的散布 —— 這一題只回答「那一次紅,單看數字有沒有可能是雜訊」這個歷史問題,**證明不了也否定不了結構成本**;Q2b 的去留看 G-P + A/A 下的判定。

**實測值(2026-11-16)**:CI 樣本 **K = 0**(本次沒有推送)→ **雜訊底未量,不下結論**。本機功能檢查(**不是雜訊底證據**,只證明 A/A 的接線),兩跑結果不同、都記:**第一跑**同一份建置量三份(branch = main = main~aa;gesture / mouse / pinned 各 3 趟,灰區加量到 4 趟),9 格 A/A 全部乾淨(0.987–1.112×、A/A 用不到 2 種長工全為 0 的 gesture 格印「量不到」);**第二跑**(推 1 拆分驗證:受測 = 推 1 建置、參考 = 45d5543d 兩份,gesture 三跑 + mouse + pinned 共 15 格)8 格乾淨、**7 格不乾淨**(gesture 幀距 0.885 / 1.120、長工 1.387;mouse 三項 0.870 / 0.743 / 0.882;pinned 幀距 1.118 壓在 0.1116 線上;沒有一格被 `refRatioDecision` 判 fail),機器另有負載(load average 5–8)。不乾淨的頻率決定 `aa-noisy` 多常把紅蓋掉,所以兩跑都列;CI 的頻率推送後由 A/A 欄累積。第一跑另有 branch 對 main 1 格誤紅(mouse 長工合計 2.11×、4 對 4 單側 Mann–Whitney p = 0.029,而同一跑 A/A 1.01× 乾淨)。這說明 A/A 抓的是「這一跑參考自己量不準」,抓不到「受測那幾趟剛好偏」—— 它是修正子,不是保證;真正的雜訊底要 CI 上的置換分布。家族誤紅率:每個 job 3 種跑法 × 2–3 項比值,單項 α = 0.05(3 對 3 完全分開恰好 p = 0.05),A/A 欄的實測誤紅率就是它的直接量測,累積後補進本節。

**代價(2026-11-16 覆核二 SF-R4;照實列,不是零代價)**:對數常態雜訊模擬,三份各 3 趟,每格 4,000 次,直接用 `scripts/lib/fast-scroll-gate-policy.mjs`(`refRatioDecision` 單獨 vs 加 `combineWithAA`;覆核二報告的模擬)。「k = 1」是同碼誤紅率,其餘是分支慢 k 倍時的偵測率:

| 指標類 | 雜訊 sd(ln) | k = 1(誤紅)R1d → +A/A | k = 1.3 | k = 1.5 | k = 2 |
|---|---|---|---|---|---|
| 長工合計 / 幀距(`capNeedsNoiseSupport: true`) | 0.1 | 0.5% → 0.1% | 59.4% → 52.0% | 96.2% → 94.5% | 100% → 100% |
| | 0.2 | 2.9% → 1.1% | 33.3% → 22.4% | 62.1% → 51.2% | 95.8% → 93.5% |
| | 0.3 | 4.0% → 1.3% | 22.4% → 12.6% | 39.9% → 27.1% | 76.0% → 66.7% |
| 中央區最長連續空白(只算比值,不含白幀張數地板) | 0.1 | 0.5% → 0.2% | 60.6% → 54.2% | 96.5% → 95.3% | 100% → 100% |
| | 0.2 | 4.1% → 2.6% | 39.6% → 33.9% | 69.5% → 66.2% | 97.9% → 97.8% |
| | 0.3 | 9.8% → 8.5% | 36.8% → 34.5% | 57.6% → 55.7% | 89.8% → 89.3% |

長工 / 幀距那一類在雜訊 sd 0.2 時 1.3× / 1.5× 的偵測率各少 10.9 / 10.9 個百分點、同碼誤紅少 1.8 個百分點;空白(超過上限不看 A/A,只有灰區受影響)少 1–6 個百分點。這是【AI 推導 2026-11-16】的工程判準:接受這個工作點,理由是 R1d 的同碼誤紅在 CI 上已經擋過兩次發版(74ac03eb、1ef86547),而 A/A 不乾淨時「兩份都紅」對標籤互換對稱、不再由量化抽籤決定。推送後用 CI 的 A/A 散布(上面的雜訊底)重算這張表。

**對照組**:A/A 偵測器 = 只對 `<ref>~aa` 那一頁開 CPU 節流(`--aa-throttle=<倍率>`),必須印「A/A 不乾淨」、不准把分支判紅、也不准沒印就放行;偵測力 = 判定表「乾淨 A/A + 1.29× 完全分開 → 照紅」「不乾淨 A/A + 2× 回歸 → 照紅」「A/A 0.80× 不乾淨、分支比兩份參考都慢 → 照紅」(與它的標籤互換列)「空白 1.57× / 1.95× + 不乾淨 A/A → 照紅」;另以 3000 組隨機資料驗「A/A 不會讓不紅變紅」「放寬那一類標籤互換不翻轉」「A/A 不產生、也不吃掉 needs-more」。

### 規則 G-P:釘選欄步驟只比同一種捲動機制(2026-11-16,A25)【AI 推導 2026-11-16】

pinned 跑法(指標停在左釘選欄上捲)在兩種結構裡走的是兩種機制:兩容器結構是**元件轉發**(`makeBindPinnedPanel` 在主執行緒寫 scrollTop),單一捲動盒結構是**瀏覽器原生捲動**(2026-12-13 BL-011 第 2 步起分支就是這一種;main 90891756 仍是轉發)。2026-11-06 擋下 Q2b 的「有釘選欄的表捲動幀距 1.26×」比的就是「原生 vs 轉發」—— 閘自己對空白那項已印「機制不同不比」,卻照比幀距與長工。本機 Tracing(下節)量到這兩種機制的成本形狀完全不同(原生捲動讓合成器多畫幀、主執行緒反而沒變),直接拿幀距比沒有意義。

| 參考 | 受測 | pinned 怎麼比 |
|---|---|---|
| 轉發 | 轉發(兩容器的分支) | 照舊:兩邊指標都在左釘選欄 |
| 轉發 | 原生(Q2b 分支、main 還沒合 Q2b) | 參考那兩份(ref、ref~aa)指標改到中央欄量原生捲動,同一段滾輪序列、同一個刻度;空白 / 長工 / 幀距三項都比;log 印「參考改量原生路徑」 |
| 原生 | 原生(main 合入 Q2b 之後) | 照舊,規則自動不再改任何東西 |
| 原生 | 轉發(例:退回 Q2b 的 PR) | 長工照比;空白與幀距印 `mechanism-differs`,不當通過也不當失敗 |

這不是放寬:門檻 1.25、灰區、1.5 上限、Mann–Whitney / 對數 Welch、加量規則一個都沒動;比的仍是同一個使用者動作在兩份建置裡的結果。機制在開跑前每份建置開一次 story 判(左釘選面板在不在共用捲動盒裡),判定段再逐趟依實際機制複核。參考與 A/A 那份的指標**一起**移(`gpPointerLabels`);A/A 兩份的實際機制不同時 A/A 判「量不到」(`aaMechanismCheck`),不讓一個量錯的 A/A 蓋掉分支的退步。**該比的同機制路徑沒量到 = 儀器失效,紅**(2026-11-16 覆核 SF1):實際量到「參考轉發、受測原生」(G-P 該移指標卻沒移 —— 開跑前判定讀不到時會發生)或機制讀不到 / 各趟不一致時,空白與幀距兩項以「儀器失效」紅,不指控分支、也不默默略過;只有「參考原生、受測轉發」這一側本來沒有同機制路徑,才印 `mechanism-differs` 不判。純函式 `pinnedMechanismPlan` / `pinnedComparable`,判定表在 `scripts/tests/lib/test-fast-scroll-gate-policy.mjs`(含「同機制 1.26× 完全分開仍紅」「G-P 生效後 1.6× 仍紅」)。空白那一項照下一節(比值 + 白幀張數地板)判;pinned 的參考空白在 CI 上是 0 還是幾張白幀**沒有量過**:舊量具(頁內合成事件)結構上不會有空白,新量具(CDP 真滾輪)本機兩容器同碼 9 趟是 17–71ms(不是 0,推 1 拆分驗證那一跑)—— 推送後讀 `datatable-fast-scroll-pinned` artifact 的 `--json`。

### 中央區最長連續空白:比值 + 白幀張數地板(2026-11-16,A25 覆核 MF3 → 覆核二 MF-R1 / SF-R2)【AI 推導 2026-11-16】

**為什麼**(三件事,都是 2026-11-16 審查實測):
1. 比值的分母是 0 就沒有比值。修前閘在這裡印「退回絕對門檻」就略過 —— 全檔沒有任何一行真的拿 `--assert-max-blank-ms` 判過,CI pinned 步驟連這個參數都沒給;參考 0、分支 4000–6000ms 也是「✓ 全過」。CI 舊量具下空白比值 2026-09-29 → 10-14 共 110 次**全是**參考為 0(42 份 job log,出處 `scripts/lib/fast-scroll-gate-policy.mjs` `refRatioDecision` 上方的長註解)—— 這一項在 CI 上從來沒判過(覆核 MF3)。
2. 第一版補上的「參考為 0 → 分支 > 2 個呈現幀距才紅」與「參考 > 0 → 比值,超過 1.5× 不看分布直接紅」合起來不連續:分支的紅線 T(0) = 2 個幀距、T(r) = 1.5r,參考中位數 r 不到 4/3 個幀距時 T(r) < T(0) —— **參考多一張白幀,同一個分支反而紅**;同一份資料(CI 幀距 150ms)ref = 0/0/150、ref~aa = 0/150/150、分支 150/300/300 判綠,兩份標籤互換就判紅(覆核二 MF-R1,覆核二報告實測)。
3. 尺度用「平均」幀距,一張白幀停留的卻是**那一格**的幀距:2026-11-15 兩份 CI job log 30 趟裡 6 趟的單一呈現幀距 > 2 × 該趟平均(例 237 / 88.3ms)—— 一張白幀剛好停在那一格就越線(覆核二 SF-R2)。

**判準**(lib `blankDecision`,參考是不是 0 都走這一條):每一趟另取「**最長連續白幀張數**」(`longestBlankRun(blankSeries)`:連續幾張呈現幀有空白帶,不管每張停多久)。

| 條件 | 判定 |
|---|---|
| 比值規則不判紅(參考中位數 > 0 時同一個 `refRatioDecision` + A/A 修正子;參考中位數 = 0 且分支也 0 → 「兩邊都沒有空白」) | 過 |
| 比值規則判紅(參考中位數 = 0 而分支有空白 = 比值無限大,也算),**而且**分支中位張數 − 參考張數 > 2 | **紅** |
| 比值規則判紅,但分支只比參考多 ≤ 2 張 | 過(`within-floor`:截圖量化的抖動範圍,照印比值與張數) |
| 比值規則判紅,但分支或參考沒有白幀序列 | **紅,以「儀器失效」的名義**(判不了多出幾張;沒量到不當通過) |
| 參考那一項是 0(空白)或沒資料(三項都適用) | 另外照沒有 `--ref` 時同一組絕對門檻判:空白 `--assert-max-blank-ms`(CI mouse / pinned 600ms)、長工 = 單一任務最長(`--assert-max-long-task-ms`,依機器能力放大)、幀距 = 畫面推進的幀距最大;沒給絕對門檻就照實印「這一跑沒有判這一項」 |

**參考張數** = 參考那幾趟的中位張數;A/A 那份(`<ref>~aa`)有量到時取兩份中**較多**的那份 —— A/A 節「兩份都紅才紅」用在地板上:兩份是同一份程式碼,分支沒有比其中一份多出 2 張以上,就分不出是分支還是這一跑的量化抽籤。只看 ref 的地板照樣會被標籤互換翻轉(ref 0/0/0、ref~aa 0/1/1、分支 0/3/3:只看 ref 紅,互換後綠)。A/A 那份量不到、或兩份參考的捲動機制不同 → 只看 ref。參考中位數 0、A/A 那份也 0 時,地板就是「分支中位張數 > 2」= 第一版參考為 0 的判準,單位由「毫秒 ÷ 平均幀距」換成張數。

**「2」的由來與代價**:第一版參考為 0 那一支已經用的「2 張白幀以內是 CI 截圖(約 6 幀/秒)的量化抖動」,延伸到參考很小的那一段(反方向 —— 把參考為 0 收緊到 1 張 —— 與「單張白幀 ≈ 截圖抖動」衝突)。沒有 CI 分支逐趟資料校準過(那 42 份 log 只留了比值的 `no-ref` 那句),推送後由 `--json` 的逐趟數字回頭驗。代價照實:本機 60 幀/秒下多 ≤ 2 張(≤ 33ms)一律不紅;參考 1 張時分支 3 張(3×)也不紅。

**本項的已知盲點(照實保留):這一項管「白幀張數」,防不住持續空白。** 張數不看每張停多久,一張白幀停很久只算 1 張 —— 整片白而且畫面不變時截圖串流不重送相同的幀,持續的白就是「1 張停很久」,跟 CI 截圖慢的「1 張停在長格上」分不開(這是「一張白幀落在最長那一格 → 過」的直接代價)。最終(Q2b)建置本機 pinned 實測分支 127 / 205 / 267ms(前兩趟都是單一張白幀停那麼久,12/17 帶)對 main 22 / 33 / 22ms(9.29×),本項判 `within-floor`;幀距比值也沒抓到(推進幀距 51 對 46ms)。把單位改成「白幀停留時間 ÷ 同一趟正常畫面間隔的 p90」也分不開(2026-11-16 試算,【AI 推導 2026-11-16】):一張白幀落在最長那一格,單位結構上 ≥ 1(CI 2026-11-15 兩份 job log 30 趟只有幀數 / 最長 / 平均,單位上界 1.77–3.79;本機同碼 mouse / pinned 有逐幀資料,實際 1.21–2.78,最長那格多半是開跑前的靜止段),而上面那三趟的單位中位只比兩份參考多 0.997 —— 正常畫面本來就會停 125–436ms,找不到同時成立的門檻。**持續空白改由下一節的 checkerboard 次數判**(與截圖節奏無關);參考為 0 時本項另有絕對門檻(判定表「每趟 1 張白幀但停 4000–6000ms → 地板過、絕對門檻 600ms 紅」)。

**性質與證據**(`scripts/tests/lib/test-fast-scroll-gate-policy.mjs`):
- 參考單調:窮舉量化資料(毫秒 = 張數 × 150ms;參考與 A/A 那份每趟 0–5 張、分支 0–8 張,517,440 組),參考任一趟多 1 張不得由綠變紅 → 0 組;非量化資料(每張停 0.5–3 倍幀距)3,000 組 → 0 組。
- 標籤互換:同一個窮舉,ref / ref~aa 互換紅不紅翻轉 → 0 組。**邊界**:兩份參考中位 ≥ 6 張(CI 900ms 以上的長白)時比值可能落在 1.25–1.5 的灰區,A/A 修正子的對稱只在 A/A 不乾淨時成立,翻轉可能發生(隨機抽到的例:分支 9/2/12、ref 2/3/8、ref~aa 1/8/6);那一段不在本條保證內。
- 一張白幀落在最長那一格(CI 237 / 248 / 226ms,平均幀距 88 / 85 / 84)→ 1 張 → 過(第一版判紅)。
- 對照組:同一套判定表與窮舉在第一版式子上抓得到:標籤互換翻轉 149,538 組、參考變差由綠變紅 11,760 組,判定表 13 列不符;突變「改回舊式子」「拿掉地板」「地板只看 ref」「2 改 3」「沒有白幀序列當成過」「最長連續改成總白幀數」各讓判定表紅。實際把 lib 換回第一版重跑,判定政策測試 40 項不符(A25 覆核二修補報告)。

**同碼誤紅率**(覆核二報告的同碼置換那一套,加上白幀張數:推 1 拆分驗證那一跑,推 1 建置 + 45d5543d 兩份共 9 趟同一份程式碼,分成 分支 3 / 參考 3 / A/A 3 的 1,680 種分法;本機,不是 CI):

| 跑法 | 9 趟最長連續空白(ms)/ 白幀張數 | 第一版式子(無 A/A / 有 A/A) | 現在(無 A/A / 有 A/A) |
|---|---|---|---|
| mouse | 34 / 216 / 33 / 35 / 40 / 54 / 50 / 50 / 18;2 / 3 / 2 / 2 / 2 / 3 / 3 / 3 / 1 | 83(4.9%)/ 76(4.5%) | 0 / 0 |
| pinned | 71 / 31 / 23 / 36 / 44 / 34 / 33 / 33 / 17;1 / 2 / 1 / 2 / 2 / 1 / 2 / 1 / 1 | 1(0.1%)/ 1 | 0 / 0 |
| gesture(三跑各 9 趟) | 0–50;0–2 | 0 / 0 | 0 / 0 |

呼叫端行為以 `--inject-runs` 驗(12 格:參考 0 / 分支 3 張 → 紅、0 / 0 → 綠、0 / 2 張 → 綠、SF-R2 那三趟 → 綠、沒有白幀序列 → 儀器失效紅、1 張停 4000–6000ms → 地板過但絕對門檻紅、A/A 那份 1 張時分支 3 張 → 綠、參考 1 張 / 分支 4 張 → 紅、參考 1 張 / 分支 3 張 → 綠,與沒有 `--ref` 的兩格)。

### 持續空白:追蹤裡有缺圖的合成幀數(2026-11-16,A25 覆核二修補;單位 2026-12-17 改)【AI 推導 2026-11-16】

**為什麼**:上一節的白幀張數只數「連續幾張」,整片白而且不變時截圖串流不重送,持續的白只算 1 張(上一節「已知盲點」)。這一項改數 CDP 追蹤裡 cc 的 `TileBasedLayerImpl::AppendQuads checkerboard`:合成器畫到還沒光柵好的圖塊時,每張合成幀、每個缺圖塊的層記一次(`scripts/lib/cdp-trace-summary.mjs` 的 `counts.checkerboard`)。它記的是合成器實際畫出的每一幀,**與截圖串流的節奏無關**:白得越久、白的層越多,次數越多。**判定用的是「有缺圖的合成幀數」(張),不是事件筆數**(2026-12-17,見下方「單位」)。

**量具**:只在 pinned 步驟、帶 `--ref` 與 `--trace` 時判(CI 的 pinned 步驟本來就帶 `--trace`;拿掉 `--trace` = 這一項整個不判,判定政策測試檢查 ci.yml 那一行)。三份建置(分支、`<ref>`、`<ref>~aa`)各量 `--runs` 趟**另跑的**追蹤趟,與量測趟同一套輪轉 —— Tracing 本身有開銷,追蹤趟不與量空白 / 長工 / 幀距的量測趟混在一起。原始 trace(gzip,一份約 5 MB)與 LayerTree 只留第一輪(診斷),每趟摘要都存;`--json` 多一欄 `traceTrips`(每趟次數、合成幀、機制),`--inject-runs` 吃得回去。

**判準**(lib `checkerboardDecision` = 上一節 `blankDecision` 原樣重用,每趟的比值值與地板單位都是那一趟有缺圖的合成幀數,下表與以下各段寫「次」的地方都是這個數;兩容器與單一直向捲動盒只有一個層會缺圖,張數 = 筆數,校準資料不必重算):

| 條件 | 判定 |
|---|---|
| 比值規則不判紅(同一個 `refRatioDecision` + A/A 修正子;不放寬:`capNeedsNoiseSupport: false`) | 過 |
| 比值規則判紅(參考中位 0 = 比值無限大,也算),**而且**分支中位次數 − max(參考中位, `<ref>~aa` 中位) > 15 | **紅** |
| 比值規則判紅,但只多 ≤ 15 次 | 過(`within-floor`:同碼的跑間散布內,照印次數與比值) |
| 參考或分支一趟可用的追蹤都沒有(追蹤摘要拿不到 / 沒捲動;注入資料沒有 `traceTrips`) | **紅,以「儀器失效」的名義**(沒量到不當 0、不放行) |
| 追蹤趟的實際捲動機制與規則 G-P 不符 / 讀不到 | **紅,儀器失效**(與空白同一套 G-P);參考原生、受測轉發 → 不比 |

A/A 那份量不到或兩份參考機制不同 → 地板只看 ref。

**單位:有缺圖的合成幀數(2026-12-17,BL-011)**【AI 推導 2026-12-17】

- **改法**:`scripts/lib/cdp-trace-summary.mjs` 的 `checkerboardFrames` 把 checkerboard 事件照「包住它的 `LayerTreeHostImpl::CalculateRenderPasses` 區間」歸回合成幀(同一條合成執行緒;沒有被任何區間包住的事件照 4ms 分群),判定讀 `counts.checkerboardFrames`;原本的事件筆數(`counts.checkerboard`)照印在同一行,不進判定。摘要只有舊單位(沒有張數)= 沒量到,以儀器失效的名義紅,不拿舊單位頂替。
- **理由**:閘要保證的是「使用者看得到的白持續多久」。事件是每張幀、每個缺圖的層各一筆;單一捲動盒每列左右各一個黏住圖層,同一張幀常十幾層一起缺,筆數被層數灌大 —— 同一輪 B 258 / 383 / 277 筆,其實是 27 / 32 / 25 張(main 21 / 23 / 19 筆 = 張)。層數是結構的副作用,不是白了多久。
- **兩面對照組**(同機交錯 n=3、CI 同參數、負載 2.5–3.6;「多」= 中位 − max(main, main~aa 中位 23)):

  | 建置 | 有缺圖的合成幀(張) | 舊單位(筆) | 判定 | 表身露白面積×時間(像素,並排) |
  |---|---|---|---|---|
  | main(參考)/ main~aa | 21 / 23 / 19;24 / 23 / 22 | 同左 | — | 30;27 |
  | 單一直向捲動盒(7dd88502) | 22 / 30 / 31 | 同左 | 過(1.43×,灰區分不開) | 154 |
  | 每列黏住 lane、緩衝 10 列 | 27 / 32 / 25 | 258 / 383 / 277 | 過(多 4 張) | 125 |
  | 同上 + 捲動方向 20 列(2026-12-17 到 2026-12-20 的現行) | 31 / 27 / 29 | 340 / 337 / 324 | 過(多 6 張) | 44 |
  | **故意弄壞:緩衝 0 列** | 32 / 40 / 40 | 62 / 68 / 67 | **紅**(1.90×,多 17 張) | 151 |
  | **AG Grid 37 示範頁**(本機用 `ag-grid-react` 37.0.0 建的對照頁,500 列、左右各有釘選欄,其餘照預設;原始碼 https://github.com/ag-grid/ag-grid/tree/release-37.0.0) | 40 / 40 / 40 | 502 / 482 / 482 | **紅**(1.90×,多 17 張) | 395 |

  **這一項的鑑別力有上限,照實記**:一個滾輪刻白一張的型態,張數頂多等於刻數(這個手勢 40 刻 → 40 張),比 main(19–34 張)最多只多 17 張左右,貼著地板 15。另外兩輪同機跑:AG 示範頁 40 / 40 / 40 張對 main 25 / 34 / 23 張,多 15 張,**剛好沒過地板、這一項不紅**(它在「中央區最長連續空白」1100ms 那一項紅,三輪都紅);緩衝 1 列 36 / 39 / 38 張、多 15 張,不紅。所以這一項擋的是「每一幀都缺圖」的持續空白(上限 = 全部合成幀,這個手勢約 120 張),一刻白一張的閃白它只在最壞的情況勉強紅。捲動方向那一側的緩衝有沒有掛,另由 `scripts/gates/browser/data-table-overscan-adaptive-invariant.mjs` A6 直接驗。
- **並排回報、不進判定**:閘的像素分析多量整個表身(左釘選 + 中央 + 右釘選)的露白幀數、最長連續、面積×時間與釘選區露白幀(`bodyBlankFrames` / `bodyBlankLongestMs` / `bodyBlankAreaMs` / `pinnedBlankFrames`)。釘選區一帶算露白 = 整帶 40px 逐點看,拿掉直的分隔線後沒有任何一列有 3 個以上的墨跡點(骨架只剩列分隔線也算有畫)。
- **已知限制**:張數不看面積。捲動方向 20 列那一份看得見的露白面積只有緩衝 10 列的三分之一(44 對 125),張數卻沒有少(29 對 27);單一直向捲動盒面積 154、張數過。面積×時間各輪的中位數:main 27–32、捲動方向 20 列 22–69、緩衝 10 列 101–125、單一直向捲動盒 142–154、緩衝 0–1 列 151–170、AG 示範頁 395–410 —— 拿它當判定,「弄壞」與 AG 都會穩定地紅,但單一直向捲動盒也會紅、現行那份跑間散布跨過 1.5 倍,要先用同碼資料定地板;目前只並排印出來給人對照截圖。

**數次數、不數「次數 ÷ 合成幀」**:持續 T 毫秒的白在 60 幀/秒下就是 T / 16.7 次,次數直接對應「白了多久、幾層」;除以合成幀會把「這一份少畫了幾幀」混進來(Q2b 本機 66–68 幀對參考 76–88 幀),那是幀距那一項的事。同碼資料上兩者分離度相近(Q2b 超出量 ÷ 同碼最大超出量:次數 25 / 10 = 2.5、比例 0.439 / 0.160 = 2.7),比值規則在同碼上誤判紅的分法次數合計 29 種、比例 51 種(下表 5 跑)。

**地板 15 的資料與選法**(本機 headless 軟體光柵、CI 同參數 `--runs=3 --tick-ms=64`;A25 覆核二修補報告的校準跑):每一跑的同碼追蹤趟分成 分支 3 / 參考 3 / A/A 3(1,680 種分法;只有 6 趟時 分支 3 / 參考 3 的 20 種),地板拿掉時比值規則判紅的分法裡「分支中位 − max(參考, A/A)」的最大值 = 不誤紅的最小地板。

| 跑(同碼) | 9 趟次數 | 拿掉地板時比值規則判紅 | 判紅分法裡最大超出 | 地板 15 時紅 |
|---|---|---|---|---|
| 推 1 建置對 1ac039c9 第一跑(兩容器,轉發) | 14 18 14 15 8 15 16 13 15 | 0 / 1,680 | — | 0 |
| 推 1 建置對 1ac039c9 第二跑 | 15 19 20 18 17 15 17 16 12 | 6 / 1,680 | 3 | 0 |
| 最終(Q2b)建置自比第一跑(單一捲動盒,原生) | 47 40 33 41 56 45 45 43 42 | 0 / 1,680 | — | 0 |
| 最終建置自比第二跑 | 45 31 37 52 35 29 36 35 38 | 22 / 1,680 | **10** | 0 |
| 最終那一跑的 main / main~aa(中央欄原生,6 趟) | 10 21 14 16 12 18 | 1 / 20 | 6 | 0 |

最小地板 10;邊際 +5(觀測最大值的一半:10 只出現在 5 跑裡的 1 跑,其餘 3–6,5 跑的最大值低估母體)→ **15**。另一側:最終(Q2b)建置對 1ac039c9 本機 3 對 3 超出 **25**(分支 41 / 44 / 39、main 10 / 21 / 14、main~aa 16 / 12 / 18 —— 同一跑的白幀張數地板判 `within-floor`,這一項判紅);歷來單趟追蹤 19 → 47、17 → 37、13 → 38、12 → 37(超出 20–28)。15 離兩邊各 5 / 10。

**代價與還沒核的**:同碼資料只有本機 5 跑 42 趟、CI 0 趟;CI 的軟體光柵更慢,次數與散布的量級都可能不同 —— **推 1 上 CI 後讀 `datatable-fast-scroll-pinned` artifact 的 `--json`(`traceTrips`,每跑三份各 3 趟),用同一套置換重算再核地板**;地板跟著資料改,不為了讓某一個 PR 綠而調。地板以下的差(≤ 15 次,本機約 0.25 秒的單層白)不紅。性質(判定表):參考單調、ref / ref~aa 標籤互換不翻轉,保證範圍是兩份參考中位 ≤ 30 次 —— 地板一過分支就比兩份都多 16 次以上,比值都 > 1.5、不看 A/A;參考中位 > 30 次時比值可能落進 1.25–1.5 灰區,A/A 修正子的對稱只在 A/A 不乾淨時成立(與空白「中位 ≥ 6 張」同一個邊界)。Q2b 合進 main 之後兩邊都在 30–56 次,正落在這一段,推送後一起看。這一項看的是「有沒有畫到沒光柵好的圖塊」;有 GPU 光柵的真 Chrome 光柵快很多,次數會少很多 —— GPU 下的白片還沒量,這一項的數字只代表無顯卡環境(CI、headless)。

**證據**(`scripts/tests/lib/test-fast-scroll-gate-policy.mjs`):判定表 14 列(Q2b 3 對 3 與單趟 → 紅、三份同碼最壞分法 → 過、邊界兩面、A/A 地板三列、沒資料);同碼置換(上表,地板 15 時 0 / 6,740);隨機 20,000 組性質(翻轉 0、由綠變紅 0;對照組「地板只看 ref」翻轉 3,074);呼叫端 6 格(同碼 → 綠、Q2b 量級 → 紅而且同一組白幀張數判過、**對照組:同一組不帶 `--trace` → 綠**、沒有追蹤資料 → 儀器失效、受測追蹤全部沒量到 → 儀器失效、追蹤趟機制與 G-P 不符 → 儀器失效);3 個 lib 突變(地板放大 10 倍、次數不進地板、A/A 那份不傳)各讓判定表紅;閘本身弄壞兩次(拿掉這一項 → Q2b 量級那格 exit 0;拿掉「追蹤缺 → 儀器失效」→ 兩格 exit 0),還原後全綠。

### CI 證據(2026-11-16,A25 / A28)

- 三個比值步驟都帶 `--json=tmp/datatable-fast-scroll/<跑法>.json`(每趟原始資料、A/A 欄、runner 指紋 —— nproc、CPU 型號、load average、Chromium 版本、單行程;`--inject-runs` 吃得下同一個檔,可原樣重算判定)。gesture / mouse 在 `verify-browser-datatable`,證據在 artifact `datatable-fast-scroll`;pinned 在 `verify-browser-datatable-pinned`(2026-11-16 拆出,見下),證據在 artifact `datatable-fast-scroll-pinned`(都保留 14 天)。
- `--trace=tmp/datatable-fast-scroll/trace-pinned` **只留在 pinned**,而且在那一步**計分**(2026-11-16 A25 覆核二修補起:三份建置含 A/A 各 3 趟,checkerboard 次數判「持續空白」,見上一節;每條執行緒忙碌 / 合成幀 / render pass / quad / EventLatency + 第一輪的 gzip 原始 trace 與 LayerTree 照舊是診斷,並排表同時印進 log)。gesture / mouse 的追蹤只是診斷,每一步多 2 趟,時間讓給 A/A(覆核二 SF-R3)。pinned job 因此重估:期望 ≈ 11.8 分、最壞 ≈ 17.2 分 + 60 秒加量(本機一趟追蹤比一趟量測多 ≈ 4.6 秒,CI 按 10 秒估),仍在 22 分的拆 job 線以下(ci.yml 該 job 檔頭)。
- **pinned 拆成自己的 job**(覆核二 SF-R3):2026-11-15 兩份像素 job log 的時間戳,30 個比值趟仍是雙峰(14 趟 5.4–7.8 秒、16 趟 35.2–37.3 秒;96b63b68 那一跑 17.5 分)。不拆時期望 ≈ 19.7 分、A/A 9 趟 + 追蹤 2 趟 + G-P 開跑前判定 3 次全落慢峰 ≈ 24.2 分、計畫的「p90 + 新增趟數 × 中位趟時 × 1.3」≈ 26.3 分,超過 22 分的拆 job 線;拆完像素 job 期望 ≈ 14.3 分 / 最壞 ≈ 19.4 分,pinned job 期望 ≈ 7.9 分 / 最壞 ≈ 12.5 分。加量帳本的 key 含 job 名,兩個 job 各自一份 60 秒預算。都是估算,推送後讀實際時長回頭驗。
- 感知閘(`scripts/gates/browser/data-table-scroll-perception.mjs`)每次嘗試各存 `<out>/attempt-N/`,父行程寫 `<out>/attempts.json`(每次的擷取幀數、截圖時間戳、缺口分布、最長缺口的位置);最後一次的 `summary.json` 照舊複製回 `<out>/`。兩個 job 原本同名的 artifact 改名為 `datatable-scroll-perception-controls` / `datatable-scroll-perception-dpr1`。
- 兩支 `--selftest`(gesture / pinned)搬到 `verify-browser-datatable-dpr2`(CI 實測兩支合計 188 秒,該 job 8.4 → 約 11.5 分)。
- 追蹤摘要的判定式是 `scripts/lib/cdp-trace-summary.mjs`,判定表 + 三個突變對照組在 `scripts/tests/lib/test-cdp-trace-summary.mjs --selftest`(CI 與快速捲動判定表同一步)。

### dpr1 擷取缺口判定表(2026-11-16,A25)【AI 推導 2026-11-16】

感知閘 5 次都碰到送幀缺口而紅時,父行程多跑一趟**不計分**的追蹤診斷(`<out>/diagnostic/`),看最長缺口那段時間合成器(DrawFrame)與主執行緒在做什麼(`captureGapDiagnosis`):

| 缺口期間合成器 DrawFrame | 缺口期間主執行緒長工 | 判定 | 下一步 |
|---|---|---|---|
| 連續(相鄰間隔 ≤ 2 個 vsync;邊界取 2.5 個 vsync 容幀時間戳 ±1ms 抖動) | 無 | 產品照常出幀,截圖搶不到 CPU = 量具問題 | 先降非主執行緒成本;做完仍缺口 → 單獨一個量具 commit(附追蹤與 B0 同 runner 擷取幀數,其餘覆蓋率守衛不動) |
| 也斷 | 有 | 主執行緒停頓 | 找長工(LoAF 歸因),工程修 |
| 也斷 | 無 | 合成 / 光柵停頓 = 結構成本 | 降成本;降不下來而且真機有感 → 交 user 取捨 |
| 連續 | 有 | 主執行緒忙但合成器照畫(`main-busy-but-drawing`)—— 截圖沒拿到幀不是合成器沒出幀;主執行緒的長工可能搶了截圖的 CPU | 先看長工歸因,再看量具;不單獨當產品結論 |
| 缺口前後 200ms 一張 DrawFrame 都沒有 | — | 儀器沒看到(`no-data`) | 不下結論;這一趟的追蹤無效 |

**缺口怎麼算(2026-12-18,BL-709;2026-12-19 收緊)**【AI 推導 2026-12-18,依同機追蹤;2026-12-19 依規格核對在真實軌跡上的比較收緊】:送幀缺口 = **畫面有動、卻沒被擷取到的那一段時間**,不是所有兩張擷取幀之間的牆鐘時間。相鄰兩個點(輸入起點、輸入期間每一張擷取幀、輸入終點)之間:兩端解碼出來的捲動位置完全相同 → 這一段不算缺口(畫面沒動,沒有東西可擷取);位置有任何差別 → 照這一段的牆鐘時間算(中間動了多久從兩端看不出來,取最長的可能);終點位置讀不到 → 照牆鐘時間。判定用各段的最大值,門檻照下一句不動;牆鐘最長的那一段照舊記在每次嘗試的紀錄裡(`maxActiveWallGapMs`)。理由:截圖串流只在畫面有變化時送幀;手勢輸入每送完一段,瀏覽器要等主執行緒把輸入處理完、出過一幀才回報完成,量具才送下一段 —— 這段等待沒有輸入、畫面不動,自然沒有新幀。舊算法把它算成擷取缺口,而它的長度 = 主執行緒清完積壓的時間:單一捲動盒的重畫排在捲動事件之後,要兩輪主執行緒幀才清完,比三容器(捲動事件裡同步重畫)長一倍,只有它踩到門檻(CI 五次 109–123ms;本機 CPU 降速 2 倍與 4 倍共 44 次嘗試,牆鐘超過門檻的缺口 76 段裡 72 段兩端位置差是 0px)。使用者看得到的部分(內容延遲、殼、空白、整窗跳轉)另有各自的判準,不靠這一項。連續捲動中真的掉幀(缺口兩端位置不同)照牆鐘時間算,照舊作廢。不用位移除以前後的速率去換算時間,也不留位移容許值。換算的那一版(2026-12-18)在缺口蓋住慢的一段而前後比較快時(連發的段尾接段頭、慣性的減速段)算出來比真的掉幀短:兩批真實紀錄上注入「畫面真的在動超過門檻卻沒有幀」各 16070、13076 個,17.9%、18.1% 被判成擷取有效,等於放寬了判定,2026-12-19 撤掉;位移容許 8px 與 0px 在同兩批紀錄上放行的嘗試一樣多(22 份裡 21 份、22 份裡 20 份),8px 多放過 2 個真掉幀,所以不留。代價:等待結束後第一張幀已經帶位移(等待期間主執行緒的工作沒有改變畫面)的嘗試照舊作廢、由閘重試(44 次嘗試裡 3 次)。唯一算法 `scripts/lib/data-table-content-metrics.mjs` `captureMotionGaps`;兩面對照(等待後先到同位置的幀有效;等待後第一張幀已帶位移、等速掉幀、停頓加掉幀、減速段掉幀、連發的段尾接段頭掉幀、慢速尾段位移不到 8px 的掉幀都無效,而且後三種在換算版或 8px 容許版會被判有效)在 `scripts/tests/gates/browser/test-data-table-scroll-perception.mjs`;追蹤與逐次數字 → `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 4-1 與 4-10(上表「連續」邊界取 2.5 個 vsync 的由來也在 4-1)。

不為了讓任何改動過閘而放寬缺口門檻(100ms;dpr2 130ms 的理由寫在 ci.yml 該步)。

### 捲動開始不回主執行緒(2026-12-17,BL-011)【AI 推導 2026-12-17,依同機實測】

**規則**:在有外框(預設)的表格上開始捲動時,合成執行緒自己判得出要捲哪一個盒,不把命中測試丟回主執行緒 —— 追蹤裡 Chromium 的 PostingHitTestToMainThread 事件是 0 筆。

**為什麼**:命中測試一丟回主執行緒,這一次捲動就要等主執行緒手上那件工作做完才能開始。表格捲動時主執行緒正忙著換列(一件數十毫秒),所以每一次捲動開始都多等一件工作的時間;而且開始得晚,累積的滾輪量會一次套上去,畫面一次跳得更遠,來不及畫的格子更多。

**什麼情況會丟回去**(最小頁逐項實測,Chromium 147.0.7727.15,每項 8 次捲動開始;PostingHitTestToMainThread 事件筆數):

| 捲動盒的情況 | 回主執行緒 |
|---|---|
| 一般捲動盒(有底色 / 透明 / 裡面有黏住的格 / 藏捲軸 / 上面蓋一層不接指標的框) | 0 |
| 捲動盒自己有圓角(0.01px 也算) | 8 |
| 外層有圓角,而且用 `overflow: hidden` 或 `overflow: clip` 裁切 | 8 |
| 外層有圓角但不裁切(含 `isolation: isolate`) | 0 |
| 外層方形裁切(`overflow: hidden`,沒有圓角) | 0 |
| 捲動盒用 `clip-path: inset(0 round …)` 取代圓角 | 8 |
| 外層圓角邊框不裁切 + 內層方形裁切 + 上面疊一圈邊框(本節的做法) | 0 |

也就是:捲動盒自己、或任何一層會裁切它的祖先,只要是「圓角 + 裁切」或 `clip-path`,每次捲動開始就回主執行緒一次。Chromium 把圓角 / 路徑裁切做成一層可以被命中的裁切層(`paint_artifact_compositor.cc` `SynthesizedClip::UpdateLayer` 的註解「The clip layer must be hit testable」,[147.0.7727.15](https://chromium.googlesource.com/chromium/src/+/refs/tags/147.0.7727.15/third_party/blink/renderer/platform/graphics/compositing/paint_artifact_compositor.cc));「命中到這一層就回主執行緒」的那個判斷式本節沒有逐字讀到原始碼,依據是上表與下表的兩面實測,不是原始碼。

**量到的差別**(同機交錯、「Roadmap 效能預算」範例、釘選欄跑法 `--mode=pinned --runs=3 --tick-ms=64`,負載 3.6–4.1;「改前」= 本節落地前的單一捲動盒,「基準」= `a7e2d2b10`(DataTable 原始碼與 main 相同);「拿掉圓角」= 只注入 `border-radius: 0`,其餘不動;這是對照實驗,不是落地做法。上表與下表的原始輸出 → `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 2-5):

| | 回主執行緒(40 次捲動開始) | 捲動開始那一下的延遲 中位 / p95(ms) | 輸入延遲 EventLatency 中位 / p95(ms) | 有缺圖的合成幀數 |
|---|---|---|---|---|
| 改前,圓角裁切 | 40 | 103.2 / 151.2 | 78.5 / 133.9 | 36 |
| 改前,拿掉圓角 | 0(那一趟追蹤 37 次捲動開始) | 44.0 / 91.4 | 69.2 / 107.5 | 6 |
| 基準,圓角裁切 | 40 | 20.0 / 41.2 | 32.2 / 70.3 | 24 |
| 基準,拿掉圓角 | 0 | 18.6 / 43.0 | 31.4 / 73.3 | 5 |

基準(三個容器)每次也回主執行緒,但它的主執行緒一件工作比較短,等得少;兩邊「有缺圖的合成幀數」都因為拿掉圓角裁切而降到原來的五分之一上下。**落地做法**(下方「做法」)在定案建置上另一輪同機量到:回主執行緒 0 筆(39 次捲動開始)、捲動開始那一下 35.5 / 83.4ms、輸入延遲 63.9 / 106.5ms、有缺圖的合成幀 3 張(同一輪基準 14.7 / 47.4ms、25.6 / 69.3ms、23 張)—— 與上表不是同一輪,定案建置另含下一節的機制,差距不能全算在圓角上。

**做法**(`data-table.tsx` `dataTableVariants`、`data-table.css` `[data-data-table-outer]::after`):

- 根節點有外框時**不裁切**:只留外框的位置(透明的 border)與圓角底色(只畫到外框內緣),另補 `min-width: 0; min-height: 0`(原本的裁切順帶讓根節點在 flex / grid 父層裡可以被壓得比內容小,拿掉後由這兩個補回)。
- 內容由 body-viewport 做**方形**裁切(`overflow: clip`,不產生捲動盒),裁切範圍 = 根節點的內容盒,與原本只差四個圓角。
- 看得見的外框那一圈改由根節點最上層畫(與根節點焦點框的疊畫同一層):先墊回表格底下原本的底(`--dt-underlay` → `--dt-underlay-tint-color` → `--surface`,與黏住的面板同一套),再畫 `--divider`。內容方形四角壓到外框弧線的那幾個像素被這一圈蓋住。這一圈只由這一層畫一次 —— `--divider` 與深色的 `--surface` 是半透明色,根節點再畫一次會疊深。

**已知限制**:

- `bordered={false}` 沒有外框那一圈可以蓋四角,維持圓角裁切,捲動開始仍回主執行緒一次。這個設定只用在資料量極少、不會溢出的展示型表格(data-table.spec.md「六、外框規則」),不在快速捲動的情境裡。
- 表格外面的容器自己是「圓角 + 裁切」時(使用端把表格放進這樣的卡片、對話框),同樣每次回主執行緒 —— 表格管不到外層;閘紅的時候會把那一層指名出來。
- 四個角的畫法換了(原本是邊框 + 圓角裁切,現在是最上層疊一圈),每個角有 2–3 個像素與原本差 1–8 階(放大才看得出來);底下墊的底只認最近一層不透明底與它上面最近一層 `bg-surface`,與黏住的面板同一個限制(data-table.spec.md「Header」底色那段的已知限制)。

**閘**:`scripts/gates/browser/data-table-scroll-cost.mjs` S0 —— 兩則範例各送 6 格滾輪(每格等捲動位置真的變了才送下一格),追蹤裡 PostingHitTestToMainThread 事件必須 0 筆;滾輪沒捲動、或追蹤裡沒有 6 次捲動開始 = 儀器失效,不當成通過。每一趟另跑對照組(注入「圓角 + `overflow: hidden`」),必須量到回主執行緒,量不到 = 這支閘看不見它要防的事,同樣紅。

### 捲得比重畫快時不多掛(2026-12-17,BL-011)【AI 推導 2026-12-17,依同機實測】

**規則**:捲動中,上一次重畫到這一次重畫之間視窗移動的距離到了「可視高度 + 捲動方向多掛的高度」(多掛 = 上方「預掛緩衝」現況的捲動方向緩衝;2026-12-17 起 20 列,2026-12-20 起 10 列、與基本緩衝相同,這時兩條門檻只差在反向那一側掛不掛),這一次重畫捲動方向那一側只掛基本緩衝、反向那一側不掛。位移降到一個可視高度以內、或停止捲動就恢復;停下的那一次重畫把兩側補回基本緩衝。

**為什麼**:捲動方向多掛的列,要在畫出來的時候還在畫面上才有用。兩次重畫之間視窗已經移動超過「可視高度 + 多掛的高度」時,上一次掛出去的列畫出來時整批已經被捲過去 —— 一列也沒被看到,卻讓每一次重畫要掛的列多七成(下方閘 A7 實跑:掛 49–50 列對 29–30 列),重畫更久、視窗移得更遠、更跟不上。

**細節**(判定是純函式 `components/DataTable/lib/scroll-outrun.ts` `nextScrollOutrun`):

- 進入與退出用不同門檻:進入 = 可視高度 + 多掛的高度,退出 = 不到一個可視高度。同一個門檻會在門檻附近來回切,每切一次列範圍整個重算一次。
- 位置沒變的重畫不算一次位移(圖片載入、別的狀態變動引起的重畫),不進入也不退出。
- 位移的基準是上一次已經提交的重畫;被 React 丟棄的那一次不算。
- 一次大位移也算(跳到某一列、Home / End、點捲軸軌道):那一次本來就整窗換新,少掛的列等慢下來或停下來的那一次重畫補回。
- 進入後捲動方向仍留基本緩衝、不是一列都不掛【AI 推導,沒有另外量】:掛的列少了,重畫變短,兩次重畫之間的位移跟著變短;一列都不掛時,剛好在進入門檻的速度下位移會掉到退出門檻以下,同一個速度在兩種狀態之間來回。

**標竿怎麼做**:AG Grid 37 與 MUI X 的列緩衝都是固定值,文件沒有依捲動速度增減的設定 —— AG Grid「The `rowBuffer` property sets the number of rows the grid renders outside of the viewable area. The default is 10.」(https://www.ag-grid.com/javascript-data-grid/scrolling-performance/);MUI X `rowBufferPx`「Row region in pixels to render before/after the viewport」預設 150(https://mui.com/x/api/data-grid/data-grid/)。本節是自有做法,依據是同機兩面量測,不是標竿。

**量到的差別**(同機交錯、「Roadmap 效能預算」範例、滑鼠滾輪快捲 `data-table-fast-scroll.mjs --mode=mouse --runs=3` 的中位數;沒有 → 有):主執行緒長工合計 1053 → 814ms、最長一件 136–167 → 88–105ms、輸入延遲中位 206.5 → 152.4ms、畫面推進的幀距平均 65 → 54ms;表身露白面積×時間 118 → 138ms(各趟 107–129 對 127–139)。釘選欄上滾輪與連續手勢兩種跑法,兩次重畫之間的位移到不了門檻,這個狀態不啟動。原始數字 → `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 2-2。

**已知限制**:

- 滑鼠滾輪快捲的長工合計與推進幀距,有了本節仍比參考建置多:本機五輪同機量測,長工合計比值 1.41–1.74、推進幀距比值 1.25–1.58,其中四輪有地板閘的判定:長工合計四輪都紅,推進幀距三輪紅、一輪(1.25 倍)剛好通過(紅 = 落在下方「標竿與目標」保留的地板灰區而且分得開,或超過硬上限);根因與兩面實驗 → 同檔 2-3。2026-12-18(BL-709、BL-673 之後):雲端 CI 讀回這一格是紅的(合回第 45 輪);參考建置是三容器舊結構時,這兩項的上限改成 1.6 倍(下方「標竿與目標」的「結構換代時的地板」),交件建置同機 n=3 長工合計 1.17 倍、推進幀距 1.33 倍,在線內(同檔 4-4)。
- 進入後反向那一側不掛:這時立刻反向捲,反向那一側第一次重畫之前沒有緩衝列(反向的那一次重畫位移不到一個可視高度,當次退出並補回)。反向留基本緩衝的版本同機量過,長工合計較多(898 對 850ms),所以不留。

**閘**:判定表 `scripts/tests/test-data-table-scroll-outrun.mjs`(門檻附近來回、位置沒變的重畫、停捲這類序列;四個改壞的版本每個都要被抓到;另驗 `data-table.tsx` 真的照這支判定接線)。瀏覽器 `scripts/gates/browser/data-table-overscan-adaptive-invariant.mjs` A7:位移由閘一步一步給、每一步等那一次重畫提交當下讀;快的一面每一步都先等表格回報停住(`outrun` 回到 0)再給,另每次實跑一趟「每次重畫多等 400ms」(2026-12-19,BL-507 A7:原本上一步的重畫一提交就給下一步,下一節的「先不畫」成不成立要看重畫花多久,機器慢時那一步讀到的是判定停住才交出去的那一次 —— 捲動方向只多掛 2 列、可視範圍都掛著,照設計、不是露白 —— 雲端 CI 在表格零改動的 commit 上紅過) —— 每步不到一個可視高度時每一步都不得進入,從停住出發、每步超過進入門檻時每一步都必須進入,兩面都另驗實際掛著的列數與回報的對得上;對照組(慢重畫 + 不等停住)每次都必須紅。2026-12-17 實跑:本節的建置全過;在沒有這個機制的建置上紅 5 條。

### 重畫落地時整批在畫面外就先不畫(2026-12-19,BL-709)【AI 推導 2026-12-19,依同機實測】

- **規則**:單一捲動盒的捲動在合成執行緒上自己走、不等主執行緒;機器跟不上時(CPU 降速 8 倍,一次整窗重畫的長工 450–870ms),照每一筆捲動位置重畫出來的列落地時已經整批被捲過去 —— 畫了看不到,還讓停下來之後看得到的那一次排到最後。所以虛擬化器收捲動位置的那一步(`data-table.tsx` `observeRowOffset`)在四件事都成立時先把這一筆位置留著、不交給虛擬化器(`lib/scroll-outrun.ts` `redrawLandsOffscreen`):(1) 在捲動中、不是拖曳列、虛擬化器沒有在等自己寫入的位置讀回;(2) 畫面上已經沒有掛著的列(目前位置離上一次已提交重畫的位置 ≥ 可視高度 + 那一次在可視範圍外掛的高度)—— 畫面上還有列時一律照常畫;「上一次已提交重畫的位置」記的是那一次 render 的列照哪個位置算的(`drawnRowsOffsetPx`):正在先不畫時列範圍沒變,表格因為別的原因重跑也不改它(記成捲動盒當下的位置,下一筆就被判成畫面上還有列而放掉),補輕量列的下一拍在這段期間也不跑(掛著的列整批在畫面外);(3) 這一次畫了也看不到(最近 100ms 的捲動速率 × 這一次重畫的時間 ≥ 可視高度 + 捲動方向會掛的高度;這一次重畫的時間 = 每列重畫時間 × 這一次要畫的列數(可視範圍 + 捲動方向會掛的),每列重畫時間取最近兩次實測(那一次的時間 ÷ 新畫的列數)的小者 —— 各次新畫的列數不同,不折算會拿只新畫十來列的那一次當整窗的時間;沒量過重畫時間就不猜、照常畫;每一筆位置的時間取這一個畫面更新的時間(`document.timeline.currentTime`)、不取處理當下的時間 —— 主執行緒被佔住時處理會晚幾百 ms,拿它算速率會把還在快捲判成慢下來);(4) 還沒連續留超過 `REDRAW_HOLD_PROBE`(3)倍的重畫時間(到了就照常畫一次、順便重量)。任一件不成立,當場交出最新位置(沒有緩衝:試過「已經在先不畫時第 (3) 件要連續兩筆不成立才交」,兩面量不到差別、只多等一筆,沒有留 → 證據檔 4-11)。**停住時**:上一個畫面更新之後沒有再收到新位置、而且已經超過這一段捲動裡位置回報最短間隔的 1.5 倍(夾在 16–150ms),就交出留著的那一筆;這一次重畫只畫可視範圍加捲動方向 `SLOW_SCROLL_MAX_ENTERING_ROWS` 列、反向不掛(它不當成重畫時間的樣本),其餘緩衝下一次重畫補;虛擬化器自己的停捲回報(最後一筆捲動事件後 150ms)一律交出去。
- **代價與限制**:預估錯的時候,最多多等 3 倍重畫時間才補畫;突然停下時,內容到位比照常多等一次停住判定(最久 150ms);先不畫的期間虛擬化器手上的位置與掛著的列停在上一次交出去的那一筆。**標竿怎麼做**:AG Grid 37 的捲動事件只記位置,重畫排在下一個畫面更新、每幀 60ms 預算分批做(https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts#L320-L338 、https://github.com/ag-grid/ag-grid/blob/release-37.0.0/packages/ag-grid-community/src/misc/animationFrameService.ts#L136-L195 ;摘錄在 `governance/planning/2026-12-13-bl011-ag-grid-benchmark-research.md`「4.2 AG Grid 37 React 從捲動到畫面的管線」第 1、2 點)—— 它是分批畫,本節是整批先不畫,做法是自有的。**數字與檢查**:連續手勢每秒 6000px、同機交錯各 3 趟、兩輪,對現行版(三容器)的倍數(主執行緒長工合計 / 畫面推進的幀距平均):降速 8 倍 修前 1.72–1.75 / 1.51–1.55 倍 → 修後 1.01–1.15 / 0.93–0.96 倍;降速 6 倍 1.14–1.18 / 1.09–1.14 倍 → 0.61 / 0.76–0.79 倍;降速 4 倍 1.10–1.14 / 1.10–1.11 倍 → 0.96 / 0.92–0.95 倍(各兩輪的範圍;修前 = 還沒有這一節的單一捲動盒;各實驗版、沒效的做法與其餘跑法 → 證據檔 4-11)。判定表、兩面對照與接線逐字比對:`scripts/tests/test-data-table-scroll-outrun.mjs`;對現行版的下限由 `scripts/gates/browser/data-table-fast-scroll.mjs` 連續手勢那一步守(1.25 倍,結構換代的 1.6 倍例外只限滑鼠滾輪快捲那一格,不含連續手勢)。

### 標竿與目標(2026-12-17,BL-011)

user 2026-12-17:「不要畫地自限覺得不比現在差就好應該要精益求精最佳化，但也不是永無止盡地最佳化而是拿世界級的相關產品作為標竿？我們原本的表格應該不是標竿吧？」(待辦 BL-011 來源第 14 筆)。以下的目標定義、判定與停止條件是【AI 推導 2026-12-17,依上句】。

- **地板**:上方「比值閘的 A/A 修正子與雜訊底」對參考建置(main)的比值上限照舊(灰區 1.25、硬上限 1.5),由 `scripts/gates/browser/data-table-fast-scroll.mjs` 在 CI 判。地板只保證不比原本的表格差,不是目標。 **結構換代時的地板(2026-12-18,BL-709)**【AI 推導 2026-12-18:1.6 是 AI 從 user 看過的讀數取整】:參考建置是三容器舊結構、受測是單一捲動盒時(每一趟開範例時量釘選面板在不在共用捲動盒裡,與規則 G-P 讀同一個值),滑鼠滾輪快捲的主執行緒長工合計與畫面推進幀距,這兩項的灰區線與硬上限都改成 1.6 倍:不超過就過,超過照原本超過硬上限的規則判(分得開才紅、分不開先加量)。依據:user 2026-12-18 選了單一捲動盒結構(待辦 BL-507 來源第 3 筆「選b」,題目寫明「出貨 B 版(接受上面的代價,1.5 倍的線由您放寬)」),題目列出的代價就是這兩項 —— 2026-12-17 五輪 1.23–1.43 倍、2026-12-18 放上整合分支後 1.55 / 1.59 倍;上限取看過的最大讀數進位。其餘跑法、其餘指標(空白、持續空白)、兩邊同結構(單一捲動盒合進 main 之後分支對 main)、結構讀不到或各趟不一致,一律照灰區 1.25、硬上限 1.5。判定是純函式 `scripts/lib/fast-scroll-gate-policy.mjs` `ratioLimitsFor`,判定表與六個改壞的版本在 `scripts/tests/lib/test-fast-scroll-gate-policy.mjs`「結構換代」。
- **目標**:每一項的目標 = 標竿頁與 main 兩者同一項較好的值(標竿較好的追標竿,main 較好的守 main)。標竿頁 = AG Grid Community 37.0.0(https://github.com/ag-grid/ag-grid/tree/release-37.0.0)的示範頁。五項:表身露白面積×時間、有缺圖的合成幀數、中央區最長連續空白、輸入延遲(EventLatency 中位數)、釘選區閃白張數;三種跑法:釘選欄上滾輪(64ms 一格)、連續手勢(6,000px/s)、滑鼠滾輪快捲。
- **達標判定**:受測值 ≤ 目標 + 解析度就算達標。解析度 = 這一項的最小單位(張數 1 張、時間一個影格 16.7ms)與「同一份參考建置同一輪跑兩次的差」兩者較大的 —— 比這更小的差量不出來。受測值沒量到、或標竿全部沒量到 = 沒量到,不算達標。
- **停止條件**:每項到達目標就停;到不了的寫明根因與加 / 不加的兩面實驗,當已知取捨,不無限續做。
- **根因查到哪裡算夠(2026-12-20,BL-011)**【協調者建議、user 採納,不是 user 自己寫的句子】:user 2026-12-20 回協調者的提案:「「要不要把表格效能的終點線定成「同一台機器上跟 AG Grid 37 示範頁每一項打平或更好就收,r5 之後沒打平的寫成已知取捨給您看、不再自動開新一輪」?」你看目標怎麼定義最好，照你建議」(待辦 BL-011 來源第 15 筆;句中的示範頁 = 上方「目標」那一條的標竿頁,https://github.com/ag-grid/ag-grid/tree/release-37.0.0)。目標、達標判定、停止條件照上面三條不另立;上一條的「寫明根因與加 / 不加的兩面實驗」做到兩件就算夠 ——(1)還沒達標的每一格(以最後一輪建置同機交錯量的那一次為準;貼線的照「達標判定」的解析度判,不因雜訊多做)做**函式級歸因**:不降速、取樣整段捲動、用不壓縮或帶 source map 的建置按函式名比,量具自己花的(閘注入頁面的列查詢)分開列、不算進產品的總工作差;(2)對佔最多的那一處做**只改一處的探針建置**,同機交錯兩面量總工作、輸入延遲、中央區最長連續空白、表身露白面積、有缺圖的合成幀:探針有改善、而且沒讓同一張表其他格變差 → 收進來,否則那一格寫成已知取捨(根因落在哪個函式、探針改了什麼、兩面數字)寫進下方「2026-12-20 結果」那張表的「根因與兩面實驗」欄;一支探針同時動到幾格就幾格一起判。做完這兩件,這一輪效能工作就收:之後的效能核對只判「這幾格照上面做完沒」與「有沒有讓已達標的格變差」,不再找新的效能缺口、不再要求更深一層的歸因;新冒出的效能發現只有「讓已達標的格變差」算必修,其餘交收尾決策頁給 user 看(已知取捨那幾格也在那一頁,附數字)。
- **目標判定不進 CI,進 CI 的是判定本身**:CI 的參考建置是 main,合併之後受測的就是 main 自己,只能守地板;標竿頁不在本 repo 的相依裡。判定是純函式 `scripts/lib/scroll-benchmark-target.mjs`,它的判定表 `scripts/tests/lib/test-scroll-benchmark-target.mjs`(五個改壞的版本每個都要被抓到)進 CI;出表工具 `scripts/tools/data-table-benchmark-table.mjs`(`--assert`:有未達標或沒量到就失敗)在本機同機交錯量四份建置時用。

**2026-12-18 結果**(面板 BL-673 之後,同機交錯 n=3;四組對照表與每項數值 → `governance/planning/2026-12-17-bl011-scroll-performance-evidence.md` 4-4,2026-12-17 的五輪在同檔 2-8、2-10)15 格達標 9 格,那時沒到的 6 格的表原文搬到同檔 4-18。**2026-12-20 結果(r5,最後一輪效能輪;照上方「根因查到哪裡算夠」做)**【AI 量測 2026-12-20,同機交錯】:建置 = main `2f991b841`、r5(整合分支 `e203c5f51`,本輪產品程式沒有改)、兩支只改一處的探針建置、標竿頁(AG Grid Community 37.0.0 自建 `pin500`,https://github.com/ag-grid/ag-grid/tree/release-37.0.0);量具 = `scripts/gates/browser/data-table-fast-scroll.mjs`(CI 那三個指令原樣)、出表 = `scripts/tools/data-table-benchmark-table.mjs`;每份建置 3 趟追蹤(原始讀數 → 同檔 4-18)。15 格達標 11 格(規格核對者同日兩輪是 12 格;差的一格是下表「連續手勢 / 有缺圖的合成幀」,核對者 2、1 張、這一輪 10 張);2026-12-18 那張表的「滑鼠滾輪快捲 / 表身露白面積」這一輪 49.6ms 對 main 137.1ms,已達標、移出。**「滑鼠滾輪快捲 / 輸入延遲」照輪替重量判達標、移出**(同檔 4-19):這種跑法與連續手勢的追蹤趟原本照建置固定先後錄,r5 總是排在 main 之後第 2 位,那三趟 126.0 / 112.9 / 89.4ms;把 r4 交件版(`54b22b175`,表格程式與 r5 相同、少了別包後來對頭像與列項目的改動)、r5、探針 T 輪流排在 main 之後第 2、3、4 位各錄一趟,r5 66.4 / 52.7 / 63.4ms(中位 63.4,三趟都 ≤ 目標 69.3ms;標竿頁沒有一起輪替,目標仍取固定先後那次它排第 5 位的讀數),r4 124.6 / 52.5 / 48.7ms、探針 T 51.5 / 83.3 / 133.6ms —— 三份分不開;排第 2 位的三趟 r4 124.6、探針 T 133.6ms 慢,r5 那一趟 52.7ms 不慢(等主執行緒那一段 16.1ms,4-18 同一個位置是 60.0ms);滾輪事件等主執行緒那一段三趟中位 r5 21.2、r4 16.4、探針 T 16.3ms。所以固定先後那份資料裡 r5 的 112.9ms、那一段 60.0ms 與「探針 T 少約 60ms」不能只歸給先後,先後與兩次量測之間的機器狀態都可能;別包的改動可以排除(r4 沒有那些改動,排第 2 位一樣慢)。探針 T 輪替後沒有量到這個好處,只讓釘選區閃白變多,依「根因查到哪裡算夠」第 (2) 點不收,不列成取捨。**主執行緒總工作比 main 多的組成**(不降速、整段捲動取樣、不壓縮帶 source map 的兩份建置按函式名比,3 對 3):連續手勢約 +240ms、釘選欄上滾輪約 +340ms,其中**量具自己的列查詢**(閘注入頁面的 `centerQ` / `centerRowList` 呼叫 `querySelectorAll`;單一捲動盒裡每列三段都在盒內、掃的節點多)佔 +44 / +61ms,**是量具成本、不是產品成本**,不算進產品差;產品差 = React 重畫(`beginWork` 自身 +67ms,每次提交多比對每列外殼 `div[data-index]` 約 29 個、骨架線約 13 條,style 物件每次換新、值沒變)+ 提交階段(釘選欄上滾輪 +108ms,最大的單一函式是頭像疊放量寬 `measureStackAvailablePx` +41ms)+ 瀏覽器渲染流程(+39 / +103ms;畫內容的合成圖層 3 → 12 層、每幀 quad 約 42 → 85)+ JS 讀版面引發的樣式與版面重算(+20 / +48ms);滑鼠滾輪快捲 r5 的總工作反而比 main 少(非閒置 930–1,084 對 1,115–1,218ms)。兩支探針(各只改一處,都不提交):**探針 T** = 虛擬捲動套件在 `useFlushSync: false` 時那一支 `rerender()` 改成 `React.startTransition(rerender)`(捲動引發的重畫可分段讓出主執行緒);**探針 A** = 消融,頭像疊放完全不量寬(看這支函式成本歸零時最多好多少;頭像顆數會固定,只量不出貨)。沒到的 3 列(4 格):

| 跑法 / 項目 | 現值 | 目標(取自) | 根因與兩面實驗(細節同檔 4-18、4-14、4-4) |
|---|---|---|---|
| 釘選欄上滾輪 / 輸入延遲 | 58.0ms(各趟 65.8 / 55.5 / 58.0;規格核對者同日 51.3ms) | 29.4ms(標竿頁;main 45.8ms、A/A 60.3ms) | **根因(BL-709 (b))**:這一項是所有輸入事件延遲的中位數,約四成是 `MOUSE_WHEEL`。r5 捲動盒到 window 一路上的 wheel 監聽全是被動的(只有 React 根節點的),捲動由合成器做,事件改成「對齊下一幀、非阻擋」送進主執行緒,排在排程器裡不分段的重畫 + 提交後面(捲動引發的更新是連續輸入優先級,React 18 走 `renderRootSync` 不讓出):事件等主執行緒那一段 r5 37.6ms、main 5.9 / 11.6ms(main 的釘選面板有非被動 wheel 監聽,事件當場派送)。使用者看得到的捲動(`FIRST_GESTURE_SCROLL_UPDATE`)r5 65.2ms、main 67.5 / 63.6ms,沒有比較慢。標竿頁主執行緒一窗只忙 635–684ms(r5 2,621–2,747ms),事件從產生到瀏覽器收到那一段 10ms(r5 43.5ms)。**兩面**:探針 T 把等主執行緒那一段 37.6 → 12.1ms,總延遲卻 66.4ms(各趟 66.4 / 83.3 / 62.6,前段 43.5 → 57.8ms),而且釘選區閃白 4 → 7 張(三趟都多),不採用;探針 A 59.8ms,沒有差。已知取捨(BL-709 ③ 的 10 列與 4-17 的重量讀數照舊) |
| 釘選欄上滾輪、滑鼠滾輪快捲 / 釘選區閃白 | 4 張(各趟 4 / 4 / 9)、3 張(各趟 3 / 6 / 2 / 5 / 2) | 0 張(main) | main 的釘選欄是獨立容器,位置由主執行緒在重畫時寫,不會比內容先到;單一捲動盒的釘選面板跟表身一起由合成器捲,新列還沒提交時一起露出底(函式級:新列要等排程器裡那段重畫 + 提交跑完才上畫面,組成同上方「主執行緒總工作比 main 多的組成」)。面板前 25 張、11 張 —— 每列各自黏住多出來的那一份已經拿掉。要回到 0 只有把釘選區移出合成器捲動的盒子(user 沒有選的結構)。**兩面**:探針 T 7 張(7 / 6 / 12)、3 張(3 / 4 / 2 / 2 / 3)—— 分段之後提交更晚,釘選欄上滾輪變多;探針 A 5 張、4 張,沒有差。已知取捨。標竿頁 37 張、34 張 |
| 連續手勢 / 有缺圖的合成幀 | 10 張(各趟 9 / 11 / 10;規格核對者同日兩輪 2、1 張;2026-12-19 改兩處畫法後同機 16 趟中位 3 張) | 0 張(標竿頁,各趟 0 / 0 / 12;main 11 張) | **兩面(2026-12-20)**:探針 T 4 張(2 / 12 / 4)、探針 A 23 張(3 / 23 / 26),都沒到 0(這一格的追蹤趟也照建置固定先後錄、r5 排 main 之後第 2 位;滑鼠滾輪那一格輪替重量時,同一份程式排第 2 位的一趟可以慢一倍(r4 124.6 對 48.7 / 52.5ms),是先後還是機器狀態分不開;這一格沒有輪替重量,探針與 r5 的差可能也含這兩種影響),探針 T 又讓上面釘選區閃白那一格變差;已知取捨。函式級:主執行緒整趟是滿的(r5 1,167–1,199ms / 窗,標竿頁 395–464ms),組成同上方;畫內容的合成圖層 r5 12 層、main 3 層。這一項數的是合成器回報「有圖層還沒畫好」的畫面,像素量到的表身露白是 0。**2026-12-19 根因與兩面實驗**(同檔 4-14):缺的是每塊磚畫得慢的那幾層 —— 骨架底的漸層(約 1.2ms / 塊)與列區釘選面板的同色漸層(約 2ms / 塊)。兩處換畫法(SVG 虛線、鋪滿的內陰影;每一處都做了只換畫法的注入對照)之後,同機 16 趟的中位 17 → 3 張(另一輪 8 趟 4 → 2 張;標竿頁 0 張),降速 8 倍、處理器沒被搶的趟是 0 張。還沒到 0 的根因:這則範例不降速時主執行緒整趟是滿的(1,060–1,190ms / 窗約 1,180ms;標竿頁 318–460ms),一趟只交得出 14–38 次畫面更新(標竿頁 51–60 次,幾乎每一幀都交),每次更新把「骨架換成列」的磚重畫(一趟 680–1,270 件光柵工作;標竿頁每列各自一個圖層,主捲動層只有 24–40 件),光柵執行緒一被拖慢就缺圖。試過不採:每列各自一個合成圖層(15 / 18 / 35 → 7 / 9 / 18 張,到不了 0)。處理器被別的程式搶走時,標竿頁同樣量到 12 / 13 / 23 張 |

### 標竿量測的有效樣本

快速捲動檢查和效能報表共用預設距離 6000px，指定 `--gesture-px` 時採用該次記錄的距離。報表沿用檢查的逐趟判定，排除無效樣本。受測版、任一指定標竿或已啟用的同版重測若沒有有效截圖樣本，該跑法的五項均列為沒量到。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `data-table-known-defects.spec.md`
- `data-table.spec.md`
