#!/usr/bin/env node
// meta-test for ds-harness-theme-vars-invariant —— 現況必綠(量測頁產出原始碼用到的每個主題變數;沒照片的頭像圓角與 Storybook 相等)
// + 對照組(--selftest:compileDsCss 以修前的候選法重編 —— 靜態層必紅並指名 --radius-full,量測頁圓角與 Storybook 必不相等)必紅。
// 兩趟都要已 build 的 storybook-static。出處:BL-394。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from './lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/ds-harness-theme-vars-invariant.mjs')
