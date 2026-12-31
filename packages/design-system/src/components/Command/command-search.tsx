/**
 * @internal — 只給 command.tsx 用(選值清單的比對另有一條:../SelectMenu/select-menu-search.ts),不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * Command 搜尋的三件事(規則 command.spec.md「定位」搜尋字的前後空白與清空):
 *   (1) 比對前去頭尾空白 —— cmdk 只對選項的 value 去空白、搜尋字原樣拿去比,「日本 」就找不到「日本」。
 *   (2) 搜尋字清空 → 清單回到原本的順序 —— cmdk 1.1.1 `sort()` 直接搬 DOM,搜尋字變空時提早 return、不搬回去。
 *   (3) 開發時提醒:選項外面多包一層,cmdk 排序時會出錯(`useCommandOptionPlace`)。
 *
 * ── 消費的 SSOT ──
 * - cmdk 公開匯出的 `defaultFilter`(算分)與 `useCommandState`(讀它自己的搜尋字)
 */
import * as React from 'react'
import { defaultFilter, useCommandState } from 'cmdk'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { dsDevSubjectOf, dsDevWarn } from '@/design-system/lib/dev-warnings'

/** cmdk 的 `filter`:去掉搜尋字頭尾空白再交給 cmdk 預設算分;只有空白 = 沒在搜尋,每一項都在。 */
export function commandFilter(value: string, search: string, keywords?: string[]): number {
  const query = search.trim()
  return query === '' ? 1 : defaultFilter(value, query, keywords)
}

/** 這份清單由 cmdk 過濾與排序(`shouldFilter` 不是 false);外面過濾好的清單 cmdk 不搬,不必還原 */
export const CommandSortsContext = React.createContext(true)

/**
 * 清單與群組的內容:由「有搜尋字」變成「沒有」的那一下,把內容依 React 的順序重新擺一次 —— **只搬 DOM、不重掛**
 * (command.spec.md「搜尋字的前後空白與清空」)。清空搜尋的往往就是列裡的那顆鈕:重掛會把它換成一顆新的,焦點掉到頁面外,
 * 列自己記住的事(展開了、打到一半的字)也一起歸零。
 *
 * 做法:內容前後各放一個沒有畫面的 key,要還原時兩個對調 —— React 對 key 換了順序的東西是搬不是重建,夾在中間的內容整段重新擺過
 * (挑哪一段搬是 React 自己的做法,換版時由 escape-and-focus-contract-invariant.mjs 的 V-command-order 看著);
 * 搬動時被瀏覽器拿走的焦點,React 在同一次更新裡放回去。cmdk 在清單裡搬群組、在群組裡搬列,所以兩層各要一份。
 * 讀 cmdk 自己的搜尋字而不是 consumer 的:consumer 的字早一步變空,那時擺好會被 cmdk 用舊分數再排一次。
 */
export function CommandOrderedContent({ children }: { children?: React.ReactNode }) {
  const sorts = React.useContext(CommandSortsContext)
  const idle = useCommandState((state) => state.search.trim() === '')
  const [last, setLast] = React.useState({ idle, round: 0 })
  if (last.idle !== idle) setLast({ idle, round: idle && sorts ? last.round + 1 : last.round })
  const [before, after] = last.round % 2 === 0 ? ['a', 'b'] : ['b', 'a']
  return <>{[<React.Fragment key={before} />, <React.Fragment key="content">{children}</React.Fragment>, <React.Fragment key={after} />]}</>
}

const warnedLists = new WeakSet<Element>() // 一份清單只提醒一次,不逐列印

function useCommandOptionPlaceDev(ref: React.ForwardedRef<HTMLDivElement>): React.Ref<HTMLDivElement> {
  const sorts = React.useContext(CommandSortsContext)
  // 在 ref 裡看,不用 effect:搜尋中 cmdk 晚一步才畫這一列(掛載時的 effect 讀不到元素),同一次提交接著就排序出錯
  const check = React.useCallback((option: HTMLDivElement | null) => {
    const list = option?.closest('[cmdk-list]')
    if (process.env.NODE_ENV !== 'production' && sorts && option && list && !warnedLists.has(list) && !option.closest('[cmdk-group-items]') && !option.parentElement?.matches('[cmdk-list-sizer]')) {
      warnedLists.add(list)
      dsDevWarn('command/option-wrapped-outside-group', '[CommandItem] 選項外面多包了一層,又不在 CommandGroup 裡:使用者打字、選項重新排序時整塊畫面會壞掉。改成把選項直接放進 CommandList,或用 CommandGroup 包起來。SSOT:command.spec.md「邊界案例」。', { subject: dsDevSubjectOf(list), detail: option })
    }
  }, [sorts])
  return useComposedRefs<HTMLDivElement>(check, ref)
}

/**
 * CommandItem 的 ref 經過這裡:開發時看選項放的位置對不對;正式建置原樣交回(不多一個 hook、不改 ref)。
 * cmdk 1.1.1 `sort()` 把每個選項搬到群組或清單的最後面,只認得「直接放在清單裡」與「在群組裡(外面多包一層也可以)」,
 * 兩種都不是就 `appendChild(null)` 丟錯,React 把整塊收掉。`shouldFilter={false}` 不排序,不受影響。
 */
export function useCommandOptionPlace(ref: React.ForwardedRef<HTMLDivElement>): React.Ref<HTMLDivElement> {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- 建置時就決定走哪一邊,同一份建置裡不會換
  return process.env.NODE_ENV !== 'production' ? useCommandOptionPlaceDev(ref) : ref
}
