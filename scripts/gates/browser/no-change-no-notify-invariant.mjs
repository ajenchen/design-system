#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#六、Selection × filter / sort 互動 「第一次畫出來、換資料後選的還是那幾列、已經全選再按 Ctrl+A,都不呼叫 `onSelectionChange`」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#選值控件的狀態 API 共同理由(Dim 26) 「重選目前這一項要不要通知？」
 * @implements packages/design-system/src/components/Calendar/calendar-parts.spec.md#導覽小月曆 「再點已選的那天照樣交出去(這是「前往那天」,不是選值)」
 * @gate-contract
 *   保證: 沒有變就不通知,真的變了才通知、而且值對。
 *        沒有變就不通知(once-*):資料表第一次畫出來、換資料、已經全選再按 Ctrl+A,不通知選取;欄寬一次調整只通知一次,寬沒變不通知。真的變了的那一次照樣通知,而且值對;產品給的選取有重複的列、產品晚一點才收下,都不會少通知。
 *        單選重選同一項(same-*):不通知,清單、日曆照收,焦點不掉;換別項照送。同一天、同一刻、同一段期間看內容;產品還沒換上時換回來照送;表格格子結束編輯、不送儲存;篩選面板已經填的值還在。
 *        每次都送的對照:按鈕直接開的清單、選單裡的單選、行事曆的導覽小月曆(前往那天,不是選值)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-12-28 從 control-value-invariant.mjs 拆出來(那一支在夜間那一格用到單支 180 秒上限的九成)。
 *
 * 用法:
 *   node scripts/gates/browser/no-change-no-notify-invariant.mjs                判定(現行原始碼;不需要 storybook 建置,只需要 Chromium)
 *   node scripts/gates/browser/no-change-no-notify-invariant.mjs --selftest [--lanes=<n>]  現況 + 對照組(全部單一根因突變;同時開幾個瀏覽器);`--with-selftest` = 同一趟
 *   node scripts/gates/browser/no-change-no-notify-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 */
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

/** 兩個旗標同一趟:每一段都先照原樣全量,再一個一個弄壞。夜間看到程式認 `--with-selftest` 就只跑這一趟,不另跑一次現況(lib/gate-selftest-meta.mjs) */
const SELFTEST = process.argv.includes('--selftest') || process.argv.includes('--with-selftest')
/** 每個突變彼此獨立,分給幾個瀏覽器同時做(預設照核心數、最多 4);印的順序與判定跟一件一件跑時相同 */
const LANES = lanesFromArgs()
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })

