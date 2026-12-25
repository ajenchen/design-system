import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { environment, openBuild, pool, shotCache } from './shot-cache.mjs'
import { workers } from './shots.mjs'

async function site(t) {
  const root = await mkdtemp(join(tmpdir(), 'ui-flow-'))
  t.after(() => rm(root, { force: true, recursive: true }))
  await mkdir(join(root, 'assets'))
  const put = (files) =>
    Promise.all(Object.entries(files).map(([name, data]) => writeFile(join(root, name), data)))
  await put({
    'iframe.html': '<script src="./assets/iframe-AAAAAAAA.js"></script>',
    'index.json': '{}',
    'favicon.svg': '<svg/>',
    'assets/iframe-AAAAAAAA.js': 'import("./order-BBBBBBBB.js");import("./other-CCCCCCCC.js")',
    'assets/order-BBBBBBBB.js': 'import "./shared-DDDDDDDD.js";order()',
    'assets/other-CCCCCCCC.js': 'import "./shared-DDDDDDDD.js";other()',
    'assets/shared-DDDDDDDD.js': 'shared()',
    'assets/shared-EEEEEEEE.js': 'another()',
  })
  return { root, put, move: (from, to) => rename(join(root, from), join(root, to)) }
}
const loaded = [
  'iframe.html',
  'index.json',
  'favicon.svg',
  'assets/iframe-AAAAAAAA.js',
  'assets/order-BBBBBBBB.js',
  'assets/shared-DDDDDDDD.js',
]
const frame = { bytes: Buffer.from('png'), thumb: Buffer.from('webp'), anchors: [], spec: { hits: [] }, requested: loaded }

async function cached(t) {
  const { root, put, move } = await site(t)
  const folder = join(root, '..', 'cache-' + Math.random().toString(36).slice(2))
  t.after(() => rm(folder, { force: true, recursive: true }))
  const open = async (scope = 'tools') => shotCache(folder, await openBuild(root), scope)
  await (await open()).write('order--list', 'form', { graph: 1 }, frame)
  const read = async (context = { graph: 1 }, scope) => (await open(scope)).read('order--list', 'form', context)
  return { root, put, move, folder, read }
}

test('內容相同就沿用，別則 story 改變和它的檔名改變不影響', async (t) => {
  const { put, move, read } = await cached(t)
  const saved = await read()
  assert.deepEqual([saved.bytes, saved.thumb], [frame.bytes, frame.thumb])
  await move('assets/other-CCCCCCCC.js', 'assets/other-FFFFFFFF.js')
  await put({
    'assets/other-FFFFFFFF.js': 'import "./shared-DDDDDDDD.js";changed()',
    'assets/iframe-AAAAAAAA.js': 'import("./order-BBBBBBBB.js");import("./other-FFFFFFFF.js")',
    'index.json': '{"entries":{}}',
  })
  assert.ok(await read())
})

test('元件說明的列舉順序和中文檔名的雜湊不影響沿用，說明內容改變會重取', async (t) => {
  const { root, put, move } = await site(t)
  const docs = (...kinds) =>
    `shared();A.__docgenInfo={kind:{raw:'${kinds.map((k) => `"${k}"`).join(' | ')} }',value:[` + kinds.map((k) => `{value:'"${k}"'}`).join() + ']}};after()'
  const entry = (name) => 'import("./order-BBBBBBBB.js");import("./' + name + '")'
  await put({
    'assets/shared-DDDDDDDD.js': docs('sent', 'error'),
    'assets/總覽-CCCCCCCC.js': 'overview()',
    'assets/iframe-AAAAAAAA.js': entry('總覽-CCCCCCCC.js'),
  })
  const folder = join(root, 'cache')
  const open = async () => shotCache(folder, await openBuild(root), 'tools')
  await (await open()).write('order--list', 'form', {}, frame)
  const read = async () => (await open()).read('order--list', 'form', {})
  await move('assets/總覽-CCCCCCCC.js', 'assets/總覽-FFFFFFFF.js')
  await put({
    'assets/shared-DDDDDDDD.js': docs('error', 'sent'),
    'assets/iframe-AAAAAAAA.js': entry('總覽-FFFFFFFF.js'),
  })
  assert.ok(await read())
  await put({ 'assets/shared-DDDDDDDD.js': docs('error', 'sent').replace('after()', 'later()') })
  assert.equal(await read(), undefined)
  await put({ 'assets/shared-DDDDDDDD.js': docs('error', 'paused') })
  assert.equal(await read(), undefined)
})

