#!/usr/bin/env node
// meta-test for pointer-focus-ring-inventory(BL-106「滑鼠點一下不畫鍵盤焦點框」,2026-12-01)——
// 現況必綠 = PR 閘同一組參數(`--assert --focused --emulate-tabs-mousedown-focus`:量 Tabs / Slider 與 DropdownMenu 兩條收起路徑,任何一筆「滑鼠點出框」、
// 鍵盤 Tab 走到不畫框、或選單用滑鼠收起後觸發鈕畫框 → 紅);
// 對照組 = 閘自己的 `--selftest`(量到焦點後拿掉 data-pointer-focus = 修前沒接 pointer-focus-guard,分頁、把手、選單觸發鈕都必須被抓到;
// 選單點選項收起改在不認 focusVisible 的模擬下跑 = 還焦點沒帶 focusVisible: false,也必須被抓到)。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs;要 storybook-static,宣告在 lane-build 的 lane
// (infra/governance/providers/harness-source-inventory.json pairedMeta.lanes browser-2)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/pointer-focus-ring-inventory.mjs', {
  baseArgs: ['--assert', '--focused', '--emulate-tabs-mousedown-focus'],
  selftestArgs: ['--selftest'],
})
