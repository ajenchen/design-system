#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「整塊藏起再打開(React `Activity`、重新載入時換成載入中)仍然沒有反白,清單停在原處,也不多回報一次;藏著時外面給了新的值就照那個值」
 * @gate-contract
 *   保證: 產品把整塊內容放在 React 19 的 `Activity` 裡藏起再打開,指令清單與下拉選單停的地方都還在:捲到哪、反白是哪一項、有沒有被清掉反白。
 *        React 再打開時會把每一支 effect 重跑一次,「掛上時捲到起點」「換了值就重設」這類只該做一次的不能跟著重做。
 *        整塊重新載入(`Suspense` 換成載入中再換回來)只重跑 layout effect,一樣不能重做。
 *        每種停法一列,`Activity`(包在 transition 裡、點一下就打開)、嚴格模式的 `Activity`(掛上時 effect 就先多跑一次)、重新載入各量一趟;再打開之後每一格畫面都要在原處,不能先跳一下再回來;每一趟的起點要一樣。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 把每一處改回修前,必須剛好紅它的那幾列。
 *   綠: 現行原始碼每一列都符合。動了手卻沒有變化、量不到 = 儀器失效,不得讀成通過。
 *   註: 2026-12-28 其他元件的 22 列與 25 道弄壞拆到 hidden-return-views-invariant.mjs(單支 180 秒放不下);列、弄壞、判定一字沒改,共用的量法住 scripts/lib/hidden-return-rows.mjs。
 *
 * 用法: node scripts/gates/browser/hidden-return-invariant.mjs [--root=<dir>] [--selftest [--lanes=<n>]](不需要 storybook 建置,只需要 Chromium)
 */
import { InstrumentError } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { hiddenReturn, scrollTo, swap, TOP } from '../../lib/hidden-return-rows.mjs'

const IMPORTS = `
import { Command, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { Select } from '@/design-system/components/Select/select'
`
const CASES = `
const projects = (n: number) => many(n, (i) => <CommandItem key={i} value={'專案 ' + (i + 1)}>{'專案 ' + (i + 1)}</CommandItem>)
/** 第 28 項停用:滑到它會清掉反白 */
const cleared = (props: any) => <div style={{ width: 300 }}><Command {...props}><CommandInput placeholder="搜尋專案" /><CommandList>{many(60, (i) => <CommandItem key={i} disabled={i === 27} value={'專案 ' + (i + 1)}>{'專案 ' + (i + 1)}</CommandItem>)}</CommandList></Command></div>
/** 由外面管值;__told = 清單回報過哪些 */
const clearedHeld = () => { w.__told = []; return <Held first="專案 30">{(value: any, set: any) => cleared({ value, onValueChange: (next: string) => { w.__told.push(next); set(next) } })}</Held> }
const commands = () => <Held first="專案 30">{(value: any, set: any) => <div style={{ width: 300 }}><Command value={value} onValueChange={set}><CommandInput placeholder="搜尋專案" /><CommandList>{projects(60)}</CommandList></Command></div>}</Held>
const shrinking = () => <Held first={260}>{(height: number) => <div style={{ width: 300 }}><Command defaultValue="專案 30"><CommandInput placeholder="搜尋專案" /><CommandList maxHeight={height}>{projects(60)}</CommandList></Command></div>}</Held>
const picking = (count: number, at: number, maxHeight?: number) => () => <Select aria-label="專案" defaultOpen value={'p' + at} onChange={nothing} maxHeight={maxHeight} options={many(count, (i) => ({ value: 'p' + (i + 1), label: '專案 ' + (i + 1) }))} />
const CASES: Record<string, () => React.ReactNode> = {
  command: commands, 'command-moved': commands,
  'command-shorter': shrinking, 'command-shrink': shrinking,
  select: picking(60, 40), 'select-drag': picking(60, 40), 'select-half': picking(60, 40), 'select-fraction': picking(300, 290, 220.45),
  'command-late': () => <Held first={0}>{(n: number) => <div style={{ width: 300 }}><Command defaultValue="專案 30"><CommandInput placeholder="搜尋專案" /><CommandList>{projects(n)}</CommandList></Command></div>}</Held>,
  'command-cleared': () => cleared({ defaultValue: '專案 30' }),
  'command-cleared-held': clearedHeld, 'command-cleared-moved': clearedHeld,
}
`

