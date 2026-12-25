import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ds-devmode/utils/token-reverse-lookup.ts', import.meta.url)
const { splitSelectors, subjectKeys } = existsSync(source)
  ? await import(
      'data:text/javascript;base64,' +
        Buffer.from(stripTypeScriptTypes(readFileSync(source, 'utf8'))).toString('base64')
    )
  : await import('../dist/addons/ds-devmode/utils/token-reverse-lookup.js')

// 分組只能先排除不可能符合的規則。漏掉一條可能符合的，面板就少一個樣式來源。
test('依選擇器最後一段分組，不能確定的一律保留給瀏覽器比對', () => {
  for (const [selector, keys] of [
    ['.card', ['.card']],
    ['button.card:hover', ['.card']],
    ['.hover\\:bg-red:hover', ['.hover:bg-red']],
    ['.w-1\\.5', ['.w-1.5']],
    ['.\\32 xl', ['.2xl']],
    ['.list > li', ['li']],
    ['.list, .grid', ['.list', '.grid']],
    ['.list, *', undefined],
    ['.list > *', undefined],
    ['.list :hover', undefined],
    [':is(.card):hover', ['.card']],
    [':is(.a, .b) .c', ['.c']],
    [':where(.a > :not(:last-child))', undefined],
    [':not(.card)', undefined],
    ['#main', undefined],
    [':root', ['html']],
    [':root, [data-theme]', ['html', '[data-theme']],
    ['[title="a, .b > c"]', ['[title']],
    ['.data-\\[x\\=\\"y\\"\\][data-x="]"]', ['.data-[x="y"]']],
    ['.card::before', []],
    ['.card::before, .card', ['.card']],
    ['.card ', ['.card']],
  ])
    assert.deepEqual(subjectKeys(selector), keys, selector)
})

// 逐段加上「只限這個元素」再問瀏覽器哪條規則贏。拆錯一段，那條規則就不算數，面板會指錯來源。
test('選擇器清單只在最外層的逗號拆開', () => {
  for (const [list, parts] of [
    ['.card', ['.card']],
    ['.a, .b', ['.a', '.b']],
    ['.a:is(.b, .c), .d', ['.a:is(.b, .c)', '.d']],
    ['.a:not(:is(.b, .c), .d)', ['.a:not(:is(.b, .c), .d)']],
    ['[title="a, b"], .c', ['[title="a, b"]', '.c']],
    ['[title="a\\", b"]:hover, .c', ['[title="a\\", b"]:hover', '.c']],
    ['.grid-\\[1fr\\,2fr\\], .c', ['.grid-\\[1fr\\,2fr\\]', '.c']],
  ])
    assert.deepEqual(splitSelectors(list), parts, list)
})
