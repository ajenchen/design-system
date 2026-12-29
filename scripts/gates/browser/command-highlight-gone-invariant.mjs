#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「**反白的那一項被拿掉**(點一項它就從清單移走、別人刪了它)」
 * @implements packages/design-system/src/components/Command/command.spec.md#邊界案例 「反白停著的那一項後來才變成停用(別人先選走了、名額滿了)→ 反白留在原處,↑ / ↓ 從那裡往上、往下找」
 * @gate-contract
 *   保證: 清單裡反白的那一項被拿掉之後,反白與清單停在哪。
 *        鍵盤 → 反白第一項、看得到;滑鼠不動連點、手指連點 → 清單停在原處,反白接到補上來的那一項(停用項跳過);整批換掉(包含 key 寫編號的)、清空再回來照樣回到最上面;反白在別項的不動;滑到停用項清掉的反白,清單捲動、原來那一項被拿掉都不會自己回來。
 *        反白的那一項變成停用 → 反白留在原處,一次走一項的鍵從那裡往上、往下找;頭尾鍵照舊,不落在停用項上。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上造單一根因突變,每個突變必須**剛好**紅它的 `red` 那幾列,每一條非對照列都要被某個突變弄紅過。
 *   綠: 現行原始碼每一列都符合,對照列在每個突變上都綠。harness 載不起來 / 量不到 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-12-28 從 control-value-invariant.mjs 拆出來(那一支在夜間那一格跑到 180 秒的單支上限)。
 *
 * 用法:
 *   node scripts/gates/browser/command-highlight-gone-invariant.mjs                判定(現行原始碼;不需要 storybook 建置,只需要 Chromium)
 *   node scripts/gates/browser/command-highlight-gone-invariant.mjs --selftest [--lanes=<n>]  對照組(全部單一根因突變;同時開幾個瀏覽器)
 *   node scripts/gates/browser/command-highlight-gone-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 */
import { lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { launchBrowserOrSkip } from '../../lib/launch-browser.mjs'
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const SELFTEST = process.argv.includes('--selftest')
/** 每個突變彼此獨立,分給幾個瀏覽器同時做(預設照核心數、最多 4);印的順序與判定跟一件一件跑時相同 */
const LANES = lanesFromArgs()
const launch = () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })

