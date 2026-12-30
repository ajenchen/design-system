import { readFile } from 'node:fs/promises'
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
import { testInspectorMotion } from './check-inspector-motion.mjs'
import { checkFlow } from './check-flow.mjs'
import { localPage, storyUrl, waitForStory } from './local-storybook.mjs'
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
// The canvas draws both outlines. Check their projections and, in live
// inspection, compare them to the actual hit in the running prototype too.
function checkOutlines(image, { key, rect, peer, recorded = false }) {
  const stage = image.closest('.uf-app').querySelector('.uf-stage[data-expanded=false]')
  const host = stage.querySelector('iframe[data-uf-viewport]')
  const doc = host.contentDocument.querySelector('iframe[data-uf-node]')?.contentDocument
  if (recorded && doc) throw Error('讀取畫面規格時不應啟動原型')
  if (image.closest('.uf-app').querySelector('.uf-progress')) throw Error('檢閱時出現錯誤提示')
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
    !!measured.recorded !== recorded ||
    measured.layers.path.at(-1).key !== key ||
    window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/toggle')?.[0] !== 'pin'
  )
    throw Error('遺失釘選')
  const shot = image.getBoundingClientRect()
  const scale = shot.width / host.offsetWidth
  const projected = (r) =>
    new DOMRect(shot.left + r.x * scale, shot.top + r.y * scale, r.width * scale, r.height * scale)
  const source = recorded
    ? stage.querySelector('[data-uf-recorded]')
    : doc.querySelector('[data-ds-selection]')
  if (
    !source ||
    !same(source.getBoundingClientRect(), recorded ? projected(rect) : DOMRect.fromRect(rect)) ||
    source.ownerDocument.defaultView.getComputedStyle(source).outlineStyle !== 'none'
  )
    throw Error('原型選取偏移或重複描邊')
  outline(stage, '[data-uf-measures] [data-mark=selection]', projected(rect))
  if (doc?.querySelector('[data-ds-compare]')) throw Error('原型與畫布重複繪製比較框')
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
  if (recorded) {
    // Hit tests use whole viewport pixels, which can cover several source pixels in overview.
    const x = peer.x + peer.width / 2
    const y = peer.y + peer.height / 2
    if (
      x < comparison.left - 1 / scale ||
      x > comparison.right + 1 / scale ||
      y < comparison.top - 1 / scale ||
      y > comparison.bottom + 1 / scale
    )
      throw Error('比較位置未命中畫面元件')
    outline(stage, '[data-uf-measures] [data-ds-compare]', projected(comparison))
    return
  }
  let hit = doc.elementFromPoint(peer.x + peer.width / 2, peer.y + peer.height / 2)
  while (hit && !same(hit.getBoundingClientRect(), comparison)) hit = hit.parentElement
  if (!hit) throw Error('比較位置未命中實際元件')
  outline(stage, '[data-uf-measures] [data-ds-compare]', projected(hit.getBoundingClientRect()))
}
const b = await launchBrowser()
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
  const pane = preview.locator('.uf-scroll')
  async function blank() {
    const point = await pane.evaluate((el) => {
      const r = el.getBoundingClientRect()
      for (let y = 8; y < el.clientHeight; y += 16)
        for (let x = 8; x < el.clientWidth; x += 16) {
          // The manager's resize handle overlaps the edge of the preview.
          const frame = window.frameElement
          const box = frame.getBoundingClientRect()
          const px = box.left + ((r.left + x) * box.width) / frame.offsetWidth
          const py = box.top + ((r.top + y) * box.height) / frame.offsetHeight
          if (frame.ownerDocument.elementFromPoint(px, py) !== frame) continue
          const hit = document.elementFromPoint(r.left + x, r.top + y)
          if (hit && el.contains(hit) && !hit.closest('a,button,[data-step],[data-wire],.uf-summary'))
            return { x, y }
        }
      throw Error('沒有可按的畫布留白')
    })
    await pane.click({ position: point })
  }
  async function cleared() {
    await preview.locator('.uf-stage').waitFor({ state: 'detached' })
    await p.locator('.ds-devmode-root .layers strong').first().waitFor({ state: 'hidden' })
    await preview.locator('.uf-app[data-inspect=true]').waitFor()
    assert.equal(await toggle.getAttribute('aria-checked'), 'true', '取消選取不應關閉檢閱')
    assert.equal(
      await preview.locator('[data-ds-compare],[data-uf-measures]').count(),
      0,
      '取消選取後不應殘留量距標示',
    )
  }
  const shown = () => {
    const { theme, density } = document.documentElement.dataset
    return { theme, density }
  }
  async function visit(activate, tryInspect = false) {
    const before = await origin.boundingBox()
    const [child] = await Promise.all([p.context().waitForEvent('page', { timeout: 6000 }), activate()])
    try {
      const frame = await (await child.waitForSelector('#storybook-preview-iframe')).contentFrame()
      await waitForStory(frame, '[data-flow-ready="' + graph.start + '"]', 21000)
      const link = new URL(child.url())
      assert.equal(link.origin, url.origin)
      assert.equal(link.pathname, manager.pathname)
      assert.equal(link.searchParams.get('path'), '/story/' + id)
      assert.equal(link.searchParams.get('args'), 'node:' + graph.start)
      assert.equal(link.searchParams.get('uf'), 'play')
      assert.equal(link.searchParams.get('singleStory'), 'true')
      assert.deepEqual(await frame.evaluate(shown), await top.evaluate(shown), '新分頁的主題或密度和畫布不同')
      assert(await child.evaluate(() => window.opener === null && window.top === window))
      assert.equal(await frame.locator('.uf-app, .uf-stage').count(), 0)
      assert.equal(await embedded.count(), 0, '進入原型不應在畫布內另開檢視器')
      const childToggle = child.getByRole('switch', { name: 'DS Devmode' })
      assert.equal(await childToggle.getAttribute('aria-checked'), 'false', '分頁預設可操作原型')
      const alone = async () => {
        assert.equal(await p.locator('#storybook-explorer-menu').count(), 1, '一般的分頁應有目錄，否則下一項量不到東西')
        assert.equal(await child.locator('#storybook-explorer-menu').count(), 0, '不應列出其他範例')
        assert.equal(await child.getByRole('button', { name: 'Show sidebar' }).count(), 0, '不應有叫回目錄的按鈕')
      }
      await alone()
      if (tryInspect) {
        // It opens like any story. Once Storybook's own spinner is gone, nothing
        // may cover the example, not even while the steps are still running.
        await child.addInitScript(() => {
          if (window !== window.top) return
          window.covered = []
          const look = () => {
            const frame = document.getElementById('storybook-preview-iframe')
            const box = frame?.getBoundingClientRect()
            if (box?.width && !document.getElementById('preview-loader')) {
              const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
              window.covered.push(top === frame ? '' : top?.outerHTML.slice(0, 120))
            }
            requestAnimationFrame(look)
          }
          requestAnimationFrame(look)
        })
        // Links from before only folded the list away.
        const again = new URL(child.url())
        again.searchParams.delete('singleStory')
        again.searchParams.set('nav', 'false')
        again.searchParams.set('uf', 'replay')
        await child.goto(again.href)
        const reopened = await (await child.waitForSelector('#storybook-preview-iframe')).contentFrame()
        await waitForStory(reopened, '[data-flow-ready="' + graph.start + '"]', 21000)
        await alone()
        const covered = await child.evaluate(() => window.covered)
        assert(covered.length > 0, '沒有量到原型上方有沒有東西')
        assert.deepEqual([...new Set(covered)], [''], '原型上方不應另外蓋東西')
        // Storybook's keys for the next story would leave this one without a way back.
        await child.evaluate(() => {
          window.left = 0
          window.__STORYBOOK_ADDONS_CHANNEL__.on('setCurrentStory', () => window.left++)
        })
        for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) await child.keyboard.press('Alt+' + key)
        await child.keyboard.press('Alt+s')
        await alone()
        await childToggle.click()
        await child.locator('.ds-devmode-root').waitFor()
        assert.equal(await childToggle.getAttribute('aria-checked'), 'true')
        assert.equal(await toggle.getAttribute('aria-checked'), 'false', '原型分頁不得切換畫布的檢閱模式')
        await childToggle.click()
        assert.equal(await child.evaluate(() => window.left), 0, '快速鍵不應換到別的範例')
        assert.equal(new URL(child.url()).searchParams.get('path'), '/story/' + id)
        const wide = await child.evaluate(() => {
          const size = (id) => {
            const { width, height } = document.getElementById(id).getBoundingClientRect()
            return [width, height]
          }
          return [size('storybook-preview-iframe'), size('storybook-preview-wrapper')]
        })
        assert.deepEqual(wide[0], wide[1], '桌機視窗應照 Storybook 原本的大小')
      }
    } finally {
      await child.close()
      await p.bringToFront()
    }
    assert.deepEqual(await origin.boundingBox(), before, '返回時畫布位置或縮放改變')
    assert.equal(await origin.getAttribute('target'), '_blank')
    assert.equal(p.context().pages().length, 1)
  }
  // Enter and exit via the keyboard. The flow stays on its own story.
  const card = preview.locator('[data-step="' + graph.start + '"]').first()
  const origin = card.locator('a.uf-play')
  const pick = card.locator('button.uf-open')
  const title = card.locator('button.uf-title')
  await blank()
  await p.keyboard.press('Tab')
  assert(await title.evaluate((el) => el.ownerDocument.activeElement === el), 'Tab 先到第一張畫面的標題')
  await p.keyboard.press('Tab')
  // Drawn large enough, a title has an ⓘ before the link.
  const info = card.locator('button.uf-info')
  if ((await info.count()) && (await info.evaluate((el) => el.ownerDocument.activeElement === el)))
    await p.keyboard.press('Tab')
  assert(await origin.evaluate((a) => a.ownerDocument.activeElement === a), 'tab to first frame')
  const cue = (el) =>
    el === el.ownerDocument.activeElement &&
    el.matches(':focus-visible') &&
    getComputedStyle(el).outlineStyle !== 'none'
  assert(await origin.evaluate(cue), 'Tab 到流程入口要看得到鍵盤焦點')
  await visit(() => p.keyboard.press('Enter'))
  assert(await origin.evaluate(cue), '鍵盤返回後應看得到原入口焦點')
  await visit(() => origin.click(), true)
  assert(await origin.evaluate((el) => el.ownerDocument.activeElement === el), '滑鼠返回保留入口位置')
  assert(!(await origin.evaluate(cue)), '滑鼠返回不顯示鍵盤框')
  // Storybook's own way to open a story alone keeps what was picked in the toolbar.
  // A story can fix its own theme or density. The toolbar cannot change that part.
  const choose = async (picked) => {
    // Density moves the screens. One that ends up under the pointer loads its review data.
    await p.mouse.move(0, 0)
    const look = await p.evaluate(
      (globals) =>
        new Promise((done) => {
          const channel = window.__STORYBOOK_ADDONS_CHANNEL__
          channel.once('globalsUpdated', ({ storyGlobals }) =>
            done(Object.fromEntries(Object.entries(globals).map(([key, value]) => [key, storyGlobals[key] ?? value]))),
          )
          channel.emit('updateGlobals', { globals })
        }),
      picked,
    )
    await top.waitForFunction(
      ({ theme, density }) =>
        document.documentElement.dataset.theme === theme && document.documentElement.dataset.density === density,
      look,
    )
    return look
  }
  const before = await top.evaluate(shown)
  const other = await choose({ theme: 'dark', density: 'lg' })
  const pinned = [other.theme !== 'dark' && '主題', other.density !== 'lg' && '密度'].filter(Boolean)
  if (pinned.length) console.log('這個 story 自己固定了' + pinned.join('與') + '，工具列換不動，只核對新分頁相同')
  await visit(() => origin.click())
  await choose(before)
  assert.equal(opened, 3)
  console.log('PASS 鍵盤與滑鼠各開一個原型分頁，返回保留視野與焦點，也帶著工具列的主題與密度')
  assert.deepEqual(specs, [], '一般瀏覽不應下載檢閱資料')
  // The steps need the room they were captured in, and so does the product.
  // A phone gets that same screen, made small enough to be seen as a whole.
  const states = Object.keys(graph.nodes)
  const small = []
  await Promise.all(
    [0, 1, 2].map(async (lane) => {
      const phone = await localPage(
        b,
        url,
        { viewport: { width: 402, height: 677 }, hasTouch: true, isMobile: true, locale: 'zh-TW' },
        errors,
      )
      for (let i = lane; i < states.length; i += 3) {
        const link = new URL(manager)
        const args = { path: '/story/' + id, args: 'node:' + states[i], singleStory: 'true', uf: 'play' }
        for (const [name, value] of Object.entries(args)) link.searchParams.set(name, value)
        await phone.goto(link.href)
        try {
          const host = await phone.waitForSelector('#storybook-preview-iframe')
          const frame = await host.contentFrame()
          await waitForStory(frame, '[data-flow-ready="' + states[i] + '"]', 21000)
          const size = await host.evaluate((el) => [el.clientWidth, el.clientHeight])
          assert.deepEqual(size, [data.width, data.height], '沒有照取景尺寸開')
          // All of it is in view and as large as it can be, and its far corner answers to a finger.
          const seen = await host.evaluate((el) => {
            const r = el.getBoundingClientRect()
            const pane = document.getElementById('storybook-preview-wrapper').getBoundingClientRect()
            const inside = r.x > pane.x - 1 && r.y > pane.y - 1 && r.right < pane.right + 1 && r.bottom < pane.bottom + 1
            const filled = Math.max(r.width / pane.width, r.height / pane.height) > 0.99
            return { inside, filled, corner: document.elementFromPoint(r.right - 4, r.bottom - 4) === el }
          })
          assert.deepEqual(seen, { inside: true, filled: true, corner: true }, '看不到整張畫面')
        } catch (error) {
          small.push(states[i] + '：' + error.message.split('\n')[0])
        }
      }
      await phone.close()
    }),
  )
  assert.deepEqual(small, [], '手機開不到指定畫面')
  console.log('PASS 手機尺寸開啟', states.length, '個狀態，都到得了，也看得到整張')
  // Hit the visible centre of a trigger without enabling Dev Mode first.
  // The dot and wire must pass the click through to the source image.
  const marker = pane.locator('.uf-dot:not(.uf-key)').first()
  const hasMarker = (await marker.count()) > 0
  const source = hasMarker ? await marker.getAttribute('data-uf-from') : graph.start
  const target = hasMarker ? marker : pick.locator('img')
  await target.scrollIntoViewIfNeeded()
  const point = await target.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = Math.round(r.left + r.width / 2)
    const y = Math.round(r.top + r.height / 2)
    const hit = document.elementFromPoint(x, y)
    return { x, y, node: hit?.closest('button.uf-open')?.closest('[data-step]')?.dataset.step }
  })
  assert.equal(point.node, source, '連線或觸發點遮住來源元件')
  const outer = await p.locator('#storybook-preview-iframe').boundingBox()
  await p.mouse.click(outer.x + point.x, outer.y + point.y)
  await preview.locator('iframe[data-uf-viewport="' + source + '"]').waitFor({ state: 'attached' })
  await preview.locator('.uf-app[data-inspect=true]').waitFor()
  // Starting the product in a gesture can monopolize the same JS thread.
  // A verified snapshot should keep answering until the camera settles.
  const deferred = await pane.evaluate(async (el) => {
    const host = document.querySelector('iframe[data-uf-viewport]')
    const started = () => host.contentDocument.querySelector('iframe[data-uf-node]')
    if (started()) return false
    const next = () => new Promise(requestAnimationFrame)
    for (let i = 0; i < 26; i++) {
      el.dispatchEvent(new WheelEvent('wheel', { deltaY: i % 2 ? -2 : 2, bubbles: true, cancelable: true }))
      await next()
    }
    if (!document.querySelector('[data-uf-recorded]') || !el.dataset.animating) return false
    if (started()) throw Error('有取景規格時，平移途中不應啟動背景重播')
    return true
  })
  if (deferred) console.log('PASS 檢閱後立即平移，先顯示取景並保留手勢')
  await p.locator('.ds-devmode-root .dims').first().waitFor()
  assert.equal(await toggle.getAttribute('aria-checked'), 'true')
  assert.equal(opened, 3, '點擊畫面只能原位檢閱')
  assert.equal(
    await main.locator('.uf-foot,.uf-livebar,.uf-detail,.uf-zoomshot,[data-expanded=true]').count(),
    0,
  )
  const selected = preview.locator('[data-inspected=true] .uf-open')
  assert(!(await selected.evaluate(cue)), '滑鼠檢閱不顯示鍵盤框')
  const panel = p.locator('.ds-devmode-root')
  const initial = await top.evaluate(
    () => window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/inspect')?.[0],
  )
  if (initial?.recorded && initial.layers?.path.length > 1) {
    const parent = initial.layers.path.at(-2).key
    await panel.getByRole('button', { name: /^選取父層 / }).click()
    await top.waitForFunction(
      (key) =>
        window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/inspect')?.[0]?.layers?.path.at(-1)?.key === key,
      parent,
    )
    // A request from the previous selection must not replace the new one.
    await top.evaluate((stale) => {
      window.__STORYBOOK_ADDONS_CHANNEL__.emit('ds-devmode/request-live', stale)
    }, initial.layers.path.at(-1).key)
    await panel.getByRole('button', { name: '檢查原型', exact: true }).waitFor()
    await top.evaluate(async (parent) => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const spec = window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/inspect')?.[0]
      const host = document.querySelector('iframe[data-uf-viewport]')
      if (
        !spec?.recorded ||
        spec.liveState !== 'idle' ||
        spec.layers.path.at(-1)?.key !== parent ||
        host.contentDocument.querySelector('iframe[data-uf-node]') ||
        document.querySelector('.uf-progress')
      )
        throw Error('父層選取被先前的檢查請求取代')
    }, parent)
    console.log('PASS 畫面可直接選取父層，忽略舊圖層請求')
  }
  await blank()
  await cleared()
  console.log('PASS 首次點擊直接檢閱，點畫布留白取消選取')
  const side = p.getByRole('button', { name: 'Move addon panel to right' })
  if (await side.isVisible()) await side.click()
  await p.getByRole('button', { name: 'Move addon panel to bottom' }).waitFor()
  await top.evaluate(() => {
    window.inspectEvents = []
    window.__STORYBOOK_ADDONS_CHANNEL__.on('ds-devmode/inspect', (value) => window.inspectEvents.push(value))
  })
  const checked = new Set()
  let early = 0,
    motion,
    recordedMotion
  async function checkPeer(img, edge, spec) {
    const { rect } = spec
    const recorded = !!spec.recorded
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
        const key = spec.layers.path.at(-1).key
        await img.evaluate(checkOutlines, { key, rect, peer, recorded })
        // While dragging there is no hover target. Neither the last peer
        // nor a different layer that moves under the cursor should linger.
        await p.mouse.down()
        await compare.waitFor({ state: 'detached', timeout: 2500 })
        await p.mouse.move(tx + 18, ty + 10, { steps: 3 })
        await p.mouse.move(tx, ty, { steps: 3 })
        await p.mouse.up()
        await img.evaluate(checkOutlines, { key, rect, recorded })
        await p.mouse.move(1, 1)
        await compare.waitFor({ state: 'detached' })
        await panel.locator('[data-ds-spacing]').getByText('兩者距離', { exact: true }).waitFor({ state: 'hidden' })
        await img.evaluate(checkOutlines, { key, rect, recorded })
        console.log(
          'PASS hover and return',
          edge.from,
          measured.siblingDistance.horizontal,
          recorded ? 'captured' : 'live',
        )
      }
    }
  }
  async function requestLive(img, point, edge) {
    await top.waitForFunction(() => window.inspectEvents.at(-1)?.layers?.path.length)
    const spec = await top.evaluate(() => window.inspectEvents.at(-1))
    if (!spec.recorded) return // Legacy frames without a recorded hit already use live inspection.
    // The empty frame for a replay is added after the answer is on screen.
    await preview.locator('iframe[data-uf-viewport]').waitFor({ state: 'attached' })
    const active = spec.layers.path.at(-1)
    await panel.locator('.layers strong').filter({ hasText: active.name }).first().waitFor()
    assert.equal(spec.liveState, 'idle', '畫面有規格時只能由讀者啟動原型')
    const inspect = panel.getByRole('button', { name: '檢查原型', exact: true })
    await inspect.waitFor()
    if (
      point &&
      (!recordedMotion ||
        (!recordedMotion.guides && spec.guides?.some((g) => g.to > g.from && g.to - g.from <= 200)))
    )
      recordedMotion = await testInspectorMotion(img, { ...point, recorded: true })
    await img.evaluate(checkOutlines, { key: active.key, rect: spec.rect, recorded: true })
    if (edge) await checkPeer(img, edge, spec)
    await inspect.click()
  }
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
    await preview.locator('iframe[data-uf-viewport="' + edge.from + '"]').waitFor({ state: 'attached' })
    await p.mouse.move(1, 1)
    await requestLive(img, { x, y }, edge)
    await preview.locator('.uf-stage[data-ready=true][data-expanded=false]').waitFor()
    await stage.locator('[data-ds-selection]').waitFor()
    await p.locator('.ds-devmode-root .layers strong').first().waitFor()
    await top.waitForFunction(
      () =>
        window.inspectEvents.length > 0 &&
        window.__STORYBOOK_ADDONS_CHANNEL__.last('ds-devmode/toggle')?.[0] === 'pin',
    )
    await p.waitForTimeout(140) // 固定等待：觀測窗，數這段時間內重複送出的訊息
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
      // 原型的名稱表在面板出現後才載入，到齊再比。
      await top.waitForFunction(() => window.inspectEvents.at(-1)?.layers?.names !== 'loading')
      const named = await top.evaluate(() => window.inspectEvents.at(-1))
      const owner = ({ layers }) => [layers?.path.at(-1)?.component, layers?.path.at(-1)?.within]
      assert.deepEqual(owner(named), owner(first), edge.from + ' 取景與原型的元件名稱不同')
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
    await checkPeer(img, edge, last)
    if (!graph.nodes[edge.from].keyboardDemo) {
      const outlined = await stage.locator('body').evaluate((body) =>
        Array.from(body.querySelectorAll(':focus-visible')).some((el) => {
          const css = el.ownerDocument.defaultView.getComputedStyle(el)
          return css.outlineStyle !== 'none' && parseFloat(css.outlineWidth) > 0
        }),
      )
      assert(!outlined, edge.from + ' 以滑鼠檢閱時不應出現鍵盤框')
    }
    console.log('PASS', edge.from, tag, rect.width, rect.height, last.layers?.path.at(-1)?.name, last.layers?.path.at(-1)?.component ?? '', count)
    await blank()
    await cleared()
  }
  if (!motion) console.log('沒有可點選的觸發點，未量測檢閱時的畫布移動')
  else if (!motion.guides) console.log('選取範圍內沒有可見的距離線')
  if (data.specs && checked.size) {
    console.log('取景規格先於原型顯示', early, '/', checked.size)
    assert(early > 0, '未驗到首次檢閱，請檢查取景涵蓋範圍及靜態資源')
  }
  // Panning and docking can clip the first title. Bring the link into view
  // before measuring it so the click helper cannot scroll after the baseline.
  await origin.scrollIntoViewIfNeeded()
  await visit(() => origin.click())
  assert.equal(opened, 4)
  assert.equal(await toggle.getAttribute('aria-checked'), 'true')
  await top.evaluate(() => {
    window.inspectEvents = []
  })
  await pick.press('Enter')
  await requestLive(pick.locator('img'))
  await preview.locator('.uf-stage[data-ready=true][data-expanded=false]').waitFor()
  await stage.locator('[data-flow-ready="' + graph.start + '"]').waitFor()
  await pick.press('Escape')
  await cleared()

  // Center a real screen after the motion samples. Cross the viewport
  // midpoint without changing screens, zoom, selection or pointer ownership.
  const lens = main.locator('.uf-lens')
  await main.locator('.uf-zoom').getByRole('button', { name: '原尺寸', exact: true }).click()
  await main.locator('.uf-zoom').getByRole('button', { name: '縮小', exact: true }).click()
  await preview.locator('.uf-scroll:not([data-animating])').waitFor()
  const viewport = await p.locator('#storybook-preview-iframe').boundingBox()
  const canvas = await pane.boundingBox()
  let fixed, step
  for (const side of [-1, 1]) {
    const target = await pane.evaluate(
      (el, { side, width, height }) => {
        const r = el.getBoundingClientRect()
        const x = Math.round(r.left + r.width / 2 + (side * Math.min(width, r.width)) / 6)
        const y = Math.round(r.top + r.height / 2 - Math.min(height, r.height) / 8)
        const image = document.elementFromPoint(x, y)
        if (!image?.matches('.uf-open img')) throw Error('放大鏡取樣點未命中畫面')
        const box = image.getBoundingClientRect()
        return {
          x,
          y,
          id: image.closest('[data-step]').dataset.step,
          sourceX: ((x - box.left) * width) / box.width,
          sourceY: ((y - box.top) * height) / box.height,
        }
      },
      { side, width: data.width, height: data.height },
    )
    step ??= target.id
    assert.equal(target.id, step)
    await p.mouse.move(viewport.x + target.x, viewport.y + target.y)
    await top.waitForFunction(({ id, sourceX, sourceY }) => {
      const lens = document.querySelector('.uf-lens[data-visible=true]')
      return (
        lens?.dataset.stepId === id &&
        Math.abs(Number(lens.dataset.sourceX) - sourceX) < 2 &&
        Math.abs(Number(lens.dataset.sourceY) - sourceY) < 2
      )
    }, target)
    await lens.waitFor()
    assert.equal(await lens.evaluate((el) => getComputedStyle(el).pointerEvents), 'none')
    const box = await lens.boundingBox()
    assert(
      box &&
        box.x >= canvas.x + canvas.width / 2 &&
        box.y >= canvas.y + canvas.height / 2 &&
        box.x + box.width <= canvas.x + canvas.width + 1 &&
        box.y + box.height <= canvas.y + canvas.height + 1,
      '放大鏡應完整顯示於畫布右下角',
    )
    fixed ??= box
    assert.deepEqual(box, fixed, '滑過畫面中線時放大鏡不應換邊或移動')
    assert.equal(await main.locator('.uf-stage,[data-inspected=true]').count(), 0, '放大鏡不應選取畫面')
  }
  const overview = main.getByRole('navigation').getByRole('button', { name: '全圖', exact: true })
  await overview.hover()
  await lens.waitFor({ state: 'hidden' })
  await overview.click()
  console.log('PASS 放大鏡固定位置，依游標取樣，離開畫面即隱藏')

  await pick.press('Enter')
  await preview.locator('.uf-stage').waitFor({ state: 'attached' })
  await change(false)
  await lens.waitFor({ state: 'detached' })
  await embedded.first().waitFor({ state: 'detached' })
  await checkNotes()
  await checkUndisturbed()
  await checkPageZoom()
  await checkLoadingHold()
  await checkLoadingZoom()
  assert.equal(opened, 4, '檢閱模式不應另開分頁')
  assert.equal(p.context().pages().length, 1)
  assert.deepEqual(errors, [])
  console.log('PASS', checked.size, 'states · same Storybook story')

  // 畫布還沒出來時，Storybook 的外框可能蓋在預覽上面，滾輪會落在其中一個。每報一個載入階段，就問兩個視窗
  // 攔不攔 Ctrl 加滾輪，不靠剛好滾到那一刻。換掉的範例晚到的結束不算數，重選同一則也不能一直攔著。
  async function checkLoadingHold() {
    const page = await localPage(b, url, { viewport: { width: 1820, height: 1030 }, locale: 'zh-TW' }, errors)
    await page.addInitScript(() => {
      if (window === top) return
      let channel, latest
      const held = (part) => {
        const el = part.document.querySelector('#storybook-preview-iframe') ?? part.document.documentElement
        const { left, top: y } = el.getBoundingClientRect()
        const at = { clientX: Math.max(0, left) + 5, clientY: Math.max(0, y) + 5 }
        const turn = new part.WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true, view: part, ...at })
        return !part.document.documentElement.dispatchEvent(turn)
      }
      const hear = (story, phase, up) =>
        // 等所有人都聽到這個階段之後再問。
        queueMicrotask(() => (top.phases ??= []).push({ story, phase, up, manager: held(top), preview: held(window) }))
      Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
        configurable: true,
        get: () => channel,
        set(own) {
          channel = own
          own.on('storyRenderPhaseChanged', ({ newPhase, renderId, storyId }) => {
            if (newPhase === 'preparing') latest = { renderId, up: false }
            else if (renderId === latest?.renderId) latest.up = !['loading', 'beforeEach', 'rendering'].includes(newPhase)
            hear(storyId, newPhase, !!latest?.up)
          })
          own.on('storyUnchanged', (id) => {
            latest = { up: true }
            hear(id, '沒變', true)
          })
        },
      })
    })
    await page.goto(manager.href)
    const canvas = page.frameLocator('#storybook-preview-iframe').locator('.uf-scroll')
    await canvas.waitFor()
    const emit = (...events) =>
      page.evaluate(async (events) => {
        const { __STORYBOOK_ADDONS_CHANNEL__: channel } = document.getElementById('storybook-preview-iframe').contentWindow
        for (const event of events) {
          channel.emit(...event)
          await 0
        }
      }, events)
    const heard = async (name, last, done) => {
      await page.waitForFunction(([last, done]) => window.phases?.some((p) => p.story === last && p.phase === done), [last, done])
      const phases = await page.evaluate(() => window.phases.splice(0))
      const wrong = phases.find(({ up, manager, preview }) => manager === up || preview === up)
      const { story, phase, up, manager: outer } = wrong ?? {}
      assert.equal(wrong, undefined, `${name}，${story} 報 ${phase} 時，${outer === up ? '外框' : '預覽'}${up ? '還攔著' : '沒有攔'} Ctrl 加滾輪`)
      return phases.length
    }
    let count = await heard('第一次開', id, 'finished')
    await emit(['setCurrentStory', { storyId: id, viewMode: 'story' }])
    count += await heard('重選同一則', id, '沒變')
    // 很快換三次時 Storybook 真的會照這個順序報。
    const order = [
      [1, 'preparing'], [1, 'loading'], [1, 'rendering'], [2, 'preparing'], [3, 'preparing'], [1, 'playing'], [2, 'aborted'],
      [1, 'completing'], [3, 'loading'], [1, 'aborted'], [3, 'rendering'], [3, 'playing'], [1, 'finished'], [3, 'last'],
    ]
    await emit(...order.map(([renderId, newPhase]) => ['storyRenderPhaseChanged', { renderId, newPhase, storyId: '第 ' + renderId + ' 則' }]))
    count += await heard('很快換三次', '第 3 則', 'last')
    await page.waitForLoadState('networkidle')
    // Storybook 自己的設定頁沒有範例要等，從頭就照瀏覽器放大。
    await page.goto(new URL('?path=/settings/about', manager).href)
    await page.getByRole('tab', { name: 'About' }).waitFor()
    const caught = await page.evaluate(() => {
      const turn = { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true, view: window, clientX: 900, clientY: 500 }
      return !document.elementFromPoint(900, 500).dispatchEvent(new WheelEvent('wheel', turn))
    })
    assert.equal(caught, false, 'Storybook 的設定頁攔住 Ctrl 加滾輪')
    await page.close()
    console.log('PASS 載入時外框與預覽都攔 Ctrl 加滾輪，出來後都放手', count, '個階段')
  }
  // 畫布還在載入時，在畫布的位置按住 Ctrl 轉滾輪也不放大網頁。有一格沒攔到，瀏覽器這一輪就不再問網頁，
  // 畫布出來之後還會一路放大。側欄照樣放大網頁。
  async function checkLoadingZoom() {
    for (const [name, at, own] of [
      ['畫布', { x: 1200, y: 420 }, true],
      ['側欄', { x: 100, y: 420 }, false],
    ]) {
      const page = await localPage(b, url, { viewport: { width: 1820, height: 1030 }, locale: 'zh-TW' }, errors)
      // 每個檔慢一點到，載入的每個階段都滾得到。
      await page.route('**/*', async (route) => {
        await new Promise((done) => setTimeout(done, 200)) // 固定等待：被驗的情境，每個檔晚 200 毫秒到
        await route.fallback()
      })
      await page.addInitScript(() => {
        const part = window === top ? '外框' : '預覽'
        const hear = (e) => (top.turns ??= []).push([part, !!top.frames[0]?.document.querySelector('.uf-scroll'), e.defaultPrevented])
        addEventListener('wheel', hear, { passive: true })
      })
      await page.goto(manager.href, { waitUntil: 'commit' })
      // 外框還沒畫出來時沒有側欄，整頁都先當成畫布。
      if (own) await page.waitForFunction(() => document.head?.childElementCount > 3)
      else await page.locator('#storybook-explorer-menu').waitFor()
      await page.mouse.move(at.x, at.y)
      await page.keyboard.down('Control')
      const turns = () => page.evaluate(() => window.turns ?? [])
      for (const until = Date.now() + 15000; Date.now() < until; ) {
        await page.mouse.wheel(0, -100)
        await page.waitForTimeout(50) // 固定等待：滾輪每格之間的間隔
        if ((await turns()).filter(([, shown]) => shown).length > 3) break
        // 滾到側欄的事件看不出畫布好了沒，另外看。
        if (!own && (await page.frameLocator('#storybook-preview-iframe').locator('.uf-scroll').count())) break
      }
      await page.keyboard.up('Control')
      const all = await turns()
      if (own) for (const part of ['外框', '預覽']) assert(all.some((turn) => turn[0] === part), '載入時沒有滾到' + part)
      assert(all.filter(([, shown]) => !shown).length > 2, '畫布出來之前滾得太少')
      const wrong = all.findIndex((turn) => turn[2] !== own)
      assert.equal(wrong, -1, `載入時在${name}按住 Ctrl 轉第 ${wrong + 1} 格（${all[wrong]?.[0]}）${own ? '放大了網頁' : '沒有照瀏覽器放大網頁'}`)
      await page.waitForLoadState('networkidle')
      await page.close()
      console.log('PASS 載入時在' + name + '按住 Ctrl 轉滾輪', all.length, '格', own ? '都不放大網頁' : '照瀏覽器放大網頁')
    }
  }
  // 按住 Ctrl 轉滾輪，畫布上縮放畫布，其他地方照瀏覽器放大網頁。觸控板捏合也帶 Ctrl，但沒有人按著，
  // 在哪裡都不該放大網頁。瀏覽器放不放大，看頁面有沒有攔下這一下。
  async function checkPageZoom() {
    const places = {
      側欄: [p.locator('#storybook-explorer-menu'), false],
      面板: [p.locator('#storybook-panel-root'), false],
      流程工具列: [main.locator('.uf-toolbar'), false],
      畫布: [pane, true],
    }
    for (const [name, [place, own]] of Object.entries(places)) {
      const caught = async (turn) => {
        await place.evaluate((el) => {
          const view = el.ownerDocument.defaultView
          view.caught = new Promise((resolve) =>
            view.addEventListener('wheel', (e) => resolve(e.defaultPrevented), { once: true, passive: true }),
          )
        })
        await turn()
        return place.evaluate((el) => el.ownerDocument.defaultView.caught)
      }
      const box = await place.boundingBox()
      const at = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + Math.min(box.height, 600) / 2) }
      await p.mouse.move(at.x, at.y)
      await p.keyboard.down('Control')
      const held = await caught(() => p.mouse.wheel(0, -100))
      await p.keyboard.up('Control')
      assert.equal(held, own, name + (own ? '按住 Ctrl 轉滾輪應縮放畫布，不放大網頁' : '按住 Ctrl 轉滾輪應照瀏覽器放大網頁'))
      const pinched = await caught(() =>
        place.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const spot = { clientX: r.x + r.width / 2, clientY: r.y + Math.min(r.height, 600) / 2 }
          const e = { ...spot, deltaY: -3.2, wheelDeltaY: 120, ctrlKey: true, bubbles: true, cancelable: true }
          el.dispatchEvent(new WheelEvent('wheel', e))
        }),
      )
      assert.equal(pinched, true, name + '的觸控板捏合不應放大網頁')
    }
    console.log('PASS 按住 Ctrl 轉滾輪，只有畫布攔下，', Object.keys(places).slice(0, -1).join('、'), '照瀏覽器放大網頁')
  }

  // 點備註要選到它說的那個元素，面板同時讀得到全部備註。用鍵盤走一遍，不必先看到記號。
  // 分頁自動走步驟時，讀的人點一下畫面會把對話框關掉、把焦點搶走，步驟就停在中間。
  async function checkUndisturbed() {
    const depth = (key) => (graph.nodes[key].from ? 1 + depth(graph.nodes[key].from) : 0)
    const deepest = Object.keys(graph.nodes).reduce((a, b) => (depth(b) > depth(a) ? b : a))
    if (!depth(deepest)) return console.log('略過', '流程只有一張畫面')
    const page = await localPage(b, url, { viewport: { width: 1440, height: 900 }, locale: 'zh-TW' }, errors)
    const link = new URL(url.href)
    link.searchParams.set('args', 'node:' + deepest)
    link.searchParams.set('uf', 'play')
    // 記住有沒有走到過。走到就放手，還在點的那一下可能馬上把對話框關掉，連同就緒的記號一起拿走。
    await page.addInitScript((ready) => {
      window.arrived = false
      new MutationObserver(() => {
        window.arrived ||= !!document.querySelector(ready)
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-flow-ready'] })
      window.held = window.reached = 0
      const walking = () => document.documentElement.hasAttribute('data-uf-walking')
      window.addEventListener('pointerdown', () => walking() && window.held++, true)
      document.addEventListener('pointerdown', (e) => walking() && e.isTrusted && window.reached++, true)
    }, '[data-flow-ready="' + deepest + '"]')
    await page.goto(link.href, { waitUntil: 'commit' })
    // 快速入口失敗會換一頁重走，換頁那一刻讀不到，當成還沒走到。
    const arrived = () => page.evaluate(() => window.arrived).catch(() => false)
    for (let i = 0; i < 400 && !(await arrived()); i++) await page.mouse.click(40 + (i % 5) * 20, 860)
    await page.waitForFunction(() => window.arrived, null, { timeout: 21000 }).catch(() => assert.fail(deepest + ' 走步驟時點一下畫面就停在中間'))
    const { held, reached } = await page.evaluate(() => ({ held: window.held, reached: window.reached }))
    assert(held > 0, '沒有一下點在走步驟的途中，量不到')
    assert.equal(reached, 0, '走步驟的途中，點的那一下傳到了畫面')
    assert.equal(await page.locator('html[data-uf-walking]').count(), 0, '走到了仍不能操作')
    console.log('PASS 走步驟途中點了', held, '下仍走到', deepest)
    await page.context().close()
  }
  async function checkNotes() {
    const panel = p.locator('.ds-devmode-root .notes')
    let count = 0
    for (const [node, { notes = [] }] of Object.entries(graph.nodes)) {
      if (!notes.length) continue
      const mark = (i) => main.locator(`[data-of="${node}"] [data-note="${i + 1}"] button.uf-pin`).first()
      const selected = async (i, how) => {
        await top.waitForFunction(
          ({ i, box }) => {
            const last = window.inspectEvents.at(-1)
            return (
              last?.notes?.[i]?.on &&
              last.notes.filter((note) => note.on).length === 1 &&
              ['x', 'y', 'width', 'height'].every((k) => Math.abs(last.rect[k] - box[k]) <= 1)
            )
          },
          { i, box: data.notes[node][i] },
        ).catch(() => assert.fail(`${node} 備註 ${i + 1} ${how}後沒有選到它說明的元素`))
        // 畫布先知道選了誰，面板晚一步才畫出來。等它顯示這一則再核對。
        const plain = notes[i].text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').split('\n')[0].trim()
        await panel
          .locator('[data-on=true]')
          .filter({ hasText: plain })
          .waitFor()
          .catch(() => assert.fail(`${node} 備註 ${i + 1} 的面板內容不符`))
        assert.equal(await panel.locator('[data-on]').count(), notes.length, node + ' 面板應列出這張畫面的全部備註')
        // 選取框和距離數字畫在畫布上面一層，遇到編號要讓開，不然讀不出是幾號。
        const bare = await main.evaluate((app, node) => {
          const layer = app.querySelector('[data-uf-measures]')
          const zone = layer.getBoundingClientRect()
          const kept = new Path2D(layer.style.clipPath.match(/"(.*)"/)?.[1])
          const paint = document.createElement('canvas').getContext('2d')
          const labels = [...layer.querySelectorAll('[data-mark=value]')].map((el) => el.getBoundingClientRect())
          const wrong = []
          for (const el of app.querySelectorAll(`[data-of="${node}"] .uf-note:not([data-open]) .uf-pin > .uf-number`)) {
            const r = el.getBoundingClientRect()
            const spots = [r.left, (r.left + r.right) / 2, r.right].flatMap((x) => [r.top, (r.top + r.bottom) / 2, r.bottom].map((y) => [x - zone.x, y - zone.y]))
            if (spots.some(([x, y]) => paint.isPointInPath(kept, x, y, 'evenodd'))) wrong.push('框劃過編號 ' + el.textContent)
            if (labels.some((l) => l.left < r.right && l.right > r.left && l.top < r.bottom && l.bottom > r.top)) wrong.push('距離蓋住編號 ' + el.textContent)
          }
          return wrong
        }, node)
        assert.deepEqual(bare, [], node + ' 選取備註 ' + (i + 1) + ' 後')
        for (const link of await panel.locator('a').all())
          assert.deepEqual(
            [await link.getAttribute('target'), await link.getAttribute('rel')],
            ['_blank', 'noopener noreferrer'],
            node + ' 備註的連結應在新分頁開啟',
          )
        count++
      }
      await mark(0).focus()
      await p.keyboard.press('Enter')
      await selected(0, '按 Enter ')
      for (let i = 1; i < notes.length; i++) {
        await panel.getByRole('button', { name: `選取備註 ${await mark(i).textContent()} 說明的元素`, exact: true }).click()
        await selected(i, '從面板選取')
      }
      await mark(notes.length - 1).focus()
      await p.keyboard.press('Escape')
      await preview.locator('.uf-stage').waitFor({ state: 'detached' })
      await change(false)
    }
    if (count) console.log('PASS', count, '則備註選到對應元素，面板讀得到內容')
  }
} finally {
  await b.close()
}
