/**
 * ContextMenu — 右鍵選單:在一塊內容上按右鍵(觸控長按、鍵盤 Shift+F10 / 選單鍵)打開的動作選單(2026-12-01,BL-077)。
 *
 * ── 定位 ──
 * 規則住 `context-menu.spec.md`。外觀與項目**就是** DropdownMenu(同一個 Content、同一套 Item / CheckboxItem / RadioItem / Sub / Label / Separator),
 * 本元件只多兩件事:怎麼打開(右鍵 / 長按 / Shift+F10 / 選單鍵)與開在哪裡(指標位置;鍵盤打開時在焦點元素左下)。
 *
 * ── 實作基礎 ──
 * 消費:DS `DropdownMenu`(受控)+ `DropdownMenuTrigger`(放在指標位置的透明錨點)+ `DropdownMenuContent`。不另裝 `@radix-ui/react-context-menu`:
 * 它的項目零件與 DropdownMenu 的不通用(兩個套件各自 `createMenuScope()`),要用就得把 DS 的五種項目、停用原因、鍵盤改寫(Tab / 子選單 Esc)再做一份。
 * 打開的手勢照 Radix ContextMenuTrigger(右鍵 preventDefault 開在指標位置、觸控 / 筆長按 700ms、巢狀觸發區只開最內層):
 * https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/context-menu/src/context-menu.tsx#L109-L207
 *
 * ── 消費的 SSOT ──
 * - components: [DropdownMenu, DropdownMenuTrigger, DropdownMenuContent(項目一律用 DropdownMenu 的零件)]
 * - patterns: [item-anatomy(經 MenuItem,Family 1)]
 * - tokens: [OVERLAY_POINTER_OFFSET(點錨點)、OVERLAY_SIDE_OFFSET(元素錨點)— tokens/elevation/overlay-geometry.ts]
 * - lib: [overlay-focus-return(returnFocusToOpener / setAnchorOpener)、overlay-density(useRegisterOverlayNode:密度與浮層疊從觸發區讀)、
 *         drag-visual(DRAG_ACTIVATION_DISTANCE_PX:長按途中移動多少算拖)、use-input-modality(getLastUserInput)]
 * - spec refs: context-menu.spec.md、../DropdownMenu/dropdown-menu.spec.md、../Menu/menu-item.spec.md、ds-canonical/references/keyboard-model-canonical.md
 */
import * as React from 'react'
import { createPortal } from 'react-dom'
import { Slot } from '@radix-ui/react-slot'

import { DROPDOWN_MENU_MIN_WIDTH_PX, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { MenuOpenerOverrideContext } from '@/design-system/components/DropdownMenu/dropdown-menu-keyboard'
import { OVERLAY_POINTER_OFFSET, OVERLAY_SIDE_OFFSET } from '@/design-system/tokens/elevation/overlay-geometry'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { returnFocusToOpener, setAnchorOpener } from '@/design-system/lib/overlay-focus-return'
import { useRegisterOverlayNode } from '@/design-system/lib/overlay-density'
import { FieldMenuAlignScope } from '@/design-system/lib/overlay-placement'
import { DRAG_ACTIVATION_DISTANCE_PX } from '@/design-system/lib/drag-visual'
import { STILL_FRAMES, watchShift } from '@/design-system/lib/watch-shift'
import { getLastUserInput } from '@/design-system/hooks/use-input-modality'

/** 觸控 / 筆按住多久算長按(Radix ContextMenuTrigger 同值,見檔頭出處 #L190)。 */
const LONG_PRESS_MS = 700

/** 能拿焦點的元素(還焦點的對象;tabindex=-1 的列 / 格也算 —— 程式聚焦得到) */
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]'

/** 這一次打開的錨點:`point` = 指標位置(0×0);`element` = 整個焦點元素;`trigger` = 整個觸發區(`anchor="trigger"`)。後兩種選單都開在它下方 */
interface AnchorPlace {
  by: 'point' | 'element' | 'trigger'
  left: number
  top: number
  width?: number
  height: number
  /** 錨在哪個元素上,和打開當下它在哪裡:開著時它移動,錨點跟著(`useFollowElement`)。`point` 沒有:停在按下的那一點 */
  on?: { el: Element; spot: number[] }
}

