#!/usr/bin/env node
/**
 * pagination-narrow-ladder-invariant — Pagination 窄容器階梯的機械驗證(pagination.spec.md「窄容器階梯」)。
 *
 * 載入 storybook-static 的「容器變窄時先收什麼」story —— 它把同一份分頁列放進五個固定寬度的容器,
 * 所以每一份都在**掛載時**由 layout effect 收斂到自己的階,不依賴 ResizeObserver
 * (背景分頁不送 RO callback,靠 RO 的驗證在很多環境會是空轉)。
 *
 * 判定:
 *   P1 資訊文字永遠不超過一行(2026-09-04 user:「希望 rwd 可以讓資訊文字幾乎完全不會超過一行」)。
 *      量的是 `rect.height / lineHeight`,不是「有沒有 nowrap class」—— class 存在不等於沒換行。
 *   P2 階梯單調:容器由寬到窄,四個特徵(每頁筆數 / 格位數 / 資訊文字 / 是否橫捲)只能往「更省」的
 *      方向走,不得回頭。回頭 = 門檻算錯或量測抖動。
 *   P3 瀏覽模式不變:**每一階都必須還是數字頁碼**(至少一顆數字鈕 + 上下頁鈕),
 *      不得在任何寬度退化成純上下頁或 `n / N` 文字 —— 那是 2026-07-05 拍板排除的另一種導覽模式。
 *   P4 階梯真的有動:五個容器至少要走過 3 個不同的階,否則這條閘是空轉
 *      (全部同一階時 P1/P2/P3 恆真,測不到東西)。
 *   P5 收斂不抖:同一份量兩次(中間隔一個 rAF)結果必須相同 —— 抓「量測 → setState → 再量 → 又改」的來回跳。
 *   P6 每頁筆數選單依內容寬、不截字(pagination.spec.md「完整形態」,2026-12-20 BL-751):「換成其他語言」story 的英 / 德 / 日三份
 *      與「容器變窄時先收什麼」裡還帶每頁筆數選單的那幾份(預設字「N 筆/頁」),觸發鈕裡會裁字的元素(overflow 不是 visible)
 *      `scrollWidth` 都不得大於 `clientWidth`、觸發鈕本身也不得溢出 —— 量的是字被裁掉沒有,不是「有沒有 hug class」。
 *      量不到(換字那一份不到 3 個選單、或某個選單裡沒有會裁字的元素)= 這格沒有能力看到截字,紅並寫明是量不到。
 *      修前寫死 `w-28`(7rem = 112px):英文「20 per page」、德文「20 Einträge pro Seite」、日文「20 件 / ページ」被省略號吃掉。
 *
 *   P7 一開始 0 筆、資料到了才出現的分頁列,容器後來變窄照樣降階(「量的是容器不是視窗」)。0 筆時不畫 nav,量測器要在 nav 出現時才掛。
 *      Storybook 沒有這個先後,改用 DS 原始碼現場打包(scripts/lib/ds-source-harness.mjs);同一頁另放一份一開始就有資料的當對照,兩份在每個寬度要一樣。
 *
 *   P8 內容變短要放回來、翻頁不換階(「門檻不寫死」):總筆數變少、每頁筆數變大、換成較短的字之後,同一個寬度的那一列要跟一開始就短的那份一樣;
 *      反過來,只翻頁(每一頁的寬本來就差一點)不換階,下一頁鈕才不會在指標底下移走。同 P7 用原始碼現場打包;容器寬由兩份的自然寬現算,不寫死。
 *   P10 外層換密度再換回來:整頁直接改屬性、外層區塊由 React 重畫改,三種密度屬性,111 種寬,每次換完都要跟在那個密度下重新掛上的一樣;
 *      換的那 12 個影格裡同一份不來回跳。
 *   P11 翻過頁之後,外層把密度屬性寫回同一個值:不換階(下一頁鈕不會在指標底下移走)。
 *   P13 畫好之後才換密度、只有間距變(BL-1316):變大、變小都要跟一開始就用這個間距的那份一樣。
 *   P14 焦點停在會被收掉的那一顆(每頁筆數選單、頭尾與鄰近頁碼):縮窄容器、換成寬鬆密度之後,焦點交給還在的下一顆、沒有才上一顆,不掉到 body(BL-1331)。
 *      整列每一顆各停一次;還在的那幾顆焦點留在原處。
 *   P15 整塊藏起來(切到別的分頁)再切回來:畫出來的第一格就要對,不先用別的階畫一格。一開始就藏著、藏著時換筆數 / 密度 / 語言 / 翻頁也一樣;翻過頁之後藏起來再切回來,不趁機換階。
 *      直接改外層的 display、不經 React 重畫;第一格在分頁列的尺寸通知之後、繪製之前讀。
 *   P16 產品從外面換頁、筆數變少,握著焦點的頁碼不見了:焦點交給目前頁,不掉到 body。使用者自己點頁碼、按上一頁 / 下一頁:焦點留在按的那一顆;焦點在外面或已經離開:不搶(BL-1352)。
 *   P17 同一件事(P15)在捲動箭頭 / 選單鈕(Tabs、ChipGroup)、輪播圓點與月曆的「+N」上:切走再切回、一開始就藏著,畫出來的第一格就對;藏著的期間不重畫。
 *   P21 沒有尺寸通知的環境(產品的單元測試:`ResizeObserver` / `IntersectionObserver` / `matchMedia` / `document.fonts` 都沒有):掛得上、重畫、拆掉都不丟錯。
 *      值由別人畫的欄位(下拉、人員、唯讀的日期區間)停上去才開始看尺寸,另外停上去各量一次。
 *      cmdk(打開的下拉)、Radix 的滑桿、輪播套件自己沒有就會丟,不在這一條裡。
 *   P22 露幾個照規格寫的數:分頁列由寬到窄依序只有 7 格、5 格、去掉頭尾這三種(「窄容器階梯」表);麵包屑 4 層以內全露,超過就只留第一層、⋯、目前位置,
 *      `items`、手寫子項、每一層用 Fragment 包三種寫法都一樣,跟容器多寬無關(breadcrumb.spec.md「自動折疊」)。
 *   P23 分頁列跟別的東西排在一起(標題、另一列分頁)、或自己的寬跟著內容走(靠右、置中、直排、格線、外層依內容寬),完整與只有頁碼都一樣:
 *      放不下就照階梯收、不凸出外層(可用寬比收到底的寬還窄時不算);標題照規格寫(撐開、有下限)時先縮到下限;分頁列自己沒重畫、只有旁邊變了(多一顆鈕、標題下限變大、間距變大、標題拿掉)也不凸出;頁碼站在原本那一邊;一格一格拖窄再拖寬,每一種寬都跟在那個寬重新打開的一樣;
 *      藏著再打開、拖寬拖窄都不往頁面丟「ResizeObserver loop」錯誤(聽頁面的 `error` 事件):那個錯誤會被產品的錯誤回報當成當機收進去。
 *
 *   P24 打開時整條只畫一次(寬放得下、不用收的那一列):把 nav 存成 state 的話,掛上那一刻每一條都會再畫一次。
 *   P25 同一次掛上好幾列、一開始就放不下:掛上那一刻(畫面還沒畫)每一列都收好了,外層在自己的 layout effect 裡讀到的就是定案的樣子。
 * --selftest 另把 P7 的量測器改回只在掛載時掛一次(修前),必紅;P8 兩個對照:內容換了不清舊的寬(修前)、翻頁也算換內容,各紅自己那一半;P10 的對照:換密度不清舊的寬(修前);P11 的對照:每次寫都清;P13 的對照:只換間距不重量(修前);P14 的對照:收掉之後不交出焦點(修前);P15 的對照:藏著也量(修前)、切回來晚一格才收;P16 的對照:從外面換頁不交出焦點(修前)、焦點已經離開還是搶回來;P17 八個對照:四個檔各拿掉「藏著不量」與「當場重畫」;P23 的對照見 PLACE_MUTANTS,各紅自己那幾種。
 *            P1 的對照:資訊文字壓到必然換行;P6 的對照:把選單寬蓋回修前的 7rem(`w-28` 的值)。
 * --selftest 先把現況整份量一遍,再逐一弄壞(`--with-selftest` 同義:現況與對照組同一趟,不必另跑一次不帶參數的)。
 *
 * 沙箱起不了 Chromium → SKIPPED-ENV(exit 0),請在可開瀏覽器的環境(CI)補驗。
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**量的是容器不是視窗。**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「外層換了密度也清掉重量:先前的寬是照舊密度量的」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**焦點停在被收掉的那一顆上**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**產品從外面換頁(或筆數變少),握著焦點的頁碼不見了**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#完整形態 「- **每頁筆數選單依內容寬**(2026-12-20 BL-751):寬度軸 = `width="hug"`(`../Field/field-controls.spec.md`「寬度軸」),觸發鈕寬 = 目前那一項的字 + 箭頭 + 內距,經下方「換字」換成英 / 德 / 日等較長的字也不截斷、不出省略號;修前寫死 112px(`w-28`),長字被省略號吃掉。」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「| 2 | 格位 7 → 5(`sibling` 1 → 0) |」
 * @implements packages/design-system/src/components/Breadcrumb/breadcrumb.spec.md#Single-line + Overflow / 長路徑處理(2026-05-10 升級) 「用 `items` 或手寫子項都一樣」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#邊界案例 「| 先 0 筆、資料到了才出現 | 照「窄容器階梯」量容器:出現那一刻開始量,之後容器變窄變寬照樣換階,跟一開始就有資料的相同 |」
 */
import { lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowser, launchBrowserOrSkip, requireStorybookBuild } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 兩個旗標同一趟:現況照原樣全量,再一個一個弄壞(現況紅、弄壞的沒紅,都不算過) */
const SELFTEST = process.argv.includes('--selftest') || process.argv.includes('--with-selftest')
const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../..')
// `--static-dir <目錄>`:改量另一份 Storybook 建置(預設 ./storybook-static;對照組用刪掉 story 檔的副本)
const staticDirArg = process.argv.find((a) => a.startsWith('--static-dir='))?.slice('--static-dir='.length)
  ?? (process.argv.includes('--static-dir') ? process.argv[process.argv.indexOf('--static-dir') + 1] : null)
const STATIC = resolve(staticDirArg ?? join(ROOT, 'storybook-static'))
const STORY_ID = 'design-system-components-pagination-設計規格--narrow-ladder'
// P6 的換字範例(英 / 德 / 日三份產品字表,每份都帶每頁筆數選單)
const LOCALIZED_STORY_ID = 'design-system-components-pagination-展示--localized-page-size'
// P6 對照組 = 修前的寫死寬 `w-28`(Tailwind 的 7rem);選單根 = 分頁列裡第一個帶 data-field-mode 的欄位外框
const SELFTEST_FIXED_WIDTH_CSS = 'nav [data-field-mode] { width: 7rem !important; }'

/**
 * 量每個分頁列的每頁筆數選單有沒有裁字(在頁面裡跑)。回傳每一份 { sizer, clippers, clipped: [{ text, scroll, client }], overflow }:
 * clippers = 選單裡 overflow 不是 visible 的元素數(= 這一份有沒有能力看到截字);clipped = 內容比可見寬多的那幾個。
 */
