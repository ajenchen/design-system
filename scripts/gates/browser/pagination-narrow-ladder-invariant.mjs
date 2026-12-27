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
 *   P9 畫好之後字型檔才到、換成更寬的字(BL-1292):容器沒動,要跟一開始就用這個字的那份一樣(降同一階)。
 *   P10 外層換密度再換回來:整頁直接改屬性、外層區塊由 React 重畫改,三種密度屬性,111 種寬,每次換完都要跟在那個密度下重新掛上的一樣;
 *      換的那 12 個影格裡同一份不來回跳。
 *   P11 翻過頁之後,外層把密度屬性寫回同一個值:不換階(下一頁鈕不會在指標底下移走)。
 *   P12 同一件事在圖表的座標字上(chart.spec.md「邊界案例」):Recharts 把量過的字寬存在整頁共用的快取,字型檔晚到不會重量。放在這裡是跟 P9 共用同一套
 *      晚到的字與做法。兩種先後都量:圖表在畫面上時載完、載完當下沒有圖表而之後才掛上。x 軸的字不互疊、依內容寬的 y 軸不切字。
 *   P13 畫好之後才換密度、只有間距變(BL-1316):變大、變小都要跟一開始就用這個間距的那份一樣。
 *   P14 焦點停在會被收掉的那一顆(每頁筆數選單、頭尾與鄰近頁碼):縮窄容器、換成寬鬆密度之後,焦點交給還在的下一顆、沒有才上一顆,不掉到 body(BL-1331)。
 *      整列每一顆各停一次;還在的那幾顆焦點留在原處。
 *   P15 整塊藏起來(切到別的分頁)再切回來:畫出來的第一格就要對,不先用別的階畫一格。一開始就藏著、藏著時換筆數 / 密度 / 語言 / 翻頁也一樣;翻過頁之後藏起來再切回來,不趁機換階。
 *      直接改外層的 display、不經 React 重畫;第一格在分頁列的尺寸通知之後、繪製之前讀。
 *   P16 產品從外面換頁、筆數變少,握著焦點的頁碼不見了:焦點交給目前頁,不掉到 body。使用者自己點頁碼、按上一頁 / 下一頁:焦點留在按的那一顆;焦點在外面或已經離開:不搶(BL-1352)。
 *   P17 同一件事(P15)在捲動箭頭 / 選單鈕(Tabs、ChipGroup)、輪播圓點與月曆的「+N」上:切走再切回、一開始就藏著,畫出來的第一格就對;藏著的期間不重畫。
 *   P18 同一件事在滑桿的把手與圖表上(BL-1360):兩個都是第三方零件自己量大小,藏著時記成 0、切回來晚一格才改(把手偏最多半顆、整張圖不見、圖例不留位置)。
 *      量的是位置:把手、座標軸、長條與圖例,切回來的第一格要跟一直看得到的那份相同;圖例、提示框與圖的先後也要一樣(排錯的話圖例會疊在提示框上面)。
 *   P19 同一件事在檔案檢視的圖片上(BL-1387):縮放套件與我們自己都在容器變 0 時搬圖,切回來會滑一段,手動放大過的還會停在錯的地方。
 *   P20 放不下就收起來的東西,畫好之後字型檔才到、字變窄了:工具列只剩圖示的換回字、收進「⋯」的放回來、行事曆的檢視切換、頁籤的尾端插槽、
 *      分頁列的總筆數,都要跟一開始就用這個字的那份一樣。不相干的字型不重量(按鈕不重掛);工具列的浮層裡正在打字時不量(按鈕換掉重掛,游標可能不見),關上再補。收著的、只剩圖示的沒有尺寸通知,只有「字型載完」叫得到。寬現算:舊的字放不下、窄的字放得下的中間。
 *   P21 沒有尺寸通知的環境(產品的單元測試:`ResizeObserver` / `IntersectionObserver` / `matchMedia` / `document.fonts` 都沒有):掛得上、重畫、拆掉都不丟錯。
 *      cmdk(打開的下拉)、Radix 的滑桿、輪播套件自己沒有就會丟,不在這一條裡。
 *
 * --selftest 另把 P7 的量測器改回只在掛載時掛一次(修前),必紅;P8 兩個對照:內容換了不清舊的寬(修前)、翻頁也算換內容,各紅自己那一半;P9 的對照:載完不重量(修前);P10 的對照:換密度不清舊的寬(修前);P11 的對照:每次寫都清;P12 五個對照:座標字整個不見、不聽(修前)、快取沒擠乾淨、座標軸沒重排、之後才掛的沒清;P13 的對照:只換間距不重量(修前);P14 的對照:收掉之後不交出焦點(修前);P15 的對照:藏著也量(修前)、切回來晚一格才收;P16 的對照:從外面換頁不交出焦點(修前)、焦點已經離開還是搶回來;P17 八個對照:四個檔各拿掉「藏著不量」與「當場重畫」。
 * --selftest 兩個對照組:P1 = 資訊文字壓到必然換行;P6 = 把選單寬蓋回修前的 7rem(`w-28` 的值)。兩格都要紅才算儀器會紅。
 *
 * 沙箱起不了 Chromium → SKIPPED-ENV(exit 0),請在可開瀏覽器的環境(CI)補驗。
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**量的是容器不是視窗。**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「字型檔載完也清掉重量:先前的寬是用備用字型量的」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「外層換了密度也清掉重量:先前的寬是照舊密度量的」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「字型檔比圖表晚到時,座標字照新的字寬重排」
 * @implements packages/design-system/src/components/Chart/chart.spec.md#邊界案例 「切回來的第一格就畫好座標、格線與圖例」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#畫布自適應(container resize reflow,2026-07-08 codify — 原只活在 code 註解) 「圖留在藏之前的倍率與位置;再出現的第一格就在那裡」
 * @implements packages/design-system/src/components/Slider/slider.spec.md#視覺規格(單一組,不隨 size 變) 「整塊藏起來(分頁、收合區塊)再切回來:切回來的第一格把手就在該在的位置。」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**焦點停在被收掉的那一顆上**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**產品從外面換頁(或筆數變少),握著焦點的頁碼不見了**」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#完整形態 「- **每頁筆數選單依內容寬**(2026-12-20 BL-751):寬度軸 = `width="hug"`(`../Field/field-controls.spec.md`「寬度軸」),觸發鈕寬 = 目前那一項的字 + 箭頭 + 內距,經下方「換字」換成英 / 德 / 日等較長的字也不截斷、不出省略號;修前寫死 112px(`w-28`),長字被省略號吃掉。」
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#邊界案例 「| 先 0 筆、資料到了才出現 | 照「窄容器階梯」量容器:出現那一刻開始量,之後容器變窄變寬照樣換階,跟一開始就有資料的相同 |」
 */
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce, wideTestFont } from '../../lib/ds-source-harness.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SELFTEST = process.argv.includes('--selftest')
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
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
function App() {
  const [total, setTotal] = React.useState(0)
  window.__setTotal = setTotal
  const bar = (id, count) => <div id={id} style={{ width: 900 }}><Pagination total={count} page={5} pageSize={20} onPageChange={() => {}} onPageSizeChange={() => {}} pageSizeOptions={[20, 50]} /></div>
  return <main id="ready" style={{ minHeight: 1 }}>{bar('late', total)}{bar('always', 400)}</main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
const P7_WIDTHS = [900, 420, 300]
/** 回傳每個寬度 { width, late, always };late / always = 每個子元素的寬 + 有沒有超出容器 */
async function measureLateData(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: LATE_DATA_HARNESS, harnessName: 'pagination-late-data-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [LATE_DATA_HARNESS] }) })
    if (await page.locator('#late nav').count()) throw new InstrumentError('0 筆時不該有分頁列')
    await page.evaluate(() => window.__setTotal(400))
    await page.waitForSelector('#late nav')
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
    return rows
  } finally { dispose() }
}
/** 修前的寫法:量測器拿 ref 物件,只在第一次掛載時掛得上(ref 換了元素不會重跑 effect) */
const refObjectMutant = (src) => [
  [/function useNarrowTier\(nav: HTMLElement \| null, /, 'function useNarrowTier(navRef: React.RefObject<HTMLElement | null>, '],
  [/if \(!nav\) return\n(\s*)if \(nav\.children/, 'const nav = navRef.current\n$1if (!nav) return\n$1if (nav.children'],
  [/if \(!nav( \|\| typeof ResizeObserver === 'undefined')\) return\n(\s*)const ro/, 'const nav = navRef.current\n$2if (!nav$1) return\n$2const ro'],
  [/nav(\?\.contains\([^\n]*\n {2}\}, )\[nav\]\)/, 'navRef.current$1[navRef])'],
  [/(goTo\(t - 1\)\n {2}\}, )\[nav\]\)/, '$1[navRef])'],
  [/\}, \[nav, measure\]\)/, '}, [navRef, measure])'],
  [/const \[nav, setNav\] = React\.useState<HTMLElement \| null>\(null\)/, 'const nav = React.useRef<HTMLElement | null>(null)'],
  [/useComposedRefs<HTMLElement>\(setNav, ref\)/, 'useComposedRefs<HTMLElement>(nav, ref)'],
].reduce((out, [from, to]) => replaceOnce(out, from, to), src)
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
  return <div id={id} style={{ width: 2000 }}><Pagination showTotal total={c.total} pageSize={c.pageSize} page={c.page} pageSizeOptions={[20, 500]} labels={words(c.sizer)} onPageChange={() => {}} onPageSizeChange={() => {}} /></div>
}
function App() {
  const [scene, setScene] = React.useState(null)
  window.__set = setScene
  if (!scene) return <main id="ready" style={{ minHeight: 1 }} />
  const { name, changed } = scene
  if (name === 'turn') return <main><Bar id="long" c={{ ...LONG['總筆數變少'], page: changed ? 1 : LAST / 2 }} /><Bar id="short" c={LONG['總筆數變少']} /></main>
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
    // P9:畫好之後字型檔才到。short 在字到了之後重新掛一份 = 一開始就用這個字
    await set({ name: '換成較短的字', changed: true })
    const lateWidth = Math.ceil(await natural('long')) + 8
    await setWidth(lateWidth)
    const lateBefore = await read('long')
    await page.evaluate(async (data) => { const face = new FontFace('Roboto', `url(data:font/woff2;base64,${data})`, { weight: '100 900', sizeAdjust: '150%' }); document.fonts.add(face); window.__lateFont = face; await face.load() }, wideTestFont())
    await settle()
    const late = { width: lateWidth, before: lateBefore, after: await read('long') }
    await page.evaluate(() => window.__set(null)); await settle(); await set({ name: '換成較短的字', changed: true }); await setWidth(lateWidth)
    late.want = await read('long')
    await page.evaluate(() => document.fonts.delete(window.__lateFont)); await settle()
    // P13:只換間距。容器剛好放得下標準間距;寬鬆間距多幾 px 就放不下
    const spaced = []
    const tier = async (value) => { await page.evaluate((v) => document.documentElement.setAttribute('data-layout-space', v), value); await settle() }
    for (const [from, to] of [['md', 'lg'], ['lg', 'md']]) {
      const mount = async (value) => { await page.evaluate(() => window.__set(null)); await tier(value); await set({ name: '換成較短的字', changed: true }) }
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
    return { shrink, late, spaced, turn: { width, before, after, rewritten } }
  } finally { dispose() }
}
const p9Problem = ({ late }) => {
  if (JSON.stringify(late.before) === JSON.stringify(late.want)) throw new InstrumentError(`P9:容器 ${late.width}px 換上寬字之後該有的樣子跟之前一樣 —— 量不到`)
  return JSON.stringify(late.after) === JSON.stringify(late.want) ? '' : `容器 ${late.width}:子元素寬 ${JSON.stringify(late.after)},應為 ${JSON.stringify(late.want)}`
}
const p11Problem = ({ turn }) => (turn.rewritten.every((v) => v === turn.after) ? '' : `容器 ${turn.width}:${[turn.after, ...turn.rewritten].join(' → ')}`)
// 每次寫都清(沒有看排版條件有沒有變)
const REWRITE_MUTANT = (src) => replaceOnce(src, /watchSpacing\(\[nav\], measure\)/, 'watchSpacing([nav], () => { needRef.current = []; measure() })')
const LATE_FONT_MUTANT = (src) => replaceOnce(src, /onFontsLoaded\(\(\) => \{\n[\s\S]*?\n {4}\}\)/, '() => {}')
// P12:四個長日期用備用字放得下、放大 150% 就擠不下;y 軸依內容寬
const CHART_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Bar, BarChart, XAxis, YAxis } from 'recharts'
import { ChartContainer } from '@/design-system/components/Chart/chart'
function App() {
  const [year, setYear] = React.useState(null)
  window.__year = setYear
  return <main id="ready" style={{ width: 432, minHeight: 1 }}>{year && <ChartContainer key={year} config={{ sales: { label: '營收', color: 'var(--chart-1)' } }}>
    <BarChart data={['7 July ', '8 August ', '9 Sept ', '10 Oct '].map((day) => ({ day: day + year, sales: 5000000 + year }))}>
      <XAxis dataKey="day" /><YAxis width="auto" /><Bar dataKey="sales" isAnimationActive={false} />
    </BarChart>
  </ChartContainer>}</main>
}
createRoot(document.getElementById('root')).render(<App />)
`
/** 回傳 { live, later },各 = { before, after };before / after = { labels, overlap, cut } */
async function measureChartLateFont(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: CHART_HARNESS, harnessName: 'chart-late-font-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  // 重量 = 圖表自己的 store 隔格通知 + 還原 + y 軸改寬再排一次,等 24 個影格
  const settle = () => page.evaluate(() => new Promise((done) => { let n = 24; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() }))
  const show = async (year) => { await page.evaluate((y) => window.__year(y), year); if (year) await page.waitForSelector('.recharts-xAxis-tick-labels text'); await settle() }
  const read = () => page.evaluate(() => {
    const box = (sel) => [...document.querySelectorAll(sel)].map((el) => el.getBoundingClientRect())
    const x = box('.recharts-xAxis-tick-labels text'), y = box('.recharts-yAxis-tick-labels text'), svg = document.querySelector('svg.recharts-surface').getBoundingClientRect()
    return { labels: x.length, overlap: Math.round(Math.max(...x.slice(1).map((r, i) => x[i].right - r.left))), cut: Math.round(svg.left - Math.min(...y.map((r) => r.left))) }
  })
  const loadFont = async () => {
    await page.evaluate(async (data) => { const face = new FontFace('Roboto', `url(data:font/woff2;base64,${data})`, { weight: '100 900', sizeAdjust: '150%' }); document.fonts.add(face); window.__lateFont = face; await face.load() }, wideTestFont())
    await settle()
  }
  const dropFont = () => page.evaluate(() => document.fonts.delete(window.__lateFont))
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [CHART_HARNESS] }) })
    const out = {}
    await show(2026)
    out.live = { before: await read() }
    await loadFont()
    out.live.after = await read()
    await show(null); await dropFont(); await show(2027)
    out.later = { before: await read() }
    await show(null); await loadFont(); await show(2027)
    out.later.after = await read()
    await dropFont()
    for (const [name, { before }] of Object.entries(out)) if (before.labels !== 4 || before.overlap > 0 || before.cut > 0) throw new InstrumentError(`P12「${name}」:用備用字時就不是四個都放得下 ${JSON.stringify(before)} —— 量不到`)
    return out
  } finally { dispose() }
}
// 一個都不剩就沒有「疊」可量,不算通過
const p12Problems = (rows) => Object.entries(rows).filter(([, { after }]) => after.labels < 2 || after.overlap > 0 || after.cut > 0)
  .map(([name, { after }]) => `${name === 'live' ? '在畫面上時載完' : '載完才掛上'}:${after.labels} 個日期,最多疊 ${after.overlap}px,y 軸的字切掉 ${after.cut}px`)
const CHART_MUTANTS = [
  ['字型檔晚到不重量(修前)', (src) => replaceOnce(replaceOnce(src, /return onFontsLoaded\(\(\) => setRound\(fontLoads\)\)/, ''), /fontLoads \+= 1/, ''), 2],
  ['舊的字寬沒擠乾淨', (src) => replaceOnce(src, /TEXT_CACHE_SIZE = 2000/, 'TEXT_CACHE_SIZE = 2'), 2],
  ['座標軸沒重排', (src) => replaceOnce(src, /REMEASURE_NUDGE = 0\.01/, 'REMEASURE_NUDGE = 0'), 1],
  ['載完才掛上的沒清', (src) => replaceOnce(src, /cleared === fontLoads \? 0 : fontLoads/, '0'), 1],
]
const p13Problem = ({ spaced }) => {
  for (const r of spaced) if (JSON.stringify(r.before) === JSON.stringify(r.want)) throw new InstrumentError(`P13:容器 ${r.width}px,間距 ${r.from} 與 ${r.to} 該有的樣子一樣 —— 量不到`)
  return spaced.filter((r) => JSON.stringify(r.after) !== JSON.stringify(r.want)).map((r) => `間距 ${r.from} → ${r.to}(容器 ${r.width}):子元素寬 ${JSON.stringify(r.after)},應為 ${JSON.stringify(r.want)}`).join(' / ')
}
const NO_SPACING_MUTANT = (src) => replaceOnce(src, /watchSpacing\(\[nav\], measure\)/, '() => {}')
const p8Problems = ({ shrink, turn }) => ({
  shrink: shrink.filter((r) => JSON.stringify(r.after) !== JSON.stringify(r.want)).map((r) => `${r.name}(容器 ${r.width}):子元素寬 ${JSON.stringify(r.after)},應為 ${JSON.stringify(r.want)}`),
  turn: turn.before === turn.after ? [] : [`翻頁(容器 ${turn.width}):${turn.before} → ${turn.after}`],
})
const P8_MUTANTS = [
  ['內容換了不清舊的寬(修前)', (src) => replaceOnce(src, /React\.useLayoutEffect\(\(\) => \{ needRef\.current = \[\] \}, \[contentKey\]\)/, ''), (bad) => bad.shrink.length === 3 && bad.turn.length === 0],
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
const LATE_SHOW_MUTANT = (src) => replaceOnce(src, /new ResizeObserver\(\(\) => flushSync\(measure\)\)/, 'new ResizeObserver(() => measure())')
const HIDDEN_MUTANT = (src) => replaceOnce(src, /if \(nav\.clientWidth === 0\) return/, '')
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
const TURN_STEAL_MUTANT = (src) => replaceOnce(src, /if \(!slot && nav\?\.contains\(document\.activeElement\)\)/, 'if (!slot)')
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
const HIDDEN_OTHERS = [
  ['輪播的圓點', 'components/Carousel/carousel.tsx', /watchResize: \(embla\) => isLaidOut\(embla\.rootNode\(\)\), /, /=> flushSync\(\(\) => onReInit\(a\)\)/, '=> onReInit(a)', ['輪播']],
  ['捲動箭頭與選單鈕', 'hooks/use-overflow-items.ts', /if \(el\.clientWidth === 0\) return/, /\n  flushSync\(\(\) => (\{ if \(inStep\(runs\)\) [^\n]*\})\)\n/, '\n  $1\n', ['頁籤,捲動', '頁籤,選單', '標籤列'], 'lib/in-step.ts'], // 整頁一起量,當場重畫的那一步在共用的檔(BL-1375)
  ['月曆的月檢視', 'components/Calendar/calendar-month-measure.ts', /if \(size\.width === 0\) return/, /\(\) => flushSync\(measure\)/, 'measure', ['月曆,月']],
  ['月曆的日檢視', 'components/Calendar/calendar-time-grid.tsx', /if \(outer === 0\) return/, /\(\) => flushSync\(measure\)/, 'measure', ['月曆,日']],
]
// P20:放不下就收起來的東西,畫好之後字型檔才到、字變窄了。收著的、只剩圖示的沒有尺寸通知。字用英文:換的那套字型只有英文
const LATE_NARROW_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Star } from 'lucide-react'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { Button } from '@/design-system/components/Button/button'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { Popover, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { Toolbar, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
const DAY = new Date(2026, 6, 15)
const icon = (name) => <Button variant="text" size="sm" iconOnly startIcon={Star} aria-label={name} />
const TYPING = '工具列的浮層裡在打字'
// 載完的是不相干的字型
const UNRELATED = ['工具列,不相干的字型', '工具列,換過一樣寬的字再載不相干的字型']
// 畫好之後按鈕換成同樣幾個字母、另一種順序:寬一樣,沒有尺寸通知
const Held = ({ rename }) => {
  const [name, setName] = React.useState('Rates Billing')
  React.useEffect(() => { if (rename) setName('Billing Rates') }, [rename])
  return <Toolbar aria-label="Tools"><ToolbarItem priority={1} fallback="iconOnly">{({ iconOnly, itemProps }) => <Popover><PopoverTrigger asChild><Button {...itemProps} variant="text" size="sm" startIcon={Star} iconOnly={iconOnly} aria-label={iconOnly ? name : undefined}>{iconOnly ? null : name}</Button></PopoverTrigger><PopoverContent><input data-held aria-label="Find" /></PopoverContent></Popover>}</ToolbarItem></Toolbar>
}
const rates = <ToolbarItem priority={1} fallback="iconOnly" menuItem={<DropdownMenuItem>Fulfillment rates</DropdownMenuItem>}>{({ iconOnly, itemProps }) => <Button {...itemProps} variant="text" size="sm" startIcon={Star} iconOnly={iconOnly} aria-label={iconOnly ? 'Fulfillment rates' : undefined}>{iconOnly ? null : 'Fulfillment rates'}</Button>}</ToolbarItem>
// 一開始只有名稱是中文的那一顆(換的字型沒有中文,它的字不會變寬變窄),有字的那一顆晚一步才來
const LateItem = () => {
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => setReady(true), [])
  return <Toolbar aria-label="Tools"><ToolbarItem priority={2} menuItem={<DropdownMenuItem>復原</DropdownMenuItem>}>{icon('復原')}</ToolbarItem>{ready && rates}</Toolbar>
}
const CASES = {
  [TYPING]: <Held />,
  [UNRELATED[0]]: <Held />,
  [UNRELATED[1]]: <Held rename />,
  '工具列,只剩圖示': <Toolbar aria-label="Tools">{icon('Undo')}{rates}</Toolbar>,
  '工具列,晚載入的按鈕': <LateItem />,
  '工具列,收進選單': <Toolbar aria-label="Tools">{icon('Undo')}{icon('Redo')}<ToolbarItem priority={1} menuItem={<DropdownMenuItem>Fulfillment rates</DropdownMenuItem>}><Button variant="text" size="sm">Fulfillment rates</Button></ToolbarItem></Toolbar>,
  '行事曆的檢視切換': <div style={{ height: 500 }}><Calendar defaultReferenceDate={DAY} today={DAY} events={[]} views={['month', 'week', 'agenda']} locale="en-US" todayLabel="Today" createLabel="New event" labels={{ viewMonth: 'Month grid', viewWeek: 'Week timeline', viewAgenda: 'Agenda list' }} /></div>,
  '頁籤的尾端插槽': <Tabs defaultValue="All"><TabsList endContent={({ overflowing }) => (overflowing ? null : <Button size="xs" variant="text">Create new view</Button>)}>{['All', 'Mine'].map((n) => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}</TabsList></Tabs>,
  // 只有五頁:頁碼鈕都是最小寬,字變窄了畫著的那一排寬不變
  '分頁列的總筆數': <Pagination total={90} showTotal labels={{ range: (a, b, n) => 'Showing ' + a + ' to ' + b + ' of ' + n + ' fulfillment records' }} />,
}
function App() {
  const [shown, setShown] = React.useState(null)
  window.__show = setShown
  window.__names = Object.keys(CASES).filter((name) => name !== TYPING && !UNRELATED.includes(name))
  window.__typing = TYPING
  window.__unrelated = UNRELATED
  return <main id="ready" style={{ minHeight: 1 }}>{shown && <div key={shown.key} data-late style={{ width: shown.width }}>{CASES[shown.name]}</div>}</main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
/** 回傳 { bad, widths }:在「舊的字放不下、窄的字放得下」的寬上畫好,窄的字才到,看得到的字要跟一開始就用窄的字的那份一樣。寬由兩種字各自全部攤開要多寬現算,不寫死;對照組沿用原始碼那一趟算好的 */
async function measureLateNarrow(page, mutate, widths) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: LATE_NARROW_HARNESS, harnessName: 'late-narrow-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [LATE_NARROW_HARNESS] }) })
    const { out: rows, blind: unseen, wrong, typing } = await page.evaluate(async ({ data, widths }) => {
      const settle = () => new Promise((done) => { let n = 6; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() })
      let face, key = 0
      const narrow = async (on) => {
        if (face) document.fonts.delete(face)
        face = on && new FontFace('Roboto', `url(data:font/woff2;base64,${data})`, { weight: '100 900', sizeAdjust: '60%' })
        if (on) { document.fonts.add(face); await face.load() }
        await settle()
      }
      const look = () => (document.querySelector('[data-late] [data-calendar-toolbar]') ?? document.querySelector('[data-late]')).innerText.replace(/\s+/g, ' ').trim()
      const draw = async (name, width) => { window.__show({ name, width, key: ++key }); await settle(); return look() }
      // 全部攤開要多寬:每次都重新掛一份,不受先寬後窄影響
      const roomFor = async (name) => {
        const all = await draw(name, 1600)
        let [low, high] = [60, 1600]
        while (high - low > 4) { const mid = Math.round((low + high) / 2); if (await draw(name, mid) === all) high = mid; else low = mid }
        return high
      }
      const out = []
      const between = async (name) => {
        if (widths) return widths[name]
        await narrow(false); const wide = await roomFor(name)
        await narrow(true); return Math.round((wide + await roomFor(name)) / 2)
      }
      for (const name of window.__names) {
        const width = await between(name)
        await narrow(true)
        const want = await draw(name, width)
        await narrow(false); const before = await draw(name, width)
        await narrow(true)
        out.push({ name, width, before, after: look(), want })
      }
      await narrow(false)
      // 不相干的字型載完、字沒變:浮層裡正在打字的游標還在,觸發鈕沒有被換掉重掛
      const button = () => document.querySelector('[data-late] [aria-haspopup]')
      const wrong = [], blind = []
      for (const [i, name] of window.__unrelated.entries()) {
        await draw(name, [60, 600][i])
        const was = button()
        if (Boolean(was.getAttribute('aria-label')) !== (i === 0) || (i === 1 && was.textContent !== 'Billing Rates')) { blind.push(name); continue }
        document.fonts.dispatchEvent(new Event('loadingdone')); await settle()
        if (button() !== was) wrong.push(`${name}(${[60, 600][i]}px):按鈕被換掉重掛`)
      }
      // 正在打字時字型才到:游標不動;關上之後補量,跟一開始就用這個字的一樣,焦點回按鈕
      const name = window.__typing, width = await between(name)
      await narrow(true); const want = await draw(name, width)
      await narrow(false); const before = await draw(name, width)
      button().click(); await settle(); document.querySelector('[data-held]')?.focus()
      const typing = () => document.activeElement?.hasAttribute('data-held') ?? false
      if (before === want || !typing()) blind.push(name)
      const held = button()
      await narrow(true); const kept = typing(), same = button() === held
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await settle(); await settle()
      const bad = [!kept && '輸入框的游標不見了', !same && '打字時按鈕被換掉重掛', look() !== want && `關上之後「${look()}」,應為「${want}」`, document.activeElement !== button() && '焦點沒回按鈕'].filter(Boolean).join('、')
      if (bad) wrong.push(`${name}(${width}px):${bad}`)
      await narrow(false)
      return { out, blind, wrong, typing: { [name]: width } }
    }, { data: wideTestFont(), widths })
    const blind = rows.filter((r) => r.before === r.want)
    if (blind.length) throw new InstrumentError(`P20:${blind.map((r) => `${r.name} ${r.width}px:「${r.before}」→「${r.want}」`).join('、')} —— 換了字也沒有東西放回來,量不到`)
    if (unseen.length) throw new InstrumentError(`P20:${unseen.join('、')} —— 浮層沒打開、游標沒放進輸入框,或那一顆的樣子不對,量不到`)
    return { bad: [...rows.filter((r) => r.after !== r.want).map((r) => `${r.name}(${r.width}px):「${r.after}」,應為「${r.want}」`), ...wrong], widths: { ...Object.fromEntries(rows.map((r) => [r.name, r.width])), ...typing } }
  } finally { dispose() }
}
const LATE_NARROW_HOOK = 'hooks/use-overflow-items.ts'
const LATE_NARROW = [
  ['收合沒有聽字型載完(修前)', LATE_NARROW_HOOK, (src) => replaceOnce(src, /onFontsLoaded\(\(\) => \{\n {6}const was = textPx\.current\n/, '((_: () => void) => () => {})(() => {\n      const was = textPx.current\n'), ['工具列,只剩圖示', '工具列,晚載入的按鈕', '工具列,收進選單', '行事曆的檢視切換', '工具列的浮層裡在打字']],
  ['重量時照用記著的寬', LATE_NARROW_HOOK, (src) => replaceOnce(src, / {6}formWidths\.current\.clear\(\)\n/, ''), ['工具列,只剩圖示', '工具列,晚載入的按鈕', '行事曆的檢視切換', '工具列的浮層裡在打字']],
  ['在浮層裡打字也馬上重量', LATE_NARROW_HOOK, (src) => replaceOnce(src, / {6}if \(restingFocusOf\([^\n]+\n/, ''), ['工具列的浮層裡在打字']],
  ['關上浮層之後沒有補量', LATE_NARROW_HOOK, (src) => replaceOnce(src, /return document\.addEventListener\('focusout', refitLater, \{ once: true \}\)/, 'return'), ['工具列的浮層裡在打字']],
  ['字沒有變寬變窄也重量', LATE_NARROW_HOOK, (src) => replaceOnce(src, / {6}if \(\[\.\.\.textPx\.current\]\.every\([^\n]+\) return\n/, ''), ['工具列,不相干的字型', '工具列,換過一樣寬的字再載不相干的字型']],
  ['換過一樣寬的字也當成變了', LATE_NARROW_HOOK, (src) => replaceOnce(src, /!was\.has\(text\) \|\| /, ''), ['工具列,換過一樣寬的字再載不相干的字型']],
  ['字的寬只在第一次記', LATE_NARROW_HOOK, (src) => replaceOnce(src, / {4}textPx\.current = readText\(textPx\.current\)\n/, '    if (!textPx.current.size) textPx.current = readText(textPx.current)\n'), ['工具列,晚載入的按鈕']],
  ['頁籤插槽沒有聽字型載完(修前)', 'components/Tabs/tabs-trailing.tsx', (src) => replaceOnce(src, /stops\.push\(onFontsLoaded\(\(\) => \{ tier = ''; sizes\.again\(\) \}\)\)/, ''), ['頁籤的尾端插槽']],
  ['頁籤插槽重量時照用記著的寬', 'components/Tabs/tabs-trailing.tsx', (src) => replaceOnce(src, /tier = ''; sizes\.again/, 'sizes.again'), ['頁籤的尾端插槽']],
  ['分頁列只看畫著的那一階變了沒有(修前)', 'components/Pagination/pagination.tsx', (src) => replaceOnce(src, /(onFontsLoaded\(\(\) => \{\n)( {6}needRef\.current = \[\]\n)/, '$1      if (Math.abs(widthOf(nav) - (needRef.current[tierRef.current] ?? 0)) <= 0.5) return\n$2'), ['分頁列的總筆數']],
]
// P18:P15 同一件事在滑桿與圖表上。圖表關掉進場動畫:動畫照樣從頭播,位置要停著才比得出來
const HIDDEN_PARTS_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Slider } from '@/design-system/components/Slider/slider'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@/design-system/components/Chart/chart'
const DATA = ['一月', '二月', '三月', '四月'].map((month, i) => ({ month, web: 40 + i * 20, app: 90 - i * 10 }))
const CONFIG = { web: { label: '網站', color: 'var(--color-chart-1)' }, app: { label: '應用程式', color: 'var(--color-chart-2)' } }
// 整站共用一份設定、只畫其中兩條:圖例的高要照真的畫出來的系列,不是照設定(名字夠長,全列會折行)
const SHARED = { ...CONFIG, ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['s' + i, { label: '第 ' + (i + 1) + ' 個很長的系列名稱', color: 'var(--color-chart-3)' }])) }
const chart = (legend, config = CONFIG) => <ChartContainer config={config}><BarChart data={DATA}><CartesianGrid vertical={false} /><XAxis dataKey="month" /><YAxis width="auto" /><ChartTooltip content={<ChartTooltipContent />} />{legend && <ChartLegend verticalAlign={legend} content={<ChartLegendContent />} />}<Bar dataKey="web" fill="var(--color-web)" isAnimationActive={false} /><Bar dataKey="app" fill="var(--color-app)" isAnimationActive={false} /></BarChart></ChartContainer>
function App() {
  const [epoch, setEpoch] = React.useState(0)
  window.__remount = () => setEpoch((n) => n + 1)
  return <main id="ready" key={epoch} style={{ width: 480, minHeight: 10 }}>
    <div data-case="滑桿"><Slider defaultValue={[25]} aria-label="音量" /></div>
    <div data-case="滑桿,區間"><Slider defaultValue={[0, 80]} aria-label="價格" /></div>
    <div data-case="滑桿,右到左"><Slider defaultValue={[10]} dir="rtl" aria-label="音量" /></div>
    <div data-case="圖表">{chart()}</div>
    <div data-case="圖表,圖例在下">{chart('bottom')}</div>
    <div data-case="圖表,圖例在上">{chart('top')}</div>
    <div data-case="圖表,設定比畫的多">{chart('bottom', SHARED)}</div>
  </main>
}
createRoot(document.getElementById('root')).render(<App />)
`
/** 回傳不對的 [說明]:切走再切回、一開始就藏著、寬收成 0 再打開、藏著時變寬,畫出來的第一格(尺寸通知之後、繪製之前)跟停下來之後的比 */
async function measureHiddenParts(page, mutate) {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: HIDDEN_PARTS_HARNESS, harnessName: 'hidden-parts-harness.tsx', mutate })
  mutate?.assertApplied()
  const { dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: await compileDsCss({ root: REPO_ROOT, extraSources: [HIDDEN_PARTS_HARNESS] }) })
    const { want, rows } = await page.evaluate(async () => {
      const root = document.getElementById('root')
      const settle = () => new Promise((done) => { let n = 16; const tick = () => (n-- ? requestAnimationFrame(tick) : done()); tick() })
      // 一份的樣子 = 把手、座標字、軸線、長條與圖例各在哪裡(相對自己那一份,取到 0.1px)
      const look = () => Object.fromEntries([...root.querySelectorAll('[data-case]')].map((el) => { const at = el.getBoundingClientRect(); return [el.dataset.case, [...[...el.querySelectorAll('[role="slider"], svg text, svg line, svg path, .recharts-legend-wrapper')].map((m) => m.getBoundingClientRect()).filter((r) => r.width || r.height).map((r) => [r.x - at.x, r.y - at.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(',')), [...(el.querySelector('.recharts-wrapper')?.children ?? [])].map((m) => m.getAttribute('class')).join(' → ')]] }))
      const first = (open) => new Promise((done) => { open(); const last = new ResizeObserver(() => { last.disconnect(); done(look()) }); last.observe(root) })
      const show = () => first(() => { root.style.display = '' })
      const width = (w) => { document.getElementById('ready').style.width = w }
      const hide = async (then) => { root.style.display = 'none'; await settle(); then?.(); await settle() }
      window.__remount(); await settle()
      const want = look(), rows = []
      await hide(); rows.push(['切走再切回的第一格', await show(), want]); await settle()
      await hide(() => window.__remount()); rows.push(['一開始就藏著、第一次打開的第一格', await show(), want]); await settle()
      width('0px'); await settle(); rows.push(['寬收成 0 再打開的第一格', await first(() => width('480px')), want]); await settle()
      await hide(() => width('560px')); const wide = await show(); await settle(); rows.push(['藏著時變寬的第一格', wide, look()])
      return { want, rows }
    })
    const blind = Object.entries(want).filter(([name, v]) => v.length < (name.startsWith('圖表') ? 21 : 2)).map(([name, v]) => `${name} ${v.length} 個`)
    if (blind.length || rows.at(-1)[2]['圖表'].join() === want['圖表'].join()) throw new InstrumentError(`P18:${blind.join('、') || '變寬沒有套上'} —— 量不到`)
    return rows.flatMap(([when, seen, right]) => Object.keys(want).filter((name) => seen[name].join(' ') !== right[name].join(' ')).map((name) => `${when}(${name}):${seen[name].length} 個零件,第一個不同的在 ${seen[name].find((v, i) => v !== right[name][i]) ?? '(沒畫)'},應為 ${right[name].find((v, i) => v !== seen[name][i])}`))
  } finally { dispose() }
}
const BACK = '切走再切回的第一格', OPENED = '一開始就藏著、第一次打開的第一格', WIDER = '藏著時變寬的第一格', EXPANDED = '寬收成 0 再打開的第一格'
const SLIDER_PARTS = ['滑桿', '滑桿,區間', '滑桿,右到左'], LEGEND_PARTS = ['圖表,圖例在下', '圖表,圖例在上', '圖表,設定比畫的多'], CHART_PARTS = ['圖表', ...LEGEND_PARTS]
const cells = (whens, parts) => whens.flatMap((when) => parts.map((part) => `${when}(${part}):`))
// 滑桿的把手在寬 0 時照樣有大小,那一種切法不會紅
const SLIDER_CELLS = cells([BACK, OPENED, WIDER], SLIDER_PARTS), CHART_CELLS = cells([BACK, OPENED, WIDER, EXPANDED], CHART_PARTS)
// [名稱, 檔, 改壞, 該紅的格];這幾格都要紅,其他格不准紅
const HIDDEN_PARTS = [
  ['滑桿的把手不重新掛上(修前)', 'components/Slider/slider.tsx', (src) => replaceOnce(src, /key=\{`\$\{shown\}-\$\{i\}`\}/, 'key={i}'), SLIDER_CELLS],
  ['圖表不重新掛上(修前)', 'components/Chart/chart.tsx', (src) => replaceOnce(src, /<RechartsPrimitive\.ResponsiveContainer key=\{`\$\{shown\}-\$\{extra\}`\}/, '<RechartsPrimitive.ResponsiveContainer'), CHART_CELLS],
  ['寬收成 0 不算藏起來', 'components/Chart/chart.tsx', (src) => replaceOnce(src, /useShownKeys\(innerRef, hasSize\)/, 'useShownKeys(innerRef)'), cells([EXPANDED], CHART_PARTS)],
  ['圖例剛掛上時是空的', 'components/Chart/chart.tsx', (src) => replaceOnce(src, /payload\?\.length \|\| !mounting \? payload : legendItems\.current/, 'payload'), cells([BACK, OPENED, WIDER, EXPANDED], LEGEND_PARTS)],
  ['不知道系列時不再掛一次', 'components/Chart/chart.tsx', (src) => replaceOnce(src, /if \(mounting && changed\) remount\(\)/, ''), cells([OPENED], LEGEND_PARTS)],
  ['晚一格才重新掛上', 'lib/shown-keys.ts', (src) => replaceOnce(src, /flushSync\(step\); flushSync\(step\)/, 'step(); step()'), [...SLIDER_CELLS, ...CHART_CELLS]],
]
// P19:P15 同一件事在檔案檢視的圖片上。檢視器開在可以藏起來的容器裡;拿掉開啟動畫,位置要停著才比得出來
const HIDDEN_IMAGE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
const PICTURE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900"><rect width="100%" height="100%" fill="#8ac"/></svg>')
const FILES = [{ id: 'a', url: PICTURE, name: '桌面俯視.svg', mimeType: 'image/svg+xml', size: 1000 }]
function App() {
  const [host, setHost] = React.useState(null)
  const [epoch, setEpoch] = React.useState(0)
  window.__remount = () => setEpoch((n) => n + 1)
  return <main id="ready" style={{ minHeight: 10 }}><div id="host" ref={setHost} style={{ position: 'fixed', inset: '0 auto auto 0', width: 900, height: 700, transform: 'translateZ(0)' }} />{host && <FileViewer key={epoch} files={FILES} defaultOpen portalContainer={host} />}</main>
}
createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)
`
/** 回傳不對的 [說明]:每一種藏法,再出現的第一格(尺寸通知之後、繪製之前)圖的位置與大小要跟停下來之後的相同,也要在該在的地方 */
async function measureHiddenImage(page, mutate) {
  const css = await compileDsCss({ root: REPO_ROOT, extraSources: [HIDDEN_IMAGE_HARNESS] })
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: HIDDEN_IMAGE_HARNESS, harnessName: 'hidden-image-harness.tsx', mutate })
  mutate?.assertApplied()
  // 樣式要一開始就在:晚到會讓容器在開啟置中的途中變大小
  const { dispose } = await mountHarness(page, `document.head.appendChild(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(`${css}\n*,*::before,*::after{animation:none!important}`)} }));${code}`, '#ready')
  try {
    await page.waitForSelector('.react-transform-component img', { state: 'attached' })
    const look = () => page.evaluate(() => new Promise((done) => {
      const at = () => { const r = document.querySelector('.react-transform-component img').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(',') }
      window.__at = at
      let last = '', same = 0
      const tick = () => { const now = at(); same = now === last ? same + 1 : 0; last = now; if (same > 20) done(now); else requestAnimationFrame(tick) }
      tick()
    }))
    const frames = (n) => page.evaluate((k) => new Promise((done) => { const tick = () => (k-- > 0 ? requestAnimationFrame(tick) : done()); tick() }), n)
    const hide = (css) => page.evaluate((style) => Object.assign(document.getElementById('host').style, style), css)
    const show = (width) => page.evaluate((w) => new Promise((done) => { const host = document.getElementById('host'); Object.assign(host.style, { display: '', width: w }); const last = new ResizeObserver(() => { last.disconnect(); done(window.__at()) }); last.observe(host) }), width)
    const bad = []
    const cycle = async (name, { gone = { display: 'none' }, width = '900px', want } = {}) => {
      const before = await look()
      await hide(gone); await frames(20)
      const first = await show(width), end = await look()
      if (first !== end) bad.push(`${name}:第一格 ${first},停下 ${end}`)
      else if (end !== (want ?? before)) bad.push(`${name}:停在 ${end},應為 ${want ?? before}`)
      return end
    }
    const fit = await look()
    if (Math.round(+fit.split(',')[2]) !== 893) throw new InstrumentError(`P19:開啟時圖寬 ${fit},應為符合頁面的 893 —— 量不到`)
    await cycle('符合頁面')
    await cycle('符合頁面,藏著時變窄', { width: '640px', want: '3.2,176,633.6,396' })
    await cycle('符合頁面,藏著時變回', { want: fit })
    await page.keyboard.press('+'); await page.keyboard.press('+'); await look(); await frames(20)
    if (await look() === fit) throw new InstrumentError('P19:按 + 沒有放大 —— 量不到')
    await cycle('放大過')
    await cycle('放大過,寬收成 0', { gone: { width: '0px' } })
    // 圖比畫布小、容器變窄:套件開始把圖往範圍裡滑;下一格一開始就藏,套件已經照 0 走了一步
    await page.keyboard.press('-'); await page.keyboard.press('-'); await look(); await frames(20)
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const { style } = document.getElementById('host'); style.width = '640px'; setTimeout(() => { style.display = 'none'; done() }, 0) })))
    await cycle('剛變窄、圖還在滑就藏', { width: '640px', want: '-40,149,720,450' })
    await hide({ width: '900px' }); await look(); await page.keyboard.press('+'); await page.keyboard.press('+'); await look(); await frames(20)
    // 100% 的下一檔是 125%:置中到一半就藏,再出現要停在 125% 的正中。在頁面裡按、數影格、藏,途中的寬要真的在兩檔之間
    const half = await page.evaluate(() => new Promise((done) => {
      const wide = () => document.querySelector('.react-transform-component img').getBoundingClientRect().width
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true }))
      let n = 0
      const tick = () => { const w = wide(); if ((w > 1450 && w < 1790) || n++ > 30) { document.getElementById('host').style.display = 'none'; done(w) } else requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }))
    if (!(half > 1450 && half < 1790)) throw new InstrumentError(`P19:沒有停在置中的途中(寬 ${half})—— 量不到`)
    await cycle('按 + 置中到一半就藏', { want: '-450,-188.5,1800,1125' })
    await hide({ display: 'none' }); await page.evaluate(() => window.__remount()); await page.waitForSelector('.react-transform-component img', { state: 'attached' }); await frames(20)
    await cycle('一開始就藏著、第一次打開', { want: fit })
    return bad
  } finally { dispose() }
}
const HIDDEN_IMAGE_FILE = 'components/FileViewer/image-renderer.tsx'
const HIDDEN_IMAGE = [
  ['藏著也照 0 搬圖(修前)', (src) => replaceOnce(src, /gone = !hasSize\(container\)\n(\s+if \(gone)/, 'gone = false\n$1'), ['符合頁面', '符合頁面,藏著時變窄', '符合頁面,藏著時變回', '放大過', '放大過,寬收成 0', '剛變窄、圖還在滑就藏', '按 + 置中到一半就藏', '一開始就藏著、第一次打開']],
  ['下一格才符合頁面', (src) => replaceOnce(src, /if \(back\) flushSync\(refit\)\n\s+else rafId/, 'rafId'), ['符合頁面', '符合頁面,藏著時變窄', '符合頁面,藏著時變回', '一開始就藏著、第一次打開']],
  // 「放大過,寬收成 0」不會紅:套件照寬 0 算,原本的位置還在它的範圍內,沒有被搬走
  ['不接回藏之前的位置', (src) => replaceOnce(src, /\(back && restRef\.current\) \|\| api\.state/, 'api.state'), ['放大過', '剛變窄、圖還在滑就藏']],
  ['藏著時也當成最後停的地方', (src) => replaceOnce(src, /if \(hasSize\(containerRef\.current\)\) restRef/, 'restRef'), ['放大過', '剛變窄、圖還在滑就藏']],
  ['藏著時解除置中', (src) => replaceOnce(src, / \|\| !hasSize\(containerRef\.current\)/, ''), ['按 + 置中到一半就藏']],
]
// P21:產品的單元測試環境沒有尺寸通知,元件要照樣掛得上(那裡沒有版面,沒有東西可量)
const BARE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as DS from '@/design-system/index'
const OPTIONS = [{ value: 'a', label: '進行中' }, { value: 'b', label: '待簽核' }], PEOPLE = [{ id: 'a', name: '王小明' }, { id: 'b', name: '陳小華' }], idle = () => {}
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
  ['截斷提示照樣看尺寸(修前)', 'hooks/use-truncated.ts', (src) => replaceOnce(src, /(function observeShared[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['唯讀的輸入框', '下拉', '輸入式下拉', '日期', '時間', '人員', '標籤', '提醒', '選單', '捲動的標籤列']],
  ['就地編輯照樣看尺寸(修前)', 'hooks/use-truncated.ts', (src) => replaceOnce(src, /(function watchTruncateInside[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['就地編輯']],
  ['工具列照樣看尺寸(修前)', 'hooks/use-overflow-items.ts', (src) => replaceOnce(src, GUARD, ''), ['批次操作列']],
  ['分頁照樣看尺寸(修前)', 'components/Pagination/pagination.tsx', (src) => replaceOnce(src, GUARD, ''), ['分頁']],
  ['表格的底照樣看尺寸(修前)', 'components/DataTable/lib/use-table-underlay.ts', (src) => replaceOnce(src, GUARD, ''), ['表格']],
  ['一列標籤照樣看尺寸(修前)', 'components/OverflowIndicator/overflow-tag-list.tsx', (src) => replaceOnce(src, /(function createTagRowWatcher[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['輸入式下拉', '選了人的多人欄位']],
  ['頭像堆疊照樣看尺寸(修前)', 'components/PeoplePicker/avatar-stack-overflow.ts', (src) => replaceOnce(src, /(const watchFill[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['選了人的多人欄位']],
  ['同一排的寬照樣看尺寸(修前)', 'lib/hug-room.ts', (src) => replaceOnce(src, /(function watchBeside[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['輸入式下拉', '選了人的多人欄位']],
  ['頁籤與標籤列照樣看尺寸(修前)', 'lib/in-step.ts', (src) => replaceOnce(src, /(function sharedSizes[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['捲動的頁籤', '捲動的標籤列']],
  ['縮圖列照樣看尺寸(修前)', 'lib/in-step.ts', (src) => replaceOnce(src, /(function ownSizes[^\n]*\n)[^\n]*typeof ResizeObserver[^\n]*\n/, '$1'), ['檔案檢視']],
  ['標誌照樣問動畫偏好(修前)', 'components/AgentPanel/agent-panel-logo.tsx', (src) => replaceOnce(src, / {4}if \(typeof window\.matchMedia[^\n]*\n/, ''), ['代理標誌']],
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

const p8Selftest = []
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

  if (SELFTEST) {
    // 對照組:把資訊文字的寬度壓到必然換行。P1 量的是 rect.height / lineHeight,
    // 所以這一注入正是它該抓到的形狀 —— 抓不到就代表這支閘的綠燈是零證據。
    await page.addStyleTag({ content: 'nav[aria-label="分頁"] > span { display:inline-block; width:24px; white-space:normal !important; }' })
    // 元素早已在畫面上;等兩個影格讓注入的樣式套上版面再量
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  }

  const first = await snap()
  // P5 的量測定義本身:隔兩個影格再量一次,看階梯有沒有來回跳
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const second = await snap()
  // 資訊文字、每頁筆數選單都是中文,字多寬決定降到哪一階(BL-276)。量完兩次才確認,不擋在 P5 的兩次量測之間
  const font = await probeCjkFont(page)
  if (!font.ok) throw new InstrumentError(describeCjkFont(font))

  record('P0', `找到 ${first.length} 個分頁列(story 應有 5 個)`, first.length >= 5, JSON.stringify(first.map((f) => f.container)))

  const wrapped = first.filter((f) => f.infoLines > 1)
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
  await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(LOCALIZED_STORY_ID)}&viewMode=story`, {
    waitFor: 'nav [data-field-mode]', notFound: server.notFound,
  })
  if (SELFTEST) {
    await page.addStyleTag({ content: SELFTEST_FIXED_WIDTH_CSS })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  }
  const localizedSizers = (await measureSizers(page, 'nav')).filter((s) => s.sizer)
  const sizers = [...ladderSizers, ...localizedSizers]
  const blind = sizers.filter((s) => s.clippers === 0)
  const cut = sizers.filter((s) => s.clipped.length > 0 || s.overflow > 0.5)
  const p6Blind = localizedSizers.length < 3 || blind.length > 0
  record('P6', '每頁筆數選單依內容寬、不截字(預設字 + 英 / 德 / 日)', !p6Blind && cut.length === 0,
    p6Blind
      ? `量不到:換字範例找到 ${localizedSizers.length} 個選單(應有 3 個)、${blind.length} 個選單裡沒有會裁字的元素 —— 這次看不到截字,不算通過`
      : cut.length
        ? cut.map((s) => `「${s.label}」${s.clipped.map((c) => `內容 ${c.scroll}px > 可見 ${c.client}px`).join('、')}${s.overflow > 0.5 ? ` 溢出分頁列 ${s.overflow}px` : ''}`).join(' / ')
        : `${sizers.length} 個選單都沒裁字(${sizers.map((s) => s.label).join(' / ')})`)
  const lateRows = await measureLateData(page, SELFTEST
    ? mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', refObjectMutant)
    : undefined)
  const p7Bad = p7Problems(lateRows)
  record('P7', '0 筆之後才有資料:容器變窄照樣降階(與一開始就有資料的那份相同)', p7Bad.length === 0,
    p7Bad.length ? p7Bad.map((r) => `容器 ${r.width}:子元素寬 ${JSON.stringify(r.late.kids)}${r.late.overflow ? '(超出)' : ''},應為 ${JSON.stringify(r.always.kids)}`).join(' / ') : `容器 ${P7_WIDTHS.join(' / ')} 都相同`)

  const content = await measureContentChange(page)
  const p8Bad = p8Problems(content)
  record('P8', '內容變短會放回完整形態;只翻頁不換階', p8Bad.shrink.length + p8Bad.turn.length === 0,
    [...p8Bad.shrink, ...p8Bad.turn].join(' / ') || [...content.shrink.map((r) => `${r.name} @${r.width}`), `翻頁 @${content.turn.width}`].join('、'))
  const p9Bad = p9Problem(content)
  record('P9', '畫好之後字型檔才到:照新的字寬降階(與一開始就用這個字的那份相同)', !p9Bad, p9Bad || `容器 ${content.late.width}:${content.late.before.length} 塊 → ${content.late.after.length} 塊`)
  const density = await measureDensity(page)
  const p10Bad = p10Problems(density)
  record('P10', '外層換密度再換回來:每一種寬都跟重新掛上的相同,中間不來回跳', p10Bad.length === 0, p10Bad.join(' / ') || `${density.switches.length} 次切換 × 111 種寬`)
  const p11Bad = p11Problem(content)
  record('P11', '翻過頁之後外層把密度寫回同一個值:不換階', !p11Bad, p11Bad || `容器 ${content.turn.width}:${content.turn.after}`)
  const chart = await measureChartLateFont(page)
  const p12Bad = p12Problems(chart)
  record('P12', '圖表畫好之後字型檔才到:座標字不互疊、不切掉', p12Bad.length === 0, p12Bad.join(' / ') || `${chart.live.before.labels} 個日期 → ${chart.live.after.labels} 個;載完才掛上的 ${chart.later.after.labels} 個`)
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
  const partsBad = await measureHiddenParts(page)
  record('P18', '滑桿的把手與圖表藏起來再切回來:畫出來的第一格位置就對', partsBad.length === 0, partsBad.join(' / ') || '滑桿三種、圖表四種 × 切走再切回 / 一開始就藏著 / 寬收成 0 再打開 / 藏著時變寬')
  const imageBad = await measureHiddenImage(page)
  record('P19', '檔案檢視的圖片藏起來再切回來:第一格就在藏之前的位置與倍率', imageBad.length === 0, imageBad.join(' / ') || '符合頁面三種、放大過兩種、剛變窄就藏、置中到一半、一開始就藏著')
  const lateNarrow = await measureLateNarrow(page)
  record('P20', '收起來的東西,畫好之後字型檔才到、字變窄了:放得下就放回來(與一開始就用這個字的那份相同)', lateNarrow.bad.length === 0, lateNarrow.bad.join(' / ') || Object.entries(lateNarrow.widths).map(([name, width]) => `${name} @${width}`).join('、'))
  const bareBad = await measureBare(page)
  record('P21', '沒有尺寸通知的環境(產品的單元測試):元件掛得上,不丟錯', bareBad.length === 0, bareBad.join(' / ') || '輸入類、標籤、提醒、選單、分頁、表格、操作列、頁籤、檔案檢視')
  if (SELFTEST) {
    const heldBad = p14Problems((await measureHeldFocus(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', HELD_FOCUS_MUTANT))).rows)
    for (const [name, mutant, least] of [['從外面換頁不交出焦點(修前)', TURN_FOCUS_MUTANT, 5], ['焦點已經離開還是搶回來', TURN_STEAL_MUTANT, 1]]) {
      const bad = p16Problems((await measureHeldFocus(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', mutant))).turned)
      p8Selftest.push({ name, caught: bad.length === least, detail: bad.join(' / ') || '沒有紅' })
    }
    p8Selftest.push({ name: '收掉之後不交出焦點(修前)', caught: ['縮窄', '換成寬鬆'].every((how) => heldBad.some((b) => b.startsWith(how) && b.includes('→「body」'))), detail: heldBad.join(' / ') || '沒有紅' })
    for (const [name, file, guard, sync, plain, cases, syncFile = file] of HIDDEN_OTHERS) {
      const all = (bad, when) => cases.every((c) => bad.some((b) => b.startsWith(`${when}(${c})`)))
      const measured = await measureHiddenOthers(page, mutantFor(REPO_ROOT, file, (src) => replaceOnce(src, guard, '')))
      p8Selftest.push({ name: `${name}:藏著也量`, caught: all(measured, '藏著的期間'), detail: measured.join(' / ') || '沒有紅' })
      const late = await measureHiddenOthers(page, mutantFor(REPO_ROOT, syncFile, (src) => replaceOnce(src, sync, plain)))
      p8Selftest.push({ name: `${name}:晚一格才畫`, caught: all(late, '一開始就藏著、第一次打開的第一格'), detail: late.join(' / ') || '沒有紅' })
    }
    for (const [name, file, apply, want] of HIDDEN_PARTS) {
      const bad = await measureHiddenParts(page, mutantFor(REPO_ROOT, file, apply))
      p8Selftest.push({ name, caught: bad.length === want.length && want.every((w) => bad.some((b) => b.startsWith(w))), detail: bad.join(' / ') || '沒有紅' })
    }
    for (const [name, apply, want] of HIDDEN_IMAGE) {
      const bad = await measureHiddenImage(page, mutantFor(REPO_ROOT, HIDDEN_IMAGE_FILE, apply))
      p8Selftest.push({ name: `圖片:${name}`, caught: bad.length === want.length && want.every((w) => bad.some((b) => b.startsWith(`${w}:`))), detail: bad.join(' / ') || '沒有紅' })
    }
    for (const [name, file, apply, want] of BARE) {
      const bad = await measureBare(page, mutantFor(REPO_ROOT, file, apply))
      p8Selftest.push({ name: `沒有尺寸通知:${name}`, caught: bad.length === want.length && want.every((w) => bad.some((b) => b.startsWith(`${w}:`))), detail: bad.join(' / ') || '沒有紅' })
    }
    const hiddenBad = (await measureDensity(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', HIDDEN_MUTANT))).hidden
    const lateShow = (await measureDensity(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', LATE_SHOW_MUTANT))).hidden
    p8Selftest.push({ name: '切回來晚一格才收', caught: ['一開始就藏著', '藏著時換筆數', '藏著時換密度', '藏著時換語言'].every((what) => lateShow.some((b) => b.startsWith(what))), detail: lateShow.join(' / ') || '沒有紅' })
    p8Selftest.push({ name: '藏著也量(修前)', caught: hiddenBad.some((b) => b.startsWith('翻過頁之後')), detail: hiddenBad.join(' / ') || '沒有紅' })
    const rewriteBad = p11Problem(await measureContentChange(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', REWRITE_MUTANT)))
    p8Selftest.push({ name: '寫回同一個密度也清', caught: !!rewriteBad, detail: rewriteBad || '沒有紅' })
    const densityBad = p10Problems(await measureDensity(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', DENSITY_MUTANT)))
    p8Selftest.push({ name: '換密度不清舊的寬(修前)', caught: DENSITY_ATTRS.every((attr) => densityBad.some((b) => b.startsWith(`${attr}=md`))), detail: densityBad.join(' / ') || '沒有紅' })
    const gone = p12Problems({ live: { after: { labels: 0, overlap: -Infinity, cut: 0 } } })
    p8Selftest.push({ name: '圖表:座標字整個不見', caught: gone.length === 1, detail: gone.join(' / ') || '沒有紅' })
    for (const [name, apply, count] of CHART_MUTANTS) {
      const bad = p12Problems(await measureChartLateFont(page, mutantFor(REPO_ROOT, 'components/Chart/chart.tsx', apply)))
      p8Selftest.push({ name: `圖表:${name}`, caught: bad.length === count, detail: bad.join(' / ') || '沒有紅' })
    }
    for (const [name, file, apply, want] of LATE_NARROW) {
      const { bad } = await measureLateNarrow(page, mutantFor(REPO_ROOT, file, apply), lateNarrow.widths)
      p8Selftest.push({ name, caught: bad.length === want.length && want.every((w) => bad.some((b) => b.startsWith(`${w}(`))), detail: bad.join(' / ') || '沒有紅' })
    }
    const lateBad = p9Problem(await measureContentChange(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', LATE_FONT_MUTANT)))
    p8Selftest.push({ name: '字型檔晚到不重量(修前)', caught: !!lateBad, detail: lateBad || '沒有紅' })
    const spacingBad = p13Problem(await measureContentChange(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', NO_SPACING_MUTANT)))
    p8Selftest.push({ name: '只換間距不重量(修前)', caught: !!spacingBad, detail: spacingBad || '沒有紅' })
    for (const [name, apply, expect] of P8_MUTANTS) {
      const bad = p8Problems(await measureContentChange(page, mutantFor(REPO_ROOT, 'components/Pagination/pagination.tsx', apply)))
      p8Selftest.push({ name, caught: expect(bad), detail: [...bad.shrink, ...bad.turn].join(' / ') || '沒有紅' })
    }
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.error(`✗ pagination-narrow-ladder:儀器失效(P7–P21)—— ${error.message}`)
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
  // 三個違規:P1 = 強制換行的資訊文字、P6 = 選單寬蓋回修前的 7rem、P7 = 量測器只在掛載時掛一次(修前);三格都要紅,否則注入的形狀不對或量具是假綠。
  // P8 在現行原始碼上要綠,兩個對照各紅自己那一半。
  for (const m of p8Selftest) console.log(`${m.caught ? '✓' : '✗'} P8–P21 對照「${m.name}」${m.caught ? '被抓到' : '沒被抓到'}:${m.detail}`)
  const p8Ok = p8Selftest.length === P8_MUTANTS.length + CHART_MUTANTS.length + 10 + HIDDEN_OTHERS.length * 2 + HIDDEN_PARTS.length + HIDDEN_IMAGE.length + LATE_NARROW.length + BARE.length && p8Selftest.every((m) => m.caught) && !failed.some((f) => ['P8', 'P9', 'P10', 'P11', 'P12', 'P13', 'P14', 'P15', 'P16', 'P17', 'P18', 'P19', 'P20', 'P21'].includes(f.id))
  const caught = failed.some((f) => f.id === 'P1') && failed.some((f) => f.id === 'P6') && failed.some((f) => f.id === 'P7') && p8Ok
  console.log(caught
    ? '\n✓ selftest:強制換行的資訊文字被 P1 抓到、寫死 7rem 的每頁筆數選單被 P6 抓到、只掛一次的量測器被 P7 抓到、不清舊的寬與翻頁就重量被 P8 抓到、換密度不清舊的寬被 P10 抓到、寫回同一個密度就清被 P11 抓到、圖表字型晚到的五種弄壞被 P12 抓到、只換間距不重量被 P13 抓到、收掉之後不交出焦點被 P14 抓到、藏著也量被 P15 抓到、換頁之後不交出焦點與亂搶焦點被 P16 抓到、箭頭、圓點與月曆的藏著也量 / 晚一格被 P17 抓到、滑桿與圖表不重新掛上被 P18 抓到、藏著也搬圖被 P19 抓到、字型載完不重量與照用舊的寬被 P20 抓到,量具會紅'
    : `\n✗ selftest:P1 / P6–P21 的對照沒有都抓到 —— 這支閘是假綠(實際失敗:${failed.map((f) => f.id).join(',') || '無'})`)
  if (!caught) report404()
  process.exit(caught ? 0 : 1)
}

console.log(failed.length ? `\n✗ pagination-narrow-ladder ${failed.length} 條失敗` : `\n✅ pagination-narrow-ladder-invariant PASS`)
if (failed.length) report404()
process.exit(failed.length ? 1 : 0)
