#!/usr/bin/env node
// @gate-contract
//   保證: LinkTo 和 StoryLink 核對 Storybook 實際收錄的顯示名。
//   紅: 錯收資料名稱、隱藏目標、漏掉換行或順序不同的連結時退出 1。
//   綠: 正常連結可通過，每個錯誤連結都指出獨立的來源與原因，退出 0。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const gate = fileURLToPath(new URL('../../../gates/static/check-story-linkto-targets.mjs', import.meta.url))
const cwd = mkdtempSync(join(tmpdir(), 'story-links-'))
const dir = join(cwd, 'packages/design-system/src/components/Example')

function check(cases) {
  const links = ['StoryLink', 'LinkTo'].flatMap(tag => cases.map(([props]) => `<${tag}
  ${props} />`))
  writeFileSync(join(dir, 'example.principles.stories.tsx'), `export default { title: 'Design System/Example/設計原則' }
const page = 'Design System/Example/展示'
export const UsageGuidance = {
  render: () => <>
    {/* <StoryLink kind="不存在" name="註解" /> */}
    ${links.join('\n')}
  </>,
}`)
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--', gate, '--check'], { cwd, encoding: 'utf8' })
  const diagnostics = cases.map(([, reason]) => reason).filter(Boolean)
  assert.equal(status, diagnostics.length ? 1 : 0, stderr + stdout)
  assert.ok(stdout.includes(`links: ${links.length} | 斷鏈: ${2 * diagnostics.length}`), stdout)
  const errors = stdout.trim().split('\n').filter(line => line.includes('example.principles.stories.tsx:'))
  assert.equal(errors.length, 2 * diagnostics.length, stdout)
  errors.forEach((line, index) => assert.match(line, diagnostics[index % diagnostics.length]))
}

try {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'example.stories.tsx'), `export default { title: 'Design System/Example/展示', excludeStories: ['Helper'] }
export const Save = { name: '儲存變更', args: {
  name: '只是資料',
} }
export const ResetForm = {}
export const Probe = { name: '測試', tags: ['test-only'] }
export const Hidden = { tags: ['!dev'] }
export const Helper = {}
export const First = { name: '同名' }
export const Second = { name: '同名', tags: ['test-only'] }
`)
  const valid = [
    ['name={"儲存變更"} kind={page}'],
    ['kind="Design System/Example/展示" name={`Reset Form`}'],
  ]
  check(valid)
  check([
    ...valid,
    ['name="儲存變更" kind="已移除頁面"', /已移除頁面.*找不到頁面/],
    ['name="規格已變" kind={page}', /規格已變.*找不到範例/],
    ['kind={page} name="Save"', /Save.*找不到範例/],
    ['kind={page} name="只是資料"', /只是資料.*找不到範例/],
    ['kind={page} name="Helper"', /Helper.*找不到範例/],
    ['kind={page} name="測試"', /測試.*讀者看不到/],
    ['kind={page} name="Hidden"', /Hidden.*讀者看不到/],
    ['kind={page} name="同名"', /存在同名範例/],
    ['kind={page}', /請明寫/],
    ['name={getStory()} kind={page}', /請明寫/],
  ])
  check(valid)
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
console.log('✓ 兩種連結都只接受可見範例的顯示名')
