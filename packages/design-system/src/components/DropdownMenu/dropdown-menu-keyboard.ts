/**
 * @internal — DropdownMenu 的鍵盤接線:選單開著按 Tab、子選單裡按 Esc(2026-09-25 user 拍板,待辦總帳 B10 / B11)。
 * 不進 barrel(只有 dropdown-menu.tsx 消費)。
 *
 * 2026-09-26 從 dropdown-menu.tsx 拆出(該檔 879 行,超過 `scripts/gates/static/code-quality-audit.mjs` 的 800 行上限;
 * 待辦總帳〇節「dropdown-menu.tsx 879 行超過 800 行上限,拆檔」)。拆法:dropdown-menu.tsx 只留視覺層,
 * 開關狀態 / 觸發點登記 / Tab / Esc 全部住這裡;「從觸發點算下一站」合併進 `lib/focus-after-trigger.ts`(與 SelectMenu 共用一份)。
 *
 * 規則住所 = `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」,本檔只做機械落地:
 *   Tab / Shift+Tab:收起全部層,從「開啟者」往下 / 往上走一站(= 在開啟者上按 Tab)。
 *     Radix 預設把 Tab 擋掉(@radix-ui/react-menu@2.1.16 dist/index.mjs:305;上游 menu.tsx:570-572
 *     https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L570-L572)。
 *   子選單 Esc:只關這一層、焦點回上一層那一項(= ←)。Radix 預設關整棵(menu.tsx:1262-1266
 *     https://github.com/radix-ui/primitives/blob/f7ecd5ab16f5e1e820eb5786a1419a98a2d594ae/packages/react/menu/src/menu.tsx#L1262-L1266)。
 * user 原話(逐字,附條件同意):選單 Tab「你確定這個符合我們一致的設計語言且不違背世界級的設計就這樣做」;
 * 子選單 Esc「你確定這符合我們一致的設計語言且不違背世界級的設計就這樣做」。
 */
import * as React from 'react'
import { flushSync } from 'react-dom'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { focusFromTrigger } from '@/design-system/lib/focus-after-trigger'
import { noteLayerLeftOpen, returnFocusToOpener, useExitStartFocusReturn } from '@/design-system/lib/overlay-focus-return'
import { pointerFocusGuard } from '@/design-system/lib/pointer-focus-guard'
import { pointerDownOutsideEvent, useEarlyOutsidePress } from '@/design-system/lib/overlay-early-press'
import { ESCAPE_LISTENER_PROPS, passEscapeOnIfClosing } from '@/design-system/lib/overlay-escape'
import { isInChildLayer } from '@/design-system/lib/overlay-nesting'

/**
 * Radix 「點到 / 聚焦到外面」事件(與 @radix-ui/react-dismissable-layer dist/index.d.ts 的 PointerDownOutsideEvent | FocusOutsideEvent 同形)。
 * 在這裡寫形狀、不 import Radix:匯入錨定浮層套件的檔要登記在擺放閘(scripts/gates/browser/overlay-placement-ssot-invariant.mjs P2c),這支只是鍵盤接線
 */
type MenuOutsideInteractionEvent = CustomEvent<{ originalEvent: PointerEvent }> | CustomEvent<{ originalEvent: FocusEvent }>

/** 能拿焦點的元素(判斷「觸發點本身能不能當開啟者」用) */
const FOCUSABLE = 'a[href], area[href], button, input, select, textarea, iframe, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]'

/** 選單各層(含收合動畫中還掛著的那層)不是頁面上的一站 */
const isInsideMenu = (el: HTMLElement) => !!el.closest('[data-radix-menu-content]')

/**
 * 選單的「開啟者」—— Tab 離開時從它算下一站。
 * 外層指定了開啟者(ContextMenu,MenuOpenerOverrideContext)時不走這裡。
 * 觸發點自己能聚焦 → 就是它(一般情況)。觸發點只是透明錨點(aria-hidden 的 span)→
 * 改找「宣告 `aria-controls` 指向本選單」的可聚焦元素(ARIA 的 menu button 關係本來就是這樣寫);再不行才找包住觸發點的可聚焦祖先。
 */
function menuOpener(trigger: HTMLElement | null, content: HTMLElement | null): HTMLElement | null {
  if (!trigger) return null
  if (trigger.matches(FOCUSABLE) && !trigger.matches(':disabled')) return trigger
  const id = content?.id
  if (id) {
    const owner = Array.from(trigger.ownerDocument.querySelectorAll<HTMLElement>('[aria-controls]')).find(
      (el) => el !== trigger && (el.getAttribute('aria-controls') ?? '').split(/\s+/).includes(id) && el.matches(FOCUSABLE),
    )
    if (owner) return owner
  }
  return trigger.parentElement?.closest<HTMLElement>(FOCUSABLE) ?? null
}

