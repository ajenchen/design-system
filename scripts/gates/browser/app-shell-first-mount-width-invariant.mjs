#!/usr/bin/env node
// @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#邊界案例 「**第一次掛上不滑開**(2026-12-01,BL-145):展開 / 收合的寬度過渡(`transition-[width] 200ms`)只給掛上之後的寬度改變(按開關、⌘B、版面切換);第一次定寬那幾格不過渡」
//
// AppShell 第一次掛上時 Menu 側欄不從別的寬滑開;掛上之後的寬度改變照常過渡;拖寬時邊緣跟著指標(BL-145)。
//
// 為什麼打包原始碼、不開範例頁(2026-12-22):範例外框第一次寫主題時會暫停全頁過渡到下一個影格(tokens/color/document-theme.ts),剛好蓋住
// 第一次定寬那一刻 —— 範例頁上防護拿掉也不滑,原本量範例頁的版本因此永遠綠。產品在畫面掛上之前就寫好主題,沒有這層遮蔽。
// `slides-without-guard` 是頁面上的對照:同樣的掛法、沒有防護的一塊必須滑得起來,滑不起來 = 這個頁面量不到滑動,其他列的綠不算數。
//
// 每一列記兩件事:Menu 外框寬度過渡啟動幾次(transitionrun;影格再慢也不會漏)、每個影格的寬(過渡以外的做法也看得到中間值)。
//
// Run: `node scripts/gates/browser/app-shell-first-mount-width-invariant.mjs [--selftest] [--root=<dir>]`(不需要 storybook 建置)
//
// @gate-contract
//   保證: 兩種佈局第一次掛上時 Menu 直接是該有的寬(240 / 產品存的 300),沒有寬度過渡、沒有中間值;掛上之後按開關收合與展開、⌘B、視窗縮窄再放寬
//         都有寬度過渡並停在該有的寬;拖寬時每一步兩格內到指標的位置、不起過渡。
//   紅: 任一列不符 → 逐列點名 exit 1。`--selftest`:現行原始碼先全綠,再逐一套 MUTANTS(拿掉第一次掛上的防護、過渡永遠不開、只有某一種改變沒有過渡、
//       拖寬也過渡),每個突變必須剛好紅它負責的列,而且每一列都被某個突變弄紅過。
//   綠: 現行原始碼每一列符合。過渡有沒有啟動由瀏覽器事件判,不靠時間;打包失敗、頁面例外、案例沒畫出來 = INSTRUMENT-FAIL,不讀成通過。
import { replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'

const MENU = '[data-app-shell-panel="menu"]'
const OPEN = 240, STORED = 300, RAIL = 48
const WIDE = { width: 1440, height: 900 }, NARROW = { width: 700, height: 900 }

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Inbox } from 'lucide-react'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AppShell } from '@/design-system/components/AppShell/app-shell'
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from '@/design-system/components/Sidebar/sidebar'

function Shell({ layout, stored }) {
  return <SidebarProvider activeId="inbox">
    <AppShell layout={layout} mainMinWidth={600} header={<SidebarTrigger />} globalHeader={<div>議題追蹤</div>}
      sidebar={<Sidebar collapsible="icon" widthRange={{ min: 240, initial: ${OPEN}, max: 320 }} defaultWidth={stored}>
        <SidebarContent><SidebarGroup><SidebarGroupContent><SidebarMenu>
          <SidebarMenuItem><SidebarMenuButton id="inbox" startIcon={Inbox}>收件匣</SidebarMenuButton></SidebarMenuItem>
        </SidebarMenu></SidebarGroupContent></SidebarGroup></SidebarContent>
      </Sidebar>}>
      <p>議題清單</p>
    </AppShell>
  </SidebarProvider>
}
// 對照:跟 Menu 同樣的掛法(細列寬掛上、layout effect 讀版面、同一個工作定成展開寬),過渡一開始就在
function Unguarded() {
  const ref = React.useRef(null)
  const [width, setWidth] = React.useState(${RAIL})
  React.useLayoutEffect(() => { ref.current.getBoundingClientRect(); setWidth(${OPEN}) }, [])
  return <div ref={ref} data-app-shell-panel="menu" className="motion-safe:[transition:width_200ms_var(--motion-easing-standard)]" style={{ width }} />
}
const CASES = { primary: () => <Shell layout="primary-sidebar" />, header: () => <Shell layout="primary-header" stored={${STORED}} />, unguarded: () => <Unguarded /> }

