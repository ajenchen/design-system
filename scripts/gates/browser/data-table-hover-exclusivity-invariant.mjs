#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「不變式有兩半:**(a) 亮著的那一列是指標底下那一列**(下一段)、**(b) 同一時間最多一列亮**」
 * DataTable：同一時間最多一列 hover(2026-09-16,user：「捲動之後很容易會出現一個畫面同時有兩筆 row 呈現 hover 的狀態」)。
 *
 * SSOT：`components/DataTable/data-table-scroll-performance.spec.md`「同一時間最多一列 hover」段的不變式(2026-09-27 自 data-table.spec.md 拆出)——
 *   **同一時間最多一列被標記,而且是指標底下那一列**。
 * 根因(修前)：標記由三個寫入者各自加減,清除用「瀏覽器記得的舊索引」定址;捲動時瀏覽器的命中點落後畫面 1–4 列,
 *   補正先把標記移到新列,遲來的 mouseout 去刪一個早就清掉的索引(空轉)→ 舊列標記成孤兒 → 遲來的 mouseover 只加不清 → 兩列同時亮。
 *   而且補正的快速略過條件只看「指標底下那列有沒有被標」,髒狀態下永遠成立 → 不會自己好(實測等 10 秒、滑到別列、移出表格都不會好)。
 *
 * **手勢必須是合成器驅動的平滑捲動**(CDP `Input.synthesizeScrollGesture` + speed):
 *   `page.mouse.wheel` 的離散事件不會製造「瀏覽器命中點落後畫面」那段落差,舊版程式在它底下是綠的 —— 用它當手勢
 *   等於假綠(2026-09-16 實測:同一支閘用滾輪跑舊版 build 全綠,換成合成手勢立刻紅)。指標全程不動,只捲動。
 *
 * 量的是**畫面真相**不是屬性(M32)：比對每一列的 computed background,與「多數列的底色」不同者即為亮著;
 * 同時附記屬性與原生 `:hover`,三者不一致時一併印出。
 *
 * **同頁兩張表**(2026-12-26 BL-1323;用 DS 原始碼直接打包量,不看範例):列號每張表都從 0 起,滑鼠一步從表 1 跳到表 2(同列號、不同列號、從把手出發),
 *   或表 2 從表 1 的列裡 portal 出去(列裡開的浮層),都只有指標底下那張表的那一列亮、把手只有一顆;移出去全熄。
 *   表 2 直接放在表 1 的格子裡(BL-1323 第二顆):滑內層的列,內層那一列與裝著它的外層那一列亮(指標真的在這兩列裡),外層同列號的別列不亮;停在內層的把手上也一樣。
 *   同一種放法再量兩件:內層某一列很高,外層同列號的列不跟著變高;格號相同時,選取框畫在外層按下去的那一格。
 *   對照組 = 把「只認自己這張表」拿掉(修前),每一種都必須紅。
 *
 * **離開視窗後還在捲**(2027-01-01):捲動後的補正用最後一次的滑鼠位置;滑鼠離開視窗不送移動事件,慣性還在捲就把舊位置的列又標亮。對照組 = 離開後送一次舊位置。
 *
 * 對照組(--selftest)：在取樣前對另一列硬加標記(模擬孤兒),偵測器必須判紅;不紅 = 量具無效。
 * 真對照組:拿修前的 build 跑本閘(`--static=<舊 build>`)必紅 —— 2026-09-16 實測 12 組手勢中 5 組留下兩列。
 * 用法：node scripts/gates/browser/data-table-hover-exclusivity-invariant.mjs [--static=<dir>] [--selftest]
 *
 * **story 沒渲染出來 / 手勢沒送出去 = 儀器失效(exit 1,訊息標 INSTRUMENT-FAIL),不是產品裁決**(2026-09-25,M37):
 * 每一組都經 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)開 story —— 等 Storybook 回報渲染完成、
 * 通過 render-health、捲動區出現、版面連續靜止 SETTLE_FRAMES 個影格,才取指標座標。取代原本的 load + 等捲動區 +
 * 固定睡 1000ms(「過了 1 秒」只是「表格已排好版」的代理)。等不到 → 點名 story、附同源 404,兩種模式都 exit 1
 * (不用 2:本閘與它的 meta-test 約定 exit 2 = 沒有 storybook-static → 略過,用 2 等於讓沒量到被當成略過);
 * --selftest 不得把「沒量到」算成對照組結果。合成手勢被 CDP 拒絕也一樣:原本 `.catch(() => {})` 吞掉,
 * 等於沒捲就量「最多一列亮」—— 必然綠。
 * **手勢真的捲動了表格,才算量到**(同日):CDP 的 yDistance 負值 = 往下捲、正值 = 往上捲(實測 -1500 → scrollTop 0→1500)。
 * 原本只有 y<0 的案例先預捲,於是 y=200/600/1200 三組是從頂端往上捲 —— scrollTop 0 → 0,一格都沒動,
 * 「停下後最多一列亮」必然成立;而那三組正是註解說「最容易留下孤兒」的**往回捲**。現在每一組都先往下捲 1500px,
 * 並核對手勢前後 scrollTop 往預期方向變了;沒變 = 儀器失效(不是通過)。改後 8 組照樣全綠、對照組照樣全紅
 * (y>0 三組實測 scrollTop 1500 → 1300 / 900 / 300)。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeBrowserBetweenRounds, launchBrowser, openStory, StoryRenderInstrumentError, requireFreshStorybookBuild, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { bundleDsHarness, compileDsCss, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const root = path.resolve(REPO, arg('static', 'storybook-static'))
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(root, ['packages/design-system/src/components/DataTable/data-table.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
const printNotFound = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'
// 開 story 後要求版面連續靜止幾個影格才取指標座標(量的是捲動區中心,要等排版與列的掛載副作用跑完)
const SETTLE_FRAMES = 10
/** 儀器失效:這一組沒量到(不是產品不符)。 */
class GestureInstrumentError extends Error {}

/** 停下後讀「畫面上亮著的列」:底色與多數列不同者。附記屬性與原生 :hover 供診斷。 */
const LIT = ([px, py]) => {
  const rows = [...document.querySelectorAll('[role="row"][data-row-index]')]
  const byBg = new Map()
  for (const r of rows) { const bg = getComputedStyle(r).backgroundColor; byBg.set(bg, (byBg.get(bg) ?? 0) + 1) }
  let base = null, most = -1
  for (const [bg, n] of byBg) if (n > most) { most = n; base = bg }
  const lit = rows.filter((r) => getComputedStyle(r).backgroundColor !== base)
  const under = (() => { const u = document.elementFromPoint(px, py); const ur = u instanceof Element ? u.closest('[data-row-index]') : null; return ur?.getAttribute('data-row-index') ?? null })()
  return {
    base, under,
    idx: [...new Set(lit.map((r) => r.getAttribute('data-row-index')))],
    attr: [...new Set([...document.querySelectorAll('[role="row"][data-hovered]')].map((r) => r.getAttribute('data-row-index')))],
    css: [...new Set(rows.filter((r) => r.matches(':hover')).map((r) => r.getAttribute('data-row-index')))],
  }
}

const TWO_TABLES = `
import * as React from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const ROWS = Array.from({ length: 4 }, (_, i) => ({ id: 'r' + i, title: '工單 ' + i }))
const TITLE = { id: 'title', accessorKey: 'title', header: '名稱', size: 200, meta: { type: 'string' } }
const Table = ({ columns = [TITLE], ...rest }: any) => <DataTable columns={columns} data={ROWS} getRowId={(r: any) => r.id} enableRowDrag onRowReorder={() => {}} maxHeight="none" {...rest} />
const OPENER = [TITLE, { id: 'open', header: '附件', size: 120, cell: ({ row }: any) => (row.index === 0 ? createPortal(<Table />, document.getElementById('floating')!) : '—') }]
const NEST = [{ id: 'inner', header: '子工單', size: 300, cell: ({ row }: any) => (row.index === 1 ? <div id="inner"><Table /></div> : '—') }]
// 外層與內層的列 id、欄 id 都相同;內層第 3 列的說明很長
const SAME = [{ ...TITLE, size: 120, meta: { type: 'string', editable: true } }, { id: 'note', accessorKey: 'note', header: '說明', size: 140, meta: { type: 'string', wrap: true } }]
const DATA = ROWS.map((r, i) => ({ ...r, note: i === 3 ? '這一列的說明很長,會折成好幾行。'.repeat(4) : '短' }))
const Same = ({ columns = SAME, data = DATA }: any) => <DataTable columns={columns} data={data} getRowId={(r: any) => r.id} pinnedLeftColumns={['title']} inlineEdit spreadsheetMode onCellCommit={() => {}} maxHeight="none" />
const HOLDER = [...SAME, { id: 'inner', header: '子工單', size: 300, meta: { wrap: true }, cell: ({ row }: any) => (row.index === 1 ? <div id="same-inner"><Same /></div> : '—') }]
const box = (id: string) => ({ id, style: { padding: '12px 24px', width: 480 } })
createRoot(document.getElementById('root')!).render(<TooltipProvider><div {...box('one')}><Table /></div><div {...box('two')}><Table /></div><div {...box('opener')}><Table columns={OPENER} /></div><div {...box('nest')}><Table columns={NEST} /></div><div {...box('same')} style={{ padding: '12px 24px', width: 640 }}><Same columns={HOLDER} data={DATA.map((r) => ({ ...r, note: '短' }))} /></div><div {...box('edit')}><DataTable columns={SAME} data={ROWS} getRowId={(r: any) => r.id} pinnedLeftColumns={['title']} pinnedRightColumns={['note']} inlineEdit onCellCommit={() => {}} maxHeight="none" /></div></TooltipProvider>)
`
/** 同頁兩張表(檔頭同名段)。`broken` = 修前:只看列號,不看是哪一張表 */
async function twoTables(broken) {
  const swap = (text, pairs) => pairs.reduce((out, [from, to]) => replaceOnce(out, from, to), text)
  const mutate = broken ? (file, src) => (file.endsWith('/DataTable/data-table.tsx') ? swap(src, [[/handle && overlayHost\?\.contains\(handle\)/, 'handle']])
    : file.endsWith('/DataTable/lib/own-table.ts') ? swap(src, [[/el\.closest\(TABLE\) === table/, 'true'], [/:scope > \[data-datatable-panel\] > \[data-row-index\]/, '[data-row-index]'], // 只有落在右釘選欄時才叫、而且晚到:移出表外留著,跳到右釘選欄把右邊剛標的清掉
      [/document\.addEventListener\('pointerover', over\)/, `document.addEventListener('mouseover', (e) => (e.target as Element).closest('[data-datatable-panel="right"]') && over(e as PointerEvent))`]]) : src) : undefined
  const [css, code] = [await compileDsCss({ root: REPO, extraSources: [TWO_TABLES] }), await bundleDsHarness({ root: REPO, harness: TWO_TABLES, harnessName: 'two-tables.tsx', mutate })]
  const own = await launchBrowser() // 自己一個瀏覽器(同 data-table-scrollbar-color 的原始碼段)
  try {
    const page = await own.newPage({ viewport: { width: 700, height: 2400 } })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0"><div id="root"></div><div id="floating" style="padding:12px 24px;width:480px"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    await page.addStyleTag({ content: css }); await page.addScriptTag({ content: code })
    await page.waitForSelector('#floating [data-row-index="3"]'); await untilSettled(page)
    const go = async (box, row, onHandle) => {
      const at = await page.evaluate(([box, row]) => { const t = document.querySelector(`#${box} [data-data-table-outer]`).getBoundingClientRect(), r = document.querySelector(`#${box} [data-row-index="${row}"]`).getBoundingClientRect(); return { x: t.x, y: r.y + r.height / 2 } }, [box, row])
      await page.mouse.move(at.x + (onHandle ? 5 : 160), at.y); await untilSettled(page)
    }
    /** 亮著的列(表:列號)與看得見的把手數 */
    const look = () => page.evaluate(() => `${[...new Set([...document.querySelectorAll('[data-row-index][data-hovered]')].map((r) => `${r.closest('[data-data-table-outer]').parentElement.closest('#one, #two, #opener, #floating, #inner, #nest').id}:${r.dataset.rowIndex}`))].join(',') || '沒有'}|把手 ${[...document.querySelectorAll('[data-row-drag-handle]')].filter((h) => Number(getComputedStyle(h).opacity) > 0).length}`)
    const out = []
    for (const [name, from, to, lit = `${to[0]}:${to[1]}|把手 1`] of [
      ['同一個列號', [['one', 1]], ['two', 1]], ['不同列號', [['one', 2]], ['two', 0]], ['從把手出發', [['one', 1], ['one', 1, true]], ['two', 1]], ['表 2 從表 1 的列裡 portal 出去', [], ['floating', 2]],
      ['表 2 在表 1 的格子裡', [], ['inner', 2], 'nest:1,inner:2|把手 2'], ['表 2 在表 1 的格子裡,停在它的把手上', [['inner', 3]], ['inner', 3, true], 'nest:1,inner:3|把手 2'],
    ]) {
      await page.mouse.move(690, 1); await untilSettled(page)
      for (const step of from) await go(...step)
      const before = await look()
      if (from[0]?.[0] === 'one' && before !== `one:${from[0][1]}|把手 1`) throw new GestureInstrumentError(`同頁兩張表「${name}」:跳過去之前應該只有表 1 那一列亮,量到 ${before}`)
      await go(...to); const after = await look()
      await page.mouse.move(690, 1); await untilSettled(page); const left = await look()
      out.push({ name, ok: after === lit && left === '沒有|把手 0', detail: `跳過去 ${after};移出去 ${left}` })
    }
    // 列高:外層有釘選欄(三區要對齊)時量每一列,內層那一列很高也不能撐到外層同列號的列
    const heights = await page.evaluate(() => [...document.querySelectorAll('#same [data-row-index]')].filter((r) => !r.closest('#same-inner')).reduce((all, r) => { (all[r.dataset.rowIndex] ??= []).push(Math.round(r.getBoundingClientRect().height)); return all }, {}))
    const tall = await page.evaluate(() => Math.round(document.querySelector('#same-inner [data-row-index="3"]').getBoundingClientRect().height))
    if (!(tall > heights[2][0] + 20)) throw new GestureInstrumentError(`格子裡的表格:內層第 3 列應該明顯比單行高,量到 ${tall}`)
    out.push({ name: '格子裡的表格,內層第 3 列很高', what: '外層同列號的列不跟著變高', ok: heights[3].every((h) => h === heights[2][0]), detail: `內層第 3 列 ${tall};外層各列 ${JSON.stringify(heights)}` })
    // 選取框:外層第 2 列中間區的格號跟內層第 2 列相同,內層在前面(釘選區的格排在內層之前,撞不到)
    const cell = await page.evaluate(() => { const c = [...document.querySelectorAll('#same [data-cell-id="r2:note"]')].find((e) => !e.closest('#same-inner')).getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height } })
    await page.mouse.click(cell.x + cell.w / 2, cell.y + cell.h / 2); await page.mouse.move(690, 1); await untilSettled(page)
    const frames = await page.evaluate(() => [...document.querySelectorAll('#same [aria-hidden]')].filter((l) => l.style.position === 'fixed' && l.style.inset === '0px').flatMap((l) => [...l.querySelectorAll('*')]).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0).map((b) => ({ x: b.x, y: b.y, w: b.width, h: b.height })))
    const near = (f) => Math.abs(f.y - cell.y) <= 3 && Math.abs(f.h - cell.h) <= 6 && Math.abs(f.w - cell.w) <= 6
    out.push({ name: '格子裡的表格,格號相同', what: '選取框畫在外層按下去的那一格', ok: frames.some(near), detail: `那一格 ${JSON.stringify(cell)};框 ${JSON.stringify(frames)}` })
    // 點格進編輯,文字換成輸入框;指標底下的元素被拆掉後緊接著離開整張表,瀏覽器不送滑出。跟瀏覽器補送滑進的時機搶先後,所以連做幾次,一次沒熄就算
    const text = await page.evaluate(() => { const c = document.querySelector('#edit [data-cell-id="r1:title"]').getBoundingClientRect(); return { x: c.x + 30, y: c.y + c.height / 2 } })
    const right = await page.evaluate(() => { const c = document.querySelector('#edit [data-cell-id="r1:note"]').getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 } })
    const stuck = { 列底色: 0, 釘選欄標記: 0, 跳到右釘選欄卻沒標: 0 }, TIMES = 12
    for (let i = 0; i < TIMES; i++) {
      await page.mouse.move(text.x, text.y); await untilSettled(page)
      await Promise.all([page.mouse.click(text.x, text.y), page.mouse.move(690, 1)]); await untilSettled(page)
      if (!(await page.evaluate(() => document.activeElement?.matches('#edit input, #edit textarea')))) throw new GestureInstrumentError('點格後沒有進編輯')
      const on = await page.evaluate(() => ['[data-hovered]', '[data-pinned-pointer]'].map((s) => document.querySelector(`#edit ${s}`) != null))
      if (on[0]) stuck.列底色++
      if (on[1]) stuck.釘選欄標記++
      const reset = async () => { await page.keyboard.press('Escape'); await page.mouse.move(text.x, text.y + 80); await page.mouse.move(690, 1); await untilSettled(page) }
      await reset()
      await page.mouse.move(text.x, text.y); await untilSettled(page)
      await Promise.all([page.mouse.click(text.x, text.y), page.mouse.move(right.x, right.y)]); await untilSettled(page)
      if (!(await page.evaluate(() => document.querySelector('#edit [data-pinned-pointer]')))) stuck.跳到右釘選欄卻沒標++
      await reset()
    }
    out.push({ name: '點格進編輯後立刻離開', what: '移出表外,列的底色與釘選欄的指標標記都拿掉;移到右釘選欄,指標標記還在', ok: Object.values(stuck).every((n) => !n), detail: `${TIMES} 次裡還留著 ${JSON.stringify(stuck)}` })
    return out
  } finally { await closeBrowserBetweenRounds(own) }
}

