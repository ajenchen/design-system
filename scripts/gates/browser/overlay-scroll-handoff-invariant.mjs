#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#在浮層上捲動 「指標停在浮層上捲動、浮層自己沒得捲時,捲的是錨點所在的捲動區」
 * @gate-contract
 *   保證: 指標(滑鼠滾輪 / 手指)停在錨定浮層上捲動時(elevation.spec.md「在浮層上捲動」):
 *         F  選取後跟著文字走的小浮層:指標停在編輯區不動、一直捲,浮層移到指標底下之後照樣捲得下去(對話框裡);
 *            浮層自己有清單可捲時也一樣:從編輯區開始的那次捲動,浮層不中途搶走(Chromium 由捲動鎖定,F-own;每一下都攔得到的瀏覽器由 F-start 用合成事件量);
 *         W  Popover / DropdownMenu / HoverCard / Tooltip → 錨點所在的捲動區跟著捲,對話框內與頁面內部的捲動區各一格;浮層裡再開的浮層(對話框內);
 *            浮層有清單、指標停在底列上 → 同上;從浮層上開始捲、浮層跟著內容離開指標,也捲完這一次;
 *         H  停在浮層上的第一下偏左右(沒得捲)也先接下來;整頁自己捲得動時不接,指標停在浮層上與邊緣外側照樣捲整頁;
 *         E  浮層自己有清單可捲 → 先捲清單,到底了接著捲錨點所在的捲動區;
 *         B  指標停在小浮層的邊緣:四個圓角裡面(打到定位框)→ 每一點都捲得動;四邊外側 1px 內(瀏覽器兩套判定不一致的地方)→ 最多少第一下,之後每一下都捲、不捲兩倍,指標移開就放掉;
 *            外層浮層的清單裡再開的浮層也一樣;同一次手勢從底列移到清單的捲軸上 → 只捲原本那一個,不兩邊一起動;
 *         R  浮層開著、沒有在接手 → 整份文件沒有會擋的(非 passive)滾輪監聽,不拖慢別處的捲動;接手完放掉;浮層關掉全部拿掉;
 *         A  開始捲不用等主執行緒:停在浮層自己的清單上而且哪個方向都不用交出去、或錨點外面沒有捲動區 → 瀏覽器不等我們(那一下的 cancelable 是 false),清單只捲一倍;
 *            清單到頂、外面還捲得動:清單有自己一層而且沒有圓角裁切 → 照樣不等,往上那一下外面也接得到(A-edge);不是的 → 照舊擋(A-plain),免得多捲一格;
 *            放行的手勢接手後,指標落在瀏覽器會自己捲的地方 → 放手,瀏覽器沒接就拿回來(A-let-go);
 *            一格比清單剩下的長 → 只把清單捲到底(頂),外面不動,停一下再滾才捲外面;頁面正忙、指標剛移動過也一樣(A-last);
 *            捲到底、內容變短之後馬上接得到外面(A-end、A-shrink);手指那支在外面沒有捲動區時不掛(A-touch);
 *         T  手指在浮層上滑 → 同上(Popover 對話框內、DropdownMenu 頁面內);
 *         N  不該捲的不捲:清單還沒到底(停在清單或它的捲軸上,只捲清單)、清單宣告不外流、模態浮層的背景、右鍵選單、手指落在 touch-action: none 的零件、按著 Shift(橫捲)。
 *         捲動的是整頁(文件本身)時照瀏覽器原本的接續,DS 不管(H-page 只量沒有把它擋掉)。
 *   紅: 任一格的捲動區位移方向不符 → 指名那一格並 exit 1。修法前 F 停在浮層蓋上指標的那一刻,W / T 全部 0。
 *       `--selftest` 把原始碼弄壞再打包,各自必須讓指定的格紅、其他格照綠:
 *       (a) handoff 不接手(修前)  → F / W / E / T / B / R / H-first 紅   (b) own 不看浮層自己有沒有得捲 → B-nested、N-own、N-own-scrollbar、N-contain 紅
 *       (f) edge 清單到底也不往外接(第一版)→ E 紅   (g) steal 浮層中途搶走捲動(第一版)→ F-own、F-start 紅   (h) contain 不理會 overscroll-behavior → N-contain 紅
 *       (i) corner 只聽內容根 → B-corner 紅   (j) strip 邊緣外側不接手 → B-ring、B-nested 紅   (s) stay 指標移開不放掉 → B-ring、B-nested 紅   (t) twice 同一下捲兩次 → B-ring 紅   (k) scrollbar 不認 ScrollArea 的捲軸 → N-own-scrollbar 紅   (l) shift 不看 Shift → N-shift 紅
 *       (n) both 不擋 Radix 的捲軸滾輪 → B-hop 紅   (o) leak 關掉不放監聽、block 整份文件掛會擋的 → R-free 紅;keep 接手完不放 → R-free、B-ring、B-nested 紅
 *       (p) leave 接手後的下一下不接著捲 → F-leave、B-hop、A-let-go 紅   (q) first 沒得捲的第一下放過去 → H-first 紅   (r) page 不看整頁捲不捲得動 → H-page 紅
 *       (c) blocked 不看背景是否被擋 → N-modal 紅   (d) off 不理會 data-scroll-handoff → N-context-menu 紅   (e) touch 不看 touch-action → N-touch-none 紅
 *       (u) always 會擋的一直掛著(BL-907 修前)→ A-list、A-bare 紅   (v) ongoing 不看外面那次捲動還沒完 → F-own-mid 紅   (w) scrolled 捲動後不重判 → A-end 紅   (x) resized 大小變了不重判 → A-shrink 紅   (y) finger 手指那支一直掛著 → A-touch 紅
 *       (z) careless 不看清單有沒有自己一層 → A-plain 紅   (aa) deaf 放行的那一下不接手 → A-edge、A-let-go 紅   (bb) greedy 不放手、quitter 放手後不拿回來、blind 放手後只看原本那個 → A-let-go 紅
 *       (cc) again 清單剛被這一格捲到底,同一格又捲外面、late 不看記下位置的時間 → A-last、A-last-dialog 紅
 *   綠: 全部格相符。每一格都先確認前提:指標底下真的是那個浮層、捲動區真的捲得動、量「同一次手勢」的格子兩下滾輪沒有隔成兩次(隔開就整格重量);不成立 = INSTRUMENT-FAIL,不是通過。
 *       沒有 storybook 建置(樣式取它的 preview CSS)= MISSING-BUILD(exit 2)。
 *   量法: 夾具 scripts/test-fixtures/overlay-scroll-handoff/fixture.tsx 每次從原始碼重新打包;真滑鼠滾輪與 CDP 觸控事件(造不出真的才用合成事件:F-start、B-hop),讀 scrollTop。
 *
 *   node scripts/gates/browser/overlay-scroll-handoff-invariant.mjs [--build=<storybook 建置目錄>] [--selftest]
 */
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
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
const STEPS = 6
// @value-role: fixture — 指標停在邊緣上連續滾:每下的量要小,滾完浮層還在指標旁
const EDGE_RUN_PX = 4
const EDGE_RUN = 5
// @value-source: packages/design-system/src/lib/overlay-scroll-handoff.ts 「const WHEEL_GESTURE_GAP_MS = 200」
const GESTURE_GAP_MS = 200
// @value-role: fixture — 機器太擠、兩下滾輪隔成兩次手勢時重滾幾次;次數不參與判定,用完就是儀器失效
const GESTURE_TRIES = 5
// @value-role: fixture — 一格比清單剩下的長:真滑鼠一格約 100;外面先捲開一點,往上才有得捲;忙的時間長過一次手勢的間隔
const LAST_STEP_PX = 100
const LAST_LEFT_PX = 40
const LAST_OUTER_PX = 60
const LAST_BUSY_MS = 250
/** 自檢同時跑幾種破法 */
const SELFTEST_LANES = 3

