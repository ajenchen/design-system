#!/usr/bin/env node
// meta-test for app-shell-aside-footer-invariant(BL-147 AppShellAside 底部區不跟著捲,2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:底部區在捲動區裡 / 跟著捲 / 不貼底 必紅)。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/app-shell-aside-footer-invariant.mjs')
