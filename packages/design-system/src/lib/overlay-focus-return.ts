/**
 * @internal — 「浮層關閉後,焦點還給開啟它的東西」的唯一實作(2026-09-30 由五份收成一支)。
 *
 * 規則(`ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」、`components/Dialog/dialog.spec.md`
 * 「Focus return:關閉時焦點返回 trigger 元素」):浮層關閉 → 焦點回到開啟它的那個元素,不掉到 `<body>`。
 * Radix 只會還給**它自己的觸發點**(Dialog / Popover / DropdownMenu 的 `*Trigger`);沒有觸發點時它把「還焦點」的預設動作擋掉、
 * 自己又沒有東西可還 → 焦點掉到 body(`@radix-ui/react-dialog` `onCloseAutoFocus` 先 `preventDefault()` 再 `triggerRef.current?.focus()`)。
 * 用快捷鍵、普通按鈕的 onClick、錨點(PopoverAnchor)或受控 `open` 開的浮層都是這種 —— 各自記下開啟當下的焦點,關閉時交給這裡。
 *
 * 一支判斷,三種浮層(呼叫端只宣告自己是哪一種):
 * - **Radix 有觸發點**(預設;SelectMenu、AgentPanel 歷史浮層、DropdownMenu(ContextMenu 包著它;2026-12-12 BL-444)):Radix 自己會還,這裡只接手「指標造成的收起」,
 *   還的時候明說 `focusVisible: false`(下方「為什麼」);鍵盤收起、按在外面收起都照 Radix 原樣。
 * - **沒有觸發點 + modal**(`noTrigger` + `modal`;CommandDialog、Sidebar 的 Menu 浮層、FileViewer):一律還,
 *   按遮罩收起也還(Radix modal 對自己的觸發點也是這樣)。
 * - **沒有觸發點 + 非 modal**(`noTrigger`;DatePicker 區間、右鍵選單 ContextMenu —— AgentPanel 入口鈕的右鍵選單經它):一律還,**除了**指標按在浮層與開啟者以外的地方
 *   收起 —— 那是使用者把注意力移到別處,不搶(Radix 非 modal Popover `hasInteractedOutside` 同一條)。
 * 三種都一樣的兩條:(a) 關閉的那一刻焦點已經被別的東西接走(不在 body、也不在正在關的浮層裡:列上的改名鈕開了對話框、Tab 走到下一格)→ 不搶
 * (焦點就在開啟者裡面、指標收起的 → 也不搬,(a′));焦點困在**另一層正在收起、已 inert 的浮層**裡不算被接走,照常還((a″),2026-12-11 BL-430:
 * 疊在對話框上的確認框按「不儲存並關閉」關掉整個外層 —— 修前外層不還、焦點落 body;那一層是從別處開的 → 由它自己還,這一層不搶,`returnsElsewhere`);
 * (b) 開啟者已不在畫面上、或停用了(接不住焦點)→ 登記過的接力落點 → 呼叫端的退路(AppShell:主內容區)→ 從它原來的位置往下一站、沒有才往上(`landingNear`,2026-12-24 BL-1031;修前沒有這一步,焦點掉到 body)。
 *
 * 為什麼指標收起要明說 `focusVisible: false`:可搜尋的浮層開著時焦點在搜尋框(文字輸入永遠符合 `:focus-visible`),CSS Selectors 4 的啟發式是
 * 「If the previously-focused element indicated focus, and a script causes focus to move elsewhere, indicate focus on the newly focused element」
 * (https://github.com/w3c/csswg-drafts/blob/main/selectors-4/Overview.bs 的 :focus-visible 啟發式清單)—— 滑鼠挑選收起後開啟者會冒出鍵盤框
 * (2026-09-30 實測 Chromium 147:SelectMenu 的 Button 觸發、AgentPanel 歷史標題)。HTML `focus()` 的 FocusOptions
 * (https://html.spec.whatwg.org/multipage/interaction.html#dom-focus);Chrome / Edge 145、Firefox 104、Safari 18.4 起支援
 * (MDN browser-compat-data `focus.options_focusVisible_parameter`,https://github.com/mdn/browser-compat-data/blob/main/api/HTMLElement.json),
 * 更舊的引擎忽略這個鍵 → 開啟者畫上鍵盤框(與鍵盤收起同長相,操作不受影響)。
 * 「指標造成的」= 最近一次使用者輸入是 pointerdown(`hooks/use-input-modality.ts` `getLastUserInput`,window capture 階段、模組載入即掛的監聽記)。
 * 指標收起不捲動頁面(`preventScroll`,指標就在那裡);鍵盤收起讓瀏覽器照常把開啟者捲進視窗(焦點不可被遮住)。
 *
 * 2026-09-30 之前的五份:Command `returnFocusAfterCommandClose`(SelectMenu / AgentPanel 歷史 / CommandDialog)、Sidebar 窄版抽屜、
 * AppShell 窄版側欄、DatePicker 區間、AgentPanel 入口鈕右鍵選單各寫一份「記開啟者 + 關閉時還」,判準各不相同
 * (有的不管焦點已被接走、有的不分指標鍵盤、有的按遮罩收起不還);FileViewer 一份都沒有(受控開啟、沒有觸發點 → 關閉後焦點掉到 body,實測)。
 *
 * **2026-10-01 起 DialogContent / SheetContent 預設就做這件事**(待辦總帳 OE29;`useTriggerlessFocusReturn`):consumer 用受控 `open`、沒有
 * `DialogTrigger` 開的對話框不必再自己記開啟者 —— 內容掛上時記下,關閉時找不到 Radix 觸發點(`aria-controls` 指向這個 content 的元素)就由這裡還。
 * 開啟者若住在一個會跟著關掉的選單 / 浮層裡(列上的 ⋯ 選單項開了對話框),關閉時它已不在畫面上 → 記下的是**那個選單的觸發鈕**(`persistentOpenerOf`):
 * W3C 對 dialog 關閉後焦點的要求是回到「打開它的那個元素,或在它消失時合理的替代」(https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L96-L101),
 * React Aria FocusScope 還焦點時同樣沿著「已不在 DOM 的節點 → 它的替代」走(https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L1060-L1071)。
 */

import { useLatest } from '@/design-system/hooks/effects'
import * as React from 'react'
import { flushSync } from 'react-dom'
import { getLastUserInput } from '@/design-system/hooks/use-input-modality'
import { type ComposableRef, useComposedRefs } from '@/design-system/lib/compose-refs'
import { firstOpenFocusTarget, tabbableOrder } from '@/design-system/lib/focus-after-trigger'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import { untilNextKey } from '@/design-system/lib/pointer-focus-guard'
import { isTextEntryElement } from '@/design-system/lib/roving-list-keyboard'
import { handBackToastFocus, inToastList } from '@/design-system/lib/toast-focus'
import { attrValue } from '@/design-system/lib/attr-value'
import { landingClaims } from '@/design-system/lib/landing-claims'
import { isBlocked, layerOf as listedLayer } from '@/design-system/lib/overlay-order'
import { isOutOfSight } from '@/design-system/lib/overlay-anchor-visibility'
import { STILL_FRAMES } from '@/design-system/lib/watch-shift'

/**
 * 「焦點掉了沒」的唯一判準(2026-11-27,workspace H 組 H16):元件裡握著焦點的東西卸載之後,要不要把焦點收回來。
 * 算掉了:沒有(null)、在 body、落在已卸載的節點上、或落在**包著 host 的外殼**上(now 包著 host、又不是 host 本身)。
 * 最後一種是浮層裡的常態:Radix FocusScope(DS Dialog / Sheet / 有 trap 的 Popover)在握著焦點的節點被移除後,
 * 把焦點搬到浮層容器本身(`@radix-ui/react-focus-scope` 1.1.7 dist/index.mjs `handleMutations`:trapped 時,焦點在 body 且有節點被移除 → `focus(container)`)——
 * 只認 body 的判準(修前 DataTable 兩條分支)在浮層裡永遠不接手,焦點停在對話框外框(M37:「不在 body」是「沒掉」的代理)。
 * host = 要收回焦點的那個元件的根(DataTable 的表格根)。焦點在 host 自己或它裡面、或在 host 以外的別的東西上(使用者點了別處)→ 沒掉。
 */
export function isFocusLost(now: Element | null, host: Element | null): boolean {
  if (!now?.isConnected || now === now.ownerDocument.body) return true
  return !!host && now !== host && now.contains(host)
}

/** @internal 一聚焦就切換的元件(分頁)先問這一支:這一顆的焦點是程式交來的,不是使用者走過來選它 → 不切換(再按任何一下就不算了) */
export const isHandedOver = (el: Element): boolean => getLastUserInput().handed === el

/**
 * @internal 程式把焦點交給 `target`:還給開啟者,或那一項被移除 / 搬走了、交給接力的落點。滑鼠造成的明說 `focusVisible: false`、不畫鍵盤框
 * (檔頭「為什麼」),鍵盤造成的照瀏覽器、要畫。接力一律走這支、不直接 `target.focus()`:⋯ 選單的觸發鈕按下時不拿焦點(Radix 擋掉),
 * Chromium 沒記到「上一次聚焦是滑鼠給的」(`SelectorChecker::MatchesFocusVisiblePseudoClass`),接著由程式聚焦就畫框
 * (2026-12-24 實測 Chromium 147:滑鼠從 ⋯ 選單移除一列、把一項移出到上一層,接到焦點的按鈕都畫出框)。
 */
export function handFocusTo(target: HTMLElement, options?: FocusOptions): void {
  const by = getLastUserInput()
  by.handed = target
  if (by.kind !== 'pointer') return target.focus(options)
  // focusVisible 還不在本 repo 的 TypeScript DOM 型別裡(HTML 標準已有,見檔頭出處)
  target.focus({ ...options, focusVisible: false } as FocusOptions)
  showFocusOnNextKey(target)
}

/** 收起、打開的焦點事件都派在那一層的內容根上 */
const layerOf = (event: Event): Element | null => (event.currentTarget instanceof Element ? event.currentTarget : null)

const FOCUS_EVENTS = ['blur', 'focusout', 'focus', 'focusin'] as const

/**
 * 明說不畫框而還回去的焦點,之後真的按了鍵要畫(focus-canonical.md「什麼時候畫(真焦點)」;跟用滑鼠直接點它一樣)。
 * Chromium 147 實測:`focusVisible: false` 聚焦的元素,之後按方向鍵也不再判 `:focus-visible`,已經聚焦時再呼叫 `focus()` 也改不了 ——
 * 只有離開再回來才會重判。所以按下第一個鍵時在同一刻離開又回來;這一趟對畫面上的東西不是真的離開,四種焦點事件在 window 就攔下,誰都不會收到。
 * 文字輸入恆判要畫框、離開再回來會打斷輸入法,不做。
 */
