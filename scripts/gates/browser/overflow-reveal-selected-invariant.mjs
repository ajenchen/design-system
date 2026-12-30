#!/usr/bin/env node
/**
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「水平溢出那一排「使用者剛動到的那一項」一律**置中**,兩端到底時**夾住**(不留空白)」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「**置中與夾住**:目標捲動量 = 項目中心 − 可視寬 / 2,夾在 `[0, scrollWidth − clientWidth]`。夾住時項目落在靠那一端的半邊,該端沒有箭頭與淡出,因此仍完整可讀。」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「置中時項目兩側各留出 `reserveArrowWidth + FADE_WIDTH`(scroll 模式 = 箭頭實際寬 + 16,md 44px、lg 48px;menu 模式 16px)以外的空間就完整可讀」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「**只捲這個容器**(`scrollTo`),不用 `scrollIntoView`」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「**上一次揭露之後使用者自己捲過 → 不捲**」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「**被推之前整顆看得到、之後看不到** → 揭露;還整顆看得到 → 不動;使用者自己捲走、本來就看不到 → 不拉回來」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#選到就露出來 「**連點只算一下**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#內部結構與摺疊規則 「**連點只算一下**」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#Helpers 「含 `behavior: 'smooth'`(減少動態時改瞬間,同下方「選到就露出來」那一條)」
 * @implements packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md#Hook re-export 「執行中加減項目、變寬變窄都會重算;「…」鈕放在容器旁邊、有溢出才出現就好,不用登記,也不必替它留位。」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#Layout 「分到多寬就在那個寬裡換行、捲動、收進選單或截斷,不凸出外層」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#一排 assist chip(訊息附件以外) 「最長的一顆也不凸出外層」
 * @implements packages/design-system/src/components/Tabs/tabs.spec.md#內部結構 「整組照分到的寬排、不凸出外層」
 * @implements packages/design-system/src/components/Tabs/tabs.spec.md#內部結構 「不會捲,整組維持全部分頁的寬」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#Single-line + Overflow / 長路徑處理(2026-05-10 升級) 「整條照分到的寬截斷、不凸出外層」
 * @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#Spacing + 結構(2026-04-21 canonical,2026-04-21 window width 修正) 「後續 `value` 變更 = `behavior:'smooth'`(讓選取移動保持可追蹤;系統設「減少動態」時直接到位)」
 * @implements packages/design-system/src/components/Field/form-validation.spec.md#Submit 驗證 「捲動是平滑的;系統設「減少動態」時直接到位」
 * @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#規則 2：純分組 header 不可用 SidebarMenuItem 「**標題太長 → 截成一行,滑過看全文**,可收合與不可收合同一種」
 * @gate-contract
 *   原始碼段(2026-12-22;`--source` 只跑這段):系統設「減少動態」時,分頁溢出箭頭翻頁、時間欄把選到的那格捲到中間、表單送出後捲到第一個錯誤,都直接到位;
 *         一般設定照樣平順地捲(對照)。--selftest 把三處各自還原成一律 smooth,必須剛好紅那一列。
 *         選中的被前面的項目推出去(同一段,BL-1320):五排都捲回中間、焦點不動;還整顆看得到、或使用者自己捲走的不動。
 *         連點一項(同一段):五排都停在點的那一項,第二下落在捲過來的別項上也不改選。分頁頁碼連點也只換到點的那一頁。
 *         只換間距、每一項的尺寸都不變(同一段,BL-1316):輪播停的位置、捲不捲得動、工具列收起哪幾顆,都當場跟上。
 *         可以捲的一排照 useOverflowIndices 的「典型用法」擺(同一段,BL-1315、BL-1327):加到放不下「…」出現,拿到剛好放得下、變寬到剛好放得下「…」收掉;
 *         「…」出現之後才換容器的最大寬、「…」自己變寬、最大寬拿掉而現在的寬剛好沒變、項目外面包一層而其中一項變寬、只換間距或密度、外層正在縮放、捲動之後、只剩尾端留白超出去,也一樣。
 *         很多列一起看密度(同一段,BL-1333):一千列整頁只有一個看密度的觀察,全部拿掉就停、再放回來又有;叫的途中重新掛上的不再叫一次、一個出錯不連累後面的。
 *         門檻附近(同一段,BL-1335):分頁 menu / scroll / none × 尾端沒有 / 一直在 / 放不下就不畫、膠囊 menu / scroll,同一個寬不管變窄、變寬、重新掛上都是同一個樣子,停住後不再動。
 *         藏起來再切回來(同一段,2026-12-26):分頁列尾端、列尾、面板標題、整頁框架、工具列的身分(role),真正畫出來的第一格就跟停下後一樣、沿用同一批元素;
 *         藏著時換了寬度、一開始就藏著也一樣(箭頭、選單鈕、輪播、月曆由 pagination-narrow-ladder 的 P17 判)。
 *         標籤列跟別的東西排在一起(同一段):跟標題同一排、靠右、置中、直排靠一側,三種 layout、單獨的與一排按鈕型標籤都不凸出外層;捲動、選單兩種照樣捲得動。分頁(捲動、選單)、麵包屑同一套;不會捲的分頁(預設)維持全部分頁的寬:標題還能縮就不凸出,不蓋到右邊的鈕。
 *         側欄群組標題(同一段):長的截成一行、滑過出全文,短的不出;可收合與不可收合同一種。
 *   保證: 水平溢出的那一排(Chip scroll / menu、Tabs scroll / menu、FileViewer 縮圖列)「選到就露出來」——
 *         horizontal-overflow.spec.md「選到就露出來」對齊 B(user 2026-11-11「都先B」):四種輸入
 *         (滑鼠點半露的項目、方向鍵、⌄ 選單選取、縮放視窗 / 容器變窄)之後,使用者剛動到的那一項
 *         (點的 / 鍵盤焦點 / 選單選的 / 上一次揭露的)完整可讀(不在淡出區、不被箭頭蓋住),而且中心在捲動容器可視寬中心 ±2px;
 *         只有「置中需要捲到 < 0 或 > 最大捲動量」時才接受夾在那一端(另判:項目要落在那一端的半邊、仍完整可讀)。
 *         「什麼時候量」看因果、不數影格(2026-11-14 換掉「scrollLeft 連續 12 格不變」—— 那在 headless 下就是固定約 0.2 秒,
 *         而「捲過不搶回」這種格的正確結果是**沒有捲**,拿一段時間沒看到捲動當「沒捲」正是 M37 第八種形狀):
 *         開頁前裝「揭露探針」記下產品對捲動容器的每一次 scrollTo(產品只透過它捲,horizontal-overflow.spec.md「只捲這個容器」);
 *         每次動作之後 (a) 等我們自己掛在同一個捲動容器上的觀察器 / 監聽也收到這次觸發(選中屬性 / 新項目、容器尺寸、鍵盤焦點)
 *         → (b) 再過一個影格(產品的揭露在同一批觀察器回呼 / 同一次事件派發裡**同步**呼叫 scrollTo,這時一定呼叫完了)
 *         → (c) 這段時間產品沒呼叫 = 它決定不捲,立刻量 → (d) 有呼叫就等 scrollLeft 到它最後一次傳的位置(目標讀產品自己傳的值,
 *         閘不重寫公式;量到的對不對仍由 judge 判)→ (e) 那次呼叫真的會動到位置,再等一個比動作前新的 scrollend(smooth 的 scrollend 比位置晚到)
 *         → 等遮罩 / 箭頭 / ⌄ 跟上捲動位置、連續兩次讀值之間沒有新的尺寸通知或產品呼叫。
 *         夾具那一段(A7 ②,2026-11-14;量的是夾具頁 scripts/test-fixtures/overflow-reveal/fixture.tsx,不是 story:每一項寬度寫死、
 *         元件行為是這次 checkout 的原始碼)五排 × 六種格,共 28 格:M1 掛載時選在中間 → 置中;M2 掛載時選最後一項 → 夾在終點、完整可讀;
 *         N 新出現的已選項目(同一次狀態更新就是選中)→ 置中;U1 滾輪捲過 → 容器變窄 → 位置不動(不搶回);U2 箭頭翻頁捲過 → 同 U1(只有三排有箭頭);
 *         U3 捲過之後再選一項 → 容器變窄 → 照樣置中。這幾格守的是規格觸發表裡【AI 推導】的那幾句(規格自己標的;user 2026-11-11 定的只有
 *         「都先B」= 一律置中、兩端夾住),不是 user 的決定 —— user 之後若對「捲過不搶回」有不同答案,U1 / U2 的期望要翻面。
 *   紅: 任一格(元件 × 輸入 × 步驟)中心偏離 > 2px 且不是合法夾住(off-center)/ 項目被淡出或箭頭遮住(unreadable)
 *       → 指名哪一排、哪種輸入、哪一項、偏多少並 exit 1。夾具格:M1 / N / U3 沒置中、M2 沒夾在終點、U1 / U2 位置被拉回(產品有呼叫 scrollTo)→ exit 1。
 *       拿掉 primitive 的呼叫(selftest:每種輸入動作前一刻讓揭露探針把產品對捲動容器的 scrollTo 吞掉 = useRevealSelected 不作用)→ 每一排每種輸入都必須紅;
 *       2026-11-11 修前建置(`--selftest --control-static=<修前建置>`)直接點半露的 Chip / Tab、Tabs scroll 方向鍵、縮放視窗必紅。
 *       夾具三種破法(selftest;每一格被哪一種打紅、其餘破法下必須綠,比的是「紅的集合 = 期望」,破法打到 0 次 = 對照組不成立):
 *       swallow(吞掉 scrollTo)→ 只紅 M1 / M2 / N / U3;no-mutation(產品觀察器什麼都不看)→ 只紅 N / U3;
 *       mute-user-scroll(滾輪 / 箭頭翻頁訊號到不了產品 = 1df095f1 之前沒有旗標)→ 只紅 U1 / U2。
 *       「觸發晚到」兩面(selftest):第 30 個影格才按新增 —— 舊判準(連續 12 格不動,與排點擊寫在同一次頁面函式)回來時項目數必須還沒變,
 *       新判準回來時多 1 項而且新項目置中;缺一面就紅。
 *       產品要求的位置整體少 40px、照常捲到位(selftest 對照組 bias;2026-11-14 審查 A 的 b05)→ Chip menu 四種輸入都必須紅,
 *       而且結論必須是產品紅(exit 1),不是儀器失效 —— 「量到了而且錯」不得被說成「沒量到」。
 *       經符號連結叫自己、給不存在的建置(selftest)→ 必須以缺建置標記 + 結束碼 2 結束(「是不是被直接執行」比真實路徑,lib/direct-run.mjs)。
 *       零格量測 / 某種輸入一格「非夾住」的量測都沒有(數的是沒被兩端夾住的格 = needsCentring,不看量到的對不對)/ 點擊找不到半露的項目 /
 *       選單找不到觸發鈕 / 動作沒有造成預期的觸發 /
 *       產品要求的位置上限內沒到 / 到位卻等不到 scrollend / 遮罩箭頭 ⌄ 沒跟上捲動位置 / 夾具打包失敗 / 夾具幾何分不出「捲對了」與「沒捲」/
 *       使用者的捲動沒發生(沒有 scroll、等不到 scrollend、捲不到 24px、wheel / 箭頭翻頁訊號沒送到這一排)/ 位置變了但產品沒呼叫 /
 *       需要置中的夾具格全部 0 次 scrollTo(產品換了捲動方式)= 儀器失效(印 INSTRUMENT-FAIL、exit 2),不當綠燈、也不指控產品。
 *       結論的先後(純函式 overflowRunVerdict,主跑與 selftest 判定表共用):量到任何一格產品紅 → exit 1,儀器地板沒過的條目照印、不帶機讀標記;
 *       沒有產品紅才看地板 → exit 2。(中途丟出的儀器失效 —— story 開不起來、探針等不到 —— 照舊直接 exit 2,那時什麼都還沒判。)
 *   綠: 現況建置全部格子置中或合法夾住且完整可讀、夾具 28 格全綠;同一份 storybook-static 重複跑結果恆等(輸入順序固定、等的是觸發與產品要求的位置,不數影格)。
 *   量法: 判定抽成純函式 `judge`(幾何 → 結果)與 `maskObstruction`(遮罩字串 → 兩側被淡出的寬度),selftest 判定表兩面;
 *         遮擋寬度從捲動容器實際的 mask-image 讀(不抄 primitive 的常數),箭頭用真實按鈕的 getBoundingClientRect。
 *   中文字型(BL-276,2026-12-06):展示 story 的外框是寫死的寬度,項目多寬看分頁字用什麼字型排。2026-11-12 當時 CI runner 沒有中文字型,
 *         Tabs 的 8 個頁籤整排塞得進 320px 外框:9126e95b 那一輪 Tabs scroll 的「點擊 / 方向鍵」全是夾住(什麼都沒驗到卻印 ✓),
 *         Tabs menu 則在「選單」那步找不到半露的項目而紅。那時這支閘自己補:天然排版不夠就把可視寬撐 / 切成自備幾何,selftest 另把可視寬撐成
 *         「整排塞得下 / 只切到最後一項」重現 CI。現在 CI 裝了寫死版本的中文字型(scripts/gates/static/ci-install-cjk-font.mjs),這些拿掉:
 *         每次掃描先呼叫共用的 probeCjkFont(scripts/lib/cjk-font-probe.mjs)確認分頁字用真的中文字型排;
 *         歸零後天然排版沒有「不是最後一項、又沒有完整可讀」的項目 = 儀器失效(story 的外框或項目改了),不再自己撐寬。
 *   自備幾何要讓每一步都有鑑別力(2026-11-12 第二次): c55c3786 在 CI runner 上自備幾何切在 136px、滑鼠點到的那一項太靠起點,
 *         縮放那一格怎麼改寬度都只能夾在起點 —— 主量測照樣綠,但「拿掉 primitive」的對照組那兩格也綠(沒捲與捲對了落進同一個判定),
 *         selftest 因此紅。現在 `overflowPlan` 挑寬度時就保證:預計點到的那一項置中後離兩端各 ≥ 8px、縮放切得出「改完仍然置中」的寬度;
 *         `resizePlan` 切不出來就回 null(不再退而回一個只能夾住的寬度)。天然排版下縮放切不出來 → 這一排改用自備幾何整圈重量;
 *         還是切不出來 = 儀器失效(這一段跟字型無關,照留)。
 *
 * Run: node scripts/gates/browser/overflow-reveal-selected-invariant.mjs [--static=<dir>] [--dump=<檔>] [--selftest [--shard=<k>/<n>] [--control-static=<修前建置>]]
 *      --shard(CI matrix 用,只跟 --selftest 一起):原始碼段的突變照要量幾秒分到各片,現行原始碼那一趟與靜態覆蓋在第 0 片(ds-source-rows.mjs);
 *      storybook 那一段的對照組整段在最後一片 —— 第 0 片在 CI 還要跑本體。
 *      --dump:主跑把每一格寫成 JSON —— story 那一段「排 / 輸入 / 步驟 / 項目 / 判定 / 偏移」、夾具那一段「排 / 格 / 判定 / 偏移 / 產品呼叫次數」
 *      (工程比對用:換量法前後、本機對 CI)。
 * 結束碼:0 綠 / 1 紅 / 2 儀器失效(一律同時印 INSTRUMENT-FAIL 標記;lib/gate-selftest-meta.mjs 看標記不看結束碼)。
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, requireStorybookBuild,
  StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { GEOMETRY_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { isDirectRun, missingBuildViaSymlinkControl } from '../../lib/direct-run.mjs'
import { InstrumentError, replaceOnce, shardFromArgs, WAIT_CAP_MS } from '../../lib/ds-source-harness.mjs'
import { motionRows, runSourceRows, traceMove } from '../../lib/ds-source-rows.mjs'
import { FixtureInstrumentError, startStorybookCssFixture } from '../../lib/storybook-css-fixture.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const ARGS = process.argv.slice(2)
const arg = (name) => { const hit = ARGS.find((a) => a.startsWith(`${name}=`)); return hit ? hit.slice(name.length + 1) : null }
const STATIC = path.resolve(arg('--static') ?? path.join(REPO, 'storybook-static'))
const CONTROL_STATIC = arg('--control-static') ? path.resolve(arg('--control-static')) : null
const SOURCES = [
  'packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.tsx',
  'packages/design-system/src/hooks/use-overflow-items.ts',
  'packages/design-system/src/components/Chip/chip.tsx',
  'packages/design-system/src/components/Tabs/tabs.tsx',
  // ⌄ 與尾端插槽(2026-11-29 從 tabs.tsx 拆出):menu 模式的 ⌄ 選單在這一檔
  'packages/design-system/src/components/Tabs/tabs-trailing.tsx',
  'packages/design-system/src/components/FileViewer/file-viewer.tsx',
  'packages/design-system/src/components/Chip/chip.principles.stories.tsx',
  'packages/design-system/src/components/Tabs/tabs.stories.tsx',
  'packages/design-system/src/components/FileViewer/file-viewer.stories.tsx',
  // 夾具那一段另外用到的元件:夾具量到的是「這次 checkout 的元件原始碼 + 那一份建置的 CSS」,元件比建置新 = 兩半對不上
  'packages/design-system/src/components/Button/button.tsx',
  'packages/design-system/src/components/Tooltip',
  'packages/design-system/src/components/DropdownMenu',
]
// 中心偏離容許值 = horizontal-overflow.spec.md「閘」句的「容器中心 ±2px」(唯一一份規範數字)。原名 TOLERANCE 與
// switch-thumb-ring-invariant.mjs 的 TOLERANCE = 8 撞名被 named-constant-drift 抓到 —— 那支的 8 是截圖每通道色差(/255),
// 與這裡的像素距離無關、不是同一個值的兩份,改名分開(2026-11-12)。
// @value-source: packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md 「剛動到的那一項中心在容器中心 ±2px」
const CENTER_TOLERANCE_PX = 2
// 兩側遮擋最寬的估值(scroll 模式:箭頭實際寬 lg 32 + 淡出 16;md 箭頭 28 → 44)。只用在「還沒量之前」要先估的兩處 —— 找右側半露的項目、
// 自備幾何的可視寬下限;判定用的遮擋寬度一律從實際的 mask-image 讀(maskObstruction),不用這個數字。
// @value-source: packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md 「md 44px、lg 48px」
const WIDEST_OBSTRUCTION_PX = 48
// menu 模式右側淡出的寬度:項目右緣超過「可視寬 − 這個值」= 沒有完整可讀
// @value-source: packages/design-system/src/patterns/horizontal-overflow/horizontal-overflow.spec.md 「menu 模式 16px」
const MENU_FADE_PX = 16
// 「不是兩端夾住」的餘量:置中所需的 scrollLeft 離兩端至少這麼遠,這一格才算量到「真的在中心」。
// 必須 > CENTER_TOLERANCE_PX:這樣拿掉 primitive(scrollLeft 留在 0)時,項目中心離容器中心至少這麼遠 → 對照組必紅。
// 餘量 ≤ 容許值的話「沒捲」與「捲對了」會落進同一個判定(c55c3786 在 CI runner 上兩格縮放對照組沒紅的根因,見 resizePlan)。
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「取它的 4 倍 = 8px(倍數是 AI 推導)」
const CLAMP_MARGIN_PX = 8
// 縮放那一格:可視寬至少要變這麼多才算「寬度真的變了」(比這少 = 視窗縮放沒碰到捲動容器,或自己改的寬度沒生效)
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「至少變 16px 才算真的變了(位置是 AI 推導)」
const RESIZE_MIN_DELTA_PX = 16
// 自備幾何挑寬度時「右側半露的是哪一項」不能卡在邊界上:改寬度的實際結果容許 ±1px(setVisibleWidth),邊界多留這麼多才不會換人
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「改寬度的結果容許差 1px,邊界要留得比它大,取下一個整數 2px」
const PICK_STABILITY_PX = 2
// 揭露探針的上限(只是「等不到」的天花板,綠的路徑都是條件成立就回;design-horizontal-scroll.md 5.4):
// 動作之後等觸發送達;觸發送達之後等產品要求的位置 / scrollend / 遮罩箭頭跟上
const REVEAL_TRIGGER_CAP_MS = WAIT_CAP_MS
const REVEAL_ARRIVE_CAP_MS = WAIT_CAP_MS
// selftest 對照組 bias:產品要求的揭露位置整體少這麼多(審查 A 2026-11-14 b05 用的 40)。要遠大於 CENTER_TOLERANCE_PX 與
// CLAMP_MARGIN_PX,偏完的格才一定判 off-center / unreadable,不會落回容差內
// @value-role: control-injection — selftest 對照組把揭露位置整體少這麼多,要遠大於容差才一定判紅
const REVEAL_BIAS_PX = 40

// ── 受測的五排 ─────────────────────────────────────────────────────────────
// scroller = 頁面上第幾個 [data-overflow-scroller];item = 項目選擇器(修前建置也認得,對照組才量得到);
// menu = ⌄ 觸發鈕 aria-label 開頭(沒有 = 這一排沒有選單);keyTarget = 方向鍵之後要揭露的是誰(焦點 / aria-current);
// attr = 選中寫在項目的哪個屬性(= 產品 useRevealSelected 的 selectedAttribute;揭露探針的觀察器看它);arrows = 這一排有左右箭頭
export const STRIPS = Object.freeze([
  { key: 'chip-scroll', label: 'Chip layout="scroll"', story: 'design-system-components-chip-設計原則--layout-rule', scroller: 0, item: 'button[data-state]', attr: 'data-state', arrows: true, menu: null, keyTarget: 'focus', viewport: { width: 1280, height: 900 }, narrowTo: 400 },
  { key: 'chip-menu', label: 'Chip layout="menu"', story: 'design-system-components-chip-設計原則--layout-rule', scroller: 1, item: 'button[data-state]', attr: 'data-state', arrows: false, menu: '選項選單', keyTarget: 'focus', viewport: { width: 1280, height: 900 }, narrowTo: 400 },
  { key: 'tabs-scroll', label: 'Tabs overflow="scroll"', story: 'design-system-components-tabs-展示--overflow-scroll', scroller: 0, item: '[role="tab"]', attr: 'aria-selected', arrows: true, menu: null, keyTarget: 'focus', viewport: { width: 1280, height: 900 }, narrowTo: 300 },
  { key: 'tabs-menu', label: 'Tabs overflow="menu"', story: 'design-system-components-tabs-展示--overflow-menu', scroller: 0, item: '[role="tab"]', attr: 'aria-selected', arrows: false, menu: '頁籤選單', keyTarget: 'focus', viewport: { width: 1280, height: 900 }, narrowTo: 300 },
  { key: 'filmstrip', label: 'FileViewer 縮圖列', story: 'design-system-components-fileviewer-展示--event-photos-collection', scroller: 0, item: '[data-thumb-index]', attr: 'aria-current', arrows: true, menu: null, keyTarget: 'current', viewport: { width: 390, height: 800 }, narrowTo: 330, open: '檢視活動相集' },
])
export const INPUTS = Object.freeze(['click', 'keys', 'menu', 'resize'])

// ── 純函式:遮罩字串 → 兩側被淡出的寬度(px)──────────────────────────────
// 認 buildFadeMask 的形狀,也認瀏覽器序列化後的形狀(black ↔ rgb(0, 0, 0)、transparent ↔ rgba(0, 0, 0, 0))。
// 左側遮擋 = 第一個不透明色標的位置(若第一個色標不是不透明);右側同理從尾端算。沒有遮罩 = 0。
export function maskObstruction(mask, width) {
  if (!mask || mask === 'none') return { left: 0, right: 0 }
  const re = /(transparent|black|rgba?\([^)]*\))\s+(calc\(\s*100%\s*-\s*[\d.]+px\s*\)|[\d.]+(?:px|%))/g
  const stops = []
  let m
  while ((m = re.exec(mask))) {
    const color = m[1].replace(/\s+/g, '')
    const opaque = color === 'black' || color === 'rgb(0,0,0)' || /^rgba\(0,0,0,1(\.0+)?\)$/.test(color)
    const pos = m[2]
    const px = pos.startsWith('calc') ? width - parseFloat(pos.replace(/^calc\(\s*100%\s*-\s*/, '')) : pos.endsWith('%') ? (parseFloat(pos) * width) / 100 : parseFloat(pos)
    stops.push({ opaque, px })
  }
  if (stops.length === 0) return { left: 0, right: 0, unparsed: true }
  const firstOpaque = stops.find((s) => s.opaque)
  const lastOpaque = [...stops].reverse().find((s) => s.opaque)
  return {
    left: stops[0].opaque || !firstOpaque ? 0 : firstOpaque.px,
    right: stops[stops.length - 1].opaque || !lastOpaque ? 0 : width - lastOpaque.px,
  }
}

// ── 純函式:某一項要「置中、而且不是兩端夾住」,可視寬可以落在哪個範圍 ────────────────────
// g = { itemWidth, itemCentre(內容座標 = 含 scrollLeft), content(scrollWidth) }
// 下限:放得下那一項加兩側最寬遮擋(置中時完整可讀)。
// 上限:置中所需的 scrollLeft = itemCentre − W/2 離起點、終點各 ≥ CLAMP_MARGIN_PX。沒有這樣的寬度 → null。
// 為什麼上限重要:在這個範圍裡,就算完全沒捲(scrollLeft 0),那一項的中心也離容器中心 ≥ CLAMP_MARGIN_PX、
// 而且不算起點夾住(它在右半邊)—— 所以「有捲到中心」與「沒捲」一定判成不同結果,對照組才紅得起來。
export function centringWindow(g) {
  const lo = Math.ceil(g.itemWidth + 2 * WIDEST_OBSTRUCTION_PX + 8)
  const hi = Math.floor(2 * Math.min(g.itemCentre - CLAMP_MARGIN_PX, g.content - g.itemCentre - CLAMP_MARGIN_PX))
  return lo <= hi ? { lo, hi } : null
}

// ── 純函式:視窗縮放碰不到捲動容器時,可視寬該改成多少 ───────────────────────────
// g = { width(目前可視寬), itemWidth / itemCentre(剛點的那一項), content(scrollWidth) }
// 只回「改完之後那一項仍然置中、不是夾住」的寬度(centringWindow 裡),而且跟現在差 ≥ RESIZE_MIN_DELTA_PX:
// 依序試 縮 64 / 放寬 64 / 縮 32 / 放寬 32,都不在範圍裡再試範圍的兩個端點(離現在近的先)。沒有 → null。
// 2026-11-12 之前沒有的話會退而回一個「只能夾在端點」的寬度 —— 那一格對「有沒有捲」沒有鑑別力:CI runner 的字比較窄,
// Tabs 兩排自備幾何切到 136px、點到第 3 項(中心 80),縮放只能夾在起點 → 拿掉 primitive 那一格照樣綠(c55c3786 selftest 紅的兩行)。
// 現在沒有就是沒有,呼叫端改用自備幾何重切(overflowPlan force),還是沒有才當儀器失效。
export function resizePlan(g) {
  const win = centringWindow(g)
  if (!win) return null
  const far = (w) => Math.abs(w - g.width) >= RESIZE_MIN_DELTA_PX
  const stepped = [g.width - 64, g.width + 64, g.width - 32, g.width + 32].map(Math.round).find((w) => w >= win.lo && w <= win.hi)
  if (stepped != null) return { width: stepped }
  const edge = [win.lo, win.hi].filter(far).sort((x, y) => Math.abs(x - g.width) - Math.abs(y - g.width))[0]
  return edge != null ? { width: edge } : null
}

// ── 純函式:歸零時這一排的幾何夠不夠驗;不夠 → 該把可視寬調成多少 ─────────────────
// list = listInPage 的結果(每一項相對捲動容器左緣的 left / right,scW = 可視寬),必須在 scrollLeft 0 時量。
// 夠 = 有一個「不是最後一項」的項目沒有完整可讀(右緣超過可視寬 − 淡出寬:伸進淡出區或被切掉)。force = 不管夠不夠都自己切。
// 不夠 → 可視寬的範圍 [最寬的項目 + 兩側最寬遮擋 + 8, 倒數第二項的右緣 + 8]:
//   下限保證任何一項置中時放得進可讀區;上限保證倒數第二項仍然沒有完整可讀。下限 > 上限 = 這一排太短,切不出來。
// 在範圍裡從「中間那一項的中心」往兩邊找,取第一個讓後面每一步都量得到「真的置中」的寬度(anchor = 預計會被點到的那一項):
//   (1) 滑鼠會點到的那一項(第一個右緣超過 可視寬 − 最寬遮擋 的)不卡在邊界上、有點得到的部分、不是最後一項;
//   (2) 點它之後置中所需的 scrollLeft 離兩端各 ≥ CLAMP_MARGIN_PX;
//   (3) 承上縮放切得出寬度(resizePlan 不是 null;改寬度的實際結果容許 ±1px,所以這個寬度與左右各 1px 都要切得出);
//   (4) ⌄ 選單會選的那一項(第一個右緣超過 可視寬 − 淡出寬 的)置中時不會夾在終點。
// 四條都滿足的沒有 → 退而取滿足 (1)–(3) 的;還是沒有 → 回中間那一項的中心、anchor = null(縮放那一格由呼叫端判儀器失效)。
export function overflowPlan(list, { force = false } = {}) {
  const n = list?.length ?? 0
  if (n === 0) return { enough: false, target: null, why: '量不到任何項目' }
  const scW = list[0].scW
  if (!force && list.some((it, i) => i < n - 1 && it.right > scW - MENU_FADE_PX)) return { enough: true }
  if (n < 3) return { enough: false, target: null, why: `只有 ${n} 項,沒有「中間那一項」可以切` }
  const centre = (it) => (it.left + it.right) / 2
  const mid = (list[0].left + list[n - 1].right) / 2
  let m = 1
  for (let i = 2; i <= n - 2; i += 1) if (Math.abs(centre(list[i]) - mid) < Math.abs(centre(list[m]) - mid)) m = i
  const widest = Math.max(...list.map((it) => it.right - it.left))
  const lo = Math.ceil(widest + 2 * WIDEST_OBSTRUCTION_PX + 8)
  const hi = Math.floor(list[n - 2].right + 8)
  if (lo > hi) return { enough: false, target: null, why: `這一排太短:最寬的項目 ${widest.toFixed(1)}px 加兩側遮擋至少要 ${lo}px 可視寬,但倒數第二項的右緣只到 ${list[n - 2].right.toFixed(1)}px` }
  const preferred = Math.min(hi, Math.max(lo, Math.round(centre(list[m]))))
  const content = list[n - 1].right
  const S = PICK_STABILITY_PX
  const anchorAt = (W, withMenu) => {
    const edge = W - WIDEST_OBSTRUCTION_PX
    const p = list.findIndex((it) => it.right > edge - S)
    if (p < 0 || p >= n - 1) return -1
    const it = list[p]
    if (!(it.left < edge - S && it.right > edge + S)) return -1
    const want = centre(it) - W / 2
    if (want < CLAMP_MARGIN_PX || want > content - W - CLAMP_MARGIN_PX) return -1
    if (![W - 1, W, W + 1].every((w) => resizePlan({ width: w, itemWidth: it.right - it.left, itemCentre: centre(it), content }))) return -1
    if (withMenu) {
      const q = list.findIndex((x, i) => i < n - 1 && x.right > W - MENU_FADE_PX)
      if (q < 0 || centre(list[q]) - W / 2 > content - W - CLAMP_MARGIN_PX) return -1
    }
    return p
  }
  for (const withMenu of [true, false]) {
    for (let d = 0; d <= hi - lo; d += 1) {
      for (const W of d === 0 ? [preferred] : [preferred - d, preferred + d]) {
        if (W < lo || W > hi) continue
        const p = anchorAt(W, withMenu)
        if (p >= 0) return { enough: false, target: W, middle: m, anchor: p }
      }
    }
  }
  return { enough: false, target: preferred, middle: m, anchor: null }
}

// ── 純函式:一格量測 → 判定 ─────────────────────────────────────────────────
// g = { left, right(項目相對捲動容器可視區左緣), width(可視寬), scrollLeft, maxScroll, obstruction:{left,right}, arrowOverlap }
export function judge(g, where = '') {
  const center = (g.left + g.right) / 2
  const offset = Math.round((center - g.width / 2) * 10) / 10
  const readable = g.left >= g.obstruction.left - 0.5 && g.right <= g.width - g.obstruction.right + 0.5 && !g.arrowOverlap
  const clampedStart = g.scrollLeft <= 1 && offset < 0
  const clampedEnd = g.scrollLeft >= g.maxScroll - 1 && offset > 0
  const centered = Math.abs(offset) <= CENTER_TOLERANCE_PX
  const how = centered ? 'centered' : clampedStart ? 'clamped-start' : clampedEnd ? 'clamped-end' : 'off-center'
  if (!readable) {
    const why = g.arrowOverlap ? '被箭頭蓋住' : `落在淡出區(項目 ${g.left.toFixed(1)}..${g.right.toFixed(1)},可讀區 ${g.obstruction.left.toFixed(1)}..${(g.width - g.obstruction.right).toFixed(1)})`
    return { ok: false, how, kind: 'unreadable', offset, text: `${where}:選到的項目沒有完整可讀 —— ${why}` }
  }
  if (how === 'off-center') return { ok: false, how, kind: 'off-center', offset, text: `${where}:選到的項目中心偏離容器中心 ${offset}px(> ±${CENTER_TOLERANCE_PX};scrollLeft ${g.scrollLeft.toFixed(1)} / 最大 ${g.maxScroll},不是兩端夾住)` }
  return { ok: true, how, offset, text: `${where}:${how} ${offset}px` }
}

// ── 純函式:這一格算不算「需要置中」的量測(儀器地板數的就是它)──────────────────────
// = 沒被兩端夾住(judge 的 how 是 centered 或 off-center),**不看 ok**:地板要回答的是「置中這條有沒有被量到」,不是「量到的對不對」。
// 2026-11-14 審查 A:原本數「判成 centered 而且 ok」的格 —— 產品把揭露位置整體算錯時,需要置中的格全部變成 off-center,
// 這個數字歸零、整支以儀器失效結束,同一次量到的產品紅一行都沒印(量到了而且錯,被說成沒量到;M37:拿結果當幾何的代理)。
export const needsCentring = (res) => res.how === 'centered' || res.how === 'off-center'

