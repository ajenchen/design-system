#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#週 / 日檢視 「整塊藏起來再打開(分頁內容用 React `Activity` 藏著、重新載入時換成載入中)也留在原處」
 * @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#週 / 日檢視 「一開始就藏著、或藏著時才切檢視的,打開那一刻才捲」
 * @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#狀態處理的職責邊界 「整塊內容藏起再打開(React `Activity`、重新載入)時說明與縮圖的圖示留著、背景再抓一次,抓得到才換成圖」
 * @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「「⋯」開著時整塊藏起來再打開,選單裡收起的那幾項還在」
 * @gate-contract
 *   保證: 產品把整塊內容放在 React 19 的 `Activity` 裡藏起再打開,使用者停的地方都還在:捲到哪、選到哪一格、停在哪一張、放大幾倍、展開了沒。
 *        React 再打開時會把每一支 effect 重跑一次,「掛上時捲到起點」「換了值就重設」這類只該做一次的不能跟著重做。
 *        整塊重新載入(`Suspense` 換成載入中再換回來)只重跑 layout effect,一樣不能重做。
 *        每個會這樣做的元件一列,`Activity`(包在 transition 裡、點一下就打開)、嚴格模式的 `Activity`(掛上時 effect 就先多跑一次)、重新載入各量一趟;再打開之後每一格畫面都要在原處,不能先跳一下再回來;每一趟的起點要一樣。
 *        行事曆另外兩列量 `display: none`:一開始就藏著、藏著時才切檢視,打開的那一格就捲到開始時段。
 *        資料表的同一條由它自己的閘量。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 把每一處改回修前,必須剛好紅它的那幾列。
 *   綠: 現行原始碼每一列都符合。動了手卻沒有變化、量不到 = 儀器失效,不得讀成通過。
 *   註: 2026-12-28 從 hidden-return-invariant.mjs 拆出來(單支 180 秒放不下);列、弄壞、判定一字沒改,共用的量法住 scripts/lib/hidden-return-rows.mjs。
 *
 * 用法: node scripts/gates/browser/hidden-return-views-invariant.mjs [--root=<dir>] [--selftest [--lanes=<n>]](不需要 storybook 建置,只需要 Chromium)
 */
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { hiddenReturn, scrollTo, swap, TOP } from '../../lib/hidden-return-rows.mjs'

const IMPORTS = `
import { AgentConversation, AgentDecisionCard, AgentMessage, AgentPanel, AgentPromptInput, AgentThinking } from '@/design-system/components/AgentPanel/agent-panel'
import { Button } from '@/design-system/components/Button/button'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { CalendarToolbarItem } from '@/design-system/components/Calendar/calendar-toolbar'
import { Carousel, CarouselContent, CarouselItem, CarouselNext } from '@/design-system/components/Carousel/carousel'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { DateGrid } from '@/design-system/components/DateGrid/date-grid'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { TimeColumns } from '@/design-system/components/TimePicker/time-columns'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
import { Toolbar, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
`
const CASES = `
const DAY = new Date(2026, 6, 15)
const plan = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="teal"/></svg>')
const DRAWINGS: any = many(6, (i) => ({ id: 'd' + i, name: '圖面 ' + (i + 1) + '.svg', url: plan + '#' + i, type: 'image/svg+xml', mimeType: 'image/svg+xml' }))
const BROKEN: any = many(2, (i) => ({ id: 'x' + i, name: '現場照片 ' + (i + 1) + '.png', url: 'data:image/png;base64,AAA' + i, mimeType: 'image/png' }))
const ASK: any = [{ id: 'who', label: '通知要寄給哪一組?', options: many(12, (i) => ({ value: 'g' + i, label: '第 ' + (i + 1) + ' 組' })) }]
const calendar = () => <div style={{ width: 900, height: 420, display: 'flex' }}><Held first="week">{(view: any, set: any) => <Calendar aria-label="巡檢行事曆" views={['day', 'week']} view={view} onViewChange={set} defaultReferenceDate={DAY} today={DAY} locale="zh-TW" events={[]} />}</Held></div>
const tabs = () => <div style={{ width: 300 }}><Held first="t0">{(value: any, set: any) => <Tabs value={value} onValueChange={set}><TabsList overflow="scroll">{many(14, (i) => <TabsTrigger key={i} value={'t' + i}>{'專案頁 ' + i}</TabsTrigger>)}</TabsList></Tabs>}</Held></div>
const photos = (opts: any) => () => <Held first={{ opts, album: 'a' }}>{(now: any) => <div style={{ width: 300, padding: 40 }}><Carousel aria-label="活動" opts={now.opts}><CarouselContent key={now.album}>{many(6, (i) => <CarouselItem key={i}><div style={{ height: 80 }}>{'第 ' + (i + 1) + ' 張'}</div></CarouselItem>)}</CarouselContent><CarouselNext /></Carousel></div>}</Held>
/** 五顆放不下 → 收進末端「⋯」 */
const tools = ['篩選', '排序', '分組', '匯出', '列印']
const CASES: Record<string, () => React.ReactNode> = {
  toolbar: () => <Held first={0}>{() => <div style={{ width: 200 }}><Toolbar aria-label="合約清單操作">{tools.map((name, i) => <ToolbarItem key={name} priority={-i} menuItem={<DropdownMenuItem>{name}</DropdownMenuItem>}><Button variant="tertiary">{name}</Button></ToolbarItem>)}</Toolbar></div>}</Held>,
  'week-toolbar': () => <Held first={0}>{() => <div style={{ width: 200, height: 420, display: 'flex' }}><Calendar aria-label="巡檢行事曆" defaultReferenceDate={DAY} today={DAY} locale="zh-TW" events={[]} toolbar={tools.map((name, i) => <CalendarToolbarItem key={name} priority={-i} menuItem={<DropdownMenuItem>{name}</DropdownMenuItem>}><Button variant="tertiary" size="sm">{name}</Button></CalendarToolbarItem>)} /></div>}</Held>,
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
  viewer: () => <FileViewer open onOpenChange={nothing} files={DRAWINGS} />,
  zoom: () => <FileViewer open onOpenChange={nothing} files={DRAWINGS.slice(0, 1)} />,
  'viewer-failed': () => <FileViewer open onOpenChange={nothing} showFilmstrip files={BROKEN} />,
}
`

