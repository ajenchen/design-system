#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**連續手勢與平滑捲動的滑鼠滾輪,送出的任何一幀,中央捲動區都不得有任何一帶是空的** —— 而且**不得為了達成它而讓幀距或長工變差**。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#收到位置的那個畫面更新就畫完 「主執行緒每一次送出畫面,表身可視範圍內的列都已經掛上」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「一次重畫移動了一個視窗高以上時,新掛的列不得超過 8」
 * @gate-contract
 *   保證: 快速捲動時使用者看得到的畫面不會塌(中央區不出現空白帶、不出列殼),
 *         以及相對 main 沒有真實的效能回歸
 *   紅: 把列內容強制隱藏(selftest 正對照)→ 呈現幀數塌下來、空白偵測器必須紅並指名該趟
 *   綠: 沒弄壞時必須綠,而且**不是抽籤** —— 這是本閘 2026-09-19/20 連紅三次學到的:
 *        (a) 比值判定比**聚合量**(長工合計、平均幀距),不直接比尾端統計(單趟最大)。
 *            同一份建置實測:單趟最大幀距 215 vs 311(±45%)、長工合計 main 自己 849–1552(1.83×),
 *            而門檻是 1.25× —— 噪音比門檻寬時紅綠都不帶資訊。
 *            例外只有一項,而且判法不同(2026-12-22):「捲動中最長多久沒有新畫面」(lib `stillPictureStats`)。平均看不到「大部分很順、
 *            中間停一下」。它能判是因為 9 月之後多了兩樣東西:超過 1.5 倍也要分布分得開才紅(R1d)、同一份參考自己比(A/A)不乾淨時
 *            要兩份參考都紅才紅。歷史資料重算(CI 338 組 = 每輪 × 每種跑法):同結構比較 179 組 0 組紅,參考是三容器、受測是單一捲動盒的
 *            159 組裡 3 組紅(滑鼠滾輪 1.31 / 1.67 倍、釘選欄 1.38 倍),那 3 組的平均幀距全部判過。
 *            時刻取合成器畫出那一張的時刻,不取截圖的時間戳(lib/cdp-trace-summary.mjs `castDrawTimes`:截圖停一陣子之後會晚約 250ms 才補拍)。
 *            **截圖讀法為什麼會多算停捲那一次重畫**(2026-12-23,CI 51244577210 的 1.51 倍就是它):截圖擷取器停手前後擋掉更新(追蹤裡的 `FpsRateLimited`),
 *            停手後 3–10ms 上了螢幕的完整畫面沒被拍到。表格停捲 150ms 後會再重畫一次(只多掛畫面外的列),擷取器拍到的是這一次,就記成「晚 220ms 才有新畫面」。
 *            停捲後不再重畫的建置拿到的是補拍,算得回原本的時刻 —— 同一把尺兩種待遇。現在兩版都用同一條:拍到時的捲動位置與可視列,在前面某一次沒拍到的更新
 *            就已經是這樣(`contentAtOf`,頁內每一影格的取樣)→ 算那一次;可視列還沒掛齊、還沒有字就不往回算,真的停住照紅。門檻與比法沒動。
 *            沒改的一條:捲動途中畫了但沒拍到、之後內容又變了的那一張,兩版都不算新畫面(所以這個數字仍可能比實際上螢幕長幾十毫秒)。
 *            `scripts/gates/browser/data-table-scroll-perception.mjs` 印的同名數字由這一項判。
 *            跟 main 比的每一項都只看中央區,兩份建置量的那一塊不一樣大 = 儀器失效紅(lib `centerBoxDiffers`)。釘選欄不拿來比:兩容器的建置
 *            釘選欄在另一個捲動盒,捲得快時停在舊的列號,畫面上有字但字是錯的,算進來會被讀成「有內容」;列號對不對由
 *            `scripts/gates/browser/data-table-pinned-alignment.mjs` 判,不跟 main 比。
 *            一趟的雜訊(CI 338 組裡參考自己跑兩份,每份 3 趟交錯):單獨一趟跟同組中位差到 1.6–1.9 倍、一趟對一趟有 2–8% 超過 1.25 倍;
 *            三趟取中位再比,九成在 1.06–1.19 倍內。所以判的是交錯三趟的中位,單獨一趟跳高不會紅(判定表 = `scripts/tests/lib/test-fast-scroll-gate-policy.mjs`)。
 *            「只剩骨架底多久」只印不判:它含合成器自己先捲過去的那一段,長短跟著機器走;判的是下面 (d) 主執行緒送出的那幾幀。
 *        (d) 主執行緒送出的每一幀,可視範圍都有列(2026-12-22;lib `uncoveredMainFrames`):捲動中每一筆 rAF 取樣,掛著的列要蓋滿可視列帶,
 *            0 幀才過,與機器快慢無關(收到位置的那個畫面更新就畫完,就不會缺)。`--selftest` 每次另跑一趟「捲動事件晚一個畫面更新才到表格」,必須紅。
 *            例外(BL-905):捲得比重畫快時元件一次只補幾列,那幾幀改成要求至少看得到一列;另判「落後時一次換幾列」(lib `lagFreshDecision`):
 *            一次重畫移動了一個視窗高以上時,新掛的列不得超過 8。`--selftest` 讓每個畫面更新都剛好移動 1.5 個視窗高(跟機器快慢無關)、多忙等 120 與 400ms,關掉分批每一次都要紅、開著每一次都要過。
 *        (e) 捲動時重算樣式的元素數不得超過參考的 1.5 倍(2026-12-22;lib `restyleDecision`;計分的追蹤趟在快捲量完之後,另外一次捲一列、捲 12 次量:
 *            快捲一次換十來列、本來就要重算大半個容器,規則寫壞只多三成;一次換一列時差好幾倍)。`--mode=pinned --selftest`
 *            另跑兩趟:原樣與注入一條「主體是 `*` 的相鄰兄弟規則」,後者必須超過。
 *        (b) 兩邊沒有任何會進 bundle 的原始碼差異時,**明確跳過比值判定**並印出理由
 *            (那種情況下它量到的只有 runner 的排程雜訊)。絕對門檻與目的地判定不受影響,照跑。
 *        (c) 比值超過 1.25 ≠ 已證明變慢(2026-10-14):長工合計與幀距 1.5 倍以上要雜訊撐得住才紅(秩檢定分得開、或對數 Welch t
 *            p ≤ 0.05、或兩邊都只有 1 趟;R1d,38346602 長工合計 5.96× 是快 runner 上的門檻統計量雜訊,同一份程式碼 21e25346 是 1.01×),
 *            否則走灰區同一條路;中央區最長連續空白照舊超過 1.5 倍直接紅(放寬的證據不適用於它,見 `RATIO_CHECKS`),但另有白幀張數地板:
 *            分支要比參考(A/A 那份有量到時取兩份較多的)多出超過 2 張(3 張起)的連續白幀才紅,參考是不是 0 同一條式子(lib `blankDecision`,
 *            2026-11-16 覆核二 MF-R1)。白幀張數數不到「整片白而且不變」(截圖串流不重送,持續的白只算 1 張),所以持續空白另由 pinned 步驟
 *            (帶 --trace)的 CDP 追蹤「有缺圖的合成幀數」判:同一條式子、地板 15 張(lib `checkerboardDecision`,A25 覆核二修補;
 *            2026-12-17 單位由事件筆數改成張數:事件是每張幀、每個缺圖的層各一筆,單一捲動盒每列兩個黏住圖層把筆數灌大(同一輪 258–383 筆 = 25–32 張),
 *            層數不是「白了多久」。對照組(同機 n=3):AG Grid 37 示範頁與緩衝 0 列的建置紅,main、單一直向捲動盒、現行結構過;
 *            數字、像素並排欄位與已知限制住 spec「持續空白」的「單位」);
 *            追蹤資料缺 = 儀器失效紅。1.25–1.5 的灰區先算單側精確
 *            Mann–Whitney,分得開才紅,分不開才交錯加量再判(lib `refRatioDecision`;1ef86547 零個執行期檔案改動
 *            卻量到 1.38×)。≤ 1.25 與舊判準逐位元相同。要不要加量只問 lib `nextExtraRound`:每一輪(含第一輪)
 *            先用這種跑法最慢那趟估一輪、對**整個 job 共用**的預算檢查,這種跑法已有一項判紅就不加。
 *        (d) 幀距只算「畫面推進的幀」(lib `advanceGapStats`):6b5d8b61 以前的 Tag 列在每個捲動長工後面多送一張
 *            只補畫「+N」的幀(Q1 修掉的中間錯誤畫面),舊指標(合成器送出的全部呈現幀)把它當順暢度 ——
 *            676a298e 之後 CI 釘選區 1.36 / 1.69 / 1.84× 就是這個(兩側長工合計相同、分支呈現幀少將近一半;本機把
 *            連不到的頭像藏起來即重現舊指標 1.82×、新指標 0.98×,同建置自比 1.02×;合成回歸「每次判斷多忙等 2ms」
 *            新指標照樣紅)。gesture / mouse 幾乎每張呈現幀都推進,新指標 ≈ 舊指標,一起換只為同一個定義;
 *            676a298e 之後這兩種跑法幀距略高的原因不明,不是補畫幀,本次不宣稱修好。
 *   量不到(2026-12-23;數字 → BL-011 證據「4-22」):**真的滑鼠滾輪快滾時,使用者會有多久看不到字、會不會閃白**。本閘用檢查工具(CDP)送滾輪,
 *        表格主執行緒忙的時候,瀏覽器把這些滾輪扣著,忙完才一次放行好幾格 —— 等於幫畫面踩了煞車:同一份建置、同一個瀏覽器,約 2.7 秒裡換 23–31 次畫面,
 *        視窗系統送的真滾輪是 125–138 次。所以這裡印的「只剩骨架底多久」不能當使用者看到的長短,量到的閃白也多半是一次跳太遠造成的。
 *        本閘判的是兩份建置在同一種送法下誰比較差,以及主執行緒送出的每一幀有沒有列,這兩件不受影響。
 *        容許張數:連續手勢 0 張;滑鼠滾輪、釘選欄上滾輪跟參考比,多出超過 2 張(3 張起)才算;參考是 0、或比值判不了時,兩者另有最長 600ms 的絕對上限(原因見規格「零空白不變條件」的機械閘)。
 *        沒有改成真滾輪:要有視窗的瀏覽器加一個虛擬螢幕與送滾輪的系統工具,CI 的瀏覽器 job 現在都沒有,穩不穩也還沒量過。
 *        (e) 長工歸因每次都印(R1d,lib/long-frame-attribution.mjs):Long Animation Frames API 記下超過 50ms 的影格裡,時間花在
 *            哪個檔的哪個進入點(JS / JS 逼出的樣式版面 / 瀏覽器渲染 / 沒列為進入點的工作),各 build 並排。比值紅了先看這張表再決定
 *            要不要消融產品程式碼(M32 儀器錨例 (h))。`--attribution=off` 只給對照組;`--attribution=cpu` 另開 1ms 取樣 profile 看長影格裡的
 *            自身時間落在哪個檔(本機調查用,不在 CI 開)。
 */
/**
 * DataTable 快速捲動「中間區空白」儀器 —— 2026-09-09
 *
 * 背景:user 在真實 Chrome(Netlify 分支預覽)快速滾輪捲「專案排程全功能整合」時,左釘選 ID 欄與右側動作欄有畫、
 * 中間整片白,而 main 的 storybook 幾乎不會。既有閘 `scripts/gates/browser/data-table-scroll-cost.mjs` 用 60px 步進、換列後才量,
 * 全綠 —— 它量的是「主執行緒做了多少事」,不是「使用者看到什麼」。本儀器改量真實情境:連續滾輪、每一幀看畫面。
 *
 * 為什麼會「左右有畫、中間白」(量測設計的依據):
 *   - 三個區各自是捲動容器,只有 center 真的捲(`data-table.tsx` 三區容器段,`overflow-y-auto` 的 [data-datatable-hscroll]);
 *     左右釘選面板 `overflow-hidden`,由 `onCenterBodyScroll` 在 scroll 事件裡寫 `scrollTop` 同步(data-table.tsx `onCenterBodyScroll`)。
 *   - 滾輪捲 center 走瀏覽器原生路徑:合成執行緒先把 layer 位移,主執行緒下一幀才收到 scroll 事件;
 *     react-virtual 在 scroll 事件內 `flushSync` 重繪(node_modules/@tanstack/react-virtual/dist/esm/index.js:16),
 *     overscan 只預先掛 5 列(data-table.tsx `DataTableInner` 的 `overscan = 5` 預設值)。
 *   → 主執行緒一幀沒跟上,合成執行緒已經把視窗推到「還沒掛任何列」的區域 = 中間白;左右面板要等主執行緒
 *     才會動,所以停在舊位置、看起來「有畫」。這個機制在 DOM 層看不到(rAF 時 DOM 永遠是一致的),
 *     只能從「兩個主幀之間捲了多遠」對「上一幀已渲染的範圍」推算 —— 本儀器的「預估 paint 空白」就是這個。
 *
 * 量什麼(每一幀 requestAnimationFrame 取樣):
 *   (1) DOM 空白率 = (中間區缺列 + 中間區有列但所有格子沒內容)/ 左釘選面板在視窗內的列數
 *       視窗內 = 該列 rect 與 center 容器 rect 垂直相交;格子有內容 = textContent 非空或有子元素。
 *   (2) 預估 paint 空白率 = 1 − |[0,H] ∩ (上一幀已渲染列範圍 − 本幀捲動位移)| / H
 *       H = center clientHeight;已渲染範圍 = 第一列 top 到最後一列 bottom(相對 center)。
 *       滾輪(page.mouse.wheel)模式下這就是合成執行緒真的畫出來的東西;JS 直接寫 scrollTop 的模式沒有合成超前,
 *       這個數字是「若由合成執行緒推進會看到的」。
 *   (3) Long Task(PerformanceObserver longtask):個數、最長、合計;主幀間隔(dt)最大/平均。
 *   (4) 主執行緒 script 時間、layout / style 次數(CDP Performance.getMetrics 差分;機器相關,只印)。
 *   (5) 每幀 React commits / scroll 事件數(DevTools hook 樁 + capture scroll listener)。
 *
 * 捲動情境(--mode,逗號分隔):
 *   wheel  :對 center 容器 dispatch `wheel`(deltaY 300/400/500/600 輪替,每 16ms 一次,連續 40 次)。
 *            合成的 WheelEvent 沒有預設動作(untrusted),所以自己補 `scrollTop += deltaY`。
 *   pinned :「滑鼠停在 ID / 選取欄上捲」的唯一覆蓋(2026-09-29,總帳 OE7;mouse / gesture 都對準中央區)。
 *            2026-11-05(待辦總帳 Q2b)起釘選面板就在共用捲動盒裡,釘選欄上的滾輪是**瀏覽器原生**捲動(修前靠 makeBindPinnedPanel 轉發,
 *            合成的 untrusted wheel 事件才驗得到那個轉發器);原生捲動只有真輸入才會發生,所以改成跟 mouse 同一條路徑
 *            (CDP `Input.dispatchMouseEvent mouseWheel`,trusted),只是指標停在左釘選面板看得見的那一塊上。
 *            scrollTop 沒動 → 直接紅(產品缺陷:釘選欄吃不到滾輪)。
 *   mouse  :CDP `Input.dispatchMouseEvent mouseWheel`(trusted,走真的輸入管線與合成執行緒;不等回應,照 16ms 節奏丟)。
 *   gesture:**真實呈現幀(2026-09-09,Codex R8 駁回「預估 paint 空白」後改用)**:CDP `Input.synthesizeScrollGesture`(走原生輸入管線與
 *            合成執行緒,--gesture-px / --gesture-speed)+ `Page.startScreencast`(合成器實際送出的每一幀)。每一幀把中央捲動區切成
 *            40px 帶,帶內(避開分隔線)完全沒有墨跡 = 空白帶;同時每幀數 DOM 裡的列殼(`[data-row-shell]`)。量得到:空白幀數、
 *            最大空白帶數、最長連續空白 ms(按幀時間戳)、空白面積×時間、殼出現幀數。這才是使用者看到的東西。
 *   之後靜止 1 秒(--settle-ms)繼續取樣,看空白要多久才補回。
 *
 * 用法:
 *   node scripts/gates/browser/data-table-fast-scroll.mjs [--static=<dir>] [--label=<名>] [--runs=3] [--mode=wheel,mouse]
 *     [--builds=main=<dir>,branch=<dir>](多個 build 對照,取代 --static/--label)
 *     (某一份寫成 `<名>=<dir>#<頁面網址>` = 不是 Storybook 的頁面,例:標竿 AG Grid 37 示範頁 `AG=<dist>#/index.html?q=pin500`,
 *      量測屬性在頁內補上,只供本機四組同機對照,CI 不帶)
 *     [--story=<id>] [--viewport=1400x800] [--dpr=1](deviceScaleFactor,Retina 用 2)[--smooth=on|off](off = --disable-smooth-scrolling)
 *     [--cpu-throttle=1](CDP Emulation.setCPUThrottlingRate;4–6 約等於 GitHub ubuntu runner,重現慢機器的白區)
 *     [--ticks=40] [--tick-ms=16] [--settle-ms=1000] [--start=<px>](起始 scrollTop,預設 0)
 *     [--shots](mouse 模式在第 15 / 30 個滾輪事件後 + 靜止後各用 CDP 截圖,量中間區與左面板的近白像素比例 —— 直接看畫面;靜止那張是基準)
 *     [--profile=<dir>](另跑一次 CPU profile,寫 <dir>/<label>-<mode>.cpuprofile + .json,印 self time 前 15 名與 minified 原始碼片段)
 *     [--json=<path>](寫全部 run 的原始資料)
 *     [--gesture-px=6000] [--gesture-speed=12000](gesture 模式的距離與速度,px 與 px/s)
 *     [--css=<css>](消融實驗:載入後注入一段 CSS,同一個 build 比較有無 —— 2026-09-09 用它抓到列殼的脈動動畫讓光柵追不上)
 *     [--assert-max-blank-ms=<ms>] [--assert-max-shell-frames=<n>](gesture 模式的閘:最長連續空白、出現列殼的幀數;給了才當閘)
 *     [--assert-max-paint-blank=<0..1>] [--assert-max-dom-blank=<0..1>](wheel / mouse 模式的舊閘;預估值只做診斷,不是白屏證據)
 *     [--selftest](對照組,見下)
 *
 * 滑鼠滾輪(--mode=mouse)在 CI 每份固定 9 趟、不看結果加跑(lib FIXED_TRIPS)。它會錯多少(重抽推算,抖動縮到 CI 的程度,三種散布):
 *   真的是 1.33 倍時誤紅 0.0% / 1.7% / 0.7%;真的是 1.6 倍時仍會漏 13% / 11% / 11%;真的是 1.8 倍時漏 0.5% / 0.1% / 0.0%。
 *   只算推進幀距這一項,不含長工合計等其他項。也沒有算進換時段的漂移:同一份建置隔半小時,比值從 1.08–1.11 變成 1.25–1.26,實際的誤紅可能更高。
 *
 * 對照組(--selftest,M32「儀器要先有對照組」):
 *   (a) 往左面板注入 5 列 React 不認識的假列(中間沒有對應)+ 1 列兩邊都有但中間格子空 → DOM 空白必須量到 ≥ 6 列;
 *   (b) 第 20 個滾輪事件前主執行緒忙等 150ms → long task 必須量到 ≥ 100ms,且忙等後的預估 paint 空白必須 > 0;
 *   (c0) gesture 公式對照(純函式):正常@0 / 空白@100 / 正常@110 必須算成 10ms(不是 100)、三張取樣一張有殼必須算成 1 幀;
 *   (c) gesture 模式兩組對照:負對照 = 500 列**不虛擬化**的靜態頁(同幾何)用同一手勢捲,呈現幀必須 0 空白帶(高速位移本身不會被誤判成白);
 *       正對照 = DataTable 每個 scroll 事件主執行緒忙等 120ms,呈現幀必須量到 ≥ 3 幀空白(該紅會紅)。
 *   任一沒紅 / 該綠沒綠 = 儀器壞了,exit 1。
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir, cpus, loadavg, platform, release } from 'node:os'
import { join, dirname, basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, launchBrowser, openStory, StoryRenderInstrumentError, INSTRUMENT_FAIL_MARKER, untilSettled } from '../../lib/launch-browser.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { dtVisibleBand } from '../../lib/data-table-visible-band.mjs'
import { spawnSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { startTrace, summarizeTrace, restyledElements, findMark, layerTreeSnapshot, traceTable, castDrawTimes, CAPTURE_TRACE_CATEGORIES, TRACE_CATEGORIES, TraceInstrumentError } from '../../lib/cdp-trace-summary.mjs'

/**
 * 相對 `ref`,本 HEAD 有沒有任何**會進 runtime**的原始碼差異。
 *
 * 只認 packages 與 src 兩個資料夾底下的 `.ts/.tsx/.js/.jsx/.css` —— 那些才會被打包進 bundle(判斷式是下面那個正規式)。
 * 版號 bump(`.json`)、scripts、.github、治理文件都不進 bundle。
 *(這兩行的資料夾名刻意不加引號:依改動選 job 把原始碼裡加引號的路徑當成「這支閘讀的範圍」,註解不是讀檔 —— BL-340「閘的輸入縮到真的讀的」。)
 *
 * 讀不到 git 或 ref 不存在 → 回 true(**保守**:寧可照跑比值閘,也不要因為看不到而靜默跳過)。
 */