test('載入過的內容、引用對象、流程、工具或靜態檔改變就重新取景', async (t) => {
  for (const files of [
    { 'assets/order-BBBBBBBB.js': 'import "./shared-DDDDDDDD.js";order(2)' },
    { 'assets/shared-DDDDDDDD.js': 'shared(2)' },
    // 兩個同名檔案都還在，只換了引用的對象。
    { 'assets/order-BBBBBBBB.js': 'import "./shared-EEEEEEEE.js";order()' },
    { 'favicon.svg': '<svg></svg>' },
    { 'iframe.html': '<base><script src="./assets/iframe-AAAAAAAA.js"></script>' },
  ]) {
    const { put, read } = await cached(t)
    await put(files)
    assert.equal(await read(), undefined, JSON.stringify(files))
  }
  const { read } = await cached(t)
  assert.equal(await read({ graph: 2 }), undefined)
  assert.equal(await read(undefined, 'new browser'), undefined)
})

test('改過或損毀的快取不採用', async (t) => {
  const { folder, read } = await cached(t)
  const file = join(folder, 'order--list', 'form.json')
  const entry = JSON.parse(await readFile(file, 'utf8'))
  entry.frame.bytes = Buffer.from('fake').toString('base64')
  await writeFile(file, JSON.stringify(entry))
  assert.equal(await read(), undefined)
  await writeFile(file, '{')
  assert.equal(await read(), undefined)
})

test('同時工作數有上限，失敗也會讓出位置', async () => {
  const take = pool(2)
  let active = 0
  let most = 0
  const results = await Promise.allSettled(
    Array.from({ length: 7 }, (_, i) =>
      take(async () => {
        most = Math.max(most, ++active)
        await new Promise((resolve) => setTimeout(resolve, 2))
        active--
        if (i % 3 === 0) throw Error('failed')
        return i
      }),
    ),
  )
  assert.equal(most, 2)
  assert.equal(results.filter((r) => r.status === 'rejected').length, 3)
  assert.equal(await take(() => 'free'), 'free')
  assert.equal(workers('3'), 3)
  for (const value of ['0', '-1', 'all', '1.5']) assert.throws(() => workers(value), /UI_FLOW_WORKERS/)
})

test('瀏覽器版本不同就不沿用，同一套環境得到同一個值', async (t) => {
  assert.equal(environment('147.0'), environment('147.0'))
  assert.notEqual(environment('147.0'), environment('148.0'))
  const { root } = await site(t)
  const folder = join(root, 'cache')
  const open = async (version) => shotCache(folder, await openBuild(root), environment(version))
  await (await open('147.0')).write('order--list', 'form', {}, frame)
  assert.ok(await (await open('147.0')).read('order--list', 'form', {}))
  assert.equal(await (await open('148.0')).read('order--list', 'form', {}), undefined)
})

test('別的程序寫到一半的暫存檔不採用也不覆寫', async (t) => {
  const { root } = await site(t)
  const folder = join(root, 'cache')
  const cache = shotCache(folder, await openBuild(root), 'tools')
  await mkdir(join(folder, 'order--list'), { recursive: true })
  const half = join(folder, 'order--list', 'form.json.1.tmp')
  await writeFile(half, '{"frame":')
  assert.equal(await cache.read('order--list', 'form', {}), undefined)
  await cache.write('order--list', 'form', {}, frame)
  assert.ok(await cache.read('order--list', 'form', {}))
  assert.equal(await readFile(half, 'utf8'), '{"frame":')
  assert.deepEqual((await readdir(join(folder, 'order--list'))).sort(), ['form.json', 'form.json.1.tmp'])
})
