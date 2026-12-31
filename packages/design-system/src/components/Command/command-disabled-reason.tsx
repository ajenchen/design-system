/**
 * @internal — 只給 command.tsx 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * Command / SelectMenu 的「有原因的停用選項」(待辦 BL-003;規則 command.spec.md「邊界案例」Disabled item,與 DropdownMenu 的 `disabledReason` 同一套 ——
 * dropdown-menu.spec.md「邊界案例」停用項的原因)。command.tsx 的 CommandItem 與 Command 根各接一處,本檔不進元件出口。
 *
 * 有原因的停用選項:方向鍵停得到、不能選,游標停到或滑過時 Tooltip 出在選項右側,讀屏固定念原因;原因不寫進選項裡。
 *
 * ── 消費的 SSOT ──
 * - components/Tooltip(`Tooltip` / `TooltipTrigger` / `TooltipContent`):原因的浮層、延遲與 Esc 分層;規則 tooltip.spec.md「觸發點是停用的控件」
 * - hooks/use-input-modality(`getCursorMover` / `isRelayedKey`):游標是不是鍵盤搬的、Home 是不是 DS 代發的
 * - lib/ime-composition(`isImeComposing`):組字中不動游標
 * - 停用列長相:item-anatomy.spec.md「選中 × 互動疊加」的鍵盤框 + 停用不給滑過回饋(menu-item.spec.md「邊界案例」Disabled)
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { useCommandState } from 'cmdk'
import { getCursorMover, isRelayedKey } from '@/design-system/hooks/use-input-modality'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'

// ── 方向鍵停得到 ──
// cmdk 1.1.1 的方向鍵 / Home / End 只走 `[cmdk-item]:not([aria-disabled="true"])`,而且 Item 把 `aria-disabled` 排在 props 展開之後
// (https://github.com/pacocoursey/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/cmdk/src/index.tsx#L158、#L713-L718),
// 停用項一律跳過、也蓋不掉。讀屏又必須看到 `aria-disabled="true"`(選項不能選)。做法:cmdk 處理這一顆方向鍵的**同一個派送裡**
// (Command 根的 onKeyDown 先跑、cmdk 的 switch 緊接著同步跑),把帶原因的停用選項暫時標成 `aria-disabled="false"`,讓 cmdk 的
// 導覽把它們算進去,微任務裡立刻標回 `"true"`(畫面與無障礙樹都還沒更新)。選取仍擋得住:cmdk 對停用項不掛選取監聽(同上 #L713-L718),
// Enter 落在它上面不做事;SelectMenu 的 Tab / 空白鍵選定本來就排除停用項(select-menu.tsx resolveOptionValue)。
// DS 自己代發的 Home(command.tsx `moveCursorToFirstOption`:游標弄丟、打字後放回第一項)不算 —— 程式落點不落在停用項上。
const EXPLAINED_DISABLED_OPTION = '[cmdk-item][data-disabled-reason][aria-disabled="true"]'
// 反白停著的那一項後來變成停用(沒有原因的):cmdk 在可選的裡面找不到「現在這一項」,↓ 變成第一項、↑ 不動 → 一次走一項的鍵把它也算進去,從它的位置往下、往上找。
// 去頭尾的鍵不算:不然頭尾那一項停用時會停在它上面。
const HELD_DISABLED_OPTION = '[cmdk-item][data-selected="true"][aria-disabled="true"]'
const NAVIGATION_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End'])

/** Command 根的 onKeyDown 呼叫(在 cmdk 自己的方向鍵處理之前)。 */
export function letNavigationReachExplainedDisabled(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.defaultPrevented || isImeComposing(event)) return
  const vim = event.ctrlKey && ['n', 'j', 'p', 'k'].includes(event.key)
  if (!vim && !NAVIGATION_KEYS.has(event.key)) return
  if (event.key === 'Home' && isRelayedKey(event.nativeEvent)) return
  const toEnd = event.metaKey || event.key === 'Home' || event.key === 'End'
  const options = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(toEnd ? EXPLAINED_DISABLED_OPTION : `${EXPLAINED_DISABLED_OPTION},${HELD_DISABLED_OPTION}`))
  if (options.length === 0) return
  options.forEach((el) => el.setAttribute('aria-disabled', 'false'))
  queueMicrotask(() => options.forEach((el) => el.setAttribute('aria-disabled', 'true')))
}

/**
 * CommandItem 用:有原因的停用選項要掛的屬性、內層整列的 Tooltip、外面那段讀屏用的隱藏原因。
 *   · Tooltip 掛在內層整列(cmdk 對停用項把 onPointerMove 設成 undefined,外層收不到 Radix 的滑過);
 *   · DOM 焦點留在搜尋框,Tooltip 收不到聚焦 → 游標(cmdk 反白)停在這一項、而且是鍵盤搬來的 → 受控打開(立即);
 *   · 第一下 Esc 由 Tooltip 那一層收掉,游標移到別項再回來才會再開;
 *   · 只有帶原因的停用項訂閱反白值(其他列的選擇子回傳常數,反白移動不重繪)。
 */
export function useExplainedDisabledOption(explained: boolean, reason: string | undefined, forwardedRef: React.ForwardedRef<HTMLDivElement>) {
  const reasonId = React.useId()
  const itemRef = React.useRef<HTMLDivElement | null>(null)
  const setItemRef: (node: HTMLDivElement | null) => void = useComposedRefs<HTMLDivElement>(itemRef, forwardedRef)
  const activeValue = useCommandState((state) => (explained ? state.value : ''))
  const [keyboardActive, setKeyboardActive] = React.useState(false)
  const [hoverOpen, setHoverOpen] = React.useState(false)
  useLayoutEffect(() => {
    if (!explained) return
    setKeyboardActive(itemRef.current?.getAttribute('data-selected') === 'true' && getCursorMover() === 'keyboard')
  }, [explained, activeValue])
  return {
    ref: explained ? setItemRef : forwardedRef,
    itemProps: explained ? { 'data-disabled-reason': '', 'aria-describedby': reasonId } : null,
    /** 停用選項收得到指標(Tooltip 要滑過)、禁止符號游標、反白不上底色(鍵盤框照畫) */
    itemClassName: explained ? 'data-[disabled=true]:pointer-events-auto data-[disabled=true]:cursor-not-allowed data-[disabled=true]:data-[selected=true]:bg-transparent' : undefined,
    wrapVisual: (visual: React.ReactNode): React.ReactNode => !explained ? visual : (
      <Tooltip open={keyboardActive || hoverOpen} onOpenChange={(next) => { setHoverOpen(next); if (!next) setKeyboardActive(false) }}>
        {/* 觸發點是內層 role=presentation 的列,不另掛 aria-describedby(讀屏的描述固定在外層選項上) */}
        <TooltipTrigger asChild aria-describedby={undefined}>{visual}</TooltipTrigger>
        <TooltipContent side="right">{reason}</TooltipContent>
      </Tooltip>
    ),
    /** 讀屏固定念的原因放在選項外面(cmdk 沒給 value 時拿選項的字當搜尋值,放裡面會被搜到) */
    wrapRow: (row: React.ReactNode): React.ReactNode => !explained ? row : (
      <>
        {row}
        <span id={reasonId} hidden>{reason}</span>
      </>
    ),
  }
}
