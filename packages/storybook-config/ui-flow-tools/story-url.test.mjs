import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ui-flow/storyUrl.ts', import.meta.url)
const { storyUrl, playUrl, pickedLook } = existsSync(source)
  ? await import(
      'data:text/javascript;base64,' +
        Buffer.from(stripTypeScriptTypes(readFileSync(source, 'utf8'))).toString('base64')
    )
  : await import('../dist/addons/ui-flow/storyUrl.js')

for (const prefix of ['/', '/preview/design-system/']) {
  const base =
    'https://example.org' + prefix + 'iframe.html?id=old--story&args=node:old&uf=replay&v=old&globals=locale:en#hash'
  test('檢閱從產品的完整路徑重播同一個功能的指定狀態，保留部署路徑 ' + prefix, () => {
    const link = new URL(storyUrl(base, 'orders-flow--shipping', 'empty-list'))
    assert.equal(link.origin + link.pathname, 'https://example.org' + prefix + 'iframe.html')
    assert.equal(link.hash, '')
    assert.deepEqual(Object.fromEntries(link.searchParams), {
      id: 'orders-flow--shipping',
      viewMode: 'story',
      args: 'node:empty-list',
    })
  })
  test('外開用 Storybook 的單一範例模式，僅帶入指定狀態 ' + prefix, () => {
    const link = new URL(playUrl(base, 'orders-flow--shipping', 'empty-list'))
    assert.equal(link.origin + link.pathname, 'https://example.org' + prefix)
    assert.equal(link.hash, '')
    assert.deepEqual(Object.fromEntries(link.searchParams), {
      path: '/story/orders-flow--shipping',
      args: 'node:empty-list',
      singleStory: 'true',
      panel: 'false',
      uf: 'play',
    })
  })
  test('外開帶著工具列換過的主題與密度，其餘不變 ' + prefix, () => {
    const plain = new URL(playUrl(base, 'orders-flow--shipping', 'empty-list'))
    const link = new URL(playUrl(base, 'orders-flow--shipping', 'empty-list', 'theme:dark;density:lg'))
    assert.equal(link.searchParams.get('globals'), 'theme:dark;density:lg')
    link.searchParams.delete('globals')
    assert.equal(link.href, plain.href)
  })
}

test('只寫跟預設不同的主題與密度，寫法和 Storybook 自己的網址相同', () => {
  const defaults = { theme: 'light', density: 'md', a11y: { manual: false } }
  assert.equal(pickedLook(defaults, defaults), '')
  assert.equal(pickedLook({ ...defaults, theme: 'dark' }, defaults), 'theme:dark')
  assert.equal(pickedLook({ ...defaults, theme: 'dark', density: 'lg' }, defaults), 'theme:dark;density:lg')
  assert.equal(pickedLook({ theme: 'dark', a11y: { manual: true }, locale: 'en' }, defaults), 'theme:dark')
  assert.equal(pickedLook(undefined, undefined), '')
})
