#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**指標底下那一列永遠有 hover 反應」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「一趟至少取到 20 幀,而且指標底下至少換過 3 個不同的列,才拿來下判定。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「不夠的那一趟作廢、換全新頁面重跑,最多 3 趟;每一趟都不夠 = 儀器失效,照樣紅,但不算列沒有反應。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「看到「指標在上面卻沒反應」的幀,不管取到幾幀都當場紅,不重跑。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#邊界案例 「**才剛打開就被捲走 → 收起,不是藏**」
 * 「指標底下那一列永遠有 hover 反應」不變式(2026-09-11)
 *
 * user 原話:「連 hover table row 的反應都是延遲很久,游標明明到了,table row 的反應卻要等好一陣子」。
 *
 * 根因(兩層,都實測過):
 *   1. **捲動中先畫的灰列沒有 hover 底色**:hover 代理把 `data-hovered` 標上去,卻什麼都不顯示,看到的就是「游標在上面、
 *      整列沒反應」(4× 節流實測 505ms、6 幀)。灰列 2026-12-26 已連程式碼拿掉(BL-1365);這條不變式管每一列,不分是哪一種。
 *   2. **捲動中瀏覽器不重新派送 hover**。整段合成手勢期間指標底下那一列一次 `mouseover` 都沒收到,
 *      `data-hovered` 留在早已捲出視窗的舊列上。CSS `:hover` 沒這問題(瀏覽器每幀自己算),
 *      AG Grid(`.ag-row:hover`)/ MUI X 都走 CSS;本表為了跨三個捲動區同步同一「邏輯列」才用代理,
 *      所以得自己補上瀏覽器免費提供的那一半 → `syncHoverUnderPointer` 在每次捲動 commit 後對一次。
 *
 * 量法:指標放在中央捲動區正中央後**完全不動**,逐幀用 `elementFromPoint` 取指標底下那一列,
 *   記錄它有沒有 `data-hovered` 以及背景色是不是透明。不變式 = **沒有任何一幀是「沒有 hover 反應」**。
 *   對照組(`--selftest`):注入 CSS 把 `[data-hovered]` 的底色改透明 → 必須紅(證明這支閘在該紅時會紅)。
 *
 * 前提:指標底下那一列真的換過(≥3 個不同的 data-row-index),沒在捲就不算數。
 * 對照組注入 CSS 而不改寫 bundle 的 class 串(2026-09-14):改寫的那一版打不到實際觀測的元素(改了 1 個 chunk、0/159 幀沒反應),該紅不紅。
 *
 * **開 story(2026-09-25)**:改用 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 *   Storybook 回報渲染完成(含 play)+ render-health + 被量的捲動區本身 + 版面連續 10 影格靜止,才開始放指標。
 *   取代原本的 `networkidle` + 固定睡 1500ms(兩者都是「畫面就緒」的代理)。story 開不起來 = 儀器失效:
 *   點名 story、附同源 404、exit 1(不用 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 exit 2 讀成「環境起不來 → 略過」,沒量到會被 meta-test 當成綠)—— 不是產品裁決,**--selftest 下也不會被算成「對照組如預期紅了」**。
 *
 * **取樣不夠 = 儀器失效,不是列沒反應(2026-12-22)**:判定住 lib/hover-latency-policy.mjs `rowUnderPointerVerdict`。機器慢到一趟取不到
 *   20 幀時那一趟作廢,換全新頁面重跑,最多 3 趟;每一趟都不夠 → 印 INSTRUMENT-FAIL、照樣 exit 1(不算過)。
 *   任何一趟看到「游標在上面卻沒反應」就當場紅,不重跑、也不管取到幾幀。
 *
 * **甩完還沒停就點那一列的「⋯」(2027-01-02,BL-1629)**:那一列接著就捲走,選單開在看不到的地方、焦點卻在裡面,按 Esc 表格跳回那一列。
 *   不變式 = 停下來之後要嘛看得到選單,要嘛沒有選單而且按 Esc 位置不變。一開始捲就把主執行緒卡住,滾輪與按下都在卡住時送到 ——
 *   按下去那一刻表格還沒換列,每一次都點得中,跟機器快慢無關(照真人的時序,點中的機會看運氣)。
 *   焦點停在「⋯」上按 Enter、空白鍵、↓ 打開的只是藏起來、按 Esc 捲回那一列(BL-1234),這裡量的是還在捲的時候表格不往回跳:照滑鼠那樣收起,焦點一還給「⋯」就把那一列捲回來。
 *   對照組(兩種模式都跑):正常打開、看過了才滾走 —— 照規格只是藏起來、按 Esc 捲回那一列(BL-1234),同一支判定必須讀成「看不到、會跳」;讀不出來 = 上一條的綠燈不算。
 *   沒點中、沒打開過、按下之後表格沒再捲遠 = 儀器失效(照樣紅)。
 *   可編輯格(下拉、日期)照同一條量:點下去才換成欄位、打開的是 Popover 那一支,不是選單那一支。
 *
 *   node scripts/gates/browser/data-table-row-under-pointer-invariant.mjs [--build=<dir>] [--cpu=4] [--selftest]
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { flingThenPress, pressAt, wheelAt } from '../../lib/held-scroll.mjs'
import { MAX_ROW_UNDER_POINTER_ATTEMPTS as MAX_ATTEMPTS, MIN_ROW_UNDER_POINTER_FRAMES, MIN_ROWS_PASSED, rowUnderPointerVerdict } from '../../lib/hover-latency-policy.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const CPU = Number(arg('cpu', '4'))
const SELFTEST = process.argv.includes('--selftest')
const STORY = 'design-system-components-datatable-%E5%B1%95%E7%A4%BA--roadmap-all-in-one'

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const transparent = (bg) => !bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent'

