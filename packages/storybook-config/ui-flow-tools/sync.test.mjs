import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { discover, serve, syncBuild } from './sync.mjs'

const entry = (id) => ({ id, type: 'story', tags: ['ui-flow'] })
const a = 'order--list'
const b = '商品--edit'
const render = async (id, dir) => {
  await mkdir(dir)
  await writeFile(join(dir, 'graph.json'), id)
}
async function fixture(t, ...ids) {
  const root = await mkdtemp(join(tmpdir(), 'ui-flow-'))
  t.after(() => rm(root, { force: true, recursive: true }))
  const index = (...ids) =>
    writeFile(
      join(root, 'index.json'),
      JSON.stringify({
        entries: Object.fromEntries(ids.map((id) => [id, entry(id)])),
      }),
    )
  await index(...ids)
  await writeFile(join(root, 'iframe.html'), 'v1')
  const out = (...args) => join(root, 'ui-flow', ...args)
  const write = (fn = render) => syncBuild(root, '--write', fn)
  const check = () =>
    syncBuild(root, '--check', async (id, dir) => {
      assert.equal(await readFile(join(dir, 'graph.json'), 'utf8'), id)
    })
  return { root, index, out, write, check }
}

test('只重播有明確標記的 story，略過文件和其他元件', () => {
  assert.deepEqual(
    discover({
      entries: {
        [a]: entry(a),
        [b]: entry(b),
        doc: { ...entry('doc'), type: 'docs' },
        other: { ...entry('other'), tags: ['test'] },
      },
    }),
    [a, b],
  )
  for (const id of ['../a--b', '/a--b', '%2e%2e--a', 'a--b\\c', '']) {
    assert.throws(() => discover({ entries: { [id]: entry(id) } }), /story id/)
  }
  assert.throws(() => discover({ entries: { [a]: entry(b) } }), /story id/)
})

test('首次建置缺少標記不會誤報成功', async (t) => {
  const { write } = await fixture(t)
  await assert.rejects(write(), /未找到/)
})

test('增刪整則 story 會連帶清理產物，唯讀檢查不替使用者更新', async (t) => {
  const { index, out, write, check } = await fixture(t, a)
  await write()
  await check()
  await index(b, a)
  await assert.rejects(check(), /清單已改變/)
  assert.deepEqual(await readdir(out()), ['flows.json', a].sort())
  await write()
  await check()
  await index(b)
  await write()
  assert.deepEqual(await readdir(out()), ['flows.json', b].sort())
  await index()
  await write()
  await check()
  assert.deepEqual(await readdir(out()), ['flows.json'])
})

test('後續流程失敗或來源在取景期間變更時，不發布前面已取好的部分', async (t) => {
  const { index, out, write, check } = await fixture(t, a, b)
  await write()
  await assert.rejects(
    write(async (id, dir) => {
      if (id === b) throw Error('失效的觸發點')
      await render('changed', dir)
    }),
    /失效/,
  )
  await check()
  await assert.rejects(
    write(async (id, dir) => {
      await render('changed', dir)
      await index(a)
    }),
    /來源或輸出/,
  )
  assert.equal(await readFile(out(a, 'graph.json'), 'utf8'), a)
})

test('不刪除未知檔、不跟隨連結，不覆蓋其他人變更的檔案', async (t) => {
  const { index, out, write, check } = await fixture(t, a)
  await write()
  await index(b)
  await writeFile(out(a, 'note.txt'), '私有附註')
  await assert.rejects(write(), /非取景檔/)
  assert.equal(await readFile(out(a, 'note.txt'), 'utf8'), '私有附註')
  await rm(out(a, 'note.txt'))
  await symlink(out(a, 'graph.json'), out(a, 'test.png'))
  await assert.rejects(write(), /非取景檔/)
  await rm(out(a, 'test.png'))
  await writeFile(out(a, 'graph.json'), 'edited')
  await assert.rejects(check(), /已變更/)
  await assert.rejects(write(), /已變更/)
  assert.equal(await readFile(out(a, 'graph.json'), 'utf8'), 'edited')
})

test('拒絕同時取景與途中換版，舊站不變，釋放後仍能繼續', async (t) => {
  const { root, write, check } = await fixture(t, a)
  await write()
  await assert.rejects(
    write(async (id, dir) => {
      await assert.rejects(write(), { code: 'EEXIST', message: /另一次取景還在進行/ })
      await writeFile(join(root, 'iframe.html'), 'v2')
      await render('changed', dir)
    }),
    /來源或輸出/,
  )
  await check()
  await write()
})

test('不攔截時，瀏覽器自己取消的讀取不算失敗，斷線才算', async () => {
  const { localPage } = await import('./local-storybook.mjs')
  const events = {}
  const errors = []
  const context = { routeWebSocket: () => {}, on: (name, fn) => (events[name] = fn) }
  const page = { on: () => {}, context: () => context, isClosed: () => false }
  await localPage({ newPage: async () => page }, 'http://localhost/iframe.html?id=a--b', { cached: true }, errors)
  const failed = (errorText) =>
    events.requestfailed({ url: () => 'http://localhost/a.js', failure: () => ({ errorText }) })
  failed('net::ERR_ABORTED')
  assert.deepEqual(errors, [])
  failed('net::ERR_CONNECTION_RESET')
  assert.deepEqual(errors, ['無法讀取本機資源 /a.js，net::ERR_CONNECTION_RESET'])
})