// ── 沒有變就不通知(data-table.spec.md 第六節):每一步各通知了什麼都記下來,只有真的變的那一步有 ──
const ONCE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const w = window as any
w.__sent = []; w.__late = []
const COLS: any = [
  { accessorKey: 'title', header: '期別', meta: { type: 'string', width: 200 } },
  { accessorKey: 'owner', header: '負責人', meta: { type: 'string', width: 160, maxWidth: 260 } },
]
const ROWS = ['一', '二', '三'].map((n) => ({ id: n, title: '第 ' + n + ' 期租金', owner: '林怡君' }))
const rowId = (r: any) => r.id
function Leases({ start, plain, late }: any) {
  const [rows, load] = React.useState(ROWS), [picked, pick] = React.useState<any>(start)
  w.__accept = () => flushSync(() => w.__late.splice(0).forEach(pick))
  w.__load = (ids: string) => flushSync(() => load(ROWS.filter((r) => ids.includes(r.id)).map((r) => ({ ...r }))))
  return <DataTable columns={COLS} data={rows} getRowId={rowId} tableOptions={{ getRowId: rowId }} maxHeight="none" aria-label="租金" enableColumnResize onColumnResize={(id, width) => { w.__sent.push(id + ' ' + (width < 160 ? '變窄' : width)) }}
    selectable={!plain} selection={picked} onSelectionChange={(next) => { w.__sent.push(next.mode === 'all' ? '全部扣掉 ' + next.excluded : next.ids.join('、') || '沒有'); if (late) w.__late.push(next); else pick({ ...next }) }} />
}
const CASES: Record<string, () => React.ReactNode> = {
  picked: () => <Leases start={{ mode: 'include', ids: ['一', '二'] }} />,
  all: () => <Leases start={{ mode: 'all', excluded: [] }} />,
  plain: () => <Leases plain />,
  twice: () => <Leases start={{ mode: 'include', ids: ['一', '一'] }} />,
  twiceOut: () => <Leases start={{ mode: 'all', excluded: ['一', '一'] }} />,
  late: () => <Leases late start={{ mode: 'include', ids: ['一', '二', '三'] }} />,
}
function App() {
  const [id, setId] = React.useState('')
  w.__show = (next: string) => { w.__sent = []; w.__late = []; flushSync(() => setId('')); flushSync(() => setId(next)) }
  return <TooltipProvider><div data-harness-ready data-case={id} style={{ width: 720, padding: 24 }}>{CASES[id]?.()}</div></TooltipProvider>
}
createRoot(document.getElementById('root')!).render(<App />)
`
const load = (ids) => (page) => page.evaluate((x) => window.__load(x), ids)
const press = (role, name, key) => (page) => page.getByRole(role, { name }).press(key)
const selectAll = (page) => page.getByRole('checkbox').first().press('Control+a')
const drag = (dx) => async (page) => {
  const box = await page.getByRole('separator', { name: /負責人/ }).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y); await page.mouse.move(x + dx, y); await page.mouse.up()
}
const fit = async (page) => { await press('button', /負責人.*選單/, 'Enter')(page); await press('menuitem', '自動調整寬度', 'Enter')(page) }
const onceRow = (id, show, what, steps) => ({
  id, group: 'once', show, what,
  run: async ({ page, d }) => {
    const got = [], take = () => page.evaluate(() => window.__sent.splice(0).join(' / '))
    for (const [name, , act] of steps) { if (act) { await act(page); await d.settle() } got.push(`${name}[${await take()}]`) }
    return [got.join() === steps.map(([name, want]) => `${name}[${want}]`).join(), got.join(' ')]
  },
})
process.exitCode = await runSourceRows({
  name: 'notify-once', harness: ONCE_HARNESS, selftest: SELFTEST, lanes: LANES, launch, viewport: { width: 900, height: 500 },
  rows: [
    onceRow('once-load', 'picked', '選了兩列:畫出來、換資料都不通知;選的那一列沒了才通知一次', [['畫出來', ''], ['重新載入', '', load('一二三')], ['少一列沒選的', '', load('一二')], ['少一列選了的', '二', load('二')], ['放回來', '', load('一二三')]]),
    onceRow('once-all', 'picked', '全選通知一次;已經全選再按不通知', [['畫出來', ''], ['Ctrl+A', '一、二、三', selectAll], ['再一次', '', selectAll]]),
    onceRow('once-all-pages', 'all', '選了全部(含沒載入的):畫出來、再全選都不通知;取消一列通知一次', [['畫出來', ''], ['Ctrl+A', '', selectAll], ['取消一列', '全部扣掉 一', (page) => page.getByRole('checkbox').nth(1).click()]]),
    onceRow('once-twice', 'twice', '產品給的選取有重複的列,勾別列照樣勾上', [['畫出來', ''], ['勾第二列', '一、二', (page) => page.getByRole('checkbox').nth(2).click()]]),
    onceRow('once-twice-out', 'twiceOut', '選了全部、扣掉的有重複,再取消一列照樣取消', [['畫出來', ''], ['取消第二列', '全部扣掉 一,二', (page) => page.getByRole('checkbox').nth(2).click()]]),
    onceRow('once-late', 'late', '產品還沒收下前一下就按下一下:照樣通知,最後一下才算數;收下之後再按一樣的不通知', [['畫出來', ''], ['Esc', '沒有', (page) => page.getByRole('checkbox').first().press('Escape')], ['Ctrl+A', '一、二、三', selectAll], ['收下', '', (page) => page.evaluate(() => window.__accept())], ['Ctrl+A', '', selectAll]]),
    onceRow('once-width', 'plain', '拖寬、鍵盤、自動調整各通知一次;到了上限、已經剛好不再通知', [['畫出來', ''], ['拖寬', 'owner 200', drag(40)], ['→', 'owner 216', press('separator', /負責人/, 'ArrowRight')], ['End', 'owner 260', press('separator', /負責人/, 'End')], ['再按 End', '', press('separator', /負責人/, 'End')], ['再往外拖', '', drag(40)], ['自動調整', 'owner 變窄', fit], ['再自動調整', '', fit]]),
  ],
  mutants: [
    { id: 'once-same', group: 'once', what: '跟現在一樣也通知(修前)', file: 'hooks/use-pick.ts', red: ['once-load', 'once-all', 'once-all-pages', 'once-twice', 'once-twice-out', 'once-late'], apply: (s) => replaceOnce(s, /if \(picked === /, 'if (false && picked === ') },
    { id: 'once-late-lost', group: 'once', what: '只跟畫面上的比,送出還沒收下的不算 → 最後一下被吃掉', file: 'hooks/use-pick.ts', red: ['once-late'], apply: (s) => replaceOnce(s, / && picked === memory\[memory\.length - 1\]\) return/, ') return') },
    { id: 'once-picked-copy', group: 'once', what: '逐列選:沒有變也給一份新的(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-all', 'once-late'], apply: (s) => replaceOnce(s, /set\.size === had\) return/, 'all && set.size === had) return') },
    { id: 'once-all-copy', group: 'once', what: '選了全部:沒有變也給一份新的(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-all-pages'], apply: (s) => replaceOnce(s, /set\.size === had\) return/, '!all && set.size === had) return') },
    { id: 'once-twice-count', group: 'once', what: '跟沒有去掉重複的比數量 → 勾不上', file: 'components/DataTable/data-table.tsx', red: ['once-twice', 'once-twice-out'], apply: (s) => replaceOnce(s, /, had = set\.size\n/, ', had = (all ? sel.excluded : sel.ids).length\n') },
    { id: 'once-fit-twice', group: 'once', what: '自動調整寬度自己又通知一次(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-width'], apply: (s) => replaceOnce(s, /(table\.setColumnSizing\(prev => \(\{ \.\.\.prev, \[header\.column\.id\]: next \}\)\))/, '$1; onColumnResize?.(header.column.id, next)') },
    { id: 'once-width-same', group: 'once', what: '放開、鍵盤每一步都直接通知,不看寬有沒有變(修前)', file: 'components/DataTable/data-table.tsx', red: ['once-width'], apply: (s) => replaceOnce(s, /onValueCommit=\{\(\) => \{ liveColumnResizeRef\.current = false \}\}/, 'onValueCommit={(final) => { liveColumnResizeRef.current = false; prevColumnSizingRef.current = { ...prevColumnSizingRef.current, [colId]: final }; onColumnResize?.(colId, final) }}') },
  ],
})

// ── 單選重選同一項:不通知,浮層照樣收、焦點照樣還(field-controls.spec.md「選值控件的狀態 API 共同理由」);每一步記下通知、開著的浮層、焦點 ──
const SAME_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Button } from '@/design-system/components/Button/button'
import { Select } from '@/design-system/components/Select/select'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { CalendarDateNavigator } from '@/design-system/components/Calendar/calendar-date-navigator'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { Rating } from '@/design-system/components/Rating/rating'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { Tabs, TabsList, TabsTrigger } from '@/design-system/components/Tabs/tabs'
import { ChipGroup, Chip } from '@/design-system/components/Chip/chip'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { DataTableFilterPanel } from '@/design-system/components/DataTable/data-table-filter-panel'
const w = window as any
const OPTS = [{ value: '急件', label: '急件' }, { value: '待付款', label: '待付款' }]
const PEOPLE: any = [{ id: 'u1', name: '林怡君' }, { id: 'u2', name: '陳柏宇' }]
const VIEWS = ['看板', '清單', '時程', '日曆', '檔案', '報表', '設定']
const say = (x: any): string => x == null || x === '' ? '清空' : x instanceof Date ? x.toLocaleDateString('sv') : Array.isArray(x) ? x.map(say).join('~') : x.name ?? (x.children ? x.children.map((c: any) => c.field + ' ' + c.op + ' ' + say(c.value)).join() : String(x))
/** late:產品收到先不換上,等 __accept */
function Hold({ start, late, children }: any) {
  const [value, set] = React.useState(start)
  w.__accept = () => flushSync(() => { if (w.__late.length) set(w.__late.pop()); w.__late = [] })
  w.__put = (next: any) => flushSync(() => set(next))
  return children(value, (next: any) => { w.__sent.push(say(next)); if (late) w.__late.push(next); else set(next) })
}
const COLS: any = [
  { id: 'stage', accessorKey: 'stage', header: '狀態', meta: { type: 'select', width: 180, editable: true, options: OPTS } },
  { id: 'who', accessorKey: 'who', header: '負責人', meta: { type: 'person', width: 180, editable: true, people: PEOPLE } },
  { id: 'due', accessorKey: 'due', header: '到期日', meta: { type: 'date', width: 180, editable: true } },
]
const ROWS = [{ id: 'r1', stage: '急件', who: PEOPLE[0], due: '2026-05-04' }]
const rowId = (r: any) => r.id
const pick = (late = false) => <Hold start="急件" late={late}>{(v: any, on: any) => <Select aria-label="狀態" clearable options={OPTS} value={v} onChange={on} />}</Hold>
const sorts = (late = false) => <Hold start="新到舊" late={late}>{(v: any, on: any) => <DropdownMenu><DropdownMenuTrigger asChild><Button>排序</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuRadioGroup value={v} onValueChange={on}>{['新到舊', '舊到新'].map((k) => <DropdownMenuRadioItem key={k} value={k}>{k}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>}</Hold>
const CASES: Record<string, () => React.ReactNode> = {
  select: () => pick(), late: () => pick(true),
  menu: () => <Hold start="急件">{(v: any, on: any) => <SelectMenu options={OPTS} value={v} onValueChange={on} ariaLabel="狀態"><Button>狀態</Button></SelectMenu>}</Hold>,
  person: () => <Hold start={PEOPLE[0]}>{(v: any, on: any) => <PeoplePicker aria-label="負責人" people={PEOPLE} value={v} onChange={(next) => on(next[0] ?? null)} />}</Hold>,
  date: () => <Hold start="2026-05-04T15:30">{(v: any, on: any) => <DatePicker aria-label="到期日" value={v} onChange={on} />}</Hold>,
  confirm: () => <Hold start="2026-05-04">{(v: any, on: any) => <DatePicker aria-label="到期日" needConfirm value={v} onChange={on} />}</Hold>,
  range: () => <Hold start={['2026-05-04T09:30', '2026-05-08T18:00']}>{(v: any, on: any) => <DatePicker.Range aria-label="期間" value={v} onChange={on} />}</Hold>,
  navigator: () => <Hold start={new Date(2026, 4, 4)}>{(v: any, on: any) => <CalendarDateNavigator referenceDate={v} onReferenceDateChange={on} today={new Date(2026, 4, 20)} onMonthChange={(m) => { w.__sent.push(say(m) + ' 起') }} />}</Hold>,
  time: () => <Hold start="09:00:30">{(v: any, on: any) => <TimePicker aria-label="時間" value={v} onChange={on} />}</Hold>,
  rating: () => <Hold start={5}>{(v: any, on: any) => <Rating aria-label="評分" value={v} onChange={on} />}</Hold>,
  pages: () => <Hold start={2}>{(v: any, on: any) => <Pagination total={200} page={v} onPageChange={on} pageSize={20} />}</Hold>,
  tabs: () => <Hold start="看板">{(v: any, on: any) => <div style={{ width: 260 }}><Tabs value={v} onValueChange={on}><TabsList overflow="menu" aria-label="檢視">{VIEWS.map((k) => <TabsTrigger key={k} value={k}>{k}</TabsTrigger>)}</TabsList></Tabs></div>}</Hold>,
  chips: () => <Hold start="看板">{(v: any, on: any) => <div style={{ width: 260 }}><ChipGroup type="single" layout="menu" aria-label="檢視" value={v} onValueChange={on}>{VIEWS.map((k) => <Chip key={k} value={k}>{k}</Chip>)}</ChipGroup></div>}</Hold>,
  sorts: () => sorts(), 'late-sorts': () => sorts(true),
  'two-groups': () => <DropdownMenu><DropdownMenuTrigger asChild><Button>檢視</Button></DropdownMenuTrigger><DropdownMenuContent>{[['排序', '狀態', '排'], ['分組', '負責人', '分組']].map(([which, at, how]) => <DropdownMenuRadioGroup key={which} value={at} onValueChange={(next) => w.__sent.push(which + ' ' + next)}>{['狀態', '負責人'].map((k) => <DropdownMenuRadioItem key={k} value={k}>{'按' + k + how}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>)}</DropdownMenuContent></DropdownMenu>,
  cells: () => <DataTable columns={COLS} data={ROWS} inlineEdit getRowId={rowId} tableOptions={{ getRowId: rowId }} maxHeight="none" aria-label="租金" onCellCommit={(row, col, next) => { w.__sent.push(col + ' ' + say(next)) }} />,
  filter: () => <Hold start={{ mode: 'flat', conjunction: 'and', children: [{ id: 'c1', field: 'stage', op: 'is', value: '急件' }] }}>{(v: any, on: any) => <Popover defaultOpen><PopoverTrigger asChild><Button>篩選</Button></PopoverTrigger><PopoverContent width="hug" className="p-0"><DataTableFilterPanel columns={COLS} value={v} onChange={on} /></PopoverContent></Popover>}</Hold>,
}
function App() {
  const [id, setId] = React.useState('')
  w.__show = (next: string) => { w.__sent = []; w.__late = []; flushSync(() => setId('')); flushSync(() => setId(next)) }
  return <TooltipProvider><div data-harness-ready data-case={id} style={{ width: 720, padding: 24 }}>{CASES[id]?.()}</div></TooltipProvider>
}
createRoot(document.getElementById('root')!).render(<App />)
`
const click = (role, name, exact = true) => (page) => page.getByRole(role, { name, exact }).first().click()
/** 打開 `field`,挑 `item`:選單項、選項、日期 */
const choose = (field, item) => async (page) => { await click('combobox', field)(page); await click('option', item, false)(page) }
const fromMenu = (item, role = 'menuitem') => async (page) => { await page.locator('[aria-haspopup=menu]').last().click(); await click(role, item)(page) }
const onDay = (n) => (page) => page.getByRole('gridcell').getByRole('button', { name: new RegExp(`5月${n}日`) }).first().click()
const editCell = (id, choosing) => async (page) => { await page.locator(`[data-cell-id="r1:${id}"]`).click(); await choosing(page) }
/** 每一步 [名稱, 通知了什麼, 之後開著幾層, 動作] */
const sameRow = (id, show, what, steps) => ({
  id, group: 'same', show, what,
  run: async ({ page, d }) => {
    const got = []
    for (const [name, , , act] of steps) { await act(page); await d.settle(); got.push(await page.evaluate((n) => `${n}[${window.__sent.splice(0).join(' / ')}] 開 ${document.querySelectorAll('[role=listbox],[role=menu],[role=dialog]').length}${document.querySelector('[data-cell-id] [role=combobox]') ? ' 還在編輯' : ''}${document.activeElement === document.body ? ' 焦點掉了' : ''}`, name)) }
    return [got.join() === steps.map(([name, sent, open]) => `${name}[${sent}] 開 ${open}`).join(), got.join(',')]
  },
})
process.exitCode ||= await runSourceRows({
  name: 'same-pick', harness: SAME_HARNESS, selftest: SELFTEST, lanes: LANES, launch, viewport: { width: 900, height: 700 },
  rows: [
    sameRow('same-select', 'select', '下拉重選同一項不通知,清單照收;換別項照送', [['重選', '', 0, choose('狀態', '急件')], ['換', '待付款', 0, choose('狀態', '待付款')], ['再重選', '', 0, choose('狀態', '待付款')]]),
    sameRow('same-late', 'late', '產品還沒換上:換別項再換回來,兩下都送;換上之後重選不送', [['換', '待付款', 0, choose('狀態', '待付款')], ['換回', '急件', 0, choose('狀態', '急件')], ['換上', '', 0, (page) => page.evaluate(() => window.__accept())], ['重選', '', 0, choose('狀態', '急件')]]),
    sameRow('same-cleared', 'late', '產品還沒換上:按 × 清除、馬上重選原來那一項,兩下都送', [['清除', '清空', 0, (page) => page.getByRole('button', { name: /清除/ }).first().click()], ['重選', '急件', 0, choose('狀態', '急件')]]),
    sameRow('same-put-back', 'select', '換上之後從外面改回來(復原),再重選原來那一項不送:已經換上的不算還在路上', [['換', '待付款', 0, choose('狀態', '待付款')], ['從外面改回來', '', 0, (page) => page.evaluate(() => window.__put('急件'))], ['重選', '', 0, choose('狀態', '急件')]]),
    sameRow('same-menu', 'menu', '按鈕直接開的清單每次都通知(跟選單裡的單選同一類)', [['重選', '急件', 0, async (page) => { await click('button', '狀態')(page); await click('option', '急件')(page) }]]),
    sameRow('same-person', 'person', '單選人員重選同一人;換別人照送', [['重選', '', 0, choose('負責人', '林怡君')], ['換', '陳柏宇', 0, choose('負責人', '陳柏宇')]]),
    sameRow('same-date', 'date', '只選日期的欄位重選同一天,產品給的值帶了時間也算同一天、時間不洗掉;換別天照送', [['重選', '', 0, async (page) => { await click('combobox', '到期日')(page); await onDay(4)(page) }], ['換', '2026-05-06', 0, async (page) => { await click('combobox', '到期日')(page); await onDay(6)(page) }]]),
    sameRow('same-confirm', 'confirm', '要按確定的日期,同一天按確定', [['確定', '', 0, async (page) => { await click('combobox', '到期日')(page); await onDay(4)(page); await click('button', '確定')(page) }]]),
    sameRow('same-range', 'range', '期間重選同一天(兩端比畫面上那一天,帶了時間也一樣)', [['同開始日', '', 0, async (page) => { await page.locator('[data-range-end=start]').click(); await onDay(4)(page) }]]),
    sameRow('same-navigator', 'navigator', '行事曆左欄的導覽小月曆再點已選的那天,照樣交出去(前往那天,不是選值);點別天也送', [['再點', '2026-05-04', 0, onDay(4)], ['換', '2026-05-06', 0, onDay(6)]]),
    sameRow('same-navigator-month', 'navigator', '導覽小月曆:‹ › 翻到哪個月通知哪個月;點鄰月的日子、主行事曆換月而跟著翻的不通知', [['下個月', '2026-06-01 起', 0, click('button', '下一個月')], ['上個月', '2026-05-01 起', 0, click('button', '上一個月')],
      ['點鄰月', '2026-06-03', 0, (page) => page.getByRole('gridcell').getByRole('button', { name: /6月3日/ }).first().click()], ['從外面換月', '', 0, (page) => page.evaluate(() => window.__put(new Date(2026, 8, 1)))]]),
    sameRow('same-time', 'time', '不顯示秒的時間重選同一刻、按確定(產品給了秒也算同一刻)', [['確定', '', 0, async (page) => { await click('combobox', '時間')(page); await page.getByRole('option', { name: /^09/ }).first().click(); await click('button', '確定')(page) }]]),
    sameRow('same-rating', 'rating', '已經最高分再按 → 、End', [['→', '', 0, async (page) => { await page.getByRole('slider').focus(); await page.keyboard.press('ArrowRight') }], ['End', '', 0, (page) => page.keyboard.press('End')], ['←', '4', 0, (page) => page.keyboard.press('ArrowLeft')]]),
    sameRow('same-page', 'pages', '頁碼點目前這一頁', [['點這一頁', '', 0, (page) => page.locator('[aria-current=page]').click()], ['點第 3 頁', '3', 0, click('button', /3/, false)]]),
    sameRow('same-tabs', 'tabs', '分頁 ⌄ 裡重選目前這一頁', [['重選', '', 0, fromMenu('看板')], ['換', '報表', 0, fromMenu('報表')]]),
    sameRow('same-chips', 'chips', '單選標籤 ⌄ 裡重選目前這一個', [['重選', '', 0, fromMenu('看板')], ['換', '報表', 0, fromMenu('報表')]]),
    sameRow('same-sorts', 'sorts', '選單裡的單選每次都通知(再打開認不出是哪一組,寧可多送)', [['重選', '新到舊', 1, fromMenu('新到舊', 'menuitemradio')], ['換', '舊到新', 1, click('menuitemradio', '舊到新')]]),
    sameRow('same-late-sorts', 'late-sorts', '產品還沒換上:選單單選換一項、收起,再打開換回來,兩下都送', [['換', '舊到新', 0, async (page) => { await fromMenu('舊到新', 'menuitemradio')(page); await page.keyboard.press('Escape') }], ['換回', '新到舊', 0, async (page) => { await fromMenu('新到舊', 'menuitemradio')(page); await page.keyboard.press('Escape') }]]),
    sameRow('same-two-groups', 'two-groups', '產品還沒換上:同一個選單兩組單選、值同名,排序換一項、再打開換回來,兩下都送', [['排序換', '排序 負責人', 0, async (page) => { await fromMenu('按負責人排', 'menuitemradio')(page); await page.keyboard.press('Escape') }], ['排序換回', '排序 狀態', 0, async (page) => { await fromMenu('按狀態排', 'menuitemradio')(page); await page.keyboard.press('Escape') }]]),
    sameRow('same-late-cells', 'cells', '產品還沒換上:表格格子換一項(編輯器拆掉)再換回來,兩下都送', [['狀態', 'stage 待付款', 0, editCell('stage', click('option', '待付款'))], ['負責人', 'who 陳柏宇', 0, editCell('who', click('option', '陳柏宇', false))], ['到期日', 'due 2026-05-06', 0, editCell('due', onDay(6))], ['狀態換回', 'stage 急件', 0, editCell('stage', click('option', '急件'))], ['負責人換回', 'who 林怡君', 0, editCell('who', click('option', '林怡君', false))], ['到期日換回', 'due 2026-05-04', 0, editCell('due', onDay(4))]]),
    sameRow('same-cells', 'cells', '表格格子重選同一項:結束編輯,不送儲存', [['狀態', '', 0, editCell('stage', click('option', '急件'))], ['負責人', '', 0, editCell('who', click('option', '林怡君', false))], ['到期日', '', 0, editCell('due', onDay(4))], ['狀態換一項', 'stage 待付款', 0, editCell('stage', click('option', '待付款'))]]),
    sameRow('same-filter', 'filter', '篩選面板重選同一個欄位、同一個條件:已經填的值還在', [['欄位', '', 1, async (page) => { await click('combobox', '篩選欄位')(page); await click('option', '狀態')(page) }], ['條件', '', 1, async (page) => { const now = page.getByRole('combobox', { name: '篩選運算子' }), name = (await now.innerText()).trim(); await now.click(); await click('option', name)(page) }]]),
  ],
  mutants: [
    { id: 'same-sent', group: 'same', what: '重選同一項也通知(修前)', file: 'hooks/use-pick.ts', red: ['same-select', 'same-late', 'same-put-back', 'same-person', 'same-date', 'same-confirm', 'same-range', 'same-time', 'same-rating', 'same-page', 'same-tabs', 'same-chips', 'same-cells', 'same-filter'], apply: (s) => replaceOnce(s, /if \(picked === /, 'if (false && picked === ') },
    { id: 'same-late-lost', group: 'same', what: '只跟畫面上的比 → 換回來的那一下被吃掉', file: 'hooks/use-pick.ts', red: ['same-late', 'same-cleared', 'same-late-cells'], apply: (s) => replaceOnce(s, / && picked === memory\[memory\.length - 1\]\) return/, ') return') },
    { id: 'same-late-kept', group: 'same', what: '產品換上了還當成在路上', file: 'hooks/use-pick.ts', red: ['same-put-back'], apply: (s) => replaceOnce(s, / {4}memory\.splice\(.*\n/, '') },
    { id: 'same-judged-twice', group: 'same', what: '單選人員判過了、下拉又判一次,不知道剛送出過 → 表格人員格換回來那一下被吃掉', file: 'hooks/use-pick.ts', red: ['same-late-cells'], apply: (s) => replaceOnce(s, /return outer \? send : pick/, 'return pick') },
    { id: 'same-by-reference', group: 'same', what: '不用鍵比(寫法不同、陣列換一份就當成變了)', file: 'hooks/use-pick.ts', red: ['same-date', 'same-range', 'same-time'], apply: (s) => replaceOnce(s, /  const \[pick\] = /, '  keyOf = (v) => v\n  const [pick] = ') },
    { id: 'same-list-judged', group: 'same', what: '清單自己只跟畫面上的比:直接用時不通知;下拉裡則不知道剛送出過、剛清除過,把換回來那一下吃掉', file: 'components/SelectMenu/select-menu.tsx', red: ['same-menu', 'same-late', 'same-cleared', 'same-late-cells'], apply: (s) => replaceOnce(s, /        onValueChange\?\.\(optionValue\)/, '        if (optionValue !== value) onValueChange?.(optionValue)') },
    { id: 'same-menu-judged', group: 'same', what: '選單的單選只跟畫面上的比 → 產品還沒換上時,換回來的那一下被吃掉', file: 'components/DropdownMenu/dropdown-menu.tsx', red: ['same-sorts', 'same-late-sorts', 'same-two-groups'], apply: (s) => replaceOnce(s, /const DropdownMenuRadioGroup = DropdownMenuPrimitive\.RadioGroup\n/, 'const DropdownMenuRadioGroup = React.forwardRef((props: any, ref: any) => <DropdownMenuPrimitive.RadioGroup ref={ref} {...props} onValueChange={(next: string) => next !== props.value && props.onValueChange?.(next)} />)\n') },
    { id: 'same-forgot', group: 'same', what: '剛送出的記在控件自己身上,選完拆掉就忘了', file: 'hooks/use-pick.ts', red: ['same-late-cells'], apply: (s) => replaceOnce(s, /\(!outer && given\) \|\| pick\.memory/, 'pick.memory') },
    { id: 'same-by-moment', group: 'same', what: '只選日期的也比那一刻(產品給的值帶時間就當成變了,時間被洗掉)', file: 'components/DatePicker/date-picker.tsx', red: ['same-date', 'same-range'], apply: (s) => replaceOnce(s, /!showTime \? 10 : /, '') },
    { id: 'same-navigator-judged', group: 'same', what: '導覽小月曆再點已選的那天不送', file: 'components/Calendar/calendar-date-navigator.tsx', red: ['same-navigator'], apply: (s) => replaceOnce(s, /onReferenceDateChange\(selectedDate \?\? triggerDate\)/, 'selectedDate && onReferenceDateChange(selectedDate)') },
    { id: 'same-navigator-turned', group: 'same', what: '導覽小月曆翻月不通知', file: 'components/Calendar/calendar-date-navigator.tsx', red: ['same-navigator-month'], apply: (s) => replaceOnce(s, / {8}onMonthChange\?\.\(shown\)\n/, '') },
    { id: 'same-all', group: 'same', what: '一律不通知', file: 'hooks/use-pick.ts', red: ['same-select', 'same-late', 'same-put-back', 'same-cleared', 'same-person', 'same-date', 'same-rating', 'same-page', 'same-tabs', 'same-chips', 'same-late-cells', 'same-cells'], apply: (s) => replaceOnce(s, / {6}send\?\.\(next\)/, '') },
  ],
})