const measureSizers = (page, navSelector) => page.evaluate((sel) => {
  return [...document.querySelectorAll(sel)].map((nav) => {
    const root = nav.querySelector('[data-field-mode]')
    if (!root) return { sizer: false, clippers: 0, clipped: [], overflow: 0 }
    const els = [root, ...root.querySelectorAll('*')]
    const clippers = els.filter((el) => getComputedStyle(el).overflowX !== 'visible')
    const clipped = clippers
      .filter((el) => el.scrollWidth > el.clientWidth + 0.5)
      .map((el) => ({ text: (el.textContent || '').trim().slice(0, 40), scroll: el.scrollWidth, client: el.clientWidth }))
    const r = root.getBoundingClientRect()
    const navR = nav.getBoundingClientRect()
    return { sizer: true, label: (root.textContent || '').trim().slice(0, 40), clippers: clippers.length, clipped, overflow: +Math.max(0, r.right - navR.right).toFixed(1) }
  })
}, navSelector)
// P7:兩份分頁列放在同一個寬度的容器裡,late 先 0 筆、之後才有資料
const LATE_DATA_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
function App() {
  const [total, setTotal] = React.useState(0)
  window.__setTotal = setTotal
  const [many, setMany] = React.useState(0)
  // P25:掛上之後馬上讀,不等下一格
  window.__mountMany = (n) => { flushSync(() => setMany(n)); return [...document.querySelectorAll('[data-many] nav')].map((nav) => nav.scrollWidth - nav.clientWidth) }
  const [labels] = React.useState(() => ({ pageSizeOption: (n) => { window.__drawn = (window.__drawn ?? 0) + 1; return n + ' 筆/頁' } }))
  const bar = (id, count) => <div id={id} style={{ width: 900 }}><Pagination labels={id === 'always' ? labels : undefined} total={count} page={5} pageSize={20} onPageChange={() => {}} onPageSizeChange={() => {}} pageSizeOptions={[20, 50]} /></div>
  return <main id="ready" style={{ minHeight: 1 }}>{bar('late', total)}{bar('always', 400)}
    {Array.from({ length: many }, (_, i) => <div key={i} data-many="" style={{ width: 300 }}><Pagination total={400} page={5} pageSize={20} onPageChange={() => {}} onPageSizeChange={() => {}} pageSizeOptions={[20, 50]} /></div>)}</main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
const P7_WIDTHS = [900, 420, 300]
/** P25:同一次掛上幾列。前面原有的那兩列也在同一次重畫,由最前面那一列替大家量,新掛的都還沒接上 */
const P25_ROWS = 3
/** 回傳每個寬度 { width, late, always };late / always = 每個子元素的寬 + 有沒有超出容器。`drawn` = always 那一份打開時、與外層再畫一次時各問了幾次字(問的次數 = 畫的次數)。`mounted` = 同一次掛上的每一列,掛上那一刻超出容器幾 px */
async function measureLateData(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: LATE_DATA_HARNESS, harnessName: 'pagination-late-data-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [LATE_DATA_HARNESS] }) })
    if (await page.locator('#late nav').count()) throw new InstrumentError('0 筆時不該有分頁列')
    const drawn = [await page.evaluate(() => window.__drawn)]
    await page.evaluate(() => window.__setTotal(400))
    await page.waitForSelector('#late nav')
    drawn.push(await page.evaluate(() => window.__drawn) - drawn[0])
    if (!drawn.every((n) => n > 0)) throw new InstrumentError(`P24:字沒有被問到(${drawn.join(' / ')})—— 量不到畫了幾次`)
    const rows = []
    for (const width of P7_WIDTHS) {
      // 直接改 DOM 的寬:經 React 改會讓分頁列重繪、順便重量,就量不到「只有容器變寬窄」
      await page.evaluate((w) => { for (const id of ['late', 'always']) document.getElementById(id).style.width = `${w}px` }, width)
      // 降一階 = 一次 ResizeObserver + 一次重繪;最多五階,等 12 個影格
      await page.evaluate(() => new Promise((done) => { let n = 12; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() }))
      rows.push(await page.evaluate((w) => {
        const read = (id) => {
          const nav = document.querySelector('#' + id + ' nav')
          return { kids: [...nav.children].map((k) => Math.round(k.getBoundingClientRect().width)), overflow: nav.scrollWidth > nav.clientWidth + 0.5 }
        }
        return { width: w, late: read('late'), always: read('always') }
      }, width))
    }
    const mounted = await page.evaluate((n) => window.__mountMany(n), P25_ROWS)
    if (mounted.length !== P25_ROWS) throw new InstrumentError(`P25:應掛上 ${P25_ROWS} 列,實得 ${mounted.length}`)
    return { rows, drawn, mounted }
  } finally { dispose() }
}
/** 量測器只在第一次掛載時掛一次(BL-1311 前:ref 換了元素不會重跑 effect) */
const refObjectMutant = (src) => replaceOnce(src, /\[navRef, shown, measure\]/, '[navRef, measure]')
/** 別列替它量的那一刻 nav 還沒接上,就當成量過了 */
const MANY_SKIPPED_MUTANT = (src) => replaceOnce(src, /if \(!nav\) fresh\.add\(measure\)/, '')
/** nav 存成 state:掛上那一刻整條再畫一次(修前) */
const OPEN_TWICE_MUTANT = (src) => replaceOnce(src, /useComposedRefs<HTMLElement>\(navRef, ref\)/, 'useComposedRefs<HTMLElement>(navRef, React.useState<HTMLElement | null>(null)[1], ref)')
const p7Problems = (rows) => {
  if (new Set(rows.map((r) => JSON.stringify(r.always))).size < rows.length) throw new InstrumentError('對照的分頁列在這幾個寬度沒有換階 —— 量不到')
  return rows.filter((r) => JSON.stringify(r.late) !== JSON.stringify(r.always))
}
// P8:long 先用長內容、再換成跟 short 一樣的短內容;turn 只翻頁
const CONTENT_CHANGE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
// 換字每次重繪都是新函式(產品常見寫法):不能因此每次翻頁都當成換了內容
const words = (sizer) => ({ range: (a, b, n) => a + '-' + b + ' / ' + n, pageSizeOption: (n) => n + sizer })
const SHORT = { total: 90, pageSize: 20, page: 1, sizer: ' 筆' }
const LONG = {
  '總筆數變少': { ...SHORT, total: 100000 },
  '每頁筆數變大': { ...SHORT, total: 2000, pageSize: 20, short: { ...SHORT, total: 2000, pageSize: 500 } },
  '換成較短的字': { ...SHORT, sizer: ' Einträge pro Seite' },
}
const LAST = 100000 / 20
function Bar({ id, c }) {
  return <div id={id} style={{ width: 2000 }}><Pagination showTotal total={c.total} pageSize={c.pageSize} page={c.page} pageSizeOptions={c.plain ? undefined : [20, 500]} labels={words(c.sizer)} onPageChange={() => {}} onPageSizeChange={() => {}} /></div>
}
function App() {
  const [scene, setScene] = React.useState(null)
  window.__set = setScene
  if (!scene) return <main id="ready" style={{ minHeight: 1 }} />
  const { name, changed } = scene
  if (name === 'turn') return <main><Bar id="long" c={{ ...LONG['總筆數變少'], page: changed ? 1 : LAST / 2 }} /><Bar id="short" c={LONG['總筆數變少']} /></main>
  if (name === 'plain') return <main><Bar id="long" c={{ ...SHORT, total: 2000, plain: true }} /><Bar id="short" c={{ ...SHORT, plain: true }} /></main>
  const { short = SHORT, ...long } = LONG[name]
  return <main key={name}><Bar id="long" c={changed ? short : long} /><Bar id="short" c={short} /></main>
}
window.__scenes = Object.keys(LONG)
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
/** 回傳 { shrink: [{ name, width, after, want }], turn: { width, before, after, fits } };每一份 = 子元素的寬 */
async function measureContentChange(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: CONTENT_CHANGE_HARNESS, harnessName: 'pagination-content-change-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  // 換一階 = 一次重繪(ResizeObserver 或 layout effect);最多五階,等 12 個影格
  const settle = () => page.evaluate(() => new Promise((done) => { let n = 12; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() }))
  const set = async (scene) => { await page.evaluate((s) => window.__set(s), scene); await page.waitForSelector('#short nav'); await settle() }
  const read = (id) => page.evaluate((i) => [...document.querySelector('#' + i + ' nav').children].map((k) => Math.round(k.getBoundingClientRect().width)), id)
  const natural = (id) => page.evaluate((i) => {
    const nav = document.querySelector('#' + i + ' nav')
    return [...nav.children].reduce((sum, k) => sum + k.getBoundingClientRect().width, 0) + parseFloat(getComputedStyle(nav).columnGap || '0') * (nav.children.length - 1)
  }, id)
  const setWidth = async (width) => { await page.evaluate((w) => { for (const id of ['long', 'short']) document.getElementById(id).style.width = `${w}px` }, width); await settle() }
  /** 長的放不下完整形態、短的放得下的那個寬 */
  const between = async (what) => {
    const [long, short] = [await natural('long'), await natural('short')]
    if (!(long > short + 8)) throw new InstrumentError(`P8「${what}」:長內容(${long.toFixed(1)}px)沒有比短內容(${short.toFixed(1)}px)寬 —— 量不到`)
    return Math.round((long + short) / 2)
  }
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [CONTENT_CHANGE_HARNESS] }) })
    const shrink = []
    for (const name of await page.evaluate(() => window.__scenes)) {
      await set({ name })
      const width = await between(name)
      const full = await read('long')
      await setWidth(width)
      if (JSON.stringify(await read('long')) === JSON.stringify(full)) throw new InstrumentError(`P8「${name}」:容器 ${width}px 時長內容沒有收 —— 量不到放回來`)
      await set({ name, changed: true })
      shrink.push({ name, width, after: await read('long'), want: await read('short') })
    }
    // P13:只換間距。容器剛好放得下標準間距;寬鬆間距多幾 px 就放不下
    const spaced = []
    const tier = async (value) => { await page.evaluate((v) => document.documentElement.setAttribute('data-layout-space', v), value); await settle() }
    // 沒有每頁筆數選單的也要:有選單時那一塊自己也跟著間距變寬,量得到;沒有時只有兩塊中間那一道變
    for (const [from, to, name] of [['md', 'lg', 'plain'], ['lg', 'md', 'plain'], ['md', 'lg', '換成較短的字'], ['lg', 'md', '換成較短的字']]) {
      const mount = async (value) => { await page.evaluate(() => window.__set(null)); await tier(value); await set({ name, changed: true }) }
      await mount('md')
      const spaceWidth = Math.ceil(await natural('long')) + 1
      const drawn = async (value) => { await page.evaluate(() => window.__set(null)); await mount(value); await setWidth(spaceWidth); return read('long') }
      const want = await drawn(to), before = await drawn(from)
      await tier(to)
      spaced.push({ from, to, width: spaceWidth, before, after: await read('long'), want })
    }
    await page.evaluate(() => document.documentElement.removeAttribute('data-layout-space'))
    await set({ name: 'turn' })
    const width = await between('翻頁')
    await setWidth(width)
    const before = (await read('long')).length + ' 塊、' + (await page.evaluate(() => document.querySelectorAll('#long nav [data-field-mode]').length)) + ' 個選單'
    await set({ name: 'turn', changed: true })
    const after = (await read('long')).length + ' 塊、' + (await page.evaluate(() => document.querySelectorAll('#long nav [data-field-mode]').length)) + ' 個選單'
    // P11:翻過頁之後,外層補寫一個同樣的密度、再寫回同一個值
    const rewritten = []
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => document.documentElement.setAttribute('data-density', 'md')); await settle()
      rewritten.push((await read('long')).length + ' 塊、' + (await page.evaluate(() => document.querySelectorAll('#long nav [data-field-mode]').length)) + ' 個選單')
    }
    await page.evaluate(() => document.documentElement.removeAttribute('data-density'))
    const fits = await page.evaluate(() => document.querySelectorAll('#short nav [data-field-mode]').length) === 1
    if (!fits || !before.includes('0 個選單')) throw new InstrumentError(`P8「翻頁」:容器 ${width}px 時第一頁放得下完整形態 = ${fits}、中間頁 = ${before} —— 量不到翻頁會不會換階`)
    return { shrink, spaced, turn: { width, before, after, rewritten } }
  } finally { dispose() }
}
const p11Problem = ({ turn }) => (turn.rewritten.every((v) => v === turn.after) ? '' : `容器 ${turn.width}:${[turn.after, ...turn.rewritten].join(' → ')}`)
// 每次寫都清(沒有看排版條件有沒有變)
const REWRITE_MUTANT = (src) => replaceOnce(src, /watchSpacing\(\[nav\], sizes\.again\)/, 'watchSpacing([nav], () => { needRef.current = []; sizes.again() })')
const p13Problem = ({ spaced }) => {
  for (const r of spaced) if (JSON.stringify(r.before) === JSON.stringify(r.want)) throw new InstrumentError(`P13:容器 ${r.width}px,間距 ${r.from} 與 ${r.to} 該有的樣子一樣 —— 量不到`)
  return spaced.filter((r) => JSON.stringify(r.after) !== JSON.stringify(r.want)).map((r) => `間距 ${r.from} → ${r.to}(容器 ${r.width}):子元素寬 ${JSON.stringify(r.after)},應為 ${JSON.stringify(r.want)}`).join(' / ')
}
// 「照樣放得下就沿用」沒有比間距(BL-1478)
const KEPT_SPACING_MUTANT = (src) => replaceOnce(src, /layout === layoutRef\.current && needRef/, 'needRef')
const NO_SPACING_MUTANT = (src) => replaceOnce(src, /watchSpacing\(\[nav\], sizes\.again\)/, '() => {}')
const p8Problems = ({ shrink, turn }) => ({
  shrink: shrink.filter((r) => JSON.stringify(r.after) !== JSON.stringify(r.want)).map((r) => `${r.name}(容器 ${r.width}):子元素寬 ${JSON.stringify(r.after)},應為 ${JSON.stringify(r.want)}`),
  turn: turn.before === turn.after ? [] : [`翻頁(容器 ${turn.width}):${turn.before} → ${turn.after}`],
})
const P8_MUTANTS = [
  ['內容換了不清舊的寬(修前)', (src) => replaceOnce(src, /React\.useInsertionEffect\(\(\) => \{ needRef\.current = \[\] \}, \[contentKey\]\)/, ''), (bad) => bad.shrink.length === 3 && bad.turn.length === 0],
  ['翻頁也算換內容', (src) => replaceOnce(src, /const contentKey = \[\n/, 'const contentKey = [\n      page,\n'), (bad) => bad.shrink.length === 0 && bad.turn.length === 1],
]
// P10:外層換密度再換回來。每一種寬各放一份(一次換、一起看),跟同一個密度下重新掛上的比
const DENSITY_ATTRS = ['data-density', 'data-ui-size', 'data-layout-space']
const DENSITY_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
const WIDTHS = Array.from({ length: 111 }, (_, i) => 160 + i * 4)
const EN = { range: (a, b, n) => a + '-' + b + ' of ' + n + ' records', pageSizeOption: (n) => n + ' records per page' }
function App() {
  const [{ epoch, region, plain, total, page, en }, setState] = React.useState({ epoch: 0, region: {}, plain: false, total: 1280, page: 1, en: false })
  window.__set = (next) => setState((s) => ({ ...s, ...next }))
  window.__region = (next) => setState((s) => ({ ...s, region: next }))
  window.__remount = () => setState((s) => ({ ...s, epoch: s.epoch + 1 }))
  return <main id="ready" {...region}>{WIDTHS.map((w) => <div key={epoch + '-' + w} data-w={w} style={{ width: w }}><Pagination total={total} page={page} onPageChange={() => {}} labels={en ? EN : undefined} {...(plain ? {} : { showTotal: true, pageSizeOptions: [20, 50] })} /></div>)}</main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
/**
 * 回傳 { switches: [{ name, bad: [說明], moved }], flicker: [說明] };moved = 該換階的有幾份(看重新掛上的,不看換完的)。
 * name = 哪個屬性 × 誰改的(整頁直接改屬性 / 外層區塊由 React 重畫改)× 換成哪個;bad = 換完跟重新掛上不一樣的寬;
 * flicker = 換密度之後的 12 個影格裡,同一份換過去又換回來的。
 */
async function measureDensity(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: DENSITY_HARNESS, harnessName: 'pagination-density-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  // 一份的樣子 = 左側有沒有字、頁碼格數、有沒有選單;一起記 12 個影格
  const run = (what, arg) => page.evaluate(([kind, a]) => new Promise((done) => {
    const look = () => [...document.querySelectorAll('[data-w]')].map((box) => {
      const nav = box.querySelector('nav')
      return `${nav.querySelector(':scope > span')?.textContent ? '字' : '-'}${nav.querySelectorAll('ul > li').length}${nav.querySelector('[data-field-mode]') ? '選單' : ''}`
    })
    // 切回來:直接改外層的 display(React 沒有重畫),第一張 = 真正畫出來的第一格 —— 自己的尺寸通知掛得比分頁列晚,排在它們後面、在繪製前
    const show = (finish) => {
      const main = document.getElementById('ready')
      main.style.display = ''
      const last = new ResizeObserver(() => {
        last.disconnect()
        const shown = [look()]
        let n = 12
        const tick = () => { shown.push(look()); if (n--) requestAnimationFrame(tick); else finish({ frames: shown, widths: [...document.querySelectorAll('[data-w]')].map((b) => +b.dataset.w) }) }
        requestAnimationFrame(tick)
      })
      last.observe(main)
    }
    const frames = [look()]
    if (kind === 'page') { if (a.value) document.documentElement.setAttribute(a.attr, a.value); else document.documentElement.removeAttribute(a.attr) }
    if (kind === 'region') window.__region(a.value ? { [a.attr]: a.value } : {})
    if (kind === 'remount') window.__remount()
    if (kind === 'set') window.__set(a)
    if (kind === 'hide') document.getElementById('ready').style.display = 'none'
    if (kind === 'show') return show(done)
    let n = 12
    const tick = () => { frames.push(look()); if (n--) requestAnimationFrame(tick); else done({ frames, widths: [...document.querySelectorAll('[data-w]')].map((b) => +b.dataset.w) }) }
    requestAnimationFrame(tick)
  }), [what, arg])
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [DENSITY_HARNESS] }) })
    await run('remount')
    const switches = [], flicker = []
    for (const attr of DENSITY_ATTRS) for (const by of ['page', 'region']) for (const value of ['lg', 'md']) {
      const name = `${attr}=${value}(${by === 'page' ? '整頁' : '區塊'})`
      const { frames, widths } = await run(by, { attr, value })
      const got = frames.at(-1)
      widths.forEach((w, i) => {
        const seen = frames.map((f) => f[i]).filter((v, k, all) => k === 0 || v !== all[k - 1])
        if (new Set(seen).size < seen.length) flicker.push(`${name} 寬 ${w}:${seen.join(' → ')}`)
      })
      const want = (await run('remount')).frames.at(-1)
      switches.push({ name, moved: want.filter((v, i) => v !== frames[0][i]).length, bad: widths.flatMap((w, i) => (got[i] === want[i] ? [] : [`${w}:${got[i]},應為 ${want[i]}`])) })
      if (value === 'md') { await run(by, { attr, value: null }); await run('remount') }
    }
    // P15:整塊藏起來(切到別的分頁)再切回來。每一種:藏著時做一件事,切回來的第一格起就要是該有的樣子(同一個狀態下重新掛上的;翻頁不換階,只要不變)
    const hidden = []
    const START = { total: 1280, page: 1, en: false, region: {} }
    const WHILE_HIDDEN = [
      ['藏起來再切回來', null], ['一開始就藏著', 'remount'],
      ['藏著時換筆數', { total: 128000 }], ['藏著時換密度', { region: { 'data-density': 'lg' } }], ['藏著時換語言', { en: true }], ['藏著時翻頁', { page: 30 }], ['翻過頁之後藏起來再切回來', 'turned'],
    ]
    for (const plain of [false, true]) for (const [what, change] of WHILE_HIDDEN) {
      await run('set', { ...START, plain, page: change === 'turned' ? 30 : 1 }); await run('remount')
      // 從寬的頁翻到窄的頁:階留著不動,藏起來再切回來也不能趁機換
      const turned = change === 'turned' ? (await run('set', { page: 1 })).frames.at(-1) : null
      await run('hide')
      if (change === 'remount') await run('remount'); else if (change && !turned) await run('set', change)
      const { frames, widths } = await run('show')
      const settled = frames.at(-1)
      const want = turned ?? (change?.page ? settled : (await run('remount')).frames.at(-1))
      if (new Set(want).size < 3) throw new InstrumentError(`P15「${what}」:這些寬只有 ${new Set(want).size} 種樣子 —— 量不到`)
      const wrong = widths.filter((_, k) => frames.some((f) => f[k] !== want[k]))
      if (wrong.length) { const k = widths.indexOf(wrong[0]); hidden.push(`${what}(${plain ? '只有頁碼' : '有總筆數與選單'})${wrong.length} 種寬不對(寬 ${wrong[0]}:${frames.map((f) => f[k]).filter((v, n, all) => !n || v !== all[n - 1]).join(' → ')},應為 ${want[k]})`) }
    }
    await run('set', { ...START, plain: false })
    const still = switches.filter((s) => s.name.includes('=lg') && s.moved === 0)
    if (still.length) throw new InstrumentError(`P10:換成寬鬆之後沒有一份該換階(${still.map((s) => s.name).join('、')})—— 量不到`)
    return { switches, flicker, hidden }
  } finally { dispose() }
}
const p10Problems = ({ switches, flicker }) => [...switches.filter((s) => s.bad.length).map((s) => `${s.name} ${s.bad.length} 種寬不對(${s.bad.slice(0, 2).join(';')})`), ...flicker.slice(0, 2).map((f) => `來回跳:${f}`)]
const LATE_SHOW_MUTANT = (src) => replaceOnce(src, /sharedSizes\(measure\)/, '((all) => Object.assign(new ResizeObserver(() => requestAnimationFrame(all.again)), { again: all.again }))(sharedSizes(measure))')
const HIDDEN_MUTANT = (src) => replaceOnce(src, /if \(!nav\.getClientRects\(\)\.length\) return/, '')
const DENSITY_MUTANT = (src) => replaceOnce(src, /if \(layout !== layoutRef\.current\) \{[^\n]*\}/, '')
// P14:焦點停在會被收掉的那一顆
const HELD_FOCUS_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
function App() {
  const [{ epoch, page, total }, setState] = React.useState({ epoch: 0, page: 100, total: 4000 })
  window.__remount = () => setState((s) => ({ epoch: s.epoch + 1, page: 100, total: 4000 }))
  window.__go = (next) => setState((s) => ({ ...s, ...next }))
  return <main id="ready"><input id="outside" aria-label="外面" /><div id="box" style={{ width: 900 }}><Pagination key={epoch} showTotal total={total} page={page} onPageChange={(next) => window.__go({ page: next })} pageSizeOptions={[20, 50]} /></div></main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
/** 回傳每一顆 { how, from, got, want };want = 原順序裡還在的下一顆(含自己),沒有才上一顆 */
async function measureHeldFocus(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: HELD_FOCUS_HARNESS, harnessName: 'pagination-held-focus-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [HELD_FOCUS_HARNESS] }) })
    return await page.evaluate(async () => {
      const box = document.getElementById('box'), root = document.documentElement
      const settle = () => new Promise((done) => { let n = 12; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() })
      const controls = () => [...box.querySelectorAll('nav button, nav [role="combobox"]')]
      const nameOf = (el) => (!el || el === document.body ? 'body' : el.getAttribute('role') === 'combobox' ? '每頁筆數' : el.getAttribute('aria-label') || el.textContent)
      const rows = []
      const run = async (how, start, change) => {
        const reset = async () => { root.setAttribute('data-density', 'md'); box.style.width = start; window.__remount(); await settle() }
        await reset()
        const before = controls().map(nameOf)
        for (let i = 0; i < before.length; i++) {
          await reset()
          controls()[i].focus(); change(); await settle()
          const after = controls().map(nameOf)
          rows.push({ how, from: before[i], got: nameOf(document.activeElement), want: before.slice(i).find((n) => after.includes(n)) ?? before.slice(0, i).reverse().find((n) => after.includes(n)), gone: !after.includes(before[i]) })
        }
      }
      await run('縮窄', '900px', () => { box.style.width = '170px' })
      box.style.width = '900px'; root.setAttribute('data-density', 'md'); window.__remount(); await settle()
      const nav = box.querySelector('nav')
      const fits = [...nav.children].reduce((sum, k) => sum + k.getBoundingClientRect().width, 0) + parseFloat(getComputedStyle(nav).columnGap || '0') * (nav.children.length - 1)
      await run('換成寬鬆', `${Math.ceil(fits) + 1}px`, () => root.setAttribute('data-density', 'lg'))
      root.removeAttribute('data-density')
      // P16:寬度不變,換頁
      const turned = []
      const pageAt = (name) => controls().find((el) => nameOf(el) === name)
      const turn = async (how, from, act, want) => {
        box.style.width = '900px'; window.__remount(); await settle()
        if (from === '外面') document.getElementById('outside').focus(); else pageAt(from).focus()
        if (!document.activeElement || document.activeElement === document.body) return turned.push({ how, from, got: '沒停上去', want })
        act(); await settle()
        turned.push({ how, from, got: document.activeElement.id === 'outside' ? '外面' : nameOf(document.activeElement), want, gone: from !== '外面' && !pageAt(from) })
      }
      for (const [from, page] of [['101', 99], ['100', 1], ['99', 1], ['99', 101]]) await turn(`從外面換到第 ${page} 頁`, from, () => window.__go({ page }), String(page))
      await turn('筆數變少', '200', () => window.__go({ total: 1000, page: 50 }), '50')
      await turn('自己點頁碼', '101', () => document.activeElement.click(), '101')
      await turn('自己按下一頁', '下一頁', () => document.activeElement.click(), '下一頁')
      await turn('從外面換到第 1 頁', '外面', () => window.__go({ page: 1 }), '外面')
      await turn('焦點離開之後從外面換到第 1 頁', '99', () => { document.activeElement.blur(); window.__go({ page: 1 }) }, 'body')
      return { rows, turned }
    })
  } finally { dispose() }
}
const p14Problems = (rows) => {
  for (const [how, least] of [['縮窄', 5], ['換成寬鬆', 1]]) if (rows.filter((r) => r.how === how && r.gone).length < least) throw new InstrumentError(`P14「${how}」:被收掉的不到 ${least} 顆 —— 量不到`)
  return rows.filter((r) => r.got !== r.want).map((r) => `${r.how},焦點在「${r.from}」→「${r.got}」,應為「${r.want}」`)
}
const p16Problems = (turned) => {
  if (turned.filter((r) => r.gone).length < 5) throw new InstrumentError(`P16:握著焦點的頁碼不見的不到 5 次 —— 量不到`)
  return turned.filter((r) => r.got !== r.want).map((r) => `${r.how},焦點在「${r.from}」→「${r.got}」,應為「${r.want}」`)
}
const TURN_FOCUS_MUTANT = (src) => replaceOnce(src, /pageGoneRef\.current \|\| held/, 'held')
const TURN_STEAL_MUTANT = (src) => replaceOnce(src, /if \(!slot && navRef\.current\?\.contains\(document\.activeElement\)\)/, 'if (!slot)')
const HELD_FOCUS_MUTANT = (src) => replaceOnce(src, /if \(target\) handFocusTo\(target, \{ preventScroll: true \}\)/, '')
// P17:P15 同一件事在捲動箭頭 / 選單鈕、輪播圓點與月曆上(量 0 寬會把箭頭收掉、圓點剩一顆就不畫、把事件收成「+N」)
const HIDDEN_OTHERS_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { ChipGroup, Chip } from '@/design-system/components/Chip/chip'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { Carousel, CarouselContent, CarouselItem, CarouselDots } from '@/design-system/components/Carousel/carousel'
const NAMES = ['總覽', '任務清單', '里程碑', '檔案', '討論', '會議紀錄', '成員', '異動紀錄']
const EVENTS = Array.from({ length: 12 }, (_, i) => ({ id: 'e' + i, title: '上線準備 ' + i, start: '2026-07-15T' + String(9 + (i % 3)).padStart(2, '0') + ':00', end: '2026-07-15T' + String(11 + (i % 3)).padStart(2, '0') + ':00' }))
const DAY = new Date(2026, 6, 15)
const tabs = (overflow) => <Tabs defaultValue="總覽"><TabsList overflow={overflow}>{NAMES.map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>
const calendar = (view) => <div style={{ height: 700 }}><Calendar defaultReferenceDate={DAY} today={DAY} events={EVENTS} views={['day', 'month']} defaultView={view} locale="zh-TW" /></div>
function App() {
  const [epoch, setEpoch] = React.useState(0)
  window.__remount = () => setEpoch((n) => n + 1)
  return <main id="ready" key={epoch}>
    <div data-case="頁籤,捲動" style={{ width: 320 }}>{tabs('scroll')}</div>
    <div data-case="頁籤,選單" style={{ width: 320 }}>{tabs('menu')}</div>
    <div data-case="標籤列" style={{ width: 320 }}><ChipGroup type="multiple" layout="menu">{NAMES.map((n) => <Chip key={n} value={n}>{n}</Chip>)}</ChipGroup></div>
    <div data-case="輪播" style={{ width: 320 }}><Carousel><CarouselContent>{NAMES.slice(0, 4).map((n) => <CarouselItem key={n}><div style={{ height: 40 }}>{n}</div></CarouselItem>)}</CarouselContent><CarouselDots /></Carousel></div>
    <div data-case="月曆,月" style={{ width: 900 }}>{calendar('month')}</div>
    <div data-case="月曆,日" style={{ width: 420 }}>{calendar('day')}</div>
  </main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
/** 回傳不對的 [說明]:切走再切回、一開始就藏著,畫出來的第一格(尺寸通知之後、繪製之前)跟一直看得到的比;藏著的期間也不得重畫成別的樣子 */
async function measureHiddenOthers(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: HIDDEN_OTHERS_HARNESS, harnessName: 'hidden-others-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [HIDDEN_OTHERS_HARNESS] }) })
    const { want, rows } = await page.evaluate(async () => {
      const root = document.getElementById('root')
      const settle = () => new Promise((done) => { let n = 16; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() })
      // 一份的樣子 = 看得到的控件有幾顆、月曆畫了幾筆、「+N」寫什麼
      const look = () => Object.fromEntries([...root.querySelectorAll('[data-case]')].map((el) => [el.dataset.case, el.querySelectorAll('button, [role="tab"]').length + ' 顆、' + el.querySelectorAll('[data-calendar-covers]').length + ' 筆、' + [...el.querySelectorAll('*')].filter((m) => !m.children.length && /^[+][0-9]+$/.test(m.textContent)).map((m) => m.textContent).join(' ')]))
      const show = () => new Promise((done) => { root.style.display = ''; const last = new ResizeObserver(() => { last.disconnect(); done(look()) }); last.observe(root) })
      window.__remount(); await settle()
      const want = look(), rows = []
      root.style.display = 'none'; await settle()
      rows.push(['藏著的期間', look()], ['切走再切回的第一格', await show()])
      await settle()
      root.style.display = 'none'; window.__remount(); await settle()
      rows.push(['一開始就藏著、第一次打開的第一格', await show()])
      await settle()
      rows.push(['打開之後', look()])
      return { want, rows }
    })
    const flat = Object.entries(want).filter(([name, v]) => (name.startsWith('月曆') ? !v.includes('+') : !(parseInt(v, 10) >= (name === '輪播' ? 4 : 9))))
    if (flat.length) throw new InstrumentError(`P17:${flat.map(([n, v]) => `${n} ${v}`).join('、')} —— 沒有收東西,量不到`)
    return rows.flatMap(([when, seen]) => Object.keys(want).filter((name) => seen[name] !== want[name]).map((name) => `${when}(${name}):${seen[name]},應為 ${want[name]}`))
  } finally { dispose() }
}
// 「晚一格才畫」的弄壞法是真的晚一個 task,不是拿掉 flushSync:React 19 下拿掉它仍趕得上第一格(2026-12-30),晚一個 task 兩版都壞
const HIDDEN_OTHERS = [
  ['輪播的圓點', 'components/Carousel/carousel.tsx', /watchResize: \(embla\) => isLaidOut\(embla\.rootNode\(\)\), /, /=> flushSync\(\(\) => onReInit\(a\)\)/, '=> onReInit(a)', ['輪播']],
  ['捲動箭頭與選單鈕', 'hooks/use-overflow-items.ts', /if \(el\.clientWidth === 0\) return/, /\n  flushSync\(\(\) => (\{ if \(inStep\(runs\)\) [^\n]*\})\)\n/, '\n  window.setTimeout(() => $1, 50)\n', ['頁籤,捲動', '頁籤,選單', '標籤列'], 'lib/in-step.ts'], // 整頁一起量,當場重畫的那一步在共用的檔(BL-1375)
  ['月曆的月檢視', 'components/Calendar/calendar-month-measure.ts', /if \(size\.width === 0\) return/, /\(\) => flushSync\(measure\)/, '() => window.setTimeout(measure, 50)', ['月曆,月']],
  ['月曆的日檢視', 'components/Calendar/calendar-time-grid.tsx', /if \(outer === 0\) return/, /\(\) => flushSync\(measure\)/, '() => window.setTimeout(measure, 50)', ['月曆,日']],
]
// P21:產品的單元測試環境沒有尺寸通知,元件要照樣掛得上(那裡沒有版面,沒有東西可量)
const BARE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as DS from '@/design-system/index'
const OPTIONS = [{ value: 'a', label: '進行中' }, { value: 'b', label: '待簽核' }], PEOPLE = [{ id: 'a', name: '王小明' }, { id: 'b', name: '陳小華' }], idle = () => {}
// 值由別人畫的欄位,停上去或滑過才開始看尺寸:測試裡點它、Tab 到它就會走到,光是掛上走不到
const Held = ({ children }) => { const ref = React.useRef(null); React.useEffect(() => { ref.current.querySelector('[role=combobox], [tabindex="0"]').focus(); if (!ref.current.contains(document.activeElement)) throw new Error('停不上去') }, []); return <div ref={ref}>{children}</div> }
const PARTS = {
  輸入框: () => <DS.Input aria-label="單號" defaultValue="PO-1" />,
  唯讀的輸入框: () => <DS.Input mode="readonly" aria-label="單號" value="PO-1" />,
  欄位裡的輸入框: () => <DS.Field><DS.FieldLabel>單號</DS.FieldLabel><DS.Input defaultValue="PO-1" /></DS.Field>,
  網址欄: () => <DS.LinkInput aria-label="網址" value="https://a.b" onChange={idle} />,
  下拉: () => <DS.Select aria-label="狀態" options={OPTIONS} value="a" onChange={idle} />,
  輸入式下拉: () => <DS.Combobox aria-label="標籤" options={OPTIONS} value={['a', 'b']} onChange={idle} />,
  日期: () => <DS.DatePicker aria-label="交期" />,
  時間: () => <DS.TimePicker aria-label="時間" />,
  人員: () => <DS.PeoplePicker aria-label="承辦" people={[]} options={[]} value={null} onChange={idle} />,
  停在下拉上: () => <Held><DS.Select aria-label="狀態" options={OPTIONS} value="a" onChange={idle} /></Held>,
  停在標籤下拉上: () => <Held><DS.Select display="tag" aria-label="狀態" options={OPTIONS} value="a" onChange={idle} /></Held>,
  停在人員上: () => <Held><DS.PeoplePicker aria-label="承辦" people={PEOPLE} value={PEOPLE[0]} onChange={idle} /></Held>,
  停在唯讀的日期區間上: () => <Held><DS.DatePickerRange mode="readonly" aria-label="檔期" value={['2026-06-10', '2026-06-20']} onChange={idle} /></Held>,
  選了人的多人欄位: () => <DS.PeoplePicker aria-label="參與" people={PEOPLE} value={PEOPLE} onChange={idle} />,
  標籤: () => <DS.Tag>進行中</DS.Tag>,
  提醒: () => <DS.Alert title="已儲存" />,
  選單: () => <DS.DropdownMenu open><DS.DropdownMenuTrigger>更多</DS.DropdownMenuTrigger><DS.DropdownMenuContent><DS.DropdownMenuItem>複製</DS.DropdownMenuItem></DS.DropdownMenuContent></DS.DropdownMenu>,
  就地編輯: () => <DS.InlineEdit value="採購單" onSave={idle} renderRead={(v) => <span className="truncate">{v}</span>} />,
  分頁: () => <DS.Pagination total={90} page={1} pageSize={10} onPageChange={idle} />,
  表格: () => <DS.DataTable data={[{ id: '1', a: '採購單' }]} columns={[{ accessorKey: 'a', header: '單據' }]} getRowId={(row) => row.id} />,
  批次操作列: () => <DS.BulkActionBar selection={['1', '2']} onClearSelection={idle} actions={<><DS.Button>核准</DS.Button><DS.Button>退回</DS.Button></>} />,
  代理標誌: () => <DS.AgentLogo />,
  捲動的頁籤: () => <DS.Tabs defaultValue="a"><DS.TabsList overflow="scroll"><DS.TabsTrigger value="a">明細</DS.TabsTrigger><DS.TabsTrigger value="b">紀錄</DS.TabsTrigger></DS.TabsList></DS.Tabs>,
  捲動的標籤列: () => <DS.ChipGroup type="multiple" layout="scroll" value={['a']} onValueChange={idle}><DS.Chip value="a">進行中</DS.Chip><DS.Chip value="b">待簽核</DS.Chip></DS.ChipGroup>,
  檔案檢視: () => <div><DS.FileViewer files={[{ id: 'a', url: 'data:,', name: '合約.pdf', mimeType: 'application/pdf', size: 1 }, { id: 'b', url: 'data:,', name: '附件.pdf', mimeType: 'application/pdf', size: 1 }]} defaultOpen showFilmstrip /></div>,
}
class Boundary extends React.Component { state = { error: null }; static getDerivedStateFromError(error) { return { error } } render() { return this.state.error ? null : this.props.children } componentDidCatch(error) { this.props.onError(error) } }
window.__mountAll = () => Object.entries(PARTS).map(([name, Part]) => {
  const host = document.body.appendChild(document.createElement('div')), root = createRoot(host)
  let bad = ''
  const onError = (error) => { bad ||= error.message }
  try {
    for (let i = 0; i < 2; i++) flushSync(() => root.render(<Boundary onError={onError}><DS.TooltipProvider><Part /></DS.TooltipProvider></Boundary>))
    if (!bad && !host.childElementCount) bad = '什麼都沒畫'
    flushSync(() => root.unmount())
  } catch (error) { onError(error) }
  host.remove()
  return [name, bad]
})
document.body.appendChild(Object.assign(document.createElement('main'), { id: 'ready', textContent: '好' }))
`
const BARE_MISSING = ['ResizeObserver', 'IntersectionObserver', 'matchMedia']
/** 回傳丟錯的 [「元件:錯誤」] */
async function measureBare(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: BARE_HARNESS, harnessName: 'bare-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, `for (const name of ${JSON.stringify(BARE_MISSING)}) delete window[name]; Object.defineProperty(document, 'fonts', { value: undefined, configurable: true });${code}`, '#ready')
  try {
    const left = await page.evaluate((names) => [...names.filter((name) => name in window), ...(document.fonts ? ['document.fonts'] : [])], BARE_MISSING)
    if (left.length) throw new InstrumentError(`P21:${left.join('、')} 還在 —— 量不到`)
    return (await page.evaluate(() => window.__mountAll())).filter(([, bad]) => bad).map((row) => row.join(':'))
  } finally { dispose() }
}
const GUARD = / \|\| typeof ResizeObserver === 'undefined'/
const BARE = [
  ['截斷提示照樣看尺寸(修前)', 'hooks/use-truncated.ts', (src) => replaceOnce(src, /(function observeShared[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['唯讀的輸入框', '輸入式下拉', '日期', '時間', '停在標籤下拉上', '標籤', '提醒', '選單', '捲動的標籤列']],
  ['就地編輯與停上去才看的欄位照樣看尺寸(修前)', 'hooks/use-truncated.ts', (src) => replaceOnce(src, /(function watchTruncateInside[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['就地編輯', '停在下拉上', '停在標籤下拉上', '停在人員上', '停在唯讀的日期區間上']],
  ['工具列照樣看尺寸(修前)', 'hooks/use-overflow-items.ts', (src) => replaceOnce(src, GUARD, ''), ['批次操作列']],
  ['表格的底照樣看尺寸(修前)', 'components/DataTable/lib/use-table-underlay.ts', (src) => replaceOnce(src, GUARD, ''), ['表格']],
  ['標籤列與頭像堆疊照樣看尺寸(修前)', 'lib/hug-room.ts', (src) => replaceOnce(src, /  if \(typeof ResizeObserver === 'undefined'\) return.*\n/, ''), ['輸入式下拉', '選了人的多人欄位']],
  ['頁籤、標籤列與分頁列照樣看尺寸(修前)', 'lib/in-step.ts', (src) => replaceOnce(src, /(function sharedSizes[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['捲動的頁籤', '捲動的標籤列', '分頁']],
  ['縮圖列照樣看尺寸(修前)', 'lib/in-step.ts', (src) => replaceOnce(src, /(function ownSizes[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['檔案檢視']],
  ['標誌照樣問動畫偏好(修前)', 'components/AgentPanel/agent-panel-logo.tsx', (src) => replaceOnce(src, / {4}if \(typeof window\.matchMedia[^\n]*\n/, ''), ['代理標誌']],
]
/** P22 露幾個:分頁列 200 筆每頁 10 筆、在第 10 頁;麵包屑三種寫法 */
const SHOWN_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as DS from '@/design-system/index'
const LEVELS = ['總部', '供應商管理', '續約案件', '第三季', '北區', '文具類', '紙品', '影印紙', '合約', '附件', '版本', '審核', '意見', '簽核紀錄']
const level = (name, last, key) => <DS.BreadcrumbItem key={key}>{last ? <DS.BreadcrumbPage>{name}</DS.BreadcrumbPage> : <DS.BreadcrumbLink href="#">{name}</DS.BreadcrumbLink>}</DS.BreadcrumbItem>
const WAYS = {
  items: (names) => <DS.BreadcrumbList items={names.map((label, i) => (i === names.length - 1 ? { label } : { label, href: '#' }))} />,
  手寫子項: (names) => <DS.BreadcrumbList>{names.flatMap((name, i) => [...(i ? [<DS.BreadcrumbSeparator key={'s' + i} />] : []), level(name, i === names.length - 1, i)])}</DS.BreadcrumbList>,
  用Fragment包: (names) => <DS.BreadcrumbList>{names.map((name, i) => <React.Fragment key={i}>{i > 0 && <DS.BreadcrumbSeparator />}{level(name, i === names.length - 1)}</React.Fragment>)}</DS.BreadcrumbList>,
}
const root = createRoot(document.getElementById('root'))
let key = 0
const draw = (width, el) => flushSync(() => root.render(<DS.TooltipProvider key={++key}><div style={{ width }} data-shown>{el}</div></DS.TooltipProvider>))
window.__pages = (width) => { draw(width, <DS.Pagination total={200} page={10} pageSize={10} onPageChange={() => {}} />); return [...document.querySelectorAll('[data-shown] li')].slice(1, -1).map((li) => (/\\d/.test(li.textContent) ? li.textContent.trim() : '⋯')).join(' ') }
window.__levels = (way, count, width) => { draw(width, <DS.Breadcrumb>{WAYS[way](LEVELS.slice(0, count))}</DS.Breadcrumb>); return [...document.querySelectorAll('[data-shown] :is(a, button, [aria-current=page])')].map((el) => (el.tagName === 'BUTTON' ? '⋯' : el.textContent)).join(' › ') }
window.__ways = Object.keys(WAYS)
document.body.appendChild(Object.assign(document.createElement('main'), { id: 'ready', textContent: '好' }))
`
const PAGES_WANT = ['1 ⋯ 9 10 11 ⋯ 20', '1 ⋯ 10 ⋯ 20', '⋯ 10 ⋯']
const LEVELS_WANT = { 4: '總部 › 供應商管理 › 續約案件 › 第三季', 5: '總部 › ⋯ › 北區', 8: '總部 › ⋯ › 影印紙', 14: '總部 › ⋯ › 簽核紀錄' }
/** 回傳跟規格不同的 [「哪一個:露了什麼,應為什麼」] */
async function measureShown(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: SHOWN_HARNESS, harnessName: 'shown-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [SHOWN_HARNESS] }) })
    const { pages, levels } = await page.evaluate((counts) => ({
      pages: Array.from({ length: 38 }, (_, i) => window.__pages(900 - i * 20)),
      levels: window.__ways.flatMap((way) => counts.flatMap((count) => [240, 900].map((width) => ({ way, count, width, shown: window.__levels(way, count, width) })))),
    }), Object.keys(LEVELS_WANT).map(Number))
    const steps = pages.filter((row, i) => row !== pages[i - 1])
    return [
      ...(JSON.stringify(steps) === JSON.stringify(PAGES_WANT) ? [] : [`分頁列:由寬到窄 ${steps.join(' → ')},應為 ${PAGES_WANT.join(' → ')}`]),
      ...levels.filter((r) => r.shown !== LEVELS_WANT[r.count]).map((r) => `麵包屑(${r.way})${r.count} 層 @${r.width}:${r.shown},應為 ${LEVELS_WANT[r.count]}`),
    ]
  } finally { dispose() }
}
/** [名稱, 檔, 弄壞, 該紅的開頭, 該紅幾條] */
const SHOWN = [
  ['分頁列少露鄰近兩頁', 'components/Pagination/pagination.tsx', (src) => replaceOnce(src, /tier < 2 \? SIBLING_COUNT : SIBLING_COUNT_NARROW/, 'SIBLING_COUNT_NARROW'), ['分頁列'], 1],
  ['麵包屑不認 Fragment 包的(0.1.0-beta.167)', 'components/Breadcrumb/breadcrumb.tsx', (src) => replaceOnce(src, /flattenChildren\(children\)\.filter\(isBreadcrumbItem\)/, 'React.Children.toArray(children).filter(isBreadcrumbItem)'), ['麵包屑(用Fragment包)'], 6],
]
// P23:分頁列跟別的東西排在一起、或自己的寬跟著內容走。`side` = 頁碼該站在哪一邊;完整的帶資訊文字與每頁筆數。
// 每一列都在同樣深的地方:瀏覽器同一輪會補送比較深的尺寸通知,有一列比較淺,別列的「ResizeObserver loop」錯誤就被它蓋掉
const PLACE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
const title = <b data-title style={{ flex: 'none', whiteSpace: 'nowrap' }}>工作項目</b>
const yields = <b data-title data-least="80" style={{ minWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>北區門市季度盤點與設備汰換追蹤</b>
const spec = <b data-title data-least="80" data-first style={{ flex: '1 1 0%', minWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>北區門市季度盤點與設備汰換追蹤</b>
const row = (style, before) => (bar) => <div style={{ display: 'flex', gap: 8, ...style }}>{before}{bar}</div>
const PLACES = {
  '完整、一般區塊': [true, 'right', (bar) => <div>{bar}</div>],
  '完整、跟標題同排': [true, 'right', row({}, title)],
  '完整、外層依內容寬': [true, '', (bar) => <div style={{ width: 'fit-content', maxWidth: '100%' }}>{bar}</div>],
  '完整、產品改成置中': [true, 'together', (bar) => <div>{bar}</div>, 'justify-center'],
  '完整、格線依內容分欄': [true, '', (bar) => <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: 8 }}>{title}{bar}</div>],
  '完整、格線依內容分欄、標題會縮': [true, '', (bar) => <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: 8 }}>{yields}{bar}</div>],
  '頁碼、格線平分': [false, '', (bar) => <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>{yields}{bar}</div>],
  '完整、標題照規格寫': [true, 'right', row({}, spec)],
  '頁碼、標題照規格寫': [false, 'right', row({}, spec)],
  '完整、標題會縮': [true, 'right', row({}, yields)],
  '頁碼、標題會縮': [false, '', row({}, yields)],
  '頁碼、標題佔滿整排': [false, '', row({}, <b data-title style={{ flex: 'none', width: 400 }}>工作項目</b>)],
  '頁碼、一般區塊': [false, 'left', (bar) => <div>{bar}</div>],
  '頁碼、標題在前': [false, '', row({}, title)],
  '頁碼、跟標題兩端對齊': [false, 'right', row({ justifyContent: 'space-between' }, title)],
  '頁碼、橫排靠右': [false, 'right', row({ justifyContent: 'flex-end' })],
  '頁碼、橫排置中': [false, 'center', row({ justifyContent: 'center' })],
  '頁碼、直排靠右': [false, 'right', row({ flexDirection: 'column', alignItems: 'flex-end' })],
  '頁碼、兩列並排': [false, '', (bar) => <div style={{ display: 'flex', gap: 8 }}>{bar}{bar}</div>],
  '頁碼、外層依內容寬': [false, 'left', (bar) => <div style={{ width: 'fit-content', maxWidth: '100%' }}>{bar}</div>],
}
window.__loops = 0
window.addEventListener('error', (event) => { if (String(event.message).includes('ResizeObserver loop')) window.__loops++ })
const root = createRoot(document.getElementById('root'))
let key = 0
window.__put = (width, hidden) => flushSync(() => root.render(<TooltipProvider key={++key}><div id="box" style={{ width, margin: '0 200px', display: hidden ? 'none' : '' }}>{Object.entries(PLACES).map(([name, [full, side, wrap, className]]) => <section key={name} data-place={name} data-side={side}>{wrap(<Pagination total={400} page={5} pageSize={20} onPageChange={() => {}} onPageSizeChange={() => {}} className={className} {...(full ? { showTotal: true, pageSizeOptions: [20, 50] } : {})} />)}</section>)}</div></TooltipProvider>))
document.body.appendChild(Object.assign(document.createElement('main'), { id: 'ready', textContent: '好' }))
`
/** 收到底的寬(pagination.spec.md「為什麼不捲」),完整形態再加一道間距(左邊那一格還在):可用寬比它窄時沒有下一階,超出去不算 */
const NARROWEST = 156
/** 回傳 { rows: 每種擺法 { place, looks, spills, sides, stuck, early }, opened, dragged };後兩個 = 錯誤幾次(整頁一起算) */
async function measurePlaces(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: PLACE_HARNESS, harnessName: 'pagination-place-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [PLACE_HARNESS] }) })
    return await page.evaluate(async (narrowest) => {
      const frames = async (n) => { while (n--) await new Promise(requestAnimationFrame) }
      const widths = Array.from({ length: 34 }, (_, i) => 700 - i * 16)
      const taken = () => { const n = window.__loops; window.__loops = 0; return n }
      const box = () => document.getElementById('box')
      const look = () => [...box().children].map((section) => {
        const nav = section.querySelector('nav'), pages = nav.querySelector('ul').getBoundingClientRect(), sizer = nav.querySelector('[data-field-mode]')?.getBoundingClientRect()
        const outer = section.getBoundingClientRect(), text = nav.querySelector(':scope > span')?.textContent ?? '', title = section.querySelector('[data-title]')
        const right = Math.max(pages.right, sizer?.right ?? 0), gap = parseFloat(getComputedStyle(nav.parentElement).columnGap) || 0
        // 旁邊的最少要多寬:會縮的算下限
        const room = [...nav.parentElement.children].reduce((sum, el) => el === nav || el.matches('nav') ? sum : sum + gap + (el.dataset.least ? parseFloat(getComputedStyle(el).minWidth) : el.getBoundingClientRect().width), 0)
        const enough = outer.width - room >= narrowest + (parseFloat(getComputedStyle(nav).columnGap) || 0)
        const at = { left: pages.left - outer.left, right: outer.right - right, center: (pages.left + right - outer.left - outer.right) / 2 }
        // 資訊文字的字(不是它的框)到頁碼的距離
        const words = document.createRange(); if (text) words.selectNodeContents(nav.querySelector(':scope > span'))
        at.together = text ? pages.left - words.getBoundingClientRect().right - parseFloat(getComputedStyle(nav).columnGap) : 0
        return {
          place: section.dataset.place, slack: title?.matches('[data-first]') ? title.getBoundingClientRect().width - title.dataset.least : 0, look: `${nav.querySelectorAll('li').length}${sizer ? '+每頁筆數' : ''}${text ? '+資訊' : ''}`, x: Math.round(pages.left - outer.left),
          spill: enough ? Math.round(Math.max(right - outer.right, outer.left - pages.left)) : 0, off: enough && section.dataset.side ? Math.round(Math.abs(at[section.dataset.side])) : 0,
        }
      })
      taken()
      const fresh = [], dragged = []
      for (const width of widths) { window.__put(width, true); await frames(2); box().style.display = ''; await frames(2); fresh.push(look()); await frames(1) }
      const opened = taken()
      window.__put(widths[0], false); await frames(3); taken()
      for (const i of [...widths.keys(), ...[...widths.keys()].reverse()]) { box().style.width = widths[i] + 'px'; await frames(2); dragged.push([i, look()]) }
      await frames(3)
      const all = [...fresh, ...dragged.map(([, seen]) => seen)]
      const rowDragged = taken()
      // 分頁列自己不重畫,只有旁邊變了:多一顆鈕、標題的下限變大、間距變大、標題拿掉。每一種都從重新打開開始
      const besides = {
        多一顆鈕: (bar) => bar.append(Object.assign(document.createElement('i'), { style: 'flex:none;width:96px' })),
        標題下限變大: (bar) => { bar.querySelector('[data-least]').style.minWidth = '200px' },
        間距變大: (bar) => { bar.style.columnGap = '48px' },
        標題拿掉: (bar) => { bar.querySelector('[data-least]').remove() },
      }
      const changed = []
      for (const [what, change] of Object.entries(besides)) for (const width of widths.filter((_, i) => i % 2)) {
        window.__put(width, false); await frames(4)
        for (const el of document.querySelectorAll('[data-least]')) change(el.parentElement)
        await frames(3); changed.push([what, look()])
      }
      const changedLoops = taken()
      const rows = fresh[0].map(({ place }, n) => ({
        place, looks: new Set(all.map((seen) => seen[n].look)).size,
        spills: all.filter((seen) => seen[n].spill > 1).length, most: Math.max(...all.map((seen) => seen[n].spill)),
        sides: all.filter((seen) => seen[n].off > 1).length,
        early: all.filter((seen) => seen[n].look !== all[0][n].look && seen[n].slack > 1).length,
        stuck: dragged.filter(([i, seen]) => seen[n].look !== fresh[i][n].look || Math.abs(seen[n].x - fresh[i][n].x) > 1).length,
        changed: Object.keys(besides).flatMap((what) => { const out = changed.filter(([w, seen]) => w === what && seen[n].spill > 1).map(([, seen]) => seen[n].spill); return out.length ? [`${what} ${out.length} 種寬、最多 ${Math.max(...out)}px`] : [] }),
      }))
      return { rows, opened, dragged: rowDragged, beside: changedLoops }
    }, NARROWEST)
  } finally { dispose() }
}
const p23Problems = ({ rows, opened, dragged, beside }) => {
  const still = rows.filter((r) => r.looks < 3 && !r.spills && !r.early)
  if (still.length) throw new InstrumentError(`P23:${still.map((r) => `${r.place}只走過 ${r.looks} 種樣子`).join('、')} —— 沒有換階,量不到`)
  return [
    ...(opened || dragged || beside ? [`錯誤:打開 ${opened} 次、拖寬拖窄 ${dragged} 次、旁邊變了 ${beside} 次`] : []),
    ...rows.filter((r) => r.spills).map((r) => `凸出|${r.place}:${r.spills} 次、最多 ${r.most}px`),
    ...rows.filter((r) => r.sides).map((r) => `位置|${r.place}:${r.sides} 次`),
    ...rows.filter((r) => r.early).map((r) => `太早收|${r.place}:旁邊的標題還沒縮到下限 ${r.early} 次`),
    ...rows.filter((r) => r.changed.length).map((r) => `旁邊變了|${r.place}:${r.changed.join('、')}`),
    ...rows.filter((r) => r.stuck).map((r) => `放不回來|${r.place}:${r.stuck} 次`),
  ]
}
/** [名稱, 弄壞, 該紅的開頭(剛好這幾條)] */
const PLACE_MUTANTS = [
  ['橫排裡不准比內容窄(修前)', (src) => replaceOnce(src, /flex min-w-0 max-w-full/, 'flex max-w-full'), ['凸出', '位置', '旁邊變了']],
  ['直排裡不准比內容窄(修前)', (src) => replaceOnce(src, /flex min-w-0 max-w-full/, 'flex min-w-0'), ['凸出', '旁邊變了']],
  ['收了就跟外層少要一點寬(修前)', (src) => replaceOnce(src, /const asks = /, 'const asks = false && '), ['太早收', '放不回來']],
  ['多要的寬一律留在右邊', (src) => replaceOnce(src, /if \(lean > 0\.25\) [^\n]+/, ''), ['位置']],
  ['產品改成置中也照樣多要', (src) => replaceOnce(src, /alone \|\| style\.justifyContent === 'space-between'/, 'true'), ['位置']],
  ['跟標題平分這一排', (src) => replaceOnce(src, /flex min-w-0 max-w-full/, 'flex min-w-0 max-w-full flex-1'), ['太早收', '位置']],
  ['收到底還被旁邊擠窄', (src) => replaceOnce(src, /const floor = [^\n]+/, "const floor = ''"), ['凸出', '位置', '旁邊變了']],
  ['把旁邊當時的下限寫成數字', (src) => replaceOnce(src, /const floor = [^\n]+/, "const beside = nav.parentElement!.querySelector<HTMLElement>('[data-least]')\n    const floor = beside ? `min(${needRef.current[0]}px, 100% - ${Number(beside.dataset.least) + 8}px)` : ''"), ['凸出', '位置', '旁邊變了']],
  ['最窄寫成外層的比例', (src) => replaceOnce(src, /const floor = [^\n]+/, "const floor = last ? `min(${Math.ceil(last)}px, 100%)` : ''"), ['凸出', '旁邊變了']],
  ['寬是 0 就當成整塊藏著', (src) => replaceOnce(src, /!nav\.getClientRects\(\)\.length/, 'nav.clientWidth === 0'), ['放不回來']],
]
// 沒有建置 → MISSING-BUILD exit 2(缺前置;lib/launch-browser.mjs 的共用標記與退出碼,2026-09-25 統一寫法,待辦總帳 C5)
requireStorybookBuild(join(STATIC, 'index.json'))
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const BASE = server.origin
const report404 = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }

// 起不了 Chromium:一般環境 SKIPPED-ENV exit 0;GOVERNANCE_BROWSER_REQUIRED=1 的 CI 瀏覽器 job → exit 1(lib/launch-browser.mjs)
const browser = await launchBrowserOrSkip({}, {
  cleanup: () => server.stop(),
  hint: '請於可開瀏覽器環境執行 npm run test:pagination-invariants 補驗。',
})

const controls = []
const findings = []
const record = (id, desc, pass, detail) => { findings.push({ id, pass }); console.log(`${pass ? '✅' : '❌'} ${id} ${desc}${detail ? ` — ${detail}` : ''}`) }

try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } })
  // 開 story:等 Storybook 回報渲染完成、畫面健康、分頁列出現、字型載完(字寬決定換不換行)才量
  // (取代舊的 networkidle —— 那只是「已渲染」的代理)。**刻意不等版面靜止(settleFrames)**:
  // P5 本身就是「收斂不抖」的斷言,先等到靜止才量會讓 P5 恆真,還會把「量測 → setState 來回跳」的產品 bug
  // 誤標成儀器失效。階梯在掛載時由 layout effect 同步收斂(見檔頭),渲染完成當下就該是終態。
  await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(STORY_ID)}&viewMode=story`, {
    waitFor: 'nav[aria-label="分頁"]', notFound: server.notFound,
  })

  const snap = () => page.evaluate(() => {
    const navs = [...document.querySelectorAll('nav[aria-label="分頁"]')]
    return navs.map((nav) => {
      const span = nav.querySelector('span')
      const ul = nav.querySelector('ul')
      const sel = nav.querySelector('[role="combobox"],button[aria-haspopup],select')
      const rect = span ? span.getBoundingClientRect() : null
      const lh = span ? (parseFloat(getComputedStyle(span).lineHeight) || 20) : 20
      const items = ul ? [...ul.querySelectorAll('li')] : []
      // 頁碼格位 = 扣掉頭尾兩顆上下頁鈕
      const slots = Math.max(0, items.length - 2)
      const numeric = items.filter((li) => /^\d+$/.test((li.textContent || '').trim())).length
      return {
        container: +nav.parentElement.getBoundingClientRect().width.toFixed(0),
        infoLines: rect && rect.height > 0 ? Math.round(rect.height / lh) : 0,
        hasInfo: !!(span && (span.textContent || '').trim()),
        slots,
        numericButtons: numeric,
        hasPrevNext: items.length >= 2,
        hasSizer: !!sel,
        scrolls: nav.scrollWidth > nav.clientWidth + 0.5,
      }
    })
  })

  const first = await snap()
  // P5 的量測定義本身:隔兩個影格再量一次,看階梯有沒有來回跳
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const second = await snap()
  // 資訊文字、每頁筆數選單都是中文,字多寬決定降到哪一階(BL-276)。量完兩次才確認,不擋在 P5 的兩次量測之間
  const font = await probeCjkFont(page)
  if (!font.ok) throw new InstrumentError(describeCjkFont(font))

  record('P0', `找到 ${first.length} 個分頁列(story 應有 5 個)`, first.length >= 5, JSON.stringify(first.map((f) => f.container)))

  const wrappedIn = (list) => list.filter((f) => f.infoLines > 1), wrapped = wrappedIn(first)
  record('P1', '資訊文字永遠不超過一行', wrapped.length === 0,
    wrapped.length ? `容器 ${wrapped.map((w) => `${w.container}px(${w.infoLines} 行)`).join(' / ')}` : `最多 ${Math.max(...first.map((f) => f.infoLines))} 行`)

  // 由寬到窄排序後,四個特徵只能單調變「省」
  const byWidth = [...first].sort((a, b) => b.container - a.container)
  const rank = (f) => [f.hasSizer ? 1 : 0, f.slots, f.hasInfo ? 1 : 0, f.scrolls ? 0 : 1]
  let monoBad = null
  for (let i = 1; i < byWidth.length; i++) {
    const prev = rank(byWidth[i - 1]), cur = rank(byWidth[i])
    if (cur.some((v, k) => v > prev[k])) { monoBad = { at: byWidth[i].container, prev, cur }; break }
  }
  record('P2', '階梯單調(愈窄只會愈省,不回頭)', monoBad === null, monoBad ? JSON.stringify(monoBad) : `${byWidth.map((f) => f.container).join(' → ')}`)

  const degraded = first.filter((f) => f.numericButtons === 0 || !f.hasPrevNext)
  record('P3', '每一階都還是數字頁碼(不退化成純上下頁 / n-of-N)', degraded.length === 0,
    degraded.length ? `容器 ${degraded.map((d) => d.container).join('/')} 沒有數字鈕` : `最少 ${Math.min(...first.map((f) => f.numericButtons))} 顆數字鈕`)

  const distinct = new Set(first.map((f) => JSON.stringify(rank(f)))).size
  record('P4', '階梯真的有動(否則本閘空轉)', distinct >= 3, `走過 ${distinct} 個不同的階`)

  const unstable = first.map((f, i) => JSON.stringify(rank(f)) !== JSON.stringify(rank(second[i])) ? f.container : null).filter(Boolean)
  record('P5', '收斂不抖(隔一個 rAF 再量結果相同)', unstable.length === 0, unstable.length ? `容器 ${unstable.join('/')} 在兩次量測間改變` : 'stable')

  // P6:先量階梯裡還帶選單的那幾份(預設字),再開換字範例量英 / 德 / 日
  const ladderSizers = (await measureSizers(page, 'nav[aria-label="分頁"]')).filter((s) => s.sizer)
  if (SELFTEST) {
    // 對照組:把資訊文字的寬度壓到必然換行。P1 量的是 rect.height / lineHeight,
    // 所以這一注入正是它該抓到的形狀 —— 抓不到就代表這支閘的綠燈是零證據。
    // 寬要蓋得過行內樣式:少掉的寬,分頁列會從第一塊要回來(「窄容器階梯」),不蓋過就等於沒弄壞。
    await page.addStyleTag({ content: 'nav[aria-label="分頁"] > span { display:inline-block; width:24px !important; min-width:0 !important; white-space:normal !important; }' })
    // 元素早已在畫面上;等兩個影格讓注入的樣式套上版面再量
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const squeezed = wrappedIn(await snap())
    controls.push({ name: 'P1 資訊文字壓到必然換行', caught: squeezed.length > 0, detail: squeezed.map((w) => `${w.container}px(${w.infoLines} 行)`).join(' / ') || '沒有紅' })
  }
  await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(LOCALIZED_STORY_ID)}&viewMode=story`, {
    waitFor: 'nav [data-field-mode]', notFound: server.notFound,
  })
  const localizedSizers = (await measureSizers(page, 'nav')).filter((s) => s.sizer)
  const sizers = [...ladderSizers, ...localizedSizers]
  const blind = sizers.filter((s) => s.clippers === 0)
  const cutIn = (list) => list.filter((s) => s.clipped.length > 0 || s.overflow > 0.5), cut = cutIn(sizers)
  const p6Blind = localizedSizers.length < 3 || blind.length > 0
  record('P6', '每頁筆數選單依內容寬、不截字(預設字 + 英 / 德 / 日)', !p6Blind && cut.length === 0,
    p6Blind
      ? `量不到:換字範例找到 ${localizedSizers.length} 個選單(應有 3 個)、${blind.length} 個選單裡沒有會裁字的元素 —— 這次看不到截字,不算通過`
      : cut.length
        ? cut.map((s) => `「${s.label}」${s.clipped.map((c) => `內容 ${c.scroll}px > 可見 ${c.client}px`).join('、')}${s.overflow > 0.5 ? ` 溢出分頁列 ${s.overflow}px` : ''}`).join(' / ')
        : `${sizers.length} 個選單都沒裁字(${sizers.map((s) => s.label).join(' / ')})`)
  if (SELFTEST) {
    const css = await page.addStyleTag({ content: SELFTEST_FIXED_WIDTH_CSS })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const fixed = cutIn((await measureSizers(page, 'nav')).filter((s) => s.sizer))
    controls.push({ name: 'P6 每頁筆數選單的寬蓋回 7rem(修前)', caught: fixed.length > 0, detail: fixed.map((s) => s.label).join(' / ') || '沒有紅' })
    await css.evaluate((e) => e.remove())
  }
  const { rows: lateRows, drawn, mounted } = await measureLateData(page)
  const p7Bad = p7Problems(lateRows)
  record('P7', '0 筆之後才有資料:容器變窄照樣降階(與一開始就有資料的那份相同)', p7Bad.length === 0,
    p7Bad.length ? p7Bad.map((r) => `容器 ${r.width}:子元素寬 ${JSON.stringify(r.late.kids)}${r.late.overflow ? '(超出)' : ''},應為 ${JSON.stringify(r.always.kids)}`).join(' / ') : `容器 ${P7_WIDTHS.join(' / ')} 都相同`)

  if (SELFTEST) {
    const once = p7Problems((await measureLateData(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', refObjectMutant))).rows)
    controls.push({ name: 'P7 量測器只在掛載時掛一次(修前)', caught: once.length > 0, detail: once.map((r) => `容器 ${r.width}`).join(' / ') || '沒有紅' })
  }
  const p24Bad = ([opened, again]) => opened === again ? '' : `打開時問了 ${opened} 次字,外層再畫一次只問 ${again} 次 —— 打開時整條多畫了`
  record('P24', '打開時整條只畫一次(放得下、不用收的那一列)', !p24Bad(drawn), p24Bad(drawn) || `打開、再畫一次各問 ${drawn[1]} 次字`)
  const p25Bad = (over) => over.flatMap((px, i) => (px > 0.5 ? [`第 ${i + 1} 列超出 ${px}px`] : [])).join('、')
  record('P25', '同一次掛上好幾列、一開始就放不下:掛上那一刻每一列都收好了', !p25Bad(mounted), p25Bad(mounted) || `${P25_ROWS} 列、容器 300`)
  const content = await measureContentChange(page)
  const p8Bad = p8Problems(content)
  record('P8', '內容變短會放回完整形態;只翻頁不換階', p8Bad.shrink.length + p8Bad.turn.length === 0,
    [...p8Bad.shrink, ...p8Bad.turn].join(' / ') || [...content.shrink.map((r) => `${r.name} @${r.width}`), `翻頁 @${content.turn.width}`].join('、'))
  const density = await measureDensity(page)
  const p10Bad = p10Problems(density)
  record('P10', '外層換密度再換回來:每一種寬都跟重新掛上的相同,中間不來回跳', p10Bad.length === 0, p10Bad.join(' / ') || `${density.switches.length} 次切換 × 111 種寬`)
  const p11Bad = p11Problem(content)
  record('P11', '翻過頁之後外層把密度寫回同一個值:不換階', !p11Bad, p11Bad || `容器 ${content.turn.width}:${content.turn.after}`)
  const p13Bad = p13Problem(content)
  record('P13', '只換間距:照新的間距換階(與一開始就用這個間距的那份相同)', !p13Bad, p13Bad || content.spaced.map((r) => `${r.from} → ${r.to} @${r.width}:${r.before.length} 塊 → ${r.after.length} 塊`).join('、'))
  const { rows: held, turned } = await measureHeldFocus(page)
  const p14Bad = p14Problems(held)
  record('P14', '焦點停在會被收掉的那一顆:縮窄或換成寬鬆之後交給旁邊還在的,不掉到 body', p14Bad.length === 0, p14Bad.join(' / ') || `停過 ${held.length} 次、其中 ${held.filter((r) => r.gone).length} 次那一顆被收掉`)
  record('P15', '藏起來再切回來(一開始就藏著、藏著時換內容 / 密度 / 語言 / 翻頁、翻過頁之後):畫出來的第一格就對', density.hidden.length === 0, density.hidden.join(' / ') || '7 種情況 × 有總筆數與選單 / 只有頁碼 × 111 種寬')
  const p16Bad = p16Problems(turned)
  record('P16', '產品從外面換頁、筆數變少:焦點交給目前頁;自己點的留在原處、焦點不在分頁列裡不搶', p16Bad.length === 0, p16Bad.join(' / ') || `${turned.length} 種,其中 ${turned.filter((r) => r.gone).length} 種那一顆不見了`)
  const othersBad = await measureHiddenOthers(page)
  record('P17', '捲動箭頭、選單鈕、輪播圓點與月曆藏起來再切回來:畫出來的第一格就對,藏著的期間不重畫', othersBad.length === 0, othersBad.join(' / ') || '頁籤兩種、標籤列、輪播、月曆兩種檢視')
  const bareBad = await measureBare(page)
  record('P21', '沒有尺寸通知的環境(產品的單元測試):元件掛得上,不丟錯', bareBad.length === 0, bareBad.join(' / ') || '輸入類、標籤、提醒、選單、分頁、表格、操作列、頁籤、檔案檢視')
  const shownBad = await measureShown(page)
  record('P22', '露幾個照規格寫的數:分頁列 7 格 → 5 格 → 去掉頭尾;麵包屑超過 4 層只留頭尾', shownBad.length === 0, shownBad.join(' / ') || '分頁列 900 → 160;麵包屑三種寫法 × 4 / 5 / 8 / 14 層 × 寬 240 / 900')
  const places = await measurePlaces(page), placeBad = p23Problems(places)
  record('P23', '分頁列跟別的東西排在一起、寬跟著內容走:放不下就收、不凸出外層、站在原本那一邊;照規格寫的標題先縮到下限;旁邊變了也不凸出;變寬就放回來,跟那個寬重新打開的一樣;不往頁面丟「ResizeObserver loop」錯誤', placeBad.length === 0, placeBad.join(' / ') || places.rows.map((r) => `${r.place} ${r.looks} 種樣子`).join('、'))
  if (SELFTEST) {
    const PAGINATION = 'components/Pagination/pagination.tsx', said = (bad) => bad.join(' / ') || '沒有紅'
    // 每一種弄壞各自重新掛載、互不相干:分給幾個瀏覽器同時跑(原本一種接一種排在同一頁,2026-12-28 夜間因此撞滿單支 5 分)
    const jobs = [
      ...PLACE_MUTANTS.map(([name, apply, want]) => async (at) => {
        const bad = p23Problems(await measurePlaces(at, mutantFor(REPO_ROOT, PAGINATION, apply)))
        return { name: `排在一起:${name}`, caught: want.every((w) => bad.some((b) => b.startsWith(w))) && bad.every((b) => want.some((w) => b.startsWith(w))), detail: said(bad) }
      }),
      ...SHOWN.map(([name, file, apply, want, least]) => async (at) => {
        const bad = await measureShown(at, mutantFor(REPO_ROOT, file, apply))
        return { name: `露幾個:${name}`, caught: bad.length === least && bad.every((b) => want.some((w) => b.startsWith(w))), detail: said(bad) }
      }),
      async (at) => {
        const bad = p14Problems((await measureHeldFocus(at, mutantFor(REPO_ROOT, PAGINATION, HELD_FOCUS_MUTANT))).rows)
        return { name: '收掉之後不交出焦點(修前)', caught: ['縮窄', '換成寬鬆'].every((how) => bad.some((b) => b.startsWith(how) && b.includes('→「body」'))), detail: said(bad) }
      },
      ...[['從外面換頁不交出焦點(修前)', TURN_FOCUS_MUTANT, 5], ['焦點已經離開還是搶回來', TURN_STEAL_MUTANT, 1]].map(([name, mutant, least]) => async (at) => {
        const bad = p16Problems((await measureHeldFocus(at, mutantFor(REPO_ROOT, PAGINATION, mutant))).turned)
        return { name, caught: bad.length === least, detail: said(bad) }
      }),
      ...HIDDEN_OTHERS.flatMap(([name, file, guard, sync, plain, cases, syncFile = file]) => {
        const broken = (label, when, target, from, to) => async (at) => {
          const bad = await measureHiddenOthers(at, mutantFor(REPO_ROOT, target, (src) => replaceOnce(src, from, to)))
          return { name: `${name}:${label}`, caught: cases.every((c) => bad.some((b) => b.startsWith(`${when}(${c})`))), detail: said(bad) }
        }
        return [broken('藏著也量', '藏著的期間', file, guard, ''), broken('晚一格才畫', '一開始就藏著、第一次打開的第一格', syncFile, sync, plain)]
      }),
      ...BARE.map(([name, file, apply, want]) => async (at) => {
        const bad = await measureBare(at, mutantFor(REPO_ROOT, file, apply))
        return { name: `沒有尺寸通知:${name}`, caught: bad.length === want.length && want.every((w) => bad.some((b) => b.startsWith(`${w}:`))), detail: said(bad) }
      }),
      async (at) => {
        const { hidden } = await measureDensity(at, mutantFor(REPO_ROOT, PAGINATION, HIDDEN_MUTANT))
        return { name: '藏著也量(修前)', caught: hidden.some((b) => b.startsWith('翻過頁之後')), detail: said(hidden) }
      },
      async (at) => {
        const { hidden } = await measureDensity(at, mutantFor(REPO_ROOT, PAGINATION, LATE_SHOW_MUTANT))
        return { name: '切回來晚一格才收', caught: ['一開始就藏著', '藏著時換筆數', '藏著時換密度', '藏著時換語言'].every((what) => hidden.some((b) => b.startsWith(what))), detail: said(hidden) }
      },
      async (at) => {
        const bad = p11Problem(await measureContentChange(at, mutantFor(REPO_ROOT, PAGINATION, REWRITE_MUTANT)))
        return { name: '寫回同一個密度也清', caught: !!bad, detail: bad || '沒有紅' }
      },
      async (at) => {
        const bad = p10Problems(await measureDensity(at, mutantFor(REPO_ROOT, PAGINATION, DENSITY_MUTANT)))
        return { name: '換密度不清舊的寬(修前)', caught: DENSITY_ATTRS.every((attr) => bad.some((b) => b.startsWith(`${attr}=md`))), detail: said(bad) }
      },
      async (at) => {
        const bad = p13Problem(await measureContentChange(at, mutantFor(REPO_ROOT, PAGINATION, NO_SPACING_MUTANT)))
        return { name: '只換間距不重量(修前)', caught: !!bad, detail: bad || '沒有紅' }
      },
      async (at) => {
        const bad = p13Problem(await measureContentChange(at, mutantFor(REPO_ROOT, PAGINATION, KEPT_SPACING_MUTANT)))
        return { name: '照樣放得下就沿用,沒有比間距', caught: !!bad, detail: bad || '沒有紅' }
      },
      async (at) => {
        const bad = p24Bad((await measureLateData(at, mutantFor(REPO_ROOT, PAGINATION, OPEN_TWICE_MUTANT))).drawn)
        return { name: '打開時整條畫兩次(修前)', caught: !!bad, detail: bad || '沒有紅' }
      },
      async (at) => {
        const bad = p25Bad((await measureLateData(at, mutantFor(REPO_ROOT, PAGINATION, MANY_SKIPPED_MUTANT))).mounted)
        return { name: '別列替它量時還沒接上,就當成量過了', caught: Array.from({ length: P25_ROWS }, (_, i) => `第 ${i + 1} 列`).every((w) => bad.includes(w)), detail: bad || '沒有紅' }
      },
      ...P8_MUTANTS.map(([name, apply, expect]) => async (at) => {
        const bad = p8Problems(await measureContentChange(at, mutantFor(REPO_ROOT, PAGINATION, apply)))
        return { name, caught: expect(bad), detail: said([...bad.shrink, ...bad.turn]) }
      }),
    ]
    await runLanes({ items: jobs, lanes: lanesFromArgs(), ...pageLanes({ launch: () => launchBrowser(), openPage: (at) => at.newPage({ viewport: { width: 1000, height: 900 } }) }), run: (job, { page: at }) => job(at), onResult: (result) => controls.push(result) })
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.error(`✗ pagination-narrow-ladder:儀器失效(P7–P25)—— ${error.message}`)
    await browser.close()
    await server.stop()
    process.exit(2)
  }
  if (error instanceof StoryRenderInstrumentError) {
    // 沒量到 ≠ 沒問題:story 開不起來是儀器失效(exit 2),點名 story、列同源 404,不是產品裁決,也絕不算通過(selftest 亦同)
    console.error(`✗ ${error.message}`)
    report404()
    console.error('✗ pagination-narrow-ladder:儀器失效 —— 這次什麼都沒量到')
    await browser.close()
    await server.stop()
    process.exit(2)
  }
  report404()
  throw error
} finally {
  await browser.close()
  await server.stop()
}
const failed = findings.filter((f) => !f.pass)

if (SELFTEST) {
  // 現況一條都不能紅,弄壞的每一個都要被抓到、一個都不能少跑
  for (const m of controls) console.log(`${m.caught ? '✓' : '✗'} 對照「${m.name}」${m.caught ? '被抓到' : '沒被抓到'}:${m.detail}`)
  const want = P8_MUTANTS.length + 14 + HIDDEN_OTHERS.length * 2 + BARE.length + SHOWN.length + PLACE_MUTANTS.length
  const missed = controls.filter((m) => !m.caught).map((m) => m.name)
  const good = !failed.length && !missed.length && controls.length === want
  console.log(good
    ? `\n✓ 現況 ${findings.length} 條都過;弄壞 ${want} 種各自被抓到,量具會紅`
    : `\n✗ 現況紅 ${failed.map((f) => f.id).join(',') || '0 條'};沒被抓到 ${missed.join('、') || '0 種'};對照跑了 ${controls.length} / ${want} 種`)
  if (!good) report404()
  process.exit(good ? 0 : 1)
}

console.log(failed.length ? `\n✗ pagination-narrow-ladder ${failed.length} 條失敗` : `\n✅ pagination-narrow-ladder-invariant PASS`)
if (failed.length) report404()
process.exit(failed.length ? 1 : 0)
