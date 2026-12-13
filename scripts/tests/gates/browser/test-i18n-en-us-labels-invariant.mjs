#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: scripts/gates/browser/i18n-en-us-labels-invariant.mjs 現況必綠(英文字表涵蓋每個鍵、篩選運算子 = AG Grid 覆蓋表、值沒有中文、包 provider 的 SSR 場景沒有中文),
 *         而且它的對照組(--selftest:值改中文 / 刪鍵 / 多鍵 / 運算子改一個字 / 多一個沒列的例外 / 覆蓋表與 AG Grid 原文不符 / 複數與可選參數那一面回中文 / 元件寫死不經 t())真的會紅 —— 綠燈不是恆綠。
 *   紅: 現況判定紅,或 --selftest 任一突變沒紅在該紅的列 → 本 meta-test 紅。
 *   綠: 現況判定綠且 --selftest 每個突變都剛好紅該紅的列。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
 */
// meta-test for i18n-en-us-labels-invariant —— 現況必綠 + 對照組(--selftest 的單一根因突變:字表值改中文、刪鍵、多鍵、運算子覆蓋表的三種壞法、
// 複數另一面 / 可選參數回中文、元件把字寫死)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/i18n-en-us-labels-invariant.mjs')
