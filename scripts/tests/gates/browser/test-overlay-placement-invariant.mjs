#!/usr/bin/env node
// meta-test for overlay-placement-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以那支的 MUTANTS 為準,各自剛好紅它負責的列)必紅。
// 不需要 storybook(DS 原始碼打包進空白頁),只需要 Chromium。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
// 夜間只證明「量具會紅」:第 0 片自己先把現況整份量一趟、驗契約覆蓋,再跑分到的弄壞,所以只跑這一趟,不另跑現況。
// 每一道弄壞都是一整趟,PR 的一片在夜間單支預算裡放不下,切成 PR 片數的六倍、只跑一份。
// 每一道弄壞每次 PR 都跑(ci.yml verify-browser-overlay-placement),片數由 ci.yml 推導,不寫死。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

const GATE = 'scripts/gates/browser/overlay-placement-invariant.mjs'
runGateSelftestMeta(GATE, { once: ['--selftest', `--shard=0/${ciShardCount(GATE) * 6}`] })
