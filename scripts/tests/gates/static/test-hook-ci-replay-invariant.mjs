#!/usr/bin/env node
// meta-test for hook-ci-replay-invariant(BL-279 會擋的 hook 在 PR CI 的那一份,2026-12-07)。
//
// 全樹重播一次要數分鐘到半小時(見閘檔頭「耗時」),這支只做不必掃整棵樹的三面:
//   1. 判定表(閘自己的 --selftest S1–S17):真 hook 對違規紅、對乾淨綠、基準內放行、基準外多一行擋、要縮、三種儀器失效、
//      新檔模式(正本外新建待辦清單檔紅 / 一般檔名綠 / 沒登記的 provider = 儀器失效)、
//      基準檔寫出去的形狀(原文每種只存一次、讀回來照樣判)—— 任一格答錯就紅;
//   2. 分片參數寫錯不得讀成「這一片沒有檔」:--shard=3/2 必須以儀器失效(exit 2)結束;
//   3. 新檔模式讀不到 PR base 不得讀成「沒有新檔」:--added-since 指向不存在的 commit 必須以儀器失效(exit 2)結束。
// 全樹的現況與基準比對由 CI「Hook CI replay」job(ci.yml hooks-ci-replay)每個 PR 跑。
import { spawnSync } from 'node:child_process'

const GATE = 'scripts/gates/static/hook-ci-replay-invariant.mjs'
const run = (args) => {
  const r = spawnSync(process.execPath, [GATE, ...args], { stdio: 'pipe', encoding: 'utf8' })
  return { status: r.status, text: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
const problems = []

const table = run(['--selftest'])
const cases = (table.text.match(/✓ S\d+/gu) ?? []).length
if (table.status !== 0 || !table.text.includes('SELFTEST PASS') || cases < 18) problems.push(`判定表沒過(exit ${table.status},✓ ${cases} 格):\n${table.text}`)

const shard = run(['--shard=3/2'])
if (shard.status !== 2 || !shard.text.includes('INSTRUMENT-FAIL')) problems.push(`--shard=3/2 沒有判儀器失效(exit ${shard.status}):\n${shard.text}`)

const base = run(['--hooks=enforce_home_charter.sh', '--added-only', `--added-since=${'0'.repeat(40)}`])
if (base.status !== 2 || !base.text.includes('INSTRUMENT-FAIL')) problems.push(`讀不到 PR base 卻沒有判儀器失效(exit ${base.status}):\n${base.text}`)

if (problems.length) {
  console.error(`✗ ${GATE} meta-test:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`✓ ${GATE}:判定表 ${cases} 格全對;分片參數錯、讀不到 PR base 都判儀器失效、不讀成通過(全樹比對由 CI hooks-ci-replay job 跑)`)