/** 浮層裡的清單(畫在 [data-case] 外面) */
const LIST = `document.querySelector('[cmdk-list]').closest('[data-radix-scroll-area-viewport]')`
/** 反白的那一項整列都在清單露出來的範圍裡 */
const ACTIVE_SEEN = `(() => { const row = document.querySelector('[cmdk-item][data-selected="true"]'); if (!row) return '還沒有選項'; const at = row.getBoundingClientRect(), port = row.closest('[data-radix-scroll-area-viewport]').getBoundingClientRect(); return at.top >= port.top - 1 && at.bottom <= port.bottom + 1 })()`
/** 清單捲到哪、反白是哪一項 */
const TOP_AND_ACTIVE = `${TOP} + ',' + (document.querySelector('[cmdk-item][data-selected="true"]')?.textContent ?? '沒有反白')`
/** 指標先到可選的那一項再到停用項 → 反白清掉;移開之後捲走。一次動兩件事(反白、捲動),所以這幾列都寫明答案:只比「藏起前後一樣」,反白在移開時就自己回來也讀成對 */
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
const CELLS = [
  { id: 'command', what: '指令清單捲到哪', read: TOP, act: scrollTo(300), moved: true },
  { id: 'command-moved', group: 'command', what: '藏著的時候反白換成別項,打開就看得到那一項', want: 'true', read: ACTIVE_SEEN, act: scrollTo(100), hidden: (page) => page.evaluate(() => window.__pick('專案 55')) },
  { id: 'command-late', group: 'command', what: '選項還沒來就藏起,藏著時才到,打開看得到反白的那一項', want: 'true', read: ACTIVE_SEEN, hidden: (page) => page.evaluate(() => window.__pick(60)) },
  { id: 'command-shorter', group: 'command', what: '藏著的時候清單變矮,打開看得到反白的那一項', want: 'true', read: ACTIVE_SEEN, hidden: (page) => page.evaluate(() => window.__pick(120)) },
  { id: 'command-shrink', group: 'command', what: '開著時清單每格矮半個 px 慢慢縮,反白的那一項一直看得到,藏起再打開也是', want: 'true', read: ACTIVE_SEEN, act: shrinkSlowly },
  { id: 'select', motion: 'no-preference', times: 2, what: '下拉選單捲到哪(打開時有放大的進場動畫),連藏兩次', read: `Math.round(${LIST}.scrollTop)`, act: (page) => page.evaluate(`${LIST}.scrollTop = 300`), moved: true },
  { id: 'select-drag', group: 'select', what: '下拉選單開著時視窗拖矮(手機鍵盤升起也是),停下後反白的那一項整列看得到,藏起再打開也是', want: 'true,true', read: `(window.__stopped ?? true) + ',' + ${ACTIVE_SEEN}`, act: dragShorter },
  { id: 'select-half', group: 'select', motion: 'no-preference', what: '下拉選單捲到反白那一項只露出一半', read: `Math.round(${LIST}.scrollTop)`, act: (page) => page.evaluate(`${LIST}.scrollTop = 961`), moved: true },
  { id: 'select-fraction', group: 'select', motion: 'no-preference', times: 2, what: '下拉選單的高帶小數、反白在很遠的地方,連藏兩次', read: `Math.round(${LIST}.scrollTop)`, act: (page) => page.evaluate(`${LIST}.scrollTop = 500`), moved: true },
  { id: 'command-cleared', group: 'command', what: '指令清單滑到停用項清掉反白、再捲走:停在原處,反白沒有自己回來', want: '300,沒有反白', read: TOP_AND_ACTIVE, act: clearThenScroll },
  { id: 'command-cleared-held', group: 'command', what: '指令清單由外面管值,清掉反白,藏著時按過鍵:反白沒有自己回來,也不多回報', want: '300,沒有反白,回報過 專案 29、', read: `${TOP_AND_ACTIVE} + ',回報過 ' + window.__told.join('、')`, act: clearThenScroll, hidden: (page) => page.keyboard.press('Shift') },
  { id: 'command-cleared-moved', group: 'command', what: '清掉反白後藏起,藏著時外面給了新的值,打開就看得到那一項', want: 'true,專案 55', read: `${ACTIVE_SEEN} + ',' + document.querySelector('[cmdk-item][data-selected="true"]')?.textContent`, act: clearThenScroll, hidden: (page) => page.evaluate(() => window.__pick('專案 55')) },
]