function showFocusOnNextKey(target: HTMLElement): void {
  if (target.ownerDocument.activeElement !== target || target.matches(':focus-visible') || isTextEntryElement(target)) return
  untilNextKey(target, (byKey) => {
    if (!byKey || target.ownerDocument.activeElement !== target) return
    const view = target.ownerDocument.defaultView
    const swallow = (e: Event) => e.stopImmediatePropagation()
    for (const type of FOCUS_EVENTS) view?.addEventListener(type, swallow, true)
    try {
      target.blur()
      target.focus({ preventScroll: true })
    } finally {
      for (const type of FOCUS_EVENTS) view?.removeEventListener(type, swallow, true)
    }
  })
}

/** @internal 浮層收起、或一塊從畫面拿掉時還焦點:滑鼠造成的不捲動畫面(檔頭);`still` = 不管什麼造成的都不捲(使用者正在捲,右鍵選單因此收起) */
export function giveBack(target: HTMLElement, still?: boolean): void {
  const by = getLastUserInput()
  by.back = target
  const options = { preventScroll: still || by.kind === 'pointer' }
  const before = target.ownerDocument.activeElement
  handFocusTo(target, options)
  // 停不住焦點(掛名片的一段字沒補 `tabIndex`)→ 往外第一個停得住的。先交了才看:瀏覽器讓它停的(文字編輯區、放不下的捲動區)`tabIndex` 回 -1,沒有 `href` 的 `<a>` 停不住卻回 0。
  // 焦點動過 = 交進去了、它自己的 `onFocus` 又轉給別人(搜尋框),照它的
  if (!target.contains(before) && target.ownerDocument.activeElement === before) handFocusTo(target.closest<HTMLElement>('[tabindex]') ?? target, options)
}

/** @internal 拿到焦點會自己捲進畫面的元件(TreeView 的列)先問這一支:這一顆的焦點是滑鼠按了別處才還回來的 → 不捲(再按任何一下就不算了) */
export const isGivenBackByPointer = (el: Element): boolean => getLastUserInput().kind === 'pointer' && getLastUserInput().back === el

/**
 * 開啟的那一刻記下「此刻握著焦點的元素」(= 之後要還的對象);焦點在 body / 沒有 → null。
 * 焦點在通知(Toast)裡 → 先請通知把焦點還給頁面再記(`lib/toast-focus.ts`):否則浮層一把焦點接走,通知清單又把它搬回頁面 ——
 * 非 modal 的對話框當場關掉、modal 的焦點停在遮罩底下;而且記到的會是等一下就消失的通知按鈕,關閉後還不回去。
 */
export function captureFocusOrigin(doc: Document = document): HTMLElement | null {
  handBackToastFocus(doc)
  const now = doc.activeElement
  // 焦點停在頁面本身,或寫了 `tabindex="-1"` 的框(對話框、主內容區)→ 改認剛按的那一顆。不看 `tabIndex`:沒寫 `tabindex` 的文字編輯區、放不下的捲動區,瀏覽器讓它停,卻一樣回 -1
  const active = getLastUserInput().kind === 'pointer' && now?.matches('body,[tabindex^="-"]') !== false && lastPressed(true, now) || heldFor(now)
  if (!(active instanceof HTMLElement) || active === doc.body) return null
  rememberPlace(active)
  return active
}

/** @internal 焦點先放在 `holder`,原本握著的是 `el`(DataTable 的格子重掛):同一次輸入打開的浮層,開啟者算 `el`,關掉時照它登記的落點還(BL-1474)。再按過就不算。 */
export function standInFor(holder: Element, el: HTMLElement): void {
  getLastUserInput().standIn = [holder, el]
}
const heldFor = (el: Element | null): Element | null => {
  const { standIn: [holder, gone] = [], focus } = getLastUserInput()
  // 按在 `el` 外面、按下那一刻焦點還在它裡面(看按下當時的路徑:按的那顆可能已經不見了)= 正在填時點遮罩:焦點先到外框(`lib/press-run.ts`),接著問「要放棄修改嗎?」的那一框要還的是正在填的那一欄
  return holder === el ? gone! : !pressedIn(el) && el?.contains(focus!) ? focus! : el
}

/**
 * 最近按的那一顆,連它按下那一刻的位置。通知裡的按鈕不算:通知收掉後焦點還給進去之前的元素,由通知清單自己做(lib/toast-focus.ts)。
 * - `there` = 還在畫面上、卻沒拿到焦點:Safari 按按鈕不給焦點(https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#clicking_and_focus),焦點(`now`)停在頁面最外層,或包著它的框上。
 *   click 送出時它握著焦點的不算:之後焦點在哪是產品放的(資料表進編輯前把焦點從格裡的大頭貼移到那一格)。
 *   不認它,用普通按鈕開的浮層關掉後就回不去。同一個做法:Headless UI 記最近按過、聚焦過的那幾顆
 *   (https://github.com/tailwindlabs/headlessui/blob/eea57cf46fd6767ed1059012f7073b88eb159fba/packages/%40headlessui-react/src/utils/active-element-history.ts)。
 * - 不是 `there` = 同一下就被拿掉的(`openerJustRemoved`)。
 */
function lastPressed(there: boolean, now: Element | null = null): HTMLElement | null {
  const { path, focusAtClick } = getLastUserInput()
  // `there` 只認還在、Safari 按了不給焦點的那幾種(沒有 `href` 的 `<a>` 停不住焦點,不算;裡面被按的字或圖示可能已經換掉,例如換成載入中)
  const at = path.findIndex(({ el }) => (there ? el.isConnected && el.matches('button,a[href],input,summary') : el.isConnected ? (el as HTMLElement).tabIndex >= 0 : el instanceof HTMLElement))
  const opener = path[at]?.el as HTMLElement | undefined
  if (opener?.isConnected !== there || (there && focusAtClick === opener) || !isFocusLost(now, opener) || path.some(({ el }) => inToastList(el))) return null
  openerPlaces.set(opener, path.slice(at))
  return opener
}

/** 開啟者 → 打開那一刻的位置:由它自己往外的每一層,各記同一層裡排在它前面的那一個。它之後不見了,只剩這個看得出原來在哪(`landingNear`)。 */
type Place = ReturnType<typeof getLastUserInput>['path']
const openerPlaces = new WeakMap<Element, Place>()
function rememberPlace(opener: HTMLElement | null): void {
  if (!opener?.isConnected) return
  const place: Place[number][] = []
  for (let el: Element | null = opener; el; el = el.parentElement) place.push({ el, prev: el.previousElementSibling })
  openerPlaces.set(opener, place)
}

/**
 * 定位錨點 → 真正的開啟者(2026-12-01,BL-077):右鍵選單(`components/ContextMenu/context-menu.tsx`)交給 Radix 的觸發點是放在指標位置、
 * `aria-hidden` 的透明錨點,選單內容的 `aria-labelledby` 指到它 —— 從選單項開的對話框關閉、或那一列被刪掉要接力時,要找的是右鍵 / 長按 / 選單鍵
 * 當下的開啟者,不是錨點(錨點聚焦不了,還給它 = 焦點掉到 body)。登記在錨點節點上(WeakMap,節點卸載就放掉);沒登記的元素原樣回傳。
 */
const anchorOpeners = new WeakMap<Element, () => HTMLElement | null>()

/** @internal ContextMenu 的錨點掛上時登記「它代表誰」。 */
export function setAnchorOpener(anchor: Element, resolve: () => HTMLElement | null): void {
  anchorOpeners.set(anchor, resolve)
}

/** 錨點 → 它代表的開啟者(找不到 = null);不是錨點 → 原樣。 */
function throughAnchor(el: HTMLElement): HTMLElement | null {
  const resolve = anchorOpeners.get(el)
  return resolve ? resolve() : el
}

/** 會跟著關掉的那一層:選單內容(`role="menu"`,含子選單)或 Radix popper 殼裡的那一層內容(Popover / HoverCard 的 role=dialog 等);Dialog 本身不是。 */
const TRANSIENT_LAYER_SELECTOR = '[role="menu"], [data-radix-popper-content-wrapper] > [role]'

/**
 * 打開它的那一顆**同一下就被拿掉**(產品把動畫關掉、選單先卸載;Alert 裡的按鈕收起 Alert 又開對話框;按了自己就不畫的按鈕)→ 焦點已經在 body,
 * `captureFocusOrigin` 記不到人。最近一次輸入按在哪一顆還知道(`getLastUserInput`)→ 記那一顆,原來在哪由那一下的事件路徑得知:住在選單 / 浮層裡的
 * 由 `persistentOpenerOf` 往上找觸發鈕,其餘關閉時由 `landingNear` 接。那一顆還在畫面上 → null(`captureFocusOrigin` 認過了)。
 */
const openerJustRemoved = (): HTMLElement | null =>
  // 不是按在它上面、由程式同一刻拿掉又打開的:那一顆在拆掉的那一刻自己報到過(`noteDetachingFocus`)
  detachingFocus?.isConnected === false ? detachingFocus : lastPressed(false)

/**
 * 名字(`aria-labelledby`)指到的那一個,而且真的是打開這一層的按鈕:選單、子選單、Popover 的觸發點 Radix 都寫 `aria-haspopup`(開著時 `aria-controls` 指回這一層)。
 * 頁面上的標題、欄位標籤只是拿來當名字的,不是觸發點(2026-12-24 前指到外面就算:Popover 用頁面標題命名、從裡面開對話框,關掉後還給聚焦不了的標題 =
 * 焦點掉到 body;BL-1025);這一層自己裡面的標題也不是。
 */
function triggerByLabel(content: Element): HTMLElement | null {
  const label = content.ownerDocument.getElementById(content.getAttribute('aria-labelledby') ?? '')
  if (!label || content.contains(label)) return null
  const controls = label.getAttribute('aria-controls')
  return label.hasAttribute('aria-haspopup') && (!controls || controls === content.id) ? label : null
}

/**
 * 開啟者住在一個會跟著關掉的選單 / 浮層裡時,改記它的觸發鈕(往上一路找到頁面上常駐的那一顆):
 * Radix DropdownMenu / ContextMenu 的內容帶 `aria-labelledby` = 觸發鈕 id、子選單內容亦同(`@radix-ui/react-menu` 1.2.x dist `aria-labelledby: subContext.triggerId`);
 * Popover 內容的 `aria-labelledby` 指到標題(自己裡面的、或頁面上的,都不算;`triggerByLabel`),改找 `[aria-controls="<content id>"]`(Radix PopoverTrigger / DialogTrigger 都寫這個)。
 * 這一層在同一刻關掉、另一層打開(選單底部的按鈕「收起選單 + 開對話框」)時,觸發鈕上的 `aria-controls` 已經拿掉(Radix 1.3 起)→ 用這一層打開時記下的開啟者(`layerOpeners`)。
 * 2026-12-22 前少了這一步:從行事曆「來源」選單開「新增來源」,關掉後焦點掉到 body。
 * 不在任何選單 / 浮層裡 → 原樣回傳。
 */
export function persistentOpenerOf(opener: HTMLElement | null): HTMLElement | null {
  return openerChainOf(opener).slice(-1)[0]?.el ?? null
}

