#!/usr/bin/env node
// meta-test for overlay-scroll-handoff-invariant —— 現況必綠 + 對照組(--selftest 每一種破法各自只讓指定的格紅;清單 = 閘的 MUTATIONS)。
// 需要已 build 的 storybook-static(夾具的樣式取它的 preview CSS)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs(略過只認閘印出的缺前置 / 環境標記,INSTRUMENT-FAIL 一律紅)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/overlay-scroll-handoff-invariant.mjs')