function runtimeSourceDiffers(ref) {
  // ref 要先解析得到才有意義。**CI 上沒有本機 `main` 分支**(PR checkout 只拿 head/merge ref),
  // 只有 `origin/main` —— 這一行寫死 `main` 的話,git 會失敗、走保守 fallback,於是「零改動就跳過」
  // 在**唯一需要它的環境裡一次都不會生效**。2026-09-20 實測:本機跳過、CI 照跑照紅。
  // 下面的三點 diff 從合併基底算起,跟 CI 的參考建置(ci.yml `build-reference-artifact`,git merge-base HEAD origin/main)是同一個 commit。
  const resolved = [`origin/${ref}`, ref].find((candidate) => (
    spawnSync('git', ['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`], { encoding: 'utf8' }).status === 0
  ))
  if (!resolved) return true
  const run = spawnSync('git', ['diff', '--name-only', '-z', `${resolved}...HEAD`], { encoding: 'utf8' })
  if (run.status !== 0 || typeof run.stdout !== 'string') return true
  return splitNulPaths(run.stdout).some((f) => /^(packages|src)\/.*\.(tsx?|jsx?|css)$/.test(f))
}
import { attributeLongFrames, compareAttribution, cpuInLongFrames, licenseHint, longTaskCoverage } from '../../lib/long-frame-attribution.mjs'
import { pinnedMechanismPlan, pinnedComparable, gpPointerLabels, aaMechanismCheck, blankDecision, longestBlankRun, ZERO_REF_BLANK_FRAMES, checkerboardDecision, CHECKERBOARD_FLOOR, uncoveredMainFrames, lagFreshDecision, LAG_FRESH_ROWS, restyleDecision, RESTYLE_RATIO_LIMIT } from '../../lib/fast-scroll-gate-policy.mjs'
import { DEFAULT_GESTURE_PX, classifyRun, mayAddTrips, mixedAdvanceBasis, confirmPending, confirmRoundFits, settleConfirm, graySpentMs, CONFIRM_TRIPS, CONFIRM_JOB_BUDGET_MS, median, gateVerdict, CEILING_FACTOR, longTaskLimit, refRatioDecision, ratioZoneText, ratioLimitsFor, advanceGapStats, contentAtOf, stillPictureStats, stillOnDrawnClock, takeStillFrom, STILL_RETRIES, nextExtraRound, extraRoundPlan, readExtraLedger, chargeExtraLedger, aaNoise, combineWithAA, roundOrderOf, AA_SUFFIX, AA_NOISE_SHARE, BLANK_RATIO_LIMIT, RATIO_HARD_CAP, RATIO_ALPHA, MAX_EXTRA_ROUNDS, EXTRA_ROUNDS_JOB_BUDGET_MS, centerBoxDiffers } from '../../lib/fast-scroll-gate-policy.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (name, def) => { const hit = process.argv.find((a) => a.startsWith(`--${name}=`)); return hit ? hit.slice(name.length + 3) : def }
const flag = (name) => process.argv.includes(`--${name}`)
const STORY = arg('story', 'design-system-components-datatable-展示--roadmap-all-in-one')
// ID 欄(左釘選)固定成 100:範例自己畫 160,main 上還是 100 而且不認得這個參數(網址帶了也不影響)。不固定的話兩份建置的中央區差 60,
// 下面「中央區不一樣大 = 儀器失效」會紅。只固定量的那張表,判準與門檻不動;160 的畫面由其他不跟 main 比的檢查看(BL-1488)。
const STORY_QUERY = `id=${encodeURIComponent(STORY)}&viewMode=story${STORY.endsWith('--roadmap-all-in-one') ? '&args=idColumnWidth:100' : ''}`
const RUNS = Number(arg('runs', 3))
const MODES = arg('mode', 'gesture').split(',').map((s) => s.trim()).filter(Boolean)
const TICKS = Number(arg('ticks', 40))
const TICK_MS = Number(arg('tick-ms', 16))
const SETTLE_MS = Number(arg('settle-ms', 1000))
const START_PX = Number(arg('start', 0))
// 預設是**壓力值**:平均 450px × 每 16ms = 約 28,000 px/s,遠超過人用滾輪捲得出來的速度
// (Chrome 一格約 100px;連續快滾大約 500–1,000 px/s,觸控板猛甩約 3,000–5,000 px/s)。
// 壓力值的用途是把「合成器跑在主執行緒前面」這件事放到最大,不是模擬真人。
// `--deltas=100,120` 之類可以改成真人區間 —— 判斷「user 實際會不會看到」要用真人速度量,
// 拿壓力值的數字宣稱「user 會看到」是誇大(2026-09-12 加,起因:本機壓力值 8-12 幀空白、CI 0 幀,
// 差別其實是每秒捲多少 px,不是誰比較好)。
const DELTAS = arg('deltas', '300,400,500,600').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0)
if (!DELTAS.length) { console.error('✗ --deltas 必須是正數清單(例:--deltas=100,120)'); process.exit(1) }
const [VW, VH] = arg('viewport', '1400x800').split('x').map(Number)
const DPR = Number(arg('dpr', 1))
// 2026-09-09:CI(ubuntu runner)比 Mac 慢,R17 的緊急殼觸發在慢機器失效(6000px/s 白區 918–1027ms);本機用 CDP CPU 節流重現。
const CPU_THROTTLE = Number(arg('cpu-throttle', 1))
const SMOOTH = arg('smooth', 'on')
const SHOTS = flag('shots')
const PROFILE_DIR = arg('profile', '')
const JSON_OUT = arg('json', '')
// `--trace=<dir>`(2026-11-16,A25):另跑 CDP Tracing 的追蹤趟,存每條執行緒忙碌 / 合成幀 / render pass / quad / checkerboard / EventLatency 摘要
// + gzip 原始 trace + 靜止時的 LayerTree 摘要,並排表印進 log —— 比值紅的當下不用下載就看得到成本在哪條執行緒(lib/cdp-trace-summary.mjs;
// headless 下每幀時間無效,CPU 工作量有效,M32 儀器錨例 (g))。Tracing 本身有開銷,所以追蹤趟一律與量空白 / 長工 / 幀距的量測趟分開跑。
//   · pinned + `--ref`(`traceJudged`):**計分**(2026-11-16 A25 覆核二修補)—— 三份建置(含 A/A 那份)× `--runs` 輪、同一套輪轉,
//     每趟有缺圖的合成幀數(`checkerboardFrames`;事件筆數並排印、不進判定)進 RATIO_CHECKS.checkerboard(持續空白;lib `checkerboardDecision`)。追蹤資料缺 → 儀器失效紅。
//   · 其餘模式:參考與受測各 1 趟,不計分(checkerboard 的地板只用 pinned 的同碼資料定過)。
const TRACE_DIR = arg('trace', '')
const ASSERT_PAINT = arg('assert-max-paint-blank', '')
const ASSERT_DOM = arg('assert-max-dom-blank', '')
const SELFTEST = flag('selftest')
// `--ref=<label>`:把某個 build label 當成參考點(通常是 main),空白改判「本 build ÷ 參考 ≤ 比值上限」。
// 為什麼不是絕對門檻、也不是忙等對照:見 lib 的 refRatioVerdict 註解(忙等對照會飽和,量不出真實差距)。
const REF_LABEL = arg('ref', '')
// **A/A 對照**(2026-11-16,A28;lib `aaNoise` / `combineWithAA`):有 `--ref` 時自動多量一份 `<ref>~aa` —— 同一個目錄、
// 獨立的靜態伺服器與凍結快照(`serve()` 每份各自凍結),三份輪轉(lib `roundOrderOf`)。branch 對 ref 的判定不變,A/A 只當修正子,
// 而且**每一跑都算、都印、都寫進 --json**(不受「零執行期差異就跳過」影響:零差異的 PR 正好是最乾淨的 A/A 樣本)。
// `--aa=off` 只給本機實驗;`--aa-throttle=<倍率>` 只對 `<ref>~aa` 那一頁開 CDP CPU 節流 —— A/A 偵測器的對照組(必須印「A/A 不乾淨」、
// 不得把分支判紅、也不得沒印就放行)。
const AA_MODE = arg('aa', 'on')
if (!['on', 'off'].includes(AA_MODE)) { console.error(`✗ --aa 只接受 on / off(得 ${AA_MODE})`); process.exit(1) }
const AA_LABEL = REF_LABEL ? `${REF_LABEL}${AA_SUFFIX}` : ''
const AA_THROTTLE = Number(arg('aa-throttle', 1))
const isAA = (label) => !!AA_LABEL && label === AA_LABEL
// 受測 build = 不是參考、也不是參考的 A/A 那一份
const isTested = (label) => label !== REF_LABEL && !isAA(label)
const BUSY_AT = 20, BUSY_MS = 150
const GESTURE_PX = Number(arg('gesture-px', DEFAULT_GESTURE_PX))
const GESTURE_SPEED = Number(arg('gesture-speed', 12000))
// ── 目的地閘(2026-09-12)──────────────────────────────────────────────────────
// 本檔其餘的 `--assert-*` 都是**相對**判準(本 build ÷ `--ref` ≤ 比值上限),它們擋的是「比 main 差」。
// user 2026-09-12 原話:「你知道main只是低標嗎?理想上data table整體互動和體驗越順暢越好」
// ——「不比 main 差」是地板,不是目的地。整份閘只有地板 = 把 main 寫成了天花板。
//
// 這一條是**絕對**的,而且刻意與機器速度無關:
//   「連續手勢與平滑捲動的滑鼠滾輪,送出的任何一幀,中央捲動區都不得有任何一帶是空的。」(本閘只有連續手勢用絕對的 0 張判,原因見檔頭「量不到」)
// 它做得到與機器無關,是因為滿足它的機制(未掛載區預先鋪好骨架底)成本固定、由合成器搬運,
// 機器再慢也畫得出來 —— 慢機器該退化的是「多久看到真資料」,不是「看到白的」。
// 對偶條件(「不應該為了達成此目的而讓體驗和互動卡頓」,同一則 user 訊息)仍由上面的相對閘擋:
// 幀距與長工不得比 `--ref` 差 —— 兩條合起來才是完整的目的地,單獨任一條都可以被作弊繞過。
const ASSERT_BLANK_FRAMES = arg('assert-max-blank-frames', '')
const ASSERT_BLANK_MS = arg('assert-max-blank-ms', '')
/** 主執行緒單一任務上限 / 合成器送出的幀距上限。
 *
 *  **為什麼要補**(2026-09-11,user:「連 hover table row 的反應都是延遲很久」):這支閘一直有量長工與幀距,
 *  但**從來沒有斷言**,只印在表上。於是一版把主執行緒最長任務從 66ms 推到 661ms 的改動照樣全綠放行 ——
 *  那個 661ms 會把所有輸入(hover、點擊)一起卡住,使用者感受到的就是「反應延遲很久」,而空白
 *  斷言完全看不見它。任何超過 ~200ms 的主執行緒任務都是人感覺得到的停頓(web.dev INP 指引同一量級)。 */
const ASSERT_LONG_TASK_MS = arg('assert-max-long-task-ms', '')
const ASSERT_FRAME_GAP_MS = arg('assert-max-frame-gap-ms', '')
// **任何機器、任何速度都不先畫灰列**(data-table-scroll-performance.spec.md「不先畫灰列」)→ 出現一幀就紅,不看機器快慢。
// 沒有這條時,一個只看位移就出殼的版本全綠出貨,user 的 Chrome 一次普通滾輪就把整個視窗 14 列全變骨架(2026-09-11)。
const ASSERT_SHELL_FRAMES = arg('assert-max-shell-frames', '')
// 正對照的忙等,**120 → 15ms**(2026-09-14)。
// 120ms 是骨架底還不存在的年代訂的:那時只能靠塞住主執行緒逼出空白。現在正對照會直接把骨架底
// 與列殼藏掉,空白主要靠那個。而過重的忙等會**把量測通道本身餓死** —— CI 上正對照一度只送出
// **9 幀**(本機 64-68),於是一幀空白都抓不到,被報成「儀器有偵測器沒反應」,誤診成偵測器壞掉。
// 不節流(= CI 條件)實測,每格兩跑:
//     busy   0ms → 呈現 66-67 幀、空白 7-8 幀、最長 34ms     ← 訊號太弱,離門檻(≥3)太近
//     busy  15ms → 呈現 66-67 幀、空白 55 幀、最長 817ms     ← 串流健康且訊號強
//     busy  30ms → 呈現 67 幀、空白 58-59 幀、最長 990-1031ms
//     busy  60ms → 呈現 66 幀、空白 59 幀、最長 1134-1168ms
// 15ms 已經拿到全部訊號,再加重只是增加餓死風險。保留 `--busy-ms` 旋鈕供實驗。
const SCROLL_BUSY_MS = Number(arg('busy-ms', 15))
// 「落後時一次換幾列」對照組每次捲動多忙等多久。落後由排位移的方式保證(runOnce 的 lagBusyMs),忙等只決定主執行緒卡多久,夾住元件的停捲判定(150ms):
// 120 = 比它短;400 = 比它久,捲動中不得被當成停住而退回整窗(2026-12-25 抓到過)。
const LAG_CONTROL_BUSY_MS = [120, 400]
const LAG_CONTROL_STEPS = 10 // 每步 1.5 個視窗高,10 步還在這則範例的捲動範圍內
const LAG_CONTROL_MIN = 5 // 一趟至少要有幾次落後的重畫才判;不到就重跑
const LAG_CONTROL_TRIES = 3
// 第三階對照組(強制隱藏列內容)在 `--selftest` 裡**每次都驗**,不管前兩階有沒有紅 —— 快機器上前兩階就通過了,
// 第三階平常跑不到,不驗就是另一個沒被證明會紅的綠燈(M32)。它只多跑一趟 runOnce(約 20-30 秒),
// 不是再跑一整支 selftest:2026-09-15 曾用第二次呼叫(`--selftest-force-ink`)做這件事,
// 把 CI 的 DataTable 像素 job 從 20 分推到 25 分逾時被砍,當天拆掉。
// 長工歸因(lib/long-frame-attribution.mjs):預設開。`--attribution=off` 只用在對照組(證明觀測器不改變被量的東西)。
// `--attribution=cpu`:另外在量測趟裡開 1ms 取樣的 CPU profile,看長影格(與 long task)裡的自身時間落在哪個檔。本機調查用:
// 取樣每 1ms 打斷一次主執行緒,開了之後的長工 / 幀距數字不能拿去跟沒開的比,只看檔與檔之間怎麼分,所以 CI 不開。
const ATTRIBUTION_MODE = arg('attribution', 'on')
if (!['on', 'off', 'cpu'].includes(ATTRIBUTION_MODE)) { console.error(`✗ --attribution 只接受 on / off / cpu(得 ${ATTRIBUTION_MODE})`); process.exit(1) }
const ATTRIBUTION = ATTRIBUTION_MODE !== 'off'
const CSS_INJECT = arg('css', '') // 消融實驗用:載入後注入一段 CSS(例:關掉某個動畫),同一個 build 比較有無
const BUILDS = arg('builds', '')
  // `<名>=<dir>#<頁面網址>`(2026-12-16 BL-011 四組同機):標竿 AG Grid 37 本身的示範頁(不是 Storybook)—— 量測前在頁內只加 DS 量測屬性(INIT 的 ag 段),
  // 不改版面;只供本機對照量測用,CI 不帶。
  ? arg('builds', '').split(',').map((s) => { const i = s.indexOf('='); const [d, u] = s.slice(i + 1).split('#'); return { label: s.slice(0, i), dir: resolve(d), ...(u ? { url: u, ag: true } : {}) } })
  : [{ label: arg('label', 'build'), dir: resolve(arg('static', process.env.DT_STATIC || join(REPO, 'storybook-static'))) }]
{
  // A/A 那一份:參考建置的同一個目錄(selftest 與注入模式不加;參考不在 --builds 裡也不加 —— 那時比值本來就是 no-ref)
  const refBuild = REF_LABEL && AA_MODE === 'on' && !SELFTEST && !arg('inject-runs', '') ? BUILDS.find((b) => b.label === REF_LABEL) : null
  if (refBuild && !BUILDS.some((b) => b.label === AA_LABEL)) BUILDS.push({ ...refBuild, label: AA_LABEL, aa: true }) // 整份照抄:參考是 AG Grid 示範頁時連網址一起帶,不然會去開不存在的 iframe.html
}
for (const m of MODES) if (!['wheel', 'pinned', 'mouse', 'gesture'].includes(m)) { console.error(`✗ 不認識的 --mode ${m}(wheel / pinned / mouse / gesture)`); process.exit(1) }
if (!SELFTEST && !(RUNS >= 1)) { console.error('✗ --runs 必須 ≥ 1(0 次會沒有任何結果卻 exit 0)'); process.exit(1) }
// 注入模式(`--inject-runs`,見下方)完全不開瀏覽器、不讀任何 build,所以不檢查 build 在不在。
// 2026-09-20 起夜間 harness(沒有先建 Storybook)每晚都紅在這一行:meta-test 的四題行為對照組
// 全部因為「沒有 iframe.html」在判定段之前就退出 —— 量的是環境,不是判定段的行為(M37)。
if (!arg('inject-runs', '')) for (const b of BUILDS) if (!existsSync(join(b.dir, b.ag ? 'index.html' : 'iframe.html'))) { console.error(`✗ ${b.label}:${b.dir} 沒有 iframe.html(build 不完整或路徑錯)`); process.exit(1) }

// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
// (--builds 的每一份建置各自凍結;負對照頁的暫存目錄沒有 build-info.json,照舊直接服務。)
const SERVED = []
process.once('exit', (code) => {
  if (!code) return
  for (const { dir, server } of SERVED) if (server.notFound.length) console.error(`同源 404(${dir}):`, [...new Set(server.notFound)].join(', '))
})
const serve = async (dir) => {
  const server = await startA11yStaticServer({ rootDirectory: dir, defaultFile: 'iframe.html' })
  SERVED.push({ dir, server })
  return { server, base: server.origin }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let BROWSER_VERSION = ''
// runner 指紋(2026-11-16):CI artifact 裡每一份原始資料都要說得出是哪一台機器量的(M32 儀器錨例 (h):先歸因再比)
const runnerFingerprint = () => {
  const cs = cpus()
  return { nproc: cs.length, cpuModel: cs[0]?.model ?? '', loadavg: loadavg().map((v) => +v.toFixed(2)), platform: `${platform()} ${release()}`, chromium: BROWSER_VERSION || null,
    singleProcess: true /* lib/launch-browser.mjs SANDBOX_ARGS 一律帶 --single-process */, githubRun: ['GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'GITHUB_JOB', 'GITHUB_SHA'].map((k) => process.env[k] ?? '').join('/') }
}

// ── 頁內:最早期樁(commit 計數 / long task / scroll 與 wheel 事件計數)──
const INIT = ({ loaf, ag }) => {
  if (ag) {
    // AG Grid 37 示範頁 → DS 量測屬性(只加屬性 / class,不改版面):捲動盒 .ag-grid-viewport、黏頂表頭 .ag-header、每列三條 lane(左 / 中 / 右段)
    const tag = () => {
      const vp = document.querySelector('.ag-grid-viewport'); if (vp && !vp.hasAttribute('data-datatable-hscroll')) vp.setAttribute('data-datatable-hscroll', '')
      const hd = document.querySelector('.ag-header'); if (hd && !hd.classList.contains('dtHeaderRowGroup')) hd.classList.add('dtHeaderRowGroup')
      for (const [cls, side] of [['ag-grid-pinned-left-cells', 'left'], ['ag-grid-scrolling-cells', 'center'], ['ag-grid-pinned-right-cells', 'right']]) {
        for (const el of document.querySelectorAll('.ag-row[row-index] > .' + cls)) {
          const ri = el.parentElement.getAttribute('row-index')
          if (el.getAttribute('data-row-index') !== ri) { el.setAttribute('data-row-index', ri); el.setAttribute('data-datatable-panel', side) }
        }
      }
    }
    const mo = new MutationObserver(tag)
    const start = () => { mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['row-index'] }); tag() }
    if (document.documentElement) start(); else document.addEventListener('DOMContentLoaded', start)
  }
  const S = (window.__fs = { commits: 0, scrollEvents: 0, wheelTs: [], longs: [], loafs: [], frames: [], on: false })
  const renderers = new Map()
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, isDisabled: false, renderers,
    inject(r) { const id = renderers.size + 1; renderers.set(id, r); return id },
    onCommitFiberRoot() { S.commits++ }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
    on() {}, off() {}, emit() {}, sub() { return () => {} },
  }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) S.longs.push({ start: e.startTime, dur: e.duration }) }).observe({ type: 'longtask', buffered: true }) } catch (e) { S.longtaskErr = String(e) }
  // 長工歸因(2026-10-14,R1d):Long Animation Frames API,欄位形狀見 lib/long-frame-attribution.mjs 檔頭(頁內不能 import)。
  // `--attribution=off` 時不掛觀測器 —— 用來證明掛上去不會改變被量的東西(對照組)。
  if (loaf) {
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          S.loafs.push({ s: e.startTime, d: e.duration, b: e.blockingDuration, r: e.renderStart, l: e.styleAndLayoutStart,
            sc: (e.scripts || []).map((x) => ({ t: x.invokerType, i: x.invoker, u: x.sourceURL, f: x.sourceFunctionName, s: x.startTime, d: x.duration, fl: x.forcedStyleAndLayoutDuration })) })
        }
      }).observe({ type: 'long-animation-frame', buffered: true })
    } catch (e) { S.loafErr = String(e) }
  } else S.loafErr = 'off'
  window.addEventListener('scroll', () => { S.scrollEvents++ }, true)
  window.addEventListener('wheel', (e) => { S.wheelTs.push({ t: performance.now(), dy: e.deltaY, trusted: e.isTrusted }) }, { capture: true, passive: true })
}

// ── 頁內:(d) 的對照組 —— 捲動事件晚一個畫面更新才到表格(原事件在 window 捕獲階段攔下,下一個畫面更新之後補發一個)。
// 等於「重畫排在收到位置的那個畫面更新之後」:那一次送出的畫面缺列,`uncoveredMainFrames` 必須數到。
const LATE_SCROLL = () => {
  const again = new WeakSet()
  window.addEventListener('scroll', (e) => {
    if (again.has(e)) return
    e.stopImmediatePropagation()
    const target = e.target
    requestAnimationFrame(() => setTimeout(() => { const late = new Event('scroll'); again.add(late); target.dispatchEvent(late) }, 0))
  }, true)
}
// (e) 一次捲一列、捲 12 次(每次等兩個畫面更新),前後各打一個時間戳;只算這一段的元素數
const RESTYLE_STEPS = 12
const STEP_ROWS = async ({ steps }) => {
  const cb = document.querySelector('[data-datatable-hscroll]')
  const px = document.querySelector('[data-datatable-panel="center"] [data-row-index]')?.getBoundingClientRect().height || 40
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  await frame(); await frame()
  console.timeStamp('fs-restyle-start')
  for (let i = 0; i < steps; i++) { cb.scrollTop += px; await frame(); await frame() }
  console.timeStamp('fs-restyle-end')
}
// (e) 的對照組:一條主體是 `*` 的相鄰兄弟規則,頁面上沒有任何元素用到這個類
const RESTYLE_ALL_CSS = '.fs-control-no-such-class + * { outline-offset: 0 }'

// ── 頁內:每幀取樣器(回傳 setup 資訊)──
const START_SAMPLER = ({ sabotage, startPx, band }) => {
  const S = window.__fs
  const cb = document.querySelector('[data-datatable-hscroll]')
  const left = document.querySelector('[data-datatable-panel="left"]')
  // 2026-11-05(Q2b):捲動盒同時裝著黏頂表頭與兩側釘選面板;「中央量測區」= 看得見的列帶 ∩ 中央區(band,由 lib/data-table-visible-band.mjs 算好傳進來),
  // 列只取中央面板裡的(修前捲動盒就是中央面板,兩代結構同一個答案)。
  if (!cb) return { crashed: true }
  const centerRows = cb.matches('[data-datatable-panel="center"]') ? cb : (cb.querySelector('[data-datatable-panel="center"]') ?? cb)
  // 列查詢涵蓋三代結構(2026-12-14 BL-011 單盒結構):中央 / 左區可能是一個面板(main、F2),也可能是每列一條 lane(單盒結構,照 AG 37)——
  // 一律查「所有該區 lane / 面板底下的列」。修前只查第一個面板,在 lane 結構下只會看到一列。
  const centerQ = (sel) => (cb.matches('[data-datatable-panel="center"]') ? cb.querySelectorAll(sel) : cb.querySelectorAll(`[data-datatable-panel="center"] ${sel}, [data-datatable-panel="center"]${sel}`))
  const centerRowList = (suffix = '') => centerQ(`[data-row-index]${suffix}`)
  const leftRowList = () => (left ? document.querySelectorAll('[data-datatable-panel="left"] [data-row-index], [data-datatable-panel="left"][data-row-index]') : cb.querySelectorAll('[data-row-index]'))
  if (cb.scrollHeight <= cb.clientHeight + 1) return { noOverflow: true }
  cb.scrollTop = startPx
  const cbRect0 = cb.getBoundingClientRect()
  if (sabotage) {
    // 對照組 (a):假列用 position:fixed 釘在面板的螢幕座標上,不論怎麼捲都「在視窗內」;React 只動自己的節點,多一個外來子節點不會壞。
    const leftRect = (left ?? cb).getBoundingClientRect()
    // 釘在看得見的列帶裡(band);lane 結構下第一個左 lane 可能是可視範圍外的骨架帶,不能拿它的 top
    const fakeLeft = band ? band.left : leftRect.left, fakeTop = band ? band.top : leftRect.top
    const mk = (idx, k, withCell) => {
      const d = document.createElement('div'); d.setAttribute('data-row-index', String(idx)); d.setAttribute('data-fs-fake', '')
      d.style.cssText = `position:fixed;left:${fakeLeft}px;top:${fakeTop + 60 + k * 40}px;width:40px;height:40px;pointer-events:none`
      if (withCell) { const c = document.createElement('div'); c.setAttribute('role', 'cell'); d.appendChild(c) }
      return d
    }
    for (let k = 0; k < 5; k++) (left ?? cb).appendChild(mk(9990 + k, k, true))   // 左有、中間沒有 → 列缺
    ;(left ?? cb).appendChild(mk(9995, 5, true)); centerRows.appendChild(mk(9995, 5, true)) // 兩邊都有、中間格子空 → 格空
  }
  S.frames = []; S.on = true; S.t0 = performance.now()
  let lastCommits = S.commits, lastScroll = S.scrollEvents, lastT = performance.now()
  let lastIds = new Set()
  const sample = () => {
    const t = performance.now()
    const cbRect = cb.getBoundingClientRect()
    const bandTop = band ? band.top : cbRect.top, bandBottom = band ? band.bottom : cbRect.bottom
    const H = bandBottom - bandTop
    const map = new Map()
    for (const r of centerRowList()) map.set(r.getAttribute('data-row-index'), r)
    const real = centerRowList(':not([data-fs-fake])')
    let rTop = 0, rBot = 0
    if (real.length) { const a = real[0].getBoundingClientRect(), b = real[real.length - 1].getBoundingClientRect(); rTop = Math.min(a.top, b.top) - bandTop; rBot = Math.max(a.bottom, b.bottom) - bandTop }
    const iv = []
    for (const [a, b] of [...real].map((r) => { const q = r.getBoundingClientRect(); return [q.top - bandTop, q.bottom - bandTop] }).sort((x, y) => x[0] - y[0])) { const seg = iv[iv.length - 1]; if (seg && a - seg[1] <= 1) seg[1] = Math.max(seg[1], b); else iv.push([a, b]) }
    // 這一格新掛了幾列
    const ids = new Set(real.length ? [...real].map((r) => r.getAttribute('data-row-index')) : [])
    let fresh = 0
    for (const id of ids) if (!lastIds.has(id)) fresh++
    lastIds = ids
    let visible = 0, missing = 0, empty = 0
    for (const r of leftRowList()) {
      const rr = r.getBoundingClientRect()
      if (rr.bottom <= bandTop || rr.top >= bandBottom) continue
      visible++
      const c = map.get(r.getAttribute('data-row-index'))
      if (!c) { missing++; continue }
      let has = false
      for (const cell of c.querySelectorAll('[role="cell"],[role="gridcell"]')) { if (cell.firstElementChild || cell.textContent.trim() !== '') { has = true; break } }
      if (!has) empty++
    }
    // 左面板落後量:修前它是自己的捲動盒(JS 同步 scrollTop);修後它在捲動盒裡(F2 的左面板、單盒結構 每列的左 lane 都是),結構上不可能落後(記成同一個值)。
    // 殼列數同樣查所有中央 lane / 面板(centerQ),不是只查第一個
    S.frames.push({ t, dt: t - lastT, shells: centerQ('[data-row-shell]').length, st: cb.scrollTop, lst: left ? (cb.contains(left) ? cb.scrollTop : left.scrollTop) : null, H, visible, missing, empty, rTop, rBot, iv, fresh, batch: window.__dtRowRenderStats?.scrollBatch === true, rows: real.length, commits: S.commits - lastCommits, scrolls: S.scrollEvents - lastScroll })
    lastT = t; lastCommits = S.commits; lastScroll = S.scrollEvents
  }
  const loop = () => { if (!S.on) return; sample(); requestAnimationFrame(loop) }
  requestAnimationFrame(loop)
  const leftR = left ? left.getBoundingClientRect() : null
  // 釘選欄上的落點照釘選欄自己的框算;在共用捲動盒裡的才再扣掉盒外看不見的部分。修前的釘選欄在捲動盒外面,拿捲動盒的左緣當起點會落在中央區的
  // 第一個像素(2026-12-23:beta.167 落在 x=157,那是中央區;「停在釘選欄上」其實量到中央欄)。
  // 算完再問一次那一點底下是不是釘選欄:不是 → 沒有落點(當沒量到,不默默量成中央欄)
  const inBox = !!left && cb.contains(left)
  const lx0 = leftR && band ? (inBox ? Math.max(leftR.left, band.left) : leftR.left) : NaN, lx1 = leftR && band ? (inBox ? Math.min(leftR.right, band.right) : leftR.right) : NaN
  const lx = lx0 + Math.min(40, (lx1 - lx0) / 2)
  const leftPt = lx1 > lx0 && document.elementFromPoint(lx, band.cy)?.closest('[data-datatable-panel]')?.getAttribute('data-datatable-panel') === 'left' ? { x: lx, y: band.cy } : null
  // 釘選面板在不在共用捲動盒裡 = 釘選欄上的滾輪是原生捲動(2026-11-05 Q2b 起)還是元件轉發(修前)
  return { ok: true, hasLeft: !!left, pinnedInScroller: !!left && cb.contains(left), px: leftPt?.x ?? null, py: leftPt?.y ?? null, rows: centerRowList(':not([data-fs-fake])').length, H: band ? band.bottom - band.top : cb.clientHeight, scrollHeight: cb.scrollHeight, cx: band ? band.cx : cbRect0.left + cbRect0.width / 2, cy: band ? band.cy : cbRect0.top + cbRect0.height / 2, hookOk: window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers.size > 0, longtaskErr: S.longtaskErr || null }
}

// ── 頁內:合成滾輪事件(wheel / pinned 模式)。逾時的刻度一次補齊,模擬主執行緒卡住時輸入事件排隊再一起送到。──
const RUN_TICKS = async ({ ticks, tickMs, deltas, target, busyAt, busyMs }) => {
  const cb = document.querySelector('[data-datatable-hscroll]')
  const el = target === 'pinned' ? document.querySelector('[data-datatable-panel="left"]') : cb
  if (!el) return { noTarget: true }
  const rect = el.getBoundingClientRect(); const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2
  const t0 = performance.now(); let applied = 0, forwarded = 0
  const applyTick = (i) => {
    const dy = deltas[i % deltas.length]
    const notPrevented = el.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: 0, bubbles: true, cancelable: true, clientX: cx, clientY: cy }))
    if (!notPrevented) forwarded++
    else if (target !== 'pinned') cb.scrollTop += dy // 合成事件沒有預設動作,補上瀏覽器會做的事
    applied++
  }
  await new Promise((done) => {
    const step = () => {
      const due = Math.min(ticks, Math.floor((performance.now() - t0) / tickMs) + 1)
      while (applied < due) {
        if (busyAt != null && applied === busyAt) { const b = performance.now(); while (performance.now() - b < busyMs) { /* 對照組 (b):忙等 */ } }
        applyTick(applied)
      }
      if (applied >= ticks) return done()
      setTimeout(step, Math.max(0, t0 + applied * tickMs - performance.now()))
    }
    step()
  })
  return { applied, forwarded, wallMs: performance.now() - t0 }
}

const STOP_SAMPLER = () => { const S = window.__fs; S.on = false; return { frames: S.frames, longs: S.longs.filter((l) => l.start + l.dur >= S.t0) /* 只算取樣視窗內;buffered 會含頁面載入 */, loafs: S.loafs.filter((l) => l.s + l.d >= S.t0), loafErr: S.loafErr || null, wheelTs: S.wheelTs, commits: S.commits, scrollEvents: S.scrollEvents, finalScroll: document.querySelector('[data-datatable-hscroll]')?.scrollTop ?? null } }

// ── 頁內:截圖近白像素比例(中間區 vs 左面板;PNG base64 → canvas)──
const ANALYZE_SHOT = async ({ b64, band }) => {
  const cb = document.querySelector('[data-datatable-hscroll]'); const left = document.querySelector('[data-datatable-panel="left"]')
  const img = new Image(); img.src = 'data:image/png;base64,' + b64
  await new Promise((r, j) => { img.onload = r; img.onerror = j })
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height
  const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0)
  // 截圖像素 / CSS 像素的比例由圖片實際尺寸算,不信 devicePixelRatio(dpr 2 時 CDP 截圖仍可能是 CSS 尺寸;2026-09-09 實測誤用 dpr 會量到圖外的透明像素)
  const k = img.width / window.innerWidth
  // 中央量測區 = 看得見的列帶 ∩ 中央區;左面板 = 它 ∩ 列帶(2026-11-05 Q2b:面板盒子是整份內容,不能直接拿)
  const clipRect = (r, isCenter) => (band ? { left: isCenter ? band.centerLeft : Math.max(r.left, band.left), top: band.top, width: (isCenter ? band.centerRight - band.centerLeft : Math.min(r.right, band.right) - Math.max(r.left, band.left)), height: band.bottom - band.top } : r)
  const white = (el) => {
    if (!el) return null
    const r = clipRect(el.getBoundingClientRect(), el === cb)
    const x = Math.round(r.left * k), y = Math.round(r.top * k), w = Math.round(r.width * k), h = Math.round(r.height * k)
    const d = ctx.getImageData(x, y, w, h).data; let n = 0, tot = 0
    for (let i = 0; i < d.length; i += 16) { tot++; if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) n++ }
    return tot ? n / tot : null
  }
  return { center: white(cb), left: white(left) }
}

