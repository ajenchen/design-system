import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs, { mkdtemp, readFile, readdir, rm, stat, symlink, unlink, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import { capture, syncShots } from './shots.mjs'

function flow(next = 'edit') {
  return {
    title: '管理訂單',
    start: 'list',
    nodes: {
      list: { title: '訂單', detail: '顯示全部訂單' },
      ...(next && {
        [next]: {
          title: '調整數量',
          detail: '儲存後更新訂單',
          from: 'list',
          action: '修改',
          trigger: { role: 'button', name: '修改' },
        },
      }),
    },
    journeys: [{ id: 'manage', title: '訂單管理', goal: '檢視訂單', path: next ? ['list', next] : ['list'] }],
    links: next ? [{ from: next, to: 'list', action: '取消', trigger: { key: 'Escape' } }] : [],
  }
}

const replay =
  (revision = 1) =>
  (id, outgoing, record) => {
    const rect = { x: 1.25, y: 2.5, width: 80, height: 32 }
    return {
      bytes: Buffer.from(id + revision),
      anchors: outgoing.map(({ from, to, action, trigger }) => ({
        from,
        to,
        action,
        ...(trigger.key ? { key: trigger.key } : rect),
      })),
      spec: record && {
        hits: [[1.25, 2.5, 81.25, 34.5, 0]],
        nodes: [{ host: 0, spec: { rect, recorded: '按鈕', guides: [], computed: { opacity: revision } } }],
      },
    }
  }

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'ui-flow-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dest = join(root, 'orders--manage')
  const file = (name) => join(dest, name)
  const sync =
    (mode) =>
    (graph = flow(), capture = replay(), options = {}) =>
      syncShots({ graph, story: 'orders--manage', dest, mode, ...options }, capture)
  async function snapshot() {
    const result = {}
    for (const name of await readdir(dest)) {
      const { ino, mtimeNs } = await stat(file(name), { bigint: true })
      result[name] = { ino, mtimeNs, bytes: await readFile(file(name)) }
    }
    return result
  }
  return { dest, file, snapshot, write: sync('--write'), check: sync('--check') }
}

test('新增、改名、移除和重跑只更新屬於流程的檔案，維持座標精度與操作順序', async (t) => {
  const { dest, file, snapshot, write, check } = await fixture(t)
  await assert.rejects(check(), /缺少 anchors/)
  await assert.rejects(stat(dest), { code: 'ENOENT' })
  await write(flow(null))
  await writeFile(file('logo.png'), 'logo')
  await writeFile(file('README.md'), 'notes')
  const initial = await snapshot()
  await write()
  const first = await snapshot()
  assert.deepEqual(first['list.png'], initial['list.png'])
  const anchors = JSON.parse(first['anchors.json'].bytes)
  assert.deepEqual(
    anchors.edges.map(({ x, key }) => x ?? key),
    [1.25, 'Escape'],
  )
  assert.deepEqual(Object.keys(anchors.specs), ['list', 'edit'])
  await check()
  await write()
  assert.deepEqual(await snapshot(), first)
  await write(flow('old-list'), replay(2))
  await check(flow('old-list'), replay(2))
  assert.equal((await readFile(file('old-list.png'))).toString(), 'old-list2')
  const names = await readdir(dest)
  assert.ok(!names.some((name) => name.startsWith('edit.')))
  await write(flow(null))
  assert.deepEqual(Object.keys(await snapshot()), Object.keys(initial))
  assert.deepEqual((await snapshot())['logo.png'], initial['logo.png'])
  assert.deepEqual((await snapshot())['README.md'], initial['README.md'])
})

test('唯讀檢查拒絕多餘、遺失、內容漂移及未記在清單內的舊取景', async (t) => {
  const { file, snapshot, write, check } = await fixture(t)
  await write()
  const before = await snapshot()
  await assert.rejects(check(flow(null)), /多餘.*edit.png/)
  await assert.rejects(check(flow('modify')), /缺少.*modify.spec.bin/)
  await assert.rejects(check(flow(), replay(2)), /畫面已改變/)
  await assert.rejects(
    check(flow(), (...args) => {
      const result = replay()(...args)
      result.spec.nodes[0].spec.computed.opacity = 0.75
      return result
    }),
    /畫面規格或命中位置已改變/,
  )
  assert.deepEqual(await snapshot(), before)
  await unlink(file('edit.png'))
  await assert.rejects(check(), /缺少.*edit.png/)
  await writeFile(file('edit.spec.bin'), 'broken')
  await write()
  await check()
  const repaired = await snapshot()
  await write(flow(null))
  for (const name of ['edit.png', 'edit.spec.bin']) await writeFile(file(name), repaired[name].bytes)
  const orphan = await snapshot()
  await assert.rejects(check(flow(null)), /多餘.*edit.spec.bin/)
  assert.deepEqual(await snapshot(), orphan)
  await write(flow(null))
  assert.ok(!Object.hasOwn(await snapshot(), 'edit.spec.bin'))
})

