/**
 * @internal — 工具列宿主的鍵盤(整條一站 + ← →;2026-12-19 BL-633)。宿主 = `patterns/action-bar/toolbar.tsx` Toolbar、
 * `components/Calendar/calendar.tsx` 工具列(BulkActionBar 的根就是 Toolbar);單選分段
 * `components/SegmentedControl/segmented-control.tsx` 讀 `ToolbarRadiosContext`。
 *
 * ── 規則住所 ─────────────────────────────────────────────────────────────────
 * `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」。按鍵判定 `resolveToolbarKey`、落點
 * `pickRovingTabStop`、執行器 `applyRovingAction` 與工具列的 DOM 小工具只有一份,在 `lib/roving-list-keyboard.ts`;本檔只放用到 React 的兩樣。
 *
 * ── 為什麼不跟判定放同一個檔 ─────────────────────────────────────────────────
 * Dialog 等元件只為了 `isTextEntryElement` / `pickRovingTabStop` import `lib/roving-list-keyboard.ts`;這兩樣原本寫在那裡時,
 * 那個檔的 React import 與頂層一次 createContext 跟著進它們的打包(0.1.0-beta.168 size-limit「Dialog(modal overlay)」超出上限)。
 */

import * as React from 'react'
import {
  TOOLBAR_MIN_CONTROLS,
  TOOLBAR_RADIOS_SELECTOR,
  applyRovingAction,
  compositeTabbablesBesides,
  isTextEntryElement,
  listToolbarControls,
  nestedCompositeOf,
  pickRovingTabStop,
  resolveToolbarKey,
  setRovingTabIndex,
  usesArrowsForValue,
} from '@/design-system/lib/roving-list-keyboard'

/**
 * 工具列宿主此刻是工具列(`role="toolbar"`)時給 true(Toolbar、Calendar 工具列;keyboard-model-canonical.md「工具列:整條一站 + ← →」)。
 * 裡面的單選分段(SegmentedControl)收到 true:關掉自己的 roving(`rovingFocus={false}`)、外框標 `data-toolbar-radios`,每一項改當工具列的控件 ——
 * 停點與 ← → / Home / End 歸工具列、↑ ↓ 在同一組裡繞(`resolveToolbarKey` 的 radioIndex)。照 W3C APG Toolbar 範例:「because Left Arrow and
 * Right Arrow are needed by the parent toolbar, they are not captured by the radio group.」(https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/)。
 * 控件不夠變成 `role="group"` 時給 false,分段照它自己的鍵盤(每組一站、← → 在組裡)。
 */
export const ToolbarRadiosContext = React.createContext(false)

/** 焦點在哪一顆控件上:取**最裡面**的那一顆 —— 有值的下拉與日期,外框自己是一顆,裡面的「移除」「清除」又各是一顆;取外框的話,從裡面那顆按 → 永遠回到它自己 */
const controlAt = (controls: HTMLElement[], target: HTMLElement): HTMLElement | undefined => controls.filter((el) => el.contains(target)).pop()

/**
 * 工具列的鍵盤(keyboard-model-canonical.md「工具列:整條一站 + ← →」)。宿主把回傳的 ref、role 與兩個處理程式接在工具列根元素上(捕獲階段)。
 *   - 走得到的控件 ≥ `TOOLBAR_MIN_CONTROLS`、而且裡面沒有自己要用 ← → 填值的控件(`usesArrowsForValue`:文字輸入、滑桿)才是工具列(`role` 回 `toolbar`);否則回 `group`,本函式不動任何 tabindex(改過的還原)、不接鍵。
 *   - 整條只有一顆 `tabindex=0`:上次停過的那一顆 → 第一顆可以走到的(`pickRovingTabStop`;W3C APG Toolbar「If the toolbar has previously
 *     contained focus, focus is optionally set on the control that last had focus.」https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/);
 *     其他控件 -1。收合把某一顆藏起來、項目增減時重排(MutationObserver)。
 *   - 按鍵判定 = `resolveToolbarKey`,執行 = `applyRovingAction`(`lib/roving-list-keyboard.ts` 唯一一份)。
 *   - React 的事件會穿過 portal 往上冒:選單開著時在選單裡按的鍵也會到這裡 —— 只處理 DOM 上真的在工具列裡的目標。
 */
