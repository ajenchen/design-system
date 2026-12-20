#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#標竿與目標 「每一項的目標 = 標竿頁與 main 兩者同一項較好的值」 sha:188f23ad79aa
 * @implements-reviewed 2026-12-19: 標竿與目標這版(BL-731)只改表格最後一列「連續手勢 / 有缺圖的合成幀」的現況與根因說明(新句「2026-12-19 根因與兩面實驗」);目標怎麼取、達標判定與沒量到不算達標的句子沒變,本檔判定不用改
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#標竿與目標 「受測值 ≤ 目標 + 解析度就算達標」 sha:188f23ad79aa
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#標竿與目標 「受測值沒量到、或標竿全部沒量到 = 沒量到,不算達標」 sha:188f23ad79aa
 * @implements-reviewed 2026-12-18: 同一天這一段最後的結果換成面板(BL-673)之後那一輪(新字「15 格達標 9 格(同一輪面板前 8 格;2026-12-17 五輪 10 / 8 / 10 / 10 / 8)」,沒到的格由 5 格變 6 格並改寫根因);目標怎麼取、達標判定、停止條件一字未改,本檔判定不用改
 * @implements-reviewed 2026-12-18: 這一段的「地板」那一條後面加了「結構換代時的地板」(BL-709,判定在 fast-scroll-gate-policy 的 ratioLimitsFor,判定表在 test-fast-scroll-gate-policy);本檔引的目標怎麼取、達標判定、沒量到不算達標三句字沒變,判定表不用改
 * @implements-reviewed 2026-12-20: 標竿與目標段只改「沒到的 6 格」第一列(釘選欄上滾輪 / 輸入延遲)的現值、目標出處與根因說明,新字「51.3ms(2026-12-20 重量;2026-12-18 是 55.9ms)」;判定規則(目標取兩者較好、解析度、停止條件)一字未改,本檔判定與判定表不需改(BL-709 ③ 規格核對 M1)
 * @implements-reviewed 2026-12-20: 標竿與目標段在「停止條件」後加「根因查到哪裡算夠」一條,並把 2026-12-18 的結果表換成 r5 這一輪的表(新字「2026-12-20 結果(r5,最後一輪效能輪」);目標怎麼取、達標判定、沒量到不算達標三句字沒變,判定表不用改
 * @implements-reviewed 2026-12-20: 同日標竿與目標段結果表「滑鼠滾輪快捲 / 輸入延遲」與「連續手勢 / 有缺圖的合成幀」兩列照規格核對必修 1 改字(新字「探針 A 55.1ms(各趟 55.1 / 83.2 / 49.1,3 對 3 分開,也達標)」「已知取捨,預設不收」);目標怎麼取、達標判定、沒量到不算達標三句字沒變,判定表不用改
 * @implements-reviewed 2026-12-20: 同日標竿與目標段再次結果表照規格核對 N2 輪替重量改寫(「滑鼠滾輪快捲 / 輸入延遲」判達標、移出,新字「「滑鼠滾輪快捲 / 輸入延遲」照輪替重量判達標、移出」「沒到的 3 列(4 格)」「15 格達標 11 格」);目標怎麼取、達標判定、沒量到不算達標三句字沒變,判定表不用改
 * @implements-reviewed 2026-12-20: 同日標竿與目標段第三次改字:結果段與「連續手勢 / 有缺圖的合成幀」那一列照 N2 再驗必修 1 改成照讀數寫(新字「不能只歸給先後,先後與兩次量測之間的機器狀態都可能」「是先後還是機器狀態分不開」);目標怎麼取、達標判定、沒量到不算達標三句字沒變,判定表不用改
 * @gate-contract
 *   保證: DataTable 捲動效能「標竿目標」的判定(scripts/lib/scroll-benchmark-target.mjs `judgeBenchmarkTarget`)照規格走:
 *        目標 = 各標竿同一項指標較好(較小)的值;受測值 ≤ 目標 + 解析度才算達標;解析度 = 同一份建置跑兩次的差,不小於這一項的最小單位;
 *        受測值或全部標竿沒量到 = 沒量到(不是達標);只有一部分標竿量到 → 目標取量到的,並列出沒量到的。
 *        另驗呼叫端:scripts/tools/data-table-benchmark-table.mjs 真的用這支判定(不是另寫一份),而且拿假資料跑一次,
 *        達標 / 未達標 / 沒量到三種列都印得出來、`--assert` 在有未達標或沒量到時 exit 1。
 *   紅: 判定表任一列不符 → exit 1(判定表寫的是期望值,不是抄輸出)。`--selftest` 換上五個改壞的版本,每個都必須被判定表抓到 ≥ 1 列。
 *   綠: 全部相符;純函式無時鐘、無隨機,重複跑結果恆等。
 *
 * 2026-12-17(BL-011;spec「標竿與目標」)。
 * Run: `node scripts/tests/lib/test-scroll-benchmark-target.mjs`(`--selftest` 跑對照組)
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_GESTURE_PX, MIN_PRESENTED_FRAMES, MIN_SCROLL_COVERAGE } from '../../lib/fast-scroll-gate-policy.mjs'
import { judgeBenchmarkTarget, FRAME_MS, BENCHMARK_METRICS, median } from '../../lib/scroll-benchmark-target.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const N = Number.NaN

