import { checkFlow, checkRoute } from './check-flow.mjs'
import { localPage, settle, storyUrl } from './local-storybook.mjs'
import { readFile } from 'node:fs/promises'
import { launchBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
const [, , input, file, only] = process.argv
assert.ok(input && file, 'node check-canvas.mjs <本機 iframe.html 含 id> <graph.json> [--rows]（只看每條任務各一列、起點和標題齊左）')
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
  // 一打開的樣子。整張流程圖放在畫布正中間，不超過 1440 視窗排版時的大小。
  await p.setViewportSize({ width: 1140, height: 860 })
  await p.reload()
  await p.locator('[data-step] img').first().waitFor()
  await settle(p)
  const offset = await p.evaluate(() => {
    const world = document.querySelector('.uf-world'), r = world.getBoundingClientRect(), v = document.querySelector('.uf-scroll').getBoundingClientRect()
    const width = Number(world.dataset.planeWidth), scale = r.width / world.offsetWidth
    const wanted = Math.min(1, v.width / width, v.height / world.offsetHeight)
    const drawn = Math.max(...Array.from(document.querySelectorAll('.uf-plane'), (el) => el.offsetWidth))
    const middle = [r.x + (drawn * scale) / 2 - v.x - v.width / 2, r.y + r.height / 2 - v.y - v.height / 2]
    return [(scale - wanted) * width, ...middle].map((n) => Math.abs(n))
  })
  assert(Math.max(...offset) < 0.6, '一打開時流程圖沒有照原本的大小放在正中間，差 ' + offset.map((n) => n.toFixed(1)).join('、') + ' px')
  await p.setViewportSize({ width: 1440, height: 935 })
  const returns = get('返回線')
  if (await returns.count()) {
    assert(links.length, '沒有可見返回線時不應顯示開關')
    assert.equal(await returns.getAttribute('aria-pressed'), 'false')
    await returns.click()
  }
  const tasks = graph.journeys.filter((j) => !j.branchOf)
  // 每條任務自己一列，由上往下，順序和分頁一樣。第一張畫面和標題的編號方塊從同一條線開始，縮放到多大都一樣。
  const checkRows = async () => {
    for (const [width, height] of [[1620, 910], [1140, 860], [740, 860], [724, 728], [468, 984]]) {
      await p.setViewportSize({ width, height })
      for (const name of ['全圖', '適合視窗', '原尺寸', '放大']) {
        await get(name).click()
        await settle(p)
        const rows = await p.evaluate(() =>
          Array.from(document.querySelectorAll('.uf-journey'), (row) => {
            const { top, bottom } = row.getBoundingClientRect()
            const [number, screen] = ['.uf-summary h2 span', '[data-step] .uf-open'].map((part) => row.querySelector(part).getBoundingClientRect().left)
            return { id: row.dataset.task, top, bottom, off: screen - number }
          }),
        )
        const where = `${width}×${height} 按「${name}」後`
        assert.deepEqual(rows.map((row) => row.id), tasks.map((t) => t.id), where + '任務的順序和分頁不一樣')
        for (const [i, row] of rows.entries()) {
          assert(Math.abs(row.off) < 0.1, `${where}任務「${row.id}」的第一張畫面和標題差 ${row.off.toFixed(1)} px`)
          assert(!i || row.top > rows[i - 1].bottom - 0.5, `${where}任務「${row.id}」沒有自己一列`)
        }
        // 畫布窄時空隙跟著縮小，標籤的字不縮。看得到名稱的時候，後面的箭頭也要看得到。
        const covered = await p.evaluate(() =>
          document.querySelector('.uf-world').dataset.overview === 'true'
            ? []
            : Array.from(document.querySelectorAll('.uf-transition[data-kind="go"] .uf-action'), (label) => {
                const target = label.closest('[data-task]').querySelector(`[data-step="${JSON.parse(label.dataset.ufEdge)[1]}"] .uf-open`)
                return [label.textContent, target.getBoundingClientRect().left - label.getBoundingClientRect().right]
              }).filter(([, room]) => room < 10),
        )
        assert.deepEqual(covered, [], where + '動作名稱蓋住箭頭')
        // 名稱會伸到前一張畫面的邊上，但不能蓋住任何一個起點。
        const hidden = await p.evaluate(() =>
          document.querySelector('.uf-world').dataset.overview === 'true'
            ? []
            : Array.from(document.querySelectorAll('[data-task]'), (task) => {
                const dots = Array.from(task.querySelectorAll('.uf-dot:not(.uf-key)'), (dot) => [dot.dataset.source, dot.getBoundingClientRect()])
                return Array.from(task.querySelectorAll('.uf-transition[data-kind="go"] .uf-action'), (label) => {
                  const a = label.getBoundingClientRect()
                  return dots
                    .filter(([, r]) => Math.min(a.right, r.right) - Math.max(a.left, r.left) > 0 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 0)
                    .map(([source]) => label.textContent + ' 蓋到 ' + source)
                })
              }).flat(2),
        )
        assert.deepEqual(hidden, [], where + '動作名稱蓋住起點')
      }
    }
    console.log(`${tasks.length} 條任務各一列，起點都和標題齊左`)
  }
  await checkRows()
  if (only === '--rows') {
    assert.deepEqual(errors, [])
    process.exitCode = 0
    await browser.close()
    process.exit()
  }
  await p.setViewportSize({ width: 1440, height: 935 })
  // The size of the canvas moves the camera, never the diagram. Every screen, wire,
  // label and note keeps the very same place on the plane.
  const plane = () =>
    p.evaluate(() => {
      const world = document.querySelector('.uf-world')
      const at = (el) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(' ')
      const all = (selector, read) =>
        Array.from(world.querySelectorAll(selector), (el, i) => `${selector} ${i} ${el.textContent.slice(0, 20)}: ${read(el)}`)
      return [
        'plane ' + [world.dataset.planeWidth, world.dataset.base, world.dataset.noteScale, world.offsetHeight].join(' '),
        ...all('.uf-journey, .uf-summary, .uf-summary > *, .uf-plane, .uf-frame', at),
        ...all('.uf-wires path[data-wire]', (el) => el.getAttribute('d')),
        ...all('.uf-dot, .uf-action, .uf-pin, .uf-card', (el) => `${el.getAttribute('style').replace(/(?:^|;)\s*scale:[^;]*/, '')} ${el.offsetWidth} ${el.offsetHeight}`),
      ]
    })
  let drawn
  const wide = [1920, 1440, 1180, 1024, 980, 860, 768].map((width) => [width, 935])
  // The short ones show the whole flow at its smallest. One is a phone on its side.
  for (const [width, height] of [...wide, [402, 844], [402, 460], [844, 390], [320, 844]]) {
    await p.setViewportSize({ width, height })
    await get('全圖').click()
    await settle(p)
    const now = await plane()
    drawn ??= now
    assert.deepEqual(now.filter((line, i) => line !== drawn[i]).slice(0, 5), [], `${width}×${height} 的流程圖和 ${wide[0].join('×')} 排得不一樣`)
    assert.equal(now.length, drawn.length)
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
  await p.waitForFunction(() => document.querySelector('.uf-scroll').clientWidth === 1440)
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
    await p.waitForFunction(() => document.querySelector('.uf-scroll').clientWidth === 320)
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
  // panning on a landscape, fractional-height and phone-sized canvas.
  for (const width of [1440, 1180, 390]) {
    await p.setViewportSize({ width, height: 900 })
    await p.waitForFunction((w) => document.querySelector('.uf-scroll').clientWidth === w, width)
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
    await p.waitForFunction((w) => document.querySelector('.uf-scroll').clientWidth === w, width)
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

  // 標題列跟畫面在螢幕上一樣寬：標題從左緣開始，圖示固定在右邊，看得到的右緣對齊畫面右緣，外開在最外側。
  // 標題放得下就整個看得到，放不下才截短，滑過有全文。示範的標題都短，所以每張再換成剛好放得下與放不下的長度。
  const checkTitles = async (where) => {
    const bad = await p.evaluate(() => {
      const bad = []
      const box = (one) => one.getBoundingClientRect()
      // 差一點點也會出現刪節號，所以量文字本身，不看取整數的 scrollWidth。
      const text = (title) => {
        const range = document.createRange()
        range.selectNodeContents(title)
        return box(range).width
      }
      const cut = (title) => text(title) > box(title).width + 0.02
      for (const h3 of document.querySelectorAll('[data-step] h3')) {
        const [title, number] = [h3.querySelector('b'), h3.querySelector('.uf-title span')]
        const kept = [title.textContent, number.textContent]
        const say = (what) => bad.push(kept[0] + ' ' + what)
        const frame = box(h3.parentElement)
        const icons = [...h3.children].slice(1).filter((one) => box(one).width > 1)
        const k = box(h3).width / h3.offsetWidth
        const check = (long) => {
          const [left, right] = [box(h3.children[0]).left - frame.left, box(icons.at(-1).querySelector('svg')).right - frame.right]
          if (Math.max(Math.abs(left), Math.abs(right)) > 1)
            say(`${long}沒有對齊畫面兩側，左邊差 ${left.toFixed(1)}，右邊差 ${right.toFixed(1)}`)
          if ([title, ...icons].some((one, i, all) => i && box(one).left < box(all[i - 1]).right - 0.5)) say(long + '有東西疊在一起')
        }
        check('')
        if (!icons.at(-1).matches('.uf-play')) say('最右邊不是外開')
        if (icons.some((one) => box(one).width < 24 * k - 0.5)) say('的圖示不到 24 寬可以按')
        if (!h3.children[0].title.startsWith(kept[0])) say('滑過看不到全文')
        if (cut(title) && icons[0] && box(icons[0]).left - box(title).right > 12 * k) say('還有位置卻截短了')
        if (box(number).width > 1) number.textContent = '02a2'
        title.textContent = '長'.repeat(200)
        const [room, each] = [box(title).width, text(title) / 200]
        if (box(icons[0]).left - box(title).right > 12 * k) say('標題和圖示之間空著的位置沒有用到')
        if (box(number).width > 1 && number.scrollWidth > number.clientWidth + 1) say('的編號被切掉')
        check('標題很長時')
        title.textContent = '長'.repeat(Math.floor(room / each))
        if (cut(title)) say('放得下卻截短了')
        title.textContent += '長'
        if (!cut(title)) say('放不下卻沒有截短')
        ;[title.textContent, number.textContent] = kept
      }
      return bad
    })
    assert.deepEqual(bad, [], where)
  }
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((w) => document.querySelector('.uf-scroll').clientWidth === w, width)
  }
  for (const [width, height] of [[1140, 506], [1440, 900], [1600, 900], [1920, 1080]]) {
    await resize(width, height)
    await get('全圖').click()
    await settle(p)
    await checkTitles(`${width}×${height} 看全圖`)
    await p.locator('[data-step] h3 > .uf-title').first().click()
    await settle(p)
    await checkTitles(`${width}×${height} 點標題放大後`)
  }

  // 從最小一路放大到原尺寸，每一檔都一樣。
  const fingers = await p.context().newCDPSession(p)
  const pinch = async (times) => {
    const at = (reach) => [500, 940].map((x, id) => ({ id, x: 720 + (x - 720) * reach, y: 520 }))
    for (const [type, points] of [['touchStart', at(1)], ['touchMove', at(times)], ['touchEnd', []]])
      await fingers.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    await settle(p)
  }
  await resize(1440, 900)
  await get('全圖').click()
  await settle(p)
  const shown = () => p.evaluate(() => document.querySelector('[data-step] img').getBoundingClientRect().width)
  for (let last = Infinity; (await shown()) < last - 0.5; await pinch(0.6)) last = await shown()
  const stops = new Set()
  for (let i = 0; i < 60 && (await shown()) < data.width; i++, await pinch(1.08)) {
    const pct = await p.locator('.uf-pct').textContent()
    await checkTitles('縮放到 ' + pct)
    stops.add(pct)
  }
  assert(stops.size > 20, '縮放沒有一檔一檔停下來，只量到 ' + [...stops].join(' '))
  console.log(`標題列從 ${[...stops][0]} 到 ${[...stops].at(-1)} 停了 ${stops.size} 檔，圖示都對齊畫面右緣`)

  // 面板打開、收起、拉寬，側欄收合，都只是畫布變大變小。正在看什麼就繼續看什麼：
  // 全圖仍看得到全部，適合視窗仍剛好放滿，放大的那張仍放到最大，自己移動過的，畫布正中間仍是同一點。
  const camera = () =>
    p.evaluate(() => {
      const pane = document.querySelector('.uf-scroll'), v = pane.getBoundingClientRect()
      const img = document.querySelector('[data-step] img'), r = img.getBoundingClientRect(), k = img.offsetWidth / r.width
      return {
        size: r.width,
        middle: [(v.x + v.width / 2 - r.x) * k, (v.y + v.height / 2 - r.y) * k],
        on: Array.from(document.querySelectorAll('.uf-toolbar nav button[aria-pressed="true"]'), (el) => el.textContent).join(),
      }
    })
  const same = (a, b, where) => {
    const off = Math.max(Math.abs(a.size / b.size - 1) * 100, ...a.middle.map((n, i) => Math.abs(n - b.middle[i])))
    assert(off < 1.5 && a.on === b.on, `${where}：${JSON.stringify([a, b])}`)
  }
  const [task] = tasks
  const tab = p.getByRole('navigation').getByRole('button', { name: task.title, exact: true })
  const looks = [
    ['全圖', () => get('全圖').click()],
    ['適合視窗', async () => { await tab.click(); await get('適合視窗').click() }],
    ['點標題放大', () => p.locator('[data-step] h3 > .uf-title').first().click()],
  ]
  const rooms = [[740, 774], [1620, 856], [324, 700], [1140, 806]]
  for (const [name, act] of looks) {
    await act()
    await settle(p)
    for (const [width, height] of rooms) {
      await resize(width, height)
      await settle(p)
      const kept = await camera()
      await act()
      await settle(p)
      same(kept, await camera(), `畫布變成 ${width}×${height} 後，「${name}」沒有跟著重新放好`)
    }
  }
  await get('全圖').click()
  await get('放大').click()
  await get('放大').click()
  await settle(p)
  await p.locator('.uf-scroll').hover()
  await p.mouse.wheel(60, 40)
  await settle(p)
  const moved = await camera()
  for (const [width, height] of rooms) {
    await resize(width, height)
    await settle(p)
    same(await camera(), moved, `畫布變成 ${width}×${height} 後，自己移動過的位置跑掉了`)
  }
  // 全圖照有東西的範圍放在正中間。
  const spread = (selector) =>
    p.evaluate((selector) => {
      const v = document.querySelector('.uf-scroll').getBoundingClientRect()
      const all = Array.from(document.querySelectorAll(selector), (el) => el.getBoundingClientRect())
      const left = Math.min(...all.map((r) => r.left)) - v.left, right = v.right - Math.max(...all.map((r) => r.right))
      return { off: Math.abs(left - right), size: document.querySelector('[data-step] img').getBoundingClientRect().width }
    }, selector)
  const five = [[1920, 856], [1140, 806], [740, 774], [724, 642], [390, 700]]
  for (const [width, height] of five) {
    await resize(width, height)
    await get('全圖').click()
    await settle(p)
    const plain = await spread('.uf-plane')
    assert(plain.off < 2, `${width}×${height} 的全圖左右差 ${plain.off.toFixed(1)} px`)
  }
  // 開了返回線再關掉，要回到原位。
  if (await returns.count()) {
    await resize(1140, 806)
    if ((await returns.getAttribute('aria-pressed')) === 'true') await returns.click()
    for (const [name, act] of looks.slice(0, 2)) {
      await act()
      await settle(p)
      const start = await camera()
      for (let i = 0; i < 2; i++) {
        await returns.click()
        await settle(p)
      }
      assert.deepEqual(await camera(), start, `「${name}」時開了返回線再關掉，沒有回到原位`)
    }
  }
  // 視窗再大，全圖也要放滿，除非已經是原尺寸。
  for (const [width, height] of [[1620, 856], [2260, 1300]]) {
    await resize(width, height)
    await get('全圖').click()
    await settle(p)
    const room = await p.evaluate(() => {
      const r = document.querySelector('.uf-world').getBoundingClientRect(), v = document.querySelector('.uf-scroll').getBoundingClientRect()
      return Math.max(r.width / v.width, r.height / v.height)
    })
    const full = (await camera()).size >= data.width - 1
    assert(full || Math.abs(room - 1) < 0.01, `${width}×${height} 的全圖沒有放滿畫布，只佔 ${room.toFixed(2)}`)
  }
  console.log('畫布變大變小時，全圖、適合視窗、點標題放大與自己移動的位置都照舊')

  // 下方面板拉到最上面會把畫布整個蓋住。收下來之後，要回到剛才放大的那張畫面。
  await p.setViewportSize({ width: 1140, height: 560 })
  await p.waitForFunction(() => document.querySelector('.uf-scroll').clientWidth === 1140)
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
          // 常見的動作名稱是五、六個字，折成兩行比一行難讀。
          if (Array.from(b.textContent).length <= 6 && b.offsetHeight > 32) issues.push('動作名稱折成兩行 ' + b.textContent)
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
        // 往更遠畫面的線會經過別條線的終點，箭頭要畫在所有線的上面才不會被劃掉。
        const drawn = Array.from(task.querySelectorAll('.uf-wires path'), (path) => (path.hasAttribute('marker-end') ? 'end' : path.dataset.wire ? 'wire' : '')).filter(Boolean)
        if (drawn.filter((one) => one === 'end').length !== drawn.filter((one) => one === 'wire').length || drawn.lastIndexOf('wire') > drawn.indexOf('end')) issues.push('箭頭沒有畫在所有線的上面')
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

  // 剛打開、什麼都還沒動，畫面就要清楚。縮圖不夠大時換成原圖，夠大時不多載。用兩倍螢幕，需要的像素最多。
  const seen = new Set()
  for (const [width, height] of [[2260, 1300], [1620, 910], [1140, 860], [740, 774], [390, 700]]) {
    const fresh = await localPage(browser, url, { viewport: { width, height }, deviceScaleFactor: 2, locale: 'zh-TW' }, errors)
    await fresh.goto(url.href)
    await fresh.locator('[data-step] img').first().waitFor()
    await settle(fresh)
    const [need, own, full] = await fresh.locator('[data-step] img').first().evaluate((img) => [img.getBoundingClientRect().width * devicePixelRatio, img.naturalWidth, img.getAttribute('src') === img.dataset.full])
    const small = need > data.width / 3
    seen.add(small)
    assert.equal(full, small, `${width}×${height} 剛打開時，畫面要 ${Math.round(need)} px 寬，用的圖只有 ${own}`)
    await fresh.close()
  }
  console.log('剛打開時的圖都夠清楚', seen.has(true) ? '' : '（這支流程在這幾種大小都不需要原圖）')
  assert.equal(await p.locator('.uf-stage, iframe[data-uf-viewport]').count(), 0, '一般瀏覽不應載入內嵌原型')
  assert.deepEqual(errors, [])
  console.log('PASS')
} finally {
  await browser.close()
}
