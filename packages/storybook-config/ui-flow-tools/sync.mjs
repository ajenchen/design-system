// Consume a *built*, local Storybook. Only an explicit CSF tag opts a story
// into replay. Never walk unmarked product buttons looking for destinations.
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream, realpathSync } from 'node:fs'
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, rmdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { isDeepStrictEqual } from 'node:util'
import { checkFlow } from './check-flow.mjs'
import { localPage, waitForStory } from './local-storybook.mjs'
import { capture, syncShots } from './shots.mjs'

const json = (value) => JSON.stringify(value, null, 2) + '\n'
const digest = (data) => createHash('sha256').update(data).digest('hex')
const storyId = /^[\p{L}\p{N}_-]+--[\p{L}\p{N}_-]+$/u

export function discover(index) {
  if (!index?.entries || Array.isArray(index.entries) || typeof index.entries !== 'object')
    throw Error('缺少 Storybook index.json 的 entries')
  const result = []
  for (const [key, entry] of Object.entries(index.entries)) {
    if (entry.type !== 'story' || !Array.isArray(entry.tags) || !entry.tags.includes('ui-flow')) continue
    if (key !== entry.id || !storyId.test(key)) throw Error('無效的流程 story id ' + key)
    result.push(key)
  }
  return result.sort()
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}
async function serve(root) {
  const server = createServer(async (req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
      const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
      const file = await realpath(resolve(root, '.' + path))
      if (!file.startsWith(root + sep) || !(await lstat(file)).isFile()) throw Error()
      res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' })
      if (req.method === 'HEAD') return res.end()
      pipeline(createReadStream(file), res, () => {})
    } catch {
      res.writeHead(404).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server
}

async function definition(browser, origin, story) {
  const errors = []
  const page = await localPage(browser, origin, {}, errors)
  try {
    await page.addInitScript(() => {
      window.__ufReadGraph = true
    })
    await page.goto(origin.href, { waitUntil: 'domcontentloaded' })
    const marker = await waitForStory(page, '[data-uf-definition]', 15000)
    const data = await marker.textContent()
    if (errors.length) throw Error(errors.join('\n'))
    const { id, graph } = JSON.parse(data)
    if (id !== story) throw Error('流程與 story id 不符')
    return graph
  } finally {
    await page.close()
  }
}

// The output is a dedicated directory, never a source tree. Refuse to
// discard edits, unexpected files or links, including during a concurrent run.
async function inventory(folder) {
  const files = []
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (entry.isFile() && entry.name === 'flows.json') continue
    if (!storyId.test(entry.name) || !entry.isDirectory()) throw Error('非流程目錄 ' + entry.name)
    const dir = join(folder, entry.name)
    const list = await readdir(dir, { withFileTypes: true })
    if (!list.length) throw Error('空的流程目錄 ' + entry.name)
    for (const file of list) {
      if (
        !file.isFile() ||
        !/^(?:graph\.json|flow\.mmd|anchors\.json|[a-z][a-z0-9-]*\.(?:spec\.bin|png|thumb\.webp))$/.test(
          file.name,
        )
      )
        throw Error('非取景檔 ' + file.name)
      files.push([entry.name + '/' + file.name, digest(await readFile(join(dir, file.name)))])
    }
  }
  return files.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
}

async function previous(folder) {
  const info = await lstat(folder).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!info) return null
  if (!info.isDirectory()) throw Error('ui-flow 必須是獨立目錄')
  const files = await inventory(folder)
  const manifest = JSON.parse(await readFile(join(folder, 'flows.json'), 'utf8'))
  if (manifest.version !== 1 || !isDeepStrictEqual(files, manifest.files))
    throw Error('ui-flow 輸出缺漏或已變更，請從乾淨的 Storybook 建置重新產生')
  return files
}

// Publish once after all stories pass. The backup stays available if the
// filesystem itself prevents a rollback.
export async function syncBuild(root, mode, render) {
  if (mode !== '--check' && mode !== '--write') throw Error('請指定 --check 或 --write')
  const index = () => readFile(join(root, 'index.json'), 'utf8')
  const shell = () => readFile(join(root, 'iframe.html'), 'utf8')
  const initial = await index()
  const iframe = await shell()
  const stories = discover(JSON.parse(initial))
  const target = join(root, 'ui-flow')
  const before = await previous(target)
  const writing = mode === '--write'
  if (!stories.length && !before) throw Error('未找到標記 ui-flow 的 story，請檢查 CSF 的 tags')
  if (
    !writing &&
    (!before || !isDeepStrictEqual(stories, [...new Set(before.map(([path]) => path.split('/')[0]))].sort()))
  )
    throw Error('流程清單已改變，請重新建置')
  const stage = writing ? join(root, '.ui-flow-write') : null
  // Never take over an in-progress writer or an interrupted rollback.
  if (stage) await mkdir(stage)
  const out = writing ? join(stage, 'next') : target
  try {
    if (writing) await mkdir(out)
    for (const story of stories) {
      const dest = join(out, story)
      await render(story, dest, mode)
    }
    const files = writing ? await inventory(out) : before
    if (writing) await writeFile(join(out, 'flows.json'), json({ version: 1, files }))
    if (
      (await index()) !== initial ||
      (await shell()) !== iframe ||
      !isDeepStrictEqual(await previous(target), before)
    )
      throw Error('取景期間來源或輸出已改變，請重新建置')
    if (!writing || isDeepStrictEqual(files, before)) return
    const backup = join(stage, 'previous')
    if (before) await rename(target, backup)
    try {
      if (before && !isDeepStrictEqual(await previous(backup), before)) throw Error('原有輸出已改變')
      await rename(out, target)
    } catch (error) {
      if (before)
        await rename(backup, target).catch(() => {
          throw Error('無法恢復，原有交付保留在 ' + backup, { cause: error })
        })
      throw error
    }
    if (before) await rm(backup, { recursive: true })
  } finally {
    if (stage) {
      await rm(out, { recursive: true, force: true })
      if (!(await readdir(stage)).length) await rmdir(stage)
    }
  }
}

async function main([dir, mode, extra]) {
  if (!dir || extra !== undefined || !['--write', '--check'].includes(mode))
    throw Error('node sync.mjs storybook-static --write 或 --check')
  const root = await realpath(dir)
  const server = await serve(root)
  let browser
  try {
    await syncBuild(root, mode, async (story, dest) => {
      const { chromium } = createRequire(resolve('package.json'))('playwright')
      browser ??= await chromium.launch({ args: ['--disable-partial-raster'] })
      const origin = new URL('http://127.0.0.1:' + server.address().port + '/iframe.html?viewMode=story')
      origin.searchParams.set('id', story)
      console.log(story)
      const graph = await definition(browser, origin, story)
      const diagram = checkFlow(graph) + '\n'
      await syncShots({ graph, story, dest, mode }, (id, outgoing, record) =>
        capture(browser, origin, graph, id, outgoing, record, true),
      )
      for (const [name, data] of [
        ['graph.json', json(graph)],
        ['flow.mmd', diagram],
      ]) {
        const file = join(dest, name)
        if (mode === '--write') await writeFile(file, data)
        else if ((await readFile(file, 'utf8')) !== data) throw Error(story + ' 的 ' + name + ' 已過期')
      }
    })
  } finally {
    server.close()
    await browser?.close()
  }
}

if (import.meta.main ?? (process.argv[1] && import.meta.filename === realpathSync(process.argv[1]))) {
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    console.error('流程同步失敗，' + error.message)
    process.exitCode = 1
  }
}