/** 同上,但一路經過的每一顆都留著(由裡往外;`layer` = 它所在的選單 / 浮層,最後一個 = 常駐的那一顆、沒有 `layer`):關掉時才知道哪幾層還開著(`openerNow`)。 */
type OpenerChain = readonly { el: HTMLElement | null; layer: Element | null }[]
function openerChainOf(opener: HTMLElement | null): OpenerChain {
  const chain: { el: HTMLElement | null; layer: Element | null }[] = []
  let current = opener
  const seen = new Set<Element>()
  while (current) {
    const content = current.closest<HTMLElement>(TRANSIENT_LAYER_SELECTOR)
    if (!content || seen.has(content)) break
    seen.add(content)
    const trigger = triggerOfLayer(content)
    if (trigger === undefined || content.contains(trigger)) break
    chain.push({ el: current, layer: content })
    current = trigger
  }
  chain.push({ el: current, layer: null })
  return chain
}

/**
 * 關掉時還給哪一顆:由裡往外,第一個「所在的那一層還開著」的;都關了 → 常駐的那一顆。
 * 從選單項開的對話框:選單早就關了 → 選單的觸發鈕。從 Popover 裡的「刪除」開的確認框、按了取消:Popover 還開著 → 「刪除」
 * (2026-12-24 前一律給最外面那一顆,焦點跳出還開著的 Popover)。那一顆不見了、它的那一層還開著 → 照樣是它,由 `returnFocusToOpener` 在那一層裡找落點。
 */
const rememberPlaces = (chain: OpenerChain) => chain.forEach(({ el }) => rememberPlace(el))

const openerNow = (chain: OpenerChain | undefined): HTMLElement | null =>
  chain?.find(({ layer }) => !layer || (layer.isConnected && !layer.matches('[data-state="closed"]')))?.el ?? null

/** 浮層內容 → 開啟它的元素(useTriggerlessFocusReturn 在內容掛上時記;Dialog / Sheet / Popover / FileViewer)。受控、沒有觸發點開的浮層只能靠這裡找回開啟者。 */
const layerOpeners = new WeakMap<Element, OpenerChain>()
const recordedOpener = (layer: Element): HTMLElement | null => openerNow(layerOpeners.get(layer))
/**
 * @internal 滑過才開的卡片(`HoverCard`)的根換節點時呼叫:掛上 → 記下觸發點;要拿掉(`card` = null,節點還在頁面上)→ 還焦點。
 * 卡片打開時不搬焦點,但用滑鼠按裡面的按鈕,焦點會跟著進去:
 * - 從卡片開的對話框、選單關掉時卡片已經不在 → 照掛上時記的那一筆找。
 * - 卡片收起、焦點還在裡面 → 當場還。在 React 更新畫面的當中還,它不派發 `onFocus`,剛收起的卡片不會因此再打開。
 * - 觸發點連同卡片一起被拿掉(名片裡按「移出」;用鍵盤停在觸發點上看卡片時,別人刪掉那一列)→ 等這次更新拆完才知道,接到它原來位置的下一站。
 *   那一列是捲到看不到才拿掉的(虛擬列表)→ 不搬,同選單:捲動時卡片先被標成錨點看不到(`overlay-anchor-visibility.ts`,比產品重畫早)。
 */
export function noteCardOpener(card: HTMLElement | null, was: HTMLElement | null, trigger: HTMLElement | null | undefined): void {
  if (trigger) recordOpener(card, trigger)
  const opener = was && recordedOpener(was)
  if (!opener) return
  const active = was.ownerDocument.activeElement
  if (was.contains(active) && was.dataset.state === 'closed') giveBack(opener)
  if (was.contains(active) || opener.contains(active)) queueMicrotask(() => {
    if (!was.isConnected && !was.matches('[data-anchor-hidden]')) returnFocusToOpener(new Event(''), opener, { noTrigger: true, modal: true })
  })
}
const OVERLAY_SELECTOR = `[role$="dialog"], ${TRANSIENT_LAYER_SELECTOR}` // `$=`:dialog 與 alertdialog

/** 這一塊住在哪一個浮層裡(沒有 → null) */
const overlayAround = (el: Element | undefined): HTMLElement | null => el?.parentElement?.closest<HTMLElement>(OVERLAY_SELECTOR) ?? null

/** 打開這一層的那一顆:`aria-labelledby` 的觸發鈕 → `aria-controls` 指向它的觸發點 → 內容掛上時記下的,就算已經不見 → 打開那一刻的觸發鈕(產品自己給觸發鈕寫了 `id` 的選單,
 *  或觸發鈕跟著那一列拿掉的,收起後只剩這一份;少了它,從選單回來會被當成從別處進來,批次動作列、提示列就記成自己裡面的那一顆;BL-1368)。都沒有 → undefined。
 *  右鍵選單的觸發點是指標位置的透明錨點 → 換成右鍵當下的開啟者(上方 setAnchorOpener;找不到 → null)。 */
function triggerOfLayer(layer: Element): HTMLElement | null | undefined {
  const trigger = triggerByLabel(layer) ?? radixTriggerOf(layer) ?? recordedOpener(layer) ?? triggerAtOpen.get(layer)
  return trigger && throughAnchor(trigger)
}

/** 這一層浮層的開啟者:內容掛上時記下、還在的那一顆優先 */
function openerOfLayer(layer: Element): HTMLElement | null {
  const recorded = recordedOpener(layer)
  return (recorded?.isConnected ? recorded : triggerOfLayer(layer)) ?? null
}

/**
 * 「浮層都關掉之後,焦點會回到 `within` 裡的哪一顆」(2026-11-29,BL-064;`collection-removal-focus.ts` 與 DataTable 列接力用):
 * `el` 就在 `within` 裡 → 它自己(`layers` 空);在一層浮層裡 → 沿著每一層的開啟者往回找,直到落進 `within`(`layers` = 一路經過的浮層內容);
 * 記的那一顆已經拿掉、外面也沒有別的一層可以接著找(確認框的 Alert 按「重試」,原本的「刪除」鈕跟著不見)→ 從這一層所在的浮層接著往回找。
 * 開啟者換成別的節點了(資料表的格子重新掛上,`replaceRemovedOpener`)→ 用現在的那一顆接著算(BL-1474)。
 * 中途沒有開啟者、或開啟者不在 `within` 裡 → null。和 `persistentOpenerOf` 的差別:這裡也穿過 Dialog(確認框關了焦點就回開啟它的那一顆)。
 */
export function restingFocusOf(el: Element | null, within: Pick<Element, 'contains'>): { element: HTMLElement; layers: Element[] } | null {
  let current: Element | null = detachingFocus && el === el?.ownerDocument.body ? detachingFocus : el
  const layers: Element[] = []
  while (current && !within.contains(current)) {
    // 浮層,加上不是浮層、但自己會消失的區塊(下方 useFocusLayer)
    const layer = current.closest(`${OVERLAY_SELECTOR}, [data-focus-layer]`) ?? (current.isConnected ? null : overlayAround(layers[layers.length - 1]))
    if (!layer || layers.includes(layer)) return null
    layers.push(layer)
    current = openerOfLayer(layer)
    if (current && !current.isConnected) current = takeRemovedOpenerReplacement(current) ?? current
  }
  return current instanceof HTMLElement ? { element: current, layers } : null
}

/**
 * 開啟者跟著一項一起被移除時的替代落點(2026-11-29,BL-064):清單裡的一項從它開出來的浮層(⋯ 選單、確認框)裡被移除 →
 * 浮層關閉時要還焦點的那一顆已不在文件裡。移除的那一刻(項還在)由 `collection-removal-focus.ts` / DataTable 列接力把「接力落點怎麼算」
 * 登記在開啟者與一路經過的浮層內容上;浮層關閉那一步(`returnFocusToOpener`、DropdownMenu 的 onCloseAutoFocus)發現開啟者已不在 → 改還給它。
 */
interface RemovedOpenerReplacement { opener: HTMLElement; keys: readonly Element[]; resolve: () => HTMLElement | null; source: 'product' | 'builtin'; asking?: boolean }
const removedOpenerReplacements = new WeakMap<Element, RemovedOpenerReplacement>()

/**
 * @internal 登記(`keys[0]` = 開啟者)。`source: 'builtin'`(DataTable 內建)遇到產品已經自己登記的同一個開啟者 → 不蓋掉(產品帶了 fallback,以它為準)。
 */
export function replaceRemovedOpener(keys: readonly Element[], resolve: () => HTMLElement | null, source: 'product' | 'builtin' = 'product'): void {
  const [opener] = keys
  if (!(opener instanceof HTMLElement)) return
  if (source === 'builtin' && keys.some((key) => removedOpenerReplacements.get(key)?.source === 'product')) return
  const entry: RemovedOpenerReplacement = { opener, keys, resolve, source }
  for (const key of keys) removedOpenerReplacements.set(key, entry)
}

/** @internal 這一顆(或這一層浮層)有沒有產品自己登記的替代 —— DataTable 內建據此不重複搬(產品已在移除處呼叫公開做法)。 */
export function hasProductRemovedOpenerReplacement(key: Element): boolean {
  return removedOpenerReplacements.get(key)?.source === 'product'
}

/** @internal 接得住焦點的落點:有盒子、visibility 是 visible、不是 disabled、不在停用的那一塊(`inert`)裡(keyboard-model-canonical.md「鍵盤移除接力」第 3 條) */
export const canTakeFocus = (el: HTMLElement | null | undefined): el is HTMLElement =>
  !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible' && !el.matches(':disabled') && !el.closest('[inert]')

/**
 * @internal 自己的開啟者已不在文件裡的那一層來問:登記的那一顆還接得住焦點(只是中間那一層先拿掉了:確認框是從批次動作列開的,移除的又不是
 * 勾選框那一列)→ 就是它;不在了、或停用了(清單清空後表頭的「全選」)→ 回傳登記的落點。
 * 問過不刪:從 ⋯ 選單拿掉那一列、同一刻又開對話框,選單關閉時先問、對話框關閉時再問,兩次都要有(BL-1368);登記掛在節點上,節點放掉就跟著消失。
 * 算落點的途中又問回同一筆 → 當成沒有登記,往下一個退路走(不擋會無止境地問下去,焦點掉到 body)。
 */
export function takeRemovedOpenerReplacement(...keys: (Element | null | undefined)[]): HTMLElement | null {
  for (const key of keys) {
    const entry = key ? removedOpenerReplacements.get(key) : undefined
    if (!entry || entry.asking) continue
    if (canTakeFocus(entry.opener)) return entry.opener
    entry.asking = true
    const target = entry.resolve()
    entry.asking = false
    if (target?.isConnected) return target // 答不出來(那一列也拿掉了)→ 問下一個:那一層自己後來登記的
  }
  return null
}

/** @internal 這個容器登記的落點現在是哪一顆(容器自己已經換掉也問得到);沒登記、或那一顆接不住 → null。 */
export function claimedLanding(container: Element): HTMLElement | null {
  const claimed = landingClaims.get(container)?.()
  return canTakeFocus(claimed) ? claimed : null
}

