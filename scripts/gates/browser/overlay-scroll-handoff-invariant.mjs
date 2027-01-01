#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#在浮層上捲動 「指標停在浮層上捲動、浮層自己沒得捲時,捲的是錨點所在的捲動區」
 * @gate-contract
 *   保證: 指標(滑鼠滾輪 / 手指)停在錨定浮層上捲動時(elevation.spec.md「在浮層上捲動」):
 *         F  選取後跟著文字走的小浮層:指標停在編輯區不動、一直捲,浮層移到指標底下之後照樣捲得下去(對話框裡);
 *            浮層自己有清單可捲時也一樣:從編輯區開始的那次捲動,浮層不中途搶走(Chromium 由捲動鎖定,F-own;每一下都攔得到的瀏覽器由 F-start 用合成事件量);
 *         W  Popover / DropdownMenu / HoverCard / Tooltip → 錨點所在的捲動區跟著捲,對話框內與頁面內部的捲動區各一格;浮層裡再開的浮層(對話框內);
 *            浮層有清單、指標停在底列上 → 同上;清單沒滿、或只有橫向捲得動的一列(直的滾輪)→ 同上;從浮層上開始捲、浮層跟著內容離開指標,也捲完這一次;
 *         H  停在浮層上的第一下偏左右(沒得捲)也先接下來;整頁自己捲得動時不接,指標停在浮層上與邊緣外側照樣捲整頁;
 *         E  停在浮層自己的清單上 → 到頂、到底就停住,外面不動(滾輪、手指、對話框裡的對話框);一格比清單剩下的長也一樣:清單捲到底,外面不動(E-last,剩 30 / 40 / 60 / 90,頁面閒著與正忙);
 *         B  指標停在小浮層的邊緣:四個圓角裡面(打到定位框)→ 每一點都捲得動;四邊外側 1px 內(瀏覽器兩套判定不一致的地方)→ 最多少第一下,之後每一下都捲、不捲兩倍,指標移開就放掉;
 *            外層浮層的清單裡再開的浮層也一樣;同一次手勢從底列移到清單的捲軸上 → 只捲原本那一個,不兩邊一起動;
 *         R  浮層開著、沒有在接手 → 整份文件沒有會擋的(非 passive)滾輪監聽,不拖慢別處的捲動;接手完放掉;浮層關掉全部拿掉;
 *         T  手指在浮層上滑 → 同上(Popover 對話框內、DropdownMenu 頁面內);
 *         A  開始捲不用等主執行緒:停在浮層自己的清單上(在中間、頂端、底端)、或錨點外面沒有捲動區 → 瀏覽器不等我們(那一下的 cancelable 是 false),清單只捲一倍;
 *            指標不動、清單變短到沒得捲 → 最多少第一下,之後捲得到外面(A-shrink);
 *         N  不該捲的不捲:清單還沒到底(停在清單或它的捲軸上,只捲清單)、模態浮層的背景、右鍵選單、手指落在 touch-action: none 的零件、按著 Shift(橫捲)。
 *         捲動的是整頁(文件本身)時照瀏覽器原本的接續,DS 不管(H-page 只量沒有把它擋掉)。
 *   紅: 任一格的捲動區位移方向不符 → 指名那一格並 exit 1。修法前 F 停在浮層蓋上指標的那一刻,W / T 全部 0。
 *       `--selftest` 把原始碼弄壞再打包,各自必須讓指定的格紅、其他格照綠:
 *       (a) handoff 不接手(修前)  → F / W / T / B / R / H-first 紅   (b) own 不看停在浮層自己的清單上 → B-nested、N-own、N-own-scrollbar、E、A-list 紅
 *       (f) chain 清單到底就往外接 → E、A-list 紅   (g) steal 浮層中途搶走捲動(第一版)→ F-own、F-own-mid、F-start 紅   (h) sideways 橫向捲得動的也把直的留下 → W-own-row 紅
 *       (u) always 停在自己的清單上也掛著會擋的 → A-list 紅   (v) bare 外面沒有捲動區也掛著 → A-bare 紅   (w) ongoing 不看外面那次捲動還沒完 → F-own、F-own-mid 紅   (x) rejudge 清單變短後不重判 → A-shrink 紅
 *       (i) corner 只聽內容根 → B-corner 紅   (j) strip 邊緣外側不接手 → B-ring、B-nested 紅   (s) stay 指標移開不放掉 → B-ring、B-nested 紅   (t) twice 同一下捲兩次 → B-ring 紅   (k) scrollbar 不認 ScrollArea 的捲軸 → N-own-scrollbar 紅   (l) shift 不看 Shift → N-shift 紅
 *       (n) both 不擋 Radix 的捲軸滾輪 → B-hop 紅   (o) leak 關掉不放監聽、block 整份文件掛會擋的 → R-free 紅;keep 接手完不放 → R-free、B-ring、B-nested 紅
 *       (p) leave 接手後的下一下不接著捲 → F-leave、B-hop 紅   (q) first 沒得捲的第一下放過去 → H-first 紅   (r) page 不看整頁捲不捲得動 → H-page 紅
 *       (c) blocked 不看背景是否被擋 → N-modal 紅   (d) off 不理會 data-scroll-handoff → N-context-menu 紅   (e) touch 不看 touch-action → N-touch-none 紅
 *   綠: 全部格相符。每一格都先確認前提:指標底下真的是那個浮層、捲動區真的捲得動、量「同一次手勢」的格子兩下滾輪沒有隔成兩次(隔開就整格重量);不成立 = INSTRUMENT-FAIL,不是通過。
 *       沒有 storybook 建置(樣式取它的 preview CSS)= MISSING-BUILD(exit 2)。
 *   量法: 夾具 scripts/test-fixtures/overlay-scroll-handoff/fixture.tsx 每次從原始碼重新打包;真滑鼠滾輪與 CDP 觸控事件(造不出真的才用合成事件:F-start、B-hop),讀 scrollTop。
 *
 *   node scripts/gates/browser/overlay-scroll-handoff-invariant.mjs [--build=<storybook 建置目錄>] [--selftest] [--lanes=<n>]
 */
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lanesFromArgs, runLanes } from '../../lib/browser-lanes.mjs'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { FixtureInstrumentError, startStorybookCssFixture } from '../../lib/storybook-css-fixture.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const buildArg = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length)
const STATIC = buildArg ? resolve(buildArg) : join(REPO, 'storybook-static')
const SOURCE = 'scripts/test-fixtures/overlay-scroll-handoff/fixture.tsx'
const LIB = 'lib/overlay-scroll-handoff.ts'
/** 一格滾輪 / 一次手指移動的量(px)與次數 */
// @value-role: fixture — 每次捲多少、捲幾次,是造情境的輸入,不是判準
const STEP_PX = 30
const HANDOFF_STEPS = 6
// @value-role: fixture — 指標停在邊緣上連續滾:每下的量要小,滾完浮層還在指標旁
const EDGE_RUN_PX = 4
const EDGE_RUN = 5
// @value-source: packages/design-system/src/lib/overlay-scroll-handoff.ts 「const WHEEL_GESTURE_GAP_MS = 200」
const GESTURE_GAP_MS = 200
// @value-role: fixture — 機器太擠、兩下滾輪隔成兩次手勢時重滾幾次;次數不參與判定,用完就是儀器失效
const GESTURE_TRIES = 5
// @value-role: fixture — 一格比清單剩下的長:真滑鼠一格約 100
const LAST_STEP_PX = 100
// @value-role: fixture — 滾之前清單還剩多少,都要比一格短
const LAST_LEFT_PX = [30, 40, 60, 90]
// @value-role: fixture — 外面先捲開一點,往上才有得捲
const LAST_OUTER_PX = 60
// @value-role: fixture — 頁面忙多久,要長過一次手勢的間隔
const LAST_BUSY_MS = 250
/** 同時開幾個瀏覽器。時間幾乎都在等(兩次手勢的間隔、畫面停下來),一個瀏覽器只用約兩成的一顆核心,所以比核心數多 */
const LANES = 8
/** 一格就要 5 秒以上的,各自排一件;其餘的格子同一件(2026-12-25 量的:B-ring 15、E-last 與 E-last-dialog 各 13、B-nested 5,其餘 36 格共 23 秒) */
const SLOW_CASES = ['B-ring', 'E-last', 'E-last-dialog', 'B-nested']

