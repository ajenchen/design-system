// @implements packages/design-system/ds-canonical/skills/visual-audit/references/audit-architecture.md#當前覆蓋 vs Gap 「`scripts/lib/visual-audit-interaction.mjs`,目前唯一支援的 action;其他 story 仍需 `play()` + `userEvent.hover()`」
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import test from 'node:test'
import { PNG } from 'pngjs'
// 啟動一律走 lib/launch-browser.mjs 的 launchBrowser(2026-09-25):原本三處各自 `chromium.launch()`,少了本 repo 沙箱必要的
// `--single-process --no-sandbox`,在沙箱裡三個瀏覽器測試全部在啟動就 FATAL(mach_port_rendezvous Permission denied),
// 一條斷言都沒跑到(M17:同一個啟動參數散在各處,漏寫的那支就靜靜地什麼都沒驗)。
// 起不來照樣讓測試紅(不走 launchBrowserOrSkip):這是 harness 成員測試,沒有「這個環境略過」的語意。
import { closeBrowserBetweenRounds, launchBrowser, untilSettled } from '../../lib/launch-browser.mjs'
import {
  executeVisualInteraction,
  normalizeVisualInteraction,
} from '../../lib/visual-audit-interaction.mjs'
import { EXAMPLE_ROOTS_PROBE } from '../../lib/example-roots-probe.mjs'
import { alignmentPlan, proveCaptionOnly, proveSpacingOnly } from '../../lib/caption-only-change.mjs'
import { alignedKeys, shootAlignedPlan, shootStandalone, standaloneEntry, measureExamples } from '../../lib/example-align.mjs'
import { examplesKept } from '../../lib/example-kept.mjs'
import {
  createRenderHealthMonitor,
  createStorybookRenderHealthMonitor,
} from '../../lib/storybook-render-health.mjs'

test('visual interaction manifest contract is closed and hover-only', () => {
  assert.deepEqual(
    normalizeVisualInteraction({ action: 'hover', selector: '[data-visual-hover-target]' }),
    { action: 'hover', selector: '[data-visual-hover-target]' },
  )
  for (const invalid of [
    null,
    [],
    {},
    { action: 'click', selector: 'button' },
    { action: 'hover' },
    { action: 'hover', selector: '' },
    { action: 'hover', selector: ' button' },
    { action: 'hover', selector: 'button', delay: 1 },
  ]) {
    assert.throws(
      () => normalizeVisualInteraction(invalid),
      /visual interaction contract:/,
    )
  }
})

test('visual hover uses a real unique Playwright pointer target and fails closed otherwise', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage()

  await page.setContent(`
    <style>
      [data-visual-hover-target] { color: rgb(0, 0, 0); }
      [data-visual-hover-target]:hover { color: rgb(255, 0, 0); }
    </style>
    <button data-visual-hover-target>Expand</button>
  `)
  // settle 在滑過之後、指標證明之前跑(這時 :hover 已生效),回傳值原樣放進 settled
  const settle = (p) => p.locator('[data-visual-hover-target]').evaluate((element) => ({ colorAtSettle: getComputedStyle(element).color }))
  const result = await executeVisualInteraction(
    page,
    { action: 'hover', selector: '[data-visual-hover-target]' },
    { settle },
  )
  assert.deepEqual(result, {
    action: 'hover',
    selector: '[data-visual-hover-target]',
    matched: 1,
    hoverVerified: true,
    verification: 'trusted-pointer-hit',
    hitTarget: 'target',
    settled: { colorAtSettle: 'rgb(255, 0, 0)' },
  })
  assert.equal(
    await page.locator('[data-visual-hover-target]').evaluate((element) => getComputedStyle(element).color),
    'rgb(255, 0, 0)',
  )

  await page.setContent('<button>Missing marker</button>')
  await assert.rejects(
    executeVisualInteraction(page, { action: 'hover', selector: '[data-visual-hover-target]' }, { settle }),
    /must match exactly 1 target; matched 0/,
  )

  await page.setContent('<button data-visual-hover-target>One</button><button data-visual-hover-target>Two</button>')
  await assert.rejects(
    executeVisualInteraction(page, { action: 'hover', selector: '[data-visual-hover-target]' }, { settle }),
    /must match exactly 1 target; matched 2/,
  )

  await assert.rejects(
    executeVisualInteraction(page, { action: 'hover', selector: 'button[' }, { settle }),
    /invalid selector/,
  )
})

test('visual hover has no fixed sleep: settle is required, runs before the pointer proof, and its failure is not rewrapped', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage()
  const hover = { action: 'hover', selector: '[data-visual-hover-target]' }
  await page.setContent('<button data-visual-hover-target style="margin:40px">Expand</button>')

  // 2026-10-14 前是固定睡 settleMs(預設 250ms);現在沒有 settle 就是契約錯誤(不默默退回固定睡眠)
  await assert.rejects(executeVisualInteraction(page, hover), /settle must be a function/)
  await assert.rejects(executeVisualInteraction(page, hover, { settleMs: 250 }), /settle must be a function/)

  // settle 的例外(儀器失效)原樣往上:同一個物件,不被包成「hover failed」契約錯誤
  class InstrumentFailure extends Error {}
  const thrown = new InstrumentFailure('INSTRUMENT-FAIL story「button--dismiss-hover-state」沒有量到 —— 計時器一直在排隊')
  await assert.rejects(executeVisualInteraction(page, hover, { settle: async () => { throw thrown } }), (error) => error === thrown)

  // 指標證明在 settle **之後**才讀:settle 期間目標被移開(拍照那一刻已不在指標下)→ 必須紅;
  // 若證明仍在 settle 之前讀(舊順序),這一題會被當成通過
  await page.setContent('<button data-visual-hover-target style="margin:40px">Expand</button>')
  await assert.rejects(
    executeVisualInteraction(page, hover, {
      settle: (p) => p.locator('[data-visual-hover-target]').evaluate((element) => { element.style.marginLeft = '600px' }),
    }),
    /did not leave a trusted mouse pointer/,
  )
})