/** moves:捲動區應該動(true)還是不動(false);own:浮層自己的捲動區應該動 */
const CASES = [
  { id: 'F-follow', q: 'dialog:popover', input: 'follow', moves: true, what: '指標停在編輯區一直捲,小浮層移到指標底下之後照樣捲得下去' },
  { id: 'F-own', q: 'dialog:own-scroll', input: 'follow', moves: true, what: '同上,小浮層自己有清單可捲 → 仍捲原本的捲動區,浮層不中途搶走' },
  { id: 'F-own-mid', q: 'dialog:own-scroll', input: 'follow', ownAt: 600, moves: true, what: '同上,清單停在中間(兩邊都還捲得動)→ 仍捲原本的捲動區,清單不動' },
  { id: 'F-start', q: 'dialog:own-scroll', input: 'start', moves: true, what: '從浮層遠處的內容開始捲、每一下都攔得到(Firefox、Safari)→ 移到浮層的清單上仍捲原本的捲動區' },
  { id: 'E-wheel', q: 'dialog:own-scroll', own: 'end', moves: true, what: '浮層自己的清單捲到底 → 接著捲錨點所在的捲動區' },
  { id: 'E-touch', q: 'dialog:own-scroll', own: 'end', input: 'touch', moves: true, what: '清單已到底、手指再滑 → 捲錨點所在的捲動區' },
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
  { id: 'W-dialog-in-dialog', q: 'dialog-in-dialog:popover', moves: true, what: '對話框裡再開的對話框、指標停在 Popover 上' },
  { id: 'E-dialog-in-dialog', q: 'dialog-in-dialog:own-scroll', own: 'end', moves: true, what: '同上,浮層自己的清單捲到底 → 接著捲錨點所在的捲動區' },
  { id: 'N-dialog-in-dialog', q: 'dialog-in-dialog:own-scroll', own: 'start', moves: false, what: '同上,清單還沒到底 → 只捲清單' },
  { id: 'W-dialog-dropdown', q: 'dialog:dropdown', moves: true, what: '對話框裡、指標停在 DropdownMenu 上' },
  { id: 'W-dialog-hover-card', q: 'dialog:hover-card', moves: true, what: '對話框裡、指標停在 HoverCard 上' },
  { id: 'W-dialog-tooltip', q: 'dialog:tooltip', moves: true, what: '對話框裡、指標停在 Tooltip 上' },
  { id: 'W-page-popover', q: 'page:popover', moves: true, what: '頁面內部的捲動區、指標停在 Popover 上' },
  { id: 'W-page-dropdown', q: 'page:dropdown', moves: true, what: '頁面內部的捲動區、指標停在 DropdownMenu 上' },
  { id: 'W-page-hover-card', q: 'page:hover-card', moves: true, what: '頁面內部的捲動區、指標停在 HoverCard 上' },
  { id: 'W-page-tooltip', q: 'page:tooltip', moves: true, what: '頁面內部的捲動區、指標停在 Tooltip 上' },
  { id: 'W-own-footer', q: 'page:own-parts', at: '#footer', moves: true, what: '浮層裡有清單可捲、指標停在底列上 → 捲錨點所在的捲動區' },
  { id: 'T-dialog-popover', q: 'dialog:popover', input: 'touch', moves: true, what: '對話框裡、手指在 Popover 上滑' },
  { id: 'T-page-dropdown', q: 'page:dropdown', input: 'touch', moves: true, what: '頁面內部的捲動區、手指在 DropdownMenu 上滑' },
  { id: 'N-own', q: 'dialog:own-scroll', moves: false, own: 'start', what: '浮層自己的清單還沒到底 → 只捲清單' },
  { id: 'N-contain', q: 'dialog:own-contain', moves: false, own: 'end', what: '清單宣告 overscroll-behavior: contain → 到底也不帶著背景跑' },
  { id: 'N-own-scrollbar', q: 'page:own-parts', at: '#layer [data-orientation="vertical"]', moves: false, own: 'start', what: '指標停在清單的捲軸上 → 只捲清單' },
  { id: 'N-shift', q: 'dialog:popover', input: 'shift', moves: false, what: '按著 Shift 滾 = 橫捲 → 不直捲背景' },
  { id: 'N-modal', q: 'page:popover-modal', moves: false, what: '模態 Popover → 背景不捲' },
  { id: 'N-context-menu', q: 'page:context-menu', open: 'contextmenu', moves: false, what: '右鍵選單 → 背景不捲' },
  { id: 'A-list', q: 'page:own-scroll', input: 'free-start', moves: false, spots: ['mid', 'top'], what: '停在浮層自己的清單上(清單在中間;或在頂端、外面也在頂端)開始捲 → 瀏覽器不等主執行緒,清單只捲一倍' },
  { id: 'A-bare', q: 'bare:popover', input: 'free-start', moves: false, spots: ['none'], what: '錨點外面沒有捲動區 → 停在浮層上開始捲,瀏覽器不等主執行緒' },
  { id: 'A-edge', q: 'page:layered-list', input: 'edge', free: true, moves: false, what: '清單有自己一層,停在頂端、外面捲過 → 往下、往上都不等;往下只捲清單,往上捲外面、只捲一倍' },
  { id: 'A-plain', q: 'page:own-scroll', input: 'edge', free: false, moves: false, what: '清單沒有自己一層(產品自己做的)→ 停在頂端照舊擋,捲的量一樣' },
  { id: 'A-let-go', q: 'near:layered-list', input: 'let-go', moves: false, what: '放行的手勢接手後,指標落在瀏覽器會自己捲的地方(原本那個或另一個捲動區)→ 放手,不兩邊一起捲;瀏覽器沒接 → 拿回來捲,不停住' },
  { id: 'A-last', q: 'page:layered-list', input: 'last', moves: false, what: '一格比清單剩下的長(往下、往上;頁面閒著、正忙、正忙而且指標剛動過)→ 只捲清單到底,外面不動;下一次才捲外面' },
  { id: 'A-last-dialog', q: 'dialog:ds-list', input: 'last', moves: false, what: '同上,對話框裡的 DS 清單' },
  { id: 'A-touch', q: 'bare:popover', input: 'finger', moves: false, what: '錨點外面沒有捲動區 → 不掛會擋的手指監聽;外面有 → 掛' },
  { id: 'A-end', q: 'page:own-scroll', input: 'rejudge', moves: false, what: '指標不動,清單被鍵盤或捲軸捲到底 → 滾輪第一下就捲外面' },
  { id: 'A-shrink', q: 'page:own-parts', input: 'rejudge', moves: false, what: '指標不動,清單的內容變短到沒得捲(篩選)→ 第一下就捲外面' },
  { id: 'E-up', q: 'page:own-scroll', input: 'up', moves: false, what: '清單停在頂端、外面捲過 → 往上捲接得到外面,連續滾與一格一格滾都只捲一倍,清單不動' },
  { id: 'N-touch-none', q: 'dialog:touch-none', input: 'touch', at: '#drag', moves: false, what: '手指落在自己管手勢的零件 → 背景不捲' },
]
const POSITIVE = CASES.filter((c) => c.moves).map((c) => c.id)

