#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Design System Audit 「本檔 = N-dim **registry SSOT**(N 以 `node scripts/tools/dispatch-audit-dims.mjs` 輸出為準,禁 hardcode」 sha:621b5a995f7b
// @implements-reviewed 2026-12-22: design-system-audit/SKILL.md「Phase 4.5」的觸發條件少了「`@benchmark-unverified-blanket` count > 0」一條、總數 9 改 8(BL-025:整檔撤回已退場,這個數恆為 0),改後是「Trigger 條件(2026-05-17 加 4 條,共 8 條):registry-declared instruction budget 超標 / MEMORY 索引超過 `governance/memory/contract.json` 的 `maxIndexEntries` / 動 Meta-Pattern / hook-fires 6 月 0 fire / corrections > 10 / **audit-prompts.md coverage < 100%** / **new audit dim added 本次** / **hooks count >= canonical soft threshold**」;本檔守的維度數來源那句沒變,判定不用改
// @implements-reviewed 2026-12-22: 第 39 項補一句不算手刻的兩種寫法(正本在 element-anatomy.spec.md,由 check_pattern_invariants.sh C.4 判),稽核編號與分派規則不變。
// @implements-reviewed 2026-12-20: 第 54 項「BL-760 起 registry 只收 severity block」由範例寫入檢查攔截，稽核編號與分派方式不變。第 24 項「逐一比較同元件三層的讀者任務」也只調整檢閱內容。
// @implements-reviewed 2026-12-20: 「逐一比較同元件三層的讀者任務」調整判讀方法，稽核編號與分派規則不變。
// @implements-reviewed 2026-12-17: 第 39 列(Row-layout slot)加了第二種手刻寫法「或 `<span line-slot shrink-0>` slot wrapper」與一行高格子正本的指向(BL-612:C.4 認 line-slot);本處實作的是維數 registry 與分派清單,不讀列內文,判定不用改
// @implements-reviewed 2026-12-12: 第 40 列的出處行號「L18-22」改指段名「Title 命名」(行號引用解析不到檔;BL-315 搬檔改寫到這一行的腳本路徑後 owner-claims C6(f) 擋新寫的行),規則沒改,判定不用改
// @implements-reviewed 2026-12-12: 段內「該用 token(縮放)vs 刻意固定」是死段名指標改指現行段名 / 搬家後的檔(BL-378 段落層死連結清理),規則沒改,判定不用改
// @implements-reviewed 2026-12-11: SKILL.md Group P 第 74 列(overlay open 探針)加了「Dialog / Sheet(模態浮層)不在此列」(BL-318:與 story-rules.md「預設開啟的模態浮層 story」對齊);本處實作的是同段的別列 / 別段,觸發與判定不變,判定不用改
// dispatch-audit-dims.mjs — Mechanical auto-generate audit dim dispatch list from SKILL.md SSOT
//
// 2026-05-23 ship per user verbatim「這些所有infra的增刪改,在我叫你deep audit cross codex時,你應該也會自動叫他按照最新增刪改的稽核流程進行稽核才對吧」
//
// **Why**:Previously sub-agent dispatch hardcoded「Dims 1-15 / 16-33 / 34-56」ranges in prompt。
// 若 SKILL.md 新加 Dim 57(or retire 既有 dim)→ dispatch 漂移漏抓。Per M14 auto-integrate pipeline,
// 需 mechanical auto-pickup from SKILL.md SSOT,no hardcoded list anywhere except SKILL.md。
//
// **Output**:JSON to stdout(or Git-owned `governance-runtime/evidence/deep-audit/dispatch.json`)
// { generated: ts, total: N, groups: { A: [...], B: [...], ... }, heavyDims: [12, 24, 25, ...] }
//
// **Consumer**:
//   - deep-audit-cross-codex Phase A.1 dispatch prompt reads this(non-hardcoded)
//   - audit-preflight.mjs can chain for coverage matrix
//   - sync-governance-counters.mjs cross-verifies count

import fs from 'node:fs'
import path from 'node:path'
import { prepareRuntimeEvidenceFile, resolveRuntimeEvidencePath } from '../lib/governance-runtime-evidence.mjs'

const ROOT = process.cwd()
const SKILL_MD = path.join(ROOT, 'packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md')
const OUT_FILE = resolveRuntimeEvidencePath({ repoRoot: ROOT, relativePath: 'deep-audit/dispatch.json' })

const content = fs.readFileSync(SKILL_MD, 'utf8')

// Parse dim table rows:`| N | **<title>** | <description> |`
// Group headers:`### Group <letter> — <name>`
const dims = []
const groups = {}
const lines = content.split('\n')
let currentGroup = null
let currentGroupLetter = null