// 檢視頁同機量測的狀態圖(BL-329):執行端另收 click / focus;場景清單仍只收 hover(上一題)
test('review-page states: click and keyboard focus go through real input and fail closed otherwise', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage()
  const settle = async () => ({ settled: true })
  assert.throws(() => normalizeVisualInteraction({ action: 'focus', selector: 'section' }), /must be exactly "hover"/)

  // click:真實點擊、目標收到受信任的 click,點完的反應(打開詳情)在 settle 之後就在畫面上
  await page.setContent('<button data-click-target onclick="this.nextElementSibling.hidden = false">開詳情</button><div data-detail hidden>詳情</div>')
  const clicked = await executeVisualInteraction(page, { action: 'click', selector: '[data-click-target]' }, { settle })
  assert.deepEqual([clicked.action, clicked.clickVerified, clicked.verification, clicked.settled], ['click', true, 'trusted-click-on-target', { settled: true }])
  assert.equal(await page.locator('[data-detail]').isVisible(), true)
  // 按下去目標就被拿掉、click 落到別的地方 → 沒有落在目標上的受信任 click → 契約錯誤(不拿別處的反應當成點了目標)
  await page.setContent('<div><button data-click-target onpointerdown="this.remove()">開</button></div>')
  await assert.rejects(executeVisualInteraction(page, { action: 'click', selector: '[data-click-target]' }, { settle }), /did not deliver a trusted click/)
  // 被蓋住的目標:Playwright 不會點到別人身上 → 契約錯誤(不拿蓋在上面那一層的反應當成點了目標)
  await page.setContent('<button data-click-target style="position:absolute;left:10px;top:10px">開</button><div style="position:fixed;inset:0;background:#fff"></div>')
  await assert.rejects(executeVisualInteraction(page, { action: 'click', selector: '[data-click-target]' }, { settle, timeoutMs: 500 }), /click failed/)

  // focus:從容器前面按一次 Tab → 容器裡第一個 Tab 停得到的(跳過不可聚焦的字、停用的鈕),而且是鍵盤焦點;暫時錨點不留在頁上
  await page.setContent('<button>前一區</button><section data-root><p>說明</p><button disabled>停用</button><button>第一顆</button><button>第二顆</button></section>')
  const focused = await executeVisualInteraction(page, { action: 'focus', selector: '[data-root]' }, { settle })
  assert.deepEqual([focused.action, focused.focusVerified, focused.verification, focused.focused], ['focus', true, 'keyboard-tab-focus-visible', '第一顆'])
  assert.deepEqual(await page.evaluate(() => [document.activeElement.textContent, document.activeElement.matches(':focus-visible')]), ['第一顆', true])
  assert.equal(await page.locator('[data-visual-focus-sentinel]').count(), 0)
  // 容器裡沒有 Tab 停得到的 → 契約錯誤
  await page.setContent('<section data-root><p>只有字</p><button disabled>停用</button></section>')
  await assert.rejects(executeVisualInteraction(page, { action: 'focus', selector: '[data-root]' }, { settle }), /no keyboard-focusable element/)
  // 證明在 settle 之後讀:settle 期間焦點被搬出容器(拍照那一刻已不在範例裡)→ 必須紅
  await page.setContent('<section data-root><button>第一顆</button></section><button id="outside">外面</button>')
  await assert.rejects(
    executeVisualInteraction(page, { action: 'focus', selector: '[data-root]' }, { settle: (p) => p.evaluate(() => document.getElementById('outside').focus()) }),
    /did not leave a visible keyboard focus/,
  )
  // 浮層類:焦點一移到內容外面就收起來(Radix 的 focus outside);範例塊的根是浮層的定位外框 → 錨點放在第一個停點正前面,焦點沒離開內容,浮層還開著
  const popover = `<button>觸發</button><div data-root><div role="dialog"><p>五月</p><button>上一個月</button></div></div>
    <script>document.addEventListener('focusin', (e) => { const pop = document.querySelector('[role="dialog"]'); if (pop && !pop.contains(e.target)) document.querySelector('[data-root]').remove() })</script>`
  await page.setContent(popover)
  const inPopover = await executeVisualInteraction(page, { action: 'focus', selector: '[data-root]' }, { settle })
  assert.deepEqual([inPopover.focused, await page.locator('[data-root]').count()], ['上一個月', 1])
  // 容器在 Tab 之後不見了 → 直接丟出(不等 locator 逾時)
  await page.setContent('<section data-root><button onfocus="setTimeout(() => this.parentNode.remove())">第一顆</button></section>')
  const started = Date.now()
  await assert.rejects(executeVisualInteraction(page, { action: 'focus', selector: '[data-root]' }, { settle: (p) => p.waitForFunction(() => !document.querySelector('[data-root]')) }), /is gone after keyboard Tab/)
  assert.ok(Date.now() - started < 10_000, '容器不見了要馬上丟出')
})

// 點擊 / 聚焦要點哪些(lib/example-roots-probe.mjs mark 模式):同一種只點第一個、會開浮層的排前面;停用、視窗外、離開頁面的連結不點;
// 同一個畫面再跑一次 = 同一組鍵(呼叫端每點一個都重開 story,靠這個找回同一個東西)
test('review targets: one per kind, popup triggers first, disabled / off-screen / navigating links skipped, keys stable', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
  const html = `<section>
      <button data-nav>上個月</button>
      <div role="button" data-event-id="a" data-lane="1">設計審查</div>
      <div role="button" data-event-id="b" data-lane="2" data-state="open">站會</div>
      <button aria-haspopup="menu">更多</button>
      <button disabled>停用</button>
      <a href="https://example.com/x"><span role="button">外部</span></a>
      <button style="position:absolute;top:2000px">視窗外</button>
    </section>
    <section><p>沒有可以操作的東西</p></section>`
  await page.setContent(html)
  const probe = () => page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: ['data:text/javascript,export const none = 1'], mark: true })
  const first = await probe()
  assert.deepEqual(first.targets.map((x) => [x.root, x.focusable, x.clicks.map((c) => c.label)]), [[0, true, ['更多', '上個月', '設計審查']], [1, false, []]])
  assert.equal(await page.locator('[data-review-click]').count(), 3)
  assert.equal(await page.locator('[data-review-root="1"]').count(), 1)
  await page.setContent(html)
  assert.deepEqual((await probe()).targets.map((x) => x.clicks.map((c) => c.key)), first.targets.map((x) => x.clicks.map((c) => c.key)))
  // 點不到的不點(真點會等到逾時):滑過才出現(pointer-events: none)、被一層蓋住;浮層開著時被標成 aria-hidden 的背景不點、不算聚焦得到
  await page.setContent(`<section>
      <button style="pointer-events:none">滑過才出現</button>
      <div style="position:relative"><button data-under>被蓋住</button><div style="position:absolute;inset:0"></div></div>
      <button data-ok>點得到</button>
    </section>
    <section aria-hidden="true"><button>背景</button></section>`)
  const blocked = await probe()
  assert.deepEqual(blocked.targets.map((x) => [x.root, x.focusable, x.clicks.map((c) => c.label)]), [[0, true, ['點得到']], [1, false, []]])
  // 不帶 mark:只量框,不在頁上留標記
  await page.setContent(html)
  const plain = await page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: ['data:text/javascript,export const none = 1'] })
  assert.deepEqual([plain.targets, await page.locator('[data-review-click], [data-review-root]').count()], [undefined, 0])
})

