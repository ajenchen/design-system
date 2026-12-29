/**
 * 列的尺寸通知裡,虛擬化器當場把整張內容改高。看著「比列淺」那幾層的觀察者,瀏覽器那一輪送不到,會往頁面丟
 * 「ResizeObserver loop completed with undelivered notifications」,產品的錯誤監看會收到。
 * 改高那一刻先不看(`pause`),下一格再接著看:接上時一定會通知一次,本來也是下一格才輪到它,不會漏、不會晚。
 */
export function pauseWatch(ro: ResizeObserver, el: Element): { pause: () => void; stop: () => void } {
  let held = 0
  return {
    pause() {
      if (held) return
      ro.unobserve(el)
      held = requestAnimationFrame(() => { held = 0; ro.observe(el) })
    },
    stop() { cancelAnimationFrame(held) },
  }
}
