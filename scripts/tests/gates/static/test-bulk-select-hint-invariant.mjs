#!/usr/bin/env node
/**
 * meta-test for bulk-select-hint-invariant
 *
 * @gate-contract
 *   保證: bulk-select-hint-invariant 在現況綠,且它的 --selftest(注入合成違規,含 2026-12-10 修前兩種寫法:
 *         endContent 右側鈕、手刻原生 <button>)確實被抓到 —— 也就是那支閘在該紅的時候會紅、不該紅的時候不紅。
 *   紅: 閘的現況判定紅,或 --selftest 沒抓到合成違規(量具失效)→ exit 1。
 *   綠: 兩面都照預期(現況 exit 0、selftest exit 0 = 違規全被抓到、合格案例不誤報)→ exit 0。
 * 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
 */
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/bulk-select-hint-invariant.mjs')

// 同一族(批次選取的操作列):bulk-action-bar-overflow-invariant。不需要 storybook(DS 原始碼 harness),只需要 Chromium。
// 出處:BL-633,批次操作列在 390 寬有 2–4 顆動作按不到。
runGateSelftestMeta('scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs')
