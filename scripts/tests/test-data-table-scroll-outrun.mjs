#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「這一次重畫捲動方向那一側只掛基本緩衝、反向那一側不掛」 sha:618ad35ba375
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「畫面上還有列時一律照常畫」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「沒量過重畫時間就不猜、照常畫」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「上一個畫面更新之後沒有再收到新位置、而且已經超過這一段捲動裡位置回報最短間隔的 1.5 倍」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「虛擬化器自己的停捲回報(最後一筆捲動事件後 150ms)一律交出去」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「每一筆位置的時間取這一個畫面更新的時間(`document.timeline.currentTime`)、不取處理當下的時間」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「這一次重畫的時間 = 每列重畫時間 × 這一次要畫的列數(可視範圍 + 捲動方向會掛的)」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#重畫落地時整批在畫面外就先不畫 「正在先不畫時列範圍沒變,表格因為別的原因重跑也不改它」 sha:c17d131ebd5e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「位移降到一個可視高度以內、或停止捲動就恢復」 sha:618ad35ba375
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「位置沒變的重畫不算一次位移」 sha:618ad35ba375
 * @implements-reviewed 2026-12-20: 規則句的多掛高度改寫成「2026-12-20 起 10 列、與基本緩衝相同」(BL-709 ③);進入 / 退出門檻與兩側掛幾列的判法沒變,本檔判定不用改
 * @implements-reviewed 2026-12-18: 這一段只在已知限制第一條補現況(新字「雲端 CI 讀回這一格是紅的(合回第 45 輪)」與結構換代時上限 1.6 倍的指向);進入 / 退出的判準與掛的列數沒動,本檔判定不用改
 * @implements-reviewed 2026-12-19: 這一段只改「閘」那一句裡瀏覽器閘 A7 的走法說明(快的一面每一步先等表格回報停住再給、另跑一趟慢重畫、多一個對照組;BL-507 A7 雲端紅的根因);進入 / 退出的判準與掛的列數沒動,本檔的判定表不用改
 * @gate-contract
 *   保證: DataTable「捲得比重畫快」的判定(components/DataTable/lib/scroll-outrun.ts `nextScrollOutrun`)照序列走:
 *        上一次重畫到這一次,視窗移動 ≥ 可視高度 + 捲動方向多掛的高度就進入;進入後位移降到一個可視高度以內、或停捲才退出
 *        (進入與退出不同門檻);位置沒變的重畫不是樣本(不進入、不退出)。
 *        另驗呼叫端(M37「那個值是誰算的」):data-table.tsx 從 lib 匯入、位移用上一次**已提交**的捲動位置算、門檻用捲動方向多掛的列數 × 列高、
 *        commit 後才提升狀態、列範圍函式把這個狀態當依賴(狀態一變範圍當場重算),而且進入後捲動方向那一側退回基本緩衝、反向不掛。
 *        「重畫落地時整批在畫面外就先不畫」(同檔 `redrawLandsOffscreen` / `recentRedrawMs` / `redrawMsForRows` / `redrawHoldQuietMs` / `scrollRatePxPerMs`;2026-12-19,BL-709):
 *        四個前提(可以先不畫、畫面上已經沒有掛著的列、這一次畫了也看不到、還沒連續不畫太久)缺一個就照常畫、當場交出去(沒有緩衝);重畫時間 = 每列重畫時間(最近兩次實測的小者)
 *        × 這一次要畫的列數(判定表 + 一段同機實測:起步只新畫 11 列的那一次不折算就當成整窗的時間,留不住)、沒量過不猜;速率看一段時間的淨位移、不只跟前一筆比;多久沒新位置算停住。另驗呼叫端:接在虛擬化器收捲動位置的那一步、
 *        停捲回報與虛擬化器自己寫入後的那一筆一律交出去、同一個畫面更新內不判停住、實測樣本只收新畫了半個可視窗以上的捲動重畫。
 *        位置的時間取這一個畫面更新的時間(`positionSampleTimeMs`):判定表 + 一段同機實測序列(主執行緒被佔住、處理晚 60–245ms)—— 用畫面更新的時間要留得住,
 *        改成用處理當下的時間(對照組)同一段序列就留不住。
 *        「離上一次已提交重畫的位置」的基準 = 那一次 render 的列是照哪個位置算的(`drawnRowsOffsetPx`):判定表 + 一段同機實測(先不畫期間表格因為補殼的下一拍重跑一次,
 *        記成捲動盒當下的位置的版本下一筆就留不住);接線另驗先不畫期間不排、排了也不跑補殼的下一拍。
 *   紅: 判定表任一步不符 → exit 1(判定表寫的是**期望值**,不是抄輸出)。`--selftest` 換上改壞的版本當對照組,
 *        每一個都必須被判定表抓到 ≥ 1 列不符;抓不到 = 判定表分辨不出那種壞法 → exit 1。
 *   綠: 全部相符;純函式無時鐘、無隨機、無 DOM,重複跑結果恆等。
 *
 * 2026-12-17(BL-011;【AI 推導 2026-12-17,依同機實測】)。為什麼要它:這個判定只在「主執行緒跟不上」時才走得到,
 * 瀏覽器閘在快機器上不一定進得去;序列(門檻附近來回、中間夾一次位置沒變的重畫)只有判定表測得到。
 *
 * Run: `node scripts/tests/test-data-table-scroll-outrun.mjs`(`--selftest` 跑對照組)
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as real from '../../packages/design-system/src/components/DataTable/lib/scroll-outrun.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const SELFTEST = process.argv.includes('--selftest')

// 可視高度 680px(17 列 × 40px)、捲動方向多掛 800px(20 列 × 40px;純函式的輸入,產品 2026-12-20 起是 10 列 × 列高)→ 進入門檻 1480px、退出門檻 680px
const VIEWPORT = 680
const LEAD = 800
const STOP = 'stop'

