#!/usr/bin/env node
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「- **命中區**【Q6(定)、總帳更正 #3】:滑過有樣式變化的位置,按下去就必須觸發它」 sha:f03a2f57ef32
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「| 可點的事件列 / 長條 | 開詳情(或呼叫 `onEventClick`);**不新增**(格子略過)」 sha:f03a2f57ef32
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「- **Esc / 點外面關閉**:Radix 處理(可被 `onEscapeKeyDown` / `onPointerDownOutside` 攔截)」 sha:25033a2cfb1e
// @implements-reviewed 2026-12-22: overlay-surface.spec.md「A11y 預設」只改 Esc 的機制說明(新字「新的一層剛開、下面還沒重繪時由 `../../lib/overlay-escape.ts` 交給它」,BL-300),由 overlay-nested-dismiss-invariant.mjs 的 E-*-esc-at-open 列量;本檔量的點外關閉沒變,判定不用改
// @implements-reviewed 2026-12-22: overlay-surface.spec.md「A11y 預設」只改 Esc 的機制說明(新字「新的一層剛開、下面還沒重繪時由 `../../lib/overlay-escape.ts` 交給它」,BL-300),由 overlay-nested-dismiss-invariant.mjs 的 E-*-esc-at-open 列量;本檔量的點外關閉沒變,判定不用改
// @implements-reviewed 2026-12-22: overlay-surface.spec.md「A11y 預設」只改 Esc 的機制說明(新字「新的一層剛開、下面還沒重繪時由 `../../lib/overlay-escape.ts` 交給它」,BL-300),由 overlay-nested-dismiss-invariant.mjs 的 E-*-esc-at-open 列量;本檔量的點外關閉沒變,判定不用改
// @implements-reviewed 2026-12-12: 「- **命中區**【Q6(定)、總帳更正 #3】:滑過有樣式變化的位置,按下去就必須觸發它」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
// @implements-reviewed 2026-12-12: 「- **Esc / 點外面關閉**:Radix 處理(可被 `onEscapeKeyDown` / `onPointerDownOutside` 攔截)」所在的段只把指向搬出段落的指標改成新檔名「row-suffix.spec.md」「field-interaction.spec.md」(BL-373 拆 item-anatomy.spec.md / field-controls.spec.md,原文照搬),規則沒改,判定不用改
// @implements-reviewed 2026-12-11: overlay-surface.spec.md「A11y 預設」只在 AutoFocus on open 那一條加一句「Dialog / Sheet 的開啟落點住」dialog.spec.md(BL-380 L-19);本檔量的「Esc / 點外面關閉」沒變,判定不用改
// @implements-reviewed 2026-12-09: overlay-surface.spec.md「A11y 預設」這版只改 AutoFocus on open 那一條(舊句「consumer 自管 `onOpenAutoFocus`」改成「預設已接好」、欄位類浮層的開啟焦點指到 field-controls.spec.md 一處;dptype);本檔量的「Esc / 點外面關閉」那一句沒變,判定不用改
// @implements-reviewed 2026-12-13: 同段延後判那一句的例子改成「例:AgentPanel 歷史列的刪除鈕開刪除對話框」(原本是改名鈕)(現行原始碼只有刪除那一下還有洞,證據在 inner-click-outside-dismiss-invariant.mjs 檔頭 2026-12-13);規則句沒變,本檔判定不用改
// @implements-reviewed 2026-12-16: overlay-surface.spec.md「A11y 預設」只在「Esc / 點外面關閉」那一條末尾加一句「modal 另多認一種(2026-12-16,BL-481)」:按在畫在 modal 遮罩上面、不屬於這一層的東西(Toast、使用端疊在遮罩上的元素)不算點外面;本檔量的是月曆格 / 事件列的命中區與浮層點外面關閉,不經 modal 遮罩,判定不用改
/**
 * @gate-contract
 *   保證: 頁面上有一個非 modal 浮層開著(例:行事曆工具列的「來源」)時,點月曆裡的東西 —— 事件、「+N」、跨日長條的第 3 天、唯讀事件、日期鈕、
 *        格內空白、週檢視的事件方塊與時間格「+N」—— 那個浮層照「點外面關閉」關掉;同時月曆自己的命中區不變:點事件 / 「+N」/ 長條 / 唯讀事件
 *        **不新增**(onDateClick 0 次),點日期鈕新增 1 次(不是 2 次)。
 *        每一列直接量 Radix 判「外面的點擊有沒有被攔下」的那幾個事件 —— pointerup / mousedown / mouseup / click 都冒泡到 document
 *        (`@radix-ui/react-dismissable-layer` 1.2.1 `usePointerDownOutside`:其中任一個在 document 冒泡階段沒收到 = 被攔下、不關;
 *        `@radix-ui/react-popover` 1.3.1 起 PopoverContent 開 `deferPointerDownOutside`)。這幾個事件都到得了 document,與 Radix 哪一版無關;
 *        浮層實際有沒有關另外直接量(舊版 1.1.15 按下就關,新版要等到 click)。
 *        規則:`components/Calendar/calendar.spec.md`「命中區」(「不新增」由格子自己判、不擋冒泡)、`calendar-views.spec.md` 空白時段那條、
 *        `patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉」。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(MUTANTS):事件 / 「+N」/ 日期鈕擋冒泡(2026-12-03 前的寫法)、
 *        格子不略過落在自己子元素上的點擊;每個突變必須**剛好**紅它負責的那幾列,契約列每一條都要被某個突變弄紅過。
 *   綠: 現行原始碼每列都量到且符合;對照列(點格內空白:新增 1 次、浮層關 —— 修前就對)在現行原始碼與每個突變上都綠。
 *        harness 載不起來 / 目標找不到或被蓋住 / 點了事件卻沒開事件(點擊沒落在它上面)/ 浮層一開始就沒開 = 儀器失效(INSTRUMENT-FAIL,exit 1)。
 *   版本: 每一趟印出這棵樹解析到的 @radix-ui/react-popover / react-dismissable-layer 版本。DS 鎖檔(1.1.15 / 1.1.11)上「浮層有沒有關」擋冒泡也會關
 *        (按下就關),所以契約以「事件到得了 document」為準、兩版都會紅;CI 另在範圍內最新依賴上跑一次判定(`scripts/gates/static/ds-range-latest-root.mjs`,
 *        消費端實際拿到的版本 —— 那裡擋冒泡就是浮層不關)。
 *   註: 2026-12-03 新增(BL-214 (B),下游回報 ws-1203-2「一個浮層開著時點 Calendar 的事件或「+N」,原本那個浮層不關(兩個同時開)」)。
 *        不需要 storybook(DS 原始碼打包進空白頁,`scripts/lib/ds-source-harness.mjs`)。
 *
 * ── 判定表(列名 = <檢視>-<點哪裡>)──
 *   M-event / M-more / M-bar-day3 / M-readonly   月檢視:點有時段的事件 / 「+N」/ 跨日長條的第 3 天 / 唯讀事件 → 浮層關、四個事件到 document、onDateClick 0
 *   M-date                                         月檢視:點日期鈕 → 浮層關、到 document、onDateClick 剛好 1
 *   W-tile / W-more                                週檢視:點事件方塊 / 時間格「+N」→ 浮層關、到 document、onDateClick 0
 *   C-month-blank / C-week-blank                   [對照] 點格內空白 → 浮層關、到 document、onDateClick 1(修前就對;證明量具看得到「關」與「新增」)
 *
 * 用法:
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs                判定(現行原始碼)
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs --selftest     對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:只在第 0 片跑,其他片印略過、exit 0
 *   node scripts/gates/browser/calendar-outside-dismiss-invariant.mjs --root=<dir>   改量另一棵原始碼(修改前的基準樹 / 範圍內最新依賴的樹)
 */
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, WAIT_CAP_MS, bundleDsHarness, compileDsCss, mountHarness, radixOverlayVersions, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** `--shard=<k>/<n>`:同 overlay-cover-anchor-invariant.mjs(一趟數十秒,只在第 0 片跑) */
const SHARD = (() => {
  const raw = process.argv.find((a) => a.startsWith('--shard='))?.slice('--shard='.length)
  if (raw == null) return null
  const m = /^(\d+)\/(\d+)$/.exec(raw)
  if (!m || +m[1] >= +m[2]) { console.error(`✗ --shard=${raw} 格式錯(要 k/n、0 ≤ k < n)`); process.exit(1) }
  return { k: +m[1], n: +m[2] }
})()
if (SHARD && SHARD.k !== 0) { console.log(`· calendar-outside-dismiss:分片 ${SHARD.k}/${SHARD.n} 不跑(只在第 0 片跑)`); process.exit(0) }
const SOURCE_ROOT = resolveSourceRoot()
const VIEWPORT = { width: 1280, height: 800 }

