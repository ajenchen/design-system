#!/usr/bin/env node
// meta-test for defense-inventory-invariant(全部既有檢查的盤點表,BL-279 source[3] 第一段,0.1.0-beta.168)——
// 現況必綠 + 對照組(閘自己的 --selftest:新閘沒登記、登記的檢查被刪、族引到不存在的組成、新種類沒接讀數等 必紅)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/defense-inventory-invariant.mjs')