// [名稱, 樣本序列(數字 = 這次重畫的位移 px;'stop' = 這次重畫時已經不在捲), 每一步期望的答案]
const TABLE = [
  ['一般捲動(每次重畫之間移動不到一個可視高度)不進入', [300, 450, 600], [false, false, false]],
  ['位移超過一個可視高度、但沒超過可視 + 多掛(多掛的列落地時還在畫面上)→ 不進入', [1000, 1479, 1000], [false, false, false]],
  ['位移到了可視 + 多掛(1480)→ 進入', [1480], [true]],
  ['差 1px 沒到門檻 → 不進入', [1479], [false]],
  ['進入後位移還有一個可視高度以上(沒到進入門檻也一樣)→ 留著', [1500, 680, 900, 1479], [true, true, true, true]],
  ['進入後位移不到一個可視高度 → 退出', [1500, 679], [true, false]],
  ['退出後位移在兩個門檻之間 → 不再進入(遲滯)', [1500, 679, 1000], [true, false, false]],
  ['退出後又到了進入門檻 → 再進入', [1500, 679, 1500], [true, false, true]],
  ['進入後位置沒變的重畫(圖片載入、別的狀態變動)→ 留著,不是樣本', [1500, 0, 900], [true, true, true]],
  ['沒進入時位置沒變的重畫 → 還是沒進入', [0, 0], [false, false]],
  ['停捲 → 立刻退出', [1500, STOP], [true, false]],
  ['停著的時候位移再大也不算(程式一次寫入捲動位置、還沒進入捲動中)', [STOP, STOP], [false, false]],
  ['量不到位移(NaN)不是樣本', [1500, Number.NaN, 900], [true, true, true]],
]

const walk = (fn, samples) => {
  let st = false
  return samples.map((m) => {
    st = fn(st, m === STOP
      ? { scrolling: false, movedPx: 5000, viewportPx: VIEWPORT, leadPx: LEAD }
      : { scrolling: true, movedPx: m, viewportPx: VIEWPORT, leadPx: LEAD })
    return st
  })
}

let fail = 0
const run = (fn, label) => {
  let wrong = 0
  for (const [name, samples, want] of TABLE) {
    const got = walk(fn, samples)
    const ok = JSON.stringify(got) === JSON.stringify(want)
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 判定表|${name}:[${samples.join(', ')}] → [${got.map((b) => (b ? 1 : 0)).join('')}](期望 [${want.map((b) => (b ? 1 : 0)).join('')}])`) }
  }
  return wrong
}
run(real.nextScrollOutrun, 'real')
{
  // 呼叫端(M37「那個值是誰算的」)
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const checks = [
    ['從 lib 匯入 nextScrollOutrun', /import \{ (?:[A-Za-z]+, )*nextScrollOutrun, [^}]*\} from '\.\/lib\/scroll-outrun'/.test(src)],
    ['基準是已提交的狀態、這一次只寫 outrunNext', /S\.outrunNext = nextScrollOutrun\(S\.outrun, \{/.test(src)],
    ['捲動中才算(拖曳列、沒開虛擬捲動不算)', /\n\s+scrolling: scrolling && useVirtual && activeDragId == null,\n/.test(src)],
    ['位移 = 這次捲動位置 − 上一次已提交重畫的捲動位置', /movedPx: renderOffsetPrev != null \? Math\.abs\(offsetNow - renderOffsetPrev\) : 0,/.test(src) && /const renderOffsetPrev = S\.committedRenderOffset\n/.test(src)],
    ['可視高度讀捲動盒的幾何', /viewportPx: viewportHeight,/.test(src)],
    ['多掛的高度 = 捲動方向多掛的列數 × 列高估計', /leadPx: SCROLL_LEAD_ROW_BUFFER \* resolvedEstimate,/.test(src)],
    ['commit 後才提升', /S\.outrun = S\.outrunNext\n/.test(src)],
    ['列範圍函式讀這一次要套用的狀態,而且把它當依賴', /const outrunNow = shellRef\.current\.outrunNext\n/.test(src) && /\}, \[editingRowIndexes, outrunNow, settleNow, rowsBelowFold\]\)/.test(src)],
    ['進入後捲動方向那一側退回基本緩衝', /const lead = settleNow \? Math\.min\(range\.overscan, SLOW_SCROLL_MAX_ENTERING_ROWS\) : !S\.scrolling \|\| outrunNow \? range\.overscan : Math\.max\(range\.overscan, SCROLL_LEAD_ROW_BUFFER\)\n/.test(src)],
    ['進入後反向那一側不掛', /const trail = settleNow \|\| \(S\.scrolling && outrunNow\) \? 0 : range\.overscan\n/.test(src)],
    ['除錯出口回報的是這一次套用的狀態(與 lead / trail 同一次)', /outrun=\$\{shellRef\.current\.outrunNext \? 1 : 0\}/.test(src)],
  ]
  for (const [name, ok] of checks) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端|${name}`) }
}