/**
 * @internal 開啟者由外層指定(2026-12-01,BL-077):ContextMenu 交給 Radix 的觸發點是指標位置的透明錨點、不在 Tab 路上,
 * 開啟者(右鍵 / 長按 / 選單鍵當下的那個元素)由 ContextMenu 在打開時記下;Tab 離開從它算下一站。不在 ContextMenu 裡 = null,照 menuOpener。
 */
export const MenuOpenerOverrideContext = React.createContext<(() => HTMLElement | null) | null>(null)

/** 整個選單(根)共用的鍵盤狀態:誰是觸發點、根內容是哪個元素、這次關閉是不是 Tab 走掉的 */
export interface DropdownMenuKeyboard {
  closeAll: () => void
  /** 外層指定的開啟者(ContextMenu;見 MenuOpenerOverrideContext);null = 由觸發點推 */
  resolveOpener: (() => HTMLElement | null) | null
  triggerRef: React.MutableRefObject<HTMLElement | null>
  contentRef: React.MutableRefObject<HTMLElement | null>
  /** 這次關閉是 Tab 離開 → 焦點已由使用者帶走,關閉時不再自動聚焦(不還觸發點、也不呼叫 consumer 的 onCloseAutoFocus) */
  tabbedOutRef: React.MutableRefObject<boolean>
  /** 有人要它關,或選了一項(產品擋掉預設、自己關或直接刪的也算);之後又在外面捲動、開著就整份被拿掉的不算 —— 虛擬列表把那一列捲走,資料還在、使用者正在捲 */
  closedRef: React.MutableRefObject<boolean>
  /** 這棵選單此刻掛著的各層內容(根 + 子選單,含收合動畫中的)→ 該層的 Esc 處理;判「誰是真正的最上層」用(見 `routeEscapeToTopLayer`) */
  escapeLayers: Map<Element, MenuEscapeLayer>
}

/** 一層選單內容的 Esc 處理(該層 consumer 的 onEscapeKeyDown + DS 的關法) */
interface MenuEscapeLayer {
  escape: (event: KeyboardEvent) => void
}

/** 內容節點第一次掛上時給的開啟序號(Radix 每次重繪可能換一支合併後的 ref,同一個節點重掛不換號;卸載後 WeakMap 自動放掉) */
const menuLayerOrder = new WeakMap<Element, number>()
let menuLayerSequence = 0
/** 已經轉交給最上層處理過的 Esc(同一個事件之後再進任何一層都不重複處理) */
const routedEscapes = new WeakSet<Event>()

/** 這棵選單此刻真正的最上層 = 還在文件裡、最晚掛上的那一層內容(與 Radix 的層疊順序同一個依據:掛上的先後) */
function topMenuLayer(keyboard: DropdownMenuKeyboard): { node: Element; layer: MenuEscapeLayer } | null {
  let top: { node: Element; layer: MenuEscapeLayer; order: number } | null = null
  for (const [node, layer] of keyboard.escapeLayers) {
    if (!node.isConnected) continue
    const order = menuLayerOrder.get(node) ?? 0
    if (!top || order > top.order) top = { node, layer, order }
  }
  return top
}

/**
 * Esc 一次只關最內層(B10;`dropdown-menu.spec.md` 鍵盤表 Esc 列)的保險:收到 Esc 的這一層若不是此刻真正的最上層,
 * 改由最上層處理(它自己的 consumer onEscapeKeyDown + 關法),這一層 preventDefault、不關。回傳 true = 已處理,呼叫端直接 return。
 * 為什麼要有:`@radix-ui/react-dismissable-layer` 1.2 起只有「上一次重繪時是最上層」的那一層在 document 上掛 Esc 監聽
 * (node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs:90、:104-110;1.1 是按下當下才比 `context.layers.size`),
 * 新的一層掛上後,下面幾層要等 `dismissableLayer.update` 觸發的重繪才拿掉監聽。這段空檔(2026-12-06 本機實量:第三層一開就按 8 次錯 2 次、
 * 等 30ms 再按 8 次錯 0 次)按下的 Esc 會先進
 * 下面那幾層(先掛的監聽先跑):根收到 → 整棵關掉;第一層子選單收到 → 關錯層(0.1.0-beta.161 CI 閘 dropdown-menu-keyboard E 案,
 * BL-233 鎖檔升級後出現)。主執行緒忙的時候,使用者連按 → 與 Esc 兩鍵會排在一起送進來,一樣落在這段空檔。
 */
