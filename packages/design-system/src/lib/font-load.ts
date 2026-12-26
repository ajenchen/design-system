/**
 * @internal — 「有字型檔載完了」的唯一訊號(`document.fonts` 的 `loadingdone`)。量過字寬、把結果留著用的地方都要聽:字型檔晚到時字變寬變窄,
 * 但字型名稱、容器的寬都沒變,也不會重畫,不聽就一直用備用字型量到的舊寬(BL-1292)。
 * 每次載完都會響(分段載入的字型、晚掛上的字型);不改聽 `document.fonts.ready`,它只在第一次載完時響。
 * 量的東西自己會跟著字變寬、又有 ResizeObserver 看著的不必聽。
 */
/** 每次有字型檔載完就叫一次;回傳停止。跟第一次量掛在同一個 effect 裡,中間才不會漏掉一次 */
export function onFontsLoaded(callback: () => void): () => void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts
  fonts?.addEventListener('loadingdone', callback)
  return () => fonts?.removeEventListener('loadingdone', callback)
}