// ── 重畫落地時整批在畫面外就先不畫(2026-12-19,BL-709)──
// 基準情境:每毫秒 6px(每秒 6000px 的連續手勢)、最近量到的重畫 300ms、可視 680px、上一次重畫在可視範圍外掛 800px(20 列)、
// 這一次會掛 400px(10 列)、目前位置離上一次已提交的重畫 3000px、還沒開始先不畫。
const HOLD_BASE = { scrolling: true, ratePxPerMs: 6, jumpPx: 3000, viewportPx: 680, mountedPx: 800, leadPx: 400, redrawMs: 300, heldMs: 0 }
// [名稱, 與基準不同的欄位, 期望(true = 這一筆位置先不畫)]
const HOLD_TABLE = [
  ['落地時視窗已再移 1800px ≥ 可視 680 + 會掛 400 → 先不畫', {}, true],
  ['剛好到門檻(每毫秒 3.6px × 300ms = 1080px)→ 先不畫', { ratePxPerMs: 3.6 }, true],
  ['差一點沒到(1079.7px)→ 照常畫', { ratePxPerMs: 3.599 }, false],
  ['這一次會掛的緩衝是 20 列(800px):1800 ≥ 1480 → 先不畫', { leadPx: 800 }, true],
  ['這一次會掛的緩衝是 20 列(800px):每毫秒 4.9px 只移 1470 < 1480 → 照常畫', { leadPx: 800, ratePxPerMs: 4.9 }, false],
  ['畫面上還有掛著的列(離上一次重畫 1479px < 680 + 800)→ 照常畫', { jumpPx: 1479 }, false],
  ['剛好整批捲出去(1480px)→ 先不畫', { jumpPx: 1480 }, true],
  ['上一次沒有多掛(0px):離 680px 就算整批捲出去 → 先不畫', { mountedPx: 0, jumpPx: 680 }, true],
  ['不能先不畫(停捲、拖曳列、虛擬化器等自己的寫入讀回)→ 照常畫', { scrolling: false }, false],
  ['沒量過重畫時間 → 不猜,照常畫', { redrawMs: null }, false],
  ['重畫時間 0 → 照常畫', { redrawMs: 0 }, false],
  ['重畫時間讀不到(NaN)→ 照常畫', { redrawMs: Number.NaN }, false],
  ['算不出速率 → 照常畫', { ratePxPerMs: null }, false],
  ['速率 0(沒在動、或掉頭抵銷)→ 照常畫', { ratePxPerMs: 0 }, false],
  ['位置讀不到(NaN)→ 照常畫', { jumpPx: Number.NaN }, false],
  ['重畫快的機器(60ms):每毫秒 6px 落地時只移 360px → 照常畫', { redrawMs: 60 }, false],
  ['重畫快的機器、拖捲軸每毫秒 18px:1080 ≥ 1080 → 先不畫', { redrawMs: 60, ratePxPerMs: 18 }, true],
  ['連續先不畫 899ms(不到 3 倍重畫時間)→ 繼續先不畫', { heldMs: 899 }, true],
  ['連續先不畫滿 900ms(3 倍重畫時間)→ 放一次', { heldMs: 900 }, false],
  ['連續時間讀不到(NaN)→ 放一次', { heldMs: Number.NaN }, false],
]
const runHold = (fn, label) => {
  let wrong = 0
  for (const [name, patch, want] of HOLD_TABLE) {
    let got
    try { got = fn({ ...HOLD_BASE, ...patch }) } catch { got = 'throw' }
    const ok = got === want
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 先不畫|${name} → ${got}(期望 ${want})`) }
  }
  return wrong
}
runHold(real.redrawLandsOffscreen, 'real')

// 最近兩次實測取小者:[前一次, 最後一次, 期望]
const RECENT_TABLE = [
  ['一次都沒量過 → null', null, null, null],
  ['只有一次 → 用它', null, 300, 300],
  ['兩次取小(前一次被卡頓拉高)', 900, 300, 300],
  ['兩次取小(最後一次被卡頓拉高)', 300, 900, 300],
  ['0、負數、NaN、無限大不算', 0, 300, 300],
  ['0、負數、NaN、無限大不算(另一側)', 300, Number.NaN, 300],
  ['兩次都不能用 → null', -5, Number.POSITIVE_INFINITY, null],
]
const runRecent = (fn, label) => {
  let wrong = 0
  for (const [name, a, b, want] of RECENT_TABLE) {
    const got = fn(a, b)
    const ok = got === want
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 重畫時間|${name} → ${got}(期望 ${want})`) }
  }
  return wrong
}
runRecent(real.recentRedrawMs, 'real')

// 這一次重畫要多久 = 每列重畫時間 × 這一次要畫的列數:[名稱, 每列重畫時間 ms, 列數, 期望]
const ROWS_TABLE = [
  ['每列 20ms × 30 列 → 600ms', 20, 30, 600],
  ['列數不是整數照乘(可視 830px + 會掛 400px、列高 40px = 30.75 列)', 20, 30.75, 615],
  ['沒量過 → null(不猜)', null, 30, null],
  ['每列時間 0 → null', 0, 30, null],
  ['每列時間讀不到(NaN)→ null', Number.NaN, 30, null],
  ['每列時間無限大 → null', Number.POSITIVE_INFINITY, 30, null],
  ['列數 0(可視高度還沒量到)→ null', 20, 0, null],
  ['列數讀不到(NaN)→ null', 20, Number.NaN, null],
  ['列數無限大(列高是 0 的除法)→ null', 20, Number.POSITIVE_INFINITY, null],
  ['負的列數 → null', 20, -3, null],
]
// 同機實測的一刻(2026-12-19;定稿前的建置、CPU 降速 8 倍、每秒 6000px 的連續手勢,probe/clockskew.mjs 第 4 趟):
// 起步那一次重畫新畫 11 列、215ms(之後手勢中途整窗 31 列那一次是 652ms);判定當下 83ms 走了 460px(每毫秒 5.54px)、可視 830px、這一次會掛 400px(10 列 × 40px)、
// 上一次在可視範圍外掛 800px、離上一次已提交的重畫 3382px。按列數折算是 601ms × 5.54 = 3331px ≥ 1230 → 留得住;
// 不折算就是拿 215ms 當整窗的時間:215 × 5.54 = 1192px < 1230 → 放出去(那一趟就是這樣回到每筆都畫)。
const ROWS_CASE = { sampleMs: 215, sampleRows: 11, ratePxPerMs: 460 / 83, viewportPx: 830, leadPx: 400, rowPx: 40, jumpPx: 3565 - 183, mountedPx: 800, heldMs: 83 }
const holdOnRowsCase = (fn) => {
  const c = ROWS_CASE
  const redrawMs = fn(real.recentRedrawMs(null, c.sampleMs / c.sampleRows), (c.viewportPx + c.leadPx) / c.rowPx)
  return { redrawMs, hold: real.redrawLandsOffscreen({ scrolling: true, ratePxPerMs: c.ratePxPerMs, jumpPx: c.jumpPx, viewportPx: c.viewportPx, mountedPx: c.mountedPx, leadPx: c.leadPx, redrawMs, heldMs: c.heldMs }) }
}
const runRows = (fn, label) => {
  let wrong = 0
  for (const [name, perRow, rows, want] of ROWS_TABLE) {
    const got = fn(perRow, rows)
    const ok = want === null ? got === null : typeof got === 'number' && Math.abs(got - want) < 1e-9
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 重畫時間按列數折算|${name} → ${got}(期望 ${want})`) }
  }
  const t = holdOnRowsCase(fn)
  const ok = t.hold === true && typeof t.redrawMs === 'number' && Math.abs(t.redrawMs - (215 / 11) * 30.75) < 1e-9
  if (!ok) wrong++
  if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 重畫時間按列數折算|實測的一刻(樣本只新畫 11 列)→ 重畫時間 ${typeof t.redrawMs === 'number' ? t.redrawMs.toFixed(0) : t.redrawMs}ms、先不畫 ${t.hold}(期望 601、true)`) }
  return wrong
}
runRows(real.redrawMsForRows, 'real')
{
  // 對照組(常駐):同一刻不折算、直接拿樣本那一次的時間 → 必須留不住(證明這個案例分得出兩種算法)
  const c = ROWS_CASE
  const hold = real.redrawLandsOffscreen({ scrolling: true, ratePxPerMs: c.ratePxPerMs, jumpPx: c.jumpPx, viewportPx: c.viewportPx, mountedPx: c.mountedPx, leadPx: c.leadPx, redrawMs: c.sampleMs, heldMs: c.heldMs })
  const ok = hold === false
  if (!ok) fail++
  console.log(`${ok ? '✓' : '✗'} 重畫時間按列數折算|同一刻不折算(215ms 當整窗)→ 先不畫 ${hold}(期望 false:那一趟就是這樣放出去的)`)
}

