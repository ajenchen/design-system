#!/usr/bin/env node
/**
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#帶修飾鍵的組合 「自己接方向鍵、`Home`、`End`、`PageUp`、`PageDown` 的元件,按著 `Alt`、`Ctrl`、`⌘` 時一律不處理」
 * @implements packages/design-system/src/components/Tabs/tabs.spec.md#內部結構 「畫面、讀屏說的方向、方向鍵都跟橫的一樣」
 * @implements packages/design-system/src/components/SegmentedControl/segmented-control.spec.md#A11y 預設 「收到 `orientation` 當沒收到,排法與上面兩組鍵都不變」
 * @implements packages/design-system/src/components/Chip/chip.spec.md#A11y 預設 「收到 `orientation` 當沒收到,排法與方向鍵都不變」
 * @implements packages/design-system/src/components/Accordion/accordion.spec.md#A11y 預設 「收到 `orientation="horizontal"` 也當直的,排法與方向鍵都不變」
 * @gate-contract
 *   保證: 按著 Alt、Ctrl、⌘ 的方向鍵與頭尾鍵不是給元件的:值與焦點都不動、不擋瀏覽器的預設、照樣往外傳(Alt+← 回得了上一頁,產品的快捷鍵收得到)。
 *        每個自己接這些鍵的元件一列;單獨按那個鍵一定有作用(沒有作用 = 沒量到,不算通過)。日期格與手風琴另量產品自己的 onDayKeyDown、onKeyDown 照樣收到。
 *        收著的欄位與選單鈕另量 Alt+↓ 照樣打開(APG 的打開鍵),Ctrl、⌘ 再加 Alt 的不打開。
 *        對照列是由 Radix 或共用鍵盤判定擋掉的元件(頁籤、單選組、分段切換、樹),本來就對,換掉那一層才會紅。
 *        單選組另量「放開比焦點先到」(BL-1450):頁面忙的時候按一下 ↓,放開先處理完、焦點才移 —— 照樣移到就選到、只回報一次;產品擋掉的值、
 *        唯讀、停用、焦點被產品擋下、之後用程式聚焦的都照舊,同一段忙的時候再點別的圓以滑鼠為準;表格的單選列同一條。順序由頁面自己造(按下時塞住主執行緒,直到放開已經在排隊),不靠睡幾毫秒。
 *        另量傳了沒有的排法(頁籤、分段切換、膠囊群組傳直的,手風琴傳橫的):位置、讀屏說的方向、四個方向鍵的落點都跟沒傳一樣。
 *        FileViewer 與輪播的同一條在 overlay-shortcut-scope-invariant.mjs,圖表也是。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 拿掉每一處的判斷,必須剛好紅它的那幾列。
 *   綠: 現行原始碼每一列都符合。量不到 = 儀器失效,不得讀成通過。
 *
 * 用法: node scripts/gates/browser/modifier-keys-invariant.mjs [--root=<dir>] [--selftest [--lanes=<n>]](不需要 storybook 建置,只需要 Chromium)
 */
