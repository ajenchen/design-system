/**
 * @internal — Tooltip 與 HoverCard 的觸發點共用的小函式。獨立一檔:放在 tooltip.tsx 時,只用名片的產品會連整個 Tooltip 一起帶進去。
 */
import type * as React from 'react'
import { readOnceAs } from '@/design-system/lib/touch-hover'

/** @internal — 元素此刻是不是「看得見的焦點」(指標給的不算,同畫框的選擇器,lib/pointer-focus-guard.ts);環境不認 :focus-visible(舊版 jsdom)時當成是,維持 Radix 原行為(HoverCard 的觸發點同一支) */
export function matchesFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible:not([data-pointer-focus])')
  } catch {
    return true
  }
}

/**
 * @internal — HoverCard 的觸發點同一支(兩家 Radix Trigger 的 onFocus 同一個組法)。
 * 讓 Radix Trigger 的 onFocus / onPointerMove 這一次不開提示,而且對 Radix 來說整件事像沒發生(程式搬來的焦點不開提示,見 tooltip.tsx TooltipTrigger onFocus;
 * 壓住不開的提示,見同檔「壓住不開的提示完全靜默」)。
 * Radix 的 onFocus = composeEventHandlers(本元件的 onFocus, 開提示):本元件的 handler 一返回,它就讀**一次** event.defaultPrevented,
 * 是 true 就不呼叫 context.onOpen()(@radix-ui/primitive composeEventHandlers;react-tooltip 1.4.4 dist/index.mjs:209-211);
 * onPointerMove 同一個組法,true 就不呼叫 context.onTriggerEnter()(不排開啟計時器;dist/index.mjs:191-197)。
 * 為什麼不在 Tooltip 根的 onOpenChange 擋(2026-11-26 上午的做法):Radix 在呼叫 onOpenChange **之前**已先呼叫 Provider 的 onOpen
 *(dist/index.mjs:98-106)—— 全站的開啟延遲被關掉,提示又從沒真的打開、不會有 onClose 把它還原,於是下一次滑過任何提示都立刻開
 *(實測:月曆詳情用滑鼠點 × 關掉、焦點回到截斷的事件方塊之後,滑過「下個月」8ms 就開,正常 525ms;tooltip.spec.md「時間參數」初始延遲)。
 * 為什麼不直接 preventDefault:同一個元素上排在 Radix Tooltip 後面的其他 onFocus(工具列 / 分頁的 roving focus、Tabs 自動啟用)也看
 * defaultPrevented,擋了會連它們一起擋。所以只讓「緊接著的那一次讀取」看到 true,讀完當場恢復原值;萬一沒人讀(日後 Radix 改寫),
 * 這一次派送結束時恢復。
 */
export function hideFromRadixOpen(event: React.SyntheticEvent<HTMLElement>) {
  readOnceAs(event, 'defaultPrevented', true)
}

// ── 點擊或按鍵之後,東西換到或露到滑鼠底下 ──
// 瀏覽器在滑鼠底下換了元素時會補一次 pointerover / pointerenter(滑鼠沒動也補),HoverCard 的 Radix 觸發點看到就開始計時 ——
// 點表格的多人格進編輯,格子換成編輯器的新頭像,手不動 0.7 秒後名片自己蓋住剛打開的清單;選完一位、清單收掉,露到滑鼠底下的那一列頭像也一樣。
// Tooltip 聽的是 pointermove,補的這一次沒有 pointermove,不受影響。
// 判法:pointerenter 排在 pointermove 之前,這時記著的還是上一個位置 —— 那一點現在就是這個觸發點 = 它是換到或露到滑鼠底下的,不是滑進來的。
// 不比「座標有沒有變」:放開後手抖 1px 就不同,名片照樣自己開。不用外框比:頭像上疊著 ×,從 × 移回頭像是真的滑進來。
// 只管最近一次動作是點擊或按鍵的時候;捲動把元素帶到滑鼠底下照舊算滑過(滾輪一動就不管,到下一次點擊或按鍵)。
// 狀態由標成純呼叫的 trackPointer 回傳:只有名片讀它,只用提示的包打包時整段不帶。
const last = /* @__PURE__ */ trackPointer()

function trackPointer(): { pointer: { x: number; y: number } | null; acted: boolean } {
  const state: ReturnType<typeof trackPointer> = { pointer: null, acted: false }
  if (typeof document === 'undefined') return state
  const move = (e: PointerEvent) => { state.pointer = { x: e.clientX, y: e.clientY } }
  document.addEventListener('pointermove', move, { capture: true, passive: true })
  document.addEventListener('pointerdown', (e) => { move(e); state.acted = true }, true)
  document.addEventListener('keydown', () => { state.acted = true }, true)
  document.addEventListener('wheel', () => { state.acted = false }, { capture: true, passive: true })
  return state
}

/** @internal — 這一次滑入是不是「點擊或按鍵之後,觸發點換到(或露到)滑鼠底下」。觸控與筆的滑入 = 真的按上去,不算 */
export function appearedUnderPointer({ pointerType, currentTarget }: React.PointerEvent): boolean {
  const { pointer, acted } = last
  return acted && pointerType === 'mouse' && !!pointer && currentTarget.contains(document.elementFromPoint?.(pointer.x, pointer.y))
}

/** @internal — 焦點到了才量的字(`TruncatedText`),量出放不下、提示掛上之後要補開的那一次聚焦(tooltip.tsx TooltipTrigger 壓住時的 onFocus 讀)。由那段字自己記;沒記的(其他壓著的提示)不補開 */
export const lateFocusEvents = new WeakSet<Event>()

const focusWithinEvents = new WeakMap<Event, Element>()
/**
 * @internal — 這一次聚焦落在觸發點**裡面**的連結 / 按鈕,提示照鍵盤聚焦開(在觸發點的 onFocus 裡呼叫;`TruncatedText`)。
 * 觸發點自己聚焦不了,看的是真正拿到焦點的那一個是不是看得見的焦點。預設不這樣做:包著整個欄位的提示,焦點進到欄位裡時不該冒出來。
 * 裡面那一個自己有提示 → 由它出,這一層讓位。
 */
export function markFocusWithin(event: React.FocusEvent<HTMLElement>): void {
  if (event.target !== event.currentTarget && matchesFocusVisible(event.target)) focusWithinEvents.set(event.nativeEvent, event.currentTarget)
}

/** @internal — 觸發點這一次聚焦有沒有被 `markFocusWithin` 記過(Tooltip 的 onFocus 讀) */
export function isMarkedFocusWithin(event: React.FocusEvent<HTMLElement>): boolean {
  return focusWithinEvents.get(event.nativeEvent) === event.currentTarget
}
