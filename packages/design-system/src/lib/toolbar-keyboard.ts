/**
 * @internal — 工具列宿主的鍵盤(整條一站 + ← →;2026-12-19 BL-633)。宿主 = `patterns/action-bar/toolbar.tsx` Toolbar、
 * `components/Calendar/calendar.tsx` 工具列(BulkActionBar 的根就是 Toolbar);單選分段
 * `components/SegmentedControl/segmented-control.tsx` 讀 `lib/toolbar-radios-context.ts` 的 `ToolbarRadiosContext`。
 *
 * ── 規則住所 ─────────────────────────────────────────────────────────────────
 * `ds-canonical/references/keyboard-model-canonical.md`「工具列:整條一站 + ← →」。按鍵判定 `resolveToolbarKey`、落點
 * `pickRovingTabStop`、執行器 `applyRovingAction` 與工具列的 DOM 小工具只有一份,在 `lib/roving-list-keyboard.ts`;本檔只放用到 React 的 hook。
 *
 * ── 為什麼不跟判定放同一個檔 ─────────────────────────────────────────────────
 * Dialog 等元件只為了 `isTextEntryElement` / `pickRovingTabStop` import `lib/roving-list-keyboard.ts`;本檔原本寫在那裡時,
 * 那個檔的 React import 與頂層一次 createContext 跟著進它們的打包(0.1.0-beta.168 size-limit「Dialog(modal overlay)」超出上限)。
 */

import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import {
  HOSTED_RADIOS_SELECTOR,
  TOOLBAR_MIN_CONTROLS,
  TOOLBAR_RADIOS_SELECTOR,
  applyRovingAction,
  isTextEntryElement,
  listToolbarControls,
  pickRovingTabStop,
  resolveToolbarKey,
  setRovingTabIndex,
  usesOwnArrows,
} from '@/design-system/lib/roving-list-keyboard'
import { isLaidOut, whenLaidOut } from '@/design-system/lib/when-laid-out'

/** 焦點在哪一顆控件上:取**最裡面**的那一顆 —— 有值的下拉與日期,外框自己是一顆,裡面的「移除」「清除」又各是一顆;取外框的話,從裡面那顆按 → 永遠回到它自己 */
const controlAt = (controls: HTMLElement[], target: HTMLElement): HTMLElement | undefined => controls.filter((el) => el.contains(target)).pop()

/**
 * 工具列的鍵盤(keyboard-model-canonical.md「工具列:整條一站 + ← →」)。宿主把回傳的 ref、role 與兩個處理程式接在工具列根元素上(捕獲階段)。
 *   - 走得到的控件 ≥ `TOOLBAR_MIN_CONTROLS`、而且裡面沒有自己要用 ← → 的控件(`usesOwnArrows`:文字輸入、滑桿、單選鈕、頁籤、膠囊群組…)才是工具列(`role` 回 `toolbar`);否則回 `group`,本函式不動任何 tabindex(改過的還原)、不接鍵。
 *   - 整條只有一顆 `tabindex=0`:上次停過的那一顆 → 第一顆可以走到的(`pickRovingTabStop`;W3C APG Toolbar「If the toolbar has previously
 *     contained focus, focus is optionally set on the control that last had focus.」https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/);
 *     其他控件 -1。收合把某一顆藏起來、項目增減時重排(MutationObserver)。
 *   - 按鍵判定 = `resolveToolbarKey`,執行 = `applyRovingAction`(`lib/roving-list-keyboard.ts` 唯一一份)。
 *   - React 的事件會穿過 portal 往上冒:選單開著時在選單裡按的鍵也會到這裡 —— 只處理 DOM 上真的在工具列裡的目標。
 */
