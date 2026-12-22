#!/usr/bin/env node
// meta-test for section-gap-invariant —— 現況必綠 + 對照組(--selftest 把修前實測 16 / 24、分隔線一側縮回、沒量到餵進判定必紅;
// 標題塊在頁面上把 8 改成 12 必只紅那一段、還原回綠 —— 這一段要建置)必紅。
// 跑法與判準的單一實作住在 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/section-gap-invariant.mjs')