interface ContextMenuContextValue {
  open: boolean
  modal: boolean
  place: (AnchorPlace & { seq: number }) | null
  /** `press` = 打開它的那一次按壓還沒放開時,按下的位置(放開時不選項目,見 `ignoreOpeningRelease`) */
  openAt: (place: AnchorPlace, opener: HTMLElement | null, origin: Element | null, how: 'pointer' | 'touch' | 'keyboard', press?: { x: number; y: number }) => void
  close: (reason?: 'scroll') => void
  /** 選單內容的根元素(ContextMenuContent 掛上時登記) */
  contentNodeRef: React.MutableRefObject<HTMLElement | null>
  openerRef: React.MutableRefObject<HTMLElement | null>
  /** 這次是不是捲動外面收起的(收起時焦點不捲動頁面) */
  closedByScrollRef: React.MutableRefObject<boolean>
  /** 這次是不是長按打開的(打開它的那一指還在螢幕上,它的移動不算「捲動外面」) */
  openedByTouchRef: React.MutableRefObject<boolean>
  resolveOpener: () => HTMLElement | null
}
const ContextMenuContext = React.createContext<ContextMenuContextValue | null>(null)

function useContextMenu(part: string): ContextMenuContextValue {
  const ctx = React.useContext(ContextMenuContext)
  if (!ctx) throw new Error(`<${part}> 要放在 <ContextMenu> 裡`)
  return ctx
}

const connected = (el: Element | null | undefined): el is HTMLElement => el instanceof HTMLElement && el.isConnected

/**
 * 打開選單的那一次按壓,放開時不選項目(context-menu.spec.md「邊界案例」打開選單的那一下放開;2026-12-07 BL-233 依賴升版回歸同族)。
 * macOS / Linux 的右鍵在**按下**時就派 contextmenu、觸控長按時手指還在 —— 選單打開時那一下還沒放開。Radix MenuItem 對「不是在它身上按下」的
 * pointerup 會補一個 click(按住拖過去放開 = 選取;menu 2.1.16 / 2.2.2 dist/index.mjs 同一段 `if (!isPointerDownRef.current) click()`)。
 * 選單進場從起始邊滑進 8px(slide-in-from-left-2,大於離指標的 OVERLAY_POINTER_OFFSET 2px)、靠視窗底時又被往上推,剛打開的幾個影格
 * 項目就在指標底下 → 一放開就被選(實測:離視窗底 40px 右鍵,放開落在「刪除」)。popper 1.3 起錨點在掛上當下(callback ref)就回報、
 * 選單在第一個影格就定位好,連「按下立刻放開」也中;1.2.8 錨點在 useEffect 才回報、第一個影格還藏在視窗外,但按住 30–40ms 再放開照樣中(實測,升版前就有的隱患)。
 * 判準照「拖曳 vs 點擊」(AGENTS.md 失敗記憶索引):放開點離按下點不到拖曳門檻(`DRAG_ACTIVATION_DISTANCE_PX`)= 只是放開 →
 * 在 document 捕捉階段 `preventDefault`,Radix 的 `composeEventHandlers` 看到 defaultPrevented 就不補 click;拖過門檻再放開 = 按住拖過去選,照 Radix。
 * 只管落在這個選單裡的那一下放開;放開、取消、或下一次按下(Windows 的右鍵在放開後才派 contextmenu —— 那一下早就放開了,
 * 下一次按下就是新手勢;同「吞 click 旗標由下一次 pointerdown 清」)就拆掉,不靠計時器。回傳拆掉的函式。
 */