const ROWS = {
  'M-event': { view: 'month', target: 'event', dates: 0, title: '月檢視:點有時段的事件' },
  'M-more': { view: 'month', target: 'more', dates: 0, title: '月檢視:點「+N」' },
  'M-bar-day3': { view: 'month', target: 'bar', dates: 0, title: '月檢視:點跨日長條的第 3 天' },
  'M-readonly': { view: 'month', target: 'readonly', dates: 0, title: '月檢視:點唯讀事件' },
  'M-date': { view: 'month', target: 'date', dates: 1, title: '月檢視:點日期鈕(新增剛好 1 次)' },
  'W-tile': { view: 'week', target: 'event', dates: 0, title: '週檢視:點事件方塊' },
  'W-more': { view: 'week', target: 'more', dates: 0, title: '週檢視:點時間格「+N」' },
  'C-month-blank': { view: 'month', target: 'blank', dates: 1, control: true, title: '月檢視:點格內空白(新增 1 次)' },
  'C-week-blank': { view: 'week', target: 'blank', dates: 1, control: true, title: '週檢視:點空白時段(新增 1 次)' },
}
const MONTH_STOPPERS = ['M-event', 'M-more', 'M-bar-day3', 'M-readonly', 'M-date']

const MUTANTS = [
  {
    id: 'tile-stop-propagation',
    what: '事件方塊的 onClick 擋冒泡(2026-12-03 前的寫法:不讓格子新增;可點的長條同一支 onClick)',
    file: 'components/Calendar/calendar-event-piece.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['M-event', 'M-bar-day3', 'W-tile'],
    apply: (src) => replaceOnce(src, /(\n(\s*)\/\/ 不略過會在錯的日子新增[^\n]*\n)/, (m, line, indent) => `${line}${indent}e.stopPropagation()\n`),
  },
  {
    id: 'more-stop-propagation',
    what: '月格「+N」的 onClick 擋冒泡(2026-12-03 前的寫法)',
    file: 'components/Calendar/calendar-more-list.tsx',
    expectRed: ['M-more'],
    apply: (src) => replaceOnce(src, /style=\{\{ gridRow: trigger\.gridRow \}\}/, 'style={{ gridRow: trigger.gridRow }}\n            onClick={(e) => { e.stopPropagation() }}'),
  },
  {
    id: 'date-button-stop-propagation',
    what: '日期鈕的 onClick 擋冒泡(2026-12-03 前的寫法)',
    file: 'components/Calendar/calendar-month-grid.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['M-date'],
    apply: (src) => replaceOnce(src, /(\n(\s*)\/\/ 格子略過落在日期鈕上的點擊[^\n]*\n)/, (m, line, indent) => `${line}${indent}e.stopPropagation()\n`),
  },
  {
    id: 'month-cell-no-skip',
    what: '月格不略過落在日期鈕 / 事件 / 「+N」上的點擊(拿掉擋冒泡、卻沒換成格子自己判 —— 點事件也新增、點日期鈕新增兩次)',
    file: 'components/Calendar/calendar-month-grid.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: MONTH_STOPPERS,
    // 錨點帶下一行 `dayStopOf(e.currentTarget)`:只認日期格那一支。2026-12-04 BL-004(efde52360)週數格的整格 onClick 用了逐字相同的
    // 略過判斷,只比那一行會命中 2 次 → replaceOnce 照設計停下(PR #187 CI 第 0 片紅的就是這裡);週數格不在這支閘的契約列裡。
    apply: (src) => replaceOnce(src, /if \(!pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, CALENDAR_OWN_CLICK\)\) return(\n\s*dayStopOf\(e\.currentTarget\))/, 'if (!pressLandedInDom(e)) return$1'),
  },
  {
    id: 'week-cell-no-skip',
    what: '週檢視的格子不略過落在事件方塊 / 「+N」上的點擊',
    file: 'components/Calendar/calendar-time-grid.tsx', // 2026-12-03 BL-018 由 calendar.tsx 逐字拆出
    expectRed: ['W-tile', 'W-more'],
    apply: (src) => replaceOnce(src, /if \(!onDateActivate \|\| !pressLandedInDom\(e\) \|\| pressLandedOnInner\(e, CALENDAR_OWN_CLICK\)\) return/, 'if (!onDateActivate || !pressLandedInDom(e)) return'),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Popover, PopoverAnchor, PopoverContent, PopoverBody } from '@/design-system/components/Popover/popover'
