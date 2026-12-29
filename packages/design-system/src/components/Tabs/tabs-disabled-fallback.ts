/**
 * @internal — 目前的分頁被停用時換到可用的那一頁(tabs.spec.md「目前的分頁被停用時」)。
 *
 * 三件事:
 *   1. 一開始就停用(`initialTabValue`):`defaultValue` 指到停用的分頁時,第一次畫就用第一個可用的,停用那一頁的內容不掛載。
 *      從 Tabs 的 children(含傳進其他元件的插槽,例:標頭的 tabsSlot)找分頁;分頁包在產品自己的元件裡時看不到,由第 2 件接手。
 *   2. 之後才停用(`useTabsDisabledFallback`):每個分頁畫出來時登記自己的值、元素與停不停用。目前的那一頁停用、還有可用的
 *      → 在瀏覽器畫出來之前換過去(layout effect),看不到停用的那一刻。
 *   3. 產品控制(傳 `value`):不替產品換,只在開發模式提醒。
 * 另外管刪掉分頁:① 焦點接到隔壁(`relayRemoved`)。② 選中的那一顆被刪掉、產品沒有同時改選別的 → 選隔壁(隔壁也不在了就第一顆),不管焦點在哪(tabs.spec.md「刪掉分頁」;產品控制也通知,換不換由產品)。
 *   當時一顆都不剩(清空、之後再填回來)→ 不選;之後焦點走到哪一顆就選哪一顆。本來就沒有選中的、選中的還沒載入的都不管。
 *   DS 自己判:Radix 分頁從 1.2.6 到 1.2.8 拿掉了一聚焦就切換(只剩方向鍵、Home、End 走過去才切),靠它的話刪完內容空白(BL-1450)。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { dsDevSubjectOf, dsDevWarn } from '@/design-system/lib/dev-warnings'
import { orderBeforeRemoval, removalRelayTarget, renewedRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { giveBack, isFocusLost, noteDetachingFocus, pointAtContent, replaceRemovedOpener, restingFocusOf } from '@/design-system/lib/overlay-focus-return'

interface RegisteredTab {
  el: HTMLElement
  /** 包著動作鈕(`inlineAction`)的那一塊;畫在分頁列外面,用 DOM 找不到它屬於誰 */
  action: { readonly current: HTMLElement | null }
  disabled: boolean
  /** 變成停用之前焦點在這個分頁上。瀏覽器一停用就拿掉焦點,換頁時再看已經是 body → 要在畫之前記下來 */
  hadFocus: boolean
}

export interface TabsRegistry {
  /** 分頁登記自己;回傳的函式撤掉登記 */
  register: (value: string, tab: RegisteredTab) => () => void
  /** 內容登記自己:帶產品自己的 `id` 時,分頁的 `aria-controls` 換成那一個(tabs.spec.md「Trigger ↔ panel IDREF 鐵律」) */
  registerPanel: (value: string, panel: HTMLElement) => void
  /** 焦點到了 `value` 這一顆:回傳選中的是不是別顆;選中的已經被刪掉、也還沒選到別顆 → 另外重看要不要選它 */
  focused: (value: string) => boolean
  /** 畫面要換到 `value` 了(TabsBeforeSwap) */
  swap: (value: string) => void
  /** 換頁(Radix 要換,或 DS 自己換),順便記下從哪一頁換走 */
  pick: (value: string) => void
}

export const TabsRegistryContext = React.createContext<TabsRegistry | null>(null)

/**
 * 換頁真的要換上畫面時說一聲,要放在整排分頁的**前面**:React 換上畫面時照順序走,它的 insertion effect 先跑,
 * 分頁撤掉登記、停用的分頁丟掉焦點都在後面。放在 Tabs 自己身上就太晚(子元件先跑);重畫當下說又太早:用 `startTransition` 換時那一遍可能還沒換上。
 * 整塊藏著(React `Activity`)時照樣會跑;class 的 `getSnapshotBeforeUpdate` 不會,再出現時會拿舊的那一頁判焦點。
 */
export function TabsBeforeSwap({ value, swap }: { value: string; swap: (value: string) => void }) {
  React.useInsertionEffect(() => { swap(value) }, [swap, value])
  return null
}

/** 產品自己會在 effect 裡換頁時,等它換完再看要不要提醒 */
const CONTROLLED_WARNING_DELAY_MS = 100

interface TabElementTypes {
  trigger: unknown
  /** 不往裡面找的元件:另一組 Tabs 與分頁內容(裡面的分頁不屬於這一組) */
  skip: readonly unknown[]
}