test('review example outline:示範文字、說明字、位移不改骨架;元件的顏色、內距、圖示、少一塊會改(BL-540)', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
  // React 會在元素上掛 __reactFiber$;這裡手掛,說明字與範例各有自己的元件
  const measure = async ({ intro = '說明', introSize = 12, name = '無線耳機', color = 'rgb(0, 0, 255)', pad = 8, icon = 'M0 0h8', extra = '', track = 200, shell = '', width = 'auto', row = 'row', align = '' }) => {
    await page.setContent(`<div id="storybook-root"><div data-story>
      <p class="document-text" style="font-size:${introSize}px;line-height:1.37">${intro}</p>
      <div data-story style="${shell}"><button style="display:inline-flex;width:${width};flex-direction:${row};background:${color};color:#fff;padding:${pad}px;border:0;border-radius:4px"><svg width="16" height="16" viewBox="0 0 16 16"><path d="${icon}"/></svg><span style="${align}">${name}</span></button></div>
      <div data-own style="width:${track}px;height:4px;background:#ddd"></div>${extra}</div></div>`)
    await page.evaluate(() => {
      const story = { tag: 0, type: () => null, return: null }
      const own = { tag: 0, type: () => null, return: story }
      for (const el of document.querySelectorAll('#storybook-root *')) el.__reactFiber$x = { tag: 5, return: el.closest('button, [data-own]') && !el.matches('[data-story]') ? own : story }
    })
    return page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: ['data:text/javascript,export const none = 1'] })
  }
  const base = await measure({})
  assert.ok(base.docText > 0 && base.roots.length >= 2, '說明字與範例分得開')
  const kept = async (over) => examplesKept(base, await measure(over)).kept
  assert.equal(await kept({ intro: '改寫過而且長很多的說明'.repeat(6), introSize: 17 }), true, '說明字變大變長、範例往下推')
  assert.equal(await kept({ name: '降噪耳機 Pro' }), true, '只換示範文字')
  assert.equal(await kept({ shell: 'margin-top:12px;display:flex' }), true, '只換範例檔自己的排列')
  assert.equal(await kept({ color: 'rgb(0, 0, 200)' }), false, '元件換色')
  assert.equal(await kept({ pad: 10 }), false, '元件換內距')
  assert.equal(await kept({ icon: 'M0 0h12' }), false, '換圖示')
  assert.equal(await kept({ track: 160 }), false, '沒有字的元件變窄')
  assert.equal(await kept({ width: '240px' }), false, '元件寫死的寬度變了')
  assert.equal(await kept({ row: 'row-reverse' }), false, '圖示與字左右對調')
  assert.equal(await kept({ extra: '<button data-own style="background:red">多一顆</button>' }), false, '多一個元件')
  assert.equal(examplesKept(await measure({ width: '240px' }), await measure({ width: '240px', name: '降噪耳機', align: 'margin-left:auto' })).kept, false, '按鈕旁的字靠到另一邊(外距變了)')
  for (const [name, a, b] of [['靠左改靠右', 'align-self:flex-start', 'align-self:flex-end'], ['位移', 'translate:0px', 'translate:100px']]) assert.equal(examplesKept(await measure({ width: '240px', row: 'column', align: a }), await measure({ width: '240px', row: 'column', align: b })).kept, false, `按鈕旁的字${name}`)
  const twin = '<div data-story><button style="display:inline-flex;background:rgb(0, 0, 255);color:#fff;padding:8px;border:0">送出</button></div>'
  assert.equal(examplesKept(await measure({ extra: twin }), await measure({ extra: twin + twin })).kept, false, '多一顆長得一樣的按鈕')
  const more = await measure({ extra: '<button data-own style="background:red">多一顆</button>' })
  assert.equal(examplesKept(more, base).kept, false, '舊版有的範例被拿掉')
  assert.equal(examplesKept({ ...base, outline: null }, base).kept, null, '沒量到不當成沒變')

  // 說明表格:外面包著 Storybook 的框,格子裡的字由這一頁寫 → 不是範例;格子裡的元件照比
  const DOC_CHUNK = 'data:text/javascript,export function DocTable(){}'
  const table = async ({ size = 12, color = 'rgb(0, 0, 255)', cell = '' }) => {
    await page.setContent(`<div id="storybook-root"><div data-frame><p class="document-text">尺寸</p><table class="document-table"><tbody>
      <tr><td><div style="font-size:${size}px;line-height:1.5">24px</div>${cell}</td><td><button style="background:${color};border:0;padding:8px">新增任務</button></td></tr></tbody></table></div></div>`)
    await page.evaluate(async () => {
      // 字面字串 = 上面的 DOC_CHUNK(治理 harness 只准字面字串的 import())
      const { DocTable } = await import('data:text/javascript,export function DocTable(){}')
      const frame = { tag: 0, type: () => null, return: null }
      const story = { tag: 0, type: () => null, return: frame }
      const cells = [...document.querySelectorAll('.document-table *')].map((el) => ({ el, props: {} }))
      const layout = { tag: 0, type: DocTable, return: story, memoizedProps: { children: cells.map(({ props }) => ({ props })) } }
      const button = { tag: 0, type: () => null, return: layout }
      document.querySelector('[data-frame]').__reactFiber$x = { tag: 5, return: frame }
      document.querySelector('.document-text').__reactFiber$x = { tag: 5, return: story, memoizedProps: {} }
      document.querySelector('.document-table').__reactFiber$x = { tag: 5, return: layout, memoizedProps: {} }
      for (const { el, props } of cells) el.__reactFiber$x = { tag: 5, return: el.matches('button') ? button : layout, memoizedProps: el.matches('button') ? {} : props }
    })
    return page.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: [DOC_CHUNK] })
  }
  const spec = await table({})
  assert.equal(spec.roots.length, 1, '說明表格裡只有按鈕是範例')
  const swatch = async (bg, paint = 'background') => table({ cell: `<div style="width:40px;height:16px;${paint}:${bg}"></div>` })
  assert.equal(examplesKept(await swatch('rgb(0, 160, 0)'), await swatch('rgb(0, 120, 0)')).kept, false, '說明表格裡範例檔自己畫的色塊換色')
  for (const [paint, a, b] of [['box-shadow', '0 1px 2px #000', '0 4px 8px #000'], ['background-image', 'linear-gradient(red,blue)', 'linear-gradient(red,green)'], ['outline', '2px solid red', '2px solid blue']]) assert.equal(examplesKept(await swatch(a, paint), await swatch(b, paint)).kept, false, `說明表格裡範例檔自己畫的樣本換了 ${paint}`)
  assert.equal(examplesKept(spec, await table({ size: 14 })).kept, true, '說明表格的字變大')
  assert.equal(examplesKept(spec, await table({ color: 'rgb(0, 0, 200)' })).kept, false, '說明表格裡的按鈕換色')
})