// ── 清單裡反白的那一項被拿掉(command.spec.md「清單換了內容,反白與捲動跟著走」)──
const GONE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Command, CommandInput, CommandItem, CommandList } from '@/design-system/components/Command/command'
import { SelectMenu } from '@/design-system/components/SelectMenu/select-menu'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
const w = window as any
const people = (from: string, off?: number) => Array.from({ length: 60 }, (_, i) => ({ value: from + i, label: '成員 ' + from + i, disabled: i === off, why: undefined as string | undefined }))
/** 加成員:點一項,它就從清單移走。off = 第幾項停用,why = 停用的原因(寫了才接得到按);keys = 產品怎麼寫 key:照值(預設)、照編號、整份跟著筆數重掛;own = 列尾有自己的「移除」鈕 */
function Members({ off, why, keys, own }: { off?: number; why?: string; keys?: 'index' | 'all'; own?: boolean }) {
  const [rows, set] = React.useState(() => people('甲', off)); const drop = (value: string) => set((all) => all.filter((row) => row.value !== value))
  w.__drop = (value: string) => flushSync(() => drop(value)); w.__off = (values: string[], why?: string) => flushSync(() => set((all) => all.map((row) => values.includes(row.value) ? { ...row, disabled: true, why } : row))); w.__set = (from: string, without?: string) => flushSync(() => set(from ? people(from).filter((row) => row.value !== without) : []))
  return <Command><CommandInput autoFocus placeholder="找成員" /><CommandList><div key={keys === 'all' ? rows.length : 0}>{rows.map((row, i) => <CommandItem key={keys === 'index' ? i : row.value} value={row.value} disabled={row.disabled} disabledReason={row.disabled ? row.why ?? why : undefined} endContent={own ? <button type="button" data-drop onClick={(e) => { e.stopPropagation(); drop(row.value) }}>移除</button> : undefined} onSelect={() => { w.__picked.push(row.value); drop(row.value) }}>{row.label}</CommandItem>)}</div></CommandList></Command>
}
const CASES: Record<string, () => React.ReactNode> = {
  members: () => <Members />, 'members-off': () => <Members off={23} />, 'members-why': () => <Members off={3} why="名額已滿" />, 'members-own': () => <Members own />, 'members-index': () => <Members keys="index" />, 'members-all': () => <Members keys="all" />,
  windowed: () => <SelectMenu multiple searchable virtualScroll open showSelectAll={false} options={people('甲', 23)} value={[]} onValueChange={(on) => w.__picked.push(...on)}><button>加成員</button></SelectMenu>,
}
const root = createRoot(document.getElementById('root')!)
let n = 0
w.__show = (id: string) => { w.__picked = []; flushSync(() => root.render(<TooltipProvider key={n++}><div data-case={id} style={{ width: 300 }}>{CASES[id]()}</div></TooltipProvider>)) }
w.__port = () => document.querySelector('[cmdk-list]')!.closest('[data-radix-scroll-area-viewport]')
w.__row = (value: string) => document.querySelector('[cmdk-item][data-value="' + value + '"]')
/** 清單捲到哪、反白是哪一項、看不看得到、點到過誰 */
w.__read = () => { const port = w.__port(), on = document.querySelector('[cmdk-item][data-selected="true"]') as HTMLElement | null, at = on?.getBoundingClientRect(), box = port.getBoundingClientRect(); return { top: Math.round(port.scrollTop), on: on ? on.dataset.value + (at!.top >= box.top - 1 && at!.bottom <= box.bottom + 1 ? '' : '(看不到)') : '沒有反白', picked: w.__picked.join('、') } }
root.render(<p data-harness-ready="">ready</p>)
`
const goneRow = (id, show, what, want, act) => ({ id: `gone-${id}`, group: 'gone', show, what: `反白的那一項被拿掉:${what}`, run: async ({ page, d }) => {
  const read = async () => { await d.settle(); return page.evaluate(() => window.__read()) }
  /** 把那一項捲到清單中間,回它的正中央 */
  const center = async (value) => { const at = await page.evaluate((v) => { const port = window.__port(), box = port.getBoundingClientRect(), row = window.__row(v).getBoundingClientRect(); port.scrollTop += row.top - box.top - box.height / 2 + row.height / 2; const now = window.__row(v).getBoundingClientRect(); return [now.x + 60, now.y + now.height / 2] }, value); await d.settle(); return at }
  await d.settle()
  const from = await act({ page, d, read, center }), now = await read(), got = { ...now, top: now.top === 0 ? '最上面' : now.top === from ? '沒動' : `${from} → ${now.top}` }
  return [Object.entries(want).every(([key, value]) => got[key] === value), JSON.stringify(got)]
} })
const hover = async (page, [x, y]) => { await page.mouse.move(x, y - 3); await page.mouse.move(x, y) }
/** 同一點連做三下,中間都不移動;回第一下之前清單捲到哪 */
const thrice = (value, once) => async ({ page, d, read, center }) => { const at = await center(value); await once.ready?.(page, at); const { top } = await read(); for (let i = 0; i < 3; i += 1) { await once.press(page, at, d); await d.settle() } return top }
const MOUSE = { ready: hover, press: async (page) => { await page.mouse.down(); await page.mouse.up() } }
/** 手指按住一會兒才放開(一般人點一下約 0.1 秒,中間畫面更新好幾格);held = 按著時別人做的事 */
const FINGER = { press: async (page, [x, y], d, held) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await d.settle(); await held?.(); await d.settle()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach()
} }
/** 滑鼠停在第 23 項,依序換成這幾批('' = 清空);without = 最後一批少了它 */
const swapped = (steps, without) => async ({ page, read, center }) => { await hover(page, await center('甲22')); const { top } = await read(); for (const from of steps) { await page.evaluate(([v, gone]) => window.__set(v, gone), [from, without]); await read() } return top }
/** 用 `go` 走到 `at`,它(與 `off` 那幾項)這時變成停用,再按 `key`:停用後反白要還在 `at`,按完到 `want` */
const offRow = (id, what, { at, go, off = [], why, key, want }) => ({ id: `off-${id}`, group: 'off', show: 'members', what: `反白的那一項變停用:${what}`, run: async ({ page, d }) => {
  const read = async () => { await d.settle(); return (await page.evaluate(() => window.__read())).on }
  await d.settle(); for (const press of go) await page.keyboard.press(press)
  const from = await read(); if (from !== at) throw new InstrumentError(`off-${id}:沒有走到 ${at}(${from})`)
  await page.evaluate(([values, reason]) => window.__off(values, reason), [[at, ...off], why]); const held = await read()
  await page.keyboard.press(key); const now = await read()
  return [held === at && now === want, `停用後 ${held},按 ${key} 後 ${now}`]
} })
const DOWN = (n) => Array(n).fill('ArrowDown')
process.exitCode ||= await runSourceRows({
  name: 'control-gone', harness: GONE_HARNESS, selftest: SELFTEST, lanes: LANES, launch,
  rows: [
    goneRow('key', 'members', '用鍵盤移到第 21 項,別人把它刪了 → 反白第一項,捲到看得見', { top: '最上面', on: '甲0' }, async ({ page, read }) => {
      for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowDown')
      const { top, on } = await read(); if (on !== '甲20' || !top) throw new InstrumentError(`gone-key:沒有移到第 21 項(${on},捲 ${top})`)
      await page.evaluate(() => window.__drop('甲20')); return top
    }),
    goneRow('mouse', 'members', '滑鼠不動連點三下 → 清單不動,點到接連的三項,反白接到補上來的', { top: '沒動', on: '甲25', picked: '甲22、甲23、甲24' }, thrice('甲22', MOUSE)),
    goneRow('finger', 'members', '手指在同一點連點三下 → 跟滑鼠一樣', { top: '沒動', on: '甲25', picked: '甲22、甲23、甲24' }, thrice('甲22', FINGER)),
    goneRow('finger-held', 'members', '手指按著第 23 項時上面的一項被別人刪掉,再放開 → 反白接到補上來的,看得到', { on: '甲23', picked: '甲22' }, async ({ page, d, read, center }) => { const at = await center('甲22'); await read(); await FINGER.press(page, at, d, () => page.evaluate(() => window.__drop('甲3'))) }),
    goneRow('off', 'members-off', '補上來的是停用項 → 反白它的下一項,清單不動,再點沒反應', { top: '沒動', on: '甲24', picked: '甲22' }, thrice('甲22', MOUSE)),
    goneRow('remount', 'members-all', '每拿掉一項整份就重掛 → 跟滑鼠連點一樣', { top: '沒動', on: '甲25', picked: '甲22、甲23、甲24' }, thrice('甲22', MOUSE)),
    goneRow('batch', 'members', '整批換掉 → 反白第一項,看得到', { on: '乙0' }, swapped(['乙'])),
    goneRow('batch-index', 'members-index', '整批換掉,key 是編號(畫面元素沿用)→ 一樣', { on: '乙0' }, swapped(['乙'])),
    goneRow('refill', 'members', '清空再回來,少了反白那一項 → 反白第一項,看得到', { on: '甲0' }, swapped(['', '甲'], '甲22')),
    goneRow('pressed', 'members-own', '反白在第 21 項,手指按住別項還沒放開、那一項被別人刪掉,再點另一項自己的「移除」→ 原來的反白不動', { top: '沒動', on: '甲20' }, async ({ page, d, read }) => {
      for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowDown')
      const { top, on } = await read(); if (on !== '甲20') throw new InstrumentError('gone-pressed:沒有移到第 21 項')
      const at = (value, on) => page.evaluate(([v, inside]) => { const r = (inside ? window.__row(v).querySelector(inside) : window.__row(v)).getBoundingClientRect(); return [r.x + (inside ? r.width / 2 : 60), r.y + r.height / 2] }, [value, on])
      const cdp = await page.context().newCDPSession(page), [x, y] = await at('甲17')
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.evaluate(() => window.__drop('甲17')); await read()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await cdp.detach()
      await FINGER.press(page, await at('甲18', '[data-drop]'), d); await read()
      if (await page.evaluate(() => !!window.__row('甲18'))) throw new InstrumentError('gone-pressed:「移除」沒有點到'); return top
    }),
    goneRow('pressed-off', 'members-why', '清單打開時滑鼠剛好停在寫了原因的停用項上,不動就按,那一項再被別人刪掉 → 原來的反白不動', { top: '最上面', on: '甲0' }, async ({ page, read }) => {
      await page.mouse.move(...await page.evaluate(() => { const r = window.__row('甲3').getBoundingClientRect(); return [r.x + 60, r.y + r.height / 2] })); await read(); await page.evaluate(() => window.__show('members-why'))
      const { on } = await read(); if (on !== '甲0') throw new InstrumentError(`gone-pressed-off:一開始沒有反白第一項(${on})`)
      await page.mouse.down(); await page.mouse.up(); await read(); await page.evaluate(() => window.__drop('甲3'))
    }),
    goneRow('cleared', 'members-off', '滑到停用項清掉的反白不算:馬上移出、清單捲動、那一項再被別人刪掉 → 一直沒有反白', { top: '沒動', on: '沒有反白' }, async ({ page, read, center }) => {
      const [x, y] = await center('甲22'); await hover(page, [x, y]); if ((await read()).on !== '甲22') throw new InstrumentError('gone-cleared:沒有先反白第 23 項')
      await page.mouse.move(x, y + 32); await page.mouse.move(900, 700); await page.evaluate(() => { window.__port().scrollTop += 60 }); const { top, on } = await read()
      if (on === '沒有反白') await page.evaluate(() => window.__drop('甲22')) // 捲動就跑回來了 = 這一列紅,不用再刪
      return top
    }),
    goneRow('cleared-far', 'windowed', '只畫看得到的列:滑到停用項清掉反白、清單捲遠(掛上新的列)、按 Enter → 沒有反白,一項都不選', { top: '沒動', on: '沒有反白', picked: '' }, async ({ page, read, center }) => {
      await page.evaluate(() => { window.__port().scrollTop = 600 }); await read()
      const [x, y] = await center('甲22'); await hover(page, [x, y]); if ((await read()).on !== '甲22') throw new InstrumentError('gone-cleared-far:沒有先反白第 23 項')
      await page.mouse.move(x, y + 32); await page.mouse.move(900, 700); await page.evaluate(() => { window.__port().scrollTop += 700 }); const { top } = await read()
      if (await page.evaluate(() => !!window.__row('甲22'))) throw new InstrumentError('gone-cleared-far:捲得不夠遠,沒有換過列')
      await page.keyboard.press('Enter'); return top
    }),
    offRow('down', '下一項也是,按 ↓ → 再往下找', { at: '甲20', go: DOWN(20), off: ['甲21'], key: 'ArrowDown', want: '甲22' }),
    offRow('up', '上一項也是,按 ↑ → 再往上找', { at: '甲20', go: DOWN(20), off: ['甲19'], key: 'ArrowUp', want: '甲18' }),
    offRow('letter', '按 Ctrl+J(跟 ↓ 一樣)→ 下一項', { at: '甲20', go: DOWN(20), key: 'Control+j', want: '甲21' }),
    offRow('last', '停在最後一項,按 ↓ → 不動', { at: '甲59', go: ['End'], key: 'ArrowDown', want: '甲59' }),
    offRow('home', '停在第一項,按 Home → 第一個能選的,不停在停用項上', { at: '甲0', go: [], key: 'Home', want: '甲1' }),
    offRow('end', '停在最後一項,按 End → 最後一個能選的', { at: '甲59', go: ['End'], key: 'End', want: '甲58' }),
    offRow('meta', '停在最後一項,按 ⌘↓(到最後)→ 最後一個能選的', { at: '甲59', go: ['End'], key: 'Meta+ArrowDown', want: '甲58' }),
    offRow('why', '有說明原因的,按 ↓ → 下一項', { at: '甲20', go: DOWN(20), why: '名額已滿', key: 'ArrowDown', want: '甲21' }),
  ],
  mutants: [
    { id: 'gone-not-settled', group: 'gone', what: '不接,照套件的(修前)', file: 'components/Command/command.tsx', red: ['gone-key', 'gone-mouse', 'gone-finger', 'gone-finger-held', 'gone-off', 'gone-remount'], apply: (s) => replaceOnce(s, /const gone = last/, 'const gone = false && last') },
    { id: 'gone-always-first', group: 'gone', what: '不分鍵盤、滑鼠,一律回第一項', file: 'components/Command/command.tsx', red: ['gone-mouse', 'gone-finger', 'gone-finger-held', 'gone-off', 'gone-remount'], apply: (s) => replaceOnce(s, /getCursorMover\(\) === 'keyboard'/, 'true') },
    { id: 'gone-key-near', group: 'gone', what: '鍵盤的也接到同一個位置', file: 'components/Command/command.tsx', red: ['gone-key'], apply: (s) => replaceOnce(s, /getCursorMover\(\) === 'keyboard'/, 'false') },
    { id: 'gone-late', group: 'gone', what: '晚一步才換反白,手指連點、整份重掛時套件先把清單捲走', file: 'components/Command/command.tsx', red: ['gone-finger', 'gone-finger-held', 'gone-remount'], apply: (s) => replaceOnce(s, /flushSync\(\(\) => (moveToRef\.current\(.+ as string\))\)/, '$1') },
    { id: 'gone-press-unseen', group: 'gone', what: '點到時不記,手指點的那一項沒有反白過', file: 'components/Command/command.tsx', red: ['gone-finger', 'gone-finger-held'], apply: (s) => replaceOnce(s, /if \(e\.type === 'click'\) note\(e\)/, 'void 0') },
    { id: 'gone-press-early', group: 'gone', what: '按下時就記,按著時清單一有變動就被蓋掉', file: 'components/Command/command.tsx', red: ['gone-finger', 'gone-finger-held'], apply: (s) => replaceOnce(s, /if \(e\.type === 'click'\) note\(e\)/, "if (e.type === 'pointerdown') note(e)") },
    { id: 'gone-press-off', group: 'gone', what: '停用項按下也記', file: 'components/Command/command.tsx', red: ['gone-pressed-off'], apply: (s) => replaceOnce(s, /closest<HTMLElement>\(SELECTABLE_OPTION_SELECTOR\)/, "closest<HTMLElement>('[cmdk-item]')") },
    { id: 'gone-batch-too', group: 'gone', what: '整批換掉也當成拿掉一項', file: 'components/Command/command.tsx', red: ['gone-batch', 'gone-batch-index', 'gone-refill'], apply: (s) => replaceOnce(s, /top === head && /, '') },
    { id: 'gone-batch-by-element', group: 'gone', what: '第一項有沒有換,比的是畫面元素不是值', file: 'components/Command/command.tsx', red: ['gone-batch-index', 'gone-remount'], apply: (s) => replaceOnce(s, /first\?\.getAttribute\('data-value'\)/, '(first as any)') },
    { id: 'gone-refill-same', group: 'gone', what: '清空的時候不重記第一項', file: 'components/Command/command.tsx', red: ['gone-refill'], apply: (s) => replaceOnce(s, /if \(active \|\| !first\) head = top/, 'if (active) head = top') },
    { id: 'gone-over-pressed', group: 'gone', what: '不看反白在不在別項,一律重新接', file: 'components/Command/command.tsx', red: ['gone-pressed'], apply: (s) => replaceOnce(s, /\(active \?\? first\) === first && /, '') },
    { id: 'gone-cleared-empty', group: 'gone', what: '清掉反白時交給套件空字串:每掛上一列它就自己選第一項(修前)', file: 'components/Command/command-pointer-release.ts', red: ['gone-cleared-far'], apply: (s) => replaceOnce(s, /next \|\| NO_OPTION/, 'next') },
    { id: 'gone-cleared-too', group: 'gone', what: '指標清掉的反白也補', file: 'components/Command/command.tsx', red: ['gone-cleared', 'gone-cleared-far'], apply: (s) => replaceOnce(s, /=== first && !cursorStaysReleased\(releasedAtRef\.current\)/, '=== first') },
    { id: 'off-as-shipped', group: 'off', what: '照套件的,找不到停用的那一項(修前)', file: 'components/Command/command-disabled-reason.tsx', red: ['off-down', 'off-up', 'off-letter', 'off-last'], apply: (s) => replaceOnce(s, /,\$\{HELD_DISABLED_OPTION\}/, '') },
    { id: 'off-ends-too', group: 'off', what: '頭尾鍵也把停用的那一項算進去', file: 'components/Command/command-disabled-reason.tsx', red: ['off-home', 'off-end', 'off-meta'], apply: (s) => replaceOnce(s, /const toEnd = [^\n]+/, 'const toEnd = false') },
    { id: 'off-meta-forgotten', group: 'off', what: '⌘↓ 沒當成頭尾鍵', file: 'components/Command/command-disabled-reason.tsx', red: ['off-meta'], apply: (s) => replaceOnce(s, /const toEnd = event\.metaKey \|\| /, 'const toEnd = ') },
    { id: 'off-reason-forgotten', group: 'off', what: '說明原因的那一種沒有算進去', file: 'components/Command/command-disabled-reason.tsx', red: ['off-why'], apply: (s) => replaceOnce(s, /\$\{EXPLAINED_DISABLED_OPTION\},\$\{HELD_DISABLED_OPTION\}/, '${HELD_DISABLED_OPTION}:not([data-disabled-reason])') },
  ],
})
