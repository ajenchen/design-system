#!/usr/bin/env node
// meta-test for theme-switch-invariant —— 現況必綠 + 對照組(--selftest:修前直接 setAttribute、沒宣告自管主題的範例)必紅。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/theme-switch-invariant.mjs')
