#!/usr/bin/env node
// meta-test for scroll-area-tab-stop-invariant(BL-042 ScrollArea 捲動區只有放不下時才是 Tab 停點,2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:注入修前形狀必須被抓到)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/scroll-area-tab-stop-invariant.mjs')