/** 依畫面順序收集 `node` 裡的分頁;傳進元件的插槽(任何一個 prop 放的元素)也找 */
function collectTabs(node: unknown, types: TabElementTypes, found: { value: string; disabled: boolean }[]): void {
  if (Array.isArray(node)) {
    node.forEach((child) => collectTabs(child, types, found))
    return
  }
  if (!React.isValidElement<Record<string, unknown>>(node) || types.skip.includes(node.type)) return
  if (node.type === types.trigger) {
    found.push({ value: String(node.props.value), disabled: Boolean(node.props.disabled) })
    return
  }
  Object.values(node.props).forEach((prop) => collectTabs(prop, types, found))
}

/** 第一次畫要選哪一頁:預設頁停用、還有可用的 → 第一個可用的;其餘照 `defaultValue` */
export function initialTabValue(defaultValue: string, children: React.ReactNode, types: TabElementTypes): string {
  if (defaultValue === '') return defaultValue
  const tabs: { value: string; disabled: boolean }[] = []
  collectTabs(children, types, tabs)
  if (!tabs.find((tab) => tab.value === defaultValue)?.disabled) return defaultValue
  return tabs.find((tab) => !tab.disabled)?.value ?? defaultValue
}

const inDocumentOrder = ([, a]: [string, RegisteredTab], [, b]: [string, RegisteredTab]) =>
  a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1

const panelOf = (tab: RegisteredTab) => tab.el.ownerDocument.getElementById(tab.el.getAttribute('aria-controls') ?? '')

/** 焦點在這個分頁上、在它的內容裡、或在內容打開的浮層裡 */
function holdsFocus(tab: RegisteredTab): boolean {
  const doc = tab.el.ownerDocument
  const focused = doc.activeElement
  if (focused === null || focused === doc.body) return tab.hadFocus
  if (focused === tab.el) return true
  const panel = panelOf(tab)
  return panel !== null && restingFocusOf(focused, panel) !== null
}

/**
 * 握著焦點的東西已經不在了(停用、卸載,或整塊內容藏起來),焦點沒有地方待。
 * 停在包著這排分頁的祖先上也算:頁面是 body;對話框、側板的焦點圈會把它接到浮層本身。
 */
function focusIsLost(from: RegisteredTab): boolean {
  const focused = from.el.ownerDocument.activeElement
  return focused === null || focused.contains(from.el) || Boolean(panelOf(from)?.contains(focused))
}

/** 這個元素在分頁、或它的動作鈕上 */
const holds = ({ el, action }: RegisteredTab, it: Node | null) => el.contains(it) || !!action.current?.contains(it)

/**
 * 分頁被拿掉的那一刻(還在畫面上)焦點在它、它的動作鈕、它的內容、或從它們開的浮層裡 → 拿掉之後接到隔壁(keyboard-model-canonical.md「鍵盤移除接力」)。
 * 在這裡接,產品晚一點才拿掉(等伺服器回應、確認框先關)也接得到。選中的換到哪一顆不看焦點,由 `useTabsDisabledFallback` 選。
 */
function relayRemoved(tab: RegisteredTab): void {
  const { el } = tab, list = el.closest('[role="tablist"]')
  if (!list) return
  const read = () => [...list.querySelectorAll<HTMLElement>('[role="tab"]')], order = orderBeforeRemoval(list, el, read)
  const held = restingFocusOf(document.activeElement, { contains: (it) => holds(tab, it) || !!panelOf(tab)?.contains(it) })
  if (!held) return
  const all = order(), at = all.indexOf(el)
  const next = () => removalRelayTarget(all, at, null) ?? renewedRelayTarget(read(), at)
  // 選單、對話框還開著 → 由它關閉那一步接
  if (held.layers[0]) return replaceRemovedOpener([held.element, ...held.layers], next, 'builtin')
  noteDetachingFocus(held.element)
  queueMicrotask(() => {
    const to = !el.isConnected && isFocusLost(document.activeElement, list) && next()
    if (to) giveBack(to)
  })
}

