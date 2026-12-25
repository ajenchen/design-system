/**
 * 焦點框「畫出來了沒」的逐點量具(BL-510;0.1.0-beta.168)。
 *
 * 量的是畫面,不是屬性:computed outline 對、畫面上卻被有定位的內容 / 黏頂表頭 / 釘選欄蓋掉一段(M32:DOM-pass ≠ visual-pass)。
 * 量法:整頁把 `--ring` 換成洋紅 rgb(255,0,255)(DS 的內容不會用到的顏色)再截框的矩形,沿四邊逐點判框所在的兩格
 *(內描邊 `focus-ring-inset` = 元素盒最外 2px)是不是洋紅;圓角那 8px 不判(框沿圓角彎,直線上的兩格會落在角外)。
 * **不用「聚焦前後兩張的差」**:框色 `--ring` 與勾選後的勾選框底色 `--primary` 同色,框畫在勾選框上面時兩張在那裡一樣,
 * 差值法會把「畫在上面」誤判成「被蓋」(2026-12-14 協調者 probe-ring.mjs 就這樣誤判過;換洋紅重量 0 被蓋)。
 * 同一個量法最早寫在 scripts/gates/browser/data-table-invariants.mjs I32(2026-12-14);2026-12-17 起那支閘也改用本檔,量法只剩這一份
 *(協調者暫存 probe-ring2.mjs 收進 repo)。
 *
 * 儀器(任一不成立 = 量不到,不是綠):洋紅真的套上(同一頁解出 var(--ring))、焦點在受測元素上而且命中 :focus-visible、
 * 框的矩形整個在視窗內且不小於 20px、截圖前版面靜止。
 *
 * 用法:
 *   import { ringEdgeGaps } from '../../lib/ring-edge-probe.mjs'
 *   const r = await ringEdgeGaps(page, { selector: '[data-radix-scroll-area-viewport][tabindex="0"]', settle })
 *   r.instrument.length → 量不到;否則 r.total = 沒畫出來的點數、r.segs = 每段缺口與蓋在上面的元素
 *   框畫在別的元素上(例:DataTable 捲動區停點的框畫在盒外的 `.dtScrollStopRing`)→ 另傳 rect: { x, y, w, h }(視窗座標),
 *   selector 仍是拿焦點的那個元素(儀器照樣驗焦點在它身上)
 *   node scripts/lib/ring-edge-probe.mjs --selftest   純函式兩面(合成圖:整圈洋紅 → 0;蓋掉一段 → 指名那一段;圓角不判)
 */
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const RING_MARK = 'rgb(255, 0, 255)'
// 圓角不判的長度 = DS 一般元件最大的圓角(--radius-lg;--radius-full 的膠囊不是捲動區)
// @value-source: packages/design-system/src/tokens/radius/radius.css 「--radius-lg:   8px;」
export const CORNER_SKIP_PX = 8
/** 洋紅判準(抗鋸齒與色彩管理留寬:紅藍 ≥ 200、綠 ≤ 90) */
export const isMark = (r, g, b) => r >= 200 && g <= 90 && b >= 200

/**
 * 純函式:img = { w, h, ch, data }(框的矩形整張截圖,左上 = 框的左上)。框所在的兩格(最外兩排 / 兩欄)逐點判洋紅。
 * 回 { miss: { top, bottom, left, right }(各是沒畫出來的座標,已加上 x0 / y0), drawn(畫出來的點數), total }。
 */
export function edgeMisses(img, { x0 = 0, y0 = 0, corner = CORNER_SKIP_PX } = {}) {
  const { w: W, h: H, ch, data } = img
  const is = (x, y) => { const i = (y * W + x) * ch; return isMark(data[i], data[i + 1], data[i + 2]) }
  const miss = { top: [], bottom: [], left: [], right: [] }
  let drawn = 0
  for (let x = corner; x < W - corner; x++) {
    if (is(x, 0) && is(x, 1)) drawn++; else miss.top.push(x0 + x)
    if (is(x, H - 1) && is(x, H - 2)) drawn++; else miss.bottom.push(x0 + x)
  }
  for (let y = corner; y < H - corner; y++) {
    if (is(0, y) && is(1, y)) drawn++; else miss.left.push(y0 + y)
    if (is(W - 1, y) && is(W - 2, y)) drawn++; else miss.right.push(y0 + y)
  }
  return { miss, drawn, total: Object.values(miss).reduce((n, a) => n + a.length, 0) }
}

