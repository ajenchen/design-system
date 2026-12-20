#!/usr/bin/env node
// meta-test for consumer-uiux-coverage-invariant(BL-717 出貨給產品的 UI/UX 檢查覆蓋表,0.1.0-beta.168)——
// 現況必綠 + 對照組(閘自己的 --selftest:新規格條文沒有族收、出貨 hook 的規則標記被拿掉、hook 不在出貨清單等 必紅)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/consumer-uiux-coverage-invariant.mjs')
