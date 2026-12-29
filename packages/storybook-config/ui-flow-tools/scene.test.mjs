import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const source = new URL('../addons/ui-flow/scene.ts', import.meta.url)
const strip = (path) => stripTypeScriptTypes(readFileSync(new URL(path, source), 'utf8'))
const code = (text) => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
const load = existsSync(source)
const notesUrl = load && code(strip('./notes.ts').replace('../ds-devmode/utils/note-text.js', code(strip('../ds-devmode/utils/note-text.ts'))))
const { validMap, scene, hasReturnPaths, labelHeight, maxLabelScale, noteNumbers } = load
  ? await import(code(strip('./scene.ts').replace('./notes.js', notesUrl)))
  : await import('../dist/addons/ui-flow/scene.js')
const { segments, noteHeight, noteWidth, placeNotes } = load ? await import(notesUrl) : await import('../dist/addons/ui-flow/notes.js')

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
  const demo = { ...graph, nodes: { ...graph.nodes, form: { ...graph.nodes.form, keyboardDemo: true } } }
  const draw = (edges) => scene(demo, { ...legacy, edges }, journey, 288, true)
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
    scene(graph, data, journey, 288, true).lines.map((l) => l.edge)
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
  assert.ok(scene(flow, data, path, 288, false).lines.some((l) => l.kind === 'resume'))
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
  for (const width of [260, 710]) {
    const layout = scene(flow, { ...legacy, edges }, journey, width, false)
    const vertical = layout.lines.filter((l) => l.dst.y > l.src.y)
    assert.equal(vertical.length, 2)
    for (const line of vertical) clearTitles(line, layout)
  }
})

test('取消和儲存回到同一畫面時標示不疊在一起，返回線開關不移動畫面', () => {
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
  const draw = (returns) => scene(flow, { ...legacy, edges }, journey, 260, returns)
  const wide = draw(true).lines
  assert.equal(wide.length, 6)
  assert.deepEqual(draw(false).frames, draw(true).frames)
  for (const [i, a] of wide.entries())
    for (const b of wide.slice(i + 1))
      assert.ok(Math.abs(a.lx - b.lx) >= 92 || Math.abs(a.ly - b.ly) >= 56, a.edge.action + ' 與 ' + b.edge.action)
})

