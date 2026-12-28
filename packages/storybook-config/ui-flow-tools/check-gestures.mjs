import { readFile } from 'node:fs/promises'
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
import { finishReads, localPage, storyUrl, waitForStory } from './local-storybook.mjs'
import { checkFlow, checkRoute } from './check-flow.mjs'

const [, , input, file, half] = process.argv
assert(input && file && [undefined, '--half=1', '--half=2'].includes(half), 'node check-gestures.mjs <本機 iframe.html 含 id> <graph.json> [--half=1|2]')
// 每一項各開各的分頁，互不相依。兩半可以同時跑，一項只在其中一半；不寫就全部跑。
let turn = 0
const mine = () => !half || turn++ % 2 === Number(half.at(-1)) - 1
const url = storyUrl(input)
const id = url.searchParams.get('id')
url.searchParams.delete('args')
url.searchParams.set('viewMode', 'story')
const graph = JSON.parse(await readFile(file, 'utf8'))
checkFlow(graph)
const browser = await launchBrowser()
const errors = []
// 要驗的情境沒有擺成，不是畫布的問題，也不算通過。
class NotMeasured extends Error {}
const missed = []
const start = '[data-step="' + graph.start + '"] img'
const viewport = { width: 1440, height: 840 }

// Chromium makes the window as many times wider than the page as the page is enlarged.
// The frame of the window adds a few pixels.
const enlarge = (page, times) =>
  page.evaluate((times) => {
    Object.defineProperty(window, 'outerWidth', { configurable: true, value: innerWidth * times + 12 })
    Object.defineProperty(window, 'outerHeight', { configurable: true, value: innerHeight * times + 120 })
  }, times)

async function test(name, run, { hasTouch = false, initial = false, tabs = 0, cached = false, deaf = false, held } = {}) {
  if (!mine()) return
  const page = await localPage(browser, url, { viewport, locale: 'zh-TW', hasTouch, cached }, errors)
  await page.addInitScript((deaf) => {
    // Labels keep their size, so they follow a rule of their own. Checks of the
    // plane need the nearest spot that shows the plane itself.
    window.besideLabels = (x, y) => {
      // A check may pan by a few pixels first, which must not bring a label along.
      // From afar an action still shows but lets the pointer through, so a hit alone misses it.
      const names = '.uf-summary > *, h3, .uf-pin, .uf-card, .uf-action'
      const shown = [...document.querySelectorAll(names)]
        .filter((el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
        .map((el) => el.getBoundingClientRect())
      const clear = (x, y) =>
        !shown.some((r) => x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 8) &&
        [[0, 0], [-8, -8], [8, -8], [-8, 8], [8, 8]].every(([u, v]) => {
          const el = document.elementFromPoint(x + u, y + v)
          return el?.closest('.uf-scroll') && !el.closest(names)
        })
      for (let r = 0; r < 400; r += 4)
        for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]])
          if (clear(x + u * r, y + v * r)) return { x: x + u * r, y: y + v * r }
      throw Error('找不到標籤以外的位置')
    }
    if (!deaf) return
    // A browser may handle the wheel before the page can cancel it.
    const add = EventTarget.prototype.addEventListener
    EventTarget.prototype.addEventListener = function (type, run, options) {
      const own = typeof options === 'object' ? options : { capture: !!options }
      return add.call(this, type, run, type === 'wheel' ? { ...own, passive: true } : options)
    }
  }, deaf)
  if (held) {
    // The previews stay on their way until the check lets them come. Its second notice need not take ten seconds.
    await page.route(/\.thumb\.webp/, (route) => held.then(() => route.fallback()))
    await page.addInitScript(() => {
      const wait = window.setTimeout
      window.setTimeout = (run, ms, ...rest) => wait(run, ms === 10000 ? 900 : ms, ...rest)
    })
  }
  try {
    page.setDefaultTimeout(24000)
    let opened = 0
    page.context().on('page', (child) => {
      opened++
      child.on('pageerror', (e) => errors.push(name + ' ' + e.message))
    })
    await page.goto(url.href)
    const image = page.locator(start).first()
    await image.waitFor()
    if (!initial) {
      await image.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }))
      // Coming into view trades the thumbnail for the sharp image, which
      // aborts a read in progress. Only an image that stays put can be broken.
      await image.evaluate(async (el) => {
        for (let src; src !== el.src; ) {
          src = el.src
          await el.decode().catch((error) => {
            if (el.src === src) throw error
          })
        }
      })
    }
    const button = (name) => page.getByRole('button', { name, exact: true })
    const box = async () => {
      // Wait for movement to settle, then measure the actual visible frame. Scrolling
      // and transforms are both valid ways of moving the camera.
      await image.evaluate(async (el) => {
        let last = '',
          stable = 0
        for (let i = 0; i < 90; i++) {
          await new Promise(requestAnimationFrame)
          const r = el.getBoundingClientRect()
          const key = [r.x, r.y, r.width, r.height].join(',')
          stable = key === last ? stable + 1 : 0
          if (stable >= 4) return
          last = key
        }
        throw Error('畫布未停止移動')
      })
      assert.equal(await page.locator('iframe[data-uf-viewport]').count(), 0, '誤進入原型')
      assert.equal(await page.evaluate(() => window.visualViewport.scale), 1, '整個頁面跟著縮放')
      return image.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        const { a, b, c, d } = new DOMMatrixReadOnly(el.closest('.uf-world').style.transform)
        return { x, y, width, height, basis: [a, b, c, d] }
      })
    }
    await run({ page, image, box, button, pane: page.locator('.uf-scroll') })
    // The last paint of a gesture may request sharper images. Keep the
    // local-only route and its failure checks alive until those reads finish.
    await page.locator('.uf-scroll[data-animating]').waitFor({ state: 'detached' })
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll('[data-step] img[data-thumb]')).every(
        (img) => img.complete && img.naturalWidth > 0,
      ),
    )
    assert.equal(opened, tabs, name + ' 開啟分頁數量錯誤')
    console.log('PASS', name)
  } catch (e) {
    if (e instanceof NotMeasured) missed.push(name + ' ' + e.message)
    else errors.push(name + ' ' + e.message)
  } finally {
    await finishReads(page)
    await page.close()
  }
}

function near(x, y, reason) {
  const delta = Math.hypot(x, y)
  console.log(reason, delta.toFixed(3), 'px')
  assert.ok(delta <= 2, reason + ' 偏移 ' + delta.toFixed(2) + ' px')
}

// Translation alone can change the rounded edge difference in DOMRect
// by a float ULP. Check the camera transform exactly, plus the painted size.
function sameScale(before, after) {
  assert.deepEqual(after.basis, before.basis, '平移時倍率或方向改變')
  const drift = Math.max(Math.abs(before.width - after.width), Math.abs(before.height - after.height))
  assert(drift < 0.001, '平移時畫面尺寸偏移 ' + drift + ' px')
  if (drift) console.log('倍率不變', before.basis, '尺寸差', drift, 'px')
}

// A flow of few screens opens large, and a check that zooms far would reach 400% before it is done:
// what it turns after that no longer counts, so the way back ends too small. Start from smaller then.
// Read the percentage from the toolbar. The scale of the plane alone depends on how wide it draws a screen.
async function leaveRoom({ page, box, pane }, growth) {
  const percent = async () => {
    await box()
    return parseFloat(await page.locator('.uf-pct').textContent())
  }
  const largest = 390 / Math.exp(growth)
  let at = await percent()
  if (at <= largest) return
  await pane.focus()
  while (at > largest) {
    await page.keyboard.press('-')
    const next = await percent()
    if (!(next < at)) throw new NotMeasured('縮到最小仍不夠放大，量不到')
    at = next
  }
}

function anchor(a, b, x, y) {
  assert.ok(b.width > a.width, '未放大畫布')
  near(b.x + ((x - a.x) * b.width) / a.width - x, b.y + ((y - a.y) * b.height) / a.height - y, '縮放錨點')
}

// Work with visible pixels on portrait and landscape frames, avoiding the
// wire hit areas. A flow may start with a trigger right in the middle.
async function onImage(image) {
  return image.evaluate((el) => {
    const frame = el.getBoundingClientRect()
    const pane = el.closest('.uf-scroll').getBoundingClientRect()
    const left = Math.max(frame.left, pane.left)
    const top = Math.max(frame.top, pane.top)
    const width = Math.min(frame.right, pane.right) - left
    const height = Math.min(frame.bottom, pane.bottom) - top
    for (const u of [0.5, 0.7, 0.3]) {
      for (const v of [0.5, 0.7, 0.3]) {
        const x = Math.round(left + width * u)
        const y = Math.round(top + height * v)
        if (document.elementFromPoint(x, y) === el) return { x, y }
      }
    }
    throw Error('畫面本體無法點擊')
  })
}

async function pan(page, x, y, button, key) {
  await page.mouse.move(x, y)
  if (key) await page.keyboard.down(key)
  await page.mouse.down({ button })
  await page.mouse.move(x - 90, y - 110, { steps: 9 })
  await page.mouse.up({ button })
  if (key) await page.keyboard.up(key)
}