// ── 頁內:呈現幀分析(screencast jpeg → canvas;中央捲動區每 40px 一帶,避開上下 4px 的分隔線帶)──
// 「位置條」(2026-12-29):中央區最左邊、本來就不算進任何一項的 8px 裡,放一條 3px 寬、從頂到底由黑到白、跟著內容捲的細條。截圖裡它多亮 = 真的捲到哪裡。
// 每一份建置都一樣放;自己一層、只有 200px 高再拉長,不會有來不及畫的時候。3px 比空白判定的取樣間隔(8px)窄,不會把空白帶變成有內容。
const SCROLL_RULER = () => {
  const lane = document.querySelector('[data-datatable-panel="center"]'), tall = lane?.getBoundingClientRect().height ?? 0
  if (!(tall > 200)) return false
  const s = document.createElement('style')
  s.textContent = `[data-datatable-panel="center"]::after{content:"";position:absolute;top:0;left:3px;width:3px;height:200px;z-index:60;transform-origin:top;transform:scaleY(${tall / 200});will-change:transform;pointer-events:none;background:linear-gradient(#000,#fff)}`
  document.head.append(s); return true
}
const ANALYZE_FRAMES = async ({ list, band, ruler }) => {
  const cb = document.querySelector('[data-datatable-hscroll]'); const left = document.querySelector('[data-datatable-panel="left"]')
  // 中央量測區 = 看得見的列帶 ∩ 中央區;左面板 = 它 ∩ 列帶(2026-11-05 Q2b:捲動盒裡還有黏頂表頭與釘選面板,面板盒子是整份內容)
  const cb0 = cb.getBoundingClientRect(), lr0 = left ? left.getBoundingClientRect() : null
  const r = band ? { left: band.centerLeft, top: band.top, width: band.centerRight - band.centerLeft, height: band.bottom - band.top, bottom: band.bottom } : cb0
  const lr = lr0 && band ? { left: Math.max(lr0.left, band.left), top: band.top, width: Math.min(lr0.right, band.right) - Math.max(lr0.left, band.left), height: band.bottom - band.top } : lr0
  // 釘選區看得見的那一塊(2026-12-16,BL-011):單一捲動盒的釘選欄是每列一個黏住層,缺圖時白的是釘選區 —— 只看中央區看不到它。
  // 面板在捲動盒裡(單一捲動盒 / 單一面板)→ 列帶扣掉中央區剩下的兩側;面板在盒外(兩容器)→ 面板自己的盒。寬不到 16px 當作沒有這一區。
  const table = cb.closest('[role="table"], [role="grid"]') ?? cb.parentElement
  const pinX = (side) => {
    const el = (table ?? document).querySelector('[data-datatable-panel="' + side + '"]')
    if (!el) return null
    let x0, x1
    if (band && cb.contains(el)) { x0 = side === 'left' ? band.left : band.centerRight; x1 = side === 'left' ? band.centerLeft : band.right }
    else { const q = el.getBoundingClientRect(); x0 = q.left; x1 = q.right }
    return x1 - x0 >= 16 ? { left: x0, width: x1 - x0 } : null
  }
  const pinL = pinX('left'), pinR = pinX('right')
  const out = []
  for (const f of list) {
    const img = new Image(); img.src = 'data:image/png;base64,' + f.data
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no })
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0)
    const k = img.width / window.innerWidth
    const ink = (x, y, w, h) => {
      const d = ctx.getImageData(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data
      let n = 0, tot = 0
      for (let i = 0; i < d.length; i += 8) { tot++; if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) n++ }
      return tot ? n / tot : 0
    }
    // 帶內「有內容」= 至少 1 個「內容像素列」:該列(每 2px 取一列、每 8px 取一點)有 ≥ 3 個墨跡點、且墨跡點不到 90% 寬 ——
    // 滿寬的那種列是列分隔線(1px,neutral-4),不算內容(Codex R9 指出固定帶會被捲進來的分隔線騙過);
    // 墨跡門檻 < 250(PNG 幀白底 = 255),讓 DS 骨架色(≈ 240)與文字、頭像都算墨跡。假設淺色主題(story 是淺色)。
    const contentRows = (bx, by, bw, bh, step = 8) => {
      const x0 = Math.round(bx * k), y0 = Math.round(by * k), w = Math.max(1, Math.round(bw * k)), h = Math.max(1, Math.round(bh * k))
      const d = ctx.getImageData(x0, y0, w, h).data; let rows = 0
      for (let yy = 0; yy < h; yy += 2) {
        let pts = 0, tot = 0
        for (let xx = 0; xx < w; xx += step) { tot++; const i = (yy * w + xx) * 4; if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) pts++ }
        if (pts >= 3 && pts < tot * 0.9) rows++
      }
      return rows
    }
    // 捲動欄簽章(FNV-1a,全部像素):中央捲動區最左邊 120px 的直條(緊貼左緣的 8px 分隔線不算)。
    // 幀距判準用它分辨「畫面推進的幀」與「捲動位置沒變的補畫幀」(lib `advanceGapStats`,2026-10-14)。
    // 為什麼是這一條、不是整個中央區或釘選面板(實測,同一份建置逐幀比對):
    //   · 整個中央區:「+N」補畫、頭像解碼都會改到它 —— 補畫幀與捲動幀分不開,正是要排除的東西。
    //   · 釘選面板:ID 欄被截成「RDM-...」,每一列長得一樣,捲動 40px 整數倍時像素完全相同(實測 13–14 張呈現幀只認出 3 張推進)。
    //   · 中央第一欄(roadmap story 是「標題」):每列文字不同,而「+N」在標籤欄、頭像在負責人 / 審核欄,補畫碰不到它。
    //     本機 roadmap 釘選區逐幀:捲動幀中央變動 9.8–30.6%、全部改到這一條;補畫幀變動 0.1–2.3%、沒有一張改到這一條。
    const sig = (x, y, w, h) => {
      const d = ctx.getImageData(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data
      let hsh = 0x811c9dc5
      for (let i = 0; i < d.length; i += 4) { hsh = Math.imul(hsh ^ d[i], 0x01000193); hsh = Math.imul(hsh ^ d[i + 1], 0x01000193); hsh = Math.imul(hsh ^ d[i + 2], 0x01000193) }
      return hsh >>> 0
    }
    // 位置條的平均亮度:整個表身高,差 1px 也分得出來
    const posAt = () => { const h = Math.round(r.height * k), d = ctx.getImageData(Math.round((r.left + 4) * k), Math.round(r.top * k), 1, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i]; return n / h }
    const bands = []
    for (let y = r.top; y + 40 <= r.bottom; y += 40) bands.push(contentRows(r.left, y + 4, r.width, 32))
    // 釘選區一帶是不是露白(2026-12-16,BL-011):整帶 40px、逐點取(1px 的列分隔線、3px 的圖示點每 2px 取一點會漏)。判準與中央區不同,理由是釘選區的骨架可能沒有色條
    // (只有操作鈕的欄,骨架只剩列分隔線)—— 照中央區「滿寬的列不算內容」會把「骨架」算成「沒畫」(實測:同一份建置右釘選區 63 幀、左釘選區 40 幀,
    // 差的 23 幀全是骨架)。所以這裡:
    //   · 整帶過半是墨跡(滑過 / 選取的列底色)→ 有畫;
    //   · 否則先拿掉「直線」(同一個 x 在這一帶九成以上的取樣列都是墨跡 = 欄間線 / 面板邊線;缺圖時它們由別的層畫、照樣在),
    //     剩下只要有一列 ≥ 3 個墨跡點(字、勾選框、骨架色條、**列分隔線**)→ 有畫;一列都沒有 → 露白。
    // 代價照實:上一列的分隔線落進下一帶時,那一帶就算整片白也不計(每一段連續露白最多少算 1 帶)。
    const pinBandBlank = (bx, by, bw, bh) => {
      const x0 = Math.round(bx * k), y0 = Math.round(by * k), w = Math.max(1, Math.round(bw * k)), h = Math.max(1, Math.round(bh * k))
      const d = ctx.getImageData(x0, y0, w, h).data
      const inkAt = (xx, yy) => { const i = (yy * w + xx) * 4; return d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250 }
      const xs = []; for (let xx = 0; xx < w; xx++) xs.push(xx)
      const ys = []; for (let yy = 0; yy < h; yy++) ys.push(yy)
      const col = xs.map((xx) => { let n = 0; for (const yy of ys) if (inkAt(xx, yy)) n++; return n })
      if (col.reduce((a, n) => a + n, 0) >= xs.length * ys.length * 0.5) return false
      const rule = col.map((n) => n >= ys.length * 0.9)
      for (const yy of ys) { let pts = 0; for (let j = 0; j < xs.length; j++) if (!rule[j] && inkAt(xs[j], yy)) pts++; if (pts >= 3) return false }
      return true
    }
    // null = 這一份建置沒有這一區
    const pinBlank = (pin) => { if (!pin) return null; let n = 0; for (let y = r.top; y + 40 <= r.bottom; y += 40) if (pinBandBlank(pin.left, y, pin.width, 40)) n++; return n }
    out.push({ ts: f.ts, ...(f.drawnTs == null ? {} : { drawnTs: f.drawnTs }), bands: bands.length, blank: bands.filter((v) => v < 1).length, leftBlank: pinBlank(pinL), rightBlank: pinBlank(pinR), widths: [pinL ? Math.round(pinL.width) : 0, Math.round(r.width), pinR ? Math.round(pinR.width) : 0], centerInk: +ink(r.left, r.top, r.width, r.height).toFixed(4), leftInk: lr ? +ink(lr.left, lr.top, lr.width, lr.height).toFixed(4) : null, scrollPos: ruler ? posAt() : null, scrollSig: sig(r.left + 8, r.top, Math.max(1, Math.min(120, r.width - 8)), r.height) })
  }
  return out
}
const analyzeGesture = (shots, frames, gestureEndFallback, windowEndTs = null) => {
  // 空白幀 = 中央區至少一帶沒有內容。每張擷取幀「保持到下一張擷取幀」為止 —— 空白的持續時間 = 下一張的時間戳 − 這一張
  // (Codex R9 反例:第一版把「前一段幀距」套到當前空白幀,正常@0、空白@100、正常@110 會報 100ms,實際是 10ms)。
  // 擷取序列仍是估算:screencast 可能略過幀,時間戳是建 metadata 的時間不是顯示回饋;所以這是回歸線,不是精確白屏時間。
  const blankArr = shots.map((s) => (s.bands ? s.blank / s.bands : 0))
  // 最後一張幀保持到觀測窗結束(不是 0):尾幀一路白到窗尾,必須算滿(Codex R10 blocker:最後兩張全白卻只報 31ms 過閘)
  const hold = shots.map((s, i) => (i + 1 < shots.length ? (shots[i + 1].ts - s.ts) * 1000 : (windowEndTs != null ? Math.max(0, (windowEndTs - s.ts) * 1000) : 0)))
  let longestMs = 0, cur = 0, areaMs = 0
  for (let i = 0; i < shots.length; i++) {
    if (shots[i].blank > 0) { cur += hold[i]; longestMs = Math.max(longestMs, cur); areaMs += blankArr[i] * hold[i] }
    else cur = 0
  }
  // 整個表身看得見的露白(2026-12-16,BL-011):中央區 + 兩側釘選區,照各區的寬度加權成「表身面積的幾成是白的」,再乘上這一張停留的時間。
  // 釘選區在第一張幀(還沒開始捲)就有空白帶 = 那一區本來就不是每一列都有內容(例:右釘選欄只在滑過時才有按鈕)→ 這一區量不到,不算進來
  // (bodyUsable 照實記;不當成 0 白,也不當成全白)。舊資料沒有 leftBlank / rightBlank 欄 → 兩側都量不到,數字退回只有中央區。
  const side = (key) => shots.length > 0 && shots[0][key] === 0 && shots.every((s) => Number.isFinite(s[key]))
  const useL = side('leftBlank'), useR = side('rightBlank')
  const W = shots[0]?.widths ?? [0, 1, 0]
  const bodyW = (useL ? W[0] : 0) + W[1] + (useR ? W[2] : 0)
  const bodyArr = shots.map((s) => (s.bands && bodyW > 0 ? ((useL ? s.leftBlank * W[0] : 0) + s.blank * W[1] + (useR ? s.rightBlank * W[2] : 0)) / (s.bands * bodyW) : 0))
  const pinnedArr = shots.map((s) => (useL ? s.leftBlank : 0) + (useR ? s.rightBlank : 0))
  let bodyLongestMs = 0, bodyCur = 0, bodyAreaMs = 0, pinnedAreaMs = 0
  for (let i = 0; i < shots.length; i++) {
    if (bodyArr[i] > 0) { bodyCur += hold[i]; bodyLongestMs = Math.max(bodyLongestMs, bodyCur); bodyAreaMs += bodyArr[i] * hold[i] } else bodyCur = 0
    if (pinnedArr[i] > 0 && shots[i].bands) pinnedAreaMs += (pinnedArr[i] / (shots[i].bands * ((useL ? 1 : 0) + (useR ? 1 : 0)))) * hold[i]
  }
  const dts = shots.slice(1).map((s, i) => (s.ts - shots[i].ts) * 1000)
  // 手勢結束 = DOM 取樣裡最後一次 scrollTop 變動的那一幀(不用 evaluate 回來的時間:主執行緒忙時它會往後飄)
  let gestureEnd = gestureEndFallback
  for (let i = frames.length - 1; i > 0; i--) if (frames[i].st !== frames[i - 1].st) { gestureEnd = frames[i].t; break }
  const shellFrames = frames.filter((f) => f.shells > 0)
  const shellMax = frames.reduce((m, f) => Math.max(m, f.shells), 0)
  return {
    presented: shots.length, presentedGapMax: dts.length ? Math.max(...dts) : 0, presentedGapMean: dts.length ? dts.reduce((a, b) => a + b, 0) / dts.length : 0,
    blankFrames: shots.filter((s) => s.blank > 0).length, blankMaxBands: shots.reduce((m, s) => Math.max(m, s.blank), 0), bandsPerFrame: shots[0]?.bands ?? 0,
    blankLongestMs: longestMs, blankAreaMs: areaMs, blankSeries: blankArr,
    // 整個表身(含釘選區)看得見的露白;bodyUsable = 哪幾區有量到
    bodyBlankFrames: bodyArr.filter((v) => v > 0).length, bodyBlankLongestMs: bodyLongestMs, bodyBlankAreaMs: bodyAreaMs,
    pinnedBlankFrames: pinnedArr.filter((v) => v > 0).length, pinnedBlankAreaMs: pinnedAreaMs,
    bodyUsable: { left: useL, right: useR, widths: W },
    shellFrames: shellFrames.length, shellMax, gestureEnd,
    centerInkMin: shots.reduce((m, s) => Math.min(m, s.centerInk), Infinity),
    shots: shots.map((s) => ({ ts: s.ts, blank: s.blank, bands: s.bands, leftBlank: s.leftBlank ?? null, rightBlank: s.rightBlank ?? null, centerInk: s.centerInk, leftInk: s.leftInk, scrollPos: s.scrollPos ?? null, scrollSig: s.scrollSig, ...(s.drawnTs == null ? {} : { drawnTs: s.drawnTs }) })),
    windowEndTs,
    // 畫面推進的幀(捲動位置真的換了):advanced 張、平均 / 最大間隔 —— 幀距判準(理由見 lib `advanceGapStats`)
    ...advanceGapStats(shots, windowEndTs),
    // 捲動中最長多久沒有新畫面、只剩骨架底多久(lib `stillPictureStats`)
    ...stillPictureStats(shots, windowEndTs),
    // 時刻取自哪裡:'drawn' = 合成器畫出那一張的時刻;'cast' = 拿不到,這一項就沒量到(lib `stillOnDrawnClock`;截圖時間的讀數另留一份,只印不判)
    stillBasis: shots.length && shots.every((s) => s.drawnTs != null) ? 'drawn' : 'cast',
    stillMaxCastMs: stillPictureStats(shots.map((s) => ({ ...s, drawnTs: null })), windowEndTs).stillMaxMs,
  }
}
// 純函式對照(selftest):公式在該紅的序列上要給出對的數字
const analyzeGestureSelfCheck = () => {
  const mk = (ts, blank) => ({ ts, blank, bands: 17, centerInk: 0.1, leftInk: 0.1 })
  const a = analyzeGesture([mk(0, 0), mk(0.1, 17), mk(0.11, 0)], [{ t: 0, st: 0, shells: 0 }, { t: 50, st: 100, shells: 0 }, { t: 100, st: 100, shells: 0 }], 0)
  const b = analyzeGesture([mk(0, 0), mk(0.01, 17), mk(0.1, 0)], [{ t: 0, st: 0, shells: 0 }, { t: 50, st: 100, shells: 0 }, { t: 100, st: 100, shells: 0 }], 0)
  const c = analyzeGesture([mk(0, 0), mk(0.02, 0)], [{ t: 0, st: 0, shells: 0 }, { t: 50, st: 100, shells: 20 }, { t: 300, st: 100, shells: 0 }], 0)
  const e = analyzeGesture([mk(0, 0), mk(0.02, 17)], [{ t: 0, st: 0, shells: 0 }, { t: 50, st: 100, shells: 0 }], 0, 1.0)
  const checks = [
    ['正常@0 / 空白@100 / 正常@110 → 最長連續 10ms', Math.abs(a.blankLongestMs - 10) < 1e-6, a.blankLongestMs],
    ['正常@0 / 空白@10 / 正常@100 → 最長連續 90ms', Math.abs(b.blankLongestMs - 90) < 1e-6, b.blankLongestMs],
    ['三張取樣一張有殼 → 出現列殼 1 幀、最多 20 列', c.shellFrames === 1 && c.shellMax === 20, `${c.shellFrames} / ${c.shellMax}`],
    ['尾幀白到觀測窗結束(空白@20,窗尾 1000)→ 最長連續 980ms(不是 0)', Math.abs(e.blankLongestMs - 980) < 1e-6, e.blankLongestMs],
  ]
  // 「畫面推進的幀」(2026-10-14,lib advanceGapStats):每個捲動幀後面跟一張只補畫「+N」的幀(捲動欄不變)
  // —— 推進幀距必須是捲動幀之間的間隔(100ms),不是全部呈現幀的間隔(50ms);每一張都推進時必須等於 presentedGapMean
  const sg = (ts, scrollSig) => ({ ts, blank: 0, bands: 17, centerInk: 0.1, leftInk: 0.1, scrollSig })
  const f0 = [{ t: 0, st: 0, shells: 0 }, { t: 400, st: 400, shells: 0 }]
  const fixup = analyzeGesture([sg(0, 1), sg(0.1, 2), sg(0.15, 2), sg(0.2, 3), sg(0.25, 3), sg(0.3, 4), sg(0.35, 4)], f0, 0, 0.4)
  // 位置沒換、骨架自己換位置(2026-12-29):像素每張都變,只有位置換的那幾張算
  const jump = analyzeGesture([[0, 1], [0.1, 2], [0.15, 2], [0.2, 3], [0.25, 3]].map(([t, p], i) => ({ ...sg(t, i), scrollPos: p })), f0, 0, 0.3)
  const every = analyzeGesture([sg(0, 1), sg(0.1, 2), sg(0.2, 3), sg(0.3, 4)], f0, 0, 0.4)
  const frozen = analyzeGesture([sg(0, 1), sg(0.1, 1), sg(0.2, 1)], f0, 0, 1.0)
  checks.push(
    ['捲動幀 + 補畫幀交錯 → 推進 3 張、平均 100ms(全部呈現幀是 58ms)', fixup.advanced === 3 && Math.abs(fixup.advanceGapMean - 100) < 1e-6 && fixup.presentedGapMean < 60, `${fixup.advanced} 張 / ${fixup.advanceGapMean} / 全部 ${fixup.presentedGapMean.toFixed(1)}`],
    ['位置沒換、只有骨架自己動 → 不算推進(2 張、平均 100ms)', jump.advanced === 2 && Math.abs(jump.advanceGapMean - 100) < 1e-6, `${jump.advanced} 張 / ${jump.advanceGapMean}`],
    ['每一張都推進 → 與 presentedGapMean 相同', Math.abs(every.advanceGapMean - every.presentedGapMean) < 1e-9, `${every.advanceGapMean} vs ${every.presentedGapMean}`],
    ['捲了卻一張推進幀都沒有(畫面凍住)→ 整個觀測窗 1000ms(不是 NaN)', frozen.advanced === 0 && Math.abs(frozen.advanceGapMean - 1000) < 1e-6, `${frozen.advanced} 張 / ${frozen.advanceGapMean}`],
  )
  for (const [name, ok, got] of checks) console.log(`${ok ? '✓' : '✗'} selftest 公式:${name}(得 ${got})`)
  return checks.every((c) => c[1])
}

// ── 分析 ──
const analyze = (frames) => {
  const paint = frames.map((f, i) => {
    if (i === 0 || !f.H) return 0
    const p = frames[i - 1]; const jump = f.st - p.st
    const top = p.rTop - jump, bot = p.rBot - jump
    const ov = Math.max(0, Math.min(bot, f.H) - Math.max(top, 0))
    return Math.max(0, Math.min(1, 1 - ov / f.H))
  })
  const dom = frames.map((f) => (f.visible ? (f.missing + f.empty) / f.visible : 0))
  const streak = (arr) => { let best = { frames: 0, ms: 0 }, cur = { frames: 0, ms: 0 }; arr.forEach((v, i) => { if (v > 0) { cur.frames++; cur.ms += frames[i].dt } else cur = { frames: 0, ms: 0 }; if (cur.ms > best.ms) best = { ...cur } }); return best }
  const max = (a) => a.reduce((m, v) => Math.max(m, v), 0)
  const jumps = frames.map((f, i) => (i ? f.st - frames[i - 1].st : 0))
  const dts = frames.slice(1).map((f) => f.dt)
  return {
    paint, dom, paintMax: max(paint), domMax: max(dom), paintStreak: streak(paint), domStreak: streak(dom),
    paintFrames: paint.filter((v) => v > 0).length, domFrames: dom.filter((v) => v > 0).length,
    missingMax: max(frames.map((f) => f.missing)), emptyMax: max(frames.map((f) => f.empty)), visibleMin: frames.reduce((m, f) => Math.min(m, f.visible), Infinity),
    jumpMax: max(jumps), dtMax: max(dts), dtMean: dts.length ? dts.reduce((a, b) => a + b, 0) / dts.length : 0,
    leftLagMax: max(frames.map((f) => (f.lst == null ? 0 : Math.abs(f.lst - f.st)))),
    commitsPerFrameMax: max(frames.map((f) => f.commits)), scrollsPerFrameMax: max(frames.map((f) => f.scrolls)),
  }
}
const pct = (v) => `${(v * 100).toFixed(0)}%`
const spark = (arr) => arr.map((v) => (v <= 0 ? '·' : String(Math.min(9, Math.ceil(v * 9))))).join('')

// ── profile 彙總(CDP Profiler.stop 的 nodes / samples / timeDeltas → self / inclusive 時間)──
const summarizeProfile = (profile, staticDir) => {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id)
  const key = (id) => { const f = byId.get(id).callFrame; return `${f.functionName || '(anon)'}@${basename(f.url) || '-'}:${f.lineNumber + 1}:${f.columnNumber + 1}` }
  const self = new Map(), inc = new Map(); let total = 0
  for (let i = 0; i < profile.samples.length; i++) {
    const id = profile.samples[i]; const dt = profile.timeDeltas[i] || 0; total += dt
    self.set(id, (self.get(id) || 0) + dt)
    const seenKeys = new Set(); let cur = id; const seen = new Set()
    while (cur != null && !seen.has(cur)) { seen.add(cur); const k = key(cur); if (!seenKeys.has(k)) { seenKeys.add(k); inc.set(k, (inc.get(k) || 0) + dt) } cur = parent.get(cur) }
  }
  const snippet = (url, line, col) => { try { const src = readFileSync(join(staticDir, decodeURIComponent(new URL(url).pathname)), 'utf8').split('\n')[line] || ''; return src.slice(Math.max(0, col - 70), col + 150).replace(/\s+/g, ' ') } catch { return '' } }
  const agg = new Map()
  for (const [id, dt] of self) { const f = byId.get(id).callFrame; const k = key(id); const e = agg.get(k) || { key: k, self: 0, url: f.url, line: f.lineNumber, col: f.columnNumber, fn: f.functionName }; e.self += dt; agg.set(k, e) }
  const cats = {}
  for (const e of agg.values()) { const n = ['(idle)', '(program)', '(garbage collector)', '(root)'].includes(e.fn) ? e.fn : 'script'; cats[n] = (cats[n] || 0) + e.self }
  const ms = (us) => +(us / 1000).toFixed(1)
  const top = [...agg.values()].filter((e) => !['(idle)', '(program)', '(garbage collector)', '(root)'].includes(e.fn)).sort((a, b) => b.self - a.self).slice(0, 15)
    .map((e) => ({ key: e.key, selfMs: ms(e.self), totalMs: ms(inc.get(e.key) || 0), snippet: e.url ? snippet(e.url, e.line, e.col) : '' }))
  return { sampledMs: ms(total), cats: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, ms(v)])), top, topInclusive: [...inc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => ({ key: k, totalMs: ms(v) })) }
}

