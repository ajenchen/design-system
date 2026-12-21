import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { testInspectorMotion } from './check-inspector-motion.mjs'
import { checkFlow } from './check-flow.mjs'
import { localPage, storyUrl, waitForStory } from './local-storybook.mjs'
const { chromium } = createRequire(resolve('package.json'))('playwright')
const [, , input, file] = process.argv
assert(input && file, 'node check-handoff.mjs <local iframe.html URL with story id> <graph.json>')
const url = storyUrl(input)
const id = url.searchParams.get('id')
const graph = JSON.parse(await readFile(file, 'utf8'))
checkFlow(graph)
// CSF indexes named exports without evaluating helper calls. Verify reader-facing identity.
const response = await fetch(new URL('index.json', url), { redirect: 'error' })
assert(response.ok, '無法讀取本機 Storybook 索引')
const entry = (await response.json()).entries?.[id]
assert.equal(entry?.type, 'story', '找不到流程 story')
assert.equal(entry.name, graph.title, '請在 story 直接宣告與流程標題相同的 name')
assert(entry.tags.includes('play-fn'), '請在 story 直接宣告 play: flow.play')
const manager = new URL('./', url)
manager.searchParams.set('path', '/story/' + id)
// The selected outline lives in the prototype. The comparison outline lives
// on the canvas, so verify its projection against the actual hit in the child.
function checkOutlines(image, { key, rect, peer }) {
  const stage = image.closest('.uf-app').querySelector('.uf-stage[data-ready=true][data-expanded=false]')
  const host = stage.querySelector('iframe[data-uf-viewport]')
  const doc = host.contentDocument.querySelector('iframe[data-uf-node]').contentDocument
  const measured = window.inspectEvents.at(-1)
  const same = (a, b) => ['left', 'top', 'right', 'bottom'].every((k) => Math.abs(a[k] - b[k]) < 1)
  function outline(root, selector, expected) {
    const boxes = root.querySelectorAll(selector)
    if (boxes.length !== 1) throw Error('外框數量不符 ' + selector)
    const box = boxes[0]
    const style = box.ownerDocument.defaultView.getComputedStyle(box)
    if (
      !box.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
      style.outlineStyle !== 'solid' ||
      parseFloat(style.outlineWidth) <= 0 ||
      style.pointerEvents !== 'none'
    )
      throw Error('外框隱藏或攔截操作 ' + selector)
    // Resolve the computed outline color, including alpha in any CSS color space.
    const pixel = new OffscreenCanvas(1, 1).getContext('2d')
    pixel.fillStyle = style.outlineColor
    pixel.fillRect(0, 0, 1, 1)
    if (!pixel.getImageData(0, 0, 1, 1).data[3]) throw Error('外框透明 ' + selector)
    if (!same(box.getBoundingClientRect(), expected)) throw Error('外框未對準 ' + selector)
  }
  if (
    measured.recorded ||
    measured.layers.path.at(-1).key !== key ||
    window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/toggle')?.[0] !== 'pin'
  )
    throw Error('遺失釘選')
  const shot = image.getBoundingClientRect()
  const scale = shot.width / host.offsetWidth
  const projected = (r) =>
    new DOMRect(shot.left + r.x * scale, shot.top + r.y * scale, r.width * scale, r.height * scale)
  const source = doc.querySelector('[data-ds-selection]')
  if (
    !source ||
    !same(source.getBoundingClientRect(), DOMRect.fromRect(rect)) ||
    doc.defaultView.getComputedStyle(source).outlineStyle !== 'none'
  )
    throw Error('原型選取偏移或重複描邊')
  outline(stage, '[data-uf-measures] [data-mark=selection]', projected(rect))
  if (doc.querySelector('[data-ds-compare]')) throw Error('原型與畫布重複繪製比較框')
  if (!peer) {
    // At overview scale a full-size end cap can cover the entire selection
    // even though its geometry (and the measured distance) is correct.
    const box = projected(rect)
    for (const line of stage.querySelectorAll('[data-uf-measures] [data-ds-guide]')) {
      const vertical = ['top', 'bottom'].includes(line.dataset.dsGuide)
      const edge = vertical ? box.width : box.height
      const first = line.nextElementSibling
      for (const tick of [first, first?.nextElementSibling]) {
        if (tick?.dataset.mark !== 'cap') throw Error('量距線缺少端點')
        const r = tick.getBoundingClientRect()
        if ((vertical ? r.width : r.height) > Math.max(1, edge / 2) + 0.1)
          throw Error('量距線端點遮住了選取框')
      }
    }
    if (
      stage.querySelector('[data-ds-compare],[data-ds-guide=horizontal],[data-ds-guide=vertical]') ||
      measured.compareRect ||
      measured.siblingDistance
    )
      throw Error('移出後仍有比較標記')
    return
  }
  if (!measured.compareRect) throw Error('缺少比較位置')
  const comparison = DOMRect.fromRect(measured.compareRect)
  let hit = doc.elementFromPoint(peer.x + peer.width / 2, peer.y + peer.height / 2)
  while (hit && !same(hit.getBoundingClientRect(), comparison)) hit = hit.parentElement
  if (!hit) throw Error('比較位置未命中實際元件')
  outline(stage, '[data-uf-measures] [data-ds-compare]', projected(hit.getBoundingClientRect()))
}
const b = await chromium.launch()
const errors = []
try {
  const p = await localPage(b, url, { viewport: { width: 1820, height: 1030 }, locale: 'zh-TW' }, errors)
  p.setDefaultTimeout(21000)
  // noopener prevents the product from talking to the manager. Observe
  // pages in the same network-restricted browser context instead.
  let opened = 0
  p.context().on('page', (page) => {
    opened++
    page.on('pageerror', (e) => errors.push(e.message))
  })
  const specs = []
  p.on('request', (req) => {
    if (new URL(req.url()).pathname.endsWith('.spec.bin')) specs.push(req.url())
  })
  await p.goto(manager.href)
  const preview = p.frameLocator('#storybook-preview-iframe')
  const main = preview.locator('.uf-app')
  await main.waitFor()
  const top = await (await p.locator('#storybook-preview-iframe').elementHandle()).contentFrame()
  const data = await top.evaluate(
    async (id) => await (await fetch('./ui-flow/' + id + '/anchors.json')).json(),
    id,
  )
  const toggle = p.getByRole('switch', { name: 'DS Devmode' })
  const stage = preview.frameLocator('iframe[data-uf-viewport]').frameLocator('iframe[data-uf-node]')
  const change = async (next) => {
    if ((await toggle.getAttribute('aria-checked')) !== String(next)) await toggle.click()
    await preview.locator('.uf-app[data-inspect="' + next + '"]').waitFor()
  }
  await change(false)
  const embedded = preview.locator('iframe[data-uf-viewport], iframe[data-uf-warm]')
  assert.equal(await embedded.count(), 0, '一般模式不應在畫布上預載原型')
  async function visit(activate) {
    const before = await origin.boundingBox()
    const [child] = await Promise.all([p.context().waitForEvent('page', { timeout: 6000 }), activate()])
    try {
      await waitForStory(child, '[data-flow-ready="' + graph.start + '"]', 21000)
      const link = storyUrl(child.url())
      assert.equal(link.origin, url.origin)
      assert.equal(link.pathname, url.pathname)
      assert.equal(link.searchParams.get('id'), id)
      assert.equal(link.searchParams.get('viewMode'), 'story')
      assert.equal(link.searchParams.get('args'), 'node:' + graph.start)
      assert(await child.evaluate(() => window.opener === null && window.top === window))
      assert.equal(await child.locator('.uf-app, .uf-stage').count(), 0)
      assert.equal(await embedded.count(), 0, '進入原型不應在畫布內另開檢視器')
    } finally {
      await child.close()
      await p.bringToFront()
    }
    assert.deepEqual(await origin.boundingBox(), before, '返回時畫布位置或縮放改變')
    assert.equal(await origin.getAttribute('target'), '_blank')
    assert.equal(p.context().pages().length, 1)
  }
  // Enter and exit via the keyboard. The flow stays on its own story.
  const origin = preview.locator('[data-step="' + graph.start + '"] .uf-open').first()
  await preview.locator('.uf-scroll').click({ position: { x: 8, y: 8 } })
  await p.keyboard.press('Tab')
  assert(await origin.evaluate((a) => a.ownerDocument.activeElement === a), 'tab to first frame')
  const cue = (el) =>
    el === el.ownerDocument.activeElement &&
    el.matches(':focus-visible') &&
    getComputedStyle(el).outlineStyle !== 'none'
  assert(await origin.evaluate(cue), 'Tab 到流程入口要看得到鍵盤焦點')
  await visit(() => p.keyboard.press('Enter'))
  assert(await origin.evaluate(cue), '鍵盤返回後應看得到原入口焦點')
  await visit(() => origin.locator('h3').click())
  assert(await origin.evaluate((el) => el.ownerDocument.activeElement === el), '滑鼠返回保留入口位置')
  assert(!(await origin.evaluate(cue)), '滑鼠返回不顯示鍵盤框')
  assert.equal(opened, 2)
  console.log('PASS 鍵盤與滑鼠各開一個原型分頁，返回保留視野與焦點')
  assert.deepEqual(specs, [], '一般瀏覽不應下載檢閱資料')
  await change(true)
  await p.locator('.ds-devmode-root').waitFor()
  const side = p.getByRole('button', { name: 'Move addon panel to right' })
  if (await side.isVisible()) await side.click()
  await p.getByRole('button', { name: 'Move addon panel to bottom' }).waitFor()
  await top.evaluate(() => {
    window.inspectEvents = []
    window.__STORYBOOK_ADDONS_CHANNEL__.on('ds-devmode/inspect', (value) => window.inspectEvents.push(value))
  })
  const checked = new Set()
  let early = 0,
    motion
  for (const edge of data.edges) {
    if (edge.key || checked.has(edge.from)) continue
    // The first explicit pick must recover a hidden inspector. A preview
    // event alone is insufficient if the reader cannot see the result.
    if (!checked.size) {
      const hide = p.getByRole('button', { name: 'Hide addon panel', exact: true }).first()
      if (await hide.isVisible()) {
        await hide.click()
        await p.locator('.ds-devmode-root').waitFor({ state: 'hidden' })
      }
    }
    checked.add(edge.from)
    const img = preview.locator('[data-step="' + edge.from + '"] img').first()
    await img.scrollIntoViewIfNeeded()
    // Closing or re-docking the manager changes the iframe before ResizeObserver
    // refits the plane. Use the coordinates on the painted layout for this click.
    await img.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
    })
    const r = await img.boundingBox()
    const x = (edge.x + edge.width / 2) / data.width,
      y = (edge.y + edge.height / 2) / data.height
    await top.evaluate(() => {
      window.inspectEvents = []
    })
    await p.mouse.click(r.x + r.width * x, r.y + r.height * y)
    await preview.locator('iframe[data-uf-viewport="' + edge.from + '"]').waitFor()
    await preview.locator('.uf-stage[data-ready=true][data-expanded=false]').waitFor()
    await stage.locator('[data-ds-selection]').waitFor()
    await p.mouse.move(1, 1)
    await p.locator('.ds-devmode-root .layers strong').first().waitFor()
    await top.waitForFunction(
      () =>
        window.inspectEvents.length > 0 &&
        window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/toggle')?.[0] === 'pin',
    )
    await p.waitForTimeout(140)
    const { first, last, count } = await top.evaluate(() => ({
      first: window.inspectEvents[0],
      last: window.inspectEvents.at(-1),
      count: window.inspectEvents.length,
    }))
    assert.equal(
      await top.evaluate(() => window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/toggle')?.[0]),
      'pin',
    )
    assert(count < 20, 'possible repeated messages ' + edge.from)
    const panel = p.locator('.ds-devmode-root')
    const name = last.layers?.path.at(-1)?.name
    assert(name, '所選元件需有名稱')
    assert(Array.isArray(last.guides), '即時檢閱缺少間距資料')
    for (const guide of last.guides) {
      const { side, from, to } = guide
      const px = Number((to - from).toFixed(2))
      assert(Number.isFinite(px) && px >= 0, '間距數值不正確')
      await panel.locator(`[data-ds-spacing] [data-side="${side}"][data-value="${px}"]`).waitFor()
      if (px > 0 && px <= 200) await preview.locator(`[data-uf-measures] [data-ds-guide="${side}"]`).waitFor()
    }
    await panel.locator('.layers strong').filter({ hasText: name }).first().waitFor()
    await panel.locator('.dims').first().waitFor()
    await panel.getByText('已釘選', { exact: true }).waitFor()
    const { rect, tag } = last
    if (first.recorded) {
      early++
      assert(!last.recorded, '取景後應能檢閱即時圖層')
      assert.equal(first.tag, tag, edge.from + ' 初次命中應與即時圖層一致')
      for (const k of ['width', 'height', 'x', 'y'])
        assert(Math.abs(first.rect[k] - rect[k]) < 1, edge.from + ' 初次選框 ' + k)
      // Count the same neighbors on both sides of the handoff. When
      // the selection moves slightly on load allow the same 1px tolerance.
      assert.equal(first.guides.length, last.guides.length, edge.from + ' 量距方向改變')
      for (const g of first.guides) {
        const other = last.guides.find((item) => item.side === g.side && item.kind === g.kind)
        assert(other, edge.from + ' 量距對象改變 ' + g.side)
        assert(Math.abs(g.to - g.from - (other.to - other.from)) <= 1, edge.from + ' 間距改變 ' + g.side)
      }
      for (const t of first.tokenUsage) {
        assert.equal(t.source, 'author')
        assert.equal(first.computed[t.property], t.resolved)
      }
    }
    const result = await stage.locator('body').evaluate(
      (body, { x, y, rect, tag }) => {
        const win = body.ownerDocument.defaultView
        const el = body.ownerDocument.elementFromPoint(x * win.innerWidth, y * win.innerHeight)
        let ancestor = el
        while (ancestor) {
          const box = ancestor.getBoundingClientRect()
          if (
            ancestor.tagName.toLowerCase() === tag &&
            ['width', 'height', 'x', 'y'].every((k) => Math.abs(box[k] - rect[k]) < 1)
          )
            return {
              hit: el.tagName,
              selection: ancestor.tagName.toLowerCase(),
              viewport: [win.innerWidth, win.innerHeight],
            }
          ancestor = ancestor.parentElement
        }
        return null
      },
      { x, y, rect, tag },
    )
    assert.ok(result, edge.from + ' selection must contain the real control')
    assert.equal(result.selection, tag)
    assert.deepEqual(result.viewport, [data.width, data.height])
    assert.equal(await preview.locator('[data-ds-selection]').count(), 0)
    if (!motion || (!motion.guides && last.guides.some((g) => g.to > g.from && g.to - g.from <= 200)))
      motion = await testInspectorMotion(img, { x, y })
    // When two separate controls are visible in one frame, hovering the
    // second must compare them without changing selection or entering it.
    const peer = data.edges.find(
      (b) =>
        b.from === edge.from &&
        !b.key &&
        b.y < rect.y + rect.height &&
        b.y + b.height > rect.y &&
        (b.x > rect.x + rect.width || b.x + b.width < rect.x),
    )
    if (peer) {
      const shot = await img.boundingBox()
      const tx = shot.x + (shot.width * (peer.x + peer.width / 2)) / data.width
      const ty = shot.y + (shot.height * (peer.y + peer.height / 2)) / data.height
      if (
        await p.evaluate(
          ({ tx, ty }) => document.elementFromPoint(tx, ty)?.id === 'storybook-preview-iframe',
          { tx, ty },
        )
      ) {
        await p.mouse.move(tx, ty)
        await preview.locator('[data-uf-measures] [data-ds-guide="horizontal"]').waitFor()
        const compare = preview.locator('[data-uf-measures] [data-ds-compare]')
        await compare.waitFor()
        const measured = await top.evaluate(() => window.inspectEvents.at(-1))
        assert(measured.siblingDistance?.horizontal > 0, '移入另一個元件要能比較間距')
        const key = last.layers.path.at(-1).key
        await img.evaluate(checkOutlines, { key, rect, peer })
        // While dragging there is no hover target. Neither the last peer
        // nor a different layer that moves under the cursor should linger.
        await p.mouse.down()
        await compare.waitFor({ state: 'detached', timeout: 2500 })
        await p.mouse.move(tx + 18, ty + 10, { steps: 3 })
        await p.mouse.move(tx, ty, { steps: 3 })
        await p.mouse.up()
        await img.evaluate(checkOutlines, { key, rect })
        await p.mouse.move(1, 1)
        await compare.waitFor({ state: 'detached' })
        await panel.locator('[data-ds-spacing] .measure').waitFor({ state: 'hidden' })
        await img.evaluate(checkOutlines, { key, rect })
        console.log('PASS hover and return', edge.from, measured.siblingDistance.horizontal)
      }
    }
    console.log('PASS', edge.from, tag, rect.width, rect.height, last.layers?.path.at(-1)?.name, count)
    await preview.locator('.uf-livebar button').first().click()
    await preview.locator('.uf-slot').waitFor({ state: 'detached' })
    assert.equal(await preview.locator('[data-ds-compare]').count(), 0, '取消選取後不應殘留比較框')
  }
  if (!motion) console.log('沒有可點選的觸發點，未量測檢閱時的畫布移動')
  else if (!motion.guides) console.log('選取範圍內沒有可見的距離線')
  if (data.specs && checked.size) {
    console.log('取景規格先於原型顯示', early, '/', checked.size)
    assert(early > 0, '未驗到首次檢閱，請檢查取景涵蓋範圍及靜態資源')
  }
  // The same title expands for inspection, with no tab or local playback
  // leaking through when the inspector is turned off.
  await origin.press('Enter')
  await preview.locator('.uf-stage[data-ready=true][data-expanded=true]').waitFor()
  await stage.locator('[data-flow-ready="' + graph.start + '"]').waitFor()
  await change(false)
  await embedded.first().waitFor({ state: 'detached' })
  assert.equal(opened, 2, '檢閱模式不應另開分頁')
  assert.equal(p.context().pages().length, 1)
  assert.deepEqual(errors, [])
  console.log('PASS', checked.size, 'states · same Storybook story')
} finally {
  await b.close()
}
