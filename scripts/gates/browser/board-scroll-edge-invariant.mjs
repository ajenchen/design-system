#!/usr/bin/env node
// @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則 「2. **一整塊貼邊 → 上下跟左右一樣 `loose`**(眼睛會比一整塊的四邊)。」 sha:a781ad4c8500
// @implements-reviewed 2026-12-09: 「總原則」只在第 6 條(不歸這段、照各自規則的清單)把「整頁狀態」補成「整頁狀態與靠上的空狀態」,第 2 條一字未改,判定不用改
// ═══════════════════════════════════════════════════════════════════════════
// 看板範例的捲動區到主區底、橫向捲軸貼主區底、欄底離主區底 loose(BL-354,2026-12-08)
// ═══════════════════════════════════════════════════════════════════════════
//
// 範例:AppShell 展示「看板檢視頁」(不分泳道)與「看板檢視頁:依任務群組分泳道」(components/AppShell/_board-view.tsx)。
// 看板的寫法是「捲動區到邊、留白在內容裡」(_board-layout.ts BOARD_SCROLL_BLEED:捲動容器抵掉整頁那一層的左右 loose、
//   捲動內容自己帶左右 loose)。底部同一件事:捲動區底 = 主區底,底部那段 loose 在捲動內容裡;欄 / 格子最低到離主區底 loose
//   (layoutSpace.spec.md 總原則 ③ 第 2 條:格子 = 一整塊,上下跟左右一樣 loose)。
// 由來:workspace 2026-12-08 轉述 owner「為何 board 的水平捲軸會懸空？」—— 修前不分泳道時 loose 寫在整頁那一層的 pb(捲動區外面),
//   捲動區底離主區底 loose,橫向捲軸畫在捲動區底緣、下面再空一條 loose。
//
// 量(真瀏覽器、真捲軸:拿掉 headless 預設的 --hide-scrollbars;md / lg 兩種密度;視窗 1024×640 讓看板一定橫向放不下、欄一定撐到上限):
//   A. 不分泳道:捲動區(看板 ScrollArea 根)底 = 主區(#app-shell-main)底;指標移進看板後出現的橫向捲軸底 = 主區底;
//      最高的欄底 = 主區底 − loose(至少一欄撐到上限、欄裡自己在捲);看板那一塊不能上下捲(欄的最大高有扣掉底部 loose);主區本身不捲。
//   B. 分泳道:捲動區底 = 主區底;橫向捲軸底 = 主區底;捲到最底時最後一個泳道底 = 主區底 − loose;主區本身不捲。
//   C. 空狀態(搜尋打一串對不到的字):沒有看板捲動區、沒有橫向捲軸;整頁那一層的底內距 = loose(照舊);主區本身不捲。
//   loose 用探針元素量 `var(--layout-space-loose)` 的實際像素(在看板那一層裡,跟著密度)。
// 判定是純函式 judge;`--selftest` 跑判定表(修前實量的形狀、欄最大高沒扣 loose、泳道底少了 loose、空狀態多出捲動區 必紅;量不到 = 儀器失效)。
//
// Run: `node scripts/gates/browser/board-scroll-edge-invariant.mjs [--selftest] [--static=<storybook 建置>] [--shots=<資料夾> --shot-prefix=<字首>]`
//   --static 指定別的建置(修前 / 修後對照);--shots 把 md 密度三種畫面各存一張(捲軸浮出時)。
//
// @gate-contract
//   保證: 看板範例不分泳道 / 分泳道兩種,捲動區底與橫向捲軸底都貼主區底,欄(泳道)最低到離主區底 loose;不分泳道時看板整塊不上下捲;
//         空狀態沒有捲動區、整頁那一層的底內距照舊 loose。量的是元素位置本身(getBoundingClientRect)與捲動距離,不讀 class。
//   紅: 對照組 = 修前建置(83582e3e):不分泳道兩種密度的捲動區底與橫向捲軸底離主區底 loose,紅並指名「橫向捲軸懸空」;
//       --selftest 判定表(修前實量形狀 / 欄最大高沒扣 loose / 泳道底少了 loose / 空狀態多出捲動區 必紅),
//       meta-test scripts/tests/gates/browser/test-board-scroll-edge-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠;看板沒有橫向放不下、捲軸沒浮出、沒有一欄撐到上限、泳道捲不動、空狀態沒出現 = 儀器失效(exit 2,不讀成綠);
//       位置是開頁 / 捲動 / 指標移入之後版面靜止的穩態值,重跑結果相同。

