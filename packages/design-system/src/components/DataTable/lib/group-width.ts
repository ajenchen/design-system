/**
 * 拉群組右邊的線時,新的總寬怎麼分給底下的欄(純函式;data-table-header.spec.md「標頭分組」)。
 *
 * 依 `starts`(按下那一刻的寬)的比例分;碰到上下限的欄停在那裡,剩下的由其他欄照比例補 ——
 * 同 AG Grid 37.0.0 `columnResize/groupResizeFeature.ts`(實測 200:100 拉 +90 → 260:130)。
 * 取整用前綴和,總和恆等於 `next`(除非全部的欄都碰到上下限)。
 */
export function distributeGroupWidth(
  starts: readonly number[],
  limits: ReadonlyArray<{ min: number; max?: number }>,
  next: number,
): number[] {
  const out = starts.map((w) => w)
  const fixed = new Set<number>()
  for (;;) {
    const free = starts.map((_, i) => i).filter((i) => !fixed.has(i))
    if (free.length === 0) return out
    const space = next - out.reduce((sum, w, i) => (fixed.has(i) ? sum + w : sum), 0)
    const base = free.reduce((sum, i) => sum + starts[i], 0)
    const share = (i: number) => (base > 0 ? (space * starts[i]) / base : space / free.length)
    // 太小與太大一起夾的話,先夾的那一欄可能其實不必夾:哪一邊差得多就先固定哪一邊(同 CSS flexbox「resolve flexible lengths」)
    const under = free.filter((i) => share(i) < limits[i].min)
    const over = free.filter((i) => share(i) > (limits[i].max ?? Infinity))
    if (under.length === 0 && over.length === 0) {
      let ideal = 0
      let used = 0
      for (const i of free) {
        ideal += share(i)
        out[i] = Math.round(ideal) - used
        used += out[i]
      }
      return out
    }
    const missing = under.reduce((sum, i) => sum + limits[i].min - share(i), 0)
    const extra = over.reduce((sum, i) => sum + share(i) - (limits[i].max ?? Infinity), 0)
    if (missing >= extra) for (const i of under) { out[i] = limits[i].min; fixed.add(i) }
    if (extra >= missing) for (const i of over) { out[i] = limits[i].max ?? out[i]; fixed.add(i) }
  }
}