test('review example pixels:只有說明字變才證得出,元件動一點、少一塊、兩塊對調、距離變都證不出來(BL-1033)', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage({ viewport: { width: 480, height: 320 } })
  // doc = 說明字用文件樣式;不用 = 上一版手寫的說明字(認不出哪一段是說明)。list = 說明寫成清單(前面有圓點);wrap = 元件外面多包一層看不見的框
  const shoot = async ({ doc = true, intro = '在選單搜尋，勾選後保留關鍵字', list = null, size = 12, name = '前端工程', color = 'rgb(0, 0, 255)', pad = 8, gap = 8, swatch = 'rgb(200, 200, 200)', spacing = 16, extra = '', wrap = false } = {}) => {
    const button = `<button>${name}</button>${extra}`
    await page.setContent(`<style>body { margin: 16px; background: #fff; font-family: sans-serif } .caption, ul { margin: 0 0 ${gap}px; font-size: ${size}px; line-height: 1.5; color: #555 } ul { padding-left: 20px }
      button { display: inline-flex; border: 0; border-radius: 4px; padding: ${pad}px; background: ${color}; color: #fff; font-size: 14px } .swatch { width: 40px; height: 12px; margin-top: ${spacing}px; background: ${swatch} }</style>
      <div id="storybook-root"><div data-story>${list ? `<ul class="document-list">${list.map((line) => `<li>${line}</li>`).join('')}</ul>` : `<p class="caption${doc ? ' document-caption' : ''}">${intro}</p>`}${wrap ? `<div>${button}</div>` : button}<div class="swatch"></div></div></div>`)
    await page.evaluate(() => {
      const story = { tag: 0, type: () => null, return: null }
      const own = { tag: 0, type: () => null, return: story }
      for (const el of document.querySelectorAll('#storybook-root *')) el.__reactFiber$x = { tag: 5, return: el.closest('button') ? own : story }
    })
    await untilSettled(page, '換測試頁', { frames: 3, pendingTimers: false }) // 剛開的瀏覽器還沒畫出第一格就截圖會截不到(2026-12-24 量:不等 488 次有 21 次,等過 254 次 0 次)
    return { png: PNG.sync.read(await page.screenshot()), measure: await measureExamples(page, { docChunks: ['data:text/javascript,export const none = 1'] }) }
  }
  const proof = async (before, after) => proveCaptionOnly(await shoot(before), await shoot(after))
  const shorter = { intro: '搜尋後保留關鍵字', size: 10 }
  const list = ['第一點', '第二點']
  const below = (name) => `<p class="caption document-caption">第二組</p><button>${name}</button>` // 下面再接一組:說明字 + 一顆元件
  for (const [what, before, after, movedY] of [
    ['說明字改短變小、元件往上移', {}, shorter, -3],
    ['上一版的說明字是手寫的', { doc: false }, shorter, -3],
    ['說明字一個字沒改,只是離元件遠了', {}, { gap: 12 }, 4],
    ['說明是清單,圓點跟著字變小、往上移', { list }, { list, size: 10 }, -6],
    ['元件外面多包一層什麼都沒畫的框(往裡一層逐塊比)', {}, { ...shorter, wrap: true }, -3],
    ['上下兩組,說明字都變小', { extra: below('後端工程') }, { ...shorter, extra: below('後端工程') }, -3],
  ]) {
    const result = await proof(before, after)
    assert.equal(result.proven, true, `${what}:${result.reason}`)
    assert.equal(result.blocks[0].movedY, movedY, `${what}:收據看得出元件移了多少`)
  }
  const GONE = /找不到逐像素相同的一塊/
  for (const [what, before, after, reason] of [
    ['元件顏色差 1', {}, { ...shorter, color: 'rgb(0, 0, 254)' }, GONE],
    ['元件內距差 1', {}, { ...shorter, pad: 9 }, GONE],
    ['示範文字換了', {}, { ...shorter, name: '後端工程' }, GONE],
    ['多一顆元件', {}, { ...shorter, extra: '<button>多一顆</button>' }, GONE],
    ['上下兩組的元件對調,說明字沒動', { extra: below('後端工程') }, { name: '後端工程', extra: below('前端工程') }, /範例的排法變了/],
    ['元件被拿掉一顆', { extra: '<button>多一顆</button>' }, shorter, /說明字與範例以外的地方也變了/],
    ['這一頁自己畫的色樣換色', {}, { ...shorter, swatch: 'rgb(190, 190, 190)' }, GONE],
    ['兩塊元件的距離變了(中間沒有說明字)', {}, { ...shorter, spacing: 17 }, /跟上面那一塊之間沒有說明字/],
    ['手寫說明那一頁少了一段範例自己的字', { doc: false, extra: '<p class="caption">共 3 筆</p>' }, shorter, /分不出是說明字改了還是範例自己的字被拿掉/],
  ]) {
    const result = await proof(before, after)
    assert.equal(result.proven, false, `${what}:不該證得出`)
    assert.match(result.reason, reason, what)
  }
})