import { join, resolve } from 'node:path'

const TOL = 0.5
const r1 = (v) => Math.round(v * 10) / 10
const off = (a, b) => Math.abs(a - b) > TOL

/**
 * @param {{ mode: 'status' | 'lanes' | 'empty', density: string } & Record<string, any>} m 一個密度 × 一種畫面的量測
 * @returns {{ bad: string[], instrument: string[] }}
 */
export function judge(m) {
  const bad = [], instrument = []
  const at = `${m.mode === 'status' ? '不分泳道' : m.mode === 'lanes' ? '分泳道' : '空狀態'} @${m.density}`
  if (!m || m.missing) return { bad, instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  if (!(m.loose > 0)) instrument.push(`${at}:量不到 loose(${m.loose})`)
  if (m.mainOverflow > 1) bad.push(`${at}:主區本身多出 ${r1(m.mainOverflow)}px 可捲(看板撐出主區)`)
  if (m.mode === 'empty') {
    if (!m.emptyVisible) instrument.push(`${at}:空狀態沒出現(搜尋沒生效?)`)
    if (m.scroller) bad.push(`${at}:空狀態不該有看板捲動區`)
    if (m.bar) bad.push(`${at}:空狀態不該有橫向捲軸`)
    if (off(m.framePadBottom, m.loose)) bad.push(`${at}:整頁那一層的底內距 ${r1(m.framePadBottom)},應 = loose ${r1(m.loose)}(空狀態照舊)`)
    return { bad, instrument }
  }
  if (!(m.hOverflow > 1)) instrument.push(`${at}:看板沒有橫向放不下(多出 ${m.hOverflow}px),量不到橫向捲軸`)
  if (!m.bar) instrument.push(`${at}:指標移進看板後橫向捲軸沒浮出`)
  if (off(m.scrollerBottom, m.mainBottom)) bad.push(`${at}:捲動區底 ${r1(m.scrollerBottom)} ≠ 主區底 ${r1(m.mainBottom)}(差 ${r1(m.mainBottom - m.scrollerBottom)}):捲動區沒到邊`)
  if (m.bar && off(m.bar.bottom, m.mainBottom)) bad.push(`${at}:橫向捲軸懸空 —— 捲軸 ${r1(m.bar.top)}–${r1(m.bar.bottom)},主區底 ${r1(m.mainBottom)}(下面空 ${r1(m.mainBottom - m.bar.bottom)})`)
  const want = m.mainBottom - m.loose
  if (m.mode === 'status') {
    if (!(m.capped > 0)) instrument.push(`${at}:沒有一欄撐到最大高(欄裡都沒在捲),量不到「欄最高到哪」`)
    if (off(m.colMaxBottom, want)) bad.push(`${at}:最高的欄底 ${r1(m.colMaxBottom)},應 = 主區底 − loose = ${r1(want)}`)
    if (m.vOverflow > 1) bad.push(`${at}:看板整塊多出 ${r1(m.vOverflow)}px 可上下捲(欄的最大高沒扣掉底部 loose)`)
  } else {
    if (!(m.vScrollable > 1)) instrument.push(`${at}:泳道上下捲不動(多出 ${m.vScrollable}px),量不到「捲到底」`)
    if (off(m.lastLaneBottom, want)) bad.push(`${at}:捲到底時最後一個泳道底 ${r1(m.lastLaneBottom)},應 = 主區底 − loose = ${r1(want)}`)
    if (!(m.headerPoints > 0)) instrument.push(`${at}:欄頭列一個取樣點都沒有(找不到固定在上面的欄頭列?)`)
    if (off(m.headerTop, m.viewportTop)) bad.push(`${at}:捲到底時欄頭列頂 ${r1(m.headerTop)} ≠ 捲動區頂 ${r1(m.viewportTop)}(欄頭列沒有固定在上面)`)
    if (m.headerCovered > 0) bad.push(`${at}:捲到底時欄頭列有 ${m.headerCovered} / ${m.headerPoints} 個取樣點被捲過去的卡片蓋到`)
  }
  return { bad, instrument }
}

// 判定表:修前實量(0.1.0-beta.162 83582e3e 建置、md、視窗 1024×640)與它的變形
const STATUS_OK = { mode: 'status', density: 'md', loose: 16, mainBottom: 640, mainOverflow: 0, hOverflow: 300, bar: { top: 630, bottom: 640 }, scrollerBottom: 640, capped: 2, colMaxBottom: 624, vOverflow: 0 }
const LANES_OK = { mode: 'lanes', density: 'md', loose: 16, mainBottom: 640, mainOverflow: 0, hOverflow: 300, bar: { top: 630, bottom: 640 }, scrollerBottom: 640, vScrollable: 500, lastLaneBottom: 624, headerTop: 133, viewportTop: 133, headerPoints: 600, headerCovered: 0 }
const EMPTY_OK = { mode: 'empty', density: 'md', loose: 16, mainOverflow: 0, emptyVisible: true, scroller: false, bar: false, framePadBottom: 16 }
const TABLE = [
  ['不分泳道:修後形狀', STATUS_OK, 'green'],
  ['不分泳道:修前形狀(loose 在捲動區外,捲動區底 / 捲軸離主區底 16)', { ...STATUS_OK, scrollerBottom: 624, bar: { top: 614, bottom: 624 }, colMaxBottom: 624 }, 'red'],
  ['不分泳道:捲動內容補了底部 loose,欄最大高卻沒扣(看板整塊多 16 可上下捲)', { ...STATUS_OK, colMaxBottom: 640, vOverflow: 16 }, 'red'],
  ['不分泳道:欄撐到主區底(少了底部 loose)', { ...STATUS_OK, colMaxBottom: 640 }, 'red'],
  ['不分泳道:主區本身捲得動', { ...STATUS_OK, mainOverflow: 16 }, 'red'],
  ['不分泳道:沒有一欄撐到上限 = 量不到', { ...STATUS_OK, capped: 0 }, 'instrument'],
  ['不分泳道:捲軸沒浮出 = 量不到', { ...STATUS_OK, bar: null }, 'instrument'],
  ['不分泳道:看板沒有橫向放不下 = 量不到', { ...STATUS_OK, hOverflow: 0 }, 'instrument'],
  ['分泳道:修後(= 修前)形狀', LANES_OK, 'green'],
  ['分泳道:底部 loose 不見了(最後一個泳道貼主區底)', { ...LANES_OK, lastLaneBottom: 640 }, 'red'],
  ['分泳道:loose 改寫在捲動區外(同不分泳道修前)', { ...LANES_OK, scrollerBottom: 624, bar: { top: 614, bottom: 624 }, lastLaneBottom: 608 }, 'red'],
  ['分泳道:捲不動 = 量不到', { ...LANES_OK, vScrollable: 0 }, 'instrument'],
  ['分泳道:卡片上的頭像(z-index 1)畫在欄頭列上面(修前實量 md 27 / 672 點)', { ...LANES_OK, headerCovered: 2 }, 'red'],
  ['分泳道:欄頭列跟著捲走(主區自己捲、看板沒在捲的形狀)', { ...LANES_OK, headerTop: -266 }, 'red'],
  ['分泳道:欄頭列沒取樣點 = 量不到', { ...LANES_OK, headerPoints: 0 }, 'instrument'],
  ['空狀態:修後(= 修前)形狀', EMPTY_OK, 'green'],
  ['空狀態:多出看板捲動區與捲軸', { ...EMPTY_OK, scroller: true, bar: true }, 'red'],
  ['空狀態:整頁那一層的底內距被拿掉', { ...EMPTY_OK, framePadBottom: 0 }, 'red'],
  ['空狀態:沒出現 = 量不到', { ...EMPTY_OK, emptyVisible: false }, 'instrument'],
  ['量不到 loose', { ...STATUS_OK, loose: NaN }, 'instrument'],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of TABLE) {
    const { bad, instrument } = judge(m)
    const got = instrument.length ? 'instrument' : bad.length ? 'red' : 'green'
    if (got !== want) f++
    console.log(`${got === want ? '✓' : '✗'} selftest「${name}」→ ${got}(應 ${want})`)
  }
  return f
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0)

