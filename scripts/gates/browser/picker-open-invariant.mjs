#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/SelectMenu/select-menu.spec.md#單選 vs 多選 「打開之後才出現的,出現時反白補放到它、捲到看得見」
 * @implements packages/design-system/src/components/Field/field-controls.spec.md#選值控件的狀態 API 共同理由(Dim 26) 「用滑鼠、鍵盤或打字打開都通知一次,收起也一次;沒有真的開關就不通知」
 * @implements packages/design-system/src/components/Combobox/combobox.spec.md#欄位內搜尋框的寬度 「欄位內搜尋框的最小寬 = **打的字的寬 + 插入點**,空的時候只剩插入點」
 * @implements packages/design-system/src/components/TimePicker/time-picker.spec.md#Spacing + 結構(2026-04-21 canonical,2026-04-21 window width 修正) 「**連點只算一下**」
 * @gate-contract
 *   保證: 有浮層的欄位打開之後的樣子與通知。
 *        單選清單已選的那一項打開之後才出現(late-*:選項晚到、先到一部分、打開才重抓、值晚到):Enter / 空白 / Tab 都不改值、那一列看得見;使用者搬過反白、滑過選項、打過字就照他的。
 *        有浮層的欄位的開關通知(told-*:Select、Combobox、PeoplePicker、DatePicker、TimePicker):點、Enter、空白、↓、打字打開各恰一次「開」,Esc、選完、清除 × 收起各恰一次「關」,關著再按 Esc 不通知;日期、時間欄放在對話框裡,關著按 Esc 關的是對話框(told-*-dialog)。
 *        時間清單連點一格(time-twice):第一下選中的那一格捲到中間,第二下落在別格上也不改選。
 *        Combobox 換行又在欄位內搜尋(wrap-caret):標籤剛好佔滿最後一列時,點進去看得到插入點(染紅後數像素),欄位高與不可搜尋時相同(不多一列)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *        量字的那一列(wrap-caret 標籤佔滿一列)靠中文字寬把版面撐成要量的樣子,先確認中文由真的中文字型畫(probeCjkFont);不成立 = 儀器失效。
 *   註: 2026-12-27 從 control-value-invariant.mjs 拆出來(那一支在 CI 跑到 180 秒的單支上限)。
 *
 * 用法:
 *   node scripts/gates/browser/picker-open-invariant.mjs                判定(現行原始碼;不需要 storybook 建置,只需要 Chromium)
 *   node scripts/gates/browser/picker-open-invariant.mjs --selftest [--lanes=<n>]  對照組(全部單一根因突變;同時開幾個瀏覽器)
 *   node scripts/gates/browser/picker-open-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 */
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** 每個突變彼此獨立,分給幾個瀏覽器同時做(預設照核心數、最多 4);印的順序與判定跟一件一件跑時相同 */
const LANES = lanesFromArgs()
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
/** 中文字變窄就不換行、標籤不滿一列,要量的情況根本沒出現:先確認字型,不成立不得讀成通過 */
const needCjkFont = async (page) => { const font = await probeCjkFont(page); if (!font.ok) throw new InstrumentError(describeCjkFont(font)) }

