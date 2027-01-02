#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「這一次重畫捲動方向那一側只掛 2 列、反向那一側不掛」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「位移降到一個可視高度以內、或停止捲動就恢復」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「位置沒變的重畫不算一次位移」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#收到位置的那個畫面更新就畫完 「收到捲動位置的那一個畫面更新裡就把列畫完、提交」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#收到位置的那個畫面更新就畫完 「同一道捲動指令又寫一次位置也一樣」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 固定 10 列 「第一次捲動停下的那次重畫才把兩側補到 10」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#收到位置的那個畫面更新就畫完 「反向那一側只留已經掛著的列、不新掛」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#收到位置的那個畫面更新就畫完 「上一筆捲動處理完(含那一次重畫)之後安靜滿 150ms 才算停住」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「改成一次只補 4 列」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「視窗移動了一個視窗高以上時」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「整窗重畫的時間裡移動不到 0.7 個視窗高就退出」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「每一次移動不到一個視窗高的(追得上)不進入;**位置由主執行緒寫的也不進入**」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#快滾時分批補列 「位置滿 60ms 沒變就把看得到的補滿」
 * @gate-contract
 *   保證: DataTable「捲得比重畫快」的判定(components/DataTable/lib/scroll-outrun.ts `nextScrollOutrun`)照序列走:
 *        上一次重畫到這一次,視窗移動 ≥ 可視高度 + 捲動方向多掛的高度就進入;進入後位移降到一個可視高度以內、或停捲才退出
 *        (進入與退出不同門檻);位置沒變的重畫不是樣本(不進入、不退出)。
 *        另驗呼叫端(M37「那個值是誰算的」):data-table.tsx 從 lib 匯入、位移用上一次**已提交**的捲動位置算、門檻用捲動方向多掛的列數 × 列高、
 *        commit 後才提升狀態、列範圍函式把這個狀態當依賴(狀態一變範圍當場重算),而且進入後捲動方向那一側只掛 2 列、反向不掛。
 *        「收到位置的那個畫面更新就畫完」(2026-12-22):捲動中反向那一側只留已經掛著的列(同檔 `trailingRowsToKeep`:緊鄰、相連、有上限、
 *        算進表頭頂下去的列;判定表 + 改壞的版本),另驗呼叫端:同步提交、停捲從「處理完」起算、停捲那一次範圍當場重算。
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
    ['捲動中才算(拖曳列、沒開虛擬捲動不算)', /const rolling = scrolling && useVirtual && activeDragId == null\n/.test(src) && /\n\s+scrolling: rolling,\n\s+movedPx: moved,\n/.test(src)],
    ['位移 = 這次捲動位置 − 上一次已提交重畫的捲動位置', /const moved = Math\.abs\(offsetNow - \(renderOffsetPrev \?\? offsetNow\)\)\n/.test(src) && /const renderOffsetPrev = S\.committedRenderOffset\n/.test(src)],
    ['可視高度讀捲動盒的幾何', /viewportPx: viewportHeight,/.test(src)],
    ['多掛的高度 = 捲動方向多掛的列數 × 列高估計', /leadPx: SCROLL_LEAD_ROW_BUFFER \* resolvedEstimate,/.test(src)],
    ['commit 後才提升', /S\.outrun = S\.outrunNext\n/.test(src)],
    ['列範圍函式讀這一次要套用的狀態,而且把它當依賴', /const outrunNow = shellRef\.current\.outrunNext\n/.test(src) && /\}, \[editingRowIndexes, rows, outrunNow, scrollingNow, rowsBelowFold, batchNow, swappedNow, resolvedEstimate\]\)/.test(src)],
    ['進入後捲動方向那一側只掛 2 列(不超過基本緩衝);停住與沒進入時照舊', /const lead = scrollingNow && outrunNow \? Math\.min\(range\.overscan, SCROLL_OUTRUN_ROW_BUFFER\) : range\.overscan\n/.test(src) && /\n\s+const SCROLL_OUTRUN_ROW_BUFFER = 2\n/.test(src)],
    ['第一次開始捲不多掛,停下的那一次重畫起(wide 2)才是 10 列;停過之後再捲也是 10(2027-01-01,BL-1477);停下那一次才看到的最後一小段不算還在捲', /if \(scrolling && moved\) S\.wide = S\.wide > 1 \? 2 : 1\n\s+else if \(!scrolling\) \{\n\s+if \(S\.wide === 1\) S\.wide = 2\n/.test(src) && /S\.overscan = S\.wide === 2 \? Math\.max\(effectiveOverscan, AG_GRID_ROW_BUFFER\) : effectiveOverscan\n/.test(src)],
    ['掛著的列換掉一半以上 → 停過與補到哪一步一起從頭算', /if \(gone \* 2 > was\.length\) \{\n\s+S\.wide = 0\n\s+S\.swapped = useVirtual\n/.test(src)],
    ['停在最底、底下多了比 overscan 多的列 → 先不補滿(wide 3),一開始捲就補(上一條的 `? 2 : 1`);停在中間加列刪列、列數沒變(送出一格編輯)不走這條,不多重畫一次(BL-1619)', /else if \(S\.wide && was\[was\.length - 1\]\?\.index === S\.lastRows!\.length - 1 && rows\.length > S\.lastRows!\.length \+ effectiveOverscan\) S\.wide = 3\n/.test(src)],
    ['藏起來的表(切走分頁籤)捲動位置讀到 0,不當成捲走:三處讀位置與交給虛擬化器的那一筆都走同一個判斷', /const scrollTopOf = .*box\?\.clientHeight \? box\.scrollTop : S\.lastOffset \?\? 0\n/.test(src) && (src.match(/scrollTopOf\(centerBodyRef\.current, /g) ?? []).length === 3 && /instance\.scrollElement\?\.clientHeight \? offset : instance\.scrollOffset \?\? 0\n/.test(src)],
    ['跟著提交更新虛擬化器時不當場重畫(提交到一半不能 flushSync)', /useLayoutEffect\(\(\) => duringCommit\(\(\) => virtualizer\._willUpdate\(\)\)\)/.test(src) && /const duringCommit = .*measuringRows = true; try \{ run\(\) \} finally \{ measuringRows = was \}/.test(src)],
    ['捲得比重畫快時反向那一側不掛;其餘照當下的緩衝,第一次捲動途中不多留(BL-1477:多留 5 列,途中滑過就慢)', /const trailMax = scrollingNow && outrunNow \? 0 : range\.overscan\n/.test(src)],
    ['除錯出口回報的是這一次套用的狀態(與 lead / trail 同一次)', /outrun=\$\{S\.outrunNext \? 1 : 0\}/.test(src) && /'data-shell-state': shellState\(shellRef\.current\)/.test(src)],
  ]
  for (const [name, ok] of checks) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端|${name}`) }
}

// ── 捲動中反向那一側只留已經掛著的列、不新掛(2026-12-22)──
// [名稱, 可視範圍反向那一側的最後一列, 往反向走, 最多幾列, 表頭頂下去幾列, 上一次掛著的列號 [起, 迄] 的清單, 期望]
const KEEP_TABLE = [
  ['往下慢慢捲、後面 10 列都掛著 → 10(跟固定掛滿一樣)', 50, -1, 10, 0, [[40, 76]], 10],
  ['往下捲、後面只掛著 5 列(還沒捲過的表)→ 5,不新掛另外 5 列', 50, -1, 10, 0, [[45, 72]], 5],
  ['一次捲過整個可視範圍、後面一列都沒掛著 → 0', 400, -1, 10, 0, [[40, 76]], 0],
  ['後面掛著但不相連(遠處編輯中的那一列)→ 0', 50, -1, 10, 0, [[12, 12], [50, 76]], 0],
  ['後面掛著超過 10 列 → 最多 10', 50, -1, 10, 0, [[20, 76]], 10],
  ['到了表格頂端 → 有幾列留幾列', 3, -1, 10, 0, [[0, 30]], 3],
  ['往上捲、下方掛著 12 列、表頭頂下去 1 列 → 10(含頂下去那一列)', 50, 1, 10, 1, [[50, 62]], 10],
  ['往上捲、下方一列都沒掛著、表頭頂下去 1 列 → 1(只有本來就在可視範圍裡的那一列)', 50, 1, 10, 1, [[200, 230]], 1],
  ['這一次反向不掛(最多 0 列)→ 0', 50, -1, 0, 0, [[40, 76]], 0],
]
const runKeep = (fn, label) => {
  let wrong = 0
  for (const [name, edgeIndex, step, maxRows, belowFold, ranges, want] of KEEP_TABLE) {
    const got = fn({ edgeIndex, step, maxRows, belowFold, isMounted: (i) => ranges.some(([a, b]) => i >= a && i <= b) })
    const ok = got === want
    if (!ok) wrong++
    if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 反向留幾列|${name} → ${got}(期望 ${want})`) }
  }
  return wrong
}
runKeep(real.trailingRowsToKeep, 'real')
{
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const checks = [
    ['捲動中才照「只留已經掛著的」,停住照常掛滿', /const trail = !scrollingNow \? trailMax : trailingRowsToKeep\(\{\n\s+edgeIndex: down \? range\.startIndex : range\.endIndex, step: down \? -1 : 1, maxRows: trailMax, belowFold: down \? 0 : rowsBelowFold,\n\s+isMounted: \(i\) => mountedRowIndexesRef\.current\.has\(i\),\n\s+\}\)\n/.test(src)],
    ['「已經掛著」= 上一次 render 真的掛出去的列號', /mountedRowIndexesRef\.current = new Set\(rowVirtualItems\.map\(\(r\) => r\.index\)\)\n/.test(src)],
    ['停捲時列範圍當場重算,兩側同一次補滿、不晚一步(第一次停下也一樣;BL-1477)', /const scrollingNow = shellRef\.current\.scrolling\n/.test(src) && /outrunNow, scrollingNow, rowsBelowFold, batchNow, swappedNow, resolvedEstimate\]\)/.test(src)],
    ['停捲 = 上一筆捲動處理完之後安靜滿 SCROLL_END_MS:處理完才記時刻,計時器到得太早就把剩下的等完,收到新的一筆就作廢', /=> \{\n\s+clearTimeout\(quietTimer\)\n\s+cancelAnimationFrame\(confirmFrame\)\n\s+if \(isScrolling\) \{ tell\(offset, true\); handledAt = performance\.now\(\); return \}\n\s+const remaining = instance\.isScrolling \? handledAt \+ SCROLL_END_MS - performance\.now\(\) : 0\n/.test(src)],
    ['接在虛擬化器收捲動位置的那一步,每一筆都當場交出去', /\n\s+observeElementOffset: observeRowOffset,\n/.test(src) && (src.match(/const observeRowOffset = [\s\S]*?\n {2}\}, \[\]\)\n/)?.[0].match(/requestAnimationFrame\(/g) ?? []).length === 1],
    ['判停才多等一個畫面更新(主執行緒卡住時計時器會搶在下一筆捲動事件之前),捲動中的每一筆不等', /const settle = \(offset: number\) => \{\n\s+if \(document\.visibilityState === 'hidden'\) \{ tell\(offset, false\); return \}\n\s+confirmFrame = requestAnimationFrame\(/.test(src) && /if \(remaining <= 1\) \{ settle\(offset\); return \}/.test(src) && /quietTimer = setTimeout\(\(\) => settle\(offset\), remaining\)/.test(src)],
    ['虛擬化器的停捲判定與這裡是同一個數', /isScrollingResetDelay: SCROLL_END_MS,/.test(src)],
    ['這一次 render 的列照捲動盒當下的位置算,提交後才升為已提交', /S\.renderOffset = offsetNow\n/.test(src) && /S\.committedRenderOffset = S\.renderOffset\n/.test(src)],
    ['同一道捲動指令又寫一次位置 → 當場補一筆捲動事件(自動換行的表按 End 不閃;2027-01-01,BL-1477);第一次寫不補', /const command = instance\['scrollState'\], again = called && shellRef\.current\.command === command\n\s+shellRef\.current\.command = command\n\s+if \(again\) box\.dispatchEvent\(new Event\('scroll'\)\)\n/.test(src)],
    ['收到捲動位置的那一個畫面更新裡就畫完', /\n\s+if \(sync && !measuringRows\) flushSync\(bumpShellTick\)\n/.test(src) && /const virtualizer = useRowVirtualizer\(\{\n/.test(src)],
  ]
  for (const [name, ok] of checks) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端(反向與停捲)|${name}`) }
}

// ── 快滾時分批補列(BL-905)──
// 可視 760px、19 列;每列 10ms → 畫滿要 190ms,速度 4px/ms 剛好移動一個視窗高。movedPx 沒給就照「上一次整窗重畫花 190ms」算
const B = (speed, scrolling = true, movedPx = speed * 190) => ({ scrolling, movedPx, speed, rowMs: 10, visibleRows: 19, viewportPx: 760 })
const BATCH_TABLE = [
  ['畫滿的時間裡移動不到一個視窗高 → 不分批', [B(1), B(3.9)], [false, false]],
  ['剛好一個視窗高 → 分批', [B(4)], [true]],
  ['分批後降到 0.7 個視窗高以上 → 留著,再低才退出', [B(5), B(2.9), B(2.7)], [true, true, false]],
  ['退出後在兩個門檻之間 → 不再進入', [B(5), B(2.7), B(3.5)], [true, false, false]],
  ['停捲 → 立刻退出', [B(8), B(8, false)], [true, false]],
  ['一次移動不到一個視窗高 → 算出來的速度再快也不進入(追得上)', [B(9, true, 584), B(9, true, 759)], [false, false]],
  ['分批中每一次只移動幾列 → 不因此退出', [B(8), B(8, true, 300)], [true, true]],
]
const runBatch = (fn, label) => { let wrong = 0; for (const [name, samples, want] of BATCH_TABLE) { let st = false; const got = samples.map((x) => (st = fn(st, x))); const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) wrong++; if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 分批|${name}`) } } return wrong }
runBatch(real.nextScrollBatch, 'real')
const pick = (o) => ({ startIndex: 100, endIndex: 118, count: 500, down: true, aheadRows: 6, batchRows: 4, mounted: [], always: [], ...o })
const ROWS_TABLE = [
  ['往下、什麼都沒掛著 → 從落點的視窗中間起 4 列', pick({}), [115, 116, 117, 118]],
  ['已掛著又還看得到或在前方的留著,已經捲過去的不留', pick({ mounted: [90, 99, 100, 105, 130] }), [100, 105, 115, 116, 117, 118, 130]],
  ['落點那幾列已經掛著 → 往前跳過,仍補滿 4 列', pick({ mounted: [115, 116] }), [115, 116, 117, 118, 119, 120]],
  ['往上捲 → 方向相反', pick({ down: false }), [100, 101, 102, 103]],
  ['往上捲時留下方不留的那一側', pick({ down: false, mounted: [118, 119] }), [100, 101, 102, 103, 118]],
  ['快到表格底 → 不超過最後一列', pick({ startIndex: 480, endIndex: 498 }), [495, 496, 497, 498]],
  ['落點超出表格 → 補最後幾列', pick({ startIndex: 481, endIndex: 499, aheadRows: 50 }), [496, 497, 498, 499]],
  ['一次跳很遠、推出去的落點在視窗外 → 夾在此刻看得到的最後 4 列', pick({ aheadRows: 45 }), [115, 116, 117, 118]],
  ['往上跳很遠 → 夾在此刻看得到的最前 4 列', pick({ down: false, aheadRows: 45 }), [100, 101, 102, 103]],
  ['編輯中的列在哪都留著', pick({ always: [3] }), [3, 115, 116, 117, 118]],
]
/** 位置由主執行緒寫的每一處(拖直捲軸;拖到底之後列變高、繼續貼著底;捲動鍵;捲到指定列;停在捲軸上滾)都在同一段裡記下時刻,判分批時不到 SCROLL_END_MS 就不分批 */
const MAIN_DRIVES = [
  /const onVProxyScroll = (?:(?!\n  \}, \[)[\s\S])*?\n    noteDriven\(shellRef\)\n(?:(?!\n  \}, \[)[\s\S])*?\n    writeScroll\(cb, 'y', to\)\n/,
  /\n +body\.scrollTop = body\.scrollHeight\n[^\n]+\n +noteDriven\(shellRef\)\n/,
  /\n    e\.preventDefault\(\)\n    noteDriven\(shellRef\)\n[^\n]+\n    else box\.scrollTop \+= dy\n/,
  /\n    e\.preventDefault\(\)\n    noteDriven\(shellRef\)\n    if \(edge && useVirtual\) settleScroll\(/,
  /\n    if \(\/\^\(Page\|Home\|End\)\/\.test\(e\.key\) && !isTextEntryElement\(from\) && smoothUnlessReduced\(\) === 'auto'\) noteDriven\(shellRef\)\n/,
  /\n      if \(called\) noteDriven\(shellRef\)\n/,
  /\n      noteDriven\(shellRef\)\n      cb\.scrollBy\(/,
]
const NOTES_NOW = /\nconst noteDriven = [^\n]*\{ shell\.current\.drivenAt = performance\.now\(\) \}\n/
/** 只有這幾處記:不捲動的鍵、打字也記的話,同時快甩整段都不分批(2026-12-29) */
const NOTE_COUNT = MAIN_DRIVES.length + 1 // 拖直捲軸、貼回最底那兩段頭尾各記一次(+2);翻頁鍵與 Home / End 是同一行記的(−1)
const mainNeverBatches = (src) => (src.match(/noteDriven\(shellRef\)/g) ?? []).length === NOTE_COUNT && /&& now - S\.drivenAt > SCROLL_END_MS,/.test(src) && NOTES_NOW.test(src) && MAIN_DRIVES.every((at) => at.test(src))
const runRows = (fn, label) => { let wrong = 0; for (const [name, o, want] of ROWS_TABLE) { const got = fn(o); const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) wrong++; if (label === 'real') { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 分批選列|${name}${ok ? '' : ` → ${got}(期望 ${want})`}`) } } return wrong }
runRows(real.batchRowIndexes, 'real')
for (const [name, args, want] of [['新畫 4 列花 40ms → 往 10 靠一半', [8, 40, 4], 9], ['只畫 1 列不是樣本', [8, 200, 1], 8], ['沒量到忙多久不是樣本', [8, 0, 10], 8], ['最多算 40', [40, 1000, 2], 40]]) { const ok = real.nextRowCostMs(...args) === want; if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 每列成本|${name}`) }
{
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  for (const [name, ok] of [
    ['判定用已提交的狀態、這一次只寫 batchNext,commit 後才提升', /S\.batchNext = nextScrollBatch\(S\.batch, \{/.test(src) && /S\.batch = S\.batchNext; S\.batchStop = S\.resized = false\n/.test(src)],
    ['一次補 4 列', /const SCROLL_BATCH_ROWS = 4\n/.test(src) && /batchRows: SCROLL_BATCH_ROWS,/.test(src)],
    ['位置沒變滿 60ms 才算停(滾輪兩格之間的空檔不算)', /const SCROLL_BATCH_STILL_MS = 60\n/.test(src) && /else if \(at - since >= SCROLL_BATCH_STILL_MS\) \{ S\.batchStop = true/.test(src)],
    ['停了沒:從下一個畫面更新才開始比(同一個畫面更新裡比一定一樣,會每一批都整窗重畫)', /S\.batchRaf = requestAnimationFrame\(\(\) => \{ S\.batchRaf = requestAnimationFrame\(watch\) \}\)/.test(src)],
    ['每列成本只算真的在忙的時間,不拿兩次重畫的間隔(閒著等下一格會灌大)', /S\.rowMsNext = nextRowCostMs\(S\.rowMs, S\.busyMs, S\.paintedRows\)\n/.test(src) && /S\.busyMs = performance\.now\(\) - from/.test(src)],
    ['位置由主執行緒寫的不分批', mainNeverBatches(src)],
    ['卸載時取消', /useEffect\(\(\) => \(\) => \{ cancelAnimationFrame\(shellRef\.current\.batchRaf\);/.test(src)],
  ]) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端(分批)|${name}`) }
}

if (SELFTEST) {
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  for (const [name, broken] of [
    ['拖著走時沒記時刻', src.replace(MAIN_DRIVES[0], (m) => m.replace(/\n    noteDriven\(shellRef\)/, ''))],
    ['貼著底時沒記時刻', src.replace(MAIN_DRIVES[1], (m) => m.replace(/\n +noteDriven\(shellRef\)/, ''))],
    ...['翻頁鍵與上下鍵', 'Home / End', '減少動態時列裡的鍵', '捲到指定列', '停在捲軸上滾'].map((what, i) => [`${what}沒記時刻`, src.replace(MAIN_DRIVES[2 + i], (m) => m.replace(/[^\n]*noteDriven\(shellRef\)\n/, ''))]),
    ['任何鍵都記時刻', src.replace(/\n    const from = [^\n]*, box = centerBodyRef\.current, own = [^\n]*/, (m) => `${m}\n    if (own) noteDriven(shellRef)`)],
    ['判分批時不看記下的時刻', src.replace(/ && now - S\.drivenAt > SCROLL_END_MS,/, ',')],
  ]) { const red = broken !== src && !mainNeverBatches(broken); if (!red) fail++; console.log(`${red ? '✓' : '✗'} 對照組|主執行緒寫的照樣分批:${name} → ${red ? '會紅' : '沒紅'}`) }
  for (const [name, wrong] of [
    ['分批:進入照每列成本預測,不看真的移動多遠', runBatch((p, x) => x.scrolling && x.speed * x.rowMs * x.visibleRows >= x.viewportPx * (p ? 0.7 : 1))],
    ['分批:退出也看移動多遠', runBatch((p, x) => x.scrolling && x.movedPx >= x.viewportPx * (p ? 0.7 : 1))],
    ['分批:停捲不退出', runBatch((p, x) => real.nextScrollBatch(p, { ...x, scrolling: true }))],
    ['選列:補在現在的位置,不看會捲到哪', runRows((o) => real.batchRowIndexes({ ...o, aheadRows: 0 }))],
    ['選列:捲過去的也留著', runRows((o) => [...new Set([...real.batchRowIndexes(o), ...o.mounted])].sort((a, b) => a - b))],
    ['選列:落點不夾在視窗內', runRows((o) => (o.aheadRows > 20 ? [o.startIndex + o.aheadRows + 9] : real.batchRowIndexes(o)))],
    ['選列:不分方向', runRows((o) => real.batchRowIndexes({ ...o, down: true }))],
  ]) { if (!wrong) fail++; console.log(`${wrong ? '✓' : '✗'} 對照組|${name}:判定表抓到 ${wrong} 列`) }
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
  const groups = [
    ['反向留幾列', runKeep, [
      ['固定掛滿(修前)', ({ maxRows }) => maxRows],
      ['不看相不相連(數掛著的總數)', ({ edgeIndex, step, maxRows, belowFold, isMounted }) => { let n = 0; for (let k = 1; k <= 60; k++) if (isMounted(edgeIndex + step * k)) n++; return Math.min(maxRows, n + belowFold) }],
      ['沒有上限', ({ edgeIndex, step, belowFold, isMounted }) => { let n = 0; while (isMounted(edgeIndex + step * (n + 1))) n++; return n + belowFold }],
      ['沒算表頭頂下去的那幾列', ({ edgeIndex, step, maxRows, isMounted }) => { let n = 0; while (n < maxRows && isMounted(edgeIndex + step * (n + 1))) n++; return n }],
      ['一律往上找(往上捲時方向反了)', ({ edgeIndex, maxRows, belowFold, isMounted }) => { let n = 0; while (n < maxRows - belowFold && isMounted(edgeIndex - (n + 1))) n++; return Math.min(maxRows, n + belowFold) }],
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

console.log(fail ? `\n✗ ${fail} 項不符` : `\n✓ 「捲得比重畫快」與「反向留幾列」判定表全過${SELFTEST ? '(含改壞版本的對照組)' : ''}`)
process.exit(fail ? 1 : 0)