import { Calendar } from '@/design-system/components/Calendar/calendar'

const counts = { date: 0, event: 0, create: 0 }
window.__counts = counts
// 2026-03:3/12 五筆有時段(月格放不下 → 「+N」)、3/16–3/18 跨日長條、3/20 唯讀;週檢視 3/12 10:00 六筆重疊(時間格放不下 → 「+N」)
const T = (d, h, m = 0) => '2026-03-' + String(d).padStart(2, '0') + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0')
const EVENTS = [
  { id: 'e1', title: '設計審查', start: T(12, 9), end: T(12, 10), color: 'blue' },
  { id: 'e2', title: '客戶簡報', start: T(12, 10), end: T(12, 11), color: 'green' },
  { id: 'e3', title: '週會', start: T(12, 10), end: T(12, 11), color: 'orange' },
  { id: 'e4', title: '預算對齊', start: T(12, 10), end: T(12, 11), color: 'purple' },
  { id: 'e5', title: '招募面談', start: T(12, 10), end: T(12, 11), color: 'red' },
  { id: 'e6', title: '供應商通話', start: T(12, 10), end: T(12, 11), color: 'teal' },
  { id: 'e7', title: '一對一', start: T(12, 10), end: T(12, 11), color: 'blue' },
  { id: 'bar', title: '機房搬遷', start: '2026-03-16', end: '2026-03-19', allDay: true, color: 'orange' },
  { id: 'ro', title: '公司假日', start: '2026-03-20', end: '2026-03-21', allDay: true, readOnly: true },
]
function Scene() {
  const [s, setS] = React.useState(null)
  const [sourcesOpen, setSourcesOpen] = React.useState(true)
  window.__scene = (x) => { setSourcesOpen(true); setS(x) }
  window.__sourcesOpen = sourcesOpen
  if (!s) return <p id="idle">待命</p>
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', height: 40 }}>
        <Popover open={sourcesOpen} onOpenChange={setSourcesOpen}>
          <PopoverAnchor asChild><span id="sources-anchor" style={{ display: 'inline-block', width: 80, height: 32 }}>來源</span></PopoverAnchor>
          <PopoverContent id="sources" align="end" width="hug" minWidth={160} aria-label="來源" onOpenAutoFocus={(e) => e.preventDefault()}>
            <PopoverBody>我的行事曆</PopoverBody>
          </PopoverContent>
        </Popover>
      </div>
      <div style={{ height: 700, display: 'flex' }}>
        <Calendar key={s.view} aria-label="團隊行事曆" views={['week', 'month']} defaultView={s.view} referenceDate={new Date(2026, 2, 12)} today={new Date(2026, 2, 1)}
          locale="zh-TW" scrollTime="09:00" events={EVENTS}
          onDateClick={() => { counts.date++ }} onEventClick={() => { counts.event++ }} onCreateEvent={() => { counts.create++ }} />
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`

/** 找目標、回它的點擊座標(DOM 上那一點最上層的元素要在目標裡,否則儀器失效) */
async function locate(page, view, target) {
  return page.evaluate(({ view, target }) => {
    const grid = document.querySelector('[role="grid"]')
    if (!grid) return { why: '找不到格陣' }
    let el = null; let x; let y
    const center = (r) => [r.left + r.width / 2, r.top + r.height / 2]
    if (target === 'event') {
      el = [...grid.querySelectorAll('[data-calendar-tile]')].find((n) => n.textContent.includes('設計審查'))
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'more') {
      el = view === 'month'
        ? grid.querySelector('[data-calendar-more="2026-03-12"]')
        : [...grid.querySelectorAll('[data-calendar-more]')].find((n) => n.getAttribute('data-calendar-more-day') !== null || n.hasAttribute('data-calendar-start'))
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'bar') {
      el = [...grid.querySelectorAll('[data-calendar-covers]')].find((n) => n.textContent.includes('機房搬遷'))
      const day3 = grid.querySelector('[data-calendar-day="2026-03-18"]')?.closest('[role="gridcell"]')
      if (el && day3) { const b = el.getBoundingClientRect(); const c = day3.getBoundingClientRect(); x = c.left + c.width / 2; y = b.top + b.height / 2 }
    } else if (target === 'readonly') {
      el = [...grid.querySelectorAll('[data-calendar-covers]')].find((n) => n.textContent.includes('公司假日'))
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'date') {
      el = grid.querySelector('button[data-calendar-day="2026-03-25"]') ?? grid.querySelector('[data-calendar-day="2026-03-25"] button, [data-calendar-day="2026-03-25"]')
      if (el) [x, y] = center(el.getBoundingClientRect())
    } else if (target === 'blank') {
      if (view === 'month') {
        el = grid.querySelector('[data-calendar-day="2026-03-25"]')?.closest('[role="gridcell"]')
        if (el) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.bottom - 6 }
      } else {
        el = grid.querySelector('[data-calendar-slot="2026-03-13|30"]') ?? [...grid.querySelectorAll('[data-calendar-slot^="2026-03-13|"]')].find((n) => !n.querySelector('[data-calendar-tile]') && /\\|\\d+$/.test(n.getAttribute('data-calendar-slot')))
        if (el) { el.scrollIntoView({ block: 'center' }); [x, y] = center(el.getBoundingClientRect()) }
      }
    }
    if (!el) return { why: '找不到目標 ' + view + '/' + target }
    const hit = document.elementFromPoint(x, y)
    if (!hit || !(el === hit || el.contains(hit))) return { why: '目標被蓋住:' + view + '/' + target + ' 那一點最上層是 ' + (hit?.outerHTML.slice(0, 120) ?? 'null') }
    return { x, y }
  }, { view, target })
}

async function runChecks(page) {
  const checks = []
  for (const [id, row] of Object.entries(ROWS)) {
    await page.evaluate(() => window.__scene(null))
    await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('場景清不掉') })
    await page.evaluate((view) => window.__scene({ view }), row.view)
    await page.waitForSelector('[role="grid"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:月曆沒有畫出來`) })
    await page.waitForSelector('#sources[data-state="open"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${id}:「來源」浮層一開始就沒開`) })
    // Radix 在浮層打開後的下一個 timer 才開始聽 document 的 pointerdown(dismissable-layer 原始碼 setTimeout 0)—— 等兩個影格再點
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))))
    const at = await locate(page, row.view, row.target)
    if (at.why) throw new InstrumentError(`${id}:${at.why}`)
    await page.evaluate(() => {
      Object.assign(window.__counts, { date: 0, event: 0, create: 0 })
      window.__reached = new Set()
      if (!window.__listening) {
        window.__listening = true
        for (const type of ['pointerup', 'mousedown', 'mouseup', 'click']) document.addEventListener(type, () => window.__reached?.add(type))
      }
    })
    await page.mouse.click(at.x, at.y)
    // 新版要等 click 之後的 setTimeout 0 才關;等到「來源」關了,或 1 秒內沒關(沒關就是結果,不是儀器失效)
    await page.waitForFunction(() => !document.querySelector('#sources[data-state="open"]'), null, { timeout: 1000 }).catch(() => {})
    const got = await page.evaluate(() => ({
      closed: !document.querySelector('#sources[data-state="open"]'),
      reached: [...window.__reached].sort(),
      counts: { ...window.__counts },
      moreList: !!document.querySelector('[data-calendar-more-list]'),
    }))
    if (row.target === 'event' && got.counts.event !== 1) throw new InstrumentError(`${id}:點了事件卻沒開事件(onEventClick ${got.counts.event} 次)—— 點擊沒落在事件上`)
    if (row.target === 'more' && !got.moreList) throw new InstrumentError(`${id}:點了「+N」清單沒開 —— 點擊沒落在「+N」上`)
    const reachedAll = ['click', 'mousedown', 'mouseup', 'pointerup'].every((t) => got.reached.includes(t))
    const pass = got.closed && reachedAll && got.counts.date === row.dates
    checks.push({ id, kind: row.control ? 'control' : 'contract', title: `${row.title} → 「來源」關、四個事件到 document、onDateClick ${row.dates} 次`, pass, detail: got })
  }
  return checks
}

