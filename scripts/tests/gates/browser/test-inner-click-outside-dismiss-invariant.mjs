#!/usr/bin/env node
// meta-test for inner-click-outside-dismiss-invariant —— 現況必綠 + 對照組(--selftest:根因突變,清單以腳本的 MUTANTS 為準 ——
// 零件擋冒泡(2026-12-04 前的寫法)、宿主不略過落在零件上的點擊,各自必須剛好紅它負責的契約列,對照列全程綠)必紅。
// 不需要 storybook(DS 原始碼打包進空白頁)。出處:BL-214 同族全修;item-anatomy.spec.md「suffix 可以塞什麼」Inline Action 列。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs')