// [名稱, 輸入, 期望 { verdict, target, targetFrom, missing }]
const TABLE = [
  ['受測比兩個標竿都好 → 達標', { subject: 7, benchmarks: { AG: 40, main: 19 }, unit: 1 }, { verdict: 'reached', target: 19, targetFrom: 'main', missing: [] }],
  ['目標取較好(較小)的那個標竿,不是第一個', { subject: 50, benchmarks: { main: 34, AG: 29 }, unit: 1 }, { verdict: 'short', target: 29, targetFrom: 'AG', missing: [] }],
  ['與目標相等 → 達標', { subject: 19, benchmarks: { AG: 40, main: 19 }, unit: 1 }, { verdict: 'reached', target: 19, targetFrom: 'main', missing: [] }],
  ['差距在最小單位以內(18ms 對 17ms,一個影格 16.7ms)→ 達標', { subject: 18, benchmarks: { AG: 1096, main: 17 }, unit: FRAME_MS }, { verdict: 'reached', target: 17, targetFrom: 'main', missing: [] }],
  ['差距超過最小單位(66 對 29)→ 未達標', { subject: 66, benchmarks: { AG: 29, main: 34 }, unit: FRAME_MS }, { verdict: 'short', target: 29, targetFrom: 'AG', missing: [] }],
  ['同一份建置跑兩次就差 15ms(大於最小單位)→ 解析度用它;差 10ms 算達標', { subject: 39, benchmarks: { AG: 29, main: 34 }, aaDelta: 15, unit: 1 }, { verdict: 'reached', target: 29, targetFrom: 'AG', missing: [] }],
  ['同上,差 16ms 超過解析度 → 未達標', { subject: 45, benchmarks: { AG: 29, main: 34 }, aaDelta: 15, unit: 1 }, { verdict: 'short', target: 29, targetFrom: 'AG', missing: [] }],
  ['跑兩次的差是負的(第二次比較小)→ 取絕對值', { subject: 39, benchmarks: { AG: 29 }, aaDelta: -15, unit: 1 }, { verdict: 'reached', target: 29, targetFrom: 'AG', missing: [] }],
  ['跑兩次的差量不到 → 解析度退回最小單位', { subject: 31, benchmarks: { AG: 29 }, aaDelta: N, unit: 1 }, { verdict: 'short', target: 29, targetFrom: 'AG', missing: [] }],
  ['受測值沒量到 → 沒量到(不是達標)', { subject: N, benchmarks: { AG: 29, main: 34 }, unit: 1 }, { verdict: 'unmeasured', target: N, targetFrom: null, missing: [] }],
  ['全部標竿都沒量到 → 沒量到', { subject: 5, benchmarks: { AG: N, main: N }, unit: 1 }, { verdict: 'unmeasured', target: N, targetFrom: null, missing: ['AG', 'main'] }],
  ['一個標竿沒量到 → 目標取量到的那個,並列出沒量到的', { subject: 30, benchmarks: { AG: N, main: 34 }, unit: 1 }, { verdict: 'reached', target: 34, targetFrom: 'main', missing: ['AG'] }],
  ['受測值是 0、目標也是 0 → 達標', { subject: 0, benchmarks: { AG: 44, main: 0 }, unit: 1 }, { verdict: 'reached', target: 0, targetFrom: 'main', missing: [] }],
  ['目標是 0、受測 26 張 → 未達標', { subject: 26, benchmarks: { AG: 44, main: 0 }, unit: 1 }, { verdict: 'short', target: 0, targetFrom: 'main', missing: [] }],
]

