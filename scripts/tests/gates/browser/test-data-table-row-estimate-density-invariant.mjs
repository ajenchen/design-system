#!/usr/bin/env node
// meta-test for data-table-row-estimate-density-invariant —— 現況必綠 + 對照組必紅。需要 storybook 建置(瀏覽器 lane)。
// 對照組(--selftest):判定表(M / C / D / E 每一格各有該紅 / 該綠 / 量不到);真建置上先量一趟現況必綠,再用載入前的 init script 讓
// 「訂了密度屬性的 MutationObserver」收不到某一類變動 —— X 收不到 data-ui-size → 四格必須正好「C 紅、其餘綠」;Y 收不到 html 以外元素的
// data-density → 正好「D 紅、其餘綠」;破法沒有標記到觀察器 / 沒丟掉紀錄 = 對照組不成立;另拿假建置驗主跑的儀器失效出口(標記 + exit 2)。
// 2026-12-02 第六輪(BL-180):跟內容長的虛擬表捲到中段切密度(S-hug / S-pin / S-rah 各兩個方向 + S-pin 切完立刻讀版面兩趟)—— 判定表每一種
// 紅 / 綠 / 量不到;原始碼規則式兩個突變(拿掉補發的 scroll 事件、錨點改回在 effect 裡當場算)必須不成立;現況八趟必綠;
// 破法 Z 攔掉產品補發的那次 scroll 事件 → 只斷言每一趟都攔到 ≥ 1 筆(只攔這一筆的紅不穩定,理由在閘的 blockSyntheticScrollInPage 註解);
// 補發必要的穩定對照 = 機制層對照 tanstackStaleOffsetCheck(不開瀏覽器,@tanstack/virtual-core + 假捲動元素:不補發錨點列跑掉、補發留住;假的「已補洞」與「補發被吞」套件各紅)。
// 出處:tmp work MASTER-TODO A7 ③(稽核 R7-03 / 第四批審查第 7 條)。「列高估計要跟著區塊密度更新」這句規則是【AI 推導 2026-11-14】,
// user 沒有逐字講過;產品在 2026-11-12 c78b35e1 已修,這支閘是補量測。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/data-table-row-estimate-density-invariant.mjs')
