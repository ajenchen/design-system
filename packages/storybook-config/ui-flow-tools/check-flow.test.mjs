import './scene.test.mjs'
import './note-text.test.mjs'
import './story-url.test.mjs'
import './watch.test.mjs'
import './sync.test.mjs'
import './definition.test.mjs'
import './shots.test.mjs'
import './sources.test.mjs'
import './component.test.mjs'
import './shot-cache.test.mjs'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { checkFlow, checkRoute } from './check-flow.mjs'
import { localPage, storyUrl } from './local-storybook.mjs'

const button = name => ({ role: 'button', name })
const sample = {
  title: '檢視與修改',
  start: 'list',
  nodes: {
    list: { title: '清單', detail: '顯示全部項目' },
    item: { title: '詳情', detail: '顯示所選項目', from: 'list', action: '選取項目', trigger: button('閱讀') },
    edit: { title: '編輯', detail: '顯示原值', from: 'item', action: '修改', trigger: button('修改') },
  },
  journeys: [
    { id: 'read', title: '檢視', goal: '找到項目', path: ['list', 'item'] },
    { id: 'edit-1', title: '修改', goal: '調整內容', path: ['list', 'item', 'edit'] },
  ],
  links: [
    { from: 'edit', to: 'item', action: '取消', trigger: button('取消') },
    { from: 'edit', to: 'item', action: '儲存', trigger: button('儲存') },
  ],
}

test('連線核對完整起訖和操作，不能只比對尾碼或用連字號猜分界', () => {
  const graph = {
    nodes: { a: {}, 'a-b': {}, 'b-c': { from: 'a', action: '開啟' }, c: { from: 'a-b', action: '開啟' } },
    links: [{ from: 'c', to: 'a', action: '返回' }],
  }
  const edge = (from, to, action = '開啟') => ({
    route: from + '-' + to, ufEdge: JSON.stringify([from, to, action]),
  })
  const left = edge('a', 'b-c')
  const right = edge('a-b', 'c')
  assert.equal(left.route, right.route)
  checkRoute(graph, left, 'b-c')
  checkRoute(graph, right, 'c')
  checkRoute(graph, edge('c', 'a', '返回'), 'a')
  assert.throws(() => checkRoute(graph, left, 'c'), /連線未指向選定結果/)
  assert.throws(() => checkRoute(graph, right, 'b-c'), /連線未指向選定結果/)
  assert.throws(() => checkRoute(graph, edge('a', 'c'), 'c'), /連線與流程不符/)
  assert.throws(() => checkRoute(graph, edge('a', 'b-c', '修改'), 'b-c'), /連線與流程不符/)
  assert.throws(() => checkRoute(graph, { route: left.route }, 'b-c'), /缺少連線識別資料/)
})

// Test the source without a full build on the repository's Node version.
// Published packages contain compiled JavaScript and no TypeScript sources.
const source = new URL('../addons/ui-flow/replay.ts', import.meta.url)
const { checkpointRoots, pathTo, replay } = await import(
  existsSync(source) ? source.href : '../dist/addons/ui-flow/replay.js'
)

test('快速入口只接受含起點與已知節點的字串陣列', () => {
  const graph = { ...sample, nodes: { ...sample.nodes, 3: sample.nodes.item } }
  for (const roots of [undefined, null, false, 'list,item,editor', { list: true }, ['list', 3],
    [], ['item'], ['list', 'other'], ['list', 'constructor'], ['list', ...Array(1), 'item']]) {
    assert.throws(() => checkpointRoots(graph, roots), /無效的流程準備設定/)
  }
})

test('完整重播中止後不標記就緒，也不執行下一個操作', async () => {
  const controller = new AbortController()
  const doc = { querySelectorAll: () => [], documentElement: { toggleAttribute() {} } }
  const root = { isConnected: true, ownerDocument: doc }
  const visited = []
  const actions = Object.fromEntries(['list', 'item', 'edit'].map(id => [id, async () => {
    visited.push(id)
    if (id === 'item') controller.abort()
    return root
  }]))
  await replay(sample, 'edit', actions, root, controller.signal)
  assert.deepEqual(visited, ['list', 'item'])
  assert.ok(!root.dataset?.flowReady)
})