// ── 純函式:產品要求的位置到了沒 ─────────────────────────────────────────────
// left = 產品最後一次傳給 scrollTo 的值(瀏覽器會夾在 0..最大);差 < 1px 算到。
// **這一份原始碼同時送進頁面**(揭露探針的 d 步,evalWith 序列化傳入)—— 判定表與頁面端是同一段文字,不得引用外部變數。
export function revealArrived({ scrollLeft, max, left }) {
  const target = Math.min(Math.max(0, max), Math.max(0, Number(left)))
  return Math.abs(scrollLeft - target) < 1
}

// ── 純函式:遮罩 / 箭頭 / ⌄ 跟上目前的捲動位置了沒 ──────────────────────────────
// judge 的「完整可讀」讀容器上的遮罩與箭頭,它們是 React 收到 scroll / 尺寸通知之後重畫才更新的 —— 量之前要等它們跟上。
// 門檻與 hooks/use-overflow-items.ts useScrollEdges 同一組(可捲 = scrollWidth > clientWidth + 1;起點 = scrollLeft ≤ 0;
// 終點 = scrollLeft ≥ 最大 − 1);在這裡只當「等待條件」,對不上只會變成儀器失效(等不到),不會變假綠。
// s = edgeStateInPage 的回傳;strip.arrows = 這一排有左右箭頭。另看「產品最後一次要求的位置到了沒」(吞掉 scrollTo 的對照組不看)。
export function edgesConsistent(s, { arrows = false } = {}) {
  const o = maskObstruction(s.mask, s.width)
  if (o.unparsed) return { ok: false, why: `讀不懂遮罩 ${s.mask}` }
  const canScroll = s.maxScroll > 1
  const wantLeft = canScroll && s.scrollLeft > 0
  const wantRight = canScroll && s.scrollLeft < s.maxScroll - 1
  const problems = []
  if ((o.left > 0) !== wantLeft) problems.push(`左側淡出 ${o.left}px,捲動位置 ${s.scrollLeft} 應${wantLeft ? '有' : '無'}`)
  if ((o.right > 0) !== wantRight) problems.push(`右側淡出 ${o.right}px,捲動位置 ${s.scrollLeft} / 最大 ${s.maxScroll} 應${wantRight ? '有' : '無'}`)
  if (arrows && (s.arrows.left !== wantLeft || s.arrows.right !== wantRight)) problems.push(`箭頭 左${s.arrows.left ? '有' : '無'} / 右${s.arrows.right ? '有' : '無'},應 左${wantLeft ? '有' : '無'} / 右${wantRight ? '有' : '無'}`)
  if (s.menu !== null && s.menu !== canScroll) problems.push(`⌄ ${s.menu ? '有' : '無'},可捲 ${canScroll ? '是' : '否'}`)
  if (s.lastLeft !== null && !s.swallow && !revealArrived({ scrollLeft: s.scrollLeft, max: s.maxScroll, left: s.lastLeft })) problems.push(`產品要求捲到 ${s.lastLeft},目前 ${s.scrollLeft}`)
  return { ok: problems.length === 0, why: problems.join('、') }
}

// ── 頁面端:量指定項目(以原始碼序列化傳進頁面:不得引用外部變數)────────────
const measureInPage = ([scIndex, itemSel, targetIndex]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc) return null
  const items = [...sc.querySelectorAll(itemSel)]
  const el = items[targetIndex]
  if (!el) return null
  const s = sc.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const left = r.left - s.left - sc.clientLeft
  const arrows = [...(sc.parentElement?.querySelectorAll('[data-overflow-arrow] button') ?? [])].map((b) => b.getBoundingClientRect())
  const arrowOverlap = arrows.some((a) => Math.min(a.right, r.right) - Math.max(a.left, r.left) > 0.5 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 0.5)
  return {
    // aria-label 優先(縮圖列的縮圖:圖片版沒有文字、檔案圖示版的文字只有副檔名;Chip / Tab 沒有 aria-label,照舊讀文字)
    label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24),
    left, right: left + r.width, width: sc.clientWidth, scrollLeft: sc.scrollLeft, maxScroll: sc.scrollWidth - sc.clientWidth,
    // 讀瀏覽器算好的值:元素上寫的字串含 var(--field-height-sm) / calc()(箭頭寬跟著密度,2026-12-17),算好的值已換成 px
    mask: ((c) => (c.maskImage && c.maskImage !== 'none' ? c.maskImage : c.webkitMaskImage) || 'none')(getComputedStyle(sc)),
    arrowOverlap,
  }
}

// 每一項的可見比例(找「右側半露」的那一項用)
const listInPage = ([scIndex, itemSel]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc) return null
  const s = sc.getBoundingClientRect()
  return [...sc.querySelectorAll(itemSel)].map((el) => {
    const r = el.getBoundingClientRect()
    const vis = Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left))
    return { ratio: vis / r.width, left: r.left - s.left, right: r.right - s.left, scW: s.width, label: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) }
  })
}

// 把捲動容器的可視寬往 targetW 推一步:改它父層(flex 外殼)的寬度,差多少補多少。
// ⌄ 觸發鈕只在有溢出時才渲染,出現 / 消失會吃掉一段寬度 → 呼叫端等遮罩 / ⌄ 跟上之後再量、沒到位就再推一步。
// 回傳推之前 / 推完當下的寬度(讀 getBoundingClientRect 會強制排版:寬度真的變了,我們的 ResizeObserver 才會收到通知)
const nudgeScrollerWidthInPage = ([scIndex, targetW]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  // 分頁列 = 同時裝著捲動區與 ⌄ 的那一列(選單模式的捲動區外面還有一層);膠囊列 = 上一層
  const host = sc?.closest('[data-tabs-inset]') ?? sc?.parentElement
  if (!sc || !host) return null
  const now = sc.getBoundingClientRect().width
  const hostW = host.getBoundingClientRect().width
  host.style.maxWidth = 'none'
  host.style.flex = '0 0 auto' // 父層若是橫向 flex,寫死的寬度會被壓縮 / 撐開 → 鎖住
  host.style.width = `${Math.max(1, Math.round(hostW + (targetW - now)))}px`
  return { from: now, to: sc.getBoundingClientRect().width }
}
const scrollerWidthInPage = (scIndex) => document.querySelectorAll('[data-overflow-scroller]')[scIndex]?.getBoundingClientRect().width ?? null

// ── 揭露探針(頁面端;story 那一段與夾具那一段共用同一份)─────────────────────────────
// (1) 開頁前裝一次(page.addInitScript,整個分頁之後每一份文件都有):記下產品對捲動容器的每一次 scrollTo。
//     產品只透過 scroller.scrollTo 捲(horizontal-overflow.spec.md「只捲這個容器(scrollTo),不用 scrollIntoView」),
//     所以「產品要求捲到哪」直接讀它傳的 left,閘不重寫 computeRevealScrollLeft 的公式。
//     moves = 呼叫當下這一次會不會真的動到位置(判要不要等 scrollend 用;不看 scroll 事件 —— 瀏覽器把位置夾回範圍也會發 scroll、但沒有 scrollend)。
//     sabotage(對照組;網址參數 revealSabotage 或之後由閘直接改 window.__revealProbe.sabotage):
//       'swallow' = 產品對捲動容器的 scrollTo 變成不做事(= 拿掉 primitive 的作用;取代 2026-11-14 前的「換成空函式」,效果相同);
//       'bias' = 產品照常呼叫、也真的捲到它要求的位置,只是要求的位置整體少 probe.bias px(= 揭露公式算錯;閘在動作前一刻寫入)。
//         在「記錄」之前改:探針記到的、閘等到的都是算錯之後的位置 —— 跟真的公式錯一模一樣;
//       'no-mutation' / 'mute-user-scroll' 只能在掛載前決定(觀察器與監聽是掛載時建立的)→ 只走網址參數(夾具那一段用)。
//     sabotageHits = 破法實際打到幾次(打到 0 次 = 產品換了機制、破法不成立 → selftest 明確失敗,不默默當成「對照組綠」)。
//     userSignals = 送到捲動容器的「使用者自己捲」訊號數(滾輪 / 觸控 / 箭頭翻頁事件)。這個計數**先於**破法登記在 window 的捕獲階段,
//       所以破法擋掉的訊號照樣算到 —— U1 / U2 用它證明「這台機器真的送出了使用者的捲動」;沒送到 = 儀器失效,不指控產品。
const installRevealProbeInPage = () => {
  if (window.__revealProbe) return
  const sabotage = new URLSearchParams(window.location.search).get('revealSabotage') || ''
  const probe = { sabotage, calls: [], sabotageHits: 0, userSignals: 0, bias: 0 }
  window.__revealProbe = probe
  const nativeScrollTo = Element.prototype.scrollTo
  Element.prototype.scrollTo = function (...args) {
    if (this instanceof Element && this.hasAttribute('data-overflow-scroller')) {
      const objectForm = Boolean(args[0] && typeof args[0] === 'object')
      const o = objectForm ? args[0] : { left: args[0] }
      let left = Number(o.left)
      if (probe.sabotage === 'bias' && Number.isFinite(left)) {
        left -= probe.bias
        probe.sabotageHits += 1
        args = objectForm ? [{ ...args[0], left }] : [left, args.length > 1 ? args[1] : this.scrollTop]
      }
      const max = Math.max(0, this.scrollWidth - this.clientWidth)
      probe.calls.push({ el: this, left, moves: Math.abs(this.scrollLeft - Math.min(max, Math.max(0, left))) >= 1 })
      if (probe.sabotage === 'swallow') { probe.sabotageHits += 1; return undefined }
    }
    return nativeScrollTo.apply(this, args)
  }
  // 產品認的「使用者自己捲」訊號(horizontal-overflow.tsx useRevealSelected 的 wheel / touchstart / 箭頭翻頁事件監聽)。
  // 'ds-overflow-user-scroll' 是產品沒有 export 的事件名(OVERFLOW_USER_SCROLL_EVENT),這裡是第二個出現的地方:
  // 產品改名時 userSignals 收不到 → U2 判儀器失效;mute-user-scroll 也打不到 → selftest 的 U2「該紅沒紅」—— 會自己報出來,改這裡。
  const USER_SIGNALS = ['wheel', 'touchstart', 'ds-overflow-user-scroll']
  const inScroller = (e) => e.target instanceof Element && Boolean(e.target.closest('[data-overflow-scroller]'))
  for (const type of USER_SIGNALS) window.addEventListener(type, (e) => { if (inScroller(e)) probe.userSignals += 1 }, { capture: true, passive: true })
  if (sabotage === 'no-mutation') {
    // 只打 useRevealSelected 的那一個觀察器:它帶 childList + attributeFilter(產品 mo.observe);useScrollEdges 的沒有 attributeFilter,
    // 揭露探針自己的那一個另帶 attributeOldValue 當記號(armScrollerInPage)—— 兩個都不受影響
    const nativeObserve = MutationObserver.prototype.observe
    MutationObserver.prototype.observe = function (target, options) {
      const reveal = Boolean(options && options.childList && !options.attributeOldValue && Array.isArray(options.attributeFilter))
      if (reveal) { probe.sabotageHits += 1; return undefined }
      return nativeObserve.call(this, target, options)
    }
  }
  if (sabotage === 'mute-user-scroll') {
    // 訊號送不到產品(window 捕獲階段就停掉,產品掛在捲動容器上的監聽收不到);只擋傳遞、不取消預設行為 —— 滾輪照樣會捲
    for (const type of USER_SIGNALS) window.addEventListener(type, (e) => { if (inScroller(e)) { probe.sabotageHits += 1; e.stopImmediatePropagation() } }, { capture: true })
  }
}

// (2) 捲動容器出現之後,在它身上掛我們自己的觀察器與監聽(同一份文件只掛一次)。
//     產品的觀察器早在掛載時就建好;觀察器回呼在同一次畫面更新 / 同一個微任務檢查點全部送完、同一個元素上的事件監聽在同一次派發裡跑完 ——
//     所以「我們的也收到了」再過一個影格,產品對這次觸發該呼叫的 scrollTo 一定都呼叫完了,不管兩邊誰先建立。
const armScrollerInPage = ([scIndex, attrName]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc || !window.__revealProbe) return null
  if (!sc.__revealArm) {
    const arm = { resize: 0, mutation: 0, focus: 0, scroll: 0, seq: 0, lastScroll: 0, lastEnd: 0 }
    sc.__revealArm = arm
    new ResizeObserver(() => { arm.resize += 1 }).observe(sc)
    new MutationObserver((records) => { arm.mutation += records.length }).observe(sc, { attributes: true, attributeFilter: [attrName], attributeOldValue: true, subtree: true, childList: true })
    sc.addEventListener('focusin', () => { arm.focus += 1 })
    sc.addEventListener('scroll', () => { arm.scroll += 1; arm.seq += 1; arm.lastScroll = arm.seq })
    sc.addEventListener('scrollend', () => { arm.seq += 1; arm.lastEnd = arm.seq })
  }
  return true
}

// (3) 動作前的快照:各計數 + 產品對**這個**容器已經呼叫幾次
const revealMarkInPage = (scIndex) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  const arm = sc?.__revealArm
  if (!arm || !window.__revealProbe) return null
  const { resize, mutation, focus, scroll, lastScroll, lastEnd } = arm
  return { resize, mutation, focus, scroll, lastScroll, lastEnd, calls: window.__revealProbe.calls.filter((c) => c.el === sc).length, signals: window.__revealProbe.userSignals }
}
const UNARMED_MARK = Object.freeze({ resize: 0, mutation: 0, focus: 0, scroll: 0, lastScroll: 0, lastEnd: 0, calls: 0, signals: 0 })

// (4) 動作後:a 觸發送達(kinds 任一的計數比快照大)→ b 再過一個影格 → c 這段時間產品對這個容器沒呼叫 → 立刻回(它決定不捲);
//     吞掉 scrollTo 的對照組有呼叫就回(不等位置)→ d 等 scrollLeft 到產品最後一次要求的位置(arrived = revealArrived,序列化傳入)
//     → e drain 而且有任何一次呼叫真的會動到位置 → 等一個比**動作前快照**新的 scrollend(瞬間捲動的 scrollend 可能在開始等之前就到了,基準取動作之前)。
//     掛載那一次 drain = false:產品的瞬間捲動發生在我們掛監聽之前,它的 scrollend 收不到。
const awaitRevealInPage = ([scIndex, mark, kinds, triggerCapMs, arriveCapMs, drain], arrived) => new Promise((resolve) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  const arm = sc?.__revealArm
  const probe = window.__revealProbe
  if (!arm || !probe) return resolve({ ok: false, why: 'unarmed' })
  const t0 = performance.now()
  let fencedAt = null
  const tick = () => {
    const seen = kinds.some((k) => arm[k] > mark[k])
    if (!seen) {
      if (performance.now() - t0 > triggerCapMs) return resolve({ ok: false, why: 'no-trigger' })
      return requestAnimationFrame(tick)
    }
    if (fencedAt === null) { fencedAt = performance.now(); return requestAnimationFrame(tick) }
    const calls = probe.calls.filter((c) => c.el === sc).slice(mark.calls)
    const moved = calls.some((c) => c.moves)
    if (calls.length === 0 || probe.sabotage === 'swallow') return resolve({ ok: true, calls: calls.length, moved })
    const last = calls[calls.length - 1]
    const max = sc.scrollWidth - sc.clientWidth
    const there = arrived({ scrollLeft: sc.scrollLeft, max, left: last.left })
    const drained = !drain || !moved || arm.lastEnd > mark.lastEnd
    if (there && drained) return resolve({ ok: true, calls: calls.length, moved, target: last.left })
    if (performance.now() - fencedAt > arriveCapMs) return resolve({ ok: false, why: there ? 'no-scrollend' : 'not-arrived', target: last.left, scrollLeft: sc.scrollLeft, max, calls: calls.length })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})

// (5) 等遮罩 / 箭頭 / ⌄ 跟上:每次讀一份狀態(edgesConsistent 在 Node 判),中間隔整整一次畫面更新(兩個 rAF)
const edgeStateInPage = ([scIndex, menuLabel, sinceCalls]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  const probe = window.__revealProbe
  if (!sc || !probe) return null
  const host = sc.closest('[data-tabs-inset]') ?? sc.parentElement // 找法同 nudgeScrollerWidthInPage
  const calls = probe.calls.filter((c) => c.el === sc)
  return {
    scrollLeft: sc.scrollLeft, maxScroll: sc.scrollWidth - sc.clientWidth, width: sc.clientWidth,
    // 讀瀏覽器算好的值:元素上寫的字串含 var(--field-height-sm) / calc()(箭頭寬跟著密度,2026-12-17),算好的值已換成 px
    mask: ((c) => (c.maskImage && c.maskImage !== 'none' ? c.maskImage : c.webkitMaskImage) || 'none')(getComputedStyle(sc)),
    arrows: { left: Boolean(host?.querySelector('[data-overflow-arrow="left"]')), right: Boolean(host?.querySelector('[data-overflow-arrow="right"]')) },
    menu: menuLabel ? Boolean(host?.querySelector(`button[aria-label^="${menuLabel}"]`)) : null,
    calls: calls.length, lastLeft: calls.length > sinceCalls ? calls[calls.length - 1].left : null,
    swallow: probe.sabotage === 'swallow', resize: sc.__revealArm?.resize ?? null,
  }
}
const nextPaintInPage = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))

// 歸零:直接設 scrollLeft = 0(不是產品的 scrollTo,探針不記);真的動了就等它的 scrollend(免得晚到的那一個騙過後面的等待)
const zeroScrollInPage = ([scIndex, sinceEnd, capMs]) => new Promise((resolve) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  const arm = sc?.__revealArm
  if (!arm) return resolve({ ok: false, why: 'unarmed' })
  const from = sc.scrollLeft
  sc.scrollLeft = 0
  if (Math.abs(from - sc.scrollLeft) < 0.5) return resolve({ ok: true, moved: false })
  const t0 = performance.now()
  const tick = () => {
    if (arm.lastEnd > sinceEnd) return resolve({ ok: true, moved: true })
    if (performance.now() - t0 > capMs) return resolve({ ok: false, why: 'no-scrollend', from })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})

// (6) 檢視器進場(縮放 95% → 100%)期間量到的座標是縮放過的:等捲動容器的祖先上所有有限長度的動畫播完
const awaitScrollerAnimationsInPage = ([scIndex, capMs]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc) return Promise.resolve({ ok: false, why: 'no-scroller' })
  const running = document.getAnimations().filter((a) => {
    const end = a.effect?.getComputedTiming?.().endTime
    const target = a.effect?.target
    return Number.isFinite(end) && target instanceof Element && target.contains(sc) && a.playState !== 'finished'
  })
  const cap = new Promise((resolve) => setTimeout(() => resolve('cap'), capMs))
  return Promise.race([Promise.all(running.map((a) => a.finished.catch(() => null))).then(() => 'done'), cap])
    .then((how) => ({ ok: how === 'done', count: running.length }))
}

