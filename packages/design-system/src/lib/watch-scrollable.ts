import { isLaidOut } from "@/design-system/lib/when-laid-out"

/**
 * @internal — 捲動區「放不放得下」的監看(ScrollArea、SurfaceBody 共用):`region` 或它裡面第一層的東西變大小,就把「任一軸捲得動嗎」交給 `onChange`
 * (差 1px 以內當放得下 = 小數像素捨入;整塊藏著時大小都是 0,不是放得下 → 不送,留著藏之前的,BL-1373)。回「不看了」。
 * `members` = 裡面換了一批也重看:高已經固定(頂到上限、定高的浮層)的捲動區,換一批它自己的大小不變;新來的之後可能再變高(圖片載好)。
 * 不同步讀版面:交給 ResizeObserver 在版面算完時送。沒有它的只有不算版面的測試環境(jsdom),量也量不到。
 *
 * 各邊各給留白的浮層,觸發元素變大小時由 Floating UI 在尺寸通知裡改高(其他的 `overlay-anchor-visibility.ts` 先寫好了),瀏覽器那一輪送不完捲動區的通知,會往頁面丟「ResizeObserver loop」錯誤(BL-1450)。
 * 所以定位外殼一被改樣式就先不看,下一格再接著看(重看一次 = 再送一次)。不在浮層裡的看自己的樣式,只是不必分兩條寫。不由 `overlay-placement.ts` 通知:這種浮層它不看大小。
 */
export function watchScrollable(region: HTMLElement | null | undefined, onChange: (scrolls: boolean) => void, members?: boolean) {
  if (!region || typeof ResizeObserver === "undefined") return
  let frame = 0
  const sizes = new ResizeObserver(() => {
    if (isLaidOut(region)) onChange(region.scrollHeight - region.clientHeight > 1 || region.scrollWidth - region.clientWidth > 1)
  })
  const watch = () => { for (const el of [region, ...region.children]) sizes.observe(el) }
  const pause = () => { cancelAnimationFrame(frame); sizes.disconnect() }
  const changed = new MutationObserver(() => { pause(); frame = requestAnimationFrame(watch) })
  changed.observe(region.closest("[data-radix-popper-content-wrapper]") ?? region, { attributeFilter: ["style"] })
  if (members) changed.observe(region, { childList: true, subtree: true })
  watch()
  return () => { changed.disconnect(); pause() }
}
