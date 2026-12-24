import { checkFlow, checkRoute } from './check-flow.mjs'
import { localPage, settle, storyUrl } from './local-storybook.mjs'
import { readFile } from 'node:fs/promises'
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
const [, , input, file] = process.argv
assert.ok(input && file, 'node check-canvas.mjs <本機 iframe.html 含 id> <graph.json>')
const url = storyUrl(input)
const id = url.searchParams.get('id')
url.searchParams.delete('args')
url.searchParams.set('viewMode', 'story')
const graph = JSON.parse(await readFile(file, 'utf8'))
checkFlow(graph)
const browser = await launchBrowser()
const errors = []
try {
  const p = await localPage(browser, url, { viewport: { width: 1440, height: 935 }, locale: 'zh-TW' }, errors)
  p.setDefaultTimeout(15000)
  p.context().on('page', () => errors.push('瀏覽或沿線移動不應開新分頁'))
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
  const links = graph.links.filter((link) => !link.trigger?.key || graph.nodes[link.from].keyboardDemo)
  const expected = links.map(({ from, to, action }) => JSON.stringify([from, to, action]))
  for (const [to, node] of Object.entries(graph.nodes))
    if (to !== graph.start) expected.push(JSON.stringify([node.from, to, node.action]))
  expected.sort()
  const returns = get('返回線')
  if (await returns.count()) {
    assert(links.length, '沒有可見返回線時不應顯示開關')
    assert.equal(await returns.getAttribute('aria-pressed'), 'false')
    await returns.click()
  }
  const tasks = graph.journeys.filter((j) => !j.branchOf)
  const wide = [1440, 1180, 980, 860, 768].map((width) => [width, 935])
  // The short ones show the whole flow at its smallest. One is a phone on its side.
  for (const [width, height] of [...wide, [402, 844], [402, 460], [844, 390], [320, 844]]) {
    await p.setViewportSize({ width, height })
    await get('全圖').click()
    const overview = await p.locator('.uf-scroll').evaluate((el) => {
      const v = el.getBoundingClientRect()
      return Array.from(el.querySelectorAll('[data-step]'))
        .filter((item) => {
          const r = item.getBoundingClientRect()
          return (
            r.width <= 0 ||
            Math.max(v.left - r.left, v.top - r.top, r.right - v.right, r.bottom - v.bottom) > 1
          )
        })
        .map((item) => item.dataset.step)
    })
    assert.deepEqual(overview, [], width + ' 全圖必須能看見每一張畫面')
    // From far away the whole title shrinks, its button too. It must still be tall
    // enough to press, unless something else is that close above it. The name of the
    // task lies right above the first row, which keeps three pixels of its title.
    const targets = await p.locator('.uf-scroll').evaluate((el) => {
      const view = el.getBoundingClientRect()
      const others = [...el.querySelectorAll('.uf-frame, .uf-frame h3 > *, .uf-summary > *')].filter((one) =>
        one.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
      )
      return Array.from(el.querySelectorAll('a.uf-play'), (link) => {
        const r = link.getBoundingClientRect()
        const x = r.left + r.width / 2
        const mine = (y) => link.contains(document.elementFromPoint(x, y))
        let [top, bottom] = [r.top + r.height / 2, r.top + r.height / 2]
        while (mine(top - 0.5)) top -= 0.5
        while (mine(bottom + 0.5)) bottom += 0.5
        const above = others
          .filter((one) => one !== link && !one.contains(link))
          .map((one) => one.getBoundingClientRect())
          .filter((o) => o.left < r.right && o.right > r.left && o.top < r.top && o.bottom <= r.top + 1)
        const edge = Math.max(view.top, ...above.map((o) => o.bottom))
        const frame = link.closest('[data-step]')
        const row = [...frame.parentElement.querySelectorAll('[data-step]')].map((one) => one.getBoundingClientRect().top)
        const first = frame.getBoundingClientRect().top < Math.min(...row) + 1
        return { step: frame.dataset.step, high: bottom - top, room: r.bottom - edge, own: (r.height * 24) / 21, first }
      })
    })
    for (const { step, high, room, own, first } of targets) {
      const where = `${width}×${height} 全圖 ${step} 的外開按鈕`
      // It stops two pixels of a full-size title short of what is above it.
      const most = Math.min(24, first ? own : 24, room - own / 12 + 0.5)
      assert(high > most - 1, where + '太矮：' + high + '，上方有 ' + room.toFixed(1))
      // A point hits every box that touches its pixel, so a button measures up to one pixel taller.
      assert(high < Math.max(own, room) + 1, where + '蓋到上面的東西：' + high + '，上方有 ' + room.toFixed(1))
    }
    const short = targets.filter(({ high }) => high < 23)
    const least = Math.min(...targets.map(({ high }) => high))
    console.log(`${width}×${height} 全圖的外開按鈕 ${targets.length} 個，${short.length} 個上方放不下 24 高，最矮 ${least}`)
    for (const t of tasks) {
      await p.getByRole('navigation').getByRole('button', { name: t.title, exact: true }).click()
      await settle(p)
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
    await route.hover()
    assert.equal(
      await p.locator('.uf-detail,.uf-zoomshot,.uf-lens:visible').count(),
      0,
      '滑過連線不應冒出浮卡或放大鏡',
    )
    const target = await route.evaluate((el) => ({ ...el.dataset }))
    await route.click()
    await section.locator('[data-picked=true]').waitFor()
    const destination = await section.locator('[data-picked=true]').getAttribute('data-step')
    checkRoute(graph, target, destination)
    assert.equal(
      await p.locator('.uf-detail,.uf-zoomshot,.uf-lens:visible').count(),
      0,
      '沿線移動不應遮住畫面',
    )
    await settle(p)
    assert.equal(await tab.getAttribute('aria-pressed'), 'true', '連線切換了任務 ' + t.title)
  }
  for (const t of tasks) {
    await p.setViewportSize({ width: 320, height: 480 })
    await p.waitForFunction(() => document.querySelector('.uf-world').offsetWidth === 320)
    await p.getByRole('navigation').getByRole('button', { name: t.title, exact: true }).click()
    await get('適合視窗').click()
    await settle(p)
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
      // 移動中只更新看得到的標示。停下來之後，每一個都要對。
      await p.waitForFunction(() => !document.querySelector('.uf-scroll').dataset.animating)
      await checkGeometry(width + ' @ ' + ratio + '%')
    }
  }

  // 點標題會把那一格放到最大，備註的文字常被推到視窗外。前兩個大小是 1440×900 開著目錄時畫布剩下的空間，
  // 下方面板開著或收起。矮的視窗放大得少，元素擠在一起，編號最容易壓到流程的起點。
  for (const [width, height] of [[1140, 560], [1140, 860], [980, 680], [1440, 900]]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((w) => document.querySelector('.uf-world').offsetWidth === w, width)
    for (const id of Object.keys(graph.nodes).filter((id) => graph.nodes[id].notes?.length)) {
      await p.locator(`[data-step="${id}"] h3 > .uf-title`).first().click()
      await settle(p)
      await checkGeometry(`${width}×${height} 點標題 ${id}`)
      // 從文字剛展開的大小起，一格一格放大。
      const unfolded = () => p.locator('.uf-world[data-notes=text]').count()
      for (let i = 0; i < 4 && (await unfolded()); i++) {
        await get('縮小').click()
        await settle(p)
      }
      for (let i = 0; i < 6; i++) {
        await get('放大').click()
        await settle(p)
        await checkGeometry(`${width}×${height} ${id} 放大到 ${await p.locator('.uf-pct').textContent()}`)
      }
    }
  }

  // 看全圖時，畫面右邊還有位置，標題就不能截短。示範的標題都短，所以每張都換成剛好放得下與放不下的長度。
  for (const [width, height] of [[1140, 506], [1440, 900], [1600, 900], [1920, 1080]]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((w) => document.querySelector('.uf-world').offsetWidth === w, width)
    await get('全圖').click()
    await settle(p)
    if (!(await p.locator('.uf-world[data-overview=true]').count())) continue
    const cut = await p.evaluate(() => {
      const issues = []
      for (const h3 of document.querySelectorAll('[data-step] h3')) {
        const name = h3.parentElement.dataset.step
        const [title, button] = [h3.querySelector('b'), h3.querySelector('.uf-play')]
        const kept = title.textContent
        const frame = h3.parentElement.getBoundingClientRect()
        const ratio = h3.getBoundingClientRect().width / h3.offsetWidth
        const size = parseFloat(getComputedStyle(title).fontSize) * ratio
        const beside = button.getBoundingClientRect().right - title.getBoundingClientRect().right
        const fits = Math.floor((frame.width - beside - 2) / (size + 0.1 * ratio))
        title.textContent = '長'.repeat(fits)
        if (title.scrollWidth > title.clientWidth + 1) issues.push(name + ' 放得下 ' + fits + ' 個字卻截短了')
        title.textContent = '長'.repeat(fits + 3)
        if (title.scrollWidth <= title.clientWidth + 1) issues.push(name + ' 比畫面還長的標題沒有截短')
        if (button.getBoundingClientRect().right > frame.right + 1) issues.push(name + ' 的標題超出自己的畫面')
        title.textContent = kept
      }
      return issues
    })
    assert.deepEqual(cut, [], `${width}×${height} 看全圖`)
  }

  // 從最小一路放大到原尺寸，每一檔都要：標題放得下就整個看得到。空間不夠時先收兩個圖示旁的空白，圖示
  // 剩自己的 14 寬，能按的寬度仍是 24。還不夠，二十個字寬以內的標題用滿整張畫面，圖示往右讓到外面；更長的
  // 標題和看全圖時，圖示留在畫面裡。每一檔都把標題換成那時剛好放得下的長度，再換成放不下的。
  const fingers = await p.context().newCDPSession(p)
  const pinch = async (times) => {
    const at = (reach) => [500, 940].map((x, id) => ({ id, x: 720 + (x - 720) * reach, y: 520 }))
    for (const [type, points] of [['touchStart', at(1)], ['touchMove', at(times)], ['touchEnd', []]])
      await fingers.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    await settle(p)
  }
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.waitForFunction(() => document.querySelector('.uf-world').offsetWidth === 1440)
  await get('全圖').click()
  await settle(p)
  const shown = () => p.evaluate(() => document.querySelector('[data-step] img').getBoundingClientRect().width)
  for (let last = Infinity; (await shown()) < last - 0.5; await pinch(0.6)) last = await shown()
  const stops = new Set()
  for (let i = 0; i < 60 && (await shown()) < data.width; i++) {
    const { pct, bad } = await p.evaluate(() => {
      const bad = []
      const pane = document.querySelector('.uf-scroll').getBoundingClientRect()
      const wide = (one) => one.getBoundingClientRect().width
      // 差一點點也會出現刪節號，所以量文字本身，不看取整數的 scrollWidth。
      const cut = (title) => {
        const text = document.createRange()
        text.selectNodeContents(title)
        return wide(text) > wide(title) + 0.02
      }
      for (const h3 of document.querySelectorAll('[data-step] h3')) {
        const [title, ...icons] = [h3.querySelector('b'), ...[...h3.children].slice(1).filter((one) => wide(one) > 1)]
        const frame = h3.parentElement.getBoundingClientRect()
        const k = wide(h3) / h3.offsetWidth
        const kept = title.textContent
        if (cut(title)) bad.push(kept + ' 截短了')
        title.textContent = '長'.repeat(10)
        const each = title.scrollWidth / 10 * k
        const lead = title.getBoundingClientRect().left - h3.getBoundingClientRect().left
        const gap = icons[0].getBoundingClientRect().left - title.getBoundingClientRect().right
        const kits = icons.length * (gap + 14 * k)
        const whole = document.querySelector('.uf-world').dataset.overview !== 'true' && Math.min(frame.width, 280 * k)
        const room = Math.max(frame.width - kits, whole)
        const fits = Math.floor((room - lead - 1) / each)
        title.textContent = '長'.repeat(fits)
        if (cut(title)) bad.push(`${kept} 的位置放得下 ${fits} 個字卻截短了`)
        for (const icon of icons) {
          const { left, right, top, bottom } = icon.getBoundingClientRect()
          const y = (top + bottom) / 2
          if (left < pane.left + 24 || right > pane.right - 24 || y < pane.top || y > pane.bottom) continue
          const mine = (x) => icon.contains(document.elementFromPoint(x, y))
          let [from, to] = [(left + right) / 2, (left + right) / 2]
          while (mine(from - 0.5)) from -= 0.5
          while (mine(to + 0.5)) to += 0.5
          if (to - from < 24 * k - 1) bad.push(`${kept} 的圖示只剩 ${(to - from).toFixed(1)} 寬能按`)
        }
        title.textContent = '長'.repeat(fits + 3)
        if (!cut(title)) bad.push(kept + ' 的位置放不下卻沒有截短')
        if (Math.max(...icons.map((icon) => icon.getBoundingClientRect().right)) > frame.left + room + kits + 1)
          bad.push(kept + ' 的圖示超出太多')
        title.textContent = kept
      }
      return { pct: document.querySelector('.uf-pct').textContent, bad }
    })
    assert.deepEqual(bad, [], `縮放到 ${pct}`)
    stops.add(pct)
    await pinch(1.08)
  }
  assert(stops.size > 20, '縮放沒有一檔一檔停下來，只量到 ' + [...stops].join(' '))
  console.log(`標題從 ${[...stops][0]} 到 ${[...stops].at(-1)} 停了 ${stops.size} 檔，放得下的都整個看得到`)

  // 點標題放大之後，標題要整個看得到。那張畫面有多寬，標題就能有多長，再長才截短。示範的標題都短，
  // 所以把第一張的標題換成長的：一次剛好放得下，一次放不下。
  for (const [width, height] of [[1140, 506], [1620, 686], [1920, 1080]]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((w) => document.querySelector('.uf-world').offsetWidth === w, width)
    await p.locator('[data-step] h3 > .uf-title').first().click()
    await settle(p)
    const cut = await p.evaluate(() => {
      const issues = []
      const measure = (h3) => {
        const frame = h3.parentElement.getBoundingClientRect()
        const text = h3.querySelector('b')
        const number = h3.querySelector('.uf-title span')
        const last = h3.lastElementChild.getBoundingClientRect()
        const row = h3.getBoundingClientRect()
        const name = h3.parentElement.dataset.step
        if (number.scrollWidth > number.clientWidth + 1) issues.push(name + ' 的編號被切掉')
        if (Math.max(row.right, last.right) > frame.right + 1) issues.push(name + ' 的標題超出自己的畫面')
        return { cut: text.scrollWidth > text.clientWidth + 1, room: frame.right - last.right }
      }
      for (const h3 of document.querySelectorAll('[data-step] h3')) {
        const { cut, room } = measure(h3)
        if (cut && room > 1) issues.push(h3.parentElement.dataset.step + ' 的標題還有位置卻截短了')
      }
      const h3 = document.querySelector('[data-step] h3')
      const [title, number] = [h3.querySelector('b'), h3.querySelector('.uf-title span')]
      const kept = [title.textContent, number.textContent]
      number.textContent = '02a2'
      const { width } = h3.parentElement.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(title).fontSize)
      title.textContent = '長'.repeat(Math.floor((width - 130) / (size + 0.1)))
      if (measure(h3).cut) issues.push('標題放得下卻截短了，字寬 ' + title.scrollWidth + ' 只看得到 ' + title.clientWidth)
      title.textContent = '長'.repeat(Math.ceil((width + 40) / size))
      if (!measure(h3).cut) issues.push('比畫面還長的標題沒有截短')
      ;[title.textContent, number.textContent] = kept
      return issues
    })
    assert.deepEqual(cut, [], `${width}×${height} 點標題放大後`)
  }

  // 下方面板拉到最上面會把畫布整個蓋住。收下來之後，要回到剛才放大的那張畫面。
  await p.setViewportSize({ width: 1140, height: 560 })
  await p.waitForFunction(() => document.querySelector('.uf-world').offsetWidth === 1140)
  await p.locator('[data-step] h3 > .uf-title').first().click()
  await settle(p)
  const zoomed = () =>
    p.evaluate(() => {
      const { x, y, width } = document.querySelector('[data-step] img').getBoundingClientRect()
      return [document.querySelector('.uf-pct').textContent, ...[x, y, width].map(Math.round)].join(' ')
    })
  const before = await zoomed()
  await p.setViewportSize({ width: 1140, height: 40 })
  await p.waitForFunction(() => !document.querySelector('.uf-scroll').clientHeight)
  await settle(p)
  await p.setViewportSize({ width: 1140, height: 560 })
  await p.waitForFunction(() => document.querySelector('.uf-scroll').clientHeight > 400)
  await settle(p)
  assert.equal(await zoomed(), before, '畫布被面板整個蓋住再露出來，沒有回到原本的畫面')

  async function checkGeometry(width) {
    const notes = Object.fromEntries(Object.entries(graph.nodes).flatMap(([id, node]) => (node.notes ? [[id, node.notes]] : [])))
    const out = await p.evaluate(async ({ data, notes }) => {
      const issues = []
      let noted = 0
      let beside = 0
      const numbers = new Map()
      const wide = !!document.querySelector('.uf-world').dataset.noteScale
      const doc = document.documentElement
      if (doc.scrollWidth > doc.clientWidth + 1 || doc.scrollHeight > doc.clientHeight + 1)
        issues.push('body overflow')
      const frames = new Set(),
        edges = new Set()
      const byId = new Map(data.edges.map((e) => [JSON.stringify([e.from, e.to, e.action]), e]))
      const story = new URL(location.href)
      if (document.querySelector('.uf-foot,.uf-livebar,.uf-detail,.uf-zoomshot'))
        issues.push('畫布不應保留舊版頁尾或浮卡')
      if (document.querySelector('.uf-app[data-inspect=false] .uf-lens'))
        issues.push('一般模式不應掛載放大鏡')
      function checkLink(a, node) {
        if (!(a instanceof HTMLAnchorElement) || !node) {
          issues.push('缺少原型連結 ' + node)
          return
        }
        const url = new URL(a.href)
        if (
          url.origin !== story.origin ||
          url.pathname !== new URL('./', story).pathname ||
          url.searchParams.get('path') !== '/story/' + story.searchParams.get('id') ||
          url.searchParams.get('uf') !== 'play' ||
          url.searchParams.get('panel') !== 'false' ||
          url.searchParams.get('singleStory') !== 'true' ||
          url.searchParams.get('args') !== 'node:' + node ||
          a.target !== '_blank' ||
          !a.relList.contains('noopener') ||
          !a.getAttribute('aria-label')?.includes('新分頁')
        )
          issues.push(node + ' 無法辨識新分頁或原型網址不符')
      }
      let worst = 0,
        tip = 0
      for (const task of document.querySelectorAll('[data-task]')) {
        const img = (id) => task.querySelector('[data-step="' + id + '"] img')
        const labels = []
        for (const n of task.querySelectorAll('[data-step]')) {
          frames.add(n.dataset.step)
          checkLink(n.querySelector('a.uf-play'), n.dataset.step)
          if (!n.querySelector('h3 > button.uf-title')?.textContent.trim()) issues.push('標題不能點 ' + n.dataset.step)
          const inspect = n.querySelector('button.uf-open')
          if (!inspect?.querySelector('img') || inspect.disabled || !inspect.getAttribute('aria-label'))
            issues.push('缺少可檢閱的畫面 ' + n.dataset.step)
          const node = n.querySelector('img')
          // The canvas may trade the thumbnail for the sharp image right now,
          // which aborts the read. Only an image that stays put can be broken.
          for (let src; src !== node.src; ) {
            src = node.src
            await node.decode().catch((error) => {
              if (node.src === src) throw error
            })
          }
          const divisor = node.currentSrc.includes('.thumb.webp') ? 3 : 1
          if (
            node.naturalWidth !== Math.round(data.width / divisor) ||
            node.naturalHeight !== Math.round(data.height / divisor)
          )
            issues.push(node.src)
        }
        const dots = Array.from(task.querySelectorAll('.uf-dot:not(.uf-key)'))
        for (const dot of dots) {
          const from = dot.dataset.ufFrom
          if (dot.tabIndex >= 0 || dot.matches('button,a') || getComputedStyle(dot).pointerEvents !== 'none')
            issues.push('觸發點不應攔截檢閱 ' + dot.dataset.source)
          const edge = byId.get(dot.dataset.ufEdge)
          if (!edge || edge.from !== from || edge.from + '-' + edge.to !== dot.dataset.source)
            issues.push('觸發點未連到來源畫面 ' + dot.dataset.source)
          const mark = getComputedStyle(dot, '::before')
          if (mark.content === 'none' || mark.display === 'inline' || mark.display === 'none')
            issues.push('看不到觸發點 ' + dot.dataset.source)
        }
        const actions = new Set()
        for (const b of task.querySelectorAll('.uf-action')) {
          const edge = byId.get(b.dataset.ufEdge)
          if (!edge || edge.from + '-' + edge.to !== b.dataset.route || actions.has(b.dataset.ufEdge))
            issues.push('連線標示與流程不符 ' + b.dataset.route)
          actions.add(b.dataset.ufEdge)
          if (!(b instanceof HTMLButtonElement) || b.disabled)
            issues.push('連線標示無法操作 ' + b.dataset.route)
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
          const e = byId.get(path.dataset.ufEdge)
          if (
            !e ||
            e.from + '-' + e.to !== path.dataset.wire ||
            e.action !== path.dataset.label ||
            !actions.delete(path.dataset.ufEdge)
          ) {
            issues.push('連線與標示不符 ' + path.dataset.wire)
            continue
          }
          edges.add(JSON.stringify([e.from, e.to, e.action]))
          const a = path.getPointAtLength(0).matrixTransform(path.getScreenCTM())
          const b = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM())
          const r = img(e.from).getBoundingClientRect(),
            d = img(e.to).getBoundingClientRect()
          if (!e.key) {
            // Multiple destinations can share one trigger. Its marker must
            // remain centered on the source control even after a large zoom.
            const marked = dots.some((dot) => {
              if (dot.dataset.ufFrom !== e.from) return false
              const rect = dot.getBoundingClientRect()
              return Math.hypot(rect.x + rect.width / 2 - a.x, rect.y + rect.height / 2 - a.y) < 1
            })
            if (!marked) issues.push('觸發點未對齊 ' + e.from + ' ' + e.action)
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
        if (actions.size) issues.push('有標示缺少對應連線')
        // 放大是為了讀畫面，線不能跟著變粗蓋住文字。
        for (const wire of task.querySelectorAll('[data-wire]')) {
          const width = parseFloat(getComputedStyle(wire).strokeWidth) * wire.getScreenCTM().a
          if (width > 2.3) issues.push('流程線放大後變粗 ' + wire.dataset.wire + ' ' + width.toFixed(1) + 'px')
        }
        // ⓘ 只在寫了備註的流程出現，而且每張畫面都有。
        for (const n of task.querySelectorAll('[data-step]')) {
          const shown = n.querySelectorAll('.uf-info').length
          const wanted = Object.keys(notes).length ? 1 : 0
          if (shown !== wanted) issues.push('畫面說明 ⓘ ' + n.dataset.step + ' 應有 ' + wanted + ' 個，實得 ' + shown)
        }
        // 備註。記號貼著量到的元素，文字展開後不壓到畫面、連線標示或另一則備註。
        const unfolded = document.querySelector('.uf-world').dataset.notes === 'text'
        const cards = []
        const badges = []
        for (const n of task.querySelectorAll('[data-step]')) {
          const id = n.dataset.step
          const frame = img(id).getBoundingClientRect()
          const scale = frame.width / data.width
          for (const [i, { text }] of (notes[id] ?? []).entries()) {
            const where = '備註 ' + id + ' ' + (i + 1)
            const mark = task.querySelector(`[data-of="${id}"] [data-note="${i + 1}"]`)
            const pin = mark?.querySelector('button.uf-pin')
            const box = data.notes?.[id]?.[i]
            if (!pin || !box) {
              issues.push(where + ' 沒有顯示')
              continue
            }
            noted++
            if (!pin.getAttribute('aria-label')?.includes(text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').split('\n')[0].slice(0, 12))) issues.push(where + ' 讀屏讀不到內容')
            const r = pin.getBoundingClientRect()
            // 文字整塊看得到時，編號在文字前面，元素旁只留一個點。其他時候元素旁都要有編號，單獨一個黑方塊看不出是什麼。
            const pane = document.querySelector('.uf-scroll').getBoundingClientRect()
            const card = mark.querySelector('.uf-card')
            const area = card?.getBoundingClientRect()
            const read = unfolded && !!area && Math.min(area.left - pane.left, area.top - pane.top, pane.right - area.right, pane.bottom - area.bottom) > -1.5
            if (!read) beside++
            const number = pin.textContent
            const at = !unfolded ? mark.dataset.badge : read ? mark.dataset.at : mark.dataset.beside
            const aside = (getComputedStyle(pin).getPropertyValue('--skip') * r.height) / 22
            const edge = {
              left: frame.x + box.x * scale,
              right: Math.min(frame.right, frame.x + (box.x + box.width) * scale),
              top: frame.y + box.y * scale,
              bottom: frame.y + (box.y + box.height) * scale,
            }
            // 記號緊貼元素的一邊，從不蓋住元素本身。旁邊有流程線或另一個編號時，會退開一點。
            const gap = -aside + { left: edge.left - r.right, right: r.left - edge.right, above: edge.top - r.bottom, below: r.top - edge.bottom }[at]
            const [point, from, to] = at === 'left' || at === 'right' ? [r.y + r.height / 2, edge.top, edge.bottom] : [r.x + r.width / 2, edge.left, edge.right]
            const { width, height } = pin.firstElementChild.getBoundingClientRect()
            if (width > (read ? 8 : 24) || height > (read ? 8 : 17)) issues.push(where + ' 記號太大，蓋住畫面')
            const size = parseFloat(getComputedStyle(pin.firstElementChild).fontSize)
            if (!read && !(size >= 9)) issues.push(where + ' 文字不在視窗裡，元素旁也沒有編號')
            if (!/^[1-9]\d*$/.test(number)) issues.push(where + ' 沒有編號')
            if (numbers.has(number) && numbers.get(number) !== id + i) issues.push(where + ' 和別的備註用了同一個編號 ' + number)
            numbers.set(number, id + i)
            const count = mark.querySelector('.uf-card > .uf-number')
            if (count && count.textContent !== number) issues.push(where + ' 文字前的編號和元素旁的不同')
            if (!read) badges.push([where, pin.firstElementChild.getBoundingClientRect()])
            if (!(Math.abs(gap) <= 0.5 && point >= from - 0.5 && point <= to + 0.5)) issues.push(where + ' 記號沒有貼著元素')
            // 引導線從同一個位置出發。
            const lines = [...mark.querySelectorAll('svg > path[d^="M"]:not([data-halo])')].filter((one) => getComputedStyle(one).display !== 'none')
            const start = lines[0]
            if (unfolded && start) {
              const p = start.getPointAtLength(0).matrixTransform(start.getScreenCTM())
              const [x, y] = { left: [r.right, point], right: [r.left, point], above: [point, r.bottom], below: [point, r.top] }[at]
              if (Math.hypot(p.x - x, p.y - y) > 0.5) issues.push(where + ' 引導線沒有接到記號')
            }
            // 任何大小都能滑過或點編號看內容，不能被別的東西蓋住。
            const middle = [r.x + r.width / 2, r.y + r.height / 2]
            const visible = middle[0] > pane.left && middle[0] < pane.right && middle[1] > pane.top && middle[1] < pane.bottom
            if (visible && document.elementFromPoint(...middle)?.closest('.uf-pin') !== pin) issues.push(where + ' 編號被蓋住')
            if (!wide) continue
            if (!card) {
              issues.push(where + ' 在畫面兩側放不下，請縮短或拆到別的畫面')
              continue
            }
            if (!unfolded) continue
            const c = area
            const lead = lines.at(-1)
            const end = lead.getPointAtLength(lead.getTotalLength()).matrixTransform(lead.getScreenCTM())
            if (end.y < c.top + 6 || end.y > c.bottom - 6 || Math.min(Math.abs(end.x - c.left), Math.abs(end.x - c.right)) > 1)
              issues.push(where + ' 引導線沒有接到文字框')
            if (card.scrollWidth > card.clientWidth + 1) issues.push(where + ' 文字被切掉')
            cards.push([where, c])
          }
        }
        const overlap = (a, b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        const starts = dots.map((dot) => dot.getBoundingClientRect())
        for (const [i, [where, c]] of badges.entries()) {
          for (const [other, o] of badges.slice(i + 1)) if (overlap(c, o)) issues.push(where + ' 編號疊到' + other)
          // 圓點本身 14px，外圍 18px 是空的。
          for (const o of starts)
            if (overlap(c, { left: o.left + 3, right: o.right - 3, top: o.top + 3, bottom: o.bottom - 3 })) issues.push(where + ' 編號疊到流程的起點')
        }
        for (const [i, [where, c]] of cards.entries()) {
          for (const [other, o] of cards.slice(i + 1)) if (overlap(c, o)) issues.push(where + ' 壓到' + other)
          for (const [route, o] of labels) if (overlap(c, o)) issues.push(where + ' 壓到連線標示 ' + route)
          for (const n of task.querySelectorAll('[data-step]'))
            if (overlap(c, n.getBoundingClientRect())) issues.push(where + ' 壓到畫面 ' + n.dataset.step)
        }
      }
      return { issues, worst, tip, frames: frames.size, edges: [...edges].sort(), noted, beside }
    }, { data, notes })
    console.log(width, { ...out, edges: out.edges.length })
    assert.equal(out.frames, Object.keys(graph.nodes).length)
    assert.deepEqual(out.edges, expected, '缺少流程線或意外顯示鍵盤返回線')
    assert.ok(out.noted >= Object.values(notes).flat().length, '有備註沒有顯示')
    assert.ok(out.worst < 0.2)
    assert.ok(out.tip < 0.5)
    errors.push(...out.issues.map((t) => width + ' ' + t))
  }

  assert.equal(await p.locator('.uf-stage, iframe[data-uf-viewport]').count(), 0, '一般瀏覽不應載入內嵌原型')
  assert.deepEqual(errors, [])
  console.log('PASS')
} finally {
  await browser.close()
}