// 畫布容器是 container query 的容器，只要樣式表對它（或整個平面）寫 :has()，
// 不管有沒有命中，縮放時每次排版都會貴約三倍。狀態改寫成屬性。
test('畫布容器和平面不使用 :has()', () => {
  const css = readFileSync(new URL(load ? '../addons/ui-flow/flow.css' : '../dist/addons/ui-flow/flow.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  assert.deepEqual(css.match(/\.uf-(?:app|pane|scroll|world|extent)[^\s,{]*:has\([^{]*/g) ?? [], [])
})

test('備註缺少量測位置、數量不符或尺寸無效時不採用這份資料', () => {
  const box = { x: 0, y: 10, width: 40, height: 20 }
  const noted = {
    ...graph,
    nodes: { ...graph.nodes, form: { ...graph.nodes.form, notes: [{ text: '必填', target: { visibleText: '名稱' } }] } },
  }
  assert.ok(validMap(noted, { ...legacy, notes: { form: [box] } }))
  for (const notes of [undefined, {}, { form: [] }, { form: [box, box] }, { form: [null] }, { form: [{ ...box, width: 0 }] }, { form: [{ ...box, x: -1 }] }])
    assert.equal(validMap(noted, { ...legacy, notes }), false)
  assert.equal(validMap(graph, { ...legacy, notes: { form: [box] } }), false)
})

// 三欄加一條支線，左右都有元素，兩張相鄰畫面共用同一道間距。
function annotated(texts = {}) {
  const at = (x, y, width = 90, height = 32) => ({ x, y, width, height })
  const notes = {
    list: [at(1180, 420), at(120, 90)],
    form: [at(80, 440), at(1240, 700), at(700, 430, 120)],
    done: [at(60, 200)],
    failed: [at(200, 380), at(200, 440)],
  }
  const node = (from, action, id) => ({
    ...(from && { from, action, trigger: { name: action } }),
    notes: notes[id].map((_, i) => ({ text: texts[id]?.[i] ?? '送出前先核對名稱與日期。', target: { visibleText: '名稱' } })),
  })
  const flow = {
    start: 'list',
    journeys: [
      { id: 'main', path: ['list', 'form', 'done'] },
      { id: 'fail', path: ['list', 'form', 'failed'], branchOf: 'main' },
    ],
    nodes: {
      list: node(undefined, undefined, 'list'),
      form: node('list', '修改', 'form'),
      done: node('form', '儲存', 'done'),
      failed: node('form', '離線時儲存', 'failed'),
    },
    links: [
      { from: 'form', to: 'list', action: '取消', trigger: { name: '取消' } },
      { from: 'failed', to: 'done', action: '重試', trigger: { name: '重試' } },
    ],
  }
  const edge = (from, to, action, x, y) => ({ from, to, action, x, y, width: 60, height: 30 })
  const edges = [
    edge('list', 'form', '修改', 1190, 420),
    edge('form', 'done', '儲存', 1250, 700),
    edge('form', 'failed', '離線時儲存', 1250, 700),
    edge('form', 'list', '取消', 1100, 700),
    edge('failed', 'done', '重試', 210, 440),
  ]
  return { flow, data: { width: 1440, height: 900, edges, notes } }
}

// 每一則都有位置，不互相重疊，不壓到畫面和流程線，不排到下一列畫面旁邊，不超出畫布。
function placed(flow, data, w) {
  const g = scene(flow, data, flow.journeys[0], w, true)
  const width = noteWidth / g.noteScale
  const cards = g.frames.flatMap((f) =>
    f.notes.map((n) => {
      assert.ok(n.card, `${w} ${f.id} ${n.index} 沒有位置`)
      const left = n.side === 'left' ? n.card.x - width : n.card.x
      const height = noteHeight(flow.nodes[f.id].notes[n.index].text) / g.noteScale
      return { id: f.id + n.index, of: f, left, right: left + width, top: n.card.y, bottom: n.card.y + height }
    }),
  )
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  const wires = g.lines.flatMap((l) => segments(l.path))
  for (const [i, card] of cards.entries()) {
    for (const other of cards.slice(i + 1)) assert.ok(!hit(card, other), `${w} ${card.id} 壓到 ${other.id}`)
    for (const f of g.frames) {
      assert.ok(!hit(card, { left: f.x, right: f.x + w, top: f.y, bottom: f.y + g.h }), `${w} ${card.id} 壓到畫面 ${f.id}`)
      if (f.y > card.of.y && card.left < f.x + w + width && card.right > f.x - width)
        assert.ok(card.bottom < f.y, `${w} ${card.id} 排到下一列的 ${f.id} 旁邊`)
    }
    for (const [x1, y1, x2, y2] of wires)
      for (let k = 0; k <= 40; k++) {
        const x = x1 + ((x2 - x1) * k) / 40
        const y = y1 + ((y2 - y1) * k) / 40
        assert.ok(!(x > card.left && x < card.right && y > card.top && y < card.bottom), `${w} ${card.id} 壓到流程線`)
      }
    assert.ok(card.left >= 0 && card.right <= g.width && card.bottom <= g.height + 24.01, `${w} ${card.id} 超出畫布`)
  }
  return g
}
const rowGap = (g) => Math.max(...g.frames.map((f) => f.y)) - Math.min(...g.frames.map((f) => f.y)) - g.h

test('備註排在畫面外，不互相重疊，不壓到畫面、流程線和標籤', () => {
  const { flow, data } = annotated({ list: ['依原因顯示：\n- 離線：請檢查網路。\n- 額度用完：說明何時恢復。'] })
  for (const w of [260, 296, 430, 710]) assert.ok(Math.abs(rowGap(placed(flow, data, w)) - 164) < 0.01, `${w} 放得下卻把下一列推開`)
})

// 278、473、710 是三欄、兩欄、一欄時畫面實際的寬。
test('兩側放不下的長備註往畫面下方接著排，下一列往下讓，不會只剩編號', () => {
  const long = Array.from({ length: 3 }, () => '一'.repeat(103))
  const every = annotated({ list: long, form: long, done: long, failed: long })
  const one = annotated({ form: long })
  const last = annotated({ failed: ['一'.repeat(250), '一'.repeat(250)] })
  for (const w of [260, 278, 380, 473, 600, 710]) {
    placed(every.flow, every.data, w)
    // 下一列只讓到放得下為止，不是有長備註就推得很遠。
    const tall = (2 * noteHeight(long[0]) + 100) / (noteWidth / (Math.max(130, Math.round(w * 0.4)) - 20))
    const gap = rowGap(placed(one.flow, one.data, w))
    assert.ok(gap > 164 && gap < 164 + tall, `${w} 列距 ${gap}`)
    // 最下面一列沒有東西擋，列距不變，畫布往下長。
    const end = placed(last.flow, last.data, w)
    assert.ok(Math.abs(rowGap(end) - 164) < 0.01, `${w} 最下面一列也推開了`)
  }
})

// 14px 的字一行大約放 12 個中文字。估得比實際矮，下一則會疊上來；小於 14px 則長的備註不好讀。
test('備註的高度照 14px 的字估，長文字、清單和連結都算進去', () => {
  assert.equal(noteHeight('一'.repeat(12)), 18 + 21)
  assert.equal(noteHeight('一'.repeat(13)), 18 + 2 * 21)
  assert.equal(noteHeight('一'.repeat(80)), 18 + 7 * 21)
  assert.equal(noteHeight('說明：\n- ' + '一'.repeat(11) + '\n- ' + '一'.repeat(12)), 22 + 4 * 21)
  assert.equal(noteHeight('[' + '一'.repeat(13) + '](https://example.com)'), 18 + 2 * 21)
  const css = readFileSync(new URL(load ? '../addons/ui-flow/flow.css' : '../dist/addons/ui-flow/flow.css', import.meta.url), 'utf8')
  assert.match(css.match(/\.uf-app \.uf-card \{[^}]*\}/)[0], /font-size: var\(--font-body-size\);\s*line-height: 21px;/)
})

test('編號在任何大小都不疊在一起，不壓到流程的起點', () => {
  const { flow, data } = annotated()
  for (const w of [260, 296, 430, 710]) {
    const g = scene(flow, data, flow.journeys[0], w, true)
    for (let zoom = 1 / maxLabelScale; zoom < (g.noteScale ?? 8); zoom *= 1.07) {
      const px = 1 / zoom
      const badges = g.frames.flatMap((f) =>
        f.notes.map(({ index, badge: { x, y, at, skip } }) => {
          const out = { left: [-1, 0], right: [1, 0], above: [0, -1], below: [0, 1] }[at]
          // 兩位數寬 20px，高 16px，外圍留 3px。
          return { id: `${w} ${zoom.toFixed(2)} ${f.id} ${index}`, x: x + out[0] * (13 + skip) * px, y: y + out[1] * (11 + skip) * px }
        }),
      )
      assert.equal(badges.length, 8)
      for (const [i, one] of badges.entries()) {
        for (const other of badges.slice(i + 1))
          assert.ok(Math.abs(one.x - other.x) >= 20 * px || Math.abs(one.y - other.y) >= 16 * px, one.id + ' 疊到 ' + other.id)
        for (const line of g.lines)
          assert.ok(Math.abs(one.x - line.sx) >= 14 * px || Math.abs(one.y - line.sy) >= 13 * px, one.id + ' 壓到流程的起點')
      }
    }
  }
})

test('文字展開後，留在元素旁的編號也不疊在一起，不壓到流程的起點', () => {
  const { flow, data } = annotated()
  // 相鄰的兩列各有一則備註；另一組是按鈕正下方就有一條流程線的起點。
  const close = { ...data, notes: { ...data.notes, failed: [400, 440].map((y) => ({ x: 200, y, width: 90, height: 32 })) } }
  const below = {
    ...data,
    notes: { ...data.notes, list: [{ x: 1298, y: 32, width: 118, height: 32 }, data.notes.list[1]] },
    edges: data.edges.map((e) => (e.from === 'list' ? { ...e, x: 1386, y: 88, width: 32, height: 32 } : e)),
  }
  // 按鈕自己是一條流程的起點，正下方又有另一條。文字被流程線擠到比畫面上緣還高。
  const button = { x: 1298, y: 32, width: 118, height: 32 }
  const archive = {
    ...flow,
    journeys: [...flow.journeys, { id: 'archive', path: ['list', 'archived'], branchOf: 'main' }],
    nodes: { ...flow.nodes, archived: { from: 'list', action: '封存', trigger: { name: '封存' } } },
  }
  const above = {
    ...data,
    notes: { ...data.notes, list: [button, data.notes.list[1]] },
    edges: [
      ...data.edges.map((e) => (e.from === 'list' ? { ...e, ...button } : e)),
      { from: 'list', to: 'archived', action: '封存', x: 1386, y: 92, width: 28, height: 28 },
    ],
  }
  let moved = 0
  let cut = 0
  for (const [graph, set] of [[flow, data], [flow, close], [flow, below], [archive, above]])
    for (const w of [260, 296, 430, 710]) {
      const g = scene(graph, set, graph.journeys[0], w, true)
      const notes = g.frames.flatMap((f) => f.notes.map((note) => ({ id: f.id, ...note })))
      assert.equal(notes.length, 8)
      for (const { id, index, at, px, py, card, beside } of notes) {
        const stays = beside.x === px && beside.y === py && beside.at === at && !beside.skip
        // 沒有東西擋住就留在小點的位置。移開的才有自己的引導線，接到同一個文字框。
        assert.equal(beside.outside === undefined, stays, `${w} ${id} ${index} 引導線`)
        if (stays) continue
        moved++
        const [first, last] = [segments(beside.inside || beside.outside)[0], segments(beside.outside).at(-1)]
        assert.deepEqual(first.slice(0, 2), [beside.x, beside.y], `${w} ${id} ${index} 引導線沒有從編號出發`)
        assert.deepEqual(last.slice(2), [card.x, card.cy], `${w} ${id} ${index} 引導線沒有接到文字框`)
        // 畫面裡用白底上的畫法，出了畫面的任何一邊就用畫布上的畫法。兩段要接得起來。
        const frame = g.frames.find((f) => f.id === id)
        const inside = beside.inside ? segments(beside.inside) : []
        if (inside.length && (card.cy < frame.y || card.cy > frame.y + g.h)) cut++
        for (const [x1, y1, x2, y2] of inside)
          for (const [x, y] of [[x1, y1], [x2, y2]])
            assert.ok(x >= frame.x && x <= frame.x + g.w && y >= frame.y && y <= frame.y + g.h, `${w} ${id} ${index} 引導線出了畫面還用畫面裡的畫法`)
        if (inside.length) assert.deepEqual(inside.at(-1).slice(2), segments(beside.outside)[0].slice(0, 2), `${w} ${id} ${index} 引導線斷成兩截`)
      }
      for (let zoom = g.noteScale; (zoom * w) / data.width < 4; zoom *= 1.07) {
        const px = 1 / zoom
        const numbers = notes.map(({ id, index, beside: { x, y, at, skip } }) => {
          const out = { left: [-1, 0], right: [1, 0], above: [0, -1], below: [0, 1] }[at]
          return { id: `${w} ${zoom.toFixed(2)} ${id} ${index}`, x: x + out[0] * (13 + skip) * px, y: y + out[1] * (11 + skip) * px }
        })
        for (const [i, one] of numbers.entries()) {
          for (const other of numbers.slice(i + 1))
            assert.ok(Math.abs(one.x - other.x) >= 20 * px || Math.abs(one.y - other.y) >= 16 * px, one.id + ' 疊到 ' + other.id)
          for (const line of g.lines)
            assert.ok(Math.abs(one.x - line.sx) >= 14 * px || Math.abs(one.y - line.sy) >= 13 * px, one.id + ' 壓到流程的起點')
        }
      }
    }
  assert.ok(moved, '沒有一則需要移開，這一組資料量不到')
  assert.ok(cut, '沒有一則的文字比畫面高或低，這一組資料量不到')
})

test('編號讓位時，引導線不從元素的字中間劃過', () => {
  // 對話框底部並排兩顆按鈕，各是一條流程的起點。第二則備註講的就是右邊那顆，文字排在比按鈕低的地方。
  const node = (from, action, notes) => ({
    ...(from && { from, action, trigger: { name: action } }),
    ...(notes && { notes: notes.map((text) => ({ text, target: { visibleText: '名稱' } })) }),
  })
  const flow = {
    start: 'list',
    journeys: [
      { id: 'main', path: ['list', 'dialog', 'done'] },
      { id: 'copy', path: ['list', 'dialog', 'copied'], branchOf: 'main', from: 'dialog' },
    ],
    nodes: {
      list: node(),
      dialog: node('list', '開啟', ['內容產生時可以隨時停止，停止後保留已經出現的字。', '接在原本內容的後面。']),
      done: node('dialog', '取代', undefined),
      copied: node('dialog', '複製', undefined),
    },
    links: [],
  }
  const button = { x: 373, y: 469, width: 104, height: 32 }
  const data = {
    width: 1440,
    height: 900,
    notes: { dialog: [{ x: 234, y: 345, width: 480, height: 169 }, button] },
    edges: [
      { from: 'list', to: 'dialog', action: '開啟', x: 236, y: 531, width: 358, height: 32 },
      { from: 'dialog', to: 'done', action: '取代', x: 249, y: 469, width: 116, height: 32 },
      { from: 'dialog', to: 'copied', action: '複製', ...button },
    ],
  }
  for (let w = 260; w <= 710; w += 2) {
    const g = scene(flow, data, flow.journeys[0], w, false)
    for (const frame of g.frames)
      for (const { index, beside } of frame.notes) {
        const box = data.notes[frame.id][index]
        const [left, top] = [frame.x + (box.x * w) / 1440, frame.y + (box.y * w) / 1440]
        const [right, bottom] = [left + (box.width * w) / 1440, top + (box.height * w) / 1440]
        for (const [x1, y1, x2, y2] of [beside.inside, beside.outside].flatMap((path) => (path ? segments(path) : [])))
          assert.ok(
            Math.max(x1, x2) <= left + 1 || Math.min(x1, x2) >= right - 1 || Math.max(y1, y2) <= top + 1 || Math.min(y1, y2) >= bottom - 1,
            `${w} ${frame.id} ${index} 引導線劃過元素`,
          )
      }
  }
})

test('整條流程的備註連續編號，同一張畫面在每一段都是同一號', () => {
  const { flow, data } = annotated()
  const scenes = [...flow.journeys, { id: 'again', path: ['list', 'form'] }].map((j) => scene(flow, data, j, 296, true))
  const first = noteNumbers(flow, scenes)
  const all = Object.entries(first).flatMap(([id, n]) => flow.nodes[id].notes.map((_, i) => n + i))
  assert.deepEqual(all.sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual([first.list, first.form], [1, 3])
})

test('左側的元素往左拉，右側的往右拉，欄距一致且開關返回線時不移動', () => {
  const { flow, data } = annotated()
  const on = scene(flow, data, flow.journeys[0], 296, true)
  const off = scene(flow, data, flow.journeys[0], 296, false)
  assert.deepEqual(on.frames, off.frames)
  const side = (id) => on.frames.find((f) => f.id === id).notes.map((n) => n.side)
  assert.deepEqual(side('list'), ['right', 'left'])
  assert.deepEqual(side('form').slice(0, 2), ['left', 'right'])
  assert.equal(side('done')[0], 'left')
  const row = on.frames.filter((f) => !f.alternate).map((f) => f.x)
  assert.equal(row[1] - row[0], row[2] - row[1])
  // 位置晚一點才到時，畫面不移動。
  const waiting = scene(flow, { ...data, notes: undefined }, flow.journeys[0], 296, true)
  assert.deepEqual(waiting.frames.map(({ x, y }) => [x, y]), on.frames.map(({ x, y }) => [x, y]))
})

test('流程線從元素出發時，備註記號讓到旁邊，引導線不穿過元素也不疊在流程線上', () => {
  const { flow, data } = annotated()
  // 兩顆相鄰的按鈕，各有一條線往右或往下出去，中間只隔 8px。
  data.edges = data.edges.map((e) =>
    e.from !== 'form' ? e : { ...e, y: 500, height: 32, ...(e.to === 'done' ? { x: 240, width: 120 } : { x: 368, width: 108 }) },
  )
  data.notes.form = [
    { x: 230, y: 350, width: 480, height: 190 },
    { x: 368, y: 500, width: 108, height: 32 },
    { x: 1240, y: 700, width: 90, height: 32 },
  ]
  const g = scene(flow, data, flow.journeys[0], 302, false)
  const form = g.frames.find((f) => f.id === 'form')
  const ratio = 302 / data.width
  for (const [i, n] of form.notes.entries()) {
    const box = data.notes.form[i]
    const top = form.y + box.y * ratio
    const bottom = top + box.height * ratio
    // 在元素的側邊或上下緣上。
    const [left, right] = [box.x, box.x + box.width].map((x) => form.x + x * ratio)
    const vertical = n.at === 'above' || n.at === 'below'
    if (vertical) assert.ok(Math.abs(n.py - (n.at === 'above' ? top : bottom)) < 0.01 && n.px > left && n.px < right)
    else assert.ok(n.py > top && n.py < bottom)
    if (!vertical) assert.ok(n.at === n.side && Math.abs(n.px - (n.side === 'left' ? left : right)) < 0.01)
    if (vertical) assert.ok(n.at === 'above' ? n.card.cy < top : n.card.cy > bottom, i + ' 引導線穿過元素')
    const lines = [...segments(n.card.inside), ...segments(n.card.outside)]
    let shared = 0
    for (const [x1, y1, x2, y2] of lines)
      for (let k = 0; k <= 200; k++) {
        const x = x1 + ((x2 - x1) * k) / 200
        const y = y1 + ((y2 - y1) * k) / 200
        for (const [a, b, c, d] of g.lines.flatMap((l) => segments(l.path))) {
          const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)))
          if (Math.hypot(x - a - t * (c - a), y - b - t * (d - b)) < 1.5) shared += Math.hypot(x2 - x1, y2 - y1) / 200
        }
      }
    assert.ok(shared < 12, i + ' 引導線和流程線重疊 ' + shared)
  }
  assert.equal(form.notes[1].at, 'below')
})

