#!/usr/bin/env node
/**
 * meta-test for nested-header-background-invariant
 *
 * @gate-contract
 *   保證: nested-header-background-invariant 在現況綠,且它的 --selftest(注入 BL-200 修前原樣「AgentPanel 標頭 bg-surface」等合成違規)
 *         確實被抓到 —— 也就是那支閘在該紅的時候會紅、不該紅的時候不紅。
 *   紅: 閘的現況判定紅,或 --selftest 沒抓到合成違規(量具失效)→ exit 1。
 *   綠: 兩面都照預期(現況 exit 0、selftest exit 0 = 違規全被抓到、合格案例不誤報)→ exit 0。
 * 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
 */
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/nested-header-background-invariant.mjs')