test('雜湊對交付檔、語意對重播，不因壓縮器不同而重寫', async (t) => {
  const { file, snapshot, write, check } = await fixture(t)
  await write()
  const data = gunzipSync(await readFile(file('edit.spec.bin')))
  const bytes = gzipSync(data, { level: 0 })
  await writeFile(file('edit.spec.bin'), bytes)
  await assert.rejects(check(), /雜湊不符/)
  const manifest = JSON.parse(await readFile(file('anchors.json')))
  manifest.specs.edit = createHash('sha256').update(bytes).digest('hex')
  await writeFile(file('anchors.json'), JSON.stringify(manifest, null, 2) + '\n')
  const before = await snapshot()
  await check()
  await write()
  assert.deepEqual(await snapshot(), before)
})

test('相容舊清單，不能藉刪除 specs 略過檢查', async (t) => {
  const { file, write, check } = await fixture(t)
  await write()
  const manifest = JSON.parse(await readFile(file('anchors.json')))
  delete manifest.specs
  delete manifest.images
  await writeFile(file('anchors.json'), JSON.stringify(manifest))
  await assert.rejects(check(), /多餘.*spec.bin/)
  for (const id of ['list', 'edit']) await unlink(file(id + '.spec.bin'))
  await check()
  await write(flow(null))
  await assert.rejects(stat(file('edit.png')), { code: 'ENOENT' })
  await check(flow(null))
})

test('空白或無節點代號的清單不能認領同名 PNG', async (t) => {
  const { dest, file, write, snapshot } = await fixture(t)
  await fs.mkdir(dest)
  await writeFile(file('list.png'), 'unrelated')
  for (const manifest of [{}, { width: 1440, height: 900, edges: [] }]) {
    await writeFile(file('anchors.json'), JSON.stringify(manifest))
    const before = await snapshot()
    await assert.rejects(write(flow(null)), /空目錄/)
    assert.deepEqual(await snapshot(), before)
  }
})

test('不同 story 目錄可唯讀核對舊取景，禁止覆寫或刪除', async (t) => {
  const { file, write, check, snapshot } = await fixture(t)
  await write()
  const manifest = JSON.parse(await readFile(file('anchors.json')))
  delete manifest.specs
  delete manifest.images
  await writeFile(file('anchors.json'), JSON.stringify(manifest))
  for (const id of ['list', 'edit']) await unlink(file(id + '.spec.bin'))
  const before = await snapshot()
  const other = { story: 'invoices--manage' }
  await check(flow(), replay(), other)
  await assert.rejects(write(flow(null), replay(2), other), /空目錄/)
  assert.deepEqual(await snapshot(), before)
})

test('節點重播、命中索引或連線失敗時整批不動', async (t) => {
  const { snapshot, write } = await fixture(t)
  await write()
  const before = await snapshot()
  for (const mutate of [
    () => {
      throw Error('無法重播')
    },
    ({ spec }) => {
      spec.hits[0][4] = 7
    },
    ({ spec }) => {
      spec.nodes[0].parent = 0
    },
    ({ spec }) => {
      spec.nodes[0].spec.guides.push({ side: 'left' })
    },
    ({ anchors }) => {
      anchors.length = 0
    },
  ]) {
    await assert.rejects(
      write(flow('modify'), (...args) => {
        const result = replay(2)(...args)
        if (args[0] === 'modify') mutate(result)
        return result
      }),
      /modify/,
    )
    assert.deepEqual(await snapshot(), before)
  }
})

