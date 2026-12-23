import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ui-flow/storyUrl.ts', import.meta.url)
const { storyUrl, playUrl } = existsSync(source)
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
}
