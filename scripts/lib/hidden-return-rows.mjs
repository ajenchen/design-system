/**
 * 「整塊內容藏起再打開,停的地方都還在」的共用量法。兩支閘用同一份,只差要畫的案例、列與突變:
 *   scripts/gates/browser/hidden-return-invariant.mjs        指令清單、下拉選單
 *   scripts/gates/browser/hidden-return-views-invariant.mjs  行事曆、工具列、決策卡、樹、頁籤、輪播、時間與日期、檔案檢視器
 * 呼叫端給:
 *   imports  案例要的元件(harness 的 import 幾行)
 *   cases    harness 裡宣告 `CASES`(案例 id → 畫什麼)的那一段;`w`、`many`、`nothing`、`Held` 這裡已經有
 *   cells    列(每個欄位見下面 `row` 的說明)
 *   mutants  [id, 該紅的列, 說明, 檔, 怎麼改];改法用 `swap`
 * 量不到 = 儀器失效(InstrumentError),不讀成通過。
 */
import { DEFAULT_BROWSER_LANES, lanesFromArgs } from './browser-lanes.mjs'
import { InstrumentError, REACT19_TEMPLATE, REACT_DEV_ENV, replaceOnce } from './ds-source-harness.mjs'

const harness = (imports, cases) => `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
${imports}
const w = window as any
const root = createRoot(document.getElementById('root')!)
const many = (n: number, make: (i: number) => any) => Array.from({ length: n }, (_, i) => make(i)), nothing = () => {}
const Held = ({ first, children }: any) => { const [value, setValue] = React.useState(first); w.__pick = setValue; return children(value, setValue) }
${cases}
CASES.blank = () => null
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
export const TOP = `Math.round(${BOX}.scrollTop)`
export const scrollTo = (top) => (page) => page.evaluate(`${BOX}.scrollTop = ${top}`)
const WAYS = [{ way: '藏起', by: 'activity' }, { way: '嚴格模式藏起', by: 'activity', strict: true }, { way: '藏起、點一下就打開', by: 'activity', tap: true }, { way: '重新載入', by: 'load' }]
/** 一列:讀起點 → `act`(使用者動手)→ 藏起(`hidden` = 藏著時產品做的事)→ 再打開,`read` 要跟動手後一樣(給 `want` 就要等於它;`want: 'start'` = 起點)。`moved` = 起點不是 0:一打開就先捲過的。`late` = 整塊重新掛上、一開始就藏著。`times` = 連藏幾次(每次偏一點的錯會累加)。`motion` = 不減少動態地量。`after` = 打開之後再動手,只看動手後的。`behind` = 先畫這一個案例、照它的 `act` 動過手,才輪到這一列。
 * 每次畫之前都先清成空白、等上一個收完:還開著的選單被整塊換掉時,會把焦點還到下一站,那就落在這一列的內容上;8 條線搶著領列,前一列是誰每次不一樣(2026-12-28) */
const row = ({ id, group = id, what, read, ready, act, hidden, want, ways = WAYS, late = false, moved = false, times = 1, motion, after, behind }) => ({ id, group, show: 'blank', motion, what: want ? what : `${what}:藏起再打開還在原處`, run: async ({ page, d, mutated }) => {
  const bad = [], starts = [], now = () => page.evaluate(`String(${read})`), show = async (how, what = id) => { for (const args of [['blank'], [what, how]]) { await page.evaluate((args) => window.__show(...args), args); await d.settle() } }
  if (behind) { await show({}, behind.id); await behind.act(page) }
  for (const { way, ...how } of ways) {
    await show(how)
    await ready?.(page); const start = await now(); starts.push(start)
    if (moved && start === '0') bad.push(`${way}:一開始沒有捲過去`)
    await act?.(page); if (act || ready) await d.settle() // 兩個都沒有 = 剛等過靜止、什麼都還沒動,不必再等一次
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


export const swap = (pattern, to = '') => (s) => replaceOnce(s, pattern, to)

/** 平常的兩倍:這一支多半在等畫格,8 個瀏覽器在 4 核上負載 3 到 5。讀的是「每一格畫成什麼」、不是時間,慢一點也不會讀錯 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 2)
/** `runSourceRows` 的參數。由閘自己呼叫 `runSourceRows`:它認 `--root`,最新依賴那一輪(ds-range-latest-root.mjs)看閘檔裡有沒有直接呼叫 */
export const hiddenReturn = ({ name, imports, cases, cells, mutants, selftest, launch }) => ({
  name, harness: harness(imports, cases), selftest, lanes: LANES, launch,
  resolveFrom: REACT19_TEMPLATE, reactMode: { depEnv: REACT_DEV_ENV, ownsReactMode: true }, rows: cells.map(row),
  mutants: mutants.map(([id, red, what, file, apply]) => { const reds = [red].flat(); return { id: `${id}-again`, group: cells.find((c) => c.id === reds[0]).group ?? reds[0], what, file, red: reds, apply } }),
})
