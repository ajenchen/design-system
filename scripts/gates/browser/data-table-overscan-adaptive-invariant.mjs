#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 隨機器能力自適應 「緩衝改成固定 AG `rowBuffer` 10」 sha:bfdf4e4a0905
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 隨機器能力自適應 「不低於 consumer 的 overscan」 sha:bfdf4e4a0905
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 隨機器能力自適應 「**捲動中,捲動方向那一側掛到 20 列**」 sha:bfdf4e4a0905
 * @implements-reviewed 2026-12-17: 預掛緩衝「現況」加一句:捲動中捲動方向那一側掛到 20 列、反向仍 10 列;本檔加 A6(回報的 lead、畫面外實際掛的列數兩面都驗),A1–A5 不變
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
    ck(`A6 ${label}:捲動方向那一側回報的 lead = max(緩衝 ${expected}, ${SCROLL_LEAD_ROW_BUFFER})`, smp.lead === expectedLead, `實際 ${smp.lead} / 應 ${expectedLead}`)
    ck(`A6 ${label}:畫面下緣以外實際掛的列數與回報的 lead 相差 ≤ ${ROW_COUNT_SLACK} 列`, Number.isFinite(smp.below) && Math.abs(smp.below - smp.lead) <= ROW_COUNT_SLACK, `下緣以外 ${smp.below} 列 / 回報 lead ${smp.lead}`)
    ck(`A6 ${label}:反向(畫面上緣以外)仍是緩衝那幾列,相差 ≤ ${ROW_COUNT_SLACK} 列`, Number.isFinite(smp.above) && Math.abs(smp.above - expected) <= ROW_COUNT_SLACK, `上緣以外 ${smp.above} 列 / 緩衝 ${expected}`)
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
