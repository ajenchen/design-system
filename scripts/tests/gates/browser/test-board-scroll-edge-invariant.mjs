#!/usr/bin/env node
// meta-test for board-scroll-edge-invariant(BL-354 看板範例的捲動區與橫向捲軸貼主區底、欄底離主區底 loose,2026-12-08)——
// 現況必綠 + 對照組(閘自己的 --selftest:修前實量形狀、欄最大高沒扣 loose、泳道底少了 loose、空狀態多出捲動區必紅)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/board-scroll-edge-invariant.mjs')
