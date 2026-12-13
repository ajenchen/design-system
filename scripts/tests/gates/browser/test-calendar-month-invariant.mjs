#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: scripts/gates/browser/calendar-month-invariant.mjs 在該紅的時候會紅 —— 現況跑一次必須綠(月格骨架與間距照 calendar.spec.md),
 *         `--selftest` 跑一次必須綠(二百零一個突變,依 MUTANTS 陣列實數;2026-12-12 cal2 以 --selftest 印的「全部 N 個」重數為 199,BL-174 四層 Esc 慢機器兩面對照、BL-188 色條圓角近乎 0 各加一 → 201,下面的「一百七十九」等舊數已過時;2026-12-02 BAR-2PX 的 sourceStrip 換成 13 個(拿掉「色條變成定位元素」、加「改回寬 4 貼邊撐滿」「有時段改回字高置中」)後為 179;2026-12-02 pkg/b158 合回(P2 的 DT-nest 兩個 + 行事曆 SOURCE-STRIP / CLICKUP-BAR / TITLE-MONTH 的 sourceStrip 與 views 突變)後以 TypeScript 解析 MUTANTS 陣列重數為 178、舊註解寫的一百六十三是 P2 那一支單獨的數;此前 2026-12-02 重數為 161、BL-088 再加一個兩面對照(收起動畫拖到 1.5 秒:固定睡 400ms 的舊判法 DT-nest-sleep 紅、等元素本身的 DT-nest 綠)→ 162、規格核對再加收起動畫無限循環(一直掛在 DOM → DT-nest 紅)→ 163;2026-11-29 155 cal 線重數為 151、再加八個(星期列樣式 6、日期段格式 2 → 159);2026-11-26 兩條分支合併時重數、同日 int 與 cald 合回時再重數(109 → 114)、週數欄同一套那一包加兩個(114 → 116);2026-11-27 只能看不畫全天(ALLDAY-VIEW(定))那一包重數為 117、再加兩個(→ 119);2026-11-29 R154-CAL 重數為 139(週 / 日 / 議程那幾包加的)、再加十個(時間欄 8、方塊與「+N」下縫、星期列置中、議程框跟著內容長、四種檢視 × 貼邊 / 不貼邊的框 / 邊距 / 工具列 → 149;規格核對再加議程放不下時框不縮 → 150;「不加框時照樣標 bounded」改成「貼邊時照樣標 bounded」),舊註解寫的七十三 / 八十八 / 九十七 / 一百零九 / 一百一十四 / 一百一十九 / 一百五十都已過時:星期列搬出格陣、週列高 auto、最後一週留底線、格子內距 6、工具列改回內距撐高、nav 沒名稱、
 *         欄頭名稱改短字、事件列高 20、事件列焦點框改回往內、捲動區可聚焦、捲動區不能捲、格最小高沒算格線(60)、k 不隨格高變(最小高 / 掃格高各一)、
 *         日期鈕 focus() 失效、en-GB 寫死週日起、標題層級不跟 titleAs、日期名稱改回舊念法、今天沒有 aria-current、aria-current 掛在每一天、
 *         唯讀格的 aria-label 放回去、唯讀格看得見的日期數字沒有 aria-hidden、唯讀格沒有 aria-current、唯讀格念不到橫跨過來的長條、labels 覆寫沒生效(寫死預設中文)、
 *         隱藏週末(焦點落空 / 1 號被藏沒有停靠點 / 週末寫死六日)、週數欄(欄寬不一致 / 可聚焦 / 字樣 / 第一週天數寫死 1 / 欄寬改回 2ch 公式 / 週數不放框)、
 *         載入中(沒 aria-busy / 骨架沒 aria-hidden / 照念筆數 / 點不到)、窄寬(沒接上 / 門檻改看內容寬來回跳 / 量畫面寬被祖先縮放騙成窄)、
 *         事件版面(長條改回逐日方塊、沒阻止冒泡、格子是定位元素、F2 只查格子自己、斷開那一端也圓角、被藏的日子不切段、k 少算 / 多算一列、
 *         長條沒墊不透明的格子底)、自訂事件方塊(外層不裁內容 → 畫到下一列與隔壁格、裁切連焦點框一起裁掉)、
 *         事件的兩種長相(全天帶回左色條、有時段列有底、色條撐滿列高且直角、色條後面不留間隔、時間字改主色、時間格式寫死 en-US、名稱改回「事件:」、
 *         有時段列滑過借別的配對、neutral 回落成 blue、12 色相色條錯位、唯讀的列滑過會亮、eventTimeFormat 沒接上、窄寬沒拿掉時間、時間字太淡)、
 *         格子的游標與格內鍵盤(格子的滑過底色回來(整格 / 只亮指標底下那一格)、格子空白處游標改回箭頭、格子空白處的點擊交給前一天、
 *         手形掛在整個格陣上(捲軸也變手形)、Esc / F2 出格回長條 DOM 所在那一天、滑鼠按在長條上不記哪一天、長條的焦點框改往內;
 *         2026-11-26 user 第五輪 CELL-HOVER 選 A 後,前四個取代舊的「改回純 CSS :hover / 唯讀列上格子照亮 / 捲動後不重算格子的滑過 /
 *         捲軸上照亮 / 拖捲軸滑塊時不認指標捕獲」五個,總數不變)、
 *         「+N」與當天清單(焦點歸還失效、改回淡灰小字、焦點框往內、點擊冒泡到格子、清單沒蓋在格子上 / 比格子窄、標題列畫回分隔線、body 恢復上內距、
 *         順序倒過來、唯讀的列變按鈕、沒有高度上限、標題列跟著捲、底部沒有內距、點外面後焦點被搶回「+N」;2026-11-26 加十四個;
 *         可點列改回 inline-block → 列高由那一行的字型撐,2026-11-26 Linux CI 的成因)、
 *         事件詳情浮層(拿掉 aria-label、標題列沒用可編輯標題的 slot、開在事件下方、欄位改回水平排、標籤沒套閱讀情境、body 底部 48、
 *         打開詳情的那一段沒有標記、Esc 後焦點不回事件、從清單開時沒貼著清單、點外面沒提交等;2026-11-26 詳情包共加二十一個;
 *         同日再加五個:改回朝格陣中央開(右半邊的欄往左開)、右側放不下也不翻面、詳情寬壓回 288(時間欄編輯中兩端被裁)、
 *         起訖鈕被截斷時關截斷提示那一下 Esc 連編輯一起取消、滑過「下個月」前「上個月」的提示剛開過(掃描窗口內立即開))、
 *         星期列樣式(放回淡灰底 / 字改回主色 / 星期欄頭字重 400 / 每欄畫回直線 / 星期列底線拿掉 / 全天列底線拿掉;2026-11-29)、
 *         日期段格式(沒傳時寫成年在前 / eventDateFormat 沒接上;2026-11-29)、
 *         1 號實心底被壓成 24 寬 —— 每一個都讓預期的那一格紅)。
 *   紅: 現況紅、或對照組有任何一個突變沒被抓到、或任一趟印出儀器失效(INSTRUMENT-FAIL)→ exit 1。
 *   綠: 兩趟都照預期時 exit 0。需要已 build 的 storybook-static(CI 的瀏覽器 job 先 build);缺建置在一般環境略過、在必需瀏覽器的
 *       lane(GOVERNANCE_BROWSER_REQUIRED=1)紅 —— 判準與略過規則由共用實作 lib/gate-selftest-meta.mjs 決定,本檔不另寫一份。
 */
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

// 夜間 meta-test 只需證明「量具會紅」:現況與對照組都只跑第 0/3 片(含分片表對照組、基準與契約覆蓋)(2026-12-06,BL-055 夜間第一次讀回 —— 不分片的現況 + --selftest 在 10 分上限被終止;PR 同一 commit 三格 5.8 / 7.2 / 11.8 分(run 47612195089))。
// 其餘兩片在每次 PR 的 CI(.github/workflows/ci.yml verify-browser-calendar-month 每一格兩行都帶 --shard)都會跑完;實測與預算依據見 harness-source-inventory.json 該 lane 的 memberTimeoutOverrides 與 nightly-impl 報告。
const SHARD = `--shard=0/${ciShardCount('scripts/gates/browser/calendar-month-invariant.mjs')}`  // 分母由 ci.yml matrix 推導(BL-291;原寫死 0/3)
runGateSelftestMeta('scripts/gates/browser/calendar-month-invariant.mjs', { baseArgs: [SHARD], selftestArgs: ['--selftest', SHARD] })
