#!/usr/bin/env node
// meta-test for sortable-list-invariant —— 現況必綠 + 對照組(--selftest 判定表:每條錯形狀各自必紅、白名單必綠)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/sortable-list-invariant.mjs')