// ── 一次 run ──
const runOnce = async ({ build, mode, base, server = null, sabotage, profile, busyMs = SCROLL_BUSY_MS, hideContent = false, pointer = 'pinned', trace = false, traceLayers = true, lateScroll = false, noBatch = false, lagBusyMs = 0, css = '' }) => {
  const browser = await launchBrowser({ args: SMOOTH === 'off' || lagBusyMs ? ['--disable-smooth-scrolling'] : [] })
  try {
    const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR })
    const errors = []; page.on('pageerror', (e) => errors.push(e.message))
    if (lateScroll) await page.addInitScript(LATE_SCROLL)
    // 元件把「這一幀是分批補列」寫進這個物件(BL-905);noBatch = 關掉分批、照舊整窗重畫((d) 的對照組)
    await page.addInitScript((off) => { window.__dtRowRenderStats = { renders: 0, fresh: 0, noScrollBatch: off } }, noBatch)
    await page.addInitScript(INIT, { loaf: ATTRIBUTION, ag: !!build.ag })
    // 開 story 一律走共用的 openStory(lib/launch-browser.mjs,2026-09-25):Storybook 回報渲染完成、畫面健康、
    // **被量的東西**(捲動區裡的列)出現、畫面裡每張圖載完並解碼、版面連續靜止 30 個影格才開始取樣。
    // 頭像(2026-10-14,待辦總帳 R1e):原本用 requestsSettled 等「渲染期間的請求全部結束」—— roadmap story 唯一的外部請求是
    // 6 張 i.pravatar.cc 頭像,於是每趟跟著那台第三方主機的快慢走(CI 431 趟裡 229 趟多等約 30 秒)。現在示範圖主機由 openStory
    // 預設在瀏覽器裡就地換成同尺寸的本機合成圖(CDP Fetch,只攔示範圖主機、不關快取),頭像照樣在、尺寸照樣是 128,
    // 開始量之前已載完並解碼(lib「圖片就緒」區塊);量到的數字與頭像從遠端載到時相同(證據見 R1e)。
    // 取代舊的 gotoStory(回傳值被丟掉)+ 固定睡 1500ms:那 1500ms 是「頁面已進入穩態」的代理 —— 慢的 runner 上
    // 手勢會落在還沒載完 / 還在排版的頁面上,快的機器上則白等。story 開不起來 → 回 instrumentFail(呼叫端重試一次,
    // 仍失敗就以 INSTRUMENT-FAIL 點名並紅),不再印「story 崩潰或 build 壞了」指控一個沒被量到的東西。
    // 負對照的靜態頁(build.url)不是 Storybook iframe:openStory 自動略過 render phase,只驗文件健康與同樣的等待。
    try {
      await openStory(page, build.url ? `${base}${build.url}` : `${base}/iframe.html?${STORY_QUERY}`, {
        waitFor: '[data-datatable-hscroll] [data-row-index]',
        // 消融實驗的 CSS 在靜止判定之前注入:量到的是注入後的穩態
        beforeSettle: CSS_INJECT || css ? (p) => p.addStyleTag({ content: `${CSS_INJECT}\n${css}` }) : null,
        settleFrames: 30,
        notFound: server?.notFound,
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      return { instrumentFail: error, errors }
    }
    const cdp = await page.context().newCDPSession(page)
    // A/A 偵測器的對照組(`--aa-throttle`):只讓 `<ref>~aa` 那一頁變慢,同一份建置自己比就該量到偏差
    const throttle = isAA(build.label) && AA_THROTTLE > 1 ? AA_THROTTLE * Math.max(1, CPU_THROTTLE) : CPU_THROTTLE
    if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    if (!BROWSER_VERSION) { try { BROWSER_VERSION = browser.version() } catch { /* 只是指紋 */ } }
    await cdp.send('Performance.enable')
    if (profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }) }
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    const band = await page.evaluate(dtVisibleBand, 0)
    const ruler = await page.evaluate(SCROLL_RULER)
    const setup = await page.evaluate(START_SAMPLER, { sabotage, startPx: START_PX, band })
    if (setup.crashed) return { crashed: true, errors }
    if (setup.noOverflow) return { noOverflow: true }
    await untilSettled(page, undefined, { pendingTimers: false }) // 起點就位、第一批列掛好
    const m0 = await metrics()
    if (profile) await cdp.send('Profiler.start')
    let cpuAnchor = null
    if (!profile && ATTRIBUTION_MODE === 'cpu') {
      await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start')
      cpuAnchor = await page.evaluate(() => performance.now())
    }
    const shots = []
    let ticks
    let gesture = null
    // ── 像素證據不再只接 gesture(2026-09-12)────────────────────────────────────
    // 原本只有 `mode === 'gesture'` 開 screencast,於是 wheel / mouse 兩條路徑**完全沒有像素證據**,
    // `--assert-max-blank-frames=0` 這道目的地閘也就只守得到合成手勢。
    // 但 user 回報「捲動卡頓」用的是**真滾輪**,驗收路徑 ≠ 回報路徑 = 閘守錯地方。
    // 現在所有模式都開 screencast,讓同一套空白偵測(ANALYZE_FRAMES / analyzeGesture)適用於全部路徑。
    // PNG 而不是 JPEG:白底要是純 255 才能把 DS 骨架色(`bg-muted` ≈ 240)與分隔線當墨跡,JPEG 雜訊會把白弄髒。
    const cast = []
    // 每一趟都收擷取端的追蹤(先開追蹤、再開 screencast,第一張才對得到):截圖的時間戳會晚,「最長沒有新畫面」要用合成器畫出那一張的時刻
    // (lib `castDrawTimes`;類別與感知閘同一組,開銷小)。追蹤趟(--trace)另外收執行緒與光柵。
    const tracer = await startTrace(browser, { categories: trace ? [...new Set([...TRACE_CATEGORIES, ...CAPTURE_TRACE_CATEGORIES])] : CAPTURE_TRACE_CATEGORIES })
    const [clockEpochMs, originMs] = await page.evaluate(() => { console.timeStamp('fs-clock'); return [performance.timeOrigin + performance.now(), performance.timeOrigin] })
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { cast.push({ data, ts: metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
    await cdp.send('Page.startScreencast', { format: 'png', maxWidth: VW, maxHeight: VH, everyNthFrame: 1 })
    for (const end = Date.now() + 5_000; !cast.length && Date.now() < end;) await page.waitForTimeout(10) // 截圖串流送來第一格之後才出手 —— 固定等待:輪詢間隔
    // 正對照在所有模式都要把骨架底關掉、列殼也一起(理由見 gesture 分支的註解):
    // 只忙等主執行緒已經不會產生空白。
    if (sabotage) await page.addStyleTag({ content: '[data-row-shell-band],[data-row-shell]{display:none !important}' })
    // 第三階對照組:直接把列內容藏掉,中央區必然沒有墨跡 —— 證明的是「偵測器會紅」,
    // 不是「這台機器重現得出真實空白」。兩者要分開報,不可混為一談(見下方 tier 說明)。
    // 只藏**中央量測區**的列:整頁都藏起來畫面就不再變化,合成器不送新幀(實測整趟只出 4 幀,
    // 反而變成另一種餓死)。左右釘選欄照常渲染並跟著捲,幀就持續產生,而中央區是必然的空白。
    if (hideContent) await page.addStyleTag({ content: '[data-datatable-panel="center"] [data-row-index]{visibility:hidden !important}' })
    // 追蹤趟(--trace,不計分):時間窗 = 出手前到觀測窗結束,錨用頁內 console.timeStamp(trace 的 ts 與 performance.now 不同源)
    if (trace) await page.evaluate(() => console.timeStamp('fs-trace-start'))
    if (lagBusyMs) {
      // 落後對照組:每一個畫面更新都剛好移動 1.5 個視窗高,跟機器快慢無關。第一段由真滾輪起頭(平滑捲動關掉,一次到位);之後每次捲動事件忙等一段,
      // 再在同一個畫面更新的 rAF 裡把下一段位移排好 → 下一個畫面更新一定又移動 1.5 個視窗高,中間沒有空檔。
      // 不照時間送滾輪:快機器追得上、慢機器併成一次,都沒得判;等頁面通知再送,會晚一兩個畫面更新才到,忙等久的那格被元件當成真的停了。
      const lx = mode === 'pinned' && pointer !== 'center' ? setup.px : setup.cx, ly = mode === 'pinned' && pointer !== 'center' ? setup.py : setup.cy
      if (lx == null) return { noTarget: true }
      const stepPx = Math.round(setup.H * 1.5)
      await page.evaluate(({ ms, stepPx, steps }) => {
        const el = document.querySelector('[data-datatable-hscroll]'); window.__fsLagSteps = 0
        el.addEventListener('scroll', () => {
          const b = performance.now(); while (performance.now() - b < ms) { /* busy */ }
          if (++window.__fsLagSteps < steps) requestAnimationFrame(() => { el.scrollTop += stepPx })
        }, { passive: true })
      }, { ms: lagBusyMs, stepPx, steps: LAG_CONTROL_STEPS })
      await page.mouse.move(lx, ly)
      const t0 = Date.now()
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: lx, y: ly, deltaX: 0, deltaY: stepPx, modifiers: 0 })
      // 走不完就照走到的判:落後次數不夠由呼叫端重跑、三趟都不夠報儀器失效
      await page.waitForFunction((n) => window.__fsLagSteps >= n, LAG_CONTROL_STEPS, { timeout: 60_000 }).catch(() => {})
      ticks = { applied: 1, wallMs: Date.now() - t0 }
    } else if (mode === 'gesture') {
      // 真實呈現幀:合成手勢走原生輸入管線捲中央區。
      // 正對照 = 「儀器在該紅的時候會紅」。只忙等主執行緒不會空白:未掛載區鋪著骨架底(`[data-row-shell-band]`),
      // 由合成器搬運,主執行緒卡死也有東西可畫(CI 實測忙等 120ms 空白 0 幀)。所以**連骨架底一起關掉**(已在上面統一處理):
      // 沒有地板 + 主執行緒卡死 = 真的什麼都沒有,偵測器不紅就是偵測器壞了。
      // 列殼(`[data-row-shell]`)元件已經不畫,仍一起關:有人又加回來,它會把空白填滿,正對照就紅不了。
      if (sabotage) {
        if (busyMs > 0) await page.evaluate((ms) => { document.querySelector('[data-datatable-hscroll]').addEventListener('scroll', () => { const b = performance.now(); while (performance.now() - b < ms) { /* busy */ } }, { passive: true }) }, busyMs)
      }
      const t0 = Date.now()
      await cdp.send('Input.synthesizeScrollGesture', { x: setup.cx, y: setup.cy, yDistance: -GESTURE_PX, speed: GESTURE_SPEED, gestureSourceType: 'mouse', preventFling: true })
      const wallMs = Date.now() - t0
      const gestureEnd = await page.evaluate(() => performance.now())
      await page.waitForTimeout(SETTLE_MS) // 停手後的觀測窗:繼續取樣,看空白要多久才補回、停捲那一次重畫有沒有長工 —— 固定等待:停手後的觀測窗本身
      ticks = { applied: 1, wallMs }
      gesture = { gestureEnd }
    } else if (mode === 'mouse' || mode === 'pinned') {
      // 真輸入:CDP Input.dispatchMouseEvent mouseWheel(page.mouse.wheel 底層同一個呼叫),但**不等回應**——
      // 等回應會被主執行緒的忙碌拖成 60ms+ 一個事件(實測 63.7ms),OS 送滾輪事件不會等 render,所以照 16ms 節奏丟進輸入管線,最後再一起收。
      // pinned:同一條路,指標停在左釘選面板上(2026-11-05 Q2b 起釘選欄上是原生捲動)。
      // 規則 G-P(2026-11-16,lib `pinnedMechanismPlan`):參考那邊的釘選欄是元件轉發、受測已是原生捲動時,參考的指標改停在中央欄量原生捲動
      // (同一段滾輪序列、同一個刻度),讓分子分母走同一種捲動機制;`pointer === 'center'` 只會由那條規則給。
      const onPinned = mode === 'pinned' && pointer !== 'center'
      if (onPinned && setup.px == null) return { noTarget: true }
      const wx = onPinned ? setup.px : setup.cx, wy = onPinned ? setup.py : setup.cy
      await page.mouse.move(wx, wy)
      const t0 = Date.now(); let applied = 0; const pending = []
      for (let i = 0; i < TICKS; i++) {
        // 對照組 (b):忙等要排成頁面自己的 task(setTimeout),直接在 Runtime.evaluate 裡忙等不會被 longtask 觀測器記到(2026-09-09 實測只記到 99ms)
        if (sabotage && i === BUSY_AT) await page.evaluate((ms) => { setTimeout(() => { const b = performance.now(); while (performance.now() - b < ms) { /* busy */ } }, 0) }, BUSY_MS)
        pending.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: wx, y: wy, deltaX: 0, deltaY: DELTAS[i % DELTAS.length], modifiers: 0 })); applied++
        if (SHOTS && (i === 14 || i === 29)) pending.push(cdp.send('Page.captureScreenshot', { format: 'png' }).then(({ data }) => shots.push({ afterTick: i + 1, b64: data })))
        const wait = t0 + (i + 1) * TICK_MS - Date.now(); if (wait > 0) await sleep(wait) // 固定等待:滾輪的輸入節奏
      }
      await Promise.all(pending); shots.sort((a, b) => a.afterTick - b.afterTick)
      ticks = { applied, wallMs: Date.now() - t0 }
    } else {
      ticks = await page.evaluate(RUN_TICKS, { ticks: TICKS, tickMs: TICK_MS, deltas: DELTAS, target: mode, busyAt: sabotage ? BUSY_AT : null, busyMs: BUSY_MS })
      if (ticks.noTarget) return { noTarget: true }
    }
    if (mode !== 'gesture' || lagBusyMs) await page.waitForTimeout(SETTLE_MS) // 停手後的觀測窗:繼續取樣,看空白要多久才補回 —— 固定等待:停手後的觀測窗本身
    // 先停截圖、再停追蹤:反過來的話,停追蹤那段時間又送來的截圖沒有擷取紀錄可以對,整趟就只能用截圖時間(2026-12-23 滑鼠 36 趟有 12 趟)
    await cdp.send('Page.stopScreencast').catch(() => {})
    const windowEndTs = Date.now() / 1000 // 與 screencast metadata.timestamp 同為 epoch 秒
    let traceOut = null
    if (trace) {
      await page.evaluate(() => console.timeStamp('fs-trace-end'))
      await page.evaluate(STEP_ROWS, { steps: RESTYLE_STEPS })
    }
    const events = await tracer.stop()
    if (trace) {
      try {
        traceOut = { summary: summarizeTrace(events, findMark(events, 'fs-trace-start'), findMark(events, 'fs-trace-end')), raw: events }
        traceOut.summary.counts.restyledElements = restyledElements(events, findMark(events, 'fs-restyle-start'), findMark(events, 'fs-restyle-end'))
      } catch (e) {
        if (!(e instanceof TraceInstrumentError)) throw e
        traceOut = { error: e.message, raw: events }
      }
    }
    // screencast 在所有模式都要收(2026-09-12):`gestureEnd` 只有 gesture 分支自己量得到,
    // 其餘模式用「最後一次 wheel 事件時間」當等價點 —— `analyzeGesture` 內部本來就會用
    // DOM 取樣裡最後一次 scrollTop 變動覆寫它,這裡給的是 fallback。
    cast.sort((a, b) => a.ts - b.ts) // 截圖在背景編碼,先拍的會後到(2026-12-23 實測 301 張有 4 處顛倒):照拍的順序看,不照送達的順序
    if (SHOTS && mode === 'mouse') { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }); shots.push({ afterTick: 0, b64: data }) } // 靜止基準:同一位置畫完後的近白比例
    let prof = null
    if (profile) { const { profile: p } = await cdp.send('Profiler.stop'); prof = p }
    let cpuProf = null
    if (cpuAnchor != null) { const { profile: p } = await cdp.send('Profiler.stop'); cpuProf = p }
    const m1 = await metrics()
    const raw = await page.evaluate(STOP_SAMPLER)
    // 每一張截圖的畫面是合成器什麼時候畫的(epoch 秒,與 ts 同一個時鐘);找不到時鐘記號或沒有擷取事件 → 不給,`analyzeGesture` 記成 'cast'
    const clockUs = findMark(events, 'fs-clock')
    const drawn = clockUs == null ? null : castDrawTimes(events, cast.map((f) => clockUs + (f.ts * 1000 - clockEpochMs) * 1000), { contentAt: contentAtOf(raw.frames, (t) => clockUs + (originMs + t - clockEpochMs) * 1000) })
    // 這個瀏覽器的截圖時間戳是哪一種(lib `pairCasts`):印出來,換瀏覽器版本時看得到讀法有沒有跟著對
    const castClock = drawn?.clock ?? null
    if (drawn?.basis === 'trace') cast.forEach((f, i) => { f.drawnTs = f.ts - (clockUs + (f.ts * 1000 - clockEpochMs) * 1000 - drawn.drawnUs[i]) / 1e6 })
    gesture = cast.length ? { cast, castClock, stillWhy: drawn?.basis === 'trace' ? null : clockUs == null ? '追蹤裡找不到時鐘記號' : '有截圖配不到它的擷取紀錄', gestureEnd: gesture?.gestureEnd ?? null, windowEndTs } : null
    const shotStats = []
    for (const s of shots) shotStats.push({ afterTick: s.afterTick, ...(await page.evaluate(ANALYZE_SHOT, { b64: s.b64, band })) })
    const a = analyze(raw.frames)
    let g = null
    if (gesture) {
      const shotsG = await page.evaluate(ANALYZE_FRAMES, { list: gesture.cast, band, ruler })
      // 非 gesture 模式沒有自量的結束點:用最後一次 wheel 事件當 fallback(`analyzeGesture` 內部仍會以
      // DOM 取樣裡最後一次 scrollTop 變動覆寫;這裡只是避免 null 傳進去)。
      const endFallback = gesture.gestureEnd ?? (raw.wheelTs.length ? raw.wheelTs[raw.wheelTs.length - 1].t : 0)
      g = { ...analyzeGesture(shotsG, raw.frames, endFallback, gesture.windowEndTs), gestureWallMs: ticks.wallMs, castClock: gesture.castClock, stillWhy: gesture.stillWhy }
    }
    const tickTs = raw.wheelTs.map((w) => w.t); const gaps = tickTs.slice(1).map((t, i) => t - tickTs[i])
    // 這台機器畫一個視窗要多久 = 視窗列數 × 每列成本 + commit 固定成本(取自元件自己量的 `data-shell-state`;這幾個欄位 0.1.0-beta.170 起元件不再回報,只剩參考建置是舊版時讀得到)。
    // 長工的絕對門檻照這個值放寬(lib longTaskLimit);一份都讀不到就用原本的絕對門檻,不放寬。
    //
    // **旗標只在量完之後才開(2026-09-11 踩過)**:`__DT_DEBUG_SHELL` 會讓元件每次 commit 都往捲動容器寫一個長字串屬性,
    // 而 `data-table.css` 有 `[data-datatable-hscroll]` 的屬性選擇器 —— 等於每次 commit 多一輪樣式重算。
    // 一開始我用 `addInitScript` 整跑開著,CI 的長工從 113/101/110ms 變成 105/663/359ms、script 874 → 1008-1235ms,
    // **儀器把被量的東西弄慢了**。現在改成:量完 → 開旗標 → 推一格捲動逼出一次 commit → 讀屬性。
    await page.evaluate(() => {
      window.__DT_DEBUG_SHELL = true
      const el = document.querySelector('[data-datatable-hscroll]')
      if (el) el.scrollTop += 1
    }).catch(() => {})
    await untilSettled(page, undefined, { pendingTimers: false }) // 推一格之後等那一次 commit 把 data-shell-state 寫回(量測已結束,這段不影響任何判定值)
    const shellCost = await page.evaluate(() => {
      const el = document.querySelector('[data-datatable-hscroll]')
      const st = el?.getAttribute('data-shell-state')
      if (!st) return null
      const num = (k) => { const m = st.match(new RegExp(k + '=([0-9.]+)')); return m ? Number(m[1]) : null }
      // **用峰值不用當下值**(2026-09-12):`costPerRow` 是平滑值,手勢結束後讀到的是最後那個微小 commit,會把畫不動的機器看成畫得動。
      // `costPeak` 是元件在整段手勢記的高水位;舊 build 沒有這個欄位時退回 costPerRow(行為同以前)。
      const cpr = num('costPeak') ?? num('costPerRow'), fixed = num('fixed')
      if (cpr == null || fixed == null) return null
      const rows = Math.max(1, Math.ceil(el.getBoundingClientRect().height / 40))
      return { cost: rows * cpr + fixed }
    }).catch(() => null)
    // 追蹤趟另拍靜止時的合成層(LayerTree 不跟 Tracing 同時開:它本身有成本;計分的追蹤趟只在第一輪拍,診斷用)
    if (traceOut && traceLayers) { try { traceOut.layers = await layerTreeSnapshot(page, cdp, { nudge: (p) => p.evaluate(() => { const el = document.querySelector('[data-datatable-hscroll]'); el.scrollTop += 1; return new Promise((r) => requestAnimationFrame(() => { el.scrollTop -= 1; r() })) }) }) } catch (e) { traceOut.layers = { error: e.message } } }
    return {
      trace: traceOut,
      build: build.label, mode, sabotage, busyUsed: sabotage ? busyMs : 0, forcedInk: hideContent, setup, ticks, errors, shotStats, shellCost, ...a, g, frames: raw.frames,
      pinnedPointer: mode === 'pinned' ? (pointer === 'center' ? 'center' : 'pinned') : null,
      attribution: raw.loafErr ? null : { ...attributeLongFrames(raw.loafs), coverage: longTaskCoverage(raw.longs, raw.loafs) }, loafErr: raw.loafErr, loafs: raw.loafs,
      // CPU 取樣的視窗 = 長影格 ∪ long task(瀏覽器沒給長影格的 long task 也要歸得到檔)
      cpuAttribution: cpuProf ? cpuInLongFrames(cpuProf, cpuAnchor, [...raw.loafs, ...raw.longs.map((l) => ({ s: l.start, d: l.dur }))]) : null,
      longs: raw.longs, longCount: raw.longs.length, longMax: raw.longs.reduce((m, l) => Math.max(m, l.dur), 0), longSum: raw.longs.reduce((s, l) => s + l.dur, 0),
      commits: raw.commits, scrollEvents: raw.scrollEvents, finalScroll: raw.finalScroll, scrolled: (raw.finalScroll ?? 0) - START_PX,
      wheelSeen: raw.wheelTs.length, wheelTrusted: raw.wheelTs.filter((w) => w.trusted).length, wheelGapMean: gaps.length ? gaps.reduce((x, y) => x + y, 0) / gaps.length : 0, wheelGapMax: gaps.reduce((m, g) => Math.max(m, g), 0),
      perf: Object.fromEntries(['ScriptDuration', 'LayoutCount', 'RecalcStyleCount', 'LayoutDuration', 'TaskDuration'].map((k) => [k, +((m1[k] ?? 0) - (m0[k] ?? 0)).toFixed(3)])),
      profile: prof,
    }
  } finally { await closeBrowserBetweenRounds(browser) }
}

const line = (r, i) => {
  const tag = `[${r.build}/${r.mode}${r.sabotage ? '/對照組' : ''} #${i}]`
  if (r.g) return `${tag} 呈現 ${r.g.presented} 幀(幀距 max ${r.g.presentedGapMax.toFixed(0)}ms 平均 ${r.g.presentedGapMean.toFixed(1)}ms);` +
    (Number.isFinite(r.g.advanceGapMean) ? `畫面推進 ${r.g.advanced} 幀(幀距 max ${r.g.advanceGapMax.toFixed(0)}ms 平均 ${r.g.advanceGapMean.toFixed(1)}ms);` : '') +
    (Number.isFinite(r.g.stillMaxMs) ? `最長 ${r.g.stillMaxMs.toFixed(0)}ms 沒有新畫面${r.g.stillBasis === 'drawn' ? `(依畫出來的時刻;截圖時間 ${r.g.stillMaxCastMs.toFixed(0)}ms,時間戳是${r.g.castClock === 'display' ? '預計顯示' : '送達'}的時刻)` : r.g.stillBasis ? '(截圖時間,只印不判:拿不到畫出來的時刻)' : ''}、只剩骨架底 ${r.g.skeletonOnlyFrames} 幀(最長連續 ${r.g.skeletonOnlyMaxMs.toFixed(0)}ms);` : '') +
    `中央空白:${r.g.blankFrames} 幀、最多 ${r.g.blankMaxBands}/${r.g.bandsPerFrame} 帶、最長連續 ${r.g.blankLongestMs.toFixed(0)}ms、面積×時間 ${r.g.blankAreaMs.toFixed(0)}ms;` +
    (r.g.bodyUsable ? `整個表身(${[r.g.bodyUsable.left ? '左釘選' : null, '中央', r.g.bodyUsable.right ? '右釘選' : null].filter(Boolean).join('+')})露白:${r.g.bodyBlankFrames} 幀、最長連續 ${r.g.bodyBlankLongestMs.toFixed(0)}ms、面積×時間 ${r.g.bodyBlankAreaMs.toFixed(0)}ms;釘選區露白 ${r.g.pinnedBlankFrames} 幀;` : '') +
    `列殼:${r.g.shellFrames} 幀(最多 ${r.g.shellMax} 列);手勢 ${r.g.gestureWallMs}ms 捲 ${r.scrolled}px;` +
    `long task ${r.longCount}(最長 ${r.longMax.toFixed(0)}ms 合計 ${r.longSum.toFixed(0)}ms);script ${(r.perf.ScriptDuration * 1000).toFixed(0)}ms layout ${(r.perf.LayoutDuration * 1000).toFixed(0)}ms(${r.perf.LayoutCount} 次);` +
    `靜止後 DOM 列缺 ${r.frames[r.frames.length - 1]?.missing ?? '-'} 格空 ${r.frames[r.frames.length - 1]?.empty ?? '-'}` +
    (r.errors.length ? `;pageerror ${r.errors.length}(${r.errors[0].slice(0, 80)})` : '')
  return `${tag} DOM空白 max ${pct(r.domMax)}(列缺 ${r.missingMax} / 格空 ${r.emptyMax},${r.domFrames} 幀,最長連續 ${r.domStreak.frames} 幀 ${r.domStreak.ms.toFixed(0)}ms);` +
    `預估paint空白 max ${pct(r.paintMax)}(${r.paintFrames} 幀,最長連續 ${r.paintStreak.frames} 幀 ${r.paintStreak.ms.toFixed(0)}ms);` +
    `主幀間隔 max ${r.dtMax.toFixed(0)}ms 平均 ${r.dtMean.toFixed(1)}ms;單幀最大位移 ${r.jumpMax}px;` +
    `long task ${r.longCount}(最長 ${r.longMax.toFixed(0)}ms 合計 ${r.longSum.toFixed(0)}ms);script ${(r.perf.ScriptDuration * 1000).toFixed(0)}ms layout ${r.perf.LayoutCount} style ${r.perf.RecalcStyleCount};` +
    `捲了 ${r.scrolled}px,wheel 事件 ${r.wheelSeen}(trusted ${r.wheelTrusted},平均間隔 ${r.wheelGapMean.toFixed(1)}ms max ${r.wheelGapMax.toFixed(0)}ms),commits ${r.commits},scroll 事件 ${r.scrollEvents},左右面板 scrollTop 落差 max ${r.leftLagMax}px` +
    (r.shotStats.length ? `;截圖近白 ${r.shotStats.map((s) => `${s.afterTick === 0 ? '靜止基準' : '第' + s.afterTick + '刻'} 中間 ${s.center == null ? '-' : pct(s.center)} / 左 ${s.left == null ? '-' : pct(s.left)}`).join(',')}` : '') +
    (r.errors.length ? `;pageerror ${r.errors.length}(${r.errors[0].slice(0, 80)})` : '')
}

// ── 主流程 ──
const results = []
// 計分的追蹤趟(pinned + --ref + --trace;`traceJudged`):每趟 { build, mode, i, checkerboard, drawFrame, scrolled, pinnedPointer, setup, error }。
// 與 results 分開放:量測趟的空白 / 長工 / 幀距不能被 Tracing 的開銷改到,追蹤趟也不進那三項。
const traceTrips = []
const traceJudged = (mode) => mode === 'pinned' && !!REF_LABEL && TRACE_DIR !== '' && !SELFTEST
let failed = 0

// **行為對照用的注入口**(2026-09-21)。
//
// 這支閘最關鍵的判斷不在 `classifyRun`(那支是純函式、已有判定表),而在**呼叫端怎麼用它**:
//   · 儀器失效的那一趟作廢,不計入效能判定;
//   · 但「產品炸了」(pageerror / 靜止後仍缺列)必須看**全部**的趟,不能只看可用的那些。
// 第二條我自己在 2026-09-21 寫壞過一次(把它縮到 usableResults),而當時所有測試照樣全綠 ——
// 因為 meta-test 只驗了純函式與可達性,沒有任何東西驗**呼叫端的行為**。
//
// `--inject-runs=<檔>` 直接餵一批合成的 run 進判定段,完全不開瀏覽器,
// 讓 meta-test 可以造出「全部作廢」「作廢但頁面炸了」「乾淨」三種局面並檢查退出碼與訊息。
// 只在明確給這個旗標時生效,正常跑一律走真瀏覽器。
const INJECT_RUNS = arg('inject-runs', '')
if (INJECT_RUNS) {
  // 接受兩種形狀:舊的 run 陣列,或 `--json` 寫出的物件(`{ results: [...] }`,2026-11-16 起)—— CI artifact 可以原樣重算判定
  const injected = JSON.parse(readFileSync(INJECT_RUNS, 'utf8'))
  for (const r of Array.isArray(injected) ? injected : (injected.results ?? [])) {
    results.push({ build: r.build ?? 'inject', mode: r.mode ?? 'gesture', errors: r.errors ?? [], frames: r.frames ?? [], scrolled: r.scrolled ?? 0, g: r.g ? { ...(r.g.stillMaxMs == null ? stillPictureStats(r.g.shots, r.g.windowEndTs ?? null) : {}), ...r.g } : null, // 舊 artifact 沒有這幾欄 → 從它存的幀重算
      paintMax: r.paintMax ?? 0, domMax: r.domMax ?? 0, longSum: r.longSum ?? NaN, setup: r.setup ?? null, pinnedPointer: r.pinnedPointer ?? null })
  }
  // 計分的追蹤趟(`--json` 寫出的 traceTrips 原樣吃回;沒有這個欄位 = 沒有追蹤資料,判定段依 `traceJudged` 以儀器失效紅,不當 0)
  for (const t of Array.isArray(injected) ? [] : (injected.traceTrips ?? [])) {
    traceTrips.push({ build: t.build ?? 'inject', mode: t.mode ?? 'pinned', i: t.i ?? null, checkerboard: t.checkerboard ?? NaN, checkerboardFrames: t.checkerboardFrames ?? NaN, checkerboardLayersMax: t.checkerboardLayersMax ?? NaN, restyledElements: t.restyledElements ?? NaN, drawFrame: t.drawFrame ?? NaN, scrolled: t.scrolled ?? 0, pinnedPointer: t.pinnedPointer ?? null, setup: t.setup ?? null, error: t.error ?? null })
  }
  console.log(`⚑ 注入模式:${results.length} 趟合成資料${traceTrips.length ? `、${traceTrips.length} 趟追蹤` : ''},不開瀏覽器(僅供 meta-test 驗判定段的行為)`)
}

