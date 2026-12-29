/**
 * @internal — 按住 Enter / 空白鍵打開或關掉浮層:焦點換了地方,同一次按住的重複按鍵不算數,放開之後才照常(BL-1450)。
 * 規則住 `patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」;接點 = 每一種浮層建傳送門時帶給 `lib/overlay-portal.tsx`(必填;提示不帶),加上唯一不經過它的子選單(`components/DropdownMenu/dropdown-menu.tsx`);元件不各自擋。
 *
 * 為什麼:瀏覽器按住不放會一直送 keydown(`event.repeat`),送給**那一刻**有焦點的元素。
 * - 打開:按在觸發鈕上,之後的重複落在浮層裡第一個控件 —— 按鈕被按好幾次、選單選到第一項又關又開、下拉自己選了第一個、文字框多出空行。
 * - 關掉:按在 ×、取消、選單的一項上,焦點還給觸發鈕,之後的重複又把浮層打開。
 *
 * 判法:新按的一下(`!event.repeat`)記住此刻開著哪幾層、按在哪一層;接下來的重複都是同一次按住 —— 落在「那時沒開著的一層」裡不算
 * (不看有沒有新掛上:收起動畫還沒播完就再打開,Radix 沿用同一個節點);按的那一層已經收了,落在哪裡都不算。
 * 放開不必另外聽:放開之後再按一定先來一下新按的。其他照瀏覽器原樣(一般按鈕按住會連按、文字框裡按住 Enter 連續換行)。
 * 「作用在一層」= 焦點在它裡面,或焦點留在欄位、用 `aria-controls` 操作它的清單(搜尋框在欄位裡的下拉);提示、名片兩者都不是,不受影響。
 * 只管 Enter 與空白鍵(會按下去的那兩顆);按住方向鍵打開選單、接著往下走照舊。
 */

/**
 * 掛著的一層:新按的那一下它開著嗎、按到的是它嗎。
 * 只弱引用元素:這一份整頁共用、留到下一次按鍵,直接拿著的話,最後關掉的那一層(連同它背後的整張表)就收不回來。
 */
type Layer = WeakRef<Element> & { openThen?: boolean; pressed?: boolean }
let layers: Layer[] = []

const onKeyDown = (event: KeyboardEvent) => {
  const target = event.target
  if (!(target instanceof Element) || (event.key !== 'Enter' && event.key !== ' ')) return
  const controls = (target.closest('[aria-controls]')?.getAttribute('aria-controls') ?? '').split(' ')
  for (const ref of layers) {
    const layer = ref.deref()
    const isOpen = layer?.isConnected && !layer.matches('[data-state="closed"]')
    const worksOn = layer && (layer.contains(target) || controls.some((id) => layer.contains(document.getElementById(id))))
    if (!event.repeat) {
      ref.openThen = isOpen
      ref.pressed = isOpen && worksOn
    } else if ((ref.pressed && !isOpen) || (!ref.openThen && worksOn)) {
      // 空白鍵的重複也要擋:按鈕收到它就算「按著」,放開時會送出 click
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }
}

// 整頁只掛這一個、不隨浮層增減:每一層各掛一個的話,只用滑鼠的人滑過提示就一直累積
if (typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown, true)

/** 此刻掛著的每一層(本體),照掛上的先後;遮罩一定緊排在本體前面(`lib/overlay-portal.tsx` `Layer`)。並存的對話框用它分誰比自己晚打開(`lib/overlay-coexistence.ts`) */
export const mountedLayers = (): Element[] => layers.map((ref) => ref.deref()).filter((el): el is Element => !!el?.isConnected)

/** 浮層的內容元素掛上時呼叫(直接當 `ref` 用) */
export function ignoreHeldPress(layer: Element | null): void {
  if (!layer) return
  // 按到的那一層收回記憶體了也先留著(到下一次新按):同一次按住還要認得它
  layers = layers.filter((ref) => ref.pressed || ref.deref())
  if (!layers.some((ref) => ref.deref() === layer)) layers.push(new WeakRef(layer))
}