test('備註的文字排得比畫面高時，引導線在畫面上緣換成畫布上的畫法', () => {
  const frame = { x: 200, y: 100 }
  const [w, h] = [302, 189]
  // 兩側只剩上緣旁邊一小格，元素卻在畫面中間，引導線一定往上越過上緣。
  const taken = [0, 502].map((left) => ({ left, right: left + 200, top: frame.y + 9, bottom: frame.y + h + 80 }))
  const notes = [{ text: '重送', box: { x: 700, y: 400, width: 120, height: 32 } }]
  const [{ card }] = placeNotes({ frame, w, h, ratio: w / 1440, notes, wires: [], taken })
  assert.ok(card.cy < frame.y, '文字沒有排到上緣外，量不到')
  const inside = segments(card.inside)
  const outside = segments(card.outside)
  for (const [, y1, , y2] of inside) assert.ok(Math.min(y1, y2) >= frame.y, '畫面外的線用了畫面裡的畫法')
  // 兩段接得起來，外面那一段走到文字旁邊。
  assert.deepEqual(outside[0].slice(0, 2), inside.at(-1).slice(2))
  assert.equal(outside[0][1], frame.y)
  assert.deepEqual(outside.at(-1).slice(2), [card.x, card.cy])
})

test('沒有備註的流程維持原來的間距', () => {
  const g = scene(graph, legacy, journey, 296, true)
  assert.equal(g.frames[1].x - g.frames[0].x, 296 + 110)
  assert.equal(g.frames[0].x, 42)
  assert.equal(g.noteScale, undefined)
})