// 量測頁沒有網址,瀏覽器不准寫 cookie;側欄開關會記 sidebar_state → 收下不存
Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
const log = window.__menu = { widths: [], runs: 0 }
window.__restart = () => { log.widths = []; log.runs = 0 }
document.addEventListener('transitionrun', (e) => { if (e.propertyName === 'width' && e.target.matches('${MENU}')) log.runs++ })
const tick = () => {
  const menu = document.querySelector('${MENU}')
  const w = menu && Math.round(menu.getBoundingClientRect().width * 10) / 10
  if (menu && log.widths.at(-1) !== w) log.widths.push(w)
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

const root = createRoot(document.getElementById('root'))
let n = 0
window.__show = (id) => { const Case = CASES[id]; window.__restart(); root.render(<TooltipProvider key={++n}><div data-case={id}><Case /></div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`

const read = (page) => page.evaluate(() => structuredClone(window.__menu))
const between = ({ widths }) => widths.filter((w) => w > Math.min(...widths) + 0.5 && w < Math.max(...widths) - 0.5).length
const say = (r) => `寬 ${r.widths.length > 6 ? `${r.widths.slice(0, 3).join(' → ')} → … → ${r.widths.at(-1)}` : r.widths.join(' → ')};過渡啟動 ${r.runs} 次`
const slid = (r) => r.runs > 0 || between(r) > 0

/** 第一次掛上:寬度停在 want,而且(want 之外)不滑 */
const firstMount = (want, shouldSlide = false) => async ({ page }) => {
  const r = await read(page)
  return [r.widths.at(-1) === want && slid(r) === shouldSlide, say(r)]
}
/** 做一個動作:寬度停在 want,而且是滑過去的 */
const slidesTo = async ({ page, d }, act, want) => {
  await page.evaluate(() => window.__restart())
  await act()
  await d.settle()
  const r = await read(page)
  return [r.widths.at(-1) === want && slid(r), say(r)]
}
const both = async (first, second) => { const a = await first(), b = await second(); return [a[0] && b[0], `${a[1]};再 ${b[1]}`] }
const trigger = ({ page }) => () => page.click('[data-sidebar="trigger"]')

const dragWidth = async ({ page }) => {
  const box = await page.locator(`${MENU} [role="separator"]`).boundingBox()
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.evaluate(() => window.__restart())
  await page.mouse.move(x, y); await page.mouse.down()
  const lags = []
  for (const dx of [20, 40, 60]) {
    await page.mouse.move(x + dx, y)
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    lags.push(Math.round(((await read(page)).widths.at(-1) - OPEN - dx) * 10) / 10)
  }
  await page.mouse.up()
  const { runs } = await read(page)
  return [runs === 0 && lags.every((l) => Math.abs(l) <= 1), `每拖 20px、兩格後邊緣離指標 ${lags.join(' / ')}px;過渡啟動 ${runs} 次`]
}

const row = (group) => (id, show, what, run, more) => ({ id, group, show, motion: 'no-preference', what, run, ...more })
const onMount = row('mount'), later = row('later')
const ROWS = [
  onMount('slides-without-guard', 'unguarded', '對照:沒有防護的一塊在這個頁面上會滑', firstMount(OPEN, true), { control: true }),
  onMount('mount', 'primary', '主側欄佈局第一次掛上:直接是展開寬', firstMount(OPEN)),
  onMount('mount-stored', 'header', '主頂欄佈局第一次掛上:直接是產品存的寬', firstMount(STORED)),
  later('collapse', 'primary', '按開關收合:滑到細列', (c) => slidesTo(c, trigger(c), RAIL)),
  later('expand', 'primary', '收合後再按:滑回展開寬', async (c) => { await trigger(c)(); await c.d.settle(); return slidesTo(c, trigger(c), OPEN) }),
  later('shortcut', 'primary', '⌘B:滑到細列', (c) => slidesTo(c, () => c.page.keyboard.press('ControlOrMeta+b'), RAIL)),
  later('relayout', 'primary', '視窗縮窄放不下、再放寬:兩次都滑', (c) => both(() => slidesTo(c, () => c.page.setViewportSize(NARROW), RAIL), () => slidesTo(c, () => c.page.setViewportSize(WIDE), OPEN))),
  later('drag', 'primary', '拖寬:邊緣兩格內到指標', dragWidth),
]

const mutant = (group, id, what, pattern, to, red) => ({ id, group, what, file: 'components/Sidebar/sidebar.tsx', red, apply: (s) => replaceOnce(s, pattern, to) })
// 防護與「拖寬時不過渡」同一個條件式(sidebar.tsx);「掛上後等幾個影格」不列:等一個與等兩個量起來一樣
const GUARD = /panel\?\.resizing \|\| !widthMotionArmed \?/
const MUTANTS = [
  mutant('mount', 'no-first-mount-guard', '拿掉第一次掛上的防護(修前)', GUARD, 'panel?.resizing ?', ['mount', 'mount-stored']),
  mutant('later', 'never-armed', '過渡永遠不打開(修過頭)', /setWidthMotionArmed\(true\)/, 'setWidthMotionArmed(false)', ['collapse', 'expand', 'shortcut', 'relayout']),
  mutant('later', 'expand-jumps', '只有展開沒有過渡', GUARD, 'panel?.resizing || !widthMotionArmed || expanded ?', ['expand', 'relayout']),
  mutant('later', 'relayout-jumps', '只有版面收起來沒有過渡', GUARD, 'panel?.resizing || !widthMotionArmed || (sidebar.open && !expanded) ?', ['relayout']),
  mutant('later', 'shortcut-dead', '⌘B 沒有作用', /(?<=const SIDEBAR_KEYBOARD_SHORTCUT = )"b"/, '"F13"', ['shortcut']),
  mutant('later', 'drag-slides', '拖寬時也過渡', GUARD, '!widthMotionArmed ?', ['drag']),
]

process.exit(await runSourceRows({ name: 'app-shell-first-mount-width', harness: HARNESS, rows: ROWS, mutants: MUTANTS, selftest: process.argv.includes('--selftest'), viewport: WIDE }))
