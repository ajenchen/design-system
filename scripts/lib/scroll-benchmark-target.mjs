/**
 * DataTable 捲動效能「標竿目標」的判定(純函式;2026-12-17,BL-011)。
 * 規格:packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md「標竿與目標」。
 *
 * 目標 = 各標竿(AG Grid 37 示範頁、main)在**同一台機器、同一輪交錯量測**裡,同一項指標較好的那個值(本檔的指標全部是越小越好)。
 * 達標 = 受測值 ≤ 目標 + 這一項的量測解析度。解析度 = 同一份建置在同一輪裡跑兩次量到的差(A/A),不小於這一項的最小單位
 * (張數 1 張、毫秒一個影格 16.7ms)—— 比解析度還小的差,同一份程式碼自己跑兩次就會出現,不能拿來說誰好誰壞。
 *
 * 沒量到 ≠ 達標(M37「沒觀察到被當成沒發生」):受測值是 NaN、或每一個標竿都是 NaN → `unmeasured`,不是 `reached`。
 * 只有一部分標竿量到 → 目標取量到的那幾個,`missing` 列出沒量到的(呼叫端要印出來)。
 *
 * 判定表與改壞版本的對照組:scripts/tests/lib/test-scroll-benchmark-target.mjs。
 * 呼叫端:scripts/tools/data-table-benchmark-table.mjs(把快速捲動閘的 --json / --trace 輸出排成對照表)。
 */

/** 一個影格(60Hz)的毫秒數:毫秒類指標的最小單位 */
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「張數 1 張、時間一個影格 16.7ms」
export const FRAME_MS = 16.7

/**
 * 對照表的指標。`unit` = 這一項的最小單位(解析度的下限)。
 * `pick(run)` 從一趟的量測取值;`from` = 值在哪一份輸出裡(gate = 閘的 --json 每趟的 g 欄位;trace = --trace 的摘要)。
 */
export const BENCHMARK_METRICS = [
  { key: 'bodyBlankAreaMs', label: '表身露白 面積×時間(ms)', unit: FRAME_MS, from: 'gate' },
  { key: 'checkerboardFrames', label: '有缺圖的合成幀(張)', unit: 1, from: 'trace' },
  { key: 'blankLongestMs', label: '中央區最長連續空白(ms)', unit: FRAME_MS, from: 'gate' },
  { key: 'eventLatencyMedianMs', label: '輸入延遲 EventLatency 中位(ms)', unit: FRAME_MS, from: 'trace' },
  { key: 'pinnedBlankFrames', label: '釘選區閃白(張)', unit: 1, from: 'gate' },
]

/** 中位數(忽略 NaN;沒有可用值回 NaN) */
export function median(values) {
  const s = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (!s.length) return Number.NaN
  return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

/**
 * @param {{ subject: number, benchmarks: Record<string, number>, aaDelta?: number, unit: number }} input
 *   subject:受測建置這一項的值;benchmarks:各標竿這一項的值(名稱 → 值);
 *   aaDelta:同一份建置同一輪跑兩次的差(量不到就不給 / NaN,解析度退回 unit);unit:這一項的最小單位
 * @returns {{ verdict: 'reached' | 'short' | 'unmeasured', target: number, targetFrom: string | null, resolution: number, shortBy: number, missing: string[] }}
 */
export function judgeBenchmarkTarget({ subject, benchmarks, aaDelta, unit }) {
  const names = Object.keys(benchmarks)
  const measured = names.filter((n) => Number.isFinite(benchmarks[n]))
  const missing = names.filter((n) => !Number.isFinite(benchmarks[n]))
  const resolution = Math.max(unit, Number.isFinite(aaDelta) ? Math.abs(aaDelta) : 0)
  if (!measured.length || !Number.isFinite(subject)) {
    return { verdict: 'unmeasured', target: Number.NaN, targetFrom: null, resolution, shortBy: Number.NaN, missing }
  }
  let targetFrom = measured[0]
  for (const n of measured) if (benchmarks[n] < benchmarks[targetFrom]) targetFrom = n
  const target = benchmarks[targetFrom]
  const shortBy = subject - target
  return { verdict: shortBy <= resolution ? 'reached' : 'short', target, targetFrom, resolution, shortBy: Math.max(0, shortBy), missing }
}
