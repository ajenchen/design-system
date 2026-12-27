/** @internal 產品直接給的 `<Button>` 放不下時收進「⋯」:BulkActionBar 與 FileItem 列尾共用的一份,不對外出口 */
import * as React from 'react'
import { MoreVertical } from 'lucide-react'
import { Slot } from '@radix-ui/react-slot'
import { Button, type ButtonProps } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { useOverflowCollapse, useOverflowMenuOpen } from '@/design-system/hooks/use-overflow-items'
import { composeRefs } from '@/design-system/lib/compose-refs'
import { layoutContentInlineSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import { TOOLBAR_DEFAULT_LABELS } from './toolbar'

// ── 消費的 SSOT ──
// - bulk-action-bar.spec.md「寬度邊界」(直接給 `<Button>` 就會收:哪些收、選單項照什麼、按下做什麼)
// - action-bar.spec.md 第六、七節(末端「⋯」、收合順序、量法)
// @story-baseline: packages/design-system/src/components/BulkActionBar/bulk-action-bar.stories.tsx#CollapsesWhenNarrow
// 兩個使用者:BulkActionBar 的 `actions`(整條是 Toolbar)、FileItem 的 `actions`(列尾,不是工具列)。

/** @internal 看得出字、不是切換鈕、不是 asChild 的 `<Button>` = 收起時的選單項推得出來。產品自己寫 `hidden` 藏起來的不算:看得見的只剩一顆圖示鈕就不必收(`canCollapseActions`) */
export function isPlainButton(node: React.ReactNode): node is React.ReactElement<ButtonProps> {
  if (!React.isValidElement<ButtonProps>(node) || node.type !== Button) return false
  const { asChild, pressed, hidden, children, 'aria-label': ariaLabel } = node.props
  return !(asChild || hidden) && pressed === undefined && Boolean(children || ariaLabel)
}

/**
 * @internal 收起的那一顆在「⋯」裡的樣子。按下 = 代按收起的那一顆(它還在,只是 `hidden`):
 * 產品的 onClick 照樣拿到按鈕自己的 click 事件,載入中 / 停用的擋法也還是按鈕自己那一份。
 */
export function PlainActionMenuItem({ button, press }: { button: React.ReactElement<ButtonProps>; press: () => void }) {
  const { children, 'aria-label': ariaLabel, startIcon, badge, disabled, disabledReason, loading } = button.props
  return (
    <DropdownMenuItem
      startIcon={startIcon}
      badge={badge}
      disabled={Boolean(disabled || loading)}
      disabledReason={disabled ? disabledReason : undefined}
      onSelect={press}
    >
      {children || ariaLabel}
    </DropdownMenuItem>
  )
}

/** @internal 把收合要的 ref / 屬性接到產品給的那一顆上(不另包一層;產品自己的 ref 照留) */
export function PlainActionButton({ itemProps: { ref, ...itemProps }, elRef, children }: {
  itemProps: { ref: (el: HTMLElement | null) => void } & Record<`data-${string}`, string>
  elRef: React.MutableRefObject<HTMLElement | null>
  children: React.ReactElement
}) {
  // 同一支 ref 才交給 React:每次重畫都換新的,hook 會以為那一顆重新註冊而重量
  const setRef = React.useMemo(() => composeRefs<HTMLElement>(elRef, ref), [elRef, ref])
  return <Slot {...itemProps} ref={setRef}>{children}</Slot>
}

/** @internal 這幾顆放不下時收不收得起來:有一顆推得出選單項,而且收了真的省得到寬(只有一顆、又只有圖示的,換成「⋯」一樣寬) */
export function canCollapseActions(nodes: readonly React.ReactNode[]): boolean {
  const plain = nodes.filter(isPlainButton)
  return plain.length > 1 || (plain.length === 1 && !plain[0].props.iconOnly)
}

const rowOf = (el: HTMLElement) => el.closest('[data-item-slot="row-end"]')?.parentElement ?? null
/** 全部攤開的話這一排最多能有多寬:列寬 − 間隔 − 文字最窄留的那一格(FileItem 的 KeepWide)− 列尾裡別的東西(%、狀態圖示、內距) */
const roomOf = (el: HTMLElement) => {
  const end = el.closest('[data-item-slot="row-end"]')
  const row = end?.parentElement
  const keep = row?.querySelector(':scope > [data-fit]')
  if (!end || !row || !keep) return 0
  return layoutContentInlineSize(row) - (parseFloat(getComputedStyle(row).columnGap) || 0) - layoutOuterInlineSize(keep) - layoutOuterInlineSize(end) + layoutOuterInlineSize(el)
}
/** 收掉的寬寫在標了 `data-action-bar-room` 的那一層(卡片最外層),由它補進自己要多寬(墊片跟工具列同一條,styles/base.css) */
const keepFolded = (el: HTMLElement, width: number) => el.closest<HTMLElement>('[data-action-bar-room]')?.style.setProperty('--action-bar-room', `${width}px`)

/**
 * @internal 列尾的一排動作鈕:放不下時從最後一顆起收進末端「⋯」。不是工具列 —— 不加 role、不改 Tab 停點(每一顆照舊各一站;清單自己管方向鍵時歸清單)。
 * 放在 `<ItemSuffix>` 裡;寬跟著鈕走、最多長到列給它的寬(兩層都要可縮;這一層最窄留一顆「⋯」的寬,寬是 0 時量不到)。
 */
export function RowActions({ nodes, ...props }: Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> & { nodes: readonly React.ReactNode[] }) {
  const { containerRef, registerItem, registerTrigger, overflowIndices } = useOverflowCollapse<HTMLSpanElement>({ rowOf, roomOf, onFolded: keepFolded, hiddenByProductOnly: true })
  const menu = useOverflowMenuOpen(overflowIndices.length === 0)
  const labels = useI18nLabels('toolbar', TOOLBAR_DEFAULT_LABELS)
  const els = React.useRef(new Map<number, React.MutableRefObject<HTMLElement | null>>()).current
  const elRef = (i: number) => {
    let ref = els.get(i)
    if (!ref) els.set(i, (ref = { current: null }))
    return ref
  }
  return (
    <span ref={containerRef} {...props}>
      {nodes.map((node, i) => (isPlainButton(node) ? <PlainActionButton key={node.key} itemProps={{ ref: registerItem(i) }} elRef={elRef(i)}>{node}</PlainActionButton> : node))}
      <DropdownMenu {...menu}>
        <DropdownMenuTrigger asChild>
          <Button ref={registerTrigger()} variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={labels.more} data-row-actions-more="" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {overflowIndices.map((i) => { const node = nodes[i]; return isPlainButton(node) && <PlainActionMenuItem key={node.key} button={node} press={() => elRef(i).current?.click()} /> })}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )
}
