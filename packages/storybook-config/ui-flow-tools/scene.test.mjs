import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ui-flow/scene.ts', import.meta.url)
const { validMap, scene, hasReturnPaths, labelHeight } = existsSync(source)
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
    const demo = { ...graph, nodes: { ...graph.nodes, form: { ...graph.nodes.form, keyboardDemo: true } } }
    const draw = (edges) => scene(demo, { ...legacy, edges }, journey, 288, narrow, true)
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

test('返回線只畫能點擊的控制項，指定鍵盤示範才補上按鍵', () => {
  const draw = (graph, data = legacy) =>
    scene(graph, data, journey, 288, false, true).lines.map((l) => l.edge)
  const demo = structuredClone(graph)
  assert.equal(hasReturnPaths(demo), false)
  assert.deepEqual(draw(demo), [edit])
  demo.nodes.list.keyboardDemo = true
  assert.equal(hasReturnPaths(demo), false)
  demo.nodes.form.keyboardDemo = true
  assert.equal(hasReturnPaths(demo), true)
  assert.deepEqual(draw(demo), [edit, cancel])
  const save = { ...edit, from: 'form', to: 'list', action: '儲存' }
  const both = { ...graph, links: [...graph.links, { ...save, trigger: { name: '儲存' } }] }
  assert.equal(hasReturnPaths(both), true)
  assert.deepEqual(draw(both, { ...legacy, edges: [...legacy.edges, save] }), [edit, save])
})

test('分支接回主線的操作原本就顯示，不提供空的返回線開關', () => {
  const path = { id: 'save', path: ['list', 'form', 'saved'] }
  const alternate = { id: 'retry', branchOf: 'save', path: ['list', 'form', 'invalid'] }
  const retry = { from: 'invalid', to: 'saved', action: '儲存', trigger: { name: '儲存' } }
  const flow = {
    ...graph,
    journeys: [path, alternate],
    nodes: {
      ...graph.nodes,
      invalid: { from: 'form', action: '留白' },
      saved: { from: 'form', action: '儲存' },
    },
    links: [retry],
  }
  assert.equal(hasReturnPaths(flow), false)
  const data = { ...legacy, edges: [...legacy.edges, { ...edit, ...retry }] }
  assert.ok(scene(flow, data, path, 288, false, false).lines.some((l) => l.kind === 'resume'))
})

// A Bézier segment stays within the bounds of its endpoints and controls.
// Check the entire title strip at its maximum counter-scale, not just its text.
function clearTitles({ path, dst }, { frames, w }) {
  const commands = path.trim().split(/\s+/)
  assert.equal(commands.shift(), 'M')
  let x = Number(commands.shift()),
    y = Number(commands.shift())
  const height = Math.max(35 / 0.62, 21 * 2.35)
  while (commands.length) {
    const op = commands.shift()
    const xs = [x],
      ys = [y]
    assert.ok(['C', 'Q', 'L', 'H', 'V'].includes(op))
    const n = op === 'C' ? 3 : op === 'Q' ? 2 : 1
    for (let i = 0; i < n; i++) {
      if (op !== 'V') xs.push((x = Number(commands.shift())))
      if (op !== 'H') ys.push((y = Number(commands.shift())))
    }
    for (const frame of frames) {
      assert.ok(
        Math.max(...xs) < frame.x ||
          Math.min(...xs) > frame.x + w ||
          Math.max(...ys) < frame.y - height ||
          Math.min(...ys) >= frame.y,
        '連線遮住標題 ' + frame.id + ' ' + path,
      )
    }
  }
  assert.ok(x === dst.x || x === dst.x + w)
  assert.ok(y > dst.y)
}

