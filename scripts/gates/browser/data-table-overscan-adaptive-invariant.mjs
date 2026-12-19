#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 隨機器能力自適應 「緩衝改成固定 AG `rowBuffer` 10」 sha:f377d01f681d
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 隨機器能力自適應 「不低於 consumer 的 overscan」 sha:f377d01f681d
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 隨機器能力自適應 「**捲動中,捲動方向那一側掛到 20 列**」 sha:f377d01f681d
 * @implements-reviewed 2026-12-17: 預掛緩衝「現況」加一句:捲動中捲動方向那一側掛到 20 列、反向仍 10 列;本檔加 A6(回報的 lead、畫面外實際掛的列數兩面都驗),A1–A5 不變
 * @implements-reviewed 2026-12-17: 預掛緩衝「現況」同日再加半句,指到「捲得比重畫快時不多掛」這個例外;本檔 A6 改成認得那個狀態(曾經進入過時,停下後回報基本緩衝也對),另加 A7 守那一段(下兩條宣告)
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「這一次重畫捲動方向那一側只掛基本緩衝、反向那一側不掛」 sha:651d8d0256e5
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「停下的那一次重畫把兩側補回基本緩衝」 sha:651d8d0256e5
 * @implements-reviewed 2026-12-18: 這一段只在已知限制第一條補現況(新字「雲端 CI 讀回這一格是紅的(合回第 45 輪)」與結構換代時上限 1.6 倍的指向);進入 / 退出的判準與掛的列數沒動,本檔判定不用改
 * 預掛緩衝必須隨機器能力自適應(2026-09-12)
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
 *   A6 **捲動中,捲動方向那一側掛到 max(緩衝, 20) 列,反向仍是緩衝那幾列**(2026-12-17)。驗兩件事:回報的 `lead` 欄位 = 20,
 *      而且捲完停住時(多掛的列留到下一次可視範圍變動才收回)畫面下緣以外實際掛著的列數與回報的 lead 相差不超過 2 列、
 *      畫面上緣以外的列數與緩衝相差不超過 2 列 —— 只驗回報值會放過「回報 20、實際沒掛」(M37)。
 *      對照組把 lead 欄位一起竄改成 0 / 99:回報值不對、與實際掛的列數對不上,兩條都必須紅。
 *      這一趟曾經「捲得比重畫快」(回報的 outran ≥ 1,慢機器上會發生)而且停下來時還在那個狀態 → 停下那一次重畫把兩側補回緩衝,
 *      回報的 lead = 緩衝也算對;實際掛的列數一樣要與回報的對得上。
 *   A7 **捲得比重畫快時不多掛**(2026-12-17;spec「捲得比重畫快時不多掛」)。兩面都驗,而且與機器快慢無關 —— 位移由本閘一步一步給,
 *      每一步等那一次重畫提交(列容器的子節點變動)當下讀:
 *      慢的一面:每步移動不到一個可視高度 → 每一步都不得進入(outrun=0、lead=20、trail=緩衝);
 *      快的一面:每步移動超過「可視高度 + 捲動方向多掛的高度」→ 每一步都必須進入(outrun=1、lead=緩衝、trail=0),停下後兩側補回緩衝。
 *      兩面都另驗「掛著的列數 − 可視列數」與回報的 lead + trail 相差不超過 2 列(只驗回報值會放過「回報了、實際沒照做」)。
 *      機制被拿掉 → 快的一面紅;永遠進入 → 慢的一面紅。重畫等不到(5 秒)、可捲的距離不夠走 2 步 = 儀器失效,同樣紅。
 *
 * 對照組(`--selftest`):**在頁面裡竄改 `data-shell-state` 的 overscan 欄位**(快的那次改成 0、慢的那次改成 99),
 * 讓閘走**完整的讀取路徑**拿到壞值 → A1(低於下限)/ A2(高於 AG Grid 值)/ A3(能力越強反而更小)三條都必須紅。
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
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md:49 「| 2× 以上 | 負值 | **5**(下限) |」
const MIN_OVERSCAN = 5
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md:28 「要求它留在 **Long Tasks API 的 50ms 界線**內」
const LONG_TASK_MS = 50
// 捲動方向那一側的緩衝(data-table.tsx `SCROLL_LEAD_ROW_BUFFER`;spec「預掛緩衝」現況)
const SCROLL_LEAD_ROW_BUFFER = 20
// 畫面外列數與回報值容許差幾列:表頭黏在捲動盒頂端佔一列高、可視範圍的頭尾各可能壓到半列
const ROW_COUNT_SLACK = 2
const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
let fail = 0
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) fail++ }

