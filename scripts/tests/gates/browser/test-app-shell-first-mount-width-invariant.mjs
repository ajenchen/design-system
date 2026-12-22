#!/usr/bin/env node
// meta-test for app-shell-first-mount-width-invariant(BL-145 AppShell 第一次掛上時 Menu 側欄不滑開,2026-12-01)——
// 現況必綠 + 對照組(閘自己的 --selftest:在真的原始碼上拿掉防護必紅、過渡永遠不開必紅)。跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/app-shell-first-mount-width-invariant.mjs')