// 多久沒新位置算停住:[這一段捲動裡位置回報的最短間隔, 上限, 期望]
const QUIET_TABLE = [
  ['連續手勢 60Hz(間隔 16.7ms)→ 25.05ms(約兩個畫面更新)', 16.7, 150, 25.05],
  ['一格一格的滾輪(間隔 64ms)→ 96ms(兩格之間不算停)', 64, 150, 96],
  ['機器慢、間隔 120ms → 封頂在虛擬化器自己的停捲判定 150ms', 120, 150, 150],
  ['間隔極短(4ms)→ 下限 16ms', 4, 150, 16],
  ['還不知道間隔 → 上限', null, 150, 150],
  ['間隔 0 或讀不到 → 上限', 0, 150, 150],
  ['間隔 NaN → 上限', Number.NaN, 150, 150],
]
const runQuiet = (fn, label) => {
  let wrong = 0
  for (const [name, c, max, want] of QUIET_TABLE) {
    const got = fn(c, max)
    const ok = typeof got === 'number' && Math.abs(got - want) < 1e-9
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 停住判定|${name} → ${got}(期望 ${want})`) }
  }
  return wrong
}
runQuiet(real.redrawHoldQuietMs, 'real')

// 捲動速率:[名稱, 之前幾筆(由舊到新,[時間 ms, 位置 px]), 這一筆, 視窗 ms, 期望(px/ms;null = 算不出來)]
const RATE_TABLE = [
  ['沒有前一筆 → 算不出來', [], [100, 600], 100, null],
  ['只有前一筆:600px ÷ 100ms', [[0, 0]], [100, 600], 100, 6],
  ['相鄰兩筆抖動(最後一格只移 60px ÷ 17ms = 3.5):看 100ms 的淨位移仍是 500 ÷ 83', [[0, 0], [16, 100], [33, 200], [50, 300], [66, 440]], [83, 500], 100, 500 / 83],
  ['視窗外的舊位置不算(跟 100ms 以內最舊的那一筆比)', [[0, 0], [1000, 100], [1050, 400]], [1100, 700], 100, 6],
  ['視窗以內沒有別筆 → 跟前一筆比(久久一筆 = 很慢)', [[0, 0]], [1000, 500], 100, 0.5],
  ['中途掉頭:淨位移 0 → 速率 0', [[0, 1000], [50, 1300]], [100, 1000], 100, 0],
  ['往回捲也取絕對值', [[0, 3000]], [100, 2400], 100, 6],
  ['兩筆同一時間 → 算不出來', [[100, 0]], [100, 50], 100, null],
  ['位置讀不到(NaN)→ 算不出來', [[0, 0]], [100, Number.NaN], 100, null],
]
const runRate = (fn, label) => {
  let wrong = 0
  for (const [name, earlier, now, win, want] of RATE_TABLE) {
    const got = fn(earlier.map(([atMs, offsetPx]) => ({ atMs, offsetPx })), { atMs: now[0], offsetPx: now[1] }, win)
    const ok = want === null ? got === null : typeof got === 'number' && Math.abs(got - want) < 1e-9
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 捲動速率|${name} → ${got}(期望 ${want})`) }
  }
  return wrong
}
runRate(real.scrollRatePxPerMs, 'real')

