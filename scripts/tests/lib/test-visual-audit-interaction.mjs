// @implements packages/design-system/ds-canonical/skills/visual-audit/references/audit-architecture.md#當前覆蓋 vs Gap 「`scripts/lib/visual-audit-interaction.mjs`,目前唯一支援的 action;其他 story 仍需 `play()` + `userEvent.hover()`」
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { EXAMPLE_ROOTS_PROBE } from '../../lib/example-roots-probe.mjs'
import { alignmentPlan, proveCaptionOnly } from '../../lib/caption-only-change.mjs'
import { alignedKeys, inkOf, measureExamples, proveSwapped, shootAlignedPlan, shootSwapped, swapEntry } from '../../lib/example-align.mjs'
import { examplesKept } from '../../lib/example-kept.mjs'
import {
  createRenderHealthMonitor,
  createStorybookRenderHealthMonitor,
} from '../../lib/storybook-render-health.mjs'

// 逐像素的三題一律開著字的彩色柔邊畫(CI 與拍標準圖的容器就是這樣,本機不一定)—— 2027-01-02 本機全綠、雲端紅兩題就差在這裡。字型照各機器自己的。
// 只有 Linux 的瀏覽器讀這一份設定;別的系統照它自己的畫法。機器上沒有中文字型時每個字都是同一個方塊,「換了字」的題目看不出來 → 先指名缺字型,不讓各題自己紅
const launchWithColourFringes = () => (launchWithColourFringes.ready ??= (async () => {
  const fontSettings = join(mkdtempSync(join(tmpdir(), 'visual-audit-fonts-')), 'fonts.conf')
  const set = (name, kind, value) => `<edit name="${name}" mode="assign"><${kind}>${value}</${kind}></edit>`
  writeFileSync(fontSettings, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd"><fontconfig><include ignore_missing="yes">${process.env.FONTCONFIG_FILE ?? '/etc/fonts/fonts.conf'}</include>
    <match target="pattern">${set('antialias', 'bool', 'true')}${set('hinting', 'bool', 'true')}${set('hintstyle', 'const', 'hintslight')}${set('rgba', 'const', 'rgb')}${set('lcdfilter', 'const', 'lcddefault')}</match></fontconfig>`)
  const options = { env: { ...process.env, FONTCONFIG_FILE: fontSettings } }
  const browser = await launchBrowser(options) // 另開一個量:同一個瀏覽器再開第二組頁面會自己結束(--single-process)
  const font = await probeCjkFont(await browser.newPage())
  await closeBrowserBetweenRounds(browser)
  return { options, font }
})()).then(({ options, font }) => { assert.ok(font.ok, describeCjkFont(font)); return launchBrowser(options) })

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
  const browser = await launchWithColourFringes()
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
  const browser = await launchWithColourFringes()
  t.after(() => closeBrowserBetweenRounds(browser))
  const page = await browser.newPage({ viewport: { width: 480, height: 320 } })
  const boxesOnly = (p) => p.evaluate(EXAMPLE_ROOTS_PROBE, { docChunks: ['data:text/javascript,export const none = 1'] }) // 對齊重拍只要框,跟 visual-audit.mjs 一樣
  const measure = (p) => measureExamples(p, { docChunks: ['data:text/javascript,export const none = 1'] })
  const settle = (p) => untilSettled(p, '換測試頁', { frames: 3, pendingTimers: false })
  const open = async ({ gap, body, css = '', frame = 200, html = `<div><p class="document-caption">說明</p><div style="width: ${frame}px">${body}</div></div>`, scroll = 0 }) => {
    // 字離元件左緣 12:緊貼著的話,有些字型的第一個字會畫到元件框外 1 像素,那一題就變成「框外的東西也移了」
    await page.setContent(`<style>body { margin: 0; background: #fff; font: 14px/20px sans-serif } .document-caption { margin: 0 0 ${gap}px; height: 20px } .card { box-sizing: border-box; width: 120px; height: 40px; padding-left: 12px; border-radius: 9px; background: #9ab; color: #123 } ${css}</style>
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

// 藏起元件時瀏覽器會重新切圖塊,說明表格自己的圓角跟著差 1 / 255;那一點離元件七十幾像素,算進元件就會把沒變的元件當成變了(真頁 button-state-behavior)
test('review example pixels:拿掉元件前後只差 1 / 255 的點不算元件畫的,差 2 就算(BL-1038)', () => {
  const shot = (value) => { const png = new PNG({ width: 40, height: 4 }); png.data.fill(255); png.data.fill(value, 0, 3); return png }
  assert.equal(inkOf(shot(248), shot(247), [[30, 0, 38, 4]])[0].ink, '')
  assert.equal(inkOf(shot(248), shot(246), [[30, 0, 38, 4]])[0].ink, '-30,0,4177066239')
})

// 說明表格的內距或說明文字把元件往左右推(BL-1038):把這兩樣換回上一版的值整頁重拍,跟上一版逐像素相同才算沒變。
// 上次的判法比「字有沒有變樣」,列舉字色與粗細,漏了灰階字色、斜體、字體、底線、透明度、圓點、灰字連結;這裡每一種都留一題,外加只中幾格的內距、被擠到的元件。
// 後面幾張表(BYSTANDERS、NAMES、TONES、TIED、SAME_WORDS)= 逐像素換得回去、但是不該放行的:只有內距或字變了,元件、說明字的樣子或示範的東西卻跟著變。
// 一題一行,前一份與後一份;放行任何一題都紅。邊界:頁面把整欄的內距一起改(那一欄每一格都一樣)照字面就是「只有內距變」,會放行,不在這裡
test('review example pixels:只有規格表內距或說明文字變才證得出;說明字的樣子、元件、色樣、線變一點都證不出(BL-1038)', async (t) => {
  const browser = await launchWithColourFringes()
  t.after(() => closeBrowserBetweenRounds(browser))
  const context = await browser.newContext({ viewport: { width: 480, height: 320 } })
  const docChunks = ['data:text/javascript,export function DocTable(){}']
  const settle = (p) => untilSettled(p, '換測試頁', { frames: 3, pendingTimers: false })
  const CARD = '<button class="card">新增任務</button>'
  const DOT = '<i class="dot"></i>'
  const html = ({ pad = 12, name = '主要按鈕', cell = `${CARD}<div class="document-caption">${DOT}--primary</div>`, css = '', before = '', after = '', body = null }) => `<style>body { margin: 16px; background: #fff; font: 14px/20px sans-serif; color: #222 } .document-table { border-collapse: collapse }
    .document-table > * > tr > * { padding: ${pad}px; border: 1px solid #ddd; text-align: left; vertical-align: top; font-weight: 400 } .document-caption { font-size: 12px; line-height: 16px; color: #555; margin-top: 6px }
    .card { display: inline-block; height: 28px; border: 0; border-radius: 6px; background: #06c; color: #fff; padding: 0 12px; font: inherit } .dot { display: inline-block; width: 10px; height: 10px; margin-right: 4px; background: #06c } ${css}</style>
    <div id="storybook-root"><div>${body ?? `${before}<p class="document-text">規格</p><table class="document-table"><thead><tr><th class="document-label">名稱</th><th class="document-label">用法</th></tr></thead>
    <tbody><tr><td><div class="document-label">${name}</div></td><td>${cell}</td></tr><tr><td><div class="document-label">次要</div></td><td>${CARD}</td></tr></tbody></table>${after}`}</div></div>`
  const open = async (what) => {
    const page = await context.newPage()
    await page.setContent(html(what))
    await page.evaluate(async () => {
      for (const shade of document.querySelectorAll('template[shadowrootmode]')) { shade.parentElement.attachShadow({ mode: 'open' }).append(shade.content); shade.remove() } // setContent 不會自己掛影子 DOM
      // 字面字串 = 上面的 docChunks(治理 harness 只准字面字串的 import())
      const { DocTable } = await import('data:text/javascript,export function DocTable(){}')
      const story = { tag: 0, type: () => null, return: { tag: 0, type: () => null, return: null } }
      const layout = { tag: 0, type: DocTable, return: story, memoizedProps: { children: [] } }
      const own = { tag: 0, type: () => null, return: story }
      for (const el of document.querySelectorAll('#storybook-root *')) el.__reactFiber$x = { tag: 5, return: el.closest('.card, [data-own]') || el.matches('[data-row]') ? own : el.matches('.document-table, .dot, [data-row] > td') ? layout : story, memoizedProps: {} }
    })
    await settle(page)
    return page
  }
  const shoot = async (what, ready) => {
    const page = await open(what)
    const bytes = await page.screenshot()
    const got = await ready?.(page)
    await page.close()
    return { bytes, got }
  }
  // 同一份頁面只量一次(很多題的前一份一樣)
  const measured = new Map()
  const measure = async (what) => { const key = JSON.stringify(what); if (!measured.has(key)) measured.set(key, await shoot(what, (page) => measureExamples(page, { docChunks }))); return measured.get(key) }
  const prove = async (before, after) => {
    const [old, head] = [await measure(before), await measure(after)]
    const bytes = head.bytes
    const entry = swapEntry(old.got, head.got)
    if (entry.reason) return { proven: false, ...entry, bytes }
    const b = await shoot(after, (page) => shootSwapped(page, entry, 'new', { docChunks, settle }))
    if (b.got.problem) return { ...proveSwapped(b.got, b.got), bytes } // 這一版就證不出:上一版那一邊不用再拍,結論一樣
    const a = await shoot(before, (page) => shootSwapped(page, entry, 'old', { docChunks, settle }))
    return { ...proveSwapped(a.got, b.got), bytes }
  }
  for (const [what, after] of [['內距變小', { pad: 8.3 }], ['內距變大', { pad: 15 }], ['第一欄的字變長', { name: '主要按鈕(整頁只放一顆)' }], ['內距與字都變', { pad: 9, name: '主要' }]]) {
    const { proven, reason, blocks } = await prove({}, after)
    assert.equal(proven, true, `${what}:${reason}`)
    assert.equal(blocks.length, 2, `${what}:收據列得出兩格放元件的地方(同一格的按鈕與色樣算一塊)`)
  }
  const said = (style, inner = '主要文字 Primary 0123') => ({ cell: `${CARD}<div class="document-caption" style="${style}">${inner}</div>` })
  const cellPad = (where) => [30, 22].map((px) => ({ css: `.document-table > ${where} { padding-left: ${px}px }` }))
  // 元件的字自成一層 → 柔邊從彩色變灰階。別的系統沒有彩色柔邊,兩張本來就一樣,不是反例
  const FRINGES = process.platform === 'linux'
  const LAYER = 'will-change: transform'
  const label = (text, style = '', css = '') => ({ cell: `<div class="box"><button class="card"><span>${text}</span></button></div>`, css: `.card span { display: inline-block; ${style} } ${css}` })
  const FACES = [
    ...(FRINGES ? [['元件的字自成一層', label('新增任務 Primary', LAYER), label('新增任務 Primary')]] : []),
    ['灰階字色差 1', said('color: #565656'), said('color: #555555')], ['斜體', said('font-style: italic'), said('')], ['字體', said('font-family: monospace'), said('')], ['粗細', said('font-weight: 700'), said('')],
    ['底線', said('text-decoration: underline'), said('')], ['透明度', said('opacity: .8'), said('')], ['清單圓點', { cell: `${CARD}<ul class="document-list"><li>一</li></ul>`, css: 'li::marker { color: #aaa }' }, { cell: `${CARD}<ul class="document-list"><li>一</li></ul>` }],
    ['灰字連結', said('', '<a class="document-link" href="#" style="color: #777">總覽</a>'), said('', '<a class="document-link" href="#" style="color: #555">總覽</a>')],
    ['元件底色差 1', { css: '.card { background: #0067cc }' }], ['元件圓角', { css: '.card { border-radius: 7px }' }], ['元件往右 1', { css: '.card { margin-left: 1px }' }], ['色樣換色', { css: '.dot { background: #06d }' }], ['格線換色', { css: 'td { border-color: #ccc !important }' }],
    ['圖形字', said('', '■ 實心'), said('', '□ 實心')], ['一格的內距', ...cellPad('tbody > tr:first-child > td:last-child')], ['一欄的內距', ...cellPad('* > tr > *:last-child')], ['有元件的格的內距', ...cellPad('tbody > tr > td:has(.card)')],
  ]
  for (const [n, [what, now, was = {}]] of FACES.entries()) {
    const [name, pad] = [{ name: '主要按鈕(整頁只放一顆)' }, { pad: 8.3 }]
    const covers = /自成一層/.test(what) ? [name, pad] : [n % 2 || /格|欄/.test(what) ? name : pad] // 只中幾格的那幾題要配「只換字」:內距一起變時別格會先擋下
    for (const more of covers) {
      const { proven, bytes } = await prove(was, { ...now, ...more })
      assert.notDeepEqual(bytes, (await measure({ ...was, ...more })).bytes, `對照:${what}真的看得出來(不然這一題不是反例)`)
      assert.equal(proven, false, `${what}跟著${more.pad ? '內距' : '字'}一起變:不該證得出`)
    }
  }
  // 只變了內距或字,元件卻被排版連帶改到:換回去逐像素一樣,要靠換值前後元件自己有沒有變
  const row = (text) => `<div style="display: flex; justify-content: space-between; width: 400px"><p class="document-caption">${text}</p>${CARD}${CARD}</div>`
  const narrow = { css: '.document-table { width: 260px; table-layout: fixed } .card { width: 100% }' }
  for (const [what, before, after] of [
    ['內距把元件擠窄', narrow, { ...narrow, pad: 20 }], ['字把元件擠窄', { css: '.document-table { width: 300px } .document-label { white-space: nowrap } .card { width: 100% }' }, { css: '.document-table { width: 300px } .document-label { white-space: nowrap } .card { width: 100% }', name: '主要按鈕(整頁只放一顆)' }],
    ['緊接著的兩顆被說明字推近', { after: row('短') }, { after: row('這一段說明字比較長') }],
  ]) {
    const { proven, reason } = await prove(before, after)
    assert.equal(proven, false, `${what}:不該證得出`)
    assert.match(reason, /大小|位置|元件/, what)
  }
  const LONG = '主要按鈕(整頁只放一顆)'
  const LONGER = '主要按鈕整頁只放一顆其餘都用次要按鈕,這一句會折成好幾行'
  const FIX = '.document-table { width: 300px; table-layout: fixed } '
  const SPACE = 'justify-content: space-between; width: 400px; margin-top: 8px'
  const own = (style, inner = '') => `<div data-own style="${style}">${inner}</div>` // 元件畫的一塊
  const say = (text, style = '') => `<p class="document-caption" style="margin: 0; ${style}">${text}</p>`
  const flex = (style, ...inner) => `<div style="display: flex; ${style}">${inner.join('')}</div>`
  const table = (text = '主要', style = '') => `<table class="document-table"><tbody><tr><td><div class="document-label" style="${style}">${text}</div></td><td><div class="document-label">用法</div></td></tr></tbody></table>`
  const words = (make, from = '短', to = '這一段說明字比較長') => [make(from), make(to)]
  const pads = (what, to = 20) => [what, { ...what, pad: to }]
  const ONELINE = '.document-label, .document-caption { white-space: nowrap } ' // 寫在文件樣式上:不是頁面另外給這段字的樣子
  const SHADE = own('width: 100px; height: 24px; background: #fff; box-shadow: 0 6px 12px #0004')
  const LINE = own('height: 1px; background: #06c')
  const VERTICAL = own('height: 100%; min-height: 20px; width: 1px; background: #06c')
  const BYSTANDERS = [
    // 1 像素的線、沒有大小只有影子的東西
    ['分隔線跟著格子變短', ...pads({ css: FIX, cell: LINE })],
    ['分隔線跟著格子變長', ...pads({ pad: 20, css: FIX, cell: LINE }, 6)],
    ['框線樣本(高 0)跟著格子變短', ...pads({ css: FIX, cell: `${own('height: 0; border-top: 1px solid #06c')}<div class="document-caption">--border</div>` })],
    ['分隔線被字擠短', ...words((t) => ({ css: ONELINE, body: `${table(t).replace('<div class="document-label">用法</div>', `${LINE}<div class="document-caption">線</div>`).replace('<table', '<table style="width: 300px"')}${CARD}` }))],
    ['直線跟著列變高', ...words((t) => ({ css: 'td { height: 1px } .document-table { width: 200px }', name: t, cell: `${VERTICAL}<span class="document-caption">線</span>` }), '短', LONGER)],
    ['表外的線被字擠短', ...words((t) => ({ body: table() + flex('align-items: center; gap: 8px; width: 300px; margin-top: 8px', say(t), own('flex: 1; height: 1px; background: #06c'), `<b data-own role="button">存</b>`) }))],
    ['只有影子的點換位', ...pads({ css: FIX, cell: flex('justify-content: space-between', CARD, own('width: 0; height: 0; box-shadow: 0 0 0 3px #c00')) }, 6)],
    // 元件之間、元件跟沒換的字之間的距離
    ['兩顆分在兩個外框裡', ...words((t) => ({ after: flex(SPACE, flex('gap: 8px', say(t), CARD), flex('gap: 8px', CARD, say('後'))) }))],
    ['兩顆各包一層', ...words((t) => ({ after: flex(SPACE, `<div>${CARD}</div>`, `<div>${CARD}</div>`, say(t)) }))],
    ['中間夾著看不見的說明字', ...words((t) => ({ after: flex(SPACE, say(t), CARD, say('讀屏', 'display: none'), CARD) }))],
    ['說明字在原始碼中間、畫面上在最後', ...words((t) => ({ after: flex(SPACE, CARD, say(t, 'order: 3'), CARD) }))],
    ['中間有沒換的說明字', ...words((t) => ({ after: flex(SPACE, say(t), CARD, say('註'), CARD) }))],
    ['上面對齊的欄名跟元件錯開', ...words((t) => ({ after: flex('gap: 8px; margin-top: 8px', say('項目', 'width: 24px'), say('元件')) + flex('gap: 8px', say(t), CARD) }), '名字')],
    ['沒換的名字跟元件分開', ...words((t) => ({ after: flex(SPACE, say(t), say('名稱'), CARD) }))],
    ['格子裡沒換的圖說釘在底部', ...words((t) => ({ name: t, css: `${FIX} td { height: 1px }`, cell: flex('flex-direction: column; justify-content: space-between; height: 100%', CARD, '<div class="document-caption">圖說</div>') }), '短', LONGER)],
    // 元件跟表格
    ['表格右邊的元件被擠到下面', ...words((t) => ({ css: ONELINE, body: flex('flex-wrap: wrap; gap: 8px; width: 280px', table(t), CARD) }), '短', LONG)],
    ['表格變窄,靠右的元件分開', ...pads({ body: flex('justify-content: space-between; align-items: flex-start; width: 400px', table(), CARD) })],
    ['標註點疊在表格上', ...words((t) => ({ css: `${FIX} #storybook-root > div { position: relative }`, name: t, after: '<i data-own style="position: absolute; left: 280px; top: 140px; width: 8px; height: 8px; background: #c00"></i>' }), '短', LONGER)],
    ['元件凸出格子壓到格線', ...pads({ cell: '<button class="card" style="margin-left: -6px">新增任務</button>' }, 5.5)],
    ['純色外圈壓到格線', ...pads({ css: 'tbody tr:first-child .card { box-shadow: 0 0 0 6px #06c }' }, 5)],
    ['藏起來的外層、裡面看得見的元件被擠窄', ...pads({ css: '.document-table { width: 260px; table-layout: fixed }', cell: own('visibility: hidden', own('visibility: visible; height: 20px; background: #06c')) })],
    // 說明字看不看得清楚:換了之後看不清楚、本來看不清楚換了之後變清楚,都不放行
    ['字疊到隔壁格', ...words((t) => ({ css: `${FIX} .document-label { white-space: nowrap }`, name: t, cell: `<div class="document-caption">圖說在這裡</div>${CARD}` }), '短', '主要按鈕(整頁只放一顆,其餘都用次要按鈕)')],
    ['字折行壓到下一段', ...words((t) => ({ after: `<div style="width: 120px">${say(t, 'height: 16px')}${say('第二段')}${CARD}</div>` }), '短', LONGER)],
    ['同一排、後一段被壓到', ...words((t) => ({ css: ONELINE, after: flex('margin-top: 8px', say(t, 'width: 40px'), say('後一段'), CARD) }))],
    ['本來疊著、換了之後分開', ...words((t) => ({ css: ONELINE, after: flex('margin-top: 8px', say(t, 'width: 40px'), say('後一段'), CARD) }), '這一段說明字比較長', '短')],
    ['字跑出左邊', ...words((t) => ({ css: ONELINE, after: flex('justify-content: flex-end; width: 160px; margin-top: 8px', say(t, 'flex: none'), `<div style="flex: none">${CARD}</div>`) }), '短', '這一段說明字比較長一點點')],
    ['字壓到表格外 1 像素的線', ...words((t) => ({ css: ONELINE, after: `<div style="position: relative; margin-top: 8px">${say(t)}${own('position: absolute; left: 60px; top: 0; width: 1px; height: 16px; background: #c00')}</div>` }))],
    ['影子落在換了字的標題上', ...words((t) => ({ before: `${SHADE}${say(t)}` }), '甲', '乙')],
    ['同一段折行後自己疊自己', ...words((t) => ({ css: '.document-caption { line-height: 8px }', after: `<p class="document-caption" style="width: 80px">${t}</p>` }), '短', LONGER)],
    ['表格右邊被外框切掉', ...words((t) => ({ css: ONELINE, body: `<div style="width: 150px; overflow: hidden">${table(t).replace('<table', '<table style="width: max-content"')}</div>${CARD}` }), '短', '主要按鈕整')],
    ['整頁漸層底跟著頁高拉長', ...pads({ css: 'body { background: linear-gradient(#fff, #9cf) }' })],
    ['字長出自己的底色', ...words((t) => ({ css: `${ONELINE} p.document-caption { background: #eef; width: 60px }`, after: say(t) }))],
  ]
  const named = (make) => words(make, '--primary', '--danger')
  const NAMES = [
    ['整格塗色', ...named((t) => ({ css: 'tbody tr:first-child td:last-child { background: #cdf }', cell: `<div class="document-label">${t}</div>` }))],
    ['表外的色樣', ...named((t) => ({ after: `<div>${DOT}<span class="document-caption">${t}</span></div>` }))],
    ['表外、在色樣下一塊', ...named((t) => ({ after: `<div><div style="width: 40px; height: 20px; background: #06c"></div>${say(t)}</div>` }))],
    ['頂到整頁寬的元件', ...named((t) => ({ css: '#storybook-root { margin: -16px }', before: own('background: #fff3cd; padding: 8px', `<span class="document-text">${t}</span>`) }))],
    ['色點加名稱的一列', ...named((t) => ({ after: flex('gap: 12px; padding: 8px 0', '<span class="document-label" style="display: flex; gap: 6px"><span style="width: 8px; height: 8px; background: #06c"></span>底色</span>', `<div class="document-label">${t}</div>`) }))],
    ['色樣自己一格、名字在隔壁格', ...named((t) => ({ name: t, cell: DOT }))],
    ['塗色的空格、名字在隔壁格', ...named((t) => ({ css: 'tbody tr:first-child td:last-child { background: #06c }', name: t, cell: '' }))],
    ['名字是色樣那一欄的欄名', ...named((t) => ({ body: `<table class="document-table"><thead><tr><th class="document-label">${t}</th></tr></thead><tbody><tr><td>${DOT}</td></tr></tbody></table>${CARD}` }))],
    ['名字的格子合併好幾列', ...named((t) => ({ body: `<table class="document-table"><tbody><tr><td rowspan="2"><div class="document-label">${t}</div></td><td><div class="document-label">一般</div></td></tr><tr><td>${DOT}</td></tr></tbody></table>${CARD}` }))],
    ['輸入框的標籤', ...named((t) => ({ after: `<label class="document-label" style="display: block">${t}</label><input data-own style="width: 80px">` }))],
    ['格子自己寫的字上了色', ...named((t) => ({ css: '.tone { color: #c00 }', body: `<table class="document-table"><tbody><tr><td class="document-label tone">${t}</td><td>${CARD}</td></tr></tbody></table>` }))],
    ['字本身上了色', ...named((t) => ({ css: '.tone { color: #c00 }', cell: `${CARD}<div class="document-caption"><span class="tone">${t}</span></div>` }))],
    // 認不出是說明的一律照舊問:附近有色樣(不管隔著什麼、在不在同一張表),或頁面自己排的一框裡只有字
    ['色樣在表格左邊、名字在表格裡', ...named((t) => ({ after: flex('gap: 8px; margin-top: 8px', '<div style="width: 40px; height: 46px; background: #06c"></div>', table(t)) }))],
    ['色樣在表格裡、名字在表格下面', ...named((t) => ({ body: `<table class="document-table"><tbody><tr><td>${DOT}</td></tr></tbody></table>${say(t)}${CARD}` }))],
    ['色卡的名字跟複製鈕同一排', ...named((t) => ({ after: `<div style="width: 120px; margin-top: 8px"><div style="height: 24px; background: #06c"></div>${flex('gap: 4px; margin-top: 4px', '<button data-own style="width: 16px; height: 16px; border: 0; background: #ddd" aria-label="複製"></button>', say(t))}</div>` }))],
    ['色樣跟名字隔 32、名字底下另有元件', ...named((t) => ({ body: `<p class="document-text">規格</p><div style="width: 120px; height: 24px; background: #06c"></div><div style="margin-top: 32px">${say(t)}${CARD}</div>` }))],
    ['間距當樣本', ...words((t) => ({ after: flex('gap: 48px; margin-top: 8px', say(t), say('右')) }), 'gap-6', 'gap-8')],
    ['間距當樣本、排在表格的格子裡', ...words((t) => ({ cell: CARD, after: `<table class="document-table"><tbody><tr><td>${flex('gap: 48px', say(t), say('右'))}</td></tr></tbody></table>` }), 'gap-6', 'gap-8')],
    ['等寬字當樣本', ...words((t) => ({ css: '.font-mono { font-family: monospace }', after: `<p class="document-text font-mono">${t}</p>` }), '等寬字體 Mono 0123', '等寬字體 Code 4567')],
  ]
  // 字自己就是樣本(字自己或包著它的外層另外給了樣子),樣本的字、樣本的名字換了
  const TONES = [
    ['行高', ...words((t) => ({ after: `<div style="width: 120px">${say(t, 'line-height: 28px')}</div>` }), '行高樣本', '這是行高寬鬆的樣本')],
    ['描邊', ...words((t) => ({ after: say(t, '-webkit-text-stroke: 1px #c00') }), '描邊樣本', '空心描邊')],
    ['外層的透明度', ...words((t) => ({ after: `<div style="opacity: .4">${say(t)}</div>` }), '停用的樣子', '不能按的樣子')],
    ['外層的字色', ...words((t) => ({ after: `<div style="color: #c00"><p class="document-text">${t}</p></div>` }), '錯誤訊息', '必填欄位')],
    ['外層的底線', ...words((t) => ({ after: `<div style="text-decoration: underline">${say(t)}</div>` }), '甲種樣子', '乙種樣子')],
    ['外層的遮罩', ...words((t) => ({ after: `<div style="mask-image: linear-gradient(90deg, #000, transparent)">${say(t)}</div>` }), '甲種樣子', '乙種樣子')],
    ['第一個字放大', ...words((t) => ({ css: '.tone::first-letter { font-size: 24px }', after: `<p class="document-caption tone">${t}</p>` }), '甲種樣子', '乙種樣子')],
    ['整列半透明', ...named((t) => ({ body: `${table(t).replace('<tr>', '<tr style="opacity: .4">')}${CARD}` }))],
    ['隔壁格是透明度樣本', ...named((t) => ({ name: t, cell: `<div style="opacity: .4">${say('停用')}</div>` }))],
    ['下一行是行高樣本', ...named((t) => ({ after: `<div>${say('樣本字', 'line-height: 28px')}${say(t)}</div>` }))],
  ]
  // 沒換的字、元件的樣子跟著位置或寬度變
  const BOX = '.box { container-type: inline-size } '
  const boxed = `<div class="box"><div>${say('圖說')}</div></div>${CARD}`
  const TIED = [
    ['整頁另外掛了濾鏡', { name: '短', css: '' }, { name: LONG, css: 'html { filter: grayscale(1) }' }],
    ['元件的漸層釘在畫面上', ...words((t) => ({ name: t, css: '.card { background: linear-gradient(90deg, #06c, #c00) fixed !important }' }), '短', LONG)],
    ['元件裡面(影子 DOM)的漸層釘在畫面上', ...words((t) => ({ name: t, cell: '<div data-own role="button" style="width: 80px"><template shadowrootmode="open"><i style="display: block; height: 24px; background: linear-gradient(90deg, #06c, #c00) fixed"></i></template></div>' }), '短', LONG)],
    ['滑桿鈕的底圖釘在畫面上(換色的點不到一成)', ...words((t) => ({ name: t, css: '.r { appearance: none; width: 100px; height: 28px; margin: 0; background: #dde } .r::-webkit-slider-thumb { appearance: none; width: 10px; height: 14px; border: 0; background: linear-gradient(90deg, #06c, #c00 400px) fixed }', cell: '<input type="range" data-own class="r" value="50">' }), '短', LONG)],
    ...(FRINGES ? [['格子變窄,元件的字才自成一層', ...pads(label('新增', '', `${FIX}${BOX}@container (max-width: 115px) { .box .card span { ${LAYER} } }`))]] : []),
    ['格子變窄,圖說換色', ...pads({ css: `${FIX}${BOX}@container (max-width: 115px) { .box p { color: #c00 !important } }`, cell: boxed })],
    ['圖說的字級跟著格寬', ...pads({ css: `${FIX}${BOX}.box p { font-size: 9cqw }`, cell: boxed })],
    ['格子變窄,圖說前面多一點', ...pads({ css: `${FIX}${BOX}@container (max-width: 115px) { .box p::before { content: '・' } }`, cell: boxed })],
    ['格子變窄,外層變半透明', ...pads({ css: `${FIX}${BOX}@container (max-width: 115px) { .box div { opacity: .5 } }`, cell: boxed })],
    ['格子的漸層底跟著內距拉長', ...pads({ css: 'td { background: linear-gradient(90deg, #fff, #9cf) }', cell: CARD })],
  ]
  // 同一句話,粗體、連結、程式碼罩到的字變了
  const SAME_WORDS = [
    ['粗體', (a, b) => `<b>${a}</b>${b}`, ['重要', '說明請看總覽'], ['重要說明', '請看總覽']],
    ['行內程式碼', (a, b, c) => `${a}<code class="document-code">${b}</code>${c}`, ['寫', 'size', ' sm 就好'], ['寫', 'size sm', ' 就好']],
    ['連結', (a, b, c) => `${a}<a class="document-link">${b}</a>${c}`, ['請看', '總覽', '頁的說明'], ['請看', '總覽頁', '的說明']],
    ['連結換到後面同一個詞', (a, b, c) => `${a}<a class="document-link">${b}</a>${c}`, ['請看', '總覽', ',再看總覽頁'], ['請看總覽,再看', '總覽', '頁']],
  ].map(([what, make, ...texts]) => [what, ...texts.map((text) => ({ css: '.document-code { background: #eee } .document-link { color: #06c }', cell: `${CARD}<div class="document-caption">${make(...text)}</div>` }))])
  const passed = []
  for (const [what, before, after] of [...BYSTANDERS, ...NAMES, ...TONES, ...TIED, ...SAME_WORDS]) {
    const { proven, reason, bytes } = await prove(before, after)
    if (BYSTANDERS.some(([name]) => name === what)) assert.doesNotMatch(reason ?? '', /:(自己指定了樣子的字換了|頁面自己排的一框裡只有字)/, `${what}:要由排版或看不看得清楚擋下,不是把字當成樣本`)
    assert.notDeepEqual(bytes, (await measure(before)).bytes, `${what}:圖要真的變了(不然這一題不是反例)`)
    if (/釘在畫面上/.test(what)) assert.match(reason ?? '', /換了位置/, `${what}:要認出是樣子跟著位置變,不是拍兩次差一點`)
    if (proven) passed.push(what)
  }
  assert.deepEqual(passed, [], '這幾題放行了:元件、說明字的樣子或示範的東西跟著變,不能自己換')
  // 圖形字可能是拿字當樣本,一個都不准變;只有字母、數字、一般標點可以換(不用開頁面)
  const glyph = (was, now) => swapEntry(...[was, now].map((text) => ({ docText: 1, sheet: { pads: [], own: [], words: [text] }, roots: [], outline: [] }))).reason?.includes('圖形字') ?? false
  const GLYPHS = [['1 主要', '1\uFE0F\u20E3 主要'], ['1\uFE0F\u20E3 主要', '2\uFE0F\u20E3 主要'], ['主要', '\u2139\uFE0F 主要'], ['主要', '\u203C\uFE0F 主要'], ['① 主要', '② 主要'], ['❶ 主要', '① 主要'], ['• 主要', '‣ 主要'], ['舊名稱', '舊\u0336名\u0336稱\u0336'], ['Primary', '\u{1D40F}rimary'], ['10²', '102'], ['→ 下一步', '⇒ 下一步'], ['★ 4', '☆ 4'], ['✓ 有', '✗ 有'], ['ＡＢ', 'AB']]
  assert.deepEqual(GLYPHS.filter(([was, now]) => !glyph(was, now)), [], '圖形字變了:不該放行')
  for (const [was, now] of [['主要', LONG], ['A → B', 'C → D'], ['① 甲', '① 乙'], ['「甲」、乙', '『甲』；乙'], ['size="sm"', 'size="md"']]) assert.equal(glyph(was, now), false, `${was} → ${now}:只換了字,不算圖形字`)
  // 放行的那一面也要守:表格外另有元件的頁、內距與說明字推著元件走,都證得出
  for (const [what, before, after] of [
    ['表格下面另有元件', ...pads({ after: `<div style="margin-top: 8px">${CARD}</div>` }, 8)],
    ['表格下面另有元件、字折行變高', ...words((t) => ({ css: '.document-label { max-width: 90px }', name: t, after: `<div style="margin-top: 8px">${CARD}</div>` }), '短', LONG)],
    ['元件自己的漸層跟著元件走', ...words((t) => ({ name: t, css: '.card { background: linear-gradient(90deg, #06c, #c00) !important }' }), '短', LONG)],
    ['影子落在沒換的標題上', ...pads({ before: `${SHADE}${say('標題')}` }, 8)],
    ['表格上面另有元件', ...pads({ before: `<div style="margin-bottom: 8px">${CARD}</div>` }, 8)],
    ['鈕裡有轉圈:它自成一層,藏起來時別處的字會從灰階柔邊換成彩色', ...pads({ css: '@keyframes spin { to { transform: rotate(1turn) } } .spin { display: inline-block; width: 10px; height: 10px; border: 2px solid #fff; border-right-color: #06c; border-radius: 50%; animation: spin 9s linear infinite paused }', cell: '<button class="card"><i class="spin"></i> 儲存中</button>', after: `<div style="position: relative">${say('儲存時鈕裡轉圈,放開之前不能再點')}</div>` }, 8)],
    ['表格的一列拆成範例檔自己的元件', ...pads({ body: `<table class="document-table"><tbody><tr data-row><td>xs</td><td>${CARD}</td></tr></tbody></table>` }, 8)],
    ['元件外面包了一層、那一層跟著格子變寬', ...pads({ css: FIX, cell: own('', CARD) }, 8)],
    ['兩張圖並排、圖說變長', ...words((t) => ({ after: flex('gap: 16px; margin-top: 8px', `<div>${CARD}${say(t)}</div>`, `<div>${CARD}${say('短')}</div>`) }))],
  ]) {
    const { proven, reason } = await prove(before, after)
    assert.equal(proven, true, `${what}:${reason}`)
  }
})
