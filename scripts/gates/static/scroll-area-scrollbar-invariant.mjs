#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲軸 「捲軸出現時,整份文件不掛會攔的滾輪監聽」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲軸 「預設指標進到捲動區才出現,離開後過 600 毫秒才收(有離場動畫就播完再收);滑塊最短 18px;拖滑塊照比例捲,點軌道時滑塊的中間到指標上;兩條都在時橫捲軸讓開角落;右到左時直捲軸在左」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲軸 「還在中間 → 只捲這一區;捲到頭尾 → 往外接。外面的捲動區把捲軸捲到指標底下 → 裡面不動」
 * @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#禁止事項 「捲動區裡的第一層內容,父層標 `data-scroll-content`,樣式與檢查都指它」
 * @gate-contract
 *   保證: ScrollArea 的捲軸(scroll-area.spec.md「捲軸」):
 *         L  捲軸在畫面上(一條、兩條、`type="always"`)→ document 與 window 上沒有會攔的(`passive: false`)滾輪監聽,只掛在捲軸自己身上;
 *            捲軸收起就拿掉。整份文件掛著的話,瀏覽器每一次開始捲都要先等主執行緒(0.1.0-beta.168 之前用 Radix 的捲軸就是這樣);
 *         W  滑鼠停在捲軸上滾 → 內容照樣捲、外面不動(直、橫各一格);捲到底之後往外接;這一下不是從捲軸上開始、瀏覽器已經在捲外面 → 裡面不動;
 *         V  指標進到捲動區才出現,離開後還在,過 600 毫秒才收;有離場動畫就播完再收;
 *         D  拖滑塊:內容照比例走、放開後整頁選得了字;點軌道:滑塊的中間到指標上;
 *         R  右到左:直捲軸在左、橫滑塊從右邊起、往左拖內容往左捲;捲軸在畫面上時換方向,直捲軸與角落一起換邊;
 *         S  兩條都在時橫捲軸讓開角落、不鑽到直捲軸底下;內容再長滑塊也有 18px;內容變長滑塊跟著變短。
 *         P  捲軸在錨定浮層裡(elevation.spec.md「在浮層上捲動」):停在捲軸上捲到底、到頂 → 清單停住,再滾外面也不動;從外面開始的那次捲動,指標落到捲軸上照樣捲外面。
 *         C  DS 的樣式與檢查指捲動內容時用 `data-scroll-content`,不從 viewport 往下數層數(數一層 = Radix 自己那一層,准;兩層以上 = 紅);不開瀏覽器,最先跑。
 *   紅: 任一格不符 → 指名那一格與量到的值,exit 1。
 *   綠: 全部相符。--selftest 逐一弄壞捲軸(監聽掛回 document、不自己捲、不攔、立刻收、不等動畫…),必須剛好紅指定的格;沒有任何弄壞法打得紅的格 = 零證據,也判紅。
 *   量法: DS 原始碼打包進空白頁(`scripts/lib/ds-source-rows.mjs`,不需要 storybook 建置),真的滑鼠移動、按住、滾輪;
 *         監聽清單由頁面在掛 React 之前包一層 add / removeEventListener 記下。只有「瀏覽器已經在捲外面」造不出穩定的真事件,用不能取消的合成滾輪事件。
 *
 *   node scripts/gates/static/scroll-area-scrollbar-invariant.mjs [--selftest]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const FILE = 'components/ScrollArea/scroll-area-scrollbar.tsx'
const HANDOFF = 'lib/overlay-scroll-handoff.ts'
/** 捲動區的大小與內容:造情境的輸入,不是判準 */
// @value-role: fixture — 捲動區 300×200、每列 30px、橫的內容 700px
const BOX = { width: 300, height: 200, row: 30, wide: 700 }
// @value-source: packages/design-system/src/components/ScrollArea/scroll-area.spec.md 「離開後過 600 毫秒才收」
const HIDE_DELAY_MS = 600
// @value-source: packages/design-system/src/components/ScrollArea/scroll-area.spec.md 「滑塊最短 18px」
const MIN_THUMB_PX = 18
// @value-source: packages/design-system/src/components/ScrollArea/scroll-area.spec.md 「固定 10px」
const BAR_PX = 10
/** 滾一格、拖一段都用一列的高 */
const STEP_PX = BOX.row
// @value-source: packages/design-system/src/lib/overlay-scroll-handoff.ts 「const WHEEL_GESTURE_GAP_MS = 200」
const WHEEL_GESTURE_GAP_MS = 200
// @value-source: packages/design-system/src/components/ScrollArea/scroll-area.tsx 「1px 以內當放得下 = 小數像素捨入」
const TOL_PX = 1

