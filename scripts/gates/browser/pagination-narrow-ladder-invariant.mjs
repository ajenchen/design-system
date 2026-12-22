#!/usr/bin/env node
/**
 * pagination-narrow-ladder-invariant — Pagination 窄容器階梯的機械驗證(pagination.spec.md「窄容器階梯」)。
 *
 * 載入 storybook-static 的「窄容器階梯」story —— 它把同一份分頁列放進五個固定寬度的容器,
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
 *   P6 每頁筆數選單依內容寬、不截字(pagination.spec.md「完整形態」,2026-12-20 BL-751):「換字(多語介面)」story 的英 / 德 / 日三份
 *      與「窄容器階梯」裡還帶每頁筆數選單的那幾份(預設字「N 筆/頁」),觸發鈕裡會裁字的元素(overflow 不是 visible)
 *      `scrollWidth` 都不得大於 `clientWidth`、觸發鈕本身也不得溢出 —— 量的是字被裁掉沒有,不是「有沒有 hug class」。
 *      量不到(換字那一份不到 3 個選單、或某個選單裡沒有會裁字的元素)= 這格沒有能力看到截字,紅並寫明是量不到。
 *      修前寫死 `w-28`(7rem = 112px):英文「20 per page」、德文「20 Einträge pro Seite」、日文「20 件 / ページ」被省略號吃掉。
 *
 * --selftest 兩個對照組:P1 = 資訊文字壓到必然換行;P6 = 把選單寬蓋回修前的 7rem(`w-28` 的值)。兩格都要紅才算儀器會紅。
 *
 * 沙箱起不了 Chromium → SKIPPED-ENV(exit 0),請在可開瀏覽器的環境(CI)補驗。
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**量的是容器不是視窗。**」 sha:5c0d766e26f7
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#窄容器階梯 「**每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄」 sha:5c0d766e26f7
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),pagination.spec.md#窄容器階梯 規範字沒變,判定不用改;改到的字:「(原話(逐字)」「pagination rwd確實要保持固定的瀏覽模式」「,對話紀錄 b1e3fe19 第 78369 行,回的是」「分頁窄容器策略 —— 上面推導出來的混合方案採不採?」「- **資訊文字永遠不超過一行**(user 要求;原話(逐字)」「反正我希望rwd可以讓 資訊文字幾乎完全不會超過一行」「,2026-09-04 對話紀錄 b1e3fe19 第 78391 行〔UD-H21〕;原話是」「幾乎完全不會」「,寫成」「永遠」「是 AI 收成硬規則):`whitespace-nowrap` + `shrink-0`;階梯在它需要換行之前」
 * @implements-reviewed 2026-12-12: 段內「Ant 的 `useBreakpoint`」是把 DS 程式碼裡沒有的 hook 名標明是外部來源(BL-378 L-05),規則沒改,判定不用改
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#完整形態 「- **每頁筆數選單依內容寬**(2026-12-20 BL-751):寬度軸 = `width="hug"`(`../Field/field-controls.spec.md`「寬度軸」),觸發鈕寬 = 目前那一項的字 + 箭頭 + 內距,經下方「換字」換成英 / 德 / 日等較長的字也不截斷、不出省略號;修前寫死 112px(`w-28`),長字被省略號吃掉。」 sha:7926b0bb9860
 * @implements-reviewed 2026-12-20: 「完整形態」BL-751 新條的「窄容器階梯照舊量各子元素的實際寬(下方」「窄容器階梯」「),選單變寬就照實際寬提早收。」這一句本檔不另加判定:階梯程式沒改(needRef 取各階實際寬的 Math.max),P0–P5 照舊守預設字的階梯;長字的提早收由 P6 的「選單右緣不超出分頁列」在全寬下守一半,窄容器 × 長字沒有範例。交件時一次性量過(換字範例視窗 1000 → 280px 共 16 格:德文選單 185.9px 在容器 608px 收、英文 128.2px 在 568px 收、日文 138px 在 528px 收,預設字 102.9px 在階梯範例 600px 還在、480px 收;每格都沒裁字、沒超出分頁列、資訊文字一行),量測腳本與輸出在 notes/b168/bl751 交件報告
 * @implements-reviewed 2026-12-20: 「完整形態」BL-751 新條的世界級對照與閘指向兩句只是出處與指路、本檔不另判:「三家的每頁筆數選單都不給固定寬:Ant `width: 'auto'`([pagination/style/index.ts#L545-L547](https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/pagination/style/index.ts#L545-L547))/ Carbon `inline-size: auto` + `min-inline-size: auto`([_pagination.scss#L87-L93](https://github.com/carbon-design-system/carbon/blob/593de4deda2d96f47f71cdfc9b30d07bd1302304/packages/styles/scss/components/pagination/_pagination.scss#L87-L93))/ MUI TablePagination 的選單只給內距與外距、沒有寬([TablePagination.js#L86-L109](https://github.com/mui/material-ui/blob/fec132cb22a5f4f7e122f56cac616195e52bfeea/packages/mui-material/src/TablePagination/TablePagination.js#L86-L109))。」「閘 `scripts/gates/browser/pagination-narrow-ladder-invariant.mjs` P6。」
 * @implements-reviewed 2026-12-22: 只改出處的寫法(BL-057):user 決定跟它的逐字原話放同一行,規範字沒變、還是 user 2026-09-04 定的,判定不用改;改到的字:「**每一階砍掉的都不是導覽模型本身**,所以數字頁碼一路活到最窄 —— 這條線是 2026-09-04 user 定的(原話(逐字)」「pagination rwd確實要保持固定的瀏覽模式」「,對話紀錄 b1e3fe19 第 78369 行,回的是」「分頁窄容器策略 —— 上面推導出來的混合方案採不採?」
 */
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SELFTEST = process.argv.includes('--selftest')
const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../..')
// `--static-dir <目錄>`:改量另一份 Storybook 建置(預設 ./storybook-static;對照組用刪掉 story 檔的副本)
const staticDirArg = process.argv.find((a) => a.startsWith('--static-dir='))?.slice('--static-dir='.length)
  ?? (process.argv.includes('--static-dir') ? process.argv[process.argv.indexOf('--static-dir') + 1] : null)
const STATIC = resolve(staticDirArg ?? join(ROOT, 'storybook-static'))
const STORY_ID = 'design-system-components-pagination-展示--narrow-ladder'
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
} catch (error) {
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
  // 兩個合成違規:P1 = 強制換行的資訊文字、P6 = 選單寬蓋回修前的 7rem;兩格都要紅,否則注入的形狀不對或量具是假綠。
  const caught = failed.some((f) => f.id === 'P1') && failed.some((f) => f.id === 'P6')
  console.log(caught
    ? '\n✓ selftest:強制換行的資訊文字被 P1 抓到、寫死 7rem 的每頁筆數選單被 P6 抓到,量具會紅'
    : `\n✗ selftest:P1 / P6 沒有都抓到 —— 這支閘是假綠(實際失敗:${failed.map((f) => f.id).join(',') || '無'})`)
  if (!caught) report404()
  process.exit(caught ? 0 : 1)
}

console.log(failed.length ? `\n✗ pagination-narrow-ladder ${failed.length} 條失敗` : `\n✅ pagination-narrow-ladder-invariant PASS`)
if (failed.length) report404()
process.exit(failed.length ? 1 : 0)
