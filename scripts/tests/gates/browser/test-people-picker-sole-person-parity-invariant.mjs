#!/usr/bin/env node
// meta-test for people-picker-sole-person-parity-invariant —— 現況必綠(含每次都跑的兩面:儀器對照看得到堆疊的 ×、放回修前的 × 三格必紅)
// + 判定表對照組(--selftest:修前形狀 / 單項缺陷各自必紅、缺量測必判儀器失效)。BL-098。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs(缺 storybook-static / 起不了瀏覽器的略過規則同一份)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs')