/** 量一趟:全新的瀏覽器與頁面 → 指標放上去不動 → 合成手勢捲一段 → 逐幀取樣。 */
async function measureOnce() {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
    await installPendingTimerLedger(page, { currentDocument: true })
    const cdp = await page.context().newCDPSession(page)
    // 渲染完成(含 play)+ render-health + 被量的捲動區本身 + 版面連續 10 影格靜止(下一步就量捲動區的幾何放指標)
    await openStory(page, `${server.origin}/iframe.html?id=${STORY}&viewMode=story`, {
      waitFor: '[data-datatable-hscroll]', settleFrames: 10, navigationTimeoutMs: 120_000, timeoutMs: 60_000, notFound: server.notFound,
    })
    // 對照組:直接讓這支閘**觀測到的那個底色**變透明。與實作寫的是哪一條 class 無關,
    // 所以不會像舊版那樣「改寫了 bundle 卻打不到觀測對象」。
    if (SELFTEST) await page.addStyleTag({ content: '[data-hovered]{background-color:transparent !important}' })
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })

    const box = await page.locator('[data-datatable-hscroll]').first().boundingBox()
    const X = Math.round(box.x + box.width / 2)
    const Y = Math.round(box.y + box.height / 2)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: X, y: Y })
    // 400ms:等指標移入後的 hover 派送(mouseover → data-hovered)與底色 transition 走完,再量「放上去先有 hover 底色」這個前提
    await untilSettled(page)

    // 逐幀取樣裝在頁面內(每次 evaluate 的往返會跳過好幾幀)
    await page.evaluate(([px, py]) => {
      const S = (window.__RUP = { rows: [], t0: performance.now() })
      const tick = () => {
        const row = document.elementFromPoint(px, py)?.closest('[role="row"]')
        S.rows.push(row
          ? { t: Math.round(performance.now() - S.t0), idx: row.getAttribute('data-row-index'), hovered: row.hasAttribute('data-hovered'), bg: getComputedStyle(row).backgroundColor }
          : { t: Math.round(performance.now() - S.t0), row: null })
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, [X, Y])

    const before = await page.evaluate(([px, py]) => {
      const row = document.elementFromPoint(px, py)?.closest('[role="row"]')
      return row ? { hovered: row.hasAttribute('data-hovered'), bg: getComputedStyle(row).backgroundColor } : null
    }, [X, Y])

    await cdp.send('Input.synthesizeScrollGesture', { x: X, y: Y, yDistance: -4000, speed: 6000 })
    // 取樣窗 = 至少 2500ms,而且等到捲動後的列補齊、畫面停下來才關(不變式要求「整段捲動與補齊期間」)。
    // 只等固定 2500ms 時,慢機器還沒補完窗就關了:三趟都只有 13–14 幀(2026-12-25,run 51862412603;本機重現時補列那一下就占 2.3 秒)。
    await page.waitForTimeout(2500) // 固定等待:取樣窗的下限;遲到的補正也在這段內
    // 停下來之後再連續取滿規格要的幀數:取樣夠不夠不再看機器快慢。停不下來也把取到的幀交回去 —— 裡面有「沒反應」就是真的紅,不得讀成沒量到
    let unsettled = null
    await untilSettled(page, '捲動手勢', { frames: MIN_ROW_UNDER_POINTER_FRAMES }).catch((error) => {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      unsettled = error
    })
    return { before, samples: await page.evaluate(() => window.__RUP.rows), unsettled }
  } finally {
    await browser.close()
  }
}

