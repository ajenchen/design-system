/**
 * @internal — 按住 Enter / 空白鍵打開浮層:焦點一搬進去,同一次按住的重複按鍵不算數,放開之後才照常(BL-1450)。
 * 規則住 `patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」;接點 = `lib/overlay-portal.tsx`(每一種浮層都經過),加上唯一不經過它的子選單(`components/DropdownMenu/dropdown-menu.tsx`);元件不各自擋。
 *
 * 為什麼:瀏覽器按住不放會一直送 keydown(`event.repeat`),送給**那一刻**有焦點的元素。打開的那一下按在觸發鈕上,之後的重複落在浮層裡第一個控件:
 * 按鈕被按好幾次、選單選到第一項又關又開、下拉自己選了第一個、文字框多出空行。
 *
 * 判法不必追蹤誰按著:這一層畫出來之後,先來的是重複 = 那顆鍵在畫出來之前就按著了。先來的是放開、新按的一下、或視窗失焦(放開的那一下收不到)
 * → 之後的都是在浮層裡按的,不再管(文字框裡按住 Enter 連續換行照舊)。只擋落在這一層裡的,與焦點留在欄位、用 `aria-controls` 操作這一層清單的(搜尋框在欄位裡的下拉):
 * 焦點沒搬進來、也不操作它的浮層(提示、名片)不受影響。
 * 只管 Enter 與空白鍵(會按下去的那兩顆);按住方向鍵打開選單、接著往下走照舊。
 */
const PRESS_KEYS = new Set(['Enter', ' '])
const noted = new WeakSet<Element>()

const worksOn = (target: EventTarget | null, layer: Element): boolean =>
  target instanceof Element && (layer.contains(target)
    || (target.closest('[aria-controls]')?.getAttribute('aria-controls') ?? '').split(' ').some((id) => layer.contains(layer.ownerDocument.getElementById(id))))

/** 浮層的內容元素掛上時呼叫(直接當 `ref` 用;同一個節點只算第一次) */
export function ignoreHeldPress(layer: Element | null): void {
  if (!layer || noted.has(layer)) return
  noted.add(layer)
  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.repeat) return stop()
    if (!PRESS_KEYS.has(event.key) || !worksOn(event.target, layer)) return
    // 空白鍵的重複也要擋:按鈕收到它就算「按著」,放開時會送出 click
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  const stop = () => {
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('keyup', stop, true)
    window.removeEventListener('blur', stop)
  }
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', stop, true)
  window.addEventListener('blur', stop)
}