// 位置的時間取哪一個鐘:[名稱, 這一個畫面更新的時間, 處理當下的時間, 期望]
const CLOCK_TABLE = [
  ['有畫面更新的時間 → 用它(處理晚了 245ms 也一樣)', 1000, 1245, 1000],
  ['畫面更新的時間是 0(頁面剛開)也是數字 → 用它', 0, 12, 0],
  ['讀不到(null:文件不在使用中)→ 處理當下的時間', null, 1245, 1245],
  ['沒有這個 API(undefined)→ 處理當下的時間', undefined, 1245, 1245],
  ['不是數字(CSSNumericValue 物件)→ 處理當下的時間', { value: 1000, unit: 'ms' }, 1245, 1245],
  ['NaN → 處理當下的時間', Number.NaN, 1245, 1245],
]
// 同機實測的一段(2026-12-19;定稿前的建置、CPU 降速 8 倍、每秒 6000px 的連續手勢,probe/clockskew.mjs 第 4 趟):[處理當下的時間 ms, 處理比畫面更新晚幾 ms, 位置 px]。
// 最後一筆處理晚了 60ms:用處理當下的時間算出每毫秒 1.4px(手勢實際每毫秒 6px)→ 判成慢下來、放出一次整窗重畫;用畫面更新的時間是 5.6px → 留得住。
const CLOCK_TRACE = [[264, 245, 228], [454, 135, 1998], [541, 39, 3155], [572, 2, 3521], [646, 60, 3625]]
// 判定的其他前提取那一趟的實際值:可視 830px、上一次在可視範圍外掛 400px、這一次會掛 400px、最近量到的重畫 450ms、離上一次已提交的重畫 = 這一筆位置 − 第一筆位置
const holdOnTrace = (clockFn) => {
  const pts = CLOCK_TRACE.map(([handledAt, late, offsetPx]) => ({ atMs: clockFn(handledAt - late, handledAt), offsetPx }))
  const now = pts[pts.length - 1]
  // 與呼叫端同一個留法:只留最近 100ms 以內的,最少留兩筆
  const earlier = pts.slice(0, -1)
  while (earlier.length > 2 && now.atMs - earlier[1].atMs > 100) earlier.shift()
  const ratePxPerMs = real.scrollRatePxPerMs(earlier, now, 100)
  return { ratePxPerMs, hold: real.redrawLandsOffscreen({ scrolling: true, ratePxPerMs, jumpPx: now.offsetPx - CLOCK_TRACE[0][2], viewportPx: 830, mountedPx: 400, leadPx: 400, redrawMs: 450, heldMs: 0 }) }
}
const runClock = (fn, label) => {
  let wrong = 0
  for (const [name, frame, handled, want] of CLOCK_TABLE) {
    const got = fn(frame, handled)
    const ok = got === want
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 位置的時間|${name} → ${got}(期望 ${want})`) }
  }
  const t = holdOnTrace(fn)
  const ok = t.hold === true && typeof t.ratePxPerMs === 'number' && Math.abs(t.ratePxPerMs - 470 / 84) < 1e-9
  if (!ok) wrong++
  if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 位置的時間|實測序列(最後一筆處理晚 60ms)→ 速率 ${t.ratePxPerMs?.toFixed(2)}px/ms、先不畫 ${t.hold}(期望 5.60、true)`) }
  return wrong
}
runClock(real.positionSampleTimeMs, 'real')

