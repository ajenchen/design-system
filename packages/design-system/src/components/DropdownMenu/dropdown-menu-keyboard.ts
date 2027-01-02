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
import { useLatest } from '@/design-system/hooks/effects'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { DRAG_ACTIVATION_DISTANCE_PX } from '@/design-system/lib/drag-visual'
import { focusFromTrigger } from '@/design-system/lib/focus-after-trigger'
import { listen } from '@/design-system/lib/listen'
import { hasModifier, isOpenKey, skipModified } from '@/design-system/lib/modifier-keys'
import { noteLayerLeftOpen, pointAtContent, returnFocusToOpener, useExitStartFocusReturn } from '@/design-system/lib/overlay-focus-return'
import { isOutOfSight } from '@/design-system/lib/overlay-anchor-visibility'
import { pointerFocusGuard } from '@/design-system/lib/pointer-focus-guard'
import { pointerDownOutsideEvent, useEarlyOutsidePress } from '@/design-system/lib/overlay-early-press'
import { passEscapeOnIfClosing } from '@/design-system/lib/overlay-escape'
import { isInChildLayer } from '@/design-system/lib/overlay-nesting'
import { STILL_FRAMES } from '@/design-system/lib/watch-shift'
import { getLastUserInput } from '@/design-system/hooks/use-input-modality'
import { menuOf, relayItemRemoval } from './dropdown-menu-item-removal'

/**
 * Radix 「點到 / 聚焦到外面」事件(與 @radix-ui/react-dismissable-layer dist/index.d.ts 的 PointerDownOutsideEvent | FocusOutsideEvent 同形)。
 * 在這裡寫形狀、不 import Radix:匯入錨定浮層套件的檔要登記在擺放閘(scripts/gates/browser/overlay-placement-ssot-invariant.mjs P2c),這支只是鍵盤接線
 */
type MenuOutsideInteractionEvent = CustomEvent<{ originalEvent: PointerEvent }> | CustomEvent<{ originalEvent: FocusEvent }>

/** 能拿焦點的元素(判斷「觸發點本身能不能當開啟者」用) */
const FOCUSABLE = 'a[href], area[href], button, input, select, textarea, iframe, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]'

/** 選單各層(含收合動畫中還掛著的那層)不是頁面上的一站 */
const isInsideMenu = (el: HTMLElement) => !!menuOf(el)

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
  /** 開著時最後一次捲動之後,打開它的那一列看不到:這時整份被拿掉 = 虛擬列表把那一列捲走,資料還在、使用者正在捲 → 不猜落點。有人要它關就不算 */
  awayRef: React.MutableRefObject<boolean>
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
  if (hasModifier(event)) return
  if (menuOf(event.target) !== event.currentTarget) return
  const opener = keyboard.resolveOpener?.() ?? menuOpener(keyboard.triggerRef.current, keyboard.contentRef.current)
  if (!opener) return // 找不到開啟者 → 留給 Radix 預設(不動),總比把焦點丟到頁尾好
  event.preventDefault()
  keyboard.tabbedOutRef.current = true
  // 先同步關掉:modal 選單的 FocusScope 焦點鎖要先解除,否則 focus() 會被拉回選單裡
  focusFromTrigger(opener, event.shiftKey, () => flushSync(keyboard.closeAll), isInsideMenu)
}

/** 開關狀態由 DS 這一層擁有、受控地交給 Radix:Tab 離開(B11)與子選單 Esc 傳到根(B10)都要從 DS 這一側關掉選單 */
function useOwnedOpenState(open: boolean | undefined, defaultOpen: boolean | undefined, onOpenChange?: (open: boolean) => void) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
  const resolvedOpen = open ?? uncontrolledOpen
  // 從頭到尾同一支:產品的 `onOpenChange` 常是當場寫的,跟著換的話,每次重畫整份內容的 ref 都拆下再掛上(擺放、浮層疊、記住的那一項全部重來)
  const latest = useLatest({ open, onOpenChange })
  const setOpen = React.useCallback(
    (nextOpen: boolean) => {
      if (latest.current.open === undefined) setUncontrolledOpen(nextOpen)
      latest.current.onOpenChange?.(nextOpen)
    },
    [latest],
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
  const awayRef = React.useRef(false)
  const resolveOpener = React.useContext(MenuOpenerOverrideContext)
  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      awayRef.current = false
      if (nextOpen) tabbedOutRef.current = false
      setOpen(nextOpen)
    },
    [setOpen],
  )
  const keyboard = React.useMemo<DropdownMenuKeyboard>(
    () => ({ closeAll: () => handleOpenChange(false), resolveOpener, triggerRef, contentRef, tabbedOutRef, awayRef }),
    [handleOpenChange, resolveOpener],
  )
  const level = React.useMemo<DropdownMenuLevel>(
    () => ({ closeLevel: () => handleOpenChange(false), triggerRef }),
    [handleOpenChange],
  )
  return { resolvedOpen, handleOpenChange, keyboard, level, openState }
}

