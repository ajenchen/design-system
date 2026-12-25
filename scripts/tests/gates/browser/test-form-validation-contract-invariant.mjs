#!/usr/bin/env node
// meta-test for form-validation-contract-invariant —— 現況必綠 + 對照組必紅。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只需證明「量具會紅」:對照組只跑第 0 片(含基準與契約覆蓋);不分片的完整 --selftest 約 37 分(兩片 1,164 + 1,069 秒),裝不進單支上限 32 分。
// 其餘各片每次 PR 都跑(.github/workflows/ci.yml verify-browser-control-groups);片數由 ci.yml 推導,不寫死。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/form-validation-contract-invariant.mjs'
runGateSelftestMeta(GATE, { selftestArgs: ['--selftest', `--shard=0/${ciShardCount(GATE)}`] })
