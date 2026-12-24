#!/usr/bin/env node
// meta-test for doc-heading-inventory-invariant —— 現況必綠 + 對照組必紅。需要 storybook 建置(瀏覽器 lane)。
// 對照組(--selftest,完整跑):判定表;真頁面 Popover 設計原則「使用指引」、Avatar 與 Button 展示的自動文件頁各注入破壞,紅的必須正好是那一條
// (上方距離 / 下方距離 / 字級 / 最寬 / 跟範例名稱同級 / 參數表的表頭底色與說明字級);不存在的 story / 假建置 → 儀器失效。
// baseline 用 --limit=60 收斂:這支驗的是**偵測力**(該紅會不會紅),覆蓋率由 CI 的完整掃描負責(同 test-avatar-anchor-box-invariant.mjs 的理由)。
// 跑法與判準的單一實作住 scripts/lib/gate-selftest-meta.mjs。
import { runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'

runGateSelftestMeta('scripts/gates/browser/doc-heading-inventory-invariant.mjs', { baseArgs: ['--limit=60'] })