function ignoreOpeningRelease(doc: Document, press: { x: number; y: number }, menu: () => Element | null): () => void {
  const stop = () => {
    doc.removeEventListener('pointerup', onRelease, true)
    doc.removeEventListener('pointercancel', stop, true)
    doc.removeEventListener('pointerdown', stop, true)
  }
  function onRelease(event: PointerEvent) {
    stop()
    const node = menu()
    if (!node || !(event.target instanceof Node) || !node.contains(event.target)) return
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_ACTIVATION_DISTANCE_PX) event.preventDefault()
  }
  doc.addEventListener('pointerup', onRelease, true)
  doc.addEventListener('pointercancel', stop, true)
  doc.addEventListener('pointerdown', stop, true)
  return stop
}

// ── Root ──
interface ContextMenuProps {
  children?: React.ReactNode
  /**
   * 開關變化(右鍵 / 長按 / 選單鍵打開;Esc、選了項目、點外面、在外面捲動收起)。
   * 沒有 `open` / `defaultOpen`:右鍵選單一定是使用者在某個位置打開的(同 Radix ContextMenu,沒有 `open` 參數)。
   */
  onOpenChange?: (open: boolean) => void
  /**
   * 預設 `false`,與 DropdownMenu 同一條(`../DropdownMenu/dropdown-menu.spec.md` / dropdown-menu.tsx「預設 non-modal」:選單是浮層不是對話框,
   * 外面第一下點擊同時收起選單並命中目標)。`true` = 開著時擋住背景互動與捲動。
   */
  modal?: boolean
  /** 文字方向(交給 Radix;一般不用傳,跟著 DirectionProvider) */
  dir?: 'ltr' | 'rtl'
}

const ContextMenu = ({ children, onOpenChange, modal = false, dir }: ContextMenuProps) => {
  const [open, setOpen] = React.useState(false)
  const [place, setPlace] = React.useState<(AnchorPlace & { seq: number }) | null>(null)
  const openerRef = React.useRef<HTMLElement | null>(null)
  const originRef = React.useRef<Element | null>(null)
  const closedByScrollRef = React.useRef(false)
  const openedByTouchRef = React.useRef(false)
  const contentNodeRef = React.useRef<HTMLElement | null>(null)
  const releaseGuardRef = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => releaseGuardRef.current?.(), [])
  const seqRef = React.useRef(0)
  const onOpenChangeRef = React.useRef(onOpenChange)
  onOpenChangeRef.current = onOpenChange

  const handleOpenChange = React.useCallback((next: boolean) => {
    if (next) closedByScrollRef.current = false
    setOpen(next)
    onOpenChangeRef.current?.(next)
  }, [])
  const openAt = React.useCallback<ContextMenuContextValue['openAt']>((next, opener, origin, how, press) => {
    openerRef.current = opener
    originRef.current = origin
    openedByTouchRef.current = how === 'touch'
    releaseGuardRef.current?.()
    releaseGuardRef.current = press ? ignoreOpeningRelease((origin ?? opener)?.ownerDocument ?? document, press, () => contentNodeRef.current) : null
    // 每次打開換一個錨點節點(key = seq):選單還開著時又在別處按右鍵,Radix 拿新節點重新定位
    seqRef.current += 1
    setPlace({ ...next, seq: seqRef.current })
    handleOpenChange(true)
  }, [handleOpenChange])
  const close = React.useCallback((reason?: 'scroll') => {
    closedByScrollRef.current = reason === 'scroll'
    handleOpenChange(false)
  }, [handleOpenChange])
  // 開啟者 = 右鍵 / 長按 / 選單鍵當下的那個可聚焦元素;右鍵點在不能聚焦的地方 → 被點的元素(Tab 從它在文件裡的位置往下走)
  const resolveOpener = React.useCallback((): HTMLElement | null => {
    if (connected(openerRef.current)) return openerRef.current
    return connected(originRef.current) ? originRef.current : null
  }, [])

  const value = React.useMemo<ContextMenuContextValue>(
    () => ({ open, modal, place, openAt, close, contentNodeRef, openerRef, closedByScrollRef, openedByTouchRef, resolveOpener }),
    [open, modal, place, openAt, close, resolveOpener],
  )
  return (
    <ContextMenuContext.Provider value={value}>
      <MenuOpenerOverrideContext.Provider value={resolveOpener}>
        <DropdownMenu open={open} onOpenChange={handleOpenChange} modal={modal} dir={dir}>
          <ContextMenuAnchor />
          {children}
        </DropdownMenu>
      </MenuOpenerOverrideContext.Provider>
    </ContextMenuContext.Provider>
  )
}
ContextMenu.displayName = 'ContextMenu'