/** moves:捲動區應該動(true)還是不動(false);own:浮層自己的捲動區應該動 */
const CASES = [
  { id: 'F-follow', q: 'dialog:popover', input: 'follow', moves: true, what: '指標停在編輯區一直捲,小浮層移到指標底下之後照樣捲得下去' },
  { id: 'F-own', q: 'dialog:own-scroll', input: 'follow', moves: true, what: '同上,小浮層自己有清單可捲 → 仍捲原本的捲動區,浮層不中途搶走' },
  { id: 'F-own-mid', q: 'dialog:own-scroll', input: 'follow', ownAt: 600, moves: true, what: '同上,清單停在中間(兩邊都還捲得動)→ 仍捲原本的捲動區,清單不動' },
  { id: 'F-start', q: 'dialog:own-scroll', input: 'start', moves: true, what: '從浮層遠處的內容開始捲、每一下都攔得到(Firefox、Safari)→ 移到浮層的清單上仍捲原本的捲動區' },
  { id: 'E-wheel', q: 'dialog:own-scroll', own: 'end', moves: false, what: '停在浮層自己的清單上、清單已到底 → 停住,外面不動' },
  { id: 'E-touch', q: 'dialog:own-scroll', own: 'end', input: 'touch', moves: false, what: '清單已到底、手指再滑 → 停住,外面不動' },
  { id: 'B-corner', q: 'dialog:popover', input: 'points', moves: true, what: '指標停在小浮層的圓角上' },
  { id: 'B-ring', q: 'dialog:popover', input: 'points', moves: true, edge: true, what: '指標停在小浮層邊緣外側 1px 內 → 最多少第一下,不捲兩倍(連續滾也是)' },
  { id: 'B-nested', q: 'page:nested-list', input: 'points', watch: 'own', edge: true, moves: true, what: '外層浮層的清單裡再開一個浮層、指標停在內層上緣外側 1px 內 → 捲外層的清單' },
  { id: 'B-hop', q: 'page:own-parts', input: 'hop', moves: true, what: '停在底列開始捲、途中移到清單的捲軸上 → 仍捲原本的捲動區,清單不跟著動' },
  { id: 'R-free', q: 'page:popover', input: 'free', moves: true, what: '浮層開著、沒有在接手 → 整份文件沒有會擋的滾輪監聽(不拖慢別處的捲動);接手完放掉;浮層關掉連看著的也拿掉' },
  { id: 'F-leave', q: 'dialog:leave', at: '#layer-foot', moves: true, exact: true, what: '從小浮層上開始捲,浮層跟著內容離開、指標底下變成捲動區外的列 → 照樣捲完這一次' },
  { id: 'H-first', q: 'page:popover', input: 'first', moves: true, what: '停在浮層上的第一下偏左右 → 先接下來(Safari 看第一下決定整次接不接得了)' },
  { id: 'H-page', q: 'document:popover', input: 'page', moves: true, what: '整頁直向捲、錨點在橫向捲得動的區塊裡 → 指標停在浮層上與邊緣外側都照樣捲整頁' },
  { id: 'W-dialog-popover', q: 'dialog:popover', moves: true, what: '對話框裡、指標停在 Popover 上' },
  { id: 'W-dialog-nested', q: 'dialog:nested', moves: true, what: '對話框裡、指標停在 Popover 裡再開的 Popover 上' },
  { id: 'W-dialog-dropdown', q: 'dialog:dropdown', moves: true, what: '對話框裡、指標停在 DropdownMenu 上' },
  { id: 'W-dialog-hover-card', q: 'dialog:hover-card', moves: true, what: '對話框裡、指標停在 HoverCard 上' },
  { id: 'W-dialog-tooltip', q: 'dialog:tooltip', moves: true, what: '對話框裡、指標停在 Tooltip 上' },
  { id: 'W-page-popover', q: 'page:popover', moves: true, what: '頁面內部的捲動區、指標停在 Popover 上' },
  { id: 'W-page-dropdown', q: 'page:dropdown', moves: true, what: '頁面內部的捲動區、指標停在 DropdownMenu 上' },
  { id: 'W-page-hover-card', q: 'page:hover-card', moves: true, what: '頁面內部的捲動區、指標停在 HoverCard 上' },
  { id: 'W-page-tooltip', q: 'page:tooltip', moves: true, what: '頁面內部的捲動區、指標停在 Tooltip 上' },
  { id: 'W-own-footer', q: 'page:own-parts', at: '#footer', moves: true, what: '浮層裡有清單可捲、指標停在底列上 → 捲錨點所在的捲動區' },
  { id: 'W-short-dialog', q: 'dialog:short-list', moves: true, what: '對話框裡、浮層的清單沒滿(沒得捲)→ 當成沒有清單,捲錨點所在的捲動區' },
  { id: 'W-short-page', q: 'page:short-list', moves: true, what: '頁面內部的捲動區、浮層的清單沒滿 → 同上' },
  { id: 'W-own-row', q: 'dialog:own-row', moves: true, what: '浮層裡一列放不下的按鈕(只有橫向捲得動)、直的滾輪 → 捲錨點所在的捲動區' },
  { id: 'T-dialog-popover', q: 'dialog:popover', input: 'touch', moves: true, what: '對話框裡、手指在 Popover 上滑' },
  { id: 'T-page-dropdown', q: 'page:dropdown', input: 'touch', moves: true, what: '頁面內部的捲動區、手指在 DropdownMenu 上滑' },
  { id: 'N-own', q: 'dialog:own-scroll', moves: false, own: 'start', what: '浮層自己的清單還沒到底 → 只捲清單' },
  { id: 'N-own-scrollbar', q: 'page:own-parts', at: '#layer [data-orientation="vertical"]', moves: false, own: 'start', what: '指標停在清單的捲軸上 → 只捲清單' },
  { id: 'N-shift', q: 'dialog:popover', input: 'shift', moves: false, what: '按著 Shift 滾 = 橫捲 → 不直捲背景' },
  { id: 'N-modal', q: 'page:popover-modal', moves: false, what: '模態 Popover → 背景不捲' },
  { id: 'N-context-menu', q: 'page:context-menu', open: 'contextmenu', moves: false, what: '右鍵選單 → 背景不捲' },
  { id: 'E-last', q: 'page:ds-list', input: 'last', moves: false, what: '一格比清單剩下的長(往下、往上;頁面閒著、正忙)→ 清單捲到底(頂)就停,外面不動;再滾還是不動' },
  { id: 'E-last-dialog', q: 'dialog:ds-list', input: 'last', moves: false, what: '同上,對話框裡' },
  { id: 'A-list', q: 'page:own-scroll', input: 'free-start', moves: false, spots: ['mid', 'top', 'top-back', 'end'], what: '停在浮層自己的清單上開始捲(在中間、頂端、頂端往回、底端;外面捲過)→ 瀏覽器不等主執行緒,清單只捲一倍,外面不動' },
  { id: 'A-bare', q: 'bare:popover', input: 'free-start', moves: false, spots: ['none'], what: '錨點外面沒有捲動區 → 停在浮層上開始捲,瀏覽器不等主執行緒' },
  { id: 'A-shrink', q: 'page:own-parts', input: 'shrink', moves: false, what: '指標不動,清單的內容變短到沒得捲(篩選)→ 最多少第一下,之後捲外面' },
  { id: 'N-touch-none', q: 'dialog:touch-none', input: 'touch', at: '#drag', moves: false, what: '手指落在自己管手勢的零件 → 背景不捲' },
]
const POSITIVE = CASES.filter((c) => c.moves).map((c) => c.id)

