#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#標竿量測的有效樣本 「報表沿用檢查的逐趟判定，排除無效樣本。受測版、任一指定標竿或已啟用的同版重測若沒有有效截圖樣本，該跑法的五項均列為沒量到。」 sha:748c676cda33
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#標竿與目標 「受測值 ≤ 目標 + 解析度就算達標」 sha:188f23ad79aa
 * @implements-reviewed 2026-12-19: 標竿與目標這版(BL-731)只改表格最後一列「連續手勢 / 有缺圖的合成幀」的現況與根因說明(新句「2026-12-19 根因與兩面實驗」);目標怎麼取、達標判定與沒量到不算達標的句子沒變,本檔判定不用改
 * @implements-reviewed 2026-12-18: 同一天這一段最後的結果換成面板(BL-673)之後那一輪(新字「15 格達標 9 格(同一輪面板前 8 格;2026-12-17 五輪 10 / 8 / 10 / 10 / 8)」,沒到的格由 5 格變 6 格並改寫根因);目標怎麼取、達標判定、停止條件一字未改,本檔判定不用改
 * @implements-reviewed 2026-12-18: 這一段的「地板」那一條後面加了「結構換代時的地板」(參考舊結構、受測單一捲動盒時滑鼠滾輪快捲兩項改以 1.6 倍為上限,BL-709);本檔引的達標判定那一句字沒變,出表與判定不用改
 * @implements-reviewed 2026-12-20: 標竿與目標段只改「沒到的 6 格」第一列(釘選欄上滾輪 / 輸入延遲)的現值、目標出處與根因說明,新字「51.3ms(2026-12-20 重量;2026-12-18 是 55.9ms)」;判定規則(目標取兩者較好、解析度、停止條件)一字未改,本檔判定與判定表不需改(BL-709 ③ 規格核對 M1)
 * @implements-reviewed 2026-12-20: 標竿與目標段在「停止條件」後加「根因查到哪裡算夠」一條,並把 2026-12-18 的結果表換成 r5 這一輪的表(新字「2026-12-20 結果(r5,最後一輪效能輪」);達標判定那一句字沒變,出表與判定不用改
 * @implements-reviewed 2026-12-20: 同日標竿與目標段結果表「滑鼠滾輪快捲 / 輸入延遲」與「連續手勢 / 有缺圖的合成幀」兩列照規格核對必修 1 改字(新字「探針 A 55.1ms(各趟 55.1 / 83.2 / 49.1,3 對 3 分開,也達標)」「已知取捨,預設不收」);達標判定那一句字沒變,出表與判定不用改
 * @implements-reviewed 2026-12-20: 同日標竿與目標段再次結果表照規格核對 N2 輪替重量改寫(「滑鼠滾輪快捲 / 輸入延遲」判達標、移出,新字「「滑鼠滾輪快捲 / 輸入延遲」照輪替重量判達標、移出」「沒到的 3 列(4 格)」「15 格達標 11 格」);達標判定那一句字沒變,出表與判定不用改
 * @implements-reviewed 2026-12-20: 同日標竿與目標段第三次改字:結果段與「連續手勢 / 有缺圖的合成幀」那一列照 N2 再驗必修 1 改成照讀數寫(新字「不能只歸給先後,先後與兩次量測之間的機器狀態都可能」「是先後還是機器狀態分不開」);達標判定那一句字沒變,出表與判定不用改
 * DataTable 捲動效能對照表:把快速捲動閘(scripts/gates/browser/data-table-fast-scroll.mjs)同一輪交錯量測的
 * `--json` 與 `--trace` 輸出排成「每份建置 × 五項指標」,並照規格判受測建置每一項有沒有到標竿目標。
 * 規格:packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md「標竿與目標」;
 * 判定只有一份:scripts/lib/scroll-benchmark-target.mjs(判定表 scripts/tests/lib/test-scroll-benchmark-target.mjs)。
 *
 * 用法:
 *   node scripts/tools/data-table-benchmark-table.mjs <results.json> <trace 目錄> --mode=pinned|gesture|mouse \
 *     --subject=<受測建置名> --benchmarks=<標竿建置名,逗號分隔> [--assert]
 *
 *   node scripts/tools/data-table-benchmark-table.mjs --build-ag-demo=<輸出目錄> [--root=<另一棵原始碼樹>]
 *     建 AG Grid 37.0.0 對照頁(scripts/lib/ag-grid-demo.mjs:`pin500` 純文字、`same-content` 跟我們的範例同一份內容、
 *     `ds` 同一份內容用我們的 DataTable),印出可以直接接在快速捲動閘 `--builds=` 後面的 `<名>=<目錄>#<網址>`。
 *
 * 每份建置每一項取各趟的中位數(輸入延遲 = 各追蹤趟中位數的中位數)。解析度用同一輪裡 `<標竿>~aa`(閘自動多量的同一份建置)
 * 與該標竿的差;那一輪沒有 A/A 就退回這一項的最小單位。跨機器、跨輪的數字不能混排(只吃同一份 results.json)。
 * 截圖量測先由正式閘的 classifyRun 逐趟判定。必要組別沒有可用趟時，整張表不得判達標。
 * `--assert`:任何一項未達標或沒量到 → exit 1(預設只出表,exit 0)。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { classifyRun, DEFAULT_GESTURE_PX } from '../lib/fast-scroll-gate-policy.mjs'
import { BENCHMARK_METRICS, judgeBenchmarkTarget, median } from '../lib/scroll-benchmark-target.mjs'

const args = process.argv.slice(2)
const demoDir = args.find((a) => a.startsWith('--build-ag-demo='))?.slice('--build-ag-demo='.length)
if (demoDir) {
  const { buildAgGridDemo } = await import('../lib/ag-grid-demo.mjs')
  const { resolveSourceRoot } = await import('../lib/ds-source-harness.mjs')
  console.log((await buildAgGridDemo(resolve(demoDir), { root: resolveSourceRoot() })).join(','))
  process.exit(0)
}
const [resultsPath, traceDir] = args.filter((a) => !a.startsWith('--'))
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const mode = opt('mode', 'pinned')
const subject = opt('subject', '')
const benchmarks = opt('benchmarks', '').split(',').filter(Boolean)
if (!resultsPath || !traceDir || !subject || !benchmarks.length) {
  console.error('用法:data-table-benchmark-table.mjs <results.json> <trace 目錄> --mode=… --subject=… --benchmarks=a,b [--assert]')
  process.exit(2)
}
const input = JSON.parse(readFileSync(resultsPath, 'utf8'))
const results = input.results.filter((r) => r.mode === mode)
const builds = [...new Set(results.map((r) => r.build))]
for (const need of [subject, ...benchmarks]) {
  if (!builds.includes(need)) { console.error(`✗ ${resultsPath} 的 ${mode} 跑法裡沒有建置「${need}」(有:${builds.join('、')})`); process.exit(2) }
}
// 正式閘每種跑法都用記錄的 --gesture-px，未指定才採預設。缺 argv 不能推斷量測距離。
const argv = input.argv
const gesturePx = Array.isArray(argv) && argv.every((a) => typeof a === 'string')
  ? Number(argv.find((a) => a.startsWith('--gesture-px='))?.slice('--gesture-px='.length) ?? DEFAULT_GESTURE_PX) : NaN
const aaOf = benchmarks.find((b) => input.aaLabel === `${b}~aa` || builds.includes(`${b}~aa`))
const required = new Set([subject, ...benchmarks, ...(aaOf ? [`${aaOf}~aa`] : [])])
const usable = new Map(builds.map((b) => [b, []]))
for (const { build, g, frames, scrolled } of results) {
  // 出表的三種跑法都需要截圖幾何。缺欄位不能走 classifyRun 給 wheel 的不適用分支。
  const complete = Number.isFinite(gesturePx) && gesturePx > 0 && Number.isFinite(scrolled) &&
    Number.isFinite(g?.presented) && Number.isFinite(g?.bandsPerFrame) && Array.isArray(frames)
  const run = complete ? classifyRun({ g, frames, scrolled, gesturePx }) : { usable: false, why: '缺少有效的 argv、捲動距離或截圖幾何' }
  if (run.usable) usable.get(build).push(g)
  else console.error(`· ${build}/${mode} 這一趟作廢(${run.why})`)
}
const failed = [...required].filter((b) => !usable.get(b)?.length)
if (failed.length) console.error(`✗ 儀器失效：${failed.join('、')} 在 ${mode} 一趟可用的都不剩，無法判定達標`)

// 追蹤另跑，不能按趟號與截圖配對。沒有 A/A 追蹤時，原判定照舊退回最小單位。
const traceFiles = existsSync(traceDir) ? readdirSync(traceDir) : []
const traceOf = (build) => traceFiles
  .filter((f) => f.endsWith('.summary.json') && new RegExp(`^${build.replace('~', '_').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-${mode}(-\\d+)?\\.summary\\.json$`).test(f))
  .map((f) => JSON.parse(readFileSync(join(traceDir, f), 'utf8')))
  .filter((t) => {
    if (t?.build === build && t.mode === mode && Number.isFinite(t.scrolled) && t.scrolled > 0 && !t.error && t.summary) return true
    console.error(`· ${build}/${mode} 追蹤作廢(建置、跑法、捲動或摘要無效)`)
    return false
  })
  .map((t) => t.summary)
const traces = new Map(builds.map((b) => [b, traceOf(b)]))
const valueOf = (build, metric) => {
  const valid = usable.get(build)
  if (!valid.length) return NaN
  if (metric.from === 'gate') return median(valid.map((g) => g[metric.key]))
  const trips = traces.get(build)
  if (metric.key === 'checkerboardFrames') return median(trips.map((t) => t.counts?.checkerboardFrames))
  return median(trips.map((t) => median(Array.isArray(t.eventLatencyMs) ? t.eventLatencyMs : [])))
}
const fmt = (v, unit) => (Number.isFinite(v) ? (unit === 1 ? v.toFixed(0) : v.toFixed(1)) : '沒量到')
const shown = builds.filter((b) => !b.endsWith('~aa'))
console.log(`跑法 ${mode};受測 ${subject};標竿 ${benchmarks.join('、')}(每項取各趟中位數;目標 = 標竿裡較好的值;解析度 = 同一份建置跑兩次的差,不小於最小單位)`)
console.log(`| 指標 | ${shown.join(' | ')} | 目標(取自) | 解析度 | ${subject} 是否達標 |`)
console.log(`|---|${shown.map(() => '---').join('|')}|---|---|---|`)
let notReached = 0
for (const metric of BENCHMARK_METRICS) {
  const value = Object.fromEntries(builds.map((b) => [b, valueOf(b, metric)]))
  const aaDelta = aaOf ? value[`${aaOf}~aa`] - value[aaOf] : Number.NaN
  const verdict = judgeBenchmarkTarget({ subject: failed.length ? NaN : value[subject], benchmarks: Object.fromEntries(benchmarks.map((b) => [b, value[b]])), aaDelta, unit: metric.unit })
  if (verdict.verdict !== 'reached') notReached += 1
  const word = verdict.verdict === 'reached' ? '達標' : verdict.verdict === 'short' ? `未達標(差 ${fmt(verdict.shortBy, metric.unit)})` : '沒量到'
  const missing = verdict.missing.length ? `;${verdict.missing.join('、')} 沒量到` : ''
  console.log(`| ${metric.label} | ${shown.map((b) => fmt(value[b], metric.unit)).join(' | ')} | ${Number.isFinite(verdict.target) ? `${fmt(verdict.target, metric.unit)}(${verdict.targetFrom})` : '—'}${missing} | ${fmt(verdict.resolution, metric.unit)} | ${word} |`)
}
if (args.includes('--assert') && notReached) { console.error(`✗ ${notReached} 項未達標或沒量到`); process.exit(1) }
