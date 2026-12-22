import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ds-devmode/utils/note-text.ts', import.meta.url)
const { noteBlocks, noteLink, notePlain } = existsSync(source)
  ? await import(
      'data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(readFileSync(source, 'utf8'))).toString('base64')
    )
  : await import('../dist/addons/ds-devmode/utils/note-text.js')

test('備註分出段落、項目清單、編號清單和連結', () => {
  const text = '送出前檢查。\n- 沒有填：請輸入名稱。\n- 重複：[寫法](https://example.com/a)\n1. 先存草稿\n2. 再送出\n\n完成。'
  assert.deepEqual(noteBlocks(text), [
    { kind: 'p', items: [[{ text: '送出前檢查。' }]] },
    { kind: 'ul', items: [[{ text: '沒有填：請輸入名稱。' }], [{ text: '重複：' }, { text: '寫法', href: 'https://example.com/a' }]] },
    { kind: 'ol', items: [[{ text: '先存草稿' }], [{ text: '再送出' }]] },
    { kind: 'p', items: [[{ text: '完成。' }]] },
  ])
  // 提示和讀屏名稱不念出記號和網址。
  assert.equal(notePlain(text), '送出前檢查。\n沒有填：請輸入名稱。\n重複：寫法\n1. 先存草稿\n2. 再送出\n完成。')
})

test('連結只收加密網址和同一個 Storybook 的範例，其餘照原文顯示', () => {
  for (const ok of ['https://example.com/a?b=1#c', '?path=/docs/guide--docs', '?path=/story/orders--list&args=node:form'])
    assert.ok(noteLink(ok), ok)
  for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', '//example.com', '/etc', '?path=/settings', 'https://', 'https://a b'])
    assert.equal(noteLink(bad), false, bad)
  assert.deepEqual(noteBlocks('見[說明](javascript:x)')[0].items, [[{ text: '見[說明](javascript:x)' }]])
  assert.deepEqual(noteBlocks('<b>粗體</b>')[0].items, [[{ text: '<b>粗體</b>' }]])
})

// 產品安裝的套件裡，面板若混用另一份 React，整個面板會變成錯誤畫面。DS 自己的站測不出來。
test('Dev Mode 面板用到的元件都沿用 Storybook 管理介面的 React', { skip: !existsSync(source) }, () => {
  const root = new URL('../addons/ds-devmode/', import.meta.url)
  const seen = new Set()
  const visit = (url) => {
    if (seen.has(url.href)) return
    seen.add(url.href)
    const text = readFileSync(url, 'utf8')
    if (url.pathname.endsWith('.tsx')) {
      assert.match(text, /^\/\*\* @jsxRuntime classic \*\//, url.pathname.split('/').at(-1) + ' 要用 classic JSX')
      assert.match(text, /^import (?:\* as )?React\b/m, url.pathname.split('/').at(-1) + ' 要匯入 React')
    }
    for (const [, path] of text.matchAll(/^(?:import|export)(?! type)[^'"]*from ['"](\.[^'"]+)['"]/gm)) {
      const base = path.replace(/\.js$/, '')
      const file = ['.ts', '.tsx', '/index.ts'].map((end) => new URL(base + end, url)).find((file) => existsSync(file))
      if (file) visit(file)
    }
  }
  visit(new URL('manager.tsx', root))
  assert.ok([...seen].some((href) => href.endsWith('/NoteText.tsx')), '應檢查到面板的子元件')
})