const MUTANTS = [
  ['command', 'command', 'cmdk 再捲到反白那一項,不放回來(修前)', 'components/Command/command.tsx', swap(/list\.putBack\(\)/)],
  ['command-stale-place', 'command', '放回來之後不重記反白在哪,又被捲回去', 'components/Command/command.tsx', swap(/(behavior: 'instant' \}\)); last = kept; follow\(\)/, '$1')],
  ['command-strict', 'command', '第一格之前收掉就忘了,嚴格模式打開時多跑一次又捲走', 'components/Command/command.tsx', swap(/let last = kept,/, 'let last: typeof kept = undefined,')],
  ['command-moved', 'command-moved', '不看反白是不是還是同一項就放回去', 'components/Command/command.tsx', swap(/now\?\.value === kept\.value/, 'now')],
  ['command-shorter', 'command-shorter', '擺回去之後不看清單變矮了', 'components/Command/command.tsx', swap(/last = kept; follow\(\)/, 'note()')],
  ['select', ['select', 'select-half', 'select-fraction'], '進場動畫縮小著時量到多少就當多少', 'components/Command/command.tsx', swap(/layoutBorderBox\(box as HTMLElement\)\.height \/ port\.height \|\| 1/, '1')],
  ['select-fraction', 'select-fraction', '用取整數的高去換算', 'components/Command/command.tsx', swap(/layoutBorderBox\(box as HTMLElement\)\.height/, 'box!.offsetHeight')],
  ['command-shrink', 'command-shrink', '差不到 1px 也重記,慢慢縮的差距累計不起來', 'components/Command/command.tsx', swap(/(isSame\(now\.room, last\.room\)\)) return/, '$1 return note()')],
  ['select-drag', 'select-drag', '自己捲的那一下也當成使用者捲的,清單又變矮就不跟了(修前)', 'components/Command/command.tsx', swap(/!\(event && now\.value === last\?\.value && isSame\(now\.top, last\.top\)\)/, 'true')],
  ['select-half', 'select-half', '差零點幾 px 就當成動過,把它整列捲進來', 'components/Command/command.tsx', swap(/Math\.abs\(a - b\) < 1/, 'a === b')],
  ['command-late', ['command', 'command-late', 'command-shorter', 'command-shrink'], '沒有記過也放回最上面', 'components/Command/command.tsx', swap(/const putBack = \(\) => \{/, "$&\n    if (!kept) { port?.scrollTo({ top: 0 }); note() }")],
  ['command-cleared', 'command-cleared', '清掉反白時交給 cmdk 空字串,重新登記時它又選回第一項(修前)', 'components/Command/command-pointer-release.ts', swap(/next \|\| NO_OPTION/, 'next')],
  ['command-cleared-leave', ['command-cleared', 'command-cleared-held'], '指標一離開清單,反白就自己回到第一項', 'components/Command/command-pointer-release.ts', swap(/moveToRef\.current\(''\)\n/, "$&    root.addEventListener('pointerleave', () => dispatchRelayedKey(root, 'Home'), { once: true })\n")],
  ['command-cleared-key', 'command-cleared-held', '按任何一鍵都算數,藏著時按過鍵就把第一項補回來', 'components/Command/command-pointer-release.ts', swap(/const releasedRef = React\.useRef\(false\)/, "$&\n  React.useEffect(() => { window.addEventListener('keydown', () => { releasedRef.current = false }) }, [])")],
  ['command-cleared-told', ['command-cleared-held', 'command-cleared-moved'], '外面管值的照樣傳空字串進去,cmdk 自己選的第一項蓋掉外面的值(修前)', 'components/Command/command-pointer-release.ts', swap(/value === '' && releasedRef\.current \? NO_OPTION : value/, 'value')],
]

const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
process.exitCode = await runSourceRows(hiddenReturn({ name: 'hidden-return', imports: IMPORTS, cases: CASES, cells: CELLS, mutants: MUTANTS, selftest: process.argv.includes('--selftest'), launch }))
