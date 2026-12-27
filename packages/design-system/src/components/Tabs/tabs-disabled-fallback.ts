/**
 * @internal — 目前的分頁被停用時換到可用的那一頁(tabs.spec.md「目前的分頁被停用時」)。
 *
 * 三件事:
 *   1. 一開始就停用(`initialTabValue`):`defaultValue` 指到停用的分頁時,第一次畫就用第一個可用的,停用那一頁的內容不掛載。
 *      從 Tabs 的 children(含傳進其他元件的插槽,例:標頭的 tabsSlot)找分頁;分頁包在產品自己的元件裡時看不到,由第 2 件接手。
 *   2. 之後才停用(`useTabsDisabledFallback`):每個分頁畫出來時登記自己的值、元素與停不停用。目前的那一頁停用、還有可用的
 *      → 在瀏覽器畫出來之前換過去(layout effect),看不到停用的那一刻。
 *   3. 產品控制(傳 `value`):不替產品換,只在開發模式提醒。
 * 另外管一件:選中的那一顆被刪掉、焦點在另一顆上 → 選它(tabs.spec.md「A11y 預設」;產品控制也通知,換不換由產品)。本來就沒有選中的不管。
 *   DS 自己判:Radix 分頁從 1.2.6 到 1.2.8 拿掉了一聚焦就切換(只剩方向鍵、Home、End 走過去才切),靠它的話刪完內容空白(BL-1450)。
 */
import * as React from 'react'
import { dsDevSubjectOf, dsDevWarn } from '@/design-system/lib/dev-warnings'
import { pointAtContent, restingFocusOf } from '@/design-system/lib/overlay-focus-return'

interface RegisteredTab {
  el: HTMLElement
  disabled: boolean
  /** 變成停用之前焦點在這個分頁上。瀏覽器一停用就拿掉焦點,換頁時再看已經是 body → 要在畫之前記下來 */
  hadFocus: boolean
}

export interface TabsRegistry {
  /** 分頁登記自己;回傳的函式撤掉登記 */
  register: (value: string, tab: RegisteredTab) => () => void
  /** 內容登記自己:帶產品自己的 `id` 時,分頁的 `aria-controls` 換成那一個(tabs.spec.md「Trigger ↔ panel IDREF 鐵律」) */
  registerPanel: (value: string, panel: HTMLElement) => void
  /** 焦點到了 `value` 這一顆:選中的是別顆(而且還在)→ true;選中的剛被刪掉 → 重看要不要選它 */
  focused: (value: string) => boolean | undefined
  /** 畫面要換到 `value` 了(TabsBeforeSwap) */
  swap: (value: string) => void
  /** Radix 要換頁 */
  pick: (value: string) => void
}

export const TabsRegistryContext = React.createContext<TabsRegistry | null>(null)

/**
 * 換頁真的要換上畫面、畫面還沒動之前說一聲。重畫當下說太早:用 `startTransition` 換時那一遍可能還沒換上,這時按的還是舊的那一頁。
 * effect 裡說太晚:分頁撤掉登記、停用的分頁丟掉焦點都在它之前。React 只有 class 有這個時機。
 */
export class TabsBeforeSwap extends React.Component<{ value: string; swap: (value: string) => void }> {
  getSnapshotBeforeUpdate() {
    this.props.swap(this.props.value)
    return null
  }
  componentDidUpdate() {} // React 規定要跟 getSnapshotBeforeUpdate 成對
  render() {
    return null
  }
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
  /** 已經從哪一頁換走(DS 換的、或 Radix 換的);React 嚴格模式會把 effect 跑兩次、產品也可能慢一拍才改 `value`,不記就通知兩次。焦點換一顆就重算 */
  const leftValue = React.useRef<string | null>(null)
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
        if (tabs.current.get(tabValue) === tab) tabs.current.delete(tabValue)
        if (tabValue === valueRef.current) recheck(tabValue)
      }
    },
    focused: (tabValue) => {
      leftValue.current = null
      if (tabs.current.has(valueRef.current)) return tabValue !== valueRef.current
      recheck(undefined)
    },
    swap: (next) => {
      if (valueRef.current === next) return
      const leaving = tabs.current.get(valueRef.current)
      heldFocus.current = leaving !== undefined && holdsFocus(leaving)
      valueRef.current = next
    },
    pick: (tabValue) => {
      leftValue.current = valueRef.current
      select(tabValue)
    },
  }), [select])

  React.useLayoutEffect(() => {
    if (shownValue.current !== value) {
      const left = tabs.current.get(shownValue.current)
      shownValue.current = value
      leftValue.current = null
      // 離開的那一頁是停用的、焦點原本在那裡 → 交給換到的分頁(一般切頁時離開的那一頁沒停用,不動焦點)
      // 內容與它打開的浮層在這次更新的下一輪才卸載(Radix Presence),浮層還在時會把焦點搶回去 → 等卸載完再接,仍在瀏覽器畫出來之前
      if (left?.disabled && heldFocus.current) {
        queueMicrotask(() => {
          if (valueRef.current === value && focusIsLost(left)) tabs.current.get(value)?.el.focus()
        })
      }
      heldFocus.current = false
    }
    const current = tabs.current.get(value)
    if (leftValue.current === value || (current ? controlled || !current.disabled : manual || gone[0] !== value)) return
    const next = [...tabs.current].filter(([, tab]) => !tab.disabled && (current || tab.el.matches(':focus'))).sort(inDocumentOrder)[0]
    if (!next) return
    leftValue.current = value
    select(next[0])
  }, [gone, value, controlled, manual, select])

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
