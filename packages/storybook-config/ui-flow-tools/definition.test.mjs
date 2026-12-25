import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { checkFlow } from './check-flow.mjs'

// CI runs before tsc. Exercise the sources there and the actual JS in npm packages.
const source = (name) => new URL('../addons/ui-flow/' + name + '.ts', import.meta.url)
const strip = (name) => stripTypeScriptTypes(readFileSync(source(name), 'utf8'))
const code = (js) => 'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
const { defineUiFlow } = existsSync(source('definition'))
  ? await import(code(strip('definition').replace('./replay.js', code(strip('replay')))))
  : await import('../dist/addons/ui-flow/definition.js')

const button = (name) => ({ role: 'button', name })
const run = async (doc) => doc.body
function catalog() {
  return {
    title: '查看訂單',
    start: 'orders',
    nodes: {
      orders: { title: '訂單', detail: '顯示待出貨訂單。', run },
      item: {
        title: '訂單明細',
        detail: '確認收件人。',
        from: 'orders',
        action: '查看明細',
        trigger: button('查看明細'),
        run,
        links: [{ action: '關閉', trigger: { key: 'Escape' }, to: 'orders' }],
      },
    },
  }
}

test('產品增刪改同時更新路徑、回跳、文字與可重播的動作', async () => {
  const product = catalog()
  const original = defineUiFlow(product)
  assert.deepEqual(original.graph.journeys[0].path, ['orders', 'item'])
  product.nodes.item.title = '查詢出貨狀態'
  product.nodes.track = {
    from: 'item',
    title: '物流進度',
    detail: '查看預計送達時間。',
    action: '追蹤配送',
    trigger: button('追蹤配送'),
    run: async (doc) => doc.status,
    links: [{ action: '返回', trigger: button('返回明細'), to: 'item' }],
  }
  const { graph, steps } = defineUiFlow(product)
  assert.deepEqual(graph.journeys, [
    {
      id: 'track',
      title: '物流進度',
      goal: '查看預計送達時間。',
      path: ['orders', 'item', 'track'],
    },
  ])
  assert.match(checkFlow(graph), /查詢出貨狀態/)
  assert.deepEqual(
    graph.links.map(({ from, to }) => [from, to]),
    [
      ['item', 'orders'],
      ['track', 'item'],
    ],
  )
  assert.deepEqual(graph, JSON.parse(JSON.stringify(graph)))
  const doc = { body: {}, status: {} }
  assert.deepEqual(Object.keys(steps(doc)), Object.keys(graph.nodes))
  assert.equal(await steps(doc).track(), doc.status)
  assert.equal(await steps(doc).item(), doc.body)
  delete product.nodes.track
  product.nodes.item.title = '訂單明細'
  const result = defineUiFlow(product)
  assert.deepEqual(result.graph, original.graph)
  assert.equal(Object.hasOwn(result.steps(doc), 'track'), false)
})

test('自訂任務可以共用前段，分支可以先宣告', () => {
  const product = catalog()
  product.nodes.expired = {
    ...product.nodes.item,
    title: '訂單逾期',
    action: '開啟逾期訂單',
    journey: { id: 'expired', title: '逾期', goal: '了解取消原因。', branchOf: 'read' },
  }
  product.nodes.item.journey = { id: 'read', title: '查詢', goal: '取得訂單明細。' }
  product.nodes = { expired: product.nodes.expired, ...product.nodes }
  const { graph } = defineUiFlow(product)
  assert.equal(graph.journeys[0].branchOf, 'read')
  assert.doesNotThrow(() => checkFlow(graph))
})

for (const [name, change] of [
  ['缺少起點', (nodes) => delete nodes.orders],
  ['重播缺失', (nodes) => delete nodes.item.run],
  ['找不到操作', (nodes) => delete nodes.item.trigger],
  ['不存在的來源', (nodes) => (nodes.item.from = 'missing')],
  ['孤立的循環', (nodes) => (nodes.item.from = 'item')],
  ['懸空的回跳', (nodes) => (nodes.item.links[0].to = 'missing')],
  ['不存在的主線', (nodes) => (nodes.item.journey = { id: 'read', branchOf: 'missing' })],
  ['任務代號衝突', (nodes) => (nodes.orders.journey = { id: 'item' })],
]) {
  test(name + '會阻止產生流程', () => {
    const product = catalog()
    change(product.nodes)
    assert.throws(() => defineUiFlow(product))
  })
}