const TABS = `document.querySelector('[role="tablist"]').closest('[data-overflow-scroller]') ?? [...document.querySelectorAll('[data-case] *')].find((e) => e.scrollWidth > e.clientWidth + 20)`
/** 輪播框裡看得到的那幾張(換張途中會是兩張) */
const SLIDE = `(() => { const slides = [...document.querySelectorAll('[aria-roledescription="slide"]')], box = slides[0].parentElement.parentElement.getBoundingClientRect(); return slides.filter((el) => { const at = el.getBoundingClientRect(); return at.right > box.left + 1 && at.left < box.right - 1 }).map((el) => el.textContent).join('+') })()`
const next = (times, there) => async (page) => { for (let i = 0; i < times; i++) await page.click('[data-case] button:last-of-type'); await page.waitForFunction(`${SLIDE} === '${there}'`) }
/** 檢視器的大圖與縮圖:說明在不在、畫了幾張圖(載入失敗時 0 張) */
const FAILED = `(document.querySelector('[role="dialog"] [data-empty]') ? '說明,' : '沒有說明,') + document.querySelectorAll('[role="dialog"] img').length + ' 張圖'`
/** 打開末端「⋯」,藏著時產品重畫一次,讀選單裡有哪幾項 */
const MORE = { read: `[...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((el) => el.textContent).join('、')`, act: async (page) => { await page.click('[data-case] [aria-haspopup="menu"]:is([data-toolbar-trigger], [data-calendar-toolbar-more])'); await page.waitForSelector('[role="menu"] [role="menuitem"]') }, hidden: (page) => page.evaluate(() => window.__pick(1)) }
const DISPLAY = [{ way: 'display: none', by: 'display' }, { way: '嚴格模式 display: none', by: 'display', strict: true }]
const CELLS = [
  { id: 'week', what: '行事曆週檢視捲到的時段', read: TOP, act: scrollTo(100), moved: true },
  { id: 'week-first', group: 'week', ways: DISPLAY, late: true, want: 'start', what: '行事曆週檢視一開始就藏著,第一次打開捲到開始時段', read: TOP, moved: true },
  { id: 'week-switched', group: 'week', ways: DISPLAY, want: 'start', what: '藏著時從週換到日,打開捲到開始時段', read: TOP, act: scrollTo(100), hidden: (page) => page.evaluate(() => window.__pick('day')), moved: true },
  { id: 'week-toolbar', group: 'week', what: '行事曆工具列末端的「⋯」開著,藏著時產品重畫過,選單裡收起的那幾項', ...MORE },
  { id: 'toolbar', what: '工具列末端的「⋯」開著,藏著時產品重畫過,選單裡收起的那幾項', ...MORE },
  { id: 'slot', what: '行事曆週檢視鍵盤停的那一格', read: `document.querySelector('[data-calendar-slot][tabindex="0"]').getAttribute('data-calendar-slot')`, act: async (page) => { await page.focus('[data-calendar-slot][tabindex="0"]'); await page.keyboard.press('ArrowDown') } },
  { id: 'card', what: '決策卡選項捲到哪', read: TOP, act: scrollTo(60) },
  { id: 'thinking', what: '自己展開的思考過程', read: `document.querySelector('[data-case] [aria-expanded]').getAttribute('aria-expanded')`, act: (page) => page.click('[data-case] [aria-expanded]') },
  { id: 'tree', what: '樹:點了一列再捲到別處,停在捲到的地方', want: '500', read: TOP, act: async (page) => { await page.click('[data-tree-row="f1"]'); await scrollTo(500)(page) } },
  { id: 'tabs', what: '一排放不下的頁籤捲到哪', read: `Math.round((${TABS}).scrollLeft)`, act: async (page) => { await page.hover('[role="tab"]'); await page.mouse.wheel(300, 0) } },
  { id: 'tabs-picked', group: 'tabs', what: '藏著的時候換了頁籤,打開就看得到那一頁', want: 'true', read: `(() => { const row = (${TABS}).getBoundingClientRect(), tab = document.querySelector('[role="tab"][aria-selected="true"]').getBoundingClientRect(); return tab.left >= row.left - 1 && tab.right <= row.right + 1 })()`, act: async (page) => { await page.hover('[role="tab"]'); await page.mouse.wheel(300, 0) }, hidden: (page) => page.evaluate(() => window.__pick('t12')) },
  { id: 'tabs-held', group: 'tabs', behind: { id: 'toolbar', act: MORE.act }, what: '藏著的時候換了頁籤,打開後焦點在那一頁;產品停用它、換到下一頁,焦點跟過去(前一個畫面的「⋯」還開著就換過來)', want: '已封存', read: `document.activeElement.closest('[role="tab"]')?.textContent ?? '不在頁籤上'`, hidden: (page) => page.evaluate(() => window.__pick({ value: '已退回' })), after: async (page) => { await page.focus('[role="tab"][aria-selected="true"]'); await page.evaluate(() => window.__pick({ value: '已封存', off: '已退回' })) } },
  { id: 'carousel', what: '輪播停在第幾張', read: SLIDE, act: next(3, '第 4 張') },
  { id: 'carousel-start', group: 'carousel', what: '輪播給了 startIndex,換過張', read: SLIDE, act: next(2, '第 4 張') },
  { id: 'carousel-picked', group: 'carousel', what: '藏著的時候產品換了 startIndex,打開就是那一張', want: '第 6 張', read: SLIDE, act: next(2, '第 4 張'), hidden: (page) => page.evaluate(() => window.__pick({ opts: { startIndex: 5 }, album: 'a' })) },
  { id: 'carousel-album', group: 'carousel', what: '藏著的時候換了一疊圖片,打開從第一張開始', want: '第 1 張', read: SLIDE, act: next(3, '第 4 張'), hidden: (page) => page.evaluate(() => window.__pick({ opts: {}, album: 'b' })) },
  { id: 'coachmark', what: '導覽卡打開後,自己把頁面捲走', read: 'Math.round(window.scrollY)', act: (page) => page.evaluate(() => window.scrollTo(0, 100)), moved: true },
  { id: 'time', what: '時間欄捲到哪', read: TOP, act: scrollTo(0), moved: true },
  { id: 'month', what: '日期格翻到哪個月', read: `document.querySelector('[data-case] [role="grid"]').getAttribute('aria-label')`, act: async (page) => { for (let i = 0; i < 2; i++) await page.click('[data-case] button[aria-label*="下"]') } },
  { id: 'month-picked', group: 'month', what: '兩個月的日期格,在第二個月選了開始日(defaultMonth 跟著變):停在原來那兩個月', want: '2026年7月,選了 2026-08-20', read: `document.querySelector('[data-case] [role="grid"]').getAttribute('aria-label') + ',選了 ' + document.querySelector('[data-case] [aria-selected="true"]').dataset.day`, act: (page) => page.evaluate(() => window.__pick({ from: new Date(2026, 7, 20) })) },
  { id: 'range-time', what: '日期區間:還沒選日期,先選了時間', read: `document.querySelector('[role="listbox"] [aria-selected="true"]').textContent`, act: (page) => page.click('[role="listbox"] [role="option"]:nth-child(4)') },
  { id: 'viewer', what: '檔案檢視器看到第幾個檔', read: `document.querySelector('[role="dialog"]').textContent.match(/圖面 \\d/)[0]`, act: async (page) => { await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight') } },
  { id: 'viewer-failed', group: 'viewer', what: '圖片載入失敗的說明、縮圖的圖示,打開後不閃一張破圖', want: '說明,0 張圖', read: FAILED, ready: (page) => page.waitForFunction(`${FAILED} === '說明,0 張圖'`) },
  { id: 'zoom', what: '檔案檢視器把圖放大了', read: `Math.round(document.querySelector('[role="dialog"] img').getBoundingClientRect().width)`, act: (page) => page.click('[role="dialog"] button[aria-label*="放大"]') },
]

const MUTANTS = [
  ['week', 'week', '每次打開都捲到開始時段(修前)', 'components/Calendar/calendar-time-grid.tsx', swap(/ && isNewView\(view\)/)],
  ['week-first', ['week-first', 'week-switched'], '藏著時捲不動也算捲過,打開停在半夜(修前)', 'components/Calendar/calendar-time-grid.tsx', swap(/isLaidOut\(viewport\) && /)],
  ['week-late', ['week-first', 'week-switched'], '只在切檢視那一刻捲,有版面時不補', 'components/Calendar/calendar-time-grid.tsx', swap(/shown\.observe\(viewport\)/)],
  ['week-toolbar', 'week-toolbar', '打開時不補看一次,選單是空的(修前)', 'components/Calendar/calendar-toolbar-overflow.tsx', swap(/\n +rerender\(\) \/\/[^\n]*/)],
  ['toolbar', 'toolbar', '打開時不補看一次,選單是空的(修前)', 'patterns/action-bar/toolbar.tsx', swap(/\n +rerender\(\) \/\/[^\n]*/)],
  ['slot', 'slot', '每次打開都忘掉鍵盤停在哪(修前)', 'components/Calendar/calendar-time-grid.tsx', swap(/if \(isNewReset\(focusResetKey\)\) /)],
  ['card', 'card', '每次打開選項都捲回頂端(修前)', 'components/AgentPanel/agent-decision-card-bounds.ts', swap(/ && isNewStep\(step\)/)],
  ['card-limit', 'card', '藏起時拿掉高度上限,打開那一刻選項全攤開、捲不住(修前)', 'components/AgentPanel/agent-decision-card-bounds.ts', swap(/(for \(const stop of unwatch\) stop\(\))/, '$1; release()')],
  ['thinking', 'thinking', '每次打開都照回覆中不中重設開合(修前)', 'components/AgentPanel/agent-panel.tsx', swap(/isNewTurn\(thinking, open\) && /)],
  ['tree', 'tree', '每次打開都捲到停著的那一列(修前)', 'components/TreeView/tree-view.tsx', swap(/if \(!seen\) (?=row\.scrollIntoView)/)],
  ['tree-now', 'tree', '捲走就把停著的那一列捲回來', 'components/TreeView/tree-view.tsx', swap(/      let current = true\n/, "$&      document.addEventListener('scroll', () => row.scrollIntoView({ block: 'nearest' }), true)\n")],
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
  ['month-picked-now', 'month-picked', '選了第二個月的日子,當場就翻過去', 'components/DateGrid/date-grid.tsx', swap(/defaultMonth=\{turnedTo \?\? startRef\.current\.month\}/, '$& {...(turnedTo ? {} : { month: props.defaultMonth })}')],
  ['range-time', 'range-time', '每次打開都忘掉先選的時間(修前)', 'components/DatePicker/date-picker.tsx', swap(/if \(!open \|\| !isEditable \|\| pendingEndRef\.current !== activeEnd\) /)],
  ['viewer', 'viewer', '每次打開都回到第一個檔(修前)', 'components/FileViewer/file-viewer.tsx', swap(/const isNewOpen = useOncePer\(\)/, 'const again = React.useRef(0); React.useEffect(() => () => { again.current += 1 }, []); const once = useOncePer(); const isNewOpen = (...now: unknown[]) => once(...now, again.current)')],
  ['viewer-failed', 'viewer-failed', '失敗的大圖一打開就重新載入(修前)', 'components/FileViewer/file-viewer.tsx', swap(/return retryBehind\(file\.url, clear\)/, 'return clear()')],
  ['viewer-failed-thumb', 'viewer-failed', '失敗的縮圖一打開就重新載入(修前)', 'components/FileViewer/file-viewer.tsx', swap(/isNewPick\(activeIndex, activeSrc\)/, 'true')],
  ['zoom', 'zoom', '每次打開都重設倍率(修前)', 'components/FileViewer/image-renderer.tsx', swap(/if \(!isNewUrl\(file\.url\)\) return\n/)],
]

const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
process.exitCode = await runSourceRows(hiddenReturn({ name: 'hidden-return-views', imports: IMPORTS, cases: CASES, cells: CELLS, mutants: MUTANTS, selftest: process.argv.includes('--selftest'), launch }))
