#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs 現況必綠,而且它的對照組(--selftest:暫存合成樹上逐一造該紅的違規與該綠的寫法)真的會紅 —— 綠燈不是恆綠。
 *   紅: 現況判定紅(出貨原始碼有違規 / 字表漂移),或 --selftest 有任一格判錯(該紅的沒紅、該綠的紅了)→ 本 meta-test 紅。
 *   綠: 現況判定綠且 --selftest 每一格都判對。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
 */
// meta-test for i18n-hardcoded-cjk-invariant —— 現況必綠 + 對照組(--selftest 在合成樹上注入違規)必紅。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/static/i18n-hardcoded-cjk-invariant.mjs')
