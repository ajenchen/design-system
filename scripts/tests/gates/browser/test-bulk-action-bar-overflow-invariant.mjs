#!/usr/bin/env node
// meta-test for bulk-action-bar-overflow-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以那支的 MUTANTS 為準,各自剛好紅它負責的格)必紅。
// 不需要 storybook(DS 原始碼打包進空白頁),只需要 Chromium。出處:BL-633,批次操作列在 390 寬有 2–4 顆動作按不到。
// 夜間只證明「量具會紅」:對照組只跑一小片(現行原始碼那一趟每片都有);其餘各片每次 PR 都跑(ci.yml verify-browser-sweeps),片數由 ci.yml 推導,不寫死。
// 2026-12-25 前跟 action-bar-toolbar-invariant 同一支、共用 16 分預算:那一支先用掉一大半,這一支的對照組跑到一半就被停。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/bulk-action-bar-overflow-invariant.mjs'
// 對照組那一趟自己就先把現況整份量一遍(現況紅它也紅),不另跑一趟現況;PR 的一片放不進單支預算,再切成兩半、只跑一半
runGateSelftestMeta(GATE, { once: ['--selftest', `--shard=0/${ciShardCount(GATE) * 2}`] })
