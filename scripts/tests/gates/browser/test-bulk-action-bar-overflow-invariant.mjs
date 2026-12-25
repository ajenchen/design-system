#!/usr/bin/env node
// meta-test for bulk-action-bar-overflow-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以那支的 MUTANTS 為準,各自剛好紅它負責的格)必紅。
// 不需要 storybook(DS 原始碼打包進空白頁),只需要 Chromium。出處:BL-633,批次操作列在 390 寬有 2–4 顆動作按不到。
// 2026-12-25 前跟 action-bar-toolbar-invariant 同一支、共用 16 分預算:那一支先用掉一大半,這一支的對照組跑到一半就被停。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs')
