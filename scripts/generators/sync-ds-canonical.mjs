#!/usr/bin/env node
// @gate-contract(2026-12-07 BL-279 trig2b:--check 這一行接進 ci.yml governance-control-plane,與深度稽核計畫 canonical-mirror-freshness 逐字相同)
//   保證: ds-canonical 是唯一正本 —— .claude / .agents 等 provider view 與兩份 package 範圍說明,和用 ds-canonical 重新產生的結果逐位元相同(0 drift)
//   紅: 手改任一份產生出來的 view、或改了正本沒重產 → --check 印「provider adapter post-check drift:<檔>:content」並 exit 1
//       (對照:2026-12-07 在 .claude/references/failure-class-registry.json 尾端加一個空白 → 紅並指名該檔;還原後 cmp 相同、重跑綠)
//   綠: 正本與 view 一致時 exit 0、印 0 drift;只讀檔比內容,不看時鐘、不連網,重跑結果相同
// Provider-neutral canonical sync. packages/design-system/ds-canonical is the only owner;
// .claude/**, .agents/**, and native hook configs are deterministic adapter views.
// @implements AGENTS.md#本專案 AI 治理核心 「**治理／infra 改動只改 canonical owner**,不得手改 build graph 宣告的 generated outputs」 sha:546c6e389690

import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkCanonicalViews, recoverInterruptedCanonicalSync, synchronizeCanonicalViews } from '../lib/canonical-sync-transaction.mjs'

export { checkCanonicalViews, recoverInterruptedCanonicalSync, synchronizeCanonicalViews }

const isMain = Boolean(process.argv[1]) && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
if (isMain) {
  try {
    const check = process.argv.includes('--check')
    const recover = process.argv.includes('--recover')
    if (check && recover) throw new Error('--check and --recover are mutually exclusive')
    if (recover) {
      const result = recoverInterruptedCanonicalSync()
      console.log(result.recovered
        ? `✓ recovered interrupted canonical sync ${result.transactionId}`
        : '✓ no interrupted canonical sync requires recovery')
    } else if (check) {
      const result = checkCanonicalViews()
      console.log(`✓ ds-canonical is authoritative; ${result.targetCount} generated provider-view files and 2 scoped package instructions have 0 drift`)
    } else {
      const result = synchronizeCanonicalViews()
      if (result.recovered.recovered) console.error(`⚠ recovered interrupted canonical sync ${result.recovered.transactionId} before regeneration`)
      console.log(`✓ transactionally generated ${result.generatedTargetCount} provider-view files from packages/design-system/ds-canonical and refreshed 2 scoped package instructions`)
    }
  } catch (error) {
    console.error(`❌ canonical provider sync failed:${error?.message || error}`)
    process.exitCode = 1
  }
}