// ── 對參考建置(--ref)的比值判定:**一份**指標清單與判定式,灰區加量的初判與終判共用(M17;2026-10-14)──
// 同族三條(中央區最長連續空白 / 主執行緒長工合計 / 幀距平均)× 三種 CI 跑法全部經這裡,判準在 lib `refRatioDecision`:
// ≤ 1.25× 過;中間灰區看單側 Mann–Whitney;> 1.5× 時,長工合計與幀距要秩檢定分得開、或對數 Welch t p ≤ 0.05、或兩邊都只有 1 趟才紅,
// 否則走灰區同一條路(能加量就加、不能就不指控),空白則照舊直接紅(`capNeedsNoiseSupport`)。M10:同族一起換,不留「另一條不變」。
// 幀距那條量「畫面推進的幀」(捲動位置真的換了),不再量合成器送出的全部呈現幀(理由見 lib `advanceGapStats`)。
const ASSERTING = ASSERT_BLANK_FRAMES !== '' || ASSERT_BLANK_MS !== '' || ASSERT_LONG_TASK_MS !== '' || ASSERT_FRAME_GAP_MS !== '' || ASSERT_SHELL_FRAMES !== ''
const isUsable = (r) => classifyRun({ g: r.g, frames: r.frames, scrolled: r.scrolled, gesturePx: GESTURE_PX }).usable
let runtimeDiffMemo = null
const runtimeDiffers = () => (runtimeDiffMemo ??= runtimeSourceDiffers(REF_LABEL))
// needsRuntimeDiff:兩邊零個執行期檔案差異時跳過(理由見判定段 2026-09-19 那段);空白那條原本就不受此限,照舊。
// capNeedsNoiseSupport(2026-10-14 R1d,lib `refRatioDecision` 必填):超過 1.5× 時要不要「雜訊撐得住」才紅。
//   · 長工合計 / 幀距 = true:CI 72 個 job 的逐趟數字與置換重抽都在這兩項上做過(38346602 長工合計 5.96×、幀距 1.53×,
//     同一份程式碼在 21e25346 是 1.01× / 0.99×)。
//   · 空白 = false:放寬的理由(長工門檻統計量)不適用、置換重抽沒做、CI 上 110 次空白比值全是參考為 0 退回絕對門檻 ——
//     沒有證據就不放寬,超過上限照舊直接紅。空白另走 lib `blankDecision`(比值 + 白幀張數地板,參考是不是 0 同一條式子;
//     2026-11-16 覆核二 MF-R1 / SF-R2),每趟的張數由 `blankSeries` 算(`runOf` 下方)。
const RATIO_CHECKS = {
  blank: { key: 'blank', name: () => '中央區最長連續空白', rawLimit: ASSERT_BLANK_MS, needsRuntimeDiff: false, capNeedsNoiseSupport: false, pick: (r) => r.g.blankLongestMs },
  longSum: { key: 'longSum', name: () => '主執行緒長工合計', rawLimit: ASSERT_LONG_TASK_MS, needsRuntimeDiff: true, capNeedsNoiseSupport: true, pick: (r) => r.longSum },
  frameGap: {
    key: 'frameGap',
    name: () => '畫面推進的幀距平均',
    rawLimit: ASSERT_FRAME_GAP_MS, needsRuntimeDiff: true, capNeedsNoiseSupport: true,
    pick: (r) => r.g?.advanceGapMean ?? NaN,
  },
  // 捲動中最長多久沒有新畫面(2026-12-22,BL-709;lib stillPictureStats)。平均那一條看不到「中間停一下」;為什麼 2026-09-19 說最大值不能比、現在可以,見檔頭 (a)。
  // 不進結構換代的 1.6 倍(lib STRUCTURE_CHANGE_CHECKS 沒有它:user 看過的讀數是長工合計與推進幀距平均,不是最長一次)。
  // @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#dpr1 擷取缺口判定表 「「捲動中最長多久沒有新畫面」是產品數字,跟參考建置在同一台機器、同一輪比,由快速捲動閘判」
  stillMax: {
    key: 'stillMax',
    name: () => '捲動中最長多久沒有新畫面',
    rawLimit: ASSERT_FRAME_GAP_MS, needsRuntimeDiff: true, capNeedsNoiseSupport: true,
    pick: (r) => stillOnDrawnClock(r.g),
  },
  // 持續空白(2026-11-16 A25 覆核二修補;lib `checkerboardDecision`):白幀張數(上面 blank 的地板)只數連續幾張,整片白而且不變時截圖串流不重送,
  // 持續的白只算 1 張。這一項改用 CDP 追蹤裡有缺圖的合成幀數(合成器每畫一幀、每個缺圖塊的層記一次,歸回張數;不靠截圖節奏)。
  // `source: 'trace'` = 值取自另跑的追蹤趟(traceTrips),不取自量測趟;只在 pinned + --ref + --trace 時判(`traceJudged`),不進灰區加量。
  // 不放寬(capNeedsNoiseSupport: false):與空白同理 —— 使用者看得到的白,R1d 放寬的證據不適用。needsRuntimeDiff: false 同空白。
  // **單位 = 有缺圖的合成幀數**(2026-12-16,BL-011;lib/cdp-trace-summary.mjs `checkerboardFrames`):cc 的 checkerboard 事件是每張合成幀、每個缺圖的層各一筆,
  // 單一捲動盒每列左右各一個黏住層,同一張幀十幾層一起缺就是十幾筆 —— 事件數量到的是層數,不是白了多久。事件數(舊單位)照舊記在 traceTrips.checkerboard、並排印。
  checkerboard: { key: 'checkerboard', source: 'trace', name: () => '持續空白(追蹤裡有缺圖的合成幀數)', rawLimit: '', needsRuntimeDiff: false, capNeedsNoiseSupport: false, pick: (t) => t.checkerboardFrames },
}
// 一趟 pinned 的實際捲動機制:釘選面板在共用捲動盒裡,或 G-P 把指標移到中央欄 → 原生;讀不到 → null(不當成任何一邊)
const effectiveNative = (r) => (r.pinnedPointer === 'center' ? true : typeof r.setup?.pinnedInScroller === 'boolean' ? r.setup.pinnedInScroller : null)
// 灰區加量的初判只看量測趟的那幾項(追蹤趟那一項在量測趟之後才量、不加量)
const activeRatioChecks = () => (REF_LABEL ? Object.values(RATIO_CHECKS).filter((c) => c.source !== 'trace' && (!c.needsRuntimeDiff || runtimeDiffers())) : [])
// 計分追蹤趟的可用與否:有「有缺圖的合成幀數」(追蹤摘要拿到了;只有舊單位的事件筆數不算)而且這一趟真的捲了;其餘照實記為沒量到(不當 0)
// (只有舊單位 checkerboard、沒有 checkerboardFrames 的舊資料 = 沒量到:事件數換算不回張數)
const traceUsable = (t) => Number.isFinite(t.checkerboardFrames) && t.scrolled > 0
// pick 可能取不到(例:wheel 沒有截圖幾何 `r.g`),取值本身也可能丟例外 —— 一律當 NaN
const valsOf = (rs, pick) => rs.map((r) => { try { return pick(r) } catch { return NaN } })
/**
 * 一個受測 build/mode 對「同模式參考」的比值判定。`no-ref` = 參考沒有可當分母的值(例:兩邊空白都是 0);
 * `na` = 這個模式沒有這項量測;其餘 verdict 見 lib `refRatioDecision`。
 * **分母要取「同一個模式」的參考值**(2026-09-12 修):原本寫死 `${REF_LABEL}/gesture`,`--mode=wheel` 找不到分母就整項退回絕對門檻。
 */
const confirming = new Map() // `跑法|建置` → 複量前的紅(lib settleConfirm:沒量滿就用它)
const ratioDecision = (check, label, mode, usable, canAddMore) => {
  const now = ratioDecisionNow(check, label, mode, usable, canAddMore)
  const first = check.key === 'longSum' ? confirming.get(`${mode}|${label}`) : null
  return first ? settleConfirm(first, now) : now
}
// 這一種跑法裡,要互比的幾份建置(受測、參考、A/A)推進幀距是不是用同一種量法算的(lib mixedAdvanceBasis);不是 → 幀距那一項不比,判定段以儀器失效紅
const advanceMix = (label, mode, usable) => mixedAdvanceBasis(Object.fromEntries([label, REF_LABEL, AA_LABEL].filter(Boolean).map((b) => [b, usable.filter((r) => r.build === b && r.mode === mode).map((r) => r.g?.advanceBasis)])))
const ratioDecisionNow = (check, label, mode, usable, canAddMore) => {
  // 規則 G-P(2026-11-16,lib `pinnedComparable`;【AI 推導 2026-11-16】):pinned 模式只比**同一種捲動機制**。
  // 每一趟的實際機制 = 釘選面板在共用捲動盒裡(原生捲動,2026-11-05 Q2b 起)或指標被 G-P 移到中央欄(原生)→ 原生;否則元件轉發。
  // 參考轉發、受測原生時,G-P 已經把參考的指標移到中央欄 → 兩邊都是原生,三項都比;參考原生、受測轉發(例:退回 Q2b 的 PR)→
  // 長工照比,空白與幀距印 mechanism-differs(這一側沒有可對的同機制路徑)。機制讀不到 / 同一份建置各趟不一致 → 同樣不比那兩項,照實印。
  const mech = (b) => [...new Set(usable.filter((r) => r.build === b && r.mode === mode).map(effectiveNative))]
  if (mode === 'pinned') {
    const v = pinnedComparable(check.key, mech(REF_LABEL), mech(label))
    // 'ref-native-mine-forwarding' = 這一側本來就沒有同機制路徑(照印、不判);'gp-missed' / 'unreadable' = 該量的同機制路徑沒量到 →
    // 呼叫端以「儀器失效」紅(覆核 SF1;lib pinnedComparable 的註解)
    if (!v.compare) return { verdict: v.why === 'ref-native-mine-forwarding' ? 'mechanism-differs' : 'mechanism-unmeasured', why: v.why, ref: v.ref, mine: v.mine }
  }
  if (check.key === 'blank') {
    // 中央區最長連續空白:比值 + 白幀張數地板,參考是不是 0 都走同一支(lib `blankDecision`;覆核二 MF-R1 / SF-R2)。
    // A/A 那份的毫秒給比值的修正子、張數給地板(兩份參考取較多的那份);A/A 量不到 / 機制不同 → 只看 ref。
    const tripsOf = (rs) => rs.map(blankTrip)
    const p = aaPartOf(mode, usable)
    return blankDecision({
      mine: tripsOf(usable.filter((r) => r.build === label && r.mode === mode)),
      ref: tripsOf(usable.filter((r) => r.build === REF_LABEL && r.mode === mode)),
      aa: p ? tripsOf(p.runs) : null, aaBlockedWhy: p?.blockedWhy ?? null, canAddMore,
    })
  }
  if (check.key === 'checkerboard') {
    // 持續空白(lib `checkerboardDecision` = 空白同一條式子,次數當比值值也當地板單位)。`usable` 這時是可用的追蹤趟;
    // A/A 那份的次數給比值的修正子與地板(兩份參考取較多的);A/A 量不到 / 機制不同 → 只看 ref。
    const p = aaPartOf(mode, usable)
    const counts = (rs) => valsOf(rs, check.pick)
    return checkerboardDecision({
      mine: counts(usable.filter((r) => r.build === label && r.mode === mode)),
      ref: counts(usable.filter((r) => r.build === REF_LABEL && r.mode === mode)),
      aa: p ? counts(p.runs) : null, aaBlockedWhy: p?.blockedWhy ?? null,
    })
  }
  if (check.key === 'frameGap' && advanceMix(label, mode, usable)) return { verdict: 'na' }
  const refVals = valsOf(usable.filter((r) => r.build === REF_LABEL && r.mode === mode), check.pick).filter(Number.isFinite)
  const refMedian = refVals.length ? median(refVals) : NaN
  const mineVals = valsOf(usable.filter((r) => r.build === label && r.mode === mode), check.pick)
  if (!(refMedian > 0)) return { verdict: 'no-ref', refMedian, refVals, mineVals }
  if (!mineVals.length || !mineVals.every(Number.isFinite)) return { verdict: 'na' }
  // 這一項用哪兩條線(lib `ratioLimitsFor`;BL-709 ①):預設 1.25 / 1.5;滑鼠滾輪快捲的推進幀距 1.5 / 1.5(跟手的代價,user 2026-12-29);只有「參考是三容器舊結構、受測是單一捲動盒」的滑鼠滾輪快捲
  // 長工合計與推進幀距改以 user 選單一捲動盒時看過的最大讀數為上限。結構 = 每一趟開 story 時量到的 `setup.pinnedInScroller`
  // (不看 G-P 移過的指標:這裡問的是建置的結構,不是這一趟滾輪落在哪一種捲動機制上);讀不到 / 各趟不一致 → 照 1.25 / 1.5。
  const structureOf = (b) => [...new Set(usable.filter((r) => r.build === b && r.mode === mode).map((r) => (typeof r.setup?.pinnedInScroller === 'boolean' ? r.setup.pinnedInScroller : null)))]
  const limits = ratioLimitsFor({ checkKey: check.key, mode, refStructure: structureOf(REF_LABEL), mineStructure: structureOf(label) })
  // branch 對 ref:R1d 原封不動;A/A 只當修正子(lib combineWithAA:A/A 不乾淨時分支對 ref~aa 也判一次,兩份都紅才紅;不放寬的那一項照紅)。
  // A/A 自己乾不乾淨(aaOf → aaNoise)照 1.25:同一份參考建置自己比,永遠是同結構。
  const d = refRatioDecision(mineVals, refVals, { canAddMore, capNeedsNoiseSupport: check.capNeedsNoiseSupport, limit: limits.limit, cap: limits.cap })
  return { ...combineWithAA(d, aaOf(check, mode, usable), { mineVals, capNeedsNoiseSupport: check.capNeedsNoiseSupport, limit: limits.limit, cap: limits.cap }), mineVals, refVals, limits }
}
/**
 * 這一跑、這種跑法、這一項指標的 A/A(`<ref>~aa` 對 `<ref>`);沒有 A/A 那份建置的趟 → null(呼叫端照原判定)。
 * pinned:兩份參考的實際捲動機制必須相同(lib `aaMechanismCheck`;覆核 SF2)—— 不同時 A/A 量的是「原生 vs 轉發」,回「量不到」,
 * 讓 branch 對 ref 照原判定,不讓一個量錯的 A/A 去蓋掉分支的退步。
 */
