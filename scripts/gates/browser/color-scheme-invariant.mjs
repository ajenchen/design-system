#!/usr/bin/env node
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「Chromium 先看會捲的那個元素自己的 `background-color` 亮不亮,不管它多透明」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#邊界案例 「`scrollbar-color` 一律是 `auto`,所以 Chrome / Edge 的捲軸配色**完全由 `color-scheme` 決定**。」
/**
 * `color-scheme` 必須跟著 theme 走(2026-09-12)
 *
 * user 截圖:dark mode 的 DataTable 右側捲軸是**亮色**的,跟 DS 的 token 對不上。
 *
 * 根因不在 token:`--scrollbar-track` / `--scrollbar-thumb` 一直都跟著 dark 翻
 * (實測 light `oklch(0 0 0 / 4%)` → dark `oklch(1 0 0 / 8%)`)。問題是**沒有人在用它們** ——
 * DataTable 走原生捲軸,`data-table.css` 的 `scrollbar-color` 一律是 `auto`
 * (不用 `::-webkit-scrollbar` 客製的理由見該檔:它會把 overlay 捲軸強制變成佔版面的捲軸)。
 * 於是捲軸長相完全由瀏覽器決定,而瀏覽器看的是 CSS 的 `color-scheme`。
 * 在這之前整個 DS 從沒宣告過 `color-scheme`,計算值是 `normal` → 永遠畫亮版。
 *
 * 這支閘驗兩件事:
 *   C1 根層與巢狀 theme 邊界的 `color-scheme` 計算值都等於該處的 theme
 *   C2 **瀏覽器真的照做**了 —— 放一個完全不吃我們樣式的原生控制項當觀測器,
 *      light 與 dark 下它的主要像素色必須不同。只驗 C1 等於相信宣告會生效,不是證據。
 *   C3 **捲軸沒有兩個 owner**(2026-09-14 加)。同一支捲軸的軌道與 V/H 交會方塊若一個走原生
 *      (`scrollbar-color` 是 `auto`)、另一個吃 DS token
 *      (`::-webkit-scrollbar-corner { background: var(--...) }`),兩者由不同的人畫,
 *      **結構上不可能同色**。錨:user 2026-09-14 回報右下角方塊跟軌道不同色;根因是
 *      2026-09-08 把軌道改回原生時,corner 那條 token 規則變成孤兒卻沒一起拿掉。
 *   C4 **自動隱藏的捲軸,滑塊跟著 theme**(2026-12-24)。macOS 預設就是這種捲軸(不佔版面、捲動時才浮出)。它的滑塊畫黑還是畫白,
 *      Chromium 先看**捲動元素自己的底色**:不是全透明就只比亮度(超過 0.5 = 淺底 → 黑滑塊),不算透明度、不看祖先、不看
 *      `background-image`;沒有底色才看 `color-scheme`(third_party/blink/renderer/core/scroll/scrollable_area.cc
 *      `ScrollableArea::RecalculateOverlayScrollbarColorScheme`,147 與 156 相同)。所以深色的 `--surface`(8% 白)塗在會捲的元素自己身上
 *      就是黑滑塊:Textarea 修前就是這樣(BL-896;user 2026-12-23「我看mac上的dark mode thumb 是白的，但你的成品是黑的」)。
 *      這段判斷每個平台共用,Linux 也畫得出來:開 `OverlayScrollbar`、拿掉 `--hide-scrollbars`。量的是真的像素:同一個捲動位置,
 *      滑塊在的時候與把它拿掉之後相減 —— 深色要比底亮、淺色要比底暗。目標:Textarea 編輯 / 唯讀 / 停用三態、DataTable 直橫兩條。
 *      每次都先量兩個普通的捲動元素當儀器對照(深色):沒有底色的必須亮、自己塗 8% 白的必須暗;有一個不是,就是這版瀏覽器的判法變了或
 *      畫不出這種捲軸 → 儀器失效(exit 2),不讀成通過。macOS 真機沒有在這裡量到。
 *
 * 對照組(`--selftest`):把 `color-scheme` 強制回 `normal`,C1/C2 都必須紅;把目標的底色塗回元素自己身上,C4 深色每一個都必須紅。把當年交會方塊自己上色的那一條放回讀進來的 data-table.css(不寫檔),C3 必須紅;認不出軌道是原生的,C3 會一直綠,也靠這一條抓到。
 *
 * 開 story(2026-09-25 起):lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 * Storybook 回報渲染完成(含 play)+ render-health + 字型,才開始切 theme 量。取代原本「networkidle + 固定睡 300ms」:
 * 舊寫法在 story 開不起來(chunk 缺檔 / 錯誤頁)時照樣量根層 color-scheme 並回綠 —— 量的是 Storybook 錯誤頁,不是 DS 頁面(M37)。
 * 現在開不起來 = 儀器失效:點名 story、附同源 404、exit 2;不是產品裁決,`--selftest` 下也不算「對照組如預期紅」。
 *
 *   node scripts/gates/browser/color-scheme-invariant.mjs [--build=<dir>] [--selftest]
 */
