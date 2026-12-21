import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { checkFlow } from './check-flow.mjs'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { chromium } = createRequire(resolve('package.json'))('playwright')
const [, , input, file] = process.argv
assert.ok(input && file, 'node check-canvas.mjs <本機 iframe.html 含 id> <graph.json>')
const url = new URL(input)
const id = url.searchParams.get('id')
assert.ok(
  ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) &&
    ['http:', 'https:'].includes(url.protocol) &&
    id &&
    url.pathname.endsWith('/iframe.html'),
)
url.searchParams.delete('args')
url.searchParams.set('viewMode', 'story')
const graph = JSON.parse(await readFile(file, 'utf8'))
checkFlow(graph)
const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 935 }, locale: 'zh-TW' })
  const p = await context.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => errors.push(e.message))
  await context.route('**/*', (r) =>
    new URL(r.request().url()).origin === url.origin && ['GET', 'HEAD'].includes(r.request().method())
      ? r.continue()
      : r.abort(),
  )
  await p.goto(url.href)

  await p
    .locator('[data-step="' + graph.start + '"]')
    .first()
    .waitFor()
  const data = await p.evaluate(
    async (id) => await (await fetch('./ui-flow/' + id + '/anchors.json')).json(),
    id,
  )
  const get = (name) => p.getByRole('button', { name, exact: true })
  await get('返回線').click()
  const tasks = graph.journeys.filter((j) => !j.branchOf)
  for (const width of [1440, 1180, 980, 860, 768, 390, 320]) {
    await p.setViewportSize({ width, height: width < 600 ? 844 : 935 })
    for (const t of tasks) {
      await p.getByRole('navigation').getByRole('button', { name: t.title, exact: true }).click()
      await p.waitForTimeout(105)
      if (
        (await p
          .getByRole('navigation')
          .getByRole('button', { name: t.title, exact: true })
          .getAttribute('aria-pressed')) !== 'true'
      )
        errors.push(width + ' selection ' + t.id)
    }
    const out = await p.evaluate(async (data) => {
      const issues = []
      const doc = document.documentElement
      if (doc.scrollWidth > doc.clientWidth + 1 || doc.scrollHeight > doc.clientHeight + 1)
        issues.push('body overflow')
      const frames = new Set(),
        edges = new Set()
      let worst = 0
      for (const task of document.querySelectorAll('[data-task]')) {
        const img = (id) => task.querySelector('[data-step="' + id + '"] img')
        const labels = []
        for (const n of task.querySelectorAll('[data-step]')) {
          frames.add(n.dataset.step)
          const a = n.querySelector('a')
          if (new URL(a.href).searchParams.get('args') !== 'node:' + n.dataset.step)
            issues.push(n.dataset.step + ' deep link')
          const node = n.querySelector('img')
          await node.decode()
          if (node.naturalWidth !== data.width || node.naturalHeight !== data.height) issues.push(node.src)
        }
        for (const b of task.querySelectorAll('.uf-action')) {
          const a = b.getBoundingClientRect()
          for (const [n, r] of labels)
            if (
              Math.min(a.right, r.right) - Math.max(a.left, r.left) > 1 &&
              Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 1
            )
              issues.push(n + ' overlaps ' + b.dataset.route)
          labels.push([b.dataset.route, a])
        }
        for (const path of task.querySelectorAll('[data-wire]')) {
          const e = data.edges.find(
            (e) => e.from + '-' + e.to === path.dataset.wire && e.action === path.dataset.label,
          )
          edges.add(JSON.stringify([e.from, e.to, e.action]))
          const a = path.getPointAtLength(0).matrixTransform(path.getScreenCTM())
          const b = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM())
          const r = img(e.from).getBoundingClientRect(),
            d = img(e.to).getBoundingClientRect()
          if (!e.key) {
            const dx = a.x - r.x - ((e.x + e.width / 2) * r.width) / data.width
            const dy = a.y - r.y - ((e.y + e.height / 2) * r.height) / data.height
            worst = Math.max(worst, Math.hypot(dx, dy))
          } else if (a.y >= r.y) issues.push('fake key anchor')
          if (Math.max(d.x - b.x, d.y - b.y, b.x - d.right, b.y - d.bottom) > 4) issues.push('missed ' + e.to)
        }
      }
      return { issues, worst, frames: frames.size, edges: edges.size }
    }, data)
    console.log(width, out)
    assert.equal(out.frames, Object.keys(graph.nodes).length)
    assert.equal(out.edges, Object.keys(graph.nodes).length - 1 + graph.links.length)
    assert.ok(out.worst < 0.2)
    errors.push(...out.issues.map((t) => width + ' ' + t))
  }

  assert.deepEqual(errors, [])
  console.log('PASS')
} finally {
  await browser.close()
}