/** 子選單:開關狀態 + 「關掉這一層」(B10:Esc 只關最內層、焦點回上一層那一項)。 */
export function useDropdownMenuSubKeyboard({ open, defaultOpen, onOpenChange }: OpenStateProps) {
  const [resolvedOpen, setOpen] = useOwnedOpenState(open, defaultOpen, onOpenChange)
  const triggerRef = React.useRef<HTMLElement | null>(null)
  // 繞 Radix 一條(@radix-ui/react-dismissable-layer 1.2.5 起的 `isMountingRef`;1.2.4 沒有):子選單剛掛上、setTimeout 0 之前,焦點移到上一層不算離開。
  // 滑鼠停夠時間、剛好在那一拍移走,就沒有人收,子選單一直留著。做法:打開當場畫完(Radix 的計時先排),緊接著的下一個計時補看一次焦點。
  // 只在一種情況動手:Radix 要求打開之後那一次,焦點已經在上一層、又不是開它的那一項 → 關掉。產品自己傳 `open` / `defaultOpen` 打開的不看;鍵盤打開時焦點在子選單裡或開它的那一項上,不受影響。
  // 何時能拿掉:Radix 升版後,檢查 dropdown-menu-keyboard-invariant.mjs 的弄壞「剛打開的那一拍不補看」不再變紅 = Radix 自己會收,這段(連同 flushSync)就刪掉
  const handleOpenChange = React.useCallback((nextOpen: boolean) => {
    if (!nextOpen) return setOpen(false)
    flushSync(() => setOpen(true))
    setTimeout(() => {
      const trigger = triggerRef.current, now = trigger?.ownerDocument.activeElement
      if (now && now !== trigger && menuOf(now) === menuOf(trigger)) setOpen(false)
    })
  }, [setOpen])
  const parent = React.useContext(DropdownMenuLevelContext)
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
// 回傳型別寫明:React 19 型別的 callback ref 推出來會帶沒匯出的內部名字,型別檔產不出來(TS4058);寫法同 React 18 的 RefCallback
export function useMenuTriggerRef<T extends HTMLElement>(ref: React.ForwardedRef<T>): (node: T | null) => void {
  const keyboard = React.useContext(DropdownMenuKeyboardContext)
  return useComposedRefs<T>(keyboard?.triggerRef as React.Ref<T> | undefined, ref)
}

type TriggerFocusHandlers = {
  [K in 'onPointerDown' | 'onFocus' | 'onKeyDown' | 'onBlur']?: React.DOMAttributes<HTMLButtonElement>[K]
}

/**
 * 打開選單的那一次按壓,放開時不選項目(規則:context-menu.spec.md「邊界案例」打開選單的那一下放開;右鍵選單與下拉選單共用這一支)。
 * 選單在**按下**時就打開(下拉選單的觸發鈕、macOS / Linux 的右鍵、觸控長按),放開時它可能就在指標底下:寬選單四側都放不下、蓋住觸發鈕;
 * 右鍵選單進場滑進 8px(slide-in-from-left-2)、靠視窗底時被往上推(離視窗底 40px 右鍵,放開落在「刪除」)。這時項目會從兩條路被選到:
 *   滑鼠 — Radix MenuItem 對「不是在它身上按下」的 pointerup 補一個 click(menu dist/index.mjs `if (!isPointerDownRef.current) click()`)→ 擋 pointerup,
 *          在 document 捕捉階段 `preventDefault`,Radix 的 `composeEventHandlers` 看到 defaultPrevented 就不補;
 *   觸控 — pointerup 還在觸發點上,瀏覽器隨後補的 click 才落在選單上 → 擋那個 click。只 `preventDefault` 不夠:Radix 不選了,產品寫在項目上的
 *          `onClick`、項目自己的按鈕或連結照樣會跑,所以要擋冒泡;擋掉的那一下改送給 body(滑鼠在兩個東西上按下、放開時瀏覽器就是這樣送),
 *          外面靠 click 判「點外面」的浮層照樣關。
 * 判準照「拖曳 vs 點擊」(AGENTS.md 失敗記憶索引):放開點離按下點不到拖曳門檻(`DRAG_ACTIVATION_DISTANCE_PX`)= 只是放開;拖過門檻再放開 = 按住拖過去選,照 Radix。
 * 補完 click、取消、或下一次按下(Windows 的右鍵在放開後才派 contextmenu;同「吞 click 旗標由下一次 pointerdown 清」)就拆掉,不靠計時器。回傳拆掉的函式。
 */
export function ignoreOpeningRelease(doc: Document, press: { x: number; y: number }): () => void {
  const stop = () => { for (const off of offs) off() }
  const still = (event: MouseEvent) => Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_ACTIVATION_DISTANCE_PX
  // 不必認是哪一個選單:放開點沒離開按下點,底下的選單只可能是這一下打開的(選單的 id 產品可以自己給,拿觸發鈕的 aria-controls 找會找不到)
  const onMenu = (event: MouseEvent) => !!(event.target as Element | null)?.closest?.('[role="menu"]')
  function onRelease(event: PointerEvent) {
    if (!still(event)) stop()
    else if (onMenu(event)) event.preventDefault()
  }
  function onClick(event: MouseEvent) {
    stop()
    // detail 0 = 鍵盤或程式送的 click,不是放開
    if (!event.detail || !still(event) || !onMenu(event)) return
    event.preventDefault()
    event.stopPropagation()
    doc.body.click()
  }
  const offs = [listen(doc, 'pointerup', onRelease), listen(doc, 'click', onClick), listen(doc, 'pointercancel pointerdown', stop)]
  return stop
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
 * 按下還接上 `ignoreOpeningRelease`:打開選單的那一下放開,不選項目。
 */
export function triggerPointerFocusHandlers(own: TriggerFocusHandlers): Required<TriggerFocusHandlers> {
  return {
    onPointerDown: (e) => {
      own.onPointerDown?.(e); pointerFocusGuard.onPointerDown(e)
      ignoreOpeningRelease(e.currentTarget.ownerDocument, { x: e.clientX, y: e.clientY })
    },
    onFocus: (e) => { own.onFocus?.(e); pointerFocusGuard.onFocus(e) },
    onKeyDown: (e) => { own.onKeyDown?.(e); pointerFocusGuard.onKeyDown(e); if (!isOpenKey(e)) skipModified()(e) }, // `Alt+↓` 是標準的打開鍵,照舊打開
    onBlur: (e) => { own.onBlur?.(e); pointerFocusGuard.onBlur(e) },
  }
}

/** 子選單觸發項:記下它,子選單按 Esc 只關這一層時焦點回到它(B10) */
export function useSubMenuTriggerRef<T extends HTMLElement>(ref: React.ForwardedRef<T>): (node: T | null) => void {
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
      if (keyboard?.awayRef.current && event.currentTarget instanceof Element) noteLayerLeftOpen(event.currentTarget)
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
  // 選單開著時每次在外面捲動都看打開它的那一顆還看不看得到:看不到之後才不見 = 那一列是被捲走的;看得到(清單自己捲了一下、框變高捲動位置被夾住、旁邊另一塊在捲、
  // 根本沒捲)→ 不見了就是拿掉的,焦點照「關了之後焦點去哪」接到它原來位置的下一站。打開時歸零:上一次開著時捲過的不算
  React.useEffect(() => {
    if (!keyboard || !open) return
    const { awayRef, contentRef, triggerRef, resolveOpener } = keyboard
    awayRef.current = false
    // 還在捲就用指標按「⋯」(甩完馬上點):才剛打開,那一列就被捲到看不到 = 還沒給人看過 → 收起,不留一份看不到、焦點卻在裡面的(BL-1629;dropdown-menu.spec.md「邊界案例」)。
    // 鍵盤打開的、看過一陣子才捲走的照舊只是藏起來。數影格不數毫秒:瀏覽器先把畫面捲走、主執行緒慢一兩格才知道,頁面卡住時更久
    const { kind, target } = getLastUserInput()
    let fresh = kind === 'pointer' && triggerRef.current?.contains(target as Node) ? STILL_FRAMES : 0
    const age = () => { if (--fresh > 0) requestAnimationFrame(age) }
    age()
    const doc = contentRef.current?.ownerDocument ?? document
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && contentRef.current?.contains(event.target)) return
      const opener = resolveOpener?.() ?? triggerRef.current
      awayRef.current = !opener || isOutOfSight(opener)
      if (fresh > 0 && awayRef.current) { fresh = 0; keyboard.closeAll() }
    }
    return listen(doc, 'scroll', onScroll)
  }, [keyboard, open])
  const [mounted] = React.useState(() => new WeakSet<T>()) // 弱引用:收起後這裡還掛著,不留住關掉的那一份
  // 打開它的那一顆:觸發鈕跟著列一起卸載時 triggerRef 已經清空,關閉時還要從它原來的位置找落點
  const openedFromRef = React.useRef<HTMLElement | null>(null)
  const setRef: (node: T | null) => void = useComposedRefs<T>(React.useCallback(
    (node: T | null) => {
      if (keyboard) keyboard.contentRef.current = node
      // 新掛上的一份內容(每次打開一份):「互動過外面」從頭記
      if (node && !mounted.has(node)) { mounted.add(node); interactedOutsideRef.current = false; earlyClosedRef.current = false; openedFromRef.current = keyboard?.triggerRef.current ?? null }
      if (node) pointAtContent(keyboard?.triggerRef.current, node)
      attachExitFocus(node)
      attachEarlyPress(node)
      relayItemRemoval(node) // 焦點那一項被拿掉 → 接到下一項(dropdown-menu-item-removal.ts)
    },
    [keyboard, mounted, attachExitFocus, attachEarlyPress],
  ), ref)
  return {
    ref: setRef,
    /** 交給 Radix Content 的 key:每次打開換一份新的內容(見上方說明) */
    contentKey: session.key,
    /** 整棵收起(觸發鈕不見了,選單沒有東西可以指) */
    close: keyboard?.closeAll,
    onKeyDown: skipModified((event: React.KeyboardEvent<T>) => {
      onKeyDown?.(event)
      handleMenuTab(event, keyboard)
    }),
    // 選單已經在收 → 這一下不屬於它,交給下一層(lib/overlay-escape.ts);其餘照舊交給 consumer,再由 Radix 預設關整棵
    escapeProps: { onEscapeKeyDown: (event: KeyboardEvent) => {
      if (passEscapeOnIfClosing(event, keyboard?.contentRef.current)) return
      onEscapeKeyDown?.(event)
    } },
    onInteractOutside: handleInteractOutside,
    // 交給 Radix:關閉那一刻已經還過 → 擋掉卸載時的第二次;沒有收起動畫(產品自己關掉)→ 照上面的判斷鏈 + Radix 原樣在卸載時還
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
 */
export function useSubMenuContentKeyboard<T extends HTMLElement>(
  ref: React.ForwardedRef<T>,
  onKeyDown: React.KeyboardEventHandler<T> | undefined,
  onEscapeKeyDown: ((event: KeyboardEvent) => void) | undefined,
) {
  const keyboard = React.useContext(DropdownMenuKeyboardContext)
  const level = React.useContext(DropdownMenuLevelContext)
  const nodeRef = React.useRef<T | null>(null)
  const setRef: (node: T | null) => void = useComposedRefs<T>(nodeRef as React.Ref<T>, relayItemRemoval, ref)
  return {
    ref: setRef,
    onKeyDown: skipModified((event: React.KeyboardEvent<T>) => {
      onKeyDown?.(event)
      handleMenuTab(event, keyboard)
    }),
    escapeProps: { onEscapeKeyDown: (event: KeyboardEvent) => {
      if (passEscapeOnIfClosing(event, nodeRef.current)) return
      onEscapeKeyDown?.(event)
      if (event.defaultPrevented || !level) return
      event.preventDefault()
      level.closeLevel()
    } },
  }
}
