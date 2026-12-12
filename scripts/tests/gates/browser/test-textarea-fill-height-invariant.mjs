#!/usr/bin/env node
// meta-test for textarea-fill-height-invariant —— 現況必綠 + 對照組(--selftest:Field 根 / 控件那一層 / 框自己 / FieldGroup / 水平排右欄不長高、
// 最矮改成 0、拖拉手把沒關)必紅。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/textarea-fill-height-invariant.mjs')
