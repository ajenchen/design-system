#!/usr/bin/env node
// meta-test for propose-discipline-ci-invariant(BL-279 check_propose_discipline.sh r3 在 PR CI 的那一份,2026-12-07)。
//   1. 判定表(閘自己的 --selftest S1–S5):合成的 Stop 輸入真的讓 hook 的 r3 判到(沒出處的提案紅、有出處綠)、目錄判定與 hook 同、
//      只判這次寫入 —— 任一格答錯就紅;合成格式一壞,hook 會「看不到就不判」,S1 先紅。
//   2. 讀不到 PR base 不得讀成「沒有文件」:--base 指向不存在的 commit 必須以儀器失效(exit 2)結束。
// 對 PR 的實跑由 CI hooks-ci-replay job 第 0 片(ci.yml「Replay propose-discipline r3 over PR planning docs」)每個 PR 跑。
import { spawnSync } from 'node:child_process'

const GATE = 'scripts/gates/static/propose-discipline-ci-invariant.mjs'
const run = (args) => {
  const r = spawnSync(process.execPath, [GATE, ...args], { stdio: 'pipe', encoding: 'utf8' })
  return { status: r.status, text: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
const problems = []
const table = run(['--selftest'])
const cases = (table.text.match(/✓ S\d+/gu) ?? []).length
if (table.status !== 0 || !table.text.includes('SELFTEST PASS') || cases < 5) problems.push(`判定表沒過(exit ${table.status},✓ ${cases} 格):\n${table.text}`)
const base = run([`--base=${'0'.repeat(40)}`])
if (base.status !== 2 || !base.text.includes('INSTRUMENT-FAIL')) problems.push(`讀不到 PR base 卻沒有判儀器失效(exit ${base.status}):\n${base.text}`)
if (problems.length) {
  console.error(`✗ ${GATE} meta-test:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`✓ ${GATE}:判定表 ${cases} 格全對;讀不到 PR base 判儀器失效、不讀成通過(對 PR 的實跑由 CI hooks-ci-replay job 第 0 片跑)`)