export function useTabsDisabledFallback({ value, controlled, manual, select }: {
  value: string
  controlled: boolean
  /** 手動切換(`activationMode="manual"`):聚焦不選 */
  manual: boolean
  select: (value: string) => void
}): TabsRegistry {
  const tabs = React.useRef(new Map<string, RegisteredTab>())
  const panels = React.useRef(new Map<string, HTMLElement>())
  /** 畫面上是哪一頁;由 TabsBeforeSwap 在換上畫面前一刻寫 */
  const valueRef = React.useRef(value)
  /** 換頁前一刻焦點在不在要離開的那一頁;換完內容已經卸載,看不到了 */
  const heldFocus = React.useRef(false)
  const shownValue = React.useRef(value)
  /** 已經從哪一頁換走(DS 換的、或 Radix 換的);React 嚴格模式會把 effect 跑兩次、產品也可能慢一拍才改 `value`,不記就通知兩次。焦點到了不是 `pickedValue` 的那一顆就重算 */
  const leftValue = React.useRef<string | null>(null)
  const pickedValue = React.useRef<string | null>(null)
  /** 選中的那一顆被拿掉的當下:它自己,與接替的順序(後面的由近到遠,再來前面的由近到遠);看過一次就清掉,之後才填回來的不算 */
  const removed = React.useRef<{ el: HTMLElement; heirs: string[] } | null>(null)
  const warned = React.useRef(false)
  // 只有目前那一頁停用、或已經不在時才加一,平常分頁登記不會讓 Tabs 多畫一次
  // `gone[0]` = 選中著被刪掉的那一頁;不帶值 = 照舊那一頁,只重看一次(每次都是新陣列,effect 才會再跑)
  const [gone, recheck] = React.useReducer((last: unknown[], value: string | undefined) => [value ?? last[0]], [])

  const registry = React.useMemo<TabsRegistry>(() => ({
    registerPanel: (tabValue, panel) => {
      panels.current.set(tabValue, panel)
      pointAtContent(tabs.current.get(tabValue)?.el, panel)
    },
    register: (tabValue, tab) => {
      tabs.current.set(tabValue, tab)
      const panel = panels.current.get(tabValue)
      if (panel) pointAtContent(tab.el, panel)
      if (tabs.current.get(valueRef.current)?.disabled) recheck(undefined)
      return () => {
        if (tabValue === valueRef.current) {
          const order = [...tabs.current].sort(inDocumentOrder).map(([other]) => other), at = order.indexOf(tabValue)
          removed.current = { el: tab.el, heirs: [...order.slice(at + 1), ...order.slice(0, at).reverse()] }
          recheck(tabValue)
        }
        if (tabs.current.get(tabValue) === tab) tabs.current.delete(tabValue)
        relayRemoved(tab)
      }
    },
    focused: (tabValue) => {
      if (tabValue !== pickedValue.current) {
        leftValue.current = null
        if (!tabs.current.has(valueRef.current)) recheck(undefined)
      }
      return tabValue !== valueRef.current
    },
    swap: (next) => {
      if (valueRef.current === next) return
      const leaving = tabs.current.get(valueRef.current)
      heldFocus.current = leaving !== undefined && holdsFocus(leaving)
      valueRef.current = next
    },
    pick: (tabValue) => {
      leftValue.current = valueRef.current
      pickedValue.current = tabValue
      select(tabValue)
    },
  }), [select])

  useLayoutEffect(() => {
    if (shownValue.current !== value) {
      const left = tabs.current.get(shownValue.current)
      shownValue.current = value
      leftValue.current = pickedValue.current = null
      // 離開的那一頁是停用的、焦點原本在那裡 → 交給換到的分頁(一般切頁時離開的那一頁沒停用,不動焦點)
      // 內容與它打開的浮層在這次更新的下一輪才卸載(Radix Presence),浮層還在時會把焦點搶回去 → 等卸載完再接,仍在瀏覽器畫出來之前
      if (left?.disabled && heldFocus.current) {
        queueMicrotask(() => {
          if (valueRef.current === value && focusIsLost(left)) tabs.current.get(value)?.el.focus()
        })
      }
      heldFocus.current = false
    }
    const current = tabs.current.get(value), left = removed.current
    removed.current = null
    if (leftValue.current === value || (current ? controlled || !current.disabled : !left && gone[0] !== value)) return
    const usable = [...tabs.current].filter(([, tab]) => !tab.disabled).sort(inDocumentOrder)
    const next = current ? usable[0]?.[0]
      // 還在畫面上 = 只是暫時藏著、或換了 `value`,不是被刪掉
      : left && !left.el.isConnected ? left.heirs.find((heir) => usable.some(([other]) => other === heir)) ?? usable[0]?.[0]
        : manual ? undefined : usable.find(([, tab]) => holds(tab, document.activeElement))?.[0]
    if (next !== undefined) registry.pick(next)
    // 不放相依:拿掉的那一次更新當下就選。等到下一次重畫,產品在自己的 effect 裡改選的會被這裡蓋掉(React 18)
  })

  React.useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      if (!controlled || warned.current) return
      const timer = window.setTimeout(() => {
        const current = tabs.current.get(value)
        if (!current?.disabled || ![...tabs.current.values()].some((tab) => !tab.disabled)) return
        warned.current = true
        dsDevWarn(
          'tabs/controlled-value-disabled',
          `[Tabs] value="${value}" 指到停用的分頁,還有別的分頁可以用。傳了 value 就由產品決定換到哪一頁,DS 不會自動換;請在停用它的同時改 value。換頁會卸載原本那一頁的內容,還沒存的先存或先問。`, // i18n-dev-only: 開發提醒全文,只進 console.warn
          { subject: dsDevSubjectOf(current.el.closest('[role="tablist"]')) },
        )
      }, CONTROLLED_WARNING_DELAY_MS)
      return () => window.clearTimeout(timer)
    }
  }, [gone, value, controlled])

  return registry
}