/** 元素的中心與版面大小。原地放大縮小(transform)兩樣都不變:浮動鈕懸停放大 1.04 倍,指標移進選單時縮回去,選單不該跟著抖 */
function spotOf(el: Element): number[] {
  const r = el.getBoundingClientRect()
  const { offsetWidth = 0, offsetHeight = 0 } = el as HTMLElement
  return [r.left + r.width / 2, r.top + r.height / 2, offsetWidth, offsetHeight]
}

/**
 * 錨在元素上的選單(`anchor="trigger"` 的觸發區、鍵盤打開時的焦點元素):開著的期間,透明錨點跟著那個元素現在的框
 * (BL-1310;上方內容變高、視窗縮放把它推走時,選單照樣貼著它,同左鍵開的 DropdownMenu)。
 * 睡醒的規則同 `lib/watch-shift.ts` 的 `followShift`;這裡另外在自己變寬變窄、頁面被捲動時也醒來。錨點一動,Floating UI 自己重新定位
 * (`autoUpdate` 的 `layoutShift`,預設開:「Whether to update the position when the reference relocated on the screen due to layout shift.」,
 * https://github.com/floating-ui/floating-ui/blob/799dfa3c01a50f6e777ea5bf543e5d9865f4cc9c/packages/dom/src/autoUpdate.ts#L33-L38)。
 * 收起就停:收起動畫中觸發區換了地方(浮動鈕選「縮小按鈕」會縮到邊上),選單留在原處淡出。那個元素沒有版面了 → 停在最後的位置。
 */
