#!/usr/bin/env node
// meta-test for agent-message-overflow-invariant(BL-146 AgentMessage 長網址 / 長檔名不撐破泡泡,2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:修前形狀必紅)。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/agent-message-overflow-invariant.mjs')