// 說明字的行高帶小數 → 範例落在別的小數位置,同一個元件邊緣差幾個點(BL-1199)。兩版原來的兩個位置各拍一次、都逐像素相同才收
test('review example pixels:範例只是換到別的小數位置 → 對齊重拍證得出;元件真的變了,換到哪裡都證不出(BL-1199)', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage({ viewport: { width: 480, height: 320 } })
  const boxesOnly = (p) => p.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: ['data:text/javascript,export const none = 1'] }) // 對齊重拍只要框,跟 visual-audit.mjs 一樣
  const measure = (p) => measureExamples(p, { docChunks: ['data:text/javascript,export const none = 1'] })
  const settle = (p) => untilSettled(p, '換測試頁', { frames: 3, pendingTimers: false })
  const open = async ({ gap, body, css = '', frame = 200, html = `<div><p class="document-caption">說明</p><div style="width: ${frame}px">${body}</div></div>`, scroll = 0 }) => {
    await page.setContent(`<style>body { margin: 0; background: #fff; font: 14px/20px sans-serif } .document-caption { margin: 0 0 ${gap}px; height: 20px } .card { width: 120px; height: 40px; border-radius: 9px; background: #9ab; color: #123 } ${css}</style>
      <div id="storybook-root">${html}</div>`)
    await page.evaluate((top) => {
      if (top) document.querySelector('#storybook-root > *').scrollTop = top
      const story = { tag: 0, type: () => null, return: null }
      const own = { tag: 0, type: () => null, return: story }
      for (const el of document.querySelectorAll('#storybook-root *')) el.__reactFiber$x = { tag: 5, return: el.closest('.card') ? own : story }
    }, scroll)
    await settle(page)
  }
  const shoot = async (what) => { await open(what); return { png: PNG.sync.read(await page.screenshot()), measure: await measure(page) } }
  const prove = async (before, after) => {
    const [old, head] = [await shoot(before), await shoot(after)]
    const plan = alignmentPlan(old.measure, head.measure, head.png)
    const shots = {}
    for (const [side, what] of [['old', before], ['new', after]]) { await open(what); shots[side] = await shootAlignedPlan(page, plan, side, { measure: boxesOnly, settle }) }
    return { plain: proveCaptionOnly(old, head), aligned: proveCaptionOnly(old, head, alignedKeys(shots.old, shots.new)), plan }
  }
  const card = (inner = '前端工程', style = '') => `<div class="card" style="${style}">${inner}</div>`
  // 元件裡垂直置中算出來帶小數(10.3):上緣在 28 時裡面的點落在 38,在 34.4 時落在 45 —— 同一個元件,相對位置差 1 像素
  const [here, there] = [{ gap: 8 }, { gap: 14.4 }]
  const centred = card('<i style="display: block; width: 8px; height: 8px; background: #c00"></i>', 'box-sizing: border-box; padding-top: 10.3px')
  const moved = await prove({ ...here, body: centred }, { ...there, body: centred })
  assert.equal(moved.plain.proven, false, '對照:換了小數位置,直接比證不出來(不然這一題沒有在測對齊重拍)')
  assert.equal(moved.aligned.proven, true, moved.aligned.reason)
  const wider = await prove({ ...here, body: centred }, { ...there, body: centred, frame: 300 })
  assert.equal(wider.aligned.proven, true, `範例檔自己寫的透明外框變寬,裡面沒動:${wider.aligned.reason}`)

  // 只在某個小數位置才看得出來的改變(0.1.0-beta.169 徽章數字的置中):原來的位置掉 1 像素,搬到整數位置兩版畫得一樣
  const dot = (top) => card(`<i style="position: absolute; left: 10px; top: ${top}px; width: 8px; height: 8px; background: #c00"></i>`, 'position: relative')
  for (const [name, before, after] of [['沒有移動', 8.1875, 8.1875], ['移到別的小數位置', 8.1875, 20.3]]) {
    const { aligned } = await prove({ gap: before, body: dot(4) }, { gap: after, body: dot(4.4) })
    assert.equal(aligned.proven, false, `裡面那一點只在 y 帶小數時掉 1 像素(${name})`)
  }
  // 每一塊都沒變、兩塊之間的距離變了 1 像素、中間沒有說明字:小數位置不同時,進位差會把這 1 像素吃掉
  const pair = (between) => card('', 'height: 40.4px') + card('', `height: 40.4px; margin-top: ${between}px`)
  for (const shift of [6.1, 6.4, 5.59]) {
    for (const [between, proven] of [[8, true], [7, false], [9, false]]) {
      const { aligned } = await prove({ gap: 8, body: pair(8) }, { gap: 8 + shift, body: pair(between) })
      assert.equal(aligned.proven, proven, `說明字推了 ${shift},兩塊的間距 8 → ${between}:${aligned.reason ?? '證得出'}`)
    }
  }
  // 元件畫在自己框外的東西,整個落在說明字的行框裡:框的逐像素比與「其餘的像素」都看不到,要靠說明字底下那一張與骨架。
  // 兩組距離是挑過的:只有逐像素那一條時,除了陰影,每一種在這兩組都會被當成沒變(2026-12-31 量 8 種 × 15 組)
  const tip = (style, text = '') => ({ css: `.card { position: relative } .card::before { content: "${text}"; position: absolute; left: 10px; top: -16px; width: 6px; height: 6px; background: #c00; ${style} }`, body: card() })
  const word = (text) => tip('background: none; font: 8px/8px sans-serif; color: #c00', text)
  const rule = (left) => tip(`left: ${left}px; width: 14px; height: 1px`)
  const beam = (color) => ({ body: card('', `filter: drop-shadow(0 -52px 0 ${color})`) })
  for (const [gap, by] of [[8, -6.1], [8.5, -5.59]]) {
    for (const [what, before, after] of [
      ['變色', tip(''), tip('background: #00c')], ['拿掉', tip(''), tip('display: none')], ['往右 3', tip(''), tip('left: 13px')],
      ['變寬', tip(''), tip('width: 12px')], ['往下 2', tip(''), tip('top: -14px')], ['換字', word('8'), word('3')], ['細線左移', rule(10), rule(8)], ['陰影變色', beam('#c00'), beam('#00c')],
    ]) assert.equal((await prove({ gap, ...before }, { gap: gap + by, ...after })).aligned.proven, false, `框外的東西${what}(距離 ${gap}、移 ${by}):不該證得出`)
  }
  // 疊在白底上看不到、疊在說明字上才看得到的(跟底色同色的塊、模糊、只染到字的混色):藏了說明字之後底下照樣只有底色,要靠「只留說明字」那一張
  const over = (style) => tip(`left: 4px; top: -18px; width: 110px; height: 4px; background: #fff; ${style}`)
  const halo = (offset) => ({ body: card('', `outline: 4px solid #fff; outline-offset: ${offset}px`) })
  for (const [gap, by] of [[8, -1.5], [8.5, 3.4]]) {
    for (const [what, before, after] of [
      ['白塊往上移到字上', over('top: -8px'), over('')], ['半透明白塊變寬', over('background: #fff9; width: 10px'), over('background: #fff9')],
      ['白色外框線離遠', halo(1), halo(12)], ['底下變模糊', over('background: none'), over('background: none; backdrop-filter: blur(2px)')],
      ['混色只染到字', over('background: #c00; mix-blend-mode: screen; width: 10px'), over('background: #c00; mix-blend-mode: screen')],
      ['白塊的裁形變大', over('clip-path: inset(0 105px 0 0)'), over('clip-path: inset(0)')],
    ]) assert.equal((await prove({ gap, ...before }, { gap: gap + by, ...after })).aligned.proven, false, `疊在說明字上的${what}(距離 ${gap}、移 ${by}):不該證得出`)
  }
  // 說明字與範例共同的外層切到說明字、沒切到元件:只留說明字那一張也被同一個外層切,自己比自己一樣,會說成「只有說明字變」。
  // 每一題先證明同一個距離下前後圖真的有差(不然不是反例);2026-12-31、2027-01-01 兩次照樣式列舉都漏,所以各種切法都放一題
  const out = (style, more = {}) => ({ css: `#storybook-root { padding-top: 20px } .document-caption { position: relative; top: -9px } #storybook-root > * { ${style} }`, body: card(), ...more })
  const flat = (style, more = {}) => ({ css: `#storybook-root > * { margin: 0; ${style} }`, body: card(), ...more })
  const below = (top) => `clip-path: polygon(-9px ${top}px, 400px ${top}px, 400px 300px, -9px 300px)`
  const fade = (top) => `-webkit-mask-image: linear-gradient(transparent ${top}px, #000 ${top}px)`
  const item = { html: `<ul class="document-list" style="margin: 0; padding: 0; list-style: none"><li>說明${card('前端工程', 'margin-top: 8px')}</li></ul>` }
  const more = { html: `<details open><summary class="document-summary" style="display: block">看更多</summary><p class="document-caption">說明</p>${card()}</details>` }
  const aside = { html: `<div><p class="document-caption">說明</p><div style="width: 200px; margin-left: 70px">${card()}</div></div>` } // 範例離圓角遠一點,只切到字
  const region = (id, y) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="${y}" width="480" height="320" color-interpolation-filters="sRGB"><feOffset/></filter>`
  const area = { html: `<div style="padding-top: 20px"><p class="document-caption">說明</p>${card()}</div><svg width="0" height="0" style="position: absolute">${region('all', 0)}${region('low', 28)}</svg>` }
  const long = { html: `<div><p class="document-caption">說明</p>${card()}<div style="height: 200px"></div></div>` }
  const scaled = (style) => ({ css: `#storybook-root { padding-top: 20px } .document-caption { position: relative; top: -6px } #storybook-root > * { zoom: 2; width: 200px; border-top: 8px solid transparent; ${style} }`, body: card() })
  for (const [what, before, after] of [
    ['裁形', out(below(-30)), out(below(0))], ['遮罩', { ...item, css: `li { ${fade(0)} }` }, { ...item, css: `li { ${fade(8)} }` }], ['溢出隱藏', out(''), out('overflow: hidden')], ['溢出裁掉', out(''), out('overflow: clip')],
    ['可以捲', out(''), out('overflow: auto')], ['只畫在框內', out(''), out('contain: paint')], ['圓角', flat('overflow: hidden; border-top-left-radius: 1px', aside), flat('overflow: hidden; border-top-left-radius: 32px', aside)],
    ['放大又有框線', scaled(''), scaled('overflow: hidden')], ['捲動過', flat('height: 120px; overflow: hidden', long), flat('height: 120px; overflow: hidden', { ...long, scroll: 9 })],
    ['自己就是說明字的外層', { ...item, css: `li { ${below(-30)} }` }, { ...item, css: `li { ${below(9)} }` }],
    ['整頁(裁形)', { ...out(''), css: `${out('').css} html { ${below(-30)} }` }, { ...out(''), css: `${out('').css} html { ${below(20)} }` }],
    ['整頁(遮罩)', { ...out(''), css: `${out('').css} html { ${fade(0)} }` }, { ...out(''), css: `${out('').css} html { ${fade(20)} }` }],
    ['整頁(濾鏡範圍)', { ...area, css: 'html { filter: url(#all) }' }, { ...area, css: 'html { filter: url(#low) }' }],
    ['展開區的內容盒(@layer)', { ...more, css: `.document-caption { position: relative; top: -9px }` }, { ...more, css: `.document-caption { position: relative; top: -9px } @layer base { details::details-content { overflow: clip !important } }` }],
    ['展開區的內容盒', { ...more, css: `.document-caption { position: relative; top: -9px }` }, { ...more, css: `.document-caption { position: relative; top: -9px } details::details-content { overflow: clip !important }` }],
  ]) {
    const [was, now] = [(await shoot({ gap: 8, ...before })).png, (await shoot({ gap: 8, ...after })).png]
    assert.equal(was.data.equals(now.data), false, `外層${what}:前後圖要真的有差,這一題才算反例`)
    for (const [gap, by] of [[8, 0], [8.5, 3.4]]) assert.equal((await prove({ gap, ...before }, { gap: gap + by, ...after })).aligned.proven, false, `外層${what},切到說明字(距離 ${gap}、移 ${by}):不該證得出`)
  }
  const folded = { html: `<div><details><summary class="document-summary" style="display: block">看更多</summary><p class="document-caption">收著的字</p></details><p class="document-caption">說明</p>${card()}</div>` }
  for (const [what, page] of [
    ['圓角與裁形', flat('padding: 12px; overflow: hidden; border-radius: 4px; clip-path: inset(0)')], ['可以捲', flat('padding: 12px; overflow: auto; contain: content')], ['上面有收合的展開區', flat('', folded)], ['在開著的展開區裡', flat('', more)],
  ]) {
    const { aligned } = await prove({ gap: 8, ...page }, { gap: 11.4, ...page })
    assert.equal(aligned.proven, true, `對照:外層會裁,但沒切到說明字(${what}):${aligned.reason}`)
  }
  // 量完把說明字放回原樣,不影響後面的拍照
  for (const what of [{ body: card() }, flat('height: 120px; overflow: auto; clip-path: inset(0)', long), { ...flat('height: 120px; overflow: auto; clip-path: inset(0)', long), scroll: 9 }]) {
    await open({ ...here, ...what })
    const state = async () => [await page.screenshot(), await page.content(), await page.evaluate(() => document.querySelector('#storybook-root > *').scrollTop)]
    const untouched = await state()
    await measure(page)
    assert.deepEqual(await state(), untouched, '量說明字底下之後頁面要跟量之前一樣')
  }
  // 量的時候元件會藏起來一下:焦點要還在原處,元件不能收到失焦(收到就會自己收合),帶過場的也要當場就回到原樣
  await open({ ...here, css: '.card input { transition: all 2s }', body: card('<input value="前端">') })
  await page.evaluate(() => { const input = document.querySelector('.card input'); input.focus(); for (const type of ['focus', 'blur', 'focusin', 'focusout']) input.addEventListener(type, () => { document.body.dataset.heard = type }) })
  await settle(page)
  const focused = await page.screenshot({ caret: 'hide' })
  await measure(page)
  assert.deepEqual(await page.evaluate(() => [document.activeElement.tagName, document.activeElement.matches(':focus-visible'), document.body.dataset.heard ?? null]), ['INPUT', true, null], '量完焦點要還在原處,元件沒有收到失焦')
  assert.deepEqual(await page.screenshot({ caret: 'hide' }), focused, '帶過場的元件量完當場就要跟量之前一樣')
  // 看得到的改變,量樣式最容易漏的那幾類;一律連同「換了小數位置」一起測
  const icon = (color) => `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'><rect width='20' height='20' fill='${color}'/></svg>")`
  for (const [what, before, after] of [
    ['底色差 1', { body: card('', 'background: #99aabb') }, { body: card('', 'background: #99aabc') }],
    ['示範文字換了', { body: card() }, { body: card('後端工程') }],
    ['漸淡的起點', { body: card('', '-webkit-mask-image: linear-gradient(to right, #000 60%, transparent)') }, { body: card('', '-webkit-mask-image: linear-gradient(to right, #000 64%, transparent)') }],
    ['背景圖換內容', { body: card('', `background-image: ${icon('red').replaceAll('"', '&quot;')}`) }, { body: card('', `background-image: ${icon('blue').replaceAll('"', '&quot;')}`) }],
    ['清單點的顏色', { css: '.card li::marker { color: #c00 }', body: card('<ul><li>甲</li></ul>') }, { css: '.card li::marker { color: #00c }', body: card('<ul><li>甲</li></ul>') }],
    ['內嵌頁的內容', { body: card('<iframe width="60" height="30" srcdoc="<body style=background:red>"></iframe>') }, { body: card('<iframe width="60" height="30" srcdoc="<body style=background:blue>"></iframe>') }],
    ['靠左變靠右', { body: card() }, { body: card('前端工程', 'margin-left: auto') }],
  ]) {
    const { aligned } = await prove({ ...here, ...before }, { ...there, ...after })
    assert.equal(aligned.proven, false, `${what}:不該證得出`)
  }
  // 固定在視窗上的東西搬不動:那一塊沒有真的到指定的位置 → 沒有證明
  await open({ ...here, body: card('', 'position: fixed; left: 0; top: 60px') })
  const at = (await measure(page)).boxes.find((box) => box.y === 60).at
  assert.deepEqual(await shootAlignedPlan(page, [{ key: 'x', old: at, new: at, tops: [70] }], 'new', { measure, settle }), { x: null })
  assert.equal(await page.evaluate(() => document.body.style.cssText), '', '拍完要把頁面放回原樣')
})

