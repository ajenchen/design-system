/**
 * @internal — 選單開著時,焦點停著的那一項被拿掉(產品這時才藏起它、權限變了、按了不關選單的「移除」)→ 焦點接到哪(2026-12-27,BL-1450);
 * 沒被拿掉、只是變成停用 → 停在原處,方向鍵從那裡走。
 * 不進 barrel(只有 dropdown-menu-keyboard.ts 消費):主選單與子選單各掛一份,右鍵選單、工具列的「⋯」、分割按鈕、
 * 帳號選單的內容都是 DropdownMenuContent,一起生效。
 *
 * 規則住 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」:下一項 → 上一項 → 選單本身,焦點不可因 DOM unmount 掉到 `body`。
 * 順序判斷不在這裡另寫:呼叫 `lib/collection-removal-focus.ts` 的 `removalRelayTarget`。本檔只回答「選單裡有哪幾項」與「什麼時候算被移除」。
 *
 * 為什麼要自己接:Radix 只有鎖焦點的選單會接(`@radix-ui/react-focus-scope` 1.3.5 dist/index.mjs 的 handleMutations 掛在 `if (!trapped) return` 後面;
 * `trapped` = `@radix-ui/react-menu` 2.3.1 的 `trapFocus`,`modal={false}` 與每一層子選單都是 false),我們的選單預設不鎖
 * (dropdown-menu.spec.md「A11y 預設」)→ 焦點掉到 `body`,方向鍵、`Esc` 以外的鍵都送不進選單。鎖焦點的那一種 Radix 接到選單本身,
 * 鍵盤打開時再從第一項開始;這裡先接好,兩種選單落點一樣(觀察器在節點掛上時就建立,比 Radix 掛在 effect 裡的早收到)。
 */
import { removalRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { canTakeFocus, handFocusTo, isFocusLost } from '@/design-system/lib/overlay-focus-return'

/** 在哪一層選單裡:Radix 掛的內容根(子選單住在父選單的 DOM 裡,所以要一層一層認)。滑鼠離開整個視窗時 React 給的去處是 window,沒有 closest → undefined */
export const menuOf = (node: EventTarget | null) => (node as Partial<Element> | null)?.closest?.('[data-radix-menu-content]')
const ITEM = '[role^="menuitem"]'
/** 停用又沒說明原因的,鍵盤停不到(dropdown-menu-disabled-reason.tsx:有原因的帶著說明原因的 `aria-describedby`)→ 不是落點 */
const isStop = (item: HTMLElement) => !item.hasAttribute('data-disabled') || item.hasAttribute('aria-describedby')

/** 看著的每一層。弱引用:節點丟掉,監聽跟著走,不用收 */
const watched = new WeakSet<HTMLElement>()

/**
 * 掛在每一層選單內容上的 ref(主選單、子選單各一份):看著這一層。同一個節點只看一次、ref 拆下時不停:
 * 選單開著時外層重畫,React 可能把同一個節點的 ref 拆下再掛上,跟著重來就忘了焦點停在哪一項,那一項接著被拿掉就沒人接。
 */
export function relayItemRemoval(menu: HTMLElement | null) {
  if (!menu || watched.has(menu)) return
  watched.add(menu)
  /** 焦點停著的那一項;焦點在子選單裡 = 打開它的那一項(兩個一起被拿掉時,由這一層接) */
  let held: HTMLElement | null = null
  /** 這一層的每一項,照順序;拿掉之後靠它從原來的位置找。項目有增減就重算 */
  let items: HTMLElement[] = []
  const list = () => Array.from(menu.querySelectorAll<HTMLElement>(ITEM)).filter((item) => menuOf(item) === menu)
  const onFocusIn = ({ target }: FocusEvent) => {
    if (menuOf(target) !== menu) return
    held = (target as Element).closest<HTMLElement>(ITEM)
    if (held && !items.includes(held)) items = list()
  }
  const observer = new MutationObserver(() => {
    const [gone, before] = [held, items]
    items = list()
    // 還在、也接得住焦點(用 `hidden`、class 或行內樣式藏起來的接不住)→ 沒事
    if (!gone || (menu.contains(gone) && canTakeFocus(gone))) return
    held = null
    // 焦點已經在別處(產品自己搬走、使用者點了外面),或選單正在收起(關閉那一步會還焦點)→ 不搶
    const now = menu.ownerDocument.activeElement
    if (menu.dataset.state !== 'open' || (now !== gone && !isFocusLost(now, menu))) return
    // 它原來的位置 = 留下來的上一項之後,再數過中間換掉的幾項:同一項只是重掛(變成停用、說明原因;整份換 key)→ 落在新的那一顆
    const above = before.slice(0, before.indexOf(gone))
    const kept = above.filter((item) => items.includes(item)).pop()
    const fresh = above.length - (kept ? above.indexOf(kept) + 1 : 0)
    const start = kept ? items.indexOf(kept) + 1 : 0
    let at = start
    while (at < start + fresh && at < items.length && !before.includes(items[at])) at++
    const stops = items.map((item) => (isStop(item) ? item : null))
    const target = removalRelayTarget([...stops.slice(0, at), null, ...stops.slice(at)], at, menu)
    if (target) handFocusTo(target)
  })
  /** 停著的那一項後來變成停用:Radix 在停得到的裡面找不到「現在這一項」,↓ 變成第一項、↑ 變成最後一項 → 從它的位置往下、往上找,沒有就不動;選單傳了 `loop` 就從另一頭接著找 */
  const onKeyDown = (event: KeyboardEvent) => {
    if (!held || event.target !== held || isStop(held) || !/^Arrow(Down|Up)$/.test(event.key) || hasModifier(event) || event.shiftKey) return
    event.preventDefault() // Radix 看到就不再自己找
    const rows = event.key === 'ArrowUp' ? list().reverse() : list()
    const at = rows.indexOf(held)
    rows.slice(at + 1).concat(menu.dataset.loop === 'true' ? rows.slice(0, at) : []).find((item) => isStop(item) && canTakeFocus(item))?.focus()
  }
  menu.addEventListener('focusin', onFocusIn)
  menu.addEventListener('keydown', onKeyDown)
  observer.observe(menu, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] })
}
