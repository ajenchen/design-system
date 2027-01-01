#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 固定 10 列 「緩衝改成固定 AG `rowBuffer` 10」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 固定 10 列 「不低於 consumer 的 overscan」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 固定 10 列 「**捲動中,捲動方向那一側也是 10 列**」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「這一次重畫捲動方向那一側只掛 2 列、反向那一側不掛」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「停下的那一次重畫把兩側補回基本緩衝」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#收到位置的那個畫面更新就畫完 「上一筆捲動處理完(含那一次重畫)之後安靜滿 150ms 才算停住」
 * 預掛緩衝固定 10 列(2026-12-14;檔名沿用 2026-09-12 隨機器能力調整的做法)
 *
 * ## 背景
 *
 * TanStack Virtual 的 `defaultRangeExtractor` 只渲染 `[start − overscan, end + overscan]`
 * (`@tanstack/virtual-core/dist/esm/index.js:7-14`),範圍外的列一 commit 就卸載,
 * **沒有任何「保留舊列直到新列就緒」的機制**。緩衝原本固定 5 列 × 40px = 200px,
 * 而一次普通滾輪就是 1000px —— 結構上差 5 倍,所以快速捲動一定會露出背景。
 *
 * AG Grid 的 `rowBuffer` 預設每側 **10 列**,文件逐字:「This is to act as a buffer as
 * **on some slower machines and browsers, a blank space can be seen as the user scrolls**」
 * (ag-grid.com/javascript-data-grid/dom-virtualisation)。連它都不宣稱能消除空白,
 * 而是用兩倍於我們的緩衝壓到看不見。
 *
 * 2026-09-12 起緩衝按實測的每列成本給(快機器加到 10、慢機器縮回下限);2026-12-14 結構照 AG Grid 37.0.0 之後,
 * 那條公式在新結構上兩面量測反而較差(中央區最長連續空白 269 / 固定 10 的 35ms),改成固定 max(consumer overscan, 10)
 * (spec「預掛緩衝」現況;4× 節流沒有在新結構上重量,列為未驗)。檔名保留,既有呼叫點不動。
 *
 * ## 這支閘驗什麼(刻意做成**機器無關**)
 *
 * 絕對門檻(「快機器必須拿到 10」)不能用 —— 那只是在量跑閘的那台機器:
 * CI runner 不節流就已經是慢機器,本機 3× 節流的長工量測在同一份程式碼上跑出 220ms 與 404ms
 * (雜訊主導)。所以這裡只驗**公式的性質**:
 *
 *   A1 緩衝永遠不低於 consumer 指定的 overscan(下限不被吃掉)
 *   A2 緩衝永遠不超過 AG Grid 的 10(不自己發明更大的數字)
 *   A3 能力越強、緩衝不得更小(不節流 ≥ 4× 節流)—— 這條抓「公式方向反了」
 *   A4 退場(2026-12-14,公式退場後沒有「有餘裕才動」這件事)。
 *   A5 **緩衝 = max(consumer overscan, 10)**,快慢兩台都驗(任何機器上都有鑑別力:常數被改、
 *      被改回公式、consumer 下限被吃掉,它都會紅)。A1–A3 照舊。
 *   A6 **捲動中,捲動方向那一側掛到 max(緩衝, SCROLL_LEAD_ROW_BUFFER) 列,反向仍是緩衝那幾列**(2026-12-17;2026-12-20 起常數是 10,兩側一樣多)。驗兩件事:回報的 `lead` 欄位 = 該值,
 *      而且捲完停住時(多掛的列留到下一次可視範圍變動才收回)畫面下緣以外實際掛著的列數與回報的 lead 相差不超過 2 列、
 *      畫面上緣以外的列數與緩衝相差不超過 2 列 —— 只驗回報值會放過「回報 20、實際沒掛」(M37)。
 *      對照組把 lead 欄位一起竄改成 0 / 99:回報值不對、與實際掛的列數對不上,兩條都必須紅。
 *      這一趟曾經「捲得比重畫快」(回報的 outran ≥ 1,慢機器上會發生)而且停下來時還在那個狀態 → 停下那一次重畫把兩側補回緩衝,
 *      回報的 lead = 緩衝也算對;實際掛的列數一樣要與回報的對得上。
 *      第一次停下才補滿(2027-01-01,BL-1477),所以捲完先等兩側實際掛的列補滿再讀(判準不變,仍是 10 列);等不到就照當下的列數判,A5 / A6 紅。
 *   A7 **捲得比重畫快時不多掛**(2026-12-17;spec「捲得比重畫快時不多掛」)。兩面都驗,位移由本閘一步一步給,
 *      每一步等那一次重畫提交(列容器的子節點變動)當下讀:
 *      快的一面:每步移動超過「可視高度 + 捲動方向多掛的高度」→ 每一步都必須進入(outrun=1、lead=2、trail=0;2026-12-22 之前 lead 是緩衝那 10 列),每一步之後停下時兩側補回緩衝;
 *      慢的一面:每步移動不到一個可視高度 → 每一步都不得進入(outrun=0、lead=max(緩衝, SCROLL_LEAD_ROW_BUFFER)、trail=緩衝)。
 *      兩面都另驗「掛著的列數 − 可視列數」與回報的 lead + trail 相差不超過 2 列(只驗回報值會放過「回報了、實際沒照做」)。
 *      機制被拿掉 → 快的一面紅;永遠進入 → 慢的一面紅。重畫等不到、等不到停住、起點那一跳沒進入、可捲的距離不夠走 2 步 = 儀器失效,同樣紅。
 *      **快的一面每一步都從「停住」出發**(2026-12-19 起):每一步之前先等產品回報停住(outrun 回到 0),不是固定睡多久;起點也一樣,先跳回頂端再等停住。
 *      慢的一面連續給:每步不到一個可視高度,中間插進停捲那一次重畫也不換列,不會被當成下一步的重畫讀到。
 *      **機器慢的時候還會綠嗎 —— 每次都實跑一趟「慢重畫」**:產品每次 render 讀一次可觀測出口的旗標,本閘把它做成 getter、讀的時候忙等
 *      `A7_SLOW_REDRAW_MS`,等於每一次表格重畫固定多花這麼久(超過停捲判定的 150ms),與跑閘的那台機器快慢無關;同一組判定在這一趟也必須全綠。
 *   A8 **連續快捲、每次重畫都比停捲判定的 150ms 久時,中途不判成停住**(2026-12-22;spec「收到位置的那個畫面更新就畫完」)。同一種慢重畫,快的一面改成
 *      上一步的重畫提交後隔 `A8_STEP_GAP_MS`(40ms,遠短於 150ms)就給下一步:從頭到尾只准進入一次「捲得比重畫快」(outran 只加 1)、每一步都還在裡面。停捲計時器如果從「收到那一筆」起算,
 *      重畫結束時早就到期,每一步之間都會被判成停住、在同一個位置把兩側緩衝補滿再重來(outran 每一步都加 1)。
 *
 * 對照組(`--selftest`):**在頁面裡竄改 `data-shell-state` 的 overscan 欄位**(快的那次改成 0、慢的那次改成 99),
 * 讓閘走**完整的讀取路徑**拿到壞值 → A1(低於下限)/ A2(高於 AG Grid 值)/ A3(能力越強反而更小)三條都必須紅。
 * A7:寫 `data-shell-state` 的那一刻把 `trail=0` 改成緩衝列數(等於「捲得比重畫快時反向照掛」)→ 快的一面必須紅。
 * A8:同一趟連續給、但每一步之間真的停 `A8_CONTROL_PAUSE_MS` → outran 每一步都加,必須紅。兩個都沒紅,`--selftest` 以 exit 1 結束。
 *
 * **2026-09-12 修**:第一版的對照組是把 `observed` 直接換成寫死的 `[0, 99]` 去打 A1/A2 ——
 * 那只證明了大於小於號會算,**完全沒走量測路徑**;A3/A4 又在 `if (!SELFTEST)` 裡,對照組模式下根本不執行。
 * 也就是說當時那句「✓ 對照組:如預期紅」對 A3/A4 是零證據,正是 M32 要防的那種假對照。
 *
 *   node scripts/gates/browser/data-table-overscan-adaptive-invariant.mjs [--build=<dir>] [--selftest]
 *
 * 開 story(2026-09-25 起)走 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作):Storybook 回報渲染完成
 * + render-health + 列出現 → 捲動刺激 → 版面(含 data-shell-state)連續靜止 N 個影格 → 在同一個 task 裡讀出 data-shell-state。
 * 原本是「列出現後固定睡 2000ms、捲完再固定睡 600ms」—— 兩段都是「已渲染 / 已停」的代理(4× 節流下 commit 動輒數百 ms)。
 * story 開不起來(chunk 404、渲染拋錯、等不到列、捲完版面不靜止)→ **儀器失效**:點名 story、附 Storybook 錯誤原文與同源 404 帳本,
 * exit 1;不是產品裁決,也不會被當成通過(不用 exit 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 2 讀成「缺前置 → 略過」)。
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const SELFTEST = process.argv.includes('--selftest')
const AG_GRID_ROW_BUFFER = 10
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md:12 「**停住、還沒捲過的內容只掛 consumer 的 overscan(預設 5)」
const MIN_OVERSCAN = 5
// 捲動方向那一側的緩衝(data-table.tsx `SCROLL_LEAD_ROW_BUFFER`;spec「預掛緩衝」現況;2026-12-17 起 20、2026-12-20 起 10)
const SCROLL_LEAD_ROW_BUFFER = 10
// 捲得比重畫快時捲動方向那一側只掛幾列
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「這一次重畫捲動方向那一側只掛 2 列、反向那一側不掛」
const SCROLL_OUTRUN_ROW_BUFFER = 2
// 畫面外列數與回報值容許差幾列:表頭黏在捲動盒頂端佔一列高、可視範圍的頭尾各可能壓到半列
const ROW_COUNT_SLACK = 2
// 等兩側補滿的上限(只是「等不到」的上限;等不到照當下的列數判,A5 / A6 紅)。停下補一次
// 停捲判定(ms):最後一筆捲動處理完之後多久當成停住
// @value-source: packages/design-system/src/components/DataTable/data-table.tsx 「const SCROLL_END_MS = 150」
const SCROLL_END_MS = 150
// A8 每一步之間隔多久(ms):遠短於停捲判定(150ms)= 還在捲;又比一個畫面更新長 —— 緊接著給的話,捲動事件會比早就到期的停捲計時器先到,
// 計時器被重設,修前的建置也造不出誤判(2026-12-22 實測:隔 0ms 修前綠、隔 40ms 修前紅)。
// @value-role: fixture — 造「主執行緒剛忙完、下一筆捲動還沒到」情境的輸入;判定不讀它
const A8_STEP_GAP_MS = 40
// A8 的對照組每一步之間真的停多久(ms):比停捲判定長就好,從它往上加。造情境的輸入,判定不讀它。
const A8_CONTROL_PAUSE_MS = SCROLL_END_MS + 250
// A7 / A8「慢重畫」那一趟每次表格 render 固定多等多久(ms):要大於停捲判定,停捲計時器才會在重畫結束前到期。
// 從停捲判定往上加,產品改了停捲判定時這裡跟著大於它。造情境的輸入:判定(每步的 outrun / lead / trail / outran)不讀它,改它不會放寬判定。
const A7_SLOW_REDRAW_MS = SCROLL_END_MS + 250
// A7 / A8 快的一面每步位移 = 可視高度 + max(捲動方向緩衝, 這個列數) 列 + 1 列。判定只要求「≥ 可視高度 + 捲動方向緩衝」(進入門檻)。
// @value-role: fixture — 造「快的一面」的輸入;比進入門檻大只會更確定進入,不放寬判定(每一步仍必須 outrun=1、lead=2、trail=0)
const A7_FAST_STEP_LEAD_ROWS = 20
const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
let fail = 0
// --selftest:A7、A8 的對照組有沒有如預期紅(檔頭「對照組」)
let a7ControlRed = false
let a8ControlRed = false
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) fail++ }