const harness = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
const w = window as any
const listeners: any[] = w.__wheel = []
const { addEventListener: add, removeEventListener: remove } = EventTarget.prototype
EventTarget.prototype.addEventListener = function (this: any, type: string, fn: any, o: any) {
  if (type === 'wheel' && typeof o === 'object' && o?.passive === false) listeners.push({ target: this, fn })
  return add.call(this, type, fn, o)
}
EventTarget.prototype.removeEventListener = function (this: any, type: string, fn: any, o: any) {
  const at = type === 'wheel' ? listeners.findIndex((l) => l.target === this && l.fn === fn) : -1
  if (at >= 0) listeners.splice(at, 1)
  return remove.call(this, type, fn, o)
}
const Rows = ({ n = 40, wide = false }) => <div style={{ width: wide ? ${BOX.wide} : undefined }}>{Array.from({ length: n }, (_, i) => <div key={i} style={{ height: ${BOX.row} }}>第 {i} 列</div>)}</div>
const size = { width: ${BOX.width}, height: ${BOX.height} }
const Growing = () => { const [n, setN] = React.useState(20); w.__grow = () => setN(80); return <ScrollArea style={size}><Rows n={n} /></ScrollArea> }
const Turning = () => { const [dir, setDir] = React.useState<'ltr' | 'rtl'>('ltr'); w.__turn = () => setDir('rtl'); return <ScrollArea dir={dir} style={size}><Rows wide /><ScrollBar orientation="horizontal" /></ScrollArea> }
const CASES: any = {
  outer: () => <div data-outer style={{ width: 400, height: 300, overflow: 'auto' }}><ScrollArea style={size}><Rows wide /><ScrollBar orientation="horizontal" /></ScrollArea><div style={{ height: 900, width: 900 }} /></div>,
  always: () => <ScrollArea type="always" style={size}><Rows /></ScrollArea>,
  rtl: () => <ScrollArea dir="rtl" style={size}><Rows wide /><ScrollBar orientation="horizontal" /></ScrollArea>,
  long: () => <ScrollArea style={size}><Rows n={2000} /></ScrollArea>,
  growing: () => <Growing />,
  turning: () => <Turning />,
  layer: () => <TooltipProvider><div data-outer style={{ width: 500, height: 300, overflow: 'auto' }}><p data-far>說明</p><div style={{ height: 80 }} /><Popover defaultOpen><PopoverTrigger>篩選</PopoverTrigger><PopoverContent aria-label="篩選"><ScrollArea type="always" style={{ width: 200, height: 120 }}><Rows n={12} /></ScrollArea></PopoverContent></Popover><div style={{ height: 900 }} /></div></TooltipProvider>,
  leaving: () => <><style>{'@keyframes bar-out { to { opacity: .2 } } .bar-out[data-state=hidden] { animation: bar-out 400ms }'}</style><ScrollArea scrollHideDelay={0} style={size}><Rows wide /><ScrollBar orientation="horizontal" className="bar-out" /></ScrollArea></>,
}
const root = createRoot(document.getElementById('root')!)
let n = 0
w.__show = (id: string) => { const Case = CASES[id]; root.render(<div key={n++} data-case={id} style={{ padding: 20 }}><Case /></div>) }
root.render(<div data-harness-ready>ready</div>)
`

// 一次只畫一格;浮層畫在格子外面,所以不限定在格子裡找
const AREA = '[data-radix-scroll-area-viewport]'
const BAR = { y: '[data-orientation="vertical"]', x: '[data-orientation="horizontal"]' }
const near = (a, b) => Math.abs(a - b) <= TOL_PX
const boxOf = (page, selector) => page.locator(selector).first().boundingBox()
const middle = async (page, selector) => { const b = await boxOf(page, selector); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const scrolls = (page) => page.evaluate((area) => { const v = document.querySelector(area); const o = document.querySelector('[data-outer]'); return { x: v.scrollLeft, y: v.scrollTop, maxY: v.scrollHeight - v.clientHeight, maxX: v.scrollWidth - v.clientWidth, outer: o ? o.scrollTop + o.scrollLeft : 0 } }, AREA)
/** 指標進到捲動區,等捲軸與滑塊都畫好(這一格要的那幾條) */
async function enter(page, axes = ['y']) {
  const b = await boxOf(page, AREA)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 })
  for (const axis of axes) await page.waitForSelector(`${BAR[axis]} > *`)
}
/** 捲動事件與版面都跟上 */
const frames = (page, n = 6) => page.evaluate((count) => new Promise((done) => { const tick = (left) => (left ? requestAnimationFrame(() => tick(left - 1)) : done()); tick(count) }), n)
/** 滾一格,等裡面或外面動了、再等它停(都沒動 = 等 1 秒後照實回) */
async function wheel(page, dx, dy) {
  const before = JSON.stringify(await scrolls(page))
  await page.mouse.wheel(dx, dy)
  for (let last = before, still = 0, waited = 0; still < 4 && waited < 20; waited++) {
    await frames(page, 3)
    const now = JSON.stringify(await scrolls(page))
    still = now !== before && now === last ? still + 1 : 0
    last = now
  }
}
const listenersAt = (page) => page.evaluate(() => window.__wheel.map(({ target: t }) => (t === document ? 'document' : t === window ? 'window' : t.dataset?.orientation ? '捲軸' : t.tagName)))
const thumbBox = (page, axis) => boxOf(page, `${BAR[axis]} > *`)

const rows = [
  { id: 'L-two', group: 'wheel', show: 'outer', what: '兩條捲軸都在:會攔的滾輪監聽只在捲軸自己身上,收起就拿掉', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const shown = await listenersAt(page)
    await page.mouse.move(900, 700)
    await page.waitForSelector(BAR.y, { state: 'detached' })
    const gone = await listenersAt(page)
    return [shown.length === 2 && shown.every((at) => at === '捲軸') && gone.length === 0, `在場時 ${shown.join('、')};收起後 ${gone.join('、') || '沒有'}`]
  } },
  { id: 'L-always', group: 'wheel', show: 'always', what: '一直顯示的捲軸:同上', run: async ({ page }) => {
    await page.waitForSelector(`${BAR.y} > *`)
    const at = await listenersAt(page)
    return [at.length === 1 && at[0] === '捲軸', at.join('、') || '沒有']
  } },
  { id: 'W-y', group: 'wheel', show: 'outer', what: '停在直捲軸上滾:內容捲、外面不動', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const at = await middle(page, BAR.y)
    await page.mouse.move(at.x, at.y)
    await frames(page)
    await wheel(page, 0, STEP_PX)
    const { y, outer } = await scrolls(page)
    return [near(y, STEP_PX) && outer === 0, `內容 ${y}、外面 ${outer}`]
  } },
  { id: 'W-x', group: 'wheel', show: 'outer', what: '停在橫捲軸上橫滾:內容捲、外面不動', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const at = await middle(page, BAR.x)
    await page.mouse.move(at.x, at.y)
    await frames(page)
    await wheel(page, STEP_PX, 0)
    const { x, outer } = await scrolls(page)
    return [near(x, STEP_PX) && outer === 0, `內容 ${x}、外面 ${outer}`]
  } },
  { id: 'W-end', group: 'wheel', show: 'outer', control: true, what: '對照:內容已經到底,停在捲軸上再滾 → 往外接', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    await page.evaluate((area) => { document.querySelector(area).scrollTop = 1e6 }, AREA)
    const at = await middle(page, BAR.y)
    await page.mouse.move(at.x, at.y)
    await frames(page)
    await wheel(page, 0, STEP_PX)
    const { y, maxY, outer } = await scrolls(page)
    return [near(y, maxY) && outer > 0, `內容 ${y} / ${maxY}、外面 ${outer}`]
  } },
  { id: 'W-foreign', group: 'wheel', show: 'outer', what: '瀏覽器已經在捲外面、捲軸剛好到指標底下:裡面不動;從捲軸上開始的那一次照捲', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const read = (cancelable) => page.evaluate(([bar, area, delta, can]) => {
      document.querySelector(bar).dispatchEvent(new WheelEvent('wheel', { deltaY: delta, bubbles: true, cancelable: can }))
      return document.querySelector(area).scrollTop
    }, [BAR.y, AREA, STEP_PX, cancelable])
    const foreign = await read(false)
    const own = await read(true)
    const kept = await read(false)
    return [foreign === 0 && near(own, STEP_PX) && near(kept, 2 * STEP_PX), `外面開始的 ${foreign};自己開始的 ${own} → ${kept}`]
  } },
  { id: 'V-hover', group: 'show', show: 'long', what: `指標進來才出現,離開後還在,過 ${HIDE_DELAY_MS} 毫秒才收`, run: async ({ page }) => {
    const before = await page.locator(BAR.y).count()
    await enter(page)
    const lasted = await page.evaluate((bar) => { window.__left = new Promise((done) => {
      document.querySelector(bar).parentElement.addEventListener('pointerleave', () => { const from = performance.now(); const tick = () => (document.querySelector(bar) ? requestAnimationFrame(tick) : done(performance.now() - from)); tick() }, { once: true })
    }); return true }, BAR.y) && (await page.mouse.move(900, 700), await page.evaluate(() => window.__left))
    return [before === 0 && lasted >= HIDE_DELAY_MS && lasted < 2 * HIDE_DELAY_MS, `進來前 ${before} 條;離開後 ${Math.round(lasted)} 毫秒收起`]
  } },
  { id: 'V-leaving', group: 'show', show: 'leaving', motion: 'no-preference', what: '捲軸有離場動畫 → 播完再收', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    await page.evaluate((bar) => { const el = document.querySelector(bar); window.__ended = false; el.addEventListener('animationend', () => { window.__ended = true }) }, BAR.x)
    await page.mouse.move(900, 700)
    await page.waitForSelector(BAR.x, { state: 'detached' })
    const ended = await page.evaluate(() => window.__ended)
    return [ended, ended ? '播完才收' : '還沒播完就收了']
  } },
  { id: 'D-thumb', group: 'drag', show: 'outer', what: '拖滑塊:內容照比例走,放開後整頁選得了字', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const [track, thumb, { maxY }] = [await boxOf(page, BAR.y), await thumbBox(page, 'y'), await scrolls(page)]
    // 抓在離中間 8px 的地方:抓哪裡都不該讓滑塊先跳一下
    const at = { x: thumb.x + thumb.width / 2, y: thumb.y + thumb.height / 2 - 8 }
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    const pressed = await scrolls(page)
    await page.mouse.move(at.x, at.y + STEP_PX)
    await frames(page)
    const { y } = await scrolls(page)
    const held = await page.evaluate(() => document.body.style.webkitUserSelect)
    await page.mouse.up()
    const after = await page.evaluate(() => document.body.style.webkitUserSelect)
    const want = (STEP_PX / (track.height - 2 - thumb.height)) * maxY
    return [pressed.y <= TOL_PX && Math.abs(y - want) <= maxY / (track.height - thumb.height) && held === 'none' && after === '', `按下 ${pressed.y};拖 ${STEP_PX}px → ${y}(應 ${Math.round(want)});拖著時 ${held || '可選'},放開後 ${after || '可選'}`]
  } },
  { id: 'D-track', group: 'drag', show: 'outer', what: '點軌道:滑塊的中間到指標上', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const track = await boxOf(page, BAR.y)
    const y = track.y + track.height * 0.6
    await page.mouse.click(track.x + track.width / 2, y)
    await frames(page)
    const thumb = await thumbBox(page, 'y')
    return [near(thumb.y + thumb.height / 2, y), `滑塊中間 ${thumb.y + thumb.height / 2},指標 ${y}`]
  } },
  { id: 'R-rtl', group: 'rtl', show: 'rtl', what: '右到左:直捲軸在左、橫滑塊從右邊起、往左拖內容往左捲', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const [area, bar, track, thumb] = [await boxOf(page, AREA), await boxOf(page, BAR.y), await boxOf(page, BAR.x), await thumbBox(page, 'x')]
    const at = await middle(page, `${BAR.x} > *`)
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(at.x - STEP_PX, at.y)
    await frames(page)
    const { x } = await scrolls(page)
    const moved = await thumbBox(page, 'x')
    await page.mouse.up()
    return [near(bar.x, area.x) && near(track.x + track.width - 1, thumb.x + thumb.width) && x < 0 && near(moved.x, thumb.x - STEP_PX), `直捲軸左緣 ${bar.x}(捲動區 ${area.x});橫滑塊右緣 ${thumb.x + thumb.width}(軌道 ${track.x + track.width});拖後捲到 ${Math.round(x)}、滑塊移 ${moved.x - thumb.x}`]
  } },
  { id: 'R-turn', group: 'rtl', show: 'turning', what: '捲軸在畫面上時換成右到左:直捲軸與角落一起換邊', run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    const corner = `${BAR.y} + div`
    await page.waitForSelector(corner)
    const before = [await boxOf(page, BAR.y), await boxOf(page, corner)].map((b) => b.x)
    await page.evaluate(() => window.__turn())
    await frames(page)
    const [area, ...after] = [await boxOf(page, AREA), await boxOf(page, BAR.y), await boxOf(page, corner)].map((b) => b.x)
    return [before.every((x) => near(x, area + BOX.width - BAR_PX)) && after.every((x) => near(x, area)), `直捲軸、角落的左緣 ${before.join('、')} → ${after.join('、')}(捲動區 ${area} 到 ${area + BOX.width})`]
  } },
  { id: 'S-corner', group: 'size', show: 'outer', what: `兩條都在:橫捲軸讓開角落的 ${BAR_PX}px,不鑽到直捲軸底下`, run: async ({ page }) => {
    await enter(page, ['x', 'y'])
    await page.waitForFunction(([bar, px, full]) => document.querySelector(bar).getBoundingClientRect().width === full - px, [BAR.x, BAR_PX, BOX.width], { timeout: 2000 }).catch(() => {})
    const [y, x] = [await boxOf(page, BAR.y), await boxOf(page, BAR.x)]
    return [near(x.width, BOX.width - BAR_PX) && near(x.x + x.width, y.x), `橫捲軸寬 ${x.width},右緣 ${x.x + x.width};直捲軸左緣 ${y.x}`]
  } },
  { id: 'S-min', group: 'size', show: 'long', what: `內容再長,滑塊也有 ${MIN_THUMB_PX}px`, run: async ({ page }) => {
    await enter(page)
    const { height } = await thumbBox(page, 'y')
    return [near(height, MIN_THUMB_PX), `${height}px`]
  } },
  { id: 'S-grow', group: 'size', show: 'growing', what: '內容變長:滑塊跟著變短', run: async ({ page }) => {
    await enter(page)
    const before = (await thumbBox(page, 'y')).height
    await page.evaluate(() => window.__grow())
    await page.waitForFunction(([thumb, was]) => document.querySelector(thumb).getBoundingClientRect().height < was - 1, [`${BAR.y} > *`, before], { timeout: 2000 }).catch(() => {})
    const after = (await thumbBox(page, 'y')).height
    const want = ((BOX.height - 2) * BOX.height) / (80 * BOX.row)
    return [near(after, Math.max(want, MIN_THUMB_PX)) && after < before, `${before} → ${after}px`]
  } },
]

rows.push(
  { id: 'P-end', group: 'layer', show: 'layer', what: '浮層裡:捲到底、到頂就停住,再滾外面也不動', run: async ({ page, d }) => {
    await page.waitForSelector(`${BAR.y} > *`)
    const from = await page.evaluate((y) => { const o = document.querySelector('[data-outer]'); o.scrollTop = y; return o.scrollTop }, 2 * STEP_PX)
    await d.settle()
    const at = await middle(page, BAR.y)
    await page.mouse.move(at.x, at.y)
    const { maxY } = await scrolls(page)
    const read = []
    for (const [dy, y] of [[2 * maxY, maxY], [STEP_PX, maxY], [-2 * maxY, 0], [-STEP_PX, 0]]) {
      await wheel(page, 0, dy)
      await page.waitForTimeout(2 * WHEEL_GESTURE_GAP_MS) // 固定等待:讓這一次手勢結束、接手的監聽放掉(一次手勢間隔的兩倍),下一下才是新的一次
      await frames(page)
      const now = await scrolls(page)
      read.push({ outer: now.outer - from, ok: near(now.y, y) })
    }
    const outer = read.map((x) => x.outer)
    return [read.every((x) => x.ok) && outer.every((moved) => moved === 0), `捲到底、再往下、捲到頂、再往上:清單${read.every((x) => x.ok) ? '都到位' : '沒有到位'},外面離起點 ${outer.join('、')}`]
  } },
  { id: 'P-outside', group: 'layer', show: 'layer', what: '從外面開始捲、浮層移過來時指標落在它的捲軸上 → 仍捲外面', run: async ({ page }) => {
    await page.waitForSelector(`${BAR.y} > *`)
    // 同一次手勢:事件一口氣送完,不受機器快慢影響(兩邊都是程式捲的,合成事件就夠)
    await page.evaluate(([bar, step]) => {
      const send = (el) => { const b = el.getBoundingClientRect(); el.dispatchEvent(new WheelEvent('wheel', { deltaY: step, bubbles: true, cancelable: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 })) }
      send(document.querySelector('[data-far]'))
      // 浮層移到指標底下時,瀏覽器會先送這一個
      document.querySelector(bar).firstElementChild.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
      for (let i = 0; i < 3; i++) send(document.querySelector(bar).firstElementChild)
    }, [BAR.y, STEP_PX])
    await frames(page)
    const { y, outer } = await scrolls(page)
    return [y === 0 && outer === 3 * STEP_PX, `清單 ${y}、外面 ${outer}`]
  } },
)

const swap = (from, to) => (source) => replaceOnce(source, new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), () => to)
const mutant = (id, group, what, from, to, red) => ({ id, group, what, file: FILE, apply: swap(from, to), red })
const mutants = [
  { id: 'document', group: 'wheel', what: '監聽掛回整份文件(Radix 的做法)', file: FILE, red: ['L-two', 'L-always'],
    apply: (source) => swap("bar.removeEventListener('wheel', onWheel)", "document.removeEventListener('wheel', onWheel)")(swap("bar.addEventListener('wheel', onWheel, { passive: false })", "document.addEventListener('wheel', onWheel, { passive: false })")(source)) },
  mutant('deaf', 'wheel', '捲軸不自己捲', "bar.addEventListener('wheel', onWheel, { passive: false })", '', ['L-two', 'L-always', 'W-y', 'W-x', 'W-foreign']),
  mutant('together', 'wheel', '捲了也不攔(外面一起動)', 'if (next > 0 && next < sizes.content - sizes.viewport) event.preventDefault()', '', ['W-y', 'W-x']),
  mutant('foreign', 'wheel', '不管這一下是不是從捲軸上開始', 'if (!viewport || !startedHere.current) return', 'if (!viewport) return', ['W-foreign']),
  mutant('at-once', 'show', '指標一離開就收', 'timer = window.setTimeout(() => setInside(false), hideDelay)', 'setInside(false)', ['V-hover']),
  mutant('cut', 'show', '不等離場動畫', "if (!node || leaving === 'none' || leaving === shownAnimation.current) {", 'if (true) {', ['V-leaving']),
  mutant('jump', 'drag', '抓在哪裡都當抓在中間', 'const held = grip || size / 2', 'const held = size / 2', ['D-thumb']),
  mutant('stuck', 'drag', '放開後不還原選字', 'document.body.style.webkitUserSelect = drag.current.userSelect', '', ['D-thumb']),
  mutant('edge', 'drag', '點軌道時滑塊的上緣對到指標', 'const held = grip || size / 2', 'const held = grip || 1', ['D-track']),
  mutant('ltr', 'rtl', '不看文字方向', "const read = () => setRtl(root.dir === 'rtl')", 'const read = () => setRtl(false)', ['R-rtl', 'R-turn']),
  mutant('turn', 'rtl', '角落不跟著換邊', '...(rtl ? { left: 0 } : { right: 0 })', 'right: 0', ['R-turn']),
  mutant('corner', 'size', '角落不讓開', '    setCorner(next)\n', '', ['S-corner']),
  mutant('sliver', 'size', '滑塊沒有最短長度', ', MIN_THUMB_PX)', ', 1)', ['S-min', 'S-grow']),
  { id: 'chain', group: 'layer', what: '清單到底就往外接', file: HANDOFF, red: ['P-end'],
    apply: swap("if (overflows(el, 'y') || overflows(el, axis)) return true", 'if (overflows(el, axis) && canScroll(el, axis, 1)) return true') },
  { id: 'late', group: 'layer', what: '浮層等捲軸捲完才判該捲誰', file: HANDOFF, red: ['P-outside'],
    apply: swap('onScrollbar(event.target) !== (event.eventPhase', 'false !== (event.eventPhase') },
  mutant('stale', 'size', '內容變長不重量', 'useOnResize(bar, viewport?.firstElementChild, () => {', 'useOnResize(bar, null, () => {', ['S-grow']),
]

// ── C:從 viewport 數層數去指捲動內容 ──
/** 選擇器:viewport 之後兩個以上的直接子層,或直接子層裡再用 `:has(>` 往下數;元素走訪:連取兩次第一個子元素 */
const COUNTS_LAYERS = [
  /data-radix-scroll-area-viewport\](?:\s*>\s*(?:\[[^\]]*\]|[\w*&.:-]|\((?!\s*>)[^()]*\))+){2}/,
  /data-radix-scroll-area-viewport\]\s*>\s*[\w*]*:has\(\s*>/,
  /\b(?:vp|viewport)\??\.firstElementChild\??\.(?:firstElementChild|children)\b/,
]
const countsLayers = (line) => COUNTS_LAYERS.some((pattern) => pattern.test(line.replaceAll('_', ' ')))
/** 判定表:左邊的寫法准不准。真檔掃描與 --selftest 用同一支 countsLayers */
const LAYER_SAMPLES = [
  ['[data-radix-scroll-area-viewport] > * > [data-empty] { }', true],
  ["'[[data-radix-scroll-area-viewport]>*>&]:mt-0'", true],
  ['[data-radix-scroll-area-viewport] > div > div { }', true],
  ['[data-radix-scroll-area-viewport] > :has(> [data-empty]) { }', true],
  ['const content = vp.firstElementChild?.firstElementChild', true],
  ["'[&>[data-radix-scroll-area-viewport]>div]:h-full'", false],
  ['[data-radix-scroll-area-viewport] > :where(:not(:has([data-x]))):has([data-scroll-content] > [data-empty]) { }', false],
  ['[data-radix-scroll-area-viewport] [data-scroll-content] > [data-empty] { }', false],
  ['observer.observe(viewport.firstElementChild)', false],
]
const wrongSamples = LAYER_SAMPLES.filter(([line, red]) => countsLayers(line) !== red)
const scanned = execFileSync('git', ['ls-files', 'packages/design-system/src/*.css', 'packages/design-system/src/*.ts', 'packages/design-system/src/*.tsx', 'scripts/*.mjs'], { encoding: 'utf8' }).trim().split('\n').filter((file) => !file.endsWith('/scroll-area-scrollbar-invariant.mjs'))
const layered = scanned.flatMap((file) => readFileSync(file, 'utf8').split('\n').flatMap((line, at) => (countsLayers(line) ? [`${file}:${at + 1}`] : [])))
const marked = /data-scroll-content=""[^>]*>\{children\}/.test(readFileSync('packages/design-system/src/components/ScrollArea/scroll-area.tsx', 'utf8'))
for (const [line] of wrongSamples) console.error(`✗ C 判定表:這一種判錯了 → ${line}`)
for (const at of layered) console.error(`✗ C ${at}:從 viewport 數層數去指捲動內容,中間多包一層就對不到 —— 改指 [data-scroll-content](scroll-area.spec.md「禁止事項」)`)
if (!marked) console.error('✗ C scroll-area.tsx:包住 children 的那一層沒有標 data-scroll-content')
if (wrongSamples.length || layered.length || !marked) process.exit(1)
console.log(`✓ C 掃了 ${scanned.length} 個檔,沒有從 viewport 數層數的寫法;判定表 ${LAYER_SAMPLES.length} 種都對`)

process.exit(await runSourceRows({ name: 'scroll-area-scrollbar', harness, rows, mutants, selftest: process.argv.includes('--selftest') }))