/** 原始碼突變(lib/storybook-css-fixture.mjs mutate):每一種正好改一處 */
const MUTATIONS = [
  { name: 'handoff', what: '不接手(修前)', from: 'const known = anchors.has(root)', to: 'if (root) return () => {}\n  const known = anchors.has(root)', mustFail: [...POSITIVE.filter((id) => id !== 'H-page'), 'A-shrink'] },
  { name: 'own', what: '不看停在浮層自己的清單上', from: "if (overflows(el, 'y') || overflows(el, axis)) return true", to: '', mustFail: ['B-nested', 'E-wheel', 'E-touch', 'N-own', 'N-own-scrollbar', 'E-last', 'E-last-dialog', 'A-list'] },
  { name: 'scrollbar', what: '不認 ScrollArea 的捲軸', from: 'const el = scrollerAt(node)', to: 'const el = node', mustFail: ['N-own-scrollbar'] },
  { name: 'shift', what: '不看 Shift', from: 'event.shiftKey && !event.deltaX', to: 'false', mustFail: ['N-shift'] },
  { name: 'chain', what: '清單到底就往外接', from: "if (overflows(el, 'y') || overflows(el, axis)) return true", to: 'if (overflows(el, axis) && canScroll(el, axis, 1)) return true', mustFail: ['E-wheel', 'E-touch', 'E-last', 'E-last-dialog', 'A-list'] },
  { name: 'sideways', what: '橫向捲得動的也把直的留下', from: "if (overflows(el, 'y') || overflows(el, axis)) return true", to: "if (overflows(el, 'y') || overflows(el, 'x')) return true", mustFail: ['W-own-row'] },
  { name: 'steal', what: '浮層中途搶走捲動', from: 'scroller.contains(gesture.start as Node | null) || ', to: '', mustFail: ['F-own', 'F-own-mid', 'F-start'] },
  { name: 'leave', what: '接手後的下一下不接著捲', from: 'if (raw && axis === taken.axis) take(', to: 'if (false) take(', mustFail: ['B-hop', 'F-leave'] },
  { name: 'first', what: '沒得捲的第一下放過去', from: 'else if (holdsGesture(event.target, root)) event.preventDefault()', to: '', mustFail: ['H-first'] },
  { name: 'page', what: '不看整頁捲不捲得動', from: 'const page = doc.scrollingElement', to: 'const page = null as Element | null', mustFail: ['H-page'] },
  { name: 'corner', what: '只聽內容根,不含定位框', from: "parent?.hasAttribute('data-radix-popper-content-wrapper') ? parent : root", to: 'root', mustFail: ['B-corner'] },
  { name: 'strip', what: '邊緣外側不接手', from: 'if (!created.leaveEdge && !gesture.taken && onEdge(event, created.boxes)) watchEdge(doc, created)', to: '', mustFail: ['B-ring', 'B-nested'] },
  { name: 'stay', what: '指標移開不放掉邊緣那支監聽', from: "doc.addEventListener('pointermove', leave, { capture: true, passive: true })", to: '', mustFail: ['B-ring', 'B-nested'] },
  { name: 'block', what: '整份文件掛會擋的滾輪監聽(第二、三版)', from: "doc.addEventListener('wheel', onWheel, { capture: true, passive: true })", to: "doc.addEventListener('wheel', onWheel, { capture: true, passive: false })", mustFail: ['R-free', 'A-list', 'A-bare'] },
  { name: 'always', what: '停在自己的清單上也掛著會擋的(比 0.1.0-beta.167 慢)', from: "staysInside(target, root, 'y') || !reachable(root)", to: '!reachable(root)', mustFail: ['A-list'] },
  { name: 'bare', what: '外面沒有捲動區也掛著會擋的', from: ' || !reachable(root)', to: '', mustFail: ['A-bare'] },
  { name: 'ongoing', what: '不看外面那次捲動還沒完', from: 'if (!ongoing && ', to: 'if (', mustFail: ['F-own', 'F-own-mid'] },
  { name: 'rejudge', what: '清單變短後不重判', from: "['pointerover', 'wheel']", to: "['pointerover']", mustFail: ['A-shrink'] },
  { name: 'twice', what: '邊緣外側那支捲過了,接手那支再捲一次', from: '!taken?.scroller.isConnected || notOurs(event)', to: '!taken?.scroller.isConnected || event.ctrlKey || !event.cancelable', mustFail: ['B-ring'] },
  { name: 'keep', what: '接手完不放掉監聽', from: "doc.removeEventListener('wheel', onHeld, { capture: true })", to: '', mustFail: ['B-ring', 'B-nested', 'R-free'] },
  { name: 'both', what: '接手時不擋 Radix 的捲軸滾輪', from: 'if (event.target instanceof Element && onScrollbar(event.target)) event.stopPropagation()', to: '', mustFail: ['B-hop'] },
  { name: 'leak', what: '關掉的浮層不放掉監聽', from: 'if (boxes.length) return\n', to: 'if (boxes) return\n', mustFail: ['R-free'] },
  { name: 'blocked', what: '不看背景是否被擋住', from: "if (el.closest('[inert]') || getComputedStyle(el).pointerEvents === 'none') return null", to: '', mustFail: ['N-modal'] },
  { name: 'off', what: '不理會 data-scroll-handoff="off"', from: "=== 'off'", to: "=== 'never'", mustFail: ['N-context-menu'] },
  { name: 'touch', what: '不看 touch-action', from: "if (getComputedStyle(el).touchAction === 'none' || el.matches('input[type=\"range\"]')) return true", to: '', mustFail: ['N-touch-none'] },
]