import { DEFAULT_BROWSER_LANES, lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { launchBrowserOrSkip, untilSettled } from '../../lib/launch-browser.mjs'
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/design-system/components/Accordion/accordion'
import { AgentFabDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { Calendar } from '@/design-system/components/Calendar/calendar'
import { Chip, ChipGroup } from '@/design-system/components/Chip/chip'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { DateGrid } from '@/design-system/components/DateGrid/date-grid'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { Rating } from '@/design-system/components/Rating/rating'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Select } from '@/design-system/components/Select/select'
import { Slider } from '@/design-system/components/Slider/slider'
import { SortableList, SortableListItem } from '@/design-system/components/SortableList/sortable-list'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { TimeColumns } from '@/design-system/components/TimePicker/time-columns'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { TreeItem, TreeView } from '@/design-system/components/TreeView/tree-view'
import { ResizeHandle } from '@/design-system/patterns/resize-handle/resize-handle'
const w = window as any
const root = createRoot(document.getElementById('root')!)
const DAY = new Date(2026, 6, 15), heard = (e: any) => { if ((e.altKey || e.ctrlKey || e.metaKey) && !['Alt', 'Control', 'Meta'].includes(e.key)) w.__heard.push(e.key) }
const Held = ({ first, children }: any) => { const [value, setValue] = React.useState(first); w.__value = JSON.stringify(value); return children(value, setValue) }
const calendar = (view: any) => <div style={{ width: 900, height: 600, display: 'flex' }}><Calendar aria-label="巡檢行事曆" views={['week', 'month']} defaultView={view} defaultReferenceDate={DAY} today={DAY} locale="zh-TW" events={[]} onCreateEvent={() => {}} /></div>
const ROWS = ['空壓機', '冷卻塔', '發電機'].map((name, i) => ({ id: 'r' + i, name, place: '廠區 ' + (i + 1), owner: '組員 ' + (i + 1) }))
const COLS: any = [['name', '設備'], ['place', '位置'], ['owner', '負責人']].map(([key, header]) => ({ id: key, accessorKey: key, header, size: 160, meta: { type: 'string' } }))
const TERMS = ['月結三十天', '月結六十天', '貨到付款'].map((label, i) => ({ value: 't' + i, label }))
const quick = (props: any, onFocus?: any) => <RadioGroup aria-label="付款條件" onValueChange={(v) => w.__heard.push(v)} {...props}>{['a', 'b', 'c', 'd'].map((v) => <RadioGroupItem key={v} value={v} label={'條件 ' + v} disabled={v === 'c'} onFocus={onFocus} />)}</RadioGroup>
const table = () => <DataTable aria-label="設備清單" columns={COLS} data={ROWS} getRowId={(r: any) => r.id} maxHeight="none" selectable="single" defaultSelection={{ mode: 'include', ids: ['r0'] }} onSelectionChange={(next: any) => w.__heard.push(...next.ids)} />
const menu = () => <DropdownMenu><DropdownMenuTrigger asChild><button>更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuSub><DropdownMenuSubTrigger>匯出</DropdownMenuSubTrigger><DropdownMenuSubContent><DropdownMenuItem>試算表</DropdownMenuItem><DropdownMenuItem>簡報</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub><DropdownMenuItem>列印</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
const turned = (id: string, orientation: any, draw: any) => ({ [id]: () => draw({ orientation }), [id + ':plain']: () => draw({}) })
const CASES: Record<string, () => React.ReactNode> = {
  rating: () => <Rating aria-label="滿意度" defaultValue={3} />,
  month: () => calendar('month'),
  slots: () => calendar('week'),
  days: () => <DateGrid mode="single" defaultMonth={DAY} selected={DAY} locale="zh-TW" onDayKeyDown={(_day: any, _modifiers: any, e: any) => heard(e)} />,
  time: () => <Held first={{ hours: 9, minutes: 30, seconds: 0 }}>{(value: any, set: any) => <div style={{ height: 240, display: 'flex' }}><TimeColumns value={value} onChange={set} /></div>}</Held>,
  slider: () => <Slider aria-label="完成度" defaultValue={[40]} />,
  accordion: () => <Accordion type="single" collapsible>{['交貨方式', '付款條件', '保固範圍'].map((label, i) => <AccordionItem key={label} value={label}><AccordionTrigger onKeyDown={heard}>{label}</AccordionTrigger><AccordionContent>說明</AccordionContent></AccordionItem>)}</Accordion>,
  resize: () => <Held first={240}>{(value: any, set: any) => <div style={{ position: 'relative', width: value, height: 200 }}><ResizeHandle direction="horizontal" value={value} min={120} max={480} ariaLabel="調整側欄寬度" onValueChange={set} /></div>}</Held>,
  fab: () => <div style={{ position: 'relative', width: 480, height: 400 }}><AgentFabDock onClick={() => {}} onPlacementChange={(at: any) => { w.__value = JSON.stringify(at) }} /></div>,
  sheet: () => <DataTable aria-label="設備清單" columns={COLS} data={ROWS} getRowId={(r: any) => r.id} maxHeight="none" spreadsheetMode />,
  sort: () => <Held first={['需求', '施工', '驗收']}>{(items: any, set: any) => <SortableList items={items} onReorder={set} getItemName={(id) => id} itemKind="item">{items.map((id: string) => <SortableListItem key={id} id={id} dragHandleLabel={'重排「' + id + '」'}>{id}</SortableListItem>)}</SortableList>}</Held>,
  menu, submenu: menu, 'menu-button': menu,
  select: () => <Select aria-label="付款條件" options={TERMS} />,
  combobox: () => <Combobox aria-label="付款條件" options={TERMS} value={[]} onChange={() => {}} />,
  'select-typing': () => <Select aria-label="付款條件" searchable options={TERMS} />,
  'combobox-typing': () => <Combobox aria-label="付款條件" searchIn="trigger" options={TERMS} value={[]} onChange={() => {}} />,
  date: () => <DatePicker aria-label="到貨日" value="2026-12-20" onChange={() => {}} />,
  'date-typed': () => <DatePicker aria-label="到貨日" typeable value="2026-12-20" onChange={() => {}} />,
  'time-field': () => <TimePicker aria-label="到貨時間" value="10:30" onChange={() => {}} />,
  tabs: () => <Tabs defaultValue="b"><TabsList>{['a', 'b', 'c'].map((v) => <TabsTrigger key={v} value={v}>{'分頁 ' + v}</TabsTrigger>)}</TabsList></Tabs>,
  ...turned('tabs-turned', 'vertical', (way) => <Tabs {...way} defaultValue="b"><TabsList aria-label="工單">{['a', 'b', 'c'].map((v) => <TabsTrigger key={v} value={v}>{'分頁 ' + v}</TabsTrigger>)}</TabsList><TabsContent value="b">明細</TabsContent></Tabs>),
  ...turned('segmented-turned', 'vertical', (way) => <SegmentedControl {...way} aria-label="檢視" defaultValue="b">{['a', 'b', 'c'].map((v) => <SegmentedControlItem key={v} value={v}>{'檢視 ' + v}</SegmentedControlItem>)}</SegmentedControl>),
  ...turned('chips-turned', 'vertical', (way) => <ChipGroup {...way} type="single" aria-label="狀態" defaultValue="b">{['a', 'b', 'c'].map((v) => <Chip key={v} value={v}>{'狀態 ' + v}</Chip>)}</ChipGroup>),
  ...turned('accordion-turned', 'horizontal', (way) => <Accordion {...way} type="single" collapsible>{['交貨方式', '付款條件', '保固範圍'].map((label) => <AccordionItem key={label} value={label}><AccordionTrigger>{label}</AccordionTrigger><AccordionContent>內容</AccordionContent></AccordionItem>)}</Accordion>),
  segmented: () => <SegmentedControl aria-label="檢視" defaultValue="b">{['a', 'b', 'c'].map((v) => <SegmentedControlItem key={v} value={v}>{'檢視 ' + v}</SegmentedControlItem>)}</SegmentedControl>,
  radio: () => <RadioGroup aria-label="付款條件" defaultValue="b">{['a', 'b', 'c'].map((v) => <RadioGroupItem key={v} value={v} label={'條件 ' + v} />)}</RadioGroup>,
  'radio-quick': () => quick({ defaultValue: 'b' }),
  'radio-refused': () => quick({ value: 'b' }),
  'radio-form': () => <form>{quick({ value: 'b', name: 'terms' })}</form>,
  'radio-readonly': () => quick({ defaultValue: 'b', mode: 'readonly' }),
  'radio-click': () => quick({ defaultValue: 'b' }),
  'radio-outside': () => <>{quick({ defaultValue: 'b' })}<button data-outside="">送出</button></>,
  'radio-tab': () => <>{quick({ defaultValue: 'b' })}<RadioGroup aria-label="交貨方式" onValueChange={(v) => w.__heard.push(v)}><RadioGroupItem value="自取" label="自取" /><RadioGroupItem value="宅配" label="宅配" /></RadioGroup></>,
  'radio-other': () => <><RadioGroup aria-label="付款條件" onValueChange={(v) => w.__heard.push(v)}>{['a', 'b'].map((v) => <RadioGroupItem key={v} value={v} label={'條件 ' + v} />)}<input data-other="" aria-label="其他條件" /></RadioGroup></>,
  'radio-table': () => table(),
  'radio-table-form': () => <form>{table()}</form>,
  'radio-kept': () => quick({ defaultValue: 'b' }, (e: any) => e.preventDefault()),
  tree: () => <TreeView aria-label="資料夾">{['合約', '圖面', '報告'].map((v) => <TreeItem key={v} id={v} label={v} />)}</TreeView>,
}
let n = 0
w.__show = (id: string) => { w.__heard = []; w.__value = undefined; root.render(<TooltipProvider key={n++}><div data-case={id} style={{ padding: 40 }}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`

const value = (selector) => `document.querySelector('${selector}').getAttribute('aria-valuenow')`
const FOCUSED = `document.activeElement.getAttribute('data-calendar-day') ?? document.activeElement.getAttribute('data-calendar-slot') ?? document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent`
const MENUS = `document.querySelectorAll('[role="menu"][data-state="open"]').length`
/** 一列:停在 `at` 上,讀 `read`;`keys` 的每一個先配每一種修飾鍵各按一次(都不能有作用),再單獨按一次(一定要有作用)。`opens` = ↓ 打開的:`Alt+↓` 是標準的打開鍵,要照樣打開 */
const CELLS = [
  { id: 'rating', what: '星等的分數', at: '[role="slider"]', read: value('[role="slider"]'), keys: ['ArrowLeft', 'End'] },
  { id: 'month', what: '行事曆月檢視的日子', at: '[data-calendar-day][tabindex="0"]', read: FOCUSED, keys: ['ArrowLeft', 'End'] },
  { id: 'slots', what: '行事曆週檢視的時間格', at: '[data-calendar-slot][tabindex="0"]', read: FOCUSED, keys: ['ArrowLeft', 'ArrowDown'] },
  { id: 'days', what: '日期格', at: 'td button[tabindex="0"]', read: FOCUSED, keys: ['ArrowLeft', 'Home', 'PageDown'], heard: true },
  { id: 'time', what: '時間欄', at: '[role="listbox"]', read: 'window.__value', keys: ['ArrowDown', 'Home'] },
  { id: 'slider', what: '滑桿', at: '[role="slider"]', read: value('[role="slider"]'), keys: ['ArrowLeft', 'PageUp', 'Home'] },
  { id: 'accordion', what: '手風琴的標題', at: 'button', read: FOCUSED, keys: ['ArrowDown', 'End'], heard: true },
  { id: 'resize', what: '調整寬度的把手', at: '[role="separator"]', read: value('[role="separator"]'), keys: ['ArrowLeft', 'Home'] },
  { id: 'fab', what: '智慧代理的入口鈕', at: 'button', read: 'window.__value', keys: ['ArrowRight', 'ArrowUp'] },
  { id: 'sheet', what: '試算表模式的格', at: '[tabindex="0"]', read: `document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id')`, keys: ['ArrowRight', 'ArrowDown'] },
  { id: 'sort', what: '用鍵盤拖著的那一列', at: 'button[aria-label^="重排"]', before: ['Space'], read: `[...document.querySelectorAll('[aria-live]')].map((e) => e.textContent).join('')`, keys: ['ArrowDown'] },
  { id: 'menu', what: '用滑鼠打開、焦點在整張選單上', at: 'button', click: true, read: FOCUSED, keys: ['End'] },
  { id: 'submenu', what: '選單裡有子選單的那一項(→ 打開、← 收起)', at: 'button', before: ['Enter'], read: MENUS, keys: ['ArrowRight', 'ArrowLeft'] },
  { id: 'menu-button', what: '收著的選單鈕', at: 'button', read: MENUS, keys: ['ArrowDown'], opens: true },
  ...[['select', '單選欄位'], ['combobox', '多選欄位'], ['date', '日期欄位'], ['date-typed', '可以打字的日期欄位'], ['time-field', '時間欄位']]
    .map(([id, what]) => ({ id, what: `收著的${what}`, at: '[role="combobox"]', read: `document.querySelector('[data-case] [role="combobox"]').getAttribute('aria-expanded')`, keys: ['ArrowDown'], opens: true })),
  ...[['select-typing', '單選欄位'], ['combobox-typing', '多選欄位']]
    .map(([id, what]) => ({ id, group: 'typing', what: `開著、字打在欄位裡的${what}`, at: '[role="combobox"]', before: ['ArrowDown'], read: `document.querySelector('[cmdk-item][data-selected="true"]')?.textContent`, keys: ['ArrowDown', 'ArrowUp'] })),
  { id: 'tabs', control: true, what: '頁籤', at: '[role="tab"][tabindex="0"], [role="tab"][aria-selected="true"]', read: FOCUSED, keys: ['ArrowRight', 'Home'] },
  { id: 'segmented', control: true, what: '分段切換', at: '[role="radio"][aria-checked="true"]', read: FOCUSED, keys: ['ArrowRight', 'Home'] },
  { id: 'radio', control: true, what: '單選組', at: '[role="radio"][aria-checked="true"]', read: `document.querySelector('[aria-checked="true"]').getAttribute('value')`, keys: ['ArrowDown'] },
  { id: 'tree', control: true, what: '樹', at: '[tabindex="0"]', read: FOCUSED, keys: ['ArrowDown', 'End'] },
]
const row = ({ id, group = id, what, at, read, keys, before = [], click, opens, heard, control = false }) => ({ id, group, show: id, control, what: `${what}:按著 ${opens ? '' : 'Alt、'}Ctrl、⌘ 的 ${keys.join('、')} 不動、不擋、傳得出去${opens ? ',再加 Alt 也一樣;只按 Alt+ArrowDown 照樣打開' : ''}`, run: async ({ page }) => {
  // 連排隊中的計時器一起等:Radix 移焦點是 setTimeout,只等版面靜止的話,機器慢時會在它之前就讀(BL-1450)
  const quiet = () => untilSettled(page)
  const bad = [], state = () => page.evaluate(`String(${read})`)
  const start = page.locator(`[data-case] :is(${at})`).first(), helds = opens ? ['Control', 'Meta', 'Control+Alt', 'Meta+Alt'] : ['Alt', 'Control', 'Meta']
  await (click ? start.click() : start.focus()); await quiet(); for (const key of before) { await page.keyboard.press(key); await quiet() }
  // 捕獲階段先記下這一下(只認真的按鍵,元件自己代發的不算),按完再看它有沒有被擋;冒泡到 window 才算傳得出去
  await page.evaluate(() => { window.addEventListener('keydown', (e) => { if (e.isTrusted) { window.__at = e; window.__out = false } }, true); window.addEventListener('keydown', (e) => { if (e.isTrusted) window.__out = true }) })
  for (const key of keys) {
    for (const held of helds) {
      const was = await state(); await page.keyboard.press(`${held}+${key}`); await quiet()
      const now = await state(), [stopped, out] = await page.evaluate(() => [window.__at.defaultPrevented, window.__out])
      if (now !== was || stopped || !out) bad.push(`${held}+${key}:${[now !== was && `${was} → ${now}`, stopped && '擋掉預設', !out && '傳不出去'].filter(Boolean).join('、')}`)
    }
    // 按到有反應才放:這裡問的是這個鍵有沒有用,放得多快由 radio-quick 那幾列量
    const was = await state(); await page.keyboard.down(key); await quiet(); await page.keyboard.up(key); await quiet()
    // 前面幾次被搶走時可能已經走到底,那時單獨按不動不代表沒量到
    if (!bad.length && await state() === was) throw new InstrumentError(`${id}:單獨按 ${key} 沒有作用(停在 ${was})`)
  }
  if (opens && !bad.length) {
    const open = await state(); await page.keyboard.press('Escape'); await quiet()
    if (await state() === open) throw new InstrumentError(`${id}:Esc 沒有關掉`)
    await start.focus(); await page.keyboard.press('Alt+ArrowDown'); await quiet()
    if (await state() !== open) bad.push('Alt+ArrowDown 打不開')
  }
  const want = keys.length * helds.length, got = heard ? await page.evaluate(() => window.__heard.length) : want
  if (got !== want) bad.push(`產品自己聽的只收到 ${got} 次`)
  return [bad.length === 0, bad.length ? bad.join(';') : `${want} 種組合都不動${opens ? ',Alt+ArrowDown 打得開' : ''}`]
} })

/** 傳了沒有的排法,要跟沒傳一樣。[id, 元件, 傳了什麼, 要對的東西, 從哪一項按];不傳的那一組是同名加 `:plain` */
const TURNED = [
  ['tabs-turned', '頁籤', 'orientation="vertical"', '[role="tab"], [role="tabpanel"]', '[role="tab"][aria-selected="true"]'],
  ['segmented-turned', '分段切換', 'orientation="vertical"', '[role="radio"]', '[role="radio"][aria-checked="true"]'],
  ['chips-turned', '膠囊群組', 'orientation="vertical"', 'button', '[aria-checked="true"], [aria-pressed="true"]'],
  ['accordion-turned', '手風琴', 'orientation="horizontal"', 'button', 'button'],
].map(([id, name, passed, parts, at]) => ({ id, group: id, show: id, what: `${name}傳 ${passed}(沒有這種排法):畫面、讀屏說的方向、四個方向鍵都跟沒傳一樣`, run: async ({ page }) => {
  const measure = async (show) => {
    const got = {}
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
      await page.evaluate((show) => window.__show(show), show); await untilSettled(page)
      got['畫面'] ??= await page.locator(`[data-case] :is(${parts})`).evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(',') }).join(' '))
      got['讀屏'] ??= await page.evaluate(() => document.querySelector('[data-case] [aria-orientation]')?.getAttribute('aria-orientation') ?? '沒說')
      await page.locator(`[data-case] :is(${at})`).first().focus(); await untilSettled(page)
      const from = await page.evaluate(FOCUSED); await page.keyboard.down(key); await untilSettled(page); await page.keyboard.up(key); await untilSettled(page)
      const to = await page.evaluate(FOCUSED); got[key] = to === from ? '不動' : `到「${to}」`
    }
    return got
  }
  const plain = await measure(`${id}:plain`), turned = await measure(id)
  if (!Object.entries(plain).some(([what, at]) => what.startsWith('Arrow') && at !== '不動')) throw new InstrumentError(`${id}:沒傳的那一組方向鍵都沒有作用`)
  const bad = Object.keys(plain).filter((what) => plain[what] !== turned[what])
  return [bad.length === 0, bad.map((what) => `${what}:沒傳 ${plain[what]}、傳了 ${turned[what]}`).join(';') || `讀屏 ${plain['讀屏']}、→ ${plain.ArrowRight}、↓ ${plain.ArrowDown},都一樣`]
} }))

