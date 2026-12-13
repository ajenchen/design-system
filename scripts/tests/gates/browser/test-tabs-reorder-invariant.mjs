#!/usr/bin/env node
// meta-test for tabs-reorder-invariant —— 現況必綠 + 對照組(--selftest 判定表:每條錯形狀各自必紅)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs(缺 storybook-static = 略過,由 browser lane 先建)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/tabs-reorder-invariant.mjs')