// 任兩個標籤在畫布上顯示標籤的最小比例時也不重疊。標籤最寬 92px，再加 4px 空隙。
function apart(lines) {
  const tall = (line) => labelHeight(line.edge.action, line.kind === 'go' ? 76 : undefined)
  for (const [i, a] of lines.entries())
    for (const b of lines.slice(i + 1))
      assert.ok(
        Math.abs(a.lx - b.lx) >= 96 / 0.62 ||
          Math.abs(a.ly - b.ly) + 0.01 >= (tall(a) + tall(b)) / 2,
        a.edge.action + ' 與 ' + b.edge.action + ' 重疊',
      )
}

test('分支畫面的兩個操作接回主線同一格時，標籤不疊在一起，也不壓到前一條線', () => {
  const save = { from: 'draft', to: 'saved', action: '儲存' }
  const enter = { from: 'draft', to: 'saved', action: '儲存並關閉視窗' }
  const task = { id: 'edit', path: ['list', 'saved'] }
  const flow = {
    start: 'list',
    journeys: [task, { id: 'draft', branchOf: 'edit', path: ['list', 'draft'] }],
    nodes: {
      list: {},
      saved: { from: 'list', action: '修改' },
      draft: { from: 'list', action: '草稿' },
    },
    links: [save, enter],
  }
  const at = { x: 400, y: 500, width: 40, height: 20 }
  const edges = [
    { from: 'list', to: 'saved', action: '修改', ...at },
    { from: 'list', to: 'draft', action: '草稿', ...at },
    { ...save, ...at },
    { ...enter, ...at, y: 450 },
  ]
  const draw = (links, w = 288) =>
    scene({ ...flow, links }, { width: 1440, height: 900, edges }, task, w, false).lines
  for (const w of [260, 288, 710]) {
    const lines = draw([save, enter], w)
    const [first, second] = lines.filter((line) => line.kind === 'resume')
    apart(lines)
    assert.ok(second.lx - first.lx > 48, '第二條線要從前一個標籤旁邊過去')
    // 只有一條時位置不變。
    assert.deepEqual(
      draw([save], w).find((line) => line.kind === 'resume'),
      first,
    )
  }
})