const CHECKED = '[role="radio"][aria-checked="true"]'
/**
 * 單選組按一下 ↓。`late` = 放開比焦點先到;否則按到焦點移完才放。`then` = 焦點還沒移就用滑鼠點這裡、`tab` = 焦點還沒移就按這些鍵走開(一個一個送,不等前一個處理完)(都塞到那一下在排隊)、
 * `from` = 從哪裡按。回 { 焦點, 值, 回報 }。「計時器」= 這一下按下時排的 0 毫秒計時器:焦點要在它之前到,才是「焦點還沒移完」那一段。
 */
async function radioDown(page, late, { then, tab, from = CHECKED } = {}) {
  await page.locator(from).focus(); await untilSettled(page)
  if (then) { const box = await page.locator(then).boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await untilSettled(page) }
  await page.evaluate(([late, more, shift]) => {
    const seen = window.__seen = []
    window.__heard.length = 0
    const jam = () => { const until = performance.now() + 5000; while (!navigator.scheduling.isInputPending() && performance.now() < until); }
    document.addEventListener('keyup', () => { seen.push('放開'); if (more) jam() }, { once: true })
    document.addEventListener('pointerdown', () => { seen.push('點'); if (more) jam() }, { once: true })
    document.addEventListener('focusin', () => seen.push('焦點'), { once: true })
    document.addEventListener('keydown', () => {
      setTimeout(() => seen.push('計時器'))
      if (late) jam()
      if (shift) document.addEventListener('keydown', jam, { once: true })
    }, { once: true })
  }, [late, !!(then || tab), tab?.length > 1])
  if (late) await Promise.all([page.keyboard.down('ArrowDown'), page.keyboard.up('ArrowDown'), ...(tab ? [...tab.map((k) => page.keyboard.down(k)), ...tab.map((k) => page.keyboard.up(k))] : []), then && page.mouse.down(), then && page.mouse.up()])
  else { await page.keyboard.down('ArrowDown'); await untilSettled(page); await page.keyboard.up('ArrowDown') }
  await untilSettled(page)
  const got = await page.evaluate((checked) => ({ seen: window.__seen.join(), focus: document.activeElement.getAttribute('value'), value: document.querySelector(checked)?.getAttribute('value') ?? '', heard: window.__heard.join() }), CHECKED)
  const order = then ? '放開,點,焦點,計時器' : late ? '放開,焦點,計時器' : '焦點,計時器,放開'
  if (got.seen !== order) throw new InstrumentError(`單選組:要量的先後是 ${order},實際順序 ${got.seen || '都沒發生'}`)
  return got
}
const QUICK = [
  ['radio-quick', '移到就選到、只回報一次', 'd', 'd'],
  ['radio-refused', '產品擋掉的值不變、只回報一次', 'b', 'd'],
  ['radio-form', '放在表單裡、產品擋掉的值不變,只回報一次', 'b', 'd'],
  ['radio-readonly', '唯讀只移焦點、不選', 'b', ''],
  ['radio-kept', '產品擋下聚焦的那一下、不選', 'b', ''],
  ['radio-table', '表格的單選列也移到就選到', 'r1', 'r1', { group: 'radio-table', to: 'r1', other: 'r2' }],
  ['radio-table-form', '表格放在表單裡,單選列也只回報一次', 'r1', 'r1', { group: 'radio-table', to: 'r1', other: 'r2' }],
].map(([id, what, value, heard, { group = 'radio', to = 'd', other = 'a' } = {}]) => ({ id, group, show: id, what: `單選組按一下 ↓,放開得比焦點早或晚:${what}`, run: async ({ page }) => {
  const bad = []
  for (const late of [true, false]) {
    await page.evaluate((id) => window.__show(id), id); await untilSettled(page)
    const got = await radioDown(page, late), read = `焦點 ${got.focus}、值 ${got.value}、回報 [${got.heard}]`
    if (got.focus !== to || got.value !== value || got.heard !== heard) bad.push(`${late ? '放開先到' : '焦點先到'}:${read}`)
    // 那一下過了就不再管:之後用程式聚焦別的圓只是聚焦
    await page.evaluate((other) => { window.__heard.length = 0; document.querySelector(`[role="radio"][value="${other}"]`).focus() }, other); await untilSettled(page)
    const after = await page.evaluate(() => window.__heard.join())
    if (after) bad.push(`${late ? '放開先到' : '焦點先到'},之後用程式聚焦 ${other} 也選了 ${after}`)
  }
  return [bad.length === 0, bad.join(';') || '兩種先後都對,之後的程式聚焦照舊']
} }))