const ARGS = process.argv.slice(2)
const argValue = (name) => ARGS.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { INSTRUMENT_FAIL_MARKER, openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = argValue('--static') ? resolve(argValue('--static')) : join(process.cwd(), 'storybook-static')
const SHOTS = argValue('--shots') ? resolve(argValue('--shots')) : null
const SHOT_PREFIX = argValue('--shot-prefix') ?? 'shot'
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER} 判定表不符`); process.exit(2) }

const C = 'design-system-components-appshell-展示--'
const RUNS = [
  { mode: 'status', story: `${C}board-view-by-status` },
  { mode: 'lanes', story: `${C}board-view-swimlanes` },
  { mode: 'empty', story: `${C}board-view-by-status` },
]
const DENSITIES = ['md', 'lg']
const REGION = '[role="region"][aria-label$=" board"]'

/** 頁面函式:量一種畫面。看板的捲動區 = 看板那一層裡第一個 Radix viewport 的根(欄裡的捲動區在它裡面、DOM 順序在後) */
const measurePage = (mode) => {
  const region = document.querySelector('[role="region"][aria-label$=" board"]')
  const main = document.getElementById('app-shell-main')
  if (!region || !main) return { missing: `找不到看板那一層或 #app-shell-main` }
  const probe = document.createElement('div')
  probe.style.paddingBottom = 'var(--layout-space-loose)'
  region.appendChild(probe)
  const loose = parseFloat(getComputedStyle(probe).paddingBottom)
  probe.remove()
  const mainBottom = main.getBoundingClientRect().bottom
  const mainOverflow = main.scrollHeight - main.clientHeight
  const vp = region.querySelector('[data-radix-scroll-area-viewport]')
  const root = vp?.parentElement ?? null
  // 橫向捲軸:範例把 <ScrollBar orientation="horizontal" /> 當 children 傳進去,Radix 把它畫在 viewport 裡(絕對定位、對齊根);
  // 認法 = 這個捲動區自己的(最近的 viewport 是外層這一個,或直接掛在根上)、data-orientation="horizontal" 而且帶 data-state 的那一條
  const barEl = root ? [...root.querySelectorAll('[data-orientation="horizontal"][data-state]')]
    .find((c) => c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp) : null
  const barRect = barEl?.getBoundingClientRect()
  const bar = barRect && barRect.height > 0 ? { top: barRect.top, bottom: barRect.bottom } : null
  if (mode === 'empty') {
    const frame = region.firstElementChild
    return {
      loose, mainBottom, mainOverflow, scroller: !!vp, bar: !!barEl,
      emptyVisible: !!region.querySelector('[role="status"] button') && region.textContent.includes('No work items match'),
      framePadBottom: parseFloat(getComputedStyle(frame).paddingBottom),
    }
  }
  if (!vp) return { missing: '找不到看板的捲動區' }
  const out = { loose, mainBottom, mainOverflow, bar, scrollerBottom: root.getBoundingClientRect().bottom, hOverflow: vp.scrollWidth - vp.clientWidth }
  if (mode === 'status') {
    const content = vp.firstElementChild?.firstElementChild
    const cols = content ? [...content.children] : []
    const inner = cols.map((c) => c.querySelector('[data-radix-scroll-area-viewport]'))
    return {
      ...out,
      colMaxBottom: Math.max(...cols.map((c) => c.getBoundingClientRect().bottom)),
      capped: inner.filter((v) => v && v.scrollHeight - v.clientHeight > 1).length,
      vOverflow: vp.scrollHeight - vp.clientHeight,
    }
  }
  const lanes = [...region.querySelectorAll('section')]
  // 欄頭列(sticky,含它自己帶的底 tight):捲到底時仍貼在捲動區頂、捲過去的卡片不畫在它上面 ——
  // 整條欄頭列(在捲動區看得到的範圍內)每 8px 取一點,點到的元素要在欄頭列裡
  const content = vp.firstElementChild?.firstElementChild
  const header = content ? [...content.children].find((c) => getComputedStyle(c).position === 'sticky') : null
  const rr = root.getBoundingClientRect()
  let headerPoints = 0, headerCovered = 0
  if (header) {
    const hr = header.getBoundingClientRect()
    for (let y = Math.max(hr.top, rr.top) + 1; y <= Math.min(hr.bottom, rr.bottom) - 1; y += 8) {
      for (let x = Math.max(hr.left, rr.left) + 1; x <= Math.min(hr.right, rr.right) - 2; x += 8) {
        headerPoints++
        if (!header.contains(document.elementFromPoint(x, y))) headerCovered++
      }
    }
  }
  return {
    ...out, vScrollable: vp.scrollHeight - vp.clientHeight, lastLaneBottom: lanes.length ? lanes.at(-1).getBoundingClientRect().bottom : NaN,
    headerTop: header ? header.getBoundingClientRect().top : NaN, viewportTop: vp.getBoundingClientRect().top, headerPoints, headerCovered,
  }
}