test('review example pixels:元件沒變、只差說明文字與規格表間距 → 單獨留下證得出;元件或它的位置、底色、色樣變了都證不出(BL-1038)', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const context = await browser.newContext({ viewport: { width: 480, height: 320 } })
  let page = await context.newPage()
  const DOC_CHUNK = 'data:text/javascript,export function DocTable(){}'
  const card = (style = '', inner = '新增任務') => `<button class="card" style="${style}">${inner}</button>`
  const dot = (style = 'background: #06c') => `<i class="dot" style="${style}"></i>`
  // 規格表:pad = 格子內距、line = 表格線的顏色、name = 第一欄的字。cells = 每一列右邊那一格放什麼
  const PLAIN = [`${card()}<div class="document-caption">${dot()}--primary</div>`, `${card('background: #fff; color: #222; border: 1px solid #ccc', '取消')}<div class="document-caption">${dot('background: #222')}--foreground</div>`]
  const sheet = ({ pad = 12, line = '#ddd', name = '主要按鈕', size = 12, cells = PLAIN, css = '', wrap = (table) => table } = {}) => `<style>body { margin: 16px; background: #fff; font: 14px/20px sans-serif } .document-table { border-collapse: collapse } td { padding: ${pad}px; border-bottom: 1px solid ${line}; vertical-align: top } .document-caption { font-size: ${size}px; line-height: 1.37; margin: 6px 0 0 }
      .card { display: inline-block; height: 28px; border: 0; border-radius: 6px; background: #06c; color: #fff; padding: 0 12px; font: inherit } .dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 4px } ${css}</style>
      <div id="storybook-root"><div data-frame><p class="document-text">規格</p>${wrap(`<table class="document-table"><tbody>${cells.map((cell, n) => `<tr><td><div class="document-label">${n ? '次要' : name}</div></td><td>${cell}</td></tr>`).join('')}</tbody></table>`)}</div></div>`
  const settle = () => untilSettled(page, '換測試頁', { frames: 3, pendingTimers: false })
  const open = async (what) => {
    await page.setContent(what)
    await page.evaluate(async () => {
      const { DocTable } = await import('data:text/javascript,export function DocTable(){}') // = DOC_CHUNK
      const story = { tag: 0, type: () => null, return: { tag: 0, type: () => null, return: null } }
      const layout = { tag: 0, type: DocTable, return: story, memoizedProps: { children: [] } }
      const own = { tag: 0, type: () => null, return: story }
      for (const el of document.querySelectorAll('#storybook-root *')) el.__reactFiber$x = { tag: 5, return: el.closest('.card') ? own : el.matches('.document-table, .dot') ? layout : story, memoizedProps: {} } // 色樣由說明頁的零件畫
    })
    await settle()
  }
  const shoot = async (what) => { await open(what); return { png: PNG.sync.read(await page.screenshot()), measure: await measureExamples(page, { docChunks: [DOC_CHUNK] }) } }
  const prove = async (before, after) => {
    const [old, head] = [await shoot(before), await shoot(after)]
    const plan = alignmentPlan(old.measure, head.measure, head.png)
    const shots = {}
    for (const [side, what] of [['old', before], ['new', after]]) { await open(what); shots[side] = await shootAlignedPlan(page, plan, side, { measure: (p) => p.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: [DOC_CHUNK] }), settle }) }
    const first = proveCaptionOnly(old, head, alignedKeys(shots.old, shots.new))
    const pairs = standaloneEntry(old.measure, head.measure)
    if (!pairs) return { first, spacing: { proven: false, reason: '沒排' }, png: head.png }
    const alone = {}
    for (const [side, what] of [['old', before], ['new', after]]) { await page.close(); page = await context.newPage(); await open(what); alone[side] = await shootStandalone(page, pairs, side, { docChunks: [DOC_CHUNK] }) } // 單獨拍過的頁不能再用
    await page.close()
    page = await context.newPage()
    return { first, spacing: proveSpacingOnly(old, head, { pairs, oldShot: alone.old, headShot: alone.new }), png: head.png }
  }
  const was = sheet()
  const good = {}
  for (const [what, after] of [['內距', { pad: 8.3 }], ['表格線的顏色', { pad: 10, line: '#bbb' }], ['第一欄的字變長', { name: '主要按鈕(整頁只放一顆)' }], ['說明字放大', { size: 13, pad: 9 }]]) {
    const { first, spacing } = good[what] = await prove(was, sheet(after))
    assert.equal(first.proven, false, `對照:${what}變了,第一條證不出來(不然這一題沒有在測單獨比)`)
    assert.equal(spacing.proven, true, `只有規格表的${what}變了:${spacing.reason}`)
    assert.equal(spacing.blocks.length, 4, '兩顆按鈕、兩個色樣都比到')
  }
  // 反例一律連同內距一起變(12 → 8.3),而且先證明圖真的跟「只變內距」那張不同;放行必須 0
  const swap = (from, to) => PLAIN.map((cell) => cell.replace(from, to))
  const first = (from, to) => [PLAIN[0].replace(from, to), PLAIN[1]]
  // 裝飾畫在表格外層的 ::after:跟底色同色,整頁拿掉元件與字之後看不見,蓋在東西上才看得出來
  const veil = (left, top) => ({ css: `[data-veil] { position: relative } [data-veil]::after { content: ""; position: absolute; left: ${left}px; top: ${top}px; width: 30px; height: 9px; background: #fff }`, wrap: (table) => `<div data-veil>${table}</div>` })
  const shade = (overflow) => ({ css: '.card { box-shadow: 0 -5px 0 #06c }', cells: [`<div style="overflow: ${overflow}">${card()}</div>`, PLAIN[1]] })
  const dark = (text) => ({ cells: [`${card('background: none', text)}`, PLAIN[1]], css: 'tr:first-child td { background: #222 }' })
  const tint = (style) => ({ cells: [PLAIN[0], `${PLAIN[1]}<div class="document-caption" style="color: ${style}">主要文字</div>`] })
  const note = (text) => `<div class="document-caption">${text}</div>`
  const link = '<a class="card" style="background: none; color: #06c; padding: 0">編輯</a>'
  const stack = (z) => ({ cells: [`${card(`position: relative; z-index: ${z}`)}${card('position: relative; z-index: 1; margin-left: -20px; background: #c00', '取消')}`, PLAIN[1]] })
  const pinned = (text) => ({ cells: [PLAIN[0], PLAIN[1] + card('position: fixed; left: 300px; top: 150px', text)] })
  const wide = (text) => ({ cells: [PLAIN[0], PLAIN[1] + `<div>${card('width: 470px; text-align: right', text)}</div>`] })
  const low = (cell) => ({ cells: [PLAIN[0], PLAIN[1], cell], css: 'tr:last-child td { padding-top: 260px }' })
  for (const [what, after, before] of [
    ['元件差 1 像素', { cells: first(card(), card('', '<i style="position: absolute; width: 1px; height: 1px; background: #fff"></i>新增任務')) }],
    ['元件底色差 1', { cells: first(card(), card('background: #0067cc')) }],
    ['元件圓角', { css: '.card { border-radius: 7px }' }],
    ['元件多一條框外的線', { css: '.card { box-shadow: 0 0 0 1px #06c }' }],
    ['元件畫到很遠的地方', { css: '.card::after { content: ""; position: absolute; left: 300px; width: 9px; height: 9px; background: #06c }' }, { css: '.card::after { content: ""; position: absolute; left: 290px; width: 9px; height: 9px; background: #06c }' }],
    ['元件裡的字', { cells: first(card(), card('', '新增工作')) }],
    ['多一個元件', { cells: first(card(), card() + card()) }],
    ['少一個元件', { cells: first(card(), '') }],
    ['兩個元件對調', { cells: [PLAIN[1], PLAIN[0]] }],
    ['換到別格', { cells: [PLAIN[0].replace(card(), ''), card() + PLAIN[1]] }],
    ['元件往右 1', { cells: first(card(), card('margin-left: 1px')) }],
    ['元件往下 1', { cells: first(card(), card('margin-top: 1px')) }],
    ['格子改成置中對齊', { css: 'td { vertical-align: middle; height: 90px }' }],
    ['元件變寬', { cells: first(card(), card('padding: 0 13px')) }],
    ['色樣換色', { cells: first(dot(), dot('background: #06d')) }],
    ['少一個色樣', { cells: first(dot(), '') }],
    ['多一個色樣', { cells: first(dot(), dot() + dot()) }],
    ['元件背後的底色', { css: 'td { background: #f7f7f7 }' }],
    ['只有一列的底色', { css: 'tr:first-child { background: #f7f7f7 }' }],
    ['整頁的底色', { css: 'body { background: #fdfdfd }' }],
    ['說明字蓋到元件', { css: '.document-caption { margin-top: -12px; position: relative }' }],
    ['元件蓋到說明字', { css: '.document-caption { margin-top: -12px } .card { position: relative }' }],
    ['元件的陰影蓋到說明字', { css: '.card { position: relative; box-shadow: 0 12px 0 #fff }' }, { css: '.card { box-shadow: 0 12px 0 #fff } .document-caption { position: relative }' }],
    ['外層切到元件的陰影', shade('hidden'), shade('visible')],
    ['外層切到元件', { wrap: (table) => `<div style="height: 40px; overflow: hidden">${table}</div>` }],
    ['外層用裁形切到元件', { wrap: (table) => `<div style="clip-path: inset(0 300px 0 0)">${table}</div>` }],
    ['外層切到說明字', { wrap: (table) => `<div style="height: 122px; overflow: clip">${table}</div>` }],
    ['外層變淡', { wrap: (table) => `<div style="opacity: 0.9">${table}</div>` }],
    ['外層換了色調', { wrap: (table) => `<div style="filter: hue-rotate(40deg)">${table}</div>` }],
    ['外層切到說明字的圓角', { wrap: (table) => `<div style="overflow: hidden; border-radius: 20px 0 0 0">${table.replace('document-label', 'document-label" style="margin: -8px 0 0 -8px')}</div>` }],
    ['元件上面疊了一塊', veil(110, 16), veil(300, 16)],
    ['說明字上面疊了一塊', veil(16, 12), veil(300, 12)],
    ['旁邊畫的東西換色', { wrap: (table) => `${table}<b style="display: block; width: 30px; height: 9px; background: #c00"></b>` }, { wrap: (table) => `${table}<b style="display: block; width: 30px; height: 9px; background: #0c0"></b>` }],
    // 核對者 2027-01-01 找到的 8 種:跟整頁同色的部分、拿字當樣本、格子當色樣、少一個只剩字的元件、疊放次序、畫面上對調、色樣離開自己的字、沒拍完整
    ['深底格子裡的白字換字', dark('刪除任務'), dark('新增任務')],
    ['說明字裡的字色樣換色', tint('#0a0'), tint('#06c')],
    ['帶底色的說明字換底色', tint('#222; background: #fdd'), tint('#222; background: #dfd')],
    ['格子本身是色樣', { css: 'tr:first-child td:first-child { background: #fdd }' }, { css: 'tr:first-child td:first-child { background: #dfd }' }],
    ['少一個連結,別格有同一句字', { cells: [PLAIN[0] + note('編輯'), PLAIN[1]] }, { cells: [PLAIN[0] + note('編輯'), PLAIN[1] + link] }],
    ['兩塊重疊、誰在上面對調', stack(2), stack(0)],
    ['兩列在畫面上對調', { css: 'tbody { display: flex; flex-direction: column-reverse }' }, { css: 'tbody { display: flex; flex-direction: column }' }],
    ['色樣離開自己的字', { css: '.dot { position: relative; top: 9px }' }],
    ['固定在視窗上的元件換字', pinned('刪除任務'), pinned('新增任務')],
    ['比畫面寬的元件,尾端換字', wide('刪除任務'), wide('新增任務')],
    ['畫面外少一個色樣', { ...low(PLAIN[0].replace(dot(), '')) }, { ...low(PLAIN[0]) }],
  ]) {
    const { first: one, spacing, png } = await prove(before ? sheet(before) : was, sheet({ pad: 8.3, ...after }))
    if (what !== '畫面外少一個色樣') assert.equal(png.data.equals(good.內距.png.data), false, `${what}:前後圖要真的有差,這一題才算反例`)
    assert.deepEqual([one.proven, spacing.proven], [false, false], `${what}:不該證得出`)
  }
  // 只有骨架與大小都一樣、真的是規格表的頁才多拍
  const plain = (await shoot(was)).measure
  assert.equal(standaloneEntry(plain, (await shoot(sheet({ cells: swap('#06c', '#06d') }))).measure), null, '骨架就不一樣的不多拍')
  assert.equal(standaloneEntry({ ...plain, spots: null }, plain), null, '沒量到的不多拍')
})

