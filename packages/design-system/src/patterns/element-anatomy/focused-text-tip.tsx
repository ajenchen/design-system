import * as React from 'react'

import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { watchTruncateInside } from '@/design-system/hooks/use-truncated'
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
  /** 每一段放不下的字,與它此刻的內容。內容在這裡記,不在畫的當下讀:換資料時表格先畫提示、後換格子的字,當下讀到的是舊的 */
  const [texts, setTexts] = React.useState<[HTMLElement, string | null][]>([])
  const unwatch = React.useRef(() => {})
  const close = () => { unwatch.current(); setTexts([]) }
  React.useEffect(() => {
    const root = within.current!
    const follow = ({ type, target }: FocusEvent) => {
      const stop = target as HTMLElement
      close()
      const read = () => setTexts([...stop.querySelectorAll<HTMLElement>('.truncate')]
        .filter((text) => text.scrollWidth > text.clientWidth && text.closest('[tabindex],a,button') === stop).map((text) => [text, text.textContent]))
      // 第一次量在下一格版面算完:焦點到了才出現的按鈕(表頭的 ⌄)先把字擠窄,把這一格捲進畫面的那一下捲動也先發生(Radix 看到捲動會關提示);
      // 之後字換了、寬變了再量(BL-1371)
      if (type === 'focusin' && stop.matches(stops) && matchesFocusVisible(stop)) unwatch.current = watchTruncateInside(stop, read)
    }
    const events = ['focusin', 'focusout'] as const
    events.forEach((type) => root.addEventListener(type, follow))
    return () => { unwatch.current(); events.forEach((type) => root.removeEventListener(type, follow)) }
  }, [within, stops])
  return texts[0] && (
    <Tooltip defaultOpen onOpenChange={close}>
      <TooltipTrigger asChild><TextAnchor text={texts[0][0]} /></TooltipTrigger>
      <TooltipContent>{texts.map(([, words], i) => <div key={i}>{words}</div>)}</TooltipContent>
    </Tooltip>
  )
}