test('同一步的兩個操作都畫出來，不藏進返回線，標籤不重疊', () => {
  const at = { x: 400, y: 500, width: 40, height: 20 }
  const back = { from: 'draft', to: 'list', action: '取消' }
  const task = { id: 'edit', path: ['list', 'saved'] }
  // 分支自己的下一格，和主線的下一格。
  for (const main of [false, true])
    for (const [action, first] of [
      ['按清單', '送出這一份草稿給負責人'],
      ['按清單的最後一列也可以', '送出這一份草稿給負責人'],
      // 桌機寬時一行放得下六個字，七個字就折成兩行。
      ['按清單的這一列', '送出給負責人看'],
    ]) {
      const enter = { from: 'draft', to: 'result', action }
      const flow = {
        start: 'list',
        journeys: main
          ? [{ ...task, path: ['list', 'draft', 'result'] }]
          : [
              task,
              {
                id: 'draft',
                branchOf: 'edit',
                path: ['list', 'draft', 'result'],
              },
            ],
        nodes: {
          list: {},
          ...(main ? {} : { saved: { from: 'list', action: '修改' } }),
          draft: { from: 'list', action: '草稿' },
          result: { from: 'draft', action: first },
        },
      }
      const edges = [
        ...(main ? [] : [{ from: 'list', to: 'saved', action: '修改', ...at }]),
        { from: 'list', to: 'draft', action: '草稿', ...at, y: 460 },
        {
          from: 'draft',
          to: 'result',
          action: flow.nodes.result.action,
          ...at,
          y: 450,
        },
        { ...enter, ...at },
        { ...back, ...at, x: 700, y: 700 },
      ]
      const draw = (links, returns, w) => {
        const used = edges.filter(
          (e) => ![enter, back].some((link) => link.action === e.action && !links.includes(link)),
        )
        return scene(
          { ...flow, links },
          { width: 1440, height: 900, edges: used },
          flow.journeys[0],
          w,
          returns,
        )
      }
      assert.equal(hasReturnPaths({ ...flow, links: [enter] }), false, '同一步的線不是返回線')
      assert.equal(hasReturnPaths({ ...flow, links: [enter, back] }), true)
      for (const w of [260, 288, 358, 710]) {
        // 返回線先宣告也一樣。
        const closed = draw([back, enter], false, w)
        const open = draw([back, enter], true, w)
        const lines = closed.lines.filter((line) => line.edge.to === 'result')
        assert.deepEqual(
          lines.map((line) => line.kind),
          ['go', 'go'],
        )
        apart(closed.lines)
        // 開關返回線時，其他線和畫面都不動。
        assert.deepEqual(
          open.lines.filter((line) => line.kind !== 'return'),
          closed.lines,
        )
        assert.deepEqual(open.frames, closed.frames)
        const [upper, lower] = lines
        if (first.length === 7) assert.ok(lower.ly - upper.ly >= 44 * maxLabelScale)
        for (const { path, dst } of lines) {
          // 線要停在下一格的邊上。
          const [, , x, y] = segments(path).at(-1)
          assert.ok(x === dst.x, path)
          assert.ok(y > dst.y && y < dst.y + closed.h, path)
        }
        // 只有一條，或畫面夠高時，第一條不動。
        const alone = draw([], false, w).lines.find((line) => line.edge.to === 'result')
        assert.ok(alone.ly === alone.dst.y + closed.h * 0.47)
        if (w >= (action.length < 5 ? 358 : 710)) assert.deepEqual(lines[0], alone)
      }
    }
})

