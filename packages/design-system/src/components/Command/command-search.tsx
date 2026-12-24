/**
 * @internal — 只給 command.tsx 用(選值清單的比對另有一條:../SelectMenu/select-menu-search.ts),不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * Command 搜尋的兩件事(規則 command.spec.md「定位」搜尋字的前後空白與清空):
 *   (1) 比對前去頭尾空白 —— cmdk 只對選項的 value 去空白、搜尋字原樣拿去比,「日本 」就找不到「日本」。
 *   (2) 搜尋字清空 → 清單回到原本的順序 —— cmdk 1.1.1 `sort()` 直接搬 DOM,搜尋字變空時提早 return、不搬回去。
 *
 * ── 消費的 SSOT ──
 * - cmdk 公開匯出的 `defaultFilter`(算分)與 `useCommandState`(讀它自己的搜尋字)
 */
import * as React from 'react'
import { defaultFilter, useCommandState } from 'cmdk'

/** cmdk 的 `filter`:去掉搜尋字頭尾空白再交給 cmdk 預設算分;只有空白 = 沒在搜尋,每一項都在。 */
export function commandFilter(value: string, search: string, keywords?: string[]): number {
  const query = search.trim()
  return query === '' ? 1 : defaultFilter(value, query, keywords)
}

/** 這份清單由 cmdk 過濾與排序(`shouldFilter` 不是 false);外面過濾好的清單 cmdk 不搬,不必還原 */
export const CommandSortsContext = React.createContext(true)

/**
 * 清單內容:由「有搜尋字」變成「沒有」的那一下重新掛一次,順序照 React 的樣子重來。
 * 讀 cmdk 自己的搜尋字而不是 consumer 的:consumer 的字早一步變空,那時重掛會被 cmdk 用舊分數再排一次。
 */
export function CommandListContent({ children }: { children?: React.ReactNode }) {
  const sorts = React.useContext(CommandSortsContext)
  const idle = useCommandState((state) => state.search.trim() === '')
  const [last, setLast] = React.useState({ idle, round: 0 })
  if (last.idle !== idle) setLast({ idle, round: idle && sorts ? last.round + 1 : last.round })
  return <React.Fragment key={last.round}>{children}</React.Fragment>
}