const same = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || a === b
let fail = 0
const run = (fn, label) => {
  let wrong = 0
  for (const [name, input, want] of TABLE) {
    let got
    try { got = fn(input) } catch (e) { got = { verdict: `拋錯 ${e.message}` } }
    const ok = got.verdict === want.verdict && same(got.target, want.target) && got.targetFrom === want.targetFrom && JSON.stringify(got.missing) === JSON.stringify(want.missing)
    if (!ok) wrong += 1
    if (label === 'real') { if (!ok) fail += 1; console.log(`${ok ? '✓' : '✗'} 判定表|${name} → ${got.verdict} 目標 ${got.target}(${got.targetFrom})沒量到 [${(got.missing ?? []).join(',')}]`) }
  }
  return wrong
}
run(judgeBenchmarkTarget, 'real')

{
  const ok = Math.abs(median([3, N, 1, 2]) - 2) < 1e-9 && Number.isNaN(median([N])) && median([1, 2, 3, 4]) === 2.5
  if (!ok) fail += 1
  console.log(`${ok ? '✓' : '✗'} 中位數忽略沒量到的趟;全部沒量到回 NaN;偶數趟取中間兩個的平均`)
}

// 呼叫端:工具真的用這支判定,而且三種列都印得出來
{
  const toolPath = join(ROOT, 'scripts/tools/data-table-benchmark-table.mjs')
  const src = readFileSync(toolPath, 'utf8')
  const imported = /import \{[^}]*\bjudgeBenchmarkTarget\b[^}]*\} from '\.\.\/lib\/scroll-benchmark-target\.mjs'/.test(src) && /judgeBenchmarkTarget\(\{/.test(src)
  if (!imported) fail += 1
  console.log(`${imported ? '✓' : '✗'} 呼叫端|工具從 lib 匯入並呼叫 judgeBenchmarkTarget`)
  const dir = mkdtempSync(join(tmpdir(), 'dt-bench-'))
  if (!dir) { console.error('✗ 建不出暫存資料夾'); process.exit(1) }
  const tdir = join(dir, 'trace'); mkdirSync(tdir)
  const px = DEFAULT_GESTURE_PX
  const mk = (build, g, lat, cb) => {
    const rows = [0, 1, 2].map((i) => ({ mode: 'pinned', build, i, scrolled: px, frames: [{}], g: { presented: MIN_PRESENTED_FRAMES, bandsPerFrame: 1, ...g } }))
    ;['', '-2', '-3'].forEach((sfx) => writeFileSync(join(tdir, `${build.replace('~', '_')}-pinned${sfx}.summary.json`), JSON.stringify({ build, mode: 'pinned', scrolled: px, summary: { counts: { checkerboardFrames: cb }, eventLatencyMs: lat } })))
    return rows
  }
  const results = [
    ...mk('main', { bodyBlankAreaMs: 24, blankLongestMs: 17, pinnedBlankFrames: 0 }, [30, 34, 38], 19),
    ...mk('main~aa', { bodyBlankAreaMs: 30, blankLongestMs: 18, pinnedBlankFrames: 0 }, [31, 35, 39], 20),
    ...mk('AG', { bodyBlankAreaMs: 404, blankLongestMs: 1096, pinnedBlankFrames: 44 }, [25, 29, 33], 40),
    // 受測:缺圖幀達標、最長空白在一個影格內達標、輸入延遲未達標、釘選區閃白未達標、露白面積沒量到
    ...mk('B', { bodyBlankAreaMs: null, blankLongestMs: 18, pinnedBlankFrames: 26 }, [60, 66, 72], 7),
  ]
  const jf = join(dir, 'results.json'); writeFileSync(jf, JSON.stringify({ results, argv: [] }))
  const call = (extra) => spawnSync(process.execPath, ['--', toolPath, jf, tdir, '--mode=pinned', '--subject=B', '--benchmarks=AG,main', ...extra], { encoding: 'utf8' })
  const plain = call([]); const asserted = call(['--assert'])
  const out = plain.stdout
  const line = (label) => out.split('\n').find((l) => l.includes(label)) ?? ''
  const checks = [
    ['不帶 --assert 時 exit 0(只出表)', plain.status === 0],
    ['有缺圖的合成幀:受測 7、目標 19(main)→ 達標', /達標/.test(line('有缺圖的合成幀')) && !/未達標/.test(line('有缺圖的合成幀')) && /19(?:\.0)?\(main\)/.test(line('有缺圖的合成幀'))],
    ['中央區最長連續空白:18 對 17,在一個影格內 → 達標', /達標/.test(line('中央區最長連續空白')) && !/未達標/.test(line('中央區最長連續空白'))],
    ['輸入延遲:66 對 29(AG)→ 未達標', /未達標/.test(line('輸入延遲')) && /29(?:\.0)?\(AG\)/.test(line('輸入延遲'))],
    ['釘選區閃白:26 對 0 → 未達標', /未達標/.test(line('釘選區閃白'))],
    ['表身露白:受測沒量到 → 沒量到(不是達標)', /沒量到/.test(line('表身露白')) && !/(^|[^未])達標/.test(line('表身露白'))],
    ['--assert:有未達標 / 沒量到 → exit 1', asserted.status === 1],
  ]
  // 合格輸入含 0；A/A 只有截圖量測，未另開追蹤。只改一個條件，不能吞掉無效趟或稀釋其餘趟。
  for (const suffix of ['', '-2', '-3']) unlinkSync(join(tdir, `main_aa-pinned${suffix}.summary.json`))
  const good = [...results.filter((r) => r.build !== 'B'), ...mk('B', { bodyBlankAreaMs: 0, blankLongestMs: 0, pinnedBlankFrames: 0 }, [0], 0)]
  const replay = (edit, argv = []) => {
    const rows = structuredClone(good)
    rows.forEach(edit)
    writeFileSync(jf, JSON.stringify({ results: rows, argv }))
    return call(['--assert'])
  }
  const valid = replay((r) => { r.scrolled = px * MIN_SCROLL_COVERAGE }, ['--gesture-speed=9000'])
  checks.push(['剛好到覆蓋下限、0 是實測、缺 A/A 追蹤仍綠', valid.status === 0 && (valid.stdout.match(/\| 達標 \|/g) ?? []).length === 5])
  const mixed = replay((r) => {
    if (r.build !== 'B') return
    if (r.i === 0) r.g.bodyBlankAreaMs = 900
    else r.g.presented -= 1
  })
  checks.push(['無效的兩趟 0 不稀釋有效的 900', mixed.status === 1 && mixed.stderr.includes('作廢') && /900\.0.*未達標/.test(mixed.stdout)])
  for (const [label, edit, argv] of [
    ['標竿全部失效', r => { if (r.build === 'main') r.g.presented -= 1 }],
    ['A/A 全部失效', r => { if (r.build === 'main~aa') r.g.presented -= 1 }],
    ['受測缺幾何', r => { if (r.build === 'B') delete r.g }],
    ['受測缺 DOM 取樣', r => { if (r.build === 'B') r.frames = [] }],
    ['略低於預設覆蓋下限', r => { r.scrolled = px * MIN_SCROLL_COVERAGE - 1 }],
    ['明確指定較長手勢', () => {}, ['--gesture-px=' + px * 2]],
    ['無效手勢', () => {}, ['--gesture-px=bad']],
    ['缺 argv', () => {}, null],
  ]) {
    const r = replay(edit, argv)
    checks.push([label + ' → 報儀器失效、不得綠', r.status === 1 && r.stderr.includes('儀器失效') && (r.stdout.match(/\| 沒量到 \|$/gm) ?? []).length === 5])
  }
  const missing = replay(r => { if (r.build === 'B') r.g.bodyBlankAreaMs = '' })
  checks.push(['空字串不算 0', missing.status === 1 && /表身露白.*沒量到/.test(missing.stdout)])
  writeFileSync(jf, JSON.stringify({ results: good.filter(r => r.build !== 'main~aa'), argv: [], aaLabel: 'main~aa' }))
  const missingAA = call(['--assert'])
  checks.push(['已宣告 A/A 卻缺整組截圖不可當成未開 A/A', missingAA.status === 1 && missingAA.stderr.includes('儀器失效')])
  for (const suffix of ['', '-2', '-3']) {
    const f = join(tdir, `B-pinned${suffix}.summary.json`)
    const trace = JSON.parse(readFileSync(f, 'utf8'))
    trace.summary.counts.checkerboardFrames = null
    trace.summary.eventLatencyMs = [null]
    writeFileSync(f, JSON.stringify(trace))
  }
  const noTrace = replay(() => {})
  checks.push(['追蹤值缺失不可當 0', noTrace.status === 1 && (noTrace.stdout.match(/\| 沒量到 \|$/gm) ?? []).length === 2])
  for (const [name, ok] of checks) { if (!ok) fail += 1; console.log(`${ok ? '✓' : '✗'} 呼叫端|${name}`) }
  if (checks.some(([, ok]) => !ok)) console.log(out + plain.stderr)
  if (BENCHMARK_METRICS.length !== 5) { fail += 1; console.log('✗ 對照表應該是五項指標') }
}

if (SELFTEST) {
  const real = judgeBenchmarkTarget
  const mutants = [
    ['目標取較差(較大)的標竿', (x) => { const r = real(x); const m = Object.entries(x.benchmarks).filter(([, v]) => Number.isFinite(v)); if (!m.length || r.verdict === 'unmeasured') return r; const [n, v] = m.sort((a, b) => b[1] - a[1])[0]; return { ...r, target: v, targetFrom: n, verdict: x.subject - v <= r.resolution ? 'reached' : 'short' } }],
    ['目標只看第一個標竿', (x) => { const first = Object.keys(x.benchmarks)[0]; const r = real({ ...x, benchmarks: { [first]: x.benchmarks[first] } }); return { ...r, missing: real(x).missing } }],
    ['沒量到的受測值當成達標', (x) => (Number.isFinite(x.subject) ? real(x) : { ...real({ ...x, subject: -Infinity }), verdict: 'reached' })],
    ['不留解析度(差一點點就算未達標)', (x) => { const r = real(x); return r.verdict === 'unmeasured' ? r : { ...r, verdict: x.subject <= r.target ? 'reached' : 'short' } }],
    ['解析度不設下限(跑兩次的差量不到時當成無限大)', (x) => { const r = real(x); return r.verdict === 'unmeasured' || Number.isFinite(x.aaDelta) ? r : { ...r, verdict: 'reached' } }],
  ]
  for (const [name, fn] of mutants) {
    const wrong = run(fn, 'mutant')
    const ok = wrong >= 1
    if (!ok) fail += 1
    console.log(`${ok ? '✓' : '✗'} 對照組|${name} → 判定表 ${wrong} 列不符(必須 ≥ 1)`)
  }
}

console.log(fail ? `\n✗ ${fail} 項不符` : `\n✓ 標竿目標判定表全過${SELFTEST ? '(含五個改壞版本的對照組)' : ''}`)
process.exit(fail ? 1 : 0)