function routeEscapeToTopLayer(keyboard: DropdownMenuKeyboard | null, self: Element | null, event: KeyboardEvent): boolean {
  if (routedEscapes.has(event)) return true
  if (!keyboard || !self) return false
  const top = topMenuLayer(keyboard)
  if (!top || top.node === self) return false
  routedEscapes.add(event)
  top.layer.escape(event)
  // 這一層的 Radix 預設關閉(onDismiss)看到 defaultPrevented 就不跑;最上層之後自己的監聽進來時,上面第一行直接 return
  event.preventDefault()
  return true
}

/**
 * Esc 一次只關最內層(B10)的另一個保險:**沒有任何一層接到**的 Esc,由此刻真正的最上層處理。回傳 true = 已處理。
 * 為什麼要有:`@radix-ui/react-dismissable-layer` 1.2 起每一層只在「上一次重繪時是最上層」才在 document 上掛 Esc 監聽
 * (node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs:90、:104-110)。最上層卸載時(減少動態下子選單用 ← 收起 =
 * 當下卸載,沒有收合動畫),下面那一層要等 `dismissableLayer.update` 排進下一個工作的重繪、再跑完 effect 才掛回監聽;
 * 這段空檔裡按下的 Esc 沒有任何一層收到 → 選單不關(0.1.0-beta.161 CI 開合動畫閘 R0「關閉之後 8 秒內目標仍開著」,
 * 第 8 / 11 輪紅、第 7 / 9 輪綠:那一格 ← 與 Esc 背靠背送進來)。1.1 的監聽一直掛著、按下當下才比層數,沒有這段空檔。
 * 判「沒有任何一層接到」:Radix 的監聽掛在 document 的 capture 階段,一定比冒泡到選單內容的 React onKeyDown 先跑;
 * 接到的那一層不論關或不關都會 preventDefault(Radix 自己關 / DS 的 routeEscapeToTopLayer、closeLevel / consumer 擋下不關),
 * 所以冒泡到這裡還沒被 preventDefault = 沒有任何一層接到。輸入法組字中的 Esc 與 Radix 一樣不算。
 */
function recoverUnhandledEscape(keyboard: DropdownMenuKeyboard | null, event: KeyboardEvent): boolean {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) return false
  if (!keyboard || routedEscapes.has(event)) return false
  const top = topMenuLayer(keyboard)
  if (!top) return false
  routedEscapes.add(event)
  top.layer.escape(event)
  return true
}

/** 內容根元素的 callback ref 用:掛上時把這一層登記進整棵選單,卸載時拿掉 */
function useMenuEscapeLayer(keyboard: DropdownMenuKeyboard | null, escape: (event: KeyboardEvent) => void) {
  const latest = React.useRef(escape)
  latest.current = escape
  const registered = React.useRef<Element | null>(null)
  return React.useCallback(
    (node: Element | null) => {
      if (!keyboard) return
      if (registered.current) keyboard.escapeLayers.delete(registered.current)
      registered.current = node
      if (!node) return
      if (!menuLayerOrder.has(node)) menuLayerOrder.set(node, ++menuLayerSequence)
      keyboard.escapeLayers.set(node, { escape: (event) => latest.current(event) })
    },
    [keyboard],
  )
}
const DropdownMenuKeyboardContext = React.createContext<DropdownMenuKeyboard | null>(null)

/** 根的開關狀態與 modal(觸發鈕在 modal 開著時退出 Tab 路、內容在關閉那一刻還焦點 / 每次打開換一份新的內容都要讀) */
export interface DropdownMenuOpenState { open: boolean; modal: boolean }
const DropdownMenuOpenStateContext = React.createContext<DropdownMenuOpenState>({ open: false, modal: false })
export const useDropdownMenuOpenState = () => React.useContext(DropdownMenuOpenStateContext)

/** 每一層(根 / 每個子選單)各一份:「關掉這一層」。子選單已在收合動畫中時,再按 Esc 交給上一層。 */
export interface DropdownMenuLevel {
  closeLevel: () => void
  triggerRef: React.MutableRefObject<HTMLElement | null>
}
const DropdownMenuLevelContext = React.createContext<DropdownMenuLevel | null>(null)