function mutatorOf({ name, from, to }) {
  let hits = 0
  const mutate = (file, src) => {
    if (!file.endsWith(LIB)) return src
    hits += src.split(from).length - 1
    return src.replace(from, to)
  }
  mutate.assertApplied = () => { if (hits !== 1) throw new Error(`突變 ${name} 應正好改 1 處,實得 ${hits}`) }
  return mutate
}

requireStorybookBuild(join(STATIC, 'index.json'))
// 一路一個瀏覽器、一個分頁:沙箱參數帶 --single-process,關掉一個分頁整個瀏覽器就結束
async function openLane() {
  const browser = await launchBrowserOrSkip({}, {})
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce', hasTouch: true })
  return { browser, page, cdp: await page.context().newCDPSession(page) }
}

const STATE = () => ({
  pane: document.getElementById('pane').scrollTop,
  own: document.getElementById('own')?.scrollTop ?? null,
  scrollable: document.getElementById('pane').scrollHeight > document.getElementById('pane').clientHeight + 1,
})
const HIT = ([x, y]) => !!document.elementFromPoint(x, y)?.closest('#layer')
const centreOf = async (page, selector) => {
  const box = await page.locator(selector).boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
/** 連續兩個影格 scrollTop 不變才讀 */
const settle = (page) => page.evaluate(() => new Promise((done) => {
  const read = () => `${document.getElementById('pane').scrollTop}/${document.getElementById('own')?.scrollTop}`
  let last = read(); let still = 0
  const tick = () => { const now = read(); still = now === last ? still + 1 : 0; last = now; if (still >= 3) done(); else requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}))

/** 文件上的 wheel 監聽(CDP 讀真的註冊,不靠程式自己記的) */
async function wheelListeners(cdp) {
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' })
  const wheel = (await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId })).listeners.filter((l) => l.type === 'wheel')
  return { blocking: wheel.filter((l) => !l.passive).length, all: wheel.length }
}

/** 頁面收到的滾輪之間最長隔多久。隔到一次手勢的界線以上,後面那幾下就是新的一次手勢,量到的不是「同一次」 */
const recordWheels = (page) => page.evaluate(() => {
  if (!window.wheelTimes) addEventListener('wheel', (event) => window.wheelTimes.push(event.timeStamp), { capture: true, passive: true })
  window.wheelTimes = []
})
const longestGap = (page) => page.evaluate(() => Math.max(0, ...window.wheelTimes.slice(1).map((at, i) => at - window.wheelTimes[i])))