test('輸出檔被同時編輯時不覆蓋，也不跟隨連結或未驗證的路徑', async (t) => {
  const { file, write } = await fixture(t)
  await write()
  await assert.rejects(
    write(flow(), async (...args) => {
      await writeFile(file('list.png'), 'edited')
      return replay(2)(...args)
    }),
    /取景期間/,
  )
  assert.equal(await readFile(file('list.png'), 'utf8'), 'edited')
  await unlink(file('edit.png'))
  await symlink(file('list.png'), file('edit.png'))
  await assert.rejects(write(), /一般檔案/)
  await writeFile(file('anchors.json'), JSON.stringify({ specs: { '../foreign': 'fake' } }))
  await assert.rejects(write(), /無效的節點/)
  assert.equal(await readFile(file('list.png'), 'utf8'), 'edited')
})

const withThumb =
  (revision = 1) =>
  (...args) => ({
    ...replay(revision)(...args),
    thumb: Buffer.from('thumbnail-' + args[0] + revision),
  })

test('舊清單可核對，寫入時補齊縮圖，改名只移除同一批次列出的舊縮圖', async (t) => {
  const { write, check, snapshot, file } = await fixture(t)
  await write()
  await check(flow(), withThumb())
  const original = await snapshot()
  await writeFile(file('other.thumb.webp'), 'unrelated')
  await write(flow(), withThumb())
  const first = await snapshot()
  assert.deepEqual(first['list.png'], original['list.png'])
  const manifest = JSON.parse(first['anchors.json'].bytes)
  assert.deepEqual(Object.keys(manifest.thumbs), Object.keys(manifest.images))
  for (const [id, hash] of Object.entries(manifest.thumbs))
    assert.equal(
      hash,
      createHash('sha256')
        .update(first[id + '.thumb.webp'].bytes)
        .digest('hex'),
    )
  await check(flow(), withThumb())
  await write(flow(), withThumb())
  assert.deepEqual(await snapshot(), first)
  await assert.rejects(
    check(flow(), (...args) => ({ ...replay()(...args), thumb: Buffer.from('changed') })),
    /縮圖已改變/,
  )
  await assert.rejects(write(), /缺少縮圖/)
  await write(flow('modify'), withThumb(2))
  const updated = await snapshot()
  assert.ok(!updated['edit.thumb.webp'])
  assert.equal(updated['modify.thumb.webp'].bytes.toString(), 'thumbnail-modify2')
  assert.deepEqual(updated['other.thumb.webp'], first['other.thumb.webp'])
  await check(flow('modify'), withThumb(2))
})

test('拒絕未列出的同名縮圖、竄改過的縮圖和連結，缺檔可用正式取景修復', async (t) => {
  const { write, check, file, snapshot } = await fixture(t)
  await write()
  const thumb = file('edit.thumb.webp')
  await writeFile(thumb, 'manual')
  const initial = await snapshot()
  await assert.rejects(write(flow(), withThumb()), /無法確認/)
  await assert.rejects(check(), /無法確認/)
  assert.deepEqual(await snapshot(), initial)
  await unlink(thumb)
  await write(flow(), withThumb())
  await unlink(thumb)
  await assert.rejects(check(flow(), withThumb()), /缺少.*edit.thumb.webp/)
  await symlink(file('list.png'), thumb)
  await assert.rejects(write(flow(), withThumb()), /一般檔案/)
  await unlink(thumb)
  await write(flow(), withThumb())
  await check(flow(), withThumb())
  await writeFile(thumb, 'manual')
  await assert.rejects(check(flow(), withThumb()), /雜湊不符/)
  await assert.rejects(write(flow(null), withThumb()), /雜湊不符/)
  assert.equal(await readFile(thumb, 'utf8'), 'manual')
})

test('不接受不完整的縮圖集合或試圖藉由縮圖認領未列出的 PNG', async (t) => {
  const { write, snapshot, file } = await fixture(t)
  await write()
  const first = await snapshot()
  await assert.rejects(
    write(flow(), (...args) => (args[0] === 'list' ? withThumb() : replay())(...args)),
    /縮圖不完整/,
  )
  assert.deepEqual(await snapshot(), first)
  const manifest = JSON.parse(first['anchors.json'].bytes)
  await writeFile(file('logo.png'), 'manual')
  await writeFile(
    file('anchors.json'),
    JSON.stringify({ ...manifest, thumbs: { ...manifest.images, logo: '0'.repeat(64) } }),
  )
  await assert.rejects(write(flow(), withThumb()), /無法確認/)
  assert.equal(await readFile(file('logo.png'), 'utf8'), 'manual')
})