// (7) 使用者的捲動(滾輪 / 箭頭翻頁)沒有產品呼叫可讀:等這一排在快照之後有 scroll,而且最後一個 scroll 之後有 scrollend。
//     動作之前先用 awaitScrollQuietInPage 確認「之前每一段捲動都收到了 scrollend」,所以這裡不會被上一步晚到的 scrollend 騙。
const awaitUserScrollInPage = ([scIndex, mark, capMs]) => new Promise((resolve) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  const arm = sc?.__revealArm
  const probe = window.__revealProbe
  if (!arm || !probe) return resolve({ ok: false, why: 'unarmed' })
  const t0 = performance.now()
  const tick = () => {
    const signals = probe.userSignals - mark.signals
    if (arm.scroll > mark.scroll && arm.lastEnd > arm.lastScroll) return resolve({ ok: true, scrolls: arm.scroll - mark.scroll, signals, scrollLeft: sc.scrollLeft })
    if (performance.now() - t0 > capMs) return resolve({ ok: false, why: arm.scroll > mark.scroll ? 'no-scrollend' : 'no-scroll', signals })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
const awaitScrollQuietInPage = ([scIndex, capMs]) => new Promise((resolve) => {
  const arm = document.querySelectorAll('[data-overflow-scroller]')[scIndex]?.__revealArm
  if (!arm) return resolve({ ok: false, why: 'unarmed' })
  const t0 = performance.now()
  const tick = () => {
    if (arm.lastEnd >= arm.lastScroll) return resolve({ ok: true })
    if (performance.now() - t0 > capMs) return resolve({ ok: false, why: 'no-scrollend' })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})

// 夾具:項目數與哪幾項是選中
const itemStatesInPage = ([scIndex, itemSel, attr, on]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc) return null
  const items = [...sc.querySelectorAll(itemSel)]
  return { count: items.length, selected: items.flatMap((el, i) => (el.getAttribute(attr) === on ? [i] : [])) }
}
const scrollerBoxInPage = (scIndex) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc) return null
  const r = sc.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: sc.clientWidth, scrollLeft: sc.scrollLeft, maxScroll: sc.scrollWidth - sc.clientWidth }
}
// 夾具 Tabs / Chip 的外框變窄 by px(縮圖列改視窗寬);回傳改之前的外框寬
const shrinkBoxInPage = (by) => {
  const box = document.getElementById('box')
  if (!box) return null
  const from = box.getBoundingClientRect().width
  box.style.width = `${from - by}px`
  return from
}
// U3 的候選:每一項的內容座標、寬、離可視寬中心多遠、選中沒、有沒有一個點得到它本身的點(被箭頭蓋住的點不算)
const reselectCandidatesInPage = ([scIndex, itemSel, attr, on]) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  if (!sc) return null
  const s = sc.getBoundingClientRect()
  const mid = s.left + s.width / 2
  return [...sc.querySelectorAll(itemSel)].map((el, i) => {
    const r = el.getBoundingClientRect()
    const y = (r.top + r.bottom) / 2
    const lo = Math.max(r.left, s.left) + 1
    const hi = Math.min(r.right, s.right) - 1
    let hit = null
    const c = (r.left + r.right) / 2
    for (let d = 0; lo <= hi && d <= (hi - lo); d += 2) {
      for (const x of d === 0 ? [c] : [c - d, c + d]) {
        if (x < lo || x > hi) continue
        const at = document.elementFromPoint(x, y)
        if (at && (at === el || el.contains(at))) { hit = { x, y }; break }
      }
      if (hit) break
    }
    return { i, selected: el.getAttribute(attr) === on, centre: r.left + r.width / 2 - s.left - sc.clientLeft + sc.scrollLeft, width: r.width, fromCentre: c - mid, hit }
  })
}
// 第 atFrame 個影格才點 selector(「觸發晚到」新判準那一面:快照在排這一下之前取,新判準等的是觸發本身,兩次呼叫之間隔多久都不影響)
const scheduleClickAtFrameInPage = ([selector, atFrame]) => {
  const el = document.querySelector(selector)
  if (!el) return false
  let n = 0
  const tick = () => { n += 1; if (n >= atFrame) el.click(); else requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  return true
}
// **只當「觸發晚到」對照用**:2026-11-14 之前的判準(scrollLeft 連續 stillFrames 格不變就算捲完),原 waitScrollStill 逐字搬來改名。
// 「第 clickAtFrame 格才按 #add」與這個判準寫在**同一次頁面函式、同一條 rAF 鏈**上,先後只由影格數決定 ——
// 分成兩次 page.evaluate 的話,兩次之間只要隔超過 clickAtFrame − stillFrames 格(CI 忙時做得到),舊判準就會等到那一下 → 對照組假紅(plan 第一節第 4 點)。
// 舊判準回來的那一格當場量 measureIndex 那一項(measure = measureInPage,序列化傳入),看它會被判成什麼。
const legacyStillFramesInPage = ([scIndex, itemSel, stillFrames, capMs, clickAtFrame, measureIndex], measure) => new Promise((resolve) => {
  const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
  const add = document.getElementById('add')
  if (!sc || !add) return resolve({ ok: false, why: 'missing' })
  const count = () => sc.querySelectorAll(itemSel).length
  const itemsAtStart = count()
  const t0 = performance.now()
  let frame = 0
  let last = sc.scrollLeft
  let still = 0
  let done = false
  const tick = () => {
    frame += 1
    if (frame === clickAtFrame) add.click()
    if (!done) {
      const cur = sc.scrollLeft
      if (cur === last) still += 1; else { still = 0; last = cur }
      if (still >= stillFrames) { done = true; resolve({ ok: true, frame, itemsAtStart, itemsWhenReturned: count(), g: measure([scIndex, itemSel, measureIndex]) }) }
      else if (performance.now() - t0 > capMs) { done = true; resolve({ ok: false, why: 'not-still' }) }
    }
    if (frame < clickAtFrame || !done) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})

// 把頁面函式連同它要用的純函式一起送進頁面(同 lib/launch-browser.mjs settleImagesAndFrames 以 toString 組字串的寫法):
// 純函式只有一份原始碼,判定表與頁面端共用。fn 與 helpers 都不得引用外部變數。
const evalWith = (page, fn, arg, ...helpers) => page.evaluate(`(${fn.toString()})(${JSON.stringify(arg)}${helpers.map((h) => `, ${h.toString()}`).join('')})`)

// 揭露探針回「沒等到」時的人話(主跑與 selftest 共用)
export function explainRevealWait(r, kinds) {
  if (!r) return '量測沒有回傳(頁面換掉了?)'
  if (r.why === 'unarmed') return '捲動容器沒有掛上量測(頁面換掉了,或探針沒在開頁前裝上)'
  if (r.why === 'no-trigger') return `動作沒有造成預期的觸發(等的是 ${kinds.join(' / ')}:選中屬性沒變、容器寬度沒變,或焦點沒移到項目上)`
  if (r.why === 'not-arrived') return `產品要求捲到 ${r.target}(最大 ${r.max}),上限內沒有到(停在 ${r.scrollLeft})`
  if (r.why === 'no-scrollend') return `產品要求的位置 ${r.target} 到了,但等不到 scrollend`
  return `沒等到(${JSON.stringify(r)})`
}

class Instrument extends StoryRenderInstrumentError {}
const fail = (storyId, reason) => new Instrument({ storyId, kind: 'dom-not-settled', reason })

// 兩次讀到的狀態之間沒有新的尺寸通知、產品呼叫、捲動位置或寬度改變(⌄ 出現 / 消失會讓容器再變一次寬、產品再揭露一次)
const sameEdgeState = (a, b) => a.resize === b.resize && a.calls === b.calls && a.scrollLeft === b.scrollLeft && a.width === b.width && a.maxScroll === b.maxScroll

// ── 揭露探針的 Node 端(story 那一段與夾具那一段共用;一排一份)──────────────────────────
// failWith(reason) → 這一排的儀器失效例外。每個動作的固定寫法:mark = markOf() → 動作 → awaitReveal(mark, 觸發種類) → settleEdges(mark.calls)。
function revealSync(page, strip, failWith) {
  const markOf = async (what) => {
    const m = await page.evaluate(revealMarkInPage, strip.scroller)
    if (!m) throw failWith(`${what}:捲動容器沒有掛上量測(頁面換掉了,或探針沒在開頁前裝上)`)
    return m
  }
  const awaitReveal = async (mark, kinds, what, { drain = true } = {}) => {
    const r = await evalWith(page, awaitRevealInPage, [strip.scroller, mark, kinds, REVEAL_TRIGGER_CAP_MS, REVEAL_ARRIVE_CAP_MS, drain], revealArrived)
    if (!r?.ok) throw failWith(`${what}:${explainRevealWait(r, kinds)}`)
    return r
  }
  // 遮罩 / 箭頭 / ⌄ 跟上目前的捲動位置,而且連續兩次讀值(中間隔整整一次畫面更新)之間沒有新的尺寸通知或產品呼叫
  const settleEdges = async (sinceCalls, what) => {
    const t0 = Date.now()
    let prev = null
    for (;;) {
      const s = await page.evaluate(edgeStateInPage, [strip.scroller, strip.menu, sinceCalls])
      if (!s) throw failWith(`${what}:捲動容器不見了`)
      const e = edgesConsistent(s, strip)
      if (e.ok && prev && sameEdgeState(prev, s)) return s
      if (Date.now() - t0 > REVEAL_ARRIVE_CAP_MS) throw failWith(`${what}之後遮罩 / 箭頭 / ⌄ 沒有跟上捲動位置(上限 ${REVEAL_ARRIVE_CAP_MS}ms;${e.ok ? '一直有新的尺寸通知或產品呼叫' : e.why})`)
      prev = e.ok ? s : null
      await page.evaluate(nextPaintInPage)
    }
  }
  // 開頁之後:掛觀察器 → 掛載圍欄(我們的 ResizeObserver 第一次回呼 + 一個影格 + 掛載那次呼叫到位;不收 scrollend)→ 祖先的進場動畫播完 → 遮罩跟上
  const arm = async (what) => {
    if (!(await page.evaluate(armScrollerInPage, [strip.scroller, strip.attr]))) throw failWith(`${what}:找不到捲動容器,或揭露探針沒在開頁前裝上`)
    await awaitReveal(UNARMED_MARK, ['resize'], `${what}(掛載)`, { drain: false })
    const anim = await page.evaluate(awaitScrollerAnimationsInPage, [strip.scroller, REVEAL_ARRIVE_CAP_MS])
    if (!anim?.ok) throw failWith(`${what}:捲動容器祖先上的進場動畫(${anim?.count ?? '?'} 個)上限內沒有播完`)
    await settleEdges(0, what)
  }
  // 歸零:設 scrollLeft = 0,真的動了就等它的 scrollend,再等遮罩跟上
  const zero = async (what) => {
    const m = await markOf(what)
    const z = await page.evaluate(zeroScrollInPage, [strip.scroller, m.lastEnd, REVEAL_ARRIVE_CAP_MS])
    if (!z?.ok) throw failWith(`${what}:${z?.why === 'no-scrollend' ? `把 scrollLeft 從 ${z.from} 歸零之後等不到 scrollend` : '捲動容器沒有掛上量測'}`)
    await settleEdges(m.calls, what)
  }
  // 把可視寬往 targetW 推一步:推完當場讀寬度(讀它會強制排版)—— 真的變了才有尺寸觸發可等;回傳推完之後的可視寬
  const nudgeTo = async (targetW, what) => {
    const m = await markOf(what)
    const r = await page.evaluate(nudgeScrollerWidthInPage, [strip.scroller, targetW])
    if (!r) throw failWith(`${what}:找不到捲動容器或它的父層`)
    if (Math.abs(r.to - r.from) >= 0.5) await awaitReveal(m, ['resize'], what)
    await settleEdges(m.calls, what)
    return page.evaluate(scrollerWidthInPage, strip.scroller)
  }
  return { markOf, awaitReveal, settleEdges, arm, zero, nudgeTo }
}

// ── 主量測 ─────────────────────────────────────────────────────────────────
// neutralize:'none' | 'before-action'(每種輸入動作前一刻注入 swallow)| 'bias'(同一個時點注入 bias)。回傳 { cells, totals, selfCuts }
// totals.nonClamped[輸入] = 那種輸入「需要置中」的格數(needsCentring:沒被兩端夾住,不看綠不綠)
// 每一排先照天然排版量;天然排版下「縮放」切不出「改完仍然置中」的寬度(剛點的那一項太靠端點)→ 這一排改用自備幾何(forced)重量,
// 點擊 / 縮放那一圈已經記的格子收回,後面的方向鍵 / 選單也用同一個幾何。
// 以下四個只給 selftest 的對照組用:
//   only   = 只跑這幾排(STRIPS 的 key);inputs = 只跑這幾種輸入(縮放承接點擊,要一起給)
async function scanBuild(staticDir, { fresh = true, neutralize = 'none', log = console.log, only = null, inputs = INPUTS } = {}) {
  if (fresh) requireFreshStorybookBuild(staticDir, SOURCES)
  const server = await startA11yStaticServer({ rootDirectory: staticDir, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  const cells = []
  const totals = { cells: 0, nonClamped: Object.fromEntries(INPUTS.map((i) => [i, 0])) }
  const selfCuts = []
  const runs = (input) => inputs.includes(input)
  let fontChecked = false
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.addInitScript(installRevealProbeInPage)
    for (const strip of STRIPS) {
      if (only && !only.includes(strip.key)) continue
      const url = `${server.origin}/iframe.html?id=${encodeURIComponent(strip.story)}&viewMode=story`
      const sync = revealSync(page, strip, (reason) => fail(strip.story, `${strip.label} ${reason}`))
      let forced = false // 這一排改用自備幾何(天然排版有溢出、但縮放量不到「需要置中」的格子時由點擊 / 縮放那一圈設起來)
      const open = async () => {
        await page.setViewportSize(strip.viewport)
        await page.mouse.move(1, 1)
        await openStory(page, url, { waitFor: strip.open ? 'button' : '[data-overflow-scroller]', settleFrames: 10, notFound: server.notFound })
        if (strip.open) {
          await page.getByRole('button', { name: strip.open }).click()
          await page.waitForSelector(strip.item, { state: 'visible' })
        }
        await page.waitForSelector(`[data-overflow-scroller] ${strip.item}`, { state: 'attached' })
        if (!fontChecked) {
          // 中文字型前提(BL-276):項目多寬看字型;前提不成立 = 儀器失效,不自己撐寬(檔頭「中文字型」)。
          // 探針掛在 story 根節點、不掛進捲動容器:horizontal-overflow.tsx 的觀察器看捲動容器裡的 childList(:250–255),掛進去會干擾揭露的量測
          const font = await probeCjkFont(page, { within: '#storybook-root' })
          if (!font.ok) throw fail(strip.story, `${strip.label} ${describeCjkFont(font)}`)
          log(`  ${describeCjkFont(font)}`)
          fontChecked = true
        }
        await sync.arm('載入')
        await sync.zero('歸零')
        const plan = overflowPlan(await page.evaluate(listInPage, [strip.scroller, strip.item]), { force: forced })
        if (plan.enough) return { cut: false, plan }
        // 天然排版不夠驗:中文字型已由 probeCjkFont 確認,剩下的原因是 story 的外框或項目改了 → 儀器失效,不自己撐寬
        if (!forced) throw fail(strip.story, `${strip.label} 歸零後沒有可以驗的溢出(沒有「不是最後一項、又沒有完整可讀」的項目;中文字型前提已成立,是 story 的外框或項目改了)`)
        if (plan.target == null) throw fail(strip.story, `${strip.label} 天然排版下縮放量不到「需要置中」的格子,也切不出自備幾何 —— ${plan.why}`)
        const got = await setVisibleWidth(plan.target, '自備幾何')
        if (!overflowPlan(await page.evaluate(listInPage, [strip.scroller, strip.item])).enough) throw fail(strip.story, `${strip.label} 把可視寬調成 ${plan.target}px(實得 ${got}px)之後,仍然沒有「不是最後一項、又沒有完整可讀」的項目`)
        if (!selfCuts.some((c) => c.strip === strip.key)) selfCuts.push({ strip: strip.key, label: strip.label, width: got, forced })
        return { cut: true, plan }
      }
      // 把可視寬調到 targetW(±1px;最多推 4 步)再歸零。回傳實得的寬度
      const setVisibleWidth = async (targetW, what) => {
        let got = null
        for (let k = 0; k < 4; k += 1) {
          got = await sync.nudgeTo(targetW, what)
          if (Math.abs(got - targetW) <= 1) break
        }
        if (Math.abs(got - targetW) > 1) throw fail(strip.story, `${strip.label} ${what}:可視寬調不到 ${targetW}px(停在 ${got}px)`)
        await sync.zero(`${what}後歸零`)
        return Math.round(got)
      }
      // 拿掉 primitive 的作用(selftest 對照組):揭露探針從這一刻起把產品對捲動容器的 scrollTo 吞掉;換頁就恢復(探針每份文件重裝)。
      // neutralize = 'bias':同一個時點改成「產品要求的位置整體少 REVEAL_BIAS_PX」(照常呼叫、照常捲到位,只是位置算錯)
      const before = async () => {
        if (neutralize === 'before-action') await page.evaluate(() => { window.__revealProbe.sabotage = 'swallow' })
        if (neutralize === 'bias') await page.evaluate((px) => { window.__revealProbe.sabotage = 'bias'; window.__revealProbe.bias = px }, REVEAL_BIAS_PX)
      }
      const record = async (input, step, targetIndex) => {
        const g = await page.evaluate(measureInPage, [strip.scroller, strip.item, targetIndex])
        if (!g) throw fail(strip.story, `${strip.label} ${input} 量不到第 ${targetIndex + 1} 項`)
        const obstruction = maskObstruction(g.mask, g.width)
        if (obstruction.unparsed) throw fail(strip.story, `${strip.label} 讀不懂遮罩:${g.mask}`)
        const res = judge({ ...g, obstruction }, `${strip.label} × ${input}${step ? ` ${step}` : ''}「${g.label}」`)
        cells.push({ strip: strip.key, input, step, label: g.label, ...res })
        totals.cells += 1
        if (needsCentring(res)) totals.nonClamped[input] += 1
        return res
      }
      // 1. 滑鼠點右側「沒有完整可讀」的項目(伸進右側淡出 / 箭頭區或被容器切掉,而且有點得到的可見部分 —— 使用者真的點得到的那一顆)
      // 2. 縮放視窗(承上:剛點的那一項是上一次揭露的項目)
      // 兩步包在一圈裡:外框寫死寬度、而天然排版下縮放切不出「改完仍然置中」的寬度 → 收回這一圈記的格子,這一排改用自備幾何整圈重來一次。
      if (runs('click')) {
        for (;;) {
          const mark = { length: cells.length, cells: totals.cells, nonClamped: { ...totals.nonClamped } }
          const opened = await open()
          const hitPick = await page.evaluate(([scIndex, itemSel, widest]) => {
            const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
            const s = sc.getBoundingClientRect()
            const items = [...sc.querySelectorAll(itemSel)]
            for (let i = 0; i < items.length; i += 1) {
              const r = items[i].getBoundingClientRect()
              if (r.right <= s.right - widest || r.left >= s.right) continue // 完整在可讀區(以最寬的遮擋估)或整顆在外
              const y = (r.top + r.bottom) / 2
              for (let x = Math.min(r.right, s.right) - 2; x > Math.max(r.left, s.left); x -= 2) {
                const hit = document.elementFromPoint(x, y)
                if (hit && (hit === items[i] || items[i].contains(hit))) return { i, x, y }
              }
            }
            return null
          }, [strip.scroller, strip.item, WIDEST_OBSTRUCTION_PX])
          if (!hitPick) throw fail(strip.story, `${strip.label} 歸零後找不到右側沒有完整可讀、又點得到的項目(這一排沒有溢出?)`)
          const clickedIndex = hitPick.i
          const clickMark = await sync.markOf('點擊')
          await before()
          await page.mouse.click(hitPick.x, hitPick.y)
          await sync.awaitReveal(clickMark, ['mutation'], '點擊')
          await sync.settleEdges(clickMark.calls, '點擊')
          await record('click', '', clickedIndex)
          if (!runs('resize')) break

          const clientWidthOf = () => page.evaluate((i) => document.querySelectorAll('[data-overflow-scroller]')[i].clientWidth, strip.scroller)
          const w0 = await clientWidthOf()
          const resizeMark = await sync.markOf('縮放視窗')
          await before()
          await page.setViewportSize({ width: strip.narrowTo, height: strip.viewport.height })
          // 縮完當場讀一次寬度(讀它會強制排版):容器真的變了才有尺寸觸發可等;沒變 = 視窗碰不到容器,下面走改容器寬的退路
          if (Math.abs((await clientWidthOf()) - w0) >= 0.5) await sync.awaitReveal(resizeMark, ['resize'], '縮放視窗')
          await sync.settleEdges(resizeMark.calls, '縮放視窗')
          let w1 = await clientWidthOf()
          let how = `視窗 ${strip.viewport.width} → ${strip.narrowTo}`
          if (Math.abs(w1 - w0) < RESIZE_MIN_DELTA_PX) {
            // 展示 story 的外框寫死寬度(或已經是自備幾何),視窗縮放碰不到捲動容器 → 直接改捲動容器的可視寬(同一個觸發:容器尺寸改變)。
            // 改成多少由純函式 resizePlan 從量到的幾何算:縮或放寬都算尺寸改變,只取「改完之後那一項仍然置中、不是夾在端點」的寬度。
            const geo = await page.evaluate(([i, sel, idx]) => {
              const sc = document.querySelectorAll('[data-overflow-scroller]')[i]
              const s = sc.getBoundingClientRect()
              const r = sc.querySelectorAll(sel)[idx].getBoundingClientRect()
              return { width: sc.clientWidth, itemWidth: r.width, itemCentre: r.left + r.width / 2 - s.left - sc.clientLeft + sc.scrollLeft, content: sc.scrollWidth, scrollLeft: sc.scrollLeft }
            }, [strip.scroller, strip.item, clickedIndex])
            const plan = resizePlan(geo)
            if (!plan) {
              if (!forced && !opened.cut) {
                // 天然排版有溢出,但剛點的那一項太靠端點:這一格量出來只會是「夾住」,對有沒有捲沒有鑑別力 → 收回、改用自備幾何重來
                cells.length = mark.length
                totals.cells = mark.cells
                totals.nonClamped = mark.nonClamped
                forced = true
                continue
              }
              const planned = opened.cut ? `;自備幾何(可視寬 ${opened.plan.target}px)預計點到第 ${opened.plan.anchor == null ? '?(沒有任何寬度滿足)' : opened.plan.anchor + 1} 項` : ''
              throw fail(strip.story, `${strip.label} 縮放:外框寫死寬度,剛點的第 ${clickedIndex + 1} 項(中心 ${geo.itemCentre.toFixed(1)}、寬 ${geo.itemWidth.toFixed(1)}px,整排 ${geo.content}px)在可視寬 ${geo.width}px 下切不出「改完仍然置中、不是夾在端點」的寬度${planned}`)
            }
            for (let k = 0; k < 4 && Math.abs(w1 - plan.width) > 1; k += 1) {
              w1 = Math.round(await sync.nudgeTo(plan.width, '改容器寬度'))
            }
            if (Math.abs(w1 - plan.width) > 1) throw fail(strip.story, `${strip.label} 縮放:可視寬調不到 ${plan.width}px(停在 ${w1}px)`)
            how = `外框寫死寬度 → 可視寬 ${plan.width > w0 ? '放寬' : '縮'}到 ${plan.width}px(改寬度前 scrollLeft ${geo.scrollLeft.toFixed(1)})`
          }
          if (Math.abs(w1 - w0) < RESIZE_MIN_DELTA_PX) throw fail(strip.story, `${strip.label} 縮放後捲動容器寬度沒變(${w0} → ${w1})`)
          await record('resize', `(${how},容器 ${w0} → ${w1})`, clickedIndex)
          break
        }
      }

      // 3. 方向鍵:Tab 進入這一排(或檢視器)後連按 → 每一步都量
      if (runs('keys')) {
      await open()
      const total = (await page.evaluate(listInPage, [strip.scroller, strip.item])).length
      if (strip.keyTarget === 'focus') {
        await page.evaluate(([scIndex]) => {
          const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
          const a = document.createElement('button'); a.textContent = 'probe'; a.id = '__reveal_probe'
          a.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;opacity:0'
          sc.parentElement.insertBefore(a, sc)
        }, [strip.scroller])
        await page.focus('#__reveal_probe')
        const tabMark = await sync.markOf('Tab 進入這一排')
        await page.keyboard.press('Tab')
        await sync.awaitReveal(tabMark, ['focus'], 'Tab 進入這一排')
        await sync.settleEdges(tabMark.calls, 'Tab 進入這一排')
      }
      const steps = Math.min(total - 1, 6)
      // 方向鍵之後的觸發:焦點移到下一項(Chip / Tabs 的漫遊焦點;Tabs 自動啟用另有選中改變)/ 縮圖列的 aria-current 換人
      const keyKinds = strip.keyTarget === 'focus' ? ['focus', 'mutation'] : ['mutation']
      for (let k = 0; k < steps; k += 1) {
        const keyMark = await sync.markOf(`方向鍵第 ${k + 1} 下`)
        await before()
        await page.keyboard.press('ArrowRight')
        await sync.awaitReveal(keyMark, keyKinds, `方向鍵第 ${k + 1} 下`)
        await sync.settleEdges(keyMark.calls, `方向鍵第 ${k + 1} 下`)
        const ti = await page.evaluate(([scIndex, itemSel, mode]) => {
          const sc = document.querySelectorAll('[data-overflow-scroller]')[scIndex]
          const items = [...sc.querySelectorAll(itemSel)]
          return mode === 'focus' ? items.indexOf(document.activeElement) : items.findIndex((el) => el.getAttribute('aria-current') === 'true')
        }, [strip.scroller, strip.item, strip.keyTarget])
        if (ti < 0) throw fail(strip.story, `${strip.label} 方向鍵第 ${k + 1} 下之後找不到${strip.keyTarget === 'focus' ? '焦點所在的項目' : '目前那一項(aria-current)'}`)
        await record('keys', `第 ${k + 1} 下`, ti)
      }
      }

      // 4. ⌄ 選單選取:第一個沒有完整可讀的項目(伸進右側淡出區或在容器外;不是最後一項)、最後一項
      if (strip.menu && runs('menu')) {
        for (const which of ['partial', 'last']) {
          await open()
          const list = await page.evaluate(listInPage, [strip.scroller, strip.item])
          const ti = which === 'last' ? list.length - 1 : list.findIndex((it, i) => i < list.length - 1 && it.right > it.scW - MENU_FADE_PX)
          if (ti < 0) throw fail(strip.story, `${strip.label} 選單:找不到${which === 'last' ? '最後一項' : '沒有完整可讀的項目'}`)
          const trigger = page.locator(`button[aria-label^="${strip.menu}"]`).first()
          if (await trigger.count() === 0) throw fail(strip.story, `${strip.label} 找不到 ⌄ 觸發鈕(aria-label 開頭「${strip.menu}」)`)
          await trigger.click()
          const option = page.locator('[role="menu"][data-state="open"] [role^="menuitem"]', { hasText: list[ti].label }).first()
          await option.waitFor({ state: 'visible', timeout: 5000 })
          const menuMark = await sync.markOf('選單選取')
          await before()
          await option.click()
          await page.locator('[role="menu"]').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
          await sync.awaitReveal(menuMark, ['mutation'], '選單選取')
          await sync.settleEdges(menuMark.calls, '選單選取')
          await record('menu', which === 'last' ? '(最後一項)' : '(第一個沒有完整可讀的項目)', ti)
        }
      }
      const cut = selfCuts.find((c) => c.strip === strip.key)
      log(`  ${strip.label}:${cells.filter((c) => c.strip === strip.key).map((c) => `${c.input}${c.ok ? '✓' : '✗'}`).join(' ')}${cut ? `  〔自備幾何:天然排版下剛點的那一項太靠端點,縮放量不到「需要置中」的格子,可視寬改成 ${cut.width}px 再量〕` : ''}`)
    }
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
  return { cells, totals, selfCuts }
}

// --dump 的格式:每一格只留「排 / 輸入 / 步驟 / 項目 / 判定 / 偏移」(換量法前後、本機對 CI 逐格比對用)
const dumpCells = (cells) => cells.map((c) => ({ strip: c.strip, input: c.input, step: c.step, label: c.label, ok: c.ok, how: c.how, kind: c.kind ?? null, offset: c.offset }))

export function instrumentProblems(totals) {
  const problems = []
  if (totals.cells === 0) problems.push('一格都沒量到')
  for (const input of INPUTS) if (!totals.nonClamped[input]) problems.push(`輸入「${input}」沒有任何一格「需要置中」的量測(全是夾住或沒量到 —— 置中這條從沒被驗過)`)
  return problems
}

/**
 * 純函式:主跑的結論(主跑與 selftest 判定表共用)。量到的產品紅先判 —— 任何一格紅(off-center / unreadable / 夾具 ✗)= exit 1,
 * 儀器地板沒過的條目照印、但不帶機讀標記(這一次的結論是「量到了而且錯」,不是「沒量到」);沒有產品紅才看地板 → exit 2。
 * @param {{ bad: unknown[], floor: string[] }} run  bad = 紅的格;floor = instrumentProblems + fixtureInstrumentProblems
 * @returns {{ exit: 0|1|2, kind: 'pass'|'product'|'instrument' }}
 */
export function overflowRunVerdict({ bad, floor }) {
  if (bad.length) return { exit: 1, kind: 'product' }
  if (floor.length) return { exit: 2, kind: 'instrument' }
  return { exit: 0, kind: 'pass' }
}

// ══ 夾具那一段(A7 ②,2026-11-14)════════════════════════════════════════════════
// 守的是 horizontal-overflow.spec.md「選到就露出來」觸發表裡 2026-11-12 補的三句 + 掛載那一次 —— 那張表整張是【AI 推導】(規格自己標的;
// user 2026-11-11 定的只有「都先B」= 一律置中、兩端夾住),所以這一段的期望也是【AI 推導】,不是 user 的決定。
// 量的是夾具頁(scripts/test-fixtures/overflow-reveal/fixture.tsx),不是 story:每一項寬度寫死、元件行為是這次 checkout 的原始碼。
const FIXTURE_SOURCE = 'scripts/test-fixtures/overflow-reveal/fixture.tsx'
const REVEAL_FIXTURE_ITEMS = 12
const REVEAL_FIXTURE_MID = 5 // 一開始選在第 6 項(中間)
const REVEAL_FIXTURE_LAST = REVEAL_FIXTURE_ITEMS - 1
// 「容器變窄」一律變窄(最大捲動量只會變大,瀏覽器不會把位置夾回 —— 夾回有 scroll 事件、沒有 scrollend)
// @value-role: fixture — 「容器變窄」情境縮的量,是造情境的輸入
const REVEAL_SHRINK_PX = 32
// @value-role: fixture — 使用者滾輪情境的捲動量,是造情境的輸入
const REVEAL_WHEEL_DELTA_PX = 150
// 「位置沒動」的容許值(捲過不搶回)
const HELD_TOLERANCE_PX = GEOMETRY_TOLERANCE_PX
// 使用者的捲動至少要捲開這麼多,「捲過」才算真的發生(滾輪在這台機器上沒把這一排捲開 = 儀器失效)
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「下限 24px(位置是 AI 推導)」
const USER_SCROLL_MIN_PX = 24
// 「觸發晚到」對照:第幾個影格才觸發、舊判準要連續幾格不動(原 waitScrollStill 的 12)
const LATE_TRIGGER_FRAME = 30
const LEGACY_STILL_FRAMES = 12

export const FIXTURE_STRIPS = Object.freeze([
  { key: 'tabs-scroll', label: 'Tabs overflow="scroll"', scroller: 0, item: '[role="tab"]', attr: 'aria-selected', on: 'true', arrows: true, menu: null, viewport: { width: 1280, height: 900 } },
  { key: 'tabs-menu', label: 'Tabs overflow="menu"', scroller: 0, item: '[role="tab"]', attr: 'aria-selected', on: 'true', arrows: false, menu: '頁籤選單', viewport: { width: 1280, height: 900 } },
  { key: 'chip-scroll', label: 'Chip layout="scroll"', scroller: 0, item: 'button[data-state]', attr: 'data-state', on: 'on', arrows: true, menu: null, viewport: { width: 1280, height: 900 } },
  { key: 'chip-menu', label: 'Chip layout="menu"', scroller: 0, item: 'button[data-state]', attr: 'data-state', on: 'on', arrows: false, menu: '選項選單', viewport: { width: 1280, height: 900 } },
  { key: 'filmstrip', label: 'FileViewer 縮圖列', scroller: 0, item: '[data-thumb-index]', attr: 'aria-current', on: 'true', arrows: true, menu: null, viewport: { width: 390, height: 800 }, open: true },
])
// 每一格守規格的哪一句、會被哪一種破法打紅(其餘破法下必須綠;同 data-table-multi-sort-invariant.mjs 的 hitBy 寫法)
export const FIXTURE_CELLS = Object.freeze({
  M1: { name: '掛載那次置中(一開始選在中間)', spec: '容器尺寸改變(含掛載後第一次排版)→ 還沒有揭露過就揭露唯一的選中項', hitBy: ['swallow'] },
  M2: { name: '掛載那次夾在終點(一開始選最後一項)', spec: '同上 + 置中會超出範圍時夾住、項目落在那一端的半邊仍完整可讀', hitBy: ['swallow'] },
  N: { name: '新出現的已選項目', spec: '新加進來的項目一掛上去就是選中也算(childList)', hitBy: ['swallow', 'no-mutation'] },
  U1: { name: '滾輪捲過 → 容器變窄不搶回', spec: '上一次揭露之後使用者自己捲過(滾輪)→ 尺寸改變不捲', hitBy: ['mute-user-scroll'] },
  U2: { name: '箭頭翻頁 → 容器變窄不搶回', spec: '上一次揭露之後使用者自己捲過(箭頭翻頁)→ 尺寸改變不捲', hitBy: ['mute-user-scroll'] },
  U3: { name: '捲過之後再選一項 → 容器變窄照樣置中', spec: '「上一次揭露之後」—— 每次揭露把「捲過」歸零', hitBy: ['swallow', 'no-mutation'] },
})
export const FIXTURE_SABOTAGES = Object.freeze({
  swallow: '產品對捲動容器的 scrollTo 不做事(= 拿掉 primitive)',
  'no-mutation': '產品揭露用的 MutationObserver 什麼都不看(選中改變、新掛上來的已選項目都收不到)',
  'mute-user-scroll': '滾輪 / 觸控 / 箭頭翻頁的訊號到不了產品(= 1df095f1 之前沒有「捲過」旗標)',
})
// 主跑:每一排開兩次頁 —— 選在中間(M1 → N → U1 → U3 → U2)、選最後一項(M2)
export const FIXTURE_MAIN_RUNS = Object.freeze([
  { sabotage: '', selected: REVEAL_FIXTURE_MID, flow: 'full' },
  { sabotage: '', selected: REVEAL_FIXTURE_LAST, flow: 'mount-only' },
])

/** 純函式:一趟夾具在一排上要量哪幾格(依序)。flow:full / no-user-scroll(吞掉 scrollTo 時捲過不搶回沒東西可驗)/ mount-only */
export function fixturePlan(strip, { selected, flow }) {
  if (flow === 'mount-only') return [selected === REVEAL_FIXTURE_LAST ? 'M2' : 'M1']
  if (flow === 'no-user-scroll') return ['M1', 'N', 'U3']
  return ['M1', 'N', 'U1', 'U3', ...(strip.arrows ? ['U2'] : [])]
}
/** 純函式:一組趟數該量的「排 | 格」清單 */
export const plannedFixtureKeys = (runs) => runs.flatMap((run) => FIXTURE_STRIPS.flatMap((strip) => fixturePlan(strip, run).map((cell) => `${strip.key}|${cell}`)))

/**
 * 純函式:夾具的幾何能不能分辨「捲對了」與「沒捲」。g = measureInPage 的回傳(left / right 相對可視區,scrollLeft、maxScroll、width)。
 * centered:這一項在目前可視寬下置中不會夾到端點(centringWindow:沒捲時它的中心也離容器中心 ≥ CLAMP_MARGIN_PX、而且在右半邊)。
 * clamped-end:最後一項置中所需的位置超出終點 ≥ CLAMP_MARGIN_PX(否則「夾在終點」與「置中」是同一個判定)。不成立 = 儀器失效(夾具的幾何跑掉了)。
 */
export function fixtureGeometry(g, want) {
  const itemWidth = g.right - g.left
  const itemCentre = (g.left + g.right) / 2 + g.scrollLeft
  const content = g.maxScroll + g.width
  if (want === 'centered') {
    const win = centringWindow({ itemWidth, itemCentre, content })
    if (win && g.width >= win.lo && g.width <= win.hi) return { ok: true }
    return { ok: false, why: `這一項(內容座標中心 ${itemCentre.toFixed(1)}、寬 ${itemWidth.toFixed(1)}px,整排 ${content}px)在可視寬 ${g.width}px 下置中會夾到端點或放不下(可分辨的可視寬 ${win ? `${win.lo}..${win.hi}` : '不存在'})` }
  }
  const beyond = itemCentre - g.width / 2 - g.maxScroll
  if (beyond >= CLAMP_MARGIN_PX) return { ok: true }
  return { ok: false, why: `最後一項置中所需的位置只超出終點 ${beyond.toFixed(1)}px(< ${CLAMP_MARGIN_PX}),「夾在終點」與「置中」分不出來` }
}

/** 純函式:M1 / M2 / N / U3 的判定(judge 的結果 → 這一格綠不綠)。M2 要夾在終點,其餘要置中 */
export function judgeFixtureCell(cell, res, note = '') {
  const want = cell === 'M2' ? 'clamped-end' : 'centered'
  if (res.ok && res.how === want) return { ok: true, kind: want, offset: res.offset, text: res.text }
  const why = res.ok ? `${res.text}(這一格應該是 ${want === 'centered' ? '置中' : '夾在終點'})` : res.text
  return { ok: false, kind: res.kind ?? res.how, offset: res.offset, text: `${why}${note ? `;${note}` : ''}` }
}

/**
 * 純函式:捲過不搶回(U1 / U2)。before = 使用者捲完停下的 scrollLeft;after = 容器變窄、產品決定完之後的 scrollLeft;
 * calls = 這一步產品對捲動容器呼叫 scrollTo 幾次;anchorOffset = 上一次揭露的那一項離容器中心多遠。
 * 回 ok:true(沒搶回)/ ok:false(搶回了 = 紅)/ kind 'instrument'(分不出來或不能算到產品頭上 = 儀器失效)。
 */
export function judgeHeld({ before, after, calls, anchorOffset }, where = '') {
  const moved = Math.abs(after - before) > HELD_TOLERANCE_PX
  const offset = anchorOffset
  if (!moved) {
    if (Math.abs(anchorOffset) >= CLAMP_MARGIN_PX) return { ok: true, kind: 'held', offset, text: `${where}:位置沒動(${before} → ${after}),上次揭露的項目離中心 ${anchorOffset}px` }
    return { ok: null, kind: 'instrument', offset, text: `${where}:使用者捲到的位置剛好讓上次揭露的項目落在中心附近(偏 ${anchorOffset}px < ${CLAMP_MARGIN_PX}),「沒搶回」與「搶回了」分不出來` }
  }
  if (calls >= 1) return { ok: false, kind: 'grabbed-back', offset, text: `${where}:使用者捲到 scrollLeft ${before},容器變窄後變成 ${after}(產品呼叫 scrollTo ${calls} 次;上次揭露的項目偏移 ${anchorOffset}px)—— 搶回了使用者的捲動位置` }
  return { ok: null, kind: 'instrument', offset, text: `${where}:位置變了(${before} → ${after})但產品沒有呼叫 scrollTo —— 是使用者的捲動還沒停,或瀏覽器把位置夾回,不能算到產品頭上` }
}

/** 純函式:U3 點哪一項 —— 沒選中、點得到,而且「變窄之後的可視寬」下置中不會夾到端點的項目裡,離可視寬中心最近的那一個。沒有 → null */
export function pickReselect(candidates, { width, content }) {
  const after = width - REVEAL_SHRINK_PX
  const usable = (candidates ?? []).filter((c) => {
    if (c.selected || !c.hit) return false
    const win = centringWindow({ itemWidth: c.width, itemCentre: c.centre, content })
    return Boolean(win) && after >= win.lo && after <= win.hi
  })
  return usable.length ? usable.reduce((best, c) => (Math.abs(c.fromCentre) < Math.abs(best.fromCentre) ? c : best)) : null
}

/** 純函式:一種破法實跑的結果對期望 —— 回傳不符的說明(空陣列 = 紅的集合正好等於期望的集合、該量的都量了、沒有多量) */
export function compareFixtureControl(sabotage, planned, cells) {
  const problems = []
  const got = new Map(cells.map((c) => [`${c.strip}|${c.cell}`, c]))
  for (const key of planned) {
    const c = got.get(key)
    if (!c) { problems.push(`${key} 沒量到`); continue }
    const wantRed = FIXTURE_CELLS[c.cell].hitBy.includes(sabotage)
    if (wantRed && c.ok) problems.push(`${key} 應紅、實綠(${c.text})`)
    if (!wantRed && !c.ok) problems.push(`${key} 應綠、實紅(${c.text})`)
  }
  for (const key of got.keys()) if (!planned.includes(key)) problems.push(`${key} 不在這一趟的計畫裡卻量了`)
  return problems
}

/** 純函式:夾具那一段的儀器地板 —— 格數對得上計畫;需要置中的正向格裡至少一格記到產品的 scrollTo(全部「位置對了卻一次呼叫都沒有」= 產品換了捲動方式,探針讀不到) */
export function fixtureInstrumentProblems(cells, plannedCount) {
  const problems = []
  if (cells.length !== plannedCount) problems.push(`夾具那一段該量 ${plannedCount} 格,量到 ${cells.length} 格`)
  const positive = cells.filter((c) => ['M1', 'N', 'U3'].includes(c.cell) && c.ok)
  if (positive.length && positive.every((c) => !c.calls)) problems.push('需要置中的正向格全部「位置對了卻一次 scrollTo 都沒記到」—— 產品換了捲動的方式(不再走 scrollTo),揭露探針讀不到,閘要改')
  return problems
}

// ── 夾具:開一排 ───────────────────────────────────────────────────────────────
async function openFixtureStrip(page, fixture, strip, run) {
  const tag = run.sabotage ? `(破法 ${run.sabotage})` : ''
  const failWith = (reason) => new Instrument({ storyId: `夾具 ${strip.key}`, kind: 'dom-not-settled', reason: `夾具 ${strip.label}${tag} ${reason}` })
  const sync = revealSync(page, strip, failWith)
  const url = `${fixture.url}?strip=${strip.key}&count=${REVEAL_FIXTURE_ITEMS}&selected=${run.selected}${run.sabotage ? `&revealSabotage=${encodeURIComponent(run.sabotage)}` : ''}`
  await page.setViewportSize(strip.viewport)
  await page.mouse.move(1, 1)
  await openStory(page, url, { waitFor: strip.open ? '#open' : '[data-overflow-scroller]', settleFrames: 10, notFound: fixture.notFound, label: `夾具 ${strip.key}` })
  if (strip.open) {
    await page.click('#open')
    await page.waitForSelector(`[data-overflow-scroller] ${strip.item}`, { state: 'visible' })
  }
  await page.waitForSelector(`[data-overflow-scroller] ${strip.item}`, { state: 'attached' })
  await sync.arm('掛載')
  return { sync, failWith, tag }
}

// ── 夾具:一排一趟(M1 / M2 → N → U1 → U3 → U2,依 fixturePlan)────────────────────────
async function fixtureStripRun(page, fixture, strip, run) {
  const plan = fixturePlan(strip, run)
  const { sync, failWith, tag } = await openFixtureStrip(page, fixture, strip, run)
  const cells = []
  const states = () => page.evaluate(itemStatesInPage, [strip.scroller, strip.item, strip.attr, strip.on])
  const measure = async (index, cell) => {
    const g = await page.evaluate(measureInPage, [strip.scroller, strip.item, index])
    if (!g) throw failWith(`${cell}:量不到第 ${index + 1} 項`)
    const obstruction = maskObstruction(g.mask, g.width)
    if (obstruction.unparsed) throw failWith(`${cell}:讀不懂遮罩 ${g.mask}`)
    const where = `夾具 ${strip.label}${tag} × ${cell} ${FIXTURE_CELLS[cell].name}「${g.label}」`
    return { g, where, res: judge({ ...g, obstruction }, where) }
  }
  const expectGeometry = (g, want, where) => {
    const geo = fixtureGeometry(g, want)
    if (!geo.ok) throw failWith(`${where}:幾何不成立 —— ${geo.why}`)
  }
  const push = (cell, verdict, calls) => cells.push({ strip: strip.key, cell, calls, ...verdict })
  const quiet = async (what) => {
    const q = await page.evaluate(awaitScrollQuietInPage, [strip.scroller, REVEAL_ARRIVE_CAP_MS])
    if (!q?.ok) throw failWith(`${what}:上一段捲動等不到 scrollend`)
  }
  // 容器變窄 REVEAL_SHRINK_PX(Tabs / Chip 改外框寬,縮圖列改視窗寬)→ 等產品決定 → 回 { s(變窄之後的狀態), calls(這一步產品呼叫幾次) }
  const shrink = async (what) => {
    const m = await sync.markOf(what)
    const w0 = (await page.evaluate(scrollerBoxInPage, strip.scroller)).width
    if (strip.open) {
      const v = page.viewportSize()
      await page.setViewportSize({ width: v.width - REVEAL_SHRINK_PX, height: v.height })
    } else if ((await page.evaluate(shrinkBoxInPage, REVEAL_SHRINK_PX)) === null) throw failWith(`${what}:夾具沒有 #box`)
    const w1 = (await page.evaluate(scrollerBoxInPage, strip.scroller)).width
    if (w0 - w1 < RESIZE_MIN_DELTA_PX) throw failWith(`${what}:捲動容器只變窄 ${w0 - w1}px(< ${RESIZE_MIN_DELTA_PX})`)
    await sync.awaitReveal(m, ['resize'], what)
    const s = await sync.settleEdges(m.calls, what)
    return { s, calls: s.calls - m.calls }
  }
  // 使用者自己捲(act = 滾輪或按箭頭)→ 等捲動停 → 回停下的 scrollLeft。訊號沒送到 / 沒捲 / 等不到 scrollend / 捲不到 USER_SCROLL_MIN_PX = 儀器失效
  const userScroll = async (what, act) => {
    await quiet(`${what}之前`)
    const m = await sync.markOf(what)
    const from = (await page.evaluate(scrollerBoxInPage, strip.scroller)).scrollLeft
    await act()
    const w = await page.evaluate(awaitUserScrollInPage, [strip.scroller, m, REVEAL_ARRIVE_CAP_MS])
    await page.mouse.move(1, 1)
    if (!w?.ok) throw failWith(`${what}:${w?.why === 'no-scroll' ? `這一排沒有任何 scroll 事件(使用者捲動訊號送到 ${w?.signals ?? 0} 次)—— 這台機器的${what}沒有捲這一排` : '捲了,但等不到 scrollend'}`)
    if (!(w.signals >= 1)) throw failWith(`${what}:捲動發生了,但「使用者自己捲」的訊號(wheel / 箭頭翻頁事件)一次都沒送到這一排 —— 產品無從知道是使用者捲的,這一格不能算到產品頭上`)
    const s = await sync.settleEdges(m.calls, what)
    if (Math.abs(s.scrollLeft - from) < USER_SCROLL_MIN_PX) throw failWith(`${what}:只捲了 ${Math.abs(s.scrollLeft - from).toFixed(1)}px(< ${USER_SCROLL_MIN_PX}),「捲過」沒有真的發生`)
    return { before: s.scrollLeft, scrollEvents: w.scrolls }
  }
  // 捲過之後容器變窄 → 判搶回了沒。scrollEvents = 使用者那一下捲動發了幾個 scroll 事件(1 = 瞬間;多個 = 有動畫,例:Linux 的滾輪)只記錄、不判
  const held = async (cell, anchorIndex, user, what) => {
    const { s, calls } = await shrink(what)
    const { where, res } = await measure(anchorIndex, cell)
    const v = judgeHeld({ before: user.before, after: s.scrollLeft, calls, anchorOffset: res.offset }, where)
    if (v.kind === 'instrument') throw failWith(v.text)
    push(cell, { ...v, scrollEvents: user.scrollEvents }, calls)
  }
  // 收尾:記下這一頁破法實際打到幾次(selftest 用:打到 0 次 = 破法不成立)
  const finish = async () => {
    const hits = await page.evaluate(() => window.__revealProbe?.sabotageHits ?? null)
    for (const c of cells) c.sabotageHits = hits
    return cells
  }

  // M1 / M2:掛載那一次(不歸零)。這一排到目前為止產品對它的呼叫全算(掛載那次在我們掛監聽之前)
  {
    const cell = plan[0]
    const { g, where, res } = await measure(run.selected, cell)
    expectGeometry(g, cell === 'M2' ? 'clamped-end' : 'centered', where)
    const calls = (await sync.markOf(cell)).calls
    push(cell, judgeFixtureCell(cell, res, `產品到目前為止呼叫 scrollTo ${calls} 次`), calls)
  }
  if (plan.length === 1) return finish()

  // N:新出現的已選項目 —— 插在目前這一項後面、同一次狀態更新就是選中
  const anchorN = run.selected + 1
  {
    const before = await states()
    const m = await sync.markOf('新增一項')
    if (strip.open) {
      if (!(await page.evaluate(() => { const f = window.__overflowRevealFixture; if (!f) return false; f.addAfterCurrent(); return true }))) throw failWith('N:夾具沒有掛出 window.__overflowRevealFixture.addAfterCurrent')
    } else {
      if (!(await page.$('#add'))) throw failWith('N:找不到新增鈕 #add')
      await page.click('#add')
      await page.mouse.move(1, 1)
    }
    const r = await sync.awaitReveal(m, ['mutation'], '新增一項')
    const s = await sync.settleEdges(m.calls, '新增一項')
    const after = await states()
    if (!before || !after || after.count !== before.count + 1 || !after.selected.includes(anchorN)) {
      throw failWith(`N:新增之後項目數 ${before?.count} → ${after?.count}、選中的是第 ${(after?.selected ?? []).map((i) => i + 1).join(' / ') || '(無)'} 項 —— 動作沒有造成要量的狀態(應多 1 項、第 ${anchorN + 1} 項選中)`)
    }
    const { g, where, res } = await measure(anchorN, 'N')
    expectGeometry(g, 'centered', where)
    const calls = s.calls - m.calls
    // 紅的時候講得出是哪一種(審查第 11 條 (1)):0 次 = 新項目沒有被揭露;有呼叫但要求的就是目前位置 = 捲去的是舊的那一個(剛被取消的那一項);
    // 有呼叫而且要求的是別的位置,位置卻沒到 = 呼叫沒生效
    const note = calls === 0 ? '產品這一步 0 次 scrollTo —— 新項目沒有被揭露'
      : r.moved ? `產品這一步呼叫 scrollTo ${calls} 次、要求捲到別的位置,但新項目沒有置中 —— 呼叫沒有生效`
        : `產品這一步呼叫 scrollTo ${calls} 次,但要求的就是目前的位置 —— 捲去的是舊的那一個(剛被取消的那一項),不是新項目`
    push('N', judgeFixtureCell('N', res, note), calls)
  }

  // U1:滾輪捲過 → 容器變窄 → 不搶回(上一次揭露的 = N 的新項目)
  if (plan.includes('U1')) {
    const box = await page.evaluate(scrollerBoxInPage, strip.scroller)
    const user = await userScroll('滾輪', async () => {
      await page.mouse.move(box.x, box.y)
      await page.mouse.wheel(-REVEAL_WHEEL_DELTA_PX, 0)
    })
    await held('U1', anchorN, user, '滾輪之後容器變窄')
  }

  // U3:再選一項 → 容器變窄 → 照樣置中(每次揭露把「捲過」歸零)
  let anchorU3 = null
  {
    const box = await page.evaluate(scrollerBoxInPage, strip.scroller)
    const candidates = await page.evaluate(reselectCandidatesInPage, [strip.scroller, strip.item, strip.attr, strip.on])
    const pick = pickReselect(candidates, { width: box.width, content: box.maxScroll + box.width })
    if (!pick) throw failWith(`U3:找不到「沒選中、點得到、變窄之後置中不會夾到端點」的項目(可視寬 ${box.width}px)`)
    anchorU3 = pick.i
    const m = await sync.markOf('再選一項')
    await page.mouse.click(pick.hit.x, pick.hit.y)
    await sync.awaitReveal(m, ['mutation'], '再選一項')
    await page.mouse.move(1, 1)
    await sync.settleEdges(m.calls, '再選一項')
    const st = await states()
    if (!st?.selected.includes(pick.i)) throw failWith(`U3:點了第 ${pick.i + 1} 項之後它沒有變成選中 —— 動作沒有造成要量的狀態`)
    const { s } = await shrink('再選一項之後容器變窄')
    const { g, where, res } = await measure(pick.i, 'U3')
    expectGeometry(g, 'centered', where)
    push('U3', judgeFixtureCell('U3', res), s.calls - m.calls)
  }

  // U2:按箭頭翻頁 → 容器變窄 → 不搶回(上一次揭露的 = U3 選的那一項)。挑離端點比較遠的那一邊
  if (plan.includes('U2')) {
    const box = await page.evaluate(scrollerBoxInPage, strip.scroller)
    const dir = box.scrollLeft > box.maxScroll / 2 ? 'left' : 'right'
    const arrow = page.locator(`[data-overflow-arrow="${dir}"] button`).first()
    if (await arrow.count() === 0) throw failWith(`U2:找不到「${dir === 'left' ? '向左' : '向右'}」那一邊的箭頭(scrollLeft ${box.scrollLeft} / 最大 ${box.maxScroll})`)
    const user = await userScroll('按箭頭翻頁', () => arrow.click())
    await held('U2', anchorU3, user, '箭頭翻頁之後容器變窄')
  }
  return finish()
}

// ── 夾具:「觸發晚到」兩面(selftest)—— 第 LATE_TRIGGER_FRAME 個影格才按「複製目前檢視」────────────────
// 舊判準(scrollLeft 連續 LEGACY_STILL_FRAMES 格不變)回來的時候觸發還沒發生(項目數還是原本的)= 它沒等到、會量早;
// 新判準(等觸發送達)回來的時候項目數多 1,新項目那一格綠。兩面缺一 → selftest 失敗。
async function lateTriggerControl(page, fixture) {
  const strip = FIXTURE_STRIPS.find((s) => s.key === 'tabs-scroll')
  const run = { sabotage: '', selected: REVEAL_FIXTURE_MID, flow: 'full' }
  const target = REVEAL_FIXTURE_MID + 1
  // 舊判準那一面:排點擊與起舊判準在同一次頁面函式裡(plan 第一節第 4 點)
  const legacySide = await openFixtureStrip(page, fixture, strip, run)
  const legacy = await evalWith(page, legacyStillFramesInPage, [strip.scroller, strip.item, LEGACY_STILL_FRAMES, REVEAL_ARRIVE_CAP_MS, LATE_TRIGGER_FRAME, target], measureInPage)
  if (!legacy?.ok || !legacy.g) throw legacySide.failWith(`觸發晚到(舊判準):${legacy?.why === 'missing' ? '找不到捲動容器或 #add' : '舊判準在上限內沒有回來'}`)
  const legacyCell = judgeFixtureCell('N', judge({ ...legacy.g, obstruction: maskObstruction(legacy.g.mask, legacy.g.width) }, `舊判準回來的那一格「${legacy.g.label}」`))
  // 新判準那一面:快照 → 排第 LATE_TRIGGER_FRAME 格才點 → 等觸發送達(兩次呼叫之間隔多久都不影響:快照在排之前)
  const { sync, failWith } = await openFixtureStrip(page, fixture, strip, run)
  const itemsBefore = (await page.evaluate(itemStatesInPage, [strip.scroller, strip.item, strip.attr, strip.on]))?.count
  const m = await sync.markOf('觸發晚到')
  if (!(await page.evaluate(scheduleClickAtFrameInPage, ['#add', LATE_TRIGGER_FRAME]))) throw failWith('觸發晚到(新判準):找不到 #add')
  await sync.awaitReveal(m, ['mutation'], '觸發晚到(新判準)')
  const itemsWhenReturned = (await page.evaluate(itemStatesInPage, [strip.scroller, strip.item, strip.attr, strip.on]))?.count
  await sync.settleEdges(m.calls, '觸發晚到(新判準)')
  const g = await page.evaluate(measureInPage, [strip.scroller, strip.item, target])
  if (!g) throw failWith(`觸發晚到(新判準):量不到第 ${target + 1} 項`)
  const freshCell = judgeFixtureCell('N', judge({ ...g, obstruction: maskObstruction(g.mask, g.width) }, `新判準回來的那一格「${g.label}」`))
  return {
    legacy: { frame: legacy.frame, itemsAtStart: legacy.itemsAtStart, itemsWhenReturned: legacy.itemsWhenReturned, cell: legacyCell },
    fresh: { itemsBefore, itemsWhenReturned, cell: freshCell },
  }
}

// ── 夾具:整段(一個瀏覽器、夾具只打包一次)──────────────────────────────────────────
// export 只給工程比對用(例:單獨跑一種破法、把每一格的訊息全部印出來看);閘自己的主跑與 --selftest 都從本檔呼叫
export async function scanFixture(staticDir, { runs = FIXTURE_MAIN_RUNS, lateTrigger = false } = {}) {
  const fixture = await startStorybookCssFixture(staticDir, { source: FIXTURE_SOURCE, label: '選到就露出來夾具', title: '選到就露出來夾具' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => fixture.stop() })
  const out = { runs: [], late: null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.addInitScript(installRevealProbeInPage)
    for (const run of runs) {
      const cells = []
      for (const strip of FIXTURE_STRIPS) cells.push(...(await fixtureStripRun(page, fixture, strip, run)))
      out.runs.push({ run, cells, planned: plannedFixtureKeys([run]) })
    }
    if (lateTrigger) out.late = await lateTriggerControl(page, fixture)
  } finally { await closeBrowserBetweenRounds(browser); await fixture.stop() }
  return out
}

// ── selftest ───────────────────────────────────────────────────────────────
async function selftest() {
  let ok = true
  const check = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) ok = false }
  const G = (o) => ({ left: 100, right: 160, width: 260, scrollLeft: 50, maxScroll: 300, obstruction: { left: 48, right: 48 }, arrowOverlap: false, ...o })
  // 判定表
  check(judge(G({})).ok && judge(G({})).how === 'centered', '判定表:中心正好在容器中心 → 綠(centered)')
  check(judge(G({ left: 101.5, right: 161.5 })).ok, '判定表:偏 1.5px(容差內)→ 綠')
  check(judge(G({ left: 103, right: 163 })).kind === 'off-center', '判定表:偏 3px、不在兩端 → off-center')
  check(judge(G({ left: 10, right: 70, scrollLeft: 0, obstruction: { left: 0, right: 48 } })).how === 'clamped-start', '判定表:在起點(scrollLeft 0)、項目在左半邊、完整可讀 → 合法夾住')
  check(judge(G({ left: 190, right: 250, scrollLeft: 300, obstruction: { left: 48, right: 0 } })).how === 'clamped-end', '判定表:在終點、項目在右半邊 → 合法夾住')
  check(judge(G({ left: 190, right: 250, scrollLeft: 120 })).kind === 'unreadable', '判定表:右側淡出區裡(修前 Tabs 方向鍵:落在箭頭 + 淡出底下)→ unreadable')
  check(judge(G({ arrowOverlap: true })).kind === 'unreadable', '判定表:被箭頭蓋住 → unreadable')
  check(judge(G({ left: 190, right: 250, scrollLeft: 0, obstruction: { left: 0, right: 0 } })).kind === 'off-center', '判定表:在起點但項目在右半邊(本來就該往右捲)→ 不算夾住、off-center')
  // 遮罩解析
  const M = (s) => maskObstruction(s, 300)
  check(JSON.stringify(M('linear-gradient(to right, transparent 0, transparent 32px, black 48px, black calc(100% - 48px), transparent calc(100% - 32px), transparent 100%)')) === JSON.stringify({ left: 48, right: 48 }), '遮罩:scroll 模式兩側 32 + 16 → 48 / 48')
  check(JSON.stringify(M('linear-gradient(to right, black 0, black calc(100% - 16px), transparent 100%)')) === JSON.stringify({ left: 0, right: 16 }), '遮罩:menu 模式在起點 → 0 / 16')
  check(JSON.stringify(M('linear-gradient(to right, rgba(0, 0, 0, 0) 0px, rgb(0, 0, 0) 16px, rgb(0, 0, 0) calc(100% - 16px), rgba(0, 0, 0, 0) 100%)')) === JSON.stringify({ left: 16, right: 16 }), '遮罩:瀏覽器序列化成 rgb / rgba 也認得')
  check(JSON.stringify(M('none')) === JSON.stringify({ left: 0, right: 0 }), '遮罩:沒有遮罩 → 0 / 0')
  check(M('linear-gradient(to right, red, blue)').unparsed === true, '遮罩:讀不懂的形狀 → unparsed(呼叫端當儀器失效)')
  // 揭露探針:「產品要求的位置到了沒」(同一段原始碼也送進頁面)
  check(!revealArrived({ scrollLeft: 399, max: 712, left: 400 }), '到位:要求 400、目前 399 → 還沒到')
  check(revealArrived({ scrollLeft: 233, max: 712, left: 233.00003 }), '到位:要求 233.00003(檢視器進場縮放換算出來的值)、目前 233 → 到了')
  check(revealArrived({ scrollLeft: 712, max: 712, left: 900 }) && revealArrived({ scrollLeft: 0, max: 712, left: -40 }), '到位:要求超出範圍(900 / −40)→ 夾在 0..最大之後比(瀏覽器也是這樣夾)')
  check(!revealArrived({ scrollLeft: 0, max: 712, left: 1.5 }) && revealArrived({ scrollLeft: 0.5, max: 712, left: 1.4 }), '到位:差 1.5 還沒到、差 0.9 到了(門檻 < 1px)')
  // 揭露探針:「遮罩 / 箭頭 / ⌄ 跟上捲動位置了沒」
  const scrollMask = { start: 'linear-gradient(to right, black 0, black calc(100% - 48px), transparent calc(100% - 32px), transparent 100%)', both: 'linear-gradient(to right, transparent 0, transparent 32px, black 48px, black calc(100% - 48px), transparent calc(100% - 32px), transparent 100%)' }
  const E = (o) => ({ scrollLeft: 0, maxScroll: 300, width: 260, mask: scrollMask.start, arrows: { left: false, right: true }, menu: null, calls: 1, lastLeft: null, swallow: false, resize: 1, ...o })
  check(edgesConsistent(E({}), { arrows: true }).ok, '跟上:在起點、右側淡出 + 右箭頭 → 一致')
  check(!edgesConsistent(E({ scrollLeft: 50 }), { arrows: true }).ok, '跟上:捲到 50 但遮罩 / 箭頭還是起點的樣子(React 還沒重畫)→ 還沒跟上')
  check(edgesConsistent(E({ scrollLeft: 50, mask: scrollMask.both, arrows: { left: true, right: true } }), { arrows: true }).ok, '跟上:捲到中段、兩側淡出 + 兩個箭頭 → 一致')
  check(!edgesConsistent(E({ scrollLeft: 50, mask: scrollMask.both, arrows: { left: false, right: true } }), { arrows: true }).ok && edgesConsistent(E({ scrollLeft: 50, mask: scrollMask.both, arrows: { left: false, right: true } }), { arrows: false }).ok, '跟上:左箭頭還沒出現 → 有箭頭的排還沒跟上;沒有箭頭的排不看箭頭')
  check(edgesConsistent(E({ maxScroll: 0, mask: 'none', arrows: { left: false, right: false }, menu: false }), { arrows: true }).ok && !edgesConsistent(E({ maxScroll: 0, mask: 'none', menu: true }), {}).ok, '跟上:不可捲 → 沒有遮罩、沒有 ⌄ 才一致(⌄ 還在 = 還沒跟上)')
  check(!edgesConsistent(E({ lastLeft: 40 }), { arrows: true }).ok && edgesConsistent(E({ lastLeft: 40, swallow: true }), { arrows: true }).ok, '跟上:產品要求捲到 40 還沒到 → 還沒跟上;吞掉 scrollTo 的對照組不等位置')
  check(!edgesConsistent(E({ mask: 'linear-gradient(to right, red, blue)' }), {}).ok, '跟上:讀不懂遮罩 → 不算跟上(等到上限 = 儀器失效,不是綠)')
  check(/動作沒有造成預期的觸發/.test(explainRevealWait({ why: 'no-trigger' }, ['resize'])) && /上限內沒有到/.test(explainRevealWait({ why: 'not-arrived', target: 400, max: 712, scrollLeft: 120 }, ['mutation'])) && /等不到 scrollend/.test(explainRevealWait({ why: 'no-scrollend', target: 400 }, ['mutation'])),
    '揭露探針沒等到的三種原因各有人話(觸發沒送達 / 位置沒到 / 等不到 scrollend)')
  // 幾何夠不夠驗(overflowPlan):L(右緣陣列, 可視寬) 造一排等寬 40、間距 8 的項目
  const L = (n, scW, w = 40, gap = 8) => Array.from({ length: n }, (_, i) => ({ left: i * (w + gap), right: i * (w + gap) + w, scW }))
  check(overflowPlan(L(8, 200)).enough === true, '幾何:8 項、可視寬 200(第 5 項被切)→ 夠,照天然排版量')
  check(overflowPlan(L(8, 400)).enough === false && overflowPlan(L(8, 400)).target === 164, '幾何:整排 376px 塞得進 400 → 不夠(天然排版下是儀器失效;縮放那一步自備幾何時)可視寬改成 164(第 4 項的中心:它剛好被切一半)')
  check(overflowPlan(L(8, 372)).enough === false && overflowPlan(L(8, 372)).target === 164, '幾何:只切到最後一項 → 不夠(最後一項被選時本來就夾在終點,驗不到置中),一樣改成 164')
  check(overflowPlan(L(8, 371)).enough === false && overflowPlan(L(8, 345)).enough === false && overflowPlan(L(8, 343)).enough === true, '幾何:邊界 —— 倒數第二項右緣 328,可視寬 345(328 > 345−16 不成立)不夠、343 夠')
  check(overflowPlan(L(4, 1000, 120)).target === 224, '幾何:4 項 × 120px → 中間那一項的中心 188 不夠寬,下限 = 最寬的項目 120 + 兩側遮擋 96 + 8 = 224')
  check(overflowPlan(L(3, 400, 100)).target === 204, '幾何:3 項 × 100px → 下限 204 ≤ 上限(倒數第二項右緣 208 + 8)→ 204')
  check(overflowPlan(L(3, 400, 60)).target === null && /太短/.test(overflowPlan(L(3, 400, 60)).why), '幾何:3 項 × 60px(下限 164 > 上限 136)→ 切不出來,原因講明')
  check(overflowPlan(L(2, 400)).target === null && overflowPlan([]).target === null, '幾何:只有 2 項 / 量不到項目 → 切不出來(呼叫端當儀器失效)')
  check(overflowPlan(L(8, 400)).anchor === 2 && overflowPlan(L(4, 1000, 120)).anchor === 1, '幾何:回傳預計會被滑鼠點到的那一項(8 項切在 164 → 第 3 項;4 項切在 224 → 第 2 項)')
  const runner = overflowPlan(L(8, 400, 32, 0))
  check(runner.target === 147 && runner.anchor === 3, `幾何:c55c3786 在 CI runner 的排版(8 項 × 32px、沒有間距)→ 不再切在 136(點到第 3 項、縮放只能夾在起點),改切 147、點到第 4 項(實得 ${runner.target} / 第 ${runner.anchor == null ? '?' : runner.anchor + 1} 項)`)
  const stuck = overflowPlan([{ left: 0, right: 100, scW: 400 }, { left: 108, right: 208, scW: 400 }, { left: 216, right: 236, scW: 400 }])
  check(stuck.target === 204 && stuck.anchor === null, '幾何:切得出寬度、但預計點到的那一項置中會夾在終點(最後一項太短)→ anchor null(呼叫端縮放那一格判儀器失效,不當綠燈)')
  const anchorHolds = (list) => {
    const plan = overflowPlan(list)
    if (plan.target == null || plan.anchor == null) return false
    const it = list[plan.anchor]
    const c = (it.left + it.right) / 2
    const content = list[list.length - 1].right
    return [plan.target - 1, plan.target, plan.target + 1].every((W) => {
      const want = c - W / 2
      return want > CENTER_TOLERANCE_PX && want <= content - W - CENTER_TOLERANCE_PX && resizePlan({ width: W, itemWidth: it.right - it.left, itemCentre: c, content }) !== null
    })
  }
  check([L(8, 400), L(8, 372), L(4, 1000, 120), L(3, 400, 100), L(8, 400, 32, 0)].every(anchorHolds), '幾何:回傳的寬度(實得 ±1px)下,預計點到的那一項置中不會夾在兩端、縮放也切得出寬度')
  // 置中範圍(centringWindow):範圍裡的寬度,「沒捲」與「捲到中心」一定是不同的判定(對照組才紅得起來)
  const windowHolds = (g) => {
    const win = centringWindow(g)
    if (!win) return false
    const half = g.itemWidth / 2
    return [win.lo, Math.round((win.lo + win.hi) / 2), win.hi].every((W) => {
      const base = { width: W, maxScroll: g.content - W, arrowOverlap: false }
      const unscrolled = judge({ ...base, left: g.itemCentre - half, right: g.itemCentre + half, scrollLeft: 0, obstruction: { left: 0, right: 0 } })
      const scrolled = judge({ ...base, left: W / 2 - half, right: W / 2 + half, scrollLeft: g.itemCentre - W / 2, obstruction: { left: WIDEST_OBSTRUCTION_PX, right: WIDEST_OBSTRUCTION_PX } })
      return unscrolled.ok === false && scrolled.ok === true && scrolled.how === 'centered'
    })
  }
  check([{ itemWidth: 70, itemCentre: 300, content: 520 }, { itemWidth: 62, itemCentre: 116, content: 420 }, { itemWidth: 32, itemCentre: 112, content: 256 }].every(windowHolds), '置中範圍:範圍兩端與中間的寬度 —— 沒捲(scrollLeft 0)一定判紅、捲到中心一定判 centered 且完整可讀')
  check(centringWindow({ itemWidth: 62, itemCentre: 80, content: 420 }) === null, '置中範圍:那一項太靠起點(中心 80、至少要 166px 可視寬)→ 沒有這樣的寬度')
  // 縮放退路的寬度(resizePlan):只回「改完之後那一項仍然置中、不是夾在端點」的寬度,沒有就 null
  check(resizePlan({ width: 286, itemWidth: 70, itemCentre: 300, content: 520 })?.width === 222, '縮放寬度:天然排版(可視寬 286)→ 縮 64 到 222,那一項仍需置中')
  check(resizePlan({ width: 174, itemWidth: 62, itemCentre: 116, content: 420 })?.width === 206, '縮放寬度:自備幾何 174 —— 縮 64 / 32 放不下那一項加遮擋、放寬 64 會夾在起點(116 − 119 < 0)→ 放寬 32 到 206(116 − 103 = 13,在中心)')
  check(resizePlan({ width: 174, itemWidth: 62, itemCentre: 80, content: 420 }) === null, '縮放寬度:那一項太靠起點、怎麼改都夾在起點 → null(2026-11-12 之前退而回 238 並標「不是置中」—— 那一格對有沒有捲沒有鑑別力)')
  check(resizePlan({ width: 120, itemWidth: 200, itemCentre: 300, content: 900 })?.width === 304, '縮放寬度:縮 / 放寬 64、32 都放不下那一項加遮擋 → 取範圍裡離現在最近的端點 304')
  check(resizePlan({ width: 120, itemWidth: 200, itemCentre: 110, content: 900 }) === null, '縮放寬度:放得下的寬度都會夾在起點 → null')
  check(resizePlan({ width: 136, itemWidth: 32, itemCentre: 80, content: 256 }) === null, '縮放寬度:c55c3786 在 CI runner 的幾何(自備幾何 136、點到第 3 項、中心 80)→ null(範圍 136..144 裡沒有離現在 ≥ 16px 的寬度)')
  const cutAt = (list, w) => list.map((it) => ({ ...it, scW: w }))
  check([L(8, 400), L(8, 372), L(4, 1000, 120), L(3, 400, 100)].every((l) => overflowPlan(cutAt(l, overflowPlan(l).target)).enough === true), '幾何:照回傳的可視寬切完再問一次 → 都夠(回傳值自己滿足自己的條件)')
  check(instrumentProblems({ cells: 0, nonClamped: { click: 0, keys: 0, menu: 0, resize: 0 } }).length === 5, '儀器失效:零格 + 四種輸入都沒有置中量測 → 五條')
  check(instrumentProblems({ cells: 20, nonClamped: { click: 3, keys: 9, menu: 2, resize: 4 } }).length === 0, '儀器失效:四種輸入都有置中量測 → 不報')
  // 「需要置中」數的是幾何(沒被兩端夾住),不是結果:置中成功、偏離(紅)、在淡出區但沒被夾住(紅)都算;夾住的不算
  check(needsCentring(judge(G({}))) && needsCentring(judge(G({ left: 103, right: 163 }))) && needsCentring(judge(G({ left: 190, right: 250, scrollLeft: 120 })))
    && !needsCentring(judge(G({ left: 10, right: 70, scrollLeft: 0, obstruction: { left: 0, right: 48 } }))) && !needsCentring(judge(G({ left: 190, right: 250, scrollLeft: 300, obstruction: { left: 48, right: 0 } }))),
  '需要置中的格:置中 / 偏離 3px(紅)/ 落在淡出區沒被夾住(紅)→ 算;起點夾住 / 終點夾住 → 不算(審查 A:偏離的格以前不算,產品算錯位置時地板歸零、被說成沒量到)')
  check(overflowRunVerdict({ bad: [1], floor: ['x'] }).exit === 1 && overflowRunVerdict({ bad: [1], floor: [] }).exit === 1
    && overflowRunVerdict({ bad: [], floor: ['x'] }).exit === 2 && overflowRunVerdict({ bad: [], floor: [] }).exit === 0,
  '結論先後:有產品紅 → 1(不論地板);沒有產品紅、地板沒過 → 2;都沒有 → 0')
  // 夾具那一段的純函式
  const perCell = (keys) => Object.keys(FIXTURE_CELLS).map((c) => `${c} ${keys.filter((k) => k.endsWith(`|${c}`)).length}`).join('、')
  const mainKeys = plannedFixtureKeys(FIXTURE_MAIN_RUNS)
  check(mainKeys.length === 28 && perCell(mainKeys) === 'M1 5、M2 5、N 5、U1 5、U2 3、U3 5', `夾具計畫:主跑 ${mainKeys.length} 格(${perCell(mainKeys)};U2 只有三排有箭頭)`)
  const H = (o) => judgeHeld({ before: 250, after: 250, calls: 0, anchorOffset: 166, ...o })
  check(H({}).ok === true && H({}).kind === 'held', '捲過不搶回:位置沒動、上次揭露的項目離中心 166px → 綠')
  check(H({ after: 251 }).ok === true && H({ after: 251.5, calls: 1 }).ok === false, '捲過不搶回:差 1px 算沒動、差 1.5px 算動了(產品有呼叫 → 紅)')
  check(H({ anchorOffset: 8 }).ok === true && H({ anchorOffset: -7.9 }).kind === 'instrument', '捲過不搶回:上次揭露的項目偏 8px 分得開、偏 7.9px 分不開(「沒搶回」與「搶回了」同一個樣子 → 儀器失效)')
  check(H({ after: 400, calls: 1 }).kind === 'grabbed-back' && H({ after: 400, calls: 1 }).text.includes('搶回'), '捲過不搶回:位置變了而且產品呼叫 scrollTo → 紅(搶回),訊息講出捲到哪、變成哪、呼叫幾次')
  check(H({ after: 400, calls: 0 }).kind === 'instrument', '捲過不搶回:位置變了但產品沒呼叫 → 儀器失效(使用者的捲動還沒停 / 瀏覽器夾回,不算到產品頭上)')
  const FG = (o) => ({ left: 128, right: 200, width: 328, scrollLeft: 232, maxScroll: 712, ...o })
  check(fixtureGeometry(FG({}), 'centered').ok && !fixtureGeometry(FG({ left: 20, right: 92, scrollLeft: 0 }), 'centered').ok, '夾具幾何:中間那一項置中不會夾住 → 成立;靠起點的那一項(中心 56)置中會夾在起點 → 不成立(儀器失效)')
  check(fixtureGeometry(FG({ left: 256, right: 328, scrollLeft: 712 }), 'clamped-end').ok && !fixtureGeometry(FG({ left: 132, right: 204, scrollLeft: 712 }), 'clamped-end').ok, '夾具幾何:最後一項置中超出終點 128px → 成立;只超出 4px(「夾住」與「置中」分不出來)→ 不成立')
  const RES = { ok: true, how: 'centered', offset: 0, text: 'x' }
  check(judgeFixtureCell('M1', RES).ok && !judgeFixtureCell('M2', RES).ok && judgeFixtureCell('M2', { ...RES, how: 'clamped-end' }).ok && !judgeFixtureCell('N', { ok: false, how: 'off-center', kind: 'off-center', offset: 72, text: 'y' }).ok,
    '夾具判定:M1 / N / U3 要置中、M2 要夾在終點(置中的 M2 也算紅);偏離 → 紅')
  const cand = (i, o) => ({ i, selected: false, centre: 300, width: 72, fromCentre: 40, hit: { x: 1, y: 1 }, ...o })
  const picked = pickReselect([cand(0, { selected: true, fromCentre: 0 }), cand(1, { hit: null, fromCentre: 1 }), cand(2, { centre: 60, fromCentre: 2 }), cand(3, { fromCentre: -30 }), cand(4, { fromCentre: 10 })], { width: 328, content: 1040 })
  check(picked?.i === 4 && pickReselect([cand(0, { selected: true }), cand(1, { centre: 60 })], { width: 328, content: 1040 }) === null, 'U3 挑項目:跳過已選中、點不到、變窄之後置中會夾住的,取離中心最近的(第 5 項);都不行 → null(儀器失效)')
  const ctl = [{ strip: 'tabs-scroll', cell: 'M1', ok: true, text: '' }, { strip: 'tabs-scroll', cell: 'N', ok: false, text: '' }]
  const ctlKeys = ['tabs-scroll|M1', 'tabs-scroll|N']
  check(compareFixtureControl('no-mutation', ctlKeys, ctl).length === 0
    && compareFixtureControl('no-mutation', ctlKeys, [ctl[0], { ...ctl[1], ok: true }]).length === 1
    && compareFixtureControl('no-mutation', ctlKeys, [{ ...ctl[0], ok: false }, ctl[1]]).length === 1
    && compareFixtureControl('no-mutation', ctlKeys, [ctl[0]]).length === 1
    && compareFixtureControl('no-mutation', ['tabs-scroll|M1'], ctl).length === 1,
    '破法比對:紅的集合 = 期望 → 不報;該紅沒紅 / 不該紅卻紅 / 少量一格 / 多量一格 → 各指出 1 處')
  check(fixtureInstrumentProblems([{ cell: 'M1', ok: true, calls: 1 }], 2).length === 1 && fixtureInstrumentProblems([{ cell: 'M1', ok: true, calls: 0 }, { cell: 'N', ok: true, calls: 0 }], 2).length === 1 && fixtureInstrumentProblems([{ cell: 'M1', ok: true, calls: 0 }, { cell: 'N', ok: true, calls: 1 }], 2).length === 0,
    '夾具儀器地板:格數對不上 → 報;正向格全部 0 次 scrollTo(產品換了捲動方式)→ 報;有一格記到 → 不報')
  // 經符號連結叫自己、給不存在的建置 → 必須真的跑(缺建置標記 + 結束碼 2);審查 A 2026-11-14 的 s01(只比字串時 0 行、exit 0)
  const link = missingBuildViaSymlinkControl(import.meta.url)
  check(link.ok, link.ok ? `對照組(${link.line})` : link.line)
  // 真建置
  requireStorybookBuild(path.join(STATIC, 'index.json'))
  requireFreshStorybookBuild(STATIC, SOURCES)
  const clean = await scanBuild(STATIC, { fresh: false, log: () => {} })
  if (clean === null) return ok
  check(clean.cells.every((c) => c.ok) && instrumentProblems(clean.totals).length === 0, `現況:${clean.cells.length} 格全綠、四種輸入都有置中量測`)
  // 對照組:每種輸入動作前一刻拿掉 primitive 的作用 → 每一排每種輸入都要紅
  const broken = await scanBuild(STATIC, { fresh: false, neutralize: 'before-action', log: () => {} })
  const want = STRIPS.flatMap((s) => INPUTS.filter((i) => i !== 'menu' || s.menu).map((i) => `${s.key}|${i}`))
  const red = new Set(broken.cells.filter((c) => !c.ok).map((c) => `${c.strip}|${c.input}`))
  const missed = want.filter((k) => !red.has(k))
  check(missed.length === 0, `對照組(拿掉 primitive 呼叫):${want.length} 個「排 × 輸入」應紅,${want.length - missed.length} 個紅${missed.length ? `(沒紅:${missed.join(', ')})` : ''}`)
  const quiet = { fresh: false, log: () => {} }
  // 對照組 bias(審查 A 2026-11-14 的 b05):產品照常呼叫、也真的捲到它要求的位置,只是位置整體少 REVEAL_BIAS_PX ——
  // 「量到了而且錯」:四種輸入都要有紅、紅的都是 off-center / unreadable;儀器地板必須認得這些格是「需要置中」的量測(0 條),
  // 結論必須是產品紅(結束碼 1),不是儀器失效。Chip menu 一排就有四種輸入。
  // 另一面:舊數法(只數「判成 centered 而且 ok」)在同一組結果上必須至少漏掉一種輸入 —— 證明這一組分得出新舊數法(把 needsCentring 改回去,這一格會紅)
  const biased = await scanBuild(STATIC, { ...quiet, only: ['chip-menu'], neutralize: 'bias' })
  const biasRed = biased.cells.filter((c) => !c.ok)
  const biasFloor = instrumentProblems(biased.totals)
  const biasVerdict = overflowRunVerdict({ bad: biasRed, floor: biasFloor })
  const biasRedInputs = INPUTS.filter((i) => biasRed.some((c) => c.input === i))
  const biasKinds = [...new Set(biasRed.map((c) => c.kind))]
  const oldFloorGaps = INPUTS.filter((i) => !biased.cells.some((c) => c.input === i && c.how === 'centered' && c.ok))
  check(biasVerdict.exit === 1 && biasFloor.length === 0 && biasRedInputs.length === INPUTS.length && biasKinds.every((k) => k === 'off-center' || k === 'unreadable') && oldFloorGaps.length > 0,
    `對照組(產品要求的位置整體少 ${REVEAL_BIAS_PX}px、照常捲到位):Chip menu ${biased.cells.length} 格裡 ${biasRed.length} 格紅(${biasKinds.join(' / ') || '無'};有紅的輸入 ${biasRedInputs.join('、') || '無'}),`
    + `結論 = ${biasVerdict.kind === 'product' ? '產品紅' : biasVerdict.kind === 'instrument' ? '儀器失效' : '綠'}、結束碼 ${biasVerdict.exit};地板 ${biasFloor.length} 條${biasFloor.length ? `(${biasFloor.join(';')})` : ''};`
    + `舊數法在這一組會把 ${oldFloorGaps.join('、') || '(沒有)'} 判成「置中從沒被驗過」`)
  if (biasRed.length) console.log(`    例 ${biasRed[0].text}`)

  // 夾具那一段:現況 28 格全綠 → 三種破法的矩陣(每一格被哪一種打紅、其餘破法下必須綠)→「觸發晚到」兩面。一個瀏覽器、夾具只打包一次
  const fixtureRuns = [
    ...FIXTURE_MAIN_RUNS,
    { sabotage: 'swallow', selected: REVEAL_FIXTURE_MID, flow: 'no-user-scroll' },
    { sabotage: 'swallow', selected: REVEAL_FIXTURE_LAST, flow: 'mount-only' },
    { sabotage: 'no-mutation', selected: REVEAL_FIXTURE_MID, flow: 'full' },
    { sabotage: 'mute-user-scroll', selected: REVEAL_FIXTURE_MID, flow: 'full' },
  ]
  const fx = await scanFixture(STATIC, { runs: fixtureRuns, lateTrigger: true })
  const fxGroup = (sabotage) => {
    const runs = fx.runs.filter((r) => r.run.sabotage === sabotage)
    return { cells: runs.flatMap((r) => r.cells), planned: runs.flatMap((r) => r.planned) }
  }
  const tally = (cells) => Object.keys(FIXTURE_CELLS).map((c) => [c, cells.filter((x) => x.cell === c)]).filter(([, xs]) => xs.length)
    .map(([c, xs]) => `${c} ${xs.filter((x) => !x.ok).length}/${xs.length} 紅`).join('、')
  const fxClean = fxGroup('')
  const cleanProblems = [...compareFixtureControl('', fxClean.planned, fxClean.cells), ...fixtureInstrumentProblems(fxClean.cells, fxClean.planned.length)]
  check(cleanProblems.length === 0, `夾具現況:${fxClean.cells.length} 格全綠(${tally(fxClean.cells)})${cleanProblems.length ? `;不符:${cleanProblems.join(' / ')}` : ''}`)
  for (const sabotage of Object.keys(FIXTURE_SABOTAGES)) {
    const g = fxGroup(sabotage)
    const problems = compareFixtureControl(sabotage, g.planned, g.cells)
    const unhit = [...new Set(g.cells.filter((c) => !(c.sabotageHits >= 1)).map((c) => c.strip))]
    const redCells = g.cells.filter((c) => !c.ok)
    check(problems.length === 0 && unhit.length === 0 && g.cells.length > 0,
      `對照組「${sabotage}」${FIXTURE_SABOTAGES[sabotage]}:紅 = 期望(${tally(g.cells)};紅只出現在 ${Object.keys(FIXTURE_CELLS).filter((c) => FIXTURE_CELLS[c].hitBy.includes(sabotage)).join(' / ')})`
      + `${problems.length ? `;不符:${problems.join(' / ')}` : ''}${unhit.length ? `;破法在 ${unhit.join(' / ')} 打到 0 次(產品換了機制,這個破法不成立)` : ''}`)
    if (redCells.length) console.log(`    例 ${redCells[0].text}`)
  }
  const late = fx.late
  check(late.legacy.itemsWhenReturned === late.legacy.itemsAtStart,
    `觸發晚到(第 ${LATE_TRIGGER_FRAME} 個影格才按「複製目前檢視」)· 舊判準(連續 ${LEGACY_STILL_FRAMES} 格不動):第 ${late.legacy.frame} 格就回來,那時項目數 ${late.legacy.itemsWhenReturned}(原本 ${late.legacy.itemsAtStart},觸發還沒發生)—— 它沒等到;那一刻量會判成${late.legacy.cell.ok ? '綠' : `紅(${late.legacy.cell.text})`}`)
  check(late.fresh.itemsWhenReturned === late.fresh.itemsBefore + 1 && late.fresh.cell.ok,
    `觸發晚到 · 新判準(等觸發送達):回來時項目數 ${late.fresh.itemsBefore} → ${late.fresh.itemsWhenReturned}、新項目${late.fresh.cell.ok ? '置中' : `沒置中(${late.fresh.cell.text})`}`)
  if (CONTROL_STATIC) {
    const before = await scanBuild(CONTROL_STATIC, { fresh: false, log: () => {} })
    const r = new Set(before.cells.filter((c) => !c.ok).map((c) => `${c.strip}|${c.input}`))
    const expect = ['chip-scroll|click', 'chip-menu|click', 'tabs-scroll|click', 'tabs-menu|click', 'tabs-scroll|keys', 'chip-scroll|resize', 'tabs-scroll|resize']
    const miss = expect.filter((k) => !r.has(k))
    check(miss.length === 0, `對照組(修前建置 ${path.basename(CONTROL_STATIC)}):紅 ${[...r].sort().join(' / ')}${miss.length ? `;該紅沒紅:${miss.join(', ')}` : ''}`)
  } else {
    console.log('  (沒有 --control-static:修前建置的對照組略過;CI 靠判定表與「拿掉 primitive 呼叫」注入兩面)')
  }
  return ok
}

// ── 原始碼段:程式捲動看不看「減少動態」(lib/scroll-behavior.ts;箭頭翻頁與時間欄把選到的那格捲到中間)──
const MOTION_HARNESS = `
import * as React from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { Breadcrumb, BreadcrumbList } from '@/design-system/components/Breadcrumb/breadcrumb'
import { ChipGroup, Chip } from '@/design-system/components/Chip/chip'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { Button } from '@/design-system/components/Button/button'
import { TimeColumns } from '@/design-system/components/TimePicker/time-columns'
import { Input } from '@/design-system/components/Input/input'
import { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { ItemContent, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Star } from 'lucide-react'
import { useOverflowCollapse, useOverflowIndices, useScrollEdges } from '@/design-system/hooks/use-overflow-items'
import { watchDensity } from '@/design-system/lib/watch-density'
import { sharedSizes } from '@/design-system/lib/in-step'
import { Carousel, CarouselContent, CarouselItem } from '@/design-system/components/Carousel/carousel'
import { AppShell } from '@/design-system/components/AppShell/app-shell'
import { AppShellAsideHeaderContent } from '@/design-system/components/AppShell/app-shell-aside-header'
import { AgentPanel } from '@/design-system/components/AgentPanel/agent-panel'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { ItemContent, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Toolbar, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { useToolbarKeyboard } from '@/design-system/lib/toolbar-keyboard'
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'

const w = window as any
const NAMES = ['總覽', '需求單', '排程', '附件', '簽核紀錄', '留言', '相關工單', '變更歷程', '通知設定', '權限', '匯出', '封存']
function Time() {
  const [value, setValue] = React.useState({ hours: 3, minutes: 0, seconds: 0 })
  return <div style={{ height: 163, display: 'flex' }}><TimeColumns value={value} onChange={setValue} /></div>
}
// 選中正中間那一項,__push 讓它前面的變寬(縮圖寬固定 → 前面多幾張);n = 推幾份,一份約半項
function Push({ strip }: { strip: string }) {
  const [n, setN] = React.useState(0)
  const [value, setValue] = React.useState('v6')
  w.__push = setN
  const wide = (i: number) => ({ flexShrink: 0, width: 80 + (i === 5 ? n * 40 : 0) })
  const layout = strip.endsWith('menu') ? 'menu' as const : 'scroll' as const
  if (strip === 'film') {
    const files = [...Array.from({ length: n }, (_, i) => 'x' + i), ...NAMES.map((_, i) => 'v' + i)].map((id) => ({ id, url: '/' + id + '.zip', name: id + '.zip', mimeType: 'application/zip', size: 48000 }))
    return <FileViewer files={files} open onOpenChange={() => {}} index={files.findIndex((f) => f.id === value)} onIndexChange={(i) => setValue(files[i].id)} showFilmstrip readOnly />
  }
  return <div style={{ width: 360 }}>{strip.startsWith('tabs')
    ? <Tabs value={value} onValueChange={setValue}><TabsList aria-label="工單" overflow={layout}>{NAMES.map((name, i) => <TabsTrigger key={name} value={'v' + i} style={wide(i)}>{name}</TabsTrigger>)}</TabsList></Tabs>
    : <ChipGroup type="single" layout={layout} value={value} onValueChange={(v: string) => setValue(v)}>{NAMES.map((name, i) => <Chip key={name} value={'v' + i} style={wide(i)}>{name}</Chip>)}</ChipGroup>}</div>
}
// 只換間距、尺寸都不變(BL-1316)。每一項的寬寫死,間距由 __space 換;密度那一種由外層的 data-layout-space 換
const SIX = [0, 1, 2, 3, 4, 5]
const Edges = ({ style }: any) => { const h = useScrollEdges<HTMLDivElement>(); return <div ref={h.scrollRef} data-got={String(h.canScroll)} style={{ display: 'flex', overflowX: 'auto', ...style }}>{SIX.map((n) => <i key={n} style={{ flex: 'none', width: 60 }}>{n}</i>)}</div> }
// copy = 使用端照著收起的名單又藏一次的寫法
const Folded = ({ style, copy = 'hidden', always, icons, gone, first = 60 }: any) => { const h = useOverflowCollapse<HTMLDivElement>(); const off = (n: number) => h.overflowIndices.includes(n); return <div ref={h.containerRef} data-got={h.overflowIndices.join()} style={{ display: 'flex', width: '100%', ...style }}>{SIX.map((n) => <i key={n} ref={h.registerItem(n, icons && { priority: -n, iconOnlyFallback: true })} style={{ flex: 'none', width: h.iconOnlyIndices.includes(n) ? 28 : icons ? (n < 2 ? 40 : 120) : n ? 60 : first, ...(off(n) && copy === 'style' ? { display: 'none' } : undefined) }} hidden={off(n) && copy === 'hidden'} className={off(n) && copy === 'class' ? 'hidden' : undefined}>{h.iconOnlyIndices.includes(n) ? '★' : n}</i>)}{gone && <i ref={h.registerItem(9, { priority: -9 })} className={gone === '出現' ? undefined : 'hidden'} style={{ flex: 'none', width: 60 }}>9</i>}{(always || h.hasOverflow) && <button ref={h.registerTrigger()} style={{ flex: 'none', width: 28 }}>⋯</button>}</div> }
const Slides = ({ style, item, vertical }: any) => <Carousel orientation={vertical ? 'vertical' : 'horizontal'} setApi={(api) => { w.__api = api }}><CarouselContent data-slides="" style={{ margin: 0, ...(vertical ? { height: 200 } : {}), ...style }}>{SIX.map((n) => <CarouselItem key={n} style={{ padding: 0, flexBasis: 'auto', ...item }}><div style={{ width: 200, height: 80 }}>{n}</div></CarouselItem>)}</CarouselContent></Carousel>
const SPACED: Record<string, (p: any) => React.ReactNode> = { edges: Edges, folded: Folded, slides: Slides }
// 收放停不下來時 React 丟「重畫太多次」、整塊拆掉:接住寫成字,那一列判紅,不是整支停住
class Endless extends React.Component<any, any> { state = { failed: false }; static getDerivedStateFromError() { return { failed: true } } render() { return this.state.failed ? <div data-got="停不下來" /> : this.props.children } }
function Spaced() {
  const [{ kind, width, tier, ...p }, set] = React.useState<any>({ kind: 'edges', width: 400 })
  w.__space = (next: any) => flushSync(() => set((now: any) => ({ ...now, ...next })))
  const View = SPACED[kind]
  return <div data-layout-space={tier ?? 'md'} style={{ width }}><Endless key={p.k}><View {...p} /></Endless></div>
}
// 可以捲的一排照 useOverflowIndices 說明裡的「典型用法」擺(BL-1315、BL-1327):「…」在旁邊、放不下才出現;整排不靠頁面左緣。
// most = 容器最多多寬(產品照斷點換),more = 「…」多寬(「+9」變「+10」),tail = 尾端留白,first = 第一項多寬,list = 項目外面再包一層,tier / gap = 密度與間距,scale = 外層正在縮放,scroll = 捲到哪
function Indices() {
  const [{ count, width, most, more, tail, first, list, tier, gap, scale }, set] = React.useState({ count: 0, width: 300, most: undefined, more: 40, tail: 0, first: 100, list: false, tier: 'md', gap: 0, scale: 1 })
  w.__indices = (next: any) => flushSync(() => set((now) => ({ ...now, ...next })))
  const { containerRef, registerItem, overflowIndices, hasOverflow } = useOverflowIndices<HTMLDivElement>()
  const items = Array.from({ length: count }, (_, n) => <i key={n} ref={registerItem(n)} style={{ flex: 'none', width: n ? 100 : first }}>{n}</i>)
  return <div data-got={overflowIndices.join()} data-layout-space={tier} style={{ marginLeft: 100, width, display: 'flex', transform: 'scale(' + scale + ')' }}>
    <div ref={containerRef} style={{ flex: 1, minWidth: 0, maxWidth: most, paddingRight: tail, overflowX: 'auto', display: list ? 'block' : 'flex', gap }}>{list ? <div style={{ display: 'flex' }}>{items}</div> : items}</div>
    {hasOverflow && <button style={{ flex: 'none', width: more }}>…</button>}
  </div>
}
// 有說明又有列尾的列(BL-1333):每一列都看密度
w.__watchDensity = watchDensity
w.__sharedSizes = sharedSizes
function DensityRows() {
  const [count, setCount] = React.useState(0)
  w.__rows = (n: number) => flushSync(() => setCount(n))
  return <>{Array.from({ length: count }, (_, n) => <div key={n} data-density-row="" className="flex items-start"><ItemContent label="任務" description="說明" /><ItemSuffix><i>1</i></ItemSuffix></div>)}</>
}
// 門檻附近(BL-1335):每個寬 × 每種尾端(沒有 / 一直在 / 放不下就不畫)各掛一排,整批的寬由 __edge 換;id 換了 = 重新掛上
const EDGE_NAMES = NAMES.slice(0, 5)
const PLUS = <Button variant="text" size="sm" iconOnly startIcon={Star} aria-label="新增檢視" data-plus="" />
const ENDS_OF: Record<string, any> = { bare: undefined, always: PLUS, exclusive: ({ overflowing }: any) => (overflowing ? null : PLUS) }
const EDGE_TABS = (overflow: any) => (end: string) => <Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow={overflow} endContent={ENDS_OF[end]}>{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>
const EDGE_CHIPS = (layout: any) => () => <ChipGroup type="single" layout={layout} value="總覽" onValueChange={() => {}} aria-label="工單">{EDGE_NAMES.map((n) => <Chip key={n} value={n}>{n}</Chip>)}</ChipGroup>
// 每個分頁旁都有一顆小按鈕:按鈕畫在分頁列外面、照量到的座標擺,自己另有一份監看
const EDGE_ACTIONS = () => <Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow="menu">{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n} inlineAction={<button type="button" aria-label={'移除' + n} style={{ width: 16, height: 16 }} />}>{n}</TabsTrigger>)}</TabsList></Tabs>
// 已經放不下之後,插槽自己變窄、或換了密度(BL-1335):三種模式並排,data-over = 交給產品的「放不下」
// 同一格裡一直互換的,頁面永遠畫不到下一格,量的程式也跟著卡死 → 一個觀察一格內被叫超過 ENDLESS 次就停掉它、記下來,那一列判紅
const ENDLESS = 20, NativeObserver = MutationObserver
let turn = 0
const nextTurn = () => { turn++; requestAnimationFrame(nextTurn) }
nextTurn()
w.__endless = []
w.MutationObserver = class extends NativeObserver {
  constructor(callback: MutationCallback) {
    let at = 0, calls = 0
    super((records, self) => {
      if (at !== turn) { at = turn; calls = 0 }
      if (++calls <= ENDLESS) return callback(records, self)
      self.disconnect()
      const target = records[0].target
      w.__endless.push((target instanceof Element ? target : target.parentElement)?.closest('[data-box]')?.getAttribute('data-box') ?? '不在案例裡')
    })
  }
}
// 看 6 格,每格取樣在「畫完的那一刻」(requestAnimationFrame 裡寄給自己的訊息,畫完才送到):閃一格也看得到
w.__painted = async (read: () => string[]) => {
  const passed: string[][] = []
  for (let i = 0; i < 6; i++) { await new Promise<void>((done) => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => done(); port2.postMessage(0) })); passed.push(read()) }
  return passed
}
// 換的時候只能從舊的樣子直接到新的樣子;停在別的、或途中多變一次都算錯。回空字串 = 對
w.__wrong = (old: string, passed: string[], want: string) => passed.at(-1) !== want ? passed.at(-1) + '(應為 ' + want + ')'
  : [old, ...passed].filter((look, i, all) => i > 0 && look !== all[i - 1]).length > (old === want ? 0 : 1) ? '閃了一格(' + [old, ...passed].join(' → ') + ')' : ''
function EdgeChanges() {
  const [boxes, set] = React.useState<any[]>([{ id: 0, width: 400, slot: 200, tier: 'md' }])
  w.__change = (next: any) => flushSync(() => set(next))
  return <>{boxes.flatMap((p) => (['menu', 'scroll', 'none'] as const).map((mode) => <div key={mode + p.id} data-change={mode} data-box={p.id} data-density={p.tier} style={{ width: p.width }}>
    <Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow={mode} endContent={({ overflowing }) => <button data-over={String(overflowing)} style={{ width: overflowing && p.narrow || p.slot, flex: 'none' }} />}>{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs></div>))}</>
}
// 比可視區還寬的項目,開頭要讓開左箭頭與淡出:讓多少跟著箭頭的寬走
const WIDE_NAME = '北區門市季度盤點與設備汰換追蹤專案群組'
function Rem() {
  const [{ value, mount }, set] = React.useState({ value: '總覽', mount: 0 })
  w.__rem = (next: any) => flushSync(() => set((now) => ({ ...now, ...next })))
  return <div key={mount} data-rem="" style={{ width: 200 }}><Tabs value={value} onValueChange={() => {}}><TabsList aria-label="工單" overflow="scroll">{['總覽', '需求單', '排程', WIDE_NAME, '附件'].map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs></div>
}
function Edge({ view, ends }: any) {
  const [boxes, set] = React.useState<any[]>(ends.map((end: string) => ({ id: end, end, width: 2000 })))
  w.__edge = (next: any) => flushSync(() => set(next))
  return <>{boxes.map((p) => <div key={p.id} data-edge={p.end} data-box={p.id} style={{ width: p.width, height: 60, contain: 'strict' }}>{view(p.end)}</div>)}</>
}
// 換回「放得下」會改變自己前提的兩種排法:旁邊的標題會跟著縮、尾端插槽放不下就變窄
const NARROWS = ({ overflowing }: any) => <button style={{ width: overflowing ? 28 : 120, flex: 'none' }} />
const TURNS: Record<string, () => React.ReactNode> = {
  title: () => <div style={{ display: 'flex' }}><span style={{ flex: '0 1 auto', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>旁邊的標題文字</span><div style={{ flex: '0 1 auto', minWidth: 0 }}>{EDGE_CHIPS('menu')()}</div></div>,
  ...Object.fromEntries((['menu', 'scroll', 'none'] as const).map((mode) => [mode, () => <Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow={mode} endContent={NARROWS}>{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>])),
}
// 錯的那一欄整個看得到、但不在中間:聚焦不會捲,捲到中間的是 useFormValidation 自己
function LongForm() {
  const form = useFormValidation({ initialValues: { vendor: '' }, validate: { vendor: (v: string) => (v ? undefined : '請填供應商') }, onSubmit: () => {} })
  return <div style={{ height: 300, overflowY: 'auto' }}><form data-long-form="" onSubmit={form.handleSubmit}><button type="submit">送出</button><div style={{ height: 180 }} /><Input aria-label="供應商" {...form.getInputProps('vendor')} /><div style={{ height: 600 }} /></form></div>
}
// 藏起來再切回來。__hide({ off, width }) 直接改外框的樣式:經過 React 的話,它排著的工作會搶在「讀第一格」之前把後續也畫完,量不到晚一格
const noop = () => {}
// 不收合的工具列:藏著、再出現時裡面什麼都不變,沒有別的東西會叫它重判
const PlainBar = () => { const { ref, role, ...keys } = useToolbarKeyboard<HTMLDivElement>(); return <div ref={ref} role={role} aria-label="版面" {...keys}>{['靠左', '置中', '靠右'].map((n) => <button key={n} type="button">{n}</button>)}</div> }
// 對話框開在右邊那一塊裡(並存:左邊那一條的內容照樣能用),左邊由另一段暗幕蓋
function DialogBeside({ outside }: any) {
  const [host, setHost] = React.useState<HTMLElement | null>(null), [stage, setStage] = React.useState<HTMLElement | null>(null), kept = React.useRef<HTMLButtonElement>(null), keep = React.useCallback(() => [kept.current!], [])
  return <div ref={setHost} style={{ position: 'relative', height: 480, display: 'flex' }}>
    <div style={{ width: 80 }}>{outside ? createPortal(<button type="button" data-outside="" ref={kept}>助理</button>, document.body) : <button type="button" ref={kept}>助理</button>}</div>
    <div ref={setStage} style={{ position: 'relative', flex: 1, transform: 'translateZ(0)' }} />
    {host && stage && <Dialog open persistentElements={keep}><DialogContent height="hug" portalContainer={stage} maskContainer={host} aria-describedby={undefined}><DialogHeader><DialogTitle>ENG-1042 結帳頁改版</DialogTitle></DialogHeader></DialogContent></Dialog>}
  </div>
}
function PanelOpen() { const [open, setOpen] = React.useState(false); w.__panel = setOpen; return <AppShell mainMinWidth={560} agent={<AgentPanel open={open} onClose={() => setOpen(false)}><p>回覆</p></AgentPanel>}><p>主內容</p></AppShell> }
const HIDDEN: Record<string, () => React.ReactNode> = {
  'panel-open': () => <PanelOpen />,
  'tabs-end': () => <Tabs defaultValue="需求單"><TabsList aria-label="工單" overflow="none" endContent={({ overflowing }: any) => <span>{overflowing ? '放不下' : '新增分頁'}</span>}>{NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>,
  'row-end': () => <div className="flex items-start gap-3"><ItemContent className="flex-1" label="每週摘要" description="星期一早上寄出" /><ItemSuffix><button type="button" style={{ height: 32 }}>改時間</button></ItemSuffix></div>,
  // 右側操作有 110 寬:面板最窄 320 時標題下限剩 100 多;操作量成 0 的話下限變 160、把操作擠出去
  aside: () => <div style={{ display: 'flex', gap: 8, width: 'calc(100% - 100px)', paddingInline: 'var(--layout-space-loose)' }}><AppShellAsideHeaderContent title="FE-2041 結帳頁改版" panelMinWidth={320} onClose={noop} actions={<button type="button" style={{ width: 110 }}>改狀態</button>} /></div>,
  toolbar: () => <><Toolbar aria-label="訂單工具列">{['匯出', '指派', '改狀態', '合併', '封存', '複製連結'].map((n) => <Button key={n} variant="tertiary">{n}</Button>)}</Toolbar><PlainBar /></>,
  // 420 放不下主區與助理 → 助理蓋在上面、背後鋪暗幕;1100 放得下就並排、沒有暗幕
  mask: () => <AppShell mainMinWidth={560} agent={<AgentPanelDock defaultOpen logoState="still">{({ close }: any) => <AgentPanel onClose={close}><p>回覆</p></AgentPanel>}</AgentPanelDock>}><p>主內容</p></AppShell>,
  'dialog-mask': () => <DialogBeside />,
  'dialog-mask-outside': () => <DialogBeside outside />,
  shell: () => <SidebarProvider><AppShell layout="primary-sidebar" mainMinWidth={560} sidebar={<Sidebar collapsible="icon" widthRange={{ min: 200, default: 240, max: 320 }}><SidebarContent><SidebarGroup><SidebarGroupLabel>工單</SidebarGroupLabel><SidebarGroupContent>內容</SidebarGroupContent></SidebarGroup></SidebarContent></Sidebar>}><p>主內容</p></AppShell></SidebarProvider>,
}
w.__hide = ({ off, width }: any) => { const style = document.querySelector<HTMLElement>('[data-hide]')!.style; if (off !== undefined) style.display = off ? 'none' : 'block'; if (width) style.width = width + 'px' }
const Hidden = ({ kind, off = false }: any) => <div data-hide="" style={{ width: 420, display: off ? 'none' : 'block' }}>{HIDDEN[kind]()}</div>
// 標籤列跟別的東西排在一起:[擺法, 外層 class, 前面有沒有標題]
const BESIDE: any = { '一般區塊': '', '跟標題同一排': 'flex gap-2', '靠右': 'flex justify-end', '標題在左、標籤在右': 'flex justify-between gap-2', '標題照規格寫(撐開、有下限)': 'flex gap-2', '直排靠左': 'flex flex-col items-start', '直排置中': 'flex flex-col items-center' }
const LONG_CHIP = '需要財務與法務共同確認的跨部門採購合約'
const chipRow = (layout: any, names: string[]) => <ChipGroup type="multiple" layout={layout} value={[]} onValueChange={noop} aria-label="類型">{names.map((n) => <Chip key={n} value={n}>{n}</Chip>)}</ChipGroup>
const tabsRow = (overflow: any, many = 8) => <Tabs defaultValue={NAMES[0]}><TabsList overflow={overflow}>{NAMES.slice(0, many).map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>
const BESIDE_KINDS: any = {
  wrap: () => chipRow('wrap', ['已核准', LONG_CHIP]), scroll: () => chipRow('scroll', EDGE_NAMES), menu: () => chipRow('menu', EDGE_NAMES),
  assist: () => <Chip variant="assist">{LONG_CHIP}</Chip>,
  // 一排按鈕型標籤:照 chip.spec.md 的範例寫
  list: () => <ul role="list" className="flex min-w-0 max-w-full flex-wrap gap-1">{['報價單', LONG_CHIP].map((n) => <li key={n} className="max-w-full"><Chip variant="assist">{n}</Chip></li>)}</ul>,
  'tabs-scroll': () => tabsRow('scroll'), 'tabs-menu': () => tabsRow('menu'),
  crumb: () => <Breadcrumb><BreadcrumbList items={[{ label: '採購管理', href: '#' }, { label: LONG_CHIP }]} /></Breadcrumb>,
}
const BesidePlain = () => <>{[200, 260, 320, 380, 440, 500, 560].map((width) => <div key={width} data-plain={width} className="flex gap-2" style={{ width, margin: '8px 400px' }}>
  <span className="truncate" style={{ minWidth: 80 }}>北區門市季度盤點與設備汰換追蹤</span>{tabsRow('none', 4)}<span className="shrink-0">新增</span></div>)}</>
const Beside = ({ kind }: any) => <>{[200, 264, 900].flatMap((width) => Object.keys(BESIDE).map((at) => <div key={at + width} data-beside={at + ' ' + width} className={BESIDE[at]} style={{ width, margin: '8px 400px' }}>
  {/標題/.test(at) && (/規格/.test(at) ? <span data-gives-first className="flex-1 truncate" style={{ minWidth: 80 }}>北區門市季度盤點與設備汰換追蹤</span> : <span className="shrink-0">類型</span>)}{BESIDE_KINDS[kind]()}</div>))}</>
const CASES: Record<string, () => React.ReactNode> = {
  'beside-tabs-none': () => <BesidePlain />,
  ...Object.fromEntries(Object.keys(BESIDE_KINDS).map((kind) => ['beside-' + kind, () => <Beside kind={kind} />])),
  form: () => <LongForm />,
  ...Object.fromEntries(Object.keys(HIDDEN).flatMap((kind) => [['hide-' + kind, () => <Hidden kind={kind} />], ['hide-' + kind + '-off', () => <Hidden kind={kind} off />]])),
  'edge-turns-title': () => <Edge view={(end: string) => TURNS[end]()} ends={['title']} />,
  'edge-turns-slot': () => <Edge view={(end: string) => TURNS[end]()} ends={['menu', 'scroll', 'none']} />,
  ...Object.fromEntries(['tabs-scroll', 'tabs-menu', 'chip-scroll', 'chip-menu', 'film'].map((strip) => ['push-' + strip, () => <Push strip={strip} />])),
  'edge-changes': () => <EdgeChanges />,
  ...Object.fromEntries(['menu', 'scroll', 'none'].map((mode) => ['edge-tabs-' + mode, () => <Edge view={EDGE_TABS(mode)} ends={Object.keys(ENDS_OF)} />])),
  ...Object.fromEntries(['menu', 'scroll'].map((mode) => ['edge-chips-' + mode, () => <Edge view={EDGE_CHIPS(mode)} ends={['bare']} />])),
  'edge-tabs-actions': () => <Edge view={EDGE_ACTIONS} ends={['bare']} />,
  // 選中的在中間:一跨過門檻就要捲到新的正中間
  'edge-selected': () => <Edge view={(end: string) => end === 'tabs'
    ? <Tabs defaultValue="排程"><TabsList aria-label="工單" overflow="menu">{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>
    : <ChipGroup type="single" layout="menu" value="排程" onValueChange={() => {}} aria-label="工單">{EDGE_NAMES.map((n) => <Chip key={n} value={n}>{n}</Chip>)}</ChipGroup>} ends={['tabs', 'chips']} />,
  // 收合之前按鈕先折到第二行,收好後變回一行:工具列自己的高跟著變
  'edge-toolbar': () => <Edge view={() => <Toolbar aria-label="工單">{EDGE_NAMES.map((n, i) => <ToolbarItem key={n} priority={i} menuItem={{ label: n, onSelect: noop } as any}><Button size="sm" variant="tertiary">{n}</Button></ToolbarItem>)}</Toolbar>} ends={['bare']} />,
  'edge-rem': () => <Rem />,
  // 「⌄」前面那一段留白(data-end-room):產品自己寫的尾端內距一律優先
  'edge-own-room': () => <div style={{ width: 200 }}><style>{'.own-room{padding-right:24px}'}</style>{['', 'pr-0', 'pr-6', 'md:pr-6', '[&]:pr-6', 'own-room'].map((own) => <div key={own}>
    <Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow="menu" className={own} data-own={own}>{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>
    <ChipGroup type="single" layout="menu" value="總覽" onValueChange={noop} aria-label="工單" className={own} data-own={own}>{EDGE_NAMES.map((n) => <Chip key={n} value={n}>{n}</Chip>)}</ChipGroup></div>)}
    <div className="[&_[role=tablist]]:pr-6"><Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow="menu" data-own="外層選擇器">{EDGE_NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs></div></div>,
  // 「⋯」的選單開著時收合:選單跟著變高變矮
  'edge-toolbar-open': () => <Edge view={() => <Toolbar aria-label="工單">{EDGE_NAMES.map((n, i) => <ToolbarItem key={n} priority={i} menuItem={<DropdownMenuItem>{n}</DropdownMenuItem>}><Button size="sm" variant="tertiary">{n}</Button></ToolbarItem>)}</Toolbar>} ends={['bare']} />,
  // 一直展開著、但不是「⋯」的開關(側欄開關那一類)
  'edge-toolbar-idle': () => <Edge view={() => <Toolbar aria-label="工單"><ToolbarItem menuItem={<DropdownMenuItem>側欄</DropdownMenuItem>}><Button size="sm" variant="text" aria-expanded>側欄</Button></ToolbarItem></Toolbar>} ends={['bare']} />,
  'edge-chips-pair': () => <Edge view={() => <div style={{ display: 'flex', gap: 8 }}>{[0, 1].map((n) => <div key={n} style={{ flex: '0 1 auto', minWidth: 0 }}>{EDGE_CHIPS('menu')()}</div>)}</div>} ends={['bare']} />,
  spaced: () => <Spaced />,
  indices: () => <Indices />,
  'density-rows': () => <DensityRows />,
  'page-twice': () => <Pagination total={400} defaultPageSize={10} defaultPage={6} />,
  tabs: () => <div style={{ width: 320 }}><Tabs defaultValue="總覽"><TabsList aria-label="工單" overflow="scroll">{NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs></div>,
  time: () => <Time />,
  // 群組標題:可收合 / 不可收合各一個長的、各一個短的
  labels: () => <SidebarProvider><Sidebar collapsible="none"><SidebarContent>
    {[true, false].flatMap((c) => ['long', 'short'].map((k) => <SidebarGroup key={k + c} {...(c ? { collapsible: true as const, value: k } : {})}>
      <SidebarGroupLabel data-label={k + '-' + (c ? 'collapsible' : 'plain')}>{k === 'long' ? '北區門市季度盤點與設備汰換追蹤專案群組' : '收藏'}</SidebarGroupLabel><SidebarGroupContent>內容</SidebarGroupContent>
    </SidebarGroup>))}
    <SidebarGroup><SidebarGroupLabel data-label="rich"><Star data-rich-icon="" size={16} aria-hidden /><span data-rich-text="">收藏</span><span data-rich-end="" className="ml-auto">12</span></SidebarGroupLabel><SidebarGroupContent>內容</SidebarGroupContent></SidebarGroup>
  </SidebarContent></Sidebar></SidebarProvider>,
}
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => { w.__endless = []; w.__n = (w.__n ?? 0) + 1; root.render(<TooltipProvider key={w.__n}><div data-case={id}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`
/** 捲動容器 = 從 inner 往上第一個真的捲得動的祖先;掛上記號給 traceMove 用 */
const markScroller = async (page, inner, axis) => {
  const found = await page.evaluate(([sel, x]) => {
    for (let el = document.querySelector(sel); el; el = el.parentElement) {
      const room = x ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
      if (room > 1 && /auto|scroll/.test(getComputedStyle(el)[x ? 'overflowX' : 'overflowY'])) { el.setAttribute('data-traced', ''); return true }
    }
    return false
  }, [inner, axis === 'x'])
  if (!found) throw new InstrumentError(`找不到 ${inner} 的捲動容器`)
}
// 選中的被前面的項目推出去(BL-1320):五排各量一次。推 1 份仍整顆看得到、推 6 份一定推出去
const PUSH_STRIPS = [['tabs-scroll', '[role="tab"]', 'aria-selected', 'true'], ['tabs-menu', '[role="tab"]', 'aria-selected', 'true'], ['chip-scroll', '[data-slot="chip"]', 'data-state', 'on'], ['chip-menu', '[data-slot="chip"]', 'data-state', 'on'], ['film', '[data-thumb-index]', 'aria-current', 'true']]
// 連點最右邊看得到的那一項:第一下捲完之後滑鼠底下要真的換了,才算造出情境
const twiceRow = { id: 'press-twice', group: 'press-twice', show: 'push-tabs-scroll', what: '連點一項 → 停在點的那一項,不會選到捲過來的別項', run: async ({ page, d }) => {
  const seen = []
  for (const [strip, item, attr, on] of PUSH_STRIPS) {
    await page.setViewportSize({ width: strip === 'film' ? 390 : 1200, height: 800 })
    await page.evaluate((show) => window.__show(show), `push-${strip}`)
    await page.waitForSelector(`[data-overflow-scroller] ${item}[${attr}="${on}"]`)
    await d.settle()
    const all = `[data-overflow-scroller] ${item}`
    const under = (x, y) => page.evaluate(([q, x, y]) => [...document.querySelectorAll(q)].indexOf(document.elementFromPoint(x, y)?.closest(q)), [all, x, y])
    const chosen = () => page.evaluate(([q, a, v]) => [...document.querySelectorAll(q)].findIndex((el) => el.getAttribute(a) === v), [all, attr, on])
    const box = await page.locator('[data-overflow-scroller]').boundingBox(), y = box.y + box.height / 2
    let x = box.x + box.width - 1
    const from = await chosen()
    while (x > box.x && (await under(x, y)) <= from) x -= 8
    const want = await under(x, y)
    await page.mouse.click(x, y)
    await d.settle()
    const now = await under(x, y)
    if (want <= from || now === want || now < 0) throw new InstrumentError(`${strip}:點第 ${want + 1} 項之後滑鼠底下是第 ${now + 1} 項,情境沒造出來`)
    await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 })
    await d.settle()
    seen.push([strip, want, now, await chosen()])
  }
  const wrong = seen.filter(([, want, , got]) => got !== want)
  return [seen.length === 5 && !wrong.length, (wrong.length ? wrong : seen).map(([strip, want, now, got]) => `${strip} 點第 ${want + 1} 項、第二下落在第 ${now + 1} 項,選中第 ${got + 1} 項`).join('、')]
} }
const pageTwiceRow = { id: 'page-twice', group: 'press-twice', show: 'page-twice', what: '頁碼連點 7 → 第 7 頁,不會跳到換過來的第 8 頁;下一頁連點照舊換兩頁', run: async ({ page, d }) => {
  const twice = async (box) => {
    const at = [box.x + box.width / 2, box.y + box.height / 2], name = () => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent, at)
    await page.mouse.click(...at)
    await d.settle()
    const under = await name()
    await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 })
    await d.settle()
    return [under, await page.textContent('[aria-current="page"]')]
  }
  const [under, number] = await twice(await page.locator('nav button').filter({ hasText: /^7$/ }).boundingBox())
  if (under === '7') throw new InstrumentError('點 7 之後滑鼠底下還是 7,情境沒造出來')
  const [, next] = await twice(await page.locator('nav button').last().boundingBox())
  return [number === '7' && next === '9', `頁碼:第二下落在 ${under},第 ${number} 頁(要 7);下一頁連點 → 第 ${next} 頁(要 9)`]
} }
const pushRow = (id, what, { wheel = 0, push, stays, hold, motion }) => ({ motion, id, group: 'push', show: 'push-tabs-scroll', what: `選中的被前面的推走:${what}`, run: async ({ page, d }) => {
  const seen = []
  for (const [strip, item, attr, on] of PUSH_STRIPS) {
    await page.setViewportSize({ width: strip === 'film' ? 390 : 1200, height: 800 })
    await page.evaluate((show) => window.__show(show), `push-${strip}`)
    await page.waitForSelector(`[data-overflow-scroller] ${item}[${attr}="${on}"]`)
    await d.settle()
    const look = async () => {
      const at = await page.evaluate(([i, a, v]) => [...document.querySelectorAll(`[data-overflow-scroller] ${i}`)].findIndex((el) => el.getAttribute(a) === v), [item, attr, on])
      const g = await page.evaluate(measureInPage, [0, item, at])
      if (!g) return { ok: false, offset: '沒有選中的' }
      return { ...g, ...judge({ ...g, obstruction: maskObstruction(g.mask, g.width) }) }
    }
    if (wheel) {
      const box = await page.locator('[data-overflow-scroller]').boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(wheel, 0); await d.settle()
    }
    const before = await look()
    if (wheel ? Math.abs(before.offset) < USER_SCROLL_MIN_PX : !before.ok) throw new InstrumentError(`${strip}:推之前${wheel ? '沒有捲開' : '沒有置中'}(偏 ${before.offset}px)`)
    if (hold) { const box = await page.locator(`[data-overflow-scroller] ${item}[${attr}="${on}"]`).boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down() }
    const focus = await page.evaluateHandle(() => document.activeElement)
    const [moves] = await page.evaluate(([n]) => new Promise((done) => {
      const sc = document.querySelector('[data-overflow-scroller]'), at = []
      const on = () => at.push(sc.scrollLeft); sc.addEventListener('scroll', on)
      window.__push(n)
      setTimeout(() => { sc.removeEventListener('scroll', on); done([new Set(at).size]) }, 250)
    }), [push])
    await d.settle()
    const after = await look()
    let back = true
    if (hold) {
      await page.mouse.up(); await d.settle()
      const freed = await look() // 按住時捲回指標底下的話,放開等於點它,膠囊會被取消選中
      back = hold === 'release' ? freed.ok : true
      after.offset = `${after.offset}、放開後 ${freed.offset}`
      await page.mouse.move(1, 1)
    }
    const kept = await page.evaluate((el) => document.activeElement === el, focus)
    seen.push([strip, kept && back && (stays ? Math.abs(after.scrollLeft - before.scrollLeft) <= 1 : after.ok && moves <= 1), `${before.scrollLeft} → ${after.scrollLeft}、離中心 ${after.offset}、動 ${moves} 次${kept ? '' : '、焦點變了'}`])
  }
  return [seen.every(([, ok]) => ok), seen.map(([strip, ok, text]) => `${ok ? '' : '✗'}${strip} ${text}`).join(';')]
} })
// 只換間距、每一項的尺寸都不變(BL-1316):換完要跟「換完才掛上」的一樣。換之前就跟目標相同 = 這一格量不出來
const TOKEN_GAP = { style: { gap: 'var(--layout-space-loose)' } }
const spacedRow = (id, what, kind, changes, read) => ({ id, group: 'spaced', show: 'spaced', what: `只換間距:${what}`, run: async ({ page }) => {
  const settle = () => page.evaluate(async () => { for (let i = 0; i < 12; i++) await new Promise((done) => requestAnimationFrame(done)) })
  const set = async (next) => { await page.evaluate((n) => window.__space(n), next); await settle() }
  const wrong = [], blind = []
  for (const [i, [name, base, before, after]] of changes.entries()) {
    const start = async (props, k) => { await set({ kind, style: undefined, item: undefined, vertical: false, tier: 'md', ...base, ...props, k: `${i}${k}` }); if (kind === 'slides') { await page.evaluate(() => window.__api.scrollTo(5, true)); await settle() } }
    await start(after, 'want'); const want = await page.evaluate(read)
    await start(before, 'got'); const old = await page.evaluate(read)
    await set(after); const got = await page.evaluate(read)
    const endless = [want, old, got].includes('停不下來')
    if (old === want && !endless) blind.push(name)
    if (got !== want || endless) wrong.push(`${name}:${got}(應為 ${want})`)
  }
  if (blind.length) throw new InstrumentError(`${id}:${blind.join('、')} 換之前就跟換之後一樣,量不出來`)
  return [!wrong.length, wrong.join(';') || `${changes.map(([name]) => name).join('、')} 都跟上`]
} })
const gaps = (width, small, big, tierWidth) => [
  ['變大', { width }, { style: { gap: small } }, { style: { gap: big } }], ['變小', { width }, { style: { gap: big } }, { style: { gap: small } }],
  ['跟著密度變大', { width: tierWidth, ...TOKEN_GAP }, { tier: 'md' }, { tier: 'lg' }], ['跟著密度變小', { width: tierWidth, ...TOKEN_GAP }, { tier: 'lg' }, { tier: 'md' }],
]
const GOT = () => document.querySelector('[data-got]').dataset.got
const ENDS = () => { const box = document.querySelector('[data-slides]').parentElement.getBoundingClientRect(), all = [...document.querySelectorAll('[aria-roledescription="slide"]')].map((el) => el.getBoundingClientRect()); return [all[0], all.at(-1)].map((r) => `${Math.round(r.left - box.left)},${Math.round(r.top - box.top)}`).join(' 到 ') }
const SPACED_ROWS = [
  spacedRow('spaced-carousel', '輪播停在最後一張,第一張與最後一張的位置', 'slides', [
    ...gaps(500, 8, 40, 500),
    ['直向', { width: 500, vertical: true }, { style: { gap: 8 } }, { style: { gap: 40 } }],
    ['投影片的外距', { width: 500 }, { item: { marginRight: 8 } }, { item: { marginRight: 40 } }],
    ['投影片的內距', { width: 500 }, { item: { paddingLeft: 8 } }, { item: { paddingLeft: 40 } }],
    ['外距換成一樣寬的 gap', { width: 500 }, { item: { marginRight: 40 } }, { item: {}, style: { gap: 40 } }],
  ], ENDS),
  spacedRow('spaced-edges', '捲不捲得動', 'edges', gaps(480, 8, 40, 460), GOT),
  spacedRow('spaced-collapse', '收起哪幾顆', 'folded', gaps(480, 8, 40, 460), GOT),
  // 使用端照著收起的名單又藏一次(hidden、class、樣式):掛上、停下之後一個字都不再改,收起的那幾顆三種寫法都一樣
  ...[['copied-still', false], ['copied-icons', true]].map(([id, icons]) => ({ id, group: 'spaced', show: 'spaced', what: `使用端照抄收起的名單${icons ? '、先收成只剩圖示' : ''}:停下之後不再改`, run: async ({ page }) => {
    const wrong = []
    for (let width = 100; width <= 420; width += 40) {
      const got = {}
      for (const copy of ['hidden', 'class', 'style']) {
        const [list, changes] = await page.evaluate(async ([w, how, only]) => {
          const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
          window.__space({ kind: 'folded', always: true, icons: only, copy: how, style: undefined, item: undefined, vertical: false, tier: 'md', width: w, k: `copy${how}${w}${only}` })
          await frames(12)
          let count = 0
          const see = new MutationObserver((records) => { count += records.length })
          see.observe(document.querySelector('[data-case="spaced"]'), { subtree: true, childList: true, attributes: true, characterData: true })
          await frames(8)
          see.disconnect()
          return [document.querySelector('[data-got]').dataset.got, count]
        }, [width, copy, icons])
        got[copy] = list
        if (changes || list === '停不下來') wrong.push(`寬 ${width} 用 ${copy}:停下後還改 ${changes} 次`)
      }
      if (Boolean(got.hidden) !== width < (icons ? 6 * 28 : 6 * 60)) wrong.push(`寬 ${width}:${got.hidden ? '放得下也收' : '放不下卻沒收'}`) // 六顆各 60;只剩圖示各 28(原本前兩顆 40、後面 120:別顆不算之後,剩下的換回文字就放得下)
      if (got.class !== got.hidden || got.style !== got.hidden) wrong.push(`寬 ${width}:收起的不一樣 ${JSON.stringify(got)}`)
    }
    return [!wrong.length, wrong.slice(0, 6).join(';') || '9 種寬 × 3 種寫法']
  } })),
  // 產品用 class 藏掉、寬又寫死的一顆(例:斷點藏的方形圖示鈕):不佔位、不進名單,跟沒畫一樣
  { id: 'gone-fixed', group: 'spaced', show: 'spaced', what: '產品用 class 藏掉、寬寫死的一顆:跟沒畫一樣', run: async ({ page }) => {
    const wrong = []
    for (let width = 100; width <= 420; width += 20) {
      const [none, gone] = await page.evaluate(async (w) => {
        const got = []
        for (const hide of [false, true]) {
          window.__space({ kind: 'folded', always: true, gone: hide, icons: false, copy: '不照抄', style: undefined, item: undefined, vertical: false, tier: 'md', width: w, k: `gone${hide}${w}` })
          for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done))
          got.push(document.querySelector('[data-got]').dataset.got.split(',').filter((n) => n !== '9').join())
        }
        return got
      }, width)
      if (none !== gone) wrong.push(`寬 ${width}:沒畫收「${none}」,藏掉收「${gone}」`)
    }
    return [!wrong.length, wrong.slice(0, 6).join(';') || '17 種寬都一樣']
  } },
  // 收著的那一顆產品這時才藏(寬同時變),之後別顆換個字、寬沒變:它不能又回到選單
  { id: 'gone-stays', group: 'spaced', show: 'spaced', what: '產品藏掉收著的一顆、寬也變了,之後別顆換字:它不回選單', run: async ({ page }) => {
    const wrong = []
    for (let width = 100; width <= 340; width += 20) {
      const [before, after] = await page.evaluate(async (w) => {
        const base = { kind: 'folded', always: true, icons: false, copy: '不照抄', style: undefined, item: undefined, vertical: false, tier: 'md', k: `stays${w}` }
        const got = []
        for (const [next, frames] of [[{ gone: '出現', width: 400, first: 60 }, 6], [{ gone: true, width: w }, 6], [{ first: 64 }, 6]]) {
          window.__space({ ...base, ...next })
          for (let i = 0; i < frames; i++) await new Promise((done) => requestAnimationFrame(done))
          got.push(document.querySelector('[data-got]').dataset.got)
        }
        if (!got[0].includes('9')) return ['夾具壞了:400 寬時那一顆沒有收起來', '']
        return got.slice(1)
      }, width)
      if (before.includes('9') || after.includes('9') || before.startsWith('夾具')) wrong.push(`寬 ${width}:藏掉時收「${before}」,別顆換字後收「${after}」`)
    }
    return [!wrong.length, wrong.slice(0, 6).join(';') || '13 種寬都沒有回去']
  } },
]
// 執行中加、減、變寬,都要跟「一開始就是那樣」一樣(BL-1315、BL-1327);每項 100、「…」40
const indicesRow = (id, what, steps) => ({ id, group: 'indices', show: 'indices', what: `useOverflowIndices:${what}`, run: async ({ page }) => {
  const seen = []
  for (const [step, want] of steps) {
    await page.evaluate(async ({ scroll, ...next }) => { window.__indices(next); if (scroll !== undefined) document.querySelector('[data-got] > div').scrollLeft = scroll; for (let i = 0; i < 12; i++) await new Promise((done) => requestAnimationFrame(done)) }, step)
    seen.push([JSON.stringify(step), await page.evaluate(GOT), want])
  }
  return [seen.every(([, got, want]) => got === want), seen.map(([step, got, want]) => `${step} → 看不到 [${got}](應為 [${want}])`).join(';')]
} })
const INDICES_ROWS = [
  indicesRow('indices-added', '加到放不下,「…」出現', [[{ count: 2 }, ''], [{ count: 6 }, '2,3,4,5']]),
  indicesRow('indices-removed', '拿到剛好放得下、變寬到剛好放得下,「…」收掉', [[{ count: 5 }, '2,3,4'], [{ count: 3 }, ''], [{ count: 4 }, '2,3'], [{ width: 400 }, '']]),
  indicesRow('indices-row-changed', '「…」出現之後才換容器的最大寬、「…」自己變寬,拿到剛好放得下照樣收掉', [[{ count: 4, width: 400, most: 200 }, '2,3'], [{ most: undefined }, ''], [{ count: 6 }, '3,4,5'], [{ more: 90 }, '3,4,5'], [{ count: 4 }, '']]),
  indicesRow('indices-item-grows', '項目外面包一層,其中一項自己變寬、變窄', [[{ list: true, count: 3 }, ''], [{ first: 150 }, '2'], [{ first: 100 }, '']]),
  indicesRow('indices-limit-lifted', '容器的最大寬拿掉、伸縮方式換掉,現在的寬剛好沒變,放得下就收掉', [[{ count: 2, first: 130, width: 240, most: 200 }, '1'], [{ most: undefined }, '']]),
  indicesRow('indices-gap', '項目大小都沒變、只換間距或密度,照樣重算', [[{ count: 3, width: 340, gap: 'var(--layout-space-loose)' }, ''], [{ tier: 'lg' }, '2'], [{ tier: 'md' }, ''], [{ gap: 30 }, '2'], [{ gap: 0 }, '']]),
  indicesRow('indices-scrolled', '捲動之後換成看不到的那幾項', [[{ count: 5 }, '2,3,4'], [{ scroll: 100 }, '0,3,4'], [{ scroll: 9999 }, '0,1,2']]),
  indicesRow('indices-scaled', '外層正在縮放(浮層開場)時,看不到的是同樣那幾項', [[{ count: 5, scale: 0.5 }, '2,3,4'], [{ count: 3 }, '']]),
  indicesRow('indices-tail', '只剩尾端留白超出去、沒有一項看不到,「…」收掉', [[{ count: 5, tail: 24 }, '2,3,4'], [{ count: 3 }, '']]),
]
// 很多列一起看密度(BL-1333):看密度要看整份文件的屬性,一列各掛一個的話,頁面任何一處改屬性都逐個比對
const DENSITY_ROW_STEPS = [[1000, 1], [500, 1], [0, 0], [1000, 1]]
const SHARED_ROWS = [{ id: 'density-shared', group: 'shared', show: 'density-rows', what: '一千列看密度:整頁一個觀察,全部拿掉就停、再放回來又有', run: async ({ page }) => {
  const got = await page.evaluate((steps) => {
    const { observe, disconnect } = MutationObserver.prototype, live = new Set()
    MutationObserver.prototype.observe = function (target, options) { if (target === document.documentElement && options.attributeFilter?.includes('data-density')) live.add(this); return observe.call(this, target, options) }
    MutationObserver.prototype.disconnect = function () { live.delete(this); return disconnect.call(this) }
    try { return steps.map(([rows]) => { window.__rows(rows); return [document.querySelectorAll('[data-density-row]').length, live.size] }) }
    finally { Object.assign(MutationObserver.prototype, { observe, disconnect }) }
  }, DENSITY_ROW_STEPS)
  if (got.some(([rows], i) => rows !== DENSITY_ROW_STEPS[i][0])) throw new InstrumentError(`density-shared:列數不對 ${JSON.stringify(got)}`)
  return [JSON.stringify(got) === JSON.stringify(DENSITY_ROW_STEPS), got.map(([rows, n], i) => `${rows} 列 ${n} 個(應為 ${DENSITY_ROW_STEPS[i][1]})`).join('、')]
} }, { id: 'density-callbacks', group: 'shared', show: 'density-rows', what: '看密度的人:叫的途中重新掛上只叫一次、停掉的不叫、前一個出錯後面的照樣叫到、錯有丟出來', run: async ({ page }) => {
  const got = await page.evaluate(async () => {
    const calls = { again: 0, stopped: 0, last: 0, errors: 0 }, CAP = 50, stops = [], watch = window.__watchDensity
    const onError = (event) => { calls.errors++; event.preventDefault() }
    window.addEventListener('error', onError)
    let stopAgain, stopStopped
    const again = () => { stopAgain = watch(() => { stopStopped(); if (++calls.again < CAP) { stopAgain(); again() } }) }
    again()
    stopStopped = watch(() => { calls.stopped++ })
    stops.push(watch(() => { throw new Error('density-callbacks') }), watch(() => { calls.last++ }))
    // 自己也看同一次改動:通知照掛上的先後送,輪到自己時前面的都叫完了;再排一個工作,先排的「把錯丟出來」就做完了
    await new Promise((done) => {
      const after = new MutationObserver(() => { after.disconnect(); queueMicrotask(done) })
      after.observe(document.documentElement, { attributes: true, attributeFilter: ['data-density'] })
      document.documentElement.setAttribute('data-density', 'md')
    })
    for (const stop of [stopAgain, ...stops]) stop()
    document.documentElement.removeAttribute('data-density'); window.removeEventListener('error', onError)
    return calls
  })
  return [Object.values(got).join() === '1,0,1,1', `重新掛上 ${got.again} 次、停掉的 ${got.stopped} 次、後面的 ${got.last} 次、丟出 ${got.errors} 個錯(應為 1、0、1、1)`]
} }, { id: 'sizes-shared', group: 'shared', show: 'density-rows', what: '整頁共用的尺寸觀察:一個出錯別的照樣放回、停一個不停到別人、拿掉的不再量', run: async ({ page }) => {
  const got = await page.evaluate(async () => {
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
    const box = () => document.querySelector('[data-case]').appendChild(Object.assign(document.createElement('div'), { style: 'width:100px;height:10px' }))
    const watch = (el, run) => { const sizes = window.__sharedSizes(run); sizes.observe(el); return sizes }
    const out = {}, stops = []
    // 前一個在「換過樣子」之後出錯:後一個照樣走完、放回來,錯有丟出來
    let errors = 0; const onError = (event) => { if (/sizes-shared/.test(event.message)) { errors++; event.preventDefault() } }
    window.addEventListener('error', onError)
    const [bad, good] = [box(), box()]
    stops.push(watch(bad, function* () { yield; yield; if (!errors) throw new Error('sizes-shared') }), watch(good, function* () { const was = good.style.width; yield; good.style.width = '300px'; yield; out.換過樣子 = good.offsetWidth; yield; good.style.width = was }))
    await frames(3)
    window.removeEventListener('error', onError)
    out.丟出錯 = errors; out.放回來 = good.offsetWidth
    // 同一件事看兩個地方,停掉其中一個:另一個照樣收得到
    const [one, two] = [box(), box()]; let told = 0
    const run = function* () { told++; return true }, first = watch(one, run); stops.push(watch(two, run))
    await frames(3); first.disconnect(); told = 0
    two.style.width = '150px'; await frames(3)
    out.另一個照樣 = told
    // 拿掉的子元素:下一次一起量的時候就不再量它
    const gone = box(); let reads = 0; gone.getBoundingClientRect = () => { reads++; return new DOMRect() }
    stops.push(watch(gone, run)); await frames(3); gone.remove()
    two.style.width = '160px'; await frames(3); reads = 0
    two.style.width = '170px'; await frames(3)
    out.拿掉後還量 = reads
    // 掛在 shadow root 最外層的:沒有 parentElement,但還在畫面上
    const inner = box().attachShadow({ mode: 'open' }).appendChild(Object.assign(document.createElement('div'), { style: 'width:50px;height:10px' })); let shadowed = 0
    stops.push(watch(inner, function* () { shadowed++ })); await frames(3); two.style.width = '180px'; await frames(3); shadowed = 0
    inner.style.width = '60px'; await frames(3)
    out.影子最外層 = shadowed
    for (const { disconnect } of stops) disconnect()
    return out
  })
  const want = { 換過樣子: 300, 丟出錯: 1, 放回來: 100, 另一個照樣: 1, 拿掉後還量: 0, 影子最外層: 1 }
  return [Object.entries(want).every(([key, value]) => got[key] === value), Object.entries(want).map(([key, value]) => `${key} ${got[key]}(應為 ${value})`).join('、')]
} }]
// 門檻附近(BL-1335):「⌄」、箭頭、「+」自己佔位,放不放得下的答案會改變自己的前提。變窄、變寬、那個寬重新掛上,三條路要是同一個樣子;停住之後不再動
// 每個寬各掛一排、整批一起換寬一起看:一個寬接一個寬掃要等「寬數 × 格數」,這支閘會超過 CI 的時限
const EDGE_SPAN = 60, EDGE_STEP = 4, EDGE_STILL = 60
const edgeRow = (show, what, control) => ({ id: show, group: 'edge', show, control, what: `門檻 ±${EDGE_SPAN}px,同一個寬只有一種樣子、停住後 ${EDGE_STILL} 格不再動:${what}`, run: async ({ page }) => {
  const got = await page.evaluate(async ([span, step, still]) => {
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
    const boxes = () => [...document.querySelectorAll('[data-edge]')]
    // 樣子 = 尾端與溢出工具各有哪些、捲不捲得動
    const look = (box) => {
      const tools = [...box.querySelectorAll('button:not([role="tab"]):not([role="radio"])')].map((b) => b.getAttribute('aria-label')).filter(Boolean)
      const scroller = box.querySelector('[data-overflow-scroller]') ?? box
      return `${tools.join('+') || '沒有工具'}${scroller.scrollWidth > scroller.clientWidth + 1 ? '、放不下' : ''}`
    }
    // 門檻 = 整排(含尾端)自己的寬:三種尾端各不相同,掃過的範圍要全部蓋到,門檻上下 3px 逐 px 看
    const ends = boxes().map((box) => box.dataset.edge)
    const natural = boxes().map((box) => { const items = [...box.querySelectorAll('[role="tab"],[data-slot="chip"],[data-plus]')].map((el) => el.getBoundingClientRect()); return Math.round(Math.max(...items.map((r) => r.right)) - Math.min(...items.map((r) => r.left))) })
    const from = Math.min(...natural) - span, to = Math.max(...natural) + span
    const all = new Set(natural.flatMap((n) => [-3, -2, -1, 0, 1, 2, 3].map((off) => n + off)))
    for (let width = from; width <= to; width += step) all.add(width)
    const widths = [...all].sort((a, b) => a - b)
    // 變窄、變寬:先停在兩頭,再到差一步的寬,再到那個寬;重新掛上:最後一步才出現
    const WAYS = { 變窄: [2000, step, 0], 變寬: [from - step, -step, 0], 重新掛上: [null, null, 0] }
    for (const stage of [0, 1, 2]) {
      window.__edge(Object.entries(WAYS).flatMap(([way, stops]) => stops[stage] === null ? [] : widths.flatMap((width) => ends.map((end) => ({ id: [way, end, width].join('|'), end, width: stage ? width + stops[stage] : stops[0] })))))
      await frames(4)
    }
    const looks = Object.fromEntries(boxes().map((box) => [box.dataset.box, look(box)]))
    const moves = {}
    const seen = new MutationObserver((records) => records.forEach((r) => { const id = (r.target.nodeType === 1 ? r.target : r.target.parentElement)?.closest('[data-edge]')?.dataset.box; if (id) moves[id] = (moves[id] ?? 0) + 1 }))
    seen.observe(document.querySelector('[data-case]'), { childList: true, subtree: true, attributes: true, characterData: true })
    let seenFor = 0
    while (seenFor < still && !Object.keys(moves).length) { await frames(1); seenFor++ } // 看滿固定格數:要證明「停住後沒有再動」,沒有條件可等;一動就已經判紅,不必看完
    seen.disconnect()
    return { ends, widths, looks, moves, seenFor }
  }, [EDGE_SPAN, EDGE_STEP, EDGE_STILL])
  const wrong = [], WAYS = ['變窄', '變寬', '重新掛上']
  for (const end of got.ends) {
    const at = (way, width) => got.looks[[way, end, width].join('|')]
    const looks = new Set(got.widths.map((width) => at('重新掛上', width)))
    if (looks.size < 2 || looks.has(undefined)) throw new InstrumentError(`${show} ${end}:掃過的寬只看到一種樣子(${[...looks]}),沒有跨過門檻`)
    const split = got.widths.filter((width) => new Set(WAYS.map((way) => at(way, width))).size > 1)
    if (split.length) wrong.push(`${end}:${split[0]}–${split.at(-1)}px 看怎麼來的(${split[0]}px ${WAYS.map((way) => `${way}「${at(way, split[0])}」`).join('、')})`)
    const moving = got.widths.flatMap((width) => WAYS.map((way) => ({ width, way, changes: got.moves[[way, end, width].join('|')] ?? 0 }))).filter((m) => m.changes)
    if (moving.length) { const most = moving.reduce((a, b) => (b.changes > a.changes ? b : a)); wrong.push(`${end}:${moving[0].width}–${moving.at(-1).width}px 停住還在動(${most.width}px ${most.way} 第 ${got.seenFor} 格 ${most.changes} 次)`) }
  }
  return [!wrong.length, wrong.join(';') || `${got.ends.length} 種尾端 × ${got.widths.length} 個寬(${got.widths[0]}–${got.widths.at(-1)}px)都一樣、都停住`]
} })
// 換密度再換回來(BL-1335):內距與「⌄」的寬跟著變,記著的固定開銷要重量,不然停在舊的樣子
const edgeDensityRow = (id, show, what) => ({ id, group: 'edge', show, what: `門檻附近換密度:跟在那個密度重新掛上的是同一個樣子,途中不閃:${what}`, run: async ({ page }) => {
  const got = await page.evaluate(async () => {
    const ends = [...document.querySelectorAll('[data-edge]')].map((box) => box.dataset.edge), sizes = []
    for (let width = 200; width <= 420; width += 4) for (const end of ends) sizes.push({ width, end })
    const look = () => [...document.querySelectorAll('[data-edge]')].map((box) => ['[aria-haspopup="menu"]', '[data-plus]'].map((tool, i) => box.querySelector(tool) ? '⌄+'[i] : '').join('') || '沒有工具')
    const at = async (tier, round) => {
      document.documentElement.setAttribute('data-density', tier)
      window.__edge(sizes.map((p) => ({ ...p, id: [round, p.end, p.width].join('|') })))
      return window.__painted(look)
    }
    const wrong = [], seen = new Set()
    for (const [from, to] of [['md', 'lg'], ['lg', 'md']]) {
      const old = (await at(from, from)).at(-1), got = await at(to, from), want = (await at(to, `${to} 重新掛上`)).at(-1)
      want.forEach((has, i) => { seen.add(has); const bad = window.__wrong(old[i], got.map((frame) => frame[i]), has); if (bad) wrong.push(`${sizes[i].width}px ${sizes[i].end} ${from} → ${to} ${bad}`) })
    }
    document.documentElement.removeAttribute('data-density')
    return { wrong, seen: seen.size }
  })
  if (got.seen < 2) throw new InstrumentError(`${id}:掃過的寬沒有跨過門檻`)
  return [!got.wrong.length, got.wrong.length ? `${got.wrong.length} 格:${got.wrong.slice(0, 4).join('、')}` : '都跟上']
} })
const changeRow = (id, what, modes, changes) => ({ id, group: 'edge', show: 'edge-changes', what: `已經放不下之後,${what}:跟那個樣子重新掛上的相同,途中不閃`, run: async ({ page }) => {
  const got = await page.evaluate(async ([modes, changes]) => {
    const cells = []
    for (let width = 180; width <= 480; width += 10) for (const [from, to, start = width] of changes) cells.push({ from: { slot: 28, tier: 'md', ...from, width: start }, to: { width, slot: 28, tier: 'md', ...from, ...to } })
    const at = async (when, round) => {
      window.__change(cells.map((cell, i) => ({ ...cell[when], id: `${round}${i}` })))
      return window.__painted(() => cells.flatMap((_, i) => modes.map((mode) => { const box = document.querySelector(`[data-change="${mode}"][data-box="${round}${i}"]`); return `${mode} ${box.querySelector('[data-over]').dataset.over}${box.querySelector('[aria-haspopup="menu"]') ? ' ⌄' : ''}` })))
    }
    const old = (await at('from', '換')).at(-1), got = await at('to', '換'), want = (await at('to', '重新掛上')).at(-1)
    const wrong = want.flatMap((end, i) => { const bad = window.__wrong(old[i], got.map((frame) => frame[i]), end), { to } = cells[Math.floor(i / modes.length)]; return bad ? [`${to.width}px ${JSON.stringify(to)}:${bad}`] : [] })
    return { wrong, seen: Math.min(...modes.map((_, m) => new Set(want.filter((_, i) => i % modes.length === m)).size)) }
  }, [modes, changes])
  if (got.seen < 2) throw new InstrumentError(`${id}:掃過的寬沒有跨過門檻`)
  return [!got.wrong.length, got.wrong.length ? `${got.wrong.length} 格:${got.wrong.slice(0, 3).join(';')}` : '都跟上']
} })
// 判定是當場量的:量的瞬間容器變寬,捲動位置會被夾住;平順捲動捲到尾端時不能因此停在半路
const reachRow = (id, what, show, before, scroller, group) => ({ id, group, show, motion: 'no-preference', what: `平順捲到尾端會到底:${what}`, run: async ({ page }) => {
  const got = await page.evaluate(async ([before, scroller]) => {
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)) }
    if (before) window.__change(before)
    await frames(10)
    // 每個都一起捲。被夾住再寫回去會取消捲動,但最後一格有時還是補得到底 → 不只看停在哪,途中有人改寫位置就算
    const native = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollLeft')
    const all = [...document.querySelectorAll(scroller)].map((el) => {
      const one = { el, max: el.scrollWidth - el.clientWidth, writes: 0 }
      Object.defineProperty(el, 'scrollLeft', { configurable: true, get: () => native.get.call(el), set: (to) => { one.writes++; native.set.call(el, to) } })
      return one
    })
    for (const { el, max } of all) el.scrollTo({ left: max, behavior: 'smooth' })
    const where = () => all.map(({ el }) => el.scrollLeft).join()
    for (let last = '', still = 0; still < 15;) { await frames(1); const now = where(); still = now === last ? still + 1 : 0; last = now }
    const out = all.map(({ el, max, writes }) => [Math.round(el.scrollLeft), max, writes])
    for (const { el } of all) delete el.scrollLeft
    return out
  }, [before, scroller])
  if (!got.length || got.some(([, max]) => max < 60)) throw new InstrumentError(`${id}:捲得動的距離太短(${JSON.stringify(got)})`)
  const bad = got.filter(([at, max, writes]) => writes || Math.abs(at - max) >= 1), far = got.map(([, max]) => max)
  return [!bad.length, `${got.length} 個、距離 ${Math.min(...far)}–${Math.max(...far)}px,${bad.length ? `${bad.length} 個被打斷:` : '都到底、途中沒人改寫位置'}${bad.slice(0, 4).map(([at, max, writes]) => `停在 ${at}、尾端 ${max}、途中改寫 ${writes} 次`).join(';')}`]
} })
// 量的時候放得下、換回去卻放不下:不記著就在同一格裡一直互換,整頁卡死。每個寬各掛一排,一起一 px 一 px 拖過去,每一步要在限時內畫出下一格,停住後不再動
const TURN_MS = WAIT_CAP_MS
const turnsRow = (id, what, [from, to]) => ({ id, group: 'edge', show: id, what: `逐 px 拖過門檻,每一步都停得住:${what}`, run: async ({ page }) => {
  // 最後一步(`last`)與「停住後還動幾次」在同一次呼叫裡量:分兩次的話,中間多過一格就數不到還沒停的
  const step = (more, last) => page.evaluate(async ([from, to, more, last]) => {
    const at = performance.now(), ends = [...new Set([...document.querySelectorAll('[data-edge]')].map((box) => box.dataset.edge))]
    window.__edge(ends.flatMap((end) => Array.from({ length: to - from }, (_, i) => ({ id: `${end}|${from + i}`, end, width: from + i + more }))))
    await window.__painted(() => [])
    const took = performance.now() - at
    if (!last) return took
    let moves = 0
    const seen = new MutationObserver((records) => { moves += records.length })
    seen.observe(document.querySelector('[data-case]'), { childList: true, subtree: true, attributes: true })
    await window.__painted(() => []); seen.disconnect()
    return { took, moves, looks: new Set([...document.querySelectorAll('[data-overflow-scroller]')].map((el) => el.scrollWidth > el.clientWidth + 1)).size }
  }, [from, to, more, last])
  let slowest = 0
  for (const more of [60, 3, 2, 1, 0, -1, -2, -3, -2, -1, 0]) slowest = Math.max(slowest, more === 60 ? (await step(more), 0) : await step(more))
  const { took, moves, looks } = await step(1, true)
  slowest = Math.max(slowest, took)
  if (looks < 2) throw new InstrumentError(`${id}:掃過的寬沒有跨過門檻`)
  return [slowest < TURN_MS && !moves, `${to - from} 種寬,最慢一步${slowest < TURN_MS ? '在' : '超過'} ${TURN_MS} 毫秒${slowest < TURN_MS ? '內' : ''},停住後${moves ? `還動 ${moves} 次` : '不動'}`]
} })
// 整頁一起量、一起重畫(BL-1375、BL-1376)。兩件都看次數,跟機器快慢無關
const TOGETHER_SHOWS = ['edge-chips-menu', 'edge-chips-scroll', 'edge-tabs-menu', 'edge-tabs-scroll', 'edge-tabs-none', 'edge-tabs-actions', 'edge-turns-title', 'edge-turns-slot', 'edge-toolbar']
// 在通知裡當場重畫、改到還看著的東西,瀏覽器那一輪送不完就往頁面丟一次錯誤;167 是 0 次
const quietRow = { id: 'edge-quiet', group: 'edge', show: TOGETHER_SHOWS[0], what: '跨過門檻(改寬、內容變寬、換密度、藏著改寬再放回來)時,頁面收到 0 次「ResizeObserver loop」錯誤', run: async ({ page }) => {
  const loud = [], crossed = []
  for (const show of TOGETHER_SHOWS) {
    const got = await page.evaluate(async (show) => {
      window.__show(show)
      const painted = () => window.__painted(() => []), tools = () => document.querySelectorAll('[data-edge] [aria-haspopup="menu"], [data-edge] [aria-label="向右捲動"]').length + document.querySelectorAll('[data-edge] [data-plus]').length * 1000
      while (!document.querySelector(`[data-case="${show}"] [data-edge]`)) await new Promise(requestAnimationFrame)
      const ends = [...new Set([...document.querySelectorAll('[data-edge]')].map((box) => box.dataset.edge))]
      const wide = (more) => window.__edge(ends.flatMap((end) => Array.from({ length: 45 }, (_, i) => ({ id: end + i, end, width: 180 + i * 8 + more }))))
      const spaced = (px) => { document.querySelector('[data-case]').style.letterSpacing = px }
      const count = {}, looks = new Set()
      const hear = (event) => { if (/ResizeObserver loop/.test(event.message)) count[hear.step] = (count[hear.step] ?? 0) + 1 }
      window.addEventListener('error', hear)
      for (const [step, act] of [['一開始', () => wide(0)], ['變窄', () => wide(-60)], ['變寬', () => wide(60)], ['內容變寬', () => spaced('4px')], ['內容變回來', () => spaced('')],
        ['換密度', () => document.documentElement.setAttribute('data-density', 'lg')], ['換回來', () => document.documentElement.removeAttribute('data-density')],
        ['藏起來', () => { document.querySelector('[data-case]').style.display = 'none' }], ['藏著改寬', () => wide(-60)], ['放回來', () => { document.querySelector('[data-case]').style.display = '' }]]) { hear.step = step; act(); await painted(); looks.add(tools()) }
      window.removeEventListener('error', hear)
      return { count, looks: looks.size, endless: window.__endless.length } // 換案例會清掉,所以每個案例自己收
    }, show)
    if (got.endless) loud.push(`${show}:${got.endless} 處同一格內一直互換`)
    if (got.looks > 1) crossed.push(show)
    if (Object.keys(got.count).length) loud.push(`${show}:${Object.entries(got.count).map(([step, n]) => `${step} ${n} 次`).join('、')}`)
  }
  if (crossed.length < TOGETHER_SHOWS.length - 1) throw new InstrumentError(`edge-quiet:只有 ${crossed.join('、')} 跨過門檻`) // none 模式沒有「⌄」、尾端不換的看不出來
  return [!loud.length, loud.join(';') || `${TOGETHER_SHOWS.length} 種都是 0 次`]
} }
// 看著選單外框的是定位用的那一支,那一層又比工具列淺:在尺寸通知裡收合,瀏覽器那一輪送不完。先收也不能晚一格:每一格「收起來的」都要跟選單列的一樣多
const openRow = { id: 'edge-open', group: 'edge', show: 'edge-toolbar-open', what: '「⋯」的選單開著時改寬、藏著改寬再放回來,頁面收到 0 次「ResizeObserver loop」錯誤,收起來的當格就列進選單', run: async ({ page }) => {
  await page.evaluate(async () => { window.__edge([{ id: 'bare', end: 'bare', width: 260 }]); await window.__painted(() => []) })
  await page.click('[data-edge] [aria-haspopup="menu"]')
  const got = await page.evaluate(async () => {
    const listed = () => document.querySelectorAll('[role="menuitem"]').length, folded = () => document.querySelectorAll('[data-edge] button[hidden]:not([aria-haspopup])').length
    const box = document.querySelector('[data-case]'), wide = (width) => window.__edge([{ id: 'bare', end: 'bare', width }]), loud = {}, late = [], looks = new Set()
    let at = ''
    const hear = (event) => { if (/ResizeObserver loop/.test(event.message)) loud[at] = (loud[at] ?? 0) + 1 }
    await window.__painted(() => [])
    window.addEventListener('error', hear)
    for (const hidden of [false, true]) for (const width of [180, 260, 140, 300]) {
      at = `${hidden ? '藏著改到' : '改到'} ${width}`
      if (hidden) { box.style.display = 'none'; await window.__painted(() => []) }
      wide(width)
      if (hidden) { await window.__painted(() => []); box.style.display = '' }
      const passed = await window.__painted(() => [listed(), folded()])
      looks.add(listed())
      const wrong = passed.findIndex(([a, b]) => a !== b || a !== passed.at(-1)[0])
      if (wrong >= 0) late.push(`${at} 第 ${wrong + 1} 格選單 ${passed[wrong][0]} 列、收起來 ${passed[wrong][1]} 顆`)
    }
    window.removeEventListener('error', hear)
    return { loud, late, looks: [...looks] }
  })
  if (got.looks.length < 3 || got.looks.includes(0)) throw new InstrumentError(`edge-open:選單的列數只出現過 ${got.looks.join('、')}`)
  const loud = Object.entries(got.loud).map(([at, n]) => `${at} ${n} 次`)
  return [!loud.length && !got.late.length, [...loud, ...got.late].join(';') || `選單 ${got.looks.join('、')} 列之間換,都是 0 次、當格就對`]
} }
// 夾具自己每一格也會排一次,所以跟同一顆收起來的時候比,多出來的才是工具列排的
const idleRow = { id: 'edge-idle', group: 'edge', show: 'edge-toolbar-idle', what: '工具列裡有一直展開著的開關、放著不動:每一格都不多做事', run: async ({ page }) => {
  const [open, shut] = await page.evaluate(async () => {
    const ask = window.requestAnimationFrame, toggle = document.querySelector('[data-edge] [aria-expanded="true"]')
    const perFrame = async () => {
      await window.__painted(() => [])
      let asked = 0
      window.requestAnimationFrame = (then) => { asked++; return ask.call(window, then) }
      for (let i = 0; i < 20; i++) await new Promise((done) => ask.call(window, done))
      window.requestAnimationFrame = ask
      return Math.round(asked / 20)
    }
    const open = await perFrame()
    toggle.setAttribute('aria-expanded', 'false')
    return [open, await perFrame()]
  })
  return [open === shut, `每一格多排 ${open - shut} 次`]
} }
// 一排各自「換樣子、量、放回、重畫」的話,瀏覽器的排版次數跟著排數長(修前每多一排多 2–8 次);一起做就跟排數無關
const TOGETHER_FEW = 5, TOGETHER_MANY = 25
// 改寬本身 1 次。結論不會變(內容沒變、空間只變小)就不該再換樣子量、也不該再放探針
const TOGETHER_STILL = 2
const togetherRow = { id: 'edge-together', group: 'edge', show: TOGETHER_SHOWS[0], what: `改寬時的排版次數不跟著排數長(${TOGETHER_FEW} 排對 ${TOGETHER_MANY} 排);一直放不下、只是更窄時最多 ${TOGETHER_STILL} 次`, run: async ({ page }) => {
  const cdp = await page.context().newCDPSession(page), grew = [], size = page.viewportSize()
  await cdp.send('Performance.enable')
  const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
  for (const show of TOGETHER_SHOWS.filter((id) => !/none|turns-slot|toolbar/.test(id))) {
    const per = {}
    for (const rows of [TOGETHER_FEW, TOGETHER_MANY]) {
      const wide = (width) => page.evaluate(async ([show, rows, width]) => {
        if (width === null) window.__show(show)
        while (!document.querySelector(`[data-case="${show}"] [data-edge]`)) await new Promise(requestAnimationFrame)
        if (width !== undefined) window.__edge(Array.from({ length: rows }, (_, i) => ({ id: i, end: show === 'edge-turns-title' ? 'title' : 'bare', width: width ?? 900 })))
        await window.__painted(() => [])
      }, [show, rows, width])
      await wide(null)
      for (const [step, act, before] of [['變窄', () => wide(200)], ['還是窄', () => wide(190)], ['視窗變窄', async () => { await page.setViewportSize({ ...size, width: 400 }); await wide() }, () => wide('50vw')], ['變寬', () => wide(900)]]) {
        if (before) await before()
        const from = await layouts()
        await act();
        (per[step] ??= []).push(await layouts() - from)
      }
      await page.setViewportSize(size)
    }
    if (!Object.values(per).every(([few]) => few > 0)) throw new InstrumentError(`edge-together ${show}:沒有排版(${JSON.stringify(per)})`)
    if (per.還是窄[1] > TOGETHER_STILL) grew.push(`${show} 還是窄 ${per.還是窄[1]} 次`)
    for (const [step, [few, many]] of Object.entries(per)) if ((many - few) / (TOGETHER_MANY - TOGETHER_FEW) >= 0.5) grew.push(`${show} ${step} ${few} → ${many} 次`)
  }
  await cdp.detach()
  return [!grew.length, grew.join(';') || '每一種、每一步都一樣多']
} }
// 重畫改到的寬不等下一格:跨過門檻、多出「⌄」的那一格,選中的已經在新的正中間
const revealedRow = { id: 'edge-revealed', group: 'edge', show: 'edge-selected', what: '變窄到多出「⌄」的那一格,選中的就在新的位置,不晚一格', run: async ({ page }) => {
  const got = await page.evaluate(async () => {
    const boxes = (more) => ['tabs', 'chips'].flatMap((end) => Array.from({ length: 40 }, (_, i) => ({ id: end + i, end, width: 200 + i * 6 + more })))
    const look = () => [...document.querySelectorAll('[data-edge]')].map((box) => Math.round(box.querySelector('[data-overflow-scroller]').scrollLeft) + (box.querySelector('[aria-haspopup="menu"]') ? ' ⌄' : ''))
    window.__edge(boxes(60))
    const old = (await window.__painted(look)).at(-1)
    window.__edge(boxes(0))
    const passed = await window.__painted(look)
    return passed.at(-1).map((end, i) => ({ box: boxes(0)[i], end, first: passed[0][i], crossed: end.endsWith('⌄') && !old[i].endsWith('⌄') }))
  })
  if (got.filter((one) => one.crossed && parseInt(one.end) > 0).length < 4) throw new InstrumentError('edge-revealed:跨過門檻又要捲的太少')
  const late = got.filter((one) => one.first !== one.end)
  return [!late.length, late.length ? `${late.length} 個晚一格(${late.slice(0, 3).map(({ box, first, end }) => `${box.id} ${box.width}px 第一格 ${first} → ${end}`).join('、')})` : `${got.length} 個第一格就對`]
} }
// 預留寬記著上次的(拖寬時不必每一步重量);變數寫 rem,改根字級時要重量
const remRow = { id: 'edge-rem', group: 'edge', show: 'edge-rem', what: '改了根字級再選比可視區還寬的項目:捲到的位置跟重新掛上一樣', run: async ({ page }) => {
  const got = await page.evaluate(async (wide) => {
    const painted = () => window.__painted(() => []), at = () => Math.round(document.querySelector('[data-rem] [data-overflow-scroller]').scrollLeft), out = []
    window.__rem({ value: wide }); await painted()
    for (const [i, size] of ['24px', '16px', '20px'].entries()) {
      document.documentElement.style.fontSize = size; await painted()
      window.__rem({ value: '總覽' }); await painted(); window.__rem({ value: wide }); await painted()
      const live = at()
      window.__rem({ mount: i + 1 }); await painted()
      out.push([size, live, at()])
    }
    document.documentElement.style.fontSize = ''
    return out
  }, '北區門市季度盤點與設備汰換追蹤專案群組')
  if (new Set(got.map(([, , fresh]) => fresh)).size < 2 || got.some(([, , fresh]) => fresh < 1)) throw new InstrumentError(`edge-rem:改字級量不出差別(${JSON.stringify(got)})`)
  const wrong = got.filter(([, live, fresh]) => Math.abs(live - fresh) > 1)
  return [!wrong.length, got.map(([size, live, fresh]) => `${size} 捲到 ${live}(重新掛上 ${fresh})`).join('、')]
} }
const ownRoomRow = { id: 'edge-own-room', group: 'edge', show: 'edge-own-room', what: '「⌄」出現時,產品自己寫的尾端內距(class、帶條件的 class、自訂樣式、外層選擇器)照產品的;沒寫的有留白', run: async ({ page }) => {
  const got = await page.evaluate(async () => {
    await window.__painted(() => [])
    return [...document.querySelectorAll('[data-own]')].map((el) => [el.getAttribute('role') === 'tablist' ? '頁籤' : '膠囊', el.dataset.own, parseFloat(getComputedStyle(el).paddingRight), el.scrollWidth > 200])
  })
  if (got.length !== 13 || got.some(([, , , over]) => !over)) throw new InstrumentError(`edge-own-room:沒有都放不下(${JSON.stringify(got)})`)
  const wrong = got.filter(([, own, px]) => (own === '' ? !(px > 0) : px !== (own === 'pr-0' ? 0 : 24)))
  return [!wrong.length, (wrong.length ? wrong : got).map(([kind, own, px]) => `${kind} ${own || '沒寫'} ${px}`).join('、')]
} }
const EDGE_ROWS = [
  quietRow, openRow, idleRow, togetherRow, revealedRow, remRow, ownRoomRow,
  turnsRow('edge-turns-title', '膠囊「⌄」跟會縮的標題同一排', [430, 530]), turnsRow('edge-turns-slot', '尾端插槽放不下就變窄', [230, 420]),
  reachRow('edge-reach-end', '分頁 menu、scroll,尾端有插槽', 'edge-changes', Array.from({ length: 32 }, (_, i) => ({ id: i, width: 120 + i * 3, slot: 28, tier: 'md' })), '[data-overflow-scroller]', 'edge'),
  changeRow('edge-slot-changes', '尾端插槽自己變窄變寬', ['menu', 'scroll'], [[{ slot: 200 }, { slot: 28 }], [{ slot: 28 }, { slot: 200 }]]),
  // 340:插槽變窄之後剛好放得下、寬的還放不下,捲動區已經跟著內容寬,外框再變寬它自己不會動
  changeRow('edge-slot-returns', '插槽只是變窄(同一顆按鈕)、外框再變寬', ['menu', 'scroll', 'none'], [[{ slot: 120, narrow: 28 }, {}, 340]]),
  changeRow('edge-density-all', '換密度', ['menu', 'scroll', 'none'], [[{ tier: 'md' }, { tier: 'lg' }], [{ tier: 'lg' }, { tier: 'md' }]]),
  edgeDensityRow('edge-density', 'edge-tabs-menu', '分頁「⌄」'), edgeDensityRow('edge-density-none', 'edge-tabs-none', '分頁不處理溢出'), edgeRow('edge-tabs-menu', '分頁「⌄」'), edgeRow('edge-tabs-scroll', '分頁箭頭'), edgeRow('edge-tabs-none', '分頁不處理溢出'), edgeRow('edge-chips-menu', '膠囊「⌄」'), edgeRow('edge-chips-pair', '同一排兩組膠囊,各有「⌄」'), edgeRow('edge-chips-scroll', '膠囊箭頭(疊在內容上、不佔位,對照)', true)]