// A/A 那份這一跑、這種跑法的可用趟,與「量不到」的理由(兩份參考機制不同);沒有 A/A 那份建置的趟 → null。比值的修正子(`aaOf`)與
// 空白的白幀張數地板(`blankDecision`)共用這一份,不各判一次。
const aaPartOf = (mode, usable) => {
  if (!AA_LABEL) return null
  const aaRuns = usable.filter((r) => r.build === AA_LABEL && r.mode === mode)
  const everAA = results.some((r) => r.build === AA_LABEL && r.mode === mode)
  if (!aaRuns.length && !everAA) return null
  if (mode === 'pinned' && aaRuns.length) {
    const m = aaMechanismCheck([...new Set(usable.filter((r) => r.build === REF_LABEL && r.mode === mode).map(effectiveNative))], [...new Set(aaRuns.map(effectiveNative))])
    if (!m.same) {
      const mt = (x) => (x === true ? '原生' : x === false ? '轉發' : '讀不到 / 各趟不一致')
      return { runs: aaRuns, blockedWhy: `兩份參考的捲動機制不同(${REF_LABEL} ${mt(m.ref)}、${AA_LABEL} ${mt(m.aa)}),A/A 量的不是同一件事` }
    }
  }
  return { runs: aaRuns, blockedWhy: null }
}
const aaOf = (check, mode, usable) => {
  const p = aaPartOf(mode, usable)
  if (!p) return null
  const refVals = valsOf(usable.filter((r) => r.build === REF_LABEL && r.mode === mode), check.pick)
  if (p.blockedWhy) return { available: false, ratio: NaN, a: NaN, clean: null, forward: null, reverse: null, n: { ref: refVals.filter(Number.isFinite).length, aa: p.runs.length }, why: p.blockedWhy }
  return aaNoise(refVals, valsOf(p.runs, check.pick), { capNeedsNoiseSupport: check.capNeedsNoiseSupport })
}
// 一趟的空白量測(lib `blankDecision` 的輸入):毫秒給比值、最長連續白幀張數給地板、平均幀距只供訊息;取不到 → NaN(不當 0)
const blankTrip = (r) => ({ ms: r.g?.blankLongestMs ?? NaN, run: longestBlankRun(r.g?.blankSeries), gap: r.g?.presentedGapMean ?? NaN })
// 灰區加量的初判:目前這個模式已量到的可用趟,逐一受測 build × 啟用中的指標
const ratioDecisions = (mode, canAddMore) => {
  const usable = results.filter((r) => r.mode === mode && isUsable(r))
  const labels = [...new Set(usable.map((r) => r.build))].filter(isTested)
  return activeRatioChecks().flatMap((check) => labels.map((label) => ({ check, label, decision: ratioDecision(check, label, mode, usable, canAddMore) })))
}
// **交錯執行(ABBA)**(2026-09-25):原本「先跑完第一個 build 的所有趟、再跑下一個」,而這台共享 runner
// 越後面的趟越慢(見檔頭「後兩趟自己會劣化」)—— 於是排在後面的 build(分支)系統性吃虧,比值閘的誤紅方向
// 固定對分支不利。69230cef 實例:只改了閘腳本、產品零變動,main 三趟長工合計 701/368/108、branch 947/691/939,
// 判 939 > 368×1.25 紅。改成每一趟都跑遍所有 build,奇數趟照順序、偶數趟反過來,讓機器漂移平均落在每個 build 上。
const served = []
for (const build of INJECT_RUNS ? [] : BUILDS) served.push({ build, ...(await serve(build.dir)) })
// 一趟量測(含重試與 selftest 的對照階梯),可用的結果推進 results —— 初量與灰區加量共用這一份本體(不留第二份迴圈)
const measureTrip = async ({ build, base, server, mode, i }) => {
  // 崩潰 / 沒溢出 = **儀器沒跑起來**(這次什麼都沒量到),不是量到壞結果 —— 重試一次再判失敗。
  // 2026-09-11 錨例:同一個 job 多 build 一份參考 storybook 之後 runner 更熱,branch 有一趟 story 沒渲染出來。
  // 正對照的干擾要**先輕後重**(2026-09-15)。干擾越重,合成器能送出的幀就越少 ——
  // 這台 2 vCPU 的共享 runner 在忙等 15ms 時整趟只送出 16 幀(本機 64-68)且量到 **0 幀空白**,
  // 也就是干擾把量測通道自己餓死了(上一版的 120ms 更糟,才降到 15ms;方向一致)。
  // 所以先跑「只關掉兩層防空白機制、不忙等」:本機實測仍有 66-67 幀、7-8 幀空白,足以判定偵測器會紅。
  // 只有輕量這趟沒發紅,才加上忙等再試 —— 退回去就是上一版的行為,不會比原本弱。
  const firstBusy = SELFTEST ? 0 : SCROLL_BUSY_MS
  const pointer = pointerOf(build.label, mode)
  let r = await runOnce({ build, mode, base, server, sabotage: SELFTEST, profile: false, busyMs: firstBusy, pointer })
  if (r.instrumentFail || r.crashed || r.noOverflow || r.noTarget) {
    // 重試行只印原因、不印 INSTRUMENT-FAIL 標記:重試成功時這一趟是有量到的,標記會讓整次執行被讀成儀器失效
    const why = r.instrumentFail ? `story 沒開起來(${r.instrumentFail.kind}):${r.instrumentFail.detail}` : r.crashed ? '開始取樣時找不到捲動區' : r.noOverflow ? '沒有垂直溢出' : '找不到 dispatch 目標'
    console.log(`   ⟳ ${build.label}/${mode} #${i}:這一趟儀器沒跑起來(${why}),重試一次`)
    r = await runOnce({ build, mode, base, server, sabotage: SELFTEST, profile: false, busyMs: firstBusy, pointer })
  }
  const fired = (x) => x.g && x.g.presented >= 20 && x.g.blankFrames >= 3
  if (SELFTEST && SCROLL_BUSY_MS > 0 && r.g && !fired(r)) {
    console.log(`   ⟳ 正對照輕量干擾(不忙等)只量到 呈現 ${r.g.presented} 幀 / 空白 ${r.g.blankFrames} 幀 —— 加上每個 scroll 事件忙等 ${SCROLL_BUSY_MS}ms 再試一次`)
    const heavy = await runOnce({ build, mode, base, server, sabotage: true, profile: false, busyMs: SCROLL_BUSY_MS })
    if (heavy.g && !heavy.crashed) r = heavy
  }
  // **第三階:這台機器重現不出真實空白時,改證明「偵測器會紅」**(2026-09-15)。
  // CI 實測:輕量 12 幀、加忙等 16 幀,兩者都 0 幀空白。追下去發現不是干擾太重 ——
  // 輕量反而更少幀。那台 2 vCPU runner 在虛擬化捲動下只有 8-11 fps,**合成器自己就被餓著**,
  // 而「空白」的成因正是合成器超前內容;合成器都超前不了,這個現象在那台機器上結構上不會發生。
  // 所以要把兩件事拆開:
  //   (a) 這個環境能不能重現真實空白 —— 不一定,取決於機器。
  //   (b) 偵測器在有空白時會不會紅 —— **到處都驗得了**,而 `--assert-max-blank-frames=0`
  //       要靠的正是 (b)。把列內容直接藏掉造出必然的空白,偵測器若仍不紅就是真的壞了。
  // 報告會明說用的是哪一階,不讓第三階被誤讀成第一階。
  if (SELFTEST && r.g && !fired(r)) {
    console.log(`   ⟳ 這台機器重現不出真實空白(呈現 ${r.g.presented} 幀、空白 ${r.g.blankFrames} 幀)—— 改用「強制隱藏列內容」驗偵測器本身`)
    const forced = await runOnce({ build, mode, base, server, sabotage: true, profile: false, busyMs: 0, hideContent: true })
    if (forced.g && !forced.crashed) r = forced
  }
  // 第三階每次都驗(M32「儀器要先有對照組」):前兩階已經紅了也再跑一趟強制隱藏,證明「偵測器會紅」
  // 這件事本身不靠機器慢。只多一趟 runOnce,結果掛在 r 上讓下方 selftest 報告多印一行(理由見檔頭 SCROLL_BUSY_MS 下方)。
  if (SELFTEST && r.g && !r.crashed && !r.forcedInk) {
    const forced = await runOnce({ build, mode, base, server, sabotage: true, profile: false, busyMs: 0, hideContent: true })
    r.tier3 = forced.g && !forced.crashed ? { presented: forced.g.presented, blankFrames: forced.g.blankFrames } : null
    if (forced.instrumentFail) console.log(`✗ 第三階對照:${forced.instrumentFail.message}`)
  }
  if (SELFTEST && mode !== 'wheel' && r.g && !r.crashed) {
    const late = await runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer, lateScroll: true })
    const plain = await runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer })
    r.coverControl = { late: uncoveredMainFrames(late.frames), plain: uncoveredMainFrames(plain.frames) }
    // 每一次重畫都移動 1.5 個視窗高 = 一定落後:開著分批必須過、關掉必須紅。落後的次數不夠 = 情境沒造出來,重跑;三趟都不夠算儀器失效
    r.lagControl = []
    for (const busyMs of LAG_CONTROL_BUSY_MS) {
      const lag = async (noBatch) => {
        let got
        for (let k = 1; k <= LAG_CONTROL_TRIES; k++) {
          got = lagFreshDecision((await runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer, noBatch, lagBusyMs: busyMs })).frames)
          if (got.lagged >= LAG_CONTROL_MIN) break
          console.log(`   ⟳ 落後對照組(忙等 ${busyMs}ms、分批${noBatch ? '關' : '開'})第 ${k} 趟只有 ${got.lagged} 次落後(需 ${LAG_CONTROL_MIN})`)
        }
        return got
      }
      r.lagControl.push({ busyMs, off: await lag(true), on: await lag(false) })
    }
    if (mode === 'pinned') {
      const [a, b] = [await runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer, trace: true, traceLayers: false }), await runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer, trace: true, traceLayers: false, css: RESTYLE_ALL_CSS })]
      r.restyleControl = restyleDecision({ mine: [b.trace?.summary?.counts.restyledElements], ref: [a.trace?.summary?.counts.restyledElements] })
    }
  }
  if (r.instrumentFail) { console.log(`✗ ${build.label}/${mode}:${r.instrumentFail.message}`); failed++; return }
  // openStory 已等到捲動區與列出現,取樣開始時它卻不見了 —— 照實報(附 pageerror),不猜是 story 還是 build
  if (r.crashed) { console.log(`✗ ${build.label}/${mode}:開始取樣時找不到捲動區(openStory 已等到它和列出現,之後才消失)${r.errors?.length ? ':pageerror ' + r.errors[0] : ''}`); failed++; return }
  if (r.noOverflow) { console.log(`✗ ${build.label}/${mode}:沒有垂直溢出,不適用`); failed++; return }
  if (r.noTarget) { console.log(`✗ ${build.label}/${mode}:找不到 dispatch 目標(pinned 模式需要左釘選面板)`); failed++; return }
  if (i === 1 && mode === MODES[0]) console.log(`   ${build.label}:${build.dir}\n   story 起點:中間區掛 ${r.setup.rows} 列、視窗高 ${r.setup.H}px、可捲 ${r.setup.scrollHeight}px、左釘選面板 ${r.setup.hasLeft ? '有' : '無(改用中間區自己的列當視窗內集合,列缺恆 0)'}、React hook ${r.setup.hookOk ? '接上' : '沒接上(commits 無效)'}${r.setup.longtaskErr ? '、longtask 觀測失敗 ' + r.setup.longtaskErr : ''}`)
  // pinned 模式的 scrollTop 由**指標停在釘選欄上的真滾輪**推動,腳本不補:沒動就是釘選欄上的滾輪捲不動表格 —— 那是產品缺陷,
  // 不是儀器對照失敗。訊息不寫死結構(覆核二 SF-R6):兩容器結構靠元件轉發(makeBindPinnedPanel 寫中央區 scrollTop),
  // 單一捲動盒結構是瀏覽器原生捲動;這一趟是哪一種,看開 story 時量到的 `setup.pinnedInScroller`。
  if (r.scrolled <= 0) {
    const how = r.setup?.pinnedInScroller === true ? '這一趟是單一捲動盒(釘選面板在共用捲動盒裡,應由瀏覽器原生捲動)'
      : r.setup?.pinnedInScroller === false ? '這一趟是兩容器結構(釘選面板自己是盒子,應由元件把滾輪轉發到中央區)'
        : '這一趟讀不到是哪一種結構'
    console.log(`✗ ${line(r, i)}\n   → ${mode === 'pinned'
      ? `scrollTop 沒動:指標停在釘選欄上的滾輪沒有捲動表格(產品缺陷;${how},或被別的東西攔下)`
      : 'scrollTop 沒動,這個模式的事件沒有造成捲動(儀器對照失敗)'}`)
    failed++; return
  }
  console.log(`   ${line(r, i)}`)
  results.push(r)
  // 這一趟拿不到合成器畫出的時刻 → 只重量「最長沒有新畫面」那一項(lib `takeStillFrom`);重量完還是沒有,判定段以儀器失效紅
  for (let k = 1; !SELFTEST && r.g?.stillBasis === 'cast' && k <= STILL_RETRIES; k++) {
    console.log(`   ⟳ ${build.label}/${mode} #${i}:拿不到合成器畫出的時刻(${r.g.stillWhy}),這一項重量第 ${k} 次,別項照用原本那一趟`)
    const again = await runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer })
    if (again.g && isUsable(again) && takeStillFrom(r.g, again.g)) console.log(`   ⟳ ${build.label}/${mode} #${i}:重量拿到了,最長 ${r.g.stillMaxMs.toFixed(0)}ms 沒有新畫面`)
  }
}
// ── 規則 G-P 的開跑前判定(2026-11-16,lib `pinnedMechanismPlan`):每份建置開一次 story,看左釘選面板在不在共用捲動盒裡 ──
// 只在 pinned 模式 + 有參考時做。量不到(story 開不起來)→ 該份記 null,指標不動,判定段由 `pinnedComparable` 逐趟依實際機制判(不猜)。
const pinnedPointer = new Map() // label → 'center'(只會由 G-P 給參考與 A/A 那份)
const pointerOf = (label, mode) => (mode === 'pinned' ? pinnedPointer.get(label) ?? 'pinned' : 'pinned')
const probePinnedMechanism = async ({ build, base, server }) => {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR })
    await openStory(page, `${base}/iframe.html?${STORY_QUERY}`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: 5, notFound: server?.notFound })
    return await page.evaluate(() => { const cb = document.querySelector('[data-datatable-hscroll]'); const left = document.querySelector('[data-datatable-panel="left"]'); return cb && left ? cb.contains(left) : null })
  } catch (e) { console.log(`   ⚠ G-P 開跑前判定:${build.label} 的 story 開不起來(${String(e.message).split('\n')[0]})—— 機制記為讀不到,判定段逐趟依實際機制判`); return null } finally { await closeBrowserBetweenRounds(browser) }
}
if (MODES.includes('pinned') && REF_LABEL && !SELFTEST && !INJECT_RUNS) {
  const native = new Map()
  for (const s of served) native.set(s.build.label, s.build.ag ? true : await probePinnedMechanism(s)) // AG 37 示範頁:釘選段就在 .ag-grid-viewport 裡,原生捲動
  const tested = [...native.entries()].filter(([l]) => isTested(l)).map(([, v]) => v)
  const mineNative = tested.length && tested.every((v) => v === true) ? true : tested.length && tested.every((v) => v === false) ? false : null
  const plan = pinnedMechanismPlan(native.get(REF_LABEL), mineNative)
  const mt = (x) => (x === true ? '原生捲動(釘選面板在共用捲動盒裡)' : x === false ? '元件轉發(釘選面板自己是盒子)' : '讀不到')
  console.log(`   G-P 開跑前判定:參考「${REF_LABEL}」釘選欄滾輪 = ${mt(native.get(REF_LABEL))};受測 = ${mt(mineNative)}`)
  if (plan.refPointer === 'center') {
    // 參考與 A/A 那份一起移(lib `gpPointerLabels`;只移參考時 A/A 量的是「原生 vs 轉發」,`aaOf` 會判 A/A 量不到)
    for (const l of gpPointerLabels(plan, { ref: REF_LABEL, aa: AA_LABEL })) pinnedPointer.set(l, 'center')
    console.log(`   ↪ 參考改量原生路徑(指標在中央欄,同一段滾輪序列、同一個刻度 ${TICK_MS}ms),理由:參考的釘選欄是元件轉發、受測已是原生捲動 —— 規則 G-P 只比同一種捲動機制,空白 / 長工 / 幀距三項都比`)
  } else if (plan.why === 'ref-native-mine-forwarding') console.log('   ↪ 參考是原生、受測是轉發:長工照比;空白與幀距這一側沒有同機制的路徑可對,印 mechanism-differs(不當通過也不當失敗)')
}
// 每一趟的牆鐘(含重試)按跑法、按建置記下,灰區加量用它估「再一輪要多久」(lib `extraRoundPlan`:只看加量要量的那幾份的最慢那趟 × 份數)
const tripMs = new Map()
const measureOne = async (args) => {
  const t0 = Date.now()
  try { await measureTrip(args) } finally { tripMs.set(args.mode, [...(tripMs.get(args.mode) ?? []), { label: args.build.label, ms: Date.now() - t0 }]) }
}
// **灰區加量的整個 job 帳本**(2026-10-14 覆核):CI 上 gesture / mouse 在同一台機器上先後呼叫,
// 加量預算(lib `EXTRA_ROUNDS_JOB_BUDGET_MS`)兩次共用一本,不是每次各算一份;pinned 在同一個 job 的另一格、另一台機器,自己一本。
// `$RUNNER_TEMP` 是 GitHub Actions 的暫存目錄,文件原文「This directory is emptied at the beginning and end of each job」
// (https://docs.github.com/en/actions/reference/workflows-and-actions/variables),帳本放在這裡,每次呼叫讀了再記;
// 另以 GITHUB_RUN_ID / GITHUB_RUN_ATTEMPT / GITHUB_JOB 當帳本的 key,不是這個 job 寫的一律當沒有。
// 不從 ci.yml 傳路徑:ci.yml 受 infra/governance/desired/github.json 的 workflowIdentity 釘選,改它要走 workflow-identity 流程。
// 本機沒有 RUNNER_TEMP → 每次呼叫自己一份;`--extra-budget-file=<路徑>` 可指定帳本(模擬 CI 的共用)。
// 帳本讀得到卻壞掉 → 已用 = NaN → 不再加量(不知道還剩多少 = 不開,不當 0)。
const EXTRA_LEDGER = arg('extra-budget-file', process.env.RUNNER_TEMP ? join(process.env.RUNNER_TEMP, 'data-table-fast-scroll-extra-rounds.json') : '')
const LEDGER_KEY = ['GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'GITHUB_JOB'].map((k) => process.env[k] ?? '').join('/')
let ledgerMem = readExtraLedger(null, LEDGER_KEY)
let ledgerWriteFailed = false
const readLedger = () => {
  if (!EXTRA_LEDGER) return ledgerMem
  let text = null
  try { if (existsSync(EXTRA_LEDGER)) text = readFileSync(EXTRA_LEDGER, 'utf8') } catch { text = '' } // 讀不到 = 解不開 → NaN
  return readExtraLedger(text, LEDGER_KEY)
}
const chargeLedger = (mode, ms, kind) => {
  const next = chargeExtraLedger(readLedger(), mode, ms, kind)
  if (!EXTRA_LEDGER) { ledgerMem = next; return }
  try { writeFileSync(EXTRA_LEDGER, JSON.stringify(next)) } catch (e) {
    ledgerWriteFailed = true
    console.log(`   ⚠ 加量帳本寫不進 ${EXTRA_LEDGER}(${e.message})—— 這次呼叫之後不再加量`)
  }
}
// 第 i 輪的順序:奇數輪照順序、偶數輪反過來(ABBA,見上方「交錯執行」);灰區加量延續同一個 i,交錯不中斷
// 三份以上(有 A/A)改拉丁方輪轉:第 i 輪從第 i mod n 份開始(lib `roundOrderOf`;兩份時與舊的 ABBA 逐位元相同)
const roundOrder = (i) => roundOrderOf(served, i)
try {
    for (const mode of MODES) {
      const n = SELFTEST ? 1 : RUNS
      const failedBeforeMode = failed
      if (SELFTEST && mode === 'gesture') for (const { build } of served) {
        // 負對照:500 列不虛擬化的靜態頁,同幾何、同手勢 —— 高速位移本身不能被量成空白
        const ctrlDir = mkdtempSync(join(tmpdir(), 'fs-control-'))
        const rowsHtml = Array.from({ length: 500 }, (_, i) => `<div data-row-index="${i}" role="row" style="position:absolute;top:${i * 40}px;left:0;right:0;height:40px;border-bottom:1px solid #d9dde3;display:flex;align-items:center;font:14px system-ui"><span role="cell" style="width:120px;padding-left:12px">#${1000 + i}</span><span role="cell" style="width:320px">第 ${i + 1} 列的內容文字</span><span role="cell" style="width:160px">2026-09-${(i % 28) + 1}</span></div>`).join('')
        writeFileSync(join(ctrlDir, 'control.html'), `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><div style="height:93px"></div><div data-datatable-hscroll style="height:690px;overflow:auto;position:relative;width:1300px"><div style="height:20000px;position:relative">${rowsHtml}</div></div></body>`)
        const ctrl = await serve(ctrlDir)
        try {
          const rc = await runOnce({ build: { label: `${build.label}/負對照(靜態 500 列)`, dir: ctrlDir, url: '/control.html' }, mode, base: ctrl.base, server: ctrl.server, sabotage: false, profile: false })
          if (rc.instrumentFail || rc.crashed || rc.noOverflow || !rc.g) { console.log(`✗ 負對照頁沒跑起來${rc.instrumentFail ? `:${rc.instrumentFail.message}` : ''}`); failed++ } else { console.log(`   ${line(rc, 'neg')}`); results.push({ ...rc, control: 'negative' }) }
        } finally { await ctrl.server.stop() }
      }
      for (let i = 1; i <= n; i++) for (const s of roundOrder(i)) await measureOne({ ...s, mode, i })
      // **比值分不開 → 交錯加量再判**(2026-10-14,判準 lib `refRatioDecision`):1.25× 以下一趟都不多跑;1.25–1.5× 的灰區先算
      // 單側 Mann–Whitney,分得開當場紅;超過 1.5× 時,長工合計 / 幀距要秩檢定分得開、或對數 Welch t p ≤ 0.05、或兩邊都只有 1 趟才紅,
      // 都不成立就跟灰區分不開走同一條路(空白不放寬,超過 1.5× 直接紅)。分不開的才延續 ABBA 多量。要不要再量一輪**只問 lib `nextExtraRound`**:
      // 每一輪(含第一輪)開跑前都用這種跑法最慢那趟估一輪、對整個 job 共用的帳本檢查;這種跑法已經有一項判紅(比值判紅,
      // 或量測期已記失敗)就不加 —— 再量也翻不回來,只會把 job 推向逾時。絕對門檻(目的地 / 列殼)在終判才算,不在此列。
      // 注入模式(--inject-runs)沒有瀏覽器可加量:照原樣交給終判。
      // 加量只由 R1d 自己的 `needs-more` 觸發(`combineWithAA` 不回 needs-more),加量輪只量 branch 與 ref(lib `extraRoundPlan`;
      // A/A 那份只用首輪)—— 有沒有 A/A,加量輪數與一輪的預估都一樣(覆核 MF4)。
      // 固定趟數的跑法(lib FIXED_TRIPS)整段跳過:不看結果加跑
      if (!SELFTEST && !INJECT_RUNS && ASSERTING && REF_LABEL && mayAddTrips(mode)) {
        for (let extra = 1; ; extra++) {
          const decisions = ratioDecisions(mode, true)
          const pending = decisions.filter((x) => x.decision.verdict === 'needs-more')
          const anyFail = failed > failedBeforeMode || decisions.some((x) => x.decision.verdict.startsWith('fail'))
          const spentMs = ledgerWriteFailed ? NaN : graySpentMs(readLedger())
          const plan = extraRoundPlan({ labels: served.map((s) => s.build.label), isAA, trips: tripMs.get(mode) })
          const estRoundMs = plan.estRoundMs
          const next = nextExtraRound({ extra, pendingCount: pending.length, anyFail, spentMs, estRoundMs })
          const sec = (ms) => (Number.isFinite(ms) ? (ms / 1000).toFixed(0) : '?')
          // 每一項標它落在哪一段(lib `ratioZoneText`):超過 1.5× 但兩邊重疊的項目不得被印成「1.25–1.5× 灰區」
          const what = pending.map((x) => `${x.label} ${x.check.name(mode)} ${x.decision.ratio.toFixed(2)}×,${ratioZoneText(x.decision)}(${x.decision.n.mine} 對 ${x.decision.n.ref} 趟,p = ${x.decision.p.toFixed(3)})`).join('、')
          const money = `一輪預估 ${sec(estRoundMs)} 秒(這種跑法最慢那趟 × ${plan.run.length} 個 build${AA_LABEL ? `;A/A 那份 ${AA_LABEL} 只用首輪、不進加量` : ''});整個 job 加量已用 ${sec(spentMs)} / ${EXTRA_ROUNDS_JOB_BUDGET_MS / 1000} 秒`
          if (!next.go) {
            const why = {
              'already-failing': '這種跑法已經有一項判紅,再量也翻不回來',
              'max-rounds': `已加量 ${MAX_EXTRA_ROUNDS} 輪`,
              'no-estimate': '估不出一輪要多久(沒有任何一趟的牆鐘)',
              budget: Number.isFinite(spentMs) ? `${money},放不進(預算的依據見 lib EXTRA_ROUNDS_JOB_BUDGET_MS)` : `加量帳本 ${EXTRA_LEDGER} 讀不到或解不開,不知道整個 job 還剩多少 = 不開`,
            }[next.why]
            if (pending.length) console.log(`   ↷ ${mode}:還分不開(${what}),不再加量 —— ${why};以現有趟數終判`)
            break
          }
          console.log(`   ⟳ ${mode}:比值超過 ${BLANK_RATIO_LIMIT}× 但分不開 —— ${what};交錯加量第 ${extra} 輪(${money})`)
          const i = n + extra
          const r0 = Date.now()
          for (const s of roundOrderOf(served.filter((x) => plan.run.includes(x.build.label)), i)) await measureOne({ ...s, mode, i })
          chargeLedger(mode, Date.now() - r0)
        }
        // 長工合計判紅 → 兩邊交錯量到各 9 趟再判一次;量不滿維持原本的紅(理由與數字見 lib CONFIRM_TRIPS)
        const doubtful = confirmPending({ mode, decisions: ratioDecisions(mode, false), measuredFail: failed > failedBeforeMode })
        for (const x of doubtful) confirming.set(`${mode}|${x.label}`, x.decision)
        if (doubtful.length) {
          console.log(`   ⟳ ${mode}:長工合計先判紅(${doubtful.map((x) => `${x.label} ${x.decision.ratio.toFixed(2)}×,${x.decision.n.mine} 對 ${x.decision.n.ref} 趟,p = ${x.decision.p.toFixed(3)}`).join('、')})—— 兩邊交錯量到各 ${CONFIRM_TRIPS} 趟再定案`)
          const have = Math.min(...doubtful.map((x) => Math.min(x.decision.n.mine, x.decision.n.ref)))
          for (let k = have + 1; k <= CONFIRM_TRIPS; k++) {
            const plan = extraRoundPlan({ labels: served.map((s) => s.build.label), isAA, trips: tripMs.get(mode) })
            const spentMs = ledgerWriteFailed ? NaN : readLedger().spentMs
            if (!confirmRoundFits({ spentMs, estRoundMs: plan.estRoundMs })) {
              console.log(`   ↷ ${mode}:量到第 ${k - 1} 趟停下(一輪約 ${(plan.estRoundMs / 1000).toFixed(0)} 秒、已用 ${(spentMs / 1000).toFixed(0)} / ${CONFIRM_JOB_BUDGET_MS / 1000} 秒)—— 沒量滿,維持原本的紅`)
              break
            }
            const r0 = Date.now()
            for (const s of roundOrderOf(served.filter((x) => plan.run.includes(x.build.label)), k)) await measureOne({ ...s, mode, i: k })
            chargeLedger(mode, Date.now() - r0, 'confirm')
          }
        }
      }
      // 追蹤趟(--trace;理由見檔頭 TRACE_DIR):pinned + --ref 計分(三份建置含 A/A × --runs 輪、同一套輪轉),其餘模式參考與受測各 1 趟不計分。
      // 原始 trace(gzip,一份約 5 MB)與 LayerTree 只留第一輪(診斷);每趟摘要都存。計分的那幾趟拿不到摘要 → 重試一次,仍沒有就記為沒量到
      // (判定段以儀器失效紅,不當 0)。
      if (TRACE_DIR && !SELFTEST && !INJECT_RUNS) {
        mkdirSync(TRACE_DIR, { recursive: true })
        const scored = traceJudged(mode)
        const groups = {}
        const plan = scored
          ? Array.from({ length: n }, (_, k) => roundOrder(k + 1).map((s) => ({ ...s, i: k + 1 }))).flat()
          : served.filter((x) => !isAA(x.build.label)).map((s) => ({ ...s, i: 1 }))
        for (const { build, base, server, i } of plan) {
          const once = () => runOnce({ build, mode, base, server, sabotage: false, profile: false, pointer: pointerOf(build.label, mode), trace: true, traceLayers: i === 1 })
          let r = await once()
          if (scored && !(r.trace?.summary && r.scrolled > 0)) {
            console.log(`   ⟳ [追蹤 ${build.label}/${mode} #${i}] 沒拿到可用的追蹤(${r.instrumentFail?.message ?? r.trace?.error ?? (r.trace ? `捲了 ${r.scrolled}px` : '沒有 trace')}),重試一次`)
            r = await once()
          }
          const stem = join(TRACE_DIR, `${build.label.replace(/[^\w.-]+/g, '_')}-${mode}`)
          const sum = r.trace?.summary ? { ...r.trace.summary, byName: Object.fromEntries(Object.entries(r.trace.summary.byName).sort((x, y) => y[1] - x[1]).slice(0, 40)), mainTasks: undefined } : null
          const why = r.trace ? r.trace.error ?? null : (r.instrumentFail?.message ?? (r.crashed ? '開始取樣時找不到捲動區' : r.noOverflow ? '沒有垂直溢出' : r.noTarget ? '找不到 dispatch 目標' : '沒有 trace'))
          if (scored) {
            traceTrips.push({ build: build.label, mode, i, checkerboard: sum ? sum.counts.checkerboard : NaN, checkerboardFrames: sum ? sum.counts.checkerboardFrames : NaN, checkerboardLayersMax: sum ? sum.counts.checkerboardLayersMax : NaN, checkerboardBasis: sum?.checkerboardBasis ?? null, restyledElements: sum ? sum.counts.restyledElements : NaN, drawFrame: sum ? sum.counts.drawFrame : NaN, scrolled: r.scrolled ?? 0,
              pinnedPointer: r.pinnedPointer ?? null, setup: { pinnedInScroller: r.setup?.pinnedInScroller ?? null }, error: sum ? null : why })
          }
          if (!r.trace) { console.log(`   [追蹤 ${build.label}/${mode}${scored ? ` #${i}` : ''}] 這一趟沒跑起來(${why})${scored ? ' —— 記為沒量到(不當 0)' : ' —— 只是診斷,不影響判定'}`); continue }
          if (i === 1) writeFileSync(`${stem}.trace.json.gz`, gzipSync(JSON.stringify({ traceEvents: r.trace.raw })))
          writeFileSync(`${stem}${i === 1 ? '' : `-${i}`}.summary.json`, JSON.stringify({ build: build.label, mode, i, pinnedPointer: r.pinnedPointer, scrolled: r.scrolled, summary: sum, error: r.trace.error ?? null, layers: r.trace.layers ?? null, runner: runnerFingerprint() }, null, 1))
          if (sum) (groups[build.label] ??= []).push(r.trace.summary)
          else console.log(`   [追蹤 ${build.label}/${mode}] ${r.trace.error}(0 筆不當成「沒有成本」)`)
          const L = r.trace.layers
          console.log(`   [追蹤 ${build.label}/${mode}${scored ? ` #${i}` : ''}] 捲 ${r.scrolled}px;有缺圖的合成幀 ${sum ? sum.counts.checkerboardFrames : '-'} 張(舊單位:每層每幀一筆 ${sum ? sum.counts.checkerboard : '-'} 筆、單一張幀最多 ${sum ? sum.counts.checkerboardLayersMax : '-'} 層同時缺;算法 ${sum?.checkerboardBasis ?? '-'})、合成幀 ${sum ? sum.counts.drawFrame : '-'}${L ? `;合成層 ${L.layers ?? '-'}(有內容 ${L.drawsContent ?? '-'}、黏住 ${L.sticky ?? '-'})${L.error ? `;LayerTree ${L.error}` : ''}` : ''} → ${stem}${i === 1 ? '' : `-${i}`}.summary.json`)
        }
        if (Object.keys(groups).length) console.log(`\n   追蹤並排表(${mode};${scored ? '各趟中位數,checkerboard 計分(判定在下方)' : '不計分,單趟'};每條執行緒忙碌 = 區間聯集)\n${traceTable(groups)}`)
      }
      if (PROFILE_DIR && !SELFTEST) for (const { build, base, server } of served) {
        mkdirSync(PROFILE_DIR, { recursive: true })
        const r = await runOnce({ build, mode, base, server, sabotage: false, profile: true })
        if (r.instrumentFail) console.log(`   [${build.label}/${mode} profile] 沒量到(profile 只是診斷,不影響判定):${r.instrumentFail.message}`)
        if (r.profile) {
          const sum = summarizeProfile(r.profile, server.snapshot?.dir ?? build.dir)
          writeFileSync(join(PROFILE_DIR, `${build.label}-${mode}.cpuprofile`), JSON.stringify(r.profile))
          writeFileSync(join(PROFILE_DIR, `${build.label}-${mode}.json`), JSON.stringify({ ...sum, run: { ...r, profile: undefined, frames: undefined } }, null, 1))
          console.log(`   [${build.label}/${mode} profile] 取樣 ${sum.sampledMs}ms:${JSON.stringify(sum.cats)};本 run ${line(r, 'p')}`)
          console.log(`   self time 前 15 名(${build.label}/${mode}):`)
          for (const t of sum.top) console.log(`     ${String(t.selfMs).padStart(6)}ms self / ${String(t.totalMs).padStart(6)}ms total  ${t.key}\n           ${t.snippet}`)
        }
      }
    }
} finally { for (const { server } of served) await server.stop() }

// ── 長工歸因(2026-10-14,R1d;lib/long-frame-attribution.mjs)──────────────────────────────────────────
// 每次跑都印:長工裡的時間花在哪個檔的哪個進入點,各 build 並排(每格 = 各趟中位數 ms)。比值紅了之後先看這張表再決定
// 要不要去消融產品程式碼(M32 儀器錨例 (h) 先歸因再消融):多出來的時間若落在我們的元件檔,是產品;若各格同比例一起漲、
// 或落在「沒列為進入點的工作」,是機器狀態。泛用 chunk(index-*.js)附上檔案裡的授權標頭當線索,不宣稱進入點屬於哪個套件。
const ATTR_KIND = { script: 'JS', forced: 'JS 逼出的樣式 / 版面', render: '', other: '', rest: '' }
const hintCache = new Map()
const chunkHint = (key) => {
  if (!/^(index|chunk-)/.test(key)) return ''
  if (!hintCache.has(key)) {
    let names = []
    for (const b of BUILDS) {
      const f = [join(b.dir, 'assets', key), join(b.dir, key)].find((x) => existsSync(x))
      if (f) { try { names = licenseHint(readFileSync(f, 'utf8')) } catch { /* 讀不到就不附線索 */ } break }
    }
    hintCache.set(key, names.length ? `(檔內授權標頭:${names.join(' / ')})` : '')
  }
  return hintCache.get(key)
}
function printAttribution() {
  console.log('\n長工歸因(Long Animation Frames API:超過 50ms 的影格裡,時間花在哪個檔的哪個進入點;每格 = 各趟中位數 ms)')
  for (const mode of MODES) {
    const trips = Object.fromEntries(BUILDS.map((b) => [b.label, results.filter((r) => r.build === b.label && r.mode === mode && !r.control)]).filter(([, rs]) => rs.length))
    const off = Object.values(trips).flat().filter((r) => !r.attribution)
    if (off.length) console.log(`   ${mode}:${off.length} 趟沒有歸因(${[...new Set(off.map((r) => r.loafErr ?? '沒有資料'))].join('、')})—— 是量具沒開或瀏覽器不支援,不是沒有長工`)
    const usable = Object.fromEntries(Object.entries(trips).map(([b, rs]) => [b, rs.filter((r) => r.attribution).map((r) => r.attribution)]).filter(([, a]) => a.length))
    const labels = Object.keys(usable)
    if (!labels.length) continue
    const cmp = compareAttribution(usable, { top: 8 })
    const tested = labels.filter(isTested)
    const pair = REF_LABEL && labels.includes(REF_LABEL) && tested.length === 1 ? tested[0] : null
    const cells = (get) => {
      const v = labels.map((b) => get(b))
      const diff = pair ? `(${pair} − ${REF_LABEL} ${get(pair) - get(REF_LABEL) >= 0 ? '+' : ''}${(get(pair) - get(REF_LABEL)).toFixed(0)})` : ''
      return `${v.map((x) => x.toFixed(0)).join(' / ')}${diff}`
    }
    console.log(`   ${mode}(依序 ${labels.map((b) => `${b} ${usable[b].length} 趟`).join(' / ')}):`)
    console.log(`     長影格數 ${labels.map((b) => cmp.head[b].frames).join(' / ')};合計 ${cells((b) => cmp.head[b].totalMs)}ms;其中 blocking ${cells((b) => cmp.head[b].blockingMs)}ms`)
    // 涵蓋率:long task 合計裡有多少落在長影格內(瀏覽器不保證每個 long task 都有長影格;沒蓋到的時間這張表歸不到檔)
    const cov = (b) => { const xs = usable[b].map((a) => (a.coverage?.longMs > 0 ? a.coverage.coveredMs / a.coverage.longMs : NaN)).filter(Number.isFinite); return xs.length ? median(xs) : NaN }
    const covText = labels.map((b) => (Number.isFinite(cov(b)) ? `${(cov(b) * 100).toFixed(0)}%` : '-')).join(' / ')
    const low = labels.some((b) => cov(b) < 0.8)
    console.log(`     long task 合計落在長影格裡的比例(各趟中位數):${covText}${low ? ' —— 不到 8 成:其餘 long task 瀏覽器沒有給長影格資料,下表解釋不到那一段(要看那一段請本機加 --attribution=cpu)' : ''}`)
    for (const row of cmp.rows.filter((r) => Math.max(...Object.values(r.ms)) >= 1)) {
      const kind = ATTR_KIND[row.kind] ? `${ATTR_KIND[row.kind]}|` : ''
      console.log(`     ${kind}${row.key}${row.kind === 'script' || row.kind === 'forced' ? chunkHint(row.key.split(' ← ')[0]) : ''}:${cells((b) => row.ms[b])}`)
    }
    // --attribution=cpu:長影格期間 CPU 自身時間落在哪個檔(同樣各趟中位數)
    const cpu = Object.fromEntries(Object.entries(trips).map(([b, rs]) => [b, rs.filter((r) => r.cpuAttribution).map((r) => r.cpuAttribution)]).filter(([, a]) => a.length))
    if (Object.keys(cpu).length === labels.length) {
      const asTrips = Object.fromEntries(labels.map((b) => [b, cpu[b].map((c) => ({ frames: 0, totalMs: c.inFramesMs, blockingMs: 0, buckets: Object.fromEntries(Object.entries(c.byFile).map(([k, ms]) => [k, { kind: 'cpu', key: k, ms }])) }))]))
      const cc = compareAttribution(asTrips, { top: 10 })
      console.log(`     ── 長影格期間 CPU 自身時間(1ms 取樣):合計 ${cells((b) => cc.head[b].totalMs)}ms`)
      for (const row of cc.rows.filter((r) => Math.max(...Object.values(r.ms)) >= 1)) console.log(`       ${row.key}${chunkHint(row.key)}:${cells((b) => row.ms[b])}`)
    }
  }
}

// ── 時間序列摘要:每個 build×mode 取 paint 空白最嚴重的 run 印一條(0–9 = 空白率九分位,· = 0)──
if (!SELFTEST) {
  console.log('\n每幀空白率時間序列(最嚴重的 run;每字一幀:· = 0,1–8 = 空白帶比例分箱(1 ≤ 11%…8 ≤ 89%),9 = 89% 以上;是比例不是帶數)')
  for (const build of BUILDS) for (const mode of MODES) {
    const rs = results.filter((r) => r.build === build.label && r.mode === mode); if (!rs.length) continue
    if (rs[0].g) { const w = rs.reduce((m, r) => (r.g.blankLongestMs > m.g.blankLongestMs ? r : m), rs[0]); console.log(`   ${build.label}/${mode} 呈現幀空白帶 ${spark(w.g.blankSeries)}\n   ${build.label}/${mode} 列殼/幀   ${w.frames.map((f) => (f.shells ? String(Math.min(9, f.shells)) : '·')).join('')}`); continue }
    const w = rs.reduce((m, r) => (r.paintMax > m.paintMax ? r : m), rs[0])
    console.log(`   ${build.label}/${mode} 預估paint ${spark(w.paint)}\n   ${build.label}/${mode} DOM     ${spark(w.dom)}\n   ${build.label}/${mode} 幀間隔ms ${w.frames.slice(1).map((f) => Math.round(f.dt)).join(' ')}`)
  }
  console.log('\n對照表(每格 = 中位數 / 最大值,跨 runs)')
  const gcols = [['空白幀', (r) => r.g?.blankFrames ?? 0, String], ['最長連續空白ms', (r) => r.g?.blankLongestMs ?? 0, (v) => v.toFixed(0)], ['空白面積×ms', (r) => r.g?.blankAreaMs ?? 0, (v) => v.toFixed(0)], ['表身露白幀', (r) => r.g?.bodyBlankFrames ?? NaN, (v) => (Number.isFinite(v) ? String(v) : '-')], ['表身露白面積×ms', (r) => r.g?.bodyBlankAreaMs ?? NaN, (v) => (Number.isFinite(v) ? v.toFixed(0) : '-')], ['釘選區露白幀', (r) => r.g?.pinnedBlankFrames ?? NaN, (v) => (Number.isFinite(v) ? String(v) : '-')], ['殼幀', (r) => r.g?.shellFrames ?? 0, String], ['呈現幀距max', (r) => r.g?.presentedGapMax ?? NaN, (v) => v.toFixed(0)], ['呈現幀距平均', (r) => r.g?.presentedGapMean ?? NaN, (v) => v.toFixed(1)], ['推進幀距平均', (r) => r.g?.advanceGapMean ?? NaN, (v) => (Number.isFinite(v) ? v.toFixed(1) : '-')], ['最長沒有新畫面ms', (r) => stillOnDrawnClock(r.g), (v) => (Number.isFinite(v) ? v.toFixed(0) : '-')], ['只剩骨架底最長ms', (r) => r.g?.skeletonOnlyMaxMs ?? NaN, (v) => (Number.isFinite(v) ? v.toFixed(0) : '-')], ['long task max', (r) => r.longMax, (v) => v.toFixed(0)], ['long task 合計ms', (r) => r.longSum, (v) => v.toFixed(0)], ['script ms', (r) => r.perf.ScriptDuration * 1000, (v) => v.toFixed(0)]]
  const cols = [['預估paint空白 max', (r) => r.paintMax, pct], ['paint 連續幀', (r) => r.paintStreak.frames, String], ['paint 連續 ms', (r) => r.paintStreak.ms, (v) => v.toFixed(0)], ['DOM空白 max', (r) => r.domMax, pct], ['主幀間隔 max ms', (r) => r.dtMax, (v) => v.toFixed(0)], ['long task 數', (r) => r.longCount, String], ['long task 最長 ms', (r) => r.longMax, (v) => v.toFixed(0)], ['long task 合計 ms', (r) => r.longSum, (v) => v.toFixed(0)], ['script ms', (r) => r.perf.ScriptDuration * 1000, (v) => v.toFixed(0)], ['commits', (r) => r.commits, String]]
  for (const build of BUILDS) for (const mode of MODES) {
    const rs = results.filter((r) => r.build === build.label && r.mode === mode); if (!rs.length) continue
    const cc = rs[0].g ? gcols : cols
    if ((build === BUILDS[0] && mode === MODES[0]) || rs[0].g !== results[0].g) console.log('   ' + ['build/mode', ...cc.map((c) => c[0])].join(' | '))
    console.log('   ' + [`${build.label}/${mode}(n=${rs.length})`, ...cc.map(([, get, fmt]) => `${fmt(median(rs.map(get)))} / ${fmt(Math.max(...rs.map(get)))}`)].join(' | '))
  }
  printAttribution()
}
// ── A/A 欄(2026-11-16,A28):每一跑、每一種跑法、每一項比值都算,紅綠都印,也寫進 --json ──────────────────────────────
// 不受「零執行期差異就跳過」影響(那條只決定 branch 對 ref 比不比);零差異的 PR 正好是最乾淨的 A/A 樣本。
// CI 上累積這一欄 = 比值閘的雜訊底(data-table-scroll-performance.spec.md「比值閘的 A/A 修正子」)。
const aaTable = []
if (AA_LABEL && !SELFTEST && results.some((r) => r.build === AA_LABEL)) {
  console.log(`\nA/A 欄(同一份參考建置量兩次:${AA_LABEL} ÷ ${REF_LABEL};乾淨 = |ln| < ${AA_NOISE_SHARE} × ln ${BLANK_RATIO_LIMIT} 且兩個方向都不判紅)`)
  for (const mode of MODES) {
    const usable = results.filter((r) => r.mode === mode && isUsable(r))
    for (const check of Object.values(RATIO_CHECKS)) {
      // 追蹤那一項的 A/A 用計分的追蹤趟(只在 traceJudged 的跑法有)
      if (check.source === 'trace' && !traceJudged(mode)) continue
      const aa = aaOf(check, mode, check.source === 'trace' ? traceTrips.filter((t) => t.mode === mode && traceUsable(t)) : usable)
      if (!aa) continue
      const name = check.name(mode)
      aaTable.push({ mode, check: name, ...aa })
      console.log(aa.available
        ? `   ${mode} ${name}:${aa.ratio.toFixed(3)}×(|ln| ${aa.a.toFixed(3)};${REF_LABEL} ${aa.refVals.map((v) => v.toFixed(1)).join(' / ')} 對 ${AA_LABEL} ${aa.aaVals.map((v) => v.toFixed(1)).join(' / ')};正向 ${aa.forward}、反向 ${aa.reverse})→ ${aa.clean ? '乾淨' : `**不乾淨**:${aa.why}`}`
        : `   ${mode} ${name}:A/A 量不到(${aa.why};${REF_LABEL} ${aa.n.ref} 趟、${AA_LABEL} ${aa.n.aa} 趟可用)—— 沒量到不等於乾淨`)
    }
  }
}
if (JSON_OUT) {
  // 物件形狀(2026-11-16):runner 指紋 + 參數 + 每趟原始資料 + A/A 欄 —— `--inject-runs` 吃得下同一個檔(取 `.results`),可以原樣重算判定
  mkdirSync(dirname(resolve(JSON_OUT)), { recursive: true })
  writeFileSync(JSON_OUT, JSON.stringify({ schema: 'data-table-fast-scroll/2', runner: runnerFingerprint(), argv: process.argv.slice(2), modes: MODES, ref: REF_LABEL || null, aaLabel: AA_LABEL || null,
    builds: BUILDS.map((b) => ({ label: b.label, dir: b.dir, aa: !!b.aa })), aa: aaTable, results: results.map((r) => ({ ...r, profile: undefined })), traceTrips }, null, 1))
  console.log(`   原始資料 → ${JSON_OUT}`)
}

if (SELFTEST) {
  // 對照組判定:三個偵測器都必須紅
  let ok = results.length > 0 && failed === 0
  if (results.some((r) => r.g) && !analyzeGestureSelfCheck()) ok = false
  for (const r of results) {
    if (r.coverControl) {
      const { late, plain } = r.coverControl
      const pass = late.measured > 0 && late.uncovered > 0 && plain.measured > 0 && plain.uncovered === 0
      console.log(`${pass ? '✓' : '✗'} selftest 主執行緒每一幀都有列 ${r.build}/${r.mode}:捲動事件晚一個畫面更新才到 → ${late.uncovered}/${late.measured} 幀缺列(需 ≥ 1);原樣 → ${plain.uncovered}/${plain.measured} 幀(需 0)`)
      if (!pass) ok = false
    }
    for (const { busyMs, off, on } of r.lagControl ?? []) {
      if (Math.min(off.lagged, on.lagged) < LAG_CONTROL_MIN) {
        console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:落後對照組(忙等 ${busyMs}ms)${r.build}/${r.mode} 造不出落後的重畫(關 ${off.lagged} 次、開 ${on.lagged} 次,各需 ${LAG_CONTROL_MIN}),這一項沒量到`)
        ok = false
        continue
      }
      const pass = off.verdict === 'fail' && off.over === off.lagged && on.verdict === 'pass'
      console.log(`${pass ? '✓' : '✗'} selftest 落後時一次換幾列(每次多忙等 ${busyMs}ms) ${r.build}/${r.mode}:關掉分批 → ${off.over}/${off.lagged} 次超過 ${LAG_FRESH_ROWS} 列、最多 ${off.worst}(需每一次都超過);開著 → ${on.over}/${on.lagged}、最多 ${on.worst}(需 0,且真的有落後)`)
      if (!pass) ok = false
    }
    if (r.restyleControl) {
      const c = r.restyleControl
      const pass = c.verdict === 'fail'
      console.log(`${pass ? '✓' : '✗'} selftest 重算樣式的元素數 ${r.build}/${r.mode}:注入主體是 * 的相鄰兄弟規則 → ${c.mine} 個,原樣 ${c.ref} 個,${Number.isFinite(c.ratio) ? c.ratio.toFixed(2) : '-'} 倍(需 > ${RESTYLE_RATIO_LIMIT})`)
      if (!pass) ok = false
    }
    if (r.g) {
      if (r.control === 'negative') { const pass = r.g.blankFrames === 0 && r.g.presented >= 10; console.log(`${pass ? '✓' : '✗'} selftest 負對照 ${r.build}:呈現 ${r.g.presented} 幀、空白 ${r.g.blankFrames} 幀(需 0 且幀數 ≥ 10)`); if (!pass) ok = false; continue }
      // 幀數下限對**正對照**要放寬到 5(2026-09-12)。`presented >= 10` 原本是「screencast 有在工作」的
      // 證明,但干擾越有效、合成器能送出的幀就越少 —— CI 實測把兩層防空白機制關掉再卡主執行緒之後,
      // 整趟只送出 **9 幀**(空白 4 幀、最長連續 1093ms,偵測器明明紅了),卻被 `>= 10` 判成無效。
      // 那等於「干擾做得最成功的時候,對照組反而失效」,邏輯是反的。
      // screencast 是否在工作,同一跑的**負對照**已經證明(靜態 500 列,實測 46 幀);
      // 而且 screencast 若真的沒工作,`blankFrames >= 3` 本身就過不了,這條不是唯一防線。
      // **`wheel` 模式的空白偵測結構上不適用**(2026-09-12 實測 + 讀碼確認)。
      // `RUN_TICKS`(本檔上方)是 `cb.scrollTop += dy` —— 由 JS 在**主執行緒**改捲動位置,
      // 捲動與繪製因此永遠在同一個主執行緒回合內完成,**不可能出現「合成器已經捲過去、內容還沒畫」**。
      // 實測:關掉骨架底與列殼再卡死主執行緒,wheel 仍是 0 幀空白;同樣的干擾在 `mouse`
      //(CDP `Input.dispatchMouseEvent`,走真正的輸入管線)量到 18 幀 / 348ms。
      // 所以這裡明說「不適用」而不是判失敗 —— 但**也絕不可以**把 `--assert-max-blank-frames`
      // 掛到 wheel 上:那會是一道永遠不會紅的空閘(見下方 gate 的同名守衛)。
      if (r.mode === 'wheel') {
        console.log(`↷ selftest ${r.build}/${r.mode}:空白偵測不適用 —— 這個模式用 JS 改 scrollTop(主執行緒),結構上不會有合成器超前;真輸入路徑請用 --mode=mouse`)
        continue
      }
      // **先判「量具有沒有被餓死」,再判「偵測器有沒有反應」。** 兩者的修法完全不同,
      // 混在一起報會把前者誤診成後者(2026-09-14 CI 實例:只送 9 幀 → 0 空白 → 報成偵測器壞掉)。
      // 幀數下限:真實空白那兩階要 ≥ 20 幀才算觀測得到;第三階(強制隱藏內容)只需 ≥ 5 幀 ——
      // 它驗的是偵測器,不是「這台機器跑得動」,而空白是整段恆真的,5 幀足以判定。
      const floor = r.forcedInk ? 5 : 20
      if (r.g.presented < floor) {
        console.log(`✗ selftest 正對照 ${r.build}/${r.mode}:**量具被餓死** —— 整段只送出 ${r.g.presented} 幀(需 ≥ ${floor};本機 64-68),`
          + `幀數不足以判定有沒有空白。這不是「偵測器沒反應」,是這次根本沒觀測到東西。`)
        ok = false
        continue
      }
      const pass = r.g.blankFrames >= 3
      const how = r.forcedInk
        ? '強制隱藏列內容(這台機器重現不出真實空白 —— 合成器本身就送不出幀;此階只證明偵測器會紅)'
        : `關掉骨架底與列殼${r.busyUsed ? ` + 每個 scroll 事件忙等 ${r.busyUsed}ms` : '(不忙等)'}`
      console.log(`${pass ? '✓' : '✗'} selftest 正對照 ${r.build}/${r.mode}:${how} → 呈現 ${r.g.presented} 幀、空白 ${r.g.blankFrames} 幀、最長 ${r.g.blankLongestMs.toFixed(0)}ms(需 ≥ 3 幀)`)
      if (!pass) ok = false
      if (r.tier3 !== undefined) {
        const t = r.tier3
        const pass3 = !!t && t.presented >= 5 && t.blankFrames >= 3
        console.log(`${pass3 ? '✓' : '✗'} selftest 第三階對照 ${r.build}/${r.mode}:強制隱藏列內容 → ${t ? `呈現 ${t.presented} 幀、空白 ${t.blankFrames} 幀` : '儀器沒跑起來'}(需 ≥ 5 幀且空白 ≥ 3;每次都驗,不靠機器慢)`)
        if (!pass3) ok = false
      }
      continue
    }
    const domHit = r.missingMax >= 5 && r.emptyMax >= 1
    const longHit = r.longMax >= 100
    const idx = r.frames.findIndex((f) => f.dt >= BUSY_MS * 0.8)
    const paintAfterBusy = idx > 0 ? Math.max(...r.paint.slice(idx, idx + 3)) : 0
    const paintHit = paintAfterBusy > 0
    console.log(`${domHit && longHit && paintHit ? '✓' : '✗'} selftest ${r.build}/${r.mode}:DOM 偵測器 ${domHit ? '量到' : '沒量到'}(列缺 ${r.missingMax} 需 ≥5、格空 ${r.emptyMax} 需 ≥1);long task ${longHit ? '量到' : '沒量到'}(最長 ${r.longMax.toFixed(0)}ms 需 ≥100);忙等後預估 paint 空白 ${pct(paintAfterBusy)} ${paintHit ? '> 0' : '沒紅'}`)
    if (!(domHit && longHit && paintHit)) ok = false
  }
  console.log(ok ? '✓ selftest:三個偵測器在該紅的時候都會紅' : '✗ selftest:儀器有偵測器沒反應')
  process.exit(ok ? 0 : 1)
}
if (ASSERTING) {
  // 「證據有效」逐趟判(儀器沒在工作就不能當證據);「效能門檻」判同一 build 的**中位數**,不判單趟最大值。
  // 為什麼(2026-09-11,c34e035c 實測):共享 2 vCPU runner 上同一份 build 的最長連續空白跑間差很大 ——
  // eb5b42fc 兩趟 276 / 282ms 全綠,同樣的 data-table.tsx 加了 Tag/PeoplePicker 量測快取之後兩趟是 153 / 415ms。
  // 中位數 284 跟 276 幾乎一樣、其餘七欄也都一樣,只有那一趟 415 讓 max 判定翻紅 = 雜訊,不是回歸。
  // 中位數仍抓得到真回歸:同一支閘在 119e279f 是 438 / 476ms(中位 438)照樣紅。
  // 另留一道「單趟天花板 = 門檻 × 2」擋住單趟災難級停頓(119e279f 的 476 在天花板內,靠中位數擋;
  // 真正一趟就爆掉的回歸由天花板擋),兩道合起來才不會為了穩定性放掉偵測力。
  const groups = new Map()
  // 收**所有模式**,不只 gesture。wheel 沒有截圖幾何(`r.g`,只有 gesture 走 screencast,見 mode === 'gesture' 分支),
  // 但它有 long task 指標 —— 而 wheel 正是 user 真實的捲動路徑(滾輪),不該因為少了截圖就整個不判。
  // 取不到值的指標由下方 gate / relGate 各自跳過並說明,不會靜默當成通過。
  // **「量不到」與「量到壞東西」要分開**(2026-09-21,CI 實證):
  // `只收到 9 張呈現幀,screencast 沒在工作` 這句本身完全正確 —— 資料不足就不該給綠燈。
  // 但它先前跟 `pageerror` / `靜止後仍缺列` 記在同一個 `failed++` 桶子裡,於是
  // **CDP screencast 在共享 runner 上間歇停擺**會直接變成「這個 build 有問題」。
  // 今天 12 輪 CI 有 4 輪因此紅,散在三支不同的閘,而被指控的程式碼一行都沒改。
  //
  // 正確做法跟 `data-table-scroll-perception.mjs` 既有的 MAX_ATTEMPTS 同一套:
  // **儀器失效的那一趟作廢,不進判定**;產品失效照舊立刻紅。
  // 只有當某個 build/mode **一趟可用的都不剩**,才以「儀器失效」的名義紅 —— 不會默默放行。
  const unusable = new Map() // key → 作廢原因清單
  const discard = (r, why) => {
    const k = `${r.build}/${r.mode}`
    if (!unusable.has(k)) unusable.set(k, [])
    unusable.get(k).push(why)
    console.log(`·  ${k}:這一趟作廢(${why})—— 量不到不等於量到壞東西,不計入判定`)
  }
  // 判準走 lib/fast-scroll-gate-policy.mjs 的 classifyRun(純函式,有判定表 + 對照組)。
  const usableResults = []
  for (const r of results) {
    const v = classifyRun({ g: r.g, frames: r.frames, scrolled: r.scrolled, gesturePx: GESTURE_PX })
    if (v.usable) usableResults.push(r)
    else discard(r, v.why)
  }
  for (const r of usableResults) { const k = `${r.build}/${r.mode}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r) }
  // 一趟可用的都不剩 → 儀器失效(訊息要講清楚不是產品變慢,否則下一個人又去查錯方向)
  for (const [k, whys] of unusable) {
    if (groups.has(k) && groups.get(k).length) continue
    console.log(`✗ ${k}:${whys.length} 趟全部作廢,一趟可用的都不剩 —— 這是**儀器失效**(${whys[0]}),不是這個 build 變慢。(${INSTRUMENT_FAIL_MARKER})`)
    failed++
  }
  // 「最長沒有新畫面」重量之後還是拿不到畫出來的時刻 → 沒量到,以儀器失效紅(不拿剩下的趟數湊、也不指控變慢)。只在這一項真的要判時才看
  if (ASSERT_FRAME_GAP_MS !== '' && (!REF_LABEL || runtimeDiffers())) for (const [k, rs] of groups) {
    const miss = rs.filter((r) => r.g?.stillBasis === 'cast').length
    if (miss) { console.log(`✗ ${k}:捲動中最長多久沒有新畫面 —— **儀器失效**:${rs.length} 趟裡 ${miss} 趟拿不到合成器畫出的時刻,重量也沒有;沒量到,不是這個 build 變慢。(${INSTRUMENT_FAIL_MARKER})`); failed++ }
  }
  // 位置條放不上去、或有一張讀不到 → 那一趟的推進換回看捲動欄像素(lib advanceGapStats)。換回幾趟一律印;要互比的幾份不是同一種量法 = 儀器失效紅
  for (const [k, rs] of groups) {
    const [label, mode] = k.split('/')
    const old = rs.filter((r) => r.g?.advanceBasis === 'pixels').length
    if (old) console.log(`·  ${k}:${rs.length} 趟裡 ${old} 趟的位置條放不上去或讀不到,推進的幀距換回舊量法(看捲動欄像素有沒有變;位置沒動、骨架自己換位置也會算進去)`)
    const mix = ASSERT_FRAME_GAP_MS !== '' && REF_LABEL && isTested(label) && runtimeDiffers() ? advanceMix(label, mode, usableResults) : null
    if (mix) { console.log(`✗ ${k}:畫面推進的幀距 —— **儀器失效**:換回舊量法的趟數不一致(${mix}),兩種量法的數字不能比;沒有比,不是這個 build 變慢。(${INSTRUMENT_FAIL_MARKER})`); failed++ }
  }
  // (d) 主執行緒送出的每一幀,可視範圍都有列(lib uncoveredMainFrames):與機器快慢無關,逐趟判、0 幀才過。參考建置只是基準,不判。
  for (const [k, rs] of groups) {
    const [label, mode] = k.split('/')
    if ((REF_LABEL && !isTested(label)) || mode === 'wheel') continue
    const cs = rs.map((r) => uncoveredMainFrames(r.frames))
    const text = cs.map((c) => `${c.uncovered}/${c.measured}`).join('、')
    if (cs.some((c) => c.measured === 0)) {
      if (INJECT_RUNS) { console.log(`↷ ${k}:主執行緒每一幀都有列 —— 注入的資料沒有列座標,不判`); continue }
      console.log(`✗ ${k}:主執行緒每一幀都有列 —— **儀器失效**:有一趟沒有任何一筆捲動中的列座標(${text})(${INSTRUMENT_FAIL_MARKER})`); failed++
    } else if (cs.some((c) => c.uncovered > 0)) { console.log(`✗ ${k}:捲動中主執行緒送出的畫面有列沒掛上(缺列幀/捲動幀 各趟 ${text};最少只蓋到可視範圍的 ${pct(Math.min(...cs.map((c) => c.minCover)))})—— 重畫落在收到位置的那個畫面更新之後,或列範圍算少了`); failed++ }
    else console.log(`✓ ${k}:捲動中主執行緒送出的每一幀,可視範圍都有列;分批補列的幀至少看得到一列(缺列幀/捲動幀 各趟 ${text})`)
    const ls = rs.map((r) => lagFreshDecision(r.frames)), lagText = ls.map((l) => `${l.over}/${l.lagged}(最多 ${l.worst} 列)`).join('、')
    if (ls.some((l) => l.verdict === 'fail')) { console.log(`✗ ${k}:捲得比重畫快時一次換太多列(超過 ${LAG_FRESH_ROWS} 列的次數/落後的重畫 各趟 ${lagText}):整窗換新,畫完時早已捲過去,使用者只看得到骨架底`); failed++ }
    else console.log(`${ls.some((l) => l.verdict === 'pass') ? '✓' : '↷'} ${k}:捲得比重畫快時一次最多換 ${LAG_FRESH_ROWS} 列(各趟 ${lagText};0/0 = 沒有落後,不判)`)
  }
  // 產品面的失敗看**全部**的趟,不只可用的那些。
  // 2026-09-21 我第一版把這段縮到 usableResults —— 那是回歸:頁面真的炸掉時
  // 呈現幀本來就會塌下來(presented < 10)而被判成「儀器失效」作廢,pageerror 就永遠不會被檢查,
  // 歸因整個反過來。**儀器失效只該讓「效能指標」那半作廢,不該讓「產品炸了」也一起消音。**
  for (const r of results) {
    if (!r.g) continue
    if (r.errors.length) { console.log(`✗ ${r.build}/${r.mode}:pageerror ${r.errors.length}(${r.errors[0].slice(0, 100)})`); failed++ }
    // 「畫面推進的幀」偵測器自己也要證明看得到(M32;2026-10-14):DOM 取樣裡捲動位置變了好幾次,呈現幀裡捲動欄卻幾乎沒變 ——
    // 不是捲動欄沒有逐列不同的內容(偵測器瞎了),就是畫面整段沒更新。兩者都不能拿來說「沒變慢」,所以紅,不當不適用放行(M37)。
    if (Number.isFinite(r.g.advanced)) {
      const domMoves = r.frames.filter((f, i) => i > 0 && f.st !== r.frames[i - 1].st).length
      if (domMoves >= 2 && r.g.advanced < 2) { console.log(`✗ ${r.build}/${r.mode}:DOM 捲動位置變了 ${domMoves} 次,呈現幀裡捲動欄只變 ${r.g.advanced} 次 —— 畫面推進偵測看不到捲動(捲動欄沒有逐列不同的內容),或畫面整段沒更新;兩者都不是「沒變慢」`); failed++ }
    }
    const last = r.frames[r.frames.length - 1]
    if (last && (last.missing > 0 || last.empty > 0)) { console.log(`✗ ${r.build}/${r.mode}:靜止後 DOM 仍缺列 ${last.missing} / 格空 ${last.empty}`); failed++ }
  }
  // 一個受測 group 的絕對門檻判定(中位數 + 單趟天花板)。`gate` 對全部受測 group 跑;比值判不了(參考那項是 0 / 沒資料)時,
  // `relGate` 對那一個 group 退回這裡 —— 修前那條路只印「退回絕對門檻」就 continue,沒有任何一行真的判過(覆核 MF3)。
  const gateGroup = (k, rs, limitRaw, name, CEILING, pick, extra = () => '') => {
    const limit = Number(limitRaw)
    const vals = rs.map((r) => { try { return pick(r) } catch { return NaN } })
    // 該模式沒有這個指標(例:wheel 沒有截圖幾何 → 空白類指標)→ 明說跳過,不靜默當通過
    if (!vals.length || !vals.every((v) => Number.isFinite(v))) { console.log(`↷ ${k}:${name}——這個模式沒有這項量測,不適用`); return }
    const mid = median(vals)
    const worst = Math.max(...vals)
    const all = vals.map((v) => v.toFixed(0)).join(' / ')
    const verdict = gateVerdict(vals, limit, CEILING)
    if (verdict === 'median') { console.log(`✗ ${k}:${name}中位數 ${mid.toFixed(0)}ms > ${limit.toFixed(0)}ms(${rs.length} 趟 ${all})${extra(rs[vals.indexOf(worst)])}`); failed++ }
    else if (verdict === 'ceiling') { console.log(`✗ ${k}:${name}單趟 ${worst.toFixed(0)}ms > 天花板 ${(limit * CEILING).toFixed(0)}ms(${rs.length} 趟 ${all};中位數 ${mid.toFixed(0)}ms 在門檻內,但這趟已是災難級)`); failed++ }
    else console.log(`✓ ${k}:${name}中位數 ${mid.toFixed(0)}ms ≤ ${limit.toFixed(0)}ms(${rs.length} 趟 ${all})`)
  }
  const gate = (limitRaw, name, CEILING, pick, extra = () => '') => {
    if (limitRaw === '') return
    for (const [k, rs] of groups) {
      // 參考建置(`--ref`)是**基準**不是受測對象:它自己慢不該把閘弄紅(CI 實測 main 長工中位 372ms)。
      // 它唯一的用途是當比值的分母。
      if (REF_LABEL && !isTested(k.split('/')[0])) continue
      gateGroup(k, rs, limitRaw, name, CEILING, pick, extra)
    }
  }
  // 長工的絕對門檻相對於這台機器自己的能力(lib longTaskLimit);沒參考時的後備與「參考那項是 0」的退回共用這一份
  const longTaskAbsLimit = () => {
    const costs = results.map((r) => r.shellCost?.cost).filter((v) => Number.isFinite(v))
    const worstCost = costs.length ? Math.max(...costs) : null
    return { limit: longTaskLimit(Number(ASSERT_LONG_TASK_MS), worstCost), worstCost }
  }
  // 比值判不了時每一項退回的絕對門檻(與沒有 --ref 時同一組:空白 = 最長連續空白、長工 = 單一任務最長、幀距 = 畫面推進的幀距最大)
  const ABSOLUTE_FALLBACK = {
    blank: () => (ASSERT_BLANK_MS === '' ? null : { limitRaw: ASSERT_BLANK_MS, name: '中央區最長連續空白(絕對門檻)', ceiling: CEILING_FACTOR.blank, pick: (r) => r.g.blankLongestMs }),
    longSum: () => (ASSERT_LONG_TASK_MS === '' ? null : { limitRaw: String(longTaskAbsLimit().limit), name: '主執行緒單一任務最長(絕對門檻)', ceiling: CEILING_FACTOR.longTask, pick: (r) => r.longMax }),
    frameGap: () => (ASSERT_FRAME_GAP_MS === '' ? null : { limitRaw: ASSERT_FRAME_GAP_MS, name: '畫面推進的幀距最大(絕對門檻)', ceiling: CEILING_FACTOR.frameGap, pick: (r) => r.g?.advanceGapMax ?? NaN }),
    stillMax: () => (ASSERT_FRAME_GAP_MS === '' ? null : { limitRaw: ASSERT_FRAME_GAP_MS, name: '捲動中最長多久沒有新畫面(絕對門檻)', ceiling: CEILING_FACTOR.frameGap, pick: (r) => stillOnDrawnClock(r.g) }),
  }
  // 有參考建置(`--ref`)時,**會被機器速度影響的三個指標**都改判「本 build ÷ 參考 ≤ 比值上限」——
  // 那是唯一不受 runner 漂移影響的形式。沒有參考(或參考那項是 0)就退回絕對門檻,並**印出來說明**(不可靜默降級)。
  // 為什麼長工與幀距也要:同一輪 CI 上 main 自己就量到長工 698ms、幀距 845ms,絕對門檻在那台機器上量的是機器不是程式碼。
  // 分母取「同一個模式」的參考值、判準與灰區加量的初判共用(見上方 `ratioDecision` / lib `refRatioDecision`)。
  const fmtVals = (vals) => vals.map((v) => v.toFixed(0)).join(' / ')
  const relGate = (check) => {
    // 每個受測 group 各自跟「同模式的參考」比
    for (const [k, rs] of groups) {
      const [label, mode] = k.split('/')
      if (!isTested(label)) continue
      const name = check.name(mode)
      const d = ratioDecision(check, label, mode, usableResults, false)
      // 參考那項沒有可當分母的值時另判的絕對門檻(與沒有 --ref 時同一組;覆核 MF3:修前這裡只印「退回絕對門檻」就 continue,
      // 沒有任何一行真的判過)。空白的「參考為 0」不走 no-ref:比值無限大,由 lib blankDecision 的白幀張數地板判,再加判這一條。
      const absoluteFallback = (refText, alsoFloor) => {
        const fb = ABSOLUTE_FALLBACK[check.key]?.()
        if (!fb) return false
        console.log(`   (參考「${REF_LABEL}/${mode}」的${name}是 ${refText},無法當分母 → 這項改判絕對門檻 ${fb.limitRaw}ms${alsoFloor ? ',並與上一行白幀張數地板一起判' : ''})`)
        gateGroup(k, rs, fb.limitRaw, fb.name, fb.ceiling, fb.pick)
        return true
      }
      if (d.verdict === 'no-ref') {
        const refText = Number.isFinite(d.refMedian) ? `${d.refMedian.toFixed(0)}ms` : '無資料'
        if (!absoluteFallback(refText, false)) console.log(`   (參考「${REF_LABEL}/${mode}」的${name}是 ${refText},無法當分母;這一項沒有給絕對門檻 → **這一跑沒有判這一項**(照實印,不是通過))`)
        continue
      }
      if (d.verdict === 'na') { console.log(`↷ ${k}:${name}——${check.key === 'stillMax' && rs.some((r) => r.g?.stillBasis === 'cast') ? '有一趟沒量到(上面的儀器失效),不比' : check.key === 'frameGap' && advanceMix(label, mode, usableResults) ? '兩邊的量法不同(上面的儀器失效),不比' : '這個模式沒有這項量測,不適用'}`); continue }
      const mt = (x) => (x === true ? '原生捲動' : x === false ? '元件轉發(主執行緒寫 scrollTop)' : '讀不到 / 各趟不一致')
      if (d.verdict === 'mechanism-differs') { console.log(`↷ ${k}:${name}——參考「${REF_LABEL}」的釘選欄滾輪是${mt(d.ref)}、受測是${mt(d.mine)},機制不同不比(規則 G-P:參考原生、受測轉發這一側沒有同機制路徑可對;不當通過也不當失敗)`); continue }
      if (d.verdict === 'mechanism-unmeasured') {
        // 規則 G-P 該讓兩邊走同一種機制,實際量到的卻不是(lib pinnedComparable 'gp-missed' / 'unreadable';覆核 SF1)
        console.log(`✗ ${k}:${name}——**儀器失效**:參考「${REF_LABEL}」的釘選欄滾輪實際是${mt(d.ref)}、受測是${mt(d.mine)}${d.why === 'gp-missed' ? '。規則 G-P 應該把參考的指標移到中央欄量原生捲動,卻沒有(開跑前判定讀不到或沒套上)' : '。機制讀不到 / 同一份建置各趟不一致'} —— 同機制那條路沒量到,這一項沒有比;不是這個 build 變慢,也不當通過(${INSTRUMENT_FAIL_MARKER})`)
        failed++
        continue
      }
      // 中央區最長連續空白(lib blankDecision):白幀張數地板、參考為 0、判不了張數 —— 這三種在這裡印;其餘(比值判紅 / 過 / 灰區)走下面共用那段,附地板那一句
      const fr = (v) => (Number.isFinite(v) ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : '-')
      const fl = d.floor
      const floorText = fl ? `最長連續白幀中位 分支 ${fr(fl.mineRun)} 張、參考 ${fr(fl.refRun)} 張${Number.isFinite(fl.aaRun) ? `、${AA_LABEL} ${fr(fl.aaRun)} 張(取兩份較多的 ${fr(fl.baseRun)})` : ''},多 ${fr(fl.excess)} 張` : ''
      const blankRuns = fl ? `;${label} ${fmtVals(d.mineVals)}ms(白幀 ${fl.mineRuns.map(fr).join(' / ')} 張);${REF_LABEL} ${fmtVals(d.refVals)}ms(${fl.refRuns.map(fr).join(' / ')} 張)${fl.aaRuns.length ? `;${AA_LABEL} ${fl.aaRuns.map(fr).join(' / ')} 張` : ''}` : ''
      if (check.key === 'blank' && d.verdict === 'no-scale') {
        console.log(`✗ ${k}:${name}中位數 ${d.mineMedian.toFixed(0)}ms,比值規則判 ${d.ratioVerdict},但分支或參考沒有白幀序列(blankSeries),判不了多出幾張 —— **儀器失效**(判不了「是不是超過 ${ZERO_REF_BLANK_FRAMES} 張白幀」),不是這個 build 變慢;沒量到不當通過(${INSTRUMENT_FAIL_MARKER})${blankRuns}`)
        failed++
        if (d.refMedian === 0) absoluteFallback('0ms', true)
        continue
      }
      if (check.key === 'blank' && d.refMedian === 0) {
        if (d.verdict === 'fail-zero-ref') { console.log(`✗ ${k}:${name}中位數 ${d.mineMedian.toFixed(0)}ms,而參考「${REF_LABEL}/${mode}」這一跑是 0 —— ${floorText} > ${ZERO_REF_BLANK_FRAMES} 張:同一跑的參考沒有連續空白,分支多出的連續白幀超過截圖量化的抖動(白幀張數地板,lib blankDecision${blankRuns})`); failed++ }
        else if (d.verdict === 'within-floor') console.log(`✓ ${k}:${name}中位數 ${d.mineMedian.toFixed(0)}ms,參考「${REF_LABEL}/${mode}」這一跑是 0 —— ${floorText},沒超過 ${ZERO_REF_BLANK_FRAMES} 張(截圖量化的抖動範圍,白幀張數地板${blankRuns})`)
        else console.log(`✓ ${k}:${name}中位數 ${d.mineMedian.toFixed(0)}ms,參考「${REF_LABEL}/${mode}」這一跑是 0 —— 兩邊都沒有空白`)
        absoluteFallback('0ms', true)
        continue
      }
      if (check.key === 'blank' && d.verdict === 'within-floor') {
        console.log(`✓ ${k}:${name}中位數 ${d.mineMedian.toFixed(0)}ms,比值規則對參考「${REF_LABEL}/${mode}」的 ${d.refMedian.toFixed(0)}ms 判 ${d.ratioVerdict}(${d.ratio.toFixed(2)}×),但${floorText},沒超過 ${ZERO_REF_BLANK_FRAMES} 張 —— 在截圖量化的抖動範圍內,不指控(白幀張數地板,lib blankDecision${blankRuns})`)
        continue
      }
      const floorBeyond = check.key === 'blank' && fl ? `;${floorText} > ${ZERO_REF_BLANK_FRAMES} 張(白幀張數地板)` : ''
      const head = `${k}:${name}中位數 ${d.mineMedian.toFixed(0)}ms`
      const ref = `參考「${REF_LABEL}/${mode}」的 ${d.refMedian.toFixed(0)}ms`
      // 印的是這一項實際用的兩條線(lib ratioLimitsFor;空白 / 持續空白不經那一支,照 1.25 / 1.5)
      const lim = d.limits ?? { limit: BLANK_RATIO_LIMIT, cap: RATIO_HARD_CAP, structureChange: false, followCost: false }
      const structureNote = lim.structureChange ? `;參考「${REF_LABEL}」是三容器舊結構、${label} 是單一捲動盒 —— 這一項的上限是 user 選單一捲動盒時看過的最大讀數 ${lim.cap}×(BL-709;兩邊同結構時照 ${BLANK_RATIO_LIMIT} / ${RATIO_HARD_CAP})` : lim.followCost ? `;這一項的上限是 user 選「把手跟手、先鋪骨架」時同意的 ${lim.cap}×(其他跑法與指標照 ${BLANK_RATIO_LIMIT} / ${RATIO_HARD_CAP})` : ''
      const within = `${ref} × ${lim.limit}(= ${(d.refMedian * lim.limit).toFixed(0)}ms)`
      const runs = `${d.n.mine} 對 ${d.n.ref} 趟:${label} ${fmtVals(d.mineVals)};${REF_LABEL} ${fmtVals(d.refVals)}`
      const pText = Number.isFinite(d.p) ? `單側 Mann–Whitney p = ${d.p.toFixed(3)}` : ''
      const tText = d.logT ? (d.logT.df >= 1 ? `對數 Welch t = ${d.logT.t.toFixed(2)}(自由度 ${d.logT.df.toFixed(1)})、p = ${d.logT.p.toFixed(3)}` : '兩邊都只有 1 趟,沒有跑間差異可估') : ''
      const capped = `${ref} × ${lim.cap}(= ${(d.refMedian * lim.cap).toFixed(0)}ms,比值 ${d.ratio.toFixed(2)}×)`
      // A/A 欄(lib combineWithAA):每一項都附上這一跑同一份參考建置自己比的比值,紅或不紅都印
      const aaText = d.aa ? (d.aa.available ? `;A/A(${AA_LABEL} ÷ ${REF_LABEL})${d.aa.ratio.toFixed(2)}×、${d.aa.clean ? '乾淨' : `不乾淨(${d.aa.why})`}` : `;A/A 量不到(${d.aa.why})—— 照原判定,不當乾淨也不當放行理由`) : ''
      const vsAAText = d.vsAA ? `對 ${AA_LABEL} 判 ${d.vsAA.verdict}(${Number.isFinite(d.vsAA.ratio) ? `${d.vsAA.ratio.toFixed(2)}×` : '-'}${Number.isFinite(d.vsAA.p) ? `、p = ${d.vsAA.p.toFixed(3)}` : ''})` : ''
      const beyond = d.beyondAA ? `;A/A 不乾淨(${d.aa.ratio.toFixed(2)}×),但分支對兩份參考都判紅(對 ${REF_LABEL} 判 ${d.r1dVerdict}、${vsAAText})→ 分支比同一份參考程式碼的兩次量測都確實慢,照紅` : ''
      if (d.verdict === 'aa-noisy') { console.log(`✓ ${head}:對 ${REF_LABEL} 判 ${d.r1dVerdict}(比值 ${d.ratio.toFixed(2)}×${Number.isFinite(d.p) ? `、${pText}` : ''}),但這一跑 A/A 不乾淨(${AA_LABEL} ÷ ${REF_LABEL} = ${d.aa.ratio.toFixed(2)}×,${d.aa.why}),而且分支${vsAAText} —— 同一份參考程式碼的兩次量測裡有一次分支沒有確實比它慢,分不出是分支還是這一跑量不準,**不指控**(${runs};A/A 各趟 ${REF_LABEL} ${fmtVals(d.aa.refVals)} / ${AA_LABEL} ${fmtVals(d.aa.aaVals)})`); continue }
      // 長工合計紅的時候,把沒有門檻的總時間也印出來(只供判讀,不拿來判):總時間沒差、只有長工差,多半是同樣的工作落在 50ms 的哪一邊
      const perfMs = (b, key) => `${median(results.filter((r) => r.build === b && r.mode === mode && isUsable(r)).map((r) => (r.perf?.[key] ?? NaN) * 1000)).toFixed(0)}ms`
      const totals = check.key === 'longSum' && REF_LABEL ? `;沒有門檻的總時間中位(只供判讀)script ${label} ${perfMs(label, 'ScriptDuration')}、${REF_LABEL} ${perfMs(REF_LABEL, 'ScriptDuration')},版面 ${label} ${perfMs(label, 'LayoutDuration')}、${REF_LABEL} ${perfMs(REF_LABEL, 'LayoutDuration')}` : ''
      if (d.verdict === 'pass') console.log(`✓ ${head} ≤ ${within}${aaText}${structureNote}`)
      else if (d.verdict === 'fail-cap') {
        // 紅的理由只看 lib 給的 `capBasis`(2026-10-14 R1d):長工合計 / 幀距要秩檢定分得開、或差距大於兩邊各自的跑間差異、或沒有雜訊可估;
        // 空白這項不放寬(RATIO_CHECKS 的 capNeedsNoiseSupport)。秩檢定 p ≤ 0.05 在 5 對 5 時不代表完全分開,所以不寫「完全分開」。
        const why = {
          rank: `秩檢定分得開(p ≤ ${RATIO_ALPHA})`,
          'log-t': `差距大於兩邊各自的跑間差異(${tText} ≤ ${RATIO_ALPHA})`,
          'noise-unknown': '兩邊都只有 1 趟、沒有跑間差異可估,照倍數判',
          'no-noise-allowance': '這一項是使用者看得到的空白,超過上限不看分布(放寬只給長工合計與幀距,證據見 RATIO_CHECKS)',
        }[d.capBasis] ?? `判定依據不明(${d.capBasis})`
        console.log(`✗ ${head} > ${capped}—— 超過硬上限,而且${why}(${runs};${pText}${aaText}${beyond}${floorBeyond}${structureNote}${totals})`); failed++
      }
      else if (d.verdict === 'fail-separated') { console.log(`✗ ${head} > ${within},比值 ${d.ratio.toFixed(2)}× 落在灰區而且分得開 —— 分支確實比較慢(${pText} ≤ ${RATIO_ALPHA};${runs}${aaText}${beyond}${floorBeyond}${totals})`); failed++ }
      else if (d.overCapButNoisy) console.log(`✓ ${head} > ${capped},但兩邊分布重疊,而且這個倍數在這個 job 裡同一份程式碼自己的跑間差異內(${pText};${tText} > ${RATIO_ALPHA};${runs}${aaText})—— ${d.n.mine} 對 ${d.n.ref} 趟分不出來,不指控;多出來的時間落在哪,看上方「長工歸因」${structureNote}`)
      else console.log(`✓ ${head} > ${within},比值 ${d.ratio.toFixed(2)}× 落在灰區但分不開(${pText} > ${RATIO_ALPHA};${runs}${aaText})—— 差距在這台機器的跑間雜訊內,不指控`)
    }
  }
  // 持續空白(RATIO_CHECKS.checkerboard)的判定與訊息。判定式走 `ratioDecision`(→ lib checkerboardDecision,與空白同一條式子);
  // 這裡只管「追蹤資料夠不夠」與印法(單位是有缺圖的合成幀張數,不是 ms;舊單位「每層每幀一筆」並排印,不進判定)。
  const traceGate = () => {
    const check = RATIO_CHECKS.checkerboard
    const fr = (v) => (Number.isFinite(v) ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : v === Infinity ? '∞' : '-')
    for (const mode of MODES.filter(traceJudged)) {
      const name = check.name(mode)
      const all = traceTrips.filter((t) => t.mode === mode)
      const usableT = all.filter(traceUsable)
      for (const t of all.filter((x) => !traceUsable(x))) console.log(`·  ${t.build}/${mode}:追蹤 #${t.i ?? '-'} 沒量到(${t.error ?? `捲了 ${t.scrolled}px`})—— 不計入判定,也不當 0`)
      const have = (b) => usableT.filter((t) => t.build === b).length
      const tried = (b) => all.filter((t) => t.build === b).length
      const noData = (b) => `「${b}」${tried(b)} 趟追蹤一趟可用的都沒有${tried(b) ? '' : '(這一跑沒有任何追蹤資料:--trace 沒跑起來,或注入資料沒有 traceTrips)'}`
      if (!have(REF_LABEL)) { console.log(`✗ ${REF_LABEL}/${mode}:${name}——**儀器失效**:參考${noData(REF_LABEL)} —— 判不了持續空白,不是這個 build 變慢,也不當通過(${INSTRUMENT_FAIL_MARKER})`); failed++; continue }
      const labels = [...new Set([...results.filter((r) => r.mode === mode).map((r) => r.build), ...all.map((t) => t.build)])].filter(isTested)
      if (!labels.length) { console.log(`✗ */${mode}:${name}——**儀器失效**:沒有受測建置的量測或追蹤,判不了(${INSTRUMENT_FAIL_MARKER})`); failed++; continue }
      for (const label of labels) {
        const k = `${label}/${mode}`
        // (e) 捲動時重算樣式的元素數(lib restyleDecision)
        const els = (b) => usableT.filter((t) => t.build === b).map((t) => t.restyledElements)
        if (have(label)) {
          const e = restyleDecision({ mine: els(label), ref: els(REF_LABEL) })
          const et = `中位 ${fr(e.mine)} 個,參考「${REF_LABEL}」${fr(e.ref)} 個,${Number.isFinite(e.ratio) ? e.ratio.toFixed(2) : '-'} 倍(${label} ${els(label).map(fr).join(' / ')};${REF_LABEL} ${els(REF_LABEL).map(fr).join(' / ')})`
          if (e.verdict === 'instrument-fail' && INJECT_RUNS) console.log(`↷ ${k}:捲動時重算樣式的元素數 —— 注入的資料沒有這一欄,不判`)
          else if (e.verdict === 'instrument-fail') { console.log(`✗ ${k}:捲動時重算樣式的元素數 —— **儀器失效**:追蹤裡沒有 UpdateLayoutTree 的 elementCount(${INSTRUMENT_FAIL_MARKER})`); failed++ }
          else if (e.verdict === 'fail') { console.log(`✗ ${k}:捲動時重算樣式的元素數${et} > ${RESTYLE_RATIO_LIMIT} 倍 —— 找新加的樣式規則:相鄰兄弟規則的主體是 *、或 :has() 掛在整個容器上`); failed++ }
          else console.log(`✓ ${k}:捲動時重算樣式的元素數${et} ≤ ${RESTYLE_RATIO_LIMIT} 倍`)
        }
        if (!have(label)) { console.log(`✗ ${k}:${name}——**儀器失效**:受測${noData(label)} —— 判不了持續空白,不是這個 build 變慢,也不當通過(${INSTRUMENT_FAIL_MARKER})`); failed++; continue }
        const d = ratioDecision(check, label, mode, usableT, false)
        const mt = (x) => (x === true ? '原生捲動' : x === false ? '元件轉發(主執行緒寫 scrollTop)' : '讀不到 / 各趟不一致')
        if (d.verdict === 'mechanism-differs') { console.log(`↷ ${k}:${name}——參考「${REF_LABEL}」的釘選欄滾輪是${mt(d.ref)}、受測是${mt(d.mine)},機制不同不比(規則 G-P;不當通過也不當失敗)`); continue }
        if (d.verdict === 'mechanism-unmeasured' || !d.floor) { console.log(`✗ ${k}:${name}——**儀器失效**:${d.verdict === 'mechanism-unmeasured' ? `追蹤趟的釘選欄滾輪參考是${mt(d.ref)}、受測是${mt(d.mine)},同機制那條路沒量到` : `判不了(${d.verdict})`} —— 不是這個 build 變慢,也不當通過(${INSTRUMENT_FAIL_MARKER})`); failed++; continue }
        const fl = d.floor
        const oldOf = (b) => usableT.filter((t) => t.build === b && t.mode === mode).map((t) => fr(t.checkerboard)).join(' / ')
        const runs = `${label} ${d.mineVals.map(fr).join(' / ')};${REF_LABEL} ${d.refVals.map(fr).join(' / ')}${fl.aaRuns.length ? `;${AA_LABEL} ${fl.aaRuns.map(fr).join(' / ')}` : ''};舊單位(每層每幀一筆,不進判定)${label} ${oldOf(label)}、${REF_LABEL} ${oldOf(REF_LABEL)}`
        const floorText = `中位 分支 ${fr(fl.mineRun)} 張、參考 ${fr(fl.refRun)} 張${Number.isFinite(fl.aaRun) ? `、${AA_LABEL} ${fr(fl.aaRun)} 張(取兩份較多的 ${fr(fl.baseRun)})` : ''},多 ${fr(fl.excess)} 張`
        const aaText = d.aa ? (d.aa.available ? `;A/A(${AA_LABEL} ÷ ${REF_LABEL})${d.aa.ratio.toFixed(2)}×、${d.aa.clean ? '乾淨' : `不乾淨(${d.aa.why})`}` : `;A/A 量不到(${d.aa.why})—— 地板只看 ${REF_LABEL}`) : ''
        const ratioText = d.refMedian > 0 ? `${d.ratio.toFixed(2)}×` : '參考 0 張,比值無限大'
        const head = `${k}:${name}中位數 ${fr(d.mineMedian)} 張,參考「${REF_LABEL}/${mode}」${fr(d.refMedian)} 張`
        if (d.verdict === 'pass') console.log(`✓ ${head} —— 比值 ${Number.isFinite(d.ratio) ? `${d.ratio.toFixed(2)}×` : '-'} ≤ ${BLANK_RATIO_LIMIT}×(${runs}${aaText})`)
        else if (d.verdict === 'within-floor') console.log(`✓ ${head} —— 比值規則判 ${d.ratioVerdict}(${ratioText}),但${floorText},沒超過 ${CHECKERBOARD_FLOOR} 張 —— 在同碼的跑間散布內,不指控(缺圖幀數地板,lib checkerboardDecision;${runs}${aaText})`)
        else if (d.verdict === 'aa-noisy') console.log(`✓ ${head} —— 對 ${REF_LABEL} 判 ${d.r1dVerdict}(${ratioText}),但這一跑 A/A 不乾淨而且分支對 ${AA_LABEL} 判 ${d.vsAA?.verdict},**不指控**(${runs}${aaText})`)
        else if (d.verdict === 'within-noise' || d.verdict === 'needs-more') console.log(`✓ ${head} —— 比值 ${ratioText} 落在灰區但分不開(單側 Mann–Whitney p = ${Number.isFinite(d.p) ? d.p.toFixed(3) : '-'}),不指控(${runs}${aaText})`)
        else if (d.verdict.startsWith('fail')) {
          const basis = d.verdict === 'fail-zero-ref' ? '參考這一跑沒有缺圖的合成幀' : d.verdict === 'fail-cap' ? `超過硬上限 ${RATIO_HARD_CAP}×(使用者看得到的白,不看分布)` : `落在灰區而且分得開(單側 Mann–Whitney p = ${d.p.toFixed(3)} ≤ ${RATIO_ALPHA})`
          console.log(`✗ ${head} —— ${ratioText},${basis};${floorText} > ${CHECKERBOARD_FLOOR} 張(缺圖幀數地板)—— 畫面上有還沒畫好的圖塊(白)的合成幀,比同一份參考程式碼的兩次量測都多,超出同碼散布(${runs}${aaText})`)
          failed++
        } else { console.log(`✗ ${k}:${name}——**儀器失效**:判定結果不明(${d.verdict}),不當通過`); failed++ }
      }
    }
  }
  // 目的地閘:絕對、判**每一趟的最大值**不判中位數 —— 空白幀不是雜訊是缺陷,
  // 「三趟裡有一趟 27 幀全白」用中位數會被蓋掉。與 `--ref` 無關:參考建置自己爛不構成放行理由。
  if (ASSERT_BLANK_FRAMES !== '') {
    // 空閘守衛(2026-09-12):`wheel` 用 JS 改 scrollTop,結構上不會有合成器超前的空白 ——
    // 把零空白斷言掛上去會是一道永遠不會紅的閘(對照組實測:兩層機制關掉 + 卡死主執行緒仍 0 幀)。
    // 寧可明確失敗也不要假綠。真輸入路徑用 `--mode=mouse`。
    // pinned 曾同族(2026-09-29):那時它的 scrollTop 是元件轉發時在主執行緒寫的;2026-11-05(Q2b)起釘選欄上是原生捲動、
    // 腳本改用真輸入(與 mouse 同一條路),合成器會超前,空白偵測對它有效,不再列為結構上不會紅的模式。
    for (const structural of ['wheel']) if (MODES.includes(structural)) {
      console.log(`✗ --assert-max-blank-frames 不可用於 --mode=${structural}:該模式由 JS 改 scrollTop(主執行緒),空白偵測結構上不會紅 = 空閘。真輸入路徑請用 --mode=mouse`)
      failed++
    }
    const limit = Number(ASSERT_BLANK_FRAMES)
    for (const [k, rs] of groups) {
      if (REF_LABEL && !isTested(k.split('/')[0])) continue
      const vals = rs.map((r) => r.g?.blankFrames).filter((v) => Number.isFinite(v))
      if (!vals.length) { console.log(`↷ ${k}:空白幀數——這個模式沒有截圖幾何,不適用`); continue }
      const worst = Math.max(...vals)
      const all = vals.join(' / ')
      if (worst > limit) {
        const bad = rs.find((r) => r.g?.blankFrames === worst)
        console.log(`✗ ${k}:**目的地**呈現幀不得有空白,實測最差一趟 ${worst} 幀是空的(${rs.length} 趟 ${all};該趟最嚴重 ${bad.g.blankMaxBands}/${bad.g.bandsPerFrame} 帶、最長連續 ${bad.g.blankLongestMs.toFixed(0)}ms)`)
        failed++
      } else console.log(`✓ ${k}:**目的地**呈現幀零空白(${rs.length} 趟 ${all},上限 ${limit})`)
    }
  }
  // 跟參考比的幾項只看中央區:兩份建置量的那一塊要一樣大(lib centerBoxDiffers;2026-12-22,BL-709)
  if (REF_LABEL) {
    const box = (label, mode) => { const r = usableResults.find((x) => x.build === label && x.mode === mode && x.g?.bodyUsable); return r ? { w: r.g.bodyUsable.widths[1], h: Math.round(r.setup?.H) } : null }
    for (const k of groups.keys()) {
      const [label, mode] = k.split('/')
      const why = isTested(label) ? centerBoxDiffers(box(label, mode), box(REF_LABEL, mode)) : null
      if (why) { console.log(`✗ ${k}:跟「${REF_LABEL}」比的那一塊(中央區)不一樣大(${why})——**儀器失效**:比值沒有意義,不是這個 build 變慢(${INSTRUMENT_FAIL_MARKER})`); failed++ }
    }
  }
  // 空白:有參考時比值(參考那項是 0 → 參考為 0 的判準 + 絕對門檻);沒有參考時直接判絕對門檻。
  // 修前沒有參考的那條路一行都沒有(`--assert-max-blank-ms` 只出現在 ASSERTING 與最後那句「全過」裡,覆核 MF3)。
  if (REF_LABEL) relGate(RATIO_CHECKS.blank)
  else gate(ASSERT_BLANK_MS, '中央區最長連續空白', CEILING_FACTOR.blank, (r) => r.g.blankLongestMs)
  // 持續空白:追蹤裡有缺圖的合成幀數(2026-11-16 A25 覆核二修補、2026-12-17 單位改張數;lib checkerboardDecision;【AI 推導 2026-11-16】)。上面那一項的白幀張數
  // 數不到「整片白而且不變」(截圖串流不重送 → 1 張停很久),這一項補它。只在 pinned + --ref + --trace(`traceJudged`)判;
  // 某一份建置一趟可用的追蹤都沒有 → **儀器失效**紅(沒量到不當 0、不放行,M37 第八種形狀);機制不同 / 沒量到同機制路徑 → 與空白同一套 G-P。
  if (REF_LABEL) traceGate()
  if (REF_LABEL && !runtimeDiffers()) {
    // 2026-09-19:兩邊沒有任何會進 runtime 的原始碼差異 → 這個比較測到的只有機器,不是程式碼。
    //
    // 為什麼必須明確跳過而不是「照跑、紅了再說」:比值門檻是 1.25×,但這些量的**同一份建置內部**
    // 散布就遠大於它。同一天實測兩次:
    //   幀距(單趟最大):同一份建置量到 215 與 311 → ±45%
    //   長工合計:main 自己 3 趟是 849 / …… / 1552(1.83×),而 branch 是 1178 / …… / 1387 ——
    //             **main 的最大值比 branch 的最大值還高**,兩個分布根本重疊
    // 在零 runtime 改動的 commit 上,這條閘紅或綠純粹是抽籤;綠也不是證據,紅更是誤報。
    // 已經因此擋掉兩次 release,每次都要人去確認「這不是真的回歸」。
    //
    // 這不是放寬門檻:有任何 runtime 原始碼差異時,門檻與統計量原封不動照跑。
    // 判準只問一件事 —— 兩邊的 `.ts/.tsx/.js/.jsx/.css`(packages/ 與 src/ 底下)是否完全相同。
    // 版號 bump、腳本、CI、治理文件都不進 bundle,不構成執行期差異。
    console.log(`↷ 跳過「對 ${REF_LABEL} 的比值」判定:兩邊沒有任何會進 runtime 的原始碼差異,此比較只會量到 runner 的排程雜訊(同一份建置內部散布已達 1.8×,遠大於 1.25× 門檻)。絕對門檻與目的地判定照常執行。`)
  } else if (REF_LABEL) {
    // 2026-09-18 修:比值判定改用**長工合計**(= 總阻塞時間),不再用「單一最長」。
    //
    // 「單一最長」是尾端統計量,n=3 取中位數仍被 runner 排程雜訊主導 —— 而比值門檻是 1.25×,
    // 低於它自己的雜訊地板。**同一個 job、同一份程式碼的兩份建置**實測(main d6ffefdc 那跑,
    // 該分支上 branch 與 main 內容完全相同):
    //     long task max : main 56ms vs branch 78ms → 1.39×(紅,但兩邊是同一份程式碼)
    //     script ms(聚合量): main 638ms vs branch 648ms → 1.016×
    // 尾端飄 39%、聚合只差 1.6%。同一條斷言在本 session 另外三跑分別是 3.3× / 2.5×(分支 diff
    // 零個執行期檔案)與一次改紅在別條,等於它在「兩邊相同」時就會紅 —— 那不是保護,是噪音,
    // 而且當時連 main 自己都卡在這支 required check。
    //
    // 合計長工時間才是「卡頓」的體感對應(等同 web-vitals 的 Total Blocking Time),而且是聚合量。
    // **沒有放寬門檻**:1.25× 不變、天花板不變;換的是被比較的統計量。
    // 單一最長仍然照印在 extra 裡當診斷線索。
    relGate(RATIO_CHECKS.longSum)
    // 2026-09-19 修:幀距的比值判定改用**平均**,不再用「單趟最大」。
    //
    // 上面那段 2026-09-18 的修正只換了長工那條,還明文寫「frameGap 那條不變」—— 隔天就被同一種
    // 方式咬回來。**同一份 runtime 程式碼**(b87d5db3 相對 583a8199 只改版本字串,零個執行期檔案)
    // 連續兩跑的 gesture 單趟最大幀距:
    //     583a8199(綠) main 中位 303;branch 212 / 215 … 中位 215 → 0.71×
    //     b87d5db3(紅) main 237 / 280 / 232 中位 237;branch 227 / 311 / 351 中位 311 → 1.31×
    // 同一份建置量出 215 與 311,尾端散布 ±45%,而比值門檻是 ±25% —— **噪音比門檻寬,綠是運氣**。
    // 同兩跑的平均幀距:main 29.3 / 36.4 / 28.9,branch 32.3 / 33.7 / 34.9 → 1.15×,散布只有 ±5%。
    //
    // 偵測力沒掉:這支閘要擋的是「捲動時畫面停住」,那種壞掉會讓呈現幀數塌下來 —— 同一跑的
    // 正對照(強制隱藏列內容)只呈現 14 幀、正常 51-56 幀,同樣手勢長度下平均幀距漲 3-4 倍,
    // 遠超過 1.25×。單趟最大仍印在 extra 與比較表當診斷線索,絕對門檻路徑(無 --ref)也照舊用 max。
    relGate(RATIO_CHECKS.frameGap)
    // 2026-12-22:平均沒看到的「中間停一下」。上面那段說單趟最大不能比,是在 R1d 與 A/A 之前;現在的判法與歷史資料重算見檔頭 (a)。
    relGate(RATIO_CHECKS.stillMax)
  } else if (ASSERT_LONG_TASK_MS !== '') {
    // 沒有參考建置時的後備:門檻相對於這台機器自己的能力(理由見 lib 的 longTaskLimit)
    const { limit, worstCost } = longTaskAbsLimit()
    if (limit !== Number(ASSERT_LONG_TASK_MS)) console.log(`   (這台機器畫一個視窗要 ${worstCost.toFixed(0)}ms → 長工門檻由 ${ASSERT_LONG_TASK_MS}ms 放大為 ${limit.toFixed(0)}ms)`)
    gate(String(limit), '主執行緒單一任務最長', CEILING_FACTOR.longTask, (r) => r.longMax, (r) => `(${r.longCount} 個長工、合計 ${r.longSum.toFixed(0)}ms;這段期間所有 hover / 點擊都會被卡住)`)
    gate(ASSERT_FRAME_GAP_MS, '畫面推進的幀距最大', CEILING_FACTOR.frameGap, (r) => r.g?.advanceGapMax ?? NaN)
  } else {
    gate(ASSERT_FRAME_GAP_MS, '畫面推進的幀距最大', CEILING_FACTOR.frameGap, (r) => r.g?.advanceGapMax ?? NaN)
  }
  if (ASSERT_SHELL_FRAMES !== '') {
    // 判每一趟的最大值、不看機器快慢(理由見上方 ASSERT_SHELL_FRAMES);參考建置是基準,不判
    const limit = Number(ASSERT_SHELL_FRAMES)
    for (const [k, rs] of groups) {
      if (REF_LABEL && !isTested(k.split('/')[0])) continue
      const vals = rs.map((r) => r.g?.shellFrames).filter((v) => Number.isFinite(v))
      if (!vals.length) { console.log(`↷ ${k}:出現列殼的幀數——這個模式沒有這項量測,不適用`); continue }
      const worst = Math.max(...vals)
      const all = vals.join(' / ')
      if (worst > limit) { console.log(`✗ ${k}:出現列殼的幀數最差一趟 ${worst} 幀(${vals.length} 趟 ${all};最多 ${Math.max(...rs.map((r) => r.g?.shellMax ?? 0))} 列)> ${limit} —— 列殼已停用,任何機器都不該出現`); failed++ }
      else console.log(`✓ ${k}:出現列殼的幀數 ${all}(${vals.length} 趟,上限 ${limit})`)
    }
  }
}
if (ASSERT_PAINT !== '' || ASSERT_DOM !== '') {
  for (const r of results) {
    if (ASSERT_PAINT !== '' && r.paintMax > Number(ASSERT_PAINT)) { console.log(`✗ ${r.build}/${r.mode}:預估 paint 空白 ${pct(r.paintMax)} > ${pct(Number(ASSERT_PAINT))}`); failed++ }
    if (ASSERT_DOM !== '' && r.domMax > Number(ASSERT_DOM)) { console.log(`✗ ${r.build}/${r.mode}:DOM 空白 ${pct(r.domMax)} > ${pct(Number(ASSERT_DOM))}`); failed++ }
  }
}
// 「全過」只在真的有斷言時才說(修前只認空白 / paint / DOM 這幾個旗標:CI pinned 步驟給了長工與幀距卻印「未給 --assert-*」)
console.log(failed ? `✗ ${failed} 項失敗` : (ASSERTING || ASSERT_PAINT !== '' || ASSERT_DOM !== '') ? '✓ 快速捲動閘全過' : '✓ 快速捲動儀器跑完(未給 --assert-* 時只報數字)')
process.exit(failed ? 1 : 0)
