#!/usr/bin/env node
// meta-test for radio-group-tab-stop-invariant —— 現況必綠 + 對照組必紅。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只證明「量具會紅」:對照組只跑一半(第 0/2 片);整份用到單支上限 5 分的八成七。整份對照組每次 PR 都跑(npm run test:radio-group-tab-stop)。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/radio-group-tab-stop-invariant.mjs', { selftestArgs: ['--selftest', '--shard=0/2'] })
