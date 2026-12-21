import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ui-flow/scene.ts', import.meta.url)
const { validMap, scene } = existsSync(source)
  ? await import(
      'data:text/javascript;base64,' +
        Buffer.from(stripTypeScriptTypes(readFileSync(source, 'utf8'))).toString('base64')
    )
  : await import('../dist/addons/ui-flow/scene.js')

const journey = { id: 'edit', path: ['list', 'form'] }
const graph = {
  start: 'list',
  journeys: [journey],
  nodes: { list: {}, form: { from: 'list', action: '修改', trigger: { name: '修改' } } },
  links: [{ from: 'form', to: 'list', action: '取消', trigger: { key: 'Escape' } }],
}
const edit = { from: 'list', to: 'form', action: '修改', x: 0, y: 879.5, width: 32, height: 20.5 }
const cancel = { from: 'form', to: 'list', action: '取消', key: 'Escape' }
const legacy = { width: 1440, height: 900, edges: [edit, cancel] }
const hashes = { list: 'a'.repeat(64), form: 'b'.repeat(64) }

test('等待定位資料時保留所有畫面及順序，資料抵達才畫線', () => {
  for (const narrow of [true, false]) {
    const draw = (edges) => scene(graph, { ...legacy, edges }, journey, 288, narrow, true)
    const pending = draw([])
    const ready = draw(legacy.edges)
    assert.equal(pending.lines.length, 0)
    assert.equal(ready.lines.length, 2)
    assert.deepEqual(
      pending.frames.map((f) => f.id),
      journey.path,
    )
    assert.deepEqual(pending.frames, ready.frames)
    assert.equal(pending.height, ready.height)
    assert.equal(pending.width, ready.width)
  }
})

test('接受舊版、不同連線順序、完整索引和單一畫面', () => {
  assert.ok(validMap(graph, legacy))
  assert.ok(validMap(graph, { ...legacy, specs: hashes, edges: [cancel, edit] }))
  assert.ok(validMap(graph, { ...legacy, images: hashes, specs: hashes }))
  assert.ok(validMap({ start: 'list', nodes: { list: {} }, links: [] }, { ...legacy, edges: [] }))
})

test('同一對畫面的不同操作都必須有測量結果', () => {
  const save = { from: 'form', to: 'list', action: '儲存' }
  const both = { ...graph, links: [...graph.links, { ...save, trigger: { name: '儲存' } }] }
  assert.ok(validMap(both, { ...legacy, edges: [edit, { ...edit, ...save }, cancel] }))
  assert.equal(validMap(both, { ...legacy, edges: [edit, cancel, cancel] }), false)
})

test('拒絕缺漏、重複、失效及混用按鍵和位置的連線', () => {
  for (const edges of [
    null,
    [],
    [edit],
    [edit, edit],
    [cancel, edit, edit],
    [null, cancel],
    [{ ...edit, action: '檢視' }, cancel],
    [{ ...edit, from: 'old' }, cancel],
    [edit, { ...cancel, key: 'Enter' }],
    [edit, { ...cancel, x: 0 }],
    [{ ...edit, key: 'Escape' }, cancel],
    [edit, { ...edit, ...cancel, key: undefined }],
  ])
    assert.equal(validMap(graph, { ...legacy, edges }), false)
})

test('拒絕錯誤的視窗和超出畫面的控制項，保留合法的小數位置', () => {
  for (const broken of [
    null,
    [],
    0,
    { ...legacy, width: '1440' },
    { ...legacy, height: -1 },
    { ...legacy, width: Infinity },
  ])
    assert.equal(validMap(graph, broken), false)
  for (const patch of [
    { x: -0.1 },
    { x: NaN },
    { y: 879.51 },
    { y: '0' },
    { width: 1441 },
    { height: 0 },
    { height: undefined },
  ])
    assert.equal(validMap(graph, { ...legacy, edges: [{ ...edit, ...patch }, cancel] }), false)
})

test('任一索引只要有殘留、遺漏或格式錯誤就不採用', () => {
  for (const field of ['images', 'specs']) {
    for (const value of [
      null,
      [],
      { list: hashes.list },
      { ...hashes, old: hashes.list },
      { ...hashes, form: 'x'.repeat(64) },
      { ...hashes, list: '0'.repeat(63) },
    ])
      assert.equal(validMap(graph, { ...legacy, [field]: value }), false)
  }
})
