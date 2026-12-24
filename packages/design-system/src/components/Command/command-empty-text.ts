/**
 * @internal — 訊息列要念的字怎麼交給 Command 根的播報區(`CommandEmptyStatus`,一直掛著、只換裡面的字)。
 *
 * 兩個登記的人,同一支 hook:
 *   - `CommandEmpty` 的字串 children(「沒有選項」)—— 自己登記;
 *   - 放進 `CommandEmpty` 的元素,句子裡另有可按的東西、又要整句念一次(SelectMenu 的「選項載入失敗，請重試」)—— 元素自己登記。
 * 自帶 `role="status"` 的元素(`CommandLoading`)不登記,登記了會念兩次。`null` = 這一刻沒有字要登記,不動別人登記的。
 */
import * as React from 'react'

/** Command 根提供的登記入口;不在 Command 裡 = null。 */
export const EmptyTextContext = React.createContext<((text: string | null) => void) | null>(null)

/** 登記這一列要念的字;卸載或換字時先清掉。 */
export function useEmptyText(text: string | null) {
  const setEmptyText = React.useContext(EmptyTextContext)
  React.useEffect(() => {
    if (text === null) return
    setEmptyText?.(text)
    return () => setEmptyText?.(null)
  }, [text, setEmptyText])
}