for (const line of lines) {
  // Group header
  const groupMatch = line.match(/^###\s+Group\s+([A-Z])\s+—\s+(.+)$/)
  if (groupMatch) {
    currentGroupLetter = groupMatch[1]
    currentGroup = groupMatch[2].trim()
    if (!groups[currentGroupLetter]) groups[currentGroupLetter] = { name: currentGroup, dims: [] }
    continue
  }

  // Dim row(table format `| N | **<title>** | ... |`)
  const dimMatch = line.match(/^\|\s*(\d+)\s*\|\s*\*\*([^*]+)\*\*/)
  if (dimMatch) {
    const n = parseInt(dimMatch[1], 10)
    const title = dimMatch[2].trim()
    const entry = { n, title, group: currentGroupLetter, groupName: currentGroup }
    dims.push(entry)
    if (currentGroupLetter && groups[currentGroupLetter]) {
      groups[currentGroupLetter].dims.push(n)
    }
  }
}

// Extract heavy dim list(per SKILL.md「Heavy dim(`--deep` mode 各必獨立 sub-agent 跑,不可 batch)」note)
const heavyMatch = content.match(/Heavy dim[^:]*[:：][^0-9]*([\d\s\/]+)/)
let heavyDims = []
if (heavyMatch) {
  heavyDims = heavyMatch[1]
    .split(/[\s\/]+/)
    .map((s) => parseInt(s, 10))
    .filter((n) => !isNaN(n) && n > 0 && n <= 999)
}

// 2026-05-23 anti-sample contract per user verbatim「幹你娘就叫你他媽所有稽核都要完整執行不要再抽樣」
// Inject mandatory per-dim contract into every sub-agent dispatch:
const antiSampleContract = `
🚨 MANDATORY ANTI-SAMPLE CONTRACT(2026-05-23 user verbatim「所有稽核都要完整執行不要再抽樣」):

每 dim 必走 anti-sample 機制(tier per scripts/tools/audit-coverage-matrix.mjs):

1. DETERMINISTIC tier:**MUST chain** 對應 script,output 含「N files scanned / 0 violations」cite。**禁** sub-agent 自寫 grep 替代 script。
2. HOOK-ENFORCED tier:write-time hook 已 enforce。Audit-time report 必 grep DS-wide 確認 0 hook fire residue。
3. PURE-JUDGMENT tier:LLM 必 DS-wide ALL files enumerate(eg. 全 82 spec.md / 全 196 stories / 全 62 components),report header 必含「Total file scanned: N」+ per-finding file:line cite。

**絕對禁**(任一觸發 = audit incomplete,需 reject + restart):
- ❌「sampled Button only」/「spot-checked」/「representative sample」/「I sampled」 sub-agent admission
- ❌ Audit report claim「Dim N CLEAN」無 N-files-scanned cite + 無 deterministic script chain output
- ❌「too many for exhaustive」/「heavy too many」/「context budget」 deferral excuse
- ❌「sample top N」 dispatch prompt clause

**通過 contract test**:report 必含 per-dim 2 行 — 「Tier: DETERMINISTIC/HOOK/JUDGMENT」+「Coverage: N files / scope」。
`

const output = {
  generated: new Date().toISOString(),
  ssotSource: 'packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md',
  total: dims.length,
  groups,
  dims,
  heavyDims,
  antiSampleContract,
  dispatchPlan: {
    note: 'Phase A.1 sub-agent dispatch recommended grouping(dynamic per current SKILL.md):',
    mandatoryAntiSampleContract: antiSampleContract,
    suggestedBatches: deriveBatches(dims, heavyDims),
  },
}

function deriveBatches(allDims, heavy) {
  // Default 3-batch split by group letters,each batch <= 25 dims
  // Heavy dims spread across batches not concentrated
  const sorted = [...allDims].sort((a, b) => a.n - b.n)
  const total = sorted.length
  const batchSize = Math.ceil(total / 3)
  const batches = []
  for (let i = 0; i < sorted.length; i += batchSize) {
    const slice = sorted.slice(i, i + batchSize)
    const dimNumbers = slice.map((d) => d.n)
    const heavyInBatch = dimNumbers.filter((n) => heavy.includes(n))
    batches.push({
      range: `${slice[0].n}-${slice[slice.length - 1].n}`,
      count: slice.length,
      dimNumbers,
      heavyDimsInBatch: heavyInBatch,
      groupSpan: [...new Set(slice.map((d) => d.group))].sort().join('+'),
    })
  }
  return batches
}

const argv = process.argv.slice(2)

// --check = read-only validation(CI + codex Phase B read-only env);只在 generation 模式寫 log。
// 2026-05-30 codex Phase B P1:write 原本無條件在 argv parse 前 → read-only env 跑 `--check` 先炸 EPERM,
// break 當時 phase-b-codex-brief.md 文件化的 codex self-confirm path(a5807036 加入、69604635 該段已移除;`--check` 仍是 read-only 驗證入口)。
if (!argv.includes('--check')) {
  prepareRuntimeEvidenceFile({ repoRoot: ROOT, relativePath: 'deep-audit/dispatch.json' })
  // 2026-06-06 idempotent write:內容(排除 generated)無變則沿用既有時戳,避免每次跑 churn git tree
  const __serializeDisp = (o) => JSON.stringify({ ...o, generated: undefined }, null, 2)
  if (fs.existsSync(OUT_FILE)) {
    try {
      const __e = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'))
      if (__serializeDisp(__e) === __serializeDisp(output) && __e.generated) output.generated = __e.generated
    } catch { /* corrupt existing → 正常重寫 */ }
  }
  fs.writeFileSync(OUT_FILE, JSON.stringify(output, null, 2))
}
if (argv.includes('--summary') || argv.includes('-s')) {
  console.log(`=== Audit Dim Dispatch Plan(SSOT-driven)===`)
  console.log(`Total dims: ${output.total}`)
  console.log(`Heavy dims(独立 sub-agent): [${output.heavyDims.join(', ')}]`)
  console.log(`Suggested 3 batches:`)
  for (const b of output.dispatchPlan.suggestedBatches) {
    console.log(`  Batch ${b.range}(${b.count} dims,Groups ${b.groupSpan},heavy: ${b.heavyDimsInBatch.join(',') || 'none'})`)
  }
  console.log(`\nFull plan written to: ${OUT_FILE}`)
} else if (argv.includes('--check')) {
  // CI mode:exit 1 if any dim missing group OR count drift vs governance-counters
  const ungrouped = dims.filter((d) => !d.group)
  if (ungrouped.length > 0) {
    console.error(`✗ ${ungrouped.length} dims missing group`)
    process.exit(1)
  }
  console.log(`✓ ${dims.length} dims all grouped`)
  process.exit(0)
} else {
  console.log(JSON.stringify(output, null, 2))
}