test('同一格分出的兩條支線，在畫面上至少隔一個分道', () => {
  const names = ['first', 'second', 'third']
  const flow = {
    ...graph,
    nodes: {
      ...graph.nodes,
      ...Object.fromEntries(names.map((id) => [id, { from: 'list', action: id }])),
    },
    journeys: [journey, ...names.map((id) => ({ id, branchOf: journey.id, path: ['list', id] }))],
    links: [],
  }
  const draw = (at) =>
    scene(
      flow,
      {
        ...legacy,
        edges: [
          edit,
          ...at.map(([x, y], i) => ({
            ...edit,
            to: names[i],
            action: names[i],
            x,
            y,
          })),
        ],
      },
      journey,
      360,
      false,
    ).lines.filter((line) => line.kind === 'branch')
  // 直線往下走的那一段落在哪個 x。
  const down = ({ path, src }) => {
    const long = segments(path).filter(([x1, y1, x2, y2]) => x1 === x2 && y2 - y1 > 30 && y1 < src.y + 225)
    assert.equal(long.length, 1, path)
    return long[0][0]
  }
  for (const at of [
    [
      [500, 300],
      [520, 500],
      [900, 500],
    ],
    [
      [520, 500],
      [500, 300],
      [510, 400],
    ],
    [
      [500, 300],
      [500, 400],
      [500, 500],
    ],
  ]) {
    const lines = draw(at)
    const x = lines.map(down).sort((a, b) => a - b)
    assert.ok(x[1] - x[0] > 13.9 && x[2] - x[1] > 13.9, x.join(' '))
    // 起點仍在操作上，最低的那條直接往下。
    for (const line of lines) {
      assert.ok(line.path.startsWith('M ' + line.sx + ' ' + line.sy + ' '))
      // 往下走完接著轉彎，中間不折角。
      const turn = /[VL] [\d. ]+ [CQ] ([\d.]+) /.exec(line.path)
      assert.ok(!turn || Math.abs(Number(turn[1]) - down(line)) < 0.01, line.path)
    }
    const lowest = lines.reduce((a, b) => (b.sy > a.sy ? b : a))
    assert.equal(down(lowest), lowest.sx)
  }
  // 本來就隔得夠開的照舊直走。同一個操作分出的線共用起點，也共用這一段。
  const straight = draw(
    [
      [300, 300],
      [700, 500],
      [700, 500],
    ],
  )
  for (const line of straight) assert.equal(down(line), line.sx)
})

