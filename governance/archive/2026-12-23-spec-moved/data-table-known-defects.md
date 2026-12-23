# data-table-known-defects.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/DataTable/data-table-known-defects.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔頭說明(2026-12-23 整理前)

規則留在 `data-table-known-defects.spec.md`「DataTable 兩容器架構的捲軸稽核與已知缺陷登記(獨立 SSOT)」。

> **先看這句**:2026-12-14 起表頭與表身在同一個原生捲動盒裡(`packages/design-system/src/components/DataTable/data-table.spec.md`「三、三區域架構」),沒有程式同步捲動。下面凡提到「兩個容器」、轉發、導回、讓位補償的,都是那之前的紀錄,不是現行做法。

> **`data-table-known-defects.spec.md` 是 DataTable 缺陷登記的獨立 SSOT**(2026-09-27 從 `data-table.spec.md` 抽出「六之二之零、2026-09-05 捲軸專項稽核」與「六之二之一、兩容器架構的已知缺陷清單(2026-09-03 對抗式稽核)」兩節,避免單一 spec 超過 800 行硬上限(1016 行,待辦總帳 N19 / OE9);內容零改動,只加`data-table-known-defects.spec.md`頭、檔尾指標,與回指 `data-table.spec.md` 節名的路徑;2026-12-04 同理再搬「列重排的鍵盤與單指標路徑」一段)。三區域架構 / 六之二 Column 寬度 API + 不變條件 (1)–(9) / 捲軸 canonical 仍住 `packages/design-system/src/components/DataTable/data-table.spec.md`;捲動效能住 `packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md`。**缺陷表是登記,不是規格**:每列「狀態」欄是唯一 truth,「已修 / 不修 / 登記待補」一律改這裡,不在 `data-table.spec.md` 重述。`data-table-known-defects.spec.md`內凡寫「`data-table.spec.md`第六節」「第七節」「不變條件 (n)」「上一段 I11b / I12」者,都指 `packages/design-system/src/components/DataTable/data-table.spec.md` 的對應段(六之二「Column 寬度 API + 不變條件」與緊接其後的 I11 / I11b / I12 機械閘段、七「Column Type」、三「三區域架構」)。
>
> **`data-table-known-defects.spec.md`文字的修訂沿革**(γ / H / M / N 列依原始碼校正前的原句、B / I / T 列的舊狀態與舊計數、T 列的校正紀錄、拖曳播報那條 2026-10-21 前的待補缺口)逐字住 `ds-canonical/skills/design-system-audit/references/historical-bugs.md`「規格搬出的經過原文」段。
>
> **Layout Family**:同 `data-table.spec.md`(composite / multi-section);`data-table-known-defects.spec.md`不另立 family(sub-spec,Dim 16 豁免)。

## 2026-09-05 捲軸專項稽核四條(α–δ)與評估後不改的三條

規則留在 `data-table-known-defects.spec.md`「六之二之零、2026-09-05 捲軸專項稽核」。

上一輪的缺陷清單是**結構**盤點;這一輪只盤**捲軸**,而且是逐條跟 v33.3.2 對照。
19 條捲軸補丁的判定:**同款 9 / 半款 1 / v33 結構上用不到 6 / 我們自創 2 / 兩邊都沒解 1**。
其中四條是「程式碼在那裡、但實際上沒有作用」,已全部修掉:

| | 問題(白話) | 根因 | 修法 | 實測 |
|---|---|---|---|---|
| **α** | **游標放在釘選欄上滾輪,表格完全不動** —— 而釘選欄正是視線落點(SKU / 名稱 / ⋮) | 左右面板是 `overflow:hidden`,滾輪事件在它們身上什麼都不會發生,直接冒泡出去 | 原生監聽轉發到 center body。**必須原生不能用 React 的 `onWheel`** —— React 17 起把 `onWheel` 以 passive 註冊([release notes](https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html)「Keep onTouchStart, onTouchMove, and onWheel passive」),合成事件裡 `preventDefault()` 不生效。center 自己也捲不動時不吃事件,讓它冒泡給頁面。**對照 v33.3.2** [`gridBodyCtrl.ts#L361-L411`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyCtrl.ts#L361-L411):它也在釘選容器上掛 wheel,但只轉橫向(`shiftKey \|\| \|dx\| > \|dy\|` 視為橫向、`scrollBy({ left: deltaX \|\| deltaY })`),垂直靠結構(釘選欄與中間同一個垂直捲動容器);我們三區各自捲,兩軸都轉,Shift+滾輪同樣解讀為橫向(2026-09-05 稽核補齊) | 修前 `wheel(0,180)` → center `scrollTop` = **0**;修後 = **180**。center 無垂直溢出的那張表維持 0(正確) |
| **β** | **我 2026-09-04 加的裝飾軌道畫在真捲軸上方 11px,而且一捲就跟著跑掉** | 掛在釘選面板**裡面**:(a) `absolute; bottom:0` 解析到 **padding box**,而讓位用的 border 在 padding box 外面;(b) 面板即使 `overflow:hidden` 仍是捲動盒,絕對定位子元素屬於可捲內容 | 搬到凍結邊界線所在的那一層(外層 wrapper:不裁切、不捲動),位置用同一組 `--table-pinned-left-w` / `--table-pinned-right-w` | 修前軌道 y **773.2**、真捲軸帶 784.2–795.2,捲 150px 後軌道跑到 623.2;修後軌道 **784.2–795.2**,捲動後不動 |
| **γ** | **防回彈的守衛從寫下那天起就沒生效過** | 用 boolean 旗標 + `queueMicrotask` 解鎖 —— scroll 事件在「更新畫面」那一步派發,**一定晚於 microtask checkpoint**,事件到達時旗標早就放掉了 | v33.3.2 是「來源所有權 + 150ms 計時器」([`gridBodyScrollFeature.ts`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyScrollFeature.ts) #L41-L42、#L64、#L205-L214、#L224-L241:第一個捲動的容器成為 `lastScrollSource`,其他容器的事件在持有期間丟掉,`setScrollLeftForAllContainersExceptCurrent` 寫所有容器但跳過持有者,停捲 150ms 後釋放)。**我們刻意不用計時器**:記「寫進去之後的實際值」,事件值相同才吞 —— 同步剛結束使用者立刻捲次要區也即時被接受,且與時間無關不會早放晚放;紀錄不論吞不吞都消費掉,不留過期記號。 | 五條時序全綠:正向同步 / 反向導回 / 同步後緊接使用者捲動 / header 導回 / 捲到最右不回彈 |
| **δ**(同日撤回) | 早上以為「縱軸量測把 body 自己的 border 算成捲軸高」是 bug | **誤判**:縱軸不變式是「pinned 與 center 的可視列高相等」,center 內容盒之下少掉的每一像素(捲軸或它自己的 border)pinned 都得讓出同樣多,border 本來就該算進去;橫軸禁令的理由是那一軸量得到不變式本身(header.clientWidth − body.clientWidth),縱軸沒有對照物 | 撤回,恢復 `offsetHeight − clientHeight`;上一段 I11b / I12 的「15px 透明邊框模擬捲軸」契約也正是靠這個式子才成立 | 撤回前 CI I12 三條紅(left 300 / center 285、maxScroll 1700 vs 1715、border-bottom 0 vs 15);撤回後由 I12 守 |

**機械閘 I17**:軌道與真捲軸帶同一條線(≤0.5px)、捲動後不飄、釘選欄滾輪轉發(左右兩側各驗,含 Shift+滾輪 = 橫向)。
gutter = 0 的平台(overlay 捲軸)自動跳過軌道那半,滾輪那半照驗。
**機械閘 I18 / I19**(2026-09-05 稽核補閘 —— 缺陷 C 的雙向導回與 γ 的身分守衛先前只有手動實測,守衛整段拿掉所有閘照樣全綠):I18 = header 被捲動 200 → center 200、左釘選欄被捲動 300 → center 300 且右側 300;I19 = center 捲到最右後 header === center === max(不回彈)、header 可捲範圍被縮小 40px 時 center 仍停在 max(被夾過的那一筆被認出並吞掉)。

**評估後不改的三條**(理由寫在這裡,免得下一輪又重查):
- **量測 effect 每次 commit 都跑**(`useLayoutEffect(measureScrollbarGutters)` 無依賴陣列):它是「列數變動時捲軸出現/消失」的安全網,而那個情境的觀測點(I16 的哨兵)雖然涵蓋得到,**拆掉安全網的風險大於未經量測的效能收益**。要動要先量。
- **`hasRowActions` 時右面板寬是量出來的**:乾淨解要求 rowActions 有宣告寬度,但它的內容是 consumer 傳的任意 JSX。已登記為殘留,不強修。
- **分頁表格預設 `height: 'auto'`**:是規格明載的決定(頁碼是唯一導覽通道,再疊 body 內捲動 = 雙重導覽),不是缺陷。

## 單一捲動盒 + 代理捲軸帶出的缺陷:當時看到的、根因、修法

規則留在 `data-table-known-defects.spec.md`「六之二之零、單一捲動盒 + 代理捲軸帶出的缺陷」。

共同來源:三區各自裁切、捲軸長在捲動盒上時,下面幾件事由瀏覽器免費保證;改成一個捲動盒 + 兩條代理捲軸之後要自己補,
而當時的驗收只看靜止畫面、速度與「在表身中間滾」,沒有逐項跟原生捲軸比。閘 = `scripts/gates/browser/data-table-header-scroll-sync.mjs` B 段(另有寫明的除外)。

| 看到的 | 根因 | 修法 |
|---|---|---|
| 指標停在捲軸上滾另一個方向,表格不動 | 代理是捲動盒的兄弟、只捲得動自己那一軸 | 代理接手另一軸的滾輪,轉給捲動盒(B1) |
| 直橫都要捲、捲軸佔版面時,橫捲軸拉到最右還空一截 | 橫代理的內層多算一個直捲軸寬,比捲動盒多 15px 可捲 | 內層寬 = 三區欄寬總和(B12) |
| 指標停在列首把手上滾,整張表不動(beta.167 就有) | 把手掛在表格外面,滾輪沒有進捲動盒;而且它一捲就藏起來,有一半在表格外,停手再滾又落到頁面 | 滾輪轉給捲動盒,指標移動之前都轉(B13) |
| 拖著一列或一欄時滾、停在兩條捲軸的交會方塊上滾,表格不動(拖著時 beta.167 就有) | 拖曳影子掛在 `body`、交會方塊在捲動盒外 | 同上(B13) |
| 拖著一列或一欄時滾,外層頁面跟著捲、或只有頁面捲(指標落在半個像素時) | 影子左上角貼著指標,差半個像素瀏覽器就判成停在影子旁邊,滾輪沒有轉給表格 | 用指標拖著時一律轉給這張表,不看事件落在哪個元素(B13 加量頁面有沒有動、停在半個像素) |
| 深色主題,表格放在灰底、卡片包卡片或產品自訂底色的容器裡,表身變成頁面的顏色 | 捲動盒墊了實底,而實底的顏色只認得頁面、卡片與浮層;灰底容器裡灰階 47 變 30 | 表格掛上、換主題時照底下實際疊出來的顏色墊(`lib/use-table-underlay.ts`,閘 data-table-scrollbar-color.mjs S6) |
| 容器的底色有漸變,換主題(亮換暗)時漸變期間整張表一片白、看不到字 | 只在漸變走完時重看底下的顏色,期間停在舊顏色 | 漸變期間每一格重看,走完就停(S6「漸變到一半」) |
| 自動隱藏的捲軸,指標停在上面半秒就收掉,再按會按到底下的格 | 收起只看「還在不在捲」 | 指標停在上面不收(B5) |
| 按過捲軸之後 ↓ / PageDown / → 沒反應 | 焦點落在代理(`aria-hidden`、只捲一軸) | 焦點交給捲動區停點(B2) |
| 選中、編輯中的格橫捲時浮在釘選欄上面 | 編輯格 `z-10` 高過釘選 lane 的 3,沒有裁切擋著 | 中間 lane 自成堆疊層(B3) |
| 直捲軸那一條橫捲時透出底下的內容 | 遮住底下靠的是瀏覽器的軌道顏色,Safari 透明、Firefox 半透明 | 直捲軸自己墊實底(B4) |
| 手指捲完馬上從邊緣往另一個方向滑,表格不動 | 自動隱藏的代理在活動中會接手指 | 主要用手指的裝置上不接(B6) |
| 捲得動的唯讀表格拖不選字,不能複製 | 按下滑鼠就把焦點移到停點,瀏覽器正在開始的選字被打斷 | 放開滑鼠才交(B8) |
| 捲到下面後 Tab 進表頭,整張表跳回最上面;Tab 到釘選欄的勾選框或「⋮」,橫向被捲走 | 捲動盒的 `scroll-padding` 連黏在邊上的東西也套,瀏覽器以為它們被蓋住 | 黏住的用同寬負 `scroll-margin` 抵掉(B10) |
| 觸控板往下捲頁面,經過橫向捲得動的表格時手指微偏,整頁停住 | 捲動盒設了 `overscroll-x-contain`,Chromium 連直向一起擋(beta.167 沒有這個設定) | 三處都拿掉(B11) |
| 對話框裡指標在釘選欄、表頭上按 Shift+滾輪不橫捲 | 對話框的背景鎖把它當直向擋掉;以前表頭、釘選欄自己轉發滾輪 | 對話框裡由表格自己橫捲(B11) |
| 開著的選單,格子捲到釘選欄底下時浮在釘選欄上面 | 浮層只認「會裁切的祖先」,釘選欄現在是黏著蓋住、不裁切 | 被黏住的東西蓋住也算看不到(B9) |
| 滑鼠停在列上時幾乎捲不動,整串滾輪沒反應(1 倍螢幕、沒有顯示卡加速、放在內嵌頁裡最明顯;螢幕倍率 90% / 110% / 133% / 150% 也會) | 列首把手、直捲軸頂端那一塊沒有自己的合成層,被併進蓋滿整張表的外框那一層,瀏覽器判不出要捲誰;捲動盒的底又是透明的 | 把手與那一塊各自一層、捲動盒自己墊不透明的底;量過 0.9 / 1 / 1.1 / 1.25 / 1.33 / 1.5 / 2 倍(`data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」,閘 `data-table-scroll-cost.mjs` S0b、S0c) |
| 快速捲動時,前緣偶爾閃一格空白(連續手勢已修;真滾輪量不到,關掉平滑捲動時**還在**) | 骨架底每次換列都改位置和高度,看得到的部分整片重畫,前緣來不及畫好 | 骨架底整條不動,掛著的列底下墊一塊不透明的底(`data-table-scroll-performance.spec.md`「做法」,閘 `data-table-scroll-cost.mjs` S7);有列長高的表不適用。關掉平滑捲動、或滾輪在主執行緒忙時被扣著一次放行,畫面一次跳太遠,仍會先白一張、下一張才是骨架底(`data-table-scroll-performance.spec.md`「已知殘留」) |
| 沒有人在拖,捲動卻每一步走一遍整張表 | 列掛上卸下都向拖曳容器登記,容器跟著重跑 | 拖曳中才登記、容器與內容分開更新(同上,閘 R7) |
| 深色主題 Firefox 的滑塊是深灰,不是系統的白 | 只有 Firefox 還吃 `--border` / `--muted` | 全部交給 `color-scheme`(`data-table-scrollbar-color.mjs` S4 / S5) |

**已知限制**:自動隱藏的捲軸在 macOS 以外(少數 Windows / Android 設定、Linux 測試旗標),捲動盒捲動時代理捲軸的滑塊不會跟著浮出來 —— Chromium 只有 macOS 的捲軸動畫會為「程式寫入的捲動」顯示滑塊(`mac_scrollbar_animator_impl.mm`)。滑鼠移到捲軸上仍會出現,捲動本身不受影響;Windows 預設的常駐捲軸沒有這個問題。

## 兩容器架構缺陷清單的前言與 AG Grid v33 的對照

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

header 與 body 是**兩個容器、各自跑一次 CSS flex 分配**(見不變條件 (6));下列缺陷全部源自這一點,
補償只能讓「兩次計算的輸入相等」,不能讓它變成「一次計算」。已修的在上面,未修的列在這裡,
避免下一個人以為都修完了。**AG Grid v33 對「欄寬分歧」這一類結構性免疫**(https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/agColumn.ts#L71、https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/cells/column/headerCellCtrl.ts#L428-L431、https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/rendering/cell/cellPositionFeature.ts#L129-L135;捲軸結構見 https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L35-L100)(欄寬只算一次寫進 `AgColumn.actualWidth`,header 與 body 讀同一個整數,**三個區都是**);對「捲軸吃掉版面」這一類則是把捲軸**抬出資料區**(`.ag-root` 層的假水平捲軸 + `.ag-body` 的 in-flow 垂直捲軸 + 三區共用同一個 `.ag-body-viewport`),不是靠補償。我們已對第一類採用同一個模型;第二類仍用補償,代價列在 O/P/Q。

## 缺陷 A(rowActions 佔位格同寬)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| A | `rowActions` 佔位欄:header 用固有寬、body 用 `flex-1`,右釘選區剩餘空間分給不同項目集合 | `pinnedRightColumns` 非空 **且** 有 `rowActions`(目前無 story 命中);真正能拉開差距的是 actions 內容**可收縮**(換行文字等)、佔位與 actions 格的 min-content 不同 | 「可達數十 px」是**推導值、未觀測**(2026-09-05 降級):現行架構右面板寬 = 量 header 固有寬 = Σ 欄寬 + 佔位寬,body 的 `flex-1` actions 格拿到的剩餘空間正好等於佔位寬,兩邊同值;推導式 (P−F)/(n+1) 假設面板寬獨立於佔位寬,在本架構不成立 | **已修**(header 佔位補 `flex-1`,防禦性對稱);**無閘覆蓋**:沒有 story 同時開 `pinnedRightColumns` + `rowActions`,I11c 對 0 欄的區直接跳過、也不比佔位寬 vs actions 格寬,把 `flex-1` 拿掉 CI 照樣綠(M15 / M32 缺口,登記) |

## 缺陷 B(釘選區欄寬算一次)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| B | 釘選區:欄寬沒進「算一次」→ 整區退回 `flex: 1 1 base`,另加「量 header → state → 灌給 body」的量測旁路(`offsetWidth` 取整殘差 + 首幀 0)。**2026-09-05 更正根因敘述**:原寫「= 使用者最初回報的同一個機制,只是換個區出現」—— 釘選區 header 與 body 兩個容器寫的是**同一個寬**,flex 沒有 15px 這類可分配差額,center 的 15/n 逐欄累積機制在釘選區並不成立;釘選區的真實風險是 flex 沿用 + 量測旁路(取整殘差、首幀 0),以及 header 內容撐寬面板(缺陷 E) | 一律;非整數縮放 / DPR 1.25 放大取整殘差 | 中高 | **已修**(2026-09-03):`resolvedWidths` 現在涵蓋 left / center / right 三區(AG Grid v33 的 `HeaderCellCtrl` / `CellPositionFeature` 同樣不分區,釘選欄只是不參與 flex 分配);首幀由 `useLayoutEffect` 消掉;機械閘 I11c 對三區各自斷言。**面板寬也已算出來**(2026-09-04 `f3fe9f2e`,見不變條件 (9)),殘留只剩 `hasRowActions` 右面板量測(六之二之零)。I11c 只鎖結果不鎖機制(不變條件 (9) 末段) |

## 缺陷 C(面板因焦點自己捲開)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| C | `overflow:hidden` 的面板仍會被瀏覽器因 focus 捲動,而同步是單向的 | Tab 到 center header 被截掉的欄寬把手 / 釘選區被截掉的可編輯 cell | 中高(一旦發生永久錯位) | **已修**(次要捲動區導回 center body) |

## 缺陷 D(欄位群組不支援)改前全文

規則留在 `data-table-known-defects.spec.md`「還在的缺陷與接受的取捨」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| D | 欄位群組(`columns: [...]` 巢狀)時 header 只渲染最上層、被葉 id 濾光 → 空白 header 列 | 任一欄用 TanStack 欄位群組寫法 | 高(完全對不上) | **明確不支援 + 型別擋 + 開發期擋下**(2026-09-04 開發期;2026-11-16 加型別):多層表頭要處理跨欄合併與釘選／拖寬／虛擬捲動的交互,是一個功能不是一個修補,現在不做。型別:`columns` 收 `DataTableColumnDef<Row>[]`(= TanStack `ColumnDef` 去掉欄位群組),欄位群組編譯不過;欄陣列標成 `ColumnDef<Row>[]` 也會被擋(那一型包含群組),改標 `DataTableColumnDef<Row>[]`。開發期:偵測到帶 `columns` 的欄位定義就經 DS 開發提醒出口 `dsDevWarn` 印一則(`console.warn`,寫錯類代號 `datatable/grouped-columns`;2026-12-11 BL-429 前是 `console.error`)指名筆數與後果(給 `as never` / `any` 轉型繞過型別的寫法),只在非正式建置跑、正式建置不進 bundle。2026-11-16 前不用型別擋,理由只有相容(`packages/design-system/ds-canonical/references/props-naming.md`「相容政策」),已拿掉 |

## 缺陷 E(釘選表頭滑過撐寬面板)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| E | 釘選欄 header 的 hover ⌄ 選單與排序箭頭改變面板固有寬 → center 欄寬重排 | 預設模式 + 釘選欄 header 內容寬 ≥ 該欄 size | 中高(滑過去就跳) | **已修**(2026-09-03,由缺陷 B 的修正連帶解掉,經對抗式驗證確認):釘選欄 header cell 現在是解析出來的固定寬(inline width / minWidth / maxWidth;2026-09-10 拿掉了 `overflow-hidden` —— 它不是這個修正的一部分,卻把欄寬把手跨到鄰格的外側 3px 裁掉、右半不可點,見 `resize-handle.spec.md` 命中區),`hidden group-hover:inline-flex` 的 ⌄ 選單再也無法把面板的 max-content 撐大 —— 這個機制在現行程式碼裡已不存在。**面板寬已算出來**(2026-09-04 `f3fe9f2e`):`width: leftWidth` 字面仍在,但 `leftWidth` 現在是 Σ 解析寬(`panelWidth`),不再是量測值,量測旁路已移除(同 v33 `PinnedColumnService.setupHeaderPinnedWidth`,見不變條件 (9));**殘留** = `hasRowActions` 右面板量測(六之二之零)。**閘缺口**(2026-09-05 稽核登記):沒有任何 check 對釘選 header hover / 排序後再量面板寬與 center 欄寬,I11c 只量靜態;「機制已不存在」是對抗式讀碼的結論,不是 runtime 斷言 |

## 缺陷 F(三區同一列等高)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| F | 自動行高(`rowHeight="hug"`,2026-11-17 前叫 `autoRowHeight`)/ cell error 時同一列在三區各自算高度;虛擬捲動只量 center | 換行欄(`meta.wrap`)、自訂格、`cellErrors`(0.1.0-beta.160 前另有 `rowHeight="hug"`) | 中高 | **已修**(2026-09-04):照 v33「算一次、廣播給該列所有 GUI」的模型 —— 量三區同一列的**自然高度**取 max,再把同一個數字寫回三區(`sharedRowHeights`)。量測前先整批清掉上一輪寫上去的 inline height 再強制一次 reflow,所以讀到的永遠是內容的自然高度;若直接讀 `offsetHeight` 取 max,列高只會漲不會縮。清完**同步**還原,ResizeObserver 在影格結束看不到淨變化,不會被自己的量測叫醒。只在「表裡有可能長高的內容(`rowsMayGrow`:換行欄、自訂格、`cellErrors`,`data-table.spec.md`「三區等高」)**且** 有第二個區」時才跑,單區表完全不付這個 reflow 成本。虛擬捲動一併解掉:center 的 `measureElement` 讀到的就是共用高度,`vr.start` 因此對三區都成立。**新增覆蓋**:`自動行高 — 三區等高夾具` story(test-only)第三個 pane(auto-height × 釘選欄 × Row Actions)—— 這個組合先前**沒有任何 story 命中**(M15);機械閘 `data-table-invariants.mjs` I15 逐列比對三區高度(≤0.5px),並先斷言「真的量到三個區」與「真的有被撐高的列」避免空轉 |

## 缺陷 G(右對齊欄的排序箭頭)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| G | 右對齊欄被排序時,排序箭頭把標題推離右緣 20px(body 值仍貼右) | 該欄被單欄排序 / hover | 中 | **已失效**(2026-09-04):前提消失,不是修好 —— 2026-09-04 user 拍板「header 的規格就是要一致,只有內容會置右」後,表頭**一律靠左、不跟欄位 `align` 走**(`data-table.tsx` 表頭 cell 上的註解「表頭一律靠左,不跟著欄位的 align 走」;移除 align class 的 commit `2b805738`、清掉表頭端 `align` 變數的 `147e05a2` —— 不再引行號,會漂),系統裡不再存在「右對齊的表頭」,排序箭頭也就不可能把標題推離右緣。原敘述寫於表頭還會跟著 align 走的年代。**v33.3.2 對同一症狀的解法不同**:`numericColumn` 是表頭與儲存格**同向靠右**([`defaultColumnTypes.ts#L3-L11`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/entities/defaultColumnTypes.ts#L3-L11) 同時給 `headerClass: 'ag-right-aligned-header'` 與 `cellClass: 'ag-right-aligned-cell'`),再靠 `.ag-right-aligned-header` 把 label container 翻成 `flex-direction: row`、文字 `text-align: end`([`_general.css#L495-L501`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_general.css#L495-L501)),讓排序圖示換邊而標題仍貼右;我們依 user 拍板(原話(逐字)「header的規格就是要一致，只有內容會置右」,登記簿 UD-H04)改為表頭恆靠左,屬**刻意偏離**(第七節) |

## 缺陷 H(::-webkit-scrollbar 客製沒有生效)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| H | `data-table.css` 的 `::-webkit-scrollbar` 客製(10px、track、thumb、corner)實測未生效,瀏覽器畫的是原生 15px | 一律 | 中(死碼 + 規格與 css 數字矛盾) | **已修**(2026-09-04):**原本記載的根因是錯的**。逐條隔離實測:`::-webkit-scrollbar:horizontal{height:10px}` → 實際 15px(無效);不帶偽類的 `::-webkit-scrollbar{width/height:10px}` → 實際 10px(有效)。**機制(2026-09-05 依 Blink 原始碼校正)**:沒有裸 `::-webkit-scrollbar` 規則命中時,Chrome **根本不會建立 custom scrollbar** —— [`selector_checker.cc` `CheckScrollbarPseudoClass`](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/css/selector_checker.cc) 在元素自身樣式解析階段沒有 scrollbar 物件時直接 `if (!scrollbar_) return false;`,帶 `:horizontal` / `:vertical` 偽類的規則全部不匹配,於是回到原生 15px;裸規則存在時 `:horizontal { height }` **是可以改尺寸的**,不可據此推出「偽類永遠改不了尺寸」的通則。2026-04-30 拆成兩條偽類是為了躲「`display:block` 讓沒溢出的軸也冒捲軸」——但不帶偽類且不寫 `display` 時實測**不會**誤顯(只有水平溢出時 v=0、完全不溢出 0/0),當初要躲的是 `display:block`。原記載的「`@supports` 重新宣告標準屬性導致忽略偽元素」把該組合隔離重現出來是 10px,**不成立**。**2026-09-04 的修法「只留 W3C 標準屬性、webkit 那一整套刪除」**(讓 webkit 生效雖然控制最完整,但 `::-webkit-scrollbar` 會把 overlay 捲軸的機器**強制變成佔版面的捲軸**;當時實測 Chrome/macOS classic 由 15px → 11px)**在 2026-09-08 撤回**(`data-table.css` 該段註解:user 實測 Windows Chrome 捲軸各有一半看不到、捲動變慢,回復 main 的設定)。**現況(2026-12-20 重跑校正,BL-264)**:Chromium 走 `@supports selector(::-webkit-scrollbar)` 把 `scrollbar-width` / `scrollbar-color` 重設回 `auto`(瀏覽器預設寬),`thin` + 自訂色只剩 Firefox 吃;單盒結構(2026-12-14)起表身捲動盒 `[data-datatable-hscroll]` 自己的捲軸藏起來(`scrollbar-width: none` + `::-webkit-scrollbar{display:none}`),使用者看到的是兩條原生代理與右下交會方塊,吃同一組規則。實量(拿掉 `--hide-scrollbars` 的 Chromium、展示「大量資料」範例):直代理厚 15px、computed `scrollbar-width: auto`;表身捲動盒 `scrollbar-width: none`、自己的捲軸 0。實際寬度不寫死在任何地方,`measureScrollbarGutters` 經厚度探針每次量。**與 ScrollArea 的 SSOT**:機制不可能共用(ScrollArea 是 Radix 自繪 DOM 拇指、不吃版面寬),能共用的顏色早就是 SSOT —— 兩邊都吃 `--scrollbar-thumb`/`--scrollbar-track`(semantic.css#--scrollbar-thumb、semantic.css#--scrollbar-track,2026-05-09 抽出);**幾何不共用**:ScrollArea 自繪 10px,DataTable 是原生捲軸、寬度由瀏覽器決定(Chromium 預設寬,macOS classic 15px;只有 Firefox 是 `thin`),radius 不可控 —— 以 `scroll-area.spec.md`「視覺 token」那一段為準(那裡已寫 Chromium 重設回 `auto`)。**機械閘(2026-12-20 校正)**:原寫「無機械閘:CI 是 overlay 捲軸(gutter = 0)」已過時 —— CI 自 2026-10-13 起是佔版面的 15px classic 捲軸(`data-table.spec.md`「捲軸」的 2026-10-13 更正);捲軸由 `scripts/gates/browser/data-table-scrollbar-visibility.mjs`(Windows 幾何下每個捲動區完整在裁切框內、捲軸沒被蓋住、外側半條像素是捲軸色)與 `scripts/gates/browser/data-table-scrollbar-color.mjs`(捲軸跟著主題翻、交會方塊與軌道同色;2026-12-20 重跑綠,量到垂直 / 水平各 15px)守。**仍沒有閘**斷言「Chromium 吃 `auto`、Firefox 吃 `thin`」這條分流(CI 不跑 Firefox),原本提議的「斷言 `scrollbar-width === 'thin'`」照現行設計是錯的方向,不再登記 |

## 缺陷 I(由右到左)改前全文

規則留在 `data-table-known-defects.spec.md`「還在的缺陷與接受的取捨」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| I | 補償用實體方向屬性,RTL 下捲軸在另一邊 | `dir="rtl"` —— **DS 從未支援**(`packages/design-system/README.md` 相容矩陣「Document direction:LTR only」,consumer 不得把 `dir="rtl"` 視為已支援);程式碼裡也沒有任何 `enableRtl` 對應選項,本列是**前瞻登記**,不是今天可觸發的缺陷 | 中(僅在未來支援 RTL 時) | **原擔憂的兩處已換成方向無關機制**(2026-09-03;沒有任何 `document.dir = 'rtl'` 下的檢查,RTL 安全**未經驗證**):兩處 padding 補償都移除後,橫軸補償是內層 wrapper 的 `minWidth`(內容寬,無方向)、縱軸是 `border-bottom`(block 方向,RTL 不鏡射),與 logical property 無關。**實體方向殘留清單**(2026-09-05 補齊):表頭段面板邊界線 `.dtPanelBoundaryRight/Left::after`(`right:0` / `left:0`)、列區段 `.dtLeftBoundary::before` / `.dtRightBoundary::after`(`left` / `right` 由 `--table-pinned-left-w` / `--table-pinned-right-w` 定位)、裝飾軌道同用這兩個變數。**橫軸 spacer 的閘缺口 —— 已補**(2026-09-05 隨 `a7b2be94` 補上;本列到 2026-09-29 才校正登記,待辦總帳 N31;舊理由「RO 看不到這種變化」已被缺陷 S 的哨兵 + I16 推翻)。**現行斷言(2026-12-20 照單盒結構校正,BL-264)**:閘 `scripts/gates/browser/data-table-invariants.mjs` I11b 用 `::-webkit-scrollbar` 造出佔版面的 15px 捲軸、把捲動盒壓矮到直向捲得動,再斷言「注入 15px 後 header 與 body 的水平捲動範圍仍相等」「表頭讓位條寬 === 表身捲動盒的直捲軸讓位寬」「header 內層 minWidth === centerColsWidth(= Σ 中間欄寬;不含讓位)」。原寫的「header 內層 minWidth === centerColsWidth + spacer」與「注入邊框後斷言」是兩容器時代(BL-011 單盒結構 2026-12-13 / 14 之前)的寫法;原寫「拿掉 `+ vScrollbarSpacer` 這裡就紅」也是兩容器時代量的,單盒結構下這次沒有重量。原寫「I11 在 CI(overlay 捲軸,`vScrollbarSpacer = 0`)下刪掉 `+ vScrollbarSpacer` 照樣綠」的前提已過時:CI 自 2026-10-13 起是 15px classic 捲軸(`data-table.spec.md`「捲軸」的 2026-10-13 更正)。2026-12-20 本機重跑(BL-264,佔版面捲軸):I11 七條、I11b(「造出佔版面的 15px(捲軸分支確實被走到)」)全綠。RTL 仍沒有任何檢查,本列的「未經驗證」不變 |

## 缺陷 J(整數量測的殘差)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| J | 三處量測都是整數量化(`offsetWidth` / `clientWidth`),殘差餵回 flex 分配 | 縮放 110%、DPR 1.25/1.5 | 中低(≤1px) | **不修,登記為已量化的取捨**(2026-09-04 改判):`data-table.spec.md`第六節已載明「整數量測刻意用 `offsetWidth/clientWidth`(同一座標系),**不可**改用 `getBoundingClientRect()` —— 縮放時它與 `clientWidth` 不同座標系會算錯;非整數縮放下的殘差實測 ≤ 0.33px」。也就是這條的「修法」早就評估過而且更糟,原本標「未修」是分類錯誤。**AG Grid v33 免疫的原因是結構不是精度**:`AgColumn.setActualWidth` 存的是未取整的浮點數,欄寬只在 JS 算一次寫進 DOM,**從不把量到的值回讀進版面**,所以沒有量化殘差可以回饋。那條結構解 = 缺陷 O 已登記的架構取捨 |

## 缺陷 K(拖欄寬下限沒有生效)改前全文

規則留在 `data-table-known-defects.spec.md`「還在的缺陷與接受的取捨」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| K | 拖拉下限 80 從未生效(讀 `columnDef.minSize`,而 TanStack `defaultColumnSizing.minSize = 20` 會 merge 進每個 columnDef → `??` 永不 fall back,使用者真能拖到 20px,而 cell 左右 padding 合計就 24px → 內容區變負值) | `enableColumnResize` 拖到底 | 中(契約與文件失效) | **已修**(2026-09-03):拖拉下限與 auto-fit 下限都改讀**公開契約** `meta.minWidth ?? MIN_COLUMN_WIDTH`,與旁邊 `meta.maxWidth` 的既有作法對稱。**2026-12-20 重跑校正(BL-264)**:`columnSizeStyle` 的 resize 分支下限也已改讀 `meta.minWidth ?? MIN_COLUMN_WIDTH`(`data-table.tsx` `columnSizeStyle` 裡 `const minSize = col.columnDef.meta?.minWidth ?? (opts.resize ? MIN_COLUMN_WIDTH : baseSize)`),原寫「resize 分支 `minSize` 也還在讀 `columnDef.minSize`」已過時;實拖(展示「欄寬調整」範例的 Product 欄,從 280px 往左拖 600px):停在 120px = 把手 `aria-valuemin` 120,表頭與表身同寬。**仍未修的那半**:`maxSize` 預設 `MAX_SAFE_INTEGER` 仍寫進表頭與表身格子的 inline `max-width`(實量 `9.0072e+15px`;瀏覽器當無上限,無視覺影響,屬 DOM 噪音)。**沒有 runtime 閘**守拖拉下限(這次是探針量的) |

## 缺陷 L(自動調整寬度量錯)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| L | 「自動調整寬度」三個獨立缺陷:(a) 量的元素**本身已被裁字** —— `truncate` = `overflow:hidden`,其 `scrollWidth` 不會超過自己的寬 → 量到「現在的寬」而非「需要的寬」,按一次只 +buffer,被截斷的字永遠露不出來;(b) 量 `firstElementChild`,而樹狀列的第一個子元素是縮排/chevron 前綴 span(24px)→ 欄寬塌到下限;(c) 不量 header → 標題比 cell 長時 auto-fit 後看不到欄位名(v33 `skipHeaderOnAutoSize` 預設 false 就是要避免這件事) | 用該選單項時 | 高((a) 讓功能等於無效) | **已修**(2026-09-03,照 v33 `AutoWidthCalculator.cloneItemIntoDummy`):深拷貝進離畫面 dummy、清掉 `width/minWidth/maxWidth/flex` 後量 `offsetWidth`;量 cell 本身 + header;padding 由 clone 繼承真實 CSS,`+32` 硬寫改成小 buffer(不再隨 `--table-cell-px` override 漂移) |

## 缺陷 M(欄間線表頭與列判準不同)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| M | 欄間分隔線的歸屬 header 與 body 不對稱(右釘選 + rowActions 時同一位置 header 無線 / body 有線;拖曳中最後一格突然畫線)| 該組合;拖曳懸停路徑(見狀態欄) | 中低(1px 視覺)| **已修**(2026-09-04 修表頭側;2026-09-05 兩邊共用一個判準;本列到 2026-12-20 才校正登記,BL-264,見本格末段「現況」)。以下是 2026-09-05 的經過:根因是**表頭與列用了兩個不同語意的判準**。列那側是 CSS `.dtCellGrid:last-child::after { content: none }`,判「DOM 上的最後一個子元素」;右釘選區後面還接一格 rowActions,所以最後一**欄**的 cell 不是 `:last-child`,照畫線。表頭那側只看欄陣列索引(`i < headers.length - 1`),不知道後面還有 rowActions → 同一位置變成列有線、表頭沒線。表頭判準補上 rowActions 這一項後,**靜態 DOM 下**兩邊結果一致;但判準仍是兩份(表頭 = JS 索引 + rowActions;列 = CSS `:last-child`)。同時移除兩處死碼:表頭的 `&& !(isRight && i === headers.length - 1)`(前半成立時後半恆真)與 `cellEl` 那個從宣告日起就沒被用過的 `_isLastInRow` 參數。**「拖曳中最後一格突然畫線」撤回「查無此事」**:`ResizeHandle` 那條線確實 `showLine=false` 時不渲染(表頭側無此事),但**列側**的 drop indicator(`lib/drag-visual.ts` `dropIndicatorRow.after`)是插進列 DOM 的絕對定位子元素,拖曳懸停時它成為最後一個子元素,原本的最後一格因此失去 `:last-child`、當場畫線 —— 症狀存在,路徑在列側。乾淨解 = 兩邊共用一個 `isLastInRegion(index, isRight, hasRowActions)` 判準並以 data attribute 取代 `:last-child`。**現況(2026-12-20 重跑校正)**:這個乾淨解 2026-09-05 已做 —— 列那側寫 `data-dt-last-col`,CSS 只認 `.dtCellGrid[data-dt-last-col]::after`(`data-table.css`「排除條件從 `:last-child` 改成 `[data-dt-last-col]`」那段),表頭那側由同一個 `isLastInRegion` 決定畫不畫線(一般欄不畫分隔線、勾選欄那一支寫 `data-dt-last-col`);原寫「登記,未做」已過時。重跑:表頭欄間線閘 `data-table-column-divider-invariant.mjs` 5 則範例 51 條線全部合規(含 `--selftest`);探針量「就地編輯」與「就地編輯 + 試算表浮層」兩則,表頭線與表身線的 x 逐條相同(12 / 12、5 / 5 條,沒有只在一邊的線);「列拖曳重排(含釘選欄)」把第 2 列拖到第 4 列上懸停時,目標列各區最後一格仍帶 `data-dt-last-col`。**閘缺口仍在**:沒有閘逐區比對表頭線 x 與列線 x、也沒有閘量拖曳懸停時最後一格不畫線(這次是探針量的,不是閘)。**v33.3.2 的對照(2026-09-05 依原始碼校正)**:表頭欄線是 [`.ag-header-cell::after` + `border-right: var(--ag-header-column-border)`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_header.css#L215-L224)(`::before` 是 hover / moving 底色,不是線),儲存格是 [`.ag-cell { border-right: var(--ag-column-border) }`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L117-L119);**兩者預設都關**([`core-css.ts#L854-L859`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/core-css.ts#L854-L859):`columnBorder` 色 `transparent`、`headerColumnBorder: false`),開啟後最右欄由 [`.ag-column-last` 把 `border-right-color` 設透明](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/theming/core/css/_grid-layout.css#L131-L134)(僅 `.ag-body-horizontal-content-no-gap` 時)壓掉。我們的區邊界另有 `dtLeftBoundary/dtRightBoundary` 專責,所以取「本區最後一格不畫」 |

## 缺陷 N(centerColsWidth 算兩次)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| N | `centerColsWidth` 被算兩次(`data-table.tsx` `DataTableInner` 主體與 `renderBodyRows` 內),註解宣稱是同一個 SSOT | 一律 | 低(今天數值相同)| **已修**(2026-09-04):`renderBodyRows` 不再自己重算一次中段總寬,改由呼叫端把 `centerColsWidth` 傳進去;當時登記的「`regionWidth ?? …` fallback 是不可達的死碼,改為必填參數即可刪」**已做**(2026-12-20 重跑校正,BL-264:`renderBodyRows` 的 `regionWidth: number` 是必填參數,檔內沒有 `regionWidth ??`)。**AG Grid v33.3.2 的對應解是 `CenterWidthFeature`**:是**同一個 class、兩個實例** —— 列容器對每個 center 容器各 `new` 一個、無 spacer([`rowContainerCtrl.ts#L348`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/rowContainer/rowContainerCtrl.ts#L348)),表頭容器另 `new` 一個、`addSpacer = true`([`headerRowContainerCtrl.ts#L256`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/headerRendering/rowContainer/headerRowContainerCtrl.ts#L256)),兩者共讀**同一個資料欄位** `visibleCols.bodyWidth`([`visibleColsService.ts#L53`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/columns/visibleColsService.ts#L53);[`centerWidthFeature.ts#L33-L57`](https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/centerWidthFeature.ts#L33-L57))—— **單一來源在資料不在實例**,與我們「一個 `centerColsWidth`、兩個 wrapper 各讀」同構。**語意差**(登記):我們的 `centerColsWidth` = Σ `getSize()`(base),v33 `bodyWidth` = Σ `actualWidth`(解析寬);溢出時兩者相等、未溢出時 `minWidth` 不起作用,今天無可觀測差異。**無專屬閘**:fallback 已不存在;兩個 wrapper 同讀 `centerColsWidth` 由 I11「header 與 body 的水平捲動範圍相等」間接守(2026-12-20 重跑綠),沒有閘專門抓公式分岔。原寫「I11 在 CI(spacer = 0)下」的前提已過時:CI 自 2026-10-13 起是 15px classic 捲軸 |

## 缺陷 O(直向捲軸的位置)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| O | 垂直捲軸的位置:center 持有垂直捲軸 → 有右釘選區(`pinnedRightColumns` **或** `rowActions`)時捲軸落在 center 與右釘選區**之間**;v33 把它放在整表最右緣(因此把 `.ag-pinned-right-header` 加寬一個捲軸寬,原始碼註解逐字:「we add extra space to keep header aligned with the body」) | 上述組合 + 捲軸佔版面的平台(Windows / Linux;macOS 與 CI headless 是 overlay,gutter = 0 不會出現任何帶 —— 2026-12-20 註:CI 這半句已過時,CI 自 2026-10-13 起是 15px classic 捲軸,`data-table.spec.md`「捲軸」的 2026-10-13 更正) | 低(架構取捨的可見差異,非錯誤結果) | **已解(2026-12-20 重跑校正,BL-264)**:B 單盒結構(BL-011,2026-12-14)起直向捲軸是捲動盒外的原生代理 `[data-datatable-vscroll-proxy]`,落在整表最右緣、右釘選區外側,與 v33 同。實量(拿掉 `--hide-scrollbars` 的 Chromium、展示「欄位釘選」範例裡 `maxHeight={300}` + `rowActions` 那一張):代理 700–715px、右釘選面板 620–700px、外框右緣 716px(1px 邊框);同頁沒有高度上限的那一張沒有直捲軸。沒有閘斷言「代理在右釘選區外側」(這次是探針量的);捲動區在裁切框內、捲軸沒被蓋住由 `scripts/gates/browser/data-table-scrollbar-visibility.mjs` 守。以下是兩容器結構時的登記經過,保留原文:**不修,已登記為已知取捨**。2026-09-03 對抗式驗證推翻了「這是未登記缺陷」的判定:捲軸落在 center 早已明載於`data-table.spec.md`「center-body 是唯一的水平**與垂直** scroll container」,捲軸視覺落點的差異也已在上方「世界級對照」明示;`PinnedColumns` story 的「同時上下與左右捲動」子案例(`maxHeight={300}`,2026-11-15 前寫 `height="300px"` + 50 列 + `rowActions`)正是此組合,機械閘 I12 載入的就是它;而「Windows 捲軸蓋住外緣邊界線」這個實際症狀 2026-05-12 已被抓到並針對性修過(邊界線改成不佔盒模型的 1px 偽元素)。**2026-11-16**:修掉 O 的 Q2b(單一捲動盒)在 PR #172 重做(f25257d8)後退回 —— CI 沒有顯示卡的 runner 上每秒 4500px 慣性捲動,dpr1 / dpr2 兩支捲動感知閘 5 次量測全部整窗跳轉作廢(兩容器結構同一關綠),要上就得放寬感知閘。Q2b 原本是 AI 的決定(2026-10-13 AI 告訴 user 這題「不需要你決定」),user 2026-11-17 在決策頁 r10 第 1 題選先不上(https://claude.ai/artifact/3oF2DyBps73ujPDkzD88CQ),原話「先不上啊，之前不是說表格更新有很多任務要一起規劃？包括所有我們有用的套件都要更新並重新對標最新版的 ag grid 然後把整個架構更新包括捲動的機制與設計，反正要全部對標才符合我們之前定義的修改標準吧？因為這樣有問題才有東西可以查證啊，我記得上述這些本來就有記載吧？所以現在還不是時機吧？等你把所有該做的任務都做完再說吧？」;Q2b 併入 A101 一次到位升級,本條照舊。見 data-table.spec.md「三、三區域架構」Header 條|

## 缺陷 P(凍結線沒有貫穿)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| P | 凍結邊界線的垂直範圍只到水平捲軸帶上緣,表格底緣少 15px | 捲軸佔版面的平台 + 有釘選欄 | 中低(1px 視覺缺口) | **已修**(2026-09-04,user 要求「頂天立地」):線的**列區段改掛在列區外層**(`.dtLeftBoundary` / `.dtRightBoundary`),那一層不裁切也不捲動,高度就是三個面板的 border-box 高。**同日的第一次嘗試是假宣稱、已作廢**:用 `bottom: calc(-1 * var(--dt-hscroll-gutter))` 把 `::after` 負向拉出 padding box —— `overflow` 的裁切邊正是 padding box,面板自己 `overflow:hidden` 會把它裁掉,**版面盒延伸了、一個像素都沒畫**;而當時的 I13b 比的是 `getComputedStyle(::after).height`(255)與 border-box 高(255),兩個都是版面數字,所以給了假綠 —— 正是 M32 禁止的那一類。現在 I13 取像素並涵蓋捲動狀態。v33.3.2 確實是讓線貫穿的(它在 spacer 上補 border),貫穿才與上游一致 |

## 缺陷 Q(釘選區底下的捲軸帶不連續)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| Q | 水平捲軸帶在釘選區底下不連續(pinned 底下那 15px 是透明 border,露出的是 root 底色;凹槽只在 center 段)→ 表格底緣看起來是半截捲軸帶;v33 讓 spacer 帶 `overflow-x: scroll` 刻意畫出同款凹槽,只有剩角落時才關掉。兩條捲軸交會的角同源:v33 用自己控制的 `ag-scroller-corner`,我們交給瀏覽器,而想救回底色的那段 CSS 是死碼(見缺陷 H)| 捲軸佔版面的平台 | 低(純視覺)| **已修**(2026-09-04):取 v33 的**手段**而非結構 —— 我們的水平捲軸長在 center body 裡(架構取捨見缺陷 O),沒有 v33 那一列可放 spacer,所以改在釘選面板底部疊一條同高、`overflow-x: scroll` 的裝飾帶(`pointer-events: none`,只負責被瀏覽器畫出凹槽),讓整條捲軸帶在同一條線上連續。gutter = 0 的平台(overlay 捲軸)不渲染,零成本。角落交給瀏覽器這一點維持不變。2026-12-13 BL-011 第 2 步:裝飾帶(`.dtScrollbarTrough`)退場 —— 水平捲軸改成表身下方一整條原生代理捲動元素,跨過釘選區,本來就連續(`data-table.spec.md`「三、三區域架構」Body viewport) |

## 缺陷 V(表頭比表身多捲 3px)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| V | **表頭比表身多能往右捲 3px,停手後每欄差 3px**(user 2026-10-13:「在其他機器上，當table出現水平卷軸的時候,往後方捲動之後，欄位的header跟body也會發生沒有對齊起來的情況，這個問題在某些機器是正常的在某些卻是有問題的，root cause到底是什麼？」)。最後一欄的欄寬把手刻意往外凸 3px(`patterns/resize-handle/resize-handle.tsx` `HIT_OUTSET`),表頭的可捲範圍把它算了進去;同步只在 center body 發 scroll 事件時校正,body 已到底被夾住就不發事件 → 表頭停在多出來的 3px | `enableColumnResize`,而且表頭尾端沒有讓位帶吞掉那 3px:捲軸不佔版面的機器(只用觸控板的 Mac、「捲動時才顯示捲軸」、Windows 11 / Linux 的 Firefox、平板),**或**這張表沒有垂直捲軸(`vScrollbarSpacer` = 0,捲軸佔版面的機器也中 —— 2026-10-13 實測 `column-resize` 兩張表在 classic 捲軸下同樣 137 / 134);指標停在表頭列上捲到最右 | 中(每欄錯 3px,時有時無:下一次 body 捲動才校回) | **已修**(2026-10-13,待辦總帳 Q2a):(1) 表頭內層 `overflow-x: clip` —— 可捲範圍 = 內層盒寬(`max(面板寬, Σ欄寬 + spacer)`),凸出去的把手不算,兩邊範圍恢復相等(`data-table.spec.md` 六之二不變條件 (6) 的說明文字);只切到「超出可捲內容」的那段,`resize-handle.spec.md`「面板 / 捲動容器的邊界把它裁掉是預期例外」;(2) 保險:`onSecondaryScroll` 寫完 center 後讀回,center 被夾住就當場用 `writeScroll` 把次要區拉回(單用這條每推一下仍閃一格,所以只當保險;2026-12-13 BL-011 第 2 步起由 `onHeaderScroll` → `applyScrollX` 接手:先夾到表身捲動盒的最大捲動量,再把表頭、代理捲軸寫成同一個值)。**機械閘** `scripts/gates/browser/data-table-header-scroll-sync.mjs`:overlay / classic 兩種捲軸幾何 × `roadmap-all-in-one` / `column-resize`,推表頭之後**每一個畫出來的影格**(rAF 逐格 + CDP screencast 量表頭紅條 / 表身藍條位移)表頭 = 表身、每欄左緣 \|Δ\| ≤ 0.5px;對照組 7777b61c 建置 overlay 與 classic 的 column-resize 全紅(overlay 1005 / 1002、137 / 134;classic 137 / 134)。捲動**當下**表頭落後一格畫面是兩個捲動盒的結構(待辦總帳 Q2b),不在本列 |

## 缺陷 U(編輯中拖欄寬不結算)改前全文

規則留在 `data-table-known-defects.spec.md`「還在的缺陷與接受的取捨」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| U | 欄寬把手改用 `patterns/resize-handle` 後,pointerdown 多了 `preventDefault()`(舊路徑只有 `stopPropagation` 再交給 TanStack 的 handler,而那個 handler 不 preventDefault)→ **編輯中拖欄寬不再自動結算退出編輯**,cell 維持在編輯態、naked Field 隨欄寬即時變形,放開後仍在編輯 | `enableColumnResize` + 正在編輯某格時拖該欄的把手 | 低(行為變更,無資料遺失) | **不修,登記為既定行為**(2026-09-04 對抗式驗證已實機確認,非推測):拖欄寬時保住編輯內容比中途結算更合理,且與 DS 其他拖曳把手一致。列在此是為了讓下一個人知道這是刻意的,不是漏掉 |

## 缺陷 T(檢視與編輯 0 位移的覆蓋)改前全文

規則留在 `data-table-known-defects.spec.md`「還在的缺陷與接受的取捨」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| T | 「自動調整寬度」的量測覆蓋與 view↔edit 0-delta 的機械斷言只涵蓋 string / select / textarea / currency 四種型別;date / time / person / multiPerson / boolean / url / multiSelect、巢狀列 cell 與 `meta.wrap` 沒有斷言 | 這些型別 | 低(覆蓋缺口,非已知缺陷) | **部分已修**(2026-09-04 擴閘;2026-09-05 狀態校正):`InlineEdit` story 本來就把 13 個欄位放進表(`data-table.stories.tsx` 的 `editableColumns`),缺的只是把閘指過去 —— 不必新增 story。I1-I4 抽成 `checkDisplayEditStability(storyId, cellTypes)` 後跑兩支 story:`InlineEdit` **13 欄中 11 欄有斷言**(SKU 唯讀 `skipEdit` 整欄跳過;boolean 標 `noInCellField` 跳過),加上 `RowAutoHeightInlineEdit` 的 textarea 欄,型別覆蓋 = string / number / select / multiSelect / person / multiPerson / currency / date / time / url / textarea **共 11 種**。**boolean 是 Checkbox 直接 toggle、沒有編輯欄位,設計上 N/A**;**url 不是**:`cell-registry.tsx` 的 url 分支有 in-cell 編輯 Field,當時(2026-09-29)入口只有 hover 後的 Pencil(`aria-label="編輯連結"`),不走點格 / 鍵盤進 edit —— 當時 `data-table.tsx` 的鍵盤進 edit 判斷寫死 `meta.type !== 'boolean' && meta.type !== 'url'` 是**入口排除**,不是「沒有欄位」(2026-10-13 起 url 也點格進編輯、試算表 Enter / F2 進格內控件,待辦總帳 Q3f / Q3c,那個排除判斷已拿掉;本閘仍經 Pencil 這個入口量 I1–I4);**已補**(2026-09-29,待辦總帳 N31):閘 `checkDisplayEditStability` 對 url 走 `editEntry: 'pencil'` 路徑 —— 真的把指標移進格子讓 Pencil 顯出來、點鈕本身進 edit,再量 I1–I4(閘裡「設計上就沒有」的 SKIP 註解已改成只講 boolean)。**仍未涵蓋**:巢狀列 cell、`meta.wrap`。 |

## 缺陷 S(捲軸出現沒有重量寬度)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| S | **垂直捲軸的出現/消失若沒有伴隨 React 重繪,橫向補償會過期**。量測靠兩個來源:每次 render 後的 layout effect + ResizeObserver。但 2026-09-03 在真實 Chrome 實測證明 **RO 看不到這類變化** —— 新掛一個 RO 觀察 center body,`clientWidth` 1143 → 1128 → 1143 期間它 fire **0 次**(面板的 border-box 一直是 1173 沒變;RO 實際是對 border-box 變化才通知〔2026-12-08 更正:這半句不成立,預設的 RO 看內容盒、外框變了不通知,實測見缺陷 W〕)。body 的內層 wrapper 也救不了:它的寬度由(過期的)欄寬決定而不是由容器決定,容器變窄時它反而溢出、寬度不變 → 同樣不 fire。**症狀**:表格右端多/少一個捲軸寬的空隙;**header 與 cell 仍完全對齊**(兩邊讀同一組整數,實測 delta 0),所以不是錯位。列數變動走 React 重繪會自動修正,真正會卡住的是「捲軸因非 React 因素出現」(圖片載入撐高列、字體 swap、動畫結束) | 捲軸佔版面的平台 + 上述非 React 觸發 | 中低(≤ 一個捲軸寬的右端空隙,無錯位) | **已修**(2026-09-04):照本欄原本寫下的第一個解法做 —— center body 內放一個 0 高、`width:100%`、`role="presentation" aria-hidden` 的空元素交給 RO 觀察。`width:100%` 是相對**內容盒**算的,捲軸一出現內容盒就變窄,它的 border-box **真的**變了,RO 就一定會響。實測:容器 `clientWidth` 300 → 285 時它同步 300 → 285;釘選 story 兩張表 518/507 與各自的 `clientWidth` 完全相等。**a11y 實跑 axe**(`aria-required-children` / `aria-required-parent` / `aria-hidden-focus` / `presentation-role-conflict`)= **0 violations**(`aria-required-children` 通過 67 個節點)—— 這條是必驗的,2026-07-29 WM beta.95 錨例正是「修 `scrollable-region-focusable` 反而引爆 `aria-required-children`」。**機械閘 I16**:哨兵存在 / 0 高 / 不進無障礙樹、哨兵寬 === `clientWidth`、注入 20px 透明右邊框(與捲軸同型的內容盒縮減,同 I11b/I12 既有模擬手法)時哨兵跟著縮、還原後回原值。實測 518 → 498 → 518 與 507 → 487 → 507。**不依賴真捲軸**,所以在捲軸不佔版面的機器(overlay 捲軸)上也不是空轉(2026-12-20 更正:原寫「overlay 捲軸的 CI」已過時,CI 自 2026-10-13 起是 15px classic 捲軸,`data-table.spec.md`「捲軸」的 2026-10-13 更正) |

## 缺陷 R(釘選面板沒有自己的底)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| R | 「透明 border 之下 panel 底色照樣畫」的機制敘述指錯盒:pinned body panel 自己沒宣告底色,那 15px 露出的是 root 的 `bg-surface`。今天結果一樣(root 底色 = 列的視覺底色)所以看不出接縫,但**一旦 consumer 給列 zebra / 選取底色,最後一列的底色不會延伸進那 15px** | 列有自訂底色時 | 低 | **已修**(2026-09-04):兩個釘選面板自己宣告 `bg-surface`。`background-clip` 預設 border-box,所以面板有底色就會畫進下方那條透明 border 的讓位帶;沒宣告時露出的是 root 的底色 —— 今天同色所以看不出來,加上之後即使 consumer 給列 zebra／選取底色,讓位帶也永遠屬於表格表面而不是背後的東西。**今天零視覺差異**(root 本來就是 `bg-surface`)|

## 缺陷 X(編輯中的列被捲走就丟草稿)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| X | **編輯中的列被捲出虛擬範圍就被卸載,一般 inlineEdit 打到一半的草稿沒提交也沒提示就丟了**(覆蓋層編輯器草稿提在 DataTable、不丟,但捲走期間焦點掉到 body)| 開了虛擬捲動(有高度上限、沒分頁、超過 30 列)+ 編輯中把列捲出範圍(拖捲軸、滾輪,或 Mac 在輸入框裡按 End / PageDown)再捲回 | 高(資料遺失,無提示)| **已修**(2026-11-16,A25 拆出先上;2026-11-05 審查 D2 首次記錄):編輯中的列永遠留在虛擬範圍裡(`data-table.tsx` `editingRowIndexes` → rangeExtractor),捲出視窗只是看不到,捲回來編輯框、焦點與草稿都還在。找編輯列用 `cellEditId` 的反函式精確比(前綴之後必須正好是一個欄 id),不用「前綴相同」當「同一列」的代理【AI 推導 2026-11-16】。修前瀏覽器實測(HEAD 45d5543d 建置):roadmap 一般 inlineEdit 打 ZZ → 捲到底 → 捲回,值回到原值、沒有任何提示。閘 `scripts/gates/browser/data-table-invariants.mjs` I39(修前紅、修後綠)|

## 缺陷 W(外框變窄後捲軸凹槽卡住)改前全文

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

| # | 缺陷 | 觸發條件 | 嚴重度 | 狀態 |
|---|---|---|---|---|
| W | **不限高的表外框變窄後,釘選欄底下的捲軸凹槽卡住**(user 2026-12-08 轉述下游實錄:「1663ms:當下有15px的捲軸,ds量了一次,記下15 / 1757ms:欄寬算好,捲軸消失（內容寬1046=可見寬1046）,ds照剛才記下的15畫了凹槽. / 之後 ds 再也沒有重新量,凹槽就一直留著.」)。三區那一層是 `flex items-start`,表身不限高時高度跟內容走:水平捲軸出現 / 消失改的是表身**外框**高,內容盒不變;量捲軸的 ResizeObserver 觀察的四個元素(表身、表頭、列容器、寬度哨兵)預設都看內容盒、尺寸也都不變 → 欄寬重分配之前那一幀真的有 15px 捲軸、量到 15,捲軸消失後一次都不 fire,`hScrollbarGutter` 停在 15。缺陷 S 那一欄「RO 實際是對 border-box 變化才通知」由這件事推翻:預設的 RO 看的是內容盒,外框變了它不通知(2026-12-08 實測,第一行夾具外框 1100 → 1060:捲軸在的那一幀內容盒 860×120、外框 860×135,捲軸消失後外框 860×120;看內容盒的那支只在寬 900 → 860 時通知一次、捲軸消失時沒有通知,看外框的那支兩次都通知) | 捲軸佔版面的平台 + 有釘選欄(左或右,含列操作)+ 表身不限高 + 外框變窄到「重分配前一幀溢出、重分配後放得下」 | 中(釘選面板底下多一條 15px 空槽與讓位邊框,一直留著)| **已修**(2026-12-08,BL-362):表身另掛一支 `{ box: 'border-box' }` 的 ResizeObserver(同一支觀察者對同一個元素只能用一種盒),外框一變就重量;改正 `data-table.tsx` 兩處「捲軸出現/消失會改 content box → 必 fire」的註解。修前瀏覽器實測(436bf038 + 夾具建置,`ignoreDefaultArgs: ['--hide-scrollbars']`):兩張放得下的表縮窄 40px 後 2.5 秒凹槽一直 [15] / [15, 15]、面板下邊框同值、真捲軸 0。閘 `scripts/gates/browser/data-table-invariants.mjs` I58(放得下的兩張 300ms 內清掉且一直是 0;真有溢出的一張凹槽保留、高 = 真捲軸高;修前紅兩張、修後綠)。2026-12-13 BL-011 第 2 步:凹槽與讓位邊框整個退場,同一個性質改守「佔版面的代理捲軸」—— 欄寬重分配只改中間面板的寬,`data-table.tsx` 的尺寸觀察者另看中間面板(I58 改量法,見閘檔頭) |

## 已用實測推翻的疑慮(表頭 padding-right)

規則留在 `data-table-known-defects.spec.md`「六之二之一、兩容器架構的已知缺陷清單」。

**已用實測推翻的疑慮**:稽核擔心 header 的 `padding-right` 會讓水平捲動範圍比 body 少一個捲軸寬
(Chromium 對區塊容器 inline-end padding 不算進 scrollable overflow)。實測相反:
header `scrollWidth` 915 = body 900 + padding 15,兩邊捲動範圍都是 397,捲到最右端 header 與 body
`scrollLeft` 同為 397、每欄位移 0。**(2026-10-13 限定範圍)**:那次是在捲軸佔版面、表也有垂直捲軸時量的(header 尾端有 15px 讓位帶);「兩邊捲動範圍相等」在**沒有讓位帶**時不成立 —— 欄寬把手凸出 3px,表頭多能捲 3px,見上表 V。

## 列重排的鍵盤與單指標路徑(2026-12-23 整理前)

規則留在 `data-table-known-defects.spec.md`「列重排的鍵盤與單指標路徑」。

下列四條搬自 `packages/design-system/src/components/DataTable/data-table.spec.md`「無障礙」,除 (a) 外照原文,「上方」「`data-table-known-defects.spec.md`」「命名表」都指那一份規格:
- **列**的鍵盤拖曳已於 2026-09-06 拆除 —— 實測 Space 會啟動、按方向鍵後落點線消失、放下順序不變,
  屬「看似支援實則不能完成」。根因:`DndContext` 單一 sensors 由欄／列共用,而 dnd-kit 鍵盤座標
  自 activator 矩形起算;列的 activator 是貼表格左緣的 fixed 把手,不在任何列矩形內,
  `pointerWithin + rectIntersection` 因此永遠解不出 `over`。把手不再 spread `onKeyDown` 且 `tabIndex=-1`。
- **欄位**的鍵盤重排**可用且保留**(同手法實測:Category 由第 3 欄移至第 5 欄);
  其 activator 是 header cell,落在其他 header 矩形內,故 `over` 解得出。**`KeyboardSensor` 不得移除。**
- **(a) 已修(2026-12-04,0.1.0-beta.160)**:[WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
  要求拖曳功能須有「單指標、不需拖曳」的替代路徑,規範自身舉的例子即清單重排的「上移／下移」控制項。
  兩半都已補:DataTable(BL-084 + BL-029)做法只住 `packages/design-system/src/components/DataTable/data-table.spec.md` Row drag「點得到的替代路徑」;
  TreeView(列 ⋯ 選單四個搬移項)做法只住 `packages/design-system/src/components/TreeView/tree-view.spec.md`「點得到的替代路徑」。
- **待補(backlog)**:(b) 是否採用 TreeView 的 `Cmd/Ctrl+Shift+方向鍵`(`tree-view.spec.md`「鍵盤重排」那張表)作為加速器,研究中。
- **拖曳播報(已有,不是待補)**:列與欄位拖曳的螢幕閱讀器播報走全 DS 共用的 `packages/design-system/src/lib/drag-announcements.ts` `useDragAccessibility`
  (`role="status"` + `aria-live="polite"` 的 sr-only 區域;`data-table.tsx` 渲染 `drag.liveRegion`,TreeView 同一支,
  句型沿用 TreeView 的 `DEFAULT_REORDER_ANNOUNCEMENTS`),dnd-kit 自己那份英文 assertive 區域永遠是空字串。
  **念名稱 + 位置,永不念內部 id**(2026-12-01,BL-085;規則住 `packages/design-system/ds-canonical/references/drag-canonical.md` invariant 9):
  欄 = 欄名(上方「欄的名字」那一支,但**沒有** `headerName` 也不是字串標題時不退回欄 id,只念位置)、位置 = 看得見的資料欄裡第幾欄;
  列 = `type: 'title'` 欄這一列的值【AI 推導 2026-12-01:可開啟的文字欄就是這一列的名字,見命名表 `type: 'title'`】,表格沒有 title 欄就只念位置、
  位置 = 同一層第幾列。字經 I18nProvider `drag-announcements` 換(`kindRow` / `kindColumn`、`pickedUp` / `moved` … 句子是函式鍵)。