/**
 * 選單開著按 Tab(B11):收起全部層,焦點從開啟者往下 / 往上走一站;頁面上已沒有下一站 → 留在開啟者(X20)。
 * 只處理「焦點就在這一層」按下的 Tab;子層的 Tab 由子層處理,冒泡到上層時已 defaultPrevented。
 */
function handleMenuTab(event: React.KeyboardEvent<HTMLElement>, keyboard: DropdownMenuKeyboard | null) {
  if (!keyboard || event.key !== 'Tab' || event.defaultPrevented) return
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if ((event.target as Element).closest('[data-radix-menu-content]') !== event.currentTarget) return
  const opener = keyboard.resolveOpener?.() ?? menuOpener(keyboard.triggerRef.current, keyboard.contentRef.current)
  if (!opener) return // 找不到開啟者 → 留給 Radix 預設(不動),總比把焦點丟到頁尾好
  event.preventDefault()
  keyboard.tabbedOutRef.current = true
  // 先同步關掉:modal 選單的 FocusScope 焦點鎖要先解除,否則 focus() 會被拉回選單裡
  flushSync(() => keyboard.closeAll())
  focusFromTrigger(opener, event.shiftKey, isInsideMenu)
}

/** 開關狀態由 DS 這一層擁有、受控地交給 Radix:Tab 離開(B11)與子選單 Esc 傳到根(B10)都要從 DS 這一側關掉選單 */
function useOwnedOpenState(open: boolean | undefined, defaultOpen: boolean | undefined, onOpenChange?: (open: boolean) => void) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
  const resolvedOpen = open ?? uncontrolledOpen
  const setOpen = React.useCallback(
    (nextOpen: boolean) => {
      if (open === undefined) setUncontrolledOpen(nextOpen)
      onOpenChange?.(nextOpen)
    },
    [onOpenChange, open],
  )
  return [resolvedOpen, setOpen] as const
}

export interface OpenStateProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/** 根:開關狀態 + 鍵盤狀態 + 根這一層的「關掉這一層」(交給 `DropdownMenuKeyboardProvider` 包住 Radix Root)。 */
export function useDropdownMenuRootKeyboard({ open, defaultOpen, onOpenChange, modal = false }: OpenStateProps & { modal?: boolean }) {
  const [resolvedOpen, setOpen] = useOwnedOpenState(open, defaultOpen, onOpenChange)
  const openState = React.useMemo<DropdownMenuOpenState>(() => ({ open: resolvedOpen, modal }), [resolvedOpen, modal])
  const triggerRef = React.useRef<HTMLElement | null>(null)
  const contentRef = React.useRef<HTMLElement | null>(null)
  const tabbedOutRef = React.useRef(false)
  const closedRef = React.useRef(false)
  const [escapeLayers] = React.useState(() => new Map<Element, MenuEscapeLayer>())
  const resolveOpener = React.useContext(MenuOpenerOverrideContext)
  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      closedRef.current = !nextOpen
      if (nextOpen) tabbedOutRef.current = false
      setOpen(nextOpen)
    },
    [setOpen],
  )
  const keyboard = React.useMemo<DropdownMenuKeyboard>(
    () => ({ closeAll: () => handleOpenChange(false), resolveOpener, triggerRef, contentRef, tabbedOutRef, closedRef, escapeLayers }),
    [handleOpenChange, resolveOpener, escapeLayers],
  )
  const level = React.useMemo<DropdownMenuLevel>(
    () => ({ closeLevel: () => handleOpenChange(false), triggerRef }),
    [handleOpenChange],
  )
  return { resolvedOpen, handleOpenChange, keyboard, level, openState }
}

/** 子選單:開關狀態 + 「關掉這一層」(B10:Esc 只關最內層、焦點回上一層那一項)。 */
export function useDropdownMenuSubKeyboard({ open, defaultOpen, onOpenChange }: OpenStateProps) {
  const [resolvedOpen, handleOpenChange] = useOwnedOpenState(open, defaultOpen, onOpenChange)
  const parent = React.useContext(DropdownMenuLevelContext)
  const triggerRef = React.useRef<HTMLElement | null>(null)
  const level = React.useMemo<DropdownMenuLevel>(
    () => ({
      closeLevel: () => {
        // 這一層已經在收合動畫中(Radix 的 DismissableLayer 還掛著、仍是最上層)→ 這次 Esc 屬於上一層
        if (!resolvedOpen) {
          parent?.closeLevel()
          return
        }
        // 與 Radix 子選單的 ← 同一組動作(上游 menu.tsx:1271-1274 onOpenChange(false) + trigger.focus())
        handleOpenChange(false)
        triggerRef.current?.focus()
      },
      triggerRef,
    }),
    [handleOpenChange, parent, resolvedOpen],
  )
  return { resolvedOpen, handleOpenChange, level }
}

