import type * as React from 'react'
import { pressLandedInDom } from './pointer-press'

/** 轉交過的事件:在 DOM 上沒有落在本體裡,仍算按在本體上 */
const relayed = new WeakSet<Event>()

/**
 * @internal — 動作鈕畫在本體**外面**的元件(分頁的 `inlineAction`、側欄列的 `inlineActions`:本體是按鈕,裡面不能再放按鈕),
 * 在那顆鈕上按右鍵 = 在本體上按右鍵 → 交給本體自己的 `onContextMenu`(`ContextMenuTrigger asChild` 合進來的那一支)。
 * 檔案列、表格列、樹狀列的「⋯」在本體裡面,瀏覽器本來就往上傳(context-menu.spec.md「結構」)。
 *
 * 不是另一份右鍵選單:沒有自己的開關、位置與項目;本體沒有 `onContextMenu` 就什麼都不掛。
 * 接法:`<外層 {...relayContextMenu(props.onContextMenu, 本體的 ref)}>`。
 */
export function relayContextMenu<E extends Element>(handler: React.MouseEventHandler<E> | undefined, body: { readonly current: E | null }): React.DOMAttributes<Element> {
  if (!handler) return {}
  return {
    onContextMenu: (event) => {
      // 只收按在這一層裡的:動作鈕打開的選單傳送到 body,React 仍把它的事件往上送到這裡
      if (!body.current || !pressLandedInDom(event)) return
      // 觸控長按不轉:手指放上去時,動作鈕自己的選單已經開了
      if ((event.nativeEvent as Partial<PointerEvent>).pointerType === 'touch') return
      // 換成本體,`anchor="trigger"` 的選單才對齊本體;React 每呼叫完一支處理都會自己重設它
      relayed.add(event.nativeEvent)
      event.currentTarget = body.current
      handler(event as React.MouseEvent<E>)
    },
  }
}

/** @internal 這一下右鍵算不算按在本體上:DOM 上真的落在本體裡(`pressLandedInDom`),或是上面那支轉交過來的 */
export function contextMenuLandedOnBody(event: React.MouseEvent<Element>): boolean {
  return relayed.has(event.nativeEvent) || pressLandedInDom(event)
}
