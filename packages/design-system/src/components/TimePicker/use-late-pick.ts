// @internal — TimePicker、DatePicker(單日、區間)面板共用的 hook;不隨 index.ts re-export 進 npm public surface。
import * as React from 'react'
import { usePick } from '@/design-system/hooks/use-pick'

/**
 * 面板裡「選了就送出」、產品還沒存完時,面板照哪個值畫、下一欄接著哪個值改(time-picker.spec.md「產品晚一點才存完」)。
 *
 * 送出、產品還沒換上的那幾次記在 `usePick`(`hooks/use-pick.ts`),這裡只多記打開之後最後送出的那個值:
 * - 有還沒換上的 → 面板用最後送出的那個;先送的那幾次陸續到了也不換回去
 * - 到的值不是自己送的(別人改了、產品改寫過)→ 換成它
 * - 收起那段動畫還是最後選的那個;再打開 → 從產品目前的值開始(產品不收時看到真的值)
 *
 * @param keyOf 兩個值算不算同一個(產品存回來的寫法可以不同,例少了秒)
 * @returns `[面板的值, 送出]`;跟現在的值一樣就不送(`hooks/use-pick.ts`)
 */
export function useLatePick<T>(value: T, open: boolean, keyOf: (value: T) => string, send?: (next: T) => void): [T, (next: T) => void] {
  const [seen, setSeen] = React.useState<{ open: boolean; sent?: [T] }>({ open })
  // 畫的當下就對,不先用舊的值畫一次
  if (seen.open !== open) setSeen(open ? { open } : { ...seen, open })
  const pick = usePick(value, (next) => {
    setSeen({ open, sent: [next] })
    send?.(next)
  }, keyOf)
  // 目前的值後面還有送出的 → 還在等;不在裡面 → 不是自己送的
  const at = pick.memory.indexOf(keyOf(value))
  return [seen.sent && at >= 0 && at < pick.memory.length - 1 ? seen.sent[0] : value, pick]
}
