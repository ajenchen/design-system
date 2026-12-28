// @internal — TimePicker、DatePicker(單日、區間)面板共用的 hook;不隨 index.ts re-export 進 npm public surface。
import * as React from 'react'
import { usePick } from '@/design-system/hooks/use-pick'

/**
 * 面板裡「選了就送出」、產品還沒存完時,面板照哪個值畫、下一欄接著哪個值改(time-picker.spec.md「產品晚一點才存完」)。
 *
 * 記著打開之後送出、產品還沒換上的那幾次:
 * - 有還沒換上的 → 面板用最後送出的那個;先送的那幾次陸續到了也不換回去
 * - 到的值不是自己送的(別人改了、產品改寫過)→ 換成它
 * - 收起再打開 → 從產品目前的值開始(產品不收時看到真的值)
 *
 * @param keyOf 兩個值算不算同一個(產品存回來的寫法可以不同,例少了秒)
 * @returns `[面板的值, 送出]`;跟現在的值一樣就不送(`hooks/use-pick.ts`)
 */
export function useLatePick<T>(value: T, open: boolean, keyOf: (value: T) => string, send?: (next: T) => void): [T, (next: T) => void] {
  const key = keyOf(value)
  const [seen, setSeen] = React.useState<{ key: string; open: boolean; sent: T[] }>({ key, open, sent: [] })
  let { sent } = seen
  // 畫的當下就對,不先用舊的值畫一次。收著時換值不記:面板沒在畫,記了只會讓整個欄位多畫一遍(打開那一刻本來就從目前的值開始)
  if (seen.open !== open || (open && seen.key !== key)) {
    if (open && !seen.open) sent = []
    else if (seen.key !== key) {
      const arrived = sent.findIndex((one) => keyOf(one) === key)
      sent = arrived < 0 ? [] : sent.slice(arrived + 1)
    }
    setSeen({ key, open, sent })
  }
  const pick = usePick(value, (next) => {
    setSeen((prev) => ({ ...prev, sent: [...prev.sent, next] }))
    send?.(next)
  }, keyOf)
  return [sent.length > 0 ? sent[sent.length - 1] : value, pick]
}