test('快速入口按完整節點 ID 比對，允許跳過未列為入口的中間步驟', () => {
  const graph = { ...sample, nodes: { ...sample.nodes, editor: sample.nodes.item } }
  const ids = ['list', 'editor']
  const roots = checkpointRoots(graph, ids)
  ids.push('edit')
  assert.equal(roots.has('edit'), false)
  assert.equal(roots.has('editor'), true)
  const nearest = set => pathTo(graph, 'edit').reverse().find(key => set.has(key))
  assert.equal(nearest(roots), 'list')
  assert.equal(nearest(checkpointRoots(graph, ['list', 'item'])), 'item')
  assert.equal(nearest(checkpointRoots(graph, ['list', 'edit'])), 'edit')
  assert.deepEqual([...checkpointRoots(graph, ['list', 'edit'])], ['list', 'edit'])
})

test('共用前段只匯出一次，保留不同操作回到同一畫面的連線', () => {
  assert.equal(checkFlow(sample), `flowchart LR
  n0["清單"]
  n1["詳情"]
  n2["編輯"]
  n0 -->|"選取項目"| n1
  n1 -->|"修改"| n2
  n2 -.->|"取消"| n1
  n2 -.->|"儲存"| n1`)
})

test('兩顆不同的按鈕可以寫一樣的動作，各自通往不同畫面', () => {
  const graph = structuredClone(sample)
  const row = text => ({ ...button('修改'), hoverText: text })
  graph.nodes.edit.trigger = row('甲')
  graph.links.push({ from: 'item', to: 'list', action: '修改', trigger: row('乙') })
  assert.match(checkFlow(graph), /修改/)
  graph.links.at(-1).trigger = row('甲')
  assert.throws(() => checkFlow(graph), /同時通往 edit 與 list/)
})

test('支線可以共用起點，也可以跨支線或回到原狀態', () => {
  const graph = structuredClone(sample)
  graph.nodes.edit.from = 'list'
  graph.journeys[1].path = ['list', 'edit']
  graph.journeys[1].branchOf = 'read'
  graph.links.push({ from: 'list', to: 'list', action: '重試', trigger: button('重試') })
  assert.match(checkFlow(graph), /n0 -\.->\|"重試"\| n0/)
})

