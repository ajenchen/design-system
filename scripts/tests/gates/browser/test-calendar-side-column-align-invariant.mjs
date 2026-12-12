#!/usr/bin/env node
// meta-test for calendar-side-column-align-invariant —— 現況必綠 + 對照組(--selftest 在頁面上注入違規)必紅。
//
// 2026-12-04 補(0.1.0-beta.160 cal2 包,D15;audit-gate-meta-test-coverage 要求每支 checker gate 都有一支配對的 meta-test):
// 閘自己帶 --selftest(MUTANTS:每一個對照組都要讓它點名的那幾格紅);這支只負責「兩面都跑、判準照共用的那一份」。
// 跑法與判準(略過 / 儀器失效 / 通過)的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/calendar-side-column-align-invariant.mjs')
