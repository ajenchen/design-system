#!/usr/bin/env node
// meta-test for hover-reveal-no-reserve-invariant(BL-221 滑過才出現的列尾後綴沒出現不佔位,2026-12-03)——
// 現況必綠 + 對照組(閘自己的 --selftest:只切透明度 / 只藏不讓 / 壓字 / 鍵盤走不到 等形狀必須被抓到)必紅。
// 真建置上的對照組(--control 注入「收起照樣佔寬」)由 npm run test:hover-reveal-no-reserve 在 CI 跑。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/hover-reveal-no-reserve-invariant.mjs')