/** 原始碼突變(lib/storybook-css-fixture.mjs mutate):每一種正好改一處 */
const MUTATIONS = [
  { name: 'handoff', what: '不接手(修前)', from: 'const known = anchors.has(root)', to: 'if (root) return () => {}\n  const known = anchors.has(root)', mustFail: [...POSITIVE.filter((id) => id !== 'H-page'), 'A-touch', 'A-end', 'A-shrink', 'E-up', 'A-edge', 'A-plain', 'A-let-go', 'A-last', 'A-last-dialog'] },
  { name: 'own', what: '不看浮層自己有沒有得捲', from: 'if (overflows(el, axis) && (canScroll(el, axis, delta) || containsOverscroll(el, axis))) return true', to: '', mustFail: ['B-nested', 'N-dialog-in-dialog', 'N-own', 'N-own-scrollbar', 'N-contain', 'A-list', 'A-edge', 'A-plain', 'A-last', 'A-last-dialog'] },
  { name: 'scrollbar', what: '不認 ScrollArea 的捲軸', from: 'const el = scrollerAt(node)', to: 'const el = node', mustFail: ['N-own-scrollbar'] },
  { name: 'shift', what: '不看 Shift', from: 'event.shiftKey && !event.deltaX', to: 'false', mustFail: ['N-shift'] },
  { name: 'edge', what: '清單到底也不往外接', from: '&& (canScroll(el, axis, delta) || containsOverscroll(el, axis))', to: '', mustFail: ['E-wheel', 'E-touch', 'E-dialog-in-dialog', 'A-end', 'E-up', 'A-edge', 'A-plain', 'A-let-go', 'A-last', 'A-last-dialog'] },
  { name: 'steal', what: '浮層中途搶走捲動', from: '!startedOutside && ', to: '', mustFail: ['F-own', 'F-own-mid', 'F-start'] },
  { name: 'contain', what: '不理會 overscroll-behavior', from: '|| containsOverscroll(el, axis)))', to: '))', mustFail: ['N-contain'] },
  { name: 'leave', what: '接手後的下一下不接著捲', from: 'if (raw && axis === taken.axis && !letGo(event, gesture, axis, raw)) take(', to: 'if (false) take(', mustFail: ['B-hop', 'F-leave', 'A-let-go'] },
  { name: 'first', what: '沒得捲的第一下放過去', from: 'else if (holdsGesture(event.target, root)) event.preventDefault()', to: '', mustFail: ['H-first'] },
  { name: 'page', what: '不看整頁捲不捲得動', from: 'const page = doc.scrollingElement', to: 'const page = null as Element | null', mustFail: ['H-page'] },
  { name: 'corner', what: '只聽內容根,不含定位框', from: "parent?.hasAttribute('data-radix-popper-content-wrapper') ? parent : root", to: 'root', mustFail: ['B-corner', 'A-touch'] },
  { name: 'strip', what: '邊緣外側不接手', from: 'if (!created.leaveEdge && !gesture.taken && onEdge(event, created.boxes)) watchEdge(doc, created)', to: '', mustFail: ['B-ring', 'B-nested'] },
  { name: 'stay', what: '指標移開不放掉邊緣那支監聽', from: "doc.addEventListener('pointermove', leave, { capture: true, passive: true })", to: '', mustFail: ['B-ring', 'B-nested'] },
  { name: 'block', what: '整份文件掛會擋的滾輪監聽(第二、三版)', from: "doc.addEventListener('wheel', onWheel, { capture: true, passive: true })", to: "doc.addEventListener('wheel', onWheel, { capture: true, passive: false })", mustFail: ['R-free', 'A-list', 'A-bare', 'A-edge'] },
  { name: 'twice', what: '邊緣外側那支捲過了,接手那支再捲一次', from: '!taken?.scroller.isConnected || event.defaultPrevented ||', to: '!taken?.scroller.isConnected ||', mustFail: ['B-ring'] },
  { name: 'keep', what: '接手完不放掉監聽', from: "doc.removeEventListener('wheel', onHeld, { capture: true })", to: '', mustFail: ['B-ring', 'B-nested', 'R-free'] },
  { name: 'both', what: '接手時不擋 Radix 的捲軸滾輪', from: 'if (event.target instanceof Element && onScrollbar(event.target)) event.stopPropagation()', to: '', mustFail: ['B-hop'] },
  { name: 'leak', what: '關掉的浮層不放掉監聽', from: 'if (boxes.length) return\n', to: 'if (boxes) return\n', mustFail: ['R-free'] },
  { name: 'blocked', what: '不看背景是否被擋住', from: "if (el.closest('[inert]') || getComputedStyle(el).pointerEvents === 'none') return null", to: '', mustFail: ['N-modal'] },
  { name: 'off', what: '不理會 data-scroll-handoff="off"', from: "=== 'off'", to: "=== 'never'", mustFail: ['N-context-menu'] },
  { name: 'always', what: '會擋的一直掛著(BL-907 修前)', from: 'blocking = mustBlock(root, target, ongoing)', to: 'blocking = !isOff(root)', mustFail: ['A-list', 'A-bare', 'A-edge'] },
  { name: 'ongoing', what: '不看外面那次捲動還沒完', from: '(rest > 0 && !box.contains(gesture.start as Node | null))', to: 'false', mustFail: ['F-own-mid'] },
  { name: 'scrolled', what: '捲動後不重判', from: "doc.addEventListener('scroll', judge, { capture: true, passive: true })", to: '', mustFail: ['A-end'] },
  { name: 'resized', what: '大小變了不重判', from: 'const sizes = new ResizeObserver(judge)', to: 'const sizes = new ResizeObserver(() => {})', mustFail: ['A-shrink'] },
  { name: 'careless', what: '不看清單有沒有自己一層', from: "if (!list && !style.willChange.includes('scroll-position')) return false", to: 'if (root) return true', mustFail: ['A-plain'] },
  { name: 'deaf', what: '放行的那一下不接手', from: 'if ((!blocking || !event.cancelable) && !event.defaultPrevented', to: 'if (false && !event.defaultPrevented', mustFail: ['A-edge', 'A-let-go', 'A-last', 'A-last-dialog'] },
  { name: 'greedy', what: '接手後不放手', from: "if (event.cancelable || taken?.free !== 'watch') return false", to: 'if (taken) return false', mustFail: ['A-let-go'] },
  { name: 'quitter', what: '放手後瀏覽器沒接也不拿回來', from: 'if (event.timeStamp - taken.left.at < LET_GO_MS) return true', to: 'if (taken.left) return true', mustFail: ['A-let-go'] },
  { name: 'blind', what: '放手後只看原本那個動了沒', from: 'if (!taken.left.positions.has(el))', to: 'if (!el)', mustFail: ['A-let-go'] },
  { name: 'again', what: '清單剛被這一格捲到底,同一格又捲外面', from: ' || scrolledBy(event, axis)', to: '', mustFail: ['A-last', 'A-last-dialog'] },
  { name: 'late', what: '不看記下位置的時間', from: 'if (!event.cancelable && (!seen || seen.since >= event.timeStamp)) return true', to: '', mustFail: ['A-last', 'A-last-dialog'] },
  { name: 'finger', what: '手指那支一直掛著', from: "!isOff(root) && [...outward(root)].some((el) => isScroller(el, 'x') || isScroller(el, 'y'))", to: '!isOff(root)', mustFail: ['A-touch'] },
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
const browsers = []
async function openPage() {
  const browser = await launchBrowserOrSkip({}, {})
  browsers.push(browser)
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce', hasTouch: true })
  return { page, cdp: await page.context().newCDPSession(page) }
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
    if (attempt === GESTURE_TRIES) throw fail(`連續 ${GESTURE_TRIES} 趟都有兩下滾輪隔 ${Math.round(gap)}ms 以上(一次手勢的界線 ${GESTURE_GAP_MS}ms)`)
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
    return { ok: after.pane - before.pane === STEP_PX * STEPS && after.own === before.own, detail: `捲動區 ${before.pane} → ${after.pane}、清單 ${before.own} → ${after.own}` }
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

  if (c.input === 'finger') {
    // 讀定位框上真的註冊了幾支會擋的 touchmove(同一格外面有捲動區時要讀得到,不然就是讀法壞了)
    const count = async () => {
      const { result } = await cdp.send('Runtime.evaluate', { expression: "document.getElementById('layer').closest('[data-radix-popper-content-wrapper]')" })
      return (await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId })).listeners.filter((l) => l.type === 'touchmove' && !l.passive).length
    }
    const bare = await count()
    await openStory(page, `${fx.url}?case=${encodeURIComponent('page:popover')}`, { waitFor: '#layer', settleFrames: 5, notFound: fx.notFound, label: `夾具 ${c.id}` })
    const paned = await count()
    return { ok: bare === 0 && paned === 1, detail: `會擋的手指監聽:外面沒有捲動區 ${bare} 支、有 ${paned} 支` }
  }

  if (c.input === 'edge') {
    await page.evaluate(() => addEventListener('wheel', (event) => { (window.waits ??= []).push(event.cancelable) }, { capture: true, passive: true }))
    const problems = []; const seen = []
    for (const [name, step] of [['往下', STEP_PX], ['往上', -STEP_PX]]) {
      await page.evaluate((top) => { document.getElementById('pane').scrollTop = top; document.getElementById('own').scrollTop = 0 }, STEP_PX * 1.5)
      await page.mouse.move(2, 2); await page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), GESTURE_GAP_MS * 3) // 固定等待:上一次接手的監聽放掉
      await page.evaluate(() => { window.waits = [] }); await page.mouse.move(...(await centre('#own'))); await settled()
      await page.mouse.wheel(0, step); await settled()
      const now = await page.evaluate(STATE); const [waits] = await page.evaluate(() => window.waits)
      const want = step > 0 ? { pane: STEP_PX * 1.5, own: STEP_PX } : { pane: STEP_PX * 0.5, own: 0 }
      seen.push(`${name}${waits ? '要等' : '不等'}、外面 ${STEP_PX * 1.5} → ${now.pane}、清單 0 → ${now.own}`)
      if (waits === c.free) problems.push(`${name}${waits ? '要等主執行緒' : '沒有擋'}`)
      if (now.pane !== want.pane || now.own !== want.own) problems.push(`${name}捲錯量`)
    }
    return { ok: !problems.length, detail: [...problems, ...seen].join(';') }
  }

  if (c.input === 'let-go') {
    // 合成的不能取消的事件 = 瀏覽器放行的手勢;它們自己不會捲,瀏覽器有沒有接手由這裡決定
    const start = 60
    const send = (selector) => page.evaluate(([sel, step]) => document.querySelector(sel).dispatchEvent(new WheelEvent('wheel', { deltaY: -step, bubbles: true, cancelable: false })), [selector, EDGE_RUN_PX])
    const wait = (ms) => page.evaluate((t) => new Promise((done) => setTimeout(done, t)), ms) // 固定等待:手勢的分界看的就是兩下滾輪隔多久
    const pane = async () => (await page.evaluate(STATE)).pane
    const reset = async () => { await page.evaluate((top) => { document.getElementById('pane').scrollTop = top }, start); await wait(GESTURE_GAP_MS * 3); await page.mouse.move(...(await centre('#own'))); await settled(); await send('#own > div') } // 固定等待:上一次手勢結束
    await reset(); const taken = await pane()
    await send('#pane p'); const left = await pane()
    // 瀏覽器接走了(捲了 10)→ 之後都不插手
    await page.evaluate(() => { document.getElementById('pane').scrollTop -= 10 }); for (let i = 0; i < 4; i++) { await wait(40); await send('#pane p') }
    const native = await pane()
    // 瀏覽器一直沒動 → 拿回來捲
    await page.mouse.move(2, 2); await reset(); for (let i = 0; i < 6; i++) { await send('#pane p'); await wait(40) }
    const back = await pane()
    // 指標落在另一個捲動區,瀏覽器捲的是它 → 原本那個不可以跟著動
    await page.mouse.move(2, 2); await reset(); await send('#other > div'); await page.evaluate(() => { document.getElementById('other').scrollTop -= 10 })
    for (let i = 0; i < 4; i++) { await wait(40); await send('#other > div') }
    const beside = await pane()
    const ok = taken === start - EDGE_RUN_PX && left === taken && native === left - 10 && back < taken && beside === taken
    return { ok, detail: `接手 ${start} → ${taken};放手後 ${left};瀏覽器捲 10 之後 ${native};瀏覽器沒接 ${start} → ${back};瀏覽器捲另一個時 ${start} → ${beside}` }
  }

  if (c.input === 'rejudge') {
    // A-end 只留一塊很高的內容:捲的時候指標底下一直是同一個元素(換了元素會另外重判,就量不到「捲動後重判」)
    await page.evaluate((shrink) => { if (!shrink) [...document.getElementById('own').children].forEach((row, i) => { row.style.cssText = i ? 'display:none' : 'height:2000px' }) }, c.id === 'A-shrink')
    await page.evaluate((shrink) => { document.getElementById('own').scrollTop = shrink ? 0 : 300 }, c.id === 'A-shrink')
    await page.mouse.move(...(await centre('#own'))); await settled()
    await page.evaluate((shrink) => {
      const own = document.getElementById('own')
      // 列 = 沒有子元素的那些;ScrollArea 在外面包幾層都一樣
      if (shrink) [...own.querySelectorAll('div')].filter((row) => !row.childElementCount).slice(1).forEach((row) => { row.style.display = 'none' })
      else own.scrollTop = own.scrollHeight
    }, c.id === 'A-shrink')
    await settled(); const from = (await page.evaluate(STATE)).pane
    if (await page.evaluate(() => { const own = document.getElementById('own'); return own.scrollTop < own.scrollHeight - own.clientHeight - 1 })) return { ok: false, detail: `清單沒有捲到底(外面 ${before.pane} → ${from})` }
    await page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), GESTURE_GAP_MS + 50) // 固定等待:下一下是新的一次手勢
    await page.mouse.wheel(0, STEP_PX); await settled()
    const now = (await page.evaluate(STATE)).pane
    return { ok: from === before.pane && now - from === STEP_PX, detail: `清單沒得捲之後,外面 ${from} → ${now}` }
  }

  if (c.input === 'free-start' || c.input === 'up') {
    const wait = (ms) => page.evaluate((t) => new Promise((done) => setTimeout(done, t)), ms) // 固定等待:手勢之間的間隔,各處要等多久寫在呼叫的地方
    const put = async (pane, own) => { await page.evaluate(([p, o]) => { document.getElementById('pane').scrollTop = p; const el = document.getElementById('own'); if (el) el.scrollTop = o }, [pane, own]); await settled() }
    const firsts = () => page.evaluate(() => window.waits)
    await page.evaluate(() => addEventListener('wheel', (event) => { (window.waits ??= []).push(event.cancelable) }, { capture: true, passive: true }))
    const enter = async () => { await page.evaluate(() => { window.waits = [] }); await page.mouse.move(2, 2); await page.mouse.move(...(await centre(before.own === null ? '#layer' : '#own'))); await settled() }
    const problems = []; const seen = []
    if (c.input === 'free-start') {
      for (const spot of c.spots) {
        const from = { mid: [STEP_PX, 600], top: [0, 0], none: [0, 0] }[spot]
        await put(...from); await enter()
        await page.mouse.wheel(0, STEP_PX); await settled(); await wait(100) // 固定等待:瀏覽器自己捲的那一下送到
        const now = await page.evaluate(STATE); const [waits] = await firsts()
        if (waits === undefined) throw fail('沒有收到滾輪')
        seen.push(`${spot} ${waits ? '要等' : '不等'}、清單 ${from[1]} → ${now.own}、外面 ${from[0]} → ${now.pane}`)
        if (waits) problems.push(`${spot} 要等主執行緒`)
        if (now.own !== null && now.own - from[1] !== STEP_PX) problems.push(`${spot} 清單捲錯量`)
        if (now.pane !== from[0]) problems.push(`${spot} 外面不該動`)
      }
    } else if (c.input === 'up') {
      // 間隔 100 = 同一次手勢;300 = 每一下都是新的一次
      for (const gap of [100, 300]) {
        await put(STEP_PX * 1.5, 0); await enter()
        for (let i = 0; i < EDGE_RUN; i++) { await page.mouse.wheel(0, -EDGE_RUN_PX); await wait(gap) } // 固定等待:手轉滾輪的間隔
        await settled()
        const now = await page.evaluate(STATE)
        seen.push(`每 ${gap}ms 一下:外面 ${STEP_PX * 1.5} → ${now.pane}`)
        if (now.pane !== STEP_PX * 1.5 - EDGE_RUN_PX * EDGE_RUN || now.own !== 0) problems.push(`每 ${gap}ms 一下捲錯量`)
      }
    }
    return { ok: !problems.length, detail: [...problems, ...seen].join(';') }
  }

  if (c.input === 'last') {
    const wait = (ms) => page.evaluate((t) => new Promise((done) => setTimeout(done, t)), ms) // 固定等待:手勢之間的間隔,各處要等多久寫在呼叫的地方
    const problems = []; const seen = []
    for (const dir of [1, -1]) for (const mode of ['閒', '忙', '忙而且指標剛動過']) {
      const room = await page.evaluate(([outer, left, d]) => {
        const own = document.getElementById('own'), most = own.scrollHeight - own.clientHeight
        document.getElementById('pane').scrollTop = outer; own.scrollTop = d > 0 ? most - left : left
        return most
      }, [LAST_OUTER_PX, LAST_LEFT_PX, dir])
      await settled(); await page.mouse.move(2, 2)
      const [x, y] = await centre('#own')
      await page.mouse.move(x, y); await wait(GESTURE_GAP_MS * 1.5) // 固定等待:上一次手勢結束、清單的監聽重判完
      if (mode !== '閒') await page.evaluate((ms) => { setTimeout(() => { const from = performance.now(); while (performance.now() - from < ms); }, 0) }, LAST_BUSY_MS)
      // 忙的時候移動不等它回來:要跟下一格滾輪在同一次補派裡送到
      const moved = mode === '忙而且指標剛動過' ? page.mouse.move(x, y + 30) : null
      await page.mouse.wheel(0, dir * LAST_STEP_PX); await moved
      await wait(LAST_BUSY_MS * 2); await settled() // 固定等待:忙完、補派、上一次手勢結束
      const first = await page.evaluate(STATE)
      await page.mouse.wheel(0, dir * LAST_STEP_PX); await wait(GESTURE_GAP_MS); await settled() // 固定等待:第二格送到
      const second = await page.evaluate(STATE)
      const end = dir > 0 ? room : 0, where = `${dir > 0 ? '往下' : '往上'}、${mode}`
      seen.push(`${where}:清單 → ${first.own}、外面 ${LAST_OUTER_PX} → ${first.pane} → ${second.pane}`)
      if (first.own !== end) problems.push(`${where} 清單沒有捲到${dir > 0 ? '底' : '頂'}`)
      if (first.pane !== LAST_OUTER_PX) problems.push(`${where} 同一格也捲了外面`)
      if (second.pane !== Math.max(0, LAST_OUTER_PX + dir * LAST_STEP_PX) || second.own !== end) problems.push(`${where} 下一次沒有捲外面`)
    }
    // 忙完一次補派:滾輪產生 → 瀏覽器捲完 → 指標移動先送到(這時記下的已經是捲完的位置)→ 滾輪才送到。真輸入排不出固定的先後,用合成事件
    const late = await page.evaluate(async ([outer, left, step, gap]) => {
      const own = document.getElementById('own'), pane = document.getElementById('pane'), rows = own.querySelectorAll('div > div')
      const pause = (ms) => new Promise((done) => setTimeout(done, ms))
      pane.scrollTop = outer; own.scrollTop = own.scrollHeight - own.clientHeight - left; await pause(gap * 2)
      const tick = new WheelEvent('wheel', { deltaY: step, bubbles: true, cancelable: false }); await pause(5)
      own.scrollTop = own.scrollHeight
      rows[rows.length - 1].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
      rows[rows.length - 1].dispatchEvent(tick); await pause(gap)
      return pane.scrollTop
    }, [LAST_OUTER_PX, LAST_LEFT_PX, LAST_STEP_PX, GESTURE_GAP_MS])
    seen.push(`補派:外面 ${LAST_OUTER_PX} → ${late}`)
    if (late !== LAST_OUTER_PX) problems.push('指標移動比滾輪先補派時,同一格也捲了外面')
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
    for (let i = 0; i < STEPS; i++) {
      if (await page.evaluate(HIT, at)) covered++
      await page.mouse.wheel(0, STEP_PX)
      await settled()
    }
    const gap = await longestGap(page)
    if (gap >= GESTURE_GAP_MS) return again(gap)
    if (!covered) throw fail('捲的過程中浮層沒有移到指標底下')
    const after = await page.evaluate(STATE)
    const want = STEP_PX * STEPS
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
  if (c.own && (own.room < STEP_PX * STEPS * 2 || (c.own === 'end' && own.top < own.room - 1))) throw fail('清單長度或位置不對')
  if (c.input === 'touch') {
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: at[0], y }] })
    await send('touchStart', at[1])
    for (let i = 1; i <= STEPS; i++) await send('touchMove', at[1] - i * STEP_PX / 2)
    await send('touchEnd')
  } else {
    await page.mouse.move(...at)
    if (c.input === 'shift') await page.keyboard.down('Shift')
    for (let i = 0; i < STEPS; i++) await page.mouse.wheel(0, STEP_PX)
    if (c.input === 'shift') await page.keyboard.up('Shift')
  }
  await settled()
  const after = await page.evaluate(STATE)
  const moved = after.pane - before.pane
  const problems = []
  if (c.exact && moved !== STEP_PX * STEPS) problems.push(`只捲了 ${moved}`)
  else if (c.moves ? moved < STEP_PX : moved !== 0) problems.push(c.moves ? '捲動區沒有跟著捲' : '捲動區不該動')
  if (c.own === 'start' && !(after.own > before.own)) problems.push('浮層自己的清單沒有捲')
  return { ok: !problems.length, detail: `${problems.join('、')}${problems.length ? ':' : ''}捲動區 ${before.pane} → ${after.pane}${c.own ? `、清單 ${before.own} → ${after.own}` : ''}` }
}

