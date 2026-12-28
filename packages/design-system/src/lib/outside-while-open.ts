import * as React from 'react'
import { useComposedRefs } from '@/design-system/lib/compose-refs'

/** 每一層最後一次打開或關閉的時刻(跟事件的 `timeStamp` 同一個時鐘);剛掛上的是 0 */
const turnedAt = new WeakMap<HTMLElement, number>()

/**
 * @internal 包在產品用的那一份浮層內容外面:產品的三個「框外」回呼(`onPointerDownOutside`、`onFocusOutside`、`onInteractOutside`),只在這一層開著時叫。
 * 關閉那一刻焦點就還給開啟者(`lib/overlay-focus-return.ts` `useExitStartFocusReturn`),而 Radix 要到收起動畫播完、內容卸載才停止聽 → 把「還焦點」也當成「焦點跑到框外」。
 * 產品常在這裡問「要放棄修改嗎?」:填完按「完成」已經送出,那一問卻跳出來。
 * 按下的以「按下時」為準:再按一次觸發鈕關掉的那一下,按下時還開著,Radix 等到 click(已經關了)才通知 → 照樣告訴產品。
 * 比的是時刻,不是收起動畫播了多久:關掉後頁面正忙著重畫,動畫還沒開始播,這時按外面也算收起途中。
 * 不告訴產品的那一下也擋掉 Radix 的預設(再關一次)。收起途中按打開它的那顆鈕也是這樣才留得住:同一下 click 先打開,Radix 接著才把這一下判成點外面;
 * 元件自己的觸發鈕 Radix 認得,產品的普通按鈕它不認得。所以產品沒接也補一個來擋;內容自己的判斷要接在它後面跑,不能寫成「產品沒傳才用」。
 * 多選、下拉、日期、時間沒有把這三個回呼開放給產品,自己也不靠它們記東西 → 用沒有包的 `PlainPopoverContent`,打包時不帶這一支。
 * 世界級對照:React Aria 只在開著時才接(`onInteractOutside: isDismissable && isOpen ? onInteractOutside : undefined`,
 * https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/overlays/useOverlay.ts#L142-L146)。
 */
export function outsideWhileOpen<T extends HTMLElement, P extends object>(
  Content: React.ForwardRefExoticComponent<React.PropsWithoutRef<P> & React.RefAttributes<T>>,
): React.ForwardRefExoticComponent<React.PropsWithoutRef<P> & React.RefAttributes<T>> {
  type Outside = CustomEvent<{ originalEvent: Event }>
  return React.forwardRef<T, P>((given, ref) => {
    const content = React.useRef<T | null>(null)
    const attach = useComposedRefs<T>(ref, React.useCallback((node: T | null) => {
      content.current = node
      // Radix 每次重繪都換一支 ref,同一個節點只看一次
      if (!node || turnedAt.has(node)) return
      turnedAt.set(node, 0)
      new MutationObserver(() => turnedAt.set(node, performance.now())).observe(node, { attributes: true, attributeFilter: ['data-state'] })
    }, []))
    const props = { ...given } as Record<string, unknown>
    props.onPointerDownOutside ??= () => {}
    for (const name in props) {
      const handler = props[name] as ((event: Outside) => void) | undefined
      if (handler && /Outside$/.test(name)) props[name] = (event: Outside) => {
        const node = content.current, from = event.detail.originalEvent
        // 比關掉的那一刻還晚 = 收起途中才按的
        if (node?.dataset.state === 'closed' && (from.type === 'focusin' || from.timeStamp > turnedAt.get(node)!)) event.preventDefault()
        // 按下時還關著,這一下把它又打開了
        else if (node?.dataset.state === 'open' && from.timeStamp < turnedAt.get(node)!) event.preventDefault()
        else handler(event)
      }
    }
    return React.createElement(Content, { ...(props as React.PropsWithoutRef<P>), ref: attach })
  })
}
