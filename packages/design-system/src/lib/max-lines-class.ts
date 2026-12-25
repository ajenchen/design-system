import { lineClampClass } from '@/lib/utils'

/**
 * 列的 `labelMaxLines` / `descMaxLines` 換成限行數的 class:`'none'`、0 與超過 6 都不截(兩個 prop 的說明)。
 * 限行數本身的寫法在 `./utils.ts` 的 `lineClampClass`(那裡超過 6 收成 6)。
 * @internal
 */
export function maxLinesClass(maxLines: number | 'none'): string | undefined {
  return maxLines === 'none' || maxLines > 6 ? undefined : lineClampClass(maxLines)
}
