// 逐則 story 掃描的瀏覽器閘共用的兩個數(0.1.0-beta.161 trig2c,BL-279)。
//
// 為什麼抽出來:這兩個數原本各閘各寫一份(MAX_INSTRUMENT_FAILURES 7 份、1px 幾何容差 6 份),同值同義。
// user 原話:「同一項領域的檢查等內容是否都要確保有足夠SSOT?」(BL-279)、「相關的檢查應該也都應該要同步資訊不能用舊的去檢查吧？」(協調者 2026-12-07 轉述)
// —— 同一個值只留一份,改一處全部跟著變;用的閘一律 import,不另寫。
// 兩個值都沒有規格出處(規格只寫畫面該長怎樣,不寫儀器在幾支失效後停掃、捨入要放多寬),留在 gate-reachability 的
// unsourcedThresholds 凍結名單(一筆,不再是 7 + 6 筆)。

/**
 * 儀器失效累積到這麼多支就停掃:那時建置整體壞了(例如預覽腳本缺檔),每支都要等到逾時,掃完 1000 多支沒有意義。
 * 停掃不是放行:已記下的儀器失效照樣讓該閘紅。
 * 用的閘:avatar-anchor-box / field-text-left-edge / hover-reveal-uniform-actions / overlay-list-as-region / radius-usage /
 * searchable-menu-focus / select-all-footer(各自 -invariant.mjs)。
 */
export const MAX_INSTRUMENT_FAILURES = 25

/**
 * 量到的邊 / 寬與應在的值之間容許的像素差(瀏覽器版面取到次像素,1px 以內當成同一條線)。
 * 用的閘:overlay-list-as-region / searchable-field-keys / select-all-footer / unrestricted-option(各自命名 EDGE_TOLERANCE_PX)、
 * field-text-left-edge / overlay-footer-gutter(各自命名 TOLERANCE_PX)。
 */
export const GEOMETRY_TOLERANCE_PX = 1
