#!/usr/bin/env node
// meta-test for calendar-outside-dismiss-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以腳本的 MUTANTS 為準 ——
// 事件 / 「+N」/ 日期鈕的 click 擋冒泡(2026-12-03 前的寫法原文)等,各自必須剛好紅它負責的契約列,對照列全程綠)必紅。
// 不需要 storybook(原始碼打包進空白頁)。出處:BL-214 (B);calendar.spec.md「命中區」。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/calendar-outside-dismiss-invariant.mjs')