async function runCase({ page, cdp }, fx, c, attempt = 1) {
  const centre = (selector) => centreOf(page, selector)
  const settled = () => settle(page)
  const fail = (reason) => new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: c.q, kind: 'precondition', reason, failedRequests: [] })
  // 機器太擠,兩下滾輪隔成了兩次手勢:整格從頭再量;一直量不到同一次手勢 = 儀器失效,不判元件
  const again = (gap) => {
    if (attempt === GESTURE_TRIES) throw Object.assign(fail(`連續 ${GESTURE_TRIES} 趟都有兩下滾輪隔 ${Math.round(gap)}ms 以上(一次手勢的界線 ${GESTURE_GAP_MS}ms)`), { crowded: true })
    return runCase({ page, cdp }, fx, c, attempt + 1)
  }
  await page.mouse.move(2, 2)
  await openStory(page, `${fx.url}?case=${encodeURIComponent(c.q)}`, { waitFor: c.open ? '#anchor' : '#layer', settleFrames: 5, notFound: fx.notFound, label: `夾具 ${c.id}` })
  if (c.open) { await page.locator('#anchor').click({ button: 'right' }); await page.locator('#layer').waitFor() }
  await settled()
  const before = await page.evaluate(STATE)
  if (c.input !== 'page' && !c.q.startsWith('bare:') && !before.scrollable) throw fail('捲動區捲不動')

  if (c.input === 'points') {
    // 每一點各自從頭捲一下:少一點不動,使用者停在那一點就永遠捲不動
    const box = await page.locator('#layer').boundingBox()
    const [l, t, rr, b] = [box.x, box.y, box.x + box.width, box.y + box.height]
    const mid = [l + box.width / 2, t + box.height / 2]
    const points = c.id === 'B-corner'
      ? [0.25, 0.75].flatMap((d) => [[l + d, t + d], [rr - d, t + d], [l + d, b - d], [rr - d, b - d]])
      : c.id === 'B-nested' ? [0.4, 1].map((d) => [mid[0], t - d])
      : [0.4, 1].flatMap((d) => [[l - d, mid[1]], [rr + d, mid[1]], [mid[0], t - d], [mid[0], b + d]])
    const watch = c.watch ?? 'pane'
    if (c.watch && !(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#own'), [mid[0], t - 2]))) throw fail('內層上緣外側不是外層的清單')
    const stuck = []
    // 對話框的捲動鎖自己也掛一支會擋的 → 比的是多出來幾支
    const { blocking: base } = await wheelListeners(cdp)
    for (const [x, y] of points) {
      await page.evaluate(([id, top]) => { document.getElementById(id).scrollTop = top }, [watch, before[watch]])
      await settled()
      await page.mouse.move(x, y)
      // 邊緣外側:三下各是一次手勢(中間停到上一次結束),第一下瀏覽器捲不捲得動由它,後兩下一定要捲
      const ticks = c.edge ? 3 : 1
      for (let i = 0; i < ticks; i++) {
        await page.mouse.wheel(0, STEP_PX)
        await settled()
        if (c.edge) await page.evaluate(() => new Promise((done) => setTimeout(done, 450))) // 固定等待:讓這一次手勢結束(200ms)、接手的監聽放掉(400ms),下一下才是新的一次
      }
      const moved = (await page.evaluate(STATE))[watch] - before[watch]
      if (moved !== STEP_PX * ticks && !(c.edge && moved === STEP_PX * (ticks - 1))) stuck.push(`(${(x - l).toFixed(1)}, ${(y - t).toFixed(1)}) 捲了 ${moved}`)
    }
    let left = 0
    if (c.edge) {
      // 停一下再連續滾(每下間隔短於一次手勢):兩支接手的監聽同時掛著,同一下只准捲一次
      const reset = () => page.evaluate(([id, top]) => { document.getElementById(id).scrollTop = top }, [watch, before[watch]])
      const run = async (ticks) => {
        const from = (await page.evaluate(STATE))[watch]
        for (let i = 0; i < ticks; i++) { await page.mouse.wheel(0, EDGE_RUN_PX); await page.evaluate(() => new Promise((done) => setTimeout(done, 100))) } // 固定等待:手轉滾輪的間隔(短於手勢間隔 200ms)
        await settled()
        return (await page.evaluate(STATE))[watch] - from
      }
      await reset(); await settled()
      // 浮層跟著內容往上走:從最上面那一段開始,連續滾完還在邊緣上
      await page.mouse.move(...(c.id === 'B-nested' ? points[0] : [points[0][0], t + 4]))
      await run(1)
      await page.evaluate(() => new Promise((done) => setTimeout(done, 450))) // 固定等待:同上,讓第一下的手勢結束
      await recordWheels(page)
      const moved = await run(EDGE_RUN)
      const gap = await longestGap(page)
      if (gap >= GESTURE_GAP_MS) return again(gap)
      if (moved !== EDGE_RUN_PX * EDGE_RUN) stuck.push(`連續滾 ${EDGE_RUN} 下捲了 ${moved}(該是 ${EDGE_RUN_PX * EDGE_RUN})`)
      // 浮層跟著內容捲走了:先捲回原位,那一點才又在邊緣上
      await reset(); await settled()
      await page.mouse.move(points[0][0], points[0][1]); await page.mouse.wheel(0, STEP_PX); await settled()
      await page.mouse.move(2, 2)
      // 接手的那一次手勢自己也有計時:等它放掉
      for (const until = Date.now() + 3000; (left = (await wheelListeners(cdp)).blocking - base) && Date.now() < until;) await settled()
    }
    return { ok: !stuck.length && !left, detail: `${points.length} 點,捲不動或捲錯量的 ${stuck.length} 點${stuck.length ? `:${stuck.join('、')}` : ''}${c.edge ? `;指標移開後多出來的監聽 ${left}` : ''}` }
  }

  if (c.input === 'start') {
    await page.evaluate((step) => {
      const send = (el, x, y) => el.dispatchEvent(new WheelEvent('wheel', { deltaY: step, bubbles: true, cancelable: true, clientX: x, clientY: y }))
      const pane = document.querySelector('#pane p'); const from = pane.getBoundingClientRect(); const layer = document.getElementById('layer').getBoundingClientRect()
      if (from.y + 4 > layer.y - 40) throw new Error('起點離浮層不夠遠')
      for (let i = 0; i < 2; i++) send(pane, from.x + 4, from.y + 4)
      const list = document.getElementById('own'); const at = list.getBoundingClientRect()
      for (let i = 0; i < 4; i++) send(list.firstElementChild, at.x + at.width / 2, at.y + 8)
    }, STEP_PX)
    await settled()
    const after = await page.evaluate(STATE)
    return { ok: after.pane - before.pane === STEP_PX * 4 && after.own === before.own, detail: `捲動區 ${before.pane} → ${after.pane}、清單 ${before.own} → ${after.own}` }
  }

  if (c.input === 'hop') {
    // 同一次手勢:事件一口氣送完,不受機器快慢影響(兩邊都是程式捲的,合成事件就夠)
    await page.evaluate(([footer, bar, step]) => {
      const send = (selector) => {
        const el = document.querySelector(selector); const box = el.getBoundingClientRect()
        el.dispatchEvent(new WheelEvent('wheel', { deltaY: step, bubbles: true, cancelable: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }))
      }
      for (const selector of [footer, footer, bar, bar, bar, bar]) send(selector)
    }, ['#footer', '#layer [data-orientation="vertical"]', STEP_PX])
    await settled()
    const after = await page.evaluate(STATE)
    return { ok: after.pane - before.pane === STEP_PX * HANDOFF_STEPS && after.own === before.own, detail: `捲動區 ${before.pane} → ${after.pane}、清單 ${before.own} → ${after.own}` }
  }

  if (c.input === 'free') {
    const count = () => wheelListeners(cdp)
    const opened = await count()
    await page.mouse.move(...(await centre('#layer')))
    await page.mouse.wheel(0, STEP_PX)
    const during = await count()
    // 停手後的那一刻由程式的計時決定,等它發生;沒發生 = 逾時
    let after = await count()
    for (const until = Date.now() + 3000; after.blocking && Date.now() < until; after = await count()) await settled()
    await page.evaluate(() => window.unmountFixture())
    const closed = await count()
    // 接手中讀不到會擋的監聽 = 沒有接手,「停手後放掉」就沒有量到東西 → 算紅
    return { ok: !opened.blocking && !!during.blocking && !after.blocking && closed.all < opened.all, detail: `會擋的:開著 ${opened.blocking}、接手中 ${during.blocking}、停手後 ${after.blocking};全部:開著 ${opened.all}、關掉後 ${closed.all}` }
  }

  if (c.input === 'shrink') {
    await page.mouse.move(...(await centre('#own'))); await settled()
    // 列 = 沒有子元素的那些;ScrollArea 在外面包幾層都一樣
    await page.evaluate(() => { [...document.querySelectorAll('#own div')].filter((row) => !row.childElementCount).slice(1).forEach((row) => { row.style.display = 'none' }) })
    await settled(); const from = (await page.evaluate(STATE)).pane
    if (await page.evaluate(() => { const own = document.getElementById('own'); return own.scrollHeight > own.clientHeight + 1 })) return { ok: false, detail: '清單還捲得動' }
    const seen = []
    for (let i = 0; i < 2; i++) {
      await page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), GESTURE_GAP_MS + 50) // 固定等待:下一下是新的一次手勢
      await page.mouse.wheel(0, STEP_PX); await settled()
      seen.push((await page.evaluate(STATE)).pane)
    }
    return { ok: from === before.pane && seen[1] - seen[0] === STEP_PX, detail: `清單沒得捲之後,外面 ${from} → ${seen.join(' → ')}` }
  }

  if (c.input === 'free-start') {
    await page.evaluate(() => addEventListener('wheel', (event) => { (window.waits ??= []).push(event.cancelable) }, { capture: true, passive: true }))
    const problems = []; const seen = []
    for (const spot of c.spots) {
      const room = before.own === null ? 0 : await page.evaluate(() => { const own = document.getElementById('own'); return own.scrollHeight - own.clientHeight })
      const outer = before.own === null ? 0 : LAST_OUTER_PX
      const [from, step, want] = { none: [null, STEP_PX, null], mid: [600, STEP_PX, 600 + STEP_PX], top: [0, STEP_PX, STEP_PX], 'top-back': [0, -STEP_PX, 0], end: [room, STEP_PX, room] }[spot]
      await page.evaluate(([p, o]) => { document.getElementById('pane').scrollTop = p; const own = document.getElementById('own'); if (own) own.scrollTop = o }, [outer, from])
      await page.mouse.move(2, 2); await settled()
      await page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), GESTURE_GAP_MS * 1.5) // 固定等待:上一次手勢結束
      await page.evaluate(() => { window.waits = [] }); await page.mouse.move(...(await centre(before.own === null ? '#layer' : '#own'))); await settled()
      await page.mouse.wheel(0, step); await settled(); await page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), GESTURE_GAP_MS / 2) // 固定等待:瀏覽器自己捲的那一下送到
      const now = await page.evaluate(STATE); const [waits] = await page.evaluate(() => window.waits)
      if (waits === undefined) throw fail('沒有收到滾輪')
      seen.push(`${spot} ${waits ? '要等' : '不等'}、清單 ${from} → ${now.own}、外面 ${outer} → ${now.pane}`)
      if (waits) problems.push(`${spot} 要等主執行緒`)
      if (now.own !== want) problems.push(`${spot} 清單捲錯量`)
      if (now.pane !== outer) problems.push(`${spot} 外面不該動`)
    }
    return { ok: !problems.length, detail: [...problems, ...seen].join(';') }
  }

  if (c.input === 'last') {
    const wait = (ms) => page.evaluate((t) => new Promise((done) => setTimeout(done, t)), ms) // 固定等待:手勢之間的間隔,各處要等多久寫在呼叫的地方
    const problems = []; const seen = []
    for (const dir of [1, -1]) for (const [mode, left] of [...LAST_LEFT_PX.map((px) => ['閒', px]), ['忙', LAST_LEFT_PX[1]]]) {
      const room = await page.evaluate(([outer, rest, d]) => {
        const own = document.getElementById('own'), most = own.scrollHeight - own.clientHeight
        document.getElementById('pane').scrollTop = outer; own.scrollTop = d > 0 ? most - rest : rest
        return most
      }, [LAST_OUTER_PX, left, dir])
      await settled(); await page.mouse.move(2, 2); await page.mouse.move(...(await centre('#own')))
      await wait(GESTURE_GAP_MS * 1.5) // 固定等待:上一次手勢結束
      if (mode === '忙') await page.evaluate((ms) => { setTimeout(() => { const from = performance.now(); while (performance.now() - from < ms); }, 0) }, LAST_BUSY_MS)
      await page.mouse.wheel(0, dir * LAST_STEP_PX); await wait(LAST_BUSY_MS * 2); await settled() // 固定等待:忙完、補派、上一次手勢結束
      const first = await page.evaluate(STATE)
      await page.mouse.wheel(0, dir * LAST_STEP_PX); await wait(GESTURE_GAP_MS); await settled() // 固定等待:第二格送到
      const second = await page.evaluate(STATE)
      const end = dir > 0 ? room : 0, where = `${dir > 0 ? '往下' : '往上'}剩 ${left}、${mode}`
      seen.push(`${where}:清單 → ${first.own}、外面 ${LAST_OUTER_PX} → ${first.pane} → ${second.pane}`)
      if (first.own !== end || second.own !== end) problems.push(`${where} 清單沒有停在${dir > 0 ? '底' : '頂'}`)
      if (first.pane !== LAST_OUTER_PX || second.pane !== LAST_OUTER_PX) problems.push(`${where} 外面不該動`)
    }
    return { ok: !problems.length, detail: [...problems, ...seen].join(';') }
  }

  if (c.input === 'first') {
    await page.evaluate(() => { window.firsts = []; addEventListener('wheel', (event) => window.firsts.push(event.defaultPrevented)) })
    await page.mouse.move(...(await centre('#layer'))); await page.mouse.wheel(STEP_PX, 0); await settled()
    const firsts = await page.evaluate(() => window.firsts)
    if (firsts.length !== 1) throw fail(`應收到 1 下,實得 ${firsts.length}`)
    return { ok: firsts[0], detail: firsts[0] ? '接下' : '放過' }
  }

  if (c.input === 'page') {
    const read = () => page.evaluate(() => scrollY)
    const wide = await page.evaluate(() => { const el = document.getElementById('pane'); return el.scrollWidth > el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 && document.documentElement.scrollHeight > innerHeight + 400 })
    if (!wide) throw fail('要有只能橫向捲的區塊,而且整頁捲得動')
    const moved = {}
    for (const [name, spot] of Object.entries({ 浮層上: (b) => b.x + b.width / 2, 邊緣外側: (b) => b.x - 1 })) {
      await page.evaluate(() => scrollTo(0, 0)); await settled()
      const box = await page.locator('#layer').boundingBox()
      await page.mouse.move(spot(box), box.y + box.height / 2)
      await page.mouse.wheel(0, STEP_PX)
      // 整頁由瀏覽器自己捲(可能有動畫):等它動到位;沒動 = 逾時
      await page.waitForFunction((want) => scrollY >= want, STEP_PX - 1, { timeout: 3000 }).catch(() => {})
      moved[name] = await read()
    }
    return { ok: Object.values(moved).every((y) => Math.abs(y - STEP_PX) <= 1), detail: Object.entries(moved).map(([name, y]) => `${name} 整頁 0 → ${y}`).join('、') }
  }

  if (c.input === 'follow') {
    // 指標停在小浮層上緣再往上半格的地方:捲一格浮層就移上來蓋住它,之後的滾輪都落在它身上
    const box = await page.locator('#layer').boundingBox()
    const at = [box.x + box.width / 2, box.y - STEP_PX / 2]
    if (c.ownAt) { await page.evaluate((top) => { document.getElementById('own').scrollTop = top }, c.ownAt); await settled() }
    await page.mouse.move(...at)
    if (await page.evaluate(HIT, at)) throw fail('起點不該在浮層上')
    await recordWheels(page)
    let covered = 0
    for (let i = 0; i < HANDOFF_STEPS; i++) {
      if (await page.evaluate(HIT, at)) covered++
      await page.mouse.wheel(0, STEP_PX)
      await settled()
    }
    const gap = await longestGap(page)
    if (gap >= GESTURE_GAP_MS) return again(gap)
    if (!covered) throw fail('捲的過程中浮層沒有移到指標底下')
    const after = await page.evaluate(STATE)
    const want = STEP_PX * HANDOFF_STEPS
    return { ok: Math.abs(after.pane - before.pane - want) <= 1 && (!c.ownAt || after.own === c.ownAt), detail: `${c.ownAt ? `清單 ${c.ownAt} → ${after.own}、` : ''}捲動區 ${before.pane} → ${after.pane}(滾了 ${want};${covered} 格落在浮層上)` }
  }

  const at = await centre(c.at ?? '#layer')
  if (!(await page.evaluate(HIT, at))) throw fail('指標底下不是浮層')
  // own: 'end' 先把清單放到底,再捲;'start' 從頭捲,量到的總量短於清單可捲的長度
  if (c.own === 'end') {
    await page.evaluate(() => { const own = document.getElementById('own'); own.scrollTop = own.scrollHeight })
    await settled()
  }
  const own = await page.evaluate(() => { const el = document.getElementById('own'); return el && { top: el.scrollTop, room: el.scrollHeight - el.clientHeight } })
  if (c.own && (own.room < STEP_PX * HANDOFF_STEPS * 2 || (c.own === 'end' && own.top < own.room - 1))) throw fail('清單長度或位置不對')
  if (c.input === 'touch') {
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: at[0], y }] })
    await send('touchStart', at[1])
    for (let i = 1; i <= HANDOFF_STEPS; i++) await send('touchMove', at[1] - i * STEP_PX / 2)
    await send('touchEnd')
  } else {
    await page.mouse.move(...at)
    if (c.input === 'shift') await page.keyboard.down('Shift')
    await recordWheels(page)
    for (let i = 0; i < HANDOFF_STEPS; i++) await page.mouse.wheel(0, STEP_PX)
    if (c.input === 'shift') await page.keyboard.up('Shift')
  }
  await settled()
  // 要捲完整一次手勢的格子:兩下隔成兩次手勢時,後一次落在浮層外面、本來就不捲,整格重量
  const gap = c.exact ? await longestGap(page) : 0
  if (gap >= GESTURE_GAP_MS) return again(gap)
  const after = await page.evaluate(STATE)
  const moved = after.pane - before.pane
  const problems = []
  if (c.exact && moved !== STEP_PX * HANDOFF_STEPS) problems.push(`只捲了 ${moved}`)
  else if (c.moves ? moved < STEP_PX : moved !== 0) problems.push(c.moves ? '捲動區沒有跟著捲' : '捲動區不該動')
  if (c.own === 'start' && !(after.own > before.own)) problems.push('浮層自己的清單沒有捲')
  return { ok: !problems.length, detail: `${problems.join('、')}${problems.length ? ':' : ''}捲動區 ${before.pane} → ${after.pane}${c.own ? `、清單 ${before.own} → ${after.own}` : ''}` }
}

