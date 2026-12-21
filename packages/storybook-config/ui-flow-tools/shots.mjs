import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { checkFlow } from './check-flow.mjs'
const { chromium } = createRequire(resolve('package.json'))('playwright')
const [url, source, dest, mode, extra] = process.argv.slice(2)
if (!dest || extra || (mode !== '--write' && mode !== '--check'))
  throw Error('node shots.mjs <iframe.html URL 含 id> <graph.json> <輸出目錄> --write 或 --check')
const origin = new URL(url)
if (
  !['http:', 'https:'].includes(origin.protocol) ||
  !['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname) ||
  !origin.searchParams.get('id') ||
  !origin.pathname.endsWith('/iframe.html')
)
  throw Error('請使用本機測試站的 iframe.html 與 story id')
const graph = JSON.parse(await readFile(source, 'utf8'))
checkFlow(graph)
const viewport = { width: 1440, height: 900 }
const edges = [
  ...Object.entries(graph.nodes)
    .filter(([id]) => id !== graph.start)
    .map(([to, { from, action, trigger }]) => ({ from, to, action, trigger })),
  ...graph.links,
]
const describe = ({ from, to, action }) => from + ' → ' + to + '（' + action + '）'
for (const edge of edges) {
  const t = edge.trigger
  if (!t || (t.key !== undefined ? t.key !== 'Escape' : !t.role || !t.name))
    throw Error(describe(edge) + ' 缺少有效的 trigger')
}

// 等字型、有限轉場與連續兩個穩定畫格。無限循環交給截圖時的 animations 選項。
async function settle(page) {
  await page.evaluate(async () => {
    const ready = async () => {
      await document.fonts.ready
      let still = 0
      while (still < 2) {
        await new Promise(requestAnimationFrame)
        const moving = document
          .getAnimations()
          .filter(
            (a) =>
              (a.pending || a.playState === 'running') &&
              Number.isFinite(a.effect?.getComputedTiming().endTime),
          )
        if (!moving.length) still++
        else {
          still = 0
          await Promise.allSettled(moving.map((a) => a.finished))
        }
      }
    }
    let timer
    try {
      await Promise.race([
        ready(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('字型或轉場沒有完成')), 6000)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  })
}

const byRole = (root, { role, name }) => root.getByRole(role, { name, exact: true })
const byText = (root, text) => root.getByText(text, { exact: true }).filter({ visible: true })
function within(page, scope) {
  if (!scope) return page
  if (scope.heading)
    return byRole(page, { role: 'heading', name: scope.heading }).locator('xpath=ancestor::header[1]')
  return byRole(page, scope)
}

async function unique(locator, label) {
  const count = await locator.count()
  if (count !== 1) throw Error(label + ' 找到 ' + count + ' 個，請確認名稱與範圍')
  return locator
}

async function hover(page, outgoing) {
  for (const { trigger } of outgoing) {
    if (!trigger.hoverText) continue
    const text = byText(within(page, trigger.scope), trigger.hoverText)
    await unique(text, trigger.hoverText)
    await text.hover({ timeout: 5000 })
    await settle(page)
  }
}

async function measure(page, outgoing) {
  const result = []
  for (const { from, to, action, trigger: t } of outgoing) {
    const edge = { from, to, action }
    if (t.key === 'Escape') {
      result.push({ ...edge, key: t.key })
      continue
    }
    const label = describe(edge) + ' ' + t.name
    const root = within(page, t.scope)
    if (t.scope) await unique(root, label + ' 的 scope')
    const control = await unique(byRole(root, t).filter({ visible: true }), label)
    if (!(await control.isEnabled())) throw Error(label + ' 無法操作')
    // 有些可排序列的按鈕僅供鍵盤使用。此時必須明確指定同一範圍內可見的列文字。
    const target = t.visibleText ? await unique(byText(root, t.visibleText), label + ' 的文字') : control
    const rect = await target.evaluate((el, label) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      if (!(width > 0 && height > 0) || x < 0 || y < 0 || x + width > innerWidth || y + height > innerHeight)
        throw Error(label + ' 尺寸為零或超出畫面')
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
        throw Error(label + ' 看不見')
      const hit = document.elementFromPoint(x + width / 2, y + height / 2)
      if (!el.contains(hit))
        throw Error(label + ' 中心被遮擋，命中 ' + (hit?.outerHTML.slice(0, 110) ?? '畫面外'))
      return { x, y, width, height }
    }, label)
    result.push({ ...edge, ...rect })
  }
  return result
}

// 關閉局部重繪，避免搜尋欄更新後相鄰圓角邊框的反鋸齒在不同次重播相差一階。
const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
const frames = new Map()
let failures = 0
try {
  for (const id of Object.keys(graph.nodes)) {
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      locale: 'zh-TW',
      timezoneId: 'Asia/Taipei',
    })
    try {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.context().routeWebSocket('**/*', (socket) => {
        errors.push('未預期的 WebSocket')
        return socket.close()
      })
      await page.context().route('**/*', (route) => {
        const req = route.request()
        if (new URL(req.url()).origin === origin.origin && ['GET', 'HEAD'].includes(req.method()))
          return route.continue()
        errors.push('未預期的資源或寫入 ' + new URL(req.url()).origin)
        return route.abort()
      })
      const u = new URL(origin)
      u.searchParams.set('viewMode', 'story')
      u.searchParams.set('args', 'node:' + id)
      await page.clock.setFixedTime(new Date('2026-01-15T02:00:00Z'))
      await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 30000 })
      const locator = page.locator('[data-flow-ready="' + id + '"]')
      try {
        await locator.waitFor({ timeout: 30000 })
      } catch {
        throw Error('畫面沒有就緒 ' + (errors[0] || (await page.locator('body').innerText()).slice(-190)))
      }
      const outgoing = edges.filter((edge) => edge.from === id)
      await settle(page)
      // 終點記錄操作後保留的內容。通知本身另用互動測試核對，避免取到退場中的一幀。
      const toast = page.locator('[data-sonner-toast]').first()
      if (graph.nodes[id].keepToast) {
        if (!(await toast.isVisible())) throw Error('預期的通知沒有出現')
      } else if (await toast.count()) {
        await toast.waitFor({ state: 'detached', timeout: 18000 })
        await settle(page)
      }
      await hover(page, outgoing)
      const rect = await locator.boundingBox()
      if (
        !rect ||
        !rect.width ||
        !rect.height ||
        rect.x + rect.width <= 0 ||
        rect.y + rect.height <= 0 ||
        rect.x >= viewport.width ||
        rect.y >= viewport.height
      )
        throw Error('焦點不在可見範圍')
      if (errors.length) throw Error(errors[0])
      const anchors = await measure(page, outgoing)
      const bytes = await page.screenshot({
        fullPage: false,
        animations: 'disabled',
        caret: 'hide',
        timeout: 15000,
      })
      if (errors.length) throw Error(errors[0])
      if (!isDeepStrictEqual(anchors, await measure(page, outgoing))) throw Error('觸發位置在截圖期間移動')
      if (graph.nodes[id].keepToast && !(await toast.isVisible())) throw Error('通知在取景期間消失')
      if (!graph.nodes[id].keepToast && (await toast.count())) throw Error('取景期間出現暫時通知')
      frames.set(id, { bytes, anchors })
      if (mode === '--check' && !(await readFile(resolve(dest, id + '.png'))).equals(bytes))
        throw Error('畫面已改變，請檢查差異')
      console.log(id, 'OK', viewport.width + '×' + viewport.height, '操作數', anchors.length)
    } catch (e) {
      failures++
      console.error(id, e.message.slice(0, 320))
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}

// 按 graph 的原始順序輸出，保留 DOMRect 的小數。整批通過才更新檔案。
if (frames.size === Object.keys(graph.nodes).length) {
  const measured = edges.map((edge) =>
    frames.get(edge.from).anchors.find((a) => a.to === edge.to && a.action === edge.action),
  )
  const manifest = { ...viewport, edges: measured }
  const file = resolve(dest, 'anchors.json')
  if (mode === '--write' && !failures) {
    await mkdir(dest, { recursive: true })
    for (const [id, { bytes }] of frames) await writeFile(resolve(dest, id + '.png'), bytes)
    await writeFile(file, JSON.stringify(manifest, null, 2) + '\n')
  } else if (mode === '--check') {
    const previous = JSON.parse(await readFile(file, 'utf8'))
    if (!isDeepStrictEqual(manifest, previous)) {
      failures++
      console.error('anchors.json 已改變，請核對畫面尺寸、連線與觸發位置')
      measured.forEach((edge, i) => {
        if (!isDeepStrictEqual(edge, previous?.edges?.[i]))
          console.error(describe(edge), previous?.edges?.[i], '→', edge)
      })
    }
  }
  if (!failures) console.log('anchors.json OK', measured.length, '條連線')
}
if (failures) process.exitCode = 1