/**
 * 開啟者不見了、或停用了(從對話框裡按「確定」清空,「清空」自己停用)→ 它原來位置的下一站(同按 `Tab`),沒有才上一站(同「鍵盤移除接力」的順序);
 * 規則住 keyboard-model-canonical.md「關了之後焦點去哪」。不見了的,原來的位置 = 打開那一刻排在它(或跟它一起不見的那一整塊)前面的那一個後面:
 * 同一個位置又畫回來、或換成別的內容的,也從那裡接著找;它本來就是第一個、或前面那一個也一起不見(認不出位置)→ 還在的那一塊開頭(React Aria 的做法)。
 * 跟著自己那一層一起不見的(對話框裡的按鈕關掉自己、同一下打開另一個;Alert、批次動作列裡的按鈕)→ 打開那一層的、或進那一塊之前的那一顆;
 * 那一顆也不在了 → 再往前一層問(一個接一個換開的對話框),同 React Aria 沿著每一層記的那一顆往回找(出處同上面那一節)。
 * 只在它原來那一層裡找:在對話框 / Popover 裡的不跑到底下的頁面,一站都沒有就給那一層本身(它也接不住 → null,照舊交回開啟者:jsdom 量不到大小,
 * 產品的單元測試因此不變);通知、疊在上面的浮層、關閉鈕(× 按了就關掉外層)、「跳到主要內容」(拿到焦點才顯示,會蓋住左上角)不算。
 * 包著 `main` 的那一整塊(頁面外殼)不見、位置也認不出來 = 換到另一頁:不猜,由新頁面放,沒放就跟剛打開一頁一樣、`Tab` 從頭走
 * (2026-12-24;修前跑到新頁面的「跳到主要內容」)。外殼留著、只換 `main` 的照舊接著找。
 * 世界級:W3C dialog「The invoking element no longer exists. Then, focus is set on another element that provides logical work flow.」;
 * React Aria 往外找還在的那一層、給裡面第一個;Radix、MUI 兩種都沒處理(出處同上面那一節)。
 */
