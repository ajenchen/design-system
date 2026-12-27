#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#週 / 日檢視 「整塊藏起來再打開(分頁內容用 React `Activity` 藏著、重新載入時換成載入中)也留在原處」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#週 / 日檢視 「一開始就藏著、或藏著時才切檢視的,打開那一刻才捲」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「整塊藏起再打開(React `Activity`、重新載入時換成載入中)仍然沒有反白,清單停在原處,也不多回報一次;藏著時外面給了新的值就照那個值」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#狀態處理的職責邊界 「整塊內容藏起再打開(React `Activity`、重新載入)時說明與縮圖的圖示留著、背景再抓一次,抓得到才換成圖」
 * @gate-contract
 *   保證: 產品把整塊內容放在 React 19 的 `Activity` 裡藏起再打開,使用者停的地方都還在:捲到哪、選到哪一格、停在哪一張、放大幾倍、展開了沒。
 *        React 再打開時會把每一支 effect 重跑一次,「掛上時捲到起點」「換了值就重設」這類只該做一次的不能跟著重做。
 *        整塊重新載入(`Suspense` 換成載入中再換回來)只重跑 layout effect,一樣不能重做。
 *        每個會這樣做的元件一列,`Activity`(包在 transition 裡、點一下就打開)、嚴格模式的 `Activity`(掛上時 effect 就先多跑一次)、重新載入各量一趟;再打開之後每一格畫面都要在原處,不能先跳一下再回來;每一趟的起點要一樣。
 *        行事曆另外兩列量 `display: none`:一開始就藏著、藏著時才切檢視,打開的那一格就捲到開始時段。
 *        資料表的同一條由它自己的閘量。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 把每一處改回修前,必須剛好紅它的那幾列。
 *   綠: 現行原始碼每一列都符合。動了手卻沒有變化、量不到 = 儀器失效,不得讀成通過。
 *
 * 用法: node scripts/gates/browser/hidden-return-invariant.mjs [--root=<dir>] [--selftest [--lanes=<n>]](不需要 storybook 建置,只需要 Chromium)
 */