// 每次取樣各自啟動瀏覽器:沙箱參數帶 `--single-process`,關掉一個 page 會把整個瀏覽器帶走
// (實測 `browser.newPage: Target page, context or browser has been closed`)。
// 每次取樣各自啟動瀏覽器:沙箱參數帶 `--single-process`,關掉一個 page 會把整個瀏覽器帶走。
const sample = async (cpu, forcedOverscan = null) => {
  const browser = await launchBrowser()
  let out
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
    await page.addInitScript(() => { window.__DT_DEBUG_SHELL = true })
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
      // 捲動是本閘的刺激,不是等待:要先捲過幾步,costPerRow 才會從初始種子收斂到這台機器的實測值。
      // 每步之間的 24ms 是刺激的節奏(連續滾輪的速率),不是「已渲染」的代理。
      beforeSettle: async (p) => {
        await p.mouse.move(700, 400)
        for (let i = 0; i < 10; i += 1) { await p.mouse.wheel(0, 500); await p.waitForTimeout(24) }
      },
      // 捲完之後等版面(含 data-shell-state)連續靜止,再在同一個 task 裡讀 —— 取代原本固定睡 600ms。
      // 緩衝與 oc* 輸入是同一次捲動 commit 一起寫的、閒置時凍住(data-table.tsx `if (scrolling || …)`),
      // 所以 isScrolling 250ms 尾巴之後那次閒置 commit 不改讀到的值。
      settleFrames: 10,
      probe: () => {
        const state = document.querySelector('[data-shell-state]')?.getAttribute('data-shell-state') ?? ''
        const rows = [...document.querySelectorAll('[data-index]')]
        const rowHeight = rows[0]?.getBoundingClientRect().height ?? 0
        // A6:捲動盒可視範圍以外實際掛著的列(下緣以外 = 捲動方向那一側;本閘只往下捲)
        const box = document.querySelector('[data-datatable-hscroll]')?.getBoundingClientRect()
        // 一列可能有不只一個帶 data-index 的元素(列外殼與裡面的列),同一個索引只算一次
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
    // A7:一步一步給位移(只在不節流那一趟做:判定只看位移,與機器快慢無關,節流只會讓它更久)
    if (cpu === 1) {
      out.steps = await page.evaluate(async ({ leadRows }) => {
        const box = document.querySelector('[data-datatable-hscroll]')
        const firstRow = document.querySelector('[data-index]')
        if (!box || !firstRow) return { error: '找不到捲動盒或列' }
        const rowsParent = firstRow.parentElement
        const rowHeight = firstRow.getBoundingClientRect().height
        const read = () => {
          const kv = Object.fromEntries((document.querySelector('[data-shell-state]')?.getAttribute('data-shell-state') ?? '').split(' ').filter(Boolean).map((x) => x.split('=')))
          const b = box.getBoundingClientRect()
          const byIndex = new Map()
          for (const r of document.querySelectorAll('[data-index]')) { const k = r.getAttribute('data-index'); if (!byIndex.has(k)) byIndex.set(k, r.getBoundingClientRect()) }
          const rects = [...byIndex.values()]
          const visible = rects.filter((r) => r.bottom > b.top && r.top < b.bottom).length
          return { outrun: kv.outrun, lead: Number(kv.lead), trail: Number(kv.trail), outran: Number(kv.outran), mounted: rects.length, visible }
        }
        // 等「下一次列有換過的重畫」提交,在提交的那個 task 結束時讀(MutationObserver 的回呼排在那次提交之後、任何計時器之前)
        const stepAndRead = (px) => new Promise((resolve) => {
          const timer = setTimeout(() => { mo.disconnect(); resolve({ timeout: true }) }, 5000)
          const mo = new MutationObserver(() => { mo.disconnect(); clearTimeout(timer); resolve(read()) })
          mo.observe(rowsParent, { childList: true })
          box.scrollTop += px
        })
        const idle = async () => {
          // 停捲:等回報的 outrun 回到 0 而且列數連續 20 個影格不變(虛擬化器的「還在捲」尾巴 150ms 之後那一次重畫)
          let same = 0; let last = -1; const t0 = performance.now()
          while (same < 20 && performance.now() - t0 < 5000) {
            await new Promise((r) => requestAnimationFrame(() => r()))
            const n = document.querySelectorAll('[data-index]').length
            same = n === last ? same + 1 : 0; last = n
          }
          return read()
        }
        const viewportPx = box.clientHeight
        const slowStep = Math.floor(viewportPx * 0.8)
        const fastStep = Math.ceil(viewportPx + leadRows * rowHeight + rowHeight)
        box.scrollTop = 0
        await idle()
        const room = box.scrollHeight - box.clientHeight
        const run = async (px) => {
          const n = Math.min(4, Math.floor((room - box.scrollTop) / px))
          const snaps = []
          for (let i = 0; i < n; i += 1) snaps.push(await stepAndRead(px))
          return snaps
        }
        const slow = await run(slowStep)
        const afterSlow = await idle()
        const fast = await run(fastStep)
        const afterFast = await idle()
        return { rowHeight, viewportPx, slowStep, fastStep, room, slow, afterSlow, fast, afterFast }
      }, { leadRows: SCROLL_LEAD_ROW_BUFFER })
    }
  } finally {
    await browser.close()
  }
  const kv = Object.fromEntries(out.state.split(' ').filter(Boolean).map((s) => s.split('=')))
  const visibleRowCount = Math.max(1, Math.ceil(out.viewportHeight / Math.max(1, out.rowHeight)))
  // costPerRow / fixed 只印在報告行(2026-12-14 起緩衝不再由它們算;oc* 欄位隨公式退場,`??` 留著讀舊建置)。
  return {
    overscan: Number(kv.overscan),
    costPerRow: Number(kv.ocCostPerRow ?? kv.costPerRow),
    fixed: Number(kv.ocFixed ?? kv.fixed),
    visibleRowCount: Number(kv.ocRows) > 0 ? Number(kv.ocRows) : visibleRowCount,
    lead: Number(kv.lead), below: out.below, above: out.above,
    trail: Number(kv.trail), outran: Number(kv.outran), steps: out.steps ?? null,
  }
}

