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
  test('一般模式直達同一個功能的指定狀態，保留部署路徑 ' + prefix, () => {
    const base =
      'https://example.org' +
      prefix +
      'iframe.html?id=previous--demo&freeze=finished&args=node:overview&globals=locale:en#hash'
    const link = new URL(storyUrl(base, 'orders-flow--shipping', 'empty-list', true))
    assert.equal(link.origin + link.pathname, 'https://example.org' + prefix + 'iframe.html')
    assert.equal(link.hash, '')
    assert.deepEqual(Object.fromEntries(link.searchParams), {
      id: 'orders-flow--shipping',
      viewMode: 'story',
      args: 'node:empty-list',
      uf: 'play',
    })
  })
}
test('檢閱永遠從產品的完整路徑重播，不能沿用分頁快速入口', () => {
  const url = new URL(storyUrl('https://example.org/iframe.html?uf=play', 'apps-chat-flow--manage', 'menu'))
  assert.equal(url.searchParams.get('args'), 'node:menu')
  assert(!url.searchParams.has('uf'))
})

test('外開僅沿用有效的取景版本，檢閱和未版本化的連結維持原狀', () => {
  const hash = '4b'.repeat(32)
  const version = (standalone, image) =>
    new URL(
      storyUrl('https://example.org/iframe.html?v=old', 'chat--manage', 'new', standalone, image),
    ).searchParams.get('v')
  assert.equal(version(true, hash), hash)
  assert.equal(version(false, hash), null)
  assert.equal(version(true, 'bad&uf=replay'), null)
})

for (const prefix of ['/', '/preview/design-system/']) {
  test('播放連結開啟含工具列的 Storybook，僅帶入指定狀態和版本 ' + prefix, () => {
    const base =
      'https://example.org' + prefix + 'iframe.html?id=old--story&args=node:old&uf=replay&v=old#hash'
    const image = 'ae'.repeat(32)
    const link = new URL(playUrl(base, 'orders-flow--shipping', 'empty-list', image))
    assert.equal(link.origin + link.pathname, 'https://example.org' + prefix)
    assert.equal(link.hash, '')
    assert.deepEqual(Object.fromEntries(link.searchParams), {
      path: '/story/orders-flow--shipping',
      args: 'node:empty-list',
      uf: 'play',
      nav: 'false',
      panel: 'false',
      v: image,
    })
    assert.equal(new URL(playUrl(base, 'chat--new', 'menu', 'oops&panel=true')).searchParams.has('v'), false)
  })
}
