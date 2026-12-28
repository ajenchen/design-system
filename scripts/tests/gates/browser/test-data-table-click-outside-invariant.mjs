#!/usr/bin/env node
// meta-test for data-table-click-outside-invariant —— 現況必綠 + 對照組必紅。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只跑對照組的第 1 片:那一片先把現行原始碼的全部列量過一遍、驗契約覆蓋,再跑分到的弄壞 —— 現況整份每晚仍量到一次,不另跑一趟。
// 第 0 片刻意什麼都不跑(見那支的 SHARD),不能拿來當夜間那一片。其餘各片每次 PR 都跑(.github/workflows/ci.yml
// verify-browser-nested-dismiss);片數由 ci.yml 推導,少一片就丟錯。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/data-table-click-outside-invariant.mjs'
// 切成 PR 片數的兩倍:帶現況的那一片只再裝一道弄壞,留得出夜間單支預算的餘裕
runGateSelftestMeta(GATE, { once: ['--selftest', `--shard=1/${ciShardCount(GATE) * 2}`] })
