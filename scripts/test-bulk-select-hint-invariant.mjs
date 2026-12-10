#!/usr/bin/env node
// meta-test for bulk-select-hint-invariant —— 現況必綠 + 對照組(--selftest 注入合成違規,含 2026-12-10 修前兩種寫法)必紅。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from './lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/bulk-select-hint-invariant.mjs')