import { join, dirname } from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { closeBrowserBetweenRounds, launchBrowser, openStory, settleAfterInteraction, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')

/** C4 的目標:[名稱, 選擇器, 捲動軸]。`fill` = 先塞 30 行字,內容才捲得動。 */
const OVERLAY_TARGETS = [
  { story: 'design-system-components-textarea-設計規格--mode-matrix', fill: true, list: [
    ['Textarea 編輯', 'textarea[data-field-mode="edit"]', 'y'],
    ['Textarea 唯讀', 'textarea[data-field-mode="readonly"]', 'y'],
    ['Textarea 停用', 'textarea[data-field-mode="disabled"]', 'y'],
  ] },
  { story: 'design-system-components-datatable-展示--virtual-scroll', fill: false, list: [
    ['DataTable 直捲軸', '[data-datatable-vscroll-proxy]', 'y'],
    ['DataTable 橫捲軸', '[data-datatable-hscroll-proxy]', 'x'],
  ] },
]
/** 修前的寫法:底色塗在會捲的元素自己身上 */
const OVERLAY_BROKEN_CSS = 'textarea,[data-datatable-vscroll-proxy],[data-datatable-hscroll-proxy]{background-image:none!important;background-color:var(--surface)!important}'
/** 滑塊那一條的寬(CSS px)、算「畫了東西」的亮度差(0–255)、至少幾個點才算畫出滑塊、最多滾幾下、每下幾 px。
 *  亮度差取 3:底圖的漸層有 1 階抖色;淺色主題的灰底(245)上畫白滑塊只差 5 階 —— 那是要紅的錯,不能讀成「沒畫」 */
const THUMB_STRIP = 14, THUMB_DELTA = 3, THUMB_MIN_POINTS = 40, THUMB_TRIES = 10, THUMB_WHEEL = 8

/** C3 的對照組:交會方塊自己吃 token(2026-09-14 修前的寫法)。 */
const TOKEN_CORNER_CSS = '[data-datatable-hscroll]::-webkit-scrollbar-corner { background: var(--muted); }'

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
let fail = 0
/** 載體 story 開不起來(StoryRenderInstrumentError):儀器失效,結尾 exit 2 */
let instrumentFailure = null
/** C4 用的第二個瀏覽器 */
let overlayBrowser = null
const failed = []
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) { fail++; failed.push(name) } }

const luminance = (data, i) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
/**
 * C4 的量法:滾一下讓滑塊浮出 → 截捲軸那一條;同一個捲動位置把捲軸拿掉再截一次,兩張相減 = 滑塊。
 * 指標不能壓在滑塊上(滑過的滑塊換另一組顏色,淺色主題的那一顆在深底上反而比底亮):捲軸元素把指標放在尾端,每次只滾一點,滑塊到不了那裡。
 * 連續兩輪同一個結果才算數:捲軸剛長出來的第一格可能還是換色前的樣子,DataTable 的代理捲軸第一下由程式帶、第二下起才是使用者自己捲。
 * 量不到(捲不動、捲軸佔版面、看不到滑塊)丟 StoryRenderInstrumentError,不回傳「沒問題」。
 * @returns {Promise<{ lighter: boolean, base: number, thumb: number }>}
 */