import { DEFAULT_BROWSER_LANES, lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, REACT19_TEMPLATE, REACT_DEV_ENV, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AgentConversation, AgentDecisionCard, AgentMessage, AgentPanel, AgentPromptInput, AgentThinking } from '@/design-system/components/AgentPanel/agent-panel'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { Carousel, CarouselContent, CarouselItem, CarouselNext } from '@/design-system/components/Carousel/carousel'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { Command, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { DateGrid } from '@/design-system/components/DateGrid/date-grid'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Select } from '@/design-system/components/Select/select'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { TimeColumns } from '@/design-system/components/TimePicker/time-columns'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
const w = window as any
const root = createRoot(document.getElementById('root')!)
const DAY = new Date(2026, 6, 15), many = (n: number, make: (i: number) => any) => Array.from({ length: n }, (_, i) => make(i)), nothing = () => {}
const plan = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="teal"/></svg>')
const DRAWINGS: any = many(6, (i) => ({ id: 'd' + i, name: '圖面 ' + (i + 1) + '.svg', url: plan + '#' + i, type: 'image/svg+xml', mimeType: 'image/svg+xml' }))
const BROKEN: any = many(2, (i) => ({ id: 'x' + i, name: '現場照片 ' + (i + 1) + '.png', url: 'data:image/png;base64,AAA' + i, mimeType: 'image/png' }))
const ASK: any = [{ id: 'who', label: '通知要寄給哪一組?', options: many(12, (i) => ({ value: 'g' + i, label: '第 ' + (i + 1) + ' 組' })) }]
const Held = ({ first, children }: any) => { const [value, setValue] = React.useState(first); w.__pick = setValue; return children(value, setValue) }
const calendar = () => <div style={{ width: 900, height: 420, display: 'flex' }}><Held first="week">{(view: any, set: any) => <Calendar aria-label="巡檢行事曆" views={['day', 'week']} view={view} onViewChange={set} defaultReferenceDate={DAY} today={DAY} locale="zh-TW" events={[]} />}</Held></div>
const tabs = () => <div style={{ width: 300 }}><Held first="t0">{(value: any, set: any) => <Tabs value={value} onValueChange={set}><TabsList overflow="scroll">{many(14, (i) => <TabsTrigger key={i} value={'t' + i}>{'專案頁 ' + i}</TabsTrigger>)}</TabsList></Tabs>}</Held></div>
const projects = (n: number) => many(n, (i) => <CommandItem key={i} value={'專案 ' + (i + 1)}>{'專案 ' + (i + 1)}</CommandItem>)
/** 第 28 項停用:滑到它會清掉反白 */
const cleared = (props: any) => <div style={{ width: 300 }}><Command {...props}><CommandInput placeholder="搜尋專案" /><CommandList>{many(60, (i) => <CommandItem key={i} disabled={i === 27} value={'專案 ' + (i + 1)}>{'專案 ' + (i + 1)}</CommandItem>)}</CommandList></Command></div>
/** 由外面管值;__told = 清單回報過哪些 */
const clearedHeld = () => { w.__told = []; return <Held first="專案 30">{(value: any, set: any) => cleared({ value, onValueChange: (next: string) => { w.__told.push(next); set(next) } })}</Held> }
const commands = () => <Held first="專案 30">{(value: any, set: any) => <div style={{ width: 300 }}><Command value={value} onValueChange={set}><CommandInput placeholder="搜尋專案" /><CommandList>{projects(60)}</CommandList></Command></div>}</Held>
const photos = (opts: any) => () => <Held first={{ opts, album: 'a' }}>{(now: any) => <div style={{ width: 300, padding: 40 }}><Carousel aria-label="活動" opts={now.opts}><CarouselContent key={now.album}>{many(6, (i) => <CarouselItem key={i}><div style={{ height: 80 }}>{'第 ' + (i + 1) + ' 張'}</div></CarouselItem>)}</CarouselContent><CarouselNext /></Carousel></div>}</Held>
const shrinking = () => <Held first={260}>{(height: number) => <div style={{ width: 300 }}><Command defaultValue="專案 30"><CommandInput placeholder="搜尋專案" /><CommandList maxHeight={height}>{projects(60)}</CommandList></Command></div>}</Held>
const picking = (count: number, at: number, maxHeight?: number) => () => <Select aria-label="專案" defaultOpen value={'p' + at} onChange={nothing} maxHeight={maxHeight} options={many(count, (i) => ({ value: 'p' + (i + 1), label: '專案 ' + (i + 1) }))} />
const CASES: Record<string, () => React.ReactNode> = {
  week: calendar, slot: calendar, 'week-first': calendar, 'week-switched': calendar,
  card: () => <div style={{ width: 400, height: 420, position: 'relative', display: 'flex' }}><AgentPanel open onClose={nothing}><AgentConversation><AgentMessage role="agent">請選一組</AgentMessage></AgentConversation><div className="relative"><AgentPromptInput value="" onValueChange={nothing} onSubmit={nothing} attachments={[]} onRemoveAttachment={nothing} onAddAttachment={nothing} /><AgentDecisionCard questions={ASK} onSubmit={nothing} onCancel={nothing} /></div></AgentPanel></div>,
  thinking: () => <AgentThinking steps={['讀合約', '整理付款條件']} />,
  tree: () => <div data-box="" style={{ width: 300, height: 200, overflow: 'auto' }}><TreeView aria-label="資料夾">{many(40, (i) => <TreeItem key={i} id={'f' + i} label={'合約 ' + (i + 1)} />)}</TreeView></div>,
  tabs, 'tabs-picked': tabs,
  'tabs-held': () => <Held first={{ value: '待簽核' }}>{(now: any) => <Tabs value={now.value} onValueChange={nothing}><TabsList>{['待簽核', '已退回', '已封存'].map((name) => <TabsTrigger key={name} value={name} disabled={now.off === name}>{name}</TabsTrigger>)}</TabsList></Tabs>}</Held>,
  carousel: photos({}), 'carousel-start': photos({ startIndex: 1 }), 'carousel-picked': photos({ startIndex: 1 }), 'carousel-album': photos({}),
  coachmark: () => <div style={{ paddingTop: 1200 }}><Coachmark defaultOpen title="新的排序" description="拖曳就能調整順序"><button>排序</button></Coachmark></div>,
  time: () => <div style={{ height: 240, display: 'flex' }}><TimeColumns value={{ hours: 21, minutes: 30, seconds: 0 }} onChange={nothing} /></div>,
  month: () => <DateGrid mode="single" defaultMonth={DAY} today={DAY} selected={DAY} onSelect={nothing} />,
  'month-picked': () => <Held first={{ from: DAY }}>{(range: any, set: any) => <DateGrid mode="range" numberOfMonths={2} defaultMonth={range?.from} today={DAY} selected={range} onSelect={set} />}</Held>,
  'range-time': () => <DatePicker.Range aria-label="展期" showTime defaultOpen value={[null, null]} onChange={nothing} disabledDate={(day: Date) => day <= new Date()} />,
  command: commands, 'command-moved': commands,
  'command-shorter': shrinking, 'command-shrink': shrinking,
  select: picking(60, 40), 'select-drag': picking(60, 40), 'select-half': picking(60, 40), 'select-fraction': picking(300, 290, 220.45),
  'command-late': () => <Held first={0}>{(n: number) => <div style={{ width: 300 }}><Command defaultValue="專案 30"><CommandInput placeholder="搜尋專案" /><CommandList>{projects(n)}</CommandList></Command></div>}</Held>,
  'command-cleared': () => cleared({ defaultValue: '專案 30' }),
  'command-cleared-held': clearedHeld, 'command-cleared-moved': clearedHeld,
  viewer: () => <FileViewer open onOpenChange={nothing} files={DRAWINGS} />,
  zoom: () => <FileViewer open onOpenChange={nothing} files={DRAWINGS.slice(0, 1)} />,
  'viewer-failed': () => <FileViewer open onOpenChange={nothing} showFilmstrip files={BROKEN} />,
}
const loading = new Promise(nothing), Load = ({ on }: { on: boolean }) => { if (!on) React.use(loading); return null }
const Stage = ({ id, by, first }: { id: string; by: string; first: boolean }) => {
  const [on, setOn] = React.useState(first), content = React.useMemo(() => <div data-stage="">{CASES[id]()}</div>, [id])
  // 換頁多半包在 transition 裡:effect 可能晚一格才跑,最容易看到先跳一下。transition 不會把看得到的換成載入中 → 那一種藏的時候不包
  w.__on = (next: boolean) => by === 'load' && !next ? setOn(next) : React.startTransition(() => setOn(next))
  const body = <Shown on={on} by={by} content={content} />
  return <>{body}<button data-open="" style={{ position: 'fixed', right: 0, bottom: 0 }} onClick={() => setOn(true)}>打開</button></>
}
const Shown = ({ on, by, content: body }: { on: boolean; by: string; content: React.ReactNode }) => {
  if (by === 'load') return <React.Suspense fallback={<p>載入中</p>}><Load on={on} />{body}</React.Suspense>
  if (by === 'display') return <div style={{ display: on ? 'block' : 'none' }}>{body}</div>
  return <React.Activity mode={on ? 'visible' : 'hidden'}>{body}</React.Activity>
}
// 外框恆高:內容藏起時頁面變矮,瀏覽器自己會把捲動位置夾回去,那不是元件做的
let n = 0
w.__show = (id: string, { strict = false, by = 'activity', first = true } = {}) => { const Mode = strict ? React.StrictMode : React.Fragment; window.scrollTo(0, 0); root.render(<Mode key={n++}><TooltipProvider><div data-case={id} style={{ minHeight: 2400 }}><Stage id={id} by={by} first={first} /></div></TooltipProvider></Mode>) }
/** 打開之後,連續 8 格畫出來的樣子各讀一次。讀的時機 = 這一格剛畫完、別的工作還沒插進來(user-blocking 排在 React 自己排的前面),不然只畫了一格的錯會被後面的改掉。tap = 由外面真的點一下打開 */
w.__frames = (read: string, tap: boolean) => new Promise((done) => {
  const seen: string[] = [], now = new Function('try { return String(' + read + ') } catch { return "讀不到" }') as () => string // 要讀的東西那一格不在畫面上也算一格,不能丟例外卡住
  const paint = () => requestAnimationFrame(() => w.scheduler.postTask(() => { if (document.querySelector('[data-stage]')!.checkVisibility()) seen.push(now()); if (seen.length < 8) paint(); else done(seen) }, { priority: 'user-blocking' }))
  if (!tap) w.__on(true)
  paint()
})
root.render(<p data-harness-ready="">ready</p>)
`

const BOX = `[...document.querySelectorAll('[data-case] :is([data-radix-scroll-area-viewport], [data-box])')].find((e) => e.scrollHeight > e.clientHeight + 20)`
const TOP = `Math.round(${BOX}.scrollTop)`, TABS = `document.querySelector('[role="tablist"]').closest('[data-overflow-scroller]') ?? [...document.querySelectorAll('[data-case] *')].find((e) => e.scrollWidth > e.clientWidth + 20)`
/** 浮層裡的清單(畫在 [data-case] 外面) */
const LIST = `document.querySelector('[cmdk-list]').closest('[data-radix-scroll-area-viewport]')`
/** 反白的那一項整列都在清單露出來的範圍裡 */
const ACTIVE_SEEN = `(() => { const row = document.querySelector('[cmdk-item][data-selected="true"]'); if (!row) return '還沒有選項'; const at = row.getBoundingClientRect(), port = row.closest('[data-radix-scroll-area-viewport]').getBoundingClientRect(); return at.top >= port.top - 1 && at.bottom <= port.bottom + 1 })()`
/** 輪播框裡看得到的那幾張(換張途中會是兩張) */
const SLIDE = `(() => { const slides = [...document.querySelectorAll('[aria-roledescription="slide"]')], box = slides[0].parentElement.parentElement.getBoundingClientRect(); return slides.filter((el) => { const at = el.getBoundingClientRect(); return at.right > box.left + 1 && at.left < box.right - 1 }).map((el) => el.textContent).join('+') })()`
const next = (times, there) => async (page) => { for (let i = 0; i < times; i++) await page.click('[data-case] button:last-of-type'); await page.waitForFunction(`${SLIDE} === '${there}'`) }
/** 清單捲到哪、反白是哪一項 */
const TOP_AND_ACTIVE = `${TOP} + ',' + (document.querySelector('[cmdk-item][data-selected="true"]')?.textContent ?? '沒有反白')`
/** 檢視器的大圖與縮圖:說明在不在、畫了幾張圖(載入失敗時 0 張) */
const FAILED = `(document.querySelector('[role="dialog"] [data-empty]') ? '說明,' : '沒有說明,') + document.querySelectorAll('[role="dialog"] img').length + ' 張圖'`
const scrollTo = (top) => (page) => page.evaluate(`${BOX}.scrollTop = ${top}`)
/** 指標先到可選的那一項再到停用項 → 反白清掉;移開之後捲走 */
const clearThenScroll = async (page) => {
  const [x, y] = await page.evaluate(() => { const row = document.querySelector('[cmdk-item][aria-disabled="true"]'); row.scrollIntoView({ block: 'center' }); const at = row.getBoundingClientRect(); return [at.x + 60, at.y + at.height / 2] })
  await page.mouse.move(x, y + 34); await page.mouse.move(x, y); await page.waitForFunction(() => !document.querySelector('[cmdk-item][data-selected="true"]')); await page.mouse.move(900, 600); await scrollTo(300)(page)
}
/** 開著時把視窗一格一格拖矮。瀏覽器每一格先送視窗大小改變、再送捲動事件:上一格為了讓反白看得到而捲的那一下,事件到的時候清單已經又矮了。`__stopped` = 停下當時看不看得到 */
const dragShorter = async (page) => {
  const { width } = page.viewportSize(), tall = (height) => page.setViewportSize({ width, height })
  /** 等反白那一列的位置、清單的高連續兩格不變 */
  const still = () => page.evaluate(async (list) => {
    const at = () => { const row = document.querySelector('[cmdk-item][data-selected="true"]').getBoundingClientRect(), port = new Function('return ' + list)().getBoundingClientRect(); return [row.top, port.top, port.bottom].join() }
    for (let was = '', same = 0; same < 2;) { await new Promise(requestAnimationFrame); const now = at(); same = now === was ? same + 1 : 0; was = now }
  }, LIST)
  await tall(460); await still()
  await page.evaluate((list) => { const row = document.querySelector('[cmdk-item][data-selected="true"]'), port = new Function('return ' + list)(); port.scrollTop += row.getBoundingClientRect().bottom - port.getBoundingClientRect().bottom }, LIST); await still() // 反白貼著清單下緣
  for (let height = 448; height >= 240; height -= 12) await tall(height)
  await still(); await page.evaluate((read) => { window.__stopped = new Function('return ' + read)() }, ACTIVE_SEEN)
}
const WAYS = [{ way: '藏起', by: 'activity' }, { way: '嚴格模式藏起', by: 'activity', strict: true }, { way: '藏起、點一下就打開', by: 'activity', tap: true }, { way: '重新載入', by: 'load' }]
const DISPLAY = [{ way: 'display: none', by: 'display' }, { way: '嚴格模式 display: none', by: 'display', strict: true }]
/** 清單一次矮半個 px,共 20 次。每一步等「清單矮了」的尺寸通知送到才走下一步(元件的觀察先建,先收到):機器忙時兩步併成一次通知,一次矮 1px 就量不到「慢慢縮」 */
const shrinkSlowly = async (page) => {
  const steps = await page.evaluate(async () => {
    const list = document.querySelector('[data-stage] [data-radix-scroll-area-viewport]'), tall = () => list.getBoundingClientRect().height, steps = []
    for (let h = 259.5; h >= 250; h -= 0.5) {
      const was = tall()
      await new Promise((done) => {
        const watch = new ResizeObserver(() => { if (tall() !== was) { watch.disconnect(); setTimeout(done) } })
        watch.observe(list)
        setTimeout(done, 3000) // 沒有變矮:步距是 0,下面判成量具失效
        window.__pick(h)
      })
      steps.push(was - tall())
    }
    return steps
  })
  if (steps.length !== 20 || steps.some((step) => step !== 0.5)) throw new InstrumentError(`清單沒有一次剛好矮半個 px:${steps.join('、')}`)
}
/** 一列:讀起點 → `act`(使用者動手)→ 藏起(`hidden` = 藏著時產品做的事)→ 再打開,`read` 要跟動手後一樣(給 `want` 就要等於它;`want: 'start'` = 起點)。`moved` = 起點不是 0:一打開就先捲過的。`late` = 整塊重新掛上、一開始就藏著。`times` = 連藏幾次(每次偏一點的錯會累加)。`motion` = 不減少動態地量。`after` = 打開之後再動手,只看動手後的 */
const CELLS = [
  { id: 'week', what: '行事曆週檢視捲到的時段', read: TOP, act: scrollTo(100), moved: true },
  { id: 'week-first', group: 'week', ways: DISPLAY, late: true, want: 'start', what: '行事曆週檢視一開始就藏著,第一次打開捲到開始時段', read: TOP, moved: true },
  { id: 'week-switched', group: 'week', ways: DISPLAY, want: 'start', what: '藏著時從週換到日,打開捲到開始時段', read: TOP, act: scrollTo(100), hidden: (page) => page.evaluate(() => window.__pick('day')), moved: true },
  { id: 'slot', what: '行事曆週檢視鍵盤停的那一格', read: `document.querySelector('[data-calendar-slot][tabindex="0"]').getAttribute('data-calendar-slot')`, act: async (page) => { await page.focus('[data-calendar-slot][tabindex="0"]'); await page.keyboard.press('ArrowDown') } },
  { id: 'card', what: '決策卡選項捲到哪', read: TOP, act: scrollTo(60) },
  { id: 'thinking', what: '自己展開的思考過程', read: `document.querySelector('[data-case] [aria-expanded]').getAttribute('aria-expanded')`, act: (page) => page.click('[data-case] [aria-expanded]') },
  { id: 'tree', what: '樹:點了一列再捲到別處', read: TOP, act: async (page) => { await page.click('[data-tree-row="f1"]'); await scrollTo(500)(page) } },
  { id: 'tabs', what: '一排放不下的頁籤捲到哪', read: `Math.round((${TABS}).scrollLeft)`, act: async (page) => { await page.hover('[role="tab"]'); await page.mouse.wheel(300, 0) } },
  { id: 'tabs-picked', group: 'tabs', what: '藏著的時候換了頁籤,打開就看得到那一頁', want: 'true', read: `(() => { const row = (${TABS}).getBoundingClientRect(), tab = document.querySelector('[role="tab"][aria-selected="true"]').getBoundingClientRect(); return tab.left >= row.left - 1 && tab.right <= row.right + 1 })()`, act: async (page) => { await page.hover('[role="tab"]'); await page.mouse.wheel(300, 0) }, hidden: (page) => page.evaluate(() => window.__pick('t12')) },
  { id: 'tabs-held', group: 'tabs', what: '藏著的時候換了頁籤,打開後焦點在那一頁;產品停用它、換到下一頁,焦點跟過去', want: '已封存', read: `document.activeElement.closest('[role="tab"]')?.textContent ?? '不在頁籤上'`, hidden: (page) => page.evaluate(() => window.__pick({ value: '已退回' })), after: async (page) => { await page.focus('[role="tab"][aria-selected="true"]'); await page.evaluate(() => window.__pick({ value: '已封存', off: '已退回' })) } },
  { id: 'carousel', what: '輪播停在第幾張', read: SLIDE, act: next(3, '第 4 張') },
  { id: 'carousel-start', group: 'carousel', what: '輪播給了 startIndex,換過張', read: SLIDE, act: next(2, '第 4 張') },
  { id: 'carousel-picked', group: 'carousel', what: '藏著的時候產品換了 startIndex,打開就是那一張', want: '第 6 張', read: SLIDE, act: next(2, '第 4 張'), hidden: (page) => page.evaluate(() => window.__pick({ opts: { startIndex: 5 }, album: 'a' })) },
  { id: 'carousel-album', group: 'carousel', what: '藏著的時候換了一疊圖片,打開從第一張開始', want: '第 1 張', read: SLIDE, act: next(3, '第 4 張'), hidden: (page) => page.evaluate(() => window.__pick({ opts: {}, album: 'b' })) },
  { id: 'coachmark', what: '導覽卡打開後,自己把頁面捲走', read: 'Math.round(window.scrollY)', act: (page) => page.evaluate(() => window.scrollTo(0, 100)), moved: true },
  { id: 'time', what: '時間欄捲到哪', read: TOP, act: scrollTo(0), moved: true },
  { id: 'month', what: '日期格翻到哪個月', read: `document.querySelector('[data-case] [role="grid"]').getAttribute('aria-label')`, act: async (page) => { for (let i = 0; i < 2; i++) await page.click('[data-case] button[aria-label*="下"]') } },
  { id: 'month-picked', group: 'month', what: '兩個月的日期格,在第二個月選了開始日(defaultMonth 跟著變)', read: `document.querySelector('[data-case] [role="grid"]').getAttribute('aria-label') + ',選了 ' + document.querySelector('[data-case] [aria-selected="true"]').dataset.day`, act: (page) => page.evaluate(() => window.__pick({ from: new Date(2026, 7, 20) })) },
  { id: 'range-time', what: '日期區間:還沒選日期,先選了時間', read: `document.querySelector('[role="listbox"] [aria-selected="true"]').textContent`, act: (page) => page.click('[role="listbox"] [role="option"]:nth-child(4)') },
  { id: 'command', what: '指令清單捲到哪', read: TOP, act: scrollTo(300), moved: true },
  { id: 'command-moved', group: 'command', what: '藏著的時候反白換成別項,打開就看得到那一項', want: 'true', read: ACTIVE_SEEN, act: scrollTo(100), hidden: (page) => page.evaluate(() => window.__pick('專案 55')) },
  { id: 'command-late', group: 'command', what: '選項還沒來就藏起,藏著時才到,打開看得到反白的那一項', want: 'true', read: ACTIVE_SEEN, hidden: (page) => page.evaluate(() => window.__pick(60)) },
  { id: 'command-shorter', group: 'command', what: '藏著的時候清單變矮,打開看得到反白的那一項', want: 'true', read: ACTIVE_SEEN, hidden: (page) => page.evaluate(() => window.__pick(120)) },
  { id: 'command-shrink', group: 'command', what: '開著時清單每格矮半個 px 慢慢縮,反白的那一項一直看得到,藏起再打開也是', want: 'true', read: ACTIVE_SEEN, act: shrinkSlowly },
  { id: 'select', motion: 'no-preference', times: 2, what: '下拉選單捲到哪(打開時有放大的進場動畫),連藏兩次', read: `Math.round(${LIST}.scrollTop)`, act: (page) => page.evaluate(`${LIST}.scrollTop = 300`), moved: true },
  { id: 'select-drag', group: 'select', what: '下拉選單開著時視窗拖矮(手機鍵盤升起也是),停下後反白的那一項整列看得到,藏起再打開也是', want: 'true,true', read: `(window.__stopped ?? true) + ',' + ${ACTIVE_SEEN}`, act: dragShorter },
  { id: 'select-half', group: 'select', motion: 'no-preference', what: '下拉選單捲到反白那一項只露出一半', read: `Math.round(${LIST}.scrollTop)`, act: (page) => page.evaluate(`${LIST}.scrollTop = 961`), moved: true },
  { id: 'select-fraction', group: 'select', motion: 'no-preference', times: 2, what: '下拉選單的高帶小數、反白在很遠的地方,連藏兩次', read: `Math.round(${LIST}.scrollTop)`, act: (page) => page.evaluate(`${LIST}.scrollTop = 500`), moved: true },
  { id: 'command-cleared', group: 'command', what: '指令清單:滑到停用項清掉反白、再捲走', read: TOP_AND_ACTIVE, act: clearThenScroll },
  { id: 'command-cleared-held', group: 'command', what: '指令清單由外面管值,清掉反白,藏著時按過鍵(也不多回報)', read: `${TOP_AND_ACTIVE} + ',回報過 ' + window.__told.join('、')`, act: clearThenScroll, hidden: (page) => page.keyboard.press('Shift') },
  { id: 'command-cleared-moved', group: 'command', what: '清掉反白後藏起,藏著時外面給了新的值,打開就看得到那一項', want: 'true,專案 55', read: `${ACTIVE_SEEN} + ',' + document.querySelector('[cmdk-item][data-selected="true"]')?.textContent`, act: clearThenScroll, hidden: (page) => page.evaluate(() => window.__pick('專案 55')) },
  { id: 'viewer', what: '檔案檢視器看到第幾個檔', read: `document.querySelector('[role="dialog"]').textContent.match(/圖面 \\d/)[0]`, act: async (page) => { await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight') } },
  { id: 'viewer-failed', group: 'viewer', what: '圖片載入失敗的說明、縮圖的圖示,打開後不閃一張破圖', want: '說明,0 張圖', read: FAILED, ready: (page) => page.waitForFunction(`${FAILED} === '說明,0 張圖'`) },
  { id: 'zoom', what: '檔案檢視器把圖放大了', read: `Math.round(document.querySelector('[role="dialog"] img').getBoundingClientRect().width)`, act: (page) => page.click('[role="dialog"] button[aria-label*="放大"]') },
]
const row = ({ id, group = id, what, read, ready, act, hidden, want, ways = WAYS, late = false, moved = false, times = 1, motion, after }) => ({ id, group, show: id, motion, what: want ? what : `${what}:藏起再打開還在原處`, run: async ({ page, d, mutated }) => {
  const bad = [], starts = [], now = () => page.evaluate(`String(${read})`), show = async (how) => { await page.evaluate(([show, to]) => window.__show(show, to), [id, how]); await d.settle() }
  for (const { way, ...how } of ways) {
    if (starts.length || how.by !== 'activity') await show(how)
    await ready?.(page); const start = await now(); starts.push(start)
    if (moved && start === '0') bad.push(`${way}:一開始沒有捲過去`)
    await act?.(page); await d.settle()
    const left = await now()
    if (act && !want && left === start) throw new InstrumentError(`${id}:${way}:動了手卻沒有變化(停在 ${start})`)
    const all = new Set(), to = want === 'start' ? start : want ?? left
    for (let i = 0; i < times; i++) {
      if (late) await show({ ...how, first: false }); else await page.evaluate(() => window.__on(false))
      await page.waitForFunction(() => !document.querySelector('[data-stage]').checkVisibility())
      if (hidden) { await hidden(page); await d.settle() }
      const [frames] = await Promise.all([page.evaluate(([r, tap]) => window.__frames(r, tap), [read, how.tap === true]), how.tap && page.click('[data-open]')]); await d.settle()
      if (after) { frames.length = 0; await after(page); await d.settle() }
      for (const value of [...frames, await now().catch(() => '讀不到')]) all.add(value)
    }
    if ([...all].some((value) => value !== to)) bad.push(`${way}:該是 ${to},打開後 ${[...all].join(' → ')}`)
    if (mutated && bad.length) break // 弄壞的已經紅了,其他打開方式不必再走
  }
  if (new Set(starts).size > 1) bad.push(`起點不一樣:${starts.join('、')}`)
  return [bad.length === 0, bad.length ? bad.join(';') : `起點 ${starts[0]},${ways.length} 趟打開後每一格都對`]
} })

const swap = (pattern, to = '') => (s) => replaceOnce(s, pattern, to)
const MUTANTS = [
  ['week', 'week', '每次打開都捲到開始時段(修前)', 'components/Calendar/calendar-time-grid.tsx', swap(/ && isNewView\(view\)/)],
  ['week-first', ['week-first', 'week-switched'], '藏著時捲不動也算捲過,打開停在半夜(修前)', 'components/Calendar/calendar-time-grid.tsx', swap(/isLaidOut\(viewport\) && /)],
  ['week-late', ['week-first', 'week-switched'], '只在切檢視那一刻捲,有版面時不補', 'components/Calendar/calendar-time-grid.tsx', swap(/shown\.observe\(viewport\)/)],
  ['slot', 'slot', '每次打開都忘掉鍵盤停在哪(修前)', 'components/Calendar/calendar-time-grid.tsx', swap(/if \(isNewReset\(focusResetKey\)\) /)],
  ['card', 'card', '每次打開選項都捲回頂端(修前)', 'components/AgentPanel/agent-decision-card-bounds.ts', swap(/ && isNewStep\(step\)/)],
  ['card-limit', 'card', '藏起時拿掉高度上限,打開那一刻選項全攤開、捲不住(修前)', 'components/AgentPanel/agent-decision-card-bounds.ts', swap(/(for \(const stop of unwatch\) stop\(\))/, '$1; release()')],
  ['thinking', 'thinking', '每次打開都照回覆中不中重設開合(修前)', 'components/AgentPanel/agent-panel.tsx', swap(/isNewTurn\(thinking, open\) && /)],
  ['tree', 'tree', '每次打開都捲到停著的那一列(修前)', 'components/TreeView/tree-view.tsx', swap(/if \(!seen\) (?=row\.scrollIntoView)/)],
  ['tabs', 'tabs', '每次打開都從頭記,捲回選中的那一個(修前)', 'patterns/horizontal-overflow/horizontal-overflow.tsx', swap(/const kept = keptRef\.current\?\.scroller === scroller \? keptRef\.current : null/, 'const kept = null as typeof keptRef.current')],
  ['tabs-picked', 'tabs-picked', '接著上一次記的,卻不看藏著時換了選中的', 'patterns/horizontal-overflow/horizontal-overflow.tsx', swap(/if \(whileHidden\)/, 'if (false)')],
  ['tabs-held', 'tabs-held', '換上畫面前才說的那一聲,藏著時收不到(修前)', 'components/Tabs/tabs-disabled-fallback.ts', swap(/export function TabsBeforeSwap\([\s\S]*?\n\}\n/, 'export class TabsBeforeSwap extends React.Component<{ value: string; swap: (value: string) => void }> {\n  getSnapshotBeforeUpdate() { this.props.swap(this.props.value); return null }\n  componentDidUpdate() {}\n  render() { return null }\n}\n')],
  ['carousel', ['carousel', 'carousel-start'], '重建之後從第一張開始(修前)', 'components/Carousel/carousel.tsx', swap(/return \(gone && at\) \?\? opts\?\.startIndex \?\? at \?\? 0/, 'return opts?.startIndex ?? 0')],
  ['carousel-late', ['carousel', 'carousel-start'], '重建好了才捲回去,第一格先閃第一張', 'components/Carousel/carousel.tsx', (s) => swap(/( +)place\.gone = undefined\n/, '$&$1if (place.at) api.scrollTo(place.at, true)\n')(swap(/return \(gone && at\) \?\? opts\?\.startIndex \?\? at \?\? 0/, 'return opts?.startIndex ?? 0')(s))],
  ['carousel-start', 'carousel-start', '給了 startIndex 就只看它,不看停在哪一張', 'components/Carousel/carousel.tsx', swap(/\(gone && at\) \?\? /)],
  ['carousel-picked', 'carousel-picked', '藏著時換了 startIndex 還是回到舊的那一張', 'components/Carousel/carousel.tsx', swap(/isNewStart\(opts\?\.startIndex\) && /, 'false && ')],
  ['carousel-album', 'carousel-album', '換了一疊圖片還是停在舊的那一張', 'components/Carousel/carousel.tsx', swap(/\{ node, at: undefined \}/, '{ node }')],
  ['coachmark', 'coachmark', '每次打開都把錨點捲進畫面(修前)', 'components/Coachmark/coachmark.tsx', swap(/ \|\| !isNewCard\(trigger\)/)],
  ['time', 'time', '每次打開都捲到選中的那一格(修前)', 'components/TimePicker/time-columns.tsx', swap(/if \(at === shownAtRef\.current\) return/)],
  ['month', 'month', '每次打開都回到一開始那個月(修前)', 'components/DateGrid/date-grid.tsx', swap(/turnedTo \?\? startRef/, 'startRef')],
  ['month-picked', 'month-picked', '跟著產品改的 defaultMonth 跳', 'components/DateGrid/date-grid.tsx', swap(/if \(!startRef\.current\.shown\) /)],
  ['range-time', 'range-time', '每次打開都忘掉先選的時間(修前)', 'components/DatePicker/date-picker.tsx', swap(/if \(!open \|\| pendingEndRef\.current !== activeEnd\) /)],
  ['command', 'command', 'cmdk 再捲到反白那一項,不放回來(修前)', 'components/Command/command.tsx', swap(/list\.putBack\(\)/)],
  ['command-stale-place', 'command', '放回來之後不重記反白在哪,又被捲回去', 'components/Command/command.tsx', swap(/(behavior: 'instant' \}\)); last = kept; follow\(\)/, '$1')],
  ['command-strict', 'command', '第一格之前收掉就忘了,嚴格模式打開時多跑一次又捲走', 'components/Command/command.tsx', swap(/let last = kept /, 'let last: typeof kept = undefined ')],
  ['command-moved', 'command-moved', '不看反白是不是還是同一項就放回去', 'components/Command/command.tsx', swap(/now\?\.value === kept\.value/, 'now')],
  ['command-shorter', 'command-shorter', '擺回去之後不看清單變矮了', 'components/Command/command.tsx', swap(/last = kept; follow\(\)/, 'note()')],
  ['select', ['select', 'select-half', 'select-fraction'], '進場動畫縮小著時量到多少就當多少', 'components/Command/command.tsx', swap(/layoutBorderBox\(box\)\.height \/ port\.height \|\| 1/, '1')],
  ['select-fraction', 'select-fraction', '用取整數的高去換算', 'components/Command/command.tsx', swap(/layoutBorderBox\(box\)\.height/, 'box.offsetHeight')],
  ['command-shrink', 'command-shrink', '差不到 1px 也重記,慢慢縮的差距累計不起來', 'components/Command/command.tsx', swap(/(isSame\(now\.room, last\.room\)\)) return/, '$1 return note()')],
  ['select-drag', 'select-drag', '自己捲的那一下也當成使用者捲的,清單又變矮就不跟了(修前)', 'components/Command/command.tsx', swap(/!\(scrolled && now\.value === last\?\.value && isSame\(now\.top, last\.top\)\)/, 'true')],
  ['select-half', 'select-half', '差零點幾 px 就當成動過,把它整列捲進來', 'components/Command/command.tsx', swap(/Math\.abs\(a - b\) < 1/, 'a === b')],
  ['command-late', ['command', 'command-late', 'command-shorter', 'command-shrink'], '沒有記過也放回最上面', 'components/Command/command.tsx', swap(/const putBack = \(\) => \{/, "$&\n    if (!kept) { port?.scrollTo({ top: 0 }); note() }")],
  ['command-cleared', 'command-cleared', '自己管值的不再清一次,反白又回到第一項(修前)', 'components/Command/command-pointer-release.ts', swap(/if \(releasedAtRef\.current && value === undefined\)/, 'if (false)')],
  ['command-cleared-top', 'command-cleared', '反白清了,清單還是被 cmdk 捲到第一項', 'components/Command/command-pointer-release.ts', swap(/port\?\.scrollTo\?\.\(\{ top, behavior: 'instant' \}\)/, 'undefined')],
  ['command-cleared-key', 'command-cleared-held', '照清掉那一刻的輸入判,藏著時按過鍵就把第一項補回來', 'components/Command/command-pointer-release.ts', swap(/if \(releasedAtRef\.current\) releasedAtRef\.current = getLastUserInput\(\)\n/)],
  ['command-cleared-told', ['command-cleared-held', 'command-cleared-moved'], 'cmdk 自己選的第一項照樣回報出去,蓋掉外面的值(修前)', 'components/Command/command-pointer-release.ts', swap(/if \(!\(awayRef\.current && releasedAtRef\.current\)\) /)],
  ['viewer', 'viewer', '每次打開都回到第一個檔(修前)', 'components/FileViewer/file-viewer.tsx', swap(/isNewOpen\(open, initialIndex, files\.length, indexProp\) && /)],
  ['viewer-failed', 'viewer-failed', '失敗的大圖一打開就重新載入(修前)', 'components/FileViewer/file-viewer.tsx', swap(/return retryBehind\(file\.url, clear\)/, 'return clear()')],
  ['viewer-failed-thumb', 'viewer-failed', '失敗的縮圖一打開就重新載入(修前)', 'components/FileViewer/file-viewer.tsx', swap(/isNewPick\(activeIndex, activeSrc\)/, 'true')],
  ['zoom', 'zoom', '每次打開都重設倍率(修前)', 'components/FileViewer/image-renderer.tsx', swap(/if \(!isNewUrl\(file\.url\)\) return\n/)],
].map(([id, red, what, file, apply]) => { const reds = [red].flat(); return { id: `${id}-again`, group: CELLS.find((c) => c.id === reds[0]).group ?? reds[0], what, file, red: reds, apply } })

/** 平常的兩倍:這一支多半在等畫格,8 個瀏覽器在 4 核上負載 3 到 5。讀的是「每一格畫成什麼」、不是時間,慢一點也不會讀錯 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 2)
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
process.exitCode = await runSourceRows({
  name: 'hidden-return', harness: HARNESS, selftest: process.argv.includes('--selftest'), lanes: LANES, launch,
  resolveFrom: REACT19_TEMPLATE, reactMode: { depEnv: REACT_DEV_ENV, ownsReactMode: true }, rows: CELLS.map(row), mutants: MUTANTS,
})