try {
  // The hand moves once every 16 milliseconds. A busy machine hears of some of it late,
  // here one or two samples around the turn. The way back still leads to the start.
  // So it does when the hand itself rests, which leaves the picture time to arrive.
  const late = [{}, { 12: 60 }, { 12: 250 }, { 11: 60, 12: 60 }, { 11: 250, 12: 60 }]
  late.push({ 11: 250, 12: 60, rests: true }, { 12: 250, rests: true })
  await test(
    '跨全圖和細節的縮放只移動畫布，來回保持錨點',
    async ({ page, image, button, box, pane }) => {
      for (const [width, wait] of [...late.map((wait) => [1440, wait]), [320, {}]]) {
        await page.setViewportSize({ width, height: 860 })
        await page.waitForFunction((w) => document.querySelector('.uf-scroll').clientWidth === w, width)
        await button('全圖').click()
        // Twelve notches in, at most a quarter each.
        await leaveRoom({ page, box, pane }, 12 * 0.25)
        const probe = await image.evaluate(async (img, wait) => {
          const pane = img.closest('.uf-scroll'),
            world = pane.querySelector('.uf-world')
          const frame = () => new Promise(requestAnimationFrame)
          await frame()
          const v = pane.getBoundingClientRect()
          const initial = img.getBoundingClientRect(),
            height = world.offsetHeight
          let worst = 0
          const anchors = [
            [0.18, 0.34],
            [0.73, 0.61],
          ]
          const point = ([a, b]) =>
            window.besideLabels(Math.round(v.left + a * v.width), Math.round(v.top + b * v.height))
          let due = performance.now()
          for (let i = 0; i < 24; i++) {
            const grow = i < 12
            if (wait.rests && wait[i]) due = performance.now()
            due += wait[i] ?? 16
            while (wait.rests && performance.now() < due) await frame()
            const { x, y } = point(anchors[(grow ? i : 23 - i) % 2])
            const r = img.getBoundingClientRect()
            const event = new WheelEvent('wheel', {
              clientX: x,
              clientY: y,
              deltaY: grow ? -25 : 25,
              // What Chromium counts for a pinch.
              wheelDeltaY: wait.rests ? (grow ? 120 : -120) : 0,
              ctrlKey: true,
              bubbles: true,
              cancelable: true,
            })
            Object.defineProperty(event, 'timeStamp', { value: due })
            pane.dispatchEvent(event)
            await frame()
            const next = img.getBoundingClientRect()
            const k = next.width / r.width
            worst = Math.max(
              worst,
              Math.abs(world.offsetHeight - height),
              Math.hypot(next.left - x - (r.left - x) * k, next.top - y - (r.top - y) * k),
            )
          }
          for (let i = 0; i < 90 && pane.dataset.animating; i++) await frame()
          const last = img.getBoundingClientRect()
          return { width: initial.width, end: last.width, worst }
        }, wait)
        console.log('跨倍率', width, '晚到', JSON.stringify(wait), probe)
        assert.ok(probe.worst < 0.1, '切換標示造成位移')
        assert.ok(Math.abs(probe.width - probe.end) < 0.1, '無法縮回全圖')
      }
    },
    { initial: true },
  )
  await test('繪製延遲期間，捲動範圍與手勢保持連續', async ({ image, box, pane }) => {
    const before = await box()
    const { x, y } = await onImage(image)
    const result = await pane.evaluate(
      async (el, { x, y }) => {
        const raf = window.requestAnimationFrame
        const extent = el.querySelector('.uf-extent')
        const metrics = { changes: 0, ends: 0, writes: 0 }
        const scope = new AbortController()
        const options = { signal: scope.signal }
        el.addEventListener('uf-viewchange', () => metrics.changes++, options)
        el.addEventListener('uf-viewend', () => metrics.ends++, options)
        const observer = new MutationObserver((rows) => (metrics.writes += rows.length))
        observer.observe(extent, { attributes: true, attributeFilter: ['style'] })
        let due = performance.now()
        const zoom = (deltaY) => {
          const event = new WheelEvent('wheel', {
            clientX: x,
            clientY: y,
            ctrlKey: true,
            deltaY,
            cancelable: true,
            bubbles: true,
          })
          // One sample for each paint of the screen, however late this machine paints.
          Object.defineProperty(event, 'timeStamp', { value: (due += 16) })
          el.dispatchEvent(event)
        }
        // Delay the next paint without blocking timers. The reverse input is
        // already queued when the previous sample's idle deadline arrives.
        let release
        const gate = new Promise((resolve) => (release = resolve))
        try {
          zoom(-12)
          // Hold what the first paint schedules. After that paint the next one is
          // already on its way, and on a slow machine it finishes the whole zoom.
          window.requestAnimationFrame = (cb) => raf((t) => gate.then(() => cb(t)))
          await new Promise(raf)
          zoom(12)
          await new Promise((resolve) => setTimeout(resolve, 240)) // 固定等待：被驗的情境，停頓超過手勢的收尾時限
          const paused = { ...metrics }
          window.requestAnimationFrame = raf
          release()
          for (let i = 0; i < 90 && !metrics.ends; i++) await new Promise(raf)
          await new Promise(raf)
          return { paused, done: { ...metrics } }
        } finally {
          window.requestAnimationFrame = raf
          release()
          observer.disconnect()
          scope.abort()
        }
      },
      { x, y },
    )
    console.log('延遲繪製', JSON.stringify(result))
    assert(result.paused.changes > 0, '沒有開始縮放')
    if (result.paused.changes > 1) throw new NotMeasured('停頓前就多更新了一次畫面，沒有延遲到')
    assert.deepEqual({ ...result.paused, changes: 0 }, { changes: 0, ends: 0, writes: 0 })
    assert(result.done.changes > result.paused.changes, '延遲後沒有繼續')
    assert.equal(result.done.ends, 1)
    assert.equal(result.done.writes, 0, '回到原範圍不應重寫捲動邊界')
    const after = await box()
    near(before.x - after.x, before.y - after.y, '延遲縮放後回到原點')
    assert.ok(Math.abs(before.width - after.width) < 1)
  })

  await test('下一筆輸入還沒送達時，單次長幀不能結束手勢', async ({ pane }) => {
    const ends = await pane.evaluate(async (el) => {
      const raf = window.requestAnimationFrame
      let release
      const gate = new Promise((resolve) => (release = resolve))
      let count = 0
      el.addEventListener('uf-viewend', () => count++)
      const pan = (deltaY) =>
        el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }))
      try {
        pan(8)
        // Hold callbacks scheduled by the first paint, without queuing
        // the reverse input until the browser has painted again.
        window.requestAnimationFrame = (cb) => raf((t) => gate.then(() => cb(t)))
        await new Promise(raf)
        await new Promise((resolve) => setTimeout(resolve, 240)) // 固定等待：被驗的情境，停頓超過手勢的收尾時限
        window.requestAnimationFrame = raf
        release()
        await new Promise(raf)
        const paused = count
        pan(-8)
        for (let i = 0; i < 90 && el.dataset.animating; i++) await new Promise(raf)
        return [paused, count]
      } finally {
        window.requestAnimationFrame = raf
        release()
      }
    })
    assert.deepEqual(ends, [0, 1])
  })

  // 繪圖慢的電腦上，畫布放進頁面後很久才第一次更新畫面。畫布要在那之前就量好版面，
  // 之後尺寸沒變的通知不能重量一次，否則會中斷已經開始的捲動。
  await test('第一次更新畫面前就開始捲動，不會被重新量測打斷', async ({ page }) => {
    await page.addInitScript(() => {
      const ends = (window.__ends = [])
      window.addEventListener('uf-viewend', () => ends.push(1), true)
      const watch = new MutationObserver(() => {
        const pane = document.querySelector('.uf-scroll')
        if (!pane?.querySelector('[data-step]')) return
        watch.disconnect()
        // Still in the task that inserted the screens: nothing is painted yet.
        ends.length = 0
        pane.dispatchEvent(new WheelEvent('wheel', { deltaY: 8, bubbles: true, cancelable: true }))
        requestAnimationFrame(() =>
          requestAnimationFrame(() => (window.__early = [ends.length, pane.dataset.animating ?? ''])),
        )
      })
      watch.observe(document, { childList: true, subtree: true })
    })
    await page.reload()
    await page.waitForFunction(() => window.__early)
    assert.deepEqual(await page.evaluate(() => window.__early), [0, 'true'])
  })

  await test('倍率到頂後仍能在同一幀開始平移', async ({ image, pane, page, box }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const pos = await onImage(image)
    const result = await pane.evaluate(async (el, { x, y }) => {
      const send = (ctrlKey) =>
        el.dispatchEvent(
          new WheelEvent('wheel', {
            clientX: x,
            clientY: y,
            ctrlKey,
            deltaY: ctrlKey ? -20 : 8,
            cancelable: true,
            bubbles: true,
          }),
        )
      // Small samples, as from fingers. Whole notches at one instant count as one.
      for (let i = 0; i < 60; i++) send(true)
      await new Promise(requestAnimationFrame)
      for (let i = 0; i < 90 && el.dataset.animating; i++) await new Promise(requestAnimationFrame)
      const rect = () => el.querySelector('.uf-world').getBoundingClientRect()
      const before = rect()
      const scale = () => new DOMMatrix(el.querySelector('.uf-world').style.transform).a
      const top = scale()
      let starts = 0
      el.addEventListener('uf-viewstart', () => starts++)
      send(true)
      const limit = starts
      send(false)
      await new Promise(requestAnimationFrame)
      const after = rect()
      return { top, limit, starts, dy: after.top - before.top, dw: after.width - before.width }
    }, pos)
    assert(result.top > 3.999, '沒有放到最大，後面量的不算數')
    assert.equal(result.limit, 0, '倍率不變時不該中斷背景準備')
    assert.equal(result.starts, 1, '同一幀內的平移仍要中止背景載入')
    assert.ok(Math.abs(result.dy + 8) < 0.1 && Math.abs(result.dw) < 0.1)
    await box()
  })

  await test('按住拖曳時停頓，放開才結束', async ({ page, pane, image, box }) => {
    const before = await box()
    const { x, y } = await onImage(image)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 25, y + 20)
    await page.waitForTimeout(240) // 固定等待：被驗的情境，按住不放 240 毫秒
    const held = await pane.getAttribute('data-animating')
    await page.mouse.move(x + 40, y + 35)
    await page.mouse.up()
    await page.waitForFunction(() => !document.querySelector('.uf-scroll').dataset.animating)
    assert.equal(held, 'true', '尚未放開拖曳就提早結束')
    const after = await box()
    near(after.x - before.x - 40, after.y - before.y - 35, '停頓後續拖')
  })

  for (const [name, mouse, key] of [
    ['縮圖拖曳', 'left'],
    ['空白鍵拖曳', 'left', 'Space'],
    ['中鍵拖曳', 'middle'],
  ]) {
    await test(name, async ({ page, image, box, button }) => {
      await button('原尺寸').click()
      await image.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }))
      const a = await box()
      const { x, y } = await onImage(image)
      await pan(page, x, y, mouse, key)
      const b = await box()
      near(b.x - a.x + 90, b.y - a.y + 110, '拖曳')
      sameScale(a, b)
    })
  }
  for (const [mouse, key] of [['left', 'Space'], ['middle']]) {
    await test((key || mouse) + ' 單點留在畫布', async ({ page, image, box, button }) => {
      await button('適合視窗').click()
      await image.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }))
      const a = await box()
      const { x, y } = await onImage(image)
      if (key) await page.keyboard.down(key)
      await page.mouse.click(x, y, { button: mouse })
      if (key) await page.keyboard.up(key)
      const b = await box()
      near(a.x - b.x, a.y - b.y, '平移工具單點')
    })
  }
  await test('未收到中間移動事件也不會誤進原型', async ({ image, box }) => {
    const a = await box()
    const { x, y } = await onImage(image)
    await image.evaluate(
      (el, { x, y }) => {
        for (const type of ['pointerdown', 'pointerup', 'click']) {
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 99,
              pointerType: 'mouse',
              bubbles: true,
              cancelable: true,
              detail: 1,
              clientX: type === 'pointerdown' ? x : x - 24,
              clientY: y,
            }),
          )
        }
      },
      { x, y },
    )
    const b = await box()
    near(b.x - a.x + 24, b.y - a.y, '按下後直接放開')
  })
  await test('滾輪平移', async ({ page, image, box }) => {
    const a = await box()
    const { x, y } = await onImage(image)
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, 90)
    const b = await box()
    near(b.x - a.x, b.y - a.y + 90, '滾輪')
    sameScale(a, b)
  })
  await test(
    '工具列以視窗中心放大',
    async ({ pane, button, box }) => {
      await button('原尺寸').click()
      const v = await pane.boundingBox()
      const a = await box()
      // A fixed center could land between journeys. Never show just a gap at 100%.
      const best = await pane.evaluate((el) => {
        const v = el.getBoundingClientRect()
        return Math.max(
          ...Array.from(el.querySelectorAll('[data-step] img'), (img) => {
            const r = img.getBoundingClientRect()
            const w = Math.max(0, Math.min(v.right, r.right) - Math.max(v.left, r.left))
            const h = Math.max(0, Math.min(v.bottom, r.bottom) - Math.max(v.top, r.top))
            return (w * h) / (Math.min(r.width, v.width) * Math.min(r.height, v.height))
          }),
        )
      })
      await button('放大').click()
      anchor(a, await box(), v.x + v.width / 2, v.y + v.height / 2)
      assert.ok(best >= 0.25, '原尺寸僅剩畫面邊角或空白：' + Math.round(best * 100) + '%')
    },
    { initial: true },
  )
  await test('放大停下後和原圖一樣清楚，換清晰圖時不留空白', async ({ page, image, box }) => {
    const a = await box()
    await page.evaluate(() => {
      window.swaps = []
      new MutationObserver((list) => {
        for (const { target: el } of list)
          window.swaps.push({ ready: el.complete && el.naturalWidth > 0, decoding: el.decoding })
      }).observe(document.querySelector('.uf-world'), { subtree: true, attributeFilter: ['src'] })
    })
    // Wires, labels and notes stay sharp and would pass for the picture. Hide them
    // before the zoom. Later, that alone could repaint a blurred layer.
    await page.addStyleTag({ content: '.uf-wires, .uf-transition, .uf-notes-of, .uf-frame h3 { visibility: hidden !important }' })
    // Zoom in on the busiest part of the picture. An empty part looks the same
    // sharp or blurred.
    const { x, y } = await image.evaluate((img) => {
      const r = img.getBoundingClientRect()
      const v = img.closest('.uf-scroll').getBoundingClientRect()
      const w = Math.round(r.width),
        h = Math.round(r.height),
        cell = 16 // Once enlarged, all of it lies within the part compared below.
      const surface = new OffscreenCanvas(w, h).getContext('2d')
      surface.drawImage(img, 0, 0, w, h)
      const { data } = surface.getImageData(0, 0, w, h)
      let best = { sum: -1 }
      for (let top = 0; top + cell <= h; top += cell / 2)
        for (let left = 0; left + cell <= w; left += cell / 2) {
          const x = Math.round(r.left + left + cell / 2),
            y = Math.round(r.top + top + cell / 2)
          if (document.elementFromPoint(x, y)?.closest('.uf-open')?.contains(img) !== true) continue
          if (x < v.left + 100 || x > v.right - 100 || y < v.top + 100 || y > v.bottom - 100) continue
          let sum = 0
          for (let row = top; row < top + cell; row++)
            for (let i = (row * w + left + 1) * 4, end = i + (cell - 1) * 4; i < end; i++) sum += Math.abs(data[i] - data[i - 4])
          if (sum > best.sum) best = { sum, x, y }
        }
      return best
    })
    await page.mouse.move(x, y)
    await page.keyboard.down('Control')
    // Reach a comfortable reading size from any opening view.
    const size = () => image.evaluate((el) => el.getBoundingClientRect().width / el.getAttribute('width'))
    for (let i = 0; i < 40 && (await size()) < 1.2; i++) {
      await page.mouse.wheel(0, -120)
      await page.waitForTimeout(40) // 固定等待：滾輪每格之間的間隔
    }
    await page.keyboard.up('Control')
    await box()
    await page.waitForFunction(
      (el) => !el.dataset.thumb || el.getAttribute('src') === el.dataset.full,
      await image.elementHandle(),
    )
    await page.waitForTimeout(300) // 固定等待：換上清晰圖之後還會不會再換一次
    for (const swap of await page.evaluate(() => window.swaps))
      assert.deepEqual(swap, { ready: true, decoding: 'sync' }, '清晰圖還沒解碼就換上，會閃一格空白')
    // Read the frame the browser is really presenting. A screenshot may repaint
    // a blurred layer, or keep it. The capture itself, drawn at the same size,
    // is the only independent reference.
    const session = await page.context().newCDPSession(page)
    const frame = new Promise((resolve) => session.once('Page.screencastFrame', (e) => resolve(e.data)))
    await session.send('Page.startScreencast', { format: 'png' })
    await page.mouse.move(x + 1, y)
    const picture = await frame
    await session.send('Page.stopScreencast')
    // Compare the busy part around the pointer. All of the screen in view is mostly
    // empty, which hides the difference.
    const [shown, source] = await image.evaluate(async (img, { picture, x, y }) => {
      const box = img.getBoundingClientRect()
      const pane = img.closest('.uf-scroll').getBoundingClientRect()
      const left = Math.max(box.left + 8, pane.left + 8, x - 160),
        top = Math.max(box.top + 8, pane.top + 8, y - 160)
      const w = Math.floor(Math.min(box.right - 8, pane.right - 8, x + 160) - left),
        h = Math.floor(Math.min(box.bottom - 8, pane.bottom - 8, y + 160) - top)
      const edges = (draw) => {
        const surface = new OffscreenCanvas(w, h).getContext('2d')
        surface.imageSmoothingQuality = 'high'
        draw(surface)
        const { data } = surface.getImageData(0, 0, w, h)
        let sum = 0
        for (let i = 4; i < data.length; i += 4) sum += Math.abs(data[i] - data[i - 4])
        return sum / (w * h)
      }
      const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + picture)).blob())
      return [
        edges((c) => c.drawImage(bitmap, -left, -top, innerWidth, innerHeight)),
        edges((c) => c.drawImage(img, box.left - left, box.top - top, box.width, box.height)),
      ]
    }, { picture, x, y })
    console.log('畫面銳利度', shown.toFixed(2), '原圖', source.toFixed(2))
    assert(source > 0.2, '量到的是空白，比不出清楚或模糊')
    assert(shown > source * 0.7, '停下後的畫面仍是放大的舊貼圖')
  }, { cached: true })
  // What the browser reports: milliseconds after the previous sample, then deltaX and deltaY.
  // macOS turns one slow notch into 4 pixels and accelerates from there. Windows reports
  // 100, 50 or 33 at a display scale of 100%, 200% or 300%. Fingers report every paint.
  const frame = 1000 / 60
  const push = (n, peak) =>
    Array.from({ length: n }, (_, i) => peak * Math.sin((Math.PI * (i + 0.7)) / (n + 0.4)) ** 1.5)
  const coast = (n, from) => Array.from({ length: n }, (_, i) => Math.max(1, Math.round(from * 0.9 ** i)))
  const spin = [1, 2, 4, 6, 8, 8, 6, 4, 2]
  // Recorded on a Mac at 30 paints a second: one steady turn, let go of twice.
  const turned = [[0, 3, 80], [99, 136, 400], [133, 164, 480], [232, 3, 80], [100, 171, 480], [33, 179, 480], [33, 187, 560]]
  const recorded = turned.map(([wait, deltaY, count]) => [wait || 60, 0, deltaY, count])
  // The same turn on a screen twice as fast, which hears of each half by itself.
  const halved = recorded.flatMap(([wait, , deltaY, count]) =>
    count < 160 ? [[wait, 0, deltaY, count]] : [[wait - 12, 0, deltaY / 2, count / 2], [12, 0, deltaY / 2, count / 2]],
  )
  const notches = [100, 50, 33].map((notch) => [
    '一般滑鼠（每格 ' + notch + '）',
    Array(7).fill([80, 0, notch]),
    'ctrlKey',
  ])
  // Fingers on Linux and on ChromeOS, with a first sample large enough for a notch.
  const swipe = [30, 47, 52, 41, 33, 26, 20, 15, 11, 8, 6, 4, 3, 2, 1, 1].map((v) => [frame, 0, v])
  const devices = [
    ...notches,
    ['Linux 滑鼠', Array(7).fill([80, 0, 120]), 'ctrlKey'],
    ['Linux 滑鼠轉快', [2, 1, 1, 2, 3, 2, 1].map((n) => [18, 0, 120 * n, 120 * n]), 'ctrlKey'],
    ['舊版 Linux 滑鼠', Array(7).fill([80, 0, 53]), 'ctrlKey'],
    ['Mac 滑鼠慢轉', Array(6).fill([110, 0, 4]), 'metaKey'],
    ['Mac 滑鼠一般轉', spin.map((n) => [60, 0, 4 * n]), 'metaKey'],
    // A fast spin arrives closer together than fingers do, yet stays a wheel.
    ['Mac 滑鼠轉快', spin.map((n) => [18, 0, 4 * n]), 'metaKey'],
    ['電腦很忙時 Mac 滑鼠一般轉', spin.map((n) => [60, 0, 4 * n]), 'metaKey', { busy: 45 }],
    ['Mac 滑鼠實錄', recorded, 'metaKey', { enlarged: 1.5 }],
    ['Mac 滑鼠實錄，螢幕快一倍', halved, 'metaKey', { enlarged: 1.5 }],
    // A gaming wheel reports a notch in parts, which must add up to that notch.
    ['一格分 4 筆的滑鼠', Array(20).fill([16, 0, 25, 30]), 'ctrlKey'],
    ['一格分 8 筆的滑鼠', Array(40).fill([16, 0, 12.5, 15]), 'ctrlKey'],
    ['觸控板捏合', push(30, 4).map((v) => [frame, 0, v]), 'ctrlKey', { fingers: true }],
    // A busy page hears the first samples as one, large like a notch. Small ones follow.
    ['電腦剛忙完的觸控板捏合', [36, ...push(20, 4)].map((v) => [frame, 0, v]), 'ctrlKey', { fingers: true }],
    // The key is let go while the page still coasts. That tail must not turn into a pan.
    [
      '觸控板兩指滑',
      [...push(16, 20), ...coast(24, 12)].map((v) => [frame, 0, v]),
      'metaKey',
      { fingers: true, hold: 24 },
    ],
    ['Linux 觸控板兩指滑', swipe, 'metaKey', { fingers: true, per: 1 }],
    ['Mac 觸控板兩指甩', swipe, 'metaKey', { fingers: true }],
    ['ChromeOS 觸控板兩指滑', swipe, 'metaKey', { fingers: true, per: 120 / 53 }],
    ['一般滑鼠捲動', Array(6).fill([90, 0, 100])],
    ['Linux 滑鼠捲動', Array(6).fill([90, 0, 120])],
    ['Mac 滑鼠捲動', spin.map((n) => [60, 0, 4 * n])],
    ['觸控板兩指捲動', [...push(16, 30), ...coast(24, 20)].map((v) => [frame, v / 3, v]), '', { fingers: true }],
    ['Linux 觸控板兩指捲動', swipe, '', { fingers: true, per: 1 }],
  ]
  for (const [name, samples, key, { fingers, hold = Infinity, busy = 0, per = 3, enlarged = 1 } = {}] of devices)
    await test(name + (key ? '縮放' : '') + '：連續、跟手、不倒退，游標下的位置不動', async ({ page, box, pane }) => {
      // One paint of a wheel covers part of a notch. Fingers already move in small steps.
      const pinched = (v) => Math.min(v * 0.01, 0.14 + v * 0.003, 0.5)
      const slid = (v) => Math.min(v * 0.003, 0.1 + v * 0.001, 0.4)
      // Whatever the system makes of a notch, each zooms by about the same.
      const stepped = (steps) => Math.min(steps * 0.25, 0.22 + steps * 0.03, 0.32)
      let last = { steps: 0, by: 0 }
      const steps = samples.map(([wait, , , count = 120], i) => {
        const shared = i ? Math.max(0, 1 - wait / 30) : 0
        const steps = last.steps * shared + (count * enlarged) / 120
        const by = stepped(steps) - last.by * shared
        last = { steps, by: stepped(steps) }
        return by
      })
      const wanted = !key
        ? samples.map(([, , v]) => v)
        : fingers
          ? samples.map(([, , v]) => (key === 'metaKey' ? slid : pinched)(v))
          : steps
      const total = wanted.reduce((sum, v) => sum + v)
      if (key) await leaveRoom({ page, box, pane }, total)
      const a = await box()
      const at = { x: Math.round(a.x + a.width * 0.4), y: Math.round(a.y + a.height * 0.45) }
      await page.mouse.move(at.x, at.y)
      await enlarge(page, enlarged)
      // A pinch claims Ctrl without the key. A wheel zooms with the key held.
      const held = key === 'ctrlKey' && !fingers
      if (held) await page.keyboard.down('Control')
      const run = await page.evaluate(
        async ({ at, samples, key, fingers, hold, busy, per }) => {
          const pane = document.querySelector('.uf-scroll')
          const world = pane.querySelector('.uf-world')
          const read = () => {
            const { left, top } = world.getBoundingClientRect()
            return { left, top, scale: new DOMMatrix(world.style.transform).a }
          }
          const inside = (view, x) => [(x - view.left) / view.scale, (at.y - view.top) / view.scale]
          const next = async () => {
            const time = await new Promise(requestAnimationFrame)
            const free = performance.now() + busy
            while (performance.now() < free);
            return time
          }
          // Chromium counts a notch or a pinch as 120, and a finger's pixel as 3 on a Mac.
          const ticks = (v, count = 120) => (fingers && key !== 'ctrlKey' ? Math.round(-per * v) : -count * Math.sign(v))
          const steps = []
          const first = read()
          let before = first
          let sent = 0
          let layered = false
          let drift = 0
          let time = await next()
          let due = time + samples[0][0]
          let spot = at.x
          for (let quiet = 0; quiet < 12;) {
            // A busy machine paints late. The hand does not wait for it.
            const heard = sent
            while (sent < samples.length && time >= due - 4) {
              const [, deltaX, amount, count] = samples[sent]
              const deltaY = key ? -amount : amount
              // Turning a wheel nudges the mouse. It must not lose zoom or drift.
              spot = at.x + (sent % 2)
              const event = new WheelEvent('wheel', {
                clientX: spot,
                clientY: at.y,
                deltaX,
                deltaY,
                wheelDeltaX: ticks(deltaX, count),
                wheelDeltaY: ticks(deltaY, count),
                [key]: sent < hold,
                bubbles: true,
                cancelable: true,
              })
              // Devices stamp the moment the hand moved, not when a busy page hears of it.
              Object.defineProperty(event, 'timeStamp', { value: due })
              pane.dispatchEvent(event)
              if (++sent < samples.length) due += samples[sent][0]
            }
            const prior = time
            time = await next()
            const now = read()
            layered ||= getComputedStyle(world).willChange !== 'auto'
            if (key) {
              const p = inside(before, spot),
                q = inside(now, spot)
              drift = Math.max(drift, Math.hypot(p[0] - q[0], p[1] - q[1]) * now.scale)
            }
            steps.push({
              step: key ? Math.log(now.scale / before.scale) : before.top - now.top,
              turning: sent > 1 && sent < samples.length,
              done: sent === samples.length,
              took: time - prior,
              arrived: sent - heard,
            })
            const moved = now.scale !== before.scale || now.top !== before.top
            quiet = sent === samples.length && !moved ? quiet + 1 : 0
            before = now
          }
          return {
            steps,
            layered,
            drift,
            total: key ? Math.log(before.scale / first.scale) : first.top - before.top,
            side: first.left - before.left,
          }
        },
        { at, samples, key, fingers, hold, busy, per },
      )
      if (held) await page.keyboard.up('Control')
      const turning = run.steps.filter((s) => s.turning).map((s) => s.step)
      // What one paint in time covers of one notch. A paint that skips one covers twice as
      // much, and notches that arrive at once after a hang are caught up together.
      const smooth = run.steps.flatMap((s, i) => {
        const together = Math.max(1, ...run.steps.slice(Math.max(0, i - 9), i + 1).map((one) => one.arrived))
        return s.took < 34 ? [s.step / together / Math.max(1, Math.round(s.took / frame))] : []
      })
      const tail = run.steps.filter((s) => s.done && s.step > total * 0.001).length
      const unit = (v) => (key ? (100 * v).toFixed(1) + '%' : v.toFixed(1) + 'px')
      console.log(
        name,
        '每格畫面',
        unit(Math.min(...turning)) + '~' + unit(Math.max(...turning)),
        '共',
        unit(run.total) + '/' + unit(total),
        '停手後',
        tail,
        '格 游標處偏移',
        run.drift.toFixed(3),
      )
      assert(Math.min(...run.steps.map((s) => s.step)) >= -0.001, '畫面倒退')
      if (!fingers) {
        assert(Math.min(...turning) > 0, '滾輪還在轉，畫面卻停住')
        // A machine too busy to paint in time has to cover more in one frame.
        // So does a spin that brings a notch with every paint.
        if (samples[0][0] > 2 * frame) assert(Math.max(0, ...smooth) < Math.max(...wanted) * 0.7, '一格滾輪在單一畫面內跳完')
      }
      assert(run.total > total * 0.98 && run.total < total * 1.02, '沒有走到該到的位置')
      if (fingers) assert(tail <= 4, '手指停了畫面還在滑')
      if (!key) near(run.side - samples.reduce((sum, [, v]) => sum + v, 0), 0, '左右捲動')
      assert(run.drift < 0.1, '游標下的位置跑掉 ' + run.drift.toFixed(2) + ' px')
      assert(!run.layered, '移動中畫的是縮放前的貼圖，停下時文字會再挪一次')
    })
  // One notch reads differently on every system, and enlarging the page divides
  // what it reads. It must zoom by a quarter all the same, and fingers never like it.
  const readings = [
    ['Windows 滑鼠', { delta: 100, count: 120 }],
    // The page hears of no key while the address bar has the focus.
    ['Windows 滑鼠，焦點在網址列', { delta: 100, count: 120, unheard: true }],
    ['Windows 滑鼠，螢幕 250%', { delta: 40, count: 120 }],
    ['Linux 滑鼠', { delta: 120, count: 120 }],
    ['舊版 Linux 滑鼠', { delta: 53, count: 120 }],
    ['Mac 滑鼠慢轉', { delta: 4, count: 120 }],
    // A finer wheel reports a notch in parts, which can count like fingers.
    ['Windows 滑鼠，一格分 2 筆', { delta: 100, count: 120, parts: 2 }],
    ['Windows 滑鼠，一格分 8 筆', { delta: 100, count: 120, parts: 8 }],
    ['Windows 滑鼠，螢幕 250%，一格分 4 筆', { delta: 40, count: 120, parts: 4 }],
    ['Linux 滑鼠，一格分 2 筆', { delta: 120, count: 120, parts: 2 }],
    ['Linux 滑鼠，一格分 8 筆', { delta: 120, count: 120, parts: 8 }],
    ['Linux 滑鼠，一格分 15 筆', { delta: 120, count: 120, parts: 15 }],
    // A busy machine hears of several parts at once, which once passed for a notch
    // on a page enlarged to 133% or 114%.
    ['Windows 滑鼠，一格分 8 筆，第一筆併成 90', { delta: 100, count: 120, parts: 8, merged: [6] }],
    ['Windows 滑鼠，一格分 8 筆，每筆併成 90', { delta: 100, count: 120, parts: 8, merged: [6, 6, 6, 6, 6] }],
    ['Windows 滑鼠，一格分 8 筆，第一筆併成 105', { delta: 100, count: 120, parts: 8, merged: [7] }],
    // This passes for a notch at 150% until the next sample, so the first one counts in
    // full. Four notches then make 31.1% each, and 45.5% if what follows changed nothing.
    ['Windows 滑鼠，一格分 12 筆，第一筆併成 80', { delta: 100, count: 120, parts: 12, merged: [8], most: 32 }],
    ['Windows 觸控板兩指滑', { delta: 9, count: 9, fingers: true }],
    ['Linux 觸控板兩指滑', { delta: 9, count: 9, fingers: true }],
    // Fingers may begin with just what a part of a notch moves.
    ['Linux 觸控板兩指滑，第一筆剛好像一格的十二分之一', { delta: 9, count: 9, fingers: true, merged: [10 / 9] }],
    ['ChromeOS 觸控板兩指滑', { delta: 9, count: (9 * 120) / 53, fingers: true }],
    ['Mac 觸控板兩指滑', { delta: 9, count: 27, fingers: true }],
    ['觸控板捏合', { delta: 2.5, count: 120, fingers: true, pinch: true }],
    ['觸控板捏合，真的按住 Ctrl', { delta: 2.5, count: 120, fingers: true, pinch: true, unheard: false }],
  ]
  // Turns the wheel or slides the fingers, and tells how far each notch or sample zooms.
  const zoomedBy = (canvas, at, name, { delta, count, fingers, parts = 1, merged = [] }, enlarged) =>
    canvas.evaluate(
      async ({ at, delta, count, wait, samples, parts, merged, system }) => {
        // Chromium counts the fingers alike on Windows, whatever they count elsewhere.
        const userAgent = `Mozilla/5.0 (${system}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36`
        Object.defineProperty(navigator, 'userAgent', { configurable: true, value: userAgent })
        const pane = document.querySelector('.uf-scroll')
        const scale = () => new DOMMatrix(pane.querySelector('.uf-world').style.transform).a
        const first = scale()
        let due = performance.now()
        let sent = 0
        for (let i = 0; sent < samples; i++) {
          const together = merged[i] ?? 1
          sent += together
          const event = new WheelEvent('wheel', {
            clientX: at.x,
            clientY: at.y,
            // Chromium keeps the fraction of a delta and drops that of a count.
            deltaY: -delta * together,
            wheelDeltaY: Math.trunc(count * together),
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          })
          Object.defineProperty(event, 'timeStamp', { value: (due += wait * together) })
          pane.dispatchEvent(event)
          while (performance.now() < due) await new Promise(requestAnimationFrame)
        }
        while (pane.dataset.animating) await new Promise(requestAnimationFrame)
        return (Math.log(scale() / first) / sent) * parts
      },
      {
        at,
        system: name.startsWith('Windows') ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64',
        delta: delta / parts / enlarged,
        count: count / parts / enlarged,
        parts,
        merged,
        ...(fingers ? { wait: frame, samples: 12 } : { wait: 100 / parts, samples: 4 * parts }),
      },
    )
  await test('每種滾輪在任何網頁縮放下，一格都放大約四分之一，手指不受影響', async ({ page, button, box }) => {
    const table = {}
    for (const [name, reading] of readings) {
      const { delta, fingers, parts, merged, most = 30, pinch, unheard = pinch } = reading
      for (const enlarged of merged ? [1] : [0.67, 0.75, 1, 1.1, 1.25, 1.5, 2, 3, 5]) {
        // Little is left then of a count without its fraction.
        if (parts === 15 && enlarged > 2) continue
        await enlarge(page, enlarged)
        await button('全圖').click()
        const a = await box()
        const at = { x: Math.round(a.x + a.width / 2), y: Math.round(a.y + a.height / 2) }
        await page.mouse.move(at.x, at.y)
        if (!unheard) await page.keyboard.down('Control')
        const zoomed = await zoomedBy(page, at, name, reading, enlarged)
        if (!unheard) await page.keyboard.up('Control')
        const percent = 100 * (Math.exp(zoomed) - 1)
        ;(table[name] ??= []).push(percent.toFixed(1) + '%')
        const where = name + '，網頁 ' + Math.round(100 * enlarged) + '%'
        if (!fingers) assert(percent > 25 && percent < most, where + '，一格放大 ' + percent.toFixed(1) + '%')
        else {
          const wanted = 100 * (Math.exp((delta / enlarged) * 0.01) - 1)
          assert(Math.abs(percent - wanted) < 0.1, where + '，每次放大 ' + percent.toFixed(2) + '%，應為 ' + wanted.toFixed(2) + '%')
        }
      }
    }
    console.log('每格或每次放大，網頁 67% / 75% / 100% / 110% / 125% / 150% / 200% / 300% / 500%（第一筆併起來的只有 100%）')
    for (const [name, row] of Object.entries(table)) console.log(' ', name, row.join(' / '))
  })
  // Some companies run the browser on another machine and send only its pictures. The page
  // there keeps the width of its window, however far the reader enlarged what they see.
  await test('瀏覽器跑在別台電腦、只傳畫面回來，本機放大到 150% 一格也放大約四分之一', async ({ page, button, box }) => {
    await enlarge(page, 1)
    const table = {}
    for (const [name, reading] of readings) {
      // On Linux a notch counts just like fingers do, and nothing tells them apart.
      if (reading.parts || ['Linux 滑鼠', '舊版 Linux 滑鼠'].includes(name)) continue
      for (const enlarged of [1, 1.1, 1.25, 1.5]) {
        await button('全圖').click()
        const a = await box()
        const at = { x: Math.round(a.x + a.width / 2), y: Math.round(a.y + a.height / 2) }
        await page.mouse.move(at.x, at.y)
        const heard = !reading.unheard && !reading.pinch
        if (heard) await page.keyboard.down('Control')
        const percent = 100 * (Math.exp(await zoomedBy(page, at, name, reading, enlarged)) - 1)
        if (heard) await page.keyboard.up('Control')
        ;(table[name] ??= []).push(percent.toFixed(1) + '%')
        const where = name + '，本機 ' + Math.round(100 * enlarged) + '%'
        const wanted = 100 * (Math.exp((reading.delta / enlarged) * 0.01) - 1)
        if (reading.fingers) assert(Math.abs(percent - wanted) < 0.1, where + '，每次放大 ' + percent.toFixed(2) + '%')
        else assert(percent > 28 && percent < 29, where + '，一格放大 ' + percent.toFixed(1) + '%')
      }
    }
    console.log('只傳畫面回來，每格或每次放大，本機 100% / 110% / 125% / 150%')
    for (const [name, row] of Object.entries(table)) console.log(' ', name, row.join(' / '))
  })
  // Within the page of another site the canvas cannot tell how far the reader enlarged it.
  await test('嵌在別的網頁裡，網頁 100% 到 150% 一格也放大約四分之一', async ({ page }) => {
    await page.evaluate((url) => {
      const inner = document.createElement('iframe')
      Object.assign(inner, { src: url, name: 'inner' })
      Object.assign(inner.style, { border: 0, width: '100vw', height: '100vh' })
      document.body.append(inner)
      inner.scrollIntoView()
    }, url.href)
    const box = page.locator('iframe[name=inner]')
    const inner = page.frameLocator('iframe[name=inner]')
    await inner.locator(start).first().waitFor()
    const canvas = await (await box.elementHandle()).contentFrame()
    // Nor how large a part of a notch is.
    for (const [name, reading] of readings.filter(([, { parts }]) => !parts))
      for (const enlarged of reading.fingers ? [1] : [1, 1.1, 1.5]) {
        await inner.getByRole('button', { name: '全圖', exact: true }).click()
        await inner.locator('.uf-scroll[data-animating]').waitFor({ state: 'detached' })
        const at = { x: viewport.width / 2, y: viewport.height / 2 }
        const { x, y } = await box.boundingBox()
        await page.mouse.move(x + at.x, y + at.y)
        const heard = !reading.unheard && !reading.pinch
        if (heard) await page.keyboard.down('Control')
        const percent = 100 * (Math.exp(await zoomedBy(canvas, at, name, reading, enlarged)) - 1)
        if (heard) await page.keyboard.up('Control')
        const where = name + '，嵌在網頁 ' + Math.round(100 * enlarged) + '%'
        const wanted = 100 * (Math.exp((reading.delta / enlarged) * 0.01) - 1)
        if (reading.fingers) assert(Math.abs(percent - wanted) < 0.1, where + '，每次放大 ' + percent.toFixed(2) + '%')
        else assert(percent > 28 && percent < 29, where + '，一格放大 ' + percent.toFixed(1) + '%')
      }
  })
  await test('兩指捲到一半才按 ⌘，從那一下起就縮放', async ({ page, box }) => {
    const a = await box()
    const at = { x: Math.round(a.x + a.width * 0.4), y: Math.round(a.y + a.height * 0.45) }
    await page.mouse.move(at.x, at.y)
    const zoomed = await page.evaluate(
      async ({ at, frame }) => {
        const pane = document.querySelector('.uf-scroll')
        const scale = () => new DOMMatrix(pane.querySelector('.uf-world').style.transform).a
        const first = scale()
        let due = performance.now()
        for (let i = 0; i < 60; i++) {
          const event = new WheelEvent('wheel', {
            clientX: at.x,
            clientY: at.y,
            deltaY: -4,
            wheelDeltaY: 12,
            metaKey: i >= 20,
            bubbles: true,
            cancelable: true,
          })
          Object.defineProperty(event, 'timeStamp', { value: (due += frame) })
          pane.dispatchEvent(event)
          await new Promise(requestAnimationFrame)
        }
        for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame)
        return Math.log(scale() / first)
      },
      { at, frame },
    )
    const wanted = 40 * 4 * 0.003
    console.log('按住 ⌘ 之後縮放', zoomed.toFixed(3) + '/' + wanted.toFixed(3))
    assert(Math.abs(zoomed - wanted) < wanted * 0.02, '按住 ⌘ 還在捲動，沒有縮放')
  })
  await test('滾輪轉轉停停，游標所在的畫面都沒有藍框', async ({ page, image, box }) => {
    await box()
    const { x, y } = await onImage(image)
    await page.mouse.move(x - 1, y)
    await page.mouse.move(x, y)
    const seen = await page.evaluate(
      async ({ x, y }) => {
        const pane = document.querySelector('.uf-scroll')
        const frame = pane.querySelector('.uf-frame:hover')
        const seen = new Set()
        for (let i = 0; i < 60; i++) {
          // Longer than the pause that ends a gesture.
          if (i % 20 === 0)
            pane.dispatchEvent(
              new WheelEvent('wheel', {
                clientX: x,
                clientY: y,
                deltaY: -4,
                metaKey: true,
                bubbles: true,
                cancelable: true,
              }),
            )
          await new Promise(requestAnimationFrame)
          const { outlineWidth, outlineColor } = getComputedStyle(frame.querySelector('.uf-edge'))
          seen.add(outlineWidth + ' ' + outlineColor)
        }
        return [...seen]
      },
      { x, y },
    )
    assert.equal(seen.length, 1, '外框忽有忽無 ' + seen)
    assert(seen[0].startsWith('1px '), '滾輪途中出現藍框 ' + seen)
  })
  await test('縮放途中收起備註提示，停下後游標還在編號上才再顯示', async ({ page, box }) => {
    const hint = page.locator('.uf-note-tip:not([data-state=closed])')
    const pins = page.locator('.uf-pin')
    if (!(await pins.count())) return console.log('流程沒有備註')
    const pin = pins.first()
    await pin.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }))
    await box()
    const at = await pin.boundingBox()
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
    await hint.waitFor()
    await page.keyboard.down('Control')
    const seen = []
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, i < 6 ? -40 : 40)
      await page.waitForTimeout(40) // 固定等待：滾輪每格之間的間隔
      if (i) seen.push(await page.locator('.uf-scroll[data-animating]').count(), await hint.count())
    }
    await page.keyboard.up('Control')
    assert.deepEqual(seen, seen.map((_, i) => (i % 2 ? 0 : 1)), '縮放途中提示擋住畫面')
    await box()
    if (await pin.evaluate((el) => el.matches(':hover'))) await hint.waitFor()
    // 鍵盤停在編號上按 + 縮放：途中收起，停下後要回來（只看滑鼠會讓提示一去不回）
    await page.mouse.move(2, 2)
    await pin.focus()
    await page.keyboard.press('Shift')
    await hint.waitFor()
    await page.keyboard.press('+')
    await box()
    await hint.waitFor()
    // 讀屏念名稱與描述，有一個含備註全文就念得到。名稱已經含全文時，提示不再掛成描述（tooltip.spec.md「A11y 預設」）。
    // 備註有好幾段時，提示裡是換行，名稱裡念成空白，所以空白先併成一格再比
    const session = await page.context().newCDPSession(page)
    const { root } = await session.send('DOM.getDocument')
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.uf-pin:focus' })
    const { nodes } = await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
    const said = [nodes[0].name, nodes[0].description].map((part) => (part?.value ?? '').replace(/\s+/g, ' '))
    const note = (await hint.innerText()).replace(/\s+/g, ' ').trim()
    assert.ok(note && said.some((part) => part.includes(note)), '縮放後讀屏讀不到備註全文「' + note + '」，只讀到 ' + JSON.stringify(said))
  })
  for (const key of ['Control', 'Meta']) {
    await test(key + ' + 滾輪以指標放大', async ({ page, box }) => {
      const a = await box()
      const x = Math.round(a.x + a.width * 0.4),
        y = Math.round(a.y + a.height * 0.45)
      await page.mouse.move(x, y)
      await page.keyboard.down(key)
      await page.mouse.wheel(0, -150)
      await page.keyboard.up(key)
      anchor(a, await box(), x, y)
    })
    await test('空白鍵拖曳途中用 ' + key + ' 縮放', async ({ page, pane, image, box }) => {
      const v = await pane.boundingBox()
      const x = Math.round(v.x + v.width / 3)
      const y = Math.round(v.y + v.height / 2)
      await page.mouse.move(x - 50, y)
      await page.keyboard.down('Space')
      await page.mouse.down()
      await page.mouse.move(x, y)
      const a = await box()
      await page.keyboard.down(key)
      await page.mouse.wheel(0, -100)
      await page.keyboard.up(key)
      const b = await box()
      anchor(a, b, x, y)
      // 平移後瀏覽器會重新捨入左右座標。直接比對縮放矩陣與圖片原有尺寸。
      const magnification = () =>
        image.evaluate((el) => {
          const world = el.closest('.uf-world')
          const { a, b, c, d } = new DOMMatrixReadOnly(world.style.transform)
          return [a, b, c, d, el.offsetWidth, el.offsetHeight]
        })
      const zoomed = await magnification()
      await page.mouse.move(x + 38, y - 25)
      const moved = await box()
      const dragged = await magnification()
      await page.mouse.up()
      await page.keyboard.up('Space')
      const released = await box()
      for (const [end, zoom] of [[moved, dragged], [released, await magnification()]]) {
        assert.deepEqual(zoom, zoomed, '拖曳或放開時倍率被重設')
        // DOMRect 的寬度由兩個單精度邊界相減。另驗最終可見寬度，不接受超過座標捨入的偏差。
        const roundoff = (r) => (Math.abs(r.x) + Math.abs(r.x + r.width)) * 2 ** -24
        assert.ok(Math.abs(end.width - b.width) <= roundoff(b) + roundoff(end), '圖片寬度改變')
        sameScale(b, end)
        near(end.x - b.x - 38, end.y - b.y + 25, '縮放後繼續拖曳')
      }
    })
  }
  await test('按下後滾動，放開不誤點', async ({ page, image, box }) => {
    const a = await box()
    const { x, y } = await onImage(image)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.wheel(0, 12)
    await page.mouse.up()
    const b = await box()
    near(b.x - a.x, b.y - a.y + 12, '按下後滾動')
  })
  await test('游標在畫布內時，鍵盤加減對準游標', async ({ page, pane, box }) => {
    await pane.focus()
    const v = await pane.boundingBox()
    const x = Math.round(v.x + v.width * 0.27),
      y = Math.round(v.y + v.height * 0.46)
    await page.mouse.move(x, y)
    const a = await box()
    await page.keyboard.press('+')
    await page.keyboard.press('+')
    anchor(a, await box(), x, y)
    await page.keyboard.press('-')
    await page.keyboard.press('-')
    const b = await box()
    near(b.x - a.x, b.y - a.y, '鍵盤往返')
    assert.ok(Math.abs(a.width - b.width) < 0.01)
  })
  // As many notches back always find the picture where it was, however fast the hand turns.
  // From the first one back it never moves on the way it came.
  await test('滾輪往前幾格再往回幾格，反向就停、回到原處', async ({ page, button, box }) => {
    for (const zoom of [true, false])
      for (const wait of [40, 60, 80, 110, 150]) {
        await button('全圖').click()
        const a = await box()
        const [x, y] = [Math.round(a.x + a.width * 0.4), Math.round(a.y + a.height * 0.45)]
        await page.mouse.move(x, y)
        if (zoom) await page.keyboard.down('Control')
        const on = await page.locator('.uf-scroll').evaluate(
          async (pane, { x, y, wait, zoom }) => {
            const world = pane.querySelector('.uf-world')
            const read = () => (zoom ? 1000 * Math.log(new DOMMatrix(world.style.transform).a) : -world.getBoundingClientRect().top)
            let due = performance.now()
            let turned
            let on = 0
            for (const way of [1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1]) {
              if (way < 0) turned ??= read()
              const event = new WheelEvent('wheel', {
                clientX: x,
                clientY: y,
                deltaY: way * (zoom ? -100 : 100),
                wheelDeltaY: way * (zoom ? 120 : -120),
                ctrlKey: zoom,
                bubbles: true,
                cancelable: true,
              })
              Object.defineProperty(event, 'timeStamp', { value: due })
              pane.dispatchEvent(event)
              due += wait
              while (performance.now() < due) {
                await new Promise(requestAnimationFrame)
                if (turned !== undefined) on = Math.max(on, read() - turned)
              }
            }
            return on
          },
          { x, y, wait, zoom },
        )
        if (zoom) await page.keyboard.up('Control')
        const b = await box()
        const off = Math.max(
          Math.abs(a.x - b.x),
          Math.abs(a.y - b.y),
          Math.abs(a.x + a.width - b.x - b.width),
          Math.abs(a.y + a.height - b.y - b.height),
        )
        const what = (zoom ? '縮放' : '平移') + '，每格隔 ' + wait + ' ms'
        console.log(what, '往前 6 格再往回 6 格，差', off.toFixed(2), 'px，反向後還往前', on.toFixed(2), zoom ? '‰' : 'px')
        assert(off < 1, `${what}，回不到原處，差 ${off.toFixed(0)} px`)
        assert(on < 0.5, `${what}，反向後還往原方向走 ${on.toFixed(1)} ${zoom ? '‰' : 'px'}`)
      }
  })
  await test('留白處縮放與反向拖曳', async ({ page, pane, button, box }) => {
    await button('適合視窗').click()
    await box()
    const v = await pane.boundingBox()
    const x = Math.round(v.x + v.width * 0.06)
    const y = Math.round(v.y + v.height / 2)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + Math.round(v.width * 0.85), y, { steps: 5 })
    await page.mouse.up()
    const a = await box()
    await page.mouse.move(x, y)
    await page.keyboard.down('Control')
    for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -100)
    await page.keyboard.up('Control')
    const b = await box()
    anchor(a, b, x, y)
    await page.mouse.down()
    await page.mouse.move(x + 300, y)
    const far = await box()
    await page.mouse.move(x + 280, y)
    const back = await box()
    await page.mouse.up()
    near(far.x - b.x - 300, far.y - b.y, '超出原邊界')
    near(back.x - far.x + 20, back.y - far.y, '立即反向')
  })
  await test('同一幀交錯小數平移與縮放', async ({ pane, box }) => {
    const a = await box()
    const { x, y, reads } = await pane.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const { x, y } = window.besideLabels(Math.round(r.x + r.width * 0.63), Math.round(r.y + r.height * 0.41))
      const wheel = (deltaX, deltaY, ctrlKey = false) => {
        const init = { clientX: x, clientY: y, deltaX, deltaY, ctrlKey, bubbles: true, cancelable: true }
        el.dispatchEvent(new WheelEvent('wheel', init))
      }
      for (let i = 0; i < 8; i++) wheel(0.375, -0.625)
      const rect = el.getBoundingClientRect
      let reads = 0
      el.getBoundingClientRect = () => {
        reads++
        return rect.call(el)
      }
      try {
        for (let i = 0; i < 8; i++) wheel(0, -7.5, true)
      } finally {
        delete el.getBoundingClientRect
      }
      for (let i = 0; i < 8; i++) wheel(1.375, 0.875)
      return { x, y, reads }
    })
    assert.ok(reads <= 1, '同一幀重複量測畫布 ' + reads + ' 次')
    const b = await box()
    // First subtract the pan before zoom, then undo the final pan in screen pixels.
    anchor({ ...a, x: a.x - 3, y: a.y + 5 }, { ...b, x: b.x + 11, y: b.y + 7 }, x, y)
  })
  await test('縮放時不重寫畫面外的控制項，平移進入的第一幀就要對齊', async ({ pane, box, button }) => {
    // Exercise the full-size caption/arrow range even on a very long overview.
    await button('原尺寸').click()
    await box()
    const result = await pane.evaluate(async (el) => {
      const world = el.querySelector('.uf-world')
      const heading = world.querySelector('.uf-frame h3')
      const wire = world.querySelector('[marker-end]')
      const view = el.getBoundingClientRect()
      const x = Math.round(view.left + view.width / 2)
      const y = Math.round(view.top + view.height / 2)
      const wheel = (deltaX, deltaY, ctrlKey = false) => {
        el.dispatchEvent(
          new WheelEvent('wheel', {
            clientX: x,
            clientY: y,
            deltaX,
            deltaY,
            ctrlKey,
            bubbles: true,
            cancelable: true,
          }),
        )
        return arrive()
      }
      // Follow the glide to its end without waiting for the gesture to settle.
      // Whatever slides into view has to be right in every one of its paints.
      let worst = 0
      const arrive = async () => {
        for (let last = '', same = 0, i = 0; same < 2 && i < 120; i++) {
          await new Promise(requestAnimationFrame)
          const { transform } = world.style
          same = transform === last ? same + 1 : 0
          last = transform
          const box = heading.getBoundingClientRect()
          const scale = new DOMMatrix(transform).a
          if (box.right > view.left && box.left < view.right && box.bottom > view.top && box.top < view.bottom)
            worst = Math.max(worst, Math.abs(Number(heading.style.scale) * scale - 1))
        }
      }
      // Pan horizontally out of the diagram, retaining the same journey rows.
      await wheel(-8 * world.scrollWidth, 0)
      let writes = 0
      const observer = new MutationObserver((rows) => (writes += rows.length))
      for (const item of world.querySelectorAll('.uf-summary, h3, .uf-dot, .uf-action, marker'))
        observer.observe(item, {
          attributes: true,
          attributeFilter: ['style', 'markerWidth', 'markerHeight'],
        })
      await wheel(0, -45, true)
      observer.disconnect()
      const scale = world.getBoundingClientRect().width / world.offsetWidth
      const rect = heading.getBoundingClientRect()
      await wheel(rect.left - x, rect.bottom - y)
      const label = Number(heading.style.scale) * scale
      const arrow = []
      if (wire) {
        const tip = wire.getPointAtLength(wire.getTotalLength()).matrixTransform(wire.getScreenCTM())
        await wheel(tip.x - x, tip.y - y)
        const id = wire.getAttribute('marker-end').slice(5, -1)
        const marker = document.getElementById(id)
        arrow.push(marker.markerWidth.baseVal.value * scale, marker.markerHeight.baseVal.value * scale)
      }
      return { writes, scale, label, worst, arrow, moving: !!el.dataset.animating }
    })
    console.log('畫面外縮放', JSON.stringify(result))
    assert.ok(result.moving && result.scale > 1, '未量到手勢中的縮放')
    assert.equal(result.writes, 0, '不應重寫不可見的文字與箭頭')
    assert.ok(Math.abs(result.label - 1) < 0.001 && result.worst < 0.001, '標題倍率錯誤')
    for (const side of result.arrow) assert.ok(Math.abs(side - 12) < 0.001, '箭頭倍率錯誤')
  })
  await test('連續縮放、跨角縮小與適合視窗', async ({ page, box, pane, button }) => {
    await button('適合視窗').click()
    const v = await pane.boundingBox()
    const a = await box()
    const beside = (u, w) =>
      page.evaluate(
        ([x, y]) => window.besideLabels(x, y),
        [Math.round(v.x + v.width * u), Math.round(v.y + v.height * w)],
      )
    const { x, y } = await beside(0.04, 0.06)
    await page.mouse.move(x, y)
    await page.keyboard.down('Control')
    for (let i = 0; i < 18; i++) await page.mouse.wheel(0, -55)
    const b = await box()
    anchor(a, b, x, y)
    const { x: right, y: bottom } = await beside(0.96, 0.93)
    await page.mouse.move(right, bottom)
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 300)
    await page.keyboard.up('Control')
    const c = await box()
    anchor(c, b, right, bottom)
    const current = page.locator('.uf-journey').filter({ has: page.locator('[data-step]') })
    await button('適合視窗').click()
    await box()
    const deviation = await current.evaluateAll((sections) => {
      const v = document.querySelector('.uf-scroll').getBoundingClientRect()
      return Math.min(
        ...sections.map((el) => {
          const r = el.getBoundingClientRect()
          return Math.hypot(r.x + r.width / 2 - v.x - v.width / 2, r.y - v.y)
        }),
      )
    })
    near(deviation, 0, '找回流程')
  })
  for (const touch of [false, true])
    await test(
      (touch ? '觸控' : '點擊') + '標題，那張畫面就放到最適合畫布的大小',
      async ({ page, pane, button }) => {
        const fitted = (step) =>
          pane.evaluate(async (el, step) => {
            for (let i = 0, still = 0; i < 200 && still < 6; i++) {
              await new Promise(requestAnimationFrame)
              still = el.dataset.animating ? 0 : still + 1
            }
            const v = el.getBoundingClientRect()
            const frame = el.querySelector('[data-step="' + step + '"]')
            const f = frame.getBoundingClientRect()
            const top = frame.querySelector('h3').getBoundingClientRect().top
            const inside = f.left >= v.left && f.right <= v.right && top >= v.top && f.bottom <= v.bottom
            const own = f.width / frame.querySelector('img').width
            return {
              inside,
              share: Math.max(f.width / v.width, (f.bottom - top) / v.height, own),
              aside: Math.abs(f.left + f.width / 2 - v.left - v.width / 2),
            }
          }, step)
        const check = (at, name) => {
          assert(at.inside, name + '，畫面或標題超出畫布')
          assert(at.share > 0.85, name + '，畫面只佔 ' + at.share.toFixed(2))
          assert(at.aside < 1.5, name + '，畫面偏離中央 ' + at.aside.toFixed(1) + ' px')
        }
        for (const step of [graph.start, Object.keys(graph.nodes).at(-1)]) {
          await button('全圖').click()
          const title = page.locator('[data-step="' + step + '"] .uf-title').first()
          await (touch ? title.tap() : title.click())
          check(await fitted(step), '點標題後')
        }
        const last = Object.keys(graph.nodes).at(-1)
        await page.setViewportSize({ width: 900, height: 700 })
        check(await fitted(last), '改變視窗大小後')
        await page.setViewportSize(viewport)
        check(await fitted(last), '改回視窗大小後')
      },
      { hasTouch: touch },
    )
  // Titles, numbers and headings keep their size while the plane grows. Zooming
  // on one must keep it under the pointer, not the plane that lies behind it.
  await test('指著標題、編號或動作縮放，指著的東西留在游標下', async ({ page, pane, button }) => {
    const labels = { 流程標題: '.uf-summary h2', 畫面標題: '.uf-frame h3 .uf-title', 外開按鈕: '.uf-frame h3 .uf-play', 編號: '.uf-pin .uf-number', 動作: '.uf-action' }
    const pointed = new Set()
    for (const [name, selector] of Object.entries(labels))
      for (const view of ['全圖', '原尺寸']) {
        await button(view).click()
        await pane.evaluate(async (el, selector) => {
          while (el.dataset.animating) await new Promise(requestAnimationFrame)
          // At its real size the plane shows one screen and few of the labels.
          if (selector) el.querySelector(selector)?.scrollIntoView({ block: 'center', inline: 'center' })
          await new Promise(requestAnimationFrame)
          // Titles make room for their numbers in a short transition of its own.
          await Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished))
        }, view === '原尺寸' && selector)
        const at = await pane.evaluate((el, selector) => {
          const v = el.getBoundingClientRect()
          for (const label of el.querySelectorAll(selector)) {
            const r = label.getBoundingClientRect()
            const x = Math.round(r.left + r.width * 0.8)
            const y = Math.round(r.top + r.height / 2)
            if (x < v.left + 8 || x > v.right - 8 || y < v.top + 8 || y > v.bottom - 8) continue
            if (!label.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
            // Another label may lie on top. The pointer then means that one.
            const top = document.elementFromPoint(x, y)
            if (!top || !(label.contains(top) || top.contains(label))) continue
            window.pointed = label
            return { x, y }
          }
        }, selector)
        if (!at) {
          console.log('略過', view + '的' + name + '，畫面裡沒有指得到的')
          continue
        }
        pointed.add(name)
        await page.mouse.move(at.x, at.y)
        const away = () =>
          pane.evaluate(
            async (el, { x, y }) => {
              let worst = 0
              for (let i = 0, still = 0; i < 200 && still < 6; i++) {
                await new Promise(requestAnimationFrame)
                still = el.dataset.animating ? 0 : still + 1
                // A number moves over to its text once that unfolds. Whichever is there, the
                // number or its dot, is under the pointer in the very same paint.
                const pin = window.pointed.closest('.uf-pin')
                // The overview cuts titles short, so the letter may be gone. Its heading stays.
                const heading =
                  el.querySelector('[data-overview=true]') && window.pointed.matches('.uf-title') && window.pointed.closest('h3')
                const r = (pin || heading || window.pointed).getBoundingClientRect()
                worst = Math.max(worst, r.left - x, x - r.right, r.top - y, y - r.bottom)
              }
              return worst
            },
            at,
          )
        await page.keyboard.down('Control')
        for (const step of [-100, 100]) {
          const moved = away()
          for (let i = 0; i < 9; i++) await page.mouse.wheel(0, step)
          const px = await moved
          console.log(view, name, step < 0 ? '放大' : '縮小', '離游標', px.toFixed(1), 'px')
          assert.ok(px < 1.5, `${view}指著${name}${step < 0 ? '放大' : '縮小'}，跑離游標 ${px.toFixed(0)} px`)
        }
        await page.keyboard.up('Control')
      }
    for (const [name, selector] of Object.entries(labels))
      if (await pane.locator(selector).count()) assert(pointed.has(name), name + '一次都沒量到')
  })
  // A 2px blue frame around a screen means the keyboard is on it. A pointer passing by, an
  // element picked inside and an action that led here do not draw it.
  const framed = (pane) =>
    pane.evaluate((el) =>
      [...el.querySelectorAll('.uf-frame')]
        .filter((frame) => getComputedStyle(frame.querySelector('.uf-edge')).outlineWidth === '2px')
        .map((frame) => frame.dataset.step),
    )
  await test('滑過畫面不出現藍框，標題只在滑到自己時變藍', async ({ page, pane, button, box }) => {
    const frame = page.locator('[data-step="' + graph.start + '"]').first()
    const color = () => frame.locator('.uf-title').evaluate((el) => getComputedStyle(el).color)
    const parts = { 畫面: '.uf-open', 標題: '.uf-title', 標題列的留白: 'h3', 畫面說明: '.uf-info', 外開按鈕: '.uf-play' }
    for (const view of ['全圖', '原尺寸']) {
      await button(view).click()
      await page.mouse.move(2, 2)
      await box()
      const plain = await color()
      for (const [name, selector] of Object.entries(parts)) {
        const at = await frame.evaluate((el, selector) => {
          const part = el.querySelector(selector)
          if (!part) return
          // At its real size a screen is wider than the canvas.
          part.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          const r = part.getBoundingClientRect()
          for (let y = r.top + 2; y < r.bottom; y += 2)
            for (let x = r.left + 2; x < r.right; x += 2) {
              const hit = document.elementFromPoint(x, y)
              if (selector === 'h3' ? hit === part : part.contains(hit)) return { x, y }
            }
        }, selector)
        // Only a flow with notes explains its screens, and from afar there is no room for it.
        if (!at && name === '畫面說明' && (view === '全圖' || !(await frame.locator(selector).count()))) continue
        assert(at, view + '指不到' + name)
        await page.mouse.move(at.x, at.y)
        await box()
        assert.deepEqual(await framed(pane), [], view + '滑到' + name + '，出現藍框')
        assert.equal((await color()) !== plain, name === '標題', view + '滑到' + name + '，標題的顏色不對')
      }
    }
  })
  await test('藍框在任何倍率都是螢幕上的 2 px', async ({ page, pane, button, box }) => {
    // Count the pixels on display. Styles alone hide how the plane scales them.
    const width = async (frame) => {
      await box()
      const r = await frame.evaluate((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect()
        const view = el.closest('.uf-scroll').getBoundingClientRect()
        const edge = [left, right].find((x) => x > view.left + 30 && x < view.right - 30)
        const [from, to] = [Math.max(top, view.top), Math.min(bottom, view.bottom)]
        return { edge, from: from + (to - from) * 0.1, height: (to - from) * 0.8 }
      })
      assert(r.edge != null, '畫面的左右緣都不在畫布裡')
      const clip = { x: Math.round(r.edge) - 28, y: Math.round(r.from), width: 56, height: Math.round(r.height) }
      const png = (await page.screenshot({ clip })).toString('base64')
      return page.evaluate(async (png) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const canvas = document.createElement('canvas')
        const { width, height } = Object.assign(canvas, { width: image.width, height: image.height })
        const paint = canvas.getContext('2d')
        const probe = document.createElement('i')
        probe.style.color = getComputedStyle(document.querySelector('.uf-app')).getPropertyValue('--uf-blue')
        document.body.append(probe)
        paint.fillStyle = getComputedStyle(probe).color
        probe.remove()
        paint.fillRect(0, 0, 1, 1)
        const blue = paint.getImageData(0, 0, 1, 1).data.slice(0, 3)
        paint.drawImage(image, 0, 0)
        const { data } = paint.getImageData(0, 0, width, height)
        // An edge between two pixels tints both, so add up how blue each one is.
        // A number or a wire may cross it. Most rows show the frame alone.
        const tint = ([r, , b]) => Math.max(0, b - r) / (blue[2] - blue[0])
        const rows = Array.from({ length: height }, (_, y) => {
          let sum = 0
          for (let x = 0; x < width; x++) sum += tint(data.slice((y * width + x) * 4, (y * width + x) * 4 + 3))
          return sum
        }).sort((a, b) => a - b)
        return Number(rows[height >> 1].toFixed(1))
      }, png)
    }
    const frame = page.locator('[data-step="' + graph.start + '"]').first()
    const seen = {}
    const look = async (name, frame, mark) => {
      for (const view of ['全圖', '原尺寸', '最大']) {
        if (view === '最大') for (let i = 0; i < 12; i++) await page.keyboard.press('+')
        else await button(view).click()
        await box()
        await mark?.()
        // A turn of the wheel brings an edge into view and leaves the focus alone.
        const [x, y] = await frame.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const view = el.closest('.uf-scroll').getBoundingClientRect()
          return [r.left - view.left - 80, r.top - view.top - 80]
        })
        await page.mouse.move(720, 420)
        if (view !== '全圖') await page.mouse.wheel(x, y)
        await box()
        assert.equal((await framed(pane)).length, 1, name + view + '，藍框不是剛好一張')
        seen[name + view] = await width(frame)
        // The same layer draws the grey line of every other screen.
        const sizes = await pane.evaluate((el) => {
          const view = el.getBoundingClientRect()
          return [...el.querySelectorAll('.uf-frame')].flatMap((frame) => {
            const r = frame.getBoundingClientRect()
            if (r.right < view.left || r.left > view.right || r.bottom < view.top || r.top > view.bottom) return []
            const css = getComputedStyle(frame.querySelector('.uf-edge'))
            return parseFloat(css.outlineWidth) * (parseFloat(css.scale) || 1) * (r.width / frame.offsetWidth)
          })
        })
        for (const px of sizes) assert([1, 2].some((n) => Math.abs(px - n) < 0.05), name + view + '，外框在螢幕上是 ' + px + ' px')
      }
    }
    await look('鍵盤焦點', frame, async () => {
      await page.keyboard.press('Tab')
      await frame.locator('.uf-open').evaluate((el) => el.focus({ preventScroll: true }))
    })
    console.log('藍框', JSON.stringify(seen))
    for (const [name, px] of Object.entries(seen)) assert(Math.abs(px - 2) < 0.4, name + '，藍框在螢幕上是 ' + px + ' px')
  })
  await test('整張畫面的藍框只給鍵盤焦點，跳到與檢閱都沒有', async ({ page, pane, button, box }) => {
    if (Object.keys(graph.nodes).length < 2) return console.log('略過，只有一張畫面，沒有連線')
    const picked = page.locator('.uf-frame[data-picked=true]')
    const action = page.locator('button.uf-action').first()
    const color = (el) => getComputedStyle(el).color
    await button('全圖').click()
    await box()
    const plain = await page.locator('.uf-title').first().evaluate(color)
    await action.evaluate((el) => el.click())
    await picked.waitFor()
    assert.deepEqual(await framed(pane), [], '用滑鼠點動作標籤，跳到的畫面出現藍框')
    assert.notEqual(await picked.locator('.uf-title').evaluate(color), plain, '跳到的畫面，標題沒有變藍')
    const other = page.locator('.uf-frame:not([data-picked=true])').first()
    const name = await other.getAttribute('data-step')
    await page.keyboard.press('Tab')
    await other.locator('.uf-open').focus()
    assert.deepEqual(await framed(pane), [name], '跳到一張，鍵盤再移到另一張')
    await page.locator('.uf-brand').click()
    assert.deepEqual(await framed(pane), [], '改用滑鼠之後')
    // Enter leaves the keyboard on the label, so the label has the frame.
    await page.keyboard.press('Tab')
    await action.focus()
    await page.keyboard.press('Enter')
    await box()
    assert.deepEqual(await framed(pane), [], '用鍵盤按動作標籤，跳到的畫面出現藍框')
    assert.equal(await action.evaluate((el) => getComputedStyle(el).outlineStyle), 'solid', '鍵盤停在動作標籤，沒有焦點框')
    await button('全圖').click()
    await box()
    const inspected = page.locator('.uf-frame[data-inspected]')
    await other.locator('.uf-open').click()
    await inspected.waitFor()
    assert.equal(await inspected.getAttribute('data-step'), name, '檢閱的不是點到的那一張')
    assert.deepEqual(await framed(pane), [], '選取的是畫面裡的元素，整張畫面也出現藍框')
  })
  await test('跳到的那一張，1px 細邊跟標題一起變藍、一起恢復', async ({ page, pane, button, box }) => {
    if (Object.keys(graph.nodes).length < 2) return console.log('略過，只有一張畫面，沒有連線')
    const picked = page.locator('.uf-frame[data-picked=true]')
    const read = () =>
      pane.evaluate((el) =>
        [...el.querySelectorAll('.uf-frame')].map((frame) => {
          const { outlineWidth, outlineColor } = getComputedStyle(frame.querySelector('.uf-edge'))
          const { color } = getComputedStyle(frame.querySelector('.uf-title'))
          return { step: frame.dataset.step, line: outlineWidth, edge: outlineColor, title: color }
        }),
      )
    await button('全圖').click()
    await box()
    await page.mouse.move(5, 5)
    const plain = await read()
    const action = page.locator('button.uf-action').first()
    await action.evaluate((el) => el.click())
    await picked.waitFor()
    await box()
    const step = await picked.getAttribute('data-step')
    const held = async (when) => {
      const now = await read()
      const blue = now.find((one) => one.step === step).title
      assert.notEqual(blue, plain.find((one) => one.step === step).title, when + '，標題沒有變藍')
      for (const { step: at, line, edge } of now) {
        assert.equal(line, '1px', when + '，' + at + ' 的細邊變粗了')
        const wrong = at === step ? ' 的細邊沒有跟標題一起變藍' : ' 的細邊也變藍了'
        assert.equal(edge === blue, at === step, when + '，' + at + wrong)
      }
    }
    await held('剛跳到')
    const view = await pane.boundingBox()
    await page.keyboard.down('Space')
    await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2)
    await page.mouse.down()
    await page.mouse.move(view.x + view.width / 2 + 40, view.y + view.height / 2 + 20, { steps: 4 })
    assert(await pane.evaluate((el) => el.matches('[data-moving], [data-hand]')), '沒有進到拖曳')
    await held('拖曳中')
    await page.mouse.up()
    await page.keyboard.up('Space')
    assert(await picked.count(), '拖曳畫布，跳到的那一張恢復了')
    await pane.focus()
    await page.keyboard.press('Escape')
    await picked.waitFor({ state: 'detached' })
    assert.deepEqual(await read(), plain, '按 Esc，細邊或標題沒有恢復')
  })
  await test('強制高對比下也看得出跳到哪一張', async ({ page, pane, button, box }) => {
    if (Object.keys(graph.nodes).length < 2) return console.log('略過，只有一張畫面，沒有連線')
    await page.emulateMedia({ forcedColors: 'active' })
    await button('全圖').click()
    await box()
    await page.locator('button.uf-action').first().evaluate((el) => el.click())
    const picked = page.locator('.uf-frame[data-picked=true]')
    await picked.waitFor()
    await box()
    const read = () =>
      pane.evaluate((el) => {
        const at = (frame) => {
          const { outlineWidth, outlineColor } = getComputedStyle(frame.querySelector('.uf-edge'))
          const { color, backgroundColor } = getComputedStyle(frame.querySelector('.uf-title b'))
          return { text: color, fill: backgroundColor, edge: outlineColor, line: outlineWidth }
        }
        const others = [...el.querySelectorAll('.uf-frame:not([data-picked=true])')]
        return { here: at(el.querySelector('.uf-frame[data-picked=true]')), others: others.map(at) }
      })
    const held = async (when) => {
      const { here, others } = await read()
      assert.equal(here.line, '1px', when + '，細邊變粗了')
      assert.equal(here.edge, here.fill, when + '，細邊跟標題的底不同色')
      assert.notEqual(here.text, here.fill, when + '，標題的字跟底同色')
      for (const other of others) {
        assert.notEqual(here.fill, other.fill, when + '，標題的底跟其他張一樣')
        assert.notEqual(here.edge, other.edge, when + '，細邊跟其他張一樣')
      }
    }
    await page.mouse.move(5, 5)
    await held('跳到之後')
    await picked.locator('.uf-title').hover()
    await held('滑過標題')
    const step = await picked.getAttribute('data-step')
    await page.keyboard.press('Tab')
    await picked.locator('.uf-open').focus()
    assert.deepEqual(await framed(pane), [step], '鍵盤停在這張畫面上，2px 框不見了')
  })
  await test('鍵盤停在標題或圖示，只有它自己的焦點框', async ({ page, pane }) => {
    const frame = page.locator('[data-step="' + graph.start + '"]').first()
    await page.keyboard.press('Tab')
    for (const [selector, count] of Object.entries({ '.uf-open': 1, '.uf-title': 0, '.uf-info': 0, '.uf-play': 0 })) {
      const part = frame.locator(selector)
      if (!(await part.count())) continue
      await part.focus()
      assert.equal((await framed(pane)).length, count, '鍵盤焦點在' + selector + '，藍框數量不對')
      const own = await part.evaluate((el) => {
        const { outlineStyle, outlineWidth } = getComputedStyle(el)
        return outlineStyle === 'none' ? outlineStyle : outlineWidth
      })
      assert.equal(own, selector === '.uf-open' ? 'none' : '2px', '鍵盤焦點在' + selector + '，自己的焦點框不對')
    }
  })
  await test('鍵盤停在畫布或任務分頁，焦點框四邊完整，不被裁掉或蓋住', async ({ page, button, box }) => {
    // At its real size a screen crosses the edge of the canvas, where the frame is.
    await button('原尺寸').click()
    await box()
    await page.keyboard.press('Tab')
    for (const selector of ['.uf-toolbar nav button', '.uf-scroll']) {
      const part = page.locator(selector).first()
      await part.focus()
      await box()
      const { x, y, width, height } = await part.boundingBox()
      const clip = { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
      const png = (await page.screenshot({ clip })).toString('base64')
      const gaps = await page.evaluate(async (png) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const { width, height } = image
        const paint = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')
        const probe = document.createElement('i')
        probe.style.color = 'var(--ring)'
        document.body.append(probe)
        paint.fillStyle = getComputedStyle(probe).color
        probe.remove()
        paint.fillRect(0, 0, 1, 1)
        const ring = paint.getImageData(0, 0, 1, 1).data
        paint.drawImage(image, 0, 0)
        const { data } = paint.getImageData(0, 0, width, height)
        const off = (x, y) => [0, 1, 2].some((i) => Math.abs(data[(y * width + x) * 4 + i] - ring[i]) > 12)
        const along = (length, at) => Array.from({ length }, (_, i) => i).filter((i) => [0, 1].some((d) => off(...at(i, d)))).length
        return {
          上: along(width, (i, d) => [i, d]),
          下: along(width, (i, d) => [i, height - 1 - d]),
          左: along(height, (i, d) => [d, i]),
          右: along(height, (i, d) => [width - 1 - d, i]),
        }
      }, png)
      assert.deepEqual(gaps, { 上: 0, 下: 0, 左: 0, 右: 0 }, selector + '，焦點框有缺口')
    }
  })
  // The number turns into a dot further off once the text unfolds. The reader still
  // points at the same note, before a pause and after it.
  await test('指著備註編號放大到文字展開，停一下再縮放，指著的還是那則備註', async ({ page, pane, button, box }) => {
    const pins = page.locator('.uf-pin')
    let measured = 0
    for (let i = 0; i < (await pins.count()); i++) {
      await button('全圖').click()
      await box()
      const at = await pins.nth(i).evaluate((el) => {
        const r = el.getBoundingClientRect()
        const [x, y] = [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]
        return el.contains(document.elementFromPoint(x, y)) && { x, y }
      })
      if (!at) {
        console.log('略過編號', i + 1, '被別的標籤蓋住')
        continue
      }
      await page.mouse.move(at.x, at.y)
      const rests = []
      // Every picture on the way counts, not only the ones the canvas rests on.
      const seen = await pins.nth(i).evaluateHandle((el, { x, y }) => {
        const seen = { far: 0, over: false }
        const look = () => {
          const r = el.getBoundingClientRect()
          seen.far = Math.max(seen.far, r.left - x, x - r.right, r.top - y, y - r.bottom)
          if (!seen.over) requestAnimationFrame(look)
        }
        look()
        return seen
      }, at)
      await page.keyboard.down('Control')
      for (const step of [-100, -100, -100, 100, 100, 100]) {
        for (let n = 0; n < 4; n++) {
          await page.mouse.wheel(0, step)
          await page.waitForTimeout(60) // 固定等待：滾輪每格之間的間隔
        }
        await box()
        const { away, notes } = await pins.nth(i).evaluate((el, { x, y }) => {
          const r = el.getBoundingClientRect()
          const away = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
          return { away, notes: el.closest('.uf-world').dataset.notes }
        }, at)
        rests.push([notes, away])
      }
      await page.keyboard.up('Control')
      const far = await seen.evaluate((one) => ((one.over = true), one.far))
      console.log(
        '編號',
        i + 1,
        '途中最遠',
        far.toFixed(1),
        'px',
        rests.map(([notes, away]) => (notes === 'text' ? '文字 ' : '編號 ') + away.toFixed(1)).join(' → '),
        'px',
      )
      assert(rests.some(([notes]) => notes === 'text') && rests.at(-1)[0] !== 'text', '沒有經過文字展開再收起')
      assert(far < 1.5, `指著編號 ${i + 1}，換樣子的途中離開游標 ${far.toFixed(0)} px`)
      for (const [notes, away] of rests)
        assert(
          away < 1.5,
          `指著編號 ${i + 1}，${notes === 'text' ? '文字展開後' : ''}停下時離游標 ${away.toFixed(0)} px`,
        )
      measured++
    }
    if (await pins.count()) assert(measured, '沒有一個編號量得到')
    else console.log('略過', '流程沒有備註')
  })
  await test('全圖收起的說明文字不當成標籤', async ({ page, pane, box, button }) => {
    await button('全圖').click()
    await box()
    const at = await pane.evaluate((el) => {
      const v = el.getBoundingClientRect()
      for (const text of el.querySelectorAll('.uf-world[data-overview=true] .uf-summary p')) {
        const r = text.getBoundingClientRect()
        for (let x = Math.ceil(r.left) + 2; x < r.right - 2; x += 8) {
          const y = Math.round(r.top + r.height / 2)
          if (x < v.left + 8 || x > v.right - 8 || y < v.top + 8 || y > v.bottom - 8) continue
          const spot = window.besideLabels(x, y)
          if (spot.x === x && spot.y === y) return spot
        }
      }
    })
    if (!at) return console.log('全圖沒有收起的說明文字，或都被別的標籤蓋住')
    const a = await box()
    await page.mouse.move(at.x, at.y)
    await page.keyboard.down('Control')
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -100)
    await page.keyboard.up('Control')
    anchor(a, await box(), at.x, at.y)
  })
  // Recorded on a Mac: Chrome scrolled the canvas by the full turn of the wheel
  // on top of every zoom, up to 4697 px.
  await test(
    '瀏覽器不理會攔截時，縮放與捲動也只由畫布決定',
    async ({ page, box, button }) => {
      const cancelable = page.evaluate(
        () => new Promise((done) => addEventListener('wheel', (e) => done(e.cancelable), { once: true })),
      )
      for (const view of ['全圖', '原尺寸']) {
        await button(view).click()
        const a = await box()
        const { x, y } = await page.evaluate(
          ([x, y]) => window.besideLabels(x, y),
          [Math.round(viewport.width * 0.4), Math.round(viewport.height * 0.6)],
        )
        await page.mouse.move(x, y)
        await page.keyboard.down('Meta')
        for (const step of [-3, -27, -101, -121]) await page.mouse.wheel(0, step)
        const b = await box()
        anchor(a, b, x, y)
        for (const step of [3, 22, 85, 112]) await page.mouse.wheel(0, step)
        await page.keyboard.up('Meta')
        const c = await box()
        anchor(c, b, x, y)
        await page.mouse.wheel(0, 100)
        const d = await box()
        near(d.x - c.x, d.y - c.y + 100, '捲動')
      }
      assert.equal(await cancelable, false, '這項檢查要在攔不住滾輪時進行')
    },
    { deaf: true },
  )
  // What the reader's own browser does with a wheel that this page never sees: it scrolls the
  // layer under the canvas. That has to work every way, forever, and out of sight.
  await test(
    '畫布底下那一層接得住瀏覽器自己處理的滾輪，畫布不動，停手後回到中間',
    async ({ page, pane, button }) => {
      const field = page.locator('.uf-field')
      const at = () => field.evaluate((el) => [el.scrollLeft, el.scrollTop])
      const room = () =>
        field.evaluate((el) => {
          const [x, y] = [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]
          return Math.min(el.scrollLeft, x - el.scrollLeft, el.scrollTop, y - el.scrollTop)
        })
      // Not one paint may show the canvas anywhere else.
      await pane.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        window.strayed = 0
        const look = () => {
          const r = el.getBoundingClientRect()
          window.strayed = Math.max(
            window.strayed,
            ...[r.x - x, r.y - y, r.width - width, r.height - height].map(Math.abs),
          )
          requestAnimationFrame(look)
        }
        look()
      })
      await button('原尺寸').click()
      const middle = await at()
      assert(Math.min(...middle) >= 1000, '一開始就靠近邊緣 ' + middle)
      const view = await pane.boundingBox()
      await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2)
      const home = () =>
        page.waitForFunction(
          (middle) => {
            const el = document.querySelector('.uf-field')
            return el.scrollLeft === middle[0] && el.scrollTop === middle[1]
          },
          middle,
          { timeout: 4000 },
        )
      for (const key of ['', 'Meta'])
        for (const [x, y] of [
          [0, -120],
          [0, 120],
          [-120, 0],
          [120, 0],
        ]) {
          if (key) await page.keyboard.down(key)
          await page.mouse.wheel(x, y)
          await page.waitForFunction(
            ([left, top, x, y]) => {
              const el = document.querySelector('.uf-field')
              return x ? (el.scrollLeft - left) * x > 0 : (el.scrollTop - top) * y > 0
            },
            [...middle, x, y],
            { timeout: 4000, polling: 'raf' },
          ).catch(() => {
            throw Error((key || '單獨') + '滾輪 ' + [x, y] + ' 沒有捲動底下那一層')
          })
          if (key) await page.keyboard.up(key)
          await home().catch(async () => {
            throw Error('停手後沒有回到中間，停在 ' + (await at()))
          })
        }
      // A long turn one way must not run into the end. No wheel turns further between two paints.
      let least = Infinity
      for (let i = 0; i < 40; i++) {
        await page.mouse.wheel(0, 300)
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
        least = Math.min(least, await room())
      }
      assert(least >= 600, '一直往同一邊轉會捲到底，只剩 ' + least + ' px')
      await home()
      assert((await page.evaluate(() => window.strayed)) < 0.5, '畫布跟著底下那一層移動')
    },
    { deaf: true },
  )
  // The notice of a wait floats over the canvas. To the wheel it is part of it, its button included.
  for (const deaf of [true, false]) {
    let release
    const held = new Promise((done) => (release = done))
    await test(
      '畫面還在載入時，提示和它的按鈕上' + (deaf ? '也接得住瀏覽器自己處理的滾輪' : '按住 Ctrl 轉滾輪也是縮放畫布'),
      async ({ page, pane }) => {
        const notice = page.locator('.uf-progress')
        const retry = notice.getByRole('button', { name: '重新載入' })
        await retry.waitFor()
        const field = page.locator('.uf-field')
        const at = () => field.evaluate((el) => [el.scrollLeft, el.scrollTop].join())
        const middle = await at()
        const [frame, box, button] = [await pane.boundingBox(), await notice.boundingBox(), await retry.boundingBox()]
        near(box.x + box.width / 2 - frame.x - frame.width / 2, 0, '提示置中')
        assert(box.y > frame.y && box.y + box.height < frame.y + frame.height, '提示不在畫布裡')
        const percent = () => page.locator('.uf-pct').textContent()
        for (const [where, x, y] of [
          ['提示', box.x + 12, box.y + box.height / 2],
          ['按鈕', button.x + button.width / 2, button.y + button.height / 2],
        ]) {
          await page.mouse.move(x, y)
          const before = await percent()
          const caught = page.evaluate(
            () => new Promise((done) => addEventListener('wheel', (e) => setTimeout(() => done(e.defaultPrevented)), { once: true, passive: true })),
          )
          await page.keyboard.down(deaf ? 'Meta' : 'Control')
          await page.mouse.wheel(0, -120)
          await page.keyboard.up(deaf ? 'Meta' : 'Control')
          assert.equal(await caught, !deaf, where + (deaf ? '：這項檢查要在攔不住滾輪時進行' : '上按住 Ctrl 轉滾輪會放大整個網頁'))
          if (deaf) {
            await page
              .waitForFunction(
                (middle) => {
                  const el = document.querySelector('.uf-field')
                  return [el.scrollLeft, el.scrollTop].join() !== middle
                },
                middle,
                { timeout: 4000, polling: 'raf' },
              )
              .catch(() => assert.fail(where + '上的滾輪沒有捲動底下那一層'))
            const moved = await notice.boundingBox()
            near(moved.x - box.x, moved.y - box.y, where + '：提示留在原處')
            await page.waitForFunction(
              (middle) => {
                const el = document.querySelector('.uf-field')
                return [el.scrollLeft, el.scrollTop].join() === middle
              },
              middle,
              { timeout: 4000 },
            )
          } else await page.waitForFunction((before) => document.querySelector('.uf-pct').textContent !== before, before, { timeout: 4000 })
        }
        release()
        await notice.waitFor({ state: 'detached' })
      },
      { deaf, held, initial: true },
    )
  }
  await test('畫布底下那一層不佔鍵盤的停點，按中鍵也不讓瀏覽器自己捲', async ({ page, pane, button }) => {
    await button('適合視窗').focus()
    await page.keyboard.press('Tab')
    assert(await pane.evaluate((el) => el === document.activeElement), '工具列之後的下一個停點不是畫布')
    // On Windows a click of the wheel would start to scroll by itself and show a round icon.
    await page.evaluate(() => {
      window.pressed = []
      for (const name of ['pointerdown', 'mousedown'])
        window.addEventListener(name, (e) => setTimeout(() => window.pressed.push(name + ' ' + e.defaultPrevented)))
    })
    const view = await pane.boundingBox()
    await page.mouse.click(view.x + view.width / 2, view.y + view.height / 2, { button: 'middle' })
    // A press that is taken sends no mousedown after it.
    assert.deepEqual(await page.evaluate(() => new Promise((done) => setTimeout(() => done(window.pressed), 50))), [
      'pointerdown true',
    ])
  })
  await test('方向鍵移動畫布', async ({ page, pane, box }) => {
    await pane.focus()
    const a = await box()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    const b = await box()
    near(b.x - a.x + 40, b.y - a.y + 40, '方向鍵')
    await page.keyboard.press('PageUp')
    const c = await box()
    const { height } = await pane.evaluate((el) => ({ height: el.clientHeight }))
    near(c.x - b.x, c.y - b.y - height * 0.875, 'Page Up')
  })
  await test('原尺寸跨欄重排保留同一畫面', async ({ page, image, box, pane, button }) => {
    await button('原尺寸').click()
    await image.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }))
    const offset = async () => {
      const f = await box()
      const v = await pane.boundingBox()
      return {
        x: f.x + f.width / 2 - v.x - v.width / 2,
        y: f.y + f.height / 2 - v.y - v.height / 2,
        width: f.width,
      }
    }
    const a = await offset()
    for (const width of [1130, 820, 390, 1440]) {
      await page.setViewportSize({ width, height: width < 600 ? 734 : 840 })
      const b = await offset()
      near(a.x - b.x, a.y - b.y, width + 'px 畫面中心')
      assert(Math.abs(a.width - b.width) < 0.1, '畫面重排後倍率改變')
    }
  })
  await test(
    '雙指捏合與單指拖曳',
    async ({ page, image, box, button }) => {
      const session = await page.context().newCDPSession(page)
      const touch = (type, points) =>
        session.send('Input.dispatchTouchEvent', {
          type: 'touch' + type,
          touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 8, radiusY: 8 })),
        })
      await button('原尺寸').click()
      await image.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }))
      const a = await box()
      const { x, y } = await onImage(image)
      await touch('Start', [
        [x - 75, y],
        [x + 75, y],
      ])
      for (let i = 1; i <= 6; i++)
        await touch('Move', [
          [x - 75 - 5 * i, y],
          [x + 75 + 5 * i, y],
        ])
      await touch('End', [])
      const b = await box()
      anchor(a, b, x, y)
      await touch('Start', [[x, y]])
      for (let i = 1; i <= 6; i++) await touch('Move', [[x - 10 * i, y - 10 * i]])
      await touch('End', [])
      const c = await box()
      near(c.x - b.x + 60, c.y - b.y + 60, '單指拖曳')
      sameScale(b, c)
    },
    { hasTouch: true },
  )
  await test('點連線標示只沿線移動，不開啟原型', async ({ page, button }) => {
    if (Object.keys(graph.nodes).length < 2) return console.log('略過，只有一張畫面，沒有連線')
    await button('適合視窗').click()
    if (await page.locator('.uf-world[data-overview=true]').count()) await button('原尺寸').click()
    const action = page.locator('button.uf-action').first()
    const route = await action.evaluate((el) => ({ ...el.dataset }))
    const task = action.locator('xpath=ancestor::section[@data-task]')
    await action.click()
    const destination = task.locator('[data-picked=true]')
    await destination.waitFor()
    checkRoute(graph, route, await destination.getAttribute('data-step'))
    assert.equal(await page.locator('.uf-stage,.uf-detail,.uf-zoomshot').count(), 0)
    assert.equal(await page.locator('.uf-app').getAttribute('data-inspect'), 'false')
  })
  for (const touch of [false, true]) {
    await test(
      (touch ? '輕觸' : '點擊') + '外開按鈕只開一個 Storybook 分頁，返回保留視野',
      async ({ page, box }) => {
        const context = page.context()
        // Catch input leaking through the opening click into the product.
        await context.addInitScript(() => {
          window.prototypeEvents = []
          for (const type of ['pointerdown', 'pointerup', 'click']) {
            window.addEventListener(
              type,
              (e) => {
                if (e.isTrusted) window.prototypeEvents.push(type)
              },
              true,
            )
          }
        })
        const link = page.locator('[data-step="' + graph.start + '"] a.uf-play').first()
        await link.scrollIntoViewIfNeeded()
        const a = await box()
        const [child] = await Promise.all([
          context.waitForEvent('page', { timeout: 6000 }),
          touch ? link.tap() : link.click(),
        ])
        try {
          const frame = await (await child.waitForSelector('#storybook-preview-iframe')).contentFrame()
          await waitForStory(frame, '[data-flow-ready="' + graph.start + '"]', 24000)
          assert.deepEqual(await child.evaluate(() => window.prototypeEvents), [])
          assert.deepEqual(await frame.evaluate(() => window.prototypeEvents), [])
          assert(await child.evaluate(() => window.opener === null))
          assert.equal(await page.locator('.uf-stage').count(), 0, '畫布不應同時播放原型')
        } finally {
          await child.close()
          await page.bringToFront()
        }
        const b = await box()
        near(a.x - b.x, a.y - b.y, '回到流程')
        sameScale(a, b)
      },
      { hasTouch: touch, tabs: 1 },
    )
  }
  for (const reason of missed) console.error('INSTRUMENT-FAIL ' + reason)
  assert.deepEqual(errors, [])
  if (missed.length) process.exitCode = 2
} finally {
  await browser.close()
}