test('長的動作名稱貼著箭頭往前一張畫面伸，不蓋住任何一個起點', () => {
  const steps = (action, spots) => {
    const names = [action, ...spots.slice(1).map((_, i) => '另一個動作' + i)]
    const nodes = { list: {}, form: { from: 'list', action, trigger: { name: action } } }
    const links = names.slice(1).map((name) => ({ from: 'list', to: 'form', action: name, trigger: { name } }))
    const edges = names.map((name, i) => ({ from: 'list', to: 'form', action: name, width: 80, height: 32, ...spots[i] }))
    return scene({ start: 'list', journeys: [journey], nodes, links }, { width: 1440, height: 900, edges }, journey, 473, true)
  }
  const usual = steps('新增工作項目', [{ x: 40, y: 400 }]).lines[0]
  let moved = 0
  for (const count of [1, 2])
    for (let y = 0; y <= 868; y += 31)
      for (const x of [1000, 1200, 1300, 1350]) {
        const { lines } = steps('新增工作項目', [{ x, y }, { x: 1340, y: 868 - y }].slice(0, count))
        for (const { ly, dst, hang, edge } of lines) {
          assert.ok(hang < dst.x && ly > dst.y && ly < dst.y + (473 * 900) / 1440, edge.action + ' 要指進下一張畫面')
          // 名稱與圓點在還看得到名稱的最小縮放最佔位置。
          const left = hang - (12 * Array.from(edge.action).length + 18 - 11) / 0.62
          for (const { sx, sy } of lines)
            assert.ok(sx + 9 / 0.62 < left || Math.abs(sy - ly) >= (14 + 9) / 0.62, `${edge.action} 蓋住起點（${x}, ${y}）`)
        }
        if (count === 1 && lines[0].ly !== usual.ly) moved++
      }
  assert.ok(moved > 0 && moved < 40, '只有會蓋到時才移動，移了 ' + moved)
  assert.equal(steps('封存', [{ x: 1350, y: 400 }]).lines[0].hang, undefined)
})
