/**
 * @internal — 「有字型檔載完了」的唯一訊號(`document.fonts` 的 `loadingdone`)。只有兩處聽:表格三區等高、標籤列與頭像堆疊露幾個(hug-room.ts)。
 * DS 假設字型系統已有、不隨附字型檔(tokens/typography/typography.css `--font-sans`),其他量過字寬的地方不聽:
 * 工具列、分頁列、行事曆曾經聽過,每一次載完都重量會把打開著的浮層裡正在打字的游標弄丟,2026-12-27 拿掉。
 * 每次載完都會響(分段載入的字型、晚掛上的字型);不改聽 `document.fonts.ready`,它只在第一次載完時響。
 */
/** 每次有字型檔載完就叫一次;回傳停止。跟第一次量掛在同一個 effect 裡,中間才不會漏掉一次 */
export function onFontsLoaded(callback: () => void): () => void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts
  fonts?.addEventListener('loadingdone', callback)
  return () => fonts?.removeEventListener('loadingdone', callback)
}