export function useToolbarKeyboard<T extends HTMLElement>(): {
  /** 接在工具列根元素上(callback ref;根元素換了、或先不畫後才畫出來,都會重接) */
  ref: (el: T | null) => void
  /** 根元素的 role:控件夠多、也沒有輸入框或滑桿 = `toolbar`,否則 = `group` */
  role: 'toolbar' | 'group'
  onKeyDownCapture: (event: React.KeyboardEvent) => void
  onFocusCapture: (event: React.FocusEvent) => void
} {
  const rootRef = React.useRef<T | null>(null)
  const observerRef = React.useRef<MutationObserver | null>(null)
  const remembered = React.useRef<HTMLElement | null>(null)
  /** 本函式改過 tabindex 的控件 → 改之前的值(null = 原本沒有);變回 group 時照這張還原 */
  const original = React.useRef(new Map<HTMLElement, string | null>())
  const [role, setRole] = React.useState<'toolbar' | 'group'>('toolbar')
  const roleRef = React.useRef(role)
  const sync = React.useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const controls = listToolbarControls(root)
    const next = controls.length >= TOOLBAR_MIN_CONTROLS && !controls.some(usesArrowsForValue) ? 'toolbar' : 'group'
    roleRef.current = next
    setRole(next)
    for (const el of original.current.keys()) if (!el.isConnected) original.current.delete(el)
    if (next === 'group') {
      for (const [el, value] of original.current) {
        if (value === null) el.removeAttribute('tabindex')
        else if (el.getAttribute('tabindex') !== value) el.setAttribute('tabindex', value)
      }
      original.current.clear()
      return
    }
    const stop = pickRovingTabStop(controls, { remembered: remembered.current })
    for (const el of controls) {
      if (!original.current.has(el)) original.current.set(el, el.getAttribute('tabindex'))
      setRovingTabIndex(el, el === stop ? 0 : -1)
      // 巢狀組合元件(整個算一顆):不是停點 → 它裡面在 Tab 路上的也拿出來(整條只有一站);是停點 → 還給它自己管(還原本函式改過的)
      const nested = nestedCompositeOf(root, el)
      if (!nested) continue
      if (el === stop) {
        for (const [inner, value] of original.current) {
          if (inner === el || !nested.contains(inner)) continue
          if (value === null) inner.removeAttribute('tabindex')
          else if (inner.getAttribute('tabindex') !== value) inner.setAttribute('tabindex', value)
          original.current.delete(inner)
        }
      } else {
        for (const inner of compositeTabbablesBesides(nested, el)) {
          if (!original.current.has(inner)) original.current.set(inner, inner.getAttribute('tabindex'))
          setRovingTabIndex(inner, -1)
        }
      }
    }
  }, [])
  const ref = React.useCallback((el: T | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    rootRef.current = el
    if (!el) return
    sync()
    // tabindex 不在監看清單裡:這裡自己寫 tabindex,不能讓它觸發自己
    const observer = new MutationObserver(sync)
    observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'aria-disabled', 'style', 'class'] })
    observerRef.current = observer
  }, [sync])
  const onFocusCapture = React.useCallback((event: React.FocusEvent) => {
    const root = rootRef.current
    const target = event.target as HTMLElement
    if (!root || !root.contains(target) || roleRef.current !== 'toolbar') return
    const control = controlAt(listToolbarControls(root), target)
    if (!control) return
    remembered.current = control
    sync()
  }, [sync])
  const onKeyDownCapture = React.useCallback((event: React.KeyboardEvent) => {
    const root = rootRef.current
    const target = event.target as HTMLElement
    if (!root || !root.contains(target) || roleRef.current !== 'toolbar') return
    const controls = listToolbarControls(root)
    const current = controlAt(controls, target)
    const insideNestedComposite = Boolean(nestedCompositeOf(root, target))
    if (!current && !insideNestedComposite) return
    // 單選分段的一項:同一組走得到的項目(↑ ↓ 在組裡繞)
    const radios = current?.closest(TOOLBAR_RADIOS_SELECTOR)
    const radioItems = radios && root.contains(radios) ? controls.filter((el) => radios.contains(el)) : []
    const radioIndex = current ? radioItems.indexOf(current) : -1
    const action = resolveToolbarKey({
      key: event.key,
      controlIsTextEntry: isTextEntryElement(target),
      insideNestedComposite,
      radioIndex: radioIndex >= 0 ? radioIndex : undefined,
      radioCount: radioItems.length,
      defaultPrevented: event.defaultPrevented,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
    })
    // 巢狀組合元件裡(它此刻就是工具列的停點,其餘控件都不在 Tab 路上):Tab 從焦點所在處交給瀏覽器往外走 = 一下離開。
    // 不能先把焦點搬回那一顆:搬到前面的停點、瀏覽器再往下走,又會走回組合元件裡(2026-12-19 核對實測的鍵盤陷阱)
    const item = insideNestedComposite ? target : current ?? pickRovingTabStop(controls, { remembered: remembered.current })
    if (!item) return
    applyRovingAction(action, { event, item, controls: radioItems, items: controls })
  }, [])
  return { ref, role, onKeyDownCapture, onFocusCapture }
}
