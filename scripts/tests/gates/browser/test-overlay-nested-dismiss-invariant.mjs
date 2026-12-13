#!/usr/bin/env node
// meta-test for overlay-nested-dismiss-invariant —— 現況必綠 + 對照組(--selftest:單一根因突變,清單以腳本的 MUTANTS 為準 ——
// SelectMenu 的點外判斷(修前「任何 popper 殼」/ 第一版「不裝著它的那一層」/ 不認自己的零件 / 吞掉下一格那一下)、InlineEdit 指標與 focusout 兩條路各一、
// 並存對話框守衛 (3) —— 各自必須剛好紅它負責的契約列,對照列全程綠)必紅。不需要 storybook(原始碼打包進空白頁)。
// 出處:user 2026-10-30 第十五輪「篩選 / 排序面板的欄位選單點外不關、可同時開好幾個」。跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'
import { ciShardCount } from '../../../lib/ci-shard-count.mjs'

// 夜間 meta-test 只需證明「量具會紅」:對照組只跑第 0/5 片(含基準與契約覆蓋;--lanes=2 與 CI 同)(2026-12-06,BL-055 夜間第一次讀回 —— core lane 6 分上限內跑不完不分片的 --selftest(本機 1084 秒))。
// 其餘四片在每次 PR 的 CI(.github/workflows/ci.yml verify-browser-nested-dismiss 每一格 --shard)都會跑完;實測與預算依據見 harness-source-inventory.json 該 lane 的 memberTimeoutOverrides 與 nightly-impl 報告。
// 分母由 ci.yml matrix 推導(BL-291;原寫死 0/5)
runGateSelftestMeta('scripts/gates/browser/overlay-nested-dismiss-invariant.mjs', { selftestArgs: ['--selftest', `--shard=0/${ciShardCount('scripts/gates/browser/overlay-nested-dismiss-invariant.mjs')}`, '--lanes=2'] })
