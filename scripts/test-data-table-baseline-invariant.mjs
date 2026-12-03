#!/usr/bin/env node
// meta-test for data-table-baseline-invariant —— 現況必綠 + 對照組必紅。需要兩份建置(CI job verify-browser-datatable-baseline 建):
// 候選 = storybook-static、基準 = tmp/ref-storybook(合併基底的乾淨副本上建;CI 參考建置那一步)。--shard=k/n 原樣轉給閘(CI matrix)。
// 現況:有變的範例集合 = scripts/data-table-baseline-declared.json 這一次生效的筆數(候選有、合併基底那一份沒有的)。
// 對照組(--selftest):判定表 11 格(全部相同 / 沒宣告卻變 / 宣告了沒變 / 宣告且變 / 量不到 / 有變 + 量不到 / 一則都沒比到 /
// 計畫內沒有結果 / 宣告的鍵不在範圍(全範圍、縮小範圍)/ Map 形式的宣告)+ 宣告清單 8 格(取差、同則換一件、同則生效兩筆、清單形狀、
// repo 裡的清單讀得懂);再在候選建置上跑儀器對照組 —— 自己比自己 0 則有變、注入「每列 +1px」與「內容下移 0.5px」每一則都判成有變。
// 出處:governance/planning/2026-12-01-datatable-row-height.md 第 5.1 節(BL-168 第 0 項);跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from './lib/gate-selftest-meta.mjs'

const shardArgs = process.argv.slice(2).filter((a) => a.startsWith('--shard='))
runGateSelftestMeta('scripts/data-table-baseline-invariant.mjs', { baseArgs: shardArgs, selftestArgs: ['--selftest', ...shardArgs] })