// 報告用:一次全量 commit(視窗列 + 上下各 overscan)離 50ms 長工界線還有多少(不參與判定)
const predictedHeadroom = (s) => LONG_TASK_MS - s.fixed - s.visibleRowCount * s.costPerRow

try {
  // 對照組:快的那次強制 0(低於下限)、慢的那次強制 99(高於上限,且讓 A3 的單調性反過來)
  const fast = await sample(1, SELFTEST ? 0 : null)
  const slow = await sample(SELFTEST ? 1 : 4, SELFTEST ? 99 : null)
  const report = (label, s) => console.log(`  ${label}:overscan=${s.overscan} costPerRow=${s.costPerRow} fixed=${s.fixed} 視窗列=${s.visibleRowCount} 預測餘裕=${predictedHeadroom(s).toFixed(1)}ms`)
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
       `實際 ${smp.overscan} / 應 ${expected}(costPerRow ${smp.costPerRow} fixed ${smp.fixed} 視窗列 ${smp.visibleRowCount})`)
  }
  // A6(2026-12-17):捲動方向那一側 = max(緩衝, 20)。回報值與實際掛的列數都驗;對照組的 0 / 99 兩條都必紅。
  const expectedLead = Math.max(expected, SCROLL_LEAD_ROW_BUFFER)
  for (const [label, smp] of [['不節流', fast], [SELFTEST ? '對照' : '4×', slow]]) {
    // 這一趟曾經捲得比重畫快、停下時還在那個狀態 → 停下那一次重畫把兩側補回緩衝(回報 lead = 緩衝);沒發生過就只能是 20
    const leadOk = smp.lead === expectedLead || (smp.outran >= 1 && smp.lead === expected)
    ck(`A6 ${label}:捲動方向那一側回報的 lead = max(緩衝 ${expected}, ${SCROLL_LEAD_ROW_BUFFER})(這一趟曾經捲得比重畫快時,停下後是緩衝 ${expected} 也對)`, leadOk, `實際 ${smp.lead} / 應 ${expectedLead};這一趟捲得比重畫快 ${smp.outran} 次`)
    ck(`A6 ${label}:畫面下緣以外實際掛的列數與回報的 lead 相差 ≤ ${ROW_COUNT_SLACK} 列`, Number.isFinite(smp.below) && Math.abs(smp.below - smp.lead) <= ROW_COUNT_SLACK, `下緣以外 ${smp.below} 列 / 回報 lead ${smp.lead}`)
    ck(`A6 ${label}:反向(畫面上緣以外)仍是緩衝那幾列,相差 ≤ ${ROW_COUNT_SLACK} 列`, Number.isFinite(smp.above) && Math.abs(smp.above - expected) <= ROW_COUNT_SLACK, `上緣以外 ${smp.above} 列 / 緩衝 ${expected}`)
  }
  // A7(2026-12-17):捲得比重畫快時不多掛。位移由上面一步一步給,所以判定與機器快慢無關。
  {
    const st = fast.steps
    if (!st || st.error) ck('A7 讀得到逐步量測', false, st?.error ?? '沒有逐步量測(儀器失效)')
    else {
      const all = [...st.slow, ...st.fast]
      ck('A7 儀器:快慢兩面各走得到 ≥ 2 步,而且每一步都等得到重畫', st.slow.length >= 2 && st.fast.length >= 2 && all.every((x) => !x.timeout),
         `慢 ${st.slow.length} 步 / 快 ${st.fast.length} 步(可捲 ${st.room}px;慢每步 ${st.slowStep}px、快每步 ${st.fastStep}px);等不到重畫 ${all.filter((x) => x.timeout).length} 步`)
      const fmt = (x) => (x.timeout ? '等不到' : `outrun=${x.outrun} lead=${x.lead} trail=${x.trail} 掛${x.mounted}/可視${x.visible}`)
      const rowsMatch = (x) => Number.isFinite(x.mounted) && Math.abs((x.mounted - x.visible) - (x.lead + x.trail)) <= ROW_COUNT_SLACK
      ck(`A7 慢的一面(每步 ${st.slowStep}px,不到一個可視高度 ${st.viewportPx}px):每一步都不進入,捲動方向那一側 ${expectedLead} 列、反向 ${expected} 列`,
         st.slow.length >= 2 && st.slow.every((x) => !x.timeout && x.outrun === '0' && x.lead === expectedLead && x.trail === expected), st.slow.map(fmt).join(' → '))
      ck(`A7 快的一面(每步 ${st.fastStep}px ≥ 可視高度 + 多掛的 ${SCROLL_LEAD_ROW_BUFFER} 列):每一步都進入,捲動方向那一側退回 ${expected} 列、反向不掛`,
         st.fast.length >= 2 && st.fast.every((x) => !x.timeout && x.outrun === '1' && x.lead === expected && x.trail === 0), st.fast.map(fmt).join(' → '))
      ck(`A7 掛著的列數 − 可視列數 與回報的 lead + trail 相差 ≤ ${ROW_COUNT_SLACK} 列(慢、快每一步)`, all.length >= 4 && all.every((x) => !x.timeout && rowsMatch(x)), all.map((x) => (x.timeout ? '等不到' : `${x.mounted - x.visible}/${x.lead + x.trail}`)).join(' '))
      const fastEntered = st.fast.length ? st.fast[st.fast.length - 1].outran - (st.afterSlow.outran || 0) : 0
      ck('A7 進入次數有記到(快的一面之後 outran 比之前多)', fastEntered >= 1, `慢的一面之後 ${st.afterSlow.outran} → 快的一面最後一步 ${st.fast.length ? st.fast[st.fast.length - 1].outran : '—'}`)
      ck(`A7 停下後兩側補回緩衝(outrun=0、lead=${expected}、trail=${expected},掛著的列數對得上)`,
         st.afterFast.outrun === '0' && st.afterFast.lead === expected && st.afterFast.trail === expected && rowsMatch(st.afterFast), fmt(st.afterFast))
    }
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
  console.log(`\n✓ 對照組:如預期紅(${fail} 條)`)
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 預掛緩衝的邊界與單調性成立')
process.exit(fail ? 1 : 0)