/** 現在的原始碼判過的每一格;途中以「沒量到」停下時,已經有的產品紅從這裡印 */
const judged = []
/** 每一種寫法(null = 現在的原始碼)各把全部格子跑一遍,分給幾個瀏覽器同時做;回傳 寫法 → 照 CASES 順序的每一格 */
async function runAll(variants) {
  const groups = [CASES.filter((c) => !SLOW_CASES.includes(c.id)), ...SLOW_CASES.map((id) => CASES.filter((c) => c.id === id))]
  const items = variants.flatMap((variant) => groups.map((cases) => ({ variant, cases })))
  // 同一種寫法只打包一次,幾件共用
  const fixtures = new Map()
  const fixtureOf = (variant) => {
    if (!fixtures.has(variant)) fixtures.set(variant, startStorybookCssFixture(STATIC, { source: SOURCE, label: '浮層捲動夾具', title: '浮層捲動夾具', ...(variant ? { mutate: mutatorOf(variant) } : {}) }))
    return fixtures.get(variant)
  }
  // 幾個瀏覽器一起跑時擠到量不到同一次手勢的格子:記下來,等其他的都跑完再一個一個單獨重量;單獨還是量不到 = 儀器失效
  const crowded = []
  const closeLane = ({ browser }) => closeBrowserBetweenRounds(browser)
  try {
    const parts = await runLanes({
      items, lanes: lanesFromArgs(process.argv, LANES), openLane, closeLane,
      run: async ({ variant, cases }, tab) => {
        const fx = await fixtureOf(variant), rows = []
        if (!variant) judged.push(rows)
        for (const c of cases) {
          try { rows.push({ ...c, ...(await runCase(tab, fx, c)) }) } catch (error) {
            if (!error.crowded) throw error
            crowded.push({ rows, c, fx })
          }
        }
        return rows
      },
    })
    if (crowded.length) await runLanes({ items: crowded, lanes: 1, openLane, closeLane, run: async ({ rows, c, fx }, tab) => { rows.push({ ...c, ...(await runCase(tab, fx, c)) }) } })
    return new Map(variants.map((variant) => {
      const rows = parts.filter((_, i) => items[i].variant === variant).flat()
      return [variant, CASES.map((c) => rows.find((row) => row.id === c.id))]
    }))
  } finally {
    await Promise.allSettled([...fixtures.values()].map(async (fx) => (await fx).stop()))
  }
}