// 任何一列:有停不下來的就紅,不管最後停在哪個樣子
const stops = (row) => ({ ...row, run: async (ctx) => { const [ok, detail] = await row.run(ctx), endless = await ctx.page.evaluate(() => window.__endless); return [ok && !endless.length, endless.length ? `${endless.length} 處同一格內一直互換(${endless.slice(0, 3).join('、')});${detail}` : detail] } })
// 藏起來再切回來:真正畫出來的第一格(在那一格的 rAF 裡送訊息,畫完才輪到它讀)要跟停下後一樣。
// 三種:同寬(還要沿用同一批元素:箭頭、指示點沒有拆掉重掛)、藏著時換寬、一開始就藏著
const HIDE_PRINT = () => [...document.querySelectorAll('[data-hide] *')].flatMap((el) => {
  const b = el.getBoundingClientRect(), css = getComputedStyle(el)
  if (!b.width || !b.height || css.visibility === 'hidden' || css.opacity === '0') return []
  const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('')
  return [`${el.tagName.toLowerCase()}${el.hasAttribute('role') ? `[${el.getAttribute('role')}]` : ''}${el.matches('[data-hide] [role="toolbar"] button, [data-hide] [role="group"] button') ? `停點 ${el.tabIndex}` : ''}${own ? `「${own}」` : ''} ${[b.x, b.y, b.width, b.height].map(Math.round).join(',')}`]
})
const hideRow = (kind, what, wide, { remounts = false, quiet = false } = {}) => ({ id: `hide-${kind}`, group: 'hide', show: `hide-${kind}`, what: `藏起來再切回來:${what}`, run: async ({ page, d }) => {
  const back = (width) => page.evaluate(([source, w]) => new Promise((done) => {
    const print = new Function(`return (${source})()`)
    window.__hide({ width: w })
    requestAnimationFrame(() => {
      window.__hide({ off: false })
      const painted = new MessageChannel()
      painted.port1.onmessage = () => done(print())
      painted.port2.postMessage(0)
    })
  }), [HIDE_PRINT.toString(), width])
  const wrong = []
  const judgeFirst = async (name, width) => {
    const first = await back(width)
    await d.settle()
    const end = await page.evaluate(HIDE_PRINT)
    if (end.length < 3) throw new InstrumentError(`${kind}:切回來沒有東西`)
    const late = end.filter((x) => !first.includes(x)), old = first.filter((x) => !end.includes(x))
    if (late.length || old.length) wrong.push(`${name}:第一格少 ${late.length}、多 ${old.length}(${[...late, ...old].slice(0, 2).join(';')})`)
    return end.join()
  }
  await page.evaluate(() => { window.__loops = 0; window.addEventListener('error', window.__countLoops ??= (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }) })
  const before = (await page.evaluate(HIDE_PRINT)).join()
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-hide] *')) el.__kept = true; window.__hide({ off: true }) })
  await d.settle()
  if (await judgeFirst('同寬', 420) !== before) wrong.push('同寬:停下後不是藏之前的樣子')
  const fresh = await page.evaluate(() => [...document.querySelectorAll('[data-hide] *')].filter((el) => !el.__kept).length)
  if (fresh && !remounts) wrong.push(`同寬:${fresh} 個元素拆掉重掛`)
  await page.evaluate(() => window.__hide({ off: true }))
  await d.settle()
  if (await judgeFirst('藏著時換寬', wide) === before) throw new InstrumentError(`${kind}:換寬度之後一模一樣,量不出來`)
  await page.evaluate((show) => window.__show(show), `hide-${kind}-off`)
  await page.waitForSelector('[data-hide]', { state: 'attached' })
  await d.settle()
  if (await judgeFirst('一開始就藏著', 420) !== before) wrong.push('一開始就藏著:停下後跟一直看得到的不一樣')
  const loops = await page.evaluate(() => window.__loops)
  if (quiet && loops) wrong.push(`頁面多收到 ${loops} 次「ResizeObserver loop」錯誤`)
  return [!wrong.length, wrong.join(';') || '同寬、換寬、一開始就藏著,第一格都對']
} })
// 標籤列放進六種擺法 × 三種寬:外框與看得到的標籤都在外層裡;放不下的捲動、選單排法真的捲得動(有箭頭 / 「⌄」),放得下就照自己的寬、不撐滿
// room = 捲動容器照規格左右外推的寬(分頁 4px,tabs.spec.md「焦點框的位置」)
const besideRow = (kind, what, more = '', room = 0) => ({ id: `beside-${kind}`, group: 'beside', show: `beside-${kind}`, what: `跟別的東西排在一起,${what}:不凸出外層,會縮的標題先縮到下限`, run: async ({ page }) => {
  await page.waitForFunction(() => document.querySelectorAll('[data-beside]').length === 21)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const bad = await page.evaluate(([more, room]) => [...document.querySelectorAll('[data-beside]')].flatMap((outer) => {
    const at = outer.dataset.beside, o = outer.getBoundingClientRect(), row = outer.lastElementChild, out = []
    const past = (el) => { const b = el.getBoundingClientRect(); return Math.round(Math.max(b.right - o.right, o.left - b.left)) }
    const scroller = [...row.querySelectorAll('*')].find((el) => /auto|scroll/.test(getComputedStyle(el).overflowX))
    const over = Math.max(past(row), ...(scroller ? [past(scroller) - room] : [...row.querySelectorAll('button, li')].map(past)))
    if (over > 0) out.push(`${at}:凸出 ${over}px`)
    const tight = !at.endsWith('900')
    if (more && !!outer.querySelector(more) !== tight) out.push(`${at}:${tight ? '放不下卻沒有' : '放得下卻有'}捲動工具`)
    const title = outer.querySelector('[data-gives-first]')?.getBoundingClientRect().width
    if (tight && title > 81) out.push(`${at}:標題還有 ${Math.round(title)}px、沒縮到下限 80,標籤就先讓`)
    if (!tight && outer.className && row.getBoundingClientRect().width > 860) out.push(`${at}:放得下卻撐滿`)
    return out
  }), [more, room])
  return [bad.length === 0, bad.join(';') || '七種擺法 × 三種寬都在外層裡,標題先縮到下限']
} })
const besidePlain = { id: 'beside-tabs-none', group: 'beside', show: 'beside-tabs-none', what: '不會捲的分頁夾在可截字的標題與鈕中間:標題還能縮就不凸出,分頁不蓋到鈕', run: async ({ page }) => {
  await page.waitForFunction(() => document.querySelectorAll('[data-plain]').length === 7)
  const seen = await page.evaluate(() => [...document.querySelectorAll('[data-plain]')].map((outer) => {
    const [title, , button] = [...outer.children].map((el) => el.getBoundingClientRect()), last = [...outer.querySelectorAll('[role=tab]')].at(-1).getBoundingClientRect()
    return { width: outer.dataset.plain, spare: Math.round(title.width - 80), out: Math.round(button.right - outer.getBoundingClientRect().right), over: Math.round(last.right - button.left) }
  }))
  if (!seen.some((s) => s.spare > 1)) throw new InstrumentError(`beside-tabs-none:七種寬裡要有標題還能縮的,才量得到(${JSON.stringify(seen)})`)
  const bad = seen.flatMap((s) => [...(s.spare > 1 && s.out > 1 ? [`${s.width}:標題還能縮 ${s.spare}px,卻凸出 ${s.out}px`] : []), ...(s.over > 0 ? [`${s.width}:最後一個分頁蓋到鈕 ${s.over}px`] : [])])
  return [bad.length === 0, bad.join(';') || '七種寬都沒蓋到鈕,標題先縮到下限']
} }
const BESIDE_ROWS = [
  besideRow('wrap', '換行的標籤列有一個長字'),
  besideRow('scroll', '捲動的標籤列', 'button[aria-label="向右捲動"]'),
  besideRow('menu', '帶選單的標籤列', 'button[aria-haspopup="menu"]'),
  besideRow('assist', '單獨一顆按鈕型標籤,字很長'),
  besideRow('list', '一排按鈕型標籤,有一個長字'),
  besideRow('tabs-scroll', '捲動的分頁', 'button[aria-label="向右捲動"]', 4),
  besideRow('tabs-menu', '帶選單的分頁', 'button[aria-haspopup="menu"]', 4),
  besidePlain,
  besideRow('crumb', '最後一層很長的麵包屑'),
]
const MOTION_ROWS = [
  hideRow('tabs-end', '分頁列尾端跟著「放不下」換的內容', 1100, { quiet: true }),
  hideRow('row-end', '高的列尾對兩行中間', 700, { quiet: true }),
  hideRow('aside', '側邊面板的標題', 700, { quiet: true }),
  hideRow('shell', '整頁框架的側欄', 1100, { quiet: true }),
  hideRow('toolbar', '工具列的身分與收起幾顆', 1100, { quiet: true }),
  // 助理藏著時要放掉整頁抑制,暗幕跟著拿掉,所以再出現時是新的一份
  hideRow('mask', 'AI 助理蓋在上面時背後的暗幕', 1100, { remounts: true, quiet: true }),
  hideRow('dialog-mask', '並存對話框背後、對話框那一塊以外的暗幕', 700, { quiet: true }),
  { id: 'hide-mask-focus', group: 'hide', show: 'hide-mask', what: '助理蓋在上面 → 藏 → 藏著時變寬 → 切回來變並排:停在外面的焦點不被抓進助理', run: async ({ page, d }) => {
    await page.evaluate(() => window.__hide({ off: true }))
    await d.settle()
    const on = await page.evaluate(() => { const b = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'elsewhere', textContent: '外面' })); b.focus(); return document.activeElement === b })
    if (!on) throw new InstrumentError('外面的按鈕接不到焦點')
    await page.evaluate(() => window.__hide({ off: false, width: 1100 }))
    await d.settle()
    const at = await page.evaluate(() => { const a = document.activeElement, out = a.id === 'elsewhere'; document.getElementById('elsewhere').remove(); return out ? '外面的按鈕' : a.outerHTML.slice(0, 80) })
    return [at === '外面的按鈕', `焦點在 ${at}`]
  } },
  { id: 'hide-panel-open', group: 'hide', show: 'hide-panel-open', what: '助理用 open 控制、一開始關著 → 打開後蓋在上面:背後有暗幕、主區擋住;關掉就放開', run: async ({ page, d }) => {
    const read = async (open) => { await page.evaluate((o) => window.__panel(o), open); await d.settle(); return page.evaluate(() => `暗幕 ${document.querySelectorAll('[data-agent-panel-scrim]').length ? '有' : '無'}、主區${document.getElementById('app-shell-main').closest('[inert]') ? '擋住' : '沒擋'}`) }
    const seen = [await read(true), await read(false), await read(true)]
    return [seen.join() === '暗幕 有、主區擋住,暗幕 無、主區沒擋,暗幕 有、主區擋住', seen.join(' → ')]
  } },
  { id: 'hide-dialog-mask-rate', group: 'hide', show: 'hide-dialog-mask-outside', what: '並存對話框藏、切回 5 次,要保留的那一塊留在外面一直在動:每一格重算的次數不增加', run: async ({ page }) => {
    const rate = () => page.evaluate(async () => {
      const el = document.querySelector('[data-outside]'), frame = () => new Promise(requestAnimationFrame)
      if (el.__asked === undefined) { const ask = el.getAnimations; el.__asked = 0; el.getAnimations = (...a) => { el.__asked++; return ask.apply(el, a) }; el.animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 1000, iterations: Infinity }); el.style.width = '60px' }
      for (let i = 0; i < 5; i++) await frame()
      const from = el.__asked
      for (let i = 0; i < 20; i++) await frame()
      return (el.__asked - from) / 20
    })
    const before = await rate()
    if (before < 1) throw new InstrumentError(`保留的那一塊在動,暗幕卻沒有跟著算(每格 ${before} 次)`)
    await page.evaluate(async () => { const two = async () => { for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame) }; for (let i = 0; i < 5; i++) { window.__hide({ off: true }); await two(); window.__hide({ off: false }); await two() } })
    const after = await rate()
    return [after <= before + 0.5, `每格 ${before} 次 → ${after} 次`]
  } },
  pushRow('push-out', '推出去了 → 一次捲回中間(一般動態設定下也不滑),焦點不動', { push: 6, motion: 'no-preference' }),
  twiceRow,
  pageTwiceRow,
  pushRow('push-near', '推了一點、還整顆看得到 → 不動', { push: 1, stays: true }),
  pushRow('push-left-alone', '使用者自己捲走之後 → 不拉回來', { wheel: -900, push: 6, stays: true }),
  pushRow('push-held', '按住的時候 → 不捲', { push: 6, stays: true, hold: true }),
  pushRow('push-release', '按住時被推走、原地放開 → 放開那一刻捲回中間', { push: 6, stays: true, hold: 'release' }),
  pushRow('push-still-seen', '使用者捲了一點、還整顆看得到,之後才被推出去 → 捲回中間', { wheel: 30, push: 6 }),
  ...BESIDE_ROWS,
  ...EDGE_ROWS,
  ...SPACED_ROWS,
  ...INDICES_ROWS,
  ...SHARED_ROWS,
  ...motionRows({ id: 'arrow-motion', group: 'motion', show: 'tabs', what: '分頁的溢出箭頭翻頁', move: async ({ page }) => {
    await markScroller(page, '[role="tab"]', 'x')
    return traceMove(page, '[data-traced]', 'scrollLeft', () => page.click('button[aria-label="向右捲動"]'))
  } }),
  ...motionRows({ id: 'time-motion', group: 'motion', show: 'time', what: '時間欄選另一個時', move: async ({ page }) => {
    await markScroller(page, '[role="option"]', 'y')
    return traceMove(page, '[data-traced]', 'scrollTop', () => page.locator('[role="listbox"]').first().locator('[role="option"]').nth(5).click())
  } }),
  ...motionRows({ id: 'form-motion', group: 'motion', show: 'form', what: '送出後把第一個錯誤的欄位捲到中間', move: async ({ page }) => {
    await markScroller(page, '[data-long-form]', 'y')
    return traceMove(page, '[data-traced]', 'scrollTop', () => page.click('button[type="submit"]'))
  } }),
  ...['collapsible', 'plain'].map((kind) => ({ id: `label-${kind}`, group: 'label', show: 'labels', what: `側欄群組標題(${kind === 'plain' ? '不可收合' : '可收合'}):長的截成一行、滑過出全文;短的不出`, run: async ({ page }) => {
    const box = (k) => page.locator(`[data-label="${k}-${kind}"]`).boundingBox()
    const tip = async (k) => {
      await page.mouse.move(900, 700, { steps: 4 }) // 一步跳走時 Radix 還沒判完「是不是要移進提示」
      await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'))
      const b = await box(k); await page.mouse.move(b.x + 24, b.y + b.height / 2); await page.mouse.move(b.x + 28, b.y + b.height / 2)
      return page.waitForSelector('[role="tooltip"]', { state: 'attached', timeout: 1500 }).then((e) => e.textContent(), () => null)
    }
    const long = await box('long'), short = await box('short')
    const shown = { long: await tip('long'), short: await tip('short') }
    return [Math.abs(long.height - short.height) < 0.5 && shown.long === '北區門市季度盤點與設備汰換追蹤專案群組' && shown.short === null, `高 ${long.height} / ${short.height};提示 ${JSON.stringify(shown)}`]
  } })),
  { id: 'label-rich', group: 'label', show: 'labels', what: '側欄群組標題(不可收合)放圖示、文字、靠右的數字:同一行、列高同純文字、照列距排、數字靠右', run: async ({ page }) => {
    const m = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const row = document.querySelector('[data-label="rich"]'), css = getComputedStyle(row)
      const [icon, text, end] = ['[data-rich-icon]', '[data-rich-text]', '[data-rich-end]'].map(box)
      return { height: box('[data-label="rich"]').height, plain: box('[data-label="short-plain"]').height, gap: text.left - icon.right, rowGap: parseFloat(css.columnGap), endOff: box('[data-label="rich"]').right - parseFloat(css.paddingRight) - end.right, sameLine: Math.abs(icon.top + icon.height / 2 - text.top - text.height / 2) < 2 }
    })
    return [m.sameLine && Math.abs(m.height - m.plain) < 0.5 && Math.abs(m.gap - m.rowGap) < 0.5 && Math.abs(m.endOff) < 0.5, JSON.stringify(m)]
  } },
].map(stops)
const alwaysSmooth = (file, id, red, re, to) => ({ id, group: 'motion', what: "一律 smooth(不看減少動態)", file, red: [red], apply: (s) => replaceOnce(s, re, to) })
const CHIP_FILE = 'components/Chip/chip.tsx'
const TABS_FILE = 'components/Tabs/tabs.tsx'
const INDICES_FILE = 'hooks/use-overflow-items.ts'
const ROOM_FILE = 'lib/overflow-judge.ts'
const STEP_FILE = 'lib/in-step.ts'
const REVEAL_FILE = 'patterns/horizontal-overflow/horizontal-overflow.tsx'
const noSpacing = (id, file, red, re) => ({ id, group: 'spaced', what: '修前:只看尺寸,間距變了收不到', file, red: [red], apply: (s) => replaceOnce(s, re, '(() => () => {})(') })
const plainWatch = (id, file, red, re, to) => ({ id, group: 'hide', what: '修前:藏著時照樣量,切回來晚一格才改', file, red, apply: (s) => replaceOnce(s, re, to) })
// hide-late / hide-shell-plain 用 requestAnimationFrame 把量測真的推到下一格:只拿掉 flushSync / 包裝的話,更新仍排著,React 19 裡同一格
// 別處的 flushSync(助理、暗幕)會一起畫掉,暗幕與焦點兩列弄不壞(產品沒事,是弄壞法失效)。
const MOTION_MUTANTS = [
  { id: 'hide-late', group: 'hide', what: '再出現時量完等下一格才畫', file: 'lib/when-laid-out.ts', red: ['hide-row-end', 'hide-aside', 'hide-shell', 'hide-toolbar', 'hide-mask', 'hide-mask-focus'], apply: (s) => replaceOnce(s, /flushSync\(\(\) => measure\(\.\.\.args\)\)/, 'requestAnimationFrame(() => measure(...args))') },
  plainWatch('hide-aside-plain', 'components/AppShell/app-shell-aside-header.tsx', ['hide-aside'], /whenLaidOut\(right, measure\)/, 'measure'),
  plainWatch('hide-shell-plain', 'components/AppShell/app-shell.tsx', ['hide-shell', 'hide-mask', 'hide-mask-focus'], /whenLaidOut\(root, (\(entries: ResizeObserverEntry\[\]\) => \{[^}]+\})\)/, '(e: ResizeObserverEntry[]) => requestAnimationFrame(() => ($1)(e))'),
  { id: 'hide-toolbar-plain', group: 'hide', what: '修前:藏著時照樣判身分,再出現時也沒有東西叫它重判', file: 'lib/toolbar-keyboard.ts', red: ['hide-toolbar'], apply: (s) => replaceOnce(replaceOnce(s, /if \(!root \|\| !isLaidOut\(root\)\) return/, 'if (!root) return'), /shown\.observe\(el\)/, '') },
  { id: 'hide-toolbar-never', group: 'hide', what: '再出現時不重判:一開始就藏著的工具列,每顆按鈕都是一站', file: 'lib/toolbar-keyboard.ts', red: ['hide-toolbar'], apply: (s) => replaceOnce(s, /shown\.observe\(el\)/, '') },
  { id: 'hide-tabs-end-late', group: 'hide', what: '分頁列尾端再出現時等下一格才量', file: STEP_FILE, red: ['hide-tabs-end'], apply: (s) => replaceOnce(s, /if \(!due\.size\) queueMicrotask\(flush\)/, 'if (!due.size) requestAnimationFrame(flush)') },
  plainWatch('hide-row-end-late', 'patterns/element-anatomy/item-anatomy.tsx', ['hide-row-end'], /whenLaidOut\(el, measure\), null/, 'measure, null'),
  plainWatch('hide-mask-late', 'components/AgentPanel/agent-panel.tsx', ['hide-mask'], /whenLaidOut\(root, \(\) => \{\}, \(\) => flushSync\(\(\) => measureRef\.current\(\)\)\)/, '() => {}'),
  { id: 'hide-mask-before-shell', group: 'hide', what: '助理那一支排在整頁框架量寬之前', file: 'components/AgentPanel/agent-panel.tsx', red: ['hide-mask-focus'], apply: (s) => replaceOnce(s, /React\.useEffect(\(\(\) => \{\n {6}const root = rootRef\.current\n {6}if \(!root\) return\n {6}const shown = )/, 'React.useLayoutEffect$1') },
  plainWatch('hide-dialog-mask-late', 'lib/overlay-coexistence.ts', ['hide-dialog-mask'], /whenLaidOut\(self, schedule, \(\) => \{ cancelAnimationFrame\(frame\); flushSync\(compute\) \}\)/, 'schedule'),
  { id: 'hide-panel-once', group: 'hide', what: '修前:只在掛上時量一次,那時關著、沒有東西可量', file: 'components/AgentPanel/agent-panel.tsx', red: ['hide-panel-open'], apply: (s) => replaceOnce(s, /(ro\?\.disconnect\(\)[^\n]*\}\n[^\n]*\n {4}\}, \[)open\]\)/, '$1])') },
  { id: 'hide-mask-watch-now', group: 'hide', what: '在尺寸通知裡掛上的暗幕當場就開始看', file: 'lib/overlay-coexistence.ts', red: ['hide-mask'], apply: (s) => replaceOnce(s, /const watching = requestAnimationFrame\(\(\) => \{\n([\s\S]*?)\n {4}\}\)\n/, 'const watching = 0; {\n$1\n    }\n') },
  { id: 'hide-dialog-mask-piles', group: 'hide', what: '當場重算時沒有取消已經排著的那一格', file: 'lib/overlay-coexistence.ts', red: ['hide-dialog-mask-rate'], apply: (s) => replaceOnce(s, /cancelAnimationFrame\(frame\); flushSync\(compute\)/, 'flushSync(compute)') },
  { id: 'press-twice-reselects', group: 'press-twice', what: '連點的第二下照樣選(修前:選到捲過來的別項)', file: REVEAL_FILE, red: ['press-twice'], apply: (s) => replaceOnce(s, /attrName && item && isStrayRepeat\(e, item\)/, 'false') },
  { id: 'page-twice-turns', group: 'press-twice', what: '頁碼連點的第二下照樣換頁(修前:跳到換過來的那一頁)', file: 'components/Pagination/pagination.tsx', red: ['page-twice'], apply: (s) => replaceOnce(s, /if \(!isStrayRepeat\(e\.nativeEvent, e\.currentTarget\)\) goTo\(slot\)/, 'goTo(slot)') },
  { id: 'push-unwatched', group: 'push', what: '修前:只看容器自己的尺寸', file: REVEAL_FILE, red: ['push-out', 'push-release', 'push-still-seen'], apply: (s) => replaceOnce(s, /watchChildSizes\(scroller\.firstElementChild \?\? scroller,/, "watchChildSizes(document.createElement('i'),") },
  { id: 'push-always', group: 'push', what: '一變寬就置中,不管看不看得到', file: REVEAL_FILE, red: ['push-near'], apply: (s) => replaceOnce(s, /if \(readable\(now\)\) last = now/, 'if (!last) last = now') },
  { id: 'push-grabs-back', group: 'push', what: '推出去就捲回來,不看是不是使用者捲走的', file: REVEAL_FILE, red: ['push-left-alone'], apply: (s) => replaceOnce(s, /if \(seen \|\| !userScrolledSinceReveal\)/, 'if (true)') },
  { id: 'push-any-scroll', group: 'push', what: '使用者捲過一次就再也不捲回來', file: REVEAL_FILE, red: ['push-still-seen'], apply: (s) => replaceOnce(s, /if \(seen \|\| !userScrolledSinceReveal\)/, 'if (!userScrolledSinceReveal)') },
  { id: 'push-while-held', group: 'push', what: '按住的時候也捲', file: REVEAL_FILE, red: ['push-held', 'push-release'], apply: (s) => replaceOnce(s, /else if \(scroller\.matches\(':active'\)\)/, 'else if (false)') },
  { id: 'push-forgets-release', group: 'push', what: '放開之後不再判,要等下一次變動', file: REVEAL_FILE, red: ['push-release'], apply: (s) => replaceOnce(s, /frame = requestAnimationFrame\(sizes\.again\)/, 'frame = 0') },
  { id: 'push-slides', group: 'push', what: '補回去用動畫', file: REVEAL_FILE, red: ['push-out'], apply: (s) => replaceOnce(s, /reveal\(item, !seen, now\)/, 'reveal(item, true, now)') },
  noSpacing('carousel-no-spacing', 'components/Carousel/carousel.tsx', 'spaced-carousel', /watchSpacing\((?=\[api)/),
  { id: 'carousel-ignores-end-margin', group: 'spaced', what: '不看最後一張後面的外距', file: 'components/Carousel/carousel.tsx', red: ['spaced-carousel'], apply: (s) => replaceOnce(s, /, i === all\.length - 1 && getComputedStyle\(el\)\.margin/, '') },
  { id: 'row-no-spacing', group: 'spaced', what: '修前:只看尺寸,間距變了收不到', file: 'lib/watch-child-sizes.ts', red: ['spaced-edges'], apply: (s) => replaceOnce(s, /watchSpacing\((?=\[container\])/, '(() => () => {})(') },
  { id: 'edge-judged-as-drawn', group: 'edge', what: '修前:拿現在畫著的樣子的寬去判', file: ROOM_FILE, red: ['edge-quiet', 'edge-turns-slot', 'edge-slot-changes', 'edge-slot-returns', 'edge-density-all', 'edge-density', 'edge-tabs-menu', 'edge-tabs-scroll', 'edge-chips-menu', 'edge-chips-pair'], apply: (s) => replaceOnce(s, /swapped = overflowing/, 'swapped = false') },
  { id: 'edge-density-stale', group: 'edge', what: '換了密度,記著的固定開銷不重量', file: ROOM_FILE, red: ['edge-density-all', 'edge-density'], apply: (s) => replaceOnce(replaceOnce(s, /tight = tier === density && /, 'tight = '), /if \(tier === density && last/, 'if (last') },
  { id: 'edge-measures-again', group: 'edge', what: '放不下的時候每次都換樣子重量', file: ROOM_FILE, red: ['edge-together', 'edge-reach-end'], apply: (s) => replaceOnce(s, /now\.need >= last\.need/, 'false') },
  { id: 'edge-reserve-stale', group: 'edge', what: '預留寬只看變數的字,不看字級', file: REVEAL_FILE, red: ['edge-rem'], apply: (s) => replaceOnce(s, / \+ css\.fontSize \+ getComputedStyle\(host\.ownerDocument\.documentElement\)\.fontSize/, '') },
  { id: 'edge-room-inline', group: 'edge', what: '「⌄」前面的留白寫成行內樣式,蓋掉產品自己寫的', file: 'components/Tabs/tabs.tsx', red: ['edge-own-room'], apply: (s) => replaceOnce(s, /data-end-room=\{endShown \|\| canScroll \? TABS_LIST_END_BEFORE_TRAILING : undefined\}/, "style={{ paddingRight: endShown || canScroll ? 'calc(var(--layout-space-loose) - var(--tab-focus-room,0px))' : undefined }}") },
  { id: 'edge-probes-again', group: 'edge', what: '預留寬每次都放探針量', file: REVEAL_FILE, red: ['edge-together'], apply: (s) => replaceOnce(s, /vars !== known\.vars/, 'true') },
  { id: 'edge-turns-forever', group: 'edge', what: '換回去放不下,不記著,同樣的寬又換回去', file: ROOM_FILE, red: ['edge-quiet', 'edge-turns-title', 'edge-turns-slot', 'edge-slot-returns'], apply: (s) => replaceOnce(s, /if \(doubt && overflows\) refuted\.add\(doubt\)/, '') },
  // 上面兩個弄壞也會讓 edge-quiet 紅:那一列也掛了「插槽放不下就變窄」,一格內一直互換(任何一列有停不下來的都算紅)
  { id: 'edge-row-unwatched', group: 'edge', what: '外框變寬、捲動區跟著內容寬時沒有人通知', file: ROOM_FILE, red: ['edge-tabs-scroll', 'edge-slot-returns'], apply: (s) => replaceOnce(s, /watch\.observe\(\w+\)/, '') },
  { id: 'edge-narrowed-unwatched', group: 'edge', what: '修前:旁邊只是變窄的那一層沒有看著', file: ROOM_FILE, red: ['edge-slot-returns'], apply: (s) => replaceOnce(s, /if \(extra\.every/, 'if (false && extra.every') },
  { id: 'edge-squeezed-counted', group: 'edge', what: '「⌄」佔位時,被它擠窄的標題也算:一直放不下的每一步都重量', file: ROOM_FILE, red: ['edge-together'], apply: (s) => replaceOnce(s, /if \(extra\.every/, 'if (true || extra.every') },
  { id: 'edge-one-by-one', group: 'edge', what: '修前:一排一排各自量、各自重畫', file: STEP_FILE, red: ['edge-together', 'edge-chips-pair'], apply: (s) => replaceOnce(s, /flushSync\(\(\) => \{ if \(inStep\(runs\)\) before = /, 'for (const run of runs) flushSync(() => { if (inStep([run])) before = before.length ? before : ') },
  { id: 'edge-next-frame', group: 'edge', what: '收到通知等下一格才做', file: STEP_FILE, red: ['edge-revealed', 'edge-slot-returns', 'edge-density-all', 'edge-density',
    'edge-turns-slot', // 每一趟都晚一格,最後一步到第 7 格還在動
  ], apply: (s) => replaceOnce(s, /if \(!due\.size\) queueMicrotask\(flush\)/, 'if (!due.size) requestAnimationFrame(flush)') },
  { id: 'edge-resize-each', group: 'edge', what: '視窗改寬時一排收到就做一排', file: STEP_FILE, red: ['edge-together'], apply: (s) => replaceOnce(s, /window\.event\?\.type === 'resize'/, 'false') },
  { id: 'edge-still-watching', group: 'edge', what: '修前:重畫改到的還看著,瀏覽器那一輪送不完', file: STEP_FILE, red: ['edge-quiet'], apply: (s) => replaceOnce(s, /if \(sizeOf\(el\) !== was\) \{/, 'if (false) {') },
  { id: 'sizes-error-stops-rest', group: 'shared', what: '一個出錯,別的停在換過的樣子', file: STEP_FILE, red: ['sizes-shared'], apply: (s) => replaceOnce(s, /guarded\(run\(\)\)/, 'run()') },
  { id: 'sizes-stops-same-run', group: 'shared', what: '照函式認,停一個就停到別人', file: STEP_FILE, red: ['sizes-shared'], apply: (s) => replaceOnce(s, /disconnect\(\) \{\n {6}told\.forEach\(/, 'disconnect() {\n      due.delete(run); told.clear(); told.forEach(') },
  { id: 'sizes-keeps-removed', group: 'shared', what: '拿掉的還留著', file: STEP_FILE, red: ['sizes-shared'], apply: (s) => replaceOnce(s, /if \(!el\.parentNode\)/, 'if (false)') },
  { id: 'sizes-drops-shadow', group: 'shared', what: '把 shadow root 最外層的當成拿掉了', file: STEP_FILE, red: ['sizes-shared'], apply: (s) => replaceOnce(s, /!el\.parentNode/, '!el.parentElement') },
  { id: 'indices-unwatched', group: 'indices', what: '修前:之後加的、拿掉的沒有人看著', file: INDICES_FILE, red: ['indices-added', 'indices-removed', 'indices-row-changed', 'indices-limit-lifted', 'indices-gap'], apply: (s) => replaceOnce(replaceOnce(s, /watchChildSizes\(el, sizes\.again, \[\], sizes\)/, '(sizes.observe(el), () => sizes.disconnect())'), /mo\.observe\(el, \{ childList: true, subtree: true, characterData: true \}\)/, '') },
  { id: 'indices-items-unwatched', group: 'indices', what: '包在別層裡的項目沒有人看著', file: INDICES_FILE, red: ['indices-item-grows'], apply: (s) => replaceOnce(s, /itemRefsMap\.current\.forEach\(\(el\) => sizes\.observe\(el\)\)/, '') },
  { id: 'indices-from-page', group: 'indices', what: '修前:從頁面左緣起算', file: INDICES_FILE, red: ['indices-added', 'indices-removed', 'indices-row-changed', 'indices-item-grows', 'indices-limit-lifted', 'indices-gap', 'indices-scrolled', 'indices-scaled', 'indices-tail'], apply: (s) => replaceOnce(s, /\(x - box\.left\)/, 'x') },
  { id: 'indices-trigger-counted', group: 'indices', what: '修前:拿被「…」擠窄之後的寬去判', file: INDICES_FILE, red: ['indices-removed', 'indices-row-changed', 'indices-item-grows', 'indices-limit-lifted', 'indices-gap', 'indices-scaled', 'indices-tail'], apply: (s) => replaceOnce(s, /hasOverflow, draw, overflowJudge,/, 'hasOverflow, draw, measuredAsDrawn,') },
  { id: 'indices-limit-ignored', group: 'indices', what: '容器自己的上限換了,還當成一定放不下', file: 'lib/overflow-judge.ts', red: ['indices-limit-lifted'], apply: (s) => replaceOnce(s, /\[maxWidth, flex, \.\.\.beside\]/, 'beside') },
  { id: 'indices-gap-unwatched', group: 'indices', what: '只換間距沒有人通知', file: 'lib/watch-child-sizes.ts', red: ['indices-limit-lifted', 'indices-gap'], apply: (s) => replaceOnce(s, /watchSpacing\(\[container\], \(\) => onChange\(\)\)/, '() => {}') },
  { id: 'indices-scroll-unheard', group: 'indices', what: '捲動不重算', file: INDICES_FILE, red: ['indices-scrolled'], apply: (s) => replaceOnce(s, /el\.addEventListener\('scroll', look, \{ passive: true \}\)/, '') },
  { id: 'indices-scale-ignored', group: 'indices', what: '不管外層的縮放', file: INDICES_FILE, red: ['indices-scaled'], apply: (s) => replaceOnce(s, /const scale = box\.width \/ container\.offsetWidth \|\| 1/, 'const scale = 1') },
  { id: 'indices-tail-counted', group: 'indices', what: '尾端留白也算成放不下', file: INDICES_FILE, red: ['indices-tail'], apply: (s) => replaceOnce(s, /sharedSizes, tail\)/, 'sharedSizes)') },
  { id: 'edge-toolbar-watching', group: 'edge', what: '工具列收合時還看著', file: INDICES_FILE, red: ['edge-quiet'], apply: (s) => replaceOnce(s, /rest\.current\(\); /, '') },
  { id: 'edge-open-in-notice', group: 'edge', what: '修前:選單開著時也等尺寸通知才收', file: INDICES_FILE, red: ['edge-open'], apply: (s) => replaceOnce(s, /(if \(attributeName === 'aria-expanded'\) \{ )whileOpen\(\); (remeasureClosed\(\); continue \})/, '$1$2') },
  { id: 'edge-idle-any-open', group: 'edge', what: '工具列裡任何展開著的東西都當成選單開著', file: INDICES_FILE, red: ['edge-idle'], apply: (s) => replaceOnce(s, /!menuOpen\(\)/, `!container.querySelector('[aria-expanded="true"]')`) },
  { id: 'edge-toolbar-first', group: 'edge', what: '工具列的鍵盤排在收合前面看', file: 'lib/toolbar-keyboard.ts', red: ['edge-quiet'], apply: (s) => replaceOnce(s, /queueMicrotask\(\(\) => \{([\s\S]*?)\n {4}\}\)/, ';(() => {$1\n    })()') },
  { id: 'edge-watch-now', group: 'edge', what: '通知送到一半時就開始看', file: STEP_FILE, red: ['edge-quiet'], apply: (s) => replaceOnce(s, /if \(!late\.size\) requestAnimationFrame\(\(\) => \{([\s\S]*?late\.clear\(\)\n) {2}\}\)\n(.*)\n/, '$2\n  {$1  }\n') },
  { id: 'edge-none-as-drawn', group: 'edge', what: '修前:none 模式收掉插槽之後,拿收掉後的寬去判', file: 'components/Tabs/tabs-trailing.tsx', red: ['edge-quiet', 'edge-tabs-none', 'edge-density-none'], apply: (s) => replaceOnce(s, /if \(slotted\) \{/, 'if (true) {') },
  { id: 'edge-none-unchecked', group: 'edge', what: 'none 模式換回「放得下」之後不再量一次', file: 'components/Tabs/tabs-trailing.tsx', red: ['edge-turns-slot', 'edge-slot-returns'], apply: (s) => replaceOnce(s, /if \(!overflowing\) recheck\.current\(\)/, '') },
  noSpacing('collapse-no-spacing', INDICES_FILE, 'spaced-collapse', /watchSpacing\((?=beside \? \[container, beside\] : \[container\],)/),
  { id: 'collapse-copy-gone', group: 'spaced', what: '照抄的不照看得見的樣子量(每一格收放一次,停不下來)', file: INDICES_FILE, red: ['copied-icons'], apply: (s) => replaceOnce(s, /const settled = u && /, 'const settled = false && u && ') },
  { id: 'collapse-gone-returns', group: 'spaced', what: '不佔位的還記成我們收的(下次重量又攤開來算,回到選單)', file: INDICES_FILE, red: ['gone-stays'], apply: (s) => replaceOnce(s, /if \(!hiddenByProduct\(r\.el\)\) foldedByHook\.current\.delete\(r\.el\)/, '') },
  { id: 'collapse-gone-by-width', group: 'spaced', what: '修前:有沒有排進版面只看寬(寬寫死、被 class 藏掉的還算佔位)', file: INDICES_FILE, red: ['gone-fixed', 'copied-icons', 'gone-stays'], apply: (s) => replaceOnce(s, /r\.el\.getClientRects\(\)\.length === 0 \|\| /, '') },
  { id: 'collapse-copy-as-product', group: 'spaced', what: '呼叫端照著收起的名單又藏一次,當成產品藏的,也不照看得見的樣子量(拿掉、放回、又收,停不下來)', file: INDICES_FILE, red: ['spaced-collapse', 'copied-still', 'copied-icons'], apply: (s) => replaceOnce(replaceOnce(s, /\(hiddenByProductOnly \|\| !foldedByHook\.current\.has\(el\)\)/, 'true'), /const settled = u && /, 'const settled = false && u && ') },
  { id: 'density-each-own', group: 'shared', what: '修前:一列各掛一個', file: 'lib/watch-density.ts', red: ['density-shared', 'density-callbacks'], apply: (s) => replaceOnce(s, /if \(watchers\.size === 0\) \{/, 'if (true) {') },
  { id: 'density-never-stops', group: 'shared', what: '全部拿掉還留著', file: 'lib/watch-density.ts', red: ['density-shared', 'density-callbacks'], apply: (s) => replaceOnce(s, /observer\?\.disconnect\(\)/, 'void 0') },
  { id: 'density-live-set', group: 'shared', what: '叫的時候走活的名單,重新掛上的同一輪又被叫', file: 'lib/watch-density.ts', red: ['density-callbacks'], apply: (s) => replaceOnce(s, /\[\.\.\.watchers\]/, 'watchers') },
  { id: 'density-error-stops-rest', group: 'shared', what: '一個出錯,後面的都收不到', file: 'lib/watch-density.ts', red: ['density-callbacks'], apply: (s) => replaceOnce(s, /catch \(error\) \{ queueMicrotask\(\(\) => \{ throw error \}\) \}/, 'finally {}') },
  { id: 'spacing-ignores-density', group: 'spaced', what: '不看密度', file: 'lib/watch-child-sizes.ts', red: ['spaced-carousel', 'spaced-edges', 'spaced-collapse'], apply: (s) => replaceOnce(s, /watchDensity\((?=\(\) => onMaybe)/, '(() => () => {})(') },
  { id: 'more-next-door', group: 'edge', what: '只看緊鄰的外面一層', file: ROOM_FILE, red: ['edge-slot-returns', 'edge-tabs-scroll',
    'edge-tabs-menu', 'edge-slot-changes', // 分頁的「⌄」外面多了一層(捲動區放進格線,才不凸出外層):只看緊鄰一層,跟捲動箭頭一樣讀不到真正的寬
  ], apply: (s) => replaceOnce(s, /= \w+\.parentElement\) \{/, '= document.body) {') },
  alwaysSmooth('patterns/horizontal-overflow/horizontal-overflow.tsx', 'arrow-ignores-motion', 'arrow-motion', /(SCROLL_PAGE_RATIO \* \(direction === 'left' \? -1 : 1\),\s*behavior: )smoothUnlessReduced\(\)/, "$1'smooth'"),
  alwaysSmooth('components/TimePicker/time-columns.tsx', 'time-ignores-motion', 'time-motion', /\? 'auto' : smoothUnlessReduced\(\)/, "? 'auto' : 'smooth'"),
  alwaysSmooth('components/Field/use-form-validation.ts', 'form-ignores-motion', 'form-motion', /block: 'center', behavior: smoothUnlessReduced\(\)/, "block: 'center', behavior: 'smooth'"),
  { id: 'label-plain-wraps', group: 'label', what: '修前:可收合的只截斷沒有提示、不可收合的換行', file: 'components/Sidebar/sidebar.tsx', red: ['label-collapsible', 'label-plain'],
    apply: (s) => replaceOnce(replaceOnce(s, /\{isPlainText\(children\) \? <SidebarGroupLabelText>\{children\}<\/SidebarGroupLabelText> : children\}/, '{children}'), /<SidebarGroupLabelText>\{children\}<\/SidebarGroupLabelText>/, '<span className="min-w-0 flex-1 truncate">{children}</span>') },
  { id: 'beside-keeps-content-width', group: 'beside', what: '修前:橫排裡不准標籤列比自己的內容窄', file: CHIP_FILE, red: ['beside-wrap', 'beside-scroll', 'beside-menu'], apply: (s) => replaceOnce(s, /CHIP_ROW_FITS = 'min-w-0 max-w-full'/, "CHIP_ROW_FITS = 'max-w-full'") },
  { id: 'beside-no-limit', group: 'beside', what: '修前:直排靠一側時沒有上限', file: CHIP_FILE, red: ['beside-wrap', 'beside-scroll', 'beside-menu'], apply: (s) => replaceOnce(s, /CHIP_ROW_FITS = 'min-w-0 max-w-full'/, "CHIP_ROW_FITS = 'min-w-0'") },
  { id: 'beside-takes-half', group: 'beside', what: '標籤列跟標題平分這一排,標題還沒縮到下限就換行', file: CHIP_FILE, red: ['beside-wrap', 'beside-scroll', 'beside-menu'], apply: (s) => replaceOnce(s, /CHIP_ROW_FITS = 'min-w-0 max-w-full'/, "CHIP_ROW_FITS = 'min-w-0 max-w-full flex-1'") },
  { id: 'beside-tabs-keep-content-width', group: 'beside', what: '修前:會捲的分頁也不准比全部分頁窄', file: TABS_FILE, red: ['beside-tabs-scroll', 'beside-tabs-menu'], apply: (s) => replaceOnce(s, /TABS_SCROLLER_FITS_CLASS = 'grid min-w-0 grid-cols-1'/, "TABS_SCROLLER_FITS_CLASS = 'min-w-0'") },
  { id: 'beside-tabs-none-shrinks', group: 'beside', what: '最外層一律准縮:不會捲的分頁超出自己的框、蓋到旁邊的鈕', file: TABS_FILE, red: ['beside-tabs-none'], apply: (s) => replaceOnce(s, /'flex min-h-0 flex-col'/, "'min-w-0 max-w-full flex min-h-0 flex-col'") },
  { id: 'beside-crumb-keeps-content-width', group: 'beside', what: '修前:橫排裡不准麵包屑比整條路徑窄', file: 'components/Breadcrumb/breadcrumb.tsx', red: ['beside-crumb'], apply: (s) => replaceOnce(s, /cn\('min-w-0 max-w-full', className\)/, "cn('max-w-full', className)") },
  { id: 'beside-crumb-no-limit', group: 'beside', what: '修前:直排靠一側時麵包屑沒有上限', file: 'components/Breadcrumb/breadcrumb.tsx', red: ['beside-crumb'], apply: (s) => replaceOnce(s, /cn\('min-w-0 max-w-full', className\)/, "cn('min-w-0', className)") },
  { id: 'beside-chip-no-limit', group: 'beside', what: '標籤沒有上限(最寬 = 所在容器)', file: CHIP_FILE, red: ['beside-assist', 'beside-list'], apply: (s) => replaceOnce(s, /'min-w-0 max-w-full',\n {4}'h-field-sm/, "'min-w-0',\n    'h-field-sm") },
  { id: 'beside-chip-keeps-width', group: 'beside', what: '修前:單獨一顆在橫排裡不准比自己的字窄', file: CHIP_FILE, red: ['beside-assist'], apply: (s) => replaceOnce(s, /'min-w-0 max-w-full',\n {4}'h-field-sm/, "'max-w-full',\n    'h-field-sm") },
  { id: 'label-rich-wrapped', group: 'label', what: '改動前:不可收合的標題一律包進一段截斷文字', file: 'components/Sidebar/sidebar.tsx', red: ['label-rich'], apply: (s) => replaceOnce(s, /isPlainText\(children\) \?/, 'true ?') },
]

/** 1.5 秒以上的列幾秒(2026-12-27 本機),只給分片排時間用;加了慢的列就補一筆 */
const ROW_SECS = {
  'edge-quiet': 20, 'edge-turns-slot': 16, 'edge-together': 10, 'edge-tabs-menu': 5, 'edge-density': 5, 'edge-tabs-scroll': 5, 'edge-turns-title': 4, 'edge-tabs-none': 4, 'edge-density-none': 4,
  'edge-chips-pair': 3, 'edge-density-all': 3, 'edge-slot-changes': 2, 'edge-chips-menu': 2, 'edge-chips-scroll': 2, 'edge-open': 2, 'edge-slot-returns': 2, 'edge-rem': 2, 'edge-reach-end': 2,
  'push-held': 5, 'push-release': 5, 'push-still-seen': 5, 'push-left-alone': 5, 'push-out': 4, 'push-near': 4,
  'spaced-carousel': 8, 'spaced-edges': 3, 'spaced-collapse': 3, 'label-collapsible': 3, 'label-plain': 3, 'hide-tabs-end': 2, 'density-shared': 2,
}
/**
 * 分片時各片另外要做的事大約幾秒:第 0 片 = 本體(兩段)加現行原始碼那一趟,最後一片 = storybook 那一段的對照組。
 * 它們一次只用一條線,突變是三條線一起跑,所以乘 3。
 */
const SOURCE_LANES = 3, BODY_SECS = SOURCE_LANES * 350, STORY_CONTROL_SECS = SOURCE_LANES * 140

// 比真實路徑(lib/direct-run.mjs):經符號連結叫的時候只比字串會什麼都不跑、exit 0
if (isDirectRun(import.meta.url)) {
  const SELFTEST = ARGS.includes('--selftest'), SHARD = shardFromArgs()
  if (SHARD && !SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
  // 原始碼段先跑(不需要 storybook 建置);`--source` 只跑這段,分片時只有最後一片跑後面 storybook 那一段
  const sourceOnly = ARGS.includes('--source') || (SHARD && SHARD.k !== SHARD.n - 1)
  if (!sourceOnly) requireStorybookBuild(path.join(STATIC, 'index.json')) // 缺建置就照舊馬上結束,不先開瀏覽器
  const sourceExit = await runSourceRows({ name: 'overflow-reveal-selected', harness: MOTION_HARNESS, rows: MOTION_ROWS, mutants: MOTION_MUTANTS, selftest: SELFTEST, lanes: SOURCE_LANES, shard: SHARD, secs: ROW_SECS, ahead: SHARD ? Array.from({ length: SHARD.n }, (_, k) => (k === 0 ? BODY_SECS : 0) + (k === SHARD.n - 1 ? STORY_CONTROL_SECS : 0)) : undefined })
  if (sourceExit || sourceOnly) process.exit(sourceExit)
  try {
    if (SELFTEST) {
      const ok = await selftest()
      console.log(ok ? '✅ overflow-reveal-selected selftest PASS' : '❌ overflow-reveal-selected selftest FAIL')
      process.exit(ok ? 0 : 1)
    }
    const result = await scanBuild(STATIC)
    if (result === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / BROWSER-REQUIRED 判定
    const fx = await scanFixture(STATIC)
    const fxCells = fx.runs.flatMap((r) => r.cells)
    for (const strip of FIXTURE_STRIPS) console.log(`  夾具 ${strip.label}:${fxCells.filter((c) => c.strip === strip.key).map((c) => `${c.cell}${c.ok ? '✓' : '✗'}`).join(' ')}`)
    if (arg('--dump')) writeFileSync(path.resolve(arg('--dump')), `${JSON.stringify({ story: dumpCells(result.cells), fixture: fxCells.map((c) => ({ strip: c.strip, cell: c.cell, ok: c.ok, kind: c.kind, offset: c.offset ?? null, calls: c.calls, scrollEvents: c.scrollEvents ?? null })) }, null, 1)}\n`)
    const floor = [...instrumentProblems(result.totals), ...fixtureInstrumentProblems(fxCells, plannedFixtureKeys(FIXTURE_MAIN_RUNS).length)]
    const bad = [...result.cells, ...fxCells].filter((c) => !c.ok)
    const verdict = overflowRunVerdict({ bad, floor })
    if (verdict.kind === 'product') {
      console.error(`❌ overflow-reveal-selected FAIL(${bad.length} / ${result.cells.length + fxCells.length} 格):\n  ${bad.map((c) => c.text).join('\n  ')}`)
      if (floor.length) console.error(`  另外,儀器地板有 ${floor.length} 條沒過(這一次的結論是上面量到的產品紅,不是沒量到):${floor.join(';')}`)
      process.exit(verdict.exit)
    }
    if (verdict.kind === 'instrument') {
      console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${floor.join(';')} —— 儀器失效,不當綠燈`)
      console.error('✗ overflow-reveal-selected:儀器失效 —— 這次沒有量完(exit 2;不是產品裁決,也不算通過)')
      process.exit(verdict.exit)
    }
    const n = result.totals.nonClamped
    console.log(`✅ overflow-reveal-selected PASS(${result.cells.length} 格:${STRIPS.length} 排 × 點擊 / 方向鍵 / 選單 / 縮放;需要置中的 點擊 ${n.click}、方向鍵 ${n.keys}、選單 ${n.menu}、縮放 ${n.resize} 格全在中心 ±${CENTER_TOLERANCE_PX}px,其餘合法夾住且完整可讀${result.selfCuts.length ? `;${result.selfCuts.map((c) => c.label).join('、')} 用自備幾何量` : ''}`
      + `;夾具 ${fxCells.length} 格:掛載置中 / 掛載夾在終點 / 新出現的已選項目置中 / 滾輪與箭頭翻頁捲過不搶回 / 捲過後再選一項照樣置中)`)
  } catch (error) {
    // 沒量到(story 開不起來、夾具打包失敗、揭露探針等不到)→ 儀器失效:印標記、exit 2(不是產品裁決,也不算通過)
    if (error instanceof StoryRenderInstrumentError || error instanceof FixtureInstrumentError) {
      const message = String(error.message)
      console.error(`✗ ${message.includes(INSTRUMENT_FAIL_MARKER) ? '' : `${INSTRUMENT_FAIL_MARKER} `}${message}`)
      console.error('✗ overflow-reveal-selected:儀器失效 —— 這次沒有量完(exit 2;不是產品裁決,也不算通過)')
      process.exit(2)
    }
    throw error
  }
}