function landingNear(opener: HTMLElement, asked: ReadonlySet<Element> = new Set()): HTMLElement | null {
  const place = openerPlaces.get(opener) ?? []
  for (const { el } of place) {
    const claimed = claimedLanding(el)
    if (claimed) return claimed
  }
  const gone = place.slice(0, place.findIndex(({ el }) => el.isConnected))
  for (const { el } of gone) {
    const before = asked.has(el) ? null : recordedOpener(el)
    const to = before && (canTakeFocus(before) ? before : (takeRemovedOpenerReplacement(before) ?? landingNear(before, new Set([...asked, el]))))
    if (to) return to
  }
  const home = place[gone.length]?.el ?? opener
  if (!home.isConnected || home.matches('body,html')) return null
  const cut = gone[gone.length - 1]
  if (cut && !cut.prev?.isConnected && cut.el.querySelector('main,[role="main"]')) return null
  const after = opener.isConnected ? opener : cut?.prev?.isConnected ? cut.prev : null
  const isAhead = (el: HTMLElement) => !!((after ?? home).compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && !after?.contains(el)
  const layer = home.closest<HTMLElement>(OVERLAY_SELECTOR)
  const stations = tabbableOrder(layer ?? home.ownerDocument.body, (el) => el.closest(OVERLAY_SELECTOR) !== layer || el.matches('[data-dismiss],[href="#app-shell-main"]') || inToastList(el))
  return stations.find(isAhead) ?? stations.pop() ?? (canTakeFocus(layer) ? layer : null)
}

/**
 * 焦點進到 `layer` 裡的那一下,它是從哪一顆來的(浮層、`useFocusLayer`、通知、右下角的導覽卡共用);之前沒有焦點 → null。
 * 滑鼠按進來時,選單、小面板在按下的同一刻就收掉,焦點先掉到 body,focus 事件的 `relatedTarget` 是空的 → 用按下那一刻握著焦點的那一顆(2026-12-28)。
 */
function cameFrom(related: EventTarget | null, layer: Pick<Node, 'contains'>): HTMLElement | null {
  const { target, focus } = getLastUserInput()
  const from = related ?? (focus && layer.contains(target as Element) ? focus : null)
  return from instanceof HTMLElement && from !== from.ownerDocument.body ? heldFor(from) as HTMLElement : null
}

/** 進來之前沒有焦點、由元件自己猜從哪裡來的那幾塊(`BulkActionBar`) */
const guessedOrigins = new WeakSet<Element>()

/** 正在拿掉的那一層裡、焦點停著的那一顆:同一次更新裡,清單的列可能排在它後面才拆,那時焦點已經掉到 body,要從這裡接著找。這次更新一結束就清掉。 */
let detachingFocus: HTMLElement | null = null

/** @internal 清單的一項、或一整塊正要拆掉(節點還在),焦點停在它裡面的 `el`:記下它與它的位置,同一次更新裡打開的對話框才認得出是從哪裡來的(`openerJustRemoved`)。 */
export function noteDetachingFocus(el: HTMLElement): void {
  rememberPlace(el)
  detachingFocus = el
  queueMicrotask(() => { if (detachingFocus === el) detachingFocus = null })
}

/**
 * @internal 握著焦點的那一項已經拿掉之後,落點怎麼交出去的唯一判斷(行事曆的格子、DataTable 的列與分頁列、TreeView 的列;BL-1368):
 * 焦點掉了 → 現在就交給 `landing()`,也替那一項留落點:從它開出來的名單晚一步才收(人員格編輯中清空資料),來問時沒有登記會往後找下一站,把焦點從表格本身搬到它裡面看不見的捲動停點。
 * 焦點在別處 → 不搶,只替那一項留落點:同一次更新裡打開的對話框會先把焦點拿走、它記到的開啟者就是這一項,
 * 關閉時發現開啟者不在了才來問;沒有人問就沒有作用。`held.left` = 焦點在它拿掉之前就離開了(現在在頁面本身也不算掉)。焦點還在 `held.layers`(從它開出來的浮層)裡 = 落點已由呼叫端登記在那幾層上。
 */
export function relayRemovedFocus(held: { element: HTMLElement; layers: Element[]; left?: boolean }, host: Element, landing: () => HTMLElement | null, options?: FocusOptions): void {
  const now = host.ownerDocument.activeElement, lost = !held.left && isFocusLost(now, host)
  if (!held.layers.some((layer) => lost || layer.contains(now))) replaceRemovedOpener([held.element], landing, 'builtin')
  const to = lost && landing()
  if (to) handFocusTo(to, options)
}

/**
 * 這一塊(下方 `useFocusLayer`)要從畫面拿掉的那一刻呼叫:它的 ref 收到 null,節點還在頁面上(同 DataTable 列接力的時機)。
 * 焦點在它裡面、或在從它開出來的浮層裡(確認框、「⋯」選單)→ 還給進來之前的那一顆;那一顆不在了、或停用了 → 登記過的接力落點
 * (跟著被移除的列走了 → 清單登記的;它住在另一塊裡、那一塊也一起消失 → 那一塊登記的),都沒有 → 它原來位置的下一站(`landingNear`)。
 * 它跟這一塊是同一刀拿掉的 = 整段換成別的內容:在浮層裡就去浮層裡第一個接得住的,在一般頁面由產品放。焦點在別處、或已被別處接走 → 不搶。
 * 清單的列排在它前面拆,清單的接力就先搬好焦點 —— 所以每次算落點都先看「焦點現在還掉著嗎」,接好了就回 null,不往下找退路。
 */
function returnFocusFromDetachingLayer(layer: HTMLElement): void {
  const doc = layer.ownerDocument
  const opener = recordedOpener(layer)
  const resting = opener ? restingFocusOf(doc.activeElement, layer) : null
  if (!opener || !resting) return
  const overlay = overlayAround(layer)
  const landing = () => {
    // 猜的那一顆還在、還勾著 = 不是這一塊清掉的(旁邊的篩選)→ 當成沒有記過
    if (guessedOrigins.has(layer) && opener.isConnected && opener.getAttribute('aria-checked') === 'true') {
      layerOpeners.delete(layer)
      return null
    }
    // 「掉了沒」對著它所在的浮層問,不對著要去的那一顆問:焦點被放在一整塊本身(結果區)、那一塊也包著要去的那顆按鈕時,會被當成掉了
    const now = doc.activeElement
    if (now !== overlay && !isFocusLost(now, overlay) && !resting.layers.some((open) => open.contains(now))) return null
    const to = canTakeFocus(opener) ? opener : (takeRemovedOpenerReplacement(opener) ?? ((opener as Node).getRootNode() === layer.getRootNode() ? overlay : landingNear(opener)))
    // 還給包著它的浮層(記的就是浮層本身,或記的那一顆不在了)→ 浮層裡第一個接得住的控件(同打開時的落點,這一塊已經不在),都沒有才是外框
    return to?.matches(OVERLAY_SELECTOR) ? (firstOpenFocusTarget(to, null) ?? firstOpenFocusTarget(to, null, 'info') ?? to) : to
  }
  // 焦點在從它開的浮層裡:由浮層關閉那一步還。現在就登記(浮層收起那一刻就會來問)
  if (resting.layers.length > 0) replaceRemovedOpener([resting.element, ...resting.layers], landing, 'builtin')
  noteDetachingFocus(resting.element)
  queueMicrotask(() => {
    const now = doc.activeElement
    if (layer.isConnected || resting.layers.some((open) => open.isConnected && open.contains(now))) return
    const to = landing()
    if (to) giveBack(to)
  })
}

/**
 * @internal 不是浮層、但一樣握著焦點、自己會消失的區塊(`BulkActionBar`、`Alert`):回傳的整組展開在根元素上,`ref` / `onFocusCapture` 是 consumer 的。
 * - 焦點進來時記下從哪一顆來(focus 事件的 `relatedTarget`;沒有的話用 `guess`);從它自己、或從它開的確認框 /「⋯」選單回來的,不算「進來」。
 *   它在對話框 / Popover 裡、焦點卻從外面直接進來(一打開就落在它的按鈕上)→ 記那個浮層本身:還到外面 = 焦點跑到對話框底下的頁面。
 * - 根掛 `data-focus-layer` → `restingFocusOf` 認得它是一層:從它裡面、或從它開的確認框裡移除清單的一項,清單照樣算得出接力落點。
 * - 從畫面拿掉的那一刻(自己不畫了,或外層整個拆掉)還給那一顆;滑鼠的不畫鍵盤框。
 * 同一個做法:React Aria 的通知區進來時記 `relatedTarget`、通知清空就還給它,滑鼠與鍵盤都還
 * (https://unpkg.com/react-aria@3.54.0/dist/private/toast/useToastRegion.mjs)。
 */
export function useFocusLayer<T extends HTMLElement>(ref: ComposableRef<T>, onFocusCapture?: React.FocusEventHandler<T>) {
  const nodeRef = React.useRef<T | null>(null)
  const setNode = React.useCallback((node: T | null) => {
    if (!node && nodeRef.current) returnFocusFromDetachingLayer(nodeRef.current)
    nodeRef.current = node
  }, [])
  return {
    'data-focus-layer': '',
    ref: useComposedRefs<T>(setNode, ref) as (node: T | null) => void,
    onFocusCapture: (event: React.FocusEvent<T>, guess?: HTMLElement | null) => {
      onFocusCapture?.(event)
      const layer = event.currentTarget
      const from = cameFrom(event.relatedTarget, layer) ?? guess ?? null
      if (from ? restingFocusOf(from, layer) : layerOpeners.has(layer)) return // from = null 又記過了:切走視窗再切回來
      const overlay = overlayAround(layer)
      // 從小面板、選單裡進來的整條都記,還的時候才挑(`openerNow`):那一層還開著 → 裡面那一顆,收了 → 它的觸發鈕
      const chain = overlay ? [{ el: restingFocusOf(from, overlay)?.element ?? overlay, layer: null }] : openerChainOf(from)
      if (!openerNow(chain)) return
      rememberPlaces(chain)
      layerOpeners.set(layer, chain)
      guessedOrigins[guess && from === guess ? 'add' : 'delete'](layer)
    },
  }
}

/** 內容 → 它的觸發鈕。只在打開那一刻它停用著、改記猜的那一顆時有值:關掉時它又能按了,就還給它 */
const triggerOverGuess = new WeakMap<Element, HTMLElement | null>()

/** 指著這個 content 的 Radix 觸發點(DialogTrigger / PopoverTrigger 都寫 `aria-controls`);沒有 = 受控、沒有觸發點開的。 */
export function radixTriggerOf(content: Element | null): HTMLElement | null {
  if (!content?.id) return null
  const trigger = content.ownerDocument.querySelector<HTMLElement>(`[aria-controls="${attrValue(content.id)}"]`)
  return trigger && !content.contains(trigger) ? trigger : null
}

/**
 * 浮層打開時記下它是從哪一顆開的。住在選單 / 浮層裡的開啟者,連它外面每一層的觸發鈕一起記;`restingFocusOf` 穿過受控、沒有觸發點的對話框時也讀這一份(BL-064)。
 * 只記在內容節點底下(弱引用),不用 `useRef`:叫用的元件收起後還掛著,拿著的話關掉的那一份、開啟它的那張表都收不回記憶體。
 */
function recordOpener(content: Element | null, opener: HTMLElement | null) {
  if (!content) return
  // 有接得住焦點的觸發鈕就不猜(停用的照舊猜,同 `onCloseAutoFocus`):程式打開、焦點不在任何一顆上時,最近按的那一顆可能是上一頁的,猜了會蓋過觸發鈕(BL-1450)
  const trigger = radixTriggerOf(content)
  const chain = openerChainOf(opener ?? (canTakeFocus(trigger) ? null : openerJustRemoved()))
  inputAtOpen.set(content, getLastUserInput())
  rememberPlaces(chain)
  // 這次沒有開啟者 → 留著原本記的:對話框外包 `Suspense`、開著時整塊重新載入,焦點掉到頁面,內容放回來時 Radix 會再派一次打開(同一個節點)
  if (!chain.some(({ el }) => el)) return
  layerOpeners.set(content, chain)
  triggerOverGuess.set(content, opener ? null : trigger)
}

/**
 * DialogContent / SheetContent 的預設(2026-10-01,待辦總帳 OE29):內容掛上時記下開啟者,關閉時沒有 Radix 觸發點就還給它。
 * 回傳的 handler 由 DS 的 Content **組合**(consumer 的 `onOpenAutoFocus` / `onCloseAutoFocus` 先跑;consumer 已 `preventDefault` 就不接 ——
 * AgentPanel 改名 / 刪除對話框這類自己接線的照舊由自己勝出)。`modal` 照 Radix 的 modal 狀態(並存 `persistentElements` 時為 false)。
 * 還給哪一顆見 `openerNow`。消費者:PopoverContent(沒有觸發鈕時)、DialogContent、SheetContent、FileViewer(不經 DialogContent、直接用 Radix Dialog;2026-10-20 前自己記 `captureFocusOrigin`、少了
 * `persistentOpenerOf` 那一步 → 從選單項開、關閉後焦點掉到 body,獨立驗證 OV-01)。
 */
export function useTriggerlessFocusReturn(modal: boolean): {
  onOpenAutoFocus: (event: Event) => void
  onCloseAutoFocus: (event: Event) => void
  /** 做出 Content 的 `onFocusCapture`(consumer 的先跑):內容自己先拿走焦點時,開啟者由這裡記 */
  recordOnFocusEntry: (consumer?: React.FocusEventHandler<HTMLDivElement>) => React.FocusEventHandler<HTMLDivElement>
} {
  return {
    // FocusScope 派發 onOpenAutoFocus 時焦點還沒搬進來 → 讀到的是開啟者
    onOpenAutoFocus: (event) => recordOpener(layerOf(event), captureFocusOrigin()),
    // 內容裡的欄位寫了 `autoFocus`、或在自己的 effect 裡 `focus()`:都比 FocusScope 早,它一看焦點已經在裡面就**不派發** onOpenAutoFocus
    // (`@radix-ui/react-focus-scope` 1.3.5 `dist/index.mjs` `hasFocusedCandidate`)→ 沒人記開啟者,關閉後焦點掉到 body(BL-1367;0.1.0-beta.167 也是)。
    // 焦點第一次進來那一下的 `relatedTarget` 就是開啟者(MUI 同一個做法:`@mui/material` 9.6.0 `Unstable_TrapFocus/FocusTrap.js` `onFocus`)。
    recordOnFocusEntry: (consumer) => (event) => {
      consumer?.(event)
      const content = event.currentTarget
      if (inputAtOpen.has(content) || !content.contains(event.target)) return // 這一次打開已經記過(每次打開都是新的節點)
      recordOpener(content, cameFrom(event.relatedTarget, content))
    },
    onCloseAutoFocus: (event) => {
      // 不在這裡清掉:modal 收起那一刻若沒還成,卸載時會再呼叫一次(useExitStartFocusReturn 的 (2));下一次開啟時 onOpenAutoFocus 會重記
      const content = layerOf(event)!
      const trigger = radixTriggerOf(content)
      const own = triggerOverGuess.get(content)
      const opener = trigger ?? (canTakeFocus(own) ? own : null) ?? recordedOpener(content), atOpen = triggerAtOpen.get(content)
      // 並存的那一層按自己的遮罩收起,而打開它的那一顆在另一個還開著的對話框裡 → 也還,不然焦點掉到頁面、下面那一層還開著。從頁面開的照舊不還(`dialog.spec.md`「A11y 預設」關閉後焦點)
      const stacked = modal || getLastUserInput().path.some((at) => at.el.matches('[data-coexistence-mask]')) && [opener, atOpen].some((el) => el?.closest('[role="dialog"][data-state="open"]'))
      const options = { noTrigger: true, modal: stacked }
      // 有觸發點、而且接得住焦點:Radix 自己會還,這裡只接手指標造成的收起(不畫鍵盤框);沒有、或停用了:一律由這裡還
      returnFocusToOpener(event, opener, canTakeFocus(trigger) ? {} : options)
      // 上面沒還出去 = 程式打開、焦點不在任何一顆上(沒記到開啟者,或猜的那一顆整塊都不在了)。Radix 1.3 起一關就拿掉觸發鈕的 `aria-controls`,認不出它 → 用打開那一刻記的,不然要等收起動畫播完才還(BL-1450)
      if (!trigger) returnFocusToOpener(event, atOpen, options)
    },
  }
}

/** 已經開始收、Radix 還沒把焦點圈交回外層的那幾層 */
const fading = new Set<Element>()
/**
 * 浮層收起期間按 Tab(BL-1464):外層對話框 / 面板的焦點圈還被 Radix 暫停著(FocusScope 一次只有最上面那一層在管)→ 走到頭的那一下由這裡繞回去,
 * 不然連按 Tab 會掉到頁尾看不見的護欄、再走到對話框後面的頁面。外層接手不是在這一層從畫面拿掉的那一刻,是之後的一個計時器
 * (`@radix-ui/react-focus-scope` 1.3.5 `dist/index.mjs` `focusScopesStack.remove`);同一段程式裡先叫 `onCloseAutoFocus`,所以算到那一刻為止,兩邊之間沒有空檔。
 * 收完就不管:角落導覽卡也是 `role="dialog"`,但沒有焦點圈,一直繞就走不回頁面。
 * 沒走到頭、別人處理過、沒有浮層在收 → 不管。模組層的一支:重複掛瀏覽器只算一次。
 */
function wrapWhileFading(event: KeyboardEvent) {
  if (event.key !== 'Tab' || hasModifier(event) || event.defaultPrevented || !fading.size) return
  const from = (event.currentTarget as Document).activeElement as HTMLElement
  // 不在任何框裡 → 量自己裡面,最後一站不會是自己,照瀏覽器走
  const order = tabbableOrder(from.closest<HTMLElement>('[role$="dialog"]') ?? from)
  if (event.shiftKey) order.reverse()
  const to = order[0]
  if (order.pop() !== from) return
  event.preventDefault()
  to.focus()
  if (to instanceof HTMLInputElement) to.select() // 同按 Tab 進單行輸入框:整段反白;多行的不反白(接著打字會蓋掉整段)
}

/** 正在收起、握不住焦點的那一層:已設成 inert,或 Radix 浮層已進收起(兩者同一刻發生,誰的 observer 先跑不一定)。 */
const CLOSING_LAYER_SELECTOR = '[inert], :is([role="menu"], [role$="dialog"])[data-state="closed"]'

/** `pointAtContent` 寫過的值:分頁內容的 `id` 後來換了,認得出上一個是我們寫的 */
const pointedTo = new WeakMap<Element, string>()

/**
 * 產品自己給內容 `id` 時,Radix 寫在觸發鈕上的 `aria-controls` 還是它自己產的那個,指不到東西 → 換成內容真正的 `id`。
 * 讀屏靠它找到浮層,DS 也有好幾處照它找(並存對話框的捲動鎖、按住 Enter、收合列的焦點接力、`radixTriggerOf`)。
 * 同 Radix 自己的 Dialog(`@radix-ui/react-dialog` 1.3.6 `setContentId`);Popover 1.4.1、DropdownMenu 2.3.1 還沒有。
 * 只換 Radix 產的(`@radix-ui/react-id` 一律 `radix-` 開頭)與上次我們寫的。產品自己寫的不動,不能用「指不指得到」判:浮層裡的清單可能載入完才出現。
 * 關掉時 Radix 會拿掉、再打開時寫回它自己的:內容掛上、收起途中又打開都要叫,而且排在 `useExitStartFocusReturn` 的 ref 前面。
 */
export function pointAtContent(trigger: HTMLElement | null | undefined, content: HTMLElement) {
  const id = trigger?.getAttribute('aria-controls')
  if (!trigger || !id || !content.id || !(id.startsWith('radix-') || pointedTo.get(trigger) === id)) return
  trigger.setAttribute('aria-controls', content.id)
  pointedTo.set(trigger, content.id)
}

/** 浮層內容 → 打開那一刻的觸發鈕(`useExitStartFocusReturn` 掛上時記)。產品自己給觸發鈕寫了 `id` 時,選單的 `aria-labelledby` 指不到它,收起後 `aria-controls` 又已經拿掉。 */
const triggerAtOpen = new WeakMap<Element, HTMLElement>()

/**
 * 焦點困在 `stranded`(另一層正在收起的浮層)裡:那一層自己會不會把焦點還到跟 `surface`(這一層)無關的地方?會 → 由它還,這一層不搶。
 * 從那一層的開啟者往回找:在這一層裡、或就是這一層要還的那一顆 → 它是從這一層開出來的,這一層要接;在別的正在收起的浮層裡 → 從那一層接著找。
 * 找不到開啟者 → 看包著它的那一層(子選單住在父選單裡);都沒有(打開時焦點不在任何一顆上)→ 它沒有地方可還,也由這一層接。
 */
function returnsElsewhere(stranded: Element, surface: Element | null, target: HTMLElement): boolean {
  const seen = new Set<Element>()
  let layer: Element | null = stranded
  while (layer && layer !== surface && !seen.has(layer)) {
    seen.add(layer)
    const opener = openerOfLayer(layer)
    const place: Place | undefined = openerPlaces.get(opener!)
    if (opener && (opener === target || surface?.contains(opener) || place?.some(({ el }) => el === surface))) return false
    const known = opener && (opener.isConnected || place)
    layer = (known ? opener : layer.parentElement)?.closest(CLOSING_LAYER_SELECTOR) ?? null
    if (known && !layer) return true
  }
  return false
}

/** 這一層打開時的最後一下。關掉時還是同一下 = 之後沒有人按過,是程式關的,那一下不是關掉它的(頁面上的選單選了一項、程式打開說明,之後程式又把說明關掉)。 */
type UserInput = ReturnType<typeof getLastUserInput>
const inputAtOpen = new WeakMap<Element, UserInput>()

/** @internal 最近那一下按在這一層外面、焦點卻還在它裡面(同一下點擊,通知、導覽卡、提示先收掉、把焦點還了進來)→ 那一下不是把使用者帶走,收起時照「按在裡面」還。
 *  按下的那一刻就收的(右鍵、中鍵;Radix popover / dialog 1.3 以前連左鍵)不算:那一下還在派送,瀏覽器還沒把焦點移走,看起來一定還在裡面 */
export function keepsFocusOnPress(surface: Element | null, press: Event): boolean {
  if (press.eventPhase || !surface?.contains(surface.ownerDocument.activeElement)) return false
  inputAtOpen.set(surface, getLastUserInput())
  return true
}

/** 最近那一下按在它裡面:照按下那一刻的路徑,不問那一顆現在還在不在(選了就從清單移走的那一項,收起時已經拿掉) */
const pressedIn = (el: Element | null | undefined): boolean => getLastUserInput().path.some((at) => at.el === el)

/** 最近那一下(滑鼠或鍵盤)按在哪一層裡、而且那一層正在收起或已經拿掉;按在 `surface` 裡、或不在任何一層裡 → null。層已經不在畫面上時,從那一下的事件路徑認。 */
function closedLayerOfLastInput(surface: Element | null): Element | null {
  const last = getLastUserInput()
  if (inputAtOpen.get(surface!) === last) return null
  if (pressedIn(surface)) return null
  const layer = last.path.find(({ el }) => el.matches(OVERLAY_SELECTOR))?.el
  if (!layer || layer === surface) return null
  // 子選單跟著父選單收的那一刻,自己還寫著開著 → 看它的開啟者那一層
  const closing = !layer.isConnected || layer.matches(CLOSING_LAYER_SELECTOR) || openerOfLayer(layer)?.closest(CLOSING_LAYER_SELECTOR)
  return closing ? layer : null
}

/** 自己不還焦點的那一層(產品在 `onCloseAutoFocus` 擋掉、也沒送去別處) */
const declinedReturn = new WeakSet<Element>()
/** 讓給它還的那一層 → 它說不還時要補還的那一步 */
const yieldedTo = new WeakMap<Element, () => void>()

/** 一層的還焦點處理跑完之後記:擋掉了、焦點也還掉著 = 它不還 → 讓給它的那一層照舊還。 */
function noteDeclinedReturn(event: Event): void {
  const layer = layerOf(event)
  if (!event.defaultPrevented || !layer) return
  const active = layer.ownerDocument.activeElement
  if (active && active !== layer.ownerDocument.body && !active.closest(CLOSING_LAYER_SELECTOR)) return
  declinedReturn.add(layer)
  yieldedTo.get(layer)?.()
  yieldedTo.delete(layer)
}

/**
 * @internal 把這一層關掉的那一下,按在從別處開的另一層裡(頁面上的「更多」把旁邊開著的說明一起關掉),而那一層自己會還焦點 → 這一層不還。
 * 有觸發點的 Popover 走 Radix 的預設(直接還給觸發點),在那一步之前先問這一支;規則同 `returnFocusToOpener` 的 (a″)。
 * 那一層的產品擋掉了還焦點、也沒送去別處 → 照舊由這一層還(兩層誰先跑不一定,所以先後兩種都接)。
 */
export function yieldToOtherLayer(event: Event, target: HTMLElement): void {
  const surface = layerOf(event)
  const layer = event.defaultPrevented ? null : closedLayerOfLastInput(surface)
  if (!layer || declinedReturn.has(layer) || !returnsElsewhere(layer, surface, target)) return
  event.preventDefault()
  yieldedTo.set(layer, () => { if (target.isConnected) target.focus() })
}

/** 開著就整份被拿掉、沒有人要它關的那一層 */
const leftOpen = new WeakSet<Element>()
/** @internal 選單開著時,那一列被虛擬列表捲走:開啟者不見了,但不是被刪掉 → 只認登記過的接力,不猜落點(焦點跑去別列會把使用者正在捲的畫面拉走) */
export const noteLayerLeftOpen = (layer: Element): void => { leftOpen.add(layer) }

export interface ReturnFocusOptions {
  /** Radix 沒有觸發點可還(快捷鍵 / 普通按鈕 / 錨點 / 受控開啟):鍵盤收起也由這裡還。預設 false = Radix 有觸發點,只接手指標造成的收起。 */
  noTrigger?: boolean
  /** modal 浮層(Dialog / Sheet):指標按在外面(遮罩)收起也還。非 modal 時那一種不搶。只在 `noTrigger` 時有意義。 */
  modal?: boolean
  /** 開啟者已不在畫面上、或停用了時的退路(AppShell:主內容區);沒有 → 從它原來的位置找(`landingNear`)。 */
  fallback?: () => HTMLElement | null | undefined
}

/**
 * 掛在浮層的 `onCloseAutoFocus`(PopoverContent / DialogContent / SheetContent / DropdownMenuContent)。
 * `event.currentTarget` = 正在關的浮層;前面的 handler 已經 `preventDefault()`(例:Tab 收起、焦點已走到下一格)→ 不動。
 */
export function returnFocusToOpener(event: Event, opener: HTMLElement | null | undefined, { noTrigger, modal, fallback }: ReturnFocusOptions = {}): void {
  if (event.defaultPrevented) return
  const connected = (el: HTMLElement | null | undefined) => (el?.isConnected && el !== el.ownerDocument.body ? el : null)
  const surface = layerOf(event)
  // 接得住焦點才還給它。跟著被移除的那一項走了(列上 ⋯ 選單開的確認框「刪除」)→ 移除那一刻登記的接力落點(BL-064;上方 replaceRemovedOpener);
  // 沒登記、呼叫端也沒給退路 → 從它原來的位置找(上方 landingNear)。整頁一站都沒有 → 照舊交給它
  const live = connected(opener)
  const target = (canTakeFocus(live) ? live : null)
    ?? (opener ? connected(takeRemovedOpenerReplacement(opener, surface)) : null)
    ?? connected(fallback?.())
    ?? (opener && !leftOpen.has(surface!) ? landingNear(opener) : null)
    ?? live
  if (!target) return
  const doc = target.ownerDocument
  const active = doc.activeElement
  const last = getLastUserInput()
  const byPointer = last.kind === 'pointer'
  // (a″)(2026-12-11,BL-430)焦點困在**另一層正在收起的浮層**裡:那一層在收起那一刻被設成 inert(下方 useExitStartFocusReturn),
  //     焦點還停在它的某顆鈕上 —— 不是「被別的東西接走」,是困住了(inert 的節點握不住焦點,瀏覽器隨後把焦點丟到 body)。
  //     情境:疊在對話框上的確認框按「不儲存並關閉」,確認框擋掉自己的還焦點(要關的是整個對話框)、再把外層關掉;外層收起這一刻焦點還在確認框那顆鈕上。
  //     修前當成 (a) 不搶 → 外層沒還、焦點落 body(直接按外層 × 關就回觸發鈕)。照常還給這一層的開啟者;按在那一層裡收起的不算「按在外面」。
  //     兩層同一次 commit 一起收(名片裡的 ⋯ 選單按刪除,名片跟著關)時,外層的 observer 可能先跑,那一刻內層還沒被設成 inert、
  //     只有 `data-state="closed"` —— 一樣是困住(2026-12-22)。
  //     那一層是從別處開的(頁面上的 ⋯ 選單關掉旁邊開著的說明)→ 它自己會還給它的開啟者,這一層不搶(2026-12-24;修前焦點跑到說明的開啟者)。
  const closingAround = active && active !== doc.body && !surface?.contains(active) ? active.closest(CLOSING_LAYER_SELECTOR) : null
  const strandedIn = closingAround && !returnsElsewhere(closingAround, surface, target) ? closingAround : null
  // 打開之後沒有人再按過、由程式關的 → 沒有人按在外面。最後按的是打開它的那一顆也一樣:那一顆跟著被移除時,`target` 已經換成接力的落點(分頁靠這一條;樹與資料表拿掉一列時自己另外接,2026-12-28 實測)
  // 按在從這一層開出來、已經拿掉的那一層裡(裡面的 ⋯ 選單把這一層關掉,選單先卸載)→ 也不算按在外面;焦點這時在 body,上面那一條看不出來
  const pressedLayer = byPointer && surface ? closedLayerOfLastInput(surface) : null
  const pointerInside = byPointer && ([surface, opener, target, strandedIn].some(pressedIn)
    || inputAtOpen.get(surface!) === last
    || (pressedLayer && !returnsElsewhere(pressedLayer, surface, target)))
  // (a) 焦點已被別的東西接走 → 不搶(沒有觸發點時還要擋掉 Radix / FocusScope 的預設,它會把焦點拉去別處)。
  //     「接走」用本檔唯一的 isFocusLost 判(2026-12-04,b160 審查 N9 一併查到):握著焦點的節點先卸載、modal 的 FocusScope 把焦點停到
  //     **包著開啟者的外殼**(對話框外框)上,那是焦點掉了、不是被接走 —— 修前只認 body,Dialog 裡的可搜尋 Select 選定後
  //     (欄位內搜尋框隨收起卸載)焦點停在對話框外框、不回欄位;頁面上同一個 Select 掉到 body 就照常還(M37:「不在 body」是「沒掉」的代理)。
  // (a′)(2026-10-07)焦點本來就在開啟者**裡面**(Combobox 欄位內搜尋框:觸發欄位的零件,收起後仍在),而且是指標按在開啟者 / 浮層上收起的 →
  //     焦點已經「在開啟者上」,也擋掉 Radix 那一步 —— 否則它把焦點從搜尋框搬到開啟者外框(select-menu.spec.md「A11y 預設」Focus 段
  //     「收起後焦點回觸發點的長相」括號那一格)。修前這一格靠 Radix 把「按在觸發欄位」記成按在外面才碰巧守住;SelectMenu 不再這樣記之後
  //     (select-menu-keyboard.ts isPointerOnTrigger)由這裡明說。鍵盤收起不在這一條:照 Radix 還給開啟者本身。
  const lost = isFocusLost(active, target)
  if (active && !lost && !surface?.contains(active) && !strandedIn) {
    if (noTrigger || (pointerInside && target.contains(active))) event.preventDefault()
    return
  }
  // 焦點停在包著開啟者的外殼上(上面 (a) 第二段)時不交給 Radix 預設:外殼在浮層外面,停上去的那一下被 Radix 當成「互動過外面」,
  // 它的預設就不還焦點(Popover 非 modal 的 onInteractOutside)—— 修前鍵盤選定後焦點因此留在對話框外框。指標按在外面收起照舊不搶(下面那一行)。
  // 困在另一層收起中的浮層裡((a″))同樣不交給 Radix 預設:那一層的焦點鎖還掛著、Radix 1.3 起觸發點關閉後不再帶 aria-controls,預設那一步還不到。
  const parkedOnShell = lost && active !== doc.body && active?.isConnected
  if (!noTrigger && target === opener && !pointerInside && !parkedOnShell && !strandedIn) return // Radix 有觸發點:鍵盤收起 / 按在外面收起照 Radix 原樣(觸發點停用了 → Radix 還不成,由這裡還)
  event.preventDefault()
  if (byPointer && !pointerInside && !modal) return // 非 modal、按在外面收起:不搶
  giveBack(target)
}

/**
 * @internal 焦點進到一塊自己會消失、又不是從頁面上哪一顆開出來的東西裡(通知、右下角的導覽卡)→ 記下之後還給誰;從它自己裡面移動、或之前沒有焦點 → null。
 * 從選單 / 小面板裡進來時整條都記(連位置,之後不見了才找得到原來位置的下一站),**還的時候**才挑:那一層還開著 → 裡面那一顆,收了 → 它的觸發鈕。
 */
export function openerFrom(related: EventTarget | null, layer: Pick<Node, 'contains'>): (() => HTMLElement | null) | null {
  const from = cameFrom(related, layer)
  return from && !layer.contains(from) ? rememberOpener(from) : null
}

/** @internal 記下打開它的那一顆(住在選單、小面板裡的連外面每一層一起),回傳「現在還給誰」(`openerNow`) */
export function rememberOpener(from: HTMLElement | null): () => HTMLElement | null {
  const chain = openerChainOf(from)
  rememberPlaces(chain)
  return () => openerNow(chain)
}

/** @internal 通知清單用(`lib/toast-focus.ts`):同上,回傳「還回去」那一步(還法就是 `returnFocusToOpener`)。 */
export function returnerTo(related: EventTarget | null, list: Pick<Node, 'contains'>): (() => void) | null {
  const opener = openerFrom(related, list)
  return opener && (() => returnFocusToOpener(new Event('ds.toastLeave', { cancelable: true }), opener(), { noTrigger: true, modal: true }))
}

/** @internal 一層浮層還焦點的那一步,派在它的內容根上(不冒泡):收起那一刻(下方 `useExitStartFocusReturn`);沒有收起動畫時是 Radix 卸載那一次。派的那一處直接寫名字、由型別對著這份名單:另立常數會讓每個用到浮層的入口多約 17 位元組。 */
export const FOCUS_RETURN_EVENTS = ['ds.closeAutoFocusAtExitStart', 'focusScope.autoFocusOnUnmount'] as const

/**
 * 不是 Radix modal 的對話框:焦點什麼時候離開。只有對話框、側板、檢視器用,獨立一支 → 其他浮層不必帶著它。
 * 焦點在收起時留在裡面,動畫播完才離開(擷取階段:排在 Radix 拿掉內容之前)。一關就離開的話,焦點先掉到頁面本身,這時按 `Shift+Tab` 會從頁尾往回走,關完也回不到觸發鈕。
 * 減少動態時多留的那一格看不見,焦點留不在裡面,按 `Tab` 一樣會從頁尾算起 → 離開之後不等那一格,當場讓 Radix 拿掉內容。
 * 收起途中又打開 → 焦點放回裡面(`reopened`)。
 * 鍵盤關的也當場還焦點,不等 Radix 的計時器(排在它前面的 `Tab` 也會從頁尾算起);按在外面關的、焦點已經去了別處的照 Radix,不搶。
 */
export function leaveBeforeRemoval(node: HTMLElement, leave: () => void, returnNow: () => void, reopened: () => void) {
  node.addEventListener('animationend', (event) => { if (event.target === node && node.dataset.state === 'closed') leave() }, true)
  new MutationObserver(() => {
    if (node.dataset.state === 'open') reopened()
    const { animationName } = getComputedStyle(node)
    if (node.dataset.state !== 'closed' || animationName !== 'overlay-hold') return // tokens/motion/motion.css
    flushSync(() => { node.dispatchEvent(new AnimationEvent('animationend', { animationName })) })
    const doc = node.ownerDocument
    if (doc.activeElement === doc.body && getLastUserInput().kind === 'keyboard') returnNow()
  }).observe(node, { attributeFilter: ['data-state'] })
}

/**
 * @internal —— 只給 DS 的 PopoverContent 用,不是公開 API;不進 root barrel(lib/README「公開與否」)。
 *
 * **收起動畫不延後焦點歸還**(2026-10-21,r1b fields N1;待辦總帳 T11 的鍵盤面)。
 *
 * Radix 的「關閉後還焦點」掛在 FocusScope **卸載**的那一刻(`@radix-ui/react-focus-scope` 1.1.7 `dist/index.mjs` 卸載清理裡的 `setTimeout`):
 * 浮層有收起動畫時要等動畫播完才卸載(Popover 150ms,`tokens/motion/overlay-motion.ts`)。這段期間焦點還留在正在淡出的浮層裡 ——
 * Esc 收起後立刻按 Tab,Tab 在淡出的浮層裡走掉、動畫一結束又被拉回觸發點(看起來像 Tab 被吃掉);握著焦點的節點先卸載的
 * (可搜尋 Select 的欄位內搜尋框)焦點則掉到 body。T11(2026-10-13)讓 Popover 的收起動畫真的會播之後才出現(修前關閉當下整個卸載,沒有這段空窗)。
 *
 * 這支把「還焦點」搬到**關閉的那一刻**(內容的 `data-state` 變成 `closed`):同一串判斷 —— consumer 的 `onCloseAutoFocus`,
 * 沒被擋就走 Radix 自己的預設(`radixDefault`,由呼叫端照它包的 Radix 元件寫)—— 提早跑一次;淡出中的內容設 `inert`
 * (Tab、點擊都進不去);真正卸載時不再搬第二次(使用者在淡出期間已經把焦點帶走 → 不搶回,同本檔 (a))。
 * 收起動畫還沒播完又被打開(Radix Presence 沿用同一個節點,不會重跑開啟時的落點)→ 撤掉 `inert`、重跑開啟時的落點(`onOpenAutoFocus`)。
 * 要求減少動態時也走這條路:沒有收起動畫,但內容多留看不見的一格(`tokens/motion/motion.css` 的 overlay-exit-hold,BL-1473)。產品自己關掉收起動畫的,
 * 節點在這一步已經不在畫面上,照 Radix 原樣在卸載時還。
 *
 * 世界級對照(兩個相關的做法,不是同一段程式):React Aria 的浮層在收起動畫期間「focus is allowed to move outside」
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/Overlay.tsx#L38-L41、#L75),
 * FocusScope 卸載還焦點時「Only restore focus if we've lost focus to the body, the alternative is that focus has been purposefully moved elsewhere」
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/focus/FocusScope.tsx#L950-L952)。
 *
 * 消費者:`components/Popover/popover.tsx` PopoverContent(SelectMenu → Select / Combobox / PeoplePicker、DatePicker、TimePicker、
 * DataTable 篩選 / 欄位顯示面板、AgentPanel 歷史浮層、Coachmark 全部經它);2026-10-27 起 DialogContent / SheetContent 的 modal 路徑
 * (`modal: true`,下段;待辦總帳 R1b-FN1b);2026-12-11 起 DropdownMenuContent(ContextMenuContent 包它;
 * `components/DropdownMenu/dropdown-menu-keyboard.ts` useMenuContentKeyboard,BL-415:修前 Esc 後立刻按 Enter 執行了剛關掉的選單裡反白的那一項)。
 *
 * **modal 浮層多兩件事**(`modal: true`;Dialog / Sheet 這種 Radix modal):Radix modal 在內容**掛上**時對旁邊整頁做 `hideOthers(content)`
 * (`@radix-ui/react-dialog` 1.1.15 `dist/index.mjs` DialogContentModal 的 useEffect,`aria-hidden` 套件),**卸載**才撤 —— 收起動畫期間觸發點
 * 還被標著 `aria-hidden`,焦點提早還過去 = 還進一塊讀屏看不到的區域(這就是 2026-10-21 這支沒有直接套到 Dialog / Sheet 的原因)。
 * (1)掛上的那一刻(Radix 的 effect 還沒跑)先記下當時頁面上已經有 `aria-hidden` 的節點;收起那一刻把**這一次開啟才加上**的那些拿掉
 *     (帶 `data-aria-hidden` 記號、開啟前沒有、不在內容裡),開啟前就有的(外層另一個 modal 蓋的、元件自己本來就 aria-hidden 的)不碰;
 *     被重新打開時加回去。卸載時 `aria-hidden` 套件照它自己的計數撤 —— 已拿掉的屬性再拿一次什麼都不做,計數不受影響。
 *     React Aria 同一件事的做法:`ariaHideOutside` 綁在 `state.isOpen`,關閉那一刻就撤(`useModalOverlay`,
 *     https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/useModalOverlay.ts)。
 * (2)卸載那一刻焦點還掉著 → 照舊再還一次。兩種來路:關閉那一刻的歸還沒能落地(焦點還在正在收起的內容裡:開啟者被別的鎖蓋著,例如並存模式的
 *     宿主 inert);或還成了、動畫還在播時那一顆不見了(存完那一列移走)→ 到它原來位置的下一站,
 *     不擋 Radix 的預設(否則焦點會留在 body)。
 * 指標**不**提早放:遮罩在收起動畫期間還看得到、還蓋著頁面,這段時間點下去沒有反應 = 看得到的範圍等於會觸發的範圍
 * (React Aria 的 ModalOverlay 在收起期間同樣留著 underlay 擋點擊)。
 * 先設 `inert` 再搬焦點:Radix modal 的 FocusScope 鎖(`trapped`)在 passive effect 的清理裡才拿掉(`@radix-ui/react-focus-scope` 1.1.7
 * `dist/index.mjs` 的 focusout 監聽),React 把那一步排到同一個排程工作之後時,這支在 MutationObserver 裡跑的當下鎖還掛著,
 * 會把焦點拉回內容裡最後一個聚焦過的元素;內容先 inert,拉回去的那一下落空(`inert` 不會同步改 activeElement;2026-10-27 Chromium 合成鎖對照:
 * 不先 inert → 焦點被拉回,先 inert → 焦點留在開啟者)。
 */
export function useExitStartFocusReturn({ onCloseAutoFocus, onOpenAutoFocus, radixDefault = (event) => radixTriggerOf(layerOf(event))?.focus(), modal = false }: {
  /** 呼叫端組好的 onCloseAutoFocus(consumer 的那一支) */
  onCloseAutoFocus?: (event: Event) => void
  /** 收起動畫期間被重新打開時要重跑的開啟落點(呼叫端交給 Radix 的那一支) */
  onOpenAutoFocus?: (event: Event) => void
  /** consumer 沒擋時 Radix 自己會做的那一步(例:Popover 非 modal —— 沒互動過外面就還給觸發點);不傳 = 還給觸發鈕(Radix Dialog 的那一步) */
  radixDefault?: (event: Event) => void
  /** Radix modal(Dialog / Sheet):收起那一刻一併撤掉這次開啟加上的 `aria-hidden`、卸載時焦點還掉著就再還一次(見上方說明) */
  modal?: boolean
}): {
  /** 掛在內容節點上(與 forwarded ref 合併)。`late` = 不是 Radix modal 的對話框傳 `leaveBeforeRemoval`:卸載時才由呼叫端還,這裡另外記下觸發鈕排在哪,並管「沒走關閉、直接拿掉」 */
  ref: (node: HTMLElement | null, late?: false | typeof leaveBeforeRemoval) => void
  /** 交給 Radix 的 onCloseAutoFocus:已在關閉那一刻處理過 → 擋掉卸載時的第二次 */
  onCloseAutoFocus: (event: Event) => void
} {
  /** 收起那一刻已經還過的內容。跟著**那一份內容**記,不是整個浮層一個記號:淡出中又打開時,上一份「卸載時還焦點」的計時器(FocusScope 的 `setTimeout`)可能還沒跑,
   *  共用的話,新的一份很快又收起會被當成還過了 → 焦點留在淡出中的選項上,等它卸載才回去(2026-12-30)。弱引用:同下面的 `observed` */
  const [handled] = React.useState(() => new WeakSet<Element>())
  const latest = useLatest({ onCloseAutoFocus, onOpenAutoFocus, radixDefault, modal })
  /** 已經在看的節點。弱引用:叫用的元件收起後還掛著,拿著節點或觀察者的話,關掉的那一份收不回記憶體。觀察者由節點自己留著,節點沒了就一起沒了。 */
  const [observed] = React.useState(() => new WeakSet<HTMLElement>())
  const ref = React.useCallback((node: HTMLElement | null, late?: false | typeof leaveBeforeRemoval) => {
    // Radix 每次重繪都換一支合併後的 ref(React 對同一個節點先給 null 再給節點):同一個節點不重掛,否則關閉那一下的變化會落在兩支觀察者之間、沒人看到
    // 沒走關閉、整份直接從畫面拿掉(產品寫 `{ask && <Dialog open>}`):它排在被移除的那一列前面拆,輪到那一列時焦點已經掉到頁面、認不出是從那一列開出來的 → 趁還在浮層裡先記下(同 `useFocusLayer`)
    if (!node) return document.activeElement?.closest(OVERLAY_SELECTOR) && noteDetachingFocus(document.activeElement as HTMLElement)
    if (observed.has(node)) return
    observed.add(node)
    const doc = node.ownerDocument
    // 沒有人接走焦點(產品擋掉、或卸載時才還)→ 內容拿掉前先離開。跟著內容一起拿掉的話,React 不通知「焦點離開」:離開才檢查、才存的欄位不會跑(BL-1473)
    const leave = () => { if (node.contains(doc.activeElement)) (doc.activeElement as HTMLElement).blur() }
    // 事件只派給這個節點、只有這裡聽:與 Radix 的 autoFocusOnUnmount 同形狀(cancelable、currentTarget = 內容),判斷式不用分兩套
    const run = (name: string, handle: (event: Event) => void) => {
      const event = new CustomEvent(name, { cancelable: true })
      node.addEventListener(name, handle, { once: true })
      node.dispatchEvent(event)
    }
    const returnNow = () => {
      handled.add(node)
      run('ds.closeAutoFocusAtExitStart' satisfies (typeof FOCUS_RETURN_EVENTS)[number], (event) => {
        latest.current.onCloseAutoFocus?.(event)
        noteDeclinedReturn(event)
        if (!event.defaultPrevented) latest.current.radixDefault(event)
      })
    }
    const blocked = () => { const self = listedLayer(node); return !!self && isBlocked(self) }
    // 收起那一刻最後的輸入
    let closedBy: UserInput | undefined
    new MutationObserver(() => { if (node.dataset.state === 'closed') closedBy = getLastUserInput() }).observe(node, { attributeFilter: ['data-state'] })
    // 收起途中又打開:內容沒有重掛,Radix 不會再派一次打開 → 焦點由這裡放進來
    const reopened = () => {
      const chain = layerOpeners.get(node)
      inputAtOpen.set(node, getLastUserInput())
      // 上面還疊著一個一起重開的 → 焦點歸它;先進來的話,它會當成焦點跑到外面、自己關掉
      if (!blocked()) run('ds.openAutoFocusDuringExit', (event) => {
        latest.current.onOpenAutoFocus?.(event)
        if (!event.defaultPrevented) node.focus({ preventScroll: true })
      })
      // 收到一半沒有人再按過 = 程式自己又打開(疊著的幾層一起重開),焦點這時已經退到頁面或常駐區 → 開啟者還是原本那一顆,不重記
      if (chain && closedBy === getLastUserInput()) layerOpeners.set(node, chain)
    }
    // 右鍵選單的錨點只有 `aria-labelledby` 找得到,而且比它開在上面的那一項先拆掉
    const trigger = radixTriggerOf(node) ?? triggerByLabel(node)
    if (trigger) triggerAtOpen.set(node, trigger)
    // 開啟者可能跟著這一層一起不見(列上的「⋯」、右鍵選單刪掉自己那一列):趁還在,記下它排在哪(landingNear)
    rememberPlace(openerOfLayer(node))
    if (late) return late(node, leave, returnNow, reopened)
    doc.addEventListener('keydown', wrapWhileFading)
    // modal:掛上的這一刻 Radix 的 hideOthers 還沒跑(它在 passive effect 裡)→ 記下開啟前就帶 aria-hidden 的節點(見上方說明 (1))
    const hiddenBefore = latest.current.modal && new Set<Element>(doc.querySelectorAll('[aria-hidden]'))
    let revealed: Element[] = []
    new MutationObserver(() => {
      const closed = node.dataset.state === 'closed'
      fading[closed ? 'add' : 'delete'](node)
      if (closed && !handled.has(node) && node.isConnected) {
        // 先 inert 再搬焦點(見上方說明:modal 的焦點鎖可能還掛著);inert 不會同步改 activeElement,下面的判斷照舊看得到焦點在內容裡
        node.inert = true
        // 上面還疊著一個擋住整頁的 → 頁面照舊藏著,由它收的時候再放出來
        if (hiddenBefore && !blocked()) {
          revealed = [...doc.querySelectorAll('[data-aria-hidden][aria-hidden="true"]')]
            .filter((el) => !hiddenBefore.has(el) && !node.contains(el))
          for (const el of revealed) el.removeAttribute('aria-hidden')
        }
        returnNow()
        leave()
      } else if (!closed && handled.delete(node)) {
        declinedReturn.delete(node)
        yieldedTo.delete(node)
        node.inert = false
        for (const el of revealed) if (el.isConnected && el.hasAttribute('data-aria-hidden')) el.setAttribute('aria-hidden', 'true')
        revealed = []
        reopened()
      }
    }).observe(node, { attributeFilter: ['data-state'] })
  }, [handled, latest, observed])
  const handleCloseAutoFocus = React.useCallback((event: Event) => {
    // 還開著、還看得到 = 不是關閉:外包 `Suspense` 的內容重新載入後放回來,FocusScope 重掛時會補派上一份的卸載。照做會把焦點推出去,小面板就自己關掉。
    // (`<Activity>` 藏起來時也還是 open,但看不到:照舊還焦點)
    const at = layerOf(event) as HTMLElement | null
    fading.delete(at!)
    if (at?.dataset.state === 'open' && at.checkVisibility?.()) return event.preventDefault()
    if (at && handled.delete(at)) {
      const active = at.ownerDocument.activeElement
      // modal:焦點還掉著(在內容裡或掉到 body)、沒被使用者帶到別處 → 照原路再還一次(見上方說明 (2));其餘擋掉第二次
      if (!(latest.current.modal && (isFocusLost(active!, null) || at.contains(active!)))) return event.preventDefault()
    }
    latest.current.onCloseAutoFocus?.(event)
    noteDeclinedReturn(event)
  }, [handled, latest])
  return { ref, onCloseAutoFocus: handleCloseAutoFocus }
}

/**
 * 還在快捲就用指標打開的:才剛打開,錨點就被捲到看不到 = 還沒給人看過 → `close`,不留一份看不到、焦點卻在裡面的(BL-1629;規則住 `components/DropdownMenu/dropdown-menu.spec.md`「邊界案例」)。
 * 鍵盤打開的、由程式打開的、看過一陣子才捲走的照舊只是藏起來。數影格不數毫秒:瀏覽器先把畫面捲走、主執行緒慢一兩格才知道,頁面卡住時更久。
 * 看的是 `box` = 錨點;按了之後原地換成它的(表格的格子點下去才換成欄位,按到的字已經不在)= 還在的最近一層,就是那一格。
 * 導覽卡不會一捲就收:開導覽的那顆鈕還在 → 它不包著導覽的對象;按了就不見 → 還在的最近一層是外面那一大塊,不會整塊捲走。
 * 沒有寬度 = 只是先不畫(`Suspense` 重新載入),等一下會放回來,不算捲走。`close` 回 false = 這一格還不收(選單要等真的捲過),下一格再看。
 */
export function closeIfSweptAway(anchor: Element | null, close: () => unknown): void {
  const { kind, path } = getLastUserInput(), pressed = path.find(({ el }) => el.isConnected)?.el
  const box = anchor?.contains(pressed!) ? anchor : pressed
  let fresh = kind === 'pointer' && box?.contains(anchor) ? STILL_FRAMES : 0
  const age = () => {
    if (!fresh--) return
    if (!isOutOfSight(box!) || !(box as HTMLElement).offsetWidth || close() === false) requestAnimationFrame(age)
  }
  age()
}
