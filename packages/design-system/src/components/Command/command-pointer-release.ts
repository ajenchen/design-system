/**
 * Command 根「指標移到停用項上:清掉反白」的判斷與 hook(2026-12-19,BL-134;規則 = command.spec.md「邊界案例」
 * 「滑鼠移到停用項上:清掉反白」與「實作 —— 有可選項時保持一列反白」的例外)。從 command.tsx 搬出來:那支檔案的行數上限
 *(scripts/gates/static/code-quality-audit.mjs `FILE_SIZE_TRANSITION_CAP`)。呼叫端只有 command.tsx 的 Command 根。
 *
 * 與 DropdownMenu(Radix Menu)一致:Radix 的停用項收到 pointermove 就呼叫 `onItemLeave` —— 焦點收回選單本身、清掉反白
 * (本 repo @radix-ui/react-menu 2.2.4 `dist/index.mjs:488-497` `if (disabled) contentContext.onItemLeave(event)`、`:278-283` onItemLeave)。
 * cmdk 只在**可選**的列上掛 onPointerMove → 選這一列(停用列是 undefined,cmdk 1.1.1 `dist/index.mjs` `onPointerMove:A||…?void 0:S`),指標移到停用列時反白留在上一列,
 * 這時按 Enter 會選到指標早已離開的那一列(實測 SelectMenu「選項狀態」:滑過「測試環境」再移到停用的「正式環境」,Enter 選到「測試環境」)。
 * 清掉之後游標不會自己回來:Command 根 observer 的「游標弄丟放回第一項」在這段期間不補,直到使用者按鍵(方向鍵從第一 / 最後一項開始、打字放回第一項)
 * 或指標移到可選列。只認停用列,不認群組標題、列與列之間的空隙 —— 那些地方不清(BL-134 範圍;Radix 連那些地方也清)。
 */
import * as React from 'react'
import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import { dispatchRelayedKey, getLastUserInput, isRealPointerMove } from '@/design-system/hooks/use-input-modality'
import { isImeComposing } from '@/design-system/lib/ime-composition'

/**
 * Command 根掛的那一份:指標真的移動、而且移到停用列上 → 清掉 cmdk 的反白,並記下清掉當下的最近一次使用者輸入(`releasedAtRef`,
 * 給 observer 判 cursorStaysReleased)。回傳的 `value` / `onPointerMoveCapture` 原樣交給 cmdk 根(consumer 的 onPointerMoveCapture 先跑)。
 * 清掉的方法:cmdk 沒有公開的「取消反白」,只有受控 `value`(它在 layout effect 裡寫進 state.value:
 * cmdk 1.1.1 `dist/index.mjs` `k(()=>{if(R!==void 0){let e=R.trim();n.current.value=e,E.emit()}},[R])`)。
 * 非受控時傳一次 `value=""`(`moveToRef`),下一次 render 收回(子層 cmdk 的 layout effect 先跑完,才輪到這裡的);受控時交給 consumer 的 onValueChange。
 * 整塊藏起再打開(React `Activity`、重新載入)時 layout effect 會重跑,cmdk 每一列重新登記,沒有反白就自己選第一項、捲到它、回報給 consumer。
 * 還在清掉的狀態:那一次不回報(`report`);非受控的在同一輪再清一次、把清單捲回原處。受控的 `value` 由 cmdk 自己寫回去 ——
 * 藏著時 consumer 給了新的值就照那個值,不算還在清掉。
 */
export function useCursorReleaseOnDisabledPointer({ rootRef, value, onValueChange, onPointerMoveCapture, getActiveOption }: {
  rootRef: React.RefObject<HTMLDivElement | null>
  value: string | undefined
  onValueChange: ((value: string) => void) | undefined
  onPointerMoveCapture: React.PointerEventHandler<HTMLDivElement> | undefined
  getActiveOption: (root: HTMLElement) => HTMLElement | null
}) {
  const releasedAtRef = React.useRef<object | null>(null)
  const [once, setOnce] = React.useState<string>() // 只交給 cmdk 一次的反白;'' = 清掉
  useLayoutEffect(() => {
    if (once !== undefined) setOnce(undefined)
  }, [once])
  /** 把反白換到那一項('' = 清掉),清單不會捲;反白的那一項被拿掉時,command.tsx followListContent 也用它 */
  const moveToRef = useLatest((next: string) => (value !== undefined ? onValueChange?.(next) : setOnce(next)))
  const awayRef = React.useRef(false) // 整塊藏著(或正在打開、還沒輪到下面這一支)
  useLayoutEffect(() => {
    awayRef.current = false
    let raf = 0
    if (releasedAtRef.current) releasedAtRef.current = getLastUserInput()
    if (releasedAtRef.current && value === undefined) {
      const port = rootRef.current?.querySelector('[data-radix-scroll-area-viewport]'), top = port?.scrollTop
      setOnce('')
      raf = requestAnimationFrame(() => port?.scrollTo?.({ top, behavior: 'instant' }))
    }
    return () => { awayRef.current = true; cancelAnimationFrame(raf) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在掛上與再打開時跑(上方說明);value 每次都是最新那一次渲染的(2026-12-27 新增)
  }, [])
  const report = (next: string) => {
    if (!(awayRef.current && releasedAtRef.current)) onValueChange?.(next)
  }
  const handlePointerMoveCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    onPointerMoveCapture?.(event)
    const root = rootRef.current
    if (!root || !isRealPointerMove() || !getActiveOption(root) || !pointerIsOnDisabledOption(root, event)) return
    releasedAtRef.current = getLastUserInput()
    moveToRef.current('')
  }
  return { releasedAtRef, moveToRef, value: once ?? value, onValueChange: report, onPointerMoveCapture: handlePointerMoveCapture }
}