test('代號與外部文字不可插入 Mermaid 指令、HTML 或額外連線', () => {
  const graph = structuredClone(sample)
  const payload = '"]\n%%{init:{}}%%\nclick x "url"\u2028<script>&#34;`|\\'
  graph.nodes.list.title = graph.nodes.edit.action = graph.links[0].action = payload
  const diagram = checkFlow(graph)
  assert.doesNotMatch(diagram, /%%|<script>|&#34;|`|\\|\u2028/)
  for (const line of diagram.split('\n').slice(1)) {
    assert.match(line, /^  n\d+(?:\["[^"]+"\]| (?:-->|-\.->)\|"[^"|]+"\| n\d+)$/)
  }
})

test('分支共用主路徑的前段，後接可重播的畫面', () => {
  const g = structuredClone(sample)
  g.journeys[1].branchOf = 'read'
  assert.doesNotThrow(() => checkFlow(g))
})

test('其他主線已畫出共用前段時，可從分支點開始；匯出仍包括全部連線', () => {
  const g = structuredClone(sample)
  g.journeys[1].displayFrom = 'item'
  g.nodes.item.trigger.scope = { heading: '項目' }
  g.nodes.edit.trigger.scope = { role: 'region', name: '詳情' }
  g.nodes.edit.trigger.hoverText = '詳細內容'
  g.nodes.edit.trigger.visibleText = '修改名稱'
  g.nodes.error = { ...g.nodes.edit, title: '無法修改', action: '權限不足' }
  g.journeys.unshift({
    id: 'denied', title: '權限不足', goal: '返回詳情', branchOf: 'edit-1',
    path: ['list', 'item', 'error'], displayFrom: 'item',
  })
  g.links.push({ from: 'error', to: 'edit', action: '重試', trigger: button('再試一次') })
  const diagram = checkFlow(g)
  assert.equal(diagram.match(/-->/g).length, 3)
  assert.equal(diagram.match(/-\.->/g).length, 3)
  assert.match(diagram, /n2 -\.->\|"重試"\| n3/)
})

test('匯出只列出可點擊的回跳，來源畫面要求鍵盤示範才列出按鍵', () => {
  const graph = structuredClone(sample)
  graph.links[0].trigger = { key: 'Escape' }
  assert.doesNotMatch(checkFlow(graph), /取消/)
  assert.match(checkFlow(graph), /儲存/)
  graph.nodes.edit.keyboardDemo = true
  assert.match(checkFlow(graph), /取消/)
})

test('按鍵也可以觸發前進到下一個畫面', () => {
  const g = structuredClone(sample)
  g.nodes.item.trigger = { key: 'Escape' }
  assert.doesNotThrow(() => checkFlow(g))
})

for (const [name, trigger] of [
  ['缺少定位', undefined],
  ['空值', null],
  ['字串', '修改'],
  ['陣列', []],
  ['僅有座標', { x: 20, y: 40 }],
  ['缺少角色', { name: '修改' }],
  ['空白角色', { role: ' ', name: '修改' }],
  ['空白名稱', button('  ')],
  ['無效範圍', { ...button('修改'), scope: null }],
  ['無名範圍', { ...button('修改'), scope: { role: 'region' } }],
  ['空白範圍標題', { ...button('修改'), scope: { heading: ' ' } }],
  ['兩種範圍混用', { ...button('修改'), scope: { heading: '項目', role: 'region', name: '詳細' } }],
  ['空白懸停文字', { ...button('修改'), hoverText: ' ' }],
  ['無效定位文字', { ...button('修改'), visibleText: 3 }],
  ['拼錯定位欄位', { ...button('修改'), visbleText: '修改' }],
  ['空白按鍵', { key: ' ' }],
  ['不支援的按鍵', { key: 'Enter' }],
  ['按鍵混入控制項', { key: 'Escape', ...button('關閉') }],
  ['按鍵混入懸停文字', { key: 'Escape', hoverText: '關閉' }],
]) {
  test(`節點與回跳均拒絕${name}`, () => {
    for (const key of ['node', 'link']) {
      const g = structuredClone(sample)
      const edge = key === 'node' ? g.nodes.edit : g.links[0]
      edge.trigger = trigger
      assert.throws(() => checkFlow(g), key === 'node' ? /節點 edit 的 trigger/ : /links\[0\] 的 trigger/)
    }
  })
}

for (const [name, mutate, error] of [
  ['與畫布路由同名', g => { g.nodes.overview = g.nodes.item }, /保留/],
  ['分支指到自己', g => { g.journeys[1].branchOf = 'edit-1' }, /主路徑/],
  ['分支指到不存在的旅程', g => { g.journeys[1].branchOf = 'unknown' }, /主路徑/],
  ['分支只有共同前段', g => { g.journeys[0].branchOf = 'edit-1' }, /獨立畫面/],
  ['缺標題', g => { g.title = ' ' }, /title/],
  ['起點不存在', g => { g.start = 'constructor' }, /start/],
  ['節點代號不合法', g => { g.nodes['9-link'] = {} }, /代號/],
  ['缺少畫面說明', g => { delete g.nodes.item.detail }, /detail/],
  ['起點有前驅', g => { g.nodes.list.from = null }, /起點/],
  ['起點有動作', g => { g.nodes.list.action = '' }, /起點/],
  ['起點有觸發器', g => { g.nodes.list.trigger = button('開啟') }, /起點/],
  ['第二個根', g => { delete g.nodes.item.from }, /from/],
  ['前驅不存在', g => { g.nodes.edit.from = 'missing' }, /from/],
  ['前驅循環', g => { g.nodes.item.from = 'edit' }, /重播/],
  ['缺少動作', g => { g.nodes.item.action = ' ' }, /action/],
  ['無旅程', g => { g.journeys = [] }, /至少/],
  ['缺少目標', g => { g.journeys[0].goal = 1 }, /goal/],
  ['旅程代號重複', g => { g.journeys[1].id = 'read' }, /id 重複/],
  ['路徑重複', g => { g.journeys[1].path.pop() }, /path 重複/],
  ['遺漏節點', g => { g.journeys.pop() }, /未涵蓋/],
  ['錯誤起點', g => { g.journeys[0].path.shift() }, /開始/],
  ['路徑缺節點', g => { g.journeys[0].path.push('missing') }, /無效節點/],
  ['路徑循環', g => { g.journeys[1].path.push('item') }, /循環/],
  ['跳過前驅', g => { g.journeys[1].path.splice(1, 1) }, /重播/],
  ['裁切點不在此路徑', g => { g.journeys[0].displayFrom = 'edit' }, /displayFrom.*path/],
  ['裁切點為空值', g => { g.journeys[1].displayFrom = null }, /displayFrom.*path/],
  ['所有主線都藏起共同入口', g => {
    for (const j of g.journeys) j.displayFrom = 'item'
  }, /隱藏了節點 list/],
  ['節點都在但沒有重播線', g => { g.journeys[1].displayFrom = 'edit' }, /隱藏了連線 item → edit/],
  ['回跳兩端只在不同主線', g => {
    g.journeys[1].displayFrom = 'item'
    g.links[0].to = 'list'
  }, /links\[0\].*同一張畫布/],
  ['主線隱藏錯誤分支起點', g => {
    g.journeys[0].displayFrom = 'item'
    g.nodes.edit.from = 'list'
    g.journeys[1].path = ['list', 'edit']
    g.journeys[1].branchOf = 'read'
  }, /分支點 list/],
  ['支線裁切點越過分支點', g => {
    g.journeys[1].branchOf = 'read'
    g.journeys[1].displayFrom = 'edit'
  }, /分支點 item/],
  ['連線起點不存在', g => { g.links[0].from = 'missing' }, /links/],
  ['連線終點不存在', g => { g.links[0].to = 'missing' }, /links/],
  ['重複回跳', g => { g.links[1].action = ' 取消 ' }, /操作重複/],
  ['同一顆按鈕的同一個動作通往兩張畫面', g => { g.links.push({ from: 'item', to: 'list', action: '修改', trigger: button('修改') }) }, /節點 item 按同一顆按鈕的「修改」同時通往 edit 與 list/],
  ['重複重播邊', g => { g.links.push({ from: 'item', to: 'edit', action: '修改', trigger: button('修改') }) }, /操作重複/],
]) {
  test(`拒絕${name}`, () => {
    const graph = structuredClone(sample)
    mutate(graph)
    assert.throws(() => checkFlow(graph), error)
  })
}

test('三個瀏覽器入口僅接受本機的 story 位址', () => {
  for (const host of ['127.0.0.1', '[::1]', 'localhost'])
    assert.equal(storyUrl('http://' + host + ':6006/iframe.html?id=a').hostname, host)
  for (const input of [
    'https://example.com/iframe.html?id=a', 'file://localhost/iframe.html?id=a',
    'http://localhost/iframe.html', 'http://localhost/?id=a', 'http://user@localhost/iframe.html?id=a',
  ]) assert.throws(() => storyUrl(input))
})

test('同源靜態讀取才可交付，阻止轉址、跨站、寫入與即時連線，失敗仍有紀錄', async () => {
  const root = 'http://localhost:6006'
  let http, ws
  const context = {
    route: (_, fn) => { http = fn },
    routeWebSocket: (_, fn) => { ws = fn },
  }
  const errors = []
  const browser = {
    newPage(options) {
      assert.deepEqual(options, { locale: 'zh-TW', serviceWorkers: 'block' })
      return { context: () => context, on: () => {}, isClosed: () => false }
    },
  }
  await localPage(browser, root + '/iframe.html?id=a', { locale: 'zh-TW' }, errors)
  let closed = false
  await ws({ close() { closed = true } })
  assert.ok(closed)
  assert.match(errors.pop(), /WebSocket/)
  for (const [method, origin, status, expected, headers = {}] of [
    ['GET', root, 200, ['read', 'serve', 'release']],
    ['HEAD', root, 200, ['read', 'serve', 'release']],
    ['POST', root, 200, ['abort']],
    ['GET', root + '0', 200, ['abort']],
    ['GET', root, 302, ['read', 'abort', 'release']],
    ['GET', root, 404, ['read', 'abort', 'release']],
    ['GET', root, 304, ['read', 'abort', 'release']],
    ['GET', root, 304, ['read', 'serve', 'release'], { 'if-none-match': 'v1' }],
    ['GET', root, 0, ['read', 'abort']],
  ]) {
    const actions = []
    await http({
      request: () => ({ url: () => origin + '/asset', method: () => method, headers: () => headers }),
      async fetch({ maxRedirects }) {
        assert.equal(maxRedirects, 0)
        actions.push('read')
        if (status === 0) throw Error('offline')
        return { status: () => status, ok: () => status === 200, dispose: () => actions.push('release') }
      },
      async abort() { actions.push('abort') },
      async fulfill({ response }) { assert.equal(response.status(), status); actions.push('serve') },
    })
    assert.deepEqual(actions, expected)
    assert.equal(errors.length, expected.includes('abort') ? 1 : 0)
    errors.length = 0
  }
})

test('只在刻意示範鍵盤操作的節點保留焦點提示', () => {
  const graph = structuredClone(sample)
  graph.nodes.item.keyboardDemo = true
  assert.equal(checkFlow(graph), checkFlow(sample))
  graph.nodes.item.keyboardDemo = 'false'
  assert.throws(() => checkFlow(graph), /keyboardDemo/)
})

// Source tests run before tsc. In the consumer package use the shipped modules.
async function recordedModel() {
  const src = name => new URL('../addons/' + name + '.ts', import.meta.url)
  if (!existsSync(src('ui-flow/recorded'))) return import('../dist/addons/ui-flow/recorded.js')
  const strip = name => stripTypeScriptTypes(readFileSync(src(name), 'utf8'))
  const url = js => 'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
  const model = strip('ui-flow/recorded').replace(/\.\.\/(ds-devmode\/[\w/-]+)\.js/g, (_, name) => url(strip(name)))
  return import(url(model))
}

test('檢閱畫面可逐層選取、翻頁、量距，換選後拒收舊圖層的操作', async () => {
  const { createRecordedLayers, recordedPick } = await recordedModel()
  const names = ['水平排列', '按鈕 · 封存', '文字', '按鈕 · 還原', '按鈕 · 移除', '按鈕 · 搜尋', '按鈕 · 篩選']
  const nodes = names.map((recorded, i) => ({
    host: i === 2 ? 1 : i,
    parent: i === 0 ? undefined : i === 2 ? 1 : 0,
    spec: { recorded, tag: 'div', rect: { x: i * 20, y: 2, width: 16, height: 12 }, guides: [] },
  }))
  const frame = { width: 200, height: 20, nodes, hits: [[40, 2, 56, 14, 2], [60, 2, 70, 14, 3], [70, 2, 72, 4, 3]] }
  const point = { x: 0.22, y: 0.2, deep: false }
  const initial = recordedPick(frame, point)
  // Touchscreens can count two different controls in one image as a double tap.
  assert.equal(recordedPick(frame, { ...point, repeatFrom: { x: 0.32, y: 0.2 } }), nodes[1].spec)
  assert.equal(recordedPick(frame, { ...point, repeatFrom: { x: 0.23, y: 0.2 } }), nodes[2].spec)
  assert.equal(recordedPick(frame, { ...point, deep: true }), nodes[2].spec)
  const identity = { within: 'Button', icon: { name: 'Funnel', was: ['Filter'], from: 'lucide-react' } }
  const icon = { ...nodes[2].spec, tag: 'svg', recorded: '圖示', ...identity }
  const withIcon = { ...frame, nodes: nodes.map((node, i) => i === 2 ? { ...node, spec: icon } : node) }
  assert.equal(recordedPick(withIcon, { ...point, repeatFrom: point }), icon)
  assert.equal(recordedPick(withIcon, { ...point, deep: true }), undefined)
  // 只選到按鈕時，圖層清單就說得出裡面是哪一個圖示。
  const [part] = createRecordedLayers(withIcon, nodes[1].spec).payload().layers.children
  assert.deepEqual({ within: part.within, icon: part.icon }, identity)
  const model = createRecordedLayers(frame, initial)
  const send = command => model.command({ owner: model.owner, ...command })
  const layers = () => model.payload().layers
  const owner = model.owner
  assert.ok(owner < 0)
  assert.equal(model.point(point), point)
  assert.deepEqual(layers().path.map(layer => layer.name), names.slice(0, 2))
  assert.ok(send({ action: 'navigate', key: 'ArrowDown' }))
  assert.equal(model.spec, nodes[2].spec)
  assert.equal(send({ owner, action: 'page', page: 1 }), false)
  assert.ok(send({ action: 'back' }))
  assert.equal(model.owner, owner)
  assert.equal(send({ action: 'back' }), false)
  assert.ok(send({ action: 'navigate', key: 'ArrowUp' }))
  const live = () => {
    const { ancestor: { rect, ...ancestor }, ...at } = model.point(point)
    assert.equal(rect, model.spec.rect)
    return [at, ancestor]
  }
  assert.deepEqual(live(), [{ x: 0.24, y: 0.4, deep: true }, { tag: 'div', index: 0, count: 1 }])
  assert.equal(layers().more, true)
  assert.equal(send({ action: 'page', page: 2 }), false)
  assert.ok(send({ action: 'page', page: 1 }))
  assert.equal(layers().children[0].name, names[6])
  assert.equal(send({ action: 'select', key: owner }), false)
  assert.ok(send({ action: 'select', key: layers().children[0].key }))
  assert.equal(layers().page, 0)
  assert.ok(send({ action: 'preview', key: layers().peers[0].key }))
  assert.equal(model.preview, nodes[5].spec)
  assert.equal(model.payload().siblingDistance.horizontal, 4)
  assert.equal(model.payload().compareRect, nodes[5].spec.rect)
  assert.ok(send({ action: 'preview', key: null }))
  assert.equal(model.payload().compareRect, undefined)
  assert.equal(model.preview, undefined)
  model.toggleLabels()
  assert.equal(model.payload().labelsHidden, true)
  assert.ok(send({ action: 'navigate', key: 'ArrowLeft' }))
  assert.ok(send({ action: 'navigate', key: 'ArrowLeft' }))
  assert.ok(send({ action: 'navigate', key: 'ArrowLeft' }))
  assert.deepEqual(live()[0], { x: 0.325, y: 0.4, deep: true })
  const repick = createRecordedLayers(frame, initial)
  assert.equal(repick.command({ owner, action: 'navigate', key: 'ArrowUp' }), false)
  assert.equal(repick.payload().labelsHidden, false)
})
import './browser.test.mjs'

test('多層外框位置大小都一樣時，仍說得出選的是第幾層', async () => {
  const { createRecordedLayers } = await recordedModel()
  const rect = { x: 0, y: 0, width: 100, height: 20 }
  const nodes = ['section', 'div', 'div', 'div', 'span'].map((tag, i) => ({
    host: i,
    parent: i ? i - 1 : undefined,
    spec: { recorded: '區塊', tag, rect: i === 4 ? { ...rect, width: 40 } : { ...rect, x: i / 4 }, guides: [] },
  }))
  const frame = { width: 100, height: 20, nodes, hits: [[0, 0, 40, 20, 4]] }
  for (const [current, index] of [[1, 0], [2, 1], [3, 2]]) {
    const { ancestor } = createRecordedLayers(frame, nodes[current].spec).point({ x: 0, y: 0, nearest: true })
    assert.deepEqual([ancestor.tag, ancestor.index, ancestor.count], ['div', index, 3])
  }
})

test('備註必須指名元素，不收座標、按鍵或空白文字', () => {
  const noted = (note) => ({ ...sample, nodes: { ...sample.nodes, item: { ...sample.nodes.item, notes: [note] } } })
  checkFlow(noted({ text: '送出前先核對', target: button('修改') }))
  checkFlow(noted({ text: '依原因顯示：\n- 離線\n- 額度用完，見[說明](https://example.com/quota)', target: button('修改') }))
  checkFlow(noted({ text: '只列自己的項目', target: { visibleText: '全部', scope: { heading: '清單' } } }))
  for (const note of [
    { text: ' ', target: button('修改') },
    { text: '看[規格](http://example.com)', target: button('修改') },
    { text: '看[規格](javascript:alert(1))', target: button('修改') },
    { text: '沒有元素' },
    { text: '手填座標', target: { x: 10, y: 20 } },
    { text: '多帶座標', target: button('修改'), x: 10 },
    { text: '按鍵', target: { key: 'Escape' } },
    { text: '兩種定位', target: { ...button('修改'), visibleText: '修改' } },
    { text: '範圍有誤', target: { visibleText: '全部', scope: {} } },
  ])
    assert.throws(() => checkFlow(noted(note)), /節點 item/, JSON.stringify(note))
  assert.throws(() => checkFlow({ ...sample, nodes: { ...sample.nodes, item: { ...sample.nodes.item, notes: [] } } }), /非空陣列/)
})