async function runVariant(page, label, mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'calendar-outside-dismiss-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, '#ready')
  try {
    await page.addStyleTag({ content: STYLE })
    const checks = await runChecks(page)
    if (pageErrors.length) throw new InstrumentError(`頁面例外:${pageErrors.join(' | ')}`)
    return { label, checks }
  } finally {
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(14)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
const verdictRedLine = (red) => `\n✗ 浮層開著時點月曆:${red.length} 條不符(${red.join(' / ')})—— SSOT calendar.spec.md「命中區」`

const versions = radixOverlayVersions(SOURCE_ROOT)
const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
let browser
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const page = await (await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage()
  const rootLabel = `${SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT}(@radix-ui/react-popover ${versions.popover ?? '?'} / react-dismissable-layer ${versions.layer ?? '?'})`
  if (!versions.popover || !versions.layer) throw new InstrumentError(`這棵樹解析不到 Radix 版本(popover ${versions.popover} / dismissable-layer ${versions.layer})`)
  if (!SELFTEST) {
    const result = await runVariant(page, `原始碼 = ${rootLabel}`, null)
    report(result)
    const red = redIds(result.checks)
    if (red.length) { console.log(verdictRedLine(red)); process.exitCode = 1 } else console.log(`\n✓ 浮層開著時點月曆:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
  } else {
    const baseline = await runVariant(page, `現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)= ${rootLabel}`, null)
    report(baseline)
    const problems = []
    if (redIds(baseline.checks).length) { console.log(verdictRedLine(redIds(baseline.checks))); problems.push(`現行原始碼本身就紅(${redIds(baseline.checks).join(' / ')}),突變的紅燈無法歸因`) }
    const contractIds = baseline.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
    const covered = new Set()
    for (const m of MUTANTS) {
      const result = await runVariant(page, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply))
      report(result)
      const red = redIds(result.checks)
      const want = [...m.expectRed].sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (!red.length) problems.push(`${m.id}:一條都沒紅 —— 量具看不到這個根因`)
      if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      for (const id of red) covered.add(id)
    }
    const uncovered = contractIds.filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 條全被覆蓋),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else throw error
} finally {
  await browser?.close()
}
