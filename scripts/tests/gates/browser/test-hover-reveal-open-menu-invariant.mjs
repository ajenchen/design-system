#!/usr/bin/env node
// meta-test for hover-reveal-open-menu-invariant(BL-173 滑過才出現的列尾 ⋯ 在自己的選單開著時不消失,2026-12-02)——
// 現況必綠 + 對照組(閘自己的 --selftest:注入修前形狀必須被抓到)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/hover-reveal-open-menu-invariant.mjs')