async function runAll(tab, mutation) {
  const fx = await startStorybookCssFixture(STATIC, { source: SOURCE, label: '浮層捲動夾具', title: '浮層捲動夾具', ...(mutation ? { mutate: mutatorOf(mutation) } : {}) })
  try {
    const rows = []
    for (const c of CASES) rows.push({ ...c, ...(await runCase(tab, fx, c)) })
    return rows
  } finally { await fx.stop() }
}

let exitCode = 0
try {
  if (!SELFTEST) {
    const rows = await runAll(await openPage())
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.what} | ${r.detail}`)
    const bad = rows.filter((r) => !r.ok).length
    console.log(bad ? `\n✗ overlay-scroll-handoff-invariant:${bad} / ${rows.length} 格不符(規格:packages/design-system/src/tokens/elevation/elevation.spec.md「在浮層上捲動」)` : `\n✅ overlay-scroll-handoff-invariant:${rows.length} 格全過`)
    exitCode = bad ? 1 : 0
  } else {
    let broken = 0
    // 每種破法各自一份夾具,分幾路同時跑
    const reds = new Map()
    const queue = [...MUTATIONS]
    await Promise.all(Array.from({ length: SELFTEST_LANES }, async () => {
      const tab = await openPage()
      for (let m = queue.shift(); m; m = queue.shift()) reds.set(m, (await runAll(tab, m)).filter((row) => !row.ok))
    }))
    for (const mutation of MUTATIONS) {
      const red = reds.get(mutation).map((row) => row.id)
      const ok = red.length === mutation.mustFail.length && mutation.mustFail.every((id) => red.includes(id))
      if (!ok) broken++
      console.log(`${ok ? '✓' : '✗'} 破法 ${mutation.name}(${mutation.what}):紅 [${red.join(', ')}]${ok ? '' : `;應紅 [${mutation.mustFail.join(', ')}]`}`)
      // 多紅的那幾格附讀數:分得出是破法真的影響到它,還是那一格自己量得不穩
      for (const row of reds.get(mutation)) if (!mutation.mustFail.includes(row.id)) console.log(`    多紅 ${row.id}:${row.detail}`)
    }
    if (broken) { console.error(`\n✗ overlay-scroll-handoff-invariant --selftest:${broken} 種破法的紅格不符`); exitCode = 1 }
    else printSelftestLine(`\n✓ overlay-scroll-handoff-invariant --selftest:${MUTATIONS.length} 種破法各自只讓指定的格紅`)
  }
} catch (error) {
  if (error instanceof FixtureInstrumentError) console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${error.message}(${SOURCE})`)
  else if (error instanceof StoryRenderInstrumentError) console.error(`✗ ${error.message}`)
  else throw error
  exitCode = 1
} finally {
  await Promise.all(browsers.map((browser) => browser.close()))
}
process.exit(exitCode)