async function measureOverlayThumb(page, selector, axis, name) {
  const broken = (reason) => new StoryRenderInstrumentError({ storyId: name, kind: 'no-measurement', reason })
  const el = page.locator(selector).first()
  await el.waitFor({ state: 'attached' })
  await el.scrollIntoViewIfNeeded()
  const geo = await el.evaluate((e, a) => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), num = (v) => parseFloat(v) || 0
    return {
      left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height,
      overflow: a === 'y' ? e.scrollHeight - e.clientHeight : e.scrollWidth - e.clientWidth,
      thickness: a === 'y'
        ? e.offsetWidth - e.clientWidth - num(s.borderLeftWidth) - num(s.borderRightWidth)
        : e.offsetHeight - e.clientHeight - num(s.borderTopWidth) - num(s.borderBottomWidth),
    }
  }, axis)
  if (!(geo.overflow > THUMB_TRIES * THUMB_WHEEL)) throw broken(`只多出 ${geo.overflow}px 可捲,滑塊會到得了指標那一端,量不準`)
  if (geo.thickness > 0) throw broken(`捲軸佔 ${geo.thickness}px 版面,不是自動隱藏的那一種`)
  const clip = axis === 'y'
    ? { x: geo.right - THUMB_STRIP, y: geo.top + 4, width: THUMB_STRIP - 1, height: geo.height - 8 }
    : { x: geo.left + 4, y: geo.bottom - THUMB_STRIP, width: geo.width - 8, height: THUMB_STRIP - 1 }
  const shoot = async () => PNG.sync.read(await page.screenshot({ clip }))
  await page.mouse.move(axis === 'y' ? geo.left + geo.width / 2 : geo.right - 6, axis === 'y' ? geo.bottom - 6 : geo.top + geo.height / 2)
  let last = null
  for (let attempt = 0; attempt < THUMB_TRIES; attempt++) {
    await page.mouse.wheel(axis === 'x' ? THUMB_WHEEL : 0, axis === 'y' ? THUMB_WHEEL : 0)
    await settleAfterInteraction(page, { frames: 4 })
    const shown = await shoot()
    await el.evaluate((e) => { e.style.setProperty('scrollbar-width', 'none', 'important') })
    const bare = await shoot(), again = await shoot()
    await el.evaluate((e) => { e.style.removeProperty('scrollbar-width') })
    if (Buffer.compare(bare.data, again.data) !== 0) { last = null; continue } // 底下的內容還在變,這一輪不算
    const changed = []
    for (let i = 0; i < bare.data.length; i += 4) {
      const base = luminance(bare.data, i), thumb = luminance(shown.data, i)
      if (Math.abs(thumb - base) > THUMB_DELTA) changed.push({ base, thumb })
    }
    if (changed.length < THUMB_MIN_POINTS) { last = null; continue }
    // 中位數:滑塊底下有字的那幾點不代表它的顏色
    const { base, thumb } = changed.sort((a, b) => (a.thumb - a.base) - (b.thumb - b.base))[changed.length >> 1]
    const now = { lighter: thumb > base, base: Math.round(base), thumb: Math.round(thumb) }
    if (last && last.lighter === now.lighter) return now
    last = now
  }
  throw broken(`滾了 ${THUMB_TRIES} 下,沒有連續兩輪看到同一種滑塊`)
}

