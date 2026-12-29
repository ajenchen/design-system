#!/usr/bin/env node
// meta-test for people-picker-sole-person-parity-invariant —— 現況必綠 + 對照組必紅。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只證明「量具會紅」:第 0 片自己就是一份完整的現況(原始碼段、捲軸、storybook 三對),再加它自己的弄壞(判定表、捲軸、放回 ×),只跑這一趟。
// 現況的各列分給兩個瀏覽器同時量(列彼此獨立,各自重新載入)。
// 切成 PR 片數的兩倍,是要讓第 0 片除了現況幾乎不再裝別的;每一道弄壞每次 PR 都跑(.github/workflows/ci.yml verify-browser-searchable-fields),片數由 ci.yml 推導,少一片就丟錯。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs'
runGateSelftestMeta(GATE, { once: ['--selftest', `--shard=0/${ciShardCount(GATE) * 2}`, '--lanes=2'] })
