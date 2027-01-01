/**
 * 分片閘在 PR CI 切幾片 —— 由 .github/workflows/ci.yml 的 matrix 推導(BL-291,2026-12-08,0.1.0-beta.162)。
 *
 * 為什麼:夜間 meta-test 為了裝進單支預算,只跑「與 PR 同切法的第 0 片」(test-calendar-month-invariant、test-escape-and-focus-contract、
 * test-overlay-nested-dismiss、test-data-table-panel-reset-clear;現在各切幾片看 ci.yml)。分母原本寫死在 meta-test 裡、與 ci.yml 的 matrix 各寫一份 ——
 * ci.yml 拆格(BL-046 那種)時夜間那一片就不再是 PR 的第 0 格,單支預算的實測依據也跟著失效,卻沒有任何東西會紅。
 * 這裡讀 ci.yml:找出跑 `node <gate> … --shard="$SHARD"`(或 `${{ matrix.shard }}`)的步驟,回它那個 job 的 matrix.shard 有幾格。
 * 那一步另標 `# ci-shards: <M>`(一格再切 M 小片同時跑,scripts/lib/ci-parallel-lines.mjs)→ 回 格數 × M:真的跑的是那麼多片。
 * 片號直接寫在指令上的(`--shard=0/2`,各片跟別的檢查同格時),那個 job 必須 0/n … (n−1)/n 各一行,回 n。
 * 找不到、或兩個 job 切法不同 → 丟錯(量具失效),不退回寫死的數字。
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'yaml'
import { shardFactor } from './ci-parallel-lines.mjs'

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SHARD_ARG = /--shard=(?:"\$\{?SHARD\}?"|\$\{?SHARD\}?|"?\$\{\{\s*matrix\.shard\s*\}\}"?)(?=\s|$)/

/** 純函式:workflow(已解析)裡跑 gate(repo 相對路徑)且帶 matrix 分片參數的 job → 分片數。 */
export function shardCountFromWorkflow(doc, gate) {
  const escaped = gate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const runsGate = new RegExp(`(?:^|\\s)node\\s+(?:\\./)?${escaped}(?=\\s)`)
  const counts = new Map()
  for (const [jobId, job] of Object.entries(doc?.jobs ?? {})) {
    const lines = (job?.steps ?? []).flatMap((step) => String(step?.run ?? '').split('\n')).filter((line) => !/^\s*#/.test(line))
    const written = lines.filter((line) => runsGate.test(line)).flatMap((line) => /--shard=(\d+\/\d+)(?=\s|$)/.exec(line)?.[1] ?? [])
    if (written.length) {
      const n = Number(written[0].split('/')[1])
      const want = Array.from({ length: n }, (_, k) => `${k}/${n}`)
      if (n < 1 || [...written].sort().join() !== [...want].sort().join()) throw new Error(`ci-shard-count:${jobId} 跑 ${gate} 的片是 ${written.join('、')},應剛好是 ${want.join('、')}`)
      counts.set(jobId, n)
      continue
    }
    const factors = new Set((job?.steps ?? []).map((step) => String(step?.run ?? '')).filter((run) => run.split('\n').some((line) => !/^\s*#/.test(line) && runsGate.test(line) && SHARD_ARG.test(line))).map(shardFactor))
    if (!factors.size) continue
    if (factors.size > 1) throw new Error(`ci-shard-count:${jobId} 跑 ${gate} 的幾步,一格切的小片數不同(${[...factors].join('、')})`)
    const shards = job?.strategy?.matrix?.shard
    if (!Array.isArray(shards) || shards.length === 0) throw new Error(`ci-shard-count:${jobId} 跑 ${gate} 帶 --shard,卻沒有 matrix.shard`)
    counts.set(jobId, shards.length * [...factors][0])
  }
  if (counts.size === 0) throw new Error(`ci-shard-count:ci.yml 沒有任何一步跑 ${gate} 並帶 --shard="$SHARD"(量具失效,不退回寫死的分片數)`)
  const distinct = [...new Set(counts.values())]
  if (distinct.length > 1) throw new Error(`ci-shard-count:${gate} 在不同 job 切法不同(${[...counts].map(([j, n]) => `${j}=${n}`).join('、')})`)
  return distinct[0]
}

/** 讀 repo 的 ci.yml 回 gate 在 PR CI 切幾片。 */
export function ciShardCount(gate, { root = DEFAULT_ROOT } = {}) {
  return shardCountFromWorkflow(yaml.parse(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')), gate)
}
