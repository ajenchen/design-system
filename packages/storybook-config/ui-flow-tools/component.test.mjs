import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ds-devmode/utils/component.ts', import.meta.url)
const { componentNames, componentOf, identify, loadComponents, setComponentSource } = existsSync(source)
  ? await import(
      'data:text/javascript;base64,' +
        Buffer.from(stripTypeScriptTypes(readFileSync(source, 'utf8'))).toString('base64')
    )
  : await import('../dist/addons/ds-devmode/utils/component.js')

// 正式建置會把函式改成單一字母。名稱只能來自匯出鍵，不能來自函式本身。
const a = () => {}
const forward = { $$typeof: Symbol.for('react.forward_ref'), render: a }
const [Field, Dialog, DialogTrigger, DataTable, Pagination] = Array.from({ length: 5 }, () => () => {})
const exports = { Button: forward, Field, Dialog, DialogTrigger, SheetTrigger: DialogTrigger, DataTable, Pagination }
const Product = () => {}
setComponentSource(async () => ({
  ...exports,
  buttonVariants: () => {},
  AGENT_WIDTH: 320,
  FieldContext: { $$typeof: Symbol.for('react.context') },
}))
await loadComponents()

const element = (type, props = {}, key = null) => ({ $$typeof: Symbol.for('react.transitional.element'), type, props, key })
/** 由外到內的一條 React 樹。字串是原生標籤，回傳各標籤的 DOM 替身。 */
function tree(...items) {
  const hosts = {}
  let parent = null
  for (const item of items) {
    const { type, props, key } = item.$$typeof && 'props' in item ? item : element(item)
    const host = typeof type === 'string'
    parent = { tag: host ? 5 : 0, type, elementType: type, memoizedProps: props, key, return: parent, alternate: null }
    if (host) hosts[type] = { __reactFiber$x1: parent, contains: () => true }
  }
  return hosts
}

test('只收公開匯出的元件，同一實作的兩個名稱並列', () => {
  const names = componentNames({ ...exports, useField: () => {}, MAX: a, FieldContext: { $$typeof: Symbol.for('react.context') } })
  assert.deepEqual([...names.values()], ['Button', 'Field', 'Dialog', 'DialogTrigger / SheetTrigger', 'DataTable', 'Pagination'])
})

test('根元素顯示元件本身，內部元素顯示所屬元件，元件外的原生標籤不標', () => {
  const { main, button, span } = tree('main', forward, 'button', 'span')
  assert.deepEqual(identify(button), { component: 'Button' })
  assert.deepEqual(identify(span), { within: 'Button' })
  assert.deepEqual(identify(main), {})
})

test('產品包裝過的元件顯示公開名稱，產品自己的元件不標', () => {
  const { button } = tree(Product, forward, 'button')
  assert.deepEqual(identify(button), { component: 'Button' })
  assert.deepEqual(identify(tree(Product, 'section').section), {})
})

test('傳進容器的內容屬於使用的人，不算容器內部', () => {
  const mine = element('p')
  const card = element(Product)
  const nested = tree(element(Dialog, { children: [element('h2'), [mine]] }), 'div', mine)
  assert.deepEqual(identify(nested.p), {})
  assert.deepEqual(identify(nested.div), { component: 'Dialog' })
  assert.deepEqual(identify(tree(element(Dialog, { children: card }), 'div', card, 'section').section), {})
  const Cell = () => {}
  const table = element(DataTable, { columns: [{ id: 'name', cell: Cell }] })
  assert.deepEqual(identify(tree(table, 'td', Cell, 'span').span), {})
  assert.deepEqual(identify(tree(table, 'td', Cell, 'span').td), { component: 'DataTable' })
})

test('複合元件以直接描述這個元素的公開元件為準', () => {
  const inner = element(forward)
  // 分頁自己畫的按鈕是 Button，不是 Pagination。
  const { nav, button } = tree(Pagination, 'nav', forward, 'button')
  assert.deepEqual([identify(nav), identify(button)], [{ component: 'Pagination' }, { component: 'Button' }])
  // 觸發器把屬性併到使用者的 Button，複製後的元素類型不變。
  const trigger = element(DialogTrigger, { asChild: true, children: inner })
  assert.deepEqual(identify(tree(trigger, element(forward, { onClick: a }), 'button').button), { component: 'Button' })
  // Button 換成使用者的連結仍是 Button。
  const link = element('a', { href: '#' })
  assert.deepEqual(identify(tree(element(forward, { asChild: true, children: link }), link).a), { component: 'Button' })
})

test('使用者傳入的圖示依點選到的控制項說明位置', () => {
  const Icon = () => {}
  const { button, svg } = tree(element(forward, { startIcon: Icon }), 'button', Icon, 'svg')
  assert.deepEqual(identify(svg), {})
  assert.deepEqual(componentOf(svg, button), { within: 'Button' })
  assert.deepEqual(componentOf(button, button), { component: 'Button' })
})

test('不是 React 畫的元素不標，匯出載入失敗也不影響量測', async () => {
  assert.deepEqual(identify({}), {})
  setComponentSource(() => Promise.reject(Error('offline')))
  await loadComponents()
  assert.deepEqual(identify(tree(forward, 'button').button), {})
})
