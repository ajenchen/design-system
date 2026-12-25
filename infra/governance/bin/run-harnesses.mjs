import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import {
  createAllHarnessReceipt,
  invalidateAllHarnessReceipt,
  runHarnessRegistry,
  writeAllHarnessReceipt,
} from '../lib/harness-runner.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

// 零參數 = 整份(唯一會發 All-Harness 收據的跑法);`--part=<段名>` = 只跑一段(夜間 workflow 一段一個 job,
// 段的切法 = harness-runner.mjs 的 harnessExecutionParts;分段跑不發收據、也不動既有收據)。BL-055,2026-12-03。
const args = process.argv.slice(2)
const partArg = args.length === 1 ? /^--part=([a-z][a-z0-9-]*)$/.exec(args[0]) : null

if (process.env.GOVERNANCE_HARNESS_ACTIVE === '1') {
  console.error('Harness runner blocked: nested all-Harness execution is forbidden')
  process.exitCode = 1
} else if (args.length > 1 || (args.length === 1 && !partArg)) {
  console.error('Usage: node infra/governance/bin/run-harnesses.mjs [--part=<lane id | non-meta | non-meta-2>]')
  process.exitCode = 2
} else {
  const part = partArg ? partArg[1] : null
  try {
    if (part === null) invalidateAllHarnessReceipt({ repoRoot: REPO_ROOT })
    const summary = await runHarnessRegistry({
      repoRoot: REPO_ROOT,
      part,
      onCommandStart({ index, total, argv, registeredBy }) {
        const domains = registeredBy.map(item => item.domain).join(',')
        console.log(`\n[Harness${part === null ? '' : ` part ${part}`} ${index + 1}/${total}] ${argv.join(' ')} [${domains}]`)
      },
    })
    if (part === null && summary.status === 'passed') {
      const receipt = createAllHarnessReceipt({ repoRoot: REPO_ROOT, summary })
      writeAllHarnessReceipt(receipt, { repoRoot: REPO_ROOT })
    }
    console.log('\n' + JSON.stringify(summary, null, 2))
    if (summary.status !== 'passed') process.exitCode = 1
  } catch (error) {
    console.error(`Harness runner blocked: ${error.message}`)
    process.exitCode = 1
  }
}
