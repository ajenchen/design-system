#!/usr/bin/env node
// meta-test for tree-view-move-menu-invariant —— 現況必綠、對照組八種(四個搬移項各自「點了沒反應」、停用項的原因被拿掉、DS 補的 ⋯ 被拿掉、
// 選單關掉後焦點被列搶走、選單項上的按下轉給列)必讓指定那幾條紅、其他指定的條維持綠(gate-meta-test 家族)。需要已 build 的 storybook-static;略過只認閘印出的
// MISSING-BUILD / STALE-BUILD / SKIPPED-ENV,INSTRUMENT-FAIL 一律紅(判定由共用實作 lib/gate-selftest-meta.mjs 負責,不在這裡另寫一份)。
// 規格出處:packages/design-system/src/components/TreeView/tree-view.spec.md「點得到的替代路徑」。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/tree-view-move-menu-invariant.mjs')
