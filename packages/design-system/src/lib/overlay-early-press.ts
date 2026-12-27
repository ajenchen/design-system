/**
 * @internal — 浮層剛開的那一瞬間就按在外面:Radix 還沒開始聽,由 DS 補上(BL-305)。
 *
 * 為什麼會弄丟:`@radix-ui/react-dismissable-layer`(1.2.4 dist/index.mjs `usePointerDownOutside`)掛上後要等 `setTimeout(0)` 才在 document 上聽
 * pointerdown —— 它怕「把這一層打開的那一下」又把它關掉。瀏覽器讓輸入先於計時器:主執行緒忙的時候,打開浮層的那一下與緊接著按在外面的那一下
 * 排在一起送進來,第二下到的時候計時器還沒跑 → 沒有人聽到,浮層留著、焦點卻已經離開(例:右鍵選單開著,換一列再按右鍵、馬上左鍵點別處)。
 *
 * 做法:內容根元素一掛上就由 DS 聽,到 Radix 開始聽為止;這段期間的按下交給呼叫端照 Radix 本來的順序處理。
 * 「把這一層打開的那一下」不會誤收:要先在 document 的捕獲階段看到它才算 —— 掛上的時候那一下已經過了那個階段。
 *
 * 只給**不擋背景**的浮層(選單、Popover 與用它做的下拉 / 日曆):按在外面的那一下同時命中目標,浮層必須跟著收。
 * Dialog / Sheet 不接:它們蓋住整頁,這麼早的一下是衝著蓋住前的畫面按的,照現況不動作,不拿來關掉剛開的對話框。
 */

import { useLatest } from '@/design-system/hooks/use-latest'
import * as React from 'react'

const deaf = new WeakMap<Element, boolean>()

/** 內容根元素掛上時呼叫(同一個節點只算第一次):記下「Radix 還沒開始聽」,到它開始聽為止。 */
export function noteOverlayMounted(node: Element): void {
  const win = node.ownerDocument.defaultView
  if (!win || deaf.has(node)) return
  deaf.set(node, true)
  // 第一個計時器排在 Radix 的之前(它在同一個工作裡稍後才排),第二個就一定在它之後才跑 —— 不看機器快慢
  win.setTimeout(() => { win.setTimeout(() => { deaf.set(node, false) }, 0) }, 0)
}

/** 這一刻 Radix 還沒開始聽這一層的「按在外面」 */
export const isOverlayDeaf = (node: Element): boolean => deaf.get(node) === true

/**
 * 給按下當下就收的浮層(選單)。`onMissed` 只在 Radix 沒聽到的那一下呼叫;Radix 有聽到的由 `noteHandled` 認出來、不重複處理。
 * 等 click 才收的浮層(Popover)自己判,見 popover.tsx `useDroppedOutsidePress`。
 */
export function useEarlyOutsidePress(onMissed: (press: PointerEvent) => void) {
  const latest = useLatest(onMissed)
  const [handled] = React.useState(() => new WeakSet<Event>()) // 弱引用:事件指著關掉的那一份,留著就收不回記憶體
  const attach = React.useCallback((node: HTMLElement | null) => {
    const win = node?.ownerDocument.defaultView
    if (!node || !win || deaf.has(node)) return
    const doc = node.ownerDocument
    let press: PointerEvent | null = null
    const stop = () => {
      doc.removeEventListener('pointerdown', onCapture, true)
      win.removeEventListener('pointerdown', onBubble)
    }
    const onCapture = (event: PointerEvent) => {
      if (isOverlayDeaf(node)) press = event
      else stop()
    }
    // 冒泡到 window 才判:Radix 的監聽在 document 上,它有聽到的話已經先跑完了;被產品擋下(stopPropagation)的那一下照 Radix 不算
    const onBubble = (event: PointerEvent) => {
      if (event !== press) return
      press = null
      if (handled.has(event) || !node.isConnected || node.getAttribute('data-state') !== 'open') return
      if (event.target instanceof Node && node.contains(event.target)) return
      latest.current(event)
    }
    noteOverlayMounted(node)
    doc.addEventListener('pointerdown', onCapture, true)
    win.addEventListener('pointerdown', onBubble)
    win.setTimeout(() => { win.setTimeout(stop, 0) }, 0)
  }, [handled, latest])
  return { attach, noteHandled: React.useCallback((event: Event) => { handled.add(event) }, [handled]) }
}

/** 與 Radix 按在外面時給的同一種事件(可以 preventDefault) */
export const pointerDownOutsideEvent = (press: PointerEvent) =>
  new CustomEvent<{ originalEvent: PointerEvent }>('dismissableLayer.pointerDownOutside', { cancelable: true, detail: { originalEvent: press } })