// ── 下拉清單:已選的那一項晚到、開關通知 ──
const MENU_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
const w = window as any
const root = createRoot(document.getElementById('root')!)
const ALL = Array.from({ length: 60 }, (_, i) => ({ value: 'v' + (i + 1), label: 'Item ' + (i + 1) }))
const people = (list: any[]) => list.map((o) => ({ id: o.value, name: o.label }))
const told = (open: boolean) => { w.__told[w.__told.length - 1].push(open) }
/** 選項由頁面端 w.__options(幾筆) 放進來;打開時才去抓(refetch)= onOpenChange(true) 清空、由 __options 放回來 */
const Late = ({ start = 0, value = 'v3', late = false, refetch = false, Kind = Select, ...props }: any) => {
  const [count, setCount] = React.useState(start), [now, setNow] = React.useState(late ? null : value)
  w.__options = (n: number) => flushSync(() => { setCount(n); if (late) setNow(value) })
  const options = ALL.slice(0, count)
  const set = (next: any) => setNow(Array.isArray(next) ? next[0].id : next)
  const own = Kind === PeoplePicker ? { people: people(options), value: now && { id: now, name: 'Item 3' } } : { options, value: now }
  return <><div data-now={now ?? ''} /><Kind aria-label="品項" optionsLoading={count === 0} onChange={set} onOpenChange={refetch ? (open: boolean) => { if (open) setCount(0) } : undefined} {...own} {...props} /></>
}
const DateField = () => <DatePicker aria-label="到貨日" value="2026-12-20" onChange={() => {}} onOpenChange={told} />
const TimeField = () => <TimePicker aria-label="到貨時間" value="10:30" onChange={() => {}} onOpenChange={told} />
const TimeTwice = () => { const [now, setNow] = React.useState('10:30'); return <><div data-now={now} /><TimePicker aria-label="到貨時間" value={now} onChange={(next: any) => setNow(next)} /></> }
const InDialog = ({ children }: any) => <Dialog defaultOpen><DialogContent><DialogHeader><DialogTitle>修改出貨單</DialogTitle></DialogHeader><DialogBody>{children}</DialogBody></DialogContent></Dialog>
const CASES: Record<string, () => any> = {
  'time-twice': () => <TimeTwice />,
  'told-date': () => <DateField />, 'told-time': () => <TimeField />, 'told-date-dialog': () => <InDialog><DateField /></InDialog>, 'told-time-dialog': () => <InDialog><TimeField /></InDialog>,
  all: () => <Late />, part: () => <Late start={2} />, 'part-search': () => <Late start={2} searchable />, refetch: () => <Late start={5} refetch searchable />, value: () => <Late start={0} late />,
  person: () => <Late Kind={PeoplePicker} />, far: () => <Late value="v40" virtualScroll />,
  'told-select': () => <Select aria-label="品項" options={ALL.slice(0, 5)} defaultValue="v3" clearable onOpenChange={told} />,
  'told-select-search': () => <Select aria-label="品項" options={ALL.slice(0, 5)} defaultValue="v3" clearable searchable onOpenChange={told} />,
  'told-combobox': () => <Combobox aria-label="品項" options={ALL.slice(0, 5)} value={['v3']} onChange={() => {}} searchable onOpenChange={told} />,
  'told-person': () => <PeoplePicker aria-label="品項" people={people(ALL.slice(0, 5))} value={{ id: 'v3', name: 'Item 3' }} onChange={() => {}} onOpenChange={told} />,
}
const LONG = ['產品路線圖與季度規劃與排程', '設計系統元件與規格與範例頁'].map((label, i) => ({ value: 'w' + i, label }))
for (const size of ['sm', 'md', 'lg'] as const) for (const count of [1, 2]) for (const search of [true, false]) CASES[['caret', size, count, search ? 'search' : 'plain'].join('-')] = () =>
  <Combobox aria-label="專案" width={150} wrap size={size} options={LONG} value={LONG.slice(0, count).map((o) => o.value)} onChange={() => {}} searchable={search} {...(search ? { searchIn: 'trigger' } : {})} />
