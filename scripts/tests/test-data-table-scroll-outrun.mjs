#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「這一次重畫捲動方向那一側只掛基本緩衝、反向那一側不掛」 sha:651d8d0256e5
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「位移降到一個可視高度以內、或停止捲動就恢復」 sha:651d8d0256e5
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲得比重畫快時不多掛 「位置沒變的重畫不算一次位移」 sha:651d8d0256e5
 * @implements-reviewed 2026-12-18: 這一段只在已知限制第一條補現況(新字「雲端 CI 讀回這一格是紅的(合回第 45 輪)」與結構換代時上限 1.6 倍的指向);進入 / 退出的判準與掛的列數沒動,本檔判定不用改
 * @gate-contract
 *   保證: DataTable「捲得比重畫快」的判定(components/DataTable/lib/scroll-outrun.ts `nextScrollOutrun`)照序列走:
 *        上一次重畫到這一次,視窗移動 ≥ 可視高度 + 捲動方向多掛的高度就進入;進入後位移降到一個可視高度以內、或停捲才退出
 *        (進入與退出不同門檻);位置沒變的重畫不是樣本(不進入、不退出)。
 *        另驗呼叫端(M37「那個值是誰算的」):data-table.tsx 從 lib 匯入、位移用上一次**已提交**的捲動位置算、門檻用捲動方向多掛的列數 × 列高、
 *        commit 後才提升狀態、列範圍函式把這個狀態當依賴(狀態一變範圍當場重算),而且進入後捲動方向那一側退回基本緩衝、反向不掛。
 *   紅: 判定表任一步不符 → exit 1(判定表寫的是**期望值**,不是抄輸出)。`--selftest` 換上四個改壞的版本當對照組,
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

// 可視高度 680px(17 列 × 40px)、捲動方向多掛 800px(20 列 × 40px)→ 進入門檻 1480px、退出門檻 680px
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
    ['從 lib 匯入 nextScrollOutrun', /import \{ nextScrollOutrun \} from '\.\/lib\/scroll-outrun'/.test(src)],
    ['基準是已提交的狀態、這一次只寫 outrunNext', /S\.outrunNext = nextScrollOutrun\(S\.outrun, \{/.test(src)],
    ['捲動中才算(拖曳列、沒開虛擬捲動不算)', /\n\s+scrolling: scrolling && useVirtual && activeDragId == null,\n/.test(src)],
    ['位移 = 這次捲動位置 − 上一次已提交重畫的捲動位置', /movedPx: renderOffsetPrev != null \? Math\.abs\(offsetNow - renderOffsetPrev\) : 0,/.test(src) && /const renderOffsetPrev = S\.committedRenderOffset\n/.test(src)],
    ['可視高度讀捲動盒的幾何', /viewportPx: viewportHeight,/.test(src)],
    ['多掛的高度 = 捲動方向多掛的列數 × 列高估計', /leadPx: SCROLL_LEAD_ROW_BUFFER \* resolvedEstimate,/.test(src)],
    ['commit 後才提升', /S\.outrun = S\.outrunNext\n/.test(src)],
    ['列範圍函式讀這一次要套用的狀態,而且把它當依賴', /const outrunNow = shellRef\.current\.outrunNext\n/.test(src) && /\}, \[editingRowIndexes, outrunNow\]\)/.test(src)],
    ['進入後捲動方向那一側退回基本緩衝', /const lead = !S\.scrolling \|\| outrunNow \? range\.overscan : Math\.max\(range\.overscan, SCROLL_LEAD_ROW_BUFFER\)\n/.test(src)],
    ['進入後反向那一側不掛', /const trail = S\.scrolling && outrunNow \? 0 : range\.overscan\n/.test(src)],
    ['除錯出口回報的是這一次套用的狀態(與 lead / trail 同一次)', /outrun=\$\{shellRef\.current\.outrunNext \? 1 : 0\}/.test(src)],
  ]
  for (const [name, ok] of checks) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} 呼叫端|${name}`) }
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

console.log(fail ? `\n✗ ${fail} 項不符` : `\n✓ 「捲得比重畫快」判定表全過${SELFTEST ? '(含四個改壞版本的對照組)' : ''}`)
process.exit(fail ? 1 : 0)
