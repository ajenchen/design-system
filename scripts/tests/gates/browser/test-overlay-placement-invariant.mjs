#!/usr/bin/env node
// meta-test for overlay-placement-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以那支的 MUTANTS 為準,各自剛好紅它負責的列)必紅。
// 不需要 storybook(DS 原始碼打包進空白頁),只需要 Chromium。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只證明「量具會紅」:現況整份量一趟,對照組只跑第 1 片(現況與契約覆蓋在第 0 片,再跑一次是同一份量兩遍);
// 整份對照組在 CI 要 17.4 分,裝不進這條分道給它的 13 分。
// 其餘各片每次 PR 都跑(ci.yml verify-browser-overlay-placement),片數由 ci.yml 推導,不寫死。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/overlay-placement-invariant.mjs'
runGateSelftestMeta(GATE, { selftestArgs: ['--selftest', `--shard=1/${ciShardCount(GATE)}`] })