// 每次取樣各自啟動瀏覽器:沙箱參數帶 `--single-process`,關掉一個 page 會把整個瀏覽器帶走
// (實測 `browser.newPage: Target page, context or browser has been closed`)。
// 每次取樣各自啟動瀏覽器:沙箱參數帶 `--single-process`,關掉一個 page 會把整個瀏覽器帶走。
const sample = async (cpu, forcedOverscan = null, { a7 = null } = {}) => {
  const browser = await launchBrowser()
  let out
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
    // 打開可觀測出口(`data-shell-state`)。產品每次 render 讀一次這個旗標(data-table.tsx「捲動決策的可觀測出口」),
    // 所以做成 getter 就能讓「每一次表格重畫固定多花 N ms」—— A7 慢重畫那一趟用(只在逐步量測時設成 > 0,開 story 不受影響)。
    await page.addInitScript(({ forceTrail }) => {
      const slowRedraw = { ms: 0 }
      window.__A7_SLOW_REDRAW = slowRedraw
      // A7 對照組:寫 data-shell-state 的那一刻把 trail=0 改成緩衝列數
      if (forceTrail != null) {
        const native = Element.prototype.setAttribute
        Element.prototype.setAttribute = function (name, value) { return native.call(this, name, name === 'data-shell-state' ? String(value).replace(/ trail=0 /, ` trail=${forceTrail} `) : value) }
      }
      Object.defineProperty(window, '__DT_DEBUG_SHELL', {
        configurable: true,
        get() {
          if (slowRedraw.ms > 0) { const t0 = performance.now(); while (performance.now() - t0 < slowRedraw.ms) { /* 忙等:佔住主執行緒,等於這一次重畫變慢 */ } }
          return true
        },
      })
    }, { forceTrail: a7?.forceTrail ?? null })
    // 對照組:持續把元件寫出來的 overscan 欄位竄改成壞值。閘照常走 `data-shell-state` 的讀取路徑,
    // 所以這驗的是「儀器真的讀得到、而且讀到壞值會紅」,不是「比較運算子會算」。
    if (forcedOverscan != null) {
      await page.addInitScript((bad) => {
        setInterval(() => {
          for (const el of document.querySelectorAll('[data-shell-state]')) {
            const v = el.getAttribute('data-shell-state')
            if (v && !v.includes(`overscan=${bad} `)) el.setAttribute('data-shell-state', v.replace(/overscan=\d+/, `overscan=${bad}`).replace(/lead=\d+/, `lead=${bad}`))
          }
        }, 50)
      }, forcedOverscan)
    }
    const cdp = await page.context().newCDPSession(page)
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    const opened = await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
      waitFor: () => document.querySelectorAll('[data-index]').length > 5,
      // 捲動是本閘的刺激,不是等待。
      // 每步之間的 24ms 是刺激的節奏(連續滾輪的速率),不是「已渲染」的代理。
      beforeSettle: async (p) => {
        await p.mouse.move(700, 400)
        for (let i = 0; i < 10; i += 1) { await p.mouse.wheel(0, 500); await p.waitForTimeout(24) } // 固定等待:滾輪的輸入節奏(連續捲動的速度就是被驗的條件)
        // 停下那一次才補滿:等兩側實際掛的列都補滿再讀。等不到就照當下的列數判(A5 / A6 紅)
        await p.waitForFunction((min) => {
          const box = document.querySelector('[data-datatable-hscroll]')?.getBoundingClientRect(); if (!box) return false
          const side = { above: new Set(), below: new Set() }
          for (const r of document.querySelectorAll('[data-index]')) { const b = r.getBoundingClientRect(); if (b.bottom <= box.top) side.above.add(r.dataset.index); else if (b.top >= box.bottom) side.below.add(r.dataset.index) }
          return Math.min(side.above.size, side.below.size) >= min
        }, AG_GRID_ROW_BUFFER - ROW_COUNT_SLACK, { timeout: 10_000 }).catch(() => {})
      },
      // 捲完之後等版面(含 data-shell-state)連續靜止,再在同一個 task 裡讀 —— 取代原本固定睡 600ms。
      // 緩衝在停捲判定(150ms;data-table.tsx `SCROLL_END_MS`)之後補滿,上面的 beforeSettle 已經等到補滿;補滿之後的閒置 commit 不再改讀到的值。
      // A6 的 lead / 反向列數要在停捲那一次重畫之後讀才對(進入過「捲得比重畫快」時,那一次才把兩側補回緩衝):連續靜止 10 個影格
      // 約 167ms,比停捲判定長,所以最後一次捲動的重畫提交之後、這段靜止期間內停捲那一次一定會先提交(推算;2026-12-19 同族判定,A7 見檔頭)。
      settleFrames: 10,
      probe: () => {
        const state = document.querySelector('[data-shell-state]')?.getAttribute('data-shell-state') ?? ''
        const rows = [...document.querySelectorAll('[data-index]')]
        const rowHeight = rows[0]?.getBoundingClientRect().height ?? 0
        // A6:捲動盒可視範圍以外實際掛著的列(下緣以外 = 捲動方向那一側;本閘只往下捲)
        const box = document.querySelector('[data-datatable-hscroll]')?.getBoundingClientRect()
        // 一列每一區各有一個帶 data-index 的元素,同一個索引只算一次
        const byIndex = new Map()
        for (const r of rows) { const k = r.getAttribute('data-index'); if (!byIndex.has(k)) byIndex.set(k, r.getBoundingClientRect()) }
        const rects = [...byIndex.values()]
        const below = box ? rects.filter((r) => r.top >= box.bottom).length : NaN
        const above = box ? rects.filter((r) => r.bottom <= box.top).length : NaN
        return { state, rowHeight, viewportHeight: window.innerHeight, below, above }
      },
      notFound: server.notFound,
      // 4× 節流下導覽 / 渲染 / 靜止都慢:上限放寬(只是「等不到」的上限,不是「已渲染」的代理)
      navigationTimeoutMs: 90_000, timeoutMs: 90_000, settleTimeoutMs: 60_000, healthTimeoutMs: 30_000,
    })
    out = opened.probe
    // A7:一步一步給位移(走法、為什麼快的一面每一步都從停住出發、慢重畫怎麼造,見檔頭 A7)
    if (a7) {
      out.steps = await page.evaluate(async ({ leadRows, fastStepLeadRows, slowRedrawMs, continuous, pauseMs }) => {
        const box = document.querySelector('[data-datatable-hscroll]')
        const firstRow = document.querySelector('[data-index]')
        const host = document.querySelector('[data-shell-state]')
        if (!box || !firstRow || !host) return { error: '找不到捲動盒、列或 data-shell-state' }
        const rowsParent = firstRow.parentElement
        const rowHeight = firstRow.getBoundingClientRect().height
        const state = () => Object.fromEntries((host.getAttribute('data-shell-state') ?? '').split(' ').filter(Boolean).map((x) => x.split('=')))
        const read = () => {
          const kv = state()
          const b = box.getBoundingClientRect()
          const byIndex = new Map()
          for (const r of document.querySelectorAll('[data-index]')) { const k = r.getAttribute('data-index'); if (!byIndex.has(k)) byIndex.set(k, r.getBoundingClientRect()) }
          const rects = [...byIndex.values()]
          const visible = rects.filter((r) => r.bottom > b.top && r.top < b.bottom).length
          return { outrun: kv.outrun, lead: Number(kv.lead), trail: Number(kv.trail), outran: Number(kv.outran), mounted: rects.length, visible }
        }
        // 等「下一次列有換過的重畫」提交,在提交的那個 task 結束時讀(MutationObserver 的回呼排在那次提交之後、任何計時器之前)
        const stepAndRead = (px) => new Promise((resolve) => {
          const timer = setTimeout(() => { mo.disconnect(); resolve({ timeout: true }) }, 10000)
          const mo = new MutationObserver(() => { mo.disconnect(); clearTimeout(timer); resolve(read()) })
          mo.observe(rowsParent, { childList: true })
          box.scrollTop += px
        })
        // 列數連續 20 個影格不變(排在下一個畫面更新的補畫都做完了)才讀;等不到 = 儀器失效,不默默讀一個還在變的狀態
        const idle = async () => {
          let same = 0; let last = -1; const t0 = performance.now()
          while (same < 20) {
            if (performance.now() - t0 > 10000) return { timeout: true }
            await new Promise((r) => requestAnimationFrame(() => r()))
            const n = document.querySelectorAll('[data-index]').length
            same = n === last ? same + 1 : 0; last = n
          }
          return read()
        }
        // 停住 = 產品回報的狀態本身(outrun 回到 0),不是固定睡多久:進入之後位置沒再動時 outrun 維持 1(lib/scroll-outrun.ts `nextScrollOutrun`),
        // 只有虛擬化器的停捲回報那一次重畫會歸 0 —— 重畫慢的機器上那一次可能在幾百 ms 之後。等到之後再等列數不變。
        // 只接在「一定進入」的一步後面用(起點那一跳、快的一面每一步);否則 outrun 本來就是 0,分不出「停住了」與「還沒開始」。
        const rest = async () => {
          const t0 = performance.now()
          while (state().outrun !== '0') {
            if (performance.now() - t0 > 10000) return { timeout: true }
            await new Promise((resolve) => {
              const mo = new MutationObserver(() => { mo.disconnect(); clearTimeout(timer); resolve() })
              const timer = setTimeout(() => { mo.disconnect(); resolve() }, 1000)
              mo.observe(host, { attributes: true, attributeFilter: ['data-shell-state'] })
            })
          }
          return idle()
        }
        const viewportPx = box.clientHeight
        const slowStep = Math.floor(viewportPx * 0.8)
        const fastStep = Math.ceil(viewportPx + Math.max(leadRows, fastStepLeadRows) * rowHeight + rowHeight)
        window.__A7_SLOW_REDRAW.ms = slowRedrawMs
        try {
          // 起點:跳回頂端並停住。開 story 的刺激已經往下捲了幾千 px,這一跳超過進入門檻、它那一次重畫一定回報 outrun=1,所以接著等得到「停住」。
          if (box.scrollTop < fastStep) return { error: `開 story 的刺激之後捲動位置只有 ${Math.round(box.scrollTop)}px,不夠當起點那一跳(要 ≥ ${fastStep}px)` }
          const setup = await stepAndRead(-box.scrollTop)
          const start = setup.timeout ? { timeout: true } : await rest()
          const room = box.scrollHeight - box.clientHeight
          const stepsFor = (px) => Math.min(4, Math.floor((room - box.scrollTop) / px))
          // 快的一面:每一步從停住出發;continuous(A8)= 上一步的重畫提交後隔 pauseMs 就給下一步
          const fast = []; const rests = []
          for (let i = 0, n = stepsFor(fastStep); i < n; i += 1) {
            if (continuous && i > 0) await new Promise((r) => setTimeout(r, pauseMs)) // 固定等待:兩步之間的停頓就是要造的刺激(A8),不是在等畫面
            fast.push(await stepAndRead(fastStep))
            if (!continuous) rests.push(await rest())
          }
          if (continuous) return { rowHeight, viewportPx, fastStep, slowRedrawMs, pauseMs, setup, start, fast }
          // 慢的一面:連續給(為什麼這一面不用等停住,見檔頭 A7)
          const slow = []
          for (let i = 0, n = stepsFor(slowStep); i < n; i += 1) slow.push(await stepAndRead(slowStep))
          const afterSlow = await idle()
          return { rowHeight, viewportPx, slowStep, fastStep, room, slowRedrawMs, setup, start, fast, rests, slow, afterSlow }
        } finally {
          window.__A7_SLOW_REDRAW.ms = 0
        }
      }, { leadRows: SCROLL_LEAD_ROW_BUFFER, fastStepLeadRows: A7_FAST_STEP_LEAD_ROWS, slowRedrawMs: a7.slowRedrawMs, continuous: !!a7.continuous, pauseMs: a7.pauseMs ?? 0 })
    }
  } finally {
    await browser.close()
  }
  const kv = Object.fromEntries(out.state.split(' ').filter(Boolean).map((s) => s.split('=')))
  const visibleRowCount = Math.max(1, Math.ceil(out.viewportHeight / Math.max(1, out.rowHeight)))
  return {
    overscan: Number(kv.overscan),
    visibleRowCount: Number(kv.ocRows) > 0 ? Number(kv.ocRows) : visibleRowCount,
    lead: Number(kv.lead), below: out.below, above: out.above,
    trail: Number(kv.trail), outran: Number(kv.outran), steps: out.steps ?? null,
  }
}