let browser
let failed = 0
let instrumentFailure = null
// 合成器驅動的平滑捲動:距離 × 速度(2026-09-16 重現矩陣;正負皆測 —— 往回捲最容易留下孤兒)
const CASES = [
  { y: -200, speed: 3000 }, { y: -200, speed: 6000 },
  { y: -600, speed: 3000 }, { y: -600, speed: 6000 },
  { y: -1200, speed: 6000 },
  { y: 200, speed: 3000 }, { y: 600, speed: 6000 }, { y: 1200, speed: 6000 },
]
try {
  browser = await launchBrowser(); const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
  await installPendingTimerLedger(page, { currentDocument: true })
  const cdp = await page.context().newCDPSession(page)
  const rec = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) failed++ }
  let sampled = 0
  for (const c of CASES) {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
      waitFor: '[data-datatable-hscroll]', settleFrames: SETTLE_FRAMES, notFound: server.notFound,
      navigationTimeoutMs: 90000, timeoutMs: 60000,
    })
    const point = await page.evaluate(() => {
      const cc = document.querySelector('[data-datatable-hscroll]') // 2026-12-13 BL-011 第 2 步:中間面板是整段虛擬高,取捲動盒的可視框中心
      const b = cc.getBoundingClientRect()
      return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }
    })
    // 手勢被 CDP 拒絕 = 這一組沒捲 → 儀器失效(不得讓「沒捲」量出「最多一列亮」)
    const gesture = (params) => cdp.send('Input.synthesizeScrollGesture', params).catch((error) => {
      throw new GestureInstrumentError(`合成捲動手勢被拒絕(y=${params.yDistance} speed=${params.speed}):${String(error?.message || error).split('\n')[0]}`)
    })
    const scrollTop = () => page.evaluate(() => document.querySelector('[data-datatable-hscroll]')?.scrollTop ?? null)
    // 每一組都先往下捲一段(yDistance 負值 = 往下),讓往回捲(y>0)的案例有空間 —— 從頂端往上捲一格都不會動
    await gesture({ x: point.x, y: point.y, yDistance: -1500, speed: 8000 }); await untilSettled(page) // 等預捲的慣性停下、虛擬列重畫
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y })
    await untilSettled(page) // 等指標移入後的 hover 標記寫上
    const primed = await page.evaluate(() => document.querySelectorAll('[role="row"][data-hovered]').length > 0)
    if (!sampled) rec(primed, '前提：指標停在列上時該列已亮(否則這支閘空轉)')
    const topBefore = await scrollTop()
    await gesture({ x: point.x, y: point.y, yDistance: c.y, speed: c.speed })
    await page.waitForTimeout(1600) // 不變式本身的定義:手勢停下 1.6 秒後讀(遲到的 mouseover / 補正都在這段內發生) —— 固定等待:被驗的性質本身有時間窗(手勢停下 1.6 秒後讀)
    const topAfter = await scrollTop()
    // 手勢要真的把表格往預期方向捲動(y<0 往下 → scrollTop 變大;y>0 往上 → 變小),否則這一組量的是靜止的表格
    if (topBefore === null || topAfter === null || Math.sign(topAfter - topBefore) !== -Math.sign(c.y)) {
      throw new GestureInstrumentError(`y=${c.y} speed=${c.speed} 的手勢沒有把表格往${c.y < 0 ? '下' : '上'}捲(scrollTop ${topBefore} → ${topAfter}),這一組沒量到`)
    }
    if (SELFTEST) {
      // 注入時機在**量測前一刻**:這一段只驗「偵測器看不看得見兩列亮著」。
      // 早一點注入會被修好的 `setHoveredRow` 在下一次捲動 commit 掃掉(那正是修正生效的證明,但會讓對照組空轉)。
      // 真正證明「這支閘會在該紅的時候紅」的是**拿修前的 build 跑它**:2026-09-16 實測 y=-200/-600 speed=6000 兩組留下
      // [47,51] / [47,61](指標在 51 / 61,47 是孤兒),與 user 回報一致。
      await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[role="row"][data-row-index]')].filter((r) => r.getBoundingClientRect().height > 0 && !r.hasAttribute('data-hovered'))
        if (rows[0]) rows[0].dataset.hovered = ''
      })
      await untilSettled(page) // 等硬加的標記重算樣式
    }
    const st = await page.evaluate(LIT, [point.x, point.y])
    sampled++
    const detail = `亮著的列 [${st.idx.join(',')}] / 屬性 [${st.attr.join(',')}] / 原生 :hover [${st.css.join(',')}];指標底下 row${st.under}`
    if (SELFTEST) rec(st.idx.length >= 2 || st.attr.length >= 2, `對照組 y=${c.y} speed=${c.speed}：硬加孤兒後必須量到 ≥2 列 | ${detail}`)
    else rec(st.idx.length <= 1 && st.attr.length <= 1, `y=${c.y} speed=${c.speed}(合成手勢,指標不動)→ 停下 1.6 秒後最多一列亮 | ${detail}`)
  }
  // 離開視窗後還在捲(觸控板的慣性):沒有一列該亮。直接寫捲動位置,跟機器快慢無關;對照組 = 離開後位置還留著(修前)
  {
    const at = await page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) } })
    const marked = () => page.evaluate(() => [...new Set([...document.querySelectorAll('[role="row"][data-hovered]')].map((r) => r.dataset.rowIndex))])
    await page.mouse.move(at.x, -8); await untilSettled(page)
    if (SELFTEST) await page.evaluate(() => { for (const r of document.querySelectorAll('[data-hovered]')) delete r.dataset.hovered }) // 前面硬加的孤兒
    await page.mouse.move(at.x, at.y); await untilSettled(page)
    if ((await marked()).length !== 1) throw new GestureInstrumentError('離開視窗之前,滑鼠底下應該剛好一列亮')
    await page.mouse.move(at.x, -8); await untilSettled(page); const left = await marked()
    if (SELFTEST) await page.evaluate(({ x, y }) => window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y })), at)
    const moved = await page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]'), from = b.scrollTop; b.scrollTop += from > 400 ? -400 : 400; return b.scrollTop !== from })
    if (!moved) throw new GestureInstrumentError('離開視窗後沒有捲動')
    await untilSettled(page); const after = await marked(), detail = `離開時亮 [${left}]、再捲之後亮 [${after}]`
    if (SELFTEST) rec(after.length > 0, `對照組 離開視窗後還在捲:位置還留著時必須量到有列亮 | ${detail}`)
    else rec(!left.length && !after.length, `滑鼠離開視窗後表格還在捲 → 沒有列亮 | ${detail}`)
  }
  for (const t of await twoTables(SELFTEST)) {
    if (SELFTEST) rec(!t.ok, `對照組 同頁兩張表,${t.name}:只看列號、格號時必須量到錯的 | ${t.detail}`)
    else rec(t.ok, `同頁兩張表,${t.name} → ${t.what ?? '只有指標底下的列亮,移出去全熄'} | ${t.detail}`)
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError) && !(error instanceof GestureInstrumentError)) { printNotFound(); throw error }
  instrumentFailure = error
} finally {
  await browser?.close()
  await server.stop()
}
// 儀器失效優先於任何判定(兩種模式都是):沒量到的那一組不是「最多一列亮」,也不是「對照組判紅」
if (instrumentFailure) {
  console.error(`✗ ${instrumentFailure instanceof StoryRenderInstrumentError ? instrumentFailure.message : `INSTRUMENT-FAIL story「${STORY}」${instrumentFailure.message} —— 這是儀器失效(沒量到),不是產品裁決`}`)
  printNotFound()
  process.exit(1)
}
if (failed) printNotFound()
if (SELFTEST) { const ok = failed === 0; console.log(ok ? `✓ selftest：對照組讓 ${CASES.length} 組手勢、離開視窗與同頁兩張表九種全判紅,量具有效` : '✗ selftest：對照組沒有全紅 —— 量具無效'); process.exit(ok ? 0 : 1) }
console.log(failed ? `✗ data-table-hover-exclusivity ${failed} 組失敗(SSOT：data-table.spec.md「列 hover」互斥不變式)` : `✅ data-table-hover-exclusivity PASS(${CASES.length} 組合成捲動手勢停下後都最多一列亮;同頁兩張表不互相留著)`)
process.exit(failed ? 1 : 0)
