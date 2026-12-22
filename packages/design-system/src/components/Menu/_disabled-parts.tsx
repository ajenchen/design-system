// ── 消費的 SSOT ──
// - 停用字色 `text-fg-disabled`:tokens/color/color.spec.md;停用降透明 `opacity-disabled`:tokens/opacity/opacity.spec.md
// - 哪一段換字色、哪一段降透明:./menu-item.spec.md「狀態」disabled
// - 有沒有東西要畫:../../lib/slot-content.ts `hasSlotContent`
import * as React from 'react'
import { cn } from '@/lib/utils'
import { hasSlotContent } from '@/design-system/lib/slot-content'

/** 自己有底色的原生元素(色點、色塊):換字色蓋不掉,跟自帶顏色的元件一樣整塊變淡 */
const hasOwnFill = (props: { className?: string; style?: React.CSSProperties }) =>
  /(^|\s)bg-/.test(props.className ?? '') || !!(props.style?.background ?? props.style?.backgroundColor)

/**
 * @internal — MenuItem 停用時,行尾 / 列尾裡每一段各變淡一次,不疊兩次(menu-item.spec.md「狀態」disabled):
 * 文字與圖示換成停用字色(跟同列的名字同一個灰);自帶顏色的元件(標籤、徽章、開關)沒有字色可換,整塊降透明。
 * 元件是不是圖示只有畫出來才知道,交給 CSS 判:外層直接裝著 svg 就換字色、不降透明。
 */
export function disabledParts(node: React.ReactNode): React.ReactNode {
  return React.Children.map(node, (part) => {
    if (typeof part === 'string' || typeof part === 'number') return <span className="text-fg-disabled">{part}</span>
    if (!React.isValidElement<{ className?: string; style?: React.CSSProperties; children?: React.ReactNode }>(part)) return part
    if (part.type === React.Fragment) return <>{disabledParts(part.props.children)}</>
    if (typeof part.type === 'string' && part.type !== 'img' && !hasOwnFill(part.props)) {
      const className = cn(part.props.className, 'text-fg-disabled')
      if (part.type === 'svg' || !hasSlotContent(part.props.children)) return React.cloneElement(part, { className })
      // 只有字的照放,不多包一層
      const plain = React.Children.toArray(part.props.children).every((child) => typeof child === 'string' || typeof child === 'number')
      return React.cloneElement(part, { className }, plain ? part.props.children : disabledParts(part.props.children))
    }
    return <span className="inline-flex shrink-0 items-center opacity-disabled has-[>svg]:opacity-100 [&>svg]:!text-fg-disabled">{part}</span>
  })
}
