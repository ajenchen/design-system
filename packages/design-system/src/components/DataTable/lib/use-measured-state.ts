import * as React from 'react'

/**
 * use-measured-state — 放「從畫面量回來的值」的 state:值沒變就**完全不呼叫** setState(2026-12-22)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `render-input-deps.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 *
 * 為什麼不能寫 `set((prev) => (prev === next ? prev : next))`:元件剛重畫過時,React 不會在呼叫當下比較,而是先排一次重畫、
 * 把整個元件函式重跑一遍才發現沒變(React 文件 useState「Caveats」:值相同時「React may need to call your component before ignoring the result」,
 * https://react.dev/reference/react/useState#setstate)。表格元件函式一次要重算每一列的快取鍵,而量測回呼跟著每一次重畫來 ——
 * 拖欄寬 16 步量到 50 次,其中 32 次是量測值沒變的空跑。
 *
 * 只給「誰都直接給新值」的量測用(setter 不收 updater 函式);`last` 記的是最後一次要求的值,不是畫面上的值。
 */
export function useMeasuredState<T extends number | boolean | null>(initial: T): readonly [T, (next: T) => void] {
  const [value, setValue] = React.useState<T>(initial)
  const last = React.useRef<T>(initial)
  const setIfChanged = React.useCallback((next: T) => {
    if (Object.is(last.current, next)) return
    last.current = next
    setValue(next)
  }, [])
  return [value, setIfChanged]
}
