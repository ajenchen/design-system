// 瀏覽器閘共用的三個數(0.1.0-beta.161 trig2c,BL-279)。
//
// 為什麼抽出來:這兩個數原本各閘各寫一份(MAX_INSTRUMENT_FAILURES 7 份、1px 幾何容差 6 份),同值同義。
// user 原話:「同一項領域的檢查等內容是否都要確保有足夠SSOT?」(BL-279)、「相關的檢查應該也都應該要同步資訊不能用舊的去檢查吧？」(協調者 2026-12-07 轉述)
// —— 同一個值只留一份,改一處全部跟著變;用的閘一律 import,不另寫。
// 兩個像素容差的出處是瀏覽器捨入的實測(governance/planning/2026-12-07-threshold-source-measurements.md),
// MAX_INSTRUMENT_FAILURES 的出處在同一份的「第三批」。

/**
 * 次像素容差(0.1.0-beta.168,BL-279):只吃瀏覽器把位置取到像素的捨入,不吃 1px 以上的真差。
 * 量「一個位置 / 尺寸等不等於它應有的值」用這個;比較兩個各自取過整數的量用下面的 GEOMETRY_TOLERANCE_PX。
 * 各閘可以用自己的名字接(例 `const COLLAPSE_EPS = SUBPIXEL_TOLERANCE_PX`),值不得另寫。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「一個位置與它取成整數像素的位置最多差 0.5px」
export const SUBPIXEL_TOLERANCE_PX = 0.5

/**
 * 儀器失效累積到這麼多支就停掃:那時建置整體壞了(例如預覽腳本缺檔),每支都要等到逾時,掃完 1000 多支沒有意義。
 * 停掃不是放行:已記下的儀器失效照樣讓該閘紅。
 * 用的閘:avatar-anchor-box / field-text-left-edge / hover-reveal-uniform-actions / overlay-list-as-region / radius-usage /
 * searchable-menu-focus / select-all-footer(各自 -invariant.mjs)。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「每支最多等 30 秒,25 支約 12.5 分,在 CI job 最短的 15 分上限之內」
export const MAX_INSTRUMENT_FAILURES = 25

/**
 * 量到的邊 / 寬與應在的值之間容許的像素差(瀏覽器版面取到次像素,1px 以內當成同一條線)。
 * 用的閘:overlay-list-as-region / searchable-field-keys / select-all-footer / unrestricted-option(各自命名 EDGE_TOLERANCE_PX)、
 * field-text-left-edge / overlay-footer-gutter(各自命名 TOLERANCE_PX)。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「兩個各自取成整數像素的位置,相減之後最多差不到 1px」
export const GEOMETRY_TOLERANCE_PX = 1