QUICK.push({ id: 'radio-click', group: 'radio', show: 'radio-click', what: '單選組按一下 ↓ 放開,焦點還沒移就用滑鼠點 a:選的是 a,只回報一次', run: async ({ page }) => {
  const got = await radioDown(page, true, { then: '[role="radio"][value="a"]' })
  return [got.value === 'a' && got.heard === 'a', `值 ${got.value}、回報 [${got.heard}]`]
} }, { id: 'radio-outside', group: 'radio', show: 'radio-outside', what: '單選組按一下 ↓ 放開,焦點還沒移就點群組外的鈕:照樣選到,只回報一次', run: async ({ page }) => {
  const got = await radioDown(page, true, { then: '[data-outside]' })
  return [got.value === 'd' && got.heard === 'd', `值 ${got.value}、回報 [${got.heard}]`]
} }, { id: 'radio-tab', group: 'radio', show: 'radio-tab', what: '單選組按一下 ↓ 放開,焦點還沒移就按 Tab 到下一組:這一組選到,下一組不動', run: async ({ page }) => {
  const got = await radioDown(page, true, { tab: ['Tab'] })
  return [got.value === 'd' && got.heard === 'd', `值 ${got.value}、回報 [${got.heard}]`]
} }, { id: 'radio-other', group: 'radio', show: 'radio-other', what: '還沒選的單選組,在組裡的「其他」輸入框按 ↓,馬上 Shift+Tab 回到圓:只移焦點、不選', run: async ({ page }) => {
  const got = await radioDown(page, true, { tab: ['Shift', 'Tab'], from: '[data-other]' })
  return [got.focus !== null && !got.value && !got.heard, `焦點 ${got.focus}、值 ${got.value || '沒有'}、回報 [${got.heard}]`]
} }, { id: 'radio-table-click', group: 'radio-table', show: 'radio-table-form', what: '表格放在表單裡,滑鼠點單選列的圓、點格子空白處:各只回報一次', run: async ({ page }) => {
  await page.evaluate(() => { window.__heard.length = 0 }) // 掛上時報過一次預設選取,不算
  await page.locator('[role="radio"][value="r1"]').click(); await untilSettled(page)
  const cell = await page.locator('[role="radio"][value="r2"]').evaluate((e) => { const r = e.closest('[role="cell"], [role="gridcell"], td').getBoundingClientRect(); return [r.x + 2, r.y + 2] })
  await page.mouse.click(...cell); await untilSettled(page)
  const heard = await page.evaluate(() => window.__heard.join())
  return [heard === 'r1,r2', `回報 [${heard}]`]
} })