function useFollowElement(open: boolean, place: AnchorPlace | null, anchorRef: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    if (!open || !place?.on || typeof ResizeObserver === 'undefined') return
    const { el } = place.on
    let last = place.on.spot
    let still = 0
    let frame = 0
    const follow = () => {
      const spot = spotOf(el)
      still++
      if (anchorRef.current && el.getClientRects().length && spot.some((v, i) => Math.abs(v - last[i]) > 0.1)) {
        last = spot
        still = 0
        const { left, top, width, height } = el.getBoundingClientRect()
        Object.assign(anchorRef.current.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` })
      }
      if (still < STILL_FRAMES) { frame = requestAnimationFrame(follow); return }
      frame = 0
      // 睡前照現在的位置重新看:醒著時可能是捲動帶走的,那一段監看沒看到
      stopShift()
      stopShift = watchShift(el, wake)
    }
    // 醒著時照影格走、不插隊,每一格慢的才一樣多(插隊的話忽快忽慢,看起來在抖)
    const wake = () => { still = 0; if (!frame) follow() }
    const size = new ResizeObserver(wake)
    size.observe(el)
    let stopShift = watchShift(el, wake)
    const scroll: AddEventListenerOptions = { capture: true, passive: true }
    document.addEventListener('scroll', wake, scroll)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      stopShift()
      document.removeEventListener('scroll', wake, scroll)
    }
  }, [open, place, anchorRef])
}

/**
 * Radix 的觸發點 = 一個放在指標位置的透明錨點(0×0;鍵盤打開時是焦點元素、`anchor="trigger"` 時是觸發區)。傳送到 body、`position: fixed`,
 * 所以觸發區在哪一層容器、有沒有 transform 都不影響位置;密度與浮層疊改從觸發區讀(ContextMenuTrigger 把自己登記成 anchor)。
 * 從沒打開過就不畫(一頁有很多列各自一個右鍵選單時,不多掛一堆節點)。
 */
function ContextMenuAnchor() {
  const { open, place, resolveOpener } = useContextMenu('ContextMenu')
  const anchorRef = React.useRef<HTMLSpanElement | null>(null)
  useFollowElement(open, place, anchorRef)
  const [host, setHost] = React.useState<HTMLElement | null>(null)
  React.useEffect(() => setHost(document.body), [])
  const register = React.useCallback((node: HTMLSpanElement | null) => {
    anchorRef.current = node
    if (node) setAnchorOpener(node, resolveOpener)
  }, [resolveOpener])
  if (!host || !place) return null
  return createPortal(
    <DropdownMenuTrigger key={place.seq} asChild>
      <span
        ref={register}
        aria-hidden
        data-context-menu-anchor=""
        // 錨點不是使用者看得到的東西,不宣告它控制選單(Radix 預設寫的 aria-controls 拿掉)
        aria-controls={undefined}
        className="pointer-events-none fixed"
        style={{ left: place.left, top: place.top, width: place.width ?? 0, height: place.height }}
      />
    </DropdownMenuTrigger>,
    host,
  )
}

// ── Trigger ──
interface ContextMenuTriggerProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** 把行為合到唯一的子元素上(檔案列、表格、分頁鈕);不傳 = 包一個 `<span>`(同 Radix ContextMenuTrigger) */
  asChild?: boolean
  /**
   * 選單對齊什麼(context-menu.spec.md「開在哪裡」):
   * - `pointer`(預設):開在指標旁 —— 檔案列、表格列、卡片這類大片的觸發區。
   * - `trigger`:對齊觸發區自己,位置跟左鍵開的 DropdownMenu 一樣 —— 按鈕、分頁這類一眼看得完的小觸發區。
   */
  anchor?: 'pointer' | 'trigger'
  /** 停用:右鍵 / 長按 / 選單鍵都不開,瀏覽器自己的右鍵選單照常出現 */
  disabled?: boolean
}

/** 同一個原生事件只給最內層的觸發區開(巢狀觸發區;Radix 同一招 `claimedLongPressEvents`) */
const claimedEvents = new WeakSet<Event>()

function closestFocusableWithin(target: Element, region: Element): HTMLElement | null {
  const hit = target.closest<HTMLElement>(FOCUSABLE)
  return hit && region.contains(hit) && !hit.matches(':disabled') ? hit : null
}
/** 此刻握著焦點的元素(在 body、在別的選單裡 = 沒有) */
function activeOpener(doc: Document): HTMLElement | null {
  const active = doc.activeElement
  return active instanceof HTMLElement && active !== doc.body && !active.closest('[role="menu"]') ? active : null
}
/**
 * 整個元素當錨點,位置跟左鍵開的 DropdownMenu 一樣:貼著視窗邊、只露一截時推回離邊 8px(BL-1322;只錨起始邊那一條線的話推不回來)。
 * `element` = 焦點元素(MDN contextmenu:「the context menu is displayed at the bottom left of the focused element」);
 * `trigger` = 觸發區(左右對齊由 DS 量了判,見 ContextMenuContent 的 FieldMenuAlignScope)。
 */
function placeOn(el: Element, by: 'element' | 'trigger'): AnchorPlace {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { by, left, top, width, height, on: { el, spot: spotOf(el) } }
}

const ContextMenuTrigger = React.forwardRef<HTMLSpanElement, ContextMenuTriggerProps>(
  ({ asChild = false, anchor = 'pointer', disabled = false, style, onContextMenu, onKeyDown, onPointerDown, onPointerMove, onPointerCancel, onPointerUp, onMouseDownCapture, onClickCapture, ...props }, forwardedRef) => {
    const ctx = useContextMenu('ContextMenuTrigger')
    // 觸發區登記成這個選單的錨點區:浮層密度跟著它(density.spec.md「浮層跟觸發點」)、從別的浮層裡開時算那一層的子層(lib/overlay-nesting.ts)
    const ref = useRegisterOverlayNode<HTMLSpanElement>('dropdown-menu', 'anchor', forwardedRef)
    const press = React.useRef<{ x: number; y: number; timer: number; fired: boolean } | null>(null)
    const swallowClick = React.useRef(false)
    const clearPress = React.useCallback(() => {
      if (press.current) window.clearTimeout(press.current.timer)
      press.current = null
    }, [])
    React.useEffect(() => clearPress, [clearPress])
    React.useEffect(() => { if (disabled) clearPress() }, [disabled, clearPress])

    const openAtPoint = (x: number, y: number, target: Element, region: Element, how: 'pointer' | 'touch') => {
      const opener = closestFocusableWithin(target, region) ?? activeOpener(region.ownerDocument)
      // 帶上按下的位置:打開它的那一下放開時不選項目(ignoreOpeningRelease)
      ctx.openAt(anchor === 'trigger' ? placeOn(region, 'trigger') : { by: 'point', left: x, top: y, height: 0 }, opener, target, how, { x, y })
    }
    const openAtElement = (el: HTMLElement, region: Element) => ctx.openAt(anchor === 'trigger' ? placeOn(region, 'trigger') : placeOn(el, 'element'), el, el, 'keyboard')

    const handleContextMenu = (event: React.MouseEvent<HTMLSpanElement>) => {
      onContextMenu?.(event)
      if (disabled || event.defaultPrevented) return
      event.preventDefault() // 不出瀏覽器自己的右鍵選單;外層的觸發區看到 defaultPrevented 就不開
      const pending = press.current
      clearPress()
      const region = event.currentTarget
      const target = event.target instanceof Element ? event.target : region
      // 鍵盤造成的 contextmenu(Windows 的選單鍵 / Shift+F10 也會派這個事件):開在焦點元素左下;onKeyDown 已經開過就不重開
      if (getLastUserInput().kind === 'keyboard') {
        if (ctx.open) return
        openAtElement(activeOpener(region.ownerDocument) ?? (target instanceof HTMLElement ? target : region), region)
        return
      }
      // 觸控長按時 Android 會自己派 contextmenu:當作長按(之後的 click 要吞、打開它的那一指移動不算捲動外面)
      const how = pending && pending.timer ? 'touch' : 'pointer'
      if (how === 'touch') swallowClick.current = true
      openAtPoint(event.clientX, event.clientY, target, region, how)
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
      onKeyDown?.(event)
      if (disabled || event.defaultPrevented) return
      const menuKey = event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey)
      if (!menuKey) return
      // 擋掉瀏覽器自己的右鍵選單(Windows);外層的觸發區看到 defaultPrevented 就不開
      event.preventDefault()
      openAtElement(event.target instanceof HTMLElement ? event.target : event.currentTarget, event.currentTarget)
    }

    const handlePointerDown = (event: React.PointerEvent<HTMLSpanElement>) => {
      onPointerDown?.(event)
      // 新手勢開始:上一次長按留下的「吞下一個 click」到此為止(不靠計時器;AGENTS.md 失敗記憶索引「吞 click 旗標由下一次 pointerdown 清」)
      swallowClick.current = false
      clearPress()
      // 只認觸控 / 筆;不看 defaultPrevented(入口鈕這類自己會 preventDefault 的拖曳鈕,長按照樣要開)
      if (disabled || event.pointerType === 'mouse') return
      if (claimedEvents.has(event.nativeEvent)) return
      claimedEvents.add(event.nativeEvent)
      const { clientX: x, clientY: y } = event
      const region = event.currentTarget
      const target = event.target instanceof Element ? event.target : region
      const state = { x, y, fired: false, timer: 0 }
      state.timer = window.setTimeout(() => {
        state.fired = true
        state.timer = 0
        swallowClick.current = true // 放開手指時的那一下 click 不算點擊(不開檔、不切分頁)
        openAtPoint(x, y, target, region, 'touch')
      }, LONG_PRESS_MS)
      press.current = state
    }

    const handlePointerMove = (event: React.PointerEvent<HTMLSpanElement>) => {
      onPointerMove?.(event)
      const state = press.current
      if (!state || event.pointerType === 'mouse') return
      // 移動到「開始拖曳」的距離(DS 單一門檻)才算改成拖 / 捲:還沒開 → 取消長按;已經開了 → 收起(長按變成拖曳)
      if (Math.hypot(event.clientX - state.x, event.clientY - state.y) < DRAG_ACTIVATION_DISTANCE_PX) return
      const fired = state.fired
      clearPress()
      if (fired) ctx.close()
    }
    const endPress = (event: React.PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType !== 'mouse') clearPress()
    }

    // 長按打開後放開手指,瀏覽器先補一個 mousedown 再補 click。那個 mousedown 會把焦點從選單搬回被按的東西(分頁鈕、表格),
    // 選單以為使用者去了外面就收掉;只擋它搬焦點,選單留著(context-menu.spec.md「邊界案例」放開不選項目、選單留著;BL-1455)
    const handleMouseDownCapture = (event: React.MouseEvent<HTMLSpanElement>) => {
      onMouseDownCapture?.(event)
      if (swallowClick.current) event.preventDefault()
    }

    const handleClickCapture = (event: React.MouseEvent<HTMLSpanElement>) => {
      onClickCapture?.(event)
      if (!swallowClick.current) return
      swallowClick.current = false
      event.preventDefault()
      event.stopPropagation()
    }

    const Comp = asChild ? Slot : 'span'
    return (
      <Comp
        ref={ref}
        // 觸發層自己的狀態掛在專屬屬性,**不寫 `data-state` / `data-disabled`**(context-menu.spec.md「邊界案例」觸發區的狀態):
        // asChild 合到分頁鈕 / 切換鈕這類自帶狀態的元件時,Radix 把收到的參數展開在自己那一份之後 → 選中記號(Tabs `active`、
        // Toggle `on`)與停用記號被蓋掉(0.1.0-beta.158 規格核對:「看板」分頁變 closed、底線消失)。與 lib/toggle-under-tooltip.tsx
        // (Tooltip 的 data-state 改掛 data-tooltip-state,BL-146)同一個思路。Radix ContextMenuTrigger 會寫這兩個,本元件刻意不寫。
        data-context-menu-state={ctx.open ? 'open' : 'closed'}
        data-context-menu-disabled={disabled ? '' : undefined}
        // 長按時 iOS 不出系統的連結 / 圖片選單(Radix 同一行)
        style={{ WebkitTouchCallout: 'none', ...style }}
        {...props}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerCancel={(e: React.PointerEvent<HTMLSpanElement>) => { onPointerCancel?.(e); endPress(e) }}
        onPointerUp={(e: React.PointerEvent<HTMLSpanElement>) => { onPointerUp?.(e); endPress(e) }}
        onMouseDownCapture={handleMouseDownCapture}
        onClickCapture={handleClickCapture}
      />
    )
  },
)
ContextMenuTrigger.displayName = 'ContextMenuTrigger'

// ── Content ──
/** 開在哪裡由本元件決定(指標位置 / 焦點元素左下 / 對齊觸發區 = `ContextMenuTrigger` 的 `anchor`),side / align / 間距不開放;其餘同 DropdownMenuContent(size / minWidth / maxHeight…) */
type ContextMenuContentProps = Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuContent>, 'side' | 'sideOffset' | 'align' | 'alignOffset'>

const ContextMenuContent = React.forwardRef<React.ElementRef<typeof DropdownMenuContent>, ContextMenuContentProps>(
  ({ onCloseAutoFocus, minWidth, style, ...props }, forwardedRef) => {
    const ctx = useContextMenu('ContextMenuContent')
    const contentRef = React.useRef<HTMLDivElement | null>(null)
    const { contentNodeRef } = ctx
    const setRef = useComposedRefs<HTMLDivElement>(React.useCallback((node: HTMLDivElement | null) => {
      contentRef.current = node
      contentNodeRef.current = node
    }, [contentNodeRef]), forwardedRef)

    // 在選單外面捲動(滾輪 / 手指拖)= 收起(Fluent 右鍵選單同一條:「only close on scroll for context」,
    // https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-components/react-menu/library/src/components/Menu/useMenu.tsx#L375-L376;
    // 聽 wheel / touchmove,https://github.com/microsoft/fluentui/blob/0cc3a83af4754cfdf76136371b6b89ff800e1a52/packages/react-utilities/src/hooks/useOnScrollOutside.ts#L32-L33)。
    // 錨點是固定在視窗上的一個點,內容捲走之後選單會指著別的東西。選單自己裡面捲動不算;長按打開的那一指的移動由觸發區判(移動到拖曳門檻才收)。
    const { open, close, modal, openedByTouchRef } = ctx
    React.useEffect(() => {
      if (!open || modal) return
      let ignoreTouch = openedByTouchRef.current
      const onTouchStart = () => { ignoreTouch = false }
      const onGesture = (event: Event) => {
        if (event.type === 'touchmove' && ignoreTouch) return
        if (event.target instanceof Node && contentRef.current?.contains(event.target)) return
        close('scroll')
      }
      const opts: AddEventListenerOptions = { capture: true, passive: true }
      document.addEventListener('wheel', onGesture, opts)
      document.addEventListener('touchmove', onGesture, opts)
      document.addEventListener('touchstart', onTouchStart, opts)
      return () => {
        document.removeEventListener('wheel', onGesture, opts)
        document.removeEventListener('touchmove', onGesture, opts)
        document.removeEventListener('touchstart', onTouchStart, opts)
      }
    }, [open, modal, close, openedByTouchRef])

    const byPoint = !ctx.place || ctx.place.by === 'point'
    return (
      // `anchor="trigger"`:觸發區在容器右三分之一 → 右緣對齊,其餘左緣(elevation.spec.md「擺放」第 2 條,全 DS 一支)
      <FieldMenuAlignScope enabled={ctx.place?.by === 'trigger'}>
      <DropdownMenuContent
        ref={setRef}
        // 指標打開:選單左上角貼在指標右邊 2px(Radix ContextMenu 預設);鍵盤打開:同 DropdownMenu,開在焦點元素下方、起始邊對齊;
        // `anchor="trigger"`:不論怎麼打開都對齊觸發區
        side={byPoint ? 'right' : 'bottom'}
        sideOffset={byPoint ? OVERLAY_POINTER_OFFSET : OVERLAY_SIDE_OFFSET}
        align="start"
        // 錨點是視窗上的一點、在外面捲動就收起(上方)→ 在選單上捲也不帶著背景跑(lib/overlay-scroll-handoff.ts)
        data-scroll-handoff="off"
        {...props}
        minWidth={minWidth}
        // 鍵盤打開時錨點是整列:最小寬不跟著它(DropdownMenu 的「不比觸發鈕窄」是給按鈕的,一整列會撐出一整列寬的選單)
        style={ctx.place?.by === 'element' ? { minWidth: Math.max(DROPDOWN_MENU_MIN_WIDTH_PX, minWidth ?? 0), ...style } : style}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event)
          if (event.defaultPrevented) return
          // 在外面捲動收起:還給開啟者但不把頁面捲回去(使用者正在捲)
          if (ctx.closedByScrollRef.current) {
            ctx.closedByScrollRef.current = false
            event.preventDefault()
            const opener = ctx.openerRef.current
            if (connected(opener)) opener.focus({ preventScroll: true })
            return
          }
          // 其餘照 DS 唯一的還焦點規則(lib/overlay-focus-return.ts「沒有觸發點 + 非 modal」):Esc / 選了項目 → 回開啟者;點外面 → 不搶
          returnFocusToOpener(event, ctx.openerRef.current, { noTrigger: true, modal: ctx.modal })
        }}
      />
      </FieldMenuAlignScope>
    )
  },
)
ContextMenuContent.displayName = 'ContextMenuContent'

// Story auto-compile metadata(對齊 context-menu.spec.md frontmatter)
export const contextMenuMeta = {
  component: 'ContextMenu',
  family: 1, // 項目 = DropdownMenu 的 MenuItem(Family 1 消費者)
  variants: {},
  sizes: {},
  states: ['closed', 'open'],
  tokens: {},
} as const

export { ContextMenu, ContextMenuTrigger, ContextMenuContent }
export type { ContextMenuProps, ContextMenuTriggerProps, ContextMenuContentProps }
