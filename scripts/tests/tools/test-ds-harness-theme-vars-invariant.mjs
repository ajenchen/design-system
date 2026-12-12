#!/usr/bin/env node
/**
 * meta-test for ds-harness-theme-vars-invariant(出處:BL-394)
 *
 * @gate-contract
 *   保證: ds-harness-theme-vars-invariant 在現況綠(量測頁產出原始碼用 var(--x) 讀的每個主題變數;沒照片的頭像在量測頁與
 *         Storybook 的圓角相等),且它的 --selftest(compileDsCss 以修前的候選法重編)確實被抓到 —— 那支閘該紅時會紅。
 *   紅: 閘的現況判定紅,或 --selftest 沒抓到修前候選法(靜態層沒指名 --radius-full、量測頁圓角與 Storybook 沒有不相等)→ exit 1。
 *   綠: 兩面都照預期(現況 exit 0、selftest exit 0)→ exit 0。兩趟都要已 build 的 storybook-static;缺建置是缺前置,不是綠。
 * 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
 */
import { runGateSelftestMeta } from '../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/tools/ds-harness-theme-vars-invariant.mjs')