const gone = (pattern) => (s) => replaceOnce(s, pattern, '')
/** 拿掉包在外面的 skipModified,裡面原來那一支照跑 */
const bare = (pattern) => (s) => replaceOnce(s, pattern, '$1')
const MUTANTS = [
  ['rating', 'components/Rating/rating.tsx', gone(/ \|\| hasModifier\(e\)/)],
  ['month', 'components/Calendar/calendar-month-keyboard.ts', gone(/if \(hasModifier\(event\)\) return\n/)],
  ['slots', 'components/Calendar/calendar-time-grid.tsx', gone(/ \|\| hasModifier\(event\)/)],
  ['days', 'components/DateGrid/date-grid.tsx', gone(/\n {8}DayButton: ModifierSafeDayButton,/)],
  ['time', 'components/TimePicker/time-columns.tsx', gone(/if \(hasModifier\(e\)\) return\n/)],
  ['slider', 'components/Slider/slider.tsx', bare(/skipModified\((pointerFocusGuard\.onKeyDown)\)/)],
  ['accordion', 'components/Accordion/accordion.tsx', bare(/skipModified\((onKeyDown)\)/)],
  ['resize', 'patterns/resize-handle/resize-handle.tsx', gone(/ \|\| hasModifier\(e\)/)],
  ['fab', 'components/AgentPanel/agent-panel-fab.tsx', gone(/if \(hasModifier\(e\)\) return\n/)],
  ['sheet', 'components/DataTable/data-table.tsx', gone(/if \(e\.key\.startsWith\('Arrow'\) && hasModifier\(e\)\) return\n/)],
  ['sort', 'lib/drag-visual.ts', gone(/ \|\| hasModifier\(event\)/)],
  ['menu', 'components/DropdownMenu/dropdown-menu-keyboard.ts', bare(/skipModified\((\(event: React\.KeyboardEvent<T>\) => \{\n      onKeyDown\?\.\(event\)\n      handleMenuTab\(event, keyboard\)\n    \})\)(?=,\n    \/\/ 選單已經在收)/)],
  ['submenu', 'components/DropdownMenu/dropdown-menu.tsx', bare(/skipModified\((props\.onKeyDown)\)/)],
  ['menu-button', 'components/DropdownMenu/dropdown-menu-keyboard.ts', gone(/; if \(!isOpenKey\(e\)\) skipModified\(\)\(e\)/)],
].map(([id, file, apply]) => ({ id: `${id}-steals`, group: id, what: `${CELLS.find((c) => c.id === id).what}不分有沒有按著修飾鍵(修前)`, file, red: [id], apply }))
MUTANTS.push(...[
  ['tabs', '頁籤', 'Tabs/tabs.tsx', /\n +orientation="horizontal"(?=\n)/],
  ['segmented', '分段切換', 'SegmentedControl/segmented-control.tsx', /\n +orientation=\{undefined\}.*/],
  ['chips', '膠囊群組', 'Chip/chip.tsx', / orientation: undefined,/],
  ['accordion', '手風琴', 'Accordion/accordion.tsx', / orientation="vertical"(?= \/>\))/],
].map(([id, name, file, pattern]) => ({ id: `${id}-turned-through`, group: `${id}-turned`, what: `${name}把收到的方向照樣往下傳(修前)`, file: `components/${file}`, red: [`${id}-turned`], apply: gone(pattern) })))
const RADIO = 'components/RadioGroup/radio-group.tsx', PRESS = 'lib/radio-arrow-press.ts'
MUTANTS.push(
  { id: 'radio-late-skips', group: 'radio', what: '放開比焦點先到就不選(修前)', file: PRESS, red: ['radio-quick', 'radio-refused', 'radio-form', 'radio-outside', 'radio-tab'], apply: (s) => replaceOnce(s, /queueMicrotask\(.*\)\n/, 'void hear\n') },
  { id: 'radio-twice', group: 'radio', what: '不看 Radix 選過沒有,一律再選一次', file: PRESS, red: ['radio-refused', 'radio-form'], apply: (s) => replaceOnce(s, /if \(!chosen\) /, '') },
  { id: 'radio-kept-ignored', group: 'radio', what: '產品擋下聚焦的那一下照樣選', file: RADIO, red: ['radio-kept'], apply: (s) => replaceOnce(s, /if \(!event\.defaultPrevented\) chooseAfterArrow/, 'chooseAfterArrow') },
  { id: 'radio-readonly-open', group: 'radio', what: '唯讀的圓點下去照樣選', file: RADIO, red: ['radio-readonly'], apply: (s) => replaceOnce(s, /lockClick\(effectiveReadonly, props\.onClick\)/, 'props.onClick') },
  { id: 'radio-never-ends', group: 'radio', what: '那一下過了還繼續管,之後的聚焦也選', file: PRESS, red: ['radio-quick', 'radio-refused', 'radio-form'], apply: (s) => replaceOnce(s, /    end\(\)\n  \}\)/, '  })') },
  { id: 'radio-click-lost', group: 'radio', what: '滑鼠剛點的被方向鍵那一下蓋掉', file: PRESS, red: ['radio-click'], apply: (s) => replaceOnce(s, /if \(group\.contains\(p\.target as Node\)\) end\(\)/, 'void p') },
  { id: 'radio-next-group', group: 'radio', what: '不分是不是同一組,Tab 到的下一組也被選', file: PRESS, red: ['radio-tab'], apply: (s) => replaceOnce(s, /!press\?\.group\.contains\(radio\)/, '!press') },
  { id: 'radio-typing', group: 'radio', what: '在「其他」輸入框按方向鍵也算要選', file: PRESS, red: ['radio-other'], apply: (s) => replaceOnce(s, / \|\| \(e\.target as Element\)\.getAttribute\('role'\) !== 'radio'/, '') },
  { id: 'radio-table-echo', group: 'radio-table', what: 'Radix 對藏著的 input 補的那次點擊,被格子當成點了空白處', file: 'components/DataTable/data-table.tsx', red: ['radio-table-form', 'radio-table-click'], apply: (s) => replaceOnce(s, /, \[role="radio"\], input'/, `, [role="radio"]'`) },
  { id: 'radio-table-late', group: 'radio-table', what: '表格的單選列沒接(修前)', file: 'components/DataTable/data-table.tsx', red: ['radio-table', 'radio-table-form'], apply: (s) => replaceOnce(s, /\n +onKeyDown=\{trackArrowPress\}/, '') },
)
const FIELDS = [['select', 'components/Select/select.tsx', /isOpenKey\(e\) && !open/], ['combobox', 'components/Combobox/combobox.tsx', /e\.key === ' ' \|\| isOpenKey\(e\)/], ['date', 'components/DatePicker/date-picker.tsx', /e\.key === ' ' \|\| isOpenKey\(e\)/], ['date-typed', 'components/DatePicker/date-picker.tsx', /isOpenKey\(e\) && !open/], ['time-field', 'components/TimePicker/time-picker.tsx', /isOpenKey\(e\)/]]
MUTANTS.push(...FIELDS.map(([id, file, pattern]) => ({ id: `${id}-steals`, group: id, what: `${CELLS.find((c) => c.id === id).what}不分有沒有按著修飾鍵(修前)`, file, red: [id], apply: (s) => replaceOnce(s, pattern, (m) => m.replace('isOpenKey(e)', "e.key === 'ArrowDown'")) })))
MUTANTS.push({ id: 'typing-steals', group: 'typing', what: '字打在欄位裡時,轉給清單的 ↑↓ 不分有沒有按著修飾鍵(修前)', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['select-typing', 'combobox-typing'], apply: (s) => replaceOnce(s, /hasModifier\(e\) \|\| /, '') })
MUTANTS.push({ id: 'alt-down-shut', group: 'select', what: '欄位把 Alt+↓ 也擋掉', file: 'lib/modifier-keys.ts', red: ['select'], apply: (s) => replaceOnce(s, /!\(e\.ctrlKey \|\| e\.metaKey\)/, '!hasModifier(e)') })
MUTANTS.push({ id: 'alt-down-shut-menu', group: 'menu-button', what: '選單鈕把 Alt+↓ 也擋掉', file: 'components/DropdownMenu/dropdown-menu-keyboard.ts', red: ['menu-button'], apply: (s) => replaceOnce(s, /if \(!isOpenKey\(e\)\) skipModified\(\)\(e\)/, 'skipModified()(e)') })
MUTANTS.push({ id: 'ctrl-alt-opens-menu', group: 'menu-button', what: '選單鈕有按 Alt 就放行,Ctrl+Alt+↓ 也打開(修前)', file: 'components/DropdownMenu/dropdown-menu-keyboard.ts', red: ['menu-button'], apply: (s) => replaceOnce(s, /if \(!isOpenKey\(e\)\)/, 'if (!e.altKey)') })
MUTANTS.push({ id: 'ctrl-alt-opens', group: 'select', what: '欄位有按 Alt 就放行,Ctrl+Alt+↓ 也打開', file: 'lib/modifier-keys.ts', red: ['select'], apply: (s) => replaceOnce(s, /!\(e\.ctrlKey \|\| e\.metaKey\)/, '(e.altKey || !(e.ctrlKey || e.metaKey))') })
MUTANTS.push({ id: 'days-product-deaf', group: 'days', what: '日期格擋掉之後,產品的 onDayKeyDown 也收不到', file: 'components/DateGrid/date-grid.tsx', red: ['days'],
  apply: (s) => replaceOnce(s, /hasModifier\(e\) \? onDayKeyDown\?\.\([^)]*\)/, 'hasModifier(e) ? undefined') })

/** 平常的兩倍:頁面九成以上的時間在等靜止,不在算。讀的是按鍵之後的結果、不是時間,慢一點也不會讀錯 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 2)
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
process.exitCode = await runSourceRows({ name: 'modifier-keys', harness: HARNESS, selftest: process.argv.includes('--selftest'), lanes: LANES, launch, rows: [...CELLS.map(row), ...TURNED, ...QUICK], mutants: MUTANTS })