/** 選單,或可編輯格打開的清單、日曆(收起途中的不算) */
const MENU = '[data-radix-popper-content-wrapper] > [data-state="open"]'
const MORE = '[data-datatable-panel="right"] [data-row-index] button[aria-haspopup="menu"]'
const cellOf = (column) => `[data-row-index] [data-column-id="${column}"]`
/** 滑鼠:停幾毫秒才按。鍵盤:焦點先停在「⋯」上,滾輪送到第幾格時按;打開選單的三個鍵都量。可編輯格(狀態 = 下拉、開始 = 日期):點下去才換成欄位,打開的是另一支(Popover) */
const FLINGS = [[0], [0], [60], [60], [1, 'Enter'], [1, 'Enter'], [1, 'Space'], [1, 'ArrowDown'], [0, null, cellOf('status')], [60, null, cellOf('status')], [0, null, cellOf('startDate')], [60, null, cellOf('startDate')]]
// 錨點看不到時 Floating UI 每秒再排一次計時器(autoUpdate 的版面位移觀察),看不到的選單開著就永遠有一個在排隊 → 只看版面、不等計時器,影格多等一些
const MENU_STILL = { frames: 30, pendingTimers: false }
const scrollTop = (page) => page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
/** 此刻選單的樣子,再按 Esc 看表格位置動不動 */
const readMenu = async (page) => {
  const menu = await page.evaluate((s) => { const el = document.querySelector(s); return !el ? '沒有' : el.hasAttribute('data-anchor-hidden') ? '開著看不到' : '看得到' }, MENU)
  const before = await scrollTop(page)
  await page.keyboard.press('Escape'); await untilSettled(page, '按 Esc')
  const moved = Math.round(await scrollTop(page) - before)
  return { menu, moved, ok: menu === '看得到' || (menu === '沒有' && moved === 0) }
}
/** 甩完點「⋯」:甩幾輪,再量一輪「正常打開、看過了才滾走」當對照 */
async function flingThenOpen() {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
    const cdp = await page.context().newCDPSession(page)
    await openStory(page, `${server.origin}/iframe.html?id=${STORY}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: 10, pendingTimers: true, navigationTimeoutMs: 120_000, timeoutMs: 60_000, notFound: server.notFound })
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
    /** 回到最頂,指標放到畫面中段那一列的「⋯」上;鍵盤的挑最下面那一列(焦點跟著那一列走,按下去時它要還在畫面上) */
    const aim = async (low, target = MORE) => {
      await page.evaluate(() => { document.activeElement?.blur?.(); document.querySelector('[data-datatable-hscroll]').scrollTop = 0 }); await untilSettled(page)
      const at = await page.evaluate(([low, target]) => {
        const box = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(), bottom = Math.min(box.bottom, innerHeight), mid = (box.top + bottom) / 2
        const more = [...document.querySelectorAll(target)].map((b) => b.getBoundingClientRect()).filter((b) => b.top > mid && b.bottom < bottom).at(low ? -1 : 0)
        return more && { x: more.x + more.width / 2, y: more.y + more.height / 2 }
      }, [low, target])
      if (!at) throw new Error(`${INSTRUMENT_FAIL_MARKER} 畫面中段找不到 ${target}`)
      await page.mouse.move(at.x, at.y); await untilSettled(page)
      return at
    }
    const flings = []
    for (const [wait, key, cell] of FLINGS) {
      const at = await aim(!!key, cell)
      await page.evaluate(([target, menu]) => {
        const top = () => document.querySelector('[data-datatable-hscroll]').scrollTop
        window.__pressed = null
        window.__flung?.abort(); window.__flung = new AbortController()
        const { signal } = window.__flung
        for (const type of ['pointerdown', 'keydown']) addEventListener(type, (e) => { const more = e.target.closest?.(target)
          window.__pressed ??= { more: !!more && more.getBoundingClientRect().top > document.querySelector('[data-datatable-hscroll]').getBoundingClientRect().top + 48, top: top(), far: top(), back: 0 }
        }, { capture: true, signal })
        // 滾輪只往下送,按下之後任何一次往上就是收起時跳回去。逐次記:跳完滾輪還會把它帶下去,只看最後停在哪看不出來
        addEventListener('scroll', () => { const p = window.__pressed; if (p) { p.back = Math.max(p.back, p.far - top()); p.far = Math.max(p.far, top()) } }, { capture: true, signal })
        // 停下來沒有選單,要分得出「打開過、收起了」與「根本沒打開」。看加進來過什麼,不看現在有沒有:打開那一刻就已經看不到的,同一步就收掉了
        const seen = new MutationObserver((changes) => { if (window.__pressed && changes.some((c) => [...c.addedNodes].some((n) => n.matches?.(menu) || n.querySelector?.(menu)))) window.__pressed.opened = true })
        seen.observe(document.body, { childList: true, subtree: true }); signal.addEventListener('abort', () => seen.disconnect())
      }, [cell ?? MORE, '[data-radix-popper-content-wrapper]'])
      if (key) await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).closest('button[aria-haspopup="menu"]').focus({ preventScroll: true }), at)
      // 鍵盤的不卡:焦點跟著那一列走;一開始捲就按,那時最多捲了 240px、最下面那一列一定還在,跟機器快慢無關。小步捲那一列才不會一下就被拆掉,看得出有沒有往回跳
      if (!key) await flingThenPress(page, cdp, at, { wait })
      else {
        const sent = []
        for (let i = 0; i < 30; i++) {
          sent.push(wheelAt(cdp, at, 120)); await new Promise((done) => setTimeout(done, 16)) // 固定等待:滾輪一格一格送的節奏(約一個影格一格)
          if (i === wait) sent.push(page.keyboard.press(key))
        }
        await Promise.all(sent)
      }
      await untilSettled(page, '甩完點「⋯」', MENU_STILL)
      const pressed = await page.evaluate(() => window.__pressed), carried = pressed.far - pressed.top, back = Math.round(pressed.back), read = await readMenu(page)
      flings.push({ wait, key, cell, seen: pressed.more && pressed.opened && carried > 1000, pressed, carried, ...read, back, ok: (!!key || read.ok) && !back })
    }
    const at = await aim()
    await pressAt(cdp, at); await page.waitForSelector(MENU, { timeout: 10_000 }); await untilSettled(page, '打開選單', MENU_STILL)
    await page.mouse.move(at.x - 300, at.y); for (let i = 0; i < 5; i++) await wheelAt(cdp, { x: at.x - 300, y: at.y })
    await untilSettled(page, '滾走', MENU_STILL)
    return { flings, seenThenGone: await readMenu(page) }
  } finally {
    await browser.close()
  }
}

let fail = 0
let instrument = null
const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) fail++ }
try {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { before, samples, unsettled } = await measureOnce()
    // 這條是**正式跑**的前提。對照組刻意把底色改透明,它必然紅 —— 那是預期行為不是失敗,所以跳過。
    if (!SELFTEST && !(before && before.hovered && !transparent(before.bg))) {
      ck('前提:指標放上去先有 hover 底色(否則後面量的不是這件事)', false, JSON.stringify(before))
      break
    }
    const dead = samples.filter((s) => s.row !== null && (!s.hovered || transparent(s.bg)))
    if (unsettled && !dead.length) throw unsettled // 停不下來、又沒看到沒反應的幀 = 儀器失效
    const rowsPassed = new Set(samples.map((s) => s.idx).filter((v) => v != null)).size
    const verdict = rowUnderPointerVerdict({ frames: samples.length, rowsPassed, dead: dead.length })
    const coverage = `取樣 ${samples.length} 幀、指標底下出現過 ${rowsPassed} 個不同的列`
    if (verdict === 'starved') {
      // 看不到 ≠ 沒反應:這一趟取到的每一幀都有反應,只是不夠涵蓋整段手勢
      if (attempt < MAX_ATTEMPTS) { console.log(`· 第 ${attempt}/${MAX_ATTEMPTS} 趟取樣不夠(${coverage};要 ≥ ${MIN_ROW_UNDER_POINTER_FRAMES} 幀,且換過 ≥ ${MIN_ROWS_PASSED} 個列),作廢重跑`); continue }
      instrument = new Error(`${INSTRUMENT_FAIL_MARKER} ${MAX_ATTEMPTS} 趟取樣都不夠涵蓋整段手勢(最後一趟:${coverage})—— 這台機器取不到足夠的幀,這是儀器失效(沒量到),不是列沒有反應;要重跑`)
      break
    }
    const detail = `沒有 hover 反應的幀 ${dead.length}/${samples.length}` + (dead.length ? `;最後一次在 ${dead[dead.length - 1].t}ms(${JSON.stringify(dead[dead.length - 1])})` : '') + `;${coverage}`
    if (SELFTEST) ck('對照組(注入 CSS 讓 [data-hovered] 底色透明):必須量到「游標在上面卻沒反應」', verdict === 'dead', detail)
    else ck('指標完全不動時,底下那一列在整段捲動與補齊期間都有 hover 反應(底色 + data-hovered)', verdict === 'pass', detail)
    break
  }
  const { flings, seenThenGone } = await flingThenOpen()
  const unseen = flings.filter((f) => !f.seen)
  if (unseen.length) instrument ??= new Error(`${INSTRUMENT_FAIL_MARKER} 甩完點「⋯」或可編輯格:${flings.length} 輪裡 ${unseen.length} 輪沒點中、沒打開過、或按下之後表格沒再捲遠 —— 沒量到(${JSON.stringify(unseen[0])})`)
  const say = ({ menu, moved }) => `選單${menu}、按 Esc 位置差 ${moved}px`
  const line = (f) => `${f.key ? `滾到第 ${f.wait} 格按 ${f.key}` : `停 ${f.wait}ms:${say(f)}`},${f.back ? `往回跳 ${f.back}px` : '沒有往回跳'}`
  const more = flings.filter((f) => !f.cell), cells = flings.filter((f) => f.cell)
  if (!SELFTEST) {
    ck('甩完還沒停就點「⋯」:要嘛看得到選單,要嘛沒有選單而且收起、按 Esc 位置都不變;用鍵盤打開的不往回跳', more.every((f) => f.ok), more.map(line).join(';'))
    ck('甩完還沒停就點下拉、日期那一格:要嘛看得到清單,要嘛沒有清單而且收起、按 Esc 位置都不變', cells.every((f) => f.ok), cells.map((f) => `${f.cell === cellOf('status') ? '下拉' : '日期'}${line(f)}`).join(';'))
  }
  ck('對照組(正常打開、看過了才滾走:照規格藏起來、按 Esc 捲回那一列):同一支判定必須讀成看不到、會跳', !seenThenGone.ok && seenThenGone.menu === '開著看不到' && seenThenGone.moved < -1000, say(seenThenGone))
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  instrument = error
} finally {
  await server.stop()
}
if (instrument) {
  // 沒量到 ≠ 通過,也 ≠ 對照組紅了:本次不下任何判定
  console.log(`✗ ${instrument.message}`)
  process.exit(1)
}
if (SELFTEST) {
  // 對照組的成功條件 = 那條斷言量到「沒反應」(fail > 0 代表破壞之後還是全綠 = 儀器該紅沒紅)。
  if (fail > 0) { console.log('\n✗ 對照組:破壞之後仍有斷言沒紅 —— 儀器無效'); process.exit(1) }
  console.log('\n✓ 對照組:底色改透明後如預期量到沒反應、滾走的選單讀得出看不到(儀器有效)')
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 指標底下的列:全程有 hover 反應;甩完點「⋯」、下拉格、日期格都不留看不到的選單或清單')
process.exit(fail ? 1 : 0)