let exitCode = 0
try {
  if (!SELFTEST) {
    const rows = (await runAll([null])).get(null)
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.what} | ${r.detail}`)
    const bad = rows.filter((r) => !r.ok).length
    console.log(bad ? `\n✗ overlay-scroll-handoff-invariant:${bad} / ${rows.length} 格不符(規格:packages/design-system/src/tokens/elevation/elevation.spec.md「在浮層上捲動」)` : `\n✅ overlay-scroll-handoff-invariant:${rows.length} 格全過`)
    exitCode = bad ? 1 : 0
  } else {
    let broken = 0
    const results = await runAll(MUTATIONS)
    for (const mutation of MUTATIONS) {
      const reds = results.get(mutation).filter((row) => !row.ok), red = reds.map((row) => row.id)
      const ok = red.length === mutation.mustFail.length && mutation.mustFail.every((id) => red.includes(id))
      if (!ok) broken++
      console.log(`${ok ? '✓' : '✗'} 破法 ${mutation.name}(${mutation.what}):紅 [${red.join(', ')}]${ok ? '' : `;應紅 [${mutation.mustFail.join(', ')}]`}`)
      // 多紅的那幾格附讀數:分得出是破法真的影響到它,還是那一格自己量得不穩
      for (const row of reds) if (!mutation.mustFail.includes(row.id)) console.log(`    多紅 ${row.id}:${row.detail}`)
    }
    if (broken) { console.error(`\n✗ overlay-scroll-handoff-invariant --selftest:${broken} 種破法的紅格不符`); exitCode = 1 }
    else printSelftestLine(`\n✓ overlay-scroll-handoff-invariant --selftest:${MUTATIONS.length} 種破法各自只讓指定的格紅`)
  }
} catch (error) {
  if (error instanceof FixtureInstrumentError) console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${error.message}(${SOURCE})`)
  else if (error instanceof StoryRenderInstrumentError) console.error(`✗ ${error.message}`)
  else throw error
  for (const r of judged.flat().filter((x) => !x.ok)) console.error(`✗ ${r.id} ${r.what} | ${r.detail}`)
  exitCode = 1
}
process.exit(exitCode)