export function useToolbarKeyboard<T extends HTMLElement>(): {
  /** 接在工具列根元素上(callback ref;根元素換了、或先不畫後才畫出來,都會重接) */
  ref: (el: T | null) => void
  /** 根元素的 role:控件夠多、也沒有自己要用 ← → 的控件 = `toolbar`,否則 = `group` */
  role: 'toolbar' | 'group'
  onKeyDownCapture: (event: React.KeyboardEvent) => void
  onFocusCapture: (event: React.FocusEvent) => void
} {
  const rootRef = React.useRef<T | null>(null)
  const stopRef = React.useRef<(() => void) | null>(null)
  const remembered = React.useRef<HTMLElement | null>(null)
  /** 本函式改過 tabindex 的控件 → 改之前的值(null = 原本沒有);變回 group 時照這張還原 */
  const original = React.useRef(new Map<HTMLElement, string | null>())
  const [role, setRole] = React.useState<'toolbar' | 'group'>('toolbar')
  const roleRef = React.useRef(role)
  const sync = React.useCallback(() => {
    const root = rootRef.current
    // 整塊藏著時一顆控件都走不到,不是真的沒有:留著藏之前的身分與停點
    if (!root || !isLaidOut(root)) return
    const controls = listToolbarControls(root)
    const next = controls.length >= TOOLBAR_MIN_CONTROLS && !controls.some((el) => usesOwnArrows(root, el)) ? 'toolbar' : 'group'
    // 一樣就不設:設同一個值,React 有時還是會把宿主重畫一次才發現沒變
    if (roleRef.current !== next) { roleRef.current = next; setRole(next) }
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
      // 分段的項目在工具列裡一律由 React 給 -1:還原也還成 -1。記「第一次看到的值」會記到 Radix 還沒換掉的 0,變回每顆一站時多出一站
      if (el.closest(HOSTED_RADIOS_SELECTOR)) original.current.set(el, '-1')
      else if (!original.current.has(el)) original.current.set(el, el.getAttribute('tabindex'))
      setRovingTabIndex(el, el === stop ? 0 : -1)
    }
  }, [])
  // 身分換了,分段跟著重畫一次、把每一項寫回 -1:停點要重給
  useLayoutEffect(sync, [role, sync])
  const ref = React.useCallback((el: T | null) => {
    stopRef.current?.()
    stopRef.current = null
    rootRef.current = el
    if (!el) return
    sync()
    // tabindex 不在監看清單裡:這裡自己寫 tabindex,不能讓它觸發自己
    const observer = new MutationObserver(sync)
    observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'aria-disabled', 'style', 'class'] })
    // 再出現的那一格重判(一開始就藏著、打開後裡面什麼都沒變時,沒有別的東西會叫)
    // 收合也在看同一個元素(`useOverflowCollapse`),收完高度可能變回來:排在它後面看,同一輪看到的才是收完的樣子,瀏覽器不會往頁面丟「ResizeObserver loop」錯誤
    let shown: ResizeObserver | undefined
    let on = true
    queueMicrotask(() => {
      if (!on || typeof ResizeObserver === 'undefined') return
      shown = new ResizeObserver(whenLaidOut(el, sync))
      shown.observe(el)
    })
    stopRef.current = () => { on = false; observer.disconnect(); shown?.disconnect() }
  }, [sync])
  const onFocusCapture = React.useCallback((event: React.FocusEvent) => {
    const root = rootRef.current
    const target = event.target as HTMLElement
    if (!root || !root.contains(target)) return
    const control = controlAt(listToolbarControls(root), target)
    if (!control) return
    // 每顆一站時也記:變回整條一站時,停點要在焦點所在的那一顆
    remembered.current = control
    if (roleRef.current === 'toolbar') sync()
  }, [sync])
  const onKeyDownCapture = React.useCallback((event: React.KeyboardEvent) => {
    const root = rootRef.current
    const target = event.target as HTMLElement
    if (!root || !root.contains(target) || roleRef.current !== 'toolbar') return
    const controls = listToolbarControls(root)
    const current = controlAt(controls, target)
    if (!current) return
    // 單選分段的一項:同一組走得到的項目(↑ ↓ 在組裡繞)
    const radios = current.closest(TOOLBAR_RADIOS_SELECTOR)
    const radioItems = radios && root.contains(radios) ? controls.filter((el) => radios.contains(el)) : []
    const radioIndex = radioItems.indexOf(current)
    const action = resolveToolbarKey({
      key: event.key,
      controlIsTextEntry: isTextEntryElement(target),
      radioIndex: radioIndex >= 0 ? radioIndex : undefined,
      radioCount: radioItems.length,
      defaultPrevented: event.defaultPrevented,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
    })
    applyRovingAction(action, { event, item: current, controls: radioItems, items: controls })
  }, [])
  return { ref, role, onKeyDownCapture, onFocusCapture }
}