export type CursorRelease = Pick<ReturnType<typeof useCursorReleaseOnDisabledPointer>, 'releasedAtRef' | 'moveToRef'>

const DISABLED_OPTION_SELECTOR = '[cmdk-item][aria-disabled="true"]'

/**
 * 指標底下是不是停用列。有原因的停用列收得到指標(command-disabled-reason.tsx),看事件目標;一般停用列 `pointer-events-none`,
 * 指標底下的是群組 / 清單,用座標找。呼叫端只在真的移動(座標變了,hooks/use-input-modality.ts `isRealPointerMove`)時問 —— 捲動後瀏覽器補發的那一下不算。
 */
function pointerIsOnDisabledOption(root: HTMLElement, event: React.PointerEvent): boolean {
  const item = event.target instanceof Element && event.target.closest('[cmdk-item]')
  if (item && root.contains(item)) return item.getAttribute('aria-disabled') === 'true'
  const { clientX: x, clientY: y } = event
  return Array.from(root.querySelectorAll(DISABLED_OPTION_SELECTOR)).some((el) => {
    const r = el.getBoundingClientRect()
    return x >= r.left && x < r.right && y >= r.top && y < r.bottom
  })
}

/**
 * 反白被指標清掉之後,observer 補不補游標:清掉之後使用者還沒按過鍵(只動了指標,或什麼都沒做)→ 不補。
 * `releasedAt` = 清掉當下的「最近一次使用者輸入」(hooks/use-input-modality.ts `getLastUserInput`,每次 keydown / pointerdown 換一個物件)。
 */
export function cursorStaysReleased(releasedAt: object | null): boolean {
  const last = getLastUserInput()
  return releasedAt !== null && (last === releasedAt || last.kind !== 'keyboard')
}

/**
 * 沒有反白時按 ↑(含 cmdk 的 Ctrl+P / Ctrl+K)= 跳到最後一項。只在指標清掉反白之後會遇到(其餘時候 observer 保持一列反白)。
 * cmdk 的 ↑ 在沒有反白時什麼都不做(cmdk 1.1.1 `dist/index.mjs` `function Q(e)`:找不到目前那一列 → 索引 −1 − 1,取不到),要按 ↓ 才回得來;
 * DropdownMenu(Radix Menu)沒有反白(焦點在選單本身)時 ↑ / End / PageDown 跳到最後一項、↓ / Home / PageUp 跳到第一項
 *(@radix-ui/react-menu 2.2.4 `dist/index.mjs:38-39` FIRST_KEYS / LAST_KEYS、`:354-359`)。
 * Alt+↑(cmdk:上一組)、⌘↑(cmdk:第一項)不換。↓ / Home / End cmdk 本來就對;這裡把 ↑ 換成代發 cmdk 自己的 End(與 command.tsx
 * moveCursorToFirstOption 同一座橋,不記成另一次使用者按鍵 —— 使用者按的那一下 ↑ 已記過)。有原因的停用項照樣停得到:代發的 End 也經
 * letNavigationReachExplainedDisabled。`hasActiveOption` = 呼叫當下有沒有反白列(command.tsx `getActiveOption`)。
 */
export function startUpFromLastOption(event: React.KeyboardEvent<HTMLDivElement>, vimBindings: boolean, hasActiveOption: boolean) {
  if (event.defaultPrevented || isImeComposing(event)) return
  const up = event.key === 'ArrowUp' || (vimBindings && event.ctrlKey && (event.key === 'p' || event.key === 'k'))
  if (!up || event.metaKey || event.altKey || hasActiveOption) return
  event.preventDefault()
  dispatchRelayedKey(event.currentTarget, 'End')
}
