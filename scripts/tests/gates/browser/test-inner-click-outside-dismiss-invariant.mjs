#!/usr/bin/env node
// meta-test for inner-click-outside-dismiss-invariant —— 現況必綠 + 對照組必紅。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只證明「量具會紅」:現況整份量一趟,對照組只跑第 1 片(只有弄壞的;現況在第 0 片,再跑一次是同一份量兩遍)。
// 其餘各片每次 PR 都跑(.github/workflows/ci.yml verify-browser-nested-dismiss);片數由 ci.yml 推導,少一片就丟錯。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs'
runGateSelftestMeta(GATE, { selftestArgs: ['--selftest', `--shard=1/${ciShardCount(GATE)}`] })
