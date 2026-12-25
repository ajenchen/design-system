#!/usr/bin/env node
// meta-test for gate-control-group-invariant —— 現況必綠 + 對照組(--selftest 注入合成違規)必紅。
//
// 2026-09-21 補:這支閘先前沒有任何 meta-test,也就是從沒有人證明過它「在該紅的時候會紅」;
// 而唯一會講出這件事的 audit-gate-meta-test-coverage 自己也沒被任何執行面呼叫過。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/gate-control-group-invariant.mjs')

// 同一族(檢查有沒有登記、有沒有人跑):
//   defense-inventory-invariant(全部既有檢查的盤點表,BL-279)—— 對照組:新閘沒登記、登記的檢查被刪、族引到不存在的組成、新種類沒接讀數;
//   consumer-uiux-coverage-invariant(出貨給產品的 UI/UX 檢查覆蓋表,BL-717)—— 對照組:新規格條文沒有族收、出貨 hook 的規則標記被拿掉、hook 不在出貨清單。
runGateSelftestMeta('scripts/gates/static/defense-inventory-invariant.mjs')
runGateSelftestMeta('scripts/gates/static/consumer-uiux-coverage-invariant.mjs')
