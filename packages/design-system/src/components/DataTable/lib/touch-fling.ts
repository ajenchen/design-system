/**
 * touch-fling — 表頭中間區觸控橫滑放手後的慣性(純函式;2026-12-04 BL-107 第 3 項)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `vertical-align.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 * 呼叫端只有 data-table.tsx `makeBindWheelForward` 的觸控段(表頭中間區是 `overflow:hidden`,不接受觸控捲動,橫滑由它手動轉給表身;
 * 修前放手就停,表身是原生捲動、放手會繼續滑 —— 同一張表兩種手感)。規則 → data-table.spec.md「六之二」表頭轉發那一句。
 *
 * 【AI 推導,工程常數,沒有對照任何一家的數值】:
 *   - 初速 = 放手前 `TOUCH_FLING_SAMPLE_MS` 內最早與最晚兩個取樣的位移 ÷ 時間(px/ms;手指往左滑 = 內容往右捲 = 正值)。
 *     最後一次移動距離放手超過取樣窗(手指停住再放)→ 0,不滑。
 *   - 每 ms 乘 `TOUCH_FLING_DECAY_PER_MS`(0.998:半衰期約 350ms,1px/ms 放手約滑 500px),低於 `TOUCH_FLING_MIN_VELOCITY` 停。
 */

/** 算初速只看放手前這段時間內的取樣(ms) */
export const TOUCH_FLING_SAMPLE_MS = 100
/** 每 ms 的速度保留比例 */
export const TOUCH_FLING_DECAY_PER_MS = 0.998
/** 低於這個速度(px/ms)就停 */
export const TOUCH_FLING_MIN_VELOCITY = 0.02

/**
 * 放手當下的初速(px/ms,正值 = scrollLeft 增加的方向)。`samples` = 觸控移動的取樣(時間 ms、指標 clientX),`endT` = 放手時間。
 * 取樣不足兩個、最後一次移動離放手超過取樣窗、或時間差不為正 → 0。
 */
export function touchFlingVelocity(samples: ReadonlyArray<{ t: number; x: number }>, endT: number): number {
  const recent = samples.filter((s) => endT - s.t <= TOUCH_FLING_SAMPLE_MS)
  if (recent.length < 2) return 0
  const first = recent[0]
  const last = recent[recent.length - 1]
  const dt = last.t - first.t
  if (!(dt > 0)) return 0
  const v = (first.x - last.x) / dt
  return Math.abs(v) < TOUCH_FLING_MIN_VELOCITY ? 0 : v
}

/**
 * 慣性的一步:目前速度 `v`(px/ms)經過 `dt` ms → 這一步要捲的距離與新的速度;`done` = 新速度低於門檻(這一步之後停)。
 * 位移 = 這段時間內速度的積分(v × (1 − r^dt) ÷ −ln r),不是 v × dt —— 幀距不均時總滑行距離才與幀率無關。
 */
export function touchFlingStep(v: number, dt: number): { dx: number; v: number; done: boolean } {
  const t = Math.max(0, dt)
  const r = TOUCH_FLING_DECAY_PER_MS
  const next = v * Math.pow(r, t)
  const dx = (v * (1 - Math.pow(r, t))) / -Math.log(r)
  return { dx, v: next, done: Math.abs(next) < TOUCH_FLING_MIN_VELOCITY }
}