/** 根用:鍵盤狀態 + 根這一層 + 開關狀態(`useDropdownMenuRootKeyboard` 的回傳值原樣傳進來) */
export function DropdownMenuKeyboardProvider({ keyboard, level, openState, children }: {
  keyboard: DropdownMenuKeyboard
  level: DropdownMenuLevel
  openState: DropdownMenuOpenState
  children: React.ReactNode
}) {
  return React.createElement(
    DropdownMenuOpenStateContext.Provider,
    { value: openState },
    React.createElement(
      DropdownMenuKeyboardContext.Provider,
      { value: keyboard },
      React.createElement(DropdownMenuLevelContext.Provider, { value: level }, children),
    ),
  )
}

/** 子選單用:這一層(`useDropdownMenuSubKeyboard` 的回傳值原樣傳進來) */
export function DropdownMenuLevelProvider({ level, children }: { level: DropdownMenuLevel; children: React.ReactNode }) {
  return React.createElement(DropdownMenuLevelContext.Provider, { value: level }, children)
}

/** 觸發點:記下它,選單開著按 Tab 時從它算下一站(B11) */
export function useMenuTriggerRef<T extends HTMLElement>(ref: React.ForwardedRef<T>) {
  const keyboard = React.useContext(DropdownMenuKeyboardContext)
  return useComposedRefs<T>(keyboard?.triggerRef as React.Ref<T> | undefined, ref)
}

type TriggerFocusHandlers = {
  [K in 'onPointerDown' | 'onFocus' | 'onKeyDown' | 'onBlur']?: React.DOMAttributes<HTMLButtonElement>[K]
}

/**
 * 觸發鈕:滑鼠點觸發鈕收起選單,不畫鍵盤焦點框(2026-12-12,BL-444)。
 * 選單在指標**按下**的那一下就收起(Radix DropdownMenuTrigger onPointerDown),關閉那一刻(BL-415,下方 useMenuContentKeyboard)
 * 由 DS 程式聚焦觸發鈕 —— 這一下比瀏覽器自己的滑鼠聚焦早:Chromium 依之前的互動判程式聚焦(指標打開時 Radix 擋掉了按下的聚焦,
 * 頁上沒有過滑鼠聚焦,或剛用過鍵盤)→ 判 `:focus-visible`;接著的滑鼠聚焦碰到已經聚焦的鈕不重判,框就留著(0.1.0-beta.162 實測,
 * BL-415 前等收起動畫播完才還、瀏覽器的滑鼠聚焦先落地,沒有這個框)。
 * = `lib/pointer-focus-guard.ts` 的第三個差異「按著指標時落下的焦點就是指標給的」(focus-canonical.md「什麼時候畫(真焦點)」),
 * 同 Tabs 分頁 / Slider 把手掛 `pointerFocusGuard`:全域外描邊寫 `:focus-visible:not([data-pointer-focus])`;鍵盤打開再 `Esc`、
 * 鍵盤 Tab 進來照畫。consumer 的同名 handler 先跑(asChild 子元件自己的 handler 由 Radix Slot 再合併)。
 */
export function triggerPointerFocusHandlers(own: TriggerFocusHandlers): Required<TriggerFocusHandlers> {
  return {
    onPointerDown: (e) => { own.onPointerDown?.(e); pointerFocusGuard.onPointerDown(e) },
    onFocus: (e) => { own.onFocus?.(e); pointerFocusGuard.onFocus(e) },
    onKeyDown: (e) => { own.onKeyDown?.(e); pointerFocusGuard.onKeyDown(e) },
    onBlur: (e) => { own.onBlur?.(e); pointerFocusGuard.onBlur(e) },
  }
}

/** 子選單觸發項:記下它,子選單按 Esc 只關這一層時焦點回到它(B10) */
export function useSubMenuTriggerRef<T extends HTMLElement>(ref: React.ForwardedRef<T>) {
  const level = React.useContext(DropdownMenuLevelContext)
  return useComposedRefs<T>(level?.triggerRef as React.Ref<T> | undefined, ref)
}

