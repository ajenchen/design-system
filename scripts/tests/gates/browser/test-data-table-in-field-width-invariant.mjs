#!/usr/bin/env node
// meta-test for data-table-in-field-width-invariant —— 現況必綠(含每次都跑的對照組:控件列裡的表格改回依內容寬 → 四格必紅)
// + 判定表對照組(--selftest:修前形狀、欄沒長滿、consumer 寬被蓋掉、Field 外被撐滿各自必紅,缺量測必判儀器失效)。BL-123。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs(缺 storybook-static / 起不了瀏覽器的略過規則同一份)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/data-table-in-field-width-invariant.mjs')