test('頁面離開時釋放回應的競爭不能蓋掉 Storybook 顯示的錯誤', async () => {
  const { waitForStory, localPage } = await import('./local-storybook.mjs')
  let handle
  const errors = []
  const context = {
    route: (_, fn) => {
      handle = fn
    },
    routeWebSocket: () => {},
  }
  const page = await localPage(
    {
      newPage: async () => ({
        on: () => {},
        context: () => context,
        isClosed: () => false,
        locator: () => ({ waitFor: () => {} }),
        evaluate: () => 'Missing prototype',
      }),
    },
    'http://localhost/iframe.html?id=a--b',
    {},
    errors,
  )
  await assert.rejects(waitForStory(page, '[data-ready]', 1), /Missing prototype/)
  // 照 Playwright 真正丟出的樣子。它沒有替這種錯誤取名，name 是 Error。
  const closed = 'Target page, context or browser has been closed'
  const release = async (message) =>
    handle({
      request: () => ({ url: () => 'http://localhost/preload.js', method: () => 'GET' }),
      fetch: async () => ({
        ok: () => true,
        dispose: async () => {
          throw new Error(message)
        },
      }),
      fulfill: async () => {},
    })
  await release('apiResponse.dispose: ' + closed)
  assert.deepEqual(errors, [])
  await release('Protocol error')
  assert.deepEqual(errors, ['本機資源釋放失敗 /preload.js'])
  // 頁面關閉而放棄的讀取不算錯，逾時與 404 要留下紀錄。
  const read = async (fetch) => {
    errors.length = 0
    await handle({
      request: () => ({ url: () => 'http://localhost/a.js', method: () => 'GET', headers: () => ({}) }),
      fetch,
      abort: async () => {},
      fulfill: async () => {},
    })
    return errors.join()
  }
  const fail = (message) => async () => {
    throw new Error(message)
  }
  assert.equal(await read(fail('route.fetch: ' + closed)), '')
  // 關到一半：內容讀到了，交給頁面時已被 Playwright 丟掉，分頁還沒通知關了。
  const discarded = { ok: () => true, status: () => 200, dispose: async () => {} }
  const deliver = async (message) => {
    errors.length = 0
    await handle({
      request: () => ({ url: () => 'http://localhost/a.js', method: () => 'GET' }),
      fetch: async () => discarded,
      fulfill: fail(message),
      abort: async () => {},
    })
    return errors.join()
  }
  assert.equal(await deliver('route.fulfill: Fetch response has been disposed'), '')
  assert.match(await deliver('route.fulfill: Protocol error'), /無法讀取本機資源 \/a.js，route.fulfill: Protocol error/)
  assert.match(await read(fail('Timeout 15000ms exceeded')), /無法讀取本機資源 \/a.js，Timeout/)
  assert.match(
    await read(async () => ({ ok: () => false, status: () => 404, dispose: async () => {} })),
    /本機資源讀取失敗 404/,
  )
})

test('整站清單核對縮圖，保留變更檔，移除 story 才回收其產物', async (t) => {
  const { write, check, out, index } = await fixture(t, a)
  const name = 'list.thumb.webp'
  await write(async (id, dir) => {
    await render(id, dir)
    await writeFile(join(dir, name), 'thumb')
  })
  await check()
  const files = JSON.parse(await readFile(out('flows.json'))).files
  assert.ok(files.some(([path]) => path === a + '/' + name))
  await writeFile(out(a, name), 'edited')
  await assert.rejects(check(), /已變更/)
  await assert.rejects(write(), /已變更/)
  assert.equal(await readFile(out(a, name), 'utf8'), 'edited')
  await writeFile(out(a, name), 'thumb')
  await writeFile(out(a, 'logo.thumb.webp'), 'unrelated')
  await assert.rejects(write(), /已變更/)
  await rm(out(a, 'logo.thumb.webp'))
  await index(b)
  await write()
  await check()
  assert.deepEqual(await readdir(out()), ['flows.json', b].sort())
})

test('頁面取消請求時，本機站台繼續服務其他畫面', async (t) => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'ui-flow-serve-')))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(join(root, 'a.js'), 'ok')
  const server = await serve(root)
  t.after(() => server.close())
  // 回應在讀檔期間關閉，pipeline 會同步丟出錯誤。
  server.prependListener('request', (req, res) => req.headers['x-cancel'] && res.destroy())
  const url = 'http://127.0.0.1:' + server.address().port + '/a.js'
  await assert.rejects(fetch(url, { headers: { 'x-cancel': '1' } }))
  await new Promise((done) => setTimeout(done, 50))
  assert.equal(await (await fetch(url)).text(), 'ok')
  assert.equal((await fetch(url + 'x')).status, 404)
})