/**
 * 根內容:記下它(觸發點是透明錨點時靠它的 id 找開啟者)、接上 Tab、Tab 離開時擋掉關閉後的自動聚焦。
 * 還給誰照 Radix 內建 default(close 時 focus 還 trigger;outside-interaction 例外照 Radix `hasInteractedOutsideRef` 的同一個判斷,
 * 下方 `onInteractOutside`;W3C APG menubar「Escape: …return focus to the element…from which the menu was opened」)。
 * 例外一:Tab 離開 —— 焦點已由使用者帶到下一站,沒有「關閉後自動聚焦」這回事 → 擋掉 Radix 的還觸發點,
 * 也不轉給 consumer 的 onCloseAutoFocus(否則像「還焦點給編輯器」的 consumer 會把焦點拉回去,X21)。
 * 例外二:開啟者跟著被移除的那一項走了(BL-064;沒有登記接力的 → 它原來位置的下一站,BL-1083;下方交給 useExitStartFocusReturn 的 onCloseAutoFocus 末段)。
 *
 * **什麼時候還:關閉的那一刻,不等收起動畫**(2026-12-11,BL-415;規則 keyboard-model-canonical.md「關了之後焦點去哪」:336,
 * 實作 = 全 DS 一支 `lib/overlay-focus-return.ts` `useExitStartFocusReturn`,同 Popover / Dialog / Sheet / FileViewer)。
 * 修前 Radix 等收起動畫播完、FocusScope 卸載才還(`@radix-ui/react-dropdown-menu` 2.2.2 dist/index.mjs:114-117 的 onCloseAutoFocus),
 * 這段期間焦點還在淡出中的選單項上 —— 鍵盤 Esc 後立刻按 Enter,執行了剛關掉的選單裡反白的那一項(0.1.0-beta.162 實測)。
 * 現在內容一變成關閉:淡出中的選單 `inert`、照上面的判斷把焦點還出去;卸載時不再搬第二次。
 * **每次打開都是全新的一份內容**(`contentKey`):收起動畫中又被打開時,Radix 沿用同一個節點、漫遊游標還記著上次反白的那一項 →
 * 鍵盤重新打開會落在那一項,不是規格的第一項(dropdown-menu.spec.md「A11y 預設」Focus)。換一份內容 = Radix 照全新打開的落點走
 * (鍵盤 → 第一項、指標 → 選單本身);關著時換 key 本來就是新掛上,沒有差別。
 */
