import * as React from 'react'

import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { matchesFocusVisible } from '@/design-system/lib/radix-open-guard'

// spec: patterns/element-anatomy/truncated-text.spec.md「A11y 預設」

/** 不畫元素:把已經在畫面上的那段字交給提示當觸發點 */
const TextAnchor = React.forwardRef<HTMLElement, { text: HTMLElement }>(({ text }, ref) => {
  React.useImperativeHandle(ref, () => text)
  return null
})
TextAnchor.displayName = 'TextAnchor'

/**
 * @internal 一大片停點(表格的可編輯格、可排序表頭)共用的一個提示:鍵盤停在符合 `stops` 的那一格、裡面有放不下的字 → 出全文(BL-1366)。
 * 停點是外面那一格、字由裡面的元件各自畫,用不了 `TruncatedText` 的 `host`;一格掛一個又會拖慢捲動,所以整片只有一個,停上去才量。
 * 裡面自己是停點的(標籤、連結、名片)由它自己出;滑過照舊歸那段字自己。
 */
export function FocusedTextTip({ within, stops }: { within: React.RefObject<HTMLElement | null>; stops: string }) {
  const [texts, setTexts] = React.useState<HTMLElement[]>([])
  const close = () => setTexts([])
  React.useEffect(() => {
    const root = within.current!
    let raf = 0
    const follow = ({ type, target }: FocusEvent) => {
      const stop = target as HTMLElement
      cancelAnimationFrame(raf)
      close()
      // 下一格才量、才開:焦點到了才出現的按鈕(表頭的 ⌄)先把字擠窄,把這一格捲進畫面的那一下捲動也先發生(Radix 看到捲動會關提示)
      if (type === 'focusin' && stop.matches(stops) && matchesFocusVisible(stop)) raf = requestAnimationFrame(() =>
        setTexts([...stop.querySelectorAll<HTMLElement>('.truncate')].filter((text) => text.scrollWidth > text.clientWidth && text.closest('[tabindex],a,button') === stop)))
    }
    const events = ['focusin', 'focusout'] as const
    events.forEach((type) => root.addEventListener(type, follow))
    return () => events.forEach((type) => root.removeEventListener(type, follow))
  }, [within, stops])
  return texts[0] && (
    <Tooltip defaultOpen onOpenChange={close}>
      <TooltipTrigger asChild><TextAnchor text={texts[0]} /></TooltipTrigger>
      <TooltipContent>{texts.map((text, i) => <div key={i}>{text.textContent}</div>)}</TooltipContent>
    </Tooltip>
  )
}
