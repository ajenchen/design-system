import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { checkFlow } from './check-flow.mjs'
import { localPage, storyUrl } from './local-storybook.mjs'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { chromium } = createRequire(resolve('package.json'))('playwright')
const [, , input, file] = process.argv
assert.ok(input && file, 'node check-canvas.mjs <本機 iframe.html 含 id> <graph.json>')
const url = storyUrl(input)
const id = url.searchParams.get('id')
url.searchParams.delete('args')
url.searchParams.set('viewMode', 'story')
const graph = JSON.parse(await readFile(file, 'utf8'))
checkFlow(graph)
const browser = await chromium.launch()
const errors = []
try {
  const p = await localPage(browser, url, { viewport: { width: 1440, height: 935 }, locale: 'zh-TW' }, errors)
  p.setDefaultTimeout(15000)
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
    await checkGeometry(width)
  }

  // Centering a destination can leave the previous task visible above
  // it. Wait for the scroll handler and then exercise Fit on that route.
  await p.setViewportSize({ width: 1440, height: 935 })
  await p.waitForFunction(() => document.querySelector('.uf-world').offsetWidth === 1440)
  for (const t of tasks) {
    const tab = p.getByRole('navigation').getByRole('button', { name: t.title, exact: true })
    await tab.click()
    const section = p.locator('[data-task="' + t.id + '"]')
    const route = section.locator('[data-route]').first()
    if (!(await route.count())) continue
    // Returning from a narrow viewport preserves the prototype scale.
    // In overview the label is intentionally hidden and the wire gets the hit.
    if (await p.locator('.uf-world[data-overview="true"]').count()) {
      await get('適合視窗').click()
      if (await p.locator('.uf-world[data-overview="true"]').count()) await get('原尺寸').click()
    }
    await route.click()
    await p.waitForTimeout(150)
    assert.equal(await tab.getAttribute('aria-pressed'), 'true', '連線切換了任務 ' + t.title)
  }
  for (const t of tasks) {
    await p.setViewportSize({ width: 320, height: 480 })
    await p.waitForFunction(() => document.querySelector('.uf-world').offsetWidth === 320)
    await p.getByRole('navigation').getByRole('button', { name: t.title, exact: true }).click()
    await get('適合視窗').click()
    await p.waitForTimeout(225)
    const overflow = await p.locator('[data-task="' + t.id + '"]').evaluate((el) => {
      const r = el.getBoundingClientRect()
      const v = el.closest('.uf-scroll').getBoundingClientRect()
      return Math.max(v.left - r.left, v.top - r.top, r.right - v.right, r.bottom - v.bottom)
    })
    assert.ok(overflow <= 1, '適合視窗仍裁到流程 ' + t.title)
  }

  // Zoom reveals errors hidden by a small preview. Measure every path after
  // panning on a landscape, fractional-height and single-column layout.
  for (const width of [1440, 1180, 390]) {
    await p.setViewportSize({ width, height: 900 })
    await p.waitForFunction((w) => document.querySelector('.uf-world').offsetWidth === w, width)
    await get('原尺寸').click()
    for (const ratio of [100, 400]) {
      if (ratio === 400) for (let i = 0; i < 7; i++) await get('放大').click()
      await p.waitForFunction((pct) => document.querySelector('.uf-pct').textContent === pct + '%', ratio)
      await p.locator('.uf-scroll').evaluate((el) => el.scrollBy(47, 91))
      await checkGeometry(width + ' @ ' + ratio + '%')
    }
  }

  async function checkGeometry(width) {
    const out = await p.evaluate(async (data) => {
      const issues = []
      const doc = document.documentElement
      if (doc.scrollWidth > doc.clientWidth + 1 || doc.scrollHeight > doc.clientHeight + 1)
        issues.push('body overflow')
      const frames = new Set(),
        edges = new Set()
      let worst = 0,
        tip = 0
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
            const dy = a.y - r.y - ((e.y + e.height / 2) * r.width) / data.width
            worst = Math.max(worst, Math.hypot(dx, dy))
          } else if (a.y >= r.y) issues.push('fake key anchor')
          // Both stopping short and pointing inside the target are misses.
          const outside = Math.hypot(
            Math.max(d.left - b.x, b.x - d.right, 0),
            Math.max(d.top - b.y, b.y - d.bottom, 0),
          )
          const inside = Math.min(b.x - d.left, d.right - b.x, b.y - d.top, d.bottom - b.y)
          tip = Math.max(tip, outside, inside)
          if (Math.max(outside, inside) > 0.5) issues.push('missed ' + e.to)
        }
      }
      return { issues, worst, tip, frames: frames.size, edges: edges.size }
    }, data)
    console.log(width, out)
    assert.equal(out.frames, Object.keys(graph.nodes).length)
    assert.equal(out.edges, Object.keys(graph.nodes).length - 1 + graph.links.length)
    assert.ok(out.worst < 0.2)
    assert.ok(out.tip < 0.5)
    errors.push(...out.issues.map((t) => width + ' ' + t))
  }

  assert.deepEqual(errors, [])
  console.log('PASS')
} finally {
  await browser.close()
}