try {
  const page = await browser.newPage({ viewport: { width: 600, height: 400 }, deviceScaleFactor: 2 })
  await installPendingTimerLedger(page, { currentDocument: true })
  const index = JSON.parse(await (await fetch(`${server.origin}/index.json`)).text())
  const anyStory = Object.entries(index.entries).find(([, e]) => e.type === 'story')?.[0]
  if (!anyStory) throw new StoryRenderInstrumentError({ storyId: '(index.json)', kind: 'no-preview', reason: '建置的 index.json 裡沒有任何 story' })
  // 載體 story 只是讓 DS 樣式載進頁面;要保證的是「這一頁是渲染完成的 DS story」,不是「網路閒了 300ms」
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(anyStory)}&viewMode=story`, { notFound: server.notFound })
  if (SELFTEST) await page.addStyleTag({ content: ':root,[data-theme]{color-scheme:normal !important}' }).catch(() => {})

  // 觀測器:`all: revert` 讓它退回瀏覽器原生外觀,完全不吃 DS 樣式
  await page.evaluate(() => {
    const d = document.createElement('div')
    d.id = 'native-probe'
    d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999'
    d.innerHTML = '<input type="checkbox" style="all:revert;width:20px;height:20px;margin:0"><progress value="0.4" style="all:revert;display:block;width:60px"></progress>'
    document.body.appendChild(d)
  })

  const dominant = async () => {
    // 只取核取方塊那一塊:整個觀測框最多的顏色是頁面底色,color-scheme 沒生效也會兩個 theme 不同(2026-12-24 前就是這樣量,對照組下 C2 從沒紅過)
    const box = await page.locator('#native-probe input').boundingBox()
    const png = PNG.sync.read(await page.screenshot({ clip: box }))
    const hist = new Map()
    for (let i = 0; i < png.data.length; i += 4) {
      const k = `${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`
      hist.set(k, (hist.get(k) ?? 0) + 1)
    }
    return [...hist.entries()].sort((a, b) => b[1] - a[1])[0][0]
  }

  const seen = {}
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    // 等切 theme 之後觀測框背後 story 內容的 transition-colors 走完再截圖(頁面早已渲染完成,等的是顏色過渡,別截到中間值)
    await untilSettled(page)
    const cs = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
    ck(`C1 ${theme}:根層 color-scheme = ${theme}`, cs === theme, `實際 ${cs}`)
    seen[theme] = await dominant()
  }
  ck('C2 原生控制項在兩個 theme 下真的長不一樣(瀏覽器確實照 color-scheme 畫)',
     seen.light !== seen.dark, `light 主色 ${seen.light} / dark 主色 ${seen.dark}`)

  // 巢狀 theme 邊界(tooltip / portal 內 data-theme="dark")也要翻
  const nested = await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'light')
    const n = document.createElement('div')
    n.setAttribute('data-theme', 'dark'); n.id = 'nested'
    document.body.appendChild(n)
    return getComputedStyle(n).colorScheme
  })
  ck('C1b 巢狀 [data-theme="dark"] 邊界內也翻成 dark', nested === 'dark', `實際 ${nested}`)

  // C3:靜態源碼檢查 —— macOS 是浮動捲軸,量不到原生軌道像素,所以這條驗「有沒有混合擁有」
  // 而不是驗顏色相等(驗不到的東西不要假裝驗到)。
  const css = readFileSync(join(REPO, 'packages/design-system/src/components/DataTable/data-table.css'), 'utf8')
  // 對照組:把 2026-09-14 修掉的那條錯放回去(只有 C3 讀這份字串,不影響別條)
  const code = maskComments(SELFTEST ? `${css}\n${TOKEN_CORNER_CSS}` : css, { kind: 'css' }) // 先剝註解,否則被說明文字騙走
  const nativeTrack = [...code.matchAll(/scrollbar-color\s*:\s*([^;}]+)/g)].every((m) => m[1].trim() === 'auto') // 沒寫也是 auto
  const tokenCorner = /::-webkit-scrollbar-corner\s*\{[^}]*var\(--/.test(code)
  ck('C3 捲軸軌道與交會方塊不得一個原生一個吃 token(混合擁有 = 必然不同色)',
     !(nativeTrack && tokenCorner),
     nativeTrack && tokenCorner ? '軌道是 auto(原生),但 ::-webkit-scrollbar-corner 仍指定 var(--…)' : `軌道原生=${nativeTrack} / 交會方塊吃 token=${tokenCorner}`)

  // C4:另開一個會畫自動隱藏捲軸的瀏覽器(同一個瀏覽器程序裡切不過去)
  overlayBrowser = await launchBrowser({ args: ['--enable-features=OverlayScrollbar'], ignoreDefaultArgs: ['--hide-scrollbars'] })
  const overlayPage = await overlayBrowser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 })
  // 儀器對照:同一塊內容,只差捲動元素自己有沒有塗底色
  await overlayPage.setContent('<style>:root{color-scheme:dark}body{margin:0;background:#1c1c1e}.s{width:200px;height:100px;margin:12px;overflow:auto}p{height:600px;margin:0}</style><div class="s" id="plain"><p></p></div><div class="s" id="tinted" style="background-color:rgb(255 255 255 / .08)"><p></p></div>')
  const plain = await measureOverlayThumb(overlayPage, '#plain', 'y', '儀器對照:沒有底色'), tinted = await measureOverlayThumb(overlayPage, '#tinted', 'y', '儀器對照:自己塗 8% 白')
  if (!plain.lighter || tinted.lighter) throw new StoryRenderInstrumentError({ storyId: '儀器對照', kind: 'no-measurement', reason: `深色下沒有底色的滑塊應該亮(實際 ${plain.lighter ? '亮' : '暗'})、自己塗 8% 白的應該暗(實際 ${tinted.lighter ? '亮' : '暗'})—— 這版瀏覽器的判法變了,C4 的依據要重查` })
  // 對照組的樣式在範例畫出來之前就掛上 = 真的寫錯時的樣子,不是畫好之後才換
  if (SELFTEST) await overlayPage.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s) }) }, OVERLAY_BROKEN_CSS)
  for (const theme of ['light', 'dark']) for (const { story, fill, list } of OVERLAY_TARGETS) {
    await openStory(overlayPage, `${server.origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story&globals=${encodeURIComponent(`theme:${theme}`)}`, { waitFor: list[0][1], notFound: server.notFound })
    if (fill) await overlayPage.evaluate(() => { for (const e of document.querySelectorAll('textarea')) e.value = Array.from({ length: 30 }, (_, i) => `第 ${i + 1} 行`).join('\n') })
    for (const [name, selector, axis] of list) {
      const seenThumb = await measureOverlayThumb(overlayPage, selector, axis, `${name}(${theme})`)
      ck(`C4 ${theme}:${name}的自動隱藏捲軸,滑塊比底${theme === 'dark' ? '亮' : '暗'}`, seenThumb.lighter === (theme === 'dark'), `底 ${seenThumb.base} / 滑塊 ${seenThumb.thumb}`)
    }
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  instrumentFailure = error
} finally {
  await closeBrowserBetweenRounds(browser)
  await closeBrowserBetweenRounds(overlayBrowser)
  await server.stop()
}
if (instrumentFailure) {
  // 沒量到 ≠ 沒問題:載體 story 開不起來是儀器失效(exit 2),不是產品裁決,也絕不算通過(selftest 亦同)
  console.error(`✗ ${instrumentFailure.message}`)
  if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', '))
  console.error('✗ color-scheme-invariant:儀器失效 —— 有一段沒量到,上面印的也不算通過')
  process.exit(2)
}

if (SELFTEST) {
  // 逐條點名,不只看「有沒有紅」:少紅一條就是這支量不到那一條
  const expected = ['C1 light', 'C1 dark', 'C1b', 'C2', 'C3', ...OVERLAY_TARGETS.flatMap(({ list }) => list.map(([name]) => `C4 dark:${name}`))]
  const missed = expected.filter((name) => !failed.some((got) => got.startsWith(name)))
  if (missed.length) { console.log(`\n✗ 對照組:弄壞之後這幾條沒有紅 —— ${missed.join('、')}`); process.exit(1) }
  console.log(`\n✓ 對照組:弄壞之後 ${expected.length} 條都如預期紅(儀器有效)`)
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ color-scheme 跟著 theme 走,且瀏覽器確實照做')
process.exit(fail ? 1 : 0)
