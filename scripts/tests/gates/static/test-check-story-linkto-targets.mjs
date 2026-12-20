#!/usr/bin/env node
// @gate-contract
//   保證: 驗證跨頁連結會攔下不存在的範例名稱或頁面。所有寫入都在暫存目錄。
//   紅: 資料夾掃描失敗、錯誤連結未被攔下或正常連結被誤擋時退出 1。
//   綠: 真實範例前後各通過一次，LinkTo 和 StoryLink 各通過正反測試，退出 0。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../../../', import.meta.url))
const gate = join(repo, 'scripts/gates/static/check-story-linkto-targets.mjs')

function check(cwd, expected = 0, diagnostic) {
  const result = spawnSync(process.execPath, [gate, '--check'], { cwd, encoding: 'utf8' })
  if (result.error) throw result.error
  assert.equal(result.status, expected, result.stderr + result.stdout)
  assert.match(result.stdout, /stories scanned: [1-9]/)
  if (diagnostic) assert.match(result.stdout, diagnostic)
}

check(repo)
const temp = mkdtempSync(join(tmpdir(), 'story-links-'))
try {
  const dir = join(temp, 'packages/design-system/src/components/Example')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'example.stories.tsx'), `export default { title: 'Design System/Example/展示' }
export const Save = {
  name: '儲存變更',
}
`)
  for (const link of ['LinkTo', 'StoryLink']) {
    function example(kind = '展示', name = '儲存變更') {
      writeFileSync(join(dir, 'example.principles.stories.tsx'), `export default { title: 'Design System/Example/設計原則' }
export const UsageGuidance = {
  render: () => <${link} kind="Design System/Example/${kind}" name="${name}">試用</${link}>,
}
`)
    }
    example()
    check(temp)
    example('展示', '已移除的名稱')
    check(temp, 1, /LinkTo name="已移除的名稱"/)
    example('已移除的頁面')
    check(temp, 1, /kind="Design System\/Example\/已移除的頁面"/)
    example()
    check(temp)
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
check(repo)
console.log('✓ LinkTo 和 StoryLink 都能辨識錯誤名稱與不存在的頁面')