export function useMenuContentKeyboard<T extends HTMLElement>(
  ref: React.ForwardedRef<T>,
  onKeyDown: React.KeyboardEventHandler<T> | undefined,
  onCloseAutoFocus: ((event: Event) => void) | undefined,
  onEscapeKeyDown: ((event: KeyboardEvent) => void) | undefined,
  onInteractOutside: ((event: MenuOutsideInteractionEvent) => void) | undefined,
  onPointerDownOutside: ((event: CustomEvent<{ originalEvent: PointerEvent }>) => void) | undefined,
) {
  const keyboard = React.useContext(DropdownMenuKeyboardContext)
  const { open, modal } = React.useContext(DropdownMenuOpenStateContext)
  // 每次打開換一份新的內容(見上方說明):React「依 props 調整 state」的寫法,打開的那一次重繪就換 key
  const [session, setSession] = React.useState({ open, key: 0 })
  if (session.open !== open) setSession({ open, key: open ? session.key + 1 : session.key })
  // 與 Radix 同一個判準記「互動過外面」(Radix 的那一份不外露):非 modal 任何外面的互動、modal 只有右鍵 → 關閉時不還觸發鈕
  const interactedOutsideRef = React.useRef(false)
  // 剛開就按在外面、Radix 還沒開始聽(lib/overlay-early-press.ts):照它本來的順序 —— onPointerDownOutside → onInteractOutside → 沒被擋就關。
  // Radix 自己那一份「互動過外面」記不到這一下 → 卸載時它會把焦點搶回觸發鈕,所以另外記著、到時擋掉
  const earlyClosedRef = React.useRef(false)
  // consumer 先跑;沒擋 = 照 Radix DropdownMenuContent 的 onInteractOutside 記(右鍵 = button 2 或 Ctrl+左鍵)
  const handleInteractOutside = (event: MenuOutsideInteractionEvent) => {
    const original = event.detail.originalEvent
    earlyPress.noteHandled(original)
    onInteractOutside?.(event)
    if (event.defaultPrevented) return
    const isRightClick = 'button' in original && (original.button === 2 || (original.button === 0 && original.ctrlKey === true))
    if (!modal || isRightClick) interactedOutsideRef.current = true
  }
  const earlyPress = useEarlyOutsidePress((press) => {
    if (isInChildLayer(keyboard?.contentRef.current, press)) return
    const event = pointerDownOutsideEvent(press)
    onPointerDownOutside?.(event)
    handleInteractOutside(event)
    if (event.defaultPrevented) return
    earlyClosedRef.current = interactedOutsideRef.current
    keyboard?.closeAll()
  })
  const attachEarlyPress = earlyPress.attach
  const exitFocus = useExitStartFocusReturn({
    // 關閉時的判斷鏈(Tab 離開 → consumer → 移除接力),關閉那一刻由這支 hook 呼叫一次
    onCloseAutoFocus: (event: Event) => {
      if (keyboard && !keyboard.closedRef.current && event.currentTarget instanceof Element) noteLayerLeftOpen(event.currentTarget)
      if (keyboard?.tabbedOutRef.current) {
        keyboard.tabbedOutRef.current = false
        event.preventDefault()
        return
      }
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented) return
      // 指標造成的收起(點觸發鈕收起、滑鼠點選項;BL-444 同族):觸發鈕還在就還給它、明說 focusVisible: false,不畫鍵盤框 ——
      // 全 DS 一支 returnFocusToOpener 的「Radix 有觸發點」那一條(同 SelectMenu;keyboard-model-canonical.md「指標收起不畫鍵盤框」)。
      // 鍵盤收起、按在外面收起它不動(不 preventDefault),由 radixDefault 還(Radix 原樣)。修前滑鼠點選項後觸發鈕畫框(BL-415 前後都是,0.1.0-beta.162 實測)。
      // 觸發鈕跟著被移除的那一項走了(列上 ⋯ 選單的「刪除」):Radix 照常還給它 = 還給不在文件裡的元素、焦點掉到 body → 一律由它找落點:
      // 登記過的移除接力(BL-064)→ 沒登記就從觸發鈕原來的位置找下一站(BL-1083;keyboard-model-canonical.md「關了之後焦點去哪」)。
      const trigger = keyboard?.triggerRef.current ?? openedFromRef.current
      returnFocusToOpener(event, trigger, { noTrigger: !trigger?.isConnected })
    },
    // 開啟落點不傳:Radix Menu 的 onOpenAutoFocus 是私有參數(react-menu 2.2.2 dist/index.d.ts:63-64 MenuContentImplPrivateProps),
    // 它自己的落點就是「聚焦選單本身」(dist/index.mjs:302-305)= 這支的預設 node.focus();而且每次打開換一份新內容,收起中重開走不到那條路
    // consumer 沒擋時 Radix 自己會做的那一步(同上 dist/index.mjs:114-117):沒互動過外面就還給觸發鈕
    radixDefault: () => {
      if (!interactedOutsideRef.current) keyboard?.triggerRef.current?.focus()
      interactedOutsideRef.current = false
    },
    modal,
  })
  const attachExitFocus = exitFocus.ref
  // 選了一項、在外面捲動,照先後記:最後一件是捲動 = 那一列是被捲走的(closedRef)。打開時歸零:上一次關過、這次由程式打開的也算
  React.useEffect(() => {
    if (!keyboard || !open) return
    const { closedRef, contentRef } = keyboard
    closedRef.current = false
    const doc = contentRef.current?.ownerDocument ?? document
    const inMenu = (event: Event) => event.target instanceof Node && !!contentRef.current?.contains(event.target)
    const onSelect = (event: Event) => { if (inMenu(event)) closedRef.current = true }
    const onScroll = (event: Event) => { if (!inMenu(event)) closedRef.current = false }
    doc.addEventListener('menu.itemSelect', onSelect, true)
    doc.addEventListener('scroll', onScroll, true)
    return () => {
      doc.removeEventListener('menu.itemSelect', onSelect, true)
      doc.removeEventListener('scroll', onScroll, true)
    }
  }, [keyboard, open])
  const mountedNodeRef = React.useRef<T | null>(null)
  // 打開它的那一顆:觸發鈕跟著列一起卸載時 triggerRef 已經清空,關閉時還要從它原來的位置找落點
  const openedFromRef = React.useRef<HTMLElement | null>(null)
  // 根這一層被轉交 Esc 時的關法 = Radix 根的預設(onDismiss → onOpenChange(false)),關閉後照常還焦點給觸發點
  const registerEscapeLayer = useMenuEscapeLayer(keyboard, (event) => {
    onEscapeKeyDown?.(event)
    if (event.defaultPrevented || !keyboard) return
    event.preventDefault()
    keyboard.closeAll()
  })
  const setRef = useComposedRefs<T>(React.useCallback(
    (node: T | null) => {
      if (keyboard) keyboard.contentRef.current = node
      // 新掛上的一份內容(每次打開一份):「互動過外面」從頭記
      if (node && node !== mountedNodeRef.current) { interactedOutsideRef.current = false; earlyClosedRef.current = false; openedFromRef.current = keyboard?.triggerRef.current ?? null }
      if (node) mountedNodeRef.current = node
      attachExitFocus(node)
      registerEscapeLayer(node)
      attachEarlyPress(node)
    },
    [keyboard, registerEscapeLayer, attachExitFocus, attachEarlyPress],
  ), ref)
  return {
    ref: setRef,
    /** 交給 Radix Content 的 key:每次打開換一份新的內容(見上方說明) */
    contentKey: session.key,
    // 子選單的按鍵也經 React 樹冒泡到這裡(子選單 Portal 在根內容的 React 子樹裡),所以「沒有任何一層接到的 Esc」只在根補一次
    onKeyDown: (event: React.KeyboardEvent<T>) => {
      onKeyDown?.(event)
      handleMenuTab(event, keyboard)
      recoverUnhandledEscape(keyboard, event.nativeEvent)
    },
    // 根不是此刻的最上層(子選單剛開、Radix 還沒拿掉根的監聽)→ 交給最上層;是 → 照舊交給 consumer,再由 Radix 預設關整棵
    // 選單已經在收 → 這一下不屬於它,交給下一層(lib/overlay-escape.ts)
    escapeProps: { ...ESCAPE_LISTENER_PROPS, onEscapeKeyDown: (event: KeyboardEvent) => {
      if (passEscapeOnIfClosing(event, keyboard?.contentRef.current)) return
      if (routeEscapeToTopLayer(keyboard, keyboard?.contentRef.current ?? null, event)) return
      onEscapeKeyDown?.(event)
    } },
    onInteractOutside: handleInteractOutside,
    // 交給 Radix:關閉那一刻已經還過 → 擋掉卸載時的第二次;沒有收起動畫(減少動態)→ 照上面的判斷鏈 + Radix 原樣在卸載時還
    onCloseAutoFocus: (event: Event) => {
      exitFocus.onCloseAutoFocus(event)
      if (earlyClosedRef.current) event.preventDefault()
    },
  }
}