// 這一次 render 掛著的列是照哪個位置算的:[名稱, 捲動盒當下的位置, 是不是正在先不畫, 虛擬化器手上的位置, 期望]
const DRAWN_TABLE = [
  ['沒在先不畫 → 捲動盒當下的位置(render 是那一筆位置觸發的)', 3474, false, 283, 3474],
  ['正在先不畫 → 虛擬化器手上的位置(留著的位置沒交給它,列範圍沒變)', 3474, true, 283, 283],
  ['正在先不畫、虛擬化器的位置是 0(表格頂端)也是數字 → 用它', 3474, true, 0, 0],
  ['正在先不畫、讀不到(null:實例還沒建)→ 捲動盒當下的位置', 3474, true, null, 3474],
  ['正在先不畫、讀不到(undefined)→ 捲動盒當下的位置', 3474, true, undefined, 3474],
  ['正在先不畫、NaN → 捲動盒當下的位置', 3474, true, Number.NaN, 3474],
  ['正在先不畫、無限大 → 捲動盒當下的位置', 3474, true, Number.POSITIVE_INFINITY, 3474],
]
// 同機實測的一段(2026-12-19;定稿前的建置、CPU 降速 8 倍、每秒 6000px 的連續手勢、快捲閘的負載(截圖串流 + 每一幀量所有列),probe/stopwho.mjs 第 1 趟):
// 列畫在 283px;位置 3474px 那一筆開始先不畫;接著表格因為補殼的下一拍重跑了一次(捲動盒當下 3474px、列範圍沒變);下一筆位置 3736px(33ms 後)。
// 那一次重跑把捲動盒當下的位置記成「上一次重畫的位置」→ 離上次重畫只剩 262px < 可視 830px → 被判成畫面上還有列、放出一次 52 列的整窗重畫
// (那一趟長工合計 3378ms、最長單件 1111ms;同一輪留得住的趟 1830–1990ms)。其他前提取那一趟的值:這一次會掛 400px、上一次在可視範圍外掛 800px、重畫 934ms。
const DRAWN_CASE = { rowsAtPx: 283, holdAtPx: 3474, nextPx: 3736, gapMs: 33, viewportPx: 830, mountedPx: 800, leadPx: 400, redrawMs: 934 }
const holdAfterRerender = (fn) => {
  const committed = fn(DRAWN_CASE.holdAtPx, true, DRAWN_CASE.rowsAtPx) // 先不畫期間那一次重跑記下的位置
  return real.redrawLandsOffscreen({ scrolling: true, ratePxPerMs: (DRAWN_CASE.nextPx - DRAWN_CASE.holdAtPx) / DRAWN_CASE.gapMs, jumpPx: Math.abs(DRAWN_CASE.nextPx - committed), viewportPx: DRAWN_CASE.viewportPx, mountedPx: DRAWN_CASE.mountedPx, leadPx: DRAWN_CASE.leadPx, redrawMs: DRAWN_CASE.redrawMs, heldMs: DRAWN_CASE.gapMs })
}
const runDrawn = (fn, label) => {
  let wrong = 0
  for (const [name, scrollTop, holding, virt, want] of DRAWN_TABLE) {
    const got = fn(scrollTop, holding, virt)
    const ok = got === want
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 列是照哪個位置算的|${name} → ${got}(期望 ${want})`) }
  }
  const hold = holdAfterRerender(fn)
  if (hold !== true) wrong++
  if (label === 'real') { if (hold !== true) fail++; console.log(`${hold === true ? '✓' : '✗'} 列是照哪個位置算的|實測序列(先不畫期間表格重跑一次,下一筆位置)→ 先不畫 ${hold}(期望 true)`) }
  return wrong
}
runDrawn(real.drawnRowsOffsetPx, 'real')
{
  // 常駐對照組:修前的記法(一律記捲動盒當下的位置)在實測序列上留不住
  const hold = holdAfterRerender((scrollTop) => scrollTop)
  if (hold !== false) fail++
  console.log(`${hold === false ? '✓' : '✗'} 列是照哪個位置算的|對照:一律記捲動盒當下的位置 → 實測序列先不畫 ${hold}(期望 false = 那一趟就是這樣被放掉)`)
}
{
  // 呼叫端(M37「那個值是誰算的」)
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const checks = [
    ['從 lib 匯入七支判定', /import \{ drawnRowsOffsetPx, nextScrollOutrun, positionSampleTimeMs, recentRedrawMs, redrawHoldQuietMs, redrawLandsOffscreen, redrawMsForRows, scrollRatePxPerMs, type ScrollPositionSample \} from '\.\/lib\/scroll-outrun'/.test(src)],
    ['位置的時間 = 這一個畫面更新的時間(lib),而且位置樣本、連續留多久、停住判定都讀同一個鐘', /const clock = \(\) => positionSampleTimeMs\(typeof document !== 'undefined' \? document\.timeline\?\.currentTime : null, typeof performance !== 'undefined' \? performance\.now\(\) : 0\)\n/.test(src) && /const now = clock\(\)\n(?:\s+\/\/[^\n]*\n)*\s+const last = [^\n]+\n\s+const here = \{ atMs: now, offsetPx: offset \}\n/.test(src) && (src.slice(src.indexOf('const observeRowOffset = '), src.indexOf('const virtualizer = useVirtualizer(')).match(/performance\.now\(\)/g) ?? []).length === 1],
    ['接在虛擬化器收捲動位置的那一步', /\n\s+observeElementOffset: observeRowOffset,\n/.test(src) && /const stop = observeElementOffset\(instance, \(offset, isScrolling\) => \{/.test(src)],
    ['可以先不畫 = 虛擬化器說在捲、它沒在等自己的寫入讀回、不是拖曳列、有開虛擬捲動', /scrolling: isScrolling && !pass && S\.holdOk,/.test(src) && /S\.holdOk = useVirtual && activeDragId == null\n/.test(src)],
    ['虛擬化器自己寫捲動位置後,下一筆位置一定交出去', /redrawHoldRef\.current\.passNext = true\n\s+elementScroll\(offset, options, instance\)/.test(src) && /const pass = H\.passNext\n\s+H\.passNext = false\n/.test(src)],
    ['速率 = 最近一段時間的淨位移(lib)', /const ratePxPerMs = scrollRatePxPerMs\(H\.recent, here, REDRAW_HOLD_RATE_WINDOW_MS\)/.test(src)],
    ['離上一次**已提交**重畫的位置', /const jumpPx = Math\.abs\(offset - \(S\.committedRenderOffset \?\? offset\)\)/.test(src)],
    ['上一次已提交重畫的位置 = 那一次 render 的列是照哪個位置算的(lib):正在先不畫時是虛擬化器手上的位置,提交後才升為已提交', /S\.renderOffset = drawnRowsOffsetPx\(offsetNow, redrawHoldRef\.current\.held != null, virtualizerRef\.current\?\.scrollOffset\)\n/.test(src) && /\n\s+S\.committedRenderOffset = S\.renderOffset\n/.test(src) && !/S\.renderOffset = offsetNow\b/.test(src)],
    ['正在先不畫時不排、排了也不跑補殼的下一拍', /if \(S\.hasShell && !S\.raf && redrawHoldRef\.current\.held == null\) S\.raf = requestAnimationFrame\(\(\) => \{ S\.raf = 0; if \(redrawHoldRef\.current\.held == null\) bumpShellTick\(\) \}\)\n/.test(src) && (src.match(/bumpShellTick\(\)/g) ?? []).length === 1],
    ['上一次在可視範圍外掛的高度 = 實際套用的列數(兩側取大)× 列高', /mountedPx: Math\.max\(S\.lead, S\.trail\) \* S\.rowPx,/.test(src)],
    ['這一次會掛的緩衝跟重畫用同一個判定、同一組列數', /const outrun = nextScrollOutrun\(S\.outrun, \{ scrolling: true, movedPx: jumpPx, viewportPx, leadPx: SCROLL_LEAD_ROW_BUFFER \* S\.rowPx \}\)/.test(src) && /const leadPx = \(outrun \? S\.overscan : Math\.max\(S\.overscan, SCROLL_LEAD_ROW_BUFFER\)\) \* S\.rowPx\n\s+const sample = \{\n\s+scrolling: isScrolling && !pass && S\.holdOk,\n\s+ratePxPerMs, jumpPx, viewportPx, leadPx,\n/.test(src)],
    ['重畫時間 = 每列重畫時間(最近兩次實測取小)× 這一次要畫的列數(可視範圍 + 這一次捲動方向會掛的,同一個 leadPx)(lib)', /redrawMs: redrawMsForRows\(recentRedrawMs\(S\.redrawRowPrev, S\.redrawRowLast\), \(viewportPx \+ leadPx\) \/ S\.rowPx\),/.test(src)],
    ['實測樣本只收「捲動造成、新畫了至少半個可視窗的列、不是只畫可視範圍的那一次」的重畫,記的是每列時間(那一次的時間 ÷ 新畫的列數)', /if \(S\.scrollCommit\) \{\n\s+S\.commitCost = [^\n]+\n(?:\s+\/\/[^\n]*\n)*\s+if \(S\.lastOffset != null && !S\.settle && painted >= Math\.ceil\(S\.visibleRows \/ 2\)\) \{ S\.redrawRowPrev = S\.redrawRowLast; S\.redrawRowLast = cost \/ painted \}/.test(src) && /const painted = S\.newFull \+ S\.promoted\n/.test(src)],
    ['連續先不畫多久 = 從這一段第一筆留著的位置算起;判定的答案當場用(沒有緩衝)', /heldMs: H\.held == null \? 0 : now - H\.heldSince,\n\s+\}\n\s+const hold = redrawLandsOffscreen\(sample\)\n\s+if \(!hold\) \{/.test(src) && /if \(H\.held == null\) \{ H\.heldSince = now; S\.holds \+= 1 \}/.test(src)],
    ['判定不成立(含停捲回報)→ 當場交這一筆,而且不是「只畫可視範圍」的那一次', /if \(!hold\) \{ H\.held = null; S\.settle = false; cb\(offset, isScrolling\); return \}/.test(src)],
    ['停住 = 上一個畫面更新之後沒有新位置,而且夠久(兩個條件都要)', /if \(H\.tickSeq !== H\.seq \|\| clock\(\) - lastAt < redrawHoldQuietMs\(H\.cadence, SCROLL_END_MS\)\) \{ H\.tickSeq = H\.seq; H\.raf = requestAnimationFrame\(tick\); return \}/.test(src)],
    ['停住時交出去的是留著的那一筆、仍算捲動中,並標成「只畫可視範圍」的那一次', /const offset = H\.held\n\s+H\.held = null\n(?:\s+\/\/[^\n]*\n)*\s+shellRef\.current\.settle = true\n\s+cb\(offset, true\)/.test(src)],
    ['停住才交出去的那一次只畫可視範圍加捲動方向的慢速捲動門檻列數、反向不掛,而且是列範圍函式的依賴(狀態一變當場重算)', /const settleNow = shellRef\.current\.settle\n/.test(src) && /const lead = settleNow \? Math\.min\(range\.overscan, SLOW_SCROLL_MAX_ENTERING_ROWS\) : !S\.scrolling \|\| outrunNow \? range\.overscan : Math\.max\(range\.overscan, SCROLL_LEAD_ROW_BUFFER\)\n/.test(src) && /const trail = settleNow \|\| \(S\.scrolling && outrunNow\) \? 0 : range\.overscan\n/.test(src) && /\}, \[editingRowIndexes, outrunNow, settleNow, rowsBelowFold\]\)/.test(src)],
    ['最久留多久與虛擬化器的停捲判定是同一個數', /isScrollingResetDelay: SCROLL_END_MS,/.test(src)],
    ['除錯出口回報先不畫的次數與重畫時間(折算成可視範圍 + 基本緩衝的列數)', /holds=\$\{shellRef\.current\.holds\} held=\$\{shellRef\.current\.held\} settle=\$\{shellRef\.current\.settle \? 1 : 0\} redraw=\$\{\(redrawMsForRows\(recentRedrawMs\(shellRef\.current\.redrawRowPrev, shellRef\.current\.redrawRowLast\), shellRef\.current\.visibleRows \+ shellRef\.current\.overscan\) \?\? 0\)\.toFixed\(0\)\}/.test(src)],
  ]
  for (const [name, ok] of checks) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端(先不畫)|${name}`) }
}

