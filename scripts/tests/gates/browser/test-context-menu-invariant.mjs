#!/usr/bin/env node
// meta-test for context-menu-invariant(BL-077 右鍵選單 ContextMenu,2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:判定表每格壞掉的形狀與靜態掃描的合成違規必須被抓到)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/context-menu-invariant.mjs')
