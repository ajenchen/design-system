/**
 * @internal — 按住 Enter / 空白鍵打開或關掉浮層:焦點換了地方,同一次按住的重複按鍵不算數,放開之後才照常(BL-1450)。
 * 規則住 `patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」;接點 = `lib/overlay-portal.tsx`(每一種浮層都經過),加上唯一不經過它的子選單(`components/DropdownMenu/dropdown-menu.tsx`);元件不各自擋。
 *
 * 為什麼:瀏覽器按住不放會一直送 keydown(`event.repeat`),送給**那一刻**有焦點的元素。
 * - 打開:按在觸發鈕上,之後的重複落在浮層裡第一個控件 —— 按鈕被按好幾次、選單選到第一項又關又開、下拉自己選了第一個、文字框多出空行。
 * - 關掉:按在 ×、取消、選單的一項上,焦點還給觸發鈕,之後的重複又把浮層打開。
 *
 * 判法:一次按住 = 從新按的一下到放開(或視窗失焦,放開的那一下收不到)。這一次按住的重複,落在「按下之後才打開的那一層」裡不算;
 * 按下時作用在某一層、而那一層已經收了,落在哪裡都不算。其他照瀏覽器原樣(一般按鈕按住會連按、文字框裡按住 Enter 連續換行)。
 * 「作用在一層」= 焦點在它裡面,或焦點留在欄位、用 `aria-controls` 操作它的清單(搜尋框在欄位裡的下拉);提示、名片兩者都不是,不受影響。
 * 只管 Enter 與空白鍵(會按下去的那兩顆);按住方向鍵打開選單、接著往下走照舊。
 */
const PRESS_KEYS = new Set(['Enter', ' '])
const layers = new WeakSet<Element>()
/** 這一次按住之後才打開的;新按的一下、放開、失焦就換一份新的 */
let openedSince = new WeakSet<Element>()
/** 這一次按下時作用到的 */
let pressedOn: Element[] = []

const isGone = (layer: Element): boolean => !layer.isConnected || layer.matches('[data-state="closed"]')
/** 這個元素作用在哪幾層(由內到外;多層疊在一起時不只一層) */
const layersOf = (target: EventTarget | null): Element[] => {
  if (!(target instanceof Element)) return []
  const controlled = (target.closest('[aria-controls]')?.getAttribute('aria-controls') ?? '').split(' ').map((id) => target.ownerDocument.getElementById(id))
  const found: Element[] = []
  for (const start of [target, ...controlled]) for (let el: Element | null = start; el; el = el.parentElement) if (layers.has(el)) found.push(el)
  return found
}

const startOver = (on: Element[] = []) => {
  openedSince = new WeakSet()
  pressedOn = on
}
const onKeyDown = (event: KeyboardEvent) => {
  if (!PRESS_KEYS.has(event.key)) return
  const on = layersOf(event.target)
  if (!event.repeat) return startOver(on.filter((layer) => !isGone(layer)))
  if (!on.some((layer) => openedSince.has(layer)) && !pressedOn.some(isGone)) return
  // 空白鍵的重複也要擋:按鈕收到它就算「按著」,放開時會送出 click
  event.preventDefault()
  event.stopImmediatePropagation()
}

// 整頁只掛這一組、不隨浮層增減:每一層各掛一組的話,只用滑鼠的人滑過提示就一直累積。浮層只用 WeakSet 記,拿掉的不會被抓著
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', (event) => { if (PRESS_KEYS.has(event.key)) startOver() }, true)
  window.addEventListener('blur', () => startOver())
}

/** 浮層的內容元素掛上時呼叫(直接當 `ref` 用;同一個節點只算第一次) */
export function ignoreHeldPress(layer: Element | null): void {
  if (!layer || layers.has(layer)) return
  layers.add(layer)
  openedSince.add(layer)
}