if (SELFTEST) {
  const mutants = [
    ['進入門檻沒算捲動方向多掛的高度(超過一個可視高度就算)', (prev, s) => {
      if (!s.scrolling) return false
      if (!(s.movedPx > 0)) return prev
      return s.movedPx >= s.viewportPx
    }],
    ['進入與退出同一個門檻(沒有遲滯)', (prev, s) => {
      if (!s.scrolling) return false
      if (!(s.movedPx > 0)) return prev
      return s.movedPx >= s.viewportPx + s.leadPx
    }],
    ['位置沒變的重畫被當成樣本(進入後被它退出)', (prev, s) => {
      if (!s.scrolling) return false
      const moved = s.movedPx > 0 ? s.movedPx : 0
      return prev ? moved >= s.viewportPx : moved >= s.viewportPx + s.leadPx
    }],
    ['停捲不退出', (prev, s) => {
      if (!s.scrolling || !(s.movedPx > 0)) return prev
      return prev ? s.movedPx >= s.viewportPx : s.movedPx >= s.viewportPx + s.leadPx
    }],
  ]
  for (const [name, fn] of mutants) {
    const wrong = run(fn, 'mutant')
    const ok = wrong >= 1
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} 對照組|${name} → 判定表 ${wrong} 列不符(必須 ≥ 1)`)
  }
}

if (SELFTEST) {
  const P = real.REDRAW_HOLD_PROBE
  const base = (s) => s.scrolling && s.redrawMs != null && s.redrawMs > 0 && s.ratePxPerMs != null && s.ratePxPerMs > 0
  const groups = [
    ['先不畫', runHold, [
      ['不看畫面上還有沒有掛著的列', (s) => base(s) && s.heldMs < P * s.redrawMs && s.ratePxPerMs * s.redrawMs >= s.viewportPx + s.leadPx],
      ['門檻沒算這一次會掛的緩衝(移過一個可視高度就算看不到)', (s) => base(s) && s.jumpPx >= s.viewportPx + s.mountedPx && s.heldMs < P * s.redrawMs && s.ratePxPerMs * s.redrawMs >= s.viewportPx],
      ['「畫面上已經沒有列」沒算上一次多掛的高度', (s) => base(s) && s.jumpPx >= s.viewportPx && s.heldMs < P * s.redrawMs && s.ratePxPerMs * s.redrawMs >= s.viewportPx + s.leadPx],
      ['沒量過就猜一個重畫時間(300ms)', (s) => { const r = s.redrawMs == null ? 300 : s.redrawMs; return s.scrolling && r > 0 && s.ratePxPerMs != null && s.ratePxPerMs > 0 && s.jumpPx >= s.viewportPx + s.mountedPx && s.heldMs < P * r && s.ratePxPerMs * r >= s.viewportPx + s.leadPx }],
      ['沒有連續先不畫的上限', (s) => base(s) && s.jumpPx >= s.viewportPx + s.mountedPx && s.ratePxPerMs * s.redrawMs >= s.viewportPx + s.leadPx],
      ['不看能不能先不畫(停捲 / 拖曳列也留)', (s) => s.redrawMs != null && s.redrawMs > 0 && s.ratePxPerMs != null && s.ratePxPerMs > 0 && s.jumpPx >= s.viewportPx + s.mountedPx && s.heldMs < P * s.redrawMs && s.ratePxPerMs * s.redrawMs >= s.viewportPx + s.leadPx],
      ['門檻用「超過」不是「到了」', (s) => base(s) && s.jumpPx > s.viewportPx + s.mountedPx && s.heldMs < P * s.redrawMs && s.ratePxPerMs * s.redrawMs > s.viewportPx + s.leadPx],
      ['讀不到的值當成成立(NaN 比較寫反)', (s) => base(s) && !(s.jumpPx < s.viewportPx + s.mountedPx) && !(s.heldMs >= P * s.redrawMs) && s.ratePxPerMs * s.redrawMs >= s.viewportPx + s.leadPx],
    ]],
    ['重畫時間', runRecent, [
      ['取大者', (a, b) => { const ok = [a, b].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0); return ok.length ? Math.max(...ok) : null }],
      ['只看最後一次', (a, b) => (typeof b === 'number' && Number.isFinite(b) && b > 0 ? b : typeof a === 'number' && Number.isFinite(a) && a > 0 ? a : null)],
      ['沒量過回 0、不濾壞值', (a, b) => Math.min(a ?? 0, b ?? 0)],
    ]],
    ['重畫時間按列數折算', runRows, [
      ['不折算(每列時間直接當整窗的時間)', (perRow) => (perRow == null || !(perRow > 0) || !Number.isFinite(perRow) ? null : perRow)],
      ['沒量過當成 0', (perRow, rows) => (!(rows > 0) || !Number.isFinite(rows) ? null : (perRow ?? 0) * rows)],
      ['不濾每列時間的壞值(0 / NaN / 無限大照乘)', (perRow, rows) => (perRow == null || !(rows > 0) || !Number.isFinite(rows) ? null : perRow * rows)],
      ['不濾列數的壞值(0 / NaN / 無限大 / 負數照乘)', (perRow, rows) => (perRow == null || !(perRow > 0) || !Number.isFinite(perRow) ? null : perRow * rows)],
      ['列數取整(少算不滿一列的部分)', (perRow, rows) => (perRow == null || !(perRow > 0) || !Number.isFinite(perRow) || !(rows > 0) || !Number.isFinite(rows) ? null : perRow * Math.floor(rows))],
    ]],
    ['停住判定', runQuiet, [
      ['沒有上限', (c, max) => (c == null || !(c > 0) ? max : Math.max(16, 1.5 * c))],
      ['不留餘裕(剛好一個間隔)', (c, max) => (c == null || !(c > 0) ? max : Math.min(max, Math.max(16, c)))],
      ['沒有下限', (c, max) => (c == null || !(c > 0) ? max : Math.min(max, 1.5 * c))],
      ['不知道間隔時當成 0(馬上判停住)', (c, max) => (c == null || !(c > 0) ? 16 : Math.min(max, Math.max(16, 1.5 * c)))],
    ]],
    ['列是照哪個位置算的', runDrawn, [
      ['正在先不畫也記捲動盒當下的位置(修前;實測序列留不住)', (scrollTop) => scrollTop],
      ['沒在先不畫也用虛擬化器手上的位置', (scrollTop, holding, virt) => (typeof virt === 'number' && Number.isFinite(virt) ? virt : scrollTop)],
      ['把 0 當成讀不到', (scrollTop, holding, virt) => (holding && virt ? virt : scrollTop)],
      ['不濾壞值(NaN / 無限大照用)', (scrollTop, holding, virt) => (holding && virt != null ? virt : scrollTop)],
    ]],
    ['位置的時間', runClock, [
      ['用處理當下的時間(主執行緒被佔住時速率算錯,實測序列留不住)', (frame, handled) => handled],
      ['讀不到時回 0(時間全部擠在一起)', (frame) => (typeof frame === 'number' ? frame : 0)],
      ['不濾 NaN', (frame, handled) => (typeof frame === 'number' ? frame : handled)],
      ['把 0 當成讀不到', (frame, handled) => (frame ? frame : handled)],
    ]],
    ['捲動速率', runRate, [
      ['只跟前一筆比', (earlier, now) => { if (!earlier.length) return null; const r = earlier[earlier.length - 1]; const e = now.atMs - r.atMs; if (!(e > 0)) return null; const v = Math.abs(now.offsetPx - r.offsetPx) / e; return Number.isFinite(v) ? v : null }],
      ['不看視窗(跟留著的最舊一筆比)', (earlier, now) => { if (!earlier.length) return null; const r = earlier[0]; const e = now.atMs - r.atMs; if (!(e > 0)) return null; const v = Math.abs(now.offsetPx - r.offsetPx) / e; return Number.isFinite(v) ? v : null }],
      ['用走過的路程、不用淨位移(掉頭也算在捲)', (earlier, now, win) => { if (!earlier.length) return null; const pts = [...earlier.filter((x) => now.atMs - x.atMs <= win), now]; if (pts.length < 2) pts.unshift(earlier[earlier.length - 1]); const e = now.atMs - pts[0].atMs; if (!(e > 0)) return null; let d = 0; for (let i = 1; i < pts.length; i++) d += Math.abs(pts[i].offsetPx - pts[i - 1].offsetPx); return Number.isFinite(d / e) ? d / e : null }],
      ['不取絕對值(往回捲變負的)', (earlier, now, win) => { if (!earlier.length) return null; let r = earlier[earlier.length - 1]; for (const x of earlier) if (now.atMs - x.atMs <= win) { r = x; break } const e = now.atMs - r.atMs; if (!(e > 0)) return null; const v = (now.offsetPx - r.offsetPx) / e; return Number.isFinite(v) ? v : null }],
    ]],
  ]
  for (const [group, runner, list] of groups) {
    for (const [name, fn] of list) {
      const wrong = runner(fn, 'mutant')
      const ok = wrong >= 1
      if (!ok) fail++
      console.log(`${ok ? '✓' : '✗'} 對照組(${group})|${name} → 判定表 ${wrong} 列不符(必須 ≥ 1)`)
    }
  }
}

console.log(fail ? `\n✗ ${fail} 項不符` : `\n✓ 「捲得比重畫快」與「落地時整批在畫面外就先不畫」判定表全過${SELFTEST ? '(含改壞版本的對照組)' : ''}`)
process.exit(fail ? 1 : 0)
