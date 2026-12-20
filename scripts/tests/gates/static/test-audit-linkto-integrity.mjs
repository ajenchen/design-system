#!/usr/bin/env node
// @gate-contract
//   保證: 在暫存目錄驗證跨頁更名、隱藏與刪除。測試不會改寫工作中的範例。
//   紅: 斷鏈未被攔下、未指出來源或一般連結被誤擋時退出 1。
//   綠: 原名、改名後同步連結、還原後都能通過，退出 0。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const gate = fileURLToPath(new URL('../../../gates/static/audit-linkto-integrity.mjs', import.meta.url))
const cwd = mkdtempSync(join(tmpdir(), 'story-navigation-'))
function check(diagnostic, count = diagnostic ? 2 : 0, extra = []) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--', gate, '--check', ...extra], { cwd, encoding: 'utf8' })
  assert.equal(status, diagnostic ? 1 : 0, stderr + stdout)
  assert.ok(stdout.includes(`links: 2 | 斷鏈: ${count}`), stdout)
  if (diagnostic) {
    assert.match(stdout, /apps\/guide\/(?:usage|reference)\.stories\.tsx:\d+/)
    assert.match(stdout, diagnostic)
  }
}

try {
  const dir = join(cwd, 'packages/design-system/src')
  const app = join(cwd, 'apps/guide')
  mkdirSync(dir, { recursive: true })
  mkdirSync(app, { recursive: true })
  const target = join(dir, 'example.stories.tsx')
  function example(name, tags = []) {
    writeFileSync(target, `const meta = { title: 'Design System/Example/展示', tags: ${JSON.stringify(tags)} }
export default meta
export const Search = { name: '${name}' }`)
  }
  function link(name) {
    writeFileSync(join(app, 'usage.stories.tsx'), `import Go from '@storybook/addon-links/react'
import { StoryLink as Demo } from './examples'
export default { title: 'Apps/Guide' }
const page = 'Design System/Example/展示' as const
export const Instructions = { render: () => <>
  <Demo kind={page} name="${name}" />
  <Go story="${name}" title={page} />
</> }`)
  }
  example('搜尋')
  link('搜尋')
  check(null, 0, ['--selftest'])
  example('搜尋成員')
  check(/找不到範例/)
  link('搜尋成員')
  check()
  example('搜尋成員', ['test-only'])
  check(/讀者看不到/)
  rmSync(target)
  check(/找不到頁面/)
  example('搜尋成員')
  check()
  for (const [marker, diagnostic] of [
    ['baseline: none', /path#Export/],
    ['baseline: example.stories.tsx', /path#Export/],
    ['baseline:', /path#Export/],
    ['baseline-allow:  ', /請說明無適用範例/],
    ['baseline-allow: 原子控制項沒有可引用的組合'],
  ]) {
    writeFileSync(join(app, 'reference.stories.tsx'), `// @story-${marker}
export default { title: 'Apps/Guide/Reference' }
export const Case = {}`)
    check(diagnostic, diagnostic ? 1 : 0)
  }
  // 元件的基準範例使用匯出名定位，更改顯示文字不應誤判。
  function cite(key, prefix = "packages/design-system/src") {
    writeFileSync(join(app, 'reference.stories.tsx'), `// @story-baseline: ${prefix}/example.stories.tsx#${key} (既有範例)
export default { title: 'Apps/Guide/Reference' }
export const Case = { name: '搜尋範例' }`)
  }
  cite('Search')
  check()
  cite('Retired')
  check(/找不到引用的範例 .*#Retired/, 1)
  cite('Search', '@qijenchen/design-system')
  check()
  // 減少範例時只移除第二個匯出，第一個仍有效，色碼不當成引用。
  cite('Search + #Retired')
  check(/找不到引用的範例 .*#Retired/, 1)
  cite('Search — 另見 example.stories.tsx#Retired。')
  check(/找不到引用的範例 .*#Retired/, 1)
  cite('Search + #Search — 另見 example.stories.tsx#Search，背景色 #3bd')
  check()
  cite('Search + #Search — 字色 #abcdef')
  check()
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
console.log('✓ 跨頁連結能偵測更名、隱藏與移除')