test('分支及單欄垂直路線沿畫面側邊進入，不穿過任何播放標題', () => {
  const flow = {
    ...graph,
    nodes: {
      ...graph.nodes,
      invalid: { from: 'list', action: '無權限' },
      expired: { from: 'list', action: '已過期' },
    },
    journeys: [
      journey,
      { id: 'restricted', branchOf: journey.id, path: ['list', 'invalid'] },
      { id: 'late', branchOf: journey.id, path: ['list', 'expired'] },
    ],
    links: [],
  }
  const edges = [
    edit,
    { ...edit, to: 'invalid', action: '無權限', x: 1320 },
    { ...edit, to: 'expired', action: '已過期', x: 800 },
  ]
  for (const narrow of [false, true]) {
    for (const width of [218, 260, 710]) {
      const layout = scene(flow, { ...legacy, edges }, journey, width, narrow, false)
      const vertical = layout.lines.filter((l) => l.dst.y > l.src.y)
      assert.equal(vertical.length, narrow ? 3 : 2)
      for (const line of vertical) clearTitles(line, layout)
    }
  }
})

test('單欄同一畫面分出多條支線時，標示各占一列，返回線開關不移動畫面', () => {
  const names = ['invalid', 'expired', 'denied']
  const flow = {
    ...graph,
    nodes: { ...graph.nodes, ...Object.fromEntries(names.map((id) => [id, { from: 'list', action: id }])) },
    journeys: [journey, ...names.map((id) => ({ id, branchOf: journey.id, path: ['list', id] }))],
    links: [
      { from: 'form', to: 'list', action: '取消', trigger: { name: '取消' } },
      { from: 'form', to: 'list', action: '儲存', trigger: { name: '儲存' } },
    ],
  }
  const edges = [
    edit,
    ...names.map((to) => ({ ...edit, to, action: to })),
    ...flow.links.map(({ from, to, action }) => ({ ...edit, from, to, action })),
  ]
  const draw = (narrow, returns) => scene(flow, { ...legacy, edges }, journey, 260, narrow, returns)
  const layout = draw(true, true)
  // 單欄全圖會把標示放大到 2.35 倍，比畫面還寬，所以任兩個只能靠上下錯開。主線的標示也算在內。
  assert.equal(layout.lines.length, 6)
  for (const [i, a] of layout.lines.entries())
    for (const b of layout.lines.slice(i + 1))
      assert.ok(
        Math.abs(a.ly - b.ly) >= (labelHeight(a.edge.action) + labelHeight(b.edge.action)) / 2 - 0.01,
        a.edge.action + ' 與 ' + b.edge.action + ' 重疊',
      )
  // 往下移的畫面仍要留出完整的標題列，每列標示也不能壓到下一格。
  const ordered = [...layout.frames].sort((a, b) => a.y - b.y)
  ordered.slice(1).forEach((frame, i) => assert.ok(frame.y - ordered[i].y >= layout.h + 156))
  assert.deepEqual(draw(true, false).frames, layout.frames)
  // 小數座標會被排版取整，放大後線和畫面就對不準。
  for (const { y } of layout.frames) assert.equal((y * 64) % 1, 0, '畫面位置必須能被排版精確表示 ' + y)
  for (const line of layout.lines.filter((l) => l.dst.y > l.src.y)) clearTitles(line, layout)
  // 多欄時，取消和儲存回到同一畫面也不能疊在一起。
  const wide = draw(false, true).lines
  for (const [i, a] of wide.entries())
    for (const b of wide.slice(i + 1))
      assert.ok(Math.abs(a.lx - b.lx) >= 92 || Math.abs(a.ly - b.ly) >= 56, a.edge.action + ' 與 ' + b.edge.action)
})

// 畫布容器是 container query 的容器，只要樣式表對它（或整個平面）寫 :has()，
// 不管有沒有命中，縮放時每次排版都會貴約三倍。狀態改寫成屬性。
test('畫布容器和平面不使用 :has()', () => {
  const css = readFileSync(new URL('../addons/ui-flow/flow.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.deepEqual(css.match(/\.uf-(?:app|pane|scroll|world|extent)[^\s,{]*:has\([^{]*/g) ?? [], [])
})