/** 純函式:缺口座標 → 連續段 [{ edge, from, to }] */
export function gapSegments(miss) {
  const segs = []
  for (const [edge, arr] of Object.entries(miss)) {
    let s = null
    for (const v of [...arr, NaN]) {
      if (s && v === s[1] + 1) { s[1] = v; continue }
      if (s) segs.push({ edge, from: s[0], to: s[1] })
      s = Number.isNaN(v) ? null : [v, v]
    }
  }
  return segs
}

function decodeScreenshot(buf) {
  const { PNG } = createRequire(join(ROOT, 'package.json'))('pngjs')
  const png = PNG.sync.read(buf)
  return { w: png.width, h: png.height, ch: 4, data: png.data }
}

/**
 * 在頁面上量一個已聚焦元素的焦點框。selector = 受測元素(要是 document.activeElement);settle = 截圖前等版面靜止的函式(回 true / false);
 * rect = 框的矩形(不傳 = 受測元素自己的盒)。
 * 回 { instrument: [量不到的原因], total, drawn, rect: [x0, y0, x1, y1], segs: ['邊 起–訖(長度,蓋在上面的元素)'] }。
 */
export async function ringEdgeGaps(page, { selector, settle = null, rect: givenRect = null }) {
  const mark = await page.addStyleTag({ content: `*{--ring:${RING_MARK}!important}` })
  try {
    const settled = settle ? await settle() : true
    const state = await page.evaluate(([sel, want]) => {
      const p = document.createElement('div')
      p.style.outline = '2px solid var(--ring)'
      document.body.appendChild(p)
      const color = getComputedStyle(p).outlineColor
      p.remove()
      const a = document.activeElement
      const target = document.querySelector(sel)
      const r = (a && a.matches(sel) ? a : target)?.getBoundingClientRect()
      return { marked: color === want, focused: !!a && a.matches(sel), focusVisible: !!a && a.matches(':focus-visible'), vw: window.innerWidth, vh: window.innerHeight, rect: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null }
    }, [selector, RING_MARK])
    const instrument = []
    if (!settled) instrument.push('互動後版面沒有靜止')
    if (!state.marked) instrument.push('框色沒換成洋紅')
    if (!state.focused) instrument.push(`焦點不在 ${selector}`)
    else if (!state.focusVisible) instrument.push('受測元素沒命中 :focus-visible')
    const rect = givenRect ?? state.rect ?? { x: -1, y: -1, w: 0, h: 0 }
    const x0 = Math.round(rect.x), y0 = Math.round(rect.y), x1 = Math.round(rect.x + rect.w) - 1, y1 = Math.round(rect.y + rect.h) - 1
    if (x0 < 0 || y0 < 0 || x1 >= state.vw || y1 >= state.vh || x1 - x0 < 20 || y1 - y0 < 20) instrument.push(`框的矩形 [${x0},${y0},${x1},${y1}] 不在視窗內或太小`)
    if (instrument.length) return { instrument }
    const img = decodeScreenshot(await page.screenshot({ clip: { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } }))
    const { miss, drawn, total } = edgeMisses(img, { x0, y0 })
    const segs = gapSegments(miss)
    // 每段缺口取中點,記下蓋在上面的那個元素(診斷用,不參與判定)
    for (const g of segs) {
      const m = Math.round((g.from + g.to) / 2)
      const pt = g.edge === 'top' ? [m, y0 + 1] : g.edge === 'bottom' ? [m, y1 - 1] : g.edge === 'left' ? [x0 + 1, m] : [x1 - 1, m]
      g.by = await page.evaluate(([x, y]) => {
        const el = document.elementsFromPoint(x, y)[0]
        if (!el) return null
        const cs = getComputedStyle(el)
        return `${el.tagName.toLowerCase()}${el.getAttribute('role') ? `[${el.getAttribute('role')}]` : ''}${[...el.attributes].filter((a) => a.name.startsWith('data-') && !/data-(index|row-index|state)$/.test(a.name)).slice(0, 2).map((a) => `[${a.name}]`).join('')}(${cs.position}${cs.zIndex !== 'auto' ? ` z${cs.zIndex}` : ''})`
      }, pt)
    }
    return { instrument: [], total, drawn, rect: [x0, y0, x1, y1], segs: segs.map((g) => `${g.edge} ${g.from}–${g.to}(${g.to - g.from + 1}px,${g.by})`) }
  } finally {
    await mark.evaluate((el) => el.remove()).catch(() => {})
  }
}

