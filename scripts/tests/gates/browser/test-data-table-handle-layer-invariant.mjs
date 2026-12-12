#!/usr/bin/env node
// meta-test for data-table-handle-layer-invariant(BL-099 DataTable 列拖曳把手的層級(在表格內容之上、並存遮罩之下;表格 inert 時收起),2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:注入修前形狀必須被抓到)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/data-table-handle-layer-invariant.mjs')