/**
 * 子選單內容:Tab 同樣收起全部層、從根的開啟者往下走(W3C「close all menus and submenus」);
 * Esc 只關這一層、焦點回上一層那一項(B10)。preventDefault 讓 Radix 的 rootContext.onClose() 不跑
 *(composeEventHandlers 見 defaultPrevented 就跳過內建 handler);consumer 自己 preventDefault = 不關,照 Radix 慣例。
 * 這一層不是此刻的最上層時(更深的子選單剛開),Esc 交給最上層(`routeEscapeToTopLayer`)。
 */
export function useSubMenuContentKeyboard<T extends HTMLElement>(
  ref: React.ForwardedRef<T>,
  onKeyDown: React.KeyboardEventHandler<T> | undefined,
  onEscapeKeyDown: ((event: KeyboardEvent) => void) | undefined,
) {
  const keyboard = React.useContext(DropdownMenuKeyboardContext)
  const level = React.useContext(DropdownMenuLevelContext)
  const nodeRef = React.useRef<T | null>(null)
  const escapeThisLevel = (event: KeyboardEvent) => {
    onEscapeKeyDown?.(event)
    if (event.defaultPrevented || !level) return
    event.preventDefault()
    level.closeLevel()
  }
  const registerEscapeLayer = useMenuEscapeLayer(keyboard, escapeThisLevel)
  const setRef = useComposedRefs<T>(nodeRef as React.Ref<T>, registerEscapeLayer, ref)
  return {
    ref: setRef,
    onKeyDown: (event: React.KeyboardEvent<T>) => {
      onKeyDown?.(event)
      handleMenuTab(event, keyboard)
    },
    escapeProps: { ...ESCAPE_LISTENER_PROPS, onEscapeKeyDown: (event: KeyboardEvent) => {
      if (passEscapeOnIfClosing(event, nodeRef.current)) return
      if (routeEscapeToTopLayer(keyboard, nodeRef.current, event)) return
      escapeThisLevel(event)
    } },
  }
}