// ── selftest(純函式兩面;瀏覽器那一面在呼叫它的閘裡做)───────────────────────────
function selftest() {
  let fails = 0
  const expect = (ok, what) => { console.log(`  ${ok ? '✓' : '✗'} ${what}`); if (!ok) fails++ }
  const W = 60, H = 40
  const canvas = (paint) => {
    const data = new Uint8Array(W * H * 4).fill(255)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = paint(x, y); if (c) data.set(c, (y * W + x) * 4) }
    return { w: W, h: H, ch: 4, data }
  }
  const M = [255, 0, 255, 255]
  const ring = (x, y) => (x < 2 || y < 2 || x >= W - 2 || y >= H - 2 ? M : null)
  let r = edgeMisses(canvas(ring))
  expect(r.total === 0 && r.drawn === 2 * (W - 16) + 2 * (H - 16), `整圈洋紅 → 0 缺口(畫出 ${r.drawn} 點)`)
  r = edgeMisses(canvas((x, y) => (x >= W - 2 && y >= 12 && y < 28 ? [255, 255, 255, 255] : ring(x, y))))
  const segs = gapSegments(r.miss)
  expect(r.total === 16 && segs.length === 1 && segs[0].edge === 'right' && segs[0].from === 12 && segs[0].to === 27, `右緣 16px 被蓋 → 指名 right 12–27(實得 ${JSON.stringify(segs)})`)
  r = edgeMisses(canvas((x, y) => (x === W - 2 && y >= 12 && y < 28 ? [0, 101, 234, 255] : ring(x, y))))
  expect(r.miss.right.length === 16, '只蓋掉內側那 1px(框只剩外側一格)→ 也算缺(兩格都要是框色)')
  r = edgeMisses(canvas((x, y) => (x < 8 && y < 8 ? null : ring(x, y))))
  expect(r.total === 0, '圓角 8px 內沒畫 → 不判(框沿圓角彎)')
  r = edgeMisses(canvas((x, y) => (ring(x, y) ? [0, 101, 234, 255] : null)))
  expect(r.drawn === 0 && r.total === 2 * (W - 16) + 2 * (H - 16), '框是 --primary 藍(沒換成洋紅)→ 全部算缺,不會因為跟內容同色被當成畫出來')
  r = edgeMisses(canvas(ring), { x0: 100, y0: 50 })
  expect(r.total === 0, '帶偏移 → 結果不變')
  r = edgeMisses(canvas((x, y) => (y < 2 && x >= 20 && x < 30 ? [250, 100, 250, 255] : ring(x, y))), { x0: 100, y0: 50 })
  expect(r.miss.top.join() === Array.from({ length: 10 }, (_, i) => 120 + i).join(), '洋紅被半透明蓋過(綠 > 90)→ 算缺,座標帶偏移')
  console.log(fails ? `✗ ring-edge-probe selftest FAIL ${fails}` : '✓ ring-edge-probe selftest PASS')
  return fails ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv.includes('--selftest')) process.exitCode = selftest()