try {
  // 對照組:快的那次強制 0(低於下限)、慢的那次強制 99(高於上限,且讓 A3 的單調性反過來)
  const fast = await sample(1, SELFTEST ? 0 : null, { a7: { slowRedrawMs: 0 } })
  const slow = await sample(SELFTEST ? 1 : 4, SELFTEST ? 99 : null)
  // 慢重畫:A7 每一步從停住出發、A8 連續給;--selftest 各換成對照組(必紅)
  const a7Slow = await sample(1, null, { a7: { slowRedrawMs: A7_SLOW_REDRAW_MS, forceTrail: SELFTEST ? AG_GRID_ROW_BUFFER : null } })
  const a8 = await sample(1, null, { a7: { slowRedrawMs: A7_SLOW_REDRAW_MS, continuous: true, pauseMs: SELFTEST ? A8_CONTROL_PAUSE_MS : A8_STEP_GAP_MS } })
  const report = (label, s) => console.log(`  ${label}:overscan=${s.overscan} 視窗列=${s.visibleRowCount}`)
  report('不節流', fast)
  report(SELFTEST ? '對照組(同檔位)' : '4× 節流', slow)
  if (!Number.isFinite(fast.overscan) || !Number.isFinite(slow.overscan)) {
    console.error('✗ 讀不到 data-shell-state 的 overscan —— 這次什麼都沒驗到')
    process.exit(1)
  }
  const observed = [fast.overscan, slow.overscan]
  ck(`A1 緩衝不低於 consumer 的 overscan(${MIN_OVERSCAN})`, observed.every((n) => n >= MIN_OVERSCAN), `得 ${observed.join(' / ')}`)
  ck(`A2 緩衝不超過 AG Grid 的 ${AG_GRID_ROW_BUFFER}`, observed.every((n) => n <= AG_GRID_ROW_BUFFER), `得 ${observed.join(' / ')}`)
  ck('A3 能力越強、緩衝不得更小(不節流 ≥ 4× 節流)', fast.overscan >= slow.overscan, `不節流 ${fast.overscan} / ${SELFTEST ? '對照' : '4×'} ${slow.overscan}`)
  // A5(2026-12-14 起,結構照 AG Grid 37.0.0):緩衝 = max(consumer overscan, AG 的 10),快慢兩台都一樣 ——
  // 自適應公式退場(spec「預掛緩衝」現況),A4(有餘裕時機制要動)跟著退場。對照組的 0 / 99 在這條也必紅。
  const expected = Math.max(MIN_OVERSCAN, AG_GRID_ROW_BUFFER)
  for (const [label, smp] of [['不節流', fast], [SELFTEST ? '對照' : '4×', slow]]) {
    ck(`A5 ${label}:緩衝 = max(consumer overscan ${MIN_OVERSCAN}, AG ${AG_GRID_ROW_BUFFER})`, smp.overscan === expected,
       `實際 ${smp.overscan} / 應 ${expected}(視窗列 ${smp.visibleRowCount})`)
  }
  // A6(2026-12-17):捲動方向那一側 = max(緩衝, SCROLL_LEAD_ROW_BUFFER)。回報值與實際掛的列數都驗;對照組的 0 / 99 兩條都必紅。
  const expectedLead = Math.max(expected, SCROLL_LEAD_ROW_BUFFER)
  for (const [label, smp] of [['不節流', fast], [SELFTEST ? '對照' : '4×', slow]]) {
    // 這一趟曾經捲得比重畫快、停下時還在那個狀態 → 停下那一次重畫把兩側補回緩衝(回報 lead = 緩衝);沒發生過就只能是 max(緩衝, SCROLL_LEAD_ROW_BUFFER)
    const leadOk = smp.lead === expectedLead || (smp.outran >= 1 && smp.lead === expected)
    ck(`A6 ${label}:捲動方向那一側回報的 lead = max(緩衝 ${expected}, ${SCROLL_LEAD_ROW_BUFFER})(這一趟曾經捲得比重畫快時,停下後是緩衝 ${expected} 也對)`, leadOk, `實際 ${smp.lead} / 應 ${expectedLead};這一趟捲得比重畫快 ${smp.outran} 次`)
    ck(`A6 ${label}:畫面下緣以外實際掛的列數與回報的 lead 相差 ≤ ${ROW_COUNT_SLACK} 列`, Number.isFinite(smp.below) && Math.abs(smp.below - smp.lead) <= ROW_COUNT_SLACK, `下緣以外 ${smp.below} 列 / 回報 lead ${smp.lead}`)
    ck(`A6 ${label}:反向(畫面上緣以外)仍是緩衝那幾列,相差 ≤ ${ROW_COUNT_SLACK} 列`, Number.isFinite(smp.above) && Math.abs(smp.above - expected) <= ROW_COUNT_SLACK, `上緣以外 ${smp.above} 列 / 緩衝 ${expected}`)
  }
  // A7(2026-12-17;走法 2026-12-19 改,見檔頭 A7):捲得比重畫快時不多掛。自然速度一趟、慢重畫一趟,同一組判定。
  const a7Fmt = (x) => (x.timeout ? '等不到' : `outrun=${x.outrun} lead=${x.lead} trail=${x.trail} 掛${x.mounted}/可視${x.visible}`)
  const a7FastOk = (st) => st.fast.length >= 2 && st.fast.every((x) => !x.timeout && x.outrun === '1' && x.lead === SCROLL_OUTRUN_ROW_BUFFER && x.trail === 0)
  const a7Checks = (tag, st) => {
    if (!st || st.error) { ck(`A7${tag} 讀得到逐步量測`, false, st?.error ?? '沒有逐步量測(儀器失效)'); return }
    const steps = [...st.fast, ...st.slow]
    const waits = [st.setup, st.start, ...st.rests, st.afterSlow]
    const lost = [...steps, ...waits].filter((x) => x.timeout).length
    ck(`A7${tag} 儀器:起點那一跳有進入、快慢兩面各走得到 ≥ 2 步,每一步都等得到重畫、每一次都等得到停住`,
       st.setup.outrun === '1' && st.slow.length >= 2 && st.fast.length >= 2 && lost === 0,
       `起點 ${a7Fmt(st.setup)};快 ${st.fast.length} 步 / 慢 ${st.slow.length} 步(可捲 ${st.room}px;快每步 ${st.fastStep}px、慢每步 ${st.slowStep}px);等不到 ${lost} 次`)
    const rowsMatch = (x) => Number.isFinite(x.mounted) && Math.abs((x.mounted - x.visible) - (x.lead + x.trail)) <= ROW_COUNT_SLACK
    ck(`A7${tag} 快的一面(每步 ${st.fastStep}px ≥ 可視高度 + 多掛的 ${SCROLL_LEAD_ROW_BUFFER} 列;每一步從停住出發):每一步都進入,捲動方向那一側只掛 ${SCROLL_OUTRUN_ROW_BUFFER} 列、反向不掛`,
       a7FastOk(st), st.fast.map(a7Fmt).join(' → '))
    ck(`A7${tag} 快的一面每一步之後停下:兩側補回緩衝(outrun=0、lead=${expected}、trail=${expected},掛著的列數對得上)`,
       st.rests.length === st.fast.length && st.rests.every((x) => !x.timeout && x.outrun === '0' && x.lead === expected && x.trail === expected && rowsMatch(x)), st.rests.map(a7Fmt).join(' → '))
    ck(`A7${tag} 進入次數有記到(快的一面每一步的 outran 比前一次停住時多 1)`,
       st.fast.length >= 2 && st.fast.every((x, i) => x.outran - (i === 0 ? st.start.outran : st.rests[i - 1].outran) === 1),
       `起點停住時 ${st.start.outran} → 各步 ${st.fast.map((x) => x.outran).join(' → ')}`)
    ck(`A7${tag} 慢的一面(每步 ${st.slowStep}px,不到一個可視高度 ${st.viewportPx}px):每一步都不進入,捲動方向那一側 ${expectedLead} 列、反向 ${expected} 列`,
       st.slow.length >= 2 && st.slow.every((x) => !x.timeout && x.outrun === '0' && x.lead === expectedLead && x.trail === expected), st.slow.map(a7Fmt).join(' → '))
    ck(`A7${tag} 掛著的列數 − 可視列數 與回報的 lead + trail 相差 ≤ ${ROW_COUNT_SLACK} 列(快、慢每一步)`, steps.length >= 4 && steps.every((x) => !x.timeout && rowsMatch(x)), steps.map((x) => (x.timeout ? '等不到' : `${x.mounted - x.visible}/${x.lead + x.trail}`)).join(' '))
  }
  a7Checks('', fast.steps)
  // A8:連續快捲、每次重畫都比停捲判定久 → 從頭到尾只進入一次
  const a8Ok = (st) => st.fast.every((x) => !x.timeout && x.outrun === '1') && st.fast.at(-1).outran - st.start.outran === 1
  const a8Text = (st) => `停住時 outran ${st.start.outran} → 各步 ${st.fast.map((x) => (x.timeout ? '等不到' : `${x.outran}(outrun=${x.outrun})`)).join(' → ')}`
  const a8Readable = (st) => !!st && !st.error && !st.start.timeout && st.fast.length >= 2
  if (!SELFTEST) {
    a7Checks(` 慢重畫(每次重畫多等 ${A7_SLOW_REDRAW_MS}ms)`, a7Slow.steps)
    const st = a8.steps
    ck('A8 儀器:連續快捲走得到 ≥ 2 步', a8Readable(st), st?.error ?? `${st?.fast?.length ?? 0} 步`)
    if (a8Readable(st)) ck(`A8 連續快捲(每次重畫多等 ${A7_SLOW_REDRAW_MS}ms,比停捲判定久):中途不判成停住,從頭到尾只進入一次`, a8Ok(st), a8Text(st))
  } else {
    const st = a7Slow.steps
    a7ControlRed = !!st && !st.error && st.fast.length >= 2 && st.fast.every((x) => !x.timeout) && !a7FastOk(st)
    console.log(`${a7ControlRed ? '✓' : '✗'} 對照組(A7):回報的 trail 改成 ${AG_GRID_ROW_BUFFER} → 快的一面必須紅 | ${st?.error ?? (st ? st.fast.map(a7Fmt).join(' → ') : '沒有逐步量測')}`)
    const c = a8.steps
    a8ControlRed = a8Readable(c) && c.fast.every((x) => !x.timeout) && !a8Ok(c)
    console.log(`${a8ControlRed ? '✓' : '✗'} 對照組(A8):每一步之間真的停 ${A8_CONTROL_PAUSE_MS}ms → 必須紅 | ${c?.error ?? (a8Readable(c) ? a8Text(c) : '沒有逐步量測')}`)
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  // 沒量到 ≠ 通過,也 ≠ 產品壞了:點名 story、附 404 帳本,exit 1(對照組模式同樣不得 exit 0 —— 什麼都沒證明)
  console.error(`\n✗ ${error.message}`)
  const missing = [...new Set(server.notFound)]
  if (missing.length) console.error('同源 404:', missing.join(', '))
  await server.stop()
  process.exit(1)
} finally {
  await server.stop()
}

if (SELFTEST) {
  if (fail === 0) { console.error('\n✗ 對照組:回報 0 與 99 都沒被 A1/A2 抓到 —— 邊界檢查失效'); process.exit(1) }
  if (!a7ControlRed || !a8ControlRed) { console.error('\n✗ A7 / A8 的對照組沒有紅 —— 這兩條判定分辨不出壞法'); process.exit(1) }
  console.log(`\n✓ 對照組:如預期紅(${fail} 條;A7、A8 的對照組也紅)`)
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 預掛緩衝的邊界與單調性成立')
process.exit(fail ? 1 : 0)