test('發布中途失敗時回復整批原有內容', async (t) => {
  const { file, snapshot, write, check } = await fixture(t)
  await write(flow(), withThumb())
  const before = await snapshot()
  const rename = fs.rename
  const fault = t.mock.method(fs, 'rename', (from, to) => {
    if (to === file('anchors.json')) throw Error('無法寫入清單')
    return rename(from, to)
  })
  syncBuiltinESMExports()
  try {
    await assert.rejects(write(flow('old-list'), withThumb(2)), /無法寫入清單/)
  } finally {
    fault.mock.restore()
    syncBuiltinESMExports()
  }
  await check(flow(), withThumb())
  const after = await snapshot()
  assert.deepEqual(Object.keys(after), Object.keys(before))
  for (const name in after) assert.deepEqual(after[name].bytes, before[name].bytes)
})

test('取景中流程資料改變就中止，直接取景會保留另存的流程說明', async (t) => {
  const { file, write, snapshot } = await fixture(t)
  await write()
  const source = file('graph.json')
  await writeFile(source, JSON.stringify(flow()))
  await writeFile(file('flow.mmd'), 'flowchart LR')
  const before = await snapshot()
  await write(flow(), replay(), { source })
  assert.deepEqual(await snapshot(), before)
  await assert.rejects(
    write(
      flow(),
      async (...args) => {
        await writeFile(source, JSON.stringify(flow('change')))
        return replay(2)(...args)
      },
      { source },
    ),
    /取景期間流程已變更/,
  )
  const after = await snapshot()
  delete before['graph.json']
  delete after['graph.json']
  assert.deepEqual(after, before)
})

test('取景核對執行中的 story、流程與操作，僅接受規格前後穩定的畫面', async () => {
  const graph = flow(null)
  const origin = 'http://localhost/iframe.html?id=orders--manage'
  const current = { graph, id: 'orders--manage', actions: ['list'] }
  const noop = () => {}
  async function take(definition, frames, strict = false) {
    const page = {
      context: () => ({ routeWebSocket: noop, route: noop }),
      on: noop,
      addInitScript: noop,
      clock: { setFixedTime: noop },
      goto: noop,
      close: noop,
      locator: () => ({
        waitFor: noop,
        first: () => ({ count: () => 0 }),
        boundingBox: () => ({ x: 0, y: 0, width: 20, height: 20 }),
      }),
      evaluate: (fn, encoded) => {
        if (fn.toString().includes('createImageBitmap')) return 'data:image/webp;base64,' + encoded
        if (fn.toString().includes('__ufDefinition')) return JSON.stringify(definition)
        if (fn.toString().includes('__ufCapture')) return JSON.stringify(replay()('list', [], true).spec)
      },
      screenshot: () => Buffer.from(frames.shift()),
    }
    return capture({ newPage: () => page }, origin, graph, 'list', [], true, strict)
  }
  const stable = await take(current, ['loading', 'ready', 'ready', 'ready'])
  assert.equal(stable.bytes.toString(), 'ready')
  assert.equal(stable.thumb.toString(), 'ready')
  assert.equal((await take(undefined, ['legacy', 'legacy'])).bytes.toString(), 'legacy')
  await assert.rejects(take(undefined, [], true), /缺少流程定義/)
  assert.equal((await take(current, ['ready', 'ready'], true)).bytes.toString(), 'ready')
  await assert.rejects(take(current, ['1', '2', '3', '4', '5', '6']), /持續改變/)
  await assert.rejects(take({ ...current, graph: flow('edit') }), /取景來源不同/)
  await assert.rejects(take({ ...current, id: 'other' }), /取景來源不同/)
  await assert.rejects(take({ ...current, actions: [] }), /重播操作/)
  await assert.rejects(take({ ...current, actions: ['list', 'edit'] }), /重播操作/)
})

