#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「**旁邊的內容把表格推走時,把手跟著那一列**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「**捲動即藏、真實移動才顯**:任何捲動(body、釘選面板、頁面、resize)一發生,正在畫的把手**立即**隱藏」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「24px 把手置中於列中心,上下任一邊超出可視帶就不顯示(部分露出的列沒有把手,捲進一點就有);把手永遠不出現在 body 可視帶之外。」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「**整顆放得進 body 可視帶才顯示**:可視帶 = 表身捲動盒的 client box 扣掉盒裡黏頂的表頭(不含水平捲軸;傳統 17px 捲軸下把手不得坐在捲軌上、也不得疊在表頭上)。」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「按 Esc 取消、拖影拿掉後,滑鼠停在哪一列,哪一列就亮、出把手,不用先離開再回來」
 *   本閘的量法跟著改:可視帶上緣 = 盒內黏頂表頭下緣、列取每列中間 lane 的 row(geometry);判定式不變
 * DataTable 列拖曳把手「可視帶 + 捲動閂鎖」閘(2026-09-10 取代 2026-09-09 的 clip-path 閘;檔名沿用,CI 已接)
 *
 * user 2026-09-09:「drag button 出現在 table body 的垂直可視範圍之外是合理的嗎?」→ 把手不得出現在 body 可視帶之外。
 * user 2026-09-10:「這樣的效果看起來好醜,drag button會直接被裁掉…jira在捲動table的時候會把drag button藏起來直到滑鼠再次滑到其他table row」
 *   → 不再用 clip-path 把 24px chip 切成殘片;捲動即藏、指標真的移動才顯;整顆放得進可視帶才顯示。
 * 規範:data-table.spec.md「捲動與可視帶」。
 *
 * 量法(真實 DOM,不是 attribute):
 *   P0 hover 一條完整可見的列 → 把手顯示、無 clip-path、中心 = 列中心(±1px)、整顆在可視帶內
 *   P1a 捲到該列一半滑進表頭底下、指標不動 → 沒有任何把手在畫(閂鎖)
 *   P1b 指標移 1px(仍在那條半露的列上)→ 仍沒有把手(放不進可視帶)
 *   P1c 指標移到一條完整可見的列 → 把手回來、中心 = 該列中心
 *   P2 捲到整列滑出、指標不動 → 沒有把手
 *   P3 傳統 17px 捲軸幾何(Windows;headless 預設 --hide-scrollbars 量不到,要拿掉再用根規則造捲軸):
 *      把列捲到「列中心在 client 底上方 6px」→ 指標移過去 → 沒有把手(chip 會坐到捲軌上);再捲 10px 讓它放得進 → 有把手且底 ≤ client 底
 *   (2026-11-26,workspace F 組 F3:把手是 position:fixed,祖先帶 transform / translate 時定位基準換成那個祖先 —— 修前用視窗座標,
 *    偏出祖先原點,實測 +256 / +30;P0 原本只比 y,所以 x 偏了也綠)
 *   P0 另比 x:把手中心 x = `[data-data-table-outer]` 左框(±1px)
 *   P4  同一則 story,#storybook-root 加 `transform: translateZ(0)` 並位移(左 240 / 上 30)→ hover 完整可見的列 → 中心 = 表格左框、列中心(±1px)
 *   P4b 同上,改用獨立的 `translate` 屬性(DS Dialog 置中用的就是它)
 *   P5  真的 DS Dialog(test-only story「列拖曳把手(對話框內)」,size="sm"、跟內容長(當時寫 rowHeight="hug";0.1.0-beta.160 起只有這一套),照 workspace 設定)→ 同 P4 斷言
 *   修前建置跑 P0x / P4 / P4b / P5 必紅,修後必綠(對照組實跑結果記在 commit)。把手選擇器 = `[data-row-drag-handle]`(不再靠 aria-label 文字)。
 *   (2026-12-26:把手畫出來之後才開始聽「捲動了,收起來」→ 剛出現就捲動時沒人叫它收,停在原處直到指標再動。慢機器連續快捲、中間小幅動滑鼠才碰得到)
 *   P6  把手掛進 DOM 那一刻多花 20ms,再於同一個工作結束時送出捲動事件 → 沒有把手。React 的排程器一個工作做滿 5ms 才讓出
 *       (react-dom 帶的 scheduler,frameYieldMs = 5):沒滿,useEffect 緊接著跑完、看不到空檔;滿了就留到下一個工作,捲動便先到。
 *       固定讓它做滿,快慢機器都是同一個順序
 *       兩個底層條件:0.1.0-beta.167 的 Radix(tooltip 1.4.x)每次掛上都多排一次同步重畫,React 順手把 useEffect 一起跑完,這個空檔被蓋住;
 *       1.5.x 不再多畫才露出來。所以裝的要是鎖檔的版本 —— 裝到舊版 Radix,修前建置也會綠
 *   P6c 空檔本身還在(對照,每次都跑):同一套拖慢放在只有 React 的小元件上 —— 用 useEffect 開始聽的必須晚到,用 useLayoutEffect 的必須趕上。
 *       React 改了讓出的門檻、或這裡拖得不夠久,useEffect 那個也會趕上:P6 從此分不出好壞、永遠綠,所以報儀器失效(紅)
 *   P6b 指標再動 → 把手回來、中心 = 列中心(證明 P6 不是把手從沒出現過)。修前建置 P6 必紅
 *   P7  滑到甲列(把手排了、還沒畫)→ 捲動 → 滑到乙列 → 指標再動 → 只有乙列一顆把手。補「收起來」時若看的是「已經畫上去沒有」,
 *       甲列會被略過,它的把手隨後畫出來就再也沒人收(平常速度連續移動、捲動,16 次約 2 次;0.1.0-beta.167 就有)。
 *       整串在同一個工作裡送完,React 一定還沒畫,快慢機器同一個順序。修前建置 P7 必紅
 *   P8  滑鼠停在把手上捲表格 → 再移到別列 → 只有那一列一顆把手。把手收起 = 滑鼠離開把手 → 重設監聽時若把排著的補量丟掉,
 *       舊把手就再也沒人收(平常速度 24 次 9 次;0.1.0-beta.167 停在把手上捲不動表格,碰不到)。修前建置 P8 必紅
 *   P9  捲動與滑鼠移動落在同一個工作裡(收起來、馬上又放開)→ 把手還在、可以點,在同一列再動也在。收起是直接改 DOM,放開太快時 React
 *       前後算出來的值一樣、不寫回去,把手就停在看不見,離開那一列再回來才有。修前建置 P9 必紅(5 次 5 次;0.1.0-beta.167 也是)
 *   P10 對話框裡沒有自己捲軸的表格,停在把手上滾 → 對話框內容照捲,距離跟停在列上一樣;表格有自己的捲軸、已經捲到底時也輪到外面。
 *       把手是 position: fixed,瀏覽器往外找捲動範圍時跳過對話框內容。修前建置兩條必紅(捲 0px)
 *   P11 停在列上一次捲很多、整批列換掉,指標不動 → 沒有把手;指標再動 → 底下那一列的把手出來。舊列全部卸下的那一刻若把「正在捲」清掉,
 *       新的一列就冒出把手(真滾輪捲 700–900px 會碰到)。修前建置 P11 必紅
 *   P12 停在列上用真滾輪一次捲 300 / 486 / 600px,指標不動 → 沒有把手。瀏覽器先補發滑鼠事件(列先熄)、再送捲動事件;只在「捲動那一刻有列亮著」
 *       才收的話會漏(把「一捲就收」改回只認亮著的列實跑:三種距離至少紅一種)
 *   P13 拖列到一半,最後一下往左上移、壓到別列上,停住按 Esc → 指標底下那一列亮、把手在它上面(BL-1269)。拖影在指標右下方:往左上移時指標先壓到列,
 *       那次「滑進來」在拖曳中不算,Esc 後瀏覽器不會補送,那一列要離開再回來才會亮。前提(指標真的先壓到那一列、拖影還蓋著指標)每次都驗。
 *       修前建置 P13 必紅(20 次 20 次;0.1.0-beta.167 也是)
 *   P14 停在列上不動,旁邊的內容把表格推走(上方多 10 / 1px、左邊多 12px)→ 把手還在那一列中線、表格左緣上。推動不發捲動、也不發視窗改大小,
 *       只聽那兩種就停在舊位置。P14b 量「停著不動時不重新掛」,含整個被裁掉;也量視窗變大(右、下邊的圈會跟著變大,不重圈就收不到)、只露一點時整塊被推、外框長高後再被推 —— BL-1334 前兩版各漏過,把對應那一段拿掉就紅。修前建置 P14 必紅(0.1.0-beta.167 也是)
 * `--selftest`:注入 `opacity:1 / pointer-events:auto !important` 讓所有把手強制顯示 → P1a / P1b / P2 / P3 / P6 / P7 / P8 / P13(另把亮著的標記拿掉)/ P14(另把 IntersectionObserver 換成不動作的)必須紅(儀器先證明會紅);P11 / P12 捲完那一刻舊列都卸下、沒有把手可以強制,對照 = 修前建置與改壞的建置(見各條),這一車道照判綠;P9 / P10 量的是「把手在、捲得動」,強制顯示弄不紅,對照組另跑一次把那件事弄壞(P9 把手壓成看不見、P10 滾輪在把手上先被吃掉)。
 *   node scripts/gates/browser/data-table-handle-clip-invariant.mjs [--static=<dir>] [--selftest]
 *
 * 開 story(2026-09-25 起)走 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作):Storybook 回報渲染完成(含 play)
 * + render-health + 列出現 + 注入 17px 捲軸之後版面連續靜止 N 個影格才開始量。原本是 `load` + 等列 + 固定睡 600ms。
 * story 開不起來(chunk 404、渲染拋錯、等不到列)→ **儀器失效**:點名 story、附 Storybook 錯誤原文與同源 404 帳本,exit 1;
 * 不是產品裁決,也不會被當成通過(不用 exit 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 2 讀成「缺前置 → 略過」)。
 * 量測中途的固定等待(捲動後 250ms、移動指標後 450ms)不是「已渲染」的代理,是等互動本身的後果(見各處註解),保留。
 */