test('Storybook render health rejects empty canvases and critical asset failures', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))

  const page = await browser.newPage()
  const monitor = createStorybookRenderHealthMonitor(page)
  await page.setContent('<div id="storybook-root"><button>Rendered story</button></div>')
  assert.deepEqual(await monitor.assertHealthy({ label: 'healthy-story' }), {
    root: 'rendered',
    criticalFailures: 0,
    pageErrors: 0,
  })

  await page.setContent('<div id="storybook-root"></div>')
  await assert.rejects(
    monitor.assertHealthy({ label: 'blank-story', timeoutMs: 50 }),
    /render health:blank-story:empty story root/,
  )

  await page.setContent('<div id="storybook-root"></div><div data-radix-portal><div role="dialog">Portal story</div></div>')
  await monitor.assertHealthy({ label: 'portal-only-story' })
  monitor.dispose()

  const server = createServer((request, response) => {
    if (request.url === '/broken.js') {
      response.writeHead(504, { 'content-type': 'application/javascript' })
      response.end('')
      return
    }
    response.writeHead(200, { 'content-type': 'text/html' })
    response.end('<div id="storybook-root"><button>Looks rendered</button></div><script src="/broken.js"></script>')
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  t.after(() => {
    server.closeAllConnections()
    return new Promise((resolve) => server.close(resolve))
  })

  // 同一個 page 導覽過去,不另開 browser.newPage():那會開第二個 browser context,而 launchBrowser 的
  // `--single-process` 下第二個 context 當場崩(lib/launch-browser.mjs 檔頭)。前一個 monitor 已 dispose,
  // 新的 monitor 在導覽前掛上,只看得到這一段的請求與例外 —— 隔離程度與原本開新 page 相同。
  const brokenPage = page
  const brokenMonitor = createStorybookRenderHealthMonitor(brokenPage)
  const address = server.address()
  assert(address && typeof address === 'object')
  await brokenPage.goto(`http://127.0.0.1:${address.port}`, { waitUntil: 'domcontentloaded' })
  await assert.rejects(
    brokenMonitor.assertHealthy({ label: 'broken-assets' }),
    /critical resource failures=script 504/,
  )
  brokenMonitor.dispose()
})

test('document render health accepts product roots, rejects infrastructure-only bodies, and catches later page errors', async (t) => {
  const browser = await launchBrowser()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage()
  const monitor = createRenderHealthMonitor(page, { mode: 'document' })

  await page.setContent('<main><h1>Product route</h1></main>')
  await monitor.assertHealthy({ label: 'product-route' })

  await page.setContent('<script>globalThis.__booted = true</script>')
  await assert.rejects(
    monitor.assertHealthy({ label: 'blank-product-route', timeoutMs: 50 }),
    /blank-product-route:empty document root/,
  )

  await page.setContent('<div id="root"><button>Interactive product</button></div>')
  await monitor.assertHealthy({ label: 'pre-interaction' })
  const crashed = page.waitForEvent('pageerror')
  await page.evaluate(() => setTimeout(() => { throw new Error('post-interaction crash') }, 0))
  await crashed
  await assert.rejects(
    monitor.assertHealthy({ label: 'post-interaction' }),
    /post-interaction:page exceptions=post-interaction crash/,
  )
  monitor.dispose()
})
