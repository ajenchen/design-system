#!/usr/bin/env node
// meta-test for hover-reveal-uniform-actions-invariant(BL-272 同一區塊滑過才出現的操作要一樣,2026-12-06)。
//
// 這支跑在 gate-meta 的 core lane(保證沒有 storybook-static),所以只做不需要建置的兩面:
//   1. 判定表(閘自己的 --selftest):乾淨的區塊必綠、開盲盒 / 操作不同 / 兩列各異必紅、停用列與常駐同一顆不紅 —— 答錯一格就紅;
//   2. 缺建置不得讀成通過:指向不存在的建置,閘必須印 MISSING-BUILD 並以非 0 結束(不准掃 0 則 story 就綠)。
// 真建置上的現況(全 story 不抽樣)與對照組(--control:拿掉一列的操作必紅、再標停用必不紅)需要 storybook-static,
// 由 `npm run test:hover-reveal-uniform-actions` 在 CI「Verify browser(overlay list rows control group)」job 跑。
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { MISSING_BUILD_MARKER } from '../../../lib/launch-browser.mjs'

const GATE = 'scripts/gates/browser/hover-reveal-uniform-actions-invariant.mjs'
const run = (args) => {
  const r = spawnSync(process.execPath, [GATE, ...args], { stdio: 'pipe', encoding: 'utf8' })
  return { status: r.status, text: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
const problems = []

const table = run(['--selftest'])
if (table.status !== 0 || !/✓ selftest/u.test(table.text)) problems.push(`判定表沒過(exit ${table.status}):\n${table.text}`)

const missing = run([`--static=${join(tmpdir(), `hover-reveal-uniform-no-build-${process.pid}`)}`])
if (missing.status === 0 || !missing.text.includes(MISSING_BUILD_MARKER)) problems.push(`缺建置卻沒有報缺前置(exit ${missing.status}):\n${missing.text}`)

if (problems.length) {
  console.error(`✗ ${GATE} meta-test:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`✓ ${GATE}:判定表兩面全對;缺建置報缺前置、不讀成通過(真建置的現況與 --control 由 CI 瀏覽器 job 跑)`)