import { statSync } from 'node:fs'
import { join, dirname, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError, requireStorybookBuild, requireFreshStorybookBuild, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { bundleDsHarness, mountHarness } from '../../lib/ds-source-harness.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3)
const SELFTEST = process.argv.includes('--selftest')
const staticArg = arg('static')
const STATIC = staticArg ? (isAbsolute(staticArg) ? staticArg : join(process.cwd(), staticArg)) : join(REPO, 'storybook-static')
const STORY = arg('story') ?? 'design-system-components-datatable-展示--roadmap-all-in-one'
requireStorybookBuild(join(STATIC, 'index.json'))
// stale-build 守衛:預設目錄的 build 必須比 data-table.tsx 新(指定 --static 的並行工作者自己負責)
// —— lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
if (!staticArg) requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/DataTable/data-table.tsx'])

// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const printNotFound = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
let fail = 0
const check = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) fail++ }
// 期望值在對照組反轉:對照組把把手全部強制顯示,「不該有把手」的斷言必須紅
const expect = (name, ok, flipInSelftest, detail) => check(name, SELFTEST && flipInSelftest ? !ok : ok, detail)

let browser
let instrumentFailure = null
try {
  browser = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 800 } })).newPage()
  await installPendingTimerLedger(page, { currentDocument: true })
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
    waitFor: '[data-datatable-hscroll] [role="row"]',
    // 靜止判定之前注入:捲軸幾何改變 → 表格重量 → 重畫,由同一個靜止判定涵蓋(原本注入後固定睡 600ms)
    beforeSettle: async (p) => {
      // 傳統捲軸幾何(Windows / macOS 接滑鼠):17px;overlay 捲軸下 clientHeight = offsetHeight,P3 量不到差異
      await p.addStyleTag({ content: '::-webkit-scrollbar{width:17px;height:17px}::-webkit-scrollbar-thumb{background:#999}' })
      if (SELFTEST) await p.addStyleTag({ content: '[data-row-drag-handle]{opacity:1!important;pointer-events:auto!important}' })
    },
    settleFrames: 10, notFound: server.notFound,
  })

  // 把手的專用記號(2026-11-26 前用 aria-label 文字選 —— 文案是「這是把手」的代理值,DataTable labels 一換字就選不到;M37)
  const handleSel = '[data-row-drag-handle]'
  const sc = () => page.evaluate(() => { const e = document.querySelector('[data-datatable-hscroll]'); return { top: e.scrollTop, left: e.scrollLeft } })
  // 捲動後的等待不是「已渲染」的代理:等的是捲動事件把閂鎖閂上、虛擬列重排,以及把手 150ms 的 opacity 過渡走完
  const scrollBy = async (px) => { await page.evaluate((d) => { document.querySelector('[data-datatable-hscroll]').scrollTop += d }, px); await untilSettled(page) }
  /** 所屬 body 面板(primary = center)的可視帶(client box)與所有列的中心。 */
  const geometry = () => page.evaluate(() => {
    // 2026-12-13 BL-011 第 2 步:可視帶 = 表身唯一捲動盒的 client box;列仍取 primary(center)面板裡的
    // 2026-12-14 單盒結構(照 AG Grid 37.0.0):表頭黏在同一個捲動盒裡 → 可視帶上緣 = 盒內黏頂表頭的下緣(spec「捲動與可視帶」:
    // client box 扣掉盒裡黏頂的表頭);每列一個列元素、中間 lane 各裝一條 row → 列取所有中間 lane 裡的 row(兩容器時代只有一個中間面板,同一條選擇器)
    const panel = document.querySelector('[data-datatable-hscroll]')
    const pr = panel.getBoundingClientRect()
    const header = panel.querySelector('.dtHeaderRowGroup')
    const bandTop = Math.max(pr.top + panel.clientTop, header ? header.getBoundingClientRect().bottom : -Infinity)
    const bandBottom = pr.top + panel.clientTop + panel.clientHeight
    // 只取有把手錨點的列(depth 0;巢狀子列不可拖、沒有把手 —— roadmap story 有 4 列子任務)
    const rows = [...panel.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index]')].filter((r) => r.querySelector(':scope > span[aria-hidden][style*="width: 0"]')).map((r) => { const b = r.getBoundingClientRect(); return { idx: r.getAttribute('data-row-index'), top: b.top, bottom: b.bottom, cy: (b.top + b.bottom) / 2, h: b.height, x: b.left + 60 } })
    // 水平捲軌:BL-011 第 2 步起是捲動盒正下方的代理捲軸(佔版面、不是 overlay 時),緊貼盒底 = 越過 client 底就坐在捲軌上;
    // 沒有代理(或 overlay)時退回盒子自己佔掉的捲軸高(舊結構的量法)
    const proxy = document.querySelector('[data-datatable-hscroll-proxy]')
    const pb = proxy && getComputedStyle(proxy).position !== 'absolute' ? proxy.getBoundingClientRect() : null
    const scrollbar = pb && Math.abs(pb.top - pr.bottom) <= 0.5 ? Math.round(pb.height) : Math.round(pr.height - panel.clientHeight)
    return { bandTop, bandBottom, offsetBottom: pb ? pb.bottom : pr.bottom, scrollbar, rows }
  })
  /** 正在畫的把手(computed opacity > 0)。 */
  const painted = () => page.evaluate((sel) => {
    const hs = [...document.querySelectorAll(sel)].filter((b) => Number(getComputedStyle(b).opacity) > 0)
    // tableLeft = 表格外框左緣(把手水平置中的那條線,data-table.tsx RowDragHandle 註解「置中於 table outer border line」)
    const outer = document.querySelector('[data-data-table-outer]')
    const tableLeft = outer ? outer.getBoundingClientRect().left : NaN
    return hs.map((h) => { const r = h.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { top: r.top, bottom: r.bottom, cy: (r.top + r.bottom) / 2, cx: (r.left + r.right) / 2, tableLeft, opacity: Number(getComputedStyle(h).opacity), clip: getComputedStyle(h).clipPath, hit: !!at && (at === h || h.contains(at)), row: h.closest('[data-row-index]')?.getAttribute('data-row-index') ?? null } })
  }, handleSel)
  const onTableEdge = (h) => Number.isFinite(h.tableLeft) && Math.abs(h.cx - h.tableLeft) <= 1
  const fullyVisibleRow = (g, skip = 0) => g.rows.filter((r) => r.top >= g.bandTop - 0.5 && r.bottom <= g.bandBottom + 0.5)[skip]

  // ── P0 ──
  let g = await geometry()
  const r0 = fullyVisibleRow(g, 1)
  // 移動指標之後(本檔各處同):等 hover 追蹤把把手掛上 / 放開閂鎖,以及把手 150ms 的 opacity 過渡走完 —— 元素早已在畫面上,不是「已渲染」的代理
  await page.mouse.move(r0.x, r0.cy); await untilSettled(page)
  let hs = await painted()
  check('P0 hover 完整可見的列 → 把手顯示、無 clip-path、中心 = 列中心、整顆在可視帶內', hs.length === 1 && hs[0].opacity === 1 && hs[0].clip === 'none' && Math.abs(hs[0].cy - r0.cy) <= 1 && hs[0].top >= g.bandTop - 0.5 && hs[0].bottom <= g.bandBottom + 0.5 && hs[0].hit, JSON.stringify({ hs, row: r0.cy, band: [g.bandTop, g.bandBottom] }))
  check('P0x 把手中心 x = 表格外框左緣(±1px)', hs.length === 1 && onTableEdge(hs[0]), JSON.stringify(hs.map((h) => ({ cx: h.cx, tableLeft: h.tableLeft }))))

  // ── P1a 列一半滑進表頭底下、指標不動 ──
  await scrollBy(Math.round(r0.top - g.bandTop + r0.h / 2))
  hs = await painted()
  expect('P1a 捲到該列一半滑進表頭底下、指標不動 → 沒有任何把手在畫(捲動閂鎖)', hs.length === 0, true, JSON.stringify(hs))
  // ── P1b 指標動了,停在半露的列露出的那一段上 ──
  g = await geometry()
  const half = g.rows.find((r) => r.idx === r0.idx)
  await page.mouse.move(half.x, Math.min(half.bottom - 4, g.bandTop + (half.bottom - g.bandTop) / 2)); await untilSettled(page)
  hs = await painted()
  expect('P1b 指標移到半露的列露出的那一段 → 仍沒有把手(24px 放不進可視帶)', hs.length === 0 && half.top < g.bandTop - 1 && half.bottom > g.bandTop + 1, true, JSON.stringify({ hs, half, bandTop: g.bandTop }))
  // ── P1c 指標移到完整可見的列 ──
  const r1 = fullyVisibleRow(g, 1)
  await page.mouse.move(r1.x, r1.cy); await untilSettled(page)
  hs = await painted()
  // 對照組把所有把手都強制顯示,這裡只看「有一顆在該列中心」(P1c / P3b 不是對照組要驗的斷言)
  check('P1c 指標移到完整可見的列 → 把手回來、中心 = 該列中心', SELFTEST ? hs.some((h) => Math.abs(h.cy - r1.cy) <= 1) : hs.length === 1 && hs[0].opacity === 1 && Math.abs(hs[0].cy - r1.cy) <= 1, JSON.stringify({ hs, row: r1.cy }))

  // ── P2 整列滑出、指標不動 ──
  await scrollBy(Math.round(r1.h * 2))
  hs = await painted()
  expect('P2 捲到整列滑出、指標不動 → 沒有把手', hs.length === 0, true, JSON.stringify(hs))

  // ── P3 傳統捲軸幾何:chip 不得坐到水平捲軌上 ──
  g = await geometry()
  const last = [...g.rows].reverse().find((r) => r.cy < g.bandBottom)   // 最靠近 client 底的列
  // 讓它的中心停在 client 底上方 6px(chip 會超出 6px)
  await scrollBy(Math.round(last.cy - (g.bandBottom - 6)))
  g = await geometry()
  const near = g.rows.find((r) => r.idx === last.idx)
  await page.mouse.move(near.x, near.cy - 3); await untilSettled(page)
  hs = await painted()
  expect(`P3a 傳統捲軸(${g.scrollbar}px)幾何:列中心在 client 底上方 6px → 沒有把手(否則 chip 坐在捲軌上)`, g.scrollbar >= 15 && hs.length === 0, true, JSON.stringify({ hs, near: near.cy, bandBottom: g.bandBottom, offsetBottom: g.offsetBottom }))
  await scrollBy(10)
  await page.mouse.move(near.x, near.cy - 13); await untilSettled(page)
  g = await geometry(); hs = await painted()
  const nearB = g.rows.find((r) => r.idx === last.idx)
  check('P3b 再捲 10px 讓 chip 放得進 → 有把手且底 ≤ client 底(不越過捲軌)', SELFTEST ? hs.some((h) => Math.abs(h.cy - nearB.cy) <= 1 && h.bottom <= g.bandBottom + 0.5) : hs.length === 1 && hs[0].bottom <= g.bandBottom + 0.5 && Math.abs(hs[0].cy - nearB.cy) <= 1, JSON.stringify({ hs, near: nearB?.cy, bandBottom: g.bandBottom }))

  // ── P4 / P4b / P5:fixed 定位基準不是視窗時,把手仍置中在表格左框、列中心(2026-11-26,F3)──
  // 儀器:先證明這一輪真的「有祖先換掉了基準」—— 表格左框離視窗左緣 > 100px(位移有生效),否則量的是沒有祖先的情況(空轉 → 紅)
  const handleOnRowAt = async (label, storyId, waitFor, ancestorCss) => {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`, {
      waitFor,
      beforeSettle: async (p) => {
        if (ancestorCss) await p.addStyleTag({ content: ancestorCss })
        if (SELFTEST) await p.addStyleTag({ content: '[data-row-drag-handle]{opacity:1!important;pointer-events:auto!important}' })
      },
      settleFrames: 10, notFound: server.notFound,
    })
    const gg = await geometry()
    const row = fullyVisibleRow(gg, 1)
    const tableLeft = await page.evaluate(() => document.querySelector('[data-data-table-outer]')?.getBoundingClientRect().left ?? NaN)
    if (!row || !(tableLeft > 100)) { check(`${label}:儀器`, false, `INSTRUMENT-FAIL ${!row ? '找不到完整可見的列' : `表格左框 ${tableLeft}px —— 位移沒生效,量不到要守的事`}`); return }
    await page.mouse.move(1, 1)
    // 同 P0:等 hover 追蹤把把手掛上與 150ms 淡入走完(元素早已在畫面上,不是「已渲染」的代理)
    await page.mouse.move(row.x, row.cy); await untilSettled(page)
    const hh = await painted()
    const ok = (h) => onTableEdge(h) && Math.abs(h.cy - row.cy) <= 1
    check(`${label}:把手中心 = 表格外框左緣、列中心(±1px)`, SELFTEST ? hh.some(ok) : hh.length === 1 && ok(hh[0]), JSON.stringify({ hs: hh.map((h) => ({ cx: h.cx, cy: h.cy, tableLeft: h.tableLeft })), rowCy: row.cy }))
  }
  const ROW_READY = '[data-datatable-hscroll] [role="row"]'
  await handleOnRowAt('P4 祖先帶 transform: translateZ(0)', STORY, ROW_READY, '#storybook-root{transform:translateZ(0);margin:30px 0 0 240px}')
  await handleOnRowAt('P4b 祖先帶 translate 屬性(DS Dialog 置中用的形式)', STORY, ROW_READY, '#storybook-root{translate:0px 0px;margin:30px 0 0 240px}')
  await handleOnRowAt('P5 DS Dialog 裡的表格(size="sm"、跟內容長)', 'design-system-components-datatable-展示--row-drag-in-dialog', `[role="dialog"] ${ROW_READY}`, null)

  // ── P6 把手剛出現就捲動 ──
  // 重開 story:要量的是「第一次畫出把手」那一刻,前面滑過的列早就聽著了(P7 同)。
  // 滑鼠先移開:停在列的位置上重開,畫面一出來那一列就被滑到、先畫了一顆
  const reopen = async () => { await page.mouse.move(1, 1); await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
    waitFor: ROW_READY,
    beforeSettle: async (p) => { if (SELFTEST) await p.addStyleTag({ content: '[data-row-drag-handle]{opacity:1!important;pointer-events:auto!important}' }) },
    settleFrames: 10, notFound: server.notFound,
  }) }
  // sel 掛進 DOM 那一刻多花 20ms,同一個工作結束時(微任務)叫 window.__onInserted。P6 與 P6c 用同一份
  const stallOnInsert = (sel) => {
    const find = (n) => n?.nodeType !== 1 ? null : n.matches(sel) ? n : n.querySelector(sel)
    for (const name of ['appendChild', 'insertBefore']) {
      const insert = Node.prototype[name]
      Node.prototype[name] = function (...args) {
        const inserted = insert.apply(this, args)
        if (this.isConnected && find(args[0])) for (const until = performance.now() + 20; performance.now() < until;);
        return inserted
      }
    }
    new MutationObserver((list) => {
      for (const n of list.flatMap((m) => [...m.addedNodes])) { const el = find(n); if (el) window.__onInserted(el) }
    }).observe(document.body, { childList: true, subtree: true })
  }
  // ── P6c 空檔本身還在 ──(同一頁換成小元件;下面的 reopen 會換回來。沙箱裡的瀏覽器開不了第二個分頁)
  await mountHarness(page, await bundleDsHarness({ root: REPO, harnessName: 'listen-gap-probe.tsx', harness: `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
const Listener = ({ effect }) => { React[effect](() => { window.__listening = true }, []); return <b data-probe="" /> }
const App = () => { const [effect, setEffect] = React.useState(null); React.useEffect(() => { window.__show = setEffect; document.body.insertAdjacentHTML('beforeend', '<i data-ready>.</i>') }, []); return effect && <Listener key={effect} effect={effect} /> }
createRoot(document.getElementById('root')).render(<App />)
` }), '[data-ready]')
  await page.evaluate(stallOnInsert, '[data-probe]')
  /** 掛上的那個工作結束時,開始聽了沒有。從計時器排重畫:點擊、按鍵引起的重畫 React 會當場把 useEffect 跑完,量不到空檔 */
  const listeningAtInsert = (effect) => page.evaluate((e) => new Promise((done) => {
    window.__listening = false
    window.__onInserted = () => done(window.__listening)
    setTimeout(() => window.__show(e), 0)
  }), effect)
  const [late, early] = [await listeningAtInsert('useEffect'), await listeningAtInsert('useLayoutEffect')]
  check('P6c 對照:拖慢之後,useEffect 晚到、useLayoutEffect 趕上', !late && early, late ? 'INSTRUMENT-FAIL useEffect 也趕上了:空檔沒出現,P6 分不出好壞(先看 React 排程器讓出的門檻,再把拖慢的時間調到超過它)' : early ? '' : 'INSTRUMENT-FAIL useLayoutEffect 也晚到:量的時機不對')

  await reopen()
  await page.evaluate(() => {
    window.__shownAtScroll = []
    window.__onInserted = (handle) => {
      window.__shownAtScroll.push(handle.style.opacity)
      document.querySelector('[data-datatable-hscroll]').dispatchEvent(new Event('scroll'))
    }
  })
  await page.evaluate(stallOnInsert, handleSel)
  g = await geometry()
  const r6 = fullyVisibleRow(g, 1)
  await page.mouse.move(r6.x, r6.cy); await untilSettled(page)
  hs = await painted()
  const shownAtScroll = await page.evaluate(() => window.__shownAtScroll)
  // 儀器:捲動真的送在「一顆該顯示的把手剛掛上」那一刻,恰好一次;不是的話這一輪沒量到要守的事
  if (shownAtScroll.length !== 1 || shownAtScroll[0] !== '1') check('P6:儀器', false, `INSTRUMENT-FAIL 送出捲動時把手的 opacity = ${JSON.stringify(shownAtScroll)}(應為恰好一筆 "1")`)
  expect('P6 把手剛出現就捲動、指標不動 → 沒有把手', hs.length === 0, true, JSON.stringify(hs))
  await page.mouse.move(r6.x + 2, r6.cy); await untilSettled(page)
  hs = await painted()
  check('P6b 指標再動 → 把手回來、中心 = 該列中心', SELFTEST ? hs.some((h) => Math.abs(h.cy - r6.cy) <= 1) : hs.length === 1 && hs[0].opacity === 1 && Math.abs(hs[0].cy - r6.cy) <= 1, JSON.stringify({ hs, row: r6.cy }))

  // ── P14 把手畫著、指標不動,旁邊的內容把表格推走 ──(推不到半列,指標還在同一列上;沒有捲動、沒有改視窗大小)
  for (const [name, css] of [['上方多 10px', 'padding-top:10px'], ['左邊多 12px', 'padding-left:12px'], ['上方多 1px', 'padding-top:1px']]) {
    await reopen()
    g = await geometry()
    const from14 = fullyVisibleRow(g, 1)
    // 對照組:不讓把手知道自己那一列被推動(修前)
    if (SELFTEST) await page.evaluate(() => { window.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} takeRecords() { return [] } } })
    await page.mouse.move(from14.x, from14.cy); await untilSettled(page)
    const shown14 = (await painted()).filter((h) => onTableEdge(h) && Math.abs(h.cy - from14.cy) <= 1).length
    const left14 = await page.evaluate(() => document.querySelector('[data-data-table-outer]').getBoundingClientRect().left)
    await page.evaluate((c) => { document.querySelector('#storybook-root').style.cssText += `;${c}` }, css); await untilSettled(page)
    g = await geometry()
    const to14 = g.rows.find((r) => r.idx === from14.idx)
    hs = await painted()
    const moved14 = Math.abs(to14.cy - from14.cy) + Math.abs(await page.evaluate(() => document.querySelector('[data-data-table-outer]').getBoundingClientRect().left) - left14)
    if (shown14 !== 1 || !(moved14 >= 1)) check(`P14 ${name}:儀器`, false, `INSTRUMENT-FAIL 推之前列上有 ${shown14} 顆把手(應為 1)、表格被推了 ${moved14}px(應 ≥ 1)`)
    expect(`P14 指標不動,${name} → 把手跟著那一列`, hs.some((h) => Math.abs(h.cx - h.tableLeft) <= 0.6 && Math.abs(h.cy - to14.cy) <= 0.6), true, JSON.stringify({ hs: hs.map((h) => ({ cx: h.cx, cy: h.cy, tableLeft: h.tableLeft })), rowCy: to14.cy }))
  }

  // ── P14b 看有沒有被推動的那一支:停著不動就安靜,被裁到一點都不露再推回來也知道 ──
  await mountHarness(page, await bundleDsHarness({ root: REPO, harnessName: 'watch-shift-probe.tsx', harness: `
import { watchShift } from '@/design-system/lib/watch-shift'
const Native = window.IntersectionObserver; window.__made = 0
window.IntersectionObserver = class extends Native { constructor(...args) { super(...args); window.__made++ } }
const box = document.createElement('div'), el = document.createElement('div')
box.style.cssText = 'position:fixed;left:10.3px;top:10.3px;width:200.7px;height:60.3px;overflow:hidden'; el.style.cssText = 'width:700.9px;height:33.3px'
box.append(el); document.body.append(box); window.__shifts = 0; watchShift(el, () => { window.__shifts++ })
document.body.insertAdjacentHTML('beforeend', '<i data-watching>.</i>')
` }), '[data-watching]')
  /** 推到 y,等穩了再看:通知了幾次、之後 40 格裡又重新掛了幾次 */
  const pushTo = (y) => page.evaluate(async (y) => {
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
    window.__shifts = 0; document.querySelector('[data-watching]').previousElementSibling.firstElementChild.style.marginTop = `${y}px`; await frames(10)
    const made = window.__made; await frames(40); return { shifts: window.__shifts, idle: window.__made - made }
  }, y)
  // 起點先等它掛好;不到 1px 的推動可以不通知(watch-shift.ts)
  const pushed = { 原地: await pushTo(0), 小數: await pushTo(0.37), 露一點: await pushTo(50.6), 完全裁掉: await pushTo(300), 推回來: await pushTo(12.4) }
  // 外面整塊被推(元素只露一點,露出的比例不變)、視窗拉大之後再推(圈跟著視窗變大的話就收不到)
  await pushTo(50.6)
  pushed.只露一點時整塊推 = await page.evaluate(async () => {
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
    window.__shifts = 0; document.querySelector('[data-watching]').previousElementSibling.style.top = '20.3px'; await frames(10)
    const made = window.__made; await frames(40); return { shifts: window.__shifts, idle: window.__made - made }
  })
  // 外框長高、整個露出來(元素沒動,不通知),再往上推:多露出來的那一塊沒圈進來的話就收不到
  const boxHeight = (h) => page.evaluate(async (h) => { document.querySelector('[data-watching]').previousElementSibling.style.height = h; for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame) }, h)
  await boxHeight('200px')
  pushed.外框長高後往上推 = await pushTo(40.6)
  await boxHeight('60.3px')
  await pushTo(12.4)
  const size14b = page.viewportSize()
  await page.setViewportSize({ width: size14b.width + 300, height: size14b.height + 200 })
  pushed.視窗拉大後再推 = await pushTo(18.4)
  // 貼著視窗右下角的東西:視窗變寬、變高、一起變大都會把它帶走
  await page.setViewportSize(size14b)
  await page.evaluate(async () => { const { style } = document.querySelector('[data-watching]').previousElementSibling; style.left = style.top = 'auto'; style.right = style.bottom = '20.3px'; for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame) })
  for (const [name, w, h] of [['貼右下變寬', 200, 0], ['貼右下變高', 200, 150], ['貼右下一起變大', 400, 300]]) {
    await page.evaluate(() => { window.__shifts = 0 })
    await page.setViewportSize({ width: size14b.width + w, height: size14b.height + h })
    pushed[name] = await page.evaluate(async () => {
      const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
      await frames(10); const made = window.__made; await frames(40); return { shifts: window.__shifts, idle: window.__made - made }
    })
  }
  await page.setViewportSize(size14b)
  check('P14b 推動時通知、停著不動時一次都不重新掛(原地、小數位置、只露一點、完全裁掉、再推回來、只露一點時整塊推、外框長高後往上推、視窗拉大後再推、貼右下時視窗變寬 / 變高 / 一起變大)', Object.values(pushed).every((p) => p.idle === 0) && Object.entries(pushed).every(([k, p]) => k === '原地' ? p.shifts === 0 : k === '小數' ? p.shifts <= 1 : p.shifts === 1), JSON.stringify(pushed))

  // ── P7 把手排了還沒畫,就捲動並換到別列 ──
  await reopen()
  g = await geometry()
  const [from, to] = [fullyVisibleRow(g, 1), fullyVisibleRow(g, 3)]
  const drawnAtRelease = await page.evaluate(async ({ sel, from, to }) => {
    // 每步之後讓一次微任務:列的 hover 標記由 MutationObserver 讀,跟真的滑過去一樣
    const hover = async (p) => { document.elementFromPoint(p.x, p.cy).dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: p.x, clientY: p.cy })); await null }
    await hover(from)
    document.querySelector('[data-datatable-hscroll]').dispatchEvent(new Event('scroll'))
    await hover(to)
    const drawn = document.querySelectorAll(sel).length
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: to.x + 2, clientY: to.cy }))
    return drawn
  }, { sel: handleSel, from, to })
  await untilSettled(page)
  hs = await painted()
  if (drawnAtRelease !== 0) check('P7:儀器', false, `INSTRUMENT-FAIL 指標再動之前已經畫出 ${drawnAtRelease} 顆把手(應為 0;不然量到的不是「排了還沒畫」)`)
  expect('P7 把手還沒畫就捲動並換列 → 只有新的那一列有把手', hs.length === 1 && Math.abs(hs[0].cy - to.cy) <= 1, true, JSON.stringify({ hs, to: to.cy, from: from.cy }))

  // ── P8 滑鼠停在把手上捲表格,再移到別列 ──
  await reopen()
  g = await geometry()
  const r8 = fullyVisibleRow(g, 3)
  await page.mouse.move(r8.x, r8.cy); await untilSettled(page)
  const [grip] = (await painted()).filter((h) => Math.abs(h.cy - r8.cy) <= 1)
  await page.mouse.move(grip.cx + 4, grip.cy); await untilSettled(page)
  const onGrip = await page.evaluate((sel) => !!document.querySelector(`${sel}:hover`), handleSel)
  const before8 = (await sc()).top
  await page.mouse.wheel(0, 45); await untilSettled(page)
  const scrolled8 = (await sc()).top - before8
  g = await geometry()
  const next8 = fullyVisibleRow(g, 5)
  await page.mouse.move(next8.x, next8.cy); await untilSettled(page)
  hs = await painted()
  if (!onGrip || scrolled8 <= 0) check('P8:儀器', false, `INSTRUMENT-FAIL 滑鼠在把手上 = ${onGrip}、表格捲了 ${scrolled8}px(兩件都要成立)`)
  expect('P8 滑鼠停在把手上捲表格、再移到別列 → 只有那一列有把手', hs.length === 1 && Math.abs(hs[0].cy - next8.cy) <= 1, true, JSON.stringify({ hs, next: next8.cy }))

  // ── P9 捲動與滑鼠移動落在同一個工作裡 ──
  await reopen()
  g = await geometry()
  const r9 = fullyVisibleRow(g, 1)
  const at9 = () => page.evaluate(({ sel, y }) => {
    const hit = [...document.querySelectorAll(sel)].filter((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return Math.abs((r.top + r.bottom) / 2 - y) <= 1 && Number(s.opacity) === 1 && s.pointerEvents !== 'none' })
    return hit.length
  }, { sel: handleSel, y: r9.cy })
  await page.mouse.move(r9.x, r9.cy); await untilSettled(page)
  if (await at9() !== 1) check('P9:儀器', false, 'INSTRUMENT-FAIL 滑到列上沒有把手,量不到「收起後回不回來」')
  await page.evaluate(({ x, y }) => {
    document.querySelector('[data-datatable-hscroll]').dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: x + 2, clientY: y }))
  }, { x: r9.x, y: r9.cy })
  if (SELFTEST) await page.addStyleTag({ content: '[data-row-drag-handle]{opacity:0!important}' })
  await untilSettled(page)
  const back9 = await at9()
  await page.mouse.move(r9.x + 6, r9.cy); await untilSettled(page)
  const again9 = await at9()
  expect('P9 捲完在同一個工作裡就動滑鼠 → 把手還在、同一列再動也在', back9 === 1 && again9 === 1, true, JSON.stringify({ back9, again9 }))

  // ── P11 / P12 一次捲很多,指標不動(200 列、每一列都有把手的那一則)──
  for (const [name, by, wheel] of [['P11 整批列換掉', 3000, false], ['P12 真滾輪一次捲 300px', 300, true], ['P12 真滾輪一次捲 486px', 486, true], ['P12 真滾輪一次捲 600px', 600, true]]) {
    await page.mouse.move(1, 1)
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent('design-system-components-datatable-展示--row-drag-with-virtualization')}&viewMode=story`, { waitFor: ROW_READY, settleFrames: 10, notFound: server.notFound })
    g = await geometry()
    const from11 = fullyVisibleRow(g, 3)
    await page.mouse.move(from11.x, from11.cy); await untilSettled(page)
    const shown11 = (await painted()).length
    const top11 = (await sc()).top
    if (wheel) { await page.mouse.wheel(0, by); await untilSettled(page) } else await scrollBy(by)
    const moved11 = (await sc()).top - top11
    hs = await painted()
    // 對照:捲到底下的列放得進可視帶的位置動一下,把手要出來 —— 證明上面的 0 顆是收住,不是那裡本來就沒有
    const under11 = fullyVisibleRow(await geometry(), 3)
    await page.mouse.move(under11.x + 1, under11.cy); await untilSettled(page)
    const back11 = (await painted()).length
    if (shown11 !== 1 || moved11 < by - 1 || back11 !== 1) check(`${name}:儀器`, false, `INSTRUMENT-FAIL 滑到列上 ${shown11} 顆(應為 1)、捲了 ${moved11}px(應為 ${by})、指標再動 ${back11} 顆(應為 1)`)
    check(`${name},指標不動 → 沒有把手`, hs.length === 0, JSON.stringify(hs))
  }

  // ── P13 拖列到一半,最後一下往左上移,停住按 Esc ──
  await page.mouse.move(1, 1)
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent('design-system-components-datatable-展示--row-drag-interactive')}&viewMode=story`, { waitFor: ROW_READY, settleFrames: 10, notFound: server.notFound })
  g = await geometry()
  const [from13, to13] = [fullyVisibleRow(g, 1), fullyVisibleRow(g, 3)]
  await page.mouse.move(from13.x, from13.cy); await untilSettled(page)
  const [grip13] = (await painted()).filter((h) => Math.abs(h.cy - from13.cy) <= 1)
  if (!grip13?.hit) check('P13:儀器', false, `INSTRUMENT-FAIL 滑到列上沒有點得到的把手 ${JSON.stringify(grip13)}`)
  else {
    const at13 = { x: Math.round(grip13.cx) + 60, y: Math.round(to13.cy) }
    await page.mouse.move(grip13.cx, grip13.cy); await untilSettled(page)
    await page.mouse.down()
    await page.mouse.move(at13.x + 12, at13.y + 6, { steps: 8 }); await untilSettled(page)
    await page.evaluate(() => { window.__over = []; window.addEventListener('mouseover', (e) => window.__over.push(e.target.closest('[data-row-index]')?.dataset.rowIndex ?? ''), true) })
    await page.mouse.move(at13.x, at13.y); await untilSettled(page)
    const read13 = () => page.evaluate(({ x, y }) => ({
      over: window.__over, under: document.elementFromPoint(x, y)?.closest('[data-row-index]')?.dataset.rowIndex ?? null,
      lit: [...new Set([...document.querySelectorAll('[role="row"][data-hovered]')].map((e) => e.dataset.rowIndex))],
    }), at13)
    const dragging13 = await read13()
    await page.keyboard.press('Escape'); await untilSettled(page)
    if (SELFTEST) await page.evaluate(() => { for (const e of document.querySelectorAll('[data-hovered]')) delete e.dataset.hovered })
    const done13 = await read13()
    hs = await painted()
    await page.mouse.up()
    // 儀器:拖曳中最後一下真的先壓到列上,而且停住時拖影蓋著指標;Esc 後指標底下就是那一列
    if (dragging13.over.length !== 1 || dragging13.over[0] !== done13.under || dragging13.under !== null || done13.under === null) check('P13:儀器', false, `INSTRUMENT-FAIL ${JSON.stringify({ dragging13, done13 })}`)
    expect('P13 拖到別列上按 Esc、指標不動 → 指標底下那一列亮、把手在它上面', done13.lit.length === 1 && done13.lit[0] === done13.under && hs.length === 1 && Math.abs(hs[0].cy - to13.cy) <= 1, true, JSON.stringify({ ...done13, hs, to: to13.cy }))
  }

  // ── P10 對話框裡,停在把手上滾 ──
  // 視窗壓矮讓對話框內容捲得動;第二輪把表格的捲動盒壓矮、先捲到底,量「輪到外面」
  await page.setViewportSize({ width: 1400, height: 340 })
  for (const [name, css] of [['表格沒有自己的捲軸', ''], ['表格已經捲到底', '[data-datatable-hscroll]{max-height:200px!important}']]) {
    await page.mouse.move(1, 1)
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent('design-system-components-datatable-展示--row-drag-in-dialog')}&viewMode=story`, {
      waitFor: `[role="dialog"] ${ROW_READY}`, beforeSettle: async (p) => { if (css) await p.addStyleTag({ content: css }) }, settleFrames: 10, notFound: server.notFound,
    })
    if (css) { await page.evaluate(() => { const e = document.querySelector('[data-datatable-hscroll]'); e.scrollTop = e.scrollHeight }); await untilSettled(page) }
    // 對話框內容 = 表格往外第一個捲得動的
    const outer = () => page.evaluate(() => { for (let e = document.querySelector('[data-data-table-outer]').parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return { top: e.scrollTop, room: e.scrollHeight - e.clientHeight - e.scrollTop }; return null })
    const seen = await page.evaluate(() => { const b = document.querySelector('[role="dialog"]').getBoundingClientRect(); return { top: b.top, bottom: b.bottom } })
    const pick = async () => { g = await geometry(); return g.rows.filter((r) => r.top >= Math.max(g.bandTop, seen.top) && r.bottom <= Math.min(g.bandBottom, seen.bottom) && r.bottom < 340).at(-1) }
    const step = async (x, y) => { const from = await outer(); await page.mouse.move(x, y); await untilSettled(page); await page.mouse.wheel(0, 20); await untilSettled(page); return (await outer()).top - from.top }
    let row = await pick()
    const room = await outer()
    if (!row || !(room?.room >= 40)) { check(`P10 ${name}:儀器`, false, `INSTRUMENT-FAIL 列 ${JSON.stringify(row)}、外面還能捲 ${JSON.stringify(room)}(要有完整看得到的列、外面至少還能捲 40px)`); continue }
    await page.mouse.move(row.x, row.cy); await untilSettled(page)
    const [grip10] = (await painted()).filter((h) => Math.abs(h.cy - row.cy) <= 1)
    if (!grip10?.hit) { check(`P10 ${name}:儀器`, false, `INSTRUMENT-FAIL 滑到列上沒有點得到的把手 ${JSON.stringify(grip10)}`); continue }
    if (SELFTEST) await page.evaluate((sel) => window.addEventListener('wheel', (e) => { if (e.target.closest?.(sel)) { e.preventDefault(); e.stopImmediatePropagation() } }, { capture: true, passive: false }), handleSel)
    const onGrip10 = await step(grip10.cx, grip10.cy)
    row = await pick()
    const onRow10 = await step(row.x + 100, row.cy)
    if (!(onRow10 > 0)) check(`P10 ${name}:儀器`, false, `INSTRUMENT-FAIL 停在列上滾,外面也沒捲(${onRow10}px)`)
    expect(`P10 對話框裡,${name}:停在把手上滾 → 外面照捲,跟停在列上一樣`, onGrip10 === onRow10 && onGrip10 > 0, true, JSON.stringify({ onGrip10, onRow10 }))
  }

} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) { printNotFound(); throw error }
  instrumentFailure = error
} finally {
  await browser?.close()
  await server.stop()
}
if (instrumentFailure) {
  // 沒量到 ≠ 通過,也 ≠ 產品壞了:點名 story、附 404 帳本,exit 1(不是 2 —— 2 會被 meta-test 讀成「缺前置 → 略過」)
  console.error(`\n✗ ${instrumentFailure.message}`)
  printNotFound()
  process.exit(1)
}
if (fail) printNotFound()
console.log(fail ? `\n✗ ${fail} 項未通過` : `\n✓ ${SELFTEST ? '對照組:把手強制顯示時 P1a / P1b / P2 / P3a / P6 / P7 / P8 / P9 / P10 / P13 / P14 如預期變紅(儀器有效)' : '把手可視帶 + 捲動閂鎖:全通過'}`)
process.exit(fail ? 1 : 0)