let n = 0
w.__told = []
w.__show = (id: string) => { w.__told.push([]); flushSync(() => root.render(<TooltipProvider key={n++}><div data-case={id} style={{ width: 320, padding: 16 }}>{CASES[id]()}</div></TooltipProvider>)) }
root.render(<p data-harness-ready="">ready</p>)
`
const FIELD = '[data-case] [role="combobox"]'
const isOpen = (page, want) => page.waitForFunction((open) => !!document.querySelector('[role="dialog"]') === open, want, { timeout: 5000 }).catch(() => { throw new InstrumentError(`浮層${want ? '沒有打開' : '沒有收起'}`) })
/** 打開 → 照 steps 做(數字 = 放進幾筆選項,'滑過' = 指標移到第 2 列,'打「…」' = 打字,其餘 = 按鍵)→ 讀反白與值 */
const lateRow = (id, show, steps, want, what) => ({ id: `late-${id}`, group: 'late-selected', show, what, run: async ({ page, d }) => {
  if (steps[0] === '鍵盤') { await page.focus(FIELD); await d.press('ArrowDown') } else await d.click(FIELD)
  await isOpen(page, true)
  const mark = () => page.evaluate(() => {
    const list = document.querySelector('[cmdk-list]'), row = document.querySelector('[cmdk-item][data-selected="true"]')
    if (!row) return '沒有反白'
    let box = list; while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    const at = row.getBoundingClientRect(), area = (box && box.closest('[cmdk-root]') ? box : list).getBoundingClientRect()
    return `${row.getAttribute('data-value')}${at.top >= area.top - 1 && at.bottom <= area.bottom + 1 ? '' : '(捲不到)'}${document.activeElement?.getAttribute('aria-activedescendant') === row.id ? '' : '(讀屏沒指到)'}`
  })
  let at = ''
  for (const step of steps.slice(1)) {
    if (typeof step === 'number') { await page.evaluate((n) => window.__options(n), step); await d.settle(); at = await mark() }
    else if (step === '滑過') { const box = await page.locator('[cmdk-item]').nth(1).boundingBox(); await page.mouse.move(box.x + 30, box.y + 10); await page.mouse.move(box.x + 40, box.y + 12); await d.settle() }
    else if (step === '滾輪') await page.dispatchEvent('[cmdk-list]', 'wheel', { deltaY: 40 }) // 不移指標:滑到列上會換反白,那是另一列在量的
    else if (step.startsWith('打')) await d.type(step.slice(1))
    else await d.press(step)
  }
  const got = `反白 ${at};值 ${await page.getAttribute('[data-now]', 'data-now')}`
  return [got === `反白 ${want[0]};值 ${want[1]}`, got]
} })
const toldRow = (id, ways, extra, what) => ({ id, group: 'open-told', show: id, what, run: async ({ page, d }) => {
  const names = []
  await page.evaluate(() => { window.__told = [] })
  const start = async (name) => { names.push(name === ' ' ? '空白' : name); await page.evaluate((show) => window.__show(show), id) }
  const openBy = async (way) => { if (way === '點') await page.click(FIELD); else { await page.focus(FIELD); await page.keyboard.press(way) } await isOpen(page, true) }
  for (const way of ways) { await start(way); await openBy(way); await page.keyboard.press('Escape'); await isOpen(page, false); await page.focus(FIELD); await page.keyboard.press('Escape') } // 收起後焦點晚一點才回欄位:先放回去,第二下 Esc 才真的按在欄位上
  for (const [name, selector] of extra) { await start(name); await openBy('ArrowDown'); await page.click(selector); await isOpen(page, false); await page.focus(FIELD); await page.keyboard.press('Escape') }
  await d.settle()
  const told = await page.evaluate(() => window.__told.map((one) => one.map((open) => (open ? '開' : '關')).join('')))
  const wrong = told.flatMap((one, i) => (one === '開關' ? [] : [`${names[i]}「${one || '沒通知'}」`]))
  return [told.length === names.length && wrong.length === 0, wrong.length ? wrong.join('、') : `${names.length} 種各恰一次開、一次關`]
} })
/** 放在對話框裡、浮層關著:Esc 不是欄位的,關的是對話框,欄位也不通知(這一下由對話框認領,lib/overlay-escape.ts;修前也對,所以是對照列) */
const toldInDialogRow = (id, what) => ({ id, group: 'open-told', show: id, control: true, what, run: async ({ page }) => {
  await page.evaluate((show) => { window.__told = []; window.__show(show) }, id)
  await page.focus('[role="dialog"] [role="combobox"]')
  await page.keyboard.press('Escape')
  const closed = await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 5000 }).then(() => true, () => false)
  const told = await page.evaluate(() => window.__told.flat().map((open) => (open ? '開' : '關')).join(''))
  return [closed && !told, `對話框${closed ? '關了' : '還開著'}、欄位${told ? `通知「${told}」` : '沒有通知'}`]
} })
/** 換行 × 欄位內搜尋 × 標籤佔滿一列:插入點染紅、不讓它閃(caret-animation: manual),數畫出來幾個點 */
const caretRow = { id: 'wrap-caret', group: 'wrap-caret', show: 'caret-md-1-search', what: '標籤佔滿最後一列,點進欄位內搜尋框看得到插入點,也不多一列', run: async ({ page, d }) => {
  await needCjkFont(page)
  await page.addStyleTag({ content: 'input { caret-color: #f00 !important; caret-animation: manual !important }' })
  const wrong = [], heights = []
  for (const size of ['sm', 'md', 'lg']) for (const count of [1, 2]) {
    const height = []
    for (const way of ['plain', 'search']) { await page.evaluate((id) => window.__show(id), `caret-${size}-${count}-${way}`); await d.settle(); height.push((await page.locator(FIELD).boundingBox()).height) }
    await page.focus(`${FIELD} input[aria-autocomplete]`)
    const clip = await page.locator(FIELD).boundingBox()
    await d.settle()
    const shot = (await page.screenshot({ clip, caret: 'initial' })).toString('base64')
    const dots = await page.evaluate(async (data) => {
      const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let red = 0; for (let k = 0; k < px.length; k += 4) if (px[k] > 200 && px[k + 1] < 80 && px[k + 2] < 80) red += 1
      return red
    }, shot)
    heights.push(height[1])
    if (!dots) wrong.push(`${size} ${count} 個標籤:看不到插入點`)
    if (height[0] !== height[1]) wrong.push(`${size} ${count} 個標籤:高 ${height[1]},不可搜尋時 ${height[0]}`)
  }
  return [heights.length === 6 && wrong.length === 0, wrong.length ? wrong.join('、') : `6 種都看得到,高 ${heights.join('/')}`]
} }
/** 連點「時」清單裡的 08:第二下的連點次數照瀏覽器給 2;落在別格上才算造出情境 */
const timeTwiceRow = { id: 'time-twice', group: 'time-twice', show: 'time-twice', what: '時間清單連點 08 → 就是 08,不會選到捲過來的那一格', run: async ({ page, d }) => {
  await page.click(FIELD)
  await d.settle()
  const at = await page.locator('[role="listbox"] >> nth=0 >> [role="option"]').filter({ hasText: /^08$/ }).boundingBox()
  const point = [at.x + at.width / 2, at.y + at.height / 2]
  await page.mouse.click(...point)
  await d.settle()
  const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, point)
  if (under === '08') throw new InstrumentError('第一下之後滑鼠底下還是 08,清單沒有捲,情境沒造出來')
  await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 })
  await d.settle()
  const now = await page.getAttribute('[data-now]', 'data-now')
  return [now === '08:30', `第二下落在 ${under},值 ${now}(要 08:30)`]
} }
const KEEPS = ['v3', 'v3']
process.exitCode = await runSourceRows({
  name: 'menu-open', harness: MENU_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    lateRow('enter', 'all', ['點', 5, 'Enter'], KEEPS, '選項全部晚到,按 Enter:值不變'),
    lateRow('space', 'all', ['點', 5, ' '], KEEPS, '同上,按空白鍵'),
    lateRow('tab', 'part', ['點', 5, 'Tab'], KEEPS, '先到一部分、已選的那一項後到,按 Tab:值不變'),
    lateRow('refetch', 'refetch', ['鍵盤', 5, 'Enter'], KEEPS, '用鍵盤打開 → 收到通知才重抓 → 選項回來 → Enter:值不變'),
    lateRow('value', 'value', ['點', 5, 'Enter'], KEEPS, '值跟選項一起晚到'),
    lateRow('person', 'person', ['點', 5, 'Enter'], ['Item 3', 'v3'], '單選人員(選項的值是名字),名單晚到'),
    lateRow('far', 'far', ['點', 60, 'Enter'], ['v40', 'v40'], '只畫看得到的長清單:已選的在後面,晚到也捲到看得見'),
    lateRow('emptied', 'part', ['點', 'ArrowDown', 0, 5, 'Enter'], KEEPS, '搬過反白、清單又清空重來:反白放回已選的那一項'),
    lateRow('key-on-empty', 'all', ['點', 'ArrowDown', 2, 5, 'Enter'], KEEPS, '清單還空著時按的方向鍵不算搬過'),
    lateRow('moved', 'part', ['點', 'ArrowDown', 5, 'Enter'], ['v2', 'v2'], '使用者用方向鍵搬到別列:不搶,照他的選'),
    lateRow('hover', 'part', ['點', '滑過', 5, 'Enter'], ['v2', 'v2'], '指標滑到別列:不搶'),
    lateRow('typed', 'part-search', ['點', '打Item', '滾輪', 0, 5, 'Enter'], ['v1', 'v1'], '打過字、捲過清單、結果清空重來:照「第一個符合項」'),
    toldRow('told-select', ['點', 'Enter', ' ', 'ArrowDown'], [['選完', '[cmdk-item] >> nth=0'], ['清除 ×', '[data-field-clear]']], 'Select 的開關通知'),
    toldRow('told-select-search', ['點', 'Enter', ' ', 'ArrowDown', 'a'], [['選完', '[cmdk-item] >> nth=0'], ['清除 ×', '[data-field-clear]']], 'Select 可搜尋的開關通知'),
    toldRow('told-combobox', ['點', 'Enter', ' ', 'ArrowDown', 'a'], [], 'Combobox 的開關通知'),
    toldRow('told-person', ['點', 'Enter', ' ', 'ArrowDown', 'a'], [['選完', '[cmdk-item] >> nth=0']], 'PeoplePicker 的開關通知'),
    toldRow('told-date', ['點', 'Enter', ' ', 'ArrowDown'], [], 'DatePicker 的開關通知'),
    toldRow('told-time', ['點', 'Enter', ' ', 'ArrowDown'], [], 'TimePicker 的開關通知'),
    toldInDialogRow('told-date-dialog', '對話框裡的 DatePicker 關著按 Esc → 關對話框、欄位不通知'),
    toldInDialogRow('told-time-dialog', '對話框裡的 TimePicker 關著按 Esc → 關對話框、欄位不通知'),
    caretRow, timeTwiceRow,
  ],
  mutants: [
    { id: 'time-twice-reselects', group: 'time-twice', what: '連點的第二下照樣選(修前:選到捲過來的那一格)', file: 'components/TimePicker/time-columns.tsx', red: ['time-twice'],
      apply: (s) => replaceOnce(s, /if \(!isStrayRepeat\(e\.nativeEvent, e\.currentTarget\)\) onSelect\(v\)/, 'onSelect(v)') },
    { id: 'late-selected-ignored', group: 'late-selected', what: '已選的那一項晚到時反白留在第一項(修前)', file: 'components/SelectMenu/select-menu.tsx', red: ['late-enter', 'late-space', 'late-tab', 'late-refetch', 'late-value', 'late-person', 'late-far', 'late-emptied', 'late-key-on-empty'],
      apply: (s) => replaceOnce(s, /value=\{lateSelected\.value\}/, '') },
    { id: 'late-over-moved', group: 'late-selected', what: '使用者搬過反白照樣補放', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-moved', 'late-hover'],
      apply: (s) => replaceOnce(s, /!\(moved && getActiveOption\(commandRef\.current\)\)/, 'true') },
    { id: 'late-hover-unseen', group: 'late-selected', what: '滑過選項不算搬過', file: 'components/SelectMenu/select-menu.tsx', red: ['late-hover'],
      apply: (s) => replaceOnce(s, /onPointerMoveCapture=\{lateSelected\.onPointerMoveCapture\}/, '') },
    { id: 'late-over-typed', group: 'late-selected', what: '打過字照樣補放,蓋掉第一個符合項', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-typed'],
      apply: (s) => replaceOnce(s, /was\.selected === undefined && !typed/, 'was.selected === undefined') },
    { id: 'late-moved-outlives-list', group: 'late-selected', what: '清單清空重來了,還記著之前搬過', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-emptied'],
      apply: (s) => replaceOnce(s, /moved && getActiveOption\(commandRef\.current\)/, 'moved') },
    { id: 'late-empty-key-counts', group: 'late-selected', what: '清單空著時按的方向鍵也算搬過', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-key-on-empty'],
      apply: (s) => replaceOnce(s, /if \(moves && getActiveOption\(e\.currentTarget\)\)/, 'if (moves)') },
    { id: 'late-not-scrolled', group: 'late-selected', what: '反白放到了,沒有捲到', file: 'components/SelectMenu/select-menu-keyboard.ts', red: ['late-far'],
      apply: (s) => replaceOnce(s, /    pending\.current = undefined\n    active\.scrollIntoView\(\{ block: 'nearest' \}\)/, '    pending.current = undefined') },
    ...[['Select/select.tsx', 'select', ['told-select', 'told-select-search', 'told-person']], ['Combobox/combobox.tsx', 'combobox', ['told-combobox']]].flatMap(([file, id, red]) => [
      { id: `${id}-keys-untold`, group: 'open-told', what: `${id}:鍵盤與打字打開沒有通知(修前)`, file: `components/${file}`, red,
        apply: (s) => replaceOnce(replaceOnce(s, /const \[open, , setOpen\] = useControllable<boolean>\(\{ defaultValue: defaultOpen, onChange: onOpenChange \}\)/, 'const [open, setOpen] = React.useState(defaultOpen)'), /onOpenChange=\{setOpen\}/, 'onOpenChange={(o) => { setOpen(o); onOpenChange?.(o) }}') },
      { id: `${id}-told-again`, group: 'open-told', what: `${id}:關著再按 Esc 又通知一次「關」`, file: `components/${file}`, red,
        apply: (s) => replaceOnce(s, /const \[open, , setOpen\] = useControllable<boolean>/, 'const [open, setOpen] = useControllable<boolean>') },
    ]),
    ...['date', 'time'].map((id) => ({ id: `${id}-told-again`, group: 'open-told', what: `${id}:關著按 Esc 又通知一次「關」(修前)`, file: `components/${id === 'date' ? 'DatePicker/date' : 'TimePicker/time'}-picker.tsx`, red: [`told-${id}`],
      apply: (s) => replaceOnce(s, /const \[open, , setOpen\] = useControllable<boolean>/, 'const [open, setOpen] = useControllable<boolean>') })),
    { id: 'wrap-caret-no-room', group: 'wrap-caret', what: '空的搜尋框寬 0,插入點沒有地方畫(修前)', file: 'components/Combobox/combobox.tsx', red: ['wrap-caret'],
      apply: (s) => replaceOnce(s, /marginLeft: -tagAreaGap - 2, minWidth: 2/, 'marginLeft: -tagAreaGap, minWidth: 0') },
    { id: 'wrap-caret-own-line', group: 'wrap-caret', what: '空的搜尋框留了寬卻沒有往前疊,多出一列空白', file: 'components/Combobox/combobox.tsx', red: ['wrap-caret'],
      apply: (s) => replaceOnce(s, /marginLeft: -tagAreaGap - 2, minWidth: 2/, 'marginLeft: -tagAreaGap, minWidth: 2') },
  ],
})
