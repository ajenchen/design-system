#!/usr/bin/env node
// meta-test for inline-edit-empty-delegated-invariant(BL-105 InlineEdit 傳了 renderRead 時空值照樣顯示 placeholder,2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:注入修前形狀必須被抓到)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/inline-edit-empty-delegated-invariant.mjs')