const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { cleanup: () => sv.stop() })
const results = []
// 同一個分頁逐則重開(--single-process 下關掉分頁會連瀏覽器一起關)
const pg = await br.newPage({ viewport: { width: 1024, height: 640 } })
try {
  for (const density of DENSITIES) {
    for (const run of RUNS) {
      await pg.mouse.move(0, 0)
      const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(run.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
      await openStory(pg, url, { waitFor: `${REGION} [data-radix-scroll-area-viewport]`, settleFrames: 10, notFound: sv.notFound, label: `${run.story} @${density}` })
      if (run.mode === 'empty') {
        await pg.fill('input[aria-label="Search work items"]', 'zzzz-no-such-work-item')
        try { await pg.waitForFunction(() => document.querySelector('[role="region"][aria-label$=" board"]')?.textContent.includes('No work items match'), null, { timeout: 5000 }) } catch { /* 沒出現 → judge 判儀器失效 */ }
        await settleAfterInteraction(pg, { frames: 10 })
      } else {
        if (run.mode === 'lanes') {
          await pg.evaluate((sel) => { const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]'); if (vp) vp.scrollTop = vp.scrollHeight }, REGION)
          await settleAfterInteraction(pg, { frames: 6 })
        }
        // 橫向捲軸是 Radix type="hover":指標進到捲動區才浮出。移到捲動區左下角裡面一點(真的指標事件)
        const box = await pg.evaluate((sel) => { const r = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')?.parentElement?.getBoundingClientRect(); return r ? { x: r.left + 4, y: r.bottom - 4 } : null }, REGION)
        if (box) {
          await pg.mouse.move(box.x, box.y, { steps: 5 })
          try {
            await pg.waitForFunction((sel) => {
              const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')
              const root = vp?.parentElement
              return !!root && [...root.querySelectorAll('[data-orientation="horizontal"][data-state]')]
                .some((c) => (c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp) && c.getBoundingClientRect().height > 0)
            }, REGION, { timeout: 3000 })
          } catch { /* 沒浮出 → judge 判儀器失效 */ }
          await settleAfterInteraction(pg, { frames: 6 })
        }
      }
      const m = { mode: run.mode, density, ...(await pg.evaluate(measurePage, run.mode)) }
      results.push(m)
      if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-${run.mode}.png`) })
    }
  }
} catch (e) {
  await br.close(); await sv.stop()
  if (e instanceof StoryRenderInstrumentError) { console.error(`✗ ${e.message}`); process.exit(2) }
  throw e
}
await br.close(); await sv.stop()

let red = 0, inst = 0
for (const m of results) {
  const { bad, instrument } = judge(m)
  const nums = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? r1(v) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, r1(b)])) : v]))
  console.log(JSON.stringify(nums))
  for (const b of instrument) { inst++; console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${b}`) }
  for (const b of bad) { red++; console.log(`✗ ${b}`) }
}
if (inst) { console.log(`\n✗ ${INSTRUMENT_FAIL_MARKER} ${inst} 項量不到(不是產品裁決,也不算通過)`); process.exit(2) }
console.log(red ? `\n✗ ${red} 項未通過` : '\n✓ 全部通過(捲動區與橫向捲軸貼主區底、欄底離主區底 loose、空狀態照舊)')
process.exit(red ? 1 : 0)