test('留著通知的畫面，一就緒先停住長的計時，等捲軸收完再全部停住；一直顯示的捲軸不擋取景', async () => {
  const graph = flow(null)
  graph.nodes.list.keepToast = true
  const definition = { graph, id: 'orders--manage', actions: ['list'] }
  const noop = () => {}
  async function take(bar) {
    const order = []
    const page = {
      context: () => ({ routeWebSocket: noop, route: noop }),
      on: noop,
      addInitScript: noop,
      clock: { setFixedTime: noop },
      goto: noop,
      close: noop,
      locator: () => ({
        waitFor: noop,
        first: () => ({ count: () => 1, isVisible: () => true }),
        boundingBox: () => ({ x: 0, y: 0, width: 20, height: 20 }),
      }),
      waitForFunction: async (fn) => {
        if (!fn.toString().includes('data-orientation')) return
        order.push('等捲軸')
        await bar()
      },
      evaluate: (fn, encoded) => {
        if (fn.toString().includes('createImageBitmap')) return 'data:image/webp;base64,' + encoded
        if (fn.toString().includes('__ufDefinition')) return JSON.stringify(definition)
        if (fn.toString().includes('__ufCapture')) return JSON.stringify(replay()('list', [], true).spec)
        const hold = fn.toString().match(/__ufHold\?\.\((\d*)\)/)
        if (hold) order.push(hold[1] ? '停住 ' + hold[1] + ' 毫秒以上的計時' : '停住計時')
      },
      screenshot: () => Buffer.from('ready'),
    }
    await capture({ newPage: () => page }, 'http://localhost/iframe.html?id=orders--manage', graph, 'list', [], true)
    return order
  }
  const stays = () => Promise.reject(Object.assign(Error('還在'), { name: 'TimeoutError' }))
  for (const bar of [noop, stays]) assert.deepEqual(await take(bar), ['停住 2000 毫秒以上的計時', '等捲軸', '停住計時'])
  await assert.rejects(take(() => Promise.reject(Error('頁面關閉'))), /頁面關閉/)
})

test('延遲載入的內容讀完、放上畫面才拍；等的時候又開始讀新的就重新等', async (t) => {
  const graph = flow(null)
  const definition = { graph, id: 'orders--manage', actions: ['list'] }
  const noop = () => {}
  const order = []
  let serve
  const read = (name) =>
    serve({
      request: () => ({ url: () => 'http://localhost/assets/' + name, method: () => 'GET', headers: () => ({}) }),
      fetch: async () => {
        await new Promise((resolve) => setTimeout(resolve, 20))
        return { ok: () => true, status: () => 200, dispose: noop }
      },
      fulfill: async () => order.push('讀完 ' + name),
      abort: noop,
    })
  // 檔案到了之後，React 分段畫 3 格，再把畫好的內容壓 3 格才放上來。
  const work = {}
  const react = { callbackNode: work, timeoutHandle: -1 }
  let frames = 0
  const before = { document: globalThis.document, requestAnimationFrame: globalThis.requestAnimationFrame }
  t.after(() => Object.assign(globalThis, before))
  Object.assign(globalThis, {
    document: { fonts: { ready: Promise.resolve() }, getAnimations: () => [], querySelectorAll: () => [{ __reactContainer$flow: { stateNode: react } }] },
    requestAnimationFrame: (run) =>
      setImmediate(() => {
        frames++
        if (frames === 3) Object.assign(react, { callbackNode: null, timeoutHandle: 7 })
        if (frames === 6) {
          react.timeoutHandle = -1
          order.push('放上畫面')
        }
        run()
      }),
  })
  let still = 0
  const page = {
    context: () => ({ routeWebSocket: noop, route: (_, handler) => (serve = handler) }),
    on: noop,
    isClosed: () => false,
    addInitScript: noop,
    clock: { setFixedTime: noop },
    goto: () => void read('viewer.js'),
    close: noop,
    locator: () => ({
      waitFor: noop,
      first: () => ({ count: () => 0 }),
      boundingBox: () => ({ x: 0, y: 0, width: 20, height: 20 }),
    }),
    evaluate: async (fn, encoded) => {
      const code = fn.toString()
      if (code.includes('createImageBitmap')) return 'data:image/webp;base64,' + encoded
      if (code.includes('__ufDefinition')) return JSON.stringify(definition)
      if (!code.includes('getAnimations')) return
      // 內容放上畫面之後，它自己又要讀一個檔案。
      if (!still++) void read('chart.js')
      await fn()
    },
    screenshot: () => {
      order.push('拍')
      return Buffer.from('ready')
    },
  }
  await capture({ newPage: () => page }, 'http://localhost/iframe.html?id=orders--manage', graph, 'list', [], false, true)
  assert.equal(order[0], '讀完 viewer.js')
  assert.deepEqual(order.slice(1, 3).sort(), ['放上畫面', '讀完 chart.js'])
  assert.equal(order[3], '拍')
  assert.ok(still > 1, '等的時候開始讀新的檔案，卻沒有重新等')
})
